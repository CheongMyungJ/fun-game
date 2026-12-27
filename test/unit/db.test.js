// 저장소 단위 테스트. TEST_DATABASE_URL 이 있으면 Postgres 로도 돌린다(빈 데이터베이스여야 한다).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openDb } from '../../server/db/index.js';
import { SaveQueue } from '../../server/db/saves.js';
import { Refused, putSale, takeSale, takeMail, makeGuild } from '../../server/db/together.js';
import { BAZAAR, bazaarFee } from '../../shared/bazaar.js';
import { FRIENDS } from '../../shared/constants.js';
import { GUILD } from '../../shared/guild.js';

const quiet = { info() {}, warn() {}, error() {} };
const acc = (username) => ({ username, hash: 'aa', salt: 'bb', recovery: 'cc' });

async function suite(t, open) {
  const db = await open();
  try {
    await t.test('계정: 만들기, 중복, 대소문자', async () => {
      const id = await db.createAccount(acc('Alice_1'));
      assert.ok(id > 0);
      assert.equal(await db.createAccount(acc('alice_1')), null);
      assert.equal((await db.getAccount('ALICE_1')).id, id);
      assert.equal(typeof (await db.getAccount('alice_1')).created, 'number');
    });
    await t.test('세션: 원문 토큰은 저장하지 않고, 기기는 10개까지', async () => {
      const a = await db.getAccount('alice_1');
      const first = await db.createSession(a.id);
      assert.equal((await db.sessionAccount(first)).id, a.id);
      const raw = await db.driver.all('SELECT token FROM sessions', []);
      assert.ok(!raw.some((r) => r.token === first));
      await new Promise((r) => setTimeout(r, 5));
      for (let i = 0; i < 10; i++) await db.createSession(a.id);
      assert.ok(!await db.sessionAccount(first));
      assert.ok(!await db.sessionAccount('garbage-token-000000'));
      assert.ok(!await db.sessionAccount({}));
    });
    await t.test('캐릭터: 칸 수와 이름 중복, 동시에 만들어도 칸을 넘지 않음', async () => {
      const a = await db.getAccount('alice_1');
      const rs = await Promise.all([1, 2, 3, 4, 5, 6].map((i) => db.createCharacter(a.id, '동시' + i, 'mage', { v: i }, 4)));
      assert.equal(rs.filter((r) => r.id).length, 4);
      assert.equal(rs.filter((r) => r.error === 'full').length, 2);
      const b = await db.createAccount(acc('bob_22'));
      const taken = (await db.listCharacters(a.id))[0].name;
      assert.equal((await db.createCharacter(b, taken, 'mage', {}, 4)).error, 'name');
      assert.ok((await db.createCharacter(b, 'Boby', 'mage', {}, 4)).id);
      assert.equal((await db.createCharacter(b, 'bOBY', 'mage', {}, 4)).error, 'name');
      assert.equal(await db.deleteCharacter((await db.listCharacters(a.id))[0].id, b), false);
    });
    await t.test('저장: 주인이 바뀌면 옛 저장은 거부', async () => {
      const a = await db.getAccount('alice_1');
      const { id } = (await db.listCharacters(a.id))[0];
      const c1 = await db.claimCharacter(id, a.id);
      assert.equal(await db.saveCharacter(id, c1.rev, 5, 10, '{"x":1}'), true);
      const c2 = await db.claimCharacter(id, a.id);
      assert.equal(c2.level, 5);
      assert.equal(c2.data, '{"x":1}');
      assert.equal(await db.saveCharacter(id, c1.rev, 1, 0, '{}'), false);
      assert.equal(await db.saveCharacter(id, c2.rev, 6, 0, '{"x":2}'), true);
      assert.equal((await db.ranking(5))[0].level, 6);
      assert.ok(!await db.claimCharacter(id, a.id + 999));
    });
    await t.test('저장 대기열: 실패해도 다시 시도하고 마지막 상태가 남는다', async () => {
      const a = await db.getAccount('alice_1');
      const c = await db.claimCharacter((await db.listCharacters(a.id))[1].id, a.id);
      let fail = 2;
      const flaky = { saveCharacter: (...x) => (fail-- > 0 ? Promise.reject(new Error('끊김')) : db.saveCharacter(...x)) };
      const lost = [];
      const q = new SaveQueue(flaky, { log: quiet, onLost: (...x) => lost.push(x) });
      for (let i = 1; i <= 5; i++) q.put(c.id, c.rev, i, 0, `{"n":${i}}`);
      assert.equal(await q.flushAll(8000), true);
      assert.equal((await db.getCharacter(c.id)).data, '{"n":5}');
      q.put(c.id, c.rev - 1, 1, 0, '{}');
      assert.equal(await q.flush(c.id), true);
      assert.deepEqual(lost, [[c.id, c.rev - 1]]);
      assert.equal((await db.getCharacter(c.id)).level, 5);
    });
    await t.test('저장 대기열: 오래 쉬며 기다리는 중이어도 flush 가 깨운다', async () => {
      let up = false, saved = 0;
      const q = new SaveQueue({ saveCharacter: async () => { if (!up) throw new Error('끊김'); saved++; return true; } }, { log: quiet });
      q.put(1, 1, 1, 0, '{}'); q.put(2, 1, 1, 0, '{}');
      for (const e of q.map.values()) e.tries = 9;      // 오래 끊겨 있었던 것처럼 다음 시도를 멀리 미룬다
      await new Promise((r) => setTimeout(r, 30));
      up = true;
      const t0 = Date.now();
      assert.equal(await q.flush(1, 2000), true);
      assert.equal(await q.flushAll(2000), true);
      assert.ok(Date.now() - t0 < 1000);
      assert.equal(saved, 2);
    });
    await t.test('묶음 작업 중에 DB 연결이 끊겨도 서버는 살아 있다', { skip: db.kind !== 'postgres' && 'Postgres 만' }, async () => {
      await assert.rejects(db.driver.tx(async (x) => {
        const { pid } = await x.get('SELECT pg_backend_pid() AS pid');
        await db.driver.get('SELECT pg_terminate_backend(?)', [pid]);
        await new Promise((r) => setTimeout(r, 100));
        await x.get('SELECT 1 AS ok');
      }));
      await db.ping();
    });
    await t.test('묶음 작업이 실패하면 통째로 되돌린다', async () => {
      const before = (await db.counts()).accounts;
      await assert.rejects(db.driver.tx(async (x) => {
        await x.run('INSERT INTO accounts (username, hash, salt, role, created) VALUES (?, ?, ?, ?, ?)', ['ghost_9', 'a', 'b', 'user', 1]);
        throw new Error('일부러');
      }));
      assert.equal((await db.counts()).accounts, before);
    });
    await t.test('차단·신고·운영 기록·상태 보관', async () => {
      const a = await db.getAccount('alice_1'), b = await db.getAccount('bob_22');
      await db.addBlock(a.id, b.id, 'Boby');
      await db.addBlock(a.id, b.id, 'Boby');
      assert.equal((await db.blocks(a.id)).length, 1);
      await db.addReport({ reporterId: a.id, reporter: '가', targetId: b.id, target: '나', kind: 'abuse', memo: '', chat: '말' });
      const [r] = await db.openReports();
      assert.equal(await db.closeReport(r.id), 1);
      assert.equal((await db.openReports()).length, 0);
      await db.kvSet('k', { a: 1 });
      await db.kvSet('k', { a: 2 });
      assert.deepEqual(await db.kvGet('k'), { a: 2 });
      assert.equal(await db.kvGet('none'), null);
    });
    await together(t, db);
    await t.test('탈퇴: 딸린 자료가 모두 사라진다', async () => {
      const b = await db.getAccount('bob_22');
      const tok = await db.createSession(b.id);
      await db.deleteAccount(b.id);
      assert.ok(!await db.sessionAccount(tok));
      assert.equal((await db.listCharacters(b.id)).length, 0);
      const a = await db.getAccount('alice_1');
      assert.equal((await db.blocks(a.id)).length, 0);
      const [r] = await db.driver.all('SELECT * FROM reports', []);
      assert.equal(r.target, '(탈퇴)');
      assert.equal(r.chat, '');
    });
  } finally { await db.close(); }
}

// 친구·문파·장터·우편
async function together(t, db) {
  const names = (id, inst, n) => `${id}×${n}`;
  const refused = (why) => (e) => e instanceof Refused && e.why === why;
  // 캐릭터 하나 만들고 주인이 된다
  const who = async (name) => {
    const a = await db.createAccount(acc('u_' + name));
    const { id } = await db.createCharacter(a, name, 'mage', { gold: 0 }, 4);
    const c = await db.claimCharacter(id, a);
    return { id, name, rev: c.rev, acc: a };
  };
  let opN = 0;
  // 캐릭터 저장(남은 돈)과 딸린 일을 한 묶음으로
  const save = (c, gold, kind, run, op = `t:${++opN}`) => db.saveCharacter(c.id, c.rev, 1, 0, JSON.stringify({ gold }), [{ op, kind, run }]);
  const goldOf = async (c) => JSON.parse((await db.getCharacter(c.id)).data).gold;
  const list = (c, item, n, price) => save(c, 0, 'sell', (x) => putSale(x, c, { cat: 'mat', item, inst: {}, n, price })).then((r) => r[0].id);
  const buy = (c, id, n, price, gold, op) => save(c, gold, 'buy', (x) => takeSale(x, c, { id, n, price }, names, db.rowLock), op);
  const [ann, bea, cho, dal] = await Promise.all(['안나', '베아', '초롱', '달님'].map(who));

  await t.test('친구: 신청, 수락, 서로 신청하면 바로 친구, 지우기', async () => {
    assert.equal(await db.friendAsk(ann.id, bea.id), 'sent');
    await assert.rejects(db.friendAsk(ann.id, bea.id), refused('asked'));
    assert.equal((await db.friends(bea.id)).reqs[0].name, '안나');
    await db.friendAnswer(bea.id, ann.id, true);
    await assert.rejects(db.friendAnswer(bea.id, ann.id, true), refused('gone'));
    for (const [a, b] of [[ann, bea], [bea, ann]]) { const f = await db.friends(a.id); assert.deepEqual([f.list.map((x) => x.name), f.reqs.length, f.sent.length], [[b.name], 0, 0]); }
    await assert.rejects(db.friendAsk(bea.id, ann.id), refused('already'));
    assert.equal(await db.friendAsk(ann.id, cho.id), 'sent');
    assert.equal(await db.friendAsk(cho.id, ann.id), 'friends');
    await db.friendAsk(ann.id, dal.id);
    await db.friendAnswer(dal.id, ann.id, false);
    assert.equal((await db.friends(ann.id)).sent.length, 0);
    await db.friendRemove(bea.id, ann.id);
    assert.deepEqual((await db.friends(ann.id)).list.map((x) => x.name), ['초롱']);
  });
  await t.test('친구: 어느 쪽도 정해진 수를 넘지 않는다', async () => {
    for (let i = 0; i < FRIENDS.max; i++) await db.driver.run('INSERT INTO friends (char_id, other_id, state, created) VALUES (?, ?, 1, 0)', [dal.id, 900000 + i]);
    await assert.rejects(db.friendAsk(dal.id, bea.id), refused('full'));
    await db.friendAsk(bea.id, dal.id);
    await assert.rejects(db.friendAnswer(dal.id, bea.id, true), refused('full'));
    assert.equal((await db.friends(bea.id)).sent.length, 1);      // 거절된 수락은 아무것도 바꾸지 않는다
    await db.driver.run('DELETE FROM friends WHERE char_id = ?', [dal.id]);
  });

  await t.test('장터: 묶음을 나눠 사고, 값은 수수료를 떼고 우편으로', async () => {
    const id = await list(ann, 'iron', 10, 30);
    assert.equal((await db.mySales(ann.id))[0].n, 10);
    const [r] = await buy(bea, id, 4, 30, 880);
    assert.equal(r.total, 120);
    assert.equal(await goldOf(bea), 880);
    assert.deepEqual((await db.mails(bea.id, 10)).map((m) => m.items), [[{ id: 'iron', n: 4 }]]);
    assert.deepEqual((await db.mails(ann.id, 10)).map((m) => m.gold), [120 - bazaarFee(120)]);
    assert.equal((await db.mySales(ann.id))[0].n, 6);
    // 할 수 없는 일이면 저장까지 통째로 없던 일이 된다
    for (const [c, n, price, why] of [[bea, 7, 30, 'few'], [bea, 1, 29, 'price'], [ann, 1, 30, 'mine']]) await assert.rejects(buy(c, id, n, price, 1), refused(why));
    await assert.rejects(buy(bea, 987654, 1, 30, 1), refused('gone'));
    assert.equal(await goldOf(bea), 880);
    await buy(bea, id, 6, 30, 700);
    assert.equal((await db.mySales(ann.id)).length, 0);
  });
  await t.test('장터: 여럿이 한꺼번에 사도 한 사람만 산다', async () => {
    for (let i = 0; i < 5; i++) {
      const id = await list(ann, 'tiger_claw', 1, 500), before = (await db.mails(ann.id, 99)).length;
      const got = await Promise.allSettled([buy(bea, id, 1, 500, 100), buy(cho, id, 1, 500, 100), buy(dal, id, 1, 500, 100), db.cancelSale(ann.id, id, names)]);
      const won = got.filter((r) => r.status === 'fulfilled' && r.value);
      assert.equal(won.length, 1);
      assert.equal((await db.mails(ann.id, 99)).length, before + 1);       // 판 값 하나 또는 거둔 물건 하나
    }
    let n = 0;
    for (const c of [ann, bea, cho, dal]) for (const m of await db.mails(c.id, 99)) for (const it of m.items) if (it.id === 'tiger_claw') n++;
    assert.equal(n, 5);
  });
  await t.test('장터: 답을 못 받아 같은 일을 다시 해도 한 번만 된다', async () => {
    const id = await list(ann, 'ember', 5, 10), op = 'again:1';
    const [a] = await buy(cho, id, 2, 10, 50, op), [b] = await buy(cho, id, 2, 10, 50, op);
    assert.deepEqual(a, b);
    assert.equal((await db.mySales(ann.id)).find((x) => x.id === id).n, 3);
  });
  await t.test('장터: 칸 수, 때가 지나면 우편으로', async () => {
    while ((await db.mySales(ann.id)).length < BAZAAR.slots) await list(ann, 'herb', 1, 5);
    await assert.rejects(list(ann, 'herb', 1, 5), refused('full'));
    await db.driver.run('UPDATE market SET until = 1 WHERE seller_id = ?', [ann.id]);
    assert.equal((await db.sales({ sort: 'low', page: 0 })).list.length, 0);
    const [x, y] = await Promise.all([db.expireSales(names), db.expireSales(names)]);   // 서버 둘이 함께 치워도
    assert.equal(x.length + y.length, BAZAAR.slots);
    assert.equal((await db.mySales(ann.id)).length, 0);
  });
  await t.test('장터: 분류, 물건, 차례, 쪽 나누기', async () => {
    for (let i = 0; i < 9; i++) await list(ann, i % 2 ? 'iron' : 'herb', 1, 100 - i);
    for (let i = 0; i < 9; i++) await list(bea, 'iron', 1, 50 + i);
    for (let i = 0; i < 9; i++) await list(cho, 'iron', 1, 70 + i);
    const p0 = await db.sales({ sort: 'low', page: 0 }), p1 = await db.sales({ sort: 'low', page: 1 });
    assert.deepEqual([p0.list.length, p0.more, p1.list.length, p1.more], [BAZAAR.page, true, 27 - BAZAAR.page, false]);
    const all = [...p0.list, ...p1.list].map((r) => r.price);
    assert.deepEqual(all, [...all].sort((a, b) => a - b));
    assert.ok((await db.sales({ items: ['herb'], sort: 'high', page: 0 })).list.every((r) => r.item === 'herb'));
    assert.equal((await db.sales({ cat: 'weapon', sort: 'new', page: 0 })).list.length, 0);
    assert.equal((await db.sales({ items: [], sort: 'new', page: 0 })).list.length, 0);
    assert.equal(await db.lowPrice('iron', 0), 50);
    assert.equal(await db.lowPrice('iron', 3), 0);
  });
  await t.test('저장 대기열: 거래는 밀려도 버리지 않고, 답을 잃어도 한 번만, 거절되면 그것만 뺀다', async () => {
    let cut = 2;
    // 처음 두 번은 다 해 놓고 답을 못 준다(COMMIT 뒤에 연결이 끊긴 것처럼)
    const flaky = { saveCharacter: async (...x) => { const r = await db.saveCharacter(...x); if (cut-- > 0) throw new Error('끊김'); return r; } };
    const q = new SaveQueue(flaky, { log: quiet }), done = [], failed = [];
    const before = (await db.mySales(dal.id)).length;
    const sell = (gold, item, extra = {}) => q.put(dal.id, dal.rev, 1, 0, JSON.stringify({ gold }), { op: `q:${item}`, kind: 'sell', run: (x) => putSale(x, dal, { cat: 'mat', item, inst: {}, n: 1, price: 1 }), done: (r) => done.push(r.item), ...extra });
    sell(5, 'iron'); sell(4, 'herb');
    sell(3, 'ember', { run: async () => { throw new Refused('full'); }, fail: (e) => { failed.push(e.why); q.put(dal.id, dal.rev, 1, 0, '{"gold":33}'); } });
    q.put(dal.id, dal.rev, 1, 0, '{"gold":2}');       // 뒤이은 보통 저장이 앞의 거래를 지우지 않는다
    assert.equal(await q.flushAll(8000), true);
    assert.deepEqual([done, failed], [['iron', 'herb'], ['full']]);
    assert.equal((await db.mySales(dal.id)).length, before + 2);
    assert.equal(await goldOf(dal), 33);
    // 되돌릴 수 없는 일이면 기다리던 저장까지 버린다
    q.put(dal.id, dal.rev, 1, 0, '{"gold":99}', { op: 'q:drop', kind: 'mail', run: (x) => takeMail(x, dal.id, [123456789]), fail: () => { q.put(dal.id, dal.rev, 1, 0, '{"gold":98}'); return 'drop'; } });
    assert.equal(await q.flushAll(8000), true);
    assert.equal(await goldOf(dal), 33);
  });
  await t.test('우편: 꺼내면 사라지고, 남의 우편은 못 꺼낸다', async () => {
    const m = await db.addMail(cho.id, { kind: 'gift', title: '선물', gold: 70, items: [{ id: 'a_head_1', n: 1, r: 1, e: 2, o: [['mhp', 3]] }] });
    assert.deepEqual((await db.mails(cho.id, 99)).at(-1), m);
    await assert.rejects(save(bea, 1, 'mail', (x) => takeMail(x, bea.id, [m.id])), refused('gone'));
    await save(cho, 70, 'mail', (x) => takeMail(x, cho.id, [m.id]));
    await assert.rejects(save(cho, 140, 'mail', (x) => takeMail(x, cho.id, [m.id])), refused('gone'));
    assert.equal(await goldOf(cho), 70);
  });

  await t.test('놀러 간 집: 하루에 글 한 번과 텃밭 돕기 한 번, 주인은 도움을 한 번만 받는다', async () => {
    const row = await db.homeRow(ann.id);
    assert.equal(row.name, '안나'); assert.equal(typeof row.data, 'string'); assert.ok(!await db.homeRow(987654321));
    await db.homeVisit(ann.id, bea.id, '베아', '2026-01-01', { word: 2 });
    await assert.rejects(db.homeVisit(ann.id, bea.id, '베아', '2026-01-01', { word: 1 }), refused('done'));
    await db.homeVisit(ann.id, bea.id, '베아', '2026-01-01', { help: 1 });
    await assert.rejects(db.homeVisit(ann.id, bea.id, '베아', '2026-01-01', { help: 1 }), refused('done'));
    await db.homeVisit(ann.id, cho.id, '초롱', '2026-01-02', { help: 1 });
    const book = await db.homeBook(ann.id, 10), b = book.find((x) => x.n === '베아');
    assert.equal(book.length, 2); assert.deepEqual([b.w, b.help], [2, 1]); assert.ok(Date.now() - b.at < 60000);
    assert.deepEqual((await db.homeHelps(ann.id)).sort(), ['베아', '초롱']); assert.deepEqual(await db.homeHelps(ann.id), []);
    assert.equal((await db.homeBook(ann.id, 1)).length, 1); assert.equal((await db.homeBook(bea.id, 10)).length, 0);
  });

  await t.test('문파: 세우기, 신청과 초대, 인원, 넘겨받기', async () => {
    const [{ id }] = await save(ann, 1, 'guild', (x) => makeGuild(x, ann.id, '청룡문'));
    await assert.rejects(save(ann, 0, 'guild', (x) => makeGuild(x, ann.id, '백호문')), refused('member'));
    await assert.rejects(save(bea, 0, 'guild', (x) => makeGuild(x, bea.id, '청룡문')), refused('name'));
    assert.equal(await db.guildJoinPut(id, bea.id, 'ask'), 'sent');
    await assert.rejects(db.guildJoinPut(id, bea.id, 'ask'), refused('asked'));
    assert.equal(await db.guildJoinPut(id, bea.id, 'inv'), 'match');
    await assert.rejects(db.guildAdmit(id, cho.id, 'ask'), refused('gone'));       // 신청한 적 없는 사람은 들일 수 없다
    // 두 장로가 한꺼번에 받아도 한 번만 들어온다
    assert.equal((await Promise.allSettled([db.guildAdmit(id, bea.id, 'ask'), db.guildAdmit(id, bea.id, 'ask')])).filter((r) => r.status === 'fulfilled').length, 1);
    for (let i = 0; i < GUILD.max - 2; i++) await db.driver.run('INSERT INTO guild_members (char_id, guild_id, grade, joined) VALUES (?, ?, 0, 0)', [800000 + i, id]);
    await db.guildJoinPut(id, cho.id, 'inv');
    await assert.rejects(db.guildAdmit(id, cho.id, 'inv'), refused('full'));
    await db.driver.run('DELETE FROM guild_members WHERE char_id >= 800000');
    await db.guildAdmit(id, cho.id, 'inv');
    await db.guildGrade(id, cho.id, 1);
    await db.saveGuild({ id, level: 3, xp: 20, week: { k: '2026-12-21', p: [1, 2, 3] }, vil: { em: [1, 2, 3], lv: { hall: 2 } } });
    const g = await db.loadGuild(id);
    assert.deepEqual([g.level, g.xp, g.week.p, g.members.map((m) => [m.name, m.grade])], [3, 20, [1, 2, 3], [['안나', 2], ['초롱', 1], ['베아', 0]]]);
    assert.deepEqual([g.vil.em, g.vil.lv.hall, (await db.guildLooks([ann.id, cho.id])).length], [[1, 2, 3], 2, 2]);
    assert.deepEqual((await db.findGuilds('청')).map((x) => [x.name, x.n]), [['청룡문', 3]]);
    assert.equal((await db.findGuilds('%')).length, 0);
    // 문주가 캐릭터를 지우면 장로가 문주가 되고, 마지막 사람이 지우면 문파도 사라진다
    assert.equal(await db.deleteCharacter(ann.id, ann.acc), true);
    assert.deepEqual((await db.loadGuild(id)).members.map((m) => [m.name, m.grade]), [['초롱', 2], ['베아', 0]]);
    for (const table of ['market WHERE seller_id', 'mail WHERE char_id', 'friends WHERE char_id', 'trades WHERE char_id', 'home_visits WHERE owner_id']) assert.equal((await db.driver.all(`SELECT 1 AS x FROM ${table} = ?`, [ann.id])).length, 0, table);
    await db.deleteAccount(cho.acc);
    await db.deleteAccount(bea.acc);
    assert.equal(await db.loadGuild(id), null);
  });
}

test('SQLite', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tigerhill-db-'));
  await suite(t, () => openDb({ dataDir: dir, log: quiet }));
  await t.test('다시 열어도 자료가 남고, 백업 파일도 열린다', async () => {
    const db = await openDb({ dataDir: dir, log: quiet });
    assert.ok(await db.getAccount('alice_1'));
    fs.mkdirSync(path.join(dir, 'b'));
    await db.backup(path.join(dir, 'b', 'game.db'));
    await db.close();
    const copy = await openDb({ dataDir: path.join(dir, 'b'), log: quiet });
    assert.ok(await copy.getAccount('alice_1'));
    await copy.close();
  });
});

const url = process.env.TEST_DATABASE_URL;
test('Postgres', { skip: !url && 'TEST_DATABASE_URL 없음' }, (t) => suite(t, () => openDb({ databaseUrl: url, dbPoolMax: 4, log: quiet })));

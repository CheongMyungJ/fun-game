// 저장소 단위 테스트. TEST_DATABASE_URL 이 있으면 Postgres 로도 돌린다(빈 데이터베이스여야 한다).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openDb } from '../../server/db/index.js';
import { SaveQueue } from '../../server/db/saves.js';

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

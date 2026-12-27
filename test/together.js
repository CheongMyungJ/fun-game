// 함께하기 통합 테스트: 친구, 문파, 장터, 우편함. 서버가 갑자기 꺼져도 물건과 돈이 늘거나 사라지지 않는지까지.  `node test/together.js`
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { check, step, api, Bot, sleep, serverErrors, runSuite, join, startServer, stopServer } from './harness.js';
import { BAZAAR, bazaarFee } from '../shared/bazaar.js';
import { GUILD, guildQuests } from '../shared/guild.js';
import { NPC_BY_ID } from '../shared/world.js';

const ENV = { AUTH_LIMIT: '1000', REGISTER_LIMIT: '1000', MAX_CONN_PER_IP: '60' };
const sys = (re) => (g) => g.t === 'sys' && re.test(g.text);
const msg = (t, s) => (g) => g.t === t && (!s || g.s === s);
const errOf = (p) => p.then(() => null, (e) => e);
const open = (srv) => new DatabaseSync(path.join(srv.dataDir, 'game.db'));

// 보내고 답을 기다린다
function ask(b, o, pred, desc) { const m = b.mark(); b.send(o); return b.waitFor(pred, m, 2500, desc || JSON.stringify(o)); }
async function relog(b, wait = 60) {
  b.close(); await sleep(wait);
  const n = new Bot(b.name);
  Object.assign(n, { token: b.token, charId: b.charId, name: b.name });
  await n.connect(b.token, b.charId);
  await n.waitFor(msg('mail'), 0, 2000, '우편');
  return n;
}
async function gold(b, n) { const m = b.mark(), want = b.me.gold + n; b.cmd('/gold ' + n); await b.waitFor((g) => g.t === 'me' && g.gold === want, m, 2000, '엽전'); }
async function give(b, id, n = 1, r = '') { const m = b.mark(); b.cmd(`/give ${id} ${n} ${r}`); await b.waitFor(msg('inv'), m, 2000, '가방'); }

// ---------------------------------------------------------------- 친구
async function friends() {
  const a = await join('fr_a', '가람'), b = await join('fr_b', '나리', 'archer');
  let c = await join('fr_c', '다솜', 'mage');
  const set = (n) => (g) => g.t === 'friends' && g.s === 'set' && n(g);
  c.close(); await sleep(80);

  let mb = b.mark(), ma = a.mark();
  a.send({ t: 'friendReq', id: b.me.id });
  const req = await b.waitFor(msg('friends', 'req'), mb, 2000, '신청');
  check('친구: 신청이 상대에게 바로 뜸', req.n === '가람' && req.cid === a.charId);
  await ask(a, { t: 'friendReq', n: '나리' }, sys(/이미 신청/));
  b.send({ t: 'friendAns', cid: req.cid, ok: 1 });
  const [la, lb] = await Promise.all([a.waitFor(set((g) => g.list.length === 1), ma, 2000, '목록'), b.waitFor(set((g) => g.list.length === 1), mb, 2000, '목록')]);
  check('친구: 수락하면 서로의 목록에 접속·직업·레벨·있는 곳', la.list[0].n === '나리' && la.list[0].on === 1 && la.list[0].c === 'archer' && la.list[0].lv === 1 && la.list[0].at === '범골 마을' && lb.list[0].n === '가람', JSON.stringify(la.list));

  // 접속해 있지 않은 사람에게 이름으로
  await ask(a, { t: 'friendReq', n: '다솜' }, sys(/신청을 보냈/));
  await ask(a, { t: 'friendReq', n: '없는사람' }, sys(/그런 이름/));
  await ask(a, { t: 'friendReq', n: '가람' }, sys(/내 캐릭터/));
  c = new Bot('다솜');
  const login = await api('POST', '/api/login', { username: 'fr_c', password: 'secret12' });
  c.charId = (await api('GET', '/api/characters', undefined, login.data.token)).data.characters[0].id; c.token = login.data.token; c.name = '다솜';
  await c.connect(c.token, c.charId);
  const lc = await c.waitFor(set((g) => g.reqs.length === 1), 0, 2000, '받아 둔 신청');
  check('친구: 접속해 있지 않아도 신청이 남음', lc.reqs[0].n === '가람');
  await ask(c, { t: 'friendAns', cid: 424242, ok: 1 }, () => false).catch(() => {});
  await ask(c, { t: 'friendAns', cid: a.charId, ok: 0 }, set((g) => g.reqs.length === 0));
  check('친구: 거절하면 신청이 사라짐', (await ask(a, { t: 'friends' }, set(() => true))).sent.length === 0);

  // 들어오고 나갈 때
  ma = a.mark();
  b.close();
  await a.waitFor(msg('friends', 'off'), ma, 2000, '나감');
  let off = await ask(a, { t: 'friends' }, set(() => true));
  check('친구: 나간 친구는 마지막 접속 시각', off.list[0].on === 0 && Date.now() - off.list[0].seen < 5000);
  const b2 = await relog(b);
  const on = await a.waitFor(msg('friends', 'on'), ma, 2000, '들어옴');
  check('친구: 들어오면 알림(잠깐 끊긴 것은 조용히)', on.n === '나리' && on.quiet === 1);

  // 차단: 친구가 풀리고, 신청해도 오지 않지만 보낸 사람은 모른다
  mb = b2.mark(); ma = a.mark();
  b2.send({ t: 'block', id: a.me.id });
  await Promise.all([a.waitFor(set((g) => !g.list.length), ma, 2000, '빈 목록'), b2.waitFor(set((g) => !g.list.length), mb, 2000, '빈 목록')]);
  mb = b2.mark();
  await ask(a, { t: 'friendReq', n: '나리' }, sys(/신청을 보냈/));
  check('친구: 차단한 사람에게서는 신청이 오지 않음', !!await errOf(b2.waitFor(msg('friends', 'req'), mb, 400)));
  await ask(b2, { t: 'friendReq', n: '가람' }, sys(/차단한 사람/));
  // 캐릭터를 지우면 목록에서도 사라진다
  await ask(a, { t: 'friendReq', id: c.me.id }, sys(/신청을 보냈/));
  await ask(c, { t: 'friendAns', cid: a.charId, ok: 1 }, sys(/친구가 되었/));
  ma = a.mark();
  await api('DELETE', '/api/characters/' + c.charId, undefined, c.token);
  check('친구: 캐릭터를 지우면 목록에서 사라짐', !(await a.waitFor(set((g) => !g.list.length), ma, 2000, '빈 목록')).list.length);
  a.close(); b2.close();
}

// ---------------------------------------------------------------- 문파
async function guild(srv) {
  let a = await join('gd_a', '문주님'), b = await join('gd_b', '장로님', 'archer'), c = await join('gd_c', '문하님', 'mage');
  const set = (n = () => true) => (g) => g.t === 'guild' && g.s === 'set' && n(g.g);
  await a.tp(0, 200); await b.tp(3, 200); await c.tp(5, 200);
  await ask(a, { t: 'guildMake', n: '청룡문' }, sys(/레벨 10부터/));
  a.cmd('/lv 10'); await gold(a, 4000 - a.me.gold);
  await ask(a, { t: 'guildMake', n: '청룡문' }, sys(/엽전이 모자/));
  await gold(a, 7000);
  const g0 = a.me.gold;
  for (const n of ['용', '이름이너무긴문파다', '운영자모임', '청 룡']) a.send({ t: 'guildMake', n });
  await sleep(100);
  check('문파: 이름 규칙에 맞지 않으면 돈도 빠지지 않음', a.me.gold === g0);
  let ma = a.mark(), mb = b.mark();
  const mk = await ask(a, { t: 'guildMake', n: '청룡문' }, set());
  check('문파: 5,000냥으로 세움', a.me.gold === g0 - GUILD.cost && mk.g.n === '청룡문' && mk.g.me === 2 && mk.g.lv === 1 && mk.g.m.length === 1, String(a.me.gold));
  check('문파: 곁에 있는 사람에게 이름표가 보임', (await b.waitFor((g) => g.t === 'look' && g.gn === '청룡문', mb, 2000, '이름표')).id === a.me.id);
  check('문파: 문파 레벨만큼 경험치와 엽전이 는다', a.me.mods.xp === 0.01 && a.me.mods.gold === 0.01, JSON.stringify(a.me.mods));

  // 같은 이름은 안 되고 돈은 돌려받는다
  c.cmd('/lv 12'); await gold(c, 9000);
  const gc = c.me.gold;
  await ask(c, { t: 'guildMake', n: '청룡문' }, sys(/이미 있는 문파/));
  await sleep(50);
  check('문파: 이름이 겹치면 돈을 돌려받음', c.me.gold === gc);

  // 초대 → 수락
  mb = b.mark();
  a.send({ t: 'guildInv', id: b.me.id });
  const inv = await b.waitFor(msg('guild', 'inv'), mb, 2000, '초대');
  b.send({ t: 'guildAns', id: inv.id, ok: 1 });
  check('문파: 초대를 받아들이면 문하가 됨', (await b.waitFor(set(), mb, 2000, '문파')).g.me === 0 && inv.gn === '청룡문');
  await ask(b, { t: 'guildInv', id: c.me.id }, sys(/권한이 없/));
  // 찾기 → 신청 → 수락
  const found = await ask(c, { t: 'guildFind', q: '청룡' }, msg('guild', 'found'));
  check('문파: 찾기', found.list.length === 1 && found.list[0].n === 2);
  ma = a.mark();
  await ask(c, { t: 'guildAsk', id: found.list[0].id }, sys(/청했습니다/));
  const asks = (await a.waitFor(set((g) => g.asks.length === 1), ma, 2000, '신청')).g.asks;
  await ask(b, { t: 'guildJudge', cid: c.charId, ok: 1 }, sys(/권한이 없/));
  await ask(a, { t: 'guildGrade', cid: b.charId, g: 1 }, set((g) => g.m.find((x) => x.cid === b.charId).g === 1));
  let mc = c.mark();
  b.send({ t: 'guildJudge', cid: asks[0].cid, ok: 1 });
  check('문파: 장로가 신청을 받아들임', (await c.waitFor(set(), mc, 2000, '문파')).g.m.length === 3);

  // 문파 대화, 알림글
  const d = await join('gd_d', '남남이');
  const md = d.mark(); mc = c.mark();
  a.send({ t: 'chat', text: '문파 여러분', ch: 'guild' });
  await c.waitFor((g) => g.t === 'chat' && g.ch === 'guild' && g.text === '문파 여러분', mc, 2000, '문파 대화');
  check('문파: 대화는 문파원에게만', !d.log.slice(md).some((g) => g.t === 'chat'));
  await ask(d, { t: 'chat', text: '안녕', ch: 'guild' }, sys(/문파에 들어 있지/));
  await ask(b, { t: 'guildNote', text: '토요일 밤에  모여요\n씨발' }, set((g) => /^토요일 밤에 {2}모여요 \*\*$/.test(g.note)));
  await ask(c, { t: 'guildNote', text: '몰래' }, sys(/권한이 없/));

  // 문파 마을: 문장과 지을 곳은 장로부터, 재료는 누구나. 마을은 문파와 함께 저장된다
  mb = b.mark(); const vil = (n) => (g) => g.t === 'gv' && g.s === 'set' && n(g.v);
  c.send({ t: 'gv', a: 'mark', e: [3, 2, 1] }); a.send({ t: 'gv', a: 'mark', e: [4, 1, 2] });
  check('문파 마을: 문장은 장로부터 바꾸고 모두에게 보인다', (await b.waitFor(vil((v) => v.em.join() !== '0,0,0'), mb, 2000, '문장')).v.em.join() === '4,1,2');
  let at = a.mark(); a.send({ t: 'gv', a: 'go' }); await a.waitFor(msg('gv', 'in'), at, 3000, '마을로'); a.send({ t: 'gv', a: 'plan', id: 'hall' }); await b.waitFor(vil((v) => v.on?.id === 'hall'), mb, 2000, '지을 곳');
  a.send({ t: 'gv', a: 'give', gold: 700 }); const put = await b.waitFor(vil((v) => v.on?.got.m > 0), mb, 2000, '보탠 엽전');
  check('문파 마을: 보탠 엽전이 모두에게 보인다', put.v.on.got.m === Math.min(700, put.v.on.need.m), JSON.stringify(put.v.on.got));
  at = a.mark(); a.send({ t: 'gv', a: 'out' }); await a.waitFor(msg('gv', 'out'), at, 3000, '마을 밖으로');

  // 직위와 내보내기
  await ask(b, { t: 'guildKick', cid: a.charId }, sys(/권한이 없/));
  await ask(b, { t: 'guildGrade', cid: c.charId, g: 1 }, sys(/권한이 없/));
  await ask(a, { t: 'guildLeave' }, sys(/문주는 먼저/));
  await ask(a, { t: 'guildEnd' }, sys(/문주 혼자/));
  mc = c.mark();
  b.send({ t: 'guildKick', cid: c.charId });
  await c.waitFor(msg('guild', 'none'), mc, 2000, '내보내짐');
  check('문파: 나가면 힘도 사라짐', !c.me.mods.xp);
  mb = b.mark();
  a.send({ t: 'guildGrade', cid: b.charId, g: 2 });
  const hand = await b.waitFor(set((g) => g.me === 2), mb, 2000, '문주');
  check('문파: 문주 자리를 넘기면 앞 문주는 장로', hand.g.m.find((x) => x.cid === a.charId).g === 1);

  // 접속해 있지 않은 사람에게 초대, 서버를 껐다 켜도 남는다. 문파 레벨 5
  c.close(); await sleep(60);
  await ask(b, { t: 'guildInv', n: '문하님' }, sys(/초대했습니다/));
  for (const x of [a, b, c, d]) x.close();
  await stopServer(srv, true);
  const db = open(srv);
  const row = db.prepare('SELECT * FROM guilds WHERE name = ?').get('청룡문'), wk = JSON.parse(row.week), qs = guildQuests(wk.k, wk.s);
  check('문파: 주간 의뢰가 문파원 수에 맞춰 저장됨', wk.s === 3 && qs.length === 3 && qs[0].n > guildQuests(wk.k, 1)[0].n, row.week);
  db.prepare('UPDATE guilds SET level = 5, week = ? WHERE id = ?').run(JSON.stringify({ k: '2020-01-06', s: 9, p: [5, 5, 5], c: [1, 0, 0] }), row.id);
  db.close();
  Object.assign(srv, await startServer(ENV, srv.dataDir));
  b = await relog(b); c = await relog(c);
  const again = await b.waitFor(set(), 0, 2000, '문파');
  check('문파: 서버를 다시 켜도 그대로이고, 한 주가 지나면 의뢰가 새로 시작됨', again.g.lv === 5 && again.g.me === 2 && again.g.wk.p.every((x) => x === 0) && again.g.wk.c.every((x) => !x) && again.g.wk.s === 2, JSON.stringify(again.g.wk));
  check('문파 마을: 서버를 다시 켜도 문장과 짓던 것이 그대로다', again.g.vil.em.join() === '4,1,2' && again.g.vil.on?.id === 'hall' && again.g.vil.on.got.m === put.v.on.got.m, JSON.stringify(again.g.vil).slice(0, 200));
  await sleep(50);
  check('문파: 레벨 5면 5%', b.me.mods.xp === 0.05 && b.me.mods.gold === 0.05);
  const none = await c.waitFor((g) => g.t === 'guild' && g.s === 'none' && g.inv.length, 0, 2000, '남은 초대');
  check('문파: 접속해 있지 않아도 초대가 남음', none.inv[0].n === '청룡문');
  await ask(c, { t: 'guildAns', id: none.inv[0].id, ok: 1 }, set());
  // 문주가 캐릭터를 지우면 장로가 이어받는다(가는 접속해 있지 않다)
  mc = c.mark();
  await api('DELETE', '/api/characters/' + b.charId, undefined, b.token);
  const heir = await c.waitFor(set((g) => g.m.length === 2), mc, 2000, '이어받기');
  check('문파: 문주가 사라지면 장로가 문주가 됨', heir.g.m.find((x) => x.g === 2)?.cid === a.charId);
  await ask(c, { t: 'guildLeave' }, msg('guild', 'none'));
  a = await relog(a);
  await a.waitFor(set((g) => g.me === 2), 0, 2000, '문주');
  await ask(a, { t: 'guildEnd' }, msg('guild', 'none'));
  check('문파: 혼자 남으면 해산', (await ask(a, { t: 'guildFind', q: '청룡' }, msg('guild', 'found'))).list.length === 0);
  for (const x of [a, b, c]) x.close();
}

// ---------------------------------------------------------------- 장터와 우편
async function market(srv) {
  let s = await join('mk_s', '장사꾼'), b = await join('mk_b', '손님하나'), c = await join('mk_c', '손님둘');
  const mine = (n) => (g) => g.t === 'mk' && g.s === 'mine' && (n === undefined || g.list.length === n);
  const buy = (r, n = r.it.n) => ({ t: 'mkBuy', id: r.id, n, price: r.price });
  await gold(b, 20000); await gold(c, 20000);
  await give(s, 'iron_ore', 30); await give(s, 'w_sword_4', 1, 3); await give(s, 'c_head_gat'); await give(s, 'tg_hanji');
  const sword = s.inv[s.slotOf('w_sword_4')], start = b.me.gold;

  // 올리기
  await ask(s, { t: 'mkSell', slot: s.slotOf('tg_hanji'), item: 'tg_hanji', n: 1, price: 10 }, sys(/올릴 수 없는/));
  const n0 = s.count('iron_ore');
  for (const bad of [{ n: 0, price: 10 }, { n: 99, price: 10 }, { n: 1.5, price: 10 }, { n: 1, price: -5 }, { n: 1, price: 1e12 }, { n: 1 }]) s.send({ t: 'mkSell', slot: s.slotOf('iron_ore'), item: 'iron_ore', ...bad });
  s.send({ t: 'mkSell', slot: s.slotOf('iron_ore'), item: 'jade', n: 1, price: 10 });
  await sleep(100);
  check('장터: 말이 안 되는 수와 값은 받지 않음', s.count('iron_ore') === n0);
  await ask(s, { t: 'mkSell', slot: s.slotOf('iron_ore'), item: 'iron_ore', n: 20, price: 40 }, mine(1));
  await ask(s, { t: 'mkSell', slot: s.slotOf('w_sword_4'), item: 'w_sword_4', n: 1, price: 3000 }, mine(2));
  await ask(s, { t: 'mkSell', slot: s.slotOf('c_head_gat'), item: 'c_head_gat', n: 1, price: 900 }, mine(3));
  check('장터: 올린 만큼 가방에서 빠짐', s.count('iron_ore') === n0 - 20 && s.slotOf('w_sword_4') < 0);
  s.close();

  // 보기: 분류, 검색
  const list = async (o) => (await ask(b, { t: 'mkList', ...o }, msg('mk', 'list'))).list;
  const weapons = await list({ cat: 'weapon' });
  check('장터: 분류로 보기, 장비의 옵션이 그대로 보임', weapons.length === 1 && JSON.stringify(weapons[0].it.o) === JSON.stringify(sword.o) && weapons[0].by === '장사꾼');
  const iron = (await list({ q: '철 광' }))[0];
  check('장터: 이름으로 찾기', iron.it.id === 'iron_ore' && iron.it.n === 20 && (await list({ q: '없는물건' })).length === 0);
  check('장터: 값 차례', (await list({ sort: 'high' })).map((r) => r.price).join() === '3000,900,40');
  check('장터: 같은 등급의 가장 싼 값', (await ask(b, { t: 'mkLow', item: 'w_sword_4', r: 3 }, msg('mk', 'low'))).price === 3000);

  // 사기
  await b.tp(0, 100);
  await ask(b, buy(iron, 5), sys(/마을 안에서만/));
  await b.tpNpc('merchant_beomgol');
  await ask(b, { ...buy(iron, 5), price: 1 }, sys(/값이 달라/));
  await ask(b, buy(iron, 21), sys(/20개뿐/));
  await sleep(50);
  check('장터: 할 수 없는 거래는 돈이 그대로', b.me.gold === start);
  let m = b.mark();
  b.send(buy(iron, 5));
  await b.waitFor(msg('mk', 'bought'), m, 2000, '삼');
  await b.waitFor(msg('inv'), m, 2000, '가방');
  check('장터: 산 만큼 값을 내고 가방에 들어옴', b.me.gold === start - 200 && b.count('iron_ore') === 5, `${b.me.gold} ${b.count('iron_ore')}`);
  await ask(b, buy(weapons[0]), msg('mk', 'bought'));
  await sleep(50);
  const got = b.inv[b.slotOf('w_sword_4')];
  check('장터: 등급·옵션이 그대로 넘어옴', JSON.stringify([got.r, got.e, got.o, got.u]) === JSON.stringify([sword.r, sword.e, sword.o, sword.u]));

  // 두 사람이 같은 것을 한꺼번에
  await sleep(200);
  const gat = (await list({ cat: 'look' }))[0], gb = b.me.gold, gc = c.me.gold;
  const [mb, mc] = [b.mark(), c.mark()];
  b.send(buy(gat)); c.send(buy(gat));
  const res = await Promise.all([[b, mb], [c, mc]].map(([x, k]) => x.waitFor((g) => g.t === 'mk' && (g.s === 'bought' || g.s === 'miss'), k, 2000, '결과')));
  await sleep(80);
  check('장터: 둘이 한꺼번에 사면 한 사람만', res.filter((r) => r.s === 'bought').length === 1 && b.count('c_head_gat') + c.count('c_head_gat') === 1 && b.me.gold + c.me.gold === gb + gc - 900);

  // 판 사람은 나중에 들어와 우편으로 받는다
  s = await relog(s);
  const mails = s.log.findLast(msg('mail')).list, want = [200, 3000, 900].map((v) => v - bazaarFee(v));
  check('우편: 접속해 있지 않을 때 판 값이 수수료를 떼고 와 있음', mails.map((x) => x.gold).sort((x, y) => x - y).join() === [...want].sort((x, y) => x - y).join(), JSON.stringify(mails));
  const gs = s.me.gold;
  await ask(s, { t: 'mailTake' }, (g) => g.t === 'mail' && !g.list.length);
  await sleep(50);
  check('우편: 모두 받기', s.me.gold === gs + want.reduce((x, y) => x + y, 0));
  s.send({ t: 'mailTake', id: mails[0].id }); await sleep(80);
  check('우편: 같은 것을 두 번 받을 수 없음', s.me.gold === gs + want.reduce((x, y) => x + y, 0));

  // 거두기, 10칸
  const left = (await ask(s, { t: 'mkMine' }, mine())).list;
  await ask(b, { t: 'mkCancel', id: left[0].id }, sys(/이미 팔렸거나/));
  await ask(s, { t: 'mkCancel', id: left[0].id }, mine(0));
  await sleep(50);
  check('장터: 거두면 남은 만큼 돌아옴', left[0].it.n === 15 && s.count('iron_ore') === n0 - 5);
  for (let i = 1; i <= BAZAAR.slots; i++) await ask(s, { t: 'mkSell', slot: s.slotOf('iron_ore'), item: 'iron_ore', n: 1, price: i }, mine(i));
  const have = s.count('iron_ore');
  await ask(s, { t: 'mkSell', slot: s.slotOf('iron_ore'), item: 'iron_ore', n: 1, price: 5 }, sys(/10가지까지/));
  await sleep(50);
  check('장터: 열 칸이 차면 더 올릴 수 없고 물건은 돌아옴', s.count('iron_ore') === have);

  // 48시간이 지나면 우편으로. 가방이 가득하면 남겨 둔다
  const db = open(srv);
  db.prepare('UPDATE market SET until = 1').run();
  db.close();
  await sleep(2100);
  for (let i = 0; i < 3; i++) { s.cmd('/give a_head_1 30'); await sleep(40); }
  s.inv.forEach((it, i) => { if (it && it.id !== 'a_head_1') s.send({ t: 'drop', slot: i, n: it.n || 1 }); });
  await sleep(100);
  s.cmd('/give a_head_1 30'); await sleep(80);
  m = s.mark();
  await ask(s, { t: 'mkMine' }, mine(0));
  const back = await s.waitFor((g) => g.t === 'mail' && g.list.length === BAZAAR.slots, m, 2000, '돌아온 물건');
  check('장터: 때가 지난 물건은 우편으로 돌아옴', back.list.every((x) => x.kind === 'back' && x.items[0].id === 'iron_ore'));
  await ask(s, { t: 'mailTake' }, sys(/빈칸이 모자/));
  s.send({ t: 'drop', slot: 0, n: 1 }); await sleep(60);
  await ask(s, { t: 'mailTake' }, (g) => g.t === 'mail' && !g.list.length);
  await sleep(60);
  check('우편: 가방이 가득하면 남아 있다가, 빈칸이 생기면 받음', s.count('iron_ore') === BAZAAR.slots);
  for (const x of [s, b, c]) x.close();
}

// ---------------------------------------------------------------- 갑자기 꺼짐
const ORE = 'jade';
// DB 에 적힌 것만으로 옥과 엽전을 모두 더한다. 떼어 간 수수료까지 합치면 늘 처음과 같아야 한다
function audit(srv, ids) {
  const db = open(srv);
  let ore = 0, gold = 0;
  const addItems = (l) => { for (const it of l) if (it?.id === ORE) ore += it.n; };
  for (const id of ids) {
    const d = JSON.parse(db.prepare('SELECT data FROM characters WHERE id = ?').get(id).data);
    addItems(d.inv); gold += d.gold;
    for (const r of db.prepare('SELECT * FROM market WHERE seller_id = ?').all(id)) if (r.item === ORE) ore += r.n;
    for (const r of db.prepare('SELECT * FROM mail WHERE char_id = ?').all(id)) { addItems(JSON.parse(r.items)); gold += r.gold; }
  }
  let fee = 0;
  for (const r of db.prepare("SELECT detail FROM trades WHERE kind = 'buy'").all()) { const d = JSON.parse(r.detail); if (d.item === ORE) fee += d.total - d.paid.gold; }
  db.close();
  return { ore, gold: gold + fee };
}
async function crash(srv) {
  const names = ['난리하나', '난리둘', '난리셋'];
  let bots = await Promise.all(names.map((n, i) => join('cr_' + i, n)));
  for (const b of bots) { await gold(b, 5000); await give(b, ORE, 90); }
  bots = await Promise.all(bots.map((b) => relog(b)));       // 여기까지 저장된 상태로 시작한다
  const ids = bots.map((b) => b.charId), first = audit(srv, ids);
  check('갑자기 꺼짐: 시작할 때의 합', first.ore === 270 && first.gold > 15000, JSON.stringify(first));

  let seen = [], traded = 0;
  // 셋이 마구 올리고 사고 거두고 받는다
  const mess = (b, n) => {
    for (let i = 0; i < n; i++) {
      const k = Math.random(), r = seen[Math.floor(Math.random() * seen.length)], slot = b.slotOf(ORE);
      if (k < 0.35 && slot >= 0) b.send({ t: 'mkSell', slot, item: ORE, n: 1 + Math.floor(Math.random() * 3), price: 10 + Math.floor(Math.random() * 20) });
      else if (k < 0.75 && r) b.send({ t: 'mkBuy', id: r.id, n: 1, price: r.price });
      else if (k < 0.85 && r) b.send({ t: 'mkCancel', id: r.id });
      else b.send({ t: 'mailTake' });
    }
  };
  const look = async () => { const g = await ask(bots[0], { t: 'mkList', q: '옥 원석', sort: 'new' }, msg('mk', 'list')).catch(() => null); if (g) seen = g.list; };
  for (let round = 0; round < 7; round++) {
    for (let k = 0; k < 3; k++) { for (const b of bots) mess(b, 4); await sleep(25); await look(); }
    for (const b of bots) mess(b, 6);
    await sleep(round * 2.5);                                 // 꺼지는 순간을 조금씩 달리한다
    srv.child.kill('SIGKILL');
    for (let i = 0; i < 100 && !srv.child.exited; i++) await sleep(10);
    const now = audit(srv, ids);
    if (now.ore !== first.ore || now.gold !== first.gold) { check(`갑자기 꺼짐 ${round}: 옥과 엽전의 합이 그대로`, false, JSON.stringify([first, now])); break; }
    Object.assign(srv, await startServer(ENV, srv.dataDir));
    bots = await Promise.all(bots.map((b) => relog(b, 0)));
  }
  const db = open(srv);
  traded = db.prepare("SELECT kind, COUNT(*) AS n FROM trades GROUP BY kind").all();
  db.close();
  const n = Object.fromEntries(traded.map((r) => [r.kind, r.n]));
  check('갑자기 꺼짐: 일곱 번을 아무 때나 꺼도 옥과 엽전의 합이 그대로', n.buy > 10 && n.sell > 10 && n.mail > 5, JSON.stringify(n));
  // 다시 들어온 화면의 상태도 DB 와 같다
  let ore = 0;
  for (const b of bots) ore += b.count(ORE);
  for (const b of bots) { const g = await ask(b, { t: 'mkMine' }, msg('mk', 'mine')); for (const r of g.list) if (r.it.id === ORE) ore += r.it.n; for (const x of b.log.findLast(msg('mail')).list) for (const it of x.items) if (it.id === ORE) ore += it.n; }
  check('갑자기 꺼짐: 다시 들어온 화면에서도 같은 수', ore === first.ore, String(ore));
  bots.forEach((b) => b.close());
}

// ---------------------------------------------------------------- 남은 발자취
async function trace(srv) {
  let a = await join('tr_a', '초롱'), b = await join('tr_b', '여울', 'mage');
  const tr = (s, f = () => true) => (g) => g.t === 'tr' && g.s === s && f(g);
  check('넋: 들어오면 남은 넋과 내 기록이 온다', !!a.log.find(tr('init', (g) => Array.isArray(g.souls) && Array.isArray(g.tr.w))));
  await a.tp(-30, 120); await b.tp(-29, 121.5);
  let ma = a.mark(), mb = b.mark();
  a.cmd('/die');
  const { soul } = await b.waitFor(tr('add', (g) => g.soul.n === '초롱'), mb, 2000, '넋');
  check('넋: 쓰러진 자리에 남고 계정 번호는 보내지 않는다', Math.hypot(soul.x + 30, soul.z - 120) < 1.5 && soul.acc === undefined && soul.char === undefined, JSON.stringify(soul));
  a.send({ t: 'tr', a: 'words', w: 4 });
  await b.waitFor(tr('words', (g) => g.id === soul.id && g.w === 4), mb, 2000, '남길 말');
  // 남이 달랜다
  const clear = async () => { b.cmd('/kill 45'); await sleep(450); };      // 이미 쫓아오던 놈이 있으면 달래다가 끊긴다
  await clear(); const gold0 = b.me.gold; mb = b.mark();
  b.send({ t: 'tr', a: 'soothe', id: soul.id });
  await b.waitFor(tr('start'), mb, 1500, '달래기 시작');
  await b.waitFor(tr('done', (g) => g.who === '초롱' && g.gold > 0 && g.xp > 0), mb, 5000, '달램');
  await a.waitFor(tr('eased', (g) => g.by === '여울'), ma, 1500, '달래졌다는 소식');
  const mail = await a.waitFor((g) => g.t === 'mail' && g.list.some((m) => m.kind === 'soul' && m.gold > 0 && m.items.length), ma, 2500, '보답 우편');
  check('넋: 달랜 이도 쓰러졌던 이도 보답을 받는다', b.me.gold > gold0 && !!mail);
  a.send({ t: 'respawn' }); await sleep(100);
  // 스스로는 달랠 수 없고, 접속하지 않은 사람에게도 보답이 간다
  mb = b.mark(); await sleep(3200); a.send({ t: 'respawn' }); await a.waitFor((g) => g.t === 'revive', ma, 6000, '깨어남');
  await a.tp(-30, 120); a.cmd('/die'); const s2 = (await b.waitFor(tr('add', (g) => g.soul.n === '초롱'), mb, 2000, '두 번째 넋')).soul;
  await sleep(3600); a.send({ t: 'respawn' }); await a.waitFor((g) => g.t === 'revive', a.mark() - 5, 3000, '깨어남').catch(() => 0); await a.tp(-30, 121);
  ma = a.mark(); a.send({ t: 'tr', a: 'soothe', id: s2.id }); await a.waitFor(sys(/스스로 달랠 수 없/), ma, 1500, '제 넋');
  a.close(); await clear(); mb = b.mark(); b.send({ t: 'tr', a: 'soothe', id: s2.id }); await b.waitFor(tr('done'), mb, 5000, '없는 사람의 넋');
  const n = new Bot('초롱'); Object.assign(n, { token: a.token, charId: a.charId, name: a.name }); await n.connect(a.token, a.charId); a = n;
  const late = await a.waitFor(msg('mail'), 0, 2500, '우편'); check('넋: 자리를 비운 사람에게도 보답이 남는다', late.list.filter((m) => m.kind === 'soul').length === 2, JSON.stringify(late.list.map((m) => m.kind)));
  // 나그네의 넋: 사연은 한 사람에게 한 번
  await b.tp(-44, 150.6); await clear(); mb = b.mark(); b.send({ t: 'tr', a: 'soothe', id: 'w01' });
  const w = await b.waitFor(tr('done', (g) => g.id === 'w01'), mb, 5000, '나그네'); check('나그네: 사연이 책에 적힌다', w.fresh === 1 && w.tr.w.includes('w01'));
  mb = b.mark(); b.send({ t: 'tr', a: 'soothe', id: 'w01' }); b.send({ t: 'tr', a: 'soothe', id: 'constructor' }); b.send({ t: 'tr', a: 'soothe', id: 99999 }); b.send({ t: 'tr' }); await sleep(250);
  check('나그네: 같은 날 두 번은 안 된다', !b.log.slice(mb).some(tr('start')));
  // 이야기꾼: 실제로 있었던 일(넋을 달랜 여울)을 초롱에게 들려준다
  const T = NPC_BY_ID.teller_beomgol; ma = a.mark(); mb = b.mark(); await a.tp(T.x + 0.4, T.z + 1.2);
  let tale = null; for (let i = 0; i < 12 && !tale?.real; i++) { const m = a.mark(); a.send({ t: 'tr', a: 'tell' }); tale = (await a.waitFor(tr('tale'), m, 2500, '이야기')).tale; if (i % 4 === 3) await sleep(10100); }
  check('이야기꾼: 있었던 일을 들려준다', tale.real === 1 && tale.who === '여울' && tale.lines.length >= 4, JSON.stringify(tale));
  check('이야기꾼: 주인공은 이야기값을 받는다', !!await b.waitFor(sys(/이야기값/), mb, 1500, '이야기값'));
  // 서버를 다시 켜도 남는다
  await b.tp(20, 120); mb = b.mark(); b.cmd('/die'); await a.waitFor(tr('add', (g) => g.soul.n === '여울'), 0, 2000, '여울의 넋'); await sleep(100);
  a.close(); b.close(); await stopServer(srv, true); Object.assign(srv, await startServer(ENV, srv.dataDir));
  const c = new Bot('초롱'); await c.connect(a.token, a.charId); const init = await c.waitFor(tr('init'), 0, 2500, '다시'); check('넋: 서버를 다시 켜도 남는다', init.souls.some((s) => s.n === '여울')); c.close();
}

await runSuite('함께하기', async (srv) => {
  await step('발자취', () => trace(srv));
  await step('친구', friends);
  await step('문파', () => guild(srv));
  await step('장터', () => market(srv));
  await step('갑자기 꺼짐', () => crash(srv));
  check('서버 오류 없음', serverErrors.length === 0, serverErrors[0]?.slice(0, 300));
}, ENV);

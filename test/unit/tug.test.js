// 문파 큰줄다리기(shared/tug.js, server/game/tug.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../sim.js';
import { TUG, VILLAGES, ROPE, tugCalls, tugJudge, tugBeatAt, tugPoints, tugForce, tugPrize, villageForce, ropeAt, weekKey, msToNextWeek } from '../../shared/tug.js';
import { MONSTERS } from '../../shared/monsters.js';
import { ITEMS } from '../../shared/items.js';
import { vilWalk, BLD_IDS } from '../../shared/gvil.js';
import { restoreTug, tugState, tugGone, tugForget } from '../../server/game/tug.js';

const wait = (ms = 5) => new Promise((r) => setTimeout(r, ms));
const TUE = Date.parse('2030-01-01T03:00:00Z'), DAY = 86400e3;      // 화요일 낮
// 1~2번은 청룡문(7), 3~4번은 백호문(8), 5번은 주작문(9)
function field(at = TUE) {
  const GN = { 7: ['청룡문', [1, 2]], 8: ['백호문', [3, 4]], 9: ['주작문', [5]] };
  const db = { friends: async () => ({ list: [], reqs: [], sent: [] }), guildIdOf: async (id) => +(Object.keys(GN).find((g) => GN[g][1].includes(id)) || 0) || null, loadGuild: async (id) => (GN[id] ? { id, name: GN[id][0], note: '', level: 1, xp: 0, week: null, vil: null, asks: [], members: GN[id][1].map((c, i) => ({ id: c, name: '시험' + c, classId: 'swordsman', lv: 20, seen: 0, grade: i ? 0 : 2 })) } : null) };
  const s = new Sim({ db: new Proxy(db, { get: (o, k) => o[k] || (async () => []) }) }); s.day = at - s.w.clock(); const c0 = s.w.clock.bind(s.w); s.w.clock = () => c0() + s.day; return s;
}
const got = (p, k) => p.out.filter((m) => m.t === 'gv' && m.s === k);
async function enter(s, p) { await wait(); assert.ok(p.guild, '문파'); s.send(p, { t: 'gv', a: 'go' }); s.run(0.1); assert.ok(p.run?.gv); }
// 한 판을 당긴다. how: 사람마다 어긋난 만큼(ms). null 이면 누르지 않는다
function pull(s, ps, how = ps.map(() => 0)) {
  for (const p of ps) s.send(p, { t: 'gv', a: 'tug' }); const G = ps[0].run.gv.tug; assert.ok(G, '줄을 잡았다'); let i = 0;
  s.run(30, () => { if (!ps[0].run.gv.tug) return true; if (i < TUG.n && s.w.now >= G.at + tugBeatAt(i)) { ps.forEach((p, k) => how[k] !== null && s.send(p, { t: 'gv', a: 'th', i, k: G.calls[i], o: how[k] })); i++; } return false; });
  assert.equal(ps[0].run.gv.tug, null); return got(ps[0], 'tugEnd').at(-1);
}
const info = (p) => got(p, 'tug').at(-1).i;

test('규칙: 구령, 판정, 힘, 상대 마을, 상', () => {
  for (let i = 1; i < 400; i++) { const L = tugCalls(i * 7919); assert.equal(L.length, TUG.n); assert.deepEqual(L, tugCalls(i * 7919)); const n = L.filter(Boolean).length; assert.ok(!L[0] && !L[1] && n >= 3 && n <= 6); }
  assert.deepEqual([tugJudge(0, 0, 0), tugJudge(1, 1, -200), tugJudge(0, 1, 0), tugJudge(1, 1, 400)], [2, 1, 0, 0]);
  assert.equal(tugPoints(TUG.n * 2), 100); assert.equal(tugPoints(TUG.n * 2, 2), 115); assert.equal(tugPoints(TUG.n * 2, 30), 145); assert.equal(tugPoints(0, 9), 0);
  assert.equal(VILLAGES.length, TUG.tiers); for (const v of VILLAGES) assert.ok(MONSTERS[v.mon], v.mon);
  assert.ok(ropeAt(100, 100) === 0 && ropeAt(500, 0) === 1 && ropeAt(0, 500) === -1 && ropeAt(120, 100) > 0);
  // 혼자인 문파도, 서른인 문파도 날마다 두어 판이면 첫 마을을 이기고, 마지막 마을은 거의 다 채워야 이긴다
  for (const n of [1, 2, 8, 30]) { assert.ok(tugForce(n * 7 * 2 * 70, n) > villageForce(1, n, 0, 7 * DAY), 'n' + n); assert.ok(tugForce(n * 7 * 2 * 80, n) < villageForce(10, n, 0, 7 * DAY)); assert.ok(tugForce(n * 7 * 3 * 85, n) > villageForce(10, n, 0, 7 * DAY)); }
  for (const w of [0, 1]) for (const n of [1, 9]) for (const o of tugPrize(w, n).items) assert.ok(ITEMS[o.id] && o.n > 0); assert.ok(tugPrize(1, 9).m > tugPrize(1, 1).m);
  const V = { lv: Object.fromEntries(BLD_IDS.map((id) => [id, 3])) }; for (let x = -ROPE.half; x <= ROPE.half; x += 0.5) for (const z of [-1, 0, 1]) assert.ok(vilWalk(V, ROPE.x + x, ROPE.z + z), `줄 자리 ${x}`);
});

test('첫 판: 이웃 마을이 상대로 서고, 하루 세 판까지만 힘이 실린다', async () => {
  const s = field(), p = s.join('swordsman', 20, [20, 78]); await enter(s, p); assert.equal(info(p).foe, null);
  const e = pull(s, [p]); assert.equal(e.list[0][3], 100); assert.ok(e.to > 0); assert.equal(info(p).foe.v, 1); assert.equal(p.gv.t, 1); assert.equal(p.gv.m, TUG.merit); assert.equal(p.deeds.cnt.gvtug, 1);
  assert.equal(pull(s, [p], [null]).list[0][3], 0); assert.equal(p.gv.t, 1, '하나도 못 맞춘 판은 세지 않는다'); assert.equal(pull(s, [p], [200]).list[0][3], 50); pull(s, [p]); assert.equal(pull(s, [p]).list[0][3], 0, '네 판째는 연습'); assert.equal(p.gv.t, 3);
  assert.ok(Math.abs(info(p).me.f - tugForce(250, 2)) < 1e-6); assert.deepEqual(s.errors, []);
});

test('함께 당기면 더 실리고, 엉뚱한 구령·늦은 소식·줄을 잡지 않은 사람은 세지 않는다', async () => {
  const s = field(), p = s.join('swordsman', 20, [20, 78]), q = s.join('mage', 20, [22, 78]); await enter(s, p); await enter(s, q);
  const e = pull(s, [p, q]); assert.deepEqual(e.list.map((x) => x[3]), [115, 115]); assert.equal(e.crew, 2);
  s.send(p, { t: 'gv', a: 'tug' }); const G = p.run.gv.tug; s.send(p, { t: 'gv', a: 'th', i: 0, k: 0, o: 0 }); s.send(q, { t: 'gv', a: 'th', i: 0, k: 0, o: 0 }); assert.equal([...G.who.values()][0].sc, 0, '때가 아닌데 보낸 것');
  s.send(p, { t: 'gv', a: 'beat' }); s.send(p, { t: 'gv', a: 'drum', st: 1 }); assert.equal(p.run.state, 'calm'); s.run(8); s.send(q, { t: 'gv', a: 'tug' }); assert.equal(G.who.size, 1, '시작한 뒤에는 끼어들지 못한다');
  for (const bad of [{ i: 'x' }, { i: 99 }, { i: 3, o: NaN }, {}]) s.send(p, { t: 'gv', a: 'th', ...bad });
  s.send(p, { t: 'gv', a: 'out' }); s.run(0.3); assert.equal(q.run.gv.tug, null); assert.deepEqual(s.errors, []);
});

test('두 문파가 만나면 줄을 가운데로 돌리고, 주가 바뀌면 승부와 상이 정해진다', async () => {
  const s = field(), p = s.join('swordsman', 20, [20, 78]), q = s.join('mage', 20, [22, 78]), r = s.join('archer', 20, [24, 78]); await wait(); await enter(s, p); pull(s, [p]); assert.ok(info(p).me.f > 0);
  await enter(s, r); assert.equal(r.guild.id, 8); pull(s, [r], [200]); assert.equal(info(r).foe.n, '청룡문'); assert.equal(info(p).foe.n, '백호문'); assert.equal(info(p).me.f, 0, '만난 뒤부터 새로 센다'); assert.ok(info(p).foe.f > 0);
  pull(s, [p]); assert.ok(info(p).me.f > info(p).foe.f && info(r).foe.f > info(r).me.f);
  const saved = JSON.parse(JSON.stringify(tugState(s.w))); restoreTug(s.w, saved); assert.deepEqual(JSON.parse(JSON.stringify(tugState(s.w))), saved, '적었다 읽어도 같다');
  s.day += 7 * DAY; s.send(p, { t: 'gv', a: 'tugInfo' }); assert.equal(info(p).me, null); assert.equal(info(p).w, 1); assert.equal(info(p).last.won, 1); assert.equal(info(p).owe.won, 1); s.run(1);
  const m = p.gv.m, xp = p.guild.xp; s.send(p, { t: 'gv', a: 'tugClaim' }); assert.equal(p.gv.m, m + tugPrize(1, 2).m); assert.ok(p.guild.xp > xp || p.guild.level > 1); s.run(1); s.send(p, { t: 'gv', a: 'tugClaim' }); assert.equal(p.gv.m, m + tugPrize(1, 2).m, '한 번만');
  s.send(r, { t: 'gv', a: 'tugClaim' }); assert.equal(got(r, 'tugGot')[0].won, 0); s.send(q, { t: 'gv', a: 'tugClaim' }); assert.equal(got(q, 'tugGot').length, 0, '당기지 않은 사람은 없다'); assert.deepEqual(s.errors, []);
});

test('주말에 시작하면 짝을 짓지 않고, 해산·삭제·깨진 저장을 견딘다', async () => {
  const s = field(TUE + 4.5 * DAY), p = s.join('swordsman', 20, [20, 78]); s.n = 3; assert.ok(msToNextWeek(s.w.clock()) < TUG.last); await enter(s, p); pull(s, [p]);
  s.w.tug.g.get(p.guild.id).foe = 0; const t = s.w.tug, r = t.g.get(p.guild.id); t.g.set(99, { ...r, id: 99, n: '사라질 문파', foe: r.id, by: new Map([[77, ['가', 5, 1, 'mage', '']]]) }); r.foe = 99; tugGone(s.w, 99); assert.equal(r.foe, 0); assert.equal(r.raw, r.base); tugForget(s.w, p.charId); assert.equal(r.by.size, 0);
  for (const bad of [null, 5, {}, { wk: 3, g: 'x', hist: [[1]], owe: [null, [1, null]] }, { wk: weekKey(s.w.clock()), g: [{ id: 5, em: [0, 0, 0], foe: 6, by: [[1, null], ['x', []]] }, { id: -1 }] }]) { restoreTug(s.w, bad); assert.ok(tugState(s.w).wk); }
  s.send(p, { t: 'gv', a: 'tugInfo' }); assert.deepEqual(s.errors, []);
});

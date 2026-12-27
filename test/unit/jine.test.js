// 천 마디 지네: 나타나는 때, 마디와 머리, 사람 수와 동료, 레벨과 장비를 고르게 한 세기, 보상, 가고 돌아오기
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../sim.js';
import { JINE, JMOVES, MOVE_IDS, JF, jineTime, helpersOf, unitsOf, inJine, layAt, gearEdge, armorEdge, cleanJine, jineLoot, jineGround } from '../../shared/jine.js';
import { terrainHeight, areaAt, NPC_BY_ID, roadDist } from '../../shared/world.js';
import { ACT_BY_ID } from '../../shared/guide.js';
import { QUEST_BY_ID } from '../../shared/quests.js';
import { RECIPE_BY_ID as RECIPES, ITEMS } from '../../shared/items.js';
import { startJine, jineHurt, jineCast } from '../../server/game/jine.js';

const HOUR = JINE.every * 1000, C = [JINE.x, JINE.z];
const jine = (p, s) => p.out.filter((m) => m.t === 'jine' && m.s === s);
// 한가운데에서 조금 떨어져 선 채로 지네를 깨운다
function fight(n = 1, lv = 20, o = {}) {
  const s = new Sim(), ps = []; for (let i = 0; i < n; i++) { const p = s.join(['swordsman', 'archer', 'mage', 'assassin', 'mudang'][i % 5], lv, [JINE.x + 12 * Math.sin(i), JINE.z + 12 * Math.cos(i)], o); p.graceUntil = 1e18; ps.push(p); }
  s.run(1.2); const b = startJine(s.w); s.run(6); return { s, ps, p: ps[0], b };
}
const cutN = (f, n) => { for (const g of f.b.segs.filter((q) => !(f.b.mask & (1 << q.joint))).slice(0, n)) jineHurt(f.s.w, f.p, g, 1e9); f.s.run(0.1); };
const win = (f) => { for (let r = 0; r < JINE.rounds; r++) { f.s.run(3); cutN(f, JINE.need); assert.equal(f.b.st, 'down', `대목 ${r}`); jineHurt(f.s.w, f.p, f.b.head, 1e9); f.s.run(0.2); } };

test('지네: 한 시간마다 나타나고, 5분 전에 알리고, 15분을 기다린다', () => {
  const at = 500 * HOUR; let T = jineTime(at); assert.ok(T.open && T.no === 500 && !T.soon);
  T = jineTime(at + JINE.stay * 1000 - 1); assert.ok(T.open); T = jineTime(at + JINE.stay * 1000); assert.ok(!T.open && T.no === 501 && !T.soon && T.at === at + HOUR);
  T = jineTime(at + HOUR - JINE.notice * 1000); assert.ok(T.soon && !T.open); T = jineTime(at + HOUR - JINE.notice * 1000 - 1000); assert.ok(!T.soon);
});

test('지네골: 바닥은 판판하고, 길과 마을 사람에게서 떨어져 있고, 보리가 어귀를 지킨다', () => {
  for (let i = 0; i < 40; i++) { const a = i, d = (i % 9) * 3; assert.ok(Math.abs(terrainHeight(JINE.x + Math.sin(a) * d, JINE.z + Math.cos(a) * d) - JINE.h) < 0.35, `${i}`); }
  assert.ok(Math.abs(jineGround(JINE.x + JINE.R + 5, JINE.z, 0) - JINE.h - JINE.rise) < 1e-9 && jineGround(JINE.x + JINE.R + 18.1, JINE.z, 3.3) === 3.3);
  for (let i = 0; i < 24; i++) assert.ok(roadDist(JINE.x + Math.sin(i) * JINE.R, JINE.z + Math.cos(i) * JINE.R) > 4);
  assert.equal(areaAt(...C).id, 'jine'); const n = NPC_BY_ID.bori_jine; assert.ok(n && !inJine(n.x, n.z, 3) && inJine(n.x, n.z, 14) && n.roles.includes('jine'));
  assert.equal(QUEST_BY_ID.j2.obj[0].kind, 'jine'); for (const id of ['r_c_head_toad', 'r_c_back_jine']) assert.ok(RECIPES[id].in.some((x) => x.id === 'jine_shell') && ITEMS[RECIPES[id].out.id].slot, id);
});

test('지네: 사람이 적으면 동료가 자리를 채우고, 사람이 늘수록 체력이 는다', () => {
  assert.deepEqual([1, 2, 3, 6, 7, 20].map(helpersOf), [4, 2, 1, 1, 0, 0]); assert.ok(unitsOf(1, 0) === 1 && unitsOf(1, 4) < unitsOf(3, 3) && unitsOf(10, 0) < 10);
  const f = fight(1); assert.equal(f.p.band.length, 4); const hp1 = f.b.segs[0].mhp;
  const q = f.s.join('archer', 40, [JINE.x + 8, JINE.z + 8]); q.graceUntil = 1e18; f.s.run(2.2); assert.equal(f.p.band.length, 2); assert.equal(q.band.length, 2); assert.ok(f.b.segs[0].mhp > hp1 * 1.15);
  q.x = 0; q.z = 0; f.s.w.moveEnt(q, 0, 0); f.s.run(2.2); assert.ok(q.band.length <= 2 && q.helpN === undefined, '떠나면 채워 준 동료도 돌아간다'); assert.equal(f.p.band.length, 4);
});

test('지네: 머리는 그냥 못 치고, 마디 넷을 끊으면 두꺼비가 붙든다', () => {
  const f = fight(), { b, p, s } = f; const h0 = b.head.hp; jineHurt(s.w, p, b.head, 1e9); assert.equal(b.head.hp, h0);
  cutN(f, 3); assert.notEqual(b.st, 'down'); assert.equal(jine(p, 'cut').length, 3); assert.ok(b.segs[0].form & JF.broken); cutN(f, 1); assert.equal(b.st, 'down'); assert.ok(b.head.form & JF.open);
  assert.equal(jine(p, 'toad').at(-1).k, 'grab'); cutN(f, 3); assert.equal([...b.mask.toString(2)].filter((x) => x === '1').length, 4, '붙들린 동안에는 더 끊기지 않는다');
  jineHurt(s.w, p, b.head, p.stats.atk * 5); assert.ok(b.head.hp < h0); s.run(JINE.down + 0.3); assert.equal(b.round, 0); assert.equal(b.mask, 0, '못 깎으면 마디가 다시 붙는다'); assert.equal(jine(p, 'up').at(-1).won, 0);
});

test('지네: 끊긴 마디는 잠시 뒤 다시 붙는다', () => {
  const f = fight(), { b, p, s } = f; cutN(f, 2); s.run(JINE.regrow - 2); assert.ok(b.mask); s.run(3); assert.equal(b.mask, 0); assert.equal(jine(p, 'back').length, 2); assert.ok(b.segs[0].hp > b.segs[0].mhp * 0.5);
});

test('지네: 대목마다 새 공격이 열리고, 떨어진 마디는 다시 붙지 않는다', () => {
  assert.deepEqual([...new Set(MOVE_IDS.map((k) => JMOVES[k].ph))], [0, 1, 2]); for (const M of Object.values(JMOVES)) assert.ok(M.name && M.line && M.warn >= 1.1 && (M.hurt || M.tick) <= 0.6, M.id);
  const f = fight(), { b, p, s } = f; s.run(3); cutN(f, 4); jineHurt(s.w, p, b.head, 1e9); s.run(0.2); assert.equal(b.round, 1); const gone = b.gone; assert.ok(gone); assert.ok(b.head.hp <= b.head.mhp * 2 / 3 + 0.01);
  const seen = new Set(); s.run(JINE.regrow + 24, () => { if (b.move) seen.add(b.move); }); assert.ok(seen.has('coil'), [...seen].join()); assert.equal(b.mask & gone, gone); assert.ok(!seen.has('mist'));
});

test('지네: 공격마다 자리를 미리 알리고, 비키면 맞지 않는다', () => {
  for (const k of MOVE_IDS) {
    const f = fight(1, 30), { s, p, b } = f; for (const e of [...p.band]) { e.hp = e.mhp = 1e9; } p.graceUntil = 0; p.hp = p.stats.mhp = 1e6; s.run(1); const from = p.out.length; jineCast(s.w, k); let g = null; s.run(10, () => !!(g = p.out.slice(from).find((m) => m.t === 'jine' && m.s === 'go')));
    assert.equal(g?.k, k); if (k === 'bite') assert.ok(g.w >= 0.9 && g.r !== undefined); if (k === 'spit' || k === 'stamp') assert.ok(g.pts.length >= 6); if (k === 'mist') assert.ok(g.on - s.w.now > 2000 && g.off > g.on);
  }
  // 붉은 안개: 푸른 숨 안에 있으면 멀쩡하고 밖이면 아프다
  const f = fight(1, 30), { s, p } = f; jineCast(s.w, 'mist'); s.run(0.1); const g = jine(p, 'go').at(-1); p.graceUntil = 0; const hp = p.hp;
  s.run(5.5, () => { s.w.moveEnt(p, g.x, g.z); p.hp = p.hp; }); const inside = hp - p.hp; const f2 = fight(1, 30); jineCast(f2.s.w, 'mist'); f2.s.run(0.1); const g2 = jine(f2.p, 'go').at(-1), away = Math.atan2(JINE.x - g2.x, JINE.z - g2.z); f2.p.graceUntil = 0; const h2 = f2.p.hp;
  f2.s.run(5.5, () => f2.s.w.moveEnt(f2.p, g2.x + Math.sin(away) * 14, g2.z + Math.cos(away) * 14)); assert.ok(h2 - f2.p.hp > inside, `${h2 - f2.p.hp} ${inside}`);
});

test('지네: 세기는 레벨과 상관없고, 좋은 장비는 조금만 앞선다', () => {
  assert.ok(gearEdge(100, 100) === 1 && gearEdge(300, 100) < 2 && gearEdge(1e6, 1) === 2.2 && armorEdge(1e6, 1) === 0.62);
  const dealt = (lv) => { const f = fight(1, lv), g = f.b.segs[5], h = g.hp; jineHurt(f.s.w, f.p, g, f.p.stats.atk * 2); return (h - g.hp) / f.b.u; }, a = dealt(9), z = dealt(50); assert.ok(a > 0 && Math.abs(a / z - 1) < 0.35, `${a} ${z}`);
});

test('지네: 세 번 머리를 깎으면 이기고, 하루 두 번까지 넉넉한 상을 받는다', () => {
  const f = fight(2, 45), { s, p, b } = f; win(f); assert.equal(b.st, 'win'); const pay = jine(p, 'pay').at(-1); assert.ok(pay.win && pay.first && pay.got.length >= 2 && pay.xp > 0 && pay.top.length); assert.deepEqual([p.jn.n, p.jn.t], [1, 1]); assert.ok(p.deeds.cnt.jine === 1);
  assert.ok(pay.got.some((x) => x.id === 'jine_shell') && pay.got.some((x) => x.id === 'star_iron')); assert.equal(jine(p, 'news').length, 1); s.run(8); assert.equal(s.w.jine.b, null); assert.ok(p.band.length <= 2);
  p.jn.n = JINE.day; const L1 = jineLoot(45, true, true, () => 0.5), L2 = jineLoot(45, false, true, () => 0.5), L3 = jineLoot(20, true, true, () => 0.5); assert.ok(L1.shell > L2.shell && L1.iron > (L2.iron || 0) && !L3.iron);
  assert.deepEqual(cleanJine({ day: 'x'.repeat(50), n: 1e9, t: -4 }).t, 0); s.w.savePlayer(p); const d = s.saved.get(p.charId).data; assert.equal((typeof d === 'string' ? JSON.parse(d) : d).jn.t, 1); assert.deepEqual(s.errors, []);
});

test('지네: 보고만 있으면 상이 없고, 시간이 다하면 달아난다', () => {
  const f = fight(1, 20), { s, p, b } = f; const q = s.join('archer', 20, [JINE.x + JINE.R + 6, JINE.z]); q.graceUntil = 1e18; s.run(1); jineHurt(s.w, p, b.segs[2], p.stats.atk * 3); b.at -= JINE.limit * 1000; s.run(1.3); assert.equal(b.st, 'flee');
  assert.equal(jine(q, 'pay').length, 0); const pay = jine(p, 'pay').at(-1); assert.ok(!pay.win && pay.got.length); assert.equal(p.jn.t, 0); s.run(4); assert.equal(s.w.jine.b, null);
});

test('지네: 때가 되면 알리고, 들어서면 시작하고, 부르면 데려가고 돌려보낸다', () => {
  const s = new Sim(), t0 = Math.ceil((s.w.now + HOUR) / HOUR) * HOUR, jump = (t) => { s.t = t; s.w.now = t; }; const p = s.join('mage', 20, [40, 80]), low = s.join('mage', JINE.lv - 1, [44, 80]); s.run(0.3); s.w.jine.auto = true;
  s.send(p, { t: 'jine', a: 'go' }); if (!jineTime(s.w.now).soon && !jineTime(s.w.now).open) { assert.ok(!inJine(p.x, p.z, 10)); jump(t0 - 200e3); s.run(1.3); assert.equal(jine(p, 'soon').length, 1); jump(t0 + 1000); s.run(1.3); assert.equal(jine(p, 'open').length, 1); }
  s.send(low, { t: 'jine', a: 'go' }); assert.ok(!inJine(low.x, low.z, 10)); p.lastCombatAt = 0; s.send(p, { t: 'jine', a: 'go' }); assert.ok(inJine(p.x, p.z, 4)); assert.equal(jine(p, 'here').length, 1); assert.equal(s.w.jine.b, null, '어귀에 서 있으면 아직 시작하지 않는다');
  s.send(p, { t: 'jine', a: 'back' }); assert.ok(Math.hypot(p.x - 40, p.z - 80) < 3); p.lastCombatAt = 0; s.send(p, { t: 'jine', a: 'go' }); s.w.moveEnt(p, JINE.x, JINE.z + 20); s.run(1.3); assert.ok(s.w.jine.b); p.graceUntil = 1e18; s.run(4);
  const f = { s, p, b: s.w.jine.b }; win(f); s.run(9); assert.equal(s.w.jine.b, null, '한 차례에 한 번뿐이다');
});

test('지네: 쓰러지면 마을이 아니라 싸움터 어귀에서 일어나고, 넋은 남기지 않는다', () => {
  const f = fight(1, 20), { s, p } = f; p.graceUntil = 0; p.hp = 1; const souls = s.w.trace?.souls?.size || 0; s.run(40, () => { if (p.dead) return true; p.graceUntil = 0; p.hp = 1; p.x = f.b.head.x + 2; p.z = f.b.head.z + 2; }); assert.ok(p.dead); assert.equal(s.w.trace?.souls?.size || 0, souls);
  s.run(6); s.send(p, { t: 'respawn' }); s.run(0.3); assert.ok(!p.dead && inJine(p.x, p.z, 8) && !inJine(p.x, p.z, 0));
});

test('지네: 몸은 머리가 지나간 길을 따르고, 길잡이에 때가 나온다', () => {
  const tr = [[0, 0, 0, 0], [10, 0, 0, 10], [10, 10, 0, 20]]; assert.deepEqual(layAt(tr, 15).slice(0, 2), [10, 5]); assert.deepEqual(layAt(tr, 99).slice(0, 2), [10, 10]);
  const f = fight(); f.s.run(14); let px = f.b.head; for (const g of f.b.segs) { assert.ok(Math.hypot(g.x - px.x, g.z - px.z) < 3.6, '마디 사이가 벌어지지 않는다'); px = g; }
  const S = { jn: { day: '', n: 0, t: 0 }, jineOver: 0 }, A = ACT_BY_ID.jine; assert.equal(A.look(S, 500 * HOUR + 1000).k, 'now'); assert.equal(A.look({ ...S, jineOver: 500 }, 500 * HOUR + 1000).k, 'day'); assert.equal(A.look(S, 500 * HOUR + 2e6).k, 'day');
});

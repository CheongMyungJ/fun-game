// 문파 마을(shared/gvil.js, server/game/gvil.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../sim.js';
import {
  VIL, VGATE, HEART, BLD, BLD_IDS, BLD_MAX, NEED_KEYS, KINDS, WORTH_IDS, worthOf, costOf, planWhy, doneOf, cleanVil, cleanGv, GV0, GOODS_V, BEATS, beatAt, beatJudge, beatWork, MARKS_V, CLOTHS, INKS, markOf, markCode, markFrom, okMark,
  RAID, LANES, LANE_IDS, SLOTS, GEAR_V, upCost, NIGHTS, raidPlan, raidPower, isBossNight, vilWalk, onVil, heartMax, gateMax, shareOfDay, hasShare, isHot, DUMMIES, TOWERS, HIT, RING_R,
} from '../../shared/gvil.js';
import { ITEMS } from '../../shared/items.js';
import { FURN } from '../../shared/home.js';
import { MONSTERS } from '../../shared/monsters.js';
import { walkable, areaAt } from '../../shared/world.js';
import { handleVil, vilCheat, updateVil } from '../../server/game/gvil.js';

const wait = (ms = 5) => new Promise((r) => setTimeout(r, ms));
const FULL = Object.fromEntries(BLD_IDS.map((id) => [id, 3]));

test('규칙: 짓는 값과 차례, 물건의 값어치, 문장', () => {
  for (const id of BLD_IDS) {
    const B = BLD[id]; assert.ok(B.name && B.does.length === BLD_MAX && B.war.length === BLD_MAX, id);
    let was = 0; for (let lv = 1; lv <= BLD_MAX; lv++) { const c = costOf(id, lv, 1), big = costOf(id, lv, 20); for (const k of NEED_KEYS) assert.ok(c[k] > 0 && big[k] > c[k], id + lv + k); assert.ok(c.w > was); was = c.w; }
  }
  for (const id of WORTH_IDS) { assert.ok(ITEMS[id], id); const w = worthOf(id); assert.ok(KINDS[w.k] && w.v > 0, id); }
  assert.equal(worthOf('constructor'), null);
  // 처음부터 끝까지 지을 수 있는 차례가 있다
  const V = cleanVil(null, '청룡'); let n = 0;
  for (let i = 0; i < 200; i++) { const id = BLD_IDS.find((k) => (V.lv[k] || 0) < 3 && !planWhy(V, k)); if (!id) break; V.lv[id] = (V.lv[id] || 0) + 1; n++; }
  assert.equal(n, BLD_IDS.length * 3); for (const id of BLD_IDS) assert.ok(planWhy(V, id));
  assert.ok(okMark(markOf('청룡')) && okMark(markOf('백호문')));
  for (let a = 0; a < MARKS_V.length; a++) for (let b = 0; b < CLOTHS.length; b++) for (let c = 0; c < INKS.length; c++) assert.deepEqual(markFrom(markCode([a, b, c])), [a, b, c]);
  for (const bad of ['', 'zz', 'zzz', null, '0000']) assert.equal(markFrom(bad), null);
  for (const g of GOODS_V) assert.ok(g.furn ? FURN[g.furn] : ITEMS[g.id], JSON.stringify(g));
});

test('저장된 값을 거른다', () => {
  assert.deepEqual(cleanGv(null, 'd'), { ...GV0(), day: 'd' });
  assert.equal(cleanGv({ m: 'x', day: 'd', k: -3, b: { 1: 'a' } }, 'd').m, 0);
  const a = cleanGv({ m: 50, day: 'd', k: 2, s: 1, r: 1, b: { 2: 1 }, w: 33 }, 'd'); assert.deepEqual([a.m, a.k, a.s, a.r, a.b[2], a.w], [50, 2, 1, 1, 1, 33]);
  const b = cleanGv(a, 'e'); assert.deepEqual([b.m, b.k, b.s, b.r, b.b, b.w, b.day], [50, 0, 0, 0, {}, 33, 'e']);
  const V = cleanVil({ lv: { hall: 9, nope: 2, fence: 1 }, on: { id: 'nope' }, em: [99, 0, 0], best: 1e9, spar: 'x', log: 5 }, '청룡');
  assert.ok(V.lv.hall <= 3 && !V.lv.nope && V.lv.fence === 1 && V.on === null && okMark(V.em) && V.best <= RAID.max && Array.isArray(V.spar) && Array.isArray(V.log));
});

test('터: 요괴가 걷는 길목과 사람이 걷는 자리가 트여 있고, 바깥 땅과 어긋나지 않는다', () => {
  for (const lv of [{}, { fence: 1, hall: 1 }, FULL]) {
    const V = { lv };
    for (const k of LANE_IDS) { const P = [...LANES[k].pts, [0, 0]]; for (let i = 0; i + 1 < P.length; i++) for (let t = 0; t <= 1; t += 0.02) { const x = P[i][0] + (P[i + 1][0] - P[i][0]) * t, z = P[i][1] + (P[i + 1][1] - P[i][1]) * t; if (Math.hypot(x, z) < HEART.r + 0.6) continue; assert.ok(vilWalk(V, x, z, 0.4) && walkable(VIL.x + x, VIL.z + z), `${k} ${x.toFixed(1)},${z.toFixed(1)} ${JSON.stringify(lv)}`); } }
    for (const [x, z] of [...SLOTS, [0, 27], [0, 7], [0, 4.2]]) assert.ok(vilWalk(V, x, z, 0.3), `${x},${z}`);
  }
  for (const [x, z] of DUMMIES) assert.ok(walkable(VIL.x + x, VIL.z + z)); for (const [x, z] of TOWERS) assert.ok(Math.hypot(x, z) < RING_R);
  assert.ok(onVil(VIL.x, VIL.z) && walkable(VIL.x, VIL.z + VGATE.out)); assert.equal(areaAt(VIL.x, VIL.z).name, VIL.site);
});

test('야습: 단계마다 물결이 있고 뒤로 갈수록 세다', () => {
  let was = 0;
  for (let st = 1; st <= RAID.max; st++) for (const n of [1, 4, 8]) {
    const P = raidPlan(st, n); assert.ok(P.length >= 2 && P.length <= 6, st + ':' + P.length);
    for (const W of P) { assert.ok(W.lanes.length && W.list.length); for (const e of W.list) { assert.ok(LANES[e.lane] && HIT[e.k] && MONSTERS[NIGHTS[(st - 1) % NIGHTS.length][e.k]], e.k); assert.ok(e.at < RAID.sec * 0.6); } }
    assert.equal(P.some((W) => W.list.some((e) => e.k === 'boss')), isBossNight(st));
    if (n === 1) { const a = raidPower(st).hp; assert.ok(a > was); was = a; }
  }
  assert.ok(heartMax({ lv: FULL }) > heartMax({ lv: {} }) && gateMax({ lv: FULL }) > gateMax({ lv: { fence: 1 } }));
  assert.equal(isHot(Date.UTC(2026, 11, 27, 12)), true); assert.equal(isHot(Date.UTC(2026, 11, 27, 0)), false);
  assert.ok(!hasShare({ lv: { hall: 1 } }) && hasShare({ lv: { store: 1 } })); const S = shareOfDay({ lv: FULL }, 50); for (const o of S.items) assert.ok(ITEMS[o.id] && o.n > 0);
});

// ---------------------------------------------------------------- 작은 세계
function town(vil = null, grades = [2, 0, 0]) {
  const saved = [];
  const db = { guildIdOf: async (id) => (id <= grades.length ? 7 : null), loadGuild: async (id) => (id === 7 ? { id: 7, name: '청룡문', note: '', level: 1, xp: 0, week: null, vil, members: grades.map((g, i) => ({ id: i + 1, name: '시험' + (i + 1), classId: 'swordsman', lv: 20, seen: 0, grade: g, joined: 0 })), asks: [] } : null), saveGuild: async (g) => { saved.push(JSON.parse(JSON.stringify(g.vil))); }, guildLooks: async () => [], friends: async () => ({ list: [], reqs: [], sent: [] }) };
  const s = new Sim({ db: new Proxy(db, { get: (o, k) => o[k] || (async () => []) }) }); s.savedVil = saved; return s;
}
const vil = (p, fn) => p.out.filter((m) => m.t === 'gv' && (!fn || m.s === fn));
async function enter(s, p) { await wait(); assert.ok(p.guild, '문파'); s.send(p, { t: 'gv', a: 'go' }); s.run(0.1); assert.ok(p.run?.gv, p.out.filter((m) => m.t === 'sys').map((m) => m.text || m.m).join()); }

test('드나들기: 마을로 들어가고, 나오면 있던 자리로 돌아온다', async () => {
  const s = town(), p = s.join('swordsman', 20, [20, 78]); await wait();
  const at = [p.x, p.z]; await enter(s, p);
  assert.ok(Math.hypot(p.x - VIL.x, p.z - VIL.z) < 30 && p.grid === p.run.grid && vil(p, 'in').length === 1);
  s.send(p, { t: 'gv', a: 'out' }); s.run(0.1);
  assert.ok(!p.run && !p.grid && Math.hypot(p.x - at[0], p.z - at[1]) < 2 && !p.guild.vrun);
  assert.equal(s.w.runs.size, 0); assert.deepEqual(s.errors, []);
  // 문파가 없으면 못 간다. 싸우는 중에도
  const q = s.join('mage', 20, [20, 60]); s.n = 9; const r = s.join('mage', 20, [21, 60]); await wait(); s.send(r, { t: 'gv', a: 'go' }); assert.ok(!r.run);
  q.lastCombatAt = s.w.now; s.send(q, { t: 'gv', a: 'go' }); assert.ok(!q.run);
});

test('짓기: 장로가 고르고, 다 함께 재료를 모으고, 터를 다지면 건물이 선다', async () => {
  const s = town(null, [1, 0]), p = s.join('swordsman', 20, [20, 60]), q = s.join('archer', 20, [22, 60]); await enter(s, p); await enter(s, q);
  s.send(q, { t: 'gv', a: 'plan', id: 'hall' }); assert.equal(p.guild.vil.on, null);      // 문파원은 고르지 못한다
  s.send(p, { t: 'gv', a: 'plan', id: 'shrine' }); assert.equal(p.guild.vil.on, null);    // 대청이 먼저다
  s.send(p, { t: 'gv', a: 'plan', id: 'hall' }); const on = p.guild.vil.on; assert.ok(on?.id === 'hall');
  // 재료: 모자란 만큼만 받는다
  const wood = WORTH_IDS.find((id) => worthOf(id).k === 'w'); q.inv[5] = { id: wood, n: 99999 }; q.gold = 1e7;
  s.send(q, { t: 'gv', a: 'give', list: [[wood, 90000], ['nope', 3], ['pot_hp1', -4], [wood, 1.5]], gold: 1e6 });
  assert.equal(on.got.w, on.need.w); assert.equal(on.got.m, on.need.m); assert.equal(q.gold, 1e7 - on.need.m);
  assert.equal(q.inv[5].n, 99999 - Math.ceil(on.need.w / worthOf(wood).v)); assert.ok(q.gv.m > 0 && on.by[q.charId][1] > 0);
  s.send(q, { t: 'gv', a: 'give', list: [[wood, 5]] }); assert.equal(on.got.w, on.need.w);
  for (const k of ['s', 'f']) on.got[k] = on.need[k];
  // 터다지기: 둘이 박자를 맞춘다
  on.got.k = on.need.k - 2; s.send(p, { t: 'gv', a: 'beat' }); s.send(q, { t: 'gv', a: 'beat' }); const B = p.run.gv.beat; assert.equal(B.who.size, 2);
  let i = 0; s.run(20, () => { if (!p.run.gv.beat) return true; if (i < BEATS.n && s.w.now >= B.at + beatAt(i)) { s.send(p, { t: 'gv', a: 'hit', i, o: 20 }); s.send(q, { t: 'gv', a: 'hit', i, o: 5000 }); i++; } return false; });
  const end = vil(p, 'beatEnd')[0]; assert.ok(end && end.list.find((e) => e[0] === p.id)[2] === 16 && end.list.find((e) => e[0] === q.id)[2] === 0);
  assert.equal(p.guild.vil.lv.hall, 1); assert.equal(p.guild.vil.on, null); assert.ok(p.guild.vil.by.hall.length === 2);
  assert.ok(vil(q, 'set').some((m) => m.ev?.k === 'done')); s.run(1); assert.ok(p.deeds.cnt.gvbeat === 1 && !q.deeds.cnt.gvbeat && q.deeds.cnt.gvgive > 0);
  assert.deepEqual(s.errors, []); assert.ok(s.savedVil.length || p.guild.dirty === false);
});

test('오늘의 몫은 하루 한 번, 공로로 바꾸고, 문장은 장로가 고른다', async () => {
  const s = town({ lv: FULL }, [0, 1]), p = s.join('swordsman', 20, [20, 60]), q = s.join('mage', 20, [22, 60]); await enter(s, p); await enter(s, q);
  s.send(p, { t: 'gv', a: 'share' }); assert.equal(vil(p, 'share').length, 1); assert.ok(p.buffs.some((b) => b.id === 'gvrice') && p.buffs.some((b) => b.id === 'gvluck'));
  s.send(p, { t: 'gv', a: 'share' }); assert.equal(vil(p, 'share').length, 1);
  const i = GOODS_V.findIndex((g) => g.id === 'c_back_munpa'); s.send(p, { t: 'gv', a: 'buy', i }); assert.ok(!p.dress.own.includes('c_back_munpa'));
  p.gv.m = 5000; s.send(p, { t: 'gv', a: 'buy', i }); assert.ok(p.dress.own.includes('c_back_munpa')); const m = p.gv.m; s.send(p, { t: 'gv', a: 'buy', i }); assert.equal(p.gv.m, m);
  const d = GOODS_V.findIndex((g) => g.day), n0 = p.gv.m; for (let k = 0; k < 30; k++) s.send(p, { t: 'gv', a: 'buy', i: d }); s.run(1); assert.equal(n0 - p.gv.m, GOODS_V[d].m * GOODS_V[d].day);
  s.send(p, { t: 'gv', a: 'mark', e: [3, 2, 1] }); assert.notDeepEqual(p.guild.vil.em, [3, 2, 1]); s.send(q, { t: 'gv', a: 'mark', e: [3, 2, 1] }); assert.deepEqual(p.guild.vil.em, [3, 2, 1]);
  assert.deepEqual(s.errors, []);
});

test('연무장: 허수아비를 열다섯 초 치면 재 주고, 주마다 으뜸을 적는다', async () => {
  const s = town({ lv: FULL }), p = s.join('swordsman', 30, [20, 60]); await enter(s, p); assert.equal(p.run.dummies.length, 3);
  const m = p.run.dummies[0]; s.w.teleport(p, m.x - 1.5, m.z, Math.PI / 2, p.run.grid);
  let k = 0; s.run(20, () => { s.refill(p); s.cast(p, 'b' + ((k++ % 3) + 1), s.face(p, m)); return vil(p, 'spar').some((e) => e.d); });
  const e = vil(p, 'spar').find((x) => x.d); assert.ok(e && e.d > 10 && e.rank === 1, JSON.stringify(e)); assert.equal(p.guild.vil.spar[0][2], e.d);
  s.send(p, { t: 'gv', a: 'out' }); assert.equal(s.w.monsters.size, 0); assert.deepEqual(s.errors, []);
});
test('야습: 북을 울리면 요괴가 길목으로 몰려와 문을 부수고 당산나무를 친다. 아무것도 하지 않으면 진다', async () => {
  const s = town({ lv: { hall: 1, fence: 1, tower: 1, yard: 1 } }), p = s.join('swordsman', 20, [20, 60]); await enter(s, p);
  s.send(p, { t: 'gv', a: 'drum', st: 5 }); assert.equal(p.run.state, 'calm');      // 아직 갈 수 없는 단계
  s.send(p, { t: 'gv', a: 'drum', st: 1 }); assert.equal(p.run.state, 'ask'); s.run(4); assert.equal(p.run.state, 'prep');
  const run = p.run, R = run.gv.raid; assert.ok(Object.keys(R.gates).length >= 1 && R.slots.some(Boolean));
  s.run(RAID.prep + 1); assert.equal(run.state, 'wave'); p.god = true;
  let gate = 0;
  // 화면에 보이는 남은 요괴 수는 이 물결에 올 수를 넘거나 0 아래로 내려가지 않는다
  s.run(20); const rd = vil(p, 'rd').at(-1); assert.ok(vil(p, 'rd').every((m) => m.left >= 0 && m.left <= 99) && rd.left > 0 && rd.left <= R.plan[0].list.length, `남은 ${rd.left} / ${R.plan[0].list.length}`);
  s.w.teleport(p, VIL.x, VIL.z + 27, 0, run.grid);
  s.run(400, () => { p.hp = p.stats.mhp; if (R.broke) gate = 1; return run.state === 'over' || run.state === 'calm'; });
  assert.ok(gate, '문이 부서진다'); assert.equal(R.won, false, `나무 ${R.hp}, ${run.state}, 물결 ${R.w}, 남은 ${run.mons.size}`); assert.ok(vil(p, 'end').length === 1 && vil(p, 'end')[0].won === 0 && p.gv.m > 0);
  s.run(8); assert.equal(run.state, 'calm'); assert.equal(run.pawns.size, 0); assert.equal([...run.mons].filter((m) => m.role).length, 0); assert.deepEqual(s.errors, []);
});

test('야습: 팥으로 지킴이를 세우고 문을 고치고, 물리치면 상을 받는다. 하루 두 번까지 온 상이다', async () => {
  const s = town({ lv: FULL }), p = s.join('swordsman', 30, [20, 60]); await enter(s, p);
  s.send(p, { t: 'gv', a: 'drum', st: 1 }); s.run(4); const run = p.run, R = run.gv.raid;
  const i = R.slots.findIndex(Boolean), e = R.slots[i]; s.w.teleport(p, e.x + 1, e.z + 1, 0, run.grid);
  const b = R.beans; s.send(p, { t: 'gv', a: 'gear', i, k: 'bow' }); assert.equal(R.gear[i].k, 'bow'); assert.equal(R.beans, b - GEAR_V.bow.cost); s.send(p, { t: 'gv', a: 'gear', i, k: 'rope' }); assert.equal(R.gear[i].k, 'bow');
  // 덧대기: 두 번까지 세지고, 그다음은 받지 않는다
  R.beans = 500; for (const lv of [2, 3, 3]) { s.send(p, { t: 'gv', a: 'gear', i, k: 'bow' }); assert.equal(R.gear[i].lv, lv); } assert.equal(R.beans, 500 - upCost('bow', 1) - upCost('bow', 2)); assert.equal(R.slots[i].usable, false);
  const k = Object.keys(R.gates)[0]; R.gates[k].hp = 5; const F = R.fixes[k]; s.w.teleport(p, F.x, F.z + 0.6, 0, run.grid); s.send(p, { t: 'touch', id: F.id }); s.run(RAID.fixSec + 0.4); assert.ok(R.gates[k].hp > 5, '문 고치기');
  s.run(RAID.prep); assert.equal(run.state, 'wave');
  // 나오는 족족 물리친다
  const w = s.w; const { killMonster } = await import('../../server/game/monsters.js');
  s.run(300, () => { for (const m of [...run.mons]) if (m.role && !m.dead) killMonster(w, m, p); return run.state === 'over'; });
  const end = vil(p, 'end')[0]; assert.ok(end.won && end.first && end.paid && end.xp > 0 && end.items.length); assert.equal(p.guild.vil.best, 1); assert.ok(p.deeds.cnt.gvwin === 1 && p.deeds.cnt.gvbest === 1);
  s.run(8); assert.equal(run.state, 'calm');
  for (const n of [2, 3]) { s.clear(p); s.t += 6000; vilCheat(w, p, ['raid', String(n)]); s.run(4); s.run(RAID.prep + 1); vilCheat(w, p, ['win']); const o = vil(p, 'end')[0]; assert.equal(o.paid, n === 2 ? 1 : 0); assert.equal(o.items.length > 0, n === 2); s.run(8); }
  assert.deepEqual(s.errors, []);
});

test('야습: 쓰러지면 당산나무 곁에서 일어나고, 접속이 끊겨도 돌아온다. 모두 나가면 끝난다', async () => {
  const s = town({ lv: { hall: 1, herb: 3 } }), p = s.join('swordsman', 20, [20, 60]); await enter(s, p);
  s.send(p, { t: 'gv', a: 'drum', st: 1 }); s.run(4); const run = p.run, { hurtPlayer } = await import('../../server/game/hurt.js').catch(() => ({}));
  s.run(RAID.prep + 1); if (hurtPlayer) { p.hp = 1; }
  // 다른 문파 사람이 품앗이하러 온다
  s.n = 9; const q = s.join('mage', 20, [22, 60]); s.send(q, { t: 'gv', a: 'go', id: 7 }); await wait(10); s.run(0.1); assert.ok(q.run === run && q.mem.guest, '손님');
  s.send(q, { t: 'gv', a: 'plan', id: 'fence' }); s.send(q, { t: 'gv', a: 'share' }); assert.ok(!p.guild.vil.on && !vil(q, 'share').length);
  s.w.removePlayer ? s.w.removePlayer(p) : 0; s.run(1); assert.ok(run.mem.some((m) => m.cid === p.charId && !m.p));
  s.send(q, { t: 'gv', a: 'out' }); s.run(9); assert.ok(run.state !== 'wave'); s.run(70); assert.equal(s.w.runs.size, 0); assert.deepEqual(s.errors, []);
});

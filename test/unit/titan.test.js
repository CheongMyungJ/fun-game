// 섬거북: 두 층(땅과 등 위), 다리 → 등 → 쇠못 세 차례, 털어내기, 떨어지기, 보상
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../sim.js';
import { DUNGEONS, dunWalk, roomPos } from '../../shared/dungeons.js';
import { TITAN, TF, tfOut, tfHot, shellAt, titanWalk, titanPush, titanSteer, toWorld, toLocal } from '../../shared/titan.js';
import { MONSTERS } from '../../shared/monsters.js';
import { NPC_BY_ID, FERRY, isNorth } from '../../shared/world.js';
import { ITEMS } from '../../shared/items.js';
import { killMonster } from '../../server/game/monsters.js';
import { onTop } from '../../server/game/aoi.js';

const tt = (p, k) => p.out.filter((m) => m.t === 'dun' && m.s === 'tt' && (!k || m.k === k)), last = (p, s) => p.out.filter((m) => m.t === 'dun' && m.s === s).at(-1);
function go(lv = 30, cls = 'swordsman', more = {}) {
  const s = new Sim(), p = s.join(cls, lv, null, more); s.run(5);
  s.send(p, { t: 'dunGo', d: 'turtle', solo: true }); s.run(0.3); assert.ok(p.run?.tt, '들어갔다');
  return { s, p, run: p.run, t: p.run.tt, god: (on = true) => { p.graceUntil = on ? s.t + 1e9 : 0; } };
}
const wake = ({ s, p, t }) => { s.put(p, t.x + 3, t.z + 32); s.run(TITAN.wakeSec + 1, () => t.st === 'ground'); assert.equal(t.st, 'ground'); };
const drop2 = ({ s, p, t }) => { for (const i of [0, 1]) { const l = t.legs[i]; killMonster(s.w, l, p); s.run(0.2); } s.run(3, () => t.st === 'down'); assert.equal(t.st, 'down'); };
const climb = ({ s, p, t }) => { const c = t.chains[0], [x, z] = titanPush(t, false, c.x, c.z, 1.2); s.put(p, x, z); p.pullUntil = 0; s.send(p, { t: 'touch', id: c.id }); s.run(1.5, () => onTop(p)); assert.ok(onTop(p), '등에 올랐다'); s.run(1.3); };

test('섬거북의 땅: 등 위와 땅의 걸을 수 있는 자리, 밀어내기, 돌아가는 길', () => {
  const T = { x: 100, z: -50, r: 0.7, low: true }, d = DUNGEONS.turtle;
  for (let i = 0; i < 400; i++) {
    const x = T.x + (Math.random() - 0.5) * 60, z = T.z + (Math.random() - 0.5) * 60; let [lx, lz] = toLocal(T, x, z); const w = toWorld(T, lx, lz); assert.ok(Math.hypot(w[0] - x, w[1] - z) < 1e-9);
    for (const low of [true, false]) { T.low = low; const q = titanPush(T, false, x, z, 0.4); assert.ok(titanWalk(T, false, ...q, 0.38), `땅 ${low}`); }
    let q = [x, z]; for (let k = 0; k < 3; k++) q = titanPush(T, true, ...q, 0.4); assert.ok(titanWalk(T, true, ...q, 0.3), '등 위');
  }
  // 쇠못과 올라서는 자리는 디딜 수 있고, 등딱지는 테두리에서 가운데로 높아진다
  for (const n of TITAN.nails) { let ok = 0; for (let a = 0; a < 12; a++) if (titanWalk(T, true, ...toWorld(T, n[0] + Math.sin(a) * 1.7, n[1] + Math.cos(a) * 1.7), 0.3)) ok++; assert.ok(ok >= 7, '쇠못 둘레 ' + ok); }
  for (const s of [1, -1]) assert.ok(titanWalk(T, true, ...toWorld(T, s * TITAN.up[0], TITAN.up[1]), 0.4));
  assert.ok(shellAt(0, 2) > shellAt(9, 2) && shellAt(0, 2) > 3); assert.ok(shellAt(TITAN.peak.x, TITAN.peak.z) > 11);
  for (let a = 0; a < 40; a++) { let prev = null; for (let k = 0; k < 1; k += 0.05) { const x = Math.sin(a) * TITAN.a * TITAN.edge * k, z = Math.cos(a) * TITAN.b * TITAN.edge * k; if (!titanWalk(T, true, ...toWorld(T, x, z))) { prev = null; continue; } const h = shellAt(x, z); if (prev !== null) assert.ok(Math.abs(h - prev) < 0.95, '가파르지 않다'); prev = h; } }
  // 엎드린 몸을 돌아서 반대쪽에 닿는다
  T.low = true; let q = toWorld(T, 16, 2); const goal = toWorld(T, -17, 1); let n = 0;
  while (Math.hypot(q[0] - goal[0], q[1] - goal[1]) > 0.6 && n++ < 400) { const [tx, tz] = titanSteer(T, false, ...q, ...goal), l = Math.hypot(tx - q[0], tz - q[1]) || 1; q = [q[0] + ((tx - q[0]) / l) * 0.3, q[1] + ((tz - q[1]) / l) * 0.3]; assert.ok(titanWalk(T, false, ...q, 0.35), '몸을 뚫지 않는다'); }
  assert.ok(n < 300, '돌아서 닿는다 ' + n);
  const [cx, cz] = roomPos(d, 1); for (const c of TITAN.chains) assert.ok(dunWalk(d, 1, cx + c[0], cz + c[1], 1)); assert.equal(MONSTERS.geobuk.attacks[4].rad >= TITAN.b, true);
});

test('섬거북: 섬인 줄 알았던 것이 일어서고, 다리 둘을 꺾으면 주저앉는다', () => {
  const g = go(), { s, p, run, t, god } = g; god();
  assert.equal(t.st, 'sleep'); assert.ok(t.m.form & TF.sleep); assert.ok(p.known.has(t.m.id), '멀리서도 보인다');
  assert.ok(!run.grid.cells.some((c) => c?.others.has(t.m)), '때릴 수 없는 몸');
  wake(g); assert.ok(!t.low && !(t.m.form & TF.low)); assert.equal(t.legs.length, 4); assert.equal(tt(p, 'wake').length, 1);
  // 칼로 다리를 친다
  const l = t.legs[0]; s.put(p, ...toWorld(t, TITAN.legs[0][0] + 3.2, TITAN.legs[0][1])); s.run(0.3); const hp = l.hp;
  for (let i = 0; i < 4; i++) { s.cast(p, 'b0', s.face(p, l)); s.run(0.6); } assert.ok(l.hp < hp, '다리가 닳는다');
  // 몸을 돌려 쫓아오고 다리도 함께 움직인다
  const [x0] = [t.r]; s.put(p, t.x - 20, t.z - 20); s.run(6); assert.ok(Math.abs(t.r - x0) > 0.3, '몸을 돌린다'); { const [lx, lz] = toWorld(t, ...TITAN.legs[0]); assert.ok(Math.hypot(l.x - lx, l.z - lz) < 0.01); }
  assert.ok(s.got(p, 'matk', (m) => m.id === t.m.id).length >= 1, '덤빈다');
  s.put(p, t.x + 2, t.z + 3); killMonster(s.w, t.legs[1], p); assert.equal(t.mask, 2); s.run(0.1); assert.ok(t.m.form & 2);
  killMonster(s.w, t.legs[2], p); assert.equal(t.st, 'fall'); s.run(2, () => t.st === 'down'); s.run(0.3);
  assert.ok(t.low && t.m.form & TF.low); assert.ok(titanWalk(t, false, p.x, p.z, 0.1), '깔리지 않게 밀려났다'); assert.equal(t.chains.length, 2);
  // 아무도 오르지 않으면 다시 일어선다
  s.run(TITAN.downSec + 1, () => t.st === 'ground'); assert.equal(t.st, 'ground'); assert.equal(t.mask, 0); assert.ok(t.legs.every((e) => e.hp < e.mhp * 0.7)); assert.deepEqual(s.errors, []);
});

test('섬거북: 등 위와 땅은 서로 보이지만 닿지 않는다', () => {
  const s = new Sim(), a = s.join('swordsman', 30), b = s.join('archer', 30); s.run(5);
  s.send(a, { t: 'partyReq', id: b.id }); s.run(0.2); s.send(b, { t: 'partyAns', ok: true, id: a.id }); s.run(0.2);
  s.send(a, { t: 'dunGo', d: 'turtle' }); s.run(0.3); s.send(b, { t: 'trialAns', ok: true }); s.run(1); assert.ok(a.run?.tt && a.run === b.run, '함께 들어갔다');
  const run = a.run, t = run.tt, g = { s, p: a, run, t }; a.graceUntil = b.graceUntil = s.t + 1e9;
  s.put(b, t.x - 24, t.z + 24); wake(g); drop2(g); climb(g);
  assert.ok(!onTop(b)); assert.ok(b.known.has(a.id) && a.known.has(b.id)); const lp = tt(b, 'leap').find((m) => m.id === a.id); assert.equal(lp.up, 1); assert.equal(s.w.entityMsg(a).up, 1); assert.equal(s.w.entityMsg(b).up, undefined);
  s.run(3); const n = t.nail; assert.ok(n && onTop(n)); assert.ok(b.known.has(n.id));
  // 바로 아래에서 쳐도 등 위의 못은 닳지 않는다
  s.put(b, n.x, n.z); const hp = n.hp; for (let i = 0; i < 4; i++) { s.cast(b, 'b0', 0); s.run(0.5); } assert.equal(n.hp, hp);
  s.send(a, { t: 'chat', ch: 'all', text: '안녕' }); assert.deepEqual(s.errors, []);
});

test('섬거북: 단추가 뜨는 거리에서 누르면 쇠사슬이 잡힌다', () => {
  const g = go(), { s, p, t, god } = g; god(); wake(g); drop2(g);
  const c = t.chains[0], k = 3.6 + 1.1, d = Math.hypot(c.x - t.x, c.z - t.z); s.put(p, c.x + (c.x - t.x) / d * k, c.z + (c.z - t.z) / d * k); p.pullUntil = 0;
  s.send(p, { t: 'touch', id: c.id }); s.run(3, () => onTop(p)); assert.ok(onTop(p));
});

test('섬거북: 등에서 몸을 흔들 때 붙잡지 않으면 떨어지고, 쇠못 셋을 뽑으면 풀려난다', () => {
  const g = go(), { s, p, run, t, god } = g; god(); wake(g);
  p.q.active = { mb6: [0] };
  for (let i = 0; i < 3; i++) {
    drop2(g); climb(g);
    assert.equal(tfHot(t.m.form), i); assert.equal(tfOut(t.m.form), i); s.run(4); assert.ok([...run.mons].filter((m) => m.guardOf).length >= 2, '지키는 졸개');
    for (const m of [...run.mons]) if (m.guardOf) { assert.ok(titanWalk(t, true, m.x, m.z, 0.2)); killMonster(s.w, m, p); }
    s.run(4, () => t.st === 'ride'); assert.equal(t.st, 'ride'); assert.ok(!t.low, '태운 채 일어섰다');
    if (i === 0) {
      // 붙잡지 않으면 떨어진다
      s.run(12, () => tt(p, 'shake').length); assert.ok(tt(p, 'shake').length); god(false); p.hp = p.stats.mhp; s.run(3, () => { if (!onTop(p)) return true; p.hp = p.stats.mhp; });      // 떨어지기 전에 졸개에게 쓰러지지 않게
      assert.ok(!onTop(p), '떨어졌다'); s.run(1.3, () => p.hp < p.stats.mhp); assert.ok(p.hp < p.stats.mhp && !p.dead); god(); s.run(1.3); assert.ok(titanWalk(t, false, p.x, p.z, 0.2)); god();
      climb(g); assert.ok(t.nail.hp > 0);
      // 붙잡으면 버틴다. 움직이면 손이 풀린다
      s.clear(p); s.run(20, () => tt(p, 'shake').length); s.send(p, { t: 'grip', on: 1 }); assert.ok(p.grip); assert.equal(s.got(p, 'grip').length, 1); s.run(TITAN.shake.warn + TITAN.shake.dur + 0.3); assert.ok(onTop(p), '버텼다');
      s.send(p, { t: 'mv', x: p.x + 0.6, z: p.z, r: 0, m: 1 }); assert.ok(!p.grip);
    }
    // 못을 두드린다
    const n = t.nail, was = t.m.hp; s.put(p, ...titanPush(t, true, n.x + 1.6, n.z, 0.4)); p.grip = false; s.refill(p); for (let k = 0; k < 3; k++) { s.cast(p, 'b0', s.face(p, n)); s.run(0.6); } assert.ok(n.hp < n.mhp); s.run(0.5); assert.ok(t.m.hp < was, '거북의 기운이 준다');
    killMonster(s.w, n, p); assert.ok(t.loose); s.run(0.2); assert.ok(p.known.has(t.loose.id));
    s.put(p, ...titanPush(t, true, t.loose.x + 1.4, t.loose.z, 0.4)); s.send(p, { t: 'touch', id: t.loose.id }); s.run(3.5, () => t.st === 'howl'); assert.equal(t.st, 'howl'); assert.equal(t.out, i + 1);
    s.run(6, () => t.st !== 'howl'); assert.ok(!onTop(p), '미끄러져 내려왔다');
  }
  assert.equal(t.st, 'free'); assert.ok(t.m.form & TF.free); s.run(TITAN.freeSec + 2); assert.equal(run.state, 'won'); assert.equal(p.dun.n.turtle, 1); assert.ok(s.got(p, 'loot', (m) => m.items?.some((it) => it.id === 'isle_moss')).length);
  s.run(3); const box = [...run.props].find((e) => e.type === 'treasure'), gate = [...run.props].find((e) => e.type === 'portal'); assert.ok(box && gate); assert.ok(titanWalk(t, false, box.x, box.z, 0.5) && dunWalk(run.dun, 1, box.x, box.z, 0.5));
  s.put(p, gate.x + 1, gate.z); s.send(p, { t: 'touch', id: gate.id }); s.run(1); assert.ok(!p.run && !p.grid); assert.equal(s.w.runs.size, 0); assert.ok(![...s.w.monsters.values()].some((m) => m.run === run)); assert.deepEqual(s.errors, []);
});

test('섬거북: 등 위에서 쓰러지면 땅에서 일어나고, 시간이 다하면 모두 털어낸다', () => {
  const g = go(), { s, p, t, god } = g; god(); wake(g); drop2(g); climb(g); s.run(7, () => t.st === 'ride'); god(false);
  p.hp = 0; p.st |= 1; s.w.now = s.t; p.hp = 1; g.run.lives = 3; { const m = [...g.run.mons].find((e) => e.guardOf); p.graceUntil = 0; s.run(30, () => { p.stats.def = 0; p.hp = Math.min(p.hp, 1); return p.dead; }); void m; }
  if (p.dead) { s.run(5); s.send(p, { t: 'respawn' }); s.run(0.5); assert.ok(!p.dead && !onTop(p)); assert.equal(p.grid, g.run.grid); }
  god(); s.run(40, () => t.st === 'ground'); assert.equal(t.st, 'ground'); drop2(g); climb(g); const left = t.left; void left;
  s.run(TITAN.rideSec + 12, () => { p.grip = true; return t.st === 'howl' || t.st === 'ground'; }); s.run(4); assert.ok(!onTop(p), '모두 털렸다'); assert.deepEqual(s.errors, []);
});

test('섬거북 뱃길: 풀려난 뒤에만 피리장이가 흰뫼로 건네준다', () => {
  const n = NPC_BY_ID.piper_reed, s = new Sim(), p = s.join('swordsman', 30, [n.x - 1.5, n.z + 1]); assert.ok(n.roles.includes('ferry') && FERRY.piper_reed.need);
  s.send(p, { t: 'ferry', id: 'piper_reed' }); assert.ok(!isNorth(p.z)); p.q.done.push('mb6'); s.send(p, { t: 'ferry', id: 'piper_reed' }); assert.ok(isNorth(p.z)); assert.ok(ITEMS.c_back_isle && ITEMS.isle_moss); assert.deepEqual(s.errors, []);
});

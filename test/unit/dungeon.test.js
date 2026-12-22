// 던전: 방 차례, 장치, 우두머리의 규칙, 보상
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../sim.js';
import { DUNGEONS, DUNGEON_IDS, dunWalk, roomPos, gatePos, roomAt } from '../../shared/dungeons.js';
import { walkable, terrainHeight } from '../../shared/world.js';
import { MONSTERS } from '../../shared/monsters.js';
import { removeMonster, killMonster } from '../../server/game/monsters.js';

const last = (p, s) => p.out.filter((m) => m.t === 'dun' && m.s === s).at(-1);
function go(id, lv, cls = 'swordsman', hard = false) {
  const s = new Sim(), p = s.join(cls, lv);
  s.run(5); s.send(p, { t: 'dunGo', d: id, hard, solo: true }); s.run(0.2);
  assert.ok(p.run?.dun, '던전에 들어갔다');
  return { s, p, run: p.run, god: () => { p.graceUntil = s.t + 1e9; } };
}
const toRoom = (s, p, run, i = run.room) => { const [x, z] = roomPos(run.dun, i); s.put(p, x, z + 1.5); s.run(0.2); };
const wipe = (s, p, run) => { for (const m of [...run.mons]) killMonster(s.w, m, p); s.run(1.2); };
const touch = (s, p, e, sec = 3) => { s.put(p, e.x + 1.4, e.z); p.stunUntil = 0; s.send(p, { t: 'touch', id: e.id }); s.run(sec, () => !p.gather); };
const props = (run, type) => [...run.props].filter((e) => e.type === type);
const skip = (s, p, run, upto) => { while (run.room < upto) { toRoom(s, p, run); const st = run.st; for (const m of [...run.mons]) removeMonster(s.w, m); run.st = null; run.open = run.room + 1; run.room++; void st; } };

test('던전: 방과 길이 물 위에 이어져 있고 닫힌 방에는 들어갈 수 없다', () => {
  for (const id of DUNGEON_IDS) {
    const d = DUNGEONS[id];
    for (let i = 0; i < d.rooms.length; i++) {
      const [x, z] = roomPos(d, i);
      assert.ok(walkable(x, z), `${id} 방 ${i}`);
      assert.ok(dunWalk(d, i, x, z)); if (i > 0) assert.ok(!dunWalk(d, i - 1, x, z));
      if (i < d.rooms.length - 1) { const g = gatePos(d, i); assert.ok(terrainHeight(g.x, g.z) > d.h - 0.6); assert.ok(dunWalk(d, i + 1, g.x, g.z)); }
      for (let a = 0; a < 16; a++) { const r = d.rooms[i][2] - 0.4, qx = x + Math.sin(a * 0.3927) * r, qz = z + Math.cos(a * 0.3927) * r; assert.ok(walkable(qx, qz), `${id} 방 ${i} 가장자리`); }
    }
    assert.ok(MONSTERS[d.stages.at(-1).m].boss);
  }
});

test('절터: 물결 → 석등 → 종 → 돌미륵 → 보물', () => {
  const { s, p, run, god } = go('temple', 14); god();
  assert.equal(last(p, 'in').d, 'temple');
  const home = { ...p.ret };
  // 닫힌 길 너머로는 못 간다
  const [bx, bz] = roomPos(run.dun, 2); s.put(p, ...Object.values(gatePos(run.dun, 1)).slice(0, 2)); p.budget = 99; s.send(p, { t: 'mv', x: p.x + (bx - p.x) * 0.3, z: p.z + (bz - p.z) * 0.3, r: 0, m: 1 }); assert.ok(p.got === undefined); assert.equal(roomAt(run.dun, p.x, p.z, -1), 1);
  toRoom(s, p, run); assert.ok(run.mons.size >= 3);
  for (let i = 0; i < 3; i++) wipe(s, p, run);
  s.run(1); assert.equal(run.open, 2); assert.equal(props(run, 'gate')[0].s, 1);
  // 석등
  s.run(9); toRoom(s, p, run); wipe(s, p, run);
  const lamps = props(run, 'lamp'); assert.equal(lamps.length, 4);
  touch(s, p, props(run, 'stele')[0]); assert.ok(last(p, 'read').txt);
  const by = (n) => lamps.find((e) => e.name === n), order = run.st.order;
  touch(s, p, by(order[0])); assert.equal(by(order[0]).s, 1);
  touch(s, p, by(order[2])); assert.equal(by(order[0]).s, 0, '틀리면 꺼진다'); assert.ok(run.mons.size >= 2);
  wipe(s, p, run);
  for (const n of order) touch(s, p, by(n));
  s.run(1); assert.equal(run.open, 3);
  // 종
  s.run(9); toRoom(s, p, run); touch(s, p, props(run, 'bell')[0]);
  assert.ok(run.st.on); s.run(3); assert.ok(run.mons.size > 0);
  run.st.guard.hp = 1; s.run(25, () => !run.st.on); assert.ok(!run.st.on, '종이 깨지면 다시 걸린다'); s.run(4.5);
  touch(s, p, props(run, 'bell').find((e) => e.kind === 'o')); s.run(61, () => { for (const m of [...run.mons]) removeMonster(s.w, m); return run.open === 4; }); assert.equal(run.open, 4);
  // 돌미륵: 갑옷은 기둥을 들이받아야 벗겨진다
  s.run(9); toRoom(s, p, run); const b = run.boss; assert.ok(b && b.armor > 0.5);
  s.run(2); const post = props(run, 'post')[0];
  s.put(b, post.x + 8, post.z); s.put(p, post.x - 2.5, post.z); b.state = 'chase'; b.stunUntil = 0;
  let ok = false; s.run(40, () => { if (!b.armor) ok = true; if (b.state === 'chase' && Math.hypot(b.x - post.x, b.z - post.z) < 5) s.put(b, post.x + 8, post.z); return ok; });
  assert.ok(ok, '갑옷이 벗겨졌다'); assert.ok(b.brokenUntil > s.t);
  killMonster(s.w, b, p); s.run(2.5);
  assert.equal(run.state, 'won'); assert.ok(last(p, 'won')); assert.equal(p.dun.n.temple, 1); assert.equal(p.dun.got.temple, 1);
  touch(s, p, props(run, 'treasure')[0]); assert.ok(p.mem.chest); assert.ok(p.inv.some((it) => it?.r >= 2), '첫 돌파는 좋은 장비');
  touch(s, p, props(run, 'portal')[0]);
  assert.equal(p.run, null); assert.ok(Math.hypot(p.x - home.x, p.z - home.z) < 1); assert.equal(last(p, 'end').ok, 1); assert.equal(s.w.runs.size, 0); assert.equal(s.w.pawns.size, 0);
  assert.deepEqual(s.errors, []);
});

test('용궁: 밀물은 물방울 안에서 피하고, 껍데기에 숨은 자라는 종으로 뒤집는다', () => {
  const { s, p, run } = go('palace', 20); skip(s, p, run, 2);
  toRoom(s, p, run); const st = run.st, calm = () => { for (const m of [...run.mons]) removeMonster(s.w, m); };
  // 밖에 서 있으면 맞는다
  s.run(20, () => { calm(); return !!last(p, 'tide'); }); const hp = p.hp; s.run(4.2, () => { calm(); }); assert.ok(p.hp < hp - p.stats.mhp * 0.2, '물살에 맞는다');
  p.hp = p.stats.mhp; p.out.length = 0; s.run(20, () => { calm(); return !!last(p, 'tide'); });
  const pad = st.pads.find((e) => e.s === 1); s.put(p, pad.x, pad.z); p.hp = 300; s.run(4.2, () => { calm(); }); assert.ok(p.hp >= 300, '물방울 안은 안전하다');
  p.graceUntil = s.t + 1e9; calm(); for (const e of st.bells) { st.foeAt = s.t + 1e6; touch(s, p, e); } s.run(1); assert.equal(run.open, 3);
  // 조개
  s.run(9); toRoom(s, p, run); wipe(s, p, run);
  const cl = props(run, 'clam'); assert.equal(cl.filter((e) => e.s === 1).length, 3);
  touch(s, p, cl.find((e) => e.s === 0)); assert.ok(run.mons.size >= 3); wipe(s, p, run);
  for (const e of cl.filter((x) => x.s === 1)) touch(s, p, e); s.run(1); assert.equal(run.open, 4);
  // 자라
  s.run(9); toRoom(s, p, run); const b = run.boss; s.run(2.5); assert.ok(!b.armor);
  b.hp = b.mhp * 0.69; b.dmgBy.set(p.id, 1); b.phase = 1; s.run(0.2); assert.ok(b.armor > 0.9); assert.equal(b.form, 1);
  const x0 = b.x, z0 = b.z; s.run(4); assert.ok(Math.hypot(b.x - x0, b.z - z0) > 1, '껍데기째 굴러다닌다');
  for (const e of props(run, 'wbell')) touch(s, p, e);
  assert.equal(b.form, 2); assert.ok(b.brokenUntil > s.t); assert.ok(!b.armor); s.run(8); assert.equal(b.form, 0);
  assert.deepEqual(s.errors, []);
});

test('대장간: 불씨는 기술을 쓰면 꺼지고, 달군 말뚝은 불가사리의 속을 데운다', () => {
  const { s, p, run, god } = go('forge', 27); god(); skip(s, p, run, 2);
  toRoom(s, p, run); const st = run.st; st.foeAt = s.t + 1e9; for (const m of [...run.mons]) removeMonster(s.w, m);
  const br = props(run, 'brazier')[0], fu = props(run, 'furnace')[0];
  touch(s, p, fu); assert.equal(st.n, 0);
  touch(s, p, br); assert.equal(p.carry.k, 'ember'); s.refill(p); s.cast(p, 'sw_dash'); s.run(0.2); assert.equal(p.carry, null, '기술을 쓰면 꺼진다');
  for (let i = 0; i < st.def.n; i++) { touch(s, p, br); touch(s, p, fu); assert.equal(p.carry, null); } s.run(1); assert.equal(run.open, 3);
  // 쇳물: 밟으면 데인다
  s.run(9); toRoom(s, p, run); for (const m of [...run.mons]) removeMonster(s.w, m);
  p.graceUntil = 0; p.out.length = 0; s.run(8, () => !!last(p, 'haz')); const c = last(p, 'haz').ps[0]; s.put(p, c[0], c[1]); const hp = p.hp; s.run(1.8); assert.ok(p.hp < hp); god();
  for (const e of props(run, 'lever')) touch(s, p, e); s.run(1); assert.equal(run.open, 4);
  // 불가사리
  s.run(9); toRoom(s, p, run); const b = run.boss, atk = b.atkMul;
  s.run(40, () => b.form >= 1); assert.ok(b.form >= 1, '말뚝을 먹었다'); assert.ok(b.atkMul > atk);
  const hot = () => { for (const e of props(run, 'stake')) if (e.s === 0) { setHot(e); } };
  const setHot = (e) => { e.s = 1; e.hot = s.t + 24000; };
  let burnt = false; s.run(60, () => { hot(); if (b.brokenUntil > s.t) burnt = true; return burnt; }); assert.ok(burnt, '달군 쇠를 삼켰다');
  assert.deepEqual(s.errors, []);
});

test('던전: 쓰러지면 넋을 써서 일어나고, 다 쓰면 나간다. 다시 접속하면 이어진다', () => {
  const { s, p, run } = go('temple', 12); toRoom(s, p, run);
  const n = run.lives;
  for (let i = 0; i < n; i++) { p.graceUntil = 0; p.hp = 1; s.run(30, () => p.dead); assert.ok(p.dead); s.run(12); s.send(p, { t: 'respawn' }); s.run(0.1); assert.ok(!p.dead); assert.equal(run.lives, n - 1 - i); toRoom(s, p, run); }
  p.graceUntil = 0; p.hp = 1; s.run(30, () => p.dead); s.run(4); assert.equal(p.run, null); assert.equal(last(p, 'end').ok, 0); assert.ok(!p.dead);
  assert.equal(s.w.runs.size, 0); assert.deepEqual(s.errors, []);
});

test('던전: 레벨이 모자라면 못 들어가고, 험난함은 28부터', () => {
  const s = new Sim(), p = s.join('mage', 9); s.run(5); s.send(p, { t: 'dunGo', d: 'temple' }); s.run(0.1); assert.equal(p.run, null);
  p.lastTrialAt = 0; s.send(p, { t: 'dunGo', d: 'constructor' }); s.run(0.1); assert.equal(p.run, null);
  const q = s.join('mage', 27); s.run(5); s.send(q, { t: 'dunGo', d: 'temple', hard: true }); s.run(0.1); assert.equal(q.run, null);
  s.run(2); s.send(q, { t: 'dunGo', d: 'forge' }); s.run(0.1); assert.equal(q.run.lv, 25);
});

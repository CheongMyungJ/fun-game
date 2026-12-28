// 던전: 곳마다 다른 짜임, 장치, 우두머리의 규칙, 보상
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../sim.js';
import { DUNGEON, DUNGEONS, DUNGEON_IDS, dunWalk, roomPos, gatePos, linksOf, isOpen, openOf, dunRoute, pathAt } from '../../shared/dungeons.js';
import { walkable, terrainHeight } from '../../shared/world.js';
import { MONSTERS } from '../../shared/monsters.js';
import { createMonster, removeMonster, killMonster } from '../../server/game/monsters.js';
import { skipTo, tuned } from '../../server/game/dungeon.js';
import { ROOMS } from '../../server/game/dunrooms.js';

const last = (p, s) => p.out.filter((m) => m.t === 'dun' && m.s === s).at(-1);
function go(id, lv, cls = 'swordsman', hard = false) {
  const s = new Sim(), p = s.join(cls, lv);
  s.run(5); s.send(p, { t: 'dunGo', d: id, hard, solo: true }); s.run(0.2);
  assert.ok(p.run?.dun, '던전에 들어갔다');
  return { s, p, run: p.run, god: () => { p.graceUntil = s.t + 1e9; } };
}
const toRoom = (s, p, run, i = run.to[0] ?? run.room, dz = 1.5) => { const [x, z] = roomPos(run.dun, i); s.put(p, x, z + dz); s.run(0.2); };
const wipe = (s, p, run) => { for (const m of [...run.mons]) killMonster(s.w, m, p); s.run(1.2); };
const calm = (s, run) => { for (const m of [...run.mons]) removeMonster(s.w, m); };
const touch = (s, p, e, sec = 3) => { s.put(p, e.x + 1.4, e.z); p.stunUntil = 0; s.send(p, { t: 'touch', id: e.id }); s.run(sec, () => !p.gather); };
const props = (run, type) => [...run.props].filter((e) => e.type === type);

test('던전: 방과 길이 물 위에 이어져 있고 닫힌 방에는 들어갈 수 없다', () => {
  for (const id of DUNGEON_IDS) {
    const d = DUNGEONS[id], all = openOf(d.links.map((_, k) => k));
    for (let i = 0; i < d.rooms.length; i++) {
      const [x, z] = roomPos(d, i);
      assert.ok(walkable(x, z), `${id} 방 ${i}`); assert.ok(dunRoute(d, all, 0, i), `${id} 방 ${i} 까지 길이 있다`);
      if (!d.posts.some((q) => Math.hypot(q[0] - d.rooms[i][0], q[1] - d.rooms[i][1]) < q[2])) assert.ok(dunWalk(d, all, x, z));
      if (i > 0) assert.ok(!dunWalk(d, all & ~openOf(linksOf(d, i).map(([k]) => k)), x, z), `${id} 방 ${i} 는 길이 닫히면 못 들어간다`);
      for (let a = 0; a < 16; a++) { const r = d.rooms[i][2] - 0.4, qx = x + Math.sin(a * 0.3927) * r, qz = z + Math.cos(a * 0.3927) * r; assert.ok(walkable(qx, qz), `${id} 방 ${i} 가장자리`); }
    }
    d.links.forEach((l, k) => { for (const back of [false, true]) { const g = gatePos(d, k, back); assert.ok(terrainHeight(g.x, g.z) > d.h - 0.6, `${id} 길 ${k}`); assert.ok(dunWalk(d, 1 << k, g.x, g.z)); } });
    assert.ok(MONSTERS[d.boss.m].boss); assert.ok(d.steps >= 1 && d.shape && d.tip);
  }
  // 다섯 곳의 짜임이 서로 다르다: 방과 길의 이어짐이 같은 곳이 없다
  const five = ['temple', 'palace', 'forge', 'fortress', 'night'].map((id) => { const d = DUNGEONS[id]; return d.rooms.map((_, i) => linksOf(d, i).length).sort().join(''); }); assert.equal(new Set(five).size, 5);
});

test('절터: 마당 → 법당을 고르는 차례로 → 둘을 풀면 돌미륵을 깨울 수 있다', () => {
  const { s, p, run, god } = go('temple', 14); god();
  assert.equal(last(p, 'in').d, 'temple'); assert.deepEqual(last(p, 'in').to, [1]);
  const home = { ...p.ret };
  toRoom(s, p, run, 1, 6); assert.ok(run.mons.size >= 3); const g = gatePos(run.dun, 1); assert.ok(!dunWalk(run.dun, run.open, g.x, g.z), '아직 닫혀 있다');
  for (let i = 0; i < 2; i++) wipe(s, p, run);
  s.run(1); assert.equal(run.step, 1); assert.deepEqual(run.to, [2, 3, 4]); for (const k of [1, 2, 3]) assert.ok(isOpen(run.open, k)); assert.ok(props(run, 'gate').every((e) => e.s === 1));
  assert.equal(run.altar.usable, false);
  // 부처의 법당부터: 노래할 때만 움직인다
  s.run(9); toRoom(s, p, run, 4, 10); assert.equal(run.st.def.kind, 'gaze'); p.graceUntil = 0; const eye = run.st.eye, sticks = props(run, 'incense'); assert.equal(sticks.length, 3);
  s.run(12, () => eye.phase === 'open' && s.t > eye.look + 60); const hp = p.hp, [cx, cz] = roomPos(run.dun, 4); s.put(p, cx + 3, cz); s.run(0.1); assert.ok(p.hp < hp, '눈을 떴을 때 움직이면 다친다'); assert.ok(Math.hypot(p.x - cx, p.z - cz) > 14, '문밖으로 날아간다');
  const h2 = p.hp; s.run(1.5); assert.ok(p.hp >= h2, '한 번 뜰 때 한 번만'); s.run(12, () => eye.phase === 'open' && s.t > eye.look + 60); const h3 = p.hp; s.run(1.0); assert.ok(p.hp >= h3, '가만히 있으면 괜찮다'); god();
  for (const e of sticks) { touch(s, p, e); calm(s, run); } s.run(1); assert.ok((run.done >> 4) & 1); assert.equal(run.boon.eye, 1); const lives = run.lives; assert.equal(lives, DUNGEON.lives + 1); assert.equal(run.altar.usable, false);
  // 석등
  s.run(9); toRoom(s, p, run, 2); wipe(s, p, run);
  const lamps = props(run, 'lamp'); assert.equal(lamps.length, 4);
  touch(s, p, props(run, 'stele')[0]); assert.ok(last(p, 'read').txt);
  const by = (n) => lamps.find((e) => e.name === n), order = run.st.order;
  touch(s, p, by(order[0])); assert.equal(by(order[0]).s, 1);
  touch(s, p, by(order[2])); assert.equal(by(order[0]).s, 0, '틀리면 꺼진다'); assert.ok(run.mons.size >= 2);
  wipe(s, p, run);
  for (const n of order) touch(s, p, by(n));
  s.run(1); assert.equal(run.step, 3); assert.ok(run.altar.usable, '두 곳을 풀면 깨울 수 있다'); assert.deepEqual(run.to, [3, 1]);
  // 종까지 마저 푼다
  s.run(9); toRoom(s, p, run, 3); touch(s, p, props(run, 'bell')[0]);
  assert.ok(run.st.on); s.run(3); assert.ok(run.mons.size > 0);
  run.st.guard.hp = 1; s.run(25, () => !run.st.on); assert.ok(!run.st.on, '종이 깨지면 다시 걸린다'); s.run(4.5);
  touch(s, p, props(run, 'bell').find((e) => e.kind === 'o')); s.run(61, () => { calm(s, run); return run.step === 4; }); assert.equal(run.step, 4); assert.equal(run.extra, 1);
  // 돌미륵: 갑옷은 기둥을 들이받아야 벗겨진다
  s.run(9); touch(s, p, run.altar); s.run(3); const b = run.boss; assert.ok(b && b.armor > 0.5); assert.ok(b.hp < b.mhp * 0.9, '종소리에 금이 갔다'); assert.ok(!isOpen(run.open, 1), '법당 길은 닫힌다');
  s.run(2); const post = props(run, 'post')[0]; assert.equal(props(run, 'post').length, 4);
  s.put(b, post.x + 8, post.z); s.put(p, post.x - 2.5, post.z); b.state = 'chase'; b.stunUntil = 0;
  let ok = false; s.run(40, () => { if (!b.armor) ok = true; if (b.state === 'chase' && Math.hypot(b.x - post.x, b.z - post.z) < 5) s.put(b, post.x + 8, post.z); return ok; });
  assert.ok(ok, '갑옷이 벗겨졌다'); assert.ok(b.brokenUntil > s.t);
  killMonster(s.w, b, p); s.run(2.5);
  assert.equal(run.state, 'won'); assert.ok(last(p, 'won')); assert.equal(p.dun.n.temple, 1); assert.equal(p.dun.got.temple, 1);
  const gear = p.inv.filter((it) => it?.r !== undefined).length; touch(s, p, props(run, 'treasure')[0]); assert.ok(p.mem.chest); assert.ok(p.inv.some((it) => it?.r >= 2), '첫 돌파는 좋은 장비'); assert.ok(p.inv.filter((it) => it?.r !== undefined).length >= gear + 2, '세 곳을 다 풀면 하나 더');
  touch(s, p, props(run, 'portal')[0]);
  assert.equal(p.run, null); assert.ok(Math.hypot(p.x - home.x, p.z - home.z) < 1); assert.equal(last(p, 'end').ok, 1); assert.equal(s.w.runs.size, 0); assert.equal(s.w.pawns.size, 0);
  assert.deepEqual(s.errors, []);
});

test('용궁: 물이 쫓아오고, 갈림길에서 고른 길이 우두머리전을 돕는다', () => {
  const { s, p, run, god } = go('palace', 20); god(); toRoom(s, p, run, 1); const st = run.st; assert.equal(st.def.kind, 'chase'); assert.ok(run.mons.size >= 4);
  // 물에 잠기면 다친다
  st.hold = 0; st.f = pathAt(run.dun, p.x, p.z) + 6; p.graceUntil = 0; calm(s, run); let hp = p.hp; s.run(1.4); assert.ok(p.hp < hp - p.stats.mhp * 0.05, '물에 잠겼다'); st.f = 0; god(); p.hp = p.stats.mhp;
  st.need.clear(); for (const id of [1, 2, 3, 4, 5]) {
    st.f = 0; assert.equal(st.leg, id); assert.ok(!isOpen(run.open, id)); for (const m of [...run.mons]) killMonster(s.w, m, p); for (const e of props(run, 'wheel').filter((q) => !q.s)) touch(s, p, e); if (id === 1) ROOMS.chase.check(s.w, run, st); s.run(0.3);
    assert.ok(isOpen(run.open, id), id + ' 길목이 열렸다'); if (id === 3) { const f = st.f; touch(s, p, props(run, 'dam')[0]); const f1 = st.f; s.run(3); assert.ok(Math.abs(st.f - f1) < 0.2, '물막이가 물을 붙잡는다'); void f; }
    toRoom(s, p, run, id + 1);
  }
  assert.equal(run.step, 1); assert.ok(last(p, 'flood').end); assert.ok(!isOpen(run.open, 4), '뒤가 닫힌다'); assert.ok(dunWalk(run.dun, run.open, ...roomPos(run.dun, 6)), '갈림길 방에서는 걸을 수 있다'); const signs = props(run, 'signpost'); assert.equal(signs.length, 2);
  touch(s, p, signs[1]); assert.ok(isOpen(run.open, 7)); assert.ok(!isOpen(run.open, 6), '다른 길은 닫힌 채다'); assert.equal(props(run, 'signpost').length, 0);
  // 물종: 밖에 서 있으면 맞고, 물방울 안은 안전하다
  s.run(9); toRoom(s, p, run, 8); const td = run.st; p.graceUntil = 0; p.out.length = 0; s.run(20, () => { calm(s, run); return !!last(p, 'tide'); }); hp = p.hp; s.run(4.2, () => { calm(s, run); }); assert.ok(p.hp < hp - p.stats.mhp * 0.2, '물살에 맞는다');
  p.hp = p.stats.mhp; p.out.length = 0; s.run(20, () => { calm(s, run); return !!last(p, 'tide'); });
  const pad = td.pads.find((e) => e.s === 1); s.put(p, pad.x, pad.z); p.hp = 300; s.run(4.2, () => { calm(s, run); }); assert.ok(p.hp >= 300, '물방울 안은 안전하다');
  god(); calm(s, run); for (const e of td.bells) { td.foeAt = s.t + 1e6; touch(s, p, e); } s.run(1); assert.equal(run.step, 2); assert.equal(run.boon.bell, 1); assert.ok(isOpen(run.open, 9));
  // 자라: 종 하나가 미리 울려 있다
  s.run(9); toRoom(s, p, run, 9); const b = run.boss; s.run(2.5); assert.ok(!b.armor);
  b.hp = b.mhp * 0.69; b.dmgBy.set(p.id, 1); b.phase = 1; s.run(0.2); assert.ok(b.armor > 0.9); assert.equal(b.form, 1); const bells = props(run, 'wbell').filter((e) => e.usable !== false || e.s); assert.equal(bells.filter((e) => e.s).length, 1);
  const x0 = b.x, z0 = b.z; s.run(4); assert.ok(Math.hypot(b.x - x0, b.z - z0) > 1, '껍데기째 굴러다닌다');
  touch(s, p, bells.find((e) => !e.s));
  assert.equal(b.form, 2); assert.ok(b.brokenUntil > s.t); assert.ok(!b.armor); s.run(8); assert.equal(b.form, 0);
  assert.deepEqual(s.errors, []);
});

test('용궁: 조개밭 길은 넋을 하나 더 준다', () => {
  const { s, p, run, god } = go('palace', 20); god(); skipTo(s.w, p, 2); s.run(0.3); assert.equal(run.step, 1); const n = run.lives; touch(s, p, props(run, 'signpost')[0]); s.run(9); toRoom(s, p, run, 7); wipe(s, p, run);
  const cl = props(run, 'clam'); assert.equal(cl.filter((e) => e.s === 1).length, 3);
  touch(s, p, cl.find((e) => e.s === 0)); assert.ok(run.mons.size >= 3); wipe(s, p, run);
  for (const e of cl.filter((x) => x.s === 1)) touch(s, p, e); s.run(1); assert.equal(run.lives, n + 1); assert.ok(isOpen(run.open, 8)); assert.deepEqual(s.errors, []);
});

test('대장간: 섬 셋을 오가며 열기를 백까지, 찬물을 진 야차는 식힌다', () => {
  const { s, p, run, god } = go('forge', 27); god(); toRoom(s, p, run, 1, 6); const st = run.st, quiet = () => { st.foeAt = st.coldAt = st.bridgeAt = st.lavaAt = s.t + 1e9; calm(s, run); }; quiet(); for (const k of [1, 2, 3, 4, 5]) assert.ok(isOpen(run.open, k));
  const br = props(run, 'brazier')[0], fu = props(run, 'furnace')[0], h0 = st.heat;
  touch(s, p, fu); assert.ok(st.heat <= h0, '빈손으로는 안 된다');
  touch(s, p, br); assert.equal(p.carry.k, 'ember'); s.refill(p); s.cast(p, 'sw_dash'); s.run(0.2); assert.equal(p.carry, null, '기술을 쓰면 꺼진다');
  touch(s, p, br); touch(s, p, fu); assert.equal(p.carry, null); assert.ok(st.heat > h0 + 8);
  const h1 = st.heat; touch(s, p, props(run, 'bellows')[0]); assert.ok(st.heat > h1 + 4); assert.ok(st.boost > s.t, '풀무를 밟으면 불씨가 더 세다'); touch(s, p, br); const h2 = st.heat; touch(s, p, fu); assert.ok(st.heat > h2 + st.def.ember * 1.3);
  // 찬물을 진 야차
  st.coldAt = s.t; s.run(0.2); const c = [...run.mons].find((m) => m.cold); assert.ok(c); assert.ok(!run.boss); const h3 = st.heat, [cx, cz] = roomPos(run.dun, 1); quietBut(); function quietBut() { st.coldAt = s.t + 1e9; } s.put(p, cx, cz + 40); s.run(60, () => c.gone || c.dead); assert.ok(st.heat < h3 - 8, '물을 끼얹었다');
  // 쇳물이 솟는 섬
  st.lavaAt = s.t; toRoom(s, p, run, 4); p.graceUntil = 0; p.out.length = 0; s.run(8, () => !!last(p, 'haz')); const q = last(p, 'haz').ps[0]; s.put(p, q[0], q[1]); const hp = p.hp; s.run(1.8); assert.ok(p.hp < hp, '밟으면 데인다'); god(); st.lavaAt = s.t + 1e9;
  const h4 = st.heat, lv = props(run, 'lever')[0]; touch(s, p, lv); assert.ok(st.heat > h4 + 12); assert.equal(lv.usable, false);
  ROOMS.works.add(s.w, run, st, 40); assert.ok(run.step >= 1); const f = st.floor; assert.ok(f >= 30); ROOMS.works.add(s.w, run, st, -90); assert.equal(st.heat, f, '한 번 넘긴 고비 아래로는 식지 않는다'); calm(s, run);
  ROOMS.works.add(s.w, run, st, 100); assert.equal(run.step, 3); s.put(p, ...roomPos(run.dun, 3)); s.run(5); assert.ok(run.boss, '불가사리가 올라왔다'); assert.ok(!isOpen(run.open, 1));
  // 불가사리
  const b = run.boss, atk = b.atkMul;
  s.run(40, () => b.form >= 1); assert.ok(b.form >= 1, '말뚝을 먹었다'); assert.ok(b.atkMul > atk);
  const hot = () => { for (const e of props(run, 'stake')) if (e.s === 0) { e.s = 1; e.hot = s.t + 24000; } };
  let burnt = false; s.run(60, () => { hot(); if (b.brokenUntil > s.t) burnt = true; return burnt; }); assert.ok(burnt, '달군 쇠를 삼켰다');
  assert.deepEqual(s.errors, []);
});

test('산성: 화차는 곁에 있어야 구르고, 요괴가 붙으면 멈추고, 얼음벽을 쏘아 무너뜨린다', () => {
  const { s, p, run, god } = go('fortress', 36); god(); toRoom(s, p, run, 1, 3); const st = run.st, c = st.car, quiet = () => { st.foeAt = st.gustAt = s.t + 1e9; calm(s, run); }; quiet();
  const s0 = st.s; s.run(2, () => { s.put(p, c.x + 2.5, c.z); }); assert.ok(st.s > s0 + 3, '곁에 있으면 굴러간다'); const [ex, ez] = roomPos(run.dun, 0); s.put(p, ex, ez); s.run(0.3); const s1 = st.s; s.run(1.5); assert.ok(st.s - s1 < 0.1, '떠나면 멈춘다');
  s.put(p, c.x + 2.5, c.z); const m = createMonster(s.w, { ...tuned(s.w, run, 'spearman'), attacks: [] }, c.x - 2, c.z, { run }); run.mons.add(m); s.run(0.3); const s2 = st.s; s.run(1, () => { s.put(m, c.x - 2, c.z); }); assert.ok(st.s - s2 < 0.1, '요괴가 붙으면 멈춘다'); calm(s, run);
  // 돌풍: 화차 뒤만 안전하다
  p.graceUntil = 0; p.out.length = 0; st.gustAt = s.t; s.run(0.1); const g = last(p, 'gust'); st.gustAt = s.t + 1e9; s.put(p, c.x + Math.sin(g.a) * 3.5, c.z + Math.cos(g.a) * 3.5); let hp = p.hp; s.run(2.8); assert.ok(p.hp >= hp, '화차 뒤는 안전하다');
  st.gustAt = s.t; s.run(0.1); const g2 = last(p, 'gust'); st.gustAt = s.t + 1e9; s.put(p, c.x - Math.sin(g2.a) * 4, c.z - Math.cos(g2.a) * 4); hp = p.hp; s.run(2.8); assert.ok(p.hp < hp, '바람을 맞았다'); god();
  for (const [w, [k, need]] of st.def.walls.entries()) {
    s.run(60, () => { quiet(); s.put(p, c.x + 2.5, c.z); return st.mode === 'wall'; }); assert.equal(st.mode, 'wall'); assert.ok(!isOpen(run.open, k)); quiet();
    for (let i = 0; i < need; i++) { s.run(8, () => { quiet(); return c.usable; }); touch(s, p, c, 1.5); assert.equal(st.w === w ? st.n : need, i + 1); } s.run(1.5); assert.ok(isOpen(run.open, k), k + ' 번 길이 열렸다');
  }
  assert.equal(run.step, 3); toRoom(s, p, run, 6, 8); assert.equal(run.boss?.type, 'frostgiant'); assert.equal(props(run, 'hwacha').filter((e) => e !== c).length, 2); assert.deepEqual(s.errors, []);
});

test('던전: 쓰러지면 넋을 써서 일어나고, 다 쓰면 나간다. 다시 접속하면 이어진다', () => {
  const { s, p, run } = go('temple', 12); toRoom(s, p, run, 1, 6);
  const n = run.lives;
  for (let i = 0; i < n; i++) { p.graceUntil = 0; p.hp = 1; s.run(30, () => p.dead); assert.ok(p.dead); s.run(12); s.send(p, { t: 'respawn' }); s.run(0.1); assert.ok(!p.dead); assert.equal(run.lives, n - 1 - i); toRoom(s, p, run, 1, 6); }
  p.graceUntil = 0; p.hp = 1; s.run(30, () => p.dead); s.run(4); assert.equal(p.run, null); assert.equal(last(p, 'end').ok, 0); assert.ok(!p.dead);
  assert.equal(s.w.runs.size, 0); assert.deepEqual(s.errors, []);
});

test('던전: 어디서든 어려움이 더 어렵고, 넋은 적다', () => {
  for (const id of ['temple', 'palace', 'forge', 'fortress', 'night']) { const a = go(id, 50), b = go(id, 50, 'swordsman', 1); assert.ok(b.run.lives < a.run.lives, id); const x = tuned(a.s.w, a.run, a.run.dun.boss.m), y = tuned(b.s.w, { ...b.run, lv: a.run.lv }, b.run.dun.boss.m); assert.ok(y.hp > x.hp * 1.4 && y.atk > x.atk * 1.2, id); }
});

test('던전: 레벨이 모자라면 못 들어가고, 험난함은 28부터', () => {
  const s = new Sim(), p = s.join('mage', 9); s.run(5); s.send(p, { t: 'dunGo', d: 'temple' }); s.run(0.1); assert.equal(p.run, null);
  p.lastTrialAt = 0; s.send(p, { t: 'dunGo', d: 'constructor' }); s.run(0.1); assert.equal(p.run, null);
  const q = s.join('mage', 27); s.run(5); s.send(q, { t: 'dunGo', d: 'temple', hard: true }); s.run(0.1); assert.equal(q.run, null);
  s.run(2); s.send(q, { t: 'dunGo', d: 'forge' }); s.run(0.1); assert.equal(q.run.lv, 25);
});

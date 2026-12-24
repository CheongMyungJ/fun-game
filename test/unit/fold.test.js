// 병풍 속 세상: 세 폭의 규칙(자동 놀이꾼이 끝까지 간다), 드나들기, 차례와 시간 확인, 도장과 선물
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../sim.js';
import { FOLD, PANELS, FOLD_GIFTS, SEAL_MAX, cleanFold, sealCount, dayReward } from '../../shared/folding.js';
import { Garden, SHROOMS, LEAVES, VINE, ROCK, MELON } from '../../shared/fold/garden.js';
import { InkWar, COLS, GORGE, FAR, YARD } from '../../shared/fold/inkwar.js';
import { GoldNight, ISLES, STONE, WALL1, SHADE, HIGH } from '../../shared/fold/goldnight.js';
import { Body, cyl, box, GAIT, G } from '../../shared/fold/body.js';
import { ITEMS } from '../../shared/items.js';
import { FURN } from '../../shared/home.js';
import { QUESTS } from '../../shared/quests.js';
import { NPCS, npcHere, walkable, groundHeight } from '../../shared/world.js';
import { insideSolid } from '../../shared/collision.js';
import { playGarden } from '../bots/garden.js';
import { playInk } from '../bots/inkwar.js';
import { playGold } from '../bots/goldnight.js';

const DONE = (...ids) => ({ q: { active: {}, done: ids } });
const front = [FOLD.x + Math.sin(FOLD.r) * 4, FOLD.z + Math.cos(FOLD.r) * 4];
const idle = { ix: 0, iz: 0, jump: false, hold: false, act: false, tal: '' };

test('자료: 폭마다 임무와 보상이 이어지고, 병풍 앞은 비어 있다', () => {
  for (const [i, d] of PANELS.entries()) {
    assert.equal(d.n, i); assert.ok(d.at < 8);
    const q = QUESTS.find((x) => x.id === d.need); assert.ok(q && q.lv <= d.lv, d.id); assert.ok(q.obj.some((o) => o.type === 'fold' && o.k === d.id));
    for (const [id] of d.first.items) assert.ok(ITEMS[id]);
  }
  for (const g of FOLD_GIFTS) assert.ok(g.id ? ITEMS[g.id]?.type === 'costume' : FURN[g.furn]); assert.equal(FOLD_GIFTS.at(-1).n, SEAL_MAX);
  assert.ok(walkable(...front) && !insideSolid(...front, 1)); assert.ok(insideSolid(FOLD.x, FOLD.z)); assert.ok(Math.abs(groundHeight(...front) - groundHeight(FOLD.x, FOLD.z)) < 1);
  const old = NPCS.find((n) => n.id === 'painter_beomgol'); assert.ok(!npcHere(old, [])); assert.ok(npcHere(old, ['w5']));
  assert.deepEqual(cleanFold({ s: [9, 'x', 3], f: null, b: [-1, 12.34, 1e9], day: 'x', t: 99, g: 50 }), { s: [1, 0, 3], f: [0, 0, 0], b: [0, 12.3, 0], day: '', t: 3, g: 3 });
  assert.equal(sealCount(cleanFold({ s: [7, 7, 7] })), SEAL_MAX);
});

test('몸: 걷고 뛰고 부딪히고, 두루미는 천천히 내려온다', () => {
  const st = { solids: [cyl(0, -4, 1, 3), box(4, 0, 1, 1, 0.35)], ground: () => 0 }, b = new Body(0, 0, 0);
  for (let i = 0; i < 90; i++) b.step(1 / 30, st, 0, -1); assert.ok(b.z > -2.7 && b.z < -2.6, `기둥에 막힌다 ${b.z}`);
  b.put(0, 0, 0); for (let i = 0; i < 60; i++) b.step(1 / 30, st, 1, 0); assert.ok(b.x > 5, '낮은 턱은 그냥 오른다');
  b.put(8, 0, 0); let top = 0; b.step(1 / 60, st, 0, 0, true, true); for (let i = 0; i < 120; i++) { b.step(1 / 60, st, 0, 0, false, true); top = Math.max(top, b.y); } assert.ok(Math.abs(top - GAIT[''].jump ** 2 / 2 / G) < 0.35, `${top}`); assert.equal(b.y, 0);
  const fall = (form) => { b.put(8, 6, 0); b.form = form; b.air = true; let t = 0; while (b.y > 0 && t < 20) { b.step(1 / 30, st, 0, 0, false, true); t += 1 / 30; } b.form = ''; return t; };
  assert.ok(fall('du') > fall('') * 3);
  // 틀이 느려도 벽을 뚫지 않는다
  b.put(0, 0, 0); for (let i = 0; i < 30; i++) b.step(0.12, st, 0, -1); assert.ok(b.z > -2.7);
});

test('첫째 폭: 버섯, 홀씨, 암탉, 들쥐, 고양이를 차례로 지나 끝까지 간다', () => {
  for (const seed of [1, 7]) { const r = playGarden(seed); assert.ok(r.g.over, `${r.g.mark} ${r.g.me.z}`); assert.equal(r.g.mark, 5); assert.ok(r.t > 40 && r.t < 150, `${r.t}`); for (const e of ['boing', 'puff', 'tag', 'brush', 'cat', 'ride', 'end']) assert.ok(r.ev.includes(e), e); }
  // 버섯을 밟지 않고는 가지를 넘지 못한다
  const g = new Garden(1); for (let i = 0; i < 300; i++) g.step(1 / 30, { ...idle, ix: -0.3, iz: -1, jump: i % 20 === 0, hold: true }); assert.ok(g.me.z > -16 || g.found >= 0 && g.mark === 0, `${g.me.z}`);
  // 잎 그늘에서는 닭이 보지 못한다
  const h = new Garden(1), L = LEAVES[2]; h.me.put(L.x, 0, L.z); h.hen.x = L.x; h.hen.z = L.z + 7; h.hen.r = Math.PI; for (let i = 0; i < 60; i++) { h.hen.st = 'look'; h.hen.t = 1; h.step(1 / 30, idle); } assert.equal(h.hen.see, 0); assert.ok(h.hid());
  h.me.put(L.x, 0, L.z - 5.5); h.hen.x = h.me.x; h.hen.z = h.me.z + 9; h.hen.r = Math.PI; h.hen.st = 'walk'; h.hen.to = 2; h.hen.t = 1; for (let i = 0; i < 40; i++) h.step(1 / 30, idle); assert.ok(['chase', 'peck', 'rest'].includes(h.hen.st) || h.hurts > 0, h.hen.st);
  // 물결을 그리면 나팔꽃이 계단이 되고, 범은 돌 위의 낙관에 닿는다
  const v = new Garden(1); v.me.put(VINE.x - 2, 0, VINE.z + 1); assert.equal(v.spot(), 'wave'); assert.ok(!v.draw('fire')); assert.ok(v.draw('wave')); assert.ok(v.steps.every((s) => s.on)); assert.equal(v.spot(), '');
  const up = (form) => { const r = new Garden(1); r.me.form = form; r.me.put(ROCK.x, 0, ROCK.z + 3); r.hen.st = 'rest'; r.hen.t = 99; for (let i = 0; i < 70; i++) r.step(1 / 30, { ...idle, iz: r.me.y > ROCK.y - 0.2 || i > 4 ? -1 : 0, jump: i === 5, hold: true }); return r.found; };
  assert.equal(up(''), 0); assert.equal(up('beom'), 4);
  assert.ok(SHROOMS[2].y1 > 4 && MELON.in < MELON.r);
});

test('둘째 폭: 멈추면 때가 멎고, 바위는 때를 따라 내려온다', () => {
  const g = new InkWar(1), a = { ...g.arrows[0] }; for (let i = 0; i < 90; i++) g.step(1 / 30, idle);
  assert.ok(Math.abs(g.arrows[0].z - a.z) < 0.6, `서 있으면 화살이 멎는다 ${g.arrows[0].z - a.z}`); assert.ok(g.wt < 0.06);
  for (let i = 0; i < 15; i++) g.step(1 / 30, { ...idle, ix: 1 }); assert.ok(g.wt > 0.3, `움직이면 흐른다 ${g.wt}`);
  for (const seed of [2, 5]) { const r = playInk(seed); assert.ok(r.g.over, `${r.g.mark}`); assert.equal(r.g.mark, 4); assert.ok(r.t > 40 && r.t < 260, `${r.t}`); for (const e of ['gate', 'boss', 'split', 'bossHit', 'end']) assert.ok(r.ev.includes(e), e); }
  // 바위는 옆 줄과 늘 같은 높이 차를 지키고, 뛰어오를 만하다
  for (let i = 1; i < 7; i++) { const [x0, z0, r0, h0] = COLS[i - 1], [x1, z1, r1, h1] = COLS[i]; assert.ok(Math.hypot(x1 - x0, z1 - z0) - r0 - r1 < 2); assert.ok(h1 - h0 < 1.3 && h1 > h0); }
  assert.ok(COLS[0][1] > GORGE[1] && FAR > 0);
  // 장수는 틈에만 베인다
  const b = new InkWar(3); b.mark = 3; b._setD(); const f = b.boss; b.me.put(f.x, FAR, f.z + 2); f.r = 0; f.st = 'idle'; f.t = 2; b._cut(f); assert.equal(f.hp, 3); f.safe = 0; f.st = 'swing'; b._cut(f); assert.equal(f.hp, 2); assert.ok(Math.hypot(f.x - YARD.x, f.z - YARD.z) <= YARD.r);
  // 벼락은 한 번
  const c = new InkWar(4); c.mark = 1; c._setB(); c.me.put(0, 0, -62); assert.equal(c.spot(), 'bolt'); assert.ok(c.draw('bolt')); assert.ok(c.foes.filter((x) => x.on).length < 3); assert.ok(!c.draw('bolt'));
});

test('셋째 폭: 비춘 다리만 있고, 어둑시니는 볼수록 커진다', () => {
  for (const seed of [1, 4]) { const r = playGold(seed); assert.ok(r.g.over, `${r.g.mark}`); assert.equal(r.g.mark, 6); assert.ok(r.t > 30 && r.t < 120, `${r.t}`); for (const e of ['lamp', 'cover', 'stone', 'gust', 'relight', 'shoo', 'end']) assert.ok(r.ev.includes(e), e); }
  const g = new GoldNight(1), plank = g.solids.find((o) => o.plank); assert.ok(!plank.on); g.lamp.has = true; g.me.put(plank.x, 0, plank.z + 3); for (let i = 0; i < 20; i++) g.step(1 / 30, idle); assert.ok(plank.on); g.act(); for (let i = 0; i < 30; i++) g.step(1 / 30, idle); assert.ok(!plank.on);
  // 담은 비추면 막고 가리면 없다
  const w = (cover) => { const s = new GoldNight(1); s.mark = 1; s.lamp.has = true; s.lamp.cover = cover; s.lamp.k = cover ? 0 : 1; s.me.put(0, 0, WALL1.z + 3); for (let i = 0; i < 60; i++) s.step(1 / 30, { ...idle, iz: -1 }); return s.me.z; };
  assert.ok(w(false) > WALL1.z); assert.ok(w(true) < WALL1.z - 1);
  // 석등에는 불꽃만
  const t = new GoldNight(1); t.me.put(STONE.x - 2, 0, STONE.z); assert.equal(t.spot(), 'fire'); assert.ok(!t.draw('moon')); assert.ok(t.draw('fire')); assert.equal(t.spot(), '');
  const shade = (yaw) => { const s = new GoldNight(1); s.mark = 5; s.lamp.has = true; s.me.put(0, 0, -125); for (let i = 0; i < 90; i++) s.step(1 / 30, { ...idle, yaw }); return s.shade.s; };
  assert.ok(shade(Math.PI) > 2, '바라보면 커진다'); assert.ok(shade(0) < 0.9, '눈을 떼면 작아진다');
  assert.ok(ISLES.length > 6 && SHADE.z < -130 && HIGH.y > GAIT[''].jump ** 2 / 2 / G + 0.5);
});

function run(s, p, n, { h = 0, f = 0, burst = false } = {}) {
  p.lastTrialAt = 0; s.send(p, { t: 'fold', a: 'in', n }); assert.ok(p.run?.fold, s.errors?.join()); s.send(p, { t: 'fold', a: 'go' });
  if (burst) s.run(PANELS[n].gap.reduce((a, b) => a + b, 0));      // 통신이 막혔다가 한꺼번에 왔다
  PANELS[n].gap.forEach((g, i) => { if (!burst) s.run(g + 0.2); s.send(p, { t: 'fold', a: 'mark', n: i + 1 }); });
  s.send(p, { t: 'fold', a: 'end', h, f });
}

test('드나들기: 병풍 앞에서만, 열린 폭만, 차례와 시간을 지켜야 끝난다', () => {
  const s = new Sim(), p = s.join('swordsman', 12, front, {});
  s.send(p, { t: 'fold', a: 'in', n: 0 }); assert.equal(p.run, null, '임무를 받기 전');
  p.q.active.w1 = [0]; p.lastTrialAt = 0; p.x += 30; s.send(p, { t: 'fold', a: 'in', n: 0 }); assert.equal(p.run, null, '멀리서'); p.x -= 30;
  for (const n of [1, 9, -1, 'a', null]) { p.lastTrialAt = 0; s.send(p, { t: 'fold', a: 'in', n }); assert.equal(p.run, null); }
  p.lastTrialAt = 0; s.send(p, { t: 'fold', a: 'in', n: 0 }); assert.ok(p.run.fold && p.grid); assert.equal(s.got(p, 'fold').at(-1).s, 'in');
  // 다른 일은 못 하고, 건너뛰거나 너무 빨리 오면 세지 않는다
  s.send(p, { t: 'form', f: 'beom' }); assert.equal(p.form, '');
  s.send(p, { t: 'fold', a: 'mark', n: 1 }); assert.equal(p.run.mark, 0, '시작 전'); s.send(p, { t: 'fold', a: 'go' });
  s.send(p, { t: 'fold', a: 'mark', n: 1 }); assert.equal(p.run.mark, 0, '너무 빠르다'); s.run(2); s.send(p, { t: 'fold', a: 'mark', n: 3 }); assert.equal(p.run.mark, 0); s.send(p, { t: 'fold', a: 'mark', n: 1 }); assert.equal(p.run.mark, 1);
  s.send(p, { t: 'fold', a: 'mark', n: 2 }); assert.equal(p.run.mark, 1, '아직 이르다');
  s.send(p, { t: 'fold', a: 'end', h: 0, f: 7 }); assert.equal(sealCount(p.fold), 0, '끝까지 가지 않았다');
  s.send(p, { t: 'fold', a: 'out' }); assert.equal(p.run, null); assert.equal(p.grid, null); assert.ok(Math.hypot(p.x - front[0], p.z - front[1]) < 0.1); assert.equal(s.w.runs.size, 0);
  // 끊기면 그림도 닫힌다
  p.lastTrialAt = 0; s.send(p, { t: 'fold', a: 'in', n: 0 }); assert.equal(s.w.runs.size, 1); s.w.removePlayer(p); s.run(0.3); assert.equal(s.w.runs.size, 0);
});

test('보상: 처음과 날마다 한 번, 도장이 모이면 선물', () => {
  const s = new Sim(), p = s.join('mage', 21, front, DONE('w1', 'w2', 'w3', 'w4')); p.q.active.w5 = [0];
  const g0 = p.gold; run(s, p, 0, { h: 9, f: 1 }); let e = s.got(p, 'fold').at(-1); assert.equal(e.s, 'end'); assert.equal(e.first, 1); assert.deepEqual(p.fold.s, [1, 0, 0]); assert.equal(p.gold - g0, PANELS[0].first.gold + dayReward(21).gold); assert.ok(p.fold.b[0] > 10);
  s.send(p, { t: 'fold', a: 'out' }); const g1 = p.gold; run(s, p, 0, { h: 2, f: 6 }); assert.equal(p.gold, g1, '같은 날에는 다시 주지 않는다'); assert.deepEqual(p.fold.s, [7, 0, 0], '낙관은 여러 번에 나누어 찾아도 된다');
  e = s.got(p, 'fold').at(-1); assert.deepEqual(e.gifts, [3]); assert.ok(p.dress.own.includes('c_head_leaf')); s.send(p, { t: 'fold', a: 'out' });
  run(s, p, 1, { h: 3, f: 7, burst: true }); assert.ok(p.home.store.byeong === 1); s.send(p, { t: 'fold', a: 'out' });
  run(s, p, 2, { h: 0, f: 7 }); assert.ok(p.dress.own.includes('c_body_ink')); assert.equal(p.fold.g, 3); assert.equal(p.q.active.w5[0], 1); assert.equal(p.deeds.cnt.seal, 9); s.send(p, { t: 'fold', a: 'out' });
  assert.equal(p.run, null); assert.deepEqual(s.errors, []);
});

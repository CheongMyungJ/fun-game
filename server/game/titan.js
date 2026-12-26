// 섬거북과의 싸움(던전 '걸어 다니는 섬'). 다리 둘을 꺾어 주저앉히고, 쇠사슬을 타고 등에 올라, 털어내려는 몸부림을 견디며 검은 쇠못을 뽑는다. 세 번이면 풀려난다.
//   run.top  등 위의 격자. 땅(run.grid)과 같은 자리에 겹쳐 있고 서로 닿지 않는다(aoi.js)
//   run.tt   { x, z, r, low, m 거북, st, until, mask 꺾인 다리, out 뽑은 못, legs, nail, chains, ... }
//   st: sleep 섬인 줄 알고 있다 → wake 일어선다 → ground 다리를 친다 → fall 무너진다 → down 엎드려 있다 → ride 등에 태운 채 일어선다 → howl 못이 뽑혀 몸부림친다 → (ground | free)
import { TITAN, TF, toWorld, toLocal, titanWalk, titanPush } from '../../shared/titan.js';
import { DUNGEON, roomPos, dunWalk } from '../../shared/dungeons.js';
import { createMonster, removeMonster, killMonster, spotNear, stunMonster, engage } from './monsters.js';
import { rewardKill } from './rewards.js';
import { setProp } from './pawns.js';
import { isInvulnerable, BUDGET_CAP } from './player.js';
import { damagePlayer } from './combat.js';
import { mateWarn } from './mates.js';
import { stopLife } from './life.js';
import { mareEnd } from './mare.js';
import { openGrid } from './trial.js';
import { gridOf, onTop } from './aoi.js';
import { say, line, goal, prop, drop, alive, heads, trap, tuned, win } from './dungeon.js';
import { r2, normAngle } from './util.js';
import { ST_STUN } from '../../shared/protocol.js';

const PI2 = Math.PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), sec = (s) => s * 1000;
const GUARD = [[['nundo', 2], ['nundo', 3]], [['snowman', 2], ['nundo', 3]], [['spearman', 2], ['bowman', 1, 'spearman', 1]]];
const NAIL_HP = [0.8, 1, 1.3], LEG_HP = [0.85, 1, 1.15], HASTE = [1, 1.12, 1.25];

const riders = (run) => alive(run).filter((x) => onTop(x.p)).map((x) => x.p);
const walkers = (run) => alive(run).filter((x) => !onTop(x.p)).map((x) => x.p);
const bodies = (run) => run.mem.flatMap((x) => (x.p ? [x.p, ...x.p.band] : [])).filter((e) => !e.gone);
const tell = (world, run, k, o) => say(world, run, { s: 'tt', k, ...o });
function show(world, run) {
  const t = run.tt, m = t.m, f = t.mask | (t.low ? TF.low : 0) | (t.st === 'sleep' ? TF.sleep : 0) | (t.st === 'free' || t.st === 'won' ? TF.free : 0) | TF.out(t.out) | (t.nail || t.loose ? TF.hot(t.out) : 0);
  if (m.form === f) return;
  m.form = f; world.sendNear(m, { t: 'form', id: m.id, f });
}
const life = (world, t, frac) => { const hp = Math.round((t.m.mhp * (3 - t.out - 1 + frac)) / 3); if (hp !== t.m.hp) { t.m.hp = Math.max(1, hp); world.sendHp(t.m); } };

// 땅과 등 위를 오간다. k: up 사슬을 타고 오른다, off 내던져진다, slide 미끄러져 내린다, push 밀려난다
function shift(world, run, e, x, z, r, up, dur, k) {
  const now = world.now;
  if (e.isPlayer) { stopLife(world, e, null); e.budget = BUDGET_CAP; e.pullUntil = now + sec(dur) + 160; e.actReadyAt = Math.max(e.actReadyAt || 0, now + sec(dur)); e.grip = false; if (e.curCast) e.cutCast = { seq: e.curCast.seq, before: now + 9e6 }; }
  else { e.seq++; e.dash = null; e.foe = null; e.going = false; e.stuck = 0; e.crumbs.length = 0; e.busyUntil = now + sec(dur) + 200; }
  gridOf(world, e).remove(e);
  e.grid = up ? run.top : run.grid; e.x = x; e.z = z; e.r = r; e.mv = 0;
  gridOf(world, e).add(e);
  tell(world, run, 'leap', { id: e.id, x: r2(x), z: r2(z), r: r2(r), up: up ? 1 : 0, dur: r2(dur), w: k });
}
// 사람과 그 동료들을 함께 옮긴다
function shiftAll(world, run, p, x, z, r, up, dur, k) {
  shift(world, run, p, x, z, r, up, dur, k);
  p.band.forEach((e, i) => { if (e.gone) return; const a = r + Math.PI + (i ? -0.8 : 0.8), [mx, mz] = spread(run, up, x + Math.sin(a) * 1.8, z + Math.cos(a) * 1.8); shift(world, run, e, mx, mz, r, up, dur + 0.12 * (i + 1), k); });
}
function spread(run, up, x, z) {
  for (let i = 0; i < 3 && !titanWalk(run.tt, up, x, z, 0.35); i++) [x, z] = titanPush(run.tt, up, x, z, 0.5);
  return [x, z];
}

// ---------------------------------------------------------------- 시작
export function setup(world, run) {
  run.top = openGrid();
  const [x, z] = roomPos(run.dun, 1), m = createMonster(world, tuned(world, run, 'geobuk'), x, z, { run });
  run.grid.remove(m); m.cell = run.grid.cellOf(x, z);      // 격자에 넣지 않는다: 때릴 수도 겨냥할 수도 없고, 도전하는 이들에게는 늘 보인다
  m.r = 0.42; m.state = 'chase'; m.awake = true; m.brain = () => m.state !== 'windup';
  run.show = { players: [], others: [m] };
  run.tt = { x, z, r: m.r, low: true, m, st: 'sleep', until: 0, mask: 0, out: 0, legs: [], nail: null, loose: null, left: 1, chains: [], riseAt: 0, shake: null, shakeAt: 0, lonely: 0, wave: 0, foe: null, foeAt: 0 };
  show(world, run);
}
export function start(world, run) {
  const t = run.tt;
  t.st = 'wake'; t.until = world.now + sec(TITAN.wakeSec);
  goal(world, run, { txt: '섬이 움직입니다' });
  tell(world, run, 'wake', { dur: TITAN.wakeSec });
  world.schedule(world.now + 1500, () => { t.low = false; show(world, run); push(world, run, false); });
}
// 다시 들어온 이에게 지금 모습을 알린다
export function sync(world, run, p) { if (run.tt.st !== 'sleep') world.send(p, { t: 'dun', s: 'tt', k: 'sync', st: run.tt.st, out: run.tt.out }); }

// ---------------------------------------------------------------- 땅: 다리를 꺾는다
function ground(world, run, worn = 1) {
  const t = run.tt, now = world.now;
  t.st = 'ground'; t.low = false; t.mask = 0; t.shake = null; t.riseAt = 0; t.foe = null;
  for (const e of t.chains) drop(world, run, e); t.chains = [];
  clearTop(world, run);
  t.m.phase = t.out; t.m.haste = HASTE[t.out]; t.m.state = 'chase'; t.m.cur = null; t.m.forced = -1; t.m.gcd = now + 1400;
  const def = tuned(world, run, 'geobuk_leg', LEG_HP[t.out]);
  t.legs = TITAN.legs.map((l, i) => {
    const [x, z] = toWorld(t, l[0], l[1]), leg = createMonster(world, { ...def, tag: TITAN.legName[i] }, x, z, { run });
    leg.leg = i; leg.state = 'chase'; leg.awake = true; leg.brain = () => true; leg.r = t.r; leg.hp = Math.round(leg.mhp * worn);
    run.mons.add(leg);
    return leg;
  });
  show(world, run); told(world, run);
}
function told(world, run) {
  const t = run.tt, n = 3 - t.out;
  if (t.st === 'ground') goal(world, run, { txt: '다리를 쳐서 무너뜨리세요', sub: `꺾인 다리 ${broken(t)}/${TITAN.need} · 남은 쇠못 ${n}` });
  else if (t.st === 'down') goal(world, run, { txt: '쇠사슬을 잡고 등에 오르세요', sub: '늘어진 쇠사슬에 다가가면 단추가 나옵니다', until: t.riseAt ? undefined : t.until });
  else if (t.st === 'ride') goal(world, run, t.loose ? { txt: '헐거워진 쇠못을 뽑으세요', sub: '못 앞에서 단추를 길게 누르세요', until: t.until } : { txt: '검은 쇠못을 두드려 헐겁게 만드세요', sub: '몸을 흔들면 [꽉 잡기]를 누르고 버티세요', until: t.until });
}
const broken = (t) => [1, 2, 4, 8].filter((b) => t.mask & b).length;

// 거북이 노리는 이: 사람을 먼저, 가끔 바꾼다
function pickFoe(run, t, now) {
  const list = walkers(run);
  if (!list.length) return null;
  if (!list.includes(t.foe) || now > t.foeAt) { t.foe = list[Math.floor(Math.random() * list.length)]; t.foeAt = now + 5000 + Math.random() * 4000; }
  return t.foe;
}
function strike(world, run, idx, r, tx, tz) {
  const t = run.tt, m = t.m, a = m.def.attacks[idx], now = world.now;
  m.cur = { idx, at: now + sec(a.windup), x: t.x, z: t.z, r, tx, tz };
  m.state = 'windup'; m.atkReady[idx] = now + sec(a.windup + a.cd / m.haste);
  if (t.foe) mateWarn(world, m, t.foe, a.windup);
  world.sendNear(m, { t: 'matk', id: m.id, a: idx, x: r2(t.x), z: r2(t.z), r: r2(r), tx: r2(tx), tz: r2(tz) });
  if (idx === 4) world.schedule(m.cur.at, () => { if (t.st === 'ground') push(world, run, true); });
}
function act(world, run, now, dt, still) {
  const t = run.tt, m = t.m, foe = pickFoe(run, t, now);
  if (m.state === 'windup' || !foe) return;
  if (m.state === 'recover') { if (now < m.until) return; m.state = 'chase'; m.gcd = now + (350 + Math.random() * 550) / m.haste; if (m.forced === 4) { m.forced = -1; m.gcd = now; m.atkReady[4] = 0; } }
  const dx = foe.x - t.x, dz = foe.z - t.z, d = Math.hypot(dx, dz), want = Math.atan2(dx, dz), rel = normAngle(want - t.r);
  // 몸을 돌린다. 다리 넷도 함께 움직인다
  if (!still && Math.abs(rel) > 0.3 && d > 9) {
    t.r = m.r = normAngle(t.r + clamp(rel, -0.26 * m.haste * dt, 0.26 * m.haste * dt)); world.markMoved(m);
    for (const l of t.legs) if (!l.dead) { const [x, z] = toWorld(t, ...TITAN.legs[l.leg]); l.r = t.r; world.moveEnt(l, x, z); }
    for (const e of bodies(run)) if (!e.isPlayer && !onTop(e) && !titanWalk(t, false, e.x, e.z, 0.3)) world.moveEnt(e, ...titanPush(t, false, e.x, e.z, 0.5));
  }
  if (now < m.gcd) return;
  const under = walkers(run).some((p) => Math.hypot(p.x - t.x, p.z - t.z) < 12), ab = Math.abs(rel), list = [];
  const can = (i, w) => { if (w > 0 && now >= m.atkReady[i] && !(m.def.attacks[i].ph > t.out)) list.push([i, w]); };
  can(0, d < 21 ? 2.6 : 0); can(5, still ? 1.2 : 1.5);
  if (!still) { can(1, ab < 0.6 && d > 9 && d < 29 ? 3 : 0); can(2, ab > 1.95 && d < 27 ? 4 : 0); can(3, ab < 0.9 && d > 13 ? 2.2 : 0); can(4, under ? 3 : 0); can(6, 1.6); }
  if (!list.length) return;
  let k = Math.random() * list.reduce((s, e) => s + e[1], 0), idx = list[0][0];
  for (const [i, w] of list) { idx = i; if ((k -= w) < 0) break; }
  if (idx === 0) strike(world, run, 0, want, foe.x, foe.z);
  else if (idx === 2) strike(world, run, 2, normAngle(t.r + Math.PI + clamp(normAngle(want - t.r - Math.PI), -0.5, 0.5)), foe.x, foe.z);
  else strike(world, run, idx, idx === 1 || idx === 3 ? normAngle(t.r + clamp(rel, -0.75, 0.75)) : t.r, foe.x, foe.z);
}
// 몸 밑에 있던 이들을 밖으로 밀어낸다. slam: 배로 깔아뭉갤 때는 자리를 막지 않으므로 그대로 둔다
function push(world, run, slam, pct = 0) {
  const t = run.tt;
  if (slam) return;
  for (const e of bodies(run)) {
    if (onTop(e) || titanWalk(t, false, e.x, e.z, 0.2)) continue;
    let [x, z] = titanPush(t, false, e.x, e.z, 0.6);
    if (t.low) { const a = Math.atan2(x - t.x, z - t.z); x += Math.sin(a) * 1.6; z += Math.cos(a) * 1.6; }
    shift(world, run, e, x, z, e.r, false, 0.4, 'push');
    if (pct && e.isPlayer) trap(world, e, pct);
  }
}
export function kill(world, run, st, m) {
  const t = run.tt;
  if (m?.leg !== undefined && t.st === 'ground') {
    t.mask |= 1 << m.leg;
    if (t.m.state === 'windup' || t.m.state === 'recover') { t.m.cur = null; t.m.state = 'recover'; t.m.until = world.now + 1000; }
    show(world, run); told(world, run);
    tell(world, run, 'leg', { i: m.leg });
    line(world, run, `${TITAN.legName[m.leg]}가 꺾였습니다!`);
    if (broken(t) >= TITAN.need) fall(world, run);
  } else if (m && m === t.nail) loosen(world, run);
}
function fall(world, run) {
  mareEnd(world, run.tt.m);
  const t = run.tt;
  t.st = 'fall'; t.until = world.now + sec(TITAN.fallSec); t.m.cur = null; t.m.state = 'recover'; t.m.until = t.until;
  for (const l of t.legs) if (!l.dead) removeMonster(world, l);
  t.legs = [];
  tell(world, run, 'fall', { dur: TITAN.fallSec });
}
function land(world, run) {
  const t = run.tt, now = world.now;
  t.st = 'down'; t.low = true; t.until = now + sec(TITAN.downSec); t.riseAt = 0;
  show(world, run); push(world, run, false, 0.12);
  t.chains = TITAN.chains.map((c, i) => { const [x, z] = toWorld(t, c[0], c[1]); return prop(world, run, 'chain', x, z, { r: t.r, rad: 1.2, hold: 0.45, use: (p) => climb(world, run, p, i) }); });
  tell(world, run, 'down');
  line(world, run, '거북이 무너졌습니다! 쇠사슬을 잡고 등에 오르세요!');
  told(world, run);
}

// ---------------------------------------------------------------- 등 위: 쇠못을 뽑는다
function climb(world, run, p, side) {
  const t = run.tt;
  if (p.dead || onTop(p) || (t.st !== 'down' && t.st !== 'ride')) return;
  const [x, z] = toWorld(t, side ? -TITAN.up[0] : TITAN.up[0], TITAN.up[1] + (Math.random() - 0.5) * 2);
  shiftAll(world, run, p, x, z, Math.atan2(t.x - x, t.z - z), true, t.low ? 1.0 : 1.5, 'up');
  t.lonely = 0;
  if (!t.nail && !t.loose) back(world, run);
  if (t.st === 'down' && !t.riseAt) t.riseAt = world.now + 6500;
}
function back(world, run) {
  const t = run.tt, i = t.out, [x, z] = toWorld(t, ...TITAN.nails[i]), now = world.now;
  if (t.left <= 0) { loosen(world, run); return; }
  const n = t.nail = createMonster(world, tuned(world, run, 'geobuk_nail', NAIL_HP[i]), x, z, { run, up: true });
  n.state = 'chase'; n.awake = true; n.r = t.r; n.hp = Math.max(1, Math.round(n.mhp * t.left)); n.atkReady[0] = now + 6000;
  n.brain = () => {
    const w = world.now;
    if (n.state === 'windup') return false;
    if (n.state === 'recover' && w >= n.until) n.state = 'chase';
    if (n.state !== 'chase' || w < n.atkReady[0] || t.shake) return true;
    if (riders(run).some((p) => Math.hypot(p.x - n.x, p.z - n.z) < 8)) {
      const a = n.def.attacks[0]; n.cur = { idx: 0, at: w + sec(a.windup), x: n.x, z: n.z, r: n.r, tx: n.x, tz: n.z }; n.state = 'windup'; n.atkReady[0] = w + sec(a.windup + a.cd);
      world.sendNear(n, { t: 'matk', id: n.id, a: 0, x: r2(n.x), z: r2(n.z), r: r2(n.r) });
    }
    return true;
  };
  run.mons.add(n); t.wave = 0; t.waveAt = now + 1800;
  show(world, run); told(world, run);
}
function guards(world, run) {
  const t = run.tt, w = GUARD[t.out][t.wave++], k = heads(run), [nx, nz] = toWorld(t, ...TITAN.nails[t.out]), list = riders(run);
  for (let j = 0; j < w.length; j += 2) for (let i = 0; i < Math.round(w[j + 1] * (1 + 0.35 * (k - 1))); i++) {
    const def = { ...tuned(world, run, w[j], 0.55), aggro: 99, leash: 999 }, [x, z] = spotNear(def, nx * 0.6 + t.x * 0.4, nz * 0.6 + t.z * 0.4, 6, run, true);
    if (!titanWalk(t, true, x, z, 0.4)) continue;
    const m = createMonster(world, def, x, z, { run, up: true });
    m.awake = true; m.guardOf = 1; run.mons.add(m);
    if (list.length) engage(world, m, list[i % list.length]);
  }
  t.waveAt = 0;
}
function clearTop(world, run) {
  const t = run.tt;
  for (const m of [...run.mons]) if (onTop(m)) removeMonster(world, m);
  if (t.nail) t.left = t.nail.dead ? 0 : t.nail.hp / t.nail.mhp;
  t.nail = null;
  if (t.loose) { drop(world, run, t.loose); t.loose = null; }
}
function loosen(world, run) {
  const t = run.tt, [x, z] = toWorld(t, ...TITAN.nails[t.out]);
  t.nail = null; t.left = 0; life(world, t, 0);
  t.loose = prop(world, run, 'nail', x, z, { grid: run.top, r: t.r, rad: 1, hold: t.out === 2 ? 2.2 : 1.5, use: (p) => pull(world, run, p) });
  show(world, run); told(world, run); tell(world, run, 'loose', { i: t.out });
  line(world, run, '쇠못이 헐거워졌습니다! 붙잡고 뽑으세요!');
}
function pull(world, run, p) {
  const t = run.tt, now = world.now, i = t.out;
  if (t.st !== 'ride' && t.st !== 'down') return;
  t.out++; t.left = 1; t.st = 'howl'; t.until = now + 4600; t.shake = null;
  t.loose = null; for (const e of [...run.props]) if (e.type === 'nail') drop(world, run, e);
  clearTop(world, run); t.left = 1;
  for (const e of t.chains) setProp(world, e, 1, false);
  life(world, t, 1); if (t.out === 3) { t.m.hp = 1; world.sendHp(t.m); }
  show(world, run); tell(world, run, 'pull', { i, id: p.id });
  goal(world, run, { txt: t.out === 3 ? '마지막 쇠못을 뽑았습니다' : '거북이 몸부림칩니다' });
  for (const { p: q } of alive(run)) { q.hp = Math.min(q.stats.mhp, q.hp + q.stats.mhp * 0.3); q.mp = Math.min(q.stats.mmp, q.mp + q.stats.mmp * 0.4); world.sendVitals(q); world.sendHp(q); }
  world.schedule(now + 1900, () => { if (world.runs.has(run.id)) unload(world, run, 'slide'); });
}
// 등 위의 모두를 땅으로. k: off(내던져져 다친다) slide(미끄러져 내린다)
function unload(world, run, k) { for (const x of run.mem) if (x.p && onTop(x.p)) toss(world, run, x.p, k); }
function toss(world, run, p, k) {
  const t = run.tt, [lx, lz] = toLocal(t, p.x, p.z), a = Math.hypot(lx, lz) < 1 ? Math.random() * PI2 : Math.atan2(lx, lz), far = k === 'off' ? 6 : 4;
  let x, z;
  for (let i = 0; i < 12; i++) { const b = a + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.25; [x, z] = toWorld(t, Math.sin(b) * (TITAN.a + far), Math.cos(b) * (TITAN.b + far)); if (dunWalk(run.dun, run.open, x, z, 0.6) && titanWalk(t, false, x, z, 0.6)) break; }
  const dur = k === 'off' ? 1.05 : 1.2;
  shiftAll(world, run, p, x, z, Math.atan2(x - t.x, z - t.z), false, dur, k);
  if (k === 'off') world.schedule(world.now + sec(dur), () => { if (p.run === run && !p.dead) damagePlayer(world, 0, p, Math.max(1, Math.round(p.stats.mhp * TITAN.offPct))); });
}
export function handleGrip(world, p, msg) {
  if (!p.run?.tt || !onTop(p) || p.dead || p.pullUntil > world.now) return;
  const on = !!msg.on;
  if (on === !!p.grip) return;
  p.grip = on; p.mv = 0;
  world.sendNear(p, { t: 'grip', id: p.id, on: on ? 1 : 0 });
}
function quake(world, run, now) {
  const t = run.tt, S = TITAN.shake, s = t.shake;
  if (!s) {
    if (now < t.shakeAt || t.loose && now < t.shakeAt + 3000) return;
    t.shake = { at: now + sec(S.warn), end: now + sec(S.warn + S.dur), n: 0 };
    tell(world, run, 'shake', { in: S.warn, dur: S.dur });
    return;
  }
  if (s.n < 2 && now >= s.at + s.n * sec(S.dur) * 0.62) {
    if (!s.n) for (const m of run.mons) if (m.guardOf) { const d = stunMonster(world, m, S.dur); if (d) world.setSt(m, m.st | ST_STUN); }
    s.n++;
    for (const p of riders(run)) if (!p.grip && !(isInvulnerable(p, now) && s.n === 1)) toss(world, run, p, 'off');
  }
  if (now >= s.end) { t.shake = null; t.shakeAt = now + sec(S.every[t.out]); tell(world, run, 'calm'); }
}

// ---------------------------------------------------------------- 틱
export function tick(world, run, st, now) {
  const t = run.tt, dt = Math.min(0.2, (now - (t.last || now)) / 1000); t.last = now;
  if (t.st === 'wake') { if (now >= t.until) ground(world, run); return; }
  if (t.st === 'ground') return act(world, run, now, dt, false);
  if (t.st === 'fall') { if (now >= t.until) land(world, run); return; }
  if (t.st === 'howl') { if (now >= t.until) { if (t.out >= 3) free(world, run); else { line(world, run, `남은 쇠못은 ${3 - t.out}개입니다.`); ground(world, run); } } return; }
  if (t.st === 'free') { if (now >= t.until) finish(world, run); return; }
  if (t.st !== 'down' && t.st !== 'ride') return;
  const up = riders(run);
  if (t.nail && !(t.lifeAt > now)) { t.lifeAt = now + 300; life(world, t, t.nail.hp / t.nail.mhp); }
  if (t.waveAt && now >= t.waveAt && up.length) guards(world, run);
  else if (!t.waveAt && t.nail && t.wave < GUARD[t.out].length && ![...run.mons].some((m) => m.guardOf)) t.waveAt = now + 9000;
  if (t.st === 'down') {
    if (t.riseAt && now >= t.riseAt) { // 등에 태운 채 일어선다
      t.st = 'ride'; t.low = false; t.until = now + sec(TITAN.rideSec); t.shakeAt = now + sec(TITAN.shake.first); t.lonely = 0;
      show(world, run); tell(world, run, 'rise', { dur: 2.6 }); push(world, run, false); told(world, run);
      line(world, run, '거북이 몸을 일으킵니다! 떨어지지 않게 조심하세요!');
    } else if (!t.riseAt && now >= t.until) { line(world, run, '거북이 다시 일어섰습니다.'); tell(world, run, 'rise', { dur: 2.6 }); ground(world, run, 0.6); push(world, run, false); }
    return;
  }
  quake(world, run, now);
  act(world, run, now, dt, true);      // 땅에 남은 이들은 발과 바위로 쫓는다
  if (up.length) t.lonely = 0; else if (!t.lonely) t.lonely = now; else if (now - t.lonely > 15000 && !t.shake) { line(world, run, '거북이 숨을 고르고 다시 덤벼듭니다.'); ground(world, run, 0.6); return; }
  if (now >= t.until && !t.shake) {
    line(world, run, '거북이 온몸을 뒤흔들어 모두 털어 냅니다!');
    tell(world, run, 'buck', { dur: 1.4 });
    t.st = 'howl'; t.until = now + 3000; world.schedule(now + 700, () => { if (world.runs.has(run.id)) { unload(world, run, 'off'); clearTop(world, run); } });
  }
}
function free(world, run) {
  const t = run.tt;
  t.st = 'free'; t.low = true; t.until = world.now + sec(TITAN.freeSec); t.mask = 0;
  unload(world, run, 'slide');
  for (const m of [...run.mons]) removeMonster(world, m);
  for (const e of t.chains) drop(world, run, e); t.chains = [];
  show(world, run); push(world, run, false); tell(world, run, 'free', { dur: TITAN.freeSec });
  goal(world, run, { txt: '섬거북이 풀려났습니다' });
}
function finish(world, run) {
  const t = run.tt, m = t.m;
  t.st = 'won';
  run.prize = [toWorld(t, 8.5, 25), toWorld(t, -8.5, 25)];
  for (const { p } of alive(run)) m.dmgBy.set(p.id, m.def.hp);
  const first = alive(run)[0]?.p || run.mem.find((x) => x.p)?.p;
  if (first) rewardKill(world, m, first);
  win(world, run);
}

// 확인용(/room): 다음 차례로 건너뛴다
export function skip(world, run, p) {
  const t = run.tt;
  if (t.st === 'sleep') return;
  if (t.st === 'ground') for (const l of [...t.legs].slice(0, TITAN.need)) { if (!l.dead && t.st === 'ground') killMonster(world, l, p); }
  else if (t.st === 'down') climb(world, run, p, 0);
  else if (t.st === 'ride' && t.nail) { t.nail.hp = 0; killMonster(world, t.nail, p); } else if (t.loose) pull(world, run, p); else t.until = 0;
}

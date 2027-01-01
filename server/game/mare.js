// 악몽 단계의 우두머리: 무엇이 언제 어디를 치는지는 shared/mare.js 가 셈하고, 여기서는 때를 골라 시작하고 맞은 사람을 가려낸다.
//   m.mare = { keys 쓰는 공격, i 다음 차례, next 다음 때, on: [지나가고 있는 공격], hold 그동안 서서 힘을 모은다, orbs, busy() 지금은 다른 일을 하는 중인가, at() 싸움터의 한가운데 }
import { MARE, mareMul, MOVES, MOVES_OF, MARE_FIELD, mareMin, fieldIron, moveSec, struck } from '../../shared/mare.js';
import { MONSTERS, scaleDef, wildDef, edgeOf, richer } from '../../shared/monsters.js';
import { DUNGEON, roomPos } from '../../shared/dungeons.js';
import { createMonster, hazard, monsterHit, monsterOk, removeMonster, setMv, spotNear } from './monsters.js';
import { addPoise } from './effects.js';
import { damagePlayer, chill } from './combat.js';
import { darken } from './miri.js';
import { gridOf } from './aoi.js';
import { createPawn, removePawn } from './pawns.js';
import { giveItems } from './rewards.js';
import { countDeed } from './deeds.js';
import { rollDunDay } from './dungeon.js';
import { r2 } from './util.js';

const r3 = (v) => Math.round(v * 1000) / 1000;
const PI2 = Math.PI * 2, sec = (s) => s * 1000, rnd = (a, b) => a + Math.random() * (b - a);

export function startMare(world, m, o = {}) {
  const keys = o.keys || MOVES_OF[m.type]; if (!keys) return;
  m.mare = { keys, i: Math.floor(Math.random() * keys.length), next: world.now + sec(o.first || MARE.first), on: [], hold: 0, orbs: new Set(), pace: o.pace || 1, busy: null, at: null, n: 0 };
}
// 지나가던 공격을 거둔다(쓰러졌거나, 싸움이 다른 대목으로 넘어갔거나)
export function mareEnd(world, m) {
  const s = m.mare; if (!s) return;
  if (s.on.length || s.orbs.size) world.sendNear(m, { t: 'mare', s: 'stop', id: m.id });
  s.hold = 0;
  s.on.length = 0;
  for (const e of [...s.orbs]) removeMonster(world, e);
  s.orbs.clear();
}

// 싸움을 놓고 제자리로 돌아갔다
export function mareCalm(world, m) { mareEnd(world, m); m.mare.next = world.now + sec(MARE.first); }
// 악몽의 공격이 지나가는 중인가(던전 우두머리가 저만의 짓을 시작하기 전에 묻는다)
export const mareOn = (m, now) => !!m.mare && (now < m.mare.hold || m.mare.on.length > 0);

// 이 공격이 미치는 사람들
function* near(world, m, x, z, R) {
  const g = gridOf(world, m);
  if (m.run) { for (const q of m.run.mem) if (q.p && !q.p.dead && q.p.grid === g) yield q.p; return; }
  const out = []; for (const p of world.players.values()) if (!p.dead && !p.away && (p.grid || null) === (m.grid || null) && Math.hypot(p.x - x, p.z - z) < R + 8) out.push(p);
  yield* out;
}
const ok = (world, m, x, z) => monsterOk({ ...m.def, radius: 1 }, x, z, m.run);

// 매 틱 맨 먼저: 지나가고 있는 공격. 우두머리가 쓰러져 있거나 비틀거려도 이미 시작한 것은 멈추지 않는다
export function mareRun(world, m, now, dt) {
  const s = m.mare;
  if (s.on.length) {
    for (const a of s.on) {
      const M = MOVES[a.k], t0 = (a.last - a.at) / 1000 - MARE.lag, t1 = (now - a.at) / 1000 - MARE.lag;
      a.last = now;
      if (M.kind === 'bomb') bomb(world, m, a, M, t1 + MARE.lag); else if (M.kind === 'pool') pour(world, m, a, M, t1 + MARE.lag);
      else if (M.fake && !a.shown && t1 + MARE.lag >= M.gone) { a.shown = true; a.pts.forEach((p, i) => { p[2] = i >= M.n - M.fake ? 1 : 0; }); world.sendNear(m, { t: 'mare', s: 'gone', id: m.id, k: a.k, i: a.pts.map((p, i) => (p[2] ? i : -1)).filter((i) => i >= 0).map((i) => a.order.indexOf(i)) }); }
      if (t1 > 0) for (const p of near(world, m, a.x, a.z, M.R || 24)) hitBy(world, m, a, M, p, t0, t1, now);
      if (t1 > moveSec(M)) a.done = true;
    }
    s.on = s.on.filter((a) => !a.done);
  }
  if (s.orbs.size) roll(world, m, now, dt);
}
function hitBy(world, m, a, M, p, t0, t1, now) {
  const was = a.pos.get(p.id) || [p.x, p.z], i = struck(a, was[0], was[1], t0, p.x, p.z, t1);
  a.pos.set(p.id, [p.x, p.z]);
  if (i < 0 || now < p.graceUntil) return;
  const key = p.id + ':' + i, again = M.kind === 'sweep' ? 900 : M.kind === 'pool' ? 500 : 1e9;
  if (now < (a.hit.get(key) || 0)) return;
  a.hit.set(key, now + again);
  if (M.cut) damagePlayer(world, m.id, p, Math.max(1, Math.round(p.stats.mhp * M.cut)));      // 구르기로는 피할 수 없다
  else monsterHit(world, m, p, M);
  if (M.cut && !p.dead) { if (M.cold) chill(world, p, M.cold); if (M.dark) darken(world, p, M.dark); }
}

// 기회를 보아 새 공격을 시작한다. 서서 힘을 모으는 동안이면 true
export function mareTick(world, m, now) {
  const s = m.mare;
  if (now < s.hold) { if (m.state !== 'windup') { setMv(world, m, 0); return true; } return false; }
  if (now < s.next || m.state !== 'chase' || now < m.brokenUntil || s.busy?.()) return false;
  const list = [...near(world, m, m.x, m.z, 18)]; if (!list.length) { s.next = now + 2000; return false; }
  cast(world, m, s.keys[s.i++ % s.keys.length], now, list);
  const low = m.hp < m.mhp * MARE.low, twin = low && s.keys.length > 1 && !s.twin;
  s.twin = twin;
  s.next = now + sec(twin ? Math.max(MARE.twin, MOVES[s.on.at(-1)?.k]?.kind === 'sweep' ? 4 : 0) : rnd(...MARE.every) * s.pace * (low ? MARE.fast : 1));
  return now < s.hold;
}

export function cast(world, m, k, now = world.now, list = [...near(world, m, m.x, m.z, 18)]) {
  const s = m.mare, M = MOVES[k], room = m.run?.dun ? roomPos(m.run.dun, m.run.room) : null, arena = s.at?.() || (room && ['wall', 'safe', 'pool'].includes(M.kind) ? room : null) || [m.x, m.z];
  const a = { k, x: r2(arena[0]), z: r2(arena[1]), at: now, last: now, a: [], pts: null, pos: new Map(), hit: new Map() };
  const t = list[Math.floor(Math.random() * list.length)], face = t ? Math.atan2(t.x - a.x, t.z - a.z) : m.r;
  s.n++;
  if (M.hold) { s.hold = now + sec(M.hold); m.cur = null; m.forced = -1; m.gcd = Math.max(m.gcd, s.hold + 400); setMv(world, m, 0); }
  if (M.kind === 'rings') { let g = face + rnd(-0.9, 0.9); for (let i = 0; i < M.n; i++) { a.a.push(r3(g)); g += (Math.random() < 0.5 ? -1 : 1) * rnd(0.5, 1.15); } }
  else if (M.kind === 'wall') {
    a.a.push(r3(Math.round(rnd(0, 8)) * (Math.PI / 4)));
    let o = rnd(-6, 6); for (let i = 0; i < M.n; i++) { a.a.push(r2(o)); o += (o > 4 ? -1 : o < -4 ? 1 : Math.random() < 0.5 ? -1 : 1) * rnd(4, 7); o = Math.max(-9, Math.min(9, o)); }
  } else if (M.kind === 'sweep') { const step = PI2 / M.n; a.a.push(r3(face + step / 2), Math.random() < 0.5 ? 1 : -1); }
  else if (M.kind === 'safe') {
    a.pts = []; let g = Math.random() * PI2;
    for (let i = 0; i < M.n; i++) {
      let x = a.x, z = a.z;
      for (let j = 0; j < 12; j++) { const q = g + rnd(-0.4, 0.4), d = rnd(M.near, M.far); x = a.x + Math.sin(q) * d; z = a.z + Math.cos(q) * d; if (ok(world, m, x, z)) break; }
      a.pts.push([r2(x), r2(z), 0]); g += PI2 / M.n;
    }
    a.order = a.pts.map((_, i) => i).sort(() => Math.random() - 0.5);      // 화면에는 뒤섞어 보낸다(어느 것이 거짓인지 미리 알 수 없게)
  } else if (M.kind === 'orbs') return orbs(world, m, M, k, now);
  else if (M.kind === 'chase') { say(world, m, a, { sec: M.n * M.gap }); return chase(world, m, M); }
  else if (M.kind === 'bomb') { a.who = list.map((p) => p.id); }
  else if (M.kind === 'pool') a.pts = [];
  s.on.push(a);
  say(world, m, a, { pts: a.order ? a.order.map((i) => a.pts[i].slice(0, 2)) : undefined, a: a.a.length ? a.a : undefined, who: a.who });
}
const say = (world, m, a, o) => world.sendNear(m, { t: 'mare', s: 'go', id: m.id, k: a.k, x: a.x, z: a.z, at: Math.round(a.at), ...o });

// 싸우는 사람들의 발밑을 돌아가며 친다
function chase(world, m, M) {
  const hit = new Map(), n0 = m.mare.n;
  for (let i = 0; i < M.n; i++) world.schedule(world.now + sec(0.8 + i * M.gap), () => {
    if (m.dead || !m.mare || (m.state === 'idle' && !m.run)) return;
    const list = [...near(world, m, m.x, m.z, 18)]; if (!list.length) return;
    const p = list[(i + n0) % list.length]; hazard(world, m, M, p.x, p.z, M.rad, M.delay, hit);
  });
}
// 불씨: 붙어 있다가 T 초에 발밑에 떨어지고, fuse 초 뒤에 터진다
function bomb(world, m, a, M, t) {
  if (!a.pts && t >= M.T) {
    a.pts = a.who.map((id) => world.players.get(id)).filter((p) => p && !p.dead && !p.gone && (p.grid || null) === (m.grid || null)).map((p) => [r2(p.x), r2(p.z)]);
    world.sendNear(m, { t: 'mare', s: 'drop', id: m.id, k: a.k, pts: a.pts });
  }
  if (a.pts && !a.burst && t >= M.T + M.fuse) {
    a.burst = true;
    const n = a.pts.filter((p) => Math.hypot(m.x - p[0], m.z - p[1]) < M.rad + m.def.radius).length;
    if (n && !m.dead && world.now >= m.brokenUntil) { const p = world.players.get(a.who[0]); if (p) { addPoise(world, p, m, m.poiseMax * M.poise * Math.min(2, n) * (1 + 0.5 * Math.max(0, m.dmgBy.size - 1))); world.sendNear(m, { t: 'mare', s: 'back', id: m.id, k: a.k }); } }
  }
}
// 고이는 자리: gap 초마다 돌아가며 한 사람의 발밑에
function pour(world, m, a, M, t) {
  while (a.pts.length < M.n && t >= a.pts.length * M.gap) {
    const list = [...near(world, m, a.x, a.z, 20)], p = list.length ? list[(a.pts.length + m.mare.n) % list.length] : null;
    const at = p && a.pts.length % 3 !== 2 ? [p.x, p.z] : [a.x + rnd(-9, 9), a.z + rnd(-9, 9)];
    const q = [r2(at[0]), r2(at[1]), r2(t)]; a.pts.push(q);
    world.sendNear(m, { t: 'mare', s: 'pool', id: m.id, k: a.k, p: q });
  }
}
// 구슬: 우두머리에게 흘러간다
function orbs(world, m, M, k, now) {
  const s = m.mare, n = M.n + Math.max(0, m.dmgBy.size - 1), g = Math.random() * PI2, hp = Math.max(1, Math.round(m.mhp * M.hp));
  for (let i = 0; i < n; i++) {
    let x = m.x, z = m.z; for (let d = M.d; d > 4; d -= 1) { const q = g + (i * PI2) / n; x = m.x + Math.sin(q) * d; z = m.z + Math.cos(q) * d; if (ok(world, m, x, z)) break; }
    const e = createMonster(world, { ...MONSTERS.mare_orb, lv: m.def.lv, def: Math.round(m.def.def * 0.6), hp, scaled: 1 }, x, z, { run: m.run, by: m.id });
    e.form = ['fox', 'iron', 'snow'].indexOf(M.skin) + 1; e.awake = true; e.state = 'recover'; e.until = 1e15; e.orb = k; e.onDown = () => { s.orbs.delete(e); };
    s.orbs.add(e);
  }
  say(world, m, { k, x: r2(m.x), z: r2(m.z), at: now }, { n });
}
function roll(world, m, now, dt) {
  const s = m.mare;
  for (const e of s.orbs) {
    if (e.dead) { s.orbs.delete(e); continue; }
    const M = MOVES[e.orb], dx = m.x - e.x, dz = m.z - e.z, d = Math.hypot(dx, dz), v = M.v * dt * (now < e.stunUntil ? 0 : now < e.slowUntil ? 1 - e.slowPct : 1);
    if (d <= m.def.radius + 0.9) {
      s.orbs.delete(e);
      m.hp = Math.min(m.mhp, m.hp + m.mhp * M.heal); m.atkMul += M.atk; world.sendHp(m);
      world.sendNear(m, { t: 'mare', s: 'eat', id: m.id, k: e.orb, o: e.id }); removeMonster(world, e);
    } else if (v > 0) { e.r = Math.atan2(dx, dz); e.mv = 1; world.moveEnt(e, e.x + (dx / d) * v, e.z + (dz / d) * v); }
  }
}

// ---------------------------------------------------------------- 들판의 검은 꽃
export function bloom(world, m) {
  const lv = MARE_FIELD[m.type]; if (!lv || m.mare || !m.slot || world.mareUp?.has(m.type)) return;
  const x = m.x, z = m.z;
  world.schedule(world.now + 2600, () => {
    const e = createPawn(world, { kind: 'o', type: 'bloom', name: `악몽의 ${m.def.name}`, x, z, hold: 1.4, rad: 1, can: (p) => (p.lv < mareMin(lv) ? `레벨 ${mareMin(lv)}부터 악몽을 부를 수 있습니다.` : ''), use: (p) => { if (e.gone) return; wither(world, e); raise(world, m.type, x, z, p); } });
    world.sendAt(gridOf(world, e), x, z, { t: 'mare', s: 'bloom', x: r2(x), z: r2(z), m: m.type, lv, sec: MARE.bloomSec });
    world.schedule(world.now + sec(MARE.bloomSec), () => { if (!e.gone) wither(world, e); });
  });
}
function wither(world, e) { world.sendNear(e, { t: 'leave', ids: [e.id] }); removePawn(world, e); }
export function raise(world, id, x, z, p) {
  const lv = MARE_FIELD[id], n = [...world.players.values()].filter((q) => !q.dead && !q.run && Math.hypot(q.x - x, q.z - z) < 40 && q.lv >= mareMin(lv)).length || 1, mates = p?.band?.length || 0;
  const mul = mareMul(id, lv, wildDef(MONSTERS[id]).hp), def = { ...richer(scaleDef(MONSTERS[id], lv, { hp: mul.hp * (1 + DUNGEON.hpPerPlayer * (n - 1) + DUNGEON.hpPerMate * mates), atk: mul.atk * MARE.wild }), edgeOf(lv)), tag: '악몽의', leash: 45, aggro: 30 };
  const [mx, mz] = spotNear(def, x, z, 1), m = createMonster(world, def, mx, mz, {});
  m.awake = true; m.temp = world.now + sec(420); m.nextScan = world.now + 1800;
  (world.mareUp ||= new Set()).add(id);
  startMare(world, m, { first: 7 });
  world.sendAt(gridOf(world, m), mx, mz, { t: 'mare', s: 'rise', id: m.id, m: id, x: r2(mx), z: r2(mz), by: p?.name });
  return m;
}
// 들판의 악몽이 사라졌다(쓰러졌거나 물러갔거나)
export const mareGone = (world, m) => { if (!m.run && m.mare) world.mareUp?.delete(m.type); };
// 들판의 악몽을 꺾은 이들에게
export function mareWin(world, m, list) {
  for (const p of list) {
    rollDunDay(p, world.now);
    const k = 'b_' + m.type, first = !p.dun.got[k], n = fieldIron(first);
    p.dun.got[k] = 1; p.dun.n[k] = (p.dun.n[k] || 0) + 1;
    if (n) { const got = giveItems(world, p, [{ id: 'star_iron', n }], '악몽을 이긴 상'); world.send(p, { t: 'loot', items: got, gold: 0, xp: 0 }); world.sendInv(p); }
    world.send(p, { t: 'dun', s: 'rec', dun: p.dun });
    countDeed(world, p, 'mare', 1);
  }
}

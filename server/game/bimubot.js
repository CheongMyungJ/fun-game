// 본뜬 상대: 사람의 몸을 그대로 가진 채 서버가 움직인다. 기술도 구르기도 사람과 같은 길(handleCast·handleDodge)로 내므로 규칙이 똑같다
//   p.bot = { r 솜씨 점수, s 솜씨 0~1, h 버릇, … }.  솜씨는 알아채는 빠르기·구르는 몫·겨누는 정확함·쉬는 틈을 정하고, 버릇은 거리·즐겨 쓰는 기술·아끼는 정도를 정한다
import { newCharacterData, createPlayer } from './player.js';
import { handleCast, handleDodge } from './combat.js';
import { ringAction } from './bimu.js';
import { godsFull } from './godarts.js';
import { gridOf } from './aoi.js';
import { CLASSES, kitOf } from '../../shared/classes.js';
import { inShape } from '../../shared/geom.js';
import { RING, ringDist } from '../../shared/ring.js';
import { RUN_SPEED, COLD_SPEED, DODGE, COMBAT } from '../../shared/constants.js';
import { ST_STEALTH } from '../../shared/protocol.js';
import { clamp, normAngle } from './util.js';

const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const gauss = () => Math.random() + Math.random() + Math.random() - 1.5;
// 솜씨: 처음 점수(1000) 위로는 천천히 늘고, 아래로는 빨리 무뎌진다. 갓 시작한 사람이 이길 만한 상대가 있어야 하기 때문이다
export const skillOf = (r) => (r >= 1000 ? Math.min(1, (r - 800) / 850) : Math.max(-0.8, 0.235 - (1000 - r) * 0.0055));

// src: { n, c, lv, lk, t 비결, two, r, h, s? 솜씨를 따로 정할 때 }
export function makeBot(world, src) {
  const id = world.nextId++, now = world.now;
  const p = createPlayer(id, null, { id: -id, account_id: -id, rev: 0, name: src.n, class_id: src.c, level: src.lv, data: JSON.stringify(newCharacterData(src.c)) }, { role: 'user', muted_until: 0 }, now);
  const t = src.t || {}, s = src.s ?? skillOf(src.r);
  p.noSave = true; p.look = src.lk; p.title = '';
  p.sk = { r: Object.fromEntries(Object.keys(t).map((k) => [k, 3])), t: { ...t }, p: {} };
  p.awk = { on: src.two ? 1 : 0 };
  p.bot = {
    r: src.r, s, h: src.h, react: lerp(0.5, 0.17, s), dodge: clamp(lerp(0.1, 0.74, s) * (0.5 + src.h.dodge), 0.03, 0.9), aim: lerp(0.24, 0.02, s), pause: lerp(0.85, 0.05, s) * (0.45 + 1.1 * src.h.rest),
    side: Math.random() < 0.5 ? -1 : 1, sideAt: 0, thinkAt: 0, restUntil: 0, busyUntil: 0, dash: null, roll: null, combo: 0, comboAt: 0, seen: null, fool: null, opened: false, fullAt: 0, hold: 0, v: [0, 0], was: null,
  };
  p.x = RING.x; p.z = RING.z;
  world.players.set(p.id, p);
  gridOf(world, p).add(p);
  (world.bots ||= new Set()).add(p);
  return p;
}
export function dropBot(world, p) {
  if (p.gone) return;
  p.gone = true; p.duel = null;
  world.sendNear(p, { t: 'leave', ids: [p.id] });
  for (const q of world.players.values()) q.known.delete(p.id);
  gridOf(world, p).remove(p);
  world.players.delete(p.id); world.bots.delete(p);
}
export function botRound(world, p) {
  const a = p.bot;
  a.dash = a.roll = a.seen = a.fool = a.was = null; a.busyUntil = 0; a.fullAt = 0; a.combo = 0; a.opened = false; a.v = [0, 0];
  a.restUntil = world.now + rnd(0.1, 0.5 + a.pause) * 1000;
}

const foeOf = (p) => { const d = p.duel; return d ? (d.a === p ? d.b : d.a) : null; };
// 겨누는 자리: 숨었으면 마지막으로 본 자리, 분신에 속았으면 그 자리
function eye(a, foe, now) {
  if (a.fool && now < a.fool.until) return a.fool;
  if (foe.st & ST_STEALTH) return a.seen || foe;
  return (a.seen = { x: foe.x, z: foe.z });
}

// ---------------------------------------------------------------- 상대의 기술을 보았다
export function botSees(world, p, foe, a, r, gx, gz) {
  const ai = p.bot, now = world.now;
  if (a.art?.k === 'decoy') { if (Math.random() < 0.95 - ai.s * 0.65) ai.fool = { x: foe.x, z: foe.z, until: now + rnd(900, 2600 - ai.s * 1200) }; return; }
  if (!a.hits.length) return;
  // 가장 아픈 판정이 어디에 언제 닿는지 헤아린다
  let best = null;
  const fx = foe.x + Math.sin(r) * (a.move?.dist || 0), fz = foe.z + Math.cos(r) * (a.move?.dist || 0);
  for (const h of a.hits) {
    let t = h.t, on;
    if (h.shape === 'proj') {
      const dx = p.x - foe.x, dz = p.z - foe.z, along = dx * Math.sin(r) + dz * Math.cos(r), off = Math.abs(dx * Math.cos(r) - dz * Math.sin(r));
      on = along > 0 && along < h.range + 1 && off < (h.explode || h.rad) + 0.8 + Math.max(0, (h.n || 1) - 1) * 0.6; t += Math.max(0, along) / h.speed;
    } else on = inShape(h, a.aim === 'ground' ? gx : fx, a.aim === 'ground' ? gz : fz, r, p.x, p.z, 0.9) || (a.aim === 'seek' && Math.hypot(foe.x - p.x, foe.z - p.z) < a.aimMax);
    if (on && (!best || h.mult > best.m * 1.25)) best = { t, m: h.mult, h };
  }
  if (!best) return;
  const all = a.hits.reduce((n, h) => n + h.mult, 0), big = Math.max(best.m, all * 0.55), left = best.t - ai.react - rnd(0.08);
  // 알아채기도 전에 닿는 것은 못 피한다
  if (left < 0) return;
  const chance = ai.dodge * (a.ult ? 1.35 : big > 1.4 ? 1 : big > 0.9 ? 0.4 : 0.12);
  if (Math.random() > chance) return;
  const at = now + Math.max(ai.react, best.t - rnd(0.05, 0.05 + lerp(0.3, 0.14, ai.s))) * 1000;
  // 검객은 세게 들어오는 것을 가끔 받아친다
  const pr = p.classId === 'swordsman' && !p.two && ringAction(p, 'sw_parry');
  if (pr && p.lv >= pr.lv && !a.ult && (p.cds.sw_parry || 0) <= now && p.mp >= pr.mp && Math.random() < lerp(0.12, 0.5, ai.s) + (ai.h.use.sw_parry || 0) * 2) { ai.roll = { at: at - 260, parry: true }; return; }
  const away = a.aim === 'ground' ? Math.atan2(p.x - gx, p.z - gz) : r + (Math.PI / 2) * ai.side;
  const near = CLASSES[p.classId].range < 6 && !p.two, th = Math.atan2(foe.x - p.x, foe.z - p.z);
  ai.roll = { at, r: near && best.h.shape !== 'circle' && Math.random() < 0.5 ? th + ai.side * 0.75 : away + gauss() * 0.4 };
}

// ---------------------------------------------------------------- 몸을 움직인다
function go(world, p, r, speed, dt, face = r) {
  let x = p.x + Math.sin(r) * speed * dt, z = p.z + Math.cos(r) * speed * dt;
  const d = ringDist(x, z), max = RING.r - 0.35;
  if (d > max) { x = RING.x + ((x - RING.x) / d) * max; z = RING.z + ((z - RING.z) / d) * max; }
  p.r = normAngle(face); p.mv = 1;
  world.moveEnt(p, x, z);
}
const halt = (world, p, r) => { if (!p.mv && Math.abs(normAngle(r - p.r)) < 0.05) return; p.mv = 0; p.r = normAngle(r); world.markMoved(p); };
function dodge(world, p, r) {
  const ai = p.bot, now = world.now;
  // 줄에 등을 붙이고 바깥으로 구르지 않는다
  for (const t of [0, 0.8, -0.8, 1.6, -1.6, 2.4]) { const q = r + t; if (ringDist(p.x + Math.sin(q) * 3.4, p.z + Math.cos(q) * 3.4) < RING.r - 0.5) { r = q; break; } }
  const was = p.lastDodgeAt;
  handleDodge(world, p, { r });
  if (p.lastDodgeAt === was) return false;
  ai.dash = { r, v: DODGE.dist / DODGE.dur, from: now, to: now + DODGE.dur * 1000 };
  ai.busyUntil = now + DODGE.dur * 1000 * 0.85;
  return true;
}
function cast(world, p, a, r, d, foe) {
  const ai = p.bot, now = world.now, seq = p.castSeq;
  handleCast(world, p, { k: a.id, r, d });
  if (p.castSeq === seq) { ai.restUntil = now + 120; return false; }
  p.mv = 0;
  const cancel = a.cancel ?? a.dur * 0.75;
  ai.busyUntil = now + cancel * 1000 * lerp(1.12, 0.92, ai.s);
  if (a.aim === 'seek') {
    const fr = a.front ? 1 : -1, tx = foe.x - Math.sin(r) * 1.5 * fr, tz = foe.z - Math.cos(r) * 1.5 * fr, len = Math.min(Math.hypot(tx - p.x, tz - p.z), a.aimMax);
    ai.dash = { r: Math.atan2(tx - p.x, tz - p.z), v: len / 0.13, from: now, to: now + 130, face: r };
  } else if (a.move?.dist) {
    const t0 = a.move.t0 || 0, t1 = Math.max(t0 + 0.05, a.move.t1 || a.dur);
    ai.dash = { r, v: a.move.dist / (t1 - t0), from: now + t0 * 1000, to: now + t1 * 1000, face: r };
  }
  return true;
}

// ---------------------------------------------------------------- 무엇을 할까
const worth = (a) => ({ gut: 2.4, draw: 1.8 }[a.art?.k] || 0) + a.hits.reduce((n, h) => n + h.mult * (h.n || 1) * (h.shape === 'circle' && a.hits.length > 2 ? 0.8 : 1), 0) + (a.art?.mult || 0) * ({ orbs: 5, hawk: 7, well: 4, twister: 4, bloom: 6, pin: 3, decoy: 0.7, doll: 1, pole: 5, reap: 1 }[a.art?.k] || 1) + (a.stealth ? 1.6 : 0) + (a.buff ? 0.8 : 0) + (a.art?.k === 'ward' ? 2.6 : a.art?.k === 'store' ? 2.8 : 0);
const lit = (p, a, now) => !!p.gods && now < p.gods.until && p.gods.l.includes(a.god);
function options(world, p, foe, at, d, now) {
  const ai = p.bot, kit = kitOf(p.classId, p.two), out = [], h = ai.h, stunned = foe.stunUntil > now + 150;
  const ready = (a) => a && p.lv >= a.lv && (p.cds[a.cdk || a.id] || 0) <= now && p.mp >= a.mp;
  for (const k of kit.skills) {
    const a = ringAction(p, k); if (!ready(a) || a.art?.k === 'parry') continue;
    const self = ['orbs', 'hawk', 'ward', 'store', 'bloom', 'doll', 'gut', 'reap', 'draw'].includes(a.art?.k);
    let fit = self ? (d < 11 ? 1 : 0) : a.aim === 'ground' ? (d < a.aimMax - 0.5 ? 1 : 0) : d <= a.range * 0.96 ? 1 : 0, r = null, dd;
    if (k === 'ar_back') fit = d < 7.5 ? 1.5 : 0.25;
    if (k === 'mg_blink') { fit = d < 4.5 ? 1.3 : 0; r = Math.atan2(p.x - at.x, p.z - at.z); if (ringDist(p.x + Math.sin(r) * 9, p.z + Math.cos(r) * 9) > RING.r) r = Math.atan2(RING.x - p.x, RING.z - p.z); }
    if (k === 'as_stealth') fit = p.st & ST_STEALTH ? 0 : d > 3 ? 1.1 : 0.5;
    if (k === 'as_decoy') fit = d < 5 ? 0.9 : 0;
    if (k === 'as_exec' && foe.hp < foe.stats.mhp * 0.35) fit *= 3;
    if (a.art?.k === 'trap') { fit = d < 10 ? 0.8 : 0; dd = Math.max(1, d * 0.45); }
    // 무당: 꺼진 신불부터 켜고, 다 모이면 큰 신을 부른다. 기는 상대 둘레에 있을 때만 거둔다
    if (a.god) fit *= godsFull(world, p) ? 1.8 : lit(p, a, now) ? 0.6 : 1.25;
    if (a.art?.k === 'gut') fit = d < 9 && !world.zones.some((z) => z.p === p && z.k === 'gut' && !z.mate) ? 1.3 : 0;
    if (a.art?.k === 'reap') fit = world.zones.filter((z) => z.p === p && z.k === 'pole' && Math.hypot(z.x - at.x, z.z - at.z) < 4).length * 1.1 + (d < 5 ? 0.3 : 0);
    if (a.art?.k === 'doll' && d > 6) fit = 0.4;
    if (!fit) continue;
    if (stunned && worth(a) > 1.8) fit *= 1.8;
    out.push({ a, r, d: dd, w: Math.sqrt(worth(a)) * fit * (0.4 + 2.6 * (h.use[k] || 0)) * (0.8 + 0.4 * Math.random()) });
  }
  if (p.awk.on && (p.cds.swap || 0) <= now) {
    const a = ringAction(p, kitOf(p.classId, 1).swap[p.two ? 0 : 1]), none = !out.length;
    if (a && d < a.range + 0.5) out.push({ a, w: (none ? 1.6 : 0.5) * (0.25 + h.swap * 0.16) });
  }
  const reach = kit.range * (kit.range > 6 ? 0.98 : 1) + (kit.range > 6 ? 0 : 0.25);
  if (d <= reach) { const n = kit.basic.length; if (now - ai.comboAt > 1100) ai.combo = 0; const i = (ai.combo % n) + (p.two ? 5 : 0); out.push({ a: ringAction(p, 'b' + i), basic: true, w: (kit.range > 6 ? 0.85 : 0.95) * (stunned ? 1.3 : 1) }); }
  return out;
}
function think(world, p, foe, at, d, now) {
  const ai = p.bot, kit = kitOf(p.classId, p.two), face = Math.atan2(at.x - p.x, at.z - p.z), stunned = foe.stunUntil > now + 150;
  const aimAt = (a) => {
    let r = face;
    const h = a.hits[0];      // 달리는 상대는 앞을 겨눈다
    if (h?.shape === 'proj' || a.aim === 'ground') { const t = (h?.shape === 'proj' ? d / h.speed : 0) + (h?.t || 0.3), k = lerp(0.1, 0.85, ai.s); r = Math.atan2(at.x + ai.v[0] * t * k - p.x, at.z + ai.v[1] * t * k - p.z); }
    return r + gauss() * ai.aim;
  };
  // 필살기: 버릇만큼 아끼다가, 상대가 휘청이거나 끝낼 만하면 낸다
  if (p.rage >= COMBAT.rageMax) {
    if (!ai.fullAt) { ai.fullAt = now; ai.hold = ai.h.hold * rnd(0.5, 1.2); }
    const u = ringAction(p, kit.ult);
    if (u && p.lv >= u.lv && (p.cds[u.id] || 0) <= now && d <= u.range * 0.92 && (stunned || foe.hp < foe.stats.mhp * 0.32 || now - ai.fullAt > ai.hold * 1000) && now - (foe.lastDodgeAt || 0) > 350) { ai.fullAt = 0; return cast(world, p, u, aimAt(u), d, foe); }
  } else ai.fullAt = 0;
  const list = options(world, p, foe, at, d, now); if (!list.length) return false;
  let o = null;
  if (!ai.opened && ai.h.op) o = list.find((x) => x.a.id === ai.h.op) || null;
  if (!o) {
    // 솜씨가 좋을수록 가장 알맞은 것을 고른다
    if (Math.random() < 0.25 + ai.s * 0.6) o = list.reduce((a, b) => (b.w > a.w ? b : a));
    else { let t = rnd(list.reduce((n, x) => n + x.w, 0)); o = list.find((x) => (t -= x.w) <= 0) || list[0]; }
  }
  if (!cast(world, p, o.a, o.r ?? aimAt(o.a), o.d ?? d + gauss() * ai.aim * 6, foe)) return false;
  ai.opened = true;
  if (o.basic) { ai.combo++; ai.comboAt = now; if (ai.combo % kit.basic.length === 0) ai.restUntil = ai.busyUntil + ai.pause * rnd(300, 1000); else ai.restUntil = ai.busyUntil + ai.pause * rnd(0, 180); }
  else ai.restUntil = ai.busyUntil + ai.pause * rnd(200, 900);
  return true;
}

function walk(world, p, foe, at, d, now, dt) {
  const ai = p.bot, kit = kitOf(p.classId, p.two), far = kit.range > 6, th = Math.atan2(at.x - p.x, at.z - p.z), speed = RUN_SPEED * (p.coldUntil > now ? COLD_SPEED : 1);
  // 바닥에 깔린 것에서 비켜난다
  for (const z of world.zones) if (z.p === foe && z.grid === p.grid && z.k !== 'ward' && z.k !== 'bloom' && ai.s > 0.25) { const q = Math.hypot(p.x - z.x, p.z - z.z); if (q < (z.art.boom || z.art.rad) + 0.6 && (z.k !== 'trap' || ai.s > 0.55)) return go(world, p, Math.atan2(p.x - z.x, p.z - z.z) + ai.side * 0.4, speed, dt); }
  if (now > ai.sideAt) { ai.sideAt = now + rnd(700, 2200); if (Math.random() < 0.6) ai.side = -ai.side; }
  const like = ai.h.gap || (far ? Math.min(8.5, kit.range * 0.7) : 2.6), rest = now < ai.restUntil;
  const want = far ? clamp(like, 4.5, kit.range * 0.92) : rest ? clamp(like + 1.2, 2.4, 5.5) : Math.min(clamp(like, 1.5, 6), kit.range * 0.8);
  const e = d - want, slack = far ? 1.4 : 0.35;
  let turn;
  if (e > slack) turn = far ? 0.35 : e > 3 ? 0.12 : 0.05; else if (e < -slack) turn = Math.PI - 0.55; else if (Math.random() < 0.002 + ai.h.rest * 0.004) return halt(world, p, th); else turn = Math.PI / 2;
  let r = th + turn * ai.side;
  // 줄이 가까우면 안쪽으로 돈다
  const edge = ringDist(p.x + Math.sin(r) * 1.8, p.z + Math.cos(r) * 1.8);
  if (edge > RING.r - 0.8) { const inn = Math.atan2(RING.x - p.x, RING.z - p.z), k = normAngle(inn - r); r += clamp(k, -1.5, 1.5) * 0.8; if (Math.abs(k) > 2.4) ai.side = -ai.side; }
  go(world, p, r, speed * (turn > 1 && turn < 2 ? 0.86 : 1), dt);
}

// ---------------------------------------------------------------- 매 틱
export function updateBots(world, now, dt) {
  for (const p of world.bots) {
    const ai = p.bot, foe = foeOf(p); if (p.gone || !foe || foe.gone) continue;
    const face = Math.atan2(foe.x - p.x, foe.z - p.z);
    if (now < p.duel.at) { halt(world, p, face); ai.dash = null; continue; }
    // 상대가 달리는 빠르기를 눈으로 좇는다
    if (ai.was && dt > 0) { const k = Math.min(1, dt * 6), vx = (foe.x - ai.was[0]) / dt, vz = (foe.z - ai.was[1]) / dt, m = Math.hypot(vx, vz) > 14 ? 0 : 1; ai.v = [ai.v[0] + (vx * m - ai.v[0]) * k, ai.v[1] + (vz * m - ai.v[1]) * k]; }
    ai.was = [foe.x, foe.z];
    if (p.stunUntil > now || p.pullUntil > now) { ai.dash = null; ai.busyUntil = Math.max(ai.busyUntil, now + ai.react * 300); if (p.mv) halt(world, p, p.r); continue; }
    if (ai.roll && now >= ai.roll.at) {
      const q = ai.roll; ai.roll = null;
      if (now - q.at < 400) { if (q.parry) { if (now >= p.actReadyAt) cast(world, p, ringAction(p, 'sw_parry'), face, 0, foe); } else if (!(ai.dash && now < p.iframeUntil)) dodge(world, p, q.r); }
    }
    if (ai.dash) {
      const D = ai.dash;
      if (now >= D.to) ai.dash = null;
      else if (now >= D.from - 1) { go(world, p, D.r, D.v, Math.min(dt, (D.to - now) / 1000 + 0.02), D.face ?? D.r); p.mv = D.face === undefined ? 1 : 0; continue; }
    }
    if (now < ai.busyUntil) { if (p.mv) halt(world, p, p.r); continue; }
    const at = eye(ai, foe, now), d = Math.hypot(at.x - p.x, at.z - p.z);
    if (now >= ai.thinkAt && now >= ai.restUntil && now >= p.actReadyAt) {
      ai.thinkAt = now + rnd(50, 90 + (1 - ai.s) * 140);
      if (think(world, p, foe, at, d, now)) continue;
    }
    // 까닭 없이 구르는 버릇
    if (Math.random() < (Math.max(0, ai.h.roll - 6) / 60) * dt * 0.55 && p.sta > 62 && dodge(world, p, face + ai.side * rnd(0.6, 1.5))) continue;
    walk(world, p, foe, at, d, now, dt);
  }
}

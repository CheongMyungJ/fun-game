// 동료: 주인을 따라다니며 함께 싸우는 사람. 자료와 말은 shared/mates.js
//   p.mates 저장되는 것, p.band 지금 곁에 나와 있는 동료들(pawns.js 의 'e' 이면서 mate 가 있다)
//   동료가 준 피해와 잡은 몬스터는 모두 주인의 것으로 친다. 가만히 있는 몬스터는 건드리지 않는다
import { MATES, MATE_IDS, MATE, ARTS, BOND, BOND_AT, BOND_MAX, GIFT, GIFT_ITEMS, bondRank, giftValue, mateKit, mateSeats } from '../../shared/mates.js';
import { AFTER, cleanTale, taleEnd, wornLook, lookHas } from '../../shared/matestory.js';
import { CLASSES } from '../../shared/classes.js';
import { ITEMS } from '../../shared/items.js';
import { buildAction } from '../../shared/growth.js';
import { calcDamage, hurtDamage, CRIT_MULT } from '../../shared/formulas.js';
import { RUN_SPEED, DODGE, COMBAT } from '../../shared/constants.js';
import { walkable, inTown } from '../../shared/world.js';
import { VIL, vilWalk } from '../../shared/gvil.js';
import { vilSeats } from './gvil.js';
import { insideSolid } from '../../shared/collision.js';
import { inShape } from '../../shared/geom.js';
import { dunWalk } from '../../shared/dungeons.js';
import { titanWalk, titanSteer } from '../../shared/titan.js';
import { weatherAt } from '../../shared/weather.js';
import { josa } from '../../shared/josa.js';
import { dayKey } from '../../shared/daily.js';
import { ST_STUN, ST_COMBAT, ST_STEALTH } from '../../shared/protocol.js';
import { createPawn, removePawn } from './pawns.js';
import { monstersNear, addPoise, gapWith } from './effects.js';
import { engage, killMonster, stunMonster, knockback, cutAttack, checkPhase } from './monsters.js';
import { spawnProjectiles } from './combat.js';
import { capHurt, thick, sunlit } from './miri.js';
import { eventHit } from './events.js';
import { recalc } from './player.js';
import { countItem, removeItem } from './inventory.js';
import { rideSpeed } from './horse.js';
import { gridOf, onTop } from './aoi.js';
import { addZone } from './arts.js';
import { jineHurt } from './jine.js';
import { duoOpen } from './duo.js';
import { petKill } from './pets.js';
import { r2, clamp, normAngle } from './util.js';

const FAR = 32;                 // 이보다 멀어지면 곁으로 옮겨 온다
export const CRUMB = 1.3;
const CRUMBS = 26; // 주인이 지나온 자리. 막힌 곳에서는 이 길을 따라온다
const LEAD = 0.5;               // 달리는 주인을 몇 초 앞서 내다보나
const SIGHT = 17;               // 주인 둘레 이만큼 안의 싸움에 낀다
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const GUEST = Object.freeze({ xp: 0, day: '', n: 0 }), ownOf = (p, id) => p.mates.own[id] || GUEST;      // 천 마디 지네와 싸울 때는 아직 모르는 동료도 와서 거든다

// ---------------------------------------------------------------- 저장 자료
export function sanitizeMates(raw) {
  const out = { own: {}, on: [] };
  if (!raw || typeof raw !== 'object') return out;
  for (const id of MATE_IDS) {
    const m = raw.own?.[id];
    if (m && typeof m === 'object') out.own[id] = { xp: clamp(Number(m.xp) || 0, 0, BOND_AT[BOND_MAX - 1]), day: typeof m.day === 'string' ? m.day.slice(0, 10) : '', n: clamp(m.n | 0, 0, GIFT.perDay), ...(cleanTale(m.tale) ? { tale: cleanTale(m.tale) } : null), ...([1, 2, 3].includes(m.w) ? { w: m.w } : null) };
  }
  if (Array.isArray(raw.on)) for (const id of raw.on) if (typeof id === 'string' && Object.hasOwn(out.own, id) && !out.on.includes(id) && out.on.length < MATE.max) out.on.push(id);
  return out;
}
export const matesOut = (p) => ({ own: Object.fromEntries(Object.entries(p.mates.own).map(([id, m]) => [id, { ...m, xp: Math.round(m.xp * 10) / 10 }])), on: p.mates.on });
const send = (world, p) => world.send(p, { t: 'mates', ms: matesOut(p) });

// 곁에 있는 동료가 주인에게 주는 힘(player.js 의 recalc)
export const mateMods = (p) => (p.band || []).filter((e) => e.rank >= 2).map((e) => MATES[e.mate].aura);

// ---------------------------------------------------------------- 말
export function speak(world, e, key, force = false) {
  const p = e.p, end = key === 'idle' || key === 'town' ? taleEnd(ownOf(p, e.mate)) : '';
  // 이야기를 마친 동료는 그 뒤의 이야기를 더 자주 한다
  const lines = end && Math.random() < 0.6 ? AFTER[e.mate][end] : MATES[e.mate].say[key];
  if (!lines || p.gone || (!force && world.now < p.mateSayAt)) return;
  p.mateSayAt = world.now + 7000;
  const s = { t: 'mateSay', id: e.id, m: e.mate, txt: pick(lines) };
  if (p.run) { for (const x of p.run.mem) if (x.p) world.send(x.p, s); } else world.send(p, s);
}
const anyone = (p) => pick(p.band.filter((e) => !e.dead));
const speakOne = (world, p, key, force) => { const e = p.band?.length && anyone(p); if (e) speak(world, e, key, force); };

// ---------------------------------------------------------------- 얻고, 고르고, 음식 나누기
export function joinMate(world, p, id) {
  if (p.mates.own[id]) return;
  p.mates.own[id] = { xp: 0, day: '', n: 0 };
  if (p.mates.on.length < MATE.max) p.mates.on.push(id);
  send(world, p);
  world.send(p, { t: 'mateNew', m: id });
  world.sys(p, `${josa(MATES[id].name, '이')} 동료가 되었습니다!`, 'good');
  syncBand(world, p);
  const e = p.band.find((x) => x.mate === id);
  if (e) world.schedule(world.now + 1500, () => { if (!e.gone) speak(world, e, 'join', true); });
}

// slot: 0 길동무(어디서나), 1 던전 동무, -1 쉬게 하기
export function handleMateGo(world, p, msg) {
  const { id } = msg, on = p.mates.on;
  if (typeof id !== 'string' || !Object.hasOwn(p.mates.own, id) || ![0, 1, -1].includes(msg.slot)) return;
  if (p.home.jobs[id] && msg.slot >= 0) return world.sys(p, `${josa(MATES[id].name, '은')} 일하러 나가 있습니다.`, 'warn');
  const was = on.indexOf(id);
  if (was >= 0) on.splice(was, 1);
  if (msg.slot === 0) on.unshift(id);
  else if (msg.slot === 1) { if (on.length) on.splice(1, 0, id); else on.push(id); }
  on.length = Math.min(on.length, MATE.max);
  send(world, p);
  syncBand(world, p);
}

// 일하러 나갈 동료를 길동무에서 뺀다
export function leaveTeam(world, p, id) {
  const was = p.mates.on.indexOf(id);
  if (was < 0) return;
  p.mates.on.splice(was, 1);
  send(world, p);
  syncBand(world, p);
}
// 집안일을 도와도 정이 든다
export function bondHome(world, p, id, v) { bond(world, p, id, v); send(world, p); }

export function handleMateGift(world, p, msg) {
  const { id, item } = msg, m = typeof id === 'string' && Object.hasOwn(p.mates.own, id) ? p.mates.own[id] : null;
  if (!m || !GIFT_ITEMS.includes(item)) return;
  const day = dayKey(world.now);
  if (m.day !== day) { m.day = day; m.n = 0; }
  if (m.n >= GIFT.perDay) return world.sys(p, `${josa(MATES[id].name, '은')} 배가 부릅니다. 내일 다시 나눠 먹으세요.`, 'warn');
  if (countItem(p.inv, item) < 1) return world.sys(p, `${josa(ITEMS[item].name, '이')} 없습니다.`, 'warn');
  removeItem(p.inv, item, 1);
  world.sendInv(p);
  m.n++;
  const v = giftValue(id, item), like = v === GIFT.like;
  world.send(p, { t: 'mateGift', m: id, v, like: like ? 1 : 0, txt: pick(MATES[id].say[like ? 'like' : 'gift']) });
  bond(world, p, id, v);
  send(world, p);
}

// 지금 입어야 할 옷으로 갈아입힌다(정이 들었거나, 이야기를 마쳤거나, 옷을 골랐을 때)
export function dressMate(world, p, id) {
  const e = p.band.find((x) => x.mate === id), lk = wornLook(id, ownOf(p, id));
  if (e && e.look !== lk) { e.look = lk; world.sendNear(e, { t: 'look', id: e.id, lk }); }
}
export function handleMateWear(world, p, msg) {
  const m = typeof msg.id === 'string' && Object.hasOwn(p.mates.own, msg.id) ? p.mates.own[msg.id] : null;
  if (!m || ![1, 2, 3].includes(msg.w) || !lookHas(msg.id, m, msg.w)) return;
  m.w = msg.w; send(world, p); dressMate(world, p, msg.id);
}

export function bond(world, p, id, v) {
  const m = p.mates.own[id]; if (!m) return; const was = bondRank(m.xp);
  m.xp = Math.min(BOND_AT[BOND_MAX - 1], m.xp + v);
  const now = bondRank(m.xp);
  if (now === was) return;
  send(world, p);
  world.send(p, { t: 'mateUp', m: id, r: now });
  const e = p.band.find((x) => x.mate === id);
  if (!e) return;
  tune(world, e);
  dressMate(world, p, id);
  recalc(p); world.sendStats(p);
  speak(world, e, 'up', true);
}
export const sendMates = send;
export function setBond(world, p, id, xp) { const m = p.mates.own[id]; m.xp = 0; bond(world, p, id, clamp(xp, 0, BOND_AT[BOND_MAX - 1])); syncBand(world, p); for (const e of p.band) tune(world, e); send(world, p); }
// 함께 겪은 만큼 정이 든다. 너무 약한 상대로는 거의 들지 않는다
export function bondAll(world, p, kind, lv = p.lv) {
  if (!p.band?.length) return;
  for (const e of [...p.band]) bond(world, p, e.mate, BOND[kind] * (p.lv - lv > 8 ? 0.2 : 1));
  p.matesAt ||= world.now + 15000;        // 조금씩 오르는 것은 모아서 알린다
}
export function mateKill(world, p, m) {
  petKill(world, p, m);
  if (!p.band?.length) return;
  bondAll(world, p, m.def.boss ? 'boss' : m.def.elite ? 'elite' : 'kill', m.def.lv);
  if (m.def.boss || m.def.elite ? Math.random() < 0.8 : Math.random() < 0.1) speakOne(world, p, 'kill');
}

// ---------------------------------------------------------------- 나오고 들어가기
// 지금 곁에 있어야 할 동료들
function wanted(p) {
  if (p.gone) return [];
  if (p.helpN !== undefined && !p.run && !p.room) return [...p.mates.on, ...MATE_IDS.filter((id) => !p.mates.on.includes(id) && !p.home.jobs[id])].slice(0, p.helpN);      // 천 마디 지네(jine.js): 사람이 모자란 만큼 동료가 채운다
  if (!p.mates.on.length) return [];
  if (p.room) return [];                         // 집에서는 저마다 쉰다(home.js)
  if (!p.run) return p.mates.on.slice(0, 1);
  if (p.run.gv) return p.mates.on.slice(0, vilSeats(p.run, p));
  if (p.run.eosa) return p.mates.on.slice(0, 1);
  if (!p.run.dun) return [];                     // 산군의 시련은 순위를 겨루는 곳이라 들어오지 못한다
  const here = p.run.mem.filter((x) => x.p), i = here.findIndex((x) => x.p === p);
  return p.mates.on.slice(0, mateSeats(here.length)[i] || 0);
}
export function syncBand(world, p) {
  const want = wanted(p), keep = [];
  let changed = false;
  for (const e of p.band) {
    if (want.includes(e.mate) && !e.gone && e.grid === (p.grid || null)) { keep.push(e); if (!e.dead && dist(e, p) > FAR) { e.seq++; e.dash = e.foe = null; jump(world, e); } continue; }
    dismiss(world, e); changed = true;
  }
  p.band = want.map((id, i) => {
    let e = keep.find((x) => x.mate === id);
    if (!e) { e = summon(world, p, id, i); changed = true; }
    e.slot = i;
    return e;
  });
  if (changed) { recalc(p); if (p.known) world.sendStats(p); }
}
export function clearBand(world, p) { for (const e of p.band) dismiss(world, e); p.band = []; }

function dismiss(world, e) {
  if (e.gone) return;
  world.sendNear(e, { t: 'leave', ids: [e.id] });
  gridOf(world, e).forNear(e.cell, (c) => { for (const q of c.players) q.known.delete(e.id); });
  removePawn(world, e);
}
function summon(world, p, id, i) {
  const d = MATES[id], rank = bondRank(ownOf(p, id).xp);
  const e = createPawn(world, {
    kind: 'e', type: 'mate', mate: id, p, name: d.name, classId: d.cls, look: wornLook(id, ownOf(p, id)), x: p.x, z: p.z, r: p.r, hp: 1, owner: p.id, grid: p.grid || null, run: p.run || null,
    slot: i, cds: {}, busyUntil: 0, nextBasic: 0, combo: 0, seq: 0, side: i ? 1 : -1, crumbs: [], lookAt: 0, clear: true, stuck: 0, iframeUntil: 0, dodgeAt: 0, tauntUntil: 0, ultUntil: 0, soft: 0.6,
    onHurt: () => { e.hurtAt = world.now; }, onDeath: () => fall(world, e),
  });
  tune(world, e);
  e.hp = e.mhp;
  const [x, z] = spot(e);
  if (canStand(e, x, z)) world.moveEnt(e, x, z);
  return e;
}
// 주인의 장비와 레벨, 정의 깊이에 맞춰 힘을 다시 셈한다
function tune(world, e) {
  const p = e.p, d = MATES[e.mate], full = e.hp / e.mhp;
  e.rank = bondRank(ownOf(p, e.mate).xp);
  e.lv = p.lv;
  e.atk = p.stats.atk * d.f.atk * (1 + 0.07 * (e.rank - 1));
  e.guard = p.stats.def * d.f.def;
  const mhp = Math.round(p.stats.mhp * d.f.hp * (1 + 0.05 * (e.rank - 1)));
  if (mhp !== e.mhp) { e.mhp = mhp; e.hp = Math.min(mhp, full * mhp); }
  e.kit = mateKit(e.mate, e.rank);
}
function fall(world, e) {
  e.riseAt = world.now + MATE.riseSec * 1000;
  e.seq++; e.dash = null; e.foe = null;
  if (e.ride) unride(world, e);
  speak(world, e, 'down', true);
}
function rise(world, e) {
  e.dead = false; e.hp = Math.round(e.mhp * 0.6); e.busyUntil = world.now + 900;
  world.sendNear(e, { t: 'revive', id: e.id, x: r2(e.x), z: r2(e.z), hp: Math.ceil(e.hp) });
  speak(world, e, 'rise', true);
}

// ---------------------------------------------------------------- 걷기
export const canStand = (e, x, z) => (e.run?.dun ? dunWalk(e.run.dun, e.run.open, x, z, 0.3) && titanWalk(e.run.tt, onTop(e), x, z, 0.35) : walkable(x, z) && !insideSolid(x, z, 0.35) && (!e.run?.gv || vilWalk(e.run.gv.g.vil, x - VIL.x, z - VIL.z, 0.3)));
function halt(world, e, r = e.r) {
  if (!e.mv && Math.abs(normAngle(r - e.r)) < 0.06) return;
  e.mv = 0; e.r = r;
  world.markMoved(e);
}
// (tx,tz) 로 한 걸음. 막히면 비켜 간다. 조금도 못 가면 false
function step(world, e, tx, tz, speed, dt) {
  if (e.run?.tt) [tx, tz] = titanSteer(e.run.tt, onTop(e), e.x, e.z, tx, tz);
  const dx = tx - e.x, dz = tz - e.z, d = Math.hypot(dx, dz);
  if (d < 0.05) { halt(world, e); return true; }
  const s = Math.min(d, speed * dt), a = Math.atan2(dx, dz);
  for (const t of [0, 0.6, -0.6, 1.3, -1.3]) {
    const b = a + t * e.side, nx = e.x + Math.sin(b) * s, nz = e.z + Math.cos(b) * s;
    if (!canStand(e, nx, nz)) continue;
    e.r = b; e.mv = 1;
    world.moveEnt(e, nx, nz);
    return true;
  }
  halt(world, e);
  return false;
}
function sees(e, x, z) {
  const d = Math.hypot(x - e.x, z - e.z), n = Math.ceil(d / 0.7);
  for (let i = 1; i <= n; i++) if (!canStand(e, e.x + ((x - e.x) * i) / n, e.z + ((z - e.z) * i) / n)) return false;
  return true;
}
// 주인의 비스듬한 뒤, 달릴 때는 나란한 옆. 주인이 움직일 때만 자리가 돌아간다
function spot(e) {
  const p = e.p;
  if (p.mv || e.backR === undefined) e.backR = p.r;
  const a = e.backR + Math.PI + e.side * (p.mv ? 1.35 : 0.75), d = p.ride ? p.ride.van ? 3.6 : 3 : 2.1 + e.slot * 0.5;
  return [p.x + Math.sin(a) * d, p.z + Math.cos(a) * d];
}
function jump(world, e) {
  const p = e.p, [x, z] = spot(e), ok = canStand(e, x, z);
  e.stuck = 0; e.crumbs.length = 0;
  e.r = p.r; e.mv = 0;
  world.moveEnt(e, ok ? x : p.x, ok ? z : p.z);
}
function follow(world, e, now, dt) {
  const p = e.p, d = dist(e, p);
  if (d > FAR || e.stuck > 2) return jump(world, e);
  const v = p.ride && !p.ride.van ? rideSpeed(p, now) : RUN_SPEED;
  let [gx, gz] = spot(e);
  if (!canStand(e, gx, gz)) { gx = p.x; gz = p.z; }
  // 달리는 주인에게 뒤처지지 않게 갈 곳을 조금 앞서 잡는다
  else if (p.mv) { const x = gx + Math.sin(p.r) * v * LEAD, z = gz + Math.cos(p.r) * v * LEAD; if (canStand(e, x, z)) { gx = x; gz = z; } }
  const gd = Math.hypot(gx - e.x, gz - e.z);
  if (!e.going) {
    if (gd < 2.4 && d > 0.9 || !p.mv && d < 3.4 && d > 0.9) return halt(world, e);
    e.going = true;
  } else if (gd < 0.4 || !p.mv && d < 2 && d > 1.2) { e.going = false; return halt(world, e); }
  if (now >= e.lookAt) {
    e.lookAt = now + 300;
    const was = e.clear;
    e.clear = sees(e, gx, gz);
    // 막 가려졌으면 지나온 자리 가운데 가장 가까운 곳부터 되짚는다
    if (was && !e.clear) { let k = 0; e.crumbs.forEach((c, i) => { if (Math.hypot(c[0] - e.x, c[1] - e.z) <= Math.hypot(e.crumbs[k][0] - e.x, e.crumbs[k][1] - e.z)) k = i; }); e.crumbs.splice(0, k); }
  }
  let tx = gx, tz = gz;
  if (!e.clear) {
    while (e.crumbs.length && Math.hypot(e.crumbs[0][0] - e.x, e.crumbs[0][1] - e.z) < 0.7) e.crumbs.shift();
    if (e.crumbs.length) [tx, tz] = e.crumbs[0]; else { tx = p.x; tz = p.z; }
  }
  const max = v * (p.ride ? 1.12 : d > 9 ? 1.45 : 1.12);
  const x0 = e.x, z0 = e.z;
  step(world, e, tx, tz, clamp((e.clear ? gd : d) * 2.4, 1.8, max), dt);
  e.stuck = Math.hypot(e.x - x0, e.z - z0) < 0.01 ? e.stuck + dt : 0;
}
const unride = (world, e) => { e.ride = ''; world.sendNear(e, { t: 'ride', id: e.id, h: '' }); };

// ---------------------------------------------------------------- 싸우기
// 끼어들 싸움: 주인이나 동료를 노리거나, 주인이 이미 때린 몬스터
function foes(world, e) {
  const p = e.p, out = [];
  for (const m of monstersNear(world, e, p.x, p.z, p.jineIn ? 30 : SIGHT)) {
    if (m.state === 'idle' || m.state === 'return' || m.diving) continue;
    if (m.spar) continue;      // 연무장의 허수아비
    if (e.run || m.jine || m.sc || m.target === p.id || m.dmgBy.has(p.id) || p.band.some((b) => b.id === m.target)) out.push(m);
  }
  return out;
}
function choose(e, list) {
  const p = e.p, d = MATES[e.mate];
  let best = null, bs = Infinity;
  for (const m of list) {
    let s = dist(e, m) - (m === e.foe ? 3 : 0) - (m.id === p.hitId ? 5 : 0);
    if (d.cut && (m.def.boss || m.def.elite)) s -= 5;
    if (m.jine) { if (m.armor) s += 60; else if (m.joint === undefined) s -= 16; else { s += m.id === p.hitId ? 8 : 0; for (const o of p.band) if (o !== e && o.foe === m) s += 7; } }      // 저마다 다른 마디를 맡고, 머리가 떨어지면 머리로
    if (m.orb) s -= 9;      // 악몽의 우두머리에게 굴러가는 구슬부터
    if (d.cls === 'swordsman' && m.target === p.id) s -= 6;
    if (s < bs) { bs = s; best = m; }
  }
  return best;
}

function cast(world, e, a, m, now, r = Math.atan2(m.x - e.x, m.z - e.z)) {
  const d = m ? dist(e, m) : 0, seq = ++e.seq;
  e.going = false; e.mv = 0; e.r = r;
  world.markMoved(e);
  e.busyUntil = now + a.dur * 1000 + (a.basic ? 90 + Math.random() * 240 : 160);
  let gd, gx, gz;
  if (a.aim === 'ground') { gd = clamp(d, 0, a.aimMax); gx = e.x + Math.sin(r) * gd; gz = e.z + Math.cos(r) * gd; }
  if (a.move && a.move.dist) {
    const len = m && a.move.dist > 0 ? clamp(d - m.def.radius - 0.7, 0, a.move.dist) : a.move.dist, t0 = a.move.t0 || 0, t1 = Math.max(t0 + 0.05, a.move.t1 || a.dur);
    if (Math.abs(len) > 0.3) e.dash = { r, v: len / (t1 - t0), from: now + t0 * 1000, to: now + t1 * 1000 };
  }
  if (a.iframe) e.iframeUntil = now + a.iframe[1] * 1000;
  for (const h of a.hits) world.schedule(now + h.t * 1000, () => land(world, e, a, h, r, gx, gz, seq));
  const msg = { t: 'cast', id: e.id, k: a.id, x: r2(e.x), z: r2(e.z), r: r2(r) };
  if (gd !== undefined) msg.d = r2(gd);
  world.sendNear(e, msg);
}
function land(world, e, a, h, r, gx, gz, seq) {
  if (e.gone || e.dead || e.seq !== seq) return;
  if (h.shape === 'proj') return spawnProjectiles(world, e.id, true, e.x, e.z, r, h, a.id, 0, gridOf(world, e));
  const ox = gx ?? e.x, oz = gz ?? e.z, hit = [];
  const g = gridOf(world, e);
  g.forNear(g.cellOf(ox, oz), (c) => { for (const m of c.others) if (m.kind === 'm' && !m.dead && inShape(h, ox, oz, r, m.x, m.z, m.def.radius)) hit.push(m); });
  for (const m of hit) mateHit(world, e, m, h, a.id, ox, oz, r);
}
// 동료 e 의 판정이 몬스터 m 에 닿음(탄은 combat.js 가 부른다)
export function mateHit(world, e, m, h, k, fromX, fromZ, r) {
  const now = world.now, p = e.p;
  if (m.kind !== 'm' || m.dead || m.diving || m.state === 'idle' || p.gone) return;
  if (m.state === 'return') return world.sendNear(m, { t: 'miss', s: e.id, g: m.id });
  const basic = k[0] === 'b' && k.length === 2;
  let mul = h.mult, block = false;
  const back = Math.abs(normAngle(Math.atan2(e.x - m.x, e.z - m.z) - m.r)) > (COMBAT.backDeg * Math.PI) / 180;
  if (now < m.brokenUntil) mul *= COMBAT.brokenDmg;
  if (now < m.weakUntil) mul *= 1 + m.weakPct;
  if (m.frail) mul *= 1 + m.frail;
  if (m.grow) mul *= thick(m);
  if (m.def.sun) mul *= sunlit(m, e);
  if (m.armor) { mul *= 1 - m.armor; block = true; }
  mul *= gapWith(e, m).give;
  if (m.jine) ; else if (back) mul *= COMBAT.backDmg;
  else if (m.def.guard && m.state === 'chase' && now >= m.stunUntil) { mul *= 1 - m.def.guard; block = true; }
  const crit = Math.random() < 0.1, dmg = calcDamage(e.atk, mul, m.def.def, crit, Math.random(), CRIT_MULT);
  if (m.jine) jineHurt(world, p, m, dmg, e); else m.hp -= dmg;
  m.dmgBy.set(p.id, (m.dmgBy.get(p.id) || 0) + dmg);
  if (m.ev) eventHit(world, p, m, dmg);
  const msg = { t: 'hit', s: e.id, g: m.id, d: dmg, c: crit ? 1 : 0, hp: Math.max(0, m.hp), k };
  if (back && !m.jine) msg.b = 1; else if (block) msg.b = 2;
  if (m.hp <= 0) { world.sendNear(m, msg); return killMonster(world, m, p); }
  addPoise(world, p, m, h.mult * 0.4 + (h.stun || 0));
  checkPhase(world, m); if (m.def.cap) capHurt(world, m);
  if (m.st & ST_STEALTH) { m.stalkAt = now + 9000; world.setSt(m, m.st & ~ST_STEALTH); }
  if (MATES[e.mate]?.cut && !basic) cutAttack(world, p, m);
  let stunned = 0;
  if (h.stun) stunned = stunMonster(world, m, h.stun * 0.7);
  if (stunned) msg.stun = r2(stunned);
  if (h.kb && knockback(world, m, fromX, fromZ, h.kb * 0.6, r)) msg.kb = [r2(m.x), r2(m.z)];
  if (h.slow) { m.slowUntil = now + h.slow.dur * 1000; m.slowPct = h.slow.pct; }
  if (m.poiseMax) msg.po = Math.min(100, Math.round((m.poise / m.poiseMax) * 100));
  engage(world, m, e.pet ? p : e);
  world.sendNear(m, msg);
  if (stunned) world.setSt(m, m.st | ST_STUN);
  // 바우의 호령: 잠시 이쪽을 보게 한다
  if (now < e.tauntUntil && m.target !== e.id && !m.def.flee) {
    m.target = e.id;
    world.schedule(now + (m.def.boss ? 3500 : 5500), () => { if (!m.dead && m.target === e.id && !p.dead && !p.gone && (p.grid || null) === (m.grid || null)) m.target = p.id; });
  }
}

// 약손: 가장 많이 다친 우리 편을 낫게 한다
function tryHeal(world, e, now, s) {
  const p = e.p, near = [p, ...p.band].filter((t) => !t.dead && dist(t, e) < s.far);
  let to = null, low = 0.62;
  for (const t of near) { const v = t.hp / (t.isPlayer ? t.stats.mhp : t.mhp) - (t.isPlayer ? 0.08 : 0); if (v < low) { low = v; to = t; } }
  if (!to) return false;
  const seq = ++e.seq;
  e.cds.heal = now + s.cd * 1000; e.busyUntil = now + 900; e.going = false;
  halt(world, e, to === e ? e.r : Math.atan2(to.x - e.x, to.z - e.z));
  world.sendNear(e, { t: 'mateHeal', id: e.id, to: to.id });
  world.schedule(now + 420, () => {
    if (e.gone || e.dead || e.seq !== seq || to.dead || to.gone) return;
    const max = to.isPlayer ? to.stats.mhp : to.mhp, v = Math.round(max * (0.13 + 0.02 * e.rank));
    to.hp = Math.min(max, to.hp + v);
    if (to.isPlayer) world.sendVitals(to);
    world.sendHp(to);
  });
  return true;
}

// 굿판: 주인이 싸우는 자리에 편다. 안에 있는 우리 편은 공격력이 오른다(godarts.js). 폈으면 true
function tryGut(world, e, m, now) {
  const p = e.p;
  if (p.dead || dist(p, m) > 15 || !(m.def.boss || m.def.elite) && e.list.length < 2 && m.hp < m.mhp * 0.6) return false;
  const a = buildAction(e.classId, 'mu_gut', null);
  cast(world, e, a, m, now);
  const seq = e.seq, d = dist(p, m) || 1, k = Math.min(2, d * 0.4) / d, G = ARTS.gut;
  world.schedule(now + 260, () => { if (!e.gone && !e.dead && e.seq === seq && !p.gone && !p.dead) addZone(world, p, { k: 'gut', rad: G.rad, dur: G.dur, atk: G.atk(e.rank) }, p.x + (m.x - p.x) * k, p.z + (m.z - p.z) * k, 0, { mate: e }); });
  return true;
}
// 살 날리기: 맞은 적은 한동안 누구에게나 더 아프게 맞는다. 이미 더 크게 약해져 있으면 아껴 둔다. 날렸으면 true
function trySal(world, e, m, now) {
  const A = ARTS.sal, pct = A.weak(e.rank);
  if (m.orb || now < m.weakUntil && m.weakPct >= pct || !(m.def.boss || m.def.elite || m.jine) && m.hp < m.mhp * 0.6) return false;
  const seq = ++e.seq;
  e.busyUntil = now + 800; e.going = false;
  halt(world, e, Math.atan2(m.x - e.x, m.z - e.z));
  world.sendNear(e, { t: 'mateSal', id: e.id, to: m.id, dur: A.dur });
  world.schedule(now + 460, () => {
    if (e.gone || e.dead || e.seq !== seq || m.dead || world.now < m.weakUntil && m.weakPct >= pct) return;
    m.weakUntil = world.now + A.dur * 1000; m.weakPct = pct;
  });
  return true;
}
const TRY = { gut: tryGut, sal: trySal };

// 예고된 공격의 자리에 서 있으면 터지기 직전에 몸을 뺀다
function tryDodge(world, e, now, list) {
  if (now < e.dodgeAt) return false;
  for (const m of list) {
    const cur = m.cur;
    if (m.state !== 'windup' || !cur || e.saw === cur) continue;
    const left = cur.at - now, a = m.def.attacks[cur.idx];
    if (left > 450 || left < 60 || !['arc', 'circle', 'rect'].includes(a.shape)) continue;
    const far = a.shape === 'circle' && a.atTarget, ox = far ? cur.tx : cur.x, oz = far ? cur.tz : cur.z;
    if (!inShape(far ? { shape: 'circle', rad: a.rad, fwd: 0 } : a, ox, oz, cur.r, e.x, e.z, 0.5)) continue;
    e.saw = cur;
    // 조금 따끔한 공격은 대개 맞으면서 싸운다
    const light = !m.def.boss && !m.def.elite && hurtDamage(m.def.atk, a.mult ?? 1, e.guard, m.def.lv, 0.6) < e.mhp * MATE.sting;
    if (Math.random() > MATES[e.mate].dodge * (m.def.boss ? 1.2 : light ? 0.2 : 1)) continue;
    const out = Math.atan2(e.x - ox, e.z - oz) + (Math.random() - 0.5) * 0.8;
    for (const t of [0, 0.9, -0.9, 1.8, -1.8]) {
      const r = out + t;
      if (!canStand(e, e.x + Math.sin(r) * 3, e.z + Math.cos(r) * 3)) continue;
      e.dodgeAt = now + 2200; e.seq++;
      e.r = r; e.dash = { r, v: DODGE.dist * 0.85 / DODGE.dur, from: now, to: now + DODGE.dur * 1000 };
      e.iframeUntil = now + 480; e.busyUntil = now + DODGE.dur * 1000 + 60;
      world.sendNear(e, { t: 'cast', id: e.id, k: 'dodge', x: r2(e.x), z: r2(e.z), r: r2(normAngle(r)) });
      return true;
    }
  }
  return false;
}

// 지네의 공격이 닿기 직전에 몸을 뺀다(jine.js)
export function mateRoll(world, e, b) {
  const now = world.now; if (now < e.dodgeAt || e.dead || e.gone || Math.random() > MATES[e.mate].dodge * 1.25) return;
  const out = Math.atan2(e.x - b.x, e.z - b.z) + (Math.random() - 0.5) * 1.2;
  for (const t of [0, 0.9, -0.9, 1.8, -1.8]) {
    const r = out + t; if (!canStand(e, e.x + Math.sin(r) * 3, e.z + Math.cos(r) * 3)) continue;
    e.dodgeAt = now + 1500; e.seq++; e.r = r; e.dash = { r, v: DODGE.dist * 0.85 / DODGE.dur, from: now, to: now + DODGE.dur * 1000 }; e.iframeUntil = now + 520; e.busyUntil = now + DODGE.dur * 1000 + 60;
    return world.sendNear(e, { t: 'cast', id: e.id, k: 'dodge', x: r2(e.x), z: r2(e.z), r: r2(normAngle(r)) });
  }
}

function fight(world, e, m, list, now, dt) {
  const p = e.p, cls = CLASSES[e.classId], d = dist(e, m), gap = d - m.def.radius, far = cls.range >= 8;
  const face = Math.atan2(m.x - e.x, m.z - e.z);
  // 주인의 필살기에 이어 붙인다
  if (now < e.ultUntil && gap < 12) {
    const u = buildAction(e.classId, cls.ult, null);
    if (far || gap < 3.5) { e.ultUntil = 0; return cast(world, e, u, m, now); }
  }
  // 큰 기술을 모으는 놈이 있으면 끊으러 간다
  if (MATES[e.mate].cut && now >= (e.cds.cut || 0) && gap < 6) {
    const a = m.state === 'windup' && m.cur && m.def.attacks[m.cur.idx];
    if (a && a.brk && m.cur.at - now > 260) { e.cds.cut = now + 9000; return cast(world, e, buildAction(e.classId, 'as_stab', null), m, now); }
  }
  for (const s of e.kit) {
    if (now < (e.cds[s.k] || 0) || s.k === 'heal' || gap > s.far) continue;
    if (s.crowd && !(m.def.boss || m.def.elite) && list.filter((o) => dist(o, m) < 4).length < s.crowd) continue;
    if (s.taunt && !list.some((o) => o.target !== e.id && dist(o, e) < 4.5)) continue;
    if (TRY[s.k] && !TRY[s.k](world, e, m, now)) continue;
    e.cds[s.k] = now + s.cd * 1000 * (0.9 + Math.random() * 0.25);
    duoOpen(world, p, e, m);
    if (TRY[s.k]) return;
    if (s.taunt) e.tauntUntil = now + 900;
    return cast(world, e, buildAction(e.classId, s.k, null), m, now);
  }
  const reach = far ? cls.range - 1 : cls.range - 0.25;
  if (gap <= reach && now >= e.nextBasic) {
    const n = cls.basic.length, a = buildAction(e.classId, 'b' + (e.combo++ % n), null);
    if (e.combo % n === 0) e.nextBasic = now + a.dur * 1000 + 450;
    return cast(world, e, a, m, now);
  }
  // 자리 잡기
  if (far) {
    const [lo, hi] = MATES[e.mate].keep;
    if (gap > hi) return void step(world, e, m.x, m.z, RUN_SPEED, dt);
    if (gap < lo && dist(e, p) < 13) {
      const a = face + Math.PI + e.side * 0.4;
      if (canStand(e, e.x + Math.sin(a) * 1.5, e.z + Math.cos(a) * 1.5)) { step(world, e, e.x + Math.sin(a) * 2, e.z + Math.cos(a) * 2, RUN_SPEED * 0.85, dt); return; }
    }
    return halt(world, e, face);
  }
  const at = Math.atan2(e.x - m.x, e.z - m.z), R = m.def.radius + cls.range * 0.62;
  let want = at;
  if (MATES[e.mate].cut && m.target !== e.id) want = at + clamp(normAngle(m.r + Math.PI - at), -0.9, 0.9);      // 등 뒤로 돌아간다
  else for (const o of [p, ...p.band]) if (o !== e && !o.dead && dist(o, m) < R + 1.5) { const v = normAngle(at - Math.atan2(o.x - m.x, o.z - m.z)); if (Math.abs(v) < 0.7) want = at + (v < 0 ? -0.5 : 0.5); }
  const tx = m.x + Math.sin(want) * R, tz = m.z + Math.cos(want) * R;
  if (Math.hypot(tx - e.x, tz - e.z) < 0.35) return halt(world, e, face);
  step(world, e, tx, tz, RUN_SPEED * 1.05, dt);
}

// 주인이 필살기를 썼다: 한 식구가 된 동료는 이어서 쓴다
export function mateUlt(world, p) {
  for (const e of p.band || []) if (e.rank >= 5 && !e.dead) world.schedule(world.now + 500 + e.slot * 350, () => { if (!e.gone) e.ultUntil = world.now + 5000; });
}

// ---------------------------------------------------------------- 돌리기
export function updateMates(world, now, dt) {
  for (const p of world.players.values()) {
    if (!p.band.length) continue;
    const last = p.band[0].crumbs.at(-1), fresh = !last || Math.hypot(last[0] - p.x, last[1] - p.z) > CRUMB;
    for (const e of p.band) { if (fresh) { e.crumbs.push([p.x, p.z]); if (e.crumbs.length > CRUMBS) e.crumbs.shift(); } tickMate(world, e, now, dt); }
  }
}
function tickMate(world, e, now, dt) {
  const p = e.p;
  if (e.dead) { if (now >= e.riseAt) rise(world, e); return; }
  // 구르거나 내딛는 중
  if (e.dash) {
    const k = e.dash;
    if (now >= k.to) e.dash = null;
    else if (now >= k.from) { const x = e.x + Math.sin(k.r) * k.v * dt, z = e.z + Math.cos(k.r) * k.v * dt; if (canStand(e, x, z)) world.moveEnt(e, x, z); else e.dash = null; }
  }
  const riding = !!p.ride && !p.ride.van && !e.run;
  if (riding !== !!e.ride) { if (riding) { e.ride = MATES[e.mate].horse; e.foe = null; world.sendNear(e, { t: 'ride', id: e.id, h: e.ride }); } else unride(world, e); }
  if (now >= (e.scanAt || 0)) {
    e.scanAt = now + 200;
    e.list = riding ? [] : foes(world, e);
    const was = e.foe;
    e.foe = dist(e, p) > (p.jineIn ? 34 : 22) ? null : choose(e, e.list);
    if (e.foe && !was) {
      if (now > (p.mateFightAt || 0)) { p.mateFightAt = now + 24000; speak(world, e, e.foe.def.boss || e.foe.def.elite ? 'strong' : 'fight'); }
      world.setSt(e, e.st | ST_COMBAT);
    }
    if (e.foe) e.calmAt = now + 2500; else if (e.st & ST_COMBAT && now > e.calmAt) world.setSt(e, e.st & ~ST_COMBAT);
  }
  if (tryDodge(world, e, now, e.run?.tt && !onTop(e) ? [...(e.list || []), e.run.tt.m] : e.list || [])) return;
  if (now < e.busyUntil) return;
  if (e.goTo && now < e.goTo.until) { if (Math.hypot(e.x - e.goTo.x, e.z - e.goTo.z) > e.goTo.r) return void step(world, e, e.goTo.x, e.goTo.z, RUN_SPEED * 1.1, dt); }      // 두꺼비의 숨 안으로
  const heal = e.kit.find((s) => s.k === 'heal');
  if (heal && now >= (e.cds.heal || 0) && !riding && tryHeal(world, e, now, heal)) return;
  const m = e.foe;
  if (m && !m.dead && !m.diving && m.state !== 'return' && dist(m, p) < (m.jine ? 34 : SIGHT + 5) && !(e.goTo && now < e.goTo.until && Math.hypot(m.x - e.goTo.x, m.z - e.goTo.z) > e.goTo.r + 3.5)) return fight(world, e, m, e.list, now, dt);
  follow(world, e, now, dt);
}

// 1초마다: 나오고 들어가기, 회복, 말 걸기
export function matesSecond(world, p, now) {
  if (!p.band.length && !p.mates.on.length && p.helpN === undefined) return;
  syncBand(world, p);
  if (p.matesAt && now >= p.matesAt) { p.matesAt = 0; send(world, p); }
  if (!p.band.length) return;
  for (const e of p.band) {
    tune(world, e);
    if (!e.dead && e.hp < e.mhp && now - (e.hurtAt || 0) > 5000) { e.hp = Math.min(e.mhp, e.hp + e.mhp * (e.foe ? 0.02 : 0.08)); }
    if (e.lastHpB !== Math.ceil(e.hp) || e.lastMhp !== e.mhp) { e.lastMhp = e.mhp; if (!e.dead) world.sendHp(e); }
  }
  if (p.dead) { if (!p.mateCried) { p.mateCried = true; speakOne(world, p, 'ownerDown', true); } return; }
  p.mateCried = false;
  const fighting = p.band.some((e) => e.foe), low = p.hp < p.stats.mhp * 0.35;
  if (low && now > (p.mateHurtAt || 0) && now - p.lastCombatAt < 4000) { p.mateHurtAt = now + 25000; return speakOne(world, p, 'hurt', true); }
  if (fighting) { p.chatAt = Math.max(p.chatAt || 0, now + 20000); return; }
  if (!p.chatAt) { p.chatAt = now + 16000 + Math.random() * 20000; return; }
  if (now < p.chatAt) return;
  p.chatAt = now + 55000 + Math.random() * 70000;
  const day = world.dayTime(now), night = day < 0.22 || day > 0.8, k = p.run ? 'dungeon' : p.ride ? 'ride' : inTown(p.x, p.z) ? 'town' : weatherAt(world.front, p.x, p.z).k;
  const pool = [['rain', 'snow', 'fog', 'town', 'ride'].includes(k) ? k : null, night && !p.run ? 'night' : null, 'idle'].filter(Boolean);
  speakOne(world, p, Math.random() < 0.65 ? pool[0] : pick(pool));
}
export const mateCall = speakOne;
export { step as stepPawn, follow as followPawn, jump as jumpPawn, foes as foesOf, halt as haltPawn };

// 우두머리나 정예가 큰 기술을 모으기 시작하면 알려 준다
export function mateWarn(world, m, t, windup) {
  if (windup < 0.95 || !(m.def.boss || m.def.elite)) return;
  const p = t.isPlayer ? t : t.p;
  if (!p?.band?.length || world.now < (p.mateWarnAt || 0)) return;
  p.mateWarnAt = world.now + 13000;
  speakOne(world, p, 'warn', true);
}

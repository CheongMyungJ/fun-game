// 말: 들말 떼, 길들이기, 타고 내리기, 질주, 먹이와 성장
import { COATS, HORSE, HERDS, TAME, WARY, horseName, horseSpeed, dashSec, horseLook, gainHorseXp, rollCoat, tameAt, tameZone } from '../../shared/horses.js';
import { ITEMS } from '../../shared/items.js';
import { josa } from '../../shared/josa.js';
import { RUN_SPEED } from '../../shared/constants.js';
import { walkable, inTown } from '../../shared/world.js';
import { insideSolid } from '../../shared/collision.js';
import { nameProblem } from '../filter.js';
import { countItem, removeItem } from './inventory.js';
import { releaseForm } from './form.js';
import { stopLife } from './life.js';
import { questCredit } from './quests.js';
import { vanMount, vanDown, vanRate, vanTrot, vanMoved } from './caravan.js';
import { countDeed } from './deeds.js';
import { chron } from './trace.js';
import { isInt, isNum, r2, clamp, randRange, normAngle } from './util.js';

const NAME_RE = /^[가-힣a-zA-Z0-9 ]{1,8}$/;
const START_FULL = 70;
const FEED = ITEMS[HORSE.feed].name;

// ---------------------------------------------------------------- 저장 자료: { list: [말], on: 부를 말의 id | 0, seq }
export function sanitizeHorses(raw) {
  const out = { list: [], on: 0, seq: 1 };
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.list)) return out;
  for (const h of raw.list.slice(0, HORSE.max)) {
    if (!h || !Object.hasOwn(COATS, h.c)) continue;
    const id = isInt(h.id, 1, 1e9) && !out.list.some((o) => o.id === h.id) ? h.id : out.seq;
    out.seq = Math.max(out.seq, id + 1);
    out.list.push({
      id, c: h.c, n: typeof h.n === 'string' && NAME_RE.test(h.n) ? h.n : horseName(),
      lv: clamp(h.lv | 0, 1, HORSE.maxLv), xp: Math.max(0, Math.floor(h.xp) || 0), full: clamp(Math.round(h.full) || 0, 0, 100),
    });
  }
  out.on = out.list.some((h) => h.id === raw.on) ? raw.on : out.list[0]?.id || 0;
  return out;
}
export const horsesOut = (p) => ({ list: p.horses.list.map((h) => ({ ...h, xp: Math.floor(h.xp) })), on: p.horses.on });
export const saveHorses = (p) => ({ ...horsesOut(p), seq: p.horses.seq });
const sendHorses = (world, p) => world.send(p, { t: 'horses', hs: horsesOut(p) });
const active = (p) => p.horses.list.find((h) => h.id === p.horses.on) || null;

// ---------------------------------------------------------------- 타고 내리기
// 이동 예산(player.js): 말의 빠르기에 맞춘 초당 거리. 걷는 중이면 0
export function rideSpeed(p, now) {
  if (!p.ride) return 0;
  if (p.ride.van) return vanRate(p);
  return horseSpeed(p.ride) * (now < p.dashUntil ? HORSE.dash.mult : 1);
}

function rideProblem(world, p) {
  const now = world.now;
  if (p.dead || p.stunUntil > now) return '지금은 말을 탈 수 없습니다.';
  if (p.run || p.grid) return '이곳에는 말이 들어올 수 없습니다.';
  if (p.duel) return '결투 중에는 말을 탈 수 없습니다.';
  if (p.carry) return '짐을 든 채로는 말을 탈 수 없습니다.';
  if (p.tame) return '들말을 붙잡고 있습니다.';
  if (now < p.rideNo) return `말이 놀라서 오지 않습니다. ${Math.ceil((p.rideNo - now) / 1000)}초 뒤에 다시 부르세요.`;
  return '';
}

export function handleRide(world, p, msg) {
  if (!msg.on) return p.ride && dismount(world, p);
  if (p.ride || (msg.van && vanMount(world, p))) return;
  if (p.form) releaseForm(world, p, 'act');
  const h = active(p), why = h ? rideProblem(world, p) : '아직 말이 없습니다. 들판에서 들말을 길들여 보세요.';
  if (why) { world.sys(p, why, 'warn'); return world.send(p, { t: 'ride', id: p.id, h: '', no: 1 }); }
  stopLife(world, p, '');
  p.ride = h;
  p.rideM = 0;
  world.sendNear(p, { t: 'ride', id: p.id, h: horseLook(h) });
}

// why: '' 스스로 내림 | 'fall' 떨어짐 | 'act' 싸우거나 손을 쓰느라 내림
export function dismount(world, p, why = '') {
  if (p.form) return releaseForm(world, p, why === 'fall' ? 'dead' : 'act');      // 손을 쓰는 일은 사람의 몸으로만 한다
  if (!p.ride) return;
  const van = p.ride.van;
  p.ride = null;
  p.dashUntil = 0;
  p.budget = Math.min(p.budget, 8);
  if (why === 'fall' && !van) p.rideNo = world.now + HORSE.fallSec * 1000;
  world.sendNear(p, { t: 'ride', id: p.id, h: '', why: van ? 'van' : why });
  if (van) vanDown(world, p);
}

export function handleDash(world, p) {
  const now = world.now, h = p.ride;
  if (h?.van) return vanTrot(world, p);
  if (!h || p.dead || now < p.dashAt - 120) return;
  if (h.full <= 0) return world.sys(p, `${josa(h.n, '이')} 배가 고파 달리지 못합니다. ${josa(FEED, '을')} 먹이세요.`, 'warn');
  p.dashUntil = now + dashSec(h) * 1000;
  p.dashAt = now + HORSE.dash.cd * 1000;
  world.send(p, { t: 'dash', id: p.id, until: p.dashUntil, at: p.dashAt });
  world.sendNear(p, { t: 'dash', id: p.id, until: p.dashUntil }, p);
}

// 말을 타고 d 미터 달렸다(combat.js 의 applyMove). 열 걸음쯤 모아서 셈한다
export function rideMoved(world, p, d) {
  if (p.ride.van) return vanMoved(world, p, d);
  p.rideM += d;
  if (p.rideM < 10) return;
  const m = p.rideM, h = p.ride, was = Math.ceil(h.full);
  p.rideM = 0;
  h.full = Math.max(0, h.full - m / HORSE.hungry);
  const up = h.full > 0 && gainHorseXp(h, (m / HORSE.xpM) * (h.full >= HORSE.good ? 2 : 1));
  questCredit(world, p, 'ride', h.c, Math.round(m));
  countDeed(world, p, 'ride', Math.round(m));
  if (up) grown(world, p, h); else if (Math.ceil(h.full) !== was) sendHorses(world, p);
  if (was > 0 && h.full <= 0) world.sys(p, `${josa(h.n, '이')} 배가 고파 기운이 없습니다.`, 'warn');
}
function grown(world, p, h) {
  world.sys(p, `${josa(h.n, '이')} ${h.lv}레벨로 자랐습니다!`, 'good');
  sendHorses(world, p);
  countDeed(world, p, 'horseLv', h.lv);
  world.sendNear(p, { t: 'hup', id: p.id });
  if (p.ride === h) world.sendNear(p, { t: 'ride', id: p.id, h: horseLook(h), up: 1 });      // 마구가 바뀌었을 수 있다
}

// 맞았다(combat.js). 크게 맞으면 말에서 떨어진다
export function rideHurt(world, p, dmg) {
  p.rideNo = Math.max(p.rideNo, world.now + HORSE.callSec * 1000);
  if (p.tame) endTame(world, p, '공격받아 고삐를 놓쳤습니다.');
  if (p.ride && !p.ride.van && dmg > p.stats.mhp * HORSE.fallHp) dismount(world, p, 'fall');
}

// ---------------------------------------------------------------- 돌보기
const mine = (p, msg) => p.horses.list.find((h) => h.id === msg.id) || null;

export function handleHorseFeed(world, p, msg) {
  const h = mine(p, msg);
  if (!h || p.dead) return;
  if (h.full >= 97) return world.sys(p, `${josa(h.n, '은')} 배가 불러 더 먹지 않습니다.`, 'warn');
  if (!countItem(p.inv, HORSE.feed)) return world.sys(p, `${josa(FEED, '이')} 없습니다. 마방지기나 보부상에게서 살 수 있습니다.`, 'warn');
  removeItem(p.inv, HORSE.feed, 1);
  h.full = Math.min(100, h.full + HORSE.feedFull);
  const up = gainHorseXp(h, HORSE.feedXp);
  world.sendInv(p);
  questCredit(world, p, 'feed', h.c, 1);
  if (up) grown(world, p, h); else sendHorses(world, p);
}

export function handleHorsePick(world, p, msg) {
  const h = mine(p, msg);
  if (!h || p.horses.on === h.id) return;
  dismount(world, p);
  p.horses.on = h.id;
  sendHorses(world, p);
}

export function handleHorseName(world, p, msg) {
  const h = mine(p, msg), n = typeof msg.n === 'string' ? msg.n.trim().replace(/ +/g, ' ') : '';
  if (!h) return;
  if (!NAME_RE.test(n)) return world.sys(p, `말 이름은 한글·영문·숫자 1~${HORSE.nameMax}자입니다.`, 'warn');
  const bad = nameProblem(n);
  if (bad) return world.sys(p, bad, 'warn');
  h.n = n;
  sendHorses(world, p);
}

export function handleHorseFree(world, p, msg) {
  const h = mine(p, msg);
  if (!h) return;
  if (p.ride === h) dismount(world, p);
  p.horses.list = p.horses.list.filter((o) => o !== h);
  if (p.horses.on === h.id) p.horses.on = p.horses.list[0]?.id || 0;
  world.sys(p, `${josa(h.n, '을')} 들판으로 돌려보냈습니다.`);
  sendHorses(world, p);
  world.savePlayer(p);
}

// ---------------------------------------------------------------- 들말
const okSpot = (x, z) => walkable(x, z) && !insideSolid(x, z, 0.8) && !inTown(x, z);
function spotIn(herd, k = 1) {
  for (let i = 0; i < 12; i++) {
    const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * herd.r * k, x = herd.x + Math.sin(a) * d, z = herd.z + Math.cos(a) * d;
    if (okSpot(x, z)) return { x, z };
  }
  return { x: herd.x, z: herd.z };
}

export function createHerds(world) {
  world.horses = new Map();
  world.herdSlots = HERDS.flatMap((herd) => Array.from({ length: herd.n }, () => ({ herd, horse: null, at: 0 })));
  for (const s of world.herdSlots) spawnHorse(world, s);
}

export function spawnHorse(world, slot, coat = rollCoat(slot.herd.luck)) {
  const at = spotIn(slot.herd);
  const e = { id: world.nextId++, kind: 'h', isPlayer: false, c: coat, slot, ...at, r: randRange(-Math.PI, Math.PI), mv: 0, st: 0, cell: -1, moved: false, dead: false, state: 'graze', until: world.now + randRange(2000, 9000), tx: at.x, tz: at.z, speed: 0, scare: 0, by: null, calmAt: 0 };
  slot.horse = e;
  world.horses.set(e.id, e);
  world.grid.add(e);
  return e;
}
function removeHorse(world, e, sec) {
  if (e.dead) return;
  e.dead = true;
  world.grid.remove(e);
  world.horses.delete(e.id);
  e.slot.horse = null;
  e.slot.at = world.now + sec * 1000;
}
export const horseMsg = (e) => ({ id: e.id, k: 'h', c: e.c, x: r2(e.x), z: r2(e.z), r: r2(e.r), mv: e.mv, w: e.state === 'flee' ? 1 : 0, by: e.by?.id });

function setGo(world, e, mv) { if (e.mv !== mv) { e.mv = mv; world.markMoved(e); } }
function goTo(world, e, state, to, speed) { e.state = state; e.tx = to.x; e.tz = to.z; e.speed = speed; }

function bolt(world, e, fx, fz) {
  // 놀라게 한 쪽의 반대편으로, 떼가 사는 풀밭 안에서 가장 먼 곳을 고른다
  let best = null, bs = -1e9;
  for (let i = 0; i < 8; i++) { const s = spotIn(e.slot.herd, 1.35), v = Math.hypot(s.x - fx, s.z - fz) - Math.abs(normAngle(Math.atan2(s.x - e.x, s.z - e.z) - Math.atan2(e.x - fx, e.z - fz))) * 12; if (v > bs) { bs = v; best = s; } }
  e.scare = 0;
  goTo(world, e, 'flee', best, 9.5);
  world.sendNear(e, { t: 'hact', id: e.id, a: 'bolt' });
}

// 0.25초마다: 사람들이 얼마나 빨리 움직이는지 재고, 들말이 놀라게 한다
function feel(world, dt) {
  for (const p of world.players.values()) {
    const d = p.hx === undefined ? 0 : Math.hypot(p.x - p.hx, p.z - p.hz);
    p.pace = (p.pace || 0) * 0.45 + (d > 8 ? 0 : d / dt) * 0.55;        // 순간이동은 뛴 것이 아니다
    p.hx = p.x; p.hz = p.z;
  }
  for (const e of world.horses.values()) {
    if (e.state === 'flee' || e.state === 'held') continue;
    let add = 0, who = null;
    const hush = world.weather(e.x, e.z).hush;             // 눈과 안개는 발소리를 묻는다
    world.grid.forNear(e.cell, (c) => {
      for (const p of c.players) {
        if (p.dead || p.stealthUntil > world.now) continue;
        const d = Math.hypot(p.x - e.x, p.z - e.z);
        if (d > WARY.sight * hush || p.pace <= WARY.calm) continue;
        const v = (d < WARY.close * hush ? 2.2 : 1) * (p.ride ? 0.7 : 1) * clamp((p.pace - WARY.calm) / (RUN_SPEED - WARY.calm), 0.25, 1);
        if (v > add) { add = v; who = p; }
      }
    });
    const was = e.scare;
    if (add) {
      e.scare += add * dt;
      if (was < 0.35 && e.scare >= 0.35) {          // 고개를 들고 쳐다본다
        e.state = 'graze'; e.until = world.now + 2500; setGo(world, e, 0);
        e.r = Math.atan2(who.x - e.x, who.z - e.z); world.markMoved(e);
        world.sendNear(e, { t: 'hact', id: e.id, a: 'look' });
      }
      if (e.scare >= WARY.bolt) bolt(world, e, who.x, who.z);
    } else e.scare = Math.max(0, e.scare - dt * 0.6);
  }
}

export function updateHorses(world, now, dt) {
  world.horseT = (world.horseT || 0) + dt;
  if (world.horseT >= 0.25) { feel(world, world.horseT); world.horseT = 0; }
  for (const e of world.horses.values()) {
    if (e.state === 'graze') {
      if (now >= e.until) goTo(world, e, 'walk', spotIn(e.slot.herd), 1.5);
      continue;
    }
    if (e.state === 'held') continue;
    const dx = e.tx - e.x, dz = e.tz - e.z, d = Math.hypot(dx, dz), step = e.speed * dt;
    if (d <= step + 0.3) { e.state = 'graze'; e.until = now + randRange(5000, 16000); setGo(world, e, 0); continue; }
    const want = Math.atan2(dx, dz), turn = normAngle(want - e.r), max = (e.state === 'flee' ? 5 : 2) * dt;
    e.r = normAngle(e.r + clamp(turn, -max, max));
    const k = Math.max(0.15, Math.cos(turn)), x = e.x + Math.sin(e.r) * step * k, z = e.z + Math.cos(e.r) * step * k;
    if (!okSpot(x, z)) { e.state = 'graze'; e.until = now + 800; setGo(world, e, 0); e.r = normAngle(e.r + 1.2); continue; }
    e.mv = 1;
    world.moveEnt(e, x, z);
  }
  for (const p of world.players.values()) if (p.tame) tickTame(world, p, now);
}

// 1초마다: 길들여 간 자리에 새 말이 온다
export function herdsSecond(world, now) {
  for (const s of world.herdSlots) if (!s.horse && now >= s.at) spawnHorse(world, s);
}

// ---------------------------------------------------------------- 길들이기
// p.tame = { e 들말, g 급, zone, win, miss, at 표시가 움직이기 시작하는 때, o 풀빛 칸의 가운데, carrot, end }
export function handleTame(world, p, msg) {
  const e = isInt(msg.id, 1, 1e12) ? world.horses.get(msg.id) : null, now = world.now;
  if (!e || p.tame || p.dead || p.stunUntil > now || p.grid || p.duel) return;
  if (Math.hypot(e.x - p.x, e.z - p.z) > TAME.near + 1.2) return world.sys(p, '너무 멉니다.', 'warn');
  if (e.state === 'flee') return world.sys(p, '말이 달아나고 있습니다. 멈출 때까지 기다렸다가 천천히 다가가세요.', 'warn');
  if (e.state === 'held') return world.sys(p, '다른 사람이 길들이는 중입니다.', 'warn');
  if (p.lv < HORSE.need) return world.sys(p, `들말은 ${HORSE.need}레벨부터 길들일 수 있습니다.`, 'warn');
  if (p.horses.list.length >= HORSE.max) return world.sys(p, `말은 ${HORSE.max}마리까지 거느릴 수 있습니다. 마구간에서 한 마리를 돌려보내야 합니다.`, 'warn');
  if (p.carry) return world.sys(p, '짐을 든 채로는 할 수 없습니다.', 'warn');
  dismount(world, p, 'act');
  stopLife(world, p, '');
  const carrot = countItem(p.inv, HORSE.feed) > 0;
  if (carrot) { removeItem(p.inv, HORSE.feed, 1); world.sendInv(p); }
  const g = COATS[e.c].g;
  e.state = 'held'; e.by = p; e.scare = 0;
  setGo(world, e, 0);
  e.r = Math.atan2(p.x - e.x, p.z - e.z); world.markMoved(e);
  p.tame = { e, g, zone: tameZone(g, carrot), win: 0, miss: 0, at: now + TAME.lead + 500, o: 0, carrot, end: now + TAME.sec * 1000, x: p.x, z: p.z };
  p.mv = 0;
  world.send(p, { t: 'tame', s: 'start', id: e.id, c: e.c, g, zone: p.tame.zone, o: 0, at: p.tame.at, end: p.tame.end, carrot: carrot ? 1 : 0 });
  world.sendNear(e, { t: 'hact', id: e.id, a: 'hold', by: p.id }, p);
}

// dt: 화면에서 표시가 움직이기 시작하고 지난 ms. 서버가 아는 때와 너무 어긋나면 가까운 끝으로 맞춘다
export function handleTamePull(world, p, msg) {
  const T = p.tame, now = world.now;
  if (!T || !isNum(msg.dt)) return;
  const real = now - T.at;
  if (real < -TAME.fore || msg.dt < 0) return;
  const t = clamp(msg.dt, Math.max(0, real - TAME.back), Math.max(0, real + TAME.fore));
  const ok = Math.abs(tameAt(t / 1000, T.g, T.win) - T.o) <= T.zone + 0.02;
  if (ok) T.win++; else T.miss++;
  if (T.win >= TAME.win) return tamed(world, p);
  if (T.miss >= TAME.lose) return endTame(world, p, '말이 고삐를 뿌리치고 달아났습니다.');
  T.at = now + TAME.lead;
  T.o = Math.round(randRange(-0.5, 0.5) * 100) / 100;
  world.send(p, { t: 'tame', s: 'pull', ok: ok ? 1 : 0, win: T.win, miss: T.miss, o: T.o, at: T.at });
  world.sendNear(T.e, { t: 'hact', id: T.e.id, a: ok ? 'calm' : 'rear' });
}
export function handleTameQuit(world, p) { if (p.tame) endTame(world, p, ''); }

function tickTame(world, p, now) {
  const T = p.tame;
  if (now >= T.end) return endTame(world, p, '말이 지쳐서 가 버렸습니다.');
  if (p.dead || p.stunUntil > now || p.grid || Math.hypot(p.x - T.x, p.z - T.z) > 1.2) endTame(world, p, '고삐를 놓쳤습니다.');
}

export function endTame(world, p, why) {
  const T = p.tame;
  if (!T) return;
  p.tame = null;
  T.e.by = null; T.e.state = 'graze'; T.e.until = 0;
  world.send(p, { t: 'tame', s: 'fail', why });
  bolt(world, T.e, p.x, p.z);
}

function tamed(world, p) {
  const { e } = p.tame, S = p.horses;
  p.tame = null;
  const h = { id: S.seq++, c: e.c, n: horseName(), lv: 1, xp: 0, full: START_FULL };
  while (S.list.some((o) => o.n === h.n)) h.n = horseName();
  S.list.push(h);
  if (!S.on) S.on = h.id;
  removeHorse(world, e, randRange(100, 220));
  world.send(p, { t: 'tame', s: 'done', h: { ...h } });
  sendHorses(world, p);
  questCredit(world, p, 'tame', h.c, 1);
  countDeed(world, p, 'tame', 1);
  if (COATS[h.c].g >= 4) { countDeed(world, p, 'fineHorse', 1); chron(world, p, 'horse', { a: COATS[h.c].name }); world.sendAll({ t: 'sys', text: `${josa(p.name, '이')} ${josa(COATS[h.c].name, '을')} 길들였습니다!`, kind: 'good' }); }
  world.savePlayer(p);
}
export function giveHorse(world, p, c, lv = 1) {        // 운영자 명령
  if (!Object.hasOwn(COATS, c) || p.horses.list.length >= HORSE.max) return false;
  const h = { id: p.horses.seq++, c, n: horseName(), lv: clamp(lv | 0, 1, HORSE.maxLv), xp: 0, full: 100 };
  p.horses.list.push(h); p.horses.on = h.id;
  sendHorses(world, p);
  return true;
}

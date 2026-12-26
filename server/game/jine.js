// 천 마디 지네(shared/jine.js): 한 시간마다 지네골에 나타나 모인 사람 모두와 싸운다.
//   world.jine = { toad 두꺼비, b 지금의 싸움, said 알린 차례, over 끝난 차례 }
//   b = { st, until, tok, head, segs, tr 머리가 지나간 길, s 지나온 거리, r 머리 방향, mode 움직임, round 대목, mask 끊긴 마디, gone 다시 붙지 않는 마디, back 붙는 때, part 한 일, ... }
//   st: rise 솟아오른다 → (crawl 기어 다닌다 → move 공격 → rest 숨을 고른다)… → down 머리가 붙들렸다 → up 몸을 일으킨다 → win | flee
import { backPoint } from './form.js';
import { JINE, JMOVES, JF, JINE_NAME, helpersOf, unitsOf, inJine, jineTime, layAt, hopY, gearEdge, armorEdge, jineLoot } from '../../shared/jine.js';
import { MONSTERS } from '../../shared/monsters.js';
import { playerStats, guardBase, xpShare } from '../../shared/formulas.js';
import { CLASSES } from '../../shared/classes.js';
import { tierAt } from '../../shared/constants.js';
import { dayKey } from '../../shared/daily.js';
import { createMonster, removeMonster } from './monsters.js';
import { createPawn, hurtPawn } from './pawns.js';
import { isInvulnerable } from './player.js';
import { damagePlayer } from './combat.js';
import { onEvade } from './effects.js';
import { tryParry } from './arts.js';
import { giveItems, addXp, rollDrop } from './rewards.js';
import { countDeed } from './deeds.js';
import { questCredit } from './quests.js';
import { syncBand, mateRoll, bondAll } from './mates.js';
import { r2, clamp, normAngle } from './util.js';

const TAU = Math.PI * 2, sec = (s) => s * 1000, rnd = (a, b) => a + Math.random() * (b - a), pick = (l) => l[Math.floor(Math.random() * l.length)];
const LEN = JINE.first + JINE.gap * (JINE.n + 1), DEEP = -2.6;
const bits = (v) => { let n = 0; for (; v; v &= v - 1) n++; return n; };
const sq = (e, x, z) => Math.hypot(e.x - x, e.z - z);


// ---------------------------------------------------------------- 누가 있나
const here = (world, pad = JINE.near) => [...world.players.values()].filter((p) => !p.grid && !p.run && p.lv >= JINE.lv && sq(p, JINE.x, JINE.z) < pad);
const fighters = (world) => here(world).filter((p) => !p.dead && !p.away && !p.ride);
const bodies = (world) => fighters(world).flatMap((p) => [p, ...p.band]).filter((e) => !e.dead && !e.gone);
function tell(world, msg) { for (const p of world.players.values()) if (p.jineIn) world.send(p, { t: 'jine', ...msg }); }

// ---------------------------------------------------------------- 세기
const REF = new Map();
function refOf(p) {
  const key = p.classId + p.lv; let v = REF.get(key); if (v) return v;
  const t = tierAt(p.lv), it = (id) => ({ id, n: 1, r: 1, e: 5 });
  const s = playerStats(p.classId, p.lv, { weapon: it(`w_${CLASSES[p.classId].weapon}_${t}`), head: it(`a_head_${t}`), body: it(`a_body_${t}`), feet: it(`a_feet_${t}`), acc: it(`a_acc_${t}`) });
  REF.set(key, (v = { atk: s.atk, def: guardBase(p.lv) + s.def }));
  return v;
}
// 사람(또는 그 동료)이 준 피해를 레벨과 상관없는 값으로 바꾸어 마디나 머리에서 뺀다. hit 메시지의 피해 숫자는 그대로 둔다
export function jineHurt(world, p, m, dmg, mate = null) {
  const b = world.jine.b; if (!b || m.jine !== b) return;
  const atk = mate ? mate.atk : p.stats.atk, v = (dmg / Math.max(1, atk)) * gearEdge(p.stats.atk, refOf(p).atk);
  const w = partOf(b, p); w.v += v; w.at = world.now;
  if (m === b.head) {
    if (b.st !== 'down') return;
    const low = ((JINE.rounds - 1 - b.round) / JINE.rounds) * m.mhp;
    m.hp = Math.max(low, 1, m.hp - v);
    if (m.hp <= Math.max(1, low)) world.schedule(world.now, () => { if (world.jine.b === b && b.st === 'down') nextRound(world, b); });
    return;
  }
  m.hp = Math.max(1, m.hp - v);
  if (m.hp > 1 || b.mask & (1 << m.joint)) return;
  if (bits(b.mask & ~b.gone) >= JINE.need) m.hp = m.mhp * 0.04; else breakJoint(world, b, m, p);      // 머리가 떨어져 있는 동안에는 더 끊기지 않는다
}
const partOf = (b, p) => { let w = b.part.get(p.charId); if (!w) b.part.set(p.charId, (w = { name: p.name, v: 0, sec: 0, cut: 0, at: 0 })); return w; };
// 맞는다: 제 체력의 몇 할. 방어가 높으면 덜 아프다
function hurt(world, b, e, pct, sure = false) {
  const now = world.now, src = b.head.id;
  if (!e.isPlayer) { if (!e.dead && !e.gone) hurtPawn(world, e, src, e.mhp * pct * 2.2, 1, e.lv); return; }
  if (e.dead || now < e.graceUntil) return;
  if (!sure) { if (isInvulnerable(e, now)) { world.sendNear(e, { t: 'miss', s: src, g: e.id }); onEvade(world, e); return; } if (tryParry(world, e)) return; }
  damagePlayer(world, src, e, Math.max(1, Math.round(e.stats.mhp * pct * (0.94 + 0.12 * Math.random()) * armorEdge(guardBase(e.lv) + e.stats.def, refOf(e).def))));
}
function rescale(world, b) {
  const list = here(world), mates = list.reduce((n, p) => n + p.band.length, 0), u = unitsOf(list.length, mates);
  if (!list.length || Math.abs(u - b.u) < 0.02) return;
  b.u = u;
  const set = (m, max) => { const k = m.hp / m.mhp; m.mhp = max; m.hp = Math.max(1, k * max); };
  for (const g of b.segs) set(g, JINE.joint * u);
  set(b.head, JINE.head * JINE.rounds * u);
  for (const m of [b.head, ...b.segs]) tell(world, { s: 'hp', id: m.id, hp: r2(m.hp), mhp: r2(m.mhp) });
}

// ---------------------------------------------------------------- 시작과 끝
export function startJine(world, no = jineTime(world.now).open ? jineTime(world.now).no : -1) {
  if (world.jine.b) return world.jine.b; toadUp(world);
  const now = world.now, a = rnd(0, TAU);
  const b = world.jine.b = {
    no, st: 'rise', at: now, until: 0, tok: 0, u: 1, round: 0, mask: 0, gone: 0, back: new Array(JINE.n).fill(0), part: new Map(), bag: [], mistAt: 0, empty: 0, last: '', flatAt: 0, n: 0,
    tr: [], s: 0, x: JINE.x, z: JINE.z, y: DEEP, r: a, look: null, mode: 'still', v: 0, goal: null, ring: null, segs: [], head: null, fogs: null,
  };
  const make = (id) => { const m = createMonster(world, MONSTERS[id], JINE.x, JINE.z); m.jine = b; m.state = 'chase'; m.awake = true; m.brain = () => true; m.jy = DEEP; m.diving = true; m.form = JF.under; m.r = a; return m; };
  b.head = make('jine'); b.head.armor = 0.93;
  for (let i = 0; i < JINE.n; i++) { const g = make('jine_seg'); g.joint = i; b.segs.push(g); }
  b.show = { players: [], others: [b.head, ...b.segs] };
  for (let i = 0; i <= 40; i++) b.tr.push([JINE.x, JINE.z, DEEP - (40 - i) * 0.02, -(40 - i)]);      // 땅속에 똬리를 틀고 있다
  b.u = 0; second(world, b, now); rescale(world, b);
  for (const m of [b.head, ...b.segs]) m.hp = m.mhp;
  tell(world, state(b, now));
  // 한가운데를 뚫고 솟아올라 한 바퀴 돈다
  tell(world, { s: 'rise', x: JINE.x, z: JINE.z, dur: 2.4 });
  later(world, b, 2.4, () => { blast(world, b, b.x, b.z, 5, 0.25); hop(b, b.r, () => crawl(world, b, 3.4)); });
  return b;
}
// 지금 모습. 싸움터에 막 들어온 이에게 보낸다
const state = (b, now) => ({ s: 'set', st: b.st, head: b.head.id, segs: b.segs.map((g) => g.id), mask: b.mask, gone: b.gone, back: b.back, round: b.round, end: b.at + JINE.limit * 1000, until: b.until, fog: b.fog ? { ...b.fog } : undefined, now });
const later = (world, b, s, fn) => { const tok = b.tok; world.schedule(world.now + sec(s), () => { if (world.jine.b === b && b.tok === tok) fn(); }); };
function cancel(world, b) { b.tok++; b.ring = null; b.look = null; if (b.move) tell(world, { s: 'stop' }); b.move = null; }

function clearAll(world, b) {
  b.tok++; if (world.jine.b === b) world.jine.b = null;
  for (const m of [b.head, ...b.segs]) { m.jine = null; removeMonster(world, m); }
  for (const p of world.players.values()) if (p.helpN !== undefined) { p.helpN = undefined; syncBand(world, p); }
}
function finish(world, b, win) {
  cancel(world, b); fogOff(world, b);
  b.st = win ? 'win' : 'flee'; b.mode = 'still'; b.until = world.now + 5000; world.jine.over = b.no;
  const list = here(world, JINE.near + 20), sum = [...b.part.values()].reduce((n, w) => n + w.v, 0) || 1, day = dayKey(world.now), out = [];
  for (const p of list) {
    const w = b.part.get(p.charId); if (!w || w.v <= 0 || (w.sec < 25 && w.v / sum < 0.04)) continue;
    if (p.jn.day !== day) { p.jn.day = day; p.jn.n = 0; }
    const first = win && p.jn.n < JINE.day, L = jineLoot(p.lv, first, win), items = [{ id: 'jine_shell', n: L.shell }, { id: 'essence', n: L.essence }];
    if (L.iron) items.push({ id: 'star_iron', n: L.iron });
    if (L.gear) items.push(rollDrop(p, tierAt(p.lv), first ? 2 : 1, 0.2));
    if (win) { p.jn.n++; p.jn.t++; }
    const got = giveItems(world, p, items, '천 마디 지네의 전리품'), xp = Math.round(xpShare(p.lv) * L.xp);
    p.gold += L.gold; world.sendGold(p); world.sendInv(p);
    out.push([p, { got, gold: L.gold, xp, first: first ? 1 : 0, share: r2(w.v / sum), cut: w.cut }]);
    addXp(world, p, xp);
    if (win) { countDeed(world, p, 'jine', 1); questCredit(world, p, 'event', 'jine', 1); bondAll(world, p, 'boss'); }
  }
  const top = [...b.part.values()].sort((p, q) => q.v - p.v).slice(0, 5).map((w) => ({ n: w.name, v: r2(w.v / sum), cut: w.cut }));
  tell(world, { s: 'end', win: win ? 1 : 0, sec: Math.round((world.now - b.at) / 1000), n: b.part.size });
  for (const [p, r] of out) world.send(p, { t: 'jine', s: 'pay', win: win ? 1 : 0, ...r, top, jn: p.jn });
  if (win) world.sendAll({ t: 'jine', s: 'news', win: 1, by: top.map((w) => w.n), n: b.part.size });
  world.schedule(world.now + (win ? 7000 : 2600), () => { if (world.jine.b === b) clearAll(world, b); });
}

// ---------------------------------------------------------------- 마디와 머리
function form(world, b, m, f) { if (m.form === f) return; m.form = f; world.sendNear(m, { t: 'form', id: m.id, f }); }
const looks = (b, i) => (b.mask & (1 << i) ? JF.broken : 0) | (b.gone & (1 << i) ? JF.gone : 0);
function breakJoint(world, b, m, p) {
  const i = m.joint, now = world.now;
  b.mask |= 1 << i; b.back[i] = now + sec(JINE.regrow); partOf(b, p).cut++;
  const n = bits(b.mask & ~b.gone);
  tell(world, { s: 'cut', i, id: m.id, by: p.id, n, back: b.back[i], mask: b.mask });
  world.schedule(now, () => { if (world.jine.b === b && b.st !== 'down' && bits(b.mask & ~b.gone) >= JINE.need && ['crawl', 'move', 'rest', 'up'].includes(b.st)) fall(world, b); });
}
// 마디 넷이 끊겼다: 두꺼비가 혀를 뻗어 머리를 붙든다
function fall(world, b) {
  cancel(world, b); fogOff(world, b);
  const now = world.now, T = world.jine.toad;
  b.st = 'down'; b.mode = 'still'; b.until = now + sec(JINE.down); b.flatAt = now; b.head.armor = 0;
  let a = Math.atan2(T.x - b.x, T.z - b.z); const d = 7.5; let x = b.x + Math.sin(a) * d, z = b.z + Math.cos(a) * d;
  if (!inJine(x, z, 2)) { a = Math.atan2(JINE.x - b.x, JINE.z - b.z); x = b.x + Math.sin(a) * d; z = b.z + Math.cos(a) * d; }
  leap(world, x, z, a + Math.PI, 0.7, 'grab');
  tell(world, { s: 'down', until: b.until, x: r2(b.x), z: r2(b.z) });
}
function nextRound(world, b) {
  b.gone |= b.mask; b.round++;
  if (b.round >= JINE.rounds) return finish(world, b, true);
  rouse(world, b, true);
}
// 붙들렸던 머리를 뽑아 일으킨다. win: 머리의 한 대목을 깎아 냈다
function rouse(world, b, won) {
  const now = world.now;
  cancel(world, b); b.st = 'up'; b.head.armor = 0.93; b.mask = b.gone; b.until = now + 2200;
  b.segs.forEach((g, i) => { if (!(b.gone & (1 << i))) { g.hp = g.mhp; tell(world, { s: 'hp', id: g.id, hp: r2(g.hp), mhp: r2(g.mhp) }); } });
  tell(world, { s: 'up', won: won ? 1 : 0, round: b.round, mask: b.mask, gone: b.gone });
  const p = perch(world); leap(world, p[0], p[1], Math.atan2(b.x - p[0], b.z - p[1]), 0.9, 'hop');
  b.bag = b.round && won ? [b.round === 1 ? 'coil' : 'mist'] : b.bag;      // 새 대목의 첫 공격은 새로 배운 것이다
  later(world, b, 1.1, () => { for (const e of bodies(world)) if (sq(e, b.x, b.z) < 7) hurt(world, b, e, 0.12); });
  later(world, b, 2.2, () => crawl(world, b, 2.2));
}

// ---------------------------------------------------------------- 두꺼비
const perch = (world) => { const l = fighters(world), a = l.length ? Math.atan2(l[0].x - JINE.x, l[0].z - JINE.z) + rnd(1.6, 3) : 0; return [JINE.x + Math.sin(a) * 24, JINE.z + Math.cos(a) * 24]; };
function leap(world, x, z, r, dur, k) {
  const T = world.jine.toad; T.r = r;
  tell(world, { s: 'toad', id: T.id, x: r2(x), z: r2(z), r: r2(r), dur, k });
  world.schedule(world.now + sec(dur), () => { world.moveEnt(T, x, z); });
}
export function jineInit(world) {
  world.jine = { b: null, said: -1, over: -1, toad: null }; if (!world.quiet) toadUp(world);      // quiet(시험): 싸움이 시작될 때 나온다
}
function toadUp(world) {
  const [dx, dz] = JINE.toad, x = JINE.x + dx, z = JINE.z + dz;
  return (world.jine.toad ||= createPawn(world, { kind: 'e', type: 'm:bigtoad', name: '은혜 갚은 두꺼비', x, z, r: Math.atan2(-dx, -dz), hp: 1, bait: false, safe: true }));
}

// ---------------------------------------------------------------- 기어가기
function put(b, x, z, y) {      // 머리를 새 자리로. 지나온 거리는 높이까지 쳐서 잰다
  b.s += Math.hypot(x - b.x, z - b.z, y - b.y); b.x = x; b.z = z; b.y = y;
  b.tr.push([x, z, y, b.s]);
  while (b.tr.length > 8 && b.tr[1][3] < b.s - LEN - 3) b.tr.shift();
}
function turn(b, want, max) { b.r = normAngle(b.r + clamp(normAngle(want - b.r), -max, max)); }
const crawlGoal = (world, b) => {
  const l = fighters(world), at = l.length ? pick(l) : { x: JINE.x, z: JINE.z };
  for (let i = 0; i < 12; i++) { const a = rnd(0, TAU), d = rnd(5, 11), x = at.x + Math.sin(a) * d, z = at.z + Math.cos(a) * d; if (inJine(x, z, -7) && sq(b, x, z) > 8) return [x, z]; }
  const a = rnd(0, TAU); return [JINE.x + Math.sin(a) * 14, JINE.z + Math.cos(a) * 14];
};
function crawl(world, b, s) { b.st = 'crawl'; b.move = null; b.mode = 'free'; b.v = JINE.crawl * (1 + 0.1 * b.round); b.goal = crawlGoal(world, b); b.until = world.now + sec(s); }
function rest(world, b, s) { b.st = 'rest'; b.move = null; b.mode = 'still'; b.look = null; b.until = world.now + sec(s * (1 - 0.12 * b.round)); tell(world, { s: 'rest' }); }
// 구멍에서 솟구쳐 r 쪽으로 넘어가 다시 파고들거나(dive) 땅 위로 내려앉는다
function hop(b, r, done, dive = false) { b.mode = 'hop'; b.r = r; b.look = null; b.hop = { x: b.x, z: b.z, u: 0, dive, done }; }
function moveHead(world, b, now, dt) {
  if (b.mode === 'free') {
    if (!b.goal || sq(b, ...b.goal) < 3.4) b.goal = crawlGoal(world, b);
    const want = Math.atan2(b.goal[0] - b.x, b.goal[1] - b.z) + Math.sin(now / 420) * 0.34;
    turn(b, want, 1.7 * dt); const d = b.v * dt; put(b, b.x + Math.sin(b.r) * d, b.z + Math.cos(b.r) * d, 0);
  } else if (b.mode === 'dash') {
    const D = b.dash, d = Math.min(D.left, JINE.dash * dt), x = b.x + Math.sin(b.r) * d, z = b.z + Math.cos(b.r) * d;
    D.left -= d; if (inJine(x, z, -1)) put(b, x, z, 0); else D.left = 0;
    if (D.left <= 0.01) b.mode = 'still';
  } else if (b.mode === 'under') {
    const [gx, gz] = b.goal, d = Math.min(sq(b, gx, gz), JINE.under * dt);
    if (d > 0.02) { b.r = Math.atan2(gx - b.x, gz - b.z); put(b, b.x + Math.sin(b.r) * d, b.z + Math.cos(b.r) * d, Math.max(DEEP, b.y - 14 * dt)); }
  } else if (b.mode === 'hop') {
    const H = b.hop, L = JMOVES.dig.hop; H.u = Math.min(1, H.u + (JINE.crawl * 2.6 * dt) / L);
    let y = hopY(H.u); if (H.u < 0.06) y = Math.min(y, DEEP + (H.u / 0.06) * -DEEP); if (!H.dive && H.u > 0.5) y = Math.max(0, y);
    put(b, H.x + Math.sin(b.r) * L * H.u, H.z + Math.cos(b.r) * L * H.u, y);
    if (H.u >= 1) { b.mode = 'still'; if (!H.dive) put(b, b.x, b.z, 0); H.done(); }
  } else if (b.mode === 'ring') {      // 둘러싸며 돈다
    const C = b.ring, dx = b.x - C.x, dz = b.z - C.z, d = Math.hypot(dx, dz), a = Math.atan2(dx, dz), v = JMOVES.coil.run * dt;
    const want = a + C.dir * (Math.PI / 2 + clamp((d - C.rad) * 0.55, -1.1, 1.1));
    turn(b, want, 6.5 * dt); put(b, b.x + Math.sin(b.r) * v, b.z + Math.cos(b.r) * v, 0);
    if (Math.abs(d - C.rad) < 1.6) C.swept += v; if (C.swept >= C.need || now > C.late) { b.mode = 'still'; squeeze(world, b); }
  }
}
// 마디들을 길 위에 놓는다
function lay(world, b, now) {
  const flat = b.flatAt ? clamp((now - b.flatAt) / 450, 0, 1) : 0;
  if (flat >= 1) { for (const q of b.tr) q[2] = 0; b.y = 0; b.flatAt = 0; }
  let px = b.x, pz = b.z, i = -1;
  const at = (m, x, z, y, r) => {
    y = r2(y * (1 - flat)); const dive = y < -0.9 || (i >= 0 && !!(b.mask & (1 << i)));
    if (Math.abs(m.x - x) + Math.abs(m.z - z) > 0.015 || Math.abs(m.r - r) > 0.03 || m.jy !== y) { m.r = normAngle(r); m.jy = y; world.moveEnt(m, x, z); }
    m.diving = dive; form(world, b, m, (i >= 0 ? looks(b, i) : b.st === 'down' ? JF.open : 0) | (y < -0.9 ? JF.under : 0));
  };
  at(b.head, b.x, b.z, b.y, b.look ?? b.r);
  for (const g of b.segs) {
    i = g.joint; let x, z, y;
    if (b.sq) [x, z] = b.sq[i], y = 0; else [x, z, y] = layAt(b.tr, b.s - JINE.first - JINE.gap * i);
    const d = Math.hypot(px - x, pz - z); at(g, x, z, y, d > 0.25 ? Math.atan2(px - x, pz - z) : g.r); px = x; pz = z;
  }
}

// ---------------------------------------------------------------- 공격
const go = (world, b, k, o = {}) => { b.move = k; b.st = 'move'; b.until = 0; tell(world, { s: 'go', k, at: world.now, ...o }); };
// 자리 안의 사람과 동료를 때린다. 동료는 닿기 직전에 몸을 빼기도 한다
function strikeIn(world, b, test, wait, pct, hit = new Set()) {
  if (wait > 0.45) later(world, b, wait - 0.36, () => { for (const e of bodies(world)) if (!e.isPlayer && test(e.x, e.z)) mateRoll(world, e, b); });
  later(world, b, wait, () => { for (const e of bodies(world)) if (!hit.has(e.id) && test(e.x, e.z)) { hit.add(e.id); hurt(world, b, e, pct); } });
}
const blast = (world, b, x, z, rad, pct) => { for (const e of bodies(world)) if (sq(e, x, z) < rad + 0.2) hurt(world, b, e, pct); };
function foeOf(world, b, wide = 2.1) {
  const l = bodies(world), front = l.filter((e) => Math.abs(normAngle(Math.atan2(e.x - b.x, e.z - b.z) - b.r)) < wide && sq(e, b.x, b.z) > 2.5), pl = front.filter((e) => e.isPlayer);
  return pl.length && Math.random() < 0.7 ? pick(pl) : pick(front.length ? front : l);
}
const DO = {
  bite(world, b, M, done, n = M.n[b.round]) {
    const aim = (i) => {
      const t = foeOf(world, b); if (!t) return done();
      const r = normAngle(b.r + clamp(normAngle(Math.atan2(t.x - b.x, t.z - b.z) - b.r), -2.1, 2.1)), x = b.x, z = b.z, s = Math.sin(r), c = Math.cos(r), warn = M.warn * (i ? 0.86 : 1);
      b.look = r; go(world, b, 'bite', { x: r2(x), z: r2(z), r: r2(r), w: warn, i });
      strikeIn(world, b, (ex, ez) => { const u = (ex - x) * s + (ez - z) * c, v = (ex - x) * c - (ez - z) * s; return u > -1 && u < M.len && Math.abs(v) < M.w / 2 + 0.3; }, warn, M.hurt);
      later(world, b, warn, () => { b.r = r; b.look = null; b.mode = 'dash'; b.dash = { left: M.go }; });
      later(world, b, warn + 0.45, () => (i + 1 < n ? aim(i + 1) : done()));
    };
    aim(0);
  },
  spit(world, b, M, done) {
    const n = M.n[b.round];
    for (let i = 0; i < n; i++) later(world, b, 0.35 + i * M.gap, () => {
      const l = bodies(world).sort((p, q) => !!q.isPlayer - !!p.isPlayer).slice(0, 9), pts = l.map((e) => [r2(e.x), r2(e.z)]);
      for (let k = 0; k < 3 + b.round; k++) { const a = rnd(0, TAU), d = rnd(3, 13), o = l.length ? pick(l) : b; pts.push([r2(o.x + Math.sin(a) * d), r2(o.z + Math.cos(a) * d)]); }
      go(world, b, 'spit', { pts, w: M.warn, i });
      strikeIn(world, b, (x, z) => pts.some((q) => Math.hypot(x - q[0], z - q[1]) < M.rad + 0.15), M.warn, M.hurt);
    });
    later(world, b, 0.35 + (n - 1) * M.gap + M.warn + 0.2, done);
  },
  stamp(world, b, M, done) {
    const live = b.segs.filter((g) => !g.diving), pts = live.map((g) => [r2(g.x), r2(g.z), r2(M.warn + g.joint * M.step), g.joint]), hit = new Set();
    go(world, b, 'stamp', { pts });
    for (const [x, z, t] of pts) strikeIn(world, b, (ex, ez) => Math.hypot(ex - x, ez - z) < M.rad + 0.15, t, M.hurt, hit);
    later(world, b, M.warn + JINE.n * M.step + 0.3, done);
  },
  coil(world, b, M, done) {
    const t = foeOf(world, b, 4) || b, d = Math.hypot(t.x - JINE.x, t.z - JINE.z), k = d > JINE.R - 9 ? (JINE.R - 9) / d : 1, x = JINE.x + (t.x - JINE.x) * k, z = JINE.z + (t.z - JINE.z) * k;
    const side = normAngle(Math.atan2(x - b.x, z - b.z) - b.r) > 0 ? -1 : 1;
    b.ring = { x, z, rad: M.rad, dir: side, swept: 0, need: Math.PI * 2 * M.rad * 0.9, late: world.now + 6500, done };
    b.mode = 'ring'; go(world, b, 'coil', { x: r2(x), z: r2(z) });
  },
  dig(world, b, M, done) {
    const n = M.n[b.round]; let i = 0;
    b.mode = 'under'; b.goal = clampIn(b.x + Math.sin(b.r) * 3, b.z + Math.cos(b.r) * 3); go(world, b, 'dig', { x: r2(b.x), z: r2(b.z) });
    const up = () => {
      const t = foeOf(world, b, 4); if (!t) { b.mode = 'under'; }
      const [x, z] = clampIn(t?.x ?? JINE.x, t?.z ?? JINE.z), wait = Math.max(M.warn, Math.hypot(x - b.x, z - b.z) / JINE.under + 0.15);
      b.goal = [x, z]; b.mode = 'under'; go(world, b, 'dig', { x: r2(x), z: r2(z), up: 1, w: r2(wait), i });
      strikeIn(world, b, (ex, ez) => Math.hypot(ex - x, ez - z) < M.rad + 0.2, wait, M.hurt);
      later(world, b, wait, () => {
        const c = Math.atan2(JINE.x - x, JINE.z - z) + rnd(-0.8, 0.8), last = ++i >= n;
        b.x = x; b.z = z; tell(world, { s: 'burst', x: r2(x), z: r2(z), r: r2(c) });
        hop(b, c, () => { if (last) later(world, b, 1.2, done); else { b.mode = 'under'; b.goal = [b.x, b.z]; later(world, b, 0.35, up); } }, !last);
      });
    };
    later(world, b, 1.5, up);
  },
  mist(world, b, M, done) {
    const a = rnd(0, TAU), d = rnd(4, 13), x = r2(JINE.x + Math.sin(a) * d), z = r2(JINE.z + Math.cos(a) * d), now = world.now;
    b.fog = { x, z, at: now, on: now + sec(M.warn), off: now + sec(M.warn + M.dur), tick: now + sec(M.warn) };
    go(world, b, 'mist', { x, z, on: b.fog.on, off: b.fog.off }); b.mistAt = now + 42000;
    leap(world, x, z, Math.atan2(b.x - x, b.z - z), 1, 'breath');
    for (const e of bodies(world)) if (!e.isPlayer) e.goTo = { x, z, r: M.rad - 1.6, until: b.fog.off };
    later(world, b, M.warn + 1.2, () => DO.bite(world, b, JMOVES.bite, done, M.bite));
  },
};
const clampIn = (x, z, r = JINE.R - 7) => { const d = Math.hypot(x - JINE.x, z - JINE.z); return d < r ? [x, z] : [JINE.x + ((x - JINE.x) / d) * r, JINE.z + ((z - JINE.z) / d) * r]; };
// 다 둘러쌌다: 조인다
function squeeze(world, b) {
  const C = b.ring, M = JMOVES.coil, now = world.now, ring = b.segs.map((g) => ({ a: Math.atan2(g.x - C.x, g.z - C.z), d: sq(g, C.x, C.z) }));
  b.sqz = { at: now, ring }; b.sq = b.segs.map((g) => [g.x, g.z]); b.touch = new Map();
  go(world, b, 'coil', { x: r2(C.x), z: r2(C.z), w: M.warn, rad: M.rad });
  strikeIn(world, b, (x, z) => Math.hypot(x - C.x, z - C.z) < M.to - 0.2, M.warn, M.hurt);
  later(world, b, M.warn + 0.5, () => { const f = C.done; loose(b); f(); });
}
function loose(b) {      // 조인 몸 그대로 다시 길을 잇는다
  if (!b.sq) return; const pts = [...b.sq].reverse(); b.tr = []; b.s = 0; let q = null;
  const tail = b.segs.at(-1), [x1, z1] = b.sq.at(-1), a = tail.r + Math.PI; b.tr.push([x1 + Math.sin(a) * 4, z1 + Math.cos(a) * 4, 0, 0]); q = b.tr[0];
  for (const [x, z] of [...pts, [b.x, b.z]]) { b.s += Math.max(0.01, Math.hypot(x - q[0], z - q[1])); q = [x, z, 0, b.s]; b.tr.push(q); }
  b.sq = b.sqz = null; b.ring = null;
}
function pinch(world, b, now) {
  const M = JMOVES.coil, k = clamp((now - b.sqz.at) / sec(M.warn), 0, 1), C = b.ring; if (!C) { loose(b); return; }
  const e = k * k; b.sqz.ring.forEach((q, i) => { const d = q.d + (M.to - q.d) * e; b.sq[i] = [C.x + Math.sin(q.a) * d, C.z + Math.cos(q.a) * d]; });
  for (const t of bodies(world)) for (const g of b.segs) if (!g.diving && sq(t, g.x, g.z) < 1.35 && now > (b.touch.get(t.id) || 0)) { b.touch.set(t.id, now + 900); hurt(world, b, t, M.touch); }
}

function choose(b, now) {
  if (!b.bag.length) { b.bag = Object.values(JMOVES).filter((m) => m.ph <= b.round && m.id !== 'mist').map((m) => m.id); if (b.round >= JMOVES.mist.ph) b.bag.push('mist'); for (let i = b.bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b.bag[i], b.bag[j]] = [b.bag[j], b.bag[i]]; } if (b.bag[0] === b.last) b.bag.push(b.bag.shift()); }
  let k = b.bag.shift(); if (k === 'mist' && (b.fog || now < b.mistAt)) k = 'spit';
  return (b.last = k);
}
export function jineCast(world, k) { const b = world.jine.b; if (!b || !DO[k] || b.st === 'down') return; cancel(world, b); loose(b); if (b.round < JMOVES[k].ph) b.round = JMOVES[k].ph; act(world, b, k); }
function act(world, b, k) { const M = JMOVES[k]; b.st = 'move'; b.until = 0; b.mode = 'still'; DO[k](world, b, M, () => rest(world, b, M.rest)); }

// ---------------------------------------------------------------- 안개
function fogOff(world, b) { if (!b.fog) return; b.fog = null; tell(world, { s: 'clear' }); for (const e of bodies(world)) e.goTo = null; }
function fog(world, b, now) {
  const F = b.fog, M = JMOVES.mist; if (now > F.off) return fogOff(world, b);
  if (now < F.tick) return; F.tick = now + 1000;
  for (const e of bodies(world)) if (sq(e, F.x, F.z) > M.rad + 0.2) hurt(world, b, e, M.tick * (e.isPlayer ? 1 : 0.6), true);
}

// ---------------------------------------------------------------- 매 틱
export function jineTick(world, now, dt) {
  const b = world.jine?.b; if (!b) return;
  if (b.st === 'down' && now >= b.until) rouse(world, b, false);
  if (b.st === 'crawl' && now >= b.until) act(world, b, choose(b, now));
  else if (b.st === 'rest' && now >= b.until) crawl(world, b, rnd(2, 3.4));
  if (b.st === 'win' || b.st === 'flee') { if (b.st === 'flee' && b.y > DEEP) { b.mode = 'under'; b.goal = clampIn(b.x + Math.sin(b.r) * 4, b.z + Math.cos(b.r) * 4); } } else for (let i = 0; i < JINE.n; i++) {
    const m = 1 << i; if ((b.mask & m) && !(b.gone & m) && b.st !== 'down' && now >= b.back[i]) { b.mask &= ~m; const g = b.segs[i]; g.hp = g.mhp; tell(world, { s: 'back', i, id: g.id, hp: r2(g.hp), mhp: r2(g.mhp), mask: b.mask }); }
  }
  if (b.fog) fog(world, b, now);
  moveHead(world, b, now, dt);
  if (b.sqz) pinch(world, b, now);
  lay(world, b, now);
}

// ---------------------------------------------------------------- 1초마다
export function jineSecond(world, now) {
  const J = world.jine, T = jineTime(now); if (!J) return;
  for (const p of world.players.values()) {      // 싸움터에 들고 난 사람
    const on = !p.grid && !p.run && sq(p, JINE.x, JINE.z) < JINE.near + 14; if (on === !!p.jineIn) continue; p.jineIn = on;
    if (!on && p.helpN !== undefined) { p.helpN = undefined; syncBand(world, p); }
    if (on && J.b) world.send(p, { t: 'jine', ...state(J.b, now) });
  }
  if (J.b) return second(world, J.b, now);
  if (world.quiet && !J.auto) return;
  if (T.soon && J.said !== T.no) { J.said = T.no; world.sendAll({ t: 'jine', s: 'soon', at: T.at }); }
  if (T.open && J.over !== T.no) {
    if (J.called !== T.no) { J.called = T.no; world.sendAll({ t: 'jine', s: 'open', at: T.at, until: T.at + JINE.stay * 1000 }); }
    if (fighters(world).some((p) => inJine(p.x, p.z, 2))) startJine(world, T.no);
  }
}
function second(world, b, now) {
  const list = here(world), n = list.length;
  for (const p of list) {
    if (!p.dead) partOf(b, p).sec++;
    const k = helpersOf(n); if (p.helpN !== k) { p.helpN = k; syncBand(world, p); }
  }
  if (b.u !== undefined && b.head.mhp) rescale(world, b);
  if (b.st === 'win' || b.st === 'flee') return;
  b.empty = n ? 0 : b.empty + 1;
  if (b.empty > 30) { cancel(world, b); return clearAll(world, b); }      // 모두 떠났다. 시간 안에 누가 오면 처음부터 다시 나온다
  if (now - b.at > JINE.limit * 1000) finish(world, b, false);
}
// 싸움터에서 쓰러졌으면 그 곁에서 일어난다
export const jineRise = (world, p) => { if (!world.jine?.b || !inJine(p.x, p.z, 14)) return null; const a = Math.atan2(p.x - JINE.x, p.z - JINE.z), d = JINE.R + 3; return { x: JINE.x + Math.sin(a) * d, z: JINE.z + Math.cos(a) * d, r: a + Math.PI }; };

// ---------------------------------------------------------------- 가고 돌아오기
export function handleJine(world, p, msg) {
  const now = world.now, no = (t) => world.sys(p, t, 'warn');
  if (msg.a === 'back') {
    const q = p.jineRet; if (!q || p.run || p.grid || p.dead || world.jine.b && inJine(p.x, p.z, 6)) return;
    p.jineRet = null; world.teleport(p, q[0], q[1], q[2]); return world.send(p, { t: 'jine', s: 'home' });
  }
  if (msg.a !== 'go') return;
  if (p.lv < JINE.lv) return no(`레벨 ${JINE.lv}부터 함께 싸울 수 있습니다.`);
  if (p.run || p.grid) return no('하던 일을 마치고 나와야 갈 수 있습니다.');
  if (p.dead || p.duel || p.carry) return no(p.carry ? '짐을 내려놓고 오세요.' : '지금은 갈 수 없습니다.');
  if (now - p.lastCombatAt < 5000) return no('싸우는 중에는 갈 수 없습니다.');
  const T = jineTime(now); if (!world.jine.b && !T.soon && !(T.open && world.jine.over !== T.no) && p.role !== 'admin') return no('아직 때가 아닙니다. 지네는 한 시간마다 나타납니다.');
  if (inJine(p.x, p.z, 6)) return;
  const from = backPoint(p); p.jineRet = [from.x, from.z, from.r];
  const a = Math.atan2(JINE.toad[0], JINE.toad[1]) + rnd(-0.3, 0.3), d = JINE.R + 2;
  world.teleport(p, JINE.x + Math.sin(a) * d, JINE.z + Math.cos(a) * d, a + Math.PI);
  world.send(p, { t: 'jine', s: 'here', ret: 1 });
}

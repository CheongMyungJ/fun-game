// 짐수레 무역길(shared/caravan.js): 짐을 싣고 떠나, 길에서 만나는 일을 겪고, 닿으면 남은 짐의 상태만큼 값을 준다
//   p.van 저장되는 것(가던 길 trip 포함), p.vt 길 위에 있는 동안의 것 { t trip, w 길, L 돌과 웅덩이, E 만날 일, i 수레(내렸을 때 서 있는 기물), ev 지금 겪는 일, foes, sta 소의 기운, trot, cover, rain, guest, guard }
//   → { t:'van', a:'go', s, id, wild, load } { a:'cover' } { a:'ans', k } { a:'push', d } { a:'back' } { a:'quit' } { a:'ox', k } { a:'name', n }      ← { t:'van', s: … } (protocol.js)
//   수레는 말처럼 탄다: p.ride = { van: 1, look }. 타고 내리기는 horse.js 가 여기로 넘긴다
import { VAN, RANKS, OXEN, STOPS, LANDS, ROUTE, TRAITS, GUESTS, FINDS, OX_CARE, BUMPS, PUSHES, DEPOTS, EVENTS, NAME_RE, depotsOf, goodOf, outOf, wayOf, spotOn, onWay, bumpsOf, eventsOf, dealOf, priceMul, creditOf, foeLv, vanSpeed, joltOf, tollOf, trotSec, rankOf, rollVan, vanCode, pushAt, inTime } from '../../shared/caravan.js';
import { MONSTERS, scaleDef } from '../../shared/monsters.js';
import { RIDDLES } from '../../shared/quests.js';
import { RUN_SPEED } from '../../shared/constants.js';
import { deckAt } from '../../shared/world.js';
import { hourXp } from '../../shared/pace.js';
import { weatherAt } from '../../shared/weather.js';
import { distToSegment, clamp } from '../../shared/noise.js';
import { josa } from '../../shared/josa.js';
import { nameProblem } from '../filter.js';
import { createMonster, removeMonster, engage, spotNear, stepToward, monsterOk } from './monsters.js';
import { createPawn, removePawn } from './pawns.js';
import { partyOf, partyPlayers } from './party.js';
import { releaseForm } from './form.js';
import { dismount } from './horse.js';
import { stopLife, addLifeXp } from './life.js';
import { addXp } from './rewards.js';
import { questCredit } from './quests.js';
import { countDeed } from './deeds.js';
import { isInt } from './util.js';

const say = (world, p, o) => world.send(p, { t: 'van', ...o });
const no = (world, p, text) => world.sys(p, text, 'warn');
const loadOut = (t) => t.load.map((q) => [q.id, Math.round(q.c)]);
const cond = (world, p, V, more) => say(world, p, { s: 'load', l: loadOut(V.t), sta: Math.round(V.sta * 100) / 100, sec: Math.round(V.t.sec), ...more });
const soft = (p) => RANKS[rankOf(p.van.c)].soft;
const landOf = (t) => STOPS[t.from].land;
const toOf = (t) => (ROUTE[t.id].a === t.from ? ROUTE[t.id].b : ROUTE[t.id].a);
const lookOf = (p, V) => vanCode(p.van, V.t.load, V.cover, V.guest?.g.look);

// ---------------------------------------------------------------- 길 위의 것 세우기·거두기
function open(p) {
  const t = p.van.trip, w = wayOf(t.id, t.from, t.wild), dear = t.dear;
  return { t, w, L: bumpsOf(t.id, t.from, t.wild, t.seed), hit: new Set(), E: eventsOf(t.id, t.from, t.wild, t.seed, dear), cart: null, ev: null, foes: new Set(), sta: 1, trot: false, cover: 0, rain: 0, guest: null, guard: new Map(), v: 0, at: 0, off: 0, sent: '' };
}
const hudOf = (V) => ({ d: Math.round(V.t.d), i: V.t.i });
// 들어왔다: 가던 길이 있으면 수레가 그 자리에 서 있다
export function vanJoin(world, p) { if (!p.van.trip) return; p.vt = open(p); world.vans.set(p.id, p); standCart(world, p); }
export function vanLeave(world, p) { const V = p.vt; if (!V) return; if (p.ride?.van) place(V, p); p.ride = p.ride?.van ? null : p.ride; scatter(world, V); if (V.cart) removePawn(world, V.cart); V.cart = null; world.vans.delete(p.id); p.vt = null; }
const place = (V, p) => { V.t.x = p.x; V.t.z = p.z; V.t.r = p.r; };
function standCart(world, p) { const V = p.vt; if (V.cart) return; V.look = lookOf(p, V); V.cart = createPawn(world, { kind: 'e', type: 'van', name: `${p.name}의 수레`, look: V.look, x: V.t.x, z: V.t.z, r: V.t.r, hp: 100, lv: p.lv, safe: true, bait: false, owner: p.id }); }
function scatter(world, V) { for (const m of [...V.foes]) { m.van = null; removeMonster(world, m); } V.foes.clear(); }
// 짐이나 거적이나 길손이 바뀌면 모습도 바뀐다
function restyle(world, p) { const V = p.vt, look = lookOf(p, V); if (look === V.look) return; V.look = look; if (p.ride?.van) { p.ride.look = look; world.sendNear(p, { t: 'ride', id: p.id, h: look, up: 1 }); } else if (V.cart) { V.cart.look = look; world.sendNear(V.cart, { t: 'van', s: 'look', id: V.cart.id, h: look }); } }

// horse.js 가 부른다: 오르기. 수레 곁이 아니면 false(말을 부른다)
export function vanMount(world, p) {
  const V = p.vt; if (!V || !V.cart || p.run || p.grid || Math.hypot(p.x - V.t.x, p.z - V.t.z) > VAN.reach + 0.8) return false;
  if (p.dead || p.duel || p.stunUntil > world.now) return true; if (p.carry) { no(world, p, '들고 있는 짐을 내려놓고 오르세요.'); return true; }
  if (V.foes.size) { no(world, p, '산적을 물리친 뒤에 오르세요!'); return true; } if (V.ev?.k === 'stuck') { no(world, p, '바퀴가 빠져 있습니다. 뒤에서 밀어 주세요.'); return true; }
  seatUp(world, p); return true;
}
function seatUp(world, p) {
  const V = p.vt; if (p.form) releaseForm(world, p, 'act'); stopLife(world, p, ''); if (p.ride) dismount(world, p, 'act'); if (V.cart) { removePawn(world, V.cart); world.sendNear(V.cart, { t: 'leave', ids: [V.cart.id] }); V.cart = null; }
  world.teleport(p, V.t.x, V.t.z, V.t.r); V.look = lookOf(p, V); V.trot = false; V.v = 0; V.at = world.now; p.ride = { van: 1, look: V.look }; p.emo = null;
  world.sendNear(p, { t: 'ride', id: p.id, h: V.look }); cond(world, p, V, { on: 1, ...hudOf(V) });
}
// horse.js 의 dismount 가 부른다: 수레는 그 자리에 선다
export function vanDown(world, p) { const V = p.vt; if (!V) return; place(V, p); V.trot = false; standCart(world, p); }
export const vanRate = (p) => { const V = p.vt; return !V || V.ev?.hold ? 0 : vanSpeed({ n: V.t.load.length, trot: V.trot, cover: V.cover }); };
// 이랴!
export function vanTrot(world, p) { const V = p.vt; if (!V || V.ev?.hold) return; if (V.trot) V.trot = false; else if (V.sta < 0.2) return; else V.trot = true; cond(world, p, V, { trot: V.trot ? 1 : 0 }); }

// ---------------------------------------------------------------- 손님의 말
export function handleVan(world, p, msg) {
  const V = p.vt;
  switch (msg.a) {
    case 'go': return go(world, p, msg);
    case 'ox': if (Object.hasOwn(OXEN, msg.k) && rankOf(p.van.c) >= OXEN[msg.k].rank) { p.van.ox = msg.k; if (V) restyle(world, p); sync(world, p); } return;
    case 'name': { const n = typeof msg.n === 'string' ? msg.n.trim() : ''; const why = !NAME_RE.test(n) ? '소 이름은 한글이나 영문, 숫자 여섯 자까지입니다.' : nameProblem(n); if (why) return no(world, p, why); p.van.name = n; return sync(world, p); }
    default: break;
  }
  if (!V || p.dead) return;
  switch (msg.a) {
    case 'cover': if (!p.ride?.van && Math.hypot(p.x - V.t.x, p.z - V.t.z) > VAN.reach + 2) return; V.cover = V.cover ? 0 : 1; restyle(world, p); return cond(world, p, V, { cover: V.cover });
    case 'ans': return answer(world, p, V, msg.k);
    case 'push': return push(world, p, V, msg.d);
    case 'back': return goBack(world, p, V);
    case 'quit': return quit(world, p, V);
    default:
  }
}
const sync = (world, p) => { say(world, p, { s: 'set', v: p.van }); world.savePlayer(p); };

function go(world, p, msg) {
  if (p.van.trip) return no(world, p, '이미 길을 떠난 수레가 있습니다.');
  if (p.lv < VAN.lv) return no(world, p, `레벨 ${VAN.lv}부터 수레를 몰 수 있습니다.`);
  if (p.run || p.grid || p.dead || p.duel || p.carry || p.play || p.ftRun) return no(world, p, p.carry ? '들고 있는 짐을 내려놓고 오세요.' : '지금은 떠날 수 없습니다.');
  if (typeof msg.s !== 'string' || !Object.hasOwn(STOPS, msg.s)) return; const o = outOf(msg.s).find((q) => q.id === msg.id); if (!o) return;
  if (!DEPOTS.some((d) => d.s === msg.s && Math.hypot(d.x - p.x, d.z - p.z) < 9)) return no(world, p, '짐터에 더 가까이 가세요.');
  const S = STOPS[msg.s], wild = msg.wild ? 1 : 0, slots = RANKS[rankOf(p.van.c)].slots;
  if (!Array.isArray(msg.load) || !msg.load.length || msg.load.length > slots || msg.load.some((id) => !S.goods.some((g) => g.id === id))) return;
  const load = msg.load.map((id) => { const q = dealOf(id, o.id, msg.s, wild); return { id, c: 100, cost: q.cost, gain: q.gain }; }), cost = load.reduce((a, q) => a + q.cost, 0);
  if (p.gold < cost) return no(world, p, `짐값이 ${cost - p.gold}냥 모자랍니다.`);
  p.gold -= cost; world.sendGold(p); rollVan(p.van, world.now);
  const w = wayOf(o.id, msg.s, wild), [x, z, r] = spotOn(w, 4);
  p.van.trip = { id: o.id, from: msg.s, wild, seed: Math.floor(Math.random() * 2 ** 31), x, z, r, d: 4, i: 0, load, n0: load.length, pay: cost, sec: 0, clear: 0, dear: load.some((q) => goodOf(q.id).k === 'd') ? 1 : 0 };
  p.vt = open(p); world.vans.set(p.id, p); if (p.ride) dismount(world, p, 'act'); say(world, p, { s: 'go', v: p.van }); seatUp(world, p); p.graceUntil = world.now + 2500; world.savePlayer(p);
}
function goBack(world, p, V) {
  if (!V.cart || p.run || p.grid || p.duel || p.carry || p.play || p.ftRun) return no(world, p, '지금은 수레로 돌아갈 수 없습니다.');
  if (world.now - p.lastCombatAt < 4000) return no(world, p, '싸움을 마친 뒤에 돌아가세요.');
  const a = V.t.r + Math.PI / 2; world.teleport(p, V.t.x + Math.sin(a) * 2, V.t.z + Math.cos(a) * 2, V.t.r); p.graceUntil = world.now + 2500;
}
function quit(world, p, V) {
  const back = Math.round(V.t.load.reduce((a, q) => a + q.cost * VAN.quit * (q.c / 100), 0)); close(world, p); if (back) { p.gold += back; world.sendGold(p); } say(world, p, { s: 'quit', back, v: p.van }); world.savePlayer(p);
}
// 길을 마친다(다 왔거나 그만두었거나)
function close(world, p) { const V = p.vt; scatter(world, V); if (p.ride?.van) { p.ride = null; world.sendNear(p, { t: 'ride', id: p.id, h: '', why: 'van' }); p.budget = Math.min(p.budget, 8); } if (V.cart) { removePawn(world, V.cart); world.sendNear(V.cart, { t: 'leave', ids: [V.cart.id] }); } world.vans.delete(p.id); p.vt = null; p.van.trip = null; }

// ---------------------------------------------------------------- 몰기
// 덜컹. 짐마다 성질에 따라 상한다
function jolt(world, p, V, hurt, v, more) { const k = soft(p); let any = false; for (const q of V.t.load) { const d = joltOf(hurt, goodOf(q.id).k, k, v); if (d > 0.05) { q.c = Math.max(0, q.c - d); any = true; } } cond(world, p, V, { ...more, any: any ? 1 : 0 }); }
export function vanMoved(world, p, d) {
  const V = p.vt; if (!V) return; const t = V.t, now = world.now, sec = Math.max(0.03, (now - V.at) / 1000), x0 = t.x, z0 = t.z; V.at = now; V.v += (clamp(d / sec, 0, 10) - V.v) * Math.min(1, sec * 6);
  place(V, p); const [at, off] = onWay(V.w, p.x, p.z, t.d); t.d = at;
  if (V.ev?.hold) { if (Math.hypot(p.x - V.ev.x, p.z - V.ev.z) > 9) { world.teleport(p, V.ev.x, V.ev.z, t.r); t.d = V.ev.d; } return; }
  const party = partyOf(world, p); if (party) for (const q of partyPlayers(party)) if (q !== p && !q.dead && Math.hypot(q.x - p.x, q.z - p.z) < VAN.guard) V.guard.set(q.charId, (V.guard.get(q.charId) || 0) + d);
  if (off > VAN.road && V.v > VAN.calm) { V.off += d; if (V.off > 7) { V.off = 0; jolt(world, p, V, 1.4, V.v, { bump: 'off' }); } }
  if (!t.clear) for (let i = 0; i < V.L.length; i++) {
    const b = V.L[i]; if (Math.abs(b.d - at) > 12 || V.hit.has(i) || distToSegment(b.x, b.z, x0, z0, p.x, p.z) > BUMPS[b.k].r) continue; V.hit.add(i);
    if (b.k === 'grass') { V.sta = Math.min(1, V.sta + 0.35); cond(world, p, V, { bump: 'grass', i }); } else if (V.v > VAN.calm) jolt(world, p, V, BUMPS[b.k].hurt, V.v, { bump: b.k, i });
  }
  if (V.guest && at >= V.guest.d && deckAt(p.x, p.z, 3) === -Infinity) guestOff(world, p, V);
  if (V.ev) return; const e = V.E[t.i]; if (e && at >= e.d) return begin(world, p, V, e);
  if (at >= V.w.len - VAN.end) arrive(world, p, V);
}
export function updateVans(world, now, dt) { for (const p of world.vans.values()) { try { tick(world, p, p.vt, now, dt); } catch (e) { world.fail('짐수레', e); } } }
function tick(world, p, V, now, dt) {
  const t = V.t, ride = !!p.ride?.van; if (ride && !V.ev && t.d > 4.6) t.sec += dt;
  if (V.trot) { V.sta = Math.max(0, V.sta - (p.mv ? dt / trotSec(p.van.b) : 0)); if (V.sta <= 0) { V.trot = false; cond(world, p, V, { trot: 0 }); } } else if (V.sta < 1) V.sta = Math.min(1, V.sta + dt / VAN.rest);
  // 비: 소나기를 만났거나 정말로 비·눈이 오는 곳이면 젖는 짐이 상한다
  const near = ride || Math.hypot(p.x - t.x, p.z - t.z) < 60, w = weatherAt(world.front, t.x, t.z), fall = now < V.rain ? 1 : w.k === 'rain' || w.k === 'snow' ? 0.45 * w.v : 0;
  if (fall && !V.cover && !V.ev?.hold && near && !p.dead && !p.run) for (const q of t.load) q.c = Math.max(0, q.c - 1.25 * fall * TRAITS[goodOf(q.id).k].wet * dt);
  if (now >= (V.next || 0)) { V.next = now + 700; const s = loadOut(t).join(); if (s !== V.sent) { V.sent = s; cond(world, p, V, fall && !V.cover && !V.ev?.hold ? { wet: 1 } : null); } if (ride) world.markMoved?.(p); }
  if (V.ev?.k === 'foe') {
    if (p.dead) return robbed(world, p, V);
    for (const m of [...V.foes]) if (m.dead || m.gone) V.foes.delete(m); else if (m.state === 'return' || m.state === 'idle') { if (Math.hypot(p.x - m.x, p.z - m.z) < 60 && !p.away) { m.state = 'idle'; engage(world, m, p, true); } else { V.foes.delete(m); removeMonster(world, m); } }
    if (!V.foes.size) foeDone(world, p, V);
  }
}

// ---------------------------------------------------------------- 길에서 만나는 일
function begin(world, p, V, e) {
  const t = V.t, land = landOf(t); V.trot = false; V.ev = { k: e.k, v: e.v, at: world.now, x: p.x, z: p.z, d: t.d, hold: e.k !== 'rain' && e.k !== 'foe', n: 0 };
  switch (e.k) {
    case 'foe': return ambush(world, p, V, { chief: (e.v % 5 === 0 && t.wild) || (t.dear && e.v % 3 === 0) });
    case 'rain': V.rain = world.now + 48000; say(world, p, { s: 'ev', k: 'rain', until: V.rain }); return end(world, p, V);
    case 'stuck': dismount(world, p, 'act'); V.ev.at = world.now + 900; return say(world, p, { s: 'ev', k: 'stuck', at: V.ev.at, seed: e.v, n: 0, of: mates(world, p, V) ? PUSHES - 1 : PUSHES });
    case 'guest': return say(world, p, { s: 'ev', k: 'guest', v: e.v % GUESTS.length });
    case 'toll': return say(world, p, { s: 'ev', k: 'toll', c: tollOf(p.lv, land) });
    case 'ox': return say(world, p, { s: 'ev', k: 'ox', v: e.v % OX_CARE.length });
    case 'find': return say(world, p, { s: 'ev', k: 'find', v: e.v % FINDS.length });
    default: return end(world, p, V);
  }
}
const mates = (world, p, V) => { const t = partyOf(world, p); return (p.band?.length || 0) > 0 || (t && partyPlayers(t).some((q) => q !== p && Math.hypot(q.x - V.t.x, q.z - V.t.z) < 14)); };
// 한 가지 일을 마쳤다. text 는 그 끝말, c 는 더해지는 신용
function end(world, p, V, o = {}) { V.t.i++; V.ev = null; if (o.c) V.t.bonus = (V.t.bonus || 0) + o.c; if (o.text) say(world, p, { s: 'evs', text: o.text, ok: o.bad ? 0 : 1, c: o.c || 0 }); cond(world, p, V, hudOf(V)); if (!V.t.load.length) return bare(world, p, V); restyle(world, p); return undefined; }
function bare(world, p) { close(world, p); say(world, p, { s: 'fail', v: p.van }); world.savePlayer(p); }

function answer(world, p, V, k) {
  const e = V.ev; if (!e?.hold || !isInt(k, 0, 3) || world.now < (e.wait || 0)) return; const t = V.t;
  if (e.k === 'guest') {
    const g = GUESTS[e.v % GUESTS.length]; if (k === 1) return end(world, p, V, g.good ? { text: `${josa(g.name, '을')} 두고 지나갑니다.` } : { text: `수상하다 싶어 지나쳤습니다. 뒤돌아보니 ${josa(g.name, '이')} 온데간데없습니다.`, c: 2 });
    V.guest = { g, d: Math.min(t.d + (g.good ? 120 : 75), V.w.len - VAN.end - 6) }; return end(world, p, V, { text: `${josa(g.name, '이')} 짐 위에 올라앉습니다.` });
  }
  if (e.k === 'find') {
    const f = FINDS[e.v % FINDS.length]; if (k === 1) return end(world, p, V, f.good ? { text: '남의 짐이니 그대로 두고 갑니다.', c: 1 } : { text: '미끼였습니다. 덤불 속에서 혀 차는 소리가 들립니다.', c: 2 });
    if (!f.good) { V.ev.k = 'foe'; V.ev.hold = false; return ambush(world, p, V, { text: '보따리에 손을 대자 숲에서 휘파람 소리가 납니다!' }); }
    if (t.load.length >= 7) return end(world, p, V, { text: '실을 자리가 없어 두고 갑니다.' });
    const S = STOPS[t.from], g = S.goods[e.v % S.goods.length]; t.load.push({ id: g.id, c: 90, cost: 0, gain: Math.round(dealOf(g.id, t.id, t.from, 0).gain * 0.6) }); return end(world, p, V, { text: `주운 보따리에 ${josa(g.name, '이')} 들어 있습니다. 함께 싣고 갑니다.` });
  }
  if (e.k === 'ox') {
    if (OX_CARE[k] === OX_CARE[e.v % OX_CARE.length]) { V.sta = 1; p.van.b++; return end(world, p, V, { text: `${josa(p.van.name, '이')} 기분 좋게 울고 다시 걷습니다. 기운이 가득 찼습니다.`, c: 1 }); }
    e.wait = world.now + 1800; e.n++; return say(world, p, { s: 'oxno', n: e.n });
  }
  if (e.k === 'toll') {
    if (k === 0) { const c = tollOf(p.lv, landOf(t)); if (p.gold < c) return no(world, p, '엽전이 모자랍니다.'); p.gold -= c; world.sendGold(p); return end(world, p, V, { text: '도깨비가 엽전을 깨물어 보더니 길을 비켜 줍니다.' }); }
    if (k === 1) { const R = RIDDLES[Math.floor(Math.random() * RIDDLES.length)], a = R.slice(1).map((s, i) => [Math.random(), s, i === 0]).sort((u, v) => u[0] - v[0]); e.ask = a.findIndex((v) => v[2]); e.k = 'quiz'; return say(world, p, { s: 'ask', q: R[0], a: a.map((v) => v[1]) }); }
    e.k = 'foe'; e.hold = false; return ambush(world, p, V, { gob: 1, text: '도깨비들이 방망이를 고쳐 쥡니다!' });
  }
  if (e.k === 'quiz') { if (k === e.ask) return end(world, p, V, { text: '도깨비들이 무릎을 치며 길을 비켜 줍니다.', c: 3 }); for (const q of t.load) q.c = Math.max(0, q.c - 9); return end(world, p, V, { text: '틀렸다! 도깨비들이 깔깔대며 수레를 한바탕 흔들고 갑니다.', bad: 1 }); }
  return undefined;
}
// 빠진 바퀴를 민다. d 는 물음이 뜬 뒤 민 때(ms)
function push(world, p, V, d) {
  const e = V.ev; if (e?.k !== 'stuck' || !isInt(d, 0, 60000) || Math.abs(world.now - e.at - d) > 1500 || Math.hypot(p.x - V.t.x, p.z - V.t.z) > 9 || d < (e.last || 0) + 350) return; e.last = d;
  const of = mates(world, p, V) ? PUSHES - 1 : PUSHES, ok = pushAt(d, e.v, e.n) > 0; if (ok) e.n++; else for (const q of V.t.load) if (goodOf(q.id).k === 'f') q.c = Math.max(0, q.c - 3);
  world.sendNear(p, { t: 'van', s: 'heave', id: p.id, ok: ok ? 1 : 0 }, p); say(world, p, { s: 'push', ok: ok ? 1 : 0, n: e.n, of }); if (e.n >= of) { V.t.i++; V.ev = null; say(world, p, { s: 'evs', ok: 1, text: '영차! 바퀴가 빠져나왔습니다.', c: 1 }); V.t.bonus = (V.t.bonus || 0) + 1; seatUp(world, p); }
}
function guestOff(world, p, V) {
  const g = V.guest.g, t = V.t; V.guest = null; restyle(world, p);
  if (g.good) {
    let c = 1; const o = { s: 'bye', g: g.id, text: `${g.name}: ${g.thanks}` };
    if (g.gift === 'gold') { const n = Math.max(20, Math.round(t.load.reduce((a, q) => a + q.gain, 0) * 0.15)); p.gold += n; world.sendGold(p); o.gold = n; } else if (g.gift === 'credit') c = 5; else if (g.gift === 'clear') { t.clear = 1; o.clear = 1; } else { V.sta = 1; p.van.b++; o.sta = 1; }
    V.t.bonus = (V.t.bonus || 0) + c; o.c = c; say(world, p, o); cond(world, p, V); return;
  }
  say(world, p, { s: 'bye', g: g.id, bad: 1, text: g.bad });
  if (g.harm === 'wet') { for (const q of t.load) q.c = Math.max(0, q.c - 30 * TRAITS[goodOf(q.id).k].wet); cond(world, p, V, { any: 1 }); return; }
  if (V.ev) return; V.ev = { k: 'foe', v: 1, at: world.now, x: p.x, z: p.z, hold: false, extra: 1 }; if (g.harm === 'steal') ambush(world, p, V, { fox: 1 }); else ambush(world, p, V, {});
}

// ---------------------------------------------------------------- 산적
function ambush(world, p, V, o) {
  const t = V.t, L = LANDS[landOf(t)], lv = foeLv(landOf(t), p.lv), party = partyOf(world, p), more = party ? partyPlayers(party).filter((q) => q !== p && !q.dead && Math.hypot(q.x - p.x, q.z - p.z) < VAN.guard).length : 0;
  dismount(world, p, 'act'); const n = o.fox ? 1 : (o.gob ? 3 : 3 + (t.wild ? 1 : 0)) + more, thief = o.gob ? 0 : o.fox ? 1 : 1 + (t.dear ? 1 : 0) + (more > 1 ? 1 : 0), a0 = t.r - 0.9 + Math.random() * 0.4;
  for (let i = 0; i < n + (o.chief ? 1 : 0); i++) {
    const boss = o.chief && i === n, id = o.gob ? 'dokkaebi' : o.fox ? 'fox' : boss ? 'bandit_chief' : i % 3 === 2 ? 'bandit_bow' : 'bandit', base = MONSTERS[id] || MONSTERS.bandit, d0 = scaleDef(base, lv, { hp: o.gob || o.fox ? 0.8 : 1 });
    const def = { ...d0, aggro: 40, leash: 90, tag: o.gob ? '길세 받는' : o.fox ? '둔갑한' : boss ? L.chief : i % 3 === 2 ? `${L.who} 활잡이` : L.who }; if (o.fox) { def.flee = false; def.speed = RUN_SPEED * 0.84; }
    const a = o.fox ? t.r + Math.PI : a0 + (i / Math.max(1, n)) * 1.9, far = o.fox ? 2.5 : 13 + Math.random() * 4, [x, z] = spotNear(def, t.x + Math.sin(a) * far, t.z + Math.cos(a) * far, 2.5), m = createMonster(world, def, x, z);
    m.van = V; m.vanP = p; m.awake = true; V.foes.add(m); engage(world, m, p, true); if (!boss && i < thief) { m.thief = 1; m.brain = thief_(world, p, V); if (o.fox) take(world, p, V, m); }
  }
  say(world, p, { s: 'ev', k: 'foe', n: V.foes.size, th: thief, text: o.text || '', gob: o.gob ? 1 : 0, chief: o.chief ? 1 : 0, fox: o.fox ? 1 : 0 });
}
// 짐 하나를 둘러멘다. 값나가는 것부터
function take(world, p, V, m) { const L = V.t.load; if (!L.length) return; let i = 0; for (let k = 1; k < L.length; k++) if (L[k].cost + L[k].gain > L[i].cost + L[i].gain) i = k; m.loot = L.splice(i, 1)[0]; m.lootAt = world.now; world.sendNear(m, { t: 'van', s: 'loot', id: m.id, g: goodOf(m.loot.id).k }); cond(world, p, V, { steal: m.id, g: m.loot.id }); restyle(world, p); }
// 도둑의 몸짓: 수레로 가서 짐을 메고 달아난다. 짐이 없으면 여느 산적처럼 싸운다
const thief_ = (world, p, V) => (m, now, dt) => {
  if (p.vt !== V || m.state === 'return') return false;
  if (!m.loot) {
    if (!V.cart || !V.t.load.length) return false; const d = Math.hypot(m.x - V.t.x, m.z - V.t.z); if (d > 2.6) { m.grab = 0; stepToward(world, m, V.t.x, V.t.z, m.def.speed, dt); return true; }
    if (!m.grab) { m.grab = now + 2000; m.hp0 = m.hp; m.r = Math.atan2(V.t.x - m.x, V.t.z - m.z); if (m.mv) { m.mv = 0; world.markMoved(m); } world.sendNear(m, { t: 'van', s: 'grab', id: m.id }); return true; }
    if (m.hp < m.hp0) { m.hp0 = m.hp; m.grab = Math.max(m.grab, now + 900); } if (now >= m.grab) { m.grab = 0; take(world, p, V, m); } return true;
  }
  if (Math.hypot(m.x - V.t.x, m.z - V.t.z) > VAN.lost || now - m.lootAt > 32000) { const g = m.loot; m.loot = null; V.foes.delete(m); m.van = null; removeMonster(world, m); cond(world, p, V, { lost: g.id }); return true; }
  const a = Math.atan2(m.x - p.x, m.z - p.z) + Math.sin(now * 0.0013 + m.id) * 0.5; for (const o of [0, 0.7, -0.7, 1.4, -1.4, 2.2, -2.2]) { const x = m.x + Math.sin(a + o) * 3, z = m.z + Math.cos(a + o) * 3; if (monsterOk(m.def, x, z, null)) { stepToward(world, m, x, z, Math.min(m.def.speed, RUN_SPEED * 0.84), dt); return true; } }
  return true;
};
// monsters.js 의 killMonster 가 부른다
export function vanKill(world, m) { const V = m.van, p = m.vanP; V.foes.delete(m); if (m.loot && p.vt === V) { m.loot.c = Math.max(0, m.loot.c - 6); V.t.load.push(m.loot); m.loot = null; cond(world, p, V, { back: 1 }); restyle(world, p); } }
function foeDone(world, p, V) { const x = V.ev.extra; if (x) V.t.i--; end(world, p, V, { text: '산적을 모두 물리쳤습니다. 다시 수레에 오르세요.', c: 3 }); }
// 싸우다 쓰러졌다: 값나가는 짐 하나를 더 빼앗기고 산적은 물러간다. 수레는 남는다
function robbed(world, p, V) { const L = V.t.load, x = V.ev.extra; let g = null; if (L.length) { let i = 0; for (let k = 1; k < L.length; k++) if (L[k].cost > L[i].cost) i = k; g = L.splice(i, 1)[0]; } scatter(world, V); if (x) V.t.i--; end(world, p, V, { text: g ? `산적이 ${josa(goodOf(g.id).name, '을')} 챙겨 달아났습니다. 일어나면 수레로 돌아갈 수 있습니다.` : '산적이 짐을 모두 털어 갔습니다.', bad: 1 }); }

// ---------------------------------------------------------------- 다 왔다
function arrive(world, p, V) {
  const t = V.t, to = toOf(t), v = p.van; rollVan(v, world.now); const paid = v.d < VAN.paid, k = paid ? 1 : 0.35, long = V.w.len / 450, soon = inTime(V.w.len, t.sec); if (V.guest) V.guest = null;
  const rows = t.load.map((q) => ({ id: q.id, c: Math.round(q.c), g: Math.round((q.cost + q.gain * k) * priceMul(q.c) + (soon ? q.gain * k * VAN.soon : 0)) })), gold = rows.reduce((a, q) => a + q.g, 0), cost = t.pay || t.load.reduce((a, q) => a + q.cost, 0), mean = t.load.reduce((a, q) => a + q.c, 0) / Math.max(1, t.n0) / 100;
  const was = rankOf(v.c), c = paid ? creditOf(t.id, t.from, t.wild, clamp(mean, 0.3, 1.15)) + (V.t.bonus || 0) + (soon ? 3 : 0) : 1, xp = paid ? Math.round(hourXp(p.lv) * 0.055 * long * (t.wild ? 1.25 : 1)) : 0;
  p.gold += gold; world.sendGold(p); v.c += c; v.n++; v.d++; v.b += 1; const now = rankOf(v.c), best = gold - cost > v.far; if (best) v.far = gold - cost; if (xp) addXp(world, p, xp); addLifeXp(world, p, 'trade', Math.round((paid ? 36 : 10) * long));
  // 호위한 동무들의 몫. 길의 3할은 함께 걸어야 한다
  const names = [], party = partyOf(world, p); if (party) for (const q of partyPlayers(party)) { if (q === p || q.dead || (V.guard.get(q.charId) || 0) < V.w.len * 0.3 || Math.hypot(q.x - p.x, q.z - p.z) > VAN.guard) continue; rollVan(q.van, world.now); names.push(q.name); const ok = q.van.g < VAN.paid; q.van.g++; const g = ok ? Math.round(Math.max(40, (gold - cost) * VAN.share)) : 0, e = ok ? Math.round(hourXp(q.lv) * 0.04 * long) : 0; if (g) { q.gold += g; world.sendGold(q); } if (e) addXp(world, q, e); countDeed(world, q, 'guard', 1); questCredit(world, q, 'van', 'guard', 1); say(world, q, { s: 'share', n: p.name, gold: g, xp: e }); world.savePlayer(q); }
  close(world, p); countDeed(world, p, 'van', 1); if (mean >= 0.95) countDeed(world, p, 'vansafe', 1); questCredit(world, p, 'van', to, 1);
  say(world, p, { s: 'end', to, wild: t.wild, rows, gold, cost, c, bonus: V.t.bonus || 0, xp, was, now, best: best ? 1 : 0, soon: soon ? 1 : 0, paid: paid ? 1 : 0, left: Math.max(0, VAN.paid - v.d), mates: names, v }); world.savePlayer(p);
}
// 관리자 명령 /van (admin.js)
export function vanCheat(world, p, a) {
  const v = p.van, V = p.vt; if (a[0] === 'c') { v.c = Math.max(0, Number(a[1]) | 0); return sync(world, p); } if (a[0] === 'r') { v.d = v.g = 0; return sync(world, p); }
  if (!V) {
    const R = ROUTE[a[0]] || ROUTE.naru, S = STOPS[R.a], d = depotsOf(R.a).find((q) => q.id === R.id), load = Array.from({ length: RANKS[rankOf(v.c)].slots }, (_, i) => S.goods[i % S.goods.length].id); p.gold += 20000; world.teleport(p, d.x, d.z + 1, d.r); return go(world, p, { s: R.a, id: R.id, wild: Number(a[1]) ? 1 : 0, load });
  }
  if (a[0] === 'end' || a[0] === 'd') { const [x, z, r] = spotOn(V.w, a[0] === 'end' ? V.w.len - 16 : Number(a[1]) || 0); if (!p.ride?.van) return no(world, p, '수레에 오른 뒤에 쓰세요.'); world.teleport(p, x, z, r); V.t.d = onWay(V.w, x, z)[0]; place(V, p); while (V.E[V.t.i] && V.E[V.t.i].d < V.t.d) V.t.i++; return cond(world, p, V, { on: 1, ...hudOf(V) }); }
  if (EVENTS.includes(a[0]) && p.ride?.van && !V.ev) return begin(world, p, V, { k: a[0], v: Number(a[1]) || 0 }); return no(world, p, `종류: ${EVENTS.join(', ')}, d, end`);
}

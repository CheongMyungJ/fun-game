// 요괴 길들이기: 부적을 붙여 벗으로 삼고, 한 마리를 데리고 다니며 함께 싸운다. 자료와 셈은 shared/pets.js
//   p.pets 저장되는 것, p.pal 곁에 나와 있는 요괴(pawns.js 의 'e' 이면서 pet 이 있다. 다치지 않고 아무도 노리지 않는다), p.taming 지금 길들이는 중인 요괴
//   { t:'pet', a:'open', id } → { s:'open' } → a:'give' 좋아하는 것 건네기 → a:'go' 붓 들기 → a:'draw' ×3 → s:'ok' | 'no'
//   드문 빛깔: 들판에 저절로 나온다(monsters.js). 쓰러지는 대신 잠시 지쳐 주저앉아, 자동사냥이 잡아 버리지 않는다
import { PETS, PET, PET_NAME, PET_AT, PET_ARTS, HUES, RARE, TAME, BOOK, SIZES, giveKind, giveGain, kindsOf, petArtK, petAtk, petFeed, petGift, petLv, petName, tameEase, tameGain, tameNo, tamePats, tameStart } from '../../shared/pets.js';
import { readSpot } from '../../shared/talisman.js';
import { RUN_SPEED } from '../../shared/constants.js';
import { ST_STEALTH, ST_STUN, ST_COMBAT, ST_BROKEN } from '../../shared/protocol.js';
import { inShape } from '../../shared/geom.js';
import { nameProblem } from '../filter.js';
import { josa } from '../../shared/josa.js';
import { dayKey } from '../../shared/daily.js';
import { createPawn, removePawn } from './pawns.js';
import { engage, killMonster, dropMonster } from './monsters.js';
import { rewardKill, giveItems } from './rewards.js';
import { recalc, addBuff } from './player.js';
import { countItem, removeItem, canAddAll } from './inventory.js';
import { questCredit } from './quests.js';
import { countDeed } from './deeds.js';
import { holdNear, unholdNear, handProblem } from './talisman.js';
import { releaseForm } from './form.js';
import { stopLife } from './life.js';
import { standUp } from './inn.js';
import { dismount } from './horse.js';
import { canStand, stepPawn, followPawn, jumpPawn, foesOf, haltPawn, mateHit, CRUMB } from './mates.js';
import { duoOpen } from './duo.js';
import { gridOf } from './aoi.js';
import { r2, clamp } from './util.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const has = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
export const petsOut = (p) => ({ ...p.pets, own: Object.fromEntries(Object.entries(p.pets.own).map(([id, o]) => [id, { ...o, xp: Math.round(o.xp * 10) / 10 }])) });
const send = (world, p) => { p.petsAt = 0; world.send(p, { t: 'pet', s: 'set', pets: petsOut(p) }); };
export const sendPets = send;
// 길들이는 법을 아는가: 묘한 할미의 부탁을 받았거나 마쳤다
export const canTame = (p) => !!p.pets.ok || 'yo1' in p.q.active || p.q.done.includes('yo1');
export const petMods = (p) => { const o = p.pal && p.pets.own[p.pal.pet], g = o && petGift(p.pal.pet, petLv(o.xp)); return g ? [g] : []; };

// ---------------------------------------------------------------- 길들이기
export function handlePet(world, p, msg) {
  const f = { open, give, go, draw, close: (w, q) => endTaming(w, q, 'quit'), on: takeOut, feed, hue, size, name: rename, claim }[msg.a];
  if (f) f(world, p, msg);
}
const WHY = { kind: '이 요괴는 부적을 붙여도 마음을 열지 않습니다.', elite: '기운이 너무 사나워 부적이 붙지 않습니다.', high: '아직 내 힘으로 달랠 수 없는 요괴입니다.', strong: '아직 기운이 팔팔합니다. 체력을 더 빼고 붙여 보세요.' };
function open(world, p, msg) {
  if (p.taming) return;
  const no = (why) => { world.send(p, { t: 'pet', s: 'shut' }); if (why) world.sys(p, why, 'warn'); };
  if (!canTame(p)) return no('아직 요괴를 길들일 줄 모릅니다. 범골 서쪽의 묘한 할미를 찾아가 보세요.');
  const m = world.monsters.get(msg.id), now = world.now;
  if (!m || m.dead || (m.grid || null) !== (p.grid || null) || p.run) return no();
  const why = handProblem(world, p); if (why) return no(why);
  if (m.tamer) return no('다른 사람이 달래고 있는 요괴입니다.');
  if (m.cross > now) return no('토라져서 이쪽을 보지 않습니다. 조금 있다가 다시 해 보세요.');
  if (dist(p, m) > TAME.reach + m.def.radius) return no('너무 멉니다. 조금 더 다가가세요.');
  const bad = m.tired ? tameNo(m.type, m.def.lv, 0, p.lv, false) : m.state === 'return' || m.run ? 'kind' : tameNo(m.type, m.def.lv, m.hp / m.mhp, p.lv, m.def.elite);
  if (bad) return no(WHY[bad]);
  if (p.form) releaseForm(world, p, 'act');
  stopLife(world, p, ''); standUp(world, p); dismount(world, p, 'act');
  p.parry = null; p.emo = null; p.mv = 0; p.r = Math.atan2(m.x - p.x, m.z - p.z); world.markMoved(p);
  const own = p.pets.own[m.type], T = { m, hp: m.hp, mind: tameStart(m.tired ? 0 : m.hp / m.mhp, p.lv, m.def.lv), i: 0, pats: tamePats(m.type, p.lv), gave: 0, on: false, until: now + TAME.offer * 1000 };
  p.taming = T; m.tamer = p.id; m.state = 'return'; m.cur = null; m.forced = -1; m.hazSeq++; m.mv = 0; m.diving = false; m.stunUntil = now + 60000; m.r = Math.atan2(p.x - m.x, p.z - m.z);
  world.setSt(m, m.st & ~(ST_STEALTH | ST_STUN | ST_BROKEN | ST_COMBAT)); world.markMoved(m);
  holdNear(world, p, now + TAME.offer * 1000);
  world.send(p, { t: 'pet', s: 'open', id: m.id, m: m.type, v: m.tint || 0, mind: T.mind, pats: T.pats, sec: TAME.offer, known: own ? 1 : 0, ease: r2(tameEase(p.lv, m.def.lv, !!own)) });
  world.sendNear(p, { t: 'petFx', id: p.id, g: m.id, s: 'on' }, p);
}
function give(world, p, msg) {
  const T = p.taming; if (!T || T.on || T.gave || !giveKind(msg.item) || countItem(p.inv, msg.item) < 1) return;
  removeItem(p.inv, msg.item, 1); world.sendInv(p);
  const v = giveGain(T.m.type, msg.item), like = v === TAME.like; T.gave = 1; T.mind = Math.min(TAME.full, T.mind + v);
  if (like && !p.pets.like[T.m.type]) { p.pets.like[T.m.type] = 1; send(world, p); }
  world.send(p, { t: 'pet', s: 'give', item: msg.item, like: like ? 1 : 0, v, mind: T.mind });
}
function go(world, p) {
  const T = p.taming; if (!T || T.on) return;
  T.on = true; sheet(world, p, T);
}
function sheet(world, p, T) {
  T.until = world.now + TAME.sec * 1000 + 600; holdNear(world, p, T.until);
  world.send(p, { t: 'pet', s: 'sheet', i: T.i, pat: T.pats[T.i], sec: TAME.sec, mind: T.mind });
}
function draw(world, p, msg) {
  const T = p.taming; if (!T || !T.on || p.dead) return;
  const pat = T.pats[T.i], read = readSpot(msg.p, pat);
  if (!read || read.id !== pat) return world.send(p, { t: 'pet', s: 'miss', k: read?.id });
  const v = tameGain(read.grade, p.lv, T.m.def.lv, !!p.pets.own[T.m.type]);
  T.mind = Math.min(TAME.full, T.mind + v); T.i++;
  world.sendNear(p, { t: 'petFx', id: p.id, g: T.m.id, s: 'tag', k: pat, r: read.grade }, p);
  world.send(p, { t: 'pet', s: 'tag', k: pat, g: read.grade, sc: read.score, v, mind: T.mind });
  questCredit(world, p, 'tal', pat, 1); countDeed(world, p, 'tal', 1);
  next(world, p, T);
}
function next(world, p, T) {
  if (T.mind >= TAME.full) return tamed(world, p, T);
  if (T.i >= TAME.sheets) return endTaming(world, p, 'no');
  sheet(world, p, T);
}
// 끝까지 마음을 열지 않았거나(no) 그만두었다(quit). 몬스터는 다시 덤빈다
export function endTaming(world, p, s = 'quit') {
  const T = p.taming; if (!T) return;
  p.taming = null; const m = T.m, now = world.now; unholdNear(world, p); p.drawAt = now + 600;
  if (!m.dead) {
    m.tamer = 0; m.stunUntil = 0;
    if (m.tired) { m.stunUntil = m.tired + 3000; m.hp = Math.max(1, m.hp); if (s === 'no') m.tired = Math.min(m.tired, now + 9000); }
    else { m.state = 'chase'; m.target = p.gone || p.dead ? 0 : p.id; m.gcd = now + 1100; if (s === 'no') m.cross = now + TAME.again * 1000; }
    world.sendNear(m, { t: 'petFx', id: p.id, g: m.id, s: 'off' }, p);
  }
  if (!p.gone) world.send(p, { t: 'pet', s: s === 'no' ? 'no' : 'shut', mind: T.mind });
}
function tamed(world, p, T) {
  const m = T.m, id = m.type, hue = m.tint || 0;
  p.taming = null; unholdNear(world, p); p.drawAt = world.now + 600; m.tamer = 0; m.stunUntil = 0;
  world.sendNear(m, { t: 'petFx', id: p.id, g: m.id, s: 'ok', v: hue }, p);
  dropMonster(world, m); rewardKill(world, m, p);      // 쓰러뜨린 것과 같은 보상
  const fresh = joinPet(world, p, id, hue);
  world.send(p, { t: 'pet', s: 'ok', id: m.id, m: id, v: hue, fresh: fresh.kind ? 1 : 0, hue: fresh.hue ? 1 : 0 });
}
// 벗이 된다. 이미 사귄 종류면 더 자라고, 처음 보는 빛깔이면 그 빛깔도 갖는다
export function joinPet(world, p, id, hue = 0) {
  const P = p.pets, was = P.own[id], bit = 1 << hue, kind = !was, newHue = !was || !(was.v & bit);
  P.ok = 1;
  if (kind) P.own[id] = { xp: 0, n: 1, v: bit, w: hue, z: 0, day: '', g: 0, nm: '' };
  else { was.n++; if (newHue) { was.v |= bit; was.w = hue; } }
  if (!P.on || kind) P.on = id;
  addPetXp(world, p, id, (kind ? 0 : PET.again) + (hue ? PET.rare : 0));
  questCredit(world, p, 'pet', id, 1); if (kind) countDeed(world, p, 'pet', 1); if (hue && newHue) countDeed(world, p, 'petHue', 1);
  send(world, p); syncPet(world, p);
  return { kind, hue: newHue };
}

// ---------------------------------------------------------------- 키우기와 요괴첩
export function addPetXp(world, p, id, v) {
  const o = p.pets.own[id]; if (!o || !(v > 0)) return;
  const was = petLv(o.xp); o.xp = Math.min(PET_AT.at(-1), o.xp + v); p.petsAt ||= world.now + 15000;
  const now = petLv(o.xp); if (now === was) return;
  send(world, p); world.send(p, { t: 'pet', s: 'up', m: id, lv: now }); questCredit(world, p, 'petlv', now, 1);
  if (p.pal?.pet === id) { tune(world, p.pal); recalc(p); world.sendStats(p); }
}
export function petKill(world, p, m) {
  if (!p.pal || p.lv - m.def.lv > 12) return;
  addPetXp(world, p, p.pal.pet, m.def.boss ? PET.boss : m.def.elite ? PET.elite : PET.kill);
}
function takeOut(world, p, msg) {
  if (msg.id && !has(p.pets.own, msg.id)) return;
  p.pets.on = msg.id || ''; send(world, p); syncPet(world, p);
}
function feed(world, p, msg) {
  const { id, item } = msg, o = has(p.pets.own, id) ? p.pets.own[id] : null, v = o && has(PETS, id) ? petFeed(id, item) : 0;
  if (!v || countItem(p.inv, item) < 1) return;
  const day = dayKey(world.now); if (o.day !== day) { o.day = day; o.g = 0; }
  if (o.g >= PET.perDay) return world.sys(p, `${josa(petName(p.pets, id), '은')} 배가 부릅니다. 내일 또 주세요.`, 'warn');
  removeItem(p.inv, item, 1); world.sendInv(p); o.g++;
  if (v === PET.like) p.pets.like[id] = 1;
  addPetXp(world, p, id, v); send(world, p);
  world.send(p, { t: 'pet', s: 'fed', m: id, like: v === PET.like ? 1 : 0, v }); questCredit(world, p, 'petfeed', id, 1);
}
function hue(world, p, msg) { const o = has(p.pets.own, msg.id) ? p.pets.own[msg.id] : null; if (!o || ![0, 1, 2, 3].includes(msg.w) || !(o.v & (1 << msg.w))) return; o.w = msg.w; reshape(world, p, msg.id); }
function size(world, p, msg) { const o = has(p.pets.own, msg.id) ? p.pets.own[msg.id] : null; if (!o || !SIZES[msg.z] || petLv(o.xp) < PET.size) return; o.z = msg.z; reshape(world, p, msg.id); }
function reshape(world, p, id) { send(world, p); if (p.pal?.pet === id) { dismiss(world, p.pal); p.pal = null; syncPet(world, p); } }
function rename(world, p, msg) {
  const o = has(p.pets.own, msg.id) ? p.pets.own[msg.id] : null, n = typeof msg.n === 'string' ? msg.n.trim() : '';
  if (!o) return;
  if (n) { if (!PET_NAME.test(n)) return world.sys(p, `이름은 한글·영문·숫자 1~${PET.nameMax}자입니다.`, 'warn'); const bad = nameProblem(n); if (bad) return world.sys(p, bad, 'warn'); }
  o.nm = n; reshape(world, p, msg.id);
}
function claim(world, p) {
  const b = BOOK[p.pets.got]; if (!b || kindsOf(p.pets) < b.n) return;
  const items = b.items.map(([id, n]) => ({ id, n })); if (!canAddAll(p.inv, items)) return world.sys(p, '가방에 빈 칸이 모자랍니다.', 'warn');
  p.pets.got++; const got = giveItems(world, p, items, '요괴첩을 채운 상'); p.gold += b.gold;
  world.send(p, { t: 'loot', items: got, gold: b.gold, xp: 0 }); world.sendGold(p); world.sendInv(p); send(world, p);
}

// ---------------------------------------------------------------- 드문 빛깔: 쓰러지는 대신 지쳐 주저앉는다
export function petTired(world, m, killer) {
  if (!m.tint || m.tired || m.run || !killer) return false;
  const near = [...world.players.values()].filter((p) => !p.gone && !p.dead && !p.run && Math.hypot(p.x - m.x, p.z - m.z) < 30 && canTame(p) && p.lv + 5 >= m.def.lv); if (!near.length) return false;
  m.hp = 1; m.tired = world.now + RARE.tired * 1000; m.state = 'return'; m.cur = null; m.forced = -1; m.hazSeq++; m.mv = 0; m.stunUntil = m.tired + 3000; m.tiredBy = killer.id; m.dmgBy.set(killer.id, m.mhp);
  world.setSt(m, m.st & ~(ST_STEALTH | ST_BROKEN | ST_COMBAT)); world.markMoved(m); world.sendHp(m);
  world.sendNear(m, { t: 'petFx', g: m.id, s: 'tired', dur: RARE.tired });
  for (const p of near) world.send(p, { t: 'pet', s: 'tired', id: m.id, m: m.type, v: m.tint, x: r2(m.x), z: r2(m.z) });
  return true;
}
function raresSecond(world, now) {
  for (const m of world.rares) {
    if (m.dead) { world.rares.delete(m); continue; }
    if (m.tired && now >= m.tired && !m.tamer) { const k = world.players.get(m.tiredBy); m.stunUntil = 0; m.state = 'chase'; killMonster(world, m, k && !k.gone ? k : null); continue; }
    for (const p of world.players.values()) {
      if (p.run || p.room || p.dead || Math.hypot(p.x - m.x, p.z - m.z) > RARE.see || p.petSaw?.has(m.id) || !canTame(p)) continue;
      (p.petSaw ||= new Set()).add(m.id); world.send(p, { t: 'pet', s: 'rare', id: m.id, m: m.type, v: m.tint, x: r2(m.x), z: r2(m.z) });
    }
  }
}

// ---------------------------------------------------------------- 데리고 다니기
function wanted(p) { return p.gone || p.room || (p.run && !p.run.dun && !p.run.gv && !p.run.eosa) || !has(p.pets.own, p.pets.on) ? '' : p.pets.on; }
function dismiss(world, e) {
  if (e.gone) return;
  world.sendNear(e, { t: 'leave', ids: [e.id] });
  gridOf(world, e).forNear(e.cell, (c) => { for (const q of c.players) q.known.delete(e.id); });
  removePawn(world, e);
}
export function clearPet(world, p) { if (p.pal) dismiss(world, p.pal); p.pal = null; }
export function syncPet(world, p) {
  const id = wanted(p), e = p.pal;
  if (e && !e.gone && e.pet === id && e.grid === (p.grid || null)) { if (dist(e, p) > 32) jumpPawn(world, e); return; }
  if (!e && !id) return;
  clearPet(world, p);
  if (id) {
    const o = p.pets.own[id];
    p.pal = createPawn(world, { kind: 'e', type: 'm:' + id, pet: id, p, name: petName(p.pets, id), tint: o.w, big: o.z, x: p.x, z: p.z, r: p.r, hp: 1, safe: true, bait: false, owner: p.id, grid: p.grid || null, run: p.run || null,
      slot: -1, side: 1, crumbs: [], lookAt: 0, clear: true, stuck: 0, seq: 0, busyUntil: 0, nextBasic: 0, artAt: world.now + 3000, foe: null, list: [], cds: {} });
    tune(world, p.pal); jumpPawn(world, p.pal);
  }
  recalc(p); if (p.known) world.sendStats(p);
}
function tune(world, e) { const p = e.p, l = petLv(p.pets.own[e.pet].xp); e.lv = p.lv; e.plv = l; e.atk = p.stats.atk * petAtk(l); }

export function updatePets(world, now, dt) {
  for (const p of world.players.values()) {
    const T = p.taming; if (T && now > T.until) { if (p.dead || p.gone || T.m.dead || !T.on) endTaming(world, p, 'quit'); else { T.i++; world.send(p, { t: 'pet', s: 'late', mind: T.mind }); next(world, p, T); } }
    const e = p.pal; if (!e) continue;
    const last = e.crumbs.at(-1); if (!last || Math.hypot(last[0] - p.x, last[1] - p.z) > CRUMB) { e.crumbs.push([p.x, p.z]); if (e.crumbs.length > 26) e.crumbs.shift(); }
    tick(world, e, now, dt);
  }
}
function tick(world, e, now, dt) {
  const p = e.p, A = PET_ARTS[PETS[e.pet].art];
  if (e.dash) { const k = e.dash; if (now >= k.to) e.dash = null; else { const x = e.x + Math.sin(k.r) * k.v * dt, z = e.z + Math.cos(k.r) * k.v * dt; if (canStand(e, x, z)) world.moveEnt(e, x, z); else e.dash = null; } }
  if (now >= (e.scanAt || 0)) {
    e.scanAt = now + 250; e.list = p.ride && !p.ride.van || p.dead ? [] : foesOf(world, e).filter((m) => !m.def.still || m.id === p.hitId);
    let best = null, bs = 1e9; for (const m of e.list) { const s = dist(e, m) - (m.id === p.hitId ? 7 : 0) - (m === e.foe ? 2 : 0); if (s < bs) { bs = s; best = m; } }
    e.foe = dist(e, p) > 18 ? null : best;
  }
  if (now < e.busyUntil) return;
  const m = e.foe, ok = m && !m.dead && !m.diving && m.state !== 'return' && m.state !== 'idle' && dist(m, p) < 20;
  if (now >= e.artAt && !p.dead && !p.gone && (A.need === 'hurt' ? p.hp < p.stats.mhp * 0.55 && now - p.lastCombatAt < 6000 && dist(e, p) < 12 : ok && (A.need === 'fight' || dist(e, m) - m.def.radius < A.far))) return art(world, e, A, ok ? m : null, now);
  if (!ok) return followPawn(world, e, now, dt);
  const gap = dist(e, m) - m.def.radius, face = Math.atan2(m.x - e.x, m.z - e.z);
  if (gap < 1.3) {
    if (now < e.nextBasic) return haltPawn(world, e, face);
    e.nextBasic = now + 1700 + Math.random() * 300; e.busyUntil = now + 480;
    act(world, e, 'b', m, face); hitLater(world, e, 0.24, () => [m], { mult: 1 }, 'pt_b');
    return;
  }
  const at = Math.atan2(e.x - m.x, e.z - m.z) + 0.25 * e.side, R = m.def.radius + 0.9;
  stepPawn(world, e, m.x + Math.sin(at) * R, m.z + Math.cos(at) * R, RUN_SPEED * 1.1, dt);
}
function act(world, e, k, m, r, o) { e.seq++; e.mv = 0; e.r = r; world.markMoved(e); world.sendNear(e, { t: 'petAct', id: e.id, k, x: r2(e.x), z: r2(e.z), r: r2(r), ...(m ? { g: m.id } : null), ...o }); }
function hitLater(world, e, sec, list, h, k) { const seq = e.seq; world.schedule(world.now + sec * 1000, () => { if (e.gone || e.seq !== seq) return; for (const m of list()) if (!m.dead) mateHit(world, e, m, h, k, e.x, e.z, e.r); }); }
function art(world, e, A, m, now) {
  const p = e.p, k = PETS[e.pet].art, K = petArtK(e.plv), r = m ? Math.atan2(m.x - e.x, m.z - e.z) : Math.atan2(p.x - e.x, p.z - e.z), alive = () => !e.gone && !p.gone && !p.dead;
  e.artAt = now + A.cd * 1000 * (0.92 + Math.random() * 0.2); e.busyUntil = now + 900;
  const around = (f) => () => (e.list || []).filter((o) => !o.dead && f(o));
  act(world, e, k, m, r, A.dur ? { dur: A.dur } : null);
  if (k === 'bite') { const d = Math.max(0, dist(e, m) - m.def.radius - 0.6); if (d > 0.3) e.dash = { r, v: d / 0.26, from: now, to: now + 260 }; hitLater(world, e, 0.34, () => [m], { mult: A.mult * K, kb: 0.8 }, 'pt_bite'); }
  else if (k === 'dash') { const x = e.x, z = e.z; e.dash = { r, v: A.len / 0.42, from: now, to: now + 420 }; hitLater(world, e, 0.3, around((o) => inShape({ shape: 'rect', len: A.len + 1, wid: A.wid }, x, z, r, o.x, o.z, o.def.radius)), { mult: A.mult * K, kb: 1.6 }, 'pt_dash'); }
  else if (k === 'breath') { const x = e.x, z = e.z; for (const t of [0.35, 0.65]) hitLater(world, e, t, around((o) => inShape({ shape: 'arc', range: A.range, angle: A.angle }, x, z, r, o.x, o.z, o.def.radius)), { mult: (A.mult * K) / 2 }, 'pt_breath'); }
  else if (k === 'stomp') hitLater(world, e, 0.45, around((o) => dist(o, e) < A.rad + o.def.radius), { mult: A.mult * K, slow: A.slow }, 'pt_stomp');
  else if (k === 'bind') hitLater(world, e, 0.35, () => [m], { mult: A.mult * K, stun: A.stun }, 'pt_bind');
  else if (k === 'steal') {
    hitLater(world, e, 0.3, () => [m], { mult: A.mult * K }, 'pt_steal');
    if (!m.picked && !p.run) { m.picked = true; const g = Math.round(((m.def.gold[0] + m.def.gold[1]) / 2) * A.gold * K); world.schedule(now + 420, () => { if (!alive() || g < 1) return; p.gold += g; world.sendGold(p); world.send(p, { t: 'pet', s: 'coin', id: e.id, n: g }); }); }
  } else if (k === 'charm') {
    hitLater(world, e, 0.35, () => [m], { mult: A.mult }, 'pt_charm'); const w = A.weak * K;
    world.schedule(now + 360, () => { if (m.dead || world.now < m.weakUntil && m.weakPct >= w) return; m.weakUntil = world.now + A.dur * 1000; m.weakPct = w; });
  } else if (k === 'howl') world.schedule(now + 300, () => { if (alive()) addBuff(world, p, { id: 'petHowl', name: A.name, atk: r2(A.atk * K) }, A.dur); });
  else if (k === 'shell') world.schedule(now + 250, () => { if (alive()) { p.petWard = world.now + A.dur * 1000; p.petWardK = A.guard * K; } });
  else if (k === 'heal') world.schedule(now + 500, () => { if (!alive()) return; p.hp = Math.min(p.stats.mhp, p.hp + p.stats.mhp * A.heal * K); world.sendVitals(p); world.sendHp(p); });
  if (e.plv >= PET.duo && m) duoOpen(world, p, e, m);
}
export const petCut = (world, p) => (world.now < (p.petWard || 0) ? 1 - p.petWardK : 1);

// 1초마다
export function petsSecond(world, now) {
  if (world.rares.size) raresSecond(world, now);
  for (const p of world.players.values()) {
    if (p.pal || p.pets.on) { syncPet(world, p); if (p.pal) tune(world, p.pal); }
    if (p.petsAt && now >= p.petsAt) send(world, p);
  }
}
// 관리자 시험용
export function setPet(world, p, id, lv, hue) { joinPet(world, p, id, hue); const o = p.pets.own[id]; o.xp = PET_AT[clamp(lv, 1, PET_AT.length) - 1]; p.pets.on = id; send(world, p); reshape(world, p, id); questCredit(world, p, 'petlv', petLv(o.xp), 1); }

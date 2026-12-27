// 볼거리: 가까이 가면 수첩에 적히고, 그 자리의 놀이를 한다. 규칙과 자리는 shared/sights.js
//   p.sg { s, day, d, b, n } 저장되는 것, p.play { k, … } 하고 있는 놀이 | null, p.sgAt 지금 서 있는 볼거리
//   world.sights { lamp: 꺼지는 때, by, pyre: 바친 수, fire: 꺼지는 때, castle: 높이, tide: 밀물 때, wish: [{ n, i }] }
//   → { t:'sight', a: 놀이 id, k?: 'go'|'end'|'ans'|'quit', … }      ← { t:'sight', s: … } (protocol.js)
import { SIGHTS, sightAt, PLAY, playNear, BOON, STARS_SAY, starOf, WISHES, WISH_KEEP, PYRE_COST, PYRE_NEED, PYRE_MS, PYRE_R, CASTLE_FULL, CASTLE_TAPS, TIDE_MS, KITE_SEC, kiteCap, BELL_N, BELL_FIRST, BELL_ROUNDS, STAR_N, STAR_LEAD, STAR_GAP, STAR_R, WIND_TO, rollSg, landFound, playSight } from '../../shared/sights.js';
import { PYRE, walkable, landNo } from '../../shared/world.js';
import { insideSolid } from '../../shared/collision.js';
import { FEST } from '../../shared/nm/spots.js';
import { ITEMS } from '../../shared/items.js';
import { FISH_RANK, isNight } from '../../shared/fishing.js';
import { msToDawn } from '../../shared/nightmarket.js';
import { xpShare } from '../../shared/formulas.js';
import { josa } from '../../shared/josa.js';
import { countItem, removeItem, removeFromSlot } from './inventory.js';
import { addXp, giveItems } from './rewards.js';
import { addBuff } from './player.js';
import { questCredit } from './quests.js';
import { festKite } from './festival.js';
import { countDeed } from './deeds.js';
import { stopLife } from './life.js';
import { standUp } from './inn.js';
import { dismount } from './horse.js';
import { tooFast } from './later.js';
import { isInt, isNum, r2 } from './util.js';

const FIRST = [['소원이', 0], ['너울', 8], ['맑음 할멈', 7], ['울림', 9], ['별 줍는 아이', 5]];
export const sightsInit = (world) => { world.sights = { lamp: 0, by: '', pyre: 0, fire: 0, castle: 6, tide: world.now + TIDE_MS, wish: FIRST.map(([n, i]) => ({ n, i })) }; };
export const sightsOut = (world) => { const w = world.sights; return { lamp: w.lamp, by: w.by, pyre: w.pyre, fire: w.fire, castle: w.castle, wish: w.wish }; };
const tellAll = (world, more) => world.sendAll({ t: 'sight', s: 'w', ...more });
const both = (world, p, m) => { world.send(p, m); world.sendNear(p, m, p); };
export const sendSg = (world, p) => world.send(p, { t: 'sight', s: 'me', sg: p.sg });
export const nightNow = (world) => isNight(world.dayTime(world.now));

// ---------------------------------------------------------------- 찾기
function pay(world, p, items, gold, xp) {
  p.gold += gold;
  world.send(p, { t: 'loot', items: items.length ? giveItems(world, p, items.map(([id, n]) => ({ id, n })), '볼거리에서 얻은 것') : [], gold, xp });
  world.sendGold(p); if (items.length) world.sendInv(p);
  if (xp) addXp(world, p, xp);
}
export function findSight(world, p, s) {
  if (p.sg.s.includes(s.id)) return false;
  p.sg.s.push(s.id);
  sendSg(world, p);
  world.send(p, { t: 'sight', s: 'found', id: s.id, n: p.sg.s.length });
  pay(world, p, [['essence', 2 + Math.floor(p.lv / 6)]], 60 + p.lv * 30, Math.round(xpShare(p.lv) * 0.02));
  countDeed(world, p, 'sight', p.sg.s.length);
  countDeed(world, p, 'sight' + s.land, landFound(p.sg, s.land));
  world.savePlayer(p);
  return true;
}

// ---------------------------------------------------------------- 놀이
const boon = (world, p, b) => addBuff(world, p, { id: 'sight', ...b }, b.min * 60);
// 놀이를 한 판 마쳤을 때: 하루 첫 판이면 선물을 준다
function played(world, p, k) {
  rollSg(p.sg, world.now);
  const first = !p.sg.d[k];
  p.sg.d[k] = (p.sg.d[k] || 0) + 1; p.sg.n++;
  if (first) pay(world, p, PLAY[k].day, 80 + p.lv * 32, Math.round(xpShare(p.lv) * 0.022));
  questCredit(world, p, 'play', k); countDeed(world, p, 'play', 1);
  sendSg(world, p);
}
function best(world, p, k, v) { if (v <= p.sg.b[k]) return false; p.sg.b[k] = v; countDeed(world, p, 'play_' + k, v); return true; }
export function endPlay(world, p, why = '') { if (!p.play) return; const k = p.play.k; p.play = null; both(world, p, { t: 'sight', s: 'off', id: p.id, k, why }); }
function begin(world, p, k, more) {
  p.play = { k, at: world.now, ...more };
  stopLife(world, p, ''); standUp(world, p); dismount(world, p, 'act');
}
const cost = (s) => ITEMS[s.id].price || 0;

// 별종: 차례를 하나씩 늘려 가며 들려준다. 같은 종이 세 번 잇따르지 않는다
function bellSeq(n) { const a = []; while (a.length < n) { const v = Math.floor(Math.random() * BELL_N); if (a.length > 1 && a.at(-1) === v && a.at(-2) === v) continue; a.push(v); } return a; }
function ring(world, p) { const g = p.play; g.seq = bellSeq(BELL_FIRST + g.r); g.at = world.now; world.send(p, { t: 'sight', s: 'bells', k: 'seq', r: g.r, seq: g.seq }); world.sendNear(p, { t: 'sight', s: 'chime', seq: g.seq }, p); }
function bellsOver(world, p) {
  const r = p.play.r; p.play = null;
  const top = best(world, p, 'bells', r);
  world.send(p, { t: 'sight', s: 'bells', k: 'end', r, best: p.sg.b.bells, top: top ? 1 : 0 });
  if (r > 0) played(world, p, 'bells'); else sendSg(world, p);
}
// 별똥별: 떨어질 자리와 때를 한꺼번에 정해 알려 주고, 닿는 순간에 그 자리에 있었는지 본다
export function starPlan() {
  const c = playSight('stars'), out = []; let [px, pz] = [c.x, c.z];
  for (let i = 0; i < STAR_N; i++) {
    let x = c.x, z = c.z;
    for (let k = 0; k < 60; k++) { const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * 12; x = r2(c.x + Math.sin(a) * d); z = r2(c.z + Math.cos(a) * d); const s = Math.hypot(x - px, z - pz); if (s > 3.6 && s < 9.6 && walkable(x, z) && !insideSolid(x, z, 0.5)) break; }
    out.push([x, z, Math.round((STAR_LEAD + 0.8 + i * STAR_GAP) * 1000)]); px = x; pz = z;
  }
  return out;
}
function starFall(world, p, g, i) {
  if (p.play !== g || p.gone) return;
  const [x, z] = g.list[i], ok = Math.hypot(p.x - x, p.z - z) <= STAR_R + 0.5;
  if (ok) g.got++;
  world.send(p, { t: 'sight', s: 'stars', k: 'hit', i, ok: ok ? 1 : 0, got: g.got });
  if (i < g.list.length - 1) return;
  p.play = null;
  const top = best(world, p, 'stars', g.got);
  world.send(p, { t: 'sight', s: 'stars', k: 'end', got: g.got, best: p.sg.b.stars, top: top ? 1 : 0 });
  if (g.got >= 3) played(world, p, 'stars'); else sendSg(world, p);
}

const DO = {
  lamp(world, p) {
    const w = world.sights;
    if (!nightNow(world)) return world.sys(p, '아직 날이 밝습니다. 등대는 밤에 켭니다.', 'warn');
    if (w.lamp > world.now) return world.sys(p, `이미 ${josa(w.by, '이')} 불을 켜 두었습니다. 오늘 밤은 환합니다.`, 'warn');
    w.lamp = world.now + msToDawn(world.dayTime(world.now)); w.by = p.name;
    tellAll(world, { lamp: w.lamp, by: w.by });
    for (const q of world.players.values()) if (landNo(q.z) === 0 && !q.run && !q.room) world.sys(q, q === p ? '범꼬리 등대에 불을 켰습니다. 온 바다가 환해집니다.' : `${josa(p.name, '이')} 범꼬리 등대에 불을 켰습니다. 오늘 밤은 바다가 환합니다.`, 'good');
    boon(world, p, BOON.lamp); played(world, p, 'lamp');
  },
  pyre(world, p) {
    const w = world.sights;
    if (w.fire > world.now) return world.sys(p, '달집이 활활 타고 있습니다. 곁에 서 있기만 해도 기운이 깃듭니다.', 'warn');
    if (countItem(p.inv, 'susu') < PYRE_COST) return world.sys(p, `붉은 수수가 ${PYRE_COST}개 있어야 합니다. 붉은 수수밭에서 거둘 수 있습니다.`, 'warn');
    if (tooFast(world, p, 'pyre', 6)) return;
    removeItem(p.inv, 'susu', PYRE_COST); world.sendInv(p);
    w.pyre++; both(world, p, { t: 'sight', s: 'offer', id: p.id });
    if (w.pyre >= PYRE_NEED) {
      w.pyre = 0; w.fire = world.now + PYRE_MS;
      for (const q of world.players.values()) if (landNo(q.z) === 2 && !q.run && !q.room) world.sys(q, '수숫골 앞 달집에 불이 붙었습니다! 불가에 서면 기운이 깃듭니다.', 'good');
    }
    tellAll(world, { pyre: w.pyre, fire: w.fire }); played(world, p, 'pyre');
  },
  sun(world, p) {
    if (tooFast(world, p, 'boon', 4)) return;
    both(world, p, { t: 'sight', s: 'boon', k: 'sun', id: p.id }); boon(world, p, BOON.sun);
    p.hp = Math.min(p.stats.mhp, p.hp + p.stats.mhp * 0.4); world.sendVitals(p); world.sendHp(p); played(world, p, 'sun');
  },
  whale(world, p) {
    if (tooFast(world, p, 'boon', 4)) return;
    both(world, p, { t: 'sight', s: 'boon', k: 'whale', id: p.id }); boon(world, p, BOON.whale); played(world, p, 'whale');
  },
  dial(world, p) {
    rollSg(p.sg, world.now);
    const i = starOf(p.sg.day, p.charId), o = STARS_SAY[i], first = !p.sg.d.dial;
    world.send(p, { t: 'sight', s: 'dial', i, first: first ? 1 : 0 });
    if (!first) return questCredit(world, p, 'play', 'dial');      // 오늘 이미 보았어도 부탁은 들어준 것으로 친다
    boon(world, p, { ...o, name: o.name, min: 60 }); played(world, p, 'dial');
  },
  wish(world, p, msg) {
    if (!isInt(msg.i, 0, WISHES.length - 1) || tooFast(world, p, 'wish', 3, 20000)) return;
    const w = world.sights.wish; w.push({ n: p.name, i: msg.i }); while (w.length > WISH_KEEP) w.shift();
    tellAll(world, { wish: w }); both(world, p, { t: 'sight', s: 'wish', id: p.id, i: msg.i });
    boon(world, p, BOON.wish); played(world, p, 'wish');
  },
  seal(world, p) {
    const i = p.inv.reduce((b, it, k) => (it && ITEMS[it.id].type === 'fish' && FISH_RANK[it.id] !== 2 && (b < 0 || cost(it) < cost(p.inv[b])) ? k : b), -1);
    if (i < 0) return world.sys(p, '나눠 줄 물고기가 없습니다. 한 마리 낚아 오세요. (전설의 물고기는 주지 않습니다)', 'warn');
    if (tooFast(world, p, 'seal', 5)) return;
    const id = p.inv[i].id; removeFromSlot(p.inv, i, 1); world.sendInv(p);
    both(world, p, { t: 'sight', s: 'seal', id: p.id, f: id });
    const r = Math.random(); if (r < 0.3) pay(world, p, [r < 0.04 ? ['pearl', 1] : ['clam', 1]], 0, 0);
    played(world, p, 'seal');
  },
  wind(world, p, msg) {
    const t = WIND_TO.find((o) => o.id === msg.to); if (!t) return;
    if (p.carry) return world.sys(p, '짐을 든 채로는 바람에 뜨지 못합니다.', 'warn');
    begin(world, p, 'wind', { to: t.id });
    const g = p.play, until = world.now + t.dur * 1000;
    p.pullUntil = until; p.stunUntil = Math.max(p.stunUntil, until); p.graceUntil = until + 2500;
    both(world, p, { t: 'sight', s: 'wind', id: p.id, x: t.x, z: t.z, dur: t.dur, h: t.h });
    world.schedule(until, () => {
      if (p.play !== g || p.gone || p.dead) return;
      p.play = null; world.teleport(p, t.x, t.z); played(world, p, 'wind');
    });
  },
  castle(world, p, msg) {
    if (msg.k === 'go') { begin(world, p, 'castle'); return both(world, p, { t: 'sight', s: 'on', id: p.id, k: 'castle' }); }
    if (msg.k !== 'end' || p.play?.k !== 'castle' || !isInt(msg.n, 0, CASTLE_TAPS)) return;
    if (world.now - p.play.at < msg.n * 350) return endPlay(world, p);
    endPlay(world, p);
    const w = world.sights, was = w.castle; w.castle = Math.min(CASTLE_FULL, w.castle + msg.n);
    if (w.castle !== was) tellAll(world, { castle: w.castle });
    if (msg.n > 0) played(world, p, 'castle');
    if (was < CASTLE_FULL && w.castle >= CASTLE_FULL) {
      const c = playSight('castle');
      for (const q of world.players.values()) if (Math.hypot(q.x - c.x, q.z - c.z) < 30 && !q.run && !q.room) { boon(world, q, BOON.castle); world.sys(q, '모래성을 다 쌓았습니다! 밀물이 들 때까지 우뚝 서 있을 것입니다.', 'good'); }
    }
  },
  kite(world, p, msg) {
    if (msg.k === 'go') { begin(world, p, 'kite'); return both(world, p, { t: 'sight', s: 'on', id: p.id, k: 'kite' }); }
    if (msg.k !== 'end' || p.play?.k !== 'kite' || !isNum(msg.h)) return;
    const sec = Math.min(KITE_SEC + 3, (world.now - p.play.at) / 1000), h = Math.max(0, Math.min(Math.round(msg.h), Math.round(kiteCap(sec))));
    const fest = p.play.fest; endPlay(world, p);
    const top = best(world, p, 'kite', h);
    if (fest) { sendSg(world, p); return festKite(world, p, h); }
    world.send(p, { t: 'sight', s: 'kite', h, best: p.sg.b.kite, top: top ? 1 : 0 });
    if (h >= 40) played(world, p, 'kite'); else sendSg(world, p);
  },
  bells(world, p, msg) {
    if (msg.k === 'go') { begin(world, p, 'bells', { r: 0 }); return ring(world, p); }
    const g = p.play; if (msg.k !== 'ans' || g?.k !== 'bells' || !Array.isArray(msg.seq) || msg.seq.length > 12) return;
    if (msg.seq.length !== g.seq.length || msg.seq.some((v, i) => v !== g.seq[i])) return bellsOver(world, p);
    if (++g.r >= BELL_ROUNDS) return bellsOver(world, p);
    ring(world, p);
  },
  stars(world, p, msg) {
    if (msg.k !== 'go') return;
    const list = starPlan(); begin(world, p, 'stars', { list, got: 0 }); const g = p.play;
    world.send(p, { t: 'sight', s: 'stars', k: 'go', list });
    list.forEach(([, , ms], i) => world.schedule(world.now + ms, () => starFall(world, p, g, i)));
  },
};

// 절기 잔치의 연(festival.js): 연 언덕이 아니어도 띄운다
export function startKite(world, p, fest) { begin(world, p, 'kite', { fest }); both(world, p, { t: 'sight', s: 'on', id: p.id, k: 'kite', fest }); }

export function handleSight(world, p, msg) {
  if (typeof msg.a !== 'string' || !Object.hasOwn(DO, msg.a) || p.dead || p.gone) return;
  if (msg.k === 'quit') { if (p.play && p.play.k !== 'wind') endPlay(world, p); return; }
  if (p.run || p.grid || p.room || p.play?.k === 'wind') return;
  const going = p.play?.k === msg.a && msg.k !== 'go';
  if (!going) {
    if (playNear(p.x, p.z)?.act !== msg.a) return;
    if (p.duel || p.form) return world.sys(p, p.duel ? '결투 중에는 할 수 없습니다.' : '둔갑을 풀고 해 주세요.', 'warn');
    if (world.now - p.lastCombatAt < 4000) return world.sys(p, '싸움을 마친 뒤에 할 수 있습니다.', 'warn');
    if (p.play) endPlay(world, p);
  }
  DO[msg.a](world, p, msg);
}

// 1초마다: 사람은 어느 볼거리 앞에 있나, 세계는 밀물이 들었나
export function sightSecond(world, p) {
  if (p.dead || p.run || p.grid || p.room) { p.sgAt = ''; if (p.play && p.play.k !== 'wind') endPlay(world, p); return; }
  const s = sightAt(p.x, p.z), id = s ? s.id : '';
  if (id !== p.sgAt) { p.sgAt = id; if (s) { findSight(world, p, s); questCredit(world, p, 'look', s.id); } }
  if (p.play && p.play.k !== 'wind') { const o = p.play.fest ? FEST : playSight(p.play.k); if (Math.hypot(p.x - o.x, p.z - o.z) > PLAY[p.play.k].reach + 14 || world.now - p.lastCombatAt < 600 && p.play.k !== 'stars') endPlay(world, p, 'far'); }
  if (world.sights.fire > world.now && Math.abs(p.z - PYRE[1]) < PYRE_R && Math.hypot(p.x - PYRE[0], p.z - PYRE[1]) < PYRE_R) {
    const b = p.buffs.find((o) => o.id === 'sight');
    if (!b || b.name === BOON.pyre.name && b.until - world.now < (BOON.pyre.min - 5) * 60e3) { boon(world, p, BOON.pyre); if (!b) world.sys(p, `달집의 불기운이 깃들었습니다. ${BOON.pyre.what}`, 'good'); }
  }
}
export function sightsSecond(world, now) {
  const w = world.sights;
  if (now < w.tide) return;
  w.tide = now + TIDE_MS;
  if (w.castle) { w.castle = 0; tellAll(world, { castle: 0, tide: 1 }); }
}
export const SIGHT_N = SIGHTS.length;

// 전설 보물: 조각 모으기, 만들기와 키우기, 열한 가지 고유 능력(shared/relics.js)
import { RELICS, RELIC, relicOf, relicId, bitsFor, makeCost, growCost, feedPick } from '../../shared/relics.js';
import { ITEMS } from '../../shared/items.js';
import { CLASSES } from '../../shared/classes.js';
import { rollOptions, growInst } from '../../shared/gear.js';
import { dayKey } from '../../shared/daily.js';
import { EQUIP_SLOTS } from '../../shared/constants.js';
import { josa } from '../../shared/josa.js';
import { recalc, refreshLook } from './player.js';
import { addItem, countItem, removeItem, canAddAll } from './inventory.js';
import { countDeed } from './deeds.js';
import { chron } from './trace.js';
import { legend } from './rewards.js';
import { hitFx, show, monstersNear } from './effects.js';
import { castDecoy } from './arts.js';
import { stunMonster } from './monsters.js';
import { isInt, randInt } from './util.js';

const kindOf = (p) => CLASSES[p.classId].weapon;
// 내가 가진 그 보물(찬 것 먼저). { it, on: 부위 | i: 가방 칸 }
export function ownRelic(p, k) {
  for (const s of EQUIP_SLOTS) if (p.eq[s] && ITEMS[p.eq[s].id].relic === k) return { it: p.eq[s], on: s };
  const i = p.inv.findIndex((it) => it && ITEMS[it.id].relic === k);
  return i < 0 ? null : { it: p.inv[i], i };
}
const newRelic = (p, k) => rollOptions({ id: relicId(k, kindOf(p)), n: 1, r: 4, e: 0 });
export const sendRel = (world, p, got) => world.send(p, { t: 'rel', rel: p.rel, ...(got ? { got } : null) });

function first(world, p, k) {
  if (p.rel.m[k]) return;
  p.rel.m[k] = 1; countDeed(world, p, 'relic', Object.keys(p.rel.m).length);
}

// 우두머리를 쓰러뜨렸다: 조각을 주고, 드물게 통째로 준다. 통째로 준 것이 있으면 가방에 넣을 목록을 돌려준다
export function relicKill(world, p, boss, hard = false) {
  const b = relicOf(boss); if (!b) return null;
  const { k } = b, R = RELICS[k], rel = p.rel, now = world.clock();
  let n = bitsFor(rel, boss, now, hard), drop = null;
  if (Math.random() < (b.main ? RELIC.drop : RELIC.side) * (1 + (p.stats.mods.luck || 0))) {
    const it = newRelic(p, k);
    // 이미 가졌거나 가방에 자리가 없으면 조각으로 받는다
    if (ownRelic(p, k) || !canAddAll(p.inv, [it])) n += RELIC.dupe; else drop = it;
  }
  const had = rel.f[k] || 0;
  rel.f[k] = had + n; rel.k[k] = (rel.k[k] || 0) + 1; rel.d[k] = dayKey(now);
  if (drop) first(world, p, k);
  sendRel(world, p, { k, n, drop: drop ? 1 : 0, full: !rel.m[k] && had < R.need && rel.f[k] >= R.need ? 1 : 0 });
  return drop;
}

// ---------------------------------------------------------------- 만들기와 키우기
export function handleRel(world, p, msg) {
  if (typeof msg.k !== 'string' || !Object.hasOwn(RELICS, msg.k)) return;
  if (msg.a === 'make') make(world, p, msg.k); else if (msg.a === 'grow') grow(world, p, msg.k);
}
const short = (world, p, text) => { world.sys(p, text, 'warn'); return false; };
function pay(world, p, c) {
  if (p.gold < c.gold) return short(world, p, `엽전이 ${c.gold.toLocaleString('ko-KR')}냥 있어야 합니다.`);
  if (countItem(p.inv, 'essence') < c.essence) return short(world, p, `기운 조각이 ${c.essence}개 있어야 합니다.`);
  if (c.iron && countItem(p.inv, 'dream_iron') < c.iron) return short(world, p, `꿈쇠가 ${c.iron}개 있어야 합니다.`);
  if (c.star && countItem(p.inv, 'star_iron') < c.star) return short(world, p, `별쇠가 ${c.star}개 있어야 합니다.`);
  return true;
}
function eat(world, p, c) {
  p.gold -= c.gold; removeItem(p.inv, 'essence', c.essence); if (c.iron) removeItem(p.inv, 'dream_iron', c.iron); if (c.star) removeItem(p.inv, 'star_iron', c.star);
  world.sendGold(p);
}
function make(world, p, k) {
  const c = makeCost(k), R = RELICS[k], it = newRelic(p, k), def = ITEMS[it.id];
  if (ownRelic(p, k)) return short(world, p, '이미 가지고 있는 보물입니다.');
  if (p.lv < def.lv) return short(world, p, `레벨 ${def.lv}부터 다룰 수 있는 보물입니다.`);
  if ((p.rel.f[k] || 0) < c.bits) return short(world, p, `${josa(R.bit, '이')} ${c.bits}개 있어야 합니다.`);
  if (!pay(world, p, c)) return;
  if (!canAddAll(p.inv, [it])) return short(world, p, '가방에 빈칸이 없습니다.');
  p.rel.f[k] -= c.bits; eat(world, p, c);
  addItem(p.inv, it.id, 1, it); first(world, p, k);
  world.sendInv(p); sendRel(world, p, { k, made: it });
  legend(world, p, it); world.savePlayer(p);
}
function grow(world, p, k) {
  const own = ownRelic(p, k); if (!own) return;
  const def = ITEMS[own.it.id], c = growCost(def.tier); if (!c) return;
  if (p.lv < c.lv) return short(world, p, `레벨 ${c.lv}부터 키울 수 있습니다.`);
  const f = feedPick(p.rel, c);
  if (c.bits && (p.rel.f[f] || 0) < c.bits) return short(world, p, `${c.feed.map((q) => RELICS[q].bit).join('이나 ')} ${c.bits}개가 있어야 합니다.`);
  if (!pay(world, p, c)) return;
  if (c.bits) p.rel.f[f] -= c.bits;
  eat(world, p, c); growInst(own.it, relicId(k, def.kind, c.t));
  if (own.on) { recalc(p); world.sendEq(p); world.sendStats(p); world.sendHp(p); refreshLook(world, p); }
  world.sendInv(p); sendRel(world, p, { k, grew: c.t, it: own.it });
  if (c.t >= 9) chron(world, p, 'gear', { a: def.name });
  world.savePlayer(p);
}

// ---------------------------------------------------------------- 고유 능력. p.rx: 능력마다의 때와 셈
const has = (p, k) => p.fx['r_' + k];
const ready = (world, p, k, ms) => { if (!(world.now >= (p.rx[k] || 0))) return false; p.rx[k] = world.now + ms; return true; };
function blast(world, p, x, z, rad, mult, name, on) { for (const m of monstersNear(world, p, x, z, rad)) { hitFx(world, p, m, mult, name); on?.(m); } }
// 앞으로 뻗은 네모(len × half 의 두 배)
function lane(world, p, yaw, len, half, mult, name, on) {
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  for (const m of monstersNear(world, p, p.x + fx * len / 2, p.z + fz * len / 2, len / 2 + half)) {
    const dx = m.x - p.x, dz = m.z - p.z, a = dx * fx + dz * fz, s = Math.abs(dx * fz - dz * fx);
    if (a > -1 && a < len + m.def.radius && s < half + m.def.radius) { hitFx(world, p, m, mult, name); on?.(m); }
  }
}
const later = (world, p, ms, fn) => { const g = p.grid; world.schedule(world.now + ms, () => { if (!p.gone && !p.dead && p.grid === g) fn(); }); };

// 맞힌 뒤
export function relicHit(world, p, m, r, kind) {
  if (has(p, 'dok') && kind === 'basic' && (p.rx.dokN = (p.rx.dokN || 0) + 1) >= 6) {
    p.rx.dokN = 0; const { x, z } = m;
    show(world, p, 'r_dok', x, z, 3.8);
    later(world, p, 420, () => blast(world, p, x, z, 3.8, 2.6, 'r_dok', (e) => { if (e.dead) coins(world, p, e); }));
  }
  if (has(p, 'heuk') && p.rx.heukOn && kind !== 'fx') {
    p.rx.heukOn = 0; const yaw = Math.atan2(m.x - p.x, m.z - p.z);
    world.sendNear(p, { t: 'fx', id: p.id, f: 'r_heuk', x: p.x, z: p.z, rad: 9, r: yaw }); world.send(p, { t: 'rx', k: 'heuk', n: 0 });
    later(world, p, 160, () => lane(world, p, yaw, 9, 1.6, 2.8, 'r_heuk'));
  }
  if (has(p, 'gang') && kind === 'skill' && ready(world, p, 'gang', 2500)) {
    const { x, z } = m; show(world, p, 'r_gang', x, z, 3.2);
    for (let i = 1; i <= 6; i++) later(world, p, i * 500, () => blast(world, p, x, z, 3.2, 0.45, 'r_gang'));
  }
  if (has(p, 'tig') && r.crit && world.now >= (p.rx.tigAt || 0)) {
    p.rx.tigAt = world.now + 140;
    let n = (p.rx.tigN || 0) + 1;
    if (n >= 8) {
      n = 0; const yaw = Math.atan2(m.x - p.x, m.z - p.z);
      world.sendNear(p, { t: 'fx', id: p.id, f: 'r_tig', x: p.x, z: p.z, rad: 11, r: yaw });
      later(world, p, 380, () => lane(world, p, yaw, 11, 3.4, 7, 'r_tig', (e) => { if (!e.dead) stunMonster(world, e, 0.8); }));
    }
    p.rx.tigN = n; world.send(p, { t: 'rx', k: 'tig', n });
  }
  if (has(p, 'eod') && kind !== 'fx') shadow(world, p, m, kind);
}
// 올려다보기: 그림자가 자라다가 다 자라면 기술과 함께 덮친다
const EOD = { top: 12, gap: 180, fade: 5000, bonus: 0.01, rad: 5.5, mult: 4.8, stun: 1.2 };
function shadow(world, p, m, kind) {
  const now = world.now; let n = p.rx.eodN || 0; p.rx.eodAt = now;
  if (n >= EOD.top && kind !== 'basic') {
    const { x, z } = m; p.rx.eodN = 0; p.rx.eodUp = now + 900; world.send(p, { t: 'rx', k: 'eod', n: 0 });
    world.sendNear(p, { t: 'fx', id: p.id, f: 'r_eod', x, z, rad: EOD.rad, r: Math.atan2(x - p.x, z - p.z) });
    later(world, p, 520, () => blast(world, p, x, z, EOD.rad, EOD.mult, 'r_eod', (e) => { if (!e.dead) stunMonster(world, e, EOD.stun); }));
  } else if (n < EOD.top && now >= (p.rx.eodUp || 0)) { p.rx.eodUp = now + EOD.gap; p.rx.eodN = ++n; world.send(p, { t: 'rx', k: 'eod', n }); }
}
// 자란 그림자만큼 더 아프다
export const relicMul = (p) => (p.rx.eodN && has(p, 'eod') ? 1 + EOD.bonus * p.rx.eodN : 1);
// 첫새벽: 죽을 피해를 버틴다. 되찾을 체력의 몫을 돌려준다
export function relicSave(world, p) {
  if (!has(p, 'dak') || !ready(world, p, 'dak', 120000)) return 0;
  show(world, p, 'r_dak', p.x, p.z, 7);
  later(world, p, 350, () => blast(world, p, p.x, p.z, 7, 3, 'r_dak', (m) => { if (!m.dead) stunMonster(world, m, 2); }));
  return 0.4;
}
// 셋째 발자국: 걸은 만큼 해가 차오르고, 적이 가까우면 떠오른다
const SAM = { walk: 27, near: 11, beats: 8, gap: 750, rad: 2.2, mult: 0.8 };
const foe = (world, p, rad) => {
  let best = null, bd = rad;
  for (const m of monstersNear(world, p, p.x, p.z, rad)) {
    if (m.state === 'idle' || m.state === 'return' || m.def.flee) continue;
    const d = Math.hypot(m.x - p.x, m.z - p.z) - (m.id === p.hitId ? 4 : 0); if (d < bd) { bd = d; best = m; }
  }
  return best;
};
function sunStep(world, p, now) {
  const r = p.rx, d = r.samX === undefined ? 0 : Math.hypot(p.x - r.samX, p.z - r.samZ); r.samX = p.x; r.samZ = p.z;
  if (now < (r.samUp || 0)) return;
  const was = Math.floor(((r.samD || 0) / SAM.walk) * 3);
  if (d < 3) r.samD = Math.min(SAM.walk, (r.samD || 0) + d);        // 순간이동은 걸음이 아니다
  const n = Math.floor((r.samD / SAM.walk) * 3); if (n !== was) world.send(p, { t: 'rx', k: 'sam', n });
  if (r.samD < SAM.walk || now < (r.samLook || 0)) return;
  r.samLook = now + 300; if (!foe(world, p, SAM.near)) return;
  r.samD = 0; r.samUp = now + SAM.beats * SAM.gap; world.send(p, { t: 'rx', k: 'sam', n: 0 }); show(world, p, 'r_sam', p.x, p.z, 2);
  for (let i = 1; i <= SAM.beats; i++) later(world, p, i * SAM.gap - 100, () => {
    const m = foe(world, p, SAM.near); if (!m) return;
    show(world, p, 'r_samray', p.x, p.z, SAM.rad, m.id); blast(world, p, m.x, m.z, SAM.rad, SAM.mult, 'r_sam');
  });
}
// 뚝딱: 방망이에 쓰러진 적은 엽전을 한 번 더 쏟아 낸다
function coins(world, p, m) {
  const g = Math.max(1, Math.round(randInt(m.def.gold[0], m.def.gold[1]) * (1 + p.stats.mods.gold)));
  if (!(m.def.gold[1] > 0)) return;
  p.gold += g; world.sendGold(p); world.send(p, { t: 'loot', items: [], gold: g, xp: 0, src: 'dok' });
}
const wake = (world, p) => { if (has(p, 'heuk') && !p.rx.heukOn && ready(world, p, 'heuk', 2200)) { p.rx.heukOn = 1; world.send(p, { t: 'rx', k: 'heuk', n: 1 }); } };
export const relicFell = wake, relicEvade = wake;
export function relicDodge(world, p, x, z) {
  if (!has(p, 'jang') || !ready(world, p, 'jang', 4000)) return;
  castDecoy(world, p, { dur: 1.5, taunt: 7.5, boom: 4.2, mult: 2.2, fx: 'r_jang' }, p.r, { x, z });
}
// 맞기 직전: 물 껍질이 막아 준다. 줄어든 피해를 돌려준다
export function relicGuard(world, p, dmg) {
  if (!has(p, 'geo') || !p.rx.geoOn) return dmg;
  p.rx.geoOn = 0; p.rx.geo = world.now + 10000;
  show(world, p, 'r_geo', p.x, p.z, 4.6); blast(world, p, p.x, p.z, 4.6, 1.8, 'r_geo');
  return Math.max(1, Math.round(dmg * 0.4));
}
export function relicHurt(world, p) {
  if (!has(p, 'dong') || !ready(world, p, 'dong', 6000)) return;
  show(world, p, 'r_dong', p.x, p.z, 4.8);
  blast(world, p, p.x, p.z, 4.8, 1.5, 'r_dong', (m) => { if (!m.dead) stunMonster(world, m, 1.4); });
}
// 매 틱
export function relicTick(world, p, now) {
  if (has(p, 'geo') && !p.rx.geoOn && now >= (p.rx.geo || 0) && !p.dead) { p.rx.geoOn = 1; show(world, p, 'r_geoup', p.x, p.z, 1.4); }
  if (has(p, 'sam') && !p.dead) sunStep(world, p, now);
  if (p.rx.eodN && now - p.rx.eodAt > EOD.fade) { p.rx.eodN = 0; world.send(p, { t: 'rx', k: 'eod', n: 0 }); }
  if (!has(p, 'fox') || now < (p.rx.fox || 0) || p.dead) return;
  p.rx.fox = now + 400;
  const best = foe(world, p, 13);
  if (!best) return;
  p.rx.fox = now + 2400; show(world, p, 'r_fox', p.x, p.z, 1, best.id);
  later(world, p, 380, () => {
    if (best.dead) return;
    hitFx(world, p, best, 1.3, 'r_fox');
    if (!best.dead && !(world.now < best.weakUntil && best.weakPct > 0.12)) { best.weakUntil = world.now + 4000; best.weakPct = 0.12; }
  });
}

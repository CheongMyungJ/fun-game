// 때리고 끝나지 않는 기술의 뒷일(무당의 것은 godarts.js): 자리에 남는 것(덫, 태극 소용돌이, 결계, 돌개바람, 꽂힌 창), 몸에 두르는 것(되받아치기, 춤추는 칼, 매, 꽃보라, 벼르기), 분신, 저승 사슬, 신명
//   기술의 값은 classes.js 와 awaken.js 의 art. 자리에 남는 것은 world.zones 에 있고 zone/zoneEnd 로 알린다
import { COMBAT, SPIRIT, STAMINA_MAX } from '../../shared/constants.js';
import { ST_STUN } from '../../shared/protocol.js';
import { gridOf, onTop } from './aoi.js';
import { addBuff } from './player.js';
import { strike, monstersNear, gainRage, show } from './effects.js';
import { engage, killMonster, stunMonster, cutAttack, monsterOk } from './monsters.js';
import { createPawn, removePawn } from './pawns.js';
import { countDeed } from './deeds.js';
import { hitFoe, duelOpponent, chill } from './combat.js';
import { castGodArt, updateGodZone, updateGods, clearGods, dollCut } from './godarts.js';
import { r2 } from './util.js';

// ---------------------------------------------------------------- 신명: 솜씨를 부리면 쌓이고, 쌓인 만큼 사냥의 벌이가 는다
// 간파·되받아치기·맥 끊기·등 뒤 마무리에서만 오른다. 자동사냥은 이런 것을 하지 않는다
export function gainSpirit(world, p, n = 1) {
  if (p.dead || p.gone) return;
  p.spirit = Math.min(SPIRIT.max, (world.now < p.spiritUntil ? p.spirit : 0) + n);
  p.spiritUntil = world.now + SPIRIT.sec * 1000;
  world.send(p, { t: 'spirit', n: p.spirit, until: p.spiritUntil });
}
export const spiritOf = (world, p) => (world.now < p.spiritUntil ? p.spirit : 0);

// ---------------------------------------------------------------- 피해 한 번
// o: { stun, slow, kind }. 되받아치기처럼 몬스터의 큰 기술을 끊을 수 있다(cut)
export function hitArt(world, p, m, mult, name, o = {}) {
  if (m.dead || p.gone) return;
  if (m.isPlayer) return void hitFoe(world, p, m, { mult, k: 'fx_' + name, kind: 'fx', stun: o.stun, slow: o.slow, x: p.x, z: p.z });
  const r = strike(world, p, m, mult, { kind: o.kind || 'skill', stun: o.stun });
  if (!r) return;
  const msg = { t: 'hit', s: p.id, g: m.id, d: r.dmg, c: r.crit ? 1 : 0, hp: Math.max(0, m.hp), k: 'fx_' + name };
  if (m.poiseMax) msg.po = Math.min(100, Math.round((m.poise / m.poiseMax) * 100));
  if (m.hp <= 0) { world.sendNear(m, msg); killMonster(world, m, p); return; }
  if (o.stun) {
    if (o.cut) cutAttack(world, p, m);
    const s = stunMonster(world, m, o.stun);
    if (s) { msg.stun = r2(s); world.setSt(m, m.st | ST_STUN); }
  }
  if (o.slow) { m.slowUntil = world.now + o.slow.dur * 1000; m.slowPct = o.slow.pct; }
  engage(world, m, p);
  world.sendNear(m, msg);
}
export const boom = (world, p, x, z, rad, mult, name, o) => { for (const m of foesNear(world, p, x, z, rad)) hitArt(world, p, m, mult, name, o); };
// 둘레의 몬스터와, 겨루는 중이면 그 상대까지
export function foesNear(world, p, x, z, rad) {
  const out = monstersNear(world, p, x, z, rad), q = p.duel ? duelOpponent(world, p) : null;
  if (q && Math.hypot(q.x - x, q.z - z) <= rad + 0.45) out.push(q);
  return out;
}

// ---------------------------------------------------------------- 시전
export function castArt(world, p, a, r, gx, gz, seq) {
  const art = a.art, now = world.now;
  if (castGodArt(world, p, a, r, gx, gz, seq)) return;
  if (art.k === 'parry') p.parry = { from: now + art.t0 * 1000 - 40, until: now + art.t1 * 1000 + 120, art, k: a.id };
  else if (art.k === 'orbs') {
    p.orbs = { n: art.n, until: now + art.dur * 1000, mult: art.mult, cut: art.cut || 0, at: 0 };
    world.sendNear(p, { t: 'art', id: p.id, k: 'orbs', n: art.n, until: p.orbs.until });
  } else if (art.k === 'hawk') {
    p.hawk = { until: now + art.dur * 1000, next: now + 700, target: 0, art };
    world.sendNear(p, { t: 'art', id: p.id, k: 'hawk', n: 1, until: p.hawk.until });
  } else if (art.k === 'trap' || art.k === 'well') world.schedule(now + 250, () => {
    if (p.gone || p.dead || (p.cutCast && p.cutCast.seq === seq)) return;
    if (art.k === 'trap') {
      const mine = world.zones.filter((z) => z.p === p && z.k === 'trap');
      while (mine.length >= art.max) endZone(world, mine.shift(), 0);
    }
    addZone(world, p, art, gx, gz);
  });
  else if (art.k === 'ward') addZone(world, p, art, p.x, p.z);
  else if (art.k === 'pin') world.schedule(now + art.arm * 1000, () => { if (!p.gone && !p.dead && !(p.cutCast && p.cutCast.seq === seq)) addZone(world, p, { ...art, arm: 0.2 }, gx, gz); });
  else if (art.k === 'bloom') { for (const z of world.zones.filter((o) => o.p === p && o.k === 'bloom')) endZone(world, z, 0); addZone(world, p, art, p.x, p.z); }
  else if (art.k === 'twister') world.schedule(now + 220, () => {
    if (p.gone || p.dead || (p.cutCast && p.cutCast.seq === seq)) return;
    for (let i = 0; i < art.n; i++) { const a = r + (i - (art.n - 1) / 2) * 0.62; addZone(world, p, art, p.x + Math.sin(a) * 1.8, p.z + Math.cos(a) * 1.8, a); }
  });
  else if (art.k === 'store') {
    p.store = { until: now + art.dur * 1000, sum: 0, art };
    world.sendNear(p, { t: 'art', id: p.id, k: 'store', n: 1, until: p.store.until });
  } else if (art.k === 'link') world.schedule(now + 320, () => { if (!p.gone && !p.dead && !(p.cutCast && p.cutCast.seq === seq)) linkFoes(world, p, art); });
  else if (art.k === 'decoy') castDecoy(world, p, art, r);
}

// ---------------------------------------------------------------- 자리에 남는 것
let zoneId = 1;
// o: 더 적어 둘 것(기의 빛깔 c)
export function addZone(world, p, art, x, z, r, o) {
  const now = world.now;
  const zone = { ...(art.speed ? { vx: Math.sin(r) * art.speed, vz: Math.cos(r) * art.speed } : null), id: zoneId++, k: art.k, p, grid: gridOf(world, p), x, z, art, from: now + (art.arm || 0) * 1000, until: now + ((art.arm || 0) + art.dur) * 1000, next: 0, ...o };
  world.zones.push(zone);
  world.sendAt(zone.grid, x, z, zoneMsg(zone));
}
const zoneMsg = (z) => ({ t: 'zone', id: z.id, k: z.k, o: z.p.id, x: r2(z.x), z: r2(z.z), rad: z.k === 'trap' ? z.art.boom : z.art.rad, arm: z.art.arm || 0, until: z.until, ...(z.vx !== undefined ? { vx: r2(z.vx), vz: r2(z.vz) } : null), ...(z.c !== undefined ? { c: z.c } : null) });
// b: 터지며 끝났으면 1
export function endZone(world, z, b) {
  const i = world.zones.indexOf(z);
  if (i >= 0) world.zones.splice(i, 1);
  world.sendAt(z.grid, z.x, z.z, { t: 'zoneEnd', id: z.id, b });
}

function updateZone(world, zn, now, dt) {
  const { p, art } = zn;
  if (p.gone || gridOf(world, p) !== zn.grid) return endZone(world, zn, 0);
  if (now < zn.from) return;
  if (updateGodZone(world, zn, now)) return;
  if (zn.k === 'trap') {
    if (now >= zn.until) return endZone(world, zn, 0);
    if (!foesNear(world, p, zn.x, zn.z, art.rad).some((m) => m.isPlayer || (!m.def.flee && m.state !== 'return'))) return;
    endZone(world, zn, 1);
    boom(world, p, zn.x, zn.z, art.boom, art.mult, 'trap', { stun: art.stun, cut: true });
  } else if (zn.k === 'well') {
    if (now >= zn.until) {
      endZone(world, zn, 1);
      boom(world, p, zn.x, zn.z, art.rad * 0.7, art.mult * art.end, 'well', { stun: art.stun, cut: !!art.stun });
      return;
    }
    if (now < zn.next) return;
    zn.next = now + art.every * 1000;
    for (const m of foesNear(world, p, zn.x, zn.z, art.rad)) {
      if (!m.isPlayer) drag(world, m, zn.x, zn.z, art.pull);
      hitArt(world, p, m, art.mult, 'well', { kind: 'fx', slow: m.isPlayer ? { pct: 0.4, dur: 1.2 } : null });
    }
  } else if (zn.k === 'pin' || zn.k === 'twister' || zn.k === 'bloom') {
    if (now >= zn.until) return endZone(world, zn, 0);
    if (zn.k === 'bloom') { if (p.dead) return endZone(world, zn, 0); zn.x = p.x; zn.z = p.z; }
    else if (zn.vx !== undefined) { zn.x += zn.vx * dt; zn.z += zn.vz * dt; }
    if (now < zn.next) return;
    zn.next = now + art.every * 1000;
    for (const m of foesNear(world, p, zn.x, zn.z, art.rad)) {
      if (m.state === 'idle' && m.def.flee) continue;
      if (art.pull && !m.isPlayer) drag(world, m, zn.x, zn.z, art.pull);
      hitArt(world, p, m, art.mult, zn.k, { kind: 'fx', slow: art.slow ? { pct: art.slow, dur: 0.9 } : null });
    }
    if (art.heal) for (const q of friendsNear(world, p, zn.x, zn.z, art.rad)) if (q.hp < q.stats.mhp) { q.hp = Math.min(q.stats.mhp, q.hp + q.stats.mhp * art.heal); q.nextMeAt = Math.min(q.nextMeAt, now + 100); }
  } else if (zn.k === 'ward') {
    if (now >= zn.until) return endZone(world, zn, 0);
    const tick = now >= zn.next;
    if (tick) zn.next = now + 500;
    for (const q of friendsNear(world, p, zn.x, zn.z, art.rad)) {
      q.wardUntil = now + 200; q.wardCut = art.cut;
      for (const k of Object.keys(q.cds)) if (k !== 'potion' && !k.endsWith('_ult') && q.cds[k] > now) {
        q.cds[k] -= dt * 1000 * (art.haste - 1);
        if (tick) world.send(q, { t: 'cd', k, until: q.cds[k] });
      }
      if (tick && art.heal) { q.hp = Math.min(q.stats.mhp, q.hp + q.stats.mhp * art.heal * 0.5); q.mp = Math.min(q.stats.mmp, q.mp + q.stats.mmp * art.heal * 0.5); }
    }
  }
}
// 가운데로 끌어당긴다. 큰 기술을 모으는 중이면 버틴다
function drag(world, m, x, z, pull) {
  if (m.state === 'windup') return;
  const dx = x - m.x, dz = z - m.z, d = Math.hypot(dx, dz), s = Math.min(d - 0.6, pull * (m.def.boss ? 0.12 : m.def.elite ? 0.5 : 1));
  if (s > 0.1) { const nx = m.x + (dx / d) * s, nz = m.z + (dz / d) * s; if (!m.def.still && monsterOk(m.def, nx, nz, m.run, onTop(m))) world.moveEnt(m, nx, nz); }
}
// 나와 같은 파티(시련·던전에서는 함께 들어온 사람)
export function friendsNear(world, p, x, z, rad) {
  if (p.duel?.ring) return Math.hypot(p.x - x, p.z - z) <= rad && !p.dead ? [p] : [];      // 비무장에는 내 편이 없다
  const out = [], g = gridOf(world, p);
  g.forNear(g.cellOf(x, z), (c) => {
    for (const q of c.players) if (!q.dead && Math.hypot(q.x - x, q.z - z) <= rad && (q === p || (p.run && q.run === p.run) || (p.party && q.party === p.party))) out.push(q);
  });
  return out;
}
// 결계 안으로 날아든 몬스터의 탄은 지워진다
export const wardBlocks = (world, pr) => world.zones.some((z) => z.k === 'ward' && z.grid === pr.grid && Math.hypot(pr.x - z.x, pr.z - z.z) < z.art.rad);

// ---------------------------------------------------------------- 분신
// at: 세울 자리(없으면 내 자리)
export function castDecoy(world, p, art, r, at = p) {
  const d = createPawn(world, { kind: 'e', type: 'decoy', name: p.name, classId: p.classId, look: p.look, x: at.x, z: at.z, r, lv: p.lv, hp: Math.round(p.stats.mhp * 0.9), guard: p.stats.def, grid: p.grid, run: p.run, owner: p.id });
  const end = () => {
    if (d.done) return;
    d.done = true;
    if (!p.gone && gridOf(world, p) === gridOf(world, d)) {
      show(world, p, art.fx || 'decoy', d.x, d.z, art.boom);
      boom(world, p, d.x, d.z, art.boom, art.mult, art.fx || 'decoy', { slow: art.slow });
    }
    removePawn(world, d);
  };
  d.onDeath = () => world.schedule(world.now + 60, end);
  world.schedule(world.now + art.dur * 1000, end);
  // 둘레의 적이 나 대신 분신을 노린다
  for (const m of monstersNear(world, p, at.x, at.z, art.taunt)) {
    if (m.def.flee || m.state === 'return' || (m.state === 'idle' && Math.hypot(m.x - p.x, m.z - p.z) > m.def.aggro)) continue;
    engage(world, m, d);
    m.target = d.id;
  }
}

// ---------------------------------------------------------------- 되받아치기
// 맞기 직전에 부른다. 흘려냈으면 true
export function tryParry(world, p) {
  const now = world.now, pr = p.parry;
  if (!pr || now < pr.from || now > pr.until || p.dead) return false;
  const { art } = pr;
  p.parry = null;
  p.iframeFrom = now; p.iframeUntil = now + 500;
  p.actReadyAt = Math.min(p.actReadyAt, now + 120);
  p.sta = Math.min(STAMINA_MAX, p.sta + COMBAT.evadeSta);
  gainRage(world, p, COMBAT.rageEvade);
  p.nextMeAt = 0;
  p.cds[pr.k] -= Math.max(0, p.cds[pr.k] - now) * art.refund;
  world.send(p, { t: 'cd', k: pr.k, until: p.cds[pr.k] });
  if (art.heal) p.hp = Math.min(p.stats.mhp, p.hp + p.stats.mhp * art.heal);
  if (art.def) addBuff(world, p, { id: 'ironwall', name: '철벽', def: art.def }, 5);
  show(world, p, 'parry', p.x, p.z, art.rad);
  if (!p.duel) { gainSpirit(world, p); countDeed(world, p, 'parry', 1); }
  // 때리던 몬스터가 제 판정을 마저 끝낸 뒤에 되받아친다
  world.schedule(now + 60, () => { if (!p.gone && !p.dead) boom(world, p, p.x, p.z, art.rad, art.mult, 'parry', { stun: art.stun, cut: true }); });
  return true;
}

// ---------------------------------------------------------------- 춤추는 칼과 매
// 기본 공격이나 기술이 맞은 뒤(effects.js 의 afterHit 이 부른다)
export function artOnHit(world, p, m, r) {
  const now = world.now;
  if (p.store && now < p.store.until) p.store.sum += r.dmg;
  // 사슬로 엮인 적은 아픔을 나눈다
  if (m.link && m.link.p === p && now < m.link.until) {
    const l = m.link, list = l.list.filter((o) => o !== m && !o.dead && o.link === l && Math.hypot(o.x - m.x, o.z - m.z) < 16);
    if (list.length) {
      if (now >= (l.showAt || 0)) { l.showAt = now + 160; world.sendNear(m, { t: 'fx', id: p.id, f: 'link', x: r2(m.x), z: r2(m.z), rad: 1, g: [m.id, ...list.map((o) => o.id)] }); }
      world.schedule(now + 60, () => { for (const o of list) hitArt(world, p, o, r.mult * l.share, 'link', { kind: 'fx' }); });
    }
  }
  if (p.hawk) p.hawk.target = m.id;
  if (p.orbs && now < p.orbs.until && p.orbs.n > 0 && now >= p.orbs.at) { p.orbs.at = now + 170; launch(world, p, [m], 0.2); }
}
// 저승 사슬: 가까운 적부터 n 마리를 한 묶음으로 엮는다
function linkFoes(world, p, art) {
  const q = p.duel ? duelOpponent(world, p) : null;
  if (q) {      // 혼자인 상대는 엮을 짝이 없다. 대신 묶인 동안 더 아프게 맞고 발이 무거워진다
    if (Math.hypot(q.x - p.x, q.z - p.z) > art.rad + 0.5) return;
    q.weakUntil = world.now + art.dur * 1000; q.weakPct = art.share * 0.45;
    chill(world, q, 1.6, 'slow');
    return world.sendNear(p, { t: 'art', id: p.id, k: 'link', n: 1, until: q.weakUntil, g: [q.id] });
  }
  const list = monstersNear(world, p, p.x, p.z, art.rad).filter((m) => !m.def.flee && m.state !== 'return').sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)).slice(0, art.n);
  if (!list.length) return;
  const l = { p, list, share: art.share, until: world.now + art.dur * 1000, showAt: 0 };
  for (const m of list) m.link = l;
  world.sendNear(p, { t: 'art', id: p.id, k: 'link', n: list.length, until: l.until, g: list.map((m) => m.id) });
}
// 벼르기: 모은 힘을 터뜨린다
function burstStore(world, p) {
  const { sum, art } = p.store;
  p.store = null;
  if (p.dead || p.gone) return;
  const mult = Math.min(art.cap, Math.max(1.2, (sum * art.keep) / Math.max(1, p.stats.atk)));
  show(world, p, 'store', p.x, p.z, art.rad);
  if (art.heal) { p.hp = Math.min(p.stats.mhp, p.hp + p.stats.mhp * art.heal); world.sendVitals(p); }
  world.schedule(world.now + 160, () => { if (!p.gone && !p.dead) boom(world, p, p.x, p.z, art.rad, mult, 'store', { stun: 0.6, cut: true }); });
}
function launch(world, p, list, delay) {
  const o = p.orbs;
  o.n -= list.length;
  world.sendNear(p, { t: 'fx', id: p.id, f: 'orb', x: r2(p.x), z: r2(p.z), rad: 1, g: list.map((m) => m.id), n: o.n });
  world.schedule(world.now + delay * 1000, () => { for (const m of list) hitArt(world, p, m, o.mult, 'orb', { kind: 'fx' }); });
  if (o.n <= 0) p.orbs = null;
}
// 구르면 남은 칼이 가까운 적들에게 쏟아진다
export function artOnDodge(world, p) {
  p.parry = null;
  const o = p.orbs;
  if (!o || world.now >= o.until || o.n <= 0) return;
  const near = foesNear(world, p, p.x, p.z, 11).filter((m) => m.isPlayer || m.state !== 'return' && (m.state !== 'idle' || Math.hypot(m.x - p.x, m.z - p.z) < 7)).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
  if (!near.length) return;
  launch(world, p, Array.from({ length: o.n }, (_, i) => near[i % Math.min(near.length, 6)]), 0.3);
}

function updateHawk(world, p, now) {
  const h = p.hawk;
  if (now >= h.until) { p.hawk = null; return; }
  if (now < h.next) return;
  const foe = p.duel ? duelOpponent(world, p) : null;
  let m = foe && foe.id === h.target ? foe : world.monsters.get(h.target);
  if (!m || m.dead || m.state === 'return' || gridOf(world, m) !== gridOf(world, p) || Math.hypot(m.x - p.x, m.z - p.z) > 26) {
    m = null;
    for (const e of monstersNear(world, p, p.x, p.z, 16)) if (e.state !== 'idle' && e.state !== 'return' && (!m || Math.hypot(e.x - p.x, e.z - p.z) < Math.hypot(m.x - p.x, m.z - p.z))) m = e;
    if (!m && foe) m = foe;
  }
  h.next = now + (m ? h.art.every * 1000 : 250);
  if (!m) return;
  show(world, p, 'peck', m.x, m.z, 1, m.id);
  world.schedule(now + 260, () => {
    if (p.gone || m.dead) return;
    m.weakUntil = world.now + 3000; m.weakPct = h.art.weak;
    hitArt(world, p, m, h.art.mult, 'peck', { kind: 'fx' });
  });
}

// 덜 받는 피해의 비율
export function guardCut(world, p) {
  let k = 1;
  if (world.now < p.wardUntil) k *= 1 - p.wardCut;
  if (p.orbs?.cut && world.now < p.orbs.until) k *= 1 - p.orbs.cut;
  return k * dollCut(world, p);
}

export function updateArts(world, now, dt) {
  for (const z of [...world.zones]) updateZone(world, z, now, dt);
  for (const p of world.players.values()) {
    if (p.hawk) updateHawk(world, p, now);
    if (p.orbs && now >= p.orbs.until) p.orbs = null;
    if (p.store && now >= p.store.until) burstStore(world, p);
    if (p.doll || p.gods) updateGods(world, p, now);
  }
}
// 쓰러지거나 다른 공간으로 옮겨 갈 때
export function clearArts(world, p) {
  if (clearGods(p) || p.orbs || p.hawk || p.store) world.sendNear(p, { t: 'art', id: p.id, k: '', n: 0, until: 0 });
  p.parry = p.orbs = p.hawk = p.store = null;
  for (const z of world.zones.filter((o) => o.p === p)) endZone(world, z, 0);
}

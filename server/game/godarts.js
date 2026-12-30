// 무당이 신을 부르는 일(shared/mudang.js): 신불과 큰 신, 짚 인형, 굿판, 꽂은 기, 기 거두기, 기 뽑기
import { BIG, LIGHT, FLAGS } from '../../shared/mudang.js';
import { resolveAction, rankOf } from '../../shared/growth.js';
import { addBuff } from './player.js';
import { monstersNear, show } from './effects.js';
import { duelOpponent, chill, hitAt } from './combat.js';
import { addZone, endZone, boom, foesNear, friendsNear, hitArt } from './arts.js';
import { r2 } from './util.js';

const cutOff = (p, seq) => p.gone || p.dead || (p.cutCast && p.cutCast.seq === seq);

// ---------------------------------------------------------------- 신불
const tellGods = (world, p) => world.sendNear(p, { t: 'art', id: p.id, k: 'gods', n: p.gods ? p.gods.l.length : 0, g: p.gods ? p.gods.l : [], until: p.gods ? p.gods.until : 0 });
export const godsFull = (world, p) => !!p.gods && world.now < p.gods.until && p.gods.l.length >= LIGHT.need;
// 불이 다 모였으면 이번에 부르는 신은 큰 신이다
export const asBig = (world, p, a) => (a?.god && godsFull(world, p) ? resolveAction(p.classId, a.id, p.duel?.ring ? 1 : rankOf(p.sk, a.id), (a.trait || 0) + BIG) : a);

// 신을 불렀다: 불을 켜거나(큰 신이면 모두 끄고), 굿판 안이면 한 번 더 온다
export function godCalled(world, p, a, r, gx, gz) {
  const now = world.now;
  if (a.big) p.gods = null;
  else {
    const l = p.gods && now < p.gods.until ? p.gods.l : [];
    if (!l.includes(a.god)) p.gods = { l: [...l, a.god], until: now + LIGHT.sec * 1000 }; else p.gods.until = now + LIGHT.sec * 1000;
  }
  tellGods(world, p);
  const zn = world.zones.find((z) => z.k === 'gut' && z.p === p && !z.mate && now >= z.from && now < z.until && Math.hypot(p.x - z.x, p.z - z.z) < z.art.rad);
  if (!zn) return;
  // 신은 처음 내려온 자리에 다시 내려온다
  const x = gx ?? p.x + Math.sin(r) * (a.move?.dist || 0), z = gz ?? p.z + Math.cos(r) * (a.move?.dist || 0), wait = 0.6;
  world.schedule(now + wait * 1000, () => { if (!p.gone && !p.dead) world.sendNear(p, { t: 'fx', id: p.id, f: 'godecho', k: a.id, v: a.trait || 0, x: r2(x), z: r2(z), r: r2(r), rad: 1 }); });
  for (const h of a.hits) world.schedule(now + (wait + h.t) * 1000, () => hitAt(world, p, a, { ...h, mult: h.mult * zn.art.echo, kb: 0, stun: h.stun ? h.stun * 0.5 : 0 }, x, z, r));
}

// ---------------------------------------------------------------- 시전(arts.js 의 castArt 가 넘긴다). 맡았으면 true
export function castGodArt(world, p, a, r, gx, gz, seq) {
  const art = a.art, now = world.now;
  switch (art.k) {
    case 'doll':
      if (p.doll) burstDoll(world, p);
      p.doll = { until: now + art.dur * 1000, art, sum: 0, at: 0 };
      world.sendNear(p, { t: 'art', id: p.id, k: 'doll', n: 1, until: p.doll.until });
      return true;
    case 'gut':
      world.schedule(now + 260, () => { if (cutOff(p, seq)) return; for (const z of world.zones.filter((o) => o.p === p && o.k === 'gut' && !o.mate)) endZone(world, z, 0); addZone(world, p, art, p.x, p.z); });
      return true;
    case 'pole':
      world.schedule(now + 400, () => {
        if (cutOff(p, seq)) return;
        const mine = polesOf(world, p);
        while (mine.length >= art.max) endZone(world, mine.shift(), 0);
        p.poleN = ((p.poleN ?? -1) + 1) % FLAGS.length;
        addZone(world, p, art, gx, gz, undefined, { c: p.poleN });
      });
      return true;
    case 'reap': world.schedule(now + 300, () => { if (!cutOff(p, seq)) reap(world, p, art); }); return true;
    case 'draw': world.schedule(now + 340, () => { if (!cutOff(p, seq)) draw(world, p, art); }); return true;
    default: return false;
  }
}

// ---------------------------------------------------------------- 자리에 남는 것
const polesOf = (world, p) => world.zones.filter((z) => z.p === p && z.k === 'pole');
const inTri = (x, z, [a, b, c]) => {
  const s = (p, q) => (x - q.x) * (p.z - q.z) - (p.x - q.x) * (z - q.z), d1 = s(a, b), d2 = s(b, c), d3 = s(c, a);
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
};
const near2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) < 26;
export const JIN_MAX = 26;
// 맡았으면 true
export function updateGodZone(world, zn, now) {
  const { p, art } = zn;
  if (zn.k === 'gut') {
    const e = zn.mate;      // 동료 아리가 편 굿판
    if (now >= zn.until || p.dead || e && (e.gone || e.dead)) { endZone(world, zn, 0); return true; }
    if (now < zn.next) return true;
    zn.next = now + 700;
    for (const q of friendsNear(world, p, zn.x, zn.z, art.rad)) {
      if (e && q.buffs.some((b) => (b.id === 'gut' || b.id === 'mgut' && b.atk > art.atk) && now < b.until)) continue;      // 더 센 굿판에 이미 들어 있다
      if (!e) q.buffs = q.buffs.filter((b) => b.id !== 'mgut');
      addBuff(world, q, { id: e ? 'mgut' : 'gut', name: e ? '아리의 굿판' : '굿판', atk: art.atk }, 1.5);
    }
    return true;
  }
  if (zn.k !== 'pole') return false;
  if (now >= zn.until) { endZone(world, zn, 0); return true; }
  if (now < zn.next) return true;
  zn.next = now + art.every * 1000;
  const done = new Set();
  for (const m of foesNear(world, p, zn.x, zn.z, art.rad)) { if (m.state === 'idle' && m.def.flee) continue; done.add(m); hitArt(world, p, m, art.mult, 'pole', { kind: 'fx' }); }
  // 셋이 서면 그 사이도 신의 터가 된다. 가장 먼저 꽂은 기가 때를 맞춘다
  const all = polesOf(world, p);
  if (all.length < art.max || all[0] !== zn || !all.every((o) => now >= o.from && near2(o, zn))) return true;
  const cx = all.reduce((n, o) => n + o.x, 0) / all.length, cz = all.reduce((n, o) => n + o.z, 0) / all.length, R = Math.max(...all.map((o) => Math.hypot(o.x - cx, o.z - cz)));
  let hit = 0;
  for (const m of foesNear(world, p, cx, cz, R)) if (!done.has(m) && inTri(m.x, m.z, all) && !(m.state === 'idle' && m.def.flee)) { hitArt(world, p, m, art.mult * art.jin, 'pole', { kind: 'fx' }); hit++; }
  if (hit) show(world, p, 'jin', cx, cz, R);
  return true;
}
function reap(world, p, art) {
  const list = polesOf(world, p);
  list.forEach((z, i) => world.schedule(world.now + i * 90, () => {
    if (p.gone || !world.zones.includes(z)) return;
    endZone(world, z, 1);
    boom(world, p, z.x, z.z, art.rad, art.mult, 'reap', { stun: 0.4, cut: true });
    if (art.heal && !p.dead) { p.hp = Math.min(p.stats.mhp, p.hp + p.stats.mhp * art.heal); world.sendVitals(p); world.sendHp(p); }
  }));
  if (list.length && art.again) { p.cds.mb_plant = world.now; world.send(p, { t: 'cd', k: 'mb_plant', until: p.cds.mb_plant }); }
}

// ---------------------------------------------------------------- 기 뽑기
function draw(world, p, art) {
  const pool = FLAGS.map((_, i) => i), got = [];
  while (got.length < art.n && pool.length) got.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  world.sendNear(p, { t: 'art', id: p.id, k: 'draw', n: got.length, g: got, until: world.now + art.dur * 1000 });
  for (const i of got) blessing(world, p, FLAGS[i], art);
}
export function blessing(world, p, F, art) {
  const now = world.now;
  for (const q of friendsNear(world, p, p.x, p.z, art.party)) {
    if (F.buff) addBuff(world, q, { id: 'flag_' + F.id, name: F.name, ...Object.fromEntries(Object.entries(F.buff).map(([k, v]) => [k, v * art.pow])) }, art.dur);
    if (F.heal) { q.hp = Math.min(q.stats.mhp, q.hp + q.stats.mhp * F.heal * art.pow); world.sendVitals(q); world.sendHp(q); }
    if (F.cds) for (const k of Object.keys(q.cds)) if (k !== 'potion' && k !== 'mb_draw' && !k.endsWith('_ult') && q.cds[k] > now) { q.cds[k] = Math.max(now, q.cds[k] - F.cds * art.pow * 1000); world.send(q, { t: 'cd', k, until: q.cds[k] }); }
  }
  if (!F.weak) return;
  for (const m of monstersNear(world, p, p.x, p.z, art.party + 1)) if (m.state !== 'return' && !m.def.flee) { m.weakUntil = now + art.dur * 1000; m.weakPct = F.weak * art.pow; }
  const foe = p.duel ? duelOpponent(world, p) : null;
  if (foe && Math.hypot(foe.x - p.x, foe.z - p.z) < art.party + 1) { foe.weakUntil = now + art.dur * 600; foe.weakPct = F.weak * art.pow * 0.6; chill(world, foe, 1.2, 'slow'); }
}

// ---------------------------------------------------------------- 짚 인형
// 맞은 뒤에 부른다. dmg: 줄어든 뒤의 피해
export function dollHurt(world, p, dmg) {
  const D = p.doll, now = world.now;
  if (!D || now >= D.until) return;
  D.sum += (dmg * D.art.cut) / (1 - D.art.cut);
  if (now >= D.at) { D.at = now + 200; show(world, p, 'dollhit', p.x, p.z, 1); }
}
export const dollCut = (world, p) => (p.doll && world.now < p.doll.until ? 1 - p.doll.art.cut : 1);
export function burstDoll(world, p) {
  const { art, sum } = p.doll;
  p.doll = null;
  if (p.dead || p.gone) return;
  const mult = Math.min(art.cap, art.mult + (sum * art.keep) / Math.max(1, p.stats.atk));
  show(world, p, 'dollburst', p.x, p.z, art.rad);
  world.schedule(world.now + 160, () => { if (!p.gone && !p.dead) boom(world, p, p.x, p.z, art.rad, mult, 'doll', { stun: art.stun, cut: !!art.stun }); });
}

export function updateGods(world, p, now) {
  if (p.doll && now >= p.doll.until) burstDoll(world, p);
  if (p.gods && now >= p.gods.until) { p.gods = null; tellGods(world, p); }
}
export function clearGods(p) { const had = p.gods || p.doll; p.gods = p.doll = null; return !!had; }

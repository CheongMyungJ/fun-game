// 부적 그리기: 붓을 들면 둘레의 시간이 느려지고, 그은 무늬를 알아보아 도술을 낸다. 들판의 부적 자리도 여기서 받는다
//   { t:'tal', a:'open' } → { s:'open', until, ink, at?: 부적 자리 id } → { a:'draw', p:[획] } → 'talis' 를 둘레에 알리고 닫는다
import { PATTERNS, PATTERN_IDS, GRADES, INK, DRAW, readSpot, readStroke, chainOf } from '../../shared/talisman.js';
import { SECRETS, TAL_REACH, perk } from '../../shared/forms.js';
import { ST_STEALTH } from '../../shared/protocol.js';
import { stopLife } from './life.js';
import { standUp } from './inn.js';
import { dismount } from './horse.js';
import { knockback } from './monsters.js';
import { monstersNear } from './effects.js';
import { hitArt, friendsNear } from './arts.js';
import { questCredit } from './quests.js';
import { countDeed } from './deeds.js';
import { mateCall } from './mates.js';
import { endTaming } from './pets.js';
import { grantSecret, releaseForm, sendDos } from './form.js';
import { r2 } from './util.js';

export const inkMax = (p) => INK.max + (perk(p.dos, 'ink') ? 1 : 0);
const inkSec = (p) => INK.sec * (perk(p.dos, 'all') ? 0.75 : 1);
// 먹은 셈으로만 찬다: { n, at 마지막으로 찬 때 }
function ink(world, p) {
  const o = p.ink, now = world.now, max = inkMax(p), step = inkSec(p) * 1000;
  if (o.n >= max) { o.n = Math.min(o.n, max); o.at = now; return o; }
  const k = Math.floor((now - o.at) / step);
  if (k > 0) { o.n = Math.min(max, o.n + k); o.at = o.n >= max ? now : o.at + k * step; }
  return o;
}
export const inkOut = (world, p) => { const o = ink(world, p); return { n: o.n, max: inkMax(p), at: o.at, sec: inkSec(p) }; };
function spendInk(world, p) { const o = ink(world, p); if (o.n < 1) return false; if (o.n >= inkMax(p)) o.at = world.now; o.n--; sendInk(world, p); return true; }
const sendInk = (world, p) => world.send(p, { t: 'ink', ink: inkOut(world, p) });
export const knownPats = (p) => PATTERN_IDS.filter((id) => p.lv >= PATTERNS[id].lv);
// 아직 못 찾은 부적 자리 가운데 손 닿는 것
const spotAt = (world, p) => (p.run || p.grid || p.room ? null : SECRETS.find((s) => s.k === 'tal' && !p.dos.s.includes(s.id) && Math.hypot(s.x - p.x, s.z - p.z) < TAL_REACH) || null);

export function learnTal(world, p) {
  if (p.dos.tal) return;
  p.dos.tal = 1;
  p.ink = { n: inkMax(p), at: world.now };
  sendDos(world, p); sendInk(world, p);
  world.send(p, { t: 'talNew' });
  world.sys(p, '부적 그리는 법을 배웠습니다!', 'good');
}

function problem(world, p) {
  if (!p.dos.tal) return '아직 부적을 배우지 않았습니다. 범골 서쪽의 묘한 할미를 찾아가 보세요.';
  return handProblem(world, p);
}
export function handProblem(world, p) {
  if (p.dead || p.stunUntil > world.now) return '지금은 붓을 들 수 없습니다.';
  if (p.duel) return '결투에서는 부적을 쓰지 않습니다.';
  if (p.room || p.run?.pro) return '이곳에서는 부적을 쓸 수 없습니다.';
  if (p.carry) return '짐을 든 채로는 붓을 들 수 없습니다.';
  return '';
}

// ---------------------------------------------------------------- 둘레의 시간을 늦춘다
// 줄·해와 달처럼 때가 맞물린 싸움에서는 늦추지 않는다(덜 아픈 것은 그대로)
const steady = (m) => m.def.still || m.run?.tt || m.run?.sky || m.run?.awk;
export function holdNear(world, p, until) {
  const list = monstersNear(world, p, p.x, p.z, DRAW.near).filter((m) => m.state !== 'return' && !steady(m));
  for (const m of list) { m.holdUntil = until; m.holdK = m.def.boss || m.def.elite ? DRAW.strong : DRAW.slow; m.holdBy = p.id; }
  if (list.length) world.sendNear(p, { t: 'hold', by: p.id, dur: r2((until - world.now) / 1000), g: list.map((m) => [m.id, m.holdK]) });
  return list.some((m) => m.state !== 'idle');
}
export function unholdNear(world, p) {
  const g = [];
  for (const m of monstersNear(world, p, p.x, p.z, DRAW.near + 14)) if (m.holdBy === p.id && m.holdUntil > world.now) { m.holdUntil = 0; g.push([m.id, 1]); }
  if (g.length) world.sendNear(p, { t: 'hold', by: p.id, dur: 0, g });
}

export function closeDraw(world, p, s = '') {
  if (p.taming) endTaming(world, p);
  const d = p.draw;
  if (!d) return;
  p.draw = null;
  // 시간만 늦추고 아무것도 그리지 않으면 먹이 마른다(느린 시간을 공짜로 이어 쓰지 못하게)
  if (s !== 'done') { p.drawAt = world.now + 4000; if (d.held && !d.at && world.now - d.from > 1200) { spendInk(world, p); world.sys(p, '그리지 못한 부적 한 장이 말라 버렸습니다.', 'info'); } }
  unholdNear(world, p);
  world.sendNear(p, { t: 'brush', id: p.id, on: 0 }, p);
  world.send(p, { t: 'tal', s: s || 'close' });
}

export function handleTal(world, p, msg) {
  const now = world.now;
  if (msg.a === 'close') return closeDraw(world, p);
  if (msg.a === 'open') {
    if (p.taming || p.draw && now < p.draw.until) return;
    const why = problem(world, p), at = spotAt(world, p), o = ink(world, p);
    if (why || (!at && o.n < 1)) { world.send(p, { t: 'tal', s: 'no' }); if (why) world.sys(p, why, 'warn'); else sendInk(world, p); return; }
    if (now < p.drawAt) return world.send(p, { t: 'tal', s: 'no' });
    if (p.form) releaseForm(world, p, 'act');
    stopLife(world, p, ''); standUp(world, p); dismount(world, p, 'act');
    p.parry = null; p.emo = null; p.mv = 0;
    const sec = at ? DRAW.sec * 3 : DRAW.sec;      // 들판의 부적 자리에서는 느긋하게
    p.drawAt = now + 900;
    p.draw = { from: now, until: now + sec * 1000 + 350, at, held: holdNear(world, p, now + sec * 1000) };
    world.send(p, { t: 'tal', s: 'open', sec, at: at?.id, ink: inkOut(world, p), pre: pre(world, p) });
    world.sendNear(p, { t: 'brush', id: p.id, on: 1 }, p);
    return;
  }
  if (msg.a !== 'draw' || !p.draw || p.dead) return;
  if (now > p.draw.until) return closeDraw(world, p, 'late');
  const at = p.draw.at, read = at ? readSpot(msg.p, at.pat) : readStroke(msg.p, knownPats(p));
  if (!read) return world.send(p, { t: 'tal', s: 'miss' });
  if (at) {
    if (read.id !== at.pat) return world.send(p, { t: 'tal', s: 'wrong', k: read.id });
    if (at.night) { const d = world.dayTime(now); if (d > 0.24 && d < 0.78) return world.send(p, { t: 'tal', s: 'night' }); }
  }
  closeDraw(world, p, 'done');
  const last = p.lastTal, chain = !at && last && now < last.until ? chainOf(last.k, read.id) : null;
  if (!at && !spendInk(world, p)) return sendInk(world, p);
  p.lastTal = at || chain ? null : { k: read.id, until: now + DRAW.chain * 1000 };
  p.actReadyAt = Math.max(p.actReadyAt, now + 380);
  if (p.st & ST_STEALTH) { p.stealthUntil = 0; world.setSt(p, p.st & ~ST_STEALTH); }
  const k = GRADES[read.grade].k * (perk(p.dos, 'claw') ? 1.12 : 1), foe = at ? null : aim(world, p);
  const out = { t: 'talis', id: p.id, k: read.id, g: read.grade, sc: read.score, x: r2(p.x), z: r2(p.z), c: chain?.id, at: at?.id };
  if (at) { world.sendNear(p, out); world.schedule(now + 700, () => { if (!p.gone) grantSecret(world, p, at); }); } else CAST[read.id](world, p, k, foe, out, chain);
  questCredit(world, p, 'tal', read.id, 1); countDeed(world, p, 'tal', 1);
  if (read.grade === 4) { countDeed(world, p, 'talFine', 1); mateCall(world, p, 'tal4'); }
  if (chain) countDeed(world, p, 'talChain', 1);
}
const pre = (world, p) => (p.lastTal && world.now < p.lastTal.until ? p.lastTal.k : undefined);

// ---------------------------------------------------------------- 도술
const near = (world, p, rad, x = p.x, z = p.z) => monstersNear(world, p, x, z, rad).filter((m) => m.state !== 'return' && !m.diving).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
// 싸우던 놈이 먼저, 아니면 싸움 중인 가까운 놈, 그다음은 앞에 있는 놈
function aim(world, p) {
  const list = near(world, p, 14), hot = world.monsters.get(p.hitId);
  if (hot && !hot.dead && list.includes(hot)) return hot;
  return list.find((m) => m.target === p.id) || list.find((m) => m.state !== 'idle') || list[0] || null;
}
const later = (world, p, sec, fn) => world.schedule(world.now + sec * 1000, () => { if (!p.gone && !p.dead) fn(); });
const burst = (world, p, x, z, rad, mult, o = {}) => { for (const m of monstersNear(world, p, x, z, rad)) hitArt(world, p, m, mult, 'tal', { kind: 'skill', ...o }); };
const spot = (p, foe, d = 6) => (foe ? [foe.x, foe.z] : [p.x + Math.sin(p.r) * d, p.z + Math.cos(p.r) * d]);

const CAST = {
  fire(world, p, k, foe, out, chain) {
    const [x, z] = spot(p, foe), rad = chain ? 5.6 : 4.4;
    world.sendNear(p, { ...out, tx: r2(x), tz: r2(z), rad });
    if (chain) {      // 불바람: 자리에서 돌며 안쪽으로 빨아들인다
      for (let i = 0; i < 7; i++) later(world, p, 0.45 + i * 0.4, () => { for (const m of monstersNear(world, p, x, z, rad)) { hitArt(world, p, m, 1.35 * k, 'tal', { kind: 'skill' }); if (!m.dead) knockback(world, m, x, z, -1.6, 0); } });
      return;
    }
    later(world, p, 0.42, () => { burst(world, p, x, z, rad, 4.4 * k, { stun: 0.3 }); });
    for (let i = 1; i <= 3; i++) later(world, p, 0.42 + i * 0.7, () => burst(world, p, x, z, rad * 0.8, 0.65 * k, { kind: 'fx' }));
  },
  bolt(world, p, k, foe, out, chain) {
    const wet = chain?.id === 'wetbolt', eye = chain?.id === 'stormeye', n = wet ? 9 : 5, list = [];
    let from = p;
    while (foe && list.length < n) {
      list.push(foe); from = foe;
      foe = near(world, p, 8, from.x, from.z).find((m) => !list.includes(m)) || null;
    }
    world.sendNear(p, { ...out, m: list.map((m) => m.id) });
    list.forEach((m, i) => later(world, p, 0.3 + i * 0.09, () => { if (!m.dead) hitArt(world, p, m, (wet ? 4.6 : 3.8) * k * Math.max(0.55, 1 - i * 0.1), 'tal', { stun: wet ? 2 : 0.9, cut: true }); }));
    if (eye && list[0]) { const { x, z } = list[0]; for (let i = 0; i < 4; i++) later(world, p, 0.9 + i * 0.45, () => { world.sendNear(p, { t: 'fx', id: p.id, f: 'talbolt', x: r2(x), z: r2(z), rad: 5 }); burst(world, p, x, z, 5, 1.7 * k); }); }
  },
  moon(world, p, k, foe, out) {
    const sec = 6 + 2 * k, cut = Math.min(0.72, 0.38 * k + 0.08), us = friendsNear(world, p, p.x, p.z, 9);
    for (const q of us) { q.wardCut = q.wardUntil > world.now ? Math.max(cut, q.wardCut) : cut; q.wardUntil = world.now + sec * 1000; }
    if (k >= GRADES[4].k) { p.iframeFrom = world.now; p.iframeUntil = world.now + 1200; }
    world.sendNear(p, { ...out, d: r2(sec), m: us.map((q) => q.id) });
  },
  wave(world, p, k, foe, out, chain) {
    const us = friendsNear(world, p, p.x, p.z, 10);
    for (const q of us) {
      q.hp = Math.min(q.stats.mhp, q.hp + q.stats.mhp * (q === p ? 0.26 : 0.18) * k);
      if (q.coldUntil > world.now) { q.coldUntil = 0; world.sendNear(q, { t: 'cold', id: q.id, dur: 0, k: q.coldK }); }
      world.sendVitals(q); world.sendHp(q);
    }
    for (const e of p.band) if (!e.dead) { e.hp = Math.min(e.mhp, e.hp + e.mhp * 0.3 * k); world.sendHp(e); }
    const foes = near(world, p, 9);
    world.sendNear(p, { ...out, m: us.map((q) => q.id), rad: 9 });
    later(world, p, 0.35, () => {
      for (const m of foes) {
        if (m.dead) continue;
        if (chain) { m.weakUntil = world.now + 7000; m.weakPct = 0.25; m.blindUntil = world.now + 7000; hitArt(world, p, m, 2.6 * k, 'tal', { slow: { pct: 0.45, dur: 7 } }); } else hitArt(world, p, m, 1.1 * k, 'tal', { slow: { pct: 0.35, dur: 3 } });
        if (!m.dead) knockback(world, m, p.x, p.z, 2.4, p.r);
      }
    });
  },
  whirl(world, p, k, foe, out) {
    const [x, z] = spot(p, foe, 5), rad = 10;
    world.sendNear(p, { ...out, tx: r2(x), tz: r2(z), rad });
    for (let i = 0; i < 4; i++) later(world, p, 0.3 + i * 0.3, () => { for (const m of monstersNear(world, p, x, z, rad)) { hitArt(world, p, m, 0.8 * k, 'tal', { kind: 'skill', slow: { pct: 0.5, dur: 1.6 } }); if (!m.dead) knockback(world, m, x, z, -4.2, 0); } });
  },
  star(world, p, k, foe, out, chain) {
    const foes = near(world, p, 13), n = chain ? 14 : 8, pts = [];
    for (let i = 0; i < n; i++) {
      const m = foes[i % Math.max(1, Math.min(foes.length, n))], a = Math.random() * Math.PI * 2, d = m ? Math.random() * 1.2 : 3 + Math.random() * 6;
      pts.push([r2((m || p).x + Math.sin(a) * d), r2((m || p).z + Math.cos(a) * d)]);
    }
    world.sendNear(p, { ...out, pts });
    pts.forEach(([x, z], i) => later(world, p, 0.55 + i * 0.13, () => {
      burst(world, p, x, z, 2.6, 2.1 * k);
      if (chain) { p.hp = Math.min(p.stats.mhp, p.hp + p.stats.mhp * 0.015); p.mp = Math.min(p.stats.mmp, p.mp + p.stats.mmp * 0.03); if (i % 4 === 3) world.sendVitals(p); }
    }));
  },
};

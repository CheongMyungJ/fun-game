// 미리내 몬스터만의 버릇(shared/mirimon.js): 별해파리 사이의 번갯줄, 고인돌 거인의 덮개돌, 쳐다보면 커지는 어둑이, 눈앞을 가리는 먹물
//   m.bolt  이어진 짝의 id, m.boltAt 다음 번개      m.grow 0..1 어둑이의 크기, m.peak 이번에 가장 컸던 때
import { ST_STUN } from '../../shared/protocol.js';
import { gridOf } from './aoi.js';
import { stunMonster, monsterHit } from './monsters.js';
import { r2, normAngle } from './util.js';

export const MIRI_RULE = {
  boltWarn: 0.85, boltWid: 1.0, zap: 2.6,                                  // 번갯줄: 예고, 반폭, 짝을 잃은 놈이 굳는 시간
  capAt: 0.5, capStun: 1.6, capHaste: 1.35,                                // 덮개돌
  look: 15, lookAng: 0.8, up: 4.5, down: 1.3, pop: 0.5, popStun: 3, popFrail: 0.4, atk: 0.5, thick: 0.4,      // 어둑이: 보는 거리·각도, 커지고 작아지는 데 걸리는 시간
};
const R = MIRI_RULE;
const setForm = (world, m, f) => { if (m.form !== f) { m.form = f; world.sendNear(m, { t: 'form', id: m.id, f }); } };
const awake = (m, now) => !m.dead && !m.diving && m.state !== 'idle' && m.state !== 'return' && now >= m.stunUntil;

// (x,z) 에서 선분 ab 까지
function toSeg(x, z, a, b) {
  const dx = b.x - a.x, dz = b.z - a.z, L = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / L));
  return Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
}
function boltTick(world, m, now) {
  const L = m.def.link;
  if (now < (m.boltAt || 0) || !awake(m, now)) return;
  m.boltAt = now + 400;
  let o = null, best = L.r;
  gridOf(world, m).forNear(m.cell, (c) => { for (const e of c.others) if (e.kind === 'm' && e.type === m.type && e.id > m.id && awake(e, now) && now >= (e.boltAt || 0)) { const d = Math.hypot(e.x - m.x, e.z - m.z); if (d < best) { best = d; o = e; } } });
  if (!o) return;
  m.bolt = o.id; o.bolt = m.id; m.boltAt = o.boltAt = now + L.every;
  world.sendNear(m, { t: 'bolt', a: m.id, b: o.id, w: R.boltWarn });
  world.schedule(now + R.boltWarn * 1000, () => {
    if (!awake(m, world.now) || !awake(o, world.now) || Math.hypot(o.x - m.x, o.z - m.z) > L.r + 5) return;
    const g = gridOf(world, m), seen = new Set();
    for (const e of [m, o]) g.forNear(e.cell, (c) => { for (const p of c.players) if (!p.dead && !p.away && !seen.has(p) && toSeg(p.x, p.z, m, o) < R.boltWid) { seen.add(p); monsterHit(world, m, p, { mult: L.mult }); } });
  });
}
// 한쪽이 쓰러지면 이어져 있던 놈이 감전된다
export function boltKill(world, m) {
  const o = m.bolt && world.monsters.get(m.bolt);
  if (!o || o.dead || o.bolt !== m.id || Math.hypot(o.x - m.x, o.z - m.z) > m.def.link.r + 6) return;
  o.bolt = 0;
  world.sendNear(o, { t: 'bolt', a: m.id, b: o.id, z: 1, x: r2(m.x), y: r2(m.z) });
  if (stunMonster(world, o, R.zap)) world.setSt(o, o.st | ST_STUN);
}

// 덮개돌: 맞을 때마다 살핀다
export function capHurt(world, m) {
  if (!m.armor || m.dead || (m.hp > m.mhp * R.capAt && world.now >= m.brokenUntil)) return;
  m.armor = 0; m.haste = R.capHaste; m.cur = null; m.forced = -1; if (m.state === 'windup') m.state = 'chase';
  setForm(world, m, 0);
  m.stunUntil = Math.max(m.stunUntil, world.now + R.capStun * 1000); world.setSt(m, m.st | ST_STUN);
}
export function resetTrick(world, m) {
  if (m.def.cap && !m.armor) { m.armor = m.def.cap; m.haste = 1; setForm(world, m, 1); }
  if (m.def.gaze && m.grow) { m.grow = m.peak = 0; m.atkMul = 1; m.frail = 0; setForm(world, m, 0); }
  m.bolt = 0;
}

// 어둑이가 폭삭 꺼진다
export function popMurk(world, m) {
  if (m.dead || !m.def.gaze) return;
  m.grow = m.peak = 0; m.atkMul = 1; m.cur = null; m.forced = -1; if (m.state === 'windup') m.state = 'chase';
  setForm(world, m, 0);
  world.sendNear(m, { t: 'pop', id: m.id });
  const dur = stunMonster(world, m, R.popStun); if (dur) world.setSt(m, m.st | ST_STUN);
  m.frail = R.popFrail; const seq = m.popN = (m.popN || 0) + 1;
  world.schedule(world.now + dur * 1000 + 200, () => { if (m.popN === seq) m.frail = 0; });
}
// 그 사람이 (x,z) 쪽을 보고 있는가
export const looking = (p, x, z, ang = R.lookAng) => Math.abs(normAngle(Math.atan2(x - p.x, z - p.z) - p.r)) < ang;
function gazeTick(world, m, now, dt) {
  if (!awake(m, now) || now < m.stunUntil) return;
  let n = 0;
  gridOf(world, m).forNear(m.cell, (c) => { for (const p of c.players) if (!p.dead && !p.away && Math.hypot(p.x - m.x, p.z - m.z) < R.look && looking(p, m.x, m.z)) n++; });
  const g = m.grow || 0;
  m.grow = n ? Math.min(1, g + (dt / R.up) * (1 + 0.3 * (n - 1))) : Math.max(0, g - dt / R.down);
  m.peak = Math.max(m.peak || 0, m.grow);
  m.atkMul = 1 + R.atk * m.grow;
  if (m.grow <= 0 && m.peak >= R.pop) return popMurk(world, m);
  if (m.grow <= 0) m.peak = 0;
  setForm(world, m, Math.round(m.grow * 10));
}
// 긴 그림자: 해는 동쪽 바다에 걸려 있다. 해를 등지고 선 쪽에서 맞으면 그림자가 짧아져 더 아프다
export const sunlit = (m, p) => (m.def.sun && p.x - m.x > 0.55 * Math.hypot(p.x - m.x, p.z - m.z) ? 1 + m.def.sun : 1);
export const thick = (m) => 1 - R.thick * (m.grow || 0);

export function miriTick(world, m, now, dt) { if (m.def.link) boltTick(world, m, now); else if (m.def.gaze) gazeTick(world, m, now, dt); }

// 먹물 깃: 눈앞이 캄캄해진다(보이는 것만 가린다)
export function darken(world, p, sec) { if (!p.dead && world.now >= p.graceUntil) world.send(p, { t: 'dark', dur: r2(sec) }); }

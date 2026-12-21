// 몬스터: 스폰, AI(배회 → 추격 → 예고 공격 → 경직 → 귀환), 사망 처리
import { MONSTERS } from '../../shared/monsters.js';
import { terrainHeight, inTown, inBounds } from '../../shared/world.js';
import { ST_DEAD, ST_STUN, ST_STEALTH, ST_COMBAT } from '../../shared/protocol.js';
import { calcDamage } from '../../shared/formulas.js';
import { inShape, spawnProjectiles, damagePlayer } from './combat.js';
import { isInvulnerable } from './player.js';
import { rewardKill } from './rewards.js';
import { r2 } from './util.js';

const PLAYER_RADIUS = 0.4;
const CORPSE_MS = 1500;

// 몬스터가 설 수 있는 곳인가
export function monsterOk(def, x, z) {
  if (!inBounds(x, z) || inTown(x, z)) return false;
  return terrainHeight(x, z) > (def.amphibious ? -0.8 : 0.3);
}

export function spawnMonster(world, slot) {
  const sp = slot.spawn, def = MONSTERS[sp.m];
  let x = sp.x, z = sp.z;
  for (let i = 0; i < 40; i++) {
    const a = Math.random() * Math.PI * 2, rad = Math.sqrt(Math.random()) * sp.r;
    const cx = sp.x + Math.sin(a) * rad, cz = sp.z + Math.cos(a) * rad;
    if (monsterOk(def, cx, cz)) { x = cx; z = cz; break; }
  }
  const now = world.now;
  const m = {
    id: world.nextId++, kind: 'm', isPlayer: false, def, type: def.id, slot,
    hx: x, hz: z, x, z, r: Math.random() * Math.PI * 2 - Math.PI, mv: 0, st: 0, cell: -1, moved: false,
    hp: def.hp, mhp: def.hp, dead: false, awake: false,
    state: 'idle', target: 0, cur: null, until: 0, gcd: 0, returnUntil: 0,
    atkReady: def.attacks.map(() => 0),
    meleeStop: Math.max(0.9, Math.min(...def.attacks.map((a) => a.trigger)) * 0.75),
    stunUntil: 0, slowUntil: 0, slowPct: 0,
    dmgBy: new Map(), nextScan: now + Math.random() * 400, nextWander: now + 2000 + Math.random() * 6000, wander: null,
  };
  world.monsters.set(m.id, m);
  world.grid.add(m);
  slot.mon = m;
  if (def.boss) world.bossUp(m);
  return m;
}

function setMv(world, m, v) {
  if (m.mv !== v) { m.mv = v; world.markMoved(m); }
}

// (tx,tz)로 한 걸음. 도착했거나 막혔으면 true
function stepToward(world, m, tx, tz, speed, dt) {
  const dx = tx - m.x, dz = tz - m.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.05) { setMv(world, m, 0); return true; }
  const step = Math.min(d, speed * dt);
  const ux = dx / d, uz = dz / d;
  m.r = Math.atan2(dx, dz);
  let nx = m.x + ux * step, nz = m.z + uz * step;
  if (!monsterOk(m.def, nx, nz)) {
    // 옆으로 미끄러져 본다
    nx = m.x + uz * step; nz = m.z - ux * step;
    if (!monsterOk(m.def, nx, nz)) {
      nx = m.x - uz * step; nz = m.z + ux * step;
      if (!monsterOk(m.def, nx, nz)) { setMv(world, m, 0); return true; }
    }
  }
  m.mv = 1;
  world.moveEnt(m, nx, nz);
  return step >= d - 1e-6;
}

function validTarget(t) {
  return !!t && !t.dead && !t.gone && !(t.st & ST_STEALTH) && !inTown(t.x, t.z);
}

function findTarget(world, m, range) {
  let best = null, bestD = range;
  world.grid.forNear(m.cell, (c) => {
    for (const p of c.players) {
      if (!validTarget(p)) continue;
      const d = Math.hypot(p.x - m.x, p.z - m.z);
      if (d <= bestD) { bestD = d; best = p; }
    }
  });
  return best;
}

function pickAttacker(world, m) {
  let best = null, bestD = m.def.aggro * 2 + 6;
  for (const pid of m.dmgBy.keys()) {
    const p = world.players.get(pid);
    if (!validTarget(p)) continue;
    const d = Math.hypot(p.x - m.x, p.z - m.z);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

// 공격받거나 플레이어를 발견했을 때
export function engage(world, m, p) {
  if (m.dead || m.state === 'return') return;
  if (m.state === 'idle') {
    m.target = p.id;
    m.state = 'chase';
    m.wander = null;
    m.gcd = world.now + 250;
    m.awake = true;
    world.setSt(m, m.st | ST_COMBAT);
  } else if (!m.target) {
    m.target = p.id;
  }
}

function startReturn(world, m, now) {
  m.state = 'return';
  m.target = 0;
  m.cur = null;
  m.dmgBy.clear();
  m.returnUntil = now + 12000;
  if (m.hp < m.mhp) { m.hp = m.mhp; world.sendHp(m); }
  world.setSt(m, m.st & ~ST_COMBAT);
}

function idle(world, m, now, dt) {
  if (now >= m.nextScan) {
    m.nextScan = now + 350 + Math.random() * 100;
    const t = findTarget(world, m, m.def.aggro);
    if (t) { engage(world, m, t); return; }
  }
  if (m.wander) {
    if (stepToward(world, m, m.wander.x, m.wander.z, m.def.speed * 0.4, dt)) { m.wander = null; setMv(world, m, 0); }
  } else if (now >= m.nextWander) {
    m.nextWander = now + 4000 + Math.random() * 7000;
    const a = Math.random() * Math.PI * 2, rad = 1.5 + Math.random() * 4;
    const x = m.hx + Math.sin(a) * rad, z = m.hz + Math.cos(a) * rad;
    if (monsterOk(m.def, x, z)) m.wander = { x, z };
  }
}

// 같은 셀의 다른 몬스터와 겹치지 않게 살짝 밀어낸다
function separate(world, m, dt) {
  const cell = world.grid.cells[m.cell];
  for (const o of cell.others) {
    if (o === m || o.kind !== 'm' || o.dead) continue;
    let dx = m.x - o.x, dz = m.z - o.z;
    const min = (m.def.radius + o.def.radius) * 0.9;
    const dd = dx * dx + dz * dz;
    if (dd >= min * min) continue;
    let d = Math.sqrt(dd);
    if (d < 1e-3) { const a = (m.id * 2.399) % (Math.PI * 2); dx = Math.sin(a); dz = Math.cos(a); d = 1; }
    const push = Math.min(min - d + 0.01, m.def.speed * dt * 0.7);
    const nx = m.x + (dx / d) * push, nz = m.z + (dz / d) * push;
    if (monsterOk(m.def, nx, nz)) world.moveEnt(m, nx, nz);
    return;
  }
}

function chase(world, m, now, dt) {
  const def = m.def;
  let t = world.players.get(m.target);
  const dHome = Math.hypot(m.x - m.hx, m.z - m.hz);
  if (dHome > def.leash) return startReturn(world, m, now);
  if (!validTarget(t)) {
    t = pickAttacker(world, m);
    if (!t) return startReturn(world, m, now);
    m.target = t.id;
  }
  const dx = t.x - m.x, dz = t.z - m.z, d = Math.hypot(dx, dz);
  if (d > def.leash + 12) return startReturn(world, m, now);

  if (now >= m.gcd) {
    let best = -1;
    for (let i = 0; i < def.attacks.length; i++) {
      const a = def.attacks[i];
      if (now < m.atkReady[i] || d > a.trigger + 0.4) continue;
      if (a.charge && d < Math.min(3, a.trigger * 0.4)) continue;
      if (best < 0 || a.cd > def.attacks[best].cd) best = i;
    }
    if (best >= 0) return startAttack(world, m, t, best, now);
  }

  if (d > m.meleeStop) {
    const speed = def.speed * (now < m.slowUntil ? 1 - m.slowPct : 1);
    stepToward(world, m, t.x, t.z, speed, dt);
    separate(world, m, dt);
  } else {
    const r = Math.atan2(dx, dz);
    if (Math.abs(r - m.r) > 0.08 || m.mv) { m.r = r; m.mv = 0; world.markMoved(m); }
  }
}

function startAttack(world, m, t, idx, now) {
  const a = m.def.attacks[idx];
  const r = Math.atan2(t.x - m.x, t.z - m.z);
  m.r = r; m.mv = 0;
  m.cur = { idx, at: now + a.windup * 1000, x: m.x, z: m.z, r, tx: t.x, tz: t.z };
  m.state = 'windup';
  m.atkReady[idx] = now + (a.windup + a.cd) * 1000;
  world.markMoved(m);
  const msg = { t: 'matk', id: m.id, a: idx, x: r2(m.x), z: r2(m.z), r: r2(r) };
  if (a.atTarget) { msg.tx = r2(t.x); msg.tz = r2(t.z); }
  world.sendNear(m, msg);
}

function monsterHit(world, m, p, a) {
  if (p.dead) return;
  if (isInvulnerable(p, world.now)) { world.sendNear(p, { t: 'miss', s: m.id, g: p.id }); return; }
  damagePlayer(world, m.id, p, calcDamage(m.def.atk, a.mult, p.stats.def, false, Math.random()));
}

function resolveAttack(world, m, now) {
  const cur = m.cur, a = m.def.attacks[cur.idx];
  m.cur = null;
  if (a.shape === 'proj') {
    spawnProjectiles(world, m.id, false, cur.x, cur.z, cur.r, a, null, m.def.atk);
    // 한 번의 발사(일제 사격)당 메시지 하나. 클라이언트가 같은 공식(projAngle)으로 n 발을 펼친다
    world.sendNear(m, { t: 'proj', id: m.id, x: r2(cur.x), z: r2(cur.z), r: r2(cur.r), speed: a.speed, range: a.range, rad: a.rad, n: a.n || 1, spread: a.spread || 0 });
  } else {
    let shape = a, ox = cur.x, oz = cur.z;
    if (a.shape === 'circle' && a.atTarget) {
      ox = cur.tx; oz = cur.tz;
      shape = { shape: 'circle', rad: a.rad, fwd: 0 };
      if (a.leap && monsterOk(m.def, ox, oz)) world.moveEnt(m, ox, oz);
    }
    const victims = [];
    world.grid.forNear(world.grid.cellOf(ox, oz), (c) => {
      for (const p of c.players) if (!p.dead && inShape(shape, ox, oz, cur.r, p.x, p.z, PLAYER_RADIUS)) victims.push(p);
    });
    for (const p of victims) monsterHit(world, m, p, a);
    if (a.charge) {
      const fx = Math.sin(cur.r), fz = Math.cos(cur.r);
      let x = m.x, z = m.z;
      for (let s = 0.5; s <= a.len; s += 0.5) {
        const nx = m.x + fx * s, nz = m.z + fz * s;
        if (!monsterOk(m.def, nx, nz)) break;
        x = nx; z = nz;
      }
      world.moveEnt(m, x, z);
    }
  }
  m.state = 'recover';
  m.until = now + (a.recover ?? 0.4) * 1000;
  m.gcd = m.until + 200;
}

export function updateMonster(world, m, now, dt) {
  if (m.dead) return;
  if (m.stunUntil) {
    if (now < m.stunUntil) { setMv(world, m, 0); return; }
    m.stunUntil = 0;
    world.setSt(m, m.st & ~ST_STUN);
  }
  switch (m.state) {
    case 'idle': idle(world, m, now, dt); break;
    case 'chase': chase(world, m, now, dt); break;
    case 'windup': if (now >= m.cur.at) resolveAttack(world, m, now); break;
    case 'recover': if (now >= m.until) m.state = 'chase'; break;
    case 'return':
      if (now > m.returnUntil) world.moveEnt(m, m.hx, m.hz);
      if (stepToward(world, m, m.hx, m.hz, m.def.speed * 1.6, dt)) {
        if (Math.hypot(m.x - m.hx, m.z - m.hz) > 1) world.moveEnt(m, m.hx, m.hz);
        m.state = 'idle';
        m.nextScan = now + 600;
        setMv(world, m, 0);
      }
      break;
    default: break;
  }
}

// 기절 적용(보스는 짧게, 예고 중인 보스는 무시). 실제 적용된 시간(초)을 돌려준다
export function stunMonster(world, m, sec) {
  const boss = !!m.def.boss;
  if (boss && m.state === 'windup') return 0;
  const dur = sec * (boss ? 0.3 : 1);
  m.stunUntil = Math.max(m.stunUntil, world.now + dur * 1000);
  if (m.state === 'windup') { m.cur = null; m.state = 'chase'; }   // 예고 중이던 공격은 취소된다
  return dur;
}

// 넉백. 예고 중에는 밀리지 않는다. 밀렸으면 true
export function knockback(world, m, fromX, fromZ, dist, fallbackR) {
  if (m.state === 'windup') return false;
  dist *= m.def.boss ? 0.2 : 1;
  let dx = m.x - fromX, dz = m.z - fromZ;
  let d = Math.hypot(dx, dz);
  if (d < 0.05) { dx = Math.sin(fallbackR); dz = Math.cos(fallbackR); d = 1; }
  for (let s = dist; s > 0.2; s -= 0.5) {
    const nx = m.x + (dx / d) * s, nz = m.z + (dz / d) * s;
    if (monsterOk(m.def, nx, nz)) { world.moveEnt(m, nx, nz); return true; }
  }
  return false;
}

export function killMonster(world, m, killer) {
  const now = world.now;
  m.dead = true; m.hp = 0; m.state = 'dead'; m.cur = null; m.awake = false; m.mv = 0;
  m.st = ST_DEAD;
  world.sendNear(m, { t: 'die', id: m.id, by: killer ? killer.id : 0 });
  m.slot.respawnAt = now + CORPSE_MS + m.slot.spawn.respawn * 1000;
  rewardKill(world, m, killer);
  world.schedule(now + CORPSE_MS, () => {
    world.grid.remove(m);
    world.monsters.delete(m.id);
    if (m.slot.mon === m) m.slot.mon = null;
  });
}

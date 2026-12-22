// 몬스터: 스폰, AI(배회 → 추격 → 예고 공격 → 경직 → 귀환), 우두머리 단계, 위험 지대, 사망 처리
import { MONSTERS, ELITE_IDS, eliteDef, scaleDef } from '../../shared/monsters.js';
import { terrainHeight, inTown, inBounds } from '../../shared/world.js';
import { ST_DEAD, ST_STUN, ST_STEALTH, ST_COMBAT, ST_BROKEN } from '../../shared/protocol.js';
import { hurtDamage } from '../../shared/formulas.js';
import { inShape } from '../../shared/geom.js';
import { spawnProjectiles, damagePlayer } from './combat.js';
import { isInvulnerable } from './player.js';
import { rewardKill } from './rewards.js';
import { gridOf } from './aoi.js';
import { onEvade, onKill, poiseMax } from './effects.js';
import { trialKill } from './trial.js';
import { eventKill } from './events.js';
import { r2 } from './util.js';

const PLAYER_RADIUS = 0.4;
const CORPSE_MS = 1500;

// 몬스터가 설 수 있는 곳인가
export function monsterOk(def, x, z) {
  if (!inBounds(x, z) || inTown(x, z)) return false;
  return terrainHeight(x, z) > (def.amphibious ? -0.8 : 0.3);
}

// (x,z) 둘레 r 안에서 설 수 있는 자리
export function spotNear(def, x, z, r) {
  for (let i = 0; i < 40; i++) {
    const a = Math.random() * Math.PI * 2, rad = Math.sqrt(Math.random()) * r;
    const cx = x + Math.sin(a) * rad, cz = z + Math.cos(a) * rad;
    if (monsterOk(def, cx, cz)) return [cx, cz];
  }
  return [x, z];
}

// 야생 몬스터. 드물게 정예로 나온다
export function spawnMonster(world, slot) {
  const sp = slot.spawn;
  let def = MONSTERS[sp.m];
  if (!def.boss && def.lv >= 3 && Math.random() < world.eliteChance) def = eliteDef(def, ELITE_IDS[Math.floor(Math.random() * ELITE_IDS.length)]);
  const [x, z] = spotNear(def, sp.x, sp.z, sp.r);
  const m = createMonster(world, def, x, z, { slot });
  slot.mon = m;
  if (def.boss) world.bossUp(m);
  return m;
}

// o: { slot 야생 자리, run 시련, ev 돌발 사건, by 부른 우두머리 id }. slot 이 없으면 죽은 뒤 다시 나오지 않는다
export function createMonster(world, def, x, z, o = {}) {
  const now = world.now;
  const m = {
    id: world.nextId++, kind: 'm', isPlayer: false, def, type: def.id, slot: o.slot || null, run: o.run || null, ev: o.ev || null, by: o.by || 0,
    grid: o.run ? o.run.grid : null,
    hx: x, hz: z, x, z, r: Math.random() * Math.PI * 2 - Math.PI, mv: 0, st: 0, cell: -1, moved: false,
    hp: def.hp, mhp: def.hp, dead: false, awake: false,
    state: 'idle', target: 0, cur: null, until: 0, gcd: 0, returnUntil: 0,
    atkReady: def.attacks.map(() => 0),
    meleeStop: def.attacks.length ? Math.max(0.9, Math.min(...def.attacks.map((a) => a.trigger)) * 0.75) : 1,
    phase: 0, haste: 1, atkMul: 1, forced: -1, hazSeq: 0, poise: 0, poiseMax: poiseMax(def), brokenUntil: 0, lostAt: 0,
    stunUntil: 0, slowUntil: 0, slowPct: 0,
    dmgBy: new Map(), nextScan: now + Math.random() * 400, nextWander: now + 2000 + Math.random() * 6000, wander: null,
  };
  world.monsters.set(m.id, m);
  gridOf(world, m).add(m);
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
  gridOf(world, m).forNear(m.cell, (c) => {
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
    // 큰 기술이 처음부터 줄줄이 나오지 않게 조금씩 미뤄 둔다
    m.def.attacks.forEach((a, i) => { if (a.cd > 5) m.atkReady[i] = Math.max(m.atkReady[i], world.now + a.cd * 1000 * (0.15 + 0.45 * Math.random())); });
    world.setSt(m, m.st | ST_COMBAT);
  } else if (!m.target) {
    m.target = p.id;
  }
}

function startReturn(world, m, now) {
  m.state = 'return';
  m.target = 0;
  m.cur = null; m.forced = -1; m.hazSeq++;
  m.dmgBy.clear();
  m.poise = 0; m.poiseMax = poiseMax(m.def);
  if (m.phase) { m.phase = 0; m.haste = m.atkMul = 1; world.sendNear(m, { t: 'phase', id: m.id, p: 0 }); }
  dismissCalled(world, m);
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
  const cell = gridOf(world, m).cells[m.cell];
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
  if (dHome > def.leash && !m.run) return startReturn(world, m, now);
  if (!validTarget(t)) {
    // 싸우던 상대가 숨었으면 바로 돌아서지 않고 잠시 두리번거린다
    const hid = t && !t.dead && !t.gone && t.st & ST_STEALTH && Math.hypot(t.x - m.x, t.z - m.z) < def.leash;
    if (hid && !pickAttacker(world, m)) {
      m.lostAt ||= now;
      if (now - m.lostAt < 7000) { setMv(world, m, 0); return; }
    }
    t = m.run ? findTarget(world, m, 99) : pickAttacker(world, m);
    if (!t && m.run) { setMv(world, m, 0); return; }      // 시련에서는 물러가지 않고 기다린다
    if (!t) return startReturn(world, m, now);
    m.target = t.id;
  }
  m.lostAt = 0;
  const dx = t.x - m.x, dz = t.z - m.z, d = Math.hypot(dx, dz);
  if (d > def.leash + 12 && !m.run) return startReturn(world, m, now);

  if (now >= m.gcd) {
    let best = -1;
    for (let i = 0; i < def.attacks.length; i++) {
      const a = def.attacks[i];
      if (now < m.atkReady[i] || d > a.trigger + 0.4 || (a.ph || 0) > m.phase) continue;
      if (a.charge && d < Math.min(3, a.trigger * 0.4)) continue;
      if (best < 0 || a.cd > def.attacks[best].cd) best = i;
    }
    if (best >= 0) return startAttack(world, m, t, best, now);
  }

  if (d > m.meleeStop) {
    const speed = def.speed * m.haste * (now < m.slowUntil ? 1 - m.slowPct : 1);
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
  m.atkReady[idx] = now + (a.windup + a.cd / m.haste) * 1000;
  world.markMoved(m);
  const msg = { t: 'matk', id: m.id, a: idx, x: r2(m.x), z: r2(m.z), r: r2(r) };
  if (a.atTarget) { msg.tx = r2(t.x); msg.tz = r2(t.z); }
  world.sendNear(m, msg);
}

function monsterHit(world, m, p, a) {
  if (p.dead) return;
  if (isInvulnerable(p, world.now)) { world.sendNear(p, { t: 'miss', s: m.id, g: p.id }); onEvade(world, p); return; }
  const dmg = hurtDamage(m.def.atk * m.atkMul, a.mult, p.stats.def, m.def.lv, Math.random());
  damagePlayer(world, m.id, p, dmg);
  if (m.def.elite === 'leech' && !m.dead) { m.hp = Math.min(m.mhp, m.hp + dmg * 4); world.sendHp(m); }
}

// ---------------------------------------------------------------- 위험 지대: 바닥에 예고가 뜨고 delay 뒤에 터진다
// hit: 여러 개를 한꺼번에 깔 때 같은 사람이 연달아 맞지 않게 함께 쓰는 Map
function hazard(world, m, a, x, z, rad, delay, hit) {
  world.sendAt(gridOf(world, m), x, z, { t: 'haz', id: m.id, x: r2(x), z: r2(z), rad, dur: r2(delay) });
  world.schedule(world.now + delay * 1000, () => {
    if (m.dead && !a.after) return;
    const g = gridOf(world, m), now = world.now;
    g.forNear(g.cellOf(x, z), (c) => {
      for (const p of c.players) {
        if (p.dead || Math.hypot(p.x - x, p.z - z) > rad + PLAYER_RADIUS * 0.5 || now - (hit.get(p.id) || 0) < 500) continue;
        hit.set(p.id, now);
        monsterHit(world, m, p, a);
      }
    });
  });
}

function castHazards(world, m, cur, a) {
  const hit = new Map(), seq = ++m.hazSeq;
  if (a.pat === 'rain') {
    for (let i = 0; i < a.n; i++) {
      const ang = Math.random() * Math.PI * 2, d = i ? Math.sqrt(Math.random()) * a.spread : 0;      // 첫 발은 대상이 선 자리
      hazard(world, m, a, cur.tx + Math.sin(ang) * d, cur.tz + Math.cos(ang) * d, a.rad, a.delay + i * 0.05, hit);
    }
  } else if (a.pat === 'line') {
    for (let i = 0; i < a.n; i++) {
      const d = m.def.radius + a.rad * (0.9 + i * 1.6);
      hazard(world, m, a, cur.x + Math.sin(cur.r) * d, cur.z + Math.cos(cur.r) * d, a.rad, a.delay + i * a.gap, hit);
    }
  } else {
    // chase: 싸우고 있는 사람들의 발밑을 돌아가며 노린다
    for (let i = 0; i < a.n; i++) world.schedule(world.now + i * a.gap * 1000, () => {
      if (m.dead || m.hazSeq !== seq) return;
      const list = [];
      gridOf(world, m).forNear(m.cell, (c) => { for (const p of c.players) if (validTarget(p) && Math.hypot(p.x - m.x, p.z - m.z) < 30) list.push(p); });
      const t = world.players.get(m.target);
      const p = list.length > 1 && i % 2 ? list[Math.floor(Math.random() * list.length)] : validTarget(t) ? t : list[0];
      if (p) hazard(world, m, a, p.x, p.z, a.rad, a.delay, hit);
    });
  }
}

// ---------------------------------------------------------------- 우두머리 단계
export function checkPhase(world, m) {
  const ph = m.def.phases?.[m.phase];
  if (!ph || m.hp > m.mhp * ph.at) return;
  m.phase++;
  m.haste = ph.haste || 1; m.atkMul = ph.atk || 1;
  const now = world.now;
  if (now >= m.brokenUntil) { m.cur = null; m.forced = -1; m.state = 'recover'; m.until = now + 1100; m.gcd = m.until; }
  world.sendNear(m, { t: 'phase', id: m.id, p: m.phase, text: ph.text });
  if (ph.call) callHelp(world, m, ph.call);
}
function callHelp(world, m, call) {
  const base = scaleDef(MONSTERS[call.m], Math.max(1, m.def.lv - 2), { hp: 0.6, atk: 0.8 });
  const def = { ...base, xp: Math.round(base.xp * 0.25), eq: { ...base.eq, p: 0 }, leash: m.def.leash + 10, aggro: 30 };
  for (let i = 0; i < call.n; i++) {
    const [x, z] = spotNear(def, m.x, m.z, 6);
    const c = createMonster(world, def, x, z, { run: m.run, ev: m.ev, by: m.id });
    c.awake = true;
    if (m.run) m.run.mons.add(c);
    const t = world.players.get(m.target);
    if (t) engage(world, c, t);
  }
}
// 부른 졸개는 우두머리와 함께 사라진다
function dismissCalled(world, m) {
  if (!m.def.phases) return;
  for (const c of world.monsters.values()) if (c.by === m.id && !c.dead) removeMonster(world, c);
}
// 보상 없이 치운다
export function removeMonster(world, m) {
  if (m.dead) return;
  m.dead = true; m.hp = 0; m.state = 'dead'; m.cur = null; m.awake = false; m.st = ST_DEAD;
  world.sendNear(m, { t: 'die', id: m.id, by: 0 });
  if (m.run) m.run.mons.delete(m);
  world.schedule(world.now + CORPSE_MS, () => dropEntity(world, m));
}
function dropEntity(world, m) {
  gridOf(world, m).remove(m);
  world.monsters.delete(m.id);
  if (m.slot && m.slot.mon === m) m.slot.mon = null;
}

function resolveAttack(world, m, now) {
  const cur = m.cur, a = m.def.attacks[cur.idx];
  m.cur = null;
  if (a.shape === 'haz') {
    castHazards(world, m, cur, a);
  } else if (a.shape === 'proj') {
    spawnProjectiles(world, m.id, false, cur.x, cur.z, cur.r, a, null, m.def.atk * m.atkMul, gridOf(world, m), m.def.lv);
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
    const g = gridOf(world, m);
    g.forNear(g.cellOf(ox, oz), (c) => {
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
  // 이어지는 공격: 경직 없이 곧바로
  if (a.next !== undefined && Math.random() < (a.nextP ?? 1)) { m.forced = a.next; m.until = now + 160; }
}

// 달아나는 몬스터(금도깨비): 가까운 사람의 반대쪽으로 뛴다
function flee(world, m, now, dt) {
  const t = findTarget(world, m, 26);
  if (!t) return idle(world, m, now, dt);
  if (!m.fleeTo || now >= m.nextWander || Math.hypot(m.fleeTo.x - m.x, m.fleeTo.z - m.z) < 1) {
    m.nextWander = now + 900 + Math.random() * 700;
    const away = Math.atan2(m.x - t.x, m.z - t.z);
    let best = null, bestD = -1;
    for (let i = 0; i < 9; i++) {
      const a = away + (Math.random() - 0.5) * (i < 5 ? 1.8 : 5.6), d = 7 + Math.random() * 5;
      const x = m.x + Math.sin(a) * d, z = m.z + Math.cos(a) * d;
      if (!monsterOk(m.def, x, z) || Math.hypot(x - m.hx, z - m.hz) > 48) continue;
      const far = Math.hypot(x - t.x, z - t.z);
      if (far > bestD) { bestD = far; best = { x, z }; }
    }
    m.fleeTo = best || { x: m.hx, z: m.hz };
  }
  stepToward(world, m, m.fleeTo.x, m.fleeTo.z, m.def.speed * (now < m.slowUntil ? 1 - m.slowPct : 1), dt);
}

export function updateMonster(world, m, now, dt) {
  if (m.dead) return;
  if (m.stunUntil) {
    if (now < m.stunUntil) { setMv(world, m, 0); return; }
    m.stunUntil = 0;
    world.setSt(m, m.st & ~(ST_STUN | ST_BROKEN));
  }
  if (m.def.flee) return flee(world, m, now, dt);
  switch (m.state) {
    case 'idle': idle(world, m, now, dt); break;
    case 'chase': chase(world, m, now, dt); break;
    case 'windup': if (now >= m.cur.at) resolveAttack(world, m, now); break;
    case 'recover':
      if (now < m.until) break;
      m.state = 'chase';
      if (m.forced >= 0) {
        const idx = m.forced, t = world.players.get(m.target);
        m.forced = -1;
        if (validTarget(t) && Math.hypot(t.x - m.x, t.z - m.z) < 22) startAttack(world, m, t, idx, now);
      }
      break;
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
  const dur = sec * (boss ? 0.3 : m.def.elite ? 0.5 : 1);
  m.stunUntil = Math.max(m.stunUntil, world.now + dur * 1000);
  if (m.state === 'windup') { m.cur = null; m.state = 'chase'; }   // 예고 중이던 공격은 취소된다
  return dur;
}

// 넉백. 예고 중에는 밀리지 않는다. 밀렸으면 true
export function knockback(world, m, fromX, fromZ, dist, fallbackR) {
  if (m.state === 'windup') return false;
  dist *= m.def.boss ? 0.2 : m.def.elite ? 0.5 : 1;
  let dx = m.x - fromX, dz = m.z - fromZ;
  let d = Math.hypot(dx, dz);
  if (dist < 0) {      // 끌어당김: 기준점 앞까지만
    dist = Math.min(-dist, d - m.def.radius - 0.8);
    if (dist <= 0.2) return false;
    dx = -dx; dz = -dz;
  }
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
  if (m.slot) m.slot.respawnAt = now + CORPSE_MS + m.slot.spawn.respawn * 1000;
  if (m.def.elite === 'burst') hazard(world, m, { mult: 1.7, after: true }, m.x, m.z, 4.2, 1.2, new Map());
  dismissCalled(world, m);
  if (killer) onKill(world, killer, m);
  if (m.run) trialKill(world, m, killer); else rewardKill(world, m, killer);
  if (m.ev) eventKill(world, m, killer);
  world.schedule(now + CORPSE_MS, () => dropEntity(world, m));
}

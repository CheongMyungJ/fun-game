// 몬스터: 스폰, AI(배회 → 추격 → 예고 공격 → 경직 → 귀환), 우두머리 단계, 위험 지대, 사망 처리
import { MONSTERS, ELITE_IDS, eliteDef, scaleDef, wildDef, edgeOf } from '../../shared/monsters.js';
import { terrainHeight, inTown, inBounds, walkable, ALTAR } from '../../shared/world.js';
import { insideSolid } from '../../shared/collision.js';
import { ST_DEAD, ST_STUN, ST_STEALTH, ST_COMBAT, ST_BROKEN, ST_SHAM } from '../../shared/protocol.js';
import { hurtDamage } from '../../shared/formulas.js';
import { inShape } from '../../shared/geom.js';
import { spawnProjectiles, damagePlayer, chill } from './combat.js';
import { isInvulnerable } from './player.js';
import { rewardKill } from './rewards.js';
import { gridOf, onTop } from './aoi.js';
import { onEvade, onKill, poiseMax, addPoise, gapWith } from './effects.js';
import { trialKill } from './trial.js';
import { GOGAE } from '../../shared/gogae.js';
import { vilMonOk } from './gvil.js';
import { awkPhase } from './awaken.js';
import { huntAttack } from './dreamhunt.js';
import { onQuilt } from '../../shared/dreamhunt.js';
import { eventKill } from './events.js';
import { sceneKill } from './errand.js';
import { COMBAT } from '../../shared/constants.js';
import { dunWalk, inRoom } from '../../shared/dungeons.js';
import { titanWalk } from '../../shared/titan.js';
import { SKY } from '../../shared/skyfight.js';
import { soak } from './skyfight.js';
import { dunSteer } from './dunpath.js';
import { bodyOf, hurtPawn } from './pawns.js';
import { mateWarn } from './mates.js';
import { petTired } from './pets.js';
import { PETS, RARE, rollHue } from '../../shared/pets.js';
import { tryParry, gainSpirit } from './arts.js';
import { countDeed } from './deeds.js';
import { FORM } from '../../shared/forms.js';
import { vanKill } from './caravan.js';
import { miriTick, boltKill, resetTrick, popMurk, darken } from './miri.js';
import { mareRun, mareTick, mareEnd, mareCalm, mareGone, bloom } from './mare.js';
import { CURSE } from '../../shared/curses.js';
import { r2 } from './util.js';

const PLAYER_RADIUS = 0.4;
const CORPSE_MS = 1500;

// 몬스터가 설 수 있는 곳인가
export function monsterOk(def, x, z, run = null, up = false) {
  if (run?.dun) return dunWalk(run.dun, run.open, x, z, 0.3) && (!run.sky || inRoom(run.dun, 1, x, z, 3)) && titanWalk(run.tt, up, x, z, 0.4);
  if (run?.hunt) return onQuilt(x - ALTAR.x, z - ALTAR.z, -1);
  const ring = run?.gg || run?.gwi; if (ring) return Math.hypot(x - ring.x, z - ring.z) < GOGAE.R - Math.min(1.5, def.radius || 0) && walkable(x, z);
  if (run?.gv) return vilMonOk(run, x, z, def.radius);
  if (run?.eosa) return inBounds(x, z) && walkable(x, z);      // 출두: 마을 어귀에서도 싸운다
  if (!inBounds(x, z) || inTown(x, z)) return false;
  return terrainHeight(x, z) > (def.float ? -4 : def.amphibious ? -0.8 : 0.3);
}

// (x,z) 둘레 r 안에서 설 수 있는 자리
const canBe = (m, x, z) => monsterOk(m.def, x, z, m.run, onTop(m));
export function spotNear(def, x, z, r, run = null, up = false) {
  for (let i = 0; i < 40; i++) {
    const a = Math.random() * Math.PI * 2, rad = Math.sqrt(Math.random()) * r;
    const cx = x + Math.sin(a) * rad, cz = z + Math.cos(a) * rad;
    if (monsterOk(def, cx, cz, run, up)) return [cx, cz];
  }
  return [x, z];
}

// 야생 몬스터. 드물게 정예로 나온다
export function spawnMonster(world, slot) {
  const sp = slot.spawn;
  let def = MONSTERS[sp.m];
  if (!def.boss && def.lv >= 3 && Math.random() < world.eliteChance) def = eliteDef(def, ELITE_IDS[Math.floor(Math.random() * ELITE_IDS.length)]);
  const [x, z] = spotNear(def, sp.x, sp.z, sp.r);
  def = wildDef(def);
  const tint = !def.boss && !def.elite && PETS[sp.m] && world.eliteChance ? rollHue() : 0;
  const m = createMonster(world, def, x, z, { slot, tint });
  slot.mon = m;
  if (def.boss) world.bossUp(m);
  return m;
}

// o: { slot 야생 자리, run 시련, up 섬거북의 등 위, ev 돌발 사건, by 부른 우두머리 id }. slot 이 없으면 죽은 뒤 다시 나오지 않는다
export function createMonster(world, def, x, z, o = {}) {
  const now = world.now;
  const m = {
    id: world.nextId++, kind: 'm', isPlayer: false, def, type: def.id, slot: o.slot || null, run: o.run || null, ev: o.ev || null, sc: null, by: o.by || 0,
    grid: o.run ? (o.up ? o.run.top : o.run.grid) : null,
    hx: x, hz: z, x, z, r: Math.random() * Math.PI * 2 - Math.PI, mv: 0, st: 0, cell: -1, moved: false,
    hp: def.hp, mhp: def.hp, dead: false, awake: false,
    state: 'idle', target: 0, cur: null, until: 0, gcd: 0, returnUntil: 0,
    atkReady: def.attacks.map(() => 0),
    meleeStop: def.attacks.length ? Math.max(0.9, Math.min(...def.attacks.map((a) => a.trigger)) * 0.75) : 1,
    phase: 0, haste: 1, atkMul: 1, forced: -1, hazSeq: 0, poise: 0, poiseMax: poiseMax(def), brokenUntil: 0, lostAt: 0,
    stunUntil: 0, holdUntil: 0, holdK: 1, holdBy: 0, slowUntil: 0, slowPct: 0, weakUntil: 0, weakPct: 0, moodUntil: 0, diving: false, stalkAt: 0, spin: 0, spinAt: 0, purse: null, runUntil: 0, hue: 0, split: false,
    dmgBy: new Map(), nextScan: now + Math.random() * 400, nextWander: now + 2000 + Math.random() * 6000, wander: null,
  };
  if (def.sham) m.st = ST_SHAM;
  if (o.tint) { m.tint = o.tint; m.hp = m.mhp = Math.round(def.hp * RARE.hp); world.rares.add(m); }
  if (def.cap) { m.armor = def.cap; m.form = 1; }
  world.monsters.set(m.id, m);
  gridOf(world, m).add(m);
  return m;
}

export function setMv(world, m, v) {
  if (m.mv !== v) { m.mv = v; world.markMoved(m); }
}

// (tx,tz)로 한 걸음. 도착했거나 막혔으면 true
export function stepToward(world, m, tx, tz, speed, dt) {
  const dx = tx - m.x, dz = tz - m.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.05) { setMv(world, m, 0); return true; }
  const step = Math.min(d, speed * dt);
  const ux = dx / d, uz = dz / d;
  m.r = Math.atan2(dx, dz);
  let nx = m.x + ux * step, nz = m.z + uz * step;
  if (!canBe(m, nx, nz)) {
    // 옆으로 미끄러져 본다
    nx = m.x + uz * step; nz = m.z - ux * step;
    if (!canBe(m, nx, nz)) {
      nx = m.x - uz * step; nz = m.z + ux * step;
      if (!canBe(m, nx, nz)) { setMv(world, m, 0); return true; }
    }
  }
  m.mv = 1;
  world.moveEnt(m, nx, nz);
  return step >= d - 1e-6;
}

function validTarget(t) {
  return !!t && !t.dead && !t.gone && !t.away && !(t.st & ST_STEALTH) && (!t.isPlayer || !(t.nmIn || (!t.run?.eosa && inTown(t.x, t.z))));
}
// 둔갑한 사람을 먼저 건드리지 않는 놈인가: 여우는 알아보지 못하고, 범 앞에서는 한참 약한 놈이 달아난다
const timid = (m, p) => p.form === 'beom' && !m.def.boss && !m.def.elite && m.def.lv <= p.lv - FORM.bold;
const fooled = (m, p) => !!p.form && (p.form === 'yeo' ? !m.def.boss : timid(m, p)) && !m.dmgBy.has(p.id);
const hasteOf = (m, now) => m.haste * (now < m.moodUntil ? 1.35 : 1) * (m.run?.quick || 1);

function findTarget(world, m, range, any = false) {
  let best = null, bestD = range;
  gridOf(world, m).forNear(m.cell, (c) => {
    for (const p of c.players) {
      if (!validTarget(p)) continue;
      const d = Math.hypot(p.x - m.x, p.z - m.z);
      if (d > bestD) continue;
      if (!any && !m.run && (p.gather?.soul || p.play || p.ride?.van)) continue;      // 넋을 달래거나 볼거리에서 노는 사람에게는 먼저 덤비지 않는다(이미 쫓던 놈은 그대로 덤빈다)
      if (!any && p.form && fooled(m, p)) { if (p.form === 'beom' && d < FORM.calm && !m.run && !m.def.sham) m.runUntil = world.now + 1800; continue; }
      bestD = d; best = p;
    }
    if (world.pawns.size) for (const e of c.others) {
      if (e.kind !== 'e' || !e.bait || e.dead) continue;
      const d = Math.hypot(e.x - m.x, e.z - m.z);
      if (d <= bestD) { bestD = d; best = e; }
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

// 공격받거나 플레이어를 발견했을 때. alone: 동무를 부르지 않는다
export function engage(world, m, p, alone = false) {
  if (m.dead || m.state === 'return') return;
  if (m.state === 'idle') {
    // 무리 짓는 몬스터는 가까운 동무와 함께 덤빈다
    if (m.def.pack && !alone && !m.run) for (const o of kinNear(world, m, m.def.pack)) if (o.state === 'idle') engage(world, o, p, true);
    if (m.def.stalk) world.setSt(m, m.st | ST_STEALTH);
    m.target = p.id;
    m.state = 'chase';
    m.wander = null;
    m.gcd = world.now + 250;
    m.awake = true;
    // 큰 기술이 처음부터 줄줄이 나오지 않게 조금씩 미뤄 둔다
    m.def.attacks.forEach((a, i) => { if (a.cd > 5) m.atkReady[i] = Math.max(m.atkReady[i], world.now + a.cd * 1000 * (0.15 + 0.45 * Math.random())); });
    world.setSt(m, (m.st & ~ST_SHAM) | ST_COMBAT);
  } else if (!m.target) {
    m.target = p.id;
  }
}

// 둘레 rad 안의 같은 종류
function kinNear(world, m, rad) {
  const out = [];
  gridOf(world, m).forNear(m.cell, (c) => { for (const o of c.others) if (o.kind === 'm' && o !== m && !o.dead && o.type === m.type && Math.hypot(o.x - m.x, o.z - m.z) < rad) out.push(o); });
  return out;
}
// 잠시 날뛴다: 빨라지고 세진다
function enrage(world, m, sec) {
  m.moodUntil = world.now + sec * 1000;
  world.sendNear(m, { t: 'mood', id: m.id, dur: sec });
}

function startReturn(world, m, now) {
  m.state = 'return';
  m.target = 0;
  m.cur = null; m.forced = -1; m.hazSeq++;
  m.dmgBy.clear();
  m.diving = false; m.moodUntil = 0; m.purse = null; m.runUntil = 0;
  m.poise = 0; m.poiseMax = poiseMax(m.def);
  if (m.mare) mareCalm(world, m);
  if (m.phase) { m.phase = 0; m.haste = m.atkMul = 1; world.sendNear(m, { t: 'phase', id: m.id, p: 0 }); }
  dismissCalled(world, m); resetTrick(world, m);
  m.returnUntil = now + 12000; m.holdUntil = 0;
  if (m.hp < m.mhp) { m.hp = m.mhp; world.sendHp(m); }
  world.setSt(m, m.st & ~(ST_COMBAT | ST_STEALTH));
}

function idle(world, m, now, dt) {
  if (now >= m.nextScan) {
    m.nextScan = now + 350 + Math.random() * 100;
    const t = findTarget(world, m, m.run ? m.def.aggro : m.def.aggro * world.weather(m.x, m.z).sight);
    if (t) { engage(world, m, t); return; }
  }
  if (m.def.sham) { if (!(m.st & ST_SHAM)) world.setSt(m, m.st | ST_SHAM); return; }       // 밭 가운데 꼼짝 않고 서 있는다
  if (m.wander) {
    if (stepToward(world, m, m.wander.x, m.wander.z, m.def.speed * 0.4, dt)) { m.wander = null; setMv(world, m, 0); }
  } else if (now >= m.nextWander) {
    m.nextWander = now + 4000 + Math.random() * 7000;
    const a = Math.random() * Math.PI * 2, rad = 1.5 + Math.random() * 4;
    const x = m.hx + Math.sin(a) * rad, z = m.hz + Math.cos(a) * rad;
    if (canBe(m, x, z)) m.wander = { x, z };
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
    if (canBe(m, nx, nz)) world.moveEnt(m, nx, nz);
    return;
  }
}

function chase(world, m, now, dt) {
  const def = m.def;
  let t = bodyOf(world, m.target);
  const dHome = Math.hypot(m.x - m.hx, m.z - m.hz);
  // 제 돌진이나 도약으로 울타리를 넘었을 때는, 싸우던 상대가 안에 있으면 돌아서지 않고 다시 쫓는다(돌아서면 체력이 다 차 버린다).
  // 물에 막혀 6초 동안 못 돌아오면 그때는 물러간다
  if (dHome <= def.leash || m.run) m.overAt = 0;
  else { m.overAt ||= now; if (now - m.overAt > 6000 || !validTarget(t) || Math.hypot(t.x - m.hx, t.z - m.hz) > def.leash - 2) { m.overAt = 0; return startReturn(world, m, now); } }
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

  // 숨어서 다가오는 몬스터는 가까워지면 모습을 드러낸다. 한동안 맞지 않으면 다시 숨는다
  if (def.stalk) {
    if (m.st & ST_STEALTH) { if (d < 3.2) { m.stalkAt = now + 9000; world.setSt(m, m.st & ~ST_STEALTH); } } else if (now > m.stalkAt && d > 5) world.setSt(m, m.st | ST_STEALTH);
  }
  const strong = def.boss || def.elite, free = strong || !t.isPlayer || hasToken(m, t, now);
  if (now >= m.gcd && free) {
    let best = -1;
    for (let i = 0; i < def.attacks.length; i++) {
      const a = def.attacks[i];
      if (now < m.atkReady[i] || d > a.trigger + 0.4 || (a.ph || 0) > m.phase) continue;
      if (a.charge && d < Math.min(3, a.trigger * 0.4)) continue;
      if (a.shape === 'howl' && !kinNear(world, m, a.rad).some((o) => o.state !== 'return')) continue;
      if (best < 0 || a.cd > def.attacks[best].cd) best = i;
    }
    if (best >= 0) return startAttack(world, m, t, best, now);
  }

  const speed = def.speed * hasteOf(m, now) * (now < m.slowUntil ? 1 - m.slowPct : 1);
  // 차례가 아니면 둘레를 돌며 틈을 본다
  const ring = m.meleeStop + 2 + (m.id % 3) * 0.7;
  if (!free && d < ring + 1.5) {
    if (now >= m.spinAt) { m.spinAt = now + 1400 + Math.random() * 1800; m.spin = Math.random() < 0.5 ? -1 : 1; }
    const a = Math.atan2(m.x - t.x, m.z - t.z) + m.spin * 0.5;
    if (stepToward(world, m, t.x + Math.sin(a) * ring, t.z + Math.cos(a) * ring, speed * 0.5, dt)) m.spin = -m.spin;
    m.r = Math.atan2(t.x - m.x, t.z - m.z);
    separate(world, m, dt);
    return;
  }
  if (d > m.meleeStop) {
    if (m.run?.dun) { const [x, z] = dunSteer(m.run, m.x, m.z, t.x, t.z); stepToward(world, m, x, z, speed, dt); } else stepToward(world, m, t.x, t.z, speed, dt);
    separate(world, m, dt);
  } else {
    const r = Math.atan2(dx, dz);
    if (Math.abs(r - m.r) > 0.08 || m.mv) { m.r = r; m.mv = 0; world.markMoved(m); }
  }
}

// 한 사람을 한꺼번에 때리는 보통 몬스터의 수를 막는다. 무리에 둘러싸여도 하나씩 읽고 피할 수 있게
function hasToken(m, t, now) {
  if (t.tok.length) t.tok = t.tok.filter((k) => k.until > now);
  return t.tok.length < COMBAT.tokens + (m.run ? 1 : 0) || t.tok.some((k) => k.id === m.id);
}

export function startAttack(world, m, t, idx, now) {
  const a = m.def.attacks[idx];
  // 속임수: 가끔 한 박자 늦게 내려친다
  const windup = a.feint && Math.random() < a.feint ? a.windup * 1.7 : a.windup;
  if (t.isPlayer && !m.def.boss && !m.def.elite) t.tok.push({ id: m.id, until: now + windup * 1000 + 500 });
  if (m.st & ST_STEALTH) world.setSt(m, m.st & ~ST_STEALTH);
  const r = Math.atan2(t.x - m.x, t.z - m.z);
  m.r = r; m.mv = 0;
  m.cur = { idx, at: now + windup * 1000, x: m.x, z: m.z, r, tx: t.x, tz: t.z };
  m.state = 'windup';
  m.atkReady[idx] = now + (windup + a.cd / hasteOf(m, now)) * 1000;
  world.markMoved(m);
  const msg = { t: 'matk', id: m.id, a: idx, x: r2(m.x), z: r2(m.z), r: r2(r) };
  if (a.atTarget) { msg.tx = r2(t.x); msg.tz = r2(t.z); }
  if (windup !== a.windup) msg.w = r2(windup);
  if (m.hue) msg.h = m.cur.hue = m.tint();      // 해와 달의 빛이 실린다(하늘 마루)
  if (a.dive) m.diving = true;      // 물·땅속에 있는 동안은 때릴 수 없다
  mateWarn(world, m, t, windup);
  world.sendNear(m, msg);
}

export const atkOf = (world, m) => m.def.atk * m.atkMul * (world.now < m.moodUntil ? 1.2 : 1);
// 동료가 아닌 사람들(모시고 가는 이, 수레, 지키는 물건)에게는 들판의 기세를 싣지 않는다
export const biteOn = (e, m) => (e.type === 'mate' ? gapWith(e, m).take : 1 / (m?.def.wild || 1));
export function monsterHit(world, m, p, a) {
  if (p.dead) return;
  if (!p.isPlayer) { hurtPawn(world, p, m.id, atkOf(world, m) * biteOn(p, m), a.mult, m.def.lv); return; }
  if (a.hue && soak(world, p, a.hue)) return;
  if (isInvulnerable(p, world.now)) { world.sendNear(p, { t: 'miss', s: m.id, g: p.id }); onEvade(world, p); return; }
  if (tryParry(world, p)) return;
  const dmg = hurtDamage(atkOf(world, m) * gapWith(p, m).take, a.mult * (a.hue ? SKY.foe : 1), p.stats.def, m.def.lv, Math.random());
  damagePlayer(world, m.id, p, dmg);
  if (a.cold) chill(world, p, a.cold);
  if (a.bind) chill(world, p, a.bind, 'rope');
  if (a.dark) darken(world, p, a.dark);
  if (a.shoe && !m.dead && !p.dead && world.now >= m.runUntil) { chill(world, p, a.shoe, 'shoe', m.id); m.runUntil = world.now + 6500; m.fleeTo = null; }
  if (a.pull && !p.dead) haul(world, m, p);
  // 도깨비는 때리면서 엽전을 슬쩍한다. 잡으면 두 배로 돌려받는다
  if (m.def.thief && !m.dead && !p.dead) {
    const n = Math.min(p.gold, m.def.lv * 2);
    if (n > 0) { p.gold -= n; (m.purse ||= new Map()).set(p.id, (m.purse.get(p.id) || 0) + n); world.sendGold(p); world.send(p, { t: 'steal', id: m.id, n }); }
  }
  if (m.def.elite === 'leech' && !m.dead) { m.hp = Math.min(m.mhp, m.hp + dmg * 4); world.sendHp(m); }
}

// 사슬에 걸려 몬스터 앞으로 끌려간다. 끌려가는 동안은 보내오는 자리를 듣지 않는다
function haul(world, m, p) {
  const dx = p.x - m.x, dz = p.z - m.z, d = Math.hypot(dx, dz), gap = m.def.radius + 1.3;
  if (d < gap + 0.6 || p.run?.dun || p.pullUntil > world.now) return;
  let x = p.x, z = p.z;
  for (let s = d - 0.5; ; s -= 0.5) {
    const k = Math.max(gap, s) / d, nx = m.x + dx * k, nz = m.z + dz * k;
    if (!walkable(nx, nz) || insideSolid(nx, nz, 0.35)) break;
    x = nx; z = nz;
    if (s <= gap) break;
  }
  const far = Math.hypot(x - p.x, z - p.z);
  if (far < 0.6) return;
  const dur = 0.16 + far * 0.018;
  p.pullUntil = world.now + dur * 1000 + 120;
  p.x = x; p.z = z; p.r = Math.atan2(m.x - x, m.z - z); p.mv = 0;
  gridOf(world, p).update(p);
  world.sendNear(p, { t: 'pull', id: p.id, s: m.id, x: r2(x), z: r2(z), dur: r2(dur) });
}

// ---------------------------------------------------------------- 위험 지대: 바닥에 예고가 뜨고 delay 뒤에 터진다
// hit: 여러 개를 한꺼번에 깔 때 같은 사람이 연달아 맞지 않게 함께 쓰는 Map
export function hazard(world, m, a, x, z, rad, delay, hit) {
  world.sendAt(gridOf(world, m), x, z, { t: 'haz', id: m.id, x: r2(x), z: r2(z), rad, dur: r2(delay), h: a.hue || undefined, sk: a.skin, p: Math.round(m.def.atk * a.mult) });
  world.schedule(world.now + delay * 1000, () => {
    if (m.dead && !a.after) return;
    const g = gridOf(world, m), now = world.now;
    g.forNear(g.cellOf(x, z), (c) => {
      for (const p of c.players) {
        if (p.dead || p.away || Math.hypot(p.x - x, p.z - z) > rad + PLAYER_RADIUS * 0.5 || now - (hit.get(p.id) || 0) < 500) continue;
        hit.set(p.id, now);
        monsterHit(world, m, p, a);
      }
      if (world.pawns.size) for (const e of c.others) if (e.kind === 'e' && !e.dead && Math.hypot(e.x - x, e.z - z) <= rad) monsterHit(world, m, e, a);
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
      const t = bodyOf(world, m.target);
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
  if (m.run?.awk) awkPhase(world, m);
}
function callHelp(world, m, call) {
  const own = MONSTERS[call.m], lv = Math.max(1, m.def.lv - 2), g = m.def.wild ? edgeOf(lv) / edgeOf(own.lv) : m.run?.dun || m.mare ? edgeOf(lv) : 1;
  const base = scaleDef(m.def.wild ? wildDef(own) : own, lv, { hp: 0.6 * g, atk: 0.8 * g });
  const def = { ...base, xp: Math.round(base.xp * 0.25), eq: { ...base.eq, p: 0 }, leash: m.def.leash + 10, aggro: 30 };
  for (let i = 0; i < call.n; i++) {
    const [x, z] = spotNear(def, m.x, m.z, 6, m.run);
    const c = createMonster(world, def, x, z, { run: m.run, ev: m.ev, by: m.id });
    c.awake = true;
    if (m.run) m.run.mons.add(c);
    const t = bodyOf(world, m.target);
    if (t) engage(world, c, t);
  }
}
// 부른 졸개는 우두머리와 함께 사라진다
function dismissCalled(world, m) {
  if (!m.def.phases) return;
  for (const c of world.monsters.values()) if (c.by === m.id && !c.dead) removeMonster(world, c);
}
// 벗이 된 요괴: 쓰러지는 모습 없이 자리에서 사라진다(보상과 나머지 셈은 pets.js)
export function dropMonster(world, m) {
  m.dead = true; m.hp = 0; m.state = 'dead'; m.cur = null; m.awake = false; m.mv = 0; m.st = ST_DEAD;
  if (m.slot) m.slot.respawnAt = world.now + CORPSE_MS + m.slot.spawn.respawn * 1000;
  if (m.ev) eventKill(world, m, world.players.get([...m.dmgBy.keys()][0]) || null);
  if (m.sc) sceneKill(world, m);
  world.schedule(world.now + CORPSE_MS, () => dropEntity(world, m));
}
// 보상 없이 치운다
export function removeMonster(world, m) {
  if (m.dead) return;
  m.dead = true; m.hp = 0; m.state = 'dead'; m.cur = null; m.awake = false; m.st = ST_DEAD;
  world.sendNear(m, { t: 'die', id: m.id, by: 0 });
  if (m.run) m.run.mons.delete(m);
  if (m.mare) { mareEnd(world, m); mareGone(world, m); }
  world.schedule(world.now + CORPSE_MS, () => dropEntity(world, m));
}
function dropEntity(world, m) {
  gridOf(world, m).remove(m);
  world.monsters.delete(m.id);
  if (m.slot && m.slot.mon === m) m.slot.mon = null;
}

function resolveAttack(world, m, now) {
  const cur = m.cur, a = cur.hue ? { ...m.def.attacks[cur.idx], hue: cur.hue } : m.def.attacks[cur.idx];
  m.cur = null;
  let hits = -1;
  if (a.shape === 'haz') {
    castHazards(world, m, cur, a);
  } else if (a.shape === 'hop') {
    hop(world, m, a, cur);
  } else if (a.shape === 'howl') {
    enrage(world, m, a.dur);
    const t = bodyOf(world, m.target);
    for (const o of kinNear(world, m, a.rad)) { if (o.state === 'return') continue; enrage(world, o, a.dur); if (t) engage(world, o, t, true); }
  } else if (a.shape === 'proj') {
    spawnProjectiles(world, m.id, false, cur.x, cur.z, cur.r, a, null, atkOf(world, m), gridOf(world, m), m.def.lv);
    // 한 번의 발사(일제 사격)당 메시지 하나. 클라이언트가 같은 공식(projAngle)으로 n 발을 펼친다
    world.sendNear(m, { t: 'proj', id: m.id, x: r2(cur.x), z: r2(cur.z), r: r2(cur.r), speed: a.speed, range: a.range, rad: a.rad, n: a.n || 1, spread: a.spread || 0, h: a.hue || undefined });
  } else {
    let shape = a, ox = cur.x, oz = cur.z;
    if (a.shape === 'circle' && a.atTarget) {
      ox = cur.tx; oz = cur.tz;
      shape = { shape: 'circle', rad: a.rad, fwd: 0 };
      if (a.leap && canBe(m, ox, oz)) world.moveEnt(m, ox, oz);
      m.diving = false;
    }
    const victims = [];
    const g = gridOf(world, m);
    g.forNear(g.cellOf(ox, oz), (c) => {
      for (const p of c.players) if (!p.dead && !p.away && inShape(shape, ox, oz, cur.r, p.x, p.z, PLAYER_RADIUS)) victims.push(p);
      if (world.pawns.size) for (const e of c.others) if (e.kind === 'e' && !e.dead && inShape(shape, ox, oz, cur.r, e.x, e.z, PLAYER_RADIUS)) victims.push(e);
    });
    hits = victims.length;
    for (const p of victims) monsterHit(world, m, p, a);
    if (a.glow) g.forNear(g.cellOf(ox, oz), (c) => { for (const e of c.others) if (e.kind === 'm' && !e.dead && e.def.gaze && inShape(shape, ox, oz, cur.r, e.x, e.z, e.def.radius)) popMurk(world, e); });      // 별빛에 닿은 어둑이가 꺼진다
    if (a.charge) {
      const fx = Math.sin(cur.r), fz = Math.cos(cur.r);
      let x = m.x, z = m.z;
      for (let s = 0.5; s <= a.len; s += 0.5) {
        const nx = m.x + fx * s, nz = m.z + fz * s;
        if (!canBe(m, nx, nz)) break;
        x = nx; z = nz;
      }
      const x0 = m.x, z0 = m.z;
      world.moveEnt(m, x, z);
      m.onCharge?.(x0, z0);
      // 지나온 자리에 불길이 남는다
      if (a.trail) {
        const seen = new Map(), len = Math.hypot(x - x0, z - z0);
        for (let s = 0; s <= len; s += a.trail.rad * 1.5) hazard(world, m, { mult: a.trail.mult }, x0 + fx * s, z0 + fz * s, a.trail.rad, a.trail.delay + s * 0.02, seen);
      }
    }
  }
  if (m.dead) return;
  if (m.run?.hunt) huntAttack(world, m, cur, a);
  m.state = 'recover';
  m.until = now + (a.recover ?? 0.4) * 1000;
  m.gcd = m.until + 200;
  // 돌진이 빗나가면 제풀에 비틀거린다
  if (a.whiff && hits === 0 && now >= m.stunUntil) { m.stunUntil = now + a.whiff * 1000; m.until = m.stunUntil; m.gcd = m.until + 200; world.setSt(m, m.st | ST_STUN); return; }
  // 이어지는 공격: 경직 없이 곧바로
  if (a.next !== undefined && Math.random() < (a.nextP ?? 1)) { m.forced = a.next; m.until = now + 160; }
}

// 훌쩍 물러나기: 대상에게서 멀어지는 쪽으로. behind 는 반대로 대상의 등 뒤에 나타난다
function hop(world, m, a, cur) {
  const t = a.behind && bodyOf(world, m.target);
  if (t && !t.dead) {
    for (let i = 0; i < 6; i++) {
      const r = t.r + Math.PI + (i ? (Math.random() - 0.5) * i * 0.8 : 0), d = a.dist + m.def.radius;
      const x = t.x + Math.sin(r) * d, z = t.z + Math.cos(r) * d;
      if (canBe(m, x, z)) { world.moveEnt(m, x, z); m.r = Math.atan2(t.x - x, t.z - z); return; }
    }
    return;
  }
  for (let i = 0; i < 8; i++) {
    const r = cur.r + Math.PI + (Math.random() - 0.5) * (0.8 + i * 0.5);
    const x = m.x + Math.sin(r) * a.dist, z = m.z + Math.cos(r) * a.dist;
    if (canBe(m, x, z) && (m.run || Math.hypot(x - m.hx, z - m.hz) < m.def.leash)) { world.moveEnt(m, x, z); m.r = cur.r; return; }
  }
}

// 달아나는 몬스터(금도깨비, 신을 훔친 야광귀): 가까운 사람의 반대쪽으로 뛴다
function flee(world, m, now, dt) {
  const roam = m.def.flee ? 48 : m.def.leash - 4;
  const t = findTarget(world, m, 26, true);
  if (!t) return idle(world, m, now, dt);
  if (!m.fleeTo || now >= m.nextWander || Math.hypot(m.fleeTo.x - m.x, m.fleeTo.z - m.z) < 1) {
    m.nextWander = now + 900 + Math.random() * 700;
    const away = Math.atan2(m.x - t.x, m.z - t.z);
    let best = null, bestD = -1;
    for (let i = 0; i < 9; i++) {
      const a = away + (Math.random() - 0.5) * (i < 5 ? 1.8 : 5.6), d = 7 + Math.random() * 5;
      const x = m.x + Math.sin(a) * d, z = m.z + Math.cos(a) * d;
      if (!canBe(m, x, z) || Math.hypot(x - m.hx, z - m.hz) > roam) continue;
      const far = Math.hypot(x - t.x, z - t.z);
      if (far > bestD) { bestD = far; best = { x, z }; }
    }
    m.fleeTo = best || { x: m.hx, z: m.hz };
  }
  stepToward(world, m, m.fleeTo.x, m.fleeTo.z, m.def.speed * (now < m.slowUntil ? 1 - m.slowPct : 1), dt);
}

// 붓 앞에서 느려진 시간(talisman.js): 잃은 만큼 재 둔 때를 모두 뒤로 민다. 줄어든 dt 를 돌려준다
function dragTime(m, now, dt) {
  if (now >= m.holdUntil) { m.holdUntil = 0; return dt; }
  const lag = dt * 1000 * (1 - m.holdK);
  if (m.cur) m.cur.at += lag;
  if (m.until > now) m.until += lag;
  if (m.gcd > now) m.gcd += lag;
  for (let i = 0; i < m.atkReady.length; i++) if (m.atkReady[i] > now) m.atkReady[i] += lag;
  return dt * m.holdK;
}

export function updateMonster(world, m, now, dt) {
  if (m.dead) return;
  if (m.holdUntil) dt = dragTime(m, now, dt);
  if (m.mare) mareRun(world, m, now, dt);      // 악몽의 공격은 우두머리가 비틀거려도 마저 지나간다
  if (m.stunUntil) {
    if (now < m.stunUntil) { setMv(world, m, 0); return; }
    m.stunUntil = 0;
    world.setSt(m, m.st & ~(ST_STUN | ST_BROKEN));
  }
  if (m.temp && now > m.temp && (m.state === 'idle' || m.state === 'return')) return removeMonster(world, m);
  if (m.def.link || m.def.gaze) miriTick(world, m, now, dt);
  if (m.mare && m.state !== 'idle' && m.state !== 'return' && mareTick(world, m, now)) return;
  if (m.brain && m.state !== 'idle' && m.brain(m, now, dt)) return;      // 던전 우두머리의 별난 짓
  if (m.def.flee || (now < m.runUntil && m.state !== 'windup' && m.state !== 'return')) return flee(world, m, now, dt);
  switch (m.state) {
    case 'idle': idle(world, m, now, dt); break;
    case 'chase': chase(world, m, now, dt); break;
    case 'windup': if (now >= m.cur.at) resolveAttack(world, m, now); break;
    case 'recover':
      if (now < m.until) break;
      m.state = 'chase';
      if (m.forced >= 0) {
        const idx = m.forced, t = bodyOf(world, m.target);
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
  if (m.def.still) return 0;
  const boss = !!m.def.boss;
  if (boss && m.state === 'windup') return 0;
  const dur = sec * (boss ? 0.3 : m.def.elite ? 0.5 : 1);
  m.stunUntil = Math.max(m.stunUntil, world.now + dur * 1000);
  if (m.state === 'windup') { m.cur = null; m.state = 'chase'; m.diving = false; }   // 예고 중이던 공격은 취소된다
  return dur;
}

// 맥 끊기: 푸른 빛으로 모으는 큰 기술(brk)을 도중에 끊는다. 정예와 우두머리도 잠시 멈추고 자세가 크게 흔들린다
export function cutAttack(world, p, m) {
  const now = world.now;
  if (m.dead || m.state !== 'windup' || !m.cur || !m.def.attacks[m.cur.idx].brk || m.diving) return false;
  const dur = m.def.boss ? COMBAT.cutBoss : COMBAT.cutElite;
  m.cur = null; m.forced = -1; m.state = 'chase';
  m.stunUntil = Math.max(m.stunUntil, now + dur * 1000);
  m.gcd = m.stunUntil + 300;
  world.setSt(m, m.st | ST_STUN);
  world.sendNear(m, { t: 'cut', id: m.id, by: p.id, dur });
  gainSpirit(world, p);
  countDeed(world, p, 'cut', 1);
  if (m.poiseMax) addPoise(world, p, m, m.poiseMax * COMBAT.cutPoise);
  return true;
}

// 넉백. 예고 중에는 밀리지 않는다. 밀렸으면 true
export function knockback(world, m, fromX, fromZ, dist, fallbackR) {
  if (m.state === 'windup' || m.diving || m.def.still) return false;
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
    if (canBe(m, nx, nz)) { world.moveEnt(m, nx, nz); return true; }
  }
  return false;
}

// back: 등 뒤에서 마무리했다
// 쓰러지며 작은 것 둘로 갈라진다. 작은 것은 다시 갈라지지 않는다
function splitUp(world, m, killer) {
  const d = m.def, def = { ...d, split: 0, elite: null, scaled: true, tag: '작은 ' + (MONSTERS[d.id]?.name || d.name), hp: Math.max(1, Math.round(d.hp * 0.26)), atk: Math.round(d.atk * 0.72), xp: Math.round(d.xp * 0.18), gold: [Math.round(d.gold[0] * 0.2), Math.round(d.gold[1] * 0.2)], eq: { ...d.eq, p: 0 }, drops: [], radius: d.radius * 0.7, small: 1 };
  for (const s of [-1, 1]) {
    const a = m.r + s * Math.PI / 2, x = m.x + Math.sin(a) * 1.4, z = m.z + Math.cos(a) * 1.4, ok = monsterOk(def, x, z, m.run);
    const c = createMonster(world, def, ok ? x : m.x, ok ? z : m.z, { run: m.run, ev: m.ev });
    c.awake = true; c.r = m.r; c.hx = m.hx; c.hz = m.hz;
    if (m.run) m.run.mons.add(c); else c.temp = world.now + 60000;
    if (killer) engage(world, c, killer, true);
  }
}

export function killMonster(world, m, killer, back = false) {
  if (m.tint && petTired(world, m, killer)) return;
  const now = world.now;
  if (back && killer) gainSpirit(world, killer);
  // 동무가 쓰러지면 날뛰는 몬스터
  if (m.def.avenge) for (const o of kinNear(world, m, 13)) if (o.state !== 'return' && o.state !== 'idle') enrage(world, o, 7);
  if (m.def.deathHaz) { const h = m.def.deathHaz; hazard(world, m, { mult: h.mult, after: true }, m.x, m.z, h.rad, h.delay, new Map()); }
  if (m.def.split) splitUp(world, m, killer);
  if (m.bolt) boltKill(world, m);
  m.dead = true; m.hp = 0; m.state = 'dead'; m.cur = null; m.awake = false; m.mv = 0;
  m.st = ST_DEAD;
  world.sendNear(m, { t: 'die', id: m.id, by: killer ? killer.id : 0 });
  if (m.slot) m.slot.respawnAt = now + CORPSE_MS + m.slot.spawn.respawn * 1000;
  if (m.def.elite === 'burst') hazard(world, m, { mult: 1.7, after: true }, m.x, m.z, 4.2, 1.2, new Map());
  if (m.run?.curse?.grudge && !m.onDown && !m.fake) { const g = CURSE.grudge; hazard(world, m, { mult: g.mult, after: true }, m.x, m.z, g.rad, g.delay, new Map()); }
  if (m.van) vanKill(world, m);
  dismissCalled(world, m);
  if (m.mare) { mareEnd(world, m); mareGone(world, m); }
  if (killer) onKill(world, killer, m);
  if (m.onDown) m.onDown(killer);
  else if (m.run) trialKill(world, m, killer); else rewardKill(world, m, killer);
  if (m.ev) eventKill(world, m, killer);
  if (m.sc) sceneKill(world, m);
  if (m.def.boss && m.slot) bloom(world, m);      // 들판의 우두머리가 쓰러진 자리에 검은 꽃이 핀다
  world.schedule(now + CORPSE_MS, () => dropEntity(world, m));
}

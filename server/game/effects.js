// 전투의 덤 규칙: 간파와 기세, 자세 무너뜨리기, 전설 장비와 산군의 가호가 주는 특별한 효과
import { CURSE } from '../../shared/curses.js';
import { calcDamage, gapOf, CRIT_MULT } from '../../shared/formulas.js';
import { SWAP } from '../../shared/awaken.js';
import { COMBAT, STAMINA_MAX } from '../../shared/constants.js';
import { UNIQUE_CD } from '../../shared/gear.js';
import { ST_STUN, ST_BROKEN, ST_STEALTH, ST_SHAM } from '../../shared/protocol.js';
import { addBuff } from './player.js';
import { killMonster, checkPhase, engage, stunMonster } from './monsters.js';
import { gridOf } from './aoi.js';
import { countDeed } from './deeds.js';
import { eventHit } from './events.js';
import { artOnHit, artOnDodge, gainSpirit } from './arts.js';
import { mateKill, mateUlt } from './mates.js';
import { tone } from './skyfight.js';
import { huntEvade, huntBroke, calfRush } from './dreamhunt.js';
import { SKY } from '../../shared/skyfight.js';
import { relicHit, relicFell, relicEvade, relicDodge, relicHurt, relicTick, relicMul, relicSave } from './relics.js';
import { capHurt, thick, sunlit } from './miri.js';
import { jineHurt } from './jine.js';
import { normAngle } from './util.js';

const has = (p, id) => p.fx[id] || 0;

// (x,z) 둘레 rad 안의 몬스터
export function monstersNear(world, p, x, z, rad) {
  const g = gridOf(world, p), out = [];
  g.forNear(g.cellOf(x, z), (c) => { for (const e of c.others) if (e.kind === 'm' && !e.dead && Math.hypot(e.x - x, e.z - z) <= rad + e.def.radius) out.push(e); });
  return out;
}

// ---------------------------------------------------------------- 기세
export function gainRage(world, p, v) {
  if (p.dead || p.lv < COMBAT.rageLv || p.rage >= COMBAT.rageMax) return;
  p.rage = Math.min(COMBAT.rageMax, p.rage + v * (1 + p.stats.mods.rage));
  if (p.rage >= COMBAT.rageMax) p.nextMeAt = 0;      // 가득 찬 것은 바로 알린다
}
// 한 번의 판정이 여럿을 맞혀도 기세는 한 번만 오른다
export function rageOnHit(world, p, kind) {
  if (kind === 'ult' || kind === 'fx' || world.now - p.rageAt < 70) return;
  p.rageAt = world.now;
  gainRage(world, p, kind === 'basic' ? COMBAT.rageBasic : COMBAT.rageSkill);
}

// ---------------------------------------------------------------- 간파: 맞기 직전에 구르면
export function onEvade(world, p) {
  const now = world.now;
  if (now - p.lastDodgeAt > COMBAT.evadeMs || now - p.lastEvadeAt < 350) return false;
  p.lastEvadeAt = now;
  p.counterUntil = now + COMBAT.counterSec * 1000;
  p.sta = Math.min(STAMINA_MAX, p.sta + COMBAT.evadeSta);
  gainRage(world, p, COMBAT.rageEvade);
  p.nextMeAt = 0;
  addBuff(world, p, { id: 'counter', name: '반격', atk: COMBAT.counterAtk }, COMBAT.counterSec);
  world.sendNear(p, { t: 'evade', id: p.id });
  if (has(p, 'insight')) {
    for (const k of Object.keys(p.cds)) if (k !== 'potion' && p.cds[k] > now) { p.cds[k] -= 1500; world.send(p, { t: 'cd', k, until: p.cds[k] }); }
  }
  if (!p.duel) { countDeed(world, p, 'evade', 1); gainSpirit(world, p); }
  if (p.run?.hunt) huntEvade(world, p);
  if (has(p, 'calf')) calfRush(world, p);
  relicEvade(world, p);
  return true;
}

// ---------------------------------------------------------------- 자세(정예와 우두머리)
export const poiseMax = (def) => (def.boss ? COMBAT.poiseBoss : def.elite ? COMBAT.poiseElite : 0);
export function addPoise(world, p, m, v) {
  const now = world.now;
  if (!m.poiseMax || now < m.brokenUntil) return;
  m.poise += v / (1 + 0.5 * Math.max(0, m.dmgBy.size - 1));      // 여럿이 때리면 그만큼 버틴다
  if (m.poise < m.poiseMax) return;
  breakPose(world, m, m.def.boss ? COMBAT.brokenBoss : COMBAT.brokenElite);
}
// 자세를 무너뜨린다: 그동안 움직이지 못하고 더 아프게 맞는다
export function breakPose(world, m, dur) {
  const now = world.now;
  m.poise = 0;
  m.poiseMax *= 1.12;
  m.brokenUntil = m.stunUntil = now + dur * 1000;
  m.cur = null; m.forced = -1; m.hazSeq++;
  if (m.state === 'windup' || m.state === 'recover') m.state = 'chase';
  world.setSt(m, m.st | ST_STUN | ST_BROKEN);
  world.sendNear(m, { t: 'broke', id: m.id, dur });
  if (m.run?.hunt) huntBroke(world, m);
  for (const pid of m.dmgBy.keys()) { const q = world.players.get(pid); if (q) { countDeed(world, q, 'broke', 1); gainRage(world, q, COMBAT.rageBroke); } }
}

// 요괴 m 과 사람(이나 동료) e 의 레벨 차이. 층과 규칙으로 세기를 따로 정하는 무대(시련, 끝없는 고개, 꿈 …)와 천 마디 지네에서는 셈하지 않는다
export const gapWith = (e, m) => gapOf(m.jine || (m.run && !m.run.dun) ? 99 : e.lv || 99, m.def.lv);

// ---------------------------------------------------------------- 플레이어 → 몬스터 피해
// o: { kind: 'basic'|'skill'|'ult'|'fx', k: 동작 id, crit: 치명타 가산, leech, stun, exec, execMul }
// 돌려주는 값: { dmg, crit, back 등 뒤, block 앞을 막음 }. 때릴 수 없으면 null
export function strike(world, p, m, mult, o = {}) {
  if (m.dead || m.state === 'return' || m.diving) return null;
  const now = world.now, s = p.stats, mods = s.mods, kind = o.kind || 'skill';
  const strong = m.def.boss || m.def.elite;
  let k = mult * (1 + (kind === 'basic' ? mods.basic : kind === 'ult' ? mods.ult : kind === 'skill' ? mods.skill : 0));
  if (strong) k *= 1 + mods.boss;
  k *= gapWith(p, m).give;
  if (m.run?.deal > 1) k *= m.run.deal;
  k *= relicMul(p);
  if (kind === 'skill' && now < p.flowUntil) k *= 1 + SWAP.bonus;       // 무기를 바꾼 기세
  if (now < m.brokenUntil) k *= COMBAT.brokenDmg;
  if (now < m.weakUntil) k *= 1 + m.weakPct;
  if (o.exec && m.hp < m.mhp * o.exec) k *= o.execMul;
  let back = false, block = false;
  const caught = m.st & ST_SHAM;        // 허수아비인 척하던 놈을 먼저 알아보았다
  if (caught) k *= 1.8;
  if (kind !== 'fx' && m.state !== 'idle' && !m.def.flee && !m.jine) {
    back = Math.abs(normAngle(Math.atan2(p.x - m.x, p.z - m.z) - m.r)) > (COMBAT.backDeg * Math.PI) / 180;
    if (back) k *= COMBAT.backDmg;
    // 앞을 막는 몬스터: 공격을 준비하거나 마친 틈, 기절했을 때는 막지 못한다
    else if (m.def.guard && m.state === 'chase' && now >= m.stunUntil) { block = true; k *= 1 - m.def.guard; }
  }
  const ton = m.hue ? tone(world, p, m) : 0;
  if (ton) k *= ton > 0 ? SKY.opp : SKY.same;
  if (m.frail) k *= 1 + m.frail;
  if (m.grow) k *= thick(m);
  if (m.def.sun) k *= sunlit(m, p);
  if (m.armor) { k *= 1 - m.armor; block = true; }      // 던전 우두머리의 갑옷
  if (has(p, 'finisher') && m.hp < m.mhp * 0.3) k *= 1 + 0.3 * has(p, 'finisher');
  const crit = Math.random() < s.crit + (o.crit || 0);
  const dmg = calcDamage(s.atk, k, m.def.def, crit, Math.random(), CRIT_MULT + mods.critd);
  p.lastCombatAt = now; p.hitId = m.id;
  if (m.jine) jineHurt(world, p, m, dmg); else m.hp -= dmg;      // 천 마디 지네는 레벨과 상관없는 셈으로 다친다
  m.dmgBy.set(p.id, (m.dmgBy.get(p.id) || 0) + dmg);
  if (m.ev) eventHit(world, p, m, dmg);
  const leech = mods.leech + (o.leech || 0);
  if (leech > 0 && !p.dead) p.hp = Math.min(s.mhp, p.hp + Math.min(s.mhp * 0.05, dmg * leech));
  rageOnHit(world, p, kind);
  if (m.hp > 0) {
    addPoise(world, p, m, (mult * (kind === 'fx' ? 0.4 : 1) + (o.stun || 0) * 3) * (1 + mods.stag) * (now < p.counterUntil ? 2 : 1));
    checkPhase(world, m);
    if (m.def.cap) capHurt(world, m);
  }
  if (caught && m.hp > 0) { const s = stunMonster(world, m, 1.8); world.setSt(m, (m.st & ~ST_SHAM) | (s ? ST_STUN : 0)); gainSpirit(world, p); }
  if (m.st & ST_STEALTH) { m.stalkAt = now + 9000; world.setSt(m, m.st & ~ST_STEALTH); }
  return { dmg, crit, k: o.k, back, block, caught, mult, tone: ton };
}

// 특별한 효과가 주는 둘레 피해. 이 피해로는 다시 효과가 터지지 않는다
export function area(world, p, x, z, rad, mult, name) {
  for (const m of monstersNear(world, p, x, z, rad)) hitFx(world, p, m, mult, name);
}
export function hitFx(world, p, m, mult, name) {
  const r = strike(world, p, m, mult, { kind: 'fx' });
  if (!r) return;
  engage(world, m, p);
  world.sendNear(m, { t: 'hit', s: p.id, g: m.id, d: r.dmg, c: r.crit ? 1 : 0, hp: Math.max(0, m.hp), k: 'fx_' + name });
  if (m.hp <= 0) killMonster(world, m, p);
}
export const show = (world, p, name, x, z, rad, to) => world.sendNear(p, { t: 'fx', id: p.id, f: name, x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, rad, ...(to ? { to } : null) });

// 판정이 끝난 뒤(기절·넉백까지 적용한 뒤) 부른다. fx 로 준 피해에서는 부르지 않는다
export function afterHit(world, p, m, r, kind) {
  const now = world.now;
  if (p.orbs || p.hawk || p.store || m.link) artOnHit(world, p, m, r);
  relicHit(world, p, m, r, kind);
  if (r.crit && has(p, 'thunder') && now - p.thunderAt >= 1000) {
    p.thunderAt = now;
    const x = m.x, z = m.z, n = has(p, 'thunder');
    world.schedule(now + 120, () => { if (!p.gone) { show(world, p, 'thunder', x, z, 3.2); area(world, p, x, z, 3.2, 1.6 * n, 'thunder'); } });
  }
  if (kind === 'basic' && has(p, 'echo') && ++p.echoN >= 4) {
    p.echoN = 0;
    const yaw = Math.atan2(m.x - p.x, m.z - p.z);
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    world.sendNear(p, { t: 'fx', id: p.id, f: 'echo', x: p.x, z: p.z, rad: 9, r: yaw });
    for (const e of monstersNear(world, p, p.x + fx * 4.5, p.z + fz * 4.5, 6)) {
      const dx = e.x - p.x, dz = e.z - p.z, along = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
      if (along > -1 && along < 9 + e.def.radius && side < 1.3 + e.def.radius) hitFx(world, p, e, 1.8, 'echo');
    }
  }
}

export function onDodge(world, p, x, z) {
  artOnDodge(world, p);
  const n = has(p, 'gale');
  if (n) { show(world, p, 'gale', x, z, 3.6); area(world, p, x, z, 3.6, 1.3 * n, 'gale'); }
  relicDodge(world, p, x, z);
}
export const dodgeCost = (p, cost) => cost * (has(p, 'feather') ? 0.7 : 1) * (1 + CURSE.heavy * (p.run?.curse?.heavy || 0));

export function onUlt(world, p) {
  if (has(p, 'fury')) addBuff(world, p, { id: 'fury', name: '투지', atk: 0.25 }, 8);
  countDeed(world, p, 'ult', 1);
  mateUlt(world, p);
}

// 몬스터에게 맞은 뒤
export function onHurt(world, p) {
  gainRage(world, p, COMBAT.rageHurt);
  const n = has(p, 'thorn');
  if (n && world.now - p.thornAt > 400) { p.thornAt = world.now; show(world, p, 'thorn', p.x, p.z, 3.4); area(world, p, p.x, p.z, 3.4, 0.9 * n, 'thorn'); }
  relicHurt(world, p);
}

// 죽을 피해를 입었을 때. 버텨 내면 true
export function surviveLethal(world, p) {
  const now = world.now;
  let pct = 0, crow = 0;
  if (has(p, 'undying') && now >= p.undyingAt) { p.undyingAt = now + UNIQUE_CD.undying * 1000; pct = 0.3; }
  else if (p.run && has(p, 'phoenix') && !p.phoenixUsed) { p.phoenixUsed = true; pct = 0.5; }
  else if ((crow = relicSave(world, p))) pct = crow;
  if (!pct) return false;
  p.hp = Math.ceil(p.stats.mhp * pct);
  p.iframeFrom = now; p.iframeUntil = now + 1500;
  if (!crow) show(world, p, 'phoenix', p.x, p.z, 4);
  world.sys(p, crow ? '닭이 울어 새벽이 왔습니다. 쓰러지지 않고 일어섭니다!' : '쓰러지지 않고 버텨 냈습니다!', 'good');
  return true;
}

export function onKill(world, p, m) {
  mateKill(world, p, m); relicFell(world, p);
  const h = has(p, 'harvest');
  if (h && !p.dead) { p.hp = Math.min(p.stats.mhp, p.hp + p.stats.mhp * 0.04 * h); gainRage(world, p, 6 * h); }
  const b = has(p, 'burst');
  if (b) {
    const x = m.x, z = m.z;
    world.schedule(world.now + 180, () => { if (!p.gone) { show(world, p, 'burst', x, z, 4); area(world, p, x, z, 4, 2 * b, 'burst'); } });
  }
}

// 매 틱: 여우불
export function updateEffects(world, p, now) {
  relicTick(world, p, now);
  const n = has(p, 'foxfire');
  if (!n || now < p.foxAt) return;
  p.foxAt = now + 500;
  let best = null, bd = 14;
  for (const m of monstersNear(world, p, p.x, p.z, 14)) {
    if (m.state === 'idle' || m.state === 'return') continue;
    const d = Math.hypot(m.x - p.x, m.z - p.z);
    if (d < bd) { bd = d; best = m; }
  }
  if (!best) return;
  p.foxAt = now + 3000;
  show(world, p, 'foxfire', p.x, p.z, 1, best.id);
  world.schedule(now + 350, () => { if (!p.gone && !best.dead) hitFx(world, p, best, 1.4 * n, 'foxfire'); });
}

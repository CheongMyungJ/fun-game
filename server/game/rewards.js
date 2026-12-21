// 보상: 경험치/레벨 업, 전리품 지급
import { xpToNext, xpScale } from '../../shared/formulas.js';
import { CLASSES } from '../../shared/classes.js';
import { RARITY_WEIGHTS } from '../../shared/items.js';
import { MAX_LEVEL, PARTY } from '../../shared/constants.js';
import { recalc } from './player.js';
import { addItem } from './inventory.js';
import { questCredit } from './quests.js';
import { nearbyParty } from './party.js';
import { randInt } from './util.js';

// 경험치 지급. 레벨이 오르면 true
export function addXp(world, p, xp) {
  if (p.lv >= MAX_LEVEL || xp <= 0) return false;
  p.xp += xp;
  let up = false;
  while (p.lv < MAX_LEVEL && p.xp >= xpToNext(p.lv)) {
    p.xp -= xpToNext(p.lv);
    p.lv++;
    up = true;
  }
  if (p.lv >= MAX_LEVEL) p.xp = 0;
  if (up) {
    recalc(p);
    if (!p.dead) { p.hp = p.stats.mhp; p.mp = p.stats.mmp; }
    world.sendNear(p, { t: 'lvup', id: p.id, lv: p.lv });
    world.sendStats(p);
    world.sendHp(p);
    world.savePlayer(p);
  } else {
    world.send(p, { t: 'me', xp: p.xp });
  }
  return up;
}

// items: [{ id, n, r? }] 를 가방에 넣고 실제로 들어간 목록을 돌려준다(넘치면 경고)
export function giveItems(world, p, items) {
  const got = [];
  let overflow = false;
  for (const it of items) {
    const left = addItem(p.inv, it.id, it.n, it);
    const n = it.n - left;
    if (left > 0) overflow = true;
    if (n > 0) got.push(it.r !== undefined ? { id: it.id, n, r: it.r } : { id: it.id, n });
  }
  if (overflow) world.sys(p, '가방이 가득 차서 일부 아이템을 얻지 못했습니다.', 'warn');
  return got;
}

function rollRarity(min = 0) {
  let total = 0;
  for (const w of RARITY_WEIGHTS) total += w;
  let roll = Math.random() * total, r = 0;
  for (let i = 0; i < RARITY_WEIGHTS.length; i++) {
    roll -= RARITY_WEIGHTS[i];
    if (roll <= 0) { r = i; break; }
  }
  return Math.max(r, min);
}

const ARMOR_SLOTS = ['head', 'body', 'feet', 'acc'];
function rollEquip(p, eq) {
  const id = Math.random() < 0.5
    ? `w_${CLASSES[p.classId].weapon}_${eq.tier}`
    : `a_${ARMOR_SLOTS[randInt(0, ARMOR_SLOTS.length - 1)]}_${eq.tier}`;
  return { id, n: 1, r: rollRarity(eq.minRarity || 0) };
}

// xpMul: 파티 가산 등 경험치 배율
function rewardOne(world, p, def, xpMul = 1) {
  const xp = Math.max(1, Math.round(def.xp * xpScale(p.lv, def.lv) * xpMul));
  const gold = randInt(def.gold[0], def.gold[1]);
  const items = [];
  for (const d of def.drops) if (Math.random() < d.p) items.push({ id: d.id, n: randInt(d.n[0], d.n[1]) });
  if (def.eq && Math.random() < def.eq.p) items.push(rollEquip(p, def.eq));
  const got = giveItems(world, p, items);
  p.gold += gold;
  world.send(p, { t: 'loot', items: got, gold, xp });
  world.sendGold(p);
  addXp(world, p, xp);
  if (got.length) world.sendInv(p);
  questCredit(world, p, 'kill', def.id, 1);
}

// 직접 때리지 못한 파티원: 전리품 없이 경험치 일부와 임무 진척만. 레벨이 한참 낮으면 거의 얻지 못한다(대리 사냥 방지)
function rewardAssist(world, p, def, xpMul) {
  const k = def.lv - p.lv > 6 ? 0.1 : 0.5;
  const xp = Math.max(1, Math.round(def.xp * xpScale(p.lv, def.lv) * k * xpMul));
  world.send(p, { t: 'loot', items: [], gold: 0, xp });
  addXp(world, p, xp);
  questCredit(world, p, 'kill', def.id, 1);
}

// 몬스터 처치 보상: 최대 체력의 10%(우두머리는 3%) 이상 피해를 준 사람과 막타를 친 사람 모두에게, 그리고 가까운 파티원에게
export function rewardKill(world, m, killer) {
  const def = m.def;
  const need = def.hp * (def.boss ? 0.03 : 0.1);
  const done = new Set();
  for (const [pid, dmg] of m.dmgBy) {
    const p = world.players.get(pid);
    if (!p || p.gone) continue;
    if (dmg < need && p !== killer) continue;
    if (Math.hypot(p.x - m.x, p.z - m.z) > 100) continue;
    done.add(p);
  }
  if (killer && !killer.gone) done.add(killer);
  const assists = new Map();
  for (const p of done) {
    const near = nearbyParty(world, p, m.x, m.z);
    const mul = 1 + PARTY.xpBonus * near.length;
    rewardOne(world, p, def, mul);
    for (const q of near) if (!done.has(q)) assists.set(q, mul);
  }
  for (const [q, mul] of assists) rewardAssist(world, q, def, mul);
  if (def.boss) world.bossDown(m, [...done]);
}

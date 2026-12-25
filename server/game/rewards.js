// 보상: 경험치/레벨 업, 전리품 지급
import { xpToNext, xpScale } from '../../shared/formulas.js';
import { CLASSES } from '../../shared/classes.js';
import { RARITY_WEIGHTS } from '../../shared/items.js';
import { gearName, rollOptions } from '../../shared/gear.js';
import { josa } from '../../shared/josa.js';
import { MAX_LEVEL, PARTY, SPIRIT } from '../../shared/constants.js';
import { recalc } from './player.js';
import { addItem } from './inventory.js';
import { questCredit } from './quests.js';
import { chron } from './trace.js';
import { countDeed } from './deeds.js';
import { nearbyParty } from './party.js';
import { spiritOf } from './arts.js';
import { gainInsight } from './dreamhunt.js';
import { relicKill } from './relics.js';
import { tidyLoot } from './tidy.js';
import { mareWin } from './mare.js';
import { randInt } from './util.js';

// 경험치 지급. 레벨이 오르면 true
export function addXp(world, p, xp) {
  if (xp <= 0) return false;
  if (p.lv >= MAX_LEVEL) { gainInsight(world, p, xp); return false; }
  p.xp += xp;
  let up = false;
  while (p.lv < MAX_LEVEL && p.xp >= xpToNext(p.lv)) {
    p.xp -= xpToNext(p.lv);
    p.lv++;
    up = true;
  }
  if (p.lv >= MAX_LEVEL) { gainInsight(world, p, p.xp); p.xp = 0; }
  if (up) {
    recalc(p);
    if (!p.dead) { p.hp = p.stats.mhp; p.mp = p.stats.mmp; }
    world.sendNear(p, { t: 'lvup', id: p.id, lv: p.lv });
    world.sendStats(p);
    world.sendHp(p);
    if (p.lv >= 20 && p.lv % 10 === 0) chron(world, p, 'lv', { a: p.lv });
    world.savePlayer(p);
  } else {
    world.send(p, { t: 'me', xp: p.xp });
  }
  return up;
}

// items: [{ id, n, r?, o?, u? }] 를 가방에 넣고 실제로 들어간 목록을 돌려준다(넘치면 경고)
export function giveItems(world, p, items) {
  const got = [];
  let overflow = false;
  for (const it of items) {
    const left = addItem(p.inv, it.id, it.n, it);
    const n = it.n - left;
    if (left > 0) overflow = true;
    if (n > 0) got.push(it.r !== undefined ? { id: it.id, n, r: it.r, u: it.u } : { id: it.id, n });
    if (n > 0 && it.r >= 4) legend(world, p, it);
  }
  if (overflow && !(world.now - p.bagFullAt < 8000)) { p.bagFullAt = world.now; world.sys(p, '가방이 가득 차서 일부 아이템을 얻지 못했습니다. 가방 창에서 칸을 늘리거나 ‘자동 정리’를 켜세요.', 'warn'); }
  return got;
}

// 전설 장비는 모두에게 소식을 알린다
export function legend(world, p, it) {
  countDeed(world, p, 'legend', 1); chron(world, p, 'gear', { a: gearName(it) });
  world.sendAll({ t: 'sys', text: `${p.name}님이 전설 장비 ${josa(gearName(it), '을')} 손에 넣었습니다!`, kind: 'good' });
}

// luck: 좋은 등급이 나올 확률 가산(0.2 = 20% 더 자주)
function rollRarity(min = 0, luck = 0) {
  let total = 0;
  const RW = RARITY_WEIGHTS.map((w, i) => (i ? w * (1 + luck) : w));
  for (const w of RW) total += w;
  let roll = Math.random() * total, r = 0;
  for (let i = 0; i < RW.length; i++) {
    roll -= RW[i];
    if (roll <= 0) { r = i; break; }
  }
  return Math.max(r, min);
}

const ARMOR_SLOTS = ['head', 'body', 'feet', 'acc'];
export function rollDrop(p, tier, minRarity = 0, luck = 0) {
  const id = Math.random() < 0.34
    ? `w_${CLASSES[p.classId].weapon}_${tier}`
    : `a_${ARMOR_SLOTS[randInt(0, ARMOR_SLOTS.length - 1)]}_${tier}`;
  return rollOptions({ id, n: 1, r: rollRarity(minRarity, p.stats.mods.luck + luck), e: 0 });
}

// 신을 안고 달아나는 야광귀를 잡으면 더 내놓는다
const LOOT_RUN = [{ id: 'glow_shoe', n: 1 }, { id: 'essence', n: 3 }];
// xpMul: 파티 가산 등 경험치 배율
// purse: 몬스터가 빼앗아 간 엽전(도깨비)
function rewardOne(world, p, def, xpMul = 1, purse = 0, more = null, hard = false) {
  const sp = spiritOf(world, p), joy = 1 + SPIRIT.xp * sp;
  const xp = Math.max(1, Math.round(def.xp * xpScale(p.lv, def.lv) * xpMul * joy * (1 + p.stats.mods.xp)));
  const gold = Math.round(randInt(def.gold[0], def.gold[1]) * (1 + p.stats.mods.gold) * joy) + purse;
  const items = more ? [...more] : [];
  for (const d of def.drops) if (Math.random() < d.p) items.push({ id: d.id, n: randInt(d.n[0], d.n[1]) });
  if (def.eq && Math.random() < def.eq.p) items.push(rollDrop(p, def.eq.tier, def.eq.minRarity || 0, SPIRIT.luck * sp));
  if (def.boss) { const relic = relicKill(world, p, def.id, hard); if (relic) items.push(relic); }
  const { keep, did } = tidyLoot(p, items);       // 자동 정리: 치울 것은 가방에 들어오지 않고 바로 엽전이나 기운 조각이 된다
  const got = giveItems(world, p, did ? keep.concat(did.items) : keep);
  p.gold += gold + (did?.gold || 0);
  world.send(p, { t: 'loot', items: got, gold, xp, m: def.id, ...(did ? { tidy: { n: did.n, gold: did.gold } } : null) });
  world.sendGold(p);
  addXp(world, p, xp);
  if (got.length) world.sendInv(p);
  credit(world, p, def);
}
function credit(world, p, def) {
  questCredit(world, p, 'kill', def.id, 1);
  countDeed(world, p, 'kill', 1);
  if (def.elite) { questCredit(world, p, 'elite', def.id, 1); countDeed(world, p, 'elite', 1); }
  if (def.boss) { countDeed(world, p, 'boss', 1); countDeed(world, p, 'k_' + def.id, 1); }
}

// 직접 때리지 못한 파티원: 전리품 없이 경험치 일부와 임무 진척만. 레벨이 한참 낮으면 거의 얻지 못한다(대리 사냥 방지)
function rewardAssist(world, p, def, xpMul) {
  const k = def.lv - p.lv > 6 ? 0.1 : 0.5;
  const xp = Math.max(1, Math.round(def.xp * xpScale(p.lv, def.lv) * k * xpMul * (1 + p.stats.mods.xp)));
  world.send(p, { t: 'loot', items: [], gold: 0, xp });
  addXp(world, p, xp);
  credit(world, p, def);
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
    rewardOne(world, p, def, mul, (m.purse?.get(p.id) || 0) * 2, m.runUntil > world.now ? LOOT_RUN : null, m.run ? +m.run.hard || 0 : m.mare ? 2 : 0);
    for (const q of near) if (!done.has(q)) assists.set(q, mul);
  }
  for (const [q, mul] of assists) rewardAssist(world, q, def, mul);
  if (m.mare && !m.run) mareWin(world, m, [...done]);
  if (def.boss && m.slot) { world.bossDown(m, [...done]); const all = [...done].sort((a, b) => (m.dmgBy.get(b.id) || 0) - (m.dmgBy.get(a.id) || 0)); if (all[0] && all[0].lv <= def.lv + 8) chron(world, all[0], 'boss', { a: def.id, w: all.slice(1).map((q) => q.name) }); }
}

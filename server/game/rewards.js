// 보상: 경험치/레벨 업, 전리품 지급
import { xpToNext, xpScale } from '../../shared/formulas.js';
import { VIGOR, KNOTS, knotOf, knotReward, rollVigor, spendVigor, vigorState } from '../../shared/pace.js';
import { dayKey } from '../../shared/day.js';
import { FORGE_MATS, againN, rollForge } from '../../shared/forging.js';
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
import { sendMail } from './mail.js';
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
  knots(world, p);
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

// 레벨을 넷으로 나눈 마디를 지날 때마다 작은 보상(shared/pace.js)
function knots(world, p) {
  const at = p.lv >= MAX_LEVEL ? MAX_LEVEL * KNOTS : knotOf(p.lv, p.xp); if (at <= p.kn) return;
  let gold = 0; const sum = {};
  for (let k = Math.max(p.kn + 1, at - 11); k <= at; k++) { if (k < VIGOR.lv * KNOTS) continue; const r = knotReward(k); gold += r.gold; for (const [id, n] of r.items) sum[id] = (sum[id] || 0) + n; }
  p.kn = at; if (!gold) return;
  const got = giveItems(world, p, Object.entries(sum).map(([id, n]) => ({ id, n })), '성장의 마디를 지난 상'); p.gold += gold;
  world.send(p, { t: 'knot', k: at % KNOTS, items: got, gold }); world.sendGold(p); world.sendInv(p);
}

// ---------------------------------------------------------------- 활력: 하루 두 시간치까지는 사냥 경험치가 두 배, 다 쓰면 제값, 오래 이어지면 줄어든다
export function sendVigor(world, p) { p.vigAt = world.now; p.vigS = vigorState(p.vig, p.lv); world.send(p, { t: 'vig', v: Math.round(p.vig.v * 1000) / 1000, u: Math.round(p.vig.u * 1000) / 1000 }); }
export function checkVigor(world, p) { if (rollVigor(p.vig, dayKey(world.now))) sendVigor(world, p); }
function vigorMul(world, p, xp) {
  checkVigor(world, p); const was = vigorState(p.vig, p.lv), mul = spendVigor(p.vig, xp, p.lv), now = vigorState(p.vig, p.lv);
  if (was !== now || world.now - (p.vigAt || 0) > 15000) sendVigor(world, p);
  if (was !== now) world.sys(p, now === 'calm' ? '활력을 다 썼습니다. 이제 사냥 경험치는 제값입니다. 임무와 던전, 생활은 그대로입니다.' : '몸이 고단합니다. 오늘은 사냥 경험치가 줄어듭니다. 임무와 던전, 생활은 그대로입니다.', 'warn');
  return mul;
}

// items: [{ id, n, r?, o?, u? }] 를 가방에 넣고 실제로 들어간 목록을 돌려준다(넘치면 경고)
// keep: 한 번뿐이거나 애써 얻은 보상의 이름. 주면 가방에 못 넣은 것을 우편함으로 보낸다
export function giveItems(world, p, items, keep = '') {
  const got = [], rest = [];
  let overflow = false;
  for (const it of items) {
    const left = addItem(p.inv, it.id, it.n, it);
    const n = it.n - left;
    if (left > 0) { overflow = true; if (keep) rest.push({ ...it, n: left }); }
    if (n > 0) got.push(it.r !== undefined ? { id: it.id, n, r: it.r, u: it.u } : { id: it.id, n });
    if (n > 0 && it.r >= 4) legend(world, p, it);
  }
  if (rest.length) { sendMail(world, p.charId, { kind: 'keep', title: keep, gold: 0, items: rest }, '가방이 가득 차서 받지 못한 것은 우편함에 넣어 두었습니다.').catch((e) => world.fail('보상 우편', e)); overflow = false; }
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

const BOSS_XP = 5, GEAR_P = 0.45;      // 우두머리의 경험치에 곱하는 값, 보통 몬스터의 장비가 나오는 확률에 곱하는 값(잡는 수가 늘어난 만큼 줄인다)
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
  const base = def.xp * (def.boss && def.lv >= 10 ? BOSS_XP : 1) * xpScale(p.lv, def.lv) * xpMul;
  const xp = Math.max(1, Math.round(base * vigorMul(world, p, base) * joy * (1 + p.stats.mods.xp)));
  const gold = Math.round(randInt(def.gold[0], def.gold[1]) * (1 + p.stats.mods.gold) * joy) + purse;
  const items = more ? [...more] : [];
  // 우두머리의 강화 재료는 그날 처음 잡을 때만 온전히 나온다
  let had = 0;
  if (def.boss) { rollForge(p.fg, dayKey(world.clock())); had = p.fg.k[def.id] || 0; p.fg.k[def.id] = had + 1; if (had === 1 && def.drops.some((d) => FORGE_MATS[d.id])) world.sys(p, '오늘 이미 쓰러뜨린 우두머리입니다. 강화 재료는 하루 첫 사냥에만 넉넉히 나옵니다.', 'info'); }
  for (const d of def.drops) if (Math.random() < d.p) { const n = randInt(d.n[0], d.n[1]), k = def.boss && FORGE_MATS[d.id] ? againN(n, had) : n; if (k > 0) items.push({ id: d.id, n: k }); }
  if (def.eq && Math.random() < def.eq.p * (def.eq.p < 0.5 && p.lv >= 10 ? GEAR_P : 1)) items.push(rollDrop(p, def.eq.tier, def.eq.minRarity || 0, SPIRIT.luck * sp));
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
  const base = def.xp * (def.boss && def.lv >= 10 ? BOSS_XP : 1) * xpScale(p.lv, def.lv) * k * xpMul, xp = Math.max(1, Math.round(base * vigorMul(world, p, base) * (1 + p.stats.mods.xp)));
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

// 클라이언트(표시)와 서버(판정)가 함께 쓰는 계산식
import { CLASSES } from './classes.js';
import { ITEMS, RARITY, TRADE } from './items.js';
import { TOWN_BY_ID, landNo } from './world.js';
import { EQUIP_SLOTS } from './constants.js';
import { MOD_KEYS, gearMods } from './gear.js';

export function xpToNext(lv) {
  return Math.round((40 * Math.pow(lv, 1.9) + 60 * lv) * (1 + 0.13 * Math.max(0, lv - 9)) * (1 + 0.08 * Math.max(0, lv - 39)));
}
export function lifeXpToNext(lv) {
  return 40 + lv * lv * 20;
}

// 몬스터 레벨 차이에 따른 경험치 배율
export function xpScale(playerLv, monsterLv) {
  const d = playerLv - monsterLv;
  if (d >= 10) return 0.1;
  if (d >= 6) return 0.5;
  return 1;
}

// 장비 한 점의 실제 능력치(등급·강화 반영)
export function equipStats(inst) {
  const def = inst && ITEMS[inst.id];
  if (!def || def.type !== 'equip') return { atk: 0, def: 0, hp: 0, crit: 0 };
  const k = RARITY[inst.r || 0].mult * (1 + 0.08 * (inst.e || 0));
  return {
    atk: Math.round((def.atk || 0) * k),
    def: Math.round((def.def || 0) * k),
    hp: Math.round((def.hp || 0) * k),
    crit: (def.crit || 0) * (1 + 0.05 * (inst.e || 0)),
  };
}

// 플레이어 최종 능력치.
//   buffs: 이로운 효과 [{ atk?, def?, ... }],  extra: 심신 수련·가호·칭호가 주는 능력 배율들. 이름과 뜻은 gear.js 의 MOD_KEYS
//   돌려주는 mods: 치명타 피해, 재사용 감소처럼 따로 쓰는 배율 묶음
export function playerStats(classId, lv, equipment, buffs = [], extra = []) {
  const b = CLASSES[classId].base;
  let mhp = b.hp + b.hpL * lv, mmp = b.mp + b.mpL * lv;
  let atk = b.atk + b.atkL * lv, def = b.def + b.defL * lv, crit = b.crit;
  const m = {};
  for (const k of MOD_KEYS) m[k] = 0;
  const add = (o) => { for (const k of MOD_KEYS) if (o[k]) m[k] += o[k]; };
  for (const slot of EQUIP_SLOTS) {
    const it = equipment?.[slot];
    if (!it) continue;
    const s = equipStats(it);
    atk += s.atk; def += s.def; mhp += s.hp; crit += s.crit;
    add(gearMods(it));
  }
  for (const o of buffs) add(o);
  for (const o of extra) add(o);
  m.cdr = Math.min(CDR_MAX, m.cdr);
  m.leech = Math.min(LEECH_MAX, m.leech);
  return {
    mhp: Math.round(mhp * (1 + m.mhp)), mmp: Math.round(mmp), atk: Math.round(atk * (1 + m.atk)), def: Math.round(def * (1 + m.def)),
    crit: Math.min(0.75, crit + m.crit), regen: m.regen, mods: m,
  };
}
export const CDR_MAX = 0.45, LEECH_MAX = 0.12;
export const CRIT_MULT = 1.6;

// 피해량. rand: 0..1 난수, critMul: 치명타 배율
export function calcDamage(atk, mult, def, crit, rand, critMul = CRIT_MULT) {
  let d = atk * mult * (100 / (100 + def * 2)) * (0.9 + 0.2 * rand);
  if (crit) d *= critMul;
  return Math.max(1, Math.round(d));
}

// 몬스터가 플레이어에게 주는 피해. 같은 방어력이라도 상대의 레벨이 높을수록 덜 막아 준다
export const guardBase = (lv) => 45 + 9 * lv;
export function hurtDamage(atk, mult, def, lv, rand) {
  const c = guardBase(lv);
  return Math.max(1, Math.round(atk * mult * (c / (c + def)) * (0.9 + 0.2 * rand)));
}

// 전투력: 장비와 성장을 한눈에 견주는 값(표시용)
export function powerScore(s) {
  const m = s.mods || {};
  const dmg = s.atk * (1 + s.crit * (CRIT_MULT - 1 + (m.critd || 0))) * (1 + ((m.skill || 0) + (m.basic || 0) + (m.boss || 0)) * 0.4) / (1 - (m.cdr || 0) * 0.5);
  const ehp = s.mhp * (1 + s.def / 50);
  return Math.round(dmg * 6 + ehp * 0.55);
}

// 강화: 현재 강화 수치 e 에서 e+1 로 갈 때. 열째 단계(별빛) 장비는 +10 을 넘어 +15 까지 가는데, 그때부터는 별쇠도 든다
const ENH_CHANCE = [1, 0.9, 0.8, 0.7, 0.6, 0.45, 0.35, 0.25, 0.18, 0.12, 0.1, 0.08, 0.06, 0.05, 0.04];
const ENH_STAR = [1, 2, 3, 4, 5];       // +11 부터 한 번 두드릴 때마다 드는 별쇠
export const MAX_ENHANCE = 10, STAR_TIER = 10, STAR_ENHANCE = 15;
export const maxEnhance = (id) => (ITEMS[id]?.tier >= STAR_TIER ? STAR_ENHANCE : MAX_ENHANCE);
export function enhanceInfo(inst) {
  const def = ITEMS[inst.id];
  const e = inst.e || 0;
  if (!def || def.type !== 'equip' || e >= maxEnhance(inst.id)) return null;
  return {
    chance: Math.min(1, ENH_CHANCE[e] + Math.min(0.3, (inst.f || 0) * 0.05)),
    stone: def.slot === 'weapon' ? 'stone_w' : 'stone_a',
    gold: 40 * (e + 1) * def.tier,
    star: e >= MAX_ENHANCE ? ENH_STAR[e - MAX_ENHANCE] : 0,
  };
}

// 강화 물려주기: 같은 부위의 다른 장비에 강화를 옮긴다. 열에 셋은 흩어지고(올림), 옛 장비는 강화가 사라진 채 남는다. 옮길 수 없으면 null
export const passLevel = (e) => e - Math.ceil(e * 0.3);
export function passInfo(from, to) {
  const a = ITEMS[from?.id], b = ITEMS[to?.id];
  if (!a || !b || from === to || a.type !== 'equip' || b.type !== 'equip' || a.slot !== b.slot) return null;
  const e = Math.min(maxEnhance(to.id), passLevel(from.e || 0));
  return e > (to.e || 0) ? { e, lost: from.e - e, gold: 300 * e * b.tier, stone: b.slot === 'weapon' ? 'stone_w' : 'stone_a', n: e } : null;
}

// NPC 에게 팔 때 값
export function sellValue(inst) {
  const def = ITEMS[inst.id];
  if (!def) return 0;
  if (def.type === 'equip') return Math.round(def.value * RARITY[inst.r || 0].mult ** 2 * (1 + 0.25 * (inst.e || 0)));
  if (def.type === 'trade') return Math.round(def.base * 0.5);
  return def.value;
}

// 무역품 가격.
//   사는 값(원산지 마을에서만 구매 가능): base
//   파는 값: 원산지면 base*0.85, 다른 마을이면 base*(1.2 + 거리/1000*0.9) * demand * (1 + 무역레벨*0.01)
//   demand: 그 마을에 최근 팔린 수량에 따라 1.0 → TRADE.demandMin 까지 떨어졌다가 시간이 지나면 회복 (서버 상태)
export function tradeBuyPrice(goodId) {
  return ITEMS[goodId].base;
}
export function tradeSellPrice(goodId, townId, demand = 1, tradeLv = 1) {
  const g = ITEMS[goodId];
  if (g.origin === townId) return Math.round(g.base * 0.85);
  const a = TOWN_BY_ID[g.origin], b = TOWN_BY_ID[townId];
  // 땅과 땅 사이는 배와 까치와 달배가 금세 건네준다: 나루까지의 거리에 건너는 몫만 조금 더한다
  const step = Math.abs(landNo(a.z) - landNo(b.z)), south = landNo(a.z) ? b : a;
  const dist = step ? step * 150 + (landNo(south.z) ? 160 : Math.hypot(south.x - TOWN_BY_ID.naru.x, south.z - TOWN_BY_ID.naru.z)) : Math.hypot(a.x - b.x, a.z - b.z);
  return Math.round(g.base * (1.2 + (dist / 1000) * 0.9) * demand * (1 + tradeLv * 0.01));
}
export function demandFactor(sold) {
  return Math.max(TRADE.demandMin, 1 - sold * TRADE.demandDrop);
}

// 생활 레벨에 따른 채집 추가 획득 확률
export function gatherBonusChance(lifeLv) {
  return Math.min(0.6, (lifeLv - 1) * 0.04);
}

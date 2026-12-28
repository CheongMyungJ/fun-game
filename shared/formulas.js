// 클라이언트(표시)와 서버(판정)가 함께 쓰는 계산식
import { CLASSES } from './classes.js';
import { ITEMS, RARITY, TRADE } from './items.js';
import { TOWN_BY_ID, landNo } from './world.js';
import { EQUIP_SLOTS } from './constants.js';
import { MOD_KEYS, gearMods } from './gear.js';

export { xpToNext, xpShare } from './pace.js';
import { maxEnhance, enhMul } from './forging.js';
export { maxEnhance };
export function lifeXpToNext(lv) {
  return Math.round((40 + lv * lv * 20) * (1 + 0.07 * Math.max(0, lv - 19)));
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
  const k = RARITY[inst.r || 0].mult * enhMul(inst.e || 0);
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

// 레벨 차이: 나보다 free 를 넘게 높은 요괴와 싸우면 한 레벨마다 주는 피해가 give 만큼 줄고 받는 피해가 take 만큼 는다.
//   좋은 장비만으로 열 레벨 위의 우두머리를 가볍게 잡지 못하게 한다. 내가 더 높다고 덤을 얻지는 않는다
export const GAP = { free: 3, give: 0.07, take: 0.09, max: 12 };
const NO_GAP = { n: 0, give: 1, take: 1 };
const GAPS = Array.from({ length: GAP.max + 1 }, (_, n) => (n ? { n, give: (1 - GAP.give) ** n, take: (1 + GAP.take) ** n } : NO_GAP));
export const gapOf = (lv, foe) => GAPS[Math.max(0, Math.min(GAP.max, foe - lv - GAP.free))] || NO_GAP;

// 전투력: 장비와 성장을 한눈에 견주는 값(표시용)
export function powerScore(s) {
  const m = s.mods || {};
  const dmg = s.atk * (1 + s.crit * (CRIT_MULT - 1 + (m.critd || 0))) * (1 + ((m.skill || 0) + (m.basic || 0) + (m.boss || 0)) * 0.4) / (1 - (m.cdr || 0) * 0.5);
  const ehp = s.mhp * (1 + s.def / 50);
  return Math.round(dmg * 6 + ehp * 0.55);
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

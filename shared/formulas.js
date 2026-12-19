// 클라이언트(표시)와 서버(판정)가 함께 쓰는 계산식
import { CLASSES } from './classes.js';
import { ITEMS, RARITY, TRADE } from './items.js';
import { TOWN_BY_ID } from './world.js';
import { EQUIP_SLOTS } from './constants.js';

export function xpToNext(lv) {
  return Math.round(40 * Math.pow(lv, 1.9) + 60 * lv);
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

// 플레이어 최종 능력치. buffs: [{ atk?, def?, mhp?, crit? }] (배율 가산)
export function playerStats(classId, lv, equipment, buffs = []) {
  const b = CLASSES[classId].base;
  let mhp = b.hp + b.hpL * lv, mmp = b.mp + b.mpL * lv;
  let atk = b.atk + b.atkL * lv, def = b.def + b.defL * lv, crit = b.crit;
  for (const slot of EQUIP_SLOTS) {
    const s = equipStats(equipment?.[slot]);
    atk += s.atk; def += s.def; mhp += s.hp; crit += s.crit;
  }
  let ma = 1, md = 1, mh = 1, regen = 0;
  for (const bf of buffs) {
    ma += bf.atk || 0; md += bf.def || 0; mh += bf.mhp || 0; crit += bf.crit || 0; regen += bf.regen || 0;
  }
  return {
    mhp: Math.round(mhp * mh), mmp: Math.round(mmp), atk: Math.round(atk * ma), def: Math.round(def * md),
    crit: Math.min(0.75, crit), regen,
  };
}

// 피해량. rand: 0..1 난수
export function calcDamage(atk, mult, def, crit, rand) {
  let d = atk * mult * (100 / (100 + def * 2)) * (0.9 + 0.2 * rand);
  if (crit) d *= 1.6;
  return Math.max(1, Math.round(d));
}

// 강화: 현재 강화 수치 e 에서 e+1 로 갈 때
const ENH_CHANCE = [1, 0.9, 0.8, 0.7, 0.6, 0.45, 0.35, 0.25, 0.18, 0.12];
export const MAX_ENHANCE = 10;
export function enhanceInfo(inst) {
  const def = ITEMS[inst.id];
  const e = inst.e || 0;
  if (!def || def.type !== 'equip' || e >= MAX_ENHANCE) return null;
  return {
    chance: Math.min(1, ENH_CHANCE[e] + Math.min(0.3, (inst.f || 0) * 0.05)),
    stone: def.slot === 'weapon' ? 'stone_w' : 'stone_a',
    gold: 40 * (e + 1) * def.tier,
  };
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
  const dist = Math.hypot(a.x - b.x, a.z - b.z);
  return Math.round(g.base * (1.2 + (dist / 1000) * 0.9) * demand * (1 + tradeLv * 0.01));
}
export function demandFactor(sold) {
  return Math.max(TRADE.demandMin, 1 - sold * TRADE.demandDrop);
}

// 생활 레벨에 따른 채집 추가 획득 확률
export function gatherBonusChance(lifeLv) {
  return Math.min(0.6, (lifeLv - 1) * 0.04);
}

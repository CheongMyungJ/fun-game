// 장비 자동 정리: 고른 등급 아래의 장비를 줍는 대로 팔거나 분해한다. 저장되는 설정 p.tidy = { r: 이 등급까지(-1 이면 안 함), how: 'sell' | 'melt', up: 1 이면 지금 찬 것보다 좋은 것은 남긴다 }
//   서버가 주울 때마다 쓰고, 가방 창의 '지금 정리'와 사냥 결과 화면도 같은 규칙을 쓴다.
import { ITEMS } from './items.js';
import { equipStats, sellValue } from './formulas.js';
import { salvageYield } from './gear.js';

export const TIDY_TOP = 3;            // 영웅 등급까지 고를 수 있다. 전설과 보물은 언제나 남긴다
export const TIDY_HOW = ['sell', 'melt'];
export const newTidy = () => ({ r: -1, how: 'sell', up: 1 });
export function cleanTidy(t) {
  const out = newTidy(); if (!t || typeof t !== 'object') return out;
  if (Number.isInteger(t.r)) out.r = Math.max(-1, Math.min(TIDY_TOP, t.r));
  if (TIDY_HOW.includes(t.how)) out.how = t.how;
  out.up = t.up === 0 || t.up === false ? 0 : 1;
  return out;
}
// 능력치를 한 수로: 무기는 공격력, 방어구는 방어력과 체력
const worth = (inst) => { const s = equipStats(inst); return s.atk + s.def * 2 + s.hp * 0.25; };
export const betterThanWorn = (inst, eq, classId) => { const d = ITEMS[inst.id]; return (!d.cls || d.cls === classId) && (!eq[d.slot] || worth(inst) > worth(eq[d.slot])); };
// 치워도 되는 장비인가. 강화한 것, 고유 능력이 깃든 것, 전설 보물은 건드리지 않는다
export function tidies(t, inst, eq, classId) {
  const d = inst && ITEMS[inst.id];
  if (!d || d.type !== 'equip' || d.relic || inst.u || inst.e > 0 || (inst.r || 0) > t.r) return false;
  return !(t.up && betterThanWorn(inst, eq, classId));
}
// 치우면 얻는 것: { gold, items: [{ id, n }] }
export function tidyGain(list, how) {
  if (how === 'sell') return { gold: list.reduce((n, it) => n + sellValue(it), 0), items: [] };
  const got = new Map(); for (const it of list) for (const y of salvageYield(it)) got.set(y.id, (got.get(y.id) || 0) + y.n);
  return { gold: 0, items: [...got].map(([id, n]) => ({ id, n })) };
}

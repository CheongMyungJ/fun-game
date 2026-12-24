// 장터: 사람들끼리 물건을 사고파는 곳의 규칙과 분류
import { ITEMS } from './items.js';

export const BAZAAR = { slots: 10, hours: 48, fee: 0.05, priceMax: 10_000_000, page: 20 };
export const BAZAAR_CATS = [
  { id: 'weapon', name: '무기' }, { id: 'armor', name: '방어구' }, { id: 'acc', name: '노리개' },
  { id: 'mat', name: '재료' }, { id: 'food', name: '음식·약' }, { id: 'look', name: '꾸미기' },
];
export const BAZAAR_SORTS = [{ id: 'low', name: '싼 것부터' }, { id: 'high', name: '비싼 것부터' }, { id: 'new', name: '새로 나온 것부터' }];

// 물건의 분류. 장터에 올릴 수 없으면 null (무역품은 객주에게 팔아야 한다)
export function bazaarCat(id) {
  const def = Object.hasOwn(ITEMS, id) ? ITEMS[id] : null;
  if (!def || def.bound) return null;
  switch (def.type) {
    case 'equip': return def.slot === 'weapon' ? 'weapon' : def.slot === 'acc' ? 'acc' : 'armor';
    case 'mat': case 'fish': case 'stone': return 'mat';
    case 'consum': return 'food';
    case 'costume': return 'look';
    default: return null;
  }
}
// 팔린 값에서 떼는 몫(한 닢 아래는 올린다)
export const bazaarFee = (total) => Math.ceil(total * BAZAAR.fee);

// 이름의 일부로 물건 찾기. 띄어쓰기는 무시한다
export function searchItems(text, max = 60) {
  const q = String(text).replace(/\s/g, '').toLowerCase();
  if (!q) return [];
  return Object.values(ITEMS).filter((d) => bazaarCat(d.id) && d.name.replace(/\s/g, '').toLowerCase().includes(q)).slice(0, max).map((d) => d.id);
}

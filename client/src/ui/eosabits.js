// 암행어사의 상을 줄로 적는 작은 조각. 장면(eosa.js)과 수첩(p_eosa.js)이 함께 쓴다
import { ITEMS } from '@shared/items.js';
import { h, fmt, itemTile } from './dom.js';
export const rewardChips = (r, slim) => h('div', { class: 'tl-gain' }, h('span', { class: 'chip xp' }, `경험치 ${fmt(r.xp)}`), h('span', { class: 'chip' }, `${fmt(r.gold)}전`), r.items.map(({ id, n }) => h('span', { class: 'q-ritem' }, itemTile({ id, n }, { cls: 'mini' }), slim ? (n > 1 ? `×${n}` : '') : `${ITEMS[id].name}${n > 1 ? ` ×${n}` : ''}`)));

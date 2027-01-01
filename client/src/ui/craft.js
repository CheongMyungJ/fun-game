// 물건 만들기 화면(요리·제작·옷 짓기). 마을의 장인 앞에서도, 집에 놓은 작업대 앞에서도 쓴다
import { swapRow } from '../power.js';
import { state, countItem } from '../state.js';
import { net } from '../net.js';
import { ITEMS, RECIPES, RECIPE_BY_ID, hasTag, RARITY } from '@shared/items.js';
import { LIFE_NAMES } from '@shared/constants.js';
import { dressable } from '@shared/looks.js';
import { h, itemTile, itemDetail } from './dom.js';
import { itemIcon } from './icons.js';
import { newDressView, tryLook } from './p_dress.js';
import { openPanel } from './panels.js';
import { PICKS } from '../pick.js';

const TAG_NAMES = { fish: '아무 물고기', seafish: '아무 바닷물고기' };

// 옷장이나 가방에 이미 있는 꾸미기 장비인가
export const hasCostume = (id) => state.dress.own.includes(id) || countItem(id) > 0;

function haveOf(ing) {
  if (ing.id) return countItem(ing.id);
  let n = 0;
  for (const s of state.inv) if (s && hasTag(s.id, ing.tag)) n += s.n || 1;
  return n;
}
// 오른쪽 상세 칸: 위쪽은 스크롤, 아래 버튼 줄은 항상 보이게
export function sideBox(key, content, footer, extra) {
  return h('div', { class: 'side' }, h('div', { class: 'side-main scroll', 'data-scroll': key }, content), footer || null, extra || null);
}
function maxCraft(r) {
  let m = 20;
  for (const ing of r.in) m = Math.min(m, Math.floor(haveOf(ing) / ing.n));
  return Math.max(0, m);
}

// 고른 옷을 내 몸에 걸쳐 보여 주는 거울
export function costumeMirror() {
  let view = null;
  return {
    mirror(def, detail) {
      if (def.type !== 'costume' || !dressable(def.id, state.me.classId)) return detail;
      view ||= newDressView();
      view.show(tryLook(def.slot, def.id), def.slot);
      return h('div', { class: 'cos-row' }, h('div', { class: 'mirror' }, view.el), detail);
    },
    dropMirror() { view?.destroy(); view = null; },
  };
}

// npc: 앞에 선 장인의 id, 집의 작업대면 'home'. 돌려주는 함수에 작업대(cook·forge·sew)를 주면 화면을 그린다
export function craftView(ctx, npc, mirror) {
  let recipe = null;
  return (station) => {
    const me = state.me;
    const list = RECIPES.filter((r) => r.station === station && !(ITEMS[r.out.id].cls && ITEMS[r.out.id].cls !== me.classId))
      .sort((a, b) => a.lv - b.lv);
    if (!recipe || !list.some((r) => r.id === recipe)) recipe = (list.find((r) => maxCraft(r) > 0) || list[0]).id;
    const lifeLv = (r) => state.life?.[r.life]?.lv || 1;
    const left = h('div', { class: 'row-list scroll', 'data-scroll': 'nc' + station }, list.map((r) => {
      const def = ITEMS[r.out.id];
      const can = maxCraft(r);
      const low = lifeLv(r) < r.lv;
      return h('button', { class: 'row' + (r.id === recipe ? ' sel' : '') + (low ? ' low' : ''), onclick: () => { recipe = r.id; ctx.refresh(); } },
        itemTile({ id: r.out.id, r: r.out.r || 0, n: r.out.n }, { cls: 'mini' }),
        h('span', { class: 'row-txt' }, h('b', { style: def.type === 'equip' ? { color: RARITY[r.out.r || 0].color } : def.type === 'costume' ? { color: RARITY[def.r].color } : null }, def.name + (r.out.n > 1 ? ` ×${r.out.n}` : '')),
          h('small', { class: low ? 'bad' : '' }, `${LIFE_NAMES[r.life]} Lv.${r.lv}`)),
        !low && can > 0 ? h('span', { class: 'chip ok' }, def.type === 'costume' ? (hasCostume(def.id) ? '있음' : '가능') : `${can}회`) : null);
    }));

    const r = RECIPE_BY_ID[recipe];
    const def = ITEMS[r.out.id];
    const cos = def.type === 'costume', have = cos && hasCostume(def.id);
    const can = have ? 0 : maxCraft(r);
    const low = lifeLv(r) < r.lv;
    const inst = def.type === 'equip' ? { id: def.id, r: r.out.r || 0, e: 0 } : { id: def.id, n: r.out.n };
    const make = (n) => net.send({ t: 'craft', npc, recipe: r.id, n });
    const dig = r.in.filter((x) => x.id && PICKS[x.id] && haveOf(x) < x.n).map((x) => x.id);
    const ings = h('div', { class: 'ings' }, h('h4', null, '재료', dig.length ? h('button', { class: 'dig-link', onclick: () => openPanel('life', 'pick:' + dig.join()) }, '모자란 것 캐러 가기') : null), r.in.map((ing) => {
      const have = haveOf(ing);
      const name = ing.id ? ITEMS[ing.id].name : TAG_NAMES[ing.tag] || ing.tag;
      const icon = itemIcon(ing.id || 'crucian');
      return h('div', { class: 'ing' + (have >= ing.n ? '' : ' lack') },
        h('span', { class: 'ing-ico', html: icon }), h('span', null, name), h('b', null, `${have} / ${ing.n}`));
    }));
    const detail = sideBox('ncd',
      mirror(def, itemDetail(inst, { swap: swapRow(inst), compare: def.type === 'equip' ? state.eq[def.slot] : null, me, noValue: true, extra: ings, fresh: def.type === 'equip' && inst.r ? `만들면 무작위 옵션이 ${inst.r}개 붙습니다.` : null })),
      h('div', { class: 'buybar' },
        low ? h('p', { class: 'id-warn' }, `${LIFE_NAMES[r.life]} 레벨 ${r.lv}이 필요합니다. (지금 Lv.${lifeLv(r)})`) : have ? h('p', { class: 'muted small' }, '이미 가지고 있는 옷입니다.') : null,
        h('div', { class: 'buybar-row craft' },
          h('button', { class: 'btn gold', disabled: low || can < 1, onclick: () => make(1) }, cos ? '옷 짓기' : '만들기'),
          cos ? null : h('button', { class: 'btn', disabled: low || can < 5, onclick: () => make(5) }, '×5'),
          cos ? null : h('button', { class: 'btn', disabled: low || can < 2, onclick: () => make(can) }, `최대 ${can > 1 ? can : ''}`))));
    return h('div', { class: 'two' }, left, detail);
  };
}

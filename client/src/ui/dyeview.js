// 침선장의 물들이기: 부위마다 바탕과 장식의 빛깔을 골라 거울에 비춰 보고, 마음에 들면 한꺼번에 물들인다
import { state, countItem } from '../state.js';
import { net } from '../net.js';
import { ITEMS } from '@shared/items.js';
import { LOOK_SLOT_NAMES, lookString } from '@shared/looks.js';
import { DYES, DYE_SLOTS, DYE_PARTS, DYE_RANKS, dyeOf, setDye, dyeCost } from '@shared/dye.js';
import { h, itemTile, coin } from './dom.js';
import { mark } from './marks.js';
import { newDressView } from './p_dress.js';

export function dyeView(ctx, npcId) {
  let view = null, slot = 'body', part = 0, want = null, from = null;
  const lookWith = (dye) => lookString(state.eq, { ...state.dress, dye }, state.face);
  const swatch = (n, on, cur, pick) => h('button', { class: 'dye-c' + (on ? ' sel' : '') + (n ? '' : ' none'), 'aria-label': n ? DYES[n].name : '본디 빛깔', style: n ? { '--c': DYES[n].col } : null, onclick: pick },
    h('i'), h('small', null, n ? DYES[n].name : '본디 빛'), cur ? h('em', null, '✔') : null);
  return {
    drop() { view?.destroy(); view = null; want = null; },
    render() {
      const now = state.dress.dye || '';
      if (want === null || from !== now) { want = now; from = now; }      // 물을 들였거나 처음 열었다
      view ||= newDressView();
      view.show(lookWith(want), slot);
      const n = dyeOf(want, slot, part), d = DYES[n], cost = dyeCost(now, want), mats = Object.entries(cost.mats), changed = want !== now;
      const ok = changed && (state.me.gold || 0) >= cost.gold && mats.every(([id, k]) => countItem(id) >= k);
      const go = (s) => { if (s !== slot) { slot = s; ctx.refresh(); } };
      const slots = DYE_SLOTS.map((s) => h('button', { class: 'dr-slot dye-s' + (s === slot ? ' sel' : ''), onclick: () => go(s) },
        h('span', { class: 'ph', html: mark('s_' + s) }), h('small', null, LOOK_SLOT_NAMES[s]),
        h('span', { class: 'dye-dots' }, [0, 1].map((p) => { const q = dyeOf(want, s, p); return h('i', { class: q ? '' : 'none', style: q ? { background: DYES[q].col } : null }); }))));
      const parts = h('div', { class: 'seg dye-part' }, DYE_PARTS.map((name, p) => h('button', { class: p === part ? 'on' : '', onclick: () => { part = p; ctx.refresh(); } }, name)));
      const cell = (q) => swatch(q, q === n, q === dyeOf(now, slot, part), () => { want = setDye(want, slot, part, q); ctx.refresh(); });
      const groups = DYE_RANKS.map((name, r) => h('div', { class: 'dye-g' }, h('h5', null, name), h('div', { class: 'dye-row' }, [...(r ? [] : [cell(0)]), ...DYES.flatMap((q, i) => (q && q.rank === r ? [cell(i)] : []))])));
      const need = !changed ? h('small', null, d ? d.from : '옷이 지닌 본디 빛깔 그대로') : cost.gold || mats.length
        ? h('span', { class: 'dye-cost' }, h('span', { class: (state.me.gold || 0) >= cost.gold ? '' : 'lack' }, coin(cost.gold)), mats.map(([id, k]) => h('span', { class: 'dye-mat' + (countItem(id) >= k ? '' : ' lack') }, itemTile({ id, r: 0 }, { cls: 'mini' }), `${ITEMS[id].name} ${countItem(id)}/${k}`)))
        : h('small', null, '물을 빼는 데는 돈이 들지 않습니다');
      return h('div', { class: 'dress dye' },
        h('div', { class: 'dr-left' }, view.el, h('p', { class: 'dv-hint' }, '밀어서 돌려 보기')),
        h('div', { class: 'dr-slots' }, slots),
        h('div', { class: 'dr-right' },
          h('div', { class: 'dr-head' }, h('b', null, `${LOOK_SLOT_NAMES[slot]} ${DYE_PARTS[part]}`, h('small', { class: 'dye-now' }, d ? d.name : '본디 빛깔')), parts),
          h('div', { class: 'dr-scroll scroll', 'data-scroll': 'dye' }, groups),
          h('div', { class: 'dr-info' }, h('div', { class: 'dr-name' }, need),
            changed ? h('button', { class: 'btn', onclick: () => { want = now; ctx.refresh(); } }, '되돌리기') : null,
            h('button', { class: 'btn ' + (ok ? 'gold' : ''), disabled: !ok, onclick: () => net.send({ t: 'dye', npc: npcId, dye: want }) }, '물들이기'))));
    },
  };
}

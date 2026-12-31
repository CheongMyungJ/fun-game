// 생활 창의 '골라 캐기': 캘 것을 고르고(여럿도 된다) 하나마다 몇 개를 모을지 정하면 스스로 돌아다니며 캔다(pick.js, nav.js)
import { ITEMS } from '@shared/items.js';
import { TOWN_BY_ID, areaAt, landNo, landOpen } from '@shared/world.js';
import { RARE_FIND } from '@shared/gathering.js';
import { josa } from '@shared/josa.js';
import { LANDS, PICKS, PICK_IDS, PICK_KINDS, PICK_N, choose, loadPick, pickNodes, savePick } from '../pick.js';
import { state, countItem } from '../state.js';
import { h, fmt } from './dom.js';
import { itemIcon } from './icons.js';

let cur = null;
// 창을 열 때 미리 고를 것: '쑥,소나무' 처럼 쉼표로 잇는다
export function pickOnly(ids) { cur = { ...(cur || loadPick()), items: ids.split(',').filter((id) => PICKS[id]) }; }

const open = (z) => landOpen(landNo(z), state.me.lv, state.quests.done || []);
function where(id) {
  const me = state.me, list = pickNodes().filter((n) => n.item === id), ok = list.filter((n) => open(n.z)), land = landNo(me.z);
  if (!ok.length) return { land: Math.min(...list.map((n) => n.land)), shut: true };
  const n = choose(ok, { x: me.x, z: me.z, lv: me.lv, land }), a = areaAt(n.x, n.z);
  return { land: n.land, away: n.land !== land, d: Math.hypot(n.x - me.x, n.z - me.z), name: a?.name || '', risk: n.risk > me.lv + 4 ? n.risk : 0 };
}
const spot = (w) => (w.shut ? `${josa(LANDS[w.land], '이')} 열리면` : w.away ? LANDS[w.land] : w.d < 1000 ? `${Math.round(w.d / 5) * 5}m` : `${(w.d / 1000).toFixed(1)}km`);

export function pickTab(ctx, game) {
  cur ||= loadPick();
  const run = game.nav.picking, lv = state.life?.gather?.lv || 1, on = run ? run.items : cur.items, W = Object.fromEntries(PICK_IDS.map((id) => [id, where(id)])), can = (id) => PICKS[id].lv <= lv && !W[id].shut;
  const toggle = (id) => { if (run) return; cur.items = cur.items.includes(id) ? cur.items.filter((k) => k !== id) : [...cur.items, id]; savePick(cur); ctx.refresh(); };
  const list = on.filter(can), n = run ? run.n : cur.n, rare = [...new Set(list.map((id) => RARE_FIND.of[PICKS[id].kind]))].filter(Boolean);
  return h('div', { class: 'two dig' },
    h('div', { class: 'dig-l scroll', 'data-scroll': 'pick' }, PICK_KINDS.map(([kind, name]) => [h('h4', null, name), h('div', { class: 'dig-grid' }, PICK_IDS.filter((id) => PICKS[id].kind === kind).map((id) => {
      const ok = can(id), w = W[id];
      return h('button', { class: 'dig-i' + (on.includes(id) && ok ? ' on' : '') + (ok ? '' : ' lock'), disabled: !ok || !!run, 'aria-pressed': on.includes(id) && ok, onclick: () => toggle(id) },
        h('i', { html: itemIcon(id) }), h('b', null, ITEMS[id].name), h('small', null, `${fmt(countItem(id))}개`), h('em', null, PICKS[id].lv > lv ? `채집 Lv.${PICKS[id].lv}` : spot(w)));
    }))])),
    h('div', { class: 'side' }, h('div', { class: 'scroll dig-body', 'data-scroll': 'pickr' },
      list.length ? h('div', { class: 'dig-list' }, list.map((id) => { const w = W[id]; return h('div', null, h('i', { html: itemIcon(id) }), h('span', null, h('b', null, ITEMS[id].name), h('small', { class: w.risk ? 'warn' : '' }, w.risk ? `레벨 ${w.risk} 요괴가 곁에 있습니다` : [w.away ? LANDS[w.land] : w.name, spot(w)].filter((x, i, a) => x && a.indexOf(x) === i).join(' · '))), run ? h('em', null, run.n ? `${run.got[id]}/${run.n}` : `${run.got[id]}개`) : null); }))
        : h('p', { class: 'dig-none' }, '왼쪽에서 캘 것을 고르세요. 여러 가지를 함께 골라도 됩니다.'),
      run ? null : [h('h4', null, '하나마다 모을 수'), h('div', { class: 'dig-n' }, PICK_N.map((k) => h('button', { class: k === n ? 'on' : '', onclick: () => { cur.n = k; savePick(cur); ctx.refresh(); } }, k ? `${k}개` : '계속')))],
      h('p', { class: 'dig-say' }, h('b', null, '박자를 맞춰 두드리면'), ` 경험치를 온전히 받고 ${rare.length ? `${rare.map((id) => ITEMS[id].name).join(', ')} 같은 귀한 것도` : '귀한 것도'} 잘 나옵니다.`)),
    h('div', { class: 'dig-go' }, run ? h('button', { class: 'btn', onclick: () => { game.nav.stop(); ctx.refresh(); } }, '그만 캐기') : h('button', { class: 'btn gold', disabled: !list.length, onclick: () => game.nav.toPick(list, cur.n) }, '캐러 가기'))));
}

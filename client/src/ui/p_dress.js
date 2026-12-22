// 옷장: 부위마다 무엇을 보여 줄지 고른다. 능력치는 그대로 두고 겉모습만 바뀐다. 가지지 않은 옷도 입어 볼 수 있다
import { state } from '../state.js';
import { net } from '../net.js';
import { ITEMS, COSTUMES } from '@shared/items.js';
import { LOOK_SLOTS, LOOK_SLOT_NAMES, BASE, BARE, canBare, isGearSlot, dressable, lookString } from '@shared/looks.js';
import { h, itemTile, itemColor } from './dom.js';
import { DressView } from './dressview.js';
import { itemIcon } from './icons.js';
import { strHash } from '../models/util.js';

const same = (a, b) => (a || '') === (b || '');
// 한 부위만 바꿔 본 모습
export const tryLook = (slot, v) => lookString(state.eq, { sel: { ...state.dress.sel, [slot]: v } });
export const newDressView = () => new DressView(state.me.classId, strHash(state.me.name));

// 장비 그림의 재료: 무기는 직업마다 다르다
const gearIds = (slot, cls) => Object.keys(ITEMS).filter((id) => ITEMS[id].type === 'equip' && ITEMS[id].slot === slot && dressable(id, cls));

const SEALS = { weapon: '武', head: '首', face: '面', body: '衣', back: '背', feet: '履', acc: '佩' };

export function dressTab(ctx, arg) {
  let slot = arg?.slot || 'head', pick = arg?.id ?? null, view = null;
  const cls = state.me.classId;

  function choices() {
    const own = new Set(state.dress.own), out = [];
    out.push({ v: '', name: isGearSlot(slot) ? '찬 장비 그대로' : '기본 차림', sub: isGearSlot(slot) ? '장비를 바꾸면 따라 바뀝니다' : '직업의 본디 모습', inst: isGearSlot(slot) ? state.eq[slot] : null, seal: '本' });
    if (isGearSlot(slot) && slot !== 'weapon') out.push({ v: BASE, name: '기본 차림', sub: '장비를 감추고 직업의 본디 모습으로', seal: '素' });
    if (canBare(slot)) out.push({ v: BARE, name: slot === 'head' ? '맨머리' : '맨얼굴', sub: '아무것도 걸치지 않습니다', seal: '無' });
    const costume = COSTUMES.filter((id) => ITEMS[id].slot === slot && dressable(id, cls)), gear = isGearSlot(slot) ? gearIds(slot, cls) : [];
    const row = (id) => ({ v: id, name: ITEMS[id].name, own: own.has(id), id });
    const all = [...costume.map(row), ...gear.map(row).reverse()];
    return [...out, ...all.filter((x) => x.own), ...all.filter((x) => !x.own)];
  }

  function slotButton(s) {
    const v = state.dress.sel[s] || '', id = v && v !== BASE && v !== BARE ? v : v === '' && isGearSlot(s) ? state.eq[s]?.id : null;
    return h('button', { class: 'dr-slot' + (s === slot ? ' sel' : ''), onclick: () => { if (s !== slot) { slot = s; pick = null; ctx.refresh(); } } },
      id ? h('span', { class: 'ico', html: itemIcon(id) }) : h('span', { class: 'ph' }, v === BARE ? '無' : SEALS[s]),
      h('small', null, LOOK_SLOT_NAMES[s]), v ? h('i', { class: 'dot' }) : null);
  }

  return {
    onEvent() {},
    destroy() { view?.destroy(); view = null; },
    render() {
      const cur = state.dress.sel[slot] || '', list = choices();
      if (pick != null && !list.some((x) => x.v === pick)) pick = null;
      const shown = pick ?? cur, x = list.find((q) => q.v === shown) || list[0], def = x.id ? ITEMS[x.id] : null;
      view ||= newDressView();
      view.show(tryLook(slot, shown), slot);

      const grid = h('div', { class: 'dr-grid' }, list.map((q) => {
        const on = same(q.v, cur), locked = q.id && !q.own;
        const onClick = () => { pick = q.v; ctx.refresh(); };
        const badge = on ? '✔' : null, selected = same(q.v, shown);
        if (q.id) return itemTile({ id: q.id, r: 0 }, { selected, onClick, dim: locked, badge, lock: locked });
        const el = q.inst ? itemTile({ id: q.inst.id, r: q.inst.r || 0 }, { selected, onClick, badge }) : itemTile(null, { selected, onClick, badge, placeholder: q.seal });
        el.classList.add('basic'); el.setAttribute('aria-label', q.name);
        return el;
      }));
      const ownN = list.filter((q) => q.id && q.own).length, allN = list.filter((q) => q.id).length;
      const locked = def && !x.own;
      const info = h('div', { class: 'dr-info' },
        h('div', { class: 'dr-name' }, h('b', { style: def?.type === 'costume' ? { color: itemColor({ id: x.id }) } : null }, x.name),
          h('small', null, locked ? (def.type === 'costume' ? '얻는 곳: ' + def.from : '한 번 착용하면 이 모습을 쓸 수 있습니다') : def ? def.desc : x.sub)),
        h('button', { class: 'btn ' + (locked || same(shown, cur) ? '' : 'gold'), disabled: !!locked || same(shown, cur), onclick: () => net.send({ t: 'dress', slot, id: shown }) },
          same(shown, cur) ? '입고 있음' : locked ? '아직 없음' : '이 모습으로'));
      return h('div', { class: 'dress' },
        h('div', { class: 'dr-left' }, view.el, h('p', { class: 'dv-hint' }, '밀어서 돌려 보기')),
        h('div', { class: 'dr-slots scroll', 'data-scroll': 'drs' }, LOOK_SLOTS.map(slotButton)),
        h('div', { class: 'dr-right' },
          h('div', { class: 'dr-head' }, h('b', null, LOOK_SLOT_NAMES[slot]), h('small', null, `모은 모습 ${ownN} / ${allN}`)),
          h('div', { class: 'dr-scroll scroll', 'data-scroll': 'drg-' + slot }, grid),
          info));
    },
  };
}

// 대장간의 재련(옵션 다시 뽑기)과 분해(기운 조각으로 되돌리기)
import { state, countItem } from '../state.js';
import { net } from '../net.js';
import { ITEMS, RARITY } from '@shared/items.js';
import { EQUIP_SLOTS, EQUIP_SLOT_NAMES } from '@shared/constants.js';
import { OPTIONS, ESSENCE, optionText, optionRange, optionsFor, salvageYield, rerollCost } from '@shared/gear.js';
import { h, since, fmt, itemTile, itemColor, itemLabel, itemDetail, optionLine, coin, confirmDialog } from './dom.js';
import { itemIcon } from './icons.js';

const need = (icon, name, have, want) => h('div', { class: 'ing' + (have >= want ? '' : ' lack') }, h('span', { class: 'ing-ico' }, icon), h('span', null, name), h('b', null, `${fmt(have)} / ${fmt(want)}`));
const ico = (id) => h('i', { class: 'ico', html: itemIcon(id) });

// ------------------------------------------------------------ 재련
export function rerollTab(ctx, npc) {
  let sel = null, line = 0, flash = null, flashAt = 0, busy = false, timer = null;
  return {
    onEvent(msg) { busy = false; flash = msg.text; flashAt = performance.now(); line = msg.i; clearTimeout(timer); timer = setTimeout(() => { flash = null; ctx.refresh(); }, 1600); },
    destroy() { clearTimeout(timer); },
    render() {
      const list = [];
      for (const s of EQUIP_SLOTS) if (state.eq?.[s]?.o?.length) list.push({ where: 'eq', slot: s, it: state.eq[s] });
      (state.inv || []).forEach((it, i) => { if (it?.o?.length) list.push({ where: 'inv', slot: i, it }); });
      if (!list.length) return h('p', { class: 'pn-empty' }, '옵션이 붙은 장비가 없습니다. 고급 등급부터 옵션이 붙습니다.');
      const key = (c) => c.where + ':' + c.slot;
      const c = list.find((x) => key(x) === sel) || list[0];
      sel = key(c);
      const def = ITEMS[c.it.id], cost = rerollCost(c.it), have = countItem(ESSENCE), gold = state.me.gold;
      if (line >= c.it.o.length) line = 0;
      const pool = optionsFor(def.slot).filter((k) => !c.it.o.some((x, i) => i !== line && x[0] === k));
      const ok = have >= cost.essence && gold >= cost.gold;
      return h('div', { class: 'two' },
        h('div', { class: 'row-list scroll', 'data-scroll': 'nr' }, list.map((x) => h('button', { class: 'row' + (x === c ? ' sel' : ''), onclick: () => { sel = key(x); line = 0; flash = null; ctx.refresh(); } },
          itemTile(x.it, { cls: 'mini' }),
          h('span', { class: 'row-txt' }, h('b', { style: { color: itemColor(x.it) } }, itemLabel(x.it)), h('small', null, x.where === 'eq' ? `착용 중 · ${EQUIP_SLOT_NAMES[x.slot]}` : x.it.o.map(optionText).join(', ')))))),
        h('div', { class: 'side' },
          h('div', { class: 'side-main scroll', 'data-scroll': 'nrd' },
            h('b', { class: 'rr-name', style: { color: itemColor(c.it) } }, itemLabel(c.it), h('small', null, ` ${RARITY[c.it.r].name} · ${EQUIP_SLOT_NAMES[def.slot]}`)),
            h('h4', null, '바꿀 옵션', h('small', null, '한 줄만 새로 뽑고 나머지는 그대로입니다')),
            h('div', { class: 'opts pick' }, c.it.o.map((o, i) => h('button', { class: (i === line ? 'on' : '') + (flash && i === line ? ' flash' : ''), style: flash && i === line ? since(flashAt) : null, onclick: () => { line = i; flash = null; ctx.refresh(); } }, optionLine(o, def.tier)))),
            h('p', { class: 'muted small' }, '나올 수 있는 옵션: ' + pool.map((k) => { const [a, b] = optionRange(k, def.tier); return `${OPTIONS[k].name} ${a}~${b}%`; }).join(', '))),
          h('div', { class: 'buybar' },
            h('div', { class: 'ings row2' }, need(ico(ESSENCE), ITEMS[ESSENCE].name, have, cost.essence), need(coin(''), '엽전', gold, cost.gold)),
            h('div', { class: 'buybar-row' }, h('span', { class: 'muted small' }, c.it.q ? `${c.it.q}번 재련함 · 거듭할수록 비싸집니다` : ''),
              h('button', { class: 'btn primary', disabled: !ok || busy, onclick: () => { busy = true; setTimeout(() => { busy = false; }, 1500); net.send({ t: 'reroll', npc: npc.id, where: c.where, slot: c.slot, i: line }); } }, '재련')))));
    },
  };
}

// ------------------------------------------------------------ 분해
export function salvageTab(ctx, npc) {
  const picked = new Set();
  let show = -1;
  return {
    render() {
      const inv = state.inv || [], slots = [];
      inv.forEach((it, i) => { if (it && ITEMS[it.id]?.type === 'equip') slots.push(i); });
      for (const i of [...picked]) if (!slots.includes(i)) picked.delete(i);
      if (!slots.length) return h('p', { class: 'pn-empty' }, '가방에 분해할 장비가 없습니다. 착용 중인 장비는 나오지 않습니다.');
      if (!slots.includes(show)) show = -1;
      const got = new Map();
      for (const i of picked) for (const y of salvageYield(inv[i])) got.set(y.id, (got.get(y.id) || 0) + y.n);
      const all = (max) => () => { picked.clear(); for (const i of slots) if ((inv[i].r || 0) <= max && !inv[i].e) picked.add(i); show = -1; ctx.refresh(); };
      const go = async () => {
        const fine = [...picked].filter((i) => (inv[i].r || 0) >= 2 || inv[i].e >= 4);
        if (fine.length && !await confirmDialog({ title: '분해', text: `희귀 등급 이상이거나 많이 강화한 장비가 ${fine.length}점 들어 있습니다. 분해하면 되돌릴 수 없습니다.`, ok: '분해', danger: true })) return;
        net.send({ t: 'salvage', npc: npc.id, slots: [...picked] });
        picked.clear();
        ctx.refresh();
      };
      return h('div', { class: 'two' },
        h('div', { class: 'scroll sell-left', 'data-scroll': 'nv' },
          h('div', { class: 'bag-grid sellgrid' }, slots.map((i) => itemTile(inv[i], { selected: picked.has(i), badge: picked.has(i) ? '✔' : null, onClick: () => { if (picked.has(i)) picked.delete(i); else picked.add(i); show = i; ctx.refresh(); } }))),
          h('div', { class: 'sv-pick' }, h('button', { class: 'btn small', onclick: all(0) }, '일반 모두'), h('button', { class: 'btn small', onclick: all(1) }, '고급까지 모두'), picked.size ? h('button', { class: 'btn small', onclick: () => { picked.clear(); ctx.refresh(); } }, '고르기 취소') : null)),
        h('div', { class: 'side' },
          h('div', { class: 'side-main scroll', 'data-scroll': 'nvd' },
            show >= 0 ? itemDetail(inv[show], { me: state.me, compare: state.eq[ITEMS[inv[show].id].slot], noValue: true }) : h('p', { class: 'muted' }, '분해할 장비를 고르세요. 등급이 높을수록 기운 조각이 많이 나옵니다. 기운 조각은 재련에 씁니다.')),
          h('div', { class: 'buybar' },
            h('div', { class: 'dl-rw sv-got' }, picked.size ? [...got].map(([id, n]) => h('span', { class: 'dl-it' }, h('i', { html: itemIcon(id) }), `${ITEMS[id].name} ×${n}`)) : h('small', { class: 'muted' }, `가진 기운 조각 ${fmt(countItem(ESSENCE))}`)),
            h('div', { class: 'buybar-row' }, h('span', { class: 'muted small' }, picked.size ? `${picked.size}점 골랐습니다` : ''), h('button', { class: 'btn primary', disabled: !picked.size, onclick: go }, '분해')))));
    },
  };
}

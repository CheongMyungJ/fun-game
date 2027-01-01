// 대장간의 재련(옵션 다시 뽑기), 분해(기운 조각으로 되돌리기), 강화 물려주기, 별 깨우기
import { swapRow } from '../power.js';
import { state, countItem } from '../state.js';
import { net } from '../net.js';
import { ITEMS, RARITY } from '@shared/items.js';
import { EQUIP_SLOTS, EQUIP_SLOT_NAMES } from '@shared/constants.js';
import { OPTIONS, ESSENCE, optionText, optionRange, optionsFor, salvageYield, rerollCost, uniquesFor, UNIQUES, STAR_WAKE, canStarWake } from '@shared/gear.js';
import { equipStats, passInfo, passLevel } from '@shared/formulas.js';
import { FORGE } from '@shared/forging.js';
import { h, since, fmt, itemTile, itemColor, itemLabel, itemDetail, optionLine, coin, confirmDialog } from './dom.js';
import { itemIcon } from './icons.js';

const need = (icon, name, have, want) => h('div', { class: 'ing' + (have >= want ? '' : ' lack') }, h('span', { class: 'ing-ico' }, icon), h('span', null, name), h('b', null, name === '엽전' ? fmt(want) : `${fmt(have)} / ${fmt(want)}`));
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
      inv.forEach((it, i) => { if (it && ITEMS[it.id]?.type === 'equip' && !ITEMS[it.id].relic) slots.push(i); });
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
            show >= 0 ? itemDetail(inv[show], { swap: swapRow(inv[show]), me: state.me, compare: state.eq[ITEMS[inv[show].id].slot], noValue: true }) : h('p', { class: 'muted' }, '분해할 장비를 고르세요. 등급이 높을수록 기운 조각이 많이 나옵니다. 기운 조각은 재련에 씁니다.')),
          h('div', { class: 'buybar' },
            h('div', { class: 'dl-rw sv-got' }, picked.size ? [...got].map(([id, n]) => h('span', { class: 'dl-it' }, h('i', { html: itemIcon(id) }), `${ITEMS[id].name} ×${n}`)) : h('small', { class: 'muted' }, `가진 기운 조각 ${fmt(countItem(ESSENCE))}`)),
            h('div', { class: 'buybar-row' }, h('span', { class: 'muted small' }, picked.size ? `${picked.size}점 골랐습니다` : ''), h('button', { class: 'btn primary', disabled: !picked.size, onclick: go }, '분해')))));
    },
  };
}

// ------------------------------------------------------------ 강화 물려주기
const wornAndBag = (ok) => [...EQUIP_SLOTS.filter((s) => state.eq?.[s] && ok(state.eq[s])).map((s) => ({ where: 'eq', slot: s, it: state.eq[s] })), ...(state.inv || []).map((it, i) => ({ where: 'inv', slot: i, it })).filter((c) => c.it && ITEMS[c.it.id]?.type === 'equip' && ok(c.it))];
const keyOf = (c) => c.where + ':' + c.slot, whereText = (c) => (c.where === 'eq' ? `착용 중 · ${EQUIP_SLOT_NAMES[c.slot]}` : `가방 · ${EQUIP_SLOT_NAMES[ITEMS[c.it.id].slot]}`);
export function passTab(ctx, npc) {
  let from = null, to = null, flash = null, timer = null, busy = false;
  const pickRow = (c, on, tail, pick) => h('button', { class: 'row' + (on ? ' sel' : ''), onclick: () => { pick(c); flash = null; ctx.refresh(); } }, itemTile(c.it, { cls: 'mini' }),
    h('span', { class: 'row-txt' }, h('b', { style: { color: itemColor(c.it) } }, itemLabel(c.it)), h('small', null, whereText(c))), tail);
  return {
    onEvent(msg) { busy = false; flash = { e: msg.e, at: performance.now() }; from = null; clearTimeout(timer); timer = setTimeout(() => { flash = null; ctx.refresh(); }, 1900); },
    destroy() { clearTimeout(timer); },
    render() {
      const olds = wornAndBag((it) => passLevel(it.e || 0) > 0).sort((a, b) => b.it.e - a.it.e);
      if (!olds.length && !flash) return h('p', { class: 'pn-empty' }, '물려줄 강화가 없습니다. +2 넘게 강화한 장비의 강화를 같은 부위의 새 장비로 옮길 수 있습니다.');
      const a = olds.find((c) => keyOf(c) === from) || olds.find((c) => wornAndBag((it) => passInfo(c.it, it)).length) || olds[0]; from = a ? keyOf(a) : null;
      const news = a ? wornAndBag((it) => !!passInfo(a.it, it)).sort((x, y) => ITEMS[y.it.id].tier - ITEMS[x.it.id].tier || (y.it.r || 0) - (x.it.r || 0)) : [];
      const b = news.find((c) => keyOf(c) === to) || news[0]; to = b ? keyOf(b) : null;
      const info = b && passInfo(a.it, b.it), now = b && equipStats(b.it), next = b && equipStats({ ...b.it, e: info.e }), worn = b && equipStats(a.it);
      const have = info ? countItem(info.stone) : 0, ok = info && have >= info.n && state.me.gold >= info.gold;
      const go = async () => {
        if (!await confirmDialog({ title: '강화 물려주기', text: `「${itemLabel(a.it)}」의 강화가 사라지고 「${itemLabel(b.it)}」의 강화가 +${info.e}이 됩니다. ${info.lost}단계는 옮기는 동안 흩어집니다. 되돌릴 수 없습니다.`, ok: '물려주기' })) return;
        busy = true; setTimeout(() => { busy = false; }, 1500); net.send({ t: 'pass', npc: npc.id, from: [a.where, a.slot], to: [b.where, b.slot] });
      };
      const col = (title, list, empty) => h('div', { class: 'ps-col' }, h('h4', null, title), h('div', { class: 'row-list scroll', 'data-scroll': 'ps' + title }, list.length ? list : h('p', { class: 'muted small ps-none' }, empty)));
      return h('div', { class: 'ps' },
        col('물려줄 장비', olds.map((c) => pickRow(c, c === a, null, (x) => { from = keyOf(x); to = null; })), ''),
        col('물려받을 장비', news.map((c) => pickRow(c, c === b, h('em', { class: 'ps-e' }, '+' + passInfo(a.it, c.it).e), (x) => { to = keyOf(x); })), a ? `${EQUIP_SLOT_NAMES[ITEMS[a.it.id].slot]} 자리에 차는 다른 장비가 가방에 있어야 합니다.` : ''),
        h('div', { class: 'side ps-side' },
          h('div', { class: 'side-main scroll', 'data-scroll': 'psd' },
            info ? [h('div', { class: 'ps-go' }, itemTile(a.it, { cls: 'big' }), h('i', null, '➜'), itemTile({ ...b.it, e: info.e }, { cls: 'big' })),
              h('div', { class: 'id-stats' }, [['공격력', 'atk'], ['방어력', 'def'], ['체력', 'hp']].filter(([, k]) => next[k]).map(([n, k]) => h('div', null, h('span', null, n), h('b', null, `${now[k]} → ${next[k]}`), h('i', { class: next[k] >= worn[k] ? 'up' : 'down' }, `옛 장비 ${worn[k]}`)))),
              h('p', { class: 'muted small' }, `+${a.it.e}에서 ${info.lost}단계가 흩어져 +${info.e}이 됩니다. 옛 장비는 강화가 사라진 채 남습니다.`, ITEMS[b.it.id].tier >= FORGE.tier ? ' 별빛 장비는 별쇠로 +15까지 더 올릴 수 있습니다.' : '')]
              : h('p', { class: 'muted' }, flash ? '강화를 물려받았습니다.' : '새 장비를 얻으면 옛 장비의 강화를 옮길 수 있습니다. 열에 셋은 흩어지지만, 처음부터 다시 두드리지 않아도 됩니다.')),
          info ? h('div', { class: 'buybar' }, h('div', { class: 'ings row2' }, need(ico(info.stone), ITEMS[info.stone].name, have, info.n), need(coin(''), '엽전', state.me.gold, info.gold)),
            h('div', { class: 'buybar-row' }, h('span', { class: 'muted small' }, ''), h('button', { class: 'btn primary', disabled: !ok || busy, onclick: go }, '물려주기'))) : null,
          flash ? h('div', { class: 'enh-flash ok', style: since(flash.at) }, h('b', null, `+${flash.e}`), h('span', null, '강화를 물려받았습니다')) : null));
    },
  };
}

// ------------------------------------------------------------ 별 깨우기
export const starOpen = () => state.me.lv > 40 && wornAndBag((it) => ITEMS[it.id].tier === FORGE.tier).length > 0;
export function starTab(ctx, npc) {
  let sel = null, power = null;
  return {
    onEvent(msg) { power = null; ctx.notice(`전설로 깨어났습니다: ${itemLabel(msg.it)}`, 'good'); },
    render() {
      const list = wornAndBag(canStarWake), c = list.find((x) => keyOf(x) === sel) || list[0], W = STAR_WAKE;
      if (!c) return h('p', { class: 'pn-empty' }, '깨울 장비가 없습니다. 영웅 등급의 별빛 장비를 별쇠로 전설까지 깨울 수 있습니다.');
      sel = keyOf(c); const pows = uniquesFor(ITEMS[c.it.id].slot); if (!pows.includes(power)) power = null;
      const st = countItem('star_iron'), es = countItem(ESSENCE), gold = state.me.gold, ok = power && st >= W.star && es >= W.essence && gold >= W.gold;
      return h('div', { class: 'two' },
        h('div', { class: 'row-list scroll', 'data-scroll': 'nst' }, list.map((x) => h('button', { class: 'row' + (x === c ? ' sel' : ''), onclick: () => { sel = keyOf(x); power = null; ctx.refresh(); } }, itemTile(x.it, { cls: 'mini' }), h('span', { class: 'row-txt' }, h('b', { style: { color: itemColor(x.it) } }, itemLabel(x.it)), h('small', null, whereText(x)))))),
        h('div', { class: 'side' },
          h('div', { class: 'side-main scroll', 'data-scroll': 'nstd' },
            h('b', { class: 'rr-name', style: { color: itemColor(c.it) } }, itemLabel(c.it), h('small', null, ' 전설로 깨우면 옵션이 한 줄 늘고, 고른 능력이 깃듭니다')),
            h('div', { class: 'dg-pows' }, pows.map((u) => h('button', { class: power === u ? 'on' : '', onclick: () => { power = u; ctx.refresh(); } }, h('b', null, UNIQUES[u].pre), h('span', null, UNIQUES[u].desc))))),
          h('div', { class: 'buybar' }, h('div', { class: 'ings row2' }, need(ico('star_iron'), '별쇠', st, W.star), need(ico(ESSENCE), ITEMS[ESSENCE].name, es, W.essence), need(coin(''), '엽전', gold, W.gold)),
            h('div', { class: 'buybar-row' }, h('span', { class: 'muted small' }, ''), h('button', { class: 'btn gold', disabled: !ok, onclick: () => net.send({ t: 'starWake', npc: npc.id, where: c.where, slot: c.slot, u: power }) }, power ? '전설로 깨우기' : '능력을 고르세요')))));
    },
  };
}

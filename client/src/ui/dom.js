// 메뉴 UI 공용 DOM 도우미와 작은 위젯들
import { wakeOf } from '@shared/forging.js';
import { ITEMS, RARITY } from '@shared/items.js';
import { equipStats, sellValue } from '@shared/formulas.js';
import { EQUIP_SLOT_NAMES } from '@shared/constants.js';
import { CLASSES } from '@shared/classes.js';
import { state } from '../state.js';
import { UNIQUES, gearName, optionText, optionQuality } from '@shared/gear.js';
import { LOOK_SLOT_NAMES } from '@shared/looks.js';
import { itemIcon, uiIcon } from './icons.js';
import { mark } from './marks.js';

// 다시 그려도 처음부터 되풀이되지 않는 효과: 시작한 지 지난 만큼 건너뛴 자리에서 이어진다
export const since = (at) => ({ 'animation-delay': `${Math.round(at - performance.now())}ms` });

export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const k in attrs) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style' && typeof v === 'object') { for (const s in v) el.style.setProperty(s, v[s]); }
      else if (k === 'html') el.innerHTML = v;
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'disabled') el.disabled = !!v;
      else el.setAttribute(k, v === true ? '' : v);
    }
  }
  add(el, kids);
  return el;
}
function add(el, kids) {
  for (const k of kids) {
    if (k == null || k === false) continue;
    if (Array.isArray(k)) add(el, k);
    else el.appendChild(typeof k === 'object' ? k : document.createTextNode(String(k)));
  }
}

export const fmt = (n) => Math.round(n).toLocaleString('ko-KR');
// 큰 수는 만과 억으로 줄여 적는다
export const fmtBig = (n) => (n >= 1e8 ? `${+(n / 1e8).toFixed(n >= 1e9 ? 1 : 2)}억` : n >= 1e5 ? `${+(n / 1e4).toFixed(n >= 1e6 ? 0 : 1)}만` : fmt(n));
export const pct = (v) => (Math.round(v * 1000) / 10).toString().replace(/\.0$/, '') + '%';

export function fmtTime(sec) {
  sec = Math.max(0, Math.round(sec));
  if (sec >= 60) return `${Math.floor(sec / 60)}분 ${String(sec % 60).padStart(2, '0')}초`;
  return `${sec}초`;
}

// ------------------------------------------------------------ 아이템 표시
export const TYPE_NAMES = { equip: '장비', consum: '소모품', mat: '재료', fish: '물고기', trade: '무역품', stone: '강화석', costume: '꾸미기' };

export function rarityOf(inst) {
  const def = ITEMS[inst.id];
  return def?.type === 'equip' ? RARITY[inst.r || 0] : def?.type === 'costume' ? RARITY[def.r] : null;
}
export function itemColor(inst) {
  const r = rarityOf(inst);
  return r ? r.color : 'var(--paper)';
}
export function itemLabel(inst) {
  const def = ITEMS[inst.id];
  if (!def) return '알 수 없는 물건';
  return gearName(inst) + (inst.e ? ` +${inst.e}` : '');
}
// 무작위 옵션 한 줄. 점의 색은 그 옵션이 나올 수 있는 범위에서 얼마나 좋은지를 나타낸다
export function optionLine(o, tier) {
  const q = optionQuality(o, tier);
  return h('span', { class: 'opt ' + (q >= 0.85 ? 'q3' : q >= 0.55 ? 'q2' : q >= 0.25 ? 'q1' : 'q0') }, h('i'), optionText(o));
}

// 아이템 타일. inst: { id, n?, r?, e? } 또는 null(빈 칸)
export function itemTile(inst, opts = {}) {
  const def = inst && ITEMS[inst.id];
  const r = !def ? -1 : def.type === 'equip' ? inst.r || 0 : def.type === 'costume' ? def.r : -1;
  const el = h(opts.onClick ? 'button' : 'div', {
    class: 'itile' + (def ? '' : ' empty') + (def?.type === 'costume' ? ' cos' : '') + (r >= 0 ? ` r${r}` : '') + (opts.selected ? ' sel' : '') + (opts.dim ? ' dim' : '') + (opts.cls ? ' ' + opts.cls : ''),
    style: r >= 0 ? { '--rc': RARITY[r].color } : null,
    onclick: opts.onClick || null,
  });
  if (!def) {
    if (opts.mark) el.appendChild(h('span', { class: 'ph', html: mark(opts.mark) }));
    else if (opts.placeholder) el.appendChild(h('span', { class: 'ph' }, opts.placeholder));
    if (opts.badge) el.appendChild(h('span', { class: 'bdg' }, opts.badge));
    return el;
  }
  el.appendChild(h('span', { class: 'ico', html: itemIcon(inst.id) }));
  const n = opts.count != null ? opts.count : inst.n;
  if (n != null && (n > 1 || opts.count != null)) el.appendChild(h('span', { class: 'cnt' }, n));
  if (inst.e) { const w = wakeOf(inst.e); el.appendChild(h('span', { class: 'enh' + (w ? ' wk' : inst.e >= 7 ? ' hi' : ''), style: w ? { '--w': w.c } : null }, '+' + inst.e)); }
  if (opts.up) el.appendChild(h('span', { class: 'pup', title: '전투력이 오릅니다' }, '▲'));
  if (opts.lock) el.appendChild(h('span', { class: 'lck', html: uiIcon('lock') }));
  if (opts.badge) el.appendChild(h('span', { class: 'bdg' }, opts.badge));
  return el;
}

// 엽전(돈) 표시
export function coin(amount, cls) {
  return h('span', { class: 'coin' + (cls ? ' ' + cls : '') }, h('i'), typeof amount === 'number' ? fmt(amount) : amount);
}

export function bar(ratio, cls, label) {
  const v = Math.max(0, Math.min(1, ratio || 0));
  return h('div', { class: 'bar ' + (cls || '') }, h('i', { style: { width: (v * 100).toFixed(1) + '%' } }), label != null ? h('span', null, label) : null);
}

// 탭 줄. items: [[key, label, badge?]]
export function tabs(items, active, onPick, cls) {
  return h('div', { class: 'tabs ' + (cls || '') }, items.map(([key, label, badge]) =>
    h('button', { class: 'tab' + (key === active ? ' on' : ''), onclick: () => onPick(key) }, label, badge ? h('em', null, badge) : null)));
}

// 수량 조절. onChange(n)
export function qtyStepper(value, min, max, onChange) {
  max = Math.max(min, max);
  const out = h('b', null, value);
  const set = (v) => { value = Math.max(min, Math.min(max, v)); out.textContent = value; onChange(value); };
  return h('div', { class: 'qty' },
    h('button', { onclick: () => set(value - 10), class: 'q10' }, '−10'),
    h('button', { onclick: () => set(value - 1) }, '−'),
    out,
    h('button', { onclick: () => set(value + 1) }, '+'),
    h('button', { onclick: () => set(value + 10), class: 'q10' }, '+10'),
    h('button', { onclick: () => set(max), class: 'qmax' }, '최대'));
}

// 짧게 묻는 창
export const askBox = (text, o = {}) => confirmDialog({ title: o.title || '잠깐만요', text, ...o });
// 확인 창. opts: { title, text, ok, cancel, danger, qty: { max, label } }  → Promise<false | true | 수량>
export function confirmDialog(opts) {
  return new Promise((resolve) => {
    let n = opts.qty ? opts.qty.value || opts.qty.max : 1;
    const done = (v) => { wrap.remove(); resolve(v); };
    const wrap = h('div', { class: 'dlg-wrap', onclick: (e) => { if (e.target === wrap) done(false); } },
      h('div', { class: 'dlg' },
        h('h3', null, opts.title || '확인'),
        opts.text ? h('p', null, opts.text) : null,
        opts.qty && opts.qty.max > 1 ? h('div', { class: 'dlg-qty' }, h('span', null, opts.qty.label || '수량'), qtyStepper(n, 1, opts.qty.max, (v) => { n = v; })) : null,
        h('div', { class: 'dlg-btns' },
          h('button', { class: 'btn', onclick: () => done(false) }, opts.cancel || '취소'),
          h('button', { class: 'btn ' + (opts.danger ? 'danger' : 'primary'), onclick: () => done(opts.qty ? n : true) }, opts.ok || '확인'))));
    const host = document.getElementById('panels');
    (host && !host.classList.contains('hidden') ? host : document.body).appendChild(wrap);
  });
}

// ------------------------------------------------------------ 아이템 상세
// inst: 아이템, opts: { compare: 비교할 착용 장비, me: 내 캐릭터(착용 가능 여부), swap: 바꾸면 달라질 전투력(power.js 의 swapRow), actions: [버튼...], extra: 노드 }
export function itemDetail(inst, opts = {}) {
  const def = inst && ITEMS[inst.id];
  if (!def) return h('div', { class: 'idetail none' }, h('i', { html: uiIcon('bag') }), h('p', null, opts.emptyText || '물건을 누르면 자세한 내용이 보입니다.'));
  const rar = rarityOf(inst);
  const box = h('div', { class: 'idetail' });
  box.appendChild(h('div', { class: 'id-top' },
    itemTile(inst, { cls: 'big' }),
    h('div', { class: 'id-name' },
      h('b', { style: { color: itemColor(inst) } }, itemLabel(inst)),
      h('small', null, def.type === 'equip'
        ? `${rar.name} · ${EQUIP_SLOT_NAMES[def.slot]}`
        : def.type === 'costume' ? `꾸미기 · ${LOOK_SLOT_NAMES[def.slot]}`
        : TYPE_NAMES[def.type] || '물건', inst.n > 1 ? ` · ${inst.n}개` : ''))));

  if (def.type === 'equip') {
    const s = equipStats(inst);
    const c = opts.compare ? equipStats(opts.compare) : null;
    const rows = [['공격력', s.atk, c?.atk], ['방어력', s.def, c?.def], ['체력', s.hp, c?.hp], ['치명타', s.crit, c?.crit, true]];
    const st = h('div', { class: 'id-stats' });
    for (const [label, v, cv, isPct] of rows) {
      if (!v && !cv) continue;
      const d = cv != null ? v - cv : null;
      st.appendChild(h('div', null,
        h('span', null, label),
        h('b', null, '+' + (isPct ? pct(v) : v)),
        d != null && Math.abs(d) > 1e-9 ? h('i', { class: d > 0 ? 'up' : 'down' }, (d > 0 ? '▲' : '▼') + (isPct ? pct(Math.abs(d)) : Math.abs(d))) : null));
    }
    if (opts.swap) box.appendChild(opts.swap);
    box.appendChild(st);
    if (inst.o?.length) box.appendChild(h('div', { class: 'opts' }, inst.o.map((o) => optionLine(o, def.tier))));
    const uq = UNIQUES[def.relic ? 'r_' + def.relic : inst.u]; if (uq) box.appendChild(h('div', { class: 'uniq' }, h('b', null, def.relic ? uq.name : '고유 능력'), h('p', null, uq.desc)));
    if (opts.fresh) box.appendChild(h('p', { class: 'muted small' }, opts.fresh));
    const req = [];
    if (def.lv > 1) req.push(['필요 레벨 ' + def.lv, opts.me && opts.me.lv < def.lv]);
    if (def.cls) req.push([CLASSES[def.cls].name + ' 전용', opts.me && opts.me.classId !== def.cls]);
    if (req.length) box.appendChild(h('div', { class: 'id-req' }, req.map(([t, bad]) => h('span', { class: bad ? 'bad' : '' }, t))));
  } else if (def.type === 'costume') {
    box.appendChild(h('div', { class: 'id-cos' }, h('b', null, '겉모습만 바뀝니다'), h('span', null, '한 번 입으면 옷장에 남아 언제든 다시 고를 수 있습니다.')));
    if (def.cls) box.appendChild(h('div', { class: 'id-req' }, h('span', { class: opts.me && opts.me.classId !== def.cls ? 'bad' : '' }, CLASSES[def.cls].name + ' 전용')));
  } else if (def.lv > 1) {
    box.appendChild(h('div', { class: 'id-req' }, h('span', { class: opts.me && opts.me.lv < def.lv ? 'bad' : '' }, '필요 레벨 ' + def.lv)));
  }
  box.appendChild(h('p', { class: 'id-desc' }, def.desc || ''));
  if (opts.extra) box.appendChild(opts.extra);
  if (!opts.noValue && !def.relic) box.appendChild(h('div', { class: 'id-val' }, h('span', null, '상점에 팔 때'), coin(sellValue(inst))));
  if (opts.actions?.length) box.appendChild(h('div', { class: 'id-acts' }, opts.actions));
  return box;
}

// 상세 칸 틀: 내용은 스크롤되고 아래 버튼 줄은 항상 보인다
export function detailBox(key, detailEl, actions) {
  return h('div', { class: 'dbox' },
    h('div', { class: 'dbox-main scroll', 'data-scroll': key }, detailEl),
    actions && actions.length ? h('div', { class: 'id-acts' }, actions) : null);
}

// 착용 불가 사유(없으면 null)
export function equipBlock(inst, me) {
  const def = ITEMS[inst.id];
  if (!def || (def.type !== 'equip' && def.type !== 'costume')) return '착용할 수 없는 물건입니다.';
  if (def.cls && def.cls !== me.classId) return `${CLASSES[def.cls].name}만 쓸 수 있습니다.`;
  if (def.type === 'costume' && state.dress.own.includes(inst.id)) return '이미 옷장에 있는 옷입니다.';
  if ((def.lv || 1) > me.lv) return `레벨 ${def.lv}부터 착용할 수 있습니다.`;
  return null;
}

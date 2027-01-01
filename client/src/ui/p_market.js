// 장터: 사기, 팔기, 내 물건, 우편함
import { swapRow } from '../power.js';
import { state, serverNow } from '../state.js';
import { net } from '../net.js';
import { ITEMS } from '@shared/items.js';
import { BAZAAR, BAZAAR_CATS, BAZAAR_SORTS, bazaarCat, bazaarFee } from '@shared/bazaar.js';
import { sellValue } from '@shared/formulas.js';
import { inTown } from '@shared/world.js';
import { h, fmt, coin, tabs, itemTile, itemDetail, itemColor, itemLabel, qtyStepper, detailBox } from './dom.js';
import { uiIcon } from './icons.js';
import { ago, textInput } from './p_friends.js';

const left = (until) => { const m = (until - serverNow()) / 60000; return m <= 0 ? '곧 돌아옴' : m < 60 ? `${Math.ceil(m)}분 남음` : `${Math.floor(m / 60)}시간 남음`; };

export function marketPanel(ctx, first) {
  let tab = first || 'buy';
  // 사기
  const f = { cat: '', sort: 'low', q: '' };
  let list = null, more = 0, page = 0, sel = 0, qty = 1, busy = false;
  // 팔기
  let slot = -1, sellId = '', n = 1, low = {};
  let mine = null;
  const ask = (p = 0) => { page = p; net.send({ t: 'mkList', ...f, page: p }); };
  const again = () => { list = null; sel = 0; ask(); ctx.refresh(); };
  const search = () => { f.q = q.value.trim(); again(); };
  const q = textInput({ maxlength: 20, placeholder: '물건 이름', enterkeyhint: 'search' }, search);
  const price = textInput({ inputmode: 'numeric', maxlength: 8, class: 'txt mk-price', 'aria-label': '한 개 값' }, () => {});
  ask(); net.send({ t: 'mkMine' });

  // ---------------------------------------------------------- 사기
  function renderBuy() {
    const cats = h('div', { class: 'mk-cats' }, [{ id: '', name: '전체' }, ...BAZAAR_CATS].map((c) => h('button', { class: 'chip' + (f.cat === c.id ? ' on' : ''), onclick: () => { f.cat = c.id; again(); } }, c.name)));
    const sort = BAZAAR_SORTS.findIndex((s) => s.id === f.sort);
    const bar = h('div', { class: 'fr-add' }, q, h('button', { class: 'btn small', onclick: search }, '찾기'),
      h('button', { class: 'btn small mk-sort', onclick: () => { f.sort = BAZAAR_SORTS[(sort + 1) % BAZAAR_SORTS.length].id; again(); } }, BAZAAR_SORTS[sort].name));
    const cur = list?.find((r) => r.id === sel) || list?.[0];
    const rows = !list ? h('p', { class: 'fr-none' }, '장터를 둘러보는 중…') : !list.length ? h('p', { class: 'fr-none' }, f.q || f.cat ? '찾는 물건이 없습니다.' : '아직 나온 물건이 없습니다. 먼저 팔아 보세요!')
      : [list.map((r) => h('button', { class: 'row' + (r === cur ? ' sel' : ''), onclick: () => { sel = r.id; qty = 1; ctx.refresh(); } }, itemTile(r.it, { cls: 'mini' }),
        h('span', { class: 'row-txt' }, h('b', { style: { color: itemColor(r.it) } }, itemLabel(r.it)), h('small', null, `${r.my ? '내가 올린 물건' : r.by} · ${left(r.until)}`)),
        h('span', { class: 'mk-unit' }, coin(r.price, state.me.gold < r.price ? 'bad' : ''), r.it.n > 1 ? h('small', null, '한 개 값') : null))),
      more ? h('button', { class: 'btn small mk-more', onclick: () => ask(page + 1) }, '더 보기') : null];
    return h('div', { class: 'two mk' }, h('div', { class: 'mk-left' }, bar, cats, h('div', { class: 'row-list scroll', 'data-scroll': 'mkb' }, rows)), cur ? renderPick(cur) : detailBox('mkd', itemDetail(null, { emptyText: '물건을 누르면 자세한 내용이 보입니다.' })));
  }
  function renderPick(r) {
    const me = state.me, def = ITEMS[r.it.id], at = ctx.game?.getPlayerPos?.() || me, town = !state.run && !state.room && !!inTown(at.x, at.z);
    const max = Math.max(1, Math.min(r.it.n || 1, Math.floor(me.gold / r.price)));
    qty = Math.min(qty, max);
    const total = h('b', null), btn = h('button', { class: 'btn gold', onclick: () => { busy = true; net.send({ t: 'mkBuy', id: r.id, n: qty, price: r.price }); ctx.refresh(); } }, '사기');
    const sync = () => { const cost = r.price * qty; total.replaceChildren(coin(cost, me.gold < cost ? 'bad' : '')); btn.disabled = busy || !town || !!r.my || me.gold < cost; };
    sync();
    return detailBox('mkd', itemDetail(r.it, { swap: swapRow(r.it), compare: def.type === 'equip' ? state.eq[def.slot] : null, me, noValue: true }), [h('div', { class: 'buybar' },
      r.my ? h('p', { class: 'muted small' }, '내가 올린 물건입니다.') : !town ? h('p', { class: 'id-warn' }, '물건은 마을 안에서만 살 수 있습니다.') : null,
      r.it.n > 1 && !r.my ? qtyStepper(qty, 1, max, (v) => { qty = v; sync(); }) : null,
      h('div', { class: 'buybar-row' }, h('span', { class: 'muted' }, '가진 엽전 ', coin(me.gold)), h('i', { class: 'mk-sum' }, '모두'), total, btn))]);
  }

  // ---------------------------------------------------------- 팔기
  const num = () => { const v = Number(price.value.replace(/[^0-9]/g, '')); return v >= 1 && v <= BAZAAR.priceMax ? v : 0; };
  function choose(i) {
    const it = state.inv[i];
    slot = i; sellId = it.id; n = it.n || 1;
    price.value = '';
    const key = it.id + ':' + (it.r || 0);
    if (low[key] === undefined) net.send({ t: 'mkLow', item: it.id, r: it.r || 0 }); else suggest(it);
  }
  // 값을 적어 두지 않았으면 어림값을 넣어 준다: 지금 나와 있는 가장 싼 값, 없으면 상점에 팔 때의 세 배
  function suggest(it) { if (!price.value && document.activeElement !== price) price.value = String(low[it.id + ':' + (it.r || 0)] || Math.max(1, sellValue(it) * 3)); }
  function renderSell() {
    const inv = state.inv, slots = inv.map((it, i) => (it && bazaarCat(it.id) ? i : -1)).filter((i) => i >= 0);
    if (!slots.length) return h('p', { class: 'pn-empty' }, '장터에 올릴 물건이 없습니다.');
    if (!slots.includes(slot) || inv[slot].id !== sellId) choose(slots[0]);
    const it = inv[slot], max = it.n || 1, at = low[it.id + ':' + (it.r || 0)], full = mine && mine.length >= BAZAAR.slots;
    n = Math.max(1, Math.min(n, max));
    const note = h('p', { class: 'small' }), btn = h('button', { class: 'btn gold', onclick: () => { net.send({ t: 'mkSell', slot, item: it.id, n, price: num() }); price.blur(); } }, '올리기');
    const sync = () => {
      const v = num(), total = v * n, cheap = v && v <= sellValue(it);
      note.className = 'small ' + (cheap ? 'bad' : 'muted');
      note.textContent = !v ? `한 개 값을 적어 주세요. (${fmt(BAZAAR.priceMax)}냥까지)` : cheap ? `상점에 파는 값(${fmt(sellValue(it))}냥)보다 비싸지 않습니다.` : `모두 팔리면 ${fmt(total - bazaarFee(total))}냥을 우편으로 받습니다. (수수료 ${BAZAAR.fee * 100}%)`;
      btn.disabled = !v || full;
    };
    price.oninput = sync;
    const step = (k) => () => { const v = num() || 1; price.value = String(Math.max(1, Math.min(BAZAAR.priceMax, k > 0 ? Math.max(v + 1, Math.round(v * 1.1)) : Math.min(v - 1, Math.round(v * 0.9))))); sync(); };
    sync();
    return h('div', { class: 'two' },
      h('div', { class: 'scroll sell-left', 'data-scroll': 'mks' }, h('div', { class: 'bag-grid sellgrid' }, slots.map((i) => itemTile(inv[i], { selected: i === slot, onClick: () => { choose(i); ctx.refresh(); } }))),
        h('p', { class: 'muted small' }, `한 사람이 ${BAZAAR.slots}가지까지, ${BAZAAR.hours}시간 동안 올려 둘 수 있습니다. 팔리지 않으면 우편함으로 돌아옵니다. 무역품은 객주에게 파세요.`)),
      detailBox('mksd', itemDetail(it, { me: state.me, extra: h('p', { class: 'mk-low' }, at === undefined ? '' : at ? ['지금 장터에서 가장 싼 값 ', coin(at)] : '지금 장터에 같은 물건이 없습니다.') }), [h('div', { class: 'buybar' },
        full ? h('p', { class: 'id-warn' }, `${BAZAAR.slots}가지를 모두 올렸습니다. 거두거나 팔리면 더 올릴 수 있습니다.`) : null,
        max > 1 ? qtyStepper(n, 1, max, (v) => { n = v; sync(); }) : null,
        h('div', { class: 'mk-set' }, h('span', { class: 'muted' }, '한 개 값'), h('button', { class: 'btn small', onclick: step(-1) }, '−'), price, h('button', { class: 'btn small', onclick: step(1) }, '+'), btn), note)]));
  }

  // ---------------------------------------------------------- 내 물건
  function renderMine() {
    if (!mine) return h('p', { class: 'pn-empty' }, '불러오는 중…');
    if (!mine.length) return h('div', { class: 'pp-none' }, h('span', { class: 'pp-big', html: uiIcon('shop') }), h('b', null, '올려 둔 물건이 없습니다'), h('p', null, '올려 두면 접속해 있지 않아도 팔립니다. 판 값은 우편함으로 옵니다.'));
    return h('div', { class: 'pp scroll', 'data-scroll': 'mkm' }, mine.map((r) => h('div', { class: 'pp-row' }, itemTile(r.it, { cls: 'mini' }),
      h('div', { class: 'pp-txt' }, h('b', { style: { color: itemColor(r.it) } }, itemLabel(r.it)), h('small', null, left(r.until))),
      h('span', { class: 'mk-unit' }, coin(r.price), r.it.n > 1 ? h('small', null, `한 개 값 · ${r.it.n}개`) : null),
      h('button', { class: 'btn small', onclick: () => net.send({ t: 'mkCancel', id: r.id }) }, '거두기'))));
  }

  // ---------------------------------------------------------- 우편함
  function renderMail() {
    const l = state.mail.list;
    if (!l.length) return h('div', { class: 'pp-none' }, h('span', { class: 'pp-big', html: uiIcon('bell') }), h('b', null, '우편함이 비어 있습니다'), h('p', null, '장터에서 판 값과 산 물건, 팔리지 않고 돌아온 물건이 여기로 옵니다.'));
    return h('div', { class: 'mk-mail' }, h('div', { class: 'pp scroll', 'data-scroll': 'mkp' }, l.map((m) => h('div', { class: 'pp-row' },
      m.items[0] ? itemTile(m.items[0], { cls: 'mini' }) : h('span', { class: 'mk-gold' }, coin('')),
      h('div', { class: 'pp-txt' }, h('b', null, m.title), h('small', null, ago(m.at))), m.gold ? coin(m.gold) : null,
      h('button', { class: 'btn small', onclick: () => net.send({ t: 'mailTake', id: m.id }) }, '받기')))),
    h('div', { class: 'pp-foot' }, h('p', { class: 'muted small' }, '가방에 자리가 없으면 우편함에 그대로 남습니다.'), h('button', { class: 'btn small gold', onclick: () => net.send({ t: 'mailTake' }) }, `모두 받기 (${l.length}${state.mail.more ? '+' : ''})`)));
  }

  return {
    title: '장터',
    head: () => tabs([['buy', '사기'], ['sell', '팔기'], ['mine', '내 물건', mine?.length || null], ['mail', '우편함', state.mail.list.length || null]], tab, (k) => { tab = k; if (k === 'mine') net.send({ t: 'mkMine' }); ctx.refresh(); }),
    render: () => ({ buy: renderBuy, sell: renderSell, mine: renderMine, mail: renderMail })[tab](),
    onEvent(ev, m) {
      if (ev !== 'mk') return;
      if (m.s === 'list' && m.cat === f.cat && m.sort === f.sort && m.q === f.q) { list = m.page && list ? [...list, ...m.list.filter((r) => !list.some((x) => x.id === r.id))] : m.list; more = m.more; page = m.page; } else if (m.s === 'mine') { if (mine && m.list.length !== mine.length) ask(); mine = m.list; } else if (m.s === 'low') {
        low[m.item + ':' + m.r] = m.price;
        const it = state.inv[slot];
        if (it && it.id === m.item && (it.r || 0) === m.r) suggest(it);
      } else if (m.s === 'bought') {
        busy = false; qty = 1;
        const r = list?.find((x) => x.id === m.id);
        if (r && r.it.n > m.n) r.it.n -= m.n; else if (r) list = list.filter((x) => x !== r);
      } else if (m.s === 'miss') { busy = false; ask(); }
    },
  };
}

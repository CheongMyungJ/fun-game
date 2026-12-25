// 사냥 살림: 사냥 결과 창과 장비 자동 정리 창
import './thrift.css';
import { state } from '../state.js';
import { net } from '../net.js';
import { ITEMS, RARITY } from '@shared/items.js';
import { MONSTERS } from '@shared/monsters.js';
import { TIDY_TOP, cleanTidy, tidies, tidyGain } from '@shared/tidy.js';
import { h, fmt, itemTile, coin, confirmDialog } from './dom.js';
import { MAX_LEVEL } from '@shared/constants.js';
import { itemIcon } from './icons.js';
import { mark } from './marks.js';

export const span = (sec) => (sec < 60 ? `${sec}초` : sec < 3600 ? `${Math.floor(sec / 60)}분 ${String(sec % 60).padStart(2, '0')}초` : `${Math.floor(sec / 3600)}시간 ${Math.floor((sec % 3600) / 60)}분`);
const xpText = (S) => (S.up > 0 ? `레벨 +${S.up}` : state.me.lv >= MAX_LEVEL ? '+' + fmt(S.xp) : `+${S.pct < 10 ? S.pct.toFixed(1) : Math.round(S.pct)}%`);
export const signed = (n) => (n < 0 ? '-' : '+') + fmt(Math.abs(n));

// ---------------------------------------------------------- 사냥 결과
export function tallyPanel(ctx) {
  const L = ctx.game.app.ledger;
  return {
    title: L.live ? '지금까지의 사냥' : '사냥 결과', tickMs: 1000,
    tick() { if (L.live) ctx.refresh(); },
    head: () => [h('button', { class: 'btn small', onclick: () => ctx.open('tidy') }, '자동 정리'), h('button', { class: 'btn small', onclick: () => ctx.open('inventory') }, '가방')],
    render() {
      const S = L.sum(), t = L.book; if (!S) return h('p', { class: 'pn-empty' }, '아직 사냥한 기록이 없습니다. 자동사냥을 켰다 끄면 이곳에 결과가 남습니다.');
      const line = (name, n, cls = '') => h('div', { class: 'tl-line ' + cls }, h('span', null, name), h('b', null, signed(n)));
      const max = S.top[0]?.[1] || 1;
      return h('div', { class: 'tl' },
        h('div', { class: 'tl-side scroll', 'data-scroll': 'tls' },
          h('div', { class: 'tl-net' + (S.all < 0 ? ' bad' : '') }, h('small', null, '남긴 값어치'), h('b', null, signed(S.all), h('i', null, '냥')), h('span', null, `1분에 ${signed(S.perMin)}냥`)),
          h('div', { class: 'tl-sum' }, line('주운 엽전', t.coin), t.tidy ? line(t.sold ? `장비 ${t.tidy}점 자동 팔기` : `장비 ${t.tidy}점 자동 분해`, t.sold) : null, line('가방에 든 물건', S.goods), line(`약 ${S.pots}개`, -S.cost, S.cost ? 'out' : '')),
          h('div', { class: 'tl-kills' }, S.top.slice(0, 6).map(([k, n]) => h('div', { style: { '--w': (n / max) * 100 + '%' } }, h('span', null, MONSTERS[k]?.name || k), h('b', null, `${n}마리`))))),
        h('div', { class: 'tl-main' },
          h('div', { class: 'tl-chips' },
            h('div', null, h('small', null, '사냥한 시간'), h('b', null, span(S.sec))), h('div', null, h('small', null, '잡은 수'), h('b', null, `${fmt(S.kills)}마리`)),
            h('div', null, h('small', null, '경험치'), h('b', null, xpText(S))), h('div', { class: t.falls ? 'bad' : '' }, h('small', null, '쓰러짐'), h('b', null, t.falls ? `${t.falls}번` : '없음'))),
          S.items.length ? h('div', { class: 'tl-items scroll', 'data-scroll': 'tli' }, S.items.map((it) => itemTile(it))) : h('p', { class: 'pn-empty' }, '주운 물건이 없습니다.')));
    },
  };
}

// ---------------------------------------------------------- 장비 자동 정리
const GRADES = [[-1, '안 함'], ...Array.from({ length: TIDY_TOP + 1 }, (_, i) => [i, i ? `${RARITY[i].name}까지` : RARITY[0].name])];
export function tidyPanel(ctx) {
  let T = cleanTidy(state.tidy), pick = T.r < 0 ? 0 : T.r;       // pick: 지금 가방을 정리할 등급(자동 정리를 끈 채로도 고를 수 있다)
  const set = (o) => { T = cleanTidy({ ...T, ...o }); state.tidy = T; net.send({ t: 'tidy', set: T }); ctx.refresh(); };
  const seg = (items, cur, on) => h('div', { class: 'seg' }, items.map(([v, label]) => h('button', { class: v === cur ? 'on' : '', onclick: () => on(v) }, label)));
  return {
    title: '장비 자동 정리',
    head: () => [ctx.game.app.ledger.book ? h('button', { class: 'btn small', onclick: () => ctx.open('tally') }, '사냥 결과') : null, h('button', { class: 'btn small', onclick: () => ctx.open('inventory') }, '가방')],
    render() {
      T = cleanTidy(state.tidy);
      const rule = { ...T, r: T.r < 0 ? pick : T.r }, list = (state.inv || []).filter((it) => tidies(rule, it, state.eq, state.me.classId)), g = tidyGain(list, T.how), on = T.r >= 0;
      const go = async () => {
        const fine = list.filter((it) => (it.r || 0) >= 2).length;
        if (fine && !await confirmDialog({ title: '지금 정리', text: `희귀 등급 이상이 ${fine}점 들어 있습니다. ${T.how === 'sell' ? '팔면' : '분해하면'} 되돌릴 수 없습니다.`, ok: T.how === 'sell' ? '팔기' : '분해', danger: true })) return;
        net.send({ t: 'tidy', now: rule });
      };
      return h('div', { class: 'td' },
        h('div', { class: 'td-rule scroll', 'data-scroll': 'tdr' },
          h('div', { class: 'td-row' }, h('b', null, '치울 등급'), h('div', { class: 'td-grades' }, GRADES.map(([v, label]) => h('button', { class: 'td-g' + (T.r === v ? ' on' : ''), style: { '--c': v < 0 ? '#8d98a8' : RARITY[v].color }, onclick: () => { if (v >= 0) pick = v; set({ r: v }); } }, h('i'), label)))),
          h('div', { class: 'td-row sp' }, h('b', null, '치우는 방법'), seg([['sell', '팔기'], ['melt', '분해']], T.how, (v) => set({ how: v }))),
          h('div', { class: 'td-row sp' }, h('div', null, h('b', null, '더 좋은 장비는 남기기'), h('small', null, '지금 찬 것보다 센 장비는 등급이 낮아도 가방에 둡니다.')), h('button', { class: 'toggle' + (T.up ? ' on' : ''), role: 'switch', 'aria-checked': T.up ? 'true' : 'false', onclick: () => set({ up: T.up ? 0 : 1 }) }, h('i'))),
          h('p', { class: 'td-note' }, on ? `몬스터에게서 얻은 ${T.r ? `${RARITY[T.r].name} 이하` : '일반'} 장비를 줍는 대로 ${T.how === 'sell' ? '팝니다' : '기운 조각으로 바꿉니다'}. 가방에 들어오지 않습니다.` : '등급을 고르면 사냥하면서 줍는 장비를 바로 치웁니다.', h('br'), '강화한 장비, 고유 능력이 깃든 장비, 전설 장비는 언제나 남깁니다.')),
        h('div', { class: 'td-now' },
          h('div', { class: 'td-cap' }, h('b', null, '지금 가방에서 치울 장비'), h('span', null, `${list.length}점`)),
          list.length ? h('div', { class: 'td-list scroll', 'data-scroll': 'tdl' }, list.map((it) => itemTile(it))) : h('p', { class: 'pn-empty' }, '치울 장비가 없습니다.'),
          h('div', { class: 'td-go' }, list.length ? h('span', null, '얻는 것 ', T.how === 'sell' ? coin(g.gold) : g.items.map((it) => h('em', null, h('i', { html: itemIcon(it.id) }), `${ITEMS[it.id].name} ×${it.n}`))) : h('span'), h('button', { class: 'btn primary', disabled: !list.length, onclick: go }, '지금 정리'))));
    },
  };
}
// 사냥을 마치면 잠깐 뜨는 쪽지
export const tallyCard = (S) => `<i>${mark('c_' + state.me.classId)}</i><div><b>사냥 결과 <em>${span(S.sec)}</em></b><span>${fmt(S.kills)}마리 · 경험치 ${xpText(S)} · <u class="${S.all < 0 ? 'bad' : ''}">${signed(S.all)}냥</u></span></div><small>자세히</small>`;

// 도깨비 가게 창: 상대를 왼쪽에 크게 세워 두고, 오른쪽에서 값을 치르고 물건을 고른다. 엽전은 어디에도 쓰지 않는다
import './talk.css';
import './night.css';
import { STALLS, RANKS, FISH_CM, SHADE_TIER, CLUB, CALLS, WHIMS, NM_GIFTS, GREET, goodsOf, taken, rankOpen, fishTier, giftName } from '@shared/nightmarket.js';
import { FOES } from '@shared/nm/ssireum.js';
import { SONGS } from '@shared/nm/jangdan.js';
import { ITEMS } from '@shared/items.js';
import { josa } from '@shared/josa.js';
import { state, serverNow } from '../state.js';
import { net } from '../net.js';
import { h, itemTile, coin } from './dom.js';
import { itemIcon, uiIcon } from './icons.js';
import { mark } from './marks.js';
import { typing } from './typing.js';

const LINE = {
  got: ['잘 골랐네. 눈이 있구먼!', '그거 아까운 건데… 아니, 잘 가져가게.', '내일 또 오게. 장은 다른 데 서겠지만.'], full: ['오늘 것은 벌써 가져갔지 않나. 그래도 겨루는 건 언제든 좋지!'], win: ['졌네, 졌어! 자, 하나 골라 보게.', '값은 잘 받았네. 마음에 드는 걸로 집게.'],
};
const one = (a) => a[Math.floor(Math.random() * a.length)];
const lvRow = ['하품하는 상대', '만만치 않은 상대', '삼백 년 무패'];
export function nightPanel(ctx, arg) {
  const k = arg | 0, S = STALLS[k], g = ctx.game.app, T = typing(); if (!S || !state.nmk) return null;
  const night = state.nmk.n, win0 = state.nm.w[k] && !taken(state.nm, k);
  let line = taken(state.nm, k) && k < 4 ? one(LINE.full) : win0 ? one(LINE.win) : Math.random() < 0.3 ? GREET : one(S.say), pick = -1, whim = null, shown = '';
  const list = () => goodsOf(night, k, state.me.lv, state.dress.own.includes(CLUB)), key = () => [state.nm.t, state.nm.w[k], state.nm.b[0], state.nm.b[1], !!whim].join();

  const tile = (it, i, can) => h('div', { class: 'nk-good' + (i === pick ? ' on' : '') + (can ? '' : ' dim') }, itemTile({ id: it.id, n: it.n }, { onClick: () => { pick = pick === i ? -1 : i; g.sfx.play('ui'); ctx.refresh(); } }));
  // 한 단: 상대와 물건 셋, 도전 단추
  function tier(t, goods, { name, sub, btn, open = true, won, cls = '' }) {
    const nm = state.nm, got = taken(nm, k), can = !got && nm.w[k] >= t;
    return h('div', { class: 'nk-row ' + cls + (open ? '' : ' lock') + (can ? ' can' : '') }, h('div', { class: 'nk-who' }, h('b', null, name, won ? h('i', { class: 'nk-won', html: uiIcon('check') }) : null), h('small', null, sub)), h('div', { class: 'nk-goods' }, goods.map(([it, i]) => tile(it, i, can || (!got && open)))), btn);
  }
  const foot = () => {
    const nm = state.nm, next = NM_GIFTS[nm.g];
    return h('div', { class: 'nk-foot' }, next ? [h('span', null, h('i', { html: next.id ? itemIcon(next.id) : mark('wisp') }), `단골 ${nm.n} / ${next.n}`), h('div', null, h('u', { style: { width: Math.min(100, nm.n / next.n * 100) + '%' } })), h('em', null, giftName(next))] : h('span', null, '도깨비들이 모두 알아보는 단골입니다'));
  };
  // 고른 물건의 설명과 받기
  function chosen(goods) {
    const it = goods[pick]; if (!it) return null; const nm = state.nm, got = taken(nm, k), can = !got && nm.w[k] >= it.tier, d = ITEMS[it.id];
    return h('div', { class: 'nk-pick' }, h('div', null, h('b', null, d.name, it.n > 1 ? h('em', null, ` ${it.n}개`) : null), h('small', null, d.desc || '')), can ? h('button', { class: 'btn gold', onclick: () => { net.send({ t: 'nm', a: 'take', k, g: pick }); pick = -1; } }, '이걸로 받기') : h('span', { class: 'muted' }, got ? '오늘은 이미 받았습니다' : k < 2 ? `${RANKS[it.tier - 1]}을 이기면 고를 수 있습니다` : k === 2 ? `${FISH_CM[it.tier - 1]}cm부터` : '그림자를 맡기면 고를 수 있습니다'));
  }
  const body = {
    // 씨름과 장단
    0: () => { const G = list(); return [0, 1, 2].map((r) => { const o = rankOpen(state.nm, k, r), F = k ? SONGS[r] : FOES[r], best = k ? state.nm.s[r] : 0; return tier(r + 1, G.map((it, i) => [it, i]).filter(([it]) => it.tier === r + 1), { name: F.name, open: o, won: !!(state.nm.b[k] & (1 << r)), sub: !o ? `${RANKS[r - 1]}을 먼저 이기세요` : k ? F.mood + (best ? ` · 최고 ${best}점` : '') : r === 2 && state.nm.k ? `${state.nm.k}번 이겼습니다` : lvRow[r], btn: h('button', { class: 'btn ' + (o && !(state.nm.w[k] > r) ? 'primary' : ''), disabled: !o, onclick: () => { g.nm.start(k, r); } }, o ? (k ? '치기' : '겨루기') : '잠김') }); }); },
    2: () => {
      const G = list(), f = state.nm.f, t = f ? fishTier(f.cm) : 0, w = state.nm.w[2], got = taken(state.nm, 2);
      return [h('div', { class: 'nk-fish' }, h('i', { html: f ? itemIcon(f.id) : mark('fish') }), h('div', null, h('small', null, '오늘 낚은 가장 큰 물고기'), h('b', null, f ? `${ITEMS[f.id].name} ${f.cm}cm` : '아직 없습니다')), got ? null : f && t > w ? h('button', { class: 'btn primary', onclick: () => net.send({ t: 'nm', a: 'fish', k: 2 }) }, '저울에 올리기') : !f || !w ? h('button', { class: 'btn', onclick: () => { ctx.close(); g.nav.go(g.nav.fishing()); } }, '낚시터 가기') : null),
        ...[0, 1, 2].map((r) => tier(r + 1, G.map((it, i) => [it, i]).filter(([it]) => it.tier === r + 1), { name: `${FISH_CM[r]}cm부터`, sub: w > r ? '저울이 끄덕였습니다' : ['손바닥 두 뼘', '팔뚝만 한 놈', '품에 안기 벅찬 놈'][r], won: w > r, cls: 'slim', btn: null }))];
    },
    3: () => {
      const G = list(), nm = state.nm, on = nm.sh > serverNow(), got = taken(nm, 3), can = nm.w[3] > 0;
      return [h('div', { class: 'nk-fish shade' }, h('i', { html: uiIcon('person') }), h('div', null, h('small', null, '그림자 하루치'), h('b', null, on ? `돌아오기까지 ${Math.max(1, Math.ceil((nm.sh - serverNow()) / 60000))}분` : can || got ? '제 발로 돌아왔습니다' : '해가 한 바퀴 돌 동안 발밑이 허전합니다')), can || got || on ? null : h('button', { class: 'btn primary', onclick: () => net.send({ t: 'nm', a: 'shade', k: 3 }) }, '그림자 맡기기')),
        ...[0, 1].map((r) => tier(r + 1, G.map((it, i) => [it, i]).filter(([it]) => it.tier === r + 1), { name: ['흐린 그림자 값', '짙은 그림자 값'][r], sub: got ? '내일 다시 채워집니다' : can ? '하나 고르세요' : '맡기면 고를 수 있습니다', cls: 'slim', btn: null }))];
    },
    4: () => {
      const got = taken(state.nm, 4), W = whim && WHIMS.find((w) => w.id === whim.id);
      return whim ? [h('div', { class: 'nk-whim' }, h('div', { class: 'nk-loot' }, whim.gold ? coin(whim.gold) : null, (whim.items || []).map((i) => itemTile(i)), W.lump ? h('i', { class: 'nk-lump', html: mark('lump') }) : null), h('b', null, W.say), whim.xp ? h('small', null, `경험치 ${whim.xp.toLocaleString('ko-KR')}`) : null)]
        : [h('p', { class: 'nk-note' }, got ? '방망이가 코를 골며 자고 있습니다. 내일 다시 두드려 주세요.' : '무엇을 외칠까요? 하루에 한 번, 나오는 것은 방망이 마음입니다.'), ...CALLS.map((c, w) => h('button', { class: 'nk-call', disabled: got, onclick: () => net.send({ t: 'nm', a: 'club', k: 4, w }) }, h('i', { html: [`<b class="nk-coin"></b>`, itemIcon('memilmuk'), mark('dice') || '?'][w] }), h('span', null, c)))];
    },
  };
  return {
    bare: true, title: S.name,
    render() {
      const fresh = key() !== shown; shown = key(); T.say(line); const G = k < 4 ? list() : [];
      return h('div', { class: 'tk nk' + (fresh ? ' fresh' : '') },
        h('div', { class: 'tk-tap', onclick: T.finish }), h('button', { class: 'nk-x', 'aria-label': '닫기', html: uiIcon('close'), onclick: ctx.close }),
        h('div', { class: 'nk-side' }, h('div', { class: 'nk-head' }, h('b', null, S.name), h('small', null, `값: ${S.price}`), taken(state.nm, k) && k < 4 ? h('em', null, '오늘은 받아 갔음') : state.nm.w[k] && k < 4 ? h('em', { class: 'go' }, '물건을 고르세요') : null), h('div', { class: 'nk-list scroll', 'data-scroll': 'nk' }, body[k === 1 ? 0 : k]()), G[pick] ? chosen(G) : foot()),
        h('div', { class: 'tk-box nk-box', onclick: T.finish }, h('div', { class: 'tk-name' }, h('b', null, S.who), h('small', null, S.job)), T.el, T.more));
    },
    onEvent(ev, m) {
      if (ev !== 'nm') return; if (m.s === 'shut') { ctx.close(); return; }
      if (m.s === 'got' && m.k === k) line = one(LINE.got); else if (m.s === 'whim') { whim = m; line = '뚝딱! …어라?'; } else if (m.s === 'end' && m.k === k) line = m.ok ? (k === 2 ? `오오, ${josa(ITEMS[m.f.id].name, '이')} ${m.f.cm}cm! 침이 다 고이네. 하나 골라.` : '히히, 잘 말려 둘게. 자, 이 가운데서 하나 골라 봐.') : k === 2 ? '에이, 이건 새끼잖아. 더 큰 놈으로 낚아 와.' : line;
      if (m.nm) ctx.refresh();
    },
    destroy() { T.stop(); },
  };
}
void SHADE_TIER;

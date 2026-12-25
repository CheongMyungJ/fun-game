// 비무 대회의 창들: 겨루기(내 급수, 요즘 겨룬 것, 상대 찾기), 순위, 비무패 바꾸기. 그리고 도중에 물러날 때와 끝난 뒤의 결과
import './bimu.css';
import { state, serverNow } from '../state.js';
import { net } from '../net.js';
import { BIMU, TIERS, LAUREL, SHOP, tierNo, weekPrize, bimuLeft, habitLines, weekKey, msToNextWeek } from '@shared/bimu.js';
import { ITEMS } from '@shared/items.js';
import { CLASSES } from '@shared/classes.js';
import { h, fmt, coin, itemTile, itemColor, tabs } from './dom.js';
import { itemIcon } from './icons.js';
import { mark } from './marks.js';
import { playerPic } from './portrait.js';
import { lookString } from '@shared/looks.js';
import { tierMark, tierChip, laurelTag } from './bimuhud.js';

const TOK = () => h('i', { class: 'bm-tok', html: '<svg viewBox="0 0 24 24"><path d="M7.500 4.500a4.500 4.500 0 0 1 9 0v13a4.500 4.500 0 0 1-9 0z" fill="#e8b54a"/><path d="M9 5a3 3 0 0 1 6 0v12a3 3 0 0 1-6 0z" fill="none" stroke="#8a5a14" stroke-width="1"/><circle cx="12" cy="5" r="1.100" fill="#8a5a14"/><path d="M12 8.500v7M10.300 10.500h3.400M10.300 13.500h3.400" stroke="#8a5a14" stroke-width="1.300" stroke-linecap="round"/></svg>' });
const tok = (n) => h('span', { class: 'dl-it' }, TOK(), `비무패 ${fmt(n)}`);
const badge = (c) => h('div', { class: 'ch-badge sm', style: { '--cc': CLASSES[c]?.color || '#666' }, html: mark(CLASSES[c] ? 'c_' + c : 'person') });
const things = (list) => list.map(([id, n]) => h('span', { class: 'dl-it' }, h('i', { html: itemIcon(id) }), `${ITEMS[id].name} ×${n}`));
const TAB = [['fight', '겨루기'], ['rank', '순위'], ['shop', '비무패']];
let info = null;          // 서버가 보내 준 순위
export const askBimu = () => net.send({ t: 'bimu', a: 'info' });
export function bimuMsg(m) { if (m.s === 'info') info = m; else if (m.s === 'end') info = null; }
const last = () => { const b = state.bimu; return b.last || (b.wk && b.wk !== weekKey(serverNow()) && b.wn ? { wk: b.wk, t: tierNo(b.wt), r: b.r, soon: 1 } : null); };
export const bimuReady = () => !!state.bimu?.last;

// ---------------------------------------------------------------- 겨루기
export function bimuFight(ctx) {
  const me = state.me, b = state.bimu, t = tierNo(b.r), T = TIERS[t], next = TIERS[t + 1], now = serverNow(), low = me.lv < BIMU.lv, wk = b.wk === weekKey(now), wn = wk ? b.wn : 0, left = bimuLeft(b, now), L = last(), new_ = !b.w && !b.l;
  const from = t ? T.at : BIMU.base - 80, span = next ? Math.max(0, Math.min(1, (b.r - from) / (next.at - from))) : 1, q = state.bimuQ;
  return h('div', { class: 'bp' },
    h('div', { class: 'bp-card', style: { '--tc': T.c } },
      h('div', { class: 'bp-pic' }, playerPic(me.classId, lookString(state.eq, state.dress, state.face), me.name)),
      h('div', { class: 'bp-tier' }, h('i', { html: tierMark(t) }), h('div', null, h('b', null, T.name), h('small', null, T.line))),
      h('div', { class: 'bp-score' }, h('b', null, fmt(b.r)), h('small', null, next ? `${next.name}까지 ${next.at - b.r}점` : '가장 높은 급수')),
      h('div', { class: 'bp-bar' }, h('i', { style: { width: span * 100 + '%' } })),
      h('div', { class: 'bp-nums' }, [['이긴 판', `${fmt(b.w)}승 ${fmt(b.l)}패`], ['이어 이김', b.st ? `${b.st}번` : '—'], ['이번 주', `${wn}번`]].map(([k, v]) => h('div', null, h('small', null, k), h('b', null, v))))),
    h('div', { class: 'bp-main scroll', 'data-scroll': 'bp' },
      L ? h('div', { class: 'bp-prize' }, h('i', { html: tierMark(L.t) }), h('div', null, h('b', null, `지난주 ${TIERS[L.t].name}의 상`), (() => { const g = weekPrize(L.t, info?.last || 0); return h('div', { class: 'dl-rw' }, tok(g.tok), coin(g.gold), things(g.items)); })()), h('button', { class: 'btn small gold', onclick: () => net.send({ t: 'bimu', a: 'claim' }) }, '받기')) : null,
      b.w + b.l >= 5 ? null : h('div', { class: 'bp-rules' },
        [['swords', '레벨도 장비도 두고', '모두가 같은 몸으로, 고른 기술과 비결로만 겨룹니다.'], ['person', '사람이 없어도', '다른 사람의 기술과 버릇을 본뜬 상대가 나옵니다.'], ['fan', '구경꾼의 흥', '피하고 되받아치면 흥이 차고, 가득 차면 흥바람이 붑니다.']].map(([ic, a, c]) => h('div', null, h('i', { html: mark(ic) }), h('span', null, h('b', null, a), c)))),
      h('div', { class: 'bp-steps' }, TIERS.map((X, i) => h('div', { class: i === t ? 'on' : i < t ? 'past' : '', style: { '--tc': X.c } }, h('i', { html: tierMark(i) }), h('b', null, X.name), h('small', null, i ? `${fmt(X.at)}점` : '누구나')))),
      b.h.n ? h('div', { class: 'bp-habit' }, h('small', null, '남들이 만나는 그대의 버릇'), h('p', null, habitLines(b.h, me.classId, 3).map((l) => h('span', null, l)))) : null,
      b.log.length ? h('div', { class: 'bp-log' }, b.log.map((o) => h('div', { class: o.w ? 'win' : '' }, h('b', null, o.w ? '승' : '패'), badge(o.c), h('span', null, o.n, o.g ? h('small', null, o.g === 1 ? '본뜬 상대' : '고수') : null), h('em', null, `${o.a} 대 ${o.b}`), h('u', null, o.d > 0 ? '+' + o.d : o.d)))) : null),
    h('div', { class: 'bp-go' },
      h('p', null, low ? `레벨 ${BIMU.lv}부터 겨룰 수 있습니다.` : left ? h('span', null, '오늘 상을 온전히 받는 비무 ', h('b', null, `${left}번`), ' 남음', b.dw && b.day ? '' : h('em', null, `첫 승에 비무패 ${BIMU.first}개 더`)) : '오늘은 상이 적습니다. 점수는 그대로 오릅니다.'),
      q ? h('button', { class: 'btn', onclick: () => net.send({ t: 'bimu', a: 'cancel' }) }, '찾기 그만두기') : h('button', { class: 'btn primary', disabled: low || !!state.run, onclick: () => { net.send({ t: 'bimu', a: 'go' }); ctx.close(); } }, new_ ? '첫 비무 하러 가기' : '상대 찾기')));
}

// ---------------------------------------------------------------- 순위
export function bimuRank() {
  const b = state.bimu, now = serverNow(), left = Math.ceil(msToNextWeek(now) / 3600000), wn = b.wk === weekKey(now) ? b.wn : 0; if (!info) return h('p', { class: 'pn-empty' }, '순위를 불러오는 중…');
  return h('div', { class: 'br' },
    h('div', { class: 'br-side' },
      h('div', { class: 'br-top' }, h('small', null, '지난주의 셋'), info.top.length ? info.top.map((x, i) => h('div', { class: 'l' + (i + 1) }, laurelTag(i + 1), badge(x.c), h('b', null, x.n), h('em', null, fmt(x.r)))) : h('p', null, '아직 아무도 이름을 올리지 않았습니다. 첫 장원의 모습이 비무장 문 옆에 섭니다.')),
      h('div', { class: 'br-prize scroll', 'data-scroll': 'brp' }, h('small', null, `한 주의 상 · ${left > 24 ? `${Math.floor(left / 24)}일` : `${left}시간`} 남음`), TIERS.map((T, i) => ({ T, i })).reverse().map(({ T, i }) => h('div', { class: i === tierNo(b.wt || b.r) && wn ? 'on' : '' }, h('i', { html: tierMark(i) }), h('b', { style: { color: T.c } }, T.name), h('span', null, TOK(), T.wk.tok), coin(T.wk.gold))))),
    h('div', { class: 'br-main' },
      h('div', { class: 'br-me' }, h('b', null, info.rank ? `이번 주 ${info.rank}위` : wn < BIMU.rank ? `${BIMU.rank - wn}번 더 겨루면 순위에 듭니다` : '순위 밖'), tierChip(b.r)),
      info.list.length ? h('div', { class: 'rk scroll', 'data-scroll': 'brk' }, info.list.map((r, i) => h('div', { class: 'rk-row' + (r.me ? ' me' : '') + (i < 3 ? ' top' + (i + 1) : '') }, h('b', { class: 'rk-n' }, i + 1), badge(r.c), h('span', null, r.n), h('small', null, `${r.w}승 ${r.l}패`), h('em', null, h('i', { class: 'tm-i', html: tierMark(tierNo(r.r)) }), fmt(r.r))))) : h('p', { class: 'pn-empty' }, '이번 주에는 아직 순위에 든 사람이 없습니다.'),
      h('p', { class: 'muted small' }, `첫째는 ${LAUREL[0].name}, 둘째는 ${LAUREL[1].name}, 셋째는 ${LAUREL[2].name}라는 이름을 한 주 동안 이름표에 답니다.`)));
}

// ---------------------------------------------------------------- 비무패
export function bimuShop(ctx) {
  const b = state.bimu, best = tierNo(b.top);
  return h('div', { class: 'bs' }, h('div', { class: 'bs-have' }, TOK(), h('b', null, fmt(b.tok)), h('span', null, '비무패. 겨룰 때마다, 그리고 한 주의 상으로 받습니다.')),
    h('div', { class: 'bs-list scroll', 'data-scroll': 'bs' }, SHOP.map((o, i) => {
      const it = ITEMS[o.id], dress = it.type === 'costume', own = dress && state.dress.own?.includes(o.id), shut = o.tier && best < o.tier, poor = b.tok < o.tok;
      return h('div', { class: 'bs-it' + (dress ? ' dress' : '') + (own ? ' own' : '') }, itemTile({ id: o.id, n: o.n }, { cls: dress ? '' : 'mini' }), h('div', null, h('b', { style: { color: itemColor({ id: o.id }) } }, it.name, o.n > 1 ? ` ×${o.n}` : ''), h('small', null, dress ? it.desc : '재료')),
        h('button', { class: 'btn small' + (own || shut || poor ? '' : ' gold'), disabled: own || shut || poor, onclick: () => net.send({ t: 'bimu', a: 'buy', i }) }, own ? '가지고 있음' : shut ? `${TIERS[o.tier].name}부터` : [TOK(), o.tok]));
    })));
}

// ---------------------------------------------------------------- 따로 여는 창(할 거리·메뉴에서)
export function bimuPanel(ctx, arg) {
  let tab = TAB.some(([k]) => k === arg) ? arg : 'fight'; askBimu();
  return {
    title: '비무 대회',
    head: () => tabs(TAB.map(([k, n]) => [k, n, k === 'fight' && bimuReady() ? '!' : null]), tab, (k) => { tab = k; if (k === 'rank') askBimu(); ctx.refresh(); }),
    render: () => (tab === 'rank' ? bimuRank() : tab === 'shop' ? bimuShop(ctx) : bimuFight(ctx)),
  };
}

// ---------------------------------------------------------------- 도중에
export function bimuQuitPanel(ctx) {
  const r = state.run; if (!r?.bimu) return null;
  return {
    title: '비무에서 물러날까요?', small: true,
    render: () => h('div', { class: 'ply dq-quit' }, h('p', null, '지금 물러나면 진 것으로 치고 상도 받지 못합니다.'),
      r.foe.h.length ? h('div', { class: 'bq-h' }, h('small', null, `${r.foe.n}의 버릇`), r.foe.h.map((l) => h('span', null, l))) : null,
      h('div', { class: 'ply-grid' }, h('button', { class: 'btn', onclick: () => { net.send({ t: 'bimu', a: 'leave' }); ctx.close(); } }, '물러나기'), h('button', { class: 'btn primary', onclick: ctx.close }, '계속 겨루기'))),
  };
}

// ---------------------------------------------------------------- 끝난 뒤
export function bimuEndPanel(ctx, m) {
  const R = m?.res; if (!R) return null; const T = TIERS[R.tier], next = TIERS[R.tier + 1], from = R.tier ? T.at : BIMU.base - 80, pos = (r) => (next ? Math.max(0, Math.min(1, (r - from) / (next.at - from))) : 1), was = R.r - R.d, tags = [R.up && `${T.name}에 올랐습니다!`, R.best && '이제껏 가장 높은 점수', R.st >= 3 && `${R.st}번 이어 이김`, R.one && '오늘의 첫 승'].filter(Boolean);
  const bar = h('i', { style: { width: (R.up ? 0 : pos(was)) * 100 + '%' } }), num = h('b', null, fmt(was)); let from0 = 0;
  const run = (t) => { from0 ||= t; const k = Math.min(1, (t - from0) / 900), e = 1 - (1 - k) ** 3; num.textContent = fmt(was + R.d * e); if (k < 1 && num.isConnected) requestAnimationFrame(run); };
  setTimeout(() => { bar.style.width = pos(R.r) * 100 + '%'; requestAnimationFrame(run); }, 420);
  return {
    title: R.win ? '비무에서 이겼습니다' : '비무에서 졌습니다', small: true,
    render: () => h('div', { class: 'be' + (R.win ? '' : ' lost'), style: { '--tc': T.c } },
      h('div', { class: 'be-top' }, h('i', { html: tierMark(R.tier) }), h('div', { class: 'be-sc' }, h('b', null, R.sc[0]), h('span', null, '대'), h('b', null, R.sc[1])), h('small', null, `${R.foe.n} · ${CLASSES[R.foe.c].name}${R.foe.k === 1 ? ' · 본뜬 상대' : ''}`)),
      tags.length ? h('div', { class: 'dq-tags be-tags' }, tags.map((x) => h('em', null, x))) : null,
      h('div', { class: 'be-rate' }, h('span', null, T.name), num, h('em', { class: R.d >= 0 ? 'up' : '' }, R.d > 0 ? '+' + R.d : R.d)), h('div', { class: 'bp-bar' }, bar),
      h('p', { class: 'be-next' }, R.rank ? `이번 주 순위 ${R.rank}위` : next ? `${next.name}까지 ${next.at - R.r}점` : ''),
      R.left ? null : h('div', { class: 'dl-rw be-got' }, R.tok + R.one ? tok(R.tok + R.one) : null, R.gold ? coin(R.gold) : null, R.xp ? h('span', { class: 'chip xp' }, `경험치 ${fmt(R.xp)}`) : null),
      h('div', { class: 'dq-btns' }, h('button', { class: 'btn', onclick: ctx.close }, '닫기'), h('button', { class: 'btn primary', onclick: () => { net.send({ t: 'bimu', a: 'go' }); ctx.close(); } }, '다시 겨루기'))),
  };
}

// 잔치 자리의 창: 놀이(별과 남은 판), 풍속(하루 한 번 고르기), 봇짐장수(복으로 바꾸는 옷과 살림). 바탕은 도깨비 가게 창(p_night.js)과 같다
import './talk.css';
import './night.css';
import '../fest/fest.css';
import { FT, FESTS, GAMES, RITES, starOf, buffOf, goodsOf, goodName, goodKey, festDay, riteOpen, leftToday } from '@shared/festival.js';
import { dayKey } from '@shared/day.js';
import { DAY_LENGTH } from '@shared/constants.js';
import { ITEMS } from '@shared/items.js';
import { FURN } from '@shared/home.js';
import { josa } from '@shared/josa.js';
import { state, serverNow } from '../state.js';
import { net } from '../net.js';
import { h } from './dom.js';
import { itemIcon, uiIcon } from './icons.js';
import { mark } from './marks.js';
import { furnPic } from './portrait.js';
import { typing } from './typing.js';
import { costumeMirror } from './craft.js';

const one = (a) => a[Math.floor(Math.random() * a.length)], pct = (v) => Math.round(v * 100) + '%', SLOT = { head: '머리', body: '옷', back: '등' };
const buffLine = (b) => [b.mhp && `체력 ${pct(b.mhp)} 늘고 저절로 회복`, b.gold && `엽전 ${pct(b.gold)} 더`, b.xp && `경험치 ${pct(b.xp)} 더`].filter(Boolean).join(', ');
const stars = (n) => h('span', { class: 'ft-row-stars' }, [0, 1, 2].map((i) => h('i', { class: i < n ? 'on' : '', html: mark('star') })));
export function festPanel(ctx, arg) {
  const k = arg | 0, F = state.fest && FESTS[state.fest.id], S = F?.stalls[k], g = ctx.game.app, T = typing(), M = costumeMirror(); if (!S) return null;
  let line = one(S.say), pick = -1, shown = '';
  const ft = () => state.ft, today = () => ft().day === dayKey(serverNow()), played = (id) => (today() ? ft().n[id] || 0 : 0);
  const foot = () => { const d = festDay(state.fest, serverNow()), left = leftToday(ft(), state.fest.id, serverNow()); return h('div', { class: 'nk-foot ft-foot' }, h('span', { class: 'ft-bok' }, h('i', { html: mark('purse') }), h('b', null, ft().bok), ' 복'), h('em', null, left ? `오늘 복을 받을 일 ${left}가지` : '오늘 몫을 모두 즐겼습니다'), h('small', null, `${F.short} ${d.n}일째 · ${d.of - d.n > 0 ? `${d.of - d.n}일 남음` : '오늘까지'}`)); };
  const body = {
    game() {
      const G = GAMES[S.g], n = played(S.g), best = ft().b[S.g] || 0, unit = S.g === 'kite' ? '자' : '점';
      return [h('div', { class: 'ft-game' }, h('p', null, G.line), h('div', { class: 'ft-steps' }, G.need.map((v, i) => h('span', { class: best >= v ? 'on' : '' }, stars(i + 1), h('b', null, `${v}${unit}`), h('small', null, `복 ${[6, 9, 12][i]}`)))), h('div', { class: 'ft-best' }, h('span', null, '가장 잘한 판'), h('b', null, best ? `${best}${unit}` : '아직 없음'), best ? stars(starOf(S.g, best)) : null)),
        h('div', { class: 'ft-left' }, h('span', null, Array.from({ length: FT.plays }, (_, i) => h('i', { class: i < FT.plays - n ? 'on' : '' }))), h('small', null, n < FT.plays ? `오늘 복을 받는 판 ${FT.plays - n}번 남음` : '오늘 복은 다 받았습니다. 놀이는 언제든 됩니다')),
        h('button', { class: 'btn gold ft-play', onclick: () => { g.sfx.play('ui'); g.fest.start(k); } }, S.g === 'ssireum' ? '한판 붙기' : S.g === 'kite' ? '연 띄우기' : '한판 하기')];
    },
    rite() {
      const R = RITES[S.rite], done = today() && ft().r, open = riteOpen(S.rite, state.day), wait = R.sky ? Math.max(1, Math.ceil((((FT[R.sky][0] - state.day + 1) % 1) * DAY_LENGTH) / 60)) : 0;
      if (done) return [h('div', { class: 'ft-game' }, h('p', null, one(R.done)), h('div', { class: 'ft-best' }, h('span', null, '오늘은 했습니다. 내일 또 오세요')))];
      return [h('p', { class: 'nk-note' }, R.line + '.', h('br'), open ? '하루에 한 번입니다. 고른 기운은 한 시간 동안 이어집니다.' : R.sky === 'sun' ? `해가 뜰 때만 빌 수 있습니다. 약 ${wait}분 뒤에 동이 틉니다.` : `달이 뜰 때만 빌 수 있습니다. 약 ${wait}분 뒤에 달이 오릅니다.`),
        ...R.opts.map((t, w) => h('button', { class: 'nk-call ft-opt', disabled: !open, onclick: () => { g.sfx.play('ui'); net.send({ t: 'fest', a: 'rite', k, w }); } }, h('i', { html: [mark('b_vigor'), mark('purse'), mark('scroll')][w] }), h('span', null, h('b', null, t), h('small', null, `${buffOf(w).name}: ${buffLine(buffOf(w))}`))))];
    },
    shop() {
      const G = goodsOf(state.fest.id); return [h('div', { class: 'ft-goods' }, G.map((q, i) => {
        const own = q.once && (ft().got.includes(goodKey(q)) || (q.id && state.dress.own.includes(q.id))), poor = ft().bok < q.c;
        return h('button', { class: 'ft-good' + (i === pick ? ' on' : '') + (own ? ' own' : poor ? ' poor' : '') + (q.once ? ' big' : ''), onclick: () => { pick = pick === i ? -1 : i; g.sfx.play('ui'); ctx.refresh(); } }, h('i', null, q.furn ? furnPic(q.furn) : h('u', { html: itemIcon(q.id) }), q.n > 1 ? h('em', null, q.n) : null), h('b', null, goodName(q)), h('small', null, own ? '가졌음' : [h('u', { html: mark('purse') }), q.c]));
      }))];
    },
  };
  function chosen() {
    const G = goodsOf(state.fest.id), q = G[pick]; if (!q) return null; const d = q.furn ? FURN[q.furn] : ITEMS[q.id], own = q.once && (ft().got.includes(goodKey(q)) || (q.id && state.dress.own.includes(q.id))), poor = ft().bok < q.c;
    return h('div', { class: 'nk-pick ft-pickrow' }, h('div', null, h('b', null, d.name, q.n > 1 ? h('em', null, ` ${q.n}개`) : null, h('em', null, q.furn ? ' 우리 집 살림' : d.type === 'costume' ? ` 꾸미기 ${SLOT[d.slot]}` : '')), h('small', null, d.desc || '')), own ? h('span', { class: 'muted' }, '이미 가졌습니다') : h('button', { class: 'btn ' + (poor ? '' : 'gold'), disabled: poor, onclick: () => net.send({ t: 'fest', a: 'buy', k, i: pick }) }, poor ? `복 ${q.c - ft().bok} 모자람` : '바꾸기'));
  }
  const mirror = () => { const q = S.shop && goodsOf(state.fest.id)[pick], d = q?.id && ITEMS[q.id]; if (d?.type !== 'costume') { M.dropMirror(); return null; } const el = M.mirror(d, null); return el ? h('div', { class: 'ft-mirror' }, el) : null; };
  const key = () => [ft().bok, ft().r, ft().day, JSON.stringify(ft().n), ft().got.length].join();
  return {
    bare: true, title: S.name,
    render() {
      const fresh = key() !== shown && !shown; shown = key(); T.say(line);
      return h('div', { class: 'tk nk ftk' + (fresh ? ' fresh' : ''), style: { '--fc': F.c } }, h('div', { class: 'tk-tap', onclick: T.finish }), mirror(), h('button', { class: 'nk-x', 'aria-label': '닫기', html: uiIcon('close'), onclick: ctx.close }),
        h('div', { class: 'nk-side' }, h('div', { class: 'nk-head' }, h('b', null, S.name), h('small', null, S.g ? GAMES[S.g].name : S.rite ? RITES[S.rite].name : '복으로 바꿉니다')), h('div', { class: 'nk-list scroll', 'data-scroll': 'ft' }, body[S.g ? 'game' : S.rite ? 'rite' : 'shop']()), (S.shop && chosen()) || foot()),
        h('div', { class: 'tk-box nk-box', onclick: T.finish }, h('div', { class: 'tk-name' }, h('b', null, S.who), h('small', null, S.job)), T.el, T.more), g.fest.back ? h('button', { class: 'btn ft-home', onclick: () => g.fest.home() }, '꽃가마로 돌아가기') : null);
    },
    onEvent(ev, m) {
      if (ev !== 'fest') return; if (m.s === 'shut' || m.s === 'open') { ctx.close(); return; }
      if (m.s === 'got') { const q = goodsOf(state.fest.id)[m.i]; line = q.furn ? `${josa(goodName(q), '은')} 집으로 부쳐 뒀어!` : q.once ? '어이쿠, 임자 만났네! 옷장에 넣어 뒀으니 갈아입어 봐.' : '복 받은 물건이야. 잘 써!'; }
      if (m.ft) ctx.refresh();
    },
    destroy() { T.stop(); M.dropMirror(); },
  };
}

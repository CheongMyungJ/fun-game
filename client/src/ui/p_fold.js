// 병풍 창: 여덟 폭 가운데 들어갈 그림을 고른다
import { PANELS, FOLD_GIFTS, SEAL_MAX, sealCount, sealWord, panelOpen, doneToday } from '@shared/folding.js';
import { ITEMS } from '@shared/items.js';
import { FURN } from '@shared/home.js';
import { QUESTS } from '@shared/quests.js';
import { state, serverNow } from '../state.js';
import { h } from './dom.js';
import { uiIcon } from './icons.js';
import { panelUrl } from '../fold/art.js';
import { artOf, LEAF } from '../fold/screen.js';
import { stamp } from './foldhud.js';

const clock = (s) => (s >= 60 ? `${Math.floor(s / 60)}분 ${Math.floor(s % 60)}초` : `${s.toFixed(1)}초`);
const open = (p) => panelOpen(p, state.me.lv, { done: state.quests.done || [], active: state.quests.active || {} });
export function foldPanel(ctx, arg) {
  const can = PANELS.filter(open), fresh = can.find((p) => !(state.fold.s[p.n] & 1));
  let sel = typeof arg === 'number' ? PANELS[arg].at : (fresh || can[can.length - 1] || PANELS[0]).at;
  return {
    title: '낡은 병풍',
    head: () => h('span', { class: 'pn-count' }, `도장 ${sealCount(state.fold)} / ${SEAL_MAX}`),
    render() {
      const F = state.fold, P = PANELS.find((p) => p.at === sel), on = P && open(P), total = sealCount(F), next = FOLD_GIFTS.find((g) => g.n > total), q = P && QUESTS.find((x) => x.id === P.need);
      return h('div', { class: 'fp' },
        h('div', { class: 'fp-row' }, Array.from({ length: LEAF.n }, (_, i) => { const p = PANELS.find((x) => x.at === i), ok = p && open(p); return h('button', { class: 'fp-leaf' + (p ? (ok ? '' : ' low') : ' dry') + (i === sel ? ' sel' : ''), 'aria-label': p ? p.name : '아직 마르지 않은 폭', onclick: () => { sel = i; ctx.game.app.sfx.play('ui'); ctx.refresh(); } }, h('i', { style: { 'background-image': `url(${panelUrl(artOf(i))})` } }), p && !ok ? h('span', { html: uiIcon('lock') }) : null, ok ? h('b', null, [1, 2, 4].map((b) => h('u', { class: F.s[p.n] & b ? 'on' : '' }))) : null); })),
        P ? h('div', { class: 'fp-info' },
          h('div', null, h('h3', null, P.name, h('small', null, P.art)), h('p', { class: 'r' }, P.rule), h('p', null, P.tip)),
          h('div', { class: 'fp-side' }, on ? [h('div', { class: 'fp-st' }, [0, 1, 2].map((i) => { const s = stamp(i, !!(F.s[P.n] & (1 << i))); s.title = sealWord(P, i); return s; })), h('button', { class: 'btn primary', onclick: () => { ctx.close(); ctx.game.app.fold.enter(P.n); } }, '그림 속으로'), h('small', null, F.b[P.n] ? `가장 빠른 기록 ${clock(F.b[P.n])}` : '아직 걷지 않은 그림', doneToday(F, P.n, serverNow()) ? ' · 오늘 보상 받음' : '')]
            : [h('button', { class: 'btn', disabled: true }, state.me.lv < P.lv ? `레벨 ${P.lv}부터` : '아직 닫힌 그림'), h('small', null, state.me.lv < P.lv ? '조금 더 자란 뒤에 들어갈 수 있습니다' : `담이의 임무 「${q?.name}」을 받으면 열립니다`)]))
          : h('div', { class: 'fp-info' }, h('div', null, h('h3', null, '빈 폭'), h('p', null, '밑그림만 어렴풋합니다. 아직 먹이 마르지 않았습니다.')), h('div', { class: 'fp-side' }, h('small', null, next ? `도장 ${next.n}개를 모으면 ${next.id ? ITEMS[next.id].name : FURN[next.furn].name}` : '도장을 모두 모았습니다'))));
    },
  };
}

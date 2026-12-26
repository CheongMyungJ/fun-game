// 할 거리 길잡이 창: 지금 하면 좋은 것 셋을 크게, 나머지는 종류별로. 누르면 그 자리까지 데려간다
import './guide.css';
import { guideOf } from '@shared/guide.js';
import { state, serverNow } from '../state.js';
import { h, tabs } from './dom.js';
import { skillArt, artUrl } from './skillart.js';
import { mark } from './marks.js';
import { uiIcon } from './icons.js';
import { vigorLine } from './vigor.js';

const CATS = [['all', '모두'], ['play', '놀이'], ['fight', '싸움'], ['life', '살림'], ['folk', '사람']];
const TAG = { ready: '받을 것', now: '지금만', new: '처음', day: '오늘', done: '다 함' };
const DO = { ready: '받으러 가기', now: '바로 가기', new: '시작하기', day: '하러 가기', free: '하러 가기', done: '다시 가기' };
const left = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
let cat = 'all';

export function guidePanel(ctx) {
  const go = (x) => ctx.game.nav.toGuide(x.go), art = (ic) => h('i', { class: 'hg-pic', html: skillArt(ic) });
  let clocks = [];
  setTimeout(() => ctx.game.app.hud.sawGuide(), 0);
  const tag = (x) => (TAG[x.k] ? h('em', { class: 'hg-tag ' + x.k }, TAG[x.k]) : null);
  const dots = (x) => h('span', { class: 'hg-dots', 'aria-label': `${x.of}개 가운데 ${x.n}개` }, x.of <= 8 ? Array.from({ length: x.of }, (_, i) => h('i', { class: i < x.n ? 'on' : '' })) : h('b', null, `${x.n} / ${x.of}`));
  const big = (x) => {
    const t = x.until ? h('b', { class: 'hg-clock' }) : null; if (t) clocks.push([t, x.until]);
    return h('button', { class: 'hg-big ' + x.k, style: { '--c': x.a.c }, onclick: () => go(x) }, h('i', { class: 'hg-pic', html: `<img alt="" draggable="false" src="${artUrl(x.a.ic, true)}">` }), h('div', { class: 'hg-top' }, tag(x), t), h('div', { class: 'hg-in' }, h('h3', null, x.a.name), h('p', null, x.t)), h('span', { class: 'hg-go' }, DO[x.k], h('i', { html: uiIcon('walk') })));
  };
  const row = (x) => h('button', { class: 'hg-row ' + x.k + (x.go ? '' : ' still'), disabled: !x.go, style: { '--c': x.a.c }, onclick: () => go(x) }, art(x.a.ic), h('div', null, h('b', null, x.a.name, tag(x)), h('span', null, x.t), h('small', null, x.a.line)), x.of ? dots(x) : null);
  return {
    title: '할 거리',
    head: () => tabs(CATS, cat, (k) => { cat = k; ctx.refresh(); }),
    render() {
      const G = guideOf(state, serverNow()), all = G.all.filter((x) => cat === 'all' ? !G.top.includes(x) : x.a.cat === cat); clocks = [];
      const open = all.filter((x) => x.k !== 'done'), done = all.filter((x) => x.k === 'done'), soon = cat === 'all' ? G.soon : [];
      return h('div', { class: 'hg scroll', 'data-scroll': 'hg' },
        cat === 'all' ? vigorLine(true) : null,
        cat === 'all' && G.top.length ? h('div', { class: 'hg-tops' }, G.top.map(big)) : null,
        h('div', { class: 'hg-list' }, open.map(row)),
        soon.length ? [h('h4', null, '곧 열리는 것'), h('div', { class: 'hg-soon' }, soon.map((s) => h('div', { style: { '--c': s.c } }, h('i', { html: mark(s.ic) }), h('b', null, s.name), h('em', null, `레벨 ${s.lv}`), h('small', null, s.line))))] : null,
        done.length ? [h('h4', null, '오늘은 다 했습니다'), h('div', { class: 'hg-list' }, done.map(row))] : null);
    },
    afterRender() { this.tick(); },
    tick() { for (const [el, until] of clocks) el.textContent = left(until - serverNow()); },
    tickMs: 500,
  };
}

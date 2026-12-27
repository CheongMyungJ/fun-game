// 씨름과 장단이 함께 쓰는 화면 조각: 바탕 판, 처음 하는 이에게 보여 주는 쪽지, 끝난 뒤의 글
import '../ui/night.css';
import { h } from '../ui/dom.js';
import { uiIcon } from '../ui/icons.js';
import { load, store, state } from '../state.js';
import { STALLS, RANKS, taken } from '@shared/nightmarket.js';

const svg = (d, w = 2.4) => `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
export const ARROW = '<svg viewBox="0 0 48 48"><path d="M27 6.500L44.500 24 27 41.500V31H4.500V17H27z" fill="currentColor" stroke="rgba(10,14,24,.75)" stroke-width="2.600" stroke-linejoin="round"/></svg>';
export const SHOUT = svg('<path d="M10 20v8l6 .5L30 37V11L16 19.500z" fill="currentColor" stroke="none"/><path d="M36 17.500c3.500 3.500 3.500 9.500 0 13M40.500 12.500c6 6 6 17 0 23"/>', 3);
export const LEG = svg('<path d="M18 5.500h13l-1.500 17.500 1.200 10.500c.3 2 1.800 3 4 3.600l5.300 1.500c2 .6 2.500 4.400-.5 4.400H20.500c-1.800 0-2.700-1-2.500-3l.8-10.500z" fill="currentColor" stroke="none"/>');

export class Stage {
  constructor(nm, cls) {
    this.nm = nm; this.game = nm.game; this.done = false; this.sent = false; this.res = null;
    this.word = h('div', { class: 'nb-word' }); this.x = h('button', { class: 'nb-x', 'aria-label': '그만하기', html: uiIcon('close'), onclick: (e) => { e.stopPropagation(); this.game.sfx.play('ui'); nm.quit(this.done ? '' : '판을 물렀습니다.'); } });
    this.el = h('div', { id: 'nm', class: cls }, this.x, this.word); this.game.uiRoot.append(this.el);
  }
  say(t, cls = '') { const w = this.word; w.textContent = t; w.className = 'nb-word ' + cls; void w.offsetWidth; w.classList.add('on'); }
  // 처음 하는 이에게는 방법을 먼저 보여 준다. 누르면 시작
  intro(key, title, rows, go) {
    const seen = load('tigerhill.nm.' + key); const start = () => { this.card?.remove(); this.card = null; store('tigerhill.nm.' + key, '1'); go(); };
    if (seen) { go(); return; }
    this.card = h('div', { class: 'nb-card' }, h('div', { class: 'nb-in' }, h('b', null, title), h('div', { class: 'nb-rows' }, rows.map(([pic, t, s]) => h('div', null, h('i', { html: pic }), h('span', null, h('strong', null, t), s ? h('small', null, s) : null)))), h('button', { class: 'btn primary', onclick: (e) => { e.stopPropagation(); this.game.sfx.play('ui'); start(); } }, '시작')));
    this.card.addEventListener('pointerdown', (e) => e.stopPropagation()); this.el.append(this.card);
  }
  // 끝: 서버의 답이 와야 물건을 고를 수 있다
  sheet(k, r, title, sub, nums) {
    if (this.nm.sheet) { this.nm.sheet(this, k, r, title, sub, nums); return; }
    if (this.box) return; const m = this.res, ok = m?.ok, got = taken(state.nm, k), n = r + 1, more = ok && r < 2 && m.first;
    this.box = h('div', { class: 'nb-end' + (ok ? ' win' : '') }, h('div', { class: 'nb-in' }, h('small', null, `${STALLS[k].name} · ${RANKS[r]}`), h('b', null, title), h('p', null, sub), nums?.length ? h('div', { class: 'nb-nums' }, nums.map(([t, v]) => h('span', null, h('em', null, v), t))) : null,
      more ? h('p', { class: 'nb-more' }, `이제 ${RANKS[n]}에 도전할 수 있습니다.`) : null,
      h('div', { class: 'nb-btns' }, h('button', { class: 'btn', onclick: () => this.nm.quit() }, '그만하기'), h('button', { class: 'btn' + (ok && !got ? '' : ' gold'), onclick: () => this.nm.again(k, r) }, ok ? '한 번 더' : '다시 하기'), ok && !got ? h('button', { class: 'btn gold', onclick: () => this.nm.shop(k) }, '물건 고르기') : null)));
    this.box.addEventListener('pointerdown', (e) => e.stopPropagation()); this.el.append(this.box); this.game.sfx.play(ok ? 'clear' : 'fail');
  }
  close() { this.el.remove(); }
}

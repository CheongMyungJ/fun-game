// 게임 위에 덮는 안내(재접속, 그래픽 복구, 지원하지 않는 기기). 다른 어떤 창보다 위에 뜬다.
import { h } from './dom.js';
import { mark } from './marks.js';

let el = null;
export function showOverlay({ title, text = '', spin = false, bar = false, buttons = [], dim = true }) {
  if (!el) { el = h('div', { id: 'overlay' }); document.body.appendChild(el); }
  el.className = dim ? 'dim' : '';
  el.replaceChildren(h('div', { class: 'ov-box' },
    spin ? h('i', { class: 'ov-spin', html: mark('tiger') }) : null,
    h('b', null, title),
    text ? h('p', null, text) : null,
    bar ? h('div', { class: 'ov-bar' }, h('i')) : null,
    buttons.length ? h('div', { class: 'ov-btns' }, buttons.map(([label, fn, cls]) => h('button', { class: 'btn small ' + (cls || ''), onclick: fn }, label))) : null));
}
export function hideOverlay() { if (el) { el.remove(); el = null; } }

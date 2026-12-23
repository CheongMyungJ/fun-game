// 한 글자씩 나오는 말. { el, more, say(글), finish(), done, stop() }
import { h } from './dom.js';

const SPEED = 34;       // 한 초에 나오는 글자 수
export function typing(cls = 'tk-text') {
  const said = h('span'), rest = h('span', { class: 'tk-rest' }), more = h('i', { class: 'tk-next' });
  let full = '', at = 0, raf = 0, last = 0;
  const paint = () => { said.textContent = full.slice(0, at | 0); rest.textContent = full.slice(at | 0); more.classList.toggle('on', at >= full.length); };
  const step = (t) => {
    raf = 0;
    if (at >= full.length) return;
    at = Math.min(full.length, at + Math.max(0, Math.min(0.1, (t - last) / 1000)) * SPEED); last = t;
    paint();
    if (at < full.length) raf = requestAnimationFrame(step);
  };
  return {
    el: h('p', { class: cls }, said, rest), more,
    say(t) { if (t === full) return; full = t; at = 0; last = performance.now(); paint(); if (!raf) raf = requestAnimationFrame(step); },
    finish() { if (at < full.length) { at = full.length; paint(); } },
    get done() { return at >= full.length; },
    stop() { cancelAnimationFrame(raf); raf = 0; at = full.length; },
  };
}

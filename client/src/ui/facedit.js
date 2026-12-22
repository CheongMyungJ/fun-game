// 생김새 고르기: 왼쪽에 내 캐릭터, 오른쪽에 고를 거리. 캐릭터를 만들 때와 침선장에게서 함께 쓴다.
//   const ed = faceEditor({ classId, seed, code, look: (부호, 맨머리로) => 모습 글, onChange(부호) }); 상자.appendChild(ed.el); … ed.destroy()
import './facedit.css';
import { FACE_PARTS, FACE_GROUPS, parseFace, encodeFace, defaultFace, randomFace } from '@shared/face.js';
import { SWATCH, HEIGHT_CM } from '../models/custom.js';
import { DressView } from './dressview.js';
import { h } from './dom.js';
import { mark } from './marks.js';

export const startCode = (classId, seed, code) => code || encodeFace(defaultFace(classId, (seed | 0) >>> 0));

export function faceEditor({ classId, seed, code, look, onChange }) {
  let f = parseFace(code) || defaultFace(classId, seed), group = 'face', timer = 0;
  const view = new DressView(classId, seed), tabsEl = h('div', { class: 'fe-tabs', role: 'tablist' }), listEl = h('div', { class: 'fe-list scroll' }), tag = h('span', { class: 'fe-tag' });
  const chips = new Map();       // 항목 id → { btns, val }

  // 얼굴과 머리를 고를 때는 모자와 복면을 벗고 본다
  const show = () => { timer = 0; view.show(look(encodeFace(f), group !== 'body'), 'fe_' + group); };
  const later = () => { clearTimeout(timer); timer = setTimeout(show, 16); };
  const cm = () => HEIGHT_CM[f.sex][f.tall] + 'cm';
  function sync() {
    for (const [id, c] of chips) {
      c.btns.forEach((b, i) => { b.classList.toggle('on', i === f[id]); b.setAttribute('aria-checked', i === f[id]); });
      c.val.textContent = id === 'tall' ? cm() : FACE_PARTS.find((p) => p.id === id).opts[f[id]];
    }
    tag.textContent = `${f.sex ? '여자' : '남자'} · ${cm()}`;
  }
  function set(next) { f = next; sync(); later(); onChange?.(encodeFace(f)); }
  function row(p) {
    const colors = SWATCH[p.id], val = h('small', null);
    const btns = p.opts.map((name, i) => h('button', {
      type: 'button', class: colors ? 'fe-sw' : p.id === 'tall' ? 'fe-tall' : 'fe-chip', role: 'radio', 'aria-label': `${p.name} ${name}`, style: colors ? { background: colors[i] } : p.id === 'tall' ? { '--k': i } : null,
      onclick: () => { if (f[p.id] !== i) set({ ...f, [p.id]: i }); },
    }, colors ? null : p.id === 'tall' ? h('i') : name));
    chips.set(p.id, { btns, val });
    return h('div', { class: 'fe-row' }, h('div', { class: 'fe-lab' }, h('b', null, p.name), val), h('div', { class: 'fe-opts', role: 'radiogroup', 'aria-label': p.name }, btns));
  }
  function draw() {
    tabsEl.replaceChildren(...FACE_GROUPS.map(([id, name]) => h('button', { type: 'button', role: 'tab', class: id === group ? 'on' : '', 'aria-selected': id === group, onclick: () => { if (id !== group) { group = id; draw(); later(); } } }, name)));
    chips.clear();
    listEl.replaceChildren(...FACE_PARTS.filter((p) => p.group === group).map(row));
    listEl.dataset.scroll = 'fe-' + group; listEl.scrollTop = 0;
    sync();
  }
  draw(); show();
  const el = h('div', { class: 'fe' },
    h('div', { class: 'fe-stage' }, view.el, tag,
      h('div', { class: 'fe-quick' },
        h('button', { type: 'button', class: 'btn small', onclick: () => set(randomFace(f)) }, h('i', { html: mark('dice') }), '아무렇게나'),
        h('button', { type: 'button', class: 'btn small', onclick: () => set(parseFace(startCode(classId, seed, code))) }, '처음 모습'))),
    h('div', { class: 'fe-side' }, tabsEl, listEl));
  return { el, code: () => encodeFace(f), destroy() { clearTimeout(timer); view.destroy(); } };
}

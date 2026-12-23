// 생김새 고르기: 왼쪽에 내 캐릭터, 오른쪽에 고를 거리. 캐릭터를 만들 때와 침선장에게서 함께 쓴다.
//   const ed = faceEditor({ classId, seed, code, look: (부호, 맨머리로) => 모습 글, onChange(부호) }); 상자.appendChild(ed.el); … ed.destroy()
// 추천 모습·핏줄·머리 모양은 내 얼굴에 얹은 작은 사진으로, 색은 동그라미로, 크기와 길이는 막대로 고른다.
import './facedit.css';
import { FACE_PARTS, STEPS, PRESETS, usePreset, withKin, parseFace, encodeFace, defaultFace, randomFace } from '@shared/face.js';
import { SWATCH, HEIGHT_CM } from '../models/custom.js';
import { DressView } from './dressview.js';
import { facePic } from './portrait.js';
import { h } from './dom.js';
import { mark } from './marks.js';

export const startCode = (classId, seed, code) => code || encodeFace(defaultFace(classId, (seed | 0) >>> 0));

const PART = Object.fromEntries(FACE_PARTS.map((p) => [p.id, p]));
// 갈래마다 보여 줄 차례. 막대끼리는 한데 모여 두 줄로 놓인다
const TABS = [
  ['pick', '추천', ['sex']],
  ['kin', '핏줄', ['kin', 'ink']],
  ['face', '얼굴', ['imp', 'head', 'jaw', 'chin', 'cheek', 'nose', 'lipW', 'mouth', 'brow', 'mark', 'beard']],
  ['eye', '눈', ['eye', 'eyeC', 'eye2', 'eyeS', 'eyeT', 'eyeG', 'eyeY']],
  ['hair', '머리', ['hair', 'bang', 'hairC', 'tip', 'streak']],
  ['body', '몸', ['sex', 'shape', 'tall', 'sho', 'wai', 'mus', 'fat', 'lim', 'skin']],
];
const NOTE = { kin: '귀와 뿔, 꼬리는 겉모습일 뿐이고 능력치는 모두 같습니다.' };
const PICS = { kin: 1, hair: 1, imp: 1 };       // 사진으로 고르는 항목

export function faceEditor({ classId, seed, code, look, onChange }) {
  let f = parseFace(code) || defaultFace(classId, seed), group = 'pick', whole = false, timer = 0;
  const view = new DressView(classId, seed), tabsEl = h('div', { class: 'fe-tabs', role: 'tablist' }), listEl = h('div', { class: 'fe-list scroll' }), tag = h('span', { class: 'fe-tag' });
  const wholeBtn = h('button', { type: 'button', class: 'btn small fe-whole', onclick: () => { whole = !whole; sync(); later(); } });
  let rows = [];       // 지금 갈래의 줄마다 { sync() }

  // 얼굴과 머리를 고를 때는 모자와 복면을 벗고 본다
  const show = () => { timer = 0; view.show(look(encodeFace(f), group !== 'body'), whole ? 'fe_body' : 'fe_' + group); };
  const later = () => { clearTimeout(timer); timer = setTimeout(show, 16); };
  const cm = () => HEIGHT_CM[f.sex][f.tall] + 'cm';
  const pic = (g) => facePic(classId, look(encodeFace(g), true), seed);
  function sync() {
    for (const r of rows) r.sync();
    wholeBtn.textContent = whole ? '가까이' : '온몸'; wholeBtn.hidden = group === 'body';
    tag.textContent = `${f.sex ? '여자' : '남자'} · ${cm()}`;
  }
  function set(next) { f = next; sync(); later(); onChange?.(encodeFace(f)); }
  const put = (id, v) => { if (f[id] === v) return; set(id === 'kin' ? withKin(f, v) : { ...f, [id]: v }); if (id === 'sex' && group === 'pick') draw(true); };

  // 여럿 가운데 하나
  function choice(p) {
    const colors = SWATCH[p.id], pics = PICS[p.id], tall = p.id === 'tall', val = h('small', null);
    const btns = p.opts.map((name, i) => h('button', {
      type: 'button', class: colors ? 'fe-sw' + (colors[i] ? '' : ' none') : pics ? 'fe-pic' : tall ? 'fe-tall' : 'fe-chip', role: 'radio', 'aria-label': `${p.name} ${name}`,
      style: colors?.[i] ? { background: colors[i] } : tall ? { '--k': i } : null, onclick: () => put(p.id, i),
    }, colors ? null : tall ? h('i') : pics ? [pic(p.id === 'kin' ? withKin(f, i) : { ...f, [p.id]: i }), h('span', null, name)] : name));
    rows.push({ sync() { btns.forEach((b, i) => { b.classList.toggle('on', i === f[p.id]); b.setAttribute('aria-checked', i === f[p.id]); }); val.textContent = tall ? cm() : pics ? '' : p.opts[f[p.id]]; } });
    return h('div', { class: 'fe-row' + (p.opts.length === 2 ? ' line' : '') }, h('div', { class: 'fe-lab' }, h('b', null, p.name), val), h('div', { class: 'fe-opts' + (pics ? p.opts.length < 6 ? ' pics five' : ' pics six' : ''), role: 'radiogroup', 'aria-label': p.name }, btns));
  }
  // 양쪽으로 미는 막대. 이름을 누르면 가운데로 돌아온다
  const word = (p, v) => (v ? `${p.ends[v > 0 ? 1 : 0]} ${Math.abs(v)}` : '보통');
  function slide(p) {
    const val = h('small', null), input = h('input', { type: 'range', min: -STEPS, max: STEPS, step: 1, 'aria-label': p.name, oninput: () => put(p.id, +input.value) });
    rows.push({ sync() { const v = f[p.id]; input.value = v; input.setAttribute('aria-valuetext', word(p, v)); val.textContent = word(p, v); } });
    return h('div', { class: 'fe-slide' }, h('button', { type: 'button', class: 'fe-lab', 'aria-label': `${p.name} 가운데로`, onclick: () => put(p.id, 0) }, h('b', null, p.name), val), input);
  }
  function presets() {
    const btns = PRESETS.map((p, i) => h('button', { type: 'button', class: 'fe-pic', 'aria-label': `추천 모습 ${p.name}`, onclick: () => set(usePreset(f, i)) }, pic(usePreset(f, i)), h('span', null, p.name)));
    rows.push({ sync() { const now = encodeFace(f); btns.forEach((b, i) => b.classList.toggle('on', encodeFace(usePreset(f, i)) === now)); } });
    return h('div', { class: 'fe-row' }, h('div', { class: 'fe-lab' }, h('b', null, '추천 모습'), h('small', null, '고른 뒤 다른 칸에서 마음대로 고치세요')), h('div', { class: 'fe-opts pics five' }, btns));
  }

  function draw(keep) {
    tabsEl.replaceChildren(...TABS.map(([id, name]) => h('button', { type: 'button', role: 'tab', class: id === group ? 'on' : '', 'aria-selected': id === group, onclick: () => { if (id !== group) { group = id; draw(); later(); } } }, name)));
    rows = [];
    const out = [], [, , ids] = TABS.find(([id]) => id === group);
    let grid = null;
    for (const id of ids) {
      const p = PART[id];
      if (!p.ends) { grid = null; out.push(choice(p)); continue; }
      if (!grid) out.push(grid = h('div', { class: 'fe-row fe-slides' }));
      grid.appendChild(slide(p));
    }
    if (group === 'pick') out.push(presets());
    if (NOTE[group]) out.push(h('p', { class: 'fe-note' }, NOTE[group]));
    const top = keep ? listEl.scrollTop : 0;
    listEl.replaceChildren(...out);
    listEl.dataset.scroll = 'fe-' + group; listEl.scrollTop = top;
    sync();
  }
  draw(); show();
  const el = h('div', { class: 'fe' },
    h('div', { class: 'fe-stage' }, view.el, tag, wholeBtn,
      h('div', { class: 'fe-quick' },
        h('button', { type: 'button', class: 'btn small', onclick: () => set(randomFace(f)) }, h('i', { html: mark('dice') }), '아무렇게나'),
        h('button', { type: 'button', class: 'btn small', onclick: () => set(parseFace(startCode(classId, seed, code))) }, '처음 모습'))),
    h('div', { class: 'fe-side' }, tabsEl, listEl));
  return { el, code: () => encodeFace(f), destroy() { clearTimeout(timer); view.destroy(); } };
}

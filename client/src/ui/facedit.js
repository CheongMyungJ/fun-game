// 꾸미기: 온 화면이 거울이 되고, 오른쪽 판에서 갈래마다 고르고 밀어 빚는다. 캐릭터를 만들 때와 침선장에게서 함께 쓴다.
//   const ed = openFaceRoom({ classId, seed, code, look: (부호, 맨머리로) => 모습 글, title, done: '이 모습으로', ok(부호, 화면), back(부호), draft: 하다 만 모습을 간직할 이름, clothes: [[이름, look], …] }); … ed.close()
import './facedit.css';
import { FACE_PARTS, HAIR_KINDS, TOUCH, FINE, POS, DECALS, DECAL_MAX, PRESETS, usePreset, FACE_TYPES, useType, plainFace, withKin, parseFace, encodeFace, firstFace, randomFace, kindred, refine, renewFace } from '@shared/face.js';
import { SWATCH, HEIGHT_CM, OWNS, hexOf, codeOf } from '../models/custom.js';
import { decalIcon, DECAL_COLOR } from '../models/decal.js';
import { FaceStage, LIGHTS } from './facestage.js';
import { axis } from './facehandles.js';
import { facePic } from './portrait.js';
import { load, store } from '../state.js';
import { h } from './dom.js';
import { mark } from './marks.js';

export const startCode = (classId, seed, code) => code || encodeFace(firstFace(classId, (seed | 0) >>> 0));
let openNow = 0;
export const faceRoomOpen = () => openNow > 0;

const PART = Object.fromEntries(FACE_PARTS.map((p) => [p.id, p])), DP = ['k', 'x', 'y', 's', 'a', 'r', 'm', 'c'];
// 갈래 → 부위(무대가 보는 자리의 이름, 이름, 보일 것). 글자는 항목, 배열은 [색 항목, 정해진 색 항목]
const TABS = [
  ['pick', '추천', [['pick', '추천', ['@preset']], ['photo', '사진 보고 맞추기', ['@photo']], ['pick', '닮은 얼굴', ['@kindred']]]],
  ['kin', '핏줄', [['kin', '핏줄', ['kin', '@kinnote']]]],
  ['face', '얼굴', [
    ['face', '전체', ['imp', 'head', 'rHw', 'rHh', 'rHd', 'hdS', 'rFt', 'rSx', 'rAg']], ['temple', '이마', ['rFh', 'fhW', 'fhZ', 'rTm', 'rBo']], ['cheek', '볼·광대', ['ckW', 'ckY', 'ckZ', 'rKi', 'xcheek', 'chZ', 'rLa']],
    ['jaw', '턱선', ['xjaw', 'rJc', 'rJl', 'jwY', 'rNd']], ['chin', '턱 끝', ['xchin', 'cnW', 'rCt', 'cnZ', 'rPg']], ['nose', '코', ['xnose', 'nsY', 'nsW', 'nsU', 'nsT', 'nbZ', 'nbH']],
    ['mouth', '입', ['mouth', 'xlipW', 'mtY', 'lpC', 'lpU', 'lpL', 'lpB', 'lpZ', 'rMd', 'rPl']],
    ['brow', '눈썹', ['brow', 'bwY', 'bwG', 'bwL', 'bwT', 'bwA', 'bwC', 'bwD', ['cBw']]], ['ear', '귀', ['erS', 'erP', 'erO', 'rEl', 'rEy']], ['skew', '좌우 다르게', ['yBr', 'yEy', 'yEs', 'yCk', 'yNo', 'yMo', 'yJw']],
    ['flesh', '살결', ['rFl', 'rGl', 'rFk']], ['beard', '점·수염', ['mark', 'beard', 'bdD', 'bdL']], ['touch', '손끝으로', ['@touch']]]],
  ['eye', '눈', [['shape', '눈매', ['eye', 'xeyeS', 'eyW', 'eyH', 'xeyeT', 'xeyeG', 'xeyeY', 'rEz']], ['corner', '눈꼬리', ['rEc', 'rEa', 'eyI', 'rEd', 'rEb']], ['lid', '눈꺼풀', ['crA', 'crH', 'rE1', 'rE2', 'rE3', 'eyP', 'eyZ', 'eyL', 'bgA', 'rEh']], ['iris', '눈동자', [['cE1', 'eyeC'], ['cE2', 'eye2'], 'irM', 'hlM', 'irS', 'puS', 'irY', 'rIw']], ['lash', '속눈썹', ['lsL', 'lsD', 'laT']]]],
  ['make', '화장', [['m_eye', '눈화장', ['mkS', 'mkSa', ['cSh']]], ['m_line', '눈매', ['mkL', ['cLn']]], ['m_blush', '볼', ['mkB', 'mkBa', ['cBl']]], ['m_lip', '입술', ['mkP', 'mkPa', ['cLp']]]]],
  ['deco', '무늬', [['stamp', '찍는 무늬', ['@stamp']], ['ink', '문신', ['ink', ['cIk']]]]],
  ['hair', '머리', [['style', '모양', ['@hair']], ['bang', '앞머리', ['@own', 'bang', 'hrB', 'hrH']], ['len', '길이·숱', ['hrL', 'hrS', 'hrV', 'hrW', 'hrG']], ['tint', '색', [['cHr', 'hairC'], ['cTp', 'tip'], ['cSt', 'streak']]]]],
  ['body', '몸', [['shape_b', '체형', ['sex', 'tall', 'shape', 'xmus', 'xfat']], ['upper', '윗몸', ['xsho', 'shY', 'cst', 'nkT', 'nkL', 'amT', 'amL', 'hnS']], ['lower', '아랫몸', ['xwai', 'hpW', 'thT', 'cfT', 'lgL', 'ftS']], ['skin', '피부', [['cSk', 'skin']]]]],
  ['vault', '보관함', [['vault', '보관함', ['@vault']]]],
];
const PICS = { kin: 'face', hair: 'hair', bang: 'face', imp: 'face', head: 'face', eye: 'eye', brow: 'brow', mouth: 'mouth', beard: 'near', mark: 'face', ink: 'face', irM: 'iris', hlM: 'iris', mkS: 'eye', mkL: 'eye', mkB: 'cheek', mkP: 'mouth' };       // 내 얼굴에 얹은 작은 사진으로 고르는 항목과 찍는 자리
// 정해진 색이 없는 항목에 내놓는 색
const QUICK = {
  cSh: ['#b4606c', '#8a4a8a', '#5a3a6a', '#c8743a', '#3a6aa0', '#2f8a7a', '#c03a4a', '#d8b04a', '#4a4450', '#f0c8d8'], cLn: ['#1c181c', '#4a2c22', '#7a1f2c', '#5a2a7a', '#1f4a8a', '#1f6a5a', '#c8a03a', '#f4f4fa'],
  cBl: ['#f08a7a', '#e85a5a', '#f07aa8', '#e8894a', '#b46aa0', '#a85a4a', '#d02a3a'], cLp: ['#d0404a', '#b02038', '#e8707a', '#f08a7a', '#c8602f', '#8a2a5a', '#5a1f3a', '#e07ab0', '#7a4a3a', '#3a2a4a'],
  cBw: ['#2b2734', '#5a3a2a', '#8a5a34', '#b98a3e', '#a9b2c2', '#e9e6ee', '#8a3a24', '#2c5cae', '#7a3f9e', '#e88aa8'], cIk: ['#1c1c24', '#b02030', '#2a5ab8', '#1f8a7a', '#7a3ab0', '#e0a030', '#e87aa0', '#f4f4fa'],
  deco: ['#1c1c24', '#d02a3a', '#f07aa8', '#f0a030', '#f2d84a', '#4ab86a', '#2fb0b8', '#3a7ae0', '#8a5ae0', '#ffffff'],
};
const ALBUM = 'tigerhill.faces', MAX = 12;
const album = () => { try { return JSON.parse(load(ALBUM) || '[]').map((c) => renewFace(c, 'swordsman')).filter(Boolean).slice(0, MAX); } catch { return []; } };
const FACES = [['', '본디'], ['smile', '웃음'], ['bright', '환한 웃음'], ['wink', '눈짓'], ['joy', '기쁨'], ['proud', '뿌듯'], ['wow', '놀람'], ['sad', '슬픔'], ['angry', '화남'], ['doze', '졸음']];
const ACTS = [['', '서 있기'], ['walk', '걷기'], ['run', '달리기'], ['wave', '손 흔들기'], ['bow', '인사'], ['fold', '팔짱'], ['dance', '덩실춤'], ['spin', '빙글춤']];
const shown = (v) => (v > 0 ? '+' : '') + Math.round((v / FINE) * 100);
const ic = (name) => h('i', { html: mark(name) });

export function openFaceRoom({ classId, seed, code, look, title, done = '이 모습으로', note, ok, back, draft, clothes }) {
  const base = refine(parseFace(renewFace(code, classId)) || firstFace(classId, seed)), start = encodeFace(base);
  let f = base, tab = 'pick', sub = {}, rows = [], held = null, from = null, slot = -1, wear = 0, pop = null, closed = false, kinsN = 0, kins = null, kinK = 1;
  let past = [start], at = 0;
  // 하다 만 모습: 접속이 끊기거나 창이 닫혀도 다음에 이어서 한다. 되돌리기를 누르면 처음 모습이 나온다
  const KEEP = draft && 'tigerhill.facedraft.' + draft, left0 = KEEP && renewFace(load(KEEP), classId), kept = left0 && left0 !== start && parseFace(left0); if (kept) { past.push(left0); at = 1; f = kept; }
  const lookOf = (g, bare) => (clothes ? clothes[wear][1] : look)(encodeFace(g), bare);

  // ---------------------------------------------------------- 고치고 되돌리기
  const stage = new FaceStage({
    classId, seed, look: lookOf, pad: () => { const r = side.getBoundingClientRect(), a = root.getBoundingClientRect(); return r.width > a.width * 0.8 ? [0, r.height] : [a.right - r.left, pop && !stage?.wide ? 46 + pop.offsetHeight * 0.7 : 0]; },
    grab: (H) => { from = f; held = H; if (tab === 'face' && stage.region === 'touch') { const i = parseInt(H.y[1], 36); if (i !== spot) { spot = i; draw(true); } } if (H.decal !== undefined && H.decal !== slot) { pickSlot(H.decal); } bubble(); hinted(); },
    drag: (H, dx, dy, dz) => { const g = { ...from }; for (const [ax, d] of [[H.x, dx], [H.y, dy], [H.z, dz]]) { const a = axis(ax); if (a && d) g[a[0]] = Math.max(-FINE, Math.min(FINE, (from[a[0]] | 0) + d * a[1])) || 0; } set(g, true); bubble(); },
    place: (i, x, y) => { set({ ...f, [`d${i}x`]: Math.round((x / 1.05) * POS), [`d${i}y`]: Math.round((y / 1.05) * POS) }, true); },
    drop: () => { held = null; stage.say.classList.remove('on'); commit(); },
    tap: (x, y) => { closePop(); if (stage.region === 'stamp' && slot >= 0 && f[`d${slot}k`]) { set({ ...f, [`d${slot}x`]: Math.round((x / 1.05) * POS), [`d${slot}y`]: Math.round((y / 1.05) * POS) }); } },
  });
  // 끌고 있는 점이 무엇을 얼마나 바꾸는지
  function bubble() {
    const say = (ax, arrow) => { const a = axis(ax); return a && h('span', null, arrow, ' ', PART[a[0]].name, h('b', null, shown(f[a[0]] | 0))); };
    if (!held || held.decal !== undefined) return;
    const deep = held.z && (Math.abs(Math.sin(stage.yaw || 0)) > 0.6 || !held.x);
    stage.say.replaceChildren(h('em', null, held.n), ...[deep ? say(held.z, '↔') : say(held.x, '↔'), say(held.y, '↕')].filter(Boolean)); stage.say.classList.add('on');
  }
  function set(next, live = false) { f = next; stage.set(f, live); for (const r of rows) r(); tag(); if (!live) commit(); }
  function commit() {
    stage.set(f, false); const c = encodeFace(f);
    if (c !== past[at]) { past = past.slice(Math.max(0, at - 60), at + 1); past.push(c); at = past.length - 1; save(c); }
    undoB.disabled = at === 0; redoB.disabled = at === past.length - 1;
  }
  const save = (c) => KEEP && store(KEEP, c === start ? null : c);
  const jump = (d) => { if (!past[at + d]) return; at += d; f = parseFace(past[at]); if (slot >= 0 && !f[`d${slot}k`]) slot = -1; save(past[at]); draw(true); stage.set(f); undoB.disabled = at === 0; redoB.disabled = at === past.length - 1; };
  const put = (id, v) => { if (f[id] !== v) set(id === 'kin' ? withKin(f, v) : { ...f, [id]: v }); };
  const cm = () => HEIGHT_CM[f.sex][f.tall] + 'cm';
  const tag = () => { tagEl.textContent = `${f.sex ? '여자' : '남자'} · ${cm()}`; };

  // ---------------------------------------------------------- 고르는 것들
  const pic = (g, crop) => facePic(classId, lookOf(g, true), seed, crop);
  const lab = (name, val, extra) => h('div', { class: 'fe-lab' }, h('b', null, name), val, extra);
  function choice(p) {
    const crop = PICS[p.id], tall = p.id === 'tall', val = h('small', null);
    const btns = p.opts.map((name, i) => h('button', { type: 'button', class: crop ? 'fe-pic' : tall ? 'fe-tall' : 'fe-chip', role: 'radio', 'aria-label': `${p.name} ${name}`, style: tall ? { '--k': i } : null, onclick: () => put(p.id, i) },
      tall ? h('i') : crop ? [pic(p.id === 'kin' ? withKin(f, i) : { ...f, [p.id]: i }, crop), h('span', null, name)] : name));
    rows.push(() => { btns.forEach((b, i) => { b.classList.toggle('on', i === f[p.id]); b.setAttribute('aria-checked', i === f[p.id]); }); val.textContent = tall ? cm() : ''; });
    return h('div', { class: 'fe-row' + (p.opts.length === 2 ? ' line' : '') }, lab(p.name, val), h('div', { class: 'fe-opts' + (crop ? ' pics' : ''), role: 'radiogroup', 'aria-label': p.name }, btns));
  }
  // 양쪽으로 미는 막대. 숫자를 누르면 가운데로 돌아온다
  function slide(id, { min = -FINE, max = FINE, name = PART[id].name, ends = PART[id].ends, text = shown, zero = 0 } = {}) {
    const val = h('button', { type: 'button', class: 'fe-num', 'aria-label': `${name} 처음대로`, onclick: () => put(id, zero) });
    const input = h('input', { type: 'range', min, max, step: 1, 'aria-label': name, oninput: () => set({ ...f, [id]: +input.value }, true), onchange: commit });
    const step = (d) => h('button', { type: 'button', class: 'fe-step', 'aria-label': `${name} ${d > 0 ? '조금 더' : '조금 덜'}`, onclick: () => put(id, Math.max(min, Math.min(max, (f[id] | 0) + d))) }, d > 0 ? '+' : '−');
    const el = h('div', { class: 'fe-slide' }, h('span', { class: 'fe-name' }, name), step(-1), input, step(1), val);
    rows.push(() => { const v = f[id] | 0; if (+input.value !== v) input.value = v; val.textContent = text(v); val.classList.toggle('on', v !== zero); input.setAttribute('aria-valuetext', ends ? (v ? `${ends[v > 0 ? 1 : 0]} ${Math.abs(v)}` : '가운데') : text(v)); el.classList.toggle('hot', !!held && [held.x, held.y, held.z].some((a) => axis(a)?.[0] === id)); });
    return el;
  }
  // 색: 정해진 색 동그라미와, 색상·진하기·밝기 세 막대로 마음대로 고르는 색
  function paint([id, basic], quick = QUICK[id] || QUICK.deco) {
    const p = PART[id], bp = basic && PART[basic], colors = bp ? SWATCH[basic] : [null, ...quick], val = h('small', null);
    const pick = (i) => (bp ? set({ ...f, [basic]: i, [id]: '' }) : set({ ...f, [id]: i ? codeOf(quick[i - 1]) : '' }));
    const btns = colors.map((c, i) => h('button', { type: 'button', class: 'fe-sw' + (c ? '' : ' none'), style: c ? { background: c } : null, 'aria-label': `${p.name} ${bp ? bp.opts[i] : i ? c : '본디대로'}`, onclick: () => pick(i) }));
    const now = () => f[id] || codeOf(plain(colors[bp ? f[basic] : 0]) || plain(colors[1]) || '#c06070'), own = h('button', { type: 'button', class: 'fe-sw own', 'aria-label': `${p.name} 마음대로`, onclick: () => { open = !open; if (open && !f[id]) return set({ ...f, [id]: now() }); sync(); } });
    let open = !!f[id] && !(quick || []).some((q) => codeOf(q) === f[id]) || !!(bp && f[id]);
    const bars = [['색상', 0], ['진하기', 1], ['밝기', 2]].map(([n, i]) => {
      const input = h('input', { type: 'range', min: 0, max: 35, step: 1, 'aria-label': `${p.name} ${n}`, oninput: () => { const c = [...now()]; c[i] = (+input.value).toString(36); const v = c.join(''); set({ ...f, [id]: v === '000' ? '001' : v }, true); }, onchange: commit });
      return { i, input, el: h('label', { class: 'fe-hue' }, h('span', null, n), input) };
    });
    const box = h('div', { class: 'fe-hues' }, bars.map((b) => b.el));
    const sync = () => {
      const c = now(), [a, b, v] = [...c]; btns.forEach((x, i) => x.classList.toggle('on', bp ? !f[id] && f[basic] === i : i ? f[id] === codeOf(quick[i - 1]) : !f[id])); own.classList.toggle('on', open && !!f[id]); own.style.setProperty('--c', hexOf(c)); box.hidden = !open;
      val.textContent = bp && !f[id] ? bp.opts[f[basic]] : '';
      const T = [Array.from({ length: 13 }, (_, i) => hexOf(Math.min(35, i * 3).toString(36) + (b < '8' ? 'g' : b) + (v < 'c' ? 'p' : v))), [hexOf(a + '0' + v), hexOf(a + 'z' + v)], ['#000000', hexOf(a + b + 'z')]];
      for (const q of bars) { q.input.value = parseInt(c[q.i], 36); q.el.style.setProperty('--g', `linear-gradient(90deg, ${T[q.i].join(', ')})`); }
    };
    rows.push(sync);
    return h('div', { class: 'fe-row' }, lab(p.name, val), h('div', { class: 'fe-opts' }, btns, own), box);
  }
  const plain = (c) => (c ? /#[0-9a-f]{6}/.exec(c)?.[0] : null);

  // ---------------------------------------------------------- 특별한 칸
  // 머리 모양: 갈래를 먼저 고르고 그 안에서 고른다. 처음에는 지금 머리가 든 갈래를 연다
  let kind = -1;
  const hairPics = () => { const p = PART.hair, at = HAIR_KINDS.findIndex(([, l]) => l.includes(f.hair)); if (kind < 0) kind = Math.max(0, at); const L = HAIR_KINDS[kind][1], btns = L.map((i) => h('button', { type: 'button', class: 'fe-pic', role: 'radio', 'aria-label': `${p.name} ${p.opts[i]}`, onclick: () => put('hair', i) }, pic({ ...f, hair: i }, 'hair'), h('span', null, p.opts[i])));
    const tabs = HAIR_KINDS.map(([name, l], i) => h('button', { type: 'button', class: 'fe-chip' + (i === kind ? ' on' : ''), 'aria-pressed': i === kind, onclick: () => { if (kind !== i) { kind = i; draw(); } } }, name, h('small', null, ` ${l.length}`))); rows.push(() => { btns.forEach((b, j) => { b.classList.toggle('on', L[j] === f.hair); b.setAttribute('aria-checked', L[j] === f.hair); }); tabs.forEach((b, i) => b.classList.toggle('used', i !== kind && HAIR_KINDS[i][1].includes(f.hair))); });
    return h('div', { class: 'fe-row' }, h('div', { class: 'fe-opts fe-kinds' }, tabs), h('div', { class: 'fe-opts pics', role: 'radiogroup', 'aria-label': p.name }, btns)); };
  const EXTRA = {
    '@hair': hairPics, '@own': () => { const n = h('p', { class: 'fe-note' }, `'${PART.hair.opts[f.hair]}'은 이마 모양이 정해져 있어서 앞머리를 바꾸어도 그대로입니다. 다른 머리 모양을 고르면 앞머리도 바꿀 수 있습니다.`); n.hidden = !OWNS.includes(f.hair); return n; },
    '@preset': () => {
      const sexes = PART.sex.opts.map((n, i) => h('button', { type: 'button', class: 'fe-chip', onclick: () => { if (f.sex === i) return; const g = { ...f, sex: i }; if (i) g.beard = 0; if (g.hair === (i ? 7 : 6)) g.hair = i ? 6 : 7; set(g); draw(true); } }, n));
      rows.push(() => sexes.forEach((b, i) => b.classList.toggle('on', f.sex === i)));
      const types = FACE_TYPES.map((p, i) => h('button', { type: 'button', class: 'fe-pic', 'aria-label': `얼굴상 ${p.name}`, onclick: () => set(useType(f, i)) }, pic(useType(f, i), 'face'), h('span', null, p.name)));
      rows.push(() => { const now = encodeFace(f); types.forEach((b, i) => b.classList.toggle('on', encodeFace(useType(f, i)) === now)); });
      const btns = PRESETS.map((p, i) => h('button', { type: 'button', class: 'fe-pic', 'aria-label': `추천 모습 ${p.name}`, onclick: () => set(usePreset(f, i)) }, pic(usePreset(f, i)), h('span', null, p.name)));
      rows.push(() => { const now = encodeFace(f); btns.forEach((b, i) => b.classList.toggle('on', encodeFace(usePreset(f, i)) === now)); });
      return [h('div', { class: 'fe-row line' }, lab('성별'), h('div', { class: 'fe-opts' }, sexes), h('button', { type: 'button', class: 'btn small fe-dice', onclick: () => { set(randomFace(f)); draw(true); } }, ic('dice'), '아무렇게나')), h('div', { class: 'fe-lab' }, h('b', null, '얼굴상'), h('small', null, '얼굴과 눈만 바뀝니다')), h('div', { class: 'fe-opts pics' }, types), h('div', { class: 'fe-lab' }, h('b', null, '꾸민 모습'), h('small', null, '머리와 화장까지 바뀝니다')), h('div', { class: 'fe-opts pics' }, btns)];
    },
    '@kindred': () => {
      const box = h('div', { class: 'fe-opts pics four' }), roll = () => { kinsN = encodeFace(f); kins = Array.from({ length: 8 }, () => kindred(f, Math.random, kinK)); fill(); };
      const fill = () => box.replaceChildren(...kins.map((g) => h('button', { type: 'button', class: 'fe-pic', 'aria-label': '닮은 얼굴', onclick: () => { set(g); roll(); } }, pic(g))));
      const ks = [['조금', 0.55], ['보통', 1], ['많이', 1.7]].map(([n, k]) => h('button', { type: 'button', class: 'fe-chip', onclick: () => { kinK = k; roll(); for (const r of rows) r(); } }, n)); rows.push(() => ks.forEach((b, i) => b.classList.toggle('on', kinK === [0.55, 1, 1.7][i])));
      if (!kins || kinsN !== encodeFace(f)) roll(); else fill();
      return [h('div', { class: 'fe-row line' }, lab('변화'), h('div', { class: 'fe-opts' }, ks), h('button', { type: 'button', class: 'btn small fe-dice', onclick: roll }, ic('dice'), '다시')), box, h('p', { class: 'fe-note' }, '마음에 드는 얼굴을 고르면 그 얼굴과 닮은 얼굴이 다시 여덟 나옵니다.')];
    },
    '@kinnote': () => h('p', { class: 'fe-note' }, '귀와 뿔, 꼬리는 겉모습일 뿐이고 능력치는 모두 같습니다.'),
    '@stamp': stampPanel, '@vault': vaultPanel, '@touch': touchPanel, '@photo': photoPanel,
  };
  // 찍는 무늬: 네 개까지. 그림을 고르면 얼굴에 붙고, 얼굴에서 끌거나 눌러 자리를 옮긴다
  function pickSlot(i) { slot = i; stage.sel = i; if (tab === 'deco') draw(true); }
  function stampPanel() {
    const used = [0, 1, 2, 3].filter((i) => f[`d${i}k`]); if (slot >= 0 && !f[`d${slot}k`]) slot = used[0] ?? -1; stage.sel = slot;
    const spot = [[190, -230], [-190, -230], [0, 110], [215, -120]];
    const blank = (i) => Object.fromEntries(DP.map((q) => [`d${i}${q}`, q === 'c' ? '' : 0]));
    const add = (k) => { const free = [0, 1, 2, 3].find((i) => !f[`d${i}k`]); if (slot >= 0) return set({ ...f, [`d${slot}k`]: k }), draw(true); if (free === undefined) return; set({ ...f, ...blank(free), [`d${free}k`]: k, [`d${free}x`]: spot[free][0], [`d${free}y`]: spot[free][1] }); slot = free; stage.sel = slot; draw(true); };
    const chips = Array.from({ length: DECAL_MAX }, (_, i) => { const k = f[`d${i}k`]; return h('button', { type: 'button', class: 'fe-slot' + (i === slot ? ' on' : ''), 'aria-label': k ? `${i + 1}번 무늬 ${DECALS[k]}` : '새 무늬', onclick: () => { slot = k ? (slot === i ? -1 : i) : -1; stage.sel = slot; draw(true); } }, k ? decalIcon(k, 34, hexOf(f[`d${i}c`]) || DECAL_COLOR[k]) : '+'); });
    const grid = h('div', { class: 'fe-stamps' }, DECALS.map((n, k) => !!k && h('button', { type: 'button', class: 'fe-stamp' + (slot >= 0 && f[`d${slot}k`] === k ? ' on' : ''), 'aria-label': n, onclick: () => add(k) }, decalIcon(k, 40, '#eef2fb'))));
    const head = h('div', { class: 'fe-row line' }, lab('붙인 무늬'), h('div', { class: 'fe-opts' }, chips));
    if (slot < 0) return [head, grid, h('p', { class: 'fe-note' }, used.length < DECAL_MAX ? '그림을 누르면 얼굴에 붙습니다. 네 개까지 붙일 수 있습니다.' : '네 자리가 모두 찼습니다. 붙인 무늬를 눌러 고치거나 떼세요.')];
    const d = `d${slot}`, both = h('button', { type: 'button', class: 'fe-chip', onclick: () => put(d + 'm', f[d + 'm'] ? 0 : 1) }, '양쪽에'); rows.push(() => both.classList.toggle('on', !!f[d + 'm']));
    return [head, h('div', { class: 'fe-opts' }, both, h('button', { type: 'button', class: 'fe-chip', onclick: () => { const i = slot; slot = -1; set({ ...f, ...blank(i) }); draw(true); } }, '떼기'), h('span', { class: 'fe-note' }, '얼굴에서 끌어 옮깁니다')),
      slide(d + 's'), slide(d + 'r', { min: 0, max: 35, text: (v) => v * 10 + '°' }), slide(d + 'a'), paint([d + 'c'], QUICK.deco), h('div', { class: 'fe-lab' }, h('b', null, '그림 바꾸기')), grid];
  }
  // 손끝으로: 막대로 못 가는 한 끗을 얼굴 위의 점으로 옮긴다. 점을 누르면 그 자리의 막대가 나온다
  let spot = 3;
  function touchPanel() {
    const all = TOUCH.flatMap((t, i) => 'xyz'.split('').map((q) => `t${i.toString(36)}${q}`)).filter((id) => PART[id]), key = spot.toString(36), some = all.filter((id) => f[id]);
    return [h('p', { class: 'fe-note' }, '얼굴 위의 점을 끌어 옮깁니다. 옆으로 돌려 보며 끌면 앞뒤로 움직입니다.'),
      h('div', { class: 'fe-opts' }, TOUCH.map(([n], i) => h('button', { type: 'button', class: 'fe-chip' + (i === spot ? ' on' : '') + (some.some((id) => id[1] === i.toString(36)) ? ' used' : ''), onclick: () => { spot = i; draw(true); } }, n))),
      ...['x', 'y', 'z'].map((q) => 't' + key + q).filter((id) => PART[id]).map((id) => slide(id, { name: PART[id].name.split(' ').at(-1) })),
      h('button', { type: 'button', class: 'fe-reset', disabled: !some.length, onclick: () => { set({ ...f, ...Object.fromEntries(all.map((id) => [id, 0])) }); draw(true); } }, '옮긴 점을 모두 제자리로')];
  }
  // 사진 보고 맞추기: 사진에서 얼굴 자리를 찾아 막대를 풀어 준다. 사진은 이 기기 안에서만 읽는다(fit/)
  let P = null, FIT = null; const TRY = 3;
  // 고른 후보를 입힌다. all: 머리와 빛깔까지 모두, 아니면 닮은 정도(막대)만
  const wearing = (all) => { const g = P.list[P.at].f, o = { ...(all ? plainFace(f) : f) }; if (all) for (const id of FIT.WORN) o[id] = g[id]; for (const id of FIT.BARS) o[id] = Math.max(-FINE, Math.min(FINE, Math.round(g[id] * P.mix))) || 0; return o; };
  const fresh = () => ({ shots: [], sel: 0, mix: 1, color: true, hair: true, marks: true, alpha: 0.5, busy: 0, err: '', note: '', list: null, at: 0, turn: 0, path: [] });
  const retrace = () => { const q = P?.shots[P.sel]; stage.setTrace(q?.pose ? { cv: q.cv, pose: q.pose, alpha: P.alpha, on: P.on } : null); traceBar.hidden = !q?.pose; traceBar.classList.toggle('on', !!P?.on); traceIn.value = Math.round((P?.alpha ?? 0.5) * 100); };
  function photoPanel() {
    P ||= fresh(); const pickIn = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, onchange: () => { const files = [...pickIn.files]; pickIn.value = ''; if (files.length) addPhotos(files); } });
    const sexes = PART.sex.opts.map((n, i) => h('button', { type: 'button', class: 'fe-chip', onclick: () => { if (f.sex === i || P.busy) return; const g = { ...f, sex: i }; if (i) g.beard = 0; if (g.hair === (i ? 7 : 6)) g.hair = i ? 6 : 7; set(g); if (P.shots.length) fitNow(); else draw(true); } }, n)); rows.push(() => sexes.forEach((b, i) => b.classList.toggle('on', f.sex === i)));
    const who = h('div', { class: 'fe-row line' }, lab('성별'), h('div', { class: 'fe-opts' }, sexes)), bar = h('div', { class: 'fe-load' }, h('i')), says = h('p', { class: 'fe-note' }); P.show = () => { bar.firstChild.style.width = Math.round(P.busy * 100) + '%'; says.textContent = P.step; }; if (P.busy) P.show();
    const err = P.err && h('p', { class: 'fe-err big' }, P.err);
    if (!P.shots.length) return [pickIn, who, h('button', { type: 'button', class: 'fe-drop', disabled: !!P.busy, onclick: () => pickIn.click() }, ic('camera'), h('b', null, '사진 고르기'), h('span', null, '얼굴이 크게 나온 앞모습 한 장이면 됩니다')), P.busy ? bar : null, P.busy ? says : null, err,
      h('p', { class: 'fe-note' }, '비스듬한 얼굴과 옆얼굴 사진을 함께 고르면 턱과 코를 더 잘 읽습니다(세 장까지). 웃지 않는 사진이 좋습니다.'), h('p', { class: 'fe-note' }, `사진은 이 기기 안에서만 읽고 어디로도 보내지 않으며, 이 화면을 나가면 지워집니다. 얼굴 찾는 도구(${FIT?.FIND_MB || 8}MB)를 처음 한 번 받습니다.`)].filter(Boolean);
    const shots = P.shots.map((q, i) => { const c = h('canvas', { width: 128, height: 128 }); c.getContext('2d').drawImage(q.cv, 40, 40, q.cv.width - 80, q.cv.height - 80, 0, 0, 128, 128); return h('div', { class: 'fe-keep' }, h('button', { type: 'button', class: 'fe-pic' + (i === P.sel ? ' on' : ''), 'aria-label': `사진 ${i + 1} 겹쳐 보기`, onclick: () => { P.sel = i; retrace(); draw(true); } }, c), h('button', { type: 'button', class: 'fe-del', disabled: !!P.busy, 'aria-label': `사진 ${i + 1} 빼기`, onclick: () => { P.shots.splice(i, 1); P.sel = 0; if (P.shots.length) fitNow(); else { P = fresh(); retrace(); draw(); } } }, '×')); });
    if (P.shots.length < TRY) shots.push(h('button', { type: 'button', class: 'fe-pic plus', disabled: !!P.busy, onclick: () => pickIn.click() }, '+', h('span', null, '사진 더하기')));
    const val = h('button', { type: 'button', class: 'fe-num on', 'aria-label': '닮은 정도 처음대로', onclick: () => { P.mix = 1; input.value = 100; val.textContent = '100%'; set(wearing()); } }, Math.round(P.mix * 100) + '%'), input = h('input', { type: 'range', min: 0, max: 150, step: 5, value: P.mix * 100, 'aria-label': '닮은 정도', disabled: !P.list, oninput: () => { P.mix = +input.value / 100; val.textContent = input.value + '%'; set(wearing(), true); }, onchange: commit });
    const also = (id, name) => h('button', { type: 'button', class: 'fe-chip' + (P[id] ? ' on' : ''), 'aria-pressed': P[id], disabled: !!P.busy, onclick: () => { P[id] = !P[id]; if (P.S) deal(P.how, P.turn, P.at, { stay: true }); } }, name);
    // 후보 넷: 사진 곁에 놓고 제일 닮은 것을 고른다. 고른 것에서 다시 넷을 내어 조금씩 다듬는다
    const deals = P.list && h('div', { class: 'fe-deal' }, h('div', { class: 'fe-shot' }, (() => { const q = P.shots[P.sel], c = h('canvas', { width: 220, height: 220 }); c.getContext('2d').drawImage(q.cv, 60, 40, q.cv.width - 120, q.cv.height - 120, 0, 0, 220, 220); return c; })(), h('span', null, '사진')),
      h('div', { class: 'fe-opts pics two' }, P.list.map((q, i) => h('button', { type: 'button', class: 'fe-pic' + (i === P.at ? ' on' : ''), 'aria-pressed': i === P.at, disabled: !!P.busy, onclick: () => { P.at = i; P.mix = 1; set(wearing(true)); draw(true); } }, pic(q.f, 'near'), h('span', null, q.name)))));
    const more = P.list && h('div', { class: 'fe-opts' }, h('button', { type: 'button', class: 'btn small fe-more', disabled: !!P.busy, onclick: () => { P.path.push([P.how, P.turn, P.at]); deal(P.list[P.at].how, P.turn + 1, 0); } }, '고른 얼굴에서 더 다듬기'), P.turn ? h('button', { type: 'button', class: 'fe-chip', disabled: !!P.busy, onclick: () => { const q = P.path.pop(); if (q) deal(...q); } }, '앞 후보로') : null);
    // 앞모습만으로는 묶은 자리나 뒷모습을 알 수 없다. 사진과 가까운 머리를 늘어놓고 바로 고르게 한다
    const near = P.hair && P.S?.hair?.list, hairs = P.list && near ? h('div', { class: 'fe-row' }, lab('사진과 가까운 머리'), h('div', { class: 'fe-opts pics three' }, near.map((q, i) => { const on = P.list[P.at].how.hair === i; return h('button', { type: 'button', class: 'fe-pic' + (on ? ' on' : ''), 'aria-pressed': on, disabled: !!P.busy, onclick: () => { if (!on) deal({ ...P.list[P.at].how, hair: i }, P.turn, 0, { stay: true }); } }, pic({ ...f, ...FIT.dress(P.S.hair, i) }, 'hair'), h('span', null, PART.hair.opts[q.hair])); }))) : null;
    const mine = [who, h('div', { class: 'fe-opts pics four' }, shots)], wait = P.busy ? [bar, says] : [], warn = P.note && !P.busy ? h('p', { class: 'fe-note warn' }, P.note) : null;
    if (!P.list) return [pickIn, ...mine, ...wait, err].filter(Boolean);
    return [pickIn, err, h('p', { class: 'fe-note' }, P.turn ? '더 닮은 쪽을 고르세요. 갈수록 조금씩 바뀝니다.' : '사진과 제일 닮은 얼굴을 고르세요.'), deals, ...(P.busy ? wait : [more]), warn,
      h('div', { class: 'fe-slide' }, h('span', { class: 'fe-name' }, '닮은 정도'), input, val), h('div', { class: 'fe-opts' }, also('hair', '머리 모양도'), also('color', '살빛·머리빛도'), also('marks', f.sex ? '점도' : '수염·점도')), hairs, ...mine, h('div', { class: 'fe-opts' }, h('button', { type: 'button', class: 'fe-chip', disabled: !!P.busy, onclick: () => fitNow() }, '처음부터 다시 맞추기')),
      h('p', { class: 'fe-note' }, "만화 얼굴이라 사진과 똑같아지지는 않고, 얼굴선과 눈매, 쌍꺼풀, 눈썹, 입, 머리 모양과 빛깔, 수염과 점처럼 그 사람다운 점을 옮깁니다. 묶은 머리는 앞모습만으로 알기 어려우니 다르면 '사진과 가까운 머리'나 '머리'에서 골라 주세요. 왼쪽 아래 '사진'을 누르면 사진을 겹쳐 놓고 마저 다듬을 수 있습니다."), h('p', { class: 'fe-note' }, '남의 사진은 허락을 받고 쓰고, 그 사람인 척하지 말아 주세요.')].filter(Boolean);
  }
  const step = (v, t) => { P.busy = Math.max(0.01, v); P.step = t || P.step || ''; P.show?.(); };
  async function openFit() { if (FIT) return FIT; const [a, b] = await Promise.all([import('../fit/index.js'), import('../fit/find.js')]); return (FIT = { ...a, ...b }); }
  async function addPhotos(files) {
    if (P.busy) return; const me = P, room = TRY - P.shots.length; P.err = P.note = ''; step(0.01, '얼굴 찾는 도구를 받고 있습니다'); draw(true);
    try {
      const F = await openFit(), finder = await F.openFinder((v) => step(v * 0.5, '얼굴 찾는 도구를 받고 있습니다')).catch((e) => { throw Object.assign(e, { say: '얼굴 찾는 도구를 받지 못했습니다. 인터넷 연결을 살피고 다시 해 주세요.' }); }); let miss = 0; if (closed || P !== me) return;
      for (const file of files.slice(0, room)) { step(0.55, '사진에서 얼굴을 찾고 있습니다'); await new Promise((r) => setTimeout(r, 30)); let q = null; try { q = F.cropFace(finder, await F.readPhoto(file)); } catch (e) { console.warn('사진을 읽지 못함', e); } if (q) P.shots.push(q); else miss++; }
      if (miss) P.err = P.shots.length ? `얼굴을 찾지 못한 사진 ${miss}장은 뺐습니다.` : '사진에서 얼굴을 찾지 못했습니다. 얼굴이 크고 밝게 나온 사진으로 해 보세요.'; if (closed) return; if (P.shots.length) await fitNow(true); else { P.busy = 0; draw(true); }
    } catch (e) { console.error('사진 맞추기 실패', e); if (closed) return; P.busy = 0; P.err = e.say || '사진을 읽지 못했습니다. 다른 사진으로 해 보세요.'; draw(true); }
  }
  async function fitNow(go) {
    if (P.busy && !go) return; const me = P; P.err = go ? P.err : ''; step(0.6, '얼굴을 재고 있습니다'); draw(true);
    try {
      const F = await openFit(), finder = await F.openFinder(), base = plainFace(f); if (P.base) for (const id of F.WORN) if (/^(h|c|bang|beard|bd[DL]|tip|streak|d\d)/.test(id)) base[id] = P.base[id]; if (base.hair === (f.sex ? 7 : 6)) base.hair = f.sex ? 6 : 7; P.base = base;       // 머리와 빛깔, 수염과 무늬는 사진을 맞추기 전의 것을 간직한다
      const S = await F.study({ finder, views: P.shots, f: base, tell: (v) => step(0.6 + v * 0.25) }); if (closed || P !== me) return; P.S = S;
      P.shots.forEach((q, i) => { q.pose = S.poses[i]; }); P.sel = Math.min(P.sel, P.shots.length - 1); P.on = false; P.path = []; P.mix = 1;
      P.note = P.shots.some((q) => q.px < 110) ? '얼굴이 작게 나온 사진이라 덜 닮을 수 있습니다. 더 크게 나온 사진이 있으면 바꿔 보세요.' : S.mood > 0.45 ? '웃는 사진이라 입가가 조금 다를 수 있습니다. 덤덤한 사진을 더하면 나아집니다.' : ''; await deal(F.PLAIN, 0, 0, { go: true });
    } catch (e) { console.error('사진 맞추기 실패', e); if (closed) return; P.busy = 0; P.err = '맞추지 못했습니다. 다른 사진으로 해 보세요.'; draw(true); }
  }
  // 후보 넷을 빚어 늘어놓는다. how: 바탕이 되는 고르기, turn: 몇 번째 다듬기인가, at: 골라 둘 것
  async function deal(how, turn, at = 0, { go, stay } = {}) {
    if (P.busy && !go) return; const me = P, F = FIT, L = []; step(0.86, '닮은 얼굴 넷을 빚고 있습니다'); draw(true);
    try { for (const [name, h1] of F.four(P.S, how, turn, P.hair)) { await new Promise((r) => setTimeout(r, 0)); if (closed || P !== me) return; L.push({ name, how: h1, f: F.carve(P.S, { ...P.base, sex: f.sex }, h1, { color: P.color, hair: P.hair, marks: P.marks }) }); step(0.86 + L.length * 0.035); } } catch (e) { console.error('얼굴을 빚지 못함', e); P.err = '맞추지 못했습니다. 다른 사진으로 해 보세요.'; P.busy = 0; draw(true); return; }
    P.list = L; P.how = how; P.turn = turn; P.at = Math.min(at, L.length - 1); P.busy = 0; set(wearing(true)); retrace(); draw(stay);
  }
  // 보관함: 이 기기에 열두 모습까지. 부호를 복사해 다른 사람과 나눌 수도 있다
  function vaultPanel() {
    const list = album(), save = (a) => { store(ALBUM, JSON.stringify(a.slice(0, MAX))); draw(true); }, err = h('small', { class: 'fe-err' });
    const field = h('input', { type: 'text', class: 'fe-code', placeholder: '받은 부호 붙여 넣기', autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', 'aria-label': '생김새 부호' });
    const tell = (t) => { err.textContent = t; };
    const use = () => { const m = parseFace(renewFace(field.value.trim().toLowerCase().replace(/^범[:-]/, ''), classId)); if (!m) return tell('부호가 맞지 않습니다. 빠진 글자가 없는지 살펴보세요.'); set(refine(m)); field.value = ''; tell('부호대로 바꾸었습니다.'); };
    const copy = async () => { const t = '범-' + encodeFace(f); try { await navigator.clipboard.writeText(t); tell('부호를 복사했습니다. 친구에게 보내 보세요.'); } catch { field.value = t; field.select(); tell('부호를 적어 두었습니다. 길게 눌러 복사하세요.'); } };
    return [h('div', { class: 'fe-row line' }, lab('간직한 모습', h('small', null, `${list.length} / ${MAX}`)), h('button', { type: 'button', class: 'btn small fe-dice', disabled: list.length >= MAX || list.includes(encodeFace(f)), onclick: () => save([encodeFace(f), ...list]) }, ic('check'), '지금 모습 간직하기')),
      list.length ? h('div', { class: 'fe-opts pics four' }, list.map((c, i) => h('div', { class: 'fe-keep' }, h('button', { type: 'button', class: 'fe-pic' + (c === encodeFace(f) ? ' on' : ''), 'aria-label': `간직한 모습 ${i + 1}`, onclick: () => { set(parseFace(c)); draw(true); } }, pic(parseFace(c))), h('button', { type: 'button', class: 'fe-del', 'aria-label': `간직한 모습 ${i + 1} 버리기`, onclick: () => save(list.filter((_, j) => j !== i)) }, '×')))) : h('p', { class: 'fe-note' }, '마음에 드는 모습을 간직해 두면 다른 캐릭터를 만들 때도 꺼내 쓸 수 있습니다.'),
      h('div', { class: 'fe-row' }, lab('부호로 나누기'), h('div', { class: 'fe-share' }, h('button', { type: 'button', class: 'btn small', onclick: copy }, '내 부호 복사'), field, h('button', { type: 'button', class: 'btn small', onclick: use }, '입히기')), err)];
  }

  // ---------------------------------------------------------- 판 그리기
  const rail = h('div', { class: 'fe-rail scroll', role: 'tablist' }), subs = h('div', { class: 'fe-subs scroll' }), list = h('div', { class: 'fe-list scroll' });
  const partsOf = (id) => TABS.find(([q]) => q === id)[2];
  function draw(keep) {
    const P = partsOf(tab), at0 = Math.min(sub[tab] || 0, P.length - 1), [region, , ids] = P[at0];
    rail.replaceChildren(...TABS.map(([id, name]) => h('button', { type: 'button', role: 'tab', class: id === tab ? 'on' : '', 'aria-selected': id === tab, onclick: () => { if (id !== tab) { tab = id; kind = -1; closePop(); draw(); } } }, name)));
    subs.hidden = P.length < 2; subs.replaceChildren(...P.map(([, name], i) => h('button', { type: 'button', class: i === at0 ? 'on' : '', onclick: () => { if (i !== at0) { sub[tab] = i; kind = -1; draw(); } } }, name)));
    rows = []; const out = [], sl = ids.filter((id) => typeof id === 'string' && PART[id]?.ends);
    for (const id of ids) {
      if (Array.isArray(id)) out.push(paint(id)); else if (id[0] === '@') out.push(EXTRA[id]()); else if (PART[id].ends) out.push(slide(id)); else out.push(choice(PART[id]));
    }
    if (sl.length > 1) out.push(h('button', { type: 'button', class: 'fe-reset', onclick: () => set({ ...f, ...Object.fromEntries(sl.map((id) => [id, 0])) }) }, '이 부위 막대를 모두 가운데로'));
    const top = keep ? list.scrollTop : 0; list.replaceChildren(...out.flat()); list.scrollTop = top;
    if (!keep) subs.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'center' });
    for (const r of rows) r(); stage.focus(region); liftEl.hidden = !(stage.lifted && !stage.wide); bare();
  }
  // 얼굴과 머리를 고를 때는 모자와 복면을 벗고 본다. 몸을 고를 때는 입은 대로
  let hat = false;
  const bare = () => { const b = !hat && tab !== 'body' && !stage.wide; if (b !== stage.bare || wear !== bare.wear) { stage.bare = b; bare.wear = wear; stage.set(f, false, true); } };

  // ---------------------------------------------------------- 무대 위의 단추
  const tool = (icon, name, on) => h('button', { type: 'button', class: 'fr-tool', 'aria-label': name, title: name, onclick: on }, ic(icon));
  const closePop = () => { pop?.remove(); pop = null; };
  const popup = (id, build) => { const was = pop?.dataset.id; closePop(); if (was === id) return; pop = h('div', { class: 'fr-pop', 'data-id': id }, build()); left.appendChild(pop); };
  const chips = (listed, now, go) => { const bs = listed.map(([v, n]) => h('button', { type: 'button', class: 'fe-chip' + (v === now ? ' on' : ''), onclick: () => { bs.forEach((b, i) => b.classList.toggle('on', listed[i][0] === v)); go(v); } }, n)); return h('div', { class: 'fe-opts' }, bs); };
  const undoB = tool('fr_undo', '되돌리기', () => jump(-1)), redoB = tool('fr_redo', '다시 하기', () => jump(1)); undoB.disabled = !at; redoB.disabled = true;
  const cmp = h('button', { type: 'button', class: 'fr-tool', 'aria-label': '처음 모습과 견주기(누르고 있기)', title: '누르고 있으면 처음 모습' }, ic('fr_compare'));
  cmp.addEventListener('pointerdown', (e) => { cmp.setPointerCapture?.(e.pointerId); cmp.classList.add('on'); stage.compare(base); }); for (const k of ['pointerup', 'pointercancel']) cmp.addEventListener(k, () => { cmp.classList.remove('on'); stage.compare(null); });
  const dotsB = tool('fr_hand', '손으로 빚는 점', () => { stage.points = !stage.points; dotsB.classList.toggle('on', stage.points); }); dotsB.classList.add('on');
  const wideB = tool('fr_whole', '온몸 보기', () => { stage.whole(!stage.wide); wideB.classList.toggle('on', stage.wide); bare(); });
  const moodB = tool('emote', '표정과 동작', () => popup('mood', () => [h('b', null, '표정'), chips(FACES, stage.expr, (v) => stage.setExpr(v)), h('b', null, '동작'), chips(ACTS, stage.act, (v) => { stage.setAct(v); if (v && !stage.wide) wideB.click(); })]));
  const lightB = tool('sun', '빛', () => popup('light', () => [h('b', null, '빛'), chips(LIGHTS.map((l) => [l.id, l.n]), stage.light.id, (v) => { stage.lights(LIGHTS.find((l) => l.id === v)); root.dataset.light = v; })]));
  const wearB = tool('s_head', '차림', () => popup('wear', () => [h('b', null, '모자와 복면'), chips([[false, '벗고 보기'], [true, '쓰고 보기']], hat, (v) => { hat = v; bare(); }), h('b', null, '머리카락'), chips([[false, '그대로'], [true, '걷고 보기']], stage.lifted, (v) => { stage.lift = v; stage.set(f, false, true); }), ...(clothes?.length > 1 ? [h('b', null, '옷 입혀 보기'), chips(clothes.map(([n], i) => [i, n]), wear, (v) => { wear = v; bare(); })] : [])]));

  const liftEl = h('span', { class: 'fr-lift' }, '머리카락을 걷고 봅니다'), tagEl = h('span', { class: 'fr-tag' }), hint = h('div', { class: 'fr-hint' }, '점을 잡고 끌면 그 자리가 빚어집니다. 빈 곳을 끌면 돌아가고, 두 손가락으로 당겨 봅니다.');
  const hinted = () => { if (hint.isConnected) { hint.remove(); store('tigerhill.facehint', '1'); } };
  const traceIn = h('input', { type: 'range', min: 0, max: 100, step: 1, 'aria-label': '사진 짙기', oninput: () => { P.alpha = +traceIn.value / 100; if (P.alpha > 0 && !P.on) P.on = true; retrace(); } });
  const traceBar = h('div', { class: 'fr-trace', hidden: true }, h('button', { type: 'button', 'aria-label': '사진 겹쳐 보기', onclick: () => { P.on = !P.on; retrace(); } }, ic('camera'), '사진'), traceIn);
  const left = h('div', { class: 'fr-left' }, h('div', { class: 'fr-top' }, h('button', { type: 'button', class: 'btn small fr-back', onclick: () => leave() }, '뒤로'), h('div', { class: 'fr-title' }, h('b', null, title), tagEl), liftEl), h('div', { class: 'fr-tools' }, undoB, redoB, cmp, dotsB, wideB, moodB, lightB, wearB), traceBar);
  const okB = h('button', { type: 'button', class: 'btn primary fr-ok', onclick: () => ok(encodeFace(f), room) }, done);
  const side = h('div', { class: 'fr-side' }, rail, h('div', { class: 'fr-pane' }, subs, list, h('div', { class: 'fr-foot' }, note && h('small', null, note), okB)));
  const root = h('div', { class: 'fr', 'data-light': 'day' }, stage.el, left, side);
  if (!load('tigerhill.facehint')) { left.appendChild(hint); setTimeout(() => hint.remove(), 9000); }
  left.addEventListener('click', (e) => { if (pop && !e.target.closest('.fr-pop, .fr-tools')) closePop(); });
  const leave = () => { const c = encodeFace(f); room.close(); back?.(c); };
  const room = { el: root, code: () => encodeFace(f), okB, stage, close() { if (closed) return; closed = true; openNow--; stage.destroy(); root.remove(); }, finish() { if (KEEP) store(KEEP, null); room.close(); } };
  openNow++; document.body.appendChild(root); stage.f = f; tag(); draw(); stage.set(f, false, true);
  return room;
}

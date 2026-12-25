// 미리내의 건물과 물건: 달배, 별쇠 대장간, 별자리 소의 외양간, 별등, 떨어진 별, 별 구멍 새긴 고인돌, 직녀의 베틀, 삼족오의 둥지, 밤의 구멍.
// structures.js 의 도구로 짓고 BUILD 에 보탠다(자리는 shared/world.js)
import * as THREE from 'three';
import { Builder, WHITE_UV, shade as shadeRaw } from './util.js';
import { hash3, limb, blade, leafCanopy, Cards, LEAF, rockBlob } from './propkit.js';
import { C, BUILD, Part, addRoof, podium } from './structures.js';
import { sheet, chimneySmoke } from './village.js';
import './dusk.js';          // 해거름의 초가를 이어받는다
import { STARS } from '../../../shared/stars.js';

const PI = Math.PI, TAU = PI * 2, shade = (c, k) => shadeRaw(c, k, 0.5), rnd = (i, s = 1) => hash3(i, s, 23, 71);
const mixc = (a, b, k) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), Math.max(0, Math.min(1, k))).getHexString();
const NAVY = '#39427e', NAVYL = '#5e6cb4', NAVYD = '#262c5c', SILVER = '#c9cfe6', PALE = '#eef0fc', GOLD = '#ffc94a', GLOW = '#e08a1c', LILAC = '#a06aff', SLAB0 = '#5c6080', SLAB1 = '#a9aec8';

// 빛나는 것은 밤에 두 배로 밝아져 하얗게 날아가기 쉽다. 그래서 면마다 짙고 옅은 빛깔을 번갈아 칠해 각이 살아 있게 한다
const TONE = { gold: ['#b9620e', '#f0a02a'], blue: ['#1f3fae', '#4f86e8'], lilac: ['#4c22a8', '#8a5ae0'], sun: ['#c8400c', '#f58a1e'] };
function facet(g, tone, seed = 0) {      // 삼각형마다 한 빛깔
  const h = g.index ? g.toNonIndexed() : g, n = h.attributes.position.count, col = new Float32Array(n * 3), a = new THREE.Color(tone[0]), b = new THREE.Color(tone[1]), c = new THREE.Color();
  for (let i = 0; i < n; i += 3) { c.copy(a).lerp(b, [0.15, 0.9, 0.5, 1, 0.3, 0.7][(i / 3 + seed) % 6]); for (let k = 0; k < 3; k++) col.set([c.r, c.g, c.b], (i + k) * 3); }
  h.setAttribute('color', new THREE.BufferAttribute(col, 3)); h.deleteAttribute('uv'); h.setIndex([...Array(n).keys()]); h.computeVertexNormals(); return h;
}
const gem = (B, r, tone, o, seed) => B.add(facet(new THREE.OctahedronGeometry(r, 0), TONE[tone], seed), null, o);
// 다섯 모 별(두께 있는 판). tone 을 주면 결마다 빛깔을 달리 칠한다
export function starShape(r, d = 0.3, k = 0.46, n = 5, tone = null) {
  const P = [], I = [], C2 = [], at = (i) => { const a = (i / (n * 2)) * TAU, q = i % 2 ? r * k : r; return [Math.sin(a) * q, Math.cos(a) * q, 0]; }, c = tone && TONE[tone].map((x) => new THREE.Color(x));
  for (let i = 0; i < n * 2; i++) for (const s of [1, -1]) { const o = P.length / 3, z = [0, 0, s * r * d]; P.push(...z, ...(s > 0 ? at(i + 1) : at(i)), ...(s > 0 ? at(i) : at(i + 1))); I.push(o, o + 1, o + 2); if (c) for (let q = 0; q < 3; q++) { const e = c[i % 2]; C2.push(e.r, e.g, e.b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); if (c) g.setAttribute('color', new THREE.Float32BufferAttribute(C2, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
// col: 색 또는 TONE 이름
const star = (B, r, col, x, y, z, rot, o = {}) => { const t = TONE[col] ? col : null; B.add(starShape(r, o.d, o.k, 5, t), t ? null : col, { pos: [x, y, z], rot: rot || [0, 0, 0], order: 'YXZ' }); };
// 밝은 점들을 잇는 별자리(가는 빛줄기 + 별). pts [[x, y, z]…], lines [[i, j]…]
function constel(P, pts, lines, r = 0.05, col = 'gold', lc = '#3a5ab8') {
  for (const [a, b] of lines) P.K.Lm.tube(P.p(...pts[a]), P.p(...pts[b]), 0.012, 0.012, 4, lc);
  for (const [i, q] of pts.entries()) P.K.Lm.add(starShape(r * (1 + rnd(i) * 0.5), 0.35, 0.46, 5, col), null, { pos: P.p(...q), rot: [0, P.yaw, rnd(i, 3)] });
}
// 별 초롱: 종이를 바른 다섯 모 별. 살은 어둡고 속은 노랗게 비친다
function starLamp(P, x, y, z, r = 0.24, yaw = 0, col = 'gold') {
  const p = P.p(x, y, z); P.K.Lm.add(starShape(r, 0.42, 0.52, 5, col), null, { pos: p, rot: [0, P.yaw + yaw, 0], order: 'YXZ' });
  P.det(NAVYD, 0.02, 0.16, 0.02, x, y + r + 0.08, z); P.K.D.orb(0.035, GOLD, { pos: P.p(x, y + r + 0.01, z) }, 6, 4);
  for (const s of [-1, 0, 1]) P.det(s ? LILAC : '#7fb8ff', 0.018, 0.16, 0.018, x + s * 0.035, y - r * 0.9, z);
}

// ---------------------------------------------------------------- 달배: 초승달을 그대로 띄운 배. 겉은 분화구가 파인 달 껍질, 속은 달빛이 고여 환하다
BUILD.moonboat = (K) => {
  const P = new Part(K), B = K.B, R = 3.9, T = 1.42;
  const at = (t) => { const a = t * T; return [Math.sin(a) * R * 1.02, R - Math.cos(a) * R + 0.25, a]; };
  const wide = (t) => 1.42 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 2.6)), 0.72), deep = (t) => 0.98 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 2.2)), 0.6);
  const skin = (k) => (u, v) => { const t = v * 2 - 1, [z, y, a] = at(t), f = (u - 0.5) * PI * 1.02, w = wide(t) * k + 0.03, d = deep(t) * (k < 1 ? k * 0.72 : 1), x = Math.sin(f) * w, q = Math.cos(f) * d; return [x, y - Math.cos(a) * q + (k < 1 ? 0.02 : 0), z + Math.sin(a) * q]; };
  const pits = [[0.34, 0.42, 0.055], [0.62, 0.3, 0.075], [0.3, 0.66, 0.07], [0.7, 0.6, 0.05], [0.55, 0.78, 0.045], [0.42, 0.24, 0.04], [0.74, 0.42, 0.035], [0.22, 0.5, 0.04]];
  sheet(B, skin(1), 18, 30, (u, v) => { let c = 0; for (const [a, b, r] of pits) { const d = Math.hypot((u - a) * 0.9, (v - b) * 2.2) / (r * 1.6); if (d < 1) c = Math.max(c, d < 0.72 ? 0.85 : 0.2); } return mixc(mixc('#f3e4b4', '#fffbe8', Math.sin(u * PI)), '#c9ae78', c); }, () => WHITE_UV);
  sheet(K.Lm, skin(0.86), 12, 22, (u, v) => mixc('#6a4614', '#c08a2c', Math.sin(v * PI) * 0.8), () => WHITE_UV, true);
  // 뱃전: 은빛 테
  for (const s of [0.004, 0.996]) { let p = null; for (let i = 0; i <= 26; i++) { const q = skin(1.0)(s, i / 26); if (p) B.tube(p, q, 0.055, 0.055, 6, SILVER); p = q; } }
  // 앉을 자리와 노, 이물에 건 별 초롱
  for (const z of [-1.5, 0.1, 1.7]) { const y = at(z / 4)[1] - 0.12; P.box('#7a6a9c', wide(z / 4) * 1.72, 0.09, 0.42, 0, y, z); P.box('#a294c8', wide(z / 4) * 1.72, 0.03, 0.36, 0, y + 0.06, z); }
  B.tube([1.15, 0.6, -2.1], [2.0, 2.3, -3.3], 0.05, 0.045, 7, C.woodL); P.box(C.wood, 0.3, 0.9, 0.05, 0.95, 0.22, -1.86, [0.5, 0, -0.45]);
  for (const s of [1, -1]) { const [z, y] = at(s * 0.985); star(K.Lm, 0.24, 'gold', 0, y + 0.02, z, [0, PI / 2, 0], { d: 0.4 }); }
  { const [z, y] = at(0.9); B.tube([0, y, z], [0, y + 0.95, z + 0.1], 0.035, 0.03, 6, NAVYD); B.tube([0, y + 0.95, z + 0.1], [0, y + 1.0, z - 0.55], 0.03, 0.02, 6, NAVYD); starLamp(P, 0, y + 0.62, z - 0.52, 0.22, PI / 2); }
  // 깔고 앉는 구름 방석
  for (let i = 0; i < 6; i++) P.orb(['#ffffff', '#e6e0ff', '#ffe8f4'][i % 3], 0.2 + rnd(i) * 0.08, (i % 2 ? 0.42 : -0.42) + rnd(i, 2) * 0.2, 0.34 + (i % 3) * 0.02, -0.7 + i * 0.32, [1.2, 0.6, 1.1], 9, 6);
};

// ---------------------------------------------------------------- 별쇠 대장간: 떨어진 별을 화덕에 넣어 그 불로 벼린다. 앞은 +z
BUILD.starforge = (K) => {
  const P = new Part(K), B = K.B, L = K.Lm;
  podium(P, 4.2, 0.22, 3.1, 0, 0, SLAB0, '#8b90ae');
  for (const x of [-1.85, 1.85]) for (const z of [-1.2, 1.25]) { P.cyl(NAVYD, 0.1, 0.12, z < 0 ? 2.7 : 2.35, 8, x, 0.22 + (z < 0 ? 1.35 : 1.17), z); P.cyl(SLAB1, 0.19, 0.22, 0.14, 8, x, 0.28, z); }
  addRoof(K, { tex: 'tile', a: 2.65, b: 2.1, z: 0.02, y0: 2.52, rise: 1.15, prof: 1.3, lift: 0.4, sx: 8, sz: 6, color: NAVY, color2: NAVYL, edge: '#8f9ada', under: '#6a5a8a', ridge: SILVER });
  star(L, 0.34, 'gold', 0, 3.95, 0.02, null, { d: 0.4 }); B.cyl(0.03, 0.04, 0.4, 6, SILVER, { pos: [0, 3.62, 0.02] });
  // 화덕: 둥근 돌가마 속에 별 한 조각이 이글거린다
  P.wall(SLAB0, 1.6, 1.9, 1.05, 1.15, -0.75, 0.22, -0.62); P.orb(SLAB0, 0.95, -0.75, 1.3, -0.62, [1.02, 0.95, 0.66], 12, 8, { color2: SLAB1 }); P.cyl(SLAB0, 0.22, 0.34, 1.5, 9, -0.75, 2.5, -0.78);
  P.det('#1a1838', 0.86, 0.72, 0.05, -0.75, 1.0, -0.02); for (let i = 0; i < 9; i++) { const a = PI * (i / 8); P.box(i % 2 ? SLAB1 : '#8c92b4', 0.2, 0.17, 0.14, -0.75 + Math.cos(a) * 0.53, 1.12 + Math.sin(a) * 0.46, 0.0, [0, 0, a + PI / 2]); }
  star(L, 0.36, 'blue', -0.75, 1.02, 0.06, [0, 0, 0.3], { d: 0.6 }); for (let i = 0; i < 7; i++) L.orb(0.07, i % 2 ? '#2f5ad0' : '#6a3cd0', { pos: [-1.05 + i * 0.1, 0.72 + (i % 2) * 0.05, 0.05], scale: [1.1, 0.7, 1] }, 6, 4);
  chimneySmoke(P, -0.75, 3.7, -0.78);
  // 풀무, 모루(별똥 덩이), 벼리던 칼
  P.box('#7c6a9a', 0.6, 0.62, 0.9, -1.78, 0.62, 0.36); P.box(NAVYD, 0.66, 0.07, 0.96, -1.78, 0.96, 0.36); P.tube(C.woodL, [-1.78, 0.72, 0.8], [-1.78, 0.82, 1.42], 0.035, 0.035, 6); P.box(C.woodL, 0.3, 0.05, 0.05, -1.78, 0.82, 1.44);
  P.cyl('#5a4a70', 0.3, 0.34, 0.5, 9, 0.62, 0.47, 0.62); rockBlob(B, { p: [0.62, 0.86, 0.62], r: 0.34, s: [1.35, 0.55, 0.9], detail: 1, seed: 7, cuts: 7, c0: '#2c2e4c', c1: '#8088b4', moss: null });
  P.box('#dfe8ff', 0.12, 0.03, 0.95, 0.62, 1.07, 0.62, [0, 0.9, 0]); L.box(0.1, 0.035, 0.42, '#3a7ae0', { pos: [0.78, 1.075, 0.74], rot: [0, 0.9, 0] }); P.tube(C.woodL, [0.2, 1.07, 0.32], [0.05, 1.07, 0.2], 0.035, 0.035, 6);
  P.tube(C.woodL, [0.98, 1.05, 0.42], [1.4, 1.2, 0.2], 0.03, 0.03, 6); P.box('#4a4e74', 0.16, 0.16, 0.3, 0.98, 1.1, 0.46, [0, 0.6, 0]);
  // 뒷벽에 건 연장과 별쇠 덩이, 물통
  P.box('#544a78', 1.9, 0.09, 0.09, 0.95, 1.95, -1.12); for (let i = 0; i < 5; i++) { P.det(SILVER, 0.05, 0.5 + (i % 2) * 0.14, 0.04, 0.2 + i * 0.36, 1.62, -1.08); P.K.D.orb(0.07, i % 2 ? '#9aa4d8' : '#dfe4f8', { pos: P.p(0.2 + i * 0.36, 1.34 - (i % 2) * 0.1, -1.08), scale: [1.3, 0.7, 0.5] }, 7, 5); }
  P.box('#5a4a70', 1.5, 0.5, 0.55, 1.05, 0.48, -0.8); for (let i = 0; i < 7; i++) B.add(new THREE.OctahedronGeometry(0.13 + rnd(i) * 0.05, 0), i % 3 ? '#aebcf0' : '#ffe08a', { pos: [0.5 + (i % 4) * 0.33, 0.82 + (i > 3 ? 0.13 : 0), -0.86 + (i % 2) * 0.16], rot: [i, i * 2, 0], flat: true, color2: '#ffffff' });
  P.cyl('#6a5a8a', 0.34, 0.28, 0.5, 11, 1.62, 0.47, 0.85).cyl('#7a8ad0', 0.29, 0.29, 0.02, 11, 1.62, 0.7, 0.85);
  for (const x of [-1.2, 1.2]) starLamp(P, x, 2.12, 1.5, 0.19);
};

// ---------------------------------------------------------------- 별자리 소의 외양간
BUILD.oxstall = (K) => {
  const P = new Part(K), B = K.B;
  for (const x of [-2.2, 0, 2.2]) for (const z of [-1.4, 1.25]) { P.tube('#6a5a8c', [x, 0, z], [x, z < 0 ? 2.75 : 2.3, z], 0.1, 0.085, 7); P.cyl(SLAB1, 0.18, 0.2, 0.12, 8, x, 0.06, z); }
  P.box('#4b4676', 4.5, 1.9, 0.12, 0, 1.0, -1.42); for (let i = 0; i < 9; i++) P.det('#3b3764', 0.04, 1.88, 0.02, -2.0 + i * 0.5, 1.0, -1.35);
  for (const s of [1, -1]) { P.box('#544e80', 0.1, 1.0, 2.6, s * 2.22, 0.55, -0.1); P.box('#7a70a8', 0.14, 0.09, 2.7, s * 2.22, 1.08, -0.1); }
  addRoof(K, { tex: 'thatch', a: 2.95, b: 2.15, z: -0.05, y0: 2.45, rise: 1.25, round: 3.2, sx: 8, sz: 7, thick: 0.3, color: '#9c93cc', color2: '#ddd8f6', edge: '#8a80bc', under: '#6a5a8c' });
  // 뒷벽의 소 별자리
  constel(P, [[-1.5, 1.35, -1.33], [-1.15, 1.55, -1.33], [-0.8, 1.35, -1.33], [-1.2, 1.12, -1.33], [-0.1, 1.32, -1.33], [0.75, 1.38, -1.33], [1.1, 1.18, -1.33], [-0.55, 0.7, -1.33], [0.7, 0.66, -1.33], [-1.62, 1.72, -1.33], [-0.72, 1.74, -1.33]], [[0, 1], [1, 2], [2, 3], [3, 0], [2, 4], [4, 5], [5, 6], [2, 7], [5, 8], [0, 9], [2, 10]], 0.055);
  // 구유에 담은 별풀, 물통, 짚, 소 방울과 멍에
  P.box('#6a5a8c', 1.9, 0.12, 0.62, -0.95, 0.5, -0.7).box('#8074ac', 1.9, 0.3, 0.09, -0.95, 0.68, -0.38).box('#8074ac', 1.9, 0.3, 0.09, -0.95, 0.68, -1.02); for (const x of [-1.7, -0.2]) P.box('#544e80', 0.12, 0.5, 0.6, x, 0.25, -0.7);
  for (let i = 0; i < 18; i++) { const x = -1.75 + (i % 9) * 0.2; blade(B, [x, 0.62, -0.7 + (i % 2) * 0.16 - 0.08], [Math.sin(i * 2.1) * 0.5, 1, Math.cos(i * 1.7) * 0.5], 0.42, 0.06, '#4f94a8', '#c8fff0', { bow: 0.35, thin: 0.3 }); }
  P.cyl('#7a6ca4', 0.36, 0.3, 0.46, 11, 0.7, 0.24, -0.86).cyl('#6a86e0', 0.31, 0.31, 0.02, 11, 0.7, 0.45, -0.86);
  for (let i = 0; i < 15; i++) { const a = i * 2.4, r = 0.3 + (i % 5) * 0.22; P.det(i % 2 ? '#d8cff4' : '#b4a8dc', 0.5, 0.03, 0.06, 1.1 + Math.cos(a) * r, 0.03 + (i % 3) * 0.02, 0.2 + Math.sin(a) * r * 0.7, [0, a, 0]); }
  B.sweep([{ p: P.p(1.0, 1.72, 1.36), r: 0.06, col: '#8a6a4a' }, { p: P.p(1.3, 1.98, 1.36), r: 0.07, col: '#a8845c' }, { p: P.p(1.6, 1.72, 1.36), r: 0.06, col: '#8a6a4a' }], { seg: 7 }); P.K.D.orb(0.09, GOLD, { pos: P.p(1.3, 1.62, 1.38), scale: [1, 1.15, 1] }, 9, 7);
  for (const x of [-1.1, 1.1]) starLamp(P, x, 1.92, 1.5, 0.19);
};

// ---------------------------------------------------------------- 별등: 은빛 장대 끝에 별 초롱 하나. 여울목과 쉼터 어귀에 선다
BUILD.starpost = (K) => {
  const P = new Part(K), B = K.B;
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; P.rock(0.19, Math.cos(a) * 0.24, 0.08, Math.sin(a) * 0.24, [1, 0.8, 1], 40 + i, SLAB0, SLAB1); }
  limb(B, [[0, -0.1, 0, 0.1], [0.02, 1.0, 0, 0.075], [-0.03, 2.1, 0, 0.065], [0.06, 2.95, 0, 0.055], [0.34, 3.28, 0, 0.045], [0.66, 3.18, 0, 0.03]], { seg: 7, c0: '#7a80ac', c1: PALE, cap: 'round' });
  P.det(LILAC, 0.17, 0.1, 0.17, 0, 1.7, 0); for (const [y, c] of [[1.46, '#7fb8ff'], [1.36, '#ffd0ec'], [1.5, '#ffe9a0']].map((q, i) => [q[0], q[1], i])) P.det(c, 0.05, 0.42, 0.015, 0.02 + (y - 1.44) * 0.9, y, 0.095, [0, 0, (y - 1.44) * 2]);
  starLamp(P, 0.66, 2.72, 0, 0.32);
};

// ---------------------------------------------------------------- 떨어진 별: 검게 그을린 껍데기가 갈라지고 속에서 금빛 결정이 솟았다
BUILD.fallenstar = (K, v = 0) => {
  const B = K.B, L = K.Lm, rot = v * 2.1, cr = [[0, 0.95, 0, 0.62, 0.1, 0.12, 1.95], [0.55, 0.66, 0.1, 0.4, 0.2, -0.62, 1.8], [-0.5, 0.62, 0.22, 0.38, 0.35, 0.66, 1.75], [0.08, 0.6, -0.55, 0.36, -0.7, 0.05, 1.7], [0.1, 0.55, 0.6, 0.32, 0.75, 0, 1.7], [-0.36, 0.42, -0.42, 0.26, -0.6, 0.5, 1.6]];
  for (const [n, [x, y, z, r, rx, rz, sy]] of cr.slice(0, 6 - (v === 2 ? 1 : 0)).entries()) { const c = Math.cos(rot), q = Math.sin(rot); gem(L, r, v === 1 ? 'blue' : 'gold', { pos: [x * c + z * q, y, -x * q + z * c], rot: [rx, rot, rz], scale: [0.72, sy, 0.72], order: 'YXZ' }, n); }
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + v, r = 0.95 + rnd(i, v) * 0.22; rockBlob(B, { p: [Math.cos(a) * r, 0.16 + rnd(i, 3 + v) * 0.18, Math.sin(a) * r], r: 0.36 + rnd(i, 5) * 0.14, s: [1.1, 0.85, 0.9], detail: 0.5, seed: 30 + i + v * 11, cuts: 6, c0: '#1f1a34', c1: '#6a5f90', moss: null }); }
  for (let i = 0; i < 7; i++) { const a = i * 2.4 + v, r = 1.4 + rnd(i, 7) * 0.7; gem(L, 0.07 + rnd(i, 8) * 0.06, v === 1 ? 'blue' : 'gold', { pos: [Math.cos(a) * r, 0.1, Math.sin(a) * r], rot: [i, i, 0] }, i); }
};

// ---------------------------------------------------------------- 고인돌: 굄돌 둘에 얹힌 큰 덮개돌. 윗면과 앞면에 북두칠성 모양의 별 구멍을 쪼아 두었고, 제 몫의 별만 빛난다
BUILD.dolmen = (K, v = 0) => {
  const P = new Part(K), B = K.B;
  const slab = (p, r, s, rot, seed) => { const o = { p: [0, 0, 0], r, s, detail: 1, seed, cuts: 9, c0: SLAB0, c1: SLAB1, moss: '#6f98a8' }; const b = new Builder(null, { uv: true }); rockBlob(b, o); B.add(b.build(), null, { pos: p, rot, order: 'YXZ', keepUV: true }); };
  slab([-1.35, 0.85, 0], 1.0, [0.42, 1.25, 1.3], [0, 0.08, 0.05], 11 + v); slab([1.35, 0.8, 0.05], 1.0, [0.4, 1.2, 1.25], [0, -0.1, -0.06], 31 + v); slab([0, 0.55, -0.95], 0.8, [1.35, 0.85, 0.32], [0.1, 0, 0], 51 + v);
  slab([0, 2.12, 0], 1.45, [1.75, 0.4, 1.3], [0.02, v * 0.4, 0.03], 71 + v);
  for (let i = 0; i < 6; i++) { const a = i * 1.1 + v, r = 2.1 + rnd(i, v) * 0.5; P.rock(0.16 + rnd(i, 2) * 0.14, Math.cos(a) * r, 0.06, Math.sin(a) * r * 0.8, [1, 0.7, 1], 90 + i + v, SLAB0, SLAB1); }
  // 별 구멍: 앞 옆면(+z)과 뒤 옆면에
  for (const s of [1, -1]) for (const [i, q] of STARS.entries()) {
    const x = (q.at[0] - 0.15) * 0.92 * s, y = 2.1 + (q.at[1] - 0.34) * 0.62, z = s * (1.62 - Math.abs(x) * 0.22), on = i === v;
    (on ? K.Lm : K.D).orb(on ? 0.13 : 0.085, on ? GLOW : '#3a3c5c', { pos: [x, y, z], scale: [1, 1, 0.5], color2: on ? '#ffc050' : '#4a4e74' }, 9, 6);
    if (on) for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; K.Lm.tube([x + Math.cos(a) * 0.19, y + Math.sin(a) * 0.19, z], [x + Math.cos(a) * (k % 2 ? 0.27 : 0.36), y + Math.sin(a) * (k % 2 ? 0.27 : 0.36), z - s * 0.02], 0.016, 0.004, 4, '#e09a2c'); }
  }
  // 앞에 놓은 밥그릇과 촛불, 매어 둔 흰 천
  P.box(SLAB1, 0.9, 0.12, 0.5, 0, 0.1, 1.75); P.cyl('#e8e4f4', 0.13, 0.09, 0.1, 10, -0.18, 0.2, 1.75); P.K.D.orb(0.11, '#ffffff', { pos: P.p(-0.18, 0.26, 1.75), scale: [1, 0.6, 1] }, 8, 5); P.cyl('#f0e8ff', 0.04, 0.05, 0.18, 7, 0.22, 0.25, 1.75); K.Lm.orb(0.05, '#e0701c', { pos: [0.22, 0.4, 1.75], scale: [0.8, 1.5, 0.8], color2: '#ffb83c' }, 6, 5);
};

// ---------------------------------------------------------------- 직녀의 베틀: 집채만 한 베틀에 별빛 날실을 걸고 은하를 짠다. 앞은 +z
BUILD.greatloom = (K) => {
  const P = new Part(K), B = K.B, L = K.Lm, w = '#8a6aa8', wd = '#5c4680', wl = '#c0a4dc';
  for (const s of [1, -1]) {
    limb(B, [[s * 3.25, -0.1, -1.1, 0.26], [s * 3.2, 1.6, -1.05, 0.2], [s * 3.22, 3.3, -0.95, 0.18], [s * 3.3, 4.7, -0.7, 0.14], [s * 3.1, 5.2, -0.35, 0.08]], { seg: 8, c0: wd, c1: wl, cap: 'round' });
    limb(B, [[s * 3.3, -0.1, 1.2, 0.22], [s * 3.22, 1.2, 1.1, 0.17], [s * 3.25, 2.3, 0.9, 0.12]], { seg: 8, c0: wd, c1: w, cap: 'round' });
    P.box(w, 0.24, 0.26, 2.6, s * 3.24, 0.5, 0.05); P.box(w, 0.2, 0.22, 2.3, s * 3.24, 1.75, 0.0);
    star(B, 0.34, GOLD, s * 3.22, 3.0, -0.72, [0, 0, 0.2], { d: 0.25 });
  }
  const roll = (y, z, r, c) => B.tube([-3.35, y, z], [3.35, y, z], r, r, 12, c); roll(4.3, -0.82, 0.24, wl); roll(1.95, 0.98, 0.2, wl); roll(3.0, -0.35, 0.07, wd); roll(2.72, 0.1, 0.07, wd);
  for (const s of [1, -1]) for (const [y, z, r] of [[4.3, -0.82, 0.36], [1.95, 0.98, 0.3]]) B.cyl(r, r, 0.14, 14, wd, { pos: [s * 3.02, y, z], rot: [0, 0, PI / 2] });
  // 날실: 위에서 앞으로 쏟아지는 빛줄기
  for (let i = 0; i < 38; i++) { const x = -2.8 + (i / 37) * 5.6, c = ['#3a54c0', '#b88a3a', '#6a3cb0', '#3a90b8'][i % 4]; L.tube([x, 4.18, -0.64], [x, 2.05, 0.9], 0.013, 0.013, 3, c); }
  // 짜다 만 은하: 아래로 늘어진 비단. 남색 바탕에 별구름이 흐른다
  const gal = (u, v) => { const q = Math.exp(-Math.pow((v - 0.45 - Math.sin(u * 5) * 0.16) * 3.4, 2)), n = rnd(Math.round(u * 40), Math.round(v * 20)); return mixc(mixc('#0c0c3a', '#3a2496', q), '#b070a4', q * q * (0.3 + n * 0.55)); };
  sheet(L, (u, v) => [(u - 0.5) * 5.5, 1.84 - Math.min(1, v * 1.5) * 1.6 - 0.02, 1.16 + Math.max(0, v - 0.62) * 3.4 + Math.sin(u * 17 + v * 3) * 0.045], 40, 14, gal, () => WHITE_UV, true); sheet(B, (u, v) => [(u - 0.5) * 5.5, 1.84 - Math.min(1, v * 1.5) * 1.6 - 0.03, 1.13 + Math.max(0, v - 0.62) * 3.4 + Math.sin(u * 17 + v * 3) * 0.045], 40, 14, '#2a2868', () => WHITE_UV);
  for (let i = 0; i < 46; i++) { const u = rnd(i, 11), v = rnd(i, 12) * 0.92, y = 1.84 - Math.min(1, v * 1.5) * 1.6, z = 1.19 + Math.max(0, v - 0.62) * 3.4 + Math.sin(u * 17 + v * 3) * 0.045; if (v < 0.62) star(L, 0.04 + rnd(i, 13) * 0.05, i % 3 ? '#ffd880' : '#8ab0ff', (u - 0.5) * 5.4, y, z, [0, 0, i], { d: 0.2, k: 0.35 }); else L.orb(0.03, '#fff2b8', { pos: [(u - 0.5) * 5.4, y + 0.04, z], scale: [1.3, 0.5, 1.3] }, 5, 3); }
  // 북, 실패, 앉을깨
  P.orb('#e8d8ff', 0.2, 1.2, 2.2, 0.72, [2.6, 0.55, 0.7], 12, 7, { color2: '#ffffff' }); L.orb(0.07, '#ffd46a', { pos: [1.2, 2.3, 0.72], scale: [2.4, 0.6, 0.6] }, 7, 4);
  for (const [x, z, c] of [[-2.3, 2.5, '#3a5ad0'], [-1.9, 2.85, '#c0608c'], [2.4, 2.7, '#c88a2c'], [2.05, 3.05, '#6a3cd0']]) { P.cyl(wd, 0.24, 0.24, 0.05, 11, x, 0.03, z).cyl(wd, 0.24, 0.24, 0.05, 11, x, 0.47, z); L.cyl(0.18, 0.18, 0.36, 11, c, { pos: [x, 0.25, z] }); }
  P.box(w, 1.7, 0.1, 0.5, 0, 0.82, 2.55); for (const s of [1, -1]) P.box(wd, 0.12, 0.8, 0.46, s * 0.72, 0.4, 2.55); P.orb('#ffb8dc', 0.42, 0, 0.92, 2.55, [1.4, 0.25, 0.56], 12, 6, { color2: '#ffe4f4' });
};

// ---------------------------------------------------------------- 삼족오의 둥지: 부러진 돌기둥 위에 불탄 가지를 얹었다. 속에는 식어 가는 해 조각
BUILD.crownest = (K) => {
  const P = new Part(K), B = K.B, L = K.Lm;
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU, r = 0.95 + rnd(i) * 0.2, h = 1.5 + rnd(i, 2) * 0.7; B.add(new THREE.CylinderGeometry(0.42, 0.56, h, 6), i % 2 ? '#4a4870' : '#5c5a86', { flat: true, pos: [Math.cos(a) * r, h / 2 - 0.1, Math.sin(a) * r], rot: [Math.sin(a) * 0.14, a, -Math.cos(a) * 0.14], color2: '#8a88b4' }); }
  B.cyl(1.05, 1.15, 2.0, 8, '#524f7a', { pos: [0, 0.95, 0], color2: '#7a78a4' });
  const tw = ['#2c2438', '#4a3a4c', '#6a5464', '#3a3044'];
  for (let i = 0; i < 88; i++) { const a = i * 2.399, k = (i % 11) / 10, r = 1.35 + k * 0.55 + rnd(i) * 0.2, y = 1.95 + k * 0.62 + (rnd(i, 2) - 0.5) * 0.16, d = 0.62 + rnd(i, 3) * 0.4, tz = (rnd(i, 4) - 0.4) * 0.4, x = Math.cos(a) * r, z = Math.sin(a) * r; B.tube([x + Math.sin(a) * d, y + tz, z - Math.cos(a) * d], [x - Math.sin(a) * d, y - tz, z + Math.cos(a) * d], 0.055, 0.02, 4, tw[i % 4]); }
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.2, q = 1.95 + rnd(i, 6) * 0.3; limb(B, [[Math.cos(a) * 1.6, 2.2, Math.sin(a) * 1.6, 0.075], [Math.cos(a + 0.1) * q, 2.9, Math.sin(a + 0.1) * q, 0.05], [Math.cos(a + 0.25) * (q + 0.25), 3.5 + rnd(i, 7) * 0.4, Math.sin(a + 0.25) * (q + 0.25), 0.012]], { seg: 5, c0: tw[0], c1: tw[2] }); }
  B.cyl(1.3, 1.1, 0.24, 14, '#241c30', { pos: [0, 2.12, 0] });
  L.add(facet(new THREE.IcosahedronGeometry(0.66, 1), TONE.sun), null, { pos: [0, 2.5, 0], scale: [1, 0.85, 1] }); for (let i = 0; i < 7; i++) { const a = i * 0.9; B.box(0.05, 0.42, 0.05, '#5a2418', { pos: [Math.cos(a) * 0.52, 2.62 + Math.sin(i * 2) * 0.12, Math.sin(a) * 0.52], rot: [Math.sin(i) * 0.6, a, Math.cos(i) * 0.6] }); }
  for (let i = 0; i < 12; i++) { const a = i * 2.4, r = 1.7 + rnd(i, 9) * 1.3, y = i % 3 ? 0.05 : 2.3, q = i % 3 ? r : 1.3; B.box(0.13, 0.02, 0.62, i % 4 ? '#1e1a30' : '#c88a2a', { pos: [Math.cos(a) * q, y + rnd(i) * 0.05, Math.sin(a) * q], rot: [0.06, a * 1.7, 0.1], color2: i % 4 ? '#4a4678' : '#ffd46a' }); }
};

// ---------------------------------------------------------------- 밤의 구멍: 땅이 어둠에 녹아 꺼졌다. 가장자리에서 밤이 갈고리처럼 말려 오른다
BUILD.nighthole = (K) => {
  const B = K.B, L = K.Lm;
  for (let i = 0; i < 15; i++) {
    const a = (i / 15) * TAU + rnd(i) * 0.2, r = 7.4 + rnd(i, 2) * 1.6, h = 1.5 + rnd(i, 3) * 2.4, tw = (rnd(i, 4) - 0.5) * 0.7, c = Math.cos(a), s = Math.sin(a);
    limb(B, [[c * (r + 0.6), -0.7, s * (r + 0.6), 0.5], [c * (r + 0.3), h * 0.45, s * (r + 0.3), 0.32], [Math.cos(a + tw * 0.12) * (r - 0.7), h * 0.9, Math.sin(a + tw * 0.12) * (r - 0.7), 0.17], [Math.cos(a + tw * 0.25) * (r - 1.9), h, Math.sin(a + tw * 0.25) * (r - 1.9), 0.02]], { seg: 6, c0: '#0c0818', c1: '#33265c', seed: i });
    if (i % 2) L.tube([c * (r - 0.2), h * 0.55, s * (r - 0.2)], [Math.cos(a + tw * 0.2) * (r - 1.3), h * 0.93, Math.sin(a + tw * 0.2) * (r - 1.3)], 0.035, 0.008, 4, '#7a3cff');
  }
  for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 9.4 + rnd(i, 5) * 3; rockBlob(B, { p: [Math.cos(a) * r, 0.1, Math.sin(a) * r], r: 0.3 + rnd(i, 6) * 0.4, s: [1.1, 0.7, 1], detail: 0.5, seed: 200 + i, cuts: 6, c0: '#120e22', c1: '#4a3e74', moss: null }); }
};

// ---------------------------------------------------------------- 별나루의 것들: 별 초롱을 단 초가, 푸른 화톳불, 은빛 당산나무
const thatch0 = BUILD.house_thatch, fire0 = BUILD.bonfire, tree0 = BUILD.bigtree;
BUILD.house_thatch = (K, v) => {
  if (v !== 'star') return thatch0(K, v);
  thatch0(K, 3); const P = new Part(K), D = K.D;
  P.tube(C.rope, [-2.62, 2.62, 2.44], [2.62, 2.62, 2.44], 0.015, 0.015, 4); for (let i = 0; i < 6; i++) starLamp(P, -2.1 + i * 0.84, 2.24 - (i % 2) * 0.1, 2.46, 0.17, 0, i % 2 ? 'blue' : 'gold');
  constel(P, [[0.62, 1.9, 1.44], [0.9, 2.15, 1.44], [1.1, 1.85, 1.44], [2.2, 2.2, 1.44], [2.42, 1.95, 1.44]], [[0, 1], [1, 2], [3, 4]], 0.05);
  // 까치밥으로 말리는 별사탕 채반과 돗자리
  P.cyl('#a08ac8', 0.55, 0.5, 0.07, 14, 2.3, 0.62, 3.3); for (let i = 0; i < 3; i++) { const a = i * 2.1; P.tube('#6a5a8c', [2.3 + Math.cos(a) * 0.35, 0, 3.3 + Math.sin(a) * 0.35], [2.3 + Math.cos(a) * 0.2, 0.6, 3.3 + Math.sin(a) * 0.2], 0.035, 0.03, 5); }
  for (let i = 0; i < 15; i++) { const a = i * 2.4, r = Math.sqrt(i / 15) * 0.44; D.add(starShape(0.065, 0.5), ['#ffe08a', '#ffc4e4', '#b8d4ff', '#d8ffd8'][i % 4], { pos: P.p(2.3 + Math.cos(a) * r, 0.7, 3.3 + Math.sin(a) * r), rot: [-PI / 2, 0, i] }); }
};
BUILD.bonfire = (K, v) => {
  if (v !== 'star') return fire0(K, v);
  const P = new Part(K), B = K.B, L = K.Lm;
  for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU; P.rock(0.3, Math.cos(a) * 1.02, 0.12, Math.sin(a) * 1.02, [1, 0.75, 1], 61 + i, SLAB0, SLAB1); }
  B.cyl(0.95, 1.0, 0.08, 12, '#26223e', { pos: [0, 0.05, 0] });
  for (let i = 0; i < 10; i++) { const a = i * 2.4, r = 0.16 + (i % 4) * 0.18; gem(L, 0.2 + (i % 3) * 0.06, i % 2 ? 'blue' : 'lilac', { pos: [Math.cos(a) * r, 0.24, Math.sin(a) * r], rot: [i, i * 1.3, 0], scale: [0.8, 1.5, 0.8] }, i); }
  for (const a of [0.5, 2.6, 4.7]) B.cyl(0.17, 0.17, 1.15, 8, '#8a80b4', { pos: [Math.cos(a) * 1.72, 0.17, Math.sin(a) * 1.72], rot: [PI / 2, 0, a], color2: '#d4cef0' });
};
BUILD.bigtree = (K, v) => {
  if (v !== 'silver') return tree0(K, v);
  const B = K.B, P = new Part(K), b0 = '#7a80ae', b1 = '#dfe2f6', streak = '#5a5e8e';
  limb(B, [[0, -0.3, 0, 1.0], [0.05, 0.5, 0, 0.76], [0.2, 1.7, 0.04, 0.62], [0.1, 2.9, 0, 0.55], [-0.2, 4.1, 0.08, 0.42], [-0.3, 5.0, 0.1, 0.3]], { seg: 10, c0: b0, c1: b1, streak, seed: 27, cap: null });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.4, c = Math.cos(a), s = Math.sin(a); limb(B, [[c * 0.42, 0.8, s * 0.42, 0.26], [c * 1.0, 0.26, s * 1.0, 0.2], [c * 1.6, -0.12, s * 1.6, 0.07]], { seg: 6, c0: b0, c1: b0, seed: 20 + i }); }
  for (const [dx, dz, y0, x1, y1, z1] of [[1, 0.2, 3.2, 2.4, 5.6, 0.5], [-0.9, 0.5, 3.0, -2.5, 5.3, 1.5], [0.2, -1, 3.5, 0.6, 5.8, -2.5], [-0.4, 0.9, 3.7, -0.9, 6.2, 2.4]]) { const x0 = dx * 0.34, z0 = dz * 0.34; limb(B, [[x0, y0, z0, 0.28], [(x0 + x1) / 2, y0 + (y1 - y0) * 0.62, (z0 + z1) / 2, 0.18], [x1, y1, z1, 0.08]], { seg: 6, c0: b1, c1: b1, cap: null }); }
  K.F = { S: new Builder(), K: new Cards() };
  leafCanopy(K.F.S, K.F.K, [[0, 7.6, 0, 3.0, 0.8], [2.8, 6.3, 0.6, 2.2, 0.76], [-2.8, 6.1, 1.7, 2.1, 0.76], [0.6, 6.4, -2.9, 2.2, 0.76], [-1.1, 6.6, 2.8, 1.95, 0.76], [0.3, 9.3, -0.2, 2.0, 0.78], [4.0, 7.3, -1.3, 1.2, 0.8], [-4.0, 7.4, -0.6, 1.2, 0.8]],
    { c0: '#949ce0', c1: '#d6dcfc', hi: '#ffffff', dark: '#4e55a8', core: '#707ac6', bend: 0.5, flat: 0.16, seed: 91, cards: 4, inner: 2, size: 1.7, cells: LEAF.round });
  for (let i = 0; i < 11; i++) { const a = i * 2.4, r = 1.5 + (i % 4) * 0.62, y = 3.5 + (i % 5) * 0.32, x = Math.cos(a) * r, z = Math.sin(a) * r; B.tube([x, y + 1.7, z], [x, y + 0.24, z], 0.012, 0.012, 3, '#b8bce0'); K.Lm.add(starShape(0.2 + (i % 3) * 0.05, 0.45, 0.46, 5, i % 3 ? 'gold' : 'blue'), null, { pos: [x, y, z], rot: [0, a, 0] }); }
  // 소원을 적은 종이와 돌 제단
  B.cyl(0.7, 0.74, 0.1, 12, '#d8d0f4', { pos: [0.18, 1.5, 0.03] }); for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU; K.D.box(0.15, 0.4 + (i % 3) * 0.12, 0.02, ['#ffffff', '#ffd0ec', '#ffe9a0', '#b8d4ff'][i % 4], { pos: [0.18 + Math.sin(a) * 0.75, 1.22, 0.03 + Math.cos(a) * 0.75], rot: [0, a, (i % 2 ? 1 : -1) * 0.06] }); }
  P.box(SLAB1, 1.3, 0.22, 0.8, 0, 0.11, 1.9).box('#c4c8e0', 1.0, 0.1, 0.6, 0, 0.27, 1.9); P.cyl('#eceaf8', 0.14, 0.1, 0.12, 9, 0, 0.38, 1.9);
};
export { starLamp, constel, star, gem };

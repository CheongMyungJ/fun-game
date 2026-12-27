// 도깨비 장터의 모형: 씨름판, 장단 마당, 물고기 저울, 그림자 빨랫줄, 방망이 더미, 묵 파는 자리, 들머리, 등줄
//   자리마다 하나씩 따로 지어, 장이 설 때 차례로 튀어나오게 한다. 자리의 원점은 그 자리의 땅바닥이다
import * as THREE from 'three';
import { SPOTS, toWorld } from '@shared/nightmarket.js';
import { kit, Part, paperLamp, planks, finishKit, makeGroup, cloth, plaque, C } from '../models/structures.js';
import { Builder, baseMaterial, outlineGeometry, rng, shade as shadeRaw } from '../models/util.js';
import { propOutline } from '../models/propkit.js';
import { groundAt } from '../engine/terrain.js';

const PI = Math.PI, TAU = PI * 2, shade = (c, k) => shadeRaw(c, k, 0.5);
export const RING = { x: 0, z: 3.6, r: 3.3 };
export const DECK_H = 0.36;                               // 장단 마당 마루의 높이
const BLUE = '#5fe0f0', BLUE2 = '#c4fff4', WARM = '#ff9a4a', WARM2 = '#ffe0a0', PLUM = '#b48aff';
export const lat = (P, c, pts, x, y, z, seg = 14, extra = {}) => { P.B.lathe(pts, seg, c, { pos: P.p(x, y, z), ...extra }); return P; };

// 도깨비 등: 둥근 호박등에 뿔과 웃는 얼굴. 푸른 불과 붉은 불이 섞여 있다
function impLamp(P, x, y, z, k = 1, c = BLUE, c2 = BLUE2) {
  const r = 0.17 * k; P.det(C.ink, 0.018, 0.26 * k, 0.018, x, y + r * 1.9, z); P.cyl(C.woodD, r * 0.5, r * 0.6, 0.05, 8, x, y + r * 0.98, z); P.cyl(C.woodD, r * 0.6, r * 0.45, 0.05, 8, x, y - r * 0.98, z);
  P.K.Lm.orb(r, c, { pos: P.p(x, y, z), scale: [1.12, 0.96, 1.12], color2: c2 }, 12, 9);
  for (const s of [1, -1]) { P.cone(C.woodD, 0.03 * k, 0.12 * k, 6, x + s * r * 0.62, y + r * 0.98, z, [0, 0, -s * 0.5]); P.K.D.orb(0.022 * k, C.ink, { pos: P.p(x + s * r * 0.36, y + r * 0.12, z + r * 1.05), scale: [1, 1.5, 0.5] }, 6, 5); }
  P.det(C.ink, r * 0.8, 0.018 * k, 0.012, x, y - r * 0.34, z + r * 1.04); P.det(C.red, 0.028, 0.18 * k, 0.028, x, y - r * 1.1 - 0.1 * k, z);
}
// 등을 늘어뜨린 줄. a, b: 두 끝 [x, y, z]
function lampLine(P, a, b, n, dip = 0.5, seed = 0) {
  const at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - dip * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t], N = 12;
  for (let i = 0; i < N; i++) P.B.tube(P.p(...at(i / N)), P.p(...at((i + 1) / N)), 0.014, 0.014, 5, C.ink);
  for (let i = 1; i <= n; i++) { const [x, y, z] = at(i / (n + 1)); if ((i + seed) % 3 === 0) impLamp(P, x, y - 0.34, z, 0.95); else paperLamp(P, x, y - 0.36, z, (i + seed) % 3 === 1 ? WARM : PLUM, (i + seed) % 3 === 1 ? WARM2 : '#e8d0ff', 0.135); }
}
export const mat = (P, w, d, x, y, z, yaw = 0, c = '#d8b868') => { const Q = new Part(P.K, ...P.p(x, y, z), P.yaw + yaw); for (let i = 0; i < 7; i++) Q.box(i % 2 ? c : shade(c, -0.08), w, 0.035, d / 7 - 0.006, 0, 0.018, (i - 3) * (d / 7)); for (const s of [1, -1]) Q.box('#5a7a4a', 0.07, 0.042, d, s * w / 2, 0.021, 0); };
export const pole = (P, x, z, h, r = 0.07, c = C.woodD) => P.cyl(c, r * 0.82, r, h, 8, x, h / 2, z);
// 장구. 두 북통이 옆으로 누워 있다
export function janggu(P, x, y, z, yaw = 0) {
  const Q = new Part(P.K, ...P.p(x, y, z), P.yaw + yaw), red = '#c23a2c', rot = [0, 0, PI / 2];
  lat(Q, red, [[0.001, -0.36], [0.225, -0.36], [0.23, -0.3], [0.18, -0.16], [0.075, -0.05], [0.075, 0.05], [0.18, 0.16], [0.23, 0.3], [0.225, 0.36], [0.001, 0.36]], 0, 0.3, 0, 18, { rot: [0, Q.yaw, PI / 2], order: 'YXZ', color2: '#e0604a' });
  for (const s of [1, -1]) { Q.cyl('#f6ecd4', 0.27, 0.27, 0.028, 20, s * 0.37, 0.3, 0, rot); Q.cyl('#caa052', 0.278, 0.278, 0.014, 20, s * 0.35, 0.3, 0, rot); }
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, b = a + 0.31; Q.B.tube(Q.p(-0.35, 0.3 + Math.sin(a) * 0.272, Math.cos(a) * 0.272), Q.p(0.35, 0.3 + Math.sin(b) * 0.272, Math.cos(b) * 0.272), 0.006, 0.006, 4, '#f4ead0'); }
}
// 사람 모양 그림자 한 장: 바람에 흔들리는 천이라 발끝으로 갈수록 크게 나부낀다. k 는 생김새
const FORMS = [
  [[0, 0.02, 0.15, 0.17], [0, 0.42, 0.21, 0.3], [-0.3, 0.5, 0.055, 0.34, 0.5], [0.3, 0.5, 0.055, 0.34, -0.5], [-0.1, 1.05, 0.085, 0.42], [0.1, 1.05, 0.085, 0.42]],
  [[0, 0.02, 0.14, 0.15], [0, -0.1, 0.24, 0.03], [0, -0.17, 0.1, 0.09], [0, 0.4, 0.2, 0.28], [0, 0.95, 0.31, 0.44], [-0.26, 0.42, 0.06, 0.34, 0.3], [0.33, 0.3, 0.05, 0.32, -1.3]],
  [[0, 0.02, 0.19, 0.17], [-0.1, -0.2, 0.03, 0.12, 0.3], [0.1, -0.2, 0.03, 0.12, -0.3], [0, 0.38, 0.23, 0.25], [-0.36, 0.2, 0.055, 0.3, 2.1], [0.36, 0.2, 0.055, 0.3, -2.1], [-0.13, 0.86, 0.08, 0.34, 0.25], [0.15, 0.86, 0.08, 0.34, -0.3]],
  [[0, 0.05, 0.13, 0.15], [0.02, 0.44, 0.17, 0.3], [0, 0.96, 0.3, 0.46], [0.05, 0.3, 0.27, 0.05], [0.13, -0.05, 0.09, 0.09]],
];
function shadeForm(P, x, y, z, k, col, ph) {
  const S = FORMS[k % FORMS.length], C0 = (P.K.Cl ||= { pos: [], nor: [], col: [], wave: [], idx: [] }), c = new THREE.Color(col), n = P.p(0, 0, 1).map((v, i) => v - P.p(0, 0, 0)[i]);
  S.forEach(([cx, cy, rx, ry, rot = 0], j) => {
    const st = C0.pos.length / 3, co = Math.cos(rot), si = Math.sin(rot), put = (u, v) => { const px = x + cx + u * co - v * si, py = y - 0.24 - cy + u * si + v * co, w = Math.max(0, y - py); C0.pos.push(...P.p(px, py, z + j * 0.003)); C0.nor.push(...n); C0.col.push(c.r, c.g, c.b); C0.wave.push(0.02 + 0.075 * w * w, ph + w * 0.6); };
    put(0, 0); const N = 16; for (let i = 0; i <= N; i++) { const a = (i / N) * TAU; put(Math.sin(a) * rx, Math.cos(a) * ry); if (i) C0.idx.push(st, st + i, st + i + 1); }
  });
}
// 걸어 둔 물고기: 몸통과 꼬리
function fishy(P, x, y, z, l, c, c2, rot = [0, 0, 0]) { const Q = new Part(P.K, ...P.p(x, y, z), P.yaw + rot[1]); Q.orb(c, l * 0.5, 0, 0, 0, [1, 0.42, 0.24], 12, 8, { color2: c2, rot: [0, Q.yaw, 0] }); Q.cone(c, l * 0.2, l * 0.24, 4, -l * 0.56, 0, 0, [0, 0, -PI / 2], { scale: [1, 1, 0.3] }); Q.cone(shade(c, -0.15), l * 0.12, l * 0.16, 4, 0.02, l * 0.22, 0, [0, 0, -0.5], { scale: [1, 1, 0.3] }); for (const s of [1, -1]) Q.K.D.orb(l * 0.03, '#16202a', { pos: Q.p(l * 0.36, l * 0.05, s * l * 0.095) }, 6, 5); }

// ---------------------------------------------------------------- 자리마다
const MAKE = {
  // 들머리: 휘어진 두 기둥과 현판, 도깨비 등
  gate(P) {
    for (const s of [1, -1]) {
      let q = null; for (let i = 0; i <= 8; i++) { const u = i / 8, n = P.p(s * (2.35 + 0.3 * Math.sin(u * 2.6)), u * 3.6, 0.12 * Math.sin(u * 5 + s)), r = 0.15 - u * 0.05; if (q) P.B.tube(q, n, r + 0.006, r, 8, i % 2 ? '#6a4632' : '#7a5238'); q = n; }
      for (let i = 0; i < 6; i++) P.rock(0.24, s * 2.35 + Math.sin(i * 1.1) * 0.32, 0.08, Math.cos(i * 1.1) * 0.32, [1, 0.7, 1], 30 + i + s, C.stoneD, C.stone); P.cone('#e8a060', 0.075, 0.42, 8, s * 2.6, 3.72, 0, [0, 0, -s * 0.5]);
      impLamp(P, s * 1.72, 2.5, 0.05, 1.35, s > 0 ? BLUE : WARM, s > 0 ? BLUE2 : WARM2); cloth(P, [s * 2.12 - 0.17, 2.2, 0.16], [s * 2.12 + 0.17, 2.2, 0.16], 1.3, s > 0 ? '#3a6ad0' : '#c8302a', 0.16, { ph: s, cut: 0.16 });
    }
    P.box('#6a4632', 5.3, 0.16, 0.2, 0, 3.42, 0, [0, 0, 0.035]); P.box('#7a5238', 4.5, 0.1, 0.14, 0, 2.94, 0, [0, 0, -0.02]);
    plaque(P, '도깨비 장', 0, 3.2, 0.14, 1.9, 0.52, '#1c2438', '#8ff0ea', 0.08); for (const s of [1, -1]) P.cone('#e8a060', 0.06, 0.26, 7, s * 0.7, 3.62, 0.1, [0, 0, -s * 0.35]);
  },
  // 씨름판 뒤: 깃발 둘, 들돌, 큰북
  ssireum(P) {
    for (const s of [1, -1]) { pole(P, s * 2.7, -1.5, 4.3, 0.075); P.cone(C.gold, 0.07, 0.22, 6, s * 2.7, 4.4, -1.5); cloth(P, [s * 2.7 + (s > 0 ? 0.06 : -0.76), 4.1, -1.5], [s * 2.7 + (s > 0 ? 0.76 : -0.06), 4.1, -1.5], 2.4, s > 0 ? '#2f62c0' : '#c8302a', 0.2, { ny: 8, cut: 0.26, cols: s > 0 ? ['#f7f0de', '#2f62c0', '#2f62c0', '#2f62c0', '#f7f0de', '#2f62c0', '#2f62c0', '#f7f0de'] : ['#f7f0de', '#c8302a', '#c8302a', '#c8302a', '#f7f0de', '#c8302a', '#c8302a', '#f7f0de'] }); }
    lampLine(P, [-2.7, 3.5, -1.5], [2.7, 3.5, -1.5], 5, 0.42);
    [[-1.9, 0.34, 1], [-1.35, 0.24, 2], [-1.62, 0.2, 3, 0.4]].forEach(([x, r, s, y = 0]) => P.rock(r, x, y + r * 0.72, -1.0, [1, 0.85, 1], 11 + s, C.stoneD, C.stoneL));
    // 북과 받침
    for (const s of [1, -1]) P.box('#6a4632', 0.09, 1.0, 0.1, 1.7 + s * 0.52, 0.5, -1.15, [0, 0, s * -0.08]); P.box('#6a4632', 1.2, 0.08, 0.12, 1.7, 0.26, -1.15);
    P.cyl('#b8382e', 0.42, 0.42, 0.42, 20, 1.7, 0.86, -1.15, [PI / 2, 0, 0]); for (const z of [-0.94, -1.36]) P.cyl('#f6ecd4', 0.44, 0.44, 0.03, 20, 1.7, 0.86, z, [PI / 2, 0, 0]); for (let i = 0; i < 12; i++) P.K.D.orb(0.022, C.gold, { pos: P.p(1.7 + Math.sin(i * PI / 6) * 0.42, 0.86 + Math.cos(i * PI / 6) * 0.42, -0.955) }, 5, 4);
  },
  // 장단 마당: 널마루와 색동 가리개, 장구·북·징
  dance(P) {
    const W = 3.7, D = 3.0, y = DECK_H; for (const x of [-1, 1]) for (const z of [-1, 0, 1]) P.rock(0.2, x * (W / 2 - 0.22), 0.1, z * (D / 2 - 0.22), [1.1, 0.8, 1.1], 40 + x + z * 3, C.stoneD, C.stone);
    planks(P, '#b07c4e', W, 0.12, D, 0, y - 0.06, 0, 8); P.box('#7a5238', W + 0.06, 0.13, 0.09, 0, y - 0.1, D / 2 - 0.02); mat(P, 2.0, 1.4, 0, y, 0.1, 0, '#e2c878');
    for (const s of [1, -1]) pole(P, s * (W / 2 - 0.1), -D / 2 + 0.14, 3.1, 0.07);
    P.box('#6a4632', W + 0.3, 0.1, 0.12, 0, 3.06, -D / 2 + 0.14); cloth(P, [-W / 2 + 0.16, 3.0, -D / 2 + 0.14], [W / 2 - 0.16, 3.0, -D / 2 + 0.14], 2.45, '#e2432e', 0.13, { nx: 14, ny: 6, across: true, cols: ['#e2432e', '#ffd23e', '#4fae5c', '#f7f0de', '#3f7fdc', '#ff8fae', '#e2432e', '#ffd23e', '#4fae5c', '#f7f0de', '#3f7fdc', '#ff8fae', '#e2432e', '#ffd23e'] });
    for (const x of [-1.2, 0, 1.2]) impLamp(P, x, 2.66, -D / 2 + 0.42, 1.05, x ? WARM : BLUE, x ? WARM2 : BLUE2);
    janggu(P, 0, y, 0.72);
    // 세운 북
    for (const s of [1, -1]) P.box('#6a4632', 0.06, 0.62, 0.07, 1.22 + s * 0.3, y + 0.31, -0.2, [0, 0, s * -0.1]); P.cyl('#2f8a6c', 0.27, 0.27, 0.3, 18, 1.22, y + 0.56, -0.2, [PI / 2, 0, 0]); for (const z of [-0.05, -0.35]) P.cyl('#f6ecd4', 0.285, 0.285, 0.025, 18, 1.22, y + 0.56, z, [PI / 2, 0, 0]);
    // 징틀
    for (const s of [1, -1]) P.cyl('#6a4632', 0.035, 0.045, 1.2, 7, -1.24 + s * 0.36, y + 0.6, -0.5); P.box('#6a4632', 0.94, 0.06, 0.07, -1.24, y + 1.18, -0.5); P.cyl('#d8a838', 0.25, 0.25, 0.05, 20, -1.24, y + 0.76, -0.5, [PI / 2, 0, 0], { color2: '#f4d070' }); P.K.D.orb(0.07, '#f8dc88', { pos: P.p(-1.24, y + 0.76, -0.47), scale: [1, 1, 0.4] }, 9, 6); for (const s of [1, -1]) P.B.tube(P.p(-1.24 + s * 0.1, y + 0.98, -0.5), P.p(-1.24 + s * 0.12, y + 1.16, -0.5), 0.008, 0.008, 4, C.red);
  },
  // 물고기 저울: 기둥에 건 큰 대저울, 물통, 먹으로 뜬 물고기 그림
  fish(P) {
    // 저울대
    for (const s of [1, -1]) P.B.tube(P.p(s * 0.62, 0, -0.1), P.p(0, 3.3, -0.1), 0.085, 0.06, 8, '#6a4632'); P.B.tube(P.p(0, 0, -0.85), P.p(0, 3.3, -0.1), 0.075, 0.055, 8, '#7a5238'); P.det(C.rope, 0.24, 0.16, 0.24, 0, 3.2, -0.12);
    P.B.tube(P.p(0, 3.1, -0.05), P.p(0, 2.62, 0.02), 0.014, 0.014, 5, C.ink); P.B.tube(P.p(-1.55, 2.74, 0.02), P.p(1.25, 2.46, 0.02), 0.042, 0.036, 9, '#8a5c34'); for (let i = 0; i < 9; i++) P.K.D.cyl(0.046, 0.046, 0.012, 9, C.gold, { pos: P.p(-0.1 - i * 0.15, 2.61 + i * 0.015, 0.02), rot: [0, P.yaw, PI / 2 - 0.1], order: 'YXZ' });
    P.B.tube(P.p(-1.0, 2.68, 0.02), P.p(-1.0, 2.2, 0.02), 0.01, 0.01, 4, C.rope); lat(P, C.iron, [[0.001, 0], [0.11, 0.02], [0.13, 0.14], [0.08, 0.26], [0.03, 0.32]], -1.0, 1.9, 0.02, 12, { color2: '#8a92a4' });
    for (const [a, b] of [[-0.42, 0.3], [0.42, 0.3], [0, -0.42]]) P.B.tube(P.p(1.12, 2.46, 0.02), P.p(1.12 + a, 1.3, 0.02 + b), 0.01, 0.01, 4, C.rope); lat(P, '#c8a45a', [[0.001, 0], [0.42, 0.03], [0.56, 0.12], [0.54, 0.14], [0.4, 0.07], [0.001, 0.05]], 1.12, 1.2, 0.02, 20, { color2: '#e8cc88' });
    fishy(P, 1.12, 1.42, 0.04, 0.84, '#5a8ab0', '#dcecf4', [0, 0.25, 0]);
    // 물통 셋
    for (const [x, z, r, c] of [[-1.7, 0.7, 0.42, '#4f8fb4'], [-2.35, 0.1, 0.34, '#3f7f9f'], [2.15, 0.75, 0.38, '#4f8fb4']]) { P.cyl('#8a5c34', r, r * 0.86, 0.44, 14, x, 0.22, z); for (const y of [0.1, 0.34]) P.cyl('#5a3c28', r * 0.98 + 0.02 * (y > 0.2), r * 0.92, 0.035, 14, x, y, z); P.K.D.cyl(r * 0.9, r * 0.9, 0.02, 14, c, { pos: P.p(x, 0.42, z) }); fishy(P, x + 0.06, 0.45, z - 0.04, r * 1.05, x < -2 ? '#e07a4a' : '#7a9ab8', '#f4e8d8', [0, x * 2, 0]); }
    // 뒤에 걸어 둔 물고기 그림
    for (const s of [1, -1]) pole(P, s * 2.5, -1.5, 2.9, 0.06); P.box('#6a4632', 5.2, 0.07, 0.09, 0, 2.86, -1.5);
    [[-1.72, 1.35, 0], [-0.05, 1.6, 1], [1.62, 1.35, 2]].forEach(([x, w, i]) => { const h = 1.1 + (i % 2) * 0.35, K = P.K; cloth(P, [x - w / 2, 2.78, -1.46], [x + w / 2, 2.78, -1.46], h, '#fff4dc', 0.05, { nx: 14, ny: 4, ph: i, across: true, cols: ['#2f5a94', ...Array(12).fill('#fff4dc'), '#2f5a94'] }); P.cyl('#a8703a', 0.032, 0.032, w + 0.14, 7, x, 2.79, -1.46, [0, 0, PI / 2]); for (const s of [1, -1]) P.det(C.rope, 0.024, 0.09, 0.03, x + s * w * 0.4, 2.83, -1.46); const C0 = K.Cl, col = new THREE.Color('#2a2e38'), l = w * 0.36, cy = 2.78 - h * 0.52, st = C0.pos.length / 3, pts = []; for (let k = 0; k <= 20; k++) { const a = (k / 20) * TAU, fx = Math.cos(a) * l, fy = Math.sin(a) * l * 0.34; pts.push([fx, fy]); } pts.push([l * 1.5, l * 0.36], [l * 1.32, 0], [l * 1.5, -l * 0.36], [l * 0.84, 0]);
      const put = (u, v) => { const yy = cy + v, vv = (2.78 - yy) / h; C0.pos.push(...P.p(x + u, yy, -1.452)); const n = P.p(0, 0, 1), o = P.p(0, 0, 0); C0.nor.push(n[0] - o[0], 0, n[2] - o[2]); C0.col.push(col.r, col.g, col.b); const A = P.p(x - w / 2, 2.78, -1.46); C0.wave.push(0.05 * vv * vv, A[0] * 1.7 + A[2] * 2.3 + i); }; put(0, 0); pts.forEach((q) => put(...q)); for (let k = 1; k <= 20; k++) C0.idx.push(st, st + k, st + k + 1); C0.idx.push(st + 22, st + 23, st + 25, st + 23, st + 24, st + 25); });
    lampLine(P, [-2.5, 2.95, -1.4], [2.5, 2.95, -1.4], 4, 0.2, 1); impLamp(P, 0.62, 2.0, 0.55, 0.9);
  },
  // 그림자 전당: 밤빛 장막과 빨랫줄에 널린 그림자들
  shade(P) {
    for (const [x, z] of [[-1.7, -1.3], [1.7, -1.3], [-1.7, 0.5], [1.7, 0.5]]) pole(P, x, z, z > 0 ? 2.7 : 2.95, 0.07, '#3a3050');
    cloth(P, [-1.7, 2.9, -1.3], [1.7, 2.9, -1.3], 2.8, '#2a2150', 0.09, { nx: 10, ny: 6, cols: ['#2a2150', '#352a5e', '#2a2150', '#352a5e', '#2a2150'], across: true }); for (const s of [1, -1]) cloth(P, [s * 1.7, 2.88, -1.3], [s * 1.7, 2.66, 0.5], 2.3, '#241c44', 0.1, { nx: 6, ny: 6 });
    // 지붕 천: 별을 박았다
    const roof = [[-1.95, 2.72, 0.85], [1.95, 2.72, 0.85], [1.85, 3.0, -1.45], [-1.85, 3.0, -1.45]]; const g = new THREE.BufferGeometry(), v = [], uvN = 12, uvM = 6; const lerp = (a, b, k) => a + (b - a) * k; for (let j = 0; j <= uvM; j++) for (let i = 0; i <= uvN; i++) { const s = i / uvN, t = j / uvM, p0 = roof[0].map((q, k) => lerp(q, roof[1][k], s)), p1 = roof[3].map((q, k) => lerp(q, roof[2][k], s)), q = p0.map((a, k) => lerp(a, p1[k], t)); q[1] += -0.16 * Math.sin(s * PI) * Math.sin(t * PI) + 0.1 * Math.sin(t * PI); v.push(...P.p(...q)); }
    const id = []; for (let j = 0; j < uvM; j++) for (let i = 0; i < uvN; i++) { const a = j * (uvN + 1) + i; id.push(a, a + 1, a + uvN + 1, a + 1, a + uvN + 2, a + uvN + 1); } g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(id); g.computeVertexNormals(); P.B.add(g, '#352a5e'); const gb = g.clone(); const ia = gb.index.array; for (let i = 0; i < ia.length; i += 3) { const t = ia[i + 1]; ia[i + 1] = ia[i + 2]; ia[i + 2] = t; } gb.computeVertexNormals(); P.B.add(gb, '#241c44');
    for (let i = 0; i < 9; i++) cloth(P, [-1.95 + i * 0.433, 2.72, 0.86], [-1.95 + (i + 1) * 0.433, 2.72, 0.86], 0.34, i % 2 ? '#6a4aa8' : '#c9a6ff', 0.05, { nx: 1, ny: 2, cut: 0.14, ph: i * 0.2 });
    for (const [x, y, k] of [[-1.2, 2.2, 1], [1.2, 2.24, 0]]) { impLamp(P, x, y, 0.3, 1, k ? PLUM : '#8a7aff', '#ecdcff'); }
    // 셈하는 상과 장부, 자
    P.box('#3a3050', 1.7, 0.07, 0.6, 0, 0.74, 0.52); for (const s of [1, -1]) P.box('#2a2240', 0.07, 0.72, 0.5, s * 0.74, 0.36, 0.52); P.box('#f4ecd8', 0.42, 0.05, 0.3, -0.38, 0.8, 0.52, [0, 0.2, 0]).det('#2a2e38', 0.3, 0.052, 0.02, -0.38, 0.803, 0.5, [0, 0.2, 0]).det('#2a2e38', 0.24, 0.052, 0.02, -0.36, 0.803, 0.57, [0, 0.2, 0]); P.box(C.gold, 0.6, 0.02, 0.045, 0.36, 0.785, 0.62, [0, -0.3, 0]);
    // 빨랫줄: 맡긴 그림자가 널려 있다
    for (const s of [1, -1]) { for (const d of [1, -1]) P.cyl('#4a3c60', 0.04, 0.05, 2.5, 6, -3.55 + s * 1.45, 1.22, -0.2 + d * 0.2, [d * -0.16, 0, 0]); } P.cyl('#4a3c60', 0.03, 0.03, 3.2, 6, -3.55, 2.36, -0.2, [0, 0, PI / 2]);
    [[-4.65, 0], [-3.9, 1], [-3.15, 2], [-2.42, 3]].forEach(([x, k]) => { shadeForm(P, x, 2.28, -0.2, k, k % 2 ? '#1d1734' : '#14101f', k * 1.3); for (const s of [1, -1]) P.det('#c9a6ff', 0.03, 0.1, 0.05, x + s * 0.1, 2.32, -0.2); });
    for (const s of [1, -1]) { P.cyl('#4a3c60', 0.05, 0.06, 2.4, 7, 2.9 + s * 0.8, 1.2, -0.3); } P.cyl('#4a3c60', 0.03, 0.03, 1.8, 6, 2.9, 2.34, -0.3, [0, 0, PI / 2]); [[2.52, 3], [3.25, 0]].forEach(([x, k]) => shadeForm(P, x, 2.26, -0.3, k, '#17122a', k + 3));
  },
  // 방망이 더미: 두드려 나온 것들이 산더미처럼 쌓여 있다
  club(P) {
    const rnd = rng(77); P.orb('#7a6248', 1.0, 0, 0, -1.2, [1.9, 0.5, 1.0], 18, 9, { color2: '#a88a5c' });
    for (let i = 0; i < 46; i++) { const a = rnd() * PI * 1.1 - 0.05 * PI, r = 0.5 + rnd() * 1.6, x = Math.cos(a) * r * 1.05, z = -1.2 + Math.sin(a) * r * 0.62 + 0.1, y = Math.max(0.02, 0.5 * (1 - (x / 1.95) ** 2 - ((z + 1.2) / 1.0) ** 2)); P.cyl(i % 4 ? '#e8b83a' : '#c8862a', 0.062, 0.062, 0.018, 9, x, y + 0.02, z, [rnd() * 0.9 - 0.45, rnd() * 3, rnd() * 0.9 - 0.45]); }
    for (const [x, y, z, r, c] of [[-1.15, 0.28, -1.0, 0.2, '#8a5238'], [0.2, 0.5, -1.35, 0.24, '#6a7a88'], [1.35, 0.12, -0.75, 0.22, '#a8623a']]) P.jar(c, r, x, y, z);
    lat(P, C.iron, [[0.001, 0], [0.24, 0.02], [0.36, 0.16], [0.36, 0.26], [0.3, 0.27], [0.001, 0.1]], -0.5, 0.42, -0.9, 14, { color2: '#8a92a4', rot: [0.5, 0, 0.3] });
    P.cone('#c8a45a', 0.42, 0.24, 14, 0.85, 0.52, -1.1, [0.5, 0, -0.4]); P.box('#b8382e', 0.62, 0.3, 0.4, -1.75, 0.16, -0.6, [0, 0.4, 0]).det(C.gold, 0.1, 0.12, 0.42, -1.75, 0.18, -0.6, [0, 0.4, 0]); fishy(P, 1.75, 0.2, -1.1, 0.6, '#7a9ab8', '#dcecf4', [0, 0.8, 0]); P.box('#5a7ac0', 0.5, 0.34, 0.42, 0.35, 0.86, -1.5, [0.1, 0.5, 0.2]);
    // 통에 꽂힌 방망이들
    P.cyl('#7a5238', 0.36, 0.3, 0.6, 12, -2.15, 0.3, 0.1); for (const y of [0.14, 0.48]) P.cyl(C.iron, 0.355, 0.345, 0.04, 12, -2.15, y, 0.1);
    for (const [dx, dz, t, a] of [[-0.12, 0, 0.16, 0.3], [0.1, 0.1, -0.14, -0.2], [0.04, -0.14, 0.04, 0.5]]) { const h = P.p(-2.15 + dx, 0.3, 0.1 + dz), e = P.p(-2.15 + dx - t * 1.3, 1.45 + a * 0.2, 0.1 + dz * 1.8), m = h.map((q, i) => q + (e[i] - q) * 0.6); P.B.tube(h, m, 0.035, 0.06, 8, '#7a4628'); P.B.tube(m, e, 0.075, 0.1, 9, '#8a5230'); P.B.orb(0.1, '#8a5230', { pos: e }, 10, 7); for (let i = 0; i < 6; i++) P.B.orb(0.024, '#ffcf4a', { pos: [e[0] + Math.sin(i * 1.05) * 0.1, e[1] - 0.14 * (i % 2), e[2] + Math.cos(i * 1.05) * 0.1] }, 6, 5); }
    // 두드리는 모루돌과 천막
    P.rock(0.36, 1.05, 0.22, 0.42, [1.2, 0.72, 1], 71, '#7a7f8c', '#c4c9d4'); P.K.D.cyl(0.2, 0.2, 0.02, 12, '#ffe08a', { pos: P.p(1.05, 0.475, 0.42) });
    for (const s of [1, -1]) pole(P, s * 2.45, -1.7, 3.0, 0.07); cloth(P, [-2.45, 2.95, -1.7], [2.45, 2.95, -1.7], 1.1, '#e8b83a', 0.12, { nx: 12, ny: 3, across: true, cols: ['#e8b83a', '#7a3a1e', '#e8b83a', '#7a3a1e', '#e8b83a', '#7a3a1e', '#e8b83a', '#7a3a1e', '#e8b83a', '#7a3a1e', '#e8b83a', '#7a3a1e'] });
    lampLine(P, [-2.45, 2.95, -1.6], [2.45, 2.95, -1.6], 5, 0.3, 2);
  },
  // 묵 파는 자리: 상과 멍석, 김 나는 가마솥
  muk(P) {
    mat(P, 2.5, 1.7, 0, 0.03, 0.2, 0.06); P.box('#8a5c34', 1.1, 0.06, 0.62, 0, 0.34, 0.1); for (const x of [1, -1]) for (const z of [1, -1]) P.box('#6a4632', 0.06, 0.32, 0.06, x * 0.48, 0.16, 0.1 + z * 0.24);
    for (const [x, z] of [[-0.3, 0.05], [0.28, 0.16]]) { P.cyl('#f4f0e6', 0.17, 0.13, 0.05, 14, x, 0.395, z); for (let i = 0; i < 4; i++) P.box('#a08a74', 0.07, 0.055, 0.14, x - 0.09 + i * 0.06, 0.44, z, [0, 0.2, 0]).det('#d8402f', 0.02, 0.06, 0.05, x - 0.09 + i * 0.06, 0.445, z); } P.jar('#e8e2d4', 0.09, 0.02, 0.37, -0.08); for (const x of [-0.05, 0.1]) P.cyl('#f4f0e6', 0.045, 0.032, 0.045, 9, x, 0.39, 0.26);
    // 솥과 아궁이
    for (let i = 0; i < 8; i++) { const a = i * PI / 4; P.rock(0.2, 1.95 + Math.sin(a) * 0.42, 0.16, -0.5 + Math.cos(a) * 0.42, [1, 1, 1], 90 + i, C.stoneD, C.stone); } lat(P, C.iron, [[0.001, 0.2], [0.3, 0.24], [0.44, 0.44], [0.47, 0.5], [0.38, 0.5], [0.001, 0.44]], 1.95, 0, -0.5, 16, { color2: '#6a7080' }); P.K.D.cyl(0.37, 0.37, 0.015, 16, '#c8b49a', { pos: P.p(1.95, 0.485, -0.5) }); P.K.Lm.orb(0.2, '#ff8a3a', { pos: P.p(1.95, 0.12, -0.08), scale: [1.1, 0.7, 0.6], color2: '#ffd070' }, 10, 7);
    P.jar('#7a5238', 0.3, -1.7, 0, -0.5); P.jar('#8a5a3a', 0.22, -2.1, 0, 0.02); pole(P, -1.1, -0.95, 2.5, 0.055); P.box('#6a4632', 1.1, 0.06, 0.07, -0.92, 2.4, -0.95); for (const s of [1, -1]) P.det(C.rope, 0.02, 0.2, 0.02, -0.72 + s * 0.2, 2.28, -0.95); plaque(P, '묵', -0.72, 1.92, -0.95, 0.56, 0.56, '#f4e6c4', '#3a2a22', 0); impLamp(P, -1.3, 2.02, -0.86, 0.95, WARM, WARM2);
  },
  // 모닥불과 통나무
  fire(P) { mat(P, 1.5, 1.0, 1.5, 0.035, -0.5, -0.9, '#c8a85c'); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; P.rock(0.17, Math.sin(a) * 0.62, 0.08, Math.cos(a) * 0.62, [1, 0.8, 1], 51 + i, C.stoneD, C.stone); } P.K.D.cyl(0.55, 0.58, 0.05, 12, '#3a302c', { pos: P.p(0, 0.03, 0) }); for (let i = 0; i < 6; i++) { const a = i * 1.05; P.B.tube(P.p(Math.sin(a) * 0.44, 0.04, Math.cos(a) * 0.44), P.p(Math.sin(a) * 0.04, 0.72 + (i % 3) * 0.06, Math.cos(a) * 0.04), 0.055, 0.036, 6, i % 2 ? C.woodD : C.wood); } for (let i = 0; i < 6; i++) P.K.Lm.orb(0.085, i % 2 ? '#3ac8f0' : '#a0fff0', { pos: P.p(Math.sin(i * 2.4) * 0.2, 0.1, Math.cos(i * 2.4) * 0.2), scale: [1, 0.6, 1] }, 6, 4); },
  // 둘레의 등 기둥 하나(줄은 lines 에서 잇는다)
  post(P) { pole(P, 0, 0, 3.5, 0.075, '#6a4632'); P.box('#6a4632', 0.7, 0.06, 0.07, 0, 3.28, 0); for (let i = 0; i < 4; i++) P.rock(0.17, Math.sin(i * 1.6) * 0.16, 0.06, Math.cos(i * 1.6) * 0.16, [1, 0.7, 1], 60 + i, C.stoneD, C.stone); impLamp(P, 0.28, 2.9, 0, 1.05); ['#c8302a', '#e8b83a', '#2f8a6c', '#3a6ad0'].forEach((c, i) => P.cyl(c, 0.088, 0.088, 0.07, 8, 0, 2.2 + i * 0.075, 0)); },
};

// 자리 [이름, x, z, 바라보는 쪽, 비켜 가야 하는 원들([x, z, r] 자리 좌표)]
const LAY = [
  ['gate', 0, 12.4, 0, [[2.35, 0, 0.35], [-2.35, 0, 0.35]]], ['ssireum', 0, -2.2, 0, [[0, -1.2, 0.8], [1.7, -1.1, 0.7], [-1.6, -1.0, 0.7]]],
  ['dance', -10.1, 0.6, PI / 2, [[0, 0, 1.5], [1.2, 0, 1.3], [-1.2, 0, 1.3]]], ['fish', 10.6, 0.4, -PI / 2, [[0, 0, 0.9], [1.6, 0.3, 0.9], [-1.8, 0.3, 0.8], [0, -1.2, 1.2]]],
  ['shade', -6.9, -9.6, 0.42, [[0, -0.2, 1.6], [-3.5, -0.2, 0.9], [2.9, -0.3, 0.8]]], ['club', 6.9, -9.6, -0.42, [[0, -1.1, 1.7], [-2.1, 0.1, 0.45], [1.05, 0.42, 0.45]]],
  ['muk', -7.4, 8.4, 0.95, [[0, 0.1, 0.7], [1.95, -0.5, 0.6], [-1.8, -0.4, 0.5]]], ['fire', 7.2, 8.0, -0.7, [[0, 0, 0.75]]],
  ['post', -12.8, 5.2, 1.4, [[0, 0, 0.3]]], ['post', 12.8, 5.6, -1.4, [[0, 0, 0.3]]], ['post', -12.3, -5.6, 0.9, [[0, 0, 0.3]]], ['post', 12.3, -5.6, -0.9, [[0, 0, 0.3]]],
];
const POSTS = [[-12.8, 5.2], [-2.6, 12.4], [2.6, 12.4], [12.8, 5.6], [12.3, -5.6], [-12.3, -5.6]], LINES = [[0, 1], [2, 3], [3, 4], [5, 0]];

const cache = new Map();
export function piece(kind) {
  let e = cache.get(kind);
  if (!e) { const K = kit(); MAKE[kind](new Part(K)); cache.set(kind, e = finishKit(K)); }
  const g = makeGroup(e, 'nm_' + kind); return g;
}
// 땅을 따라 깐 씨름판: 모래와 두 가닥으로 꼰 짚 밧줄
export function ring(spot, y0) {
  const S = new Builder(), at = (x, z) => { const [wx, wz] = toWorld(spot, RING.x + x, RING.z + z); return groundAt(wx, wz) - y0; }, seg = 48, rows = 9, pos = [], col = [], id = [], c = new THREE.Color(), a0 = new THREE.Color('#ecd6a0'), a1 = new THREE.Color('#cfae72');
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= seg; i++) { const r = (j / rows) * (RING.r - 0.02), a = (i / seg) * TAU, x = Math.sin(a) * r, z = Math.cos(a) * r, n = Math.sin(x * 3.1 + z * 1.7) * Math.sin(z * 2.7 - x * 1.3), sw = Math.sin(a * 5 + r * 2.6) * 0.5 + 0.5; pos.push(x, at(x, z) + 0.06 + 0.05 * (1 - (r / RING.r) ** 2) + n * 0.012, z); c.copy(a0).lerp(a1, 0.28 + n * 0.22 + sw * 0.18 + (j === rows ? 0.2 : 0)); col.push(c.r, c.g, c.b); }
  for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; id.push(a, b, a + 1, a + 1, b, b + 1); }
  const sand = new THREE.BufferGeometry(); sand.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sand.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); sand.setIndex(id); sand.computeVertexNormals();
  const N = 132, R = RING.r + 0.06, P = (u, k) => { const a = u * TAU, w = u * TAU * 34 + k * PI, r = R + Math.cos(w) * 0.062; return [Math.sin(a) * r, at(Math.sin(a) * R, Math.cos(a) * R) + 0.11 + Math.sin(w) * 0.062, Math.cos(a) * r]; };
  for (const k of [0, 1]) S.sweep(Array.from({ length: N * 2 + 1 }, (_, i) => ({ p: P(i / (N * 2), k), r: 0.078, col: k ? '#d8b25c' : '#e8cc84' })), { seg: 6 });
  for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4, x = Math.sin(a) * R, z = Math.cos(a) * R, y = at(x, z); S.orb(0.16, '#c8302a', { pos: [x, y + 0.13, z], scale: [1, 0.8, 1] }, 10, 7); }
  const g = new THREE.Group(), m = new THREE.Mesh(sand, baseMaterial()), rg = S.build(), rope = new THREE.Mesh(rg, baseMaterial()), ol = new THREE.Mesh(outlineGeometry(rg), propOutline({ thick: 0.018 }));
  m.receiveShadow = rope.receiveShadow = rope.castShadow = true; ol.userData.outline = true; g.add(m, rope, ol); g.userData.own = [sand, rg]; return g;
}

// 바닥에 깐 멍석이 비탈에 묻히지 않게 땅의 기울기를 따라 눕힌다
export const lean = (g, r = 1.8) => {
  const { x, z } = g.position, n = new THREE.Vector3(groundAt(x - r, z) - groundAt(x + r, z), 2 * r, groundAt(x, z - r) - groundAt(x, z + r)).normalize();
  g.quaternion.premultiply(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n)); g.updateMatrixWorld(true);
};
// 장터 하나. parts: [{ g, x, z, kind }] 차례로 튀어나온다, lamps: 등불 자리, solids: 비켜 가야 하는 원(세계 좌표)
export function buildMarket(i) {
  const s = SPOTS[i], root = new THREE.Group(), parts = [], lamps = [], solids = []; root.name = 'nightmarket';
  const add = (g, x, z, yaw, kind, y = null) => { const [wx, wz] = toWorld(s, x, z); g.position.set(wx, y ?? groundAt(wx, wz), wz); g.rotation.y = s.r + yaw; g.updateMatrixWorld(true); root.add(g); parts.push({ g, x: wx, z: wz, kind, y: g.position.y }); return g; };
  const [rx, rz] = toWorld(s, RING.x, RING.z); add(ring(s, groundAt(rx, rz)), RING.x, RING.z, 0, 'ring');
  for (const [kind, x, z, yaw, hard] of LAY) { const g = add(piece(kind), x, z, yaw, kind), c = Math.cos(yaw), k = Math.sin(yaw); if (kind === 'fire' || kind === 'muk') lean(g); for (const [lx, lz, r] of hard) { const [wx, wz] = toWorld(s, x + lx * c + lz * k, z - lx * k + lz * c); solids.push([wx, wz, r]); } }
  // 기둥 사이의 등 줄은 자리마다 땅 높이가 달라 그때그때 짓는다
  { const K = kit(), P = new Part(K), y0 = groundAt(s.x, s.z), top = POSTS.map(([x, z], k) => { const [wx, wz] = toWorld(s, x, z); return [x, groundAt(wx, wz) - y0 + (k === 1 || k === 2 ? 3.35 : 3.4), z]; }); LINES.forEach(([a, b], k) => lampLine(P, top[a], top[b], 5, 0.7, k)); const e = finishKit(K), g = makeGroup(e, 'nm_lines'); g.userData.own = [e.main, e.hull, e.lamp]; add(g, 0, 0, 0, 'lines', y0); }
  const v = new THREE.Vector3();
  for (const { g } of parts) g.traverse((m) => { if (m.userData.lamp) for (const o of lampSpots(m)) { v.set(...o).applyMatrix4(m.matrixWorld); if (!lamps.some((q) => Math.hypot(q.x - v.x, q.y - v.y, q.z - v.z) < 0.8)) lamps.push({ x: v.x, y: v.y, z: v.z, s: 0.62 }); } });
  return { i, spot: s, root, parts, lamps, solids, dispose() { root.removeFromParent(); for (const { g } of parts) for (const q of g.userData.own || []) q?.dispose(); } };
}
// 불빛 메시에서 등 하나하나의 가운데를 찾는다
export function lampSpots(mesh) {
  const pos = mesh.geometry.attributes.position, m = new Map(), out = [];
  for (let i = 0; i < pos.count; i += 2) { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), k = Math.round(x / 0.9) + ',' + Math.round(y / 0.9) + ',' + Math.round(z / 0.9); let g = m.get(k); if (!g) m.set(k, g = [0, 0, 0, 0]); g[0] += x; g[1] += y; g[2] += z; g[3]++; }
  for (const g of [...m.values()].sort((a, b) => b[3] - a[3])) { const p = [g[0] / g[3], g[1] / g[3], g[2] / g[3]]; if (!out.some((o) => Math.hypot(o[0] - p[0], o[1] - p[1], o[2] - p[2]) < 1)) out.push(p); }
  return out;
}

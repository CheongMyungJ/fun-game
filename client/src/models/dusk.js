// 해거름의 건물과 물건: 까치 둥지 나무, 달토끼의 절구, 하늘에서 떨어진 썩은 동아줄과 새 동아줄, 새끼 틀, 할머니 차림의 허수아비.
// structures.js 의 도구로 짓고 BUILD 에 보탠다(자리는 shared/world.js)
import * as THREE from 'three';
import { Builder, WHITE_UV, shade as shadeRaw } from './util.js';
import { hash3, limb, blade, leafCanopy, Cards, LEAF } from './propkit.js';
import { C, BUILD, Part } from './structures.js';
import { sheet } from './village.js';

const PI = Math.PI, TAU = PI * 2, shade = (c, k) => shadeRaw(c, k, 0.5), rnd = (i, s = 1) => hash3(i, s, 11, 37);

// ---------------------------------------------------------------- 꼬인 줄
// 세 가닥을 꼰 줄. 정점이 가닥을 따라 돌아가 골이 또렷하다. pts [[x, y, z, r]…]. turns 도는 바퀴 수. cols (0 줄 시작 … 1 끝, 골에서 솟은 높이 0..1) → 색
export function twisted(B, pts, cols, { turns = 3, seg = 12, sub = 5, strands = 3, deep = 0.2 } = {}) {
  const cur = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]))), n = (pts.length - 1) * sub, fr = cur.computeFrenetFrames(n, false), at = [];
  for (let i = 0; i <= n; i++) at.push(cur.getPoint(i / n));
  const rad = (v) => { const q = v * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(q)), k = q - i; return pts[i][3] + (pts[i + 1][3] - pts[i][3]) * k; };
  const bump = (u) => Math.sqrt(Math.abs(Math.sin(u * strands * PI)));
  sheet(B, (u, v) => {
    const i = Math.round(v * n), a = (u + v * turns) * TAU, r = rad(v) * (1 - deep + deep * bump(u)), N = fr.normals[i], M = fr.binormals[i], p = at[i], c = Math.cos(a) * r, s = Math.sin(a) * r;
    return [p.x + N.x * c + M.x * s, p.y + N.y * c + M.y * s, p.z + N.z * c + M.z * s];
  }, seg, n, (u, v) => cols(v, bump(u)), () => WHITE_UV);
}
const lerpc = (a, b, k) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), Math.max(0, Math.min(1, k))).getHexString();
// 풀린 끝: 가닥가닥 벌어진 올
export function frayed(B, x, y, z, r, n, len, c0, c1, down = true, seed = 1) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.399, k = 0.3 + 0.7 * rnd(i, seed), l = len * (0.55 + rnd(i, seed + 1) * 0.6), d = down ? -1 : 1, q = r * 0.6;
    const p0 = [x + Math.cos(a) * q, y, z + Math.sin(a) * q], p1 = [x + Math.cos(a) * (q + r * k), y + d * l * 0.55, z + Math.sin(a) * (q + r * k)], p2 = [x + Math.cos(a + 0.4) * (q + r * k * 2.1), y + d * l, z + Math.sin(a + 0.4) * (q + r * k * 2.1)];
    B.tube(p0, p1, r * 0.16, r * 0.11, 4, i % 2 ? c0 : c1); B.tube(p1, p2, r * 0.11, r * 0.02, 4, i % 3 ? c1 : c0);
  }
}
// 사려 놓은 줄 뭉치
function coil(B, x, z, R, r, n, c0, c1, y0 = 0) {
  for (let i = 0; i < n; i++) {
    const rr = R - i * r * 0.42, y = y0 + r * (0.8 + i * 1.35), o = i * 1.1, w = 0.06 * R;
    twisted(B, Array.from({ length: 11 }, (_, k) => { const a = o + (k / 10) * TAU * 0.98; return [x + Math.cos(a) * (rr + w * Math.sin(a * 3 + i)), y + Math.sin(a * 2 + i) * r * 0.2, z + Math.sin(a) * (rr + w * Math.cos(a * 2 + i)), r]; }), (v, b) => lerpc(c0, c1, b), { turns: 4, seg: 12, sub: 3 });
  }
}

// ---------------------------------------------------------------- 까치집을 인 늙은 은행나무
function magpie(K, x, y, z, yaw, fly = false) {
  const B = K.B, P = new Part(K, x, y, z, yaw), bk = '#1f2433', bl = '#2f56a0', wh = '#f8f6f0';
  P.orb(bk, 0.13, 0, 0.16, 0, [0.85, 0.9, 1.35], 10, 7); P.orb(wh, 0.112, 0, 0.115, 0.045, [0.92, 0.86, 1.2], 9, 6); P.orb(bk, 0.088, 0, 0.29, 0.15, [1, 1, 1.05], 9, 7);
  P.cone('#2a2c34', 0.028, 0.12, 5, 0, 0.28, 0.27, [PI / 2, 0, 0]); for (const s of [1, -1]) P.det('#f4f4f4', 0.014, 0.016, 0.02, s * 0.077, 0.315, 0.19);
  P.box(bl, 0.05, 0.016, 0.42, 0, 0.17, -0.34, [0.22, 0, 0]); P.box(bk, 0.085, 0.014, 0.26, 0, 0.185, -0.26, [0.22, 0, 0]);
  for (const s of [1, -1]) {
    if (fly) { P.box(bk, 0.34, 0.014, 0.17, s * 0.25, 0.26, -0.02, [0, s * 0.25, s * 0.4]); P.box(wh, 0.2, 0.014, 0.12, s * 0.42, 0.34, -0.07, [0, s * 0.5, s * 0.4]); } else { P.orb(bl, 0.1, s * 0.095, 0.17, -0.06, [0.3, 0.62, 1.5], 8, 5); P.orb(wh, 0.07, s * 0.108, 0.2, 0.01, [0.26, 0.5, 1.2], 7, 5); }
    P.tube('#2a2c34', [s * 0.04, 0.06, 0.02], [s * 0.045, -0.02, 0.04], 0.01, 0.01, 4);
  }
  return B;
}
function twigNest(K, x, y, z, r) {
  const B = K.B, tw = ['#5b412d', '#7a5a3e', '#94724e', '#463224'];
  for (let i = 0; i < 74; i++) {
    const a = i * 2.399, h = 1 - (2 * (i + 0.5)) / 74, q = Math.sqrt(1 - h * h) * r, px = x + Math.cos(a) * q, py = y + h * r * 0.82, pz = z + Math.sin(a) * q, d = r * (0.42 + rnd(i) * 0.34), tz = (rnd(i, 3) - 0.5) * 1.1;
    B.tube([px + Math.sin(a) * d, py + tz * d, pz - Math.cos(a) * d], [px - Math.sin(a) * d, py - tz * d, pz + Math.cos(a) * d], 0.026, 0.011, 4, tw[i % 4]);
  }
  B.orb(r * 0.86, '#3a2a20', { pos: [x, y, z], scale: [1, 0.82, 1] }, 9, 6);
  B.cyl(r * 0.3, r * 0.26, 0.05, 9, '#17100e', { pos: [x + r * 0.62, y + 0.05, z + r * 0.62], rot: [PI / 2, 0, -PI / 4], order: 'YXZ' });
}
function magpieTree(K) {
  const B = K.B, P = new Part(K), b0 = '#5a463a', b1 = '#8d745e', streak = '#3c2e28';
  limb(B, [[0, -0.3, 0, 1.1], [0.03, 0.5, 0, 0.84], [0.12, 1.7, 0.04, 0.68], [0.0, 3.0, 0, 0.58], [-0.16, 4.4, 0.08, 0.44], [0.05, 5.8, 0.02, 0.3], [0.12, 7.6, 0, 0.16]], { seg: 10, c0: b0, c1: b1, streak, seed: 31, cap: null });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.2, c = Math.cos(a), s = Math.sin(a); limb(B, [[c * 0.45, 0.8, s * 0.45, 0.3], [c * 1.1, 0.26, s * 1.1, 0.22], [c * 1.8, -0.12, s * 1.8, 0.08]], { seg: 6, c0: b0, c1: b0, seed: 40 + i }); }
  const br = [[1, 0.2, 2.9, 2.9, 5.5, 0.7], [-0.9, 0.5, 3.1, -2.9, 5.6, 1.5], [0.2, -1, 3.5, 0.9, 6.1, -2.8], [-0.4, 0.9, 3.8, -1.0, 6.7, 2.7], [0.7, 0.7, 4.4, 1.9, 7.1, 1.9], [-0.8, -0.6, 4.2, -2.1, 7.0, -1.7]];
  for (const [dx, dz, y0, x1, y1, z1] of br) {
    const x0 = dx * 0.34, z0 = dz * 0.34, mx = x0 + (x1 - x0) * 0.52, my = y0 + (y1 - y0) * 0.6, mz = z0 + (z1 - z0) * 0.52;
    limb(B, [[x0, y0, z0, 0.27], [mx, my, mz, 0.18], [x1, y1, z1, 0.08]], { seg: 6, c0: b1, c1: b1, cap: null });
    for (const s of [1, -1]) limb(B, [[mx, my, mz, 0.1], [mx + (x1 - x0) * 0.2 + s * z1 * 0.2, my + 0.85, mz + (z1 - z0) * 0.2 - s * x1 * 0.2, 0.03]], { seg: 4, c0: b1, c1: b1 });
  }
  K.F = { S: new Builder(), K: new Cards() };
  // 가지 끝마다 따로 뭉친 노란 잎. 사이로 까치집이 드러난다
  [[2.9, 6.3, 0.8, 1.5, 0.74], [-3.1, 6.5, 1.6, 1.5, 0.74], [1.0, 6.9, -3.0, 1.5, 0.74], [-1.1, 7.6, 2.9, 1.35, 0.74], [2.1, 7.9, 2.0, 1.2, 0.76], [-2.3, 7.8, -1.8, 1.35, 0.76], [1.2, 8.9, -0.9, 1.2, 0.76], [-1.0, 9.1, 0.5, 1.1, 0.76]].forEach((b, i) =>
    leafCanopy(K.F.S, K.F.K, [b, [b[0] + (rnd(i) - 0.5) * 1.6, b[1] - 0.25, b[2] + (rnd(i, 2) - 0.5) * 1.6, b[3] * 0.7, 0.72]], { c0: '#d08c2c', c1: '#f8c847', hi: '#ffec90', dark: '#a06a26', bend: 0.5, flat: 0.2, seed: 47 + i, cards: 2, inner: 1, size: 1.2, cells: LEAF.round }));
  // 까치집 셋과 까치 다섯
  twigNest(K, 0.15, 7.6, 0.05, 0.78); twigNest(K, 1.75, 5.05, 0.4, 0.55); twigNest(K, -1.3, 5.75, 1.75, 0.48);
  magpie(K, 0.35, 8.2, 0.25, 0.6); magpie(K, 2.2, 5.42, 0.75, 1.3); magpie(K, -2.0, 5.02, 1.05, -0.4); magpie(K, -0.75, 1.0, 1.75, 0.2); magpie(K, 1.35, 0.02, 1.65, -0.8);
  // 줄기에 두른 새끼줄과 아이들이 걸어 둔 헝겊
  twisted(B, Array.from({ length: 15 }, (_, k) => { const a = (k / 14) * TAU * 0.995; return [0.11 + Math.cos(a) * 0.76, 1.55, 0.04 + Math.sin(a) * 0.76, 0.075]; }), (v, b) => lerpc('#6e5226', '#ecd08a', b), { turns: 9, seg: 12, sub: 4 });
  const dye = ['#e8503a', '#fbf6ea', '#3a6ad0', '#f6d040'];
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.3, h = 0.44 + (i % 3) * 0.14; K.D.box(0.13, h, 0.02, dye[i % 4], { pos: [0.11 + Math.sin(a) * 0.83, 1.48 - h / 2, 0.04 + Math.cos(a) * 0.83], rot: [0, a, 0] }); }
  // 모이를 놓아 둔 돌
  P.rock(0.5, 1.15, 0.05, 1.6, [1.5, 0.42, 1.1], 55); P.orb('#a83a2a', 0.13, 1.0, 0.27, 1.65, [1.4, 0.4, 1.2], 8, 5); for (let i = 0; i < 9; i++) P.orb('#d86a48', 0.03, 0.8 + rnd(i) * 0.6, 0.3, 1.45 + rnd(i, 2) * 0.35, [1, 0.8, 1], 5, 4);
}
const big0 = BUILD.bigtree;
BUILD.bigtree = (K, v) => (v === 'magpie' ? magpieTree(K) : big0(K, v));

// ---------------------------------------------------------------- 달토끼의 절구: 달빛 도는 나무 절구에 갓 찧은 떡, 곁에 세운 공이
BUILD.mortar = (K) => {
  const P = new Part(K), B = K.B, w0 = '#a58a86', w1 = '#e9d8c8', band = '#5f6aa8';
  const V = [[0.62, 0], [0.6, 0.1], [0.47, 0.34], [0.4, 0.5], [0.46, 0.66], [0.66, 0.92], [0.74, 1.12], [0.72, 1.2], [0.6, 1.18], [0.5, 1.02], [0.3, 0.9], [0.001, 0.88]];
  B.lathe(V, 20, w0, { color2: w1 }); B.lathe([[0.42, 0.45], [0.455, 0.47], [0.455, 0.53], [0.42, 0.55]], 18, band); B.lathe([[0.735, 1.04], [0.765, 1.06], [0.765, 1.11], [0.735, 1.13]], 20, band);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; P.det(shade(w0, -0.1), 0.02, 0.28, 0.02, Math.sin(a) * 0.55, 0.78, Math.cos(a) * 0.55, [0.56 * Math.cos(a), 0, -0.56 * Math.sin(a)]); }
  // 떡과 흩어진 쌀가루
  B.orb(0.5, '#fbf7ee', { pos: [0, 1.0, 0], scale: [1, 0.5, 1], color2: '#ffffff' }, 14, 8); B.orb(0.24, '#ffffff', { pos: [0.14, 1.22, 0.05], scale: [1, 0.7, 1] }, 10, 6); B.orb(0.15, '#fdf9f0', { pos: [0.6, 1.2, 0.26], scale: [0.7, 0.6, 1] }, 8, 5);
  for (let i = 0; i < 12; i++) { const a = i * 2.4, r = 0.85 + rnd(i) * 0.7; P.orb('#f7f2ea', 0.05 + rnd(i, 2) * 0.05, Math.cos(a) * r, 0.02, Math.sin(a) * r, [1.3, 0.35, 1.3], 6, 4); }
  // 공이
  B.sweep([{ p: [-0.95, 0.05, 0.3], r: 0.16, col: w1 }, { p: [-0.82, 0.5, 0.22], r: 0.15, col: w1 }, { p: [-0.7, 0.95, 0.14], r: 0.07, col: w0 }, { p: [-0.6, 1.3, 0.08], r: 0.065, col: w0 }, { p: [-0.5, 1.66, 0.02], r: 0.14, col: w1 }, { p: [-0.38, 2.1, -0.06], r: 0.15, col: w1 }], { seg: 10, capEnd: 'round', capStart: 'round', capSeg: 3 });
  // 떡판과 담아 둔 송편
  P.box('#8a6a58', 0.86, 0.07, 0.46, 0.95, 0.2, 0.62, [0, 0.5, 0]); for (const s of [1, -1]) P.box('#6f5446', 0.08, 0.16, 0.4, 0.95 + s * 0.3, 0.08, 0.62 - s * 0.16, [0, 0.5, 0]);
  for (let i = 0; i < 6; i++) P.orb(['#ffffff', '#cfe6b8', '#f7d3dc'][i % 3], 0.085, 0.72 + (i % 3) * 0.23, 0.28, 0.6 - (i % 3) * 0.11 + (i > 2 ? 0.17 : 0), [1.25, 0.7, 0.8], 8, 6);
};

// ---------------------------------------------------------------- 썩은 동아줄: 하늘 저 위에서 늘어진 굵은 줄. 아래는 닳아 끊기고, 떨어진 토막이 밑에 사려 있다
BUILD.oldrope = (K) => {
  const P = new Part(K), B = K.B, c0 = '#2e251e', c1 = '#a08a5e', moss = '#5d7040', H = 34;
  const pts = Array.from({ length: 13 }, (_, i) => { const v = i / 12, y = 2.5 + (H - 2.5) * v; return [Math.sin(v * 7) * 0.5 * (1 - v), y, Math.cos(v * 5.2) * 0.36 * (1 - v), 0.46 * (1 - v * 0.86) * (v < 0.02 ? 0.72 : 1)]; });
  twisted(B, pts, (v, b) => lerpc(lerpc(c0, c1, b), moss, b * 0.65 * Math.max(0, Math.sin(v * 38) * 0.6 + 0.3) * (1 - v)), { turns: 10, seg: 12, sub: 7, deep: 0.3 });
  frayed(B, pts[0][0], 2.62, pts[0][2], 0.4, 17, 1.35, c1, c0, true, 3);
  // 터진 올이 줄 옆으로 삐져나온다
  for (let i = 0; i < 9; i++) { const q = pts[1 + (i % 4)], a = i * 1.9, r = q[3]; B.tube([q[0] + Math.cos(a) * r * 0.8, q[1] + i * 0.13, q[2] + Math.sin(a) * r * 0.8], [q[0] + Math.cos(a) * (r + 0.35), q[1] + i * 0.13 - 0.4, q[2] + Math.sin(a) * (r + 0.35)], 0.05, 0.008, 4, i % 2 ? c1 : c0); }
  coil(B, 0.1, 0.05, 0.95, 0.27, 3, c0, c1);
  twisted(B, [[0.9, 0.24, 0.3, 0.26], [1.5, 0.22, 0.7, 0.26], [1.95, 0.2, 0.2, 0.24], [2.5, 0.16, -0.1, 0.2]], (v, b) => lerpc(c0, c1, b), { turns: 1.3, seg: 12, sub: 4 });
  for (let i = 0; i < 8; i++) { const a = -0.25 + (i - 4) * 0.2; B.tube([2.45, 0.16, -0.08], [2.95 + (i % 3) * 0.12, 0.06 + (i % 2) * 0.12, -0.12 + Math.sin(a) * 0.7], 0.045, 0.01, 4, i % 2 ? c1 : c0); }
  // 줄에 돋은 버섯과 이끼
  for (const [x, y, z, r] of [[-0.75, 0.55, 0.5, 0.17], [-0.92, 0.42, 0.28, 0.12], [0.5, 1.0, 0.72, 0.13]]) { P.cyl('#efe2cc', r * 0.28, r * 0.36, r * 1.3, 7, x, y + r * 0.4, z); P.orb('#9a5a8a', r, x, y + r * 1.15, z, [1, 0.55, 1], 9, 6, { color2: '#d49ac4' }); }
  for (let i = 0; i < 9; i++) { const a = i * 2.1; blade(B, [Math.cos(a) * 1.25, 0, Math.sin(a) * 1.25], [Math.cos(a) * 0.4, 1, Math.sin(a) * 0.4], 0.5, 0.05, '#5a6a3a', '#93a45a', { bow: 0.2, thin: 0.3 }); }
};

// ---------------------------------------------------------------- 하늘에서 드리운 새 동아줄: 금빛으로 빛난다
BUILD.skyrope = (K) => {
  const P = new Part(K), B = K.B, L = K.Lm, H = 46;
  const pts = Array.from({ length: 12 }, (_, i) => { const v = i / 11; return [Math.sin(v * 6) * 0.25 * (1 - v), 0.95 + (H - 0.95) * v, Math.cos(v * 5) * 0.2 * (1 - v), 0.22 * (1 - v * 0.8)]; });
  twisted(L, pts, (v, b) => lerpc('#a8581c', '#ffe08a', b), { turns: 26, seg: 12, sub: 18, deep: 0.3 });
  // 끝매듭과 오색 술, 매어 둔 방울
  B.orb(0.3, '#e0a43a', { pos: [pts[0][0], 0.98, pts[0][2]], scale: [1, 0.85, 1], color2: '#ffe08a' }, 12, 8); B.lathe([[0.26, 1.18], [0.31, 1.22], [0.31, 1.32], [0.26, 1.36]], 14, '#c4402f', { pos: [pts[0][0], 0, pts[0][2]] });
  const dye = ['#e8503a', '#ffd23e', '#3f7fdc', '#ffffff', '#4fae5c'];
  for (let i = 0; i < 15; i++) { const a = i * 2.4, r = 0.1 + (i % 3) * 0.07; B.tube([pts[0][0] + Math.cos(a) * 0.12, 0.86, pts[0][2] + Math.sin(a) * 0.12], [pts[0][0] + Math.cos(a) * r, 0.24 + (i % 4) * 0.05, pts[0][2] + Math.sin(a) * r], 0.035, 0.022, 5, dye[i % 5]); }
  for (const [y, a] of [[1.7, 0.4], [2.3, 2.6], [3.0, 4.4]]) { L.orb(0.1, '#ffd24a', { pos: [Math.cos(a) * 0.3, y, Math.sin(a) * 0.3], color2: '#fff6c8' }, 9, 7); B.tube([Math.cos(a) * 0.12, y + 0.2, Math.sin(a) * 0.12], [Math.cos(a) * 0.3, y + 0.06, Math.sin(a) * 0.3], 0.018, 0.014, 4, '#c4402f'); }
  // 떨어진 자리에 둘러 세운 돌
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + 0.3, r = 0.24 + rnd(i) * 0.14; P.rock(r, Math.cos(a) * 1.15, r * 0.4, Math.sin(a) * 1.15, [1, 0.9, 1], 70 + i, '#5a4a52', '#a08c8c'); }
};

// ---------------------------------------------------------------- 새끼 틀: 발로 밟아 짚을 꼬는 나무 틀과 큰 줄 바퀴
BUILD.ropewheel = (K) => {
  const P = new Part(K), B = K.B, w = '#8a6240', wd = '#5f412b', st = '#e8cc82';
  for (const z of [0.4, -0.4]) { P.box(wd, 2.1, 0.14, 0.14, 0, 0.12, z); for (const x of [-0.8, 0.75]) P.box(w, 0.13, 1.25, 0.12, x, 0.75, z, [0, 0, x > 0 ? -0.08 : 0.08]); P.box(w, 1.7, 0.12, 0.1, 0, 1.36, z); }
  for (const x of [-0.95, 0.95]) P.box(wd, 0.14, 0.14, 0.9, x, 0.2, 0);
  // 바퀴: 살 여덟, 감긴 새끼
  const cx = -0.12, cy = 1.0; B.cyl(0.06, 0.06, 1.1, 8, wd, { pos: [cx, cy, 0], rot: [PI / 2, 0, 0] });
  for (const z of [0.23, -0.23]) { B.add(new THREE.TorusGeometry(0.72, 0.05, 6, 26), w, { pos: [cx, cy, z] }); for (let i = 0; i < 4; i++) P.box(w, 1.4, 0.06, 0.05, cx, cy, z, [0, 0, (i / 4) * PI]); }
  for (let i = 0; i < 5; i++) B.add(new THREE.TorusGeometry(0.5 + (i % 2) * 0.035, 0.05, 6, 24), i % 2 ? st : shade(st, -0.12), { pos: [cx, cy, -0.17 + i * 0.085] });
  B.cyl(0.02, 0.02, 0.34, 6, wd, { pos: [cx + 0.3, cy, 0.62], rot: [PI / 2, 0, 0] }); P.box(wd, 0.36, 0.06, 0.05, cx + 0.15, cy, 0.5);
  // 짚을 먹이는 나팔과 짚단, 꼬여 나오는 새끼
  for (const z of [0.16, -0.16]) { B.cone(0.15, 0.34, 10, '#b88a56', { pos: [1.02, 1.12, z], rot: [0, 0, PI / 2] }); for (let i = 0; i < 6; i++) B.tube([1.1, 1.12, z], [1.62 + (i % 3) * 0.1, 1.02 + (i % 4) * 0.08, z + (i - 2.5) * 0.05], 0.014, 0.006, 4, i % 2 ? st : '#c8a552'); }
  B.tube([0.86, 1.12, 0], [cx + 0.55, cy + 0.1, 0], 0.035, 0.035, 7, st);
  for (let i = 0; i < 3; i++) { P.cyl('#e2c06a', 0.17, 0.2, 0.85, 10, 1.55, 0.2 + (i === 2 ? 0.32 : 0), i === 2 ? 0 : (i - 0.5) * 0.44, [0, 0, PI / 2]); P.cyl('#9a7434', 0.19, 0.19, 0.06, 10, 1.55, 0.2 + (i === 2 ? 0.32 : 0), i === 2 ? 0 : (i - 0.5) * 0.44, [0, 0, PI / 2]); }
  coil(B, -1.55, 0.05, 0.42, 0.075, 5, '#6e5226', '#f0d692');
  coil(B, -1.5, 0.85, 0.32, 0.06, 3, '#6e5226', '#f0d692');
};

// ---------------------------------------------------------------- 수수밭 허수아비: 할머니 저고리와 치마에 머릿수건. 흉내범과 꼭 닮아 헷갈린다
const straw0 = BUILD.strawman;
BUILD.strawman = (K, v) => {
  if (v !== 'susu') return straw0(K, v);
  const P = new Part(K), B = K.B, sk = '#7d5a78', jg = '#e8dcc4', st = ['#e6ca78', '#c8a552'];
  B.tube([0, 0, 0], [0.02, 2.1, 0], 0.06, 0.05, 7, C.wood); B.tube([-0.92, 1.5, 0], [0.92, 1.44, 0], 0.045, 0.04, 6, C.wood);
  // 치마: 주름을 잡고 밑단이 헤졌다
  sheet(B, (u, q) => { const a = u * TAU, r = 0.2 + q * (0.36 + 0.05 * Math.sin(a * 9)), rag = q === 1 ? rnd(Math.round(u * 26), 5) * 0.16 : 0; return [Math.sin(a) * r, 1.34 - q * 0.98 + rag, Math.cos(a) * r]; }, 26, 5, (u, q) => shade(sk, (Math.sin(u * TAU * 9) * 0.5 + 0.2 - q * 0.4) * 0.16), () => WHITE_UV, true);
  sheet(B, (u, q) => { const a = u * TAU, r = 0.19 + q * 0.35; return [Math.sin(a) * r, 1.33 - q * 0.9, Math.cos(a) * r]; }, 14, 1, '#4a3448', () => WHITE_UV);
  B.lathe([[0.25, 1.28], [0.27, 1.42], [0.24, 1.56], [0.12, 1.66], [0.001, 1.68]], 14, jg, { color2: '#fbf4e2' }); P.box('#a8485a', 0.09, 0.5, 0.03, 0.08, 1.22, 0.29, [-0.12, 0, 0.12]); P.box('#a8485a', 0.075, 0.42, 0.03, 0.16, 1.25, 0.28, [-0.12, 0, -0.1]);
  for (const s of [1, -1]) {
    B.tube([s * 0.14, 1.52, 0], [s * 0.68, 1.47 - s * 0.02, 0], 0.13, 0.17, 8, jg); P.box('#a8485a', 0.05, 0.35, 0.33, s * 0.7, 1.47 - s * 0.02, 0); B.box(0.09, 0.46, 0.02, '#ffffff', { pos: [s * 0.08, 1.48, 0.235], rot: [-0.1, 0, s * 0.42] });
    for (let i = 0; i < 7; i++) { const a = i * 0.9; B.tube([s * 0.7, 1.47, 0], [s * (0.95 + (i % 3) * 0.05), 1.44 + Math.sin(a) * 0.13, Math.cos(a) * 0.13], 0.016, 0.006, 4, st[i % 2]); }
  }
  // 얼굴과 머릿수건
  B.orb(0.225, '#e8d29a', { pos: [0.02, 1.9, 0.01], scale: [0.95, 1.05, 0.95], color2: '#f6e8bc' }, 12, 9);
  for (const s of [1, -1]) { P.det('#4a3626', 0.075, 0.022, 0.02, 0.02 + s * 0.08, 1.93, 0.215, [0, s * 0.3, s * 0.35]); P.orb('#e0846a', 0.035, 0.02 + s * 0.125, 1.85, 0.185, [1, 0.8, 0.3], 7, 5); }
  P.det('#4a3626', 0.1, 0.02, 0.02, 0.02, 1.8, 0.21);
  B.orb(0.255, '#fbf7ec', { pos: [0.02, 1.965, -0.02], scale: [1, 0.86, 0.98], color2: '#ffffff' }, 12, 8); P.box('#fbf7ec', 0.3, 0.1, 0.05, 0.02, 1.99, 0.2, [-0.25, 0, 0]);
  for (const s of [1, -1]) B.orb(0.07, '#f1ead8', { pos: [0.02 + s * 0.1, 1.72, -0.24], scale: [0.7, 1.6, 0.6], rot: [0.3, 0, s * 0.4] }, 7, 5);
  // 치맛단에 튄 붉은 수수물, 옆에 꽂힌 수수 두 대
  for (const [x, z, h, r] of [[0.75, 0.3, 1.75, 0.06], [-0.7, -0.25, 1.55, -0.08]]) { B.tube([x, 0, z], [x + r, h, z], 0.028, 0.018, 5, '#b8a452'); B.orb(0.1, '#a82a1e', { pos: [x + r * 1.1, h + 0.2, z], scale: [0.85, 2.3, 0.85], color2: '#d8503a' }, 8, 7); for (const [q, a] of [[0.4, 0.4], [0.62, 3.4], [0.8, 1.9]]) blade(B, [x + r * q, h * q, z], [Math.cos(a), 0.5, Math.sin(a)], 0.55, 0.045, '#9aa04a', '#d8d07a', { bow: 0.5, thin: 0.2 }); }
};

// ---------------------------------------------------------------- 수숫골 떡장수의 초가 앞: 매단 수수와 떡시루
const thatch0 = BUILD.house_thatch;
BUILD.house_thatch = (K, v) => {
  thatch0(K, v === 'susu' ? 3 : v);
  if (v !== 'susu') return;
  const P = new Part(K), B = K.B;
  // 처마에 거꾸로 매단 붉은 수수
  for (let i = 0; i < 8; i++) { const x = -2.2 + i * 0.36, y = 2.42; P.det(C.rope, 0.025, 0.3, 0.025, x, y + 0.12, 2.42); for (let k = 0; k < 3; k++) B.orb(0.075, k % 2 ? '#a8281c' : '#c8442e', { pos: [x + (k - 1) * 0.075, y - 0.22 - (k % 2) * 0.05, 2.42], scale: [0.9, 2.1, 0.9], rot: [0, 0, (k - 1) * 0.2] }, 7, 6); }
  // 화덕에 올린 질시루와 떡판
  const X = 1.9, Z = 3.2; P.cyl('#7a4e3c', 0.5, 0.58, 0.5, 12, X, 0.25, Z); K.Lm.box(0.34, 0.24, 0.03, '#ff8a2a', { pos: [X, 0.22, Z + 0.55] }); P.det('#2a1c1a', 0.44, 0.32, 0.03, X, 0.22, Z + 0.54);
  B.lathe([[0.001, 0.5], [0.36, 0.5], [0.5, 0.98], [0.53, 1.0], [0.53, 1.05], [0.45, 1.05], [0.44, 1.0]], 16, '#6a3f30', { pos: [X, 0, Z], color2: '#a06448' }); B.cyl(0.45, 0.45, 0.06, 16, '#a83a2c', { pos: [X, 1.0, Z] }); for (let i = 0; i < 14; i++) { const a = i * 2.4, r = 0.1 + (i % 4) * 0.09; P.orb('#7a2018', 0.028, X + Math.cos(a) * r, 1.04, Z + Math.sin(a) * r, [1, 0.8, 1], 5, 4); }
  (K.smoke ||= []).push([X, 1.2, Z]);
  P.box('#b98a5a', 1.3, 0.08, 0.62, 3.35, 0.62, 2.9); for (const a of [-0.5, 0.5]) for (const z of [2.7, 3.1]) P.box('#8a6240', 0.08, 0.6, 0.08, 3.35 + a, 0.3, z);
  for (let i = 0; i < 12; i++) P.orb(['#f8f0e4', '#d8604a', '#c8dca4'][Math.floor(i / 4)], 0.09, 2.95 + (i % 4) * 0.27, 0.72, 2.75 + Math.floor(i / 4) * 0.17, [1.1, 0.7, 0.8], 8, 6);
  P.box('#f6efe0', 0.4, 0.02, 0.5, 3.9, 0.675, 2.9);
};

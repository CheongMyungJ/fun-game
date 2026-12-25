// 무기를 짓는 데 함께 쓰는 연장: 단계마다의 재료 색, 칼날, 자루, 장식
import * as THREE from 'three';
import { shade, mix } from './util.js';

const PI = Math.PI;
export const GRIP_Y = -0.045;
const g = GRIP_Y;

export const TIER = [
  null,
  { size: 0.97, metal: '#a9a39a', metal2: '#d6cfc2', guard: '#7d5f40', wrap: '#5a3f2a', wood: '#8a5c36', accent: '#b08a54', gem: '#8fd0c0', glow: null },
  { size: 1.0, metal: '#8f9cac', metal2: '#d8e2ec', guard: '#474c5a', wrap: '#2c2c38', wood: '#6e4628', accent: '#d8483a', gem: '#e0564a', glow: null },
  { size: 1.05, metal: '#cfd9e4', metal2: '#f1f6fb', guard: '#c9a23f', wrap: '#22304f', wood: '#4a2f1c', accent: '#3a7bd5', gem: '#58b8f0', glow: null },
  { size: 1.1, metal: '#e2ecf8', metal2: '#ffffff', guard: '#e8c35a', wrap: '#7a1f24', wood: '#6a1f1c', accent: '#d8402f', gem: '#8ad8ff', glow: '#9fdcff' },
  { size: 1.16, metal: '#ffe0a0', metal2: '#fffdf0', guard: '#ffcf5a', wrap: '#3a1a10', wood: '#e08a2a', accent: '#ff8a2a', gem: '#ffb347', glow: '#ffa63a' },
  { size: 1.2, metal: '#a4f2e6', metal2: '#ffffff', guard: '#e8483a', wrap: '#2a1050', wood: '#1f6f74', accent: '#ff5a4a', gem: '#7affea', glow: '#4affe0' },
  { size: 1.22, metal: '#bfe2fb', metal2: '#ffffff', guard: '#e6edf6', wrap: '#1f3a68', wood: '#5a9cec', accent: '#f4f8ff', gem: '#bfeaff', glow: '#8fd4ff' },
  { size: 1.24, metal: '#e4f8c8', metal2: '#ffffff', guard: '#ffd25e', wrap: '#2c6a40', wood: '#7a5236', accent: '#ff86ac', gem: '#d8ff9a', glow: '#b6ff72' },
  { size: 1.26, metal: '#5a63a0', metal2: '#efeaff', guard: '#f3cf6a', wrap: '#e98fb0', wood: '#2d3059', accent: '#ff9ab8', gem: '#fff0b0', glow: '#c0a8ff' },
  { size: 1.28, metal: '#d3e0ff', metal2: '#ffffff', guard: '#ffe08c', wrap: '#26347a', wood: '#22306e', accent: '#6f9bff', gem: '#f4fbff', glow: '#8fd8ff' },
];
// 조각보의 천 빛깔: 꿈쇠 장비와 꿈속 싸움터가 함께 쓴다
export const PATCH = ['#ef7f9c', '#f6c95a', '#63c3b2', '#6d8fe0', '#f3ead8', '#b98ae0'];
// 자개의 빛깔: 별빛 장비는 흰 바탕에 다섯 빛이 어린다
export const PEARL = ['#fbfcff', '#dfe9ff', '#f8e9f6', '#e0f4f4', '#e9e4ff'];

// 칼날: z 를 따라 마름모 단면을 잇는다(면마다 각진 음영 → 날이 또렷하게 빛난다).
//   st: [[z, 날 쪽 y, 등 쪽 y, 두께], ...]  (y 는 손잡이 축 기준)
export function bladeGeometry(st, body, edge, spine, y0 = GRIP_Y, x0 = 0) {
  const cols = [new THREE.Color(spine), new THREE.Color(body), new THREE.Color(edge), new THREE.Color(body)];
  const ring = ([z, ye, ys, t]) => { const ym = ye + (ys - ye) * 0.6; return [[x0, y0 + ys, z], [x0 + t / 2, y0 + ym, z], [x0, y0 + ye, z], [x0 - t / 2, y0 + ym, z]]; };
  const pos = [], col = [];
  const put = (p, c) => { pos.push(p[0], p[1], p[2]); col.push(c.r, c.g, c.b); };
  for (let i = 0; i < st.length - 1; i++) {
    const A = ring(st[i]), Bq = ring(st[i + 1]);
    for (let k = 0; k < 4; k++) {
      const k2 = (k + 1) % 4;
      put(A[k], cols[k]); put(Bq[k2], cols[k2]); put(A[k2], cols[k2]);
      put(A[k], cols[k]); put(Bq[k], cols[k]); put(Bq[k2], cols[k2]);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
}
export const scaleSt = (st, k, ky = 1, kt = 1) => st.map(([z, ye, ys, t]) => { const m = (ye + ys) / 2; return [z * k, (m + (ye - m) * ky) * k, (m + (ys - m) * ky) * k, t * k * kt]; });

export const blade = (B, T, st, k) => B.add(bladeGeometry(scaleSt(st, k), T.metal, T.metal2, shade(T.metal, -0.14, 0.62)), null);
// 칼날 안쪽에서 새어 나오는 빛
export const glowBlade = (G, T, st, k, z0, z1) => {
  const last = st[st.length - 1], my = (last[1] + last[2]) / 2;
  G.add(bladeGeometry(scaleSt(st.map((q, i) => (i === 0 ? [z0, q[1], q[2], q[3]] : i === st.length - 1 ? [z1, my - 0.004, my + 0.004, 0.004] : q)), k, 0.34, 1.35), T.glow, T.glow, T.glow), null);
};
// 칼자루: 감은 끈과 마디
export function hilt(B, T, z0, z1, r = 0.019, bands = 4) {
  B.rod(r, r * 1.08, z0, z1, 10, T.wrap, { pos: [0, g, 0] });
  for (let i = 0; i < bands; i++) { const z = z0 + ((i + 0.5) / bands) * (z1 - z0); B.rod(r * 1.19, r * 1.19, z - 0.007, z + 0.007, 10, shade(T.wrap, 0.16), { pos: [0, g, 0] }); }
}
export const disc = (B, r, h, z, col, sx = 0.78, seg = 18) => B.add(new THREE.CylinderGeometry(r, r, h, seg), col, { scale: [sx, 1, 1], rot: [PI / 2, 0, 0], pos: [0, g, z] });
export function tassel(B, z, col, len = 0.08) {
  B.tube([0, g, z], [0, g - 0.05, z - 0.025], 0.005, 0.005, 6, col);
  B.orb(0.012, col, { pos: [0, g - 0.055, z - 0.027] }, 8, 6);
  B.tube([0, g - 0.06, z - 0.029], [0, g - 0.06 - len, z - 0.045], 0.007, 0.014, 7, col, { color2: shade(col, 0.18) });
}
export const both = (fn) => { fn(1); fn(-1); };
export function flower(B, p, r, col, ax = 'x', dir = 1) {
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * PI * 2 + 0.3, u = Math.cos(a) * r * 0.62, v = Math.sin(a) * r * 0.62;
    const s = ax === 'x' ? [0.32, 1, 1] : [1, 1, 0.32];
    B.orb(r * 0.52, i % 2 ? col : shade(col, 0.04), { pos: ax === 'x' ? [p[0], p[1] + v, p[2] + u] : [p[0] + u, p[1] + v, p[2]], scale: s }, 8, 6);
  }
  B.orb(r * 0.26, '#ffd76a', { pos: ax === 'x' ? [p[0] + dir * r * 0.16, p[1], p[2]] : [p[0], p[1], p[2] + r * 0.14] }, 6, 5);
}

// 얼음 결정: p 에서 d 쪽으로 L 만큼 솟은 모난 수정(7단계의 무기와 갑옷이 함께 쓴다)
export function shard(B, p, d, L, r, c0 = '#4f98ee', c1 = '#d8f0ff', o = {}) {
  const m = Math.hypot(...d), u = d.map((v) => v / m);
  B.sweep([[0, 0.72], [0.52, 1], [1, 0.05]].map(([t, q]) => ({ p: p.map((v, i) => v + u[i] * L * t), rx: r * q * (o.flat ?? 1), rz: r * q, col: mix(c0, c1, t) })), { seg: 5, ref: o.ref || (Math.abs(u[0]) > 0.8 ? [0, 0, 1] : [1, 0, 0]), capStart: 'flat', capEnd: 'flat', bone: o.bone });
}
// 새잎 하나: p 에서 d 쪽으로 L 만큼 뻗는다. n = 잎이 보는 쪽
export function sprig(B, p, d, L, w, col = '#8fd45a', n = [1, 0, 0], bone) {
  const m = Math.hypot(...d), u = d.map((v) => v / m), side = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
  B.sweep([[0, 0.12], [0.3, 0.85], [0.6, 1], [1, 0.04]].map(([t, q]) => ({ p: p.map((v, i) => v + u[i] * L * t + n[i] * L * 0.12 * Math.sin(t * 2.6)), rx: w * 0.16, rz: w * q, col: mix(shade(col, -0.08), col, t) })), { seg: 6, ref: side, capStart: 'round', capEnd: 'round', bone });
}
// 여섯 가닥 눈꽃. x 축을 보는 면에 그린다
export function snowStar(B, p, r, col = '#ffffff', w = 0.006) {
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2 + PI / 6, y = Math.sin(a), z = Math.cos(a), at = (q, da = 0) => [p[0], p[1] + Math.sin(a + da) * r * q, p[2] + Math.cos(a + da) * r * q];
    B.tube(p, [p[0], p[1] + y * r, p[2] + z * r], w, w * 0.5, 5, col);
    for (const s of [1, -1]) B.tube(at(0.56), at(0.86, s * 0.36), w * 0.7, w * 0.35, 4, col);
  }
}

// 별 하나: 네 갈래로 뾰족하다. ax = 얼굴이 보는 축
export function star(B, p, r, col = '#fff0b0', ax = 'x', o = {}) {
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * PI * 2, u = Math.cos(a), v = Math.sin(a), d = ax === 'x' ? [0, v, u] : ax === 'y' ? [v, 0, u] : [u, v, 0], L = r * (i % 2 ? 1 : 0.72);
    B.sweep([[0, 0.3], [0.3, 0.2], [1, 0.02]].map(([t, q]) => ({ p: p.map((x, k) => x + d[k] * L * t), rx: r * q, rz: r * q * 0.42, col })), { seg: 4, ref: ax === 'x' ? [1, 0, 0] : ax === 'y' ? [0, 1, 0] : [0, 0, 1], ...o });
  }
}
// 다섯모 별: 통통한 빛살 다섯. a0 은 첫 빛살의 방향(라디안, 위가 PI/2)
export function star5(B, p, r, col = '#ffe08c', ax = 'x', a0 = PI / 2, o = {}) {
  for (let i = 0; i < 5; i++) {
    const a = a0 + (i / 5) * PI * 2, u = Math.cos(a), v = Math.sin(a), d = ax === 'x' ? [0, v, u] : ax === 'y' ? [v, 0, u] : [u, v, 0];
    B.sweep([[0, 0.36], [0.34, 0.3], [1, 0.03]].map(([t, q]) => ({ p: p.map((x, k) => x + d[k] * r * t), rx: r * q, rz: r * q * 0.5, col })), { seg: 4, ref: ax === 'x' ? [1, 0, 0] : ax === 'y' ? [0, 1, 0] : [0, 0, 1], ...o });
  }
}
// 별똥별의 꼬리: 세 가닥 빛줄기가 벌어지며 가늘어진다. d 는 흐르는 쪽, n 은 벌어지는 쪽
export function comet(B, p, d, n, L, w, o = {}, cols = ['#ffffff', '#a9ccff', '#6f8cf0']) {
  const m = Math.hypot(...d), e = Math.hypot(...n), u = d.map((v) => v / m), s = n.map((v) => v / e);
  [[0, 1], [0.34, 0.72], [-0.34, 0.6]].forEach(([k, l], j) => B.sweep([[0, 1], [0.35, 0.8], [0.7, 0.45], [1, 0.04]].map(([t, q]) => ({ p: p.map((v, i) => v + u[i] * L * l * t + s[i] * L * k * Math.pow(t, 1.5)), rx: w * q, rz: w * q * 0.5, col: mix(cols[0], cols[j ? 2 : 1], t) })), { seg: 5, ref: [s[2] || 0.001, s[0], s[1]], capStart: 'round', capEnd: 'round', ...o }));
}
// 초승달: p 가 가운데, r 반지름, w 굵기, a0 벌어진 쪽(라디안). ax 에 수직인 면에 눕는다
export function crescent(B, p, r, w, a0, col, ax = 'x', o = {}) {
  const st = [];
  for (let i = 0; i <= 14; i++) { const t = i / 14, a = a0 + 0.72 + t * (PI * 2 - 1.44), q = Math.sin(t * PI), R = r - w * q * 0.5, u = Math.cos(a) * R, v = Math.sin(a) * R; st.push({ p: ax === 'x' ? [p[0], p[1] + v, p[2] + u] : [p[0] + u, p[1] + v, p[2]], rx: Math.max(0.0015, w * 0.6 * q), rz: Math.max(0.0015, w * 0.34 * q), col }); }
  B.sweep(st, { seg: 6, ref: ax === 'x' ? [1, 0, 0] : [0, 0, 1], capStart: 'round', capEnd: 'round', ...o });
}
// 조각보 드림: 천 조각을 이어 붙인 띠가 늘어진다
export function patchTail(B, p, d, L, w, seed = 0, o = {}) {
  const m = Math.hypot(...d), u = d.map((v) => v / m), n = 4;
  for (let i = 0; i < n; i++) B.sweep([0, 0.5, 1].map((t) => { const q = (i + t) / n; return { p: p.map((v, k) => v + u[k] * L * q + (k === 0 ? Math.sin(q * 5 + seed) * w * 0.35 * q : 0)), rx: w * (0.62 + q * 0.38), rz: 0.0035, col: PATCH[(i + seed) % PATCH.length] }; }), { seg: 4, ref: [1, 0, 0.001], capStart: 'flat', capEnd: 'flat', ...o });
}
// 북두칠성의 자리 [앞뒤 0~1, 위아래 -1~1]
export const DIPPER = [[0, 0.5], [0.13, 0.05], [0.27, 0.15], [0.42, -0.05], [0.6, -0.4], [0.86, -0.15], [0.8, 0.5]];

// ------------------------------------------------------------------ 긴 자루
export function shaft(B, T, top, { r = 0.0165, wob = 0.006, col = T.wood, foot = T.guard, knots = false } = {}) {
  const rings = [];
  for (let i = 0; i <= 12; i++) {
    const u = i / 12, z = -0.98 + (top + 0.98) * u;
    rings.push({ p: [Math.sin(u * 7) * wob, g + Math.cos(u * 5) * wob * 0.8, z], r: r + Math.sin(u * PI) * 0.005 + (knots && i % 3 === 1 ? 0.007 : 0) + (u > 0.85 ? (u - 0.85) * 0.04 : 0), col: mix(col, shade(col, 0.14), u) });
  }
  B.sweep(rings, { seg: 8, ref: [1, 0, 0], capStart: 'round', capEnd: 'flat' });
  if (foot) B.rod(0.014, 0.02, -1.0, -0.93, 8, foot, { pos: [0, g, 0] });
}
export function staffGrip(B, T) {
  B.rod(0.027, 0.027, -0.08, 0.08, 10, T.wrap, { pos: [0, g, 0] });
  for (const z of [-0.086, 0.086]) B.rod(0.03, 0.03, z - 0.007, z + 0.007, 10, T.accent, { pos: [0, g, 0] });
}
export const collar = (B, T, top, s = 1) => B.lathe([[0.024 * s, 0], [0.036 * s, 0.012], [0.03 * s, 0.03], [0.02 * s, 0.04]], 10, T.guard, { rot: [PI / 2, 0, 0], pos: [0, g, top - 0.012] });
export function talismans(B, top) {
  for (const [dy, dz, c] of [[0.034, -0.07, '#f7de7a'], [-0.034, -0.1, '#fbe9a0']]) {
    B.box(0.062, 0.005, 0.17, c, { pos: [0, g + dy, top + dz - 0.06], rot: [dy > 0 ? -0.1 : 0.1, 0, 0] });
    B.box(0.026, 0.007, 0.08, '#d0453a', { pos: [0, g + dy * 1.02, top + dz - 0.06], rot: [dy > 0 ? -0.1 : 0.1, 0, 0] });
  }
}
export const orbHead = (B, G, T, r, z) => {
  (T.glow ? G : B).orb(r, T.gem, { pos: [0, g, z] }, 14, 10);
  if (!T.glow) B.orb(r * 0.32, shade(T.gem, 0.3), { pos: [r * 0.52, g + r * 0.44, z + r * 0.44] }, 8, 6);
};

// ------------------------------------------------------------------ 활
// 활채: ctl [[앞으로 나온 정도, 높이]…] 의 반쪽을 위아래로 비춰 잇는다
export function limbs(B, ctl, k, ringOf, seg = 8, N = 28) {
  const half = ctl.map(([a, z]) => new THREE.Vector3(0, g - a * k, z * k));
  const pts = [...half.slice(1).reverse().map((v) => new THREE.Vector3(0, v.y, -v.z)), ...half];
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), zMax = ctl[ctl.length - 1][1] * k;
  const rings = [];
  for (let i = 0; i <= N; i++) { const v = curve.getPoint(i / N), u = Math.min(1, Math.abs(v.z) / zMax); rings.push({ p: [0, v.y, v.z], ...ringOf(u, i) }); }
  B.sweep(rings, { seg, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
}
export const STRING_Y = 0.143, STRING_Z = 0.606;        // 시위 자리: 쏘는 동작이 이 자리를 잡는다
export const bowstring = (B, col, k) => B.tube([0, g + STRING_Y * k, -STRING_Z * k], [0, g + STRING_Y * k, STRING_Z * k], 0.0035, 0.0035, 5, col);

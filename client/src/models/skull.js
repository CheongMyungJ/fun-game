// 두상: 인상마다 다른 얼굴 골격과 코·입술의 굴곡, 귀, 복면.
//   좌표는 머리 중심 기준, 길이는 머리 반지름 R 의 배수. 단위 구의 점을 높이마다의 너비·깊이 표로 얼굴 모양이 되게 옮긴다.
import * as THREE from 'three';
import { mix, shade, spotKey } from './util.js';
import { faceUV, SKIN_UV } from './face.js';

export const D2R = Math.PI / 180;
// 같은 자리에 있는 꼭짓점의 법선을 고르게 맞춘다
export function weldNormals(g) {
  const pos = g.attributes.position, nor = g.attributes.normal, acc = new Map(), keys = [];
  for (let i = 0; i < pos.count; i++) {
    const k = spotKey(pos.getX(i), pos.getY(i), pos.getZ(i), 4000);
    keys.push(k);
    let a = acc.get(k);
    if (!a) { a = [0, 0, 0]; acc.set(k, a); }
    a[0] += nor.getX(i); a[1] += nor.getY(i); a[2] += nor.getZ(i);
  }
  for (let i = 0; i < pos.count; i++) {
    const a = acc.get(keys[i]), l = Math.hypot(a[0], a[1], a[2]) || 1;
    nor.setXYZ(i, a[0] / l, a[1] / l, a[2] / l);
  }
}

const PI = Math.PI, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const gs = (d, s) => Math.exp(-0.5 * (d / s) * (d / s));
const tab = (T, s) => { const f = clamp(s, 0, 1) * 10, i = Math.min(9, Math.floor(f)), t = f - i, a = T[Math.max(0, i - 1)], b = T[i], c = T[i + 1], d = T[Math.min(10, i + 2)]; return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); };

// ------------------------------------------------------------------ 골격
// W: 높이마다 얼굴의 반너비(R), H: 턱 길이, F: 앞면 깊이. 구의 아래 절반을 열 칸으로 나눠 적는다
const C0 = [0, 0, 0, 0.02, 0.08, 0.16, 0.25, 0.34, 0.43, 0.52, 0.62], B0 = [-1.0, -0.99, -0.96, -0.88, -0.74, -0.55, -0.33, -0.1, 0.14, 0.38, 0.62];
export const SKULL = {
  // 맑은 애니풍: 볼은 부드럽고 턱은 짧고 작다
  A: { W: [0.93, 0.925, 0.908, 0.87, 0.812, 0.732, 0.63, 0.512, 0.385, 0.25, 0], F: [0.95, 0.948, 0.942, 0.934, 0.925, 0.914, 0.9, 0.88, 0.85, 0.8, 0.7], H: 1.08, nose: 0.062, lip: 0.6, brow: 0.35 },
  // 갸름한 미형: 볼이 좁고 턱선이 길게 내려온다
  B: { W: [0.915, 0.905, 0.882, 0.842, 0.786, 0.712, 0.622, 0.516, 0.398, 0.262, 0], F: [0.955, 0.95, 0.94, 0.93, 0.92, 0.91, 0.9, 0.885, 0.86, 0.815, 0.71], H: 1.15, nose: 0.095, lip: 1, brow: 0.7 },
  // 강한 인상: 광대와 턱 모서리가 살아 있다
  C: { W: [0.93, 0.928, 0.916, 0.89, 0.85, 0.796, 0.724, 0.63, 0.5, 0.335, 0], F: [0.96, 0.955, 0.942, 0.93, 0.922, 0.915, 0.908, 0.896, 0.876, 0.84, 0.74], H: 1.15, nose: 0.105, lip: 0.9, brow: 1.1 },
  // 아저씨와 어르신: 볼이 두툼하고 코가 크다
  M: { W: [0.935, 0.93, 0.918, 0.894, 0.856, 0.804, 0.73, 0.632, 0.498, 0.33, 0], F: [0.96, 0.955, 0.944, 0.934, 0.926, 0.918, 0.91, 0.896, 0.874, 0.836, 0.74], H: 1.14, nose: 0.115, lip: 0.8, brow: 1 },
  E: { W: [0.93, 0.922, 0.9, 0.868, 0.824, 0.766, 0.688, 0.592, 0.466, 0.31, 0], F: [0.955, 0.95, 0.938, 0.926, 0.918, 0.91, 0.902, 0.888, 0.868, 0.832, 0.74], H: 1.16, nose: 0.115, lip: 0.7, brow: 1.2 },
};
const mixT = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export function skullOf(kind, fem, adj = {}) {
  const k = { ...(SKULL[kind] || SKULL.B) };
  if (fem) { k.W = k.W.map((v, i) => v * (1 - 0.055 * smooth((i - 3) / 5))); k.nose *= 0.82; k.brow *= 0.45; k.H -= 0.02; }
  if (adj.jaw) k.W = k.W.map((v, i) => v * (1 + adj.jaw * gs(i - 7.4, 1.9)));
  if (adj.cheek) k.W = k.W.map((v, i) => v * (1 + adj.cheek * gs(i - 4, 2)));
  if (adj.chin) k.H += adj.chin;
  if (adj.nose) k.nose *= 1 + adj.nose;
  k.W = k.W.map((v) => v * 0.955);
  k.Q = k.W.map((v, i) => (i < 10 ? v / Math.sqrt(1 - i * i / 100) : 0)); k.Q[10] = k.Q[9] * 0.94;
  return k;
}
export function shapeAt(k, x, y, z, out) {
  const r = Math.hypot(x, z), dx = r > 1e-6 ? x / r : 0, dz = r > 1e-6 ? z / r : 1;
  if (y >= 0) { const f = k.W[0]; out[0] = dx * r * f; out[1] = y * 1.02; out[2] = dz * r * (dz > 0 ? k.F[0] : 1.0); return out; }
  const s = -y, c = tab(C0, s);
  out[0] = dx * r * tab(k.Q, s); out[1] = y * k.H; out[2] = c + dz * (dz > 0 ? tab(k.F, s) - c : c - tab(B0, s));
  return out;
}
// 코는 작고 오뚝하게, 눈두덩은 얕게, 입술과 턱 끝은 살짝
function relief(x, y, k) {
  const ax = Math.abs(x), n = k.nose, tip = -0.455, L = k.lip, h = k.H / 1.12;
  y /= h;
  return 0.016 * k.brow * gs(ax - 0.34, 0.22) * gs(y - 0.05, 0.08) - 0.04 * gs(ax - 0.38, 0.17) * gs(y + 0.2, 0.13) - 0.022 * gs(x, 0.1) * gs(y + 0.1, 0.1)
    + n * 0.5 * gs(x, 0.05) * gs(y + 0.32, 0.12) + n * gs(x, 0.05) * gs(y - tip, y > tip ? 0.085 : 0.036) + n * 0.22 * gs(ax - 0.06, 0.032) * gs(y + 0.485, 0.03)
    + L * (0.022 * gs(x, 0.13) * gs(y + 0.665, 0.032) - 0.014 * gs(x, 0.15) * gs(y + 0.722, 0.018) + 0.022 * gs(x, 0.1) * gs(y + 0.775, 0.032) - 0.02 * gs(x, 0.14) * gs(y + 0.865, 0.04))
    + 0.03 * gs(x, 0.13) * gs(y + 0.985, 0.07);
}
const _h = [0, 0, 0];
const FRONT = Array.from({ length: 13 }, (_, i) => { const t = (i + 1) / 13; return 92 * (0.36 * t + 0.64 * t * t); });
const AZ = [...FRONT.slice().reverse().map((a) => -a), 0, ...FRONT, 112, 135, 158, 180, 202, 225, 248].map((a) => a * D2R);
const EL = [90, 72, 55, 40, 27, 17, 10, 5, 0, -4, -7.5, -11, -14.5, -18, -21, -23.5, -25.5, -27.5, -30, -33, -36, -39, -42, -45, -49, -53.5, -58, -63, -69, -78, -90].map((a) => a * D2R);
export function headGeometry(R, k) {
  const nA = AZ.length, nE = EL.length, n = nA * nE, P = new Float32Array(n * 3), S = new Float32Array(n), idx = [];
  for (let j = 0; j < nE; j++) for (let i = 0; i < nA; i++) {
    const ce = Math.cos(EL[j]), z = Math.cos(AZ[i]) * ce, q = j * nA + i;
    shapeAt(k, Math.sin(AZ[i]) * ce, Math.sin(EL[j]), z, _h);
    if (z > 0) _h[2] += relief(_h[0], _h[1], k) * smooth(z * 2.4);
    P[q * 3] = _h[0] * R; P[q * 3 + 1] = _h[1] * R; P[q * 3 + 2] = _h[2] * R; S[q] = z;
    if (j < nE - 1) { const i1 = (i + 1) % nA, a = q, b = q + nA, c = (j + 1) * nA + i1, d = j * nA + i1; if (j > 0) idx.push(a, c, d); if (j < nE - 2) idx.push(a, b, c); }
  }
  for (let i = 0; i < nA; i++) { idx.push(i, nA + i, nA + (i + 1) % nA); const b = (nE - 2) * nA; idx.push(b + i, b + nA + i, b + (i + 1) % nA); }
  const g0 = new THREE.BufferGeometry();
  g0.setAttribute('position', new THREE.BufferAttribute(P, 3)); g0.setAttribute('side', new THREE.BufferAttribute(S, 1)); g0.setIndex(idx); g0.computeVertexNormals(); weldNormals(g0);
  const nor = g0.attributes.normal;
  for (let i = 0; i < n; i++) { const w = smooth((S[i] + 0.02) / 0.7) * 0.88, x = nor.getX(i) * (1 - w), y = nor.getY(i) * (1 - w) + 0.3 * w, z = nor.getZ(i) * (1 - w) + 0.95 * w, b = smooth((Math.abs(x) - 0.22) / 0.35) * smooth((S[i] + 0.55) / 0.4), y1 = lerp(y, Math.max(y, 0.02), b), l = Math.hypot(x, y1, z) || 1; nor.setXYZ(i, x / l, y1 / l, z / l); }     // b: 턱 옆이 띠처럼 어두워지지 않게
  const g = g0.toNonIndexed(), p = g.attributes.position, sd = g.attributes.side, m = p.count, uv = new Float32Array(m * 2), col = new Float32Array(m * 3).fill(1), t = [0, 0];
  for (let i = 0; i < m; i += 3) {
    const front = sd.getX(i) + sd.getX(i + 1) + sd.getX(i + 2) > 0;
    for (let q = i; q < i + 3; q++) {
      if (front) faceUV(p.getX(q) / R, p.getY(q) / R, t); else { t[0] = SKIN_UV[0]; t[1] = SKIN_UV[1]; }
      uv[q * 2] = t[0]; uv[q * 2 + 1] = t[1];
      const u = smooth((-p.getY(q) / R - 0.8 * k.H) / 0.24) * smooth((0.72 - p.getZ(q) / R) / 0.4);
      col[q * 3 + 1] = 1 - 0.3 * u; col[q * 3 + 2] = 1 - 0.32 * u; col[q * 3] = 1 - 0.14 * u;
    }
  }
  g0.dispose(); g.deleteAttribute('side'); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
export function addEars(B, R, hc, skin, k) {
  const x = k.W[2] * R;
  for (const sx of [1, -1]) {
    B.orb(R, skin, { bone: 'head', pos: [hc[0] + sx * x, hc[1] - R * 0.22, hc[2] - R * 0.08], scale: [0.075, 0.24, 0.15], rot: [-0.2, sx * 0.5, sx * -0.1] }, 10, 9);
    B.orb(R, mix(skin, '#c8604e', 0.34), { bone: 'head', pos: [hc[0] + sx * (x + R * 0.045), hc[1] - R * 0.2, hc[2] - R * 0.035], scale: [0.045, 0.155, 0.08], rot: [-0.2, sx * 0.5, sx * -0.1], line: false }, 8, 6);
  }
}

// 복면: 콧등 아래를 덮는 천. 코와 턱의 굴곡을 따라가고 위쪽 가장자리가 살짝 뜬다
export function addMask(B, s, d, hc, k) {
  const R = d.headR, nA = 34, nE = 9, pos = [], col = [], idx = [], c0 = new THREE.Color(s.mask), c1 = new THREE.Color(shade(s.mask, 0.07)), c = new THREE.Color();
  const top = (az) => lerp(-20, -10, smooth(Math.abs(az) / 1.2)) * D2R;
  for (let j = 0; j <= nE; j++) for (let i = 0; i < nA; i++) {
    const az = -PI + (i / nA) * PI * 2, el = lerp(top(az), -84 * D2R, Math.pow(j / nE, 0.9)), ce = Math.cos(el), z = Math.cos(az) * ce;
    shapeAt(k, Math.sin(az) * ce, Math.sin(el), z, _h);
    if (z > 0) _h[2] += Math.max(0, relief(_h[0], _h[1], k)) * smooth(z * 2.4) + 0.03;
    const q = j ? 1.05 : 1.025;
    pos.push(_h[0] * R * q, _h[1] * R * 1.03, _h[2] * R * q); c.copy(c1).lerp(c0, Math.min(1, j / 3)); col.push(c.r, c.g, c.b);
    if (j < nE) { const i1 = (i + 1) % nA, a = j * nA + i, b = a + nA, e = (j + 1) * nA + i1, f = j * nA + i1; idx.push(a, b, e, a, e, f); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  g.computeVertexNormals();
  const nr = g.attributes.normal;
  for (let i = 0; i < nr.count; i++) { const w = smooth((g.attributes.position.getZ(i) / R - 0.1) / 0.6) * 0.62, x = nr.getX(i) * (1 - w), y = nr.getY(i) * (1 - w) + 0.18 * w, z = nr.getZ(i) * (1 - w) + 0.95 * w, l = Math.hypot(x, y, z) || 1; nr.setXYZ(i, x / l, y / l, z / l); }
  B.add(g, null, { bone: 'head', pos: hc });
}

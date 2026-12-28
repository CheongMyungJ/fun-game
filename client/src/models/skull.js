// 두상: 인상마다 다른 얼굴 골격과 코·입술의 굴곡, 귀, 복면.
//   좌표는 머리 중심 기준, 길이는 머리 반지름 R 의 배수. 단위 구의 점을 높이마다의 너비·깊이 표로 얼굴 모양이 되게 옮긴다.
import * as THREE from 'three';
import { mix, shade, spotKey } from './util.js';
import { faceUV, SKIN_UV } from './face.js';
import { skullAt } from './realface.js';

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
  A: { W: [0.93, 0.927, 0.916, 0.888, 0.845, 0.778, 0.685, 0.566, 0.43, 0.28, 0], F: [0.95, 0.948, 0.942, 0.934, 0.925, 0.914, 0.9, 0.88, 0.85, 0.8, 0.7], H: 1.08, nose: 0.062, lip: 0.6, brow: 0.35 },
  // 갸름한 미형: 볼이 좁고 턱선이 길게 내려온다
  B: { W: [0.915, 0.908, 0.892, 0.862, 0.818, 0.756, 0.674, 0.572, 0.446, 0.296, 0], F: [0.955, 0.95, 0.94, 0.93, 0.92, 0.91, 0.9, 0.885, 0.86, 0.815, 0.71], H: 1.15, nose: 0.095, lip: 1, brow: 0.7 },
  // 강한 인상: 광대와 턱 모서리가 살아 있다
  C: { W: [0.93, 0.928, 0.916, 0.89, 0.85, 0.796, 0.724, 0.63, 0.5, 0.335, 0], F: [0.96, 0.955, 0.942, 0.93, 0.922, 0.915, 0.908, 0.896, 0.876, 0.84, 0.74], H: 1.15, nose: 0.105, lip: 0.9, brow: 1.1 },
  // 아저씨와 어르신: 볼이 두툼하고 코가 크다
  M: { W: [0.935, 0.93, 0.918, 0.894, 0.856, 0.804, 0.73, 0.632, 0.498, 0.33, 0], F: [0.96, 0.955, 0.944, 0.934, 0.926, 0.918, 0.91, 0.896, 0.874, 0.836, 0.74], H: 1.14, nose: 0.115, lip: 0.8, brow: 1 },
  E: { W: [0.93, 0.922, 0.9, 0.868, 0.824, 0.766, 0.688, 0.592, 0.466, 0.31, 0], F: [0.955, 0.95, 0.938, 0.926, 0.918, 0.91, 0.902, 0.888, 0.868, 0.832, 0.74], H: 1.16, nose: 0.115, lip: 0.7, brow: 1.2 },
};
// adj: 얼굴형 표가 더하는 값(jaw·cheek·chin·nose) + 손으로 빚은 값(-1.25 ~ 1.25, shared/face.js 의 촘촘한 막대)
//   눈·코·입을 그리는 자리(eyeX, eyeY, tip, lipD)도 함께 담아 굴곡과 그림이 어긋나지 않게 한다
const SOFT = ['cnZ', 'chZ', 'ckY', 'ckZ', 'fhZ', 'nsY', 'nsW', 'nsT', 'nsU', 'nbZ', 'nbW', 'nbH', 'lpU', 'lpL', 'lpZ', 'eyZ', 'erS', 'erP', 'erO'];
export function skullOf(kind, fem, adj = {}) {
  const k = { ...(SKULL[kind] || SKULL.B) }, g = (q) => adj[q] || 0, w = (fn) => { k.W = k.W.map((v, i) => v * (1 + fn(i))); };
  if (fem) { k.W = k.W.map((v, i) => v * (1 - 0.055 * smooth((i - 3) / 5))); k.nose *= 0.82; k.brow *= 0.45; k.H -= 0.02; }
  const up = g('jwY');
  if (adj.jaw) w((i) => adj.jaw * gs(i - 7.4 + up * 0.9, 1.9));
  if (up) w((i) => up * (0.085 * gs(i - 6.3, 1.25) - 0.1 * gs(i - 8.7, 1.1)));
  if (adj.cheek) w((i) => adj.cheek * gs(i - 4, 2));
  if (adj.cnW) w((i) => adj.cnW * (adj.cnW > 0 ? 0.62 : 0.42) * gs(i - 9.4, 1.05));
  if (adj.ckW) w((i) => adj.ckW * 0.075 * gs(i - 3.1 + g('ckY'), 1.35));
  if (adj.fhW) w((i) => adj.fhW * 0.055 * gs(i, 2));
  if (adj.chin) k.H += adj.chin;
  if (adj.nose) k.nose *= 1 + adj.nose;
  if (adj.cnZ) k.F = k.F.map((v, i) => v + adj.cnZ * 0.085 * gs(i - 9.8, 1.7));
  if (adj.fhZ) k.F = k.F.map((v, i) => v + adj.fhZ * 0.035 * gs(i, 1.6));
  if (adj.lpZ) k.F = k.F.map((v, i) => v + adj.lpZ * 0.03 * gs(i - 6.6, 1));
  k.W = k.W.map((v) => v * 0.955);
  k.Q = k.W.map((v, i) => (i < 10 ? v / Math.sqrt(1 - i * i / 100) : 0)); k.Q[10] = k.Q[9] * 0.94;
  k.eyeX = adj.eyeX ?? 0.38; k.eyeY = adj.eyeY ?? -0.2; k.tip = -0.455 - 0.05 * g('nsY'); k.lipD = adj.lipD || 0;
  for (const q of SOFT) if (adj[q]) k[q] = adj[q];
  return k;
}
export function shapeAt(k, x, y, z, out) {
  if (k.map) return skullAt(k.map, x, y, z, out);
  const r = Math.hypot(x, z), dx = r > 1e-6 ? x / r : 0, dz = r > 1e-6 ? z / r : 1;
  if (y >= 0) { const f = k.W[0]; out[0] = dx * r * f; out[1] = y * 1.02; out[2] = dz * r * (dz > 0 ? k.F[0] : 1.0); return out; }
  const s = -y, c = tab(C0, s);
  out[0] = dx * r * tab(k.Q, s); out[1] = y * k.H; out[2] = c + dz * (dz > 0 ? tab(k.F, s) - c : c - tab(B0, s));
  return out;
}
// 얼굴의 굴곡(앞으로 도드라진 정도). 코는 작고 오뚝하게, 눈두덩은 얕게, 입술과 턱 끝은 살짝
function relief(x, y, k) {
  if (k.map) return 0;
  const ax = Math.abs(x), L = k.lip, h = k.H / 1.12, tip = k.tip, my = k.lipD / h, ex = ax - k.eyeX;
  y /= h;
  // 코: 콧대 → 코끝 → 콧방울. 코끝이 들리면 끝의 봉우리가 위로 옮겨 간다
  const nz = k.nose, bw = 0.05 * (1 + 0.45 * (k.nbW || 0)), tw = 0.05 * (1 + 0.42 * (k.nsT || 0)), ww = 0.06 * (1 + 0.42 * (k.nsW || 0)), tu = tip + 0.022 * (k.nsU || 0), top = -0.12, mid = (tip + top) / 2;
  const nose = nz * (0.5 + 0.38 * (k.nbZ || 0)) * gs(x, bw) * gs(y - mid - 0.015, 0.12) + 0.024 * (k.nbZ || 0) * gs(x, bw * 1.1) * gs(y + 0.13, 0.07) + 0.03 * (k.nbH || 0) * gs(x, bw) * gs(y - mid, 0.055)
    + nz * gs(x, tw) * gs(y - tu, y > tu ? 0.085 : 0.036 * (1 + 0.3 * (k.nsT || 0) - 0.25 * (k.nsU || 0))) + nz * (0.22 + 0.1 * (k.nsW || 0)) * gs(ax - ww, 0.032) * gs(y - tip + 0.03, 0.03);
  const lu = 1 + 0.6 * (k.lpU || 0), ll = 1 + 0.6 * (k.lpL || 0), ly = y - my;
  return nose + 0.016 * k.brow * gs(ax - 0.34, 0.22) * gs(y - 0.05, 0.08) - 0.04 * (1 + 0.85 * (k.eyZ || 0)) * gs(ex, 0.17) * gs(y - k.eyeY / h, 0.13) - 0.022 * gs(x, 0.1) * gs(y + 0.1, 0.1)
    + L * (0.022 * lu * gs(x, 0.13) * gs(ly + 0.665, 0.032) - 0.014 * gs(x, 0.15) * gs(ly + 0.722, 0.018) + 0.022 * ll * gs(x, 0.1) * gs(ly + 0.775, 0.032) - 0.02 * gs(x, 0.14) * gs(ly + 0.865, 0.04))
    + 0.03 * gs(x, 0.13) * gs(y + 0.985, 0.07)
    // 광대와 볼살
    + (0.014 + 0.04 * (k.ckZ || 0)) * gs(ax - 0.5, 0.13) * gs(y + 0.4 - 0.08 * (k.ckY || 0), 0.085) + 0.05 * (k.chZ || 0) * gs(ax - 0.4, 0.16) * gs(y + 0.64, 0.13);
}
// 앞에서 본 얼굴의 깊이(머리 중심 기준 z). 얼굴 밖이면 null
export function depthAt(x, y, k) {
  const s = y >= 0 ? y / 1.02 : -y / k.H;
  if (s >= 0.999) return null;
  const r = Math.sqrt(1 - s * s), dx = x / (r * (y >= 0 ? k.W[0] : tab(k.Q, s)));
  if (Math.abs(dx) >= 0.995) return null;
  const dz = Math.sqrt(1 - dx * dx), f = y >= 0 ? k.F[0] : tab(k.F, s), c = y >= 0 ? 0 : tab(C0, s), z = dz * r;
  return (y >= 0 ? z * f : c + dz * (f - c)) + relief(x, y, k) * smooth(z * 2.4);
}
// 얼굴 그림이 옆머리 살갗과 만나는 자리(z = 0)로 갈수록 0. 그림의 그늘이 거기서 뚝 끊기지 않게 한다
function rimAt(x, y, k) {
  const s = y >= 0 ? y / 1.02 : -y / k.H; if (s >= 0.999) return 0;
  const r = Math.sqrt(1 - s * s), dx = x / (r * (y >= 0 ? k.W[0] : tab(k.Q, s))); return Math.abs(dx) >= 0.995 ? 0 : smooth((Math.sqrt(1 - dx * dx) * r - 0.16) / 0.34);
}
// 굴곡에 지는 그늘: 얼굴 그림에 곱할 그늘(shade)과 더할 빛(light)을 n × n 칸으로 셈한다. half: 그림이 덮는 반폭(R). 위에서 살짝 비스듬히 비추는 빛
const LX = 0.16, LY = 0.5, LZ = 0.85;
export function sculptMap(k, n, half) {
  const Z = new Float32Array(n * n), shade = new Float32Array(n * n), light = new Float32Array(n * n), rim = new Float32Array(n * n), st = (half * 2) / n, ll = Math.hypot(LX, LY, LZ);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const z = depthAt(-half + (i + 0.5) * st, half - (j + 0.5) * st, k); Z[j * n + i] = z ?? NaN; rim[j * n + i] = rimAt(-half + (i + 0.5) * st, half - (j + 0.5) * st, k); }
  for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
    const q = j * n + i, c = Z[q];
    if (c !== c) { shade[q] = 1; continue; }
    const g = (a, b) => (a === a ? (b === b ? (b - a) / 2 : c - a) : b === b ? b - c : 0), gx = -g(Z[q - 1], Z[q + 1]) / st, gy = -g(Z[q + n], Z[q - n]) / st, l = Math.hypot(gx, gy, 1), d = (gx * LX + gy * LY + LZ) / (l * ll);
    shade[q] = smooth((0.8 - d) / 0.52); light[q] = smooth((d - 0.93) / 0.07);
  }
  return { shade, light, rim };
}
const _h = [0, 0, 0];
const front = (n) => Array.from({ length: n }, (_, i) => { const t = (i + 1) / n; return 92 * (0.36 * t + 0.64 * t * t); }), around = (f) => [...f.slice().reverse().map((a) => -a), 0, ...f, 112, 135, 158, 180, 202, 225, 248].map((a) => a * D2R);
const AZ0 = around(front(13)), AZ1 = around(front(26));
const EL0 = [90, 72, 55, 40, 27, 17, 10, 5, 0, -4, -7.5, -11, -14.5, -18, -21, -23.5, -25.5, -27.5, -30, -33, -36, -39, -42, -45, -49, -53.5, -58, -63, -69, -78, -90].map((a) => a * D2R), EL1 = EL0.flatMap((e, i) => (i ? [(EL0[i - 1] + e) / 2, e] : [e]));
// fine: 가까이에서 보는 얼굴(꾸미기, 얼굴 사진)은 두 배로 촘촘하게
export function headGeometry(R, k, fine) {
  const AZ = fine ? AZ1 : AZ0, EL = fine ? EL1 : EL0, nA = AZ.length, nE = EL.length, n = nA * nE, P = new Float32Array(n * 3), S = new Float32Array(n), idx = [];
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
// 귀: 크기(erS)와 벌어짐(erO), 뾰족한 끝(erP). 귓바퀴가 도톰하게 말리고 속이 옴폭한 한 장의 껍질로 빚는다
//   고리마다 [가운데에서의 비율, 바깥으로 솟은 높이(R), 짙기]: 귓속 → 귓바퀴 → 뒷면
const EAR = [[0, 0.012, 1], [0.34, 0.012, 0.9], [0.56, 0.03, 0.55], [0.7, 0.062, 0.12], [0.86, 0.078, 0], [0.97, 0.055, 0], [1, 0.02, 0], [0.86, -0.035, 0.1], [0.6, -0.07, 0.2]];
export function addEars(B, R, hc, skin, k, fine) {
  const x = k.W[2] * R, z = 1 + 0.32 * (k.erS || 0), pt = Math.max(0, k.erP || 0), low = Math.min(0, k.erP || 0), out = 0.3 * (k.erO || 0), nA = fine ? 30 : 14, nR = EAR.length;
  const c0 = new THREE.Color(skin), c1 = new THREE.Color(mix(skin, '#b4523e', 0.4)), c = new THREE.Color(), e = new THREE.Euler();
  for (const sx of [1, -1]) {
    const pos = [], col = [], idx = [], v = new THREE.Vector3();
    e.set(-0.2, sx * (0.5 + out * 1.3), sx * (-0.1 - out * 0.7));
    for (let j = 0; j < nR; j++) for (let i = 0; i < nA; i++) {
      const [q, h, d] = EAR[j], a = (i / nA) * PI * 2, up = Math.cos(a), t = Math.max(0, up * q);
      // 둘레: 위가 넓고 귓불로 갈수록 좁다. 뾰족한 귀는 위쪽 끝이 잎처럼 길게 뻗는다
      const wid = (0.15 - 0.02 * low) * (1 + 0.16 * up) * (1 - 0.3 * pt * t), tall = up > 0 ? 0.24 + 0.03 * low + 0.6 * pt * Math.pow(up, 5) : 0.25;
      const y = up * q * tall, thin = 1 - 0.55 * pt * t;
      v.set(sx * h * thin, y, Math.sin(a) * q * wid * (up > 0 ? 1 - pt * 0.45 * Math.pow(up, 2) : 1)).multiplyScalar(R * z).applyEuler(e);
      const l = pt * Math.pow(t, 2.2) * R * z; v.x += sx * (0.72 + 0.9 * out) * l; v.z -= 0.2 * l; v.y -= 0.12 * l;
      pos.push(v.x + sx * (x + R * (0.012 + 0.03 * out)), v.y - R * 0.21, v.z - R * 0.08);
      c.copy(c0).lerp(c1, d * 0.85); col.push(c.r, c.g, c.b);
      if (j < nR - 1) { const i1 = (i + 1) % nA, A = j * nA + i, b = A + nA, D = b - i + i1, E = j * nA + i1; if (sx < 0) idx.push(A, D, b, A, E, D); else idx.push(A, b, D, A, D, E); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    B.add(g, null, { bone: 'head', pos: hc });
  }
}

// 복면: 콧등 아래를 덮는 천. 코와 턱의 굴곡을 따라가고 위쪽 가장자리가 살짝 뜬다
export function addMask(B, s, d, hc, k) {
  const R = d.headR, nA = 34, nE = 9, pos = [], col = [], idx = [], c0 = new THREE.Color(s.mask), c1 = new THREE.Color(shade(s.mask, 0.07)), c = new THREE.Color();
  const top = (az) => (lerp(-20, -10, smooth(Math.abs(az) / 1.2)) - (k.map ? 9 : 0)) * D2R;
  for (let j = 0; j <= nE; j++) for (let i = 0; i < nA; i++) {
    const az = -PI + (i / nA) * PI * 2, el = lerp(top(az), -84 * D2R, Math.pow(j / nE, 0.9)), ce = Math.cos(el), z = Math.cos(az) * ce;
    shapeAt(k, Math.sin(az) * ce, Math.sin(el), z, _h);
    if (z > 0) _h[2] += Math.max(0, relief(_h[0], _h[1], k)) * smooth(z * 2.4) + 0.03;
    if (k.map && z > 0) { const [ny, nz, nw] = k.map.nose, u = _h[0] / (nw * 2), v = (_h[1] - ny) / (_h[1] < ny ? 0.3 : 0.55); _h[2] = Math.max(_h[2], nz + 0.035 - 0.3 * u * u - 0.34 * v * v); }          // 코끝에 걸쳐 팽팽하게 내려온다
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

// 생김새 후보(아직 게임에 쓰지 않는다. client/dev/cand.html 에서만 본다): 새 얼굴 골격, 새 머리카락, 귀·뿔 같은 특별한 모습
import * as THREE from 'three';
import { mix, shade } from './util.js';
import { faceUV, hairUV, SKIN_UV } from './face.js';
import { weldNormals, D2R } from './head.js';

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
};
const mixT = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export function skullOf(kind, fem, adj = {}) {
  const k = { ...SKULL[kind] };
  if (fem) { k.W = k.W.map((v, i) => v * (1 - 0.055 * smooth((i - 3) / 5))); k.nose *= 0.82; k.brow *= 0.45; k.H -= 0.02; }
  if (adj.jaw) k.W = k.W.map((v, i) => v * (1 + adj.jaw * gs(i - 7.4, 1.9)));
  if (adj.cheek) k.W = k.W.map((v, i) => v * (1 + adj.cheek * gs(i - 4, 2)));
  if (adj.chin) k.H += adj.chin;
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
function relief2(x, y, k) {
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
export function headGeometry2(R, k) {
  const nA = AZ.length, nE = EL.length, n = nA * nE, P = new Float32Array(n * 3), S = new Float32Array(n), idx = [];
  for (let j = 0; j < nE; j++) for (let i = 0; i < nA; i++) {
    const ce = Math.cos(EL[j]), z = Math.cos(AZ[i]) * ce, q = j * nA + i;
    shapeAt(k, Math.sin(AZ[i]) * ce, Math.sin(EL[j]), z, _h);
    if (z > 0) _h[2] += relief2(_h[0], _h[1], k) * smooth(z * 2.4);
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
export function addEars2(B, R, hc, skin, k) {
  const x = k.W[2] * R;
  for (const sx of [1, -1]) {
    B.orb(R, skin, { bone: 'head', pos: [hc[0] + sx * x, hc[1] - R * 0.22, hc[2] - R * 0.08], scale: [0.075, 0.24, 0.15], rot: [-0.2, sx * 0.5, sx * -0.1] }, 10, 9);
    B.orb(R, mix(skin, '#c8604e', 0.34), { bone: 'head', pos: [hc[0] + sx * (x + R * 0.045), hc[1] - R * 0.2, hc[2] - R * 0.035], scale: [0.045, 0.155, 0.08], rot: [-0.2, sx * 0.5, sx * -0.1], line: false }, 8, 6);
  }
}

// ------------------------------------------------------------------ 머리카락
const cr = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
const through = (pts, t) => { const f = clamp(t, 0, 1) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), u = f - i, a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)]; return [0, 1, 2].map((q) => cr(a[q], b[q], c[q], d[q], u)); };
// 가닥의 너비: 뿌리에서 금세 넓어졌다가 끝에서 붓끝처럼 모인다
const leaf = (t) => (t < 0.26 ? lerp(0.45, 1, smooth(t / 0.26)) : Math.pow(1 - Math.pow((t - 0.26) / 0.74, 1.75), 0.86) * 0.985 + 0.015);
const lens = (a) => (Math.sin(a) < -0.1 ? 0.45 : 1);

export function addHair2(B, s, d, hc, ctx, k) {
  const R = d.headR, h = s.art.hair, fem = s.build === 'f', c = [ctx.headW[0] + hc[0], ctx.headW[1] + hc[1], ctx.headW[2] + hc[2]], W = '#ffffff';
  const pt = (az, el, q) => { const e = el * D2R, a = az * D2R, ce = Math.cos(e); shapeAt(k, Math.sin(a) * ce, Math.sin(e), Math.cos(a) * ce, _h); return [_h[0] * R * q, _h[1] * R * q, _h[2] * R * q]; };
  let no = 0;
  // 한 다발: path = [[방위각, 고도, 머리 표면에서의 배율]…]
  const T = (path, w, o = {}) => {
    if (o.streak && h.streak) o = { ...o, col: h.streak, col2: mix(h.streak, '#ffffff', 0.12) };
    const pts = path.map((q) => (q.p ? q.p.map((v) => v * R) : pt(...q))), N = o.n ?? 10, off = ((no++ * 0.377) % 1) * 0.84, prof = o.prof || leaf, th = o.th ?? 0.085;
    B.sweep(Array.from({ length: N }, (_, i) => { const t = i / (N - 1), p = through(pts, t), q = prof(t); return { p: [hc[0] + p[0], hc[1] + p[1], hc[2] + p[2]], rx: w * R * q, rz: th * R * (0.1 + 0.9 * q), col: o.col ? mix(o.col, o.col2 || o.col, t) : W }; }),
      { seg: o.seg ?? 6, phase: 0.5, bone: 'head', ref: pts[0], capEnd: 'flat', capStart: o.cap ? 'round' : null, shape: lens, uv: o.col ? null : (u, v) => hairUV(off + u * 0.15, lerp(o.v0 ?? 0, o.v1 ?? 1, v)), soft: { c, k: o.soft ?? 0.62 } });
  };
  // 바탕 껍질
  const open = h.bang === 'curtain' || h.bang === 'up' || h.bang === 'none', front = h.line ?? (open ? 0.55 : 0.6), sideY = h.sideY ?? -0.1, back = -0.6;
  const cut = (az) => { const a = Math.abs(az); return a < 1.5 ? lerp(front, sideY, open ? Math.pow(clamp(a / 1.02, 0, 1), 2.6) : smooth((a - 0.5) / 0.46)) : lerp(sideY, back, smooth((a - 1.5) / 0.7)); };
  const g = new THREE.SphereGeometry(1, 28, 18), pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i); const az = Math.atan2(x, z), yc = cut(az); let q = 1.045;
    if (y < yc) { const deep = yc - y > 0.2, r = Math.sqrt(Math.max(0, 1 - yc * yc)), r0 = Math.hypot(x, z) || 1; x = (x / r0) * r; z = (z / r0) * r; y = yc; q = deep ? 0.9 : 1.03; }
    shapeAt(k, x, y, z, _h); q += 0.045 * smooth((y - 0.35) / 0.45); pos.setXYZ(i, _h[0] * R * q, _h[1] * R * q + 0.004, _h[2] * R * q - 0.004);
  }
  g.computeVertexNormals(); weldNormals(g);
  const uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) { const y = pos.getY(i) / (R * 1.045), az = Math.atan2(pos.getX(i), pos.getZ(i)), q = hairUV(Math.abs(az) / PI, 0.56 + 0.12 * clamp(1 - y, 0, 1)); uv.setXY(i, q[0], q[1]); }
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(pos.count * 3).fill(1), 3));
  B.add(g, null, { bone: 'head', pos: hc, keepUV: true });

  // ---- 앞머리: [뿌리 az, 가운데 az, 끝 az, 끝 el, 너비, 끝의 말림, 부풀기]
  const V = h.vol ?? (fem ? 0.72 : 0.7), up = (x) => 1 + (x - 1) * V;
  const bang = (list, e0 = 82) => list.forEach(([r, m, t, el, w, curl = 0, lift = 0], i) => T([[r * 1.6, e0, 1.085], [lerp(r, m, 0.4), e0 - 22, up(1.2 + lift + (i % 2) * 0.02)], [m, lerp(e0 - 22, el, 0.42), up(1.22 + lift + (i % 2) * 0.025)], [lerp(m, t, 0.72), lerp(e0 - 22, el, 0.8), up(1.18 + lift * 0.7 + (i % 2) * 0.02)], [t + curl, el, 1.075 + (i % 2) * 0.015]], w, { n: 13, seg: 8, streak: w < 0.08 || (h.streakN && i === h.streakN) }));
  const BANG = {
    // 자연스럽게 내린 앞머리: 눈썹 위에서 가볍게 갈라진다
down: () => { bang([[24, 6, -6, 0, 0.2, -7], [24, -10, -25, -5, 0.21, -8, 0.02], [22, -27, -43, -13, 0.2, -7, 0.01], [18, -43, -60, -26, 0.18, -4], [25, 21, 21, 7, 0.17, 6, 0.01], [26, 37, 47, -2, 0.2, 7, 0.02], [26, 51, 65, -20, 0.18, 5]]); bang([[24, -2, -14, -12, 0.06, -8, 0.05], [23, -18, -35, -18, 0.055, -8, 0.05], [25, 28, 34, -8, 0.055, 8, 0.05], [22, -36, -52, -24, 0.05, -6, 0.04]]); },
    // 옆 가르마(쉼표 머리): 한쪽 이마가 시원하게 드러나고 끝이 안으로 말린다
    comma: () => { bang([[22, 0, -14, 3, 0.17, 9, 0.05], [22, -14, -30, -3, 0.19, 9, 0.05], [21, -30, -47, -14, 0.19, 8, 0.03], [19, -46, -62, -28, 0.18, 6], [24, 38, 52, 6, 0.17, -4, 0.04], [25, 52, 66, -14, 0.18, -4, 0.02]]); bang([[22, 8, 1, 11, 0.075, 9, 0.07], [22, -22, -40, -16, 0.06, 9, 0.06], [24, 44, 60, -6, 0.055, -5, 0.05]]); },
    // 가운데 가르마에서 볼까지 흐르는 커튼 앞머리
curtain: () => { for (const x of [1, -1]) { bang([[x * 1, x * 15, x * 33, 13, 0.16, x * 7, 0.04], [x * 1, x * 29, x * 49, -6, 0.18, x * 7, 0.05], [x * 2, x * 44, x * 62, -25, 0.18, x * 6, 0.04], [x * 0.5, x * 6, x * 20, 24, 0.13, x * 5, 0.02]]); bang([[x * 1, x * 22, x * 41, 1, 0.05, x * 10, 0.08], [x * 2, x * 38, x * 57, -17, 0.05, x * 9, 0.07]]); } },
    // 성긴 앞머리(시스루): 이마가 비치게 가는 가닥만 내린다
see: () => { bang([[-3, -6, -10, -1, 0.12, -4], [3, 6, 8, 1, 0.11, 3], [-6, -17, -23, 0, 0.12, -5, 0.01], [7, 18, 23, -3, 0.12, 5, 0.01], [-7, -27, -34, -8, 0.11, -5], [8, 28, 35, -9, 0.11, 5], [0, -1, -1, 5, 0.09, 2]]); bang([[0, 0, -2, -7, 0.036, -3, 0.04], [-4, -12, -16, -9, 0.036, -4, 0.04], [5, 13, 15, -10, 0.036, 4, 0.04]]); for (const x of [1, -1]) bang([[x * 7, x * 38, x * 47, -17, 0.13, x * 5, 0.01], [x * 8, x * 51, x * 60, -32, 0.15, x * 4, 0.01]]); },
    // 가지런히 자른 앞머리
    blunt: () => bang([-46, -34, -22, -11, 0, 11, 22, 34, 46].map((a, i) => [a * 0.3, a * 0.82, a, -5 - Math.abs(a) * 0.12 - (i % 2) * 1.2, 0.145]).concat([[-22, -50, -57, -20, 0.14], [22, 50, 57, -20, 0.14]])),
    // 이마를 드러내고 위로 넘긴 머리
up: () => { for (let i = 0; i < 15; i++) { const az = (i - 7) * 8.6, a = Math.abs(az), e = 34.5 - a * a * 0.0056 + ((i * 7) % 5) * 0.5, q = ((i * 3) % 4) * 0.018; T([[az, e, 1.0], [az * 0.98 - 3, e + 9, 1.1 + q], [az * 0.88 - 6, 62 - a * 0.1, 1.19 + q], [az * 0.6 - 8, 82, 1.17 + q], [180 - az * 0.8, 70, 1.12]], 0.15, { n: 13, seg: 8, v0: 0.02, v1: 0.85, prof: (t) => (t < 0.16 ? 0.25 + 0.75 * smooth(t / 0.16) : 1 - 0.6 * Math.pow((t - 0.16) / 0.84, 2)) }); } bang([[16, 8, -4, 8, 0.05, -8, 0.1], [18, 20, 18, 14, 0.045, 6, 0.1]]); },
    none: () => {},
  };
  BANG[h.bang || (fem ? 'see' : 'down')]?.();

  // ---- 옆머리: 관자놀이를 덮고 귀 앞으로 내려온다. len: 끝 높이(R)
  const len = h.lock ?? (fem ? 1.55 : 0);
  for (const x of [1, -1]) {
    if (len) {
      T([[x * 34, 80, 1.085], [x * 54, 46, up(1.21)], [x * 68, 10, up(1.2)], { p: [x * 0.86, -0.42, 0.42] }, { p: [x * 0.82, -0.42 - (len - 0.42) * 0.55, 0.42] }, { p: [x * 0.74, -len, 0.36] }], 0.17, { n: 14, seg: 8 });
      T([[x * 48, 80, 1.085], [x * 72, 42, up(1.2)], [x * 84, 6, up(1.19)], { p: [x * 0.93, -0.45, 0.2] }, { p: [x * 0.9, -0.45 - (len - 0.45) * 0.5, 0.2] }, { p: [x * 0.86, -len * 0.92, 0.2] }], 0.17, { n: 13 });
      T([[x * 56, 30, up(1.24)], [x * 66, 0, up(1.24)], { p: [x * 0.83, -0.55, 0.5] }, { p: [x * 0.7, -len * 0.86, 0.5] }], 0.05, { n: 9, v0: 0.3 });
    } else {
      T([[x * 34, 80, 1.085], [x * 52, 48, up(1.2)], [x * 65, 18, up(1.18)], [x * 70, -6, 1.09], [x * 66, -25, 1.04]], 0.17, { n: 12, seg: 8 });
      T([[x * 48, 80, 1.085], [x * 70, 46, up(1.19)], [x * 81, 14, up(1.17)], [x * 85, -10, 1.08], [x * 80, -31, 1.04]], 0.16, { n: 11 });
      T([[x * 60, 40, up(1.2)], [x * 60, 12, up(1.22)], [x * 61, -8, 1.12], [x * 57, -20, 1.07]], 0.055, { n: 8, v0: 0.3 });
    }
    // 귀를 살짝 덮는 다발
    T([[x * 66, 82, 1.085], [x * 92, 44, up(1.19)], [x * 101, 8, up(1.18)], [x * 103, -26, 1.08]], 0.2, { n: 10 });
  }

  // ---- 뒤통수
  const rows = (list, o) => list.forEach(([az, e0, e1, w, out = 1.12, dz = 0]) => T([[az * 0.98, e0, e0 > 70 ? 1.085 : 1.06], [az, lerp(e0, e1, 0.3), up(1.16)], [az + dz * 0.4, lerp(e0, e1, 0.68), up(1.18)], [az + dz, e1, out]], w, { n: 9, ...o }));
  const kind = h.back || (fem ? 'long' : 'short');
  if (kind === 'short' || kind === 'wolf') {
    const wolf = kind === 'wolf';
    rows([[180, 2, -54, 0.22, 1.08], [156, 2, -53, 0.22, 1.08, 4], [-156, 2, -53, 0.22, 1.08, -4], [132, 4, -46, 0.21, 1.08, 4], [-132, 4, -46, 0.21, 1.08, -4], [112, 6, -38, 0.19, 1.08, 4], [-112, 6, -38, 0.19, 1.08, -4]]);
    rows([[168, 52, -22, 0.23, 1.16, 5], [-168, 52, -26, 0.23, 1.16, -5], [143, 52, -20, 0.22, 1.16, 6], [-143, 52, -18, 0.22, 1.16, -6], [120, 52, -16, 0.21, 1.15, 6], [-120, 52, -18, 0.21, 1.15, -6]]);
    rows([[180, 88, 6, 0.22, 1.2, 6], [152, 86, 10, 0.22, 1.2, 8], [-154, 86, 8, 0.22, 1.2, -8], [126, 84, 12, 0.21, 1.19, 8], [-128, 84, 12, 0.21, 1.19, -8], [104, 82, 16, 0.19, 1.17, 6], [-104, 82, 16, 0.19, 1.17, -6]]);
    if (wolf) for (let i = 0; i < 9; i++) { const a = 112 + i * 17, x = Math.sin(a * D2R), z = Math.cos(a * D2R), l = 1.62 - Math.abs(i - 4) * 0.06 - (i % 2) * 0.14; T([[a, 8, 1.13], { p: [x * 0.86, -0.5, z * 0.86 - 0.04] }, { p: [x * 0.66, -0.98, z * 0.6 - 0.14] }, { p: [x * 0.72, -l * 0.86, z * 0.66 - 0.2] }, { p: [x * 0.98, -l, z * 0.8 - 0.26] }], 0.17, { n: 11, v0: 0.3 }); }
  } else {
    rows([[180, 88, -34, 0.26, 1.1], [156, 86, -34, 0.25, 1.1], [-156, 86, -34, 0.25, 1.1], [132, 84, -34, 0.24, 1.12], [-132, 84, -34, 0.24, 1.12], [110, 82, -34, 0.22, 1.12], [-110, 82, -34, 0.22, 1.12]], { prof: (t) => (t < 0.2 ? 0.5 + 0.5 * smooth(t / 0.2) : 1 - 0.25 * t), n: 9, v1: kind === 'long' || kind === 'bob' ? 0.5 : 1 });
  }
  // 단발: 턱선에서 안으로 말리는 끝
  if (kind === 'bob') for (let i = 0; i < 11; i++) { const a = 90 + i * 18, x = Math.sin(a * D2R), z = Math.cos(a * D2R); T([[a, 20, up(1.2)], { p: [x * 1.02, -0.35, z * 0.98 - 0.06] }, { p: [x * 1.0, -0.78, z * 0.94 - 0.08] }, { p: [x * 0.86, -1.08 + (i % 2) * 0.05, z * 0.78 - 0.08] }], 0.23, { n: 10, v0: 0.25 }); }
  // 양 갈래: 귀 뒤 높이 묶어 굽이치며 내려온다
  if (kind === 'twin') for (const x of [1, -1]) {
    B.orb(R * 0.17, s.tie || '#d6304a', { bone: 'head', pos: [hc[0] + x * R * 0.98, hc[1] + R * 0.36, hc[2] - R * 0.5], scale: [0.7, 1, 1] }, 10, 8);
    for (const [dx, dz, w, l, wv] of [[0, 0, 0.27, 2.9, 0.1], [0.2, 0.08, 0.2, 2.5, 0.14], [0.05, -0.24, 0.2, 2.6, -0.1], [-0.06, 0.18, 0.17, 2.2, -0.12], [0.26, -0.12, 0.12, 2.0, 0.16]])
      T([{ p: [x * 0.96, 0.36, -0.5] }, { p: [x * (1.32 + dx * 0.5), 0.36, -0.52 + dz * 0.4] }, { p: [x * (1.5 + dx), -0.35, -0.5 + dz] }, { p: [x * (1.38 + dx + wv), -l * 0.52, -0.42 + dz] }, { p: [x * (1.44 + dx - wv), -l * 0.78, -0.44 + dz] }, { p: [x * (1.3 + dx + wv), -l, -0.4 + dz] }], w, { n: 15, seg: 8, th: 0.17, v0: 0.05 });
  }
  // 반묶음: 정수리 뒤에 얹은 고와 뒤꽂이
  if (h.knot) { for (const x of [1, -1]) B.orb(R, s.hair, { bone: 'head', pos: [hc[0] + x * R * 0.24, hc[1] + R * 1.0, hc[2] - R * 0.52], scale: [0.27, 0.2, 0.2], rot: [0.4, 0, x * 0.5] }, 12, 9); B.orb(R * 0.1, '#e2b84a', { bone: 'head', pos: [hc[0], hc[1] + R * 1.04, hc[2] - R * 0.42] }, 9, 7); for (const [x, c1] of [[0.5, '#d6455a'], [-0.5, '#d6455a']]) { B.rod(0.0035, 0.0035, 0, R * 0.55, 6, '#e2b84a', { bone: 'head', pos: [hc[0], hc[1] + R * 1.04, hc[2] - R * 0.42], rot: [0, x > 0 ? 1.4 : -1.4, 0] }); B.orb(R * 0.085, c1, { bone: 'head', pos: [hc[0] + x * R * 1.12, hc[1] + R * 1.04, hc[2] - R * 0.34] }, 8, 7); } }
  // ---- 흔들리는 뒷머리
  const ch = ctx.chains.hair;
  if (!ch) return;
  const { o, dir, seg, n } = ch, hw = ctx.headW, total = seg * n, wave = h.wave || 0;
  const P = (t) => [hw[0] + o[0] + dir[0] * t, hw[1] + o[1] + dir[1] * t, hw[2] + o[2] + dir[2] * t];
  const wAt = (t) => { const f = clamp(t / seg, 0, n), i = Math.min(n - 1, Math.floor(f)), r = f - i, cur = 'hair' + 'ABC'[i]; if (i === 0 && r < 0.2) return { head: 1 - r / 0.2 * 0.8, [cur]: r / 0.2 * 0.8 + 0.0001 }; if (r > 0.75 && i < n - 1) { const q = (r - 0.75) / 0.5; return { [cur]: 1 - q, ['hair' + 'ABC'[i + 1]]: q }; } if (r < 0.25 && i > 0) { const q = 0.5 + r / 0.5; return { ['hair' + 'ABC'[i - 1]]: 1 - q, [cur]: q }; } return { [cur]: 1 }; };
  const tress = (x0, x1, z0, z1, w, th, len, wv = 0, v0 = 0.25) => { const off = ((no++ * 0.377) % 1) * 0.84, N = 11; B.sweep(Array.from({ length: N }, (_, i) => { const t = i / (N - 1), y = len * t, p = P(y), q = t < 0.2 ? lerp(0.6, 1, smooth(t / 0.2)) : Math.pow(1 - Math.pow((t - 0.2) / 0.8, 2.6), 0.9) * 0.97 + 0.03; return { p: [p[0] + lerp(x0, x1, smooth(t)) + (wv + wave * Math.sign(x0 || 1)) * Math.sin(t * PI * (wave ? 3.2 : 1.7)) * (0.3 + t), p[1], p[2] + lerp(z0, z1, t) + wave * 0.6 * Math.cos(t * PI * 3 + x0 * 40)], rx: w * q, rz: th * (0.12 + 0.88 * q), col: W, w: wAt(y) }; }), { seg: 7, phase: 0.5, ref: [0, 0.2, -1], capStart: 'round', capEnd: 'flat', capSeg: 2, shape: lens, uv: (u, v) => hairUV(off + u * 0.15, lerp(v0, 1, v)) }); };
  if (kind === 'long') {
    for (const [x0, x1, z, w, l, wv] of [[0, 0, 0.0, 0.05, 1, 0.005], [0.045, 0.05, 0.006, 0.046, 0.95, 0.006], [-0.045, -0.05, 0.006, 0.046, 0.97, -0.006], [0.082, 0.088, 0.026, 0.04, 0.86, 0.007], [-0.082, -0.088, 0.026, 0.04, 0.89, -0.007], [0.11, 0.108, 0.058, 0.03, 0.7, 0.006], [-0.11, -0.108, 0.058, 0.03, 0.74, -0.006], [0.024, 0.03, -0.014, 0.03, 0.82, -0.006], [-0.026, -0.03, -0.014, 0.03, 0.88, 0.006], [0.062, 0.07, -0.002, 0.024, 0.78, 0.006], [-0.064, -0.07, -0.002, 0.024, 0.75, -0.006]]) tress(x0, x1, z, z * 0.4, w, 0.028, total * l, wv);
  } else if (kind === 'pony') {
    B.cyl(R * 0.17, R * 0.2, R * 0.15, 12, s.tie || '#c0392b', { bone: 'head', pos: [o[0], o[1], o[2] + R * 0.02], rot: [-0.8, 0, 0] });
    for (const [x0, x1, z0, z1, w, l, wv] of [[0, 0, 0, 0, 0.046, 1, 0.008], [0.014, 0.05, 0.004, 0.016, 0.036, 0.9, 0.012], [-0.014, -0.05, 0.004, 0.014, 0.036, 0.95, -0.012], [0.006, 0.026, -0.02, -0.045, 0.032, 0.84, -0.008], [-0.006, -0.028, -0.02, -0.04, 0.03, 0.78, 0.01], [0.02, 0.075, 0, 0.02, 0.022, 0.7, 0.012], [-0.02, -0.078, 0, 0.02, 0.022, 0.72, -0.012]]) tress(x0, x1, z0, z1, w, 0.03, total * l, wv, 0.05);
  }
}

// ------------------------------------------------------------------ 특별한 모습: 범·여우·도깨비·용의 기운
export function addTrait(B, s, d, hc, ctx, k) {
  const R = d.headR, t = s.art.trait, P = (x, y, z) => [hc[0] + x * R, hc[1] + y * R, hc[2] + z * R];
  const horn = (pts, r0, r1, c0, c1, o = {}) => B.sweep(Array.from({ length: 9 }, (_, i) => { const u = i / 8, p = through(pts, u); return { p: P(...p), r: R * lerp(r0, r1, Math.pow(u, 0.85)) * (o.ring && i % 2 ? 1.12 : 1), col: mix(c0, c1, u) }; }), { seg: 9, bone: 'head', ref: [0, 0, 1], capStart: 'round', capEnd: 'round' });
  // 짐승 귀: 앞이 오목한 잎 모양. 안쪽 털은 밝은 색
  const ear = (x, w, h, c, tip, inner, lean) => {
    const pts = [[x * 0.5, 0.72, 0.02], [x * (0.62 + lean * 0.3), 0.72 + h * 0.5, 0.0], [x * (0.62 + lean), 0.72 + h, -0.06]];
    B.sweep(Array.from({ length: 9 }, (_, i) => { const u = i / 8, q = tip.round ? Math.sqrt(Math.max(0, 1 - Math.pow(u, 2.6))) : Math.pow(1 - u, 0.72); return { p: P(...through(pts, u)), rx: R * w * (0.05 + 0.95 * q) * (u < 0.2 ? 0.9 + u * 0.5 : 1), rz: R * 0.1 * (0.2 + 0.8 * q), col: u > tip.at ? tip.c : c }; }), { seg: 12, bone: 'head', ref: [0, 0, 1], capStart: 'round', capEnd: 'round', capLen: R * 0.02 });
    B.sweep(Array.from({ length: 7 }, (_, i) => { const u = i / 6, q = tip.round ? Math.sqrt(Math.max(0, 1 - Math.pow(u, 2.6))) : Math.pow(1 - u, 0.75), p = through(pts, u * 0.8 + 0.06); return { p: P(p[0], p[1], p[2] + 0.075), rx: R * w * 0.64 * (0.04 + 0.96 * q), rz: R * 0.045 * (0.2 + 0.8 * q), col: mix(inner, '#ffffff', u * 0.2) }; }), { seg: 10, bone: 'head', ref: [0, 0, 1], capStart: 'round', capEnd: 'round', capLen: R * 0.01 });
  };
  for (const x of [1, -1]) {
    if (t === 'tiger') { ear(x, 0.3, 0.62, '#e08a34', { c: '#2a2024', at: 0.72, round: 1 }, '#fbe9dc', 0.12); }
    if (t === 'fox') ear(x, 0.3, 0.98, s.hair, { c: '#5a3a44', at: 0.8 }, '#f3b8c2', 0.16);
    if (t === 'dokkaebi') horn([[x * 0.36, 0.62, 0.72], [x * 0.44, 0.98, 0.9], [x * 0.36, 1.42, 0.82]], 0.13, 0.02, '#7a2e3a', '#ffb46a', { ring: 1 });
    if (t === 'dragon') {
      horn([[x * 0.42, 0.8, 0.2], [x * 0.62, 1.2, 0.02], [x * 0.66, 1.62, -0.34], [x * 0.86, 1.98, -0.52]], 0.095, 0.022, '#2f8f86', '#ffe39a');
      horn([[x * 0.6, 1.16, 0.04], [x * 0.88, 1.34, 0.16], [x * 1.0, 1.62, 0.12]], 0.062, 0.016, '#56b09a', '#ffe39a');
      horn([[x * 0.66, 1.52, -0.24], [x * 0.5, 1.8, -0.2], [x * 0.5, 2.06, -0.3]], 0.05, 0.014, '#8cc7a0', '#ffe39a');
    }
  }
  // 꼬리(본 사슬 tail)
  const o = ctx.rig.index.tailA != null && ctx.rig.world[ctx.rig.index.tailA];
  if (!o) return;
  const fox = t === 'fox', dirs = TAIL[t].dirs, seg = TAIL[t].seg, pts = [[o.x, o.y, o.z]];
  for (const v of dirs) { const l = Math.hypot(...v), q = pts[pts.length - 1]; pts.push([q[0] + v[0] / l * seg, q[1] + v[1] / l * seg, q[2] + v[2] / l * seg]); }
  const N = fox ? 15 : 19;
  B.sweep(Array.from({ length: N }, (_, i) => { const u = i / (N - 1), f = u * dirs.length, a = Math.min(dirs.length - 1, Math.floor(f)), b = f - a, n0 = 'tail' + 'ABC'[a], w = b > 0.7 && a < 2 ? { [n0]: 1 - (b - 0.7) / 0.6, ['tail' + 'ABC'[a + 1]]: (b - 0.7) / 0.6 } : b < 0.3 && a > 0 ? { ['tail' + 'ABC'[a - 1]]: 0.5 - b / 0.6, [n0]: 0.5 + b / 0.6 } : { [n0]: 1 };
    const r = fox ? 0.022 + 0.088 * Math.pow(Math.sin(PI * Math.pow(u, 0.72)), 0.9) * (1 - 0.1 * u) : 0.026 - 0.004 * u, c = fox ? (u > 0.72 ? mix(s.art.tailTip || '#ffffff', '#ffffff', 0.2) : mix(s.hair, '#ffffff', 0.05)) : u > 0.86 || i % 4 > 1 ? '#2a2024' : '#e08a34';
    return { p: through(pts, u), r: r * (i === N - 1 ? 0.3 : 1), col: c, w }; }), { seg: 12, ref: [1, 0, 0], capStart: 'round', capEnd: 'round', shape: fox ? (a, i) => 1 + 0.07 * Math.sin(a * 6 + i * 1.7) : null });
}
const TAIL = { tiger: { seg: 0.24, dirs: [[0.12, -0.75, -0.65], [0.3, -0.1, -0.95], [0.5, 0.85, -0.3]] }, fox: { seg: 0.24, dirs: [[0.2, -0.35, -0.9], [0.45, 0.35, -0.8], [0.35, 1, -0.05]] } };
export function tailRig(kind) {
  const T = TAIL[kind];
  if (!T) return null;
  return () => { const u = (v) => { const l = Math.hypot(...v); return v.map((q) => q / l); }, [a, b, c] = T.dirs.map(u), g = T.seg; return { bones: [['tailA', 'hips', 0, 0.045, -0.1], ['tailB', 'tailA', a[0] * g, a[1] * g, a[2] * g], ['tailC', 'tailB', b[0] * g, b[1] * g, b[2] * g]], dangles: [a, b, c].map((v, i) => ({ name: 'tail' + 'ABC'[i], rest: v, grav: 0.1, hold: 1.5, drag: 0.08, k: 60, damp: 6, max: 0.8, sway: 0.1 })) }; };
}

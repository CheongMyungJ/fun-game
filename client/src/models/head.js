// 머리: 두상과 얼굴의 굴곡, 귀, 머리카락, 모자·복면.
//   좌표는 머리 중심(hc) 기준, 길이는 머리 반지름 R 의 배수로 다룬다.
import * as THREE from 'three';
import { shade, mix, spotKey } from './util.js';
import { faceUV, hairUV, SKIN_UV } from './face.js';

const PI = Math.PI;
export const D2R = PI / 180;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// ------------------------------------------------------------------ 두상
// 단위 구의 점을 얼굴형으로 바꾼다. 아래 절반은 높이마다의 너비·앞뒤 깊이 표를 따라 볼에서 턱 끝으로 갸름하게 모인다
const T_W = [0.955, 0.957, 0.96, 0.962, 0.955, 0.937, 0.9, 0.85, 0.79, 0.73, 0.68];           // 구의 너비에 곱하는 값
const T_F = [0.96, 0.962, 0.962, 0.958, 0.95, 0.94, 0.925, 0.905, 0.87, 0.8, 0.56];          // 앞면
const T_C = [0, 0, 0, 0, 0.04, 0.1, 0.18, 0.28, 0.38, 0.48, 0.56];                           // 가운데
const T_B = [-1.0, -0.99, -0.96, -0.89, -0.76, -0.57, -0.35, -0.11, 0.12, 0.34, 0.56];       // 뒷면(목으로 이어지는 턱 밑)
const tab = (T, s) => { const f = clamp(s, 0, 1) * 10, i = Math.min(9, Math.floor(f)), t = f - i, a = T[Math.max(0, i - 1)], b = T[i], c = T[i + 1], d = T[Math.min(10, i + 2)]; return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); };
export function headShape(x, y, z, out) {
  const r = Math.hypot(x, z), dx = r > 1e-6 ? x / r : 0, dz = r > 1e-6 ? z / r : 1;
  if (y >= 0) { out[0] = dx * r * 0.955; out[1] = y * 1.03; out[2] = dz * r * (dz > 0 ? 0.96 : 1.0); return out; }
  const s = -y, c = tab(T_C, s);
  out[0] = dx * r * tab(T_W, s); out[1] = y * 1.12; out[2] = c + dz * (dz > 0 ? tab(T_F, s) - c : c - tab(T_B, s));
  return out;
}
const _h = [0, 0, 0];
// 방위각 az(0 = 앞, + = 왼쪽), 고도 el 방향의 머리 표면 점 × k (머리 중심 기준)
export function headPt(R, az, el, k = 1) {
  const ce = Math.cos(el);
  headShape(Math.sin(az) * ce, Math.sin(el), Math.cos(az) * ce, _h);
  return [_h[0] * R * k, _h[1] * R * k, _h[2] * R * k];
}

// 얼굴의 굴곡: 눈두덩은 들어가고 콧날·코끝·입·턱 끝은 나온다. 앞면 점 (x, y) 에서 앞으로 내미는 거리
const gs = (d, s) => Math.exp(-0.5 * (d / s) * (d / s));
function relief(x, y, o) {
  const ax = Math.abs(x), n = o.nose, tip = -0.45;
  return 0.02 * gs(ax - 0.34, 0.24) * gs(y - 0.06, 0.09) * o.brow
    - 0.06 * gs(ax - 0.38, 0.16) * gs(y + 0.2, 0.12)
    - 0.03 * gs(x, 0.12) * gs(y + 0.08, 0.09)
    + 0.075 * n * gs(x, 0.055 + 0.02 * n) * gs(y + 0.32, 0.13)
    + 0.115 * n * gs(x, 0.062) * gs(y - tip, y > tip ? 0.1 : 0.042)
    + 0.03 * n * gs(ax - 0.07, 0.04) * gs(y + 0.48, 0.04)
    + 0.03 * gs(ax - 0.46, 0.2) * gs(y + 0.42, 0.16)
    + 0.03 * gs(x, 0.18) * gs(y + 0.71, 0.1) + 0.016 * gs(x, 0.1) * gs(y + 0.77, 0.03) - 0.018 * gs(x, 0.16) * gs(y + 0.87, 0.045)
    + 0.055 * gs(x, 0.17) * gs(y + 1.02, 0.09);
}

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

// 얼굴 텍스처 좌표가 들어간 머리(앞 반구 = 얼굴, 뒤 반구 = 살색 칸). 코와 입 둘레는 촘촘하고 뒤통수는 성글다
//   o: { nose 콧대 높이, brow 눈썹뼈, jaw 턱 너비, cheek 볼 너비, chin 턱 길이 }
const FRONT = Array.from({ length: 13 }, (_, i) => { const t = (i + 1) / 13; return 92 * (0.36 * t + 0.64 * t * t); });
const AZ = [...FRONT.slice().reverse().map((a) => -a), 0, ...FRONT, 112, 135, 158, 180, 202, 225, 248].map((a) => a * D2R);
const EL = [90, 72, 55, 40, 27, 17, 10, 5, 0, -4, -7.5, -11, -14.5, -18, -21, -23.5, -25.5, -27.5, -30, -33, -36, -39, -42, -45, -49, -53.5, -58, -63, -69, -78, -90].map((a) => a * D2R);
export function headGeometry(R, o = {}) {
  const q = { nose: 1, brow: 1, jaw: 0, cheek: 0, chin: 0, ...o }, nA = AZ.length, nE = EL.length, n = nA * nE;
  const P = new Float32Array(n * 3), S = new Float32Array(n), idx = [];
  for (let j = 0; j < nE; j++) for (let i = 0; i < nA; i++) {
    const ce = Math.cos(EL[j]), z = Math.cos(AZ[i]) * ce, k = j * nA + i;
    headShape(Math.sin(AZ[i]) * ce, Math.sin(EL[j]), z, _h);
    if (z > 0) _h[2] += relief(_h[0], _h[1], q) * smooth(z * 2.4);
    _h[0] *= 1 + q.jaw * gs(_h[1] + 0.72, 0.26) + q.cheek * gs(_h[1] + 0.32, 0.3);
    if (q.chin && _h[1] < -0.6) _h[1] -= q.chin * smooth((-0.6 - _h[1]) / 0.5);
    P[k * 3] = _h[0] * R; P[k * 3 + 1] = _h[1] * R; P[k * 3 + 2] = _h[2] * R; S[k] = z;
    if (j < nE - 1) { const i1 = (i + 1) % nA, a = k, b = k + nA, c = (j + 1) * nA + i1, d = j * nA + i1; if (j > 0) idx.push(a, c, d); if (j < nE - 2) idx.push(a, b, c); }
  }
  // 첫 줄과 끝 줄(정수리, 턱 밑)은 한 점에 모이므로 삼각형 하나씩만 둔다
  for (let i = 0; i < nA; i++) { idx.push(i, nA + i, nA + (i + 1) % nA); const b = (nE - 2) * nA; idx.push(b + i, b + nA + i, b + (i + 1) % nA); }
  const g0 = new THREE.BufferGeometry();
  g0.setAttribute('position', new THREE.BufferAttribute(P, 3)); g0.setAttribute('side', new THREE.BufferAttribute(S, 1)); g0.setIndex(idx);
  g0.computeVertexNormals();
  weldNormals(g0);
  // 얼굴 앞면은 법선을 앞·위쪽으로 모아 얼굴 한가운데에 그늘 경계가 생기지 않게 한다
  const nor = g0.attributes.normal;
  for (let i = 0; i < n; i++) {
    const w = smooth((S[i] + 0.2) / 0.62) * 0.88, nx = nor.getX(i) * (1 - w), ny = nor.getY(i) * (1 - w) + 0.3 * w, nz = nor.getZ(i) * (1 - w) + 0.95 * w, l = Math.hypot(nx, ny, nz) || 1;
    nor.setXYZ(i, nx / l, ny / l, nz / l);
  }
  const g = g0.toNonIndexed();
  g0.dispose();
  const p = g.attributes.position, sd = g.attributes.side, m = p.count, uv = new Float32Array(m * 2), col = new Float32Array(m * 3).fill(1), t = [0, 0];
  for (let i = 0; i < m; i += 3) {
    const front = sd.getX(i) + sd.getX(i + 1) + sd.getX(i + 2) > 0;
    for (let k = i; k < i + 3; k++) {
      if (front) faceUV(p.getX(k) / R, p.getY(k) / R, t); else { t[0] = SKIN_UV[0]; t[1] = SKIN_UV[1]; }
      uv[k * 2] = t[0]; uv[k * 2 + 1] = t[1];
      // 턱 밑은 은은하게 어둡다
      const u = smooth((-p.getY(k) / R - 0.86) / 0.24) * smooth((0.72 - p.getZ(k) / R) / 0.4);
      col[k * 3 + 1] = 1 - 0.3 * u; col[k * 3 + 2] = 1 - 0.32 * u; col[k * 3] = 1 - 0.14 * u;
    }
  }
  g.deleteAttribute('side');
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
export function addEars(B, R, hc, skin) {
  for (const sx of [1, -1]) {
    B.orb(R, skin, { bone: 'head', pos: [hc[0] + sx * R * 0.955, hc[1] - R * 0.2, hc[2] - R * 0.05], scale: [0.09, 0.26, 0.16], rot: [-0.18, sx * 0.42, 0] }, 9, 8);
    B.orb(R, mix(skin, '#c8604e', 0.36), { bone: 'head', pos: [hc[0] + sx * R * 1.0, hc[1] - R * 0.19, hc[2] - R * 0.01], scale: [0.055, 0.17, 0.09], rot: [-0.18, sx * 0.42, 0], line: false }, 8, 6);
  }
}

// ------------------------------------------------------------------ 머리카락
// 덮개: 머리보다 살짝 큰 껍질을 이마선(cut)에서 잘라 낸다
//   cut(az) → 그 방위에서 머리카락이 끝나는 높이(단위 구의 y)
export function hairCap(B, R, hc, color, color2, cut, k = 1.075, off = [0, 0.006, -0.008], hi = null) {
  const g = new THREE.SphereGeometry(1, 26, 18);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const az = Math.atan2(x, z);
    const yc = cut(az);
    let kk = k;
    if (y < yc) {
      // 이마선 아래: 이마선 위로 모은다(바로 아래 한 줄은 두께 가장자리, 그 밑은 머리 속으로)
      const deep = yc - y > 0.2;
      const r = Math.sqrt(Math.max(0, 1 - yc * yc)), r0 = Math.hypot(x, z) || 1;
      x = (x / r0) * r; z = (z / r0) * r; y = yc;
      kk = deep ? 0.9 : k;
    }
    headShape(x, y, z, _h);
    pos.setXYZ(i, _h[0] * R * kk + off[0], _h[1] * R * kk + off[1], _h[2] * R * kk + off[2]);
  }
  g.computeVertexNormals();
  weldNormals(g);
  // hi === true: 머리결 무늬(가닥과 윤기 띠)를 입힌다. 정수리 → 이마선이 뿌리 → 끝
  if (hi) {
    const uv = g.attributes.uv, arr = new Float32Array(pos.count * 3).fill(1);
    for (let i = 0; i < pos.count; i++) {
      const y = (pos.getY(i) - off[1]) / (R * k), az = Math.atan2(pos.getX(i), pos.getZ(i));
      const q = hairUV(Math.abs(az) / PI, clamp((1 - y) * 0.5, 0, 1));
      uv.setXY(i, q[0], q[1]);
    }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    B.add(g, null, { bone: 'head', pos: hc, keepUV: true });
  } else B.add(g, color2 || color, { bone: 'head', pos: hc, color2: color2 ? color : null });
}

// 단색 가닥(수염·두건 자락): 세 점을 지나는 굽은 띠. 좌표는 머리 중심 기준
export function lock(B, hc, p0, p1, p2, w, th, c0, c1, o = {}) {
  const N = o.n ?? 6, prof = o.prof || [0.6, 0.95, 1, 0.82, 0.5, 0.1], rings = [];
  const ref = o.ref || [(p0[0] + p2[0]) / 2, (p0[1] + p2[1]) / 2 + 0.02, (p0[2] + p2[2]) / 2];
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1), a = (1 - t) * (1 - t), b = 2 * t * (1 - t), c = t * t, k = prof[Math.min(prof.length - 1, Math.round(t * (prof.length - 1)))];
    rings.push({ p: [hc[0] + p0[0] * a + p1[0] * b + p2[0] * c, hc[1] + p0[1] * a + p1[1] * b + p2[1] * c, hc[2] + p0[2] * a + p1[2] * b + p2[2] * c], rx: w * k, rz: th * (0.5 + 0.5 * k), col: mix(c0, c1 || c0, t) });
  }
  B.sweep(rings, { seg: o.seg ?? 6, bone: o.bone || 'head', ref, capStart: 'round', capEnd: 'round' });
}

const cr = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
// 점들을 지나는 매끄러운 곡선 위의 점(t: 0..1)
export function through(pts, t) {
  const f = clamp(t, 0, 1) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), u = f - i, a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)];
  return [0, 1, 2].map((k) => cr(a[k], b[k], c[k], d[k], u));
}
const leaf = (t) => (t < 0.3 ? lerp(0.55, 1, smooth(t / 0.3)) : 1 - Math.pow((t - 0.3) / 0.7, 1.5) * 0.98);
// 안쪽은 납작하고 바깥 가운데에 능선이 선 단면
const ridge = (a) => (Math.sin(a) < -0.1 ? 0.5 : 1);
// 머리카락 다발: path = [[방위각, 고도, 반지름 배율], ...] (도). 두상을 따라 흐르다 끝이 가늘게 빠진다
function clump(B, ctx, R, path, w, th, o = {}) {
  const hc = ctx.hc, pts = path.map(([az, el, k]) => headPt(R, az * D2R, el * D2R, k)), N = o.n ?? 9, prof = o.prof || leaf, off = (Math.abs(path[1][0] * 0.0137 + path[path.length - 1][1] * 0.031) % 1) * 0.84;
  const rings = Array.from({ length: N }, (_, i) => { const t = i / (N - 1), p = through(pts, t), k = prof(t); return { p: [hc[0] + p[0], hc[1] + p[1], hc[2] + p[2]], rx: w * R * k * 1.15, rz: th * R * (0.08 + 0.92 * k), col: '#ffffff' }; });
  const v0 = o.v0 ?? 0, v1 = o.v1 ?? 1;
  B.sweep(rings, { seg: 6, phase: 0.5, bone: 'head', ref: pts[0], capEnd: 'flat', shape: ridge, uv: (u, v) => hairUV(off + u * 0.14, v0 + (v1 - v0) * v), soft: { c: [ctx.headW[0] + hc[0], ctx.headW[1] + hc[1], ctx.headW[2] + hc[2]], k: o.soft ?? 0.6 } });
}

// 앞머리 다발: [뿌리, 가운데, 끝 방위각, 끝 고도, 너비(R)]. 뿌리는 정수리 앞쪽 가르마에 모인다
const BANGS = {
  // 왼쪽 가르마에서 한쪽으로 쓸어 넘긴 거친 앞머리
  m: [[16, 6, -7, 4, 0.23], [12, -10, -24, 1, 0.25], [6, -26, -43, -10, 0.26], [-4, -42, -60, -25, 0.25], [-14, -57, -75, -40, 0.22], [18, 24, 27, 8, 0.22], [22, 36, 45, 0, 0.24], [26, 48, 61, -16, 0.24], [30, 60, 75, -36, 0.22]],
  mThin: [[10, -3, -15, -15, 0.085], [24, 32, 37, -13, 0.075], [2, -34, -53, -30, 0.08]],
  // 눈썹에 닿는 고른 앞머리. 가장자리로 갈수록 길다
  f: [[-26, -58, -71, -42, 0.23], [-20, -46, -56, -22, 0.25], [-14, -34, -41, -4, 0.25], [-9, -22, -26, 3, 0.24], [-3, -9, -11, -1, 0.23], [3, 5, 4, 5, 0.22], [8, 18, 20, 1, 0.24], [14, 32, 36, -1, 0.25], [20, 46, 53, -18, 0.25], [26, 58, 70, -40, 0.23]],
  fThin: [[-7, -26, -34, -14, 0.07], [5, 12, 11, -9, 0.07], [16, 40, 45, -24, 0.07]],
  // 가르마를 타고 양옆으로 흐르는 앞머리
  part: [[-1, -10, -21, 25, 0.2], [-3, -26, -43, 4, 0.25], [-6, -42, -61, -20, 0.25], [-12, -56, -75, -42, 0.22], [1, 12, 25, 27, 0.2], [3, 28, 46, 7, 0.25], [6, 44, 63, -18, 0.25], [12, 58, 76, -42, 0.22]],
  partThin: [[-2, -30, -50, -14, 0.07], [4, 38, 57, -26, 0.07]],
};

// 머리통을 덮는 모자인가
export const underHat = (s) => ['jeonrip', 'gat', 'paeraengi', 'straw', 'helmet'].includes(s.hat);

export function addHair(B, s, d, hc, ctx) {
  const R = d.headR, hs = s.hairStyle;
  if (hs === 'bald') return;
  const c0 = s.hair, c1 = s.hair2 || shade(s.hair, 0.1), dk = shade(s.hair, -0.06, 0.6), fem = s.build === 'f';
  // 이마선: 앞은 높고, 옆은 귀 위, 뒤는 목덜미까지
  const front = s.hairline ?? 0.56, sideY = hs === 'long' || hs === 'bob' ? -0.4 : -0.08, back = hs === 'bob' ? -0.72 : -0.58;
  const cut = (az) => { const a = Math.abs(az); return a < 1.5 ? lerp(front, sideY, smooth((a - 0.7) / 0.62)) : lerp(sideY, back, smooth((a - 1.5) / 0.75)); };
  const tied = hs === 'topknot' || hs === 'bun' || hs === 'braid' || hs === 'pony';       // 빗어 올려 묶은 머리는 두상에 붙는다
  hairCap(B, R, hc, c0, dk, cut, tied ? 1.085 : 1.07, [0, 0.008, -0.008], true);
  // cover: 'helm' 투구가 머리통을 덮어 앞머리 끝만 보인다 | 'cap' 얕은 모자. 상투와 뻗친 머리를 누른다
  const helm = s.cover === 'helm', cap = !!s.cover || underHat(s);
  const C = (path, w, th, o) => clump(B, ctx, R, path, w, th, o);
  // 가닥이 돋는 높이: 맨머리는 정수리, 모자를 쓰면 챙 바로 밑
  const e0 = helm ? 12 : cap ? (s.cover ? 20 : s.hat === 'gat' || s.hat === 'paeraengi' ? 38 : 31) : 72, k0 = cap ? 0.97 : 1.1, wide = cap ? (t) => 1 - Math.pow(t, 2.3) * 0.98 : null, thin = e0 < 60 ? 0.05 : 0;

  const kind = helm ? 'none' : s.bangs ?? (fem ? 'f' : 'm');
  if (BANGS[kind]) {
    const lift = (kind === 'part' ? 1.16 : 1.21) - thin, root = (r, m) => (e0 > 60 ? r : lerp(r, m, 0.75));
    BANGS[kind].forEach(([r, m, t, el, w], i) => { const k = (i % 2) * 0.035; C(cap ? [[root(r, m), e0, k0], [lerp(r, m, 0.75), e0 - 9, 1.07 + k], [m, lerp(el, e0 - 12, 0.5), 1.13 + k], [t, el, 1.1 + k]] : [[r, e0, k0], [lerp(r, m, 0.62), 48, lift - 0.01 + k], [m, lerp(el, 40, 0.45), lift + 0.02 + k], [t, el, 1.1 + k]], w, 0.1, { prof: wide, n: cap ? 8 : 9 }); });
    // 사이사이로 흘러내린 가는 가닥(머리띠 위로 넘쳐흐른다)
    const band = s.hat === 'headband' ? 0.13 : 0.03;
    for (const [r, m, t, el, w] of BANGS[kind + 'Thin']) C([[lerp(r, m, 0.5), Math.min(e0 - 4, 50), cap ? 1.02 : 1.16 + band * 0.6], [m, cap ? e0 - 16 : 20, cap ? 1.15 : lift + 0.03 + band], [t, el, 1.14]], w, 0.06, { n: 8, v0: 0.32 });
  }
  // 이마를 드러내고 뒤로 빗어 넘긴 머리
  if (kind === 'back' && !cap) for (let i = 0; i < 15; i++) {
    const az = (i - 7) * 9.2, e = 34 - Math.abs(az) * 0.2 + ((i * 7) % 5) - 2, k = ((i * 3) % 4) * 0.018;
    C([[az, e, 0.985], [az * 0.97, e + 11, 1.13 + k], [az * 0.88, 64, 1.2 + k], [az * 0.62, 84, 1.12]], 0.15 + ((i * 5) % 3) * 0.02, 0.11, { v0: 0.95, v1: 0.05, n: 9, prof: (t) => (t < 0.3 ? 0.18 + 0.82 * smooth(t / 0.3) : 1 - 0.4 * (t - 0.3)) });
  }
  if (helm && s.bangs !== 'none') {
    [[-56, -10, 0.2], [-36, 3, 0.21], [-16, -3, 0.2], [4, 6, 0.21], [24, -1, 0.2], [44, 2, 0.21], [60, -12, 0.19]].forEach(([az, el, w], i) => C([[az * 0.94, 27, 0.96], [az * 0.97, 17, 1.015 + (i % 2) * 0.02], [az + 4, el, 1.075]], w, 0.075, { n: 7, v0: 0.35 }));
  }
  // 귀 앞으로 내려오는 옆머리
  const sideLen = s.sideLock ?? (fem ? -60 : -34), se = cap ? e0 - 9 : 56;
  if (sideLen) for (const sx of [1, -1]) {
    C([[sx * 58, se, k0], [sx * 77, Math.min(18, se - 10), 1.17], [sx * 84, -14, 1.17], [sx * 79, sideLen * 0.75, fem ? 1.22 : 1.15], [sx * 66, sideLen, fem ? 1.27 : 1.12]], 0.2, 0.1, { n: 10 });
    if (!tied) C([[sx * 80, se, k0], [sx * 97, Math.min(12, se - 10), 1.18], [sx * 105, -18, 1.17], [sx * 102, Math.min(-30, sideLen + 8), 1.16]], 0.24, 0.1, { n: 8 });
    if (sideLen < -44) C([[sx * 68, 14, 1.13], [sx * 88, -20, 1.2], [sx * 84, sideLen - 9, 1.3]], 0.085, 0.07, { n: 8, v0: 0.3 });
  }

  // 뒤통수: 정수리에서 목덜미로 겹겹이 흐른다
  if (hs === 'short' || hs === 'spiky') {
    const sp = hs === 'spiky', hb = s.hat === 'headband', out = sp ? 0.14 : 0.02;
    for (const [az, el, w] of [[180, -54, 0.27], [152, -52, 0.27], [-152, -52, 0.27], [126, -45, 0.26], [-126, -45, 0.26]]) C([[az, Math.min(30, e0), 1.06], [az, 0, 1.16], [az, -28, 1.14], [az + 5, el, 1.17 + out * 0.6]], w, 0.1, { v0: 0.25, n: 8 });
    if (!helm) for (const [az, el, w] of [[167, -14, 0.3], [-167, -20, 0.29], [136, -16, 0.29], [-136, -12, 0.29], [108, -12, 0.26], [-108, -16, 0.26]]) C([[az, e0, k0], [az, Math.min(42, e0 - 8), (hb ? 1.24 : 1.17) - thin], [az, 10, (hb ? 1.16 : 1.22) - thin], [az + 7, el, 1.18 + out]], w, 0.11, { n: 8 });
    // 위로 뻗친 끝
    if (!cap) for (const [az, el, k, w] of sp ? [[-172, 54, 1.38, 0.2], [100, 48, 1.3, 0.18], [-122, 56, 1.33, 0.19], [146, 58, 1.34, 0.2], [168, -2, 1.36, 0.2], [-150, -8, 1.36, 0.2], [124, -6, 1.3, 0.18]] : [[172, 22, 1.24, 0.2], [-140, 26, 1.23, 0.2], [132, 28, 1.23, 0.2]])
      C([[az * 0.96, el + 46, 1.08], [az, el + 24, 1.2], [az + 8, el, k]], w, 0.1, { n: 7 });
  } else if (tied) {
    // 묶은 곳으로 빗어 모은 결
    const [ta, te] = hs === 'topknot' ? [180, 82] : hs === 'pony' ? (helm ? [180, -22] : cap ? [180, 5] : [180, 26]) : [180, hs === 'bun' ? -20 : -30], full = (t) => 1 - 0.5 * t;
    if (!helm || te < 0) for (const az of [74, 104, 134, 160, -160, -134, -104, -74]) {
      const e1 = Math.abs(az) > 120 ? -46 : -14, sx = Math.sign(az), a = Math.abs(az);
      if (te > 60) C([[az, e1, 1.05], [az, 22, 1.12], [az, cap ? 48 : 62, cap ? 1.0 : 1.09]], 0.27, 0.07, { v0: 0.95, v1: 0.1, n: 6, prof: (t) => 0.8 + 0.2 * Math.sin(PI * t) - 0.35 * t });
      else C([[lerp(az * 0.6, az, e0 > 60 ? 0 : 1), Math.min(62, e0), 1.05], [az, Math.min(te + 30, e0 - 4), 1.12], [sx * lerp(a, ta, 0.72), Math.min(te, e0 - 6), 1.11]], 0.26, 0.07, { n: 6, prof: full });
      if (te < 40 && te > 0) C([[az, e1, 1.04], [sx * lerp(a, ta, 0.4), lerp(e1, te, 0.55), 1.11], [sx * lerp(a, ta, 0.8), te - 4, 1.1]], 0.2, 0.06, { n: 6, v0: 0.9, v1: 0.3, prof: full });
    }
    if (hs !== 'topknot' && !helm) for (const sx of [1, -1]) C([[sx * 150, -40, 1.05], [sx * 146, -56, 1.12], [sx * 138, -66, 1.2]], 0.06, 0.05, { n: 5, v0: 0.5 });
  }
  // 망건: 상투를 튼 이마를 두른 검은 띠
  if (hs === 'topknot' && !helm) B.lathe([[1.0, -0.13], [1.03, -0.11], [1.02, 0.1], [0.985, 0.13]].map(([r, y]) => [r * R, y * R]), 28, '#26232c', { bone: 'head', rot: [0.16, 0, 0], pos: [hc[0], hc[1] + R * 0.42, hc[2] - R * 0.03], scale: [0.95, 1, 1] });
  if (hs === 'topknot' && !cap) {
    // 상투
    B.orb(R, c0, { bone: 'head', pos: [hc[0], hc[1] + R * 1.26, hc[2] - R * 0.09], scale: [0.27, 0.32, 0.27] }, 12, 9);
    B.cyl(R * 0.17, R * 0.21, R * 0.2, 12, s.pin || '#d7c9a8', { bone: 'head', pos: [hc[0], hc[1] + R * 1.06, hc[2] - R * 0.09] });
  }
  if (hs === 'bun') {
    // 쪽 찐 머리: 돌려 감은 타래와 비녀
    const y = hc[1] - R * 0.36, z = hc[2] - R * 1.06;
    B.orb(R, c0, { bone: 'head', pos: [hc[0], y, z], scale: [0.4, 0.34, 0.32] }, 14, 10);
    B.sweep(Array.from({ length: 12 }, (_, i) => { const a = (i / 11) * PI * 1.9 + 0.5; return { p: [hc[0] + Math.cos(a) * R * 0.33, y + Math.sin(a) * R * 0.27, z - R * 0.06], r: R * (0.13 - 0.05 * (i / 11)), col: '#ffffff' }; }), { seg: 7, bone: 'head', ref: [0, 0, -1], capStart: 'round', capEnd: 'round', uv: (u, v) => hairUV(0.3 + u * 0.14, 0.15 + v * 0.7) });
    B.rod(0.0045, 0.0045, -R * 0.66, R * 0.66, 6, s.pin || '#e2b84a', { bone: 'head', rot: [0, PI / 2, 0], pos: [hc[0], y + R * 0.06, z + R * 0.02] });
    B.orb(0.011, '#d6455a', { bone: 'head', pos: [hc[0] + R * 0.68, y + R * 0.06, z + R * 0.02] }, 8, 6);
  }
  // 흔들리는 뒷머리(본 사슬)
  const ch = ctx.chains.hair;
  if (!ch) return;
  const { o, dir, seg, n } = ch, hw = ctx.headW, total = seg * n;
  const P = (t) => [hw[0] + o[0] + dir[0] * t, hw[1] + o[1] + dir[1] * t, hw[2] + o[2] + dir[2] * t];
  const wAt = (t) => {
    const f = clamp(t / seg, 0, n), i = Math.min(n - 1, Math.floor(f)), r = f - i, cur = 'hair' + 'ABC'[i];
    if (i === 0 && r < 0.2) return { head: 1 - r / 0.2 * 0.8, [cur]: r / 0.2 * 0.8 + 0.0001 };
    if (r > 0.75 && i < n - 1) { const k = (r - 0.75) / 0.5; return { [cur]: 1 - k, ['hair' + 'ABC'[i + 1]]: k }; }
    if (r < 0.25 && i > 0) { const k = 0.5 + r / 0.5; return { ['hair' + 'ABC'[i - 1]]: 1 - k, [cur]: k }; }
    return { [cur]: 1 };
  };
  // 한 다발: x(t)·깊이 z(t) 로 휘고, 길이 len 에서 끝난다
  const tress = (x0, x1, z0, z1, w, th, t0, len, off, wave = 0) => B.sweep(Array.from({ length: 8 }, (_, i) => {
    const t = i / 7, y = lerp(t0, len, t), p = P(y), k = t < 0.3 ? lerp(0.62, 1, smooth(t / 0.3)) : 1 - Math.pow((t - 0.3) / 0.7, 2.2) * 0.96;
    return { p: [p[0] + lerp(x0, x1, smooth(t)) + wave * Math.sin(t * PI * 1.6), p[1], p[2] + lerp(z0, z1, t)], rx: w * k, rz: th * (0.1 + 0.9 * k), col: '#ffffff', w: wAt(y) };
  }), { seg: 6, phase: 0.5, ref: [0, 0.2, -1], capStart: 'round', capEnd: 'flat', capSeg: 2, shape: ridge, uv: (u, v) => hairUV(off + u * 0.14, 0.05 + 0.95 * v) });
  if (hs === 'pony') {
    B.cyl(R * 0.2, R * 0.23, R * 0.16, 12, s.tie || '#c0392b', { bone: 'head', pos: [o[0], o[1], o[2] + R * 0.02], rot: [-0.8, 0, 0] });
    tress(0, 0, 0, 0, 0.05, 0.042, 0, total, 0.1, 0.008);
    tress(0.012, 0.045, 0.004, 0.012, 0.034, 0.03, 0.01, total * 0.86, 0.34, 0.01);
    tress(-0.012, -0.045, 0.004, 0.01, 0.034, 0.03, 0.01, total * 0.92, 0.56, -0.01);
    tress(0, 0.012, -0.018, -0.03, 0.03, 0.024, 0.01, total * 0.72, 0.72, -0.006);
  } else if (hs === 'long') {
    // 등으로 흘러내리는 긴 머리: 여러 다발의 끝이 저마다 다르다
    for (const [x0, x1, z, w, l, f, wv] of [[0, 0, 0.004, 0.056, 1, 0.08, 0.006], [0.05, 0.062, 0.012, 0.046, 0.92, 0.26, 0.007], [-0.05, -0.062, 0.012, 0.046, 0.95, 0.42, -0.007], [0.088, 0.1, 0.034, 0.036, 0.78, 0.6, 0.008], [-0.088, -0.1, 0.034, 0.036, 0.82, 0.76, -0.008], [0.026, 0.034, -0.012, 0.03, 0.84, 0.5, -0.006], [-0.028, -0.03, -0.012, 0.03, 0.76, 0.16, 0.006]]) tress(x0, x1, z, z * 0.5, w, 0.03, 0, total * l, f, wv);
    if (!helm) for (const az of [180, 150, -150, 120, -120]) C([[az, e0, k0], [az, Math.min(34, e0 - 6), 1.14], [az, 0, 1.17], [az, -30, 1.13], [az, -46, 1.1]], 0.3, 0.09, { v1: 0.7, prof: (t) => 0.6 + 0.4 * smooth(t * 2.2) });
  } else if (hs === 'braid') {
    // 땋은 머리 + 댕기: 양쪽 타래가 번갈아 겹친다
    const m = 9;
    for (let i = 0; i < m; i++) {
      const t = (i + 0.5) / m, r = lerp(0.03, 0.017, t), q = P(t * total * 0.9), bn = Object.entries(wAt(t * total * 0.9)).sort((a, b) => b[1] - a[1])[0][0], bw = ctx.rig.world[ctx.rig.index[bn]], sx = i % 2 ? 1 : -1;
      B.orb(r, i % 2 ? c0 : mix(c0, c1, 0.5), { bone: bn, pos: [q[0] - bw.x + sx * r * 0.36, q[1] - bw.y, q[2] - bw.z], scale: [1.05, 1.4, 0.95], rot: [0, 0, sx * 0.6] }, 9, 7);
    }
    const e = P(total * 0.93), last = 'hair' + 'ABC'[n - 1], bw = ctx.rig.world[ctx.rig.index[last]], tie = s.tie || '#d6304a';
    for (const [dx, a, l] of [[0.012, 0.16, 0.12], [-0.012, -0.14, 0.1]]) B.sweep([[0, 0.008], [0.4, 0.016], [0.9, 0.022], [1, 0.02]].map(([t, w]) => ({ p: [e[0] - bw.x + dx * t + a * l * t, e[1] - bw.y - l * t, e[2] - bw.z - 0.004], rx: w, rz: 0.004, col: tie })), { seg: 6, bone: last, ref: [0, 0, -1], capEnd: 'flat', capStart: 'round' });
    B.orb(0.014, shade(tie, -0.05), { bone: last, pos: [e[0] - bw.x, e[1] - bw.y, e[2] - bw.z], scale: [1.5, 0.9, 1] }, 9, 6);
  }
}

// ------------------------------------------------------------------ 모자·쓰개
export function addMask(B, s, d, hc) {
  // 복면: 콧등 아래를 덮는 천. 코와 턱의 굴곡을 따라가고 위쪽 가장자리가 살짝 겹친다
  const R = d.headR, nA = 34, nE = 9, pos = [], col = [], idx = [], c0 = new THREE.Color(s.mask), c1 = new THREE.Color(shade(s.mask, 0.07)), c = new THREE.Color();
  const top = (az) => lerp(-19, -12, smooth(Math.abs(az) / 1.2)) * D2R;
  for (let j = 0; j <= nE; j++) for (let i = 0; i < nA; i++) {
    const az = -PI + (i / nA) * PI * 2, el = lerp(top(az), -84 * D2R, Math.pow(j / nE, 0.9)), ce = Math.cos(el), z = Math.cos(az) * ce;
    headShape(Math.sin(az) * ce, Math.sin(el), z, _h);
    if (z > 0) _h[2] += Math.max(0, relief(_h[0], _h[1], { nose: 1.15, brow: 1 })) * smooth(z * 2.4) + 0.03;
    const k = j ? 1.045 : 1.02;
    pos.push(_h[0] * R * k, _h[1] * R * 1.03, _h[2] * R * k); c.copy(c1).lerp(c0, Math.min(1, j / 3)); col.push(c.r, c.g, c.b);
    if (j < nE) { const i1 = (i + 1) % nA, a = j * nA + i, b = a + nA, e = (j + 1) * nA + i1, f = j * nA + i1; idx.push(a, b, e, a, e, f); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  g.computeVertexNormals();
  const nr = g.attributes.normal;
  for (let i = 0; i < nr.count; i++) { const w = smooth((g.attributes.position.getZ(i) / R - 0.1) / 0.6) * 0.62, x = nr.getX(i) * (1 - w), y = nr.getY(i) * (1 - w) + 0.18 * w, z = nr.getZ(i) * (1 - w) + 0.95 * w, l = Math.hypot(x, y, z) || 1; nr.setXYZ(i, x / l, y / l, z / l); }
  B.add(g, null, { bone: 'head', pos: hc });
}

export function addHat(B, s, d, hc, ctx) {
  const R = d.headR, hat = s.hat, bone = 'head';
  if (!hat) return;
  const cx = hc[0], cy = hc[1], cz = hc[2] - 0.01;
  const q = R / 0.128;            // 머리 크기에 맞춘 배율
  const at = (y, wide = 1) => ({ bone, pos: [cx, cy + y, cz], scale: [q * wide, q, q * wide] });
  // 끈: 귀 옆에서 볼을 따라 턱 밑으로
  const strap = (y0, x0, c, drop) => {
    for (const sx of [1, -1]) {
      const pts = [[sx * x0, y0, 0.12], [sx * 1.0, -0.12, 0.2], [sx * 0.8, -0.66, 0.42], [sx * 0.42, -1.04, 0.66], [0, -1.2, 0.74], ...(drop ? [[0, -1.2 - drop, 0.8]] : [])];
      B.sweep(Array.from({ length: 13 }, (_, i) => { const p = through(pts, i / 12); return { p: [cx + p[0] * R, cy + p[1] * R, cz + p[2] * R], r: 0.0021, col: c }; }), { seg: 5, bone, ref: [0, 0, 1] });
    }
  };
  if (hat === 'gat' || hat === 'paeraengi') {
    const straw = hat === 'paeraengi';
    const c = s.hatColor || (straw ? '#d9c486' : '#1d1c24'), c2 = shade(c, straw ? -0.08 : 0.1, 0.5);
    const br = straw ? 0.215 : 0.265, y0 = R * (straw ? 0.62 : 0.7), cr = straw ? 0.1 : 0.094, ch = straw ? 0.085 : 0.125;
    // 양태(챙): 살짝 아래로 휜 얇은 원반
    B.lathe([[0.07, 0.014], [br * 0.6, 0.006], [br * 0.86, -0.006], [br, -0.017], [br + 0.003, -0.02], [br, -0.023], [br * 0.6, -0.002], [0.07, 0.004]], 40, c2, at(y0));
    // 대우(모자 몸통)
    B.lathe([[cr + 0.004, 0], [cr, 0.012], [cr * (straw ? 0.88 : 0.86), ch], [cr * 0.82, ch + 0.005], [cr * 0.6, ch + (straw ? 0.02 : 0.009)], [0, ch + (straw ? 0.024 : 0.011)]], 28, c, at(y0 + 0.006));
    B.lathe([[cr + 0.006, 0], [cr + 0.006, 0.016], [cr + 0.002, 0.018]], 28, s.hatAccent || (straw ? '#8a6a3a' : '#3a3846'), at(y0 + 0.006));
    if (straw) {
      for (const sx of [1, -1]) B.orb(0.03, '#f8f5ec', { bone, pos: [cx + sx * 0.1 * q, cy + y0 + 0.06 * q, cz] }, 8, 6);
      strap(0.6, 0.86, '#8a6a3a', 0);
    } else {
      // 갓끈: 턱 아래로 늘어진 구슬 줄
      strap(0.68, 0.8, '#26242c', 0.5);
      for (const [dy, c3, r] of [[-1.3, '#e8c35a', 0.0065], [-1.4, '#58b8f0', 0.0075], [-1.51, '#e8c35a', 0.0065], [-1.61, '#58b8f0', 0.0075], [-1.72, '#e8c35a', 0.006]]) B.orb(r, c3, { bone, pos: [cx, cy + R * dy, cz + R * 0.8] }, 7, 6);
    }
  } else if (hat === 'jeonrip') {
    const c = s.hatColor || '#2a2228', y0 = R * 0.56;
    B.lathe([[0.1, 0.012], [0.17, 0.004], [0.205, -0.004], [0.21, -0.009], [0.204, -0.013], [0.1, -0.002]], 36, shade(c, 0.07, 0.5), at(y0, 1.06));
    B.lathe([[0.112, 0], [0.111, 0.03], [0.1, 0.066], [0.076, 0.094], [0.04, 0.11], [0, 0.114]], 28, c, at(y0 + 0.004, 1.06));
    B.lathe([[0.1145, 0], [0.1145, 0.02], [0.111, 0.022]], 28, s.hatAccent || '#c0392b', at(y0 + 0.004, 1.06));
    B.orb(0.017, s.hatAccent || '#c0392b', at(y0 + 0.126 * q), 10, 8);
    strap(0.54, 0.95, '#d6455a', 0);
    B.orb(0.008, '#e8c35a', { bone, pos: [cx, cy - R * 1.22, cz + R * 0.76] }, 7, 6);
  } else if (hat === 'headband') {
    const c = s.hatColor || '#c0392b', prof = [[1.15, -0.105], [1.185, -0.09], [1.185, 0.08], [1.15, 0.095]];
    B.lathe(prof.map(([r, y]) => [r * R, y * R]), 32, c, { bone, rot: [0.2, 0, 0], pos: [cx, cy + R * 0.42, cz], scale: [0.96, 1, 1.015] });
    B.orb(0.02, shade(c, -0.06), { bone, pos: [cx, cy + R * 0.2, cz - R * 1.12], scale: [1.25, 0.9, 0.7] }, 9, 7);
  } else if (hat === 'straw') {
    const c = s.hatColor || '#d8bd72';
    B.lathe([[0, 0.15], [0.07, 0.11], [0.2, 0.035], [0.31, -0.02], [0.315, -0.028], [0.3, -0.03], [0.19, 0.02], [0.06, 0.09]].reverse(), 34, c, { ...at(R * 0.52), color2: shade(c, 0.08) });
  } else if (hat === 'helmet') {
    const c = s.hatColor || '#5b606c', gold = s.hatAccent || '#d0a842';
    B.lathe([[R * 1.13, -0.01], [R * 1.14, 0.03], [R * 1.02, 0.09], [R * 0.6, 0.14], [0.02, 0.155], [0, 0.156]], 28, c, at(R * 0.05));
    B.lathe([[R * 1.2, -0.016], [R * 1.22, 0.0], [R * 1.16, 0.012], [R * 1.13, 0.0]].reverse(), 28, gold, at(R * 0.08));
    B.lathe([[0.012, 0], [0.016, 0.03], [0.006, 0.07], [0, 0.074]], 10, gold, at(R * 0.05 + 0.154 * q));
    // 목가리개(드림)
    const flap = (pts, col, a0 = 98, a1 = 262) => B.add(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r * R, y * R)), 22, a0 * D2R, (a1 - a0) * D2R), col, at(0));
    flap([[1.2, -0.98], [1.24, -0.96], [1.27, -0.5], [1.19, 0.14], [1.16, 0.14], [1.23, -0.5], [1.2, -0.98]], shade(c, -0.05, 0.5));
    for (const y of [-0.92, -0.5]) flap([[1.24, y - 0.05], [1.285, y - 0.04], [1.285, y + 0.04], [1.24, y + 0.05]], gold, 97, 263);
    for (let i = 0; i < 7; i++) { const a = (110 + i * 23.3) * D2R; B.orb(0.0075, gold, { bone, pos: [cx + Math.sin(a) * R * 1.265 * q, cy - R * 0.17, cz + Math.cos(a) * R * 1.265 * q] }, 6, 5); }
  } else if (hat === 'hood') {
    const c = s.hatColor || '#2c2838';
    const cut = (az) => { const a = Math.abs(az); return a < 1.25 ? lerp(0.36, -0.55, smooth((a - 0.5) / 0.75)) : -0.86; };
    hairCap(B, R, hc, c, shade(c, -0.05, 0.6), cut, 1.2, [0, 0.008, -0.012]);
    // 두건 끝자락
    lock(B, hc, headPt(R, PI, 0.5, 1.12), headPt(R, PI, 0.1, 1.3), headPt(R, PI, -0.45, 1.34), 0.05, 0.02, c, shade(c, -0.05, 0.6), { prof: [0.8, 1, 0.9, 0.6, 0.2] });
  }
  void ctx;
}

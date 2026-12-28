// 닮게 빚는 얼굴의 살결 그림. 머리를 펼친 자리(uv)에 바로 그리므로 얼굴을 어떻게 빚어도 눈썹·입술·화장이 제자리를 따라간다.
//   그림판은 정사각형 하나: 위쪽 8할이 얼굴과 머리, 아래 띠에 눈알 둘·속눈썹·입안·이·목이 들어간다.
import * as THREE from 'three';
import { headData, useRings } from './realhead.js';
import { drawDecals } from './decal.js';
import { drawInk } from './face.js';

const PI = Math.PI, clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const FACE_H = 0.8;
export const CELL = { eyeL: [0, 0.8, 0.2], eyeR: [0.2, 0.8, 0.2], lash: [0.42, 0.9, 0.36, 0.1], mouth: [0.82, 0.92, 0.06, 0.06], tooth: [0.92, 0.92, 0.06, 0.06], lid: [0.8, 0.95], neck: [0.42, 0.805, 0.57, 0.085] };

let L = null;
useRings(() => layout().ring);
// 펼친 자리와 눈·입 둘레의 고리들을 한 번만 셈한다. px[i*2..]: 그림판에서의 자리(0~1, 아래가 +)
export function layout() {
  if (L) return L;
  const D = headData(), n = D.n, px = new Float32Array(n * 2), q = D.idx, U = (i) => D.uv[i * 2] / 65535, V = (i) => D.uv[i * 2 + 1] / 65535, H = D.quads[0] * 4, P = D.ref.f, inHead = new Uint8Array(n);
  for (let i = 0; i < H; i++) inHead[q[i]] = 1;
  for (let i = 0; i < n; i++) {
    let x, y;
    if (inHead[i]) { x = U(i); y = V(i) * FACE_H; }
    else { const c = D.kind[i] === 0 ? CELL.neck : D.kind[i] === 1 ? CELL.mouth : CELL.tooth; if (D.kind[i] === 0) { x = c[0] + clamp((U(i) - 0.25) / 0.26) * c[2]; y = c[1] + clamp((V(i) - 0.875) / 0.1) * c[3]; } else { x = c[0] + c[2] / 2; y = c[1] + c[3] / 2; } }
    px[i * 2] = x; px[i * 2 + 1] = y;
  }
  // 고리마다 바깥으로 뻗는 줄: ray[i][k] = 가장자리 i 번째 점에서 k 줄 나간 정점
  const nb = Array.from({ length: n }, () => new Set()); for (let i = 0; i < H; i += 4) for (let k = 0; k < 4; k++) { const a = q[i + k], b = q[i + ((k + 1) % 4)]; nb[a].add(b); nb[b].add(a); }
  const rays = {}, ring = {};
  for (const name in D.loops) {
    const lp = D.loops[name], dist = new Int8Array(n).fill(-1); let fr = lp; lp.forEach((v) => { dist[v] = 0; });
    for (let d = 1; d < 13; d++) { const nx = []; for (let i = 0; i < H; i += 4) { const f = [q[i], q[i + 1], q[i + 2], q[i + 3]]; if (f.some((v) => dist[v] === d - 1)) for (const v of f) if (dist[v] < 0 && !nx.includes(v)) nx.push(v); } for (const v of nx) dist[v] = d; fr = nx; }
    rays[name] = lp.map((v0) => { const r = [v0]; for (let k = 1; k < 13; k++) { const v = r.at(-1), p = r.at(-2); let best = -1, bs = -9; for (const w of nb[v]) if (dist[w] === k) { const s = p === undefined ? 0 : ((px[w * 2] - px[v * 2]) * (px[v * 2] - px[p * 2]) + (px[w * 2 + 1] - px[v * 2 + 1]) * (px[v * 2 + 1] - px[p * 2 + 1])) / (Math.hypot(px[w * 2] - px[v * 2], px[w * 2 + 1] - px[v * 2 + 1]) * Math.hypot(px[v * 2] - px[p * 2], px[v * 2 + 1] - px[p * 2 + 1]) || 1); if (s > bs) { bs = s; best = w; } } r.push(best < 0 ? v : best); } return r; });
    ring[name] = dist;
  }
  // 얼굴 앞면의 (x, y) → 그림판. 촘촘한 그물에 미리 적어 둔다
  const G = 160, X0 = -0.92, X1 = 0.92, Y0 = -1.05, Y1 = 1.25, gx = new Float32Array(G * G).fill(NaN), gy = new Float32Array(G * G).fill(NaN), gz = new Float32Array(G * G).fill(-9);
  for (let i = 0; i < H; i += 4) for (const t of [[0, 1, 2], [0, 2, 3]]) {
    const [a, b, c] = t.map((k) => q[i + k]), [ax, ay, az, bx, by, bz, cx, cy, cz] = [a, b, c].flatMap((v) => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]), den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if ((bx - ax) * (cy - ay) - (by - ay) * (cx - ax) <= 1e-9) continue;
    const u = (x) => ((x - X0) / (X1 - X0)) * (G - 1), w = (y) => ((y - Y0) / (Y1 - Y0)) * (G - 1);
    for (let j = Math.max(0, Math.ceil(w(Math.min(ay, by, cy)))); j <= Math.min(G - 1, w(Math.max(ay, by, cy))); j++) for (let k = Math.max(0, Math.ceil(u(Math.min(ax, bx, cx)))); k <= Math.min(G - 1, u(Math.max(ax, bx, cx))); k++) {
      const x = X0 + (k / (G - 1)) * (X1 - X0), y = Y0 + (j / (G - 1)) * (Y1 - Y0), l1 = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / den, l2 = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / den, l3 = 1 - l1 - l2; if (l1 < -1e-4 || l2 < -1e-4 || l3 < -1e-4) continue;
      const z = l1 * az + l2 * bz + l3 * cz, o = j * G + k; if (z > gz[o]) { gz[o] = z; gx[o] = l1 * px[a * 2] + l2 * px[b * 2] + l3 * px[c * 2]; gy[o] = l1 * px[a * 2 + 1] + l2 * px[b * 2 + 1] + l3 * px[c * 2 + 1]; }
    }
  }
  const at = (x, y) => { const u = clamp((x - X0) / (X1 - X0)) * (G - 1.001), w = clamp((y - Y0) / (Y1 - Y0)) * (G - 1.001), i = u | 0, j = w | 0, fu = u - i, fw = w - j, o = j * G + i; let sx = 0, sy = 0, s = 0; for (const [k, r] of [[o, (1 - fu) * (1 - fw)], [o + 1, fu * (1 - fw)], [o + G, (1 - fu) * fw], [o + G + 1, fu * fw]]) if (gx[k] === gx[k]) { sx += gx[k] * r; sy += gy[k] * r; s += r; } return s > 0 ? [sx / s, sy / s] : [0.5 + x * 0.3, FACE_H * (0.55 - y * 0.35)]; };
  // 앞면 한 점 둘레의 기울기: 동그라미나 무늬를 얼굴 굴곡에 맞게 찍는다
  const frame = (x, y, e = 0.03) => { const a = at(x + e, y), b = at(x - e, y), c = at(x, y + e), d = at(x, y - e), o = at(x, y); let r = [(a[0] - b[0]) / 2 / e, (a[1] - b[1]) / 2 / e, (c[0] - d[0]) / 2 / e, (c[1] - d[1]) / 2 / e]; const l = Math.hypot(r[0], r[1]), m = Math.hypot(r[2], r[3]), co = (r[0] * r[2] + r[1] * r[3]) / (l * m || 1); if (Math.abs(x) > 0.52 || l < 0.1 || m < 0.1 || l > 0.7 || m > 0.7 || Math.abs(co) > 0.6) { const s = clamp(Math.sqrt(Math.abs(r[0] * r[3] - r[1] * r[2])), 0.2, 0.34); r = [s, 0, 0, -s]; } return [...r, o[0], o[1]]; };       // 옆으로 꺾인 자리는 기울기를 믿지 않고 고르게 찍는다
  const earAt = ['L', 'R'].map((s) => { let x = 0, y = 0, c = 0; for (let i = 0; i < n; i++) if (inHead[i] && Math.abs(P[i * 3]) > 0.79 && P[i * 3 + 1] > -0.35 && P[i * 3 + 1] < 0.35 && P[i * 3 + 2] < 0.1 && P[i * 3 + 2] > -0.6 && (P[i * 3] > 0) === (s === 'L')) { x += px[i * 2]; y += px[i * 2 + 1]; c++; } return [x / c, y / c]; });
  return (L = { px, rays, ring, at, frame, inHead, earAt });
}

// 수염이 나는 자리(턱선·턱 밑·구레나룻)를 얼굴 겉면에서 고르게 뽑는다. u, v 그림판 자리, du dv 아래로 자라는 방향, d 짙기
let _jaw = null;
function jawPoints(T, D, n) {
  if (!_jaw) {
    const P = D.ref.f, q = D.idx, px = T.px, R = rnd(4231), tri = [], sum = []; let s = 0;
    const thick = (x, y, z) => { const ax = Math.abs(x), front = z > 0.56 || ax < 0.3, top = front ? (ax < 0.1 ? -0.6 : ax < 0.24 ? -0.64 + (ax - 0.1) * 0.7 : lerp(-0.54, -0.44, ss(0.24, 0.5, ax))) : z > 0.08 ? lerp(-0.44, -0.2, (0.56 - z) / 0.48) : lerp(-0.2, 0.3, ss(0.08, 0.0, z)); return ss(0, 0.11, top - y) * ss(-0.2, -0.13, z) * ss(-1.12, -0.96, y); };
    for (let i = 0; i < D.quads[0] * 4; i += 4) for (const t of [[0, 1, 2], [0, 2, 3]]) {
      const v = t.map((k) => q[i + k]), [a, b, c] = v.map((k) => [P[k * 3], P[k * 3 + 1], P[k * 3 + 2]]); if (!T.inHead[v[0]] || a[1] > 0.3 || a[2] < -0.3) continue;
      const e = b.map((w, m) => w - a[m]), f = c.map((w, m) => w - a[m]), area = Math.hypot(e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]) / 2; if (area < 1e-7) continue;
      tri.push([v, a, e, f]); sum.push(s += area);
    }
    _jaw = [];
    for (let g = 0; g < 60000 && _jaw.length < 5200; g++) {
      const r = R() * s; let lo = 0, hi = sum.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (sum[m] < r) lo = m + 1; else hi = m; }
      const [v, a, e, f] = tri[lo]; let k = R(), l = R(); if (k + l > 1) { k = 1 - k; l = 1 - l; } const x = a[0] + e[0] * k + f[0] * l, y = a[1] + e[1] * k + f[1] * l, z = a[2] + e[2] * k + f[2] * l, d = thick(x, y, z); if (R() > d * 1.2) continue;
      // 아래로, 옆에서는 살짝 앞으로 자란다
      const g3 = [-Math.sign(x) * 0.12, -1, z < 0.5 ? 0.3 : 0.1], ee = e[0] * e[0] + e[1] * e[1] + e[2] * e[2], ff = f[0] * f[0] + f[1] * f[1] + f[2] * f[2], ef = e[0] * f[0] + e[1] * f[1] + e[2] * f[2], ge = g3[0] * e[0] + g3[1] * e[1] + g3[2] * e[2], gf = g3[0] * f[0] + g3[1] * f[1] + g3[2] * f[2], den = ee * ff - ef * ef, A = (ge * ff - gf * ef) / den, B = (gf * ee - ge * ef) / den, U = (o) => px[v[o] * 2], V = (o) => px[v[o] * 2 + 1];
      _jaw.push({ u: U(0) + (U(1) - U(0)) * k + (U(2) - U(0)) * l, v: V(0) + (V(1) - V(0)) * k + (V(2) - V(0)) * l, du: (U(1) - U(0)) * A + (U(2) - U(0)) * B, dv: (V(1) - V(0)) * A + (V(2) - V(0)) * B, d });
    }
  }
  return _jaw.slice(0, n);
}

// ---- 색
const C = (h) => new THREE.Color(h), hx = (c) => '#' + c.getHexString(), srgb = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
export const mixC = (a, b, t) => { const p = srgb(a), q = srgb(b); return '#' + p.map((v, i) => Math.round(clamp(lerp(v, q[i], t), 0, 255)).toString(16).padStart(2, '0')).join(''); };
const rgba = (h, a) => { const [r, g, b] = srgb(h); return `rgba(${r},${g},${b},${a})`; };
const toneC = (h, dl, ks = 1) => { const c = C(h), o = {}; c.getHSL(o); return hx(c.setHSL(o.h, clamp(o.s * ks), clamp(o.l + dl))); };
const rnd = (seed) => { let a = seed >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// 살결의 잔무늬(땀구멍과 얼룩): 한 번 만들어 두고 겹친다
let _pore = null;
function pores() {
  if (_pore) return _pore;
  const n = 512, cv = document.createElement('canvas'); cv.width = cv.height = n; const g = cv.getContext('2d'), im = g.createImageData(n, n), d = im.data, r = rnd(77), big = new Float32Array(n * n), layer = (s, a) => { const m = n / s, v = Float32Array.from({ length: m * m }, () => r() - 0.5); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / s, w = y / s, i = u | 0, j = w | 0, fu = u - i, fw = w - j, su = fu * fu * (3 - 2 * fu), sw = fw * fw * (3 - 2 * fw), p = (k, l) => v[((l % m) * m) + (k % m)]; big[y * n + x] += a * lerp(lerp(p(i, j), p(i + 1, j), su), lerp(p(i, j + 1), p(i + 1, j + 1), su), sw); } };
  layer(64, 0.5); layer(16, 0.45); layer(4, 0.55); layer(2, 0.6);
  for (let i = 0; i < n * n; i++) { const v = big[i], k = 128 + v * 74; d[i * 4] = k + 4; d[i * 4 + 1] = k; d[i * 4 + 2] = k - 2; d[i * 4 + 3] = 255; }
  g.putImageData(im, 0, 0); return (_pore = cv);
}

// 매끈한 닫힌 선
function smoothPath(g, pts, close = true) {
  const n = pts.length; g.beginPath(); const p = (i) => pts[close ? (i + n) % n : clamp(i, 0, n - 1)]; g.moveTo(...p(0));
  for (let i = 0; i < (close ? n : n - 1); i++) { const a = p(i - 1), b = p(i), c = p(i + 1), d = p(i + 2); g.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]); }
  if (close) g.closePath();
}
// 굵기가 달라지는 선
function ribbon(g, pts, w) {
  const l = [], r = [], n = pts.length; for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], q = Math.hypot(dx, dy) || 1, k = w(i / (n - 1)) / 2; l.push([pts[i][0] - (dy / q) * k, pts[i][1] + (dx / q) * k]); r.push([pts[i][0] + (dy / q) * k, pts[i][1] - (dx / q) * k]); }
  g.beginPath(); g.moveTo(...l[0]); for (const p of l) g.lineTo(...p); for (const p of r.reverse()) g.lineTo(...p); g.closePath(); g.fill();
}
export const spline = (pts, m) => { const out = [], n = pts.length - 1, p = (i) => pts[clamp(i, 0, n)]; for (let k = 0; k <= m; k++) { const u = (k / m) * n, i = Math.min(n - 1, u | 0), t = u - i, [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)], f = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); out.push([f(0), f(1)]); } return out; };

// o: { skin, brow, lip, eyeL, eyeR, fem, age, stub 수염 자국, brows:{…}, liner, shadow, blush, decals … }
export const LOOK0 = { skin: '#f0c8ae', brow: '#2a2020', lip: null, lipA: 0.55, lipIn: 0, eyeL: '#4a2e1f', eyeR: null, fem: 1, stub: 0, flush: 0.5, freck: 0, lineU: 0.7, lineL: 0.15, shade: null, shadeA: 0, shadeH: 0.5, blush: null, blushA: 0, crease: 0.4, bag: 0.08, irisR: 0.46, pupil: 0.42, bT: 0.5, bL: 0.5, bA: 0, bC: 0.5, bY: 0, bG: 0, bD: 0.75, lash: 0.6, lashLow: 0, rough: 0.5, age: 0, shadeS: 2, blushS: 3, lipS: 0, wing: 0, irisM: 0, gazeY: 0, white: 0 };
export function paintReal(g, S, o) {
  const T = layout(), D = headData(), P = (v) => [T.px[v * 2] * S, T.px[v * 2 + 1] * S], { at, frame } = T;
  const DR = (L.dr ||= {}), rd = (name, i, d) => {          // 눈 가장자리 i 에서 살을 따라 d(데시미터) 나간 자리
    const R0 = DR[name] ||= T.rays[name].map((r) => { const o = [0]; for (let k = 1; k < 13; k++) { let l = 0; for (const B of [D.base.f, D.base.m]) l += Math.hypot(B[r[k] * 3] - B[r[k - 1] * 3], B[r[k] * 3 + 1] - B[r[k - 1] * 3 + 1], B[r[k] * 3 + 2] - B[r[k - 1] * 3 + 2]) / 2; o.push(o[k - 1] + Math.max(l, 1e-5)); } return o; });
    const o = R0[i % R0.length]; let k = 0; while (k < 11 && o[k + 1] < d) k++; return ringPt(name, i % R0.length, k + clamp((d - o[k]) / (o[k + 1] - o[k]))); };
  const mid = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)], ringPt = (name, i, k) => { const r = T.rays[name][i], a = Math.floor(k); return mid(P(r[a]), P(r[Math.min(12, a + 1)]), k - a); };
  const skin = o.skin, deep = mixC(toneC(skin, -0.2, 1.15), '#8a3a34', 0.35), red = mixC(skin, '#d8564e', 0.55), dark = C(skin).getHSL({}).l < 0.45;
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = skin; g.fillRect(0, 0, S, S); g.lineCap = g.lineJoin = 'round';
  // 얼굴 위 (x, y) 에 번지는 동그라미
  const blob = (x, y, rx, ry, col, a, rot = 0, soft = 0, mode = 'source-over') => { const [xx, xy, yx, yy, ox, oy] = frame(x, y); g.save(); g.globalCompositeOperation = mode; g.setTransform(xx * S, xy * S, yx * S, yy * S, ox * S, oy * S); g.rotate(rot); g.scale(rx, ry); const gr = g.createRadialGradient(0, 0, soft, 0, 0, 1); gr.addColorStop(0, rgba(col, a)); gr.addColorStop(0.35, rgba(col, a * 0.72)); gr.addColorStop(0.7, rgba(col, a * 0.22)); gr.addColorStop(1, rgba(col, 0)); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); };
  const two = (x, ...r) => { blob(x, ...r); r[5] = -(r[5] || 0); blob(-x, ...r); };
  // ---- 바탕의 붉고 누른 기운
  const fl = o.flush, light = mixC(skin, '#fff3e2', 0.45);
  blob(0, 0.55, 0.55, 0.32, light, 0.3); blob(0, 0.05, 0.12, 0.3, light, 0.28); two(0.34, -0.02, 0.24, 0.13, light, 0.28, -0.15); blob(0, -0.76, 0.2, 0.12, light, 0.2);
  two(0.44, -0.2, 0.34, 0.3, red, 0.34 * fl); blob(0, -0.2, 0.2, 0.15, red, 0.42 * fl); blob(0, -0.72, 0.24, 0.16, red, 0.16 * fl); two(0.28, 0.33, 0.24, 0.13, red, 0.2 * fl); two(0.12, 0.2, 0.09, 0.14, red, 0.2 * fl);
  two(0.28, 0.09, 0.2, 0.075, mixC(deep, '#7a5a86', 0.4), 0.16); two(0.62, -0.35, 0.22, 0.5, deep, 0.13); two(0.66, 0.3, 0.2, 0.4, deep, 0.1); two(0.13, -0.24, 0.07, 0.08, deep, 0.14);
  { const sh = mixC(deep, skin, 0.25), k = 0.85; two(0.1, 0.12, 0.045, 0.2, sh, 0.17 * k); two(0.5, -0.42, 0.2, 0.26, sh, 0.2 * k, -0.5); two(0.42, -0.72, 0.26, 0.1, sh, 0.18 * k, 0.55); blob(0, -0.59, 0.13, 0.035, sh, 0.26 * k); two(0.3, 0.3, 0.17, 0.05, sh, 0.16 * k); blob(0, -0.2, 0.07, 0.025, sh, 0.3 * k); }
  for (const [ex, ey] of T.earAt) { const gr = g.createRadialGradient(ex * S, ey * S, 0, ex * S, ey * S, S * 0.07); gr.addColorStop(0, rgba(red, 0.42 * (0.4 + fl))); gr.addColorStop(1, rgba(red, 0)); g.fillStyle = gr; g.fillRect((ex - 0.08) * S, (ey - 0.08) * S, 0.16 * S, 0.16 * S); }
  g.save(); g.globalCompositeOperation = 'soft-light'; g.globalAlpha = clamp((dark ? 0.35 : 0.5) * (0.25 + o.rough * 1.5), 0, 1); const pt = g.createPattern(pores(), 'repeat'); pt.setTransform(new DOMMatrix().scale(S / 1024)); g.fillStyle = pt; g.fillRect(0, 0, S, S); g.restore();
  // ---- 주근깨·수염 자국
  const R = rnd(11);
  if (o.freck) for (let i = 0; i < 240; i++) { const x = (R() + R() - 1) * 0.62, y = 0.0 - 0.3 * Math.abs(R() + R() - 1) + (R() - 0.5) * 0.18, [px, py] = at(x, y); g.fillStyle = rgba(mixC(deep, '#8a4a2a', 0.5), o.freck * (0.2 + R() * 0.4)); g.beginPath(); g.arc(px * S, py * S, S * (0.0009 + R() * 0.0014), 0, 7); g.fill(); }
  if (o.stub) { const c = mixC(o.brow, '#56606c', 0.55), pts = jawPoints(T, D, Math.round(3400 * Math.min(1, o.stub))); blob(0, -0.33, 0.27, 0.085, c, 0.24 * o.stub); for (let k = 0; k < pts.length; k += 2) { const p = pts[k]; g.fillStyle = rgba(c, 0.03 * p.d * o.stub); g.beginPath(); g.arc(p.u * S, p.v * S, S * 0.012, 0, 7); g.fill(); }
    const dot = (x, y, a) => { g.fillStyle = rgba(o.brow, a); g.fillRect(x * S, y * S, S * 0.0011, S * 0.0014); }; for (const p of pts) dot(p.u, p.v, (0.2 + R() * 0.22) * p.d); for (let i = 0; i < 420 * o.stub; i++) { const x = (R() * 2 - 1) * 0.27, q = at(x, -0.27 - R() * 0.12 - Math.abs(x) * 0.2); dot(q[0], q[1], 0.16 + R() * 0.2); } }
  // ---- 입술
  const lips = T.rays.lips.map((_, i) => i), lipC1 = o.lip || mixC(mixC(skin, o.fem ? '#cf4d5c' : '#bd5a55', (dark ? 0.32 : 0.56) * (o.fem ? 1 : 0.72)), deep, 0.08), lipC = o.lipS === 3 || o.lipS === 4 ? mixC(lipC1, skin, 0.62) : lipC1, poly = (k) => { smoothPath(g, lips.map((i) => ringPt('lips', i, k))); };
  g.save(); const thin = o.lip ? 1 : 0.55; for (let k = 7.7; k > 0.4; k -= 0.3) { const t = (7.7 - k) / 7.3; g.fillStyle = rgba(mixC(lipC, mixC(lipC, '#8a1a2c', 0.5), clamp(t * 1.15 - 0.45)), lerp(0.035, 0.2 + 0.32 * o.lipA, ss(0, o.lip ? 0.24 : 0.62, t) * (t > 0.5 ? 1 : lerp(thin, 1, t * 2)))); poly(k); g.fill(); }
  if (o.lipS === 3 || o.lipS === 4) for (let k = o.lipS === 3 ? 4.6 : 3; k > 0; k -= 0.35) { g.fillStyle = rgba(mixC(lipC1, '#8a1030', 0.25), 0.3); poly(k); g.fill(); }
  if (o.lipS === 6) { g.strokeStyle = rgba(mixC(lipC, '#5a1420', 0.5), 0.6); g.lineWidth = S * 0.0032; poly(6.6); g.stroke(); }
  poly(6.7); g.clip(); lips.forEach((i) => { const a = ringPt('lips', i, 0.5), b = ringPt('lips', i, 6.6); for (let j = 0; j < 5; j++) { const nx = ringPt('lips', (i + 1) % lips.length, 0.5), ny = ringPt('lips', (i + 1) % lips.length, 6.6), t = j / 5 + R() * 0.12, p = mid(a, nx, t), q = mid(b, ny, t), e = 0.35 + R() * 0.5; g.strokeStyle = R() < 0.55 ? rgba(mixC(lipC, '#5a1020', 0.5), 0.1 + R() * 0.12) : rgba(mixC(lipC, '#ffffff', 0.5), 0.08 + R() * 0.1); g.lineWidth = S * (0.0007 + R() * 0.0009); g.beginPath(); g.moveTo(...p); g.lineTo(...mid(p, q, e)); g.stroke(); } }); g.restore();
  g.fillStyle = rgba('#4a1018', 0.8); poly(0.9); g.fill();
  // ---- 눈 둘레. 고리는 바깥 눈꼬리(0)에서 위 눈꺼풀을 지나 앞머리(14), 아래로 돌아 다시 바깥(28). 거리는 데시미터
  for (const [name, sd] of [['eyeL', 1], ['eyeR', -1]]) {
    const n = T.rays[name].length, half = n / 2, ups = Array.from({ length: half + 1 }, (_, i) => i), los = Array.from({ length: half + 1 }, (_, i) => n - i);          // 둘 다 바깥 → 안쪽
    const edge = (ix, f) => ix.map((i, j) => rd(name, i % n, f(j / half))), area = (ix, f0, f1) => smoothPath(g, [...spline(edge(ix, f0), 34), ...spline(edge(ix, f1), 34).reverse()]), H = (t) => Math.sin(PI * clamp(t)) ;
    // 가장자리에서 바깥으로 옅어지는 물: 얇은 겹을 여러 번
    const wash = (ix, f, col, a, m = 14) => { for (let k = 1; k <= m; k++) { g.fillStyle = rgba(col, a / m * 1.6); area(ix, () => 0, (t) => f(t) * (k / m) ** 0.9 + 0.004); g.fill(); } };
    wash(ups, (t) => 0.10 * H(0.12 + 0.8 * (1 - t)) ** 0.5, mixC(deep, '#7a4038', 0.5), 0.30); wash(ups, (t) => 0.05 * (1 - t) + 0.012, mixC(deep, '#5a2a2a', 0.5), 0.34); wash(los, (t) => 0.04 * (1 - t) ** 0.7 + 0.01, mixC(deep, '#a04a44', 0.4), 0.22);
    if (o.shadeA) {
      // 눈화장: 2 은은하게, 3 넓게, 4 눈꼬리에만, 5 눈 밑까지, 6 짙게 두르기, 7 반짝이
      const c = o.shade || '#a8604e', m = o.shadeS, A = o.shadeA, dk = mixC(c, '#3a1c1c', 0.4), wide = (t) => H(0.12 + 0.8 * (1 - t)) ** 0.6;
      if (m === 4) { wash(ups, (t) => 0.15 * Math.max(0, 1 - t * 1.7), c, 0.8 * A); wash(ups, (t) => 0.08 * (1 - t) ** 2, dk, 0.5 * A); wash(los, (t) => 0.08 * Math.max(0, 1 - t * 2.2), c, 0.6 * A); }
      else { wash(ups, (t) => (m === 3 ? 0.19 : m === 6 ? 0.14 : 0.125) * wide(t), m === 6 ? mixC(c, '#20101a', 0.35) : c, (m === 6 ? 0.85 : 0.68) * A); wash(ups, () => (m === 6 ? 0.085 : 0.05), dk, (m === 6 ? 0.8 : 0.46) * A); wash(los, (t) => (m === 5 ? 0.085 * H(0.95 - 0.8 * t) : m === 6 ? 0.06 * H(0.95 - 0.8 * t) : 0.045 * (1 - t) ** 1.5), m === 6 ? dk : c, (m === 5 ? 0.6 : m === 6 ? 0.7 : 0.36) * A); }
      if (m === 7) for (let i = 0; i < 150; i++) { const t = R(), u = rd(name, Math.round(t * half), 0.03 + R() * 0.12); g.fillStyle = rgba(R() < 0.5 ? '#ffffff' : mixC(c, '#fff2c8', 0.6), 0.35 + R() * 0.6); g.beginPath(); g.arc(u[0] + (R() - 0.5) * S * 0.008, u[1] + (R() - 0.5) * S * 0.008, S * (0.0005 + R() * 0.0011), 0, 7); g.fill(); }
    }
    if (o.bag) { for (let k = 0; k < 6; k++) { g.fillStyle = rgba(mixC(skin, '#fff2ea', 0.6), 0.10 * o.bag); area(los, (t) => 0.022 + 0.002 * k, (t) => 0.024 + (0.05 - 0.005 * k) * H(0.06 + t * 0.9) ** 0.7); g.fill(); } g.fillStyle = rgba(deep, 0.24 * o.bag); area(los, (t) => 0.070 * H(0.06 + t * 0.9) ** 0.5, (t) => 0.070 * H(0.06 + t * 0.9) ** 0.5 + 0.010 * H(t)); g.fill(); }
    // 눈꺼풀 안쪽: 아래는 촉촉한 분홍, 위는 속눈썹 그늘
    g.fillStyle = rgba(mixC(skin, '#e08a80', 0.5), 0.9); area(los, () => 0, () => 0.014); g.fill();
    const lc = o.liner || mixC(o.brow, '#1a1012', 0.6), lt = 0.55 + o.lineU * 0.75, tail = (t) => clamp(t * 7 + 0.35);
    if (o.crease) { const c = mixC(deep, '#4a201c', 0.45), ck = (t) => (0.056 + (o.creaseH ?? 0.3) * 0.05) * (0.62 + 0.5 * H(0.1 + 0.62 * (1 - t))) + 0.010 * (1 - t); for (const [w, a] of [[0.016, 0.16], [0.009, 0.3], [0.0045, 0.62]]) { g.fillStyle = rgba(c, a * o.crease); area(ups, (t) => ck(t) - w / 2 * H(1.03 - t) ** 0.5, (t) => ck(t) + w / 2 * H(1.03 - t) ** 0.5); g.fill(); } }
    // 위 속눈썹 자리: 바깥으로 갈수록 굵어지는 짙은 선
    for (const [w, a] of [[1.5, 0.22], [1.2, 0.45], [1, 0.95]]) { g.fillStyle = rgba(w > 1.1 ? mixC(lc, '#6a3028', 0.4) : lc, a * clamp(0.35 + o.lineU)); area(ups, () => 0, (t) => (0.016 + 0.026 * lt * (1 - t) ** 0.8 * tail(t)) * w); g.fill(); }
    // 눈꼬리에서 살짝 뻗는 선
    { const q0 = rd(name, 0, 0.002), q1 = rd(name, 1, 0.03 * lt), v = spline([rd(name, 2, 0.012), rd(name, 1, 0.012), rd(name, 0, 0.016), rd(name, 0, 0.034 + 0.02 * o.lineU)], 14); g.fillStyle = rgba(lc, 0.9 * clamp(0.35 + o.lineU)); ribbon(g, v, (t) => S * 0.0075 * lt * (1 - t) ** 0.7); }
    // 눈매를 바깥으로 빼기: 1 길게, 2 위로, 3 아래로, 4 두 갈래, 5 아래까지
    if (o.wing) { const v0 = D.loops[name][0], bx = Math.abs(D.ref.f[v0 * 3]), by = D.ref.f[v0 * 3 + 1], w = (dx, dy, k) => { const q = spline([[-0.03, 0.012], [0.02, 0.01 + dy * 0.12], [dx * 0.6, dy * 0.5 + 0.006], [dx, dy]].map(([a, b]) => { const [x, y] = at(sd * (bx + a), by + b); return [x * S, y * S]; }), 16); ribbon(g, q, (t) => S * 0.0085 * k * (1 - t) ** 0.8 + S * 0.0004); }; g.fillStyle = rgba(lc, 0.9); const m = o.wing; if (m === 1) w(0.13, 0.028, 1); if (m === 2) w(0.12, 0.075, 1.15); if (m === 3) w(0.1, -0.03, 1); if (m === 4) { w(0.12, 0.06, 1); w(0.1, -0.02, 0.7); } if (m === 5) { w(0.06, 0.014, 0.9); area(los, () => 0.010, (t) => 0.010 + 0.014 * (0.45 + 0.55 * (1 - t))); g.fill(); } }
    if (o.lashLow) for (let i = 0; i < 13; i++) { const t = 0.05 + (i / 13) * 0.75, j = Math.round((1 - t) * half) + half, a = rd(name, j % n, 0.012), b = rd(name, j % n, 0.012 + 0.045 * o.lashLow * (0.6 + 0.4 * R()) * (1 - t * 0.5)); g.strokeStyle = rgba(lc, 0.6 * clamp(o.lashLow)); g.lineWidth = S * 0.0016; g.beginPath(); g.moveTo(...a); g.lineTo(b[0] + S * 0.003 * sd * (0.6 - t), b[1]); g.stroke(); }
    g.fillStyle = rgba(mixC(lc, '#7a3a30', 0.35), 0.5 * o.lineL + 0.28); area(los, () => 0.0115, (t) => 0.0115 + 0.0095 * (0.12 + 0.88 * clamp(1.25 - t * 1.5)) * (0.7 + o.lineL)); g.fill();
  }
  // ---- 눈썹: 결을 따라 한 올씩
  for (const s of [1, -1]) {
    const x0 = 0.115 + o.bG * 0.05, len = 0.3 + o.bL * 0.13, y0 = 0.375 + o.bY * 0.07, arch = (t) => o.bC * 0.075 * Math.sin(PI * clamp(t * 0.82)) + (o.bA * 0.09 + 0.018) * t - 0.035 * clamp((t - 0.68) / 0.32) ** 1.6, th = (t) => (0.03 + o.bT * 0.052) * (0.62 + 0.55 * Math.sin(PI * clamp(t * 0.9 + 0.12)) - 0.55 * t * t), rr = rnd(s > 0 ? 5 : 9), pt = (t, v) => at(s * (x0 + len * t), y0 + arch(t) + v * th(t));
    const outline = [...Array.from({ length: 12 }, (_, i) => pt(i / 11, 0.46)), ...Array.from({ length: 12 }, (_, i) => pt(1 - i / 11, -0.46))].map(([x, y]) => [x * S, y * S]);
    if (!o.cut) hazy(g, S * 0.0035, rgba(o.brow, clamp(0.46 * o.bD)), () => smoothPath(g, outline));
    const N = 260 + 380 * o.bD; for (let i = 0; i < N; i++) { const t = rr() ** 0.9; if (o.cut && t > 0.6 && t < 0.68 + 0.02 * rr()) continue; const v = rr() * 2 - 1, root = v * 0.5, a = lerp(t < 0.14 ? lerp(1.05, 0.62, t / 0.14) : lerp(0.62, 0.0, clamp((t - 0.14) / 0.6)) - v * 0.5, 0, clamp((t - 0.55) / 0.4)), l = (0.033 + rr() * 0.022) * (t < 0.15 ? 0.75 + t * 1.6 : 1 - 0.4 * t), p = pt(t, root), dt = (Math.cos(a) * l) / len, q = pt(t + dt * 0.55, root + (Math.sin(a) * l * 0.55) / th(t)), e = pt(t + dt, root + (Math.sin(a) * l * 0.8) / th(t)); g.strokeStyle = rgba(rr() < 0.25 ? mixC(o.brow, skin, 0.25) : o.brow, (0.4 + rr() * 0.4) * (0.35 + 0.65 * o.bD) * (t < 0.1 ? 0.45 + t * 5 : 1)); g.lineWidth = S * (0.0007 + rr() * 0.0006); g.beginPath(); g.moveTo(p[0] * S, p[1] * S); g.quadraticCurveTo(q[0] * S, q[1] * S, e[0] * S, e[1] * S); g.stroke(); }
  }
  // 볼: 2 앞볼에 동그랗게, 3 광대 따라 비스듬히, 4 콧등까지, 5 눈 밑에, 6 연지
  if (o.blushA) { const c = o.blush || (dark ? '#c04a44' : '#ee7a74'), a = o.blushA; [() => {}, () => {}, () => two(0.38, -0.12, 0.26, 0.22, c, 0.6 * a), () => two(0.46, -0.08, 0.32, 0.17, c, 0.55 * a, 0.45), () => { two(0.36, 0.0, 0.3, 0.15, c, 0.5 * a); blob(0, 0.03, 0.22, 0.12, c, 0.5 * a); }, () => two(0.32, 0.03, 0.26, 0.11, c, 0.6 * a, 0.1), () => two(0.42, -0.2, 0.11, 0.11, o.blush || '#d8283a', 1.3 * a, 0, 0.55)][o.blushS || 3]?.(); }
  // ---- 나이: 이마 주름, 눈가 잔주름, 눈 밑, 입가
  if (o.age > 0.12) { const a = clamp((o.age - 0.1) * 1.1), ln = (p, w, k) => { const q = spline(p, 18).map(([x, y]) => at(x, y).map((q) => q * S)), th = (m) => (t) => S * w * m * Math.sin(PI * clamp(t * 0.96 + 0.02)); for (const [m, r, e] of [[3.2, 0.007, 0.5], [1.3, 0.0022, 0.62]]) hazy(g, S * r, rgba(deep, a * k * e), () => ribbon(g, q, th(m)), true); hazy(g, S * 0.004, rgba(mixC(skin, '#fff4ec', 0.6), a * k * 0.4), () => ribbon(g, q.map(([x, y]) => [x + S * w * (x > S / 2 ? 1.7 : -1.7), y + S * w * 1.2]), th(1.2)), true); }; for (const [y, l, k] of [[0.62, 0.34, 0.3], [0.72, 0.4, 0.34], [0.82, 0.3, 0.22]]) ln([[-l, y - 0.02], [-l * 0.5, y + 0.012], [0, y - 0.006], [l * 0.5, y + 0.012], [l, y - 0.02]], 0.0042, k); for (const s of [1, -1]) { for (const [dx, dy, k] of [[0.13, 0.06, 0.34], [0.15, 0.0, 0.4], [0.12, -0.06, 0.32]]) ln([[s * 0.49, 0.18 + dy * 0.3], [s * (0.49 + dx * 0.5), 0.18 + dy * 0.75], [s * (0.49 + dx), 0.18 + dy * 1.3]], 0.0034, k); ln([[s * 0.13, -0.05], [s * 0.2, -0.16], [s * 0.25, -0.32], [s * 0.255, -0.43]], 0.0055, 0.4); ln([[s * 0.2, 0.09], [s * 0.3, 0.04], [s * 0.42, 0.07]], 0.0048, 0.34); ln([[s * 0.04, 0.32], [s * 0.05, 0.4], [s * 0.035, 0.46]], 0.0036, 0.3); } }
  // ---- 수염: 1 콧수염, 2 턱수염
  if (o.beard === 1 || o.beard === 2) { const c = o.beardC || mixC(o.brow, '#1a1214', 0.3), hair = (x, y, a, l, al) => { const p = at(x, y), q = at(x + Math.cos(a) * l * 0.55, y + Math.sin(a) * l * 0.55), b = 0.25 * Math.sign(x || 1) * (1 - ss(0.4, 0.6, Math.abs(x))), e = at(x + Math.cos(a + b) * l, y + Math.sin(a + b) * l); g.strokeStyle = rgba(R() < 0.2 ? mixC(c, skin, 0.3) : c, al); g.lineWidth = S * (0.0008 + R() * 0.0008); g.beginPath(); g.moveTo(p[0] * S, p[1] * S); g.quadraticCurveTo(q[0] * S, q[1] * S, e[0] * S, e[1] * S); g.stroke(); };
    two(0.12, -0.345, 0.17, 0.05, c, 0.5, -0.3); for (let i = 0; i < 620; i++) { const s = R() < 0.5 ? 1 : -1, t = R(), x = s * (0.015 + t * 0.25), y = -0.325 - t * t * 0.1 + (R() - 0.5) * 0.06 * (1 - t * 0.6); hair(x, y, s > 0 ? -0.75 - (1 - t) * 0.5 : PI + 0.75 + (1 - t) * 0.5, 0.05 + 0.045 * R(), 0.45 + R() * 0.4); }
    if (o.beard === 2) {
      const pts = jawPoints(T, D, 5200); for (let k = 0; k < pts.length; k += 3) { const p = pts[k]; g.fillStyle = rgba(c, 0.085 * p.d); g.beginPath(); g.arc(p.u * S, p.v * S, S * 0.009, 0, 7); g.fill(); }
      for (const p of pts) { const l = (0.06 + 0.06 * R()) * S, w = (R() - 0.5) * 0.5, dx = p.du - p.dv * w, dy = p.dv + p.du * w; g.strokeStyle = rgba(R() < 0.2 ? mixC(c, skin, 0.3) : c, (0.34 + R() * 0.42) * p.d); g.lineWidth = S * (0.0008 + R() * 0.0008); g.beginPath(); g.moveTo(p.u * S, p.v * S); g.quadraticCurveTo(p.u * S + dx * l * 0.5, p.v * S + dy * l * 0.5, p.u * S + (dx + p.dv * w * 0.4) * l, p.v * S + (dy - p.du * w * 0.4) * l); g.stroke(); }
    } }
  // ---- 문신·흉터·찍은 무늬: 앞에서 본 그림판에 그린 뒤 얼굴 굴곡을 따라 옮겨 붙인다
  if (o.ink || o.mark || o.decals?.length) wrap(g, S, T, D, (q) => { drawInk(q, { ink: o.ink, inkC: o.inkC, deco: o.mark, eyeX: 0.35, eyeY: -0.2, eyeH: 0.2, eyeW: 0.36, skin, line: deep }); if (o.decals) drawDecals(q, o.decals); });
  // ---- 눈알 둘, 속눈썹, 입안, 이
  for (const [c, col] of [[CELL.eyeL, o.eyeL], [CELL.eyeR, o.eyeR || o.eyeL]]) paintEye(g, c[0] * S, c[1] * S, c[2] * S, col, o);
  { const [x, y, w, h] = CELL.lash.map((v) => v * S); g.clearRect(x - S * 0.015, y - S * 0.005, w + S * 0.03, h + S * 0.005); const c = mixC(o.brow, '#120c10', 0.7), top = (t) => (t < 0.06 ? 0.2 + t * 4.4 : lerp(0.46, 0.2, ((t - 0.06) / 0.94) ** 0.8)); g.fillStyle = c;
    // 이어진 짙은 띠(바깥이 굵다)에 끝이 뾰족한 가닥 몇 올을 얹는다. 멀어져도 점선처럼 끊기지 않는다
    g.beginPath(); g.moveTo(x - S * 0.01, y + h + S * 0.004); for (let i = 0; i <= 24; i++) g.lineTo(x + w * (i / 24), y + h * (1 - top(i / 24))); g.lineTo(x + w + S * 0.01, y + h * 0.84); g.lineTo(x + w + S * 0.01, y + h + S * 0.004); g.fill();
    for (const [t, l, q] of [[0.045, 0.98, 0.05], [0.14, 0.94, 0.045], [0.235, 0.86, 0.04], [0.335, 0.76, 0.035], [0.44, 0.66, 0.032], [0.55, 0.56, 0.03], [0.66, 0.47, 0.026], [0.78, 0.38, 0.022]]) { const X = x + t * w, b = w * 0.05 * (1 - t), y0 = y + h * (1 - top(t) * 0.7); g.beginPath(); g.moveTo(X - q * w, y0); g.quadraticCurveTo(X - q * w * 0.5 - b * 0.3, y + h * (1 - lerp(top(t), l, 0.55)), Math.max(x, X - b), y + h * (1 - l)); g.quadraticCurveTo(X + q * w * 0.35, y + h * (1 - lerp(top(t), l, 0.4)), X + q * w, y0); g.fill(); } }
  g.fillStyle = mixC(skin, '#b04a48', 0.6); g.fillRect(0.79 * S, 0.93 * S, 0.02 * S, 0.04 * S); g.fillStyle = '#5a1c22'; g.fillRect((CELL.mouth[0] - 0.005) * S, (CELL.mouth[1] - 0.02) * S, 0.08 * S, 0.1 * S); g.fillStyle = '#e6ddd2'; g.fillRect((CELL.tooth[0] - 0.02) * S, (CELL.tooth[1] - 0.02) * S, 0.1 * S, 0.1 * S);
}
// 옛 그림 얼굴의 자리(R 단위) ↔ 이 얼굴의 자리. 눈과 입이 서로 맞는다
export const OLD = { kx: 0.8, ky: 1.276, y0: 0.455 };
let _pl = null;
function wrap(g, S, T, D, draw) {
  const n = 640, H = 1.16, cv = (_pl ||= document.createElement('canvas')); cv.width = cv.height = n; const q = cv.getContext('2d'); q.lineCap = q.lineJoin = 'round'; q.translate(n / 2, n / 2); q.scale(n / 2 / H, -n / 2 / H); draw(q);
  const m = document.createElement('canvas'), M = 40; m.width = m.height = M; const h = m.getContext('2d'); h.drawImage(cv, 0, 0, M, M); const A = h.getImageData(0, 0, M, M).data, P = D.ref.f, I = D.idx, X = (v) => (P[v * 3] / OLD.kx / H + 1) * n / 2, Y = (v) => (1 - (P[v * 3 + 1] - OLD.y0) / OLD.ky / H) * n / 2;
  for (let i = 0; i < D.quads[0] * 4; i += 4) for (const [a, b, c] of [[I[i], I[i + 1], I[i + 2]], [I[i], I[i + 2], I[i + 3]]]) {
    if (!T.inHead[a] || P[a * 3 + 2] < -0.25) continue; const x0 = X(a), y0 = Y(a), x1 = X(b), y1 = Y(b), x2 = X(c), y2 = Y(c), den = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0); if (den > -1e-3) continue;
    let on = 0; for (let j = Math.max(0, ((Math.min(y0, y1, y2) / n) * M | 0) - 1); j <= Math.min(M - 1, ((Math.max(y0, y1, y2) / n) * M | 0) + 1) && !on; j++) for (let k = Math.max(0, ((Math.min(x0, x1, x2) / n) * M | 0) - 1); k <= Math.min(M - 1, ((Math.max(x0, x1, x2) / n) * M | 0) + 1); k++) if (A[(j * M + k) * 4 + 3]) { on = 1; break; } if (!on) continue;
    const [u0, v0, u1, v1, u2, v2] = [a, b, c].flatMap((v) => [T.px[v * 2] * S, T.px[v * 2 + 1] * S]), mx = (u0 + u1 + u2) / 3, my = (v0 + v1 + v2) / 3, ex = ([u, v]) => { const l = Math.hypot(u - mx, v - my) || 1; return [u + ((u - mx) / l) * 0.7, v + ((v - my) / l) * 0.7]; };
    const a1 = ((u1 - u0) * (y2 - y0) - (u2 - u0) * (y1 - y0)) / den, c1 = ((u2 - u0) * (x1 - x0) - (u1 - u0) * (x2 - x0)) / den, b1 = ((v1 - v0) * (y2 - y0) - (v2 - v0) * (y1 - y0)) / den, d1 = ((v2 - v0) * (x1 - x0) - (v1 - v0) * (x2 - x0)) / den;
    g.save(); g.beginPath(); g.moveTo(...ex([u0, v0])); g.lineTo(...ex([u1, v1])); g.lineTo(...ex([u2, v2])); g.closePath(); g.clip(); g.setTransform(a1, b1, c1, d1, u0 - a1 * x0 - c1 * y0, v0 - b1 * x0 - d1 * y0); g.drawImage(cv, 0, 0); g.restore();
  }
}
// 눈알 하나: 맑은 흰자, 위가 짙고 아래가 밝은 눈동자, 고운 결, 동공
function paintEye(g, x, y, w, col, o) {
  const r = rnd(21), cx = x + w / 2, cy0 = y + w / 2, R = w / 2; let cy = cy0; g.save(); g.beginPath(); g.rect(x, y, w, w); g.clip();
  const sc = g.createRadialGradient(cx, cy, R * 0.3, cx, cy, R); sc.addColorStop(0, '#fbf8f6'); sc.addColorStop(0.6, '#f3ebe8'); sc.addColorStop(0.88, '#e6cfca'); sc.addColorStop(1, '#d6a49c'); g.fillStyle = sc; g.fillRect(x, y, w, w); if (o.white) { g.fillStyle = o.white > 0 ? `rgba(255,255,255,${o.white * 0.5})` : `rgba(150,90,60,${-o.white * 0.3})`; g.fillRect(x, y, w, w); }
  cy = cy0 - o.gazeY * w; const q = R * o.irisR * 1.06, p = q * o.pupil, dk = mixC(col, '#0e070c', 0.8), hi = mixC(toneC(col, 0.22, 1.25), '#ffd9a0', 0.15), circ = (e) => { g.beginPath(); g.arc(cx, cy, e, 0, 7); };
  hazy(g, w * 0.007, rgba(mixC(dk, '#8a5a52', 0.3), 0.8), () => circ(q * 1.01));
  g.save(); circ(q * 0.985); g.clip(); const ir = g.createLinearGradient(0, cy - q, 0, cy + q); ir.addColorStop(0, dk); ir.addColorStop(0.3, mixC(dk, col, 0.55)); ir.addColorStop(0.62, toneC(col, 0.04, 1.1)); ir.addColorStop(1, hi); g.fillStyle = ir; g.fillRect(cx - q, cy - q, q * 2, q * 2);
  for (let i = 0; i < 84; i++) { const a = (i / 84) * PI * 2 + (r() - 0.5) * 0.05, dn = 0.5 + 0.5 * Math.sin(a), r0 = p * (1.02 + r() * 0.15), r1 = q * (0.70 + r() * 0.2); g.strokeStyle = i % 2 ? rgba(hi, 0.10 + 0.34 * dn * r()) : rgba(dk, 0.10 + r() * 0.2); g.lineWidth = q * (0.018 + r() * 0.03); g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); g.stroke(); }
  const lo = g.createRadialGradient(cx, cy + q * 0.62, 0, cx, cy + q * 0.55, q * 0.8); lo.addColorStop(0, rgba(mixC(hi, '#fff0d0', 0.35), 0.75)); lo.addColorStop(0.5, rgba(hi, 0.35)); lo.addColorStop(1, rgba(hi, 0)); g.globalCompositeOperation = 'screen'; g.fillStyle = lo; g.fillRect(cx - q, cy - q, q * 2, q * 2); g.globalCompositeOperation = 'source-over';
  const li = g.createRadialGradient(cx, cy, q * 0.68, cx, cy, q); li.addColorStop(0, rgba(dk, 0)); li.addColorStop(0.6, rgba(dk, 0.35)); li.addColorStop(1, rgba(dk, 0.95)); g.fillStyle = li; g.fillRect(cx - q, cy - q, q * 2, q * 2); g.restore();
  // 눈동자 무늬: 2 세로로 긴, 3 고리, 4 꽃, 5 별, 6 해무리, 7 물결, 8 두 빛깔, 9 흰 눈동자
  const m = o.irisM, star = (k, a, b) => { g.beginPath(); for (let i = 0; i < k * 2; i++) { const t = (i / k) * PI - PI / 2, e = i % 2 ? b : a; g.lineTo(cx + Math.cos(t) * e, cy + Math.sin(t) * e); } g.closePath(); g.fill(); };
  if (m === 8) { g.save(); g.beginPath(); g.arc(cx, cy, q * 0.94, 0, 7); g.clip(); g.globalAlpha = 0.6; g.fillStyle = toneC(mixC(col, '#4aa0ff', 0.7), 0.05); g.fillRect(cx - q, cy, q * 2, q); g.restore(); }
  if (m === 6) { g.strokeStyle = rgba(hi, 0.7); g.lineWidth = q * 0.05; for (let i = 0; i < 16; i++) { const t = (i / 16) * PI * 2; g.beginPath(); g.moveTo(cx + Math.cos(t) * p * 1.15, cy + Math.sin(t) * p * 1.15); g.lineTo(cx + Math.cos(t) * q * 0.82, cy + Math.sin(t) * q * 0.82); g.stroke(); } }
  if (m === 7) { g.strokeStyle = rgba(hi, 0.6); g.lineWidth = q * 0.05; for (const e of [0.55, 0.72, 0.88]) { g.beginPath(); for (let i = 0; i <= 60; i++) { const t = (i / 60) * PI * 2, l = q * (e + 0.04 * Math.sin(t * 8)); g.lineTo(cx + Math.cos(t) * l, cy + Math.sin(t) * l); } g.stroke(); } }
  g.fillStyle = m === 9 ? '#f4f0ff' : '#080506'; if (m === 2) { g.beginPath(); g.ellipse(cx, cy, p * 0.42, q * 0.8, 0, 0, 7); } else if (m === 5) star(5, p * 1.5, p * 0.62); else if (m === 4) { for (let i = 0; i < 5; i++) { const t = (i / 5) * PI * 2 - PI / 2; g.beginPath(); g.arc(cx + Math.cos(t) * p * 0.7, cy + Math.sin(t) * p * 0.7, p * 0.55, 0, 7); g.fill(); } g.beginPath(); g.arc(cx, cy, p * 0.6, 0, 7); } else { g.beginPath(); g.arc(cx, cy, p, 0, 7); } if (m !== 5) g.fill();
  if (m === 3) { g.strokeStyle = rgba(hi, 0.9); g.lineWidth = q * 0.09; g.beginPath(); g.arc(cx, cy, q * 0.62, 0, 7); g.stroke(); }
  g.restore();
}
// 가장자리가 번진 면. 그림판의 흐림 거르개는 아이폰 브라우저에 없으므로, 판 밖에 그린 것의 그림자만 받아 쓴다(판을 돌리거나 키우지 않은 채로 부른다)
function hazy(g, r, color, path, own) { const far = g.canvas.width * 2; g.save(); g.shadowColor = color; g.shadowBlur = r * 2; g.shadowOffsetX = far; g.shadowOffsetY = 0; g.translate(-far, 0); g.fillStyle = '#000'; path(); if (!own) g.fill(); g.restore(); }
export function realTexture(S) {
  const cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d', { willReadFrequently: false }), t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.flipY = false;
  return { tex: t, cv, paint(o) { paintReal(g, S, { ...LOOK0, ...o }); t.needsUpdate = true; } };
}

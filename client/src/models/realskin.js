// 닮게 빚는 얼굴의 살결 그림. 머리를 펼친 자리(uv)에 바로 그리므로 얼굴을 어떻게 빚어도 눈썹·입술·화장이 제자리를 따라간다.
//   그림판은 정사각형 하나: 위쪽 8할이 얼굴과 머리, 아래 띠에 눈알 둘·속눈썹·입안·이·목이 들어간다.
import * as THREE from 'three';
import { headData } from './realhead.js';
import { drawDecals } from './decal.js';

const PI = Math.PI, clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;
const FACE_H = 0.8;
export const CELL = { eyeL: [0, 0.8, 0.2], eyeR: [0.2, 0.8, 0.2], lash: [0.42, 0.9, 0.36, 0.1], mouth: [0.82, 0.92, 0.06, 0.06], tooth: [0.92, 0.92, 0.06, 0.06], lid: [0.8, 0.95], neck: [0.42, 0.805, 0.57, 0.085] };

let L = null;
// 펼친 자리와 눈·입 둘레의 고리들을 한 번만 셈한다. px[i*2..]: 그림판에서의 자리(0~1, 아래가 +)
export function layout() {
  if (L) return L;
  const D = headData(), n = D.n, px = new Float32Array(n * 2), q = D.idx, U = (i) => D.uv[i * 2] / 65535, V = (i) => D.uv[i * 2 + 1] / 65535, H = D.quads[0] * 4, P = D.base.f, inHead = new Uint8Array(n);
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
  const frame = (x, y, e = 0.03) => { const a = at(x + e, y), b = at(x - e, y), c = at(x, y + e), d = at(x, y - e), o = at(x, y); return [(a[0] - b[0]) / 2 / e, (a[1] - b[1]) / 2 / e, (c[0] - d[0]) / 2 / e, (c[1] - d[1]) / 2 / e, o[0], o[1]]; };
  const earAt = ['L', 'R'].map((s) => { let x = 0, y = 0, c = 0; for (let i = 0; i < n; i++) if (inHead[i] && Math.abs(P[i * 3]) > 0.79 && P[i * 3 + 1] > -0.35 && P[i * 3 + 1] < 0.35 && P[i * 3 + 2] < 0.1 && P[i * 3 + 2] > -0.6 && (P[i * 3] > 0) === (s === 'L')) { x += px[i * 2]; y += px[i * 2 + 1]; c++; } return [x / c, y / c]; });
  return (L = { px, rays, ring, at, frame, inHead, earAt });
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
export const LOOK0 = { skin: '#f0c8ae', brow: '#2a2020', lip: null, lipA: 0.55, lipIn: 0, eyeL: '#4a2e1f', eyeR: null, fem: 1, stub: 0, flush: 0.5, freck: 0, lineU: 0.7, lineL: 0.15, shade: null, shadeA: 0, shadeH: 0.5, blush: null, blushA: 0, crease: 0.4, bag: 0.3, irisR: 0.5, pupil: 0.4, bT: 0.5, bL: 0.5, bA: 0, bC: 0.5, bY: 0, bG: 0, bD: 0.75, lash: 0.6 };
export function paintReal(g, S, o) {
  const T = layout(), D = headData(), P = (v) => [T.px[v * 2] * S, T.px[v * 2 + 1] * S], { at, frame } = T;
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
  for (const [ex, ey] of T.earAt) { const gr = g.createRadialGradient(ex * S, ey * S, 0, ex * S, ey * S, S * 0.07); gr.addColorStop(0, rgba(red, 0.42 * (0.4 + fl))); gr.addColorStop(1, rgba(red, 0)); g.fillStyle = gr; g.fillRect((ex - 0.08) * S, (ey - 0.08) * S, 0.16 * S, 0.16 * S); }
  g.save(); g.globalCompositeOperation = 'soft-light'; g.globalAlpha = dark ? 0.35 : 0.5; const pt = g.createPattern(pores(), 'repeat'); pt.setTransform(new DOMMatrix().scale(S / 1024)); g.fillStyle = pt; g.fillRect(0, 0, S, S); g.restore();
  // ---- 주근깨·수염 자국
  const R = rnd(11);
  if (o.freck) for (let i = 0; i < 240; i++) { const x = (R() + R() - 1) * 0.62, y = 0.0 - 0.3 * Math.abs(R() + R() - 1) + (R() - 0.5) * 0.18, [px, py] = at(x, y); g.fillStyle = rgba(mixC(deep, '#8a4a2a', 0.5), o.freck * (0.2 + R() * 0.4)); g.beginPath(); g.arc(px * S, py * S, S * (0.0009 + R() * 0.0014), 0, 7); g.fill(); }
  if (o.stub) { const c = mixC(o.brow, '#56606c', 0.55); blob(0, -0.33, 0.27, 0.085, c, 0.24 * o.stub); blob(0, -0.72, 0.4, 0.2, c, 0.26 * o.stub); two(0.45, -0.62, 0.32, 0.22, c, 0.24 * o.stub, 0.7); for (let i = 0; i < 2600 * o.stub; i++) { const x = (R() * 2 - 1) * 0.62, y = -0.28 - R() * 0.62; if (y > -0.42 && Math.abs(x) > 0.27 + 0.1 * R()) continue; if (Math.abs(x) < 0.27 && y < -0.38 && y > -0.6) continue; const [px, py] = at(x, y); g.fillStyle = rgba(o.brow, 0.2 + R() * 0.2); g.fillRect(px * S, py * S, S * 0.0012, S * 0.0018); } }
  // ---- 입술
  const lips = T.rays.lips.map((_, i) => i), lipC = o.lip || mixC(mixC(skin, '#c4505a', dark ? 0.3 : 0.52), deep, 0.12), poly = (k) => { smoothPath(g, lips.map((i) => ringPt('lips', i, k))); };
  g.save(); for (let k = 7.2; k > 0.4; k -= 0.35) { const t = (7.2 - k) / 6.8; g.fillStyle = rgba(mixC(lipC, mixC(lipC, '#7a1426', 0.6), clamp(t * 1.15 - 0.25)), k > 6.6 ? 0.18 * (0.5 + o.lipA) : 0.2 + 0.32 * o.lipA); poly(k); g.fill(); }
  if (o.lipIn) for (let k = 3.6; k > 0; k -= 0.4) { g.fillStyle = rgba(mixC(lipC, '#a01838', 0.5), 0.22 * o.lipIn); poly(k); g.fill(); }
  poly(6.7); g.clip(); lips.forEach((i) => { const a = ringPt('lips', i, 0.5), b = ringPt('lips', i, 6.6); for (let j = 0; j < 5; j++) { const nx = ringPt('lips', (i + 1) % lips.length, 0.5), ny = ringPt('lips', (i + 1) % lips.length, 6.6), t = j / 5 + R() * 0.12, p = mid(a, nx, t), q = mid(b, ny, t), e = 0.35 + R() * 0.5; g.strokeStyle = R() < 0.55 ? rgba(mixC(lipC, '#5a1020', 0.5), 0.1 + R() * 0.12) : rgba(mixC(lipC, '#ffffff', 0.5), 0.08 + R() * 0.1); g.lineWidth = S * (0.0007 + R() * 0.0009); g.beginPath(); g.moveTo(...p); g.lineTo(...mid(p, q, e)); g.stroke(); } }); g.restore();
  g.fillStyle = rgba('#3a0c14', 0.75); poly(0.6); g.fill();
  // ---- 눈 둘레. 고리는 바깥 눈꼬리(0)에서 위 눈꺼풀을 지나 앞머리(14), 아래로 돌아 다시 바깥(28)
  for (const [name, sd] of [['eyeL', 1], ['eyeR', -1]]) {
    const n = T.rays[name].length, half = n / 2, up = (k, a = 0, b = half) => { const r = []; for (let i = a; i <= b; i++) r.push(ringPt(name, i, k)); return r; }, lo = (k, a = half, b = n) => { const r = []; for (let i = a; i <= b; i++) r.push(ringPt(name, i % n, k)); return r; };
    const band = (k0, k1, f, col, a, lower) => { const h = lower ? lo : up; for (let k = k1; k > k0; k -= 0.45) { const p = h(k0), q = h(k); g.fillStyle = rgba(col, a); smoothPath(g, [...p, ...q.map((v, i) => mid(p[i], v, f(i / (q.length - 1)))).reverse()]); g.fill(); } };
    band(2, 6.5, () => 1, mixC(deep, '#6a4038', 0.5), 0.02); band(2, 6, () => 1, deep, 0.014, 1);
    if (o.shadeA) { const c = o.shade || '#a8604e', h = 4 + o.shadeH * 6; band(2, h, (t) => Math.sin(PI * (0.12 + 0.8 * (1 - t))) ** 0.6, c, 0.1 * o.shadeA); band(2, 4.2, () => 1, mixC(c, '#3a1c1c', 0.4), 0.12 * o.shadeA); band(2, 4.5, (t) => t ** 1.5, c, 0.1 * o.shadeA, 1); }
    if (o.bag) { band(4.2, 6.4, (t) => Math.sin(PI * t) ** 0.7, mixC(skin, '#fff2ea', 0.6), 0.075 * o.bag, 1); g.fillStyle = rgba(deep, 0.2 * o.bag); ribbon(g, spline(lo(6.8, half + 2, n - 1), 20), (t) => S * 0.0035 * Math.sin(PI * t)); }
    g.fillStyle = rgba(mixC(skin, '#d0605a', 0.55), 0.75); smoothPath(g, T.rays[name].map((_, i) => ringPt(name, i, 2.1))); g.fill();
    if (o.crease) { const c = mixC(deep, '#4a201c', 0.45), ck = 4.1 + (o.creaseH ?? 0.3) * 2.2; for (const [w, a] of [[0.0052, 0.14], [0.0028, 0.3], [0.0014, 0.42]]) { g.fillStyle = rgba(c, a * o.crease); ribbon(g, spline(up(ck, 0, half - 1), 28), (t) => S * w * Math.sin(PI * clamp(1.02 - t * 0.98)) ** 0.5); } }
    const lc = o.liner || mixC(o.brow, '#1a1012', 0.6); for (const [w, a] of [[0.0085, 0.22], [0.0055, 0.4], [0.0032, 0.75]]) { g.fillStyle = rgba(lc, a * clamp(o.lineU * 1.25)); ribbon(g, spline(up(2.35 + w * 60, 0, half - 1), 28), (t) => S * w * (0.5 + o.lineU * 0.8) * (1 - 0.75 * t)); }
    g.fillStyle = rgba(lc, 0.55 * o.lineL + 0.1); ribbon(g, spline(lo(2.4, half + 3, n), 24), (t) => S * 0.0028 * (0.25 + 0.75 * t));
  }
  // ---- 눈썹: 결을 따라 한 올씩
  for (const s of [1, -1]) {
    const x0 = 0.115 + o.bG * 0.05, len = 0.3 + o.bL * 0.13, y0 = 0.375 + o.bY * 0.07, arch = (t) => o.bC * 0.075 * Math.sin(PI * clamp(t * 0.82)) + (o.bA * 0.09 + 0.018) * t - 0.035 * clamp((t - 0.68) / 0.32) ** 1.6, th = (t) => (0.03 + o.bT * 0.052) * (0.62 + 0.55 * Math.sin(PI * clamp(t * 0.9 + 0.12)) - 0.55 * t * t), rr = rnd(s > 0 ? 5 : 9), pt = (t, v) => at(s * (x0 + len * t), y0 + arch(t) + v * th(t));
    const outline = [...Array.from({ length: 12 }, (_, i) => pt(i / 11, 0.46)), ...Array.from({ length: 12 }, (_, i) => pt(1 - i / 11, -0.46))].map(([x, y]) => [x * S, y * S]);
    g.save(); g.filter = `blur(${(S * 0.0035).toFixed(1)}px)`; g.fillStyle = rgba(o.brow, 0.5 * o.bD); smoothPath(g, outline); g.fill(); g.restore();
    const N = 150 + 260 * o.bD; for (let i = 0; i < N; i++) { const t = rr() ** 0.9, v = rr() * 2 - 1, root = v * 0.5, a = t < 0.12 ? lerp(1.25, 0.7, t / 0.12) : lerp(0.62, 0.02, clamp((t - 0.12) / 0.6)) - v * 0.42, l = (0.05 + rr() * 0.03) * (1 - 0.4 * t), p = pt(t, root), dt = (Math.cos(a) * l) / len, q = pt(t + dt * 0.55, root + (Math.sin(a) * l * 0.55) / th(t)), e = pt(t + dt, root + (Math.sin(a) * l * 0.8) / th(t)); g.strokeStyle = rgba(rr() < 0.25 ? mixC(o.brow, skin, 0.25) : o.brow, (0.4 + rr() * 0.4) * (0.35 + 0.65 * o.bD) * (t < 0.1 ? 0.45 + t * 5 : 1)); g.lineWidth = S * (0.0009 + rr() * 0.0008); g.beginPath(); g.moveTo(p[0] * S, p[1] * S); g.quadraticCurveTo(q[0] * S, q[1] * S, e[0] * S, e[1] * S); g.stroke(); }
  }
  if (o.blushA) two(0.44, -0.12, 0.3, 0.2, o.blush || '#ee7a74', 0.5 * o.blushA, -0.35);
  // ---- 눈알 둘, 속눈썹, 입안, 이
  for (const [c, col] of [[CELL.eyeL, o.eyeL], [CELL.eyeR, o.eyeR || o.eyeL]]) paintEye(g, c[0] * S, c[1] * S, c[2] * S, col, o);
  { const [x, y, w, h] = CELL.lash.map((v) => v * S); g.clearRect(x - S * 0.015, y - S * 0.005, w + S * 0.03, h + S * 0.005); const r = rnd(3), c = mixC(o.brow, '#120c10', 0.7), M = 46; g.strokeStyle = g.fillStyle = c; g.fillRect(x, y + h * 0.93, w, h * 0.07); for (let i = 0; i < M; i++) { const t = (i + 0.5 + (r() - 0.5) * 0.7) / M, l = (0.6 + 0.38 * r()) * lerp(1, 0.55, t ** 1.4) * clamp(0.55 + t * 8), b = (0.5 - t) * w * 0.05 + (r() - 0.5) * w * 0.02; g.beginPath(); g.moveTo(x + t * w - S * 0.0022, y + h); g.quadraticCurveTo(x + t * w + b * 0.3, y + h * (1 - l * 0.5), x + t * w - b, y + h * (1 - l)); g.quadraticCurveTo(x + t * w + b * 0.3 + S * 0.002, y + h * (1 - l * 0.5), x + t * w + S * 0.0022, y + h); g.fill(); } }
  g.fillStyle = mixC(skin, '#b04a48', 0.6); g.fillRect(0.79 * S, 0.93 * S, 0.02 * S, 0.04 * S); g.fillStyle = '#5a1c22'; g.fillRect((CELL.mouth[0] - 0.005) * S, (CELL.mouth[1] - 0.02) * S, 0.08 * S, 0.1 * S); g.fillStyle = '#efe8dc'; g.fillRect((CELL.tooth[0] - 0.02) * S, (CELL.tooth[1] - 0.02) * S, 0.1 * S, 0.1 * S);
}
// 눈알 하나: 흰자, 테두리가 짙은 눈동자, 결, 동공
function paintEye(g, x, y, w, col, o) {
  const r = rnd(21), cx = x + w / 2, cy = y + w / 2, R = w / 2; g.save(); g.beginPath(); g.rect(x, y, w, w); g.clip();
  const sc = g.createRadialGradient(cx, cy, R * 0.3, cx, cy, R); sc.addColorStop(0, '#f6f3f0'); sc.addColorStop(0.55, '#eee6e2'); sc.addColorStop(0.85, '#e0c4be'); sc.addColorStop(1, '#c98f88'); g.fillStyle = sc; g.fillRect(x, y, w, w);
  g.lineCap = 'round'; for (let i = 0; i < 26; i++) { const a = (r() < 0.5 ? 0 : PI) + (r() - 0.5) * 1.1, l0 = R * (0.95 - r() * 0.1); g.strokeStyle = `rgba(200,70,70,${0.08 + r() * 0.12})`; g.lineWidth = R * 0.008; g.beginPath(); g.moveTo(cx + Math.cos(a) * l0, cy + Math.sin(a) * l0); g.quadraticCurveTo(cx + Math.cos(a + 0.1) * R * 0.8, cy + Math.sin(a + 0.1) * R * 0.8, cx + Math.cos(a + (r() - 0.5) * 0.2) * R * (0.62 + r() * 0.12), cy + Math.sin(a) * R * (0.62 + r() * 0.12)); g.stroke(); }
  const q = R * o.irisR, p = q * o.pupil, dk = mixC(col, '#0c0608', 0.72), hi = mixC(toneC(col, 0.16, 1.1), '#ffd9a0', 0.12);
  g.save(); g.filter = `blur(${(w * 0.006).toFixed(1)}px)`; g.fillStyle = rgba(dk, 0.85); g.beginPath(); g.arc(cx, cy, q * 1.02, 0, 7); g.fill(); g.restore();
  const ir = g.createRadialGradient(cx, cy, p * 0.8, cx, cy, q); ir.addColorStop(0, mixC(col, '#2a1408', 0.35)); ir.addColorStop(0.35, col); ir.addColorStop(0.72, mixC(col, dk, 0.25)); ir.addColorStop(1, dk); g.fillStyle = ir; g.beginPath(); g.arc(cx, cy, q * 0.98, 0, 7); g.fill();
  for (let i = 0; i < 150; i++) { const a = r() * PI * 2, a2 = a + (r() - 0.5) * 0.09, r0 = p * (1 + r() * 0.2), r1 = q * (0.62 + r() * 0.33); g.strokeStyle = r() < 0.6 ? rgba(hi, 0.1 + r() * 0.3) : rgba(dk, 0.12 + r() * 0.25); g.lineWidth = q * (0.012 + r() * 0.02); g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a2) * r1, cy + Math.sin(a2) * r1); g.stroke(); }
  const lo = g.createRadialGradient(cx, cy + q * 0.55, 0, cx, cy + q * 0.45, q * 0.75); lo.addColorStop(0, rgba(hi, 0.6)); lo.addColorStop(1, rgba(hi, 0)); g.save(); g.beginPath(); g.arc(cx, cy, q * 0.9, 0, 7); g.clip(); g.globalCompositeOperation = 'soft-light'; g.fillStyle = lo; g.fillRect(cx - q, cy - q, q * 2, q * 2); g.restore();
  g.fillStyle = '#080506'; g.beginPath(); g.arc(cx, cy, p, 0, 7); g.fill(); g.restore();
}
export function realTexture(S) {
  const cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d', { willReadFrequently: false }), t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.flipY = false;
  return { tex: t, cv, paint(o) { paintReal(g, S, { ...LOOK0, ...o }); t.needsUpdate = true; } };
}

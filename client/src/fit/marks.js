// 사진의 수염과 점 읽기. 둘 다 앞을 보는 사진에서 살갗의 밝기만 가지고 잰다.
//   수염: 코밑·턱·턱선이 뺨보다 얼마나 어둡고 결이 거친가. 그늘은 어둡기만 하고 결이 곱다.
//   점: 사방이 고르게 밝은 외딴 얼룩. 주름·눈썹·안경테는 어느 한쪽으로 이어지고, 뾰루지는 붉은빛이 줄지 않는다.
import { FINE, POS } from '@shared/face.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lin = Float32Array.from({ length: 256 }, (_, i) => ((i /= 255) <= 0.04045 ? i / 12.92 : ((i + 0.055) / 1.055) ** 2.4)), med = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
// 둘레 k × k 의 평균
function blur(a, w, h, k) {
  k = Math.max(1, Math.round(k)) | 1; const r = k >> 1, W = w + 1, I = new Float64Array(W * (h + 1)), o = new Float32Array(w * h);
  for (let y = 0; y < h; y++) { let s = 0; for (let x = 0; x < w; x++) { s += a[y * w + x]; I[(y + 1) * W + x + 1] = I[y * W + x + 1] + s; } }
  for (let y = 0; y < h; y++) { const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1); for (let x = 0; x < w; x++) { const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1); o[y * w + x] = (I[y1 * W + x1] - I[y0 * W + x1] - I[y1 * W + x0] + I[y0 * W + x0]) / ((x1 - x0) * (y1 - y0)); } }
  return o;
}
// img: { width, height, data } → 밝기(눈에 보이는 대로 편 것)
function light({ width: w, height: h, data: D }) { const L = new Float32Array(w * h); for (let i = 0; i < L.length; i++) L[i] = Math.sqrt(lin[D[i * 4]] * 0.2126 + lin[D[i * 4 + 1]] * 0.7152 + lin[D[i * 4 + 2]] * 0.0722); return L; }
const tall = (P) => Math.hypot(P[10][0] - P[152][0], P[10][1] - P[152][1]) || 1;

// ---- 수염. 재는 자리(왼쪽, 오른쪽 짝): 코밑, 아랫입술 밑, 턱, 턱선
const ZONE = { mus: [[164], [167, 393], [165, 391], [92, 322]], chi: [[200], [199], [201, 421], [208, 428], [171, 396]], jaw: [[211, 431], [210, 430], [169, 394], [135, 364], [214, 434]] }, CHEEK = [[50, 101, 36, 205], [280, 330, 266, 425]];
// img: 얼굴만 잘라 낸 사진, P: 자리 478점, px: 본디 사진에서의 얼굴 높이 → { mus, chi, jaw, sou, low } 0 없음 ~ 1 또렷함 ~ 1.5 새카맣게 덮음
export function readBeard(img, P, px = 640) {
  const w = img.width, h = img.height, L = light(img), dm = tall(P) / 1.72, r = dm * 0.045, m = blur(L, w, h, r * 2), base = blur(L, w, h, Math.max(5, dm * 0.05)), H = new Float32Array(w * h); for (let i = 0; i < H.length; i++) H[i] = (L[i] - base[i]) ** 2; const t = blur(H, w, h, r * 2);
  const at = (p) => { const i = Math.round(clamp(p[1], 0, h - 1)) * w + Math.round(clamp(p[0], 0, w - 1)); return [m[i], Math.sqrt(Math.max(0, t[i])) / Math.max(0.03, m[i])]; };
  const half = [Math.abs(P[234][0] - P[1][0]), Math.abs(P[454][0] - P[1][0])], left = half[0] / (half[0] + half[1] || 1), ref = CHEEK.map((q) => med(q.map((i) => at(P[i])[0]))), calm = med(CHEEK.flat().map((i) => at(P[i])[1])), sharp = clamp(420 / px, 1, 2);
  // 어둡기와 결을 합친 또렷함. 돌아간 쪽은 보지 않고, 두 쪽이 다 보이면 옅은 쪽을 믿는다(한쪽만 어두운 것은 그늘이다)
  const one = (p, s) => { const [v, g] = at(p), dark = 1 - v / Math.max(0.03, s < 0 ? Math.max(...ref) : ref[s]); return 0.65 * clamp(((g - calm) * sharp) / 0.075, 0, 1.6) + 0.35 * clamp((dark - 0.12) / 0.28, 0, 1.5); }, pair = (q) => { if (q.length === 1) return one(P[q[0]], -1); const a = one(P[q[0]], 0), b = one(P[q[1]], 1); return left > 0.66 ? a : left < 0.34 ? b : Math.min(a, b); };
  const o = {}; for (const k in ZONE) o[k] = med(ZONE[k].map(pair)); const u = [(P[152][0] - P[10][0]) / tall(P), (P[152][1] - P[10][1]) / tall(P)], under = (d) => one([P[152][0] + u[0] * dm * d, P[152][1] + u[1] * dm * d], -1);
  o.sou = one([(P[17][0] + P[18][0]) / 2, (P[17][1] + P[18][1]) / 2], -1); o.low = Math.min(under(0.1), under(0.2)); return o;
}
// 재어 둔 것 → 수염의 막대 { beard, bdD, bdL }. 차례는 shared/face.js 의 beard
export function beardOf(B) {
  const no = { beard: 0, bdD: 0, bdL: 0 }; if (!B) return no; const { mus, chi, jaw, sou, low } = B, M = mus > 0.42, C = chi > 0.4, J = jaw > 0.55 && (M || C), fit = (beard, d = 0, l = 0) => ({ beard, bdD: Math.round(clamp(d, -1, 1) * FINE) || 0, bdL: Math.round(clamp(l, -1, 1) * FINE) || 0 });
  if (J && !(M && C && jaw < 0.9 && jaw < 0.7 * Math.max(mus, chi))) { const all = (mus + chi + jaw) / 3; return all < 0.62 ? fit(3, (all - 0.5) * 3) : low > 1.45 && all > 1.5 ? fit(10) : all > 1.35 ? fit(2, 0, (low - 1.2) * 0.8) : fit(4, (all - 0.88) / 0.4); }
  if (M && C) return (mus + chi) / 2 < 0.5 ? fit(3, -0.2) : fit(7, ((mus + chi) / 2 - 1.15) / 0.45, (chi - 1.1) * 0.6); if (C && chi > 0.55) return fit(6, 0, (chi - 0.9) * 0.6); if (M) return mus > 0.75 ? fit(1, 0, (mus - 1) * 0.6) : mus > 0.5 ? fit(13) : no; return sou > 1.2 ? fit(12) : no;
}

// ---- 점
const OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];
const EYES = [[70, 63, 105, 66, 107, 133, 155, 154, 153, 145, 144, 163, 7, 33], [300, 293, 334, 296, 336, 362, 382, 381, 380, 374, 373, 390, 249, 263]], LIPS = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146];
const inside = (Q, x, y) => { let c = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) if (Q[i][1] > y !== Q[j][1] > y && x < ((Q[j][0] - Q[i][0]) * (y - Q[i][1])) / (Q[j][1] - Q[i][1]) + Q[i][0]) c = !c; return c; };
// hair(x, y): 그 자리가 머리카락인 정도, bearded: 수염이 있으면 코 아래는 보지 않는다 → [{ x, y, r(px), deep 살보다 어두운 정도, rgb 짙기 }] 또렷한 차례
export function readMoles(img, P, { hair, bearded = false } = {}) {
  const w = img.width, h = img.height, L = light(img), dm = tall(P) / 1.72, k = dm / 213, grow = (ids, g, q = 1) => { const c = ids.reduce((s, i) => [s[0] + P[i][0] / ids.length, s[1] + P[i][1] / ids.length], [0, 0]); return ids.map((i) => { const v = [P[i][0] - c[0], P[i][1] - c[1]], l = Math.hypot(...v) || 1; return [c[0] + v[0] * q + (v[0] / l) * g * dm, c[1] + v[1] * q + (v[1] / l) * g * dm]; }); };
  const face = grow(OVAL, 0, 0.93), shut = [...EYES.map((q) => grow(q, 0.06)), grow(LIPS, 0.06)], spots = [...[70, 107, 33, 133, 300, 336, 263, 362].map((i) => [i, 0.1]), [105, 0.1], [334, 0.1], [61, 0.13], [291, 0.13], [98, 0.1], [327, 0.1], [64, 0.1], [294, 0.1], [2, 0.07], [238, 0.1], [458, 0.1], [20, 0.09], [250, 0.09]].map(([i, g]) => [P[i][0], P[i][1], (g * dm) ** 2]);
  const u = [(P[152][0] - P[10][0]) / tall(P), (P[152][1] - P[10][1]) / tall(P)], ok = (x, y) => inside(face, x, y) && !shut.some((q) => inside(q, x, y)) && !spots.some((q) => (x - q[0]) ** 2 + (y - q[1]) ** 2 < q[2]) && !(bearded && (x - P[2][0]) * u[0] + (y - P[2][1]) * u[1] > -dm * 0.03) && !(hair && [[0, 0], [dm * 0.05, 0], [-dm * 0.05, 0], [0, dm * 0.05], [0, -dm * 0.05]].some(([a, b]) => hair(x + a, y + b) > 0.3)), tress = (x, y, d) => (hair ? [0, 1, 2, 3, 4, 5, 6, 7].filter((i) => hair(x + Math.cos(i * 0.785) * dm * d, y + Math.sin(i * 0.785) * dm * d) > 0.3).length : 0);
  const nose = [49, 279, 198, 420, 131, 360].map((i) => P[i]), least = (x, y, r0) => (r0 > 5 || nose.some((q) => Math.hypot(x - q[0], y - q[1]) < dm * 0.08) ? 0.22 : 0.175);      // 콧방울 옆은 그늘이 지므로 더 또렷해야 점으로 본다
  const xs = face.map((q) => q[0]), ys = face.map((q) => q[1]), x0 = Math.max(24, Math.ceil(Math.min(...xs))), x1 = Math.min(w - 25, Math.floor(Math.max(...xs))), y0 = Math.max(24, Math.ceil(Math.min(...ys))), y1 = Math.min(h - 25, Math.floor(Math.max(...ys))), got = [], ring = (r, n) => Array.from({ length: n }, (_, i) => Math.round(Math.sin((i / n) * Math.PI * 2) * r) * w + Math.round(Math.cos((i / n) * Math.PI * 2) * r)), s = new Float32Array(16), f = new Float32Array(12);
  for (const r0 of [2.2, 3, 4, 5.2]) {
    const r = r0 * k, a = blur(L, w, h, Math.max(3, 1.6 * r)), near = ring(r * 2.3, 16), far = ring(Math.min(23, r * 3.7), 12);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = y * w + x, v = a[i]; if (v > a[i + near[0]] || v > a[i + near[4]] || v > a[i + near[8]] || v > a[i + near[12]]) continue;
      for (let j = 0; j < 16; j++) s[j] = a[i + near[j]]; s.sort(); const mid = (s[7] + s[8]) / 2, c = 1 - v / Math.max(0.02, mid), low = 1 - v / Math.max(0.02, s[0]); if (c < 0.17 || low < (r0 > 3.5 ? 0.66 : c > 0.3 ? 0.52 : 0.62) * c || (s[15] - s[0]) / Math.max(0.02, mid) > 0.85 * c || c < least(x, y, r0) || !ok(x, y) || tress(x, y, 0.12) > 3 || (c > 0.4 && tress(x, y, 0.17) > 0)) continue;      // 머리카락 사이의 그늘은 점이 아니다
     
      let dark = 0; for (let j = 0; j < 12; j++) { f[j] = a[i + far[j]]; if (1 - f[j] / mid > 0.45 * c) dark++; } if (dark > 1) continue; got.push({ x, y, r, deep: c, even: low / c });
    }
  }
  got.sort((a, b) => b.deep - a.deep); const keep = []; for (const g of got) if (keep.every((q) => Math.hypot(g.x - q.x, g.y - q.y) > 2.2 * (g.r + q.r))) keep.push(g);
  // 살빛과 견준 짙기를 빛깔마다. 붉은빛이 그대로면 점이 아니라 뾰루지다
  const D = img.data, tone = (list) => [0, 1, 2].map((q) => list.reduce((t, i) => t + lin[D[i * 4 + q]], 0) / list.length);
  return keep.filter((g) => { const i = g.y * w + g.x, R = Math.max(1, Math.round(g.r * 0.7)), inn = []; for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) inn.push(i + b * w + a); const c = tone(inn), o = tone(ring(g.r * 2.3, 24).map((q) => i + q)); g.rgb = c.map((v, q) => v / Math.max(0.004, o[q])); const drop = g.rgb.map((v) => 1 - v); return drop[0] > 0.17 && drop[0] > 0.55 * drop[1]; });
}
// 사진의 자리 → 만화 얼굴에 무늬를 찍는 자리. 만화 얼굴은 눈이 크고 입이 작으므로, 눈·코·입·얼굴선의 짝을 맞추어 두고 그 사이를 고르게 옮긴다. [사진의 번호(왼쪽, 오른쪽), 만화 얼굴의 자리(오른쪽 반)]
const PAIR = [[[33, 263], 0.58, -0.24], [[133, 362], 0.25, -0.25], [[159, 386], 0.41, -0.1], [[145, 374], 0.41, -0.36], [[105, 334], 0.42, 0.09], [[70, 300], 0.6, 0.1], [[55, 285], 0.15, 0], [[54, 284], 0.72, 0.48], [[67, 297], 0.4, 0.58], [[234, 454], 0.95, -0.3], [[132, 361], 0.84, -0.46], [[172, 397], 0.6, -0.7], [[136, 365], 0.44, -0.82], [[150, 379], 0.33, -0.93], [[176, 400], 0.14, -1.05], [[64, 294], 0.1, -0.57], [[61, 291], 0.146, -0.816], [[37, 267], 0.06, -0.775], [[10], 0, 0.62], [[9], 0, 0.1], [[6], 0, -0.2], [[4], 0, -0.556], [[2], 0, -0.615], [[0], 0, -0.77], [[17], 0, -0.885], [[152], 0, -1.1]];
const ANCHOR = PAIR.flatMap(([q, x, y]) => (q.length > 1 ? [[q[0], -x, y], [q[1], x, y]] : [[q[0], x, y]]));
export function spotOf(P, x, y) {
  const e = [468, 473].map((i) => P[i] || P[i === 468 ? 159 : 386]), o = [(e[0][0] + e[1][0]) / 2, (e[0][1] + e[1][1]) / 2], H = tall(P), v = [(P[10][0] - P[152][0]) / H, (P[10][1] - P[152][1]) / H], half = Math.hypot(P[454][0] - P[234][0], P[454][1] - P[234][1]) / 2 || 1, long = Math.hypot(P[152][0] - o[0], P[152][1] - o[1]) || 1;
  const flat = (a, b) => { const p = a - o[0], q = b - o[1]; return [((-v[1] * p + v[0] * q) / half) * 0.95, -0.227 + ((v[0] * p + v[1] * q) / long) * 0.873]; }, [X, Y] = flat(x, y); let n = 0, dx = 0, dy = 0;
  for (const [i, a, b] of ANCHOR) { const q = flat(P[i][0], P[i][1]), g = 1 / (((X - q[0]) ** 2 + (Y - q[1]) ** 2) ** 1.5 + 1e-5); n += g; dx += g * (a - q[0]); dy += g * (b - q[1]); }
  let sx = X + dx / n, sy = Y + dy / n; for (const s of [-1, 1]) { const a = (sx - s * 0.42) / 0.2, b = (sy + 0.23) / 0.17, l = Math.hypot(a, b); if (l < 1) { sx = s * 0.42 + (a / (l || 1)) * 0.2; sy = -0.23 + ((b || -1e-3) / (l || 1e-3)) * 0.17; } }      // 커다란 만화 눈에 묻히지 않게 밀어낸다
  return [sx, sy];
}
// 점 → 찍는 무늬 막대. 크기는 조금 키워 눈에 띄게. was: 이미 찍어 둔 무늬(점은 사진의 점으로 바꾸고 다른 무늬는 건드리지 않는다)
export function molesOf(list, was = {}) {
  const o = {}, free = [0, 1, 2, 3].filter((i) => !(was[`d${i}k`] > 1)); for (const i of free) o[`d${i}k`] = 0; list.slice(0, free.length).forEach((g, j) => { const i = free[j], set = { k: 1, x: Math.round((g.at[0] / 1.05) * POS), y: Math.round((g.at[1] / 1.05) * POS), s: clamp(Math.round((FINE * Math.log(clamp(g.size * 1.25, 0.017, 0.05) / 0.0546)) / Math.log(3)), -FINE, FINE), a: clamp(Math.round((g.deep - 0.3) * 40), -8, 12), r: 0, m: 0, c: '' }; for (const q in set) o[`d${i}${q}`] = set[q]; }); return o;
}

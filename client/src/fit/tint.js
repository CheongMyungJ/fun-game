// 사진의 빛깔 읽기. 살빛을 잣대로 삼아 입술·머리카락·눈썹·눈동자가 살빛보다 얼마나 짙은지를 재고, 내 그림에서도 똑같이 재어 그 차이만큼 고친다(사진의 밝기나 불빛 색에 덜 흔들린다)
import { FINE } from '@shared/face.js';
import { codeOf, hexOf } from '../models/custom.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), med = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
const lin = (v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4, out = (v) => { v = clamp(v, 0, 1); return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)); };
export const toLin = (hex) => [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16))), toHex = (c) => '#' + c.map((v) => out(v).toString(16).padStart(2, '0')).join('');
const lum = (c) => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722, middle = (list) => { const s = [...list].sort((a, b) => lum(a) - lum(b)), k = s.length >> 1, m = s.slice(Math.max(0, k - 1), k + 2); return [0, 1, 2].map((i) => m.reduce((t, c) => t + c[i], 0) / m.length); };
const FLESH = [50, 280, 205, 425, 101, 330, 151, 9, 199, 6], LIPS = [[37, 82], [0, 13], [267, 312], [84, 87], [17, 14], [314, 317]], UP = [[107, 66, 105, 63, 70], [336, 296, 334, 293, 300]], LO = [[55, 65, 52, 53, 46], [285, 295, 282, 283, 276]];

// 그림판과 자리 478점 → { skin, lip, hair, iris(선형 rgb), brow: { mass, peak, rgb } }
export function readTone(cv, P) {
  const w = cv.width, h = cv.height, D = cv.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data, up = [P[10][0] - P[152][0], P[10][1] - P[152][1]], H = Math.hypot(...up), u = [up[0] / H, up[1] / H], dm = H / 1.72;
  const px = (x, y) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= w || y >= h) return null; const i = (y * w + x) * 4; return [lin(D[i]), lin(D[i + 1]), lin(D[i + 2])]; };
  const disc = (x, y, r) => { const c = [0, 0, 0]; let n = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { if (i * i + j * j > 5) continue; const p = px(x + (i * r) / 2, y + (j * r) / 2); if (p) { c[0] += p[0]; c[1] += p[1]; c[2] += p[2]; n++; } } return n > 6 ? c.map((v) => v / n) : null; };
  const some = (list, r) => list.map(([x, y]) => disc(x, y, r)).filter(Boolean), half = (a, b) => [(P[a][0] + P[b][0]) / 2, (P[a][1] + P[b][1]) / 2];
  const skin = middle(some(FLESH.map((i) => P[i]), dm * 0.05)), lip = middle(some(LIPS.map((q) => half(...q)), dm * 0.018));
  const crown = []; for (const k of [0.17, 0.23, 0.29]) for (const s of [-0.13, 0, 0.13]) crown.push([P[10][0] + u[0] * H * k - u[1] * H * s, P[10][1] + u[1] * H * k + u[0] * H * s]);
  const hs = some(crown, dm * 0.05), hair = hs.length > 5 ? middle(hs) : null, irisR = [468, 473].map((c) => [1, 2, 3, 4].reduce((t, i) => t + Math.hypot(P[c + i][0] - P[c][0], P[c + i][1] - P[c][1]) / 4, 0));
  // 이마에서 정수리로 올라가며 밝기가 한 번도 뚝 바뀌지 않으면 민머리다
  const jump = [-0.13, 0, 0.13].map((s) => { let was = 0, top = 0; for (let k = -0.06; k <= 0.2; k += 0.02) { const c = disc(P[10][0] + u[0] * H * k - u[1] * H * s, P[10][1] + u[1] * H * k + u[0] * H * s, dm * 0.03); if (!c) continue; const v = Math.log(lum(c) + 0.004); if (was) top = Math.max(top, Math.abs(v - was)); was = v; } return top; }), bald = med(jump) < 0.3;
  const ring = []; [468, 473].forEach((c, e) => { const r = irisR[e]; if (r > 3.5) for (let a = 0; a < 10; a++) { const t = (a / 10) * Math.PI, p = px(P[c][0] + Math.cos(t) * r * 0.66, P[c][1] + Math.sin(t) * r * 0.6); if (p) ring.push(p); } });
  // 눈썹: 아래에서 위로 가르며 살빛보다 어두운 만큼을 더한다
  const mass = [], peak = [], tone = [];
  for (let e = 0; e < 2; e++) for (let i = 0; i < 4; i++) {
    const a = P[LO[e][i]], b = P[UP[e][i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], N = 26, from = -0.09 * dm, to = L + 0.09 * dm, v = [], cs = [];
    for (let k = 0; k < N; k++) { const t = from + ((to - from) * k) / (N - 1), c = [0, 0, 0]; let n = 0; for (const s of [-1.5, -0.5, 0.5, 1.5]) { const p = px(a[0] + d[0] * t - d[1] * s * dm * 0.02, a[1] + d[1] * t + d[0] * s * dm * 0.02); if (p) { for (let m = 0; m < 3; m++) c[m] += p[m]; n++; } } if (!n) break; cs.push(c.map((x) => x / n)); v.push(Math.sqrt(lum(cs.at(-1)))); }
    if (v.length < N) continue; const lo = Math.max(...v.slice(0, 7)), hi = Math.max(...v.slice(-7)); let m = 0, top = 0, at = 0; v.forEach((x, k) => { const dk = Math.max(0, 1 - x / (lo + ((hi - lo) * k) / (N - 1))); m += dk * ((to - from) / (N - 1) / dm); if (dk > top) { top = dk; at = k; } }); mass.push(m); peak.push(top); tone.push(cs[at]);
  }
  return { skin, lip, hair, bald, iris: ring.length > 8 ? middle(ring) : null, brow: mass.length > 3 ? { mass: med(mass), peak: med(peak), rgb: middle(tone) } : null };
}

// 쌍꺼풀: 위 눈시울을 곧게 펴 놓고 여러 줄을 합쳐 보면, 눈시울 위로 살갗이 한 번 어두워졌다가 다시 밝아지는 골이 쌍꺼풀이다.
//   돌려줌: { deep 골의 깊이(0~), high 눈시울에서 골까지(눈 길이의 몫), dim 눈두덩이 뺨보다 어두운 정도(짙은 눈화장이나 그늘이면 크다) }. 눈이 작게 나와 못 읽으면 null
const EYES = [[133, 33, [173, 157, 158, 159, 160, 161, 246], 105, 50], [362, 263, [398, 384, 385, 386, 387, 388, 466], 334, 280]];
export function readLid(cv, P) {
  const w = cv.width, h = cv.height, D = cv.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data, px = (x, y) => { x = clamp(x, 0, w - 1.01); y = clamp(y, 0, h - 1.01); const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, g = (a, b) => { const k = (b * w + a) * 4; return D[k] * 0.3 + D[k + 1] * 0.59 + D[k + 2] * 0.11; }; return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v; }, got = [];
  for (const [I, O, up, bw, ck] of EYES) {
    const a = P[I], b = P[O], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 30) continue; const d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = d[0] > 0 ? [d[1], -d[0]] : [-d[1], d[0]], U = up.map((i) => { const q = [P[i][0] - a[0], P[i][1] - a[1]]; return [(q[0] * d[0] + q[1] * d[1]) / L, (q[0] * n[0] + q[1] * n[1]) / L]; }).sort((x, y) => x[0] - y[0]), room = Math.min(0.42, (((P[bw][0] - a[0]) * n[0] + (P[bw][1] - a[1]) * n[1]) / L) * 0.8 - Math.max(...U.map((q) => q[1]))); if (room < 0.12) continue;
    const N = 44, C = Array.from({ length: 13 }, (_, c) => { const t = 0.26 + c * 0.045; let k = 1; while (k < U.length - 1 && U[k][0] < t) k++; const lid = U[k - 1][1] + ((U[k][1] - U[k - 1][1]) * (t - U[k - 1][0])) / (U[k][0] - U[k - 1][0] || 1); return [t, (y) => px(a[0] + (d[0] * t + n[0] * (lid + y)) * L, a[1] + (d[1] * t + n[1] * (lid + y)) * L)]; }), cheek = px(P[ck][0], P[ck][1]); let best = [0, 0], dim = 0;
    // 쌍꺼풀은 눈꼬리 쪽으로 벌어지거나 모이므로, 기울기를 바꾸어 가며 가장 깊은 골을 고른다
    for (const lean of [-0.16, -0.08, 0, 0.08, 0.16]) for (const bow of [0, 0.4]) {
      const V = Array.from({ length: N }, (_, i) => { const y = (room * i) / (N - 1); return C.reduce((s, [t, at]) => s + at(y + (lean * (t - 0.53) - bow * (t - 0.53) ** 2) * Math.min(1, y / 0.08)), 0) / C.length; }); let i0 = 1; while (i0 < N - 4 && V[i0 + 1] > V[i0]) i0++;
      for (let i = i0 + 1; i < N - 3; i++) { const l = Math.max(...V.slice(i0, i)), r = Math.max(...V.slice(i + 1)), q = (Math.min(l, r) - V[i]) / Math.max(24, Math.min(l, r)); if (q > best[0]) best = [q, (room * i) / (N - 1)]; } if (!lean && !bow) dim = 1 - med(V.slice(6, 30)) / Math.max(24, cheek);
    }
    got.push([...best, dim]);
  }
  return got.length ? { deep: Math.max(...got.map((g) => g[0])), high: got.reduce((x, y) => (y[0] > x[0] ? y : x))[1], dim: got.reduce((t, g) => t + g[2], 0) / got.length } : null;
}

const hsv = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), M = Math.max(r, g, b), d = M - Math.min(r, g, b); return [d ? (((M === r ? (g - b) / d : M === g ? 2 + (b - r) / d : 4 + (r - g) / d) * 60 + 360) % 360) : 0, M ? d / M : 0, M]; };
const unhsv = (h, s, v) => { const f = (n) => { const k = (n + h / 60) % 6; return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)))).toString(16).padStart(2, '0'); }; return '#' + f(5) + f(3) + f(1); };
const ratio = (a, b) => a.map((v, i) => (v + 0.002) / (b[i] + 0.002)), rel = (t, k) => ratio(t[k], t.skin), mean = (L) => L[0].map((_, i) => Math.exp(L.reduce((s, c) => s + Math.log(Math.max(1e-4, c[i])), 0) / L.length));
// 눈썹 막대 한 칸이 굵기(mass)와 짙기(peak)를 바꾸는 정도(client/dev/fit.js 로 잰 것)
export const BROW_GAIN = { bwT: [0.00055, -0.0014], bwD: [0.00058, 0.0075] };
const FLAT = { hue: [9, 28], sat: [0.1, 0.6], val: [0.36, 1] };

// f: 지금 얼굴, now: { skin, hair, lip } 지금 칠한 색(#rrggbb), photo·mine: readTone 들(사진마다 하나씩 짝)
export function matchTone(f, now, photo, mine) {
  const o = {}, pick = (k) => { const L = photo.map((p, i) => [p, mine[i]]).filter(([p, m]) => p[k] && m[k]); return L.length ? [mean(L.map(([p]) => rel(p, k))), mean(L.map(([, m]) => rel(m, k)))] : null; };
  // 살빛: 사진의 불빛을 다 믿지 않고 조금 덜 따라간다. 사람 살빛의 테두리를 벗어나지 않는다
  const s0 = toLin(now.skin), sr = ratio(mean(photo.map((p) => p.skin)), mean(mine.map((m) => m.skin))), sk = hsv(toHex(s0.map((v, i) => v * clamp(sr[i], 0.2, 3) ** 0.85))); let hue = sk[0] > 200 ? sk[0] - 360 : sk[0]; hue = clamp(hue, ...FLAT.hue); const skin = unhsv(hue, clamp(sk[1], ...FLAT.sat), clamp(sk[2], ...FLAT.val)); o.cSk = codeOf(skin); const base = toLin(hexOf(o.cSk));
  const paint = (k, cur) => { const r = pick(k); return r && toHex(toLin(cur).map((v, i) => clamp((v / s0[i]) * base[i] * (r[0][i] / r[1][i]), 0, 1))); };
  const lr = pick('lip'); if (lr) { const d = lr[0].map((v, i) => Math.log(v / lr[1][i])), off = Math.hypot(d[0] - d[1], d[1] - d[2], d[0] - d[2]) + Math.abs(d[1]) * 0.5; if (off > 0.22 || f.cLp) { const c = hsv(paint('lip', now.lip)); let q = c[0] > 180 ? c[0] - 360 : c[0]; const cold = clamp((-8 - q) / 40, 0, 0.6); q = clamp(q, -8, 24); o.cLp = codeOf(unhsv((q + 360) % 360, clamp(c[1] * (1 - cold), 0.2, Math.min(0.7, hsv(skin)[1] + 0.2)), clamp(c[2], 0.3, 0.95))); o.mkP = f.mkP || 2; } }
  const bareTop = photo.every((p) => !p.hair || p.bald || lum(p.hair) > lum(p.skin) * 0.8 && hsv(toHex(p.hair))[1] < 0.75 && Math.hypot(...rel(p, 'hair').map((v) => v - 1)) < 0.35);
  if (!bareTop) { const c = paint('hair', now.hair); if (c) { const [a, b, v] = hsv(c); o.cHr = codeOf(unhsv(a, clamp(b, 0, 0.8), clamp(v, 0.1, 0.95))); } }
  const bp = photo.map((p, i) => [p.brow, mine[i].brow]).filter(([a, b]) => a && b && a.mass < 0.24 && a.mass > 0.008); if (bp.length) {
    const dm = bp.reduce((t, [a, b]) => t + a.mass - b.mass, 0) / bp.length, dp = bp.reduce((t, [a, b]) => t + a.peak - b.peak, 0) / bp.length, [a, c] = BROW_GAIN.bwT, [b, d] = BROW_GAIN.bwD, w = 0.007, A = a * a + w * c * c + 3e-7, B = a * b + w * c * d, C = b * b + w * d * d + 3e-7, x = a * dm + w * c * dp, y = b * dm + w * d * dp, q = A * C - B * B;
    o.bwT = clamp(Math.round((f.bwT | 0) + clamp((x * C - y * B) / q, -9, 9)), -FINE, FINE) || 0; o.bwD = clamp(Math.round((f.bwD | 0) + clamp((y * A - x * B) / q, -9, 9)), -FINE, FINE) || 0;
    const br = mean(photo.filter((p) => p.brow).map((p) => ratio(p.brow.rgb, p.skin))), hr = pick('hair'); if (!bareTop && hr && lum(hr[0]) > lum(br) * 2.2) o.cBw = codeOf(toHex(br.map((v, i) => clamp(v * base[i] * 0.7, 0.01, 0.5))));
  }
  return o;
}

// 사람 빛깔 → 만화 빛깔: 살빛은 밝고 맑게, 머리카락은 너무 까맣지 않게, 눈동자는 더 또렷하게
export function toonTone(o) {
  const r = { ...o }, lift = (hex, fn) => { const c = hsv(hex); return codeOf(unhsv(...fn(c[0] > 200 ? c[0] - 360 : c[0], c[1], c[2]).map((v, i) => (i ? v : (v + 360) % 360)))); };
  if (o.cSk) r.cSk = lift(hexOf(o.cSk), (h, s, v) => [clamp(h, 14, 22), clamp(Math.max(s * 0.8, 0.1 + (1 - v) * 0.75), 0.09, 0.52), clamp(1 - (1 - v) * 0.62, 0.5, 1)]);
  if (o.cHr) r.cHr = lift(hexOf(o.cHr), (h, s, v) => [h, s > 0.45 ? Math.min(0.85, s) : s * 0.9, clamp(v * (s > 0.45 ? 1.18 : 1.05) + 0.05, 0.13, 0.95)]);
  if (o.cBw) r.cBw = lift(hexOf(o.cBw), (h, s, v) => [h, s * 0.8, clamp(v * 1.1 + 0.05, 0.12, 0.7)]);
  return r;
}
// 살빛: 사진의 밝기와 짙기로 얼마나 그을렸는지만 읽고(0 뽀얀 ~ 1 짙은), 색은 만화에 어울리는 맑은 살빛 가운데에서 고른다. 어둡게 찍힌 사진에서도 얼굴이 칙칙해지지 않는다
const FAIR = [[0.2, '#fbe6dc'], [0.38, '#f9dccb'], [0.46, '#f6d1b8'], [0.53, '#ecbd99'], [0.61, '#d9a17a'], [0.7, '#bb7f5a'], [0.8, '#9f6746'], [0.95, '#74462f']];
export function skinOf(tones) {
  const [h0, s, v] = hsv(toHex(mean(tones.map((t) => t.skin)))), h = h0 > 200 ? h0 - 360 : h0, red = h < 13 ? 0.7 : 1, d = clamp(s * red * 1.1 + (1 - v) * 0.42, FAIR[0][0], FAIR.at(-1)[0]), i = Math.max(1, FAIR.findIndex((q) => q[0] >= d)), [a, b] = [FAIR[i - 1], FAIR[i]], k = (d - a[0]) / (b[0] - a[0]), [x, y] = [toLin(a[1]), toLin(b[1])], c = hsv(toHex(x.map((p, j) => p + (y[j] - p) * k)));
  return codeOf(unhsv(clamp(c[0], 16, 24), c[1], c[2]));
}
// 머리빛: 머리카락 자리에서 고른 색. 사진이 어두우면 살빛을 보고 밝힌다. 검은 머리의 붉은 기는 덜고, 물들인 머리는 맑게
export function hairOf(tone, tones) {
  const [h, s, v0] = hsv(toHex(tone)), face = hsv(toHex(mean(tones.map((t) => t.skin))))[2], v = v0 * clamp(0.9 / face, 0.95, 1.25); return codeOf(v < 0.29 ? unhsv(h, s * 0.6, 0.13 + v * 0.45) : unhsv(h, s > 0.5 ? Math.min(0.84, s * 1.04) : s * 0.95, clamp(s < 0.18 ? v * 0.95 : v * 1.18 + 0.02, 0.24, 0.96)));
}
// 눈동자: 사진의 눈동자가 맑고 옅으면 푸른·잿빛·풀빛 가운데 하나로, 아니면 갈색의 짙기를 고른다 → { eyeC 갈래, cE1 만화에 칠할 색 }
export function irisOf(tones) {
  const L = tones.map((t) => t.iris).filter(Boolean), one = (eyeC, hex) => ({ eyeC, cE1: codeOf(hex), cE2: '', eye2: 0 }); if (!L.length) return one(4, '#5a3c30');
  const [h, s, v] = hsv(toHex(mean(L))); if (v > 0.34 && s < 0.21) return h > 165 && h < 275 || s < 0.1 ? (s > 0.1 || v > 0.44 ? one(2, '#6f9fd0') : one(11, '#8a9fb4')) : one(1, h > 60 && h < 165 ? '#6f9a78' : '#8c9478');
  return h > 165 && h < 275 && s > 0.2 && v > 0.3 ? one(2, '#5f97d6') : h > 65 && h < 165 && s > 0.2 && v > 0.28 ? one(1, '#5f9a6c') : v > 0.46 && s > 0.42 ? one(0, '#a5713d') : v > 0.3 ? one(4, '#7a4f38') : one(5, '#543a30');
}

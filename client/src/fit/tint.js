// 사진의 빛깔 읽기. 살빛을 잣대로 삼아 입술·머리카락·눈썹·눈동자가 살빛보다 얼마나 짙은지를 재고, 내 그림에서도 똑같이 재어 그 차이만큼 고친다(사진의 밝기나 불빛 색에 덜 흔들린다)
import { FINE } from '@shared/face.js';
import { EYE, codeOf, hexOf } from '../models/custom.js';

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

const hsv = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), M = Math.max(r, g, b), d = M - Math.min(r, g, b); return [d ? (((M === r ? (g - b) / d : M === g ? 2 + (b - r) / d : 4 + (r - g) / d) * 60 + 360) % 360) : 0, M ? d / M : 0, M]; };
const unhsv = (h, s, v) => { const f = (n) => { const k = (n + h / 60) % 6; return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)))).toString(16).padStart(2, '0'); }; return '#' + f(5) + f(3) + f(1); };
const ratio = (a, b) => a.map((v, i) => (v + 0.002) / (b[i] + 0.002)), rel = (t, k) => ratio(t[k], t.skin), mean = (L) => L[0].map((_, i) => Math.exp(L.reduce((s, c) => s + Math.log(Math.max(1e-4, c[i])), 0) / L.length));
// 눈썹 막대 한 칸이 굵기(mass)와 짙기(peak)를 바꾸는 정도(client/dev/fit.js 로 잰 것)
export const BROW_GAIN = { bwT: [0.00055, -0.0014], bwD: [0.00058, 0.0075] };
const FLAT = { hue: [9, 33], sat: [0.1, 0.6], val: [0.36, 1] };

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
  // 눈동자: 빛깔의 갈래를 고르고, 그 색을 내 그림과의 차이만큼 옮긴다
  const ir = photo.filter((p) => p.iris).map((p) => rel(p, 'iris')); if (ir.length) { const [a, b, v] = hsv(toHex(mean(ir).map((x, i) => x * base[i]))); o.cE1 = ''; o.cE2 = ''; o.eye2 = 0; o.eyeC = v > 0.3 && b > 0.18 && a > 170 && a < 260 ? 2 : v > 0.28 && b > 0.2 && a > 65 && a < 170 ? 1 : v > 0.42 && b > 0.35 && (a < 50 || a > 330) ? 0 : v > 0.42 && b < 0.18 ? 11 : v < 0.17 || (b < 0.3 && v < 0.34) ? 5 : 4;
    // 실눈이라 내 그림의 눈동자를 제대로 재지 못했으면(살빛만큼 밝으면) 갈래까지만 믿는다
    const c = now.iris && mine.every((m) => m.iris && lum(m.iris) < lum(m.skin) * 0.5) && paint('iris', now.iris); if (c) { const [x, y, z] = hsv(c), dark = o.eyeC === 5 || o.eyeC === 4; o.cE1 = codeOf(unhsv(dark ? (x > 200 ? 18 : clamp(x, 14, 36)) : x, clamp(y, 0.08, 0.72), clamp(z, 0.15, 0.9))); } }
  return o;
}

// 사람 빛깔 → 만화 빛깔: 살빛은 밝고 맑게, 머리카락은 너무 까맣지 않게, 눈동자는 더 또렷하게
export function toonTone(o) {
  const r = { ...o }, lift = (hex, fn) => { const c = hsv(hex); return codeOf(unhsv(...fn(c[0] > 200 ? c[0] - 360 : c[0], c[1], c[2]).map((v, i) => (i ? v : (v + 360) % 360)))); };
  if (o.cSk) r.cSk = lift(hexOf(o.cSk), (h, s, v) => [clamp(h, 14, 27), clamp(Math.max(s * 0.8, 0.1 + (1 - v) * 0.75), 0.09, 0.52), clamp(1 - (1 - v) * 0.62, 0.5, 1)]);
  if (o.cHr) r.cHr = lift(hexOf(o.cHr), (h, s, v) => [h, s * 0.85, clamp(v * 1.05 + 0.05, 0.13, 0.95)]);
  if (o.cBw) r.cBw = lift(hexOf(o.cBw), (h, s, v) => [h, s * 0.8, clamp(v * 1.1 + 0.05, 0.12, 0.7)]);
  if (o.cE1) r.cE1 = lift(hexOf(o.cE1), (h, s, v) => (o.eyeC === 4 || o.eyeC === 5 ? [clamp(h, 16, 28), clamp(s * 0.5 + 0.3, 0.42, 0.6), clamp(v * 0.7 + 0.24, 0.32, 0.6)] : o.eyeC === 0 ? [clamp(h, 18, 34), clamp(s * 0.6 + 0.15, 0.35, 0.62), clamp(v * 0.9 + 0.08, 0.35, 0.72)] : [h, clamp(s * 1.15 + 0.06, 0.12, 0.75), clamp(v * 1.35 + 0.12, 0.3, 0.92)]));
  return r;
}

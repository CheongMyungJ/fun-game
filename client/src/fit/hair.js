// 사진의 머리 모양 읽기: 머리카락이 덮은 자리를 얼굴 크기에 맞춘 칸으로 옮겨, 우리 머리 모양과 앞머리를 하나하나 똑같이 재어 둔 표(hairsign.js)와 견준다.
import { FINE } from '@shared/face.js';
import { BANGS, BACKS, OWN, TOPS } from './hairsign.js';
import { OWNS } from '../models/custom.js';
export { OWNS };

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN), lerp = (a, b, t) => a + (b - a) * t;
export const COLS = Array.from({ length: 13 }, (_, i) => (i - 6) * 0.16), ROWS = Array.from({ length: 10 }, (_, i) => 1.15 - i * 0.26);      // 이마: 얼굴 반 너비의 몫 × 눈썹(0)에서 이마 끝(1)
export const LINES = [-1.15, -0.85, -0.5, -0.15, 0.2, 0.5, 0.8, 1.1, 1.4, 1.75, 2.15, 2.6, 3.1], BINS = [[0.15, 0.6], [0.6, 1], [1, 1.3], [1.3, 1.7], [1.7, 2.3]];      // 둘레: 눈(0)에서 턱(1)까지의 몫 × 얼굴 반 너비의 몫
// get(x, y): 얼굴 가운데에서 옆으로 x(반 너비), 눈에서 아래로 y(눈에서 턱까지)인 자리의 머리카락인 정도. 사진 밖이면 NaN.  brow·top: 눈에서 눈썹과 이마 끝까지의 높이
const mean = (get, xs, ys) => avg(ys.flatMap((y) => xs.map((x) => get(x, y))).filter((v) => !Number.isNaN(v))), span = (a, b, n) => Array.from({ length: n }, (_, i) => a + ((b - a) * (i + 0.5)) / n);
export const signBang = (get, brow, top) => ROWS.map((v) => COLS.map((x) => { const at = (q) => (q >= 0 ? -(brow + (top - brow) * q) : -brow * (1 + q)); return mean(get, span(x - 0.08, x + 0.08, 3), [at(v + 0.1), at(v), at(v - 0.1)]); }));
export const signBack = (get) => LINES.map((y) => [-1, 1].map((s) => BINS.map(([a, b]) => mean(get, span(a * s, b * s, 5), span(y - 0.12, y + 0.12, 4)))));
// 정수리: 눈에서 머리카락 꼭대기까지의 높이(눈에서 턱까지의 몫). 사진 밖으로 잘렸으면 NaN
export const signTop = (get) => { const H = [-0.32, -0.16, 0, 0.16, 0.32].map((x) => { for (let y = -2.9; y < -0.6; y += 0.03) { const v = get(x, y); if (v > 0.5 && get(x, y + 0.03) > 0.5) return Number.isNaN(get(x, y - 0.06)) ? NaN : -y; } return NaN; }).filter((v) => !Number.isNaN(v)).sort((a, b) => a - b); return H.length > 2 ? H[H.length >> 1] : NaN; };
// 사진 속 얼굴의 자리 P(478점) → 얼굴에 맞춘 자. at(x, y): 그 자리의 px
export function frame(P) {
  const l = Math.hypot(P[10][0] - P[152][0], P[10][1] - P[152][1]) || 1, u = [(P[10][0] - P[152][0]) / l, (P[10][1] - P[152][1]) / l], r = [-u[1], u[0]], eye = [33, 133, 263, 362].reduce((s, i) => [s[0] + P[i][0] / 4, s[1] + P[i][1] / 4], [0, 0]), up = (i) => (P[i][0] - eye[0]) * u[0] + (P[i][1] - eye[1]) * u[1], side = (i) => (P[i][0] - eye[0]) * r[0] + (P[i][1] - eye[1]) * r[1], L = -up(152), a = (side(234) + side(127)) / 2, b = (side(454) + side(356)) / 2, mid = (a + b) / 2, half = Math.max(1, (b - a) / 2);
  return { half, long: L, brow: avg([105, 52, 334, 282].map(up)) / L, top: up(10) / L, at: (x, y) => [eye[0] + r[0] * (mid + x * half) - u[0] * y * L, eye[1] + r[1] * (mid + x * half) - u[1] * y * L] };
}
// 머리통에서 이어진 머리카락만 남긴다(옷깃이나 뒤쪽의 털, 다른 사람의 머리는 뺀다). at: 얼굴에 맞춘 자리 → 이 그림의 px
function clean(M, at) {
  const { w, h, a } = M, on = new Uint8Array(w * h), Q = []; for (let y = -1.5; y < -0.2; y += 0.06) for (let x = -1.2; x <= 1.2; x += 0.06) { const [X, Y] = at(x, y).map(Math.round), i = Y * w + X; if (X >= 0 && Y >= 0 && X < w && Y < h && a[i] > 0.6 && !on[i]) { on[i] = 1; Q.push(i); } }
  while (Q.length) { const i = Q.pop(), x = i % w; for (const j of [i - w, i + w, x ? i - 1 : -1, x < w - 1 ? i + 1 : -1]) if (j >= 0 && j < on.length && !on[j] && a[j] > 0.35) { on[j] = 1; Q.push(j); } }
  const o = new Float32Array(w * h); for (let i = 0; i < o.length; i++) if (on[i]) o[i] = clamp((a[i] - 0.2) / 0.4, 0, 1); return { w, h, a: o };
}
const read = (M, [X, Y]) => { X = Math.round(X); Y = Math.round(Y); return X < 0 || Y < 0 || X >= M.w || Y >= M.h ? NaN : M.a[Y * M.w + X]; };
const gap = (A, B, w = () => 1) => { let s = 0, n = 0; A.forEach((R, i) => R.flat().forEach((v, j) => { const q = B[i].flat()[j]; if (v == null || q == null || Number.isNaN(v)) return; const k = w(i, j); s += k * (v - q / 100) ** 2; n += k; })); return n ? s / n : 1; };
// 굽이: 눈 아래로 내려온 머리카락의 결이 곧게 선 쪽에서 얼마나 비껴 있는가(도). 곧은 머리는 15 안팎, 굽이치는 머리는 30 이 넘는다
function curl(cv, M, F) {
  const { width: w, height: h } = cv, D = cv.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data, g = (x, y) => { const i = (y * w + x) * 4; return D[i] * 0.3 + D[i + 1] * 0.59 + D[i + 2] * 0.11; }, B = Math.max(8, Math.round(F.half * 0.16)), o = F.at(0, 0), d = F.at(0, 1), lean = Math.atan2(d[0] - o[0], d[1] - o[1]); let s = 0, n = 0;
  for (let y0 = Math.round(o[1]); y0 + B < h - 2; y0 += B) for (let x0 = 2; x0 + B < w - 2; x0 += B) {
    let hit = 0, a = 0, b = 0, c = 0; for (let y = y0; y < y0 + B; y += 2) for (let x = x0; x < x0 + B; x += 2) { if (M.a[y * w + x] < 0.7) continue; hit++; const u = g(x + 1, y) - g(x - 1, y), v = g(x, y + 1) - g(x, y - 1); a += u * u; b += v * v; c += u * v; }
    if (hit < (B * B) / 5) continue; const e = a + b, k = Math.hypot(a - b, 2 * c) / (e || 1), t = 0.5 * Math.atan2(2 * c, a - b) + lean, off = Math.abs(((t + Math.PI * 1.5) % Math.PI) - Math.PI / 2); if (e / hit < 6) continue; s += k * off; n += k; }
  return n > 4 ? (s / n) * 57.3 : NaN;
}
// 머리빛: 머리카락 자리의 가운데 밝기(윤기와 그늘을 뺀다). 선형 rgb
const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
function shade(cv, M) { const D = cv.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, cv.width, cv.height).data, L = []; for (let i = 0; i < M.a.length; i += 7) if (M.a[i] > 0.85) { const c = [lin(D[i * 4]), lin(D[i * 4 + 1]), lin(D[i * 4 + 2])]; L.push([c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722, c]); } if (L.length < 300) return null; L.sort((a, b) => a[0] - b[0]); const m = L.slice(Math.floor(L.length * 0.4), Math.floor(L.length * 0.7)); return [0, 1, 2].map((k) => m.reduce((t, q) => t + q[1][k], 0) / m.length); }

const ok = (v, d = 0) => (Number.isFinite(v) ? v : d), part = (S, ys, bins, side = 2) => ok(avg(LINES.flatMap((y, i) => (y >= ys[0] && y <= ys[1] ? S[i].flatMap((L, s) => (side === 2 || side === s ? bins.map((b) => (S[i][s][b] == null ? NaN : S[i][s][b])) : [])) : [])).filter((v) => !Number.isNaN(v))), NaN);
// 얼마나 내려오는가로 크게 가른 묶음. 앞모습만으로는 묶은 자리를 알 수 없으므로, 흔한 것이 먼저 나오도록 [모양, 덜 흔한 만큼 뒤로 미는 값]
const POOL = [{ long: [[11], [16], [2, 0.01], [46, 0.02], [32, 0.02], [43, 0.02], [48, 0.02], [9, 0.03]], mid: [[36], [10], [40, 0.01], [32, 0.02], [37, 0.02], [4, 0.03], [39, 0.03], [17, 0.02]], cut: [[3], [0], [17], [26], [37], [29], [30], [36], [19], [28, 0.02], [27, 0.04], [33, 0.05]], open: [[3], [26], [19, 0.005], [35, 0.03], [24, 0.02], [21, 0.04], [0, 0.01], [22, 0.045], [20, 0.06], [29, 0.03], [25, 0.05], [33, 0.05]] },
  { long: [[2], [16], [11], [48, 0.005], [43, 0.025], [45, 0.01], [42, 0.01], [44, 0.015], [9, 0.02], [46, 0.02], [51, 0.03], [52, 0.03]], mid: [[4], [10], [38], [39], [41], [42], [40, 0.005], [17, 0.02], [36, 0.03]], cut: [[37], [3], [36], [17], [0], [28, 0.02], [26, 0.02], [29, 0.03]], up: [[12], [50], [6, 0.005], [1, 0.005], [49, 0.01], [55, 0.02], [33, 0.02], [5, 0.02], [56, 0.03]] }], ASIDE = [13, 47, 54];
const CURLY = { 11: 0, 46: 0.03, 45: 0.02, 40: 0, 28: 0, 25: 0.03, 43: 0.03, 10: 0.02, 16: 0.02, 36: 0.01, 17: 0.01, 32: 0.02, 0: 0.02 }, SLEEK = { 11: 0.03, 46: 0.08, 45: 0.02, 40: 0.03, 28: 0.03, 25: 0.03, 14: 0.05 };      // 굽이친 머리와 곧은 머리에서 뒤로 미는 값
const RARE = { 6: 0.035, 8: 0.02, 19: 0.05, 18: 0.045, 10: 0.01, 12: 0.02, 16: 0.02, 14: 0.02, 13: 0.03, 15: 0.02, 11: 0.03, 17: 0.03, 3: 0.06, 9: 0.06 };
// 재어 둔 것(이마 bang, 둘레 back, 굽이 wave)으로 우리 머리 모양을 고른다 → [{ hair, bang, 막대… }] 가까운 차례
export function choose({ bang, back, wave, top }, fem) {
  const mid = avg(bang.slice(2, 5).flatMap((r) => r.slice(4, 9)).filter((v) => !Number.isNaN(v))), cheek = part(back, [0.2, 0.8], [2]), neck = part(back, [1.1, 1.4], [1, 2, 3]), low = part(back, [1.75, 2.6], [0, 1, 2, 3]), full = part(back, [-0.5, 0.5], [3]), curls = ok(wave) > 27, flip = bang.map((r) => [...r].reverse()), see = (i, j) => (i > 6 && j > 1 && j < 11 ? 3 : 1), like = (T) => Math.min(gap(bang, T, see), gap(flip, T, see) + 0.01);      // 사진에서 눈이 보이면 눈을 덮는 앞머리는 멀리한다
  // 앞머리: 이마가 훤하면 가르거나 넘긴 것, 아니면 덮은 자리가 가까운 것
  const bare = !(mid > 0.14), temple = avg(bang.slice(2, 6).flatMap((r) => [r[1], r[2], r[10], r[11]]).filter((v) => !Number.isNaN(v))), loose = cheek > 0.42 || part(back, [-0.15, 0.2], [2]) > 0.7, B = bare ? (loose ? (curls ? [14, 2, 3] : [2, 3, 9]) : fem ? (temple > 0.3 ? [3, 17, 9] : [9, 17, 3]) : temple > 0.3 ? [3, 15, 9] : [3, 9, 15]) : BANGS[fem].map((T, k) => [k, like(T) + (curls && (k === 13 || k === 14) ? 0 : RARE[k] || 0)]).sort((a, b) => a[1] - b[1]).map((q) => q[0]);
  if (bare && mid > 0.05) B.splice(1, 0, fem ? 4 : 7);                                 // 이마를 조금 덮은 듯도 하면 둘째로는 덮은 것을 내놓는다
  // 뒷머리: 어디까지 내려오는가로 크게 가르고, 그 안에서 둘레와 이마가 함께 가까운 차례로. 목은 덮었는데 어깨 앞에는 없으면 등 뒤로 넘긴 긴 머리일 수도 있어 두 묶음을 함께 본다
  const fall = Number.isFinite(neck) ? neck : cheek * 0.9, deep = Number.isFinite(low) ? low : fall > 0.3 && cheek > 0.55 ? 0.3 : 0, L = part(back, [1.1, 2.6], [1, 2, 3], 0), R = part(back, [1.1, 2.6], [1, 2, 3], 1), one = Number.isFinite(low) && Math.max(L, R) > 0.3 && Math.min(L, R) < 0.08;
  const kind = fall > 0.3 ? (deep > 0.12 ? 'long' : 'both') : fall > 0.16 || cheek > (fem ? 0.5 : 0.62) ? 'mid' : fem ? (full > 0.3 ? 'cut' : cheek > 0.25 ? 'side' : 'up') : bare ? 'open' : 'cut', base = like(BANGS[fem][B[0]]);
  const near = (one && kind === 'long' ? ASIDE.map((k) => [k, -0.03]) : []).concat(kind === 'both' ? [...POOL[fem].mid, ...POOL[fem].long.filter(([k]) => !POOL[fem].mid.some(([q]) => q === k))] : kind === 'side' ? [...POOL[fem].up, ...POOL[fem].cut] : POOL[fem][kind]).map(([k, d = 0]) => [k, gap(back, BACKS[fem][k], (i, j) => (LINES[i] > 0 && j % 5 < 2 && LINES[i] < 1.2 ? 0.1 : 1)) + 0.6 * (OWN[fem][k] ? like(OWN[fem][k]) : base) + d + (Number.isFinite(top) ? 1.3 * clamp(top - 0.95 - (TOPS[fem][k] - TOPS[fem][20]) / 100, -0.3, 0.3) ** 2 : 0) + ((curls ? CURLY[k] ?? 0.04 : SLEEK[k]) || 0)]).sort((a, b) => a[1] - b[1]).map((q) => q[0]);
  const list = near.slice(0, 6), fine = (hair, bg) => {
    const T = BACKS[fem][hair], o = {}, thick = LINES.flatMap((y, i) => (y >= -0.9 && y <= 0.5 ? [0, 1].map((s) => back[i][s].slice(2).reduce((t, v, j) => t + (Number.isFinite(v) ? v - T[i][s][j + 2] / 100 : 0), 0)) : [])); o.hrV = clamp(ok(avg(thick)) * 0.9 + 0.2, -0.4, 0.8);
    // 끝나는 높이: 목 옆과 어깨 앞을 덮은 마지막 줄
    const end = (S, k) => { let e = -1; LINES.forEach((y, i) => { const v = avg(S[i].flatMap((q) => q.slice(1, 4)).map((x) => (x == null ? NaN : x * k)).filter((x) => !Number.isNaN(x))); if (v > 0.2) e = y; }); return e; }; if (Number.isFinite(low) && ['long', 'mid', 'both'].includes(kind)) o.hrL = clamp((end(back, 1) - end(T, 0.01)) * 0.45, -0.6, 0.7);
    if (Number.isFinite(wave)) o.hrW = [11, 40, 45].includes(hair) ? clamp((wave - 34) / 20, -0.4, 0.7) : hair in CURLY && ![0, 10, 16, 36].includes(hair) ? 0 : clamp((wave - 24) / 18, 0, hair === 10 ? 0.25 : 0.7);
    if (!bare) { const tip = (S, k) => { const e = [3, 4, 5, 6, 7, 8, 9].map((c) => { let y = 1.15; for (let r = 0; r < ROWS.length; r++) if (S[r][c] * k > 0.45) y = ROWS[r]; else if (r > 1) break; return y; }); return avg(e.sort((a, b) => a - b).slice(0, 3)); }; o.hrB = clamp(((1.3 - tip(bang, 1)) / (1.3 - tip(BANGS[fem][bg], 0.01)) - 1) / 0.6, -0.7, 0.2); if ([6, 10, 18, 19].includes(bg)) o.hrB = Math.min(o.hrB, bg === 10 ? -0.3 : -0.45); }
    if (hair === 10) o.hrV = Math.min(o.hrV, 0.35); return o; };
  return { list: list.map((hair, i) => { const bg = i % 2 && B[1] !== undefined && !OWN[fem][hair] ? B[1] : B[0]; return { hair, bang: bg, ...fine(hair, bg) }; }), bangs: B, info: { top, mid, cheek, neck, low, full, wave, temple } };
}
// 사진에서 머리 모양을 읽는다. 앞을 가장 바로 본 사진을 쓴다. 돌려줌: { list, bangs, info, tone 머리빛, sign 재어 둔 것 } 또는 null
export async function readHair(finder, views, seen, poses, fem) {
  const turn = poses.map((p) => Math.abs(p.R[2])), i = turn.indexOf(Math.min(...turn)), v = views[i], F = frame(seen[i].pts), [n, f] = await finder.hair(v.wide ? [v.cv, v.wide.cv] : [v.cv]); if (!n) return null;
  const near = clean(n, F.at), far = f && clean(f, (x, y) => v.wide.move(F.at(x, y))), K = v.wide?.known || [0, 0, n.w, n.h], get = (x, y) => { const p = F.at(x, y); if (p[0] < K[0] || p[1] < K[1] || p[0] > K[2] || p[1] > K[3]) return NaN; return !blind && p[0] > 8 && p[1] > 8 && p[0] < n.w - 8 && p[1] < n.h - 8 ? read(near, p) : far ? read(far, v.wide.move(p)) : NaN; };
  // 가까이 잘라 낸 사진에서는 머리카락을 거의 못 찾았는데 넓은 사진에서는 찾았으면 넓은 쪽을 믿는다
  let blind = false; const full = (b) => { blind = b; let t = 0; for (let y = -1.1; y < 1; y += 0.1) for (let x = -1.6; x <= 1.6; x += 0.1) t += get(x, y) || 0; return t; }, close = full(false), wide = far ? full(true) : 0; blind = wide > 40 && close < 0.4 * wide;
  const sign = { bang: signBang(get, F.brow, F.top), back: signBack(get), wave: curl(v.cv, near, F), top: signTop(get) }; return { ...choose(sign, fem), tone: shade(v.cv, near), sign, cover: { view: i, at: (x, y) => { const q = read(near, [x, y]); return Number.isNaN(q) ? 0 : q; } } };
}
const BAR = ['hrV', 'hrL', 'hrW', 'hrB'];
// 고른 머리를 생김새의 막대로
export function dress(H, i) { const q = H.list[Math.min(i, H.list.length - 1)], o = { hair: q.hair, bang: q.bang, hrS: 0, hrH: 0, tip: 0, streak: 0, cTp: '', cSt: '' }; for (const k of BAR) o[k] = Math.round(ok(q[k]) * FINE) || 0; return o; }

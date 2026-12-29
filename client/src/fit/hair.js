// 사진의 머리 모양 읽기: 머리카락이 덮은 자리를 얼굴 크기에 맞춘 칸으로 옮겨, 우리 머리 열아홉 가지와 앞머리 열 가지를 똑같이 재어 둔 표(hairsign.js)와 견준다.
import { FINE } from '@shared/face.js';
import { BANGS, BACKS } from './hairsign.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN), lerp = (a, b, t) => a + (b - a) * t;
export const COLS = Array.from({ length: 13 }, (_, i) => (i - 6) * 0.16), ROWS = Array.from({ length: 10 }, (_, i) => 1.15 - i * 0.26);      // 이마: 얼굴 반 너비의 몫 × 눈썹(0)에서 이마 끝(1)
export const LINES = [-1.15, -0.85, -0.5, -0.15, 0.2, 0.5, 0.8, 1.1, 1.4, 1.75, 2.15, 2.6, 3.1], BINS = [[0.15, 0.6], [0.6, 1], [1, 1.3], [1.3, 1.7], [1.7, 2.3]];      // 둘레: 눈(0)에서 턱(1)까지의 몫 × 얼굴 반 너비의 몫
// get(x, y): 얼굴 가운데에서 옆으로 x(반 너비), 눈에서 아래로 y(눈에서 턱까지)인 자리의 머리카락인 정도. 사진 밖이면 NaN.  brow·top: 눈에서 눈썹과 이마 끝까지의 높이
const mean = (get, xs, ys) => avg(ys.flatMap((y) => xs.map((x) => get(x, y))).filter((v) => !Number.isNaN(v))), span = (a, b, n) => Array.from({ length: n }, (_, i) => a + ((b - a) * (i + 0.5)) / n);
export const signBang = (get, brow, top) => ROWS.map((v) => COLS.map((x) => { const at = (q) => (q >= 0 ? -(brow + (top - brow) * q) : -brow * (1 + q)); return mean(get, span(x - 0.08, x + 0.08, 3), [at(v + 0.1), at(v), at(v - 0.1)]); }));
export const signBack = (get) => LINES.map((y) => [-1, 1].map((s) => BINS.map(([a, b]) => mean(get, span(a * s, b * s, 5), span(y - 0.12, y + 0.12, 4)))));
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
// 재어 둔 것(이마 bang, 둘레 back, 굽이 wave)으로 우리 머리 모양을 고른다 → [{ hair, bang, 막대… }] 가까운 차례
export function choose({ bang, back, wave }, fem) {
  const mid = avg(bang.slice(2, 5).flatMap((r) => r.slice(4, 9)).filter((v) => !Number.isNaN(v))), cheek = part(back, [0.2, 0.8], [2]), neck = part(back, [1.1, 1.4], [1, 2, 3]), low = part(back, [1.75, 2.6], [0, 1, 2, 3]), full = part(back, [-0.5, 0.5], [3]), wavy = ok(wave) > 27, near = BACKS[fem].map((B, k) => [k, gap(back, B, (i, j) => (LINES[i] > 0 && j % 5 < 2 && LINES[i] < 1.2 ? 0.1 : 1))]).sort((a, b) => a[1] - b[1]).map((q) => q[0]);
  // 뒷머리: 어디까지 내려오는가로 크게 가르고, 그 안에서 둘레가 가까운 차례로
  const known = Number.isFinite(neck), fall = known ? neck : cheek * 0.9, deep = Number.isFinite(low) ? low : fall > 0.3 && cheek > 0.55 ? 0.3 : 0, L = part(back, [1.1, 2.6], [1, 2, 3], 0), R = part(back, [1.1, 2.6], [1, 2, 3], 1), one = Number.isFinite(low) && Math.max(L, R) > 0.3 && Math.min(L, R) < 0.08;
  const set = fall > 0.3 && deep > 0.12 ? (wavy ? [11, 16, 10] : one ? [13, 16, 2] : [2, 16, 9, 11]) : fall > 0.16 || cheek > (fem ? 0.5 : 0.62) ? (fem ? (wavy ? [17, 10, 11] : [4, 10, 2]) : wavy ? [10, 17, 16] : [10, 4, 16]) : fem ? (full > 0.3 || cheek > 0.25 ? [3, 17, 0, 12] : [12, 6, 3, 1]) : full > 0.45 ? [17, 0, 3] : [3, 0, 17];
  // 앞머리: 이마가 훤하면 가르거나 넘긴 것, 아니면 덮은 자리가 가까운 것
  const bare = !(mid > 0.14), temple = avg(bang.slice(2, 6).flatMap((r) => [r[1], r[2], r[10], r[11]]).filter((v) => !Number.isNaN(v))), loose = cheek > 0.42 || part(back, [-0.15, 0.2], [2]) > 0.7, B = bare ? (loose ? [2, 3, 9] : fem && !(temple > 0.3) ? [9, 3, 2] : [3, 9, 2]) : BANGS[fem].map((T, k) => [k, Math.min(gap(bang, T), gap(bang.map((r) => [...r].reverse()), T) + 0.01) + ({ 6: 0.035, 8: 0.02, 3: 0.06, 9: 0.06 }[k] || 0)]).sort((a, b) => a[1] - b[1]).map((q) => q[0]);
  if (bare && mid > 0.05) B.splice(1, 0, fem ? 4 : 7);                                 // 이마를 조금 덮은 듯도 하면 둘째로는 덮은 것을 내놓는다
  const list = set.concat(near.filter((k) => !set.includes(k) && k !== 5 && k !== 14 && k !== 15 && k !== 18 && k !== 7).slice(0, 1)), fine = (hair, bg) => {
    const T = BACKS[fem][hair], o = {}, thick = LINES.flatMap((y, i) => (y >= -0.9 && y <= 0.5 ? [0, 1].map((s) => back[i][s].slice(2).reduce((t, v, j) => t + (Number.isFinite(v) ? v - T[i][s][j + 2] / 100 : 0), 0)) : [])); o.hrV = clamp(ok(avg(thick)) * 0.9 + 0.2, -0.4, 0.8);
    // 끝나는 높이: 목 옆과 어깨 앞을 덮은 마지막 줄
    const end = (S, k) => { let e = -1; LINES.forEach((y, i) => { const v = avg(S[i].flatMap((q) => q.slice(1, 4)).map((x) => (x == null ? NaN : x * k)).filter((x) => !Number.isNaN(x))); if (v > 0.2) e = y; }); return e; }; if (Number.isFinite(low) && [2, 4, 10, 11, 13, 16].includes(hair)) o.hrL = clamp((end(back, 1) - end(T, 0.01)) * 0.45, -0.6, 0.7);
    if (Number.isFinite(wave)) o.hrW = hair === 11 ? clamp((wave - 34) / 20, -0.4, 0.7) : clamp((wave - 24) / 18, 0, hair === 10 ? 0.25 : 0.7);
    if (![3, 9].includes(bg)) { const tip = (S, k) => { const e = [4, 5, 6, 7, 8].map((c) => { let y = 1.15; for (let r = 0; r < ROWS.length; r++) if (S[r][c] * k > 0.45) y = ROWS[r]; else if (r > 1) break; return y; }); return avg(e); }; if (!bare) o.hrB = clamp(((1.3 - tip(bang, 1)) / (1.3 - tip(BANGS[fem][bg], 0.01)) - 1) / 0.6, -0.7, 0.2); }
    if (hair === 10) o.hrV = Math.min(o.hrV, 0.35); return o; };
  return { list: list.map((hair, i) => { const bg = i % 2 && B[1] !== undefined ? B[1] : B[0]; return { hair, bang: bg, ...fine(hair, bg) }; }), bangs: B, info: { mid, cheek, neck, low, full, wave } };
}
// 사진에서 머리 모양을 읽는다. 앞을 가장 바로 본 사진을 쓴다. 돌려줌: { list, bangs, info, tone 머리빛, sign 재어 둔 것 } 또는 null
export async function readHair(finder, views, seen, poses, fem) {
  const turn = poses.map((p) => Math.abs(p.R[2])), i = turn.indexOf(Math.min(...turn)), v = views[i], F = frame(seen[i].pts), [n, f] = await finder.hair(v.wide ? [v.cv, v.wide.cv] : [v.cv]); if (!n) return null;
  const near = clean(n, F.at), far = f && clean(f, (x, y) => v.wide.move(F.at(x, y))), K = v.wide?.known || [0, 0, n.w, n.h], get = (x, y) => { const p = F.at(x, y); if (p[0] < K[0] || p[1] < K[1] || p[0] > K[2] || p[1] > K[3]) return NaN; return p[0] > 8 && p[1] > 8 && p[0] < n.w - 8 && p[1] < n.h - 8 ? read(near, p) : far ? read(far, v.wide.move(p)) : NaN; };
  const sign = { bang: signBang(get, F.brow, F.top), back: signBack(get), wave: curl(v.cv, near, F) }; return { ...choose(sign, fem), tone: shade(v.cv, near), sign };
}
const BAR = ['hrV', 'hrL', 'hrW', 'hrB'];
// 고른 머리를 생김새의 막대로
export function dress(H, i) { const q = H.list[Math.min(i, H.list.length - 1)], o = { hair: q.hair, bang: q.bang, hrS: 0, hrH: 0, tip: 0, streak: 0, cTp: '', cSt: '' }; for (const k of BAR) o[k] = Math.round(ok(q[k]) * FINE) || 0; return o; }

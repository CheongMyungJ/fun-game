// 사진 속 얼굴 자리에 얼굴 바탕을 맞춘다: 고개의 방향과 막대의 값을 함께 풀어, 막대로 다시 만질 수 있는 생김새로 돌려준다.
//   막대는 저마다 가운데(그 인상의 첫 얼굴)로 돌아가려는 힘이 있어 사진에 보이지 않는 곳은 튀지 않는다. 막대로 모자란 것은 손끝 점(t…)이 조금씩 메운다.
import { FACE_PARTS, FINE } from '@shared/face.js';
import { headData, morphOf, rings, shapeHead } from './human.js';
import { BAR, LIMIT, rawWeights, realWeights } from './bars.js';
import { POINTS, RIM } from './points.js';
import { AVERAGE } from './habit.js';

// 막대마다 가운데에서 벗어나는 흔한 정도(-1 ~ 1 가운데 표준편차). 여기 없는 막대는 사진에서 풀지 않는다
const FREE = {
  rHw: 0.4, rHh: 0.4, rFt: 0.3, rSx: 0.25, rWs: 0.3, rSo: 0.25, fhW: 0.25, rFh: 0.2, rTm: 0.25, ckW: 0.35, ckY: 0.3, ckZ: 0.3, rKi: 0.3, xcheek: 0.35, chZ: 0.25, xjaw: 0.4, jwY: 0.3, rJc: 0.35, rJl: 0.35, xchin: 0.4, cnW: 0.4, rCt: 0.25, cnZ: 0.3, rPg: 0.25,
  xnose: 0.35, nsY: 0.4, rNx: 0.4, nsW: 0.4, rNf: 0.3, rNa: 0.3, nsU: 0.35, rNt: 0.3, nsT: 0.25, rNs: 0.25, rNr: 0.25, nbZ: 0.3, nbH: 0.25, rN1: 0.25, nbW: 0.3, xlipW: 0.4, mtY: 0.35, lpC: 0.35, lpZ: 0.25, rPl: 0.35, lpU: 0.4, rUc: 0.3, rUv: 0.2, rUw: 0.3, lpB: 0.3, lpL: 0.4, rLc: 0.3, rLw: 0.3,
  xeyeS: 0.4, eyW: 0.35, eyH: 0.4, xeyeT: 0.4, xeyeG: 0.4, xeyeY: 0.35, eyL: 0.3, eyP: 0.25, rE1: 0.3, rE2: 0.3, rE3: 0.3, rEa: 0.3, rEb: 0.3, rEc: 0.35, rEd: 0.35, yBr: 0.08, yEy: 0.1, yEs: 0.12, yCk: 0.1, yNo: 0.12, yMo: 0.12, yJw: 0.12,
};
const DEEP = 1 / 0.05 ** 2, NP = 8;                                       // 사진마다: 도는 쪽 셋, 크기, 자리 둘, 원근, 깊이의 자리
const TOUCHES = FACE_PARTS.filter((p) => p.group === 'touch').map((p) => p.id), HARD = 0.16;
// 표정은 얼굴에 새기지 않고 따로 푼다: [변형, 표정 점수(찾기 도구의) → [가운데, 벗어나는 정도]]. 웃는 사진이면 입가의 생김새는 덜 믿는다
const MOODS = [
  ['xBeam', (q) => [q.smile ? Math.min(q.smile * 1.6, 0.4 + 0.6 * q.smile) : 0, 0.03 + 0.25 * q.smile]], ['xSmile', (q) => [0, 0.05 + 0.3 * q.smile]], ['xRetr', (q) => [0, 0.04 + 0.3 * q.smile]], ['xOpen', (q) => [Math.max(0, q.jaw - 0.12 * q.smile) * 0.9, 0.04 + 0.4 * q.jaw + 0.12 * q.smile]], ['xGrin', (q) => [Math.max(0, q.up - 0.4 * q.smile) * 0.5, 0.04 + 0.4 * q.up + 0.15 * q.smile]],
  ['xSad', (q) => [q.frown * 0.6, 0.03 + 0.3 * q.frown]], ['xPurse', (q) => [q.funnel * 0.4, 0.03 + 0.3 * q.funnel]], ['xPress', (q) => [q.press * 0.4, 0.03 + 0.3 * q.press]],
  ['xSlitL', (q) => [q.squint * 0.4 + q.smile * 0.1, 0.05 + 0.3 * q.squint + 0.25 * q.smile]], ['xSlitR', (q) => [q.squint * 0.4 + q.smile * 0.1, 0.05 + 0.3 * q.squint + 0.25 * q.smile]], ['xWideL', (q) => [q.wide * 0.6, 0.03 + 0.3 * q.wide]], ['xWideR', (q) => [q.wide * 0.6, 0.03 + 0.3 * q.wide]],
];
const both = (m, n) => ((m?.[n + 'Left'] || 0) + (m?.[n + 'Right'] || 0)) / 2, over = (v, a) => Math.max(0, v - a) / (1 - a);
// 덤덤한 얼굴에서도 나오는 점수는 덜어 낸다
export const moodOf = (m) => ({ smile: over(both(m, 'mouthSmile'), 0.06), jaw: over(m?.jawOpen || 0, 0.05), up: over(both(m, 'mouthUpperUp'), 0.08), frown: over(both(m, 'mouthFrown'), 0.1), funnel: over(m?.mouthFunnel || 0, 0.15), press: over(both(m, 'mouthPress'), 0.15), squint: over(both(m, 'eyeSquint'), 0.45), wide: over(both(m, 'eyeWide'), 0.1) });
// 표정에 휘둘리는 막대
const SOFT = { xlipW: 0.85, mtY: 0.6, lpC: 0.9, lpU: 0.75, lpL: 0.75, rUc: 0.75, rUw: 0.75, rLc: 0.75, rLw: 0.75, rPl: 0.75, lpB: 0.75, lpZ: 0.6, xchin: 0.45, xcheek: 0.6, ckZ: 0.5, ckY: 0.4, chZ: 0.4, rNa: 0.5, nsW: 0.45, rNs: 0.5, rNt: 0.4, nsU: 0.4, xeyeS: 0.4, eyH: 0.7, eyL: 0.5, eyP: 0.5, rE1: 0.4, rE2: 0.4, rE3: 0.4 };
export const BROW_PTS = new Set([70, 63, 105, 66, 107, 46, 53, 52, 65, 55, 300, 293, 334, 296, 336, 276, 283, 282, 295, 285]);
const OVAL = new Set([10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109]);
const LIPS = new Set([61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185, 78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308, 415, 310, 311, 312, 13, 82, 81, 80, 191]), NOSE = new Set([1, 2, 4, 5, 6, 19, 45, 48, 64, 94, 97, 98, 102, 115, 122, 129, 131, 168, 188, 195, 196, 197, 219, 220, 237, 238, 239, 240, 241, 242, 275, 278, 294, 326, 327, 331, 344, 351, 358, 360, 412, 419, 439, 440, 457, 458, 459, 460, 461, 462, 3, 51, 134, 174, 198, 209, 217, 236, 248, 281, 363, 399, 420, 429, 437, 456]);

let C = null;
// 자리 목록: 번호, 섞는 정점, 무게
function points() {
  if (C) return C; const T = rings(), id = [], v = [], k = [], w = [];
  for (const [i, a, b, c, u, x, q] of POINTS) { id.push(i); v.push(a, b, c); k.push(1 - (u + x) / 100, u / 100, x / 100); const y = headData().base.f[a * 3 + 1]; w.push((q / 100) * (BROW_PTS.has(i) ? 0.05 : LIPS.has(i) ? 2.2 : NOSE.has(i) ? 1.3 : OVAL.has(i) ? (y > 0.6 ? 0.25 : 1.6) : y > 0.42 ? 0.25 : 0.8)); }
  for (const [i, l, at] of RIM) { const R = T.rays[l ? 'eyeL' : 'eyeR'], j = Math.floor(at / 100) % R.length, t = at / 100 - Math.floor(at / 100); id.push(i); v.push(R[j][2], R[(j + 1) % R.length][2], R[j][2]); k.push(1 - t, t, 0); w.push(4); }
  // even: 그림에서 다시 찾아 도구의 버릇을 지운 뒤에 쓰는 무게. 얼굴 가장자리도 믿을 수 있다
  const even = id.map((i, j) => (BROW_PTS.has(i) ? 0.02 : j >= POINTS.length ? 4 : LIPS.has(i) ? 2 : NOSE.has(i) ? 1.2 : OVAL.has(i) ? (headData().base.f[v[j * 3] * 3 + 1] > 0.5 ? 0.3 : 2.2) : headData().base.f[v[j * 3] * 3 + 1] > 0.42 ? 0.2 : 0.8));
  return (C = { id, v, k, w, even, n: id.length });
}
const sample = (fn) => { const { v, k, n } = points(), o = new Float64Array(n * 3); for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const q = v[i * 3 + j], s = k[i * 3 + j]; if (s) for (let m = 0; m < 3; m++) o[i * 3 + m] += fn(q * 3 + m) * s; } return o; };
const spread = (M) => { const f = new Map(); for (let a = 0; a < M.i.length; a++) for (let m = 0; m < 3; m++) f.set(M.i[a] * 3 + m, M.d[a * 3 + m] * M.s); return sample((i) => f.get(i) || 0); };

const rot = (w, R) => { const a = Math.hypot(...w); if (a < 1e-9) return R; const [x, y, z] = w.map((v) => v / a), c = Math.cos(a), s = Math.sin(a), t = 1 - c, Q = [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c], o = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o.push(Q[i * 3] * R[j] + Q[i * 3 + 1] * R[3 + j] + Q[i * 3 + 2] * R[6 + j]); return o; };
// 대칭 행렬 A x = b (촐레스키)
function solveSym(A, b, n) {
  for (let j = 0; j < n; j++) { let s = A[j * n + j]; for (let k = 0; k < j; k++) s -= A[j * n + k] ** 2; const d = Math.sqrt(Math.max(1e-12, s)); A[j * n + j] = d; for (let i = j + 1; i < n; i++) { let t = A[i * n + j]; for (let k = 0; k < j; k++) t -= A[i * n + k] * A[j * n + k]; A[i * n + j] = t / d; } }
  for (let i = 0; i < n; i++) { let s = b[i]; for (let k = 0; k < i; k++) s -= A[i * n + k] * b[k]; b[i] = s / A[i * n + i]; } for (let i = n - 1; i >= 0; i--) { let s = b[i]; for (let k = i + 1; k < n; k++) s -= A[k * n + i] * b[k]; b[i] = s / A[i * n + i]; }
  return b;
}
// 막대가 모두 가운데일 때의 자리: 찾기 도구가 아는 사람 얼굴의 평균(habit.js)에 남녀 차이의 절반을 더한다. 그래야 푼 막대가 '보통 얼굴에서 벗어난 만큼'이 된다
const bases = new Map();
export const spots = (fem) => ({ id: points().id, w: points().even, at: sample((i) => headData().base[fem ? 'f' : 'm'][i]) });
function kit(f) {
  const fem = f.sex === 1, key = fem ? 'f' : 'm'; if (bases.has(key)) return bases.get(key); const D = headData(), P = D.base[key], O = D.base[fem ? 'm' : 'f'], got = new Map(), own = sample((i) => P[i]), sex = sample((i) => O[i] - P[i]);
  const base = own.map((_, i) => AVERAGE[i] / 1e3 - sex[i] / 2), out = { base, sex, shift: base.map((v, i) => v - own[i]), of: (name) => { if (!got.has(name)) { const M = morphOf(name, fem); got.set(name, M ? spread(M) : null); } return got.get(name); } }; bases.set(key, out); return out;
}
// views: [{ pts: 478점 [x, y](px, 아래가 +), mood }],  f: 시작 얼굴(성별·인상·눈 모양…).  돌려줌: { v: { 막대: -1~1 }, poses, err(dm) }
export function solve(views, f, { rounds = 14, touch = true, start = null, keep = 1, even = false } = {}) {
  const Q = points(), K = kit(f), qw = even ? Q.even : Q.w, mid = [0, 1, 2].map((m) => { let s = 0; for (let i = 0; i < Q.n; i++) s += K.base[i * 3 + m]; return s / Q.n; }), far = K.base.map((v, i) => v - mid[i % 3]), size = far.reduce((s, v) => s + v * v, 0), ids = Object.keys(FREE), np = views.length * NP, nm = views.length * MOODS.length, ns = ids.length, nt = touch ? TOUCHES.length : 0, N = np + nm + ns + nt, X = new Float64Array(N), sig = new Float64Array(N), mean = new Float64Array(N), n = Q.n;
  const calm = Math.min(...views.map((V) => { const q = moodOf(V.mood); return Math.min(1, Math.max(q.smile, q.jaw * 1.2, q.up)); }));                                 // 여러 장이면 가장 덤덤한 사진을 따른다
  ids.forEach((id, i) => { sig[np + nm + i] = FREE[id] * keep * (1 - (SOFT[id] || 0) * calm); if (start?.v[id]) X[np + nm + i] = start.v[id]; }); for (let i = 0; i < nt; i++) { sig[np + nm + ns + i] = HARD * keep; X[np + nm + ns + i] = start?.v[TOUCHES[i]] || 0; }
  const W = views.map((V, vi) => { const at = V.pts, k = at[10].length > 2, c = [(at[33][0] + at[263][0]) / 2, (at[33][1] + at[263][1]) / 2], dn = [at[152][0] - at[10][0], at[152][1] - at[10][1]], s = Math.hypot(...dn) / 1.72, o = vi * NP;
    const q = moodOf(V.mood); MOODS.forEach(([, fn], i) => { const j = np + vi * MOODS.length + i, [m, d] = fn(q); mean[j] = X[j] = Math.min(1.5, m); sig[j] = d; });
    X[o + 3] = Math.log(s); X[o + 4] = c[0]; X[o + 5] = c[1] + s * 0.21; X[o + 6] = 0.07; const roll = Math.atan2(-dn[0], dn[1]), g = at[1], yaw = Math.asin(Math.max(-0.8, Math.min(0.8, ((g[0] - (at[234][0] + at[454][0]) / 2) * Math.cos(roll)) / (s * 0.8)))); let R = [1, 0, 0, 0, 1, 0, 0, 0, 1]; R = rot([0, yaw, 0], R); R = rot([0, 0, -roll], R); return { at, R }; });
  if (start?.poses) start.poses.forEach((p, i) => { W[i].R = p.R.slice(); [Math.log(p.s), p.tx, p.ty, p.k, p.tz].forEach((v, j) => { X[i * NP + 3 + j] = v; }); MOODS.forEach((_, j) => { X[np + i * MOODS.length + j] = p.mood[j]; }); });
  const amt = (id) => { const q = 'x' + id, a = ids.indexOf(id), b = ids.indexOf(q); return (a >= 0 ? X[np + nm + a] : 0) + (b >= 0 ? X[np + nm + b] * 1.25 : 0); };
  let err = 0, sum = 0;
  for (let it = 0; it < rounds; it++) {
    // 지금 막대로 만든 자리와, 막대를 조금 움직일 때 자리가 가는 쪽
    const raw = rawWeights(f, amt), V = K.base.slice(), J = new Array(N).fill(null), slope = {};
    for (const m in raw) { const L = LIMIT[m] || 1.25, w = Math.max(-L, Math.min(L, raw[m])), d = m === 'sex' ? K.sex : K.of(m + (w < 0 ? '-' : '+')), g = m === 'sex' ? 1 : w < 0 ? -1 : 1; slope[m] = [d, g]; if (d) for (let i = 0; i < V.length; i++) V[i] += d[i] * w * g; }
    ids.forEach((id, i) => { const j = np + nm + i, v = X[j], o = new Float64Array(n * 3), up = id[0] === 'x' ? 1.25 : 1; if (id === 'rSx') { const g = (f.sex === 1 ? 1 : -1) * ((v || 0.01) * (f.sex === 1 ? 1 : -1) > 0 ? 0.9 : 0.45); for (let q = 0; q < o.length; q++) o[q] = K.sex[q] * g; } else for (const [m, lo, hi] of BAR[id]) { const [d, g] = slope[m] || [K.of(m + '+'), 1]; if (!d) continue; const c = (v < 0 ? lo : v > 0 ? hi : (lo + hi) / 2) * up * g; for (let q = 0; q < o.length; q++) o[q] += d[q] * c; } J[j] = o; });
    for (let i = 0; i < nt; i++) { const j = np + nm + ns + i, d = K.of(TOUCHES[i]); J[j] = d; if (X[j]) for (let q = 0; q < V.length; q++) V[q] += d[q] * X[j]; }
    const A = new Float64Array(N * N), B = new Float64Array(N); err = 0; sum = 0;
    W.forEach((w, vi) => {
      const o = vi * NP, s = Math.exp(X[o + 3]), tx = X[o + 4], ty = X[o + 5], pk = X[o + 6], tz = X[o + 7], R = w.R, U = V.slice(); MOODS.forEach(([m], i) => { const j = np + vi * MOODS.length + i, d = K.of(m); J[j] = d; if (d && X[j]) for (let q = 0; q < U.length; q++) U[q] += d[q] * X[j]; });
      const act = []; for (let j = np + vi * MOODS.length; j < np + (vi + 1) * MOODS.length; j++) act.push(j); for (let j = np + nm; j < N; j++) act.push(j); const all = [...Array(NP).keys()].map((q) => o + q).concat(act), m = all.length, gx = new Float64Array(m), gy = new Float64Array(m), gz = new Float64Array(m);
      for (let i = 0; i < n; i++) {
        const a = U[i * 3], b = U[i * 3 + 1], c = U[i * 3 + 2], x = R[0] * a + R[1] * b + R[2] * c, y = R[3] * a + R[4] * b + R[5] * c, z = R[6] * a + R[7] * b + R[8] * c, p = 1 / (1 - pk * z), [ox, oy, oz = 0] = w.at[Q.id[i]], rz = z + tz + oz / s, wz = (DEEP * qw[i] * (Math.abs(rz) > 0.12 ? 0.12 / Math.abs(rz) : 1)) / 3.2, rx = (x * p + (tx - ox) / s), ry = (y * p - (ty - oy) / s), l = Math.hypot(rx, ry), wt = (qw[i] * (l > 0.05 ? 0.05 / l : 1)) / (0.007 * 0.007) / 3.2;
        err += qw[i] * l * l; sum += qw[i];
        // 미분: 도는 쪽(ω × X), 크기, 자리, 원근
        const px = x * p * p * pk, py = y * p * p * pk; gx[0] = -y * 0 + px * y; gy[0] = -z * p + py * y; gx[1] = z * p - px * x; gy[1] = -py * x; gx[2] = -y * p; gy[2] = x * p; gx[3] = -(tx - ox) / s; gy[3] = (ty - oy) / s; gx[4] = 1 / s; gy[4] = 0; gx[5] = 0; gy[5] = -1 / s; gx[6] = x * z * p * p; gy[6] = y * z * p * p; gz[0] = y; gz[1] = -x; gz[2] = gz[4] = gz[5] = gz[6] = 0; gz[3] = -oz / s; gz[7] = 1;
        for (let q = NP; q < m; q++) { const d = J[all[q]]; if (!d) { gx[q] = gy[q] = gz[q] = 0; continue; } const da = d[i * 3], db = d[i * 3 + 1], dc = d[i * 3 + 2]; if (!da && !db && !dc) { gx[q] = gy[q] = gz[q] = 0; continue; } const dx = R[0] * da + R[1] * db + R[2] * dc, dy = R[3] * da + R[4] * db + R[5] * dc, dz = R[6] * da + R[7] * db + R[8] * dc; gx[q] = dx * p + px * dz; gy[q] = dy * p + py * dz; gz[q] = dz; }
        for (let q = 0; q < m; q++) { const u = gx[q] * wt, v = gy[q] * wt, z2 = gz[q] * wz; if (!u && !v && !z2) continue; const Aq = all[q] * N; B[all[q]] -= u * rx + v * ry + z2 * rz; for (let r = 0; r <= q; r++) A[Aq + all[r]] += u * gx[r] + v * gy[r] + z2 * gz[r]; }
      }
      const kp = 1 / 0.03 ** 2; A[(o + 6) * N + o + 6] += kp; B[o + 6] -= kp * (pk - 0.07);
    });
    // 사진에서는 얼굴이 큰지 가까운지 알 수 없으므로 전체 크기는 첫 얼굴에 붙들어 둔다
    { const g = new Float64Array(N); let now = 0; for (let q = 0; q < V.length; q++) now += (V[q] - K.base[q]) * far[q]; now /= size; for (let j = np + nm; j < N; j++) { const d = J[j]; if (!d) continue; let s = 0; for (let q = 0; q < d.length; q++) s += d[q] * far[q]; g[j] = s / size; } const k = 1 / 0.012 ** 2; for (let a = np + nm; a < N; a++) { if (!g[a]) continue; B[a] -= k * g[a] * now; for (let b = np + nm; b <= a; b++) A[a * N + b] += k * g[a] * g[b]; } }
    for (let j = np; j < N; j++) { const k = 1 / sig[j] ** 2; A[j * N + j] += k; B[j] -= k * (X[j] - mean[j]); }
    for (let i = 0; i < N; i++) { A[i * N + i] *= 1.0005; for (let j = 0; j < i; j++) A[j * N + i] = A[i * N + j]; } solveSym(A, B, N);
    let big = 0; W.forEach((w, vi) => { const o = vi * NP; w.R = rot([B[o], B[o + 1], B[o + 2]], w.R); }); for (let j = 0; j < N; j++) { if (j < np && j % NP < 3) { big = Math.max(big, Math.abs(B[j])); continue; } X[j] += B[j]; if (j < np && j % NP === 6) X[j] = Math.max(0.045, Math.min(0.32, X[j])); if (j >= np + nm) { X[j] = Math.max(-1, Math.min(1, X[j])); big = Math.max(big, Math.abs(B[j])); } else if (j >= np) X[j] = Math.max(0, Math.min(1.6, X[j])); } if (it > 3 && big < 0.004) break;
  }
  const v = {}; ids.forEach((id, i) => { v[id] = X[np + nm + i]; }); for (let i = 0; i < nt; i++) v[TOUCHES[i]] = X[np + nm + ns + i];
  let cost = 0; for (let j = np + nm; j < N; j++) cost += (X[j] / sig[j]) ** 2;
  return { v, err: Math.sqrt(err / sum), cost, poses: W.map((w, i) => ({ R: w.R, s: Math.exp(X[i * NP + 3]), tx: X[i * NP + 4], ty: X[i * NP + 5], k: X[i * NP + 6], tz: X[i * NP + 7], mood: [...X.subarray(np + i * MOODS.length, np + (i + 1) * MOODS.length)] })) };
}
// 이 얼굴을 pose 로 보면 각 번호가 어디에 놓이는가(번호 → [x, y, z], dm, 위와 앞이 +)
export function predict(f, { R, k, mood }) {
  const Q = points(), P = shapeHead(f.sex === 1, realWeights(f)).P, out = new Map(), K = kit(f), V = sample((i) => P[i]).map((v, i) => v + K.shift[i]); if (mood) MOODS.forEach(([m], i) => { const d = K.of(m); if (d && mood[i]) for (let q = 0; q < V.length; q++) V[q] += d[q] * mood[i]; });
  for (let i = 0; i < Q.n; i++) { const a = V[i * 3], b = V[i * 3 + 1], c = V[i * 3 + 2], z = R[6] * a + R[7] * b + R[8] * c, p = 1 / (1 - k * z); out.set(Q.id[i], [(R[0] * a + R[1] * b + R[2] * c) * p, (R[3] * a + R[4] * b + R[5] * c) * p, z]); }
  return out;
}
// 그 표정을 짓게 하는 값
export const moodWeights = (mood) => ({ w: Object.fromEntries(MOODS.map(([m], i) => [m, mood?.[i] || 0]).filter(([, v]) => v > 0.02)), shut: [0, 0] });
// 푼 값을 얼굴에 적는다
export const wear = (f, v) => { const o = { ...f }; for (const id in v) o[id] = Math.max(-FINE, Math.min(FINE, Math.round(v[id] * FINE))) || 0; return o; };

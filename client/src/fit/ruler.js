// 사람 얼굴과 만화 얼굴을 한 자로 잰다. 얼굴 너비(눈높이)와 눈에서 턱까지의 길이를 잣대로 삼으므로, 눈이 큰 만화 얼굴에서도 "턱이 보통보다 얼마나 좁은가"를 똑같이 잴 수 있다.
//   사진에서 잰 값이 보통 사람에서 벗어난 만큼을 만화 얼굴의 보통에서 벗어난 만큼으로 바꾸어 과녁을 세우고(aim), 만화 얼굴을 막대로 고쳐 가며 다시 재어 그 과녁에 맞춘다(chase).
import { FINE, REACH, amount } from '@shared/face.js';
import { toonOf } from '../models/tooncustom.js';
import { pose, warper } from '../models/toonface.js';
import { toonData } from '../models/toondata.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
export const LEVELS = [0.22, 0.42, 0.6, 0.76, 0.9];                               // 눈높이(0)에서 턱끝(1)까지, 얼굴 너비를 재는 자리
// 꺾은선 L([x, y] 들) 위에서 가로가 x 인 곳의 높이
const riseAt = (L, x) => { for (let i = 1; i < L.length; i++) { const [a, b] = [L[i - 1], L[i]]; if ((a[0] <= x && b[0] >= x) || (a[0] >= x && b[0] <= x)) { const d = b[0] - a[0]; return Math.abs(d) < 1e-9 ? (a[1] + b[1]) / 2 : a[1] + ((b[1] - a[1]) * (x - a[0])) / d; } } return L.reduce((q, p) => (Math.abs(p[0] - x) < Math.abs(q[0] - x) ? p : q))[1]; };

// 눈 하나: 안쪽 꼬리 I, 바깥 꼬리 O, 위아래 눈꺼풀 점들. 안쪽에서 바깥쪽이 +가 되게 편 자리에서 잰다
function eyeOf(I, O, up, lo) {
  const s = Math.sign(O[0] - I[0]) || 1, dx = (O[0] - I[0]) * s, dy = O[1] - I[1], n = Math.hypot(dx, dy) || 1e-6, c = dx / n, k = dy / n, put = (p) => { const x = (p[0] - I[0]) * s, y = p[1] - I[1]; return [(x * c + y * k) / n, (y * c - x * k) / n]; };
  const U = [[0, 0], ...up.map(put), [1, 0]].sort((a, b) => a[0] - b[0]), D = [[0, 0], ...lo.map(put), [1, 0]].sort((a, b) => a[0] - b[0]), top = [0.25, 0.5, 0.75].map((x) => riseAt(U, x)), low = [0.25, 0.5, 0.75].map((x) => -riseAt(D, x)), open = Math.max(1e-3, Math.max(...top) + Math.max(...low));
  return { w: n, open, tilt: dy / dx, in: Math.abs(I[0]), y: (I[1] + O[1]) / 2, lean: (top[2] - top[0]) / open, dome: (top[1] - (top[0] + top[2]) / 2) / open, bag: low[1] / open, sag: (low[2] - low[0]) / open };
}
// 눈썹 하나: 안쪽 끝·가운데·바깥 끝의 가운데 줄, 굵기
const browOf = (a, m, b, t) => { const s = Math.sign(b[0] - a[0]) || 1; return { y: (a[1] + m[1] + b[1]) / 3, tilt: (b[1] - a[1]) / ((b[0] - a[0]) * s), arch: (m[1] - (a[1] + b[1]) / 2) / ((b[0] - a[0]) * s), in: Math.abs(a[0]), out: Math.abs(b[0]), t }; };
// 두 눈·눈썹과 테두리에서 얼굴의 비율로. half: 눈높이에서의 반 너비, chin: 턱끝, wide: LEVELS 마다의 반 너비
function sum(E, B, half, eyeY, chin, wide, nose, mouth) {
  const L = eyeY - chin, W = half * 2, e = (k) => avg(E.map((q) => q[k])), b = (k) => avg(B.map((q) => q[k])), o = {};
  o.tall = L / W; o.half = half; o.long = L; LEVELS.forEach((_, i) => { o['w' + i] = wide[i] / half; });
  o.eyeW = e('w') / W; o.eyeO = e('open'); o.eyeT = e('tilt'); o.eyeG = (e('in') * 2) / W; for (const k of ['lean', 'dome', 'bag', 'sag']) o[k] = e(k);
  o.noseY = (eyeY - nose[1]) / L; o.lipY = (eyeY - mouth.y) / L; o.lipW = (mouth.half * 2) / W; o.lipC = mouth.lift / W; o.lipT = mouth.fat;
  o.browY = (b('y') - eyeY) / L; o.browT = b('tilt'); o.browC = b('arch'); o.browG = (b('in') * 2) / W; o.browL = (b('out') - b('in')) / W; o.browK = b('t') / L;
  return o;
}

// ---- 사람: P(번호) → [x, y, z](고개를 바로 돌려놓은 자리, 위가 +)
const SIDES = [
  { o: 33, i: 133, up: [246, 161, 160, 159, 158, 157, 173], lo: [7, 163, 144, 145, 153, 154, 155], rim: [127, 234, 93, 132, 58, 172, 136, 150, 149, 176, 148, 152], hi: [107, 66, 105, 63, 70], un: [55, 65, 52, 53, 46], lip: 61 },
  { o: 263, i: 362, up: [466, 388, 387, 386, 385, 384, 398], lo: [249, 390, 373, 374, 380, 381, 382], rim: [356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152], hi: [336, 296, 334, 293, 300], un: [285, 295, 282, 283, 276], lip: 291 },
];
export const NEED = [...new Set(SIDES.flatMap((s) => [s.o, s.i, ...s.up, ...s.lo, ...s.rim, ...s.hi, ...s.un, s.lip]).concat(2, 13, 14, 0, 17, 168))];
export function ofFace(P) {
  const mid = (P(168)[0] + P(2)[0] + P(152)[0]) / 3, at = (i) => { const p = P(i); return [p[0] - mid, p[1]]; }, E = SIDES.map((s) => eyeOf(at(s.i), at(s.o), s.up.map(at), s.lo.map(at))), eyeY = avg(E.map((e) => e.y)), chin = at(152)[1];
  const B = SIDES.map((s) => { const M = s.hi.map((u, i) => [(at(u)[0] + at(s.un[i])[0]) / 2, (at(u)[1] + at(s.un[i])[1]) / 2]); return browOf(M[0], M[2], M[4], avg([1, 2, 3].map((i) => at(s.hi[i])[1] - at(s.un[i])[1]))); });
  const rim = SIDES.map((s) => s.rim.map(at)), wideAt = (y) => avg(rim.map((R) => Math.abs(riseAt(R.map(([x, v]) => [v, x]), y)))), half = wideAt(eyeY), line = (at(13)[1] + at(14)[1]) / 2, c = SIDES.map((s) => at(s.lip));
  return sum(E, B, half, eyeY, chin, LEVELS.map((t) => wideAt(eyeY + (chin - eyeY) * t)), at(2), { y: line, half: Math.abs(c[1][0] - c[0][0]) / 2, lift: (c[0][1] + c[1][1]) / 2 - line, fat: (at(0)[1] - at(13)[1] + at(14)[1] - at(17)[1]) / (eyeY - chin) });
}

// ---- 만화: 살갗의 뚫린 눈과 테두리, 눈썹 조각을 읽는다
const tools = new Map(), UV = 0.29, RIMN = 26;                                    // UV: 얼굴 그림 한 폭이 몇 m 인가
function tool(fem) {
  const q = fem ? 'f' : 'm'; if (tools.has(q)) return tools.get(q);
  const F = toonData().faces[q], P = F.pos, I = F.lv[0], id = new Map(), rep = [], E = new Map(), next = new Map();
  for (let i = 0; i < F.n; i++) { const k = [0, 1, 2].map((a) => Math.round(P[i * 3 + a] * 5e4)).join(); if (!id.has(k)) id.set(k, i); rep[i] = id.get(k); }
  for (let i = 0; i < I.length; i += 3) if (F.kind[I[i]] === 0) for (let j = 0; j < 3; j++) { const a = rep[I[i + j]], b = rep[I[i + ((j + 1) % 3)]]; if (a !== b) { const s = Math.min(a, b) + '_' + Math.max(a, b); E.set(s, (E.get(s) || 0) + 1); } }
  for (const [s, n] of E) if (n === 1) { const [a, b] = s.split('_').map(Number); for (const [x, y] of [[a, b], [b, a]]) (next.get(x) || next.set(x, []).get(x)).push(y); }
  // 구멍마다 도는 차례로. 눈은 옆(|x|)이 0.02 보다 바깥에 있는 둘이다
  const seen = new Set(), eyes = [];
  for (const s of next.keys()) { if (seen.has(s)) continue; const loop = []; let v = s; while (v !== undefined && !seen.has(v)) { seen.add(v); loop.push(v); v = next.get(v).find((n) => !seen.has(n)); } if (loop.length < 40 && loop.every((i) => Math.abs(P[i * 3]) > 0.02)) eyes.push(loop); }
  eyes.sort((a, b) => P[a[0] * 3] - P[b[0] * 3]);
  // 앞에서 본 테두리: 높이마다 가장 바깥에 있는 살갗의 모서리들
  const edges = [...E.keys()].map((s) => s.split('_').map(Number)).filter(([a, b]) => !F.ear[a] && !F.ear[b] && P[a * 3] * P[b * 3] > 0 && Math.min(P[a * 3 + 1], P[b * 3 + 1]) < 0.02), rim = new Set();
  const lo = Math.min(...Array.from({ length: F.n }, (_, i) => (F.kind[i] || Math.abs(P[i * 3]) > 0.02 || P[i * 3 + 2] < -0.03 ? 9 : P[i * 3 + 1])));
  for (let j = 0; j <= RIMN; j++) { const y = 0.012 + ((lo - 0.012) * j) / RIMN * 0.985; const cut = edges.map(([a, b]) => { const ya = P[a * 3 + 1], yb = P[b * 3 + 1]; if ((ya - y) * (yb - y) > 0 || ya === yb) return null; const t = (y - ya) / (yb - ya); return [Math.abs(P[a * 3] + (P[b * 3] - P[a * 3]) * t), a, b]; }).filter(Boolean), top = Math.max(...cut.map((c) => c[0])); for (const [x, a, b] of cut) if (x > top * 0.9) rim.add(a + '_' + b); }
  const chins = []; for (let i = 0; i < F.n; i++) if (!F.kind[i] && Math.abs(P[i * 3]) < 0.02 && P[i * 3 + 2] > -0.03 && P[i * 3 + 1] < lo + 0.012) chins.push(i);
  const brow = []; for (let i = 0; i < F.n; i++) if (F.kind[i] === 7 && P[i * 3] > 0) brow.push([i, F.uv[i * 2] > 0.5 ? 2 - F.uv[i * 2] * 2 : F.uv[i * 2] * 2, F.uv[i * 2 + 1]]);
  const out = { F, eyes, rim: [...rim].map((s) => s.split('_').map(Number)), chins, brow, use: [...new Set([...eyes.flat(), ...[...rim].flatMap((s) => s.split('_').map(Number)), ...chins, ...brow.map((b) => b[0])])], base: new Map() }; tools.set(q, out); return out;
}
// 작은 연립방정식(대칭) 풀기
export function solveBy(A, b) { const n = b.length, M = A.map((r, i) => [...r, b[i]]); for (let i = 0; i < n; i++) { let p = i; for (let j = i + 1; j < n; j++) if (Math.abs(M[j][i]) > Math.abs(M[p][i])) p = j; [M[i], M[p]] = [M[p], M[i]]; const d = M[i][i] || 1e-12; for (let j = 0; j < n; j++) if (j !== i) { const s = M[j][i] / d; if (s) for (let k = i; k <= n; k++) M[j][k] -= M[i][k] * s; } } return M.map((r, i) => r[n] / (r[i] || 1e-12)); }
const INK = { skin: '#f2cdb4', hair: '#2b2734', eye: '#4a3020' };
// f: 생김새, at: 막대가 가리키는 정도(-1 ~ 1, 없으면 f 그대로)
export function ofToon(f, at) {
  const T = tool(f.sex === 1), { F } = T, R = toonOf(f, INK, at), key = JSON.stringify(R.base), o = [0, 0, 0], go = warper(R.w, R.fem), Q = new Map(); let P = T.base.get(key); if (!P) { if (T.base.size > 40) T.base.clear(); T.base.set(key, (P = pose(F, R.base))); }
  for (const i of T.use) { go(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], F.kind[i], F.ear[i], o); Q.set(i, [o[0], o[1], o[2]]); } const spot = (x, y, z) => { go(x, y, z, 0, 0, o); return [o[0], o[1]]; };
  const E = T.eyes.map((L) => { const p = L.map((i) => Q.get(i)), i = p.reduce((a, b) => (Math.abs(b[0]) < Math.abs(a[0]) ? b : a)), u = p.reduce((a, b) => (Math.abs(b[0]) > Math.abs(a[0]) ? b : a)), line = (x) => i[1] + ((u[1] - i[1]) * (x - i[0])) / (u[0] - i[0]), rest = p.filter((q) => q !== i && q !== u); return eyeOf(i, u, rest.filter((q) => q[1] >= line(q[0])), rest.filter((q) => q[1] < line(q[0]))); });
  // 눈썹: 조각의 그림 자리를 얼굴 자리로 옮기는 일차식을 구해, 그려지는 줄을 옮긴다
  const N = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], X = [0, 0, 0], Y = [0, 0, 0]; for (const [i, u, v] of T.brow) { const p = Q.get(i), r = [1, u, v]; for (let a = 0; a < 3; a++) { for (let b = 0; b < 3; b++) N[a][b] += r[a] * r[b]; X[a] += r[a] * p[0]; Y[a] += r[a] * p[1]; } } const cx = solveBy(N, X), cy = solveBy(N, Y), K = R.look, half = 184 * K.bL, on = (u) => { const x = (268 + 0.35 * (184 - half) - half + half * 2 * u) / 512, y = (142 - Math.sin(Math.PI * Math.min(1, 0.25 + u * 0.85)) * K.bC + (u - 0.5) * K.bA) / 256; return [cx[0] + cx[1] * x + cx[2] * y, cy[0] + cy[1] * x + cy[2] * y]; };
  const a = on(0.97), m = on(0.5), z = on(0.03), B = [a[0] < z[0] ? browOf(a, m, z, (K.bT / 256) * Math.abs(cy[2])) : browOf(z, m, a, (K.bT / 256) * Math.abs(cy[2]))];
  const eyeY = avg(E.map((e) => e.y)), chin = Math.min(...T.chins.map((i) => Q.get(i)[1])), wideAt = (y) => { let top = 0; for (const [i, j] of T.rim) { const p = Q.get(i), q = Q.get(j); if ((p[1] - y) * (q[1] - y) > 0 || p[1] === q[1]) continue; top = Math.max(top, Math.abs(p[0] + ((q[0] - p[0]) * (y - p[1])) / (q[1] - p[1]))); } return top; };
  const my = f.sex === 1 ? -0.0622 : -0.0684, mh = K.mouthW * 0.86 * UV, c = spot(mh, my, 0.02), l = spot(0, my, 0.025), W = wideAt(eyeY);
  return sum(E, B, W, eyeY, chin, LEVELS.map((t) => wideAt(eyeY + (chin - eyeY) * t)), spot(0, -0.0385, 0.035), { y: l[1], half: c[0], lift: c[1] - l[1] + K.smile * 0.0098 * 0.4 * UV, fat: (K.lipU + K.lipL) / 2 });
}

// ---- 과녁: 보통 사람의 [가운데, 흩어진 정도](표본 여든두 장에서 잰 것). [남자, 여자]
export const USUAL = [
  { tall: [0.802, 0.036], w0: [0.989, 0.012], w1: [0.953, 0.022], w2: [0.885, 0.03], w3: [0.736, 0.038], w4: [0.486, 0.032], eyeW: [0.188, 0.01], eyeO: [0.306, 0.042], eyeT: [0.057, 0.037], eyeG: [0.233, 0.013], lean: [0.043, 0.036], dome: [0.144, 0.016], bag: [0.28, 0.07], sag: [0.18, 0.018], noseY: [0.4, 0.016], lipY: [0.605, 0.015], lipW: [0.352, 0.03], lipC: [0.003, 0.017], browY: [0.138, 0.02], browT: [-0.063, 0.028], browC: [0.128, 0.016], browG: [0.193, 0.014], browK: [0.0526, 0.015], lipT: [0.108, 0.021] },
  { tall: [0.785, 0.031], w0: [0.981, 0.009], w1: [0.936, 0.017], w2: [0.85, 0.024], w3: [0.706, 0.033], w4: [0.456, 0.031], eyeW: [0.203, 0.01], eyeO: [0.358, 0.04], eyeT: [0.092, 0.038], eyeG: [0.248, 0.013], lean: [0.055, 0.03], dome: [0.139, 0.013], bag: [0.283, 0.06], sag: [0.178, 0.018], noseY: [0.41, 0.015], lipY: [0.614, 0.013], lipW: [0.352, 0.035], lipC: [0.002, 0.018], browY: [0.17, 0.02], browT: [-0.042, 0.033], browC: [0.142, 0.014], browG: [0.2, 0.012], browK: [0.0451, 0.0155], lipT: [0.15, 0.036] },
];
// 만화 얼굴에서 한 사람 몫(표준편차 하나)이 옮겨지는 폭. 수가 하나면 비율을 그대로 따르는 데에 곱하는 값, [폭] 이면 그 폭 그대로.  둘째: 맞추는 힘
const STEP = {
  tall: [1.15, 1], w0: [1, 0.35], w1: [1.05, 0.6], w2: [1.15, 1], w3: [1.3, 1], w4: [1.5, 1], eyeW: [1.1, 0.8], eyeO: [1.15, 1.1], eyeT: [[0.062], 1.1], eyeG: [1.1, 0.9], lean: [[0.05], 0.5], dome: [[0.02], 0.3], bag: [[0.05], 0.35], sag: [[0.02], 0.2], noseY: [1.2, 0.4], lipY: [1.2, 0.5], lipW: [1.7, 0.9], lipC: [[0.009], 0.8], browY: [0.8, 0.8], browT: [[0.075], 1.1], browC: [[0.011], 0.8], browG: [1.2, 0.8], browK: [1.1, 1], lipT: [[0.34], 0.8],
};
// 푸는 막대와, 아끼는 정도(클수록 덜 움직인다)
const TURN = {
  xchin: 1, xjaw: 1, rJl: 1.4, jwY: 1.6, rJc: 1.4, cnW: 1, xcheek: 1, rFt: 1.6, ckW: 1.4, xeyeS: 1.6, eyW: 1, eyH: 1, xeyeT: 1, xeyeG: 1, xeyeY: 1.3, eyL: 1.4, rE1: 1.5, rE2: 2, rE3: 1.5, nsY: 1.2, mtY: 1.2, xlipW: 1, lpC: 1, bwY: 1, bwA: 1, bwC: 1, bwG: 1, bwT: 1, lpU: 1.1, lpL: 1.1,
};
export const HANDS = Object.keys(TURN);
// 보통 사람에 짝이 되는 만화 얼굴. 인상은 '맑은'에서 시작하되 눈을 조금 덜 키우고 눈썹을 진하게, 사내는 턱을 넓힌다: [얼마, 곱하기인가]
const calm = [{ browT: [0.17], browY: [0.29], browK: [1.6, 1], eyeO: [0.47], eyeW: [0.98, 1], w1: [1.01, 1], w2: [1.045, 1], w3: [1.14, 1], w4: [1.36, 1] }, { browT: [0.12], browK: [1.5, 1], eyeO: [0.75], w3: [1.03, 1], w4: [1.08, 1] }], plain = new Map();
export const bare = (f) => { const o = { ...f, imp: 1, head: 0, eye: 0, brow: 0, mouth: 0 }; for (const id of HANDS) o[id] = 0; return o; };
const still = () => 0;
function norm(f) { const s = f.sex === 1 ? 1 : 0; if (!plain.has(s)) { const o = ofToon({ sex: s, imp: 1, head: 0, eye: 0, brow: 0, mouth: 0 }, still); for (const k in calm[s]) { const [v, times] = calm[s][k]; o[k] = times ? o[k] * v : v; } plain.set(s, o); } return plain.get(s); }
// 사진에서 잰 값 now → 보통에서 벗어난 정도(표준편차 몇 개)
export const odds = (now, sex) => Object.fromEntries(Object.entries(USUAL[sex ? 1 : 0]).map(([k, [m, d]]) => [k, Number.isFinite(now[k]) ? clamp((now[k] - m) / d, -3, 3) : 0]));
// 벗어난 정도 z 를 만화 얼굴의 과녁으로. much: 닮음의 세기(1 이 보통), only: 부위마다 다른 세기
export function aim(z, f, much = 1, only = {}) {
  const B = norm(f), U = USUAL[f.sex === 1 ? 1 : 0], T = {}; for (const k in STEP) { const g = much * (only[k] ?? 1), soft = 2.6 * Math.tanh((z[k] * g) / 2.6), q = STEP[k][0]; T[k] = B[k] + soft * (Array.isArray(q) ? q[0] : (q * U[k][1] * B[k]) / U[k][0]); }
  return T;
}
const unitOf = (k, f) => { const q = STEP[k][0], s = f.sex === 1 ? 1 : 0; return Array.isArray(q) ? q[0] : (USUAL[s][k][1] * norm(f)[k]) / USUAL[s][k][0]; };
export const miss = (M, T, f, keys = Object.keys(STEP)) => { let c = 0; for (const k of keys) c += (((M[k] - T[k]) / unitOf(k, f)) * STEP[k][1]) ** 2; return c; };
// 만화 얼굴을 과녁에 맞춘다: 막대를 조금씩 움직여 보고, 다시 재고, 어긋난 만큼 고치기를 되풀이한다. 돌려줌: { v: { 막대: -1~1 }, was 처음 어긋남, now 마지막 어긋남 }
export function chase(f, T, { rounds = 6, hold = 0.55, start = null, keys: ks = Object.keys(STEP), ids = HANDS } = {}) {
  const n = ids.length, X = ids.map((id) => start?.[id] ?? 0), at = (Y) => { const o = {}; ids.forEach((id, i) => { o[id] = Y[i]; }); return (id) => o[id] ?? (o['x' + id] === undefined ? amount(f, id) : o['x' + id] * REACH); }, see = (Y) => { const M = ofToon(f, at(Y)); return ks.map((k) => ((M[k] - T[k]) / unitOf(k, f)) * STEP[k][1]); }, cost = (r, Y) => r.reduce((s, v) => s + v * v, 0) + Y.reduce((s, v, i) => s + (v * TURN[ids[i]] * hold) ** 2, 0);
  let r = see(X), c = cost(r, X); const was = r.reduce((s, v) => s + v * v, 0);
  for (let q = 0; q < rounds; q++) {
    const J = ids.map((_, i) => { const Y = [...X], d = X[i] > 0.6 ? -0.12 : 0.12; Y[i] += d; const s = see(Y); return s.map((v, m) => (v - r[m]) / d); }), A = ids.map((_, i) => ids.map((__, j) => J[i].reduce((s, v, m) => s + v * J[j][m], 0))), b = ids.map((_, i) => -J[i].reduce((s, v, m) => s + v * r[m], 0) - X[i] * (TURN[ids[i]] * hold) ** 2); for (let i = 0; i < n; i++) A[i][i] += (TURN[ids[i]] * hold) ** 2 + 0.02;
    const D = solveBy(A, b); let ok = false; for (const k of [1, 0.5, 0.2]) { const Y = X.map((x, i) => clamp(x + D[i] * k, -1, 1)), s = see(Y), e = cost(s, Y); if (e < c) { ok = c - e > c * 0.004; Y.forEach((y, i) => { X[i] = y; }); r = s; c = e; break; } } if (!ok) break;
  }
  return { v: Object.fromEntries(ids.map((id, i) => [id, X[i]])), was, now: r.reduce((s, v) => s + v * v, 0), cost: c };
}

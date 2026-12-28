// 닮게 빚는 얼굴 조립: 살갗·입안·이(자료) + 눈알 둘 + 속눈썹을 한 덩어리로 잇는다. 재질은 살결 전용(util.js 의 flesh)
import * as THREE from 'three';
import { headData, headIndex, headNormals } from './realhead.js';
import { layout, CELL } from './realskin.js';
import { makeToon } from './util.js';

const PI = Math.PI, clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const RINGS = 11, SEG = 22, CAP = 1.75, EN = RINGS * SEG + 1, LM = 18, LR = 4, LN = (LM + 1) * LR, LK = 2.3, KN = 28;       // 눈알: 앞쪽 뚜껑만. 속눈썹: 가로 18칸 세로 3칸
let W = null; const D0 = headData;
// 모양과 상관없이 늘 같은 것: 면 차례, 그림 자리, 윤기, 바탕 그늘
function frame() {
  if (W) return W;
  const D = headData(), T = layout(), n = D.n, ML = T.rays.lips.length, N = n + EN * 2 + LN * 2 + KN * 2 + ML * 2 + 1, idx = Array.from(headIndex()), uv = new Float32Array(N * 2), face = new Float32Array(N * 3); uv.set(T.px);
  for (let i = 0; i < D.quads[1] * 4; i++) { const v = D.idx[i], l = T.ring.lips[v], a = T.ring.eyeL[v], b = T.ring.eyeR[v], e = a >= 0 ? a : b, P = D.ref.f, y = P[v * 3 + 1], z = P[v * 3 + 2], x = Math.abs(P[v * 3]); face[v * 3] = T.inHead[v] ? Math.max(l >= 0 && l < 8 ? 0.7 * ss(7.6, 5.5, l) * ss(0.4, 3, l) : 0, e >= 0 && e < 4 ? 0.7 * ss(4, 2, e) : 0, 0.22 * Math.exp(-((x / 0.1) ** 2 + ((y + 0.17) / 0.12) ** 2)), 0.1 * Math.exp(-((x / 0.3) ** 2 + ((y - 0.5) / 0.25) ** 2))) : 0; }
  for (const k of ['eyeL', 'eyeR']) T.rays[k].forEach((r, i) => { if (i < T.rays[k].length / 2) for (let j = 0; j < 5; j++) face[r[j] * 3] = 0;          // 윗눈꺼풀 가장자리에는 윤기를 두지 않는다(짙은 선이 갈색으로 뜬다)
    if (i > 0 && i < T.rays[k].length / 2) for (let j = 1; j < 9; j++) face[r[j] * 3 + 2] = [0, 0, 0.7, 1, 1, 1, 0.8, 0.5, 0.2][j]; });
  const cap = [[0, 0]]; for (let r = 1; r <= RINGS; r++) for (let s = 0; s < SEG; s++) cap.push([(r / RINGS) ** 0.9 * CAP, (s / SEG) * PI * 2]);
  for (let e = 0; e < 2; e++) {
    const o = n + e * EN, c = e ? CELL.eyeR : CELL.eyeL;
    cap.forEach(([t, a], i) => { const q = 0.49 * Math.sin(Math.min(t, PI / 2)); uv[(o + i) * 2] = c[0] + c[2] * (0.5 + q * Math.cos(a)); uv[(o + i) * 2 + 1] = c[1] + c[2] * (0.5 - q * Math.sin(a)); face[(o + i) * 3 + 1] = 1; });
    const at = (r, s) => (r === 0 ? o : o + 1 + (r - 1) * SEG + (s % SEG)); for (let s = 0; s < SEG; s++) { idx.push(o, at(1, s), at(1, s + 1)); for (let r = 1; r < RINGS; r++) idx.push(at(r, s), at(r + 1, s), at(r + 1, s + 1), at(r, s), at(r + 1, s + 1), at(r, s + 1)); }
    const q = n + EN * 2 + e * LN, l = CELL.lash; for (let i = 0; i <= LM; i++) for (let j = 0; j < LR; j++) { const v = q + i * LR + j; uv[v * 2] = l[0] + l[2] * (i / LM); uv[v * 2 + 1] = l[1] + l[3] * (1 - j / (LR - 1)); }
    for (let i = 0; i < LM; i++) for (let j = 0; j < LR - 1; j++) { const a = q + i * LR + j, b = a + LR; idx.push(a, b, b + 1, a, b + 1, a + 1, a, b + 1, b, a, a + 1, b + 1); }
    // 눈꺼풀 안쪽에서 눈알까지 메우는 살
    const k0 = n + EN * 2 + LN * 2 + e * KN, lp = D.loops[e ? 'eyeR' : 'eyeL']; for (let i = 0; i < KN; i++) { const a = lp[i], b = lp[(i + 1) % KN], v = k0 + i, w = k0 + ((i + 1) % KN); uv[v * 2] = CELL.lid[0]; uv[v * 2 + 1] = CELL.lid[1]; idx.push(a, b, w, a, w, v, a, w, b, a, v, w); }
  }
  // 입안 막: 입술 안쪽 고리에서 뒤로 물러나 닫히는 어두운 자루. 활짝 웃어도 입꼬리 뒤가 비치지 않는다
  const m0 = N - ML * 2 - 1, sack = []; for (let i = 0; i < ML; i++) { const a = T.rays.lips[i][0], b = T.rays.lips[(i + 1) % ML][0], p = m0 + i, q = m0 + ((i + 1) % ML), r = p + ML, s = q + ML; for (const [x, y, z] of [[a, b, q], [a, q, p], [p, q, s], [p, s, r], [r, s, N - 1]]) sack.push(x, y, z, x, z, y); } for (let i = m0; i < N; i++) { uv[i * 2] = CELL.mouth[0] + 0.03; uv[i * 2 + 1] = CELL.mouth[1] + 0.03; } idx.push(...sack);
  // 멀리서 볼 때: 살은 자료의 성긴 면, 눈알은 고리와 칸을 건너뛴다. 가운데 것은 속눈썹까지, 가장 성긴 것은 눈알만
  const lows = D.low.map((l, m) => {
    const out = Array.from(l), rs = m ? [4, 11] : [2, 4, 7, 11], st = m ? 2 : 1; for (let e = 0; e < 2; e++) { const o = n + e * EN, at = (r, s) => o + 1 + (r - 1) * SEG + (s % SEG); for (let s = 0; s < SEG; s += st) { out.push(o, at(rs[0], s), at(rs[0], s + st)); for (let r = 1; r < rs.length; r++) out.push(at(rs[r - 1], s), at(rs[r], s), at(rs[r], s + st), at(rs[r - 1], s), at(rs[r], s + st), at(rs[r - 1], s + st)); } }
    if (!m) { const a = headIndex().length + EN * 0, eye = SEG * 3 + (RINGS - 1) * SEG * 6, per = eye + LM * (LR - 1) * 12 + KN * 12; for (let e = 0; e < 2; e++) out.push(...idx.slice(a + e * per + eye, a + (e + 1) * per)); out.push(...sack); }
    return new THREE.BufferAttribute(Uint16Array.from(out), 1);
  });
  return (W = { n, N, uv, face, cap, idx: Uint16Array.from(idx), uvA: new THREE.BufferAttribute(uv, 2), faceA: new THREE.BufferAttribute(face, 3), levels: [new THREE.BufferAttribute(Uint16Array.from(idx), 1), ...lows] });
}
// 가까이에서 보는 얼굴은 살의 면을 넷으로 쪼갠다. 변의 가운데 점은 두 끝의 법선을 따라 굽은 자리에 두므로 윤곽이 둥글게 이어진다(본디 정점의 번호와 자리는 그대로다)
let FF = null;
export function fineFrame() {
  if (FF) return FF; const F = frame(), D = headData(), Q = D.quads[2], mid = new Map(), E = [], idx = [], C = [], q = D.idx, of = (a, b) => { const k = a < b ? a * 65536 + b : b * 65536 + a; let v = mid.get(k); if (v === undefined) { v = E.length; mid.set(k, v); E.push([a, b]); } return v; };
  for (let i = 0; i < Q; i++) { const v = [0, 1, 2, 3].map((j) => q[i * 4 + j]); C.push([...v, ...v.map((a, j) => of(a, v[(j + 1) % 4]))]); } const n1 = F.N + E.length, N = n1 + Q;
  C.forEach((c, i) => { const m = n1 + i; for (let j = 0; j < 4; j++) { const a = c[j], b = F.N + c[4 + j], d = F.N + c[4 + ((j + 3) % 4)]; idx.push(a, b, m, a, m, d); } }); for (let i = Q * 6; i < F.idx.length; i++) idx.push(F.idx[i]);
  const edge = Uint16Array.from(E.flat()), cell = Uint16Array.from(C.flat()); FF = { N, n1, edge, cell, M: E.length, Q };
  FF.uvA = new THREE.BufferAttribute(grow(new Float32Array(N * 2), F.uv, 2), 2); FF.faceA = new THREE.BufferAttribute(grow(new Float32Array(N * 3), F.face, 3), 3); FF.levels = [new THREE.BufferAttribute(Uint16Array.from(idx), 1), ...F.levels.slice(1)]; return FF;
}
// 새 점의 값 = 둘레 점의 가운데
export function grow(out, from, k) {
  const F = frame(), { edge, cell, M, Q, n1 } = FF; if (from) out.set(from.length > F.N * k ? from.subarray(0, F.N * k) : from);
  for (let i = 0; i < M; i++) for (let m = 0; m < k; m++) out[(F.N + i) * k + m] = (out[edge[i * 2] * k + m] + out[edge[i * 2 + 1] * k + m]) / 2;
  for (let i = 0; i < Q; i++) for (let m = 0; m < k; m++) out[(n1 + i) * k + m] = (out[cell[i * 8] * k + m] + out[cell[i * 8 + 1] * k + m] + out[cell[i * 8 + 2] * k + m] + out[cell[i * 8 + 3] * k + m]) / 4;
  return out;
}
export function growSkin(P, N) {
  const F = frame(), { edge, cell, M, Q, n1 } = FF, n0 = F.N;
  for (let i = 0; i < M; i++) {
    const a = edge[i * 2] * 3, b = edge[i * 2 + 1] * 3, o = (n0 + i) * 3, x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], wa = x * N[a] + y * N[a + 1] + z * N[a + 2], wb = -(x * N[b] + y * N[b + 1] + z * N[b + 2]); let dx = -(wa * N[a] + wb * N[b]) / 8, dy = -(wa * N[a + 1] + wb * N[b + 1]) / 8, dz = -(wa * N[a + 2] + wb * N[b + 2]) / 8;
    const l = Math.hypot(dx, dy, dz), top = Math.hypot(x, y, z) * 0.12; if (l > top) { dx *= top / l; dy *= top / l; dz *= top / l; } P[o] = (P[a] + P[b]) / 2 + dx; P[o + 1] = (P[a + 1] + P[b + 1]) / 2 + dy; P[o + 2] = (P[a + 2] + P[b + 2]) / 2 + dz;
    const nx = N[a] + N[b], ny = N[a + 1] + N[b + 1], nz = N[a + 2] + N[b + 2], h = Math.hypot(nx, ny, nz) || 1; N[o] = nx / h; N[o + 1] = ny / h; N[o + 2] = nz / h;
  }
  for (let i = 0; i < Q; i++) { const o = (n1 + i) * 3, c = i * 8; let nx = 0, ny = 0, nz = 0; for (let m = 0; m < 3; m++) { let s = 0, e = 0; for (let j = 0; j < 4; j++) { s += P[cell[c + j] * 3 + m]; e += P[(n0 + cell[c + 4 + j]) * 3 + m]; } P[o + m] = s / 4 + ((e - s) / 4) * 1.8; } for (let j = 0; j < 4; j++) { const v = cell[c + j] * 3; nx += N[v]; ny += N[v + 1]; nz += N[v + 2]; } const h = Math.hypot(nx, ny, nz) || 1; N[o] = nx / h; N[o + 1] = ny / h; N[o + 2] = nz / h; }
}
// 다문 입: 위아래 입술 안쪽 고리의 틈을 메운다. 벌린 표정은 이 위에 더한다
let PAIRS = null;
function lipPairs() {
  if (PAIRS) return PAIRS; const R = layout().rays.lips, m = R.length, B = headData().ref.f, x = (i) => B[R[i][0] * 3], y = (i) => B[R[i][5] * 3 + 1]; let best = 1e9, s = 0; for (let q = 0; q < m; q++) { let e = 0; for (let i = 0; i < m; i++) e += Math.abs(x(i) - x((q - i + m) % m)); if (e < best) { best = e; s = q; } }
  PAIRS = []; for (let i = 0; i < m; i++) { const j = (s - i + m) % m; if (i !== j && y(i) > y(j)) PAIRS.push([i, j]); } return PAIRS;
}
export function seal(P, k = 1) {
  const R = layout().rays.lips, m = R.length, F = [1, 1, 0.82, 0.55, 0.3, 0.12];
  for (const [i, j] of lipPairs()) { const a = R[i], b = R[j], ya = Math.min(P[a[0] * 3 + 1], P[a[1] * 3 + 1], P[a[2] * 3 + 1]), yb = Math.max(P[b[0] * 3 + 1], P[b[1] * 3 + 1], P[b[2] * 3 + 1]), gap = (ya - yb + 0.013) * k; if (gap <= 0) continue; F.forEach((f, j) => { P[a[j] * 3 + 1] -= gap * 0.5 * f; P[b[j] * 3 + 1] += gap * 0.5 * f; }); }
}
// 입안의 살은 입술에서 멀수록 안쪽으로 모은다. 그대로 두면 활짝 웃을 때 볼을 뚫고 나온다
let CAVE = null;
function cave() {
  if (CAVE) return CAVE; const D = D0(), d = new Int8Array(D.n).fill(99), Q = []; for (let i = 0; i < D.quads[1] * 4; i++) if (!D.kind[D.idx[i]]) d[D.idx[i]] = 0;
  for (let q = 0; q < D.quads[2]; q++) Q.push([0, 1, 2, 3].map((j) => D.idx[q * 4 + j])); for (let k = 1; k < 12; k++) { let on = false; for (const q of Q) if (q.some((v) => d[v] === k - 1)) for (const v of q) if (d[v] === 99) { d[v] = k; on = true; } if (!on) break; }
  CAVE = []; for (let v = 0; v < D.n; v++) if (D.kind[v] === 1 && d[v] > 0) CAVE.push([v, Math.min(1, d[v] / 3)]); return CAVE;
}
// 이: 만화처럼 앞쪽 윗니만 보인다. 아랫니와 어금니는 볼 안쪽 살에 박혀 조각나 보이므로 머릿속에 접어 넣는다
let TEETH = null; const LIPTOP = () => layout().rays.lips[0][3];
function teeth() {
  if (TEETH) return TEETH; const D = D0(), up = new Map(), W = D.weld, find = (a) => { while (up.has(a) && up.get(a) !== a) a = up.get(a); return a; }, all = new Set();
  for (let i = D.quads[2] * 4; i < D.quads[3] * 4; i += 4) { const f = [0, 1, 2, 3].map((k) => D.idx[i + k]); f.forEach((v) => all.add(v)); const a = find(W[f[0]]); up.set(a, a); for (const v of f) { const b = find(W[v]); up.set(b, a); } }
  const box = new Map(); for (const v of all) { const r = find(W[v]), b = box.get(r) || [0, 0, 0]; b[0]++; b[1] += D.ref.f[v * 3 + 1]; b[2] += D.ref.f[v * 3 + 2]; box.set(r, b); }
  TEETH = [...all].map((v) => { const b = box.get(find(W[v])); return [v, b[1] / b[0] > -0.4 && b[2] / b[0] > 0.1]; }); return TEETH;
}
// 머리 정점 P 와 눈알 eye 로 전체 정점과 법선을 채운다. o: { lash 길이, open 이미 다문 입에 표정을 더한 것 }
export function fillFace(P, eye, o, pos, nor) {
  const { n, cap } = frame(), T = layout(); if (!o.open) seal(P); const hn = headNormals(P); pos.set(P); nor.set(hn); for (const [v, k] of cave()) { pos[v * 3] *= 1 - 0.32 * k; pos[v * 3 + 2] -= 0.06 * k; }
  if (o.calm !== 0) calmLids(P, eye, nor, 0.88 * (o.calm ?? 1));
  for (const [v, keep] of teeth()) { const q = v * 3; if (!keep) { pos[q] = 0; pos[q + 1] = P[LIPTOP() * 3 + 1] + 0.12; pos[q + 2] = -0.1; continue; } pos[q] *= 0.8; pos[q + 1] -= 0.045; pos[q + 2] -= 0.05; nor[q] *= 0.25; nor[q + 1] = 0.3; nor[q + 2] = 0.9; }          // 윗니만, 조금 안쪽에 모아 입술 아래로 조금 내려오게
  { const R = T.rays.lips, M = R.length, m0 = n + EN * 2 + LN * 2 + KN * 2, c = [0, 0, 0]; for (const r of R) for (let m = 0; m < 3; m++) c[m] += P[r[0] * 3 + m] / M;
    for (let i = 0; i < M; i++) { const a = R[i][0] * 3; [[0.8, 0.035], [0.6, 0.3]].forEach(([k, back], j) => { const v = (m0 + j * M + i) * 3; pos[v] = c[0] + (P[a] - c[0]) * k; pos[v + 1] = c[1] + (P[a + 1] - c[1]) * k; pos[v + 2] = P[a + 2] - back; nor[v] = 0; nor[v + 1] = 0; nor[v + 2] = 1; }); }
    const v = (m0 + M * 2) * 3; pos[v] = c[0]; pos[v + 1] = c[1]; pos[v + 2] = c[2] - 0.34; nor[v] = 0; nor[v + 1] = 0; nor[v + 2] = 1; }
  for (let e = 0; e < 2; e++) {
    const [x, y, z, r] = eye.slice(e * 4, e * 4 + 4), b = n + e * EN;
    cap.forEach(([t, a], i) => { const nx = Math.sin(t) * Math.cos(a), ny = Math.sin(t) * Math.sin(a), nz = Math.cos(t), k = r * (1 + 0.035 * ss(0.62, 0.2, t)), v = (b + i) * 3; pos[v] = x + nx * k; pos[v + 1] = y + ny * k; pos[v + 2] = z + nz * k; nor[v] = nx; nor[v + 1] = ny; nor[v + 2] = nz; });
    { const lp = T.rays[e ? 'eyeR' : 'eyeL'], k0 = n + EN * 2 + LN * 2 + e * KN; for (let i = 0; i < KN; i++) { const a = lp[i][0] * 3, d = [P[a] - x, P[a + 1] - y, P[a + 2] - z], l = Math.hypot(...d) || 1, v = (k0 + i) * 3; for (let m = 0; m < 3; m++) { pos[v + m] = [x, y, z][m] + (d[m] / l) * r * 0.96; nor[v + m] = hn[a + m]; } } }
    // 속눈썹: 눈꺼풀 가장자리에서 앞으로 나와 위로 말린다
    const name = e ? 'eyeR' : 'eyeL', rays = T.rays[name], sd = e ? -1 : 1, q = n + EN * 2 + e * LN, half = rays.length / 2, len = 0.075 * (0.4 + (o.lash ?? 0.6)), rim = (u) => { const f = u * (half - 1), i = Math.min(half - 2, f | 0), w = f - i, g = (j) => { const a = rays[j][1] * 3, c = rays[j][2] * 3, k = 0.1; return [0, 1, 2].map((m) => lerp(P[a + m], P[c + m], k)); }, A = g(i), B = g(i + 1); return A.map((v, m) => lerp(v, B[m], w)); };
    for (let i = 0; i <= LM; i++) {
      const u = i / LM, p = rim(0.01 + u * 0.93), up = P[rays[Math.round(u * (half - 1))][6] * 3 + 1] - eye[e * 4 + 1], d = [p[0] - x, p[1] - y, p[2] - z], l = Math.hypot(...d) || 1, shut = ss(0.05, -0.05, p[1] - y), side = lerp(0.55, -0.35, u) * sd;
      for (let j = 0; j < LR; j++) { const t = j / (LR - 1), v = (q + i * LR + j) * 3, fw = t * (1 - 0.25 * t), hi = lerp(0.3 * t + 0.36 * t * t, -0.7 * t + 0.12 * t * t, shut); pos[v] = p[0] + (d[0] / l * 0.3 * fw + side * (0.7 * t + 0.5 * t * t)) * len; pos[v + 1] = p[1] + hi * len; pos[v + 2] = p[2] + 0.003 + shut * (0.006 + 0.022 * t) + (0.62 * fw) * len; nor[v] = 0; nor[v + 1] = 0.35; nor[v + 2] = 0.93; }
    }
  }
}
// 눈 밑의 겹주름은 가까이에서 그늘로 도드라져 지쳐 보인다. 모양은 두고 빛을 받는 방향만 눈알에서 볼로 매끈하게 잇는다. k: 세기(눈 밑 그늘을 올린 얼굴은 그만큼 덜)
const CALM = [0, 0.5, 0.85, 1, 1, 1, 0.95, 0.8, 0.55, 0.25], calmAt = (i, n) => { const t = (i - n / 2) / (n / 2); return Math.min(1, 0.35 + 2.4 * Math.min(t, 1 - t)); };
function calmLids(P, eye, nor, k) {
  const T = layout(); for (let e = 0; e < 2; e++) { const R = T.rays[e ? 'eyeR' : 'eyeL'], n = R.length, c = eye.slice(e * 4, e * 4 + 3), seen = new Set();
    for (let i = n / 2; i <= n; i++) { const r = R[i % n], a = r[1] * 3, b = r[10] * 3, A = [0, 1, 2].map((m) => P[a + m] - c[m]), l = Math.hypot(...A) || 1; for (let j = 1; j < 10; j++) { const v = r[j]; if (seen.has(v)) continue; seen.add(v); const t = ss(0, 1, j / 10), w = CALM[j] * k * calmAt(i, n), N = [0, 1, 2].map((m) => lerp(nor[v * 3 + m], lerp(A[m] / l, nor[b + m], t), w)), h = Math.hypot(...N) || 1; for (let m = 0; m < 3; m++) nor[v * 3 + m] = N[m] / h; } } }
}
// 정점 색 = 그늘(막힌 곳은 붉고 어둡게). 눈알은 윗눈꺼풀 아래가 그늘진다
function shadeColors(fem, tint) {
  const { n, N, cap } = frame(), D = headData(), A = D.ao[fem ? 'f' : 'm'], c = new Float32Array(N * 3).fill(1), k = tint || [0.34, 0.1, 0.075];
  for (let i = 0; i < n; i++) { const a = D.kind[i] === 2 ? lerp(0.5, 0.94, ss(-0.05, 0.26, D.ref.f[i * 3 + 2])) : D.kind[i] ? 0.28 : clamp((A[i] / 255 - 0.12) / 0.8) ** 0.85; for (let j = 0; j < 3; j++) c[i * 3 + j] = lerp(k[j], 1, a); }
  for (let i = n + EN * 2 + LN * 2 + KN * 2; i < N; i++) for (let j = 0; j < 3; j++) c[i * 3 + j] = lerp(k[j], 1, 0.2);
  { const R0 = layout().rays; for (const q of ['eyeL', 'eyeR']) { const R = R0[q], m = R.length; for (let i = m / 2; i <= m; i++) { const r = R[i % m]; for (let j = 1; j < 10; j++) { const w = CALM[j] * 0.8 * calmAt(i, m), v = r[j] * 3, b = r[10] * 3; for (let h = 0; h < 3; h++) c[v + h] = lerp(c[v + h], Math.max(c[v + h], c[b + h]), w); } } } }
  for (let e = 0; e < 2; e++) cap.forEach(([t, a], i) => { const y = Math.sin(t) * Math.sin(a), x = Math.abs(Math.sin(t) * Math.cos(a)), s = lerp(1, 0.3, ss(-0.05, 0.42, y)) * lerp(1, 0.72, ss(0.55, 0.95, x)) * lerp(1, 0.85, ss(-0.25, -0.6, y)), v = (n + e * EN + i) * 3; c[v] = s; c[v + 1] = s * lerp(0.94, 1, s); c[v + 2] = s * lerp(0.94, 1, s); });
  return c;
}
export function faceGeometry(P, eye, o) {
  const F = frame(), g = new THREE.BufferGeometry(), pos = new Float32Array(F.N * 3), nor = new Float32Array(F.N * 3); fillFace(P, eye, o, pos, nor);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(F.uv, 2)); g.setAttribute('aFace', new THREE.BufferAttribute(F.face, 3)); g.setAttribute('color', new THREE.BufferAttribute(shadeColors(o.fem), 3)); g.setIndex(new THREE.BufferAttribute(F.idx, 1)); return g;
}
export const fleshMaterial = (map) => makeToon({ wx: false, flesh: true, rim: 0.07, map, alphaTest: 0.32 });

// ------------------------------------------------------------------ 몸에 얹기
export const DM = 0.116, MID = [0, 0.3, -0.08];                       // 자료의 1dm 가 게임에서 몇 m 인가, 게임의 머리 중심(hc)에 놓일 자료의 자리
const NA = 48, NE = 33;
// 옛 두상의 고도(도) → 실제 머리의 고도. 머리카락과 모자는 옛 두상의 각도로 지었으므로 눈썹·이마선이 맞게 옮긴다
const EL = [[-90, -90], [-62, -66], [-40, -40], [-12, -5], [0, 7], [33, 35], [60, 60], [90, 90]], warp = (e) => { let i = 0; while (i < EL.length - 2 && e > EL[i + 1][0]) i++; const [a, b] = EL[i], [c, d] = EL[i + 1]; return b + ((d - b) * (e - a)) / (c - a); };
// 방향마다 머리통까지의 거리(귀와 목은 뺀다). skull.js 의 shapeAt 이 읽는다
export function skullMap(P, R) {
  const D = headData(), T = layout(), B = D.ref.f, M = new Float32Array(NA * NE).fill(-1), q = D.idx, dir = (v) => { const x = P[v * 3] - MID[0], y = P[v * 3 + 1] - MID[1], z = P[v * 3 + 2] - MID[2], r = Math.hypot(x, y, z); return [(Math.atan2(x, z) / (PI * 2)) * NA, (Math.asin(clamp(y / r, -1, 1)) / PI + 0.5) * (NE - 1), r]; };
  T.bare ||= Uint8Array.from({ length: D.n }, (_, v) => { const x = Math.abs(B[v * 3]), y = B[v * 3 + 1], z = B[v * 3 + 2]; return T.inHead[v] && !(x > 0.725 && y > -0.42 && y < 0.38 && z > -0.72 && z < 0.12) && y > -0.93 && T.ring.lips[v] !== 0 ? 1 : 0; });
  for (let i = 0; i < D.quads[0] * 4; i += 4) {
    const f = [q[i], q[i + 1], q[i + 2], q[i + 3]]; if (f.some((v) => !T.bare[v])) continue; const c = f.map(dir), a0 = c[0][0]; for (const p of c) { if (p[0] - a0 > NA / 2) p[0] -= NA; if (p[0] - a0 < -NA / 2) p[0] += NA; }
    for (const [a, b, d] of [[c[0], c[1], c[2]], [c[0], c[2], c[3]]]) { const den = (b[1] - d[1]) * (a[0] - d[0]) + (d[0] - b[0]) * (a[1] - d[1]); if (Math.abs(den) < 1e-9) continue; for (let e = Math.max(0, Math.ceil(Math.min(a[1], b[1], d[1]))); e <= Math.min(NE - 1, Math.max(a[1], b[1], d[1])); e++) for (let u = Math.ceil(Math.min(a[0], b[0], d[0])); u <= Math.max(a[0], b[0], d[0]); u++) { const l1 = ((b[1] - d[1]) * (u - d[0]) + (d[0] - b[0]) * (e - d[1])) / den, l2 = ((d[1] - a[1]) * (u - d[0]) + (a[0] - d[0]) * (e - d[1])) / den, l3 = 1 - l1 - l2; if (l1 < -0.01 || l2 < -0.01 || l3 < -0.01) continue; const o = e * NA + ((u % NA) + NA) % NA, r = l1 * a[2] + l2 * b[2] + l3 * d[2]; if (r > M[o]) M[o] = r; } }
  }
  for (let k = 0; k < 60; k++) { let c = 0; const N = M.slice(); for (let e = 0; e < NE; e++) for (let u = 0; u < NA; u++) if (M[e * NA + u] < 0) { let s = 0, w = 0; for (const [i, j] of [[u - 1, e], [u + 1, e], [u, e - 1], [u, e + 1]]) if (j >= 0 && j < NE) { const v = M[j * NA + ((i + NA) % NA)]; if (v > 0) { s += v; w++; } } if (w) N[e * NA + u] = s / w; else c++; } M.set(N); if (!c) break; }
  for (let k = 0; k < 2; k++) { const N = M.slice(); for (let e = 0; e < NE; e++) for (let u = 0; u < NA; u++) { const g = (i, j) => M[clamp(j, 0, NE - 1) * NA + ((i + NA) % NA)]; N[e * NA + u] = g(u, e) * 0.4 + (g(u - 1, e) + g(u + 1, e) + g(u, e - 1) + g(u, e + 1)) * 0.15; } M.set(N); }
  for (const e of [0, NE - 1]) { let s = 0; for (let u = 0; u < NA; u++) s += M[e * NA + u] / NA; for (let u = 0; u < NA; u++) M[e * NA + u] = s; }
  for (let i = 0; i < M.length; i++) M[i] *= DM / R;
  // 코끝의 자리와 콧방울의 너비(복면이 코에 걸리는 자리)
  let t = 0, w = 0; for (let v = 0; v < D.n; v++) { if (D.kind[v] || Math.abs(B[v * 3]) > 0.24 || B[v * 3 + 1] > 0.1 || B[v * 3 + 1] < -0.3 || B[v * 3 + 2] < 0.3) continue; if (P[v * 3 + 2] > P[t * 3 + 2] || !t) t = v; if (B[v * 3 + 1] < -0.1) w = Math.max(w, P[v * 3]); }
  const K = DM / R; M.nose = [(P[t * 3 + 1] - MID[1]) * K, (P[t * 3 + 2] - MID[2]) * K, w * K]; return M;
}
// 실제 머리의 고도 → 옛 두상의 고도
export const unwarp = (e) => { let i = 0; while (i < EL.length - 2 && e > EL[i + 1][1]) i++; const [a, b] = EL[i], [c, d] = EL[i + 1]; return a + ((c - a) * (e - b)) / (d - b); };
export function skullAt(M, x, y, z, out) {
  const l = Math.hypot(x, y, z) || 1, e1 = (warp((Math.asin(clamp(y / l, -1, 1)) * 180) / PI) * PI) / 180, a = Math.atan2(x, z), u = ((a / (PI * 2)) * NA + NA) % NA, w = (e1 / PI + 0.5) * (NE - 1), i = Math.floor(u) % NA, j = Math.min(NE - 2, Math.floor(w)), fu = u - Math.floor(u), fw = w - j, i1 = (i + 1) % NA, o = j * NA, r = (M[o + i] * (1 - fu) + M[o + i1] * fu) * (1 - fw) + (M[o + NA + i] * (1 - fu) + M[o + NA + i1] * fu) * fw, c = Math.cos(e1);
  out[0] = Math.sin(a) * c * r; out[1] = Math.sin(e1) * r; out[2] = Math.cos(a) * c * r; return out;
}

// ---- 표정. 변형의 세기와 눈을 감는 정도(shut: [왼, 오], 1 = 감음)
export const REAL_EXPR = {
  smile: { w: { xWarm: 0.8 }, shut: [0.05, 0.05] }, joy: { w: { xBeam: 0.75, xBrUpL: 0.3, xBrUpR: 0.3 }, shut: [1, 1] }, laugh: { w: { xBeam: 0.95, xOpen: 0.35, xBrUpL: 0.5, xBrUpR: 0.5 }, shut: [1, 1] }, bright: { w: { xBeam: 0.85 }, shut: [0.05, 0.05] }, wink: { w: { xBeam: 0.6 }, shut: [0.05, 1] },
  proud: { w: { xWarm: 0.9, xBrUpL: 0.4, xBrUpR: 0.4 }, shut: [1, 1] }, sad: { w: { xSad: 0.8, xBrInL: 0.9, xBrInR: 0.9 }, shut: [0.25, 0.25] }, cry: { w: { xSad: 1.1, xBrInL: 1, xBrInR: 1, xOpen: 0.12 }, shut: [1, 1] }, wow: { w: { xOpen: 0.55, xBrUpL: 1, xBrUpR: 1, xWideL: 0.8, xWideR: 0.8 }, shut: [0, 0] },
  angry: { w: { xBrDnL: 1.1, xBrDnR: 1.1, xPress: 0.5, xFlareL: 0.5, xFlareR: 0.5 }, shut: [0.18, 0.18] }, doze: { w: {}, shut: [1, 1] },
};
// 눈 감기: 위 눈꺼풀을 눈알을 따라 아래 눈꺼풀까지 내린다. 눈을 어떻게 빚었어도 빈틈없이 맞닿는다
const LID = [1, 1, 1, 0.94, 0.76, 0.5, 0.27, 0.11];
export function closeLids(P, eye, shut) {
  const T = layout();
  for (let e = 0; e < 2; e++) {
    const s = shut[e]; if (s < 0.01) continue; const R = T.rays[e ? 'eyeR' : 'eyeL'], n = R.length, [ex, ey, ez, er] = eye.slice(e * 4, e * 4 + 4), done = new Set();
    for (let i = 1; i < n / 2; i++) { const a = R[i], b = R[(n - i) % n], gap = (P[a[2] * 3 + 1] - P[b[2] * 3 + 1]) * 0.94 + 0.002; if (gap <= 0) continue; for (let k = 0; k < LID.length; k++) { const v = a[k]; if (done.has(v)) continue; done.add(v); const o = v * 3; P[o + 1] -= gap * LID[k] * s; const dx = P[o] - ex, dy = P[o + 1] - ey, dz = P[o + 2] - ez, l = Math.hypot(dx, dy, dz), m = er * (k < 2 ? 1.012 + 0.012 * k : 1.045 + 0.02 * Math.min(2, k - 2)); if (l < m && dz > 0) { const xy = Math.hypot(dx, dy); P[o + 2] = ez + Math.sqrt(Math.max(0, m * m - xy * xy)); } } }
  }
}
// 입이 작은 사람은 웃을 때 입꼬리도 그만큼만 움직인다. 그대로 두면 작은 입이 날카로운 갈매기꼴로 찢어진다
export function mouthScale(P, fem) { const R = layout().rays.lips, B = headData().ref[fem ? 'f' : 'm'], w = (Q) => { let a = 9, b = -9; for (const r of R) { a = Math.min(a, Q[r[0] * 3]); b = Math.max(b, Q[r[0] * 3]); } return b - a; }; return clamp((w(P) / w(B)) ** 1.3, 0.45, 1); }
export { frame as faceFrame, shadeColors };

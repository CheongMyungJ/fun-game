// 사진을 재는 잣대: 눈꺼풀·콧방울·입술·귀까지 실제로 입체인 사람 머리(자료는 tools/headbake.mjs 가 굽는다). 사진 맞추기만 쓰고, 처음 쓸 때 받는다.
//   단위는 자료 그대로 데시미터. 머리 정점의 평균이 원점, 위가 +y, 앞이 +z, 캐릭터의 왼쪽이 +x.
import { TOUCH } from '@shared/face.js';

let D = null, wait = null;
export const headReady = () => !!D;
export const headData = () => D;
export function parseHead(buf) {
  const n = new DataView(buf).getUint32(0, true), m = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), o = 4 + n, at = (T, [p, c]) => new T(buf, o + p, c);
  const d = { n: m.n, quads: m.quads, loops: m.loops, uv: at(Uint16Array, m.uv), kind: at(Uint8Array, m.kind), idx: at(Uint16Array, m.idx), weld: at(Uint16Array, m.weld), low: m.low.map((l) => at(Uint16Array, l)), base: {}, ref: {}, eye: m.eye, ao: { f: at(Uint8Array, m.ao.f), m: at(Uint8Array, m.ao.m) }, morphs: {} };
  for (const q in m.base) d.base[q] = Float32Array.from(at(Int16Array, m.base[q]), (v) => v / m.ps);
  for (const q in m.ref) d.ref[q] = Float32Array.from(at(Int16Array, m.ref[q]), (v) => v / m.ps);          // 그림과 손질의 자리를 재는 본디 머리(base 는 이것을 게임의 그림체로 빚은 것)
  for (const k in m.morphs) { const x = m.morphs[k]; d.morphs[k] = { i: at(Uint16Array, x.i), d: at(Int8Array, x.d), s: x.s, e: x.e }; }
  return d;
}
const FILE = new URL('./head.bin', import.meta.url).href;
export const loadHead = (url = FILE) => (wait ||= fetch(url).then((r) => { if (!r.ok) throw new Error('head ' + r.status); return r.arrayBuffer(); }).then((b) => (D = parseHead(b))).catch((e) => { wait = null; throw e; }));

// 바탕에 변형을 더한 정점 자리와 눈알 [왼쪽 x y z r, 오른쪽 x y z r]. w: { 변형 이름: 세기 }
export function shapeHead(fem, w) {
  const q = fem ? 'f' : 'm', P = D.base[q].slice(), eye = D.eye[q].slice();
  for (const k in w) if (k !== 'sex') addMorph(P, eye, morphOf(k, fem), w[k]);
  if (w.sex) { const O = D.base[fem ? 'm' : 'f'], B = D.base[q], e = D.eye[fem ? 'm' : 'f'], b = D.eye[q], t = w.sex; for (let i = 0; i < P.length; i++) P[i] += (O[i] - B[i]) * t; for (let i = 0; i < 8; i++) eye[i] += (e[i] - b[i]) * t; }
  return { P, eye };
}
export const morphOf = (k, fem) => D.morphs[k] || D.morphs[k + (fem ? 'f' : 'm')] || local(k);
// ---- 자료에 없는 변형: 한 자리를 부드럽게 옮기거나(m) 그 둘레의 너비를 바꾼다(s). [자리 x y z, 미치는 넓이, 옮김]. 왼쪽 것을 오른쪽에 되비춘다
//   one: 한쪽만(+ 는 왼쪽), eye: 눈알을 함께 옮긴다, lid: 눈 가장자리까지 옮긴다(보통은 눈 둘레를 비켜 간다)
const LOC = {
  jc: [[0.57, -0.5, -0.1, 0.2, 0.19, 0.3, 0.075, -0.035, 0]], jl: [[0.42, -0.62, 0.08, 0.22, 0.2, 0.3, 0.075, -0.02, 0.02]], fw: [[0.6, 0.66, 0.05, 0.28, 0.32, 0.45, 0.075, 0, 0]], fz: [[0, 0.72, 0.42, 0.42, 0.24, 0.4, 0, 0, 0.09]], fh: [[0, 1.0, 0.1, 0.8, 0.42, 0.7, 0, 0.11, 0]],
  kw: [[0.64, -0.03, 0.12, 0.22, 0.22, 0.34, 0.075, 0, 0]], kz: [[0.44, 0.0, 0.32, 0.2, 0.16, 0.25, 0.03, 0.01, 0.055]], bz: [[0, 0.16, 0.44, 0.1, 0.19, 0.3, 0, 0, 0.055]], low: [{ lid: 1 }, [0.29, 0.13, 0.35, 0.13, 0.05, 0.25, 0, -0.032, 0.004]], ph: [{ lip: 1 }, [0, -0.36, 0.45, 0.4, 0.08, 0.4, 0, -0.05, 0]],
  hole: [[0.08, -0.17, 0.42, 0.05, 0.05, 0.1, 0.02, 0.012, 0]], bw: [{ s: 1 }, [0, 0.1, 0.42, 0.14, 0.2, 0.2, 0.42, 0, 0]], eyeZ: [{ lid: 1, eye: [0, 0, -0.06, 0] }, [0.29, 0.22, 0.32, 0.2, 0.15, 0.4, 0, 0, -0.06]],
  yBr: [{ one: 1 }, [0.34, 0.42, 0.4, 0.26, 0.09, 0.4, 0, 0.045, 0]], yEy: [{ one: 1, lid: 1, eye: [0, 0.036, 0, 0] }, [0.29, 0.2, 0.32, 0.22, 0.16, 0.4, 0, 0.036, 0]], yEs: [{ one: 1, lid: 1 }, [0.29, 0.245, 0.35, 0.16, 0.045, 0.3, 0, 0.034, 0], [0.29, 0.15, 0.35, 0.16, 0.04, 0.3, 0, -0.012, 0]], yCk: [{ one: 1 }, [0.5, -0.28, 0.15, 0.24, 0.26, 0.35, 0.07, 0, 0.03]],
  yNo: [{ mid: 1 }, [0, -0.08, 0.5, 0.17, 0.2, 0.25, 0.055, 0, 0]], yMo: [{ mid: 1, lip: 1 }, [0, -0.47, 0.4, 0.32, 0.14, 0.35, 0.06, 0, 0]], yJw: [{ mid: 1 }, [0, -0.78, 0.2, 0.6, 0.3, 0.6, 0.085, 0, 0]],
};
// 여럿을 한꺼번에 움직이는 표정. 사람이 웃으면 입꼬리만 오르지 않고 입이 옆으로 늘어나며 입술이 얇아지고 아래 눈꺼풀이 올라온다
const MIX = {
  xBeam: { xSmile: 0.68, xRetr: 1.0, 'mWid+': 0.8, 'mUpH-': 0.55, 'mLoH-': 0.3, xGrin: 0.3, xOpen: 0.2, xSlitL: 0.2, xSlitR: 0.2 },
  xWarm: { xSmile: 0.7, xRetr: 0.8, 'mWid+': 0.45, 'mUpH-': 0.4, 'mLoH-': 0.25, xSlitL: 0.14, xSlitR: 0.14 },
};
function mixed(k) { const v = new Float32Array(D.n * 3); for (const q in MIX[k]) { const m = morphOf(q), a = MIX[k][q]; for (let i = 0; i < m.i.length; i++) for (let j = 0; j < 3; j++) v[m.i[i] * 3 + j] += m.d[i * 3 + j] * m.s * a; } const i = [], d = []; for (let q = 0; q < D.n; q++) if (Math.abs(v[q * 3]) + Math.abs(v[q * 3 + 1]) + Math.abs(v[q * 3 + 2]) > 2e-5) { i.push(q); d.push(v[q * 3], v[q * 3 + 1], v[q * 3 + 2]); } return { i: Uint16Array.from(i), d: Float32Array.from(d), s: 1, e: null }; }
const TR = [0.3, 0.12, 0.1, 0.1, 0.07, 0.07, 0.07, 0.17, 0.26, 0.11, 0.11, 0.12, 0.08, 0.18, 0.16, 0.2, 0.08, 0.2, 0.19, 0.06, 0.06], TK = TR.map((r) => 0.35 * r + 0.012);      // 손끝으로 빚는 점이 미치는 넓이, 끝까지 끌었을 때 옮기는 길이
const locs = new Map();
function local(key) {
  if (locs.has(key)) return locs.get(key); if (MIX[key]) { const m = mixed(key); locs.set(key, m); return m; }
  let id = key, sg = 1; if (/[+-]$/.test(key)) { sg = key.at(-1) === '-' ? -1 : 1; id = key.slice(0, -1); }
  let list = LOC[id], o = {}; const tm = /^t([0-9a-z])([xyz])$/.exec(id);
  if (tm) { const i = parseInt(tm[1], 36), [, x, y] = TOUCH[i], z = surfaceZ(x, y), r = TR[i], a = 'xyz'.indexOf(tm[2]), d = [0, 0, 0]; d[a] = TK[i]; o = { lip: y < -0.38 && y > -0.6 }; list = [[x, y, z, r, r, r * 1.6, ...d]]; }
  if (!list) { locs.set(key, null); return null; }
  if (!Array.isArray(list[0])) { o = list[0]; list = list.slice(1); }
  const n = D.n, F = D.ref.f, M = D.ref.m, R = rings().ring, idx = [], val = [];
  for (let v = 0; v < n; v++) {
    const x = (F[v * 3] + M[v * 3]) / 2, y = (F[v * 3 + 1] + M[v * 3 + 1]) / 2, z = (F[v * 3 + 2] + M[v * 3 + 2]) / 2, side = x >= 0 ? 1 : -1; let a = 0, b = 0, c = 0;
    for (const [cx, cy, cz, rx, ry, rz, dx, dy, dz] of list) {
      const mid = cx === 0, q = Math.exp(-(((mid ? x : Math.abs(x) - cx) / rx) ** 2) - ((y - cy) / ry) ** 2 - ((z - cz) / rz) ** 2) + (mid ? 0 : Math.exp(-(((Math.abs(x) + cx) / rx) ** 2) - ((y - cy) / ry) ** 2 - ((z - cz) / rz) ** 2)); if (q < 0.004) continue;
      if (o.s) { a += x * q * dx; continue; } const s = o.one ? side : 1, ease = mid ? 1 : Math.min(1, Math.abs(x) / 0.05); a += dx * q * (o.mid ? 1 : side * ease) * s; b += dy * q * s; c += dz * q * s;
    }
    if (!o.lid) { const e = Math.min(R.eyeL[v] < 0 ? 9 : R.eyeL[v], R.eyeR[v] < 0 ? 9 : R.eyeR[v]), m = e >= 6 ? 1 : e <= 2 ? 0 : (e - 2) / 4; a *= m; b *= m; c *= m; }
    if (Math.abs(a) + Math.abs(b) + Math.abs(c) > 2e-5) { idx.push(v); val.push(a, b, c); }
  }
  const e = o.eye ? [...o.eye, ...o.eye.map((v) => (o.one ? -v : v))] : null, m = { i: Uint16Array.from(idx), d: Float32Array.from(val), s: sg, e: e && e.map((v) => v * sg) }; locs.set(key, m); return m;
}
// 앞면 (x, y) 의 깊이
function surfaceZ(x, y) { const P = D.ref.f; let z = 0, s = 0; for (let v = 0; v < D.n; v++) { if (D.kind[v] || P[v * 3 + 2] < 0) continue; const d = (P[v * 3] - x) ** 2 + (P[v * 3 + 1] - y) ** 2; if (d > 0.02) continue; const w = 1 / (d + 1e-4); z += P[v * 3 + 2] * w; s += w; } return s ? z / s : 0.3; }
export function addMorph(P, eye, m, k) {
  if (!m || !k) return;
  const { i, d } = m, s = m.s * k;
  for (let a = 0, b = 0; a < i.length; a++, b += 3) { const v = i[a] * 3; P[v] += d[b] * s; P[v + 1] += d[b + 1] * s; P[v + 2] += d[b + 2] * s; }
  if (m.e && eye) for (let a = 0; a < 8; a++) eye[a] += m.e[a] * k;
}
// 눈·입 둘레의 고리: rays[이름][i][k] 는 가장자리 i 번째 점에서 k 줄 나간 정점, ring[이름][정점] 은 몇째 줄인가
let L = null;
const FACE_H = 0.8;
export function rings() {
  if (L) return L;
  const n = D.n, q = D.idx, H = D.quads[0] * 4, px = new Float32Array(n * 2); for (let i = 0; i < n; i++) { px[i * 2] = D.uv[i * 2] / 65535; px[i * 2 + 1] = (D.uv[i * 2 + 1] / 65535) * FACE_H; }
  // 고리마다 바깥으로 뻗는 줄: ray[i][k] = 가장자리 i 번째 점에서 k 줄 나간 정점
  const nb = Array.from({ length: n }, () => new Set()); for (let i = 0; i < H; i += 4) for (let k = 0; k < 4; k++) { const a = q[i + k], b = q[i + ((k + 1) % 4)]; nb[a].add(b); nb[b].add(a); }
  const rays = {}, ring = {};
  for (const name in D.loops) {
    const lp = D.loops[name], dist = new Int8Array(n).fill(-1); let fr = lp; lp.forEach((v) => { dist[v] = 0; });
    for (let d = 1; d < 13; d++) { const nx = []; for (let i = 0; i < H; i += 4) { const f = [q[i], q[i + 1], q[i + 2], q[i + 3]]; if (f.some((v) => dist[v] === d - 1)) for (const v of f) if (dist[v] < 0 && !nx.includes(v)) nx.push(v); } for (const v of nx) dist[v] = d; fr = nx; }
    rays[name] = lp.map((v0) => { const r = [v0]; for (let k = 1; k < 13; k++) { const v = r.at(-1), p = r.at(-2); let best = -1, bs = -9; for (const w of nb[v]) if (dist[w] === k) { const s = p === undefined ? 0 : ((px[w * 2] - px[v * 2]) * (px[v * 2] - px[p * 2]) + (px[w * 2 + 1] - px[v * 2 + 1]) * (px[v * 2 + 1] - px[p * 2 + 1])) / (Math.hypot(px[w * 2] - px[v * 2], px[w * 2 + 1] - px[v * 2 + 1]) * Math.hypot(px[v * 2] - px[p * 2], px[v * 2 + 1] - px[p * 2 + 1]) || 1); if (s > bs) { bs = s; best = w; } } r.push(best < 0 ? v : best); } return r; });
    ring[name] = dist;
  }
  return (L = { rays, ring });
}

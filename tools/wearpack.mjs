// 구운 옷 자료(tools/forge/wear)에 먼 거리용 가벼운 모양을 더해 게임 자료로 옮긴다.
//   node tools/wearpack.mjs <wear.json 이 있는 곳> <그림이 있는 곳> <meshoptimizer 가 깔린 곳>
import { readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const [src, pics, lib] = process.argv.slice(2), DST = new URL('../client/src/models/wear/', import.meta.url);
const { MeshoptSimplifier: M } = await import(createRequire(lib + '/').resolve('meshoptimizer')); await M.ready;
const head = JSON.parse(readFileSync(src + '/wear.json', 'utf8')), raw = readFileSync(src + '/wear.raw'), ab = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length);
const out = [Buffer.from(raw)]; let off = raw.length, a = 0, b = 0;
const store = (T) => { const q = Buffer.from(T.buffer), pad = Buffer.alloc((4 - (q.length % 4)) % 4), at = [off, T.length]; out.push(q, pad); off += q.length + pad.length; return at; };
// 어깨 마루: 저고리의 목둘레는 y 1.6 에서 반듯이 잘려 있어 깃 바깥으로 구멍이 보인다. 앞뒤 가장자리를 이어 덮는다
{
  const p = head.parts.top, g = (T, k) => new T(ab, p[k][0], p[k][1]), I = g(Uint16Array, 'idx'), A = { pm: g(Int16Array, 'pm'), pf: g(Int16Array, 'pf'), nm: g(Int8Array, 'nm'), nf: g(Int8Array, 'nf'), uv: g(Uint16Array, 'uv'), wi: g(Uint8Array, 'wi'), ww: g(Uint8Array, 'ww') }, P = A.pm, key = (i) => P[i * 3] + '/' + P[i * 3 + 1] + '/' + P[i * 3 + 2], E = new Map();
  for (let k = 0; k < I.length; k += 3) for (let e = 0; e < 3; e++) { const x = I[k + e], y = I[k + ((e + 1) % 3)], a = key(x), b = key(y), r = a < b ? a + b : b + a; E.has(r) ? E.set(r, null) : E.set(r, [x, y]); }
  const K = {}, idx = [], rim = [...E.values()].filter((v) => v && v.every((i) => P[i * 3 + 1] > 1.59 * 16000 && Math.abs(P[i * 3]) > 0.075 * 16000)).flat(), list = [], N = { pm: [], pf: [], nm: [], nf: [], uv: [], wi: [], ww: [] };
  for (const i of rim) K[key(i)] ??= i; const all = Object.values(K);
  for (const s of [1, -1]) {
    const mine = all.filter((i) => P[i * 3] * s > 0), end = mine.reduce((q, i) => (P[i * 3] * s > P[q * 3] * s ? i : q)), zc = P[end * 3 + 2], row = (f) => mine.filter((i) => i !== end && f(P[i * 3 + 2] - zc)).sort((q, r) => P[q * 3] * s - P[r * 3] * s), F = [...row((z) => z > 0), end], R = [...row((z) => z <= 0), end], at = new Map(), v = (i) => { if (!at.has(i)) { at.set(i, list.length); list.push(i); for (const [q, w] of [['pm', 3], ['pf', 3], ['wi', 4], ['ww', 4]]) for (let k = 0; k < w; k++) N[q].push(A[q][i * w + k]); for (const q of ['nm', 'nf']) { const n = [A[q][i * 3] * 0.35, 127, A[q][i * 3 + 2] * 0.35], l = Math.hypot(...n) / 127; N[q].push(...n.map((c) => Math.round(c / l))); } N.uv.push(A.uv[end * 2], A.uv[end * 2 + 1]); } return at.get(i); };
    let i = 0, j = 0; while (i < F.length - 1 || j < R.length - 1) { const d = (q, r) => Math.abs(P[q * 3] - P[r * 3]), fi = i < F.length - 1 && (j >= R.length - 1 || d(F[i + 1], R[j]) < d(F[i], R[j + 1])), t = fi ? [F[i], R[j], F[++i]] : [F[i], R[j], R[++j]]; if (new Set(t).size === 3) { const T = t.map(v), [a, b, c] = t.map((q) => [P[q * 3], P[q * 3 + 1], P[q * 3 + 2]]), up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]); idx.push(...(up > 0 ? T : [T[0], T[2], T[1]])); } }
  }
  head.parts.ridge = { n: list.length, pm: store(Int16Array.from(N.pm)), pf: store(Int16Array.from(N.pf)), nm: store(Int8Array.from(N.nm)), nf: store(Int8Array.from(N.nf)), uv: store(Uint16Array.from(N.uv)), wi: store(Uint8Array.from(N.wi)), ww: store(Uint8Array.from(N.ww)), idx: store(Uint16Array.from(idx)), far: store(Uint16Array.from(idx)), x: store(new Uint8Array(list.length)) }; console.log('마루', list.length, idx.length / 3);
}
const KEEP = { handO: 0.3, handG: 0.3, throat: 0.4, lamL: 0.5, brass: 0.35, sash: 0.45, top: 0.5 };
for (const k in head.parts) {
  if (k === 'ridge') continue; const p = head.parts[k], P = Float32Array.from(new Int16Array(ab, p.pm[0], p.pm[1]), (v) => v / 16000), I = Uint32Array.from(new Uint16Array(ab, p.idx[0], p.idx[1])), N = Float32Array.from(new Int8Array(ab, p.nm[0], p.nm[1]), (v) => v / 127);
  const n = Math.floor((I.length * (KEEP[k] ?? 0.45)) / 3) * 3, [L] = M.simplifyWithAttributes(I, P, 3, N, 3, [0.012, 0.012, 0.012], null, n, 0.05, ['LockBorder'].slice(k === 'throat' ? 0 : 1)), u = Uint16Array.from(L), q = Buffer.from(u.buffer), pad = Buffer.alloc((4 - (q.length % 4)) % 4);
  p.far = [off, u.length]; out.push(q, pad); off += q.length + pad.length; a += I.length / 3; b += u.length / 3;
}
let h = Buffer.from(JSON.stringify(head)); h = Buffer.concat([h, Buffer.alloc((4 - ((h.length + 4) % 4)) % 4, 32)]); const n = Buffer.alloc(4); n.writeUInt32LE(h.length);
writeFileSync(new URL('wear.bin', DST), Buffer.concat([n, h, ...out])); for (const f of ['wearN.jpg', 'wearT.jpg']) copyFileSync(pics + '/' + f, new URL(f, DST));
console.log('면', a, '→', b, 'KB', (off + h.length) >> 10);

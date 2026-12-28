// 만화풍 얼굴과 머리카락의 자료를 굽는다: CC0 표본(.vrm) → client/src/models/toon.bin
//   node tools/toonbake.mjs <표본 폴더> [나올 파일]
//   좌표: 두 눈동자의 가운데가 원점, 앞이 +z, 캐릭터의 왼쪽이 +x, 단위 m.
//   얼굴: 남녀 한 벌씩(살·눈·눈매·눈썹·입 조각의 점과 색인 세 단계, 표정마다 움직이는 점), 머리통까지의 거리표, 살결 그늘.
//   머리카락: 가닥마다 뿌리에서 끝까지의 고리(가로 다섯 점, 납작한 가닥은 세 점)만 남긴다. 게임이 길이·숱·굽이를 바꿔 다시 짓는다.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { simplify } from '../client/src/models/simplify.js';

const DIR = process.argv[2], OUT = process.argv[3] || fileURLToPath(new URL('../client/src/models/toon.bin', import.meta.url));
if (!DIR) { console.error('쓰는 법: node tools/toonbake.mjs <표본 폴더> [나올 파일]'); process.exit(1); }
const FACE = { f: 'Sendagaya_Shino', m: 'HairSample_Male' }, BACK = { f: 'Sendagaya_Shino', m: 'Sakurada_Fumiriya' };
const HAIR = { shag: ['HairSample_Male', 'm'], layer: ['Sakurada_Fumiriya', 'm'], twin: ['HairSample_Female', 'f'], bob: ['Sendagaya_Shibu', 'f'], long: ['Sendagaya_Shino', 'f'], flare: ['Victoria_Rubin', 'f'], mush: ['Vita', 'f'], buns: ['Vivi', 'f'] };
const MORPHS = ['BRW_Angry', 'BRW_Fun', 'BRW_Joy', 'BRW_Sorrow', 'BRW_Surprised', 'EYE_Angry', 'EYE_Close', 'EYE_Joy', 'EYE_Sorrow', 'EYE_Surprised', 'MTH_Up', 'MTH_Down', 'MTH_Angry', 'MTH_Fun', 'MTH_Joy', 'MTH_Sorrow', 'MTH_Surprised', 'MTH_A', 'MTH_I', 'MTH_U', 'MTH_E', 'MTH_O'];
const PART = [[/Face_00_SKIN/, 0], [/FaceMouth/, 1], [/EyeWhite/, 2], [/EyeIris/, 3], [/EyeHighlight/, 4], [/FaceEyeline/, 5], [/FaceEyelash/, 6], [/FaceBrow/, 7]];

// ---------------------------------------------------------------- 표본 읽기
const CT = { 5120: [Int8Array, 'getInt8'], 5121: [Uint8Array, 'getUint8'], 5122: [Int16Array, 'getInt16'], 5123: [Uint16Array, 'getUint16'], 5125: [Uint32Array, 'getUint32'], 5126: [Float32Array, 'getFloat32'] }, NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
function glb(name) {
  const f = ['.vrm', '.glb'].map((e) => `${DIR}/${name}${e}`).find(existsSync), b = readFileSync(f), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), bin = b.subarray(28 + n);
  const acc = (i) => { const a = j.accessors[i], k = NC[a.type], [T, get] = CT[a.componentType], S = T.BYTES_PER_ELEMENT, out = new T(a.count * k); if (a.sparse) throw new Error('성긴 자료는 읽지 않는다'); const v = j.bufferViews[a.bufferView], st = v.byteStride || k * S, d = new DataView(bin.buffer, bin.byteOffset + (v.byteOffset || 0) + (a.byteOffset || 0)); for (let q = 0; q < a.count; q++) for (let c = 0; c < k; c++) out[q * k + c] = d[get](q * st + c * S, true); return out; };
  const mat = (p) => j.materials[p.material].name, prims = j.meshes.map((m) => m.primitives), eye = [0, 0, 0]; let c = 0;
  for (const p of prims[0]) if (/EyeIris/.test(mat(p))) { const P = acc(p.attributes.POSITION); for (const i of acc(p.indices)) { for (let q = 0; q < 3; q++) eye[q] += P[i * 3 + q]; c++; } }
  const E = eye.map((v) => v / c), at = (P, i) => [-(P[i * 3] - E[0]), P[i * 3 + 1] - E[1], -(P[i * 3 + 2] - E[2])];
  const png = (p) => { const im = j.images[j.textures[j.materials[p.material].pbrMetallicRoughness.baseColorTexture.index].source], v = j.bufferViews[im.bufferView]; return decode(bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength)); };
  return { j, acc, mat, prims, at, png };
}
// 8비트 PNG 만 읽는다
function decode(b) {
  let o = 8, w, h, ch; const Z = []; while (o < b.length) { const n = b.readUInt32BE(o), t = b.toString('latin1', o + 4, o + 8), d = b.subarray(o + 8, o + 8 + n); if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); ch = { 0: 1, 2: 3, 4: 2, 6: 4 }[d[9]]; if (d[8] !== 8 || !ch || d[12]) throw new Error('PNG 꼴'); } if (t === 'IDAT') Z.push(d); o += 12 + n; }
  const r = inflateSync(Buffer.concat(Z)), s = w * ch, px = Buffer.alloc(s * h); for (let y = 0; y < h; y++) { const f = r[y * (s + 1)]; for (let x = 0; x < s; x++) { const a = x >= ch ? px[y * s + x - ch] : 0, u = y ? px[(y - 1) * s + x] : 0, c = y && x >= ch ? px[(y - 1) * s + x - ch] : 0; let v = r[y * (s + 1) + 1 + x]; if (f === 1) v += a; else if (f === 2) v += u; else if (f === 3) v += (a + u) >> 1; else if (f === 4) { const p = a + u - c, pa = Math.abs(p - a), pb = Math.abs(p - u), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? u : c; } px[y * s + x] = v; } }
  return { w, h, ch, px };
}

// ---------------------------------------------------------------- 담기
const blobs = []; let size = 0;
const put = (a) => { const pad = (4 - (size % 4)) % 4; if (pad) { blobs.push(Buffer.alloc(pad)); size += pad; } const at = size; blobs.push(Buffer.from(a.buffer, a.byteOffset, a.byteLength)); size += a.byteLength; return [at, a.length]; };
const PS = 20000, i16 = (L, k = PS) => Int16Array.from(L, (v) => Math.round(v * k));
const head = { ps: PS, faces: {}, hair: {}, morphs: MORPHS };

// ---------------------------------------------------------------- 얼굴
const NA = 48, NE = 33, CEN = [0, 0.045, -0.078];                    // 머리통의 가운데(눈에서 위로·뒤로)
for (const q in FACE) {
  const g = glb(FACE[q]), pr = g.prims[0], P = g.acc(pr[0].attributes.POSITION), U = g.acc(pr[0].attributes.TEXCOORD_0), map = new Map(), pos = [], uv = [], kind = [], src = [], idx = [];
  const list = pr.map((p) => [PART.find(([r]) => r.test(g.mat(p)))?.[1], p]).filter(([k]) => k !== undefined).sort((a, b) => a[0] - b[0]), parts = [];
  for (const [k, p] of list) { const from = idx.length; for (const i of g.acc(p.indices)) { const key = k * 1e5 + i; if (!map.has(key)) { map.set(key, map.size); src.push(i); kind.push(k); pos.push(...g.at(P, i)); uv.push(U[i * 2], U[i * 2 + 1]); } idx.push(map.get(key)); } parts.push([k, from, idx.length - from]); }
  // 귀: 살 조각의 둘째 묶음
  const n = src.length, ear = new Uint8Array(n); for (let i = parts[1][1]; i < parts[1][1] + parts[1][2]; i++) if (!parts[1][0]) ear[idx[i]] = 1;
  // 성긴 단계: 살은 모서리를 모아 줄이고, 아주 멀면 입속·속눈썹·눈빛은 뺀다. simplify 는 남은 점에 새 번호를 매기므로 본디 번호(ids)로 되돌려 적는다
  const lv = [idx]; for (const [skinT, drop, eyeK] of [[520, [1], 0.6], [230, [1, 4, 6], 0.34]]) { const out = []; for (const [k, a, c] of parts) { if (drop.includes(k)) continue; const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3)); G.setIndex(idx.slice(a, a + c)); G.computeVertexNormals(); const s = simplify(G, { err: 0.02, target: k ? Math.round((c / 3) * eyeK) : Math.round((skinT * c) / (parts[0][2] + (parts[1][0] ? 0 : parts[1][2]))), passes: 30 }); const id = s.userData.ids; for (const i of s.index.array) out.push(id[i]); } lv.push(out); }
  // 표정
  const names = pr[0].extras.targetNames.map((t) => t.replace(/^.*Fcl_/, '')), mo = {}; for (const m of MORPHS) { const t = names.indexOf(m); if (t < 0) continue; const D = g.acc(pr[0].targets[t].POSITION), I = [], V = []; let mx = 1e-9; for (let i = 0; i < n; i++) { const d = [-D[src[i] * 3], D[src[i] * 3 + 1], -D[src[i] * 3 + 2]]; if (Math.hypot(...d) < 4e-5) continue; I.push(i); V.push(...d); mx = Math.max(mx, ...d.map(Math.abs)); } mo[m] = { s: mx / 127, i: put(Uint16Array.from(I)), d: put(Int8Array.from(V, (v) => Math.round((v / mx) * 127))) }; }
  // 머리통까지의 거리: 귀를 뺀 얼굴과 뒤통수
  const b = glb(BACK[q]), tri = []; for (let i = 0; i < idx.length; i += 3) if (!kind[idx[i]] && !ear[idx[i]]) tri.push([0, 1, 2].map((c) => pos.slice(idx[i + c] * 3, idx[i + c] * 3 + 3)));
  const fit = b.prims[0].filter((p) => /Face_00_SKIN/.test(b.mat(p)))[0], bp = b.acc(fit.attributes.POSITION), ext = (T) => { let x = 0, y = -9; for (const t of T) for (const v of t) if (v[1] > 0) { x = Math.max(x, Math.abs(v[0])); y = Math.max(y, v[1]); } return [x, y]; }; const mine = ext(tri), it = b.acc(fit.indices), other = ext(Array.from({ length: it.length / 3 }, (_, i) => [0, 1, 2].map((c) => b.at(bp, it[i * 3 + c])))), sc = [mine[0] / other[0], mine[1] / other[1]];
  for (const ms of b.prims.slice(1)) for (const p of ms) if (/HairBack/.test(b.mat(p))) { const Q = b.acc(p.attributes.POSITION), I = b.acc(p.indices); for (let i = 0; i < I.length; i += 3) tri.push([0, 1, 2].map((c) => { const v = b.at(Q, I[i + c]); return [v[0] * sc[0], v[1] * sc[1], v[2] * sc[0]]; })); }
  const M = new Float32Array(NA * NE).fill(-1), O = CEN;
  for (let e = 0; e < NE; e++) for (let a = 0; a < NA; a++) { const el = (e / (NE - 1) - 0.5) * Math.PI, az = (a / NA) * Math.PI * 2, d = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)]; for (const [A, B, C] of tri) { const e1 = B.map((v, i) => v - A[i]), e2 = C.map((v, i) => v - A[i]), h = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]], D = e1[0] * h[0] + e1[1] * h[1] + e1[2] * h[2]; if (Math.abs(D) < 1e-14) continue; const s = O.map((v, i) => v - A[i]), u = (s[0] * h[0] + s[1] * h[1] + s[2] * h[2]) / D; if (u < -1e-3 || u > 1.001) continue; const r = [s[1] * e1[2] - s[2] * e1[1], s[2] * e1[0] - s[0] * e1[2], s[0] * e1[1] - s[1] * e1[0]], v = (d[0] * r[0] + d[1] * r[1] + d[2] * r[2]) / D; if (v < -1e-3 || u + v > 1.001) continue; const t = (e2[0] * r[0] + e2[1] * r[1] + e2[2] * r[2]) / D; if (t > 0.02 && t > M[e * NA + a]) M[e * NA + a] = t; } }
  const holes = M.filter((v) => v < 0).length; for (let k = 0; k < 80; k++) { const N = M.slice(); let c = 0; for (let e = 0; e < NE; e++) for (let a = 0; a < NA; a++) if (M[e * NA + a] < 0) { let s = 0, w = 0; for (const [i, j] of [[a - 1, e], [a + 1, e], [a, e - 1], [a, e + 1]]) if (j >= 0 && j < NE) { const v = M[j * NA + ((i + NA) % NA)]; if (v > 0) { s += v; w++; } } if (w) N[e * NA + a] = s / w; else c++; } M.set(N); if (!c && !M.some((v) => v < 0)) break; }
  // 살결의 그늘: 본디 그림의 밝기를 가운데(이마)와 견준 것
  const im = g.png(list[0][1]), Z = 160, sh = new Uint8Array(Z * Z), px = (x, y, c) => im.px[(y * im.w + x) * im.ch + c], rf = px(im.w >> 1, Math.round(im.h * 0.42), 2); for (let y = 0; y < Z; y++) for (let x = 0; x < Z; x++) { let s = 0, c = 0; for (let v = Math.floor((y * im.h) / Z); v < ((y + 1) * im.h) / Z; v++) for (let u = Math.floor((x * im.w) / Z); u < ((x + 1) * im.w) / Z; u++) { s += px(u, v, 2); c++; } sh[y * Z + x] = Math.min(255, Math.round((s / c / rf) * 200)); }
  let ex = 0, en = 0; for (let i = 0; i < n; i++) if (kind[i] === 3) { ex += Math.abs(pos[i * 3]); en++; }
  head.faces[q] = { n, ex: ex / en, pos: put(i16(pos)), uv: put(Uint16Array.from(uv, (v) => Math.round(Math.min(1, Math.max(0, v)) * 65535))), kind: put(Uint8Array.from(kind, (k, i) => k + (ear[i] ? 8 : 0))), lv: lv.map((l) => put(Uint16Array.from(l))), morphs: mo, skull: put(Uint16Array.from(M, (v) => Math.round(v * PS))), shade: put(sh), box: mine };
  console.log(q, '점', n, '삼각형', lv.map((l) => l.length / 3).join('/'), '귀', ear.reduce((a, v) => a + v, 0), '빈 곳', holes, '눈 사이', (ex / en).toFixed(4), '머리', mine.map((v) => v.toFixed(3)).join(' '), '거리', M[16 * NA].toFixed(3), M[16 * NA + 12].toFixed(3), M[16 * NA + 24].toFixed(3), M[32 * NA].toFixed(3), 'uv', Math.min(...uv).toFixed(2), Math.max(...uv).toFixed(2));
}
head.na = NA; head.ne = NE; head.cen = CEN;

// ---------------------------------------------------------------- 머리카락
for (const name in HAIR) {
  const [file, q] = HAIR[name], g = glb(file), fp = g.prims[0].filter((p) => /Face_00_SKIN/.test(g.mat(p)))[0], FP = g.acc(fp.attributes.POSITION); let bx = 0, by = -9, n0 = 0, n1 = 0; for (const i of g.acc(fp.indices)) { const v = g.at(FP, i); if (v[1] > 0) { bx = Math.max(bx, Math.abs(v[0])); by = Math.max(by, v[1]); } }
  const sx = head.faces[q].box[0] / bx, sy = head.faces[q].box[1] / by, pts = [], info = [], acc = [];
  for (const p of g.prims[2]) {
    const P = g.acc(p.attributes.POSITION), U = g.acc(p.attributes.TEXCOORD_0), I = g.acc(p.indices), vs = [...new Set(I)], m = g.mat(p), rings = new Map(); for (const i of vs) { const k = U[i * 2 + 1].toFixed(4); if (!rings.has(k)) rings.set(k, []); rings.get(k).push(i); }
    const at = (i) => { const v = g.at(P, i); return [v[0] * sx, v[1] * sy, v[2] * sx]; };
    if (/HAIR_0[23]/.test(m) && name !== 'buns' && name !== 'layer' && name !== 'flare') { if (name === 'long') { const mp = new Map(vs.map((v, i) => [v, i])); acc.push({ p: put(i16(vs.flatMap(at))), i: put(Uint16Array.from(I, (v) => mp.get(v))) }); } continue; }
    // 고리: 가로로 도는 차례(u)대로 늘어놓고 겹친 점은 버린다
    let R = [...rings].sort((a, b) => a[0] - b[0]).map(([v, l]) => { const s = new Map(); for (const i of l.sort((a, b) => U[a * 2] - U[b * 2])) { const c = at(i), k = c.map((x) => Math.round(x * 2e4)).join(); if (!s.has(k)) s.set(k, c); } return { v: +v, p: [...s.values()] }; }); const k = Math.max(...R.map((r) => r.p.length)); if (k < 3 || k > 6 || R.filter((r) => r.p.length === k).length < 3) { n1++; continue; } R = R.filter((r) => r.p.length === k); if (R[0].v > R.at(-1).v) R.reverse();
    const mid = (r) => [0, 1, 2].map((c) => r.p.reduce((s, v) => s + v[c], 0) / k), len = [0]; for (let i = 1; i < R.length; i++) len.push(len[i - 1] + Math.hypot(...mid(R[i]).map((v, c) => v - mid(R[i - 1])[c]))); if (len.at(-1) < 0.004) { n1++; continue; }
    // 곧은 데의 고리는 덜어 낸다(어긋남 0.7mm 까지)
    const keep = new Set([0, R.length - 1]), split = (a, b) => { let w = 0, at0 = -1; for (let i = a + 1; i < b; i++) { const t = (len[i] - len[a]) / (len[b] - len[a] || 1); let e = 0; for (let c = 0; c < k; c++) e = Math.max(e, Math.hypot(...[0, 1, 2].map((x) => R[i].p[c][x] - (R[a].p[c][x] + (R[b].p[c][x] - R[a].p[c][x]) * t)))); if (e > w) { w = e; at0 = i; } } if (w > 0.0012 && at0 > 0) { keep.add(at0); split(a, at0); split(at0, b); } }; split(0, R.length - 1);
    const K = [...keep].sort((a, b) => a - b), us = vs.map((i) => U[i * 2]); info.push(k, K.length, Math.round(Math.min(...us) * 100) & 255, Math.min(255, Math.round((Math.max(...us) - Math.min(...us)) * 200)), ...K.map((i) => Math.round((len[i] / len.at(-1)) * 255))); for (const i of K) for (const c of R[i].p) pts.push(...c); n0++;
  }
  head.hair[name] = { sex: q, n: n0, info: put(Uint8Array.from(info)), pts: put(i16(pts)), acc }; console.log(name, '가닥', n0, '버림', n1, '고리 점', pts.length / 3, '배율', sx.toFixed(3), sy.toFixed(3), '장식', acc.length);
}
const js = Buffer.from(JSON.stringify(head)), pad = Buffer.alloc((4 - (js.length % 4)) % 4, 32), n = Buffer.alloc(4); n.writeUInt32LE(js.length + pad.length); writeFileSync(OUT, Buffer.concat([n, js, pad, ...blobs])); console.log('크기', ((4 + js.length + size) / 1024).toFixed(0) + 'KB');

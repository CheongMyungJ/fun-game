// 만화풍 머리카락: 표본에서 뽑은 가닥(toon.bin)을 골라 엮어 머리 모양을 만든다.
// 가닥은 "머리통을 반지름 1 인 공으로 폈을 때의 자리"로 기억해 두고, 빚어진 머리통에 다시 입힌다. 그래서 머리 크기나 얼굴 폭이 바뀌어도 따라간다.
import * as THREE from 'three';
import { toonData } from './toondata.js';
import { mapAt, skull0, MIDT } from './toonface.js';
import { hairUV } from './face.js';

const PI = Math.PI, D = 180 / PI, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, wrap = (a) => ((a + 540) % 360) - 180;
const _h = [0, 0, 0], sets = new Map();

// 표본 하나를 가닥마다 [가운데 줄 C, 테두리 O, 닿은 길이 비율 L]로 나눈다. 자리는 머리 가운데 기준
export function strands(name) {
  let S = sets.get(name); if (S) return S;
  const D0 = toonData(), src = D0.hair[name], f = skull0(src.sex === 'm' ? 'm' : 'f');
  const M0 = new Float32Array(D0.NA * D0.NE); for (let i = 0; i < M0.length; i++) M0[i] = Math.hypot(f[i * 3] - MIDT[0], f[i * 3 + 1] - MIDT[1], f[i * 3 + 2] - MIDT[2]); M0.flat = true;
  S = src.list.map((s, id) => {
    const { k, r } = s, C = new Float32Array(r * 3), O = new Float32Array(r * k * 3), L = new Float32Array(r), Q = new Float32Array(r);
    for (let i = 0; i < r; i++) { for (let j = 0; j < k; j++) for (let a = 0; a < 3; a++) C[i * 3 + a] += (s.p[(i * k + j) * 3 + a] - MIDT[a]) / k; for (let j = 0; j < k; j++) for (let a = 0; a < 3; a++) O[(i * k + j) * 3 + a] = s.p[(i * k + j) * 3 + a] - MIDT[a] - C[i * 3 + a]; if (i) L[i] = L[i - 1] + Math.hypot(C[i * 3] - C[i * 3 - 3], C[i * 3 + 1] - C[i * 3 - 2], C[i * 3 + 2] - C[i * 3 - 1]); mapAt(M0, C[i * 3], C[i * 3 + 1], C[i * 3 + 2], _h); Q[i] = Math.hypot(..._h); }
    const len = L[r - 1] || 1, at = (i) => { const x = C[i * 3], y = C[i * 3 + 1], z = C[i * 3 + 2]; return [Math.atan2(x, z) * D, Math.asin(y / (Math.hypot(x, y, z) || 1)) * D]; }, [az, el] = at(r - 1), [am, em] = at(r >> 1), y = C[r * 3 - 2];
    return { id, k, r, u: s.u, C, O, L, Q, len, az, el, am, em, y };
  });
  sets.set(name, S); return S;
}

// 가닥을 머리통에 입혀 쌓는다
//   o: { R 반지름, K 자료 → 머리 배율, hc 머리 가운데(머리 본 기준), hw 머리 본의 자리, M 빚은 머리통, fem, press 모자가 누르는 일, fine }
export function hairKit(B, o) {
  const { R, K, hc, hw, M } = o, wc = hc.map((v, i) => v + hw[i]), bone = o.rig.index, head = bone.head; let no = 0;
  // 머리통에 붙은 자리는 빚은 모양을 따르고, 목 아래로 늘어진 자리는 고른 배율만 따른다
  const fit = (x, y, z, q0, out) => { mapAt(M, x, y, z, _h); const el = Math.asin(clamp(y / (Math.hypot(x, y, z) || 1), -1, 1)) * D, k = lerp(K, (Math.hypot(..._h) * R) / q0, smooth((el + 42) / 26)); out[0] = x * k; out[1] = y * k; out[2] = z * k; return out; };
  const c = [0, 0, 0], T0 = new THREE.Vector3(), T1 = new THREE.Vector3(), qt = new THREE.Quaternion(), v = new THREE.Vector3();
  // p: { len 길이 배율, from 뿌리에서 잘라낼 만큼, thin 굵기, puff 부풀기, turn 옆으로 돌리기(도), lift 끝을 드는 각, mirror 좌우 뒤집기, wave 굽이(freq 잦기), bend(q, t) 자리 손질, w(y) 매다는 본, col, v0·v1 색 띠 }
  const put = (s, p = {}) => {
    const { k, r, C, O, L, Q, len } = s, N = p.rows || (p.len > 1.25 ? r + 4 : r), row = new Float32Array(N * 3), src = new Float32Array(N), q0 = new Float32Array(N), f = p.len ?? 1, from = p.from || 0, mir = p.mirror ? -1 : 1, turn = (p.turn || 0) / D;
    const down = p.down ?? 0.75, eT = [0, 1, 2].map((a) => (C[(r - 1) * 3 + a] - C[(r - 3) * 3 + a])), eL = Math.hypot(...eT) || 1; for (let a = 0; a < 3; a++) eT[a] = (eT[a] / eL) * (1 - down) + (a === 1 ? -down : 0);
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1), g = from + (1 - from) * t, d = g * f * len; src[i] = from + (1 - from) * t; let n = 1; while (n < r - 1 && L[n] < d) n++;
      const u = clamp((d - L[n - 1]) / (L[n] - L[n - 1] || 1), 0, 1), over = Math.max(0, d - len); for (let a = 0; a < 3; a++) c[a] = lerp(C[(n - 1) * 3 + a], C[n * 3 + a], u) + eT[a] * over; let q = lerp(Q[n - 1], Q[n], u);
      const l = Math.hypot(c[0], c[1], c[2]), high = l / q, e = 1 + (high - 1) * (p.puff ?? 1) + (p.lift || 0) * smooth(g * 1.3); for (let a = 0; a < 3; a++) c[a] *= e / high;
      const x = c[0] * mir, z = c[2], cs = Math.cos(turn * g), sn = Math.sin(turn * g); c[0] = x * cs + z * sn; c[2] = z * cs - x * sn; if (p.bend) p.bend(c, g, q);
      q0[i] = q; fit(c[0], c[1], c[2], q, c); for (let a = 0; a < 3; a++) row[i * 3 + a] = c[a];
    }
    if (p.wave) { const ph = no * 2.4, fq = p.freq || 5.2; for (let i = 0; i < N; i++) { const t = i / (N - 1), a = Math.min(N - 1, i + 1), b = Math.max(0, i - 1); T0.set(row[a * 3] - row[b * 3], row[a * 3 + 1] - row[b * 3 + 1], row[a * 3 + 2] - row[b * 3 + 2]).normalize(); v.set(row[i * 3], 0, row[i * 3 + 2]).normalize(); T1.crossVectors(T0, v).normalize(); const w = p.wave * R * smooth(t * 1.5 - 0.15), m = Math.sin((row[i * 3 + 1] / R) * fq + ph) * w, m2 = Math.cos((row[i * 3 + 1] / R) * fq + ph) * w * 0.6; row[i * 3] += T1.x * m + v.x * m2; row[i * 3 + 1] += T1.y * m; row[i * 3 + 2] += T1.z * m + v.z * m2; } }
    const n = N * k + 2, P = new Float32Array(n * 3), U = new Float32Array(n * 2), I = [], off = ((no++ * 0.377) % 1) * 0.84, SI = new Uint16Array(n * 4), SW = new Float32Array(n * 4), thin = p.thin ?? 1;
    const tan = (A, i, m, out) => { const a = Math.min(m - 1, i + 1), b = Math.max(0, i - 1); return out.set(A[a * 3] - A[b * 3], A[a * 3 + 1] - A[b * 3 + 1], A[a * 3 + 2] - A[b * 3 + 2]).normalize(); };
    for (let i = 0; i < N; i++) {
      // 테두리는 본디 가닥의 같은 비율 자리에서 가져와, 휜 방향만큼 돌려 놓는다
      const g = src[i] * (r - 1), j = Math.min(r - 2, Math.floor(g)), u = g - j; tan(C, Math.round(g), r, T0); T0.x *= mir; { const cs = Math.cos(turn * src[i]), sn = Math.sin(turn * src[i]), x = T0.x; T0.x = x * cs + T0.z * sn; T0.z = T0.z * cs - x * sn; } tan(row, i, N, T1); qt.setFromUnitVectors(T0, T1);
      for (let m = 0; m < k; m++) { const mm = mir < 0 ? k - 1 - m : m, a = (j * k + mm) * 3, b = ((j + 1) * k + mm) * 3; v.set(lerp(O[a], O[b], u) * mir, lerp(O[a + 1], O[b + 1], u), lerp(O[a + 2], O[b + 2], u)); { const cs = Math.cos(turn * src[i]), sn = Math.sin(turn * src[i]), x = v.x; v.x = x * cs + v.z * sn; v.z = v.z * cs - x * sn; } v.applyQuaternion(qt).multiplyScalar(K * thin); c[0] = row[i * 3] + v.x; c[1] = row[i * 3 + 1] + v.y; c[2] = row[i * 3 + 2] + v.z; const w = o.press ? o.press(c) : c, z = i * k + m; P[z * 3] = w[0]; P[z * 3 + 1] = w[1]; P[z * 3 + 2] = w[2]; const h = p.col ? null : hairUV(off + (m / k) * 0.15, lerp(p.v0 ?? 0.05, p.v1 ?? 1, i / (N - 1))); U[z * 2] = h ? h[0] : o.plain[0]; U[z * 2 + 1] = h ? h[1] : o.plain[1]; }
    }
    for (const [e, i] of [[n - 2, 0], [n - 1, N - 1]]) { for (let a = 0; a < 3; a++) { let q = 0; for (let m = 0; m < k; m++) q += P[(i * k + m) * 3 + a] / k; P[e * 3 + a] = q; } U[e * 2] = U[i * k * 2]; U[e * 2 + 1] = U[i * k * 2 + 1]; }
    for (let i = 0; i < N - 1; i++) for (let m = 0; m < k; m++) { const a = i * k + m, b = i * k + ((m + 1) % k); I.push(a, a + k, b, b, a + k, b + k); } for (let m = 0; m < k; m++) { const b = (m + 1) % k; I.push(n - 2, m, b, n - 1, (N - 1) * k + b, (N - 1) * k + m); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const Nn = g.attributes.normal, flip = turned(P, Nn, k, N); if (flip) { for (let i = 0; i < I.length; i += 3) { const x = I[i]; I[i] = I[i + 1]; I[i + 1] = x; } g.setIndex(I); g.computeVertexNormals(); }
    const hN = p.round ?? 0.45; for (let i = 0; i < n; i++) { v.set(P[i * 3], P[i * 3 + 1] * 0.8 + 0.01, P[i * 3 + 2]).normalize(); v.set(lerp(Nn.getX(i), v.x, hN), lerp(Nn.getY(i), v.y, hN), lerp(Nn.getZ(i), v.z, hN)).normalize(); Nn.setXYZ(i, v.x, v.y, v.z); }
    for (let i = 0; i < n; i++) { const y = P[i * 3 + 1] + hc[1]; for (let a = 0; a < 3; a++) P[i * 3 + a] += wc[a]; const w = p.w ? p.w(y, P[i * 3 + 2]) : null; if (!w) { SI[i * 4] = head; SW[i * 4] = 1; } else { let j = 0; for (const b in w) if (w[b] > 0.001 && j < 4) { SI[i * 4 + j] = bone[b]; SW[i * 4 + j] = w[b]; j++; } } }
    g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('skinIndex', new THREE.BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(SW, 4)); B.add(g, p.col || '#ffffff', { keepUV: true });
    return (t) => { const i = Math.round(t * (N - 1)); return [0, 1, 2].map((a) => row[i * 3 + a] + hc[a]); };                                     // 가닥의 한가운데(머리뼈 기준)
  };
  return { put };
}
// 가닥의 겉이 안으로 뒤집혔는가
function turned(P, N, k, rows) { let s = 0; for (let i = 0; i < rows; i++) { let x = 0, y = 0, z = 0; for (let m = 0; m < k; m++) { const a = (i * k + m) * 3; x += P[a] / k; y += P[a + 1] / k; z += P[a + 2] / k; } for (let m = 0; m < k; m++) { const a = i * k + m; s += (P[a * 3] - x) * N.getX(a) + (P[a * 3 + 1] - y) * N.getY(a) + (P[a * 3 + 2] - z) * N.getZ(a); } } return s < 0; }

// ------------------------------------------------------------------ 머리 모양 짜기
// 표본마다 어느 가닥이 어디인지. "0-3 7" 처럼 적는다. top 정수리 층, tail 묶어 늘어뜨린 다발, gather 묶는 자리로 빗어 모은 가닥
const G = {
  shag: { bang: '0-2 10-13 20-22', side: '3-6 9 14-19 39 50-52 64-66', top: '8 24-38', back: '7 40-49 53-63' },
  layer: { bang: '0-3 4-6 10 11 23 24 53 55 75-80', side: '7-9 36-40 58', back: '12-22 25-35 41-48 50-52 54 56 57' },
  twin: { bang: '4-11', side: '12-19', gather: '20-32 34-46', tail: '48-63' },
  bob: { bang: '24 34-39', side: '20-23 25-33 40-42', back: '0-19' },
  long: { bang: '0-9', side: '10-18', back: '19-44' },
  flare: { bang: '15-24', side: '11-14 25-34', back: '0-10 35-41' },
  mush: { bang: '19-26 32-36', side: '0 1 27-31 38-41', back: '2-18 42-46', part: '29 30 38-41' },
  buns: { bang: '38-48', side: '0 1 18-37 49 72-77', back: '2-17', coil: '52-69', ring: '70 71' },
};
const ids = (t) => t.split(' ').flatMap((q) => { const [a, b] = q.split('-').map(Number); return b === undefined ? [a] : Array.from({ length: b - a + 1 }, (_, i) => a + i); });
export const lock = (name, part) => { const S = strands(name); return ids(G[name][part]).map((i) => S[i]); };
// 앞머리마다: 표본과 손질. spin: 가닥을 통째로 옆으로 돌린다(가르마 자리 옮기기)
const spin = (deg) => (c) => { const a = deg / D, cs = Math.cos(a), sn = Math.sin(a), x = c[0]; c[0] = x * cs + c[2] * sn; c[2] = c[2] * cs - x * sn; };
const FRINGE = {
  down: (H, q) => H('shag', 'bang', q), veil: (H, q) => H('shag', 'bang', { ...q, each: (s) => ({ turn: s.az < 24 ? -16 - s.az * 0.4 : 6, len: q.len * (s.az < -20 ? 1.22 : s.az < 12 ? 0.98 : 0.9) }) }), crop: (H, q) => H('shag', 'bang', { ...q, len: q.len * 0.7, puff: q.puff * 1.1 }),
  see: (H, q) => H('twin', 'bang', { ...q, thin: 0.62 }), blunt: (H, q) => { H('bob', 'bang', q); H('bob', 'bang', { ...q, mirror: 1, only: (s) => s.id === 36 || s.id === 37 }); }, comma: (H, q) => H('layer', 'bang', q),
  curtain: (H, q) => { for (const mirror of [0, 1]) H('mush', 'part', { ...q, mirror, puff: q.puff * 0.8, thin: 1.5, each: (s) => ({ turn: (s.id === 29 || s.id === 30 ? -21 : -13) * (mirror ? -1 : 1), len: q.len * (s.id > 39 ? 0.88 : 1) }) }); }, trio: (H, q) => { FRINGE.curtain(H, q); H('shag', 'bang', { ...q, only: (s) => s.id === 11 || s.id === 1, thin: 0.72 }); },
  // 옆 가르마에서 이마를 비스듬히 덮어 길게 넘긴
  side: (H, q) => { for (const mirror of [1, 0]) H('mush', 'part', { ...q, mirror, thin: 1.5, bend: spin(27), each: (s) => ({ turn: mirror ? (s.id === 29 || s.id === 30 ? 2 : -4) : -20, len: q.len * (mirror ? 0.98 : s.id > 39 ? 0.8 : 0.9) }) }); H('mush', 'part', { ...q, mirror: 1, thin: 1.2, bend: spin(27), only: (s) => s.id === 29 || s.id === 38, turn: 20, len: q.len * 0.86 }); },
  baby: (H, q) => FRINGE.blunt(H, { ...q, len: q.len * 0.64 }), arch: (H, q) => { for (const mirror of [0, 1]) H('bob', 'bang', { ...q, mirror, thin: 1.1, only: (s) => !mirror || s.id > 35 && s.id < 39, each: (s) => ({ len: q.len * (0.86 + 0.42 * (s.az / 42) ** 2) }) }); },
  slant: (H, q) => { for (const mirror of [0, 1]) H('bob', 'bang', { ...q, mirror, thin: 1.1, only: (s) => !mirror || s.id > 35, each: (s) => ({ len: q.len * lerp(0.6, 1.5, clamp(((mirror ? -s.az : s.az) + 45) / 90, 0, 1)) }) }); },
  curly: (H, q) => { const c = { ...q, wave: Math.max(q.wave, 0.11), freq: 7, rows: 16 }; H('shag', 'bang', { ...c, len: q.len * 0.96 }); H('layer', 'bang', { ...c, thin: 0.75, only: (s) => s.id % 3 !== 0 }); },
  ripple: (H, q) => FRINGE.curtain((n, p, o) => H(n, p, { ...o, rows: 18, wave: Math.max(q.wave, 0.1), puff: q.puff * 1.15 }), { ...q, len: q.len * 1.02 }),
  lift: (H, q) => { for (const mirror of [0, 1]) H('mush', 'part', { ...q, mirror, puff: q.puff * 1.3, thin: 1.4, lift: 0.03, bend: spin(12), each: (s) => ({ turn: (s.id === 29 || s.id === 30 ? -30 : -24) * (mirror ? -1 : 1), len: q.len * 0.66 }) }); },
  spike: (H, q) => { H('shag', 'bang', { ...q, thin: 0.56 }); H('shag', 'bang', { ...q, mirror: 1, thin: 0.5, len: q.len * 0.9 }); H('twin', 'bang', { ...q, thin: 0.4, len: q.len * 1.08 }); },
  cover: (H, q) => { H('shag', 'bang', { ...q, len: q.len * 1.08 }); H('layer', 'bang', { ...q, len: q.len * 1.1, only: (s) => s.id < 56 }); H('bob', 'bang', { ...q, len: q.len * 1.2, thin: 1.1 }); },
};
// h: hairdo, o: hairKit 의 o 와 { fem, cap, helm, ears, swept, gather(묶은 머리인가), chain(본 사슬에 매다는 무게), twin(좌우 사슬의 무게) }
export function fitHair(B, h, o) {
  const kit = hairKit(B, o), { fem, cap, helm, ears, swept } = o, Lv = h.hrL || 0, Sv = h.hrS || 0, Bv = h.hrB || 0, Vv = h.hrV || 0, Wv = h.hrW || 0, V = 1 + Vv * (Vv < 0 ? 0.5 : 0.9), kind = h.back;
  const len = (v, a, b) => (v < 0 ? 1 + v * a : 1 + v * b), wave = Math.max(0, Wv) * 0.13 + (o.cut?.wave || 0) * (1 + Math.min(0, Wv)), base = { puff: V, wave };
  const H = (name, part, p = {}) => { for (const s of lock(name, part)) if (!p.only || p.only(s)) kit.put(s, { ...base, ...p, ...(p.each ? p.each(s) : null) }); };
  // 이마를 드러낸 머리: 앞으로 쏟아지는 옆머리를 귀 쪽으로 밀어 넘긴다
  const back = (c, t) => { const l = Math.hypot(c[0], c[2]), a = Math.atan2(c[0], c[2]), b = Math.abs(a) * D, n = (b + (clamp(104 - b, 0, 60) * 0.72) * smooth(1.2 - Math.max(0, t - 0.55))) / D; c[0] = Math.sin(n) * l * Math.sign(a); c[2] = Math.cos(n) * l; };
  const sideP = { len: len(Sv, 0.45, 0.6), ...(swept ? { bend: back } : null) }, side = (name, p) => { if (!ears) H(name, 'side', { ...sideP, ...p, len: sideP.len * (p?.len ?? 1) }); };
  if (!o.cut?.own && !swept && h.bang !== 'none') (FRINGE[h.bang] || FRINGE[fem ? 'see' : 'down'])(H, { ...base, len: len(Bv, 0.5, 0.42) });
  const L = len(Lv, 0.4, 0.55);
  // 목덜미로 내려오는 짧은 머리는 끝을 목 쪽으로 오므린다
  const nape = (c, t) => { const l = Math.hypot(...c), b = Math.max(0, -c[2] / l), k = 1 - 0.3 * smooth((-Math.asin(c[1] / l) * D - 14) / 34) * b * t; c[0] *= k; c[2] *= k; };
  if (o.cut?.make) {
    const cutAt = (s, e) => { for (let i = 1; i < s.r; i++) { const y = Math.asin(s.C[i * 3 + 1] / Math.hypot(s.C[i * 3], s.C[i * 3 + 1], s.C[i * 3 + 2])) * D; if (y < e && s.L[i] > s.len * 0.3) return s.L[i] / s.len; } return 1; };
    // 용수철처럼 말린 가닥: 머리통의 (방위각 a, 고도 e)에서 밖으로 감긴다
    const coil = (a, e, q, ph, sg, turns = 1.7) => { const u = [Math.sin(a / D) * Math.cos(e / D), Math.sin(e / D), Math.cos(a / D) * Math.cos(e / D)]; mapAt(o.M, ...u, _h); const R = o.R, l = Math.hypot(..._h) * R, t1 = new THREE.Vector3(u[2], 0, -u[0]).normalize(), t2 = new THREE.Vector3(...u).cross(t1), N = 13, no = ((a + 180) * 0.377 + e * 0.13) % 0.84; B.sweep(Array.from({ length: N }, (_, i) => { const t = i / (N - 1), g = ph + sg * t * turns * PI * 2, rr = q * R * (1 - 0.45 * t), d = l * (1 + q * (0.25 + 0.95 * t)); const p = [0, 1, 2].map((m) => o.hc[m] + u[m] * d + (t1.getComponent(m) * Math.cos(g) + t2.getComponent(m) * Math.sin(g)) * rr - (m === 1 ? t * q * R * 0.5 : 0)), b = o.press ? o.press(p.map((v, m) => v - o.hc[m])).map((v, m) => v + o.hc[m]) : p; return { p: b, r: R * q * 0.46 * (0.55 + 0.45 * Math.sin(PI * Math.min(1, 0.18 + t * 0.95))), col: '#ffffff' }; }), { seg: 6, bone: 'head', ref: u, capStart: 'round', capEnd: 'round', uv: (x, v) => hairUV(Math.abs(no) + x * 0.14, 0.15 + 0.6 * v) }); };
    // 머리통의 (방위각, 고도)에서 q 배 떨어진 자리(머리 본 기준)
    const at = (a, e, q) => { mapAt(o.M, Math.sin(a / D) * Math.cos(e / D), Math.sin(e / D), Math.cos(a / D) * Math.cos(e / D), _h); return _h.map((v, i) => o.hc[i] + v * o.R * q); };
    // 손으로 빚은 둥근 가닥 [{ p, r }…], 끈, 땋은 띠, 가는 땋은 가닥
    const strand = (pts, ref, off = 0.2) => B.sweep(pts.map((q) => ({ ...q, col: '#ffffff' })), { seg: 7, bone: 'head', ref, capStart: 'round', capEnd: 'round', uv: (x, v) => hairUV((off % 0.8) + x * 0.14, 0.45 + 0.35 * Math.abs(v * 2 - 1)) });
    const band = (pts, w, ref) => B.sweep(pts.map((p, i) => ({ p, rx: w[i], rz: o.R * 0.02, col: o.tie })), { seg: 6, bone: 'head', ref, capStart: 'round', capEnd: 'round' });
    const braid = (path, turns, r0, r1, loop) => o.plait(B, (t) => { const f = (u) => at(...path(u)), p = f(t), a = f(Math.min(1, t + 0.02)), b = f(Math.max(0, t - 0.02)), d = a.map((v, i) => v - b[i]), n = p.map((v, i) => v - o.hc[i]), l = Math.hypot(...n) || 1, z = n.map((v) => v / l), x = [d[1] * z[2] - d[2] * z[1], d[2] * z[0] - d[0] * z[2], d[0] * z[1] - d[1] * z[0]], m = Math.hypot(...x) || 1; return { p: p.map((v, i) => v + o.hw[i]), x: x.map((v) => v / m), z, w: { head: 1 } }; }, turns, o.R * r0, o.R * r1, { fine: o.fine, ref: [0, 1, 0] });
    const rope = (pts, r, w) => { const N = 26, cr = (t) => { const g = t * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(g)), u = g - i, q = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]]; return [0, 1, 2].map((m) => { const [a, b, c, d] = q.map((v) => v[m]); return b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a))); }); }; B.sweep(Array.from({ length: N }, (_, i) => { const t = i / (N - 1), p0 = cr(t), p = o.press ? o.press(p0.map((v, m) => v - o.hc[m])).map((v, m) => v + o.hc[m]) : p0; return { p: p.map((v, m) => v + o.hw[m]), r: o.R * r * (1 + 0.22 * (i % 2)) * (t > 0.96 ? 0.6 : 1), col: '#ffffff', w: (w && w(p[1])) || { head: 1 } }; }), { seg: 6, ref: [0, 0.2, -1], capStart: 'round', capEnd: 'round', uv: (x, v) => hairUV(Math.abs(pts[0][0] * 9) % 0.8 + x * 0.14, 0.1 + 0.85 * v) }); };
    return o.cut.make({ H, coil, at, strand, band, braid, rope, hc: o.hc, tie: o.tie, hairC: o.hairC, S: lock, put: (s, p) => kit.put(s, { ...base, ...p }), side, cutAt, lay: o.lay, up: o.up, line: o.line, h, o, B, R: o.R, L, V, Lv, Sv, Bv, Vv, wave, fem, cap, helm, ears, swept, bang: h.bang, chain: o.chain, twin: o.twin });
  }
  if (kind === 'long') { const w = o.chain, wv = Math.max(wave, (h.wave || 0) * 9 * (1 + Math.min(0, Wv))); H('long', 'back', { len: L, w, wave: wv, ...(wv ? { rows: 24 } : null) }); side('long', { len: h.lock ? 1.45 : 1, wave: wv }); }
  else if (kind === 'bob') { H('bob', 'back', { len: L }); side('bob'); }
  else if (kind === 'buns') { H('buns', 'back', { len: L * 0.72 }); side('buns'); if (!cap) { H('buns', 'coil', { round: 0.2, puff: 1 + 0.4 * Lv }); H('buns', 'ring', { col: o.tie, round: 0 }); } }
  else if (kind === 'mop') { H('mush', 'back', { len: L, puff: V * 1.15 }); side('mush', { puff: V * 1.1 }); H('layer', 'side', { puff: V * 1.1 }); }
  else if (kind === 'twin') { H('twin', 'gather'); side('twin'); if (!h.plait) for (const s of lock('twin', 'tail')) kit.put(s, { ...base, len: L * 1.35, thin: 1.1, w: o.twin(s.az > 0 ? 'L' : 'R') }); }
  else if (kind === 'wolf') { if (!cap) H('shag', 'top', { puff: V * 1.1 }); H('shag', 'back', { puff: V * 1.1 }); side('shag'); H('flare', 'back', { len: L * 0.8, puff: V * 0.82, thin: 0.95 }); }
  else if (kind === 'short') { H('layer', 'back', { puff: V * 0.85, len: L * 1.06, bend: nape }); side('layer'); }
  else if (o.gather) { if (fem) side('twin', { only: (s) => s.id % 2 === 0 || s.id > 17 }); else if (!swept) side('shag', { only: (s) => [3, 4, 5, 14, 15, 16, 19].includes(s.id) }); }
  else { if (!cap) H('shag', 'top', { len: 1 }); H('shag', 'back', { len: L * 1.16, bend: nape }); side('shag'); }          // 'spiky'와 앞머리를 내린 남자의 묶은 머리
  if (kind === 'long' && o.knot && !ears && !swept) {
    // 옆머리 한 가닥에 가위표로 엮은 붉은 끈
    const lk = lock('long', 'side').filter((q) => q.az > 0)[1], at = lk && kit.put(lk, { ...base, ...sideP });
    if (at) for (const t of [0.4, 0.48]) { const p = at(t), hx = p[0] - o.hc[0], hz = p[2] - o.hc[2], l = Math.hypot(hx, hz) || 1, n = [hx / l, 0, hz / l], u = [n[2], 0, -n[0]]; for (const q of [1, -1]) B.sweep(Array.from({ length: 9 }, (_, i) => { const v = i / 4 - 1, e = o.R * (0.13 * Math.sqrt(1 - v * v * 0.8) + 0.01); return { p: [0, 1, 2].map((a) => p[a] + n[a] * e + u[a] * v * o.R * 0.17 * q + (a === 1 ? v * o.R * 0.13 : 0)), rx: o.R * 0.034, rz: o.R * 0.016, col: o.knot }; }), { seg: 6, bone: 'head', ref: [u[0], 0, u[2]], capStart: 'round', capEnd: 'round' }); }
  }
}

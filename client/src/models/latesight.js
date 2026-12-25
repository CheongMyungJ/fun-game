// 네 땅의 새 볼거리: 범꼬리 등대·소금밭·연·모래성(범의 땅), 바람 문·언 폭포·얼음에 갇힌 배·물범 바위(흰뫼),
// 해가 걸린 뽕나무·금닭의 홰·달집·선돌·큰 해바라기(해거름), 별고래의 뼈·별종·별유리·소원나무·별시계(미리내).
// structures.js 의 도구로 짓고 BUILD 에 보탠다(놓이는 자리는 shared/world.js)
import * as THREE from 'three';
import { Builder, WHITE_UV, shade as shadeRaw, mix } from './util.js';
import { hash3, limb, blade, leafCanopy, Cards, LEAF } from './propkit.js';
import { C, BAND, BUILD, Part, addRoof, podium, cloth } from './structures.js';
import { sheet } from './village.js';
import { starShape, constel, star, gem } from './miri.js';

const PI = Math.PI, TAU = PI * 2, shade = (c, k) => shadeRaw(c, k, 0.5), rnd = (i, s = 1) => hash3(i, s, 47, 91), lerp = (a, b, t) => a + (b - a) * t, cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const sm = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); }, W = () => WHITE_UV, V3 = (a) => new THREE.Vector3(...a);

// ---------------------------------------------------------------- 도구
// 굽은 길을 따라가는 살: pts [[x, y, z, 반지름], …] 을 매끈하게 이어 감싼다. rad(t, a) 반지름 배율, col(t, a) 색
function pipe(B, pts, o = {}) {
  const cv = new THREE.CatmullRomCurve3(pts.map(V3), false, 'centripetal'), nv = o.nv || 24, nu = o.nu || 14, n = pts.length - 1, F = [];
  let v = V3(o.ref || [0, 0, 1]);
  for (let i = 0; i <= nv; i++) { const t = i / nv, p = cv.getPoint(t), d = cv.getTangent(t); v = v.clone().addScaledVector(d, -v.dot(d)).normalize(); const u = new THREE.Vector3().crossVectors(d, v), f = Math.min(n - 1e-6, t * n), k = Math.floor(f), q = f - k, e = q * q * (3 - 2 * q); F.push({ p, u, v, r: lerp(pts[k][3], pts[k + 1][3], e) }); }
  const at = (a, t, g = 0) => { const f = F[Math.round(t * nv)], r = f.r * (o.rad ? o.rad(t, a) : 1) + g, c = Math.cos(a) * r * (o.sx || 1), s = Math.sin(a) * r * (o.sz || 1); return [f.p.x + f.u.x * c + f.v.x * s, f.p.y + f.u.y * c + f.v.y * s, f.p.z + f.u.z * c + f.v.z * s]; };
  sheet(B, (u, w) => at(u * TAU, w), nu, nv, (u, w) => (typeof o.col === 'function' ? o.col(w, u * TAU) : o.col), W, true);
  for (const e of [0, 1]) if ((e ? o.end : o.start) !== false) { const f = F[e ? nv : 0], q = e ? 1 : -1, d = cv.getTangent(e).multiplyScalar(q * f.r * (o.cap ?? 0.6)), c = typeof o.col === 'function' ? o.col(e, 0) : o.col; sheet(B, (u, w) => { const a = u * TAU, k = Math.cos((w * PI) / 2), h = Math.sin((w * PI) / 2), x = at(a, e); return [lerp(f.p.x, x[0], k) + d.x * h, lerp(f.p.y, x[1], k) + d.y * h, lerp(f.p.z, x[2], k) + d.z * h]; }, nu, 3, c, W, !!e); }
  return { at, F };
}
const bough = (B, pts, o) => limb(B, pts, { seg: 7, cap: 'round', ...o });
// 떨어져 있는 잎 무더기 여럿: 무더기마다 따로 잎을 두른다. L [[x, y, z, 반지름, 눌림], …]
function crown(K, L, o) { K.F ||= { S: new Builder(), K: new Cards() }; L.forEach(([x, y, z, r, f], i) => leafCanopy(K.F.S, K.F.K, [[x, y, z, r, f], [x + r * 0.5 * Math.sin(i * 2.4), y + r * 0.35, z + r * 0.5 * Math.cos(i * 2.4), r * 0.62, f]], { bend: 0.5, flat: 0.16, cards: 2, inner: 1, cells: LEAF.round, ...o, seed: (o.seed || 1) + i })); }
// 눈 더미
const snow = (P, r, x, y, z, s = [1.3, 0.35, 1.1]) => P.orb('#f6faff', r, x, y, z, s, 10, 6);
// 색종이 오색
const PAPER = ['#e8503a', '#f6c83a', '#3a78d8', '#34a870', '#fbf6ea', '#e87ab0'];

// ================================================================ 범의 땅
// 범꼬리 등대: 줄무늬 꼬리가 하늘로 서서, 끝을 말아 등불을 걸었다
BUILD.taillight = (K) => {
  const P = new Part(K), B = K.B, fur = '#f0953a', furL = '#ffc06a', ink = '#3a2622', cream = '#fff0d2';
  const R0 = [[0, 1.0, 0, 2.55], [0.1, 3.2, 0, 1.75], [-0.35, 5.8, 0, 1.42], [-0.7, 8.4, 0, 1.26], [-0.2, 10.8, 0, 1.16], [1.4, 12.5, 0, 1.06], [3.35, 12.6, 0, 0.92], [4.2, 11.4, 0, 0.62]];
  pipe(B, R0, { nv: 78, nu: 22, cap: 1.2, rad: (t, a) => 1 + 0.03 * Math.sin(a * 5 + t * 30) + 0.05 * sm(0.9, 1, t), col: (t, a) => { const q = t * 12.5 + 0.16 * Math.sin(a * 2 + 0.6) + 0.1 * Math.sin(a * 5), f = q - Math.floor(q); if (t > 0.9) return cream; return f < 0.36 && t > 0.05 ? ink : mix(fur, furL, 0.5 + 0.5 * Math.sin(a)); } });
  // 꼬리 밑동: 돌을 쌓은 축대와 물결
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU + rnd(i) * 0.2, r = 2.75 + rnd(i, 2) * 0.25; P.rock(0.72 + rnd(i, 3) * 0.3, Math.sin(a) * r, 0.36, Math.cos(a) * r, [1.05, 0.95, 0.85], 300 + i, '#7f7a76', '#cdc6b8'); }
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + 0.2; P.rock(0.52 + rnd(i, 5) * 0.2, Math.sin(a) * 2.35, 1.0, Math.cos(a) * 2.35, [1.05, 0.8, 0.9], 330 + i, '#8c867e', '#dcd4c4'); }
  // 문과 돌계단, 둥근 창
  { const F = new Part(K, 0, 0, 2.26); F.box('#5a3a2a', 1.34, 2.3, 0.5, 0, 1.75, -0.1); F.tbox('#a8683e', BAND.board, 2, 1.0, 1.9, 0.12, 0, 1.66, 0.2, null, { faces: 'all' }); F.det(C.gold, 0.1, 0.1, 0.08, 0.32, 1.6, 0.3); for (let i = 0; i < 3; i++) F.box(i % 2 ? '#b9b2a4' : '#cbc4b4', 1.9 + i * 0.24, 0.26, 0.6, 0, 0.6 - i * 0.24, 0.55 + i * 0.42); F.orb(cream, 0.2, 0, 3.05, 0.16, [1.6, 0.9, 0.6]); F.orb(ink, 0.09, 0, 3.07, 0.3); }
  for (const [y, a, x] of [[4.6, 0.7, -0.12], [6.9, -0.6, -0.52], [9.0, 0.3, -0.66]]) { const r = y < 5 ? 1.56 : y < 8 ? 1.36 : 1.24, Q = new Part(K, x + Math.sin(a) * r, y, Math.cos(a) * r, a); Q.cyl('#5a3a2a', 0.36, 0.36, 0.2, 14, 0, 0, 0, [PI / 2, 0, 0]); K.Wn.cyl(0.27, 0.27, 0.04, 14, '#ffe6a8', Q.o(0, 0, 0.12, [PI / 2, 0, 0])); Q.det('#5a3a2a', 0.04, 0.54, 0.04, 0, 0, 0.15).det('#5a3a2a', 0.54, 0.04, 0.04, 0, 0, 0.15); }
  // 끝에 건 큰 등: 유리 불집과 놋쇠 지붕
  { const L = new Part(K, 4.55, 0, 0); L.tube('#c9973a', [-0.32, 11.1, 0], [0, 10.35, 0], 0.07, 0.07, 7); L.B.add(new THREE.TorusGeometry(0.2, 0.05, 7, 16), '#e0ae48', L.o(0, 10.2, 0)); L.cone('#c9973a', 1.05, 0.72, 8, 0, 9.72, 0, null, { color2: '#f0c868' }); L.cyl('#8f6420', 1.02, 1.02, 0.1, 8, 0, 9.36, 0); K.Lm.cyl(0.62, 0.5, 1.5, 8, '#ff9a2a', L.o(0, 8.58, 0, null, { color2: '#ffe28a' })); K.Lm.orb(0.34, '#fff2c0', L.o(0, 8.5, 0), 10, 8); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + PI / 8; L.tube('#8f6420', [Math.sin(a) * 0.7, 9.36, Math.cos(a) * 0.7], [Math.sin(a) * 0.58, 7.8, Math.cos(a) * 0.58], 0.045, 0.045, 5); } L.cyl('#c9973a', 0.7, 0.42, 0.28, 8, 0, 7.72, 0); L.cone('#8f6420', 0.2, 0.36, 6, 0, 7.44, 0, [PI, 0, 0]); }
  // 밧줄 난간을 두른 길과 부표
  for (let i = 0; i < 5; i++) { const a = 0.75 + i * 0.32, x = Math.sin(a) * 3.05, z = Math.cos(a) * 3.05; P.cyl(C.woodL, 0.08, 0.1, 1.0, 7, x, 0.8, z); } P.orb('#e8503a', 0.32, 2.2, 1.0, 2.2, [1, 1.2, 1]).orb('#fbf6ea', 0.26, 2.55, 0.86, 1.95, [1, 1.2, 1]); P.cyl(C.rope, 0.36, 0.38, 0.16, 12, -2.1, 0.86, 2.25);
};

// 떠밀려 온 나무: 껍질이 벗겨져 뼈처럼 흰 둥치와 엉킨 뿌리
BUILD.driftwood = (K) => {
  const P = new Part(K), B = K.B, a = '#b8a892', b = '#e8dcc6', st = '#8d7c68';
  bough(B, [[-2.0, 0.42, 0.1, 0.42], [-1.0, 0.5, 0, 0.36], [0.2, 0.44, -0.1, 0.3], [1.4, 0.62, 0.05, 0.2], [2.3, 1.0, 0.2, 0.09]], { seg: 10, c0: a, c1: b, streak: st, seed: 5, capStart: 'round' });
  for (const [i, p] of [[[-2.1, 0.45, 0.1], [-2.5, 1.0, 0.5], [-2.45, 1.7, 0.8]], [[-2.1, 0.4, 0], [-2.7, 0.7, -0.3], [-3.0, 1.2, -0.7]], [[-2.05, 0.35, 0.1], [-2.6, 0.25, 0.45], [-3.1, 0.1, 0.55]], [[-2.1, 0.5, -0.1], [-2.35, 1.0, -0.4], [-2.2, 1.45, -0.8]], [[0.1, 0.55, -0.05], [0.5, 1.2, -0.3], [0.45, 1.8, -0.2]], [[0.9, 0.5, 0], [1.4, 0.35, 0.6], [2.0, 0.5, 0.95]], [[1.2, 0.6, 0], [1.5, 1.2, -0.25], [1.95, 1.55, -0.5]]].entries()) bough(B, p.map((q, k) => [...q, [0.19, 0.12, 0.03][k]]), { seg: 6, c0: a, c1: b, seed: 9 + i });
  for (let i = 0; i < 7; i++) P.orb(['#f4e6d4', '#e6b8a4', '#cfe0e4'][i % 3], 0.09 + rnd(i) * 0.05, -1.6 + i * 0.6, 0.05, (i % 2 ? 0.75 : -0.7) + rnd(i, 2) * 0.2, [1.2, 0.55, 1], 7, 4); P.orb('#7a9a5e', 0.3, -0.5, 0.75, 0.05, [1.5, 0.3, 0.9], 8, 5).orb('#8fb074', 0.2, 0.4, 0.7, 0, [1.4, 0.3, 0.9], 8, 5);
};

// 소금밭 한 칸: 흙둑을 두른 얕은 바닥. 0 하늘이 비치는 물, 1 소금꽃이 피는 물, 2 긁어모은 소금
BUILD.saltpan = (K, v = 0) => {
  const P = new Part(K), dirt = '#b09676', dirtL = '#d6bf98';
  for (const [x, z, w, d] of [[0, 3.1, 9, 0.5], [0, -3.1, 9, 0.5], [4.3, 0, 0.5, 5.8], [-4.3, 0, 0.5, 5.8]]) { P.box(dirt, w, 0.5, d, x, 0.05, z); P.box(dirtL, w - 0.08, 0.05, d - 0.08, x, 0.32, z); }
  // 바닥: 옹기 조각을 깐 자리 위로 물이 얇게 고인다
  sheet(P.B, (a, b) => [(a - 0.5) * 8.2, 0.18, (0.5 - b) * 5.8], 14, 10, (a, b) => { const n = rnd(Math.round(a * 14), Math.round(b * 10) + v * 40), e = sm(0, 0.12, Math.min(a, 1 - a, b, 1 - b)); return v === 0 ? mix('#dcecf2', mix('#7fc0de', '#b8e2f0', b), e * 0.9) : v === 1 ? mix('#f6f6f2', n > 0.45 ? '#c8e4ee' : '#ffffff', e) : mix('#eee4d2', n > 0.5 ? '#ffffff' : '#dcd2c2', e * 0.8); }, W);
  if (v === 1) for (let i = 0; i < 26; i++) P.orb('#ffffff', 0.1 + rnd(i) * 0.16, (rnd(i, 2) - 0.5) * 7.6, 0.2, (rnd(i, 3) - 0.5) * 5, [1.6, 0.3, 1.3], 7, 4);
  if (v === 2) for (const [x, z, r] of [[-2.6, 1.2, 0.9], [-0.4, -1.1, 1.05], [2.2, 0.8, 0.95], [2.9, -1.6, 0.62]]) { P.cone('#ffffff', r, r * 1.05, 11, x, 0.18 + r * 0.52, z, null, { color2: '#ffffff' }); P.orb('#eef4fa', r * 1.02, x, 0.2, z, [1.05, 0.2, 1.05], 11, 5); }
  // 고무래와 물통
  if (v) { const s = v === 1 ? 1 : -1; P.tube(C.woodL, [s * 1.9, 0.26, 2.1], [s * 3.4, 1.5, 3.3], 0.035, 0.035, 6); P.box(C.wood, 1.1, 0.24, 0.06, s * 1.86, 0.3, 2.06, [0, s * 0.85, 0]); }
};

// 무자위: 발로 밟아 물을 퍼 올리는 바퀴
BUILD.waterwheel = (K) => {
  const P = new Part(K), w = '#8c6242', wl = '#c49a68', R = 1.15, cy = 1.32;
  for (const s of [1, -1]) { P.tube(w, [s * 0.5, 0, 0.55], [s * 0.42, cy, 0], 0.07, 0.07, 7).tube(w, [s * 0.5, 0, -0.55], [s * 0.42, cy, 0], 0.07, 0.07, 7); P.tube(w, [s * 0.6, 0, -1.0], [s * 0.6, 2.7, -1.0], 0.06, 0.05, 7); }
  P.tube(w, [-0.75, 2.2, -1.0], [0.75, 2.2, -1.0], 0.055, 0.055, 6); P.tube('#5a4030', [-0.55, cy, 0], [0.55, cy, 0], 0.08, 0.08, 8);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, b = ((i + 1) / 16) * TAU, c = Math.cos(a), s = Math.sin(a); for (const x of [-0.27, 0.27]) P.tube(wl, [x, cy + s * R, c * R], [x, cy + Math.sin(b) * R, Math.cos(b) * R], 0.04, 0.04, 5); P.box(i % 2 ? wl : '#b48858', 0.66, 0.05, 0.36, 0, cy + s * R * 1.04, c * R * 1.04, [-a + 0.35, 0, 0]); if (i % 2) P.tube(w, [0, cy, 0], [0, cy + s * R, c * R], 0.03, 0.03, 5); }
  P.box('#a8804e', 0.9, 0.12, 2.2, 0.0, 0.18, 0.5); P.box('#8ec8de', 0.72, 0.03, 2.1, 0, 0.25, 0.5); for (let i = 0; i < 5; i++) P.orb('#e4f6fc', 0.09, (rnd(i) - 0.5) * 0.5, 0.35 + i * 0.12, 1.1 - i * 0.05, null, 6, 4);
};

// 연 매단 장대: 0 방패연, 1 가오리연, 2 범 얼굴 연, 3 까치연
const KITES = [
  (Q, c) => { Q.box('#fbf3dc', 1.7, 2.1, 0.03, 0, 0, 0); Q.det('#e8503a', 1.72, 0.52, 0.035, 0, 0.79, 0).det('#3a78d8', 1.72, 0.5, 0.035, 0, -0.8, 0); Q.K.B.add(new THREE.TorusGeometry(0.4, 0.05, 6, 22), '#2a2a34', Q.o(0, 0, 0.02)); Q.cyl('#bfe0f4', 0.38, 0.38, 0.04, 20, 0, 0, 0, [PI / 2, 0, 0]); for (const s of [1, -1]) { Q.det(C.woodL, 2.6, 0.03, 0.03, 0, 0, 0.03, [0, 0, s * 0.89]); Q.det('#f6c83a', 0.3, 0.3, 0.036, s * 0.6, 0.78, 0, [0, 0, PI / 4]); } },
  (Q) => { Q.box('#f6c83a', 1.5, 1.5, 0.03, 0, 0, 0, [0, 0, PI / 4]); Q.det('#e87a2a', 0.8, 0.8, 0.036, 0, 0.1, 0, [0, 0, PI / 4]); for (const s of [1, -1]) { Q.orb('#ffffff', 0.16, s * 0.3, 0.3, 0.02, [1, 1, 0.25]).orb('#1f1a24', 0.08, s * 0.3, 0.3, 0.05, [1, 1, 0.3]); Q.box('#e8503a', 0.5, 0.5, 0.03, s * 0.98, -0.06, 0, [0, 0, PI / 4]); } },
  (Q) => { Q.box('#f59a38', 1.7, 1.7, 0.03, 0, 0, 0); Q.orb('#f59a38', 0.36, -0.7, 0.86, 0, [1, 1, 0.08]).orb('#f59a38', 0.36, 0.7, 0.86, 0, [1, 1, 0.08]); Q.orb('#fff0d8', 0.52, 0, -0.36, 0.01, [1.15, 0.74, 0.06]); for (const s of [1, -1]) { Q.orb('#ffffff', 0.22, s * 0.38, 0.22, 0.02, [1, 1, 0.12]).orb('#1f1a24', 0.12, s * 0.34, 0.2, 0.04, [1, 1, 0.2]); for (const [x, y, r] of [[0.68, -0.1, 0.2], [0.7, -0.4, -0.1], [0.62, 0.62, -0.5]]) Q.det('#33211c', 0.36, 0.09, 0.036, s * x, y, 0, [0, 0, s * r]); } for (const x of [-0.16, 0, 0.16]) Q.det('#33211c', 0.07, 0.34, 0.036, x, 0.64 - Math.abs(x) * 0.4, 0); Q.orb('#e06a7a', 0.13, 0, -0.16, 0.04, [1.3, 0.8, 0.3]); Q.det('#33211c', 0.36, 0.05, 0.036, 0, -0.5, 0.02); },
  (Q) => { Q.box('#2a3044', 0.7, 1.5, 0.03, 0, 0, 0); Q.orb('#2a3044', 0.36, 0, 0.92, 0, [1, 1, 0.1]); Q.cone('#f6a83a', 0.12, 0.34, 6, 0, 1.36, 0); Q.det('#ffffff', 0.5, 0.7, 0.036, 0, -0.1, 0); for (const s of [1, -1]) { Q.box('#2a3044', 1.1, 0.52, 0.03, s * 0.8, 0.22, 0, [0, 0, s * 0.3]); Q.det('#ffffff', 0.5, 0.2, 0.036, s * 1.0, 0.26, 0, [0, 0, s * 0.3]); Q.orb('#ffffff', 0.08, s * 0.14, 0.96, 0.03, [1, 1, 0.3]); } },
];
BUILD.kitepole = (K, v = 0) => {
  const P = new Part(K), x = 2.3, y = 8.4 + v * 0.5, z = -1.6;
  P.cyl('#a3bf62', 0.05, 0.09, 4.4, 8, 0, 2.2, 0, null, { color2: '#d2dc8c' }); for (const q of [1.1, 2.2, 3.3]) P.cyl('#7f9a44', 0.085, 0.085, 0.05, 8, 0, q, 0); P.rock(0.36, 0.2, 0.12, 0.1, [1.2, 0.7, 1], 401).rock(0.28, -0.24, 0.1, 0.12, [1.1, 0.7, 1], 402);
  P.cyl('#e0b878', 0.16, 0.16, 0.3, 9, 0, 1.3, 0.14, [0, 0, PI / 2]); let p = [0, 4.35, 0]; for (let i = 1; i <= 6; i++) { const t = i / 6, q = [x * t, 4.35 + (y - 4.35) * (t * t * 0.45 + t * 0.55), z * t]; P.tube('#f4f0e4', p, q, 0.012, 0.012, 4); p = q; }
  const Q = new Part(K, x, y + 0.3, z, 0.25); KITES[v % 4](Q);
  for (const [s, c] of v === 1 ? [[0, 0]] : [[-0.6, 0], [0.6, 2]]) { cloth(Q, [s - 0.07, -0.95, 0], [s + 0.07, -0.95, 0.02], v === 1 ? 3 : 2.1, PAPER[c], 0.55, { cols: [PAPER[c], PAPER[4], PAPER[c + 1], PAPER[4], PAPER[c]], ny: 8, nx: 1 }); }
};

// 모래성: 성벽과 망루, 가운데 다락집까지 모래로 쌓고 조가비를 박았다
BUILD.sandcastle = (K) => {
  const P = new Part(K), a = '#dfc48c', b = '#f7e6bc', d = '#b99a62', N = 6;
  P.orb(a, 1.85, 0, -0.16, 0, [1, 0.24, 1], 22, 8, { color2: b });
  for (let i = 0; i < N; i++) { const q = (i / N) * TAU + PI / N, x = Math.sin(q) * 1.3, z = Math.cos(q) * 1.3; P.cyl(a, 0.24, 0.31, 0.86, 11, x, 0.62, z, null, { color2: b }); for (let k = 0; k < 5; k++) { const e = (k / 5) * TAU; P.det(b, 0.1, 0.12, 0.08, x + Math.sin(e) * 0.2, 1.1, z + Math.cos(e) * 0.2, [0, e, 0]); } P.cone(d, 0.21, 0.3, 9, x, 1.24, z, null, { color2: b });
    const q1 = q + TAU / N, x1 = Math.sin(q1) * 1.3, z1 = Math.cos(q1) * 1.3, m = Math.atan2(x + x1, z + z1), L = Math.hypot(x1 - x, z1 - z); if (i === N - 1) { P.box(a, 0.26, 0.6, 0.24, (x * 0.7 + x1 * 0.3), 0.52, (z * 0.7 + z1 * 0.3), [0, m, 0]).box(a, 0.26, 0.6, 0.24, (x * 0.3 + x1 * 0.7), 0.52, (z * 0.3 + z1 * 0.7), [0, m, 0]).box(b, L * 0.8, 0.2, 0.26, (x + x1) / 2, 0.86, (z + z1) / 2, [0, m, 0]); } else { P.box(a, L, 0.62, 0.22, (x + x1) / 2, 0.5, (z + z1) / 2, [0, m, 0], { color2: b }); for (let k = 0; k < 5; k++) { const t = 0.18 + k * 0.16; P.det(b, 0.1, 0.1, 0.23, lerp(x, x1, t), 0.86, lerp(z, z1, t), [0, m, 0]); } } }
  // 가운데 다락집: 켜마다 처마를 낸 두 층 지붕
  P.cyl(a, 0.72, 0.85, 0.4, 14, 0, 0.42, 0); P.box(a, 0.9, 0.5, 0.74, 0, 0.84, 0); for (const x of [-0.24, 0, 0.24]) P.det(d, 0.14, 0.28, 0.03, x, 0.8, 0.38);
  const roof = (w, dd, y, h) => { sheet(P.B, (u, v) => { const q = u * TAU, sx = Math.sin(q), cz = Math.cos(q), e = Math.pow(Math.pow(Math.abs(sx), 5) + Math.pow(Math.abs(cz), 5), -0.2), k = 1 - v * 0.62, c = Math.pow(Math.abs(Math.sin(q * 2)), 3) * 0.12 * (1 - v); return [sx * e * w * k, y + h * Math.pow(v, 1.3) + c, cz * e * dd * k]; }, 32, 5, (u, v) => (Math.floor(u * 32) % 2 ? mix(d, b, v) : a), W, false); P.box(b, w * 0.86, 0.09, 0.12, 0, y + h + 0.02, 0); };
  roof(0.84, 0.72, 1.06, 0.3); P.box(a, 0.52, 0.3, 0.42, 0, 1.46, 0); roof(0.56, 0.48, 1.58, 0.26); for (let i = 0; i < 9; i++) { const q = i * 0.7 + 0.2; P.orb(['#ffd8c8', '#fff4e4', '#c8e4ea'][i % 3], 0.075, Math.sin(q) * 1.62, 0.2, Math.cos(q) * 1.62, [1.1, 0.7, 1], 7, 4); }
  P.tube(C.woodL, [0, 1.8, 0], [0, 2.4, 0], 0.018, 0.018, 5); cloth(P, [0, 2.38, 0], [0.42, 2.34, 0], 0.26, '#e8503a', 0.1, { side: true, nx: 4, ny: 1 }); P.cyl('#4a90d0', 0.17, 0.13, 0.26, 10, 1.5, 0.2, 1.05, [0.2, 0, 1.2]); P.tube('#e8503a', [1.2, 0.14, 1.36], [0.8, 0.5, 1.56], 0.03, 0.03, 5);
};

// ================================================================ 흰뫼
// 바람 문: 만 년 동안 바람이 깎아 뚫은 바위 문. 켜켜이 결이 졌다
const ROCK = ['#6f7c92', '#98a6bc', '#c2ccdc'];
BUILD.windarch = (K) => {
  const P = new Part(K), B = K.B, band = (y, n) => { const q = y * 1.5 + n * 0.9, f = q - Math.floor(q); return f < 0.3 ? ROCK[0] : f < 0.7 ? ROCK[1] : mix(ROCK[1], ROCK[2], 0.7); };
  const pts = [[-5.3, -0.8, 0.1, 2.35], [-5.0, 1.8, 0, 1.75], [-5.1, 4.2, 0.1, 1.55], [-4.0, 6.7, 0, 1.6], [-1.7, 8.2, -0.1, 1.35], [1.1, 8.5, 0, 1.2], [3.6, 7.2, 0.1, 1.4], [4.8, 4.8, 0, 1.5], [4.9, 2.2, 0, 1.75], [5.2, -0.8, 0, 2.3]];
  const S = pipe(B, pts, { nv: 64, nu: 18, sz: 0.86, start: false, end: false, rad: (t, a) => 1 + 0.16 * Math.sin(t * 38 + Math.sin(a * 2) * 1.4) * 0.5 + 0.1 * (hash3(Math.round(t * 64), Math.round((a / TAU) * 18) % 18, 3, 7) - 0.5) + 0.07 * Math.sin(a * 3 + t * 9), col: (t, a) => { const i = t * 9, k = Math.min(8, Math.floor(i)), y = lerp(pts[k][1], pts[k + 1][1], i - k) + Math.sin(a) * 0.5; return band(y, Math.sin(a * 2 + t * 6) * 0.3); } });
  // 머리에 인 눈과 고드름, 소나무 한 그루
  for (let i = 0; i < 15; i++) { const t = 0.32 + i * 0.027, p = S.F[Math.round(t * 64)]; snow(P, 0.72, p.p.x, p.p.y + p.r * 0.92, p.p.z + Math.sin(i * 2.1) * 0.25, [1.05, 0.3, 1.15]); }
  for (let i = 0; i < 11; i++) { const t = 0.36 + i * 0.03, p = S.F[Math.round(t * 64)], h = 0.5 + rnd(i) * 0.9; P.cone('#cfeefc', 0.11, h, 6, p.p.x + (rnd(i, 2) - 0.5) * 0.4, p.p.y - p.r * 0.9 - h / 2, (rnd(i, 3) - 0.5) * 0.7, [PI, 0, 0], { color2: '#8ec8e8' }); }
  bough(B, [[-2.6, 8.9, 0, 0.17], [-2.9, 9.7, 0.1, 0.12], [-3.6, 10.3, 0.2, 0.06]], { c0: '#6a4a36', c1: '#8c6648' }); for (const [x, y, z, r] of [[-3.7, 10.5, 0.2, 0.7], [-3.0, 10.8, 0.1, 0.6], [-4.3, 10.2, 0.3, 0.45]]) { P.orb('#2f6a4e', r, x, y, z, [1.4, 0.42, 1.2], 10, 6, { color2: '#5a9a6a' }); snow(P, r * 0.7, x, y + r * 0.3, z, [1.3, 0.24, 1.1]); }
  // 지나간 이들이 맨 오색 천
  for (const [x0, y0, x1, y1] of [[-3.9, 5.4, 3.9, 5.7]]) for (let i = 0; i <= 12; i++) { const t = i / 12, x = lerp(x0, x1, t), y = lerp(y0, y1, t) - Math.sin(t * PI) * 1.0; if (i < 12) { const u = (i + 1) / 12; P.tube(C.rope, [x, y, 0], [lerp(x0, x1, u), lerp(y0, y1, u) - Math.sin(u * PI) * 1.0, 0], 0.025, 0.025, 4); } if (i && i < 12) cloth(P, [x - 0.16, y, 0], [x + 0.16, y, 0], 0.9 + (i % 3) * 0.2, PAPER[i % 5], 0.3, { nx: 1, ny: 4, ph: i }); }
};
// 바람에 깎인 돌기둥: 가는 허리에 납작한 돌을 인 것, 층층이 쌓인 것, 둘이 기댄 것
BUILD.hoodoo = (K, v = 0) => {
  const P = new Part(K), pillar = (x, z, h, r, cap, sd, lean = 0) => {
    const n = 5, pts = [[x, -0.5, z, r * 1.5]]; for (let i = 1; i <= n; i++) { const t = i / n; pts.push([x + lean * t * h * 0.2 + Math.sin(i * 1.9 + sd) * 0.12, h * t, z + Math.cos(i * 2.3 + sd) * 0.1, r * (i === n ? cap * 0.72 : 1 - 0.42 * Math.sin(t * PI * 0.86) + 0.1 * Math.sin(i * 2.7 + sd))]); }
    pipe(K.B, pts, { nv: 34, nu: 15, start: false, cap: 0.32, rad: (t, a) => 1 + 0.1 * Math.sin(t * h * 9 + Math.sin(a * 2 + sd) * 0.9) + 0.08 * Math.sin(a * 3 + sd + t * 4), col: (t, a) => { const q = t * h * 1.25 + 0.16 * Math.sin(a * 2 + sd), f = q - Math.floor(q); return f < 0.28 ? ROCK[0] : f < 0.72 ? ROCK[1] : mix(ROCK[1], ROCK[2], 0.75); } });
    const e = pts[n], c = r * cap; P.rock(c, e[0] + 0.1, e[1] + c * 0.18, e[2], [1.25, 0.36, 1.1], 610 + sd, ROCK[0], ROCK[2]); snow(P, c * 0.98, e[0] + 0.08, e[1] + c * 0.46, e[2], [1.16, 0.26, 1.02]); for (let i = 0; i < 4; i++) { const a = i * 1.7 + sd, l = 0.25 + rnd(i, sd) * 0.4; P.cone('#cfeefc', 0.06, l, 5, e[0] + Math.cos(a) * c * 0.95, e[1] - 0.02 - l / 2, e[2] + Math.sin(a) * c * 0.85, [PI, 0, 0]); }
  };
  if (v === 0) pillar(0, 0, 3.9, 0.82, 1.9, 1); else if (v === 1) { pillar(-0.35, 0, 5.4, 0.95, 1.5, 4, 0.5); pillar(1.35, 0.5, 2.4, 0.6, 1.7, 7, -0.4); } else { pillar(0, 0, 2.7, 0.8, 2.1, 9); pillar(-1.3, 0.7, 1.5, 0.5, 1.8, 12); }
  for (let i = 0; i < 6; i++) { const a = i * 1.15 + v, r = 1.5 + rnd(i, v) * 0.7; P.rock(0.24 + rnd(i, 3) * 0.22, Math.sin(a) * r, 0.06, Math.cos(a) * r, [1.2, 0.7, 1], 640 + i + v * 9, ROCK[0], ROCK[2]); } snow(P, 0.8, 1.1, 0.02, -0.9, [1.5, 0.2, 1]);
};
// 오색 천을 건 줄: 바람이 어디로 부는지 멀리서도 보인다
BUILD.clothline = (K, v = 0) => {
  const P = new Part(K), hx = 4.6, y0 = 3.5, y1 = 3.9 + (v % 2) * 0.4; for (const [x, y] of [[-hx, y0], [hx, y1]]) { P.tube('#74503a', [x * 1.03, -0.4, 0], [x, y + 0.4, 0], 0.13, 0.09, 8); P.cyl(C.rope, 0.15, 0.15, 0.18, 8, x, y, 0); P.orb('#e0b048', 0.12, x, y + 0.48, 0, [1, 1.1, 1], 8, 6); for (let i = 0; i < 4; i++) P.rock(0.26 + rnd(i, v) * 0.12, x + Math.cos(i * 1.6) * 0.34, 0.08, Math.sin(i * 1.6) * 0.34, [1.1, 0.75, 1], 660 + i, ROCK[0], ROCK[2]); }
  const n = 14, at = (t) => [lerp(-hx, hx, t), lerp(y0, y1, t) - Math.sin(t * PI) * 0.8, 0]; for (let i = 0; i < n; i++) { P.tube(C.rope, at(i / n), at((i + 1) / n), 0.026, 0.026, 4); if (i) { const p = at(i / n); cloth(P, [p[0] - 0.19, p[1], 0], [p[0] + 0.19, p[1], 0], 0.95 + ((i * 2 + v) % 3) * 0.28, PAPER[(i + v) % 5], 0.42, { nx: 1, ny: 4, ph: i * 0.8 + v }); } }
};
// 산양 우리의 돌담: 납작한 돌을 켜켜이 얹었다
BUILD.drywall = (K, v = 0) => {
  const P = new Part(K); for (let j = 0; j < 4; j++) { const n = 7 - (j === 3 ? 1 + v % 2 : 0); for (let i = 0; i < n; i++) { const w = 6.3 / 7, x = -3.15 + w * (i + 0.5 + (j % 2) * 0.24 - 0.12), k = rnd(i + j * 9, v + 2); P.rock(w * 0.58, x, 0.16 + j * 0.31, (k - 0.5) * 0.12, [1.04, 0.42 + k * 0.1, 0.92 - j * 0.09], 680 + i + j * 8 + v * 31, ROCK[0], mix(ROCK[1], ROCK[2], k)); } }
  for (let i = 0; i < 6; i++) snow(P, 0.44, -2.7 + i * 1.02, -2.7 + i * 1.02 > (v % 2 ? 1.35 : 2.25) ? 0.97 : 1.28, 0, [1.25, 0.3, 0.82]); if (v === 1) { P.orb('#d8b468', 0.7, -1.6, 0.3, 1.1, [1.3, 0.7, 0.9], 10, 7, { color2: '#f0dc9c' }); P.orb('#e4c47c', 0.4, -0.6, 0.2, 1.25, [1.3, 0.6, 1], 9, 6); }
};
BUILD.archleg = (K) => { const P = new Part(K); for (let i = 0; i < 6; i++) { const a = i * 1.1, r = 2.0 + rnd(i) * 0.4; P.rock(0.42 + rnd(i, 2) * 0.3, Math.sin(a) * r, 0.14, Math.cos(a) * r, [1.1, 0.75, 1], 420 + i, ROCK[0], ROCK[2]); } };

// 얼어붙은 폭포: 떨어지던 물이 그대로 굳었다. 바위턱 셋을 타고 내려온다
BUILD.icefall = (K) => {
  const P = new Part(K), B = K.B;
  for (const [x, y, z, r, s, i] of [[-6.6, 2.6, -1.2, 3.1, [0.85, 1.35, 0.75], 1], [6.7, 2.2, -1.2, 3.0, [0.85, 1.25, 0.75], 2], [-3.4, 4.6, -2.1, 3.0, [1.1, 1.2, 0.6], 3], [3.2, 4.9, -2.1, 3.1, [1.1, 1.2, 0.6], 4], [0, 4.2, -2.4, 3.2, [1.2, 1.3, 0.5], 5], [-7.9, 0.5, 0.6, 1.4, [1, 0.8, 0.9], 6], [-5.2, 1.2, 0.2, 1.7, [0.7, 1.2, 0.7], 8], [5.3, 1.1, 0.2, 1.6, [0.7, 1.2, 0.7], 9], [-7.6, 2.8, -0.8, 1.8, [0.8, 1.2, 0.8], 10], [7.7, 2.6, -0.8, 1.8, [0.8, 1.1, 0.8], 11], [7.9, 0.5, 0.6, 1.3, [1, 0.8, 0.9], 7]]) P.rock(r, x, y, z, s, 440 + i, ROCK[0], ROCK[2], 1);
  // 물기둥: 위는 푸르고 가운데는 희며, 바닥에서 퍼진다
  const col = (t, a, n) => mix(mix('#7cc4ea', '#e8f8ff', sm(0.05, 0.5, t) * 0.9), '#5fa8d8', sm(0.7, 1, t) * 0.35 + (Math.sin(a * 3 + n) > 0.45 ? 0.35 : 0));
  for (let i = 0; i < 23; i++) { const x = -4.7 + (i / 22) * 9.4 + (rnd(i) - 0.5) * 0.3, e = Math.abs(x) / 4.9, top = 8.6 - e * 1.9 + rnd(i, 2) * 0.5, l1 = 5.2 + (rnd(i, 3) - 0.5) * 0.7, z = -0.5 + rnd(i, 4) * 0.5, r = 0.34 + rnd(i, 5) * 0.24;
    pipe(B, [[x, top, -1.7, r * 0.7], [x, top - 0.35, -0.9 + z * 0.4, r * 0.95], [x + (rnd(i, 6) - 0.5) * 0.3, l1 + 0.6, -0.5 + z * 0.4, r * 0.8], [x * 1.02, l1 - 0.2, z + 0.4, r * 1.1], [x * 1.05, 2.4, z + 0.6, r * 0.85], [x * 1.1, 0.7, z + 1.0, r * 1.15], [x * 1.16, 0.0, z + 1.5, r * 1.6]], { nv: 18, nu: 8, col: (t, a) => col(1 - t, a, i), rad: (t, a) => 1 + 0.18 * Math.sin(a * 3 + i + t * 5) }); }
  for (let i = 0; i < 26; i++) { const x = -5 + rnd(i, 7) * 10, lv = i % 2, y = lv ? 5.0 : 7.9 - Math.abs(x) * 0.32, h = 0.7 + rnd(i, 8) * 1.5; P.cone('#dff4ff', 0.13 + rnd(i, 9) * 0.08, h, 6, x, y - h / 2, lv ? 1.0 : 0.0, [PI, 0, 0], { color2: '#7cc4ea' }); }
  // 언 웅덩이와 눈
  P.orb('#a8dcf2', 1, 0, 0.03, 2.6, [7.2, 0.1, 3.2], 26, 5, { color2: '#e8f8ff' }); for (let i = 0; i < 12; i++) snow(P, 0.8 + rnd(i, 11) * 0.5, -7 + i * 1.28, 0.12, 2.2 + Math.sin(i * 1.9) * 0.7, [1.4, 0.35, 1]); for (const [x, y, z] of [[-6.4, 6.05, -1.2], [6.6, 5.2, -1.2], [-3.6, 7.6, -2.1], [3.4, 7.9, -2.1], [-0.6, 7.7, -2.4], [1.6, 8.0, -2.3], [-5.0, 6.7, -1.8], [5.0, 6.6, -1.8]]) snow(P, 1.75, x, y, z, [1.1, 0.5, 0.85]);
  for (const [x, z, a] of [[-2.4, 3.6, 0.4], [1.8, 3.0, 2]]) { P.det('#ffffff', 1.7, 0.02, 0.05, x, 0.14, z, [0, a, 0]).det('#ffffff', 0.9, 0.02, 0.04, x + 0.4, 0.14, z + 0.2, [0, a + 0.9, 0]); }
};

// 얼음에 갇힌 배: 두 돛대의 큰 배가 기운 채 얼어붙었다. 선실에는 아직 등이 켜져 있다
BUILD.iceship = (K) => {
  const P = new Part(K), B = K.B, tl = 0.16, pit = -0.07, h0 = '#7c5338', h1 = '#a87a50', dk = '#4e3426';
  const rt = ([x, y, z]) => { const a = x * Math.cos(tl) - y * Math.sin(tl), b = x * Math.sin(tl) + y * Math.cos(tl); return [a + 0.3, b * Math.cos(pit) - z * Math.sin(pit) + 0.35, z * Math.cos(pit) + b * Math.sin(pit)]; }, Pt = (x, y, z) => rt([x, y, z]);
  const L = 8.0, wd = (t) => 2.35 * Math.pow(cl(1 - Math.pow(Math.abs(t * 0.93), 2.9)), 0.55) * (t > 0 ? 1 - t * 0.12 : 1) + 0.55, lo = (t) => 0.15 + 1.5 * Math.pow(Math.abs(t), 3.4), hi = (t) => 2.75 + 0.95 * Math.pow(Math.abs(t), 2.2) + (t < 0 ? 0.35 * t * t : 0);
  // 옆구리: 널 여섯 줄
  for (const s of [1, -1]) for (let r = 0; r < 6; r++) sheet(B, (u, v) => { const t = u * 2 - 1, q = (r + v) / 6, w = wd(t) * Math.pow(Math.sin((0.22 + q * 0.78) * PI / 2), 0.7) + (1 - v) * 0.07; return Pt(s * w, lerp(lo(t), hi(t), q), t * L); }, 22, 1, (u, v) => (sm(0.55, 1, (r + v) / 6) * rnd(Math.floor(u * 22), r) > 0.62 ? '#cfe4f0' : shade(r === 5 ? '#b8503a' : mix(h0, h1, r / 6), (rnd(Math.floor(u * 11), r + 9) - 0.5) * 0.16)), W, s > 0);
  sheet(B, (u, v) => { const t = v * 2 - 1, w = wd(t) * 0.55; return Pt((u * 2 - 1) * w, lo(t) - 0.02, t * L); }, 4, 14, dk, W, false);
  // 네모난 이물과 고물 널
  for (const e of [1, -1]) for (let r = 0; r < 5; r++) sheet(B, (u, v) => { const q = (r + v) / 5, w = wd(e) * Math.pow(Math.sin((0.22 + q * 0.78) * PI / 2), 0.7); return Pt((u * 2 - 1) * w, lerp(lo(e), hi(e), q), e * (L + 0.02 + (1 - v) * 0.05)); }, 3, 1, shade(r === 4 ? '#b8503a' : mix(h0, h1, r / 5), (rnd(r, 44) - 0.5) * 0.14), W, e < 0);
  // 갑판과 뱃전
  sheet(B, (u, v) => { const t = v * 1.94 - 0.97; return Pt((u * 2 - 1) * wd(t) * 0.98, hi(t) - 0.5, t * L); }, 8, 26, (u, v) => (rnd(Math.floor(u * 8), Math.floor(v * 26)) > 0.7 ? '#eef6fc' : shade('#c49a6a', (rnd(Math.floor(v * 26), 3) - 0.5) * 0.14)), W, true);
  for (const s of [1, -1]) for (let i = 0; i < 20; i++) { const a = i / 10 - 1, b = (i + 1) / 10 - 1; B.tube(Pt(s * wd(a), hi(a), a * L), Pt(s * wd(b), hi(b), b * L), 0.13, 0.13, 6, '#6a4630'); if (i % 3 === 1) snow(P, 0.3, ...Pt(s * wd(a), hi(a) + 0.12, a * L), [0.8, 0.5, 1.8]); }
  // 뱃집: 창호에 불빛
  { const y = hi(-0.5) - 0.5, box = (c, w, h, d, x, yy, z) => B.box(w, h, d, c, { pos: Pt(x, y + yy, z), rot: [pit, 0, tl], order: 'YXZ' }); box('#8c5c3e', 3.0, 1.7, 3.2, 0, 0.85, -4.2); box('#5e3c2a', 3.2, 0.16, 3.4, 0, 1.74, -4.2); for (const x of [-0.8, 0.8]) { K.Wn.box(0.95, 0.95, 0.05, '#ffdf9a', { pos: Pt(x, y + 0.9, -2.57), rot: [pit, 0, tl], order: 'YXZ' }); box('#5e3c2a', 0.05, 0.95, 0.08, x, 0.9, -2.55); box('#5e3c2a', 0.95, 0.05, 0.08, x, 0.9, -2.55); } sheet(B, (u, v) => { const x = (u * 2 - 1) * 2.0; return Pt(x, y + 2.7 - Math.abs(x) * 0.44 + 0.05 * Math.cos(v * PI * 14), -6.1 + v * 3.9); }, 8, 28, (u, v) => (u < 0.62 || rnd(Math.floor(v * 14), 8) > 0.5 ? '#f2f8fd' : '#4e5a74'), W, true); sheet(B, (u, v) => { const x = (u * 2 - 1) * 1.95; return Pt(x, y + 2.58 - Math.abs(x) * 0.44, -6.05 + v * 3.8); }, 4, 2, '#5a4636', W, false); }
  // 부러진 앞돛대, 찢긴 돛을 단 뒷돛대
  B.tube(Pt(0, 2.0, 3.6), Pt(0.05, 5.6, 3.5), 0.21, 0.18, 9, '#8a6244'); B.tube(Pt(0.05, 5.6, 3.5), Pt(0.2, 5.95, 3.55), 0.17, 0.02, 6, '#d2a878'); B.tube(Pt(-0.1, 5.4, 3.4), Pt(-3.6, 2.0, 5.3), 0.16, 0.1, 8, '#8a6244');
  B.tube(Pt(0, 2.0, -0.6), Pt(0, 10.4, -1.0), 0.24, 0.12, 9, '#8a6244'); for (const [y, w] of [[9.4, 2.5], [7.7, 2.8], [6.0, 3.0], [4.4, 2.9]]) B.tube(Pt(-w * 0.62, y, -0.7), Pt(w * 0.9, y + 0.25, -0.7), 0.06, 0.05, 6, '#c9a878');
  { const Q = { K, p: (x, y, z) => Pt(x, y, z) }; const rag = [[9.4, -1.5, 2.2, 1.45], [7.7, -1.7, 1.6, 1.3], [6.0, -1.8, 2.7, 1.1], [4.4, -0.4, 2.6, 0.7]]; for (const [i, [y, x0, x1, h]] of rag.entries()) cloth(Q, [x0, y - 0.05, -0.62], [x1, y + 0.16, -0.62], h, i % 2 ? '#c8683e' : '#d88a54', 0.16, { nx: 8, ny: 3, cut: i === 1 ? 0.7 : 0.25, ph: i }); }
  // 밧줄에 맺힌 고드름, 뱃머리의 등
  for (const [a, b] of [[[0, 10, -1], [0, 3.6, 7.6]], [[0, 9.6, -1], [0, 3.8, -7.4]]]) { for (let i = 0; i < 12; i++) { const m = (t) => Pt(lerp(a[0], b[0], t), lerp(a[1], b[1], t) - Math.sin(t * PI) * 0.7, lerp(a[2], b[2], t)), p = m(i / 12), q = m((i + 1) / 12); B.tube(p, q, 0.035, 0.035, 5, '#c8b48a'); if (i % 2) P.cone('#cfeefc', 0.06, 0.5, 5, p[0], p[1] - 0.26, p[2], [PI, 0, 0]); } }
  { const p = Pt(0, 4.1, 7.7); P.tube('#5a4030', p, [p[0], p[1] + 0.9, p[2] + 0.5], 0.05, 0.05, 6); K.Lm.orb(0.27, '#ffb44a', { pos: [p[0], p[1] + 0.45, p[2] + 0.6], scale: [1, 1.15, 1], color2: '#ffe6a0' }, 10, 8); }
  // 배를 문 얼음: 삐죽한 얼음판이 둘러 솟았다
  for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU + rnd(i) * 0.12, x = Math.sin(a) * (3.1 + rnd(i, 2) * 0.7), z = Math.cos(a) * (8.4 + rnd(i, 3) * 0.7), h = 0.8 + rnd(i, 4) * 1.5; const g = new THREE.CylinderGeometry(0.16, 0.75, h, 5); B.add(g, '#6cb4de', { pos: [x, h * 0.36, z], rot: [Math.cos(a) * 0.4, a * 2, -Math.sin(a) * 0.45], color2: '#eefaff', flat: true }); }
  for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU + 0.1; snow(P, 0.85 + rnd(i, 6) * 0.4, Math.sin(a) * 3.3, 0.1, Math.cos(a) * 8.5, [1.3, 0.35, 1.2]); }
};

// 물범 바위: 볕 쬐는 물범 세 마리. 하나는 이쪽을 본다
export function seal(P, x, y, z, yaw, k = 1, o = {}) {
  const Q = new Part(P.K, ...P.p(x, y, z), P.yaw + yaw), B = P.K.B, c0 = o.c0 || '#8f98a8', c1 = o.c1 || '#dfe4ea', up = o.up ?? 0.5, pt = (a, b, c) => Q.p(a * k, b * k, c * k), spot = (t, a) => (hash3(Math.round(t * 17), Math.round(a * 3.2), 5, 13 + (o.seed || 0)) > 0.76 ? '#5c6474' : null);
  pipe(B, [[...pt(0, 0.16, -1.25), 0.06 * k], [...pt(0, 0.24, -0.9), 0.2 * k], [...pt(0, 0.38, -0.3), 0.4 * k], [...pt(0, 0.42, 0.25), 0.42 * k], [...pt(0, 0.44 + up * 0.35, 0.7), 0.31 * k], [...pt(0, 0.5 + up * 0.75, 0.92), 0.25 * k]], { nv: 26, nu: 16, sx: 1.06, ref: [0, 1, 0], end: false, col: (t, a) => (Math.sin(a) < -0.35 ? c1 : spot(t, a) || mix(c0, c1, 0.15 + 0.2 * Math.sin(a))) });
  const h = pt(0, 0.56 + up * 0.84, 1.0); Q.K.B.orb(0.29 * k, c0, { pos: h, rot: [0, Q.yaw, 0], order: 'YXZ', scale: [1, 0.95, 1.08], color2: c0 }, 14, 10);
  const f = (a, b, c) => pt(a, 0.56 + up * 0.84 + b, 1.0 + c); for (const s of [1, -1]) { B.orb(0.115 * k, c1, { pos: f(s * 0.08, -0.08, 0.24), scale: [1.05, 0.85, 0.9] }, 9, 7); B.orb(0.066 * k, '#1c1820', { pos: f(s * 0.135, 0.075, 0.235) }, 9, 7); B.orb(0.02 * k, '#ffffff', { pos: f(s * 0.15, 0.1, 0.292) }, 6, 4); for (const q of [0, 1, 2]) B.tube(f(s * 0.12, -0.07 - q * 0.025, 0.31), f(s * 0.32, -0.04 - q * 0.06, 0.3), 0.006 * k, 0.003 * k, 4, '#f8f8fa'); } B.orb(0.05 * k, '#2a2028', { pos: f(0, -0.012, 0.34), scale: [1.25, 0.8, 0.8] }, 8, 6);
  for (const s of [1, -1]) { blade(B, pt(s * 0.34, 0.3, 0.35), Q.p(s, -0.35, -0.5).map((v, i) => v - Q.p(0, 0, 0)[i]), 0.62 * k, 0.17 * k, c0, '#6c7486', { thin: 0.3 }); blade(B, pt(s * 0.05, 0.16, -1.2), Q.p(s * 0.5, 0.25, -1).map((v, i) => v - Q.p(0, 0, 0)[i]), 0.5 * k, 0.15 * k, c0, '#6c7486', { thin: 0.3 }); }
}
BUILD.sealrock = (K) => {
  const P = new Part(K); P.rock(2.1, 0, 0.35, 0, [1.15, 0.52, 1.0], 471, '#4e5a6e', '#8d9bb0', 1).rock(1.2, 1.7, 0.1, 1.0, [1.1, 0.5, 1], 472, '#4e5a6e', '#8494aa', 1).rock(1.1, -1.7, 0.1, -0.9, [1.1, 0.55, 1], 473, '#4e5a6e', '#8494aa', 1); snow(P, 0.9, -1.2, 1.0, -0.7, [1.2, 0.25, 1]); snow(P, 0.5, 1.4, 0.62, -0.6, [1.2, 0.25, 1]);
};
// 바위 위의 물범 한 마리(움직이게 따로 세운다: engine/sightfx.js)
const SEALS = [[-0.35, 1.28, 0.1, 0.5, 0.95, { up: 0.75 }], [1.35, 0.72, 0.75, 1.5, 0.8, { up: 0.1, c0: '#b9b0a2', c1: '#f0e8da', seed: 3 }], [0.7, 1.15, -0.95, -2.2, 0.62, { up: 0.55, c0: '#eef0f4', c1: '#ffffff', seed: 6 }]];
BUILD.sealpup = (K, v = 0) => seal(new Part(K), ...SEALS[v % 3]);

// ================================================================ 해거름
// 해가 걸린 뽕나무: 갈라진 두 큰 가지 사이에 저물던 해가 끼였다. 원점은 밑동, 해의 가운데는 SUN_AT
export const SUN_AT = [0.2, 12.6, 0.3], SUN_R = 3.1;
BUILD.suntree = (K) => {
  const P = new Part(K), B = K.B, b0 = '#5a3626', b1 = '#a86c40', st = '#3a2018', [sx, sy, sz] = SUN_AT;
  // 밑동은 여러 줄기가 꼬여 오른다
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU, w = (q, r) => [Math.sin(a + q) * r, Math.cos(a + q) * r]; const L = [[0, 3.7, -0.5], [0.12, 2.4, 0.9], [0.45, 1.65, 3.0], [0.85, 1.35, 5.4], [1.2, 1.3, 7.4]].map(([q, r, y], k) => { const [x, z] = w(q, r); return [x, y, z, [0.75, 0.82, 0.86, 0.76, 0.62][k]]; }); pipe(B, L, { nv: 22, nu: 9, rad: (t, q) => 1 + 0.12 * Math.sin(q * 3 + t * 9 + i), col: (t, q) => (Math.sin(q * 4 + t * 7 + i * 2) > 0.62 ? st : mix(b0, b1, t * 0.7 + 0.25 * Math.sin(q))) }); }
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.3, r = 4.6 + rnd(i) * 1.6; bough(B, [[Math.sin(a) * 2.2, 0.7, Math.cos(a) * 2.2, 0.55], [Math.sin(a + 0.15) * 3.6, 0.32, Math.cos(a + 0.15) * 3.6, 0.36], [Math.sin(a + 0.05) * r, -0.15, Math.cos(a + 0.05) * r, 0.12]], { c0: b0, c1: b0, seed: 500 + i }); }
  // 해를 받친 두 팔과 곁가지. 닿은 자리는 숯처럼 그을리고 끝은 불티가 남았다
  const arm = (pts, i) => pipe(B, pts, { nv: 26, nu: 10, rad: (t, q) => 1 + 0.1 * Math.sin(q * 3 + t * 12 + i), col: (t, q) => { const y = t; return y > 0.42 && Math.sin(q * 2 + t * 10) > 0.1 ? mix('#3a2018', '#d8642a', sm(0.42, 0.8, y) * 0.5) : mix(b0, b1, 0.5 + 0.4 * Math.sin(q)); } });
  arm([[0.9, 6.4, 0, 1.25], [2.6, 8.2, 0.3, 1.05], [4.1, 10.4, 0.6, 0.85], [4.6, 12.9, 0.7, 0.6], [3.8, 15.2, 0.5, 0.34], [2.7, 16.6, 0.2, 0.1]], 1); arm([[-0.9, 6.4, 0, 1.25], [-2.6, 8.4, -0.2, 1.05], [-3.8, 10.8, 0, 0.82], [-4.1, 13.4, 0.2, 0.58], [-3.2, 15.6, 0.3, 0.3], [-2.2, 16.8, 0.3, 0.09]], 2); arm([[0, 6.6, -0.8, 1.0], [0.1, 8.8, -2.6, 0.8], [0.2, 11.6, -3.7, 0.55], [0.1, 14.6, -3.4, 0.3], [0.1, 16.4, -2.6, 0.08]], 3);
  const tw = [[[3.3, 9.1, 0.4, 0.5], [5.6, 10.0, 1.8, 0.3], [7.6, 11.6, 2.4, 0.1]], [[4.3, 11.4, 0.6, 0.4], [6.2, 13.2, -0.8, 0.24], [7.3, 15.0, -1.6, 0.08]], [[-3.0, 9.1, -0.1, 0.48], [-5.6, 9.9, 1.4, 0.28], [-7.4, 11.3, 2.0, 0.1]], [[-4.0, 11.8, 0.1, 0.38], [-6.0, 13.6, -1.0, 0.22], [-7.0, 15.4, -1.7, 0.08]], [[4.4, 13.6, 0.7, 0.32], [5.6, 16.0, 1.6, 0.18], [5.8, 17.8, 1.8, 0.06]], [[-3.9, 14.0, 0.2, 0.3], [-4.8, 16.4, 1.5, 0.16], [-5.0, 18.0, 1.9, 0.06]], [[0.2, 11.0, -3.6, 0.36], [2.6, 12.9, -5.2, 0.2], [3.4, 14.8, -5.8, 0.07]], [[0.1, 12.0, -3.7, 0.32], [-2.4, 13.6, -5.2, 0.18], [-3.2, 15.6, -5.7, 0.06]]];
  tw.forEach((l, i) => bough(B, l, { c0: b1, c1: b1, streak: st, seed: 520 + i }));
  // 금빛으로 물든 잎
  crown(K, [[7.4, 12.0, 2.4, 2.0, 0.7], [7.2, 15.4, -1.6, 2.0, 0.72], [-7.2, 11.7, 2.0, 2.0, 0.7], [-6.9, 15.8, -1.7, 2.0, 0.72], [5.6, 18.2, 1.8, 1.9, 0.72], [-4.8, 18.4, 1.9, 1.9, 0.72], [3.3, 15.4, -5.6, 2.1, 0.74], [-3.1, 16.2, -5.6, 2.1, 0.74], [0.1, 17.6, -3.6, 1.9, 0.74], [6.0, 9.6, 2.2, 1.1, 0.7], [-6.0, 9.4, 1.8, 1.1, 0.7]],
    { c0: '#c8761e', c1: '#ffcf4a', hi: '#fff3a8', dark: '#8f4a1c', core: '#b0621e', seed: 531, size: 1.75 });
  // 해: 이글거리는 무늬를 두른 둥근 불덩이와 불꽃 갈기
  { const g = new THREE.SphereGeometry(SUN_R, 40, 28), p = g.attributes.position, c = new Float32Array(p.count * 3), k = new THREE.Color(), a = new THREE.Color('#f07a14'), b = new THREE.Color('#ffc23a'), d = new THREE.Color('#fff0a0'); for (let i = 0; i < p.count; i++) { const x = p.getX(i) / SUN_R, y = p.getY(i) / SUN_R, z = p.getZ(i) / SUN_R, n = Math.sin(x * 5 + Math.sin(y * 6 + z * 3) * 1.6) * Math.sin(y * 7 + Math.sin(z * 5) * 1.4) * 0.5 + 0.5; k.copy(a).lerp(b, sm(0.1, 0.55, n)).lerp(d, sm(0.6, 0.95, n) * 0.8); c.set([k.r, k.g, k.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); K.Lm.add(g, null, { pos: [sx, sy, sz] });
    for (let i = 0; i < 26; i++) { const e = (i / 26) * TAU, h = 0.7 + (i % 3) * 0.35, q = [Math.sin(e), Math.cos(e), 0.06 * Math.sin(i * 2.3)]; blade(K.Lm, [sx + q[0] * SUN_R * 0.95, sy + q[1] * SUN_R * 0.95, sz + q[2]], [q[0] + Math.cos(e) * 0.45, q[1] - Math.sin(e) * 0.45, q[2]], h, 0.42, '#ff9a24', '#ffd65a', { thin: 0.5 }); } }
  // 졸린 해의 얼굴: 감긴 눈과 볼
  for (const s of [1, -1]) { let p = null; for (let i = 0; i <= 8; i++) { const u = (i / 8 - 0.5) * 0.9, x = s * 1.05 + u, y = 0.28 - 0.22 * Math.cos((u / 0.9) * PI), z = Math.sqrt(SUN_R * SUN_R - x * x - y * y) + 0.05, q = [sx + x, sy + y, sz + z]; if (p) K.D.tube(p, q, 0.075, 0.075, 5, '#9a3a10'); p = q; } K.D.orb(0.34, '#ff8a4a', { pos: [sx + s * 1.62, sy - 0.42, sz + Math.sqrt(SUN_R * SUN_R - 1.62 * 1.62 - 0.18) + 0.0], scale: [1.2, 0.7, 0.25], rot: [0, s * 0.55, 0] }, 9, 6); }
  { let p = null; for (let i = 0; i <= 8; i++) { const u = (i / 8 - 0.5) * 0.7, y = -0.55 - 0.12 * Math.cos((u / 0.7) * PI), z = Math.sqrt(SUN_R * SUN_R - u * u - y * y) + 0.05, q = [sx + u, sy + y, sz + z]; if (p) K.D.tube(p, q, 0.06, 0.06, 5, '#9a3a10'); p = q; } }
  // 사람들이 매어 둔 새끼줄과 등
  for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; P.K.D.tube([Math.sin(a) * 1.95, 2.5, Math.cos(a) * 1.95], [Math.sin(a + 1.57) * 1.95, 2.5, Math.cos(a + 1.57) * 1.95], 0.1, 0.1, 6, C.rope); }
  for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.2, x = Math.sin(a) * 2.35, z = Math.cos(a) * 2.35; cloth(P, [x - Math.cos(a) * 0.12, 2.5, z + Math.sin(a) * 0.12], [x + Math.cos(a) * 0.12, 2.5, z - Math.sin(a) * 0.12], 0.8 + (i % 3) * 0.2, PAPER[i % 5], 0.12, { nx: 1, ny: 4, ph: i }); }
};

// 금닭의 홰: 두 기둥에 굵은 가지를 걸고 짚으로 튼 둥지. 금빛 알이 셋
BUILD.henroost = (K) => {
  const P = new Part(K), B = K.B, w = '#7a4a2e', wl = '#c48a50';
  for (const s of [1, -1]) { bough(B, [[s * 1.75, -0.2, -0.2, 0.24], [s * 1.7, 1.4, -0.2, 0.19], [s * 1.6, 2.9, -0.2, 0.15]], { c0: w, c1: wl, seed: 540 + s }); bough(B, [[s * 1.62, 2.5, -0.2, 0.1], [s * 1.9, 3.1, -0.05, 0.08], [s * 2.0, 3.5, 0, 0.05]], { c0: wl, c1: wl, seed: 543 + s }); P.rock(0.5, s * 1.8, 0.1, 0.1, [1.1, 0.7, 1], 545 + s, '#a08470', '#d8bfa0'); }
  bough(B, [[-2.3, 2.74, -0.2, 0.15], [0, 2.9, -0.2, 0.17], [2.35, 2.72, -0.2, 0.13]], { c0: w, c1: wl, streak: '#4a2c1c', seed: 547, capStart: 'round' }); for (const x of [-1.68, 1.62]) P.cyl(C.rope, 0.23, 0.23, 0.26, 9, x, 2.78, -0.2);
  // 둥지
  for (let r = 0; r < 4; r++) { const n = 30, R = 1.2 + r * 0.14, y = 0.16 + r * 0.17; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + r * 0.37, j = 0.1 * (rnd(i, r) - 0.5), b = a + 0.34; P.tube(['#d8a850', '#f2d486', '#b88a3e', '#ecc468'][(i + r) % 4], [Math.sin(a) * (R + j), y + j, 0.7 + Math.cos(a) * (R + j)], [Math.sin(b) * (R - j), y - j * 0.8 + 0.03, 0.7 + Math.cos(b) * (R - j)], 0.05, 0.035, 4); } } P.cyl('#c89a4a', 1.2, 1.1, 0.12, 18, 0, 0.2, 0.7);
  for (const [x, z, a] of [[-0.35, 0.5, 0.2], [0.38, 0.62, -0.25], [0.02, 1.05, 0.1]]) { P.orb('#f8c83a', 0.3, x, 0.52, z, [0.86, 1.15, 0.86], 12, 9); P.orb('#fff3b8', 0.08, x - 0.08, 0.72, z + 0.17, [1, 1.4, 0.6], 6, 4); void a; }
  // 떨어진 깃과 모이 그릇, 방울 줄
  for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 1.6 + (i % 3) * 0.35; blade(B, [Math.sin(a) * r, 0.06 + (i % 2) * 0.1, 0.4 + Math.cos(a) * r], [Math.cos(a), 0.12, -Math.sin(a)], 0.55, 0.1, i % 2 ? '#ffb02a' : '#f2643a', '#ffe27a'); }
  P.cyl('#94503a', 0.3, 0.2, 0.2, 11, -1.55, 0.12, 1.75); for (let i = 0; i < 6; i++) { P.orb('#e8a23a', 0.05, -1.55 + Math.cos(i) * 0.14, 0.24, 1.75 + Math.sin(i) * 0.14, null, 5, 4); P.orb(C.gold, 0.1, -1.2 + i * 0.48, 2.5 - Math.sin((i / 5) * PI) * 0.12, -0.02, [1, 1.1, 1], 8, 6); P.det(C.rope, 0.015, 0.24, 0.015, -1.2 + i * 0.48, 2.7 - Math.sin((i / 5) * PI) * 0.12, -0.04); }
};

// 달집: 생솔가지와 짚, 대나무로 쌓은 큰 불더미. 문은 달 뜨는 쪽으로 낸다
BUILD.moonpyre = (K) => {
  const P = new Part(K), B = K.B, H = 5.6;
  sheet(B, (u, v) => { const a = u * TAU, r = lerp(2.35, 0.2, Math.pow(v, 0.92)) * (1 + 0.05 * Math.sin(a * 9 + v * 8)); return [Math.sin(a) * r, v * (H - 0.3), Math.cos(a) * r]; }, 30, 10, (u, v) => { const n = rnd(Math.floor(u * 30), Math.floor(v * 10)); return n > 0.6 ? '#c89a52' : n > 0.3 ? '#e4c078' : '#9a7238'; }, W);
  for (let i = 0; i < 64; i++) { const a = i * 2.4, v = (i / 64) * 0.86 + 0.02, r = lerp(2.4, 0.3, Math.pow(v, 0.92)), x = Math.sin(a), z = Math.cos(a); if (z > 0.72 && v < 0.36 && Math.abs(x) < 0.55) continue; const y = v * H; for (const k of [-0.35, 0, 0.35]) blade(B, [x * r, y, z * r], [x * 0.75 + Math.cos(a) * k, -0.55 + rnd(i) * 0.3, z * 0.75 - Math.sin(a) * k], 0.95 + rnd(i, 2) * 0.3, 0.17, '#2f6a3e', i % 3 ? '#5fa050' : '#82b858', { bow: 0.15 }); }
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.35, r = 2.5; P.tube('#a3bf62', [Math.sin(a) * r, 0, Math.cos(a) * r], [-Math.sin(a) * 0.35, H + 0.7 + (i % 3) * 0.35, -Math.cos(a) * 0.35], 0.075, 0.05, 7); for (const q of [0.3, 0.6]) { const p = [lerp(Math.sin(a) * r, -Math.sin(a) * 0.35, q), q * (H + 0.9), lerp(Math.cos(a) * r, -Math.cos(a) * 0.35, q)]; P.orb('#7f9a44', 0.1, ...p, [1, 0.5, 1], 7, 4); } }
  // 새끼줄 세 바퀴에 꽂은 소원 쪽지
  for (const [y, k] of [[1.15, 0], [2.45, 1], [3.7, 2]]) { const r = lerp(2.42, 0.25, Math.pow(y / H, 0.92)) + 0.2; let p = null; for (let i = 0; i <= 26; i++) { const a = (i / 26) * TAU, q = [Math.sin(a) * r, y + Math.sin(a * 5) * 0.05, Math.cos(a) * r]; if (p) P.tube(C.rope, p, q, 0.055, 0.055, 5); p = q; if (i < 26 && i % (k === 2 ? 4 : 2) === 0) cloth(P, [q[0] * 1.03 - Math.cos(a) * 0.11, q[1], q[2] * 1.03 + Math.sin(a) * 0.11], [q[0] * 1.03 + Math.cos(a) * 0.11, q[1], q[2] * 1.03 - Math.sin(a) * 0.11], 0.52, PAPER[(i / 2 + k) % 6], 0.1, { nx: 1, ny: 3, ph: i }); } }
  // 달문
  P.box('#4a2e20', 1.3, 1.9, 0.5, 0, 0.92, 2.0); for (const s of [1, -1]) P.tube(C.woodL, [s * 0.72, 0, 2.35], [s * 0.6, 1.95, 2.2], 0.08, 0.08, 7); P.tube(C.woodL, [-0.8, 1.98, 2.22], [0.8, 1.98, 2.22], 0.08, 0.08, 7); P.K.B.orb(0.42, '#fff4c4', { pos: [0, 2.6, 2.0], scale: [1, 1, 0.2] }, 16, 10);
  for (let i = 0; i < 7; i++) P.log(i % 2 ? '#8a5e3c' : '#a87848', 0.13, 1.5, -2.6 + rnd(i) * 0.3, 0.14 + Math.floor(i / 3) * 0.24, 1.6 - (i % 3) * 0.28, 0.3);
};

// 선돌: 0 갓 쓴 할아버지 돌, 1 금줄 두른 뾰족돌, 2 구멍 뚫린 돌
BUILD.menhir = (K, v = 0) => {
  const P = new Part(K), B = K.B, c0 = '#7c7a80', c1 = '#d8d0c4', H = [3.9, 4.7, 4.2][v], wob = (t, a) => 1 + 0.08 * Math.sin(a * 2 + t * 7 + v * 2) + 0.06 * (rnd(Math.round(t * 20), Math.round((a / TAU) * 14) % 14 + v * 50) - 0.5), col = (t, a) => { const n = Math.sin(t * 13 + a * 1.4) * Math.sin(a * 3 - t * 9); return t < 0.16 || n > 0.7 ? mix('#7f8a5a', c0, sm(0.02, 0.24, t)) : mix(c0, c1, sm(0.1, 0.9, t) * 0.6 + 0.3 * Math.sin(a)); };
  if (v === 2) { pipe(B, [[-0.78, -0.4, 0, 0.62], [-0.92, 1.5, 0, 0.5], [-0.7, 3.0, 0, 0.52], [0, 3.7, 0, 0.55], [0.72, 2.95, 0, 0.5], [0.9, 1.5, 0, 0.48], [0.76, -0.4, 0, 0.62]], { nv: 40, nu: 12, sz: 0.85, start: false, end: false, rad: wob, col: (t, a) => col(1 - Math.abs(t * 2 - 1), a) }); }
  else pipe(B, [[0, -0.5, 0, 0.92], [0.04, H * 0.3, 0, 0.8], [0.1, H * 0.7, 0.02, v ? 0.62 : 0.68], [0.06, H - 0.35, 0, v ? 0.3 : 0.56]], { nv: 22, nu: 14, sz: 0.72, start: false, cap: v ? 1.5 : 0.5, rad: wob, col });
  if (v === 0) { const z = 0.5; for (const s of [1, -1]) { P.orb('#6e5c50', 0.18, 0.08 + s * 0.24, H * 0.72, z - 0.06, [1.1, 0.85, 0.7], 9, 6); P.orb(c1, 0.11, 0.08 + s * 0.24, H * 0.715, z + 0.05, [1, 0.8, 0.6], 8, 5); P.det('#7a6658', 0.44, 0.09, 0.12, 0.08 + s * 0.24, H * 0.79, z + 0.0, [0, 0, -s * 0.16]); } P.orb(c1, 0.16, 0.08, H * 0.64, z + 0.06, [0.85, 1.35, 0.9], 9, 6); P.det('#6e5c50', 0.36, 0.06, 0.1, 0.08, H * 0.545, z + 0.04); P.cyl(c0, 0.95, 1.05, 0.2, 16, 0.08, H - 0.1, 0, [0.04, 0, 0.05], { color2: c1 }); P.cyl(c0, 0.5, 0.58, 0.55, 14, 0.09, H + 0.2, 0, null, { color2: c1 }); }
  if (v === 1) { for (let k = 0; k < 2; k++) P.cyl(C.rope, 0.8 - k * 0.01, 0.82, 0.12, 14, 0.06, 2.0 + k * 0.13, 0, [0.05, 0, 0.06], { scale: [1, 1, 0.76] }); for (let i = 0; i < 7; i++) { const a = i * 0.9, r = 0.86; P.det(i % 2 ? '#fbf6ea' : '#e8503a', 0.13, 0.5, 0.02, 0.06 + Math.sin(a) * r, 1.78, Math.cos(a) * r * 0.76, [0, a, 0]); } }
  for (let i = 0; i < 5; i++) { const a = i * 1.3 + v; P.rock(0.26 + rnd(i, v) * 0.16, Math.sin(a) * 1.05, 0.08, Math.cos(a) * 0.95, [1.1, 0.7, 1], 560 + i + v * 7, c0, c1); }
};

// 큰 해바라기: 사람 키의 두 배. 0 활짝, 1 씨가 여문 꽃, 2 쌍둥이 꽃
function bigBloom(P, x, y, z, r, tilt, yaw, seed, ripe) {
  const Q = new Part(P.K, ...P.p(x, y, z), P.yaw + yaw), c = Math.cos(tilt), s = Math.sin(tilt), at = (a, b, d) => Q.p(a, b * c - d * s, b * s + d * c), B = P.K.B;      // tilt 만큼 고개를 숙인다
  for (const [n, len, w, d, c0, c1, off] of [[18, 0.62, 0.17, 0.0, '#e08a12', '#ffc22a', 0], [18, 0.52, 0.15, 0.05, '#f2a81c', '#ffe05a', 0.17]]) for (let i = 0; i < n; i++) { const a = (i / n) * TAU + off + (rnd(i, seed) - 0.5) * 0.12, u = Math.sin(a), v = Math.cos(a), L = r * len * (0.9 + rnd(i, seed + 2) * 0.25), W0 = r * w; const g = [[0.5, 0, d], [0.62, 1, d + 0.05 * r], [0.85, 0.85, d + 0.12 * r], [1, 0, d + 0.02 * r]]; const o = at(0, 0, 0); void o; const pos = [], col = [], idx = []; g.forEach(([t, k, dz], j) => { const R = r * 0.42 + L * ((t - 0.5) / 0.5), hw = W0 * k; for (const q of [-1, 0, 1]) { const p = at(u * R - v * hw * q, v * R + u * hw * q, dz + (q ? 0 : 0.03 * r)); pos.push(...p); const cc = new THREE.Color(mix(c0, c1, j / 3)); col.push(cc.r, cc.g, cc.b); } if (j) for (const q of [0, 1]) { const b = (j - 1) * 3 + q; idx.push(b, b + 1, b + 4, b, b + 4, b + 3); } }); for (const fl of [0, 1]) { const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); m.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); m.setIndex(fl ? idx.flatMap((_, k) => (k % 3 ? [] : [idx[k], idx[k + 2], idx[k + 1]])) : idx); m.computeVertexNormals(); B.add(m, null, {}); } }
  sheet(B, (u, v) => { const a = u * TAU, R = r * 0.5 * Math.sin(v * PI / 2 + 0.0001); return at(Math.sin(a) * R, Math.cos(a) * R, 0.06 * r + 0.16 * r * Math.cos(v * PI / 2)); }, 26, 8, (u, v) => { const n = (Math.floor(u * 26) + Math.floor(v * 8)) % 2; return v < 0.45 ? (ripe ? (n ? '#8a5a30' : '#5e3a20') : n ? '#7a8a2e' : '#5e6e22') : n ? '#5a2e14' : '#3c1e10'; }, W, false);
  sheet(B, (u, v) => { const a = u * TAU, R = r * 0.58 * v; return at(Math.sin(a) * R, Math.cos(a) * R, -0.2 * r * (1 - v * v)); }, 14, 3, '#5a8a34', W, true); for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU, b0 = at(Math.sin(a) * r * 0.42, Math.cos(a) * r * 0.42, -0.06 * r), b1 = at(Math.sin(a) * r * 1.1, Math.cos(a) * r * 1.1, -0.1 * r); blade(B, b0, b1.map((q, k) => q - b0[k]), r * 0.42, r * 0.12, '#5a8a34', '#8ab84a'); }
}
BUILD.sunbloom = (K, v = 0) => {
  const P = new Part(K), B = K.B, g0 = '#4f7a30', g1 = '#8ab04a', H = [3.9, 3.5, 4.2][v];
  bough(B, [[0, -0.1, 0, 0.15], [0.05, H * 0.35, -0.04, 0.13], [-0.03, H * 0.75, -0.05, 0.11], [0, H, 0.05, 0.09]], { seg: 9, c0: g0, c1: g1, streak: '#3e6224', seed: 580 + v });
  bigBloom(P, 0, H + 0.1, 0.2, [1.12, 1.2, 1.0][v], 0.22 + (v === 1 ? 0.35 : 0), 0, v, v === 1); if (v === 2) { bough(B, [[0, H * 0.55, 0, 0.09], [0.5, H * 0.66, 0.12, 0.07], [0.78, H * 0.72, 0.2, 0.05]], { c0: g0, c1: g1 }); bigBloom(P, 0.86, H * 0.74, 0.3, 0.62, 0.2, 0.2, 7, false); }
  for (const [y, a, L] of [[0.7, 0.6, 1.25], [1.15, 3.5, 1.35], [1.7, 1.9, 1.15], [2.2, 5.0, 1.05], [2.7, 0.2, 0.8]]) { if (y > H - 0.7) continue; const dx = Math.sin(a), dz = Math.cos(a), hw = (t) => L * 0.32 * Math.pow(Math.sin(Math.pow(t, 0.72) * PI), 0.8) + 0.02; for (const f of [false, true]) sheet(B, (u, q) => { const w = (u * 2 - 1) * hw(q), l = L * q, h = y + 0.34 * L * Math.sin(q * 2.4) + Math.abs(u * 2 - 1) * 0.05 * L - (f ? 0.012 : 0); return [dx * l + dz * w, h, dz * l - dx * w]; }, 4, 7, (u, q) => (Math.abs(u - 0.5) < 0.1 ? g1 : mix('#3f7a30', '#7ab24a', q * 0.7 + (f ? -0.2 : 0.1))), W, f); }
};

// ================================================================ 미리내
// 별고래의 뼈: 뼛속에 별이 박혀 푸르게 비친다
const BONE = '#ece6f4', BONEL = '#ffffff', BONED = '#a9a0c8', bony = (t, a) => mix(BONED, BONE, 0.45 + 0.45 * Math.sin(a * 2 + t * 5) + (rnd(Math.round(t * 24), Math.round(a * 2)) - 0.5) * 0.25);
const studs = (K, at, n, r = 0.09, seed = 0) => { for (let i = 0; i < n; i++) { const [x, y, z] = at(i, n); K.Lm.add(starShape(r * (0.8 + rnd(i, seed) * 0.8), 0.4, 0.46, 5, i % 3 ? 'blue' : 'gold'), null, { pos: [x, y, z], rot: [rnd(i, 2) * 2, rnd(i, 3) * 6, 0] }); } };
BUILD.whalerib = (K) => {
  const S = pipe(K.B, [[-0.15, -0.6, 0, 0.42], [-0.6, 1.6, 0, 0.4], [-0.5, 3.8, 0, 0.37], [0.6, 5.7, 0, 0.33], [2.5, 6.9, 0, 0.29], [4.3, 7.15, 0, 0.24]], { nv: 40, nu: 11, start: false, rad: (t, a) => 1 + 0.06 * Math.sin(t * 22) + 0.12 * Math.max(0, Math.cos(a)) , col: bony });
  studs(K, (i, n) => S.at(2.6 + rnd(i) * 1.2, (Math.round((i / n) * 36) + 2) / 40, 0.04), 9, 0.085, 1); const P = new Part(K); for (let i = 0; i < 4; i++) P.rock(0.36 + rnd(i) * 0.2, Math.sin(i * 1.7) * 0.75, 0.05, Math.cos(i * 1.7) * 0.7, [1.1, 0.6, 1], 600 + i, '#7f84ae', '#c8cce8');
};
function vertebra(K, y, k = 1) {
  const B = K.B, at = (x, a, z) => [x * k, y + a * k, z * k]; pipe(B, [[...at(0, 0, -1.15), 0.95 * k], [...at(0, 0.03, -0.4), 0.72 * k], [...at(0, 0.03, 0.4), 0.72 * k], [...at(0, 0, 1.15), 0.95 * k]], { nv: 12, nu: 14, ref: [0, 1, 0], cap: 0.12, col: bony });
  pipe(B, [[...at(0, 0.5, 0.2), 0.42 * k], [...at(0, 1.5, -0.1), 0.26 * k], [...at(0, 2.2, -0.6), 0.16 * k]], { nv: 10, nu: 9, sz: 1.5, col: bony }); for (const s of [1, -1]) pipe(B, [[...at(s * 0.5, 0.05, 0), 0.36 * k], [...at(s * 1.35, 0.1, -0.1), 0.22 * k], [...at(s * 2.0, -0.12, -0.3), 0.15 * k]], { nv: 10, nu: 9, col: bony, ref: [0, 0, 1] });
  studs(K, (i, n) => at(Math.sin(i * 2.4) * 0.8, 0.45 + (i % 3) * 0.24, -0.9 + (i / n) * 1.9), 6, 0.09 * k, 5); gem(K.Lm, 0.24 * k, 'blue', { pos: at(0, 0.9, 1.0), rot: [0.4, 0.3, 0] }, 2);
}
BUILD.whalespine = (K) => { vertebra(K, 0.72, 1); const P = new Part(K); for (let i = 0; i < 5; i++) P.rock(0.4 + rnd(i) * 0.25, Math.sin(i * 1.3 + 0.4) * 1.5, 0.02, Math.cos(i * 1.3 + 0.4) * 1.4, [1.2, 0.5, 1], 610 + i, '#7f84ae', '#c8cce8'); };
BUILD.whalevert = (K) => vertebra(K, 7.35, 1.05);      // 갈비가 받친 머리 위의 등뼈
// 머리뼈: 길고 넓적한 주둥이, 굽은 아래턱. 눈구멍 속에는 아직 별이 산다. 앞은 +z
BUILD.whaleskull = (K) => {
  const P = new Part(K), B = K.B;
  pipe(B, [[0, 2.3, -4.3, 0.9], [0, 2.6, -3.5, 2.1], [0, 2.8, -2.2, 2.45], [0, 2.55, -0.6, 1.95], [0, 2.1, 1.6, 1.35], [0, 1.5, 4.0, 0.95], [0, 0.95, 5.9, 0.5]], { nv: 40, nu: 24, ref: [0, 1, 0], sx: 1.18, sz: 0.62, rad: (t, a) => { const e = Math.exp(-Math.pow((t - 0.4) / 0.055, 2)) * Math.pow(Math.max(0, Math.abs(Math.cos(a))), 6); return 1 - 0.42 * e + 0.05 * Math.sin(a * 3 + t * 10); }, col: (t, a) => (t > 0.5 && Math.abs(Math.sin(a * 6)) < 0.18 ? BONED : bony(t, a)) });
  // 눈두덩과 눈구멍, 그 안의 별
  for (const s of [1, -1]) { P.orb('#2a2454', 0.62, s * 2.2, 2.55, -1.55, [0.6, 0.9, 1], 14, 10); const g = new THREE.TorusGeometry(0.7, 0.17, 9, 22); B.add(g, BONED, { pos: [s * 2.34, 2.55, -1.55], rot: [0, PI / 2 + s * 0.12, 0], color2: BONE }); K.Lm.add(starShape(0.4, 0.5, 0.5, 5, 'gold'), null, { pos: [s * 2.55, 2.55, -1.55], rot: [0, s * PI / 2, 0.3], order: 'YXZ' });
    // 아래턱: 활처럼 휘어 땅에 닿는다
    pipe(B, [[s * 2.0, 1.9, -2.9, 0.42], [s * 2.9, 1.0, -1.4, 0.44], [s * 3.1, 0.45, 1.0, 0.38], [s * 2.3, 0.35, 3.6, 0.32], [s * 0.9, 0.4, 5.6, 0.24]], { nv: 30, nu: 10, col: bony, ref: [0, 1, 0] });
    for (let i = 0; i < 12; i++) { const t = i / 11, z = 0.4 + t * 4.6, x = s * lerp(1.5, 0.55, t), y = lerp(2.05, 1.1, t); P.K.D.box(0.05, 0.95 - t * 0.45, 0.26, i % 2 ? '#8a80c0' : '#b0a8dc', { pos: [x, y - 0.55 + t * 0.2, z], rot: [0, 0, s * 0.12] }); } }
  studs(K, (i, n) => [Math.sin(i * 2.4) * 1.1 * (1 - i / n * 0.6), lerp(4.25, 1.65, i / n) - Math.abs(Math.sin(i * 2.4)) * 0.4, lerp(-2.6, 4.6, i / n)], 15, 0.12, 3); constel(P, [[-0.9, 4.0, -2.4], [0.2, 4.15, -1.6], [0.7, 3.55, -0.3], [-0.3, 3.2, 0.9], [0.2, 2.75, 2.3], [-0.2, 2.2, 3.7]], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]], 0.13, 'gold');
  for (let i = 0; i < 10; i++) { const a = i * 0.63, r = 3.6; P.rock(0.5 + rnd(i) * 0.35, Math.sin(a) * r, 0.02, Math.cos(a) * r * 1.4, [1.2, 0.5, 1], 620 + i, '#7f84ae', '#c8cce8'); } for (let i = 0; i < 8; i++) gem(K.Lm, 0.16 + rnd(i) * 0.14, i % 2 ? 'blue' : 'lilac', { pos: [Math.sin(i * 1.9) * 3.2, 0.2, Math.cos(i * 1.9) * 4.4], rot: [0.4, i, 0.2] }, i);
};

// 별종 틀: 크기가 다른 종 다섯을 나란히 걸었다. 앞은 +z
export const BELL_X = [-4.0, -2.15, -0.1, 2.0, 3.85], BELL_R = [0.98, 0.86, 0.74, 0.64, 0.54];
BUILD.starbells = (K) => {
  const P = new Part(K), B = K.B, na = '#3a3f78', nl = '#6670c0', br = ['#c9973a', '#f0cc70'];
  podium(P, 11.6, 0.24, 2.2, 0, 0, '#5c6080', '#8b90ae');
  for (const s of [1, -1]) { P.cyl(na, 0.24, 0.28, 4.7, 10, s * 5.2, 2.5, 0, null, { color2: nl }); for (const z of [1, -1]) P.tube(nl, [s * 5.2, 1.6, 0], [s * 5.2, 0.24, z * 0.95], 0.12, 0.14, 7); P.cyl('#a9aec8', 0.42, 0.5, 0.26, 10, s * 5.2, 0.36, 0); star(K.Lm, 0.28, 'gold', s * 5.2, 5.55, 0, null, { d: 0.45 }); P.cyl('#c9cfe6', 0.05, 0.06, 0.5, 6, s * 5.2, 5.1, 0); }
  P.box(na, 11.6, 0.4, 0.42, 0, 4.55, 0); P.det('#8fa0f0', 11.4, 0.08, 0.44, 0, 4.42, 0); P.box(nl, 11.2, 0.22, 0.3, 0, 3.95, 0); for (let i = 0; i < 11; i++) P.det(i % 2 ? C.gold : '#e87ab0', 0.24, 0.24, 0.05, -5 + i, 4.57, 0.22, [0, 0, PI / 4]);
  addRoof(K, { tex: 'tile', a: 6.4, b: 1.35, y0: 4.78, rise: 0.75, prof: 1.3, lift: 0.4, sx: 10, sz: 4, color: na, color2: nl, edge: '#8f9ada', under: '#6a5a8a', ridge: '#c9cfe6' });
  BELL_X.forEach((x, i) => { const r = BELL_R[i], h = r * 2.35, y = 3.72 - h; P.K.B.add(new THREE.TorusGeometry(0.16, 0.05, 7, 14), '#8f6420', { pos: [x, 3.78, 0] });
    sheet(B, (u, v) => { const a = u * TAU, q = 1 - v, R = r * (v < 0.1 ? lerp(1.03, 0.98, v / 0.1) : lerp(0.98, 0.72, Math.pow((v - 0.1) / 0.9, 1.5))); void q; return [x + Math.sin(a) * R, y + v * h * 0.9, Math.cos(a) * R]; }, 24, 12, (u, v) => (v < 0.13 || (v > 0.78 && v < 0.88) ? br[1] : Math.floor(u * 24) % 6 === 0 && v > 0.13 && v < 0.78 ? '#8f6420' : mix(br[0], br[1], 0.25 + 0.5 * Math.pow(Math.sin(u * PI * 2 + 0.8) * 0.5 + 0.5, 2))), W); P.orb(br[1], r * 0.72, x, y + h * 0.9, 0, [1, 0.34, 1], 18, 8); P.cyl('#4a3418', r * 0.86, r * 0.86, 0.05, 18, x, y + 0.12, 0);
    for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU + PI / 6; K.Lm.add(starShape(r * 0.2, 0.3, 0.46, 5, 'gold'), null, { pos: [x + Math.sin(a) * r * 0.96, y + h * 0.34, Math.cos(a) * r * 0.96], rot: [0, a, 0], order: 'YXZ' }); } P.det(C.rope, 0.05, 0.55, 0.05, x, y - 0.16, 0); P.orb('#e8503a', 0.1, x, y - 0.48, 0, [1, 1.5, 1], 8, 6); });
  // 종 치는 나무망치
  P.tube(C.woodL, [5.62, 0.3, 0.7], [5.44, 2.6, 0.36], 0.05, 0.05, 6).cyl('#a86a3a', 0.17, 0.17, 0.62, 10, 5.44, 2.6, 0.36, [PI / 2, 0, 0]);
};

// 풍경 기둥: 가지마다 물고기·별·종 모양 풍경이 흔들린다
BUILD.bellpost = (K, v = 0) => {
  const P = new Part(K), H = 3.3 + v * 0.35, na = '#4a4f8a'; bough(K.B, [[0, -0.2, 0, 0.17], [0.04, H * 0.5, 0, 0.13], [-0.03, H, 0, 0.09]], { c0: '#383a6a', c1: '#8a90d0', seed: 640 + v }); star(K.Lm, 0.24, v % 2 ? 'blue' : 'gold', 0, H + 0.28, 0, [0, 0.4, 0], { d: 0.45 });
  for (let i = 0; i < 4; i++) { const a = i * 1.57 + v * 0.5, y = H - 0.5 - (i % 2) * 0.65, L = 0.95 - (i % 2) * 0.12, x = Math.sin(a) * L, z = Math.cos(a) * L; P.tube(na, [0, y, 0], [x, y + 0.24, z], 0.045, 0.03, 6); P.det('#e6e0c8', 0.014, 0.36, 0.014, x, y + 0.06, z); P.cyl('#d8a842', 0.1, 0.19, 0.27, 11, x, y - 0.24, z, null, { color2: '#ffe08a' }); P.orb('#ffe08a', 0.1, x, y - 0.1, z, [1, 0.6, 1], 9, 5); P.det('#e6e0c8', 0.012, 0.34, 0.012, x, y - 0.5, z);
    if ((i + v) % 2) { P.orb('#5ab0e8', 0.14, x, y - 0.74, z, [1.3, 0.72, 0.24], 9, 6); P.det('#2f7ac8', 0.13, 0.16, 0.02, x - 0.2, y - 0.74, z, [0, 0, PI / 4]); } else star(P.K.D, 0.14, '#ffb8e0', x, y - 0.74, z, [0, a, 0]); cloth(P, [x - 0.05, y - 0.86, z], [x + 0.05, y - 0.86, z], 0.5, PAPER[(i + v) % 6], 0.16, { nx: 1, ny: 4, ph: i }); }
  for (let i = 0; i < 4; i++) P.rock(0.24, Math.sin(i * 1.6) * 0.32, 0.05, Math.cos(i * 1.6) * 0.32, [1.1, 0.7, 1], 650 + i, '#6a6e92', '#b0b4d0');
};

// 별유리 기둥: 별똥이 떨어진 자리에서 모래가 녹아 솟은 유리. 결마다 다른 빛이 돈다
BUILD.glasscrag = (K, v = 0) => {
  const P = new Part(K), B = K.B, pal = [['#2f9a9e', '#7fe4da', '#e4fffa'], ['#4a7ad8', '#94c8ff', '#eef8ff'], ['#9a5ad0', '#e0a8f8', '#fff0ff']], sp = (x, z, r, h, tx, tz, k, tw) => { const [a, b, c] = pal[(k + v) % 3], g = new THREE.CylinderGeometry(r * 0.78, r, h, 6); g.translate(0, h / 2, 0); B.add(g, a, { pos: [x, -0.1, z], rot: [tx, tw, tz], color2: b, flat: true }); const t = new THREE.ConeGeometry(r * 0.78, r * 1.9, 6); t.translate(0, h + r * 0.95, 0); B.add(t, b, { pos: [x, -0.1, z], rot: [tx, tw, tz], color2: c, flat: true }); const e = new THREE.OctahedronGeometry(r * 0.34, 0); e.translate(0, h * 0.62, 0); void e; for (const q of [0.25, 0.55]) { const l = new THREE.BoxGeometry(r * 0.1, h * 0.5, r * 0.1); l.translate(r * 0.9 * Math.cos(q * 5), h * (0.35 + q * 0.3), r * 0.9 * Math.sin(q * 5)); K.Lm.add(l, ['#1f8a88', '#2f62c8', '#7a3ac0'][(k + v) % 3], { pos: [x, -0.1, z], rot: [tx, tw, tz], color2: ['#7ff0e0', '#a8d8ff', '#f0b8ff'][(k + v) % 3] }); } };
  const L = [[[0, 0, 0.95, 4.6, 0.05, -0.06, 0], [-1.1, 0.4, 0.62, 3.1, 0.12, 0.3, 1], [1.05, -0.2, 0.58, 3.5, -0.08, -0.26, 2], [0.4, 1.1, 0.46, 2.0, 0.4, -0.1, 1], [-0.4, -1.1, 0.5, 2.6, -0.36, 0.14, 2], [-1.8, -0.5, 0.32, 1.4, -0.14, 0.6, 0], [1.85, 0.7, 0.32, 1.5, 0.22, -0.62, 0]], [[-0.7, 0, 0.8, 5.2, 0.04, 0.12, 0], [0.75, 0.2, 0.72, 4.2, 0.06, -0.2, 1], [0.1, -1.1, 0.5, 3.0, -0.4, 0, 2], [0.2, 1.2, 0.42, 1.8, 0.5, 0.05, 2], [-1.8, 0.5, 0.36, 1.7, 0.18, 0.58, 1], [1.8, -0.6, 0.34, 1.6, -0.2, -0.6, 0]], [[0.2, 0, 1.05, 3.4, -0.05, -0.1, 0], [-1.0, -0.5, 0.7, 4.0, -0.1, 0.2, 2], [1.1, 0.7, 0.5, 2.3, 0.3, -0.36, 1], [-0.5, 1.2, 0.5, 1.9, 0.46, 0.14, 1], [1.4, -0.9, 0.42, 2.0, -0.36, -0.4, 2], [-1.9, 0.6, 0.3, 1.1, 0.2, 0.62, 0]]][v];
  L.forEach(([x, z, r, h, a, b, k], i) => sp(x, z, r, h, a, b, k, i * 1.3)); for (let i = 0; i < 7; i++) { const a = i * 0.9; P.rock(0.42 + rnd(i, v) * 0.25, Math.sin(a) * 2.1, 0.02, Math.cos(a) * 2.0, [1.2, 0.5, 1], 660 + i, '#5a8a98', '#b8e4e0'); } for (let i = 0; i < 6; i++) gem(K.Lm, 0.13 + rnd(i) * 0.1, ['blue', 'lilac', 'gold'][i % 3], { pos: [Math.sin(i * 1.1 + 0.4) * 2.3, 0.2, Math.cos(i * 1.1 + 0.4) * 2.2], rot: [0.5, i, 0.3] }, i);
};

// 소원나무: 은빛 가지에 소원등과 쪽지가 주렁주렁 매달렸다
BUILD.wishtree = (K) => {
  const P = new Part(K), B = K.B, b0 = '#565a94', b1 = '#c0c4ec', st = '#3a3d70';
  pipe(B, [[0, -0.4, 0, 1.45], [0.1, 0.8, 0, 0.98], [-0.25, 2.3, 0.1, 0.76], [0.2, 3.9, 0, 0.62], [0.05, 5.4, 0, 0.42]], { nv: 26, nu: 12, rad: (t, a) => 1 + 0.12 * Math.sin(a * 3 + t * 8), col: (t, a) => (Math.sin(a * 4 + t * 12) > 0.6 ? st : mix(b0, b1, t * 0.6 + 0.3 * Math.sin(a))) }); for (let i = 0; i < 7; i++) { const a = i * 0.9; bough(B, [[Math.sin(a) * 0.8, 0.5, Math.cos(a) * 0.8, 0.32], [Math.sin(a + 0.1) * 1.6, 0.16, Math.cos(a + 0.1) * 1.6, 0.2], [Math.sin(a) * 2.5, -0.1, Math.cos(a) * 2.5, 0.06]], { c0: b0, c1: b0, seed: 670 + i }); }
  const L = [[0.2, 3.4, 3.6, 5.4, 1.2], [-0.1, 3.8, -3.4, 5.8, 1.5], [0.1, 4.2, 1.2, 6.4, -3.3], [-0.1, 4.5, -2.4, 6.9, -2.2], [0.1, 4.8, 1.7, 7.6, 2.0], [0, 5.2, -0.4, 8.2, 0.2]]; L.forEach(([x, y, x1, y1, z1], i) => bough(B, [[x, y, 0, 0.34], [lerp(x, x1, 0.5), y + (y1 - y) * 0.62, z1 * 0.5, 0.21], [x1, y1, z1, 0.07]], { c0: b1, c1: b1, streak: st, seed: 680 + i }));
  crown(K, [[3.5, 6.2, 1.2, 1.9, 0.74], [-3.4, 6.6, 1.5, 1.9, 0.74], [1.2, 7.2, -3.2, 1.9, 0.76], [-2.4, 7.7, -2.1, 1.8, 0.76], [1.7, 8.4, 1.9, 1.8, 0.78], [-0.4, 9.1, 0.1, 2.0, 0.8], [0, 7.4, 0, 2.2, 0.7]], { c0: '#8f7ad8', c1: '#e8c8ff', hi: '#ffffff', dark: '#5a4aa0', core: '#7a68c4', seed: 691, size: 1.5 });
  // 매달린 소원등과 쪽지
  for (let i = 0; i < 20; i++) { const a = i * 2.4, r = 1.6 + (i % 5) * 0.62, y = 4.9 - (i % 4) * 0.42 + r * 0.12, x = Math.sin(a) * r, z = Math.cos(a) * r, c = [['#ff8a4a', '#ffd88a'], ['#e8609a', '#ffc4dc'], ['#4a8ae0', '#b8e0ff'], ['#f0b02a', '#fff0b0']][i % 4]; P.K.D.box(0.016, 0.9, 0.016, '#f0ecff', { pos: [x, y + 0.6, z] }); K.Lm.cyl(0.2, 0.15, 0.4, 7, c[0], { pos: [x, y, z], color2: c[1] }); P.K.D.cyl(0.21, 0.21, 0.04, 7, '#4a4f8a', { pos: [x, y + 0.21, z] }); if (i % 2) cloth(P, [x - 0.07, y - 0.2, z], [x + 0.07, y - 0.2, z], 0.5, PAPER[i % 6], 0.14, { nx: 1, ny: 3, ph: i }); }
  for (const y of [1.35, 1.52]) P.cyl(C.rope, 0.98, 1.0, 0.12, 14, 0.03, y, 0, [0.04, 0, 0.05]); for (let i = 0; i < 10; i++) { const a = i * 0.63; P.det(i % 2 ? '#fbf6ea' : PAPER[i % 6], 0.16, 0.42, 0.02, Math.sin(a) * 1.06, 1.16, Math.cos(a) * 1.06, [0, a, 0]); }
};

// 소원등 걸이: 갓 만든 소원등을 두 줄로 걸었다
BUILD.wishrack = (K) => {
  const P = new Part(K), w = '#4a4f8a'; for (const s of [1, -1]) { P.cyl(w, 0.09, 0.11, 2.7, 8, s * 2.1, 1.35, 0, null, { color2: '#8a90d0' }); P.tube(w, [s * 2.1, 0.7, 0], [s * 2.1, 0, 0.42], 0.07, 0.07, 6).tube(w, [s * 2.1, 0.7, 0], [s * 2.1, 0, -0.42], 0.07, 0.07, 6); star(K.Lm, 0.16, 'gold', s * 2.1, 2.9, 0, null, { d: 0.45 }); } P.box(w, 4.7, 0.13, 0.15, 0, 2.55, 0).box(w, 4.4, 0.1, 0.12, 0, 1.4, 0);
  for (const [y, n] of [[1.98, 7], [0.86, 6]]) for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 0.6, c = [['#ff8a4a', '#ffd88a'], ['#e8609a', '#ffc4dc'], ['#4a8ae0', '#b8e0ff'], ['#f0b02a', '#fff0b0'], ['#5ab07a', '#c8f4c0']][(i + (y > 1 ? 0 : 2)) % 5]; P.det('#f0ecff', 0.016, 0.24, 0.016, x, y + 0.36, 0); K.Lm.cyl(0.2, 0.16, 0.44, 8, c[0], P.o(x, y, 0, null, { color2: c[1] })); P.det(w, 0.3, 0.05, 0.3, x, y + 0.24, 0).det(w, 0.24, 0.05, 0.24, x, y - 0.24, 0); }
};

// 별시계: 놋쇠 고리 셋이 별 하나를 감싸고 도는 혼천의
BUILD.skydial = (K) => {
  const P = new Part(K), B = K.B, st = '#6a6e92', sl = '#b0b4d0', br = '#d0a040', bl = '#ffe08a', cy = 3.7;
  for (const [r, h, y, c] of [[3.0, 0.34, 0.17, st], [2.5, 0.3, 0.48, '#7c80a6']]) P.cyl(c, r, r + 0.08, h, 24, 0, y, 0, null, { color2: sl }); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; P.det(i % 3 ? '#8fa0f0' : C.gold, 0.14, 0.05, i % 3 ? 0.36 : 0.6, Math.sin(a) * 2.12, 0.65, Math.cos(a) * 2.12, [0, a, 0]); }
  for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4, S = (r, y) => [Math.sin(a) * r, y, Math.cos(a) * r]; pipe(B, [[...S(1.95, 0.6), 0.3], [...S(1.7, 1.2), 0.17], [...S(2.15, 2.1), 0.15], [...S(2.35, 3.0), 0.13], [...S(2.3, cy), 0.13]], { nv: 16, nu: 8, col: (t) => mix('#8f6420', bl, t) }); P.orb(bl, 0.2, ...S(1.95, 0.72), [1, 0.7, 1]); }
  // 고리 셋: 둘레의 눈금과 별
  const ring = (R, w, rot, c0, c1, n) => { const g = new THREE.TorusGeometry(R, w, 8, 48); g.scale(1, 1, 1.9); B.add(g, c0, { pos: [0, cy, 0], rot, color2: c1 }); const e = new THREE.Euler(...rot), v = new THREE.Vector3(); for (let i = 0; i < n; i++) { const a = (i / n) * TAU; v.set(Math.cos(a) * R, Math.sin(a) * R, 0).applyEuler(e); if (i % 3) P.K.D.orb(0.05, bl, { pos: [v.x, v.y + cy, v.z] }, 6, 4); else K.Lm.add(starShape(0.15, 0.45, 0.46, 5, i % 2 ? 'blue' : 'gold'), null, { pos: [v.x, v.y + cy, v.z], rot }); } };
  ring(2.32, 0.09, [PI / 2, 0, 0], br, bl, 24); ring(2.12, 0.085, [0.2, 0.5, 0], '#b8862e', bl, 18); ring(1.86, 0.075, [1.05, -0.6, 0.4], '#5a68c0', '#b8c4ff', 15); ring(1.55, 0.07, [-0.7, 0.9, 0], br, bl, 12);
  P.tube(br, [-0.95, cy - 1.95, -0.5], [0.95, cy + 1.95, 0.5], 0.05, 0.05, 6); star(K.Lm, 0.78, 'sun', 0, cy, 0, [0, 0.3, 0.1], { d: 0.55 }); star(K.Lm, 0.62, 'gold', 0, cy, 0.05, [0, 0.3, 0.73], { d: 0.6 }); P.orb('#ffffff', 0.2, 1.05, cy + 0.55, 0.6, null, 10, 8).orb('#ff9a6a', 0.15, -0.85, cy - 0.6, 0.75, null, 9, 7).orb('#7ad0ff', 0.17, 0.4, cy + 0.95, -0.8, null, 9, 7);
};

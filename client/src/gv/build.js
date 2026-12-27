// 문파 마을의 건물(shared/gvil.js BLD). 급마다 다르게 짓는다: 1 초가와 통나무, 2 기와와 회벽, 3 붉은 기둥과 단청.
//   정면 = +z, 바닥 = shared 의 box 안. 짓는 중인 것은 frame 이 터와 뼈대를 그린다. villageGroup 이 온 마을을 한 덩어리로 합친다
import * as THREE from 'three';
import { BLD, BOARD, HEART, LANES, RING_R, TOWERS, YARD, inGap, levelOf } from '@shared/gvil.js';
import { C, BAND, BUILD, Part, kit, addRoof, door, planks, podium, plaque, cloth, paperLamp, finishKit, makeGroup, roofRing } from '../models/structures.js';
import { firewood, strung, drum, gable } from '../models/village.js';
import { shade as shadeRaw } from '../models/util.js';
import { hash3 } from '../models/propkit.js';
import { hangul } from '../models/hangul.js';

const PI = Math.PI, shade = (c, k) => shadeRaw(c, k, 0.5), rnd = (i, s = 1) => hash3(i, s, 11, 23);
// 급마다의 재료
const T = [null,
  { wall: '#e6cf9f', low: '#b79a6a', post: '#85603f', beam: '#6f4d34', door: '#7a5638', base: '#9b978c' },
  { wall: '#f7f0de', low: '#c9c3b2', post: '#6f4a36', beam: '#5a3a2b', door: '#5e3c2a', base: C.stone },
  { wall: '#fcf5e4', low: '#cdc7b8', post: '#a63f2f', beam: '#2f8f76', door: '#2f7f6c', base: '#bdbab0' },
];
const TILE = [null, null, [C.tile, C.tileL], ['#2b4f63', '#6aa0b0']];
function roof(K, lv, o) {
  if (lv === 1) return addRoof(K, { tex: 'thatch', rise: 2, round: 3.4, sx: 8, sz: 7, color: C.thatchD, color2: C.thatch, edge: shade(C.thatchD, -0.05), under: C.woodL, ...o });
  addRoof(K, { rise: 2, sx: 8, sz: 6, lift: lv > 2 ? 0.72 : 0.5, color: TILE[lv][0], color2: TILE[lv][1], edge: TILE[lv][1], under: lv > 2 ? C.soffit : C.woodL, ridge: C.ridge, ...o });
}
// 위가 잘린 지붕(이층집의 아래 지붕). 추녀마루는 따로 두른다
function skirt(K, lv, o) {
  const q = { sx: 8, sz: 6, lift: 0.7, prof: 1.35, rise: 2, x: 0, z: 0, ...o }, ts = [0, 0.12, 0.3, 0.5]; roof(K, lv, { ...q, ridge: null, rings: ts });
  const R = ts.map((t) => roofRing(q, t)); for (const st of [0, q.sx, q.sx + q.sz, 2 * q.sx + q.sz]) { K.B.sweep(R.map((r) => ({ p: [r[st][0], r[st][1] + 0.05, r[st][2]], r: 0.11, col: C.ridge })), { seg: 6 }); K.B.orb(0.17, shade(C.ridge, -0.1), { pos: [R[0][st][0], R[0][st][1] + 0.08, R[0][st][2]] }, 7, 5); }
}
// 기둥 위를 두르는 보. 셋째 급은 단청
function beams(P, lv, W, D, y, z) { const S = T[lv]; if (lv > 2) { P.tbox('#ffffff', BAND.dan, 4.2, W + 0.34, 0.36, D + 0.34, 0, y, z); P.box(S.post, W + 0.4, 0.09, D + 0.4, 0, y - 0.24, z); } else P.box(S.beam, W + 0.3, 0.24, D + 0.3, 0, y, z); }
function posts(P, lv, xs, zs, y0, h, r = 0.15) { const S = T[lv]; for (const x of xs) for (const z of zs) { P.cyl(S.base, r * 1.7, r * 1.9, 0.14, 8, x, y0 + 0.07, z); P.cyl(S.post, r * 0.92, r, h, 8, x, y0 + h / 2, z, null, { color2: shade(S.post, 0.08) }); } }
const has = (s) => hangul(s || '').every((l) => l.length) && !!s;
function sack(P, x, y, z, s = 1, c = '#d8c094') { P.orb(c, 0.32 * s, x, y + 0.24 * s, z, [1, 0.86, 1], 9, 6, { color2: shade(c, 0.1) }).cyl(shade(c, -0.08), 0.05 * s, 0.12 * s, 0.14 * s, 7, x, y + 0.53 * s, z); }
function crate(P, x, y, z, s = 0.7, c = C.woodL) { P.tbox(c, BAND.board, 2, s, s * 0.8, s, x, y + s * 0.4, z); for (const e of [-1, 1]) { P.det(C.woodD, s + 0.03, 0.07, s + 0.03, x, y + s * (0.4 + e * 0.32), z); } }
function table(P, x, y, z, w, d, yaw = 0) { const Q = sub(P, x, y, z, yaw); planks(Q, C.woodL, w, 0.08, d, 0, 0.42, 0, 3); for (const a of [-1, 1]) for (const b of [-1, 1]) Q.box(C.wood, 0.08, 0.4, 0.08, a * (w / 2 - 0.12), 0.2, b * (d / 2 - 0.1)); return Q; }
const sub = (P, x, y, z, yaw = 0) => { const [a, b, c] = P.p(x, y, z); return new Part(P.K, a, b, c, P.yaw + yaw); };
function fireglow(P, x, y, z, s = 1) { P.K.Lm.orb(0.24 * s, '#ff6a1e', { pos: P.p(x, y, z), scale: [1.2, 0.5, 1], color2: '#ffd24a' }, 8, 5); for (let i = 0; i < 3; i++) P.K.Lm.cone(0.09 * s, 0.34 * s, 6, '#ff8a2a', { pos: P.p(x + (i - 1) * 0.14 * s, y + 0.2 * s, z + (i % 2) * 0.05), color2: '#ffe68a' }); }
function smoke(P, x, y, z) { (P.K.smoke ||= []).push(P.p(x, y, z)); }

// ---------------------------------------------------------------- 대청
function hall(K, lv, o = {}) {
  const P = new Part(K), S = T[lv], y0 = [0, 0.42, 0.62, 0.96][lv], h = [0, 2.6, 2.9, 3.0][lv], W = 10.6, D = 5.4, zc = -0.4, zf = zc + D / 2, zb = zc - D / 2, X = [-5.2, -2.3, 2.3, 5.2];
  if (lv > 2) { podium(P, 12.7, 0.48, 8.2, 0, 0, S.base); podium(new Part(K, 0, 0.46, 0), 11.8, 0.5, 7.2, 0, -0.1, C.stoneL); } else podium(P, W + 1.4, y0, D + 1.7, 0, zc, S.base);
  const n = lv + 1, zs = lv > 2 ? 4.0 : zc + (D + 1.7) / 2 + 0.2; for (let i = 0; i < n; i++) P.tbox('#d2cec0', BAND.stone, 3, lv > 1 ? 3.6 : 2.4, y0 / n, 0.5 + (n - i) * 0.0, 0, (y0 / n) * (i + 0.5), zs + (n - 1 - i) * 0.32 - (lv > 2 ? 0.1 : 0), null, { vt: [0, 0.5] });
  posts(P, lv, X, [zf, zb], y0, h, lv > 2 ? 0.2 : 0.16);
  // 양쪽 방과 가운데 대청마루
  for (const s of [-1, 1]) {
    P.box(S.wall, 2.9, h, D - 1.1, s * 3.75, y0 + h / 2, zc - 0.55); P.box(S.low, 2.98, 0.72, D - 1.04, s * 3.75, y0 + 0.36, zc - 0.55); P.box(S.beam, 2.98, 0.12, D - 1.04, s * 3.75, y0 + 0.78, zc - 0.55);
    for (const e of [-0.68, 0.68]) door(P, s * 3.75 + e, y0 + 1.62, zf - 1.06, 1.14, 1.5, 3, 5, S.door);
    door(sub(P, s * 5.22, 0, zc - 0.55, s * PI / 2), 0, y0 + 1.7, 0.02, 1.5, 1.0, 4, 3, S.door);
  }
  P.box(S.wall, 4.7, h, 0.14, 0, y0 + h / 2, zb + 0.08); for (let i = -1; i <= 1; i++) door(P, i * 1.42, y0 + 1.5, zb + 0.18, 1.2, 1.8, 3, 5, S.door);
  planks(P, lv > 2 ? '#a86a44' : C.woodL, W - 0.1, 0.12, D - 0.1, 0, y0 + 0.36, zc, 12); for (const z of [zf - 0.02, zb + 0.02]) P.box(S.beam, W, 0.24, 0.1, 0, y0 + 0.24, z);
  // 마루의 살림: 서안과 방석, 병풍, 화로
  table(P, 0, y0 + 0.42, zc - 0.9, 1.7, 0.6); P.box('#fbf4de', 0.5, 0.02, 0.36, -0.3, y0 + 0.9, zc - 0.9, [0, 0.2, 0]).cyl('#3a2c28', 0.07, 0.06, 0.14, 8, 0.5, y0 + 0.95, zc - 0.95);
  for (const [x, z, c] of [[0, -1.9, '#b8342c'], [-1.5, 0.1, '#24457f'], [1.5, 0.1, '#24457f']]) P.cyl(c, 0.34, 0.36, 0.09, 12, x, y0 + 0.47, zc + z, null, { color2: shade(c, 0.12) });
  for (let i = 0; i < 6; i++) { const x = -1.35 + i * 0.54, a = i % 2 ? 0.42 : -0.42; P.box('#6a4a36', 0.56, 1.36, 0.05, x, y0 + 1.12, zb + 0.72, [0, a, 0]).det(['#f4ecd4', '#e8dcb8'][i % 2], 0.46, 1.2, 0.06, x, y0 + 1.14, zb + 0.72, [0, a, 0]); P.det(['#4a7a5a', '#b8483a', '#3a5a90'][i % 3], 0.24, 0.4 + rnd(i) * 0.4, 0.07, x, y0 + 0.95, zb + 0.72, [0, a, 0]); }
  P.cyl('#4a4c54', 0.24, 0.16, 0.2, 9, 1.9, y0 + 0.52, zc - 0.9); K.Lm.orb(0.17, '#ff7a2a', { pos: [1.9, y0 + 0.62, zc - 0.9], scale: [1, 0.35, 1], color2: '#ffd24a' }, 8, 4);
  beams(P, lv, W, D, y0 + h - 0.12, zc);
  const Y = y0 + h;
  if (lv === 1) { roof(K, 1, { a: 6.5, b: 4.05, y0: Y - 0.02, rise: 2.35, z: zc }); }
  else if (lv === 2) {
    roof(K, 2, { a: 6.7, b: 4.25, y0: Y + 0.02, rise: 2.3, z: zc });
    for (const x of [-2.3, 2.3]) paperLamp(P, x, Y - 0.72, zf + 0.6, '#ff9a6a', '#4f7ad0', 0.17);
  } else {
    // 붉은 난간과 이층
    for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) P.box(S.post, 0.08, 0.6, 0.08, s * (2.5 + i * 0.66), y0 + 0.72, zf + 0.24); for (const y of [0.55, 0.98]) P.box(S.post, 2.9, 0.08, 0.1, s * 3.82, y0 + y, zf + 0.24); }
    skirt(K, 3, { a: 6.9, b: 4.4, y0: Y + 0.02, rise: 2.3, z: zc });
    const y2 = Y + 0.75, h2 = 1.75, w2 = 7.2, d2 = 2.3; P.box(S.wall, w2, h2, d2, 0, y2 + h2 / 2, zc); for (let i = 0; i < 6; i++) { const x = -w2 / 2 + (i * w2) / 5; for (const z of [1, -1]) P.box(S.post, 0.2, h2, 0.2, x, y2 + h2 / 2, zc + (z * d2) / 2); }
    for (let i = 0; i < 5; i++) for (const s of [1, -1]) door(sub(P, -w2 / 2 + ((i + 0.5) * w2) / 5, 0, zc + (s * d2) / 2, s > 0 ? 0 : PI), 0, y2 + 1.0, 0.03, 1.0, 0.8, 3, 2, S.door);
    beams(P, 3, w2, d2, y2 + h2 - 0.12, zc); roof(K, 3, { a: 4.9, b: 2.75, y0: y2 + h2, rise: 1.7, z: zc, lift: 0.8, ridgeR: 0.2 });
    for (const x of [-5.2, -2.3, 2.3, 5.2]) paperLamp(P, x, Y - 0.72, zf + 0.7, '#ffb070', '#e8503a', 0.18);
    // 돌로 깎은 범 한 쌍
    for (const s of [-1, 1]) stoneTiger(sub(P, s * 2.5, 0.48, 3.75, s * -0.12), 0.8);
  }
  if (has(o.name)) plaque(P, o.name, 0, lv > 2 ? Y + 1.35 : Y - 0.1, lv > 2 ? zc + 1.36 : zf + (lv > 1 ? 0.3 : 0.24), Math.min(3.8, 0.66 * [...o.name].length + 0.2), lv > 1 ? 0.72 : 0.6, lv > 1 ? '#1f2a3c' : '#5a3f2c', lv > 1 ? C.gold : '#f6e8c4', 0.1);
  if (lv === 1) for (const x of [-4.4, 4.4]) strung(P, x - 0.5, Y - 0.42, zf + 0.34, 5, 0.24, ['#c0462e', '#e8c04a', '#c0462e']);
}
// 앉은 돌범: 둥근 머리와 가슴, 앞발, 말린 꼬리
export function stoneTiger(P, k = 1) {
  const s0 = '#9d9a90', s1 = '#cfcbbf', o = (r, x, y, z, sc, seg = 10) => P.orb(s0, r * k, x * k, y * k, z * k, sc, seg, 7, { color2: s1 });
  P.tbox('#a8a498', BAND.stone, 2.4, 1.0 * k, 0.4 * k, 1.15 * k, 0, 0.2 * k, 0, null, { vt: [0, 0.5] }); P.box('#c9c5b8', 1.1 * k, 0.08 * k, 1.25 * k, 0, 0.42 * k, 0);
  o(0.34, 0, 0.78, -0.18, [1, 0.95, 1.1]); o(0.3, 0, 1.06, 0.06, [0.95, 1.25, 0.9]); o(0.33, 0, 1.52, 0.18, [1.08, 0.92, 0.95]); o(0.17, 0, 1.43, 0.44, [1.25, 0.8, 0.8]);
  for (const s of [-1, 1]) { o(0.1, s * 0.24, 1.82, 0.12, [1, 1.1, 0.6], 7); o(0.1, s * 0.17, 0.66, 0.28, [0.9, 2.2, 0.9], 7); o(0.12, s * 0.18, 0.5, 0.38, [1, 0.6, 1.3], 7); o(0.2, s * 0.28, 0.62, -0.1, [0.8, 1, 1.2], 8); P.det('#4a4840', 0.07 * k, 0.035 * k, 0.03 * k, s * 0.13 * k, 1.57 * k, 0.47 * k, [0, s * 0.3, s * 0.3]); }
  P.det('#4a4840', 0.09 * k, 0.05 * k, 0.03 * k, 0, 1.49 * k, 0.58 * k); for (const [y, w] of [[1.7, 0.2], [1.77, 0.12]]) P.det('#8a877c', w * k, 0.028 * k, 0.03 * k, 0, y * k, (0.42 - (y - 1.7)) * k, [-0.6, 0, 0]);
}

// ---------------------------------------------------------------- 곳간: 땅에서 띄운 곡식 집
function store(K, lv) {
  const P = new Part(K), S = T[lv], W = 5.8, D = 3.6, y0 = [0, 0.62, 0.7, 0.86][lv], h = [0, 2.3, 2.6, 3.0][lv], zc = -0.6, zf = zc + D / 2;
  for (const x of [-2.6, 0, 2.6]) for (const z of [zf - 0.2, zc, zc - D / 2 + 0.2]) lv === 1 ? P.rock(0.36, x, 0.26, z, [1, 1, 1], x * 3 + z * 7 + 40) : P.tbox(S.base, BAND.stone, 2.4, 0.6, y0, 0.6, x, y0 / 2, z);
  planks(P, C.woodL, W + 0.4, 0.16, D + 0.4, 0, y0 + 0.04, zc, 8);
  if (lv === 1) {      // 통나무를 귀를 물려 쌓은 벽
    const n = 9; for (let i = 0; i < n; i++) { const y = y0 + 0.26 + i * 0.25; for (const z of [zf - 0.1, zc - D / 2 + 0.1]) P.log(i % 2 ? '#94633c' : '#a5724a', 0.135, W + 0.3, 0, y, z, 0, 7); for (const x of [-W / 2 + 0.1, W / 2 - 0.1]) P.log(i % 2 ? '#a5724a' : '#94633c', 0.135, D + 0.3, x, y + 0.12, zc, PI / 2, 7); }
  } else {
    P.tbox(lv > 2 ? '#b4553e' : '#b08660', BAND.board, 3.4, W, h, D, 0, y0 + h / 2, zc); for (const x of [-W / 2, -1.1, 1.1, W / 2]) for (const z of [zf, zc - D / 2]) P.box(S.post, 0.22, h, 0.22, x, y0 + h / 2, z); for (const y of [0.12, 1.4, h - 0.1]) P.box(S.beam, W + 0.26, 0.18, D + 0.26, 0, y0 + y, zc);
  }
  // 문: 두 짝 널문과 빗장, 자물쇠
  P.box(S.beam, 1.9, 1.9, 0.2, 0, y0 + 1.1, zf + 0.02); for (const s of [-1, 1]) P.tbox(lv > 2 ? '#7a4030' : '#7c5a40', BAND.board, 1.5, 0.82, 1.66, 0.1, s * 0.43, y0 + 1.06, zf + 0.12, null, { faces: 'all' }); P.det(C.iron, 1.5, 0.12, 0.08, 0, y0 + 1.1, zf + 0.21).det('#d8a83a', 0.18, 0.24, 0.1, 0, y0 + 1.02, zf + 0.25);
  for (let i = 0; i < 4; i++) P.box(C.wood, 1.2, 0.09, 0.3, 0, 0.12 + i * 0.17, zf + 0.95 - i * 0.2);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) P.det('#2a2422', 0.08, 0.42, 0.05, s * 2.0 + (i - 1.5) * 0.17, y0 + h - 0.62, zf + 0.12);
  if (lv === 1) roof(K, 1, { a: 3.9, b: 2.85, y0: y0 + h, rise: 1.7, z: zc }); else { beams(P, lv, W, D, y0 + h - 0.1, zc); gable(K, { a: 3.6, b: 2.7, y0: y0 + h, rise: 1.7, tex: 'tile', row: 4, per: 2.7, sag: 0.26, thick: 0.16, color: TILE[lv][0], color2: TILE[lv][1], edge: TILE[lv][1], rake: S.beam, ridge: C.ridge, wall: S.wall, hw: W / 2, hd: D / 2, bow: 0.12, z: zc }); }
  // 앞에 부려 놓은 짐
  sack(P, -2.4, 0, zf + 0.75); sack(P, -1.75, 0, zf + 0.9, 0.95, '#c9ae7e'); sack(P, -2.1, 0.44, zf + 0.8, 0.9, '#e0cba2'); crate(P, 2.2, 0, zf + 0.85, 0.8); if (lv > 1) { crate(P, 2.95, 0, zf + 0.75, 0.6); crate(P, 2.25, 0.64, zf + 0.85, 0.55); sack(P, -3.0, 0, zf + 0.7, 1.05, '#b9a070'); }
  if (lv > 2) { for (const x of [-1.5, 1.5]) paperLamp(P, x, y0 + h - 0.75, zf + 0.62, '#ffd27a', '#ffb24a', 0.15); for (const [x, c] of [[1.35, '#6a4432'], [1.7, '#7e543a']]) P.jar(c, 0.24, x, 0, zf + 1.3); }
}

// ---------------------------------------------------------------- 대장간: 앞이 트인 헛간과 큰 화덕
function forge(K, lv) {
  const P = new Part(K), S = T[lv], W = 6.4, D = 4.6, h = [0, 2.7, 2.9, 3.1][lv], y0 = 0.16, zc = -0.4, zf = zc + D / 2, zb = zc - D / 2;
  P.tbox(shade(S.base, -0.06), BAND.stone, 3.4, W + 0.9, y0, D + 0.9, 0, y0 / 2, zc, null, { vt: [0, 0.4], faces: 'all' });
  posts(P, lv, [-W / 2, 0, W / 2], [zf, zb], y0, h, 0.16); P.wall(lv === 1 ? '#a89c84' : S.base, 3, W, lv === 1 ? 1.2 : h, 0.3, 0, y0, zb); if (lv === 1) P.tbox('#a87c54', BAND.board, 3, W, h - 1.2, 0.1, 0, y0 + 1.2 + (h - 1.2) / 2, zb, null, { faces: 'all' });
  for (const s of [-1, 1]) P.wall(S.base, 3, 0.26, 1.0, D - 0.4, s * W / 2, y0, zc);
  // 화덕과 굴뚝, 풀무
  const fx = -1.7, fz = zb + 1.0; P.wall('#8e8a80', 2.2, 2.0, 0.95, 1.5, fx, y0, fz); P.box('#5a544e', 1.5, 0.16, 1.1, fx, y0 + 0.98, fz); fireglow(P, fx, y0 + 1.08, fz + 0.1, 1.5 + lv * 0.15); P.box('#2a2422', 0.8, 0.5, 0.2, fx, y0 + 0.42, fz + 0.7); fireglow(P, fx, y0 + 0.3, fz + 0.72, 0.8);
  const ch = h + [0, 1.9, 2.4, 2.9][lv]; for (let i = 0; i < 4; i++) P.wall(i % 2 ? '#96705a' : '#87634e', 1.6, 1.3 - i * 0.14, ch / 4, 1.0 - i * 0.1, fx, y0 + 0.9 + (i * (ch - 0.9)) / 4 * 0.86, zb + 0.42); P.box('#5a4a42', 1.02, 0.14, 0.86, fx, y0 + ch * 0.93 + 0.2, zb + 0.42); smoke(P, fx, y0 + ch + 0.3, zb + 0.42);
  P.box('#7a5a3e', 0.8, 0.7, 1.1, fx + 1.7, y0 + 0.35, fz); P.tbox('#6a3f2e', BAND.wood, 2, 0.6, 0.34, 0.9, fx + 1.7, y0 + 0.86, fz, [0.12, 0, 0]); P.tube(C.woodL, [fx + 1.7, y0 + 1.0, fz + 0.4], [fx + 1.7, y0 + 1.5, fz + 1.0], 0.04, 0.035, 6);
  // 모루와 망치, 담금질 통
  P.cyl(C.wood, 0.34, 0.4, 0.56, 10, 0.6, y0 + 0.28, zc + 0.7); P.box('#565a66', 0.86, 0.22, 0.34, 0.6, y0 + 0.68, zc + 0.7).cone('#6a6e7a', 0.16, 0.5, 8, 0.6 + 0.66, y0 + 0.7, zc + 0.7, [0, 0, -PI / 2]); P.tube(C.woodL, [0.35, y0 + 0.86, zc + 0.6], [0.95, y0 + 0.92, zc + 0.85], 0.03, 0.03, 6).box('#3f424c', 0.16, 0.15, 0.24, 0.36, y0 + 0.88, zc + 0.6, [0, 0.4, 0]); K.Lm.box(0.4, 0.05, 0.08, '#ff7a2a', { pos: P.p(0.62, y0 + 0.82, zc + 0.68), rot: [0, 0.3, 0] });
  P.cyl('#7f6448', 0.4, 0.34, 0.6, 11, 1.75, y0 + 0.3, zc + 0.5).cyl('#5fa2ba', 0.35, 0.35, 0.03, 11, 1.75, y0 + 0.57, zc + 0.5); for (const y of [0.14, 0.44]) P.cyl(C.iron, 0.41, 0.4, 0.05, 11, 1.75, y0 + y, zc + 0.5);
  // 벽에 건 칼과 창, 쇳덩이 더미
  P.box(C.woodD, 2.4, 0.1, 0.12, 1.5, y0 + 1.9, zb + 0.24).box(C.woodD, 2.4, 0.1, 0.12, 1.5, y0 + 1.2, zb + 0.24); for (let i = 0; i < 4 + lv; i++) { const x = 0.55 + i * 0.34; P.det('#c8d0da', 0.07, 1.0, 0.03, x, y0 + 1.72, zb + 0.32).det('#e0b04a', 0.2, 0.05, 0.05, x, y0 + 1.2, zb + 0.32).det('#5a3428', 0.055, 0.26, 0.05, x, y0 + 1.06, zb + 0.32); }
  for (let i = 0; i < 7; i++) P.box(i % 2 ? '#8a93a4' : '#a8705a', 0.4, 0.1, 0.18, 2.6 - (i % 3) * 0.06, y0 + 0.06 + Math.floor(i / 2) * 0.11, zf - 0.7 + (i % 2) * 0.24, [0, 0.1 * (i % 3), 0]); firewood(P, 1.5, 0.8, 0.5, -2.2, y0, zf - 0.1, 4);
  beams(P, lv, W, D, y0 + h - 0.1, zc);
  const g = { a: 4.0, b: 3.0, y0: y0 + h, z: zc }; if (lv === 1) gable(K, { ...g, rise: 1.7, color: '#8d8374', color2: '#beb4a0', under: C.woodL, edge: C.wood, rake: C.wood, ridge: 'log' }); else { gable(K, { ...g, rise: 1.8, tex: 'tile', row: 4, per: 2.7, sag: 0.26, color: TILE[lv][0], color2: TILE[lv][1], edge: TILE[lv][1], rake: S.beam, ridge: C.ridge, wall: S.wall, hw: W / 2, hd: D / 2, bow: 0.12 }); paperLamp(P, W / 2, y0 + h - 0.7, zf + 0.44, '#ffb070', '#e8503a', 0.15); }
  if (lv > 2) { P.box('#8a93a4', 0.9, 0.9, 0.08, 0, y0 + h + 0.7, zf + 0.6, [0, 0, PI / 4]).box('#3a3f4c', 0.62, 0.62, 0.1, 0, y0 + h + 0.7, zf + 0.62, [0, 0, PI / 4]).det(C.gold, 0.1, 0.56, 0.04, 0, y0 + h + 0.7, zf + 0.69).det(C.gold, 0.36, 0.2, 0.04, 0, y0 + h + 0.9, zf + 0.69); }
}

// ---------------------------------------------------------------- 약방: 약장과 말리는 약초, 끓는 탕관
function herb(K, lv) {
  const P = new Part(K), S = T[lv], W = 6.2, D = 3.8, h = [0, 2.5, 2.7, 2.9][lv], y0 = [0, 0.3, 0.42, 0.54][lv], zc = -0.8, zf = zc + D / 2, zb = zc - D / 2;
  podium(P, W + 0.8, y0, D + 0.9, 0, zc + 0.1, S.base); P.box(S.wall, 2.6, h, D - 0.1, -1.8, y0 + h / 2, zc).box(S.low, 2.68, 0.6, D, -1.8, y0 + 0.3, zc); door(P, -1.8, y0 + 1.4, zf - 0.04, 1.4, 1.6, 4, 5, S.door);
  posts(P, lv, [-W / 2, -0.5, W / 2], [zf, zb], y0, h, 0.14); P.box(S.wall, 3.6, h, 0.12, 1.3, y0 + h / 2, zb + 0.06); P.box(S.wall, 0.12, h, D * 0.5, W / 2 - 0.04, y0 + h / 2, zb + D * 0.25);
  // 약장: 작은 서랍이 줄줄이
  P.box('#7a4a34', 3.0, 1.7, 0.5, 1.3, y0 + 0.95, zb + 0.42); for (let r = 0; r < 5; r++) for (let c = 0; c < 9; c++) { const x = 1.3 - 1.3 + c * 0.325, y = y0 + 0.34 + r * 0.31; P.det((r + c) % 2 ? '#a5683f' : '#b87a4c', 0.29, 0.27, 0.04, x, y, zb + 0.68).det('#e8c860', 0.05, 0.05, 0.03, x, y, zb + 0.71); }
  for (const [i, c] of ['#e8ecea', '#5f8f86', '#a8503c', '#e8ecea'].entries()) P.jar(c, 0.13, 0.2 + i * 0.7, y0 + 1.8, zb + 0.42, shade(c, -0.1));
  // 손님 앞의 상: 저울과 약봉지, 절구
  P.tbox(S.post, BAND.board, 2.4, 3.1, 0.82, 0.5, 1.35, y0 + 0.41, zf - 0.3, null, { faces: 'all' }); planks(P, C.woodL, 3.3, 0.07, 0.66, 1.35, y0 + 0.86, zf - 0.3, 2);
  for (let i = 0; i < 4; i++) P.det('#fbf4de', 0.2, 0.1, 0.2, 0.3 + i * 0.27, y0 + 0.94 + (i % 2) * 0.05, zf - 0.25, [0, 0.3 * i, 0]); P.cyl('#9a968a', 0.15, 0.1, 0.18, 9, 1.75, y0 + 0.99, zf - 0.3).tube(C.woodL, [1.78, y0 + 1.0, zf - 0.3], [1.95, y0 + 1.34, zf - 0.24], 0.03, 0.025, 6); P.tube('#c9a24a', [2.45, y0 + 0.9, zf - 0.3], [2.45, y0 + 1.36, zf - 0.3], 0.018, 0.018, 5).det('#c9a24a', 0.5, 0.03, 0.03, 2.45, y0 + 1.34, zf - 0.3); for (const s of [-1, 1]) P.cyl('#d8b45a', 0.1, 0.06, 0.03, 9, 2.45 + s * 0.23, y0 + 1.1, zf - 0.3).det('#c9a24a', 0.01, 0.24, 0.01, 2.45 + s * 0.23, y0 + 1.22, zf - 0.3);
  strung(P, 0.2, y0 + h - 0.5, zf + 0.2, 9, 0.3, ['#7a9a4a', '#a8a45a', '#c98a4a', '#7a9a4a', '#d8c890'], 0.17, 0.4);
  // 마당: 화덕 위의 탕관, 채반에 널어 말리는 뿌리
  for (let i = 0; i < 1 + lv; i++) { const x = -2.7 + i * 0.74; P.wall('#a08e7c', 1.6, 0.56, 0.34, 0.56, x, 0, zf + 1.1); fireglow(P, x, 0.2, zf + 1.36, 0.5); P.jar('#5a3c30', 0.2, x, 0.34, zf + 1.1, '#6a4838'); } smoke(P, -2.6, 1.1, zf + 1.1);
  for (const [x, z, c] of [[1.2, 1.2, '#d8b47c'], [2.35, 1.0, '#c4523a'], [3.0, 1.75, '#7a9a4a']].slice(0, lv + 1)) { P.cyl('#c99e58', 0.52, 0.46, 0.08, 13, x, 0.42, zf + z, null, { color2: '#e8c680' }); for (const [a, b] of [[0.3, 0.3], [-0.3, 0.3], [0, -0.36]]) P.box(C.wood, 0.05, 0.4, 0.05, x + a, 0.2, zf + z + b); for (let i = 0; i < 12; i++) { const a = i * 2.4, r = 0.1 + (i % 4) * 0.1; P.det(shade(c, rnd(i) * 0.2 - 0.1), 0.17, 0.05, 0.05, x + Math.cos(a) * r, 0.48, zf + z + Math.sin(a) * r, [0, a, 0]); } }
  beams(P, lv, W, D, y0 + h - 0.1, zc); if (lv === 1) roof(K, 1, { a: 4.05, b: 2.9, y0: y0 + h, rise: 1.7, z: zc }); else { roof(K, lv, { a: 4.1, b: 2.95, y0: y0 + h, rise: 1.75, z: zc }); paperLamp(P, -0.5, y0 + h - 0.74, zf + 0.5, '#bfe8a0', '#5aa06a', 0.15); }
  if (lv > 1) plaque(P, '약방', 1.3, y0 + h - 0.34, zf + 0.2, 1.3, 0.46, '#24403a', '#f0e6c0', 0.06);
}

// ---------------------------------------------------------------- 밥집: 큰 솥 둘과 긴 상
function kitchen(K, lv) {
  const P = new Part(K), S = T[lv], W = 6.6, D = 3.4, h = [0, 2.5, 2.7, 2.9][lv], y0 = 0.14, zc = -1.0, zf = zc + D / 2, zb = zc - D / 2;
  P.tbox(shade(S.base, 0.02), BAND.stone, 3.4, W + 0.7, y0, D + 0.7, 0, y0 / 2, zc, null, { vt: [0, 0.4], faces: 'all' }); posts(P, lv, [-W / 2, -1.1, 1.1, W / 2], [zf, zb], y0, h, 0.14);
  P.box(S.wall, W, h, 0.14, 0, y0 + h / 2, zb).box(S.low, W + 0.04, 0.8, 0.2, 0, y0 + 0.4, zb); for (const s of [-1, 1]) P.box(S.wall, 0.14, h, D * 0.62, s * W / 2, y0 + h / 2, zb + D * 0.31).box(S.low, 0.2, 0.8, D * 0.62, s * W / 2, y0 + 0.4, zb + D * 0.31);
  // 부뚜막과 가마솥
  P.wall('#b39a7c', 2.6, 3.7, 0.72, 1.2, -1.0, y0, zb + 0.75); P.box('#d8c4a0', 3.8, 0.1, 1.3, -1.0, y0 + 0.76, zb + 0.75);
  for (const [i, x] of [-2.05, -0.1].entries()) { P.B.lathe([[0.001, 0], [0.36, 0.06], [0.58, 0.26], [0.6, 0.34]], 14, '#2f3138', { pos: P.p(x, y0 + 0.66, zb + 0.78), color2: '#565a66' }); P.cyl('#565a66', 0.66, 0.64, 0.06, 14, x, y0 + 1.0, zb + 0.78); if (i || lv < 2) P.cyl('#f4ead0', 0.52, 0.52, 0.03, 14, x, y0 + 1.03, zb + 0.78); else P.cone('#3a3c44', 0.6, 0.22, 14, x, y0 + 1.13, zb + 0.78).cyl('#d8a83a', 0.06, 0.06, 0.08, 8, x, y0 + 1.27, zb + 0.78); P.box('#241e1c', 0.56, 0.4, 0.12, x, y0 + 0.28, zb + 1.34); fireglow(P, x, y0 + 0.18, zb + 1.36, 0.85); smoke(P, x, y0 + 1.3, zb + 0.78); }
  // 살강: 그릇과 단지
  for (const y of [1.2, 1.7]) { P.box(C.wood, 2.2, 0.06, 0.34, 2.05, y0 + y, zb + 0.28); for (let i = 0; i < 6; i++) P.cyl(['#f4f0e4', '#7fa89a', '#f4f0e4'][i % 3], 0.13, 0.08, 0.1, 9, 1.15 + i * 0.36, y0 + y + 0.08, zb + 0.28); } for (const [x, c] of [[1.3, '#6a4432'], [1.95, '#5a3a2c'], [2.6, '#7e543a']]) P.jar(c, 0.28, x, y0, zb + 0.5); strung(P, 1.2, y0 + h - 0.45, zf + 0.12, 7, 0.28, ['#c0462e', '#f0e6d0', '#e8c04a'], 0.12, 0.28);
  // 앞마당의 긴 상과 걸상
  for (let i = 0; i < Math.min(2, lv); i++) { const x = lv > 1 ? (i ? 1.75 : -1.75) : 0, z = zf + 1.3, Q = sub(P, x, 0, z); planks(Q, C.woodL, 2.7, 0.08, 0.8, 0, 0.6, 0, 3); for (const a of [-1.1, 1.1]) for (const b of [-0.28, 0.28]) Q.box(C.wood, 0.1, 0.58, 0.1, a, 0.29, b); for (const b of [-0.78, 0.78]) { planks(Q, C.woodL, 2.5, 0.07, 0.3, 0, 0.34, b, 1); for (const a of [-1, 1]) Q.box(C.wood, 0.09, 0.32, 0.24, a, 0.16, b); } for (let k = 0; k < 5; k++) { Q.cyl(k % 2 ? '#f4f0e4' : '#c9a24a', 0.13, 0.08, 0.09, 9, -1.05 + k * 0.5, 0.69, (k % 2) * 0.24 - 0.12); Q.K.D.orb(0.1, ['#fffaf0', '#c4523a', '#7a9a4a'][k % 3], { pos: Q.p(-1.05 + k * 0.5, 0.735, (k % 2) * 0.24 - 0.12), scale: [1, 0.4, 1] }, 7, 4); } }
  beams(P, lv, W, D, y0 + h - 0.1, zc); if (lv === 1) roof(K, 1, { a: 4.1, b: 2.7, y0: y0 + h, rise: 1.6, z: zc }); else { roof(K, lv, { a: 4.2, b: 2.8, y0: y0 + h, rise: 1.65, z: zc }); for (const x of [-2.2, 0, 2.2].slice(0, lv)) paperLamp(P, x, y0 + h - 0.72, zf + 0.44, '#ffd27a', '#ff9a4a', 0.15); }
  if (lv > 1) { P.box(C.woodD, 0.1, 2.6, 0.1, -W / 2 - 0.2, 1.3, zf + 0.9); cloth(P, [-W / 2 - 0.2, 2.5, zf + 0.92], [-W / 2 + 0.5, 2.5, zf + 0.92], 1.3, '#b8342c', 0.1, { cut: 0.2, cols: ['#f7eedb', '#b8342c', '#b8342c', '#f7eedb', '#b8342c'] }); }
}

// ---------------------------------------------------------------- 연무장: 모래를 간 마당과 무기 걸이(허수아비는 서버의 개체)
function yard(K, lv) {
  const P = new Part(K), R = YARD.r;
  K.D.cyl(R, R + 0.1, 0.05, 40, '#dcc594', { pos: [0, 0.045, 0] }); K.D.cyl(R - 0.5, R - 0.5, 0.05, 40, '#e8d4a6', { pos: [0, 0.055, 0] });
  for (let i = 0; i < 30; i++) { const a = rnd(i, 3) * 6.28, r = Math.sqrt(rnd(i, 4)) * (R - 1); K.D.box(0.5 + rnd(i) * 0.6, 0.012, 0.05, '#d0b880', { pos: [Math.sin(a) * r, 0.085, Math.cos(a) * r], rot: [0, rnd(i, 5) * 3, 0] }); }
  const n = 34; for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2; if (Math.abs(((a + PI) % (PI * 2)) - PI) < 0.3) continue; const x = Math.sin(a) * R, z = Math.cos(a) * R; if (lv === 1) P.rock(0.24 + rnd(i, 8) * 0.12, x, 0.08, z, [1.2, 0.7, 1], 60 + i); else P.tbox(lv > 2 ? '#cfcbbd' : '#b4b0a4', BAND.stone, 2.6, 1.32, 0.26, 0.4, x, 0.13, z, [0, a, 0], { vt: [0, 0.5] }); }
  // 무기 걸이 둘
  for (const s of [-1, 1]) { const Q = sub(P, s * 4.4, 0, -4.6, -s * 0.72); for (const x of [-1, 1]) Q.box(C.wood, 0.12, 1.5, 0.12, x, 0.75, 0).box(C.wood, 0.12, 0.1, 0.8, x, 0.05, 0); Q.box(C.wood, 2.2, 0.1, 0.1, 0, 1.36, 0).box(C.wood, 2.2, 0.1, 0.1, 0, 0.5, 0); for (let i = 0; i < 6; i++) { const x = -0.8 + i * 0.32, l = i % 2 ? 2.2 : 1.7; Q.tube(i % 2 ? '#8a5a3a' : '#5a3a2c', [x, 0.05, 0.22], [x + 0.02, l, -0.02], 0.028, 0.026, 6); if (i % 2) Q.cone('#c8d0da', 0.07, 0.32, 5, x + 0.02, l + 0.14, -0.03).orb('#c4302c', 0.07, x + 0.02, l - 0.04, -0.03, [1, 1.3, 1], 6, 4); else Q.det('#c8d0da', 0.09, 0.8, 0.03, x + 0.01, l - 0.1, 0.0, [-0.12, 0, 0]); } }
  // 과녁과 기둥
  for (const s of lv > 1 ? [-1, 1] : [1]) { const Q = sub(P, s * 2.2, 0, -5.7, 0); for (const x of [-0.5, 0.5]) Q.tube(C.wood, [x, 0, -0.3], [x * 0.5, 1.9, 0], 0.05, 0.04, 6); for (const [r, c, z] of [[0.66, '#e8d8b0', 0.02], [0.5, '#c4402f', 0.05], [0.33, '#f7f0de', 0.08], [0.15, '#c4402f', 0.11]]) Q.cyl(c, r, r, 0.08, 18, 0, 1.3, z, [PI / 2, 0, 0]); for (let i = 0; i < 3; i++) Q.tube('#caa36a', [(i - 1) * 0.16, 1.3 + i * 0.12, 0.1], [(i - 1) * 0.2, 1.36 + i * 0.12, 0.72], 0.014, 0.014, 4).det('#f4ecd8', 0.09, 0.09, 0.14, (i - 1) * 0.2, 1.36 + i * 0.12, 0.7); }
  if (lv > 2) { for (const s of [-1, 1]) { P.cyl('#a63f2f', 0.16, 0.18, 4.4, 8, s * 2.3, 2.2, R - 0.1); P.cyl(C.stone, 0.3, 0.34, 0.3, 8, s * 2.3, 0.15, R - 0.1); paperLamp(P, s * 2.3, 2.7, R + 0.24, '#ffb070', '#e8503a', 0.17); } P.tbox('#ffffff', BAND.dan, 4, 5.4, 0.34, 0.26, 0, 4.0, R - 0.1).box('#a63f2f', 5.8, 0.16, 0.3, 0, 4.42, R - 0.1); plaque(P, '연무장', 0, 3.55, R - 0.02, 1.9, 0.6, '#1f2a3c', C.gold, 0.06); }
}

// ---------------------------------------------------------------- 망루
function tower(K, lv) {
  const P = new Part(K), S = T[lv], H = [0, 4.0, 4.4, 4.8][lv], w = 1.25;
  if (lv > 1) { P.wall(S.base, 2.6, 3.0, lv > 2 ? 1.5 : 0.8, 3.0, 0, 0, 0); P.box('#cfcbbd', 3.12, 0.1, 3.12, 0, lv > 2 ? 1.54 : 0.84, 0); }
  for (const x of [-1, 1]) for (const z of [-1, 1]) P.tube(lv > 2 ? S.post : '#8a5e3c', [x * 1.35, 0, z * 1.35], [x * w, H + 2.2, z * w], 0.15, 0.12, 7);
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]].map((p, i, A) => [p, A[(i + 1) % 4]])) { P.tube(C.wood, [a[0] * 1.32, 0.9, a[1] * 1.32], [b[0] * 1.26, H - 0.4, b[1] * 1.26], 0.055, 0.055, 5); P.tube(C.wood, [b[0] * 1.32, 0.9, b[1] * 1.32], [a[0] * 1.26, H - 0.4, a[1] * 1.26], 0.055, 0.055, 5); }
  planks(P, C.woodL, 3.3, 0.14, 3.3, 0, H, 0, 8); for (const s of [-1, 1]) { P.log(C.wood, 0.1, 3.5, 0, H - 0.16, s * 1.3); }
  for (const s of [-1, 1]) { P.tbox(lv > 2 ? '#a63f2f' : '#a27850', BAND.board, 2.6, 3.1, 0.8, 0.09, 0, H + 0.48, s * 1.52, null, { faces: 'all' }).tbox(lv > 2 ? '#a63f2f' : '#a27850', BAND.board, 2.6, 0.09, 0.8, 3.1, s * 1.52, H + 0.48, 0, null, { faces: 'all' }); P.box(S.beam, 3.24, 0.1, 0.16, 0, H + 0.92, s * 1.52).box(S.beam, 0.16, 0.1, 3.24, s * 1.52, H + 0.92, 0); }
  for (const x of [-0.26, 0.26]) P.tube(C.woodL, [x, 0, 2.2], [x, H + 0.1, 1.62], 0.05, 0.05, 6); for (let i = 0; i < 9; i++) P.det(C.wood, 0.56, 0.06, 0.06, 0, 0.36 + i * 0.43, 2.16 - i * 0.056);
  // 작은 종과 화살통
  P.B.lathe([[0.001, 0.3], [0.1, 0.28], [0.15, 0.12], [0.2, 0]], 10, '#a88a3a', { pos: P.p(0.8, H + 1.5, 1.1), color2: '#e0c060' }); P.cyl('#7a4a34', 0.13, 0.11, 0.5, 8, -0.9, H + 0.34, 0.9); for (let i = 0; i < 5; i++) P.det('#f4ecd8', 0.05, 0.12, 0.05, -0.96 + (i % 3) * 0.06, H + 0.72, 0.86 + (i >> 1) * 0.05);
  if (lv === 1) gable(K, { a: 1.9, b: 1.8, y0: H + 2.1, rise: 1.0, color: '#8d8374', color2: '#beb4a0', under: C.woodL, edge: C.wood, rake: C.wood, ridge: 'log', sag: 0.08 }); else { roof(K, lv, { a: 2.05, b: 2.05, y0: H + 2.15, rise: 1.35, sx: 6, sz: 6, finial: 0.13, finialColor: lv > 2 ? C.gold : C.ridge }); paperLamp(P, 0, H + 1.55, 0, '#ffd27a', '#ffb24a', 0.17); }
}

// ---------------------------------------------------------------- 서낭당: 돌무더기에서 작은 당집으로
function shrine(K, lv) {
  const P = new Part(K), cl = ['#d8402e', '#3a6ad0', '#f6d040', '#fbf6ea', '#34a870'];
  if (lv < 3) { for (let r = 0, i = 0; r < 5; r++) for (let j = 0; j < 9 - r * 2; j++, i++) { const a = (j / (9 - r * 2)) * PI * 2 + r, q = 1.15 - r * 0.24; P.rock(0.36 - r * 0.03, Math.sin(a) * q - (lv > 1 ? 0.6 : 0), 0.16 + r * 0.3, Math.cos(a) * q + (lv > 1 ? 0.35 : 0), [1.15, 0.8, 1], 80 + i, '#8d8a7e', '#c4c0b2'); } }
  // 오색 천을 두른 솟대
  const top = lv > 1 ? 3.6 : 3.2, px = lv > 2 ? -1.35 : lv > 1 ? -0.6 : 0, pz = lv > 2 ? 1.2 : lv > 1 ? 0.35 : 0; P.tube('#8a6a4e', [px, 0, pz], [px, top, pz], 0.075, 0.05, 7); P.orb('#7a5a40', 0.13, px, top + 0.08, pz, [0.8, 0.8, 1.7], 8, 5).cone('#7a5a40', 0.05, 0.2, 5, px, top + 0.2, pz + 0.24, [1.0, 0, 0]);
  for (let i = 0; i < 5; i++) { const a = i * 1.257; cloth(P, [px, top - 0.35, pz], [px + Math.sin(a) * 0.16, top - 0.35, pz + Math.cos(a) * 0.16], 1.3 + rnd(i) * 0.5, cl[i], 0.3, { nx: 2, ny: 6 }); }
  if (lv > 1) {
    const S = T[lv], W = lv > 2 ? 2.4 : 1.6, D = lv > 2 ? 1.8 : 1.3, h = lv > 2 ? 2.1 : 1.6, y0 = lv > 2 ? 0.6 : 0.34, x = lv > 2 ? 0 : 0.75, z = -0.55, Q = sub(P, x, 0, z);
    podium(Q, W + 0.6, y0, D + 0.6, 0, 0, S.base); posts(Q, lv, [-W / 2, W / 2], [D / 2, -D / 2], y0, h, 0.09); Q.box(S.wall, W, h, 0.1, 0, y0 + h / 2, -D / 2); for (const s of [-1, 1]) Q.box(S.wall, 0.1, h, D, s * W / 2, y0 + h / 2, 0); planks(Q, C.woodL, W, 0.08, D, 0, y0 + 0.08, 0, 4);
    // 작은 나무 범과 촛불
    const q = lv > 2 ? 0.8 : 0.55; for (const [r, a, b, c, sc] of [[0.26, 0, 0.3, -0.1, [1, 1, 1.2]], [0.22, 0, 0.62, 0.05, [1.05, 0.95, 1]], [0.07, -0.15, 0.82, 0, [1, 1, 0.6]], [0.07, 0.15, 0.82, 0, [1, 1, 0.6]]]) Q.orb('#d88a34', r * q * 1.5, a * q * 1.5, y0 + 0.12 + b * q * 1.5, -0.2 + c * q * 1.5, sc, 9, 6, { color2: '#f0b45a' }); for (let i = 0; i < 3; i++) Q.det('#2c211c', 0.2 * q, 0.03, 0.04, 0, y0 + 0.12 + (1.05 + i * 0.09) * q, -0.2 + (0.4 - i * 0.05) * q); for (const s of [-1, 1]) Q.det('#2c211c', 0.05 * q, 0.07 * q, 0.03, s * 0.13 * q, y0 + 0.12 + 0.95 * q, -0.2 + 0.41 * q);
    for (const s of [-1, 1]) { Q.cyl('#fbf6ea', 0.03, 0.035, 0.24, 7, s * W * 0.34, y0 + 0.26, D * 0.3); K.Lm.cone(0.04, 0.13, 6, '#ffb23a', { pos: Q.p(s * W * 0.34, y0 + 0.46, D * 0.3), color2: '#fff0a0' }); }
    beams(Q, lv, W, D, y0 + h - 0.08, 0); roof(K, lv, { x, z, a: W / 2 + 0.75, b: D / 2 + 0.7, y0: y0 + h, rise: lv > 2 ? 1.15 : 0.85, sx: 6, sz: 5, lift: 0.3, hipR: 0.07, ridgeR: 0.11 }); if (lv > 2) { plaque(Q, '서낭당', 0, y0 + h - 0.12, D / 2 + 0.26, 1.2, 0.4, '#1f2a3c', C.gold, 0.1); stoneTiger(sub(P, 1.35, 0, 1.15, 0.2), 0.62); for (const s of [-1, 1]) paperLamp(Q, s * (W / 2 + 0.3), y0 + h - 0.5, D / 2 + 0.3, '#ffd27a', '#ffb24a', 0.12); }
  }
}

// ---------------------------------------------------------------- 목책과 정문
function fence(K, lv) {
  const P = new Part(K), S = T[lv], step = lv === 1 ? 0.62 : 0.56, n = Math.round((RING_R * PI * 2) / step); let prev = null;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * PI * 2, x = Math.sin(a) * RING_R, z = Math.cos(a) * RING_R, k = rnd(i, 31), gap = inGap(x, z, 3.0); if (gap) { prev = null; continue; }
    const h = (lv === 1 ? 1.9 : 2.3) + k * 0.4, r = lv === 1 ? 0.13 : 0.19, y = lv > 2 ? 0.7 : 0, c = ['#94683f', '#a97c50', '#85593a'][Math.floor(k * 3)];
    P.B.tube([x, y - 0.2, z], [x + (k - 0.5) * 0.08, y + h, z], r, r * 0.92, 6, c); P.B.cone(r * 0.94, 0.42, 6, shade(c, 0.16), { pos: [x + (k - 0.5) * 0.08, y + h + 0.2, z] });
    if (prev && i % 2 === 0) { for (const yy of [0.7, 1.5]) P.K.D.tube([prev[0], y + yy, prev[1]], [x, y + yy, z], lv === 1 ? 0.035 : 0.075, lv === 1 ? 0.035 : 0.075, 4, lv === 1 ? C.rope : C.woodD, { open: true }); if (lv > 2) { const mx = (prev[0] + x) / 2, mz = (prev[1] + z) / 2; P.tbox(i % 4 ? '#a9a598' : '#b9b5a7', BAND.stone, 2.8, step * 2 + 0.06, 0.78, 0.72, mx, 0.36, mz, [0, a - step / RING_R, 0]); } }
    if (!prev || i % 2 === 0) prev = [x, z];
    if (lv > 1 && i % 18 === 9) { const ix = -Math.sin(a) * 0.5, iz = -Math.cos(a) * 0.5; paperLamp(new Part(K, x + ix, 0, z + iz, a), 0, y + 1.9, 0, '#ffd27a', '#ffb24a', 0.15); P.det(C.woodD, 0.08, 0.08, 0.6, x + ix * 0.5, y + 2.28, z + iz * 0.5, [0, a, 0]); }
  }
  void S;
}
// 길목마다 선 문설주. 문짝은 따로 여닫는다(gv/scene.js)
function gatePosts(K, lv) {
  const P = new Part(K);
  for (const k of ['w', 'e', 'n']) { const [gx, gz, r] = LANES[k].gate, a = Math.atan2(gx, gz), Q = new Part(K, Math.sin(a) * RING_R, 0, Math.cos(a) * RING_R, a); void r;
    for (const s of [-1, 1]) { Q.cyl(lv > 2 ? '#a63f2f' : '#85593a', 0.26, 0.3, 3.5, 9, s * 2.95, 1.75, 0); Q.cone(lv > 2 ? C.gold : '#b98a58', 0.28, 0.5, 9, s * 2.95, 3.74, 0); if (lv > 1) { Q.wall('#b0ac9f', 2.4, 1.0, lv > 2 ? 1.2 : 0.7, 1.0, s * 2.95, 0, 0); paperLamp(Q, s * 2.5, 2.5, -0.46, '#ffb070', '#e8503a', 0.16); } }
    Q.log(lv > 2 ? '#a63f2f' : C.wood, 0.16, 6.6, 0, 3.3, 0); if (lv > 2) Q.tbox('#ffffff', BAND.dan, 4, 5.6, 0.32, 0.2, 0, 2.94, 0); for (let i = 0; i < 9; i++) Q.det(C.rope, 0.05, 0.3 + (i % 2) * 0.12, 0.05, -2.4 + i * 0.6, lv > 2 ? 2.62 : 2.98, 0.02); }
}
function southGate(K, lv, name) {
  const P = new Part(K, 0, 0, 33), S = T[Math.max(1, lv)];
  if (!lv) { for (const s of [-1, 1]) { P.tube('#8a6a4e', [s * 2.7, 0, 0], [s * 2.7, 3.4, 0], 0.13, 0.1, 7); P.orb('#7a5a40', 0.18, s * 2.7, 3.5, 0, [0.8, 0.8, 1.7], 8, 5); } P.tube(C.rope, [-2.7, 3.0, 0], [0, 2.62, 0], 0.05, 0.05, 6).tube(C.rope, [0, 2.62, 0], [2.7, 3.0, 0], 0.05, 0.05, 6); for (let i = 0; i < 9; i++) P.det('#fbf6ea', 0.12, 0.34, 0.02, -2.2 + i * 0.55, 2.56 + Math.abs(i - 4) * 0.075, 0); return; }
  const w = 3.1, H = [0, 3.7, 4.2, 4.6][lv];
  for (const s of [-1, 1]) { for (const z of lv > 1 ? [-1.0, 1.0] : [0]) { if (lv > 1) P.cyl(S.base, 0.42, 0.46, 0.5, 9, s * w, 0.25, z); P.cyl(S.post, 0.24, 0.27, H, 9, s * w, H / 2, z); } if (lv > 1) P.wall(S.base, 2.8, 1.7, 1.3, 2.2, s * (w + 1.2), 0, 0).box('#cfcbbd', 1.86, 0.1, 2.36, s * (w + 1.2), 1.34, 0); }
  if (lv === 1) { P.log(C.wood, 0.2, 7.6, 0, H - 0.1, 0).log(C.wood, 0.15, 7.0, 0, H - 0.62, 0); for (const s of [-1, 1]) P.cone('#b98a58', 0.26, 0.5, 9, s * w, H + 0.24, 0); for (let i = 0; i < 5; i++) strung(P, -2.2 + i * 1.0, H - 0.98, 0.1, 2, 0.3, ['#c0462e', '#f0e6d0'], 0.1, 0.2); }
  else { P.tbox(lv > 2 ? '#ffffff' : S.beam, lv > 2 ? BAND.dan : BAND.wood, 4.4, w * 2 + 0.8, 0.44, 0.34, 0, H - 0.3, 1.0).tbox(lv > 2 ? '#ffffff' : S.beam, lv > 2 ? BAND.dan : BAND.wood, 4.4, w * 2 + 0.8, 0.44, 0.34, 0, H - 0.3, -1.0); P.box(S.post, w * 2 + 1.2, 0.18, 2.7, 0, H + 0.02, 0); const o = { a: w + 1.7, b: 2.3, y0: H + 0.1, rise: 1.7, z: 33 }; roof(K, lv, o); if (lv > 2) { const y2 = H + 1.5; P.box(S.wall, 3.6, 0.9, 1.2, 0, y2 + 0.4, 0); for (const x of [-1.8, -0.6, 0.6, 1.8]) for (const z of [-0.6, 0.6]) P.box(S.post, 0.16, 0.9, 0.16, x, y2 + 0.4, z); roof(K, 3, { a: 2.9, b: 1.6, y0: y2 + 0.85, rise: 1.1, z: 33, lift: 0.55 }); } for (const s of [-1, 1]) for (const z of [1.4, -1.4]) paperLamp(P, s * (w - 0.5), H - 1.0, z, '#ffb070', '#e8503a', 0.2);
    if (lv > 2) for (const s of [-1, 1]) stoneTiger(sub(P, s * (w + 1.2), 1.38, 0.2, 0), 0.85); }
  if (has(name)) for (const s of [1, -1]) plaque(sub(P, 0, 0, 0, s > 0 ? 0 : PI), name, 0, H - (lv > 1 ? 0.85 : 0.36), lv > 1 ? 1.24 : 0.24, Math.min(3.6, 0.68 * [...name].length + 0.2), 0.74, lv > 1 ? '#1f2a3c' : '#5a3f2c', lv > 1 ? C.gold : '#f6e8c4', 0.08);
}

// ---------------------------------------------------------------- 짓는 중: 새끼줄 두른 터 → 기단 → 기둥과 보 → 서까래와 비계
function frame(K, id, was, k) {
  const B = BLD[id], P = new Part(K), hw = B.box ? B.box[0] : id === 'yard' ? 6.5 : id === 'tower' ? 1.7 : 3, hd = B.box ? B.box[1] : id === 'yard' ? 6.5 : id === 'tower' ? 1.7 : 1.5, wood = '#c89a68', w2 = '#a87848';
  const rope = (x0, z0, x1, z1) => { P.tube(C.rope, [x0, 0.6, z0], [(x0 + x1) / 2, 0.48, (z0 + z1) / 2], 0.022, 0.022, 4).tube(C.rope, [(x0 + x1) / 2, 0.48, (z0 + z1) / 2], [x1, 0.6, z1], 0.022, 0.022, 4); for (let i = 1; i < 6; i++) P.det('#fbf6ea', 0.09, 0.2, 0.02, x0 + ((x1 - x0) * i) / 6, 0.42, z0 + ((z1 - z0) * i) / 6, [0, z0 === z1 ? 0 : PI / 2, 0]); };
  const X = hw + 0.25, Z = hd + 0.25; for (const [x, z] of [[-X, -Z], [X, -Z], [X, Z], [-X, Z]]) P.tube(wood, [x, 0, z], [x, 0.85, z], 0.05, 0.04, 6); rope(-X, -Z, X, -Z); rope(X, -Z, X, Z); rope(-X, Z, -1.4, Z); rope(1.4, Z, X, Z); rope(-X, -Z, -X, Z);
  if (was) {      // 고쳐 짓는 중: 둘레에 비계
    if (k > 0.2) { const H = id === 'tower' ? 5 : 3.4; for (const s of [-1, 1]) for (const x of [-hw * 0.9, -hw * 0.3, hw * 0.3, hw * 0.9]) P.tube('#b8a45c', [x, 0, s * (hd + 0.1)], [x, H, s * (hd + 0.1)], 0.045, 0.04, 6); for (const s of [-1, 1]) for (const y of [1.5, H - 0.2]) P.log('#c9b870', 0.04, hw * 2, 0, y, s * (hd + 0.1), 0, 6); planks(P, wood, hw * 1.8, 0.06, 0.6, 0, 1.56, hd - 0.1, 2); }
    return;
  }
  const w = hw * 0.8, d = hd * 0.72;
  if (k >= 0.2) for (let i = 0; i < 18; i++) { const a = rnd(i, 71), e = i % 4, x = e < 2 ? (a * 2 - 1) * w : (e === 2 ? -1 : 1) * w, z = e < 2 ? (e ? 1 : -1) * d : (a * 2 - 1) * d; P.rock(0.3, x, 0.12, z, [1.2, 0.7, 1], 100 + i); }
  if (k >= 0.3) P.box('#c9b48a', w * 2, 0.18, d * 2, 0, 0.09, 0);
  if (k >= 0.45) { const xs = [-w, -w / 3, w / 3, w], n = Math.ceil(((Math.min(k, 0.7) - 0.45) / 0.25) * 8 + 0.01); let i = 0; for (const z of [d, -d]) for (const x of xs) if (i++ < Math.max(2, n)) { P.cyl(wood, 0.13, 0.14, 2.6, 8, x, 1.4, z); P.cyl('#a9a598', 0.22, 0.24, 0.16, 8, x, 0.22, z); } }
  if (k >= 0.68) { for (const z of [d, -d]) P.box(w2, w * 2 + 0.4, 0.2, 0.2, 0, 2.7, z); for (const x of [-w, w]) P.box(w2, 0.2, 0.2, d * 2 + 0.4, x, 2.7, 0); }
  if (k >= 0.82) { const y = 4.1; P.log(w2, 0.12, w * 1.5, 0, y, 0); const n = 9; for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const x = -w + (i * 2 * w) / (n - 1); P.tube(wood, [x * 0.76, y + 0.04, 0], [x * 1.08, 2.6, s * (d + 0.6)], 0.045, 0.045, 5); } for (const x of [-w, w]) P.tube(wood, [x, 1.5, 0], [x * 0.76, y, 0], 0.1, 0.1, 6); }
  // 모탕과 연장
  P.log('#a5724a', 0.17, 1.6, -hw * 0.4, 0.42, hd + 0.0, 0.2); for (const s of [-1, 1]) P.box(C.wood, 0.1, 0.34, 0.5, -hw * 0.4 + s * 0.5, 0.17, hd); P.tube(C.woodL, [-hw * 0.4, 0.58, hd], [-hw * 0.4 + 0.5, 0.9, hd + 0.1], 0.028, 0.028, 5).box('#8a93a4', 0.06, 0.14, 0.2, -hw * 0.4 + 0.02, 0.6, hd);
}
// 모은 재료 더미(짓는 자리 앞). got: { w, s, f } 가 모인 몫 0~1
function heaps(P, on) {
  const q = (k) => Math.min(1, on.got[k] / on.need[k]);
  const n = Math.round(q('w') * 15); for (let r = 0, i = 0; r < 5 && i < n; r++) for (let j = 0; j < 5 - r && i < n; j++, i++) P.log(i % 2 ? '#a5724a' : '#94633c', 0.15, 2.5, 0, 0.16 + r * 0.26, -0.6 + j * 0.31 + r * 0.155, 0, 7); for (const s of [-1, 1]) P.box('#6c452b', 0.1, 0.9, 0.1, s * 0.8, 0.45, -0.85).box('#6c452b', 0.1, 0.9, 0.1, s * 0.8, 0.45, 0.85);
  const m = Math.round(q('s') * 16); for (let i = 0; i < m; i++) { const r = i < 8 ? 0 : i < 13 ? 1 : 2, a = i * 2.4, d = [0.72, 0.42, 0.12][r]; P.rock(0.3 - r * 0.02, 2.5 + Math.sin(a) * d, 0.16 + r * 0.32, Math.cos(a) * d, [1.1, 0.85, 1], 140 + i, '#8d8a7e', '#c0bcae'); } if (q('s') > 0.5) for (let i = 0; i < 5; i++) P.box('#8a93a4', 0.42, 0.1, 0.2, 2.3 + (i % 2) * 0.3, 0.06 + (i >> 1) * 0.11, 1.0, [0, i * 0.1, 0]);
  const f = Math.round(q('f') * 7); for (let i = 0; i < f; i++) sack(P, -2.6 + (i % 3) * 0.6 - (i > 2 ? 0.3 : 0) + (i > 5 ? 0.1 : 0) * 1, i > 5 ? 0.86 : i > 2 ? 0.44 : 0, (i % 2) * 0.22, 1, ['#d8c094', '#c9ae7e', '#e0cba2'][i % 3]);
}

// ---------------------------------------------------------------- 마당의 살림: 마을의 급이 오르면 늘어난다
function drumStand(P) {
  for (const s of [-1, 1]) P.box('#7a3a2c', 0.14, 1.5, 0.9, s * 0.86, 0.75, 0).box('#7a3a2c', 0.18, 0.12, 1.2, s * 0.86, 0.06, 0).orb(C.gold, 0.1, s * 0.86, 1.58, 0, null, 7, 5); P.box('#7a3a2c', 1.8, 0.12, 0.14, 0, 0.42, 0);
  P.cyl('#a8372a', 0.74, 0.74, 0.86, 20, 0, 1.12, 0, [PI / 2, 0, 0], { color2: '#c4483a' }).cyl('#8f2d25', 0.8, 0.8, 0.5, 20, 0, 1.12, 0, [PI / 2, 0, 0], { color2: '#b84234' }); for (const s of [-1, 1]) { P.cyl('#f0dfb8', 0.7, 0.7, 0.05, 20, 0, 1.12, s * 0.45, [PI / 2, 0, 0]); for (let i = 0; i < 14; i++) { const a = (i / 14) * PI * 2; P.K.D.orb(0.045, '#e0b04a', { pos: P.p(Math.sin(a) * 0.72, 1.12 + Math.cos(a) * 0.72, s * 0.42) }, 5, 4); } }
  P.det('#c4402f', 0.3, 0.3, 0.02, 0, 1.12, 0.485, [0, 0, PI / 4]).det('#3a66c0', 0.14, 0.14, 0.03, 0, 1.12, 0.49, [0, 0, PI / 4]); for (const s of [-1, 1]) P.tube(C.woodL, [s * 0.5, 0.52, 0.2], [s * 0.2, 0.52, 0.2], 0.03, 0.03, 6).orb('#f0dfb8', 0.075, s * 0.16, 0.52, 0.2, null, 7, 5);
}
function lampPost(P, c = ['#ffd27a', '#ffb24a'], h = 2.7) { P.cyl('#5a4032', 0.05, 0.07, h, 7, 0, h / 2, 0).box('#5a4032', 0.6, 0.06, 0.06, 0.24, h - 0.06, 0); paperLamp(P, 0.5, h - 0.5, 0, c[0], c[1], 0.17); }
function paving(K, lv) {
  const D = K.D, slab = (x, z, w, d, a, i) => D.box(w, 0.07, d, ['#c4c0b2', '#b6b2a4', '#d0ccbe'][Math.floor(rnd(i, 51) * 3)], { pos: [x, 0.03 + rnd(i, 52) * 0.02, z], rot: [0, a, 0] }); let i = 0;
  for (let z = 6; z < 32; z += lv > 2 ? 1.06 : 1.5) for (const x of lv > 2 ? [-1.45, 0, 1.45] : [-0.5 + rnd(i, 53)]) slab(x + (lv > 2 ? 0 : (rnd(i, 54) - 0.5) * 0.7), z, lv > 2 ? 1.38 : 1.3, lv > 2 ? 0.98 : 0.95, lv > 2 ? 0 : (rnd(i, 55) - 0.5) * 0.6, i++);
  for (let z = -15.4; z < -5; z += lv > 2 ? 1.06 : 1.5) for (const x of lv > 2 ? [-1.45, 0, 1.45] : [0]) slab(x, z, 1.36, 0.96, lv > 2 ? 0 : (rnd(i, 55) - 0.5) * 0.6, i++);
  for (const [r, n] of lv > 2 ? [[4.6, 26], [5.75, 32]] : [[5, 18]]) for (let j = 0; j < n; j++) { const a = (j / n) * PI * 2; slab(Math.sin(a) * r, Math.cos(a) * r, (r * PI * 2) / n - 0.07, 0.98, a, i++); }
  for (const s of [-1, 1]) for (let x = 7; x < 19; x += lv > 2 ? 1.2 : 1.6) slab(s * x, 1.4 + (lv > 2 ? 0 : (rnd(i, 56) - 0.5) * 0.6), 1.05, lv > 2 ? 1.8 : 1.0, lv > 2 ? 0 : rnd(i, 57) * 0.5, i++);
}
function boardAt(K, x, z, r) { const Q = new Part(K, x, 0, z, r);  for (const s of [1, -1]) Q.box(C.woodD, 0.14, 2.3, 0.14, s * 1.05, 1.15, 0); Q.tbox(C.woodL, BAND.board, 3, 2.1, 1.15, 0.08, 0, 1.35, 0, null, { faces: 'all' }); for (const [x, y, w, h, r, c] of [[-0.62, 1.45, 0.52, 0.68, 0.04, '#fbf4de'], [0.02, 1.36, 0.46, 0.6, -0.05, '#f4e6c0'], [0.62, 1.5, 0.48, 0.5, 0.03, '#fbf4de'], [0.6, 1.0, 0.5, 0.3, -0.03, '#f0d8d0']]) { Q.det(c, w, h, 0.02, x, y, 0.055, [0, 0, r]); for (let i = 0; i < 3; i++) Q.det('#5a4a40', w * 0.66, 0.03, 0.012, x, y + h * (0.24 - i * 0.22), 0.07, [0, 0, r]); } Q.box('#8f7457', 2.7, 0.07, 0.62, 0, 2.42, 0.22, [0.5, 0, 0]).box('#7c6248', 2.7, 0.07, 0.62, 0, 2.42, -0.22, [-0.5, 0, 0]);  }
function yardStakes(K) { const P = new Part(K); for (let i = 0; i < 40; i++) { const a = (i / 40) * PI * 2, x = Math.sin(a) * RING_R, z = Math.cos(a) * RING_R; if (inGap(x, z, 3)) continue; P.tube('#a5835a', [x, 0, z], [x, 1.0, z], 0.06, 0.05, 5); const b = ((i + 1) / 40) * PI * 2, x2 = Math.sin(b) * RING_R, z2 = Math.cos(b) * RING_R; if (!inGap(x2, z2, 3)) { const m = [(x + x2) / 2, 0.62, (z + z2) / 2]; P.tube(C.rope, [x, 0.86, z], m, 0.025, 0.025, 4).tube(C.rope, m, [x2, 0.86, z2], 0.025, 0.025, 4); P.det('#fbf6ea', 0.1, 0.24, 0.02, m[0], 0.5, m[2], [0, a, 0]); } } }
function yardOf(K, V) {
  const P = new Part(K), lv = levelOf(V, 'hall'), at = (x, z, r, f) => f(new Part(K, x, 0, z, r));
  // 당산나무를 두른 돌단과 금줄
  const n = 20; for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2; if (lv > 1) P.tbox(lv > 2 ? '#cfcbbd' : '#b4b0a4', BAND.stone, 2.4, 0.92, 0.42, 0.4, Math.sin(a) * 2.7, 0.21, Math.cos(a) * 2.7, [0, a, 0], { vt: [0, 0.7] }); else P.rock(0.28 + rnd(i, 9) * 0.1, Math.sin(a) * 2.6, 0.1, Math.cos(a) * 2.6, [1.2, 0.8, 1], 200 + i); }
  drumStand(new Part(K, 5.2, 0, 4.6, -0.6 + PI)); drumStandMat(P);
  boardAt(K, BOARD.x, BOARD.z, 0.5);
  if (!lv && !levelOf(V, 'fence')) yardStakes(K);
  if (lv > 1) paving(K, lv);
  // 길가의 등
  if (lv) { const L = lv > 2 ? [10, 15.5, 21, 26.5] : lv > 1 ? [11, 19, 27] : [13, 25]; for (const z of L) for (const s of [-1, 1]) at(s * 2.9, z, s > 0 ? PI : 0, (Q) => (lv > 2 ? lampPost(Q, ['#ffb070', '#e8503a'], 3) : lampPost(Q))); }
  // 꽃밭과 장독, 평상
  if (lv > 1) for (const [x, z] of [[-6.4, -14.6], [6.4, -14.6], [-9.2, 17], [9.2, 21.5]]) at(x, z, 0, (Q) => { for (let i = 0; i < 9; i++) Q.rock(0.16, Math.sin(i * 0.7) * 1.1, 0.06, Math.cos(i * 0.7) * 0.8, [1, 0.8, 1], 240 + i); for (let i = 0; i < 26; i++) { const a = i * 2.4, r = Math.sqrt(i / 26), c = ['#e8788e', '#f6d04a', '#ffffff', '#b884d8'][i % 4]; Q.det('#5f9e48', 0.03, 0.3, 0.03, Math.sin(a) * r * 0.95, 0.15, Math.cos(a) * r * 0.65); Q.K.D.orb(0.08, c, { pos: Q.p(Math.sin(a) * r * 0.95, 0.33 + rnd(i) * 0.1, Math.cos(a) * r * 0.65), scale: [1, 0.6, 1] }, 6, 4); } });
  if (lv) at(-10.5, -25.5, 0.3, (Q) => { for (const [x, z, r] of [[-1, 0, 0.36], [-0.2, 0.1, 0.42], [0.7, 0, 0.38], [-0.6, 0.8, 0.3], [0.2, 0.9, 0.28], [0.9, 0.8, 0.26]]) Q.jar(['#6a4432', '#7e543a', '#5a3a2c'][Math.round(r * 10) % 3], r, x, 0.1, z); Q.tbox('#b4b0a4', BAND.stone, 3, 3.2, 0.12, 2.4, 0, 0.05, 0.4, null, { vt: [0, 0.4], faces: 'all' }); });
}
// 북 앞에 깐 돌
function drumStandMat(P) { P.K.D.cyl(1.7, 1.75, 0.06, 20, '#b6b2a4', { pos: [5.2, 0.03, 4.6] }); P.K.D.cyl(1.5, 1.5, 0.06, 20, '#cac6b8', { pos: [5.2, 0.045, 4.6] }); }

const MAKE = { hall, store, forge, herb, kitchen, yard, tower, shrine };
for (const [k, f] of Object.entries(MAKE)) BUILD['gv_' + k] = (K, v) => f(K, v || 1, { name: '청룡문' });
BUILD.gv_gate = (K, v) => { southGate(K, v || 1, '청룡문'); };

// 따로 지은 것을 돌려 큰 묶음에 넣는다. 천도 함께 돌린다
export function place(K, fn, x, z, yaw = 0, y = 0) {
  const k = kit(); fn(k); const c = Math.cos(yaw), s = Math.sin(yaw), at = (a, b, d) => [x + a * c + d * s, y + b, z - a * s + d * c];
  for (const [a, b] of [[k.B, K.B], [k.D, K.D], [k.Lm, K.Lm], [k.Wn, K.Wn]]) if (!a.empty) b.add(a.build(), null, { pos: [x, y, z], rot: [0, yaw, 0], order: 'YXZ', keepUV: a === k.B || a === k.D });
  if (k.Cl) { const C0 = (K.Cl ||= { pos: [], nor: [], col: [], wave: [], idx: [] }), n = C0.pos.length / 3, q = k.Cl; for (let i = 0; i < q.pos.length; i += 3) { C0.pos.push(...at(q.pos[i], q.pos[i + 1], q.pos[i + 2])); C0.nor.push(q.nor[i] * c + q.nor[i + 2] * s, q.nor[i + 1], -q.nor[i] * s + q.nor[i + 2] * c); } C0.col.push(...q.col); C0.wave.push(...q.wave); for (const i of q.idx) C0.idx.push(i + n); }
  for (const p of k.smoke || []) (K.smoke ||= []).push(at(...p));
}
// 온 마을. V: 마을의 자료(packVil), 반환: THREE.Group(원점 = 빈터 한가운데의 땅). smoke: 연기가 오르는 자리들
export function villageGroup(V) {
  const K = kit();
  for (const id of ['hall', 'store', 'forge', 'herb', 'kitchen', 'yard', 'shrine']) { const lv = levelOf(V, id), [x, z, r] = BLD[id].at; if (lv) place(K, (k) => MAKE[id](k, lv, { name: V.n }), x, z, id === 'yard' ? -PI / 2 : r); }
  const tl = levelOf(V, 'tower'); TOWERS.slice(0, tl).forEach(([x, z]) => place(K, (k) => tower(k, tl), x, z, Math.atan2(-x, -z)));
  const fl = levelOf(V, 'fence'); if (fl) { fence(K, fl); gatePosts(K, fl); } southGate(K, fl, V.n);
  yardOf(K, V); trees(K, levelOf(V, 'hall'));
  const g = makeGroup(finishKit(K), 'gvil'); g.smoke = K.smoke || []; return g;
}
// 짓는 자리 [x, z, 바라보는 쪽, 터의 반깊이]
export function siteAt(V) {
  const id = V.on?.id; if (!id) return null; const [x, z, r] = id === 'tower' ? [...TOWERS[Math.min(2, levelOf(V, id))], Math.atan2(-TOWERS[Math.min(2, levelOf(V, id))][0], -TOWERS[Math.min(2, levelOf(V, id))][1])] : id === 'fence' ? [6.4, 29.6, PI] : id === 'yard' ? [YARD.x, YARD.z, -PI / 2] : BLD[id].at;
  return [x, z, r, BLD[id].box ? BLD[id].box[1] : id === 'yard' ? 7 : id === 'tower' ? 1.7 : 1.5];
}
// 지경돌을 놓고 터를 다지는 자리: 짓는 곳 앞마당
export function beatSpot(V) { const s = siteAt(V); if (!s) return null; const d = s[3] + 4.6; return [s[0] + Math.sin(s[2]) * d, s[1] + Math.cos(s[2]) * d]; }
// 짓는 중인 것: 뼈대와 재료 더미
export function siteGroup(V, done) {
  const K = kit(), on = V.on, lv = levelOf(V, on.id), [x, z, r, hd] = siteAt(V);
  place(K, (k) => frame(k, on.id, lv && on.id !== 'tower', done), x, z, r); const c = Math.cos(r), s = Math.sin(r), dx = hd + 1.5, side = (BLD[on.id].box?.[0] || (on.id === 'yard' ? 5 : 2)) + 0.6; heaps(new Part(K, x + s * dx + c * side, 0, z + c * dx - s * side, r), on);
  return makeGroup(finishKit(K), 'gvsite');
}
// 마당 둘레의 나무: 솔과 매화. 급이 오르면 늘어난다
function trees(K, lv) {
  const pine = (x, z, k, n) => { const P = new Part(K, x, 0, z, n); let p = [0, 0, 0]; for (let i = 1; i <= 4; i++) { const q = [Math.sin(i * 1.7 + n) * 0.34 * k, i * 0.95 * k, Math.cos(i * 1.3 + n) * 0.28 * k]; P.tube(i > 2 ? '#a8563a' : '#7a4a36', p, q, (0.2 - i * 0.03) * k, (0.17 - i * 0.03) * k, 7); p = q; } for (const [a, h, r, w] of [[0.4, 2.3, 0.9, 1.0], [2.6, 2.9, 0.8, 0.95], [4.5, 3.3, 0.7, 0.85], [0, 4.1, 0.1, 1.15]]) for (let j = 0; j < 4; j++) P.orb(j % 2 ? '#3f7a4c' : '#357046', (0.62 - j * 0.07) * w * k, (Math.sin(a) * r + Math.sin(j * 2.1) * 0.46 * w) * k, (h + (j % 2) * 0.12) * k, (Math.cos(a) * r + Math.cos(j * 2.1) * 0.4 * w) * k, [1.15, 0.5, 1.05], 9, 6, { color2: '#8cc06a' }); };
  const plum = (x, z, k, n) => { const P = new Part(K, x, 0, z, n); P.tube('#5c4038', [0, 0, 0], [0.12 * k, 1.3 * k, 0], 0.15 * k, 0.1 * k, 7); for (const [a, h, r] of [[0.3, 2.3, 0.9], [2.2, 2.5, 0.8], [4.2, 2.2, 0.95], [5.4, 2.9, 0.4]]) { const q = [Math.sin(a) * r * k, h * k, Math.cos(a) * r * k]; P.tube('#6a4a40', [0.12 * k, 1.25 * k, 0], q, 0.075 * k, 0.035 * k, 6); for (let j = 0; j < 5; j++) P.orb(j % 3 ? '#f6b4c4' : '#fbdbe2', (0.42 - j * 0.03) * k, q[0] + Math.sin(j * 1.3 + a) * 0.42 * k, q[1] + ((j % 3) - 0.6) * 0.2 * k, q[2] + Math.cos(j * 1.3 + a) * 0.42 * k, [1.1, 0.75, 1.1], 9, 6, { color2: '#ffeef2' }); } for (let i = 0; i < 14; i++) K.D.box(0.12, 0.012, 0.09, i % 2 ? '#f6b4c4' : '#fbdbe2', { pos: [x + Math.sin(i * 2.4) * (0.6 + i * 0.13), 0.06, z + Math.cos(i * 2.4) * (0.6 + i * 0.13)], rot: [0, i, 0] }); };
  pine(-29, 3 + 9, 1.05, 0.4); pine(12, 27.5, 1, 2.1); pine(-10.5, 27, 1.15, 3.8); if (lv > 0) { pine(-24.5, -20.5, 1.25, 1.2); plum(9.8, -16.8, 1.15, 0.6); } if (lv > 1) { plum(-9.8, -16.2, 1.2, 2.2); plum(27.5, 2.6 + 4, 1.05, 4); pine(25.5, -18.5, 1.2, 5.1); } if (lv > 2) { plum(-13.2, 19.5, 1.2, 1); plum(12.8, 19.8, 1.2, 3); }
}
// 들판에서 보이는 빈터: 말뚝과 금줄, 정문 앞의 솟대와 알림판
export function lotGroup() {
  const K = kit(), V = { lv: {}, on: null, n: '' }; yardStakes(K); southGate(K, 0, ''); boardAt(K, 5.2, 36.4, -0.35); trees(K, 0); void V;
  return makeGroup(finishKit(K), 'gvlot');
}
export { heaps, frame, lampPost, drumStand };

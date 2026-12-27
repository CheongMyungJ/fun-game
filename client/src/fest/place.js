// 잔치 마당의 모형: 들머리와 청사초롱, 봇짐장수의 차양, 그리고 절기마다의 자리(범종각·윷판·병풍·달집·그네·창포 항아리·강강술래 마당·송편 멍석)
//   자리 하나하나는 server 와 같은 shared/festival.js 의 stalls 차례를 따른다. 움직이는 것(당목·그네·불)은 따로 떼어 move 에 담는다
import * as THREE from 'three';
import { FEST, FESTS } from '@shared/festival.js';
import { SPOT_XY } from '@shared/fest/yut.js';
import { toWorld } from '@shared/nightmarket.js';
import { kit, Part, paperLamp, finishKit, makeGroup, cloth, plaque, podium, addRoof, BAND, C } from '../models/structures.js';
import { rng, shade as shadeRaw } from '../models/util.js';
import { groundAt } from '../engine/terrain.js';
import { lat, mat, pole, ring, lean, lampSpots, RING } from '../nm/place.js';

const PI = Math.PI, TAU = PI * 2, shade = (c, k) => shadeRaw(c, k, 0.5);
const SAEK = ['#e2432e', '#ffd23e', '#4fae5c', '#f7f0de', '#3f7fdc'];
// 그네 방울: 발끝이 38·56·72도에서 닿는 자리(그네 자리 좌표의 높이와 앞쪽 거리)
const L_SWING = 5.5, BELLS = [38, 56, 72].map((a) => [6.5 - L_SWING * Math.cos(a * PI / 180) + 0.1, L_SWING * Math.sin(a * PI / 180) + 0.62]);
export const BELL_AT = { x: -5.4, z: -7.2, r: 0.42 }, SWING_AT = { x: -4.2, z: -10.2, r: Math.PI / 2, h: 6.6 }, SONG_AT = { x: -8.2, z: 4.4, r: 1.75 }, YUT_R = 1.28, HUT = { x: 0.6, z: -10.6 }, DANCE = { x: 0, z: 1.2, r: 3.3 };

// 청사초롱: 위는 푸른 비단, 아래는 붉은 비단
function chorong(P, x, y, z, k = 1) {
  P.det(C.ink, 0.016, 0.24 * k, 0.016, x, y + 0.34 * k, z); P.cyl('#caa052', 0.1 * k, 0.12 * k, 0.03 * k, 8, x, y + 0.22 * k, z); P.cyl('#caa052', 0.12 * k, 0.1 * k, 0.03 * k, 8, x, y - 0.22 * k, z);
  P.K.Lm.cyl(0.115 * k, 0.13 * k, 0.21 * k, 8, '#5a8cff', { pos: P.p(x, y + 0.105 * k, z), color2: '#7aa6ff' }); P.K.Lm.cyl(0.13 * k, 0.115 * k, 0.21 * k, 8, '#ff5a48', { pos: P.p(x, y - 0.105 * k, z), color2: '#ff8a6a' });
  P.det(C.red, 0.026, 0.2 * k, 0.026, x, y - 0.34 * k, z);
}
// 등을 늘어뜨린 줄. 사이사이 색 천을 끼운다
function rope(P, a, b, n, dip, seed, c) {
  const at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - dip * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t], N = 12, L = Math.hypot(b[0] - a[0], b[2] - a[2]), ux = (b[0] - a[0]) / L, uz = (b[2] - a[2]) / L;
  for (let i = 0; i < N; i++) P.B.tube(P.p(...at(i / N)), P.p(...at((i + 1) / N)), 0.013, 0.013, 5, C.rope);
  for (let i = 1; i <= n; i++) { const [x, y, z] = at(i / (n + 1)); if ((i + seed) % 2) chorong(P, x, y - 0.36, z, 0.95); else paperLamp(P, x, y - 0.36, z, c, '#fff0c8', 0.14); }
  for (let i = 0; i <= n; i++) { const [x, y, z] = at((i + 0.5) / (n + 1)), w = 0.13; cloth(P, [x - ux * w, y, z - uz * w], [x + ux * w, y, z + uz * w], 0.42, SAEK[(i + seed) % 5], 0.1, { nx: 1, ny: 2, cut: 0.12, ph: i }); }
}
// 벽에 붓으로 쓴 글 대신 넣는 그림: 점과 원을 천에 입힌 한 장
const disc = (P, c, r, x, y, z, n = 20) => P.K.D.cyl(r, r, 0.014, n, c, { ...P.o(x, y, z, [PI / 2, 0, 0]) });
// 병풍: 여러 폭이 지그재그로 선다. draw(k 폭, Q 그 폭의 자리)
function screen(P, n, w, h, x, z, draw, col = '#fbf4e0', edge = '#7a2f2a') {
  for (let i = 0; i < n; i++) { const q = (i - (n - 1) / 2), yaw = (i % 2 ? 1 : -1) * 0.22, Q = new Part(P.K, ...P.p(x + q * w * 0.975, 0, z + (i % 2 ? 0.02 : -0.02)), P.yaw + yaw); Q.box(edge, w, h, 0.05, 0, h / 2 + 0.05, 0); Q.det(col, w - 0.1, h - 0.16, 0.012, 0, h / 2 + 0.05, 0.028); Q.det('#d8b45a', w - 0.06, 0.02, 0.014, 0, h - 0.0, 0.03); draw?.(i, Q); }
}
// 상: 네 다리 소반
function soban(P, x, z, w, d, h = 0.34, c = '#8a4a2e') { P.box(c, w, 0.05, d, x, h, z); P.det(shade(c, 0.12), w - 0.08, 0.012, d - 0.08, x, h + 0.026, z); for (const s of [1, -1]) for (const t of [1, -1]) P.box(shade(c, -0.12), 0.05, h - 0.02, 0.05, x + s * (w / 2 - 0.07), h / 2 - 0.01, z + t * (d / 2 - 0.07)); }
const bowl = (P, x, y, z, r, inside, c = '#f4f0e6', n = 14) => { P.cyl(c, r, r * 0.6, r * 0.62, n, x, y + r * 0.31, z); P.K.D.cyl(r * 0.86, r * 0.86, 0.012, n, inside, { pos: P.p(x, y + r * 0.63, z) }); if (n > 20) P.K.D.orb(r * 0.8, inside, { pos: P.p(x, y + r * 0.6, z), scale: [1, 0.22, 1] }, n, 8); };

// ---------------------------------------------------------------- 어느 잔치에나 있는 것
const MAKE = {
  gate(P, F) {
    for (const s of [1, -1]) {
      podium(P, 0.8, 0.3, 0.8, s * 2.35, 0); P.cyl(C.red, 0.15, 0.18, 4.2, 12, s * 2.35, 2.1, 0); P.box(C.gold, 0.42, 0.1, 0.42, s * 2.35, 4.2, 0); P.cyl('#2f62b0', 0.158, 0.162, 0.36, 12, s * 2.35, 3.5, 0);
      cloth(P, [s * 2.35 + (s > 0 ? 0.26 : -0.74), 3.86, 0.05], [s * 2.35 + (s > 0 ? 0.74 : -0.26), 3.86, 0.05], 2.3, F.c, 0.18, { ny: 7, cut: 0.2, cols: [F.c, F.c, '#fff6e0', F.c, F.c, F.c] }); chorong(P, s * 1.66, 3.02, 0.06, 1.35);
      // 솔가지 묶음
      for (let i = 0; i < 9; i++) P.cone(i % 2 ? '#3f8a58' : '#56a468', 0.16, 0.62, 6, s * 2.35 + Math.sin(i * 2.4) * 0.16, 4.45 + (i % 3) * 0.13, Math.cos(i * 2.4) * 0.16, [Math.cos(i * 2.4) * 0.8, 0, -Math.sin(i * 2.4) * 0.8]);
    }
    P.tbox('#ffffff', BAND.dan, 1.6, 5.5, 0.3, 0.24, 0, 3.98, 0, null, { faces: 'all' }); P.box(C.red, 5.1, 0.12, 0.16, 0, 3.4, 0); plaque(P, F.name.replaceAll(' ', ''), 0, 3.7, 0.2, 0.52 * F.name.replaceAll(' ', '').length + 0.3, 0.6, '#1f2a44', '#ffe9b0', 0.05);
    for (let i = 0; i < 11; i++) { const x = -1.95 + i * 0.39; cloth(P, [x - 0.17, 3.34, 0.02], [x + 0.17, 3.34, 0.02], 0.5, SAEK[i % 5], 0.07, { nx: 1, ny: 2, cut: 0.15, ph: i * 0.3 }); }
  },
  post(P, F) { pole(P, 0, 0, 3.7, 0.075, '#7a4a34'); P.box('#7a4a34', 0.74, 0.06, 0.07, 0, 3.4, 0); for (let i = 0; i < 4; i++) P.rock(0.17, Math.sin(i * 1.6) * 0.17, 0.06, Math.cos(i * 1.6) * 0.17, [1, 0.7, 1], 60 + i, C.stoneD, C.stone); chorong(P, 0.3, 2.98, 0, 1.15); chorong(P, -0.3, 2.98, 0, 1.15); SAEK.forEach((c, i) => P.cyl(c, 0.088, 0.088, 0.07, 8, 0, 2.1 + i * 0.075, 0)); void F; },
  // 마을마다 세우는 절기 장대
  mast(P, F, f) {
    pole(P, 0, 0, 4.3, 0.08, '#7a4a34'); for (let i = 0; i < 5; i++) P.rock(0.2, Math.sin(i * 1.26) * 0.2, 0.07, Math.cos(i * 1.26) * 0.2, [1, 0.7, 1], 80 + i, C.stoneD, C.stone); SAEK.forEach((c, i) => P.cyl(c, 0.094, 0.094, 0.08, 8, 0, 1.9 + i * 0.085, 0)); P.box('#7a4a34', 0.07, 0.06, 0.86, 0, 3.72, 0.3); P.B.tube(P.p(0, 3.3, 0.02), P.p(0, 3.7, 0.46), 0.025, 0.025, 5, '#7a4a34');
    const flag = (c, k) => cloth(P, [0.08, 4.2, 0], [0.08 + 0.62 * k, 4.2, 0], 1.5 * k, c, 0.2, { ny: 6, cut: 0.26 }), ball = (c, d, r) => { P.det(C.ink, 0.016, 0.26, 0.016, 0, 3.6, 0.62); for (const s of [1, -1]) P.cyl('#caa052', r * 0.36, r * 0.36, 0.04, 12, 0, 3.45 - r + s * r * 0.97, 0.62); P.K.Lm.orb(r, c, { pos: P.p(0, 3.45 - r, 0.62), color2: d }, 18, 13); P.det(C.red, 0.03, 0.34, 0.03, 0, 3.27 - r * 2, 0.62); };
    if (f === 'hae') { ball('#ff8a3a', '#ffd06a', 0.34); flag('#e2432e', 1); for (let i = 0; i < 7; i++) P.cone(i % 2 ? '#3f8a58' : '#56a468', 0.15, 0.6, 6, Math.sin(i * 2.4) * 0.15, 4.4 + (i % 3) * 0.12, Math.cos(i * 2.4) * 0.15, [Math.cos(i * 2.4) * 0.8, 0, -Math.sin(i * 2.4) * 0.8]); }
    else if (f === 'seol') { chorong(P, 0, 3.05, 0.62, 1.5); const Q = new Part(P.K, ...P.p(0, 4.75, 0.04), P.yaw); Q.box('#fff8e8', 0.62, 0.8, 0.02, 0, 0, 0); Q.det('#e2432e', 0.62, 0.2, 0.026, 0, 0.3, 0); disc(Q, '#3a6ad0', 0.13, 0, -0.03, 0.012); for (const s of [1, 0, -1]) cloth(Q, [s * 0.22 - 0.05, -0.4, 0], [s * 0.22 + 0.05, -0.4, 0], 0.9, SAEK[s + 1], 0.2, { nx: 1, ny: 4, ph: s }); }
    else if (f === 'boreum') { ball('#ffd870', '#fff6d8', 0.42); for (let i = 0; i < 12; i++) P.cone('#d8b45a', 0.06, 0.9, 5, Math.sin(i * 0.52) * 0.14, 0.5, Math.cos(i * 0.52) * 0.14, [Math.cos(i * 0.52) * 0.16, 0, -Math.sin(i * 0.52) * 0.16]); P.cyl(C.rope, 0.2, 0.2, 0.07, 10, 0, 0.55, 0); flag('#fff0c0', 0.8); }
    else if (f === 'dano') { chorong(P, 0, 3.05, 0.62, 1.3); SAEK.forEach((c, i) => cloth(P, [Math.sin(i * 1.257) * 0.1 - 0.09, 4.3, Math.cos(i * 1.257) * 0.1], [Math.sin(i * 1.257) * 0.1 + 0.09, 4.3, Math.cos(i * 1.257) * 0.1], 1.7, c, 0.3, { nx: 1, ny: 6, ph: i })); for (let i = 0; i < 10; i++) P.B.tube(P.p(Math.sin(i * 2.4) * 0.12, 0.05, Math.cos(i * 2.4) * 0.12), P.p(Math.sin(i * 2.4) * 0.4, 1.0 + (i % 3) * 0.2, Math.cos(i * 2.4) * 0.4), 0.03, 0.006, 4, i % 2 ? '#4f9a5a' : '#72b86a'); }
    else { ball('#ffce62', '#fff2c8', 0.44); for (let i = 0; i < 14; i++) { const a = i * 0.45; P.cone('#e8c04a', 0.05, 0.95, 5, Math.sin(a) * 0.15, 0.52, Math.cos(a) * 0.15, [Math.cos(a) * 0.2, 0, -Math.sin(a) * 0.2]); P.K.D.orb(0.045, '#f0a83a', { pos: P.p(Math.sin(a) * 0.27, 1.0, Math.cos(a) * 0.27) }, 6, 4); } P.cyl(C.rope, 0.2, 0.2, 0.08, 10, 0, 0.55, 0); for (const [x, z] of [[0.36, 0.2], [0.42, -0.06], [0.2, 0.4]]) P.orb('#f08a3a', 0.12, x, 0.12, z, [1, 0.86, 1], 10, 7, { color2: '#ffb06a' }); flag('#ffb84a', 0.8); }
  },
  // 봇짐장수: 줄무늬 차양과 좌판, 걸어 둔 옷
  shop(P, F) {
    for (const [x, z, h] of [[-1.7, -0.9, 2.9], [1.7, -0.9, 2.9], [-1.7, 1.0, 2.35], [1.7, 1.0, 2.35]]) pole(P, x, z, h, 0.06, '#7a4a34');
    const N = 9, w = 3.7 / N; for (let i = 0; i < N; i++) { const x0 = -1.85 + i * w, c = i % 2 ? '#fff6e0' : F.c; for (let j = 0; j < 4; j++) { const y = (t) => 2.92 - t * 0.5 - Math.sin(t * PI) * 0.12, z = (t) => -0.98 + t * 2.16, p = j / 4, q = p + 0.25; P.box(c, w, 0.028, Math.hypot(y(q) - y(p), z(q) - z(p)) + 0.03, x0 + w / 2, (y(p) + y(q)) / 2, (z(p) + z(q)) / 2, [Math.atan2(y(p) - y(q), z(q) - z(p)), 0, 0]); } cloth(P, [x0, 2.42, 1.18], [x0 + w, 2.42, 1.18], 0.34, c, 0.05, { nx: 1, ny: 2, cut: 0.12, ph: i * 0.2 }); }
    P.box('#8a5c34', 2.9, 0.08, 0.86, 0, 0.72, 0.5); for (const s of [1, -1]) P.box('#6a4632', 0.08, 0.7, 0.74, s * 1.36, 0.35, 0.5); cloth(P, [-1.44, 0.74, 0.95], [1.44, 0.74, 0.95], 0.6, '#2f3f6a', 0.03, { nx: 8, ny: 3, cols: ['#2f3f6a', '#3a4c7c'] });
    // 옷걸이
    P.cyl('#6a4632', 0.03, 0.03, 3.1, 6, 0, 2.3, -0.85, [0, 0, PI / 2]); [[-1.05, '#ff9a6a', '#fff0d0'], [0, '#5a8cd8', '#ffe08a'], [1.05, '#e86a8a', '#d8f0c8']].forEach(([x, c, d], i) => { cloth(P, [x - 0.36, 2.26, -0.84], [x + 0.36, 2.26, -0.84], 1.0, c, 0.05, { nx: 6, ny: 5, ph: i }); for (const s of [1, -1]) cloth(P, [x + s * 0.36, 2.22, -0.84], [x + s * 0.7, 2.1, -0.84], 0.5, shade(c, -0.05), 0.05, { nx: 2, ny: 3, ph: i }); P.det(d, 0.1, 0.34, 0.03, x, 2.08, -0.82, [0, 0, 0.35]); });
    // 좌판 위: 상자, 신, 노리개, 엿
    P.box('#b8382e', 0.42, 0.24, 0.3, -1.05, 0.88, 0.42, [0, 0.2, 0]); P.det(C.gold, 0.1, 0.1, 0.31, -1.05, 0.9, 0.42, [0, 0.2, 0]); P.box('#3f7f6a', 0.36, 0.18, 0.28, -0.5, 0.85, 0.6, [0, -0.3, 0]); bowl(P, 0.05, 0.76, 0.5, 0.17, '#c8452e'); bowl(P, 0.5, 0.76, 0.62, 0.15, '#e8c86a'); for (let i = 0; i < 6; i++) P.cyl('#e8b23a', 0.03, 0.03, 0.3, 6, 0.95 + (i % 3) * 0.07, 0.8 + (i > 2 ? 0.05 : 0), 0.5, [PI / 2, 0.2, 0]);
    chorong(P, -1.3, 1.98, 1.05, 1.1); chorong(P, 1.3, 1.98, 1.05, 1.1); P.orb('#c86a4a', 0.42, -2.25, 0.36, 0.1, [1, 0.86, 1], 12, 8, { color2: '#e89a6a' }); P.orb('#4a6aa8', 0.34, -2.1, 0.92, 0.02, [1, 0.8, 1], 12, 8, { color2: '#7a9ad8' }); P.cone('#fff0d0', 0.08, 0.14, 6, -2.1, 1.24, 0.02);
  },
  // ---- 해맞이
  bell(P) {
    podium(P, 4.4, 0.5, 4.4, 0, 0); for (let i = 0; i < 2; i++) P.box(C.stoneL, 1.5, 0.17, 0.36, 0, 0.085 + i * 0.17, 2.56 - i * 0.3);
    for (const x of [1, -1]) for (const z of [1, -1]) { P.cyl(C.stoneD, 0.27, 0.31, 0.16, 12, x * 1.72, 0.6, z * 1.72); P.cyl(C.red, 0.16, 0.18, 3.1, 12, x * 1.72, 2.2, z * 1.72); }
    for (const s of [1, -1]) { P.tbox('#ffffff', BAND.dan, 1.6, 3.9, 0.32, 0.22, 0, 3.72, s * 1.72, null, { faces: 'all' }); P.tbox('#ffffff', BAND.dan, 1.6, 0.22, 0.32, 3.9, s * 1.72, 3.72, 0, null, { faces: 'all' }); }
    addRoof(P.K, { a: 3.0, b: 3.0, y0: 3.9, rise: 1.7, lift: 0.5, sx: 7, sz: 7, color: C.tile, color2: C.tileL, edge: C.tileL, under: C.soffit, ridge: C.ridge, finial: 0.2 }); P.box('#6a3a2a', 3.4, 0.26, 0.3, 0, 3.66, 0);
    // 종: 용뉴, 띠, 당좌
    const y = 1.0; lat(P, '#3f7a6a', [[0.001, 2.12], [0.3, 2.1], [0.56, 1.98], [0.68, 1.7], [0.74, 1.2], [0.8, 0.6], [0.84, 0.16], [0.82, 0], [0.74, 0], [0.74, 0.1], [0.001, 0.4]], 0, y, 0, 26, { color2: '#6fb09a' });
    for (const [h, r] of [[0.12, 0.85], [0.24, 0.846], [1.62, 0.712], [1.76, 0.68]]) P.cyl('#c8a45a', r, r + 0.004, 0.045, 26, 0, y + h, 0); for (let i = 0; i < 4; i++) { const a = i * PI / 2; P.K.D.orb(0.15, '#d8b868', { pos: P.p(Math.sin(a) * 0.77, y + 0.78, Math.cos(a) * 0.77), scale: [1, 1, 1] }, 10, 7); for (let k = 0; k < 9; k++) { const b = a + PI / 4 + ((k % 3) - 1) * 0.2; P.K.D.orb(0.036, '#d8b868', { pos: P.p(Math.sin(b) * 0.715, y + 1.36 + Math.floor(k / 3) * 0.12, Math.cos(b) * 0.715) }, 6, 4); } }
    for (const s of [1, -1]) P.B.tube(P.p(s * 0.2, y + 2.08, 0), P.p(0, y + 2.5, 0), 0.07, 0.06, 8, '#c8a45a'); P.B.tube(P.p(0, y + 2.45, 0), P.p(0, 3.66, 0), 0.05, 0.05, 8, C.iron);
    chorong(P, 1.72, 2.9, 1.95, 1.2); chorong(P, -1.72, 2.9, 1.95, 1.2);
  },
  // 윷판: 큰 멍석 위의 말판
  yut(P) {
    mat(P, 4.4, 3.4, 0, 0.02, 0.1, 0, '#dcbf74'); const R = YUT_R, bx = -0.62; P.det('#f6edd2', R * 2 + 0.44, 0.02, R * 2 + 0.44, bx, 0.065, 0); P.det('#8a3a2e', R * 2 + 0.5, 0.012, R * 2 + 0.5, bx, 0.06, 0);
    const at = (i) => [bx + SPOT_XY[i][0] * R, SPOT_XY[i][1] * R]; for (const [a, b] of [[0, 5], [5, 10], [10, 15], [15, 0], [5, 15], [10, 0]]) { const [ax, az] = at(a), [cx, cz] = at(b); P.K.D.tube(P.p(ax, 0.079, az), P.p(cx, 0.079, cz), 0.011, 0.011, 4, '#a8866a'); }
    SPOT_XY.forEach((_, i) => { const [x, z] = at(i), big = [0, 5, 10, 15, 22].includes(i); P.K.D.cyl(big ? 0.135 : 0.085, big ? 0.135 : 0.085, 0.014, 16, big ? '#c8402f' : '#33405e', { pos: P.p(x, 0.082, z) }); if (big) P.K.D.cyl(0.095, 0.095, 0.016, 16, '#fff6e0', { pos: P.p(x, 0.084, z) }); });
    for (const [x, z, c] of [[-2.5, 1.5, '#c8402f'], [-2.5, -1.2, '#3a6ad0'], [2.0, -1.55, '#e8a83a']]) { P.orb(c, 0.3, x, 0.1, z, [1, 0.34, 1], 14, 7, { color2: shade(c, 0.2) }); P.K.D.orb(0.04, C.gold, { pos: P.p(x, 0.21, z), scale: [1, 0.5, 1] }, 6, 4); }
    soban(P, 2.15, 1.45, 0.62, 0.5, 0.28); bowl(P, 2.02, 0.31, 1.42, 0.11, '#c87a3a'); P.jar('#e8e2d4', 0.07, 2.3, 0.31, 1.5);
  },
  // 해·달맞이 언덕: 낮은 돌단과 솟대, 볏짚 방석
  hill(P, F) {
    podium(P, 4.6, 0.34, 2.8, 0, -0.2); P.box(C.stoneL, 1.4, 0.17, 0.34, 0, 0.085, 1.36); for (const x of [-1.5, -0.5, 0.5, 1.5]) { P.cyl('#dcbf74', 0.3, 0.32, 0.08, 16, x, 0.42, -0.4); P.cyl('#b89450', 0.12, 0.12, 0.085, 12, x, 0.425, -0.4); }
    for (const [x, h, s] of [[-2.0, 3.9, 1], [-1.55, 3.1, -1], [2.85, 3.4, 1]]) { P.B.tube(P.p(x, 0.3, -1.3), P.p(x + 0.06, h, -1.34), 0.055, 0.035, 7, '#7a5238'); const Q = new Part(P.K, ...P.p(x + 0.06, h, -1.34), P.yaw + s * 0.5); Q.orb('#8a5c38', 0.15, 0, 0.08, 0, [0.7, 0.62, 1.6], 10, 7); Q.orb('#8a5c38', 0.08, 0, 0.22, 0.2, [1, 1, 1], 8, 6); Q.B.tube(Q.p(0, 0.12, 0.13), Q.p(0, 0.22, 0.2), 0.05, 0.045, 7, '#8a5c38'); Q.cone('#6a4430', 0.035, 0.16, 6, 0, 0.21, 0.33, [PI / 2, 0, 0]); for (let i = 0; i < 3; i++) cloth(P, [x + 0.05, h - 0.4 - i * 0.12, -1.3], [x + 0.17, h - 0.4 - i * 0.12, -1.3], 0.7, SAEK[(i * 2 + (s > 0 ? 0 : 1)) % 5], 0.16, { nx: 1, ny: 4, ph: i }); }
    // 소원 종이를 매는 새끼줄
    const t0 = [-2.2, 1.55, 1.0], t1 = [2.2, 1.55, 1.0]; for (const s of [1, -1]) if (s > 0 || F) pole(P, s * 2.2, 1.0, 1.75, 0.05); for (let i = 0; i < 10; i++) { const y = (k) => 1.55 - 0.24 * 4 * k * (1 - k), a = i / 10, b = (i + 1) / 10, X = (k) => t0[0] + (t1[0] - t0[0]) * k; if (a >= 0.35 && b <= 0.66) continue; P.B.tube(P.p(X(a), y(a), 1), P.p(X(b), y(b), 1), 0.02, 0.02, 5, C.rope); if (i % 2 === 0) cloth(P, [X(a) + 0.08, y(a), 1.02], [X(a) + 0.26, y(a), 1.02], 0.34, ['#fff6e0', F.c, '#ffe08a'][i % 3], 0.12, { nx: 1, ny: 3, ph: i }); }
  },
  // ---- 설날
  sebae(P) {
    screen(P, 6, 0.72, 2.0, 0, -1.25, (i, Q) => { const c = ['#e2645a', '#e8a83a', '#5a9a6a', '#d86a9a', '#4a7ac0', '#c8502e'][i]; Q.K.D.tube(Q.p(-0.12, 0.35, 0.036), Q.p(0.05, 1.3, 0.036), 0.018, 0.01, 5, '#6a4a3a'); Q.K.D.tube(Q.p(-0.02, 0.85, 0.036), Q.p(0.2, 1.1, 0.036), 0.012, 0.008, 5, '#6a4a3a'); for (const [x, y, r] of [[0.05, 1.35, 0.1], [0.2, 1.14, 0.08], [-0.1, 1.05, 0.07], [0.12, 1.55, 0.06], [-0.14, 1.42, 0.06]]) { for (let k = 0; k < 5; k++) Q.K.D.orb(r * 0.55, c, { pos: Q.p(x + Math.sin(k * 1.257) * r * 0.62, y + Math.cos(k * 1.257) * r * 0.62, 0.036), scale: [1, 1, 0.2] }, 7, 5); Q.K.D.orb(r * 0.3, '#ffe28a', { pos: Q.p(x, y, 0.045), scale: [1, 1, 0.3] }, 6, 4); } Q.K.D.orb(0.17, '#7a9a7a', { pos: Q.p(0, 0.32, 0.034), scale: [1.3, 0.8, 0.12] }, 9, 6); });
    mat(P, 4.2, 3.4, 0, 0.02, 0.6, 0, '#e2ca84'); P.box('#8a2f3a', 1.5, 0.12, 0.9, 0, 0.09, -0.5); P.det('#e8b84a', 1.52, 0.03, 0.92, 0, 0.1, -0.5); P.cyl('#4a6ab8', 0.14, 0.14, 0.62, 12, -0.86, 0.24, -0.5, [PI / 2, 0, 0]); P.box('#c8a0b8', 0.9, 0.07, 0.62, 0, 0.06, 1.55); P.det('#8a4a6a', 0.92, 0.02, 0.64, 0, 0.05, 1.55);
    // 떡국 상
    soban(P, 1.25, 0.2, 0.95, 0.62, 0.32); for (const [x, c] of [[1.02, '#fdf6e4'], [1.42, '#fdf6e4']]) { bowl(P, x, 0.35, 0.18, 0.14, c); P.K.D.box(0.06, 0.014, 0.03, '#f2c23a', { pos: P.p(x, 0.445, 0.2) }); P.K.D.box(0.05, 0.014, 0.05, '#2c3a34', { pos: P.p(x + 0.04, 0.446, 0.14) }); } bowl(P, 1.24, 0.35, 0.36, 0.08, '#c8402e'); bowl(P, 1.56, 0.35, 0.38, 0.07, '#4a8a4a');
    for (const s of [1, -1]) { P.cyl('#c8a45a', 0.03, 0.05, 1.15, 8, s * 1.75, 0.6, -0.85); chorong(P, s * 1.75, 1.42, -0.85, 1.05); }
  },
  // 연 띄우는 자리: 연걸이와 얼레
  kite(P) {
    for (const s of [1, -1]) pole(P, s * 1.7, -0.8, 2.7, 0.06); P.cyl('#7a4a34', 0.04, 0.04, 3.7, 7, 0, 2.62, -0.8, [0, 0, PI / 2]);
    const K = [['#fff8e8', '#e2432e'], ['#ffd84a', '#3a6ad0'], ['#fff8e8', '#2f8a5c'], ['#8ac8f0', '#e2432e']]; K.forEach(([a, b], i) => { const x = -1.26 + i * 0.84, y = 1.86 - (i % 2) * 0.22, Q = new Part(P.K, ...P.p(x, y, -0.76), P.yaw); P.det(C.rope, 0.012, 2.6 - y - 0.4, 0.012, x, (2.6 + y + 0.4) / 2, -0.78); Q.box(a, 0.62, 0.8, 0.016, 0, 0, 0); Q.det(b, 0.62, 0.2, 0.02, 0, 0.3, 0.002); Q.det(b, 0.62, 0.05, 0.02, 0, -0.36, 0.002); disc(Q, '#f7f0de', 0.115, 0, -0.02, 0.012); disc(Q, i % 2 ? '#2c3a5a' : b, 0.07, 0, 0.2, 0.014, 14); for (const s of [1, -1]) Q.K.D.tube(Q.p(-0.3, s * 0.39, 0.014), Q.p(0.3, -s * 0.39, 0.014), 0.007, 0.007, 4, '#a8763e'); for (const s of [1, 0, -1]) cloth(Q, [s * 0.24 - 0.04, -0.4, 0], [s * 0.24 + 0.04, -0.4, 0], 0.72, s ? b : '#ffe08a', 0.14, { nx: 1, ny: 4, ph: i + s }); });
    // 얼레 둘과 대나무 살 묶음
    for (const [x, z, a] of [[-0.9, 0.5, 0.3], [0.35, 0.65, -0.5]]) { const Q = new Part(P.K, ...P.p(x, 0.42, z), P.yaw + a); for (let i = 0; i < 4; i++) { const b = i * PI / 2; Q.cyl('#c89a5a', 0.02, 0.02, 0.44, 6, 0, Math.sin(b) * 0.13, Math.cos(b) * 0.13, [0, 0, PI / 2]); } Q.cyl('#f4ead0', 0.12, 0.12, 0.26, 12, 0, 0, 0, [0, 0, PI / 2]); for (const s of [1, -1]) for (const b of [0, PI / 2]) Q.box('#a8703a', 0.03, 0.34, 0.04, s * 0.2, 0, 0, [b, 0, 0]); Q.cyl('#8a5030', 0.025, 0.025, 0.9, 7, 0.2, 0, 0, [0, 0, PI / 2]); }
    soban(P, -0.3, 0.55, 1.9, 0.55, 0.26); for (let i = 0; i < 6; i++) P.cyl('#d8bc74', 0.014, 0.014, 1.0, 5, 1.35 + (i % 3) * 0.05, 0.05 + (i > 2 ? 0.04 : 0), 0.4, [PI / 2, 0.2 + i * 0.05, 0]);
  },
  // ---- 대보름: 달집
  hut(P) {
    const N = 26, H = 4.4, R = 1.75; for (let i = 0; i < N; i++) { const a = (i / N) * TAU, b = a + 0.12, open = Math.abs(((a + PI) % TAU) - PI) < 0.42; if (open) continue; P.B.tube(P.p(Math.sin(a) * R, 0, Math.cos(a) * R), P.p(Math.sin(b) * 0.16, H, Math.cos(b) * 0.16), 0.07, 0.04, 6, i % 3 ? '#a8824a' : '#8a6a3c'); }
    for (let j = 0; j < 5; j++) for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU + j * 0.14, u = 0.1 + j * 0.17, r = R * (1 - u) + 0.1, y = H * u; if (Math.abs(((a + PI) % TAU) - PI) < (j < 2 ? 0.5 : j === 2 ? 0.28 : 0)) continue; P.cone(j % 2 ? '#3f7a4c' : (i % 4 ? '#4f9058' : '#c8a45a'), 0.24, 1.15, 5, Math.sin(a) * r, y + 0.4, Math.cos(a) * r, [Math.cos(a) * 0.36, 0, -Math.sin(a) * 0.36]); }
    for (let k = 0; k < 3; k++) { const y = 0.7 + k * 1.1, r = R * (1 - y / H) + 0.2; for (let i = 0; i < 20; i++) { const a = 0.34 + (i / 20) * (TAU - 0.68), b = 0.34 + ((i + 1) / 20) * (TAU - 0.68); P.B.tube(P.p(Math.sin(a) * r, y, Math.cos(a) * r), P.p(Math.sin(b) * r, y, Math.cos(b) * r), 0.035, 0.035, 5, C.rope); if (i % 2) cloth(P, [Math.sin(a) * (r + 0.04) - 0.07, y, Math.cos(a) * (r + 0.04)], [Math.sin(a) * (r + 0.04) + 0.07, y, Math.cos(a) * (r + 0.04)], 0.42, ['#fff6e0', '#ffe08a', '#ffb0a0'][(i + k) % 3], 0.12, { nx: 1, ny: 3, ph: i }); } }
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; P.rock(0.26, Math.sin(a) * 2.35, 0.1, Math.cos(a) * 2.35, [1.1, 0.7, 1], 150 + i, C.stoneD, C.stone); }
  },
  // 쥐불 놓는 논두렁: 깡통과 관솔
  jwi(P) {
    for (const s of [1, -1]) pole(P, s * 1.1, -0.5, 1.5, 0.05); P.cyl('#7a4a34', 0.035, 0.035, 2.5, 7, 0, 1.44, -0.5, [0, 0, PI / 2]);
    for (let i = 0; i < 4; i++) { const x = -0.78 + i * 0.52, y = 0.72 + (i % 2) * 0.1; for (const s of [1, -1]) P.B.tube(P.p(x + s * 0.09, y + 0.14, -0.5), P.p(x, 1.42, -0.5), 0.008, 0.008, 4, C.iron); P.cyl('#8a8f9c', 0.115, 0.105, 0.24, 12, x, y, -0.5); for (let k = 0; k < 8; k++) P.K.D.orb(0.017, '#2a2320', { pos: P.p(x + Math.sin(k * 0.785) * 0.112, y - 0.03 + (k % 2) * 0.08, -0.5 + Math.cos(k * 0.785) * 0.112) }, 5, 4); if (i % 2) P.K.Lm.orb(0.09, '#ff9a3a', { pos: P.p(x, y + 0.1, -0.5), color2: '#ffe08a' }, 8, 6); }
    for (let i = 0; i < 12; i++) P.cyl(i % 3 ? '#b07a44' : '#8a5530', 0.035, 0.04, 0.6, 6, -1.9 + (i % 4) * 0.09, 0.05 + Math.floor(i / 4) * 0.075, 0.2, [PI / 2, 0.1, 0]);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; P.rock(0.15, 1.75 + Math.sin(a) * 0.4, 0.07, 0.35 + Math.cos(a) * 0.4, [1, 0.8, 1], 170 + i, C.stoneD, C.stone); } for (let i = 0; i < 5; i++) P.B.tube(P.p(1.75 + Math.sin(i * 1.26) * 0.3, 0.04, 0.35 + Math.cos(i * 1.26) * 0.3), P.p(1.75, 0.36, 0.35), 0.045, 0.035, 6, '#6a4430'); P.K.Lm.orb(0.17, '#ff8a3a', { pos: P.p(1.75, 0.24, 0.35), scale: [1, 1.5, 1], color2: '#ffe28a' }, 9, 7);
  },
  bureom(P) {
    mat(P, 3.2, 2.0, 0, 0.02, 0.3, 0, '#e2ca84'); soban(P, 0, 0.55, 1.7, 0.7, 0.3); const rnd = rng(31);
    [[-0.52, '#a8703a', 0.036], [0.02, '#d8a868', 0.03], [0.54, '#8a5a34', 0.022]].forEach(([x, c, r]) => { P.cyl('#c89a58', 0.24, 0.17, 0.11, 16, x, 0.38, 0.55); P.K.D.cyl(0.22, 0.22, 0.012, 16, shade(c, -0.1), { pos: P.p(x, 0.436, 0.55) }); for (let i = 0; i < 26; i++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * 0.17; P.K.D.orb(r, i % 3 ? c : shade(c, 0.14), { pos: P.p(x + Math.sin(a) * d, 0.45 + (0.17 - d) * 0.35, 0.55 + Math.cos(a) * d), scale: [1, 0.85, 1.15] }, 6, 4); } });
    for (const [x, z, c, r] of [[-1.35, -0.35, '#8a5238', 0.3], [1.35, -0.45, '#a8623a', 0.26], [1.7, 0.2, '#6a4a3a', 0.2]]) P.jar(c, r, x, 0, z); for (let i = 0; i < 7; i++) P.cone('#d8bc74', 0.05, 0.5, 5, -1.7 + i * 0.07, 0.24, 0.4 + (i % 2) * 0.08, [0.1, 0, (i - 3) * 0.08]); chorong(P, -0.95, 1.7, -0.6, 1.1); pole(P, -1.2, -0.6, 2.3, 0.05); P.box('#7a4a34', 0.6, 0.05, 0.05, -1.0, 2.14, -0.6);
  },
  // ---- 단오: 그넷대와 방울 줄. 그네는 따로 움직인다
  geune(P) {
    const H = SWING_AT.h; for (const s of [1, -1]) { P.B.tube(P.p(s * 1.7, 0, 0), P.p(s * 1.12, H, 0), 0.17, 0.11, 10, '#8a5234'); for (const d of [1, -1]) P.B.tube(P.p(s * 1.95, 0, d * 1.5), P.p(s * 1.4, H * 0.55, 0), 0.09, 0.07, 8, '#7a4a30'); podium(P, 0.8, 0.22, 0.8, s * 1.7, 0); for (let i = 0; i < 6; i++) { const y = 1.4 + i * 0.13, x = s * (1.7 - 0.58 * y / H); P.cyl(SAEK[i % 5], 0.175 - y * 0.008, 0.18 - y * 0.008, 0.12, 10, x, y, 0); } cloth(P, [s * 1.12 - 0.3, H + 0.1, 0.05], [s * 1.12 + 0.3, H + 0.1, 0.05], 1.6, s > 0 ? '#e2432e' : '#3f7fdc', 0.3, { ny: 6, cut: 0.3 }); }
    P.cyl('#7a4a30', 0.1, 0.1, 3.0, 10, 0, H - 0.1, 0, [0, 0, PI / 2]); for (const s of [1, -1]) P.cyl(C.rope, 0.13, 0.13, 0.2, 10, s * 0.42, H - 0.1, 0, [0, 0, PI / 2]);
    // 방울대: 옆에 세운 장대에서 가지를 내어 세 방울을 높이 차례로 매단다
    P.B.tube(P.p(-1.25, 0, 6.1), P.p(-1.25, 5.9, 6.1), 0.09, 0.06, 8, '#7a5238'); podium(P, 0.6, 0.2, 0.6, -1.25, 6.1); for (const [y, z] of BELLS) P.B.tube(P.p(-1.25, y + 0.5, 6.1), P.p(0, y + 0.5, z), 0.035, 0.022, 6, '#8a5c38'); cloth(P, [-1.22, 5.9, 6.1], [-0.72, 5.9, 6.1], 1.2, '#4fae5c', 0.24, { ny: 5, cut: 0.24 });
  },
  changpo(P) {
    mat(P, 3.0, 1.9, 0, 0.02, 0.3, 0, '#e2ca84'); const reed = (x, z, y, n, h) => { for (let i = 0; i < n; i++) { const a = i * 2.4, r = 0.07 + (i % 3) * 0.05, t = 0.16 + (i % 4) * 0.08; P.B.tube(P.p(x + Math.sin(a) * r, y, z + Math.cos(a) * r), P.p(x + Math.sin(a) * (r + t), y + h * (0.8 + (i % 3) * 0.14), z + Math.cos(a) * (r + t)), 0.026, 0.006, 4, i % 2 ? '#4f9a5a' : '#72b86a'); if (i % 4 === 0) { const f = P.p(x + Math.sin(a) * (r + t * 0.8), y + h * 0.92, z + Math.cos(a) * (r + t * 0.8)); for (let k = 0; k < 3; k++) P.K.D.orb(0.055, '#8a6ad8', { pos: [f[0] + Math.sin(k * 2.1) * 0.045, f[1], f[2] + Math.cos(k * 2.1) * 0.045], scale: [1, 0.6, 1] }, 7, 5); P.K.D.orb(0.028, '#ffe07a', { pos: [f[0], f[1] + 0.03, f[2]] }, 5, 4); } } };
    P.jar('#7a5238', 0.52, -1.0, 0, -0.35, '#3a5a4a'); reed(-1.0, -0.35, 0.95, 16, 0.9); P.jar('#8a5a3a', 0.36, 1.3, 0, -0.5, '#3a5a4a'); reed(1.3, -0.5, 0.65, 10, 0.7);
    P.cyl('#a8703a', 0.52, 0.42, 0.34, 18, 0.12, 0.2, 0.55); for (const y of [0.1, 0.32]) P.cyl('#5a3c28', 0.5 + y * 0.1, 0.5 + y * 0.08, 0.03, 18, 0.12, y, 0.55); P.K.D.cyl(0.48, 0.48, 0.014, 18, '#6ab8a8', { pos: P.p(0.12, 0.35, 0.55) }); for (let i = 0; i < 5; i++) P.K.D.box(0.03, 0.01, 0.26, '#4f9a5a', { ...P.o(0.12 + Math.sin(i * 1.3) * 0.22, 0.362, 0.55 + Math.cos(i * 1.3) * 0.22, [0, i, 0]) });
    lat(P, '#c89a58', [[0.001, 0], [0.12, 0.02], [0.17, 0.1], [0.15, 0.1], [0.001, 0.04]], 0.95, 0.04, 0.95, 12); P.box('#fff6e0', 0.4, 0.05, 0.26, -0.75, 0.07, 0.95, [0, 0.3, 0]); for (const s of [1, -1]) pole(P, s * 1.7, -0.9, 2.4, 0.05); P.cyl('#7a4a34', 0.03, 0.03, 3.6, 6, 0, 2.34, -0.9, [0, 0, PI / 2]); ['#8ad0c8', '#fff6e0', '#b8a0e8', '#fff6e0', '#8ad0c8'].forEach((c, i) => cloth(P, [-1.5 + i * 0.6, 2.3, -0.9], [-0.95 + i * 0.6, 2.3, -0.9], 1.05 + (i % 2) * 0.2, c, 0.14, { nx: 3, ny: 5, ph: i }));
  },
  // ---- 한가위: 강강술래 마당 가운데의 달등, 송편 멍석
  dance(P) {
    podium(P, 1.0, 0.26, 1.0, 0, 0); P.cyl('#7a4a34', 0.07, 0.09, 2.6, 9, 0, 1.4, 0); P.K.Lm.orb(0.62, '#e8a23c', { pos: P.p(0, 3.1, 0), color2: '#ffd888' }, 22, 16); for (const [a, b, r] of [[0.4, 0.35, 0.13], [-0.7, -0.2, 0.1], [1.9, 0.1, 0.14], [3.2, -0.3, 0.11], [4.4, 0.3, 0.12], [2.7, 0.5, 0.08]]) { const q = Math.cos(b); P.K.Lm.add(new THREE.SphereGeometry(r, 12, 6), '#c98428', { pos: P.p(Math.sin(a) * q * 0.59, 3.1 + Math.sin(b) * 0.59, Math.cos(a) * q * 0.59), rot: [0, a, 0], scale: [1, 1, 0.34] }); } for (const y of [2.52, 3.68]) P.cyl('#caa052', 0.24, 0.24, 0.05, 14, 0, y, 0); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; cloth(P, [Math.sin(a) * 0.12 - 0.05, 2.5, Math.cos(a) * 0.12], [Math.sin(a) * 0.12 + 0.05, 2.5, Math.cos(a) * 0.12], 1.0, SAEK[i % 5], 0.2, { nx: 1, ny: 4, ph: i }); }
    for (const [x, z, r, c] of [[0.4, 0.32, 0.15, '#f08a3a'], [-0.38, 0.36, 0.13, '#d8503a'], [0.05, 0.46, 0.14, '#e8c04a'], [-0.42, -0.2, 0.14, '#b88ad0'], [0.4, -0.32, 0.16, '#8ab04a']]) P.orb(c, r, x, 0.32, z, [1, 0.85, 1], 10, 7, { color2: shade(c, 0.2) });
  },
  song(P) {
    mat(P, 3.6, 2.6, 0, 0.02, 0.1, 0, '#e2ca84'); soban(P, 0, 0.45, 1.25, 0.85, 0.3); P.K.D.cyl(0.37, 0.38, 0.03, 40, '#c89a58', { pos: P.p(-0.95, 0.06, 0.2) }); for (const [r, w, c] of [[0.375, 0.018, '#a87a3c'], [0.29, 0.006, '#b08444'], [0.2, 0.006, '#b08444'], [0.11, 0.006, '#b08444']]) { const n = 36; for (let i = 0; i < n; i++) { const a = (i / n) * TAU, b = ((i + 1) / n) * TAU; P.K.D.tube(P.p(-0.95 + Math.sin(a) * r, 0.078, 0.2 + Math.cos(a) * r), P.p(-0.95 + Math.sin(b) * r, 0.078, 0.2 + Math.cos(b) * r), w, w, 5, c); } }
    // 반죽 그릇, 소 그릇, 다 빚은 송편
    bowl(P, -0.4, 0.33, 0.62, 0.16, '#fdf6ea', '#c8a06a', 32); bowl(P, -0.42, 0.33, 0.26, 0.09, '#5a463c', '#f4f0e6', 26); bowl(P, -0.18, 0.33, 0.24, 0.09, '#6fa04a', '#f4f0e6', 26); bowl(P, 0.06, 0.33, 0.22, 0.09, '#f0c050', '#f4f0e6', 26);
    for (const [x, z, c] of [[-0.42, 0.26, '#8a7060'], [-0.18, 0.24, '#8fc05a'], [0.06, 0.22, '#ffdc80']]) for (let i = 0; i < 9; i++) { const a = i * 2.4, d = 0.012 + i * 0.0062; P.K.D.orb(0.0135, i % 2 ? c : shade(c, -0.12), { pos: P.p(x + Math.sin(a) * d, 0.4 - d * 0.12, z + Math.cos(a) * d), scale: [1, 0.8, 1] }, 8, 6); }
    const cs = ['#fdf6ea', '#a8cc7a', '#e8a8b8', '#fdf6ea', '#c8a8d8']; for (let i = 0; i < 13; i++) { const a = i * 2.4, d = 0.06 + i * 0.02; P.K.D.orb(0.062, cs[i % 5], { pos: P.p(-0.95 + Math.sin(a) * d, 0.11, 0.2 + Math.cos(a) * d), scale: [1.35, 0.75, 0.8], rot: [0, a, 0], color2: '#ffffff' }, 18, 12); }
    // 시루와 아궁이, 솔잎
    for (let i = 0; i < 8; i++) { const a = i * PI / 4; P.rock(0.2, 1.75 + Math.sin(a) * 0.44, 0.16, -0.55 + Math.cos(a) * 0.44, [1, 1, 1], 190 + i, C.stoneD, C.stone); } lat(P, C.iron, [[0.001, 0.24], [0.34, 0.28], [0.46, 0.46], [0.48, 0.52], [0.001, 0.5]], 1.75, 0, -0.55, 16, { color2: '#6a7080' }); P.cyl('#8a5a40', 0.36, 0.3, 0.42, 16, 1.75, 0.74, -0.55); P.cone('#d8bc74', 0.42, 0.2, 16, 1.75, 1.05, -0.55); P.K.Lm.orb(0.16, '#ff8a3a', { pos: P.p(1.75, 0.16, -0.12), color2: '#ffd870' }, 8, 6);
    for (let i = 0; i < 16; i++) P.K.D.box(0.012, 0.012, 0.24, i % 2 ? '#3f8a58' : '#5aa468', { ...P.o(-1.45 + Math.sin(i * 2.4) * 0.16, 0.06 + (i % 4) * 0.012, 0.9 + Math.cos(i * 2.4) * 0.12, [0, i * 0.7, 0]) }); P.jar('#8a5238', 0.24, -1.5, 0, -0.6); P.jar('#a8623a', 0.18, -1.12, 0, -0.75); pole(P, 0.95, -0.95, 2.4, 0.05); P.box('#7a4a34', 0.62, 0.05, 0.05, 0.75, 2.24, -0.95); chorong(P, 0.55, 1.82, -0.95, 1.1);
  },
};
// 잔치마다의 자리 [모형, x, z, 보는 쪽, 비켜 갈 원들]. 자리 가운데는 server 의 at 보다 안쪽에 둔다
const GATE = ['gate', 0, 12.6, 0, [[2.35, 0, 0.4], [-2.35, 0, 0.4]]], SHOP = ['shop', 10.7, 2.5, -1.45, [[0, 0.4, 0.7], [1.0, 0.4, 0.6], [-1.0, 0.4, 0.6], [-2.2, 0.1, 0.4]]];
const YUTS = { hae: [-9.2, 3.4, 1.75], seol: [-3.9, -4.4, 0.4], boreum: [-10.0, 5.6, 1.9] };
export const yutAt = (f) => YUTS[f];
const HILL = ['hill', 4.4, -12.4, 0, [[-2.2, 1.0, 0.2], [2.2, 1.0, 0.2]]];
const LAY = {
  hae: [['bell', BELL_AT.x, BELL_AT.z, BELL_AT.r, [[0, 0, 1.0], [1.72, 1.72, 0.3], [-1.72, 1.72, 0.3], [1.72, -1.72, 0.3], [-1.72, -1.72, 0.3]]], ['yut', ...YUTS.hae, []], HILL],
  seol: [['yut', ...YUTS.seol, []], ['kite', -10.6, 4.4, 1.7, [[-1.7, -0.8, 0.25], [1.7, -0.8, 0.25], [-0.3, 0.55, 0.5]]], ['sebae', 5.2, -7.9, -0.45, [[0, -1.2, 0.5], [1.4, -1.1, 0.5], [-1.4, -1.1, 0.5], [1.25, 0.2, 0.5]]]],
  boreum: [['hut', HUT.x, HUT.z, 0, [[0, 0, 2.3]]], ['jwi', -6.4, -2.6, 0.6, [[0, -0.5, 0.4], [1.0, -0.5, 0.3], [-1.0, -0.5, 0.3], [1.75, 0.35, 0.5]]], ['yut', ...YUTS.boreum, []], ['bureom', 6.4, -7.0, -0.6, [[0, 0.5, 0.6], [-1.3, -0.4, 0.35], [1.4, -0.4, 0.35]]]],
  dano: [['geune', SWING_AT.x, SWING_AT.z, SWING_AT.r, [[1.7, 0, 0.5], [-1.7, 0, 0.5], [-1.25, 6.1, 0.3]]], ['changpo', 6.2, -7.1, -0.6, [[-1, -0.35, 0.5], [1.3, -0.5, 0.4], [0.1, 0.55, 0.5]]]],
  hangawi: [['dance', DANCE.x, DANCE.z, 0, [[0, 0, 0.7]]], ['song', SONG_AT.x - 1.2, SONG_AT.z, SONG_AT.r, [[0, 0.45, 0.55], [1.75, -0.55, 0.55]]], HILL],
};
const POSTS = [[-12.9, 7.2], [-2.6, 12.6], [2.6, 12.6], [12.9, 7.2], [12.6, -5.0], [-12.6, -3.4]], LINES = [[0, 1], [2, 3], [3, 4], [5, 0]];
const cache = new Map();
function piece(f, kind) { const k = ['gate', 'post', 'shop', 'hill', 'mast'].includes(kind) ? kind + f : kind; let e = cache.get(k); if (!e) { const K = kit(); MAKE[kind](new Part(K), FESTS[f], f); cache.set(k, e = finishKit(K)); } return makeGroup(e, 'ft_' + kind); }

// 움직이는 것들
function bellLog() { const K = kit(), P = new Part(K); P.B.tube(P.p(0, 0, -0.75), P.p(0, 0, 0.75), 0.105, 0.1, 10, '#a8763e'); for (const z of [-0.68, 0.68]) P.cyl(C.iron, 0.112, 0.112, 0.08, 10, 0, 0, z, [PI / 2, 0, 0]); P.K.D.cyl(0.09, 0.09, 0.02, 10, '#e2bd86', { ...P.o(0, 0, -0.76, [PI / 2, 0, 0]) }); for (const z of [-0.45, 0.45]) P.B.tube(P.p(0, 0.08, z), P.p(0, 1.75, z), 0.016, 0.016, 5, C.rope); return own(K, 'ft_log'); }
function swingSeat(h) { const K = kit(), P = new Part(K), L = h - 1.0; for (const s of [1, -1]) { P.B.tube(P.p(s * 0.42, 0, 0), P.p(s * 0.3, -L, 0), 0.026, 0.026, 6, C.rope); for (let i = 0; i < 7; i++) P.cyl(SAEK[i % 5], 0.042, 0.042, 0.13, 7, s * (0.3 + 0.12 * (1.9 - i * 0.14) / L), -L + 1.9 - i * 0.14, 0); } P.box('#a8703a', 0.72, 0.05, 0.26, 0, -L - 0.02, 0); return own(K, 'ft_swing'); }
function jingle(i) { const K = kit(), P = new Part(K), c = ['#e8b83a', '#f0c850', '#ffd860'][i], r = 0.15 + i * 0.02; P.B.tube(P.p(0, 0, 0), P.p(0, -0.36, 0), 0.012, 0.012, 5, C.red); lat(P, c, [[0.001, r * 1.2], [r * 0.5, r * 1.1], [r, 0.3 * r], [r * 1.05, -0.4 * r], [r * 0.9, -0.42 * r], [0.001, 0.1 * r]], 0, -0.36 - r * 1.2, 0, 14, { color2: '#fff0b0' }); P.K.D.orb(0.045, '#8a5a1e', { pos: P.p(0, -0.36 - r * 1.62, 0) }, 8, 6); cloth(P, [-0.05, -0.5 - r * 1.7, 0], [0.05, -0.5 - r * 1.7, 0], 0.5, SAEK[i * 2 % 5], 0.12, { nx: 1, ny: 3, ph: i }); return own(K, 'ft_jingle'); }
function own(K, name) { const e = finishKit(K), g = makeGroup(e, name); g.userData.own = [e.main, e.hull, e.lamp]; return g; }
export { own, chorong, SAEK };
export const buildMast = (f) => piece(f, 'mast');
export function buildLine(a, b, n, f, seed) { const K = kit(), P = new Part(K); rope(P, [0, 0, 0], [b[0] - a[0], b[1] - a[1], b[2] - a[2]], n, 0.8, seed, FESTS[f].c); const g = own(K, 'ft_line'); g.position.set(...a); return g; }

// 잔치 마당 하나. root 에 모두 담고, lamps·solids 는 밤장과 같은 모양으로 돌려준다
export function buildFest(f) {
  const s = FEST, root = new THREE.Group(), parts = [], lamps = [], solids = [], move = {}, F = FESTS[f]; root.name = 'festival';
  const add = (g, x, z, yaw, kind) => { const [wx, wz] = toWorld(s, x, z); g.position.set(wx, groundAt(wx, wz), wz); g.rotation.y = s.r + yaw; g.userData.yaw = yaw; g.userData.at = [x, z]; g.updateMatrixWorld(true); root.add(g); parts.push({ g, x: wx, z: wz, kind, y: g.position.y }); return g; };
  const hard = (x, z, yaw, L) => { const c = Math.cos(yaw), k = Math.sin(yaw); for (const [lx, lz, r] of L) { const [wx, wz] = toWorld(s, x + lx * c + lz * k, z - lx * k + lz * c); solids.push([wx, wz, r]); } };
  for (const [kind, x, z, yaw, h] of [GATE, SHOP, ...LAY[f]]) { const g = add(piece(f, kind), x, z, yaw, kind); if (['yut', 'song', 'bureom', 'sebae', 'changpo'].includes(kind)) lean(g); hard(x, z, yaw, h); if (kind === 'yut') move.yut = g; }
  POSTS.forEach(([x, z], i) => { if (i === 1 || i === 2) return; add(piece(f, 'post'), x, z, Math.atan2(-x, -z), 'post'); solids.push([...toWorld(s, x, z), 0.3]); });
  if (f === 'dano') { const [rx, rz] = toWorld(s, RING.x, RING.z); add(ring(s, groundAt(rx, rz)), RING.x, RING.z, 0, 'ring'); }
  if (f === 'hae') { const B = parts.find((p) => p.kind === 'bell').g, L = bellLog(); L.position.set(0, 1.78, 1.72); B.add(L); move.log = L; move.bell = B; }
  const kinds = Object.fromEntries(parts.map((p) => [p.kind, p]));
  if (f === 'dano') { const G = parts.find((p) => p.kind === 'geune').g, W = swingSeat(SWING_AT.h); W.position.set(0, SWING_AT.h - 0.1, 0); G.add(W); move.swing = W; move.geune = G; move.bells = BELLS.map(([y, z], i) => { const b = jingle(i); b.position.set(0, y + 0.5, z); G.add(b); return b; }); }
  { const K = kit(), P = new Part(K), y0 = groundAt(s.x, s.z), top = POSTS.map(([x, z], k) => { const [wx, wz] = toWorld(s, x, z); return [x, groundAt(wx, wz) - y0 + (k === 1 || k === 2 ? 3.9 : 3.55), z]; }); LINES.forEach(([a, b], k) => rope(P, top[a], top[b], 5, 0.7, k, F.c)); const g = own(K, 'ft_lines'); add(g, 0, 0, 0, 'lines'); g.position.y = y0; g.updateMatrixWorld(true); }
  const v = new THREE.Vector3(); root.updateMatrixWorld(true);
  for (const { g } of parts) g.traverse((m) => { if (m.userData.lamp) for (const o of lampSpots(m)) { v.set(...o).applyMatrix4(m.matrixWorld); if (!lamps.some((q) => Math.hypot(q.x - v.x, q.y - v.y, q.z - v.z) < 0.8)) lamps.push({ x: v.x, y: v.y, z: v.z, s: 0.62 }); } });
  return { f, spot: s, root, parts, kinds, lamps, solids, move, dispose() { root.removeFromParent(); root.traverse((o) => { for (const q of o.userData.own || []) q?.dispose(); }); } };
}

// 해거름의 수숫골과 미리내의 별나루: 두 늦은 마을의 집과 살림. structures.js 의 도구로 짓고 BUILD 에 보탠다(마을 배치는 shared/town.js).
//   수숫골: 둥글게 쌓은 붉은 황토집과 수숫대 지붕, 감 덕장, 멈춘 해시계      별나루: 헌 달배를 엎어 지붕을 인 집, 별등 줄, 별을 담은 웅덩이
import * as THREE from 'three';
import { Builder, WHITE_UV, shade as shadeRaw, mix } from './util.js';
import { hash3, limb, blade, leafCanopy, Cards, LEAF } from './propkit.js';
import { C, BAND, BUILD, DECK_BUILD, Part, addRoof, door, planks, podium, paperLamp, cloth } from './structures.js';
import { sheet, chimneySmoke, strung, GOODS, WARES, TILE, FROOF } from './village.js';
import { starShape, starLamp, constel, star, gem } from './miri.js';

const PI = Math.PI, TAU = PI * 2, shade = (c, k) => shadeRaw(c, k, 0.5), rnd = (i, s = 1) => hash3(i, s, 31, 83);
export const LATE = {
  susu: { wall: '#d08a5c', wallL: '#e8b080', low: '#8c4a36', post: '#5a3424', straw: '#a4683a', strawL: '#d8a05c', tile: '#96452f', tileL: '#cb7a50', gam: ['#f07a22', '#e85f1a', '#f79a3a', '#d84a18'], dry: ['#b8481c', '#a03a18', '#c85a24'] },
  star: { wall: '#e6e6f4', low: '#7478a4', post: '#37325a', hull: '#eadfb8', hullL: '#fff8de', hullD: '#b09a68', navy: '#3c478a', navyL: '#7484cc', stone: '#6a6e92', stoneL: '#b0b4d0' },
};
const S = LATE.susu, N = LATE.star;

// ---------------------------------------------------------------- 도구
// 모서리를 둥글린 흙벽. 밑동은 돌과 붉은 흙을 켜켜이, 위는 매끈한 황토
function mudWall(P, w, d, h, y0, o = {}) {
  const k = o.k || 5, ring = (a, g) => { const u = Math.sin(a), v = Math.cos(a), q = Math.pow(Math.pow(Math.abs(u), k) + Math.pow(Math.abs(v), k), -1 / k); return [u * q * (w / 2 + g), v * q * (d / 2 + g)]; };
  const c0 = o.low || S.low, c1 = o.wall || S.wall, c2 = o.wallL || S.wallL, lh = 0.24;
  sheet(P.B, (u, v) => { const [x, z] = ring(u * TAU, 0.09 * (1 - v) ** 2 + Math.sin(v * PI) * 0.05); return P.p(x + (o.x || 0), y0 + h * v, z + (o.z || 0)); }, 36, 8,
    (u, v) => (v < lh ? shade(c0, (rnd(Math.floor(u * 36), Math.round(v * 8)) - 0.5) * 0.2) : mix(c1, c2, (v - lh) * 0.9 + (rnd(Math.floor(u * 18), Math.round(v * 8) + 7) - 0.5) * 0.3)), (u, v) => WHITE_UV);
  for (const y of [lh + 0.02, 0.62]) sheet(P.B, (u, v) => { const a = v * PI, [x, z] = ring(u * TAU, 0.055 + Math.sin(a) * 0.035); return P.p(x + (o.x || 0), y0 + h * y + (v - 0.5) * 0.12, z + (o.z || 0)); }, 36, 2, shade(c0, 0.08), () => WHITE_UV);
}
// 종이 바른 둥근 봉창
function moonWindow(P, x, y, z, r, frame, glow = '#ffb45a', core = '#ffe6a8') {
  P.cyl(frame, r + 0.09, r + 0.09, 0.12, 20, x, y, z, [PI / 2, 0, 0]); P.K.Wn.cyl(r, r, 0.03, 20, core, P.o(x, y, z + 0.055, [PI / 2, 0, 0], { color2: glow }));
  for (const k of [-0.38, 0, 0.38]) { const l = 2 * Math.sqrt(1 - k * k) * r; P.det(frame, 0.035, l, 0.03, x + k * r, y, z + 0.08); P.det(frame, l, 0.035, 0.03, x, y + k * r, z + 0.08); }
}
// 꼭지 달린 감 하나와, 실에 꿰어 늘어뜨린 곶감 한 줄
function gam(P, x, y, z, r = 0.12, c = S.gam[0], leaf = true) { P.K.D.orb(r, c, { pos: P.p(x, y, z), scale: [1.08, 0.88, 1.08], color2: shade(c, 0.12) }, 8, 6); if (leaf) for (const a of [0.4, 1.97]) P.det('#6c7a34', r * 1.2, 0.02, r * 0.45, x, y + r * 0.86, z, [0, a, 0]); }
function gamString(P, x, y, z, n, dy = 0.23, dried = false, seed = 0) {
  P.det('#e8dcc0', 0.018, n * dy + 0.1, 0.018, x, y - (n * dy) / 2 + 0.05, z);
  for (let i = 0; i < n; i++) { const c = (dried ? S.dry : S.gam)[Math.floor(rnd(i, seed + 3) * (dried ? 3 : 4))], r = dried ? 0.078 : 0.098; P.K.D.orb(r, c, { pos: P.p(x + (rnd(i, seed) - 0.5) * 0.03, y - i * dy - 0.1, z), scale: [1, dried ? 1.2 : 0.92, 1], color2: shade(c, 0.14) }, 7, 5); }
}
// 붉은 옹기를 쌓은 굴뚝
function potChimney(P, x, z, h = 3) { P.wall('#a8604a', 1.6, 0.86, 0.7, 0.86, x, 0, z); let y = 0.7; for (let i = 0; y < h - 0.2; i++) { P.jar(i % 2 ? '#7c3e2c' : '#94503a', 0.34 - i * 0.03, x, y, z, '#5e2e22'); y += (0.34 - i * 0.03) * 2.05; } P.cyl(C.ink, 0.13, 0.13, 0.04, 9, x, y + 0.08, z); chimneySmoke(P, x, y + 0.2, z); }
// 엎어 놓은 달배. a 반길이, b 반너비, rise 높이. 두 끝이 초승달처럼 휘어 내려온다
export function hull(K, o) {
  const P = new Part(K, o.x || 0, 0, o.z || 0), c0 = o.c0 || N.hull, c1 = o.c1 || N.hullL, cd = o.cd || N.hullD, n = o.n || 7, tip = o.tip ?? 0.9;
  const half = (u) => o.b * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.6)), 0.5), base = (u) => o.y0 - tip * Math.pow(Math.abs(u), 3.2), top = (u) => o.rise * (1 - 0.42 * u * u);
  const at = (u, v, g = 0) => { const a = v * PI, w = half(u) + g, h = top(u) + g; return P.p(u * (o.a + g), base(u) + Math.pow(Math.sin(a), 0.86) * h, -Math.cos(a) * w); };
  for (let r = 0; r < n; r++) sheet(P.B, (u, v) => at(u * 2 - 1, (r + v) / n, 0.05 * (1 - Math.abs((r + v) / n * 2 - 1 < 0 ? v : 1 - v))), 20, 1, (u, v) => { const k = 1 - Math.abs((r + 0.5) / n * 2 - 1); return mix(shade(c0, (rnd(r, 5 + Math.floor(u * 7)) - 0.5) * 0.12), c1, k * 0.75); }, () => WHITE_UV, true);
  sheet(P.B, (u, v) => at(u * 2 - 1, v, -0.1), 14, 8, cd, () => WHITE_UV);
  // 뱃전 테와 용골
  for (const v of [0, 1]) for (let i = 0; i < 16; i++) P.B.tube(at(i / 8 - 1, v, 0.05), at((i + 1) / 8 - 1, v, 0.05), 0.09, 0.09, 6, o.rim || N.navy, { open: true });
  for (let i = 0; i < 16; i++) P.B.tube(at(i / 8 - 1, 0.5, 0.05), at((i + 1) / 8 - 1, 0.5, 0.05), 0.11, 0.11, 6, o.rim || N.navy, { open: true });
  for (const u of [-1, 1]) P.B.orb(0.16, C.gold, { pos: at(u, 0.5, 0.12) }, 9, 7);
  return at;
}

// ---------------------------------------------------------------- 수숫골
Object.assign(TILE, {
  susu: { tile: S.tile, tileL: S.tileL, ridge: '#f4e6cc', wall: '#f0d0a0', low: '#a05a40', lowH: 0.9, post: S.post, more: (P, zf, y) => { for (let i = 0; i < 9; i++) gamString(P, 1.8 + i * 0.26, y - 0.2, zf + 1.06, 4 + (i % 2), 0.21, i % 3 === 0, i); } },
  star: { tile: N.navy, tileL: N.navyL, ridge: '#e2e6fa', wall: N.wall, low: N.low, lowH: 0.9, post: N.post, more: (P, zf, y) => { for (let i = 0; i < 5; i++) starLamp(P, 1.95 + i * 0.5, y - 0.46 - (i % 2) * 0.1, zf + 1.08, 0.17, 0, i % 2 ? 'blue' : 'gold'); constel(P, [[-3.7, 2.0, zf + 0.06], [-3.2, 2.35, zf + 0.06], [-1.85, 2.3, zf + 0.06], [1.85, 1.95, zf + 0.06], [3.5, 2.3, zf + 0.06]], [[0, 1], [1, 2], [3, 4]], 0.06); } },
});
Object.assign(FROOF, {
  susu: (K, y0) => addRoof(K, { tex: 'thatch', a: 4.3, b: 3.3, y0, rise: 1.9, round: 3.4, sx: 8, sz: 7, color: S.straw, color2: S.strawL, edge: shade(S.straw, -0.06), under: C.woodL }),
  star: (K, y0) => hull(K, { a: 4.6, b: 2.9, y0: y0 - 0.1, rise: 1.9, c0: '#5a66ae', c1: '#aab6ec', cd: '#3a4070', rim: '#e2e6fa' }),
});
GOODS.susu = { c: ['#d8702a', '#f8ead0'], f: '#8a3a28' }; GOODS.star = { c: ['#3c4a9a', '#e8eaf8'], f: '#5a4a8c' };
WARES.susu = (P) => {
  for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) gam(P, -1.85 + i * 0.25 + (r % 2) * 0.12, 1.04 + (r === 1 && i < 5 ? 0.17 : 0), 0.05 + r * 0.24, 0.115, S.gam[(i + r) % 4]);
  for (let i = 0; i < 12; i++) gamString(P, -2.0 + i * 0.36, 2.72, -1.14, 5, 0.19, true, i);
  P.cyl('#d2a662', 0.42, 0.34, 0.16, 12, 0.35, 1.06, 0.38); for (let i = 0; i < 9; i++) P.orb(i % 2 ? '#7a2018' : '#f6ecd8', 0.085, 0.35 + Math.cos(i * 2.4) * 0.09 * Math.sqrt(i), 1.17, 0.38 + Math.sin(i * 2.4) * 0.09 * Math.sqrt(i), [1.1, 0.7, 1.1], 7, 5);
  for (let i = 0; i < 7; i++) { const x = 1.1 + (i % 4) * 0.14, z = 0.1 + Math.floor(i / 4) * 0.3; P.det('#b89a4c', 0.03, 0.03, 0.6, x, 1.0, z); P.K.D.orb(0.07, '#a82a1e', { pos: P.p(x, 1.03, z + 0.42), scale: [1, 0.9, 2.3], color2: '#d8503a' }, 6, 5); }
  for (const [x, r] of [[-1.7, 0.36], [-0.95, 0.28]]) P.jar('#94503a', r, x, 0, 1.75);
};
WARES.star = (P) => {
  for (let i = 0; i < 8; i++) starLamp(P, -1.95 + i * 0.56, 2.42 - (i % 2) * 0.12, -1.06, 0.17, 0, i % 3 ? 'gold' : 'blue');
  P.cyl('#a08ac8', 0.44, 0.36, 0.14, 12, -1.5, 1.05, 0.38); for (let i = 0; i < 14; i++) P.K.D.add(starShape(0.075, 0.5), ['#ffe08a', '#ffc4e4', '#b8d4ff', '#d8ffd8'][i % 4], { pos: P.p(-1.5 + Math.cos(i * 2.4) * 0.09 * Math.sqrt(i), 1.16, 0.38 + Math.sin(i * 2.4) * 0.09 * Math.sqrt(i)), rot: [-PI / 2, 0, i] });
  for (let i = 0; i < 5; i++) { const x = -0.7 + i * 0.3; P.K.Lm.orb(0.095, i % 2 ? '#7fb0ff' : '#ffd27a', { pos: P.p(x, 1.1, 0.3), scale: [1, 1.35, 1] }, 8, 6); P.cyl('#d8dcf0', 0.06, 0.07, 0.09, 8, x, 1.27, 0.3); }
  for (const [i, c] of ['#2c3570', '#5a4a9c', '#c8ccea', '#8a6ac0'].entries()) P.cyl(c, 0.11, 0.11, 0.9, 9, 0.95 + i * 0.25, 1.08, 0.36, [PI / 2, 0.1, 0]);
  P.jar('#5a5e8c', 0.3, -1.8, 0, 1.75).jar('#7478a4', 0.24, -1.1, 0, 1.78);
};
// 황토집: 0 처마 가득 곶감 발, 1 장독과 수숫단, 2 호박과 절구
BUILD.house_clay = (K, v = 0) => {
  const P = new Part(K), y0 = 0.32, h = 2.45, W = 5.5, D = 3.9, zc = -0.45, zf = zc + D / 2 + 0.06;
  podium(P, 7, 0.32, 5.9, 0, 0, '#8a6a5a', '#c4a184');
  mudWall(P, W, D, h, y0, { z: zc, k: 5.2, wall: ['#cc8454', '#c0704a', '#d89a66'][v % 3], wallL: ['#eab684', '#dc9a6c', '#f0c694'][v % 3] });
  // 앞: 띠살문 둘과 둥근 봉창
  P.box(S.post, 2.15, 1.95, 0.16, -1.15, y0 + 1.14, zf - 0.04); door(P, -1.63, y0 + 1.18, zf + 0.06, 0.9, 1.68, 2, 4, S.post); door(P, -0.67, y0 + 1.18, zf + 0.06, 0.9, 1.68, 2, 4, S.post);
  moonWindow(P, 1.45, y0 + 1.52, zf + 0.02, 0.5, S.post);
  const R = new Part(K, W / 2, 0, zc, PI / 2), L = new Part(K, -W / 2, 0, zc, -PI / 2); moonWindow(R, 0, y0 + 1.6, 0.05, 0.36, S.post); moonWindow(L, 0.3, y0 + 1.6, 0.05, 0.36, S.post);
  planks(P, '#a8714a', 2.9, 0.12, 0.95, -1.15, y0 + 0.24, zf + 0.5, 3); P.box(S.post, 2.9, 0.2, 0.08, -1.15, y0 + 0.12, zf + 0.94);
  for (const x of [-2.72, 0.42, 2.72]) P.cyl(S.post, 0.1, 0.12, h, 8, x, y0 + h / 2, zf + 0.98).cyl('#7a5a4c', 0.17, 0.21, 0.13, 8, x, y0 + 0.05, zf + 0.98);
  P.box(S.post, 5.7, 0.16, 0.16, 0, y0 + h - 0.06, zf + 0.98);
  addRoof(K, { tex: 'thatch', a: 3.85, b: 3.3, z: 0.02, y0: y0 + h, rise: 2.15, round: 3, sx: 10, sz: 9, thick: 0.42, color: S.straw, color2: S.strawL, edge: shade(S.straw, -0.08), under: '#b98a5a', prof: 0.7 });
  // 지붕 꼭대기에 엮어 세운 수숫대 상투
  for (let i = 0; i < 9; i++) { const a = i * 0.7, x = (i - 4) * 0.13; P.tube(S.straw, [x, y0 + h + 2.05, 0], [x * 1.7 + Math.sin(a) * 0.1, y0 + h + 2.75 + (i % 3) * 0.12, Math.cos(a) * 0.16], 0.04, 0.025, 5); P.orb(i % 2 ? '#a82a1e' : '#c8442e', 0.1, x * 1.75 + Math.sin(a) * 0.1, y0 + h + 2.9 + (i % 3) * 0.12, Math.cos(a) * 0.17, [0.8, 1.9, 0.8], 7, 6); }
  P.box(C.rope, 1.3, 0.09, 0.42, 0, y0 + h + 2.18, 0.02);
  potChimney(P, -3.2, zc - 1.1, 3.1);
  if (v === 0) for (let i = 0; i < 12; i++) gamString(P, 0.62 + i * 0.185, y0 + h - 0.18, zf + 0.98, 4 + (i % 3), 0.2, i % 2 === 0, i + 20);
  else if (v === 1) { P.jar('#7c3e2c', 0.38, 2.35, y0, 1.72).jar('#94503a', 0.3, 1.62, y0, 1.86).jar('#6a3426', 0.24, 2.72, y0, 2.3); for (let i = 0; i < 8; i++) gamString(P, -2.4 + i * 0.3, y0 + h - 0.18, zf + 0.98, 3, 0.2, true, i + 40); }
  else { for (const [x, z, r, c] of [[1.4, 2.0, 0.34, '#e8862e'], [2.05, 1.85, 0.4, '#d8702a'], [2.55, 2.25, 0.27, '#f0a040']]) { P.orb(c, r, x, y0 + r * 0.7, z, [1, 0.74, 1], 11, 7, { color2: shade(c, 0.16) }); P.cyl('#6c7a34', 0.035, 0.05, 0.13, 6, x, y0 + r * 1.42, z); } strung(P, 0.66, y0 + h - 0.34, zf + 0.98, 7, 0.28, ['#c8442e', '#f4c23a'], 0.13, 0.26); }
  for (const s of [1, -1]) P.det('#d9b878', 0.12, 0.07, 0.27, -1.15 + s * 0.09, y0 + 0.05, zf + 1.2, [0, s * 0.12, 0]);
};
// 멈춘 해시계: 솥처럼 우묵한 앙부일구. 바늘 그림자가 백 년째 한 금 위에 멎어 있다
BUILD.sundial = (K) => {
  const P = new Part(K), B = K.B, st = '#b9a894', stD = '#8a786a', bz = '#8a6236', bzL = '#d8a65a';
  P.cyl(stD, 1.62, 1.7, 0.22, 24, 0, 0.11, 0).cyl(st, 1.42, 1.5, 0.2, 24, 0, 0.32, 0);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, q = i % 3 === 0; P.box(q ? '#c8553a' : '#efe0c4', q ? 0.2 : 0.13, 0.12, 0.26, Math.sin(a) * 1.3, 0.47, Math.cos(a) * 1.3, [0, a, 0]); }
  // 거북 넷이 떠받친 청동 그릇
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + PI / 4, c = Math.cos(a), s = Math.sin(a); limb(B, [[s * 0.62, 0.42, c * 0.62, 0.17], [s * 0.84, 0.72, c * 0.84, 0.13], [s * 0.72, 1.0, c * 0.72, 0.15]], { seg: 8, c0: bz, c1: bzL, seed: i }); P.orb(bzL, 0.15, s * 0.9, 0.55, c * 0.9, [1, 0.9, 1], 8, 6); }
  B.lathe([[0.001, 0.62], [0.42, 0.66], [0.8, 0.86], [1.02, 1.2], [1.08, 1.55], [1.16, 1.58], [1.16, 1.68], [0.96, 1.68], [0.94, 1.5], [0.86, 1.22], [0.62, 0.98], [0.3, 0.86], [0.001, 0.84]], 26, bz, { color2: bzL });
  for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; P.det(i % 2 ? '#f6dc9a' : '#5a3c20', 0.03, 0.012, 0.13, Math.sin(a) * 1.06, 1.688, Math.cos(a) * 1.06, [0, a, 0]); }
  // 그릇 안의 시각 금과 멎은 그림자
  for (let i = -3; i <= 3; i++) for (let k = 0; k < 6; k++) { const a0 = i * 0.32, t0 = 0.25 + k * 0.17, t1 = t0 + 0.17, q = (t) => { const r = 0.3 + 0.6 * t, y = 0.87 + 0.62 * t * t; return [Math.sin(a0 * 0.9 + PI) * r, y + 0.02, Math.cos(a0 * 0.9 + PI) * r]; }; K.D.tube(q(t0), q(t1), 0.012, 0.012, 4, '#ffe0a0'); }
  limb(B, [[0, 0.86, 0.02, 0.055], [0, 1.24, -0.12, 0.04], [0, 1.66, -0.3, 0.01]], { seg: 7, c0: '#f0d08a', c1: '#fff0c0', cap: null });
  P.K.D.box(0.09, 0.012, 0.66, '#2a1a1e', { pos: [0.32, 1.12, 0.42], rot: [-0.62, 0.62, 0], order: 'YXZ' });
  // 누군가 올려 둔 곶감 한 접시
  P.cyl('#f0e8d8', 0.2, 0.15, 0.06, 12, -1.05, 0.46, 0.78); for (let i = 0; i < 4; i++) gam(P, -1.05 + Math.cos(i * 1.57) * 0.08, 0.54, 0.78 + Math.sin(i * 1.57) * 0.08, 0.06, S.dry[i % 3], false);
};
// 감 덕장: 통나무 틀에 곶감을 층층이 건다. 해가 지지 않으니 늘 마르는 중이다
BUILD.gamrack = (K) => {
  const P = new Part(K), w = '#8a5a3a', wd = '#5e3c28';
  for (const x of [-3.0, 0, 3.0]) { for (const s of [1, -1]) P.tube(w, [x, 0, s * 1.12], [x, 3.5, s * 0.28], 0.1, 0.08, 7); P.tube(wd, [x, 0.6, -1.0], [x, 0.6, 1.0], 0.06, 0.06, 6).tube(wd, [x, 2.0, -0.7], [x, 2.0, 0.7], 0.06, 0.06, 6); }
  for (const [y, z] of [[3.2, 0.42], [3.2, -0.42], [1.95, 0.72], [1.95, -0.72]]) P.tube(w, [-3.2, y, z], [3.2, y, z], 0.065, 0.065, 7);
  for (const [y, z, n, s] of [[3.14, 0.42, 5, 1], [3.14, -0.42, 5, 2], [1.9, 0.72, 6, 3], [1.9, -0.72, 6, 4]]) for (let i = 0; i < 12; i++) { const x = -2.75 + i * 0.5; if (Math.abs(x) < 0.14) continue; gamString(P, x, y, z, n, 0.21, rnd(i, s) > 0.45, i * 7 + s); }
  addRoof(K, { tex: 'thatch', a: 3.7, b: 1.15, y0: 3.45, rise: 0.75, round: 3, sx: 9, sz: 4, thick: 0.24, color: S.straw, color2: S.strawL, edge: shade(S.straw, -0.06), under: '#b98a5a' });
  P.cyl('#c89a5c', 0.42, 0.32, 0.34, 11, 2.1, 0.17, 1.55); for (let i = 0; i < 8; i++) gam(P, 2.1 + Math.cos(i * 2.4) * 0.1 * Math.sqrt(i), 0.4, 1.55 + Math.sin(i * 2.4) * 0.1 * Math.sqrt(i), 0.11, S.gam[i % 4]);
};
// 백 살 먹은 감나무: 잎보다 열매가 많다. 꼭대기 몇 알은 까치 몫이다
const tree0 = BUILD.bigtree;
BUILD.bigtree = (K, v) => {
  if (v !== 'gam') return tree0(K, v);
  const B = K.B, P = new Part(K), b0 = '#4a3a36', b1 = '#8c7364', st = '#33282a';
  limb(B, [[0, -0.3, 0, 1.0], [0.05, 0.45, 0.02, 0.74], [-0.15, 1.5, 0.05, 0.58], [-0.42, 2.5, 0.02, 0.5], [-0.22, 3.6, -0.1, 0.38], [0.2, 4.8, -0.05, 0.24]], { seg: 10, c0: b0, c1: b1, streak: st, seed: 51, cap: null });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.2, c = Math.cos(a), s = Math.sin(a); limb(B, [[c * 0.42, 0.7, s * 0.42, 0.26], [c, 0.22, s, 0.2], [c * 1.65, -0.14, s * 1.65, 0.07]], { seg: 6, c0: b0, c1: b0, seed: 60 + i }); }
  const L = [[[-0.35, 2.4, 0.1, 0.36], [1.0, 3.5, 0.6, 0.25], [2.5, 4.0, 1.0, 0.16], [3.6, 4.7, 0.9, 0.07]], [[-0.4, 2.7, 0, 0.34], [-1.7, 3.6, 0.7, 0.24], [-3.0, 4.2, 1.2, 0.14], [-3.9, 4.0, 1.7, 0.06]], [[-0.25, 3.3, -0.1, 0.3], [0.3, 4.3, -1.5, 0.2], [0.9, 5.0, -2.9, 0.09]], [[-0.25, 3.5, 0, 0.28], [-1.4, 4.9, -0.9, 0.18], [-2.3, 6.0, -1.5, 0.07]], [[0.1, 4.4, 0, 0.24], [0.7, 5.6, 0.9, 0.16], [0.9, 6.8, 1.6, 0.06]], [[0.2, 4.7, 0, 0.2], [0.6, 6.2, -0.3, 0.12], [0.5, 7.4, -0.2, 0.05]]];
  L.forEach((l, i) => limb(B, l, { seg: 7, c0: b1, c1: b1, streak: st, seed: 70 + i }));
  K.F = { S: new Builder(), K: new Cards() };
  leafCanopy(K.F.S, K.F.K, [[3.1, 5.3, 1.0, 1.5, 0.72], [-3.2, 5.0, 1.3, 1.5, 0.72], [0.9, 5.7, -2.6, 1.5, 0.74], [-2.1, 6.6, -1.3, 1.45, 0.76], [0.9, 7.2, 1.5, 1.45, 0.78], [0.2, 8.1, -0.3, 1.6, 0.8], [-0.6, 6.0, 0.6, 1.5, 0.72]],
    { c0: '#b8481e', c1: '#ee9a3c', hi: '#ffe08a', dark: '#7a2a1e', core: '#a04420', bend: 0.5, flat: 0.16, seed: 95, cards: 4, inner: 2, size: 1.4, cells: LEAF.round });
  for (let i = 0; i < 46; i++) { const a = i * 2.399, r = 1.2 + (i % 7) * 0.5, y = 3.7 + (i % 11) * 0.42, x = Math.cos(a) * r, z = Math.sin(a) * r; P.det(b0, 0.014, 0.3, 0.014, x, y + 0.24, z); gam(P, x, y, z, 0.155 + rnd(i) * 0.04, S.gam[i % 4]); }
  // 까치밥 몇 알과 기대 세운 사다리, 감 바구니
  for (const [x, z] of [[1.55, 1.75], [2.05, 1.5]]) P.tube('#b98a5a', [x, 0, z + 0.9], [x - 0.9, 3.6, z - 0.95], 0.055, 0.045, 6); for (let i = 1; i < 8; i++) { const t = i / 8; P.tube('#8a6240', [1.55 - 0.9 * t, 3.6 * t, 2.65 - 1.85 * t], [2.05 - 0.9 * t, 3.6 * t, 2.4 - 1.85 * t], 0.035, 0.035, 5); }
  P.cyl('#d2a662', 0.5, 0.38, 0.36, 12, 2.5, 0.18, 0.5); for (let i = 0; i < 10; i++) gam(P, 2.5 + Math.cos(i * 2.4) * 0.11 * Math.sqrt(i), 0.42, 0.5 + Math.sin(i * 2.4) * 0.11 * Math.sqrt(i), 0.13, S.gam[i % 4]);
};

// ---------------------------------------------------------------- 별나루: 배를 엎어 지은 집. 0 달빛 배, 1 쪽빛 배, 2 노을빛 배
BUILD.house_moon = (K, v = 0) => {
  const P = new Part(K), y0 = 0.36, h = 2.3, W = 5.3, D = 3.5, zc = -0.35, zf = zc + D / 2 + 0.06, col = [{}, { c0: '#46529c', c1: '#93a4e8', cd: '#2c3468', rim: '#eceefc' }, { c0: '#b0688c', c1: '#f2b8c4', cd: '#7a4668', rim: '#fff0e0' }][v % 3];
  podium(P, 6.8, 0.36, 5.4, 0, 0, N.stone, N.stoneL);
  mudWall(P, W, D, h + 0.5, y0, { z: zc, k: 6, low: N.low, wall: '#d4d6ec', wallL: '#f4f3fc' });
  P.box(N.post, 1.2, 2.0, 0.16, -1.35, y0 + 1.1, zf - 0.03); door(P, -1.35, y0 + 1.12, zf + 0.06, 1.0, 1.76, 2, 4, N.post);
  moonWindow(P, 0.95, y0 + 1.4, zf + 0.02, 0.52, N.post, '#ffcf7a', '#fff0c0'); for (let i = 0; i < 3; i++) star(K.Lm, 0.09, i % 2 ? 'blue' : 'gold', ...P.p(1.85, y0 + 1.0 + i * 0.4, zf + 0.06));
  const R = new Part(K, W / 2, 0, zc, PI / 2), L = new Part(K, -W / 2, 0, zc, -PI / 2); moonWindow(R, 0, y0 + 1.4, 0.05, 0.34, N.post, '#ffcf7a', '#fff0c0'); moonWindow(L, 0, y0 + 1.4, 0.05, 0.34, N.post, '#ffcf7a', '#fff0c0');
  const at = hull(K, { a: 4.35, b: 2.75, y0: y0 + h + 0.12, rise: 2.15, z: zc + 0.1, tip: 1.25, ...col });
  // 배를 붙들어 맨 밧줄과 돌, 뱃머리 등
  for (const u of [-0.55, 0.55]) { for (let i = 0; i < 8; i++) K.B.tube(at(u, i / 8, 0.09), at(u, (i + 1) / 8, 0.09), 0.045, 0.045, 5, C.rope, { open: true }); for (const e of [0, 1]) { const p = at(u, e, 0.09); K.B.tube(p, [p[0], 0.34, p[2] + (e ? 0.14 : -0.14)], 0.035, 0.035, 5, C.rope); P.rock(0.24, p[0], 0.2, p[2] + (e ? 0.14 : -0.14), [1, 0.8, 1], 90 + e, '#5c6080', '#a9aec8'); } }
  for (const s of [1, -1]) { const p = at(s * 0.98, 0.5, 0.1); P.det('#262c5c', 0.02, 0.5, 0.02, p[0] + s * 0.1, p[1] - 0.2, p[2]); starLamp(P, p[0] + s * 0.1, p[1] - 0.66, p[2], 0.24, PI / 2, s > 0 ? 'gold' : 'blue'); }
  planks(P, '#8f88b0', 2.0, 0.12, 0.9, -1.35, y0 + 0.02, zf + 0.5, 3);
  if (v === 0) { P.jar('#5a5e8c', 0.32, 1.5, y0, 1.9).jar('#7478a4', 0.25, 2.1, y0, 2.0); P.tube('#b8b0d8', [2.55, y0, 1.9], [2.2, 2.6, 1.4], 0.04, 0.035, 6).box('#b8b0d8', 0.22, 0.8, 0.05, 2.24, 2.4, 1.46, [-0.22, 0, 0.12]); }
  else if (v === 1) { for (let i = 0; i < 5; i++) cloth(P, [0.6 + i * 0.42, y0 + 1.95, zf + 0.9], [0.98 + i * 0.42, y0 + 1.95, zf + 0.9], 0.7, ['#e8eaf8', '#8a9ae0', '#c8a8e8', '#f4e0f0', '#7488d0'][i], 0.06, { ph: i }); P.tube(C.rope, [0.5, y0 + 1.97, zf + 0.9], [2.75, y0 + 1.97, zf + 0.9], 0.015, 0.015, 4); for (const x of [0.5, 2.75]) P.tube(N.post, [x, y0, zf + 0.9], [x, y0 + 2.05, zf + 0.9], 0.05, 0.045, 6); }
  else {      // 별 보는 대롱
    for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.4; P.tube('#6a5a8c', [1.9 + Math.cos(a) * 0.42, y0, 1.9 + Math.sin(a) * 0.36], [1.9, y0 + 1.0, 1.9], 0.04, 0.035, 6); }
    P.tube('#39427e', [1.9 - 0.36, y0 + 0.86, 1.72], [1.9 + 0.5, y0 + 1.42, 2.16], 0.09, 0.13, 10).cyl(C.gold, 0.15, 0.15, 0.07, 10, 1.9 + 0.5, y0 + 1.42, 2.16, [1.0, 1.1, 0]); P.K.Lm.orb(0.11, '#8fc0ff', { pos: P.p(2.43, y0 + 1.44, 2.18) }, 8, 6);
  }
};

// ---------------------------------------------------------------- 마당의 살림(decorkit.js 가 부른다)
export const LATE_YARD = {
  // 수수 이삭을 거꾸로 매단 덕
  susurack: (P, s) => {
    for (const x of [-1.6, 1.6]) { P.tube('#8a5a3a', [x, 0, 0.32], [x, 2.1, 0], 0.07, 0.055, 6).tube('#8a5a3a', [x, 0, -0.32], [x, 2.1, 0], 0.07, 0.055, 6); }
    P.tube('#8a5a3a', [-1.8, 2.05, 0], [1.8, 2.05, 0], 0.06, 0.06, 6);
    for (let i = 0; i < 13; i++) { const x = -1.5 + i * 0.25, l = 0.5 + rnd(i, s + 1) * 0.16, z = i % 2 ? 0.07 : -0.07; P.det('#c4a44c', 0.05, l, 0.05, x, 2.0 - l / 2, z); for (let k = 0; k < 2; k++) P.K.D.orb(0.085, (i + k) % 2 ? '#a82a1e' : '#c8442e', { pos: P.p(x + (k - 0.5) * 0.07, 1.98 - l - 0.18, z), scale: [0.9, 2.4, 0.9], color2: '#d8603a' }, 6, 5); }
  },
  // 감을 썰어 널어 놓은 멍석
  gammat: (P, s) => {
    P.det('#d8b46c', 2.6, 0.05, 1.8, 0, 0.03, 0); for (const z of [-0.9, 0.9]) P.cyl('#c49a52', 0.05, 0.05, 2.6, 7, 0, 0.05, z, [0, 0, PI / 2]);
    for (let i = 0; i < 40; i++) { const x = -1.12 + (i % 8) * 0.32, z = -0.66 + Math.floor(i / 8) * 0.33; P.K.D.cyl(0.11, 0.11, 0.035, 9, S.gam[Math.floor(rnd(i, s + 9) * 4)], P.o(x + (rnd(i, 3) - 0.5) * 0.05, 0.075, z)); }
    P.cyl('#d2a662', 0.34, 0.27, 0.22, 10, 1.6, 0.11, 0.6); for (let i = 0; i < 7; i++) gam(P, 1.6 + Math.cos(i * 2.4) * 0.09 * Math.sqrt(i), 0.27, 0.6 + Math.sin(i * 2.4) * 0.09 * Math.sqrt(i), 0.1, S.gam[i % 4]);
  },
  // 길 위로 건 별등 줄
  starline: (P) => {
    const W = 4.5, H = 4.5;
    for (const s of [-1, 1]) { P.cyl('#7a76a4', 0.075, 0.11, H + 0.3, 8, s * W, (H + 0.3) / 2, 0).cyl('#5c6080', 0.24, 0.3, 0.26, 8, s * W, 0.13, 0); starLamp(P, s * W, H + 0.62, 0, 0.26, 0, 'gold'); P.box('#5a567e', 0.5, 0.07, 0.07, s * (W - 0.18), H - 0.02, 0); }
    const y = (t) => H - 0.7 * 4 * t * (1 - t); for (let i = 0; i < 14; i++) { const a = i / 14, b = (i + 1) / 14; P.K.D.tube(P.p(-W + 0.35 + a * (2 * W - 0.7), y(a), 0), P.p(-W + 0.35 + b * (2 * W - 0.7), y(b), 0), 0.014, 0.014, 4, '#39427e'); }
    for (let i = 0; i < 7; i++) { const t = (i + 1) / 8; starLamp(P, -W + 0.35 + t * (2 * W - 0.7), y(t) - 0.42, 0, 0.2 + (i % 2) * 0.05, 0, i % 3 === 1 ? 'blue' : 'gold'); }
  },
  // 떨어진 별을 담아 둔 웅덩이
  starpool: (P) => {
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; P.rock(0.34, Math.cos(a) * 1.3, 0.12, Math.sin(a) * 1.3, [1.1, 0.7, 1], 130 + i, '#5c6080', '#b4b8d4'); }
    P.cyl('#2c3a86', 1.22, 1.22, 0.05, 20, 0, 0.12, 0); P.K.Lm.cyl(0.8, 0.8, 0.02, 18, '#3a5ad0', P.o(0, 0.15, 0, null, { color2: '#5a86f0' }));
    for (let i = 0; i < 6; i++) { const a = i * 2.4, r = 0.2 + (i % 3) * 0.32; star(P.K.Lm, 0.15 + (i % 2) * 0.05, i % 2 ? 'gold' : 'lilac', ...P.p(Math.cos(a) * r, 0.2, Math.sin(a) * r), [-PI / 2 + 0.15, 0, i]); }
    P.tube('#8f88b0', [1.0, 0.1, 1.0], [1.7, 1.3, 1.6], 0.03, 0.03, 5).cyl('#a08ac8', 0.24, 0.16, 0.12, 10, 0.94, 0.18, 0.94, [0.5, 0.7, 0]);
  },
};
export { gam, gamString, mudWall, moonWindow, gem };

// ---------------------------------------------------------------- 다리(createDeck 이 부른다). 길이는 z, 상판은 y = 0
// 흰뫼의 출렁다리: 두 끝의 장대에서 늘어진 밧줄에 널을 매달았다
DECK_BUILD.rope = (d, K) => {
  const L = d.len, W = d.wid, P = new Part(K), hx = W / 2 - 0.12, n = Math.round(L / 0.62), pl = L / n, rail = (z) => 1.05 + 2.1 * Math.pow(Math.abs(z) / (L / 2), 2.2);
  for (let i = 0; i < n; i++) { const k = rnd(i, 9), z = -L / 2 + pl * (i + 0.5); P.tbox(shade(k > 0.86 ? '#c8b89a' : '#a5845e', (k - 0.5) * 0.16), BAND.wood, 5, W - 0.1 + (rnd(i, 2) - 0.5) * 0.22, 0.1, pl - 0.09, (rnd(i, 4) - 0.5) * 0.1, -0.05, z, [0, (k - 0.5) * 0.05, 0], { faces: 'top', u0: k }); if (i % 5 === 2) P.orb('#eef4fc', 0.24, (rnd(i, 6) - 0.5) * W * 0.7, 0, z, [1.4, 0.16, 0.8], 8, 5); }
  for (const s of [1, -1]) {
    P.tube(C.rope, [s * hx, -0.13, -L / 2], [s * hx, -0.13, L / 2], 0.07, 0.07, 6); P.tube(C.rope, [s * hx * 0.4, -0.15, -L / 2], [s * hx * 0.4, -0.15, L / 2], 0.05, 0.05, 5);
    const m = Math.round(L / 1.55); for (let i = 0; i < m; i++) { const a = -L / 2 + (L * i) / m, b = a + L / m; P.B.tube(P.p(s * (hx + 0.06), rail(a), a), P.p(s * (hx + 0.06), rail(b), b), 0.055, 0.055, 5, '#c4a56c', { open: true }); P.B.tube(P.p(s * (hx + 0.03), rail(a) * 0.5, a), P.p(s * (hx + 0.03), rail(b) * 0.5, b), 0.03, 0.03, 4, C.rope, { open: true }); P.det(C.rope, 0.035, rail(a) + 0.1, 0.035, s * (hx + 0.04), rail(a) / 2 - 0.05, a); if (i % 4 === 1) P.det(['#c8483c', '#f4ecd8', '#3f7fae'][(i >> 2) % 3], 0.02, 0.34, 0.24, s * (hx + 0.08), rail(a) - 0.2, a, [0, 0, s * 0.12]); }
    for (let i = 0; i < Math.round(L / 2.4); i++) { const z = -L / 2 + 1.4 + i * 2.4, l = 0.25 + rnd(i, 7) * 0.5; P.cone('#cfe8f8', 0.07, l, 5, s * hx, -0.16 - l / 2, z, [PI, 0, 0]); }
    for (const e of [1, -1]) { const z = e * (L / 2 - 0.1); P.tube('#74503a', [s * (hx + 0.2), -5, z], [s * (hx + 0.06), 3.5, z], 0.22, 0.17, 9); P.cyl('#eef4fc', 0.2, 0.2, 0.12, 9, s * (hx + 0.06), 3.55, z).cyl(C.rope, 0.23, 0.23, 0.26, 9, s * (hx + 0.07), 3.0, z); P.tube(C.rope, [s * (hx + 0.06), 3.1, z], [s * (hx + 0.7), 0.1, z + e * 3.6], 0.05, 0.05, 5); P.rock(0.42, s * (hx + 0.7), 0, z + e * 3.6, [1, 0.8, 1], 210 + e + s, '#6b7280', '#b8c0c8'); }
  }
  for (const e of [1, -1]) P.tube('#74503a', [-hx - 0.4, 3.2, e * (L / 2 - 0.1)], [hx + 0.4, 3.2, e * (L / 2 - 0.1)], 0.11, 0.11, 7);
};
// 미리내의 별다리: 별빛이 굳은 널판과, 양옆에 떠서 길을 비추는 별들
DECK_BUILD.starway = (d, K) => {
  const L = d.len, W = d.wid, P = new Part(K), n = Math.round(L / 1.15), pl = L / n;
  for (let i = 0; i < n; i++) {
    const k = rnd(i, 13), z = -L / 2 + pl * (i + 0.5), w = W - 0.2 - Math.abs(Math.sin(i * 1.3)) * 0.5, x = Math.sin(i * 1.9) * 0.12, c = mix('#4c5aa6', '#8a7cc6', k);
    P.box(c, w, 0.16, pl - 0.1, x, -0.08, z, null, { color2: mix(c, '#c4ccf4', 0.45) }); P.box('#3a4284', w * 0.8, 0.22, pl * 0.6, x, -0.26, z);
    K.Lm.box(w * 0.98, 0.03, 0.03, i % 4 ? '#3c5cb8' : '#b07c2c', P.o(x, 0.005, z - pl / 2 + 0.09)); if (i % 3 === 1) star(K.Lm, 0.24, i % 2 ? 'gold' : 'blue', ...P.p(x + (k - 0.5) * W * 0.55, 0.012, z), [-PI / 2, 0, i]);
    if (i % 2) gem(K.Lm, 0.14 + k * 0.1, k > 0.5 ? 'blue' : 'lilac', { pos: P.p((k - 0.5) * W * 0.7, -0.62 - k * 0.5, z), scale: [0.7, 1.8, 0.7] }, i);
  }
  const m = Math.max(3, Math.round(L / 6.4)); let prev = {};
  for (let i = 0; i <= m; i++) for (const s of [1, -1]) {
    const z = -L / 2 + 0.3 + ((L - 0.6) * i) / m, end = i === 0 || i === m, y = end ? 2.1 : 1.15 + rnd(i, s + 5) * 0.4, x = s * (W / 2 + 0.05), q = [x, y, z];
    if (end) { P.cyl('#7a76a4', 0.08, 0.13, 2.0, 8, x, 1.0, z).cyl('#5c6080', 0.26, 0.32, 0.3, 8, x, 0.05, z); starLamp(P, x, 2.32, z, 0.34, 0, 'gold'); } else star(K.Lm, 0.2, i % 2 ? 'gold' : 'blue', ...P.p(...q), [0, PI / 2 * (i % 2), i * 0.4]);
    if (prev[s]) K.Lm.tube(P.p(...prev[s]), P.p(...q), 0.014, 0.014, 4, '#4a66c0'); prev[s] = q;
  }
};

// 주막 건물. 자리는 shared/tavern.js. 바깥에서 볼 때는 한 덩어리로, 안에 들어가면 지붕을 걷고 카메라 쪽 벽만 감출 수 있게 벽마다 나눠서 만든다.
//   innOuter(look) 지붕+네 벽, innRoof/innWall(look, 'f'|'b'|'l'|'r'), innFloor(look) 바닥과 디딤돌, innStuff(look) 방 안 살림, dishGeo(id) 한 상 차림
//   look: field 범골, sea 해오름 나루, mt 구름재 산채, snow 흰여울, reed 바람벌 벼랑
import { INN, TABLES, TABLE, SEATS, STAGE, HEARTH } from '@shared/tavern.js';
import { shade as shadeRaw } from './util.js';
import { hash3 } from './propkit.js';
import { C, BAND, BUILD, Part, kit, finishKit, makeGroup, addRoof, door, paperLamp, planks, plaque, cloth } from './structures.js';
import './dusk.js';
import './miri.js';
import './pottery.js';
import { hull, gamString } from './latetown.js';
import './latesight.js';
import { starLamp } from './miri.js';
import { PAL, snowOn, gable, weigh, netRoof, firewood, strung, fish, drum, chimneySmoke } from './village.js';

const PI = Math.PI, shade = (c, k) => shadeRaw(c, k, 0.5), rnd = (i, s = 1) => hash3(i, s, 5, 23);
const { x: X, z0: Z0, z1: Z1, porch: PZ, floor: F, door: DW, h: H } = INN, ZM = (Z0 + Z1) / 2, D = Z1 - Z0, RZ = -0.4;
const LOOK = {
  field: { name: '범골주막', post: C.wood, wall: '#efd9aa', low: C.clayD, floor: '#b98350', stone: C.stoneD, top: '#cbb68e', dr: C.wood, sign: '#4a2a20', cur: ['#c8483c', '#f6ecd8'], lamp: ['#ff8a5a', '#ffb45a'], seat: ['#c8483c', '#33539e', '#e0b440', '#3f9a78'], scr: ['#f4e6c0', '#7fae5c', '#d8624a'] },
  sea: { name: '갯마을주막', post: PAL.sea.woodD, wall: PAL.sea.lime, low: PAL.sea.stone, floor: '#a89d88', stone: PAL.sea.stone, top: '#b4b4aa', dr: PAL.sea.blue, sign: '#22415a', cur: ['#3f7f9e', '#f1f3ee'], lamp: ['#8fd0f0', '#ffd27a'], seat: ['#3f7f9e', '#e8e2d2', '#d8703a', '#2c5d78'], scr: ['#e8f0ec', '#4f94ac', '#d8703a'] },
  mt: { name: '산채주막', post: PAL.mt.logD, wall: PAL.mt.chink, low: PAL.mt.stone, floor: '#9c6a40', stone: PAL.mt.stone, top: '#a89a80', dr: PAL.mt.logD, sign: '#4a2a20', cur: ['#8f2d25', '#e2c890'], lamp: ['#ff8a5a', '#ffb45a'], seat: ['#8a6a4e', '#b83a2c', '#5a7a4a', '#a88a5e'], scr: ['#ecdcb4', '#6a7f58', '#b83a2c'] },
  snow: { name: '화덕주막', post: PAL.snow.woodD, wall: PAL.snow.lime, low: PAL.snow.stone, floor: '#8f6248', stone: PAL.snow.stone, top: '#c3c8cc', dr: PAL.snow.wood, sign: '#2c3a58', cur: ['#4a6a9c', '#f0e6d2'], lamp: ['#ffb060', '#ffd27a'], seat: ['#a8503c', '#4a6a9c', '#d8b04a', '#e8e0d2'], scr: ['#eef2f6', '#7f9cc4', '#c8586a'] },
  reed: { name: '벼랑주막', post: '#6a5848', wall: '#efe6cf', low: '#8d8478', floor: '#ad8a60', stone: '#8d8a84', top: '#c4b89c', dr: '#5f7a4a', sign: '#3a4a2e', cur: ['#e0a83a', '#fbf4e2'], lamp: ['#ffd27a', '#ffb24a'], seat: ['#e0a83a', '#5f8a6a', '#c86a4a', '#efe6cf'], scr: ['#f6eed6', '#c9a85c', '#6a9a8c'] },
  susu: { name: '감나무주막', post: '#5a3424', wall: '#e8b080', low: '#9a4e38', floor: '#a8714a', stone: '#8a6a5a', top: '#c4a184', dr: '#5a3424', sign: '#5a2a1c', cur: ['#d8702a', '#f8ead0'], lamp: ['#ff9a4a', '#ffc06a'], seat: ['#d8702a', '#8c4a36', '#e0b440', '#f0dcc0'], scr: ['#f6e6c8', '#c8553a', '#e8953a'] },
  star: { name: '달배주막', post: '#37325a', wall: '#e6e6f4', low: '#7478a4', floor: '#8f88b0', stone: '#6a6e92', top: '#b0b4d0', dr: '#37325a', sign: '#262c5c', cur: ['#3c4a9a', '#e8eaf8'], lamp: ['#8fb4ff', '#ffe08a'], seat: ['#5a66ae', '#c8a8e8', '#e8eaf8', '#ffd27a'], scr: ['#e8eaf8', '#7484cc', '#ffd27a'] },
};
export const innLook = (k) => LOOK[k] || LOOK.field;

// 벽 한 쪽: x 를 따라 x0..x1, 바깥이 +z. 안팎이 모두 보이므로 창과 띠를 양쪽에 붙인다. win: 창의 자리들
function side(P, L, look, x0, x1, win = [], shelf = null) {
  const w = x1 - x0, xc = (x0 + x1) / 2, th = 0.22, back = new Part(P.K, ...P.p(0, 0, 0), P.yaw + PI);
  if (look === 'mt') {
    const n = 9, st = H / n, S = PAL.mt;
    P.box(S.chink, w, H, 0.14, xc, F + H / 2, 0);
    for (let i = 0; i < n; i++) P.log([S.log, S.logD, S.logL][Math.floor(rnd(i, w * 10) * 3)], st * 0.53, w + 0.3, xc, F + st * (i + 0.5), 0);
  } else {
    P.box(L.wall, w, H, th, xc, F + H / 2, 0);
    const lh = look === 'snow' ? 1.25 : look === 'sea' ? 1.05 : 0.7;
    P.wall(L.low, 3, w + 0.02, lh, th + (look === 'snow' ? 0.34 : 0.1), xc, F, 0);
    P.box(L.post, w, 0.12, th + 0.1, xc, F + lh + 0.05, 0);
    for (let i = 0, n = Math.max(1, Math.round(w / 2.4)); i <= n; i++) P.box(L.post, 0.24, H, th + 0.14, x0 + (w * i) / n, F + H / 2, 0);
  }
  P.box(L.post, w + 0.2, 0.28, th + 0.16, xc, F + H - 0.12, 0);
  for (const x of win) { for (const Q of [P, back]) { const s = Q === back ? -1 : 1, d = look === 'mt' ? 0.21 : look === 'snow' ? 0.3 : 0.15; Q.box(L.post, 1.5, 0.98, 0.06, x * s, F + 1.75, d - 0.03); door(Q, x * s, F + 1.75, d, 1.24, 0.74, 3, 2, L.dr); } }
  if (shelf) shelf(back);
}
const PART = {
  // 앞벽: 가운데가 트인 문, 드리운 천, 툇마루 기둥과 등, 현판
  f(K, look) {
    const L = innLook(look), P = new Part(K, 0, 0, Z1), Q = new Part(K);
    side(P, L, look, -X, -DW, [-3.85]); side(P, L, look, DW, X, [3.85]);
    P.box(L.post, DW * 2 + 0.3, 0.5, 0.3, 0, F + H - 0.235, 0);
    for (const s of [1, -1]) { P.box(L.post, 0.26, H, 0.34, s * DW, F + H / 2, 0); P.tbox(shade(L.dr, 0.06), BAND.board, 2, 1.5, 2.2, 0.08, s * (DW + 0.82), F + 1.12, 0.26, [0, s * 0.12, 0], { faces: 'all' }); for (const y of [0.5, 1.7]) P.box(L.post, 1.44, 0.1, 0.05, s * (DW + 0.82), F + y, 0.32, [0, s * 0.12, 0]); }
    for (let i = 0; i < 4; i++) { const x = -DW + 0.16 + i * 0.75; cloth(P, [x, F + H - 0.5, 0.17], [x + 0.7, F + H - 0.5, 0.17], 0.72, L.cur[i % 2], 0.12, { ph: i * 0.7, cols: [L.cur[i % 2], L.cur[i % 2], L.cur[i % 2], L.cur[1 - (i % 2)]] }); }
    // 툇마루 기둥
    for (const x of [-5.95, -2.15, 2.15, 5.95]) { if (look === 'mt') Q.tube(L.post, [x, 0.2, PZ - 0.16], [x, F + H, PZ - 0.16], 0.15, 0.13, 8); else Q.cyl(L.post, 0.12, 0.13, H, 8, x, F + H / 2, PZ - 0.16); Q.cyl(L.stone, 0.2, 0.25, 0.16, 8, x, F + 0.04, PZ - 0.16); }
    Q.box(L.post, 12.3, 0.2, 0.2, 0, F + H - 0.12, PZ - 0.16);
    plaque(Q, L.name, 0, F + H - 0.42, PZ + 0.04, 2.9, 0.7, L.sign, C.gold, 0.1);
    for (const x of [-4.1, 4.1]) paperLamp(Q, x, F + H - 0.72, PZ - 0.1, L.lamp[0], L.lamp[1], 0.24);
    paperLamp(Q, -2.15, F + H - 1.0, PZ + 0.12, L.lamp[0], L.lamp[1], 0.17); paperLamp(Q, 2.15, F + H - 1.0, PZ + 0.12, L.lamp[0], L.lamp[1], 0.17);
    // 문 옆 살림
    if (look === 'field') { strung(Q, -5.5, F + H - 0.5, PZ - 0.16, 9, 0.3, ['#f4c23a', '#f7d86a', '#e0382a'], 0.14, 0.28); Q.jar('#6a4030', 0.36, 5.2, F, Z1 + 0.6).jar('#7f5038', 0.28, 4.55, F, Z1 + 0.55); }
    else if (look === 'sea') { for (let i = 0; i < 12; i++) fish(Q, -5.4 + i * 0.27, F + H - 0.55, PZ - 0.16, 1, i % 2 ? '#8fa3b4' : '#b08a78', 0.4); for (const [x, y, r, c] of [[5.4, 1.5, 0.24, '#58b7a6'], [5.5, 1.05, 0.2, '#d8703a'], [5.25, 1.1, 0.18, '#5aa0cf']]) Q.orb(c, r, x, F + y, Z1 + 0.42, null, 9, 7, { color2: '#e6faf4' }); }
    else if (look === 'mt') { firewood(Q, 2.4, 1.1, 0.5, 4.6, F, Z1 + 0.55, 5); Q.tube('#e8dcc0', [-0.1, F + H + 0.02, PZ + 0.1], [-0.8, F + H + 0.5, PZ + 0.16], 0.08, 0.02, 6).tube('#e8dcc0', [0.1, F + H + 0.02, PZ + 0.1], [0.8, F + H + 0.5, PZ + 0.16], 0.08, 0.02, 6); }
    else if (look === 'snow') { firewood(Q, 2.6, 1.2, 0.5, 4.5, F, Z1 + 0.6, 6); strung(Q, -5.5, F + H - 0.5, PZ - 0.16, 9, 0.3, ['#c0462e', '#e8dcc8'], 0.14, 0.28); }
    else if (look === 'susu') { for (let i = 0; i < 11; i++) for (const s of [1, -1]) gamString(Q, s * (2.6 + i * 0.3), F + H - 0.3, PZ - 0.16, 4 + (i % 3), 0.2, i % 2 === 0, i); Q.jar('#7c3e2c', 0.36, 5.2, F, Z1 + 0.6).jar('#94503a', 0.28, 4.55, F, Z1 + 0.55); }
    else if (look === 'star') { for (let i = 0; i < 6; i++) starLamp(Q, -5.5 + i * 0.52, F + H - 0.62 - (i % 2) * 0.12, PZ - 0.1, 0.17, 0, i % 2 ? 'blue' : 'gold'); Q.jar('#5a5e8c', 0.36, 5.2, F, Z1 + 0.6).jar('#7478a4', 0.28, 4.55, F, Z1 + 0.55); }
    else { for (let i = 0; i < 5; i++) for (let k = 0; k < 4; k++) { const a = (k * PI) / 2 + i, x = -5.3 + i * 0.6; Q.det(['#e8788e', '#f4c04a', '#4f9ac4'][i % 3], 0.2, 0.12, 0.02, x + Math.cos(a) * 0.12, F + H - 0.6 + Math.sin(a) * 0.12, PZ - 0.05, [0, 0, a]); } Q.jar('#8a6a4a', 0.34, 5.2, F, Z1 + 0.6); }
    const y = F + 0.3; Q.box(L.post, 2.4, 0.08, 0.5, -4.6, y, Z1 + 0.62).box(L.post, 0.1, 0.3, 0.4, -5.6, F + 0.14, Z1 + 0.62).box(L.post, 0.1, 0.3, 0.4, -3.6, F + 0.14, Z1 + 0.62);
  },
  b(K, look) {
    const L = innLook(look), P = new Part(K, 0, 0, Z0, PI);
    side(P, L, look, -X, X, [], (Q) => {      // 안쪽: 그릇 선반(부뚜막 위)과 벽에 건 것
      for (const y of [1.55, 2.05]) { Q.box(L.post, 4.4, 0.07, 0.34, -3.4, F + y, 0.3); for (let i = 0; i < 9; i++) { const x = -5.3 + i * 0.47, k = rnd(i, y * 9); if (k < 0.3) Q.cyl('#f3eee0', 0.13, 0.08, 0.1, 8, x, F + y + 0.09, 0.3); else if (k < 0.55) Q.cyl('#9ac4b4', 0.12, 0.08, 0.17, 8, x, F + y + 0.12, 0.3); else Q.jar(['#6a4432', '#8a5a3e', '#4e3a34'][i % 3], 0.1 + k * 0.03, x, F + y + 0.04, 0.3); } }
      if (look === 'sea') { for (let i = 0; i < 6; i++) fish(Q, 0.6 + i * 0.3, F + 2.15, 0.28, 1, '#8fa3b4', 0); } else strung(Q, 0.4, F + 2.2, 0.26, 7, 0.24, look === 'mt' ? ['#7a9a4a', '#a8a45a'] : ['#e0382a', '#f3efe2'], 0.13, 0.28);
    });
    if (look !== 'mt') for (const x of [-4.2, 4.2]) P.box(L.post, 0.9, 0.5, 0.1, x, F + 2.1, 0.1);
    firewood(P, 3.4, 1.15, 0.6, 3.6, 0, 0.72, 9);
  },
  l(K, look) { const L = innLook(look); side(new Part(K, -X, 0, ZM, -PI / 2), L, look, -D / 2, D / 2, [1.9], (Q) => { Q.orb('#caa05c', 0.36, 2.3, F + 1.9, 0.2, [1, 1, 0.16], 10, 6).orb('#b98a4c', 0.28, 1.6, F + 1.8, 0.2, [1, 1, 0.16], 10, 6); }); },
  r(K, look) { const L = innLook(look); side(new Part(K, X, 0, ZM, PI / 2), L, look, -D / 2, D / 2, [-1.6, 1.0]); },
  roof(K, look) {
    const L = innLook(look), y0 = F + H - 0.04, P = new Part(K);
    if (look === 'mt') { const S = PAL.mt, o = { z: RZ, a: 7.25, b: 5.6, y0: y0 - 0.15, rise: 3.5, color: S.shingle, color2: S.shingleL, under: S.logL, edge: S.logD, rake: S.logD, ridge: 'log', wall: S.logL, hw: X, hd: 3.3, yw: F + H - 0.1, bow: 0.22 }; weigh(P, gable(K, o), o, [0.2, 0.46, 0.74]); }
    else if (look === 'star') hull(K, { a: 8.3, b: 5.7, y0: y0 + 0.1, rise: 3.7, z: RZ, tip: 1.7, n: 9 });
    else {
      const T = { field: [C.thatchD, C.thatch, 3.0, 0.62], sea: [PAL.sea.thatchD, PAL.sea.thatch, 2.7, 0.62], snow: [PAL.snow.thatchD, PAL.snow.thatch, 3.7, 0.84], reed: ['#b9ab8c', '#ece0c4', 2.8, 0.7], susu: ['#a4683a', '#d8a05c', 3.3, 0.7] }[look];
      const o = { tex: 'thatch', a: 7.4, b: 5.55, z: RZ, y0, rise: T[2], prof: T[3], round: 4, sx: 12, sz: 9, thick: 0.44, color: T[0], color2: T[1], edge: shade(T[0], -0.05), under: L.floor };
      addRoof(K, o); if (look === 'snow') snowOn(K, o, 0.1); if (look === 'sea' || look === 'reed') netRoof(P, o, look === 'reed' ? '#9a8a64' : undefined);
    }
    // 부엌 굴뚝
    if (look === 'snow' || look === 'mt') P.wall(L.stone, 2.2, 0.95, 5.6, 0.95, -5.4, F, Z0 - 0.62).box(shade(L.stone, 0.1), 1.15, 0.18, 1.15, -5.4, F + 5.66, Z0 - 0.62);
    else { drum(new Part(K, -5.6, 0, Z0 - 0.8), L.stone, 0.5, 0.36, 5.2, 0, 10, 1.5); P.cyl(shade(L.stone, 0.12), 0.46, 0.44, 0.16, 10, -5.6, 5.25, Z0 - 0.8); }
    chimneySmoke(P, -5.5, look === 'snow' || look === 'mt' ? F + 5.9 : 5.6, Z0 - 0.7);
  },
};
export function innFloor(look) {
  const K = kit(), P = new Part(K), L = innLook(look);
  P.tbox(L.stone, BAND.stone, 3.6, X * 2 + 0.7, F - 0.04, PZ - Z0 + 0.35, 0, (F - 0.04) / 2, (PZ + Z0) / 2, null, { vt: [0, 0.5] }).box(L.top, X * 2 + 0.8, 0.06, PZ - Z0 + 0.45, 0, F - 0.06, (PZ + Z0) / 2);
  planks(P, L.floor, X * 2 - 0.1, 0.06, D - 0.1, 0, F - 0.02, ZM, 15); planks(P, shade(L.floor, 0.05), X * 2, 0.06, PZ - Z1 - 0.1, 0, F - 0.02, (PZ + Z1) / 2 + 0.05, 4);
  P.box(shade(L.stone, 0.12), 3.6, 0.17, 0.62, 0, 0.09, PZ + 0.5);
  return finishKit(K);
}
export function innStuff(look) {
  const K = kit(), P = new Part(K, 0, F, 0), L = innLook(look), W = L.post;
  // 상과 방석
  TABLES.forEach(([x, z], t) => {
    const c = shade(look === 'mt' ? '#8a5632' : '#7a4630', 0.04), h = TABLE.h;
    P.tbox(c, BAND.wood, 4, TABLE.w, 0.07, TABLE.d, x, h, z, null, { faces: 'top' }); P.box(shade(c, -0.1), TABLE.w - 0.16, 0.1, TABLE.d - 0.16, x, h - 0.08, z);
    for (const a of [1, -1]) for (const b of [1, -1]) P.box(shade(c, -0.12), 0.09, h, 0.09, x + a * (TABLE.w / 2 - 0.12), h / 2, z + b * (TABLE.d / 2 - 0.11));
    P.cyl('#e8dcc0', 0.05, 0.08, 0.12, 8, x + 0.02, h + 0.1, z); K.Lm.orb(0.055, '#ffd98a', { pos: P.p(x + 0.02, h + 0.2, z), scale: [0.8, 1.3, 0.8] }, 7, 5);
  });
  SEATS.forEach(([x, z, r], i) => { P.orb(L.seat[i % 4], 0.34, x, 0.04, z, [1, 0.22, 1], 12, 6, { color2: shade(L.seat[i % 4], 0.14), rot: [0, r, 0] }); });
  // 술청: 앞판과 상판, 술독과 잔
  P.tbox(shade(W, 0.06), BAND.board, 2.4, 3.4, 0.86, 0.5, -3.8, 0.43, -1.9, null, { faces: 'all' }).tbox(shade(L.floor, 0.1), BAND.wood, 5, 3.62, 0.09, 0.72, -3.8, 0.9, -1.9, null, { faces: 'top' });
  cloth(P, [-5.3, 0.82, -1.62], [-2.3, 0.82, -1.62], 0.44, L.cur[0], 0.02, { nx: 8, cols: [L.cur[0], L.cur[0], L.cur[1]] });
  P.jar('#5c3a2c', 0.24, -5.1, 0.94, -1.95).jar('#8a5a3e', 0.18, -4.6, 0.94, -2.0); for (let i = 0; i < 5; i++) P.cyl('#f3eee0', 0.085, 0.055, 0.09, 8, -4.1 + (i % 3) * 0.19, 0.99 + Math.floor(i / 3) * 0.08, -1.9 + (i % 2) * 0.05);
  P.cyl('#d2a662', 0.26, 0.19, 0.13, 10, -3.3, 1.0, -1.88); for (let i = 0; i < 5; i++) P.K.D.orb(0.085, look === 'snow' ? '#f6efe0' : '#e8b86a', { pos: P.p(-3.3 + Math.sin(i * 1.25) * 0.12, 1.08, -1.88 + Math.cos(i * 1.25) * 0.12) }, 7, 5);
  P.cyl('#b08a4a', 0.1, 0.09, 0.26, 9, -2.6, 1.07, -1.95).cyl('#8a6a38', 0.105, 0.105, 0.04, 9, -2.6, 1.14, -1.95);
  // 부뚜막: 가마솥 둘과 아궁이 불
  P.box('#c9a06a', 4.9, 0.72, 0.84, -3.4, 0.36, -4.4).box('#e0c08c', 5.0, 0.08, 0.92, -3.4, 0.74, -4.4);
  for (const x of [-4.6, -3.0]) { P.cyl(C.iron, 0.46, 0.3, 0.24, 14, x, 0.84, -4.4).orb('#4a4c54', 0.44, x, 0.95, -4.4, [1, 0.32, 1], 14, 6).cyl('#2c2d33', 0.06, 0.06, 0.08, 7, x, 1.12, -4.4); P.box(C.ink, 0.56, 0.42, 0.06, x, 0.24, -3.97); K.Lm.box(0.42, 0.26, 0.05, '#ff6a1a', { pos: P.p(x, 0.18, -3.95), color2: '#ffd24a' }); }
  P.tbox('#c49a64', BAND.wood, 3, 0.7, 0.09, 0.5, -1.6, 0.83, -4.4, null, { faces: 'top' }).box('#c9ccd2', 0.34, 0.02, 0.12, -1.55, 0.89, -4.3, [0, 0.5, 0]).K.D.orb(0.1, look === 'sea' ? '#d87a6a' : '#8cc763', { pos: P.p(-1.75, 0.92, -4.45), scale: [1.5, 0.7, 0.8] }, 7, 5);
  P.jar('#6a4030', 0.42, -5.4, 0, -3.1); firewood(P, 0.9, 0.5, 0.5, -0.55, 0, -4.45, 4, 0.09);
  // 가운데 화로
  P.cyl('#5a5048', 0.44, 0.3, 0.34, 12, HEARTH[0], 0.2, HEARTH[1]).cyl('#8a7a66', 0.46, 0.46, 0.07, 12, HEARTH[0], 0.39, HEARTH[1]).cyl('#3a3230', 0.36, 0.36, 0.02, 12, HEARTH[0], 0.42, HEARTH[1]);
  K.Lm.orb(0.3, '#ff7a2a', { pos: P.p(HEARTH[0], 0.4, HEARTH[1]), scale: [1, 0.36, 1], color2: '#ffd24a' }, 10, 6);
  if (look === 'snow' || look === 'mt') { P.cyl(C.iron, 0.2, 0.26, 0.24, 10, HEARTH[0], 0.6, HEARTH[1]).tube(C.iron, [HEARTH[0] - 0.2, 0.7, HEARTH[1]], [HEARTH[0] + 0.2, 0.7, HEARTH[1]], 0.02, 0.02, 4); }
  // 가야금 타는 자리와 병풍
  P.tbox(shade(L.floor, 0.08), BAND.wood, 5, 2.3, 0.2, 1.56, STAGE[0], 0.1, STAGE[1], null, { faces: 'top' }).box(L.seat[1], 1.7, 0.03, 1.1, STAGE[0], 0.22, STAGE[1] + 0.05).box(L.seat[2], 1.84, 0.02, 1.24, STAGE[0], 0.212, STAGE[1] + 0.05);
  const screen = (x, z, n, w) => { for (let i = 0; i < n; i++) { const a = i % 2 ? 0.34 : -0.34, px = x + (i - (n - 1) / 2) * w * 0.95; P.box(W, w, 1.7, 0.05, px, 0.86, z, [0, a, 0]).det(L.scr[0], w - 0.12, 1.5, 0.06, px, 0.9, z + 0.004, [0, a, 0]); const s = new Part(K, ...P.p(px, 0, z), a); for (let k = 0; k < 4; k++) { const u = (rnd(i * 5 + k, 3) - 0.5) * w * 0.5, v = 0.5 + k * 0.28; s.det(k % 2 ? L.scr[1] : shade(L.scr[1], -0.12), 0.03, 0.34, 0.012, u * 0.4, v, 0.045, [0, 0, u * 2]); K.D.orb(0.07, k % 3 ? L.scr[2] : L.scr[1], { pos: s.p(u, v + 0.12, 0.045), scale: [1, 1, 0.2], rot: [0, a, 0] }, 6, 4); } } };
  screen(STAGE[0] - 0.02, STAGE[1] - 0.68, 4, 0.6); 
  { const Q = new Part(K, ...P.p(STAGE[0], 0.22, STAGE[1] + 0.32), -0.3); for (const s of [1, -1]) Q.box('#6a3d27', 0.08, 0.12, 0.32, s * 0.5, 0.06, 0); Q.tbox('#9a5a34', BAND.wood, 3, 1.5, 0.08, 0.3, 0, 0.17, 0, null, { faces: 'top' }); for (let i = 0; i < 6; i++) Q.det('#fbf2d8', 1.3, 0.008, 0.008, 0, 0.26, -0.1 + i * 0.04).det('#d8b070', 0.03, 0.05, 0.02, -0.35 + i * 0.13, 0.235, -0.1 + i * 0.04); }
  // 등잔대와 화분, 졸고 있는 고양이
  for (const [x, z] of [[-1.85, 2.0], [5.45, -0.35], [-5.55, -0.7], [1.9, -4.35]]) { P.cyl(W, 0.2, 0.24, 0.08, 9, x, 0.04, z).tube(W, [x, 0.08, z], [x, 1.2, z], 0.035, 0.03, 6).cyl(W, 0.16, 0.12, 0.05, 9, x, 1.2, z); K.Lm.lathe([[0.1, 0], [0.17, 0.1], [0.16, 0.28], [0.1, 0.36]], 8, L.lamp[1], { pos: P.p(x, 1.24, z), color2: L.lamp[0] }); P.cyl(W, 0.11, 0.12, 0.04, 8, x, 1.62, z); }
  { const [x, z] = [0.95, -0.55], c = look === 'snow' ? '#f2efe8' : look === 'sea' ? '#8d8a88' : '#e0953f', l = shade(c, 0.2); P.orb(c, 0.24, x, 0.13, z, [1.25, 0.62, 0.95], 11, 7, { color2: l }).orb(c, 0.13, x - 0.24, 0.16, z + 0.12, [1, 0.88, 1], 9, 7, { color2: l }); for (const s of [1, -1]) P.cone(c, 0.05, 0.09, 4, x - 0.24 + s * 0.075, 0.28, z + 0.11); P.tube(c, [x + 0.28, 0.08, z], [x + 0.05, 0.07, z + 0.28], 0.045, 0.045, 6).tube(c, [x + 0.05, 0.07, z + 0.28], [x - 0.14, 0.07, z + 0.27], 0.045, 0.03, 6); for (const s of [1, -1]) P.det('#3a2c28', 0.045, 0.012, 0.012, x - 0.26 + s * 0.05, 0.17, z + 0.245); }
  // 단골들의 상에는 늘 먹던 것이 놓여 있다
  for (const [t, s] of [[1, 1], [2, -1], [3, 1]]) spread(P, TABLES[t][0], TABLE.h + 0.035, TABLES[t][1], look, s);
  return finishKit(K);
}
// 한 상: 고을마다 다른 상차림
function spread(P, x, y, z, look, flip = 1) {
  const D2 = P.K.D, bowl = (dx, dz, r, c, soup, bits = []) => { P.cyl(c, r, r * 0.62, r * 0.7, 11, x + dx, y + r * 0.35, z + dz).cyl(soup, r * 0.88, r * 0.88, 0.012, 11, x + dx, y + r * 0.66, z + dz); bits.forEach((b, i) => D2.orb(r * 0.26, b, { pos: P.p(x + dx + Math.sin(i * 2.2) * r * 0.45, y + r * 0.7, z + dz + Math.cos(i * 2.2) * r * 0.45), scale: [1, 0.5, 1] }, 6, 4)); };
  const plate = (dx, dz, r, bits, n = 6) => { P.cyl('#f3f0e6', r, r * 0.7, 0.035, 12, x + dx, y + 0.018, z + dz); for (let i = 0; i < n; i++) D2.orb(r * 0.26, bits[i % bits.length], { pos: P.p(x + dx + Math.sin(i * 1.1) * r * 0.55, y + 0.05, z + dz + Math.cos(i * 1.1) * r * 0.55), scale: [1.1, 0.42, 0.8], rot: [0, i, 0] }, 6, 4); };
  const f = flip;
  if (look === 'sea') { plate(-0.3 * f, 0.04, 0.24, ['#ffd0c4', '#ffe8e0', '#f49a88'], 9); bowl(0.28 * f, -0.12, 0.17, '#4a3a34', '#e0683a', ['#f3efe2', '#d8483a', '#5f9e48']); plate(0.28 * f, 0.24, 0.12, ['#5f9e48', '#8cc763'], 4); }
  else if (look === 'mt') { bowl(-0.26 * f, 0.05, 0.2, '#8a5a34', '#f6efda', ['#7cba58', '#e8823a', '#8a5a3a', '#f4cf4a']); plate(0.26 * f, -0.12, 0.17, ['#5f9e48', '#86b85a'], 7); plate(0.26 * f, 0.22, 0.13, ['#b8763a', '#d89a5a'], 5); }
  else if (look === 'snow') { bowl(-0.26 * f, 0.02, 0.21, '#e8e2d4', '#f4e2b0', ['#fff8ea', '#fff8ea', '#fff8ea', '#7cba58']); bowl(0.24 * f, -0.14, 0.13, '#4a5a7a', '#fbf6ea'); plate(0.26 * f, 0.2, 0.15, ['#c0462e', '#e8dcc8'], 5); }
  else if (look === 'reed') { bowl(-0.26 * f, 0.04, 0.2, '#e8e2d4', '#b9a084', ['#c4ac90', '#d8c4a4', '#e0382a', '#7cba58']); plate(0.26 * f, 0.0, 0.21, ['#e8b04a', '#f4d07a', '#8cc763'], 8); }
  else { bowl(-0.28 * f, 0.05, 0.19, '#5a4438', '#d8904a', ['#f3efe2', '#a85a3a', '#7cba58']); bowl(0.2 * f, -0.18, 0.13, '#f3eee0', '#fffaf0', ['#ffffff']); plate(0.3 * f, 0.16, 0.13, ['#e0482e', '#f0785a'], 5); }
  P.cyl('#8a5a3e', 0.075, 0.09, 0.16, 9, x + 0.02 * f, y + 0.08, z + 0.27).cyl('#f3eee0', 0.055, 0.035, 0.05, 8, x - 0.12 * f, y + 0.025, z + 0.3);
}
export function dishGroup(look) { const K = kit(); spread(new Part(K), 0, 0, 0, look); return makeGroup(finishKit(K), 'dish'); }
const one = (parts, look, name) => { const K = kit(); for (const p of parts) PART[p](K, look); return makeGroup(finishKit(K), name); };
export const innOuter = (look) => one(['roof', 'f', 'b', 'l', 'r'], look, 'inn');
export const innPart = (look, k) => one([k], look, 'inn-' + k);
export const innFloorGroup = (look) => makeGroup(innFloor(look), 'inn-floor');
export const innStuffGroup = (look) => makeGroup(innStuff(look), 'inn-stuff');
// 보기용(도면 도구, 시작 화면): 바깥 모습 통째로
BUILD.tavern = (K, look) => { for (const p of ['roof', 'f', 'b', 'l', 'r']) PART[p](K, look || 'field'); };
BUILD.innside = (K, look) => { PART.b(K, look); PART.l(K, look); };

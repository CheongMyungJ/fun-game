// 우리 집의 집채와 담, 대문. 치수는 shared/plot.js. 원점 = 집터 가운데의 땅, 앞(대문)이 +Z
//   buildHouse(lv) → { floor, roof, walls: { f, b, l, r } }   방 안을 들여다볼 때 지붕과 앞을 가리는 벽을 따로 감출 수 있게 나눠 짓는다
//   buildYard(lv)  → 담과 대문
import { HOUSE, PLOT, GATE, KEEP } from '@shared/plot.js';
import { kit, Part, addRoof, door, planks, paperLamp, plaque, finishKit, makeGroup, C, BAND } from './structures.js';
import { shade as shadeRaw } from './util.js';

const PI = Math.PI, H = HOUSE;
const shade = (c, k) => shadeRaw(c, k, 0.5);
const ZC = (H.z0 + H.z1) / 2, D = H.z1 - H.z0, W = H.x * 2, HI = 2.75, T = H.wall;       // HI 벽 높이
const STYLE = {
  1: { wall: C.clay, low: C.clayD, post: C.wood, beam: C.woodD, base: C.stoneD, top: '#c6b08a', floor: '#dcbc80', inner: '#efe0bd', innerLow: '#c9ac78' },
  2: { wall: C.plaster, low: '#d8c8a8', post: C.woodD, beam: C.woodD, base: C.stone, top: '#c9c7bb', floor: '#e4c283', inner: '#f6ecd2', innerLow: '#b98a5c' },
  3: { wall: C.plaster, low: '#cfd3cc', post: C.red, beam: C.redD, base: C.stone, top: '#d6d4c8', floor: '#c99058', inner: '#faf2dd', innerLow: '#8f5a3c' },
};
const POSTS = [-H.x, -4.6, -H.door, H.door, 4.6, H.x];

function wallPart(S, lv, side) {
  const K = kit(), y0 = H.floor;
  // 벽마다 바깥을 +z 로 보는 자리를 잡는다
  const L = side === 'f' || side === 'b' ? W : D;
  const P = side === 'f' ? new Part(K, 0, y0, H.z1, 0) : side === 'b' ? new Part(K, 0, y0, H.z0, PI) : side === 'l' ? new Part(K, -H.x, y0, ZC, -PI / 2) : new Part(K, H.x, y0, ZC, PI / 2);
  const slab = (x0, x1, yb, yt) => {
    const w = x1 - x0, x = (x0 + x1) / 2, h = yt - yb, y = (yb + yt) / 2;
    P.box(S.wall, w, h, T, x, y, T / 2);
    P.box(S.inner, w, h, T, x, y, -T / 2);
  };
  const low = (x0, x1) => {
    const w = x1 - x0, x = (x0 + x1) / 2;
    P.tbox(S.low, BAND.stone, 3, w, 0.62, 0.06, x, 0.31, T + 0.03);
    P.box(S.innerLow, w, 0.34, 0.05, x, 0.17, -T - 0.02);
    P.box(S.post, w, 0.09, 0.08, x, 0.68, T + 0.03);
  };
  const win = (x, w, h, y) => {
    door(P, x, y, T + 0.02, w, h, 3, 2, S.post);
    const Q = new Part(K, ...P.p(x, 0, -T - 0.02), P.yaw + PI);
    door(Q, 0, y, 0, w, h, 3, 2, S.beam);
  };
  if (side === 'f') {
    slab(-H.x, -H.door, 0, HI); slab(H.door, H.x, 0, HI); slab(-H.door, H.door, 2.25, HI);
    low(-H.x, -H.door); low(H.door, H.x);
    for (const s of [1, -1]) {
      win(s * 6.05, 1.7, 1.2, 1.5);
      // 옆으로 밀어 둔 미닫이
      door(P, s * (H.door + 0.95), 1.12, T + 0.12, 1.55, 2.06, 3, 5, S.beam);
    }
    P.box(S.beam, H.door * 2 + 0.3, 0.14, T * 2 + 0.1, 0, 2.24, 0);
    P.box(S.beam, W, 0.07, 0.08, 0, 2.28, T + 0.1);
  } else {
    slab(-L / 2, L / 2, 0, HI); low(-L / 2, L / 2);
    if (side === 'b') for (const x of [-3.15, 3.15]) win(x, 1.7, 0.95, 1.6); else win(0, 1.8, 1.1, 1.52);
  }
  const posts = side === 'f' || side === 'b' ? POSTS : [-D / 2, -1.4, 1.4, D / 2];
  for (const x of posts) P.box(S.post, 0.28, HI, 0.44, x, HI / 2, 0);
  P.box(S.beam, L + 0.36, 0.26, 0.46, 0, HI - 0.13, 0);
  if (lv === 3) P.tbox('#ffffff', BAND.dan, 1.8, L + 0.3, 0.24, 0.05, 0, HI - 0.14, 0.24, null, { faces: 'all' });
  return makeGroup(finishKit(K), 'wall_' + side);
}

function floorPart(S, lv) {
  const K = kit(), P = new Part(K), y = H.floor, zf = H.porch, z0 = H.z0 - 0.45, depth = zf - z0;
  // 기단과 디딤돌
  P.tbox(S.base, BAND.stone, 3.6, W + 1, y - 0.1, depth + 0.2, 0, (y - 0.1) / 2, z0 + depth / 2, null, { vt: [0, 0.5] });
  P.box(S.top, W + 1.12, 0.08, depth + 0.32, 0, y - 0.1, z0 + depth / 2);
  P.box(C.stoneL, 3.2, 0.24, 0.8, 0, 0.12, H.step - 0.28); P.box(C.stone, 2.3, 0.14, 0.42, 0, 0.3, H.porch + 0.24);
  for (const s of [1, -1]) P.det('#fbf6ea', 0.12, 0.07, 0.26, 0.5 + s * 0.09, 0.4, H.porch + 0.26, [0, s * 0.1, 0]);      // 벗어 둔 고무신
  // 방바닥과 툇마루
  if (lv === 3) planks(P, S.floor, W, 0.1, D, 0, y - 0.05, ZC, 16);
  else {
    P.box(S.floor, W, 0.1, D, 0, y - 0.05, ZC);
    for (let i = 1; i < 6; i++) P.det(shade(S.floor, -0.12), 0.025, 0.006, D, -H.x + (W * i) / 6, y + 0.002, ZC);
    for (let i = 1; i < 4; i++) P.det(shade(S.floor, -0.12), W, 0.006, 0.025, 0, y + 0.002, H.z0 + (D * i) / 4);
  }
  planks(P, C.woodL, W + 0.5, 0.12, zf - H.z1 - 0.1, 0, y - 0.05, (zf + H.z1) / 2 + 0.02, 4);
  P.box(C.wood, W + 0.5, 0.26, 0.1, 0, y - 0.16, zf - 0.02);
  // 처마를 받치는 앞 기둥
  for (const x of POSTS) {
    P.cyl(C.stoneD, 0.2, 0.25, 0.14, 8, x, y + 0.02, zf - 0.22);
    P.cyl(S.post, lv === 3 ? 0.14 : 0.115, lv === 3 ? 0.155 : 0.13, HI, 9, x, y + HI / 2, zf - 0.22);
  }
  // 문턱
  P.box(S.beam, H.door * 2, 0.05, T * 2, 0, y + 0.01, H.z1);
  return makeGroup(finishKit(K), 'floor');
}

function roofPart(S, lv) {
  const K = kit(), P = new Part(K), zc = (H.z0 + H.porch) / 2 - 0.1, y0 = H.floor + HI + 0.02, zf = H.porch - 0.22;
  P.box(S.beam, W + 0.5, 0.22, 0.22, 0, y0 - 0.13, zf);
  for (const x of POSTS) P.box(S.beam, 0.16, 0.18, zf - H.z1, x, y0 - 0.13, (zf + H.z1) / 2);
  if (lv === 1) {
    addRoof(K, { tex: 'thatch', a: 8.7, b: 6.0, y0, rise: 2.7, round: 4.4, sx: 12, sz: 8, z: zc, thick: 0.38, color: C.thatchD, color2: C.thatch, edge: shade(C.thatchD, -0.04), under: C.woodL });
    // 지붕을 타고 오른 박 덩굴
    for (const [x, z, r] of [[5.7, -7.3, 0.24], [6.4, -8.3, 0.2], [5.0, -7.9, 0.17]]) P.orb('#eaf0cf', r, x, y0 + 1.02, z, [1, 0.9, 1], 9, 7);
    for (let i = 0; i < 9; i++) P.orb(i % 2 ? '#6fae52' : '#8cc668', 0.2, 5 + (i % 5) * 0.42, y0 + 0.86 + (i % 3) * 0.1, -7 - (i % 4) * 0.42, [1, 0.26, 1], 6, 4);
    paperLamp(P, -H.door, y0 - 0.7, zf + 0.2, '#ffd27a', '#ffb45a', 0.13);
    for (let i = 0; i < 7; i++) P.det(i % 2 ? '#f08a2a' : '#f4c23a', 0.09, 0.24, 0.09, 3.4 + i * 0.24, y0 - 0.42, zf);
    P.det(C.rope, 1.7, 0.025, 0.025, 4.1, y0 - 0.28, zf);
  } else {
    const big = lv === 3;
    addRoof(K, { a: big ? 9.3 : 8.9, b: big ? 6.55 : 6.2, y0, rise: big ? 3.5 : 3.0, lift: big ? 0.95 : 0.7, sx: 14, sz: 8, z: zc, color: C.tile, color2: C.tileL, edge: C.tileL, under: big ? C.soffit : C.woodL, ridge: C.ridge, hipR: 0.13, ridgeR: big ? 0.24 : 0.2 });
    for (const s of [1, -1]) paperLamp(P, s * H.door, y0 - 0.72, zf + 0.22, big ? '#ff7a6a' : '#ffd27a', big ? '#6a9aff' : '#ffb45a', 0.15);
    if (big) {
      P.tbox('#ffffff', BAND.dan, 1.8, W + 0.6, 0.2, 0.06, 0, y0 - 0.13, zf + 0.13, null, { faces: 'all' });
      plaque(P, '우리집', 0, y0 - 0.14, zf + 0.34, 1.7, 0.52, C.ink, C.gold, 0.18);
      // 처마 끝의 풍경
      for (const s of [1, -1]) {
        const x = s * 8.7, z = zc + 5.95, y = y0 + 0.55;
        P.det('#3a3a44', 0.02, 0.34, 0.02, x, y - 0.17, z); P.cyl('#c8a050', 0.05, 0.11, 0.18, 8, x, y - 0.42, z);
        P.det('#3a3a44', 0.015, 0.2, 0.015, x, y - 0.6, z); P.det('#6fb0a0', 0.2, 0.09, 0.02, x, y - 0.72, z);
      }
    }
  }
  return makeGroup(finishKit(K), 'roof');
}

export function buildHouse(lv) {
  const S = STYLE[lv] || STYLE[1];
  return { floor: floorPart(S, lv), roof: roofPart(S, lv), walls: { f: wallPart(S, lv, 'f'), b: wallPart(S, lv, 'b'), l: wallPart(S, lv, 'l'), r: wallPart(S, lv, 'r') } };
}

// ---------------------------------------------------------------- 담과 대문
const STABLE_W = 7.6;
export const TROUGH = [-13.4, KEEP.stable[1] + 1.15, 2.4, 0.34];        // 여물통 [x, z, 반너비, 반깊이]
// 담은 어른 가슴 높이라 너머로 강과 들이 보인다. 앞쪽 담과 대문은 따로 낸다(안에서 볼 때 카메라를 가리면 치운다)
export function buildYard(lv) {
  const K = kit(), G = kit(), X = PLOT.hw, Z = PLOT.hd, tile = lv > 1, gw = GATE.x + 0.55;
  const run = (P, x0, x1) => {
    const L = x1 - x0, x = (x0 + x1) / 2;
    P.wall(tile ? '#cbbf9f' : C.stone, 3.4, L, tile ? 0.62 : 0.98, 0.52, x, -0.12, 0);
    if (tile) {
      P.box('#f1e4c6', L, 0.52, 0.42, x, 0.74, 0);
      for (const y of [0.62, 0.86]) P.tbox('#9fb0c4', BAND.eave, 2.7, L, 0.09, 0.44, x, y, 0);
    }
    const y = tile ? 1.06 : 0.93, c = tile ? C.tile : C.thatchD, band = tile ? BAND.tile : BAND.thatch;
    for (const s of [1, -1]) P.tbox(tile ? c : shade(c, 0.05), band, tile ? 2.7 : 3.2, L + 0.1, tile ? 0.5 : 0.52, 0.09, x, y + 0.05, s * 0.2, [s * -0.98, 0, 0], { vt: [0, 0.4] });
    if (tile) P.cyl(C.ridge, 0.08, 0.08, L + 0.1, 6, x, y + 0.25, 0, [0, 0, PI / 2]);
    else P.cyl(shade(C.thatch, -0.02), 0.13, 0.13, L + 0.1, 7, x, y + 0.2, 0, [0, 0, PI / 2]);
  };
  const front = new Part(G, 0, 0, Z, 0);
  run(front, -X, -gw); run(front, gw, X);
  run(new Part(K, 0, 0, -Z, PI), -X, X); run(new Part(K, -X, 0, 0, -PI / 2), -Z, Z); run(new Part(K, X, 0, 0, PI / 2), -Z, Z);
  // 대문
  const P = front, post = tile ? (lv === 3 ? C.red : C.woodD) : C.wood, h = lv === 3 ? 2.9 : tile ? 2.55 : 2.25;
  for (const s of [1, -1]) {
    P.cyl(C.stoneD, 0.24, 0.3, 0.2, 8, s * gw, 0.08, 0);
    P.cyl(post, 0.15, 0.17, h, 9, s * gw, h / 2 + 0.1, 0);
    if (tile) {
      P.box(C.wood, GATE.x + 0.36, h - 0.45, 0.1, s * (GATE.x + 0.36) / 2, h / 2, 0);
      for (let i = 1; i < 4; i++) P.det(C.woodD, 0.03, h - 0.45, 0.115, s * (i / 4) * (GATE.x + 0.36), h / 2, 0);
      for (const y of [0.55, h - 0.75]) { P.det(C.iron, GATE.x, 0.09, 0.12, s * (GATE.x + 0.36) / 2, y, 0); for (let i = 0; i < 4; i++) P.det(C.gold, 0.06, 0.06, 0.14, s * (0.35 + i * 0.42), y, 0); }
      for (const f of [1, -1]) P.cyl(C.gold, 0.1, 0.1, 0.03, 10, s * 0.24, h / 2 + 0.05, f * 0.07, [PI / 2, 0, 0]);
    } else {
      // 사립문: 나뭇가지를 엮은 문짝
      for (let i = 0; i < 9; i++) P.box(i % 2 ? '#a87a4c' : '#8f6238', 0.13, 1.75 + (i % 3) * 0.1, 0.06, s * (0.14 + i * 0.235), 0.98, (i % 2) * 0.05, [0, 0, ((i * 7) % 5 - 2) * 0.012]);
      for (const y of [0.45, 1.05, 1.6]) P.box('#6e4a2c', 2.1, 0.07, 0.07, s * 1.1, y, 0.07);
    }
  }
  P.box(post, gw * 2 + 0.7, 0.22, 0.24, 0, h, 0);
  const roof = { x: 0, z: Z, a: gw + 0.85, b: tile ? 1.25 : 1.05, y0: h + 0.14, sx: 8, sz: 4 };
  if (tile) addRoof(G, { ...roof, rise: 0.95, lift: 0.34, thick: 0.14, color: C.tile, color2: C.tileL, edge: C.tileL, under: lv === 3 ? C.soffit : C.woodL, ridge: C.ridge, hipR: 0.08, ridgeR: 0.13 });
  else { P.cyl(C.thatchD, 0.15, 0.15, 3.1, 8, 0, h + 1.0, 0, [0, 0, PI / 2]); for (let i = 0; i < 5; i++) P.cyl(C.rope, 0.165, 0.165, 0.06, 8, (i - 2) * 0.66, h + 1.0, 0, [0, 0, PI / 2]); }
  if (!tile) addRoof(G, { ...roof, tex: 'thatch', rise: 0.72, round: 3.6, thick: 0.24, color: C.thatchD, color2: C.thatch, edge: shade(C.thatchD, -0.04), under: C.woodL });
  for (const s of [1, -1]) paperLamp(P, s * (gw + 0.42), h - 0.42, 0.45, '#ffd27a', '#ffb45a', 0.12);
  // 마구간: 기둥 넷에 지붕을 얹은 달개와 여물통
  const [sx0, sz0, sx1] = KEEP.stable, scx = (sx0 + sx1) / 2, S = new Part(K, 0, 0, 0, 0), sw = STABLE_W / 2;
  for (const x of [scx - sw, scx, scx + sw]) { S.cyl(post, 0.13, 0.15, 2.3, 8, x, 1.15, sz0 + 4.7); S.cyl(post, 0.13, 0.15, 2.3, 8, x, 1.15, sz0 + 0.5); }
  S.box(post, STABLE_W + 0.4, 0.2, 0.2, scx, 2.34, sz0 + 4.7); S.box(post, STABLE_W + 0.4, 0.2, 0.2, scx, 2.34, sz0 + 0.5);
  planks(S, C.wood, STABLE_W, 1.5, 0.08, scx, 1.5, sz0 + 0.45, 1);
  S.box('#d8b56a', STABLE_W - 0.4, 0.05, 4, scx, 0.03, sz0 + 2.6);
  const [tx, tz, tw, td] = TROUGH;
  S.box(C.wood, tw * 2, 0.1, td * 2, tx, 0.36, tz); for (const s of [1, -1]) { S.box(C.woodD, tw * 2, 0.4, 0.09, tx, 0.56, tz + s * td); S.box(C.woodD, 0.09, 0.4, td * 2, tx + s * tw, 0.56, tz); for (const f of [1, -1]) S.box(C.woodD, 0.12, 0.36, 0.12, tx + s * (tw - 0.2), 0.18, tz + f * (td - 0.1)); }
  S.box('#d9bc62', tw * 2 - 0.16, 0.12, td * 2 - 0.14, tx, 0.66, tz); for (const [i, c] of ['#f0802a', '#f0802a', '#6fae4a'].entries()) S.orb(c, 0.09, tx - 0.6 + i * 0.5, 0.74, tz, [1.6, 0.8, 0.8], 7, 5);
  const lean = { x: scx, z: sz0 + 2.6, a: sw + 0.55, b: 2.7, y0: 2.44, sx: 9, sz: 5 };
  if (tile) addRoof(K, { ...lean, rise: 1.05, lift: 0.3, thick: 0.14, color: C.tile, color2: C.tileL, edge: C.tileL, under: C.woodL, ridge: C.ridge, hipR: 0.08, ridgeR: 0.13 });
  else addRoof(K, { ...lean, tex: 'thatch', rise: 0.95, round: 3.6, thick: 0.26, color: C.thatchD, color2: C.thatch, edge: shade(C.thatchD, -0.04), under: C.woodL });
  // 텃밭 둘레의 낮은 돌
  const [gx0, gz0, gx1, gz1] = KEEP.garden;
  for (let i = 0, n = 26; i < n; i++) { const t = (i + 0.5) / n; S.rock(0.17 + (i % 3) * 0.03, gx0 - 0.05, 0.03, gz0 + (gz1 - gz0) * t, [1, 0.7, 1.1], 40 + i, '#8a8880', '#cfcdc2', 0.5); if (i < 15) { S.rock(0.17 + (i % 4) * 0.02, gx0 + (gx1 - gx0) * (i + 0.5) / 15, 0.03, gz0 - 0.05, [1.1, 0.7, 1], 70 + i, '#8a8880', '#cfcdc2', 0.5); S.rock(0.17 + (i % 4) * 0.02, gx0 + (gx1 - gx0) * (i + 0.5) / 15, 0.03, gz1 + 0.05, [1.1, 0.7, 1], 90 + i, '#8a8880', '#cfcdc2', 0.5); } }
  return { yard: makeGroup(finishKit(K), 'yard'), gate: makeGroup(finishKit(G), 'gate') };
}

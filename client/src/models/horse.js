// 말 모델. createHorse(털빛, 마구 단계) → Model(util.js RigModel 인터페이스). 마구 0 은 안장 없는 들말이다.
//   동작: 'graze'(고개 숙여 풀 뜯기) · 'rear'(앞발 들고 울기) · 'shake'(고개 털기) · 'hop'(올라탈 때 움찔)
//   saddle(out): 탄 사람의 엉덩이가 놓일 자리와 기울기
import * as THREE from 'three';
import { Builder, makeRig, makeMask, makePose, TAU, mix } from './util.js';
import { QuadModel, facePaint, addEye, onSurf, surfPatch, tuft, lerp, clamp, smooth, norm3, D2R, shade } from './monster.js';

const PI = Math.PI;
// body 몸, back 등줄기, belly 배, mane 갈기·꼬리, sock 발목, muzzle 코끝, hoof 발굽, spot 얼룩, star 이마 별, glow 빛나는 갈기
const PAL = {
  jeolda: { body: '#a5502b', back: '#8f4022', belly: '#bd6c42', mane: '#7a3218', mane2: '#a4532c', sock: '#8c4224', muzzle: '#7d402c', hoof: '#4a3a34', star: '#f4ead8' },
  gureong: { body: '#6d3f28', back: '#57301f', belly: '#855236', mane: '#2a1c1a', mane2: '#4a332c', sock: '#33211c', muzzle: '#442a22', hoof: '#33292a' },
  gonggol: { body: '#d9a95e', back: '#c6924a', belly: '#ecc98c', mane: '#f3e6c6', mane2: '#fff6df', sock: '#efdcb4', muzzle: '#b98a5c', hoof: '#6e5744', star: '#fff6e4' },
  gara: { body: '#35333f', back: '#282733', belly: '#474553', mane: '#1d1c27', mane2: '#3d3b4c', sock: '#282733', muzzle: '#232129', hoof: '#26232a' },
  chongi: { body: '#9aa3b4', back: '#7f899e', belly: '#c1c8d4', mane: '#4a5a7c', mane2: '#6f82a8', sock: '#5a6478', muzzle: '#5c6374', hoof: '#3c4048', dapple: '#b9c1ce' },
  wora: { body: '#f0ebe2', back: '#e6dfd4', belly: '#f8f5ee', mane: '#5a3826', mane2: '#8a5c40', sock: '#f3eee6', muzzle: '#d6a496', hoof: '#6a5548', spot: '#8a5434' },
  buru: { body: '#f4f1ec', back: '#e9e5e2', belly: '#fffdf9', mane: '#fbf8f2', mane2: '#ffffff', sock: '#ece7e0', muzzle: '#cfb3ae', hoof: '#8c7c74' },
  dalbit: { body: '#dfe6f4', back: '#c9d4ec', belly: '#f4f7ff', mane: '#a9c4f6', mane2: '#e8f2ff', sock: '#b7c8ea', muzzle: '#9fadc9', hoof: '#6b7fae', star: '#ffffff', glow: '#9fc4ff', eyes: '#4a6ad0' },
  noeul: { body: '#4a2432', back: '#381a28', belly: '#64303a', mane: '#ff8a3c', mane2: '#ffd06a', sock: '#e0602c', muzzle: '#331a24', hoof: '#2a171c', star: '#ffb95a', glow: '#ff9a3c', eyes: '#c8501e' },
};
// 마구 단계마다의 색: 언치(안장 밑 깔개), 테두리, 안장, 끈
const TACK = [null,
  { pad: '#b8a888', trim: '#8f7a56', seat: '#7a5234', seat2: '#5e3c26', strap: '#5a4030', metal: '#b9a27c' },
  { pad: '#3f6f8f', trim: '#e6cf94', seat: '#6a3f2a', seat2: '#4d2c1e', strap: '#3f2c26', metal: '#d8b45c', flap: '#e8dcc0', tassel: '#c8402f' },
  { pad: '#a8303a', trim: '#f2cf6a', seat: '#4a2a26', seat2: '#33201e', strap: '#33262a', metal: '#f0c95a', flap: '#2f4f7c', tassel: '#e0483a', bells: true },
];
// 고리들을 부드러운 곡선으로 이어 n 개로 촘촘히 나눈다
function fine(R, n) {
  const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t), m = R.length - 1;
  return Array.from({ length: n }, (_, i) => {
    const f = (i / (n - 1)) * m, k = Math.min(m - 1, Math.floor(f)), t = f - k, g = (j) => R[Math.max(0, Math.min(m, j))];
    return R[0].map((_, q) => cr(g(k - 1)[q], g(k)[q], g(k + 1)[q], g(k + 2)[q], t));
  });
}
const S = {
  legU: 0.47, legD: 0.57, sw: 0.145, zF: 0.4, zB: -0.45, legR: [0.112, 0.068, 0.045], paw: [0.06, 0.06, 0.1], pawH: 0.12, haunch: 0.19, shoulder: 0.155,
  body: fine([[-0.76, 0.11, 0.1, 0.12], [-0.69, 0.09, 0.19, 0.215], [-0.55, 0.065, 0.25, 0.28], [-0.38, 0.04, 0.27, 0.295], [-0.15, -0.005, 0.27, 0.29], [0.1, -0.03, 0.27, 0.305], [0.32, 0.0, 0.25, 0.32], [0.48, 0.03, 0.215, 0.29], [0.58, 0.05, 0.16, 0.215], [0.64, 0.06, 0.09, 0.13]], 19),
  neck: fine([[0.07, 0.38, 0.19, 0.31], [0.24, 0.51, 0.15, 0.255], [0.43, 0.63, 0.12, 0.205], [0.61, 0.74, 0.104, 0.165], [0.73, 0.81, 0.095, 0.135]], 9),
  neckAt: [0.2, 0.48], headAt: [0.52, 0.32], jawAt: [-0.075, 0.03], eyesAt: [0.045, 0.1], tailAt: [0.2, -0.7],
  tailSway: 0.13, tailF: 1.3, kick: 0.92,
  stance: { neck: [0.04, 0, 0], head: [0.72, 0, 0], legF: [0.05, 0, 0], shinF: [-0.06, 0, 0], legB: [-0.2, 0, 0], shinB: [0.36, 0, 0] },
};
const H = S.legU + S.legD + 0.04;
// 앞뒤 자리 z 에 있는 몸통 고리 번호(소수)
const fz = (z) => { const R = S.body; for (let i = 1; i < R.length; i++) if (R[i][0] >= z) return i - 1 + (z - R[i - 1][0]) / (R[i][0] - R[i - 1][0]); return R.length - 1; };
const TOP = (() => { const r = S.body[Math.round(fz(0))]; return r[1] + r[3]; })();       // 등 높이(몸통 본 기준)
const LEGS = [['FL', 'chest', 1, S.zF], ['FR', 'chest', -1, S.zF], ['BL', 'body', 1, S.zB], ['BR', 'body', -1, S.zB]];
const qx = (o) => {
  const r = {};
  for (const k in o) {
    if (k === 'legF' || k === 'shinF' || k === 'legB' || k === 'shinB') { r[k + 'L'] = o[k]; r[k + 'R'] = o[k]; } else r[k] = o[k];
  }
  return r;
};

// ---- 다리: 허벅지에서 가는 정강이로, 굽 위 발목은 도톰하게
function leg(B, rig, n, P) {
  const back = n[0] === 'B', Ln = 'leg' + n, Sn = 'shin' + n, Pn = 'paw' + n, par = back ? 'body' : 'chest';
  const J = rig.world[rig.index[Ln]], K = rig.world[rig.index[Sn]], F = rig.world[rig.index[Pn]], [r0, r1, r2] = S.legR, sx = Math.sign(J.x), c = P.body, low = P.sock;
  const rings = [], add = (y, z, rx, rz, col, w, dx = 0) => rings.push({ p: [J.x + dx * sx, y, J.z + z], rx, rz, col, w });
  if (back) {
    const hz = S.haunch;
    add(J.y + hz * 0.95, -0.03, r0 * 0.7, hz * 0.62, c, { [Ln]: 0.55, [par]: 0.45 }, -0.035);
    add(J.y + hz * 0.25, 0.0, r0 * 1.12, hz * 1.02, c, { [Ln]: 0.85, [par]: 0.15 }, -0.012);
    add(lerp(J.y, K.y, 0.45), 0.02, r0 * 1.02, hz * 0.78, c, { [Ln]: 1 });
    add(lerp(J.y, K.y, 0.78), 0.015, r1 * 1.12, r1 * 1.5, c, { [Ln]: 1 });
    add(K.y + 0.03, 0.0, r1 * 0.86, r1 * 1.22, c, { [Ln]: 0.6, [Sn]: 0.4 });
    add(K.y - 0.05, -0.012, r1 * 0.76, r1 * 0.98, low, { [Ln]: 0.15, [Sn]: 0.85 });
  } else {
    const sh = S.shoulder;
    add(J.y + sh * 1.3, -0.02, r0 * 0.62, sh * 0.62, c, { [Ln]: 0.55, [par]: 0.45 }, -0.03);
    add(J.y + sh * 0.35, 0.0, r0 * 0.96, sh * 0.98, c, { [Ln]: 0.85, [par]: 0.15 }, -0.012);
    add(lerp(J.y, K.y, 0.5), 0.0, r0 * 0.78, r0 * 0.98, c, { [Ln]: 1 });
    add(lerp(J.y, K.y, 0.84), 0.0, r1 * 0.82, r1 * 0.95, c, { [Ln]: 1 });
    add(K.y + 0.01, 0.005, r1 * 0.86, r1 * 0.96, c, { [Ln]: 0.5, [Sn]: 0.5 });
    add(K.y - 0.06, 0.0, r1 * 0.7, r1 * 0.78, low, { [Ln]: 0.1, [Sn]: 0.9 });
  }
  const y1 = F.y + 0.075;
  add(lerp(K.y, y1, 0.5), -0.002, r2 * 0.92, r2 * 1.08, low, { [Sn]: 1 });
  add(y1 + 0.03, 0, r2 * 0.96, r2 * 1.1, low, { [Sn]: 1 });
  add(y1 - 0.02, 0.002, r2 * 1.2, r2 * 1.36, low, { [Sn]: 1 });
  add(F.y + 0.012, 0.014, r2 * 1.0, r2 * 1.12, low, { [Sn]: 0.5, [Pn]: 0.5 });
  add(F.y - 0.04, 0.034, r2 * 1.12, r2 * 1.24, low, { [Pn]: 1 });
  B.sweep(rings, { seg: 9, capStart: 'round', capSeg: 2 });
  // 굽: 앞이 비스듬한 통굽
  const g = -S.pawH;
  B.sweep([
    { p: [0, g + 0.082, 0.032], rx: 0.055, rz: 0.06, col: shade(P.hoof, 0.05) },
    { p: [0, g + 0.076, 0.034], rx: 0.061, rz: 0.067, col: P.hoof },
    { p: [0, g + 0.004, 0.056], rx: 0.071, rz: 0.08, col: shade(P.hoof, -0.04) },
  ], { seg: 10, bone: Pn, ref: [0, 0, 1], capEnd: 'flat' });
  // 발목 뒤 털
  tuft(B, [0, g + 0.15, -0.03], [0, g + 0.09, -0.075], 0.03, 0.02, low, { bone: Pn, ref: [0, 0, 1], capSeg: 1 });
}

function buildHead(B, G, rig, P, tk) {
  const E = [0, S.eyesAt[0], S.eyesAt[1]], hw = rig.world[rig.index.head];
  const R = [[-0.115, 0.0, 0.062, 0.09], [-0.05, 0.012, 0.094, 0.132], [0.05, 0.004, 0.103, 0.142], [0.15, -0.012, 0.09, 0.122], [0.27, -0.028, 0.068, 0.09], [0.39, -0.038, 0.058, 0.074], [0.47, -0.044, 0.061, 0.07], [0.52, -0.05, 0.05, 0.054]];
  const surf = B.sweep(R.map(([z, y, rx, ry]) => ({ p: [0, y, z], rx, rz: ry, col: P.body })), { seg: 16, bone: 'head', ref: [0, 1, 0], capStart: 'round', capEnd: 'round', capLen: 0.03 });
  facePaint(B, hw, (x, y, z) => {
    if (z > 0.4) return P.muzzle;
    return null;
  });
  if (P.star) surfPatch(B, surf, PI / 2, 2.6, 0.34, 0.85, P.star, { lift: 0.003, rings: 2, seg: 16, shape: (t) => (Math.sin(t) > 0 ? 1 + 0.9 * Math.pow(Math.sin(t), 6) : 1) });
  // 아래턱: 볼이 둥글고 입으로 갈수록 가늘다
  B.sweep([[-0.05, -0.045, 0.05, 0.05], [0.05, -0.05, 0.062, 0.055], [0.17, -0.036, 0.048, 0.04], [0.32, -0.03, 0.036, 0.026], [0.42, -0.034, 0.038, 0.024]].map(([z, y, rx, ry], i) => ({ p: [0, y, z], rx, rz: ry, col: i > 2 ? P.muzzle : P.body })), { seg: 10, bone: 'jaw', ref: [0, 1, 0], capStart: 'round', capEnd: 'round', capLen: 0.02 });
  for (const sx of [1, -1]) {
    const A = (deg) => (sx > 0 ? 180 - deg : deg) * D2R;
    // 귀
    tuft(B, [sx * 0.056, 0.1, -0.06], [sx * 0.078, 0.255, -0.045], 0.036, 0.022, P.body, { bone: 'head', ref: [0.3 * sx, 0, 1], bend: [sx * 0.014, 0, 0.004], tip: P.back, mid: 1.05 });
    tuft(B, [sx * 0.058, 0.125, -0.044], [sx * 0.078, 0.232, -0.034], 0.02, 0.01, mix(P.muzzle, '#c98f84', 0.4), { bone: 'head', ref: [0.3 * sx, 0, 1], bend: [sx * 0.014, 0, 0.006], cap: false });
    // 눈: 크고 순한 눈
    const q = onSurf(surf, A(26), 2.35, 0.001, 0.12);
    addEye(B, G, q.p, q.n, sx, { w: 0.032, h: 0.03, col: P.eyes || '#3a2418', pupil: 'round', pupilK: 1.35, pupilCol: '#120d12', rim: '#17110f', rimW: 0.007, roll: 0.16, hi: 1.25, lid: { col: P.back, y: 0.98, h: 0.7, tilt: 0.16 }, bone: 'eyes', org: E });
    // 콧구멍
    const nz = onSurf(surf, A(18), 6.35, 0.001, 0.4);
    B.orb(1, shade(P.muzzle, -0.22, 0.3), { bone: 'head', pos: nz.p, scale: [0.013, 0.019, 0.016], rot: [0.5, 0, 0] }, 8, 6);
  }
  // 이마 갈기
  const T = P.glow ? G : B, mc = P.mane, m2 = P.mane2;
  for (const [x, l, w] of [[0, 0.17, 0.03], [0.034, 0.13, 0.026], [-0.034, 0.14, 0.026]]) tuft(T, [x * 0.6, 0.145, -0.05], [x * 1.5, 0.125 - l * 0.12, 0.06 + l * 0.55], w, 0.014, mc, { bone: 'head', ref: [0, 1, 0.2], bend: [0, 0.035, 0.005], col2: m2, tip: m2 });
  // 굴레
  if (tk) {
    const ring = (f, w) => B.band(surf, Array.from({ length: 17 }, (_, i) => [(i / 16) * TAU, f]), w, tk.strap, { lift: 0.005, sub: 1, line: false });
    ring(5.05, 0.02); ring(1.1, 0.02);
    for (const sx of [1, -1]) {
      const A = (deg) => (sx > 0 ? 180 - deg : deg) * D2R;
      B.band(surf, [[A(6), 1.1], [A(0), 3], [A(-12), 5.05]], 0.018, tk.strap, { lift: 0.005, line: false });
      const q = onSurf(surf, A(-12), 5.05, 0.006);
      B.orb(0.019, tk.metal, { bone: 'head', pos: q.p, scale: [0.6, 1, 1] }, 8, 6);
      if (tk.tassel) { const e = onSurf(surf, A(30), 1.1, 0.01); tuft(B, e.p, [e.p[0] + sx * 0.025, e.p[1] - 0.12, e.p[2] - 0.02], 0.016, 0.014, tk.tassel, { bone: 'head', ref: [sx, 0, 0.2], mid: 1.3 }); }
    }
    if (tk.tassel) { const q = onSurf(surf, 90 * D2R, 1.7, 0.004); B.orb(0.026, tk.metal, { bone: 'head', pos: q.p, scale: [1, 0.4, 1] }, 10, 6); }
  }
  return surf;
}

// 등에 얹는 천: 몸통 표면을 따라 감는다. [위 각도에서 내려오는 정도, 고리 구간]
function drape(B, surf, deg, f0, f1, lift, col, trim, tw = 0.1) {
  const nu = 18, nv = 6, D = deg * D2R, L = [], N = 8;
  for (let i = 0; i <= nv; i++) L.push(f0 + ((f1 - f0) * i) / nv);
  const side = (a) => L.map((f) => [a, f]);
  // 테두리 천을 살짝 넓게 깔고 그 위에 본 천
  if (trim) B.gore(surf, L.map((f, i) => [PI / 2 - D, f - (i === 0 ? tw : 0) + (i === nv ? tw : 0)]), L.map((f, i) => [PI / 2 + D, f - (i === 0 ? tw : 0) + (i === nv ? tw : 0)]), trim, { nu, lift });
  const D2 = D - (trim ? 0.06 : 0);
  B.gore(surf, side(PI / 2 - D2), side(PI / 2 + D2), col, { nu, lift: lift + 0.006 });
  return N;
}

function buildTack(B, rig, body, neck, tk, tier) {
  // 언치와 다래
  drape(B, body, tier > 1 ? 74 : 62, fz(-0.42), fz(0.24), 0.012, tk.pad, tk.trim, 0.22);
  if (tk.flap) for (const sx of [1, -1]) {
    const a0 = (sx > 0 ? 180 - 58 : 58) * D2R, a1 = (sx > 0 ? 180 + 22 : -22) * D2R;
    const fs = [-0.24, -0.13, -0.02, 0.1].map(fz);
    B.gore(body, fs.map((f) => [a0, f]), fs.map((f) => [a1, f]), tk.trim, { nu: 8, lift: 0.026 });
    B.gore(body, fs.map((f, i) => [a0, f + (i === 0 ? 0.08 : i === 3 ? -0.08 : 0)]), fs.map((f, i) => [a1 + sx * 0.07 * (sx > 0 ? -1 : -1) * (sx > 0 ? 1 : -1), f + (i === 0 ? 0.08 : i === 3 ? -0.08 : 0)]), tk.flap, { nu: 8, lift: 0.03 });
  }
  // 뱃대끈
  B.band(body, Array.from({ length: 21 }, (_, i) => [PI / 2 + (i / 20) * TAU, fz(0.02)]), 0.05, tk.strap, { lift: 0.02, sub: 1, line: false });
  // 안장: 앞뒤가 들린 앉을깨
  const top = TOP, seat = [
    { p: [0, top + 0.06, -0.31], rx: 0.13, rz: 0.03, col: tk.seat2 }, { p: [0, top + 0.115, -0.285], rx: 0.15, rz: 0.03, col: tk.seat2 }, { p: [0, top + 0.075, -0.21], rx: 0.165, rz: 0.045, col: tk.seat },
    { p: [0, top + 0.048, -0.08], rx: 0.15, rz: 0.05, col: tk.seat }, { p: [0, top + 0.058, 0.05], rx: 0.12, rz: 0.048, col: tk.seat }, { p: [0, top + 0.12, 0.12], rx: 0.1, rz: 0.035, col: tk.seat2 }, { p: [0, top + 0.1, 0.155], rx: 0.08, rz: 0.03, col: tk.seat2 },
  ];
  B.sweep(seat.map((r) => ({ ...r, p: [0, r.p[1] + H, r.p[2]], w: { body: 0.7, chest: 0.3 } })), { seg: 14, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' });
  B.orb(0.026, tk.metal, { bone: 'chest', pos: [0, top + 0.165, 0.135] }, 10, 8);
  for (const sx of [1, -1]) {
    // 등자
    const x = sx * 0.345, y0 = top - 0.02, y1 = -0.205;
    B.sweep([{ p: [sx * 0.15, y0 + 0.05, 0.03], rx: 0.02, rz: 0.006, col: tk.strap }, { p: [sx * 0.285, y0 - 0.12, 0.06], rx: 0.02, rz: 0.006 }, { p: [x + sx * 0.012, y1 + 0.08, 0.125], rx: 0.018, rz: 0.006 }], { seg: 6, bone: 'body', ref: [sx, 0, 0], capStart: 'round', capEnd: 'round' });
    const ring = new THREE.TorusGeometry(0.062, 0.011, 6, 14); ring.rotateY(0); B.add(ring, tk.metal, { bone: 'body', pos: [x + sx * 0.012, y1 + 0.02, 0.13], scale: [1, 1.05, 1] });
    B.box(0.125, 0.014, 0.075, tk.metal, { bone: 'body', pos: [x + sx * 0.012, y1 - 0.04, 0.13] });
    // 고삐: 입가에서 안장 앞까지
    const jw = [sx * 0.07, H + S.neckAt[0] + S.headAt[0] - 0.07, S.neckAt[1] + S.headAt[1] + 0.4];
    B.sweep([
      { p: jw, r: 0.008, col: tk.strap, w: { head: 1 } },
      { p: [sx * 0.15, H + 0.6, 0.86], r: 0.008, w: { head: 0.5, neck: 0.5 } },
      { p: [sx * 0.17, H + 0.47, 0.56], r: 0.008, w: { neck: 0.7, chest: 0.3 } },
      { p: [sx * 0.075, H + top + 0.2, 0.2], r: 0.008, w: { chest: 1 } },
    ], { seg: 5, capStart: 'round', capEnd: 'round' });
  }
  // 가슴걸이: 술과 방울
  if (tk.tassel) {
    const path = Array.from({ length: 15 }, (_, i) => [PI * 1.02 + (i / 14) * PI * 0.96, fz(0.4 + 0.12 * Math.sin((i / 14) * PI))]);
    B.band(body, path, 0.03, tk.strap, { lift: 0.03, sub: 1, line: false });
    for (let i = 1; i < 14; i += 2) {
      const q = onSurf(body, path[i][0], path[i][1], 0.036);
      const o = rig.world[rig.index.chest];
      const loc = [q.p[0] - o.x, q.p[1] - o.y, q.p[2] - o.z];
      if (tk.bells && i % 4 === 1) B.orb(0.026, tk.metal, { bone: 'chest', pos: [loc[0], loc[1] - 0.012, loc[2]] }, 8, 6);
      else tuft(B, loc, [loc[0] + q.n[0] * 0.02, loc[1] - 0.12, loc[2] + q.n[2] * 0.02], 0.017, 0.013, tk.tassel, { bone: 'chest', ref: q.n, mid: 1.25 });
    }
  }
}

const COATTOON = { rim: 0.8, detail: { s: 0.9, a: 0.22, w: 0.5, fur: true } };       // 짧고 윤기 나는 털
const protos = new Map();
function build(coat, tier) {
  const P = PAL[coat] || PAL.jeolda, tk = TACK[tier] || null;
  const joints = [[0, S.tailAt[0], S.tailAt[1]]];
  for (const [d, l] of [[[0, -0.35, -1], 0.13], [[0, -1, -0.42], 0.26]]) { const p = joints[joints.length - 1], n = norm3(d); joints.push([0, p[1] + n[1] * l, p[2] + n[2] * l]); }
  const end = [0, joints[2][1] - 0.44, joints[2][2] - 0.05];
  const def = [
    ['root', null, 0, 0, 0], ['body', 'root', 0, H, 0], ['chest', 'body', 0, 0, 0], ['neck', 'chest', 0, ...S.neckAt], ['head', 'neck', 0, ...S.headAt], ['jaw', 'head', 0, ...S.jawAt], ['eyes', 'head', 0, ...S.eyesAt],
  ];
  for (const [n, par, sx, z] of LEGS) def.push(['leg' + n, par, sx * S.sw, -0.04, z], ['shin' + n, 'leg' + n, 0, -S.legU, 0], ['paw' + n, 'shin' + n, 0, -(S.legD - S.pawH), 0]);
  joints.forEach((j, k) => { const p = k ? joints[k - 1] : [0, 0, 0]; def.push(['tailA' + (k + 1), k ? 'tailA' + k : 'body', j[0] - p[0], j[1] - p[1], j[2] - p[2]]); });
  // 갈기: 목 가운데에서 흔들리는 두 덩이
  const M1 = [-0.02, 0.36, 0.0], M2 = [-0.02, 0.17, -0.09];
  def.push(['maneA', 'neck', ...M1], ['maneB', 'neck', ...M2]);
  const rig = makeRig(def), B = new Builder(rig), G = new Builder(rig), W = (P.glow ? G : B);

  // ---- 몸통과 목
  const wBody = (z) => { const t = smooth((z + 0.16) / 0.34); return t <= 0 ? { body: 1 } : t >= 1 ? { chest: 1 } : { body: 1 - t, chest: t }; };
  const prof = (z) => { const R = S.body; let i = 0; while (i < R.length - 2 && R[i + 1][0] < z) i++; const t = clamp((z - R[i][0]) / (R[i + 1][0] - R[i][0]), 0, 1); return { y: lerp(R[i][1], R[i + 1][1], t), ry: lerp(R[i][3], R[i + 1][3], t) }; };
  const surf = B.sweep(S.body.map(([z, y, rx, ry]) => ({ p: [0, H + y, z], rx, rz: ry, col: P.body, w: wBody(z) })), { seg: 20, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' });
  facePaint(B, null, (x, y, z) => { const pr = prof(z), v = (y - H - pr.y) / pr.ry; return v < -0.55 ? P.belly : v > 0.9 ? P.back : null; });
  const nk = S.neck, nl = nk.length - 1;
  const ns = B.sweep(nk.map(([y, z, rx, ry], i) => { const t = i / nl; return { p: [0, H + y, z], rx, rz: ry, col: P.body, w: t < 0.2 ? { chest: 1 } : t < 0.32 ? { chest: 0.5, neck: 0.5 } : t < 0.95 ? { neck: 1 } : { neck: 0.3, head: 0.7 } }; }), { seg: 18, ref: [0, 1, 0], capEnd: 'round' });
  // 얼룩: 물에 번진 듯한 둥근 무늬
  const blob = (k) => (th) => 1 + 0.2 * Math.sin(th * 2 + k) + 0.14 * Math.sin(th * 3 + k * 2.3) + 0.07 * Math.sin(th * 5 + k);
  if (P.spot) {
    for (const [a, z, da, dz, k] of [[150, -0.5, 0.75, 3.1, 1], [28, -0.36, 0.62, 2.6, 2.2], [165, 0.3, 0.7, 2.6, 3.1], [12, 0.18, 0.5, 2.3, 4.4], [80, -0.05, 0.5, 2.4, 5.2], [60, 0.46, 0.5, 1.6, 0.6]]) surfPatch(B, surf, a * D2R, fz(z), da, dz, P.spot, { lift: 0.005, rings: 4, seg: 24, shape: blob(k) });
    surfPatch(B, ns, 155 * D2R, 5, 0.7, 1.7, P.spot, { lift: 0.005, rings: 4, seg: 22, shape: blob(2) }); surfPatch(B, ns, 20 * D2R, 3, 0.7, 1.5, P.spot, { lift: 0.005, rings: 4, seg: 22, shape: blob(4) });
  }
  if (P.dapple) for (let i = 0; i < 34; i++) {
    const z = -0.62 + ((i * 0.618) % 1) * 1.0, a = (i % 2 ? 1 : -1) * (12 + ((i * 7.7) % 58)) + (i % 2 ? 0 : 180);
    surfPatch(B, surf, a * D2R, fz(z), 0.1 + (i % 3) * 0.025, 0.42 + (i % 4) * 0.08, P.dapple, { lift: 0.004, rings: 1, seg: 9 });
  }
  buildHead(B, G, rig, P, tk);
  for (const [n] of LEGS) leg(B, rig, n, P);

  // ---- 갈기: 목등에서 오른쪽으로 넘어가 내린다
  const crest = (t) => { const f = t * nl, i = Math.min(nl - 1, Math.floor(f)), k = f - i, a = nk[i], b = nk[i + 1]; const y = lerp(a[0], b[0], k), z = lerp(a[1], b[1], k), ry = lerp(a[3], b[3], k); return [y + ry * 0.55, z - ry * 0.82]; };
  const NM = 13;
  for (let i = 0; i < NM; i++) {
    const t = 0.1 + (i / (NM - 1)) * 0.92, [cy, cz] = crest(t), l = (0.25 + 0.12 * Math.sin(t * 2.7)) * (i % 2 ? 0.88 : 1.05), low = t < 0.5;
    const bn = low ? 'maneB' : 'maneA', o = rig.world[rig.index[bn]];
    const p = (x, y, z) => [x - o.x, H + y - o.y, z - o.z];
    const wn = (k) => ({ neck: 1 - k, [bn]: k }), at = (x, y, z) => [x, H + y, z];
    W.sweep([
      { p: at(0.022, cy - 0.03, cz + 0.02), rx: 0.05, rz: 0.018, col: P.mane, w: wn(0) },
      { p: at(-0.025, cy + 0.028, cz), rx: 0.056, rz: 0.022, w: wn(0.1) },
      { p: at(-0.105, cy - l * 0.32, cz + 0.012), rx: 0.05, rz: 0.02, col: i % 3 === 1 ? P.mane2 : P.mane, w: wn(0.55) },
      { p: at(-0.145, cy - l * 0.72, cz + 0.02), rx: 0.034, rz: 0.015, col: P.mane2, w: wn(1) },
      { p: at(-0.15, cy - l * 1.02, cz + 0.005), rx: 0.005, rz: 0.004, w: wn(1) },
    ], { seg: 6, ref: [1, 0.4, 0], capStart: 'round', capEnd: 'round', capSeg: 1 });
    if (i % 3 === 1) tuft(W, p(0.01, cy, cz), p(0.05, cy - 0.05, cz - 0.05), 0.04, 0.016, P.mane, { bone: bn, ref: [1, 0.3, 0], bend: [0.02, 0.035, 0], tip: P.mane2 });
  }

  // ---- 꼬리: 굵은 다발과 삐친 가닥
  const at = (p) => [p[0], p[1] + H, p[2]], cur = new THREE.CatmullRomCurve3([...joints, end].map((p) => new THREE.Vector3(...at(p))), false, 'catmullrom', 0.5);
  const wT = (u) => { const f = u * 3; return f < 0.12 ? { body: 0.5, tailA1: 0.5 } : f < 1 ? { tailA1: 1 } : f < 1.3 ? { tailA1: 1.3 - f, tailA2: f - 0.3 } : f < 1.9 ? { tailA2: 1 } : { tailA2: clamp(2.6 - f, 0, 1), tailA3: clamp(f - 1.6, 0, 1) }; };
  const PR = fine([[0, 0.03], [0.08, 0.055], [0.2, 0.085], [0.36, 0.114], [0.55, 0.128], [0.72, 0.118], [0.88, 0.076], [1, 0.016]], 13);
  W.sweep(PR.map(([t, r], i) => { const q = cur.getPoint(t); return { p: [q.x, q.y, q.z], rx: r, rz: r * 0.82, col: i > 7 ? P.mane2 : P.mane, w: wT(t) }; }), { seg: 12, ref: [0, 0, -1], capStart: 'round', capEnd: 'round', capSeg: 2, shape: (a, i) => 1 + 0.1 * Math.sin(a * 5 + i) });
  for (const [x, t0, t1] of [[0.06, 0.4, 0.93], [-0.06, 0.45, 0.98], [0.02, 0.5, 1.06]]) {
    const a = cur.getPoint(t0), b = cur.getPoint(Math.min(1, t1)), over = Math.max(0, t1 - 1) * 0.6;
    W.sweep([{ p: [a.x + x * 0.7, a.y, a.z - 0.05], rx: 0.03, rz: 0.02, col: P.mane, w: wT(t0) }, { p: [(a.x + b.x) / 2 + x * 1.4, (a.y + b.y) / 2, (a.z + b.z) / 2 - 0.06], rx: 0.03, rz: 0.02, col: P.mane2, w: wT((t0 + t1) / 2) }, { p: [b.x + x * 1.2, b.y - over - 0.04, b.z - 0.02], rx: 0.004, rz: 0.004, w: wT(1) }], { seg: 6, ref: [0, 0, -1], capStart: 'round', capEnd: 'round', capSeg: 1 });
  }
  if (tk) buildTack(B, rig, surf, null, tk, tier);

  const geometry = B.build(), glowGeometry = G.build(), I = rig.index;
  const stance = makePose(rig, null, qx(S.stance));
  const deadPose = makePose(rig, stance, qx({ root: [0, -(H - 0.24), 0], body: [0, 0, 1.45], neck: [0.3, 0, 0], legFL: [-0.3, 0, 0.1], shinFL: [0.5, 0, 0], legBL: [0.3, 0, 0.1] }));
  const height = geometry.boundingBox.max.y;
  return {
    kind: 'horse', rig, geometry, glowGeometry, height, scale: 1, stance, deadPose,
    dangles: [
      { name: 'maneA', rest: [-0.5, -1, 0], grav: 0.35, hold: 1.1, drag: 0.07, k: 60, damp: 6, max: 0.5, sway: 0.05 },
      { name: 'maneB', rest: [-0.5, -1, 0], grav: 0.35, hold: 1.1, drag: 0.07, k: 60, damp: 6, max: 0.5, sway: 0.05 },
      { name: 'tailA2', rest: norm3([0, -1, -0.42]), grav: 0.5, hold: 0.8, drag: 0.1, k: 46, damp: 5, max: 1.1, sway: 0.08 },
      { name: 'tailA3', rest: [0, -1, -0.08], grav: 0.5, hold: 0.7, drag: 0.12, k: 40, damp: 4.5, max: 1.1, sway: 0.1 },
    ],
    bound: new THREE.Sphere(new THREE.Vector3(0, height * 0.5, 0), 2.1),
    q: { ...S, H, chains: ['A'], tailBones: [I.tailA1] },
    legMask: makeMask(rig, LEGS.flatMap(([n]) => ['leg' + n, 'shin' + n, 'paw' + n])),
    toon: COATTOON, defs: ACTS, compiled: new Map(), kinds: [], shake: [I.head, I.chest],
  };
}

const rear = qx({ body: [-0.62, 0, 0], chest: [-0.16, 0, 0], neck: [0.42, 0, 0], head: [0.5, 0, 0], jaw: [0.32, 0, 0], legFL: [-1.0, 0, 0], shinFL: [1.35, 0, 0], legFR: [-0.7, 0, 0], shinFR: [1.5, 0, 0], legB: [0.28, 0, 0], shinB: [0.5, 0, 0], tailA1: [0.3, 0, 0] });
const ACTS = {
  graze: { keys: [[0.12, qx({ chest: [0.1, 0, 0], neck: [1.18, 0, 0], head: [0.12, 0, 0], legFL: [-0.2, 0, 0], legFR: [0.22, 0, 0] })], [0.5, qx({ chest: [0.1, 0, 0], neck: [1.24, 0.12, 0], head: [0.06, 0, 0], jaw: [0.14, 0, 0], legFL: [-0.2, 0, 0], legFR: [0.22, 0, 0] })], [0.88, qx({ chest: [0.1, 0, 0], neck: [1.18, -0.1, 0], head: [0.12, 0, 0], legFL: [-0.2, 0, 0], legFR: [0.22, 0, 0] })]] },
  rear: { keys: [[0.3, rear, 'out'], [0.62, { ...rear, legFL: [-0.6, 0, 0], shinFL: [1.6, 0, 0], legFR: [-1.05, 0, 0], shinFR: [1.2, 0, 0] }]] },
  shake: { upper: true, keys: [[0.2, qx({ neck: [-0.1, 0.3, 0.1], head: [0.7, 0, 0.35] })], [0.45, qx({ neck: [-0.05, -0.3, -0.1], head: [0.7, 0, -0.35] })], [0.7, qx({ neck: [-0.08, 0.22, 0.06], head: [0.7, 0, 0.25] })]] },
  hop: { upper: true, keys: [[0.35, qx({ body: [0.03, 0, 0.03], neck: [-0.14, 0, 0], head: [0.6, 0, 0] })]] },
  hit: { upper: true, keys: [[0.3, qx({ neck: [-0.3, 0.2, 0], head: [0.5, 0, 0.2], jaw: [0.3, 0, 0] })]] },
};

const _v = new THREE.Vector3(), _q = new THREE.Quaternion();
class Horse extends QuadModel {
  constructor(proto) { super(proto); this.refSpeed = 10; }
  // 앉는 자리(월드)와 그 기울기
  saddle(pos, quat) {
    this.group.updateWorldMatrix(true, false); this.inner.updateMatrixWorld(true);
    const b = this.bones[this.I.body], c = this.bones[this.I.chest];
    pos.set(0, TOP + 0.075, -0.09); b.localToWorld(pos);
    _v.set(0, TOP + 0.075, -0.09); c.localToWorld(_v); pos.lerp(_v, 0.35);
    b.getWorldQuaternion(quat); c.getWorldQuaternion(_q); quat.slerp(_q, 0.35);
    return pos;
  }
}

// 탄 사람을 안장에 앉힌다. 말의 자세를 먼저 갱신한 뒤에 부른다. up: 올라타는 중(0 땅 → 1 안장), from: 올라타기 시작한 자리
const _p = new THREE.Vector3(), _r = new THREE.Quaternion(), _up = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
export function seat(horse, rider, dt, o = {}) {
  const go = horse.move, gal = smooth((horse.v - 4.2) / 3.4), I = horse.I;
  const ride = rider.ride || { cyc: 0, gal: 0, go: 0, nod: 0, dash: 0 };
  ride.cyc = horse.cyc; ride.gal = gal; ride.go = go; ride.nod = clamp(horse.P[I.neck * 3] - 0.04, -0.2, 1) * (1 - go);
  ride.dash += ((o.dash ? 1 : 0) - ride.dash) * (1 - Math.exp(-dt * 5));
  if (!rider.ride) rider.setRide(ride);
  horse.saddle(_p, _r);
  // 말이 앞뒤로 출렁여도 사람은 허리로 받아 절반만 따라간다
  _e.setFromQuaternion(_r, 'YXZ'); _up.setFromEuler(_e.set(_e.x * 0.45, _e.y, _e.z * 0.5, 'YXZ'));
  const g = rider.group, up = o.up ?? 1, k = rider.scale;
  _p.y += 0.045 * (k - 1);
  if (up < 1 && o.from) { const e = up * up * (3 - 2 * up); _p.lerpVectors(o.from, _p, e); _p.y += Math.sin(up * PI) * 0.55; }
  if (g.parent && g.parent.type !== 'Scene') { g.parent.updateWorldMatrix(true, false); g.parent.worldToLocal(_p); _up.premultiply(g.parent.getWorldQuaternion(_pq).invert()); }
  g.position.copy(_p); g.quaternion.copy(_up);
  rider.update(dt);
}

export function createHorse(coat = 'jeolda', tier = 0) {
  const key = coat + tier;
  if (!protos.has(key)) protos.set(key, build(coat, tier));
  return new Horse(protos.get(key));
}

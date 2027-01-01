// 차림새: 부위마다 고른 모습(looks.js 의 부호)을 직업의 기본 차림 위에 겹쳐 몸 설계(spec)를 만든다.
//   dressSpec(def, look, classId) → buildBody 에 넘길 spec
//   장비 1단계의 옷은 직업의 기본 차림 그대로고, 2단계부터 갑옷·투구·신이 저마다 다른 모양이 된다.
import * as THREE from 'three';
import { Builder, shade, mix, slider, TAU } from './util.js';
import { headPt, headCap, fitHat } from './hats.js';
import { D2R } from './skull.js';
import { relicGear } from './relicgear.js';
import { festWear } from './festwear.js';
import { vilWear } from './vilwear.js';
import { shard, sprig, star, star5, comet, crescent, patchTail, PATCH, PEARL } from './weaponkit.js';

const PI = Math.PI;
const SIDES = [['L', 1], ['R', -1]];
const V = () => new THREE.Vector3();
const GOLD = '#f0c655', IVORY = '#fff3d6', INK = '#2a1a12', TIGER = '#ee9a34';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const cl01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;
const seq = (n) => () => { n = (n * 16807) % 2147483647; return n / 2147483647; };

// ------------------------------------------------------------------ 표면 도구
// 머리 위의 면. a: 방위각(0 = 앞, + = 왼쪽), f: 고도(도) + 90
function headSurf(ctx, k = 1, off = [0, 0, 0]) {
  const o = [ctx.headW[0] + ctx.hc[0] + off[0], ctx.headW[1] + ctx.hc[1] + off[1], ctx.headW[2] + ctx.hc[2] + off[2]];
  return faceOut({ n: 181, base: ctx.headW, point: (a, f, out = V()) => { const p = headPt(ctx, a, (f - 90) * D2R, k); return out.set(o[0] + p[0], o[1] + p[1], o[2] + p[2]); } });
}
// 회전체 위의 면(투구). prof: [[반지름, 높이], ...], y: 머리 중심에서의 높이, q: 배율
function latheSurf(ctx, prof, y, q = 1, sz = 1) {
  const cx = ctx.headW[0] + ctx.hc[0], cy = ctx.headW[1] + ctx.hc[1] + y, cz = ctx.headW[2] + ctx.hc[2] - 0.01, n = prof.length;
  return faceOut({
    n, base: ctx.headW,
    point: (a, f, out = V()) => { const i = clamp(Math.floor(f), 0, n - 2), t = f - i, r = lerp(prof[i][0], prof[i + 1][0], t) * q; return out.set(cx + Math.sin(a) * r, cy + lerp(prof[i][1], prof[i + 1][1], t) * q, cz + Math.cos(a) * r * sz); },
  });
}
function faceOut(S) {
  S.off = null; S.skin = null;
  S.weights = () => ({ head: 1 });
  S.normal = (a, f, out = V()) => {
    const f0 = Math.max(0, f - 0.3), f1 = Math.min(S.n - 1, f + 0.3), p0 = S.point(a - 0.02, f), p1 = S.point(a + 0.02, f), q0 = S.point(a, f0), q1 = S.point(a, f1);
    return out.crossVectors(p1.sub(p0), q1.sub(q0)).normalize();
  };
  return S;
}
// 머리 면의 한 조각을 얇은 껍질로 만든다. at(u, v) → [a, f] (u, v: 0..1), colFn(u, v) → 색
function patch(B, S, at, nu, nv, col, o = {}) {
  const pos = [], cl = [], idx = [], P = V(), N = V(), c = new THREE.Color(), th = o.th ?? 0.008;
  const inner = o.inner || shade(typeof col === 'string' ? col : col(0.5, 0.5), -0.16, 0.45);
  for (const side of [0, 1]) for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv, [a, f] = at(u, v);
    S.point(a, f, P);
    if (o.bump) { S.normal(a, f, N); P.addScaledVector(N, o.bump(u, v)); }
    if (side) { S.normal(a, f, N); P.addScaledVector(N, -th); }
    pos.push(P.x - S.base[0], P.y - S.base[1], P.z - S.base[2]);
    c.set(side ? inner : typeof col === 'string' ? col : col(u, v));
    cl.push(c.r, c.g, c.b);
  }
  const W = nu + 1, M = W * (nv + 1);
  // 감는 방향: u 가 왼쪽(+a), v 가 위로 갈 때 바깥이 앞면
  const [a0, f0] = at(0.5, 0.5), [a1] = at(0.6, 0.5), [, f1] = at(0.5, 0.6), flip = (a1 - a0) * (f1 - f0) < 0;
  const quad = (p, q, r, s) => { if (flip) idx.push(p, r, q, q, r, s); else idx.push(p, q, r, q, s, r); };
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const p = j * W + i; quad(p, p + 1, p + W, p + W + 1); quad(M + p + 1, M + p, M + p + W + 1, M + p + W); }
  // 가장자리
  const edge = [];
  for (let i = 0; i <= nu; i++) edge.push(i);
  for (let j = 1; j <= nv; j++) edge.push(j * W + nu);
  for (let i = nu - 1; i >= 0; i--) edge.push(nv * W + i);
  for (let j = nv - 1; j > 0; j--) edge.push(j * W);
  for (let i = 0; i < edge.length; i++) { const p = edge[i], q = edge[(i + 1) % edge.length]; quad(M + p, M + q, p, q); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3));
  g.setIndex(idx); g.computeVertexNormals();
  // soft: 얼굴처럼 법선을 앞으로 모아 한가운데에 그늘 경계가 생기지 않게 한다
  if (o.soft) { const nr = g.attributes.normal; for (let i = 0; i < M; i++) { N.set(nr.getX(i) * (1 - o.soft), nr.getY(i) * (1 - o.soft) + 0.3 * o.soft, nr.getZ(i) * (1 - o.soft) + 0.95 * o.soft).normalize(); nr.setXYZ(i, N.x, N.y, N.z); } }
  B.add(g, null, { bone: 'head' });
}
// 둥근 조각(가면): 중심 (a0, f0), 반폭 A, E(도)
const oval = (a0, f0, A, E, p = 2.4) => (u, v) => {
  const th = (u - 0.5) * 2, w = (v - 0.5) * 2, r = Math.pow(Math.pow(Math.abs(th), p) + Math.pow(Math.abs(w), p), 1 / p), m = Math.max(Math.abs(th), Math.abs(w)), k = r > 0 ? m / r : 1;
  return [a0 + th * k * A * D2R, f0 + w * k * E];
};

// 면 위의 한 점 (a, f) 둘레에 작은 그림을 붙인다. parts: [{ x, y, w, h, col, shape, rot, ... }] (m, x + = a 방향, y + = f 방향)
function decal(B, S, a, f, parts, o) {
  const ka = S.point(a + 0.04, f).distanceTo(S.point(a, f)) / 0.04, up = slider(S, a, f);
  B.plates(S, parts.map((q) => ({ ...q, a: a + (q.x || 0) / ka, f: up(q.y || 0) })), { tilt: 0, ...o });
}
const petals = (r, col, x = 0, y = 0, l = 0) => {
  const out = [];
  for (let i = 0; i < 5; i++) { const t = (i / 5) * TAU + PI / 2; out.push({ x: x + Math.cos(t) * r * 0.55, y: y + Math.sin(t) * r * 0.55, w: r, h: r, shape: 'round', col, edge: shade(col, -0.1), lift: 0.004 + l + (i % 2) * 0.0015 }); }
  out.push({ x, y, w: r * 0.5, h: r * 0.5, shape: 'round', col: '#ffd76a', edge: '#e0a030', lift: 0.0085 + l });
  return out;
};

// 면을 판으로 덮는다. ys: 줄마다의 높이 y (아래 → 위) 또는 o.f 로 고리 번호
//   o: { w 판 너비, h 판 높이, col | (i, j, n) → 색, edge, shape, brick, skip:(a, i) → bool, tilt, lift, ref:[a0, a1], jit }
function tile(B, S, ys, o) {
  const list = [], R = seq(o.seed || 77), a0 = o.ref ? o.ref[0] : 0, span = o.ref ? o.ref[1] - o.ref[0] : TAU, P = V(), Q = V();
  ys.forEach((y, i) => {
    const f = o.f ? y : S.atY(y);
    let per = 0;
    S.point(a0, f, P);
    for (let j = 1; j <= 24; j++) { S.point(a0 + (j / 24) * span, f, Q); per += P.distanceTo(Q); P.copy(Q); }
    const n = Math.max(3, Math.round(per / o.w)), da = span / n;
    for (let j = 0; j < n; j++) {
      const a = a0 + (j + 0.5 + (o.brick && i % 2 ? 0.5 : 0)) * da + (o.jit ? (R() - 0.5) * da * o.jit : 0);
      if (o.ref && (a < a0 || a > a0 + span)) continue;
      if (o.skip && o.skip(((a % TAU) + TAU) % TAU, i)) continue;
      const w = S.point(a - da / 2, f, P).distanceTo(S.point(a + da / 2, f, Q));
      list.push({ a, f, w: o.fix ? o.h : w * (o.wk ?? 1.05), h: o.h * (o.jit ? 0.85 + R() * 0.3 : 1), rot: (o.rot || 0) + (o.jit ? (R() - 0.5) * 0.5 : 0), col: typeof o.col === 'function' ? o.col(i, j, n) : o.col, edge: typeof o.edge === 'function' ? o.edge(i, j, n) : o.edge, shape: o.shape });
    }
  });
  B.plates(S, list, { tilt: o.tilt, lift: o.lift, bulge: o.bulge, inset: o.inset, line: o.line });
}
const steps = (y0, y1, n) => Array.from({ length: n }, (_, i) => y0 + ((i + 0.5) / n) * (y1 - y0));
// 털 뭉치: 뾰족한 잎 모양을 겹겹이
const fur = (B, S, ys, c0, c1, o = {}) => tile(B, S, ys, { w: 0.032, h: 0.062, wk: 1.5, line: true, shape: 'leaf', brick: true, tilt: 0.02, lift: 0.006, bulge: 0.008, inset: 0.6, jit: 0.5, col: (i, j) => ((i * 7 + j * 3) % 4 === 0 ? c1 : c0), edge: (i, j) => shade((i * 7 + j * 3) % 4 === 0 ? c1 : c0, -0.12, 0.6), ...o });
// 호랑이 줄무늬: 바탕 위에 끝이 뾰족한 검은 띠
const stripes = (B, S, list, col = INK, lift = 0.004) => { for (const [a0, f0, a1, f1, w] of list) B.band(S, [[a0, f0, w * 0.2], [lerp(a0, a1, 0.45), lerp(f0, f1, 0.4), w], [a1, f1, w * 0.08]], w, col, { lift, sub: 3 }); };

// ------------------------------------------------------------------ 몸: 갑옷
// 직업마다 갑옷의 무게가 다르다: 검객은 온몸, 궁사는 가슴과 허리, 도사는 도포 위의 운견, 자객은 가슴과 한쪽 어깨
const WEIGHT = { swordsman: 'heavy', archer: 'mid', mage: 'robe', assassin: 'light', mudang: 'robe' };
// 단계별 옷감 [윗옷, 자락, 바지]
// 물감 그대로의 빛깔은 옷감 같지 않다: 채도를 조금 누르고 짙은 쪽으로 옮긴다
const _hs = {}, calm = (c) => { if (typeof c === 'string') { const q = new THREE.Color(c); q.getHSL(_hs); return '#' + q.setHSL(_hs.h, _hs.s * 0.78, _hs.l * (1 - 0.13 * _hs.s)).getHexString(); } for (const k in c) c[k] = calm(c[k]); return c; };
const CLOTH = calm({
  mudang: { 2: ['#8a4a78', '#6e3a62', '#e8dcd0'], 3: ['#d8487a', '#2f4f9c', '#f6eef2'], 4: ['#c8283a', '#26305c', '#f0c655'], 5: ['#d8602a', '#7a2a3a', '#f8e8c8'], 6: ['#2a7f9c', '#1c4a86', '#f4e4ee'], 7: ['#c8a0dc', '#7a86c8', '#f4f6ff'], 8: ['#f090b0', '#5fae5a', '#fff6de'], 9: ['#8a3a7c', '#2b3066', '#f1ebfa'], 10: ['#e8a8d8', '#4a5ac0', '#fbf4ff'] },
  swordsman: { 2: ['#35508e', '#2b4174', '#d5cfc2'], 3: ['#2c55bb', '#234598', '#e8edf4'], 4: ['#8c2228', '#6e1a20', '#3a2c34'], 5: ['#6b3a22', '#4c2919', '#37281f'], 6: ['#1c4a86', '#163a6c', '#e2f1f4'], 7: ['#3f6aa8', '#2f5488', '#eef3fa'], 8: ['#3f8f5a', '#2f7446', '#fff6de'], 9: ['#3a4080', '#2b3066', '#efe8f8'], 10: ['#243274', '#1b265c', '#eef1ff'] },
  archer: { 2: ['#4a7a56', '#3a6345', '#d9cfb6'], 3: ['#2f8f77', '#25745f', '#e8efe6'], 4: ['#a5342c', '#832822', '#f0e4cc'], 5: ['#8a5528', '#6b401d', '#3a2a20'], 6: ['#1f7f86', '#18656c', '#eef6f0'], 7: ['#6f93c4', '#557aac', '#f2f6fc'], 8: ['#7fb848', '#659a38', '#fff6de'], 9: ['#5a62ae', '#454c90', '#f1ebfa'], 10: ['#3458b4', '#284690', '#f2f5ff'] },
  mage: { 2: ['#dbe0e8', '#c3cbd8', '#cfd6e0'], 3: ['#eef3fb', '#cfdcf0', '#dfe8f4'], 4: ['#fbf0e4', '#f0dcc8', '#8c2228'], 5: ['#f8e4bf', '#eccf9c', '#4c2919'], 6: ['#e6f8f6', '#c2ebe8', '#1c4a86'], 7: ['#eaf4ff', '#c6dcf4', '#3f6aa8'], 8: ['#fff9e4', '#dcefb8', '#5f9c48'], 9: ['#454b96', '#343a7a', '#f1ebfa'], 10: ['#f3f5ff', '#d9e2fb', '#2a3a86'] },
  assassin: { 2: ['#454056', '#383446', '#33303f'], 3: ['#3a3d68', '#2f3156', '#2e3050'], 4: ['#4a1c30', '#3a1526', '#2c1a26'], 5: ['#3a2820', '#2c1e18', '#2a1e1a'], 6: ['#1a2f58', '#142546', '#152442'], 7: ['#33507f', '#263d64', '#1d2b46'], 8: ['#24573e', '#1b4331', '#1d3a2c'], 9: ['#262a54', '#1c2044', '#23264a'], 10: ['#161d44', '#101635', '#1a2148'] },
});
const PLATE_T = calm({
  2: { p: '#77829a', p2: '#69738a', e: '#343a48', rim: '#a9b3c4', trim: '#c9cfda', sash: '#5a3d2a', br: '#4a5060' },
  3: { p: '#cbd7e5', p2: '#b7c6d8', e: '#4f6480', rim: '#f2f7fc', trim: '#f4f7fb', sash: '#c8382e', br: '#9fb0c4' },
  4: { p: '#d23a32', p2: '#be2e2a', e: '#f0c655', rim: '#f0c655', trim: '#f0c655', sash: '#2b2430', br: '#a82a28' },
  5: { p: TIGER, p2: '#e28a28', e: '#8a4a18', rim: IVORY, trim: IVORY, sash: '#2a1a12', br: '#c87a28' },
  6: { p: '#2fa8a6', p2: '#258f96', e: '#f3d068', rim: '#ffd76a', trim: '#ffd76a', sash: '#e8483a', br: '#2a8a94' },
  7: { p: '#d3e7fa', p2: '#a9cbee', e: '#5f86b8', rim: '#ffffff', trim: '#ffffff', sash: '#24477e', br: '#86a9d6' },
  8: { p: '#a9d86a', p2: '#86c04c', e: '#5f9a44', rim: '#ffd25e', trim: '#ffd25e', sash: '#e8588a', br: '#4f9048' },
  9: { p: '#5a63a0', p2: '#474f8a', e: '#c8bcf4', rim: '#f3cf6a', trim: '#f3cf6a', sash: '#ef7f9c', br: '#3a4080' },
  10: { p: '#eef2ff', p2: '#d3defc', e: '#6f82d6', rim: '#ffe08c', trim: '#ffe08c', sash: '#3f5fd0', br: '#a9b8f2' },
});
const ICE = '#4f98ee', ICE2 = '#d8f0ff', SNOW = '#ffffff', SNOW2 = '#dfe9f6', PINK = '#ff86ac', PINK2 = '#ffc4d6';
// 7단계: 얼음 판의 빛깔(결마다 조금씩 다르게)
const iceCol = (i, j) => mix('#a9cbee', '#f4faff', ((i * 5 + j * 3) % 5) * 0.22);
const leafCol = (i, j) => ['#a4d468', '#b2dd78', '#9acb5e'][(i * 2 + j) % 3];
// 9단계: 밤빛 쇠 조각 사이에 조각보의 천 빛깔이 드문드문 섞인다
const IRON9 = ['#5a63a0', '#4b5390', '#6a74b4', '#424a84'];
const ironCol = (i, j) => IRON9[(i * 3 + j * 5) % 4];
const quiltCol = (i, j) => ((i * 7 + j * 3) % 5 === 0 ? PATCH[(i * 2 + j) % PATCH.length] : ironCol(i, j));
// 10단계: 자개 판. 흰 바탕에 다섯 빛이 어린다
const pearlCol = (i, j) => PEARL[(i * 2 + j * 3) % 5];
const GAP = (a) => a > 63 * D2R && a < 98 * D2R;          // 앞자락 여밈
const PLATE_MAT = { 2: 1, 3: 1, 4: 0.8, 5: 0.6, 6: 0.8, 7: 0.8, 8: 0.4, 9: 1, 10: 0.8 };
function armour(t, w) {
  const T = PLATE_T[t], heavy = w === 'heavy', robe = w === 'robe', light = w === 'light';
  return Object.assign((B, ctx) => {
    const { torso, coat, L } = ctx, yB = L.yW + 0.045, yT = L.yC + (robe ? 0.045 : light ? 0.075 : 0.1), H = yT - yB;
    if (t === 2) {
      // 두정갑: 천 위에 둥근 쇠못
      if (!robe) tile(B, torso, steps(yB, yT, 5), { w: 0.05, h: 0.021, fix: true, shape: 'round', brick: true, tilt: 0, bulge: 0.009, inset: 0.68, col: T.rim, edge: T.e });
      B.band(torso, ringPath(torso, yT + 0.012), 0.016, T.p, { lift: 0.005 });
      if (coat) tile(B, coat, coatRows(coat, L, heavy ? 4 : robe ? 5 : 3), { f: true, w: 0.064, h: 0.021, fix: true, shape: 'round', brick: true, tilt: 0, bulge: 0.009, inset: 0.68, col: T.rim, edge: T.e, skip: GAP });
      if (!light) decal(B, torso, 90 * D2R, torso.atY(yB + H * 0.62), [{ w: 0.12, h: 0.12, shape: 'disc', col: T.p, inset: 0.86, edge: T.e, lift: 0.008 }, { w: 0.055, h: 0.055, shape: 'disc', col: T.rim, edge: T.p2, lift: 0.013 }], { bulge: 0.008 });
    } else if (t === 3) {
      // 찰갑: 네모난 쇠 미늘을 붉은 끈으로 엮었다
      const n = robe ? 3 : 5;
      tile(B, torso, steps(yB, yT, n), { w: 0.038, h: (H / n) * 1.3, col: (i, j) => (j % 2 ? T.p : T.p2), edge: T.e, tilt: 0.007 });
      for (let i = 1; i < n; i += 2) B.band(torso, ringPath(torso, yB + (i / n) * H), 0.006, '#d8402f', { lift: 0.0165 });
      B.band(torso, ringPath(torso, yT + 0.004), 0.018, T.sash, { lift: 0.012 });
      if (coat && !robe) { const r = coatRows(coat, L, heavy ? 5 : 4).slice(heavy ? 1 : 2); tile(B, coat, r, { f: true, w: 0.044, h: 0.066, col: (i, j) => (j % 2 ? T.p : T.p2), edge: T.e, skip: GAP, tilt: 0.007 }); }
    } else if (t === 4) {
      // 붉은 비늘에 금테를 두른 갑옷
      const n = robe ? 3 : 6;
      tile(B, torso, steps(yB, yT, n), { w: 0.046, h: (H / n) * 1.75, shape: 'scale', brick: true, col: (i) => (i % 2 ? T.p : T.p2), edge: T.e, tilt: 0.008, inset: 0.7 });
      B.band(torso, ringPath(torso, yT + 0.006), 0.02, T.rim, { lift: 0.013 });
      decal(B, torso, 90 * D2R, torso.atY(yB + H * 0.66), [{ w: 0.1, h: 0.1, shape: 'disc', col: '#fff0b8', edge: '#c8902a', inset: 0.8, lift: 0.016 }, { w: 0.05, h: 0.05, shape: 'round', col: T.p, edge: '#8c1a1a', lift: 0.021 }], { bulge: 0.012 });
      if (coat && !robe) tile(B, coat, coatRows(coat, L, heavy ? 6 : 5).slice(heavy ? 0 : 1), { f: true, w: 0.056, h: 0.075, shape: 'scale', brick: true, col: (i) => (i % 2 ? T.p : T.p2), edge: T.e, skip: GAP, tilt: 0.007, inset: 0.7 });
    } else if (t === 5) {
      // 호피 갑옷: 가죽 흉갑 위로 범털과 발톱 목걸이
      B.band(torso, ringPath(torso, yB + 0.004), 0.05, '#7a4424', { lift: 0.006 });
      const yF = robe ? L.ySh - 0.03 : light ? yT + 0.03 : yT - 0.02;
      fur(B, torso, light ? [yF, yF + 0.025] : [yF, yF + 0.032, yF + 0.062], T.p, IVORY);
      const y1 = torso.atY(yF - 0.03);
      for (let i = 0; i < 7; i++) decal(B, torso, (90 + (i - 3) * 13) * D2R, y1 - Math.abs(i - 3) * -0.06, [{ y: -0.018, w: 0.02, h: 0.058, shape: 'leaf', col: IVORY, edge: '#c8a878', lift: 0.02 }], { tilt: 0.008, bulge: 0.006 });
      if (coat) { fur(B, coat, robe ? [0.35, 1.0] : [0.3, 1.0, 1.7], T.p, IVORY, { f: true, w: 0.036, h: robe ? 0.09 : 0.075 }); }
      if (!robe) for (const s of [1, -1]) for (let i = 0; i < 3; i++) B.band(torso, [[(90 + s * 74) * D2R, torso.atY(yB + 0.045 + i * 0.035), 0.004], [(90 + s * 50) * D2R, torso.atY(yB + 0.036 + i * 0.035), 0.016], [(90 + s * 26) * D2R, torso.atY(yB + 0.05 + i * 0.035), 0.002]], 0.01, INK, { lift: 0.006 });
    } else if (t === 7) {
      // 설린갑: 모난 얼음 판을 엇갈려 엮고, 깃과 아랫단에 흰 털을 둘렀다
      const n = robe ? 3 : 5;
      tile(B, torso, steps(yB, yT, n), { w: 0.062, h: (H / n) * 1.5, wk: 0.92, shape: 'rect', rot: PI / 4, brick: true, col: iceCol, edge: T.e, tilt: 0.007, bulge: 0.01, inset: 0.84 });
      fur(B, torso, robe ? [L.ySh - 0.02] : [yT - 0.006, yT + 0.022], SNOW, SNOW2, { h: 0.058 });
      if (coat) { if (!robe) tile(B, coat, coatRows(coat, L, heavy ? 4 : 3).slice(1), { f: true, w: 0.07, h: 0.09, wk: 0.9, shape: 'rect', rot: PI / 4, brick: true, col: iceCol, edge: T.e, skip: GAP, tilt: 0.007, bulge: 0.01, inset: 0.84 }); fur(B, coat, robe ? [0.35, 0.95] : [0.35, 0.95], SNOW, SNOW2, { f: true, w: 0.038, h: 0.075 }); }
      snowflake(B, torso, 90 * D2R, torso.atY(yB + H * (robe ? 0.72 : 0.6)), 0.052);
      for (const s of [1, -1]) decal(B, torso, (90 + s * 40) * D2R, torso.atY(yB + H * 0.2), [{ w: 0.03, h: 0.1, shape: 'leaf', rot: PI + s * 0.2, col: '#ffffff', edge: '#8fb8e4', lift: 0.02 }], { tilt: 0.01, bulge: 0.01 });
    } else if (t === 8) {
      // 화엽갑: 버들잎을 겹쳐 엮고, 어깨에서 허리로 꽃타래를 걸었다
      const n = robe ? 3 : 6;
      tile(B, torso, steps(yB, yT, n), { w: 0.034, h: (H / n) * 2.3, wk: 1.15, shape: 'leaf', rot: PI, brick: true, col: leafCol, edge: T.e, tilt: 0.011, bulge: 0.008, inset: 0.74 });
      B.band(torso, ringPath(torso, yT + 0.012), 0.024, T.rim, { lift: 0.017 });
      if (coat) tile(B, coat, robe ? [0.5, 0.95] : coatRows(coat, L, heavy ? 6 : 5).slice(0, 2), { f: true, w: 0.046, h: 0.11, wk: 1.15, shape: 'leaf', rot: PI, brick: true, col: leafCol, edge: T.e, skip: robe ? null : GAP, tilt: 0.011, bulge: 0.008, inset: 0.74 });
      const at = (q) => [(132 - q * 88) * D2R, torso.atY(lerp(yT - 0.004, yB + 0.012, q))];
      B.band(torso, [0, 0.33, 0.66, 1].map((q) => at(q)), 0.02, '#4f9048', { lift: 0.026, sub: 4 });
      [[0.04, 0.05, PINK], [0.2, 0.036, '#ffffff'], [0.36, 0.046, PINK2], [0.52, 0.036, '#ffd84a'], [0.68, 0.046, PINK], [0.84, 0.034, '#ffffff'], [0.98, 0.044, PINK2]].forEach(([q, r, c]) => { const [a, f] = at(q); decal(B, torso, a, f, petals(r, c, 0, 0, 0.026)); });
    } else if (t === 9) {
      // 꿈쇠 갑옷: 밤빛 쇠를 네모로 잘라 조각보처럼 이었다. 가슴에 초승달과 별
      const n = robe ? 3 : 5;
      tile(B, torso, steps(yB, yT, n), { w: 0.056, h: (H / n) * 1.12, wk: 1.0, shape: 'rect', brick: true, col: quiltCol, edge: T.e, tilt: 0.004, bulge: 0.01, inset: 0.84 });
      B.band(torso, ringPath(torso, yT + 0.008), 0.02, T.rim, { lift: 0.014 });
      if (coat) tile(B, coat, robe ? coatRows(coat, L, 7).slice(0, 2) : coatRows(coat, L, heavy ? 5 : 4).slice(light ? 1 : 0), { f: true, w: 0.07, h: 0.075, wk: 1.0, shape: 'rect', brick: true, col: quiltCol, edge: T.e, skip: robe ? null : GAP, tilt: 0.005, bulge: 0.01, inset: 0.84 });
      const cy = torso.atY(yB + H * (robe ? 0.74 : 0.64)), k = light ? 0.8 : 1;
      decal(B, torso, 90 * D2R, cy, [{ w: 0.118 * k, h: 0.118 * k, shape: 'disc', col: '#2b3066', inset: 0.88, edge: T.rim, lift: 0.017 }], { bulge: 0.006 });
      const q = torso.point(PI / 2, cy); crescent(B, [q.x, q.y - L.yC, q.z + 0.03], 0.042 * k, 0.019 * k, PI * 0.2, T.rim, 'z', { bone: 'chest' });
    } else if (t === 10) {
      // 별빛 갑옷: 자개를 물방울 모양으로 켜 켜켜이 엮었다. 가슴의 큰 별에서 은하수가 허리로 흐른다
      const n = robe ? 3 : 5, cy = torso.atY(yB + H * (robe ? 0.74 : 0.66)), k = light ? 0.82 : 1;
      tile(B, torso, steps(yB, yT, n), { w: 0.042, h: (H / n) * 2.0, wk: 1.16, shape: 'round', brick: true, col: pearlCol, edge: T.e, tilt: 0.01, bulge: 0.01, inset: 0.86 });
      B.band(torso, ringPath(torso, yT + 0.008), 0.022, T.rim, { lift: 0.015 });
      if (coat) tile(B, coat, robe ? coatRows(coat, L, 7).slice(0, 2) : coatRows(coat, L, heavy ? 6 : 5).slice(light ? 1 : 0), { f: true, w: 0.05, h: 0.1, wk: 1.18, shape: 'round', brick: true, col: pearlCol, edge: T.e, skip: robe ? null : GAP, tilt: 0.011, bulge: 0.01, inset: 0.86 });
      const at = (q) => [(128 - q * 84) * D2R, torso.atY(lerp(yT + 0.004, yB + 0.004, q))];
      B.band(torso, [0, 0.33, 0.66, 1].map((q) => at(q)), 0.026, '#243274', { lift: 0.026, sub: 4 }); B.band(torso, [0, 0.33, 0.66, 1].map((q) => at(q)), 0.006, '#8fd8ff', { lift: 0.0285, sub: 4 });
      decal(B, torso, 90 * D2R, cy, [{ w: 0.104 * k, h: 0.104 * k, shape: 'disc', col: '#1b265c', inset: 0.86, edge: T.rim, lift: 0.029 }], { bulge: 0.006 });
      const q = torso.point(PI / 2, cy); star5(B, [q.x, q.y - L.yC, q.z + 0.042], 0.052 * k, T.rim, 'z', PI / 2, { bone: 'chest' });
    } else {
      // 용린갑: 청록 비늘에 금테, 가슴의 여의주
      const n = robe ? 3 : 7;
      tile(B, torso, steps(yB, yT, n), { w: 0.04, h: (H / n) * 1.95, shape: 'scale', brick: true, col: (i, j) => mix(T.p2, '#7ff0dc', ((i * 5 + j * 3) % 5) * 0.11), edge: T.e, tilt: 0.009, inset: 0.78 });
      B.band(torso, ringPath(torso, yT + 0.008), 0.022, T.rim, { lift: 0.014 });
      if (coat) tile(B, coat, robe ? coatRows(coat, L, 8).slice(0, 2) : coatRows(coat, L, heavy ? 7 : 6).slice(light ? 2 : 0), { f: true, w: 0.05, h: 0.076, shape: 'scale', brick: true, col: (i, j) => mix(T.p2, '#7ff0dc', ((i * 5 + j * 3) % 5) * 0.11), edge: T.e, skip: GAP, tilt: 0.008, inset: 0.78 });
      decal(B, torso, 90 * D2R, torso.atY(yB + H * 0.7), [{ w: 0.088, h: 0.088, shape: 'disc', col: T.rim, edge: '#a87420', lift: 0.017 }], { bulge: 0.008 });
    }
    // 어깨
    if (robe) cloudCollar(B, ctx, T, t);
    else for (const [Ln, sx] of SIDES) if (!(light && Ln === 'R' && t < 5)) pauldron(B, ctx, Ln, sx, t, T, heavy ? 1 : w === 'mid' ? 0.86 : 0.8);
    // 팔뚝: 토시 위에 덧댄 판
    if (!robe && t >= 3) for (const [Ln, sx] of SIDES) {
      const S = ctx.arms[Ln], yW = L.ySh - ctx.d.upperArm - ctx.d.foreArm, a0 = sx > 0 ? 0 : PI, ref = [a0 - 1.25, a0 + 1.25];
      if (t === 5) fur(B, S, [yW + 0.13, yW + 0.1], T.p, IVORY, { w: 0.026, h: 0.05, rot: PI });
      else if (t === 7) { fur(B, S, [yW + 0.135, yW + 0.112], SNOW, SNOW2, { w: 0.026, h: 0.05, rot: PI }); tile(B, S, [yW + 0.08, yW + 0.045], { w: 0.044, h: 0.05, rot: PI / 4, wk: 0.9, shape: 'rect', brick: true, col: iceCol, edge: T.e, tilt: 0.005, bulge: 0.007, lift: 0.003, ref }); }
      else if (t === 8) { tile(B, S, [yW + 0.12, yW + 0.09, yW + 0.06, yW + 0.03], { w: 0.026, h: 0.058, wk: 1.15, shape: 'leaf', brick: true, col: leafCol, edge: T.e, tilt: 0.006, lift: 0.003, inset: 0.74, ref }); decal(B, S, a0, S.atY(yW + 0.13), petals(0.03, PINK, 0, 0, 0.01)); }
      else if (t === 9) { tile(B, S, [yW + 0.115, yW + 0.075, yW + 0.035], { w: 0.036, h: 0.036, wk: 1, shape: 'rect', brick: true, col: quiltCol, edge: T.e, tilt: 0.004, bulge: 0.006, lift: 0.003, inset: 0.84, ref }); B.band(S, ringPath(S, yW + 0.142), 0.012, T.rim, { lift: 0.006 }); }
      else if (t === 10) { tile(B, S, [yW + 0.122, yW + 0.09, yW + 0.058, yW + 0.026], { w: 0.032, h: 0.05, wk: 1.1, shape: 'round', brick: true, col: pearlCol, edge: T.e, tilt: 0.006, bulge: 0.007, lift: 0.003, inset: 0.8, ref }); B.band(S, ringPath(S, yW + 0.148), 0.013, T.rim, { lift: 0.006 }); decal(B, S, a0, S.atY(yW + 0.085), [{ w: 0.036, h: 0.036, shape: 'disc', col: '#1b265c', edge: T.rim, inset: 0.8, lift: 0.014 }], { bulge: 0.005 }); }
      else tile(B, S, [yW + 0.12, yW + 0.09, yW + 0.06, yW + 0.03], { w: 0.03, h: 0.042, rot: PI, shape: t === 3 ? 'rect' : 'scale', col: (i) => (i % 2 ? T.p : T.p2), edge: T.e, tilt: 0.005, lift: 0.003, ref });
    }
  }, { mat: PLATE_MAT[t] });
}
const ringPath = (S, y) => { const f = S.atY(y); return Array.from({ length: 13 }, (_, i) => [(i / 12) * TAU, f]); };
// 자락의 줄(고리 번호): 아랫단 바로 위에서 허리까지
const coatRows = (S, L, n) => Array.from({ length: n }, (_, i) => 0.6 + ((i + 0.5) / n) * (S.n - 1.9));
function armourGlow(t, w) {
  if (t < 6) return null;
  return (G, ctx) => {
    const { torso, L } = ctx, y = L.yW + 0.045 + (L.yC + (w === 'robe' ? 0.045 : w === 'light' ? 0.075 : 0.1) - L.yW - 0.045) * 0.7, p = torso.point(PI / 2, torso.atY(y));
    if (t === 8) { for (const s of [1, -1]) { const q = torso.point((90 + s * 58) * D2R, torso.atY(L.yW + 0.075)); G.orb(0.011, '#c8ff8a', { bone: 'chest', pos: [q.x * 1.12, q.y - L.yC, q.z + 0.02] }, 8, 6); } return; }
    if (t === 9) { const q = torso.point(PI / 2, torso.atY(L.yW + 0.045 + (L.yC + (w === 'robe' ? 0.045 : w === 'light' ? 0.075 : 0.1) - L.yW - 0.045) * (w === 'robe' ? 0.74 : 0.64))); star(G, [q.x + 0.014, q.y - L.yC + 0.012, q.z + 0.034], w === 'light' ? 0.024 : 0.03, '#fff0b0', 'z', { bone: 'chest' }); return; }
    if (t === 10) {
      const yB = L.yW + 0.045, H = L.yC + (w === 'robe' ? 0.045 : w === 'light' ? 0.075 : 0.1) - yB, k = w === 'light' ? 0.82 : 1, q = torso.point(PI / 2, torso.atY(yB + H * (w === 'robe' ? 0.74 : 0.66)));
      G.orb(0.0155 * k, '#f4fbff', { bone: 'chest', pos: [q.x, q.y - L.yC, q.z + 0.052], scale: [1, 1, 0.7] }, 10, 8);
      for (const [u, r] of [[0.02, 0.015], [0.2, 0.011], [0.78, 0.013], [0.98, 0.017]]) { const p2 = torso.point((128 - u * 84) * D2R, torso.atY(lerp(yB + H + 0.004, yB + 0.004, u))), m = Math.hypot(p2.x, p2.z); star(G, [p2.x + (p2.x / m) * 0.034, p2.y - L.yC, p2.z + (p2.z / m) * 0.034], r, '#dff3ff', 'z', { bone: 'chest' }); }
      return;
    }
    G.orb(t === 7 ? 0.015 : 0.024, t === 7 ? '#a8dcff' : '#7affea', { bone: 'chest', pos: [p.x, p.y - L.yC, p.z + 0.024], scale: [1, 1, 0.7] }, 10, 8);
  };
}
// 견갑: 단계마다 다른 덮개
function pauldron(B, ctx, Ln, sx, t, T, k) {
  const bone = 'arm' + Ln, r = 0.079 * k, o = { bone, pos: [sx * 0.014, 0.01, 0] }, tilt = [0, 0, sx * 0.22];
  if (t === 5) {
    // 범의 앞발을 얹은 털 견갑
    B.orb(r * 1.12, T.p, { ...o, scale: [1.02, 0.72, 1.08] }, 14, 9);
    for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; B.cone(0.019, 0.055, 5, i % 3 ? T.p : IVORY, { bone, rot: [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5 + PI], order: 'XYZ', pos: [sx * 0.014 + Math.cos(a) * r * 1.0, -0.03, Math.sin(a) * r * 1.06] }); }
    for (const [x, z] of [[0.02, 0.05], [0.045, 0.0], [0.02, -0.05]]) B.box(0.05, 0.012, 0.014, INK, { bone, rot: [0, 0, -sx * 0.6], pos: [sx * (0.014 + x), 0.052 - x * 0.4, z] });
    for (const z of [-0.035, 0, 0.035]) B.cone(0.012, 0.05, 6, IVORY, { bone, rot: [0, 0, -sx * 2.2], pos: [sx * (0.028 + r), -0.004, z] });
    return;
  }
  if (t === 10) {
    // 별빛 견갑: 자개 세 겹이 날개처럼 들리고, 위에 별이 박혀 꼬리를 뒤로 흘린다
    B.orb(r * 1.04, '#c4d2fb', { ...o, scale: [1, 0.68, 1.1] }, 14, 9);
    for (let i = 2; i >= 0; i--) for (let j = -3; j <= 3; j++) {
      const a = (sx > 0 ? 0 : PI) + (j + (i % 2 ? 0.5 : 0)) * 0.4 * sx, dx = Math.cos(a), dz = Math.sin(a), q0 = r * (0.3 + i * 0.28), len = 0.068 * k, y = (0.05 - i * 0.026) * k;
      B.sweep([[0, 0.7], [0.45, 1], [0.8, 0.82], [1, 0.3]].map(([u, w]) => ({ p: [sx * 0.014 + dx * (q0 + u * len * 0.8), y + 0.006 * i - u * u * 0.036 * k + 0.008, dz * (q0 + u * len * 0.8) * 1.1], rx: 0.0075, rz: 0.03 * w * (0.72 + i * 0.16) * k, col: u > 0.9 ? '#ffe08c' : PEARL[(i * 2 + j + 5) % 5] })), { seg: 4, bone, ref: [-dz, 0, dx], capStart: 'flat', capEnd: 'round' });
    }
    B.lathe([[r * 1.17, -0.03], [r * 1.215, -0.024], [r * 1.18, -0.015]], 18, T.rim, { bone, rot: tilt, pos: [sx * 0.016, -0.03, 0], scale: [1, 1, 1.08] });
    star5(B, [sx * 0.028 * k, 0.078 * k, 0.004], 0.042 * k, T.rim, 'y', 0, { bone });
    comet(B, [sx * 0.03 * k, 0.078 * k, -0.02], [sx * 0.35, 0.08, -1], [sx, 0.1, 0], 0.13 * k, 0.0085 * k, { bone });
    return;
  }
  if (t === 9) {
    // 쇠동이의 등을 본뜬 견갑: 둥근 쇠 등에 가시 갈기가 줄지어 섰다
    B.orb(r * 1.1, T.p, { ...o, scale: [1.02, 0.74, 1.1] }, 14, 9);
    for (let i = 0; i < 2; i++) B.lathe([[r * (1.12 + i * 0.07), -0.026], [r * (1.15 + i * 0.07), -0.019], [r * (1.06 + i * 0.05), 0.004], [r * 0.96, 0.018]], 16, i ? '#474f8a' : '#5a63a0', { bone, rot: tilt, pos: [sx * 0.016, -0.012 - i * 0.026, 0], scale: [1, 1, 1.08] });
    B.lathe([[r * 1.2, -0.03], [r * 1.245, -0.024], [r * 1.215, -0.015]], 16, T.rim, { bone, rot: tilt, pos: [sx * 0.016, -0.036, 0], scale: [1, 1, 1.08] });
    for (const [a, l] of [[-1.0, 0.6], [-0.5, 0.85], [0, 1], [0.5, 0.85], [1.0, 0.6]]) B.cone(0.0135 * k, 0.062 * k * l, 6, '#c8bcf4', { bone, rot: [a * 0.85, 0, -sx * 0.62], pos: [sx * (0.03 + Math.cos(a) * 0.012) * k, (0.058 + Math.cos(a) * 0.012) * k, Math.sin(a) * 0.072 * k] });
    PATCH.slice(0, 5).forEach((c, i) => { const a = (sx > 0 ? 0 : PI) + (i - 2) * 0.42 * sx; B.box(0.004, 0.046, 0.03, c, { bone, rot: [0, -a, 0], pos: [sx * 0.016 + Math.cos(a) * r * 1.16, -0.078, Math.sin(a) * r * 1.24] }); });
    return;
  }
  if (t === 7) {
    // 흰 털 위로 얼음 결정이 솟은 견갑
    B.orb(r * 1.06, '#a9cbee', { ...o, scale: [1.02, 0.72, 1.1] }, 9, 6);
    for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; B.cone(0.021, 0.07, 5, i % 3 ? SNOW : SNOW2, { bone, rot: [Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55 + PI], order: 'XYZ', pos: [sx * 0.014 + Math.cos(a) * r * 0.98, -0.034, Math.sin(a) * r * 1.04] }); }
    for (const [x, z, dx, dz, l, w] of [[0.014, 0, 0.75, 0, 0.17, 0.021], [0.0, 0.05, 0.55, 0.5, 0.12, 0.017], [0.0, -0.05, 0.55, -0.5, 0.13, 0.017], [0.046, 0.026, 1.3, 0.35, 0.09, 0.014], [0.046, -0.03, 1.3, -0.35, 0.09, 0.014]]) shard(B, [sx * (0.012 + x * k), 0.026 * k, z * k], [sx * dx, 1, dz], l * k, w * k, ICE, ICE2, { bone });
    return;
  }
  if (t === 8) {
    // 커다란 꽃잎 두 겹과 새잎을 얹은 견갑
    B.orb(r * 0.96, '#6fae48', { ...o, scale: [1, 0.66, 1.08] }, 14, 9);
    for (const [n, y, q, len, c0, c1] of [[7, -0.022, 0.98, 0.085, '#6fae48', '#b4e07a'], [6, 0.008, 0.72, 0.08, '#ff7aa4', '#ffe2ea'], [5, 0.034, 0.4, 0.06, '#ff9abb', '#fff4f7']]) for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + n, dx = Math.cos(a), dz = Math.sin(a), P = (t) => [sx * 0.014 + dx * (r * q * 0.55 + t * len) * 1.0, y + 0.026 * k - t * t * 0.05 + t * 0.012, dz * (r * q * 0.55 + t * len) * 1.06];
      B.sweep([[0, 0.45], [0.4, 1], [0.78, 0.85], [1, 0.1]].map(([t, w]) => ({ p: P(t), rx: 0.0055, rz: 0.034 * w * (n === 7 ? 0.85 : 1) * k, col: mix(c0, c1, t) })), { seg: 6, bone, ref: [-dz, 0, dx], capStart: 'round', capEnd: 'round' });
    }
    B.orb(0.018 * k, '#ffd25e', { bone, pos: [sx * 0.014, 0.07 * k, 0] }, 8, 6);
    return;
  }
  const n = t === 2 ? 2 : 3;
  B.orb(r, T.p, { ...o, scale: [1, 0.68, 1.1] }, 14, 9);
  for (let i = 0; i < n; i++) {
    const y = -0.004 - i * 0.026, q = r * (1.0 + i * 0.05);
    B.lathe([[q * 1.02, -0.024], [q * 1.05, -0.017], [q * 0.98, 0.006], [q * 0.9, 0.02]], 16, i % 2 ? T.p : T.p2, { bone, rot: tilt, pos: [sx * 0.016, y, 0], scale: [1, 1, 1.08] });
    B.lathe([[q * 1.03, -0.027], [q * 1.075, -0.022], [q * 1.05, -0.015]], 16, T.rim, { bone, rot: tilt, pos: [sx * 0.016, y, 0], scale: [1, 1, 1.08] });
  }
  if (t === 2) for (const a of [0, 0.9, -0.9]) B.orb(0.012, T.rim, { bone, pos: [sx * (0.014 + Math.cos(a) * r * 0.84), 0.036, Math.sin(a) * r * 0.9] }, 8, 6);
  if (t === 3) B.lathe([[0, 0.012], [0.02, 0.006], [0.022, -0.004]], 10, '#d8402f', { bone, rot: [0, 0, -sx * 0.5], pos: [sx * 0.036, 0.062 * k, 0] });
  if (t === 4) {
    // 어깨 위의 금빛 용머리 장식
    B.sweep([[0, 0.05, 0.02], [0.03, 0.088, 0.018], [0.075, 0.1, 0.013], [0.11, 0.128, 0.003]].map(([x, y, q]) => ({ p: [sx * (0.004 + x) * k, y * k, 0], rx: q * 0.8, rz: q, col: T.rim })), { seg: 7, bone, ref: [0, 0, 1], capStart: 'round', capEnd: 'round' });
    for (const z of [0.045, -0.045]) B.orb(0.013, T.rim, { bone, pos: [sx * 0.05 * k, 0.046 * k, z * k] }, 8, 6);
  }
  if (t === 6) for (const [z, l] of [[0.045, 0.8], [0, 1.1], [-0.045, 0.8]]) {
    // 뒤로 젖힌 용의 뿔
    B.sweep([[0.01, 0.045, 0, 0.016], [0.05, 0.085, -0.01, 0.013], [0.085, 0.13, -0.035, 0.008], [0.095, 0.17, -0.07, 0.002]].map(([x, y, dz, q]) => ({ p: [sx * x * k * l, y * k * (0.4 + l * 0.6), z * k + dz], r: q * k, col: GOLD })), { seg: 7, bone, ref: [0, 0, 1], capStart: 'round', capEnd: 'round' });
  }
}
// 운견: 도포 어깨를 두른 구름 모양 깃
function cloudCollar(B, ctx, T, t) {
  const S = ctx.torso, L = ctx.L;
  if (t === 5) { B.band(S, ringPath(S, L.ySh + 0.034), 0.02, INK, { lift: 0.022 }); return; }
  if (t === 7) {
    // 흰 털 어깨두르개와 고드름 드림
    fur(B, S, [L.ySh - 0.05, L.ySh - 0.018, L.ySh + 0.014, L.yN - 0.014], SNOW, SNOW2, { h: 0.07 });
    for (const [Ln, sx] of SIDES) { B.orb(0.088, SNOW2, { bone: 'arm' + Ln, pos: [sx * 0.006, 0.0, 0], scale: [1, 0.62, 1.1] }, 10, 7); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; B.cone(0.022, 0.066, 5, i % 3 ? SNOW : SNOW2, { bone: 'arm' + Ln, rot: [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5 + PI], order: 'XYZ', pos: [sx * 0.006 + Math.cos(a) * 0.078, -0.032, Math.sin(a) * 0.088] }); } }
    for (const [a, l] of [[-36, 0.08], [-18, 0.1], [18, 0.1], [36, 0.08]]) { const p = S.point((90 + a) * D2R, S.atY(L.ySh - 0.07)); shard(B, [p.x, p.y - L.yC, p.z + 0.012], [0, -1, 0.08], l, 0.0105, ICE, ICE2, { bone: 'chest' }); }
    return;
  }
  if (t === 10) {
    // 자개 어깨두르개: 물방울 자개를 두 겹 두르고 어깨 끝마다 별을 달았다
    tile(B, S, [L.ySh - 0.056, L.ySh - 0.016, L.ySh + 0.02], { w: 0.052, h: 0.07, wk: 1.1, shape: 'round', brick: true, col: pearlCol, edge: '#6f82d6', tilt: 0.013, lift: 0.008, bulge: 0.01, inset: 0.8 });
    B.band(S, ringPath(S, L.yN - 0.012), 0.022, T.rim, { lift: 0.018 });
    for (const [Ln, sx] of SIDES) {
      const bone = 'arm' + Ln;
      B.orb(0.088, '#c4d2fb', { bone, pos: [sx * 0.006, 0.0, 0], scale: [1, 0.6, 1.1] }, 14, 8);
      for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU, dx = Math.cos(a), dz = Math.sin(a); B.sweep([[0, 0.5], [0.45, 1], [0.85, 0.75], [1, 0.12]].map(([u, w]) => ({ p: [sx * 0.006 + dx * (0.03 + u * 0.074), 0.05 - u * u * 0.078, dz * (0.03 + u * 0.074) * 1.08], rx: 0.0055, rz: 0.029 * w, col: PEARL[(i * 2) % 5] })), { seg: 6, bone, ref: [-dz, 0, dx], capStart: 'round', capEnd: 'round' }); }
      star5(B, [sx * 0.008, 0.064, 0], 0.036, T.rim, 'y', 0, { bone }); comet(B, [sx * 0.012, 0.062, -0.02], [sx * 0.25, 0.1, -1], [sx, 0, 0], 0.11, 0.0075, { bone });
    }
    return;
  }
  if (t === 9) {
    // 조각보 어깨두르개: 천 조각을 이어 어깨를 덮고 금실로 마무리했다
    tile(B, S, [L.ySh - 0.052, L.ySh - 0.012, L.ySh + 0.022], { w: 0.062, h: 0.052, wk: 1.0, shape: 'rect', brick: true, col: (i, j) => ((i * 5 + j * 2) % 3 === 0 ? PATCH[(i * 2 + j) % PATCH.length] : ironCol(i, j)), edge: '#c8bcf4', tilt: 0.008, lift: 0.008, bulge: 0.008, inset: 0.86 });
    B.band(S, ringPath(S, L.yN - 0.012), 0.022, T.rim, { lift: 0.018 });
    for (const [Ln, sx] of SIDES) { B.orb(0.09, '#4b5390', { bone: 'arm' + Ln, pos: [sx * 0.006, 0.0, 0], scale: [1, 0.6, 1.1] }, 14, 8); B.lathe([[0.083, -0.036], [0.092, -0.031], [0.089, -0.019]], 18, T.rim, { bone: 'arm' + Ln, rot: [0, 0, sx * 0.18], pos: [sx * 0.006, 0, 0], scale: [1, 1, 1.08] }); for (let i = 0; i < 5; i++) { const a = (sx > 0 ? 0 : PI) + (i - 2) * 0.46 * sx; B.box(0.004, 0.05, 0.034, PATCH[i], { bone: 'arm' + Ln, rot: [0, -a, 0], pos: [sx * 0.006 + Math.cos(a) * 0.088, -0.058, Math.sin(a) * 0.095] }); } }
    return;
  }
  if (t === 8) {
    // 새잎 위에 꽃잎을 두른 어깨두르개
    tile(B, S, [L.ySh - 0.06], { w: 0.05, h: 0.11, wk: 1.2, shape: 'leaf', rot: PI, col: leafCol, edge: '#3f7a34', tilt: 0.02, lift: 0.004, bulge: 0.008, inset: 0.74 });
    tile(B, S, [L.ySh - 0.022, L.ySh + 0.016], { w: 0.062, h: 0.078, wk: 1.1, shape: 'round', brick: true, col: (i, j) => (i ? PINK2 : (j % 2 ? '#ff9abb' : PINK)), edge: (i) => (i ? '#ffffff' : '#ffd9e4'), tilt: 0.016, lift: 0.01, bulge: 0.008, inset: 0.8 });
    B.band(S, ringPath(S, L.yN - 0.012), 0.022, '#ffd25e', { lift: 0.018 });
    for (const [Ln, sx] of SIDES) for (const [n, y, len, c0, c1] of [[8, -0.02, 0.085, '#6fae48', '#b4e07a'], [7, 0.01, 0.07, '#ff7aa4', '#ffe2ea']]) for (let i = 0; i < n; i++) { const a = (i / n) * TAU + n, dx = Math.cos(a), dz = Math.sin(a), P = (q) => [sx * 0.006 + dx * (0.028 + q * len), y + 0.024 - q * q * 0.055, dz * (0.028 + q * len) * 1.08]; B.sweep([[0, 0.5], [0.4, 1], [0.78, 0.85], [1, 0.1]].map(([q, w]) => ({ p: P(q), rx: 0.0055, rz: 0.032 * w, col: mix(c0, c1, q) })), { seg: 6, bone: 'arm' + Ln, ref: [-dz, 0, dx], capStart: 'round', capEnd: 'round' }); }
    return;
  }
  const c0 = t === 2 ? '#5f6b84' : t === 3 ? '#3f74c8' : T.p, c1 = t === 3 ? '#e8f0fa' : T.rim;
  tile(B, S, [L.ySh - 0.045, L.ySh - 0.004, L.ySh + 0.024], { w: 0.075, h: 0.085, wk: 1.12, shape: t === 6 ? 'scale' : t === 3 ? 'rect' : 'round', brick: true, col: (i) => (i % 2 ? c0 : mix(c0, c1, t === 4 ? 0.0 : 0.25)), edge: c1, tilt: 0.014, lift: 0.006, bulge: 0.004, inset: 0.8 });
  B.band(S, ringPath(S, L.yN - 0.012), 0.022, c1, { lift: 0.014 });
  for (const [Ln, sx] of SIDES) for (const [q, c] of [[1, c0], [1.04, c1]]) B.lathe((q === 1 ? [[0.083, -0.052], [0.079, -0.03], [0.064, 0.012], [0.036, 0.038], [0, 0.046]] : [[0.079, -0.06], [0.0855, -0.057], [0.0845, -0.046]]).map(([r, y]) => [r * 0.92, y]), 18, c, { bone: 'arm' + Ln, rot: [0, 0, sx * 0.18], pos: [sx * 0.006, 0.006, 0], scale: [1, 1, 1.08] });
  if (t >= 4) for (const sx of [1, -1]) { const p = S.point((90 - sx * 32) * D2R, S.atY(L.ySh - 0.06)); B.tube([p.x, p.y - L.yC, p.z + 0.012], [p.x, p.y - L.yC - 0.09, p.z + 0.022], 0.004, 0.009, 6, t === 6 ? '#e8483a' : '#2b2430', { bone: 'chest' }); B.orb(0.012, GOLD, { bone: 'chest', pos: [p.x, p.y - L.yC, p.z + 0.012] }, 8, 6); }
}

function bodyLook(s, code, cid, base) {
  if (!code || code === '1') { s.extras.push(base.body); return; }
  const wt = WEIGHT[cid], robe = wt === 'robe'; s.lam = s.vamb = s.pattern = s.trim2 = s.sashEnd = null;
  if (RG.body[code]) { RG.body[code](s, wt); return; }
  if (/^\d+$/.test(code)) {
    const T = PLATE_T[code], [c, c2, p] = CLOTH[cid][code];
    Object.assign(s, { coat: c, coat2: c2, pants: p, trim: T.trim, hem: T.trim, sash: T.sash, bracer: T.br, bracerTrim: T.rim, cuff: robe ? (code === '2' ? '#7a869c' : code === '3' ? '#3f74c8' : T.p) : null, collar: robe ? true : 'short' });
    if (wt === 'heavy') s.coatLen = 0.34;
    s.plate = robe ? 0.045 : wt === 'light' ? 0.075 : 0.1;       // 갑옷 윗단의 높이(가슴 본 기준). 그 아래의 깃은 짓지 않는다
    s.extras.push(armour(+code, wt));
    s.glow.push(armourGlow(+code, wt));
    return;
  }
  s.belt = s.brass = null; COSTUME.body[code]?.(s, cid);
}

// ------------------------------------------------------------------ 머리: 투구
const HELM = [[1.13, -0.02], [1.15, 0.2], [1.06, 0.56], [0.8, 0.88], [0.42, 1.06], [0, 1.12]];
const hy = (R) => R * 0.08;
function dome(B, ctx, prof, col, seg = 24, o = {}) {
  const R = ctx.d.headR, hc = ctx.hc;
  B.lathe(prof.map(([r, y]) => [r * R, y * R]), seg, col, { bone: 'head', pos: [hc[0], hc[1] + (o.y ?? hy(R)), hc[2] - 0.01], ...o.opt });
  return latheSurf(ctx, prof.map(([r, y]) => [r * R, y * R]), o.y ?? hy(R));
}
const rim = (B, ctx, col, k = 1.17, y = -0.03, w = 0.09) => { const R = ctx.d.headR, hc = ctx.hc; B.lathe([[R * (k - 0.05), R * (y + w)], [R * k, R * (y + w * 0.7)], [R * (k + 0.015), R * y], [R * (k - 0.06), R * (y - 0.03)]].reverse(), 24, col, { bone: 'head', pos: [hc[0], hc[1] + hy(R), hc[2] - 0.01] }); };
// 목가리개: 귀 뒤에서 뒷목을 두르는 드림
function neckGuard(B, ctx, o) {
  const R = ctx.d.headR, n = o.rows || 3, len = o.len ?? 0.72, prof = [[1.42, -len], [1.27, -len * 0.5], [1.15, 0.02]].map(([r, y]) => [r * R, y * R]);
  const S = latheSurf(ctx, prof, hy(R)), a0 = 62 * D2R, a1 = 298 * D2R;
  patch(B, S, (u, v) => [lerp(a0, a1, u), v * 2], 20, 3, o.back || shade(o.col, -0.14, 0.5), { th: 0.006 });
  if (o.shape !== 'none') tile(B, S, steps(0.02, 1.98, n), { f: true, ref: [a0, a1], w: o.w || 0.045, h: ((len * R) / n) * (o.shape === 'scale' ? 1.7 : 1.25), shape: o.shape || 'rect', brick: o.shape === 'scale', col: o.colFn || ((i, j) => (j % 2 ? o.col : shade(o.col, -0.05))), edge: o.edge, tilt: 0.007 });
  if (o.rim) B.band(S, Array.from({ length: 13 }, (_, i) => [lerp(a0, a1, i / 12), 0.04]), 0.014, o.rim, { lift: 0.012 });
}
const headAt = (ctx, x, y, z) => { const R = ctx.d.headR, hc = ctx.hc; return [hc[0] + x * R, hc[1] + y * R, hc[2] + z * R]; };
const plumeRig = (y, z, len = 0.34) => (d, L) => ({ bones: [['plume', 'head', 0, L.hc[1] + d.headR * y, L.hc[2] + d.headR * z]], dangles: [{ name: 'plume', rest: [0, 0.5, -0.86], grav: 0.3, hold: 1.1, drag: 0.08, k: 80, damp: 6, max: 1.1, sway: 0.06 }] });
const plume = (B, c0, c1, k = 1) => B.sweep([[0, 0, 0.012], [0.06, -0.05, 0.034], [0.07, -0.15, 0.036], [0.02, -0.26, 0.026], [-0.06, -0.34, 0.006]].map(([y, z, r], i) => ({ p: [0, y * k, z * k], rx: r * k * 0.8, rz: r * k, col: mix(c0, c1, i / 4) })), { seg: 9, bone: 'plume', ref: [1, 0, 0], capStart: 'round', capEnd: 'round', shape: (a, i) => 1 + 0.12 * Math.sin(a * 5 + i) });
const horn = (B, ctx, pts, c0, c1, bone = 'head', seg = 8) => B.sweep(pts.map(([x, y, z, r], i) => ({ p: headAt(ctx, x, y, z), r: r * ctx.d.headR, col: mix(c0, c1, i / (pts.length - 1)) })), { seg, bone, ref: [0, 0, 1], capStart: 'round', capEnd: 'round' });
const HEAD = {
  // 낡은 투구: 가죽 네 폭을 이어 붙인 모자. 솔기마다 굵은 실로 꿰맸다
  1(B, ctx) {
    const c = '#7a5434', S = dome(B, ctx, [[1.115, 0.02], [1.12, 0.2], [1.075, 0.46], [0.95, 0.72], [0.72, 0.93], [0.4, 1.06], [0.16, 1.1], [0, 1.105]], c, 28), n = 4;
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU; B.band(S, [[a, 0.3], [a, 1.5], [a, 2.6], [a, 3.8], [a, 5.2]], 0.016, '#5a3b24', { lift: 0.003 }); for (let j = 0; j < 5; j++) for (const s of [1, -1]) decal(B, S, a + s * 0.075 / Math.max(0.5, 1.12 - j * 0.16), 0.7 + j * 0.85, [{ w: 0.004, h: 0.012, col: '#c9ab7c', lift: 0.004 }], { bulge: 0 }); }
    rim(B, ctx, '#5a3b24', 1.135, -0.01, 0.13);
    decal(B, S, 0.8, 2.2, [{ w: 0.062, h: 0.052, col: '#94683f', edge: '#4e331c', rot: 0.22, lift: 0.005 }], { inset: 0.86 });
    B.orb(0.014, '#5a3b24', { bone: 'head', pos: headAt(ctx, 0, 1.2, -0.07) }, 10, 7);
  },
  // 무쇠 투구: 넓은 챙이 달린 첨주
  2(B, ctx) {
    const T = PLATE_T[2], S = dome(B, ctx, [[1.12, -0.02], [1.13, 0.16], [1.0, 0.6], [0.66, 1.0], [0.24, 1.3], [0.1, 1.42], [0, 1.44]], T.p);
    const R = ctx.d.headR;
    B.lathe([[1.08, 0.12], [1.36, 0.02], [1.55, -0.1], [1.56, -0.14], [1.36, -0.05], [1.08, 0.04]].map(([r, y]) => [r * R, y * R]).reverse(), 28, T.p2, { bone: 'head', pos: [ctx.hc[0], ctx.hc[1] + R * 0.24, ctx.hc[2] - 0.01] });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; B.band(S, [[a, 0.6], [a, 2], [a, 3], [a, 4]], 0.014, T.e, { lift: 0.004 }); }
    tile(B, S, [1.02], { f: true, w: 0.05, h: 0.02, fix: true, shape: 'round', tilt: 0, bulge: 0.008, col: T.rim, edge: T.e });
    neckGuard(B, ctx, { col: '#5a4030', shape: 'none', len: 0.6, back: '#5a4030' });
    B.orb(0.017, T.rim, { bone: 'head', pos: headAt(ctx, 0, 1.55, -0.07) }, 8, 6);
  },
  // 강철 투구: 골을 세운 투구에 붉은 상모
  3(B, ctx) {
    const T = PLATE_T[3], S = dome(B, ctx, [[1.13, -0.02], [1.16, 0.22], [1.08, 0.6], [0.82, 0.94], [0.4, 1.14], [0.12, 1.22], [0, 1.23]], T.p);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; B.band(S, [[a, 0.3, 0.016], [a, 2, 0.013], [a, 3, 0.01], [a, 4.4, 0.005]], 0.014, T.e, { lift: 0.003 }); }
    rim(B, ctx, '#d9a83e', 1.18, -0.05, 0.17);
    neckGuard(B, ctx, { col: T.p, edge: T.e, rows: 3, len: 0.74, rim: '#d8402f', back: '#8a2a24' });
    // 이마받이
    decal(B, S, 0, 0.9, [{ w: 0.1, h: 0.07, shape: 'scale', rot: PI, col: '#e8c35a', edge: '#9a6a1e', lift: 0.012 }, { y: 0.004, w: 0.032, h: 0.032, shape: 'round', col: '#58b8f0', edge: '#1f5fa8', lift: 0.02 }], { bulge: 0.008 });
    B.cyl(0.012, 0.018, 0.03, 8, '#e8c35a', { bone: 'head', pos: headAt(ctx, 0, 1.36, -0.07) });
    plume(B, '#e2402f', '#a82420');
  },
  // 명장의 투구: 붉은 옻칠, 금빛 세 갈래 창과 봉황 깃
  4(B, ctx) {
    const T = PLATE_T[4], S = dome(B, ctx, [[1.13, -0.02], [1.16, 0.22], [1.09, 0.6], [0.84, 0.96], [0.42, 1.18], [0.12, 1.28], [0, 1.29]], T.p);
    for (const a of [0, PI / 2, PI, -PI / 2]) B.band(S, [[a, 0.4, 0.03], [a, 2, 0.024], [a, 3, 0.018], [a, 4.4, 0.01]], 0.02, GOLD, { lift: 0.004 });
    rim(B, ctx, GOLD, 1.19, -0.06, 0.2);
    neckGuard(B, ctx, { col: T.p, edge: GOLD, rows: 4, len: 0.8, shape: 'scale', rim: GOLD, back: '#6e1a20' });
    // 이마의 세 갈래 창
    for (const [dx, h, lean] of [[0, 0.95, 0], [0.24, 0.66, 0.34], [-0.24, 0.66, -0.34]]) horn(B, ctx, [[dx * 0.5, 0.42, 1.2, 0.05], [dx * 1.1 + lean * 0.2, 0.42 + h * 0.4, 1.3, 0.075], [dx * 1.4 + lean * 0.5, 0.42 + h * 0.8, 1.24, 0.055], [dx * 1.5 + lean * 0.7, 0.42 + h * 1.1, 1.16, 0.008]], GOLD, '#fff0b8');
    B.orb(0.022, '#58d0c0', { bone: 'head', pos: headAt(ctx, 0, 0.44, 1.24), scale: [1, 1, 0.7] }, 10, 8);
    // 귀 옆의 봉황 날개
    for (const sx of [1, -1]) for (let i = 0; i < 4; i++) horn(B, ctx, [[sx * 1.14, 0.2, 0.2 - i * 0.12, 0.05], [sx * (1.32 + i * 0.03), 0.42 + i * 0.05, 0.02 - i * 0.2, 0.075], [sx * (1.4 + i * 0.05), 0.72 + i * 0.1, -0.24 - i * 0.24, 0.01]], GOLD, i % 2 ? '#ff9a3a' : '#fff0b8', 'head', 6);
    plume(B, '#fff6ea', '#e84a3a', 1.12);
  },
  // 산군의 투구: 범 머리 가죽을 뒤집어쓴 모양
  5(B, ctx) {
    const cut = (az) => { const a = Math.abs(az); return a < 1.1 ? 0.42 : a < 1.7 ? lerp(0.42, -0.62, (a - 1.1) / 0.6) : -0.7; };
    headCap(B, ctx, TIGER, shade(TIGER, -0.05), cut, 1.27, [0, 0.012, -0.012]);
    const S = headSurf(ctx, 1.275, [0, 0.012, -0.012]);
    for (const s of [1, -1]) stripes(B, S, [[s * 0.95, 128, s * 0.28, 138, 0.03], [s * 1.25, 108, s * 0.62, 118, 0.03], [s * 1.75, 122, s * 1.15, 146, 0.03], [s * 2.2, 98, s * 1.7, 112, 0.028], [s * 2.6, 118, s * 2.15, 140, 0.03], [s * 3.0, 90, s * 2.5, 104, 0.028], [s * 2.0, 70, s * 1.72, 90, 0.022]]);
    B.band(S, [[0, 136, 0.004], [0, 146, 0.02], [0, 156, 0.004]], 0.02, INK, { lift: 0.004 });
    // 이마의 범 줄무늬: 가운데가 처진 세 줄
    for (const [y, w] of [[127, 0.16], [121.5, 0.22], [116, 0.15]]) B.band(S, [[-w, y + 3, 0.002], [-w * 0.4, y, 0.011], [0, y - 1.2, 0.013], [w * 0.4, y, 0.011], [w, y + 3, 0.002]], 0.02, INK, { lift: 0.004 });
    // 귀
    for (const sx of [1, -1]) { B.orb(0.05, TIGER, { bone: 'head', pos: headAt(ctx, sx * 0.86, 1.0, -0.1), scale: [1, 1.1, 0.55], rot: [0, sx * 0.3, -sx * 0.4] }, 12, 8); B.orb(0.03, IVORY, { bone: 'head', pos: headAt(ctx, sx * 0.88, 1.0, 0.08), scale: [1, 1.1, 0.5], rot: [0, sx * 0.3, -sx * 0.4] }, 10, 7); }
    // 눈과 송곳니
    for (const sx of [1, -1]) { decal(B, S, sx * 0.5, 119, [{ w: 0.036, h: 0.022, shape: 'disc', col: '#ffe26a', edge: INK, rot: sx * 0.35, lift: 0.006 }, { w: 0.01, h: 0.018, shape: 'round', col: INK, edge: INK, lift: 0.011 }]); B.cone(0.014, 0.05, 7, '#fffaf0', { bone: 'head', rot: [PI, 0, 0], pos: headAt(ctx, sx * 0.36, 0.34, 1.13) }); }
    for (const x of [-0.18, 0, 0.18]) B.cone(0.009, 0.024, 6, '#fffaf0', { bone: 'head', rot: [PI, 0, 0], pos: headAt(ctx, x, 0.42, 1.2) });
    fur(B, headSurf(ctx, 1.24, [0, 0, -0.012]), [47, 60], IVORY, TIGER, { f: true, ref: [100 * D2R, 260 * D2R], w: 0.034, h: 0.066 });
  },
  // 천룡의 투구: 비늘 투구에 금빛 용 뿔
  6(B, ctx) {
    const T = PLATE_T[6], S = dome(B, ctx, [[1.13, -0.02], [1.16, 0.22], [1.09, 0.6], [0.84, 0.94], [0.42, 1.14], [0.12, 1.2], [0, 1.21]], T.p2);
    tile(B, S, [0.9, 1.5, 2.1, 2.7, 3.3, 3.9], { f: true, w: 0.05, h: 0.056, shape: 'scale', brick: true, col: (i, j) => mix(T.p2, '#7ff0dc', ((i * 5 + j * 3) % 5) * 0.12), edge: T.e, tilt: 0.006, inset: 0.78 });
    rim(B, ctx, T.rim, 1.19, -0.06, 0.2);
    neckGuard(B, ctx, { col: T.p, edge: T.e, rows: 4, len: 0.8, shape: 'scale', rim: T.rim, back: '#163a6c', colFn: (i, j) => mix(T.p2, '#7ff0dc', ((i * 5 + j * 3) % 5) * 0.12) });
    for (const sx of [1, -1]) {
      horn(B, ctx, [[sx * 0.55, 0.75, 0.55, 0.11], [sx * 0.85, 1.2, 0.35, 0.1], [sx * 0.98, 1.6, -0.1, 0.08], [sx * 0.9, 1.85, -0.65, 0.05], [sx * 1.0, 2.15, -1.05, 0.008]], GOLD, IVORY);
      horn(B, ctx, [[sx * 0.95, 1.5, 0.0, 0.06], [sx * 1.25, 1.72, 0.05, 0.05], [sx * 1.4, 2.0, -0.05, 0.006]], GOLD, IVORY);
      for (let i = 0; i < 3; i++) horn(B, ctx, [[sx * 1.14, 0.12 + i * 0.05, 0.1 - i * 0.14, 0.05], [sx * 1.42, 0.26 + i * 0.14, -0.14 - i * 0.18, 0.085], [sx * 1.62, 0.4 + i * 0.26, -0.5 - i * 0.2, 0.008]], T.p, '#bff8ec', 'head', 6);
    }
    horn(B, ctx, [[0, 0.32, 1.22, 0.07], [0, 0.6, 1.3, 0.12], [0, 0.95, 1.16, 0.08], [0, 1.3, 0.95, 0.008]], GOLD, '#fff0b8');
  },
  // 흰뫼의 투구: 은빛 투구에 흰 털을 두르고, 사슴뿔 같은 얼음 가지가 솟았다
  7(B, ctx) {
    const T = PLATE_T[7], S = dome(B, ctx, [[1.13, -0.02], [1.16, 0.22], [1.09, 0.6], [0.84, 0.94], [0.42, 1.14], [0.12, 1.2], [0, 1.21]], '#8fb4e0', 12), hs = ICE;
    tile(B, S, [1.2, 2.0, 2.8, 3.6], { f: true, w: 0.075, h: 0.07, wk: 0.9, shape: 'rect', rot: PI / 4, brick: true, col: iceCol, edge: T.e, tilt: 0.006, bulge: 0.01, inset: 0.84 });
    neckGuard(B, ctx, { col: T.p, edge: T.e, rows: 3, len: 0.8, shape: 'rect', back: '#2f5488', colFn: iceCol });
    fur(B, latheSurf(ctx, [[1.17, -0.02], [1.22, 0.16], [1.19, 0.4]].map(([r, y]) => [r * ctx.d.headR, y * ctx.d.headR]), hy(ctx.d.headR)), [0.35, 1.0], SNOW, SNOW2, { f: true, w: 0.034, h: 0.058, tilt: 0.016 });
    const sh = (p, d, l, r) => shard(B, headAt(ctx, ...p), d, l * ctx.d.headR, r * ctx.d.headR, hs, ICE2, { bone: 'head' });
    for (const sx of [1, -1]) {
      sh([sx * 0.72, 0.82, 0.3], [sx * 0.62, 1, -0.1], 1.25, 0.12);
      sh([sx * 0.98, 1.22, 0.24], [sx * 1.3, 0.75, 0.25], 0.62, 0.082);
      sh([sx * 1.12, 1.44, 0.2], [sx * 0.1, 1, 0.45], 0.6, 0.074);
      sh([sx * 0.86, 0.72, -0.1], [sx * 1.1, 0.9, -0.5], 0.66, 0.08);
      sh([sx * 0.4, 0.98, 0.34], [sx * 0.25, 1, 0.1], 0.62, 0.075);
    }
    sh([0, 0.98, 0.46], [0, 1, 0.12], 0.86, 0.095);
    snowflake(B, S, 0, 1.55, 0.034);
  },
  // 봄맞이 투구: 새잎 투구에 제비 날개, 이마의 큰 꽃과 귀 옆의 꽃가지
  8(B, ctx) {
    const T = PLATE_T[8], S = dome(B, ctx, [[1.13, -0.02], [1.16, 0.22], [1.09, 0.6], [0.84, 0.95], [0.42, 1.16], [0.12, 1.24], [0, 1.25]], '#2f7a4c');
    for (let i = 0; i < 6; i++) { const a = ((i + 0.5) / 6) * TAU; B.band(S, [[a, 0.6, 0.016], [a, 2, 0.012], [a, 3, 0.009], [a, 4.6, 0.004]], 0.014, T.rim, { lift: 0.004 }); }
    tile(B, S, [1.15], { f: true, w: 0.05, h: 0.09, wk: 1.1, shape: 'leaf', rot: 0, col: leafCol, edge: T.e, tilt: 0.008, bulge: 0.007, inset: 0.74 });
    rim(B, ctx, T.rim, 1.19, -0.06, 0.2);
    neckGuard(B, ctx, { col: T.p, edge: T.e, rows: 4, len: 0.8, shape: 'scale', rim: T.rim, back: '#2f7446', colFn: leafCol });
    const R = ctx.d.headR;
    for (const sx of [1, -1]) {
      // 제비 날개: 남빛 깃 네 가닥이 뒤로 뻗는다
      for (let i = 0; i < 4; i++) horn(B, ctx, [[sx * 1.12, 0.22 + i * 0.07, 0.16 - i * 0.06, 0.07], [sx * (1.42 + i * 0.02), 0.42 + i * 0.2, -0.2 - i * 0.1, 0.105], [sx * (1.62 - i * 0.05), 0.52 + i * 0.36, -0.95 + i * 0.12, 0.01]], i ? '#2a3560' : '#ffffff', i ? '#4a68b0' : '#dfe9f6', 'head', 6);
      for (const [x, y, z, r, c] of [[1.16, 0.24, 0.42, 0.034, PINK], [1.2, 0.02, 0.26, 0.026, '#ffffff'], [1.12, 0.46, 0.2, 0.026, '#ffd84a']]) flowerAt(B, headAt(ctx, sx * x, y, z), r, c, 'head', [0, sx * 1.15, 0]);
      sprig(B, headAt(ctx, sx * 1.14, 0.2, 0.44), [sx * 0.4, -0.5, 1], 0.075, 0.017, '#a6e070', [sx, 0.2, 0], 'head'); sprig(B, headAt(ctx, sx * 1.14, 0.32, 0.3), [sx * 0.5, 1, 0.5], 0.085, 0.018, '#7cc850', [sx, 0, 0], 'head');
    }
    flowerAt(B, headAt(ctx, 0, 0.5, 1.24), 0.046, PINK, 'head', [-0.22, 0, 0]);
    for (const sx of [1, -1]) { sprig(B, headAt(ctx, sx * 0.24, 0.46, 1.2), [sx, 0.55, -0.2], 0.09, 0.02, '#a6e070', [0, 0.2, 1], 'head'); sprig(B, headAt(ctx, sx * 0.12, 0.66, 1.18), [sx * 0.5, 1, -0.15], 0.1, 0.02, '#7cc850', [0, 0.2, 1], 'head'); }
    B.orb(0.018, T.rim, { bone: 'head', pos: headAt(ctx, 0, 1.38, -0.07) }, 8, 6);
    plume(B, '#ffd0dd', '#ff7aa4', 1.18); void R;
  },
};
// 꿈쇠 투구: 쇠동이를 본뜬 둥근 투구. 정수리에 가시 갈기, 양옆에 둥근 귀, 이마에 별
HEAD[9] = (B, ctx) => {
  const T = PLATE_T[9], S = dome(B, ctx, [[1.13, -0.02], [1.16, 0.22], [1.09, 0.6], [0.84, 0.95], [0.42, 1.15], [0.12, 1.21], [0, 1.22]], '#474f8a');
  tile(B, S, [0.95, 1.7, 2.5, 3.3], { f: true, w: 0.062, h: 0.058, wk: 1.0, shape: 'rect', brick: true, col: ironCol, edge: T.e, tilt: 0.004, bulge: 0.01, inset: 0.84 });
  rim(B, ctx, T.rim, 1.19, -0.06, 0.2);
  neckGuard(B, ctx, { col: T.p, edge: T.e, rows: 3, len: 0.82, shape: 'rect', rim: T.rim, back: '#2b3066', colFn: (i, j) => ((i + j * 2) % 3 === 0 ? PATCH[(i * 2 + j) % PATCH.length] : ironCol(i, j)) });
  // 이마에서 뒤통수로 넘어가는 쇠 가시
  for (let i = 0; i < 7; i++) { const a = 0.5 + i * 0.36, l = [0.24, 0.32, 0.38, 0.4, 0.36, 0.3, 0.22][i], y = Math.sin(a), z = Math.cos(a), P = (q) => [0, 0.12 + y * q, z * q]; horn(B, ctx, [[...P(1.06), 0.085], [...P(1.06 + l * 0.6), 0.055], [0, 0.12 + y * (1.06 + l) + 0.02, z * (1.06 + l) - 0.12, 0.006]], '#5a63a0', '#efeaff', 'head', 6); }
  for (const sx of [1, -1]) {
    // 귀
    B.orb(0.044, '#5a63a0', { bone: 'head', pos: headAt(ctx, sx * 1.02, 0.84, 0.18), rot: [0, sx * 0.5, sx * -0.5], scale: [1, 1.05, 0.45] }, 12, 8);
    B.orb(0.029, '#ef7f9c', { bone: 'head', pos: headAt(ctx, sx * 1.03, 0.84, 0.32), rot: [0, sx * 0.5, sx * -0.5], scale: [1, 1.05, 0.4] }, 10, 7);
    for (let i = 0; i < 3; i++) horn(B, ctx, [[sx * (0.5 + i * 0.03), 1.02 - i * 0.05, 0.42 - i * 0.42, 0.06], [sx * (0.62 + i * 0.03), 1.24 - i * 0.05, 0.36 - i * 0.44, 0.04], [sx * (0.7 + i * 0.03), 1.38 - i * 0.05, 0.24 - i * 0.46, 0.005]], '#5a63a0', '#c8bcf4', 'head', 5);
  }
  // 이마의 달: 별을 안고 있다
  crescent(B, headAt(ctx, 0, 0.52, 1.24), 0.044, 0.02, PI / 2, T.rim, 'z', { bone: 'head' });
};
// 별빛 투구: 자개 투구 위로 별 빛살 다섯이 왕관처럼 서고, 뒤통수에 혼천의 고리가 떴다
HEAD[10] = (B, ctx) => {
  const T = PLATE_T[10], R = ctx.d.headR, S = dome(B, ctx, [[1.13, -0.02], [1.16, 0.22], [1.09, 0.6], [0.84, 0.95], [0.42, 1.15], [0.12, 1.22], [0, 1.23]], '#c4d2fb');
  tile(B, S, [0.95, 1.7, 2.5, 3.3], { f: true, w: 0.054, h: 0.07, wk: 1.1, shape: 'round', brick: true, col: pearlCol, edge: T.e, tilt: 0.007, bulge: 0.01, inset: 0.8 });
  rim(B, ctx, T.rim, 1.19, -0.06, 0.2);
  neckGuard(B, ctx, { col: T.p, edge: T.e, rows: 4, len: 0.82, shape: 'round', rim: T.rim, back: '#1b265c', colFn: pearlCol });
  // 이마 위로 부챗살처럼 선 빛살: 가운데가 가장 길다
  for (const [a, l] of [[0, 0.86], [0.42, 0.62], [-0.42, 0.62], [0.86, 0.44], [-0.86, 0.44]]) { const x = Math.sin(a), z = Math.cos(a); horn(B, ctx, [[x * 1.0, 0.56, z * 1.08, 0.085], [x * 1.12, 0.72 + l * 0.5, z * 1.13, 0.062], [x * 1.2, 0.72 + l, z * 1.06, 0.006]], T.rim, '#fffbe8', 'head', 5); }
  star5(B, headAt(ctx, 0, 0.56, 1.26), 0.05, T.rim, 'z', PI / 2, { bone: 'head' });
  // 귀 옆에서 뒤로 흐르는 별똥별 꼬리
  for (const sx of [1, -1]) { star5(B, headAt(ctx, sx * 1.17, 0.3, 0.2), 0.034, T.rim, 'x', 0, { bone: 'head' }); comet(B, headAt(ctx, sx * 1.17, 0.32, 0.06), [sx * 0.35, 0.42, -1], [0, 1, 0], 1.05 * R, 0.085 * R, { bone: 'head' }); }
  // 뒤에 뜬 고리
  B.add(new THREE.TorusGeometry(0.86 * R, 0.034 * R, 6, 40), T.rim, { bone: 'head', rot: [-0.24, 0, 0], pos: headAt(ctx, 0, 1.0, -1.02) }); B.add(new THREE.TorusGeometry(0.7 * R, 0.02 * R, 5, 36), '#a9ccff', { bone: 'head', rot: [-0.24, 0, 0], pos: headAt(ctx, 0, 1.0, -1.02) });
  B.tube(headAt(ctx, 0, 0.72, -0.86), headAt(ctx, 0, 0.32, -1.1), 0.03 * R, 0.05 * R, 6, T.rim, { bone: 'head' });
};
const HEAD_GLOW = { 10: (G, ctx) => { G.orb(0.014, '#f4fbff', { bone: 'head', pos: headAt(ctx, 0, 0.56, 1.37), scale: [1, 1, 0.7] }, 10, 8); const R = ctx.d.headR; for (let i = 0; i < 7; i++) { const a = -0.35 + (i / 6) * (PI + 0.7), u = Math.cos(a) * 0.86, v = Math.sin(a) * 0.86, c = Math.cos(-0.24), n = Math.sin(-0.24); star(G, headAt(ctx, u, 1.0 + v * c, -1.02 + v * n), (i % 2 ? 0.1 : 0.155) * R, '#dff3ff', 'z', { bone: 'head' }); } }, 9: (G, ctx) => star(G, headAt(ctx, 0, 0.56, 1.28), 0.036, '#fff0b0', 'z', { bone: 'head' }), 7: (G, ctx) => { for (const sx of [1, -1]) shard(G, headAt(ctx, sx * 0.76, 0.94, 0.34), [sx * 0.62, 1, -0.1], 0.72 * ctx.d.headR, 0.055 * ctx.d.headR, '#a8dcff', '#e4f5ff', { bone: 'head' }); }, 8: (G, ctx) => { G.orb(0.012, '#d8ff9a', { bone: 'head', pos: headAt(ctx, 0, 0.5, 1.4) }, 8, 6); }, 6: (G, ctx) => { G.orb(0.022, '#7affea', { bone: 'head', pos: headAt(ctx, 0, 0.5, 1.36), scale: [1, 1.2, 0.7] }, 10, 8); } };
const HEAD_RIG = { 3: plumeRig(1.44, -0.07), 4: plumeRig(1.36, -0.2), 8: plumeRig(1.4, -0.12) };

// 머리에 쓰는 것은 두상의 너비에 맞춰 좁힌다
const snug = (fn) => (B, ctx, s) => { const n = B.geos.length; fn(B, ctx, s); fitHat(B, n, ctx, s.cover ? 1 : 1.05); };
function headLook(s, code, cid) {
  if (!code) return;
  s.hat = null;
  if (code === 'x') return;
  if (RG.head[code]) { s.cover = 'helm'; s.brim = true; s.extras.push(RG.head[code].fn); s.glow.push(RG.head[code].glow); return; }
  if (HEAD[code]) {
    s.cover = 'helm'; s.brim = true;
    s.extras.push(code === '5' ? HEAD[code] : snug(HEAD[code]));
    if (HEAD_GLOW[code]) s.glow.push(snug(HEAD_GLOW[code]));
    if (HEAD_RIG[code]) s.rigs.push(HEAD_RIG[code]);
    return;
  }
  const n = s.extras.length, g = s.glow.length;
  COSTUME.head[code]?.(s, cid);
  for (let i = n; i < s.extras.length; i++) s.extras[i] = snug(s.extras[i]);
  for (let i = g; i < s.glow.length; i++) s.glow[i] = snug(s.glow[i]);
}

// ------------------------------------------------------------------ 발
const shin = (ctx) => ctx.L.yH - ctx.d.legDrop - ctx.d.thigh;       // 무릎 높이
const footOrb = (B, r, col, pos, scale, bone) => B.orb(r, col, { bone, pos, scale }, 10, 7);
const eachFoot = (fn) => (B, ctx) => { for (const [Ln, sx] of SIDES) fn(B, ctx, ctx.legs[Ln], 'foot' + Ln, sx, -ctx.d.ankle); };
const greave = (o) => (B, ctx, S, yk) => tile(B, S, steps(ctx.d.ankle + 0.07, yk - 0.06, o.rows || 4), { ref: [20 * D2R, 160 * D2R], w: o.w || 0.036, h: o.h || 0.075, rot: PI, shape: o.shape, brick: o.shape === 'scale', col: o.col, edge: o.edge, tilt: 0.005, lift: 0.004, inset: o.inset });
const FEET = {
  1: { set: { boots: '#a98a58', legWrap: '#cdbf9c', bootTop: 0 }, fn: eachFoot((B, ctx, S, ft, sx, a) => { for (let i = 0; i < 4; i++) B.box(0.08, 0.006, 0.012, '#7d6238', { bone: ft, pos: [0, a + 0.066 - i * 0.004, 0.02 + i * 0.03] }); const yk = shin(ctx); for (const y of [0.24, 0.18, 0.12]) B.band(S, ringPath(S, ctx.d.ankle + y * (yk / 0.5)), 0.007, '#8f7d55', { lift: 0.004 }); }) },
  2: { set: { boots: '#4b4038', bootTop: 0.27, sole: '#77829a' }, fn: eachFoot((B, ctx, S, ft, sx, a) => { const yk = shin(ctx); greave({ rows: 3, w: 0.052, h: 0.082, col: '#77829a', edge: '#343a48' })(B, ctx, S, yk); footOrb(B, 0.048, '#77829a', [0, a + 0.036, 0.1], [0.98, 0.72, 1.5], ft); }) },
  3: { set: { boots: '#33466e', bootTop: 0.3, sole: '#cbd7e5' }, fn: eachFoot((B, ctx, S, ft, sx, a) => { const yk = shin(ctx); greave({ rows: 6, w: 0.026, h: 0.052, col: (i, j) => (j % 2 ? '#cbd7e5' : '#b7c6d8'), edge: '#4f6480' })(B, ctx, S, yk); B.band(S, ringPath(S, yk - 0.045), 0.02, '#c8382e', { lift: 0.007 }); footOrb(B, 0.047, '#cbd7e5', [0, a + 0.037, 0.105], [0.98, 0.7, 1.5], ft); for (const z of [0.04, 0.075]) B.box(0.094, 0.05, 0.007, '#4f6480', { bone: ft, pos: [0, a + 0.05, z] }); }) },
  4: { set: { boots: '#a82a28', bootTop: 0.3, sole: GOLD }, fn: eachFoot((B, ctx, S, ft, sx, a) => { const yk = shin(ctx); greave({ rows: 4, w: 0.046, h: 0.088, shape: 'scale', col: '#d23a32', edge: GOLD, inset: 0.72 })(B, ctx, S, yk); B.band(S, ringPath(S, yk - 0.045), 0.024, GOLD, { lift: 0.008 }); B.sweep([[0.03, 0.1, 0.03], [0.034, 0.16, 0.026], [0.06, 0.205, 0.017], [0.098, 0.206, 0.01], [0.108, 0.185, 0.003]].map(([y, z, r]) => ({ p: [0, a + y, z], rx: r * 1.1, rz: r, col: GOLD })), { seg: 8, bone: ft, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' }); }) },
  5: { set: { boots: '#c87a28', bootTop: 0.28, sole: '#fff3d6' }, fn: eachFoot((B, ctx, S, ft, sx, a) => { const yk = shin(ctx); fur(B, S, [yk - 0.05, yk - 0.075], '#fff3d6', TIGER, { rot: PI, w: 0.028, h: 0.058 }); for (const s of [1, -1]) for (let i = 0; i < 3; i++) { const f = S.atY(ctx.d.ankle + 0.1 + i * 0.05); B.band(S, [[(90 + s * 95) * D2R, f - 0.12, 0.004], [(90 + s * 55) * D2R, f, 0.016], [(90 + s * 18) * D2R, f - 0.1, 0.002]], 0.01, INK, { lift: 0.005 }); } footOrb(B, 0.05, TIGER, [0, a + 0.04, 0.1], [1.05, 0.72, 1.3], ft); for (const x of [-0.03, 0, 0.03]) B.cone(0.009, 0.036, 6, '#fffaf0', { bone: ft, rot: [PI / 2 + 0.3, 0, 0], pos: [x, a + 0.028, 0.18 - Math.abs(x) * 0.4] }); }) },
  6: {
    set: { boots: '#1c6f8a', bootTop: 0.31, sole: '#ffd76a' },
    fn: eachFoot((B, ctx, S, ft, sx, a) => {
      const yk = shin(ctx);
      greave({ rows: 6, w: 0.034, h: 0.066, shape: 'scale', col: (i, j) => mix('#258f96', '#7ff0dc', ((i * 5 + j * 3) % 5) * 0.12), edge: '#f3d068', inset: 0.78 })(B, ctx, S, yk);
      B.band(S, ringPath(S, yk - 0.045), 0.024, '#ffd76a', { lift: 0.009 });
      // 발목의 지느러미
      for (let i = 0; i < 3; i++) B.sweep([[0.036, 0.09 + i * 0.03, -0.01, 0.012], [0.062, 0.115 + i * 0.045, -0.045, 0.016], [0.075, 0.13 + i * 0.065, -0.1, 0.002]].map(([x, y, z, r], j) => ({ p: [sx * x, a + y, z], rx: 0.004, rz: r, col: mix('#2fa8a6', '#d6fff6', j / 2) })), { seg: 6, bone: ft, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' });
      footOrb(B, 0.047, '#2fa8a6', [0, a + 0.037, 0.105], [0.98, 0.7, 1.5], ft);
      for (const x of [-0.022, 0.022]) B.cone(0.009, 0.045, 6, GOLD, { bone: ft, rot: [0.6, 0, 0], pos: [x, a + 0.082, 0.1] });
    }),
    glow: eachFoot((G, ctx, S, ft, sx, a) => G.orb(0.013, '#7affea', { bone: ft, pos: [0, a + 0.077, 0.115], scale: [1, 0.7, 1] }, 8, 6)),
  },
  7: { set: { boots: '#4f78b0', bootTop: 0.32, sole: '#ffffff' }, fn: eachFoot((B, ctx, S, ft, sx, a) => {
    const yk = shin(ctx);
    greave({ rows: 3, w: 0.05, h: 0.066, shape: 'rect', col: iceCol, edge: '#5f86b8' })(B, ctx, S, yk);
    fur(B, S, [yk - 0.03, yk - 0.055], SNOW, SNOW2, { rot: PI, w: 0.028, h: 0.062 }); fur(B, S, [ctx.d.ankle + 0.05], SNOW, SNOW2, { rot: PI, w: 0.026, h: 0.05 });
    footOrb(B, 0.049, '#cfe2f8', [0, a + 0.038, 0.1], [1, 0.72, 1.45], ft);
    for (const [x, z, l] of [[0, 0.13, 0.075], [0.026, 0.1, 0.055], [-0.026, 0.1, 0.055]]) shard(B, [x, a + 0.062, z], [x * 6, 1, 0.55], l, 0.011, ICE, ICE2, { bone: ft });
    for (const x of [-0.03, 0, 0.03]) B.cone(0.008, 0.034, 5, '#e4f2ff', { bone: ft, rot: [PI / 2 + 0.3, 0, 0], pos: [x, a + 0.016, 0.182] });
  }) },
  8: { set: { boots: '#3f8a4c', bootTop: 0.31, sole: '#ffd25e' }, fn: eachFoot((B, ctx, S, ft, sx, a) => {
    const yk = shin(ctx);
    greave({ rows: 5, w: 0.028, h: 0.1, shape: 'leaf', col: leafCol, edge: '#5f9a44', inset: 0.74 })(B, ctx, S, yk);
    B.band(S, ringPath(S, yk - 0.045), 0.022, '#ffd25e', { lift: 0.008 });
    for (const [d, r, c] of [[0, 0.034, PINK], [42, 0.024, '#ffffff'], [-42, 0.024, '#ffd84a']]) decal(B, S, (90 + d) * D2R, S.atY(yk - 0.045), petals(r, c, 0, 0, 0.012));
    B.sweep([[0.03, 0.1, 0.03], [0.036, 0.165, 0.025], [0.066, 0.205, 0.016], [0.1, 0.2, 0.009], [0.104, 0.178, 0.003]].map(([y, z, r]) => ({ p: [0, a + y, z], rx: r * 1.1, rz: r, col: '#8fd45a' })), { seg: 8, bone: ft, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' });
    for (const s of [1, -1]) sprig(B, [s * 0.036, a + 0.09, -0.02], [s * 0.45, 0.8, -1], 0.085, 0.019, s > 0 ? '#a6e070' : '#7cc850', [s, 0.3, 0], ft);
    flowerAt(B, [0, a + 0.083, 0.095], 0.024, PINK, ft, [-1.0, 0, 0]);
  }) },
  // 꿈쇠 신: 쇠동이 발을 닮은 뭉툭한 코에 발톱 셋, 정강이에는 조각보
  9: { set: { boots: '#343a72', bootTop: 0.32, sole: '#f3cf6a' }, fn: eachFoot((B, ctx, S, ft, sx, a) => {
    const yk = shin(ctx);
    greave({ rows: 4, w: 0.042, h: 0.054, shape: 'rect', col: quiltCol, edge: '#c8bcf4', inset: 0.84 })(B, ctx, S, yk);
    B.band(S, ringPath(S, yk - 0.045), 0.022, '#f3cf6a', { lift: 0.008 });
    decal(B, S, 90 * D2R, S.atY(yk - 0.04), [{ w: 0.052, h: 0.052, shape: 'disc', col: '#2b3066', edge: '#f3cf6a', inset: 0.84, lift: 0.014 }], { bulge: 0.006 });
    footOrb(B, 0.053, '#5a63a0', [0, a + 0.04, 0.098], [1.02, 0.76, 1.4], ft);
    for (const x of [-0.03, 0, 0.03]) B.cone(0.0125, 0.04, 6, '#efeaff', { bone: ft, rot: [PI / 2 + 0.35, 0, 0], pos: [x, a + 0.026, 0.176 - Math.abs(x) * 0.5] });
    for (let i = 0; i < 3; i++) B.cone(0.011, 0.036, 5, '#c8bcf4', { bone: ft, rot: [-0.5, 0, 0], pos: [0, a + 0.09 - i * 0.004, 0.05 + i * 0.032] });
  }), glow: eachFoot((G, ctx, S, ft, sx) => { const p = S.point(PI / 2, S.atY(shin(ctx) - 0.04)); star(G, [p.x - sx * ctx.d.hipW, -0.04, p.z + 0.022], 0.02, '#fff0b0', 'z', { bone: ft.replace('foot', 'shin') }); }) },
  // 별빛 신: 자개 정강이받이와 별 박힌 코, 발목에서 별똥별 꼬리가 날개처럼 뻗는다
  10: { set: { boots: '#e6ecff', bootTop: 0.32, sole: '#ffe08c' }, fn: eachFoot((B, ctx, S, ft, sx, a) => {
    const yk = shin(ctx);
    greave({ rows: 5, w: 0.036, h: 0.056, shape: 'round', col: pearlCol, edge: '#6f82d6', inset: 0.8 })(B, ctx, S, yk);
    B.band(S, ringPath(S, yk - 0.045), 0.022, '#ffe08c', { lift: 0.008 });
    decal(B, S, 90 * D2R, S.atY(yk - 0.04), [{ w: 0.05, h: 0.05, shape: 'disc', col: '#1b265c', edge: '#ffe08c', inset: 0.84, lift: 0.014 }], { bulge: 0.006 });
    footOrb(B, 0.05, '#cfe2ff', [0, a + 0.038, 0.1], [1, 0.72, 1.48], ft);
    B.sweep([[0.03, 0.12, 0.024], [0.04, 0.168, 0.018], [0.066, 0.198, 0.009], [0.09, 0.2, 0.002]].map(([y, z, r]) => ({ p: [0, a + y, z], rx: r, rz: r * 0.8, col: '#ffe08c' })), { seg: 7, bone: ft, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' });
    for (const s of [1, -1]) comet(B, [s * 0.04, a + 0.085, -0.02], [s * 0.4, 0.75, -1], [0, 1, 0.2], 0.12, 0.0085, { bone: ft });
    star5(B, [0, a + 0.082, 0.092], 0.028, '#ffe08c', 'y', PI / 2, { bone: ft });
  }), glow: eachFoot((G, ctx, S, ft, sx) => { const p = S.point(PI / 2, S.atY(shin(ctx) - 0.04)); star(G, [p.x - sx * ctx.d.hipW, -0.04, p.z + 0.022], 0.021, '#dff3ff', 'z', { bone: ft.replace('foot', 'shin') }); }) },
};
function feetLook(s, code) {
  if (!code) return;
  const F = RG.feet[code] || FEET[code] || COSTUME.feet[code];
  if (!F) return;
  Object.assign(s, { legWrap: null, bootTop: 0, sole: null, ankleTie: null }, F.set);
  if (F.fn) s.extras.push(F.fn);
  if (F.glow) s.glow.push(F.glow);
}

// ------------------------------------------------------------------ 허리 장신구
// 허리띠 오른쪽 앞에서 늘어지는 본 'charm' 에 매단다(좌표는 본 기준, 아래가 -Y 쪽)
const charmRig = (d, L, s) => {
  const len = s.coatLen || 0.3, r1 = lerp(0.125, s.coatFlare || 0.2, Math.pow(Math.min(1, 0.17 / len), 0.55)), a = 128 * D2R, dx = Math.cos(a), dz = Math.sin(a) * 0.86, out = Math.max(0.12, (r1 - 0.118) / 0.17);
  return { bones: [['charm', 'hips', dx * 0.128, d.spineY - 0.045, dz * 0.128 + 0.004]], dangles: [{ name: 'charm', rest: [dx * out, -1, dz * out], grav: 0.6, hold: 0.9, drag: 0.07, k: 70, damp: 5, max: 0.9, limit: (v) => { if (v.z < dz * out * 0.55) v.z = dz * out * 0.55; if (v.x > dx * out * 0.4) v.x = dx * out * 0.4; } }] };
};
const cord = (B, y0, y1, col, r = 0.004) => B.tube([0, y0, 0.012], [0, y1, 0.012], r, r, 6, col, { bone: 'charm' });
const tasselAt = (B, x, y, col, len = 0.075, z = 0.012) => { B.orb(0.011, GOLD, { bone: 'charm', pos: [x, y, z] }, 8, 6); B.tube([x, y - 0.006, z], [x, y - len, z + 0.002], 0.007, 0.014, 8, col, { bone: 'charm', color2: shade(col, 0.12) }); };
const knot = (B, y, col, s = 1) => { for (const [x, dy] of [[0.012, 0], [-0.012, 0], [0, 0.012], [0, -0.012]]) B.orb(0.0095 * s, col, { bone: 'charm', pos: [x * s, y + dy * s, 0.013], scale: [1, 1, 0.7] }, 8, 6); };
const orbC = (B, r, col, x, y, scale, z = 0.014) => B.orb(r, col, { bone: 'charm', pos: [x, y, z], scale }, 12, 8);
const ACC = {
  1(B) { cord(B, 0, -0.05, '#8a7450'); orbC(B, 0.024, '#a8825a', 0, -0.066, [1, 1.1, 0.5]); orbC(B, 0.009, '#5c3d22', 0, -0.066, [1, 1, 1.6]); tasselAt(B, 0, -0.095, '#b0a080', 0.055); },
  2(B) { cord(B, 0, -0.04, '#3a4a78'); knot(B, -0.022, '#3a4a78'); B.add(new THREE.TorusGeometry(0.026, 0.008, 8, 18), '#8b96aa', { bone: 'charm', pos: [0, -0.072, 0.014] }); tasselAt(B, 0, -0.105, '#3a4a78', 0.075); },
  3(B) { cord(B, 0, -0.03, '#d8402f'); knot(B, -0.018, '#d8402f', 1.2); B.lathe([[0.013, -0.006], [0.033, -0.006], [0.036, 0], [0.033, 0.006], [0.013, 0.006], [0.011, 0]], 20, '#7fd6a4', { bone: 'charm', rot: [PI / 2, 0, 0], pos: [0, -0.07, 0.015] }); tasselAt(B, 0, -0.112, '#d8402f', 0.085); },
  4(B) { cord(B, 0, -0.03, '#c8302c'); knot(B, -0.016, '#c8302c', 1.3); for (const sx of [1, -1]) { orbC(B, 0.026, GOLD, sx * 0.024, -0.056, [1, 0.85, 0.35]); orbC(B, 0.018, '#ffe9a0', sx * 0.02, -0.086, [1, 0.9, 0.35]); } orbC(B, 0.012, '#d23a32', 0, -0.068, [0.8, 2.2, 0.9], 0.02); for (const [x, c] of [[-0.024, '#d8402f'], [0, GOLD], [0.024, '#2f6fd0']]) tasselAt(B, x, -0.108, c, 0.08); },
  5(B) { cord(B, 0, -0.03, '#3a2418', 0.005); B.lathe([[0.014, 0], [0.024, -0.008], [0.022, -0.028], [0.012, -0.03]].reverse(), 10, GOLD, { bone: 'charm', pos: [0, -0.028, 0.014] }); B.sweep([[0, -0.05, 0.02], [0.006, -0.08, 0.018], [0.02, -0.11, 0.012], [0.042, -0.132, 0.002]].map(([x, y, r]) => ({ p: [x, y, 0.014], r, col: IVORY })), { seg: 8, bone: 'charm', ref: [0, 0, 1], capStart: 'round', capEnd: 'round' }); for (const x of [-0.02, 0.018]) orbC(B, 0.011, '#e8503a', x, -0.044, [1, 1, 1], 0.03); tasselAt(B, -0.026, -0.05, TIGER, 0.1); },
  6(B) { cord(B, 0, -0.024, '#e8483a'); knot(B, -0.014, '#e8483a', 1.3); B.add(new THREE.TorusGeometry(0.036, 0.0075, 8, 24, PI * 1.6), GOLD, { bone: 'charm', rot: [0, 0, PI * 0.72], pos: [0, -0.074, 0.014] }); for (const sx of [1, -1]) B.cone(0.007, 0.03, 6, GOLD, { bone: 'charm', rot: [0, 0, -sx * 0.6], pos: [sx * 0.034, -0.036, 0.014] }); for (const [x, c] of [[-0.018, '#2fa8a6'], [0.018, '#e8483a']]) tasselAt(B, x, -0.118, c, 0.1); },
  7(B) { cord(B, 0, -0.026, '#24477e'); knot(B, -0.014, '#24477e', 1.2); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + PI / 6, x = Math.cos(a), y = Math.sin(a); shard(B, [x * 0.006, -0.078 + y * 0.006, 0.016], [x, y, 0], 0.042, 0.0085, ICE, ICE2, { bone: 'charm', ref: [0, 0, 1] }); for (const s of [1, -1]) B.tube([x * 0.022, -0.078 + y * 0.022, 0.018], [Math.cos(a + s * 0.42) * 0.036, -0.078 + Math.sin(a + s * 0.42) * 0.036, 0.018], 0.003, 0.0016, 4, '#ffffff', { bone: 'charm' }); } for (const [x, l] of [[-0.02, 0.055], [0, 0.085], [0.02, 0.055]]) { B.tube([x, -0.11, 0.013], [x, -0.128, 0.013], 0.0025, 0.0025, 4, '#dfe9f6', { bone: 'charm' }); shard(B, [x, -0.126, 0.013], [0, -1, 0], l, 0.008, ICE, ICE2, { bone: 'charm' }); } },
  8(B) { cord(B, 0, -0.024, '#5c9c48'); knot(B, -0.012, '#5c9c48', 1.2); for (const s of [1, -1]) { B.sweep([[0.004, -0.056, 0.012], [0.03, -0.044, 0.014], [0.056, -0.05, 0.008], [0.074, -0.068, 0.002]].map(([x, y, r]) => ({ p: [s * x, y, 0.016], rx: 0.005, rz: r, col: '#2a3560' })), { seg: 6, bone: 'charm', ref: [0, 1, 0], capStart: 'round', capEnd: 'round' }); B.sweep([[0.004, -0.074, 0.008], [0.014, -0.1, 0.007], [0.026, -0.128, 0.002]].map(([x, y, r]) => ({ p: [s * x, y, 0.015], rx: 0.004, rz: r, col: '#2a3560' })), { seg: 5, bone: 'charm', ref: [1, 0, 0], capStart: 'round', capEnd: 'round' }); } orbC(B, 0.02, '#2a3560', 0, -0.062, [0.9, 1.3, 0.8], 0.018); orbC(B, 0.0135, '#fff6ea', 0, -0.072, [0.9, 1.3, 0.7], 0.028); orbC(B, 0.009, '#d8583a', 0, -0.05, [1.1, 0.8, 0.8], 0.032); for (const [x, y, r, c] of [[-0.03, -0.098, 0.016, PINK], [0.03, -0.1, 0.014, '#ffd84a']]) flowerAt(B, [x, y, 0.024], r, c, 'charm'); for (const [x, c] of [[-0.03, '#ff86ac'], [0.03, '#8fd45a']]) tasselAt(B, x, -0.112, c, 0.095); },
};
// 꿈쇠 노리개: 초승달에 걸터앉은 별, 아래로 조각보 드림
ACC[9] = (B) => {
  cord(B, 0, -0.026, '#ef7f9c'); knot(B, -0.014, '#ef7f9c', 1.2);
  crescent(B, [0, -0.074, 0.016], 0.042, 0.02, PI * 0.35, '#f3cf6a', 'z', { bone: 'charm' });
  for (const [x, l, s] of [[-0.02, 0.085, 0], [0, 0.11, 2], [0.02, 0.085, 4]]) patchTail(B, [x, -0.112, 0.014], [0, -1, 0.04], l, 0.0095, s, { bone: 'charm', ref: [0, 0.05, 1] });
};
// 별빛 노리개: 작은 혼천의. 고리 셋이 별 하나를 품고, 아래로 별똥별 꼬리가 흐른다
ACC[10] = (B) => {
  cord(B, 0, -0.022, '#6f9bff'); knot(B, -0.012, '#6f9bff', 1.2);
  B.add(new THREE.TorusGeometry(0.043, 0.0048, 6, 28), '#ffe08c', { bone: 'charm', pos: [0, -0.076, 0.02] }); B.add(new THREE.TorusGeometry(0.038, 0.0036, 5, 26), '#eef2ff', { bone: 'charm', rot: [PI / 2 - 0.45, 0, 0], pos: [0, -0.076, 0.02] }); B.add(new THREE.TorusGeometry(0.034, 0.0032, 5, 24), '#6f9bff', { bone: 'charm', rot: [0.4, 0.95, 0], pos: [0, -0.076, 0.02] });
  comet(B, [0, -0.122, 0.018], [0, -1, 0.05], [1, 0, 0], 0.12, 0.0075, { bone: 'charm' });
  for (const x of [-0.026, 0.026]) tasselAt(B, x, -0.112, x < 0 ? '#ffd0ec' : '#a9ccff', 0.075);
};
const ACC_GLOW = { 10: (G) => { star5(G, [0, -0.076, 0.02], 0.029, '#f4fbff', 'z', PI / 2, { bone: 'charm' }); G.orb(0.011, '#8fd8ff', { bone: 'charm', pos: [0, -0.076, 0.024] }, 8, 6); }, 9: (G) => star(G, [0.006, -0.068, 0.024], 0.03, '#fff0b0', 'z', { bone: 'charm' }), 7: (G) => G.orb(0.011, '#a8dcff', { bone: 'charm', pos: [0, -0.078, 0.022] }, 8, 6), 6: (G) => G.orb(0.02, '#7affea', { bone: 'charm', pos: [0, -0.074, 0.016] }, 10, 8) };
// 늘어뜨린 채(-Y)로 만든 장신구를 쉬는 방향으로 돌려 붙인다
const hang = (fn) => (B, ctx) => {
  const T = new Builder(), C = ctx.rests.charm;
  fn(T);
  const g = T.build();
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(...C).normalize()));
  B.add(g, null, { bone: 'charm' });
};
function accLook(s, code, base) {
  if (!code) { s.extras.push(base.acc); return; }
  const R = RG.acc[code], fn = R?.fn || ACC[code] || COSTUME.acc[code], gl = R?.glow || ACC_GLOW[code];
  if (!fn) return;
  s.rigs.push(charmRig); s.extras.push(hang(fn));
  if (gl) s.glow.push(hang(gl));
}

// ------------------------------------------------------------------ 꾸미기 장비
const strap = (B, ctx, col, w = 0.022) => { const S = ctx.torso, f = (y) => S.atY(y), L = ctx.L; for (const s of [1, -1]) B.band(S, [[(90 + s * 34) * D2R, f(L.yW + 0.05)], [(90 + s * 38) * D2R, f(L.yC + 0.04)], [(90 + s * 40) * D2R, f(L.ySh - 0.01)], [(90 + s * 60) * D2R, f(L.ySh + 0.02)], [(90 + s * 140) * D2R, f(L.ySh - 0.005)]], w, col, { lift: 0.012, sub: 5 }); };
const flowerAt = (B, pos, r, col, bone = 'head', rot = [0, 0, 0]) => {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), p = V();
  for (let i = 0; i < 5; i++) { const t = (i / 5) * TAU; p.set(Math.cos(t) * r * 0.6, Math.sin(t) * r * 0.6, 0).applyQuaternion(q); B.orb(r * 0.5, i % 2 ? col : shade(col, 0.04), { bone, rot, scale: [1, 1, 0.4], pos: [pos[0] + p.x, pos[1] + p.y, pos[2] + p.z] }, 6, 5); }
  p.set(0, 0, r * 0.12).applyQuaternion(q); B.orb(r * 0.28, '#ffd76a', { bone, pos: [pos[0] + p.x, pos[1] + p.y, pos[2] + p.z] }, 6, 5);
};
const fullMask = (B, ctx, col, o = {}) => { const S = headSurf(ctx, o.k ?? 1.1); patch(B, S, oval(0, o.f0 ?? 82, o.A ?? 74, o.E ?? 54, o.p ?? 2.5), 18, 16, col, { th: 0.012, bump: o.bump, soft: 0.72 }); return S; };
const strings = (B, ctx, col) => { const S = headSurf(ctx, 1.13); for (const s of [1, -1]) B.band(S, [[s * 62 * D2R, 88], [s * 100 * D2R, 88], [s * 140 * D2R, 86], [s * 180 * D2R, 84]], 0.012, col, { lift: 0.004 }); };
const robe = (o) => (s, cid) => {
  const f = s.build === 'f';
  Object.assign(s, { sleeve: 'narrow', collar: true, sashTails: undefined, cuff: null, coatSkirt: null }, { coatFlare: f ? 0.27 : 0.29 }, o);
  void cid;
};
const COSTUME = {
  head: {
    // 옥로갓: 꼭대기에 옥 장식을 얹고, 호박 구슬을 꿴 갓끈을 길게 늘어뜨린다(도사가 본디 쓰는 갓과 다르다)
    gat: (s) => {
      s.hat = 'gat'; s.hatColor = '#17161d'; s.hatAccent = '#c9a24a';
      s.extras.push((B, ctx) => {
        const R = ctx.d.headR, hc = ctx.hc, q = R / 0.128, top = hc[1] + R * 0.84 + 0.128 * q;
        const jade = (r, y, z = 0, col = '#bfe6d4') => B.orb(r * q, col, { bone: 'head', pos: [hc[0], top + y * q, hc[2] - 0.01 + z * q] }, 8, 6);
        jade(0.02, 0.006, 0, '#d9ad4e'); jade(0.017, 0.03); jade(0.011, 0.052); jade(0.006, 0.066, 0, '#e9fff5');
        for (const sx of [1, -1]) for (let i = 0; i <= 11; i++) {
          const t = i / 11, x = sx * R * (0.8 * Math.cos(t * 1.5) + 0.03), y = -R * (0.5 + 1.12 * Math.sin(t * 1.5));
          B.orb((i % 4 === 3 ? 0.0105 : 0.0082) * q, i % 4 === 3 ? '#7fd0c0' : i % 2 ? '#e08a2c' : '#f0a63e', { bone: 'head', pos: [hc[0] + x, hc[1] + y, hc[2] + R * (0.64 + 0.3 * t)] }, 6, 5);
        }
      });
    },
    // 패랭이: 댓개비 갓에 흰 솜뭉치 둘(어사가 나그네로 꾸밀 때 쓴다)
    paeraengi: (s) => { s.hat = 'paeraengi'; s.hatColor = '#dcc07a'; s.hatAccent = '#6e4f2a'; },
    satgat: (s) => {
      s.cover = 'cap'; s.brim = true;
      s.extras.push((B, ctx) => {
        const R = ctx.d.headR, hc = ctx.hc, prof = [[2.75, -0.42], [2.2, -0.12], [1.5, 0.3], [0.8, 0.78], [0.2, 1.12], [0, 1.16]].map(([r, y]) => [r * R, y * R]), y = R * 0.62;
        const S = latheSurf(ctx, prof, y);
        B.lathe(prof, 30, '#dcc07a', { bone: 'head', pos: [hc[0], hc[1] + y, hc[2] - 0.01] });
        B.lathe(prof.map(([r, h]) => [r * 0.985, h - 0.007]).reverse(), 30, '#9c7f45', { bone: 'head', pos: [hc[0], hc[1] + y, hc[2] - 0.01] });
        for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; B.band(S, [[a, 0.02], [a, 1], [a, 2], [a, 3], [a, 4]], 0.006, '#b1925a', { lift: 0.002, sub: 2 }); }
        for (const f of [0.05, 0.9, 1.9, 2.9]) B.band(S, Array.from({ length: 25 }, (_, i) => [(i / 24) * TAU, f]), f < 0.1 ? 0.014 : 0.007, f < 0.1 ? '#8a6a3a' : '#c2a468', { lift: 0.003, sub: 1 });
        for (const sx of [1, -1]) B.tube(headAt(ctx, sx * 1.0, 0.5, 0.1), headAt(ctx, sx * 0.1, -1.24, 0.72), 0.0028, 0.0028, 5, '#6e4f2a', { bone: 'head' });
      });
    },
    samo: (s) => {
      s.cover = 'helm';
      s.extras.push((B, ctx) => {
        const c = '#25242e', c2 = '#34323f', R = ctx.d.headR;
        dome(B, ctx, [[1.2, -0.04], [1.24, 0.2], [1.22, 0.62], [1.0, 0.92], [0, 1.02]], c);
        B.capsule(R * 0.72, R * 0.72, c2, { bone: 'head', pos: headAt(ctx, 0, 0.92, -0.42), scale: [1.12, 1, 0.8] }, 16, 5);
        rim(B, ctx, '#15141c', 1.25, -0.06, 0.14);
        // 양옆의 날개
        for (const sx of [1, -1]) {
          B.tube(headAt(ctx, sx * 0.7, 0.55, -1.0), headAt(ctx, sx * 1.2, 0.62, -1.02), 0.006, 0.005, 6, '#15141c', { bone: 'head' });
          B.orb(R * 0.72, c2, { bone: 'head', pos: headAt(ctx, sx * 1.82, 0.62, -1.02), scale: [1, 0.42, 0.07] }, 18, 10);
          B.add(new THREE.TorusGeometry(R * 0.72, 0.005, 6, 30), '#15141c', { bone: 'head', pos: headAt(ctx, sx * 1.82, 0.62, -1.02), scale: [1, 0.42, 1] });
        }
      });
    },
    ayam: (s) => {
      s.cover = 'cap';
      s.rigs.push((d, L) => ({ bones: [['veil', 'head', 0, L.hc[1] + d.headR * 0.1, L.hc[2] - d.headR * 1.2]], dangles: [{ name: 'veil', rest: [0, -0.9, -0.42], grav: 1, hold: 0.5, drag: 0.13, k: 55, damp: 5, max: 1.3, sway: 0.06, limit: (v) => { if (v.z > -0.12) v.z = -0.12; } }] }));
      s.extras.push((B, ctx) => {
        const S = dome(B, ctx, [[1.14, 0.1], [1.17, 0.3], [1.1, 0.66], [0.78, 0.98], [0.3, 1.12], [0, 1.14]], '#4a2a6a');
        for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + PI / 6; B.band(S, [[a, 0.5], [a, 2], [a, 3], [a, 4.6]], 0.009, GOLD, { lift: 0.003 }); }
        // 이마를 두른 털
        fur(B, latheSurf(ctx, [[1.16, 0.0], [1.2, 0.2], [1.16, 0.42]].map(([r, y]) => [r * ctx.d.headR, y * ctx.d.headR]), hy(ctx.d.headR)), [0.6, 1.2], '#fff8ee', '#efe2d0', { f: true, w: 0.034, h: 0.05, tilt: 0.014 });
        B.orb(0.026, '#d8302f', { bone: 'head', pos: headAt(ctx, 0, 1.28, -0.07) }, 10, 8);
        B.tube(headAt(ctx, 0, 1.25, -0.07), headAt(ctx, 0, 0.66, 1.12), 0.005, 0.005, 6, '#d8302f', { bone: 'head' });
        B.orb(0.016, '#d8302f', { bone: 'head', pos: headAt(ctx, 0, 0.62, 1.16) }, 8, 6);
        // 뒤로 늘어진 붉은 드림
        B.sweep([[0, 0.034], [-0.12, 0.05], [-0.28, 0.052], [-0.4, 0.046]].map(([y, r], i) => ({ p: [0, y * 0.9, y * 0.42], rx: r, rz: 0.006, col: i % 2 ? '#c22a30' : '#d8302f' })), { seg: 8, bone: 'veil', ref: [0, 0.4, -1], capEnd: 'flat', capStart: 'round' });
        for (const t of [0.12, 0.24, 0.35]) B.orb(0.014, GOLD, { bone: 'veil', pos: [0, -t * 0.9, -t * 0.42 - 0.01], scale: [1.4, 1, 0.5] }, 8, 6);
      });
    },
    hwagwan: (s) => s.extras.push((B, ctx) => {
      const R = ctx.d.headR, cols = ['#f27a9c', '#ffffff', '#ffd45a', '#f5a0c0', '#b58af0', '#ff8f5a'], hk = 1.17;
      B.add(new THREE.TorusGeometry(R * hk, 0.011, 6, 34), '#5f9a4a', { bone: 'head', rot: [PI / 2 + 0.14, 0, 0], pos: headAt(ctx, 0, 0.62, -0.08), scale: [0.94, 1, 1] });
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * TAU, y = 0.62 - Math.cos(a) * 0.16, r = hk * 0.95 + 0.02;
        if (i % 2 === 0) flowerAt(B, headAt(ctx, Math.sin(a) * r, y + 0.03, Math.cos(a) * r * 1.05 - 0.08), i % 4 === 0 ? 0.034 : 0.027, cols[(i / 2) % cols.length], 'head', [-0.25, a, 0]);
        else B.orb(0.024, i % 4 === 1 ? '#7cc05c' : '#5f9a4a', { bone: 'head', pos: headAt(ctx, Math.sin(a) * r, y + (i % 4 === 1 ? 0.08 : -0.06), Math.cos(a) * r * 1.05 - 0.08), rot: [0, a, 0.6], scale: [0.5, 1.2, 0.3] }, 8, 6);
      }
    }),
    hogeon: (s) => {
      s.cover = 'helm';
      s.extras.push((B, ctx) => {
        // 색동 천으로 지은 아이들의 호랑이 모자
        const S = dome(B, ctx, [[1.14, -0.1], [1.17, 0.2], [1.12, 0.6], [0.86, 0.96], [0.44, 1.14], [0, 1.18]], '#ffb94a'), R = ctx.d.headR;
        rim(B, ctx, '#3a6ad0', 1.19, -0.14, 0.16);
        neckGuard(B, ctx, { col: '#ffb94a', shape: 'none', len: 0.7, back: '#ffb94a' });
        for (const s2 of [1, -1]) {
          decal(B, S, s2 * 0.42, 1.5, [{ w: 0.05, h: 0.052, shape: 'disc', col: '#ffffff', edge: INK, lift: 0.005, inset: 0.84 }, { x: -s2 * 0.004, w: 0.024, h: 0.028, shape: 'round', col: INK, edge: INK, lift: 0.011 }, { y: 0.042, w: 0.05, h: 0.013, shape: 'rect', rot: -s2 * 0.3, col: INK, edge: INK, lift: 0.006 }]);
          for (let i = 0; i < 3; i++) decal(B, S, s2 * (0.62 + i * 0.03), 0.9 + i * 0.26, [{ x: s2 * 0.03, w: 0.05, h: 0.006, col: INK, edge: INK, rot: s2 * (0.1 - i * 0.16), lift: 0.005 }]);
          B.orb(0.044, '#ffb94a', { bone: 'head', pos: headAt(ctx, s2 * 0.76, 1.12, -0.05), scale: [1, 1, 0.55], rot: [0, s2 * 0.3, 0] }, 12, 8);
          B.orb(0.027, '#f27a9c', { bone: 'head', pos: headAt(ctx, s2 * 0.78, 1.12, 0.1), scale: [1, 1, 0.5], rot: [0, s2 * 0.3, 0] }, 10, 7);
          for (let i = 0; i < 3; i++) decal(B, S, s2 * (1.35 + i * 0.5), 1.9, [{ w: 0.018, h: 0.09, shape: 'leaf', rot: PI + s2 * 0.2, col: INK, edge: INK, lift: 0.004 }]);
        }
        decal(B, S, 0, 1.08, [{ w: 0.03, h: 0.022, shape: 'disc', col: '#f27a9c', edge: '#a83a5c', lift: 0.007 }, { y: -0.024, w: 0.05, h: 0.012, shape: 'rect', col: '#d8302f', edge: '#8c1a1a', lift: 0.006 }]);
        // 이마의 세 갈래 줄무늬
        decal(B, S, 0, 2.2, [-1, 0, 1].map((k) => ({ x: k * 0.027, y: 0.01 - Math.abs(k) * 0.004, w: 0.015, h: 0.052, shape: 'leaf', rot: PI + k * 0.3, col: INK, edge: INK, lift: 0.004 })));
        void R;
      });
    },
    fox: (s) => s.extras.push((B, ctx) => {
      const R = ctx.d.headR;
      for (const sx of [1, -1]) {
        // 세모난 여우 귀
        const ear = (k, z, c, tip) => B.sweep([[0.52, 0.86, 0.3], [0.62, 1.24, 0.26], [0.72, 1.6, 0.15], [0.76, 1.86, 0.02]].map(([x, y, r], i) => ({ p: headAt(ctx, sx * x, 0.86 + (y - 0.86) * k, z), rx: r * R * k, rz: r * R * 0.42 * k, col: i === 3 ? tip : c })), { seg: 10, bone: 'head', ref: [0, 0, 1], capStart: 'round', capEnd: 'round' });
        ear(1, -0.05, '#f7f3ee', '#d8703a'); ear(0.72, 0.07, '#f5b0b8', '#f7c8c8');
        B.tube(headAt(ctx, sx * 0.98, 0.5, 0.5), headAt(ctx, sx * 1.06, 0.1, 0.52), 0.003, 0.003, 5, '#d8302f', { bone: 'head' });
        B.orb(0.013, GOLD, { bone: 'head', pos: headAt(ctx, sx * 1.07, 0.04, 0.52) }, 8, 6);
      }
      B.add(new THREE.TorusGeometry(R * 1.17, 0.006, 6, 30, PI), '#d8302f', { bone: 'head', pos: headAt(ctx, 0, 0.1, 0.02), scale: [0.98, 1.0, 1] });
    }),
    horn: (s) => s.extras.push((B, ctx) => {
      const R = ctx.d.headR;
      B.add(new THREE.TorusGeometry(R * 1.17, 0.013, 7, 32), '#7a4a2a', { bone: 'head', rot: [PI / 2 + 0.16, 0, 0], pos: headAt(ctx, 0, 0.5, -0.08), scale: [0.95, 1, 1] });
      for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.36; B.orb(0.012, i % 2 ? '#e8c35a' : '#58d0c0', { bone: 'head', pos: headAt(ctx, Math.sin(a) * 1.14, 0.42 + (1 - Math.cos(a)) * 0.1, Math.cos(a) * 1.2 - 0.08) }, 8, 6); }
      for (const sx of [1, -1]) {
        const pts = [[sx * 0.6, 0.72, 0.62, 0.17], [sx * 0.78, 1.05, 0.66, 0.15], [sx * 0.82, 1.42, 0.58, 0.11], [sx * 0.7, 1.78, 0.44, 0.012]];
        horn(B, ctx, pts, '#e8503a', '#ffe08a', 'head', 10);
        for (const [y, r] of [[0.95, 0.165], [1.16, 0.145], [1.36, 0.12]]) B.add(new THREE.TorusGeometry(R * r, 0.004, 5, 14), '#a8301f', { bone: 'head', rot: [PI / 2, 0, 0], pos: headAt(ctx, sx * (0.7 + (y - 0.95) * 0.32), y, 0.65 - (y - 0.95) * 0.1) });
      }
    }),
    crown: (s) => s.extras.push((B, ctx) => {
      const R = ctx.d.headR, prof = [[1.16, 0], [1.18, 0.14], [1.18, 0.3]].map(([r, y]) => [r * R, y * R]), y0 = R * 0.52, S = latheSurf(ctx, prof, y0);
      patch(B, S, (u, v) => [-PI + u * TAU, v * 2], 32, 2, GOLD, { th: 0.007, inner: '#b8862a' });
      for (const f of [0.12, 1.88]) B.band(S, Array.from({ length: 25 }, (_, i) => [(i / 24) * TAU, f]), 0.008, '#fff0b8', { lift: 0.004, sub: 1 });
      const P = (a, y, k = 1.18) => headAt(ctx, Math.sin(a) * k, y, Math.cos(a) * k - 0.07);
      // 나뭇가지 세움 장식
      for (const a of [0, 0.72, -0.72]) {
        const top = a ? 1.75 : 2.05, w = 0.2;
        B.tube(P(a, 0.8), P(a, top, 1.2), 0.0075, 0.006, 6, GOLD, { bone: 'head' });
        for (let i = 0; i < 3; i++) {
          const y = 0.98 + i * (top - 1.0) * 0.3;
          for (const s2 of [1, -1]) { const b = a + (s2 * w) / 1.18 * (1 - i * 0.12); B.tube(P(a, y), P(b, y), 0.006, 0.006, 6, GOLD, { bone: 'head' }); B.tube(P(b, y), P(b, y + 0.24, 1.2), 0.006, 0.005, 6, GOLD, { bone: 'head' }); B.orb(0.01, '#fff0b8', { bone: 'head', pos: P(b, y + 0.27, 1.2), scale: [1, 1.2, 0.5] }, 8, 6); B.orb(0.011, i % 2 ? '#58d0a0' : '#fff0b8', { bone: 'head', pos: P(b, y - 0.08, 1.24), scale: [0.8, 1.2, 0.6] }, 8, 6); }
        }
        B.orb(0.013, '#58d0a0', { bone: 'head', pos: P(a, top + 0.05, 1.2), scale: [0.9, 1.3, 0.6] }, 8, 6);
      }
      // 뒤쪽의 사슴뿔 장식과 양옆 드리개
      for (const s2 of [1, -1]) {
        horn(B, ctx, [[s2 * 0.5, 0.8, -1.12, 0.05], [s2 * 0.62, 1.3, -1.18, 0.045], [s2 * 0.5, 1.75, -1.1, 0.035], [s2 * 0.56, 2.1, -1.05, 0.01]], GOLD, '#fff0b8', 'head', 6);
        horn(B, ctx, [[s2 * 0.6, 1.25, -1.18, 0.04], [s2 * 0.88, 1.5, -1.1, 0.03], [s2 * 0.92, 1.78, -1.06, 0.008]], GOLD, '#fff0b8', 'head', 6);
        for (let i = 0; i < 4; i++) B.orb(0.0085, i === 3 ? '#58d0a0' : GOLD, { bone: 'head', pos: headAt(ctx, s2 * 1.14, 0.44 - i * 0.16, 0.34), scale: [1, i === 3 ? 1.7 : 1.1, 0.7] }, 8, 6);
      }
    }),
  },
  // 겨울과 봄
  winter: {
    // 남바위: 귀와 뒷목까지 내려오는 비단 모자에 털을 두르고, 앞뒤를 붉은 끈으로 이었다
    nambawi: (s) => {
      s.cover = 'cap';
      s.extras.push((B, ctx) => {
        const R = ctx.d.headR, S = dome(B, ctx, [[1.14, 0.0], [1.17, 0.24], [1.1, 0.64], [0.82, 0.96], [0.36, 1.12], [0, 1.14]], '#7a2438'), F = SNOW, F2 = '#e8dccb';
        // 귀에서 뒷목으로 이어지는 드림
        const N = latheSurf(ctx, [[1.38, -1.0], [1.28, -0.5], [1.18, 0.12]].map(([r, y]) => [r * R, y * R]), hy(R)), a0 = 58 * D2R, a1 = 302 * D2R, low = (u) => 0.7 - 0.7 * Math.sin(u * PI);
        patch(B, N, (u, v) => [lerp(a0, a1, u), lerp(low(u), 2, v)], 24, 5, '#7a2438', { th: 0.01, inner: '#e8dccb' });
        for (let i = 0; i <= 22; i++) { const u = i / 22; decal(B, N, lerp(a0, a1, u), low(u) + 0.06, [{ w: 0.05, h: 0.062, shape: 'leaf', rot: PI, col: i % 3 ? F : F2, edge: '#d8c8b2', lift: 0.012 }], { tilt: 0.014, bulge: 0.008 }); }
        fur(B, latheSurf(ctx, [[1.16, -0.02], [1.2, 0.18], [1.17, 0.4]].map(([r, y]) => [r * R, y * R]), hy(R)), [0.5, 1.1], F, F2, { f: true, ref: [-64 * D2R, 64 * D2R], w: 0.034, h: 0.052, tilt: 0.014 });
        for (const a of [0.6, 1.8, -0.6, -1.8]) decal(B, S, a, 2.2, petals(0.026, GOLD, 0, 0, 0.001));
        B.tube(headAt(ctx, 0, 1.22, -0.16), headAt(ctx, 0, 0.74, 1.1), 0.0055, 0.0055, 6, '#e8483f', { bone: 'head' });
        for (const [y, z] of [[1.25, -0.16], [0.7, 1.14]]) { B.orb(0.017, '#e8483f', { bone: 'head', pos: headAt(ctx, 0, y, z) }, 8, 6); B.tube(headAt(ctx, 0, y, z), headAt(ctx, 0.05, y - 0.34, z + (z > 0 ? 0.12 : -0.3)), 0.005, 0.012, 7, '#e8483f', { bone: 'head' }); }
      });
    },
    // 봄날 화관: 매화 가지와 진달래를 엮어 위로 봉긋이 세운 관
    bomnal: (s) => s.extras.push((B, ctx) => {
      const R = ctx.d.headR, hk = 1.16, P = (a, y, k = hk) => headAt(ctx, Math.sin(a) * k, y, Math.cos(a) * k * 1.04 - 0.08);
      for (const [y, c, w] of [[0.6, '#6a4434', 0.012], [0.68, '#7a5236', 0.009]]) B.add(new THREE.TorusGeometry(R * hk, w, 6, 34), c, { bone: 'head', rot: [PI / 2 + (y > 0.64 ? 0.05 : 0.16), 0, 0], pos: headAt(ctx, 0, y, -0.08), scale: [0.96, 1.02, 1] });
      // 위로 솟은 매화 가지와 꽃
      for (const [a, h, l] of [[0, 0.92, 0], [0.5, 0.72, 0.16], [-0.5, 0.72, -0.16], [1.02, 0.5, 0.2], [-1.02, 0.5, -0.2], [1.6, 0.36, 0.2], [-1.6, 0.36, -0.2]]) {
        const p = [P(a, 0.62), P(a + l * 0.4, 0.62 + h * 0.5, 1.22), P(a + l, 0.62 + h, 1.12)];
        B.sweep(p.map((q, i) => ({ p: q, r: [0.0085, 0.006, 0.002][i], col: '#6a4434' })), { seg: 6, bone: 'head', ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
        flowerAt(B, p[2], 0.021, '#ffffff', 'head', [-0.2, a, 0]); if (Math.abs(a) < 0.7) flowerAt(B, P(a + l * 0.1, 0.62 + h * 0.52, 1.25), 0.025, PINK2, 'head', [-0.1, a, 0]);
        for (const q of [1, -1]) sprig(B, P(a + l * 0.5, 0.62 + h * 0.34, 1.2), [Math.cos(a) * q, 0.8, -Math.sin(a) * q], 0.06, 0.013, q > 0 ? '#a6e070' : '#7cc850', [Math.sin(a), 0.1, Math.cos(a)], 'head');
      }
      // 두른 진달래
      for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU; flowerAt(B, P(a, 0.6 - Math.cos(a) * 0.12, 1.21), i % 2 ? 0.031 : 0.039, i % 2 ? (i % 4 === 1 ? '#ffb4d0' : '#ffe15a') : '#f0569a', 'head', [-0.2, a, 0]); }
      for (const sx of [1, -1]) for (let i = 0; i < 4; i++) B.orb(0.0095 - i * 0.001, i === 3 ? '#ffe15a' : PINK2, { bone: 'head', pos: headAt(ctx, sx * 1.16, 0.3 - i * 0.17, 0.3) }, 8, 6);
    }),
    // 동장군의 투구: 서리 낀 무쇠 투구를 고드름이 왕관처럼 둘렀다
    dongjang: (s) => {
      s.cover = 'helm'; s.brim = true;
      s.extras.push((B, ctx) => {
        const R = ctx.d.headR, S = dome(B, ctx, [[1.13, -0.02], [1.17, 0.22], [1.1, 0.62], [0.82, 0.98], [0.38, 1.16], [0, 1.2]], '#3a4c6c');
        for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; B.band(S, [[a, 0.4, 0.02], [a, 2, 0.016], [a, 3, 0.012], [a, 4.4, 0.006]], 0.016, '#b8d4f0', { lift: 0.004 }); }
        neckGuard(B, ctx, { col: '#4a5f84', edge: '#b8d4f0', rows: 3, len: 0.84, back: '#26344e', rim: '#e4f2ff' });
        rim(B, ctx, '#dfe9f6', 1.2, -0.05, 0.2);
        const n = 15;
        for (let i = 0; i < n; i++) { const a = (i / n) * TAU, f = Math.cos(a), h = i % 2 ? 0.52 : 0.95 + Math.max(0, f) * 0.5; shard(B, headAt(ctx, Math.sin(a) * 1.13, 0.3, f * 1.13 - 0.07), [Math.sin(a) * 0.34, 1, f * 0.34], h * R, (i % 2 ? 0.085 : 0.12) * R, ICE, ICE2, { bone: 'head' }); }
        // 챙에 매달린 고드름과 이마의 눈
        for (let i = 0; i < 11; i++) { const a = lerp(-1.5, 1.5, i / 10); if (Math.abs(a) < 0.7) continue; shard(B, headAt(ctx, Math.sin(a) * 1.2, 0.04, Math.cos(a) * 1.2 - 0.07), [0, -1, 0], (0.3 + (i % 3) * 0.12) * R, 0.05 * R, ICE, ICE2, { bone: 'head' }); }
        decal(B, S, 0, 0.95, [{ w: 0.074, h: 0.05, shape: 'disc', col: '#20304c', edge: '#e4f2ff', lift: 0.014 }], { bulge: 0.004 });
      });
      s.glow.push((G, ctx) => { G.orb(0.016, '#9fdcff', { bone: 'head', pos: headAt(ctx, 0, 0.37, 1.24), scale: [1.3, 0.8, 0.6] }, 10, 7); });
    },
    // 털배자: 소매 없는 비단 배자에 흰 털을 둘렀다
    baeja: (s) => {
      robe({ coat: '#8a2f4a', coat2: '#762740', coatSkirt: '#2f4f86', coatLen: 0.5, coatFlare: 0.27, trim: '#fff8ee', hem: '#1f3a68', sash: '#f0c655', sashTails: 0, pants: '#f3ede0', sleeve: 'striped', stripes: ['#fbf4e6', '#fff8ee', '#fbf4e6', '#fff8ee', '#fbf4e6', '#fff8ee', '#8a2f4a'], cuff: '#8a2f4a' })(s);
      s.extras.push((B, ctx) => {
        const S = ctx.torso, L = ctx.L, F = SNOW, F2 = '#ece2d4';
        fur(B, S, [L.ySh + 0.006, L.ySh + 0.03, L.yN - 0.012], F, F2, { h: 0.05 });
        fur(B, S, [L.yW + 0.02], F, F2, { h: 0.058 });
        // 앞섶을 따라 내려오는 털
        for (let i = 0; i < 9; i++) for (const s2 of [1, -1]) decal(B, S, (90 + s2 * 7) * D2R, S.atY(lerp(L.yW + 0.045, L.ySh - 0.012, i / 8)), [{ w: 0.034, h: 0.046, shape: 'leaf', rot: PI + s2 * 0.5, col: (i + (s2 > 0)) % 3 ? F : F2, edge: '#d8c8b2', lift: 0.012 }], { tilt: 0.01, bulge: 0.006 });
        for (const s2 of [1, -1]) { for (const [a, y, r] of [[46, 0.05, 0.034], [62, -0.02, 0.026]]) decal(B, S, (90 + s2 * a) * D2R, S.atY(L.yC + y), petals(r, GOLD, 0, 0, 0.002)); }
        for (const [Ln, sx] of SIDES) for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; B.cone(0.018, 0.05, 5, i % 3 ? F : F2, { bone: 'arm' + Ln, rot: [Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6 + PI], order: 'XYZ', pos: [sx * 0.004 + Math.cos(a) * 0.068, -0.012, Math.sin(a) * 0.076] }); }
        for (const y of [0.06, -0.01]) { const p = S.point(90 * D2R, S.atY(L.yC + y)); B.orb(0.014, '#7fd6a4', { bone: 'chest', pos: [p.x, p.y - L.yC, p.z + 0.018] }, 8, 6); }
      });
    },
    // 장산범 털가죽: 희고 긴 털이 겹겹이 늘어진 망토
    jangsan: (s) => {
      s.cape = { color: '#eef3f8', color2: '#dbe4ee', len: 0.92, w1: 0.26, hem: null };
      s.extras.push((B, ctx) => {
        const S = ctx.cape, n = S.n - 1;
        for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) {
          const f = n * (0.93 - j * 0.098), a = PI / 2 + ((i + (j % 2 ? 0.5 : 0)) / 9 - 0.47) * 2.7, k = (i * 5 + j * 3) % 4;
          decal(B, S, a, f, [{ w: 0.052, h: 0.17 + k * 0.014, shape: 'leaf', rot: 0 + ((i * 7 + j) % 5 - 2) * 0.07, col: k ? (k === 1 ? '#ffffff' : '#f2f6fa') : '#cfdbe8', edge: '#c2d0e0', lift: 0.006 + (9 - j) * 0.0004 }], { tilt: 0.016, bulge: 0.01 });
        }
      });
      s.extras.push((B, ctx) => {
        const S = ctx.torso, L = ctx.L;
        fur(B, S, [L.ySh - 0.045, L.ySh - 0.012, L.ySh + 0.018, L.ySh + 0.04], SNOW, '#dbe4ee', { h: 0.1, w: 0.036 });
        // 앞에서 여민 두 앞발
        const p = S.point(PI / 2, S.atY(L.ySh - 0.055));
        for (const sx of [1, -1]) { B.sweep([[0.12, 0.05, -0.01, 0.034], [0.07, 0.02, 0.016, 0.033], [0.024, -0.02, 0.024, 0.03]].map(([x, y, z, r]) => ({ p: [sx * x, p.y - L.yC + y, p.z + z], r, col: '#ffffff' })), { seg: 9, bone: 'chest', ref: [0, 0, 1], capStart: 'round', capEnd: 'round' }); for (const q of [-0.014, 0, 0.014]) B.cone(0.006, 0.026, 5, '#3a4454', { bone: 'chest', rot: [PI, 0, 0], pos: [sx * 0.022 + q, p.y - L.yC - 0.056, p.z + 0.034] }); }
        for (const [Ln, sx] of SIDES) for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; B.cone(0.022, 0.095, 5, i % 3 ? SNOW : '#dbe4ee', { bone: 'arm' + Ln, rot: [Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45 + PI], order: 'XYZ', pos: [sx * 0.008 + Math.cos(a) * 0.066, -0.03, Math.sin(a) * 0.076] }); }
      });
    },
    // 설피: 물푸레나무를 둥글게 휘어 노끈으로 엮은 눈신
    seolpi: { set: { boots: '#8a6a4a', bootTop: 0.24, sole: '#c9a06a' }, fn: eachFoot((B, ctx, S, ft, sx, a) => {
      const y = a + 0.008, RX = 0.105, RZ = 0.2, z0 = 0.045, ring = [];
      for (let i = 0; i <= 22; i++) { const t = (i / 22) * TAU; ring.push({ p: [Math.cos(t) * RX, y + (Math.sin(t) > 0.6 ? (Math.sin(t) - 0.6) * 0.06 : 0), z0 + Math.sin(t) * RZ], r: 0.0105, col: i % 6 === 0 ? '#e8d8b0' : '#b07a42' }); }
      B.sweep(ring, { seg: 6, bone: ft, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' });
      for (const q of [-0.62, -0.3, 0.02, 0.34, 0.66]) { const w = RX * Math.sqrt(1 - q * q); B.tube([-w, y, z0 + q * RZ], [w, y, z0 + q * RZ], 0.0045, 0.0045, 5, '#e8d8b0', { bone: ft }); }
      for (const q of [-0.5, 0, 0.5]) { const w = RZ * Math.sqrt(1 - q * q); B.tube([q * RX, y + 0.002, z0 - w], [q * RX, y + 0.002, z0 + w], 0.0045, 0.0045, 5, '#d8c498', { bone: ft }); }
      for (const s2 of [1, -1]) B.tube([s2 * 0.05, y, 0.07], [-s2 * 0.028, a + 0.088, 0.03], 0.006, 0.006, 5, '#c8402f', { bone: ft });
      const yk = shin(ctx); fur(B, S, [ctx.d.ankle + 0.235, ctx.d.ankle + 0.21], SNOW, '#e8dccb', { rot: PI, w: 0.028, h: 0.052 }); void yk;
    }) },
  },
  face: {
    patch: (s) => s.extras.push((B, ctx) => {
      const S = headSurf(ctx, 1.03);
      B.band(S, [[-178 * D2R, 104], [-110 * D2R, 102], [-60 * D2R, 95], [-24 * D2R, 88], [20 * D2R, 104], [70 * D2R, 116], [120 * D2R, 112], [182 * D2R, 104]], 0.01, '#241c20', { lift: 0.004, sub: 6 });
      patch(B, headSurf(ctx, 1.06), oval(-24 * D2R, 82, 19, 17, 2.2), 10, 9, '#352a30', { th: 0.01 });
      decal(B, headSurf(ctx, 1.075), -24 * D2R, 82, [{ w: 0.026, h: 0.026, shape: 'round', col: '#8a6a3a', edge: '#5a4426' }]);
    }),
    // 뒤로 질끈 묶은 복면: 매듭 아래로 두 갈래 끈이 나부낀다
    mask: (s) => {
      s.mask = '#2f2c3a';
      s.rigs.push((d, L) => ({ bones: [['mtail', 'head', 0, L.hc[1] - d.headR * 0.28, L.hc[2] - d.headR * 1.14]], dangles: [{ name: 'mtail', rest: [0, -0.8, -0.6], grav: 0.9, hold: 0.5, drag: 0.15, k: 50, damp: 4.5, max: 1.4, sway: 0.08, limit: (v) => { if (v.z > -0.2) v.z = -0.2; } }] }));
      s.extras.push((B) => {
        B.orb(0.024, '#3c384a', { bone: 'mtail', pos: [0, 0, 0], scale: [1.25, 0.9, 0.8] }, 8, 6);
        for (const sx of [1, -1]) B.sweep([[0, 0.012], [0.08, 0.02], [0.18, 0.023], [0.27 + sx * 0.03, 0.02]].map(([t, r], i, l) => ({ p: [sx * (0.008 + t * 0.2), -t * 0.8, -t * 0.6], rx: r, rz: 0.004, col: i === l.length - 1 ? '#8a2f3a' : '#2f2c3a' })), { seg: 6, bone: 'mtail', ref: [0, 0.6, -0.8], capEnd: 'flat', capStart: 'round' });
      });
    },
    hahoe: (s) => s.extras.push((B, ctx) => {
      const c = '#c98a4e', dk = '#7a4a22', S = fullMask(B, ctx, (u, v) => mix(c, '#dba468', clamp((v - 0.3) * 1.2, 0, 1)), { bump: (u, v) => 0.012 * Math.exp(-(((u - 0.26) / 0.13) ** 2 + ((v - 0.42) / 0.14) ** 2)) + 0.012 * Math.exp(-(((u - 0.74) / 0.13) ** 2 + ((v - 0.42) / 0.14) ** 2)) + 0.02 * Math.exp(-(((u - 0.5) / 0.07) ** 2 + ((v - 0.5) / 0.13) ** 2)) + 0.007 * Math.exp(-(((v - 0.72) / 0.05) ** 2)) });
      for (const s2 of [1, -1]) {
        // 웃는 눈과 눈썹, 볼 주름
        B.band(S, [[s2 * 9 * D2R, 82, 0.003], [s2 * 16 * D2R, 88, 0.011], [s2 * 26 * D2R, 89, 0.012], [s2 * 38 * D2R, 82, 0.003]], 0.01, '#23140c', { lift: 0.006, sub: 5 });
        B.band(S, [[s2 * 8 * D2R, 98, 0.006], [s2 * 22 * D2R, 105, 0.015], [s2 * 40 * D2R, 98, 0.004]], 0.012, dk, { lift: 0.007, sub: 5 });
        B.band(S, [[s2 * 14 * D2R, 72, 0.003], [s2 * 32 * D2R, 62, 0.007], [s2 * 30 * D2R, 48, 0.003]], 0.008, dk, { lift: 0.016, sub: 5 });
      }
      B.band(S, [[-24 * D2R, 60, 0.004], [-12 * D2R, 50, 0.018], [0, 47, 0.022], [12 * D2R, 50, 0.018], [24 * D2R, 60, 0.004]], 0.02, '#23140c', { lift: 0.008, sub: 5 });
      B.band(S, [[-12 * D2R, 53, 0.003], [0, 51, 0.007], [12 * D2R, 53, 0.003]], 0.006, '#f5e6c8', { lift: 0.0105, sub: 4 });
      for (const [a, f] of [[-50, 78], [50, 78], [0, 114]]) decal(B, S, a * D2R, f, [{ w: 0.018, h: 0.018, shape: 'round', col: '#d8402f', edge: '#8c2018', lift: 0.012 }]);
      strings(B, ctx, '#3a2a20');
    }),
    fox: (s) => s.extras.push((B, ctx) => {
      const brim = s.brim || s.hat === 'gat' || s.hat === 'jeonrip';
      const S = fullMask(B, ctx, (u, v) => (v > 0.86 ? '#f3e6e0' : '#fbf8f4'), { f0: 84, A: 72, E: 52, bump: (u, v) => 0.034 * Math.exp(-(((u - 0.5) / 0.12) ** 2 + ((v - 0.32) / 0.16) ** 2)) });
      for (const s2 of [1, -1]) {
        // 귀(챙 넓은 모자를 쓰면 접어 둔다), 눈매, 볼의 붉은 무늬
        if (!brim) B.sweep([[0.56, 0.62, 0.24], [0.68, 0.98, 0.17], [0.78, 1.3, 0.02]].map(([x, y, r], i) => ({ p: headAt(ctx, s2 * x, y, 0.92 - i * 0.05), rx: r * ctx.d.headR, rz: r * ctx.d.headR * 0.32, col: '#fbf8f4' })), { seg: 9, bone: 'head', ref: [0, 0, 1], capStart: 'round', capEnd: 'round' });
        if (!brim) B.sweep([[0.58, 0.68, 0.14], [0.68, 0.95, 0.1], [0.75, 1.16, 0.02]].map(([x, y, r], i) => ({ p: headAt(ctx, s2 * x, y, 1.0 - i * 0.05), rx: r * ctx.d.headR, rz: r * ctx.d.headR * 0.3, col: '#d8302f' })), { seg: 8, bone: 'head', ref: [0, 0, 1], capStart: 'round', capEnd: 'round' });
        B.band(S, [[s2 * 10 * D2R, 83, 0.003], [s2 * 22 * D2R, 88, 0.014], [s2 * 38 * D2R, 97, 0.003]], 0.012, '#1f1418', { lift: 0.005, sub: 5 });
        B.band(S, [[s2 * 12 * D2R, 90, 0.002], [s2 * 26 * D2R, 97, 0.007], [s2 * 46 * D2R, 106, 0.002]], 0.006, '#d8302f', { lift: 0.005, sub: 5 });
        for (const [f, l] of [[72, 46], [64, 42]]) B.band(S, [[s2 * 24 * D2R, f, 0.007], [s2 * l * D2R, f + 4, 0.002]], 0.006, '#d8302f', { lift: 0.005, sub: 4 });
      }
      decal(B, S, 0, 69, [{ w: 0.024, h: 0.016, shape: 'disc', col: '#1f1418', edge: '#1f1418', lift: 0.006 }]);
      decal(B, S, 0, 112, [{ w: 0.022, h: 0.04, shape: 'leaf', col: '#d8302f', edge: '#a82420', lift: 0.004 }]);
      B.band(S, [[-14 * D2R, 60, 0.002], [0, 56, 0.006], [14 * D2R, 60, 0.002]], 0.005, '#1f1418', { lift: 0.005, sub: 4 });
      strings(B, ctx, '#d8302f');
    }),
    dokkaebi: (s) => s.extras.push((B, ctx) => {
      const c = '#d23a2c', S = fullMask(B, ctx, (u, v) => mix('#a82420', c, clamp(v * 1.6, 0, 1)), { bump: (u, v) => 0.026 * Math.exp(-(((u - 0.5) / 0.1) ** 2 + ((v - 0.46) / 0.1) ** 2)) + 0.014 * Math.exp(-(((v - 0.72) / 0.06) ** 2)) + 0.01 * Math.exp(-(((u - 0.24) / 0.1) ** 2 + ((v - 0.4) / 0.1) ** 2)) + 0.01 * Math.exp(-(((u - 0.76) / 0.1) ** 2 + ((v - 0.4) / 0.1) ** 2)) });
      for (const s2 of [1, -1]) {
        decal(B, S, s2 * 24 * D2R, 88, [{ w: 0.05, h: 0.046, shape: 'disc', col: '#ffe26a', edge: '#23100c', lift: 0.008, inset: 0.8 }, { x: -s2 * 0.004, w: 0.018, h: 0.02, shape: 'round', col: '#23100c', edge: '#23100c', lift: 0.014 }]);
        B.band(S, [[s2 * 6 * D2R, 97, 0.006], [s2 * 22 * D2R, 108, 0.022], [s2 * 46 * D2R, 114, 0.004]], 0.02, '#23100c', { lift: 0.01, sub: 5 });
        for (const [a, up] of [[13, 1], [21, -1]]) { const p = S.point(s2 * a * D2R, up > 0 ? 53 : 57), n = S.normal(s2 * a * D2R, 55); B.cone(0.009, 0.042, 7, '#fffaf0', { bone: 'head', rot: up > 0 ? [0, 0, 0] : [PI, 0, 0], pos: [p.x - ctx.headW[0] + n.x * 0.012, p.y - ctx.headW[1] + up * 0.012, p.z - ctx.headW[2] + n.z * 0.012] }); }
      }
      B.band(S, [[-26 * D2R, 60, 0.006], [-10 * D2R, 53, 0.03], [10 * D2R, 53, 0.03], [26 * D2R, 60, 0.006]], 0.03, '#23100c', { lift: 0.006, sub: 5 });
      horn(B, ctx, [[0, 0.72, 0.98, 0.15], [0, 1.02, 1.06, 0.11], [0, 1.4, 0.98, 0.012]], '#ffe08a', '#fff6da', 'head', 9);
      B.band(headSurf(ctx, 1.12), [[-58 * D2R, 122], [0, 130], [58 * D2R, 122]], 0.05, '#23100c', { lift: 0.006, sub: 8 });
      strings(B, ctx, '#23100c');
    }),
  },
  body: {
    dopo: robe({ coat: '#9fdccb', coat2: '#83c8b6', coatLen: 0.76, coatFlare: 0.31, trim: '#ffffff', hem: '#5aa894', sash: '#2f6f62', sashLen: 0.46, pants: '#f2f0e6', sleeve: 'wide', cuff: '#ffffff' }),
    // 어사 도포: 빛바랜 도포에 덧댄 헝겊. 자락 안쪽과 끈만 비단이다
    eosa: (s) => {
      robe({ coat: '#b9c6cf', coat2: '#a3b2be', coatLen: 0.76, coatFlare: 0.31, trim: '#efe9da', hem: '#7f909e', sash: '#7a2f3c', sashLen: 0.5, pants: '#e6dfcf', sleeve: 'wide', cuff: '#efe9da' })(s);
      s.extras.push((B, ctx) => {
        const S = ctx.torso, K = ctx.coat, L = ctx.L, stitch = (w, h) => [[0, h * 0.5, w * 0.16, 0.0035], [0, -h * 0.5, w * 0.16, 0.0035], [w * 0.5, 0, 0.0035, h * 0.2], [-w * 0.5, 0, 0.0035, h * 0.2]].map(([x, y, a, b]) => ({ x, y, w: a, h: b, col: '#5a4a44', edge: '#5a4a44', lift: 0.0105 }));
        const cloth = (T, a, f, w, h, col, rot = 0) => decal(B, T, a * D2R, f, [{ w, h, col, edge: shade(col, -0.12), rot, lift: 0.006 }, ...stitch(w, h)], { bulge: 0.002 });
        cloth(S, 118, S.atY(L.yC - 0.02), 0.07, 0.06, '#8f7a5c', 0.1); cloth(S, 252, S.atY(L.yC + 0.03), 0.09, 0.07, '#7d8f7a', -0.08);
        if (K) { cloth(K, 62, 1.1, 0.085, 0.075, '#7d8f7a', -0.1); cloth(K, 128, 1.9, 0.1, 0.09, '#8f7a5c', 0.12); cloth(K, 292, 1.5, 0.1, 0.085, '#a86a5a', 0.06); }
      });
    },
    cheollik: (s) => {
      robe({ coat: '#c2342e', coat2: '#b02c28', coatLen: 0.6, coatFlare: 0.31, pleats: true, collar: 'round', trim: '#fbf5e8', hem: '#2b3f74', sash: '#2b3f74', sashLen: 0.4, pants: '#ece6d8', bracer: '#23222c', bracerTrim: GOLD })(s);
      s.extras.push((B, ctx) => { const S = ctx.torso; decal(B, S, 90 * D2R, S.atY(ctx.L.yC + 0.035), [{ w: 0.12, h: 0.12, col: '#2b3f74', edge: GOLD, inset: 0.86, lift: 0.011 }, ...tigerBadge()], { bulge: 0.002 }); });
    },
    night: (s) => {
      robe({ coat: '#2b2a36', coat2: '#23222d', coatLen: 0.16, coatFlare: 0.185, trim: '#15141c', hem: '#15141c', dongjeong: null, sash: '#8c1f2a', sashLen: 0.42, pants: '#24232e', bracer: '#15141c', bracerTrim: '#8c1f2a' })(s);
      s.extras.push((B, ctx) => {
        const S = ctx.torso, f = (y) => S.atY(y), L = ctx.L;
        B.band(S, [[130 * D2R, f(L.ySh + 0.01)], [100 * D2R, f(L.yC + 0.03)], [70 * D2R, f(L.yC - 0.06)], [45 * D2R, f(L.yW + 0.04)]], 0.026, '#4a4858', { lift: 0.014, sub: 6 });
        for (let i = 0; i < 4; i++) decal(B, S, (118 - i * 15) * D2R, f(L.yC + 0.066 - i * 0.034), [{ w: 0.016, h: 0.05, shape: 'leaf', col: '#c3cad4', edge: '#5a6270', rot: -0.6, lift: 0.019 }]);
        for (const [Ln] of SIDES) { const A = ctx.arms[Ln], y = L.ySh - 0.13; for (const dy of [0, 0.03]) B.band(A, ringPath(A, y + dy), 0.012, '#8c1f2a', { lift: 0.005 }); }
      });
    },
    maehwa: (s) => {
      robe({ coat: '#fbdce6', coat2: '#f6c9d8', coatLen: 0.72, trim: '#ffffff', hem: '#e07a9c', sash: '#c24a78', sashLen: 0.42, pants: '#fdf3f5', sleeve: 'wide', cuff: '#e07a9c' })(s);
      s.extras.push((B, ctx) => {
        const S = ctx.coat, T = ctx.torso, L = ctx.L;
        // 아랫단에서 뻗어 오르는 매화 가지
        for (const [a0, d] of [[118, 1], [22, -1], [205, 1], [300, -1]]) {
          const a = a0 * D2R;
          B.band(S, [[a, 0.7, 0.014], [a + d * 0.1, 1.8, 0.011], [a + d * 0.02, 3, 0.009], [a + d * 0.16, 4.4, 0.004]], 0.01, '#6a4434', { lift: 0.004, sub: 5 });
          B.band(S, [[a + d * 0.09, 1.9, 0.008], [a + d * 0.32, 2.7, 0.003]], 0.006, '#6a4434', { lift: 0.004, sub: 4 });
          for (const [da, f, r, c] of [[0.02, 1.1, 0.036, '#ffffff'], [0.16, 1.9, 0.044, '#f0688f'], [-0.06, 2.7, 0.032, '#f0688f'], [0.33, 2.75, 0.036, '#ffffff'], [0.14, 3.6, 0.036, '#f58fae'], [0.18, 4.5, 0.026, '#ffffff']]) decal(B, S, a + d * da, f, petals(r, c));
        }
        for (const [a, y, r, c] of [[128, 0.06, 0.036, '#f0688f'], [146, 0.03, 0.026, '#ffffff'], [40, -0.02, 0.03, '#f58fae']]) decal(B, T, a * D2R, T.atY(L.yC + y), petals(r, c));
        for (const [Ln, sx] of SIDES) for (const [a, y, r, c] of [[sx > 0 ? 20 : 160, 0.32, 0.034, '#f0688f'], [sx > 0 ? 50 : 130, 0.4, 0.028, '#ffffff'], [sx > 0 ? -20 : 200, 0.42, 0.034, '#f58fae']]) decal(B, ctx.arms[Ln], a * D2R, ctx.arms[Ln].atY(L.ySh - y), petals(r, c));
      });
    },
    snow: (s) => {
      robe({ coat: '#5f7fb0', coat2: '#4d6b9a', coatLen: 0.46, coatFlare: 0.28, trim: '#ffffff', hem: '#ffffff', sash: '#8a5a34', sashTails: 0, pants: '#d8dde8', bracer: '#5f7fb0', bracerTrim: '#ffffff', armW: 1.16 })(s);
      s.extras.push((B, ctx) => {
        const S = ctx.torso, C = ctx.coat, L = ctx.L, W = '#ffffff', W2 = '#dfe8f2';
        fur(B, S, [L.ySh + 0.004, L.ySh + 0.03, L.yN - 0.012], W, W2, { h: 0.056 });
        fur(B, C, [0.3, 0.9], W, W2, { f: true, h: 0.075, w: 0.04 });
        for (const [Ln] of SIDES) { const A = ctx.arms[Ln], y = L.ySh - ctx.d.upperArm - ctx.d.foreArm; fur(B, A, [y + 0.05, y + 0.026], W, W2, { rot: PI, w: 0.026, h: 0.046, tilt: 0.014 }); }
        for (const [a, f] of [[130, 3], [20, 2.6], [180, 2.4], [240, 3], [300, 2.6]]) snowflake(B, C, a * D2R, f, 0.04);
      });
    },
    saekdong: (s) => robe({ coat: '#f7cf4a', coat2: '#f2c238', coatSkirt: '#e8483f', coatLen: 0.3, coatFlare: 0.235, trim: '#d8302f', hem: '#2f6fd0', sash: '#2f6fd0', sashLen: 0.36, pants: '#f6f1e4', sleeve: 'striped', stripes: ['#e8483f', '#ffffff', '#3f7fdc', '#f7cf4a', '#4fae6a', '#f58fae', '#e8483f'] })(s),
    yongpo: (s) => {
      robe({ coat: '#c8262c', coat2: '#b81f26', coatLen: 0.74, coatFlare: 0.31, collar: 'round', trim: GOLD, hem: GOLD, sash: '#2a3f86', sashTails: 0, pants: '#f6efe0', sleeve: 'wide', cuff: GOLD })(s);
      s.extras.push((B, ctx) => {
        const T = ctx.torso, L = ctx.L, C = ctx.coat;
        for (const [a, r] of [[90, 0.076], [270, 0.07]]) decal(B, T, a * D2R, T.atY(L.yC + 0.045), dragonDisc(r), { bulge: 0.002 });
        for (const [Ln, sx] of SIDES) decal(B, ctx.arms[Ln], sx > 0 ? 0 : PI, ctx.arms[Ln].atY(L.ySh - 0.08), dragonDisc(0.05), { bulge: 0.002 });
        // 옥대
        const y = L.yW - 0.012;
        for (let i = 0; i < 9; i++) decal(B, T, (90 + (i - 4) * 20) * D2R, T.atY(y), [{ w: i === 4 ? 0.05 : 0.032, h: 0.034, col: '#9fe0b8', edge: GOLD, inset: 0.72, lift: 0.02 }]);
        // 아랫단의 물결과 구름
        for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU + 0.12; for (const [f, da, c] of [[2.1, 0.5, '#8fd8e0'], [1.6, 0, i % 2 ? '#3f86e0' : '#4fb0c8']]) decal(B, C, a + (da / 22) * TAU, f, [{ w: 0.085, h: 0.085, shape: 'disc', col: c, edge: GOLD, inset: 0.82, lift: 0.004 + (2.1 - f) * 0.004 + (i % 2) * 0.002 }, { w: 0.045, h: 0.045, shape: 'disc', col: '#eafcff', edge: c, inset: 0.6, lift: 0.0085 + (2.1 - f) * 0.004 + (i % 2) * 0.002 }]); }
        for (const a of [30, 130, 200, 260, 320]) decal(B, C, a * D2R, 3.4, [{ w: 0.05, h: 0.026, shape: 'disc', col: '#ffe9a0', edge: GOLD }, { x: 0.022, y: 0.01, w: 0.036, h: 0.03, shape: 'disc', col: '#ffe9a0', edge: GOLD, lift: 0.006 }, { x: -0.022, y: -0.006, w: 0.04, h: 0.02, shape: 'disc', col: '#ffe9a0', edge: GOLD, lift: 0.005 }]);
      });
    },
  },
  back: {
    // 지게: 가지 뻗은 두 다리와 가로대 사이에 나무와 봇짐을 얹고 작대기를 꽂았다
    jige: (s) => s.extras.push((B, ctx) => {
      const W = '#8f6238', L = '#b98a56', o = { bone: 'chest' };
      for (const sx of [1, -1]) {
        B.sweep([[0.1, 0.3, -0.17, 0.016], [0.13, 0.05, -0.2, 0.02], [0.17, -0.26, -0.21, 0.021], [0.21, -0.55, -0.2, 0.017]].map(([x, y, z, r]) => ({ p: [sx * x, y, z], rx: r, rz: r, col: W })), { seg: 7, ...o, capStart: 'round', capEnd: 'round' });
        B.sweep([[0.155, -0.16, -0.21, 0.018], [0.16, -0.13, -0.33, 0.015], [0.165, -0.06, -0.45, 0.011]].map(([x, y, z, r]) => ({ p: [sx * x, y, z], rx: r, rz: r, col: W })), { seg: 6, ...o, capEnd: 'round' });
      }
      for (const [y, w] of [[0.2, 0.25], [0.02, 0.29], [-0.32, 0.37]]) B.box(w, 0.022, 0.016, L, { ...o, pos: [0, y, y < -0.2 ? -0.21 : -0.19] });
      B.box(0.2, 0.3, 0.02, '#e2c888', { ...o, pos: [0, 0.03, -0.178] });
      // 짐: 마른 가지 단과 쪽빛 봇짐
      for (let i = 0; i < 9; i++) { const y = -0.09 + Math.floor(i / 3) * 0.055, z = -0.26 - (i % 3) * 0.055 + (Math.floor(i / 3) % 2) * 0.02; B.cyl(0.026, 0.028, 0.4 + (i % 4) * 0.03, 7, i % 2 ? '#7a5030' : '#94663e', { ...o, rot: [0, 0.06 * ((i % 3) - 1), PI / 2], pos: [((i % 2) - 0.5) * 0.03, y, z] }); }
      for (const x of [-0.1, 0.1]) B.box(0.014, 0.2, 0.2, '#d9bd7c', { ...o, pos: [x, -0.035, -0.31] });
      B.orb(0.115, '#3f6fb4', { ...o, pos: [0, 0.155, -0.3], scale: [1.15, 0.82, 0.95] }, 14, 10); for (const sx of [1, -1]) B.orb(0.036, '#5b8ad0', { ...o, pos: [sx * 0.05, 0.255, -0.3], scale: [1.3, 0.7, 0.6], rot: [0, 0, sx * 0.4] }, 8, 6);
      B.rod(0.011, 0.012, -0.44, 0.42, 7, L, { ...o, pos: [0.235, -0.12, -0.3], rot: [PI / 2 + 0.1, 0, 0.12] });
      strap(B, ctx, '#d9bd7c');
    }),
    pack: (s) => s.extras.push((B, ctx) => {
      B.orb(0.155, '#3f6fb4', { bone: 'chest', pos: [0, 0.0, -0.21], scale: [1.12, 0.94, 0.74] }, 16, 11);
      for (const sx of [1, -1]) B.sweep([[0, 0.03, 0.02], [0.04, 0.075, 0.03], [0.085, 0.09, 0.02], [0.12, 0.075, 0.006]].map(([x, z, r]) => ({ p: [sx * x, 0.035 + x * 0.4, -0.27 - z], rx: r, rz: r * 0.6, col: '#5b8ad0' })), { seg: 7, bone: 'chest', ref: [0, 1, 0], capStart: 'round', capEnd: 'round' });
      B.orb(0.026, '#2f5690', { bone: 'chest', pos: [0, 0.03, -0.325] }, 8, 6);
      // 둘둘 만 돗자리
      B.cyl(0.05, 0.05, 0.44, 14, '#d9bd7c', { bone: 'chest', rot: [0, 0, PI / 2], pos: [0, 0.165, -0.185] });
      for (const x of [-0.13, 0.13]) B.cyl(0.0535, 0.0535, 0.018, 14, '#a83a2c', { bone: 'chest', rot: [0, 0, PI / 2], pos: [x, 0.165, -0.185] });
      for (const x of [-0.221, 0.221]) B.cyl(0.03, 0.03, 0.004, 12, '#a98a4e', { bone: 'chest', rot: [0, 0, PI / 2], pos: [x, 0.165, -0.185] });
      strap(B, ctx, '#f3ecd8');
    }),
    cape: (s) => { s.cape = { color: '#d23a32', color2: '#9c2226', len: 0.86, hem: GOLD, w1: 0.23 }; s.extras.push((B, ctx) => { const S = ctx.torso, L = ctx.L; B.band(S, Array.from({ length: 10 }, (_, i) => [(160 + (i / 9) * 220) * D2R, S.atY(L.ySh + 0.022)]), 0.045, '#d23a32', { lift: 0.014 }); for (const a of [142, 38]) { const p = S.point(a * D2R, S.atY(L.ySh - 0.004)); B.orb(0.02, GOLD, { bone: 'chest', pos: [p.x, p.y - L.yC, p.z + 0.012], scale: [1, 1, 0.6] }, 10, 8); } const p = S.point(PI / 2, S.atY(L.ySh - 0.03)); B.tube([0.08, L.ySh - L.yC - 0.004, p.z - 0.008], [0, L.ySh - L.yC - 0.024, p.z + 0.014], 0.005, 0.005, 6, GOLD, { bone: 'chest' }); B.tube([-0.08, L.ySh - L.yC - 0.004, p.z - 0.008], [0, L.ySh - L.yC - 0.024, p.z + 0.014], 0.005, 0.005, 6, GOLD, { bone: 'chest' }); }); },
    kite: (s) => {
      s.rigs.push((d) => ({ bones: ['L', 'R'].map((n, i) => ['kite' + n, 'chest', i ? -0.12 : 0.12, -0.2, -0.17]), dangles: ['L', 'R'].map((n, i) => ({ name: 'kite' + n, rest: [i ? -0.12 : 0.12, -0.85, -0.5], grav: 1, hold: 0.35, drag: 0.2, k: 45, damp: 3.6, max: 1.7, sway: 0.12, limit: (v) => { if (v.z > -0.16) v.z = -0.16; } })) }));
      s.extras.push((B, ctx) => {
        const o = { bone: 'chest', rot: [0.1, 0, 0] }, z = -0.165, Z = (y) => z - y * 0.1;
        B.box(0.42, 0.5, 0.008, '#fbf6ea', { ...o, pos: [0, 0.05, Z(0.05)] });
        for (const [y, c] of [[0.255, '#d8302f'], [-0.165, '#2f5fc4']]) B.box(0.43, 0.08, 0.011, c, { ...o, pos: [0, y, Z(y)] });
        for (const dz of [-0.008, 0.007]) { B.cyl(0.092, 0.092, 0.006, 26, '#d8302f', { bone: 'chest', rot: [PI / 2 + 0.1, 0, 0], pos: [0, 0.05, Z(0.05) + dz] }); }
        for (const [x, c, r] of [[0.044, '#d8302f', 0.047], [-0.044, '#2f5fc4', 0.047]]) for (const dz of [-0.013, 0.012]) B.cyl(r, r, 0.004, 18, c, { bone: 'chest', rot: [PI / 2 + 0.1, 0, 0], pos: [x, 0.05, Z(0.05) + dz] });
        // 태극의 푸른 아래 절반
        for (const dz of [-0.0115, 0.0105]) B.add(new THREE.CylinderGeometry(0.0925, 0.0925, 0.004, 20, 1, false, PI / 2, PI), '#2f5fc4', { bone: 'chest', rot: [PI / 2 + 0.1, 0, 0], pos: [0, 0.05, Z(0.05) + dz], scale: [1, 1, 1] });
        for (const x of [-0.206, 0, 0.206]) B.beam([x, -0.21, Z(-0.21) + 0.008], [x, 0.31, Z(0.31) + 0.008], 0.008, 0.008, '#b98a4e', { bone: 'chest' });
        for (const [n, c, l] of [['L', '#d8302f', 0.62], ['R', '#2f5fc4', 0.54]]) { const q = [n === 'L' ? 0.12 : -0.12, -0.85, -0.5], m = Math.hypot(...q); B.sweep([0, 0.25, 0.5, 0.75, 1].map((t) => ({ p: [q[0] / m * l * t + Math.sin(t * 9) * 0.012, q[1] / m * l * t, q[2] / m * l * t], rx: 0.02 - t * 0.008, rz: 0.004, col: mix(c, '#fbf6ea', t * 0.5) })), { seg: 6, bone: 'kite' + n, ref: [0, 0.4, -1], capEnd: 'flat', capStart: 'round' }); }
        strap(B, ctx, '#c9a06a', 0.012);
        void ctx;
      });
    },
    flag: (s) => {
      const q = (sx) => [sx * 0.62, -0.3, -0.72];
      s.rigs.push(() => ({ bones: SIDES.map(([n, sx]) => ['flag' + n, 'chest', sx * 0.262, 0.7, -0.2]), dangles: SIDES.map(([n, sx]) => ({ name: 'flag' + n, rest: q(sx), grav: 0.6, hold: 0.8, drag: 0.16, k: 42, damp: 3.4, max: 1.3, sway: 0.16, limit: (v) => { if (v.z > -0.08) v.z = -0.08; if (v.x * sx < -0.1) v.x = -0.1 * sx; } })) }));
      s.extras.push((B, ctx) => {
        for (const [n, sx] of SIDES) {
          B.tube([sx * 0.02, -0.2, -0.125], [sx * 0.29, 0.79, -0.206], 0.01, 0.008, 8, '#5c2224', { bone: 'chest' });
          B.cone(0.018, 0.075, 8, GOLD, { bone: 'chest', rot: [0, 0, -sx * 0.27], pos: [sx * 0.3, 0.825, -0.208] });
          B.orb(0.02, '#d8302f', { bone: 'chest', pos: [sx * 0.287, 0.78, -0.206] }, 8, 6);
          const d = q(sx), m = Math.hypot(...d), L = 0.44, P = (t, h) => ({ p: [d[0] / m * L * t, d[1] / m * L * t - h, d[2] / m * L * t], rx: 0.004 });
          B.sweep([0, 0.2, 0.45, 0.7, 0.9, 1].map((t, i) => ({ ...P(t, 0.13 * (1 - t) * 0 + 0.0), rz: 0.15 * (1 - t) + 0.004, col: i % 2 ? '#e8483a' : '#d8302f' })), { seg: 8, bone: 'flag' + n, ref: [0, 1, 0], capStart: 'flat', capEnd: 'flat' });
          B.sweep([0.06, 0.2, 0.45, 0.62].map((t) => ({ ...P(t, 0), rx: 0.0055, rz: 0.075 * (1 - t), col: GOLD })), { seg: 8, bone: 'flag' + n, ref: [0, 1, 0], capStart: 'flat', capEnd: 'flat' });
        }
        B.cyl(0.05, 0.036, 0.1, 10, '#7a4a28', { bone: 'chest', rot: [0.1, 0, 0], pos: [0, -0.16, -0.13] });
        strap(B, ctx, '#7a4a28', 0.018);
      });
    },
    tiger: (s) => {
      s.cape = { color: TIGER, color2: '#ffb347', len: 0.84, w1: 0.24, hem: IVORY };
      // 양옆에서 등줄기로 모이는 줄무늬
      s.extras.push((B, ctx) => {
        const S = ctx.cape, n = S.n - 1;
        for (let i = 0; i < 9; i++) for (const sx of [1, -1]) {
          const f = n * (0.16 + i * 0.079), w = 0.052 + i * 0.0045, k = i % 3 === 1 ? 0.72 : 1;
          decal(B, S, PI / 2 + sx * (k < 1 ? 0.62 : 0.98), f + (sx > 0 ? 0.1 : 0), [{ w: 0.021, h: w * 1.75 * k, shape: 'leaf', rot: sx * (1.92 + (i % 2) * 0.14), col: INK, lift: 0.0035 }]);
        }
        for (let i = 0; i < 6; i++) decal(B, S, PI / 2, n * (0.2 + i * 0.12), [{ w: 0.02, h: 0.055, shape: 'leaf', rot: PI, col: '#c86f1c', lift: 0.003 }]);
      });
      s.extras.push((B, ctx) => { const S = ctx.torso, L = ctx.L; fur(B, S, [L.ySh - 0.02, L.ySh + 0.012, L.ySh + 0.034], TIGER, IVORY, { h: 0.075 }); const p = S.point(PI / 2, S.atY(L.ySh - 0.05)); for (const sx of [1, -1]) B.orb(0.034, TIGER, { bone: 'chest', pos: [sx * 0.03, L.ySh - L.yC - 0.056, p.z + 0.018], scale: [1, 0.8, 0.7] }, 10, 7); for (const sx of [1, -1]) for (const x of [0.016, 0.032, 0.046]) B.cone(0.006, 0.026, 5, '#fffaf0', { bone: 'chest', rot: [PI - 0.3, 0, 0], pos: [sx * x, L.ySh - L.yC - 0.086, p.z + 0.03] }); });
    },
    // 혼불 한 쌍: 어깨 곁에 떠서 따라다니는 작은 불. 얼굴이 있다
    wisp: (s) => {
      const F = [[0.004, -0.062], [0.034, -0.05], [0.052, -0.02], [0.053, 0.012], [0.041, 0.048], [0.022, 0.086], [0.006, 0.126], [0.001, 0.14]], C2 = { R: ['#5fd0ff', '#dffbff', '#a8f0ff'], L: ['#8f7bff', '#efe6ff', '#cbbcff'] };
      s.rigs.push(() => ({ bones: SIDES.map(([n, sx]) => ['wisp' + n, 'chest', sx * 0.37, sx > 0 ? 0.17 : 0.31, -0.13]), dangles: SIDES.map(([n, sx]) => ({ name: 'wisp' + n, rest: [sx * 0.06, 0.42, -0.08], grav: 0.02, hold: 0.7, drag: 0.16, k: 26, damp: 3, max: 0.9, sway: 0.5 })) }));
      s.extras.push((B) => { for (const [n, sx] of SIDES) { const b = 'wisp' + n, k = sx > 0 ? 1 : 0.8, [c] = C2[n]; B.lathe(F.map(([r, y]) => [r * k, y * k]), 14, c, { bone: b }); for (const ex of [1, -1]) B.orb(0.0085 * k, '#1c2a4a', { bone: b, pos: [ex * 0.018 * k, 0.004, 0.049 * k], scale: [1, 1.35, 0.6] }, 7, 5); } });
      s.glow.push((G) => { for (const [n, sx] of SIDES) { const b = 'wisp' + n, k = sx > 0 ? 1 : 0.8, [, hi, mid] = C2[n]; G.lathe(F.map(([r, y]) => [r * k * 0.66, y * k * 0.6 - 0.012]), 12, hi, { bone: b, pos: [0, 0, 0.026 * k] }); for (const [x, y, r] of [[0.062, 0.05, 0.011], [-0.058, 0.09, 0.008], [0.03, 0.17, 0.007]]) G.orb(r * k, mid, { bone: b, pos: [x * k, y * k, 0] }, 7, 5); } });
    },
    // 쇠동이 포대기: 조각보에 싸여 등에 업힌 아기 불가사리. 어깨 너머로 코를 내밀고 졸다 깨다 한다
    soedong: (s) => {
      s.rigs.push(() => ({ bones: [['calfH', 'chest', 0.02, 0.2, -0.235], ['calfN', 'calfH', 0.0, -0.022, 0.085]], dangles: [{ name: 'calfN', rest: [0.35, -0.75, 0.5], grav: 0.5, hold: 0.9, drag: 0.08, k: 30, damp: 3, max: 0.8, sway: 0.22 }] }));
      s.extras.push((B, ctx) => {
        // 업힌 몸을 감싼 천 조각들
        const at = (a, v) => { const q = Math.pow(Math.sin(PI * (0.16 + v * 0.72)), 0.62), r = 0.16 * q; return [Math.sin(a) * r * 1.02, -0.215 + v * 0.36, -0.215 - Math.cos(a) * r * 0.86]; };
        B.orb(0.142, '#6d78b0', { bone: 'chest', pos: [0, -0.04, -0.215], scale: [1, 1.15, 0.84] }, 14, 10);
        for (let r = 0; r < 5; r++) for (let i = 0; i < 9; i++) { const a0 = -2.1 + i * 0.467, a1 = a0 + 0.45, v0 = r / 5 + 0.004, v1 = (r + 1) / 5 - 0.012; B.sweep([v0, (v0 + v1) / 2, v1].map((v) => { const p0 = at(a0, v), p1 = at(a1, v), m = [(p0[0] + p1[0]) / 2, p0[1], (p0[2] + p1[2]) / 2]; return { p: m, rx: Math.hypot(p1[0] - p0[0], p1[2] - p0[2]) / 2 + 0.001, rz: 0.008, col: PATCH[(r * 2 + i * 5) % PATCH.length] }; }), { seg: 6, bone: 'chest', ref: [Math.sin((a0 + a1) / 2), 0, -Math.cos((a0 + a1) / 2)], capStart: 'flat', capEnd: 'flat' }); }
        B.band(ctx.torso, ringPath(ctx.torso, ctx.L.yC - 0.03), 0.034, '#ef7f9c', { lift: 0.02 }); strap(B, ctx, '#ef7f9c', 0.03);
        // 머리
        const b = 'calfH', C1 = '#95a3d6', C2 = '#626da6';
        B.orb(0.112, C1, { bone: b, pos: [0, 0, 0], scale: [1.06, 0.98, 0.96] }, 18, 13);
        for (const x of [1, -1]) {
          B.orb(0.062, C1, { bone: b, pos: [x * 0.052, -0.034, 0.05], scale: [1, 0.86, 0.9] }, 12, 8);
          B.orb(0.054, C2, { bone: b, pos: [x * 0.126, 0.05, -0.012], rot: [0, x * 0.5, -x * 0.6], scale: [1, 1.1, 0.34] }, 14, 9); B.orb(0.04, '#f39ab0', { bone: b, pos: [x * 0.13, 0.05, 0.002], rot: [0, x * 0.5, -x * 0.6], scale: [1, 1.1, 0.32] }, 12, 8);
          B.orb(0.0235, '#fffdf6', { bone: b, pos: [x * 0.05, 0.022, 0.09], rot: [0, x * 0.5, 0], scale: [1, 1.12, 0.5] }, 12, 8); B.orb(0.0185, '#4a4e9a', { bone: b, pos: [x * 0.051, 0.021, 0.0965], rot: [0, x * 0.5, 0], scale: [1, 1.12, 0.42] }, 12, 8); B.orb(0.0105, '#141630', { bone: b, pos: [x * 0.052, 0.021, 0.102], rot: [0, x * 0.5, 0], scale: [1, 1.12, 0.4] }, 10, 7); B.orb(0.005, '#ffffff', { bone: b, pos: [x * 0.052 + 0.007, 0.031, 0.1055] }, 6, 5);
          B.orb(0.014, '#ef9fb8', { bone: b, pos: [x * 0.083, -0.02, 0.078], scale: [1, 0.7, 0.6] }, 8, 6);
          B.cone(0.0085, 0.034, 6, IVORY, { bone: b, rot: [1.9, 0, 0], pos: [x * 0.038, -0.066, 0.1] });
          B.orb(0.036, C1, { bone: 'chest', pos: [x * 0.092, 0.128, -0.155], scale: [1, 0.8, 1.1] }, 10, 7); for (const q of [-0.014, 0, 0.014]) B.orb(0.0075, IVORY, { bone: 'chest', pos: [x * 0.092 + q, 0.124, -0.118] }, 6, 5);
        }
        for (const [z, y, l] of [[0.05, 0.095, 0.045], [0.014, 0.106, 0.058], [-0.026, 0.104, 0.06], [-0.062, 0.088, 0.055]]) for (const x of [0, 0.045, -0.045]) B.cone(x ? 0.0095 : 0.0115, x ? l * 0.8 : l, 5, x ? '#5a659c' : '#46507e', { bone: b, rot: [-(0.05 - z) * 6, 0, -x * 8], pos: [x, y - Math.abs(x) * 0.28 + l * 0.35, z - l * 0.1] });
        B.sweep([[0, 0, -0.01, 0.036], [0.028, -0.052, 0.03, 0.029], [0.052, -0.1, 0.055, 0.0235], [0.068, -0.13, 0.08, 0.0245]].map(([x, y, z, r], i) => ({ p: [x, y, z], r, col: C1 })), { seg: 10, bone: 'calfN', ref: [0, 0, 1], capStart: 'round', capEnd: 'round' });
        B.orb(0.0225, '#f39ab0', { bone: 'calfN', pos: [0.071, -0.136, 0.086] }, 10, 7);
      });
    },
    wings: (s) => {
      const rest = (sx) => [sx * 0.86, 0.24, -0.46];
      s.rigs.push(() => ({ bones: SIDES.map(([n, sx]) => ['wing' + n, 'chest', sx * 0.03, 0.06, -0.115]), dangles: SIDES.map(([n, sx]) => ({ name: 'wing' + n, rest: rest(sx), grav: 0.12, hold: 1.2, drag: 0.075, k: 46, damp: 4, max: 0.85, sway: 0.3, limit: (v) => { if (v.z > -0.3) v.z = -0.3; if (v.x * sx < 0.35) v.x = 0.35 * sx; } })) }));
      s.extras.push((B) => { for (const [n, sx] of SIDES) for (const W of WING) wing(B, 'wing' + n, sx, W); });
      s.glow.push((G) => { for (const [n, sx] of SIDES) for (const W of WING) { wing(G, 'wing' + n, sx, W, true); wingVeins(G, 'wing' + n, sx, W); } });
    },
  },
  feet: {
    jipsin: { set: { boots: '#fbf8ee', sole: '#d9bd7c' }, fn: eachFoot((B, ctx, S, ft, sx, a) => { B.sweep([[-0.06, 0.036], [0.0, 0.05], [0.07, 0.054], [0.14, 0.046], [0.185, 0.02]].map(([z, r]) => ({ p: [0, a + 0.012, z], rx: r, rz: 0.012, col: '#cfae68' })), { seg: 10, bone: ft, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' }); for (let i = 0; i < 5; i++) for (const s2 of [1, -1]) B.tube([s2 * 0.047, a + 0.016, 0.01 + i * 0.026], [s2 * 0.018, a + 0.066 - i * 0.004, 0.05 + i * 0.02], 0.004, 0.004, 5, '#b08a44', { bone: ft }); B.tube([0.03, a + 0.064, 0.05], [-0.03, a + 0.064, 0.05], 0.005, 0.005, 6, '#d8402f', { bone: ft }); }) },
    kkotsin: { set: { boots: '#fbf8ee', sole: '#e0527a' }, fn: eachFoot((B, ctx, S, ft, sx, a) => { B.sweep([[-0.066, 0.036, 0.028], [-0.02, 0.046, 0.032], [0.05, 0.05, 0.03], [0.12, 0.047, 0.028], [0.17, 0.03, 0.022], [0.2, 0.012, 0.012]].map(([z, r, h], i) => ({ p: [0, a + 0.02 + (i > 3 ? (i - 3) * 0.012 : 0), z], rx: r, rz: h, col: i > 2 ? '#ff7a9c' : '#e8486e' })), { seg: 12, bone: ft, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' }); flowerAt(B, [0, a + 0.066, 0.145], 0.022, '#ffffff', ft, [-1.1, 0, 0]); for (const s2 of [1, -1]) flowerAt(B, [s2 * 0.05, a + 0.034, 0.05], 0.016, '#ffd45a', ft, [0, s2 * 1.4, 0]); }) },
    mokhwa: { set: { boots: '#25242e', bootTop: 0.33, sole: '#25242e' }, fn: eachFoot((B, ctx, S, ft, sx, a) => { const yk = shin(ctx); B.band(S, ringPath(S, yk - 0.03), 0.016, '#c8302c', { lift: 0.006 }); B.band(S, [[90 * D2R, S.atY(yk - 0.03)], [90 * D2R, S.atY(ctx.d.ankle + 0.07)]], 0.008, '#c8302c', { lift: 0.005, sub: 6 }); B.sweep([[-0.066, 0.04], [0.0, 0.05], [0.08, 0.055], [0.15, 0.044], [0.19, 0.018]].map(([z, r]) => ({ p: [0, a + 0.012, z], rx: r, rz: 0.013, col: '#fbf5e8' })), { seg: 10, bone: ft, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' }); }) },
    cloud: { set: { boots: '#eaf4ff', bootTop: 0.2, sole: '#ffffff' }, fn: eachFoot((B, ctx, S, ft, sx, a) => { const c = ['#ffffff', '#dcecff', '#ffffff', '#cfe4ff']; [[0.05, 0.03, -0.05, 0.034], [-0.05, 0.03, -0.05, 0.034], [0, 0.034, -0.095, 0.042], [0.056, 0.026, 0.02, 0.028], [-0.056, 0.026, 0.02, 0.028], [0.034, 0.05, -0.085, 0.028], [-0.034, 0.05, -0.085, 0.028]].forEach(([x, y, z, r], i) => B.orb(r, c[i % 4], { bone: ft, pos: [x, a + y, z] }, 10, 8)); for (const s2 of [1, -1]) B.add(new THREE.TorusGeometry(0.02, 0.007, 7, 16, PI * 1.6), '#8fc4f5', { bone: ft, rot: [0, s2 * 1.35, 0], pos: [s2 * 0.05, a + 0.062, 0.06] }); B.sweep([[0.034, 0.12, 0.028], [0.044, 0.17, 0.02], [0.078, 0.196, 0.012], [0.09, 0.172, 0.004]].map(([y, z, r]) => ({ p: [0, a + y, z], r, col: '#8fc4f5' })), { seg: 8, bone: ft, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' }); B.band(S, ringPath(S, ctx.d.ankle + 0.2), 0.03, '#8fc4f5', { lift: 0.007 }); }) },
  },
  acc: {
    pouch(B) { cord(B, 0, -0.04, '#f7cf4a'); orbC(B, 0.044, '#d8302f', 0, -0.092, [1.05, 1, 0.55]); B.lathe([[0.02, 0], [0.03, 0.018], [0.034, 0.03]], 12, '#e8483f', { bone: 'charm', pos: [0, -0.058, 0.014], scale: [1, 1, 0.6] }); for (const sx of [1, -1]) tasselAt(B, sx * 0.026, -0.056, '#f7cf4a', 0.085, 0.034); orbC(B, 0.017, '#f7cf4a', 0, -0.092, [1, 1, 0.35], 0.034); },
    gourd(B) { cord(B, 0, -0.03, '#d8302f'); orbC(B, 0.024, '#c98a3e', 0, -0.054, [1, 1, 1], 0.02); orbC(B, 0.04, '#d89a4a', 0, -0.104, [1, 1, 0.95], 0.022); B.cyl(0.008, 0.01, 0.02, 8, '#7a4a28', { bone: 'charm', pos: [0, -0.026, 0.02] }); B.add(new THREE.TorusGeometry(0.02, 0.006, 6, 16), '#d8302f', { bone: 'charm', rot: [PI / 2, 0, 0], pos: [0, -0.073, 0.021] }); tasselAt(B, 0.02, -0.075, '#d8302f', 0.07, 0.044); },
    // 마패: 말 세 마리를 돋을새김한 둥근 구리패
    mapae(B) {
      cord(B, 0, -0.045, '#7a2f3c', 0.0045); knot(B, -0.022, '#7a2f3c', 1.3);
      B.lathe([[0, -0.007], [0.05, -0.007], [0.054, -0.003], [0.054, 0.003], [0.05, 0.007], [0.043, 0.007], [0.041, 0.004], [0, 0.004]], 28, '#c98a4a', { bone: 'charm', rot: [PI / 2, 0, 0], pos: [0, -0.1, 0.018] });
      B.add(new THREE.TorusGeometry(0.009, 0.004, 6, 14), '#a86a34', { bone: 'charm', pos: [0, -0.044, 0.018] });
      for (const [x, y] of [[0, -0.078], [-0.017, -0.108], [0.018, -0.112]]) {
        const o = (r, dx, dy, sc) => B.orb(r, '#f0c07a', { bone: 'charm', pos: [x + dx, y + dy, 0.0225], scale: sc }, 8, 6);
        o(0.009, 0, 0, [1.25, 0.72, 0.35]); o(0.005, 0.0105, 0.0065, [0.8, 1.3, 0.4]); o(0.004, 0.0145, 0.0105, [1.3, 0.7, 0.4]); for (const lx of [-0.008, -0.004, 0.005, 0.009]) o(0.0032, lx, -0.0085, [0.5, 1.7, 0.4]); o(0.0036, -0.0125, 0, [0.7, 1.5, 0.4]);
      }
      tasselAt(B, 0, -0.15, '#7a2f3c', 0.07);
    },
    bell(B) { cord(B, 0, -0.04, '#3f74c8'); knot(B, -0.024, '#3f74c8', 1.2); for (const [x, y, r] of [[-0.028, -0.066, 0.022], [0.028, -0.066, 0.022], [0, -0.096, 0.026]]) { B.tube([0, -0.036, 0.014], [x, y + r * 0.8, 0.016], 0.003, 0.003, 5, '#3f74c8', { bone: 'charm' }); orbC(B, r, '#dfe8f2', x, y, [1, 1, 1], 0.018); B.box(r * 1.5, 0.004, 0.006, '#4a5468', { bone: 'charm', pos: [x, y - r * 0.35, 0.018 + r * 0.86] }); } tasselAt(B, 0, -0.124, '#3f74c8', 0.07); },
    coins(B) { cord(B, 0, -0.17, '#d8302f', 0.0045); knot(B, -0.02, '#d8302f', 1.2); [-0.05, -0.088, -0.126].forEach((y, i) => { B.lathe([[0.01, -0.004], [0.03, -0.004], [0.032, 0], [0.03, 0.004], [0.01, 0.004]], 18, i % 2 ? '#d9a84a' : '#e8bd5a', { bone: 'charm', rot: [PI / 2, 0, i % 2 ? 0.2 : -0.2], pos: [i % 2 ? 0.006 : -0.004, y, 0.016] }); }); tasselAt(B, 0, -0.166, '#d8302f', 0.06); },
  },
};
const tigerBadge = () => [{ w: 0.066, h: 0.036, y: -0.008, shape: 'disc', col: TIGER, edge: INK, lift: 0.013 }, { x: 0.03, y: 0.016, w: 0.036, h: 0.034, shape: 'disc', col: TIGER, edge: INK, lift: 0.015 }, { x: -0.034, y: 0.012, w: 0.012, h: 0.04, shape: 'leaf', rot: 0.5, col: TIGER, edge: INK, lift: 0.013 }, ...[-0.018, -0.004, 0.01].map((x) => ({ x, y: 0, w: 0.006, h: 0.02, shape: 'leaf', col: INK, edge: INK, lift: 0.0165 })), ...[-0.02, 0.018].map((x) => ({ x, y: -0.032, w: 0.012, h: 0.022, col: TIGER, edge: INK, lift: 0.012 }))];
const dragonDisc = (r) => {
  const out = [{ w: r * 2, h: r * 2, shape: 'disc', col: '#a81a22', edge: GOLD, inset: 0.87, lift: 0.01 }], n = 11;
  for (let i = 0; i < n; i++) { const t = i / (n - 1), a = 0.4 + t * 5.2, q = r * (0.62 - t * 0.3); out.push({ x: Math.cos(a) * q, y: Math.sin(a) * q, w: r * lerp(0.42, 0.14, t), h: r * lerp(0.42, 0.14, t), shape: 'round', col: '#ffe08a', edge: '#c8902a', lift: 0.0125 + (i % 2) * 0.001 }); }
  out.push({ x: r * 0.02, y: r * 0.02, w: r * 0.3, h: r * 0.3, shape: 'round', col: '#7fe0d0', edge: GOLD, lift: 0.014 });
  for (const s of [1, -1]) out.push({ x: r * 0.62 + s * r * 0.06, y: r * 0.5, w: r * 0.1, h: r * 0.34, shape: 'leaf', rot: -s * 0.5 + PI, col: '#ffe08a', edge: '#c8902a', lift: 0.0135 });
  return out;
};
const snowflake = (B, S, a, f, r) => decal(B, S, a, f, [0, 1, 2].map((i) => ({ w: r * 0.16, h: r * 2, rot: (i / 3) * PI, col: '#ffffff', edge: '#ffffff', lift: 0.004 + i * 0.0005 })));

const { nambawi, bomnal, dongjang, baeja, jangsan, seolpi } = COSTUME.winter;
Object.assign(COSTUME.head, { nambawi, bomnal, dongjang }); COSTUME.body.baeja = baeja; COSTUME.back.jangsan = jangsan; COSTUME.feet.seolpi = seolpi;
// ---- 비무 대회에서 받는 세 벌: 옛날 무과에 붙은 이가 거리를 돌 때의 차림
// 어사화 복두: 두 단 진 검은 복두에 종이꽃을 단 긴 대오리 두 가닥이 머리 위로 휘어 넘어온다
COSTUME.head.eosahwa = (s) => {
  s.cover = 'helm';
  s.rigs.push((d, L) => ({ bones: [['eosa', 'head', 0, L.hc[1] + d.headR * 1.05, L.hc[2] - d.headR * 1.02]], dangles: [{ name: 'eosa', rest: [0, 1, 0.16], grav: 0, hold: 1.4, drag: 0.05, k: 34, damp: 2.6, max: 0.4, sway: 0.08 }] }));
  s.extras.push((B, ctx) => {
    const c = '#22212b', c2 = '#3a3846', R = ctx.d.headR;
    dome(B, ctx, [[1.21, -0.02], [1.24, 0.2], [1.2, 0.62], [1.12, 0.82], [0.9, 0.9], [0, 0.94]], c);
    // 뒤쪽의 높은 단: 모가 둥근 네모
    const at = (x, y, z) => headAt(ctx, x, y, z);
    B.sweep([[0.5, 0.92, 0.86], [0.86, 0.9, 0.86], [1.18, 0.86, 0.82], [1.34, 0.74, 0.7], [1.38, 0.5, 0.48]].map(([y, w, q]) => ({ p: at(0, y, -0.36), rx: w * R, rz: q * R * 0.78, col: y > 1.2 ? c2 : c })), { seg: 20, bone: 'head', ref: [0, 0, 1], shape: (a) => 1 / (Math.abs(Math.cos(a)) ** 3.4 + Math.abs(Math.sin(a)) ** 3.4) ** (1 / 3.4), capStart: 'flat', capEnd: 'round' });
    rim(B, ctx, '#15141c', 1.26, -0.05, 0.12);
    B.band(headSurf(ctx, 1.27), Array.from({ length: 25 }, (_, i) => [(i / 24) * TAU, 124]), 0.012, GOLD, { lift: 0.004, sub: 1 });
    // 뒤로 뻗은 두 뿔
    for (const sx of [1, -1]) B.sweep([[0.3, 0.42, -1.2, 0.05], [0.95, 0.5, -1.36, 0.1], [1.6, 0.44, -1.34, 0.12], [1.98, 0.36, -1.26, 0.04]].map(([x, y, z, w]) => ({ p: at(sx * x, y, z), rx: w * R * 1.25, rz: 0.0045, col: c2 })), { seg: 8, bone: 'head', ref: [0, 1, 0], capStart: 'round', capEnd: 'round' });
    // 꽃줄기 두 가닥과 종이꽃
    const COL = ['#f04a5e', '#ffd84a', '#5a86f0', '#ff9ac0', '#f7f4ff', '#b06ae8'];
    SIDES.forEach(([, sx], k) => {
      const P = (t) => { const a = -0.62 + t * 2.5, q = 1.62 + 0.2 * Math.sin(t * PI); return [sx * (0.05 + t * 0.52 + 0.1 * Math.sin(t * PI)) * R, (Math.cos(a) * q - 0.72) * R, (0.62 + Math.sin(a) * q) * R]; }, n = 14;
      B.sweep(Array.from({ length: n + 1 }, (_, i) => ({ p: P(i / n), r: lerp(0.0052, 0.0026, i / n), col: '#4f9a48' })), { seg: 5, bone: 'eosa', ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
      for (let i = 0; i < 9; i++) {
        const t = 0.2 + i * 0.094, p = P(t), d = (i % 2 ? 1 : -1) * 0.018, r = 0.034 - Math.abs(i - 3.5) * 0.0022, q = [p[0] + d, p[1] + 0.012, p[2]], col = COL[(i * 2 + k * 3) % 6];
        flowerAt(B, q, r, col, 'eosa', [-0.5 + t * 1.3, sx * 0.3 + d * 14, 0]);
        if (i % 2) B.orb(0.013, '#7cc85a', { bone: 'eosa', pos: [p[0] - d * 1.2, p[1] - 0.006, p[2]], scale: [1.5, 0.4, 1] }, 7, 5);
      }
      const e = P(1); for (let j = 0; j < 3; j++) B.orb(0.0095 - j * 0.0016, j % 2 ? '#ffd84a' : '#f04a5e', { bone: 'eosa', pos: [e[0], e[1] - 0.014 - j * 0.017, e[2]] }, 7, 5);
    });
  });
};
// 앵삼: 꾀꼬리빛 도는 연둣빛 옷에 검은 단을 두르고 띠를 맨다
COSTUME.body.aengsam = (s) => {
  robe({ coat: '#c3cf86', coat2: '#b2c06e', coatLen: 0.76, coatFlare: 0.31, collar: 'round', trim: '#24232d', hem: '#24232d', sash: '#24232d', sashTails: 0, pants: '#f7f3e6', sleeve: 'wide', cuff: '#24232d' })(s);
  s.extras.push((B, ctx) => {
    const T = ctx.torso, L = ctx.L, C = ctx.coat, y = L.yW - 0.012, n = C.n - 1;
    // 옆트임을 따라 내려오는 검은 단
    for (const a of [8, 172]) for (const d of [-0.055, 0.055]) B.band(C, Array.from({ length: 7 }, (_, i) => [a * D2R + d * (1 + i * 0.06), lerp(0.6, n - 0.7, i / 6), 0.016]), 0.016, '#24232d', { lift: 0.004, sub: 2 });
    // 학을 새긴 띠돈
    for (let i = 0; i < 9; i++) decal(B, T, (90 + (i - 4) * 20) * D2R, T.atY(y), [{ w: i === 4 ? 0.058 : 0.034, h: 0.036, col: i === 4 ? '#fff4d0' : '#e8553f', edge: GOLD, inset: 0.74, lift: 0.02 }]);
    B.band(T, ringPath(T, y + 0.024), 0.006, GOLD, { lift: 0.019 }); B.band(T, ringPath(T, y - 0.024), 0.006, GOLD, { lift: 0.019 });
    // 오른쪽 가슴의 매듭과 허리에 늘인 두 가닥 끈
    const k = T.point(52 * D2R, T.atY(L.yC + 0.07)); for (const [dx, dy] of [[0.013, 0], [-0.013, 0], [0, 0.013], [0, -0.013]]) B.orb(0.011, '#e8553f', { bone: 'chest', pos: [k.x + dx, k.y - L.yC + dy, k.z + 0.012], scale: [1, 1, 0.7] }, 8, 6);
    for (const [a, l] of [[58, 4.2], [49, 3.3]]) B.band(C, Array.from({ length: 6 }, (_, i) => [a * D2R + Math.sin(i) * 0.012, lerp(n - 0.2, n - 0.2 - l, i / 5), 0.012]), 0.015, '#e8553f', { lift: 0.012, sub: 2 });
    // 구름 무늬
    for (const [a, f] of [[118, 2.1], [70, 1.5], [92, 3.4], [205, 2], [250, 3], [300, 1.8], [338, 3.1]]) decal(B, C, a * D2R, f, [{ w: 0.062, h: 0.024, shape: 'disc', col: '#e2ebb4', edge: '#96a656' }, { x: 0.018, y: 0.012, w: 0.036, h: 0.03, shape: 'disc', col: '#e2ebb4', edge: '#96a656', lift: 0.0055 }, { x: -0.02, y: 0.009, w: 0.03, h: 0.024, shape: 'disc', col: '#e2ebb4', edge: '#96a656', lift: 0.0055 }]);
  });
};
// 홍일산: 등에 꽂은 붉은 일산. 술이 달린 비단 지붕이 걸을 때마다 흔들린다
COSTUME.back.ilsan = (s) => {
  s.rigs.push(() => ({ bones: [['ilsan', 'chest', 0, 0.36, -0.2]], dangles: [{ name: 'ilsan', rest: [0, 1, -0.2], grav: 0, hold: 1.3, drag: 0.045, k: 40, damp: 3.4, max: 0.34, sway: 0.05 }] }));
  s.extras.push((B, ctx) => {
    const b = 'ilsan', q = Math.hypot(1, 0.2), D = [0, 1 / q, -0.2 / q], tilt = -Math.atan2(0.2, 1);
    const H = 0.66, RED = '#e03a34', n = 8, RR = 0.4, o = { bone: b, pos: [0, D[1] * H, D[2] * H], rot: [tilt, 0, 0] };
    B.tube([0, -0.28, -0.16], [0, 0.37, -0.202], 0.0115, 0.0115, 8, '#6a2420', { bone: 'chest' }); B.tube([0, 0, 0], [0, D[1] * (H + 0.13), D[2] * (H + 0.13)], 0.0115, 0.0095, 8, '#6a2420', { bone: b });
    B.cyl(0.05, 0.036, 0.1, 10, '#7a4a28', { bone: 'chest', rot: [0.06, 0, 0], pos: [0, -0.2, -0.145] }); B.cyl(0.054, 0.054, 0.018, 10, GOLD, { bone: 'chest', rot: [0.06, 0, 0], pos: [0, -0.155, -0.148] });
    // 지붕(바깥과 안쪽), 드림, 살대
    B.lathe([[RR, 0], [RR * 0.8, 0.036], [RR * 0.5, 0.076], [RR * 0.2, 0.108], [0, 0.122]], 32, RED, { ...o, color2: '#c82a2c' });
    B.lathe([[0, 0.112], [RR * 0.2, 0.098], [RR * 0.5, 0.066], [RR * 0.8, 0.026], [RR, -0.004]], 32, '#ffcf6a', o);
    B.lathe([[RR + 0.004, -0.086], [RR + 0.012, -0.04], [RR + 0.002, 0.004], [RR - 0.004, 0.002], [RR + 0.004, -0.04], [RR - 0.003, -0.084], [RR + 0.004, -0.086]], 32, '#c8282c', o);
    B.lathe([[RR + 0.007, -0.076], [RR + 0.0125, -0.064], [RR + 0.0135, -0.05], [RR + 0.008, -0.052], [RR + 0.004, -0.076]], 32, GOLD, o);
    B.lathe([[0.02, 0.112], [0.036, 0.122], [0.03, 0.14], [0.012, 0.15], [0.018, 0.166], [0.008, 0.186], [0, 0.2]], 12, GOLD, o);
    const e = new THREE.Euler(tilt, 0, 0), W = (x, y, z) => { const v = new THREE.Vector3(x, y, z).applyEuler(e); return [v.x + o.pos[0], v.y + o.pos[1], v.z + o.pos[2]]; };
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + PI / n, X = Math.sin(a), Z = Math.cos(a);
      B.sweep([[0.02, 0.124], [RR * 0.5, 0.0795], [RR * 0.8, 0.0395], [RR + 0.01, 0.002]].map(([r, y]) => ({ p: W(X * r, y, Z * r), r: 0.0055, col: GOLD })), { seg: 5, bone: b, ref: [0, 1, 0], capEnd: 'round' });
      B.orb(0.013, GOLD, { bone: b, pos: W(X * (RR + 0.016), 0, Z * (RR + 0.016)) }, 8, 6);
      B.tube(W(X * (RR + 0.016), -0.008, Z * (RR + 0.016)), W(X * (RR + 0.02), -0.135, Z * (RR + 0.02)), 0.006, 0.0125, 7, '#ffd25e', { bone: b, color2: '#e09a2a' });
      const a2 = a + PI / n; for (const [dx, dy, r] of [[0, 0, 0.034], [0.03, -0.006, 0.022], [-0.03, -0.006, 0.022]]) { const rr = RR * 0.68, ax = a2 + dx / rr; B.orb(r, '#ffe3a0', { bone: b, pos: W(Math.sin(ax) * rr, 0.05 + dy, Math.cos(ax) * rr), rot: [tilt, 0, 0], scale: [1, 0.26, 1] }, 9, 6); }
    }
    strap(B, ctx, '#8a2a28', 0.018);
  });
};
// 까치 삿갓: 꼭대기에 까치 한 마리가 자리를 잡았다
COSTUME.head.crow = (s) => {
  COSTUME.head.satgat(s);
  s.extras.push((B, ctx) => {
    const R = ctx.d.headR, H = (x, y, z) => headAt(ctx, x + 0.12, y + 1.86, z - 0.05), k = '#22242e', bl = '#3f62a8', o = { bone: 'head' };
    for (let i = 0; i < 9; i++) { const a = i * 2.1; B.tube(H(Math.cos(a) * 0.42, -0.08, Math.sin(a) * 0.42), H(Math.cos(a + 1.1) * 0.48, 0.02 + (i % 3) * 0.03, Math.sin(a + 1.1) * 0.48), 0.006, 0.004, 5, i % 2 ? '#6a4c34' : '#96764e', o); }
    B.orb(0.34 * R, k, { ...o, pos: H(0, 0.24, 0), scale: [0.9, 0.86, 1.4] }, 14, 10); B.orb(0.285 * R, '#fbfaf4', { ...o, pos: H(0, 0.14, 0.12), scale: [0.98, 0.86, 1.2] }, 12, 9);
    B.orb(0.235 * R, k, { ...o, pos: H(0, 0.6, 0.4), color2: '#3a3f52' }, 13, 10); B.cone(0.075 * R, 0.3 * R, 6, '#3a3630', { ...o, pos: H(0, 0.57, 0.7), rot: [PI / 2 + 0.1, 0, 0] });
    for (const sx of [1, -1]) { B.orb(0.045 * R, '#ffffff', { ...o, pos: H(sx * 0.16, 0.65, 0.55) }, 8, 6); B.orb(0.03 * R, '#1a1a20', { ...o, pos: H(sx * 0.18, 0.655, 0.575) }, 7, 5); B.orb(0.2 * R, bl, { ...o, pos: H(sx * 0.27, 0.26, -0.12), scale: [0.38, 0.72, 1.75], rot: [0.16, sx * -0.14, 0], color2: '#7fa8e8' }, 10, 7); B.orb(0.1 * R, '#fbfaf4', { ...o, pos: H(sx * 0.3, 0.34, 0.2), scale: [0.5, 0.8, 1.2] }, 8, 6); }
    B.sweep([[-0.36, 0.26, 0.13], [-0.8, 0.4, 0.12], [-1.2, 0.58, 0.05]].map(([z, y, w]) => ({ p: H(0, y, z), rx: w * R, rz: 0.03 * R, col: z < -1 ? bl : k })), { seg: 8, bone: 'head', ref: [0, 1, 0], capStart: 'round', capEnd: 'round' });
  });
};
// 바람 도롱이: 억새 잎을 켜켜이 엮어 어깨에서 무릎까지 늘어뜨렸다
COSTUME.back.reed = (s) => {
  s.cape = { color: '#c9a955', color2: '#9a7d3c', len: 0.88, w1: 0.3, hem: null };
  s.extras.push((B, ctx) => {
    const S = ctx.cape, n = S.n - 1, C = ['#ecd592', '#d8bd6c', '#c4a452', '#e4cb84'];
    for (let j = 0; j < 8; j++) for (let i = 0; i < 13; i++) { const f = n * (0.95 - j * 0.112), a = PI / 2 + ((i + (j % 2 ? 0.5 : 0)) / 13 - 0.48) * 2.75, k = (i * 5 + j * 3) % 4; decal(B, S, a, f, [{ w: 0.024 + k * 0.003, h: 0.21 + k * 0.02, shape: 'leaf', rot: ((i * 7 + j) % 5 - 2) * 0.09, col: C[k], edge: '#8a6c30', lift: 0.006 + (8 - j) * 0.0005 }], { tilt: 0.022, bulge: 0.008 }); }
  });
  s.extras.push((B, ctx) => {
    const S = ctx.torso, L = ctx.L; fur(B, S, [L.ySh - 0.03, L.ySh + 0.006, L.ySh + 0.034], '#e4cb84', '#b8963f', { h: 0.12, w: 0.02 });
    for (const [Ln, sx] of SIDES) for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; B.cone(0.013, 0.13 + (i % 3) * 0.02, 4, i % 3 ? '#e4cb84' : '#b8963f', { bone: 'arm' + Ln, rot: [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5 + PI], order: 'XYZ', pos: [sx * 0.01 + Math.cos(a) * 0.076, -0.045, Math.sin(a) * 0.084] }); }
    const p = S.point(PI / 2, S.atY(L.ySh - 0.03)); B.orb(0.018, '#d8483a', { bone: 'chest', pos: [p.x, p.y - L.yC, p.z + 0.016], scale: [1.3, 1, 0.8] }, 9, 6); for (const q of [1, -1]) B.tube([p.x, p.y - L.yC, p.z + 0.018], [p.x + q * 0.022, p.y - L.yC - 0.09, p.z + 0.03], 0.005, 0.007, 5, '#d8483a', { bone: 'chest' });
    for (let i = 0; i < 3; i++) decal(B, S, (90 - 42) * D2R, S.atY(L.ySh - 0.02 - i * 0.012), [{ w: 0.022, h: 0.12, shape: 'leaf', rot: PI - 0.5 + i * 0.35, col: ['#7a5a3e', '#f3e6cc', '#9a7450'][i], edge: '#4a3626', lift: 0.03 + i * 0.004 }], { tilt: 0.02, bulge: 0.006 });
  });
};

// 등에 진 귀문: 기와를 인 검은 문틀, 열린 문짝 사이의 보랏빛 소용돌이
COSTUME.back.gwi = (s) => {
  const Z = -0.25, o = { bone: 'chest' }, W = 0.155, Y = 0.05;
  s.extras.push((B, ctx) => {
    for (const q of [1, -1]) { B.cyl(0.02, 0.024, 0.42, 10, '#3a2c48', { ...o, pos: [q * W, Y, Z] }); for (const y of [-0.12, 0.1]) B.cyl(0.026, 0.026, 0.014, 10, '#e8c05a', { ...o, pos: [q * W, Y + y, Z] }); B.box(0.13, 0.37, 0.016, '#8a2f4a', { ...o, pos: [q * (W + 0.05), Y - 0.005, Z - 0.045], rot: [0, q * 0.95, 0], color2: '#b04a62' }); for (const y of [-0.1, 0.02, 0.14]) B.orb(0.009, '#e8c05a', { ...o, pos: [q * (W + 0.055), Y + y, Z - 0.062] }, 7, 5); }
    B.box(0.4, 0.035, 0.05, '#241a32', { ...o, pos: [0, Y - 0.205, Z] }); B.box(0.42, 0.04, 0.05, '#3a2c48', { ...o, pos: [0, Y + 0.215, Z] }); B.box(0.12, 0.05, 0.02, '#1a1026', { ...o, pos: [0, Y + 0.215, Z - 0.03] }); for (const q of [1, -1]) B.box(0.03, 0.03, 0.012, '#e8c05a', { ...o, pos: [q * 0.028, Y + 0.215, Z - 0.042] });
    // 지붕: 처마 끝이 들린 기와 석 줄
    for (const [w, y, d] of [[0.56, 0.25, 0.15], [0.47, 0.278, 0.11], [0.38, 0.304, 0.07]]) { B.box(w, 0.026, d, '#5a4a7c', { ...o, pos: [0, Y + y, Z], color2: '#7a6aa4' }); for (const q of [1, -1]) B.box(0.07, 0.022, d * 0.94, '#5a4a7c', { ...o, pos: [q * (w / 2 + 0.018), Y + y + 0.012, Z], rot: [0, 0, q * 0.5], color2: '#9a8ac8' }); }
    B.box(0.36, 0.03, 0.035, '#2e2444', { ...o, pos: [0, Y + 0.33, Z] }); for (const q of [1, -1]) B.orb(0.022, '#2e2444', { ...o, pos: [q * 0.185, Y + 0.342, Z], scale: [0.8, 1.3, 1] }, 8, 6);
    B.box(0.28, 0.4, 0.012, '#1c0e34', { ...o, pos: [0, Y, Z + 0.012] }); strap(B, ctx, '#8a2f4a', 0.026);
  });
  s.glow.push((G) => { for (let i = 0; i < 34; i++) { const t = i / 33, a = t * 11, r = 0.018 + t * 0.115; G.orb(0.006 + 0.011 * Math.sin(t * PI), i % 3 ? '#a06aff' : '#e8d0ff', { ...o, pos: [Math.sin(a) * r, Y + Math.cos(a) * r * 1.3, Z - 0.006], scale: [1, 1, 0.5] }, 7, 5); } for (const q of [1, -1]) G.orb(0.02, '#d8a0ff', { ...o, pos: [q * 0.255, Y + 0.19, Z], scale: [1, 1.3, 1] }, 8, 6); });
};

// 작은 섬: 섬거북의 등에서 떼어 온 땅 한 조각. 바위 위에 소나무와 폭포, 쉬러 온 새 한 마리
COSTUME.back.isle = (s) => {
  s.extras.push((B, ctx) => {
    const o = { bone: 'chest' }, Z = -0.27, at = (x, y, z) => [x, y + 0.02, Z + z];
    // 아래는 등딱지 빛깔의 바위 뿌리, 위는 이끼 덮인 땅
    B.orb(0.17, '#a87438', { ...o, pos: at(0, 0, 0), scale: [1.12, 0.42, 0.82], color2: '#d2a050' }, 18, 10);
    for (const [x, z, r, h] of [[0, 0, 0.115, 0.2], [0.09, 0.02, 0.065, 0.13], [-0.09, 0.01, 0.07, 0.14], [0.03, -0.07, 0.055, 0.12], [-0.04, 0.06, 0.05, 0.1]]) B.cone(r, h, 7, '#6d6458', { ...o, pos: at(x, -0.03 - h / 2, z), rot: [PI, x * 3, 0], color2: '#a59a86' });
    for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU; B.orb(0.04, i % 2 ? '#c08a42' : '#d8a854', { ...o, pos: at(Math.sin(a) * 0.178, 0.012, Math.cos(a) * 0.13), scale: [1.05, 0.5, 0.9] }, 8, 6); }
    B.orb(0.168, '#6fa044', { ...o, pos: at(0, 0.036, 0), scale: [1.08, 0.3, 0.8], color2: '#a9d066' }, 18, 9);
    for (const [x, z, r] of [[0.12, 0.05, 0.032], [-0.02, 0.09, 0.028], [-0.14, -0.02, 0.03], [0.13, -0.05, 0.026]]) B.orb(r, '#5b9148', { ...o, pos: at(x, 0.066, z), scale: [1.1, 0.75, 1], color2: '#93c465' }, 9, 6);
    // 산: 봉우리 셋과 가운데서 떨어지는 폭포
    for (const [x, z, r, h] of [[-0.075, -0.015, 0.062, 0.19], [-0.125, 0.01, 0.04, 0.11], [-0.028, 0.015, 0.042, 0.125]]) B.cone(r, h, 6, '#76797c', { ...o, pos: at(x, 0.05 + h / 2, z), rot: [0, x * 9, 0], color2: '#d8d6c8' });
    B.box(0.018, 0.1, 0.006, '#e8fbff', { ...o, pos: at(-0.054, 0.104, -0.063), rot: [0.24, 0.2, 0] }); B.orb(0.026, '#c8f2fa', { ...o, pos: at(-0.052, 0.058, -0.082), scale: [1.3, 0.3, 0.9] }, 9, 5);
    // 굽은 소나무와 새
    B.tube(at(0.07, 0.05, 0), at(0.105, 0.14, -0.01), 0.016, 0.013, 6, '#7a4a34', o); B.tube(at(0.105, 0.14, -0.01), at(0.055, 0.235, 0.005), 0.013, 0.008, 6, '#8a563c', o); B.tube(at(0.1, 0.15, -0.01), at(0.16, 0.185, -0.02), 0.008, 0.005, 5, '#7a4a34', o);
    for (const [x, y, z, r] of [[0.05, 0.25, 0, 0.068], [0.1, 0.225, -0.03, 0.05], [0.0, 0.222, 0.015, 0.046], [0.165, 0.2, -0.02, 0.05]]) B.orb(r, '#3f7a4c', { ...o, pos: at(x, y, z), scale: [1.2, 0.46, 1.05], color2: '#86bf6c' }, 12, 7);
    B.orb(0.021, '#fdfdfb', { ...o, pos: at(0.172, 0.236, -0.025), scale: [0.9, 0.85, 1.3] }, 9, 7); B.orb(0.014, '#fdfdfb', { ...o, pos: at(0.172, 0.256, -0.045) }, 8, 6); B.cone(0.005, 0.018, 5, '#f0963c', { ...o, pos: at(0.172, 0.255, -0.064), rot: [-PI / 2, 0, 0] });
    strap(B, ctx, '#8a6a44');
  });
};

// ---- 해 질 녘 땅의 꾸미기
// 떡함지: 똬리를 받치고 나무 함지를 이었다. 걸음마다 떡이 조금씩 비어 보인다
COSTUME.head.tteok = (s) => {
  s.extras.push((B, ctx) => {
    const R = ctx.d.headR, o = { bone: 'head' }, H = (x, y, z) => headAt(ctx, x, y, z - 0.06), y0 = 1.1;
    for (const [y, r, w] of [[y0, 0.5, 0.15], [y0 + 0.2, 0.44, 0.13]]) { B.add(new THREE.TorusGeometry(r * R, w * R, 8, 24), '#e8483f', { ...o, rot: [PI / 2, 0, 0], pos: H(0, y, 0) }); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; B.add(new THREE.TorusGeometry(w * R * 1.06, 0.03 * R, 5, 12), '#ffffff', { ...o, rot: [0.5, -a, 0], pos: H(Math.cos(a) * r, y, Math.sin(a) * r) }); } }
    // 함지: 속이 파인 큰 나무 그릇
    B.lathe([[0.55, 0.0], [0.86, 0.12], [1.1, 0.34], [1.2, 0.5], [1.12, 0.52], [1.02, 0.36], [0.6, 0.2], [0, 0.18]].map(([r, y]) => [r * R, y * R]), 26, '#a8683a', { ...o, pos: H(0, y0 + 0.3, 0), color2: '#d0935a' });
    for (const sx of [1, -1]) B.box(0.34 * R, 0.09 * R, 0.24 * R, '#8a5230', { ...o, pos: H(sx * 1.24, y0 + 0.74, 0) });
    // 수북한 떡: 흰 절편, 쑥떡, 수수팥떡, 분홍 송편
    const C = ['#fffdf4', '#8fc46a', '#a83c34', '#ffb8c8'];
    for (const [n, r, y, k] of [[9, 0.8, 0.74, 0], [6, 0.48, 0.96, 1], [3, 0.2, 1.16, 2]]) for (let i = 0; i < n; i++) { const a = (i / n) * TAU + k * 0.4, c = C[(i + k) % 4]; B.orb(0.24 * R, c, { ...o, pos: H(Math.cos(a) * r, y0 + y, Math.sin(a) * r), scale: [1.12, 0.66, 0.9], rot: [0, -a, (i % 3 - 1) * 0.12], color2: shade(c, 0.12) }, 11, 7); }
    B.orb(0.24 * R, '#fffdf4', { ...o, pos: H(0, y0 + 1.36, 0), scale: [1.15, 0.7, 1], color2: '#ffffff' }, 11, 7); B.orb(0.07 * R, '#e8483f', { ...o, pos: H(0, y0 + 1.51, 0.03), scale: [1, 0.5, 1] }, 8, 5);
  });
};
// 두꺼비 모자: 눈두덩이 불룩한 두꺼비가 머리를 덮고 앉아 있다. 이마 위로 앞발을 모았다
// 범의 머릿수건: 이마에 접어 두른 흰 수건을 뒤에서 묶었다. 귀 두 짝이 삐져나와 있다
COSTUME.head.beomsu = (s) => {
  s.extras.push((B, ctx) => {
    const R = ctx.d.headR, o = { bone: 'head' }, H = (x, y, z) => headAt(ctx, x, y, z - 0.07), W = '#fffaf0', W2 = '#dcd8ea', RED = '#d8443c', OR = '#f0963a';
    const T = [-0.13, 0, 0], ln = (l) => l.map(([r, y]) => [r * R, y * R]);
    B.lathe(ln([[1.19, 0.1], [1.2, 0.36], [1.11, 0.64], [0.9, 0.88], [0.58, 1.04], [0.24, 1.11], [0, 1.12]]), 40, W2, { ...o, pos: H(0, 0.2, 0), rot: T, color2: W });
    // 이마를 두른 접은 단 두 겹과 붉은 줄
    B.lathe(ln([[1.16, 0], [1.25, 0.015], [1.285, 0.09], [1.285, 0.22], [1.25, 0.295], [1.17, 0.31]]), 40, W, { ...o, pos: H(0, 0.2, 0), rot: T, color2: W }); B.lathe(ln([[1.17, 0.28], [1.235, 0.3], [1.25, 0.36], [1.235, 0.44], [1.16, 0.46]]), 40, W2, { ...o, pos: H(0, 0.2, 0), rot: T, color2: W });
    B.lathe(ln([[1.28, 0.1], [1.3, 0.115], [1.3, 0.195], [1.28, 0.21]]), 40, RED, { ...o, pos: H(0, 0.2, 0), rot: T, color2: RED });
    // 뒤통수의 매듭과 두 자락
    B.orb(0.17 * R, W, { ...o, pos: H(0, 0.2, -1.3), scale: [1.25, 0.9, 0.8], color2: W2 }, 14, 9);
    for (const q of [1, -1]) { const t = [[0.1, 0.18, -1.34, 0.06], [0.42, 0.08, -1.44, 0.15], [0.66, -0.22, -1.44, 0.2], [0.78, -0.58, -1.38, 0.19]]; B.sweep(t.map(([x, y, z, w], i) => ({ p: H(q * x, y, z), rx: w * R, ry: 0.022 * R, col: i === 3 ? RED : i % 2 ? W : W2 })), { ...o, seg: 8, ref: [1, 0, 0], capStart: 'round', capEnd: 'flat' }); }
    // 귀: 둥근 주황 귀, 안쪽은 희고 끝은 검다
    for (const q of [1, -1]) { const p = H(q * 0.72, 1.26, 0.12), rot = [-0.12, q * 0.35, -q * 0.52]; B.orb(0.33 * R, OR, { ...o, pos: p, rot, scale: [1, 1.08, 0.42], color2: '#f8b060' }, 18, 12); const n = H(q * 0.75, 1.25, 0.24); B.orb(0.22 * R, '#fff1e0', { ...o, pos: n, rot, scale: [1, 1.05, 0.3], color2: '#ffc8b8' }, 14, 9); B.orb(0.2 * R, '#33211e', { ...o, pos: H(q * 0.85, 1.5, 0.08), rot, scale: [1.05, 0.62, 0.46] }, 12, 8); }
  });
};
// 업둥이 새끼 범: 등에 매달려 어깨 너머로 내다본다
COSTUME.back.cub = (s) => {
  s.rigs.push(() => ({ bones: [['cubH', 'chest', 0.075, 0.235, -0.2], ['cubT', 'chest', 0, -0.2, -0.255], ['cubT2', 'cubT', 0, -0.075, -0.045]], dangles: [{ name: 'cubT', rest: [0.4, 0, 0.1], grav: 0.4, hold: 0.8, drag: 0.1, k: 26, damp: 2.6, max: 0.8, sway: 0.3 }, { name: 'cubT2', rest: [-0.7, 0, 0.15], grav: 0.3, hold: 0.8, drag: 0.1, k: 24, damp: 2.4, max: 0.9, sway: 0.4 }] }));
  s.extras.push((B, ctx) => {
    const O = '#f29b40', O2 = '#ffc27a', W = '#fff4e2', K = '#3a2420', c = { bone: 'chest' }, b = { bone: 'cubH' };
    // 몸: 등은 줄무늬, 배는 희다. 다리로 허리를 감았다
    B.orb(0.122, O, { ...c, pos: [0, -0.02, -0.215], scale: [0.98, 1.34, 0.86], color2: O2 }, 20, 15); for (const [y, w] of [[0.075, 0.075], [0.02, 0.095], [-0.035, 0.098], [-0.09, 0.08]]) for (const q of [1, -1]) B.sweep([0, 1, 2, 3].map((i) => { const a = 0.12 + i * 0.32, r = 0.1225 * Math.sqrt(Math.max(0.05, 1 - ((y + 0.02) / 0.164) ** 2)); return { p: [q * Math.sin(a) * r * 0.99, y - i * 0.004, -0.215 - Math.cos(a) * r * 0.875], r: [0.0085, 0.0095, 0.007, 0.002][i] * (w / 0.09), col: K }; }), { ...c, seg: 6, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' });
    for (const q of [1, -1]) {
      B.sweep([[0.085, 0.09, -0.17, 0.042], [0.125, 0.15, -0.125, 0.036], [0.132, 0.172, -0.055, 0.031], [0.126, 0.158, -0.002, 0.034]].map(([x, y, z, r], i) => ({ p: [q * x, y, z], r, col: i > 2 ? W : O })), { ...c, seg: 11, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' }); for (const t of [-1, 0, 1]) B.orb(0.0115, W, { ...c, pos: [q * 0.126 + t * 0.017, 0.145, 0.026] }, 8, 6);
      B.sweep([[0.07, -0.13, -0.2, 0.052], [0.135, -0.155, -0.16, 0.043], [0.158, -0.165, -0.09, 0.034], [0.15, -0.16, -0.035, 0.034]].map(([x, y, z, r], i) => ({ p: [q * x, y, z], r, col: i > 2 ? W : O })), { ...c, seg: 11, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' });
    }
    // 머리
    B.orb(0.098, O, { ...b, pos: [0, 0, 0], scale: [1.12, 0.98, 0.98], color2: O2 }, 22, 16);
    for (const q of [1, -1]) {
      B.orb(0.046, W, { ...b, pos: [q * 0.028, -0.034, 0.068], scale: [1, 0.78, 0.86] }, 14, 9); B.orb(0.034, W, { ...b, pos: [q * 0.085, -0.03, 0.03], scale: [0.72, 0.95, 0.9] }, 12, 8);
      B.orb(0.036, O, { ...b, pos: [q * 0.078, 0.078, -0.012], rot: [0, q * 0.3, -q * 0.5], scale: [1, 1.05, 0.5] }, 14, 9); B.orb(0.024, '#ffd9cc', { ...b, pos: [q * 0.08, 0.077, 0.003], rot: [0, q * 0.3, -q * 0.5], scale: [1, 1.05, 0.4] }, 12, 8);
      B.orb(0.0225, '#2a1a16', { ...b, pos: [q * 0.044, 0.014, 0.082], rot: [0, q * 0.4, 0], scale: [0.92, 1.12, 0.5] }, 14, 10); B.orb(0.0075, '#ffffff', { ...b, pos: [q * 0.044 + 0.007, 0.023, 0.0935] }, 8, 6); B.orb(0.0042, '#ffffff', { ...b, pos: [q * 0.044 - 0.006, 0.006, 0.0935] }, 6, 5); B.orb(0.0145, W, { ...b, pos: [q * 0.04, 0.052, 0.077], scale: [1.1, 0.6, 0.5] }, 10, 7);
      for (const [y, l] of [[0.012, 0.034], [-0.012, 0.03]]) B.sweep([[0.1, y, 0.036, 0.006], [0.1045, y + 0.002, 0.012, 0.0075], [0.103, y + 0.004, 0.012 - l, 0.002]].map(([x, yy, z, r]) => ({ p: [q * x, yy, z], r, col: K })), { ...b, seg: 6, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' });
    }
    B.orb(0.0125, '#e0606a', { ...b, pos: [0, -0.012, 0.106], scale: [1.25, 0.8, 0.7] }, 10, 7); B.orb(0.011, '#ff8a94', { ...b, pos: [0, -0.066, 0.088], scale: [1, 0.55, 0.9] }, 9, 6);
    for (const [y, w] of [[0.092, 0.017], [0.077, 0.024], [0.06, 0.015]]) B.sweep([-1, 0, 1].map((t) => ({ p: [t * w, y - Math.abs(t) * 0.006, Math.sqrt(Math.max(0, 0.0965 ** 2 - y * y * 1.02)) * 0.99 + 0.001], r: t ? 0.003 : 0.0068, col: K })), { ...b, seg: 6, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' });
    // 꼬리
    B.sweep([[0, 0.01, 0.01, 0.024], [0, -0.03, -0.022, 0.0225], [0, -0.075, -0.045, 0.021]].map(([x, y, z, r], i) => ({ p: [x, y, z], r, col: i === 1 ? K : O })), { bone: 'cubT', seg: 10, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' }); B.sweep([[0, 0, 0, 0.0215], [0, -0.03, -0.03, 0.021], [0, -0.035, -0.07, 0.022], [0, -0.012, -0.1, 0.021]].map(([x, y, z, r], i) => ({ p: [x, y, z], r, col: i === 1 || i > 2 ? K : O })), { bone: 'cubT2', seg: 10, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
  });
};
COSTUME.head.toad = (s) => {
  s.extras.push((B, ctx) => {
    const R = ctx.d.headR, o = { bone: 'head' }, H = (x, y, z) => headAt(ctx, x, y, z - 0.07), G = '#6f9a44', G2 = '#a8cc62', BL = '#f4e6b4';
    B.lathe([[1.17, 0], [1.25, 0.1], [1.24, 0.3], [1.12, 0.56], [0.88, 0.78], [0.54, 0.93], [0.2, 0.985], [0, 0.99]].map(([r, y]) => [r * R, y * R]), 34, G, { ...o, pos: H(0, 0.42, 0), color2: G2 });
    B.add(new THREE.TorusGeometry(1.17 * R, 0.085 * R, 8, 34), BL, { ...o, rot: [PI / 2, 0, 0], pos: H(0, 0.42, 0) });
    // 입: 옆까지 길게 찢어진 입술
    const lip = Array.from({ length: 17 }, (_, i) => { const a = (i / 16 - 0.5) * 2.5, u = Math.abs(i / 8 - 1); return { p: H(Math.sin(a) * 1.265, 0.62 + 0.15 * u * u, Math.cos(a) * 1.265), r: 0.035 * R * (1.1 - 0.5 * u), col: '#4a5e2c' }; }); B.sweep(lip, { ...o, seg: 6, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' });
    for (const q of [1, -1]) {
      B.orb(0.4 * R, G, { ...o, pos: H(q * 0.6, 1.24, 0.5), scale: [1, 0.98, 0.95], color2: G2 }, 18, 12); B.orb(0.29 * R, '#ffcf4a', { ...o, pos: H(q * 0.68, 1.3, 0.72), scale: [0.95, 0.9, 0.72] }, 16, 10); B.orb(0.15 * R, '#231a14', { ...o, pos: H(q * 0.72, 1.3, 0.885), scale: [1.35, 0.62, 0.45] }, 12, 8); B.orb(0.045 * R, '#ffffff', { ...o, pos: H(q * 0.64, 1.38, 0.945) }, 7, 5);
      B.sweep(Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * PI; return { p: H(q * 0.68 + Math.cos(a) * 0.3, 1.33 + Math.sin(a) * 0.2, 0.74 + 0.13 * Math.sin(a)), r: 0.055 * R, col: '#4f7430' }; }), { ...o, seg: 6, ref: [0, 0, 1], capStart: 'round', capEnd: 'round' });
      B.orb(0.03 * R, '#4a5e2c', { ...o, pos: H(q * 0.14, 0.93, 1.13) }, 7, 5);
      // 앞발: 볼 옆으로 내려와 이마 띠를 짚는다
      B.sweep([[1.14, 0.7, 0.3, 0.2], [1.34, 0.42, 0.42, 0.17], [1.24, 0.16, 0.62, 0.12]].map(([x, y, z, r], i) => ({ p: H(q * x, y, z), r: r * R, col: i ? G2 : G })), { ...o, seg: 9, ref: [0, 0, 1], capStart: 'round', capEnd: 'round' }); for (const t of [-1, 0, 1]) B.orb(0.075 * R, '#ff9a5a', { ...o, pos: H(q * (1.23 + t * 0.02), 0.06 - Math.abs(t) * -0.03, 0.68 + t * 0.12), scale: [0.8, 0.7, 1.2] }, 8, 6);
    }
    // 등의 돌기와 사마귀
    for (const [a, y, r, c] of [[2.4, 1.02, 0.12, 0], [3.0, 1.2, 0.15, 1], [3.7, 1.0, 0.13, 0], [2.0, 0.78, 0.09, 1], [4.2, 0.8, 0.1, 1], [3.14, 0.84, 0.11, 0], [2.7, 0.66, 0.08, 1], [3.6, 0.66, 0.08, 1], [1.5, 1.1, 0.08, 0], [4.8, 1.1, 0.08, 0], [0.5, 1.33, 0.06, 1], [5.7, 1.35, 0.06, 0]]) { const w = y > 1.15 ? 0.74 : y > 0.9 ? 1.05 : 1.22; B.orb(r * R, c ? '#ff9a5a' : '#c8e07a', { ...o, pos: H(Math.sin(a) * w, y + (w < 0.8 ? 0.06 : 0), Math.cos(a) * w), scale: [1, 0.8, 1] }, 9, 6); }
  });
};
// 지네 등딱지: 옻칠한 듯한 등딱지 석 장을 아래로 겹쳐 지고, 양옆으로 갈고리 다리가 오므려 있다
COSTUME.back.jine = (s) => {
  s.extras.push((B, ctx) => {
    const o = { bone: 'chest' }, Z = -0.165; strap(B, ctx, '#7a1f30');
    for (let j = 2; j >= 0; j--) { const y0 = 0.17 - j * 0.155, W = 0.172 - j * 0.02, dz = -0.012 + j * 0.016, tip = 0.2 - j * 0.01, nu = 8, nv = 16;
      const f = (u, v) => { const a = (v - 0.5) * PI, w = W * (0.86 + 0.16 * Math.sin(u * PI * 0.62)); return [Math.sin(a) * w, y0 + 0.02 - u * tip - 0.03 * Math.abs(Math.sin(a)) * u, Z + dz - Math.cos(a) * 0.07 * (0.8 + 0.35 * u) - 0.016 * u]; }, P = [], K = [], I = [], c1 = new THREE.Color();
      for (const [th, inn] of [[0, 0], [0.012, 1]]) for (let i = 0; i <= nu; i++) for (let k = 0; k <= nv; k++) { const u = i / nu, v = k / nv, q = f(u, v), a = (v - 0.5) * PI; P.push(q[0] - Math.sin(a) * th, q[1], q[2] + Math.cos(a) * th); const e = u > 0.86 || v < 0.06 || v > 0.94, r = Math.abs(v - 0.5) < 0.05; c1.set(inn ? '#5a1826' : e ? '#ff6a4a' : r ? '#c8283a' : mix('#2a3570', '#18204a', u * 0.8 + 0.2 * Math.sin(v * 20))); K.push(c1.r, c1.g, c1.b); }
      const M = nv + 1, N = (nu + 1) * M; for (let i = 0; i < nu; i++) for (let k = 0; k < nv; k++) { const a = i * M + k; I.push(a, a + 1, a + M, a + 1, a + M + 1, a + M, N + a, N + a + M, N + a + 1, N + a + 1, N + a + M, N + a + M + 1); } for (let k = 0; k < nv; k++) { const a = nu * M + k; I.push(a, a + 1, N + a, a + 1, N + a + 1, N + a); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I); g.computeVertexNormals(); B.add(g, null, o);
      B.cone(0.018, 0.07, 7, '#ff8a5a', { ...o, pos: [0, y0 - tip * 0.62, Z + dz - 0.108], rot: [-2.3, 0, 0], color2: '#c8283a' });
      // 다리 한 쌍
      for (const q of [1, -1]) for (const e of [0, 1]) { const y = y0 - 0.045 - e * 0.075, k = 1 - j * 0.1; B.sweep([[0.9, 0, 0.0, 0.017], [1.28, 0.02, -0.01, 0.02], [1.5, -0.035, 0.03, 0.016], [1.5, -0.1, 0.07, 0.01], [1.42, -0.145, 0.095, 0.002]].map(([x, dy, z, r], i) => ({ p: [q * x * W, y + dy * k, Z + dz + 0.01 + z * k], r: r * k, col: i > 3 ? '#3a1220' : i === 2 ? '#e8662c' : '#ffb338' })), { ...o, seg: 7, ref: [0, 0, 1], capStart: 'round', capEnd: 'point' }); }
    }
    // 어깨 위로 뻗은 더듬이
    for (const q of [1, -1]) B.sweep(Array.from({ length: 12 }, (_, i) => { const t = i / 11; return { p: [q * (0.05 + 0.17 * t + 0.05 * Math.sin(t * 3)), 0.17 + 0.36 * Math.sin(t * 1.75), Z - 0.06 - 0.12 * t + 0.14 * t * t], r: 0.0135 * (1 - t * 0.72) + (i % 2) * 0.0025, col: i % 2 ? '#e8462f' : '#ffb338' }; }), { ...o, seg: 7, ref: [0, 0, 1], capStart: 'round', capEnd: 'point' });
  });
};
// 야광신: 도깨비불이 엮인 짚신
const glowShoe = (B, ctx, ft, a, lit) => {
  if (!lit) {
    B.sweep([[-0.07, 0.04], [0.0, 0.053], [0.07, 0.057], [0.14, 0.048], [0.19, 0.02]].map(([z, r]) => ({ p: [0, a + 0.012, z], rx: r, rz: 0.014, col: '#3f6a3c' })), { seg: 10, bone: ft, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' });
    for (let i = 0; i < 4; i++) for (const q of [1, -1]) B.tube([q * 0.05, a + 0.018, 0.0 + i * 0.03], [q * 0.012, a + 0.072 - i * 0.005, 0.045 + i * 0.024], 0.0058, 0.0058, 5, '#5a8a4a', { bone: ft });
    return;
  }
  for (const [y, k, c] of [[0.004, 1.12, '#d8ff8a'], [0.026, 1.05, '#a8f07a']]) { const pt = []; for (let i = 0; i <= 18; i++) { const t = (i / 18) * TAU; pt.push({ p: [Math.cos(t) * 0.053 * k, a + y + 0.006, 0.055 + Math.sin(t) * 0.125 * k], r: 0.0058, col: c }); } B.sweep(pt, { seg: 5, bone: ft, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' }); }
  for (let i = 0; i < 5; i++) for (const q of [1, -1]) B.tube([q * 0.053, a + 0.024, -0.012 + i * 0.03], [q * 0.006, a + 0.08 - i * 0.006, 0.036 + i * 0.024], 0.0036, 0.0036, 5, '#e0ff9a', { bone: ft });
  // 뒤축의 불꽃
  for (const [x, h, w, d] of [[0, 0.13, 0.022, 0], [0.026, 0.085, 0.015, 0.4], [-0.026, 0.085, 0.015, -0.4]]) B.sweep([[0, 1], [0.35, 1.25], [0.7, 0.7], [1, 0.08]].map(([t, k]) => ({ p: [x + Math.sin(t * 3) * 0.012 * Math.sign(d || 1), a + 0.04 + t * h, -0.078 - t * 0.05], r: w * k, col: t < 0.4 ? '#f2ffc8' : '#9af07a' })), { seg: 7, bone: ft, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
  B.orb(0.014, '#f6ffd8', { bone: ft, pos: [0, a + 0.086, 0.06] }, 8, 6);
};
COSTUME.feet.yagwang = { set: { boots: '#f3f0e0', sole: '#3f6a3c' }, fn: eachFoot((B, ctx, S, ft, sx, a) => glowShoe(B, ctx, ft, a, false)), glow: eachFoot((B, ctx, S, ft, sx, a) => glowShoe(B, ctx, ft, a, true)) };
// 해달 두루마기: 노을빛 옷에 왼쪽은 해와 구름, 오른쪽은 밤하늘과 달과 별
COSTUME.body.haedal = (s) => {
  robe({ coat: '#f2a64a', coat2: '#e88a3c', coatLen: 0.76, coatFlare: 0.31, trim: '#fff3d0', hem: '#c8342c', sash: '#c8342c', sashLen: 0.5, pants: '#fdf3dc', sleeve: 'wide', cuff: '#fff3d0' })(s);
  s.extras.push((B, ctx) => {
    const T = ctx.torso, C = ctx.coat, L = ctx.L, N1 = '#2c3c78', N2 = '#3a4f98';
    // 오른쪽 반을 덮는 밤하늘
    const half = (S, f0, f1, na, nf, a0 = 90, a1 = 270) => { for (let j = 0; j < nf; j++) for (let i = 0; i < na; i++) { const a = lerp(a0, a1, (i + 0.5) / na) * D2R, f = lerp(f0, f1, (j + 0.5) / nf), w = Math.abs(S.point(a + 0.05, f).distanceTo(S.point(a - 0.05, f))) / 0.1 * ((a1 - a0) * D2R / na), h = S.point(a, lerp(f0, f1, j / nf)).distanceTo(S.point(a, lerp(f0, f1, (j + 1) / nf))); decal(B, S, a, f, [{ w: w * 1.12, h: h * 1.34, col: mix(N2, N1, j / Math.max(1, nf - 1)), edge: mix(N2, N1, j / Math.max(1, nf - 1)), lift: 0.0035 }]); } };
    half(C, 0.35, C.n - 1.05, 10, 7);
    half(T, T.atY(L.yW + 0.02), T.atY(L.ySh + 0.03), 9, 5, 97, 262);
    for (const [Ln, sx] of SIDES) if (sx < 0) { const A = ctx.arms[Ln]; half(A, A.atY(L.ySh - 0.02), A.atY(L.ySh - 0.455), 8, 8, 0, 360); }
    // 해와 달
    const sun = (S, a, f, r, l = 0) => decal(B, S, a, f, [...Array.from({ length: 12 }, (_, i) => { const t = (i / 12) * TAU; return { x: Math.cos(t) * r * 1.34, y: Math.sin(t) * r * 1.34, w: r * 0.3, h: r * 0.62, shape: 'leaf', rot: t - PI / 2, col: '#ffe08a', edge: '#f0a030', lift: 0.007 + l }; }), { w: r * 2, h: r * 2, shape: 'disc', col: '#ff5a38', edge: '#ffd45a', inset: 0.84, lift: 0.0085 + l }]);
    const moon = (S, a, f, r, l = 0) => decal(B, S, a, f, [{ w: r * 2, h: r * 2, shape: 'disc', col: '#fff3c0', edge: '#ffffff', inset: 0.9, lift: 0.0085 + l }, { x: r * 0.42, y: r * 0.24, w: r * 1.56, h: r * 1.56, shape: 'disc', col: N1, edge: N1, lift: 0.0105 + l }]);
    sun(T, 58 * D2R, T.atY(L.yC + 0.035), 0.036); moon(T, 124 * D2R, T.atY(L.yC + 0.035), 0.042);
    sun(C, 40 * D2R, 2.2, 0.075); moon(C, 146 * D2R, 2.4, 0.085); sun(C, 318 * D2R, 2.7, 0.062); moon(C, 226 * D2R, 2.7, 0.07);
    for (const [a, f, r] of [[112, 3.5, 0.013], [128, 1.2, 0.011], [168, 3.6, 0.014], [178, 1.5, 0.012], [196, 2.7, 0.01], [206, 4.1, 0.013], [248, 3.9, 0.012], [252, 1.6, 0.012]]) decal(B, C, a * D2R, f, [0, 1].map((i) => ({ w: r * 0.9, h: r * 3.2, shape: 'leaf', rot: i * PI / 2, col: '#ffffff', edge: '#ffffff', lift: 0.007 + i * 0.0006 })));
    for (const [a, f] of [[20, 1.1], [66, 1.3], [350, 1.3], [296, 1.2], [8, 3.4]]) decal(B, C, a * D2R, f, [[0, 0, 0.075], [0.035, 0.012, 0.05], [-0.036, -0.006, 0.054]].map(([x, y, w], i) => ({ x, y, w, h: w * 0.46, shape: 'disc', col: '#fff6e0', edge: '#ffffff', lift: 0.005 + i * 0.001 })));
  });
};
// 작은 해와 달: 등 뒤에 두 빛이 떠서 천천히 흔들린다
COSTUME.back.haedal = (s) => {
  s.rigs.push(() => ({ bones: SIDES.map(([n, sx]) => ['orb' + n, 'chest', sx * 0.09, 0.1, -0.13]), dangles: SIDES.map(([n, sx]) => ({ name: 'orb' + n, rest: [sx * 0.62, 0.62, -0.48], grav: -0.1, hold: 1.1, drag: 0.09, k: 30, damp: 3.4, max: 0.7, sway: 0.34, limit: (v) => { if (v.z > -0.2) v.z = -0.2; if (v.x * sx < 0.3) v.x = 0.3 * sx; } })) }));
  const at = (sx) => (sx > 0 ? [0.2, 0.23, -0.16] : [-0.2, 0.25, -0.16]);
  s.extras.push((B) => {
    // 두 빛을 잇는 금빛 고리
    for (const [n, sx] of SIDES) { const [x, y, z] = at(sx), o = { bone: 'orb' + n }, r = 0.082; B.add(new THREE.TorusGeometry(r * 1.62, 0.006, 6, 34), '#f0c655', { ...o, pos: [x, y, z], rot: [0.5, sx * 0.35, 0] }); for (let i = 0; i < 3; i++) { const a = 0.6 + i * 2.1; B.orb(0.012, i ? '#fff3d0' : '#ff7a4a', { ...o, pos: [x + Math.cos(a) * r * 1.62, y + Math.sin(a) * r * 1.42, z + Math.sin(a) * r * 0.7] }, 8, 6); } }
  });
  s.glow.push((G) => {
    const [x, y, z] = at(1), o = { bone: 'orbL' }, r = 0.078;
    G.orb(r, '#ff7a3e', { ...o, pos: [x, y, z], color2: '#ffc060' }, 18, 13);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; G.cone(0.014, i % 2 ? 0.04 : 0.058, 5, '#ffd45a', { ...o, pos: [x + Math.cos(a) * r * 1.34, y + Math.sin(a) * r * 1.34, z], rot: [0, 0, a - PI / 2] }); }
    // 초승달: 두 공이 겹친 자리를 비워 낫처럼 휜 모양으로 훑는다
    const [mx, my, mz] = at(-1), O = { bone: 'orbR' }, pt = [];
    for (let i = 0; i <= 18; i++) { const t = i / 18, a = lerp(-2.05, 2.05, t) + PI + 0.35, k = Math.sin(t * PI); pt.push({ p: [mx + Math.cos(a) * r * 0.86, my + Math.sin(a) * r * 0.86, mz], rx: 0.004 + k * 0.034, rz: 0.003 + k * 0.024, col: k > 0.6 ? '#ffffff' : '#cfe2ff' }); }
    G.sweep(pt, { seg: 9, bone: O.bone, ref: [0, 0, 1], capStart: 'round', capEnd: 'round' });
    for (const [dx, dy, q] of [[0.03, 0.02, 0.011], [0.06, -0.03, 0.007], [0.0, -0.02, 0.006]]) G.orb(q, '#fff6d0', { ...O, pos: [mx + dx, my + dy, mz] }, 7, 5);
  });
};

// ---- 병풍 속 세상의 꾸미기
// 잎 하나: 가운데가 솟고 가장자리가 물결치며 처진 잎. 윗면과 밑면을 함께 만든다. lobes 갈래 수, dip 처지는 깊이
export function leafDisc(R, { lobes = 7, dip = 0.42, rise = 0.16, th = 0.02, notch = 0.35, n = 56, rings = 9 } = {}) {
  const pos = [], idx = [], at = (r, a) => {
    const lob = 1 - 0.13 * Math.pow(Math.abs(Math.sin(a * lobes / 2)), 1.6), cut = 1 - notch * Math.exp(-((Math.atan2(Math.sin(a), Math.cos(a)) / 0.22) ** 2)), q = r * R * lob * cut;
    return [Math.sin(a) * q, R * (rise * (1 - r * r) - dip * Math.pow(r, 2.4) * (0.8 + 0.2 * Math.cos(a * 2)) + 0.055 * r * r * Math.sin(a * lobes + 0.6) - 0.05 * Math.pow(Math.abs(Math.cos(a * lobes / 2)), 14) * r * (1 - r * 0.6)), -Math.cos(a) * q];
  };
  for (const s of [0, 1]) for (let j = 0; j <= rings; j++) for (let i = 0; i <= n; i++) { const [x, y, z] = at(j / rings, (i / n) * TAU); pos.push(x, y - (s ? th * R * (1.05 - j / rings) + 0.014 * R : 0), z); }
  const N = n + 1, B0 = N * (rings + 1); for (let j = 0; j < rings; j++) for (let i = 0; i < n; i++) { const a = j * N + i, b = a + N; idx.push(a, a + 1, b, b, a + 1, b + 1); idx.push(B0 + a, B0 + b, B0 + a + 1, B0 + b, B0 + b + 1, B0 + a + 1); }
  for (let i = 0; i < n; i++) { const a = rings * N + i; idx.push(a, a + 1, B0 + a, B0 + a, a + 1, B0 + a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); for (let i = 0; i <= n; i++) { g.attributes.normal.setXYZ(i, 0, 1, 0); g.attributes.normal.setXYZ(B0 + i, 0, -1, 0); } g.userData.at = at; return g;
}
// 무당벌레 한 마리(등이 +y, 머리가 +z)
export const ladybug = (B, pos, r, rot = [0, 0, 0], o = {}) => {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), at = (x, y, z) => { const v = V().set(x * r, y * r, z * r).applyQuaternion(q); return [pos[0] + v.x, pos[1] + v.y, pos[2] + v.z]; };
  B.orb(r, '#e2352a', { ...o, pos: at(0, 0.3, 0), rot, scale: [0.92, 0.7, 1.05], color2: '#ff6a4a' }, 14, 10); B.orb(r * 0.5, '#23202a', { ...o, pos: at(0, 0.24, 0.92), rot, scale: [1, 0.8, 0.8] }, 10, 7);
  for (const [x, z] of [[0.45, 0.4], [-0.45, 0.4], [0.52, -0.35], [-0.52, -0.35], [0, -0.1]]) B.orb(r * 0.18, '#23202a', { ...o, pos: at(x, 0.98 - (x * x + z * z) * 0.75, z), rot, scale: [1, 0.4, 1] }, 7, 5);
  for (const s of [1, -1]) B.orb(r * 0.12, '#ffffff', { ...o, pos: at(s * 0.27, 0.42, 1.16) }, 6, 5);
};
// 호박잎 모자: 큼직한 잎을 뒤집어쓰고, 꼭지가 위로 말려 올라간다
COSTUME.head.leaf = (s) => {
  s.extras.push((B, ctx) => {
    const R = ctx.d.headR, o = { bone: 'head' }, W = 2.05 * R, g = leafDisc(W, { dip: 0.36, rise: 0.2, notch: 0.3 }), at = g.userData.at, T = [-0.1, 0.12, 0.05], base = headAt(ctx, 0, 0.92, -0.06), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...T));
    const H = (r, a, up = 0) => { const p = V().set(...at(r, a)).applyQuaternion(q); return [base[0] + p.x, base[1] + p.y + up, base[2] + p.z]; };
    B.add(g, '#4f9a44', { ...o, pos: base, rot: T, color2: '#8cc45c' });
    for (let i = 0; i < 7; i++) { const a = ((i + 0.5) / 7) * TAU; let p = H(0.03, a, 0.004); for (let k = 1; k <= 5; k++) { const n = H(k * 0.18, a, 0.004); B.tube(p, n, 0.0075 * (1.1 - k * 0.15), 0.0075 * (0.95 - k * 0.15), 5, '#c8e08a', o); p = n; } }
    B.sweep([[0, 0, 0, 0.026], [0.01, 0.05, -0.01, 0.018], [0.03, 0.1, -0.035, 0.015], [0.075, 0.125, -0.05, 0.013], [0.105, 0.1, -0.04, 0.011], [0.095, 0.072, -0.03, 0.008]].map(([x, y, z, r]) => ({ p: [base[0] + x, base[1] + W * 0.2 + y - 0.012, base[2] + z], r, col: '#7fae4a' })), { seg: 8, bone: 'head', ref: [0, 0, 1], capStart: 'round', capEnd: 'round' });
    ladybug(B, H(0.6, 2.5, 0.004), 0.026, [0.5, -0.7, 0], o);
  });
};
// 큰 붓: 등에 비스듬히 멘 사람 키만 한 붓. 옻칠한 대와 놋쇠 물부리, 끝이 먹에 젖은 털
COSTUME.back.brush = (s) => {
  s.extras.push((B, ctx) => {
    const o = { bone: 'chest' }, a = 0.62, dx = Math.sin(a), dy = Math.cos(a), P = (t, k = 0) => [dx * t + dy * k, 0.02 + dy * t - dx * k, -0.17 - t * 0.02];
    B.tube(P(-0.62), P(0.4), 0.021, 0.026, 12, '#7a2a22', { ...o, color2: '#a83c2c' }); B.tube(P(-0.66), P(-0.6), 0.026, 0.024, 12, '#f0c655', o); B.tube(P(-0.2), P(-0.17), 0.027, 0.027, 12, '#f0c655', o); B.tube(P(0.18), P(0.21), 0.029, 0.029, 12, '#f0c655', o);
    B.sweep([[0.38, 0.034], [0.42, 0.052], [0.47, 0.056], [0.5, 0.05]].map(([t, r]) => ({ p: P(t), r, col: '#2f3a5a' })), { seg: 14, bone: 'chest', ref: [0, 0, 1], capStart: 'round', capEnd: 'flat' });
    // 털: 흰 뿌리에서 먹빛 끝으로. 끝이 살짝 휜다
    B.sweep([[0.5, 0.044, 0, '#f6efe0'], [0.57, 0.066, 0, '#efe6d2'], [0.66, 0.069, 0.004, '#cfc8ba'], [0.74, 0.056, 0.01, '#5a5862'], [0.82, 0.034, 0.02, '#26262f'], [0.89, 0.013, 0.036, '#17171f'], [0.92, 0.003, 0.05, '#17171f']].map(([t, r, k, col]) => ({ p: P(t, k), r, col })), { seg: 14, bone: 'chest', ref: [0, 0, 1], capStart: 'flat', capEnd: 'round' });
    for (let i = 0; i < 9; i++) { const t = (i / 9) * TAU, c = Math.cos(t), z = Math.sin(t); const L = (u, r) => { const p = P(u, c * r); return [p[0], p[1], p[2] + z * r]; }; B.tube(L(0.52, 0.056), L(0.72, 0.063), 0.003, 0.002, 4, i % 2 ? '#d8cdb8' : '#b8ae9c', o); }
    // 붉은 술과 먹 자국
    B.tube(P(-0.64), [P(-0.64)[0] - 0.02, P(-0.64)[1] - 0.09, P(-0.64)[2] - 0.01], 0.005, 0.005, 5, '#d8302f', o); B.cone(0.022, 0.1, 9, '#d8302f', { ...o, pos: [P(-0.64)[0] - 0.025, P(-0.64)[1] - 0.13, P(-0.64)[2] - 0.012] });
    strap(B, ctx, '#4a3428', 0.02);
  });
};
// 먹물 도포: 흰 도포 자락에 겹겹의 산과 소나무를 먹으로 쳤다. 가슴에 붉은 낙관
COSTUME.body.ink = (s) => {
  robe({ coat: '#f7f5ee', coat2: '#efece2', coatLen: 0.8, coatFlare: 0.33, trim: '#262a34', hem: '#262a34', sash: '#262a34', sashLen: 0.56, pants: '#e4e1d6', sleeve: 'wide', cuff: '#262a34' })(s);
  s.extras.push((B, ctx) => {
    const T = ctx.torso, C = ctx.coat, L = ctx.L, n = C.n - 1;
    // 자락을 도는 먹 산수: 봉우리의 등은 짙고 아래로 번지며 옅어진다. 먼 산은 옅고 높게, 가까운 산은 짙고 낮게
    const PAPER = '#f7f5ee', hill = (k, u) => 0.5 + 0.5 * Math.sin(u * TAU * (3 + k) + k * 2.1) * 0.7 + 0.24 * Math.sin(u * TAU * (7 + 2 * k) + k) + 0.1 * Math.sin(u * TAU * 17 + k * 3);
    const wash = (paint, f0, f1, nu, m, S, a0, a1) => { const l = [], r = []; for (let y = 0; y < m; y++) { const f = f0 + ((f1 - f0) * y) / (m - 1); l.push([a0, f]); r.push([a1, f]); } B.gore(S, l, r, paint, { nu, lift: 0.0035 }); };
    wash((v, u) => { let c = PAPER; for (const [k, top, amp, dark, soft] of [[0, 0.3, 0.42, '#98a1ad', 0.34], [1, 0.52, 0.36, '#565f6d', 0.3], [2, 0.76, 0.26, '#1f242d', 0.34]]) { const d = v - (top - amp * (hill(k, u) - 0.5)); if (d > 0) c = mix(c, mix(dark, k === 2 ? '#69717d' : PAPER, Math.min(1, d / soft) ** 0.8), Math.min(1, d / 0.055)); } return c; }, n * 0.8, 0.14, 104, 24, C, 90 * D2R + 0.17, 90 * D2R + TAU - 0.17);
    // 소나무 한 그루와 붉은 해
    decal(B, C, 0.62, n * 0.38, [{ w: 0.013, h: 0.2, shape: 'leaf', rot: 0.14, col: '#23272f', edge: '#23272f', lift: 0.0085 }]);
    for (const [x, y, w] of [[-0.012, 0.03, 0.12], [0.04, 0.062, 0.1], [-0.045, 0.074, 0.085], [0.008, 0.104, 0.075]]) decal(B, C, 0.62, n * 0.42, [{ x, y, w, h: w * 0.34, shape: 'disc', col: '#2c323c', edge: '#4a525e', lift: 0.0105 }]);
    decal(B, C, 2.35, n * 0.74, [{ w: 0.062, h: 0.062, shape: 'disc', col: '#d8302f', edge: '#e2645c', lift: 0.007 }]);
    for (const [Ln] of SIDES) { const A = ctx.arms[Ln], q = A.n - 1; wash((v, u) => { const d = v - (0.62 - 0.3 * (hill(1, u) - 0.5)); return d > 0 ? mix('#5c6470', PAPER, 1 - Math.min(1, d / 0.34) ** 0.7) : PAPER; }, q * 0.52, q * 0.93, 26, 8, A, 0, TAU); }
    decal(B, T, 60 * D2R, T.atY(L.yC + 0.03), [{ w: 0.04, h: 0.04, shape: 'rect', col: '#d8302f', edge: '#a82020', lift: 0.007 }, { w: 0.006, h: 0.024, shape: 'rect', col: '#ffe8d8', edge: '#ffe8d8', lift: 0.0085 }, { x: 0.01, w: 0.005, h: 0.02, shape: 'rect', col: '#ffe8d8', edge: '#ffe8d8', lift: 0.0085 }, { x: -0.01, w: 0.005, h: 0.02, shape: 'rect', col: '#ffe8d8', edge: '#ffe8d8', lift: 0.0085 }]);
  });
};

// ---- 도깨비 밤장의 꾸미기
// 도깨비 감투: 기운 자국투성이 밤빛 감투. 붉은 헝겊을 덧댄 자리 때문에 들킨다. 앞에 작은 뿔 둘
COSTUME.head.gamtu = (s) => {
  s.cover = 'cap';
  s.extras.push((B, ctx) => {
    const R = ctx.d.headR, o = { bone: 'head' }, S = dome(B, ctx, [[1.15, 0.02], [1.2, 0.26], [1.17, 0.62], [1.12, 1.0], [0.98, 1.24], [0.6, 1.32], [0, 1.3]], '#34416e');
    rim(B, ctx, '#1f2846', 1.2, 0.06, 0.15);
    // 기운 헝겊: 붉은 것 하나와 빛바랜 것 셋. 둘레를 굵은 실로 시쳤다
    for (const [a, f, w, h, c, r] of [[1.12, 1.7, 0.062, 0.056, '#d8402f', 0.18], [2.3, 1.5, 0.05, 0.05, '#6a83c0', -0.2], [0.12, 1.9, 0.052, 0.046, '#8a6ab0', 0.3], [4.3, 1.6, 0.06, 0.05, '#5a9a8a', 0.1]]) {
      decal(B, S, a, f, [{ w, h, shape: 'rect', rot: r, col: c, edge: c, lift: 0.004 }]);
      const st = []; for (const e of [-1, 1]) for (const k of [-0.6, 0, 0.6]) st.push([k * w * 0.5, e * h * 0.5, 0], [e * w * 0.5, k * h * 0.5, PI / 2]); decal(B, S, a, f, st.map(([x, y, q]) => ({ x: x * Math.cos(r) - y * Math.sin(r), y: x * Math.sin(r) + y * Math.cos(r), w: 0.0045, h: 0.015, shape: 'leaf', rot: r + q, col: '#fff0d0', edge: '#fff0d0', lift: 0.0065 })));
    }
    for (const x of [1, -1]) B.sweep(Array.from({ length: 8 }, (_, i) => { const u = i / 7; return { p: headAt(ctx, x * (0.42 + u * 0.16), 0.86 + u * 0.72, 0.94 + Math.sin(u * 1.5) * 0.1 - u * 0.12), r: R * 0.15 * (1 - u * 0.86) * (i % 2 ? 1.1 : 1), col: u < 0.4 ? '#8a3a34' : u < 0.75 ? '#e8a060' : '#fff0c0' }; }), { seg: 9, bone: 'head', capStart: 'round', capEnd: 'round' });
    // 정수리의 매듭과 옆에 늘어뜨린 끈
    B.orb(0.022, '#d8402f', { ...o, pos: headAt(ctx, 0, 1.36, -0.07) }, 10, 8);
    for (const [y, r] of [[0.2, 0.016], [-0.02, 0.013], [-0.2, 0.011]]) B.orb(r, y > 0.1 ? '#ffcf4a' : '#8ff0e0', { ...o, pos: headAt(ctx, 1.22, y, 0.1) }, 8, 6);
    B.tube(headAt(ctx, 1.22, 0.3, 0.1), headAt(ctx, 1.22, -0.2, 0.1), 0.003, 0.003, 5, '#d8402f', o); B.cone(0.015, 0.05, 7, '#d8402f', { ...o, pos: headAt(ctx, 1.22, -0.48, 0.1) });
  });
};
// 도깨비 방망이: 등에 비스듬히 멘 큰 방망이. 금테 두 줄과 혹, 자루 끝의 색실
COSTUME.back.club = (s) => {
  s.extras.push((B, ctx) => {
    const o = { bone: 'chest' }, a = -0.66, dx = Math.sin(a), dy = Math.cos(a), P = (t, k = 0, z = 0) => [dx * t + dy * k, 0.03 + dy * t - dx * k, -0.19 - t * 0.03 + z], prof = [[-0.5, 0.02], [-0.3, 0.024], [-0.08, 0.036], [0.12, 0.062], [0.34, 0.088], [0.5, 0.092], [0.58, 0.074], [0.62, 0.03]];
    const rAt = (t) => { for (let i = 1; i < prof.length; i++) if (t <= prof[i][0]) { const [t0, r0] = prof[i - 1], [t1, r1] = prof[i]; return lerp(r0, r1, (t - t0) / (t1 - t0)); } return 0.03; };
    B.sweep(Array.from({ length: 24 }, (_, i) => { const t = lerp(-0.5, 0.62, i / 23); return { p: P(t), r: rAt(t), col: t < -0.16 ? '#4a2a1c' : mix('#8a5232', '#a86a40', 0.5 + 0.5 * Math.sin(i * 1.9)) }; }), { seg: 16, bone: 'chest', ref: [0, 0, 1], capStart: 'round', capEnd: 'round' });
    const q = new THREE.Quaternion().setFromUnitVectors(V().set(0, 0, 1), V().set(dx, dy, -0.03).normalize()), e = new THREE.Euler().setFromQuaternion(q), rot = [e.x, e.y, e.z];
    for (const t of [0.02, 0.3, 0.52]) B.add(new THREE.TorusGeometry(rAt(t) + 0.004, 0.0115, 7, 26), '#ffcf4a', { ...o, pos: P(t), rot });
    for (let i = 0; i < 16; i++) { const g = i * 2.4, t = 0.08 + (i / 16) * 0.44, r = rAt(t); if (Math.abs(t - 0.3) < 0.03) continue; B.orb(0.019, i % 4 ? '#c98a56' : '#ffcf4a', { ...o, pos: P(t, Math.cos(g) * r, Math.sin(g) * r) }, 8, 6); }
    // 자루에 감은 붉은 끈과 색실
    for (let i = 0; i < 5; i++) B.add(new THREE.TorusGeometry(0.025, 0.006, 5, 14), i % 2 ? '#d8402f' : '#f4e6c8', { ...o, pos: P(-0.42 + i * 0.035), rot });
    const e0 = P(-0.52); for (const [x, c, l] of [[-0.016, '#d8302f', 0.13], [0, '#ffcf4a', 0.16], [0.016, '#3f7fdc', 0.12]]) B.tube(e0, [e0[0] + x * 1.8, e0[1] - l, e0[2] - 0.005], 0.0055, 0.009, 5, c, o);
    strap(B, ctx, '#5a2f24', 0.022);
  });
};
// 도깨비불 세 알: 어깨 뒤에 푸른 불 셋이 꼬리를 끌며 떠다닌다
const WISP = [['wispA', [0.23, 0.3, -0.2], 0.056, [0.7, 0.6, -0.42]], ['wispB', [-0.27, 0.16, -0.18], 0.048, [-0.8, 0.35, -0.42]], ['wispC', [0.03, 0.44, -0.25], 0.042, [0.08, 0.85, -0.5]]];
COSTUME.back.dokbul = (s) => {
  s.rigs.push(() => ({ bones: WISP.map(([n, p]) => [n, 'chest', p[0] * 0.4, p[1] * 0.4, -0.13]), dangles: WISP.map(([n, , , rest], i) => ({ name: n, rest, grav: -0.12, hold: 0.95, drag: 0.12, k: 24 + i * 5, damp: 2.9, max: 0.8, sway: 0.42 + i * 0.06, limit: (v) => { if (v.z > -0.2) v.z = -0.2; } })) }));
  s.extras.push((B) => { for (const [n, p, r] of WISP) { const m = r > 0.05; B.orb(r * 0.2, '#0f2a44', { bone: n, pos: [p[0] + r * 0.3, p[1] + r * 0.1, p[2] - r * 1.02], scale: [1, 1.4, 0.5] }, 7, 5); B.orb(r * 0.2, '#0f2a44', { bone: n, pos: [p[0] - r * 0.34, p[1] + r * 0.1, p[2] - r * 1.02], scale: [1, m ? 0.35 : 1.4, 0.5] }, 7, 5); } });
  s.glow.push((G) => { for (const [n, [x, y, z], r] of WISP) {
    G.orb(r, '#5fe8ff', { bone: n, pos: [x, y, z], color2: '#c8fff6' }, 14, 11);
    // 위로 타오르는 불꼬리
    for (const [a, h, w] of [[0, 2.7, 0.8], [2.2, 1.9, 0.5], [4.3, 2.1, 0.5]]) G.sweep([0, 0.3, 0.6, 0.85, 1].map((u) => ({ p: [x + Math.cos(a) * r * 0.45 * (a ? 1 : 0) + Math.sin(u * 4 + a) * r * 0.28 * u, y + r * (0.35 + u * h), z + Math.sin(a) * r * 0.4 * (a ? 1 : 0)], r: r * w * (1 - Math.pow(u, 1.3) * 0.95), col: u < 0.4 ? '#8ff4ff' : u < 0.8 ? '#4fc0ff' : '#5a8aff' })), { seg: 8, bone: n, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
  } });
};

// ---- 미리내의 꾸미기
// 은하 두루마기: 짙은 밤빛 비단을 비스듬히 가로지르는 은하와 북두칠성
const NIGHT_C = ['#2b3a8c', '#1c2560', '#141a48'];
const RIVER = [[290, 0.5], [312, 0.85], [334, 1.3], [356, 1.8], [380, 2.3], [404, 2.75], [430, 3.15], [460, 3.4], [492, 3.4], [524, 3.1], [556, 2.6], [588, 2.0], [618, 1.4]];
COSTUME.body.miri = (s) => {
  robe({ coat: NIGHT_C[1], coat2: NIGHT_C[0], coatLen: 0.78, coatFlare: 0.33, trim: '#dfe8ff', hem: '#b8a8f4', sash: '#8f7bf0', sashLen: 0.56, pants: '#eef2ff', sleeve: 'wide', cuff: '#dfe8ff' })(s);
  s.extras.push((B, ctx) => {
    const C = ctx.coat, T = ctx.torso, L = ctx.L;
    // 은하: 겹겹이 놓인 구름 같은 빛
    const flow = (S, pts, k) => {
      for (const [w, col, l] of [[0.09, '#3f4bb0', 0.004], [0.06, '#6f62d8', 0.0054], [0.031, '#c48cf0', 0.0066], [0.011, '#ffe0fa', 0.0076]]) B.band(S, pts.map(([a, f]) => [a * D2R, f]), w * k, col, { lift: l, sub: 3 });
    };
    // 자락은 주름을 따라 놓은 구름 조각을 겹쳐 잇는다
    const puff = (t) => { const q = t * (RIVER.length - 1), k = Math.min(RIVER.length - 2, Math.floor(q)); return [lerp(RIVER[k][0], RIVER[k + 1][0], q - k), lerp(RIVER[k][1], RIVER[k + 1][1], q - k)]; };
    for (const [n, w, h, col, l] of [[20, 0.15, 0.078, '#3f4bb0', 0.004], [20, 0.13, 0.05, '#6f62d8', 0.0052], [22, 0.12, 0.026, '#c48cf0', 0.0064], [22, 0.105, 0.009, '#ffe0fa', 0.0074]]) for (let k = 0; k < n; k++) { const [a, f] = puff((k + 0.5) / n), [b, g] = puff(Math.min(1, (k + 1) / n)), p0 = C.point(a * D2R, f), p1 = C.point(b * D2R, g), q = 1 + Math.sin(k * 2.3) * 0.16; decal(B, C, a * D2R, f, [{ w: w * (0.55 + 0.45 * f / 3.4), h: h * q, shape: l > 0.006 ? 'leaf' : 'disc', rot: Math.atan2(p1.y - p0.y, Math.hypot(p1.x - p0.x, p1.z - p0.z)) + (l > 0.006 ? PI / 2 : 0), ...(l > 0.006 ? { w: h * q, h: w * 1.15 } : {}), col, edge: col, lift: l }]); }
    flow(T, [[118, T.atY(L.yW + 0.05)], [92, T.atY(L.yW + 0.12)], [66, T.atY(L.yC)], [42, T.atY(L.yC + 0.07)], [22, T.atY(L.ySh - 0.01)]], 0.6);
    for (const [Ln] of SIDES) { const A = ctx.arms[Ln]; flow(A, [[0, A.atY(L.ySh - 0.3)], [70, A.atY(L.ySh - 0.35)], [140, A.atY(L.ySh - 0.4)], [210, A.atY(L.ySh - 0.41)], [290, A.atY(L.ySh - 0.36)], [359, A.atY(L.ySh - 0.3)]], 0.62); }
  });
  s.glow.push((G, ctx) => {
    const C = ctx.coat, T = ctx.torso, L = ctx.L, tw = (S, a, f, r, c = '#ffffff') => decal(G, S, a * D2R, f, [0, 1].map((i) => ({ w: r * 0.8, h: r * 3.1, shape: 'leaf', rot: i * PI / 2, col: c, edge: c, lift: 0.0085 + i * 0.0006 }))), dot = (S, a, f, r, c) => decal(G, S, a * D2R, f, [{ w: r * 2, h: r * 2, shape: 'disc', col: c, edge: c, lift: 0.0085 }]);
    // 앞자락의 북두칠성
    const DIP = [[36, 4.0], [32, 3.3], [46, 3.05], [51, 3.62], [62, 3.75], [70, 3.5], [82, 3.35]]; DIP.forEach(([a, f], i) => tw(C, a, f, i === 3 ? 0.011 : 0.016, '#fff3c0'));
    for (const [a, f, r] of [[120, 1.1, 0.012], [150, 2.0, 0.014], [190, 4.0, 0.015], [214, 1.2, 0.012], [246, 3.5, 0.015], [282, 2.7, 0.013], [300, 3.9, 0.014], [336, 3.1, 0.012], [350, 4.2, 0.013], [96, 2.1, 0.012]]) tw(C, a, f, r, a % 4 ? '#dfeaff' : '#ffffff');
    RIVER.forEach(([a, f], i) => { dot(C, a + 5, f + 0.16, 0.0052, '#fff6d8'); dot(C, a - 4, f - 0.18, 0.0042, '#cfe4ff'); if (i % 3 === 0) tw(C, a, f, 0.011, '#ffffff'); });
    for (const [a, y, r] of [[52, 0.05, 0.012], [34, 0.0, 0.009], [66, -0.05, 0.009], [118, 0.04, 0.011], [140, -0.03, 0.009], [230, 0.03, 0.012], [300, 0.0, 0.01]]) tw(T, a, T.atY(L.yC + y), r, '#fff6d8');
    for (const [Ln] of SIDES) { const A = ctx.arms[Ln]; for (const [y, a, r] of [[-0.12, 80, 0.009], [-0.2, 200, 0.009], [-0.31, 90, 0.011], [-0.39, 140, 0.012], [-0.36, 280, 0.011], [-0.43, 30, 0.011]]) tw(A, a, A.atY(L.ySh + y), r, '#ffffff'); }
  });
};
// 북두 관: 밤빛 관 위에 일곱 별이 떠서 제자리를 지킨다
const DIPS = [[0.62, 0.3], [0.66, -0.06], [0.24, -0.2], [0.13, 0.12], [-0.2, 0.2], [-0.5, 0.16], [-0.86, -0.1]];
const dipAt = (R, [x, y]) => [x * R * 1.75, (y + 0.62) * R * 1.75, -Math.abs(x) * 0.02];
COSTUME.head.bukdu = (s) => {
  s.rigs.push((d, L) => ({ bones: [['dip', 'head', 0, L.hc[1] + d.headR * 1.3, L.hc[2] - d.headR * 0.3]], dangles: [{ name: 'dip', rest: [0, 0.95, -0.14], grav: -0.1, hold: 1.6, drag: 0.05, k: 34, damp: 3.6, max: 0.35, sway: 0.16 }] }));
  s.extras.push((B, ctx) => {
    const R = ctx.d.headR;
    // 정수리에 얹은 작은 관: 은테를 두른 밤빛 통에 봉우리 다섯이 솟는다
    const cz = -0.2, y0 = 0.86, pt = (a, k, y) => headAt(ctx, Math.sin(a) * k, y, cz + Math.cos(a) * k);
    const loop = (y, k, r, col) => { const q = []; for (let i = 0; i <= 24; i++) q.push({ p: pt((i / 24) * TAU, k, y), r: r * R, col }); B.sweep(q, { seg: 6, bone: 'head', ref: [0, 1, 0] }); };
    B.lathe([[0.62, 0], [0.66, 0.2], [0.6, 0.42], [0.36, 0.5], [0, 0.52]].map(([r, y]) => [r * R, y * R]), 24, '#1c2560', { bone: 'head', pos: headAt(ctx, 0, y0, cz), color2: '#33409a' });
    loop(y0 + 0.03, 0.66, 0.05, '#dfe8ff'); loop(y0 + 0.24, 0.67, 0.022, '#ffe08a');
    for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.52, h = [0.86, 0.62, 0.5, 0.36][Math.abs(i - 3)], w = 0.2 - Math.abs(i - 3) * 0.018; B.sweep([0, 0.35, 0.7, 1].map((t) => ({ p: pt(a, 0.66 + t * 0.16, y0 + 0.14 + h * t), rx: w * R * (1 - t * t * 0.93), rz: 0.034 * R, col: mix('#2b3a8c', '#b48af4', t) })), { seg: 8, bone: 'head', ref: [Math.sin(a), 0, Math.cos(a)], capStart: 'flat', capEnd: 'round' }); }
    // 뒤로 드리운 띠 둘
    for (const sx of [1, -1]) B.sweep([0, 0.3, 0.65, 1].map((t) => ({ p: headAt(ctx, sx * (0.3 + t * 0.26), y0 + 0.1 - t * 1.5, cz - 0.62 - Math.sin(t * 2.4) * 0.5), rx: 0.1 * R, rz: 0.014 * R, col: mix('#8f7bf0', '#dfe8ff', t) })), { seg: 6, bone: 'head', ref: [0, 0, -1], capStart: 'flat', capEnd: 'flat' });
    // 별을 잇는 은실
    const P = DIPS.map((q) => dipAt(R, q)); for (const [i, j] of [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [4, 5], [5, 6]]) B.tube(P[i], P[j], 0.0034, 0.0034, 5, '#a8b8f8', { bone: 'dip' });
  });
  s.glow.push((G, ctx) => {
    const R = ctx.d.headR;
    DIPS.forEach((q, i) => { const p = dipAt(R, q), r = i === 3 ? 0.021 : 0.031; star5(G, p, r, '#fff0a8', 'z', PI / 2, { bone: 'dip' }); G.orb(r * 0.42, '#ffffff', { bone: 'dip', pos: p }, 8, 6); });
    star(G, headAt(ctx, 0, 1.2, 0.56), 0.026, '#fff6d8', 'z', { bone: 'head' });
  });
};
// 삼족오 날개: 꺼지지 않는 해를 등지고 펼친 검은 날개
const QUILL = [[0.98, 0.6, 0.062], [0.94, 0.44, 0.066], [0.88, 0.28, 0.068], [0.79, 0.13, 0.068], [0.68, 0.0, 0.066], [0.56, -0.12, 0.062], [0.43, -0.21, 0.056], [0.3, -0.26, 0.05]];
const bent = (sx, x, y, z = 0) => [sx * x * 0.8, y + 0.06, -0.03 - x * 0.42 + z];
function plumes(B, bone, sx, lit) {
  QUILL.forEach(([x, y, w], i) => {
    const rx = 0.06 + i * 0.012, ry = 0.13 - i * 0.02, seg = (t) => bent(sx, lerp(rx, x, t), lerp(ry, y, t) + Math.sin(t * PI) * 0.05, -i * 0.004);
    const Q = lit ? [[0.8, 0.6, '#ff6a2a'], [0.88, 0.62, '#ffb03a'], [0.95, 0.44, '#ffe07a'], [1.03, 0.06, '#fff6c0']] : [[0, 0.5, '#3a3560'], [0.3, 0.9, '#231f3e'], [0.62, 1, '#1a1730'], [0.84, 0.8, '#3a1f34'], [0.98, 0.12, '#8a2f2a']];
    B.sweep(Q.map(([t, k, col]) => ({ p: seg(t), rx: w * k * (lit ? 0.7 : 0.86), rz: lit ? 0.0085 : 0.0065, col })), { seg: 8, bone, ref: [sx * 0.46, 0, 0.88], capStart: 'round', capEnd: 'round' });
  });
  if (lit) return;
  for (let i = 0; i < 6; i++) { const t = i / 5, a = bent(sx, 0.08 + t * 0.5, 0.17 + Math.sin(t * PI * 0.8) * 0.13 + t * 0.12, 0.012), b = bent(sx, 0.17 + t * 0.52, 0.02 + t * 0.22, 0.006); B.sweep([0, 0.5, 1].map((u) => ({ p: a.map((v, k) => lerp(v, b[k], u)), rx: 0.036 * (1 - u * u * 0.85), rz: 0.0095, col: mix('#4a4478', '#231f3e', u) })), { seg: 8, bone, ref: [sx * 0.46, 0, 0.88], capStart: 'round', capEnd: 'round' }); }
  B.sweep([0, 0.25, 0.5, 0.75, 1].map((t) => ({ p: bent(sx, 0.02 + t * 0.66, 0.09 + Math.sin(t * 2.2) * 0.2 + t * 0.14, 0.014), r: 0.03 * (1 - t * 0.62), col: mix('#5a5288', '#2c2748', t) })), { seg: 9, bone, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' });
}
COSTUME.back.samjogo = (s) => {
  s.rigs.push(() => ({ bones: SIDES.map(([n, sx]) => ['wing' + n, 'chest', sx * 0.03, 0.06, -0.115]), dangles: SIDES.map(([n, sx]) => ({ name: 'wing' + n, rest: [sx * 0.86, 0.3, -0.42], grav: 0.1, hold: 1.25, drag: 0.07, k: 44, damp: 4, max: 0.75, sway: 0.26, limit: (v) => { if (v.z > -0.26) v.z = -0.26; if (v.x * sx < 0.35) v.x = 0.35 * sx; } })) }));
  s.extras.push((B, ctx) => {
    for (const [n, sx] of SIDES) plumes(B, 'wing' + n, sx, false);
    const o = { bone: 'chest', rot: [0.12, 0, 0] }; B.add(new THREE.TorusGeometry(0.168, 0.011, 7, 34), '#c8402a', { ...o, pos: [0, 0.12, -0.2] }); B.add(new THREE.TorusGeometry(0.118, 0.006, 6, 28), '#f0a030', { ...o, pos: [0, 0.12, -0.206] });
    strap(B, ctx, '#3a1f34', 0.02);
  });
  s.glow.push((G) => {
    for (const [n, sx] of SIDES) plumes(G, 'wing' + n, sx, true);
    G.add(new THREE.CircleGeometry(0.105, 28), '#ff8a3a', { bone: 'chest', rot: [PI + 0.12, 0, 0], pos: [0, 0.12, -0.207] }); G.add(new THREE.CircleGeometry(0.074, 24), '#ffd45a', { bone: 'chest', rot: [PI + 0.12, 0, 0], pos: [0, 0.12, -0.2105] });
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, r = i % 2 ? 0.2 : 0.215; G.cone(i % 2 ? 0.011 : 0.015, i % 2 ? 0.045 : 0.07, 5, i % 2 ? '#ff7a2e' : '#ffc04a', { bone: 'chest', pos: [Math.cos(a) * r, 0.12 + Math.sin(a) * r, -0.2 - Math.sin(a) * 0.024], rot: [0, 0, a - PI / 2] }); }
  });
};
// 별똥 신: 코끝에 별을 단 밤빛 비단신. 뒤축에서 별똥 꼬리가 흐른다
const starShoe = (B, ctx, ft, a, lit) => {
  if (!lit) {
    B.sweep([[-0.072, 0.042], [0.0, 0.054], [0.07, 0.058], [0.14, 0.047], [0.2, 0.018]].map(([z, r]) => ({ p: [0, a + 0.013, z], rx: r, rz: 0.015, col: '#dfe8ff' })), { seg: 10, bone: ft, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' });
    B.sweep([[0.13, 0.03, 0.03], [0.18, 0.044, 0.021], [0.214, 0.072, 0.013], [0.216, 0.1, 0.006]].map(([z, y, r]) => ({ p: [0, a + y, z], r, col: '#3a4ab0' })), { seg: 8, bone: ft, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
    for (const q of [1, -1]) B.sweep([[-0.06, 0.085, 0.045], [0.0, 0.07, 0.053], [0.06, 0.064, 0.044], [0.1, 0.07, 0.02]].map(([z, y, x]) => ({ p: [q * x, a + y, z], r: 0.0062, col: '#ffe08a' })), { seg: 5, bone: ft, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' });
    return;
  }
  star5(B, [0, a + 0.112, 0.214], 0.026, '#ffe58a', 'z', PI / 2, { bone: ft }); B.orb(0.01, '#ffffff', { bone: ft, pos: [0, a + 0.112, 0.216] }, 8, 6);
  for (const [x, y, z, r] of [[0.054, 0.04, 0.03, 0.007], [-0.054, 0.04, 0.03, 0.007], [0.05, 0.046, 0.085, 0.005], [-0.05, 0.046, 0.085, 0.005], [0.046, 0.052, -0.03, 0.006], [-0.046, 0.052, -0.03, 0.006]]) B.orb(r, '#fff6d8', { bone: ft, pos: [x, a + y, z] }, 6, 5);
  for (const [x, l, w, y] of [[0, 0.17, 0.02, 0.055], [0.022, 0.11, 0.012, 0.035], [-0.022, 0.11, 0.012, 0.035]]) B.sweep([[0, 1], [0.35, 0.86], [0.7, 0.46], [1, 0.05]].map(([t, k]) => ({ p: [x, a + y + t * t * 0.07, -0.07 - t * l], r: w * k, col: t < 0.3 ? '#fff6d8' : t < 0.6 ? '#ffd27a' : '#8fa8ff' })), { seg: 7, bone: ft, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
};
COSTUME.feet.star = { set: { boots: '#2b3a8c', sole: '#dfe8ff' }, fn: eachFoot((B, ctx, S, ft, sx, a) => starShoe(B, ctx, ft, a, false)), glow: eachFoot((B, ctx, S, ft, sx, a) => starShoe(B, ctx, ft, a, true)) };

// ---- 새로 드러난 땅의 꾸미기
const hoop = (B, ctx, y, k, r, col, o = {}) => { const R = ctx.d.headR, z = o.z || 0, n = o.n || 40; B.sweep(Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * TAU, dy = o.wave ? o.wave(a) : 0, e = o.twist ? Math.cos(a * o.twist[0] + (o.twist[2] || 0)) * o.twist[1] : 0, q = o.twist ? Math.sin(a * o.twist[0] + (o.twist[2] || 0)) * o.twist[1] : 0; return { p: headAt(ctx, Math.sin(a) * (k + e), y + dy + q, z + Math.cos(a) * (k + e)), r: r * R, col }; }), { seg: 6, bone: 'head', ref: [0, 1, 0] }); };
// 항아리 모자: 옹기 독을 거꾸로 눌러썼다. 금줄까지 그대로다
COSTUME.head.hangari = (s) => {
  s.extras.push((B, ctx) => {
    const R = ctx.d.headR, o = { bone: 'head' }, z = -0.07, H = (x, y, q) => headAt(ctx, x, y, q + z), ln = (l) => l.map(([r, y]) => [r * R, y * R]);
    B.lathe(ln([[1.22, 0.02], [1.36, 0], [1.42, 0.06], [1.4, 0.15], [1.24, 0.22], [1.26, 0.3], [1.42, 0.55], [1.44, 0.85], [1.32, 1.18], [1.06, 1.45], [0.8, 1.58], [0.78, 1.66], [0.6, 1.68], [0, 1.64]]), 36, '#6e3c26', { ...o, pos: H(0, 0.28, 0), color2: '#9a5c36' });
    for (const [y, k] of [[0.86, 1.445], [1.0, 1.44]]) hoop(B, ctx, y, k, 0.035, '#d8a468', { z, n: 72, wave: (a) => 0.045 * Math.sin(a * 9) }); hoop(B, ctx, 1.36, 1.34, 0.028, '#c08a54', { z });
    for (const q of [0, PI]) hoop(B, ctx, 0.56, 1.33, 0.06, q ? '#e0bc74' : '#b88c44', { z, n: 110, twist: [22, 0.055, q] });
    for (const [a, c] of [[0.35, 0], [-0.3, 1], [0.95, 1], [-0.95, 0], [2.2, 0], [-2.1, 1], [3.1, 0]]) { const p = H(Math.sin(a) * 1.44, 0.5, Math.cos(a) * 1.44); if (c) B.box(0.16 * R, 0.34 * R, 0.02 * R, '#fbf6e8', { ...o, pos: [p[0], p[1] - 0.17 * R, p[2]], rot: [0.08, a, 0.08] }); else B.sweep([[0, 0.04, '#4a7a34'], [0.2, 0.075, '#d8321e'], [0.6, 0.07, '#e8442a'], [1, 0.01, '#b81e14']].map(([t, r, col]) => ({ p: [p[0], p[1] - 0.36 * R * t, p[2] + 0.02 * R * Math.sin(t * 3)], r: r * R, col })), { ...o, seg: 8, ref: [0, 0, 1], capStart: 'round', capEnd: 'round' }); }
    for (const q of [1, -1]) B.sweep([[1.38, 0.98], [1.6, 0.92], [1.62, 1.12], [1.36, 1.2]].map(([x, y]) => ({ p: H(q * x, y, 0), r: 0.075 * R, col: '#8a5232' })), { ...o, seg: 8, ref: [0, 0, 1], capStart: 'round', capEnd: 'round' });
  });
};
// 산양뿔 띠: 털을 두른 머리띠 양옆에 감긴 뿔
COSTUME.head.yang = (s) => {
  s.extras.push((B, ctx) => {
    const R = ctx.d.headR, o = { bone: 'head' };
    for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU, y = 0.6 - 0.1 * Math.cos(a); B.orb(0.135 * R, i % 2 ? '#fdf6e8' : '#e8dcc4', { ...o, pos: headAt(ctx, Math.sin(a) * 1.13, y, Math.cos(a) * 1.1 - 0.05), scale: [1.05, 0.95 + 0.15 * (i % 3 === 0), 1] }, 9, 7); }
    for (const q of [1, -1]) {
      const N = 30, C = [1.42, 0.62, -0.12]; B.sweep(Array.from({ length: N + 1 }, (_, i) => { const t = i / N, a = PI * 0.62 + t * TAU * 1.12, rr = lerp(0.72, 0.3, Math.pow(t, 0.8)), w = lerp(0.32, 0.05, Math.pow(t, 0.85)) * (1 + 0.09 * (i % 2)); return { p: headAt(ctx, q * (C[0] - 0.42 + 0.72 * Math.pow(t, 1.25)), C[1] + Math.sin(a) * rr, C[2] + Math.cos(a) * rr), rx: w * 0.86 * R, rz: w * R, col: mix(i % 2 ? '#d8b684' : '#96704a', '#4a3626', t * t * 0.8) }; }), { ...o, seg: 10, ref: [q, 0, 0], capStart: 'round', capEnd: 'round' });
      const Q = headAt(ctx, q * 0.98, 0.42, 0.55); for (let j = 0; j < 3; j++) B.orb((0.06 - j * 0.008) * R, ['#3aa0b8', '#ffe0a0', '#e8604a'][j], { ...o, pos: [Q[0], Q[1] - j * 0.12 * R, Q[2]] }, 9, 7);
    }
    B.orb(0.15 * R, '#3aa0b8', { ...o, pos: headAt(ctx, 0, 0.56, 1.13), scale: [0.9, 1.1, 0.5], color2: '#9ae8f0' }, 12, 9);
  });
};
// 금닭의 볏관: 금관 위로 다섯 갈래 붉은 볏, 뒤로 휘어 내리는 꼬리깃
COSTUME.head.dak = (s) => {
  s.rigs.push((d, L) => ({ bones: [['dkA', 'head', 0, L.hc[1] + d.headR * 1.1, L.hc[2] - d.headR * 0.95], ['dkB', 'dkA', 0, d.headR * 0.55, -d.headR * 1.25]], dangles: [{ name: 'dkA', rest: [0, 0.5, -0.8], grav: 0, hold: 1.4, drag: 0.07, k: 44, damp: 4.4, max: 0.4, sway: 0.08 }, { name: 'dkB', rest: [0, -0.7, -0.7], grav: 0.3, hold: 0.7, drag: 0.1, k: 34, damp: 3.8, max: 0.9, sway: 0.2 }] }));
  const pl = (ctx, u, l, t) => { const a = 0.3 + t * 2.5, rr = 1.05 * l, z = -(1 - Math.cos(a * 0.9)) * rr, y = Math.sin(a - 0.3) * rr * 0.95 - t * t * 0.7 * l; return headAt(ctx, u * 0.16 - z * Math.sin(u * 0.5), 1.05 + y, -0.95 + z * Math.cos(u * 0.5)); };
  s.extras.push((B, ctx) => {
    const R = ctx.d.headR, o = { bone: 'head' }, hw = B.rig.world[B.rig.index.head], W = (z) => { const k = cl01((ctx.L.hc[2] - R * 1.6 - z) / (R * 0.8)); return { dkA: 1 - k, dkB: k }; };
    B.lathe([[1.13, 0], [1.2, 0.02], [1.18, 0.3], [1.1, 0.4], [1.02, 0.4]].map(([r, y]) => [r * R, y * R]), 34, '#f0b63a', { ...o, pos: headAt(ctx, 0, 0.44, -0.07), color2: '#ffe08a' }); hoop(B, ctx, 0.48, 1.2, 0.045, '#fff0b8', { z: -0.07 }); hoop(B, ctx, 0.8, 1.13, 0.04, '#c8842a', { z: -0.07 });
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; B.orb(0.06 * R, i % 2 ? '#e8382e' : '#2fae98', { ...o, pos: headAt(ctx, Math.sin(a) * 1.2, 0.64, Math.cos(a) * 1.2 - 0.07), scale: [1, 1.2, 1] }, 8, 6); }
    // 볏
    [[0.72, 0.42, 0.5], [0.4, 0.72, 0.28], [0.02, 0.92, 0.0], [-0.36, 0.84, -0.3], [-0.68, 0.58, -0.62]].forEach(([z, l, a]) => B.sweep([[-0.3, 0.16], [0, 0.22], [0.4, 0.17], [0.78, 0.085], [1, 0.012]].map(([t, r], j) => ({ p: headAt(ctx, 0, 0.98 + Math.cos(a) * l * t, z - 0.05 + Math.sin(a) * l * t - 0.12 * t * t), rx: r * R, rz: r * R * 0.42, col: ['#a81c20', '#d8282a', '#f04a34', '#ff7a3a', '#ffc05a'][j] })), { ...o, seg: 9, ref: [0, 0, 1], capStart: 'round', capEnd: 'round' }));
    B.sweep([[0.86, 0.1], [0.4, 0.17], [-0.1, 0.18], [-0.6, 0.16], [-0.9, 0.08]].map(([z, r]) => ({ p: headAt(ctx, 0, 0.98 + 0.12 * (1 - z * z), z - 0.05), rx: r * R, rz: r * R * 0.5, col: '#c8242a' })), { ...o, seg: 8, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' });
    // 꼬리깃 일곱
    const PAL = [['#0f3a3c', '#1f8a78', '#4ad0b0', '#ffd86a'], ['#6a1418', '#c8282a', '#ff6a2a', '#ffd86a'], ['#8a5418', '#e8a02c', '#ffd86a', '#fff4c0']];
    for (let i = 0; i < 7; i++) { const u = (i - 3) / 3, l = 1.25 - 0.28 * u * u, cs = PAL[i % 3]; B.sweep(Array.from({ length: 13 }, (_, j) => { const t = j / 12, p = pl(ctx, u, l, t), k = Math.min(2, Math.floor(t * 3)); return { p: [p[0] + hw.x, p[1] + hw.y, p[2] + hw.z], rx: 0.13 * R * Math.pow(Math.sin(PI * (0.12 + 0.85 * t)), 0.55), rz: 0.022 * R, col: mix(cs[k], cs[k + 1], t * 3 - k), w: W(p[2]) }; }), { seg: 6, ref: [Math.cos(u * 0.5), 0, Math.sin(u * 0.5)], capStart: 'flat', capEnd: 'flat' }); }
  });
  s.glow.push((G, ctx) => { const R = ctx.d.headR, W = (n) => G.rig.world[G.rig.index[n]], h = W('head'), b = W('dkB'); [[0.72, 0.42, 0.5], [0.4, 0.72, 0.28], [0.02, 0.92, 0], [-0.36, 0.84, -0.3], [-0.68, 0.58, -0.62]].forEach(([z, l, a]) => G.orb(0.05 * R, '#ffe08a', { bone: 'head', pos: headAt(ctx, 0, 0.98 + Math.cos(a) * l * 1.02, z - 0.17 + Math.sin(a) * l * 1.02) }, 8, 6)); for (const i of [1, 3, 5]) { const u = (i - 3) / 3; const p = pl(ctx, u, 1.25 - 0.28 * u * u, 0.95); G.orb(0.07 * R, '#ffd86a', { bone: 'dkB', pos: [p[0] + h.x - b.x, p[1] + h.y - b.y, p[2] + h.z - b.z], scale: [0.8, 1.3, 0.8] }, 8, 6); } });
};
// 해바라기 갓: 통째로 얹은 큰 해바라기
COSTUME.head.haebaragi = (s) => {
  s.extras.push((B, ctx) => {
    const R = ctx.d.headR, T = -0.16, o = { bone: 'head' }, P = (r, a, y) => { const z = Math.cos(a) * r; return headAt(ctx, Math.sin(a) * r, 0.78 + y - z * T * -1 * -1, z - 0.1); };
    const petal = (N, r0, l, w, y0, y1, ph, c0, c1) => { for (let i = 0; i < N; i++) { const a = ((i + ph) / N) * TAU, L1 = l * (0.92 + 0.14 * ((i * 7) % 5) / 5); B.sweep([[0, 0.4], [0.3, 0.92], [0.6, 1], [0.86, 0.6], [1, 0.06]].map(([t, k]) => ({ p: P(r0 + L1 * t, a, lerp(y0, y1, t) + 0.12 * Math.sin(t * PI)), rx: w * k * R, rz: 0.02 * R, col: mix(c0, c1, t) })), { ...o, seg: 6, ref: [Math.cos(a), 0, -Math.sin(a)], capStart: 'flat', capEnd: 'flat' }); } };
    petal(13, 0.95, 1.2, 0.24, -0.02, -0.34, 0.5, '#4a7a2c', '#a8c85a'); petal(18, 0.92, 1.28, 0.27, 0.05, -0.12, 0, '#e8861a', '#ffd84a'); petal(17, 0.9, 1.05, 0.25, 0.12, 0.12, 0.5, '#f09a1a', '#ffe06a');
    B.lathe([[1.05, 0], [1.14, 0.12], [1.06, 0.34], [0.8, 0.56], [0.42, 0.68], [0, 0.71]].map(([r, y]) => [r * R, y * R]), 30, '#4a2c1c', { ...o, pos: headAt(ctx, 0, 0.72, -0.1), rot: [T, 0, 0], color2: '#7a4e30' });
    for (let i = 0; i < 62; i++) { const a = i * 2.39996, r = 1.08 * Math.sqrt((i + 0.5) / 62), y = 0.71 * Math.sqrt(Math.max(0, 1 - Math.pow(r / 1.14, 2.4))); B.orb(0.062 * R, i % 4 === 0 ? '#ffc86a' : i % 2 ? '#a8703a' : '#6a4228', { ...o, pos: P(r, a, y - 0.02), scale: [1, 0.75, 1] }, 6, 5); }
    for (const q of [1, -1]) B.sweep([[1.0, 0.5, 0.35, 0.05], [1.04, 0.0, 0.42, 0.06], [0.72, -0.62, 0.62, 0.055], [0.1, -1.06, 0.74, 0.05]].map(([x, y, z, w]) => ({ p: headAt(ctx, q * x, y, z), rx: w * R, rz: 0.02 * R, col: '#7ab04a' })), { ...o, seg: 6, ref: [0, 0, 1], capStart: 'round', capEnd: 'round' });
  });
};
// 방울 고깔: 흰 종이 고깔에 꽃 세 송이, 끝에 달랑이는 놋방울
COSTUME.head.kkokkal = (s) => {
  s.rigs.push((d, L) => ({ bones: [['kkB', 'head', 0, L.hc[1] + d.headR * 2.75, L.hc[2] - d.headR * 0.62]], dangles: [{ name: 'kkB', rest: [0, -1, -0.15], grav: 1, hold: 0.3, drag: 0.1, k: 44, damp: 3, max: 1.4, sway: 0.2 }] }));
  s.extras.push((B, ctx) => {
    const R = ctx.d.headR, o = { bone: 'head' }, r0 = [[0.42, 1.2, 1.16, -0.05], [0.7, 1.1, 1.06, -0.08], [1.2, 0.78, 0.74, -0.14], [1.8, 0.44, 0.42, -0.26], [2.4, 0.18, 0.17, -0.42], [2.72, 0.05, 0.05, -0.6]];
    B.sweep(r0.map(([y, rx, rz, z], i) => ({ p: headAt(ctx, 0, y, z), rx: rx * R, rz: rz * R, col: mix('#ffffff', '#d8dcf4', i / 6) })), { ...o, seg: 26, ref: [0, 0, 1], capStart: null, capEnd: 'round', shape: (a) => 1 + 0.035 * Math.abs(Math.cos(a * 2)) });
    hoop(B, ctx, 0.46, 1.21, 0.075, '#3a4ab0', { z: -0.05 }); hoop(B, ctx, 0.58, 1.17, 0.03, '#ffe08a', { z: -0.05 });
    for (const [a, c] of [[0, '#ffc83a'], [0.62, '#e8483a'], [-0.62, '#4a7ad8']]) { const p = headAt(ctx, Math.sin(a) * 1.02, 0.86, Math.cos(a) * 1.0 - 0.06); for (let i = 0; i < 6; i++) { const t = (i / 6) * TAU; B.orb(0.12 * R, c, { ...o, pos: [p[0] + Math.cos(t) * 0.13 * R * Math.cos(a), p[1] + Math.sin(t) * 0.13 * R, p[2] - Math.cos(t) * 0.13 * R * Math.sin(a) + 0.02 * R], scale: [1, 1, 0.6] }, 8, 6); } B.orb(0.08 * R, '#fff6d0', { ...o, pos: [p[0] + Math.sin(a) * 0.07 * R, p[1], p[2] + Math.cos(a) * 0.09 * R] }, 8, 6); }
    // 방울
    const b = { bone: 'kkB' }; B.tube([0, 0.0, 0], [0, -0.16 * R, 0], 0.02 * R, 0.02 * R, 5, '#e8483a', b); B.orb(0.24 * R, '#d8a03a', { ...b, pos: [0, -0.38 * R, 0], color2: '#ffe08a' }, 16, 12); B.add(new THREE.TorusGeometry(0.235 * R, 0.03 * R, 6, 20), '#fff0b8', { ...b, pos: [0, -0.38 * R, 0], rot: [PI / 2, 0, 0] }); B.box(0.3 * R, 0.045 * R, 0.1 * R, '#2a1210', { ...b, pos: [0, -0.48 * R, 0.19 * R] }); B.box(0.3 * R, 0.045 * R, 0.1 * R, '#2a1210', { ...b, pos: [0, -0.48 * R, -0.19 * R] });
    for (const q of [1, -1]) B.sweep([[1.06, 0.42, 0.3, 0.05], [1.05, -0.1, 0.34, 0.05], [1.0, -0.75, 0.3, 0.065], [1.02, -1.3, 0.24, 0.075]].map(([x, y, z, w], i) => ({ p: headAt(ctx, q * x, y, z), rx: w * R, rz: 0.018 * R, col: i > 2 ? '#e8483a' : '#ffffff' })), { ...o, seg: 6, ref: [1, 0, 0], capStart: 'round', capEnd: 'flat' });
  });
};
// 해님 이불: 고깔잠모자를 쓰고 업혀 자는 해. 조각이불이 아래로 드리운다
COSTUME.back.ibul = (s) => {
  s.rigs.push(() => ({ bones: [['ibA', 'chest', 0, -0.05, -0.2], ['ibB', 'ibA', 0, -0.22, -0.03], ['ibC', 'chest', 0.07, 0.33, -0.23]], dangles: [{ name: 'ibA', rest: [0, -1, -0.2], grav: 0.9, hold: 0.7, drag: 0.1, k: 40, damp: 4.4, max: 0.7, sway: 0.05, limit: (v) => { if (v.z > -0.1) v.z = -0.1; } }, { name: 'ibB', rest: [0, -1, -0.18], grav: 0.8, hold: 0.5, drag: 0.12, k: 34, damp: 4, max: 0.9, sway: 0.08, limit: (v) => { if (v.z > -0.08) v.z = -0.08; } }, { name: 'ibC', rest: [0.7, 0.3, -0.2], grav: 0.5, hold: 0.7, drag: 0.1, k: 30, damp: 3.2, max: 0.9, sway: 0.2 }] }));
  s.extras.push((B, ctx) => {
    const c = { bone: 'chest' }, C = [0, 0.13, -0.25], rr = 0.135, P = (a, r, z) => [C[0] + Math.sin(a) * r, C[1] + Math.cos(a) * r, C[2] + z];
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, l = i % 2 ? 0.055 : 0.075; B.sweep([[0.85, 0.03], [1.05, 0.028], [1.05 + l / rr, 0.002]].map(([k, w], j) => ({ p: P(a, rr * k, 0.012), rx: w, rz: w * 0.5, col: ['#ff8a2a', '#ffb23e', '#ffe08a'][j] })), { ...c, seg: 7, ref: [Math.cos(a), -Math.sin(a), 0], capStart: 'round', capEnd: 'round' }); }
    B.orb(rr, '#ff9a34', { ...c, pos: C, scale: [1, 0.98, 0.62], color2: '#ffd45a' }, 26, 18);
    const F = (x, y, k = 1) => [C[0] + x, C[1] + y, C[2] - rr * 0.62 * Math.sqrt(Math.max(0.05, 1 - (x * x + y * y) / (rr * rr))) * k];
    for (const q of [1, -1]) { B.sweep(Array.from({ length: 7 }, (_, i) => { const t = i / 6; return { p: F(q * (0.03 + t * 0.045), 0.012 - Math.sin(t * PI) * 0.018, 1.02), r: 0.0052, col: '#6a2a14' }; }), { ...c, seg: 5, ref: [0, 0, 1], capStart: 'round', capEnd: 'round' }); for (const t of [0.2, 0.5, 0.8]) { const p = F(q * (0.03 + t * 0.045), 0.012 - Math.sin(t * PI) * 0.018, 1.02); B.tube(p, [p[0] + q * (t - 0.3) * 0.012, p[1] - 0.013, p[2] - 0.004], 0.0028, 0.0015, 4, '#6a2a14', c); } B.orb(0.022, '#ff6a4a', { ...c, pos: F(q * 0.082, -0.028, 0.96), scale: [1, 0.62, 0.35] }, 10, 7); }
    B.orb(0.013, '#8a2a1c', { ...c, pos: F(0, -0.035, 1), scale: [1, 0.8, 0.5] }, 9, 7);
    // 잠모자
    B.sweep([[-0.005, 0.205, -0.245, 0.098], [0.004, 0.25, -0.245, 0.078], [0.03, 0.3, -0.24, 0.05], [0.07, 0.33, -0.23, 0.024]].map(([x, y, z, r], i) => ({ p: [x, y, z], rx: r, rz: r * 0.72, col: i % 2 ? '#8f9cff' : '#5a6ad8' })), { ...c, seg: 14, ref: [0, 0, 1], capEnd: 'round' }); B.add(new THREE.TorusGeometry(0.096, 0.016, 7, 26), '#ffffff', { ...c, pos: [-0.005, 0.208, -0.245], rot: [PI / 2, 0, 0], scale: [1, 0.74, 1] });
    B.sweep([[0, 0, 0, 0.022], [0.045, -0.012, 0, 0.018], [0.075, -0.05, 0, 0.012]].map(([x, y, z, r]) => ({ p: [x, y, z], r, col: '#5a6ad8' })), { bone: 'ibC', seg: 9, ref: [0, 0, 1], capStart: 'round', capEnd: 'round' }); B.orb(0.028, '#ffffff', { bone: 'ibC', pos: [0.08, -0.07, 0] }, 10, 8);
    // 조각이불
    const Q = ['#ffd0dc', '#ffe08a', '#8fd0e8', '#b8e0a0', '#ffffff', '#d8b8f0', '#ffb28a'], nu = 6, nv = 8, pos = [], col = [], idx = [], k = new THREE.Color(), g = new THREE.BufferGeometry(), W = [];
    const f = (u, v) => { const a = (u - 0.5) * 2, w = 0.2 + 0.07 * v; return [a * w, 0.09 - v * 0.52, -0.2 - 0.1 * (1 - v) * Math.sqrt(1 - a * a * 0.8) - 0.055 - 0.03 * v + 0.05 * a * a - 0.012 * Math.sin(u * 14) * v]; };
    let n = 0; for (const th of [0, 1]) for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { k.set(th ? '#5a6ad8' : Q[(i * 3 + j * 5) % 7]); const e = 0.0, V = [[i / nu + e, j / nv + e], [(i + 1) / nu - e, j / nv + e], [i / nu + e, (j + 1) / nv - e], [(i + 1) / nu - e, (j + 1) / nv - e]].map(([u, v]) => { const p = f(u, v); if (th) p[2] += 0.014; return p; }); for (const p of V) { pos.push(...p); col.push(k.r, k.g, k.b); W.push(p[1]); } if (th) idx.push(n, n + 2, n + 1, n + 1, n + 2, n + 3); else idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); n += 4; }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); const yc = ctx.L.yC; B.add(g, null, { pos: [0, yc, 0], skin: (x, y) => { const q = y - yc, a = cl01((0.0 - q) / 0.1), b = cl01((-0.2 - q) / 0.12); return { chest: 1 - a, ibA: a * (1 - b), ibB: a * b }; } });
    for (let j = 1; j < nv; j++) for (const [i0, i1] of [[0, 1]]) B.sweep(Array.from({ length: 9 }, (_, i) => { const p = f(lerp(i0, i1, i / 8), j / nv), a = cl01(-p[1] / 0.1), b = cl01((-0.2 - p[1]) / 0.12); return { p: [p[0], p[1] + yc, p[2] - 0.002], r: 0.0035, col: '#ffffff', w: { chest: 1 - a, ibA: a * (1 - b), ibB: a * b } }; }), { seg: 4, ref: [0, 0, 1] });
    strap(B, ctx, '#8fd0e8');
  });
  s.glow.push((G) => { for (const [x, y, r] of [[0.16, 0.3, 0.011], [0.2, 0.36, 0.015], [0.25, 0.43, 0.019]]) star5(G, [x + 0.02, y, -0.27], r, '#fff0a8', 'z', PI / 2, { bone: 'chest' }); });
};
// 유리 꽃신: 맑은 하늘빛 신, 코끝에 유리꽃
const glassShoe = (B, ctx, ft, a, lit) => {
  if (!lit) {
    B.sweep([[-0.07, 0.04], [0.0, 0.052], [0.07, 0.056], [0.14, 0.046], [0.19, 0.018]].map(([z, r]) => ({ p: [0, a + 0.013, z], rx: r, rz: 0.015, col: '#e8f8ff' })), { seg: 10, bone: ft, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' });
    for (const q of [1, -1]) B.sweep([[-0.06, 0.082, 0.044], [0.0, 0.066, 0.052], [0.06, 0.06, 0.043], [0.1, 0.068, 0.018]].map(([z, y, x]) => ({ p: [q * x, a + y, z], r: 0.006, col: '#ffd0f0' })), { seg: 5, bone: ft, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' });
    B.sweep([[0.12, 0.034, 0.03], [0.17, 0.045, 0.02], [0.2, 0.066, 0.011]].map(([z, y, r]) => ({ p: [0, a + y, z], r, col: '#8fdcff' })), { seg: 8, bone: ft, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
    for (let i = 0; i < 6; i++) { const t = (i / 6) * TAU; B.sweep([[0, 0.006], [0.5, 0.013], [1, 0.002]].map(([k, w]) => ({ p: [Math.cos(t) * 0.036 * k, a + 0.088 + Math.sin(t) * 0.034 * k, 0.13 + 0.02 * k + 0.02 * (1 - Math.sin(t)) * k], rx: w, rz: 0.004, col: mix('#ffffff', i % 2 ? '#ffb8e8' : '#b8a8ff', k) })), { seg: 6, bone: ft, ref: [-Math.sin(t), Math.cos(t), 0], capStart: 'flat', capEnd: 'flat' }); }
    return;
  }
  G5(B, ft, a); for (const [x, y, z, r] of [[0.053, 0.036, 0.04, 0.006], [-0.053, 0.036, 0.04, 0.006], [0.046, 0.044, 0.09, 0.0045], [-0.046, 0.044, 0.09, 0.0045]]) B.orb(r, '#ffffff', { bone: ft, pos: [x, a + y, z] }, 6, 5);
};
const G5 = (B, ft, a) => { B.orb(0.011, '#fff6c8', { bone: ft, pos: [0, a + 0.09, 0.142] }, 8, 6); for (const q of [1, -1]) B.sweep([[0.02, 0.05, -0.066], [0.045, 0.085, -0.1], [0.085, 0.13, -0.115]].map(([x, y, z], i) => ({ p: [q * x, a + y, z], rx: [0.004, 0.017, 0.002][i], rz: 0.003, col: ['#8fdcff', '#d8f4ff', '#ffffff'][i] })), { seg: 6, bone: ft, ref: [0, 0, 1], capStart: 'flat', capEnd: 'flat' }); };
COSTUME.feet.yuri = { set: { boots: '#a8e8ff', sole: '#e8f8ff' }, fn: eachFoot((B, ctx, S, ft, sx, a) => glassShoe(B, ctx, ft, a, false)), glow: eachFoot((B, ctx, S, ft, sx, a) => glassShoe(B, ctx, ft, a, true)) };

// ---- 나비 날개
const WING = [
  { up: 1, pts: [[0, 0], [0.1, 0.17], [0.26, 0.36], [0.44, 0.46], [0.56, 0.44], [0.58, 0.34], [0.52, 0.2], [0.42, 0.08], [0.26, 0.0], [0.1, -0.02]], c: [0.3, 0.2] },
  { up: 0, pts: [[0, 0], [0.12, 0.0], [0.28, -0.02], [0.4, -0.1], [0.44, -0.2], [0.38, -0.3], [0.32, -0.32], [0.3, -0.42], [0.24, -0.34], [0.14, -0.24], [0.05, -0.12]], c: [0.24, -0.15] },
];
// 날개 평면: 뿌리에서 옆으로 갈수록 뒤로 젖혀진다
const wingP = (sx, x, y) => [sx * x * 0.88, y + x * 0.1, -x * 0.47 - 0.05 * Math.sin(x * 4)];
// bright: 스스로 빛나는 속날개(테두리 안쪽만)
function wing(B, bone, sx, W, bright = false) {
  const rings = bright ? [[0, '#c8f6ff'], [0.4, '#6fd0f5'], [0.72, '#3a90e0'], [0.86, '#2a62bc'], [0.9, '#1f4a98']] : [[0, '#6fd2f5'], [0.4, '#4a90c8'], [0.72, '#2f62a8'], [0.86, '#24509a'], [0.9, '#1f3f86'], [1, '#152a5c']], dz = bright ? 0.0065 : 0.0045, n = W.pts.length * 3;
  const curve = new THREE.CatmullRomCurve3(W.pts.map((p) => new THREE.Vector3(p[0], p[1], 0)), true, 'centripetal'), out = curve.getPoints(n).slice(0, n);
  const pos = [], cl = [], idx = [], c = new THREE.Color();
  for (const side of [0, 1]) for (const [t, k] of rings) for (const p of out) { const q = wingP(sx, lerp(W.c[0], p.x, t), lerp(W.c[1], p.y, t)); pos.push(q[0], q[1], q[2] + (side ? dz : -dz) - (W.up ? 0 : 0.012)); c.set(k); cl.push(c.r, c.g, c.b); }
  const M = rings.length * n;
  for (const side of [0, 1]) for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < n; i++) { const a = side * M + r * n + i, b = side * M + r * n + ((i + 1) % n), f = (sx > 0) !== (side === 0); if (f) idx.push(a, b, a + n, b, b + n, a + n); else idx.push(a, a + n, b, b, a + n, b + n); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.setIndex(idx); g.computeVertexNormals();
  B.add(g, null, { bone });
  if (!bright) for (let i = 0; i < 7; i++) { const p = curve.getPointAt(W.up ? 0.24 + i * 0.075 : 0.3 + i * 0.07), q = wingP(sx, lerp(W.c[0], p.x, 0.9), lerp(W.c[1], p.y, 0.9)); B.orb(W.up ? 0.014 : 0.011, '#eafcff', { bone, pos: [q[0], q[1], q[2] - (W.up ? 0 : 0.012)], scale: [1, 1, 0.7] }, 8, 6); }
}
function wingVeins(G, bone, sx, W) {
  for (const i of W.up ? [2, 3, 4, 5, 6, 7] : [3, 4, 5, 7, 8]) { const p = W.pts[i], a = wingP(sx, 0.02, 0), b = wingP(sx, p[0] * 0.8, p[1] * 0.8); for (const z of [-0.0085, 0.0085]) G.tube([a[0], a[1], a[2] + z], [b[0], b[1], b[2] + z - (W.up ? 0 : 0.012)], 0.0035, 0.0012, 4, '#c8fbff', { bone }); }
}

// ------------------------------------------------------------------ 전설 보물(relicgear.js)
for (const make of [festWear, vilWear]) { const W = make({ robe, headSurf, headAt, strap, decal, ringPath, hoop, petals }); for (const k of ['head', 'body', 'back']) Object.assign(COSTUME[k], W[k] || {}); }
const RG = relicGear({ tile, steps, fur, stripes, decal, ringPath, coatRows, headSurf, headAt, horn, cord, knot, orbC, tasselAt, eachFoot, greave, footOrb, shin, GAP });

// ------------------------------------------------------------------ 겹쳐 입기
// def: 직업 차림 { spec, parts: { all, body, back, acc } }.  look: { 부위: 부호 }
export function dressSpec(def, look, cid) {
  const s = { ...def.spec, extras: [], glow: [], rigs: [], dye: look.dye || '', partOf: new Map() }, base = def.parts || {};
  // 덧붙이는 조각이 어느 부위의 것인지 적어 둔다(물들이기)
  let n = 0; const own = (p) => { for (; n < s.extras.length; n++) if (s.extras[n]) s.partOf.set(s.extras[n], p); };
  s.extras.push(base.all);
  bodyLook(s, look.body, cid, base); own('body');
  feetLook(s, look.feet); own('feet');
  if (look.back) { s.scarf = null; s.cape = null; COSTUME.back[look.back]?.(s, cid); } else s.extras.push(base.back);
  own('back');
  headLook(s, look.head, cid); own('head');
  if (look.face) {
    s.mask = null;
    if (['hahoe', 'fox', 'dokkaebi'].includes(look.face)) s.hairdo = { ...s.hairdo, bang: 'up' };       // 얼굴을 다 덮는 탈은 앞머리를 넘기고 쓴다
    if (look.face !== 'x') COSTUME.face[look.face]?.(s, cid);
  }
  own(null); accLook(s, look.acc, base); own(null);
  s.extras = s.extras.filter(Boolean);
  s.glow = s.glow.filter(Boolean);
  if (!s.glow.length) s.glow = null;
  return s;
}

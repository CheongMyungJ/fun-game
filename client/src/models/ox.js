// 소와 달구지. createVan(모습 코드) → 말(horse.js)처럼 엔티티에 붙는 것: group, setMove, update, seat, dispose …
//   소는 뼈대가 있는 네발짐승, 수레는 모형 묶음(structures.js 의 kit)이다. 바퀴는 간 만큼 구르고, 덜컹이면 짐칸이 튄다
import * as THREE from 'three';
import { vanParse } from '@shared/caravan.js';
import { Builder, makeRig, makeMask, makePose, TAU, mix } from './util.js';
import { QuadModel, facePaint, addEye, onSurf, surfPatch, tuft, lerp, clamp, smooth, norm3, D2R, shade } from './monster.js';
import { kit, Part, finishKit, makeGroup, paperLamp, cloth, C } from './structures.js';
import { groundAt } from '../engine/terrain.js';

const PI = Math.PI;
// body 몸, back 등, belly 배, sock 발목, muzzle 코, hoof 굽, horn 뿔, stripe 칡소의 줄무늬
const PAL = {
  nureong: { body: '#c98a44', back: '#b4752f', belly: '#e2b578', sock: '#d8a868', muzzle: '#e8c8a4', hoof: '#4a3a30', horn: '#e8dcc0', horn2: '#5a4a3c', tail: '#7a4c22', eyes: '#2f1c10' },
  geomjeong: { body: '#3c3634', back: '#2e2a2a', belly: '#544a46', sock: '#2c2828', muzzle: '#8a7c76', hoof: '#1f1c1c', horn: '#cfc6b4', horn2: '#38322e', tail: '#1f1c1c', eyes: '#1c1210' },
  huin: { body: '#f2ede2', back: '#e4dccb', belly: '#fbf8f0', sock: '#ece4d4', muzzle: '#e0b8a8', hoof: '#7a6a5c', horn: '#f4e8cc', horn2: '#8a7458', tail: '#d8ccb4', eyes: '#4a3a34' },
  chik: { body: '#b8742e', back: '#9c5c22', belly: '#d8a460', sock: '#7c4a20', muzzle: '#5a4034', hoof: '#33281f', horn: '#e8dcc0', horn2: '#3a2c22', tail: '#2a1c14', eyes: '#c8821e', stripe: '#33211a' },
};
function fine(R, n) {
  const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t), m = R.length - 1;
  return Array.from({ length: n }, (_, i) => { const f = (i / (n - 1)) * m, k = Math.min(m - 1, Math.floor(f)), t = f - k, g = (j) => R[Math.max(0, Math.min(m, j))]; return R[0].map((_, q) => cr(g(k - 1)[q], g(k)[q], g(k + 1)[q], g(k + 2)[q], t)); });
}
// 말보다 낮고 넓다. 어깨가 솟고 엉덩이뼈가 드러난다. [앞뒤, 높낮이, 반너비, 반높이]
const S = {
  legU: 0.42, legD: 0.44, sw: 0.2, zF: 0.46, zB: -0.52, paw: [0.075, 0.075, 0.11], pawH: 0.12, legR: [0.135, 0.085, 0.058], haunch: 0.22, shoulder: 0.19,
  body: fine([[-0.86, 0.16, 0.1, 0.12], [-0.79, 0.12, 0.24, 0.24], [-0.6, 0.07, 0.31, 0.33], [-0.36, 0.0, 0.335, 0.37], [-0.08, -0.04, 0.36, 0.385], [0.18, -0.02, 0.345, 0.385], [0.4, 0.05, 0.3, 0.385], [0.56, 0.07, 0.25, 0.33], [0.68, 0.06, 0.18, 0.24], [0.74, 0.05, 0.1, 0.14]], 20),
  neck: fine([[0.1, 0.46, 0.2, 0.33], [0.2, 0.62, 0.175, 0.28], [0.3, 0.78, 0.15, 0.225], [0.37, 0.92, 0.135, 0.18]], 8),
  neckAt: [0.16, 0.5], headAt: [0.26, 0.46], jawAt: [-0.08, 0.05], eyesAt: [0.05, 0.12], tailAt: [0.24, -0.8],
  tailSway: 0.2, tailF: 0.9, kick: 0.62,
  stance: { neck: [0.02, 0, 0], head: [0.5, 0, 0], legF: [0.03, 0, 0], shinF: [-0.04, 0, 0], legB: [-0.14, 0, 0], shinB: [0.27, 0, 0] },
};
const H = S.legU + S.legD + 0.04;
const LEGS = [['FL', 'chest', 1, S.zF], ['FR', 'chest', -1, S.zF], ['BL', 'body', 1, S.zB], ['BR', 'body', -1, S.zB]];
const fz = (z) => { const R = S.body; for (let i = 1; i < R.length; i++) if (R[i][0] >= z) return i - 1 + (z - R[i - 1][0]) / (R[i][0] - R[i - 1][0]); return R.length - 1; };
const qx = (o) => { const r = {}; for (const k in o) if (/^(leg|shin)[FB]$/.test(k)) { r[k + 'L'] = o[k]; r[k + 'R'] = o[k]; } else r[k] = o[k]; return r; };
const loose = (c, B, a, b, r0, r1, bone, o) => tuft(B, a, b, r0, r1, c, { bone, ...o });

function leg(B, rig, n, P) {
  const back = n[0] === 'B', Ln = 'leg' + n, Sn = 'shin' + n, Pn = 'paw' + n, par = back ? 'body' : 'chest', J = rig.world[rig.index[Ln]], K = rig.world[rig.index[Sn]], F = rig.world[rig.index[Pn]], [r0, r1, r2] = S.legR, sx = Math.sign(J.x), c = P.body, low = P.sock;
  const R = [], add = (y, z, rx, rz, col, w, dx = 0) => R.push({ p: [J.x + dx * sx, y, J.z + z], rx, rz, col, w });
  if (back) {
    const h = S.haunch; add(J.y + h * 1.0, -0.04, r0 * 0.72, h * 0.66, c, { [Ln]: 0.5, [par]: 0.5 }, -0.05); add(J.y + h * 0.25, 0, r0 * 1.12, h * 1.04, c, { [Ln]: 0.85, [par]: 0.15 }, -0.02);
    add(lerp(J.y, K.y, 0.45), 0.02, r0 * 0.98, h * 0.74, c, { [Ln]: 1 }); add(lerp(J.y, K.y, 0.8), 0.01, r1 * 1.12, r1 * 1.4, c, { [Ln]: 1 }); add(K.y + 0.02, 0, r1 * 0.94, r1 * 1.18, c, { [Ln]: 0.6, [Sn]: 0.4 }); add(K.y - 0.05, -0.012, r1 * 0.84, r1 * 1.0, low, { [Ln]: 0.15, [Sn]: 0.85 });
  } else {
    const h = S.shoulder; add(J.y + h * 1.25, -0.02, r0 * 0.62, h * 0.62, c, { [Ln]: 0.5, [par]: 0.5 }, -0.05); add(J.y + h * 0.35, 0, r0 * 0.98, h * 0.98, c, { [Ln]: 0.85, [par]: 0.15 }, -0.02);
    add(lerp(J.y, K.y, 0.5), 0, r0 * 0.8, r0 * 0.98, c, { [Ln]: 1 }); add(lerp(J.y, K.y, 0.84), 0, r1 * 0.96, r1 * 1.04, c, { [Ln]: 1 }); add(K.y + 0.01, 0.006, r1 * 1.0, r1 * 1.06, c, { [Ln]: 0.5, [Sn]: 0.5 }); add(K.y - 0.06, 0, r1 * 0.8, r1 * 0.86, low, { [Ln]: 0.1, [Sn]: 0.9 });
  }
  const y1 = F.y + 0.07; add(lerp(K.y, y1, 0.5), 0, r2 * 1.02, r2 * 1.12, low, { [Sn]: 1 }); add(y1, 0.004, r2 * 1.26, r2 * 1.36, low, { [Sn]: 1 }); add(F.y + 0.005, 0.014, r2 * 1.14, r2 * 1.24, low, { [Sn]: 0.5, [Pn]: 0.5 }); add(F.y - 0.04, 0.03, r2 * 1.24, r2 * 1.32, low, { [Pn]: 1 });
  B.sweep(R, { seg: 10, capStart: 'round', capSeg: 2 });
  // 갈라진 굽
  const g = -S.pawH; for (const s of [1, -1]) B.sweep([{ p: [s * 0.034, g + 0.082, 0.028], rx: 0.036, rz: 0.062, col: shade(P.hoof, 0.05) }, { p: [s * 0.036, g + 0.07, 0.03], rx: 0.041, rz: 0.07, col: P.hoof }, { p: [s * 0.039, g + 0.004, 0.052], rx: 0.046, rz: 0.084, col: shade(P.hoof, -0.04) }], { seg: 9, bone: Pn, ref: [0, 0, 1], capEnd: 'flat' });
}
function buildHead(B, G, rig, P) {
  const E = [0, S.eyesAt[0], S.eyesAt[1]], hw = rig.world[rig.index.head];
  // 이마가 넓고 코가 뭉툭하다
  const R = [[-0.13, 0.01, 0.1, 0.11], [-0.05, 0.025, 0.142, 0.15], [0.05, 0.015, 0.146, 0.155], [0.16, -0.012, 0.122, 0.13], [0.28, -0.035, 0.1, 0.1], [0.38, -0.048, 0.105, 0.094], [0.45, -0.055, 0.108, 0.09], [0.49, -0.06, 0.085, 0.066]];
  const surf = B.sweep(R.map(([z, y, rx, ry]) => ({ p: [0, y, z], rx, rz: ry, col: P.body })), { seg: 18, bone: 'head', ref: [0, 1, 0], capStart: 'round', capEnd: 'round', capLen: 0.035 });
  facePaint(B, hw, (x, y, z) => (z > 0.35 ? P.muzzle : null));
  B.sweep([[-0.06, -0.06, 0.075, 0.055], [0.06, -0.066, 0.088, 0.062], [0.2, -0.056, 0.07, 0.048], [0.33, -0.05, 0.068, 0.038], [0.41, -0.05, 0.062, 0.03]].map(([z, y, rx, ry], i) => ({ p: [0, y, z], rx, rz: ry, col: i > 2 ? P.muzzle : P.body })), { seg: 11, bone: 'jaw', ref: [0, 1, 0], capStart: 'round', capEnd: 'round' });
  for (const sx of [1, -1]) {
    const A = (deg) => (sx > 0 ? 180 - deg : deg) * D2R;
    // 뿔: 옆으로 나와 앞으로 굽는다
    B.sweep([{ p: [sx * 0.085, 0.13, -0.045], r: 0.036, col: P.horn }, { p: [sx * 0.17, 0.185, -0.04], r: 0.034 }, { p: [sx * 0.225, 0.262, 0.0], r: 0.025, col: mix(P.horn, P.horn2, 0.3) }, { p: [sx * 0.215, 0.345, 0.05], r: 0.014, col: P.horn2 }, { p: [sx * 0.185, 0.392, 0.08], r: 0.003, col: P.horn2 }], { seg: 9, bone: 'head', capStart: 'round', capEnd: 'round', capSeg: 1 });
    // 귀: 옆으로 처진다
    tuft(B, [sx * 0.125, 0.06, -0.06], [sx * 0.33, 0.0, -0.095], 0.05, 0.03, P.body, { bone: 'head', ref: [0, 0.3, 1], bend: [0, 0.035, 0], tip: P.back, mid: 1.25 }); tuft(B, [sx * 0.15, 0.05, -0.044], [sx * 0.3, 0.004, -0.078], 0.03, 0.012, mix(P.muzzle, '#d89a8c', 0.4), { bone: 'head', ref: [0, 0.3, 1], bend: [0, 0.03, 0.006], cap: false });
    // 눈: 크고 순하다. 속눈썹 그늘
    const q = onSurf(surf, A(22), 2.5, 0.001, 0.12); addEye(B, G, q.p, q.n, sx, { w: 0.037, h: 0.034, col: P.eyes, pupil: 'round', pupilK: 1.4, pupilCol: '#120d12', rim: '#17110f', rimW: 0.008, roll: 0.1, hi: 1.35, lid: { col: P.back, y: 0.9, h: 0.78, tilt: 0.2 }, bone: 'eyes', org: E });
    const nz = onSurf(surf, A(22), 6.35, 0.001, 0.4); B.orb(1, shade(P.muzzle, -0.3, 0.3), { bone: 'head', pos: nz.p, scale: [0.02, 0.019, 0.014], rot: [0.4, 0, 0] }, 8, 6);
  }
  // 이마의 곱슬한 털과 코뚜레, 굴레
  for (const [x, l] of [[0, 0.12], [0.045, 0.1], [-0.045, 0.1], [0.02, 0.09], [-0.022, 0.09]]) tuft(B, [x * 0.8, 0.165, -0.06], [x * 1.5, 0.17 - l * 0.3, -0.03 + l], 0.036, 0.018, P.back, { bone: 'head', ref: [0, 1, 0.2], bend: [0, 0.035, 0], tip: mix(P.back, P.body, 0.5), mid: 1.2, capSeg: 1 });
  const ring = new THREE.TorusGeometry(0.052, 0.0105, 6, 16); B.add(ring, '#8a5a34', { bone: 'head', pos: [0, -0.115, 0.475], rot: [0.5, 0, 0], scale: [1.15, 1, 1] });
  const band = (f, w) => B.band(surf, Array.from({ length: 17 }, (_, i) => [(i / 16) * TAU, f]), w, '#8a3a2a', { lift: 0.006, sub: 1, line: false }); band(4.4, 0.024); band(1.15, 0.022);
  return surf;
}
const protos = new Map();
const TOON = { rim: 0.75, detail: { s: 0.9, a: 0.24, w: 0.5, fur: true } };
function buildOx(coat) {
  const P = PAL[coat] || PAL.nureong, joints = [[0, ...S.tailAt]]; for (const [d, l] of [[[0, -0.7, -0.5], 0.16], [[0, -1, -0.08], 0.32]]) { const p = joints.at(-1), n = norm3(d); joints.push([0, p[1] + n[1] * l, p[2] + n[2] * l]); }
  const end = [0, joints[2][1] - 0.3, joints[2][2] - 0.01], def = [['root', null, 0, 0, 0], ['body', 'root', 0, H, 0], ['chest', 'body', 0, 0, 0], ['neck', 'chest', 0, ...S.neckAt], ['head', 'neck', 0, ...S.headAt], ['jaw', 'head', 0, ...S.jawAt], ['eyes', 'head', 0, ...S.eyesAt], ['bell', 'neck', 0, -0.2, 0.34], ['lap', 'neck', 0, -0.16, 0.16]];
  for (const [n, par, sx, z] of LEGS) def.push(['leg' + n, par, sx * S.sw, -0.04, z], ['shin' + n, 'leg' + n, 0, -S.legU, 0], ['paw' + n, 'shin' + n, 0, -(S.legD - S.pawH), 0]);
  joints.forEach((j, k) => { const p = k ? joints[k - 1] : [0, 0, 0]; def.push(['tailA' + (k + 1), k ? 'tailA' + k : 'body', j[0] - p[0], j[1] - p[1], j[2] - p[2]]); });
  const rig = makeRig(def), B = new Builder(rig), G = new Builder(rig);
  const wB = (z) => { const t = smooth((z + 0.16) / 0.34); return t <= 0 ? { body: 1 } : t >= 1 ? { chest: 1 } : { body: 1 - t, chest: t }; }, prof = (z) => { const R = S.body; let i = 0; while (i < R.length - 2 && R[i + 1][0] < z) i++; const t = clamp((z - R[i][0]) / (R[i + 1][0] - R[i][0]), 0, 1); return { y: lerp(R[i][1], R[i + 1][1], t), ry: lerp(R[i][3], R[i + 1][3], t) }; };
  const surf = B.sweep(S.body.map(([z, y, rx, ry]) => ({ p: [0, H + y, z], rx, rz: ry, col: P.body, w: wB(z) })), { seg: 22, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' });
  facePaint(B, null, (x, y, z) => { const pr = prof(z), v = (y - H - pr.y) / pr.ry; return v < -0.52 ? P.belly : v > 0.88 ? P.back : null; });
  const nl = S.neck.length - 1, ns = B.sweep(S.neck.map(([y, z, rx, ry], i) => { const t = i / nl; return { p: [0, H + y, z], rx, rz: ry, col: P.body, w: t < 0.2 ? { chest: 1 } : t < 0.35 ? { chest: 0.5, neck: 0.5 } : t < 0.95 ? { neck: 1 } : { neck: 0.3, head: 0.7 } }; }), { seg: 18, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' });
  // 목 아래 늘어진 살
  B.sweep([[0.72, 0.02, 0.05], [0.63, -0.09, 0.09], [0.52, -0.2, 0.1], [0.42, -0.26, 0.07]].map(([z, y, r]) => ({ p: [0, H + y, z], rx: 0.045, rz: r, col: mix(P.body, P.belly, 0.4), w: { lap: 0.65, chest: 0.35 } })), { seg: 10, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
  if (P.stripe) {      // 칡소: 등에서 배로 흘러내리는 범무늬
    for (let i = 0; i < 11; i++) for (const s of [1, -1]) { const z = -0.7 + i * 0.13 + (s > 0 ? 0.03 : 0), a0 = PI / 2 - s * 0.12, a1 = PI / 2 - s * (1.15 + (i % 3) * 0.22); surfPatch(B, surf, (a0 + a1) / 2, fz(z), Math.abs(a1 - a0) / 2, 0.3 + (i % 2) * 0.12, P.stripe, { lift: 0.004, rings: 2, seg: 18, shape: (t) => 1 + 0.18 * Math.sin(t * 3 + i) }); }
    for (const s of [1, -1]) for (const f of [1.6, 3.2, 4.8]) surfPatch(B, ns, PI / 2 - s * 0.75, f, 0.55, 0.34, P.stripe, { lift: 0.004, rings: 2, seg: 14 });
  }
  buildHead(B, G, rig, P); for (const [n] of LEGS) leg(B, rig, n, P);
  // 꼬리: 가는 줄기 끝에 술
  const cur = new THREE.CatmullRomCurve3([...joints, end].map((p) => new THREE.Vector3(p[0], p[1] + H, p[2])), false, 'catmullrom', 0.5), wT = (u) => { const f = u * 3; return f < 0.12 ? { body: 0.5, tailA1: 0.5 } : f < 1 ? { tailA1: 1 } : f < 1.9 ? { tailA2: 1 } : { tailA2: clamp(2.5 - f, 0, 1), tailA3: clamp(f - 1.5, 0, 1) }; };
  B.sweep(fine([[0, 0.05], [0.12, 0.04], [0.4, 0.027], [0.66, 0.026], [0.78, 0.058], [0.9, 0.06], [1, 0.012]], 13).map(([t, r]) => { const q = cur.getPoint(t); return { p: [q.x, q.y, q.z], r, col: t > 0.7 ? P.tail : P.body, w: wT(t) }; }), { seg: 9, ref: [0, 0, -1], capStart: 'round', capEnd: 'round', capSeg: 2 });
  // 멍에: 어깨 앞의 굽은 나무, 목에는 붉은 끈과 놋 워낭
  const top = S.body[Math.round(fz(0.5))]; B.sweep([[-0.4, -0.2], [-0.33, 0.04], [-0.2, 0.17], [0, 0.22], [0.2, 0.17], [0.33, 0.04], [0.4, -0.2]].map(([x, y]) => ({ p: [x, H + top[1] + top[3] * 0.72 + y, 0.56], r: 0.042, col: '#8a5a34', w: { chest: 1 } })), { seg: 9, capStart: 'round', capEnd: 'round' });
  B.band(ns, Array.from({ length: 21 }, (_, i) => [PI / 2 + (i / 20) * TAU, 4.4]), 0.05, '#c8402f', { lift: 0.014, sub: 1, line: false });
  B.sweep([{ p: [0, 0.05, 0], r: 0.022, col: '#c8923a' }, { p: [0, 0.02, 0], r: 0.05 }, { p: [0, -0.05, 0], r: 0.062 }, { p: [0, -0.085, 0], r: 0.075, col: '#e8b84c' }], { seg: 12, bone: 'bell', capStart: 'round', capEnd: 'flat' }); B.orb(0.022, '#5a4030', { bone: 'bell', pos: [0, -0.1, 0] }, 8, 6);
  const geometry = B.build(), glowGeometry = G.build(), I = rig.index, stance = makePose(rig, null, qx(S.stance)), height = geometry.boundingBox.max.y;
  return {
    kind: 'ox', rig, geometry, glowGeometry, height, scale: 1.04, stance, deadPose: makePose(rig, stance, qx({ root: [0, -(H - 0.3), 0], body: [0, 0, 1.4] })),
    dangles: [{ name: 'bell', rest: [0, -1, 0], grav: 0.9, hold: 0.3, drag: 0.05, k: 40, damp: 3, max: 0.8, sway: 0.05 }, { name: 'lap', rest: [0, -1, 0], grav: 0.4, hold: 1.2, drag: 0.06, k: 60, damp: 6, max: 0.35, sway: 0.03 }, { name: 'tailA2', rest: norm3([0, -1, -0.08]), grav: 0.6, hold: 0.6, drag: 0.1, k: 40, damp: 4, max: 1.1, sway: 0.16 }, { name: 'tailA3', rest: [0, -1, 0], grav: 0.6, hold: 0.5, drag: 0.12, k: 34, damp: 3.6, max: 1.2, sway: 0.2 }],
    bound: new THREE.Sphere(new THREE.Vector3(0, height * 0.5, 0), 2.1), q: { ...S, H, chains: ['A'], tailBones: [I.tailA1] }, legMask: makeMask(rig, LEGS.flatMap(([n]) => ['leg' + n, 'shin' + n, 'paw' + n])), toon: TOON, defs: ACTS, compiled: new Map(), kinds: [], shake: [I.head, I.chest],
  };
}
const ACTS = {
  graze: { keys: [[0.12, qx({ neck: [0.95, 0, 0], head: [0.32, 0, 0] })], [0.5, qx({ neck: [1.0, 0.1, 0], head: [0.26, 0, 0], jaw: [0.14, 0, 0] })], [0.86, qx({ neck: [0.95, -0.1, 0], head: [0.3, 0, 0], jaw: [0.05, 0, 0] })]] },
  shake: { upper: true, keys: [[0.2, qx({ neck: [-0.06, 0.24, 0.1], head: [0.5, 0, 0.32] })], [0.45, qx({ neck: [-0.03, -0.24, -0.1], head: [0.5, 0, -0.32] })], [0.7, qx({ neck: [-0.05, 0.18, 0.06], head: [0.5, 0, 0.22] })]] },
  moo: { upper: true, keys: [[0.25, qx({ neck: [-0.42, 0, 0], head: [0.12, 0, 0], jaw: [0.34, 0, 0] })], [0.7, qx({ neck: [-0.46, 0.05, 0], head: [0.08, 0, 0], jaw: [0.38, 0, 0] })]] },
  hit: { upper: true, keys: [[0.3, qx({ neck: [-0.22, 0.2, 0], head: [0.4, 0, 0.2], jaw: [0.3, 0, 0] })]] },
  heave: { keys: [[0.3, qx({ body: [0.1, 0, 0], neck: [0.34, 0, 0], head: [0.2, 0, 0], legF: [0.26, 0, 0], legB: [0.3, 0, 0], shinB: [0.1, 0, 0] })], [0.62, qx({ body: [0.12, 0, 0], neck: [0.4, 0, 0], head: [0.16, 0, 0], legF: [0.32, 0, 0], legB: [0.38, 0, 0] })]] },
};
class Ox extends QuadModel { constructor(p) { super(p); this.refSpeed = 6.4; } }
export function createOx(coat = 'nureong') { if (!protos.has(coat)) protos.set(coat, buildOx(coat)); return new Ox(protos.get(coat)); }

// ---------------------------------------------------------------- 달구지. 소의 자리는 앞쪽 HITCH 만큼, 수레 가운데(바퀴 축)가 원점이다
const HITCH = 2.35, AXLE = 0.72, geos = new Map();
const geo = (key, make) => { if (!geos.has(key)) { const K = kit(); make(new Part(K, 0, 0, 0, 0)); geos.set(key, finishKit(K)); } return makeGroup(geos.get(key), key); };
const WOOD = [['#a87848', '#8a5c34', '#6a4632'], ['#b08250', '#8f6238', '#6e4a32'], ['#8a4a34', '#6e3a2a', '#4f2c24'], ['#b8382e', '#2f6a58', '#5a2a26']];
function body(P, n) {
  const [w1, w2, w3] = WOOD[n];
  // 끌채: 짐칸 밑에서 멍에까지
  for (const s of [1, -1]) { P.B.tube(P.p(s * 0.42, 0.86, -1.5), P.p(s * 0.44, 0.9, 0.9), 0.055, 0.052, 8, w2); P.B.tube(P.p(s * 0.44, 0.9, 0.9), P.p(s * 0.4, 1.12, HITCH + 0.52), 0.052, 0.04, 8, w2); P.cyl('#c8a45a', 0.056, 0.056, 0.14, 8, s * 0.4, 1.1, HITCH + 0.46, [PI / 2, 0, 0]); }
  P.cyl(w3, 0.06, 0.06, 1.62, 10, 0, AXLE, 0, [0, 0, PI / 2]); for (const z of [-0.5, 0.5]) P.box(w3, 1.04, 0.08, 0.09, 0, 0.83, z);
  for (let i = 0; i < 7; i++) P.box(i % 2 ? w1 : shade(w1, 0.05), 1.14, 0.06, 0.3, 0, 0.95, -1.18 + i * 0.335);
  // 난간
  for (const s of [1, -1]) { for (const z of [-1.28, -0.45, 0.38, 0.98]) P.box(w2, 0.07, 0.5, 0.07, s * 0.55, 1.2, z); P.box(w1, 0.06, 0.09, 2.4, s * 0.55, 1.42, -0.15); P.box(w1, 0.04, 0.12, 2.3, s * 0.55, 1.13, -0.15); }
  P.box(w1, 1.14, 0.09, 0.06, 0, 1.42, -1.3); P.box(w1, 1.1, 0.12, 0.04, 0, 1.13, -1.3);
  // 모는 자리: 앞쪽 가로 널과 방석
  P.box(w2, 1.2, 0.07, 0.42, 0, 1.24, 0.98); P.box(n > 1 ? '#c8402f' : '#d8bc7c', 0.62, 0.07, 0.38, 0, 1.3, 0.98); P.det(n > 1 ? '#f2cf6a' : '#a88a4c', 0.64, 0.02, 0.4, 0, 1.28, 0.98);
  if (n === 1) for (let i = 0; i < 6; i++) P.cone('#d8b45a', 0.05, 0.42, 5, -0.4 + i * 0.16, 1.02, -1.38, [2.6, 0, 0]);
  if (n >= 2) { for (const s of [1, -1]) { P.B.tube(P.p(s * 0.55, 1.42, -1.28), P.p(s * 0.55, 2.3, -1.3), 0.03, 0.026, 7, w3); P.box(w3, 0.05, 0.05, 0.34, s * 0.55, 2.28, -1.16); paperLamp(P, s * 0.55, 1.98, -1.02, n === 3 ? '#ff7a4a' : '#ffb95a', '#fff0c8', 0.15); } for (const s of [1, -1]) P.det('#e8b84c', 0.075, 0.06, 0.075, s * 0.55, 1.48, 0.98); }
  if (n === 3) {
    // 단청 띠와 상단 깃발
    const D = ['#2f8a6c', '#f2c650', '#33539e', '#f7f0de']; for (const s of [1, -1]) for (let i = 0; i < 12; i++) P.det(D[i % 4], 0.012, 0.09, 0.17, s * 0.576, 1.13, -1.18 + i * 0.187); for (let i = 0; i < 6; i++) P.det(D[i % 4], 0.15, 0.09, 0.012, -0.42 + i * 0.168, 1.13, -1.326);
    P.B.tube(P.p(0, 1.42, -1.3), P.p(0, 3.05, -1.36), 0.028, 0.02, 7, w3); P.orb('#e8b84c', 0.055, 0, 3.08, -1.36); cloth(P, [0.03, 2.98, -1.36], [0.03, 2.98, -2.16], 0.7, '#b8382e', 0.14, { nx: 5, ny: 4, cut: 0.2, cols: ['#f2c650', '#b8382e', '#b8382e', '#b8382e', '#f2c650'] });
  }
}
function wheel(P, n) {
  const w = WOOD[n], R = AXLE - 0.02, rim = n >= 2 ? '#4c5058' : w[2];
  for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; P.box(w[1], 0.09, 0.1, 0.262, 0, Math.sin(a) * (R - 0.08), Math.cos(a) * (R - 0.08), [-a + PI / 2 + PI / 2 + PI / 2, 0, 0]); P.box(rim, 0.1, 0.035, 0.262, 0, Math.sin(a) * (R - 0.012), Math.cos(a) * (R - 0.012), [-a + PI / 2, 0, 0]); }
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; P.B.tube(P.p(0, Math.sin(a) * 0.1, Math.cos(a) * 0.1), P.p(0, Math.sin(a) * (R - 0.1), Math.cos(a) * (R - 0.1)), 0.026, 0.022, 6, n === 3 ? ['#2f8a6c', '#f2c650'][i % 2] : w[0]); }
  P.cyl(w[2], 0.13, 0.13, 0.24, 12, 0, 0, 0, [0, 0, PI / 2]); P.cyl(n >= 2 ? '#e8b84c' : '#8a7a5c', 0.075, 0.09, 0.3, 10, 0, 0, 0, [0, 0, PI / 2]);
  if (n === 1) for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.2; P.cyl('#d8b45a', 0.066, 0.066, 0.13, 7, 0, Math.sin(a) * (R - 0.05), Math.cos(a) * (R - 0.05), [-a + PI / 2, 0, 0]); }
}
// 짐: 성질마다 모양이 다르다. 볏섬 · 한지 꾸러미 · 독 · 궤짝
const LOAD = {
  b(P) { P.B.sweep([[-0.3, 0.1], [-0.26, 0.17], [-0.1, 0.205], [0.1, 0.205], [0.26, 0.17], [0.3, 0.1]].map(([x, r]) => ({ p: P.p(x, 0.2, 0), r, col: '#d8b45a' })), { seg: 14, capStart: 'round', capEnd: 'round' }); for (const x of [-0.17, 0, 0.17]) P.cyl('#a8823c', 0.212, 0.212, 0.035, 14, x, 0.2, 0, [0, 0, PI / 2]); for (let i = 0; i < 7; i++) for (const s of [1, -1]) P.cone(i % 2 ? '#e8cc7c' : '#c89c48', 0.02, 0.13, 5, s * 0.33, 0.2 + Math.sin(i * 0.9) * 0.1, Math.cos(i * 0.9) * 0.1, [0, 0, -s * PI / 2]); },
  w(P) { for (const [y, z, c] of [[0.12, 0, '#fbf4e0'], [0.29, 0.015, '#f0e4c8']]) { P.box(c, 0.56, 0.16, 0.36, 0, y, z); P.det('#ffffff', 0.57, 0.02, 0.35, 0, y + 0.02, z); P.det('#e2d2ac', 0.57, 0.012, 0.365, 0, y - 0.035, z); } P.det('#c8402f', 0.04, 0.34, 0.385, -0.13, 0.205, 0.005); P.det('#c8402f', 0.04, 0.34, 0.385, 0.13, 0.205, 0.005); P.det('#4a6ab8', 0.58, 0.05, 0.38, 0, 0.385, 0.012); },
  f(P) { P.B.lathe([[0.001, 0], [0.13, 0], [0.2, 0.12], [0.225, 0.26], [0.18, 0.4], [0.12, 0.45], [0.14, 0.49]], 16, '#7a4a30', { pos: P.p(0, 0, 0), color2: '#b8764a' }); P.cyl('#e8dcc0', 0.15, 0.15, 0.05, 14, 0, 0.5, 0); P.cyl('#c8a45a', 0.152, 0.152, 0.03, 14, 0, 0.47, 0); P.cyl('#c8a45a', 0.215, 0.215, 0.035, 16, 0, 0.17, 0); P.orb('#c8402f', 0.035, 0, 0.55, 0); },
  d(P) { P.box('#7a2f2a', 0.54, 0.3, 0.36, 0, 0.17, 0); P.box('#8f3a32', 0.56, 0.09, 0.38, 0, 0.36, 0); for (const x of [-0.25, 0.25]) for (const z of [-0.17, 0.17]) P.box('#e8b84c', 0.07, 0.31, 0.05, x, 0.17, z); P.det('#e8b84c', 0.565, 0.02, 0.385, 0, 0.32, 0); P.cyl('#f2cf6a', 0.06, 0.06, 0.02, 12, 0, 0.27, 0.19, [PI / 2, 0, 0]); P.det('#5a3a20', 0.02, 0.05, 0.02, 0, 0.26, 0.2); },
};
const PLACE = [[-0.24, 0, -0.95, 0.1], [0.24, 0, -0.9, -0.12], [-0.23, 0, -0.42, -0.06], [0.25, 0, -0.36, 0.14], [0.0, 0.42, -0.72, 0.04], [-0.22, 0, 0.14, 0.2], [0.24, 0, 0.18, -0.1]], DECK = 0.985;
function tarp(P) { const N = 8, y = (z) => 1.72 + 0.12 * Math.sin((z + 1.3) * 2.2); for (let i = 0; i < N; i++) { const z0 = -1.36 + (i / N) * 1.95, z1 = -1.36 + ((i + 1) / N) * 1.95; for (let k = 0; k < 10; k++) { const f = (t) => [Math.sin((t - 0.5) * 2.5) * 0.66, (z) => y(z) - Math.pow(Math.abs(t - 0.5) * 2, 2.4) * 0.52]; const a = f(k / 10), b = f((k + 1) / 10); P.K.D.quad?.(P.p(a[0], a[1](z0), z0), P.p(b[0], b[1](z0), z0), P.p(b[0], b[1](z1), z1), P.p(a[0], a[1](z1), z1), (i + k) % 2 ? '#d0ac60' : '#c09a4e'); const c = f((k + 0.5) / 10); P.box((i + k) % 2 ? '#d8b468' : '#bf9a50', 0.17, 0.045, 0.25, c[0], c[1]((z0 + z1) / 2), (z0 + z1) / 2, [0, 0, -(k + 0.5 - 5) * 0.19]); } } for (const z of [-1.0, -0.2, 0.35]) for (let k = 0; k < 12; k++) { const t = (k + 0.5) / 12, x = Math.sin((t - 0.5) * 2.5) * 0.69; P.det(C.rope, 0.16, 0.03, 0.035, x, y(z) + 0.03 - Math.pow(Math.abs(t - 0.5) * 2, 2.4) * 0.52, z, [0, 0, -(k + 0.5 - 6) * 0.17]); } }

const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
export class Van {
  constructor(look) {
    this.van = true; this.group = new THREE.Group(); this.group.rotation.order = 'YXZ'; this.move = 0; this.v = 0; this.cyc = 0; this.dist = 0; this.bump = 0; this.bumpV = 0; this.tilt = 0; this.t = Math.random() * 9;
    this.cart = new THREE.Group(); this.box = new THREE.Group(); this.cart.add(this.box); this.group.add(this.cart); this.loads = []; this.restyle(look);
  }
  get height() { return 2.1; }
  get _mats() { const s = new Set(); this.group.traverse((o) => { if (o.material) for (const m of [].concat(o.material)) s.add(m); }); return [...s]; }
  // 모습 코드가 바뀐 곳만 갈아 끼운다
  restyle(look) {
    const s = vanParse(look), o = this.s; this.look = look; this.s = s; this.guest = s.guest;
    if (!o || o.ox !== s.ox) { this.ox?.dispose(); this.ox = createOx(s.ox); this.ox.inWorld = true; this.ox.group.position.set(0, 0, HITCH - 0.02); this.group.add(this.ox.group); }
    if (!o || o.cart !== s.cart) { this.bodyG?.removeFromParent(); for (const w of this.wheels || []) w.removeFromParent(); this.bodyG = geo('van' + s.cart, (P) => body(P, s.cart)); this.box.add(this.bodyG); this.wheels = [1, -1].map((x) => { const w = geo('vanw' + s.cart, (P) => wheel(P, s.cart)); w.position.set(x * 0.79, AXLE, 0); this.cart.add(w); return w; }); }
    if (!o || o.load !== s.load) { for (const g of this.loads) g.removeFromParent(); this.loads = [...s.load].map((k, i) => { const g = geo('load' + k, (P) => LOAD[k](P)), [x, y, z, r] = PLACE[i]; g.position.set(x, DECK + y, z); g.rotation.y = r; this.box.add(g); return g; }); }
    if (!o || o.cover !== s.cover) { this.tarp?.removeFromParent(); this.tarp = null; if (s.cover) { this.tarp = geo('vantarp', tarp); this.box.add(this.tarp); this.bumpV += 1.2; } }
  }
  takeOver(was) { this.move = was.move || 0; }
  setMove(v) { this.move = v; }
  setStealth() {}
  setOutline(on) { this.ox.setOutline?.(on); this.cart.traverse((o) => { if (o.userData?.outline) o.visible = on; }); }
  play(n, s, o) { this.ox.play(n, s, o); }
  stop() { this.ox.stop?.(); }
  jolt(k = 1) { this.bumpV += 2.6 * k; this.tiltV = (Math.random() < 0.5 ? -1 : 1) * 0.9 * k; }
  // 땅을 따라: 소는 소대로, 수레는 두 바퀴가 딛는 높이대로 눕는다. 그룹은 (x,y,z,r)에 이미 놓여 있다. y 는 소가 선 땅
  update(dt, ent = this.at) {
    this.t += dt; const v = this.v += ((this.move || 0) - this.v) * (1 - Math.exp(-dt * 7)); this.dist += v * dt; for (const w of this.wheels) w.rotation.x = this.dist / AXLE;
    // 화면이 느려도 튀어 오르지 않게 잘게 나누어 셈한다
    for (let h = Math.min(dt, 0.12); h > 1e-5; h -= 1 / 120) { const q = Math.min(h, 1 / 120); this.bumpV += (-this.bump * 260 - this.bumpV * 13) * q; this.bump += this.bumpV * q; } this.bump = Math.max(-0.12, Math.min(0.3, this.bump)); const roll = Math.min(1, v / 5) * 0.012 * Math.sin(this.dist * 5.3) + Math.min(1, v / 5) * 0.006 * Math.sin(this.dist * 11.7);
    this.box.position.y = Math.max(-0.05, this.bump) + Math.abs(roll) * 0.6; this.tilt += (((this.tiltV || 0) * 0.09) - this.tilt) * (1 - Math.exp(-dt * 16)); this.tiltV = (this.tiltV || 0) * Math.exp(-dt * 7); this.box.rotation.z = roll + this.tilt; this.box.rotation.x = this.bump * 0.25 + (this.sunk || 0) * 0.1;
    if (ent) { const s = Math.sin(ent.r), c = Math.cos(ent.r), g = this.group.position, yo = Math.max(groundAt(g.x + s * HITCH, g.z + c * HITCH), -0.9) - g.y, l = Math.max(groundAt(g.x + c * 0.8, g.z - s * 0.8), -0.9) - g.y, r = Math.max(groundAt(g.x - c * 0.8, g.z + s * 0.8), -0.9) - g.y, k = 1 - Math.exp(-dt * 10); this.oy = (this.oy ?? yo) + (clamp(yo, -1.2, 1.2) - (this.oy ?? yo)) * k; this.cy = (this.cy ?? 0) + (clamp((l + r) / 2, -0.8, 0.8) - (this.cy ?? 0)) * k; this.cr = (this.cr ?? 0) + (clamp((l - r) / 1.6, -0.35, 0.35) - (this.cr ?? 0)) * k; this.ox.group.position.y = this.oy; this.ox.group.rotation.x = -Math.atan((this.oy - this.cy) / HITCH) * 0.8; this.cart.position.y = this.cy - (this.sunk || 0) * 0.16; this.cart.rotation.x = -Math.atan((this.oy - this.cy) / HITCH); this.cart.rotation.z = this.cr + (this.sunk || 0) * 0.1; }
    this.ox.setMove(Math.abs(this.move)); this.ox.update(dt);
  }
  // 모는 사람을 앞자리에 앉힌다. back 이면 짐 위에 탄 길손
  seat(m, dt, up = 1, from = null, back = false) {
    this.group.updateWorldMatrix(true, false); this.box.updateWorldMatrix(true, false); _v.set(back ? 0.0 : 0, back ? 1.42 : 1.33, back ? -1.16 : 0.98); this.box.localToWorld(_v); this.box.getWorldQuaternion(_q); _e.setFromQuaternion(_q, 'YXZ'); const g = m.group;
    if (up < 1 && from) { const e = up * up * (3 - 2 * up); _v.lerpVectors(from, _v, e); _v.y += Math.sin(up * PI) * 0.6; }
    if (g.parent && g.parent.type !== 'Scene') { g.parent.updateWorldMatrix(true, false); g.parent.worldToLocal(_v); g.rotation.set(_e.x * 0.5, back ? PI : 0, _e.z * 0.6); } else g.rotation.set(_e.x * 0.5, _e.y + (back ? PI : 0), _e.z * 0.6, 'YXZ');
    g.position.copy(_v); g.position.y -= 0.0; m.update(dt);
  }
  dispose() { this.gm?.group.removeFromParent(); this.gm?.dispose?.(); this.gm = null; this.ox.dispose(); this.group.removeFromParent(); }
}
export const createVan = (look) => new Van(look);
export const buildLoad = (k) => geo('load' + k, (P) => LOAD[k](P));
export { HITCH };

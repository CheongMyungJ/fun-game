// 던전 몬스터의 몸: 새우 병졸·꽃게 장수·자라 장군(바다 무리), 돌미륵, 불가사리의 쇠 장식
// 뼈대와 동작은 monster.js 의 두 발·네 발 공통 것을 쓰고, 여기서는 겉모습과 형태 바꾸기(setForm)만 맡는다
import * as THREE from 'three';
import { Builder, makeRig, outlineGeometry, bindSkinned } from './util.js';
import { shade, bipedDims, bipedRigDef, sup, tuft, lerp, SIDES } from './monster.js';

import { Flesh, lock, eye, stroke, sm as sst } from './flesh.js';
import { horned } from './beasts.js';
import { man, manFine, kit, drape, skirtSkin, ring, toeNails, isHead, isTrunk } from './folk.js';

const TAU = Math.PI * 2, PI = Math.PI;

// 손에 쥐는 창(+Z 방향). tip: 날 모양
function spear(B, G, o) {
  const y = o.y ?? -0.07, wood = o.wood || '#7a4a30', iron = o.iron || '#dfe6ee', sp = (x, z) => [x, y, z], L = o.len ?? 1.0;
  B.sweep([[-0.7, 0.018], [-0.66, 0.03], [-0.6, 0.02], [L, 0.02]].map(([z, r]) => ({ p: sp(0, z), r, col: wood })), { seg: 6, bone: 'handR', ref: [0, 1, 0], capStart: 'round', capSeg: 1 });
  B.sweep([[L - 0.04, 0.025], [L, 0.045], [L + 0.06, 0.045], [L + 0.09, 0.025]].map(([z, r]) => ({ p: sp(0, z), r, col: o.gold || '#f0c03c' })), { seg: 7, bone: 'handR', ref: [0, 1, 0] });
  for (const [x, k] of o.trident ? [[0, 1], [0.11, 0.78], [-0.11, 0.78]] : [[0, 1]]) {
    if (x) B.sweep([{ p: sp(0, L + 0.07), r: 0.018, col: iron }, { p: sp(x * 0.8, L + 0.1), r: 0.018 }, { p: sp(x, L + 0.2), r: 0.016 }], { seg: 5, bone: 'handR', ref: [0, 1, 0] });
    const z0 = L + (x ? 0.18 : 0.07);
    B.sweep([[z0, 0.018, 0.014], [z0 + 0.09 * k, 0.055 * k, 0.018], [z0 + 0.24 * k, 0.036 * k, 0.014], [z0 + 0.38 * k, 0.005, 0.004]].map(([z, rx, rz]) => ({ p: sp(x, z), rx, rz, col: iron })), { seg: 6, bone: 'handR', ref: [0, 1, 0], capEnd: 'round', capSeg: 1, capLen: 0.02 });
  }
  tuft(B, sp(0, L - 0.02), [0, y - 0.13, L - 0.16], 0.05, 0.035, o.tassel || '#d8402f', { bone: 'handR', ref: [1, 0, 0], seg: 5 });
}

// 동그란 눈알 하나: 가운데 c, 반지름 r, 보는 쪽 n
function bead(B, G, at, c, r, n, s, iris, k = 0.62) { const l = Math.hypot(...n), u = n.map((v) => v / l), w = r * 0.74; B.orb(r, '#fff8ea', { bone: 'head', pos: at('head', c) }, 24, 16); eye(B, G, c.map((v, i) => v + u[i] * r * 1.012), u, s, { w, up: w, lo: w, rim: 0, lid: 0, col: '#fff8ea', iris, irisR: r * k, pupil: 'round', bulge: 1 / 0.74, bone: 'head', lw: 0 }); }
const mixL = (a, b, t) => [a, b, t < 0 ? 0 : t > 1 ? 1 : t];
// ------------------------------------------------------------------ 새우 병졸
function buildShrimp(look) {
  const red = '#ee7450', dk = '#b9432f', lt = '#ffdcc0', cloth = look.cloth, gold = '#f0c03c';
  const K = kit({ thigh: 0.25, shin: 0.27, ankle: 0.05, hipW: 0.09, legDrop: 0.03, spineY: 0.13, chestY: 0.21, shoulderY: 0.1, shoulderW: 0.2, neckY: 0.17, upperArm: 0.24, foreArm: 0.23, headR: 0.2 },
    () => [['antL', 'head', 0.06, 0.24, 0.24], ['antL2', 'antL', 0.1, 0.36, -0.12], ['antR', 'head', -0.06, 0.24, 0.24], ['antR2', 'antR', -0.1, 0.36, -0.12], ['tail', 'hips', 0, 0.02, -0.14]],
    () => { const x = []; for (const [n, s] of SIDES) x.push({ name: 'ant' + n, rest: [s * 0.26, 0.93, -0.3], grav: 0.1, hold: 1.3, drag: 0.09, k: 60, damp: 5, max: 0.8, sway: 0.08 }, { name: 'ant' + n + '2', rest: [s * 0.3, 0.6, -0.9], grav: 0.35, hold: 0.9, drag: 0.12, k: 45, damp: 4, max: 1.1, sway: 0.12 }); x.push({ name: 'tail', rest: [0, -0.6, -0.8], grav: 0.4, hold: 1.1, drag: 0.07, k: 70, damp: 6, max: 0.6 }); return x; }, 0.78, 0.03);
  const { d, R, L, h, rig, B, G, at, hy: HY, c } = K, { yH, yW, yC, ySh, yN } = L, H = { bone: 'head' };
  const v = { hip: [0.14, 0.125], belly: [0.135, 0.13, 0.01], chest: [0.18, 0.15], neck: 0.075, arm: [0.056, 0.048, 0.038, 0.05, 0.034], fist: 0.058, leg: [0.078, 0.066, 0.045, 0.058, 0.038], foot: [0.052, 0.036, 0.16] };
  const F = new Flesh(rig, { sym: false, k: 0.04, ao: 0.6 }); man(F, c, v, { mus: 0, hands: ['', 'fist'], feet: 'boot' });
  // 등딱지 마디: 뒷목에서 엉덩이로 겹쳐 내려온다
  for (let i = 0; i < 5; i++) { const t = i / 4, y = lerp(yC + 0.1, yH + 0.03, t); F.ball([0, y, -0.075 - 0.015 * Math.sin(t * PI)], [0.172 - t * 0.02, 0.062, 0.125 - t * 0.015], { bone: t < 0.4 ? 'chest' : t < 0.8 ? 'spine' : 'hips', k: 0.012 }); }
  // 집게손
  { const x = d.shoulderW, y = ySh - d.upperArm - d.foreArm, b = { bone: 'handL', k: 0.02 }; F.ball([x, y - 0.075, 0.01], [0.048, 0.085, 0.062], b); F.tube([[x, y - 0.11, 0.045], [x + 0.012, y - 0.2, 0.085], [x, y - 0.285, 0.05]], [0.04, 0.032, 0.008], { ...b, k: 0.012 }); F.tube([[x, y - 0.11, -0.02], [x - 0.012, y - 0.18, -0.03], [x, y - 0.255, 0.018]], [0.032, 0.026, 0.007], { ...b, k: 0.012 }); }
  // 머리: 갑각과 뾰족한 이마
  F.limb(h(0, 0.02, -0.35), h(0, 0.1, 0.35), R * 0.72, R * 0.76, { ...H, k: 0.05 }); F.limb(h(0, 0.08, 0.4), h(0, -0.16, 1.32), R * 0.68, R * 0.26, { ...H, k: 0.06 }); F.ball(h(0.5, -0.12, 0.35), [R * 0.32, R * 0.42, R * 0.62], { ...H, both: 1, k: 0.03 }); F.limb(h(0.26, 0.66, 0.3), h(0.14, 0.42, 1.05), R * 0.11, R * 0.07, { ...H, both: 1, k: 0.03 }); F.ball(h(0, -0.42, 0.9), [R * 0.3, R * 0.13, R * 0.34], { ...H, k: 0.03, cut: 1 });
  const seg = (y) => Math.abs(Math.sin(y * 40)); F.paint((x, y, z, nx, ny, nz) => { const ax = Math.abs(x); if (y > yN + 0.03) { const u = (y - HY) / R; return u < -0.25 ? mixL(red, lt, sst(-0.25, -0.55, u)) : mixL(red, dk, sst(0.2, 0.75, u) * 0.6 + 0.35 * Math.max(0, Math.sin(z * 34 + ax * 20)) * sst(0.1, 0.4, u)); } if (ax < d.shoulderW * 0.72 && y < ySh + 0.05 && y > yH - 0.1) return nz > 0.15 ? mixL(lt, '#f0b890', seg(y) > 0.94 ? 1 : 0.1) : mixL(red, dk, 0.4 * seg(y)); return mixL(red, dk, 0.45 * Math.abs(Math.sin(y * 26)) + (y < 0.3 ? 0.35 : 0)); });
  F.mesh(B, { cell: 0.036, fine: [{ box: [h(-0.95, -0.75, -0.4), h(0.95, 0.95, 1.65)], cell: 0.021 }, ...manFine(F, c, v, { head: 0.021, hand: 0.018, foot: 0.03 }, { asym: 1, feet: false }).slice(1)] });
  const TF = F.part(isTrunk);
  // 이마뿔: 톱니가 선다
  horned(B, 'head', [h(0, 0.62, 0.2), h(0, 0.82, 0.8), h(0, 0.72, 1.5), h(0, 0.78, 2.1)], 0.042, dk, { n: 9, seg: 8, tip: lt, pow: 0.7 }); for (let i = 0; i < 5; i++) { const z = 0.55 + i * 0.27; horned(B, 'head', [h(0, 0.78 - i * 0.012, z), h(0, 0.98 - i * 0.02, z + 0.06), h(0, 1.08 - i * 0.03, z + 0.2)], 0.015, dk, { n: 2, seg: 5, tip: lt }); }
  for (const s of [1, -1]) {
    // 자루 눈
    const e = at('head', h(s * 0.72, 0.62, 0.72)), e0 = at('head', h(s * 0.38, 0.36, 0.62)); B.sweep([{ p: e0, r: 0.036 }, { p: [(e0[0] + e[0]) / 2, (e0[1] + e[1]) / 2 + 0.012, (e0[2] + e[2]) / 2], r: 0.028 }, { p: e, r: 0.034 }].map((q) => ({ ...q, col: dk })), { seg: 10, bone: 'head' }); bead(B, G, at, h(s * 0.72, 0.62, 0.72), 0.058, [s * 0.3, 0.05, 1], s, look.eyes);
    // 턱다리: 입 앞에서 꼼지락거린다
    for (const [z, l, w] of [[1.12, 0.16, 0.05], [0.86, 0.19, 0.09], [0.55, 0.17, 0.12]]) B.sweep([[0.0, 0, 0.015], [0.55, -0.35, 0.014], [0.7, -0.75, 0.011], [0.25, -1, 0.004]].map(([a, y, r]) => ({ p: at('head', h(s * (0.16 + (a * w) / R), -0.42 + (y * l) / R, z + 0.12 * a)), r, col: y < -0.5 ? lt : dk })), { seg: 7, bone: 'head', capEnd: 'round' });
    const a = 'ant' + (s > 0 ? 'L' : 'R'), w1 = rig.world[rig.index[a]], w2 = rig.world[rig.index[a + '2']], v1 = [w2.x - w1.x, w2.y - w1.y, w2.z - w1.z]; B.sweep([0, 0.25, 0.5, 0.75, 1].map((t) => ({ p: [v1[0] * t, v1[1] * t + 0.02 * Math.sin(t * PI), v1[2] * t * t], r: lerp(0.017, 0.011, t), col: t < 0.3 ? dk : red })), { seg: 7, bone: a, capStart: 'round', capEnd: 'round', capSeg: 1 }); B.sweep([0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => ({ p: [s * 0.15 * t, 0.3 * Math.sin(t * 2.2) , -0.62 * t * t], r: lerp(0.011, 0.002, t), col: t > 0.5 ? lt : red })), { seg: 6, bone: a + '2', capEnd: 'round', capSeg: 1 });
  }
  // 꼬리: 마디 셋과 부채 지느러미
  { const T = new Flesh(rig, { k: 0.015, ao: 0.4 }), w = rig.world[rig.index.tail]; for (const [y, z, a, b] of [[-0.08, -0.05, 0.115, 0.075], [-0.16, -0.12, 0.095, 0.065], [-0.23, -0.19, 0.075, 0.055]]) T.ball([0, w.y + y, w.z + z], [a, b, b * 1.1], { bone: 'tail', rot: [0.8, 0, 0] }); T.paint((x, y) => mixL(red, dk, Math.abs(Math.sin(y * 38)) * 0.6)); T.mesh(B, { cell: 0.026 }); for (const [a, l] of [[0, 0.2], [0.55, 0.19], [-0.55, 0.19], [1.05, 0.16], [-1.05, 0.16]]) B.sweep([[0, 0.2], [0.3, 0.8], [0.65, 1.1], [0.9, 0.85], [1, 0.35]].map(([t, m]) => ({ p: [Math.sin(a) * l * t, -0.255 - Math.cos(a) * l * t * 0.62, -0.215 - Math.cos(a) * l * t * 0.72 - Math.abs(a) * 0.012], rx: 0.04 * m, rz: 0.008, col: t > 0.6 ? dk : a ? red : lt })), { seg: 8, bone: 'tail', ref: [0, 0.75, -0.65], capEnd: 'round' }); }
  // 병졸 옷: 소매 없는 더그레와 띠, 벙거지
  drape(B, { top: ySh + 0.035, len: ySh + 0.035 - yW + 0.02, r0: [0.12, 0.105], r1: [0.19, 0.178], n: 40, m: 6, pow: 0.42, from: PI / 2 + 0.3, to: PI / 2 + TAU - 0.3, skin: (x, y) => ({ chest: sst(yW, yC, y), spine: 1 - sst(yW, yC, y) }), col: (t, a) => { const e = Math.min(a - PI / 2 - 0.3, PI / 2 + TAU - 0.3 - a); return e < 0.16 ? '#f4ead2' : t > 0.93 ? '#f4ead2' : cloth; } });
  { const top = yW + 0.0, len = 0.3; drape(B, { top, len, r0: [0.172, 0.165], r1: [0.255, 0.235], n: 44, m: 6, pow: 0.75, pleat: [9, 0.05], skin: skirtSkin(d, top, len), col: (t) => (t > 0.9 ? '#f4ead2' : t > 0.8 ? gold : cloth) }); ring(B, [0, top + 0.004, 0], 0.172, 0.164, 0.028, 0.014, gold, { hips: 0.4, spine: 0.6 }, { seg: 26 }); B.orb(0.04, '#d8402f', { bone: 'hips', pos: at('hips', [0, top + 0.004, 0.182]), scale: [1, 1, 0.5] }, 12, 8); }
  B.sweep([[0.0, 0.98, '#232840'], [0.015, 1.04, '#2f3654'], [0.04, 1.02, '#2f3654'], [0.055, 0.62, '#2f3654'], [0.16, 0.58, '#2f3654'], [0.24, 0.44, '#3a4266'], [0.275, 0.2, '#3a4266'], [0.28, 0.02, '#3a4266']].map(([y, r, col]) => ({ p: at('head', [0, HY + R * 0.66 + y, 0.03 - R * 0.28 - y * 0.25]), rx: R * r, rz: R * r, col })), { seg: 26, bone: 'head', capStart: 'flat' }); B.sweep([[0.058, 0.635], [0.085, 0.63]].map(([y, r]) => ({ p: at('head', [0, HY + R * 0.66 + y, 0.012 - R * 0.28 ]), r: R * r, col: gold })), { seg: 26, bone: 'head' }); for (const x of [-0.02, 0.02, 0]) horned(B, 'head', [[x * 0.5, HY + R * 0.66 + 0.27, -0.09], [x * 2, HY + R * 0.66 + 0.33, -0.12], [x * 3, HY + R * 0.66 + 0.24, -0.2]], 0.024, '#e84a3a', { n: 4, seg: 6, tip: '#ff9a6a' });
  for (const [Ln, s] of SIDES) { B.sweep([[0.05, 0.6], [0.045, 0.95], [0.0, 1.1], [-0.05, 1.16], [-0.055, 1.0]].map(([y, m]) => ({ p: [s * d.shoulderW, ySh + y, 0], rx: 0.074 * m, rz: 0.08 * m, col: y < -0.03 ? gold : cloth, w: { ['arm' + Ln]: 1 } })), { seg: 16, capStart: 'round' }); }
  for (let i = 0; i < 5; i++) { const y0 = yW + 0.025 + i * 0.05; stroke(B, TF, [[[0, y0, 0], [-0.55, 0, 1]], [[0, y0 - 0.008, 0], [0, 0, 1]], [[0, y0, 0], [0.55, 0, 1]]], 0.009, '#d9946c', { fat: 0.6, n: 12, lift: 0.002 }); }
  spear(B, G, { len: 0.95, y: -0.05 });
  const geometry = B.build();
  return { rig, dims: d, geometry, glowGeometry: G.build(), height: HY + R * 2, dangles: K.dangles };
}

// ------------------------------------------------------------------ 꽃게 장수
function buildCrab(look) {
  const red = look.skin, dk = '#8e2420', lt = '#ffe6c8', cloth = look.cloth, gold = '#f0c03c';
  const d = bipedDims({ thigh: 0.21, shin: 0.21, ankle: 0.05, hipW: 0.17, legDrop: 0.03, spineY: 0.12, chestY: 0.2, shoulderY: 0.12, shoulderW: 0.46, neckY: 0.24, upperArm: 0.26, foreArm: 0.25, headR: 0.2 });
  const yH = d.hipY, yW = yH + d.spineY, yC = yW + d.chestY, ySh = yC + d.shoulderY, yN = yC + d.neckY, rig = makeRig(bipedRigDef(d, [])), B = new Builder(rig), G = new Builder(rig), at = (bone, p) => { const w = rig.world[rig.index[bone]]; return [p[0] - w.x, p[1] - w.y, p[2] - w.z]; };
  const F = new Flesh(rig, { sym: true, k: 0.04, ao: 0.7 }), cy = ySh + 0.02;
  // 넓적한 등딱지가 머리와 몸통을 겸한다. 배는 마디진 흰 살
  F.ball([0, cy, -0.02], [0.53, 0.3, 0.35], { bone: 'chest' }); F.ball([0, cy + 0.12, -0.02], [0.36, 0.23, 0.27], { bone: 'chest', k: 0.09 }); F.ball([0, yC - 0.03, 0.02], [0.4, 0.24, 0.27], { bone: 'spine', k: 0.05 }); F.ball([0, yW - 0.06, 0.01], [0.28, 0.2, 0.21], { bone: 'hips', k: 0.06 });
  F.ball([0.27, cy + 0.06, 0.2], [0.13, 0.1, 0.12], { bone: 'chest', both: 1, k: 0.06 }); F.limb([0.04, cy + 0.12, 0.29], [0.24, cy + 0.17, 0.22], 0.04, 0.035, { bone: 'chest', both: 1, k: 0.04 }); F.ball([0, cy - 0.055, 0.345], [0.15, 0.05, 0.06], { bone: 'chest', k: 0.02, cut: 1 });
  for (let i = 0; i < 6; i++) { const a = -0.42 + i * 0.27, x = Math.cos(a) * 0.52, y = cy + Math.sin(a) * 0.27; F.limb([x * 0.92, y, -0.01], [x * 1.0 + Math.cos(a) * (0.11 - i * 0.008), y + Math.sin(a) * 0.09 + 0.035, 0.0], 0.052, 0.012, { bone: 'chest', both: 1, k: 0.025 }); }
  const lL = { bone: 'legL', both: 1 }, yL = yH - d.legDrop, yK = yL - d.thigh; F.limb([d.hipW, yL, 0], [d.hipW, yK, 0.01], 0.105, 0.066, { ...lL, k: 0.04 }); F.ball([d.hipW, yK, 0.02], 0.07, { bone: 'shinL', both: 1, k: 0.015 }); F.limb([d.hipW, yK - 0.02, 0.01], [d.hipW, d.ankle, 0], 0.066, 0.052, { bone: 'shinL', both: 1, k: 0.02 }); F.limb([d.hipW, 0.045, -0.03], [d.hipW + 0.01, 0.03, 0.17], 0.062, 0.032, { bone: 'footL', both: 1, k: 0.03, sq: [1.2, 0.8, 1] });
  const DOT = [[0.12, 0.3, 0.12, 0.04], [0.26, 0.24, 0.1, 0.03], [0.38, 0.14, 0.14, 0.026], [0.2, 0.32, -0.06, 0.05], [0.36, 0.2, -0.1, 0.038], [0.1, 0.26, -0.24, 0.055], [0.3, 0.14, -0.24, 0.04], [0.02, 0.35, 0.02, 0.026], [0.45, 0.06, 0.02, 0.028]].map(([x, y, z, r]) => ({ p: F.hit([0, cy, 0], [x, y, z]).p, r })), dots = (x, y, z) => { let m = 1; for (const q of DOT) m = Math.min(m, Math.hypot(Math.abs(x) - q.p[0], y - q.p[1], z - q.p[2]) - q.r); return m; }; F.paint((x, y, z, nx, ny, nz) => { const bl = sst(cy - 0.02, cy - 0.12, y); if (y < yH - 0.05) return mixL(red, dk, 0.25 + 0.4 * Math.abs(Math.sin(y * 24))); return bl > 0.5 ? mixL(lt, '#f0b890', Math.max(0, 0.6 - nz) * 0.8) : mixL(red, dk, sst(0.45, 0.95, ny) * 0.55 + bl * 0.3); }); F.mark(dots, '#ffd9b4');
  F.mark((x, y, z) => (z < 0.15 ? 1 : Math.hypot(x / 0.145, (y - cy + 0.055 - x * x * 1.6) / 0.042) - 1), '#4a1014');
  F.mesh(B, { cell: 0.05, fine: [{ box: [[-0.4, cy - 0.16, 0.05], [0.4, cy + 0.3, 0.45]], cell: 0.03 }] });
  // 얼굴: 자루 눈, 굵은 눈썹, 턱수염처럼 오물거리는 턱다리와 거품
  for (const s of [1, -1]) {
    const p = [s * 0.16, yN + 0.33, 0.22], e = at('head', p); B.sweep([[s * 0.13, yN + 0.02, 0.17, 0.052], [s * 0.145, yN + 0.13, 0.185, 0.04], [s * 0.155, yN + 0.25, 0.21, 0.046]].map(([x, y, z, r]) => ({ p: at('head', [x, y, z]), r, col: y > yN + 0.2 ? red : dk })), { seg: 12, bone: 'head' }); void e; bead(B, G, at, p, 0.082, [s * 0.16, -0.04, 1], s, look.eyes === '#1a1420' ? '#d8782a' : look.eyes, 0.56);
    B.sweep([[0.07, 0.03, 0.008], [0.1, 0.052, 0.022], [0.17, 0.088, 0.027], [0.24, 0.115, 0.018], [0.275, 0.115, 0.004]].map(([x, y, r]) => ({ p: at('head', [s * x, yN + 0.33 + y, 0.265 - x * 0.12]), rx: r, rz: r * 0.8, col: '#2a1a1c' })), { seg: 8, bone: 'head', ref: [0, 0, 1], capStart: 'round', capEnd: 'round' });
    for (const [x, l] of [[0.04, 0.12], [0.1, 0.14]]) B.sweep([[0, 0, 0.022], [0.035, -0.4, 0.02], [0.03, -0.8, 0.015], [-0.02, -1, 0.005]].map(([a, y, r]) => ({ p: at('chest', [s * (x + a), cy - 0.055 + y * l, 0.33 - x * 0.35]), r, col: y < -0.6 ? lt : dk })), { seg: 8, bone: 'chest', capStart: 'round', capEnd: 'round' });
    // 옆구리의 작은 다리 셋: 마디가 꺾인다
    for (let i = 0; i < 3; i++) { const y = yC + 0.0 - i * 0.085, z = -0.07 - i * 0.055, x = s * (0.4 - i * 0.045), bn = i < 1 ? 'chest' : 'spine', P = [[x * 0.85, y, z, 0.045], [x + s * 0.16, y + 0.1, z - 0.02, 0.05], [x + s * 0.27, y + 0.12, z - 0.01, 0.036], [x + s * 0.33, y - 0.02, z + 0.01, 0.04], [x + s * 0.35, y - 0.14, z + 0.03, 0.024], [x + s * 0.31, y - 0.27, z + 0.06, 0.004]]; B.sweep(P.map(([a, b, cc, r], j) => ({ p: at(bn, [a, b, cc]), r, col: j === 2 || j > 3 ? dk : red })), { seg: 10, bone: bn, capStart: 'round', capEnd: 'round' }); }
  }
  for (const [x, y, r] of [[0.13, -0.06, 0.032], [0.175, -0.035, 0.022], [0.1, -0.1, 0.02], [-0.14, -0.06, 0.028], [-0.1, -0.095, 0.018], [0.19, -0.075, 0.015]]) { const q = F.hit([0, cy + y, 0], [x * 3, 0, 1]); G.orb(r, '#eaf8ff', { bone: 'chest', pos: at('chest', [q.p[0], q.p[1], q.p[2] + r * 0.5]) }, 12, 8); G.orb(r * 0.28, '#ffffff', { bone: 'chest', pos: at('chest', [q.p[0] + r * 0.3, q.p[1] + r * 0.4, q.p[2] + r * 1.35]) }, 7, 5); }
  // 팔과 큰 집게: 왼쪽이 더 크다
  for (const [Ln, s] of SIDES) {
    const k = s > 0 ? 1.22 : 1.0, x = s * d.shoulderW, yE = ySh - d.upperArm, yR = yE - d.foreArm, A = new Flesh(rig, { k: 0.02, ao: 0.5 }), a = { bone: 'arm' + Ln }, f = { bone: 'fore' + Ln }, hd = { bone: 'hand' + Ln, k: 0.03 };
    A.ball([x - s * 0.03, ySh, 0], [0.1, 0.1, 0.1], a); A.limb([x, ySh - 0.02, 0], [x, yE + 0.02, 0], 0.082, 0.07, a); A.ball([x, yE, 0], 0.076, f); A.limb([x, yE - 0.02, 0], [x, yR, 0], 0.066, 0.086, f); A.limb([x + s * 0.05, yE - 0.09, 0], [x + s * 0.11, yE - 0.05, 0.01], 0.035, 0.01, f);
    const Y = (t) => yR - t * k, Z = (t) => 0.02 + t * k; A.ball([x, Y(0.13), Z(0.0)], [0.115 * k, 0.17 * k, 0.17 * k], hd); A.ball([x, Y(0.02), Z(0)], [0.07 * k, 0.07 * k, 0.08 * k], hd);
    A.tube([[x, Y(0.2), Z(0.08)], [x + s * 0.01, Y(0.36), Z(0.2)], [x, Y(0.5), Z(0.18)], [x, Y(0.6), Z(0.06)]], [0.1 * k, 0.082 * k, 0.055 * k, 0.012 * k], { ...hd, k: 0.035 }); A.tube([[x, Y(0.22), Z(-0.07)], [x - s * 0.01, Y(0.35), Z(-0.13)], [x, Y(0.46), Z(-0.09)], [x, Y(0.54), Z(0.02)]], [0.08 * k, 0.058 * k, 0.04 * k, 0.01 * k], { ...hd, k: 0.03 });
    for (const [t, z] of [[0.36, 0.09], [0.43, 0.1], [0.5, 0.085]]) A.ball([x, Y(t), Z(z)], 0.026 * k, { ...hd, k: 0.008 }); for (const [t, z] of [[0.33, -0.05], [0.4, -0.045]]) A.ball([x, Y(t), Z(z)], 0.022 * k, { ...hd, k: 0.008 }); for (const t of [0.06, 0.15, 0.24]) A.limb([x + s * 0.09 * k, Y(t), Z(0.02)], [x + s * 0.145 * k, Y(t - 0.02), Z(0.03)], 0.03 * k, 0.008, { ...hd, k: 0.015 });
    A.paint((px, y, z, nx) => { const t = (yR - y) / k; return t > 0.3 ? mixL(red, lt, sst(0.36, 0.56, t) * 0.95) : t > 0 ? mixL(red, dk, 0.5 * sst(0.2, 0.0, t)) : mixL(red, dk, 0.55 * Math.abs(Math.sin(y * 22))); }); A.mark((px, y, z) => { let m = 1; const t = (yR - y) / k; for (const [a, b, r] of [[0.1, 0.09, 0.03], [0.17, -0.02, 0.035], [0.08, -0.05, 0.024], [0.22, 0.12, 0.022]]) m = Math.min(m, Math.hypot(t - a, (z - 0.02) / k - b) - r); return (px - x) * s < 0.02 ? 1 : m; }, '#ffd9b4'); A.mesh(B, { cell: 0.038 });
    B.sweep([[0.1, 0.5], [0.095, 0.92], [0.05, 1.12], [0.0, 1.22], [-0.012, 1.08]].map(([y, m]) => ({ p: [x + s * 0.008, ySh + y, 0], rx: 0.112 * m, rz: 0.122 * m, col: y < 0.03 ? gold : cloth, w: { ['arm' + Ln]: 1 } })), { seg: 18, capStart: 'round' });
  }
  // 띠와 치마, 옥 장식
  { const top = yW - 0.0, len = 0.29; drape(B, { top, len, r0: [0.31, 0.25], r1: [0.42, 0.36], n: 52, m: 8, crisp: true, pow: 0.75, pleat: [10, 0.03], skin: skirtSkin(d, top, len), col: (t) => (t > 0.86 ? gold : (t * 3) % 1 < 0.3 ? shade(cloth, -0.12) : cloth) }); const w = { hips: 0.4, spine: 0.6 }; ring(B, [0, top + 0.01, 0], 0.312, 0.252, 0.042, 0.02, gold, w, { seg: 32 }); ring(B, [0, top + 0.01, 0], 0.318, 0.258, 0.02, 0.02, '#c98a28', w, { seg: 32 }); B.orb(0.078, '#2f9a86', { bone: 'hips', pos: at('hips', [0, top + 0.01, 0.285]), scale: [1, 1, 0.5] }, 18, 12); B.orb(0.03, '#a8f0dc', { bone: 'hips', pos: at('hips', [-0.02, top + 0.035, 0.32]), scale: [1.2, 0.8, 0.4] }, 10, 6); }
  // 장수 전립: 넓은 챙, 옥 꼭지, 붉은 술
  { const y = yN + 0.1, z = -0.09; B.sweep([[0, 1.28, '#1e2238'], [0.012, 1.34, '#2c3252'], [0.035, 1.32, '#2c3252'], [0.05, 0.8, '#2c3252'], [0.14, 0.74, '#2c3252'], [0.21, 0.55, '#38406a'], [0.245, 0.25, '#38406a'], [0.25, 0.02, '#38406a']].map(([yy, r, col]) => ({ p: at('head', [0, y + yy, z]), r: 0.19 * r, col })), { seg: 28, bone: 'head', capStart: 'flat' }); B.sweep([[0.05, 0.815], [0.085, 0.8]].map(([yy, r]) => ({ p: at('head', [0, y + yy, z]), r: 0.19 * r, col: gold })), { seg: 28, bone: 'head' }); B.orb(0.036, '#2f9a86', { bone: 'head', pos: at('head', [0, y + 0.275, z]) }, 12, 8); for (const x of [-0.03, 0, 0.03]) horned(B, 'head', [[x * 0.4, y + 0.26, z], [x * 1.4, y + 0.36, z - 0.1], [x * 2, y + 0.3, z - 0.24], [x * 2.4, y + 0.16, z - 0.32]], 0.032, '#e84a3a', { n: 6, seg: 7, tip: '#ff9a6a' }); }
  const geometry = B.build();
  return { rig, dims: d, geometry, glowGeometry: G.build(), height: geometry.boundingBox.max.y, dangles: [] };
}

// ------------------------------------------------------------------ 자라 장군
function buildTurtle(look) {
  const green = look.skin, gd = '#2f6446', gl = '#e4edb0', shell = '#5e4c33', shellL = '#a08a52', shellD = '#33291f', gold = '#f0c03c', cloth = look.cloth, armor = '#2f4c6c', white = '#f6f4ec';
  const K = kit({ thigh: 0.25, shin: 0.26, ankle: 0.06, hipW: 0.175, legDrop: 0.04, spineY: 0.15, chestY: 0.26, shoulderY: 0.12, shoulderW: 0.39, neckY: 0.21, upperArm: 0.28, foreArm: 0.27, headR: 0.21 },
    ({ rel, h }) => [['eyes', 'head', ...rel(h(0, 0.2, 0.6))], ['beard', 'head', ...rel(h(0, -0.62, 1.05))], ['beard2', 'beard', 0, -0.2, 0.02], ['plume', 'head', ...rel(h(0, 1.95, -0.2))]],
    [{ name: 'beard', rest: [0, -1, 0.12], grav: 1, hold: 0.6, drag: 0.08, k: 60, damp: 6, max: 0.9, limit: (q) => { if (q.z < 0.05) q.z = 0.05; } }, { name: 'beard2', rest: [0, -1, 0], grav: 1, hold: 0.3, drag: 0.1, k: 50, damp: 5, max: 1 }, { name: 'plume', rest: [0, 0.25, -1], grav: 0.7, hold: 1, drag: 0.09, k: 55, damp: 5, max: 1.1 }], 0.86, 0.05);
  const { d, R, L, h, rig, B, G, at, hy: HY, c } = K, { yH, yW, yC, ySh, yN } = L, H = { bone: 'head' };
  const v = { hip: [0.28, 0.225], belly: [0.33, 0.265, 0.02], chest: [0.35, 0.255], neck: 0.115, arm: [0.12, 0.108, 0.085, 0.105, 0.078], fist: 0.1, leg: [0.142, 0.128, 0.095, 0.115, 0.088], foot: [0.115, 0.066, 0.26] };
  const F = new Flesh(rig, { sym: true, k: 0.055, ao: 0.6 }); man(F, c, v, { mus: 0.1, hands: ['fist', 'fist'], feet: 'bare' });
  // 머리: 부리 달린 늙은 자라
  F.ball(h(0, 0.12, 0.0), [R * 0.9, R * 0.82, R * 1.0], { ...H, k: 0.05 }); F.limb(h(0, 0.02, 0.6), h(0, -0.18, 1.32), R * 0.62, R * 0.34, { ...H, k: 0.07 }); F.limb(h(0, -0.1, 1.3), h(0, -0.42, 1.52), R * 0.3, R * 0.06, { ...H, k: 0.04 }); F.limb(h(0.2, 0.52, 0.86), h(0.74, 0.56, 0.36), R * 0.14, R * 0.13, { ...H, both: 1, k: 0.04 }); F.ball(h(0.6, 0.24, 0.72), [R * 0.24, R * 0.2, R * 0.22], { ...H, both: 1, k: 0.03, cut: 1 }); F.ball(h(0.5, -0.32, 0.5), [R * 0.42, R * 0.32, R * 0.6], { ...H, both: 1, k: 0.05 }); F.ball(h(0.12, 0.02, 1.58), R * 0.05, { ...H, both: 1, k: 0.01, cut: 1 });
  const plate = (x, y, z) => Math.sin(x * 31 + Math.sin(y * 23) * 1.2) * Math.sin(y * 29 + z * 11), mouth = (x, y, z) => { const u = (y - HY) / R, w = (z - 0.05) / R; return w < 0.35 || y < yN ? 1 : Math.abs(u + 0.31 - 0.13 * Math.max(0, 1 - w) - (w > 1.3 ? (w - 1.3) * -0.5 : 0)) - 0.034; };
  F.paint((x, y, z, nx, ny, nz) => { const ax = Math.abs(x), u = (y - HY) / R, w = (z - 0.05) / R; if (y > yN + 0.02) return w > 1.05 && u < 0.05 ? mixL(gl, '#c8b468', sst(1.05, 1.5, w)) : u < -0.32 ? mixL(gl, green, 0.15) : mixL(green, gd, 0.25 + 0.35 * Math.max(0, plate(x, y, z)) + 0.35 * sst(0.4, 0.8, u)); if (ax < 0.3 && y < ySh + 0.03 && y > yH - 0.04 && nz > 0.25) return gl; return mixL(green, plate(x, y, z) > 0.1 ? gd : gl, plate(x, y, z) > 0.1 ? 0.6 : 0.12); });
  F.mark(mouth, '#24382a');
  F.mesh(B, { cell: 0.05, fine: [{ box: [h(-1.05, -0.8, -0.4), h(1.05, 1.0, 1.75)], cell: 0.0245 }, ...manFine(F, c, v, { head: 0.0245, hand: 0.029, foot: 0.04 }).slice(1)] });
  { const TF = F.part(isTrunk); for (let i = 0; i < 5; i++) { const y0 = yW - 0.0 + i * 0.075; stroke(B, TF, [[[0, y0 + 0.012, 0], [-0.9, 0, 1]], [[0, y0, 0], [-0.4, 0, 1]], [[0, y0, 0], [0.4, 0, 1]], [[0, y0 + 0.012, 0], [0.9, 0, 1]]], 0.012, '#8c9c56', { fat: 0.6, n: 18, lift: 0.002 }); } stroke(B, TF, [0.02, 0.12, 0.22, 0.32].map((y) => [[0, yW - 0.02 + y, 0], [0, 0, 1]]), 0.011, '#8c9c56', { fat: 0.6, n: 14, lift: 0.002 }); }
  toeNails(B, c, v, gl); for (const [Ln, sx] of SIDES) for (const tz of [-0.055, 0.0, 0.055]) horned(B, 'hand' + Ln, [[sx * (d.shoulderW + 0.07), ySh - d.upperArm - d.foreArm - 0.12, tz], [sx * (d.shoulderW + 0.105), ySh - d.upperArm - d.foreArm - 0.15, tz], [sx * (d.shoulderW + 0.1), ySh - d.upperArm - d.foreArm - 0.2, tz]], 0.017, gl, { n: 3, seg: 6 });
  const HF = F.part(isHead);
  for (const s of [1, -1]) {
    const q = HF.hit(h(s * 0.2, 0.24, 0.5), [s, 0.02, 0.75]); eye(B, G, q.p.map((a0, i) => a0 + q.n[i] * R * 0.06), [s * 0.8, 0.05, 1], s, { w: R * 0.23, up: R * 0.15, lo: R * 0.12, tilt: 0.12, frown: 0.9, col: '#fff4c8', iris: look.eyes, irisR: R * 0.14, pupil: 'round', line: '#1c2a1c', lw: R * 0.045, bulge: 1.5 });
    for (let i = 0; i < 3; i++) lock(B, F, HF.hit(h(s * 0.1, 0.45, 0.4), [s * (0.32 + i * 0.3), 0.18 + i * 0.05, 1 - i * 0.2]), [s, 0.3 - i * 0.25, -0.1], { len: R * (0.42 + i * 0.12), w: R * 0.13, th: R * 0.08, up: 0.5, bend: [0, -0.3, 0], col: white, tip: '#d8dccc', bone: 'head', sink: 0 });
    lock(B, F, HF.hit(h(0, -0.18, 0.9), [s * 0.5, 0, 0.75]), [s * 0.7, -0.75, 0.15], { len: R * 1.15, w: R * 0.13, th: R * 0.08, up: 0.45, bend: [s * 0.1, -0.5, 0.1], row: 6, col: white, tip: '#d8dccc', bone: 'head' });
  }
  { const o = rig.world[rig.index.beard], b = rig.world[rig.index.beard2]; for (const [x, w, l] of [[0, 0.062, 0.3], [0.045, 0.045, 0.22], [-0.045, 0.045, 0.22]]) B.sweep([[o.y + 0.045, 0.2, 'beard'], [o.y, 0.8, 'beard'], [o.y - 0.1, 1.05, 'beard'], [b.y - 0.02, 0.95, 'beard2'], [b.y - l * 0.6, 0.6, 'beard2'], [b.y - l, 0.04, 'beard2']].map(([y, m, bn], i) => ({ p: [x * (1 - i * 0.12), y, o.z - 0.01 + 0.01 * i - Math.abs(x) * 0.4], rx: w * m, rz: 0.036 * m, col: i > 3 ? '#d8dccc' : white, w: { [bn]: 1 } })), { seg: 9, ref: [0, 0, 1], capStart: 'round', capEnd: 'round' }); }
  // 등딱지: 여섯모 판이 볼록한 반구와 두툼한 테
  { const S = new Flesh(rig, { sym: true, k: 0.02, ao: 0.5 }), sy = (yC + yW) / 2 + 0.05, sr = [0.53, 0.63, 0.43], z0 = -0.12, b = { bone: 'chest' }; S.ball([0, sy, z0], sr, b); S.slab([0, sy, z0 + 0.51], [0.9, 0.9, 0.5], 0.005, { ...b, cut: 1, k: 0.02 });
    const cells = [[0, 0.03, 0.3], [0, 0.56, 0.25], [0, -0.5, 0.25], [0.5, 0.3, 0.26], [0.5, -0.24, 0.26], [0.42, 0.74, 0.17], [0.42, -0.7, 0.17], [0.82, 0.04, 0.18], [0.78, 0.5, 0.13], [0.78, -0.46, 0.13]], cd = (x, y) => { let m = 9, k = 0, u = 9; cells.forEach(([a, bb, r], i) => { const q = Math.hypot(Math.abs(x) - a, y - bb) / r; if (q < m) { u = m; m = q; k = i; } else if (q < u) u = q; }); return [m, u, k]; };
    for (const [x, y, r] of cells) { const zz = -Math.sqrt(Math.max(0, 1 - x * x - y * y)); S.ball([x * sr[0], sy + y * sr[1], z0 + zz * sr[2]], [r * 0.72 * sr[0], r * 0.72 * sr[1], 0.05], { ...b, both: x ? 1 : 0, k: 0.025 }); }
    S.paint((x, y, z) => { const [m] = cd(x / sr[0], (y - sy) / sr[1]); return m < 0.55 ? mixL(shellL, '#c8b070', 1 - m / 0.55) : mixL(shellL, shell, sst(0.55, 1.0, m)); }); S.mark((x, y, z) => (z > z0 - 0.02 ? 1 : cd(x / sr[0], (y - sy) / sr[1])[1] - cd(x / sr[0], (y - sy) / sr[1])[0] - 0.15), shellD); S.mark((x, y, z) => (z > z0 - 0.02 ? 1 : Math.abs(cd(x / sr[0], (y - sy) / sr[1])[0] - 0.6) - 0.035), shell); S.mesh(B, { cell: 0.05 });
    const n = 40; B.sweep(Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * TAU, sc = 1 + 0.02 * Math.cos(a * 20); return { p: at('chest', [Math.cos(a) * sr[0] * 1.03 * sc, sy + Math.sin(a) * sr[1] * 1.03 * sc, z0 + 0.0]), rx: 0.05 + 0.012 * Math.cos(a * 20), rz: 0.062, col: Math.floor(i / 2) % 2 ? shellL : '#83703f' }; }), { seg: 9, bone: 'chest', ref: [0, 0, 1] }); }
  // 갑옷: 어깨 판, 팔뚝, 띠와 비늘 치마
  const top = yW - 0.01, len = d.spineY + d.thigh * 0.78; drape(B, { top, len, r0: [0.325, 0.27], r1: [d.hipW + 0.25, 0.38], n: 52, m: 16, crisp: true, pow: 0.75, pleat: [9, 0.02], skin: skirtSkin(d, top, len), col: (t, a) => { const f = (t * 4) % 1, k = Math.floor((a / TAU) * 52 + (Math.floor(t * 4) % 2) * 2) % 4; return t > 0.93 ? gold : f < 0.25 ? '#1c3048' : k === 0 ? gold : Math.floor(t * 4) % 2 ? cloth : armor; } });
  { const w = { hips: 0.4, spine: 0.6 }; ring(B, [0, top + 0.006, 0.004], 0.33, 0.276, 0.046, 0.022, gold, w, { seg: 32 }); ring(B, [0, top + 0.006, 0.004], 0.337, 0.283, 0.022, 0.022, '#a8322c', w, { seg: 32 }); B.orb(0.076, '#d8402f', { bone: 'hips', pos: at('hips', [0, top + 0.006, 0.315]), scale: [1.05, 1, 0.5] }, 18, 12); B.orb(0.026, '#ff9a7a', { bone: 'hips', pos: at('hips', [-0.022, top + 0.034, 0.345]), scale: [1.2, 0.8, 0.4] }, 10, 6); }
  for (const [Ln, s] of SIDES) { const arm = 'arm' + Ln, x = s * d.shoulderW, yA = ySh - d.upperArm - d.foreArm, r = v.arm[3], W = { ['fore' + Ln]: 1 };
    for (let i = 0; i < 4; i++) { B.orb(0.166 - i * 0.004, i % 2 ? cloth : armor, { bone: arm, pos: [s * (0.022 + i * 0.006), 0.062 - i * 0.052, 0], scale: [1.02, 0.42, 1.12] }, 20, 9); B.orb(0.169 - i * 0.004, gold, { bone: arm, pos: [s * (0.022 + i * 0.006), 0.046 - i * 0.052, 0], scale: [1.02, 0.1, 1.12] }, 20, 5); }
    B.sweep([[0.17, 0.92, gold], [0.165, 1.12, gold], [0.145, 1.14, armor], [0.06, 1.0, armor], [0.045, 1.03, gold], [0.022, 1.0, gold]].map(([y, m, col]) => ({ p: [x, yA + y, 0], r: r * m, col, w: W })), { seg: 16 }); }
  // 투구: 물결 장식 뿔과 붉은 구슬
  const HR = R * 0.98, y0 = HY + R * 0.62, zc = 0.03, w = { head: 1 }; B.sweep([[-0.04, 1.1, gold], [-0.03, 1.26, gold], [0.03, 1.28, gold], [0.06, 1.05, gold], [0.065, 1.02, armor], [0.3, 1.0, armor], [0.6, 0.84, armor], [0.82, 0.58, armor], [0.95, 0.3, gold], [1.0, 0.16, gold], [1.16, 0.1, gold], [1.24, 0.14, gold], [1.34, 0.02, gold]].map(([y, r, col]) => ({ p: [0, y0 + y * HR, zc], rx: r * HR, rz: r * HR * 1.08, col, w })), { seg: 30, capStart: 'flat', capEnd: 'round', capSeg: 1 });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + PI / 6; B.sweep([[0.08, 1.02], [0.32, 1.01], [0.61, 0.85], [0.82, 0.59], [0.95, 0.31]].map(([y, r]) => ({ p: at('head', [Math.cos(a) * r * HR, y0 + y * HR, zc + Math.sin(a) * r * HR * 1.08]), r: 0.009, col: gold })), { seg: 5, bone: 'head', ref: [Math.cos(a), 0, Math.sin(a)] }); } B.orb(0.042, '#d8402f', { bone: 'head', pos: at('head', [0, y0 + 0.36 * HR, zc + HR * 1.06]), scale: [1, 1.25, 0.6] }, 16, 10);
  for (const s of [1, -1]) horned(B, 'head', [[s * HR * 0.92, y0 + HR * 0.35, zc], [s * HR * 1.5, y0 + HR * 0.55, zc + 0.02], [s * HR * 1.85, y0 + HR * 1.15, zc + 0.04], [s * HR * 1.6, y0 + HR * 2.0, zc + 0.06]], 0.036, gold, { n: 9, seg: 8, tip: '#fff0b0', pow: 0.6 });
  drape(B, { top: y0, len: R * 1.15, r0: [HR * 1.02, HR * 1.08], r1: [HR * 1.42, HR * 1.4], z0: zc, z1: zc - 0.02, from: PI - 0.1, to: TAU + 0.1, n: 24, m: 12, crisp: true, pow: 1.1, skin: () => w, col: (t) => (t > 0.86 ? gold : (t * 3) % 1 < 0.25 ? gold : Math.floor(t * 3) % 2 ? cloth : armor) });
  for (const [x, t] of [[0, 0], [0.016, 0.05], [-0.016, 0.04]]) B.sweep([[0, 0, 0.35], [0.1, 0.07, 1], [0.24, 0.06, 0.95], [0.4, -0.05, 0.05]].map(([z, y, m]) => ({ p: [x, y - t, -z], rx: 0.04 * m, rz: 0.03 * m, col: z > 0.2 ? '#ff9a6a' : '#e84a3a' })), { seg: 8, bone: 'plume', ref: [0, 1, 0], capEnd: 'round' });
  spear(B, G, { len: 1.05, y: -0.095, trident: true, wood: '#5a3426', tassel: '#e84a3a' });
  const geometry = B.build(); void yC;
  return { rig, dims: d, geometry, glowGeometry: G.build(), height: y0 + HR * 1.3, dangles: K.dangles };
}

// ------------------------------------------------------------------ 돌미륵: 큰 갓을 쓴 화강암 불상. 돌갑옷은 따로 떼어 낼 수 있다
function buildMireuk(look) {
  const K = kit({ thigh: 0.26, shin: 0.28, ankle: 0.07, hipW: 0.155, legDrop: 0.04, spineY: 0.17, chestY: 0.28, shoulderY: 0.12, shoulderW: 0.36, neckY: 0.2, upperArm: 0.3, foreArm: 0.29, headR: 0.25 }, [], [], 0.92, 0.01);
  const { d, R, L, h, rig, B, G, at, hy: HY, c } = K, { yH, yW, yC, ySh, yN } = L, A = new Builder(rig), H = { bone: 'head' }, st = '#b9b6a8', sd = '#8b897d', sl = '#dedbca', dk = '#4e4d47', moss = '#82ae56', glow = look.eyes;
  const v = { hip: [0.255, 0.22], belly: [0.285, 0.25, 0.015], chest: [0.33, 0.25], neck: 0.115, arm: [0.13, 0.118, 0.104, 0.12, 0.092], fist: 0.112, leg: [0.15, 0.138, 0.115, 0.128, 0.108], foot: [0.12, 0.07, 0.29] };
  const F = new Flesh(rig, { sym: true, k: 0.06, ao: 0.85 }); man(F, c, v, { mus: 0.1, hands: ['fist', 'fist'], feet: 'bare' });
  // 머리: 너그럽고 도톰한 얼굴, 반쯤 감은 눈, 어깨에 닿는 귀
  F.ball(h(0, 0.12, -0.06), [R * 0.9, R * 0.98, R * 0.95], { ...H, k: 0.05 }); F.ball(h(0, -0.4, 0.1), [R * 0.76, R * 0.52, R * 0.72], { ...H, k: 0.07 }); F.ball(h(0.42, -0.24, 0.55), [R * 0.32, R * 0.28, R * 0.28], { ...H, both: 1, k: 0.06 }); F.ball(h(0, -0.72, 0.52), [R * 0.24, R * 0.17, R * 0.2], { ...H, k: 0.05 });
  F.limb(h(0, 0.3, 0.84), h(0, -0.1, 1.04), R * 0.055, R * 0.1, { ...H, k: 0.025 }); F.ball(h(0.11, -0.14, 0.95), R * 0.075, { ...H, both: 1, k: 0.012 }); F.tube([h(0.06, 0.28, 0.87), h(0.3, 0.42, 0.8), h(0.6, 0.27, 0.62)], [R * 0.045, R * 0.055, R * 0.03], { ...H, both: 1, k: 0.025, kj: 0.03 });
  F.ball(h(0.34, 0.08, 0.76), [R * 0.24, R * 0.15, R * 0.16], { ...H, both: 1, k: 0.02 }); F.tube([h(0.12, 0.05, 0.99), h(0.34, -0.01, 0.98), h(0.58, 0.06, 0.8)], [R * 0.018, R * 0.034, R * 0.018], { ...H, both: 1, k: 0.01, kj: 0.02, cut: 1 });
  F.tube([h(0.0, -0.4, 0.97), h(0.13, -0.385, 0.95), h(0.27, -0.33, 0.86)], [R * 0.075, R * 0.06, R * 0.02], { ...H, both: 1, k: 0.015, kj: 0.02 }); F.tube([h(0, -0.455, 1.03), h(0.15, -0.435, 1.0), h(0.3, -0.36, 0.9)], [R * 0.016, R * 0.018, R * 0.012], { ...H, both: 1, k: 0.006, kj: 0.01, cut: 1 }); F.limb(h(0, -0.52, 0.93), h(0.1, -0.515, 0.91), R * 0.07, R * 0.05, { ...H, both: 1, k: 0.015 });
  F.ball(h(0.95, 0.02, -0.04), [R * 0.12, R * 0.4, R * 0.2], { ...H, both: 1, k: 0.025 }); F.limb(h(0.98, -0.3, 0.0), h(1.0, -0.78, 0.04), R * 0.1, R * 0.13, { ...H, both: 1, k: 0.02 }); F.ball(h(1.06, 0.06, 0.03), [R * 0.06, R * 0.24, R * 0.09], { ...H, both: 1, k: 0.02, cut: 1 });
  for (const y of [-0.02, 0.04]) F.ball([0, yN + y, 0.02], [v.neck * 1.18, 0.022, v.neck * 1.18], { ...H, k: 0.02 });                    // 목의 세 줄
  const chip = (x, y, z) => Math.sin(x * 10 + Math.sin(y * 7) * 1.3) * Math.sin(y * 8 + 1) * Math.sin(z * 9 + 0.5); F.paint((x, y, z, nx, ny) => { const n = chip(x, y, z); return mixL(st, n > 0 ? sl : sd, Math.abs(n) * 0.65 + (ny < -0.4 ? 0.35 : 0) + (ny > 0.6 ? 0.2 : 0)); }); F.mark((x, y, z, nx, ny) => 0.86 - (ny * 0.6 + chip(x + 2, y + 1, z) * 0.55 + 0.1 * Math.sin(x * 27 + z * 21)) + (y > yN || y > ySh + 0.14 ? 1 : 0), moss);
  F.mesh(B, { cell: 0.05, fine: manFine(F, c, v, { head: R * 0.088, hand: 0.034, foot: 0.045 }) }); const HF = F.part(isHead), TF = F.part(isTrunk);
  for (const s of [1, -1]) { stroke(G, HF, [[h(0, 0.02, 0), [s * 0.13, 0, 1]], [h(0, -0.025, 0), [s * 0.34, 0, 1]], [h(0, 0.02, 0), [s * 0.62, 0, 1]]], R * 0.042, glow, { fat: 1, n: 12, lift: R * 0.02 }); }
  { const q = HF.hit(h(0, 0.48, 0), [0, 0, 1]); G.orb(R * 0.085, glow, { bone: 'head', pos: at('head', q.p), scale: [1, 1, 0.6] }, 14, 10); }
  // 가사: 왼어깨에서 흘러내리는 두툼한 주름
  for (let i = 0; i < 7; i++) stroke(B, TF, [[[0, ySh + 0.03 - i * 0.035, 0], [0.95 - i * 0.02, 0.28 - i * 0.05, 0.4]], [[0, yC + 0.07 - i * 0.05, 0], [0.35, 0.0, 1]], [[0, yC - 0.02 - i * 0.055, 0], [-0.3, 0, 1]], [[0, yC + 0.0 - i * 0.05, 0], [-1, 0, 0.35]]], 0.02, i % 2 ? sd : sl, { fat: 1, n: 20, lift: 0.009 });
  for (const pts of [[[0.06, 0.15], [0.16, 0.06], [0.08, -0.03], [0.19, -0.13]], [[-0.12, 0.17], [-0.21, 0.07], [-0.14, -0.02], [-0.24, -0.14]]]) stroke(G, TF, pts.map(([x, y]) => [[x * 0.5, yC + y, 0], [x * 1.4, 0, 1]]), 0.015, glow, { fat: 1, n: 14, lift: 0.014 });
  { const top = yW + 0.02, len = d.spineY + d.thigh * 1.15; drape(B, { top, len, r0: [0.27, 0.24], r1: [d.hipW + 0.235, 0.36], n: 54, m: 9, pow: 0.7, pleat: [12, 0.055], skin: skirtSkin(d, top, len), col: (t, a) => (t > 0.94 ? sl : Math.sin(a * 12 + Math.sin(t * 5)) > 0.25 ? mixL(sl, st, 0.4) : mixL(st, sd, 0.35)) }); ring(B, [0, top - 0.01, 0.005], 0.276, 0.246, 0.032, 0.018, sl, { hips: 0.4, spine: 0.6 }, { seg: 30 }); for (const x of [0.03, -0.03]) B.sweep([0, 0.35, 0.7, 1].map((t) => ({ p: [x + x * t * 1.2, top - 0.02 - 0.24 * t, 0.262 + 0.06 * t], rx: 0.026, rz: 0.012, col: t > 0.8 ? sl : sd, w: { hips: 1 } })), { seg: 8, ref: [0, 0, 1], capEnd: 'flat' }); }
  for (const [Ln, s] of SIDES) { const yA = ySh - d.upperArm - d.foreArm, x = s * d.shoulderW; drape(B, { x0: x, z0: 0, z1: -0.02, top: yA + 0.27, len: 0.25, r0: [0.122, 0.126], r1: [0.142, 0.185], n: 26, m: 5, pow: 1, pleat: [6, 0.05], hem: (a) => 0.06 * Math.max(0, -Math.sin(a)), skin: () => ({ ['fore' + Ln]: 1 }), col: (t) => (t > 0.85 ? sl : st) }); }
  // 네모난 두 겹 갓: 모서리가 깨진 넓은 돌판
  const top = HY + R * 0.93, sq = sup(9), col = (y0, y1, r) => B.sweep([[y0, r * 1.05, sd], [y1, r, st]].map(([y, rr, k]) => ({ p: at('head', [0, y, 0]), r: rr, col: k })), { seg: 20, bone: 'head', capStart: 'flat', capEnd: 'flat' }); col(top - 0.05, top + R * 0.42, R * 0.62);
  for (const [y, r, t] of [[0.36, 1.62, 0.2], [0.98, 1.14, 0.18]]) B.sweep([[0, 0.93, sd], [0.03, 1.0, sd], [t * 0.62, 1.04, sl], [t, 0.95, st], [t + 0.1, 0.45, sd]].map(([yy, m, k]) => ({ p: at('head', [0, top + (y + yy) * R, 0]), rx: r * R * m, rz: r * R * m, col: k })), { seg: 36, bone: 'head', capStart: 'flat', capEnd: 'flat', shape: (a) => sq(a) * (Math.abs(a - 2.36) < 0.22 ? 0.93 : 1) }); col(top + R * 0.56, top + R * 1.02, R * 0.42); col(top + R * 1.16, top + R * 1.42, R * 0.2); B.orb(R * 0.21, sl, { bone: 'head', pos: at('head', [0, top + R * 1.55, 0]), scale: [1, 1.25, 1] }, 14, 10);
  for (const [x, z, r] of [[-0.95, -0.75, 0.42], [-0.6, -1.1, 0.3], [1.05, 0.4, 0.26]]) B.orb(R * r, moss, { bone: 'head', pos: at('head', [x * R, top + R * 0.56, z * R]), scale: [1.2, 0.3, 1.1] }, 12, 6);
  // ---- 떼어 낼 수 있는 돌갑옷: 거친 바윗덩이가 겹겹이 들러붙었다
  const rock = (bone, p, sc, rot, k) => A.add(new THREE.IcosahedronGeometry(1, 0).scale(...sc), ['#7c766a', '#958e7e', '#69645b'][k], { bone, pos: p, rot, order: 'YXZ' });
  for (const [Ln, s] of SIDES) { rock('arm' + Ln, [s * 0.05, 0.06, 0], [0.22, 0.17, 0.23], [0.3, 0.5 * s, 0.2 * s], 0); rock('arm' + Ln, [s * 0.14, -0.04, 0.05], [0.15, 0.14, 0.17], [0.8, 0.2 * s, 0.4 * s], 1); rock('arm' + Ln, [s * 0.02, 0.17, -0.05], [0.13, 0.11, 0.14], [0.2, 0.9 * s, 0.1], 2); rock('fore' + Ln, [s * 0.05, -0.1, 0.0], [0.15, 0.17, 0.17], [0.5, 0.3 * s, 0.3], 2); rock('fore' + Ln, [s * 0.07, -0.21, 0.04], [0.12, 0.1, 0.14], [0.1, 0.8 * s, 0.6], 0); rock('shin' + Ln, [s * 0.01, -0.08, 0.06], [0.15, 0.17, 0.13], [0.3, 0.5 * s, 0.2], 1);
    rock('chest', at('chest', [s * 0.16, yC + 0.05, 0.22]), [0.17, 0.15, 0.1], [-0.1, s * 0.4, s * 0.5], s > 0 ? 0 : 1); rock('chest', at('chest', [s * 0.27, yC - 0.06, 0.15]), [0.12, 0.13, 0.1], [0.3, s * 0.9, s * 0.2], 2); rock('chest', at('chest', [s * 0.17, yC, -0.24]), [0.19, 0.2, 0.1], [0.1, s * 0.3, s * 0.3], s > 0 ? 2 : 0); rock('spine', at('spine', [s * 0.12, yW + 0.09, 0.25]), [0.13, 0.1, 0.08], [0.2, s * 0.3, s * 0.7], s > 0 ? 1 : 0); }
  rock('chest', at('chest', [0, yC - 0.03, 0.28]), [0.12, 0.14, 0.08], [0.1, 0.2, 0.6], 2);
  const geometry = B.build(), armor = A.build();
  return { rig, dims: d, geometry, armor, glowGeometry: G.build(), height: top + R * 1.8, dangles: [] };
}

// ------------------------------------------------------------------ 두 발 무리에 넘기는 설정
export function dunBiped(look) {
  if (look.buddha) return {
    body: buildMireuk(look),
    cfg: { stance: { spine: [0.06, 0, 0], armL: [-0.1, 0, 0.16], foreL: [-0.5, 0, 0], armR: [-0.1, 0, -0.16], foreR: [-0.5, 0, 0], legL: [0, 0, 0.06], legR: [0, 0, -0.06] }, gait: { kick: 0.55, arm: 0.45, lean: 0.05, look: 0.3, bounce: 1.4 }, waddle: 0.07, stiff: 0.7, lie: 0.26, toon: { rim: 0.5, detail: { s: 0.62, a: 0.5, w: 0.5 } } },
    init: mireukForm,
  };
  const skin = { rim: 0.6, detail: { s: 1.3, a: 0.2, w: 0.25 }, spec: { k: 0.09, p: 28 } };
  if (look.sea === 'shrimp') return {
    body: buildShrimp(look), cfg: { toon: skin, lie: 0.17,
      stance: { spine: [0.24, 0, 0], head: [-0.2, 0, 0], legL: [-0.32, 0, 0.1], shinL: [0.62, 0, 0], legR: [-0.32, 0, -0.1], shinR: [0.62, 0, 0], armL: [-0.7, 0, 0.3], foreL: [-1.1, 0, 0], armR: [-0.35, 0, -0.22], foreR: [-1.05, 0, 0], handR: [0.1, 0, 0] },
      gait: { arm: 0.5, bounce: 1.3, armR: 0.15, lean: 0.3 }, runOver: { armR: [-0.35, 0, -0.2], foreR: [-1.1, 0, 0], foreL: [-1.0, 0, 0] } },
  };
  if (look.sea === 'crab') return {
    body: buildCrab(look), cfg: { toon: skin, waddle: 0.12, lie: 0.32,
      stance: { spine: [0.08, 0, 0], legL: [-0.4, 0, 0.3], shinL: [0.7, 0, -0.1], legR: [-0.4, 0, -0.3], shinR: [0.7, 0, 0.1], armL: [-0.8, 0.2, 0.35], foreL: [-1.25, 0, 0], armR: [-0.8, -0.2, -0.35], foreR: [-1.25, 0, 0] },
      gait: { arm: 0.25, bounce: 1.5, lean: 0.05, kick: 0.8 }, runOver: { armL: [-0.9, 0.2, 0.3], armR: [-0.9, -0.2, -0.3], foreL: [-1.4, 0, 0], foreR: [-1.4, 0, 0] } },
  };
  return {
    body: buildTurtle(look), cfg: { toon: skin, waddle: 0.07, lie: 0.36,
      stance: { spine: [0.1, 0, 0], head: [-0.05, 0, 0], legL: [-0.25, 0, 0.14], shinL: [0.48, 0, 0], legR: [-0.25, 0, -0.14], shinR: [0.48, 0, 0], armL: [-0.15, 0, 0.36], foreL: [-0.7, 0, 0], armR: [-0.35, 0, -0.26], foreR: [-1.0, 0, 0], handR: [-0.1, 0, 0] },
      gait: { arm: 0.45, hip: 1.4, armR: 0.1, lean: 0.14 }, runOver: { armR: [-0.35, 0, -0.26], foreR: [-1.1, 0, 0], foreL: [-0.8, 0, 0] } },
    init: turtleForm,
  };
}

// ------------------------------------------------------------------ 형태 바꾸기. m.setForm(번호, 바로)
// 돌미륵: 1 이면 돌갑옷을 둘렀다
export function mireukForm(m, body) {
  const b = m.mesh.geometry.boundingSphere || new THREE.Sphere(new THREE.Vector3(0, 1, 0), 3);
  const a = bindSkinned(body.armor, m.material, m.skeleton, b), o = bindSkinned(outlineGeometry(body.armor), m.outlineMat, m.skeleton, b);
  a.castShadow = true; o.userData.outline = true;
  m.inner.add(a, o);
  m.onOutline = (on) => { o.visible = on && a.visible; };
  m.setForm = (f) => { a.visible = o.visible = f === 1; };
  m.setForm(1);
}
// 자라 장군: 1 껍데기에 숨음(빙글빙글 돈다), 2 뒤집혀 버둥거림
function turtleForm(m) {
  const I = m.I, hide = ['armL', 'armR', 'legL', 'legR', 'head'].map((n) => I[n]), s = { k: 0, f: 0, spin: 0, side: 1 };
  const d = m.dims, mid = d.spineY + d.chestY * 0.5;           // 허리에서 등딱지 가운데까지
  m.setForm = (f, now) => { s.f = f; if (f) s.side = f === 1 ? 1 : -1; if (now) s.k = f ? 1 : 0; };
  const up = m.afterUpdate;
  m.afterUpdate = (dt) => {
    up.call(m, dt);
    s.k += ((s.f ? 1 : 0) - s.k) * (1 - Math.exp(-dt * 9));
    if (m.dead) s.f = 0;
    const k = s.k < 0.004 ? 0 : s.k, B = m.bones, fast = m.action?.name === 'strike' ? 22 : m.action?.name === 'windup' ? 14 : 5;
    s.spin = s.f === 1 ? s.spin + dt * fast : s.spin * Math.exp(-dt * 6);
    m.inner.rotation.y = s.f === 2 ? Math.sin(m.time * 5) * 0.12 : s.spin % TAU;
    const z = 1 - (s.side > 0 ? k : k * 0.15);
    for (const i of hide) B[i].scale.setScalar(Math.max(0.02, z));
    if (!k) return;
    const h = B[I.hips], root = B[0], t = m.time;
    h.rotation.x += (s.side * (PI / 2) - h.rotation.x) * k;
    h.rotation.y *= 1 - k; h.rotation.z = h.rotation.z * (1 - k) + (s.side < 0 ? Math.sin(t * 7) * 0.09 * k : 0);
    for (const n of ['spine', 'chest']) { const r = B[I[n]].rotation; r.x *= 1 - k; r.y *= 1 - k; r.z *= 1 - k; }
    root.position.y += ((s.side > 0 ? 0.24 : 0.52) - d.hipY - root.position.y) * k;
    root.position.z += (-s.side * mid - root.position.z) * k;
    if (s.side < 0) for (const [n, p, a] of [['armL', 0, -1.2], ['armR', 1.4, -1.2], ['legL', 2.6, -0.9], ['legR', 4, -0.9]]) { const r = B[I[n]].rotation; r.x += (a + Math.sin(t * 13 + p) * 0.7 - r.x) * k; }
  };
}

// ------------------------------------------------------------------ 불가사리(네 발): 코끼리 코, 쇠 비늘과 바늘 털
export const IRON = {
  pal: { body: '#67707f', back: '#3f4757', belly: '#8a7f86', leg: '#4b5464', paw: '#2c323e', muzzle: '#7f8796', snout: '#9aa2b0', crest: '#2c323e', earIn: '#a87a72', nose: '#2a2028', lid: '#363d4b' },
  bones: [['trunk1', 'head', 0, -0.05, 0.4], ['trunk2', 'trunk1', 0, -0.15, 0.08], ['trunk3', 'trunk2', 0, -0.145, 0.02]],
  dangles: [
    { name: 'trunk1', rest: [0, -0.9, 0.45], grav: 0.8, hold: 1.0, drag: 0.05, k: 60, damp: 6, max: 0.8, sway: 0.05 }, { name: 'trunk2', rest: [0, -1, 0.12], grav: 0.8, hold: 0.8, drag: 0.07, k: 50, damp: 5, max: 0.9, sway: 0.08 },
    { name: 'trunk3', rest: [0, -0.8, 0.6], grav: 0.2, hold: 1.0, drag: 0.09, k: 45, damp: 5, max: 1.0, sway: 0.12 },
  ],
};
// 쇠를 먹을 때마다 자란다
export function ironForm(m) {
  const base = m.scale; let want = base;
  m.setForm = (f, now) => { want = base * (1 + 0.07 * f); if (now) { m.scale = want; m.inner.scale.setScalar(want); } };
  const up = m.afterUpdate;
  m.afterUpdate = (dt) => { up.call(m, dt); if (Math.abs(m.scale - want) > 0.002) { m.scale += (want - m.scale) * (1 - Math.exp(-dt * 4)); if (!(m._punch > 0)) m.inner.scale.setScalar(m.scale); } };
}

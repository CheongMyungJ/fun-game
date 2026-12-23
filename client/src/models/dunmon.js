// 던전 몬스터의 몸: 새우 병졸·꽃게 장수·자라 장군(바다 무리), 돌미륵, 불가사리의 쇠 장식
// 뼈대와 동작은 monster.js 의 두 발·네 발 공통 것을 쓰고, 여기서는 겉모습과 형태 바꾸기(setForm)만 맡는다
import * as THREE from 'three';
import { Builder, makeRig, outlineGeometry, bindSkinned, mix } from './util.js';
import { shade, bipedDims, bipedRigDef, chainW, column, sup, bipedArm, bipedFist, bipedLeg, bipedFoot, addEye, onSurf, surfPatch, patch, tuft, horn, domeGeo, add3, norm3, D2R, lerp, clamp, smooth, SIDES } from './monster.js';

const TAU = Math.PI * 2, PI = Math.PI;
const FA = (deg, sx) => (90 - sx * deg) * D2R;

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
// 엉덩이를 덮는 짧은 갑옷 치마
function skirt(B, d, top, len, r0, r1, cols, shape) {
  const skin = (p) => { const t = clamp((top - p.y) / len, 0, 1), k = 0.6 * smooth(t * 1.15); if (k < 0.01) return { hips: 1 }; const sL = clamp(0.5 + p.x / (d.hipW * 2), 0, 1); return { hips: 1 - k, legL: k * sL, legR: k * (1 - sL) }; };
  const n = cols.length, rings = [];
  cols.forEach((c, i) => { for (const t of [i / n, (i + 0.94) / n]) rings.push({ p: [0, top - len * t, 0], rx: lerp(r0[0], r1[0], t) + (t > i / n ? 0.012 : 0), rz: lerp(r0[1], r1[1], t) + (t > i / n ? 0.012 : 0), col: c }); });
  B.sweep(rings.reverse(), { seg: 16, skin, shape, capStart: 'flat' });
}
const beadEye = (B, G, x, y, z, r, o = {}) => {       // 자루 끝에 달린 눈
  const from = o.from, bone = 'head';
  if (from) B.sweep([{ p: from, r: r * 0.5, col: o.stalk }, { p: [(from[0] + x) / 2, (from[1] + y) / 2 + r * 0.2, (from[2] + z) / 2], r: r * 0.42 }, { p: [x, y - r * 0.5, z], r: r * 0.55 }], { seg: 6, bone });
  B.orb(r, '#fff8ea', { bone, pos: [x, y, z] }, 12, 8);
  G.orb(r * 0.7, o.col || '#1a1420', { bone, pos: [x + Math.sign(x) * r * 0.12, y, z + r * 0.42] }, 10, 7);
  G.orb(r * 0.22, '#ffffff', { bone, pos: [x + Math.sign(x) * r * 0.1 + r * 0.25, y + r * 0.35, z + r * 1.0] }, 6, 4);
};

// ------------------------------------------------------------------ 새우 병졸
function buildShrimp(look) {
  const d = bipedDims({ thigh: 0.24, shin: 0.26, ankle: 0.05, hipW: 0.09, legDrop: 0.03, spineY: 0.13, chestY: 0.21, shoulderY: 0.1, shoulderW: 0.19, neckY: 0.17, upperArm: 0.24, foreArm: 0.23, headR: 0.2 });
  const yH = d.hipY, yW = yH + d.spineY, yC = yW + d.chestY, ySh = yC + d.shoulderY, yN = yC + d.neckY, L = { yH, yW, yC, ySh, yN }, R = d.headR;
  const red = '#f07a58', dk = '#c84f3c', lt = '#ffd9bc', cloth = look.cloth, gold = '#f0c03c';
  const extra = [['antL', 'head', 0.07, 0.24, 0.2], ['antL2', 'antL', 0.1, 0.36, -0.12], ['antR', 'head', -0.07, 0.24, 0.2], ['antR2', 'antR', -0.1, 0.36, -0.12], ['tail', 'hips', 0, 0.02, -0.14]];
  const dangles = [];
  for (const [n, s] of [['L', 1], ['R', -1]]) dangles.push({ name: 'ant' + n, rest: [s * 0.26, 0.93, -0.3], grav: 0.1, hold: 1.3, drag: 0.09, k: 60, damp: 5, max: 0.8, sway: 0.08 }, { name: 'ant' + n + '2', rest: [s * 0.3, 0.6, -0.9], grav: 0.35, hold: 0.9, drag: 0.12, k: 45, damp: 4, max: 1.1, sway: 0.12 });
  dangles.push({ name: 'tail', rest: [0, -0.6, -0.8], grav: 0.4, hold: 1.1, drag: 0.07, k: 70, damp: 6, max: 0.6 });
  const rig = makeRig(bipedRigDef(d, extra)), B = new Builder(rig), G = new Builder(rig);
  const tw = chainW(['hips', 'spine', 'chest', 'head'], [yW, yC, yN + 0.02], [0.05, 0.05, 0.03]);
  const torso = column(B, 0, 0, [
    [yH - 0.07, 0.09, 0.08, dk], [yH, 0.15, 0.13, red], [yW, 0.155, 0.135, red], [yW + 0.12, 0.17, 0.15, red], [yC + 0.03, 0.185, 0.16, red], [ySh - 0.02, 0.18, 0.15, red], [ySh + 0.04, 0.12, 0.11, red], [yN, 0.085, 0.085, dk], [yN + 0.05, 0.08, 0.08],
  ], tw, { seg: 14, capStart: 'round', capSeg: 2 });
  surfPatch(B, torso, 90 * D2R, 3.1, 46 * D2R, 2.4, lt, { seg: 14, rings: 3, lift: 0.006 });
  // 등딱지 마디: 허리에서 꼬리로 이어지는 겹친 판
  for (let i = 0; i < 5; i++) {
    const t = i / 4, y = lerp(yC + 0.06, yH + 0.02, t), bn = t < 0.4 ? 'chest' : t < 0.8 ? 'spine' : 'hips', o = rig.world[rig.index[bn]];
    B.orb(1, i % 2 ? dk : red, { bone: bn, pos: [0, y - o.y, -0.075], scale: [0.185 - t * 0.02, 0.075, 0.13 - t * 0.02] }, 12, 6);
  }
  for (const [z, w, y] of [[-0.05, 0.115, 0], [-0.17, 0.09, -0.02], [-0.27, 0.07, -0.01]]) B.orb(1, z === -0.17 ? dk : red, { bone: 'tail', pos: [0, y - 0.05 + z * 0.5, z * 0.8], scale: [w, 0.06, 0.09] }, 10, 6);
  for (const a of [-0.8, -0.3, 0.3, 0.8]) tuft(B, [Math.sin(a) * 0.03, -0.2, -0.26], [Math.sin(a) * 0.2, -0.3 - Math.cos(a) * 0.08, -0.36 - Math.cos(a) * 0.1], 0.055, 0.012, a === -0.3 || a === 0.3 ? lt : red, { bone: 'tail', ref: [0, 0.8, -0.6], mid: 1.2, tip: dk });
  // 조끼와 띠
  B.band(torso, [[FA(24, 1), 6.3, 0.02], [FA(20, 1), 4.4, 0.07], [FA(8, 1), 2.1, 0.05]], 0.05, cloth, { lift: 0.014, sub: 4 });
  B.band(torso, [[FA(24, -1), 6.3, 0.02], [FA(20, -1), 4.4, 0.07], [FA(8, -1), 2.1, 0.05]], 0.05, cloth, { lift: 0.016, sub: 4 });
  B.sweep([[yW - 0.07, 0.158, 0.138, gold], [yW - 0.055, 0.176, 0.156, gold], [yW - 0.01, 0.178, 0.158, gold], [yW + 0.005, 0.16, 0.14, gold]].map(([y, rx, rz, col]) => ({ p: [0, y, 0], rx, rz, col, w: { hips: 0.4, spine: 0.6 } })), { seg: 14 });
  skirt(B, d, yW - 0.05, 0.26, [0.165, 0.145], [0.235, 0.215], [cloth, shade(cloth, -0.07), cloth], sup(2.2));
  for (const [Ln, sx] of SIDES) {
    bipedArm(B, d, L, Ln, sx, [0.052, 0.045, 0.042, 0.055, 0.038], red, { col2: dk });
    // 집게손: 창을 쥔 손과 빈손
    bipedFist(B, Ln, sx, 0.05, dk);
    if (sx > 0) { horn(B, [[0, -0.04, 0.02], [0.05, -0.14, 0.07], [0.02, -0.24, 0.05]], 0.042, red, { bone: 'handL', col2: dk, n: 4, taper: 0.75 }); horn(B, [[0, -0.05, -0.01], [-0.05, -0.12, 0.03], [-0.025, -0.2, 0.05]], 0.03, red, { bone: 'handL', col2: dk, n: 4, taper: 0.75 }); }
    B.orb(0.085, cloth, { bone: 'arm' + Ln, pos: [sx * 0.012, 0.02, 0], scale: [1.1, 0.75, 1.2] }, 9, 6);
    B.orb(0.088, gold, { bone: 'arm' + Ln, pos: [sx * 0.012, -0.015, 0], scale: [1.12, 0.2, 1.22] }, 9, 4);
    bipedLeg(B, d, L, Ln, sx, [0.075, 0.06, 0.05, 0.055, 0.042], red, { col2: dk });
    bipedFoot(B, d, Ln, [0.058, 0.036, 0.16], dk, { toes: false });
  }
  // 머리: 길쭉한 갑각과 뾰족한 이마뿔, 자루 눈, 수염
  const hy = R * 0.75;
  const head = B.sweep([[-0.16, 0.0, 0.1, 0.1], [-0.08, 0.03, 0.15, 0.155], [0.05, 0.03, 0.155, 0.155], [0.17, 0.005, 0.12, 0.115], [0.27, -0.03, 0.075, 0.07], [0.33, -0.05, 0.04, 0.04]].map(([z, y, rx, ry], i) => ({ p: [0, hy + y, z], rx, rz: ry, col: i < 2 ? dk : red })), { seg: 14, bone: 'head', ref: [0, 1, 0], capStart: 'round', capEnd: 'round', capSeg: 2 });
  surfPatch(B, head, -90 * D2R, 3, 50 * D2R, 1.8, lt, { seg: 12, rings: 2, lift: 0.004 });
  horn(B, [[0, hy + 0.15, 0.02], [0, hy + 0.23, 0.22], [0, hy + 0.2, 0.42]], 0.042, dk, { bone: 'head', col2: lt, n: 6, flat: 0.6 });
  for (const z of [0.1, 0.19, 0.28]) B.cone(0.018, 0.06, 4, lt, { bone: 'head', pos: [0, hy + 0.22 - (z - 0.19) * 0.1, z] });
  for (const sx of [1, -1]) {
    beadEye(B, G, sx * 0.145, hy + 0.13, 0.15, 0.056, { from: [sx * 0.08, hy + 0.07, 0.13], stalk: dk, col: look.eyes });
    // 턱 아래 잔다리
    for (const [z, l] of [[0.2, 0.13], [0.13, 0.15], [0.05, 0.12]]) horn(B, [[sx * 0.05, hy - 0.08, z], [sx * 0.1, hy - 0.15, z + 0.05], [sx * 0.06, hy - 0.09 - l, z + 0.04]], 0.014, dk, { bone: 'head', n: 3, seg: 5 });
    const a = 'ant' + (sx > 0 ? 'L' : 'R'), v = [sx * 0.1, 0.36, -0.12];
    B.sweep([{ p: [0, 0, 0], r: 0.016, col: dk }, { p: [v[0] * 0.5, v[1] * 0.5 + 0.02, v[2] * 0.4], r: 0.013 }, { p: v, r: 0.011 }], { seg: 5, bone: a, capStart: 'round', capEnd: 'round', capSeg: 1 });
    B.sweep([{ p: [0, 0, 0], r: 0.011, col: dk }, { p: [sx * 0.08, 0.2, -0.2], r: 0.009, col: red }, { p: [sx * 0.13, 0.24, -0.5], r: 0.004, col: red }], { seg: 5, bone: a + '2', capEnd: 'round', capSeg: 1 });
  }
  // 병졸 벙거지
  B.sweep([{ p: [0, hy + 0.13, -0.05], rx: 0.17, rz: 0.17, col: '#2a2f45' }, { p: [0, hy + 0.15, -0.05], rx: 0.175, rz: 0.175 }, { p: [0, hy + 0.17, -0.05], rx: 0.105, rz: 0.105 }, { p: [0, hy + 0.27, -0.06], rx: 0.09, rz: 0.09 }, { p: [0, hy + 0.3, -0.06], rx: 0.05, rz: 0.05 }], { seg: 14, bone: 'head', capStart: 'flat', capEnd: 'round', capSeg: 1 });
  B.orb(0.028, gold, { bone: 'head', pos: [0, hy + 0.32, -0.06] }, 7, 5);
  spear(B, G, { len: 0.95, y: -0.05 });
  const geometry = B.build();
  return { rig, dims: d, geometry, glowGeometry: G.build(), height: geometry.boundingBox.max.y * 0.95, dangles };
}

// ------------------------------------------------------------------ 꽃게 장수
function buildCrab(look) {
  const d = bipedDims({ thigh: 0.2, shin: 0.2, ankle: 0.05, hipW: 0.16, legDrop: 0.03, spineY: 0.12, chestY: 0.2, shoulderY: 0.12, shoulderW: 0.42, neckY: 0.24, upperArm: 0.25, foreArm: 0.25, headR: 0.2 });
  const yH = d.hipY, yW = yH + d.spineY, yC = yW + d.chestY, ySh = yC + d.shoulderY, yN = yC + d.neckY, L = { yH, yW, yC, ySh, yN };
  const red = look.skin, dk = '#a8302a', lt = '#ffe2c4', cloth = look.cloth, gold = '#f0c03c';
  const rig = makeRig(bipedRigDef(d, [])), B = new Builder(rig), G = new Builder(rig);
  const co = rig.world[rig.index.chest];
  const tw = chainW(['hips', 'spine', 'chest'], [yW, yC], [0.05, 0.05]);
  // 넓적한 등딱지가 몸통과 머리를 겸한다
  const wide = (a) => 1 + 0.1 * Math.pow(Math.abs(Math.cos(a)), 6);
  const torso = column(B, 0, 0, [
    [yH - 0.06, 0.14, 0.13, lt], [yH + 0.02, 0.24, 0.2, lt], [yW, 0.33, 0.25, lt], [yC - 0.04, 0.42, 0.29, lt], [yC + 0.06, 0.5, 0.32, red], [ySh + 0.02, 0.52, 0.33, red], [yN - 0.02, 0.46, 0.31, red], [yN + 0.1, 0.33, 0.25, red], [yN + 0.17, 0.16, 0.14, red],
  ], tw, { seg: 20, capStart: 'round', capEnd: 'round', capSeg: 2, shape: wide });
  // 배의 마디와 등의 무늬
  for (const f of [1.6, 2.2, 2.8]) B.band(torso, [[FA(48, -1), f + 0.12, 0], [FA(0, 1), f, 0.016], [FA(48, 1), f + 0.12, 0]], 0.016, '#d8a884', { lift: 0.004, sub: 4 });
  for (const [a, f, r] of [[-90, 5.2, 0.07], [-60, 4.7, 0.045], [-120, 4.7, 0.045], [-75, 6.2, 0.035], [-105, 6.2, 0.035]]) patch(B, (() => { const q = onSurf(torso, a * D2R, f, 0.003); return { p: [q.p[0], q.p[1] - co.y, q.p[2]], n: q.n }; })(), r, r, lt, { bone: 'chest', d: 0.012 });
  // 등딱지 가장자리 가시
  for (let i = 0; i < 5; i++) for (const sx of [1, -1]) {
    const y = yC + 0.06 + i * 0.06, x = sx * (0.52 + (i < 3 ? 0.03 : 0) - i * 0.022);
    B.add(new THREE.ConeGeometry(0.045, 0.14, 5), i % 2 ? dk : red, { bone: 'chest', pos: [x, y - co.y, 0.02], rot: [0, 0, -sx * (1.35 - i * 0.18)] });
  }
  // 얼굴: 자루 눈, 거품 문 입, 눈썹
  for (const sx of [1, -1]) {
    const o = rig.world[rig.index.head];
    beadEye(B, G, sx * 0.15, yN + 0.36 - o.y, 0.2, 0.078, { from: [sx * 0.12, yN + 0.08 - o.y, 0.16], stalk: dk, col: look.eyes });
    tuft(B, [sx * 0.07, yN + 0.42 - o.y, 0.24], [sx * 0.25, yN + 0.47 - o.y, 0.22], 0.026, 0.03, '#2a1a1c', { bone: 'head', ref: [0, 0.2, 1] });
    // 옆구리의 작은 다리 셋
    for (let i = 0; i < 3; i++) {
      const y = yC - 0.02 - i * 0.09, z = -0.05 - i * 0.06, x = sx * (0.42 - i * 0.05), bn = i < 1 ? 'chest' : 'spine', w = rig.world[rig.index[bn]];
      horn(B, [[x, y - w.y, z], [x + sx * 0.3, y + 0.12 - w.y, z - 0.02], [x + sx * 0.36, y - 0.22 - w.y, z + 0.05]], 0.042, red, { bone: bn, col2: dk, n: 6, taper: 0.85 });
    }
  }
  B.band(torso, [[FA(26, -1), 5.0, 0], [FA(12, -1), 4.72, 0.03], [FA(0, 1), 4.66, 0.036], [FA(12, 1), 4.72, 0.03], [FA(26, 1), 5.0, 0]], 0.03, '#5a1a20', { lift: 0.004, sub: 4 });
  for (const [a, f, r] of [[20, 4.55, 0.03], [28, 4.4, 0.022], [15, 4.35, 0.018], [-22, 4.5, 0.026], [-14, 4.38, 0.018]]) { const q = onSurf(torso, FA(a, 1), f, r * 0.6); G.orb(r, '#f2fbff', { bone: 'chest', pos: [q.p[0], q.p[1] - co.y, q.p[2]] }, 7, 5); }
  // 장수의 어깨띠와 허리띠, 치마
  B.sweep([[yW - 0.06, 0.32, 0.25, gold], [yW - 0.04, 0.345, 0.272, gold], [yW + 0.02, 0.35, 0.276, gold], [yW + 0.04, 0.34, 0.262, gold]].map(([y, rx, rz, col]) => ({ p: [0, y, 0], rx, rz, col, w: { hips: 0.4, spine: 0.6 } })), { seg: 18, shape: wide });
  B.orb(0.075, '#3a8a7a', { bone: 'hips', pos: [0, d.spineY - 0.01, 0.285], scale: [1, 1, 0.5] }, 9, 6);
  skirt(B, d, yW - 0.03, 0.25, [0.32, 0.25], [0.4, 0.33], [cloth, shade(cloth, 0.05), cloth], sup(2.2));
  for (const [Ln, sx] of SIDES) {
    bipedArm(B, d, L, Ln, sx, [0.085, 0.075, 0.07, 0.085, 0.065], red, { col2: dk });
    // 큰 집게: 몸통 덩이와 두 날
    const k = sx > 0 ? 1.18 : 0.98, hb = 'hand' + Ln;
    B.sweep([[0.02, 0.07, 0.075], [-0.08, 0.13, 0.17], [-0.2, 0.15, 0.2], [-0.3, 0.12, 0.17]].map(([y, rx, rz]) => ({ p: [0, y * k, 0.03 * k], rx: rx * k * 0.8, rz: rz * k, col: red })), { seg: 12, bone: hb, capStart: 'round', capEnd: 'round', capSeg: 2 });
    horn(B, [[0, -0.27 * k, 0.12 * k], [sx * 0.02, -0.44 * k, 0.22 * k], [0, -0.58 * k, 0.05 * k]], 0.085 * k, red, { bone: hb, col2: lt, n: 6, taper: 0.88, flat: 0.75 });
    horn(B, [[0, -0.28 * k, -0.07 * k], [sx * -0.01, -0.42 * k, -0.13 * k], [0, -0.52 * k, 0.01 * k]], 0.062 * k, dk, { bone: hb, col2: lt, n: 6, taper: 0.88, flat: 0.75 });
    for (const z of [0.1, 0.0]) B.orb(0.03 * k, lt, { bone: hb, pos: [sx * 0.1 * k, -0.16 * k, z * k], scale: [0.5, 1, 1] }, 7, 5);
    B.orb(0.13, gold, { bone: 'arm' + Ln, pos: [sx * 0.03, 0.05, 0], scale: [1.1, 0.55, 1.25] }, 10, 6);
    B.orb(0.135, cloth, { bone: 'arm' + Ln, pos: [sx * 0.03, 0.01, 0], scale: [1.1, 0.5, 1.25] }, 10, 6);
    bipedLeg(B, d, L, Ln, sx, [0.095, 0.08, 0.07, 0.078, 0.062], red, { col2: dk });
    bipedFoot(B, d, Ln, [0.08, 0.045, 0.2], dk, { toes: false });
  }
  // 투구: 등딱지 위에 얹은 꼭지 달린 갓모자
  { const o = rig.world[rig.index.head], y = yN + 0.13 - o.y;
    B.sweep([{ p: [0, y, -0.06], r: 0.22, col: '#2f3348' }, { p: [0, y + 0.025, -0.06], r: 0.225 }, { p: [0, y + 0.05, -0.06], r: 0.15 }, { p: [0, y + 0.16, -0.07], r: 0.115 }, { p: [0, y + 0.22, -0.07], r: 0.05 }], { seg: 14, bone: 'head', capStart: 'flat', capEnd: 'round', capSeg: 1 });
    B.orb(0.04, gold, { bone: 'head', pos: [0, y + 0.26, -0.07] }, 8, 6);
    tuft(B, [0, y + 0.27, -0.08], [0, y + 0.22, -0.36], 0.05, 0.04, '#e84a3a', { bone: 'head', ref: [1, 0, 0], bend: [0, 0.1, 0] }); }
  const geometry = B.build();
  return { rig, dims: d, geometry, glowGeometry: G.build(), height: geometry.boundingBox.max.y, dangles: [] };
}

// ------------------------------------------------------------------ 자라 장군
function buildTurtle(look) {
  const d = bipedDims({ thigh: 0.24, shin: 0.25, ankle: 0.06, hipW: 0.17, legDrop: 0.04, spineY: 0.15, chestY: 0.26, shoulderY: 0.12, shoulderW: 0.38, neckY: 0.2, upperArm: 0.28, foreArm: 0.27, headR: 0.22 });
  const yH = d.hipY, yW = yH + d.spineY, yC = yW + d.chestY, ySh = yC + d.shoulderY, yN = yC + d.neckY, L = { yH, yW, yC, ySh, yN }, R = d.headR;
  const green = look.skin, gd = '#3f7552', gl = '#d9e8a0', shell = '#5a4a34', shellL = '#8a7a4c', shellD = '#3a3226', gold = '#f0c03c', cloth = look.cloth, armor = '#34506a';
  const extra = [['beard', 'head', 0, 0.02, 0.27], ['beard2', 'beard', 0, -0.2, 0.02], ['plume', 'head', 0, 0.56, -0.03]];
  const dangles = [
    { name: 'beard', rest: [0, -1, 0.12], grav: 1, hold: 0.6, drag: 0.08, k: 60, damp: 6, max: 0.9, limit: (q) => { if (q.z < 0.05) q.z = 0.05; } }, { name: 'beard2', rest: [0, -1, 0], grav: 1, hold: 0.3, drag: 0.1, k: 50, damp: 5, max: 1 },
    { name: 'plume', rest: [0, 0.25, -1], grav: 0.7, hold: 1, drag: 0.09, k: 55, damp: 5, max: 1.1 },
  ];
  const rig = makeRig(bipedRigDef(d, extra)), B = new Builder(rig), G = new Builder(rig);
  const co = rig.world[rig.index.chest], ho = rig.world[rig.index.hips];
  const tw = chainW(['hips', 'spine', 'chest', 'head'], [yW, yC, yN + 0.02], [0.05, 0.05, 0.03]);
  const torso = column(B, 0, 0, [
    [yH - 0.08, 0.16, 0.14, gd], [yH, 0.28, 0.22, gd], [yW, 0.33, 0.25, green], [yW + 0.13, 0.36, 0.26, green], [yC + 0.04, 0.36, 0.25, green], [ySh, 0.32, 0.22, green], [ySh + 0.07, 0.2, 0.17, green], [yN + 0.02, 0.125, 0.13, green], [yN + 0.1, 0.12, 0.125, green],
  ], tw, { seg: 18, capStart: 'round', capSeg: 2 });
  // 배딱지: 가로로 나뉜 누런 판
  surfPatch(B, torso, 90 * D2R, 3.2, 52 * D2R, 2.3, gl, { seg: 18, rings: 4, lift: 0.014, shape: sup(3) });
  for (const f of [1.9, 2.8, 3.7, 4.6]) B.band(torso, [[FA(44, -1), f, 0.004], [FA(0, 1), f - 0.08, 0.014], [FA(44, 1), f, 0.004]], 0.014, '#9aa860', { lift: 0.02, sub: 4 });
  B.band(torso, [[FA(0, 1), 1.2, 0.01], [FA(0, 1), 5.1, 0.01]], 0.01, '#9aa860', { lift: 0.021, sub: 6 });
  // 등딱지: 반구 + 테두리 + 여섯모 무늬. 'chest' 에 붙는다
  const sc = [0, (yC + yW) / 2 - co.y + 0.05, -0.12], sr = [0.52, 0.62, 0.42];
  { const g = new THREE.SphereGeometry(1, 26, 12, 0, TAU, 0, PI / 2); g.rotateX(-PI / 2); g.scale(...sr); B.add(g, shell, { bone: 'chest', pos: sc }); }
  { const n = 26, pts = []; for (let i = 0; i <= n; i++) { const a = (i / n) * TAU; pts.push({ p: [sc[0] + Math.cos(a) * sr[0] * 1.02, sc[1] + Math.sin(a) * sr[1] * 1.02, sc[2] + 0.01], r: 0.062, col: i % 2 ? shellL : '#75663e' }); } B.sweep(pts, { seg: 7, bone: 'chest', ref: [0, 0, 1] }); }
  { const at = (x, y) => { const q = 1 - x * x - y * y, z = -Math.sqrt(Math.max(0, q)); return { p: [sc[0] + x * sr[0], sc[1] + y * sr[1], sc[2] + z * sr[2]], n: norm3([x / sr[0], y / sr[1], z / sr[2]]) }; };
    const cells = [[0, 0.02, 0.27], [0, 0.52, 0.22], [0, -0.48, 0.22]];
    for (const s of [1, -1]) cells.push([s * 0.48, 0.28, 0.23], [s * 0.48, -0.24, 0.23], [s * 0.42, 0.68, 0.14], [s * 0.42, -0.66, 0.14], [s * 0.79, 0.02, 0.14]);
    for (const [x, y, r] of cells) {
      const q = at(x, y), rot = [-Math.asin(clamp(q.n[1], -1, 1)), Math.atan2(q.n[0], q.n[2]), 0];
      for (const [k, c, h] of [[1, shellD, 0.03], [0.84, shellL, 0.05], [0.55, '#a8965a', 0.066]]) { const g = domeGeo(r * k * 0.82, r * k * 0.9, h, 6, 2); g.rotateZ(0.52); B.add(g, c, { bone: 'chest', rot, order: 'YXZ', pos: q.p }); }
    } }
  // 어깨 갑옷·허리띠·치마
  B.sweep([[yW - 0.06, 0.32, 0.25, gold], [yW - 0.04, 0.35, 0.28, gold], [yW + 0.02, 0.355, 0.285, gold], [yW + 0.04, 0.335, 0.262, gold]].map(([y, rx, rz, col]) => ({ p: [0, y, 0], rx, rz, col, w: { hips: 0.4, spine: 0.6 } })), { seg: 18 });
  B.orb(0.07, '#d8402f', { bone: 'hips', pos: [0, d.spineY - 0.01, 0.29], scale: [1, 1, 0.5] }, 9, 6);
  skirt(B, d, yW - 0.03, 0.34, [0.33, 0.26], [0.42, 0.36], [armor, cloth, armor, cloth], sup(2.2));
  void ho;
  for (const [Ln, sx] of SIDES) {
    bipedArm(B, d, L, Ln, sx, [0.115, 0.1, 0.088, 0.108, 0.084], green, { col2: gd });
    bipedFist(B, Ln, sx, 0.1, gd);
    for (const tz of [-0.05, 0.02, 0.09]) B.cone(0.022, 0.07, 5, gl, { bone: 'hand' + Ln, pos: [sx * -0.02, -0.17, tz], rot: [PI, 0, 0] });
    B.orb(0.165, armor, { bone: 'arm' + Ln, pos: [sx * 0.03, 0.05, 0], scale: [1.15, 0.72, 1.2] }, 12, 7);
    B.orb(0.17, gold, { bone: 'arm' + Ln, pos: [sx * 0.03, 0.0, 0], scale: [1.16, 0.18, 1.22] }, 12, 4);
    B.orb(0.165, cloth, { bone: 'arm' + Ln, pos: [sx * 0.035, -0.05, 0], scale: [1.08, 0.5, 1.12] }, 12, 5);
    const yW2 = ySh - d.upperArm - d.foreArm;
    B.sweep([[0.12, 0.098], [0.11, 0.116], [0.03, 0.108], [0.02, 0.092]].map(([y, r]) => ({ p: [sx * d.shoulderW, yW2 + y, 0], r, col: armor, w: { ['fore' + Ln]: 1 } })), { seg: 10 });
    bipedLeg(B, d, L, Ln, sx, [0.14, 0.125, 0.105, 0.12, 0.098], green, { col2: gd });
    bipedFoot(B, d, Ln, [0.115, 0.06, 0.25], gd, { nail: gl });
  }
  // 머리: 부리 달린 자라 얼굴, 흰 수염, 투구
  const hy = R * 0.95;
  const head = B.sweep([[-0.16, 0.01, 0.13, 0.14], [-0.05, 0.03, 0.195, 0.2], [0.09, 0.02, 0.2, 0.19], [0.21, -0.02, 0.15, 0.13], [0.31, -0.05, 0.085, 0.075], [0.36, -0.075, 0.035, 0.035]].map(([z, y, rx, ry], i) => ({ p: [0, hy + y, z], rx, rz: ry, col: i > 3 ? gl : green })), { seg: 16, bone: 'head', ref: [0, 1, 0], capStart: 'round', capEnd: 'round', capSeg: 2 });
  surfPatch(B, head, -90 * D2R, 2.4, 60 * D2R, 1.8, gl, { seg: 12, rings: 2, lift: 0.004 });
  B.band(head, [[200 * D2R, 2.2, 0], [212 * D2R, 3.4, 0.016], [230 * D2R, 4.4, 0.012]], 0.016, '#2a3a24', { lift: 0.005, sub: 4 });
  B.band(head, [[-20 * D2R, 2.2, 0], [-32 * D2R, 3.4, 0.016], [-50 * D2R, 4.4, 0.012]], 0.016, '#2a3a24', { lift: 0.005, sub: 4 });
  for (const sx of [1, -1]) {
    const a = (sx > 0 ? 152 : 28) * D2R, q = onSurf(head, a, 2.55, 0.003, 0.55);
    addEye(B, G, q.p, q.n, -sx, { w: 0.062, h: 0.05, col: look.eyes, pupil: 'round', pupilK: 0.75, rim: '#1c2a1c', roll: 0.22, hi: 1, lid: { col: gd, y: 0.92, h: 0.95, tilt: 0.36 }, bone: 'head' });
    tuft(B, [q.p[0] * 0.75, q.p[1] + 0.055, q.p[2] + 0.02], [q.p[0] * 1.5, q.p[1] + 0.11, q.p[2] - 0.06], 0.034, 0.03, '#f4f2ea', { bone: 'head', ref: [0, 0.3, 1] });
    tuft(B, [sx * 0.05, hy - 0.08, 0.31], [sx * 0.2, hy - 0.26, 0.27], 0.026, 0.02, '#f4f2ea', { bone: 'head', ref: [0, 0, 1], bend: [sx * 0.05, 0.03, 0.02] });
    B.orb(0.012, '#2a3a24', { bone: 'head', pos: [sx * 0.022, hy - 0.03, 0.37] }, 5, 4);
  }
  tuft(B, [0, 0.06, 0], [0, -0.22, 0.02], 0.085, 0.045, '#f4f2ea', { bone: 'beard', ref: [0, 0, 1], mid: 1.05 });
  tuft(B, [0, 0.03, 0], [0, -0.26, 0], 0.075, 0.035, '#e6e4da', { bone: 'beard2', ref: [0, 0, 1], mid: 0.8 });
  B.sweep([{ p: [0, hy + 0.08, -0.03], r: 0.25, col: gold }, { p: [0, hy + 0.105, -0.03], r: 0.255 }, { p: [0, hy + 0.13, -0.03], r: 0.215, col: armor }, { p: [0, hy + 0.23, -0.03], r: 0.195 }, { p: [0, hy + 0.31, -0.03], r: 0.12 }, { p: [0, hy + 0.35, -0.03], r: 0.045, col: gold }, { p: [0, hy + 0.41, -0.03], r: 0.03 }], { seg: 16, bone: 'head', capStart: 'flat', capEnd: 'round', capSeg: 1 });
  B.orb(0.046, '#d8402f', { bone: 'head', pos: [0, hy + 0.2, 0.175], scale: [1, 1.3, 0.6] }, 8, 6);
  for (const sx of [1, -1]) horn(B, [[sx * 0.16, hy + 0.2, 0.02], [sx * 0.34, hy + 0.3, 0.04], [sx * 0.3, hy + 0.5, 0.06]], 0.032, gold, { bone: 'head', n: 5 });
  tuft(B, [0, 0, 0], [0, 0.06, -0.36], 0.07, 0.055, '#e84a3a', { bone: 'plume', ref: [1, 0, 0], bend: [0, 0.1, 0], tip: '#ff9a6a' });
  spear(B, G, { len: 1.05, y: -0.095, trident: true, wood: '#5a3426', tassel: '#e84a3a' });
  const geometry = B.build();
  return { rig, dims: d, geometry, glowGeometry: G.build(), height: geometry.boundingBox.max.y, dangles };
}

// ------------------------------------------------------------------ 돌미륵: 큰 갓을 쓴 화강암 불상. 돌갑옷은 따로 떼어 낼 수 있다
function buildMireuk(look) {
  const d = bipedDims({ thigh: 0.25, shin: 0.27, ankle: 0.07, hipW: 0.15, legDrop: 0.04, spineY: 0.17, chestY: 0.28, shoulderY: 0.12, shoulderW: 0.35, neckY: 0.19, upperArm: 0.3, foreArm: 0.29, headR: 0.29 });
  const yH = d.hipY, yW = yH + d.spineY, yC = yW + d.chestY, ySh = yC + d.shoulderY, yN = yC + d.neckY, L = { yH, yW, yC, ySh, yN }, R = d.headR;
  const st = '#b4b2a6', sd = '#8a887e', sl = '#d6d3c4', dk = '#55544e', moss = '#86b05c', glow = look.eyes;
  const rig = makeRig(bipedRigDef(d, [])), B = new Builder(rig), G = new Builder(rig), A = new Builder(rig);
  const co = rig.world[rig.index.chest];
  const tw = chainW(['hips', 'spine', 'chest', 'head'], [yW, yC, yN + 0.02], [0.06, 0.06, 0.03]), blk = sup(2.8);
  const torso = column(B, 0, 0, [
    [yH - 0.1, 0.18, 0.16, sd], [yH, 0.27, 0.22, st], [yW, 0.29, 0.24, st], [yW + 0.14, 0.31, 0.25, st], [yC + 0.04, 0.345, 0.255, st], [ySh, 0.33, 0.235, st], [ySh + 0.06, 0.2, 0.17, st], [yN, 0.13, 0.13, st], [yN + 0.08, 0.125, 0.125, st],
  ], tw, { seg: 18, capStart: 'round', capSeg: 2, shape: blk });
  // 가사 주름: 왼어깨에서 비스듬히 흘러내린다
  for (let i = 0; i < 7; i++) B.band(torso, [[FA(62, 1), 5.6 - i * 0.42, 0.012], [FA(12, 1), 4.7 - i * 0.55, 0.026], [FA(48, -1), 4.0 - i * 0.6, 0.02], [FA(86, -1), 3.9 - i * 0.6, 0]], 0.024, i % 2 ? sd : sl, { lift: 0.01, sub: 5 });
  // 갈라진 틈에서 새는 푸른 빛
  for (const pts of [[[100, 4.9, 0.008], [112, 4.3, 0.026], [102, 3.6, 0.02], [118, 2.9, 0.022], [110, 2.2, 0]], [[70, 5.2, 0], [58, 4.7, 0.022], [66, 4.1, 0.018], [50, 3.4, 0]], [[-80, 5, 0], [-95, 4.2, 0.03], [-82, 3.3, 0.022], [-100, 2.5, 0]]]) G.band(torso, pts.map(([a, f, w]) => [a * D2R, f, w]), 0.02, glow, { lift: 0.016, sub: 2 });
  // 도포 자락
  skirt(B, d, yW - 0.02, d.spineY + d.thigh * 0.95, [0.3, 0.245], [0.375, 0.335], [st, sl, st, sd], sup(2.4));
  for (const [Ln, sx] of SIDES) {
    bipedArm(B, d, L, Ln, sx, [0.12, 0.112, 0.105, 0.125, 0.1], st, { col2: sl, shape: sup(2.4) });
    // 넓은 소매와 큰 손
    const y1 = ySh - d.upperArm - d.foreArm;
    B.sweep([[0.2, 0.12, 0.13], [0.1, 0.14, 0.17], [0.05, 0.145, 0.18]].map(([y, rx, rz], i) => ({ p: [sx * d.shoulderW, y1 + y, -0.01], rx, rz, col: i ? st : sl, w: { ['fore' + Ln]: 1 } })), { seg: 12, capEnd: 'flat' });
    bipedFist(B, Ln, sx, 0.115, sl);
    bipedLeg(B, d, L, Ln, sx, [0.14, 0.13, 0.12, 0.128, 0.115], sd, { shape: sup(2.6) });
    bipedFoot(B, d, Ln, [0.12, 0.066, 0.29], sd, {});
    B.orb(0.1, moss, { bone: 'arm' + Ln, pos: [sx * 0.03, 0.12, -0.03], scale: [1.2, 0.4, 1.1] }, 8, 5);
  }
  // 머리: 길고 너그러운 얼굴, 긴 귀, 네모난 두 겹 갓
  const hc = [0, R * 0.8, 0.01];
  const head = B.sweep([[-0.95, 0.42, 0.4, 0.05], [-0.7, 0.78, 0.72, 0.04], [-0.3, 0.92, 0.88, 0.02], [0.1, 0.93, 0.92, 0], [0.5, 0.88, 0.9, -0.01], [0.85, 0.7, 0.74, -0.02], [1.05, 0.5, 0.54, -0.02]].map(([y, rx, rz, z]) => ({ p: [0, hc[1] + y * R, hc[2] + z * R], rx: rx * R, rz: rz * R, col: st })), { seg: 16, bone: 'head', capStart: 'round', capEnd: 'flat', capSeg: 2 });
  for (const sx of [1, -1]) {
    const q = onSurf(head, FA(27, sx), 3.0, 0.004, 0.5);
    addEye(B, G, q.p, q.n, sx, { w: R * 0.3, h: R * 0.09, d: R * 0.05, col: glow, pupil: null, hi: 0, rim: dk, rimW: R * 0.04, roll: 0.02, lid: { col: sl, y: 1.5, h: 1.9, tilt: 0.0, w: 1.06 }, bone: 'head' });
    B.band(head, [[FA(8, sx), 3.72, 0], [FA(26, sx), 4.05, 0.022], [FA(46, sx), 3.6, 0]], 0.02, sd, { lift: 0.008, sub: 4 });
    // 어깨에 닿는 귀
    B.orb(1, sl, { bone: 'head', pos: [sx * R * 0.95, hc[1] - R * 0.16, hc[2] - R * 0.05], scale: [R * 0.13, R * 0.55, R * 0.2] }, 9, 7);
    B.orb(1, st, { bone: 'head', pos: [sx * R * 0.98, hc[1] - R * 0.66, hc[2]], scale: [R * 0.14, R * 0.2, R * 0.16] }, 8, 6);
  }
  { const q = onSurf(head, FA(0, 1), 3.0, 0), q1 = onSurf(head, FA(0, 1), 2.05, 0);
    B.sweep([{ p: add3(q.p, [0, R * 0.2, -R * 0.03]), rx: R * 0.07, rz: R * 0.06, col: st }, { p: add3(q1.p, [0, R * 0.16, R * 0.1]), rx: R * 0.13, rz: R * 0.11, col: sl }, { p: add3(q1.p, [0, R * 0.03, R * 0.09]), rx: R * 0.17, rz: R * 0.09, col: sd }], { seg: 7, bone: 'head', capEnd: 'round', capSeg: 1 });
    B.band(head, [[FA(20, -1), 1.62, 0.006], [FA(0, 1), 1.5, 0.036], [FA(20, 1), 1.62, 0.006]], 0.02, sd, { lift: 0.008, sub: 4 });
    const j = onSurf(head, FA(0, 1), 4.35, 0.004); G.orb(R * 0.085, glow, { bone: 'head', pos: j.p, scale: [1, 1, 0.6] }, 9, 6); }
  const top = hc[1] + R * 1.0, sq = sup(9);
  B.sweep([[0, 0.55, sd], [0.42, 0.52, st], [0.42, 1.45, sd], [0.54, 1.5, sl], [0.68, 1.38, st], [0.72, 0.42, sd], [1.05, 0.4, st], [1.05, 0.98, sd], [1.16, 1.02, sl], [1.28, 0.9, st], [1.32, 0.24, sd], [1.5, 0.2, st]].map(([y, r, col]) => ({ p: [0, top + y * R, hc[2] - R * 0.02], rx: r * R, rz: r * R, col })), { seg: 24, bone: 'head', capStart: 'flat', capEnd: 'flat', shape: (a) => sq(a + PI / 4) * 0.86 });
  B.orb(R * 0.2, sl, { bone: 'head', pos: [0, top + R * 1.62, hc[2] - R * 0.02], scale: [1, 1.25, 1] }, 9, 7);
  B.orb(R * 0.5, moss, { bone: 'head', pos: [-R * 0.75, top + R * 0.68, hc[2] - R * 0.6], scale: [1.1, 0.24, 1] }, 9, 5);
  // ---- 떼어 낼 수 있는 돌갑옷: 어깨·가슴·팔뚝의 거친 바윗장
  const slab = (bone, x, y, z, w, h, t, rot, c) => A.add(new THREE.BoxGeometry(w, h, t, 2, 2, 1).toNonIndexed(), c, { bone, pos: [x, y, z], rot, order: 'YXZ' });
  const rk = (n) => (n % 3 === 0 ? '#7c766a' : n % 3 === 1 ? '#8f897a' : '#6a655c');
  for (const [Ln, sx] of SIDES) {
    A.orb(0.2, rk(0), { bone: 'arm' + Ln, pos: [sx * 0.04, 0.05, 0], scale: [1.15, 0.85, 1.2] }, 6, 4);
    A.orb(0.13, rk(1), { bone: 'arm' + Ln, pos: [sx * 0.16, 0.14, 0.04], scale: [1, 0.8, 1.1] }, 5, 4);
    A.orb(0.15, rk(2), { bone: 'fore' + Ln, pos: [sx * 0.03, -0.12, 0.02], scale: [1.05, 1.35, 1.1] }, 6, 4);
    A.orb(0.15, rk(1), { bone: 'shin' + Ln, pos: [sx * 0.01, -0.08, 0.05], scale: [1, 1.2, 0.95] }, 6, 4);
    slab('chest', sx * 0.17, 0.02 + yC - co.y, 0.235, 0.27, 0.24, 0.12, [-0.1, sx * 0.35, sx * 0.12], rk(sx > 0 ? 0 : 1));
    slab('chest', sx * 0.18, 0.02, -0.25, 0.3, 0.34, 0.14, [0.1, PI - sx * 0.35, 0], rk(sx > 0 ? 2 : 0));
  }
  slab('spine', 0, 0.07, 0.255, 0.4, 0.17, 0.1, [0.05, 0, 0.04], rk(2));
  slab('chest', 0, 0.14, 0.245, 0.2, 0.15, 0.12, [-0.2, 0, 0.6], rk(1));
  const geometry = B.build(), armor = A.build();
  return { rig, dims: d, geometry, armor, glowGeometry: G.build(), height: geometry.boundingBox.max.y, dangles: [] };
}

// ------------------------------------------------------------------ 두 발 무리에 넘기는 설정
export function dunBiped(look) {
  if (look.buddha) return {
    body: buildMireuk(look),
    cfg: { stance: { spine: [0.06, 0, 0], armL: [-0.1, 0, 0.16], foreL: [-0.5, 0, 0], armR: [-0.1, 0, -0.16], foreR: [-0.5, 0, 0], legL: [0, 0, 0.06], legR: [0, 0, -0.06] }, gait: { kick: 0.55, arm: 0.45, lean: 0.05, look: 0.3, bounce: 1.4 }, waddle: 0.07, stiff: 0.7, lie: 0.26, toon: { rim: 0.5, detail: { s: 0.62, a: 0.5, w: 0.5 } } },
    init: mireukForm,
  };
  const skin = { rim: 0.6, detail: { s: 0.9, a: 0.22, w: 0.25 }, spec: { k: 0.3, p: 26 } };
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
  bones: [['trunk1', 'head', 0, -0.1, 0.5], ['trunk2', 'trunk1', 0, -0.2, 0.1], ['trunk3', 'trunk2', 0, -0.2, 0.02]],
  dangles: [
    { name: 'trunk1', rest: [0, -0.9, 0.45], grav: 0.8, hold: 1.0, drag: 0.05, k: 60, damp: 6, max: 0.8, sway: 0.05 }, { name: 'trunk2', rest: [0, -1, 0.12], grav: 0.8, hold: 0.8, drag: 0.07, k: 50, damp: 5, max: 0.9, sway: 0.08 },
    { name: 'trunk3', rest: [0, -0.8, 0.6], grav: 0.2, hold: 1.0, drag: 0.09, k: 45, damp: 5, max: 1.0, sway: 0.12 },
  ],
};
export function ironDress(B, G, rig, prof, H, glow) {
  const iron = '#8b95a6', ironL = '#c3ccd8', dk = '#2c323e';
  // 코: 마디 셋, 주름은 색 띠로
  const seg = [[[0, 0.04, -0.08], [0, -0.1, 0.05], [0, -0.21, 0.1], 0.125, 0.092], [[0, 0, 0], [0, -0.1, 0.012], [0, -0.21, 0.02], 0.092, 0.07], [[0, 0, 0], [0, -0.09, 0.05], [0, -0.1, 0.17], 0.07, 0.05]];
  seg.forEach(([a, b, c, r0, r1], i) => {
    const n = 7, rings = [];
    for (let k = 0; k <= n; k++) { const t = k / n, u = 1 - t, p = [0, u * u * a[1] + 2 * u * t * b[1] + t * t * c[1], u * u * a[2] + 2 * u * t * b[2] + t * t * c[2]]; rings.push({ p, r: lerp(r0, r1, t) * (k % 2 ? 1 : 0.94), col: k % 2 ? '#7f8796' : '#69717f' }); }
    B.sweep(rings, { seg: 10, bone: 'trunk' + (i + 1), ref: [0, 0, 1], capStart: 'round', capEnd: i === 2 ? 'flat' : 'round', capSeg: 1 });
  });
  G.orb(0.034, glow, { bone: 'trunk3', pos: [0, -0.1, 0.17], scale: [1, 1, 0.4] }, 7, 5);
  // 이마 쇠판과 뿔 하나
  B.add(domeGeo(0.15, 0.13, 0.05, 6, 2), iron, { bone: 'head', pos: [0, 0.17, 0.13], rot: [-0.75, 0, 0] });
  horn(B, [[0, 0.18, 0.18], [0, 0.32, 0.32], [0, 0.5, 0.3]], 0.05, ironL, { bone: 'head', n: 6, col2: '#ffffff' });
  // 등의 쇠 비늘과 바늘 털
  const at = (z, a) => { const p = prof(z), rx = 0.35 * Math.min(1, 1.1 - Math.abs(z) * 0.35); return { p: [Math.sin(a) * rx, p.y + Math.cos(a) * p.ry, z], n: norm3([Math.sin(a) / rx, Math.cos(a) / p.ry, 0]) }; };
  let i = 0;
  for (const z of [0.46, 0.3, 0.14, -0.02, -0.18, -0.34]) for (const a of [-1.25, -0.8, 0.8, 1.25]) {
    const q = at(z, a + (i % 2 ? 0.06 : -0.06)), bone = z > 0 ? 'chest' : 'body'; i++;
    const g = domeGeo(0.105, 0.115, 0.035, 5, 2);
    B.add(g, i % 3 ? iron : '#737d8f', { bone, order: 'YXZ', pos: q.p, rot: [-Math.asin(clamp(q.n[1], -1, 1)), Math.atan2(q.n[0], 0.0001), 0] });
    B.orb(0.018, ironL, { bone, pos: add3(q.p, q.n, 0.034) }, 5, 4);
  }
  for (const z of [0.56, 0.44, 0.32, 0.2, 0.08, -0.04, -0.16, -0.28, -0.4]) for (const a of [-0.42, 0, 0.42]) {
    const q = at(z, a), h = (a ? 0.17 : 0.26) * (1 - Math.abs(z - 0.2) * 0.5), bone = z > 0 ? 'chest' : 'body', tip = add3(add3(q.p, q.n, h), [0, 0, -h * 0.55]);
    horn(B, [add3(q.p, q.n, -0.02), add3(q.p, q.n, h * 0.6), tip], a ? 0.026 : 0.036, dk, { bone, n: 3, seg: 5, colAt: (t) => (t > 0.6 ? ironL : dk) });
  }
  // 옆구리에서 비치는 쇳물 빛
  for (const s of [1, -1]) for (const z of [0.38, 0.06, -0.26]) { const q = at(z, s * 1.62); G.orb(0.034, glow, { bone: z > 0 ? 'chest' : 'body', pos: add3(q.p, q.n, 0.004), scale: [0.5, 2.0, 1] }, 7, 5); }
  void H; void mix;
}
// 쇠를 먹을 때마다 자란다
export function ironForm(m) {
  const base = m.scale; let want = base;
  m.setForm = (f, now) => { want = base * (1 + 0.07 * f); if (now) { m.scale = want; m.inner.scale.setScalar(want); } };
  const up = m.afterUpdate;
  m.afterUpdate = (dt) => { up.call(m, dt); if (Math.abs(m.scale - want) > 0.002) { m.scale += (want - m.scale) * (1 - Math.exp(-dt * 4)); if (!(m._punch > 0)) m.inner.scale.setScalar(m.scale); } };
}

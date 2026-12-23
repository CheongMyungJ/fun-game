// 흰뫼의 몬스터: 눈사람 귀신, 창귀, 겨울 창병·궁병, 동장군, 서리 거인(두 발)과 얼음뿔 사슴, 끓는 두꺼비, 장산범의 긴 털(네 발)
// 뼈대와 동작은 monster.js 의 것을 쓰고 여기서는 겉모습만 빚는다
import * as THREE from 'three';
import { Builder, mix } from './util.js';
import { shade, chainW, tuft, domeGeo, add3, norm3, lerp, clamp, SIDES } from './monster.js';

import { Flesh, lock, stroke, sm as sst } from './flesh.js';
import { man, manFine, face, eyesOn, kit, drape, ragged, skirtSkin, ruff, isHead, isTrunk, ring, handClaws, toeNails, mixHex } from './folk.js';
import { horned } from './beasts.js';

const TAU = Math.PI * 2, PI = Math.PI;
const ICE = '#a8e0f8', ICEL = '#e8fbff', ICED = '#5a9ccc', SNOW = '#f6faff', SNOWD = '#cddcec';

// 얼음 조각: p0 에서 dir 로 뻗은 모난 결정
function shard(B, bone, p0, dir, len, r, col = ICE, tip = ICEL) {
  const n = norm3(dir), at = (t) => add3(p0, n, len * t);
  B.sweep([{ p: at(-0.06), r: r * 0.7, col }, { p: at(0.22), r, col }, { p: at(0.68), r: r * 0.66, col: mix(col, tip, 0.5) }, { p: at(1), r: r * 0.06, col: tip }], { seg: 5, bone, ref: Math.abs(n[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0], capStart: 'flat', capEnd: 'round', capSeg: 1 });
}
const mixHexL = (a, b, t) => [a, b, t < 0 ? 0 : t > 1 ? 1 : t];

// ------------------------------------------------------------------ 눈사람 귀신
function buildSnowman(look) {
  const red = look.cloth, twig = '#6a4630', twL = '#8a6040', coal = '#20242c', glow = look.glow || '#8ae4ff';
  const K = kit({ thigh: 0.1, shin: 0.12, ankle: 0.05, hipW: 0.17, legDrop: 0.02, spineY: 0.3, chestY: 0.22, shoulderY: 0.12, shoulderW: 0.27, neckY: 0.24, upperArm: 0.28, foreArm: 0.27, headR: 0.25 }, ({ d }) => [['scarfA', 'chest', 0.12, d.neckY - 0.04, 0.3], ['scarfB', 'scarfA', 0.02, -0.2, 0.02]],
    [{ name: 'scarfA', rest: [0.12, -1, 0.25], grav: 0.9, hold: 0.6, drag: 0.1, k: 55, damp: 5, max: 1.2, limit: (q) => { if (q.z < 0.34) q.z = 0.34; } }, { name: 'scarfB', rest: [0.05, -1, 0.05], grav: 1, hold: 0.3, drag: 0.12, k: 50, damp: 5, max: 1.2 }], 0.9);
  const { d, R, L, h, rig, B, G, at, hy: HY } = K, { yH, yW, yC, ySh, yN } = L, hy = R * 0.9, cy = yH + 0.2, my = yC + 0.03, H = { bone: 'head' }, id = [1, 0, 0]; void id;
  // 몸: 굴려 뭉친 눈덩이 셋. 겨울바람에 깎인 결과 엉겨 붙은 눈
  const F = new Flesh(rig, { sym: false, k: 0.035, ao: 0.75, soft: 0.05 });
  F.ball([0, cy - 0.02, 0], [0.45, 0.385, 0.43], { bone: 'hips' }); F.ball([0, my, 0], [0.335, 0.275, 0.32], { bone: 'chest', k: 0.03 }); F.ball([0, my - 0.13, 0], [0.2, 0.1, 0.19], { bone: 'spine', k: 0.05 });
  for (const [a, y, r] of [[0.7, 0.18, 0.12], [2.6, 0.02, 0.15], [4.2, 0.1, 0.17], [5.4, -0.12, 0.13], [1.7, -0.2, 0.15], [3.4, 0.24, 0.1]]) F.ball([Math.cos(a) * 0.36, cy + y, Math.sin(a) * 0.35], [r, r * 0.72, r], { bone: 'hips', k: 0.045 });
  for (const [a, y, r] of [[2.2, 0.1, 0.1], [4.9, 0.05, 0.12], [0.2, -0.08, 0.1]]) F.ball([Math.cos(a) * 0.26, my + y, Math.sin(a) * 0.25], [r, r * 0.75, r], { bone: 'chest', k: 0.04 });
  for (const s of [1, -1]) F.ball([s * d.hipW * 1.05, 0.075, 0.06], [0.145, 0.095, 0.19], { bone: 'foot' + (s > 0 ? 'L' : 'R'), k: 0.02 });
  F.ball(h(0, 0.02, 0), [R * 1.06, R * 0.98, R * 1.03], { ...H, k: 0.02 }); F.ball(h(0, -0.36, 0.2), [R * 0.86, R * 0.52, R * 0.82], { ...H, k: 0.06 }); for (const s of [1, -1]) { F.ball(h(s * 0.4, 0.12, 0.96), [R * 0.24, R * 0.27, R * 0.2], { ...H, k: 0.04, cut: 1 }); F.limb(h(s * 0.12, 0.38, 0.95), h(s * 0.66, 0.52, 0.78), R * 0.12, R * 0.1, { ...H, k: 0.05 }); F.ball(h(s * 0.62, -0.26, 0.74), R * 0.27, { ...H, k: 0.06 }); }
  F.limb(h(-0.52, -0.36, 0.95), h(0.5, -0.46, 0.98), R * 0.1, R * 0.12, { ...H, k: 0.03, cut: 1 });
  const nz3 = (x, y, z) => Math.sin(x * 17 + Math.sin(z * 13)) * Math.sin(y * 19 + 1) * Math.sin(z * 15 + 2);
  F.paint((x, y, z, nx, ny) => mixHexL(SNOW, SNOWD, clamp(0.12 - ny * 0.55 + nz3(x, y, z) * 0.3, 0, 0.95)));
  F.mark((x, y, z) => { const u = (y - HY) / R, a = x / R; return y < yN || z < 0 ? 1 : Math.abs(u + 0.41 + a * 0.09) - 0.1 * Math.sqrt(Math.max(0, 1 - Math.pow(a / 0.56, 2))) + (Math.abs(a) > 0.56 ? 1 : 0); }, '#16203a'); for (const s of [1, -1]) F.mark((x, y, z) => (z < 0 ? 1 : Math.hypot((x / R - s * 0.4) / 0.25, ((y - HY) / R - 0.12) / 0.27) - 1), '#1a2648');
  F.mesh(B, { cell: 0.052, fine: [{ box: [h(-1.1, -0.95, -0.2), h(1.1, 0.85, 1.35)], cell: R * 0.105 }] });
  const HF = F.part(isHead), TF = F.part(isTrunk);
  // 숯 단추, 갈라진 틈에서 새는 빛
  for (const [y, bn] of [[my + 0.09, 'chest'], [my - 0.05, 'chest'], [cy + 0.12, 'hips']]) { const q = TF.hit([0, y, 0], [0, 0, 1]); B.add(new THREE.IcosahedronGeometry(0.043, 1), coal, { bone: bn, pos: at(bn, q.p), rot: [y * 20, y * 30, 0] }); }
  stroke(G, TF, [[[0, cy + 0.2, 0], [0.62, 0, 1]], [[0, cy + 0.06, 0], [0.82, 0, 1]], [[0, cy - 0.02, 0], [0.6, 0, 1]], [[0, cy - 0.16, 0], [0.86, 0, 1]]], 0.017, glow, { fat: 1, n: 14, lift: 0.005 }); stroke(G, TF, [[[0, cy + 0.1, 0], [-0.9, 0, 1]], [[0, cy - 0.02, 0], [-0.7, 0, 1]], [[0, cy - 0.12, 0], [-0.95, 0, 1]]], 0.013, glow, { fat: 1, n: 10, lift: 0.005 });
  // 얼굴: 움푹한 눈구멍의 불빛, 숯 이빨, 비뚤어진 당근 코, 나뭇가지 눈썹
  for (const s of [1, -1]) { const q = HF.hit(h(0, 0.12, 0), [s * 0.4, 0, 1]); G.orb(R * 0.13, glow, { bone: 'head', pos: at('head', add3(q.p, q.n, 0.004)), scale: [1, 1.12, 0.7] }, 14, 10); G.orb(R * 0.06, '#ffffff', { bone: 'head', pos: at('head', add3(q.p, q.n, R * 0.075)), scale: [1, 1.1, 0.6] }, 10, 7);
    const a = HF.hit(h(0, 0.42, 0), [s * 0.1, 0, 1]), b = HF.hit(h(0, 0.5, 0), [s * 0.62, 0.12, 1]); B.sweep([[a.p, 0.017], [a.p.map((v0, i) => lerp(v0, b.p[i], 0.5) + (i === 2 ? 0.03 : 0)), 0.02], [b.p.map((v0, i) => v0 + [s * 0.02, 0.02, 0.01][i]), 0.014]].map(([p, r]) => ({ p: at('head', p), r, col: twig })), { seg: 7, bone: 'head', capStart: 'round', capEnd: 'round' }); horned(B, 'head', [a.p.map((v0, i) => lerp(v0, b.p[i], 0.6) + (i === 2 ? 0.02 : 0)), [b.p[0] * 0.9, b.p[1] + 0.05, b.p[2] + 0.03], [b.p[0] * 0.98, b.p[1] + 0.1, b.p[2] + 0.03]], 0.011, twL, { n: 3, seg: 5 }); }
  for (let i = -3; i <= 3; i++) { const q = HF.hit(h(0, -0.41 - i * 0.013, 0), [i * 0.145, 0, 1]); for (const u of [1, -1]) if ((i + u) % 2) B.add(new THREE.TetrahedronGeometry(R * 0.075), '#f2fbff', { bone: 'head', pos: at('head', [q.p[0], q.p[1] + u * R * 0.075, q.p[2] + 0.004]), rot: [0.6 * u, i * 0.3, 0.78] }); }
  { const q = HF.hit(h(0, -0.08, 0), [0.02, 0, 1]); B.sweep([[0, 0.055, 0], [0.05, 0.053, 0.002], [0.12, 0.045, 0.004], [0.2, 0.034, -0.01], [0.28, 0.02, -0.04], [0.33, 0.006, -0.07]].map(([z, r, y], i) => ({ p: at('head', [q.p[0] + z * 0.16, q.p[1] + y, q.p[2] - 0.02 + z]), r: r * (i % 2 ? 1 : 1.05), col: i % 2 ? '#e87a20' : '#f69638' })), { seg: 11, bone: 'head', ref: [0, 1, 0], capEnd: 'round', capSeg: 2 }); }
  for (const [Ln, sx] of SIDES) { // 나뭇가지 팔: 굽이진 줄기와 갈라진 손가락
    const x = sx * d.shoulderW, yE = ySh - d.upperArm, yWr = yE - d.foreArm, aw = chainW(['fore' + Ln, 'arm' + Ln], [yE], [0.03]);
    B.sweep([[ySh + 0.05, 0.044, -0.05, 0], [ySh - 0.05, 0.036, 0.012, 0.006], [ySh - 0.13, 0.037, 0.016, -0.008], [yE + 0.05, 0.028, 0.004, 0.0], [yE - 0.01, 0.036, -0.006, 0.006], [yE - 0.1, 0.027, 0.006, 0.008], [yWr + 0.06, 0.025, 0.01, -0.006], [yWr - 0.03, 0.03, 0, 0]].map(([y, r, dx, dz], i) => ({ p: [x + sx * dx, y, dz], r, col: i % 3 === 1 ? twL : twig, w: aw({ x, y, z: 0 }) })), { seg: 9, capStart: 'round', capEnd: 'round', capSeg: 1 });
    for (const [fx, fz, l] of [[0.0, 0.09, 0.19], [sx * 0.08, 0.02, 0.17], [-sx * 0.07, 0.03, 0.15], [0.01, -0.08, 0.14]]) { B.sweep([[0, 0, 0, 0.021], [fx * 0.6, -l * 0.42, fz * 0.75, 0.017], [fx * 1.05, -l * 0.72, fz, 0.016], [fx * 0.9, -l, fz * 0.62, 0.005]].map(([a, b, cc, r]) => ({ p: [a, b, cc], r, col: twig })), { seg: 6, bone: 'hand' + Ln, capEnd: 'round', capSeg: 1 }); }
    horned(B, 'fore' + Ln, [[x + sx * 0.01, yE - 0.12, 0], [x + sx * 0.08, yE - 0.08, 0.02], [x + sx * 0.14, yE + 0.01, 0.05]], 0.016, twig, { n: 4, seg: 6, tip: twL }); horned(B, 'arm' + Ln, [[x, ySh - 0.15, 0], [x + sx * 0.05, ySh - 0.1, -0.05], [x + sx * 0.1, ySh - 0.02, -0.07]], 0.014, twig, { n: 4, seg: 6, tip: twL });
    B.orb(0.055, SNOW, { bone: 'arm' + Ln, pos: [sx * 0.01, -0.1, 0.006], scale: [1.15, 0.6, 1.15] }, 14, 9); for (const z of [0.03, -0.02]) shard(B, 'fore' + Ln, [sx * 0.0, -0.13, z], [0, -1, 0], 0.1 + z, 0.014);
  }
  void hy;
  // 삿갓
  { const y = hy + R * 0.62, straw = '#d8b066', dk = '#a87f3e';
    B.sweep([{ p: [0, y - 0.04, -0.02], r: 0.41, col: dk }, { p: [0, y, -0.02], r: 0.42, col: straw }, { p: [0, y + 0.1, -0.02], r: 0.29, col: straw }, { p: [0, y + 0.1, -0.02], r: 0.29, col: dk }, { p: [0, y + 0.125, -0.02], r: 0.25, col: dk }, { p: [0, y + 0.13, -0.02], r: 0.24, col: straw }, { p: [0, y + 0.26, -0.03], r: 0.05, col: straw }, { p: [0, y + 0.29, -0.03], r: 0.02, col: dk }], { seg: 18, bone: 'head', capStart: 'flat', capEnd: 'round', capSeg: 1 });
    B.orb(0.2, SNOW, { bone: 'head', pos: [-0.05, y + 0.16, -0.08], scale: [1.15, 0.42, 1] }, 11, 6); }
  // 빨간 목도리
  { const y = yN - 0.0;
    B.sweep([[y - 0.075, 0.2, 0.19], [y - 0.055, 0.26, 0.25], [y + 0.0, 0.275, 0.262], [y + 0.045, 0.24, 0.23], [y + 0.05, 0.19, 0.18]].map(([yy, a, b], i) => ({ p: [0, yy, 0], rx: a, rz: b, col: i === 2 ? shade(red, 0.06) : red, w: { chest: 1 } })), { seg: 28, shape: (a) => 1 + 0.03 * Math.sin(a * 6 + 1) }); B.orb(0.062, red, { bone: 'chest', pos: [0.12, d.neckY - 0.03, 0.27], scale: [1.1, 0.95, 0.8] }, 12, 8);
    for (const [bn, len, w] of [['scarfA', 0.22, 0.075], ['scarfB', 0.2, 0.08]]) B.sweep([0, 0.5, 1].map((t) => ({ p: [0, 0.02 - len * t, 0.01], rx: w * (0.9 + t * 0.1), rz: 0.024, col: bn === 'scarfB' && t > 0.4 ? '#f4e8d0' : red })), { seg: 8, bone: bn, ref: [0, 0, 1], capStart: 'round', capEnd: 'round', capSeg: 1 }); }
  const geometry = B.build();
  return { rig, dims: d, geometry, glowGeometry: G.build(), height: geometry.boundingBox.max.y, dangles: K.dangles };
}

// ------------------------------------------------------------------ 창귀: 발 없이 떠도는 흰옷, 앞을 가린 긴 머리, 곁을 도는 혼불
function buildGhost(look) {
  const K = kit({ thigh: 0.36, shin: 0.38, ankle: 0.06, hipW: 0.09, legDrop: 0.03, spineY: 0.12, chestY: 0.22, shoulderY: 0.12, shoulderW: 0.195, neckY: 0.21, upperArm: 0.28, foreArm: 0.27, headR: 0.165 }, ({ rel, h }) => {
    const x = [['hairA', 'head', ...rel(h(0, -0.1, -0.78))], ['hairB', 'hairA', 0, -0.3, -0.05], ['hairC', 'hairB', 0, -0.3, -0.02], ['tailA', 'hips', 0, -0.42, 0], ['tailB', 'tailA', 0, -0.24, -0.06], ['wispL', 'chest', 0.52, 0.18, -0.12], ['wispR', 'chest', -0.5, -0.02, 0.06]];
    for (const [n, s] of SIDES) x.push(['lock' + n, 'head', ...rel(h(s * 0.8, 0.1, 0.42))], ['slv' + n, 'fore' + n, 0, -0.18, 0]); return x; }, () => {
    const x = [{ name: 'hairA', rest: [0, -1, -0.2], grav: 0.9, hold: 0.6, drag: 0.12, k: 45, damp: 5, max: 1.1, sway: 0.06, limit: (q) => { if (q.z > -0.08) q.z = -0.08; } }, { name: 'hairB', rest: [0, -1, -0.08], grav: 0.8, hold: 0.4, drag: 0.14, k: 40, damp: 5, max: 1, sway: 0.1 }, { name: 'hairC', rest: [0, -1, 0], grav: 0.8, hold: 0.3, drag: 0.15, k: 38, damp: 5, max: 1, sway: 0.12 },
      { name: 'tailA', rest: [0, -1, -0.1], grav: 0.5, hold: 1.2, drag: 0.13, k: 40, damp: 5, max: 0.7, sway: 0.08 }, { name: 'tailB', rest: [0, -0.9, -0.35], grav: 0.2, hold: 0.8, drag: 0.16, k: 34, damp: 4, max: 1, sway: 0.2 },
      { name: 'wispL', rest: [0, 1, 0], grav: -0.3, hold: 0.6, drag: 0.2, k: 16, damp: 2.5, max: 1.2, sway: 0.5 }, { name: 'wispR', rest: [0, 1, 0], grav: -0.3, hold: 0.6, drag: 0.2, k: 14, damp: 2.5, max: 1.2, sway: 0.6 }];
    for (const [n, s] of SIDES) x.push({ name: 'lock' + n, rest: [s * 0.06, -1, 0.1], grav: 1, hold: 0.7, drag: 0.1, k: 50, damp: 5, max: 0.7 }, { name: 'slv' + n, rest: [0, -1, -0.15], grav: 1.2, hold: 0.1, drag: 0.12, k: 45, damp: 5, max: 1.6 });
    return x; });
  const { d, R, L, h, rig, B, G, hy: HY, c } = K, { yH, yW, yC, ySh, yN } = L, cloth = look.cloth, cD = '#b9c8de', cS = '#8fa3c4', skin = look.skin, skD = '#8398b8', hair = '#161b2a', hairL = '#2c3754', glow = look.glow, red = '#a8323a', H = { bone: 'head' };
  const v = { hip: [0.125, 0.11], belly: [0.11, 0.1, 0], chest: [0.165, 0.125], neck: 0.045, arm: [0.055, 0.052, 0.045, 0.05, 0.032], fist: 0.05, leg: [0.05, 0.05, 0.05, 0.05, 0.05], foot: [0.05, 0.03, 0.1] };
  const F = new Flesh(rig, { sym: true, k: 0.05, ao: 0.4 });
  man(F, c, v, { mus: 0, hands: ['long', 'long'], feet: 0, legs: false });
  face(F, h, R, { gaunt: 0.8, jaw: 0.72, nose: 0.75, brow: 0.7, mouth: false });
  F.ball(h(0, -0.52, 0.86), [R * 0.17, R * 0.24, R * 0.2], { ...H, k: 0.03, cut: 1 });       // 벌어진 입
  const yA = ySh - d.upperArm - d.foreArm;
  F.paint((x, y, z, nx, ny, nz) => { const ax = Math.abs(x), u = (y - HY) / R, a = ax / R; if (y > yN - 0.02) return mixHexL(skin, '#53648c', 0.95 * sst(0.4, 0.12, Math.hypot((a - 0.3) * 0.9, (u - 0.02) * 0.85)) + 0.35 * sst(-0.1, -0.7, u)); if (ax > d.shoulderW * 0.72 && y < ySh) return y < yA + 0.09 ? mixHexL(skin, skD, sst(yA - 0.02, yA - 0.2, y)) : cloth; return ny < -0.3 ? cD : cloth; });
  F.mark((x, y, z) => { const u = (y - HY) / R, a = Math.abs(x) / R; return y < yN || z < 0 ? 1 : Math.hypot(a / 0.16, (u + 0.52) / 0.22) - 1; }, '#1c0a1a');
  F.mesh(B, { cell: 0.032, fine: manFine(F, c, v, { head: R * 0.095, hand: 0.0165 }, { feet: false, long: true }) });
  const HF = F.part(isHead), TF = F.part(isTrunk);
  handClaws(B, c, 1, v.fist, '#3a4a6a', 0.045, true); handClaws(B, c, -1, v.fist, '#3a4a6a', 0.045, true);
  eyesOn(B, G, HF, h, R, { w: 0.22, up: R * 0.13, lo: R * 0.1, col: '#e8fbff', pupil: 0, shine: 0, tilt: -0.28, frown: 0.1, line: '#0e1424' });
  for (const s of [1, -1]) stroke(G, HF, [[h(0, -0.04, 0.1), [s * 0.34, 0, 1]], [h(0, -0.24, 0.1), [s * 0.36, 0, 1]], [h(0, -0.5, 0.1), [s * 0.31, 0, 1]]], R * 0.045, look.eyes, { n: 8, lift: 0.004 });
  // 저고리: 깃과 고름, 가슴의 할퀸 자국
  for (const [s, y1] of [[-1, yC - 0.02], [1, yW + 0.05]]) stroke(B, TF, [[[0, ySh + 0.05, -0.01], [s * 0.75, 0.3, 0.7]], [[0, ySh - 0.03, 0], [s * 0.36, 0, 1]], [[0, y1, 0], [-s * 0.24, 0, 1]]], 0.021, s > 0 ? '#ffffff' : cD, { fat: 1, n: 12, lift: s > 0 ? 0.012 : 0.007 });
  for (const k of [0, 1, 2]) stroke(B, TF, [[[0, yC + 0.05 - k * 0.012, 0], [-0.35 - k * 0.28, 0, 1]], [[0, yC - 0.02 - k * 0.012, 0], [-0.22 - k * 0.28, 0, 1]], [[0, yC - 0.12 - k * 0.012, 0], [-0.02 - k * 0.26, 0, 1]]], 0.011, red, { fat: 1, n: 8, lift: 0.006 });
  for (const [dx, len] of [[0.03, 0.26], [-0.02, 0.2]]) { const q = TF.hit([0, yC - 0.05, 0], [0.12, 0, 1]); B.sweep([0, 0.3, 0.65, 1].map((t) => ({ p: [q.p[0] + dx * t * 2, q.p[1] - len * t, q.p[2] + 0.018 + 0.02 * Math.sin(t * 5)], rx: 0.02, rz: 0.006, col: red, w: t > 0.6 ? { spine: 1 } : { chest: 1 } })), { seg: 6, ref: [0, 0, 1], capStart: 'round', capEnd: 'flat' }); }
  // 바닥에 닿지 않고 흩어지는 치마: 길게 찢긴 자락이 흔들리는 두 본을 따른다
  const taY = rig.world[rig.index.tailA].y, tbY = rig.world[rig.index.tailB].y, top = yW + 0.03, len = top - 0.06, tw = (x, y) => { const a = sst(taY + 0.12, taY - 0.06, y), b = sst(tbY + 0.06, tbY - 0.1, y); return { hips: (1 - a) * 0.75 + (y > yW - 0.05 ? 0.25 : 0), spine: y > yW - 0.05 ? 0.25 : 0, tailA: a * (1 - b), tailB: a * b }; };
  const tear = (n, l, sd) => { const g = ragged(n, l, sd); return (a) => g(a) + 0.09 * Math.sin(a * 2 + sd); };
  drape(B, { top: top - 0.02, len: len * 0.94, r0: [0.12, 0.108], r1: [0.25, 0.22], z1: -0.1, n: 66, m: 11, pow: 0.8, pleat: [11, 0.07], hem: tear(11, 0.34, 1), skin: tw, col: (t) => (t < 0.6 ? [cloth, cD, t] : [cD, glow, sst(0.6, 1, t) * 0.75]) });
  drape(B, { top, len: len * 0.62, r0: [0.128, 0.116], r1: [0.262, 0.236], z1: -0.04, n: 60, m: 8, pow: 0.75, pleat: [12, 0.06], hem: tear(10, 0.24, 4), skin: tw, col: (t) => [cloth, cS, sst(0.55, 1, t) * 0.8] });
  ring(B, [0, top - 0.005, 0], 0.124, 0.112, 0.024, 0.012, '#e6ecf6', { hips: 0.4, spine: 0.6 }, { seg: 24 });
  for (const [Ln, s] of SIDES) { // 넓게 늘어진 소매
    const x = s * d.shoulderW, W = (px, y) => { const k = sst(yA + 0.12, yA - 0.05, y); return { ['fore' + Ln]: 1 - k, ['slv' + Ln]: k }; };
    drape(B, { x0: x, z0: -0.005, z1: -0.075, top: yA + 0.22, len: 0.26, r0: [0.052, 0.056], r1: [0.066, 0.13], n: 26, m: 6, pow: 1.1, pleat: [5, 0.08], hem: (a) => 0.2 * Math.max(0, -Math.sin(a)) + ragged(9, 0.07, 3)(a), skin: W, col: (t) => (t > 0.94 ? cS : [cloth, cD, t]) });
  }
  // 머리카락: 가르마에서 얼굴을 반쯤 가리며 흘러내린다
  const HR = R * 1.12; B.add(new THREE.SphereGeometry(1, 26, 16).scale(HR * 0.99, HR * 1.03, HR * 1.04), hair, { bone: 'head', pos: [0, HY + R * 0.18 - yN, -R * 0.24] });
  const strand = (pts, w, th, wf, tip) => { const cv = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), N = 11, q = new THREE.Vector3(); B.sweep(Array.from({ length: N + 1 }, (_, i) => { const t = i / N, m = Math.min(1, 0.45 + t * 2.4) * Math.pow(Math.max(0, 1 - Math.pow(t, 2.6)), 0.75) + 0.02; cv.getPoint(t, q); return { p: [q.x, q.y, q.z], rx: w * m, rz: th * (0.4 + 0.6 * m), col: tip && t > 0.6 ? mix(hair, tip, (t - 0.6) * 2.5) : hair, w: wf(q.y) }; }), { seg: 8, ref: [0, 0, 1], capStart: 'round', capEnd: 'round', capSeg: 1 }); };
  for (const [Ln, s] of SIDES) { const lb = 'lock' + Ln, lw = (y) => { const k = sst(0.35, 0.05, (y - HY) / R); return { head: 1 - k, [lb]: k }; };
    for (const [x0, x1, z1, l, w] of [[0.06, 0.74, 0.84, 2.3, 0.17], [0.09, 0.88, 0.66, 2.8, 0.19], [0.13, 1.0, 0.44, 3.2, 0.21], [0.16, 1.08, 0.18, 3.0, 0.23], [0.2, 1.06, -0.12, 3.4, 0.24]]) strand([h(s * x0, 1.2, 0.3), h(s * lerp(x0, x1, 0.7), 1.02, z1 * 0.86 + 0.1), h(s * x1 * 1.02, 0.35, z1), h(s * x1 * 0.98, -0.5, z1 * 0.98), h(s * x1 * 0.9, 0.2 - l * 0.75, z1 * 0.9), h(s * x1 * 0.78, 0.3 - l, z1 * 0.8)], R * w, R * 0.075, lw, hairL); }
  strand([h(0.02, 1.2, 0.35), h(-0.1, 0.98, 0.85), h(-0.36, 0.45, 1.02), h(-0.5, -0.15, 0.98), h(-0.46, -0.95, 0.9)], R * 0.13, R * 0.05, () => ({ head: 1 }), hairL); strand([h(0.05, 1.2, 0.35), h(0.12, 0.95, 0.9), h(0.12, 0.55, 1.06), h(0.03, 0.05, 1.1), h(-0.05, -0.35, 1.08)], R * 0.055, R * 0.035, () => ({ head: 1 }));
  { const yA0 = rig.world[rig.index.hairA].y, yB0 = rig.world[rig.index.hairB].y, yC0 = rig.world[rig.index.hairC].y, zz = rig.world[rig.index.hairA].z, hw = (y) => { const a = sst(yB0 + 0.08, yB0 - 0.08, y), b = sst(yC0 + 0.08, yC0 - 0.08, y), k = sst(yA0 + 0.16, yA0 + 0.02, y); return { head: 1 - k, hairA: k * (1 - a), hairB: k * a * (1 - b), hairC: k * a * b }; };
    for (let i = 0; i < 7; i++) { const u = (i - 3) / 3, l = 0.98 - Math.abs(u) * 0.2 + (i % 2) * 0.07, y0 = HY + R * 0.55; strand([0, 0.18, 0.4, 0.62, 0.84, 1].map((t) => [u * lerp(R * 0.82, 0.13, Math.min(1, t * 1.4)) * (1 - t * 0.35), y0 - l * t, zz - 0.02 - 0.05 * t - (1 - u * u) * 0.03 + (i % 2) * 0.014]), 0.044, 0.026, hw, hairL); } }
  // 혼불 둘
  for (const [n, k] of [['wispL', 1], ['wispR', -1]]) { G.orb(0.046, '#ffffff', { bone: n, pos: [0, 0.0, 0.03] }, 14, 10); G.sweep([[-0.075, 0, 0.02], [-0.055, 0, 0.055], [0, 0, 0.078], [0.055, 0.004, 0.068], [0.11, 0.016, 0.05], [0.17, 0.03, 0.036], [0.225, 0.03, 0.022], [0.28, 0.012, 0.004]].map(([y, x, r], i) => ({ p: [x * k, y, -0.02], r, col: mix(glow, '#e8fbff', i / 7) })), { seg: 14, bone: n, ref: [0, 0, 1], capStart: 'round', capEnd: 'round', capSeg: 1 }); G.sweep([[0.04, 0.05, 0.026], [0.09, 0.065, 0.024], [0.14, 0.06, 0.012], [0.17, 0.045, 0.002]].map(([y, x, r]) => ({ p: [-x * k, y, -0.02], r, col: glow })), { seg: 8, bone: n, ref: [0, 0, 1], capStart: 'round', capEnd: 'round', capSeg: 1 }); }
  const geometry = B.build();
  return { rig, dims: d, geometry, glowGeometry: G.build(), height: HY + R * 1.3, dangles: K.dangles };
}

// ------------------------------------------------------------------ 겨울 병사(창·활)와 동장군
function buildSoldier(look, boss) {
  const bow = look.weapon === 'bow', k = boss ? 1.3 : bow ? 0.94 : 1.04, cape = boss;
  const dims = boss
    ? { thigh: 0.33, shin: 0.34, ankle: 0.07, hipW: 0.155, legDrop: 0.04, spineY: 0.15, chestY: 0.27, shoulderY: 0.14, shoulderW: 0.37, neckY: 0.22, upperArm: 0.32, foreArm: 0.31, headR: 0.2 }
    : { thigh: 0.3, shin: 0.31, ankle: 0.06, hipW: 0.12, legDrop: 0.04, spineY: 0.13, chestY: 0.22, shoulderY: 0.12, shoulderW: bow ? 0.255 : 0.285, neckY: 0.2, upperArm: 0.28, foreArm: 0.27, headR: 0.185 };
  const K = kit(dims, ({ d, R, rel, h }) => { const x = [['plume', 'head', ...rel(h(0, 1.7, -0.05))]]; if (boss) x.push(['beardA', 'head', ...rel(h(0, -0.72, 0.78))], ['beardB', 'beardA', 0, -0.2, 0.02], ['capeA', 'chest', 0, d.shoulderY - 0.02, -0.25], ['capeB', 'capeA', 0, -0.36, -0.06], ['capeC', 'capeB', 0, -0.36, -0.03]); void R; return x; }, () => {
    const x = [{ name: 'plume', rest: [0, 0.25, -1], grav: 0.7, hold: 1, drag: 0.09, k: 55, damp: 5, max: 1.1 }];
    if (boss) x.push({ name: 'beardA', rest: [0, -1, 0.15], grav: 1, hold: 0.7, drag: 0.08, k: 60, damp: 6, max: 0.8, limit: (q) => { if (q.z < 0.1) q.z = 0.1; } }, { name: 'beardB', rest: [0, -1, 0], grav: 1, hold: 0.4, drag: 0.1, k: 50, damp: 5, max: 1 }, { name: 'capeA', rest: [0, -1, -0.22], grav: 0.9, hold: 0.6, drag: 0.12, k: 45, damp: 5, max: 1.1, limit: (q) => { if (q.z > -0.12) q.z = -0.12; } }, { name: 'capeB', rest: [0, -1, -0.1], grav: 0.9, hold: 0.35, drag: 0.14, k: 42, damp: 5, max: 1, sway: 0.05 }, { name: 'capeC', rest: [0, -1, 0], grav: 0.9, hold: 0.3, drag: 0.15, k: 40, damp: 5, max: 1, sway: 0.08 });
    return x; });
  const { d, R, L, h, rig, B, G, at, hy: HY, c } = K, { yH, yW, yC, ySh, yN } = L, skin = look.skin, skD = mixHex(skin, '#3a5a8a', 0.4), cloth = look.cloth, cl2 = mixHex(cloth, '#ffffff', 0.12), dk = mixHex(cloth, '#0c1020', 0.4), glow = look.glow, metal = boss ? '#d6e4f2' : '#9fb4cc', metD = boss ? '#8fa8c6' : '#6c82a0', trim = boss ? '#e8c25a' : '#c9d8e8', fur = SNOW;
  const X = 0.2 * k, Z = 0.155 * k, v = { hip: [X * 0.92, Z * 0.96], belly: [X * 0.92, Z * 0.98, 0.005], chest: [X * 1.18, Z * 1.12], neck: 0.062 * k, arm: [0.092 * k, 0.08 * k, 0.064 * k, 0.078 * k, 0.054 * k], fist: boss ? 0.088 : 0.066 * k, leg: [0.108 * k, 0.1 * k, 0.074 * k, 0.088 * k, 0.062 * k], foot: [0.074 * k, 0.05 * k, 0.21 * k] };
  const F = new Flesh(rig, { sym: false, k: 0.05, ao: 0.4 });
  man(F, c, v, { mus: 0.08, hands: bow ? ['fist', 'claw'] : ['fist', 'fist'], feet: 'boot' });
  face(F, h, R, { gaunt: 0, jaw: boss ? 1.12 : 0.92, nose: 1.1, brow: 1.15 });
  const yA = ySh - d.upperArm - d.foreArm;
  F.paint((x, y, z, nx, ny, nz) => { const ax = Math.abs(x); if (y > yN - 0.01) return mixHexL(skin, skD, sst(0.1, -0.5, (y - HY) / R) * 0.6); if (ax > d.shoulderW * 0.74 && y < ySh + 0.02) return y < yA + 0.01 ? '#2b3350' : cloth; if (y < d.ankle + d.shin * 0.42) return '#2b3350'; if (y < yH - d.legDrop) return dk; return nz < -0.3 ? mixHexL(cloth, dk, 0.35) : cloth; });
  F.mark((x, y, z) => { const u = (y - HY) / R, a = Math.abs(x) / R; return y < yN || z < 0 ? 1 : Math.hypot(a / 0.24, (u + 0.49) / 0.028) - 1; }, '#1c2c50');
  F.mesh(B, { cell: 0.038 * Math.sqrt(k), fine: manFine(F, c, v, { head: R * 0.095, hand: v.fist * 0.29, foot: 0.03 }, { asym: 1, feet: false }) });
  const HF = F.part(isHead), TF = F.part(isTrunk);
  eyesOn(B, G, HF, h, R, { w: boss ? 0.2 : 0.21, col: look.eyes, pupil: 0, shine: 0, frown: 1.1, tilt: 0.3, bone: 'head' });
  // 눈썹
  for (const s of [1, -1]) for (let i = 0; i < 4; i++) { const q = HF.hit(h(0, 0.24, 0.1), [s * (0.16 + i * 0.16), 0.06 + i * 0.05, 1]); lock(B, F, q, [s, 0.25 + i * 0.12, 0.1], { len: R * (0.24 + i * 0.05), w: R * 0.07, up: 0.35, col: boss ? fur : '#d4e2f2', tip: boss ? ICE : ICEL, bone: 'head', sink: 0 }); }
  // ---- 두정갑: 앞여밈, 못, 어깨·팔뚝·정강이 갑옷
  const T = (y, a) => TF.hit([0, y, 0], [Math.sin(a), 0, Math.cos(a)]), stud = (q, r, col = trim, bone = 'chest') => B.orb(r, col, { bone, pos: at(bone, q.p), scale: [1, 1, 1] }, 8, 6);
  stroke(B, TF, [[[0, ySh - 0.0, 0], [0.02, 0.3, 1]], [[0, yC, 0], [0.02, 0, 1]], [[0, yW, 0], [0.02, 0, 1]]], 0.016 * k, trim, { fat: 1, n: 8, lift: 0.008 });
  if (!boss) for (const y of [yW + 0.04, yW + d.chestY * 0.42, yC, yC + d.shoulderY * 0.5]) for (const a of [0.38, 0.85, 1.3, 2.3, 2.9]) for (const s of [1, -1]) stud(T(y, a * s), 0.0155, trim, y < yW + 0.06 ? 'spine' : 'chest');
  else { // 동장군: 얼음 흉갑
    const E = new Flesh(rig, { k: 0.02, ao: 0.25 }), q = T(yC + 0.02, 0).p[2]; E.slab([0, yC + 0.02, q - 0.05], [0.19, 0.125, 0.045], 0.07, { bone: 'chest' }); E.slab([0, yW + d.chestY * 0.42, q - 0.065], [0.13, 0.075, 0.04], 0.07, { bone: 'chest', k: 0.03 }); E.limb([0, yC + 0.12, q + 0.02], [0, yW + 0.08, q + 0.005], 0.05, 0.055, { bone: 'chest', k: 0.05 }); E.paint((x, y) => mixHexL(metal, metD, sst(yC + 0.1, yW, y) * 0.7)); E.mark((x, y) => Math.abs(Math.hypot(x / 0.27, (y - yC + 0.03) / 0.215) - 0.93) - 0.045, trim); E.mesh(B, { cell: 0.03 });
    B.sweep(Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * TAU; return { p: at('chest', [Math.cos(a) * 0.076, yC + 0.0 + Math.sin(a) * 0.09, q + 0.085]), r: 0.014, col: trim }; }), { seg: 7, bone: 'chest', ref: [0, 0, 1] }); G.orb(0.064, glow, { bone: 'chest', pos: at('chest', [0, yC, q + 0.07]), scale: [1, 1.2, 0.5] }, 16, 10);
  }
  const top = yW - 0.02, sl = d.spineY + d.thigh * (boss ? 0.98 : 0.84), rows = boss ? 5 : 4;
  drape(B, { top, len: sl, r0: [X * 0.98, Z * 1.06], r1: [d.hipW + v.leg[0] + 0.07, v.leg[0] * 1.75], n: 44, m: rows * 4, crisp: true, pow: 0.75, pleat: [8, 0.02], hem: (a) => (Math.abs(Math.cos(a)) > 0.92 ? -0.05 : 0), skin: skirtSkin(d, top, sl), col: (t, a) => { const f = (t * rows) % 1; return boss && t > 0.86 ? fur : t > 0.94 ? trim : f < 0.25 ? dk : Math.abs((((a / TAU) * 44) % 4) - 2) < 0.55 && f > 0.5 ? trim : Math.floor(t * rows) % 2 ? cloth : cl2; } });
  { const wb = { hips: 0.55, spine: 0.45 }; ring(B, [0, top + 0.005, 0], X * 0.96, Z * 1.04, 0.045 * k, 0.02, boss ? '#8a2f3c' : '#2b3350', wb, { seg: 28 }); ring(B, [0, top + 0.005, 0], X * 0.975, Z * 1.055, 0.014 * k, 0.022, trim, wb, { seg: 28 }); B.orb(0.05 * k, boss ? glow : metal, { bone: 'hips', pos: [0, d.spineY - 0.015, Z * 1.1], scale: [1.15, 1, 0.5] }, 14, 9); }
  ruff(B, F, { y: ySh + 0.055 * k, rx: 0.125 * k, rz: 0.115 * k, z: 0.005, r: 0.055 * k, n: boss ? 26 : 22, len: 0.085 * k, dip: 0.025, col: fur, tip: '#bfd0e6' });
  for (const [Ln, s] of SIDES) {
    const x = s * d.shoulderW, r = v.arm[3], sr = v.arm[0] * 1.34, arm = 'arm' + Ln, W = { ['fore' + Ln]: 1 };
    // 어깨: 겹겹이 내려오는 판
    for (let i = 0; i < 4; i++) B.orb(sr * (1.04 - i * 0.03), i % 2 ? cloth : metal, { bone: arm, pos: [s * (0.012 + i * 0.006), sr * (0.46 - i * 0.36), 0], scale: [1.02, 0.46, 1.14] }, 18, 9);
    for (let i = 0; i < 5; i++) { const a = (i / 4 - 0.5) * 2.2; B.orb(0.013 * k, trim, { bone: arm, pos: [s * (0.012 + Math.cos(a) * sr * 1.04), sr * 0.34, Math.sin(a) * sr * 1.16] }, 7, 5); }
    if (boss) for (const [z, l, t] of [[0.02, 0.46, 0.55], [-0.13, 0.34, 0.85], [0.14, 0.28, 0.8]]) shard(B, arm, [s * 0.07, 0.1, z], [s * t, 1, z * 1.6], l, 0.05);
    // 팔뚝·정강이
    B.sweep([[0.19, r * 0.94, trim], [0.18, r * 1.12, trim], [0.165, r * 1.14, metal], [0.06, r * 0.92, metal], [0.05, r * 0.94, trim], [0.025, r * 0.96, trim]].map(([y, rr, cc]) => ({ p: [x, yA + y * k * 0.92, 0], r: rr, col: cc, w: W })), { seg: 16 });
    const lx = s * d.hipW, lr = v.leg[3], S = { ['shin' + Ln]: 1 }, y1 = d.ankle + d.shin * 0.2, y2 = yH - d.legDrop - d.thigh - 0.02;
    B.sweep([[y1, lr * 0.92, trim], [y1 + 0.02, lr * 0.96, metal], [lerp(y1, y2, 0.55), lr * 1.16, metal], [y2 - 0.01, lr * 1.12, metal], [y2, lr * 1.14, trim], [y2 + 0.018, lr * 1.02, trim]].map(([y, rr, cc]) => ({ p: [lx, y, -0.004], rx: rr, rz: rr * 1.06, col: cc, w: S })), { seg: 16 }); B.orb(lr * 0.62, trim, { bone: 'shin' + Ln, pos: [0, -0.012, lr * 0.86], scale: [1, 1, 0.55] }, 12, 8);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, b = rig.index['shin' + Ln]; lock(B, F, { p: F._to(b, [lx + Math.cos(a) * lr * 0.8, y1 + 0.02, Math.sin(a) * lr * 0.8]), n: F._dir(b, [Math.cos(a), 0, Math.sin(a)]) }, F._dir(b, [Math.cos(a) * 0.5, -1, Math.sin(a) * 0.5]), { len: 0.085 * k, w: 0.036 * k, up: 0.6, col: fur, tip: '#c6d6ea', bone: 'shin' + Ln }); }
  }
  // ---- 투구: 챙·골·꼭지, 뒷목을 덮는 드림
  const hs = 1.0, helm = boss ? metal : mixHex(cloth, '#8aa0c8', 0.35), HR = R * 1.1, y0 = HY + R * 0.42;
  B.sweep([[-0.05, 1.12, trim], [-0.04, 1.3, trim], [0.015, 1.33, trim], [0.05, 1.1, trim], [0.055, 1.07, helm], [0.35, 1.04, helm], [0.62, 0.9, helm], [0.84, 0.64, helm], [0.98, 0.36, helm], [1.02, 0.2, trim], [1.1, 0.17, trim], [1.16, 0.09, trim], [1.4, 0.06, trim], [1.5, 0.02, trim]].map(([y, r, cc]) => ({ p: [0, y0 + y * HR * hs, -0.006], rx: r * HR * 0.98, rz: r * HR * (y < 0.09 ? 1.09 : 1.04), col: cc, w: { head: 1 } })), { seg: 30, capStart: 'flat', capEnd: 'round', capSeg: 1 });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + PI / 6; B.sweep([[0.1, 1.07], [0.36, 1.055], [0.62, 0.915], [0.84, 0.655], [0.98, 0.37]].map(([y, r]) => ({ p: [Math.cos(a) * r * HR * 0.98, y0 + y * HR, -0.012 + Math.sin(a) * r * HR * 1.04], r: 0.0085 * k, col: trim, w: { head: 1 } })), { seg: 5, ref: [Math.cos(a), 0, Math.sin(a)] }); }
  drape(B, { top: y0 + 0.0, len: R * 1.55, r0: [HR * 1.02, HR * 1.06], r1: [HR * 1.36, HR * 1.34], z0: -0.012, z1: -0.02, from: PI - 0.12 - 0.35, to: TAU + 0.12 + 0.35, n: 26, m: 12, crisp: true, pow: 1.2, skin: () => ({ head: 1 }), col: (t) => (t > 0.82 ? fur : (t * 3) % 1 < 0.25 ? trim : (t * 3 | 0) % 2 ? cl2 : dk) });
  G.orb(R * 0.13, glow, { bone: 'head', pos: at('head', [0, y0 + 0.36 * HR, HR * 1.05]), scale: [1, 1.25, 0.6] }, 12, 8);
  if (boss) {
    for (const s of [1, -1]) horned(B, 'head', [[s * R * 0.95, y0 + R * 0.4, 0], [s * R * 1.75, y0 + R * 0.5, 0.0], [s * R * 2.25, y0 + R * 1.3, 0.03], [s * R * 1.95, y0 + R * 2.5, 0.08]], 0.062, '#5a9ccc', { n: 10, seg: 9, tip: ICEL, pow: 0.6 });
    for (const [x, l] of [[0, 0.24], [0.075, 0.17], [-0.075, 0.17]]) horned(B, 'head', [[x, y0 + 0.02 + HR * 0.2, HR * 1.06], [x * 1.25, y0 + HR * 0.4 + l * 0.6, HR * 1.12], [x * 1.1, y0 + HR * 0.4 + l * 1.25, HR * 1.05]], 0.02, trim, { n: 4, seg: 6, tip: '#fff6d8' });
    for (const s of [1, -1]) for (const [a, l] of [[0.12, 0.72], [0.3, 0.6], [0.5, 0.5]]) { const q = HF.hit(h(0, -0.34, 0.1), [s * a, -0.02, 1]); lock(B, F, q, [s * 0.75, -0.75, 0.1], { len: R * l * 1.15, w: R * 0.13, up: 0.5, bend: [0, -0.3, 0], col: fur, tip: ICE, bone: 'head', line: false }); }
    for (const s of [1, -1]) for (let i = 0; i < 5; i++) { const q = HF.hit(h(0, -0.45, 0), [s * (0.22 + i * 0.22), -0.42 + i * 0.13, 1 - i * 0.16]); lock(B, F, q, [s * 0.1, -1, 0.2], { len: R * (1.25 - i * 0.1), w: R * 0.22, th: R * 0.1, sink: R * 0.13, up: 0.38, row: 5, pow: 0.55, col: fur, tip: ICE, bone: 'head', line: i > 2 ? undefined : false }); }
    for (const [x, w, l] of [[0, 0.085, 0.3], [0.06, 0.06, 0.26], [-0.06, 0.06, 0.26], [0.11, 0.045, 0.2], [-0.11, 0.045, 0.2]]) { const o = rig.world[rig.index.beardA], b = rig.world[rig.index.beardB]; B.sweep([[o.y + 0.045, 0.2, 'beardA'], [o.y + 0.0, 0.75, 'beardA'], [o.y - 0.09, 1.0, 'beardA'], [b.y - 0.03, 0.95, 'beardB'], [b.y - l * 0.6, 0.6, 'beardB'], [b.y - l, 0.04, 'beardB']].map(([y, m, bn], i) => ({ p: [x * (1 - i * 0.12), y, o.z - 0.015 + 0.012 * i - Math.abs(x) * 0.3], rx: w * m, rz: 0.04 * m, col: i > 2 ? ICE : fur, w: { [bn]: 1 } })), { seg: 9, ref: [0, 0, 1], capStart: 'round', capEnd: 'round' }); }
    // 망토: 한 폭으로 이어져 출렁이고 끝에 고드름이 맺힌다
    const A = rig.world[rig.index.capeA], C1 = rig.world[rig.index.capeB], C2 = rig.world[rig.index.capeC], len = 1.16, zAt = (t) => lerp(A.z - 0.02, C2.z - 0.1, t); void C1;
    for (const inn of [0, 1]) { const N = 18, M = 12, pos = [], nor = [], col = [], si = [], sw = [], idx = [], bi = ['capeA', 'capeB', 'capeC'].map((n) => rig.index[n]);
      for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const t = j / M, u = (i / N) * 2 - 1, w = lerp(0.36, 0.52, t), f = 0.03 * t * Math.sin(u * 11) + 0.02, z = zAt(t) + f + 0.13 * u * u * (1 - t * 0.5) + (inn ? 0.03 : 0), y = A.y + 0.04 - len * t - (t === 1 ? 0.03 * Math.abs(Math.sin(u * 9)) : 0), g = inn ? 1 : -1; pos.push(u * w, y, z); const nx = u * 0.5 - 0.33 * t * Math.cos(u * 11); nor.push(nx * -g * -1, 0.05, g); const cc = new THREE.Color(t > 0.88 || Math.abs(u) > 0.93 ? fur : inn ? '#4c6494' : mix('#5f86c4', '#a9c8ee', t)); col.push(cc.r, cc.g, cc.b); const v0 = t * 3, b0 = Math.min(2, Math.floor(v0)), fr = v0 - b0; si.push(bi[b0], bi[Math.min(2, b0 + 1)], 0, 0); const k1 = b0 < 2 ? sst(0.4, 1, fr) : 0; sw.push(1 - k1, k1, 0, 0); }
      for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const p = j * (N + 1) + i, q = p + N + 1; if (inn) idx.push(p, q, q + 1, p, q + 1, p + 1); else idx.push(p, q + 1, q, p, p + 1, q + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.normalizeNormals(); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); g.setIndex(idx); B.add(g, null, inn ? { line: false } : {}); }
    for (let i = 0; i < 9; i++) shard(B, 'capeC', [(i - 4) * 0.115, A.y + 0.04 - len - C2.y, zAt(1) - C2.z + 0.05], [0, -1, 0], 0.11 + (i % 2) * 0.08, 0.024);
  } else { // 언 콧수염과 턱수염 몇 가닥
    for (const s of [1, -1]) { const q = HF.hit(h(0, -0.36, 0.1), [s * 0.16, 0, 1]); lock(B, F, q, [s * 0.9, -0.5, 0.1], { len: R * 0.42, w: R * 0.07, up: 0.3, col: '#d4e2f2', tip: ICEL, bone: 'head', sink: 0 }); } for (const x of [-0.12, 0, 0.12]) { const q = HF.hit(h(0, -0.72, 0.1), [x, -0.1, 1]); lock(B, F, q, [x, -1, 0.15], { len: R * (0.5 - Math.abs(x)), w: R * 0.1, up: 0.2, col: '#d4e2f2', tip: ICEL, bone: 'head', sink: 0 }); }
  }
  for (const [x, t] of [[0, 0], [0.012, 0.06], [-0.012, 0.05]]) B.sweep([[0, 0, 0.35], [0.1, 0.07, 1], [0.22, 0.06, 0.95], [0.38, -0.04, 0.05]].map(([z, y, m]) => ({ p: [x, y - t, -z * k], rx: 0.036 * m * k, rz: 0.028 * m * k, col: boss ? '#6ac8f0' : bow ? '#b06ac0' : '#5a9ae0' })), { seg: 8, bone: 'plume', ref: [0, 1, 0], capEnd: 'round' });
  // 무기
  const sp = (x, y, z) => [x, y, z];
  if (bow) {
    // 얼음 활: 왼손(+Y 가 위로 오게 손 앞쪽에 세운다)
    const pts = []; for (let i = -6; i <= 6; i++) { const t = i / 6; pts.push({ p: [0, -0.07 + 0.02, 0], t }); }
    B.sweep(pts.map(({ t }) => ({ p: [t * 0.58, -0.09 + (1 - t * t) * 0.0, 0.02 - t * t * 0.2 + 0.1 * Math.max(0, Math.abs(t) - 0.75) * 4 * 0.25], r: 0.026 * (1 - Math.abs(t) * 0.55), col: Math.abs(t) < 0.2 ? '#3a4668' : Math.abs(t) > 0.8 ? ICEL : ICE })), { seg: 6, bone: 'handL', ref: [0, 1, 0], capStart: 'round', capEnd: 'round', capSeg: 1 });
    G.sweep([{ p: [-0.57, -0.09, -0.16], r: 0.005, col: ICEL }, { p: [0.57, -0.09, -0.16], r: 0.005, col: ICEL }], { seg: 4, bone: 'handL', ref: [0, 1, 0] });
    // 화살통
    B.sweep([{ p: [-0.1, -0.16, -0.17], r: 0.055, col: '#3a2c4a' }, { p: [0.06, 0.2, -0.2], r: 0.065, col: '#4a3a5e' }, { p: [0.07, 0.23, -0.2], r: 0.07, col: trim }], { seg: 9, bone: 'chest', ref: [0, 0, 1], capStart: 'round', capEnd: 'flat', capSeg: 1 });
    for (const [x, z] of [[0, 0], [0.03, 0.02], [-0.03, 0.015], [0.01, -0.03]]) { B.sweep([{ p: [0.06 + x, 0.2, -0.2 + z], r: 0.008, col: '#c9a878' }, { p: [0.12 + x, 0.36, -0.215 + z], r: 0.008, col: '#c9a878' }], { seg: 4, bone: 'chest', ref: [0, 0, 1] }); tuft(B, [0.105 + x, 0.32, -0.21 + z], [0.135 + x, 0.4, -0.217 + z], 0.02, 0.006, ICEL, { bone: 'chest', ref: [0, 0, 1], seg: 4 }); }
  } else {
    const y = boss ? -0.098 : -0.075, len = boss ? 1.15 : 1.0, r = boss ? 0.032 : 0.022;
    B.sweep([[-0.78, r * 0.8, trim], [-0.72, r * 1.6, trim], [-0.64, r, '#3a4668'], [len, r, '#3a4668']].map(([z, rr, c]) => ({ p: sp(0, y, z), r: rr, col: c })), { seg: 7, bone: 'handR', ref: [0, 1, 0], capStart: 'round', capSeg: 1 });
    B.sweep([[len - 0.05, r * 1.1], [len, r * 2.0], [len + 0.06, r * 2.0], [len + 0.09, r * 1.1]].map(([z, rr]) => ({ p: sp(0, y, z), r: rr, col: trim })), { seg: 8, bone: 'handR', ref: [0, 1, 0] });
    if (boss) {
      // 얼음 월도: 넓게 휜 날(손 -Y 가 날 쪽)
      const L0 = len + 0.06;
      B.sweep([[0, -0.0, 0.05], [0.12, -0.05, 0.13], [0.3, -0.07, 0.17], [0.5, -0.03, 0.15], [0.68, 0.05, 0.09], [0.82, 0.14, 0.012]].map(([z, yy, w], i) => ({ p: sp(0, y + yy, L0 + z), rx: 0.022 * (1 - i * 0.12), rz: w, col: i < 2 ? ICED : i < 4 ? ICE : ICEL })), { seg: 8, bone: 'handR', ref: [0, 1, 0], capEnd: 'round', capSeg: 1 });
      G.sweep([[0.08, -0.155, 0.02], [0.3, -0.232, 0.022], [0.5, -0.178, 0.02], [0.68, -0.05, 0.014], [0.8, 0.1, 0.004]].map(([z, yy, w]) => ({ p: sp(0, y + yy, L0 + z), r: w, col: glow })), { seg: 5, bone: 'handR', ref: [1, 0, 0] });
      for (const [z, l] of [[0.12, 0.17], [0.26, 0.13]]) shard(B, 'handR', sp(0, y + 0.06, L0 + z), [0, 1, 0.5], l, 0.026);
      tuft(B, sp(0, y - 0.03, len - 0.02), sp(0, y - 0.24, len - 0.16), 0.055, 0.04, '#6ac8f0', { bone: 'handR', ref: [1, 0, 0], tip: ICEL });
    } else {
      B.sweep([[len + 0.07, 0.02, 0.016], [len + 0.17, 0.068, 0.022], [len + 0.34, 0.044, 0.018], [len + 0.5, 0.005, 0.004]].map(([z, a, b]) => ({ p: sp(0, y, z), rx: a, rz: b, col: ICE })), { seg: 6, bone: 'handR', ref: [0, 1, 0], capEnd: 'round', capSeg: 1 });
      G.sweep([[len + 0.12, 0.014, 0.026], [len + 0.3, 0.014, 0.024], [len + 0.45, 0.004, 0.008]].map(([z, a, b]) => ({ p: sp(0, y, z), rx: a, rz: b, col: glow })), { seg: 4, bone: 'handR', ref: [0, 1, 0] });
      // 여섯모 얼음 방패: 왼 팔뚝 바깥
      const g = domeGeo(0.27, 0.36, 0.07, 6, 2), g2 = domeGeo(0.21, 0.28, 0.1, 6, 2), g3 = domeGeo(0.075, 0.1, 0.145, 6, 2);
      for (const q of [g, g2, g3]) q.rotateZ(PI / 6);
      const o = { bone: 'foreL', pos: [0.07, -0.15, 0.03], rot: [0, 1.15, 0] };
      B.add(g, trim, o); B.add(g2, ICE, o); G.add(g3, glow, o);
      B.add(new THREE.CylinderGeometry(0.26, 0.26, 0.02, 6).rotateX(PI / 2).scale(1, 1.33, 1).rotateZ(0), ICED, o);
      for (const [x, yy] of [[0, 0.32], [0.2, 0.16], [-0.2, 0.16]]) shard(B, 'foreL', [0.07 + x * 0.41, -0.15 + yy, 0.03 - x * 0.91], [x * 0.8, 1, -x * 0.8], 0.13, 0.03);
    }
  }
  const geometry = B.build();
  return { rig, dims: d, geometry, glowGeometry: G.build(), height: y0 + HR * 1.5, dangles: K.dangles };
}

// ------------------------------------------------------------------ 서리 거인: 바윗장 같은 얼음 몸, 굵은 두 팔, 등의 고드름. 얼음 갑옷은 따로 떼어 낼 수 있다
function buildGiant(look) {
  const K = kit({ thigh: 0.24, shin: 0.26, ankle: 0.07, hipW: 0.2, legDrop: 0.05, spineY: 0.18, chestY: 0.33, shoulderY: 0.14, shoulderW: 0.49, neckY: 0.16, upperArm: 0.37, foreArm: 0.37, headR: 0.2 },
    ({ rel, h }) => [['eyes', 'head', ...rel(h(0, 0.07, 0.95))], ['beard', 'head', ...rel(h(0, -0.55, 0.95))], ['beard2', 'beard', 0, -0.2, 0.02]],
    [{ name: 'beard', rest: [0, -1, 0.2], grav: 1, hold: 0.7, drag: 0.08, k: 60, damp: 6, max: 0.8, limit: (q) => { if (q.z < 0.12) q.z = 0.12; } }, { name: 'beard2', rest: [0, -1, 0.05], grav: 1, hold: 0.4, drag: 0.1, k: 50, damp: 5, max: 1 }], 0.66, 0.06);
  const { d, R, L, h, rel, rig, B, G, at, hy: HY, c } = K, { yH, yW, yC, ySh, yN } = L, A = new Builder(rig), H = { bone: 'head' };
  const st = look.skin, sd = '#5f8ab8', sl = '#d8eefb', fur = SNOW, glow = look.glow;
  const v = { hip: [0.31, 0.27], belly: [0.35, 0.33, 0.03], chest: [0.47, 0.37], neck: 0.155, arm: [0.17, 0.155, 0.125, 0.175, 0.125], fist: 0.165, leg: [0.165, 0.155, 0.12, 0.145, 0.12], foot: [0.14, 0.08, 0.32] };
  const F = new Flesh(rig, { sym: true, k: 0.07, ao: 0.6 });
  man(F, c, v, { mus: 0.85, toes: 4, feet: 'bare', traps: 1.4 });
  F.ball([0, yC + 0.1, -0.17], [0.3, 0.2, 0.18], { bone: 'chest', k: 0.1 });
  face(F, h, R, { jaw: 1.4, nose: 1.5, brow: 1.6, mw: 0.36, mh: 0.05 }); F.ball(h(0, -0.68, 0.62), [R * 0.44, R * 0.26, R * 0.34], { ...H, k: 0.05 }); F.ball(h(0.92, 0.0, -0.05), [R * 0.12, R * 0.26, R * 0.17], { ...H, both: 1, k: 0.03, rot: [0, 0.5, -0.4] });
  const n3 = (x, y, z) => Math.sin(x * 9 + Math.sin(y * 7) * 1.3) * Math.sin(y * 8 + 1.1) * Math.sin(z * 9 + 0.7), yA = ySh - d.upperArm - d.foreArm;
  F.paint((x, y, z, nx, ny, nz) => { const ax = Math.abs(x), n = n3(x, y, z); if (y > yN) return mixHexL(st, sd, sst(-0.1, -0.8, (y - HY) / R) * 0.7); if (nz > 0.25 && ax < 0.3 && y < ySh && y > yH) return mixHexL(st, sl, 0.7 * sst(0.3, 0.16, ax) + n * 0.2); if (ax > d.shoulderW * 0.72 && y < yA + 0.24) return mixHexL(st, sd, sst(yA + 0.24, yA - 0.04, y)); if (y < 0.3) return mixHexL(st, sd, sst(0.3, 0.04, y)); return mixHexL(st, ny < -0.3 ? sd : sl, 0.1 + 0.16 * Math.max(0, n) + (ny > 0.5 ? 0.25 : 0)); });
  // 갈라진 얼음 틈과 눈으로 덮인 등
  const crack = (y, x0, a, f) => Math.abs(y - x0 - a * Math.abs(((f % 1) + 1) % 1 - 0.5)) - 0.007; F.mark((x, y, z) => { const ax = Math.abs(x); return z < 0.05 || ax > 0.36 || ax < 0.05 || y < yW || y > ySh ? 1 : Math.min(crack(y, yC - 0.03, 0.1, ax * 5.5) + Math.abs(ax - 0.2) * 0.03, crack(y, yW + 0.12, 0.08, ax * 6 + 0.3) + Math.abs(ax - 0.14) * 0.05); }, sd);
  F.mark((x, y, z) => { const a = Math.abs(x); return y > yN || z > 0.08 - 0.02 * Math.sin(a * 34) ? 1 : (yC - 0.02 + a * 0.16 + 0.035 * Math.sin(a * 21) - y) + (a > 0.56 ? 1 : 0); }, fur);
  F.mark((x, y, z) => { const u = (y - HY) / R, w = (z - 0.06) / R; return y < yN ? 1 : Math.min(1, Math.max(w - 0.52 + (u - 0.6) * 0.1, 0.52 - u - Math.max(0, -w) * 1.4)); }, fur);
  F.mark((x, y, z) => { const u = (y - HY) / R, a = Math.abs(x) / R; return y < yN || z < 0 ? 1 : Math.hypot(a / 0.37, (u + 0.49) / 0.055) - 1; }, '#1c3458');
  F.mesh(B, { cell: 0.052, fine: manFine(F, c, v, { head: R * 0.11, hand: 0.045, foot: 0.045 }) });
  const HF = F.part(isHead), TF = F.part(isTrunk);
  toeNails(B, c, v, '#e8f8ff');
  eyesOn(B, G, HF, h, R, { w: 0.21, x: 0.31, col: look.eyes, iris: '#ff7a3a', irisR: 0.55, pupil: 'round', pc: '#4a1408', frown: 1.2, tilt: 0.28 });
  // 가슴에서 새는 빛
  for (const pts of [[[0.2, 0.2], [0.13, 0.13], [0.19, 0.03], [0.1, -0.06]], [[-0.22, 0.22], [-0.29, 0.12], [-0.21, 0.02], [-0.27, -0.1], [-0.18, -0.2]]]) stroke(G, TF, pts.map(([x, y]) => [[x * 0.6, yC + y, 0], [x * 0.7, 0, 1]]), 0.014, glow, { fat: 1, n: 14, lift: 0.006 });
  // 눈썹·수염·머리: 눈 뭉치 같은 흰 털
  for (const s of [1, -1]) {
    for (let i = 0; i < 5; i++) { const q = HF.hit(h(0, 0.26, 0.1), [s * (0.1 + i * 0.17), 0.05 + i * 0.05, 1]); lock(B, F, q, [s, 0.2 + i * 0.12, 0.1], { len: R * (0.42 + i * 0.07), w: R * 0.13, up: 0.45, col: fur, tip: ICE, sink: 0, ...H, line: i > 2 ? undefined : false }); }
    for (const [a, l] of [[0.1, 0.95], [0.3, 0.8], [0.52, 0.62]]) { const q = HF.hit(h(0, -0.36, 0.1), [s * a, -0.04, 1]); lock(B, F, q, [s * 0.7, -0.8, 0.1], { len: R * l, w: R * 0.17, up: 0.5, bend: [0, -0.3, 0], col: fur, tip: ICE, ...H }); }
    for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) { const q = HF.hit(h(0, -0.5, 0.05), [s * (0.12 + i * 0.2), -0.75 + i * 0.16 + r * 0.22, 1 - i * 0.2]); lock(B, F, q, [s * 0.18, -1, 0.3], { len: R * (1.25 - i * 0.11 - r * 0.25), w: R * 0.24, th: R * 0.11, sink: R * 0.14, up: 0.38, row: 5, pow: 0.6, col: fur, tip: ICE, ...H, line: r ? false : undefined }); }
    for (const [z, l] of [[0.3, 0.34]]) { const q = HF.hit(h(0, -0.55, 0.1), [s * z, 0.0, 1]); horned(B, 'head', [q.p.map((x, i) => x - q.n[i] * 0.01), [q.p[0] + s * 0.012, q.p[1] + R * 0.14, q.p[2] + R * 0.1], [q.p[0] + s * 0.016, q.p[1] + R * l, q.p[2] + R * 0.08]], R * 0.085, '#eaf6ff', { n: 5, seg: 8, tip: '#ffffff' }); }
    horned(B, 'head', [h(s * 0.78, 0.5, 0.0), h(s * 1.5, 0.6, 0.1), h(s * 2.15, 1.1, 0.3), h(s * 1.95, 2.0, 0.62)], R * 0.29, '#4f8cc0', { n: 11, seg: 10, tip: ICEL, pow: 0.62 });
  }
  for (let r = 0; r < 4; r++) for (let i = 0; i < 11; i++) { const a = ((i + (r % 2) * 0.5) / 11) * TAU, e = [1.5, 1.05, 0.65, 0.25][r], dir = [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)]; if (dir[2] > 0.35 && r > 1) continue; const q = HF.hit(h(0, 0.12, -0.08), dir); lock(B, F, q, [Math.cos(a) * 0.6, r < 2 ? 0.3 : -0.4, Math.sin(a) * 0.6 - 0.5], { len: R * 0.75, w: R * 0.26, th: R * 0.15, up: 0.55, bend: [0, -0.3, -0.1], col: fur, tip: SNOWD, ...H, line: r > 1 ? undefined : false }); }
  { const o = rig.world[rig.index.beard], b = rig.world[rig.index.beard2]; for (const [x, w, l] of [[0, 0.1, 0.27], [0.075, 0.07, 0.2], [-0.075, 0.07, 0.2]]) B.sweep([[o.y + 0.045, 0.2, 'beard'], [o.y + 0.0, 0.75, 'beard'], [o.y - 0.08, 1.0, 'beard'], [b.y - 0.02, 0.9, 'beard2'], [b.y - l * 0.6, 0.55, 'beard2'], [b.y - l, 0.04, 'beard2']].map(([y, m, bn], i) => ({ p: [x * (1 - i * 0.1), y, o.z - 0.03 + 0.015 * i - Math.abs(x) * 0.4], rx: w * m, rz: 0.055 * m, col: i > 2 ? ICE : fur, w: { [bn]: 1 } })), { seg: 9, ref: [0, 0, 1], capStart: 'round', capEnd: 'round' }); }
  // 털가죽 허리: 털 테와 너덜너덜한 자락, 뼈 여밈
  const top = yW - 0.03, hide = (t, a) => (t > 0.8 ? '#e8e0d0' : Math.sin(a * 13 + t * 9) > 0.55 ? '#6a4a30' : '#8f6c48');
  drape(B, { top, len: 0.34, r0: [0.335, 0.315], r1: [0.44, 0.4], n: 48, m: 6, z0: 0.012, pow: 0.8, pleat: [6, 0.04], hem: ragged(14, 0.1, 2), skin: skirtSkin(d, top, 0.34), col: hide });
  ruff(B, F, { y: top + 0.012, rx: 0.33, rz: 0.315, z: 0.012, r: 0.05, n: 30, rows: 3, len: 0.1, bone: 'hips', col: '#a8845c', tip: '#e8dcc4' });
  B.orb(0.085, '#efe8d2', { bone: 'hips', pos: [0, top + 0.0 - yH, 0.38], scale: [1.05, 1.05, 0.62] }, 16, 11); for (const s of [1, -1]) { B.orb(0.023, '#1c2434', { bone: 'hips', pos: [s * 0.033, top + 0.008 - yH, 0.428], scale: [1, 1.15, 0.5] }, 10, 7); horned(B, 'hips', [[s * 0.07, top + 0.02, 0.38], [s * 0.13, top + 0.05, 0.39], [s * 0.15, top + 0.11, 0.4]], 0.02, '#efe8d2', { n: 4, seg: 6 }); } for (const x of [-0.02, 0, 0.02]) B.orb(0.009, '#1c2434', { bone: 'hips', pos: [x, top - 0.055 - yH, 0.425], scale: [0.6, 1.6, 0.5] }, 6, 4);
  for (const [Ln, s] of SIDES) {
    // 어깨 눈 뭉치와 팔뚝의 고드름, 팔목 끈
    const arm = 'arm' + Ln, AF = F.part((n) => n === arm); for (let r = 0; r < 3; r++) for (let i = 0; i < 10; i++) { const a = ((i + (r % 2) * 0.5) / 10) * TAU, e = [1.25, 0.72, 0.3][r], dir = [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)], q = AF.hitOn(arm, [s * d.shoulderW, ySh - 0.02, 0], dir); lock(B, F, q, [Math.cos(a) * 0.8, -0.35 - r * 0.2, Math.sin(a) * 0.8], { len: 0.125, w: 0.07, up: 0.5, bend: [0, -0.35, 0], col: fur, tip: '#c2d6ec', bone: arm, line: r === 2 ? undefined : false }); }
    for (const [y, l] of [[0.02, 0.24], [-0.1, 0.2], [-0.2, 0.15]]) shard(B, 'fore' + Ln, [s * 0.12, y - 0.05, -0.07], [s * 0.7, 0.55, -0.6], l, 0.042);
    ring(B, [s * d.shoulderW, yA + 0.05, 0], 0.118, 0.118, 0.026, 0.016, '#6a4a30', { ['fore' + Ln]: 1 }, { seg: 20 });
  }
  // 등의 얼음 기둥
  for (const [x, y, l, r] of [[0, 0.16, 0.5, 0.07], [0.19, 0.1, 0.4, 0.06], [-0.19, 0.1, 0.42, 0.06], [0.09, -0.08, 0.34, 0.055], [-0.11, -0.1, 0.32, 0.055], [0.3, 0.0, 0.26, 0.045], [-0.31, 0.02, 0.28, 0.045]]) shard(B, 'chest', [x, y, -0.28], [x * 1.1, 0.75, -0.8], l, r, ICED, ICEL);
  // ---- 얼음 갑옷: 모난 얼음 덩이를 겹쳐 두른다
  const ice = (bone, p, sc, rot, c) => A.add(new THREE.IcosahedronGeometry(1, 0).scale(...sc), c, { bone, pos: p, rot, order: 'YXZ' }), ic = ['#a9dcf0', '#c8f0ff', '#7cc0e4'];
  for (const [Ln, s] of SIDES) {
    ice('arm' + Ln, [s * 0.05, 0.05, 0], [0.27, 0.2, 0.28], [0.2, 0.4 * s, 0.15 * s], ic[0]); ice('arm' + Ln, [s * 0.13, -0.08, 0.02], [0.2, 0.17, 0.24], [0.5, 0.9 * s, 0.3 * s], ic[2]); ice('arm' + Ln, [s * 0.03, 0.03, 0.17], [0.15, 0.15, 0.1], [0.3, 0.2 * s, 0.6 * s], ic[1]);
    for (const [z, l] of [[0.04, 0.38], [-0.13, 0.3], [0.17, 0.22]]) shard(A, 'arm' + Ln, [s * 0.14, 0.13, z], [s * 0.75, 1, z * 1.4], l, 0.07, ic[2], ICEL);
    ice('fore' + Ln, [s * 0.05, -0.13, 0.0], [0.18, 0.21, 0.2], [0.3, 0.7 * s, 0], ic[1]); ice('fore' + Ln, [s * 0.09, -0.24, 0.03], [0.13, 0.12, 0.16], [0.9, 0.2 * s, 0.4 * s], ic[0]);
    ice('shin' + Ln, [s * 0.01, -0.08, 0.07], [0.16, 0.18, 0.13], [0.2, 0.5 * s, 0.2], ic[2]); ice('leg' + Ln, [s * 0.09, -0.1, 0.08], [0.13, 0.15, 0.13], [0.6, 0.3 * s, 0.2], ic[0]);
    ice('chest', at('chest', [s * 0.17, yC + 0.05, 0.31]), [0.2, 0.17, 0.12], [-0.15, s * 0.35, s * 0.4], s > 0 ? ic[0] : ic[1]); ice('chest', at('chest', [s * 0.3, yC - 0.06, 0.24]), [0.15, 0.16, 0.12], [0.2, s * 0.8, s * 0.2], ic[2]); ice('spine', at('spine', [s * 0.14, yW + 0.12, 0.33]), [0.15, 0.13, 0.1], [0.1, s * 0.3, -s * 0.5], s > 0 ? ic[2] : ic[0]);
  }
  ice('chest', at('chest', [0, yC - 0.05, 0.39]), [0.13, 0.17, 0.1], [0.1, 0.3, 0.7], ic[1]); for (const [x, l] of [[0, 0.24], [0.14, 0.18], [-0.14, 0.18]]) shard(A, 'chest', at('chest', [x, yC + 0.12, 0.35]), [x * 1.6, 0.8, 0.75], l, 0.045, ic[1], ICEL);
  const geometry = B.build(), armor = A.build();
  return { rig, dims: d, geometry, armor, glowGeometry: G.build(), height: HY + R * 1.6, dangles: K.dangles };
}

// ------------------------------------------------------------------ 두 발 무리에 넘기는 설정
export function northBiped(look, defs) {
  const frost = { rim: 0.7, detail: { s: 1.2, a: 0.2, w: 0.25 }, spec: { k: 0.07, p: 26 } }, float = (m) => { const up = m.afterUpdate; let t = Math.random() * 9; m.afterUpdate = (dt) => { up.call(m, dt); t += dt; if (!m.dead) m.bones[0].position.y += 0.12 + Math.sin(t * 2.1) * 0.06; }; };
  if (look.snow === 'man') return {
    body: buildSnowman(look), defs: defs({ spinCircle: true }),
    cfg: { toon: { rim: 0.55, detail: { s: 0.9, a: 0.18, w: 0.25 } }, waddle: 0.15, stiff: 0.6, lie: 0.36, foot: 0.14,
      stance: { armL: [-0.3, 0, 0.95], foreL: [-0.35, 0, 0.35], armR: [-0.3, 0, -0.95], foreR: [-0.35, 0, -0.35], legL: [0, 0, 0.05], legR: [0, 0, -0.05] },
      gait: { kick: 0.7, arm: 0.35, lean: 0.12, look: 0.6, bounce: 2.2 }, runOver: { armL: [-0.6, 0, 0.8], armR: [-0.6, 0, -0.8], foreL: [-0.5, 0, 0.3], foreR: [-0.5, 0, -0.3] } },
  };
  if (look.snow === 'ghost') return {
    body: buildGhost(look), defs: defs(), init: float,
    cfg: { toon: { rim: 0.85, detail: { s: 0.8, a: 0.2, w: 0.3 } }, lie: 0.14,
      stance: { spine: [0.14, 0, 0], head: [0.2, 0, 0.12], armL: [-0.95, 0, 0.12], foreL: [-0.35, 0, 0], handL: [0.7, 0, 0], armR: [-0.8, 0, -0.12], foreR: [-0.35, 0, 0], handR: [0.7, 0, 0] },
      gait: { arm: 0.15, bounce: 0.35, lean: 0.4, kick: 0.2, hip: 0.4, twist: 0.4 }, runOver: { armL: [-1.4, 0, 0.1], armR: [-1.25, 0, -0.1], foreL: [-0.25, 0, 0], foreR: [-0.25, 0, 0], handL: [0.4, 0, 0], handR: [0.4, 0, 0] } },
  };
  if (look.snow === 'giant') return {
    body: buildGiant(look), defs: defs(), form: true,
    cfg: { toon: { rim: 0.6, detail: { s: 0.7, a: 0.35, w: 0.35 }, spec: { k: 0.25, p: 20 } }, waddle: 0.1, stiff: 0.4, lie: 0.32, foot: 0.16,
      stance: { spine: [0.32, 0, 0], head: [-0.24, 0, 0], armL: [-0.2, 0, 0.2], foreL: [-0.35, 0, -0.08], armR: [-0.2, 0, -0.2], foreR: [-0.35, 0, 0.08], legL: [-0.22, 0, 0.12], shinL: [0.4, 0, 0], legR: [-0.22, 0, -0.12], shinR: [0.4, 0, 0] },
      gait: { kick: 0.7, arm: 0.8, lean: 0.25, look: 0.5, bounce: 1.5 }, runOver: { foreL: [-0.6, 0, 0], foreR: [-0.6, 0, 0] } },
  };
  const boss = look.snow === 'general', bow = look.weapon === 'bow', D = defs();
  if (bow) {
    // 활을 당겨 쏜다
    const W = { spine: [0.02, -0.75, 0], head: [0, 0.72, 0], armL: [-1.52, 0.72, 0], foreL: [-0.05, 0, 0], handL: [0, 0, 1.55], armR: [-1.45, -0.15, 0], foreR: [-1.9, 0.5, 0], legL: [-0.3, 0, 0.12], shinL: [0.35, 0, 0], legR: [0.25, 0, -0.14], shinR: [0.3, 0, 0] };
    const S = { ...W, spine: [-0.05, -0.8, 0], armR: [-1.1, -0.5, -0.5], foreR: [-1.2, 0, 0] };
    D['windup:proj'] = { ...D['windup:arc'], keys: [[0.45, W, 'out'], [1, W]] };
    D['strike:proj'] = { keys: [[0, W], [0.16, S, 'snap'], [0.8, S, 'out']] };
    const U = { ...W, spine: [-0.28, -0.7, 0], armL: [-2.2, 0.6, 0], armR: [-2.1, -0.15, 0] };
    D['windup:circle'] = { ...D['windup:arc'], keys: [[0.45, U, 'out'], [1, U]] };
    D['strike:circle'] = { keys: [[0, U], [0.16, { ...U, armR: [-1.6, -0.5, -0.5] }, 'snap'], [0.8, U, 'out']] };
  }
  return {
    body: buildSoldier(look, boss), defs: D,
    cfg: { toon: frost, waddle: boss ? 0.05 : 0.03, lie: boss ? 0.26 : 0.2,
      stance: bow
        ? { spine: [0.1, -0.2, 0], head: [0, 0.18, 0], legL: [-0.2, 0, 0.1], shinL: [0.4, 0, 0], legR: [-0.2, 0, -0.1], shinR: [0.4, 0, 0], armL: [-0.55, 0, 0.2], foreL: [-0.7, 0, 0], handL: [0, 0, 1.2], armR: [-0.1, 0, -0.2], foreR: [-0.7, 0, 0] }
        : boss ? { spine: [0.06, 0, 0], legL: [-0.14, 0, 0.12], shinL: [0.26, 0, 0], legR: [-0.14, 0, -0.12], shinR: [0.26, 0, 0], armL: [0.1, 0, 0.36], foreL: [-0.6, 0, 0], armR: [-0.35, 0, -0.26], foreR: [-1.0, 0, 0], handR: [-0.12, 0, 0] }
          : { spine: [0.14, 0, 0], head: [-0.08, 0, 0], legL: [-0.3, 0, 0.1], shinL: [0.55, 0, 0], legR: [-0.18, 0, -0.1], shinR: [0.45, 0, 0], armL: [-0.75, 0.35, 0.18], foreL: [-1.2, 0.2, 0], armR: [-0.35, 0, -0.18], foreR: [-1.05, 0, 0], handR: [0.05, 0, 0] },
      gait: bow ? { arm: 0.35, lean: 0.3 } : boss ? { arm: 0.4, armR: 0.1, lean: 0.12, bounce: 1.1 } : { arm: 0.2, armR: 0.1, armL: 0.15, lean: 0.24 },
      runOver: bow ? { foreL: [-0.8, 0, 0], foreR: [-0.9, 0, 0] } : { armR: [-0.35, 0, -0.2], foreR: [-1.1, 0, 0], foreL: [boss ? -0.8 : -1.2, 0, 0] } },
  };
}

// ================================================================== 네 발
export const NORTH_QUAD = {
  deer: {
    legU: 0.36, legD: 0.38, sw: 0.115, zF: 0.3, zB: -0.36, legR: [0.082, 0.05, 0.036], paw: [0.044, 0.044, 0.075], pawH: 0.05, haunch: 0.15, shoulder: 0.115,
    body: [[-0.52, 0.06, 0.09, 0.1], [-0.42, 0.04, 0.17, 0.185], [-0.22, 0.02, 0.185, 0.2], [0.0, 0.01, 0.185, 0.205], [0.2, 0.02, 0.2, 0.235], [0.36, 0.03, 0.18, 0.225], [0.46, 0.06, 0.12, 0.16]],
    neck: [[0.08, 0.32, 0.14, 0.19], [0.24, 0.43, 0.105, 0.135], [0.42, 0.51, 0.088, 0.105], [0.56, 0.57, 0.082, 0.09]],
    neckAt: [0.16, 0.36], headAt: [0.44, 0.23], jawAt: [-0.06, 0.05], eyesAt: [0.03, 0.08], headK: 1,
    tailAt: [0.12, -0.5], tailSway: 0.3, tailF: 4,
    stance: { neck: [0.04, 0, 0], legF: [0.04, 0, 0], shinF: [-0.06, 0, 0], legB: [-0.2, 0, 0], shinB: [0.34, 0, 0] },
  },
  toad: {
    legU: 0.16, legD: 0.15, sw: 0.34, zF: 0.3, zB: -0.3, legR: [0.12, 0.09, 0.07], paw: [0.115, 0.045, 0.2], pawH: 0.045, haunch: 0.2, shoulder: 0.13,
    body: [[-0.6, -0.05, 0.12, 0.09], [-0.5, -0.01, 0.3, 0.2], [-0.28, 0.05, 0.43, 0.29], [-0.02, 0.09, 0.48, 0.33], [0.24, 0.09, 0.47, 0.32], [0.44, 0.08, 0.42, 0.28], [0.56, 0.07, 0.36, 0.23]],
    neck: [[0.08, 0.42, 0.4, 0.27], [0.1, 0.5, 0.39, 0.26], [0.11, 0.56, 0.37, 0.24]],
    neckAt: [0.08, 0.42], headAt: [0.04, 0.12], jawAt: [-0.07, 0.0], eyesAt: [0.22, 0.12], headK: 1,
    tailAt: [-0.02, -0.55], tailSway: 0.02, tailF: 1,
    stance: { neck: [-0.05, 0, 0], legF: [-0.12, 0, 0], shinF: [0.2, 0, 0], legB: [-0.5, 0, 0], shinB: [0.85, 0, 0] },
  },
};
export const NORTH_PAL = {
  wolf: (look) => ({ body: '#dbe6f4', back: '#8fa6c8', belly: '#ffffff', leg: '#dbe6f4', sock: '#eef4fb', paw: '#ffffff', toe: '#ffffff', earIn: '#b8d8f0', nose: '#28324a', eyes: look.eyes, lid: '#6a82a8', tip: '#ffffff', tailBase: '#8fa6c8' }),
  jangsan: (look) => ({ body: '#f1f4fa', back: '#dfe6f1', belly: '#ffffff', leg: '#eef2f9', paw: '#ffffff', muzzle: '#ffffff', earIn: '#e6a8b8', nose: '#5a2a3a', eyes: look.eyes, lid: '#aebbd0', stripe: '#a9b7cd', glow: look.glow, ruff: '#ffffff' }),
  deer: (look) => ({ body: look.body, back: '#b9c9dd', belly: '#ffffff', leg: '#dce5f0', sock: '#8fa2bd', paw: '#3c4a64', earIn: '#b8d4ec', nose: '#2c3850', eyes: look.eyes, lid: '#8fa2bd', tip: '#ffffff' }),
  toad: (look) => ({ body: look.body, back: '#8a5230', belly: look.belly, leg: '#a06a40', paw: '#8a5834', toe: '#c08a58', nose: '#3a2014', eyes: look.eyes, lid: '#7a4628', glow: look.glow }),
};

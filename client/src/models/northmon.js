// 흰뫼의 몬스터: 눈사람 귀신, 창귀, 겨울 창병·궁병, 동장군, 서리 거인(두 발)과 얼음뿔 사슴, 끓는 두꺼비, 장산범의 긴 털(네 발)
// 뼈대와 동작은 monster.js 의 것을 쓰고 여기서는 겉모습만 빚는다
import * as THREE from 'three';
import { Builder, makeRig, mix } from './util.js';
import { shade, bipedDims, bipedRigDef, chainW, column, sup, bipedArm, bipedFist, bipedLeg, bipedFoot, addEye, onSurf, surfPatch, patch, tuft, horn, domeGeo, add3, norm3, facePaint, D2R, lerp, clamp, smooth, SIDES } from './monster.js';

const TAU = Math.PI * 2, PI = Math.PI;
const FA = (deg, sx) => (90 - sx * deg) * D2R;
const ICE = '#a8e0f8', ICEL = '#e8fbff', ICED = '#5a9ccc', SNOW = '#f6faff', SNOWD = '#cddcec';

// 얼음 조각: p0 에서 dir 로 뻗은 모난 결정
function shard(B, bone, p0, dir, len, r, col = ICE, tip = ICEL) {
  const n = norm3(dir), at = (t) => add3(p0, n, len * t);
  B.sweep([{ p: at(-0.06), r: r * 0.7, col }, { p: at(0.22), r, col }, { p: at(0.68), r: r * 0.66, col: mix(col, tip, 0.5) }, { p: at(1), r: r * 0.06, col: tip }], { seg: 5, bone, ref: Math.abs(n[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0], capStart: 'flat', capEnd: 'round', capSeg: 1 });
}
// 다리를 따라 벌어지는 치마·자락
function skirt(B, d, top, len, r0, r1, cols, shape) {
  const skin = (p) => {
    const t = clamp((top - p.y) / len, 0, 1), k = 0.62 * smooth(t * 1.15);
    if (k < 0.01) return { hips: 1 };
    const sL = clamp(0.5 + p.x / (d.hipW * 2), 0, 1);
    return { hips: 1 - k, legL: k * sL, legR: k * (1 - sL) };
  };
  const n = cols.length, rings = [];
  cols.forEach((c, i) => { for (const t of [i / n, (i + 0.94) / n]) rings.push({ p: [0, top - len * t, 0], rx: lerp(r0[0], r1[0], t) + (t > i / n ? 0.012 : 0), rz: lerp(r0[1], r1[1], t) + (t > i / n ? 0.012 : 0), col: c }); });
  B.sweep(rings.reverse(), { seg: 16, skin, shape, capStart: 'flat' });
}
const belt = (B, y, rx, rz, col, col2, h = 0.045, shape) => B.sweep([[y - h, rx - 0.012, rz - 0.012, col2], [y - h * 0.66, rx + 0.012, rz + 0.012, col], [y + h * 0.66, rx + 0.014, rz + 0.014, col], [y + h, rx - 0.008, rz - 0.008, col2]].map(([yy, a, b, c]) => ({ p: [0, yy, 0], rx: a, rz: b, col: c, w: { hips: 0.45, spine: 0.55 } })), { seg: 18, shape });

// ------------------------------------------------------------------ 눈사람 귀신
function buildSnowman(look) {
  const d = bipedDims({ thigh: 0.1, shin: 0.12, ankle: 0.05, hipW: 0.17, legDrop: 0.02, spineY: 0.3, chestY: 0.22, shoulderY: 0.12, shoulderW: 0.27, neckY: 0.24, upperArm: 0.28, foreArm: 0.27, headR: 0.25 });
  const yH = d.hipY, yW = yH + d.spineY, yC = yW + d.chestY, ySh = yC + d.shoulderY, yN = yC + d.neckY, L = { yH, yW, yC, ySh, yN };
  const red = look.cloth, twig = '#6a4630', coal = '#20242c';
  const extra = [['scarfA', 'chest', 0.13, d.neckY - 0.05, 0.22], ['scarfB', 'scarfA', 0.02, -0.2, 0.02]];
  const dangles = [
    { name: 'scarfA', rest: [0.12, -1, 0.25], grav: 0.9, hold: 0.6, drag: 0.1, k: 55, damp: 5, max: 1.2, limit: (q) => { if (q.z < 0.12) q.z = 0.12; } },
    { name: 'scarfB', rest: [0.05, -1, 0.05], grav: 1, hold: 0.3, drag: 0.12, k: 50, damp: 5, max: 1.2 },
  ];
  const rig = makeRig(bipedRigDef(d, extra)), B = new Builder(rig), G = new Builder(rig);
  const tw = chainW(['hips', 'spine', 'chest'], [yW, yC], [0.06, 0.06]);
  // 아래 눈덩이와 가운데 눈덩이
  const cy = yH + 0.2;
  const low = column(B, 0, 0, [[cy - 0.36, 0.24, 0.24, SNOWD], [cy - 0.27, 0.36, 0.35, SNOW], [cy - 0.1, 0.44, 0.42, SNOW], [cy + 0.08, 0.44, 0.42, SNOW], [cy + 0.25, 0.36, 0.34, SNOW], [cy + 0.33, 0.26, 0.25, SNOWD]], tw, { seg: 20, capStart: 'round', capEnd: 'round', capSeg: 2 });
  const my = yC + 0.03, mid = column(B, 0, 0, [[my - 0.24, 0.2, 0.19, SNOWD], [my - 0.16, 0.29, 0.28, SNOW], [my, 0.335, 0.32, SNOW], [my + 0.14, 0.29, 0.28, SNOW], [my + 0.22, 0.2, 0.19, SNOWD]], tw, { seg: 18, capStart: 'round', capEnd: 'round', capSeg: 2 });
  // 숯 단추와 여기저기 붙은 눈
  const co = rig.world[rig.index.chest], ho = rig.world[rig.index.hips];
  for (const f of [1.4, 2.4]) { const q = onSurf(mid, 90 * D2R, f, 0.004); B.orb(0.036, coal, { bone: 'chest', pos: [q.p[0] - co.x, q.p[1] - co.y, q.p[2] - co.z], scale: [1, 1, 0.6] }, 8, 6); }
  { const q = onSurf(low, 90 * D2R, 3.1, 0.004); B.orb(0.042, coal, { bone: 'hips', pos: [q.p[0], q.p[1] - ho.y, q.p[2]], scale: [1, 1, 0.6] }, 8, 6); }
  for (const [a, f, r] of [[40, 2.0, 0.07], [150, 3.0, 0.09], [235, 2.4, 0.11], [310, 1.7, 0.08]]) { const q = onSurf(low, a * D2R, f, -0.02); B.orb(r, SNOW, { bone: 'hips', pos: [q.p[0], q.p[1] - ho.y, q.p[2]], scale: [1.2, 0.9, 1] }, 9, 6); }
  // 갈라진 틈에서 새는 푸른 빛
  G.band(low, [[62 * D2R, 3.6, 0.004], [52 * D2R, 3.0, 0.02], [60 * D2R, 2.4, 0.014], [46 * D2R, 1.8, 0]], 0.018, look.glow || '#8ae4ff', { lift: 0.006, sub: 2 });
  for (const [Ln, sx] of SIDES) {
    // 나뭇가지 팔
    const x = sx * d.shoulderW, yE = ySh - d.upperArm, yWr = yE - d.foreArm;
    column(B, x, 0, [[ySh + 0.03, 0.04, 0.04, twig], [ySh - 0.12, 0.032, 0.034], [yE + 0.02, 0.028, 0.03], [yE - 0.03, 0.034, 0.034], [yWr + 0.05, 0.024, 0.025], [yWr - 0.02, 0.027, 0.027]], chainW(['fore' + Ln, 'arm' + Ln], [yE], [0.03]), { seg: 7, capStart: 'round', capEnd: 'round', capSeg: 1 });
    for (const [fx, fz, l] of [[0, 0.09, 0.17], [sx * 0.07, 0.02, 0.16], [-sx * 0.06, 0.01, 0.14], [0, -0.07, 0.13]]) horn(B, [[0, 0, 0], [fx * 0.7, -l * 0.5, fz * 0.8], [fx, -l, fz * 0.7]], 0.02, twig, { bone: 'hand' + Ln, n: 3, seg: 5, col2: '#8a6040' });
    horn(B, [[sx * 0.01, -0.13, 0], [sx * 0.08, -0.1, 0.02], [sx * 0.13, -0.03, 0.05]], 0.016, twig, { bone: 'fore' + Ln, n: 3, seg: 5 });
    B.orb(0.05, SNOW, { bone: 'arm' + Ln, pos: [sx * 0.01, -0.13, 0.0], scale: [1.1, 0.7, 1.1] }, 8, 5);
    // 눈덩이 발
    bipedLeg(B, d, L, Ln, sx, [0.12, 0.11, 0.1, 0.1, 0.1], SNOWD, {});
    B.orb(0.15, SNOW, { bone: 'foot' + Ln, pos: [0, 0.03, 0.05], scale: [0.95, 0.62, 1.25] }, 11, 7);
  }
  // 머리: 숯 눈썹, 빛나는 눈구멍, 비뚤어진 당근 코, 나뭇가지 입
  const R = d.headR, hy = R * 0.9;
  const head = B.sweep([[-0.92, 0.42], [-0.7, 0.75], [-0.3, 0.98], [0.1, 1.02], [0.5, 0.9], [0.82, 0.6], [0.98, 0.25]].map(([y, r]) => ({ p: [0, hy + y * R, 0], rx: r * R * 1.05, rz: r * R, col: SNOW })), { seg: 18, bone: 'head', capStart: 'round', capEnd: 'round', capSeg: 2 });
  for (const sx of [1, -1]) {
    const q = onSurf(head, FA(27, sx), 3.45, 0.002, 0.4);
    addEye(B, G, q.p, q.n, sx, { w: 0.05, h: 0.058, col: coal, pupil: 'round', pupilCol: '#6ad8ff', pupilK: 0.95, rim: '#4a5a72', rimW: 0.012, roll: 0.1, hi: 0.8, lid: null, bone: 'head' });
    const a = onSurf(head, FA(14, sx), 3.95, 0.004), b = onSurf(head, FA(42, sx), 4.5, 0.004);
    horn(B, [a.p, add3(a.p, [sx * 0.05, 0.04, 0.02]), b.p], 0.018, twig, { bone: 'head', n: 3, seg: 5, taper: 0.5 });
  }
  { const q = onSurf(head, FA(0, 1), 2.85, -0.02);
    horn(B, [q.p, add3(q.p, [0.02, 0.01, 0.15]), add3(q.p, [0.05, -0.05, 0.3])], 0.048, '#f08a2a', { bone: 'head', n: 6, seg: 7, col2: '#f8a850' });
    for (const k of [-3, -2, -1, 0, 1, 2, 3]) { const m = onSurf(head, FA(Math.abs(k) * 11, k < 0 ? -1 : 1), 1.75 + Math.abs(k) * 0.16, 0.002); B.orb(0.02, coal, { bone: 'head', pos: m.p, scale: [1, 1, 0.7] }, 6, 4); } }
  // 삿갓
  { const y = hy + R * 0.62, straw = '#d8b066', dk = '#a87f3e';
    B.sweep([{ p: [0, y - 0.04, -0.02], r: 0.41, col: dk }, { p: [0, y, -0.02], r: 0.42, col: straw }, { p: [0, y + 0.1, -0.02], r: 0.29, col: straw }, { p: [0, y + 0.1, -0.02], r: 0.29, col: dk }, { p: [0, y + 0.125, -0.02], r: 0.25, col: dk }, { p: [0, y + 0.13, -0.02], r: 0.24, col: straw }, { p: [0, y + 0.26, -0.03], r: 0.05, col: straw }, { p: [0, y + 0.29, -0.03], r: 0.02, col: dk }], { seg: 18, bone: 'head', capStart: 'flat', capEnd: 'round', capSeg: 1 });
    B.orb(0.2, SNOW, { bone: 'head', pos: [-0.05, y + 0.16, -0.08], scale: [1.15, 0.42, 1] }, 11, 6); }
  // 빨간 목도리
  { const y = yN - 0.0;
    B.sweep([[y - 0.075, 0.2, 0.19], [y - 0.055, 0.26, 0.25], [y + 0.0, 0.275, 0.262], [y + 0.045, 0.24, 0.23], [y + 0.05, 0.19, 0.18]].map(([yy, a, b], i) => ({ p: [0, yy, 0], rx: a, rz: b, col: i === 2 ? shade(red, 0.06) : red, w: { chest: 1 } })), { seg: 16 });
    for (const [bn, len, w] of [['scarfA', 0.22, 0.075], ['scarfB', 0.2, 0.08]]) B.sweep([0, 0.5, 1].map((t) => ({ p: [0, 0.02 - len * t, 0.01], rx: w * (0.9 + t * 0.1), rz: 0.024, col: bn === 'scarfB' && t > 0.4 ? '#f4e8d0' : red })), { seg: 8, bone: bn, ref: [0, 0, 1], capStart: 'round', capEnd: 'round', capSeg: 1 }); }
  const geometry = B.build();
  return { rig, dims: d, geometry, glowGeometry: G.build(), height: geometry.boundingBox.max.y, dangles };
}

// ------------------------------------------------------------------ 창귀: 발 없이 떠도는 흰옷, 앞을 가린 긴 머리, 곁을 도는 혼불
function buildGhost(look) {
  const d = bipedDims({ thigh: 0.34, shin: 0.36, ankle: 0.06, hipW: 0.09, legDrop: 0.03, spineY: 0.12, chestY: 0.22, shoulderY: 0.12, shoulderW: 0.2, neckY: 0.21, upperArm: 0.27, foreArm: 0.27, headR: 0.2 });
  const yH = d.hipY, yW = yH + d.spineY, yC = yW + d.chestY, ySh = yC + d.shoulderY, yN = yC + d.neckY, L = { yH, yW, yC, ySh, yN };
  const cloth = look.cloth, cD = '#c3cfe0', skin = look.skin, hair = '#1b2130', glow = look.glow, red = '#a8323a';
  const R = d.headR, hy = R * 0.85;
  const extra = [['hairA', 'head', 0, hy, -R * 0.72], ['hairB', 'hairA', 0, -0.3, -0.05], ['hairC', 'hairB', 0, -0.3, -0.02], ['tailA', 'hips', 0, -0.42, 0], ['tailB', 'tailA', 0, -0.24, -0.06], ['wispL', 'chest', 0.52, 0.18, -0.12], ['wispR', 'chest', -0.5, -0.02, 0.06]];
  for (const [n, s] of SIDES) extra.push(['lock' + n, 'head', s * R * 0.72, hy - 0.02, R * 0.42], ['slv' + n, 'fore' + n, 0, -0.2, 0]);
  const dangles = [
    { name: 'hairA', rest: [0, -1, -0.2], grav: 0.9, hold: 0.6, drag: 0.12, k: 45, damp: 5, max: 1.1, sway: 0.06, limit: (q) => { if (q.z > -0.08) q.z = -0.08; } }, { name: 'hairB', rest: [0, -1, -0.08], grav: 0.8, hold: 0.4, drag: 0.14, k: 40, damp: 5, max: 1, sway: 0.1 }, { name: 'hairC', rest: [0, -1, 0], grav: 0.8, hold: 0.3, drag: 0.15, k: 38, damp: 5, max: 1, sway: 0.14 },
    { name: 'tailA', rest: [0, -1, -0.1], grav: 0.5, hold: 1.2, drag: 0.13, k: 40, damp: 5, max: 0.7, sway: 0.08 }, { name: 'tailB', rest: [0, -0.9, -0.35], grav: 0.2, hold: 0.8, drag: 0.16, k: 34, damp: 4, max: 1, sway: 0.2 },
    { name: 'wispL', rest: [0, 1, 0], grav: -0.3, hold: 0.6, drag: 0.2, k: 16, damp: 2.5, max: 1.2, sway: 0.5 }, { name: 'wispR', rest: [0, 1, 0], grav: -0.3, hold: 0.6, drag: 0.2, k: 14, damp: 2.5, max: 1.2, sway: 0.6 },
  ];
  for (const [n, s] of SIDES) dangles.push({ name: 'lock' + n, rest: [s * 0.06, -1, 0.1], grav: 1, hold: 0.7, drag: 0.1, k: 50, damp: 5, max: 0.7 }, { name: 'slv' + n, rest: [0, -1, -0.15], grav: 1.2, hold: 0.1, drag: 0.12, k: 45, damp: 5, max: 1.6 });
  const rig = makeRig(bipedRigDef(d, extra)), B = new Builder(rig), G = new Builder(rig);
  const tw = chainW(['hips', 'spine', 'chest', 'head'], [yW, yC, yN + 0.02], [0.05, 0.05, 0.03]);
  const torso = column(B, 0, 0, [
    [yH - 0.08, 0.17, 0.15, cloth], [yH, 0.16, 0.14, cloth], [yW, 0.14, 0.12, cloth], [yC, 0.17, 0.135, cloth], [ySh - 0.02, 0.19, 0.14, cloth], [ySh + 0.05, 0.12, 0.11, cloth], [yN - 0.02, 0.06, 0.065, skin], [yN + 0.06, 0.058, 0.062, skin],
  ], tw, { seg: 14 });
  // 저고리 여밈과 붉은 고름, 가슴의 할퀸 자국
  B.band(torso, [[FA(26, 1), 5.0, 0.01], [FA(6, 1), 4.0, 0.03], [FA(-18, 1), 2.6, 0.03]], 0.03, cD, { lift: 0.008, sub: 4 });
  B.band(torso, [[FA(26, -1), 5.0, 0.01], [FA(8, -1), 4.1, 0.03], [FA(0, 1), 3.7, 0.02]], 0.03, cD, { lift: 0.01, sub: 4 });
  for (const k of [0, 1, 2]) B.band(torso, [[FA(12 + k * 12, -1), 4.3 - k * 0.12, 0], [FA(8 + k * 12, -1), 3.6 - k * 0.12, 0.014], [FA(2 + k * 12, -1), 2.9 - k * 0.12, 0]], 0.014, red, { lift: 0.012, sub: 3 });
  tuft(B, [0.05, 0.02, 0.135], [0.1, -0.24, 0.17], 0.03, 0.012, red, { bone: 'chest', ref: [0, 0, 1], mid: 1.05 });
  // 바닥에 닿지 않고 흩어지는 치맛자락
  const hoW = rig.world[rig.index.hips], taW = rig.world[rig.index.tailA], tbW = rig.world[rig.index.tailB];
  const sw = (p) => { const y = p.y; if (y > taW.y + 0.1) return { hips: 1 }; if (y > taW.y - 0.05) { const t = (taW.y + 0.1 - y) / 0.15; return { hips: 1 - t, tailA: t }; } if (y > tbW.y + 0.04) return { tailA: 1 }; const t = clamp((tbW.y + 0.04 - y) / 0.1, 0, 1); return { tailA: 1 - t, tailB: t }; };
  B.sweep([[yH + 0.05, 0.15, 0.135, cloth], [yH - 0.08, 0.19, 0.17, cloth], [yH - 0.28, 0.225, 0.2, cloth], [yH - 0.46, 0.235, 0.21, cloth], [yH - 0.6, 0.2, 0.18, cD]].map(([y, a, b, c]) => ({ p: [0, y, 0], rx: a, rz: b, col: c })).reverse(), { seg: 16, skin: sw, capStart: 'flat', shape: (a) => 1 + 0.05 * Math.sin(a * 7) });
  for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU, c = Math.cos(a), s = Math.sin(a), l = 0.24 + (i % 3) * 0.08, o = tbW;
    tuft(B, [c * 0.195 - o.x, yH - 0.5 - o.y, s * 0.175 - o.z], [c * 0.2 - o.x, yH - 0.58 - l - o.y, s * 0.17 - 0.1 - o.z], 0.09, 0.014, i % 2 ? cloth : cD, { bone: 'tailB', ref: [c, 0, s], tip: mix(cD, glow, 0.5), seg: 5, mid: 0.9 }); }
  void hoW;
  for (const [Ln, sx] of SIDES) {
    bipedArm(B, d, L, Ln, sx, [0.06, 0.058, 0.052, 0.05, 0.034], cloth, { col2: cloth });
    // 넓게 늘어진 소매
    const x = sx * d.shoulderW, yWr = ySh - d.upperArm - d.foreArm;
    B.sweep([[yWr + 0.22, 0.056, 0.06], [yWr + 0.12, 0.07, 0.09], [yWr + 0.04, 0.078, 0.12]].map(([y, a, b]) => ({ p: [x, y, -0.015], rx: a, rz: b, col: cloth, w: { ['fore' + Ln]: 1 } })), { seg: 10, capEnd: 'flat' });
    tuft(B, [0, 0.05, -0.05], [0, -0.32, -0.08], 0.11, 0.03, cD, { bone: 'slv' + Ln, ref: [1, 0, 0], mid: 1.05, tip: cloth });
    // 창백한 손과 긴 손톱
    B.orb(0.04, skin, { bone: 'hand' + Ln, pos: [0, -0.04, 0.005], scale: [0.8, 1.2, 1] }, 8, 6);
    for (const z of [-0.028, 0.0, 0.028]) horn(B, [[0, -0.07, z], [0, -0.13, z * 1.4 + 0.012], [0, -0.21, z * 1.5 + 0.04]], 0.013, skin, { bone: 'hand' + Ln, n: 4, seg: 5, colAt: (t) => (t > 0.55 ? '#4a5a78' : skin) });
  }
  // 머리: 창백한 얼굴, 짙은 눈그늘, 흘러내린 머리
  const head = B.sweep([[-0.95, 0.24, 0.26, 0.06], [-0.7, 0.55, 0.55, 0.05], [-0.3, 0.8, 0.8, 0.02], [0.1, 0.9, 0.9, 0], [0.5, 0.86, 0.88, -0.02], [0.85, 0.6, 0.62, -0.03], [1.0, 0.3, 0.3, -0.03]].map(([y, a, b, z]) => ({ p: [0, hy + y * R, z * R], rx: a * R, rz: b * R, col: skin })), { seg: 16, bone: 'head', capStart: 'round', capEnd: 'round', capSeg: 2 });
  for (const sx of [1, -1]) {
    const q = onSurf(head, FA(25, sx), 2.95, 0.003, 0.35);
    patch(B, q, 0.044, 0.05, '#5a6a8e', { bone: 'head', d: 0.006 });
    addEye(B, G, add3(q.p, q.n, 0.004), q.n, sx, { w: 0.027, h: 0.034, col: look.eyes, pupil: 'round', pupilCol: '#ffffff', pupilK: 0.7, rim: '#1a2030', rimW: 0.008, roll: -0.25, hi: 0, bone: 'head' });
    G.band(head, [[FA(24, sx), 2.7, 0.01], [FA(26, sx), 2.2, 0.008], [FA(23, sx), 1.7, 0]], 0.01, look.eyes, { lift: 0.005, sub: 3 });
  }
  { const q = onSurf(head, FA(0, 1), 1.5, 0.002); B.orb(1, '#2a1422', { bone: 'head', pos: q.p, scale: [0.022, 0.036, 0.008] }, 9, 6); }
  B.orb(R * 0.97, hair, { bone: 'head', pos: [0, hy + R * 0.14, -R * 0.16], scale: [1.02, 1.02, 0.96] }, 16, 11);
  for (const [n, s] of SIDES) { tuft(B, [0, 0.12, -0.02], [s * 0.0, -0.46, 0.02], 0.062, 0.03, hair, { bone: 'lock' + n, ref: [s * 0.4, 0, 1], mid: 1.1, seg: 7 });
    tuft(B, [s * 0.02, hy + R * 0.96, R * 0.3], [s * 0.13, hy + R * 0.1, R * 0.82], 0.06, 0.025, hair, { bone: 'head', ref: [s * 0.3, 0, 1], bend: [s * 0.02, 0.03, 0.05], mid: 1 }); }
  tuft(B, [0.015, hy + R * 0.98, R * 0.3], [-0.03, hy - R * 0.55, R * 0.98], 0.034, 0.018, hair, { bone: 'head', ref: [0, 0, 1], bend: [0, 0.02, 0.07], mid: 1.1 });
  for (const [bn, w, len] of [['hairA', 0.15, 0.34], ['hairB', 0.14, 0.34], ['hairC', 0.12, 0.3]]) for (const k of [-1, 0, 1]) tuft(B, [k * w * 0.55, 0.04, 0], [k * w * (bn === 'hairC' ? 0.4 : 0.6), -len, bn === 'hairC' ? 0.01 : -0.03], w * 0.52, 0.045, hair, { bone: bn, ref: [0, 0, -1], mid: 1, tip: bn === 'hairC' ? '#3a4a6a' : hair });
  // 혼불 둘
  for (const n of ['wispL', 'wispR']) { G.orb(0.055, '#ffffff', { bone: n, pos: [0, 0, 0] }, 9, 7); G.orb(0.085, glow, { bone: n, pos: [0, 0.005, -0.012], scale: [1, 1.1, 0.8] }, 10, 7); tuft(G, [0, 0.03, -0.01], [0.02, 0.26, -0.03], 0.066, 0.05, glow, { bone: n, ref: [0, 0, 1], bend: [0.035, 0, 0], tip: '#dff6ff' }); }
  const geometry = B.build();
  return { rig, dims: d, geometry, glowGeometry: G.build(), height: yN + 0.42, dangles };
}

// ------------------------------------------------------------------ 겨울 병사(창·활)와 동장군
function buildSoldier(look, boss) {
  const bow = look.weapon === 'bow';
  const d = boss
    ? bipedDims({ thigh: 0.31, shin: 0.32, ankle: 0.07, hipW: 0.15, legDrop: 0.04, spineY: 0.15, chestY: 0.27, shoulderY: 0.13, shoulderW: 0.35, neckY: 0.21, upperArm: 0.31, foreArm: 0.3, headR: 0.23 })
    : bipedDims({ thigh: 0.28, shin: 0.29, ankle: 0.06, hipW: 0.12, legDrop: 0.04, spineY: 0.13, chestY: 0.22, shoulderY: 0.12, shoulderW: bow ? 0.24 : 0.27, neckY: 0.19, upperArm: 0.27, foreArm: 0.27, headR: 0.215 });
  const yH = d.hipY, yW = yH + d.spineY, yC = yW + d.chestY, ySh = yC + d.shoulderY, yN = yC + d.neckY, L = { yH, yW, yC, ySh, yN };
  const R = d.headR, hy = R * 0.85, k = boss ? 1.28 : bow ? 0.92 : 1;
  const skin = look.skin, skD = shade(skin, -0.1), cloth = look.cloth, cl2 = shade(cloth, 0.1), dk = shade(cloth, -0.1), glow = look.glow, metal = boss ? '#d6e4f2' : '#9fb4cc', trim = boss ? '#e8c25a' : '#c9d8e8', fur = SNOW;
  const extra = [['plume', 'head', 0, hy + R * 1.35, -0.01]];
  const dangles = [{ name: 'plume', rest: [0, 0.25, -1], grav: 0.7, hold: 1, drag: 0.09, k: 55, damp: 5, max: 1.1 }];
  if (boss) {
    extra.push(['beardA', 'head', 0, hy - R * 0.72, R * 0.72], ['beardB', 'beardA', 0, -0.2, 0.02], ['capeA', 'chest', 0, d.shoulderY - 0.02, -0.22], ['capeB', 'capeA', 0, -0.36, -0.06], ['capeC', 'capeB', 0, -0.36, -0.03]);
    dangles.push({ name: 'beardA', rest: [0, -1, 0.15], grav: 1, hold: 0.7, drag: 0.08, k: 60, damp: 6, max: 0.8, limit: (q) => { if (q.z < 0.1) q.z = 0.1; } }, { name: 'beardB', rest: [0, -1, 0], grav: 1, hold: 0.4, drag: 0.1, k: 50, damp: 5, max: 1 },
      { name: 'capeA', rest: [0, -1, -0.22], grav: 0.9, hold: 0.6, drag: 0.12, k: 45, damp: 5, max: 1.1, limit: (q) => { if (q.z > -0.12) q.z = -0.12; } }, { name: 'capeB', rest: [0, -1, -0.1], grav: 0.9, hold: 0.35, drag: 0.14, k: 42, damp: 5, max: 1, sway: 0.05 }, { name: 'capeC', rest: [0, -1, 0], grav: 0.9, hold: 0.3, drag: 0.15, k: 40, damp: 5, max: 1, sway: 0.08 });
  }
  const rig = makeRig(bipedRigDef(d, extra)), B = new Builder(rig), G = new Builder(rig);
  const co = rig.world[rig.index.chest], blk = sup(2.5);
  const tw = chainW(['hips', 'spine', 'chest', 'head'], [yW, yC, yN + 0.02], [0.05, 0.05, 0.03]);
  const X = 0.19 * k + 0.03, Z = 0.15 * k + 0.02;
  const torso = column(B, 0, 0, [
    [yH - 0.09, X * 0.8, Z * 0.85, dk], [yH, X, Z, cloth], [yW, X * 0.98, Z, cloth], [yW + d.chestY * 0.5, X * 1.1, Z * 1.08, cloth], [yC + 0.03, X * 1.22, Z * 1.12, cloth], [ySh - 0.01, X * 1.2, Z * 1.04, cloth], [ySh + 0.05, X * 0.72, Z * 0.8, cloth], [yN - 0.02, R * 0.46, R * 0.46, skD], [yN + 0.06, R * 0.44, R * 0.44, skin],
  ], tw, { seg: 18, capStart: 'round', capSeg: 2, shape: blk });
  // 두정갑: 가슴의 못과 앞여밈, 보스는 얼음 흉갑
  B.band(torso, [[FA(0, 1), 1.2, 0.014 * k], [FA(0, 1), 5.4, 0.014 * k]], 0.014, trim, { lift: 0.008, sub: 6 });
  const rel = (p) => [p[0] - co.x, p[1] - co.y, p[2] - co.z];
  if (boss) {
    surfPatch(B, torso, 90 * D2R, 4.15, 56 * D2R, 1.45, metal, { seg: 20, rings: 4, lift: 0.026, shape: sup(3.2), col2: '#a8bed6' });
    { const q = onSurf(torso, 90 * D2R, 4.2, 0.03); G.orb(0.062, glow, { bone: 'chest', pos: rel(q.p), scale: [1, 1.2, 0.5] }, 10, 7); B.sweep(Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * TAU; return { p: add3(rel(q.p), [Math.cos(a) * 0.085, Math.sin(a) * 0.1, 0]), r: 0.014, col: trim }; }), { seg: 6, bone: 'chest', ref: [0, 0, 1] });
      for (const [a0, f0, a1, f1] of [[76, 4.5, 50, 5.2], [104, 4.5, 130, 5.2], [78, 3.9, 56, 3.3], [102, 3.9, 124, 3.3]]) G.band(torso, [[a0 * D2R, f0, 0.012], [((a0 + a1) / 2) * D2R, (f0 + f1) / 2 + 0.08, 0.016], [a1 * D2R, f1, 0]], 0.014, glow, { lift: 0.034, sub: 3 }); }
  } else for (const f of [2.4, 3.3, 4.2]) for (const a of [18, 42]) for (const sx of [1, -1]) { const q = onSurf(torso, FA(a, sx), f, 0.004); B.orb(0.019, trim, { bone: f < 2.6 ? 'spine' : 'chest', pos: f < 2.6 ? [q.p[0], q.p[1] - yW, q.p[2]] : rel(q.p), scale: [1, 1, 0.6] }, 6, 4); }
  // 털목도리·허리띠·갑옷 치마
  B.sweep([[ySh + 0.0, X * 0.92, Z * 0.98], [ySh + 0.04, X * 1.0, Z * 1.14], [ySh + 0.1, X * 0.84, Z * 0.98], [ySh + 0.13, X * 0.6, Z * 0.7]].map(([y, a, b], i) => ({ p: [0, y, 0.005], rx: a, rz: b, col: i === 1 ? fur : SNOWD, w: { chest: 1 } })), { seg: 18, shape: (a) => 1 + 0.045 * Math.sin(a * 9) });
  belt(B, yW - 0.03, X * 1.02, Z * 1.05, trim, shade(trim, -0.14), 0.042 * k, blk);
  B.orb(0.05 * k, boss ? glow : metal, { bone: 'hips', pos: [0, d.spineY - 0.03, Z * 1.08], scale: [1.1, 1, 0.5] }, 9, 6);
  skirt(B, d, yW - 0.05, d.spineY + d.thigh * (boss ? 0.95 : 0.8), [X * 1.03, Z * 1.06], [X * 1.42, Z * 1.6], boss ? [cloth, dk, cloth, dk, fur] : [cloth, dk, cloth], blk);
  for (const [Ln, sx] of SIDES) {
    const a = boss ? [0.115, 0.108, 0.092, 0.108, 0.084] : [0.082 * k, 0.072 * k, 0.062 * k, 0.07 * k, 0.054 * k];
    bipedArm(B, d, L, Ln, sx, a, cloth, { col2: cl2 });
    bipedFist(B, Ln, sx, boss ? 0.098 : 0.07 * k, skD);
    // 손목 갑옷과 어깨 갑옷
    const x = sx * d.shoulderW, yWr = ySh - d.upperArm - d.foreArm, r = a[3] * 1.12;
    B.sweep([[0.17, r * 0.86, trim], [0.16, r * 1.06, metal], [0.05, r * 0.95, metal], [0.035, r * 1.08, trim], [0.015, r * 0.9, trim]].map(([y, rr, c]) => ({ p: [x, yWr + y, 0], r: rr, col: c, w: { ['fore' + Ln]: 1 } })), { seg: 10 });
    const s = boss ? 0.19 : 0.118 * k;
    for (const [dy, m, c] of [[0.045, 1, metal], [-0.035, 1.04, cloth], [-0.09, 1.0, metal]]) B.orb(s * m, c, { bone: 'arm' + Ln, pos: [sx * s * 0.14, dy * (s / 0.13), 0], scale: [1.08, 0.52, 1.18] }, 12, 6);
    // 어깨의 얼음 뿔
    if (boss) { for (const [z, l, t] of [[0.02, 0.42, 0.55], [-0.12, 0.32, 0.85], [0.13, 0.26, 0.8]]) shard(B, 'arm' + Ln, [sx * 0.08, 0.1, z], [sx * t, 1, z * 1.6], l, 0.052); } else B.orb(s * 0.8, fur, { bone: 'arm' + Ln, pos: [sx * 0.01, s * 0.62, 0], scale: [1.15, 0.45, 1.2] }, 10, 6);
    bipedLeg(B, d, L, Ln, sx, boss ? [0.14, 0.125, 0.105, 0.112, 0.092] : [0.1 * k, 0.09 * k, 0.076 * k, 0.082 * k, 0.066 * k], dk, { col2: metal });
    B.orb((boss ? 0.105 : 0.074) * 1.04, trim, { bone: 'shin' + Ln, pos: [0, 0.0, boss ? 0.045 : 0.034], scale: [0.95, 0.95, 0.8] }, 9, 6);
    B.sweep([[d.ankle + 0.1, 1.12], [d.ankle + 0.075, 1.36], [d.ankle + 0.035, 1.32], [d.ankle + 0.02, 1.08]].map(([y, m]) => ({ p: [sx * d.hipW, y, 0], r: (boss ? 0.092 : 0.066 * k) * m, col: fur, w: { ['shin' + Ln]: 1 } })), { seg: 10 });
    bipedFoot(B, d, Ln, boss ? [0.105, 0.062, 0.26] : [0.074 * k, 0.046, 0.2], '#2b3350', { toes: false });
  }
  // 얼굴: 파랗게 언 살빛, 빛나는 눈
  const head = B.sweep([[-0.95, 0.34, 0.34, 0.06], [-0.7, 0.68, 0.66, 0.05], [-0.3, 0.88, 0.88, 0.02], [0.1, 0.93, 0.94, 0], [0.5, 0.88, 0.9, -0.01], [0.85, 0.62, 0.64, -0.02], [1.0, 0.3, 0.3, -0.02]].map(([y, a, b, z]) => ({ p: [0, hy + y * R, z * R], rx: a * R, rz: b * R, col: skin })), { seg: 16, bone: 'head', capStart: 'round', capEnd: 'round', capSeg: 2 });
  for (const sx of [1, -1]) {
    const q = onSurf(head, FA(27, sx), 2.95, 0.004, 0.45);
    addEye(B, G, q.p, q.n, sx, { w: R * 0.24, h: R * (boss ? 0.13 : 0.16), d: R * 0.06, col: look.eyes, pupil: 'round', pupilCol: '#ffffff', pupilK: 0.5, hi: 0, rim: '#1a2540', rimW: R * 0.06, roll: 0.2, lid: { col: boss ? fur : skD, y: 1.05, h: 1.0, tilt: 0.34, w: 1.22 }, bone: 'head' });
    if (boss) { const m0 = onSurf(head, FA(4, sx), 1.95, 0.008), m1 = onSurf(head, FA(52, sx), 1.1, 0.03); tuft(B, m0.p, add3(m1.p, [sx * R * 0.12, -R * 0.12, 0.02]), R * 0.12, R * 0.09, fur, { bone: 'head', ref: [0, 0.2, 1], bend: [0, R * 0.12, R * 0.09], mid: 1.0, tip: ICE });
      for (const [a, f, l] of [[30, 0.9, 0.5], [55, 1.3, 0.42], [74, 1.9, 0.34]]) { const b0 = onSurf(head, FA(a, sx), f, -0.004); tuft(B, b0.p, add3(b0.p, [sx * R * 0.12, -R * l * 1.7, R * 0.16]), R * 0.22, R * 0.12, fur, { bone: 'head', ref: [sx * 0.6, 0, 1], mid: 1, tip: ICE }); } }
  }
  { const q1 = onSurf(head, FA(0, 1), 2.1, 0), q = onSurf(head, FA(0, 1), 3.05, 0);
    B.sweep([{ p: q.p, rx: R * 0.07, rz: R * 0.05, col: skin }, { p: add3(q1.p, [0, R * 0.12, R * 0.1]), rx: R * 0.11, rz: R * 0.1 }, { p: add3(q1.p, [0, 0, R * 0.09]), rx: R * 0.13, rz: R * 0.09, col: skD }], { seg: 7, bone: 'head', capEnd: 'round', capSeg: 1 }); }
  if (boss) {
    for (const [x, w] of [[0, 0.1], [0.07, 0.075], [-0.07, 0.075]]) { tuft(B, [x, 0.05, 0], [x * 0.9, -0.24, 0.03], w, 0.055, fur, { bone: 'beardA', ref: [0, 0, 1], mid: 1 }); tuft(B, [x * 0.9, 0.05, 0], [x * 0.35, -0.3 + Math.abs(x), 0.02], w * 0.92, 0.045, fur, { bone: 'beardB', ref: [0, 0, 1], mid: 0.95, tip: ICE }); }
    // 망토: 세 폭이 이어져 출렁인다
    const w3 = [['capeA', 0.34, 0.4], ['capeB', 0.4, 0.4], ['capeC', 0.45, 0.42]];
    w3.forEach(([bn, w, l], i) => B.sweep([0, 0.5, 1].map((t) => ({ p: [0, 0.03 - l * t, -0.02], rx: lerp(w * 0.93, w * 1.04, t), rz: 0.026, col: i === 2 && t > 0.6 ? fur : i % 2 ? '#9fb8dc' : '#86a2cc' })), { seg: 14, bone: bn, ref: [0, 0, 1], capStart: 'round', capEnd: 'round', capSeg: 1, shape: (a) => 1 + 0.03 * Math.cos(a * 8) }));
    for (let i = 0; i < 7; i++) shard(B, 'capeC', [(i - 3) * 0.13, -0.38, -0.02], [0, -1, 0], 0.12 + (i % 2) * 0.08, 0.026);
    B.sweep([[-0.36, 0.0], [-0.2, 0.07], [0, 0.09], [0.2, 0.07], [0.36, 0]].map(([x, y]) => ({ p: [x, y + 0.03, -0.01 - y * 0.4], r: 0.085, col: fur })), { seg: 9, bone: 'capeA', ref: [0, 0, 1], capStart: 'round', capEnd: 'round', capSeg: 2 });
  } else for (const sx of [1, -1]) { const q = onSurf(head, FA(14, sx), 1.35, 0.004); tuft(B, q.p, add3(q.p, [sx * 0.012, -R * 0.36, 0.01]), 0.022, 0.016, ICEL, { bone: 'head', ref: [0, 0, 1] }); }
  // 투구: 챙, 둥근 몸, 삼지창(보스)·술, 털 귀덮개
  const h0 = hy + R * 0.34, hs = boss ? 1.12 : 1.04, helm = boss ? metal : '#4a5c86';
  B.sweep([[-0.04, 1.2, trim], [0.04, 1.24, trim], [0.1, 1.06, helm], [0.42, 1.04, helm], [0.76, 0.78, helm], [1.0, 0.4, helm], [1.08, 0.18, trim], [1.3, 0.12, trim]].map(([y, r, c]) => ({ p: [0, h0 + y * R * hs, -0.01], r: r * R * hs, col: c })), { seg: 18, bone: 'head', capStart: 'flat', capEnd: 'round', capSeg: 1 });
  for (const ax of [0, 1, 2, 3]) { const a = (ax / 4) * TAU + PI / 4; B.sweep([[0.12, 1.07], [0.45, 1.05], [0.8, 0.77], [1.02, 0.4]].map(([y, r]) => ({ p: [Math.cos(a) * r * R * hs, h0 + y * R * hs, -0.01 + Math.sin(a) * r * R * hs], r: 0.012 * k, col: trim })), { seg: 5, bone: 'head', ref: [Math.cos(a), 0, Math.sin(a)] }); }
  for (const s of [1, -1]) tuft(B, [s * R * 0.98, h0 + R * 0.1, -0.02], [s * R * 1.06, h0 - R * 1.05, 0.02], R * 0.46, R * 0.13, fur, { bone: 'head', ref: [s, 0, 0], mid: 1.05 });
  tuft(B, [0, h0 + R * 0.1, -R * 0.98], [0, h0 - R * 1.0, -R * 1.1], R * 0.72, R * 0.13, fur, { bone: 'head', ref: [0, 0, -1], mid: 1.05 });
  G.add(domeGeo(R * 0.17, R * 0.2, R * 0.1, 6, 2), glow, { bone: 'head', pos: [0, h0 + R * 0.36 * hs, R * 1.06 * hs - 0.02] });
  if (boss) {
    // 얼음 뿔과 삼지창 장식
    for (const s of [1, -1]) horn(B, [[s * R * 0.92, h0 + R * 0.42, 0], [s * R * 2.2, h0 + R * 0.75, 0.02], [s * R * 1.75, h0 + R * 2.25, 0.05]], 0.066, ICED, { bone: 'head', n: 8, seg: 7, col2: ICEL });
    const y = h0 + R * 1.42;
    for (const [x, l] of [[0, 0.24], [0.075, 0.17], [-0.075, 0.17]]) shard(B, 'head', [x, y + (x ? 0.05 : 0), -0.01], [x * 1.2, 1, 0], l, 0.026, trim, '#fff6d8');
    B.sweep([[-0.075, 0.055], [-0.04, 0.005], [0, -0.01], [0.04, 0.005], [0.075, 0.055]].map(([x, yy]) => ({ p: [x, y + yy, -0.01], r: 0.016, col: trim })), { seg: 6, bone: 'head', ref: [0, 0, 1] });
  }
  tuft(B, [0, 0, 0], [0, 0.02, -0.34 * k], 0.06 * k, 0.05 * k, boss ? '#6ac8f0' : bow ? '#b06ac0' : '#5a9ae0', { bone: 'plume', ref: [1, 0, 0], bend: [0, 0.09, 0], tip: ICEL });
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
  return { rig, dims: d, geometry, glowGeometry: G.build(), height: h0 + yN + R * 1.6, dangles };
}

// ------------------------------------------------------------------ 서리 거인: 바윗장 같은 얼음 몸, 굵은 두 팔, 등의 고드름. 얼음 갑옷은 따로 떼어 낼 수 있다
function buildGiant(look) {
  const d = bipedDims({ thigh: 0.2, shin: 0.23, ankle: 0.07, hipW: 0.19, legDrop: 0.05, spineY: 0.18, chestY: 0.32, shoulderY: 0.13, shoulderW: 0.47, neckY: 0.17, upperArm: 0.36, foreArm: 0.36, headR: 0.22 });
  const yH = d.hipY, yW = yH + d.spineY, yC = yW + d.chestY, ySh = yC + d.shoulderY, yN = yC + d.neckY, L = { yH, yW, yC, ySh, yN }, R = d.headR;
  const st = look.skin, sd = '#6e96c0', sl = '#d4ebfa', fur = SNOW, glow = look.glow, blk = sup(2.8);
  const extra = [['beard', 'head', 0, 0.0, R * 0.95], ['beard2', 'beard', 0, -0.2, 0.02]];
  const dangles = [{ name: 'beard', rest: [0, -1, 0.2], grav: 1, hold: 0.7, drag: 0.08, k: 60, damp: 6, max: 0.8, limit: (q) => { if (q.z < 0.12) q.z = 0.12; } }, { name: 'beard2', rest: [0, -1, 0.05], grav: 1, hold: 0.4, drag: 0.1, k: 50, damp: 5, max: 1 }];
  const rig = makeRig(bipedRigDef(d, extra)), B = new Builder(rig), G = new Builder(rig), A = new Builder(rig);
  const co = rig.world[rig.index.chest], rel = (p) => [p[0] - co.x, p[1] - co.y, p[2] - co.z];
  const tw = chainW(['hips', 'spine', 'chest', 'head'], [yW, yC, yN + 0.02], [0.06, 0.07, 0.03]);
  const torso = column(B, 0, 0, [
    [yH - 0.1, 0.2, 0.17, sd], [yH, 0.32, 0.26, st], [yW, 0.34, 0.29, st], [yW + 0.15, 0.4, 0.33, st], [yC + 0.02, 0.49, 0.36, st], [ySh, 0.47, 0.33, st], [ySh + 0.1, 0.32, 0.25, sl], [yN + 0.02, 0.18, 0.17, st], [yN + 0.08, 0.16, 0.15, st],
  ], tw, { seg: 20, capStart: 'round', capSeg: 2, shape: blk });
  surfPatch(B, torso, 90 * D2R, 2.6, 48 * D2R, 1.7, sl, { seg: 18, rings: 4, lift: 0.012, shape: sup(2.6) });
  for (const f of [2.0, 2.7, 3.4]) B.band(torso, [[FA(34, -1), f + 0.1, 0], [FA(0, 1), f, 0.018], [FA(34, 1), f + 0.1, 0]], 0.018, sd, { lift: 0.017, sub: 4 });
  // 갈라진 얼음 틈의 빛
  for (const pts of [[[60, 5.1, 0], [48, 4.6, 0.028], [56, 4.0, 0.02], [40, 3.3, 0]], [[122, 5.2, 0], [134, 4.6, 0.03], [124, 4.1, 0.02], [140, 3.4, 0.022], [130, 2.8, 0]], [[-88, 5, 0], [-100, 4.2, 0.034], [-86, 3.4, 0.026], [-98, 2.6, 0]]]) G.band(torso, pts.map(([a, f, w]) => [a * D2R, f, w]), 0.02, glow, { lift: 0.014, sub: 2 });
  // 털가죽 허리와 자락
  belt(B, yW - 0.05, 0.345, 0.295, '#7a5a3c', '#5a4028', 0.05, blk);
  B.orb(0.085, '#e8e0c8', { bone: 'hips', pos: [0, d.spineY - 0.05, 0.3], scale: [1.1, 1, 0.5] }, 10, 7);
  for (const s of [1, -1]) B.orb(0.02, '#2a3040', { bone: 'hips', pos: [s * 0.034, d.spineY - 0.04, 0.34] }, 6, 4);
  skirt(B, d, yW - 0.07, 0.28, [0.34, 0.29], [0.43, 0.38], ['#8a6a48', '#a07e58'], blk);
  for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; tuft(B, [Math.cos(a) * 0.42, yW - 0.32 - yH, Math.sin(a) * 0.37], [Math.cos(a) * 0.45, yW - 0.44 - (i % 2) * 0.04 - yH, Math.sin(a) * 0.4], 0.075, 0.03, i % 2 ? '#8a6a48' : fur, { bone: 'hips', ref: [Math.cos(a), 0, Math.sin(a)], seg: 5 }); }
  for (const [Ln, sx] of SIDES) {
    bipedArm(B, d, L, Ln, sx, [0.17, 0.155, 0.14, 0.19, 0.16], st, { col2: sl, shape: sup(2.5), seg: 10 });
    bipedFist(B, Ln, sx, 0.175, sd);
    for (const z of [-0.12, 0, 0.12]) B.orb(0.07, sl, { bone: 'hand' + Ln, pos: [sx * 0.06, -0.24, z], scale: [1.2, 0.8, 0.95] }, 8, 6);
    // 어깨 눈더미와 팔의 고드름
    B.orb(0.21, fur, { bone: 'arm' + Ln, pos: [sx * 0.02, 0.14, -0.01], scale: [1.12, 0.52, 1.12] }, 13, 7);
    for (const [y, l] of [[0.02, 0.22], [-0.11, 0.18]]) shard(B, 'fore' + Ln, [sx * 0.13, y - 0.05, -0.08], [sx * 0.7, 0.55, -0.6], l, 0.04);
    bipedLeg(B, d, L, Ln, sx, [0.17, 0.16, 0.145, 0.155, 0.14], sd, { shape: sup(2.6), seg: 10 });
    bipedFoot(B, d, Ln, [0.15, 0.075, 0.31], sd, { nail: sl });
  }
  // 등의 얼음 기둥
  for (const [x, y, l, r] of [[0, 0.16, 0.5, 0.07], [0.19, 0.1, 0.4, 0.06], [-0.19, 0.1, 0.42, 0.06], [0.09, -0.08, 0.34, 0.055], [-0.11, -0.1, 0.32, 0.055], [0.3, 0.0, 0.26, 0.045], [-0.31, 0.02, 0.28, 0.045]]) shard(B, 'chest', [x, y, -0.28], [x * 1.1, 0.75, -0.8], l, r, ICED, ICEL);
  // 머리: 앞으로 내민 작은 머리, 굵은 눈썹, 얼음 수염
  const hy = R * 0.75;
  const head = B.sweep([[-0.9, 0.6, 0.56, 0.1], [-0.6, 0.96, 0.9, 0.12], [-0.2, 1.06, 1.02, 0.08], [0.2, 1.0, 1.0, 0.03], [0.6, 0.86, 0.9, -0.02], [0.9, 0.55, 0.6, -0.06]].map(([y, a, b, z]) => ({ p: [0, hy + y * R, 0.03 + z * R], rx: a * R, rz: b * R, col: st })), { seg: 16, bone: 'head', capStart: 'round', capEnd: 'round', capSeg: 2, shape: sup(2.4) });
  for (const sx of [1, -1]) {
    const q = onSurf(head, FA(26, sx), 2.75, 0.004, 0.5);
    addEye(B, G, q.p, q.n, sx, { w: R * 0.24, h: R * 0.17, d: R * 0.08, col: look.eyes, pupil: 'round', pupilK: 0.7, pupilCol: '#a83a1a', hi: 0.7, rim: '#22344e', rimW: R * 0.06, roll: 0.16, bone: 'head' });
    const a = onSurf(head, FA(4, sx), 3.35, 0.0), b = onSurf(head, FA(52, sx), 3.75, 0.0); tuft(B, a.p, add3(b.p, [sx * R * 0.2, R * 0.1, 0]), R * 0.2, R * 0.17, fur, { bone: 'head', ref: [0, 0.4, 1], bend: [0, 0, R * 0.12], mid: 1.05, tip: ICE });
    const m = onSurf(head, FA(24, sx), 0.9, 0); horn(B, [m.p, add3(m.p, [sx * 0.02, 0.05, 0.05]), add3(m.p, [sx * 0.03, 0.15, 0.04])], 0.034, ICEL, { bone: 'head', n: 4, seg: 6 });
    horn(B, [[sx * R * 0.8, hy + R * 0.62, 0], [sx * R * 1.9, hy + R * 0.7, 0.04], [sx * R * 1.75, hy + R * 1.75, 0.12]], 0.06, ICED, { bone: 'head', n: 7, seg: 7, col2: ICEL });
    for (const [x, l] of [[0.06, 0.24], [0.14, 0.18]]) tuft(B, [sx * x, hy - R * 0.55, R * 1.02 - x * 0.2], [sx * x * 1.3, hy - R * 0.55 - l, R * 1.1], 0.05, 0.04, fur, { bone: 'head', ref: [0, 0, 1], tip: ICE });
  }
  B.orb(R * 0.26, sd, { bone: 'head', pos: [0, hy - R * 0.12, R * 1.18], scale: [1.2, 0.85, 1] }, 9, 6);
  tuft(B, [0, 0.03, 0.02], [0, -0.24, 0.05], 0.1, 0.06, fur, { bone: 'beard', ref: [0, 0, 1], mid: 1.05 }); tuft(B, [0, 0.04, 0.02], [0, -0.24, 0.02], 0.085, 0.045, fur, { bone: 'beard2', ref: [0, 0, 1], mid: 0.9, tip: ICE });
  for (let i = 0; i < 6; i++) { const a = (i / 5) * PI + PI; tuft(B, [Math.cos(a) * R * 0.5, hy + R * 0.75, Math.sin(a) * R * 0.5], [Math.cos(a) * R * 1.3, hy + R * (0.25 + (i % 2) * 0.35), Math.sin(a) * R * 1.4], R * 0.34, R * 0.16, fur, { bone: 'head', ref: [Math.cos(a), 0.4, Math.sin(a)], bend: [0, R * 0.25, 0], tip: SNOWD }); }
  // ---- 얼음 갑옷
  const slab = (bone, x, y, z, w, h, t, rot, c) => A.add(new THREE.BoxGeometry(w, h, t, 2, 2, 1).toNonIndexed(), c, { bone, pos: [x, y, z], rot, order: 'YXZ' });
  const ic = (n) => (n % 3 === 0 ? ICE : n % 3 === 1 ? '#c8f0ff' : '#7cc0e4');
  for (const [Ln, sx] of SIDES) {
    A.orb(0.27, ic(0), { bone: 'arm' + Ln, pos: [sx * 0.05, 0.04, 0], scale: [1.1, 0.88, 1.12] }, 6, 4);
    for (const [z, l] of [[0.05, 0.34], [-0.14, 0.26]]) shard(A, 'arm' + Ln, [sx * 0.16, 0.14, z], [sx * 0.8, 1, z], l, 0.075, ic(2), ICEL);
    A.orb(0.23, ic(1), { bone: 'fore' + Ln, pos: [sx * 0.03, -0.16, 0.01], scale: [1.05, 1.15, 1.08] }, 6, 4);
    A.orb(0.2, ic(2), { bone: 'shin' + Ln, pos: [sx * 0.01, -0.06, 0.04], scale: [1, 1.05, 1] }, 6, 4);
    slab('chest', sx * 0.24, 0.0, 0.33, 0.36, 0.34, 0.14, [-0.1, sx * 0.3, sx * 0.12], ic(sx > 0 ? 0 : 1));
    slab('spine', sx * 0.17, 0.1, 0.32, 0.28, 0.22, 0.12, [0.1, sx * 0.3, -sx * 0.1], ic(sx > 0 ? 2 : 0));
  }
  for (const [x, l] of [[0, 0.24], [0.16, 0.18], [-0.16, 0.18]]) shard(A, 'chest', [x, 0.15, 0.33], [x * 1.6, 0.8, 0.75], l, 0.05, ic(1), ICEL);
  const geometry = B.build(), armor = A.build();
  void rel;
  return { rig, dims: d, geometry, armor, glowGeometry: G.build(), height: yN + hy + R * 1.3, dangles };
}

// ------------------------------------------------------------------ 두 발 무리에 넘기는 설정
export function northBiped(look, defs) {
  const frost = { rim: 0.7, detail: { s: 0.9, a: 0.2, w: 0.25 }, spec: { k: 0.22, p: 24 } }, float = (m) => { const up = m.afterUpdate; let t = Math.random() * 9; m.afterUpdate = (dt) => { up.call(m, dt); t += dt; if (!m.dead) m.bones[0].position.y += 0.12 + Math.sin(t * 2.1) * 0.06; }; };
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
// 서리늑대: 등줄기와 어깨의 얼음 가시, 서린 이빨 빛
export function wolfFrost(B, G, prof, glow) {
  for (const [z, l, bone] of [[0.44, 0.17, 'chest'], [0.3, 0.23, 'chest'], [0.14, 0.2, 'chest'], [-0.02, 0.16, 'body'], [-0.18, 0.13, 'body'], [-0.33, 0.1, 'body']]) { const p = prof(z); shard(B, bone, [0, p.y + p.ry - 0.02, z], [0, 1, -0.75], l, 0.032, '#9ad8f4', ICEL); }
  for (const sx of [1, -1]) { for (const [z, l] of [[0.34, 0.16], [0.24, 0.12]]) shard(B, 'chest', [sx * 0.19, 0.12, z], [sx * 0.9, 0.7, -0.7], l, 0.026, '#9ad8f4', ICEL); G.orb(0.02, glow, { bone: 'chest', pos: [sx * 0.236, 0.02, 0.3], scale: [0.5, 2.6, 1] }, 6, 4); }
}
// 장산범: 온몸을 덮은 비단결 같은 긴 털. 몸통과 다리에서 아래로 흘러내린다
export function jangsanFur(B, rig, prof, H, s) {
  const cols = ['#ffffff', '#e9eef7', '#f6f9fd', '#dbe3ef'];
  let i = 0;
  for (const z of [0.66, 0.54, 0.42, 0.3, 0.18, 0.06, -0.06, -0.18, -0.3, -0.42, -0.54]) for (const sx of [1, -1]) {
    const p = prof(z), bone = z > 0 ? 'chest' : 'body', rx = 0.3 * (1 - Math.max(0, Math.abs(z) - 0.45) * 0.9), l = 0.46 + (i % 3) * 0.06; i++;
    tuft(B, [sx * rx * 0.62, p.y + p.ry * 0.72, z], [sx * (rx + 0.13), p.y - l * 0.86, z - 0.1], 0.1, 0.034, cols[i % 4], { bone, ref: [sx, 0.15, 0], bend: [sx * 0.15, 0.1, 0.02], mid: 1.12, tip: '#d3deec' });
    tuft(B, [sx * rx * 0.95, p.y + p.ry * 0.1, z - 0.05], [sx * (rx + 0.06), p.y - l * 1.02, z - 0.16], 0.09, 0.03, cols[(i + 2) % 4], { bone, ref: [sx, 0, 0], bend: [sx * 0.07, 0.04, 0], mid: 1.1, tip: '#c9d6e8' });
  }
  // 등 가르마에서 뒤로 넘긴 갈기와 목 갈기
  for (const [z, h, bone] of [[0.66, 0.26, 'chest'], [0.5, 0.24, 'chest'], [0.32, 0.2, 'chest'], [0.12, 0.16, 'chest'], [-0.08, 0.13, 'body'], [-0.28, 0.12, 'body']]) { const p = prof(z); for (const x of [-0.07, 0.07]) tuft(B, [x, p.y + p.ry - 0.04, z], [x * 2.2, p.y + p.ry + h * 0.7, z - 0.26], 0.09, 0.035, '#ffffff', { bone, ref: [1, 0, 0], bend: [0, 0.08, 0.05], tip: '#cbd8ea' }); }
  for (const sx of [1, -1]) for (const [y, z, l] of [[0.14, -0.04, 0.4], [0.05, 0.05, 0.42], [-0.05, 0.1, 0.36]]) tuft(B, [sx * 0.18, y, z], [sx * 0.36, y - l, z - 0.06], 0.1, 0.035, cols[Math.round(l * 10) % 4], { bone: 'neck', ref: [sx, 0, 0.3], bend: [sx * 0.08, 0.06, 0], mid: 1.1, tip: '#d3deec' });
  for (const x of [-0.1, 0, 0.1]) tuft(B, [x, -0.14, 0.14], [x * 1.3, -0.62 + Math.abs(x), 0.12], 0.09, 0.035, '#ffffff', { bone: 'neck', ref: [0, 0, 1], bend: [0, 0, 0.07], mid: 1.1, tip: '#d3deec' });
  // 다리 털
  for (const n of ['FL', 'FR', 'BL', 'BR']) { const sx = n[1] === 'L' ? 1 : -1, b = n[0] === 'B';
    for (const [z, y, l] of [[-0.07, -0.02, 0.3], [0.06, -0.06, 0.28], [-0.01, -0.15, 0.27]]) tuft(B, [sx * 0.05, y, z], [sx * 0.13, y - l, z - 0.06], 0.075, 0.03, cols[(l * 100 | 0) % 4], { bone: 'leg' + n, ref: [sx, 0, 0], bend: [sx * 0.05, 0, 0], tip: '#cbd8ea' });
    for (const z of [-0.06, 0.04]) tuft(B, [sx * 0.03, -0.02, z], [sx * 0.08, -(s.legD - s.pawH) + 0.02, z - 0.07], 0.06, 0.026, '#f4f8fd', { bone: 'shin' + n, ref: [sx, 0, -0.4], tip: '#cbd8ea' }); void b; }
}
// 사슴 머리와 얼음 뿔
export function deerHead(B, G, rig, P, s, glow) {
  const hw = rig.world[rig.index.head], E = [0, s.eyesAt[0], s.eyesAt[1]], A = (deg, sx) => (sx > 0 ? 180 - deg : deg) * D2R;
  const surf = B.sweep([[-0.11, 0.02, 0.055, 0.065], [-0.04, 0.025, 0.098, 0.1], [0.05, 0.015, 0.1, 0.1], [0.13, -0.012, 0.08, 0.075], [0.22, -0.04, 0.058, 0.055], [0.3, -0.058, 0.05, 0.046]].map(([z, y, a, b]) => ({ p: [0, y, z], rx: a, rz: b, col: P.body })), { seg: 14, bone: 'head', ref: [0, 1, 0], capStart: 'round', capEnd: 'round', capLen: 0.022 });
  facePaint(B, hw, (x, y, z) => (z > 0.23 ? P.belly : z > 0.06 && y < -0.045 ? P.belly : y > 0.09 ? P.back : null));
  B.orb(0.03, P.nose, { bone: 'head', pos: [0, -0.042, 0.318], scale: [1.25, 0.85, 0.8] }, 8, 6);
  B.sweep([[-0.02, -0.01, 0.036, 0.022], [0.08, -0.018, 0.04, 0.024], [0.19, -0.022, 0.03, 0.019]].map(([z, y, a, b]) => ({ p: [0, y, z], rx: a, rz: b, col: P.belly })), { seg: 9, bone: 'jaw', ref: [0, 1, 0], capStart: 'round', capEnd: 'round' });
  for (const sx of [1, -1]) {
    tuft(B, [sx * 0.07, 0.08, -0.05], [sx * 0.27, 0.13, -0.11], 0.052, 0.02, P.body, { bone: 'head', ref: [0, 0.3, 1], bend: [0, 0.03, 0.01], mid: 1.15, tip: P.back });
    tuft(B, [sx * 0.09, 0.083, -0.036], [sx * 0.235, 0.123, -0.086], 0.032, 0.01, P.earIn, { bone: 'head', ref: [0, 0.3, 1], bend: [0, 0.03, 0.014], cap: false });
    const q = onSurf(surf, A(24, sx), 2.25, 0.002, 0.3);
    addEye(B, G, q.p, q.n, sx, { w: 0.032, h: 0.034, col: P.eyes, pupil: 'round', pupilK: 1.1, pupilCol: '#16243c', rim: '#22304a', roll: 0.2, hi: 1.2, lid: { col: P.lid, y: 1.05, h: 0.75, tilt: 0.2 }, bone: 'eyes', org: E });
    // 가지 뿔: 굵은 줄기 하나에 가지 넷, 끝이 빛난다
    const b0 = [sx * 0.045, 0.11, -0.045], P1 = [sx * 0.2, 0.36, -0.22], P2 = [sx * 0.42, 0.72, -0.14], at = (t) => b0.map((v, i) => (1 - t) * (1 - t) * v + 2 * t * (1 - t) * P1[i] + t * t * P2[i]);
    horn(B, [b0, P1, P2], 0.036, '#7cbce0', { bone: 'head', n: 8, seg: 6, col2: ICEL });
    for (const [t, d, l] of [[0.16, [sx * 0.25, 0.5, 1], 0.2], [0.42, [sx * 0.1, 0.75, 0.8], 0.24], [0.64, [sx * 0.95, 0.75, 0.1], 0.22], [0.82, [-sx * 0.25, 1, 0.45], 0.2]]) { const p = at(t), n = norm3(d); horn(B, [p, add3(add3(p, n, l * 0.55), [0, -0.02, 0]), add3(add3(p, n, l), [0, 0.05, 0])], 0.024, '#8ccbea', { bone: 'head', n: 4, seg: 5, col2: ICEL }); G.orb(0.012, glow, { bone: 'head', pos: add3(add3(p, n, l), [0, 0.05, 0]) }, 6, 4); }
    G.orb(0.016, glow, { bone: 'head', pos: P2 }, 6, 4);
  }
  // 이마의 눈꽃 무늬
  G.orb(0.018, glow, { bone: 'head', pos: [0, 0.103, 0.075], scale: [0.8, 0.5, 1.3] }, 7, 5);
}
// 가슴 털과 등의 서리
export function deerDress(B, nk, prof) {
  const n0 = nk[0];
  for (const [x, y, l] of [[0, 0, 0.26], [0.07, 0.05, 0.2], [-0.07, 0.05, 0.2], [0, 0.12, 0.2]]) tuft(B, [x, n0[0] - 0.1 + y, n0[1] + 0.1 + y * 0.6], [x * 1.5, n0[0] - 0.12 - l + y, n0[1] + 0.12 + y * 0.5], 0.07, 0.035, '#ffffff', { bone: 'chest', ref: [x, 0.2, 1], bend: [0, 0, 0.05], tip: '#d6e4f2' });
  for (const [z, bone] of [[0.3, 'chest'], [0.12, 'chest'], [-0.08, 'body'], [-0.26, 'body']]) { const p = prof(z); B.orb(0.1, SNOW, { bone, pos: [0, p.y + p.ry * 0.93, z], scale: [1.15, 0.28, 1.1] }, 9, 5); }
}
// 두꺼비 머리: 넓게 찢어진 입, 솟은 눈두덩, 혹
export function toadHead(B, G, rig, P, s, glow) {
  const E = [0, s.eyesAt[0], s.eyesAt[1]];
  const surf = B.sweep([[-0.1, 0.0, 0.37, 0.23], [0.02, 0.01, 0.4, 0.235], [0.14, 0.0, 0.38, 0.2], [0.25, -0.02, 0.3, 0.15], [0.32, -0.035, 0.18, 0.09]].map(([z, y, a, b]) => ({ p: [0, y, z], rx: a, rz: b, col: P.body })), { seg: 20, bone: 'head', ref: [0, 1, 0], capStart: 'round', capEnd: 'round', capLen: 0.03 });
  facePaint(B, rig.world[rig.index.head], (x, y, z) => (y < -0.03 && z > -0.02 ? P.belly : y < -0.075 ? P.belly : y > 0.15 ? P.back : null));
  B.band(surf, [[(180 + 14) * D2R, 1.1, 0.0], [(180 + 22) * D2R, 2.0, 0.014], [(180 + 40) * D2R, 3.1, 0.018], [270 * D2R, 3.75, 0.02], [(360 - 40) * D2R, 3.1, 0.018], [(360 - 22) * D2R, 2.0, 0.014], [(360 - 14) * D2R, 1.1, 0]], 0.018, '#3a1c14', { lift: 0.006, sub: 4 });
  B.sweep([[-0.06, -0.02, 0.33, 0.07], [0.08, -0.03, 0.36, 0.085], [0.2, -0.03, 0.29, 0.07], [0.28, -0.025, 0.17, 0.045]].map(([z, y, a, b]) => ({ p: [0, y, z], rx: a, rz: b, col: P.belly })), { seg: 16, bone: 'jaw', ref: [0, 1, 0], capStart: 'round', capEnd: 'round' });
  B.orb(1, '#e0566a', { bone: 'jaw', pos: [0, 0.035, 0.12], scale: [0.2, 0.02, 0.14] }, 10, 5);
  for (const sx of [1, -1]) {
    B.orb(0.125, P.back, { bone: 'head', pos: [sx * 0.2, 0.2, 0.07], scale: [1, 1.0, 1.0] }, 13, 9);
    addEye(B, G, [sx * 0.232, 0.218, 0.168], [sx * 0.5, 0.2, 1], sx, { w: 0.088, h: 0.082, d: 0.05, col: P.eyes, pupil: 'slit', pupilK: 1.7, rim: '#2a1610', roll: 0.12, hi: 1, lid: { col: P.lid, y: 1.15, h: 0.7, tilt: 0.24 }, bone: 'eyes', org: E });
    B.orb(0.014, P.nose, { bone: 'head', pos: [sx * 0.05, 0.035, 0.345] }, 6, 4);
    // 볼의 울음주머니
    B.orb(0.12, P.belly, { bone: 'jaw', pos: [sx * 0.2, -0.05, 0.02], scale: [1, 0.8, 1.05] }, 11, 7);
  }
  for (const [x, y, z, r] of [[0.05, 0.21, 0.0, 0.034], [-0.07, 0.2, 0.05, 0.028], [0, 0.17, 0.13, 0.022]]) { B.orb(r, P.back, { bone: 'head', pos: [x, y, z] }, 7, 5); G.orb(r * 0.5, glow, { bone: 'head', pos: [x, y + r * 0.62, z] }, 6, 4); }
}
// 등의 끓는 혹
export function toadWarts(B, G, prof, glow) {
  const cols = ['#7e4a2a', '#c08a5a', '#98623c'];
  let i = 0;
  for (const [z, bone] of [[0.36, 'chest'], [0.16, 'chest'], [-0.04, 'body'], [-0.24, 'body'], [-0.42, 'body']]) for (const a of [-1.15, -0.62, -0.1, 0.45, 1.0]) {
    const p = prof(z), rx = 0.46 * (1 - Math.max(0, Math.abs(z + 0.02) - 0.2) * 0.9), aa = a + (i % 2) * 0.18, r = 0.036 + ((i * 7) % 5) * 0.011; i++;
    const q = [Math.sin(aa) * rx, p.y + Math.cos(aa) * p.ry, z + ((i * 3) % 4) * 0.025];
    B.orb(r, cols[i % 3], { bone, pos: q, scale: [1, 0.85, 1] }, 8, 6);
    if (i % 3 !== 1) { const n = norm3([Math.sin(aa), Math.cos(aa), 0]); G.orb(r * 0.55, glow, { bone, pos: add3(q, n, r * 0.62), scale: [1, 0.8, 1] }, 6, 4); }
  }
}

// 전설 보물의 방어구와 노리개(shared/relics.js): 흑호 두건, 섬거북 등딱지, 장산범 털신, 동장군 갑옷, 여우구슬, 금닭 볏 투구, 세 발 까마귀 신
//   outfits.js 의 손놀림(h)을 받아 부위별 그리는 법을 돌려준다
import * as THREE from 'three';
import { shade, mix, TAU } from './util.js';
import { headCap } from './hats.js';
import { D2R } from './skull.js';
import { shard, star } from './weaponkit.js';

const PI = Math.PI, SIDES = [['L', 1], ['R', -1]];
const INK = '#120c20', MANE = '#2d2540', MANE2 = '#4a3c6c', VIO = '#b48aff';
const SHELL = ['#3f8f6a', '#357c5e', '#4da07a', '#58ac82'], SHELL_D = '#16463f', AMBER = '#ffcf6a', SEA = '#5affdc';
const ICE = '#5aa4f0', ICE2 = '#e8f6ff', SNOW = '#ffffff', SNOW2 = '#dfeaf8';
const lerp = (a, b, t) => a + (b - a) * t;

export function relicGear(h) {
  const { tile, steps, fur, stripes, decal, ringPath, coatRows, headSurf, headAt, horn, cord, knot, orbC, tasselAt, eachFoot, greave, footOrb, shin, GAP } = h;

  // ---------------------------------------------------------------- 흑호의 머리 두건: 검은 범의 머리 가죽. 줄무늬와 눈에서 보랏빛이 샌다
  const HOOD = 1.29, OFF = [0, 0.014, -0.014];
  const SLASH = [[0.95, 128, 0.28, 139, 0.03], [1.25, 108, 0.62, 118, 0.03], [1.75, 122, 1.15, 146, 0.032], [2.2, 98, 1.7, 112, 0.028], [2.6, 118, 2.15, 140, 0.032], [3.0, 90, 2.5, 104, 0.028], [2.0, 70, 1.72, 90, 0.024]];
  const heukHead = (B, ctx) => {
    const cut = (az) => { const a = Math.abs(az); return a < 1.1 ? 0.42 : a < 1.7 ? lerp(0.42, -0.62, (a - 1.1) / 0.6) : -0.7; };
    headCap(B, ctx, MANE, shade(MANE, -0.05), cut, HOOD, OFF);
    const S = headSurf(ctx, HOOD + 0.005, OFF);
    // 콧등과 눈썹: 밝은 털
    decal(B, S, 0, 118, [{ w: 0.062, h: 0.04, shape: 'round', col: MANE2, edge: INK, lift: 0.006 }, { y: -0.006, w: 0.03, h: 0.018, shape: 'round', col: '#ff9ab8', edge: INK, lift: 0.016 }], { bulge: 0.01 });
    for (const sx of [1, -1]) {
      B.orb(0.058, MANE, { bone: 'head', pos: headAt(ctx, sx * 0.86, 1.06, -0.1), scale: [1, 1.3, 0.55], rot: [0, sx * 0.3, -sx * 0.4] }, 12, 8);
      B.orb(0.034, '#7a4ac0', { bone: 'head', pos: headAt(ctx, sx * 0.88, 1.06, 0.09), scale: [1, 1.3, 0.5], rot: [0, sx * 0.3, -sx * 0.4] }, 10, 7);
      for (let i = 0; i < 3; i++) horn(B, ctx, [[sx * (0.92 + i * 0.07), 1.28 - i * 0.1, -0.12, 0.07], [sx * (1.0 + i * 0.1), 1.56 - i * 0.12, -0.24, 0.045], [sx * (1.02 + i * 0.12), 1.8 - i * 0.16, -0.46, 0.005]], MANE, MANE2, 'head', 6);
      decal(B, S, sx * 0.5, 118.5, [{ w: 0.05, h: 0.03, shape: 'disc', col: '#1a1030', edge: INK, rot: sx * 0.42, lift: 0.006 }]);
      B.cone(0.018, 0.07, 7, '#fffaf0', { bone: 'head', rot: [PI, 0, 0], pos: headAt(ctx, sx * 0.38, 0.3, 1.15) });
      // 뺨에서 뒤로 뻗은 갈기
      for (let i = 0; i < 4; i++) horn(B, ctx, [[sx * 1.14, 0.3 - i * 0.24, 0.12 - i * 0.05, 0.1], [sx * (1.42 - i * 0.02), 0.36 - i * 0.26, -0.22 - i * 0.05, 0.11], [sx * (1.58 - i * 0.07), 0.5 - i * 0.34, -0.72 - i * 0.03, 0.008]], i % 2 ? MANE2 : MANE, i % 2 ? '#6a54a0' : MANE2, 'head', 6);
    }
    for (const x of [-0.18, 0, 0.18]) B.cone(0.01, 0.026, 6, '#fffaf0', { bone: 'head', rot: [PI, 0, 0], pos: headAt(ctx, x, 0.42, 1.21) });
    // 정수리에서 등까지 흐르는 갈기
    for (let i = 0; i < 7; i++) { const a = 0.95 + i * 0.36, y = Math.sin(a), z = Math.cos(a), l = [0.3, 0.42, 0.5, 0.56, 0.6, 0.62, 0.6][i]; horn(B, ctx, [[0, 0.1 + y * 1.18, z * 1.2, 0.13], [0, 0.12 + y * (1.2 + l * 0.6), z * (1.2 + l * 0.6) - 0.1, 0.12], [0, 0.1 + y * (1.2 + l), z * (1.2 + l) - 0.34, 0.008]], i % 2 ? MANE2 : MANE, '#6a54a0', 'head', 6); }
    fur(B, headSurf(ctx, 1.27, [0, 0, -0.014]), [34, 48, 62], MANE2, MANE, { f: true, ref: [98 * D2R, 262 * D2R], w: 0.036, h: 0.085 });
  };
  const heukGlow = (G, ctx) => {
    const S = headSurf(ctx, HOOD + 0.012, OFF);
    for (const s of [1, -1]) {
      stripes(G, S, SLASH.map(([a0, f0, a1, f1, w]) => [s * a0, f0, s * a1, f1, w * 0.62]), VIO, 0.004);
      G.plates(S, [{ a: s * 0.5, f: 118.6, w: 0.032, h: 0.016, shape: 'disc', col: '#f4e8ff', edge: '#c89aff', rot: s * 0.42, lift: 0.012 }], { bulge: 0.004 });
    }
    G.band(S, [[0, 138, 0.003], [0, 147, 0.013], [0, 157, 0.003]], 0.014, VIO, { lift: 0.004 });
  };

  // ---------------------------------------------------------------- 섬거북 등딱지 갑옷: 등에 솔 두 그루가 자란 등딱지, 틈으로 바닷빛이 샌다
  const DOME = { p: [0, -0.03, -0.098], s: [0.186, 0.224, 0.128] };
  const onDome = (u, v, k = 1) => { const z = Math.sqrt(Math.max(0, 1 - u * u - v * v)); return { p: [DOME.p[0] + u * DOME.s[0] * k, DOME.p[1] + v * DOME.s[1] * k, DOME.p[2] - z * DOME.s[2] * k], n: new THREE.Vector3(u / DOME.s[0], v / DOME.s[1], -z / DOME.s[2]).normalize() }; };
  const hexOn = (B, u, v, r, col, k) => {
    const { p, n } = onDome(u, v, 1), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
    for (const [r0, r1, y0, y1, c] of [[r, r * 0.86, -0.02, 0.014, shade(col, -0.1)], [r * 0.74, r * 0.5, 0.012, 0.026, col], [r * 0.34, r * 0.16, 0.024, 0.033, AMBER]]) { const g = new THREE.CylinderGeometry(r1, r0, y1 - y0, 6, 1); g.translate(0, (y0 + y1) / 2, 0); g.rotateY(PI / 6); g.scale(1, 1, k || 1.06); g.applyQuaternion(q); g.translate(...p); B.add(g, c, { bone: 'chest', flat: true }); }
  };
  const HEX = [[0, 0.0, 0.084], ...[0, 1, 2, 3, 4, 5].map((i) => { const a = (i / 6) * TAU + PI / 2; return [Math.cos(a) * 0.66, Math.sin(a) * 0.64, i % 3 ? 0.079 : 0.074]; })];
  const pine = (B, x, y, z, s, lean) => {
    B.tube([x, y, z], [x + lean * 0.02, y + 0.07 * s, z - 0.012], 0.0085 * s, 0.006 * s, 6, '#7a4a30', { bone: 'chest' });
    for (const [dx, dy, r] of [[0, 0.075, 0.042], [lean * 0.016, 0.104, 0.032], [lean * 0.01, 0.128, 0.02]]) B.lathe([[r * s, 0], [r * s * 0.9, 0.012 * s], [r * s * 0.3, 0.032 * s], [0, 0.036 * s]], 9, dy > 0.1 ? '#4fb06a' : '#3a9656', { bone: 'chest', pos: [x + dx + lean * 0.02, y + dy * s, z - 0.012], flat: true });
  };
  const geoBody = (w) => (B, ctx) => {
    const { torso, coat, L } = ctx, heavy = w === 'heavy', robe = w === 'robe', light = w === 'light', yB = L.yW + 0.045, yT = L.yC + (robe ? 0.05 : 0.085), H = yT - yB;
    const col = (i, j) => SHELL[(i * 3 + j) % 4];
    tile(B, torso, steps(yB, yT, 3), { w: 0.07, h: (H / 3) * 1.26, wk: 1.02, shape: 'hex', brick: true, col, edge: SHELL_D, tilt: 0.003, bulge: 0.013, inset: 0.78 });
    B.band(torso, ringPath(torso, yT + 0.016), 0.026, '#e8a03a', { lift: 0.012 });
    if (coat) tile(B, coat, robe ? coatRows(coat, L, 7).slice(0, 2) : coatRows(coat, L, heavy ? 4 : 3).slice(light ? 1 : 0), { f: true, w: 0.076, h: 0.086, wk: 1.02, shape: 'hex', brick: true, col, edge: SHELL_D, skip: robe ? null : GAP, tilt: 0.005, bulge: 0.012, inset: 0.78 });
    // 등딱지
    B.add(new THREE.TorusGeometry(1, 0.075, 7, 26), '#e8a03a', { bone: 'chest', scale: [DOME.s[0] * 1.02, DOME.s[1] * 1.02, 0.17], pos: DOME.p });
    for (const [u, v, r] of HEX) hexOn(B, u, v, r * (robe ? 0.94 : 1), SHELL[(Math.round(u * 9 + v * 5) + 40) % 4]);
    for (let i = 0; i < 14; i++) { const a = ((i + 0.5) / 14) * TAU, c = Math.cos(a), s = Math.sin(a); B.orb(0.026, i % 2 ? '#2f7058' : '#3f8f6a', { bone: 'chest', pos: [c * DOME.s[0] * 0.99, DOME.p[1] + s * DOME.s[1] * 0.99, DOME.p[2] - 0.004], scale: [1, 1, 0.72] }, 7, 5); }
    pine(B, 0.062, 0.128, -0.16, 1.25, 1); pine(B, -0.055, 0.136, -0.15, 0.95, -1);
    for (const [x, y, z] of [[0.02, 0.14, -0.155], [-0.09, 0.11, -0.16], [0.1, 0.1, -0.155]]) B.orb(0.018, '#8fd45a', { bone: 'chest', pos: [x, y, z], scale: [1.3, 0.6, 1] }, 7, 5);
    // 가슴의 물방울 구슬 테
    const cy = torso.atY(yB + H * 0.62);
    decal(B, torso, 90 * D2R, cy, [{ w: 0.105, h: 0.105, shape: 'hex', col: '#e8a03a', edge: '#8a4a18', inset: 0.84, lift: 0.018 }], { bulge: 0.007 });
    // 어깨: 작은 등딱지
    const k = heavy ? 1 : robe ? 0.92 : 0.82;
    for (const [Ln, sx] of SIDES) {
      if (light && Ln === 'R') continue;
      const bone = 'arm' + Ln, r = 0.09 * k;
      B.orb(r, SHELL_D, { bone, pos: [sx * 0.012, 0.004, 0], scale: [1.04, 0.7, 1.12] }, 14, 9);
      B.add(new THREE.TorusGeometry(r, 0.0085, 6, 18), '#e8a03a', { bone, rot: [PI / 2, sx * 0.24, 0], pos: [sx * 0.014, -0.02, 0], scale: [1.05, 1.13, 1] });
      const q = new THREE.Quaternion();
      for (const [a, e, s] of [[0, 90, 1], [0, 34, 0.86], [72, 34, 0.86], [-72, 34, 0.86], [144, 34, 0.7], [-144, 34, 0.7]]) {
        const ce = Math.cos(e * D2R), n = new THREE.Vector3(sx * Math.cos(a * D2R) * ce, Math.sin(e * D2R), Math.sin(a * D2R) * ce);
        q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
        for (const [r0, r1, y0, y1, c] of [[0.037, 0.032, -0.01, 0.009, SHELL[(a + 144) % 4 | 0]], [0.018, 0.008, 0.008, 0.015, AMBER]]) { const g = new THREE.CylinderGeometry(r1 * s * k, r0 * s * k, y1 - y0, 6, 1); g.translate(0, (y0 + y1) / 2, 0); g.applyQuaternion(q); g.translate(sx * 0.012 + n.x * r * 1.03, 0.004 + n.y * r * 0.7, n.z * r * 1.11); B.add(g, c, { bone, flat: true }); }
      }
    }
    if (!robe) for (const [Ln, sx] of SIDES) { const S = ctx.arms[Ln], yW = L.ySh - ctx.d.upperArm - ctx.d.foreArm, a0 = sx > 0 ? 0 : PI; tile(B, S, [yW + 0.11, yW + 0.06], { w: 0.046, h: 0.054, wk: 1, shape: 'hex', brick: true, col, edge: SHELL_D, tilt: 0.004, bulge: 0.008, lift: 0.003, ref: [a0 - 1.25, a0 + 1.25] }); }
  };
  const geoGlow = (G, ctx) => {
    const { torso, L } = ctx;
    G.orb(1, SEA, { bone: 'chest', scale: [DOME.s[0] * 0.965, DOME.s[1] * 0.965, DOME.s[2] * 0.985], pos: DOME.p }, 18, 12);
    const p = torso.point(PI / 2, torso.atY(L.yW + 0.045 + (L.yC + 0.085 - L.yW - 0.045) * 0.6)); G.orb(0.026, SEA, { bone: 'chest', pos: [p.x, p.y - L.yC, p.z + 0.026], scale: [1, 1.15, 0.6] }, 10, 8);
  };

  // ---------------------------------------------------------------- 동장군의 서릿발 갑옷: 흰 털 어깨 위로 얼음 기둥이 솟고, 자락에는 고드름이 줄지어 달렸다
  const frost = (i, j) => mix('#8fc0f0', '#f4fbff', ((i * 5 + j * 3) % 5) * 0.24);
  const SPIKES = [[0.012, 0.0, 0.62, 0.02, 0.26, 0.026], [0.0, 0.052, 0.42, 0.55, 0.19, 0.021], [0.0, -0.052, 0.42, -0.6, 0.21, 0.021], [0.046, 0.026, 1.25, 0.3, 0.145, 0.018], [0.046, -0.03, 1.25, -0.4, 0.155, 0.018], [-0.02, 0.01, 0.1, 0.15, 0.17, 0.018]];
  const dongBody = (w) => (B, ctx) => {
    const { torso, coat, L } = ctx, heavy = w === 'heavy', robe = w === 'robe', light = w === 'light', yB = L.yW + 0.045, yT = L.yC + (robe ? 0.045 : 0.09), H = yT - yB, n = robe ? 3 : 4;
    tile(B, torso, steps(yB, yT, n), { w: 0.05, h: (H / n) * 1.7, wk: 0.98, shape: 'leaf', rot: PI, brick: true, col: frost, edge: '#3f78c0', tilt: 0.01, bulge: 0.012, inset: 0.8 });
    B.band(torso, ringPath(torso, yB + 0.006), 0.022, '#e8c35a', { lift: 0.014 });
    fur(B, torso, robe ? [L.ySh - 0.03, L.ySh + 0.004, L.yN - 0.016] : [yT - 0.004, yT + 0.03, yT + 0.062], SNOW, SNOW2, { h: 0.078 });
    if (coat) {
      if (!robe) tile(B, coat, coatRows(coat, L, heavy ? 4 : 3).slice(1), { f: true, w: 0.062, h: 0.1, wk: 0.98, shape: 'leaf', rot: PI, brick: true, col: frost, edge: '#3f78c0', skip: GAP, tilt: 0.009, bulge: 0.011, inset: 0.8 });
      // 고드름 단
      tile(B, coat, [0.55], { f: true, w: 0.036, h: 0.16, wk: 0.92, shape: 'leaf', rot: PI, col: (i, j) => (j % 2 ? '#d8f0ff' : '#a8d4fa'), edge: '#5aa4f0', tilt: 0.02, bulge: 0.012, inset: 0.72 });
      fur(B, coat, [0.95], SNOW, SNOW2, { f: true, w: 0.04, h: 0.075 });
    }
    // 가슴의 얼음 결정
    const p = torso.point(PI / 2, torso.atY(yB + H * 0.56));
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + PI / 6, x = Math.cos(a), y = Math.sin(a); shard(B, [p.x + x * 0.012, p.y - L.yC + y * 0.012, p.z + 0.018], [x, y, 0.25], i % 3 === 1 ? 0.085 : 0.062, 0.012, ICE, ICE2, { bone: 'chest' }); }
    const k = heavy ? 1.04 : robe ? 0.94 : 0.86;
    for (const [Ln, sx] of SIDES) {
      const bone = 'arm' + Ln, r = 0.084 * k, small = light && Ln === 'R' ? 0.62 : 1;
      B.orb(r * 1.08, '#8fb8ea', { bone, pos: [sx * 0.012, 0.004, 0], scale: [1.02, 0.7, 1.1] }, 10, 7);
      for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 14; i++) { const a = ((i + ring * 0.5) / 14) * TAU; B.cone(0.023, 0.082, 5, (i + ring) % 3 ? SNOW : SNOW2, { bone, rot: [Math.sin(a) * (0.5 + ring * 0.45), 0, -Math.cos(a) * (0.5 + ring * 0.45) + PI], order: 'XYZ', pos: [sx * 0.012 + Math.cos(a) * r * (1 - ring * 0.18), -0.034 + ring * 0.03, Math.sin(a) * r * (1.06 - ring * 0.18)] }); }
      for (const [x, z, dx, dz, l, q] of SPIKES) shard(B, [sx * (0.008 + x * k), 0.024 * k, z * k], [sx * dx, 1, dz], l * k * small, q * k, '#3f8fe8', ICE2, { bone });
      if (!robe) { const S = ctx.arms[Ln], yW = L.ySh - ctx.d.upperArm - ctx.d.foreArm, a0 = sx > 0 ? 0 : PI; fur(B, S, [yW + 0.135, yW + 0.112], SNOW, SNOW2, { w: 0.026, h: 0.055, rot: PI }); tile(B, S, [yW + 0.075, yW + 0.045], { w: 0.034, h: 0.07, wk: 0.98, shape: 'leaf', brick: true, col: frost, edge: '#3f78c0', tilt: 0.006, lift: 0.003, inset: 0.78, ref: [a0 - 1.25, a0 + 1.25] }); }
    }
    // 등 위로 솟은 얼음 부채
    for (const [x, y, dx, l, q] of [[0, 0.12, 0, 0.34, 0.03], [0.05, 0.11, 0.42, 0.28, 0.025], [-0.05, 0.11, -0.42, 0.28, 0.025], [0.09, 0.085, 0.86, 0.21, 0.021], [-0.09, 0.085, -0.86, 0.21, 0.021]]) shard(B, [x, y - 0.02, -0.1], [dx, 1, -0.42], l * (robe ? 0.9 : 1), q, '#3f8fe8', ICE2, { bone: 'chest' });
  };
  const dongGlow = (w) => (G, ctx) => {
    const { torso, L } = ctx, k = w === 'heavy' ? 1.04 : w === 'robe' ? 0.94 : 0.86, p = torso.point(PI / 2, torso.atY(L.yW + 0.045 + (L.yC + (w === 'robe' ? 0.045 : 0.09) - L.yW - 0.045) * 0.56));
    G.orb(0.019, '#e0f6ff', { bone: 'chest', pos: [p.x, p.y - L.yC, p.z + 0.034], scale: [1, 1, 0.7] }, 10, 8);
    for (const [Ln, sx] of SIDES) for (const [x, z, dx, dz, l, q] of SPIKES.slice(0, 3)) { const m = Math.hypot(dx, 1, dz), t = 0.62 * l * k * (w === 'light' && Ln === 'R' ? 0.62 : 1); shard(G, [sx * (0.008 + x * k + (dx / m) * t), 0.024 * k + t / m, z * k + (dz / m) * t], [sx * dx, 1, dz], l * k * 0.42, q * k * 0.86, '#8fd0ff', '#ffffff', { bone: 'arm' + Ln }); }
  };

  // ---------------------------------------------------------------- 장산범의 흰 털신: 발등까지 흘러내린 긴 털, 발끝에는 파르스름한 발톱
  const jangFeet = eachFoot((B, ctx, S, ft, sx, a) => {
    const yk = shin(ctx), y0 = ctx.d.ankle;
    const robe = ctx.s.coatLen > 0.5 || !!ctx.s.skirt;          // 긴 옷 아래에서는 털이 옷자락을 뚫지 않게 짧고 눕게
    for (const [q, h0] of [[0.02, 0.105], [0.07, 0.11], [0.12, 0.11], [0.17, 0.1]]) if (!robe || q > 0.1) fur(B, S, [Math.max(y0 + 0.05, yk - (robe ? q * 1.7 : q * 1.25))], SNOW, '#cfe0f6', { rot: PI, w: 0.03, h: robe ? 0.085 : h0, tilt: robe ? 0.012 : 0.03 });
    B.band(S, ringPath(S, yk + 0.004), 0.018, '#7aa8e0', { lift: 0.016 });
    footOrb(B, 0.055, SNOW, [0, a + 0.042, 0.094], [1.06, 0.8, 1.42], ft);
    for (const x of [-0.036, -0.012, 0.012, 0.036]) { footOrb(B, 0.019, '#f2f7ff', [x, a + 0.026, 0.165 - Math.abs(x) * 0.6], [0.9, 0.9, 1.1], ft); B.cone(0.0075, 0.034, 5, '#5a8ad0', { bone: ft, rot: [PI / 2 + 0.35, 0, 0], pos: [x, a + 0.022, 0.192 - Math.abs(x) * 0.6] }); }
    for (let i = 0; i < 9; i++) { const t = (i / 8 - 0.5) * 2, x = t * 0.05; B.sweep([[0, 0.5], [0.4, 1], [1, 0.05]].map(([q, r]) => ({ p: [x * (1 + q * 0.35), a + 0.084 - Math.abs(t) * 0.02 - q * 0.036, 0.01 + q * 0.1 - Math.abs(t) * 0.03], r: 0.0135 * r, col: mix(SNOW, '#cfe0f6', q) })), { seg: 5, bone: ft, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' }); }
    // 뒤꿈치의 긴 꼬리털
    for (const s of [-1, 0, 1]) B.sweep([[0.05, -0.05, 0.016], [0.07, -0.1, 0.018], [0.06, -0.16, 0.012], [0.085, -0.21, 0.002]].map(([y, z, r], i) => ({ p: [s * (0.018 + i * 0.012), a + y, z], r, col: mix(SNOW, '#b8d2f4', i / 3) })), { seg: 6, bone: ft, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
    void sx;
  });
  const jangGlow = eachFoot((G, ctx, S, ft, sx, a) => {
    for (const x of [-0.036, -0.012, 0.012, 0.036]) G.cone(0.0058, 0.03, 5, '#d8ecff', { bone: ft, rot: [PI / 2 + 0.35, 0, 0], pos: [x, a + 0.024, 0.199 - Math.abs(x) * 0.6] });
    G.band(S, ringPath(S, shin(ctx) + 0.004), 0.007, '#d8ecff', { lift: 0.019 });
  });
  void greave;

  // ---------------------------------------------------------------- 금닭의 볏 투구: 금빛 깃을 겹겹이 이은 투구에 불타는 볏이 서고, 귀 위로 날개깃이 뻗는다
  const COMB = [[1.0, 0.42, 0.75], [0.7, 0.78, 0.46], [0.3, 1.12, 0.14], [-0.16, 1.24, -0.2], [-0.6, 1.08, -0.56], [-0.94, 0.78, -0.94]];
  // 볏의 불꽃 혀: 뿌리에서 넓고 끝이 뒤로 휜다
  const combAt = (z, l, a, t) => [0, 1.0 + 0.2 * (1 - z * z) + Math.cos(a) * l * t, z - 0.06 + Math.sin(a) * l * t - 0.34 * t * t * l];
  const wingAt = (sx, i, q) => { const t = i / 5, L = (1.5 - t * 0.62) * (i ? 1 : 0.92), a = 1.12 - t * 1.02; return [sx * (1.3 + q * 0.2 - i * 0.012), 0.36 - t * 0.34 + Math.sin(a + q * 0.35) * L * q, 0.2 - t * 0.12 - Math.cos(a + q * 0.35) * L * q]; };
  const dakHead = (B, ctx) => {
    const R = ctx.d.headR, o = { bone: 'head' }, cut = (az) => { const a = Math.abs(az); return a < 0.9 ? 0.56 : a < 1.6 ? lerp(0.56, -0.24, (a - 0.9) / 0.7) : -0.34; };
    headCap(B, ctx, '#e2a43a', '#ffd985', cut, 1.25, OFF);
    fur(B, headSurf(ctx, 1.25, OFF), [78, 94, 110], '#f2c05a', '#ecb348', { f: true, ref: [84 * D2R, 276 * D2R], w: 0.05, h: 0.074, jit: 0.05, tilt: 0.006, bulge: 0.003, inset: 0.84, edge: '#d8982e' });
    // 이마의 테: 가운데가 부리처럼 뾰족하게 내려온다
    const S = headSurf(ctx, 1.285, OFF), rim = (w, c, l, e = 0) => B.band(S, Array.from({ length: 21 }, (_, i) => { const t = (i / 20 - 0.5) * 2, q = Math.abs(t); return [t * 86 * D2R, 121 - q * 30 - Math.max(0, 0.22 - q) * 62 + e]; }), w, c, { lift: l, sub: 4 }); rim(0.05, '#b8342a', 0.004, 3); rim(0.024, '#fff0b8', 0.012);
    B.sweep([[0, 0.6], [0.34, 1], [0.72, 0.62], [1, 0.04]].map(([t, q]) => ({ p: headAt(ctx, 0, 0.98 - t * t * 0.5, 1.1 + t * 0.24), rx: 0.13 * q * R, rz: 0.1 * q * R, col: mix('#fff0b8', '#f0962a', t) })), { ...o, seg: 9, ref: [0, 0, 1], capStart: 'round', capEnd: 'round' });
    for (const sx of [1, -1]) {
      // 귀 위의 날개깃 여섯: 흰 뿌리에서 금빛을 지나 붉게 타오른다
      for (let i = 5; i >= 0; i--) B.sweep([[0, 0.45], [0.25, 0.95], [0.6, 1], [0.86, 0.62], [1, 0.06]].map(([q, r]) => ({ p: headAt(ctx, ...wingAt(sx, i, q)), rx: 0.15 * r * R, rz: 0.026 * R, col: q < 0.3 ? '#fff8e4' : mix(i % 2 ? '#ffd76a' : '#ffc04a', '#e23a22', Math.max(0, q - 0.5) * 2) })), { ...o, seg: 7, ref: [sx, 0, 0], capStart: 'round', capEnd: 'round' });
      B.orb(0.2 * R, '#c02a22', { ...o, pos: headAt(ctx, sx * 1.33, 0.32, 0.2), scale: [0.5, 1, 1] }, 14, 10); B.add(new THREE.TorusGeometry(0.2 * R, 0.036 * R, 7, 22), '#fff0b8', { ...o, pos: headAt(ctx, sx * 1.36, 0.32, 0.2), rot: [0, PI / 2, 0] });
    }
    // 볏: 여섯 갈래 불꽃
    for (const [z, l, a] of COMB) B.sweep([[-0.14, 0.24], [0.12, 0.31], [0.42, 0.24], [0.74, 0.13], [1, 0.012]].map(([t, r], j) => ({ p: headAt(ctx, ...combAt(z, l, a, t)), rx: r * R, rz: (0.085 - Math.max(0, t) * 0.055) * R, col: ['#a01422', '#cf1d2a', '#ee3a2c', '#ff7a34', '#ffe08a'][j] })), { ...o, seg: 9, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
    B.sweep([[1.1, 0.06], [0.6, 0.13], [0, 0.15], [-0.6, 0.13], [-1.08, 0.05]].map(([z, r]) => ({ p: headAt(ctx, 0, 0.98 + 0.24 * (1 - z * z), z - 0.05), r: r * R, col: '#fff0b8' })), { ...o, seg: 8, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
  };
  const dakGlow = (G, ctx) => {
    const R = ctx.d.headR, o = { bone: 'head' };
    for (const [z, l, a] of COMB) for (const s of [1, -1]) G.sweep([[0.12, 0.02], [0.4, 0.06], [0.74, 0.034], [0.95, 0.004]].map(([t, r]) => { const p = combAt(z, l, a, t); return { p: headAt(ctx, s * (0.088 - t * 0.055), p[1], p[2]), rx: r * R, rz: r * R * 0.4, col: mix('#ff8a3c', '#fff0a8', t) }; }), { ...o, seg: 5, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
    for (const s of [1, -1]) { G.orb(0.11 * R, '#ffe08a', { ...o, pos: headAt(ctx, s * 1.41, 0.32, 0.2), scale: [0.5, 1, 1] }, 11, 8); for (let i = 0; i < 6; i++) { const p = wingAt(s, i, 0.98); G.orb(0.034 * R, '#fff0a8', { ...o, pos: headAt(ctx, ...p) }, 6, 5); } }
    G.orb(0.07 * R, '#fff6cc', { ...o, pos: headAt(ctx, 0, 0.98, 1.2), scale: [1, 1.2, 0.7] }, 9, 7);
  };

  // ---------------------------------------------------------------- 세 발 까마귀 신: 검은 깃을 두른 신. 금빛 발톱이 셋이고 복사뼈에 작은 해가 걸렸다
  const CROW = '#262238', CROW2 = '#4c4676', RAY = 10;
  const samFeet = eachFoot((B, ctx, S, ft, sx, a) => {
    const yk = shin(ctx), y0 = ctx.d.ankle, robe = ctx.s.coatLen > 0.5 || !!ctx.s.skirt;
    for (const q of [0.03, 0.08, 0.13, 0.18]) if (!robe || q > 0.1) fur(B, S, [Math.max(y0 + 0.045, yk - (robe ? q * 1.7 : q * 1.2))], CROW, CROW2, { rot: PI, w: 0.034, h: robe ? 0.08 : 0.1, tilt: robe ? 0.012 : 0.022 });
    B.band(S, ringPath(S, yk + 0.004), 0.019, '#e8a42c', { lift: 0.014 });
    footOrb(B, 0.053, CROW, [0, a + 0.042, 0.09], [1.04, 0.8, 1.44], ft);
    for (let i = 0; i < 7; i++) { const t = (i / 6 - 0.5) * 2; B.sweep([[0, 0.5], [0.4, 1], [1, 0.05]].map(([q, r]) => ({ p: [t * 0.046 * (1 + q * 0.3), a + 0.084 - Math.abs(t) * 0.02 - q * 0.032, 0.0 + q * 0.105 - Math.abs(t) * 0.03], rx: 0.015 * r, rz: 0.005, col: mix(CROW2, CROW, q) })), { seg: 5, bone: ft, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' }); }
    // 금빛 발톱 셋
    for (const x of [-0.036, 0, 0.036]) B.sweep([[0.12, 0.04, 0.017], [0.17, 0.05, 0.018], [0.215, 0.034, 0.012], [0.246, 0.004, 0.002]].map(([z, y, r]) => ({ p: [x * (1 + (z - 0.12) * 3.4), a + y, z - Math.abs(x) * 0.5], r, col: mix('#c87a1c', '#ffe08a', (z - 0.12) * 8) })), { seg: 8, bone: ft, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
    // 복사뼈의 해와 뒤로 뻗은 깃
    B.add(new THREE.TorusGeometry(0.031, 0.0065, 7, 20), '#ffc24a', { bone: ft, pos: [sx * 0.06, a + 0.098, -0.004], rot: [0, PI / 2, 0] });
    for (let i = 0; i < 4; i++) { const t = i / 3; B.sweep([[0, 0.5], [0.35, 1], [0.75, 0.7], [1, 0.04]].map(([q, r]) => ({ p: [sx * (0.052 + q * 0.036), a + 0.09 - t * 0.03 + Math.sin(1.0 - t * 0.7) * 0.17 * q, -0.03 - Math.cos(1.0 - t * 0.7) * 0.17 * q], rx: 0.021 * r, rz: 0.0045, col: mix(i % 2 ? CROW2 : CROW, '#e0541c', Math.max(0, q - 0.55) * 1.8) })), { seg: 6, bone: ft, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' }); }
  });
  const samGlow = eachFoot((G, ctx, S, ft, sx, a) => {
    G.orb(0.024, '#ffd45a', { bone: ft, pos: [sx * 0.063, a + 0.098, -0.004], scale: [0.5, 1, 1] }, 12, 9);
    for (let i = 0; i < RAY; i++) { const q = (i / RAY) * TAU; G.cone(0.0055, i % 2 ? 0.02 : 0.03, 5, '#ff9a34', { bone: ft, pos: [sx * 0.063, a + 0.098 + Math.cos(q) * 0.05, -0.004 + Math.sin(q) * 0.05], rot: [q, 0, 0] }); }
    G.band(S, ringPath(S, shin(ctx) + 0.004), 0.007, '#ffe08a', { lift: 0.017 });
    for (const x of [-0.036, 0, 0.036]) G.orb(0.0055, '#fff0b0', { bone: ft, pos: [x * 1.38, a + 0.052, 0.19 - Math.abs(x) * 0.5] }, 6, 5);
  });

  // ---------------------------------------------------------------- 여우구슬 노리개: 아홉 갈래 꼬리가 감싼 분홍빛 구슬
  const foxAcc = (B) => {
    cord(B, 0, -0.024, '#ff6ab8'); knot(B, -0.012, '#ff6ab8', 1.4);
    for (let i = 0; i < 9; i++) {
      const t = (i - 4) / 4, a = -PI / 2 + t * 1.5, c = Math.cos(a), s = Math.sin(a), l = 0.082 * (1 - Math.abs(t) * 0.18);
      B.sweep([[0.12, 0.35], [0.45, 1], [0.78, 0.9], [1, 0.06]].map(([q, r]) => ({ p: [c * l * q * 1.02 + Math.sin(q * 3) * t * 0.012, -0.066 + s * l * q, 0.006 + Math.abs(t) * -0.004], rx: 0.007 * r, rz: 0.0145 * r, col: q > 0.7 ? '#ff9ad0' : '#fff4fa' })), { seg: 6, bone: 'charm', ref: [0, 0, 1], capStart: 'round', capEnd: 'round' });
    }
    B.add(new THREE.TorusGeometry(0.031, 0.005, 7, 22), '#f3cf6a', { bone: 'charm', pos: [0, -0.066, 0.018] });
    for (const sx of [1, -1]) B.cone(0.011, 0.028, 4, '#f3cf6a', { bone: 'charm', pos: [sx * 0.02, -0.032, 0.018], rot: [0, 0, -sx * 0.42] });
    tasselAt(B, 0, -0.152, '#ff6ab8', 0.08); orbC(B, 0.008, '#ffffff', -0.008, -0.058, [1, 1, 0.6], 0.04);
  };
  const foxGlow = (G) => { G.orb(0.026, '#ff9ad8', { bone: 'charm', pos: [0, -0.066, 0.022] }, 12, 9); star(G, [0, -0.066, 0.047], 0.02, '#fff0fa', 'z', { bone: 'charm' }); };

  // 옷감: 섬거북 = 바닷빛 옷, 동장군 = 눈빛 옷
  const CLOTH = {
    geo: { coat: '#1f7a72', coat2: '#17625e', pants: '#f0ead2', trim: '#ffcf6a', hem: '#ffcf6a', sash: '#e8743a', bracer: '#2f7058', bracerTrim: '#e8a03a' },
    dong: { coat: '#a8cdf4', coat2: '#86b2e6', pants: '#eef5fc', trim: '#ffffff', hem: '#ffffff', sash: '#2a4a8a', bracer: '#5f94d8', bracerTrim: '#ffffff' },
  };
  const DARK = { geo: { coat: '#175a56', coat2: '#124844', pants: '#153c3a' }, dong: { coat: '#6f9ed8', coat2: '#5684c0', pants: '#25406c' } };       // 자객
  return {
    head: { heuk: { fn: heukHead, glow: heukGlow }, dak: { fn: dakHead, glow: dakGlow } },
    feet: { jang: { set: { boots: '#e8f0fa', bootTop: 0.31, sole: '#7aa8e0' }, fn: jangFeet, glow: jangGlow }, sam: { set: { boots: '#2a2640', bootTop: 0.31, sole: '#c87a1c' }, fn: samFeet, glow: samGlow } },
    acc: { fox: { fn: foxAcc, glow: foxGlow } },
    body: {
      geo: (s, w) => { Object.assign(s, CLOTH.geo, w === 'light' ? DARK.geo : null, { cuff: w === 'robe' ? '#e8a03a' : null, collar: w === 'robe' ? true : 'short' }); if (w === 'heavy') s.coatLen = 0.34; s.extras.push(geoBody(w)); s.glow.push(geoGlow); },
      dong: (s, w) => { Object.assign(s, CLOTH.dong, w === 'light' ? DARK.dong : null, { cuff: w === 'robe' ? '#ffffff' : null, collar: w === 'robe' ? true : 'short' }); if (w === 'heavy') s.coatLen = 0.36; s.extras.push(dongBody(w)); s.glow.push(dongGlow(w)); },
    },
  };
}

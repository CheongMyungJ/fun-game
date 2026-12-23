// 바람벌의 몬스터: 허재비와 수살귀(두 발), 회오리매(날개), 탑게(여섯 다리)
// 두 발은 monster.js 의 뼈대와 동작을 쓰고, 매와 게는 여기서 뼈대와 움직임까지 따로 갖춘다
import * as THREE from 'three';
import { mix } from './util.js';
import { shade, SIDES } from './monster.js';
import { Flesh, stroke, sm as sst } from './flesh.js';
import { man, manFine, face, eyesOn, kit, drape, ragged, isHead, isTrunk, ring, handClaws, toeNails } from './folk.js';



const TAU = Math.PI * 2, PI = Math.PI, lerp = (a, b, t) => a + (b - a) * t, cl = (v, a, b) => (v < a ? a : v > b ? b : v), mixL = (a, b, t) => [a, b, cl(t, 0, 1)];

// 지푸라기 한 올: a 에서 b 로, 가운데가 bend 만큼 처진다(본 기준 좌표)
function straw(B, bone, a, b, r, col, bend = [0, 0, 0]) {
  const m = a.map((v, i) => (v + b[i]) / 2 + bend[i]);
  B.sweep([{ p: a, r, col }, { p: m, r: r * 0.9, col }, { p: b, r: r * 0.25, col: mix(col, '#fff0b8', 0.35) }], { seg: 4, bone, capStart: 'flat' });
}

// ------------------------------------------------------------------ 허재비: 외다리로 뛰는 허수아비 귀신
function buildStraw(look) {
  const st = look.skin, stD = '#a87f34', stL = '#f4dc92', cloth = look.cloth, cD = shade(cloth, -0.12), cL = shade(cloth, 0.12), glow = look.glow, sack = '#d8bf8a', sackD = '#a88a58', H = { bone: 'head' };
  const K = kit({ thigh: 0.34, shin: 0.36, ankle: 0.06, hipW: 0.05, legDrop: 0.03, spineY: 0.15, chestY: 0.23, shoulderY: 0.12, shoulderW: 0.185, neckY: 0.21, upperArm: 0.34, foreArm: 0.33, headR: 0.19 },
    ({ d }) => [['skA', 'hips', 0, -0.2, 0], ['ropeA', 'hips', 0.14, 0.05, 0.13], ['ropeB', 'ropeA', 0, -0.16, 0], ['slvL', 'foreL', 0, -d.foreArm * 0.45, 0], ['slvR', 'foreR', 0, -d.foreArm * 0.45, 0]],
    () => [{ name: 'skA', rest: [0, -1, 0], grav: 0.8, hold: 1, drag: 0.09, k: 60, damp: 5, max: 0.6, sway: 0.06 }, { name: 'ropeA', rest: [0.1, -1, 0.15], grav: 1, hold: 0.3, drag: 0.1, k: 55, damp: 5, max: 1.1 }, { name: 'ropeB', rest: [0, -1, 0], grav: 1, hold: 0.2, drag: 0.12, k: 50, damp: 5, max: 1.2 },
      ...SIDES.map(([n]) => ({ name: 'slv' + n, rest: [0, -1, -0.1], grav: 1.1, hold: 0.2, drag: 0.12, k: 45, damp: 5, max: 1.4 }))]);
  const { d, R, L, h, rig, B, G, at, hy: HY } = K, { yH, yW, yC, ySh, yN } = L;
  // 몸통: 저고리를 껴입은 짚단
  const F = new Flesh(rig, { sym: false, k: 0.05, ao: 0.5 });
  F.ball([0, yW - 0.03, 0], [0.15, 0.16, 0.125], { bone: 'hips' }); F.ball([0, yC - 0.06, 0.005], [0.145, 0.18, 0.12], { bone: 'spine', k: 0.07 }); F.ball([0, ySh - 0.06, 0], [0.19, 0.14, 0.12], { bone: 'chest', k: 0.07 }); F.limb([0, ySh, 0], [0, yN + 0.05, 0.01], 0.07, 0.06, { ...H, k: 0.03 });
  for (const s of [1, -1]) F.ball([s * d.shoulderW * 0.92, ySh, 0], [0.085, 0.08, 0.085], { bone: 'chest', k: 0.05 });
  // 머리: 짚을 채워 묶은 자루. 울퉁불퉁하고 정수리가 비뚜름하다
  F.ball(h(0, 0.02, 0), [R * 0.98, R * 1.04, R * 0.98], { ...H, k: 0.02 }); F.ball(h(0.28, 0.5, -0.2), [R * 0.6, R * 0.5, R * 0.62], { ...H, k: 0.08 }); F.ball(h(-0.42, -0.35, 0.3), [R * 0.52, R * 0.5, R * 0.52], { ...H, k: 0.08 }); F.ball(h(0.4, -0.4, 0.22), [R * 0.5, R * 0.46, R * 0.5], { ...H, k: 0.08 });
  F.ball(h(0.36, 0.1, 0.98), [R * 0.24, R * 0.2, R * 0.16], { ...H, k: 0.035, cut: 1 }); F.ball(h(-0.36, 0.14, 0.98), [R * 0.28, R * 0.24, R * 0.16], { ...H, k: 0.035, cut: 1 });
  F.limb(h(-0.56, -0.36, 0.86), h(0.56, -0.3, 0.86), R * 0.1, R * 0.08, { ...H, k: 0.02, cut: 1 });
  const weave = (x, y, z) => 0.5 + 0.5 * Math.sin(y * 150) * Math.sin(Math.atan2(x, z) * 26);
  F.paint((x, y, z, nx, ny, nz) => (y > yN - 0.01 ? mixL(sack, sackD, 0.3 * weave(x, y, z) + 0.45 * sst(0.1, -0.8, (y - HY) / R) + (nz < 0 ? 0.15 : 0)) : y > ySh + 0.03 ? stD : mixL(cloth, cD, 0.6 * sst(0.2, -0.6, ny) + 0.25 * (Math.sin(x * 40 + y * 22) > 0.7))));
  F.mark((x, y, z) => (y < yN || z < 0 ? 1 : Math.min(Math.hypot((x / R - 0.36) / 0.25, ((y - HY) / R - 0.1) / 0.2), Math.hypot((x / R + 0.36) / 0.29, ((y - HY) / R - 0.14) / 0.24)) - 1), '#1c1210');
  F.mark((x, y, z) => { const u = x / R, v = (y - HY) / R; return y < yN || z < 0 ? 1 : Math.abs(v + 0.33 - u * 0.05 + u * u * -0.22) - 0.075 * Math.sqrt(Math.max(0, 1 - Math.pow(u / 0.66, 2))) + (Math.abs(u) > 0.66 ? 1 : 0); }, '#1c1210');
  F.mesh(B, { cell: 0.034, fine: [{ box: [h(-1.1, -0.9, -0.2), h(1.1, 0.8, 1.25)], cell: R * 0.09 }] });
  const HF = F.part(isHead), TF = F.part(isTrunk);
  // 구멍 속에서 타는 눈, 입을 꿰맨 실
  for (const [x, y, r] of [[0.36, 0.1, 0.12], [-0.36, 0.14, 0.145]]) { G.orb(R * r, look.eyes, { bone: 'head', pos: at('head', h(x, y, 0.86)) }, 12, 9); G.orb(R * r * 0.5, '#fff2c0', { bone: 'head', pos: at('head', h(x, y, 0.86 + r * 0.7)) }, 8, 6); }
  for (let i = 0; i < 7; i++) { const x = -0.5 + i * 0.167, y = -0.33 + x * 0.05 - x * x * -0.22; stroke(B, HF, [[h(0, y + 0.17, 0.1), [x * 1.05 + (i % 2 ? 0.05 : -0.04), 0, 1]], [h(0, y - 0.17, 0.1), [x * 1.05 + (i % 2 ? -0.05 : 0.04), 0, 1]]], R * 0.03, '#5a3a24', { n: 4, lift: 0.012, fat: 1 }); }
  { for (const [x, y, w, r, c] of [[0.52, 0.42, 0.34, 0.2, '#8a5a6e'], [-0.62, -0.12, 0.28, -0.3, '#6d7a4e']]) { const e = HF.hit(h(x, y, 0.1), [x * 0.7, 0, 1]); B.box(R * w, R * w * 0.9, 0.012, c, { bone: 'head', pos: at('head', e.p), rot: [-Math.asin(e.n[1]), Math.atan2(e.n[0], e.n[2]), r], order: 'YXZ' }); } }
  // 목을 동여맨 새끼줄과 삐져나온 짚 깃
  ring(B, [0, yN - 0.0, 0.005], 0.072, 0.072, 0.018, 0.012, '#7a5a30', { head: 0.6, chest: 0.4 }, { seg: 14 });
  for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU, l = 0.13 + (i % 3) * 0.035; straw(B, 'chest', at('chest', [Math.cos(a) * 0.065, yN - 0.01, Math.sin(a) * 0.065]), at('chest', [Math.cos(a) * (0.09 + l * 0.75), yN - 0.05 - l * 0.45, Math.sin(a) * (0.07 + l * 0.7)]), 0.011, i % 3 ? st : stL, [0, 0.03, 0]); }
  // 저고리: 흰 깃, 해진 자락, 헝겊을 덧댄 자리
  for (const [s, y1] of [[-1, yC - 0.02], [1, yW + 0.05]]) stroke(B, TF, [[[0, ySh + 0.05, -0.01], [s * 0.75, 0.3, 0.7]], [[0, ySh - 0.03, 0], [s * 0.4, 0, 1]], [[0, y1, 0], [-s * 0.28, 0, 1]]], 0.024, s > 0 ? '#efe4c8' : '#cbbd9c', { fat: 1, n: 12, lift: s > 0 ? 0.013 : 0.008 });
  { const q = TF.hit([0, yC - 0.06, 0], [-0.7, 0, 1]); B.box(0.1, 0.09, 0.012, '#a8744a', { bone: 'spine', pos: at('spine', q.p), rot: [0, Math.atan2(q.n[0], q.n[2]), 0.25], order: 'YXZ' }); for (const [x, y] of [[-0.05, 0.03], [0.05, -0.02], [0.0, 0.05], [0.0, -0.048]]) B.box(0.008, 0.03, 0.006, '#f0e4c4', { bone: 'spine', pos: at('spine', [q.p[0] + x * 0.9, q.p[1] + y, q.p[2] + 0.01 - x * 0.4]), rot: [0, -0.4, x * 20] }); }
  const top = yW - 0.01, skW = (x, y) => { const t = sst(top - 0.05, top - 0.4, y); return { hips: 1 - t, skA: t }; };
  drape(B, { top, len: 0.24, r0: [0.156, 0.132], r1: [0.25, 0.22], n: 46, m: 5, pow: 0.75, pleat: [9, 0.05], hem: ragged(11, 0.12, 2), skin: skW, col: (t, a) => (t > 0.9 ? cD : Math.sin(a * 5 + t * 9) > 0.93 ? cL : mixL(cloth, cD, t * 0.5)) });
  ring(B, [0, top + 0.0, 0], 0.162, 0.138, 0.028, 0.012, '#8a6a3a', { hips: 0.7, spine: 0.3 }, { seg: 22 });
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; B.orb(0.02, i % 2 ? '#a88448' : '#6a4e28', { bone: 'hips', pos: at('hips', [Math.cos(a) * 0.17, top + 0.004, Math.sin(a) * 0.146]), scale: [1, 1.5, 1], rot: [0, 0, 0.5] }, 6, 5); }
  B.tube([0, 0, 0], [0, -0.16, 0], 0.014, 0.013, 6, '#8a6a3a', { bone: 'ropeA' }); B.tube([0, 0, 0], [0, -0.13, 0], 0.013, 0.012, 6, '#8a6a3a', { bone: 'ropeB' }); for (let i = 0; i < 5; i++) straw(B, 'ropeB', [0, -0.12, 0], [Math.cos(i * 1.3) * 0.04, -0.21, Math.sin(i * 1.3) * 0.04], 0.007, stL);
  // 짚 치마 두 겹
  for (const [n, y0, r0, l, dr] of [[26, top - 0.12, 0.17, 0.42, 0.1], [22, top - 0.05, 0.12, 0.58, 0.05]]) for (let i = 0; i < n; i++) { const a = (i / n) * TAU + y0 * 9, k = l * (0.8 + 0.3 * Math.abs(Math.sin(i * 7.1))), p = [Math.cos(a) * r0, y0, Math.sin(a) * r0 * 0.88], q = [Math.cos(a) * (r0 + dr), y0 - k, Math.sin(a) * (r0 + dr) * 0.9]; straw(B, 'skA', at('skA', p), at('skA', q), 0.019, [st, stL, stD, st][i % 4], [Math.cos(a) * 0.03, 0, Math.sin(a) * 0.03]); }
  // 외다리 장대: 끝에 흙 묻은 짚신 한 짝
  B.tube(at('hips', [0, yH - 0.05, 0]), at('hips', [0.0, 0.1, 0.0]), 0.044, 0.036, 8, '#7a5636', { bone: 'hips', color2: '#9a7248' }); B.orb(0.1, '#a8803c', { bone: 'hips', pos: at('hips', [0, 0.05, 0.04]), scale: [0.72, 0.5, 1.35], color2: '#d4b060' }, 12, 7); for (const y of [0.12, 0.16]) ring(B, [0, y, 0], 0.036, 0.036, 0.012, 0.012, '#c8a552', { hips: 1 }, { seg: 10 });
  // 팔: 통 넓은 소매 밖으로 짚 손가락이 길다
  for (const [Ln, s] of SIDES) {
    const x = s * d.shoulderW, yE = ySh - d.upperArm, yR = yE - d.foreArm, sw = (px, y) => { const a = sst(yE + 0.07, yE - 0.07, y), b = sst(yR + 0.22, yR + 0.02, y); return { ['arm' + Ln]: 1 - a, ['fore' + Ln]: a * (1 - b), ['slv' + Ln]: a * b }; };
    drape(B, { x0: x, top: ySh + 0.05, len: ySh + 0.05 - yR - 0.03, r0: [0.06, 0.07], r1: [0.1, 0.12], n: 22, m: 12, pow: 1.3, pleat: [5, 0.05], hem: ragged(8, 0.1, s + 3), skin: sw, col: (t, a) => (t > 0.93 ? cD : Math.sin(a * 3 + t * 13) > 0.94 ? '#a8744a' : mixL(cloth, cD, t * 0.55)) });
    B.sweep([[yE + 0.02, 0.036], [yE - 0.15, 0.034], [yR, 0.03]].map(([y, r]) => ({ p: at('fore' + Ln, [x, y, 0]), r, col: '#8a6440' })), { seg: 7, bone: 'fore' + Ln });
    for (let i = 0; i < 5; i++) { const z = (i - 2) * 0.03, l = i === 0 ? 0.15 : 0.24 + (i % 2) * 0.03, o = i === 0 ? -0.09 : 0; const p0 = [0, 0.02, z * 0.7], p1 = [-s * 0.02 + s * 0.02 * i, -l * 0.55, z * 1.7 + o * 0.6 + 0.01], p2 = [-s * 0.07, -l, z * 1.9 + o + 0.03]; for (const [q, c] of [[0, st], [0.012, stL], [-0.012, stD]]) B.sweep([p0, p1, p2].map((p, k) => ({ p: [p[0] + q, p[1], p[2] + q * 0.6], r: [0.016, 0.014, 0.004][k], col: k === 2 ? stL : c })), { seg: 5, bone: 'hand' + Ln, capStart: 'flat' }); }
    ring(B, [x, yR + 0.015, 0], 0.036, 0.036, 0.014, 0.012, '#7a5a30', { ['hand' + Ln]: 1 }, { seg: 10 });
  }
  // 녹슨 낫
  { const b = 'handR', y = -0.08; B.sweep([[-0.22, 0.02], [-0.16, 0.026], [0.62, 0.021], [0.66, 0.026]].map(([z, r]) => ({ p: [0, y, z], r, col: '#6a4630' })), { seg: 7, bone: b, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' });
    for (const z of [0.54, 0.58, 0.62]) B.sweep([{ p: [0, y, z - 0.012], r: 0.029, col: '#c8a552' }, { p: [0, y, z + 0.012], r: 0.029 }], { seg: 8, bone: b, ref: [0, 1, 0], capStart: 'flat', capEnd: 'flat' });
    const N = 12; B.sweep(Array.from({ length: N + 1 }, (_, i) => { const t = i / N, a = lerp(0.15, 2.55, t), r = 0.26, w = 0.052 * Math.pow(1 - t, 0.55) + 0.003; return { p: [0, y - 0.02 - r * 1.25 + r * 1.25 * Math.cos(a) * 1, 0.62 + r * Math.sin(a) * 1.12], rx: 0.009, rz: w, col: t < 0.12 ? '#5a4a44' : mix('#8f949c', '#e4eaf0', 0.4 + 0.5 * Math.sin(t * 9) ** 2) }; }), { seg: 8, bone: b, ref: [0, 0.4, 1], capEnd: 'round' }); }
  // 삿갓: 가장자리가 뜯긴 짚 고깔
  const hat = (t0, len, r1, hem, col) => drape(B, { top: t0, len, r0: [0.012, 0.012], r1: [r1, r1], z0: -0.012, z1: -0.012, n: 44, m: 6, pow: 0.92, sq: 2, pleat: [22, 0.012], hem, skin: () => ({ head: 1 }), col });
  hat(HY + R * 1.95, R * 1.42, R * 2.35, ragged(17, 0.05, 5), (t, a) => mixL(Math.sin(a * 22) > 0.2 ? '#b89048' : '#cda660', '#80602c', 0.5 * (Math.sin(t * 34) > 0.55) + (t > 0.93 ? 0.4 : 0)));
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + 0.2; straw(B, 'head', at('head', [Math.cos(a) * R * 2.05, HY + R * 0.72, Math.sin(a) * R * 2.05]), at('head', [Math.cos(a) * R * (2.5 + (i % 3) * 0.1), HY + R * (0.36 + (i % 2) * 0.1), Math.sin(a) * R * 2.5]), 0.008, i % 2 ? stL : st); }
  // 챙에 앉은 까마귀
  { const c = h(0.95, 1.36, -0.25), b = 'head', p = (x, y, z) => at(b, [c[0] + x, c[1] + y, c[2] + z]), bk = '#1e2230', bl = '#39415c';
    B.orb(0.062, bk, { bone: b, pos: p(0, 0.075, 0), scale: [0.86, 0.95, 1.4], rot: [-0.35, 0, 0], color2: bl }, 12, 9); B.orb(0.043, bk, { bone: b, pos: p(0.005, 0.15, 0.065), color2: bl }, 12, 9); B.cone(0.017, 0.07, 6, '#6a6458', { bone: b, pos: p(0.008, 0.143, 0.13), rot: [PI / 2 + 0.15, 0, 0] });
    for (const s of [1, -1]) { B.sweep([[0.02, 0.1, 0.03, 0.022], [0.05, 0.075, -0.03, 0.04], [0.045, 0.04, -0.1, 0.028], [0.03, 0.02, -0.16, 0.005]].map(([x, y, z, r]) => ({ p: p(s * x, y, z), rx: 0.012, rz: r, col: bl })), { seg: 7, bone: b, ref: [s, 0.4, 0] }); G.orb(0.0095, '#ffd24a', { bone: b, pos: p(s * 0.03, 0.16, 0.093) }, 7, 5); B.tube(p(s * 0.022, 0.03, 0.01), p(s * 0.024, -0.03, 0.02), 0.006, 0.006, 4, '#5a5048', { bone: b }); }
    B.sweep([[-0.06, 0.05, 0.022], [-0.13, 0.02, 0.034], [-0.19, 0.0, 0.03]].map(([z, y, r]) => ({ p: p(0, y, z), rx: r, rz: 0.008, col: bk })), { seg: 7, bone: b, ref: [0, 1, 0], capEnd: 'flat' }); }
  const geometry = B.build();
  return { rig, dims: d, geometry, glowGeometry: G.build(), height: geometry.boundingBox.max.y, dangles: K.dangles };
}

// ------------------------------------------------------------------ 수살귀: 배와 함께 가라앉은 뱃사람
function buildDrowned(look) {
  const skin = look.skin, skD = '#4f7480', skL = '#b4d4c8', cloth = look.cloth, cD = shade(cloth, -0.1), cL = shade(cloth, 0.1), hair = '#13201f', hairL = '#27433e', glow = look.glow, weed = '#3f6a42', weedL = '#7a9a4e', H = { bone: 'head' };
  const K = kit({ thigh: 0.33, shin: 0.34, ankle: 0.06, hipW: 0.12, legDrop: 0.04, spineY: 0.14, chestY: 0.24, shoulderY: 0.13, shoulderW: 0.27, neckY: 0.19, upperArm: 0.31, foreArm: 0.31, headR: 0.185 },
    ({ rel, h }) => [['hairA', 'head', ...rel(h(0, 0.0, -0.8))], ['hairB', 'hairA', 0, -0.24, -0.04], ['lockL', 'head', ...rel(h(0.75, 0.3, 0.4))], ['lockR', 'head', ...rel(h(-0.75, 0.3, 0.4))], ['netA', 'chest', -0.2, 0.08, -0.14], ['netB', 'netA', 0, -0.24, -0.03]],
    () => [{ name: 'hairA', rest: [0, -1, -0.15], grav: 1.1, hold: 0.5, drag: 0.09, k: 45, damp: 6, max: 1, limit: (q) => { if (q.z > -0.06) q.z = -0.06; } }, { name: 'hairB', rest: [0, -1, 0], grav: 1.1, hold: 0.3, drag: 0.11, k: 42, damp: 6, max: 1 }, ...SIDES.map(([n, s]) => ({ name: 'lock' + n, rest: [s * 0.05, -1, 0.05], grav: 1.1, hold: 0.7, drag: 0.08, k: 50, damp: 6, max: 0.7 })),
      { name: 'netA', rest: [0, -1, -0.12], grav: 1.1, hold: 0.5, drag: 0.08, k: 46, damp: 6, max: 0.9, limit: (q) => { if (q.z > -0.05) q.z = -0.05; } }, { name: 'netB', rest: [0, -1, 0], grav: 1.1, hold: 0.3, drag: 0.1, k: 44, damp: 6, max: 1 }]);
  const { d, R, L, h, rig, B, G, at, hy: HY, c } = K, { yH, yW, yC, ySh, yN } = L;
  const v = { hip: [0.165, 0.135], belly: [0.185, 0.165, 0.02], chest: [0.235, 0.165], neck: 0.075, arm: [0.088, 0.074, 0.056, 0.074, 0.05], fist: 0.066, leg: [0.095, 0.085, 0.066, 0.072, 0.05], foot: [0.068, 0.045, 0.14] };
  const F = new Flesh(rig, { sym: true, k: 0.05, ao: 0.5 });
  man(F, c, v, { mus: 0.6, hands: ['claw', 'fist'] }); face(F, h, R, { gaunt: 0.7, jaw: 1, nose: 0.9, brow: 1.3, mouth: false });
  F.ball(h(0, -0.5, 0.88), [R * 0.26, R * 0.17, R * 0.2], { ...H, k: 0.03, cut: 1 });
  const yA = ySh - d.upperArm, bare = ySh - d.upperArm * 0.55, knee = yH - d.legDrop - d.thigh - 0.05;
  F.paint((x, y, z, nx, ny, nz) => { const ax = Math.abs(x), a = ax / R, u = (y - HY) / R, bl = 0.5 + 0.5 * Math.sin(x * 21 + y * 15) * Math.sin(z * 19 - y * 13);
    if (y > yN - 0.02 && ax < R * 1.2) return mixL(skin, '#2c4a56', 0.85 * sst(0.34, 0.1, Math.hypot(a - 0.3, (u - 0.04) * 0.9)) + 0.3 * sst(-0.2, -0.8, u));
    if (ax > d.shoulderW * 0.72 && y < bare) return mixL(mix(skin, skL, 0.4 * bl), skD, 0.35 * bl + 0.5 * sst(yA - 0.16, yA - 0.36, y)); if (y < knee) return mixL(skin, skD, 0.3 + 0.5 * bl);
    return y < yW ? mixL('#8a7f68', '#5a5648', 0.6 * bl + 0.3 * sst(yH - 0.2, knee, y)) : mixL(cloth, cD, 0.5 * bl + (ny < -0.2 ? 0.3 : 0)); });
  F.mark((x, y, z) => { const u = (y - HY) / R, a = Math.abs(x) / R; return y < yN || z < 0 ? 1 : Math.hypot(a / 0.26, (u + 0.5) / 0.15) - 1; }, '#0c1c22');
  F.mesh(B, { cell: 0.036, fine: manFine(F, c, v, { head: R * 0.095, hand: 0.02, foot: 0.022 }) });
  const HF = F.part(isHead), TF = F.part(isTrunk);
  handClaws(B, c, 1, v.fist, '#27424a', 0.04); toeNails(B, c, v, '#27424a');
  eyesOn(B, G, HF, h, R, { w: 0.215, up: R * 0.12, lo: R * 0.105, col: look.eyes, pupil: 0, shine: 0, tilt: -0.18, frown: 0.35, line: '#0a1a20' });
  for (const s of [1, -1]) { B.orb(R * 0.05, '#fff', { bone: 'head', pos: at('head', h(s * 0.09, -0.4, 0.86)), scale: [0.8, 1.5, 0.6] }, 6, 5); stroke(G, HF, [[h(0, -0.06, 0.1), [s * 0.3, 0, 1]], [h(0, -0.32, 0.1), [s * 0.36, 0, 1]], [h(0, -0.62, 0.1), [s * 0.34, 0, 1]]], R * 0.035, glow, { n: 7, lift: 0.004 }); }
  // 해진 저고리: 깃, 어깨에서 뜯긴 소매, 앞이 벌어진 자락
  for (const [s, y1] of [[-1, yC - 0.06], [1, yW + 0.06]]) stroke(B, TF, [[[0, ySh + 0.05, -0.01], [s * 0.75, 0.3, 0.7]], [[0, ySh - 0.03, 0], [s * 0.42, 0, 1]], [[0, y1, 0], [-s * 0.2, 0, 1]]], 0.026, s > 0 ? '#c8d2c4' : '#9aa89e', { fat: 1, n: 12, lift: s > 0 ? 0.014 : 0.008 });
  for (const [Ln, s] of SIDES) drape(B, { x0: s * d.shoulderW, top: ySh + 0.075, len: 0.2, r0: [0.082, 0.092], r1: [0.105, 0.112], n: 26, m: 5, pow: 0.7, hem: ragged(7, 0.12, 4 + s), skin: () => ({ ['arm' + Ln]: 1 }), col: (t) => mixL(cloth, cD, t * 0.7) });
  const top = yW + 0.02; drape(B, { top, len: 0.2, r0: [0.196, 0.172], r1: [0.25, 0.225], n: 50, m: 5, pow: 0.7, pleat: [10, 0.04], hem: ragged(12, 0.14, 7), skin: (x, y) => { const t = sst(top - 0.04, top - 0.24, y) * 0.5, q = sst(-1, 1, x / d.hipW); return { hips: 1 - t, legL: t * q, legR: t * (1 - q) }; }, col: (t) => mixL(cloth, cD, 0.2 + t * 0.6) });
  for (const [y, r] of [[top - 0.005, 0.203], [top + 0.028, 0.2]]) ring(B, [0, y, 0], r, r * 0.875, 0.016, 0.014, '#a8956a', { hips: 0.4, spine: 0.6 }, { seg: 24 });
  for (const [x, l] of [[0.05, 0.24], [0.085, 0.18]]) B.sweep([0, 0.4, 0.8, 1].map((t) => ({ p: at('hips', [x + t * 0.02, top - l * t, 0.19 + 0.05 * t]), r: 0.013 * (1 - t * 0.3), col: t > 0.9 ? '#c8b88a' : '#a8956a' })), { seg: 6, bone: 'hips', capEnd: 'round' });
  for (const [Ln, s] of SIDES) drape(B, { x0: s * d.hipW, top: knee + 0.14, len: 0.13, r0: [0.082, 0.084], r1: [0.1, 0.1], n: 20, m: 3, hem: ragged(6, 0.08, 2 + s), skin: () => ({ ['shin' + Ln]: 1 }), col: () => '#6a6450' });
  // 머리띠와 물에 젖어 달라붙은 머리카락, 상투가 풀렸다
  const HR = R * 1.09; B.add(new THREE.SphereGeometry(1, 26, 16).scale(HR, HR * 1.0, HR * 1.02), hair, { bone: 'head', pos: at('head', h(0, 0.3, -0.24)) });
  const strand = (pts, w, wf, col) => { const cv = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), N = 9, q = new THREE.Vector3(); B.sweep(Array.from({ length: N + 1 }, (_, i) => { const t = i / N, m = Math.min(1, 0.5 + t * 2) * Math.pow(Math.max(0, 1 - Math.pow(t, 2.4)), 0.8) + 0.03; cv.getPoint(t, q); return { p: [q.x, q.y, q.z], rx: w * m, rz: w * 0.42 * (0.4 + 0.6 * m), col: t > 0.75 ? hairL : col, w: wf(q.y) }; }), { seg: 7, ref: [0, 0, 1], capStart: 'round', capEnd: 'round' }); };
  for (const [Ln, s] of SIDES) { const lw = (y) => { const k = sst(0.25, -0.1, (y - HY) / R); return { head: 1 - k, ['lock' + Ln]: k }; };
    for (const [x1, z1, l, w] of [[0.8, 0.72, 1.7, 0.16], [0.98, 0.42, 2.3, 0.2], [1.06, 0.08, 2.1, 0.22]]) strand([h(s * 0.1, 1.24, 0.1), h(s * x1 * 0.8, 1.0, z1 * 0.8), h(s * x1 * 1.03, 0.3, z1), h(s * x1, -0.5, z1 * 0.96), h(s * x1 * 0.9, 0.3 - l, z1 * 0.9)], R * w, lw, hair); }
  strand([h(-0.05, 1.2, 0.3), h(-0.3, 0.85, 0.86), h(-0.4, 0.3, 1.04), h(-0.36, -0.35, 1.04), h(-0.42, -0.85, 0.92)], R * 0.13, () => ({ head: 1 }), hair); strand([h(0.05, 1.2, 0.3), h(0.2, 0.9, 0.88), h(0.16, 0.5, 1.06), h(0.1, 0.2, 1.12)], R * 0.07, () => ({ head: 1 }), hair);
  { const a = rig.world[rig.index.hairA], b = rig.world[rig.index.hairB], w = (y) => { const k = sst(a.y + 0.1, a.y - 0.02, y), q = sst(b.y + 0.08, b.y - 0.06, y); return { head: 1 - k, hairA: k * (1 - q), hairB: k * q }; }; for (let i = 0; i < 6; i++) { const u = (i - 2.5) / 2.5; strand([0, 0.3, 0.65, 1].map((t) => [u * lerp(R * 0.85, 0.12, t), HY + R * 0.5 - (0.62 - Math.abs(u) * 0.1 + (i % 2) * 0.07) * t, a.z - 0.02 - 0.06 * t]), 0.045, w, hair); } }
  ring(B, h(0, 0.56, -0.03), R * 1.03, R * 1.05, R * 0.13, 0.012, '#c8c0a4', { head: 1 }, { seg: 26 }); B.orb(R * 0.13, '#c8c0a4', { bone: 'head', pos: at('head', h(-0.9, 0.55, 0.5)), scale: [0.8, 1, 1.1] }, 9, 6); for (const [dx, y] of [[-0.16, -0.5], [-0.05, -0.62]]) B.sweep([{ p: at('head', h(-0.95, 0.55, 0.5)), rx: 0.024, rz: 0.006, col: '#c8c0a4' }, { p: at('head', h(-1.05 + dx, 0.2, 0.52)), rx: 0.022, rz: 0.006 }, { p: at('head', h(-1.0 + dx, y, 0.5)), rx: 0.017, rz: 0.005, col: '#9a957e' }], { seg: 6, bone: 'head', ref: [0, 0, 1], capEnd: 'flat' });
  // 따개비, 불가사리, 몸에 감긴 미역
  const barn = (S, p, n, r) => { const q = S.hit(p, n); B.sweep([[0, 1], [0.5, 0.8], [0.85, 0.52], [0.8, 0.36], [0.45, 0.3]].map(([y, k], i) => ({ p: q.p.map((e, j) => e + q.n[j] * r * y), r: r * k, col: i > 2 ? '#3a4a50' : i === 2 ? '#fbf4e6' : '#d6cdbc', bone: q.p[1] > yN ? 'head' : 'chest' })), { seg: 7, ref: Math.abs(q.n[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0], capStart: 'flat', capEnd: 'flat' }); };
  for (const [p, n, r] of [[[0, ySh, 0], [1, 0.7, 0.35], 0.034], [[0, ySh, 0], [1, 0.45, 0.6], 0.026], [[0, ySh, 0], [0.85, 0.85, 0.2], 0.022], [[0, yC, 0], [-0.8, 0.1, 0.7], 0.03], [[0, yC - 0.05, 0], [-0.75, 0, 0.9], 0.022]]) barn(TF, p, n, r);
  { const q = TF.hit([0, yC + 0.05, 0], [0.42, 0, 1]); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.3; B.sweep([{ p: at('chest', [q.p[0], q.p[1], q.p[2] + 0.018]), rx: 0.024, rz: 0.014, col: '#f08a4a' }, { p: at('chest', [q.p[0] + Math.cos(a) * 0.045, q.p[1] + Math.sin(a) * 0.045, q.p[2] + 0.012]), rx: 0.017, rz: 0.011 }, { p: at('chest', [q.p[0] + Math.cos(a) * 0.082, q.p[1] + Math.sin(a) * 0.082, q.p[2] - 0.002]), rx: 0.004, rz: 0.004, col: '#ffc08a' }], { seg: 6, bone: 'chest', ref: [0, 0, 1] }); } }
  const kelp = (pts, w, wf) => { const cv = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), N = 14, q = new THREE.Vector3(); B.sweep(Array.from({ length: N + 1 }, (_, i) => { const t = i / N; cv.getPoint(t, q); return { p: [q.x, q.y, q.z], rx: w * (0.7 + 0.45 * Math.abs(Math.sin(t * 16))) * (t > 0.92 ? 0.4 : 1), rz: 0.007, col: i % 3 === 0 ? weedL : weed, w: wf(q.y) }; }), { seg: 6, ref: [0, 0, 1], capStart: 'flat', capEnd: 'flat' }); };
  const tr = (y) => { const a = sst(yW - 0.02, yW + 0.08, y), b = sst(yC - 0.04, yC + 0.08, y); return { hips: 1 - a, spine: a * (1 - b), chest: b }; };
  { const pts = []; for (let i = 0; i <= 7; i++) { const t = i / 7, a = 2.4 - t * 3.3, y = lerp(ySh + 0.05, yW - 0.02, t), q = TF.hit([0, y, 0], [Math.cos(a), 0, Math.sin(a)]); pts.push([q.p[0] + q.n[0] * 0.018, q.p[1], q.p[2] + q.n[2] * 0.018]); } kelp(pts, 0.032, tr); const e = pts[7]; kelp([e, [e[0] + 0.05, e[1] - 0.12, e[2] + 0.04], [e[0] + 0.03, e[1] - 0.26, e[2] + 0.06]], 0.028, () => ({ hips: 1 })); }
  // 등에 엉킨 그물과 뜸돌
  for (let i = 0; i < 6; i++) for (const s of [1, -1]) { const x = -0.14 + i * 0.056, nw = (y) => { const w = rig.world[rig.index.netB].y, k = sst(w + 0.08, w - 0.06, y); return { netA: 1 - k, netB: k }; }; B.sweep([0, 0.33, 0.66, 1].map((t) => ({ p: [x + s * (((t * 3) % 2) - 0.5) * 0.05 * (t < 1 ? 1 : 0.6), ySh + 0.05 - 0.52 * t, -0.19 - 0.05 * Math.sin(t * PI)], r: 0.008, col: '#b8a478', w: nw(ySh + 0.05 - 0.52 * t) })), { seg: 4, ref: [0, 0, 1] }); }
  for (let i = 0; i < 4; i++) B.orb(0.032, i % 2 ? '#c4603a' : '#d8a04a', { bone: 'netB', pos: at('netB', [-0.13 + i * 0.085, ySh - 0.47, -0.2]), scale: [1, 1.3, 1] }, 8, 6);
  // 사슬 닻: 손에서 앞으로 뻗은 네 갈고리
  { const b = 'handR', y = -0.09, ir = '#6a6e78', irL = '#a9afb8', rust = '#8a5238'; B.sweep([[-0.18, 0.03], [-0.12, 0.034], [0.5, 0.034], [0.66, 0.05], [0.72, 0.03]].map(([z, r], i) => ({ p: [0, y, z], r, col: i > 2 ? rust : ir })), { seg: 8, bone: b, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' });
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + PI / 4, cx = Math.cos(a), sy = Math.sin(a), q = (r, z) => [cx * r, y + sy * r, z]; B.sweep([[0.0, 0.66, 0.034], [0.12, 0.64, 0.036], [0.22, 0.52, 0.034], [0.25, 0.38, 0.03]].map(([r, z, w], k) => ({ p: q(r, z), r: w, col: k === 1 ? rust : ir })), { seg: 7, bone: b, ref: [-sy, cx, 0] }); B.sweep([[0.25, 0.4, 0.062, 0.02], [0.265, 0.32, 0.05, 0.018], [0.275, 0.24, 0.004, 0.004]].map(([r, z, w, th]) => ({ p: q(r, z), rx: w, rz: th, col: irL })), { seg: 7, bone: b, ref: [cx, sy, 0], capStart: 'flat' }); }
    B.sweep(Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * TAU; return { p: [Math.cos(a) * 0.05, y + Math.sin(a) * 0.05, -0.2], r: 0.013, col: irL }; }), { seg: 6, bone: b, ref: [0, 0, 1] });
    for (let i = 0; i < 6; i++) B.orb(0.03, i % 2 ? ir : irL, { bone: b, pos: [0.012 * (i % 2), y - 0.05 - i * 0.045, -0.22 - i * 0.012], scale: i % 2 ? [0.5, 1.1, 1] : [1, 1.1, 0.5] }, 8, 6); }
  const geometry = B.build();
  return { rig, dims: d, geometry, glowGeometry: G.build(), height: geometry.boundingBox.max.y, dangles: K.dangles };
}

// 외다리 뜀: 움직이면 콩콩 뛰고, 허수아비인 척할 때는 굳은 채 고개만 천천히 상대를 좇는다
function strawForm(m) {
  const up = m.afterUpdate, I = m.I, b = m.bones; let ph = Math.random(), sham = 0, look = 0;
  const T = {}; for (const [n, r] of [['armL', [0.02, 0, 1.5]], ['armR', [0.02, 0, -1.5]], ['foreL', [0, 0, 0.04]], ['foreR', [0, 0, -0.04]], ['handR', [0, 0, 0]], ['spine', [0, 0, 0.03]], ['chest', [0, 0, 0]], ['hips', [0, 0, 0]]]) T[I[n]] = r;
  m.look = 0; m.setSham = (on) => { m.sham = on; };
  m.afterUpdate = (dt) => {
    up.call(m, dt); sham += ((m.sham && !m.dead ? 1 : 0) - sham) * Math.min(1, dt * (m.sham ? 3 : 14)); look += (m.look - look) * Math.min(1, dt * 2.2);
    if (m.dead) return;
    ph = (ph + dt * (m.move > 0.1 ? 2.3 : 0)) % 1; const j = m.action ? 0 : m.move * Math.abs(Math.sin(ph * PI)); b[0].position.y += j * 0.3; if (j > 0) b[I.hips].rotation.x += (0.5 - ph) * 0.3 * m.move;
    if (sham > 0.01) { for (const i in T) { const r = b[i].rotation, t = T[i]; r.set(lerp(r.x, t[0], sham), lerp(r.y, t[1], sham), lerp(r.z, t[2], sham)); } b[I.head].rotation.set(lerp(b[I.head].rotation.x, 0.16, sham), lerp(b[I.head].rotation.y, look, sham), lerp(b[I.head].rotation.z, 0.12 + look * 0.1, sham)); }
  };
}
// 물이 뚝뚝 듣는 걸음: 몸이 천천히 흔들린다
export function reedBiped(look, defs) {
  if (look.reed === 'straw') return {
    body: buildStraw(look), defs: defs({ spinCircle: true }), init: strawForm,
    cfg: { toon: { rim: 0.6, detail: { s: 1.6, a: 0.34, w: 0.34 } }, lie: 0.16, stiff: 0.2,
      stance: { spine: [0.12, 0, 0.05], head: [0.06, 0, 0.16], armL: [-0.7, 0, 0.5], foreL: [-0.6, 0, 0], armR: [-0.35, 0, -0.42], foreR: [-0.85, 0, 0], handR: [0.2, 0, 0] },
      gait: { arm: 0.3, bounce: 0.1, lean: 0.24, kick: 0.1, hip: 0.2, twist: 0.8 }, runOver: { armL: [-0.8, 0, 0.8], armR: [-0.5, 0, -0.7], foreL: [-0.5, 0, 0], foreR: [-0.7, 0, 0] } },
  };
  return {
    body: buildDrowned(look), defs: defs(),
    cfg: { toon: { rim: 0.8, detail: { s: 1.3, a: 0.28, w: 0.34 }, spec: { k: 0.16, p: 28 } }, lie: 0.2, waddle: 0.08,
      stance: { spine: [0.26, 0, 0.04], head: [0.04, 0, 0.1], armL: [-0.45, 0, 0.18], foreL: [-0.45, 0, 0], handL: [0.3, 0, 0], armR: [-0.1, 0, -0.2], foreR: [-0.55, 0, 0], handR: [0.75, 0, 0], legL: [-0.2, 0, 0.1], shinL: [0.4, 0, 0], legR: [-0.1, 0, -0.1], shinR: [0.35, 0, 0] },
      gait: { arm: 0.4, armR: 0.3, lean: 0.2, kick: 0.5, bounce: 0.8, look: 0.5 }, runOver: { foreL: [-0.5, 0, 0], foreR: [-0.6, 0, 0], handR: [0.75, 0, 0] } },
  };
}

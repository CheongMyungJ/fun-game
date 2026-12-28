// 전설 보물의 무기(shared/relics.js): 도깨비 방망이 무리(dok), 강철이의 불비늘(gang), 첫 범의 송곳니(tig), 어둑시니의 그림자(eod)
//   좌표는 weapons.js 와 같다(손잡이 = (0, GRIP_Y, 0), 긴 축 = +Z, 날 = -Y)
import * as THREE from 'three';
import { shade, mix } from './util.js';
import { GRIP_Y, TIER, bladeGeometry, scaleSt, glowBlade, hilt, tassel, both, shaft, staffGrip, collar, limbs, bowstring, star } from './weaponkit.js';

const PI = Math.PI, g = GRIP_Y;
TIER.dok = { size: 1.16, metal: '#565d86', metal2: '#d8ecff', guard: '#f2b93c', wrap: '#b8323e', wood: '#4c3a5c', accent: '#3aa0ff', gem: '#a8ecff', glow: '#58ccff' };
TIER.gang = { size: 1.24, metal: '#7a2a22', metal2: '#ffd27a', guard: '#ffb02a', wrap: '#2a1518', wood: '#4a1c1c', accent: '#ff5a1c', gem: '#ffd86a', glow: '#ff9a34' };
TIER.tig = { size: 1.3, metal: '#fbf1d6', metal2: '#ffffff', guard: '#ffc23a', wrap: '#e8892a', wood: '#e8dcc0', accent: '#241812', gem: '#ffe48a', glow: '#ffd65a' };
TIER.eod = { size: 1.32, metal: '#2c2866', metal2: '#a9b8ff', guard: '#c3ccf4', wrap: '#171334', wood: '#262050', accent: '#5a68ee', gem: '#fff4cc', glow: '#93a4ff' };
const INK = '#241812', TIGER = '#f0962e';
const torus = (r, t) => new THREE.TorusGeometry(r, t, 8, 20);

// ------------------------------------------------------------------ 함께 쓰는 조각
// 뿔: 점들을 따라 가늘어지는 굽은 뿔. 마디마다 결을 넣는다
const horn = (B, pts, r, c0, c1, o = {}) => B.sweep(pts.map((p, i) => { const t = i / (pts.length - 1); return { p, r: r * (1 - t * 0.94) * (i % 2 && !o.smooth ? 1.1 : 1), col: mix(c0, c1, t) }; }), { seg: o.seg || 7, ref: o.ref || [1, 0, 0], capStart: 'round', capEnd: 'round' });
// 몸통 둘레의 쇠못(원뿔 가시). z0~z1 사이에 rows 줄
function studs(B, rAt, z0, z1, rows, n, col, h = 0.026, w = 0.014) {
  for (let i = 0; i < rows; i++) for (let j = 0; j < n; j++) {
    const z = z0 + ((i + 0.5) / rows) * (z1 - z0), a = ((j + (i % 2) * 0.5) / n) * PI * 2, r = rAt(z), c = Math.cos(a), s = Math.sin(a);
    B.sweep([[0, w], [0.35, w * 0.72], [1, w * 0.1]].map(([t, q]) => ({ p: [c * (r + h * t - 0.003), g + s * (r + h * t - 0.003), z], r: q, col: mix(col, shade(col, 0.24), t) })), { seg: 6, ref: [0, 0, 1], capEnd: 'round' });
  }
}
// 불꽃 지느러미: 등줄기를 따라 뒤로 눕는 혀
const flame = (B, y, z, len, h, sy, c0, c1, x = 0) => B.sweep([[0, 0, 0.5], [0.3, 0.42, 1], [0.66, 0.78, 0.7], [1, 1, 0.04]].map(([t, u, q]) => ({ p: [x, g + y + sy * h * u, z - len * (t * t * 0.9 + t * 0.1)], rx: 0.006 * q + 0.001, rz: len * 0.2 * q, col: mix(c0, c1, t) })), { seg: 6, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
// 작은 도깨비 얼굴(정면이 d 쪽 -Y): 부릅뜬 눈과 뿔 하나, 송곳니
function imp(B, G, T, y, z, s, up = 1) {
  B.orb(0.05 * s, T.accent === TIER.dok.accent ? '#3a6ac8' : T.accent, { pos: [0, g + y, z], scale: [0.95, 0.8, 1] }, 12, 9);
  both((q) => { G.orb(0.0125 * s, '#fff2a0', { pos: [q * 0.021 * s, g + y - up * 0.034 * s, z + 0.012 * s], scale: [1, 0.7, 0.8] }, 8, 6); B.box(0.026 * s, 0.01 * s, 0.009 * s, INK, { pos: [q * 0.021 * s, g + y - up * 0.036 * s, z + 0.026 * s], rot: [0, 0, 0] }); B.cone(0.0065 * s, 0.022 * s, 5, '#fff6e0', { rot: [0, 0, 0], pos: [q * 0.014 * s, g + y - up * 0.036 * s, z - 0.028 * s] }); });
  B.box(0.04 * s, 0.012 * s, 0.012 * s, '#8a1f2a', { pos: [0, g + y - up * 0.036 * s, z - 0.018 * s] });
  horn(B, [[0, g + y - up * 0.02 * s, z + 0.036 * s], [0, g + y - up * 0.03 * s, z + 0.066 * s], [0, g + y - up * 0.018 * s, z + 0.1 * s]], 0.015 * s, '#ffe9a8', '#ffffff', { smooth: true });
}
// 호랑이 줄무늬 고리: 몸통을 반쯤 감는 검은 띠
const stripe = (B, r, z, y = 0, w = 0.01, up = 1) => B.sweep([-1, -0.5, 0, 0.5, 1].map((t) => { const a = PI / 2 + t * 1.5; return { p: [Math.cos(a) * r, g + y + up * Math.sin(a) * r, z - Math.abs(t) * 0.012], rx: 0.003, rz: w * (1.05 - Math.abs(t)), col: INK }; }), { seg: 5, ref: [0, 0, 1], capStart: 'round', capEnd: 'round' });
// 범의 앞발: 털 덩이에 발가락 넷과 발톱. 발톱은 +Z 로
function paw(B, y, z, s, sy = 1) {
  B.orb(0.052 * s, TIGER, { pos: [0, g + y, z], scale: [0.86, 1, 1.05] }, 14, 10);
  for (let i = 0; i < 4; i++) { const x = 0, dy = (i - 1.5) * 0.026 * s; B.orb(0.02 * s, i % 3 ? '#fff3dc' : '#f7a648', { pos: [x, g + y + dy, z + 0.044 * s], scale: [1.5, 0.86, 1] }, 10, 7); horn(B, [[0, g + y + dy, z + 0.056 * s], [0, g + y + dy - sy * 0.004 * s, z + 0.08 * s], [0, g + y + dy - sy * 0.016 * s, z + 0.1 * s]], 0.0085 * s, '#3a2a20', '#0f0a08', { smooth: true, seg: 6 }); }
  for (const dz of [-0.026, 0, 0.02]) for (const x of [1, -1]) B.box(0.004, 0.05 * s, 0.008 * s, INK, { pos: [x * 0.043 * s, g + y, z + dz * s], rot: [0, 0, 0] });
}

// ------------------------------------------------------------------ 도깨비
const CLUB = [[0.12, 0.03], [0.2, 0.036], [0.42, 0.056], [0.66, 0.074], [0.84, 0.084], [0.93, 0.078], [0.965, 0.05]];
const dok = {
  // 도깨비 방망이: 울퉁불퉁한 검은 나무에 금못, 끝에 뿔 둘. 틈으로 푸른 불이 샌다
  sword(B, G, T, k) {
    hilt(B, T, -0.11, 0.1, 0.021, 5);
    B.orb(0.03, T.guard, { pos: [0, g, -0.125] }, 10, 8); B.orb(0.014, T.gem, { pos: [0, g, -0.152] }, 8, 6);
    B.lathe([[0.024, 0], [0.05, 0.008], [0.046, 0.026], [0.03, 0.036]], 14, T.guard, { rot: [PI / 2, 0, 0], pos: [0, g, 0.095] });
    const rAt = (z) => { const q = z / k; for (let i = 0; i < CLUB.length - 1; i++) if (q <= CLUB[i + 1][0]) { const [a, r] = CLUB[i], [b, s] = CLUB[i + 1]; return (r + (s - r) * Math.max(0, (q - a) / (b - a))) * k; } return CLUB.at(-1)[1] * k; };
    B.sweep(Array.from({ length: 19 }, (_, i) => { const z = (0.12 + (0.965 - 0.12) * (i / 18)) * k; return { p: [Math.sin(i * 1.7) * 0.0025, g + Math.cos(i * 2.1) * 0.0025, z], r: rAt(z) * (1 + (i % 3 === 1 ? 0.035 : 0)), col: mix(T.wood, i % 2 ? '#6b4f7c' : '#3a2c4a', 0.4) }; }), { seg: 12, ref: [1, 0, 0], capStart: 'flat', capEnd: 'round' });
    for (const z of [0.2, 0.86]) B.rod(rAt(z * k) * 1.09, rAt((z + 0.045) * k) * 1.09, z * k, (z + 0.045) * k, 14, T.guard, { pos: [0, g, 0] });
    studs(B, rAt, 0.27 * k, 0.84 * k, 5, 6, T.guard, 0.036 * k, 0.017 * k);
    // 나무 틈의 불빛
    for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2 + 0.3, z0 = (0.3 + (i % 3) * 0.05) * k, n = 7; G.sweep(Array.from({ length: n }, (_, j) => { const t = j / (n - 1), z = z0 + t * 0.42 * k, r = rAt(z) * 1.012, w = a + Math.sin(j * 2.2 + i) * 0.16; return { p: [Math.cos(w) * r, g + Math.sin(w) * r, z], r: 0.0055 * Math.sin(PI * (0.08 + t * 0.84)), col: T.glow }; }), { seg: 4, ref: [1, 0, 0] }); }
    both((s) => horn(B, [[0, g + s * 0.03 * k, 0.945 * k], [0, g + s * 0.075 * k, 0.985 * k], [0, g + s * 0.095 * k, 1.04 * k], [0, g + s * 0.08 * k, 1.1 * k]], 0.026 * k, '#e8c878', '#fffbe8'));
    G.orb(0.026 * k, T.glow, { pos: [0, g, 1.0 * k], scale: [1, 1, 1.5] }, 10, 8);
    tassel(B, -0.14, T.wrap, 0.1);
    return 1.08 * k;
  },
  // 도깨비불 활: 두 뿔을 이은 활채, 한가운데에 도깨비 얼굴
  bow(B, G, T, k) {
    limbs(B, [[0.012, 0], [0.03, 0.09], [0.05, 0.22], [0.02, 0.38], [-0.07, 0.52], [-0.146, 0.6], [-0.16, 0.68], [-0.1, 0.76], [-0.02, 0.8]], k, (u, i) => ({ rz: 0.03 - u * 0.022 + (i % 2 ? 0.0025 : 0), rx: 0.024 - u * 0.016, col: u < 0.1 ? T.wrap : mix(T.wood, '#ffe2a0', Math.max(0, (u - 0.34) * 1.5)) }), 9, 34);
    both((s) => {
      B.rod(0.034, 0.034, s * 0.1 * k - 0.012, s * 0.1 * k + 0.012, 12, T.guard, { pos: [0, g - 0.03 * k, 0] });
      B.rod(0.027, 0.027, s * 0.4 * k - 0.009, s * 0.4 * k + 0.009, 10, T.guard, { pos: [0, g - 0.008 * k, 0] });
      for (const z of [0.18, 0.25, 0.32]) B.cone(0.012 * k, 0.04 * k, 6, T.guard, { rot: [PI, 0, 0], pos: [0, g - 0.084 * k + Math.abs(z - 0.2) * 0.12, s * z * k] });
      G.orb(0.017 * k, T.glow, { pos: [0, g + 0.02 * k, s * 0.81 * k], scale: [1, 1.5, 1] }, 8, 6);
    });
    imp(B, G, T, -0.075 * k, 0, 1.25 * k);
    bowstring(G, T.glow, k);
  },
  // 도깨비불 지팡이: 뿔 둘 사이에 등롱처럼 갇힌 푸른 불
  staff(B, G, T, k) {
    const top = 0.78 * k, cz = top + 0.17 * k;
    shaft(B, T, top, { wob: 0.01, knots: true, r: 0.0185 }); staffGrip(B, T); collar(B, T, top, 1.5);
    both((s) => { horn(B, [[0, g + s * 0.02, top + 0.01], [0, g + s * 0.1 * k, top + 0.05 * k], [0, g + s * 0.135 * k, cz], [0, g + s * 0.11 * k, cz + 0.12 * k], [0, g + s * 0.05 * k, cz + 0.2 * k]], 0.034 * k, '#7a5a3a', '#fff2c8', { seg: 9 }); B.rod(0.036 * k, 0.036 * k, -0.008, 0.008, 12, T.guard, { rot: [PI / 2 - 0.2 * s, 0, 0], pos: [0, g + s * 0.118 * k, cz - 0.05 * k] }); });
    for (let i = 0; i < 4; i++) { const a = (i / 4) * PI * 2 + PI / 4; B.tube([Math.cos(a) * 0.028, g + Math.sin(a) * 0.028, top + 0.03 * k], [Math.cos(a) * 0.058 * k, g + Math.sin(a) * 0.058 * k, cz], 0.005, 0.005, 5, T.guard); B.tube([Math.cos(a) * 0.058 * k, g + Math.sin(a) * 0.058 * k, cz], [Math.cos(a) * 0.02, g + Math.sin(a) * 0.02, cz + 0.1 * k], 0.005, 0.004, 5, T.guard); }
    G.sweep([[-0.05, 0.018], [-0.02, 0.042], [0.02, 0.044], [0.07, 0.026], [0.13, 0.003]].map(([z, r]) => ({ p: [Math.sin(z * 30) * 0.006, g, cz + z * k], r: r * k, col: T.glow })), { seg: 10, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
    G.orb(0.02 * k, '#f0fcff', { pos: [0, g, cz - 0.005] }, 8, 6);
    tassel(B, top - 0.02, T.wrap, 0.12);
    return cz + 0.2 * k;
  },
  // 도깨비 뿔 단검: 뿔을 갈아 만든 굽은 칼, 금못 박은 막이
  dagger(B, G, T, k) {
    hilt(B, T, -0.07, 0.055, 0.0185, 3); B.orb(0.024, T.guard, { pos: [0, g, -0.082] }, 10, 8);
    B.rod(0.034, 0.04, 0.05, 0.078, 12, T.guard, { pos: [0, g, 0] });
    both((s) => B.cone(0.012, 0.04, 6, T.guard, { rot: [s > 0 ? 0 : PI, 0, 0], pos: [0, g + s * 0.052, 0.064] }));
    B.sweep([[0.075, 0, 0.03, 0.02], [0.17, -0.02, 0.031, 0.018], [0.28, -0.028, 0.027, 0.014], [0.38, -0.012, 0.018, 0.009], [0.47, 0.034, 0.002, 0.002]].map(([z, y, rz, rx], i) => ({ p: [0, g + y * k, z * k], rx: rx * k, rz: rz * k, col: ['#5a4630', '#a8845a', '#e8d09a', '#fff4d0', '#ffffff'][i] })), { seg: 9, ref: [1, 0, 0], capStart: 'flat', capEnd: 'round' });
    for (const [z, y] of [[0.12, -0.008], [0.2, -0.023], [0.28, -0.028]]) B.rod(0.0225 * k, 0.0225 * k, z * k - 0.004, z * k + 0.004, 9, '#7a5c3a', { pos: [0, g + y * k, 0], scale: [1, 1.36, 1] });
    both((s) => G.sweep([[0.1, -0.006, 0.002], [0.2, -0.024, 0.006], [0.32, -0.024, 0.005], [0.43, 0.012, 0.001]].map(([z, y, r]) => ({ p: [s * 0.0175 * k * (1 - z), g + y * k, z * k], r, col: T.glow })), { seg: 4, ref: [1, 0, 0] }));
    tassel(B, -0.1, T.accent, 0.07);
    return 0.46 * k;
  },
};

// ------------------------------------------------------------------ 강철이
const FIRE0 = '#ffe07a', FIRE1 = '#ff3a12';
// 비늘 등: 칼등을 따라 겹치는 붉은 비늘
function spineScales(B, T, pts, k, s = 1) { for (let i = 0; i < pts.length; i++) { const [y, z] = pts[i]; B.orb(0.026 * s * k, i % 2 ? '#c8301c' : '#e8501e', { pos: [0, g + y * k, z * k], scale: [0.62, 0.86, 1.35], rot: [0.35, 0, 0] }, 9, 7); } }
// 입 벌린 용머리(코가 +Z)
function drake(B, G, T, z, s) {
  B.sweep([[-0.05, 0, 0.03], [0, 0, 0.044], [0.05, 0.002, 0.04], [0.09, 0.006, 0.028]].map(([dz, y, r]) => ({ p: [0, g + y * s, z + dz * s], rx: r * 0.84 * s, rz: r * 1.06 * s, col: '#d8401e' })), { seg: 11, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
  both((q) => {
    G.orb(0.0105 * s, '#fff6a8', { pos: [q * 0.034 * s, g + 0.018 * s, z + 0.03 * s] }, 8, 6);
    B.orb(0.014 * s, T.guard, { pos: [q * 0.032 * s, g + 0.03 * s, z + 0.03 * s], scale: [0.7, 0.6, 1.6] }, 8, 6);
    horn(B, [[q * 0.022 * s, g + 0.032 * s, z - 0.01 * s], [q * 0.04 * s, g + 0.066 * s, z - 0.05 * s], [q * 0.044 * s, g + 0.082 * s, z - 0.115 * s], [q * 0.034 * s, g + 0.076 * s, z - 0.17 * s]], 0.0145 * s, '#ffb02a', '#fff2c0');
    horn(B, [[q * 0.03 * s, g - 0.03 * s, z - 0.02 * s], [q * 0.05 * s, g - 0.055 * s, z - 0.06 * s], [q * 0.05 * s, g - 0.066 * s, z - 0.1 * s]], 0.01 * s, '#ffb02a', '#fff2c0');
    for (const dz of [0.055, 0.078]) B.cone(0.0055 * s, 0.022 * s, 5, '#fff6e0', { rot: [PI, 0, 0], pos: [q * 0.022 * s, g - 0.03 * s, z + dz * s] });
  });
}
// 물결치는 날: 불꽃처럼 일렁이는 가장자리
const wavy = (z0, z1, w, back, n, thick) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, e = 1 - Math.pow(t, 5), z = z0 + (z1 - z0) * t; return [z, (-w * e - (i % 2 ? 0.02 : 0) * e) + t * t * 0.03, back * e + t * t * 0.03 + (i % 2 ? 0 : 0.006) * e, thick * (1 - t * 0.8)]; });
const gang = {
  // 불비늘 환도: 용머리가 뱉어 낸 일렁이는 날, 칼등에는 붉은 비늘과 불꽃 갈기
  sword(B, G, T, k) {
    hilt(B, T, -0.13, 0.08, 0.0205, 5);
    horn(B, [[0, g, -0.125], [0, g - 0.02, -0.165], [0, g - 0.05, -0.18], [0, g - 0.07, -0.165]], 0.021, T.guard, '#fff2c0', { smooth: true });
    drake(B, G, T, 0.125, 1.15);
    const st = wavy(0.18, 1.06, 0.05, 0.034, 11, 0.022);
    B.add(bladeGeometry(scaleSt(st, k), '#8a2a1e', T.metal2, '#5a1814'), null); glowBlade(G, T, st, k, 0.2, 1.0);
    spineScales(B, T, [[0.036, 0.24], [0.04, 0.33], [0.04, 0.42], [0.04, 0.51], [0.038, 0.6], [0.036, 0.68]], k);
    for (const [z, h] of [[0.36, 0.05], [0.5, 0.062], [0.64, 0.066], [0.78, 0.058], [0.9, 0.044]]) flame(B, 0.036 * k, z * k, 0.13 * k, h * k, 1, FIRE1, FIRE0);
    return 1.05 * k;
  },
  bow(B, G, T, k) {
    limbs(B, [[0.005, 0], [0.02, 0.1], [0.05, 0.24], [0.012, 0.4], [-0.085, 0.53], [-0.15, 0.6], [-0.15, 0.68], [-0.09, 0.74]], k, (u, i) => ({ rz: 0.027 - u * 0.016 + (i % 2 ? 0.003 : 0), rx: 0.021 - u * 0.012, col: u < 0.1 ? T.wrap : i % 2 ? '#e8501e' : '#a8281a' }), 9, 38);
    both((s) => {
      for (const [y, z, h] of [[0.055, 0.16, 0.052], [0.06, 0.25, 0.066], [0.04, 0.35, 0.066], [0, 0.45, 0.056]]) flame(B, -y * k, s * z * k, s * 0.12 * k, h * k, -1, FIRE1, FIRE0);
      B.rod(0.03, 0.03, s * 0.085 * k - 0.01, s * 0.085 * k + 0.01, 12, T.guard, { pos: [0, g - 0.018 * k, 0] });
      horn(B, [[0, g + 0.1 * k, s * 0.73 * k], [0, g + 0.05 * k, s * 0.79 * k], [0, g - 0.01 * k, s * 0.8 * k]], 0.015 * k, T.guard, '#fff2c0', { smooth: true });
      G.sweep([[0.034, 0.13], [0.064, 0.25], [0.024, 0.4], [-0.06, 0.5]].map(([a, z], i) => ({ p: [0.0205 * k, g - a * k, s * z * k], r: [0.002, 0.005, 0.0045, 0.001][i], col: T.glow })), { seg: 4, ref: [1, 0, 0] });
      G.sweep([[0.034, 0.13], [0.064, 0.25], [0.024, 0.4], [-0.06, 0.5]].map(([a, z], i) => ({ p: [-0.0205 * k, g - a * k, s * z * k], r: [0.002, 0.005, 0.0045, 0.001][i], col: T.glow })), { seg: 4, ref: [1, 0, 0] });
    });
    G.orb(0.02 * k, T.gem, { pos: [0, g - 0.045 * k, 0] }, 10, 8); B.add(torus(0.026 * k, 0.007), T.guard, { rot: [PI / 2, 0, 0], pos: [0, g - 0.045 * k, 0] });
    bowstring(G, T.glow, k);
  },
  // 불비늘 지팡이: 용의 발톱이 불덩이를 움켜쥐었다
  staff(B, G, T, k) {
    const top = 0.8 * k, cz = top + 0.13 * k;
    shaft(B, T, top, { wob: 0.004, r: 0.018 }); staffGrip(B, T); collar(B, T, top, 1.4);
    for (let i = 0; i < 7; i++) B.orb(0.022, i % 2 ? '#c8301c' : '#e8501e', { pos: [0, g + (i % 2 ? 0.006 : -0.006), top - 0.05 - i * 0.045], scale: [1, 1, 1.5] }, 9, 7);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * PI * 2 + PI / 4, c = Math.cos(a), s = Math.sin(a); horn(B, [[c * 0.016, g + s * 0.016, top], [c * 0.085 * k, g + s * 0.085 * k, top + 0.045 * k], [c * 0.1 * k, g + s * 0.1 * k, cz + 0.02 * k], [c * 0.055 * k, g + s * 0.055 * k, cz + 0.095 * k]], 0.022 * k, '#c8301c', '#ffe6a0', { ref: [0, 0, 1] }); }
    G.orb(0.064 * k, T.glow, { pos: [0, g, cz] }, 16, 12); G.orb(0.03 * k, '#fff8d8', { pos: [0.03 * k, g + 0.028 * k, cz + 0.026 * k] }, 8, 6);
    both((s) => { for (const [z, h, l] of [[0.1, 0.1, 0.15], [0.17, 0.08, 0.12]]) flame(B, s * 0.05 * k, cz + z * k, l * k, h * k, s, FIRE1, FIRE0); });
    G.sweep([[0.06, 0.03], [0.1, 0.026], [0.15, 0.014], [0.2, 0.002]].map(([z, r]) => ({ p: [Math.sin(z * 26) * 0.01, g, cz + z * k], r: r * k, col: '#ffc24a' })), { seg: 8, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
    return cz + 0.2 * k;
  },
  dagger(B, G, T, k) {
    hilt(B, T, -0.075, 0.045, 0.018, 3); horn(B, [[0, g, -0.075], [0, g - 0.016, -0.1], [0, g - 0.036, -0.105]], 0.016, T.guard, '#fff2c0', { smooth: true });
    drake(B, G, T, 0.072, 0.72);
    const st = wavy(0.1, 0.48, 0.036, 0.022, 7, 0.016);
    B.add(bladeGeometry(scaleSt(st, k), '#8a2a1e', T.metal2, '#5a1814'), null); glowBlade(G, T, st, k, 0.11, 0.44);
    for (const [z, h] of [[0.2, 0.036], [0.3, 0.042], [0.39, 0.032]]) flame(B, 0.022 * k, z * k, 0.085 * k, h * k, 1, FIRE1, FIRE0);
    return 0.47 * k;
  },
};

// ------------------------------------------------------------------ 첫 범
const FANG = ['#b89258', '#e0c48c', '#f8ecc8', '#fffaf0', '#ffffff', '#ffffff'];
// 송곳니: 넓은 뿌리에서 휘며 뾰족해지는 이빨 날
const fang = (B, st, k) => B.sweep(st.map(([z, y, rz, rx], i) => ({ p: [0, g + y * k, z * k], rx: rx * k, rz: rz * k, col: FANG[Math.min(5, Math.round((i / (st.length - 1)) * 5))] })), { seg: 11, ref: [1, 0, 0], capStart: 'flat', capEnd: 'round' });
const tig = {
  // 첫 범의 송곳니 칼: 사람 팔보다 긴 이빨. 뿌리를 범의 앞발이 움켜쥐었다
  sword(B, G, T, k) {
    hilt(B, T, -0.13, 0.06, 0.022, 4); for (const z of [-0.1, -0.05, 0, 0.04]) stripe(B, 0.0235, z, 0, 0.008);
    B.orb(0.03, T.guard, { pos: [0, g, -0.142] }, 10, 8);
    paw(B, 0, 0.11, 1.35);
    fang(B, [[0.13, 0.004, 0.06, 0.03], [0.3, -0.02, 0.064, 0.029], [0.52, -0.034, 0.058, 0.025], [0.74, -0.024, 0.045, 0.019], [0.94, 0.016, 0.026, 0.011], [1.09, 0.084, 0.002, 0.002]], k);
    // 이빨에 새긴 금빛 줄무늬
    const TOOTH = [[0.13, 0.004, 0.06, 0.03], [0.3, -0.02, 0.064, 0.029], [0.52, -0.034, 0.058, 0.025], [0.74, -0.024, 0.045, 0.019], [0.94, 0.016, 0.026, 0.011], [1.09, 0.084, 0.002, 0.002]];
    const at = (z) => { let i = 0; while (i < 4 && TOOTH[i + 1][0] < z) i++; const t = (z - TOOTH[i][0]) / (TOOTH[i + 1][0] - TOOTH[i][0]); return [1, 2, 3].map((j) => TOOTH[i][j] + (TOOTH[i + 1][j] - TOOTH[i][j]) * t); };
    for (const z of [0.27, 0.37, 0.47, 0.57, 0.67, 0.77, 0.86]) both((s) => G.sweep([[0.86, 0.001], [0.5, 0.0075], [0.05, 0.0095], [-0.36, 0.001]].map(([t, r]) => { const zz = z - t * 0.045, [y, rz, rx] = at(zz); return { p: [s * k * rx * 1.02 * Math.sqrt(1 - t * t), g + (y + t * rz) * k, zz * k], r: r * k * (1.15 - z * 0.5), col: T.glow }; }), { seg: 5, ref: [1, 0, 0] }));
    // 뿌리의 흰 털
    for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2, c = Math.cos(a), s = Math.sin(a); horn(B, [[c * 0.024, g + s * 0.045, 0.06], [c * 0.05, g + s * 0.08, 0.035], [c * 0.056, g + s * 0.094, -0.012]], 0.016, i % 3 ? '#fff6e4' : TIGER, '#ffffff', { smooth: true, seg: 5 }); }
    return 1.09 * k;
  },
  // 첫 범의 힘줄 활: 꼬리처럼 줄무늬 진 활채, 끝에는 송곳니
  bow(B, G, T, k) {
    limbs(B, [[0.01, 0], [0.028, 0.1], [0.056, 0.24], [0.014, 0.41], [-0.085, 0.54], [-0.148, 0.605], [-0.15, 0.68]], k, (u, i) => ({ rz: 0.031 - u * 0.014, rx: 0.026 - u * 0.012, col: u < 0.08 ? '#fff6e4' : i % 4 === 1 ? INK : TIGER }), 10, 44);
    both((s) => {
      horn(B, [[0, g + 0.148 * k, s * 0.66 * k], [0, g + 0.13 * k, s * 0.74 * k], [0, g + 0.06 * k, s * 0.82 * k], [0, g - 0.01 * k, s * 0.845 * k]], 0.025 * k, '#e0c48c', '#ffffff', { smooth: true, seg: 9 });
      B.rod(0.026 * k, 0.026 * k, s * 0.665 * k - 0.01, s * 0.665 * k + 0.01, 10, T.guard, { pos: [0, g + 0.15 * k, 0] });
      for (let i = 0; i < 7; i++) horn(B, [[0, g - (0.02 + 0.01 * i) * k, s * (0.09 + i * 0.012) * k], [(i % 3 - 1) * 0.02, g - (0.06 + 0.01 * i) * k, s * (0.1 + i * 0.018) * k], [(i % 3 - 1) * 0.026, g - (0.09 + 0.006 * i) * k, s * (0.13 + i * 0.02) * k]], 0.012, '#fff6e4', '#ffffff', { smooth: true, seg: 5 });
    });
    // 한가운데: 금빛 눈
    B.orb(0.034 * k, T.guard, { pos: [0, g - 0.038 * k, 0], scale: [0.8, 0.8, 1.3] }, 12, 9); G.orb(0.021 * k, T.gem, { pos: [0, g - 0.056 * k, 0], scale: [1, 0.8, 1.4] }, 10, 8); B.box(0.006 * k, 0.012 * k, 0.034 * k, INK, { pos: [0, g - 0.072 * k, 0] });
    bowstring(G, T.glow, k);
  },
  // 첫 범의 등뼈 지팡이: 등뼈 마디를 꿴 자루 끝에 금빛 숨을 머금은 범의 머리뼈
  staff(B, G, T, k) {
    const top = 0.76 * k, cz = top + 0.13 * k;
    shaft(B, { ...T, wood: '#8a6a44' }, top, { wob: 0.002, r: 0.013 }); staffGrip(B, { ...T, accent: T.guard });
    for (let i = 0; i < 11; i++) { const z = top - 0.03 - i * 0.052 * k; if (z < 0.12) break; B.lathe([[0.012, -0.02], [0.027, -0.014], [0.021, 0], [0.027, 0.014], [0.012, 0.02]], 10, i % 2 ? '#fbf1d6' : '#ecdcb4', { rot: [PI / 2, 0, 0], pos: [0, g, z] }); horn(B, [[0, g + 0.02, z], [0, g + 0.044, z - 0.008], [0, g + 0.058, z - 0.026]], 0.009, '#ecdcb4', '#ffffff', { smooth: true, seg: 5 }); }
    // 머리뼈: 코가 위(+Z)를 본다
    B.sweep([[-0.08, 0, 0.035, 0.036], [-0.02, 0.006, 0.07, 0.066], [0.05, 0.004, 0.066, 0.064], [0.11, -0.012, 0.044, 0.044], [0.17, -0.02, 0.036, 0.034], [0.2, -0.022, 0.022, 0.022]].map(([z, y, rz, rx]) => ({ p: [0, g + y * k, cz + z * k], rx: rx * k, rz: rz * k, col: mix('#e8d6ac', '#fffaf0', (z + 0.1) * 2.6) })), { seg: 13, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
    both((s) => {
      G.orb(0.018 * k, T.glow, { pos: [s * 0.045 * k, g - 0.034 * k, cz + 0.062 * k] }, 10, 8); B.add(torus(0.022 * k, 0.007 * k), '#e0c890', { pos: [s * 0.047 * k, g - 0.036 * k, cz + 0.062 * k], rot: [PI / 2, s * 0.8, 0] });
      B.orb(0.026 * k, '#ecdcb4', { pos: [s * 0.062 * k, g - 0.005 * k, cz + 0.02 * k], scale: [0.7, 1, 1.7] }, 9, 7);
      horn(B, [[s * 0.024 * k, g - 0.046 * k, cz + 0.17 * k], [s * 0.026 * k, g - 0.085 * k, cz + 0.168 * k], [s * 0.022 * k, g - 0.115 * k, cz + 0.145 * k]], 0.0125 * k, '#fff3d0', '#ffffff', { smooth: true, seg: 7 });
      horn(B, [[s * 0.04 * k, g + 0.05 * k, cz - 0.02 * k], [s * 0.085 * k, g + 0.085 * k, cz - 0.01 * k], [s * 0.1 * k, g + 0.11 * k, cz + 0.03 * k]], 0.024 * k, TIGER, INK, { smooth: true, seg: 7 });
    });
    for (const [z, w] of [[0.0, 0.05], [0.032, 0.042], [0.064, 0.03]]) stripe(B, w * 1.36 * k, cz + z * k, 0.006 * k, 0.009 * k);
    G.orb(0.03 * k, T.glow, { pos: [0, g - 0.052 * k, cz + 0.12 * k], scale: [1, 0.8, 1.2] }, 10, 8);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * PI * 2, c = Math.cos(a), s = Math.sin(a); horn(B, [[c * 0.026 * k, g + s * 0.026 * k, cz - 0.07 * k], [c * 0.07 * k, g + s * 0.07 * k, cz - 0.1 * k], [c * 0.085 * k, g + s * 0.085 * k, cz - 0.17 * k]], 0.018 * k, i % 3 ? '#fff6e4' : TIGER, '#ffffff', { smooth: true, seg: 5, ref: [0, 0, 1] }); }
    return cz + 0.2 * k;
  },
  // 첫 범의 발톱 단검: 커다란 발톱 하나. 뿌리에 털과 금테
  dagger(B, G, T, k) {
    hilt(B, T, -0.07, 0.04, 0.019, 2); for (const z of [-0.05, -0.015, 0.02]) stripe(B, 0.0205, z, 0, 0.007); B.orb(0.022, T.guard, { pos: [0, g, -0.08] }, 10, 8);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * PI * 2, c = Math.cos(a), s = Math.sin(a); horn(B, [[c * 0.018, g + s * 0.028, 0.085], [c * 0.036, g + s * 0.052, 0.062], [c * 0.04, g + s * 0.06, 0.022]], 0.0125, i % 3 ? '#fff6e4' : TIGER, '#ffffff', { smooth: true, seg: 5 }); }
    B.sweep([[0.07, 0, 0.036, 0.022], [0.16, -0.028, 0.037, 0.02], [0.27, -0.04, 0.03, 0.016], [0.38, -0.022, 0.02, 0.01], [0.49, 0.036, 0.002, 0.002]].map(([z, y, rz, rx], i) => ({ p: [0, g + y * k, z * k], rx: rx * k, rz: rz * k, col: ['#2a1c14', '#4a3424', '#a88a58', '#f8ecc8', '#ffffff'][i] })), { seg: 10, ref: [1, 0, 0], capStart: 'flat', capEnd: 'round' });
    B.rod(0.026 * k, 0.026 * k, 0.088 * k, 0.106 * k, 12, T.guard, { pos: [0, g - 0.006 * k, 0], scale: [1, 1.5, 1] });
    both((s) => G.sweep([[0.13, -0.012, 0.001], [0.22, -0.034, 0.0065], [0.33, -0.03, 0.005], [0.44, 0.01, 0.001]].map(([z, y, r]) => ({ p: [s * 0.0195 * k * (1 - z * 0.9), g + y * k, z * k], r, col: T.glow })), { seg: 4, ref: [1, 0, 0] }));
    return 0.48 * k;
  },
};
// ------------------------------------------------------------------ 어둑시니: 밤을 뭉쳐 벼린 무기. 뿌리에서 커다란 두 눈이 뜨고, 끝으로 갈수록 그림자가 자란다
const NIGHT = ['#14102c', '#2a2562', '#4450c4', '#93a4ff'];
// 그림자 혀: 뿌리에서 자라 끝이 휘는 검은 불꽃
const gloom = (B, p, d, L, w, bend = 0.3, n = [0, 1, 0]) => { const m = Math.hypot(...d), u = d.map((v) => v / m); B.sweep([[0, 0.55], [0.28, 1], [0.6, 0.7], [1, 0.03]].map(([t, q], i) => ({ p: p.map((v, k) => v + u[k] * L * t + n[k] * L * bend * t * t), rx: w * q, rz: w * 0.34 * q + 0.0008, col: NIGHT[i] })), { seg: 7, ref: Math.abs(u[0]) > 0.8 ? [0, 0, 1] : [1, 0, 0], capStart: 'round', capEnd: 'round' }); };
// 치뜬 두 눈: 양옆에서 하나씩 보인다
const glare = (B, G, y, z, r, x = 0.024) => both((s) => { B.orb(r * 1.3, '#0e0a22', { pos: [s * x, g + y, z], scale: [0.5, 1, 1.12] }, 12, 9); G.orb(r, '#fff4cc', { pos: [s * (x + r * 0.34), g + y, z], scale: [0.5, 0.92, 1] }, 12, 9); B.orb(r * 0.36, '#14102c', { pos: [s * (x + r * 0.78), g + y - r * 0.1, z + r * 0.12], scale: [0.4, 1, 1] }, 8, 6); });
const eod = {
  // 그림자 칼: 물결치는 밤의 날. 등에서 그림자가 층층이 자란다
  sword(B, G, T, k) {
    hilt(B, T, -0.13, 0.07, 0.021, 5); B.orb(0.026, T.guard, { pos: [0, g, -0.145] }, 10, 8); G.orb(0.014, T.gem, { pos: [0, g, -0.172] }, 8, 6);
    B.orb(0.06, T.wood, { pos: [0, g + 0.004, 0.115], scale: [0.62, 1.15, 0.9] }, 14, 10); glare(B, G, 0.012, 0.12, 0.026, 0.03);
    both((s) => { gloom(B, [0, g + s * 0.045, 0.1], [0, s, -0.35], 0.13, 0.024, 0.5, [0, 0, 1]); gloom(B, [0, g + s * 0.03, 0.09], [0, s * 0.8, -1], 0.09, 0.016, 0.3, [0, s, 0]); });
    const st = [[0.13, -0.034, 0.034, 0.026], [0.24, -0.052, 0.03, 0.027], [0.36, -0.04, 0.042, 0.026], [0.5, -0.066, 0.028, 0.025], [0.64, -0.05, 0.046, 0.022], [0.79, -0.064, 0.034, 0.018], [0.94, -0.03, 0.05, 0.013], [1.1, 0.06, 0.066, 0.002]];
    B.add(bladeGeometry(scaleSt(st, k), T.metal, T.metal2, '#14102c'), null); glowBlade(G, T, st, k, 0.18, 1.0);
    for (const [z, L, w] of [[0.26, 0.17, 0.03], [0.42, 0.2, 0.033], [0.58, 0.21, 0.032], [0.74, 0.19, 0.028]]) gloom(B, [0, g + 0.026 * k, z * k], [0, 0.42, 1], L * k, w * k, 0.32);
    for (const [z, y, r] of [[0.33, 0, 0.012], [0.47, -0.02, 0.009], [0.6, 0.002, 0.013], [0.76, -0.016, 0.009], [0.88, 0.006, 0.011]]) both((s) => star(G, [s * 0.015 * k, g + y * k, z * k], r * k * 1.5, T.gem));
    return 1.1 * k;
  },
  // 그믐 활: 이지러진 달처럼 굽은 활채. 가운데 눈이 겨눈 곳을 본다
  bow(B, G, T, k) {
    limbs(B, [[0.008, 0], [0.05, 0.1], [0.1, 0.24], [0.062, 0.41], [-0.04, 0.54], [-0.13, 0.61], [-0.17, 0.7]], k, (u, i) => ({ rz: 0.036 - u * 0.022, rx: 0.025 - u * 0.014, col: mix(i % 5 === 2 ? '#3a46b4' : NIGHT[1], NIGHT[0], u < 0.2 ? 0.5 : u * 0.4) }), 10, 44);
    both((s) => { for (const [z, a, L, w] of [[0.12, 0.06, 0.16, 0.03], [0.24, 0.1, 0.19, 0.032], [0.36, 0.082, 0.18, 0.028], [0.48, 0.02, 0.14, 0.022]]) gloom(B, [0, g - a * k, s * z * k], [0, -0.55, s], L * k, w * k, 0.3, [0, -1, 0]); G.orb(0.013 * k, T.gem, { pos: [0, g + 0.17 * k, s * 0.7 * k] }, 9, 7); for (const [z, a] of [[0.18, 0.084], [0.3, 0.094], [0.42, 0.055]]) both((q) => star(G, [q * 0.022 * k, g - a * k, s * z * k], 0.017 * k, T.gem)); });
    B.orb(0.048 * k, T.wood, { pos: [0, g - 0.045 * k, 0], scale: [0.7, 0.9, 1.25] }, 13, 10); glare(B, G, -0.05 * k, 0, 0.026 * k, 0.026 * k);
    bowstring(G, T.glow, k);
  },
  // 눈 지팡이: 그림자 손이 받쳐 든 커다란 눈. 달무리처럼 별이 돈다
  staff(B, G, T, k) {
    const top = 0.72 * k, cz = top + 0.17 * k; shaft(B, T, top, { wob: 0.007 }); staffGrip(B, { ...T, accent: T.guard }); collar(B, T, top, 1.3);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2, c = Math.cos(a), s = Math.sin(a), l = i % 2 ? 0.92 : 1.15; horn(B, [[c * 0.02 * k, g + s * 0.02 * k, top], [c * 0.1 * k, g + s * 0.1 * k, top + 0.05 * k], [c * 0.118 * k, g + s * 0.118 * k, top + 0.16 * k * l], [c * 0.07 * k, g + s * 0.07 * k, top + 0.3 * k * l]], 0.027 * k, NIGHT[1], NIGHT[2], { smooth: true, seg: 7, ref: [-s, c, 0.001] }); }
    B.orb(0.092 * k, '#0e0a22', { pos: [0, g, cz] }, 18, 13); both((s) => { G.orb(0.072 * k, T.gem, { pos: [s * 0.036 * k, g, cz], scale: [0.86, 1, 1] }, 16, 12); B.orb(0.03 * k, '#14102c', { pos: [s * 0.084 * k, g, cz], scale: [0.62, 1.25, 1] }, 10, 8); });
    for (let i = 0; i < 7; i++) { const a = (i / 7) * PI * 2 + 0.4; both((s) => star(G, [s * 0.03 * k, g + Math.sin(a) * 0.17 * k, cz + Math.cos(a) * 0.17 * k], (i % 3 ? 0.02 : 0.032) * k, T.gem)); }
    for (const [dy, z, L] of [[1, -0.08, 0.16], [-1, -0.14, 0.14], [1, -0.24, 0.12]]) gloom(B, [0, g + dy * 0.014, top + z * k], [0, dy * 0.7, -1], L * k, 0.024 * k, 0.3, [0, dy, 0]);
    return cz + 0.18 * k;
  },
  // 밤톱 단검: 손톱처럼 휜 그림자 날에 눈 하나가 떠 있다
  dagger(B, G, T, k) {
    hilt(B, T, -0.07, 0.045, 0.018, 3); B.orb(0.02, T.guard, { pos: [0, g, -0.08] }, 9, 7);
    B.orb(0.04 * k, T.wood, { pos: [0, g, 0.075], scale: [0.62, 1.15, 0.85] }, 12, 9); glare(B, G, 0.006, 0.078, 0.02 * k, 0.018 * k);
    B.add(bladeGeometry(scaleSt([[0.09, -0.03, 0.026, 0.02], [0.17, -0.052, 0.012, 0.02], [0.27, -0.056, 0.004, 0.017], [0.37, -0.034, 0.012, 0.012], [0.49, 0.046, 0.05, 0.002]], k), T.metal, T.metal2, '#14102c'), null);
    glowBlade(G, T, [[0.09, -0.03, 0.026, 0.02], [0.17, -0.052, 0.012, 0.02], [0.27, -0.056, 0.004, 0.017], [0.37, -0.034, 0.012, 0.012], [0.49, 0.046, 0.05, 0.002]], k, 0.12, 0.42);
    for (const [z, L, w] of [[0.13, 0.12, 0.02], [0.21, 0.13, 0.02], [0.29, 0.11, 0.016]]) gloom(B, [0, g + 0.012 * k, z * k], [0, 0.55, 1], L * k, w * k, 0.34);
    both((s) => gloom(B, [0, g + s * 0.03 * k, 0.07], [0, s, -0.3], 0.07 * k, 0.014 * k, 0.5, [0, 0, 1]));
    return 0.49 * k;
  },
};
const SETS = { dok, gang, tig, eod };
export const RELIC_ARMS = Object.fromEntries(['sword', 'bow', 'staff', 'dagger'].map((kind) => [kind, Object.fromEntries(Object.keys(SETS).map((k) => [k, SETS[k][kind]]))]));
export { horn as relicHorn, flame as relicFlame, imp as relicImp, stripe as relicStripe, gloom as relicGloom, glare as relicGlare };

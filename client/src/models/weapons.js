// 무기 모델. 종류(환도·각궁·지팡이·비수)마다 여덟 단계와 꾸미기 하나씩, 저마다 다른 생김새를 가진다.
//   buildWeapon(kind, code) → { geometry, glow, tipZ }    code: '1'~'8' 또는 꾸미기 장비의 모양 이름
//   손잡이는 손 본의 (0, GRIP_Y, 0), 긴 축은 +Z
import * as THREE from 'three';
import { Builder, shade, mix } from './util.js';
import { GRIP_Y, TIER, bladeGeometry, scaleSt, blade, glowBlade, hilt, disc, tassel, both, flower, shaft, staffGrip, collar, talismans, orbHead, shard, sprig, snowStar } from './weaponkit.js';
import { SECOND } from './weapons2.js';

const PI = Math.PI;
const g = GRIP_Y;

// ------------------------------------------------------------------ 환도
const SWORD = {
  // 낡은 환도: 이가 빠지고 녹슨 짧은 칼. 나무 막이에 헝겊을 감았다
  1(B, G, T, k) {
    hilt(B, T, -0.09, 0.1, 0.018, 5);
    B.box(0.03, 0.085, 0.022, T.guard, { pos: [0, g, 0.108] });
    const st = [[0.115, -0.026, 0.024, 0.017], [0.33, -0.028, 0.026, 0.016], [0.345, -0.018, 0.026, 0.014], [0.37, -0.028, 0.027, 0.015], [0.6, -0.027, 0.032, 0.014], [0.615, -0.016, 0.033, 0.013], [0.64, -0.026, 0.035, 0.013], [0.8, -0.012, 0.045, 0.011], [0.875, 0.032, 0.044, 0.003]];
    blade(B, T, st, k);
    B.box(0.019, 0.02, 0.09, '#9a5a34', { pos: [0, g + 0.012, 0.47] });
    B.rod(0.0215, 0.0215, 0.02, 0.055, 8, '#d9cdb4', { pos: [0, g, 0] });
    return 0.875 * k;
  },
  // 무쇠 환도: 넓적하고 두꺼운 통짜 칼. 네모 막이
  2(B, G, T, k) {
    hilt(B, T, -0.1, 0.1, 0.02, 3);
    B.orb(0.026, T.guard, { pos: [0, g, -0.108], scale: [1, 1, 0.7] }, 8, 6);
    B.box(0.05, 0.11, 0.02, T.guard, { pos: [0, g, 0.108] });
    for (const sy of [1, -1]) B.box(0.054, 0.016, 0.026, shade(T.guard, 0.14), { pos: [0, g + sy * 0.05, 0.108] });
    const st = [[0.118, -0.038, 0.034, 0.02], [0.5, -0.044, 0.038, 0.019], [0.78, -0.05, 0.042, 0.017], [0.885, -0.046, 0.044, 0.015], [0.955, 0.034, 0.044, 0.004]];
    blade(B, T, st, k);
    B.box(0.0235, 0.012, 0.5, shade(T.metal, -0.16, 0.6), { pos: [0, g + 0.006, 0.42] });
    tassel(B, -0.125, T.accent, 0.06);
    return 0.955 * k;
  },
  // 강철 환도: 날렵하게 휜 외날과 둥근 코등이
  3(B, G, T, k) {
    hilt(B, T, -0.1, 0.1);
    B.orb(0.028, T.guard, { pos: [0, g, -0.108], scale: [1, 1, 0.78] }, 10, 8);
    disc(B, 0.062, 0.013, 0.106, T.guard); disc(B, 0.048, 0.018, 0.106, shade(T.guard, 0.14));
    B.box(0.021, 0.064, 0.03, shade(T.guard, 0.2), { pos: [0, g - 0.002, 0.128] });
    const st = [[0.118, -0.029, 0.025, 0.017], [0.44, -0.034, 0.024, 0.016], [0.72, -0.024, 0.036, 0.014], [0.87, 0.0, 0.056, 0.011], [0.975, 0.076, 0.082, 0.002]];
    blade(B, T, st, k);
    tassel(B, -0.125, T.accent);
    return 0.975 * k;
  },
  // 명장의 환도: 고리자루에 봉황 깃 막이, 칼등에 금테
  4(B, G, T, k) {
    hilt(B, T, -0.09, 0.1);
    B.add(new THREE.TorusGeometry(0.034, 0.0095, 8, 20), T.guard, { rot: [0, PI / 2, 0], pos: [0, g, -0.128] });
    B.orb(0.013, T.gem, { pos: [0, g, -0.128] }, 8, 6);
    for (const sy of [1, -1]) {
      B.sweep([[0, 0.108, 0.02], [0.05, 0.112, 0.019], [0.09, 0.14, 0.014], [0.108, 0.185, 0.004]].map(([y, z, r]) => ({ p: [0, g + sy * y, z], rx: r * 0.7, rz: r, col: T.guard })), { seg: 7, ref: [0, 0, 1], capStart: 'round', capEnd: 'round' });
      B.orb(0.011, T.accent, { pos: [0, g + sy * 0.056, 0.118], scale: [1.4, 1, 1] }, 8, 6);
    }
    B.orb(0.022, T.guard, { pos: [0, g, 0.112], scale: [1.1, 1, 0.9] }, 10, 8);
    const st = [[0.125, -0.03, 0.028, 0.018], [0.3, -0.036, 0.032, 0.017], [0.62, -0.033, 0.042, 0.015], [0.8, -0.022, 0.056, 0.013], [0.9, 0.01, 0.063, 0.01], [0.985, 0.068, 0.072, 0.002]];
    blade(B, T, st, k);
    B.sweep([[0.13, 0.029], [0.3, 0.033], [0.62, 0.043], [0.8, 0.057]].map(([z, y]) => ({ p: [0, g + y * k, z * k], rx: 0.0075, rz: 0.006, col: T.guard })), { seg: 6, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' });
    glowBlade(G, T, st, k, 0.17, 0.95);
    tassel(B, -0.16, T.accent, 0.1);
    return 0.985 * k;
  },
  // 산군의 환도: 범 머리 막이와 톱니처럼 갈라진 넓은 날
  5(B, G, T, k) {
    hilt(B, T, -0.1, 0.095);
    B.cone(0.02, 0.06, 6, '#fff3d6', { rot: [-PI / 2 - 0.5, 0, 0], pos: [0, g - 0.012, -0.12] });
    B.orb(0.024, T.guard, { pos: [0, g, -0.1] }, 8, 6);
    // 범 얼굴
    B.orb(0.05, T.wood, { pos: [0, g, 0.118], scale: [0.72, 1.12, 0.75] }, 12, 8);
    for (const sy of [1, -1]) {
      B.orb(0.018, T.wood, { pos: [0, g + sy * 0.052, 0.1], scale: [0.9, 1, 0.7] }, 8, 6);
      B.cone(0.011, 0.055, 6, '#fff3d6', { rot: [PI / 2 - sy * 0.2, 0, 0], pos: [0, g + sy * 0.03, 0.172] });
      for (const sx of [1, -1]) { B.orb(0.008, '#ffe9a0', { pos: [sx * 0.03, g + sy * 0.018, 0.14] }, 6, 5); B.box(0.006, 0.012, 0.04, '#2a1a12', { pos: [sx * 0.035, g + sy * 0.034, 0.112], rot: [sy * 0.5, 0, 0] }); }
    }
    const st = [[0.13, -0.034, 0.03, 0.02], [0.3, -0.046, 0.044, 0.018], [0.34, -0.046, 0.03, 0.017], [0.5, -0.05, 0.052, 0.017], [0.54, -0.05, 0.036, 0.016], [0.7, -0.048, 0.062, 0.015], [0.74, -0.046, 0.046, 0.014], [0.88, -0.022, 0.07, 0.012], [1.0, 0.066, 0.078, 0.002]];
    blade(B, T, st, k);
    for (const z of [0.24, 0.42, 0.6, 0.78]) B.orb(0.03, '#3a1a10', { pos: [0, g + 0.026, z * k], rot: [-0.6, 0, 0], scale: [0.28, 1, 0.24] }, 8, 6);
    glowBlade(G, T, st, k, 0.2, 0.96);
    return 1.0 * k;
  },
  // 천룡의 환도: 일곱 갈래 용의 뿔을 단 곧은 칼
  6(B, G, T, k) {
    hilt(B, T, -0.1, 0.095);
    B.orb(0.026, T.gem, { pos: [0, g, -0.118] }, 10, 8);
    for (let i = 0; i < 3; i++) { const a = (i / 3) * PI * 2 + 0.5; B.cone(0.009, 0.05, 5, T.guard, { rot: [PI / 2, 0, 0], pos: [Math.cos(a) * 0.022, g + Math.sin(a) * 0.022, -0.1] }); }
    for (const sy of [1, -1]) B.sweep([[0, 0.1, 0.02], [0.05, 0.1, 0.017], [0.095, 0.075, 0.013], [0.125, 0.03, 0.004]].map(([y, z, r]) => ({ p: [0, g + sy * y, z], rx: r * 0.75, rz: r, col: T.guard })), { seg: 7, ref: [0, 0, 1], capStart: 'round', capEnd: 'round' });
    B.orb(0.026, '#ffd76a', { pos: [0, g, 0.106], scale: [1, 1.1, 0.8] }, 10, 8);
    const st = [[0.12, -0.028, 0.028, 0.02], [0.5, -0.03, 0.03, 0.018], [0.8, -0.032, 0.032, 0.015], [0.9, -0.024, 0.024, 0.012], [1.03, -0.002, 0.002, 0.002]];
    blade(B, T, st, k);
    // 엇갈려 솟은 가지 날
    [[0.24, 1], [0.36, -1], [0.48, 1], [0.6, -1], [0.72, 1], [0.84, -1]].forEach(([z, sy], i) => {
      const L = 0.075 - i * 0.004;
      B.sweep([[0.022, 0, 0.013], [L * 0.72, 0.012, 0.012], [L, 0.05, 0.008], [L * 1.02, 0.1, 0.002]].map(([y, dz, r]) => ({ p: [0, g + sy * y * k, (z + dz) * k], rx: 0.006, rz: r, col: T.metal2 })), { seg: 6, ref: [0, 0, 1], capStart: 'round', capEnd: 'round' });
    });
    glowBlade(G, T, st, k, 0.17, 0.99);
    tassel(B, -0.14, T.accent, 0.11);
    return 1.03 * k;
  },
  // 흰뫼의 환도: 얼음을 깎은 넓은 날, 칼등마다 돋은 결정, 눈꽃 막이
  7(B, G, T, k) {
    hilt(B, T, -0.1, 0.09);
    shard(B, [0, g, -0.1], [0, 0, -1], 0.075, 0.02, T.wood);
    both((s) => { snowStar(B, [s * 0.017, g, 0.108], 0.072, T.guard, 0.0075); });
    B.orb(0.026, T.gem, { pos: [0, g, 0.108], scale: [1, 1, 0.9] }, 8, 6);
    both((s) => shard(B, [0, g + s * 0.03, 0.11], [0, s, 0.28], 0.09, 0.017, T.wood));
    const st = [[0.125, -0.036, 0.034, 0.024], [0.34, -0.05, 0.04, 0.022], [0.62, -0.055, 0.044, 0.019], [0.86, -0.05, 0.05, 0.015], [1.06, 0.034, 0.046, 0.002]];
    blade(B, T, st, k);
    [[0.18, 0.07], [0.29, 0.105], [0.42, 0.085], [0.55, 0.115], [0.69, 0.08], [0.8, 0.06]].forEach(([z, L], i) => shard(B, [0, g + 0.026 * k, z * k], [0, 1, 0.75], L * k, (i % 2 ? 0.016 : 0.012) * k, T.wood, '#e8f6ff', { flat: 0.62 }));
    glowBlade(G, T, st, k, 0.18, 1.01);
    for (const [y, z] of [[-0.05, -0.02], [-0.075, -0.06], [-0.11, -0.085]]) B.orb(0.017 + y * 0.03, i7(y), { pos: [0, g + y * 0.6, -0.1 + z * 0.5] }, 8, 6);
    return 1.06 * k;
  },
  // 봄맞이 환도: 버들잎처럼 휜 날을 덩굴이 감고, 제비 꼬리가 막이가 된다
  8(B, G, T, k) {
    hilt(B, T, -0.1, 0.095);
    both((s) => B.sweep([[0, -0.1, 0.012], [0.02, -0.135, 0.012], [0.03, -0.18, 0.003]].map(([y, z, r]) => ({ p: [0, g + s * y, z], rx: r * 0.6, rz: r, col: T.guard })), { seg: 6, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' }));
    // 제비 날개 막이
    both((s) => {
      B.sweep([[0, 0.1, 0.02], [0.05, 0.125, 0.021], [0.105, 0.12, 0.014], [0.155, 0.075, 0.002]].map(([y, z, r]) => ({ p: [0, g + s * y, z], rx: r * 0.6, rz: r, col: '#2a3560' })), { seg: 7, ref: [0, 0, 1], capStart: 'round', capEnd: 'round' });
      B.sweep([[0.01, 0.112, 0.008], [0.055, 0.14, 0.009], [0.1, 0.136, 0.003]].map(([y, z, r]) => ({ p: [0, g + s * y, z], rx: r * 1.4, rz: r, col: T.guard })), { seg: 6, ref: [0, 0, 1], capStart: 'round', capEnd: 'round' });
    });
    both((s) => flower(B, [s * 0.02, g, 0.11], 0.038, T.accent, 'x', s));
    const st = [[0.12, -0.022, 0.022, 0.018], [0.3, -0.052, 0.034, 0.019], [0.56, -0.056, 0.05, 0.017], [0.82, -0.022, 0.07, 0.013], [1.0, 0.05, 0.1, 0.008], [1.1, 0.128, 0.134, 0.002]];
    blade(B, T, st, k);
    const vine = []; for (let i = 0; i <= 22; i++) { const u = i / 22, a = u * PI * 5.4; vine.push({ p: [Math.cos(a) * 0.02 * k, g + (0.014 + Math.sin(a) * 0.03 + u * u * 0.05) * k, (0.13 + u * 0.66) * k], r: 0.0075 * (1.1 - u * 0.75), col: i % 2 ? '#5c9c48' : '#6fb052' }); }
    B.sweep(vine, { seg: 6, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
    [[0.22, 0.05, 1], [0.36, -0.03, -1], [0.5, 0.066, 1], [0.66, 0.0, -1], [0.76, 0.09, 1]].forEach(([z, y, s], i) => { both((q) => sprig(B, [q * 0.012, g + y * k, z * k], [0, s, 0.5], 0.07 * k, 0.017 * k, i % 2 ? '#a6e070' : '#7cc850', [q, 0, 0])); });
    for (const [z, y, r, c] of [[0.3, 0.044, 0.026, T.accent], [0.45, 0.06, 0.022, '#ffd84a'], [0.6, 0.066, 0.026, '#ffb4cc']]) both((s) => flower(B, [s * 0.016, g + y * k, z * k], r, c, 'x', s));
    glowBlade(G, T, st, k, 0.16, 1.05);
    tassel(B, -0.13, T.accent, 0.12);
    return 1.1 * k;
  },
  // 매화 검: 나뭇가지 같은 칼등을 따라 매화가 폈다
  plum(B, G, T, k) {
    const W = { ...TIER[3], metal: '#f6dfe6', metal2: '#ffffff', wrap: '#5a3340' };
    hilt(B, W, -0.1, 0.1);
    flower(B, [0, g, 0.112], 0.036, '#f27a9c', 'z'); disc(B, 0.034, 0.02, 0.1, '#5a3a2e');
    const st = [[0.118, -0.026, 0.022, 0.016], [0.5, -0.03, 0.026, 0.015], [0.8, -0.016, 0.044, 0.012], [0.97, 0.05, 0.056, 0.002]];
    blade(B, W, st, 1.05);
    B.sweep([[0.1, 0.03, 0.013], [0.25, 0.034, 0.011], [0.42, 0.026, 0.01], [0.6, 0.042, 0.009], [0.76, 0.05, 0.006], [0.86, 0.075, 0.002]].map(([z, y, r]) => ({ p: [0, g + y, z * 1.05], r, col: '#6a4434' })), { seg: 7, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
    for (const [z, y, r, c] of [[0.22, 0.05, 0.026, '#ff9dbb'], [0.38, 0.034, 0.022, '#ffd0dd'], [0.5, 0.05, 0.028, '#f27a9c'], [0.66, 0.06, 0.022, '#ffd0dd'], [0.8, 0.076, 0.024, '#ff9dbb']]) for (const sx of [1, -1]) flower(B, [sx * 0.014, g + y, z * 1.05], r, c, 'x', sx);
    tassel(B, -0.12, '#f27a9c', 0.1);
    return 1.02;
  },
};
const i7 = (y) => (y < -0.07 ? '#ffffff' : '#dfe9f6');
// ------------------------------------------------------------------ 각궁
// 손 +Z 가 활 길이, 과녁 쪽(팔 방향)이 -Y. ctl: [과녁 쪽으로 나온 정도, 길이 방향]
function limbs(B, ctl, k, ringOf, seg = 8, N = 28) {
  const half = ctl.map(([a, z]) => new THREE.Vector3(0, g - a * k, z * k));
  const pts = [...half.slice(1).reverse().map((v) => new THREE.Vector3(0, v.y, -v.z)), ...half];
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), zMax = ctl[ctl.length - 1][1] * k;
  const rings = [];
  for (let i = 0; i <= N; i++) { const v = curve.getPoint(i / N), u = Math.min(1, Math.abs(v.z) / zMax); rings.push({ p: [0, v.y, v.z], ...ringOf(u, i) }); }
  B.sweep(rings, { seg, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
}
const STRING_Y = 0.143, STRING_Z = 0.606;        // 시위 자리: 쏘는 동작이 이 자리를 잡는다
const bowstring = (B, col, k) => B.tube([0, g + STRING_Y * k, -STRING_Z * k], [0, g + STRING_Y * k, STRING_Z * k], 0.0035, 0.0035, 5, col);
const RECURVE = [[0, 0], [0.006, 0.09], [0.014, 0.24], [-0.024, 0.4], [-0.1, 0.53], [-0.152, 0.6], [-0.136, 0.655], [-0.1, 0.69]];
const BOW = {
  // 낡은 각궁: 나뭇가지를 휘어 노끈을 감은 활
  1(B, G, T, k) {
    limbs(B, [[0, 0], [0.004, 0.12], [-0.02, 0.28], [-0.07, 0.44], [-0.143, 0.606], [-0.166, 0.65]], k, (u, i) => ({ rz: 0.016 - u * 0.008 + (i % 5 === 0 ? 0.002 : 0), rx: 0.015 - u * 0.007, col: u < 0.1 ? T.wrap : (i % 7 === 0 ? shade(T.wood, -0.1) : shade(T.wood, u * 0.12)) }));
    for (const z of [-0.3, -0.27, 0.31, 0.34]) B.rod(0.0165, 0.0165, z - 0.008, z + 0.008, 8, '#d8c69a', { pos: [0, g + 0.024 * k, 0] });
    both((s) => B.tube([0, g + 0.045, s * 0.36], [0.03, g + 0.02, s * 0.43], 0.006, 0.003, 5, T.wood));
    bowstring(B, '#d9cba4', k);
  },
  // 무쇠 각궁: 쇠테를 두른 곧은 활채, 네모난 활고자
  2(B, G, T, k) {
    limbs(B, [[0.02, 0], [0.02, 0.1], [0.0, 0.26], [-0.06, 0.44], [-0.14, 0.59], [-0.12, 0.65]], k, (u) => ({ rz: 0.02 - u * 0.009, rx: 0.017 - u * 0.005, col: u < 0.1 ? T.wrap : u > 0.82 ? T.guard : (u > 0.3 && u < 0.4) || (u > 0.58 && u < 0.66) ? T.metal : shade(T.wood, u * 0.1) }));
    both((s) => { B.box(0.026, 0.03, 0.05, T.guard, { pos: [0, g + 0.128 * k, s * 0.63 * k], rot: [s * 0.5, 0, 0] }); B.rod(0.023, 0.023, s * 0.072 - 0.008, s * 0.072 + 0.008, 8, T.metal, { pos: [0, g - 0.02 * k, 0] }); });
    B.box(0.03, 0.02, 0.09, T.guard, { pos: [0, g - 0.036 * k, 0] });
    bowstring(B, '#f4efdf', k);
  },
  // 강철 각궁: 끝이 되휜 활
  3(B, G, T, k) {
    limbs(B, RECURVE, k, (u) => ({ rz: 0.018 - u * 0.009, rx: (u < 0.1 ? 0.016 : 0.0125) - u * 0.005, col: u < 0.1 ? T.accent : u > 0.86 ? T.guard : u > 0.8 ? T.accent : u > 0.3 && u < 0.36 ? T.guard : shade(T.wood, u * 0.14) }));
    both((s) => { B.rod(0.02, 0.02, s * 0.066 - 0.006, s * 0.066 + 0.006, 8, T.guard, { pos: [0, g - 0.005 * k, 0] }); B.orb(0.013, T.gem, { pos: [0, g + 0.103 * k, 0.69 * k * s] }, 8, 6); });
    bowstring(B, '#f4efdf', k);
  },
  // 명장의 각궁: 붉은 칠에 금 구름 장식, 크게 말린 활고자
  4(B, G, T, k) {
    limbs(B, [[0, 0], [0.012, 0.1], [0.034, 0.25], [-0.01, 0.41], [-0.09, 0.53], [-0.152, 0.605], [-0.15, 0.68], [-0.1, 0.735], [-0.05, 0.72], [-0.05, 0.685]], k, (u, i) => ({ rz: 0.021 - u * 0.012, rx: 0.016 - u * 0.007, col: u < 0.09 ? T.wrap : u > 0.84 ? T.guard : i % 6 === 0 ? T.guard : T.wood }), 8, 40);
    both((s) => {
      B.sweep([[0.03, 0.16, 0.004], [0.075, 0.2, 0.013], [0.085, 0.26, 0.013], [0.05, 0.3, 0.004]].map(([a, z, r]) => ({ p: [0, g - a * k, s * z * k], rx: r * 0.55, rz: r, col: T.guard })), { seg: 6, ref: [0, 0, 1], capStart: 'round', capEnd: 'round' });
      B.orb(0.014, T.gem, { pos: [0, g - 0.06 * k, s * 0.235 * k], scale: [1.3, 1, 1] }, 8, 6);
      B.tube([0, g + 0.05 * k, s * 0.7 * k], [0, g - 0.04, s * 0.7 * k], 0.005, 0.011, 6, T.accent);
    });
    bowstring(G, T.glow, k);
  },
  // 산군의 각궁: 범 무늬 활채에 엄니를 박았다
  5(B, G, T, k) {
    limbs(B, [[0, 0], [0.02, 0.1], [0.045, 0.22], [0.0, 0.4], [-0.09, 0.54], [-0.15, 0.61], [-0.12, 0.68], [-0.06, 0.73]], k, (u, i) => ({ rz: 0.027 - u * 0.014, rx: 0.019 - u * 0.008, col: u < 0.09 ? T.wrap : u > 0.88 ? '#fff3d6' : i % 3 === 0 ? '#2a1a12' : T.wood }), 8, 44);
    both((s) => {
      for (const [a, z, L] of [[0.055, 0.2, 0.085], [0.03, 0.32, 0.07], [-0.03, 0.45, 0.055]]) B.cone(0.013, L, 6, '#fff3d6', { rot: [PI - s * 0.55, 0, 0], pos: [0, g - (a + L * 0.4) * k, s * (z + 0.02) * k] });
      B.orb(0.017, T.gem, { pos: [0, g - 0.015, s * 0.1], scale: [1.2, 1, 1] }, 8, 6);
    });
    bowstring(G, T.glow, k);
  },
  // 천룡의 각궁: 용의 뿔을 맞댄 활, 지느러미 갈기
  6(B, G, T, k) {
    limbs(B, [[-0.01, 0], [0.02, 0.09], [0.06, 0.2], [0.03, 0.36], [-0.06, 0.5], [-0.15, 0.61], [-0.17, 0.7], [-0.12, 0.79]], k, (u, i) => ({ rz: 0.028 - u * 0.02, rx: 0.02 - u * 0.012, col: u < 0.09 ? T.wrap : u > 0.8 ? '#ffd76a' : i % 2 ? T.wood : shade(T.wood, 0.1) }), 8, 40);
    both((s) => {
      for (const [a, z, L] of [[0.07, 0.17, 0.1], [0.065, 0.25, 0.12], [0.045, 0.34, 0.1], [0.0, 0.43, 0.08]]) B.sweep([[0, 0, 0.016], [L * 0.6, 0.03, 0.013], [L, 0.09, 0.002]].map(([q, dz, r]) => ({ p: [0, g - (a - 0.01 + q) * k, s * (z + dz) * k], rx: 0.0055, rz: r, col: T.metal })), { seg: 6, ref: [0, 0, 1], capStart: 'round', capEnd: 'round' });
      B.sweep([[0.02, 0.5, 0.012], [0.1, 0.56, 0.01], [0.12, 0.64, 0.002]].map(([a, z, r]) => ({ p: [0, g - (a - 0.08) * k, s * z * k], r, col: '#ffd76a' })), { seg: 6, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
    });
    B.orb(0.026, T.guard, { pos: [0, g - 0.03, 0], scale: [0.9, 1, 1.6] }, 10, 8);
    G.orb(0.017, T.glow, { pos: [0, g - 0.056, 0] }, 8, 6);
    bowstring(G, T.glow, k);
  },
  // 흰뫼의 각궁: 순록의 뿔 같은 얼음 가지, 가운데의 흰 털
  7(B, G, T, k) {
    limbs(B, [[0, 0], [0.026, 0.09], [0.05, 0.2], [0.02, 0.36], [-0.07, 0.5], [-0.152, 0.61], [-0.19, 0.7], [-0.17, 0.8]], k, (u, i) => ({ rz: 0.026 - u * 0.017, rx: 0.021 - u * 0.012, col: u < 0.09 ? T.wrap : mix(T.wood, '#ffffff', Math.min(1, u * 1.15)) }), 6, 34);
    both((s) => {
      for (const [a, z, L, dz] of [[0.05, 0.16, 0.12, 0.2], [0.045, 0.27, 0.17, 0.55], [0.0, 0.4, 0.13, 0.7], [-0.08, 0.52, 0.1, 0.9]]) shard(B, [0, g - (a - 0.004) * k, s * z * k], [0, -1, s * dz], L * k, 0.017 * k, T.wood, '#d8f0ff', { flat: 0.6 });
      shard(B, [0, g - 0.13 * k, s * 0.335 * k], [0, -0.35, s], 0.085 * k, 0.011 * k, T.wood, '#e8f6ff', { flat: 0.6 });
      for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2; B.cone(0.011, 0.05, 5, i % 2 ? '#ffffff' : '#dfe8f4', { rot: [s > 0 ? PI / 2 - Math.sin(a) * 0.4 : -PI / 2 + Math.sin(a) * 0.4, 0, 0], pos: [Math.cos(a) * 0.022, g - 0.01 + Math.sin(a) * 0.022, s * 0.085] }); }
    });
    both((s) => snowStar(B, [s * 0.02, g - 0.02, 0], 0.036, '#ffffff', 0.005));
    G.orb(0.018, T.glow, { pos: [0, g - 0.04, 0] }, 8, 6);
    bowstring(G, T.glow, k);
  },
  // 봄맞이 각궁: 물오른 매화 가지를 휜 활. 새잎과 꽃이 돋고 끝에 제비가 앉았다
  8(B, G, T, k) {
    limbs(B, [[-0.01, 0], [0.01, 0.1], [0.05, 0.22], [0.035, 0.36], [-0.05, 0.5], [-0.146, 0.61], [-0.15, 0.7], [-0.08, 0.77], [-0.02, 0.76]], k, (u, i) => ({ rz: 0.023 - u * 0.014 + (i % 7 === 0 ? 0.004 : 0), rx: 0.021 - u * 0.013 + (i % 7 === 0 ? 0.003 : 0), col: u < 0.09 ? T.wrap : u > 0.88 ? T.guard : i % 7 === 0 ? shade(T.wood, 0.12) : T.wood }), 8, 44);
    both((s) => {
      for (const [a, z, d, L, c] of [[0.05, 0.17, -1, 0.1, '#7cc850'], [0.055, 0.26, -1, 0.12, '#a6e070'], [0.03, 0.34, 1, 0.075, '#7cc850'], [0.0, 0.42, -1, 0.11, '#8fd45a'], [-0.06, 0.51, -1, 0.09, '#a6e070'], [-0.12, 0.58, 1, 0.06, '#7cc850']]) both((q) => sprig(B, [q * 0.008, g - a * k, s * z * k], [0, d, s * 0.7], L * k, 0.019 * k, c, [q, 0, 0]));
      for (const [a, z, r, c] of [[0.066, 0.21, 0.03, T.accent], [0.05, 0.31, 0.024, '#ffd84a'], [0.012, 0.39, 0.03, '#ffb4cc'], [-0.09, 0.545, 0.024, T.accent]]) both((q) => flower(B, [q * 0.018, g - a * k, s * z * k], r, c, 'x', q));
      B.orb(0.014, T.guard, { pos: [0, g + 0.02 * k, s * 0.755 * k] }, 8, 6);
    });
    G.orb(0.015, T.glow, { pos: [0, g - 0.03, 0], scale: [1, 1, 1.6] }, 8, 6);
    bowstring(G, T.glow, k);
  },
  // 봉황 활: 붉은 날개깃을 겹겹이 펼친 활
  phoenix(B, G) {
    const k = 1.08;
    limbs(B, [[0, 0], [0.01, 0.1], [0.03, 0.24], [-0.02, 0.4], [-0.1, 0.53], [-0.15, 0.61], [-0.12, 0.68], [-0.07, 0.73]], k, (u) => ({ rz: 0.019 - u * 0.01, rx: 0.015 - u * 0.006, col: u < 0.09 ? '#7a1f24' : u > 0.85 ? '#ffd76a' : mix('#e8482f', '#ff9a3a', u) }), 8, 32);
    both((s) => {
      for (let i = 0; i < 7; i++) {
        const z = 0.12 + i * 0.066, a = [0.02, 0.028, 0.03, 0.015, -0.01, -0.04, -0.08][i], L = [0.09, 0.13, 0.155, 0.155, 0.14, 0.12, 0.09][i];
        B.sweep([[0, 0, 0.01], [L * 0.5, 0.035, 0.022], [L * 0.85, 0.08, 0.017], [L, 0.115, 0.002]].map(([q, dz, r], j) => ({ p: [0, g - (a + q) * k, s * (z + dz) * k], rx: 0.005, rz: r, col: mix(i % 2 ? '#d8302a' : '#f0602f', '#ffd76a', j / 3) })), { seg: 6, ref: [0, 0, 1], capStart: 'round', capEnd: 'round' });
      }
      B.orb(0.014, '#58d0c0', { pos: [0, g + 0.075 * k, 0.735 * k * s] }, 8, 6);
    });
    // 봉황 머리
    B.orb(0.026, '#ff9a3a', { pos: [0, g - 0.036, 0.012], scale: [0.85, 1.2, 1] }, 10, 8);
    B.cone(0.012, 0.05, 6, '#ffd76a', { rot: [PI, 0, 0], pos: [0, g - 0.085, 0.012] });
    bowstring(G, '#ffcf7a', k);
  },
};

// ------------------------------------------------------------------ 지팡이
const STAFF = {
  // 낡은 지팡이: 옹이 진 나무 뿌리. 끝이 말려 돌멩이를 감쌌다
  1(B, G, T, k) {
    const top = 0.8 * k;
    shaft(B, T, top, { wob: 0.014, knots: true, foot: null, r: 0.015 });
    B.rod(0.026, 0.026, -0.07, 0.07, 9, '#c9b48a', { pos: [0, g, 0] });
    B.sweep([[0, 0, 0.022], [0.05, 0.05, 0.02], [0.075, 0.12, 0.018], [0.04, 0.19, 0.015], [-0.03, 0.195, 0.012], [-0.055, 0.14, 0.009], [-0.02, 0.1, 0.004]].map(([y, z, r], i) => ({ p: [0, g + y * k, top + z * k], r, col: shade(T.wood, i * 0.02) })), { seg: 8, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
    B.orb(0.026, '#9aa4a0', { pos: [0, g + 0.012, top + 0.125 * k], scale: [0.9, 1, 1.1] }, 8, 6);
    B.tube([0, g + 0.03, top - 0.02], [0.035, g - 0.05, top - 0.16], 0.004, 0.01, 6, '#c9b48a');
    return top + 0.21 * k;
  },
  // 무쇠 지팡이: 쇠고리를 단 석장
  2(B, G, T, k) {
    const top = 0.82 * k;
    shaft(B, T, top, { wob: 0.003 }); staffGrip(B, T); collar(B, T, top);
    const cz = top + 0.12 * k;
    B.add(new THREE.TorusGeometry(0.088 * k, 0.013, 8, 24), T.metal, { rot: [0, PI / 2, 0], scale: [1, 1, 1.15], pos: [0, g, cz] });
    B.rod(0.01, 0.01, top, cz + 0.13 * k, 8, T.guard, { pos: [0, g, 0] });
    B.cone(0.02, 0.05, 8, T.guard, { rot: [PI / 2, 0, 0], pos: [0, g, cz + 0.13 * k] });
    both((s) => { for (const [y, z] of [[0.092, -0.02], [0.078, 0.05]]) B.add(new THREE.TorusGeometry(0.026, 0.005, 6, 14), shade(T.metal, 0.14), { rot: [0.3 * s, 0.2, 0], pos: [0, g + s * (y + 0.018) * k, cz + z * k - 0.012] }); });
    return top + 0.27 * k;
  },
  // 강철 지팡이: 초승달 고리가 구슬을 품는다
  3(B, G, T, k) {
    const top = 0.84 * k, cz = top + 0.118 * k, R = 0.092 * k;
    shaft(B, T, top); staffGrip(B, T); collar(B, T, top);
    B.add(new THREE.TorusGeometry(R, 0.016, 8, 22, PI * 1.5), T.guard, { rot: [0, PI / 2, -PI * 0.75], pos: [0, g, cz], color2: shade(T.guard, 0.18), axis: 2 });
    both((s) => B.cone(0.016, 0.05, 8, shade(T.guard, 0.18), { rot: [PI / 2, 0, 0], pos: [0, g + s * R * 0.707, cz + R * 0.707 + 0.02] }));
    orbHead(B, G, T, 0.05 * k, cz);
    talismans(B, top);
    B.tube([0.03, g, top - 0.02], [0.05, g - 0.02, top - 0.2], 0.008, 0.014, 7, T.accent, { color2: shade(T.accent, 0.2) });
    return cz + R;
  },
  // 명장의 지팡이: 금 연꽃이 등불 구슬을 받든다
  4(B, G, T, k) {
    const top = 0.84 * k, cz = top + 0.1 * k;
    shaft(B, T, top, { wob: 0.002 }); staffGrip(B, T); collar(B, T, top, 1.2);
    for (const [n, r, len, op, c] of [[8, 0.03, 0.14, 0.62, '#f08aa4'], [6, 0.026, 0.15, 0.32, '#ffd0dd']]) for (let i = 0; i < n; i++) {
      const a = (i / n) * PI * 2 + (n === 6 ? 0.3 : 0), dx = Math.cos(a), dy = Math.sin(a);
      B.sweep([[0, 0.4], [0.35, 1], [0.75, 0.8], [1, 0.08]].map(([t, w]) => ({ p: [dx * (0.02 + Math.sin(t * 1.4) * op * len * 0.75) * k, g + dy * (0.02 + Math.sin(t * 1.4) * op * len * 0.75) * k, top + 0.01 + t * len * 0.72 * k], rx: r * w * k, rz: 0.006, col: mix(c, '#fff3f6', t) })), { seg: 6, ref: [dx, dy, 0.001], capStart: 'round', capEnd: 'round' });
    }
    orbHead(B, G, T, 0.04 * k, cz + 0.02 * k);
    both((s) => { B.tube([0, g + s * 0.03, top - 0.01], [0, g + s * 0.075, top - 0.03], 0.006, 0.005, 6, T.guard); B.tube([0, g + s * 0.075, top - 0.03], [0, g + s * 0.075, top - 0.2], 0.005, 0.014, 7, T.accent); B.orb(0.011, T.guard, { pos: [0, g + s * 0.075, top - 0.05] }, 8, 6); });
    return cz + 0.08 * k;
  },
  // 산군의 지팡이: 범의 앞발이 불 구슬을 움켜쥐었다
  5(B, G, T, k) {
    const top = 0.84 * k, cz = top + 0.13 * k;
    const S = { ...T, wood: '#4a2a1c' };
    shaft(B, S, top, { r: 0.018 }); staffGrip(B, T);
    for (let i = 0; i < 6; i++) B.rod(0.0235, 0.0235, top - 0.3 + i * 0.05, top - 0.28 + i * 0.05, 9, i % 2 ? '#2a1a12' : T.wood, { pos: [0, g, 0] });
    B.orb(0.052, T.wood, { pos: [0, g, top + 0.02], scale: [1, 1, 0.8] }, 12, 8);
    B.lathe([[0.03, 0], [0.062, 0.012], [0.05, 0.04]], 12, '#fff3d6', { rot: [PI / 2, 0, 0], pos: [0, g, top - 0.035] });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * PI * 2 + PI / 4, dx = Math.cos(a), dy = Math.sin(a), q = (r, z, w, c) => ({ p: [dx * r * k, g + dy * r * k, top + z * k], r: w, col: c });
      B.sweep([q(0.03, 0.02, 0.022, T.wood), q(0.078, 0.06, 0.02), q(0.092, 0.115, 0.017), q(0.08, 0.15, 0.014)], { seg: 7, ref: [0.01, 0, 1], capStart: 'round', capEnd: 'round' });
      B.sweep([q(0.082, 0.145, 0.012, '#fff3d6'), q(0.07, 0.185, 0.009), q(0.04, 0.215, 0.002)], { seg: 6, ref: [0.01, 0, 1], capStart: 'round', capEnd: 'round' });
      B.orb(0.019, '#2a1a12', { pos: [dx * 0.09 * k, g + dy * 0.09 * k, top + 0.09 * k], scale: [1, 1, 0.5] }, 8, 6);
    }
    orbHead(B, G, T, 0.054 * k, cz);
    return cz + 0.1 * k;
  },
  // 천룡의 지팡이: 몸을 감아 오른 용이 여의주를 문다
  6(B, G, T, k) {
    const top = 0.84 * k, cz = top + 0.16 * k;
    shaft(B, { ...T, wood: '#1c1a3a' }, top, { wob: 0.002 }); staffGrip(B, T);
    const N = 26, pts = [];
    for (let i = 0; i <= N; i++) { const t = i / N, a = t * PI * 5, r = 0.03 + (t > 0.8 ? (t - 0.8) * 0.18 : 0); pts.push({ p: [Math.cos(a) * r, g + Math.sin(a) * r, top - 0.42 + t * 0.5 * k], r: 0.006 + Math.min(1, t * 1.6) * 0.013, col: i % 2 ? T.wood : shade(T.wood, 0.14) }); }
    B.sweep(pts, { seg: 7, ref: [0, 0, 1], capStart: 'round', capEnd: 'round' });
    // 용 머리
    const hy = g - 0.07 * k, hz = top + 0.075 * k;
    B.orb(0.04, T.wood, { pos: [0, hy, hz], scale: [0.9, 0.85, 1.2] }, 12, 8);
    B.orb(0.026, shade(T.wood, 0.1), { pos: [0, hy + 0.02, hz + 0.05], scale: [0.95, 0.6, 1.4], rot: [-0.5, 0, 0] }, 10, 8);
    for (const sx of [1, -1]) {
      B.sweep([[0.018, -0.02, -0.01, 0.009], [0.035, -0.055, -0.03, 0.008], [0.04, -0.07, -0.085, 0.002]].map(([x, y, z, r]) => ({ p: [sx * x, hy + y, hz + z], r, col: '#ffd76a' })), { seg: 6, ref: [0, 0, 1], capStart: 'round', capEnd: 'round' });
      B.orb(0.009, '#ffe9a0', { pos: [sx * 0.03, hy + 0.012, hz + 0.018] }, 6, 5);
    }
    B.add(new THREE.TorusGeometry(0.085 * k, 0.011, 7, 24, PI * 1.35), T.guard, { rot: [0, PI / 2, PI * 0.1], pos: [0, g, cz] });
    orbHead(B, G, T, 0.052 * k, cz);
    G.add(new THREE.TorusGeometry(0.07 * k, 0.003, 5, 26), T.glow, { rot: [0.5, 0.4, 0], pos: [0, g, cz] });
    return cz + 0.09 * k;
  },
  // 흰뫼의 지팡이: 모난 얼음 결정이 눈 구슬을 둘러섰다
  7(B, G, T, k) {
    const top = 0.84 * k, cz = top + 0.15 * k;
    shaft(B, { ...T, wood: '#3f5f92' }, top, { wob: 0.002 }); staffGrip(B, T); collar(B, T, top, 1.3);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * PI * 2, dx = Math.cos(a), dy = Math.sin(a), big = i % 2 === 0;
      shard(B, [dx * 0.03 * k, g + dy * 0.03 * k, top + 0.015], [dx * (big ? 0.62 : 0.95), dy * (big ? 0.62 : 0.95), 1], (big ? 0.24 : 0.13) * k, (big ? 0.021 : 0.016) * k, T.wood, '#d8f0ff');
    }
    for (let i = 0; i < 9; i++) { const a = (i / 9) * PI * 2; B.cone(0.014, 0.075, 5, i % 2 ? '#ffffff' : '#dfe8f4', { rot: [-PI / 2 + Math.sin(a) * 0.5, 0, 0], pos: [Math.cos(a) * 0.027, g + Math.sin(a) * 0.027, top - 0.035] }); }
    orbHead(B, G, T, 0.05 * k, cz);
    both((s) => { B.tube([0, g + s * 0.03, top - 0.03], [0, g + s * 0.06, top - 0.13], 0.004, 0.004, 5, T.guard); shard(B, [0, g + s * 0.06, top - 0.13], [0, s * 0.1, -1], 0.07, 0.012, T.metal); });
    return cz + 0.13 * k;
  },
  // 봄맞이 지팡이: 새순이 말려 오른 가지에 꽃등이 달리고 나비가 돈다
  8(B, G, T, k) {
    const top = 0.82 * k, cz = top + 0.135 * k;
    shaft(B, T, top, { wob: 0.01, knots: true }); staffGrip(B, T);
    B.sweep([[0, 0, 0.024], [0.06, 0.05, 0.022], [0.105, 0.13, 0.019], [0.085, 0.225, 0.016], [0.0, 0.27, 0.013], [-0.075, 0.225, 0.01], [-0.075, 0.165, 0.007], [-0.045, 0.15, 0.003]].map(([y, z, r], i) => ({ p: [0, g + y * k, top + z * k], r: r * k, col: mix(T.wood, '#6fb052', i / 7) })), { seg: 8, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
    for (const [y, z, dy, dz, L, c] of [[0.07, 0.06, 1, 0.3, 0.12, '#7cc850'], [0.112, 0.15, 1, 0.8, 0.13, '#a6e070'], [0.06, 0.25, 0.5, 1, 0.12, '#8fd45a'], [-0.03, 0.262, -0.5, 1, 0.1, '#a6e070'], [0.01, 0.0, -1, -0.1, 0.1, '#7cc850']]) both((q) => sprig(B, [q * 0.01, g + y * k, top + z * k], [0, dy, dz], L * k, 0.024 * k, c, [q, 0, 0]));
    for (const [y, z, r, c] of [[0.1, 0.105, 0.036, T.accent], [0.05, 0.245, 0.03, '#ffd84a'], [-0.07, 0.215, 0.026, '#ffb4cc'], [0.014, 0.02, 0.032, '#ffb4cc']]) both((q) => flower(B, [q * 0.02, g + y * k, top + z * k], r, c, 'x', q));
    // 꽃봉오리 등
    for (let i = 0; i < 5; i++) { const a = (i / 5) * PI * 2, dx = Math.cos(a), dy = Math.sin(a); B.sweep([[0, 0.02, 0.5], [0.4, 0.052, 1], [0.8, 0.056, 0.85], [1, 0.048, 0.08]].map(([t, r, w]) => ({ p: [dx * r * k, g + dy * r * k, cz - 0.05 * k + t * 0.095 * k], rx: 0.024 * w * k, rz: 0.005, col: mix(T.accent, '#fff0f5', t) })), { seg: 6, ref: [dx, dy, 0.001], capStart: 'round', capEnd: 'round' }); }
    orbHead(B, G, T, 0.037 * k, cz);
    // 나비 둘
    for (const [x, y, z, r, c] of [[0.075, -0.05, 0.06, 0.4, '#ffe36a'], [-0.07, 0.03, 0.2, -0.5, '#ffffff']]) both((s) => B.orb(0.02 * k, c, { pos: [x * k + s * 0.011 * k, g + y * k, cz - 0.1 * k + z * k], rot: [r, s * 0.7, 0], scale: [0.9, 0.18, 1.15] }, 8, 5));
    B.tube([0, g - 0.02, top - 0.05], [0, g - 0.055, top - 0.2], 0.006, 0.014, 7, T.accent, { color2: '#ffd0dd' });
    return top + 0.29 * k;
  },
  // 청사초롱 지팡이: 굽은 대 끝에 붉고 푸른 등을 달았다
  lantern(B, G, T0, k) {
    const T = { ...TIER[3], wood: '#7a4a2a', wrap: '#2a4a8a', accent: '#d8402f' }, top = 0.9;
    shaft(B, T, top, { wob: 0.003 }); staffGrip(B, T);
    B.sweep([[0, 0, 0.02], [0.01, 0.07, 0.018], [-0.03, 0.14, 0.015], [-0.1, 0.165, 0.012], [-0.155, 0.13, 0.008]].map(([y, z, r]) => ({ p: [0, g + y, top + z], r, col: T.wood })), { seg: 8, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
    // 등: 지팡이를 세우면 -Z 가 아래
    const ly = g - 0.155, lz = top + 0.02;
    B.tube([0, ly, top + 0.13], [0, ly, lz + 0.075], 0.003, 0.003, 5, '#3a2a20');
    B.rod(0.05, 0.04, lz + 0.062, lz + 0.078, 12, '#3a2420', { pos: [0, ly, 0] });
    B.lathe([[0.045, 0], [0.062, 0.02], [0.066, 0.05], [0.064, 0.066]], 16, '#2f5fc4', { rot: [PI / 2, 0, 0], pos: [0, ly, lz - 0.075] });
    B.lathe([[0.064, 0], [0.066, 0.018], [0.062, 0.05], [0.048, 0.07]], 16, '#e0402f', { rot: [PI / 2, 0, 0], pos: [0, ly, lz - 0.008] });
    B.rod(0.036, 0.046, lz - 0.09, lz - 0.075, 12, '#3a2420', { pos: [0, ly, 0] });
    for (const z of [0.05, -0.062]) G.add(new THREE.TorusGeometry(0.0655, 0.003, 5, 22), '#ffe9a0', { pos: [0, ly, lz + z * 0.2] });
    G.orb(0.03, '#ffe08a', { pos: [0, ly, lz - 0.1], scale: [1, 1, 0.4] }, 10, 6);
    B.tube([0, ly, lz - 0.1], [0, ly, lz - 0.21], 0.006, 0.013, 7, '#e8c35a');
    void k; void T0;
    return top + 0.17;
  },
};

// ------------------------------------------------------------------ 쌍비수
const DAGGER = {
  // 낡은 비수: 이 빠진 식칼에 가까운 칼
  1(B, G, T, k) {
    hilt(B, T, -0.07, 0.05, 0.017, 3);
    const st = [[0.055, -0.03, 0.018, 0.013], [0.17, -0.032, 0.019, 0.012], [0.18, -0.022, 0.019, 0.011], [0.2, -0.031, 0.019, 0.011], [0.3, -0.02, 0.019, 0.009], [0.355, 0.014, 0.018, 0.002]];
    blade(B, T, st, k);
    B.rod(0.0205, 0.0205, 0.03, 0.055, 8, '#d9cdb4', { pos: [0, g, 0] });
    return 0.355 * k;
  },
  // 무쇠 비수: 넓은 세모날
  2(B, G, T, k) {
    hilt(B, T, -0.06, 0.05, 0.018, 2);
    B.box(0.03, 0.03, 0.022, T.guard, { pos: [0, g, -0.07] });
    B.box(0.03, 0.105, 0.018, T.guard, { pos: [0, g, 0.056] });
    const st = [[0.064, -0.042, 0.042, 0.016], [0.16, -0.036, 0.036, 0.014], [0.3, -0.02, 0.02, 0.01], [0.385, -0.001, 0.001, 0.002]];
    blade(B, T, st, k);
    B.box(0.018, 0.01, 0.2, shade(T.metal, -0.18, 0.6), { pos: [0, g, 0.16] });
    return 0.385 * k;
  },
  // 강철 비수: 고리 달린 날렵한 칼
  3(B, G, T, k) {
    hilt(B, T, -0.06, 0.05, 0.017, 2);
    B.add(new THREE.TorusGeometry(0.019, 0.0065, 6, 14), T.guard, { rot: [0, PI / 2, 0], pos: [0, g, -0.082] });
    disc(B, 0.042, 0.012, 0.056, T.guard, 0.62, 14);
    const st = [[0.064, -0.024, 0.02, 0.013], [0.23, -0.025, 0.024, 0.011], [0.335, -0.008, 0.034, 0.008], [0.41, 0.035, 0.038, 0.002]];
    blade(B, T, st, k);
    B.orb(0.009, T.gem, { pos: [0, g, -0.082] }, 8, 6);
    return 0.41 * k;
  },
  // 명장의 비수: 물결치는 날과 나비 막이
  4(B, G, T, k) {
    hilt(B, T, -0.06, 0.05, 0.017, 2);
    B.orb(0.02, T.guard, { pos: [0, g, -0.074] }, 8, 6);
    both((s) => { B.orb(0.03, T.guard, { pos: [0, g + s * 0.036, 0.066], scale: [0.35, 1, 0.8], rot: [s * 0.4, 0, 0] }, 10, 6); B.orb(0.018, T.accent, { pos: [0, g + s * 0.034, 0.046], scale: [0.5, 1, 0.8] }, 8, 6); });
    const st = [[0.064, -0.02, 0.02, 0.014], [0.12, -0.032, 0.012, 0.013], [0.18, -0.014, 0.03, 0.012], [0.24, -0.03, 0.012, 0.011], [0.3, -0.01, 0.026, 0.01], [0.36, -0.016, 0.008, 0.007], [0.42, 0.0, 0.003, 0.002]];
    blade(B, T, st, k);
    glowBlade(G, T, st, k, 0.09, 0.4);
    return 0.42 * k;
  },
  // 산군의 비수: 앞으로 크게 휜 범의 발톱
  5(B, G, T, k) {
    hilt(B, T, -0.06, 0.05, 0.018, 2);
    B.add(new THREE.TorusGeometry(0.024, 0.008, 6, 16), T.guard, { rot: [0, PI / 2, 0], pos: [0, g, -0.086] });
    B.orb(0.032, T.wood, { pos: [0, g, 0.062], scale: [0.8, 1.15, 0.7] }, 10, 8);
    for (const y of [-0.022, 0, 0.022]) B.box(0.054, 0.006, 0.03, '#2a1a12', { pos: [0, g + y, 0.064] });
    const st = [[0.075, -0.03, 0.028, 0.017], [0.16, -0.028, 0.044, 0.015], [0.25, -0.034, 0.05, 0.013], [0.34, -0.062, 0.03, 0.011], [0.4, -0.098, -0.028, 0.008], [0.425, -0.125, -0.118, 0.002]];
    blade(B, T, st, k);
    glowBlade(G, T, st, k, 0.1, 0.415);
    return 0.42 * k;
  },
  // 천룡의 비수: 두 갈래로 갈라진 용의 이빨
  6(B, G, T, k) {
    hilt(B, T, -0.06, 0.05, 0.017, 2);
    G.orb(0.017, T.glow, { pos: [0, g, -0.08] }, 8, 6);
    both((s) => B.sweep([[0, 0.055, 0.014], [0.04, 0.05, 0.012], [0.07, 0.02, 0.009], [0.08, -0.02, 0.002]].map(([y, z, r]) => ({ p: [0, g + s * y, z], rx: r * 0.7, rz: r, col: T.guard })), { seg: 6, ref: [0, 0, 1], capStart: 'round', capEnd: 'round' }));
    const st = [[0.064, -0.026, 0.026, 0.016], [0.2, -0.03, 0.034, 0.014], [0.3, -0.03, 0.02, 0.011], [0.38, -0.022, 0.006, 0.008], [0.46, 0.012, 0.016, 0.002]];
    blade(B, T, st, k);
    B.sweep([[0.03, 0.15, 0.014], [0.062, 0.21, 0.013], [0.075, 0.28, 0.009], [0.068, 0.35, 0.002]].map(([y, z, r]) => ({ p: [0, g + y * k, z * k], rx: 0.006, rz: r, col: T.metal2 })), { seg: 6, ref: [0, 0, 1], capStart: 'round', capEnd: 'round' });
    glowBlade(G, T, st, k, 0.09, 0.43);
    return 0.46 * k;
  },
  // 흰뫼의 비수: 고드름 한 자루. 막이에 짧은 고드름이 돋았다
  7(B, G, T, k) {
    hilt(B, T, -0.06, 0.05, 0.017, 2);
    shard(B, [0, g, -0.06], [0, 0, -1], 0.055, 0.016, T.wood);
    B.orb(0.026, T.guard, { pos: [0, g, 0.06], scale: [0.9, 1.3, 0.7] }, 8, 6);
    both((s) => { shard(B, [0, g + s * 0.018, 0.058], [0, s, 0.5], 0.075, 0.013, T.wood); shard(B, [0, g + s * 0.012, 0.06], [0, s * 0.5, 1], 0.07, 0.01, T.wood); });
    const st = [[0.064, -0.034, 0.034, 0.024], [0.15, -0.03, 0.038, 0.022], [0.2, -0.036, 0.028, 0.02], [0.33, -0.022, 0.024, 0.014], [0.37, -0.024, 0.014, 0.012], [0.5, -0.001, 0.001, 0.002]];
    blade(B, T, st, k);
    glowBlade(G, T, st, k, 0.09, 0.47);
    return 0.5 * k;
  },
  // 봄맞이 비수: 제비의 두 갈래 꼬리를 닮은 날
  8(B, G, T, k) {
    hilt(B, T, -0.06, 0.05, 0.017, 2);
    B.orb(0.017, T.guard, { pos: [0, g, -0.072] }, 8, 6);
    both((s) => { sprig(B, [s * 0.006, g + 0.012, 0.058], [0, 1, 0.45], 0.085, 0.02, '#8fd45a', [s, 0, 0]); sprig(B, [s * 0.006, g - 0.012, 0.058], [0, -1, 0.45], 0.085, 0.02, '#a6e070', [s, 0, 0]); flower(B, [s * 0.017, g, 0.062], 0.03, T.accent, 'x', s); });
    const st = [[0.064, -0.016, 0.02, 0.015], [0.16, -0.042, 0.012, 0.014], [0.28, -0.056, -0.008, 0.011], [0.4, -0.046, -0.022, 0.007], [0.5, -0.014, -0.012, 0.002]];
    blade(B, T, st, k);
    B.add(bladeGeometry(scaleSt([[0.1, -0.006, 0.028, 0.013], [0.2, 0.018, 0.052, 0.011], [0.3, 0.036, 0.066, 0.008], [0.4, 0.064, 0.068, 0.002]], k), T.metal2, T.metal2, T.guard), null);
    glowBlade(G, T, st, k, 0.09, 0.47);
    B.tube([0, g, -0.08], [0, g - 0.03, -0.17], 0.005, 0.011, 6, T.accent);
    return 0.5 * k;
  },
  // 쌍부채: 활짝 펼친 접부채
  fan(B) {
    const N = 9, r0 = 0.06, r1 = 0.36, span = 2.1;
    B.rod(0.012, 0.014, -0.05, 0.05, 8, '#3a2420', { pos: [0, g, 0] });
    B.orb(0.017, '#e8c35a', { pos: [0, g, 0.04], scale: [1.2, 1, 1] }, 8, 6);
    for (let i = 0; i < N; i++) {
      const a0 = (i / N - 0.5) * span, a1 = ((i + 1) / N - 0.5) * span, am = (a0 + a1) / 2;
      const P = (a, r) => [Math.sin(a) * r, Math.cos(a) * r];       // (y, z)
      const strip = (ra, rb, col, x) => {
        const s = new THREE.BufferGeometry(), q = [P(a0, ra), P(a1, ra), P(a1, rb), P(a0, rb)], v = [];
        for (const sx of [1, -1]) { const ids = sx > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]; for (const id of ids) v.push(sx * x + (id === 0 || id === 3 ? 0.006 : -0.006), g + q[id][0], 0.03 + q[id][1]); }
        s.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); s.computeVertexNormals();
        B.add(s, col);
      };
      strip(0.15, r1 * 0.72, i % 2 ? '#d8302f' : '#e84a3a', 0.002);
      strip(r1 * 0.72, r1 * 0.94, i % 2 ? '#fff6e2' : '#ffffff', 0.002);
      strip(r1 * 0.94, r1, '#e8c35a', 0.0025);
      const [ry, rz] = P(am, r1 * 0.95), [sy, sz] = P(am, 0.0);
      B.tube([0, g + sy, 0.03 + sz], [0, g + ry, 0.03 + rz], 0.004, 0.003, 4, '#4a2a20');
    }
    for (const [a, r, s] of [[-0.55, 0.3, 0.02], [0.1, 0.3, 0.024], [0.62, 0.3, 0.018]]) for (const sx of [1, -1]) flower(B, [sx * 0.008, g + Math.sin(a) * r, 0.03 + Math.cos(a) * r], s, '#f27a9c', 'x', sx);
    B.tube([0, g, -0.05], [0, g - 0.03, -0.16], 0.005, 0.012, 6, '#e8c35a');
    void r0;
    return 0.38;
  },
};

export { GRIP_Y };
const KIND = { sword: SWORD, bow: BOW, staff: STAFF, dagger: DAGGER, ...SECOND };
const cache = new Map();
export function buildWeapon(kind, code) {
  // 둘째 무기는 꾸미기 무기를 들면 모두 'fine' 한 가지로 보인다
  const set = KIND[kind], id = Object.hasOwn(set, code) ? String(code) : set.fine && !(+code) ? 'fine' : '1', key = kind + ':' + id;
  if (cache.has(key)) return cache.get(key);
  const B = new Builder(null, { uv: true }), G = new Builder(), T = TIER[+id] || TIER[3];
  const tipZ = set[id](B, G, T, T.size) || 0;
  const out = { geometry: B.build(), glow: G.build(), tipZ };
  cache.set(key, out);
  return out;
}

let rodGeo = null;
// 연장: 곡괭이, 도끼, 괭이, 싸리비(자루가 +Z 로 뻗고 날은 끝에)
const toolGeo = {};
export function getToolGeometry(kind) {
  if (toolGeo[kind]) return toolGeo[kind];
  const B = new Builder(null, { uv: true }), y = GRIP_Y;
  B.sweep([-0.22, 0, 0.3, 0.6, 0.66].map((z, i) => ({ p: [0, y, z], rx: 0.017 + (i === 0 ? 0.006 : 0), rz: 0.022, col: '#9a6a3c' })), { seg: 8, ref: [0, 1, 0], capStart: 'round', capEnd: 'flat' });
  if (kind === 'pick') {
    B.box(0.05, 0.08, 0.075, '#4a4f5a', { pos: [0, y, 0.62] });
    for (const s of [-1, 1]) B.sweep([[0.03, 0], [0.14, 0.004], [0.25, -0.03], [0.33, -0.085]].map(([a, b], i) => ({ p: [0, y + s * a, 0.625 + b], rx: 0.02 - i * 0.0045, rz: 0.03 - i * 0.008, col: i > 2 ? '#e4ebf2' : '#77808e' })), { seg: 8, ref: [0, 0, 1], capEnd: 'round' });
  } else if (kind === 'hoe') {
    B.box(0.045, 0.06, 0.06, '#4a4f5a', { pos: [0, y, 0.63] });
    B.sweep([[0.02, 0], [0.1, 0.03], [0.17, 0.01], [0.24, -0.05]].map(([a, b], i) => ({ p: [0, y - a, 0.63 + b], rx: [0.018, 0.05, 0.085, 0.07][i], rz: 0.012, col: i > 2 ? '#dfe6ee' : '#6d7684' })), { seg: 8, ref: [0, 0, 1], capEnd: 'flat' });
  } else if (kind === 'broom') {
    B.sweep([0.6, 0.7, 0.95, 1.2].map((z, i) => ({ p: [0, y, z], rx: [0.026, 0.045, 0.1, 0.17][i], rz: [0.026, 0.035, 0.05, 0.06][i], col: ['#a8854a', '#b8945a', '#c8a566', '#a58248'][i] })), { seg: 10, ref: [0, 1, 0], capEnd: 'flat' });
    for (const z of [0.66, 0.74]) B.rod(0.047, 0.047, z - 0.012, z + 0.012, 10, '#7a4a30', { pos: [0, y, 0] });
  } else {
    B.box(0.055, 0.075, 0.1, '#4a4f5a', { pos: [0, y, 0.6] });
    B.prism([[-0.05, -0.03], [-0.05, 0.045], [-0.15, 0.1], [-0.19, 0.03], [-0.19, -0.06], [-0.15, -0.115]].map(([a, b]) => [b, a]), 0.026, '#8b95a4', { rot: [0, Math.PI / 2, 0], pos: [0, y, 0.6] });
    B.prism([[-0.15, 0.1], [-0.2, 0.035], [-0.2, -0.065], [-0.15, -0.115], [-0.17, -0.02]].map(([a, b]) => [b, a]), 0.014, '#eef4fa', { rot: [0, Math.PI / 2, 0], pos: [0, y, 0.6] });
  }
  return (toolGeo[kind] = B.build());
}
export function getRodGeometry() {
  if (!rodGeo) {
    const B = new Builder(null, { uv: true });
    B.sweep(Array.from({ length: 14 }, (_, i) => { const t = i / 13; return { p: [0, GRIP_Y, -0.12 + 2.42 * t], r: 0.016 - 0.0125 * t, col: i % 4 === 2 ? '#8a6636' : t > 0.8 ? '#e8d8a8' : '#caa254' }; }), { seg: 7, ref: [0, 1, 0], capEnd: 'flat' });
    B.rod(0.02, 0.02, -0.12, 0.1, 8, '#3a2a22', { pos: [0, GRIP_Y, 0] });
    for (const z of [0.6, 1.2, 1.75]) B.rod(0.012 - z * 0.003, 0.012 - z * 0.003, z - 0.012, z + 0.012, 8, '#6a4a2a', { pos: [0, GRIP_Y, 0] });
    rodGeo = B.build();
  }
  return rodGeo;
}

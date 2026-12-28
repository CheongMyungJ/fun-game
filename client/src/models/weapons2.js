// 각성하면 쥐는 둘째 무기: 월도(검객) · 창(궁사) · 쌍부채(도사) · 사슬낫(자객). 아홉 단계와 꾸미기 하나('fine')
//   좌표는 weapons.js 와 같다(손잡이 = (0, GRIP_Y, 0), 긴 축 = +Z, 날 = -Y)
//   월도와 창은 오른손이 원점을 쥐고 왼손은 자루의 아무 데나 짚는다(character.js 가 팔을 맞춘다)
//   사슬낫은 오른손의 낫만 여기서 짓고, 사슬과 추는 chain.js 가 그때그때 그린다
import * as THREE from 'three';
import { shade, mix } from './util.js';
import { relicHorn as horn, relicFlame as flame, relicImp as imp, relicGloom as gloom, relicGlare as glare } from './relicarms.js';
import { GRIP_Y, TIER, flower, collar, shard, sprig, snowStar, star, crescent, patchTail, DIPPER, PATCH, star5, comet } from './weaponkit.js';

const PI = Math.PI, g = GRIP_Y;
export const FINE = { size: 1.12, metal: '#ffe9f0', metal2: '#ffffff', guard: '#f0c860', wrap: '#7a2a4a', wood: '#5a2438', accent: '#ff8ab0', gem: '#ffb8d0', glow: '#ffb0cc' };
TIER.fine = FINE;

// ------------------------------------------------------------------ 굽은 칼날
// st: [[y, z, 날 쪽 폭, 등 쪽 폭, 두께]…] 가운뎃줄을 따라 마름모 단면을 잇는다(y 는 손잡이 축 기준)
function pathBlade(st, body, edge, spine, x0 = 0) {
  const cols = [new THREE.Color(spine), new THREE.Color(body), new THREE.Color(edge), new THREE.Color(body)];
  const ring = (i) => {
    const [y, z, we, ws, t] = st[i], a = st[Math.max(0, i - 1)], b = st[Math.min(st.length - 1, i + 1)];
    const ty = b[0] - a[0], tz = b[1] - a[1], l = Math.hypot(ty, tz) || 1, ny = -tz / l, nz = ty / l, m = (we - ws) / 2 * 0.3;
    return [[x0, g + y - ny * ws, z - nz * ws], [x0 + t / 2, g + y + ny * m, z + nz * m], [x0, g + y + ny * we, z + nz * we], [x0 - t / 2, g + y + ny * m, z + nz * m]];
  };
  const pos = [], col = [], put = (p, c) => { pos.push(p[0], p[1], p[2]); col.push(c.r, c.g, c.b); };
  for (let i = 0; i < st.length - 1; i++) {
    const A = ring(i), Bq = ring(i + 1);
    for (let k = 0; k < 4; k++) {
      const k2 = (k + 1) % 4;
      put(A[k], cols[k]); put(Bq[k2], cols[k2]); put(A[k2], cols[k2]);
      put(A[k], cols[k]); put(Bq[k], cols[k]); put(Bq[k2], cols[k2]);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
}
// 굽은 선을 촘촘하게 나눈다. 폭과 두께도 함께 부드럽게 잇는다
function smoothSt(st, n = 16) {
  const c = new THREE.CatmullRomCurve3(st.map((q) => new THREE.Vector3(q[0], q[1], 0)), false, 'centripetal'), out = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, v = c.getPoint(u), f = u * (st.length - 1), a = Math.min(st.length - 2, Math.floor(f)), r = f - a, e = r * r * (3 - 2 * r);
    out.push([v.x, v.y, ...[2, 3, 4].map((k) => st[a][k] + (st[a + 1][k] - st[a][k]) * e)]);
  }
  return out;
}
const scale2 = (st, k, z0) => st.map(([y, z, a, b, t]) => [y * k, z0 + (z - z0) * k, a * k, b * k, t]);
const steel = (B, T, st, n) => B.add(pathBlade(smoothSt(st, n), T.metal, T.metal2, shade(T.metal, -0.16, 0.6)), null);
const shine = (G, T, st, n, k = 0.4) => G.add(pathBlade(smoothSt(st.map(([y, z, a, b, t], i) => [y, z, a * (i === 0 || i === st.length - 1 ? 0.1 : k), b * (i === 0 || i === st.length - 1 ? 0.1 : k), t * 1.25]), n), T.glow, T.glow, T.glow), null);

// ------------------------------------------------------------------ 긴 자루
export function poleShaft(B, T, z0, z1, { r = 0.0165, rings = 0, wrap = [[-0.12, 0.12]], foot = true, col = T.wood, wob = 0 } = {}) {
  const pts = [];
  for (let i = 0; i <= 10; i++) { const u = i / 10; pts.push({ p: [Math.sin(u * 7) * wob, g + Math.cos(u * 5) * wob, z0 + (z1 - z0) * u], r: r + (wob && i % 3 === 1 ? 0.004 : 0), col: mix(col, shade(col, 0.1), u) }); }
  B.sweep(pts, { seg: 8, ref: [1, 0, 0], capStart: 'round', capEnd: 'flat' });
  for (const [a, b] of wrap) {
    B.rod(r * 1.3, r * 1.3, a, b, 9, T.wrap, { pos: [0, g, 0] });
    for (const z of [a, b]) B.rod(r * 1.5, r * 1.5, z - 0.006, z + 0.006, 9, T.accent, { pos: [0, g, 0] });
  }
  for (let i = 0; i < rings; i++) { const z = z1 - 0.1 - i * 0.075; B.rod(r * 1.4, r * 1.4, z - 0.011, z + 0.011, 9, T.guard, { pos: [0, g, 0] }); }
  if (foot) { B.rod(0.012, 0.022, z0 - 0.05, z0 + 0.04, 8, T.guard, { pos: [0, g, 0] }); B.cone(0.012, 0.05, 8, shade(T.guard, 0.14), { rot: [-PI / 2, 0, 0], pos: [0, g, z0 - 0.07] }); }
}
// 창날 밑에 늘어뜨린 붉은 술(상모)
function plume(B, z, col, n = 9, len = 0.17) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * PI * 2, cx = Math.cos(a), cy = Math.sin(a), c = i % 2 ? col : shade(col, 0.1);
    B.sweep([[0.02, 0, 0.008], [0.05, -0.04, 0.015], [0.052, -len * 0.7, 0.012], [0.036, -len, 0.003]].map(([d, dz, r]) => ({ p: [cx * d, g + cy * d, z + dz], r, col: c })), { seg: 5, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
  }
}
function cord(B, z, col, len) {
  B.tube([0, g - 0.016, z], [0, g - 0.075, z - 0.03], 0.005, 0.005, 6, col);
  B.orb(0.013, col, { pos: [0, g - 0.08, z - 0.032] }, 8, 6);
  B.tube([0, g - 0.086, z - 0.034], [0, g - 0.09 - len, z - 0.055], 0.007, 0.017, 7, col, { color2: shade(col, 0.2) });
}

// ------------------------------------------------------------------ 월도
// [y, z, 날, 등, 두께]: 자루 끝(z = 1)에서 시작해 끝이 뒤로 젖혀지는 초승달
const MOON = {
  1: [[0, 1.0, 0.03, 0.025, 0.02], [-0.004, 1.12, 0.055, 0.03, 0.019], [0, 1.3, 0.06, 0.03, 0.016], [0.045, 1.46, 0.04, 0.024, 0.01], [0.085, 1.54, 0.002, 0.002, 0.002]],
  2: [[0, 1.0, 0.03, 0.03, 0.022], [-0.012, 1.1, 0.078, 0.036, 0.021], [-0.01, 1.32, 0.08, 0.036, 0.018], [0.04, 1.5, 0.056, 0.03, 0.011], [0.1, 1.6, 0.002, 0.002, 0.002]],
  3: [[0, 1.0, 0.026, 0.026, 0.022], [-0.02, 1.12, 0.07, 0.034, 0.02], [-0.014, 1.34, 0.09, 0.034, 0.017], [0.05, 1.54, 0.066, 0.028, 0.011], [0.135, 1.65, 0.002, 0.002, 0.002]],
  4: [[0, 1.0, 0.026, 0.026, 0.022], [-0.028, 1.12, 0.07, 0.038, 0.021], [-0.026, 1.34, 0.105, 0.036, 0.018], [0.05, 1.56, 0.078, 0.03, 0.012], [0.165, 1.68, 0.002, 0.002, 0.002]],
  5: [[0, 1.0, 0.026, 0.03, 0.024], [-0.036, 1.12, 0.066, 0.044, 0.023], [-0.04, 1.34, 0.115, 0.042, 0.02], [0.045, 1.58, 0.09, 0.034, 0.013], [0.18, 1.72, 0.002, 0.002, 0.002]],
  6: [[0, 1.0, 0.024, 0.028, 0.022], [-0.05, 1.13, 0.062, 0.036, 0.021], [-0.06, 1.36, 0.115, 0.036, 0.018], [0.03, 1.6, 0.1, 0.03, 0.012], [0.21, 1.76, 0.002, 0.002, 0.002]],
  7: [[0, 1.0, 0.03, 0.034, 0.028], [-0.03, 1.12, 0.09, 0.05, 0.027], [-0.03, 1.36, 0.13, 0.05, 0.022], [0.03, 1.6, 0.1, 0.036, 0.014], [0.13, 1.79, 0.002, 0.002, 0.002]],
  8: [[0, 1.0, 0.02, 0.022, 0.022], [-0.045, 1.14, 0.075, 0.03, 0.021], [-0.07, 1.36, 0.105, 0.05, 0.018], [0.0, 1.62, 0.1, 0.046, 0.013], [0.24, 1.8, 0.002, 0.002, 0.002]],
  9: [[0, 1.0, 0.03, 0.03, 0.026], [-0.05, 1.14, 0.1, 0.03, 0.025], [-0.08, 1.38, 0.13, 0.02, 0.021], [0.0, 1.64, 0.085, 0.03, 0.013], [0.17, 1.76, 0.002, 0.002, 0.002]],
  10: [[0, 1.02, 0.026, 0.026, 0.026], [-0.05, 1.15, 0.075, 0.03, 0.024], [-0.085, 1.4, 0.115, 0.03, 0.02], [-0.02, 1.68, 0.095, 0.026, 0.013], [0.2, 1.86, 0.002, 0.002, 0.002]],
};
// 칼등의 돌기: 갈고리, 불꽃
const spur = (B, T, y, z, len, up) => B.add(pathBlade(smoothSt([[y, z, 0.02, 0.022, 0.014], [y + up * 0.55, z + len * 0.45, 0.014, 0.014, 0.011], [y + up, z + len * 0.6, 0.001, 0.001, 0.002]], 6), T.metal, T.metal2, T.metal), null);
function moon(id, more) {
  return (B, G, T, k) => {
    const st = scale2(MOON[id] || MOON[4], k, 1);
    poleShaft(B, T, -0.72, 1.0, id === 1 ? { wob: 0.005, wrap: [[-0.1, 0.1]] } : { rings: id >= 3 ? 2 : 1, wrap: [[-0.12, 0.12], [0.42, 0.56]] });
    collar(B, T, 0.99, id >= 4 ? 1.35 : 1.1);
    steel(B, T, st, 16);
    if (T.glow) shine(G, T, st, 14, 0.34);
    more?.(B, G, T, k);
    return 1 + (MOON[id] || MOON[4])[4][1] * k - k;
  };
}
const GLAIVE = {
  // 낡은 월도: 낫을 편 듯한 투박한 날을 노끈으로 묶었다
  1: moon(1, (B) => { for (const z of [0.9, 0.93, 0.96]) B.rod(0.0225, 0.0225, z - 0.01, z + 0.01, 8, '#d9cdb4', { pos: [0, g, 0] }); }),
  // 무쇠 월도: 두꺼운 날에 고리 하나
  2: moon(2, (B, G, T, k) => { B.add(new THREE.TorusGeometry(0.024, 0.006, 6, 16), T.guard, { rot: [0, PI / 2, 0], pos: [0, g + 0.045 * k, 1 + 0.34 * k] }); cord(B, 0.93, T.accent, 0.12); }),
  // 강철 월도: 푸른 술과 칼등의 갈고리
  3: moon(3, (B, G, T, k) => { spur(B, T, 0.02 * k, 1 + 0.2 * k, 0.12 * k, 0.09 * k); plume(B, 0.95, T.accent, 8, 0.14); }),
  // 명장의 월도: 금빛 구름 막이
  4: moon(4, (B, G, T, k) => {
    for (const s of [1, -1]) B.sweep([[0.02, 0, 0.013], [0.07, 0.02, 0.014], [0.09, 0.07, 0.01], [0.062, 0.09, 0.006]].map(([y, z, r]) => ({ p: [0, g + s * y, 1 + z], r, col: T.guard })), { seg: 7, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
    spur(B, T, 0, 1 + 0.22 * k, 0.13 * k, 0.12 * k); plume(B, 0.94, T.accent, 9, 0.17);
  }),
  // 산군의 월도: 범의 이빨이 날을 물었다
  5: moon(5, (B, G, T, k) => {
    B.orb(0.05, '#e08a2a', { pos: [0, g + 0.004, 0.985], scale: [0.8, 1, 1.15] }, 12, 9);
    for (const s of [1, -1]) { B.orb(0.013, '#2a1408', { pos: [s * 0.036, g + 0.026, 1.0] }, 8, 6); B.cone(0.012, 0.055, 6, '#fff6e0', { rot: [PI / 2, 0, 0], pos: [s * 0.02, g - 0.03, 1.055] }); B.orb(0.018, '#e08a2a', { pos: [s * 0.03, g + 0.052, 0.965] }, 8, 6); }
    for (let i = 0; i < 3; i++) B.box(0.092, 0.012, 0.012, '#3a1a10', { pos: [0, g + 0.03 - i * 0.004, 0.945 - i * 0.03] });
    spur(B, T, 0, 1 + 0.16 * k, 0.12 * k, 0.12 * k); spur(B, T, -0.01, 1 + 0.32 * k, 0.1 * k, 0.1 * k); plume(B, 0.92, '#3a1a10', 9, 0.16);
  }),
  // 용왕의 월도: 물결처럼 갈라진 칼등, 여의주
  6: moon(6, (B, G, T, k) => {
    for (const [z, u] of [[0.14, 0.12], [0.28, 0.1], [0.42, 0.075]]) spur(B, T, -0.035 * k, 1 + z * k, 0.14 * k, (u + 0.03) * k);
    for (const s of [1, -1]) B.sweep([[0.02, -0.03, 0.013], [0.07, 0.0, 0.014], [0.1, 0.06, 0.009], [0.085, 0.12, 0.003]].map(([y, z, r]) => ({ p: [0, g + s * y, 0.99 + z], r, col: T.guard })), { seg: 7, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
    G.orb(0.026, T.gem, { pos: [0, g, 1.02], scale: [1.4, 1, 1] }, 12, 8); plume(B, 0.93, T.accent, 10, 0.2);
  }),
  // 흰뫼의 월도: 칼등을 따라 얼음 결정이 돋은 두꺼운 날, 흰 털 술
  7: moon(7, (B, G, T, k) => {
    [[0.14, 0.11], [0.26, 0.15], [0.39, 0.12], [0.52, 0.09]].forEach(([z, L], i) => shard(B, [0, g + (0.02 + i * 0.012) * k, 1 + z * k], [0, 1, 0.7], L * k, 0.018 * k, T.wood, '#d8f0ff', { flat: 0.6 }));
    for (const s of [1, -1]) { shard(B, [0, g + s * 0.02, 0.985], [0, s, 0.35], 0.11, 0.018, T.wood); snowStar(B, [s * 0.028, g, 1.0], 0.05, '#ffffff', 0.006); }
    G.orb(0.024, T.gem, { pos: [0, g, 1.0], scale: [1.3, 1, 1] }, 10, 8); plume(B, 0.93, '#f4f8ff', 12, 0.2);
  }),
  // 봄맞이 월도: 버들잎 날과 자루를 감아 오른 덩굴, 꽃 막이
  8: moon(8, (B, G, T, k) => {
    const v = []; for (let i = 0; i <= 26; i++) { const u = i / 26, a = u * PI * 7; v.push({ p: [Math.cos(a) * 0.025, g + Math.sin(a) * 0.025, 0.56 + u * 0.44], r: 0.006 + u * 0.002, col: i % 2 ? '#5c9c48' : '#6fb052' }); }
    B.sweep(v, { seg: 5, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
    [[0.64, 1], [0.74, -1], [0.84, 1], [0.94, -1]].forEach(([z, d], i) => { for (const q of [1, -1]) sprig(B, [q * 0.012, g + d * 0.02, z], [0, d, 0.6], 0.085, 0.02, i % 2 ? '#a6e070' : '#7cc850', [q, 0, 0]); });
    for (const s of [1, -1]) { B.sweep([[0.02, 0.0, 0.016], [0.075, 0.025, 0.018], [0.125, 0.01, 0.01], [0.165, -0.04, 0.002]].map(([y, z, r]) => ({ p: [0, g + s * y, 0.99 + z], rx: r * 0.6, rz: r, col: '#2a3560' })), { seg: 7, ref: [0, 0, 1], capStart: 'round', capEnd: 'round' }); flower(B, [s * 0.026, g, 1.0], 0.044, T.accent, 'x', s); flower(B, [s * 0.014, g + 0.075 * k, 1 + 0.3 * k], 0.03, '#ffd84a', 'x', s); flower(B, [s * 0.014, g + 0.06 * k, 1 + 0.2 * k], 0.026, '#ffb4cc', 'x', s); }
    spur(B, T, 0.0, 1 + 0.36 * k, 0.12 * k, 0.12 * k); cord(B, 0.9, T.accent, 0.2);
  }),
  // 꿈쇠 월도: 큰 초승달 날에 북두칠성이 떴다
  9: moon(9, (B, G, T, k) => {
    crescent(B, [0, g + 0.01, 1.0], 0.078, 0.032, 0, T.guard);
    for (const q of [1, -1]) DIPPER.forEach(([u, v], i) => star(G, [q * 0.0135, g + (-0.085 - v * 0.03 + Math.max(0, u - 0.55) * 0.24) * k, 1 + (0.14 + u * 0.5) * k], (i % 3 ? 0.017 : 0.025) * k, T.gem));
    for (const [y, z] of [[-0.06, 0.2], [-0.055, 0.38]]) spur(B, T, y * k, 1 + z * k, 0.15 * k, 0.12 * k);
    patchTail(B, [0.012, g - 0.03, 0.94], [0.1, -1, -0.45], 0.26, 0.019, 0); patchTail(B, [-0.012, g - 0.03, 0.95], [-0.12, -1, -0.1], 0.2, 0.017, 3);
  }),
  // 별빛 월도: 두 갈래로 흐르는 자개 날, 날 밑의 큰 별과 꼬리
  10: moon(10, (B, G, T, k) => {
    for (const q of [1, -1]) { star5(B, [q * 0.014, g, 1.0], 0.1, T.guard, 'x', 0); for (const [y, z, r] of [[-0.075, 0.16, 0.022], [-0.105, 0.3, 0.034], [-0.09, 0.46, 0.024], [-0.03, 0.62, 0.03]]) star(G, [q * 0.0145, g + y * k, 1 + z * k], r * k, T.gem); }
    G.orb(0.025, T.gem, { pos: [0, g, 1.0], scale: [1.5, 1, 1] }, 12, 9);
    B.add(pathBlade(smoothSt([[0.02 * k, 1 + 0.08 * k, 0.01, 0.012, 0.012], [0.03 * k, 1 + 0.3 * k, 0.018, 0.016, 0.011], [0.075 * k, 1 + 0.5 * k, 0.014, 0.012, 0.008], [0.21 * k, 1 + 0.6 * k, 0.001, 0.001, 0.002]], 10), '#bcd0ff', T.metal2, '#bcd0ff'), null);
    for (const s of [1, -1]) comet(B, [s * 0.012, g - 0.02, 0.95], [s * 0.18, -0.55, -1], [0, 1, 0], 0.3, 0.014);
    B.add(new THREE.TorusGeometry(0.04, 0.006, 6, 24), '#e4ecff', { pos: [0, g, 0.9] });
  }),
  // 꾸미기: 연꽃 월도
  fine: moon('fine', (B, G, T, k) => {
    for (const [z, y, r, c] of [[1.0, 0.03, 0.036, '#ff9ab8'], [1.05, -0.024, 0.03, '#ffd0dd'], [0.93, 0.01, 0.028, '#ffb0c8']]) for (const s of [1, -1]) flower(B, [s * 0.024, g + y, z], r, c, 'x', s);
    spur(B, T, 0.02 * k, 1 + 0.24 * k, 0.12 * k, 0.09 * k); cord(B, 0.88, '#ff8ab0', 0.2);
  }),
};

// ------------------------------------------------------------------ 창
const LEAF = (w, z1, belly = 0.32) => [[0, 1.3, 0.016, 0.016, 0.026], [0, 1.3 + (z1 - 1.3) * belly, w, w, 0.024], [0, 1.3 + (z1 - 1.3) * 0.68, w * 0.62, w * 0.62, 0.017], [0, z1, 0.001, 0.001, 0.002]];
function lance(w, z1, belly, opts, more) {
  return (B, G, T, k) => {
    poleShaft(B, T, -0.62, 1.3, { r: 0.015, wrap: [[-0.12, 0.12]], ...opts });
    collar(B, T, 1.28, 0.95);
    const st = scale2(LEAF(w, z1, belly), k, 1.3);
    steel(B, T, st, 12);
    if (T.glow) shine(G, T, st, 10, 0.36);
    more?.(B, G, T, k);
    return 1.3 + (z1 - 1.3) * k;
  };
}
// 옆으로 뻗은 가지날
const branch = (B, T, z, len, bend, w = 0.02) => { for (const s of [1, -1]) B.add(pathBlade(smoothSt([[s * 0.014, z, w, w, 0.018], [s * (0.03 + len * 0.6), z + bend * 0.35, w * 0.85, w * 0.85, 0.014], [s * (0.03 + len), z + bend, 0.001, 0.001, 0.002]], 8), T.metal, T.metal2, T.metal), null); };
const SPEAR = {
  // 낡은 창: 대나무 자루에 묶은 쇠붙이
  1: lance(0.03, 1.5, 0.3, { wob: 0.004, col: '#a8945a', foot: false }, (B) => { for (const z of [1.2, 1.23, 1.26]) B.rod(0.02, 0.02, z - 0.01, z + 0.01, 8, '#d9cdb4', { pos: [0, g, 0] }); }),
  // 무쇠 창: 넓적한 잎 모양 날
  2: lance(0.052, 1.58, 0.3, { rings: 1 }, (B, G, T) => { cord(B, 1.2, T.accent, 0.1); }),
  // 강철 창: 붉은 술을 단 군졸의 창
  3: lance(0.044, 1.64, 0.26, { rings: 2 }, (B, G, T) => { plume(B, 1.26, '#e0453a', 9, 0.18); }),
  // 명장의 창: 낫처럼 굽은 가지날
  4: lance(0.044, 1.66, 0.3, { rings: 3 }, (B, G, T, k) => { branch(B, T, 1.33, 0.1 * k, 0.1 * k); plume(B, 1.24, T.accent, 9, 0.18); }),
  // 산군의 창: 세 갈래 발톱
  5: lance(0.046, 1.7, 0.3, { rings: 3 }, (B, G, T, k) => {
    branch(B, T, 1.31, 0.085 * k, 0.2 * k, 0.024);
    B.orb(0.036, '#e08a2a', { pos: [0, g, 1.29], scale: [0.85, 1, 1.1] }, 10, 8); plume(B, 1.22, '#3a1a10', 9, 0.18);
  }),
  // 용왕의 창: 물살이 휘감은 세모날
  6: lance(0.056, 1.76, 0.24, { rings: 2 }, (B, G, T, k) => {
    branch(B, T, 1.33, 0.12 * k, 0.03 * k, 0.022); branch(B, T, 1.4, 0.06 * k, 0.1 * k, 0.016);
    const c = []; for (let i = 0; i <= 18; i++) { const u = i / 18, a = u * PI * 5; c.push({ p: [Math.cos(a) * 0.026, g + Math.sin(a) * 0.026, 0.72 + u * 0.5], r: 0.007 * (0.4 + u), col: T.accent }); }
    B.sweep(c, { seg: 5, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
    G.orb(0.022, T.gem, { pos: [0, g, 1.31], scale: [1.3, 1, 1] }, 10, 8); plume(B, 1.24, T.guard, 10, 0.2);
  }),
  // 흰뫼의 창: 여섯모 고드름 날과 눈꽃 받침
  7: lance(0.05, 1.8, 0.2, { rings: 2 }, (B, G, T, k) => {
    for (let i = 0; i < 4; i++) { const a = (i / 4) * PI * 2; shard(B, [Math.cos(a) * 0.016, g + Math.sin(a) * 0.016, 1.3], [Math.cos(a) * 0.8, Math.sin(a) * 0.8, 1], (i % 2 ? 0.17 : 0.1) * k, 0.016 * k, T.wood); }
    for (const s of [1, -1]) snowStar(B, [s * 0.022, g, 1.25], 0.052, '#ffffff', 0.006);
    G.orb(0.02, T.gem, { pos: [0, g, 1.27], scale: [1.4, 1, 1] }, 10, 8); plume(B, 1.2, '#f4f8ff', 12, 0.2);
  }),
  // 봄맞이 창: 새순처럼 벌어진 날, 가지에 핀 꽃
  8: lance(0.05, 1.78, 0.36, { rings: 0, wob: 0.004 }, (B, G, T, k) => {
    branch(B, T, 1.34, 0.075 * k, 0.17 * k, 0.026);
    [[1.27, 1], [1.21, -1], [1.12, 1], [1.02, -1]].forEach(([z, d], i) => { for (const q of [1, -1]) sprig(B, [q * 0.01, g + d * 0.014, z], [0, d, 0.75], 0.1, 0.022, i % 2 ? '#a6e070' : '#7cc850', [q, 0, 0]); });
    for (const [z, y, r, c] of [[1.3, 0, 0.042, T.accent], [1.16, 0.02, 0.03, '#ffd84a'], [1.06, -0.016, 0.028, '#ffb4cc']]) for (const s of [1, -1]) flower(B, [s * 0.02, g + y, z], r, c, 'x', s);
    cord(B, 1.0, T.accent, 0.22);
  }),
  // 꿈쇠 창: 별똥별이 꽂힌 창. 날 밑에 초승달이 걸렸다
  9: lance(0.046, 1.86, 0.26, { rings: 2 }, (B, G, T, k) => {
    crescent(B, [0, g, 1.36], 0.1 * k, 0.04 * k, 0, T.guard); crescent(B, [0, g, 1.36], 0.084 * k, 0.014 * k, 0, T.metal2);
    for (const q of [1, -1]) { star(G, [q * 0.026, g, 1.34], 0.052 * k, T.gem); DIPPER.forEach(([u, v]) => star(G, [q * 0.017, g + v * 0.018 * k, 1.3 + (0.13 + u * 0.3) * k], 0.014 * k, T.gem)); }
    patchTail(B, [0.012, g - 0.03, 1.24], [0.1, -1, -0.5], 0.24, 0.018, 0); patchTail(B, [-0.012, g - 0.03, 1.25], [-0.14, -1, -0.15], 0.19, 0.016, 3);
  }),
  // 별빛 창: 별똥별이 그대로 날이 되었다. 혼천의 고리와 뒤로 흐르는 꼬리
  10: lance(0.05, 1.92, 0.3, { rings: 1 }, (B, G, T, k) => {
    for (const q of [1, -1]) { star5(B, [q * 0.012, g, 1.36], 0.115 * k, T.guard, 'x', 0); star(G, [q * 0.0175, g, 1.62], 0.03 * k, T.gem); star(G, [q * 0.0155, g, 1.74], 0.02 * k, T.gem); }
    G.orb(0.026, T.gem, { pos: [0, g, 1.36], scale: [1.5, 1, 1] }, 12, 9);
    B.add(new THREE.TorusGeometry(0.085 * k, 0.0065, 6, 30), '#e4ecff', { rot: [0.5, 0, 0], pos: [0, g, 1.36] });
    for (const s of [1, -1]) comet(B, [0, g + s * 0.03, 1.27], [0, s * 0.4, -1], [0, s, 0], 0.3, 0.013);
  }),
  // 꾸미기: 매화 가지 창
  fine: lance(0.04, 1.66, 0.3, { rings: 1 }, (B, G, T) => {
    for (const [z, a, r, c] of [[1.24, 0.5, 0.034, '#ff9ab8'], [1.17, 2.6, 0.028, '#ffd0dd'], [1.1, 4.4, 0.026, '#ff9ab8'], [0.98, 1.2, 0.022, '#ffc2d4']]) flower(B, [Math.cos(a) > 0 ? 0.016 : -0.016, g + Math.sin(a) * 0.014, z], r, c, 'x', Math.cos(a) > 0 ? 1 : -1);
    cord(B, 1.04, '#ff8ab0', 0.22);
  }),
};

// ------------------------------------------------------------------ 부채
// 활짝 펼친 접부채. inner/outer: 종이 색, rim: 테, rib: 살, blade: 살 끝의 칼날 길이
export function fan({ N = 9, r1 = 0.36, span = 2.15, inner, outer, rim, rib, blade = 0, spots = null, stars = null, lights = null, glowRim = false, wavy = 0, airy = false }) {
  return (B, G, T, k) => {
    const R = r1 * k, P = (a, r) => [Math.sin(a) * r, Math.cos(a) * r];
    B.rod(0.012, 0.015, -0.05, 0.05, 8, rib, { pos: [0, g, 0] });
    B.orb(0.018, T.guard, { pos: [0, g, 0.04], scale: [1.2, 1, 1] }, 8, 6);
    const strip = (Bq, a0, a1, ra, rb, col, x) => {
      const s = new THREE.BufferGeometry(), q = [P(a0, ra), P(a1, ra), P(a1, rb), P(a0, rb)], v = [];
      for (const sx of [1, -1]) for (const id of sx > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) v.push(sx * x + (id === 0 || id === 3 ? 0.006 : -0.006), g + q[id][0], 0.03 + q[id][1]);
      s.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); s.computeVertexNormals();
      if (airy) { const nr = s.attributes.normal, m = (a0 + a1) / 2; for (let i = 0; i < nr.count; i++) { const v = new THREE.Vector3(nr.getX(i) * 0.42, nr.getY(i) + Math.sin(m) * 0.9, nr.getZ(i) + Math.cos(m) * 0.9).normalize(); nr.setXYZ(i, v.x, v.y, v.z); } }      // 얇은 종이: 어느 쪽에서 보아도 빛이 비쳐 환하다
      Bq.add(s, col);
    };
    for (let i = 0; i < N; i++) {
      const a0 = (i / N - 0.5) * span, a1 = ((i + 1) / N - 0.5) * span, am = (a0 + a1) / 2, r = R * (1 + (wavy && i % 2 ? wavy : 0));
      strip(B, a0, a1, 0.13 * k, r * 0.7, Array.isArray(inner) ? inner[(i * 5 + 1) % inner.length] : i % 2 ? inner : shade(inner, 0.06), 0.002);
      if (Array.isArray(inner)) strip(B, a0, a1, r * 0.4, r * 0.55, inner[(i * 5 + 3) % inner.length], 0.0032);
      strip(B, a0, a1, r * 0.7, r * 0.93, i % 2 ? outer : shade(outer, 0.05), 0.002);
      strip(glowRim ? G : B, a0, a1, r * 0.93, r, rim, 0.0025);
      const [ry, rz] = P(am, r * 0.97);
      B.tube([0, g, 0.03], [0, g + ry, 0.03 + rz], 0.0045, 0.003, 4, rib);
      if (blade) { const [y0, z0] = P(am, r * 0.95), [y1, z1] = P(am, r * 0.95 + blade * k); B.add(pathBlade([[y0, 0.03 + z0, 0.02, 0.02, 0.01], [(y0 + y1) / 2, 0.03 + (z0 + z1) / 2, 0.013, 0.013, 0.008], [y1, 0.03 + z1, 0.001, 0.001, 0.002]], T.metal, T.metal2, T.metal), null); }
    }
    for (const [a, r, s] of stars || []) for (const sx of [1, -1]) snowStar(B, [sx * 0.007, g + Math.sin(a) * r * k, 0.03 + Math.cos(a) * r * k], s * k, '#5f9bdc', 0.004);
    for (const [a, r, s] of lights || []) for (const sx of [1, -1]) star(G, [sx * 0.007, g + Math.sin(a) * r * k, 0.03 + Math.cos(a) * r * k], s * k, T.gem);
    for (const [a, r, s, c] of spots || []) for (const sx of [1, -1]) flower(B, [sx * 0.008, g + Math.sin(a) * r * k, 0.03 + Math.cos(a) * r * k], s * k, c, 'x', sx);
    B.tube([0, g, -0.05], [0, g - 0.03, -0.16], 0.005, 0.012, 6, T.accent);
    return R + 0.03 + blade * k;
  };
}
const FAN = {
  1: fan({ N: 7, r1: 0.3, span: 1.9, inner: '#d9c8a0', outer: '#cbb688', rim: '#8a6a44', rib: '#6a4a2c' }),
  2: fan({ N: 8, r1: 0.33, inner: '#5a6472', outer: '#79879a', rim: '#d8e2ec', rib: '#2c2c38', blade: 0.03 }),
  3: fan({ inner: '#2f62b0', outer: '#f4f0e6', rim: '#c9a23f', rib: '#22304f', spots: [[-0.6, 0.27, 0.017, '#7ab8f0'], [0.45, 0.28, 0.02, '#7ab8f0']] }),
  4: fan({ N: 10, r1: 0.38, inner: '#c8342e', outer: '#fff3dc', rim: '#e8c35a', rib: '#5a1a1c', blade: 0.045, spots: [[-0.7, 0.28, 0.02, '#f27a9c'], [0, 0.29, 0.024, '#f27a9c'], [0.7, 0.28, 0.02, '#f27a9c']] }),
  5: fan({ N: 11, r1: 0.4, inner: '#e08a2a', outer: '#3a1a10', rim: '#ffcf5a', rib: '#3a1a10', blade: 0.06, wavy: 0.05 }),
  6: fan({ N: 11, r1: 0.42, span: 2.3, inner: '#1f6f74', outer: '#8af0e2', rim: '#4affe0', rib: '#2a1050', blade: 0.06, glowRim: true, wavy: 0.09 }),
  7: fan({ N: 9, r1: 0.43, span: 2.2, inner: '#3f6fb0', outer: '#eaf6ff', rim: '#8fd4ff', rib: '#1f3a68', blade: 0.085, glowRim: true, stars: [[-0.72, 0.27, 0.042], [0, 0.29, 0.052], [0.72, 0.27, 0.042]] }),
  8: fan({ N: 13, r1: 0.43, span: 2.4, inner: '#8fd45a', outer: '#fff8dc', rim: '#ffd25e', rib: '#2c6a40', blade: 0.03, wavy: 0.06, spots: [[-0.95, 0.3, 0.022, '#ffd84a'], [-0.5, 0.32, 0.03, '#ff86ac'], [0, 0.3, 0.024, '#ffb4cc'], [0.45, 0.33, 0.03, '#ff86ac'], [0.95, 0.3, 0.022, '#ffd84a'], [-0.2, 0.2, 0.017, '#ffffff'], [0.3, 0.19, 0.017, '#ffffff']] }),
  // 꿈쇠 부채: 조각보로 이은 속지와 별이 뜬 밤하늘
  9: fan({ N: 12, r1: 0.45, span: 2.35, inner: [PATCH[0], PATCH[1], PATCH[2], PATCH[3], PATCH[4], PATCH[5]], outer: '#2f3568', rim: '#c0a8ff', rib: '#f3cf6a', blade: 0.055, glowRim: true, lights: [[-0.98, 0.37, 0.03], [-0.62, 0.35, 0.02], [-0.3, 0.38, 0.032], [0.04, 0.355, 0.02], [0.36, 0.385, 0.028], [0.7, 0.35, 0.02], [1.0, 0.375, 0.03]] }),
  // 별빛 부채: 밤빛 속지에 자개 깃을 잇고 은하수가 가로지른다
  10: fan({ N: 13, r1: 0.47, span: 2.45, inner: ['#1c2658', '#26347a', '#1c2658', '#31449a'], outer: '#dbe6ff', rim: '#8fd8ff', rib: '#ffe08c', blade: 0.1, glowRim: true, lights: [[-1.0, 0.25, 0.026], [-0.72, 0.3, 0.036], [-0.46, 0.27, 0.022], [-0.2, 0.33, 0.032], [0.06, 0.29, 0.02], [0.3, 0.35, 0.036], [0.58, 0.3, 0.022], [0.84, 0.36, 0.03], [1.04, 0.31, 0.02]] }),
  fine: fan({ N: 11, r1: 0.4, inner: '#ff9ab8', outer: '#fff4f6', rim: '#f0c860', rib: '#7a2a4a', spots: [[-0.8, 0.29, 0.022, '#ff7a9c'], [-0.3, 0.3, 0.026, '#ff7a9c'], [0.25, 0.29, 0.022, '#ffb0c4'], [0.75, 0.3, 0.025, '#ff7a9c']] }),
};

// ------------------------------------------------------------------ 사슬낫(오른손의 낫)
// 자루 끝에서 앞(-Y)으로 굽는 낫날. w: 날의 너비, L: 뻗는 길이
const SCYTHE = (L, w, hook) => [[0.03, 0.2, w * 0.5, w * 0.5, 0.018], [-0.02, 0.27, w, w * 0.6, 0.017], [-L * 0.42, 0.305, w * 1.05, w * 0.55, 0.014], [-L * 0.8, 0.27, w * 0.75, w * 0.4, 0.01], [-L, 0.27 - hook, 0.001, 0.001, 0.002]];
function sickle(L, w, hook, more, z0 = -0.14) {
  return (B, G, T, k) => {
    const st = SCYTHE(L, w, hook).map(([y, z, a, b, t]) => [y * k, z * k, a * k, b * k, t]);
    B.rod(0.0155, 0.017, z0, 0.27 * k, 9, T.wood, { pos: [0, g, 0] });
    B.rod(0.0205, 0.0205, -0.07, 0.09, 9, T.wrap, { pos: [0, g, 0] });
    for (const z of [-0.075, 0.095]) B.rod(0.0235, 0.0235, z - 0.007, z + 0.007, 9, T.accent, { pos: [0, g, 0] });
    B.rod(0.024, 0.024, 0.2 * k, 0.265 * k, 9, T.guard, { pos: [0, g, 0] });
    B.add(new THREE.TorusGeometry(0.02, 0.0065, 6, 14), T.guard, { rot: [0, PI / 2, 0], pos: [0, g, z0 - 0.016] });
    steel(B, T, st, 14);
    if (T.glow) shine(G, T, st, 12, 0.36);
    more?.(B, G, T, k);
    return 0.3 * k;
  };
}
const CHAIN = {
  // 낡은 사슬낫: 풀 베던 낫
  1: sickle(0.26, 0.022, 0.05, (B) => { for (const z of [0.18, 0.205]) B.rod(0.026, 0.026, z - 0.009, z + 0.009, 8, '#d9cdb4', { pos: [0, g, 0] }); }),
  // 무쇠 사슬낫: 두꺼운 날
  2: sickle(0.3, 0.034, 0.06),
  // 강철 사슬낫: 깊게 휜 날과 등의 가시
  3: sickle(0.34, 0.032, 0.11, (B, G, T, k) => { spur(B, T, 0.02 * k, 0.25 * k, 0.1 * k, 0.07 * k); }),
  // 명장의 사슬낫: 금테 두른 초승달
  4: sickle(0.38, 0.036, 0.14, (B, G, T, k) => { spur(B, T, 0.02 * k, 0.24 * k, 0.12 * k, 0.09 * k); B.orb(0.02, T.gem, { pos: [0, g, 0.232 * k], scale: [1.6, 1, 1] }, 10, 7); }),
  // 산군의 사슬낫: 범 발톱 셋
  5: sickle(0.4, 0.034, 0.15, (B, G, T, k) => { for (const [dz, L] of [[-0.045, 0.24], [-0.09, 0.17]]) B.add(pathBlade(smoothSt([[0, (0.25 + dz) * k, 0.012, 0.012, 0.014], [-L * 0.6 * k, (0.27 + dz) * k, 0.014, 0.01, 0.011], [-L * k, (0.2 + dz) * k, 0.001, 0.001, 0.002]], 8), T.metal, T.metal2, T.metal), null); B.orb(0.03, '#e08a2a', { pos: [0, g + 0.012, 0.24 * k] }, 10, 8); }),
  // 용왕의 사슬낫: 물결 이빨이 돋은 큰 날
  6: sickle(0.46, 0.036, 0.2, (B, G, T, k) => { for (const [y, z, u] of [[0.0, 0.29, 0.09], [-0.12, 0.325, 0.075], [-0.24, 0.325, 0.06]]) B.add(pathBlade(smoothSt([[y * k, z * k, 0.014, 0.014, 0.012], [(y + 0.02) * k, (z + u * 0.6) * k, 0.009, 0.009, 0.009], [(y - 0.02) * k, (z + u) * k, 0.001, 0.001, 0.002]], 6), T.metal, T.metal2, T.metal), null); G.orb(0.024, T.gem, { pos: [0, g, 0.232 * k], scale: [1.5, 1, 1] }, 10, 7); }),
  // 흰뫼의 사슬낫: 고드름이 줄지어 매달린 얼음 낫
  7: sickle(0.48, 0.042, 0.13, (B, G, T, k) => { [[-0.08, 0.3, 0.07], [-0.17, 0.3, 0.095], [-0.26, 0.29, 0.075], [-0.35, 0.272, 0.05]].forEach(([y, z, L]) => shard(B, [0, g + y * k, (z - 0.02) * k], [0, -0.15, -1], L * k, 0.012 * k, T.metal)); for (const [y, L] of [[-0.02, 0.1], [-0.12, 0.075]]) shard(B, [0, g + y * k, 0.31 * k], [0, 0.35, 1], L * k, 0.015 * k, T.wood); for (const s of [1, -1]) snowStar(B, [s * 0.028, g, 0.232 * k], 0.04, '#ffffff', 0.005); }),
  // 봄맞이 사슬낫: 제비가 날개를 편 낫
  8: sickle(0.46, 0.036, 0.22, (B, G, T, k) => {
    B.add(pathBlade(smoothSt([[0.0, 0.25 * k, 0.016, 0.016, 0.014], [0.12 * k, 0.32 * k, 0.022, 0.014, 0.012], [0.22 * k, 0.3 * k, 0.014, 0.01, 0.009], [0.3 * k, 0.22 * k, 0.001, 0.001, 0.002]], 10), T.metal, T.metal2, T.metal), null);
    B.orb(0.034, '#2a3560', { pos: [0, g, 0.262 * k], scale: [0.9, 1.1, 1.3] }, 10, 8); B.orb(0.021, '#d8583a', { pos: [0, g - 0.012, 0.3 * k], scale: [0.9, 1, 0.8] }, 8, 6);
    for (const s of [1, -1]) { sprig(B, [s * 0.014, g, 0.17 * k], [0, 1, 0.5], 0.085, 0.02, '#8fd45a', [s, 0, 0]); sprig(B, [s * 0.014, g, 0.15 * k], [0, -1, 0.35], 0.075, 0.018, '#a6e070', [s, 0, 0]); flower(B, [s * 0.026, g, 0.19 * k], 0.03, T.accent, 'x', s); }
  }),
  // 꿈쇠 사슬낫: 초승달 그대로인 큰 날과 등에 걸린 별
  9: sickle(0.5, 0.044, 0.24, (B, G, T, k) => {
    spur(B, T, 0.02 * k, 0.25 * k, 0.15 * k, 0.12 * k); crescent(B, [0, g + 0.004, 0.2 * k], 0.046, 0.018, PI * 0.5, T.guard);
    for (const q of [1, -1]) { star(G, [q * 0.03, g, 0.235 * k], 0.042, T.gem); for (const [y, z, r] of [[-0.1, 0.302, 0.02], [-0.19, 0.31, 0.016], [-0.28, 0.3, 0.02], [-0.37, 0.27, 0.013]]) star(G, [q * 0.011, g + y * k, z * k], r * k, T.gem); }
    patchTail(B, [0, g + 0.03, 0.17 * k], [0, 0.6, -0.9], 0.12, 0.012, 1);
  }),
  // 별빛 사슬낫: 별에서 뻗은 두 갈래 꼬리가 날이 되었다
  10: sickle(0.54, 0.038, 0.27, (B, G, T, k) => {
    B.add(pathBlade(smoothSt([[-0.03 * k, 0.33 * k, 0.012, 0.012, 0.012], [-0.2 * k, 0.375 * k, 0.018, 0.012, 0.011], [-0.36 * k, 0.36 * k, 0.012, 0.009, 0.008], [-0.5 * k, 0.29 * k, 0.001, 0.001, 0.002]], 10), '#bcd0ff', T.metal2, '#bcd0ff'), null);
    for (const q of [1, -1]) { star5(B, [q * 0.024, g + 0.006, 0.25 * k], 0.078, T.guard, 'x', PI / 2); for (const [y, z, r] of [[-0.12, 0.302, 0.024], [-0.22, 0.31, 0.017], [-0.32, 0.29, 0.024]]) star(G, [q * 0.012, g + y * k, z * k], r * k, T.gem); }
    G.orb(0.022, T.gem, { pos: [0, g + 0.006, 0.25 * k], scale: [1.7, 1, 1] }, 12, 9); comet(B, [0, g + 0.05, 0.25 * k], [0, 1, 0.1], [0, 0, 1], 0.16, 0.011);
  }),
  // 꾸미기: 나비 사슬낫
  fine: sickle(0.38, 0.032, 0.15, (B, G, T, k) => { for (const s of [1, -1]) { flower(B, [s * 0.024, g, 0.23 * k], 0.036, '#ff9ab8', 'x', s); flower(B, [s * 0.02, g + 0.03, 0.18 * k], 0.024, '#ffd0dd', 'x', s); } }),
};
// 사슬 끝의 추(원점이 고리 자리). 단계마다 모양이 다르다
export function buildWeight(B, G, code) {
  const id = CHAIN[code] ? code : 'fine', T = TIER[id];
  B.add(new THREE.TorusGeometry(0.02, 0.006, 5, 12), T.guard, { pos: [0, -0.012, 0] });
  if (id === '1') B.ball(0.05, '#7a746a', { pos: [0, -0.075, 0], scale: [1, 1.2, 1], flat: true }, 0);
  else if (id === '2') B.lathe([[0.001, -0.15], [0.034, -0.13], [0.042, -0.08], [0.024, -0.035], [0.012, -0.03]], 8, T.metal, { flat: true });
  else if (id === '5') { B.orb(0.05, T.wood, { pos: [0, -0.085, 0] }, 12, 9); for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; B.cone(0.012, 0.045, 5, T.metal2, { rot: [0, 0, -PI / 2], pos: [0.062, 0, 0], }); B.geos.at(-1).rotateY(a).translate(0, -0.085, 0); } }
  else if (id === '6') { G.orb(0.036, T.gem, { pos: [0, -0.09, 0] }, 12, 9); for (let i = 0; i < 4; i++) { B.sweep([[0.006, -0.03, 0.007], [0.05, -0.075, 0.008], [0.03, -0.14, 0.006], [0, -0.17, 0.002]].map(([x, y, r]) => ({ p: [x, y, 0], r, col: T.guard })), { seg: 5, ref: [0, 0, 1], capStart: 'round', capEnd: 'round' }); B.geos.at(-1).rotateY((i / 4) * PI * 2); } }
  else if (id === '7') { G.orb(0.026, T.gem, { pos: [0, -0.09, 0] }, 10, 8); for (let i = 0; i < 7; i++) { const a = i * 2.4, y = 1 - (i / 3), q = Math.sqrt(Math.max(0, 1 - y * y)); shard(B, [0, -0.09, 0], [Math.cos(a) * q, y - 0.12, Math.sin(a) * q], 0.075, 0.017, T.wood); } }
  else if (id === '8') { B.orb(0.036, T.accent, { pos: [0, -0.095, 0], scale: [1, 1.25, 1] }, 12, 9); for (let i = 0; i < 5; i++) { const a = (i / 5) * PI * 2; sprig(B, [Math.cos(a) * 0.012, -0.038, Math.sin(a) * 0.012], [Math.cos(a) * 0.55, -1, Math.sin(a) * 0.55], 0.075, 0.02, '#8fd45a', [Math.cos(a), 0.4, Math.sin(a)]); } B.cone(0.012, 0.04, 6, T.guard, { rot: [PI, 0, 0], pos: [0, -0.155, 0] }); }
  else if (id === '9') { G.orb(0.03, T.gem, { pos: [0, -0.092, 0] }, 12, 9); for (const q of [0.018, -0.018]) star(G, [0, -0.092, q], 0.075, T.gem, 'z'); B.add(new THREE.TorusGeometry(0.056, 0.007, 6, 22), T.metal, { pos: [0, -0.092, 0] }); crescent(B, [0, -0.092, 0], 0.056, 0.022, PI / 2, T.guard, 'z'); }
  else if (id === '10') { G.orb(0.032, T.gem, { pos: [0, -0.095, 0] }, 12, 9); for (const [r, c, rot] of [[0.066, T.guard, [0, 0, 0]], [0.06, '#e4ecff', [PI / 2 - 0.4, 0, 0]], [0.054, T.accent, [0.5, 0.9, 0]]]) B.add(new THREE.TorusGeometry(r, 0.0065, 6, 24), c, { rot, pos: [0, -0.095, 0] }); for (const q of [0.012, -0.012]) star5(G, [0, -0.095, q], 0.05, T.gem, 'z'); }
  else if (id === 'fine') { B.orb(0.04, '#ffd0dd', { pos: [0, -0.08, 0] }, 12, 9); for (let i = 0; i < 4; i++) { flower(B, [0, 0, 0.038], 0.026, '#ff8ab0', 'z', 1); for (const q of B.geos.slice(-6)) if (!q.userData.put) { q.userData.put = 1; q.rotateY((i / 4) * PI * 2).translate(0, -0.08, 0); } } }
  else { B.lathe([[0.001, -0.18], [0.03, -0.125], [0.036, -0.08], [0.02, -0.036], [0.012, -0.03]], id === '3' ? 6 : 8, T.metal, { flat: true }); B.rod(0.039, 0.039, -0.008, 0.008, 10, T.guard, { rot: [PI / 2, 0, 0], pos: [0, -0.085, 0] }); }
}

// ------------------------------------------------------------------ 전설 보물(relicarms.js 의 빛깔과 조각)
const FIRE = ['#ff3a12', '#ffe07a'], FURS = (B, z, r, s = 1) => { for (let i = 0; i < 10; i++) { const a = (i / 10) * PI * 2, c = Math.cos(a), q = Math.sin(a); horn(B, [[c * r * 0.5, g + q * r * 0.5, z + 0.02 * s], [c * r, g + q * r, z - 0.01 * s], [c * r * 1.2, g + q * r * 1.2, z - 0.075 * s]], 0.017 * s, i % 3 ? '#fff6e4' : '#f0962e', '#ffffff', { smooth: true, seg: 5 }); } };
const HORNS = (B, z, h, s = 1) => { for (const q of [1, -1]) horn(B, [[0, g + q * 0.02, z], [0, g + q * h * 0.7, z + 0.02 * s], [0, g + q * h, z + 0.08 * s], [0, g + q * h * 0.86, z + 0.15 * s]], 0.024 * s, '#e8c878', '#fffbe8'); };
const TIGERS = (B, G, T, z, s) => { FURS(B, z - 0.02, 0.05 * s, s); for (const q of [1, -1]) { horn(B, [[q * 0.02, g - 0.02, z + 0.02], [q * 0.026, g - 0.05 * s, z + 0.045 * s], [q * 0.02, g - 0.066 * s, z + 0.085 * s]], 0.013 * s, '#fff3d0', '#ffffff', { smooth: true }); G.orb(0.011 * s, T.gem, { pos: [q * 0.034 * s, g + 0.012, z + 0.012] }, 8, 6); } };
MOON.dok = MOON[5]; MOON.gang = MOON[6]; MOON.tig = MOON[8]; MOON.eod = MOON[10];
const SHADES = (B, rows, x0 = 0) => { for (const [z, dy, L, w, y = 0] of rows) gloom(B, [x0, g + y, z], [0, dy * 0.55, 1], L, w, 0.34, [0, dy, 0]); };
Object.assign(GLAIVE, {
  dok: moon('dok', (B, G, T, k) => { imp(B, G, T, 0, 0.985, 1.2); HORNS(B, 0.95, 0.11); for (let i = 0; i < 3; i++) spur(B, { ...T, metal: T.guard, metal2: '#ffe9a8' }, 0.01 * k, 1 + (0.14 + i * 0.15) * k, 0.09 * k, 0.07 * k); plume(B, 0.9, T.wrap, 10, 0.2); }),
  gang: moon('gang', (B, G, T, k) => { for (const [z, h] of [[0.2, 0.09], [0.32, 0.11], [0.45, 0.1], [0.58, 0.08]]) flame(B, (0.01 + z * 0.06) * k, 1 + z * k, 0.17 * k, h * k, 1, ...FIRE); G.orb(0.028, T.gem, { pos: [0, g, 1.0], scale: [1.4, 1, 1] }, 12, 8); HORNS(B, 0.93, 0.09, 0.9); plume(B, 0.9, '#ff5a1c', 11, 0.21); }),
  tig: moon('tig', (B, G, T, k) => { TIGERS(B, G, T, 0.985, 1.25); for (const z of [0.2, 0.33, 0.46]) spur(B, T, 0.03 * k, 1 + z * k, 0.12 * k, 0.1 * k); plume(B, 0.88, '#fff6e4', 11, 0.19); }),
  eod: moon('eod', (B, G, T, k) => { B.orb(0.06, T.wood, { pos: [0, g, 0.99], scale: [0.66, 1.1, 1] }, 13, 10); glare(B, G, 0.004, 0.995, 0.028, 0.032); SHADES(B, [0.1, 0.25, 0.4, 0.55].map((z, i) => [1 + z * k, 1, (0.2 - i * 0.02) * k, 0.036 * k, (0.02 + z * 0.06) * k])); SHADES(B, [[0.97, 1, 0.15, 0.024, 0.04], [0.97, -1, 0.15, 0.024, -0.04]]); plume(B, 0.9, '#3a46b4', 11, 0.2); }),
});
Object.assign(SPEAR, {
  dok: lance(0.05, 1.72, 0.3, { rings: 3 }, (B, G, T, k) => { HORNS(B, 1.27, 0.1, 1.1); imp(B, G, T, 0, 1.27, 0.95); plume(B, 1.2, T.wrap, 10, 0.18); }),
  gang: lance(0.056, 1.8, 0.24, { rings: 2 }, (B, G, T, k) => { for (const q of [1, -1]) { flame(B, q * 0.03 * k, 1.5, 0.19 * k, 0.09 * k, q, ...FIRE); flame(B, q * 0.03 * k, 1.4, 0.19 * k, 0.12 * k, q, ...FIRE); } G.orb(0.024, T.gem, { pos: [0, g, 1.3], scale: [1.3, 1, 1] }, 10, 8); plume(B, 1.22, '#ff5a1c', 11, 0.2); }),
  tig: lance(0.052, 1.84, 0.28, { rings: 2 }, (B, G, T, k) => { TIGERS(B, G, T, 1.28, 1.1); branch(B, T, 1.36, 0.08 * k, 0.16 * k, 0.024); plume(B, 1.18, '#fff6e4', 11, 0.18); }),
  eod: lance(0.054, 1.86, 0.28, { rings: 2 }, (B, G, T, k) => { B.orb(0.05, T.wood, { pos: [0, g, 1.29], scale: [0.66, 1.1, 1] }, 12, 9); glare(B, G, 0, 1.295, 0.024, 0.027); SHADES(B, [[1.3, 1, 0.24 * k, 0.032 * k, 0.03], [1.3, -1, 0.24 * k, 0.032 * k, -0.03], [1.42, 1, 0.2 * k, 0.024 * k, 0.03], [1.42, -1, 0.2 * k, 0.024 * k, -0.03]]); plume(B, 1.2, '#3a46b4', 11, 0.19); }),
});
Object.assign(FAN, {
  dok: fan({ N: 10, r1: 0.4, span: 2.2, inner: '#4c3a7c', outer: '#2f6ad0', rim: '#58ccff', rib: '#f2b93c', blade: 0.05, glowRim: true, wavy: 0.05, spots: [[-0.6, 0.29, 0.02, '#a8ecff'], [0, 0.3, 0.026, '#a8ecff'], [0.6, 0.29, 0.02, '#a8ecff']] }),
  gang: fan({ N: 13, r1: 0.44, span: 2.4, inner: '#7a1a14', outer: '#ff7a24', rim: '#ffd86a', rib: '#ffb02a', blade: 0.07, glowRim: true, wavy: 0.12 }),
  tig: fan({ N: 11, r1: 0.45, span: 2.3, inner: ['#f0962e', '#241812', '#fff6e4'], outer: '#fff6e4', rim: '#ffd65a', rib: '#ffc23a', blade: 0.085, glowRim: true }),
  eod: fan({ N: 13, r1: 0.46, span: 2.5, inner: ['#14102c', '#2a2562', '#1c1844'], outer: '#4450c4', rim: '#93a4ff', rib: '#c3ccf4', blade: 0.075, glowRim: true, wavy: 0.1, lights: [[-0.36, 0.29, 0.042], [0.36, 0.29, 0.042], [-0.95, 0.35, 0.02], [0.95, 0.35, 0.02]] }),
});
Object.assign(CHAIN, {
  dok: sickle(0.42, 0.036, 0.15, (B, G, T, k) => { HORNS(B, 0.18 * k, 0.08, 0.8); spur(B, { ...T, metal: T.guard, metal2: '#ffe9a8' }, 0.02 * k, 0.25 * k, 0.13 * k, 0.1 * k); G.orb(0.018, T.glow, { pos: [0, g, 0.24 * k], scale: [1.6, 1, 1] }, 10, 7); }),
  gang: sickle(0.48, 0.038, 0.2, (B, G, T, k) => { for (const [y, h] of [[-0.05, 0.08], [-0.17, 0.085], [-0.29, 0.07]]) B.sweep([[0, 0, 0.5], [0.4, 0.5, 1], [1, 1, 0.05]].map(([t, u, q]) => ({ p: [0, g + (y + t * 0.09) * k, (0.31 + h * u) * k], rx: 0.006, rz: 0.018 * q * k, col: mix(FIRE[0], FIRE[1], t) })), { seg: 6, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' }); G.orb(0.02, T.gem, { pos: [0, g, 0.232 * k], scale: [1.6, 1, 1] }, 10, 7); }),
  tig: sickle(0.5, 0.042, 0.23, (B, G, T, k) => { TIGERS(B, G, T, 0.2 * k, 0.85); for (const [dz, L] of [[-0.05, 0.26], [-0.1, 0.18]]) B.add(pathBlade(smoothSt([[0, (0.25 + dz) * k, 0.013, 0.013, 0.014], [-L * 0.6 * k, (0.27 + dz) * k, 0.015, 0.011, 0.011], [-L * k, (0.2 + dz) * k, 0.001, 0.001, 0.002]], 10), T.metal, T.metal2, T.metal), null); }),
  eod: sickle(0.54, 0.042, 0.25, (B, G, T, k) => { B.orb(0.04 * k, T.wood, { pos: [0, g, 0.225 * k], scale: [0.7, 1.1, 1] }, 12, 9); glare(B, G, 0, 0.228 * k, 0.02 * k, 0.022 * k); for (const [y, L] of [[-0.06, 0.15], [-0.18, 0.16], [-0.3, 0.13]]) gloom(B, [0, g + y * k, 0.31 * k], [0, -0.6, 1], L * k, 0.024 * k, 0.4, [0, -1, 0]); }),
});

export const SECOND = { glaive: GLAIVE, spear: SPEAR, fan: FAN, chain: CHAIN };

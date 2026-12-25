// 물고기 모양. 몸길이 1, 머리가 +Z, 등이 +Y. 쓰는 쪽에서 실제 크기(m)로 늘린다
import * as THREE from 'three';
import { Builder, baseMaterial, addOutline } from './util.js';

const TAU = Math.PI * 2;
// c 등빛, m 옆빛, b 배빛, h 몸높이, w 몸너비, fin 지느러미 빛, tail 꼬리 모양, top 등지느러미 [앞, 뒤, 높이], mark 무늬
const S = (c, m, b, o = {}) => ({ c, m, b, h: 0.15, w: 0.075, fin: c, tail: 'fork', top: [0.12, -0.2, 0.09], ...o });
const LOOKS = {
  crucian: S('#6f6232', '#b39a4c', '#eadca6', { h: 0.2, top: [0.16, -0.22, 0.09] }),
  carp: S('#7d4420', '#d08340', '#f4dcae', { h: 0.17, w: 0.095, fin: '#b8622c', scale: 1, whisk: 1, top: [0.14, -0.22, 0.1] }),
  catfish: S('#3c3a33', '#5f5a4c', '#cfc6a8', { h: 0.13, w: 0.12, kind: 'cat', whisk: 3, tail: 'round', top: [0.1, 0, 0.07] }),
  mandarin: S('#6f6026', '#c4aa4e', '#f2e6bb', { h: 0.17, mark: 'leopard', spike: 1, top: [0.18, -0.26, 0.12], fin: '#cdb150', tail: 'round' }),
  gold_carp: S('#ef8420', '#ffb63c', '#fff0c0', { h: 0.18, w: 0.1, fin: '#ff9a2e', scale: 1, whisk: 1, veil: 1, top: [0.16, -0.24, 0.14] }),
  sweetfish: S('#4d6a4c', '#a9c08e', '#f4f4dc', { h: 0.11, w: 0.055, mark: 'gold', top: [0.05, -0.1, 0.09], fin: '#d9c86a' }),
  eel: S('#2c3a30', '#56644a', '#e6dcae', { kind: 'eel' }),
  mudfish: S('#54431f', '#94794a', '#e8d6a0', { kind: 'eel', fat: 1.5, whisk: 2, mark: 'dots' }),
  snakehead: S('#2d342a', '#5b6142', '#cfc9a0', { h: 0.115, w: 0.1, kind: 'long', mark: 'saddle', tail: 'round', top: [0.2, -0.36, 0.07] }),
  old_catfish: S('#27262b', '#4a4650', '#b8a88a', { h: 0.15, w: 0.15, kind: 'cat', whisk: 4, tail: 'round', moss: 1, top: [0.1, -0.02, 0.09] }),
  mist_mandarin: S('#6d86a0', '#c6dcea', '#ffffff', { h: 0.18, mark: 'mist', spike: 1, top: [0.18, -0.26, 0.15], fin: '#a8d0ea', tail: 'round', glow: '#d8f4ff' }),
  marsh_king: S('#1f3a2c', '#44704a', '#d6d49a', { h: 0.13, w: 0.12, kind: 'long', mark: 'saddle', tail: 'round', moss: 1, fin: '#7a3a4a', top: [0.2, -0.36, 0.1], glow: '#ffcf5a' }),
  mackerel: S('#1f5a78', '#7fb2c4', '#f2f6f2', { h: 0.12, w: 0.08, mark: 'wave', keel: 1, top: [0.12, 0, 0.08] }),
  seabream: S('#c8453a', '#f0887a', '#ffe9de', { h: 0.21, spike: 1, fin: '#ee7a68', mark: 'blue', top: [0.16, -0.26, 0.11] }),
  jeoneo: S('#3f6a72', '#b8ccc8', '#f8f8f0', { h: 0.14, w: 0.055, mark: 'eye', top: [0.06, -0.06, 0.08], fin: '#8a9a7a' }),
  squid: S('#b05a52', '#e8b0a2', '#fbe6dc', { kind: 'squid' }),
  seabass: S('#52666e', '#b2c0c2', '#f8f8f4', { h: 0.13, w: 0.08, spike: 1, top: [0.14, -0.22, 0.1] }),
  yellowtail: S('#2b5a7c', '#9cc0cc', '#f8f8f0', { h: 0.13, w: 0.085, mark: 'stripe', keel: 1, fin: '#e8b83a', top: [0.12, -0.02, 0.07] }),
  sailfish: S('#1e3a78', '#5a8ac0', '#eef4fa', { h: 0.1, w: 0.075, kind: 'sail', fin: '#28509c', mark: 'bars', tail: 'moon', top: [0.24, -0.26, 0.3] }),
  dragon_fish: S('#1f8a86', '#62d8c8', '#e8fff4', { h: 0.15, w: 0.1, scale: 1, whisk: 1, veil: 1, spike: 1, fin: '#ffd76a', top: [0.24, -0.3, 0.14], glow: '#a8fff0' }),
  daegu: S('#6f5c42', '#b29a74', '#f4ecd8', { h: 0.15, w: 0.12, mark: 'dots', whisk: 1, top: [0.16, -0.24, 0.08], tail: 'round' }),
  herring: S('#2f5a7a', '#a8c4cc', '#fafaf4', { h: 0.125, w: 0.06, top: [0.05, -0.06, 0.07] }),
  flounder: S('#6a5a3a', '#8f7c52', '#f2ead4', { kind: 'flat' }),
  salmon: S('#4a5a62', '#c89a8c', '#fbeee2', { h: 0.14, w: 0.09, mark: 'dots', top: [0.08, -0.06, 0.08], fin: '#8a6a66' }),
  aurora_salmon: S('#3a5ac0', '#7fe8c0', '#fbe8ff', { h: 0.15, w: 0.095, veil: 1, mark: 'dots', top: [0.1, -0.12, 0.12], fin: '#b890ff', glow: '#b8ffe0' }),
  star_minnow: S('#2a3f9a', '#a8c8ff', '#ffffff', { h: 0.09, w: 0.05, top: [0, -0.08, 0.05], fin: '#cfe0ff', mark: 'dots', glow: '#d8ecff' }),
  silver_bung: S('#4a5aa8', '#dfe8ff', '#ffffff', { h: 0.2, scale: 1, fin: '#a8b8f0', top: [0.16, -0.22, 0.09], glow: '#e8f0ff' }),
  galaxy_carp: S('#1e2560', '#5a6ad0', '#f0d8ff', { h: 0.18, w: 0.1, scale: 1, whisk: 1, veil: 1, mark: 'dots', fin: '#b48aff', top: [0.16, -0.24, 0.14], glow: '#cfd8ff' }),
  baby_mir: S('#2a7a9a', '#9af0e8', '#fffbe0', { kind: 'eel', fat: 1.35, whisk: 2, spike: 1, scale: 1, fin: '#ffe28a', glow: '#c8fff4' }),
  bingeo: S('#8aa0a8', '#dce8ea', '#ffffff', { h: 0.085, w: 0.045, top: [0, -0.08, 0.05], fin: '#dce8ea' }),
  sancheoneo: S('#4a5a48', '#b8a888', '#f6efdc', { h: 0.14, w: 0.08, mark: 'parr', top: [0.08, -0.06, 0.08], fin: '#d08a5a' }),
  snow_fish: S('#9ac8e8', '#e6f6ff', '#ffffff', { h: 0.15, w: 0.09, veil: 1, spike: 1, fin: '#c8ecff', top: [0.16, -0.22, 0.14], glow: '#e8fbff' }),
};
const _c = new THREE.Color(), _d = new THREE.Color();
const mix = (a, b, t) => '#' + _c.set(a).lerp(_d.set(b), Math.max(0, Math.min(1, t))).getHexString();
const hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };

// 얇은 지느러미: YZ 평면의 다각형
function fin(B, pts, col, o = {}) {
  const sh = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
  const g = new THREE.ExtrudeGeometry(sh, { depth: o.t ?? 0.008, bevelEnabled: false, curveSegments: 4 });
  g.translate(0, 0, -(o.t ?? 0.008) / 2);
  g.rotateY(-Math.PI / 2);                 // 도형의 x → Z, y → Y
  B.add(g, col, { color2: o.col2, axis: 1, rot: o.rot, pos: o.pos });
}
const tailPts = {
  fork: (k = 1) => [[-0.36, 0.03], [-0.42, 0.06 * k], [-0.52, 0.15 * k], [-0.545, 0.14 * k], [-0.47, 0.02], [-0.47, -0.02], [-0.545, -0.13 * k], [-0.52, -0.14 * k], [-0.42, -0.06 * k], [-0.36, -0.03]],
  round: (k = 1) => [[-0.35, 0.035], [-0.41, 0.07 * k], [-0.48, 0.08 * k], [-0.525, 0.05 * k], [-0.54, 0], [-0.525, -0.05 * k], [-0.48, -0.08 * k], [-0.41, -0.07 * k], [-0.35, -0.035]],
  moon: () => [[-0.38, 0.02], [-0.42, 0.06], [-0.55, 0.23], [-0.57, 0.23], [-0.47, 0.02], [-0.47, -0.02], [-0.57, -0.22], [-0.55, -0.22], [-0.42, -0.06], [-0.38, -0.02]],
  veil: () => [[-0.35, 0.03], [-0.42, 0.09], [-0.56, 0.2], [-0.66, 0.2], [-0.6, 0.1], [-0.64, 0.02], [-0.58, -0.04], [-0.64, -0.14], [-0.55, -0.17], [-0.42, -0.08], [-0.35, -0.03]],
};
function eyes(B, x, y, z, r, L) {
  for (const s of [-1, 1]) {
    B.orb(r, L.glow || '#f4e7b0', { pos: [s * x, y, z], scale: [0.55, 1, 1] }, 10, 8);
    B.orb(r * 0.62, '#17151c', { pos: [s * (x + r * 0.3), y, z + r * 0.12], scale: [0.5, 1, 1] }, 8, 6);
    B.orb(r * 0.2, '#ffffff', { pos: [s * (x + r * 0.62), y + r * 0.3, z + r * 0.3] }, 6, 4);
  }
}
// 옆줄·점·줄무늬: 몸의 어디(t 앞0..뒤1, up 배-1..등1)인가에 따라 빛깔을 고른다
function skinOf(L) {
  return (t, up, i, a) => {
    let c = up > 0.25 ? mix(L.m, L.c, (up - 0.25) * 2.2) : mix(L.m, L.b, (0.25 - up) * 1.5);
    const j = Math.round((a / TAU) * 16);
    if (L.scale && t > 0.22 && up > -0.55 && (i + j) % 2) c = mix(c, L.c, 0.28);
    if (L.mark === 'leopard' && up > -0.3 && hash(i, j) > 0.62) c = mix(c, '#3a2c12', 0.62);
    if (L.mark === 'mist' && up > -0.3 && hash(i, j) > 0.62) c = mix(c, '#6f98c0', 0.55);
    if (L.mark === 'dots' && up > 0.1 && hash(i, j) > 0.74) c = mix(c, '#241c18', 0.6);
    if (L.mark === 'saddle' && up > -0.35 && (i % 4 < 2) === (up > 0.35)) c = mix(c, '#14180f', 0.5);
    if (L.mark === 'wave' && up > 0.3 && (i + (j % 2)) % 2) c = mix(c, '#0f2c40', 0.65);
    if (L.mark === 'bars' && t > 0.25 && up > 0 && i % 3 === 0) c = mix(c, '#a8d4f4', 0.5);
    if (L.mark === 'parr' && Math.abs(up) < 0.5 && i % 3 === 0 && t > 0.2) c = mix(c, '#4a5668', 0.6);
    if (L.mark === 'stripe' && Math.abs(up - 0.12) < 0.24) c = '#f0c648';
    if (L.mark === 'gold' && t > 0.18 && t < 0.3 && Math.abs(up) < 0.4) c = '#e8c040';
    if (L.mark === 'eye' && t > 0.22 && t < 0.3 && up > 0 && up < 0.6) c = '#20303a';
    if (L.mark === 'blue' && up > 0.3 && hash(i, j) > 0.8) c = '#8ac8ff';
    return c;
  };
}

function body(B, L) {
  const long = L.kind === 'long' || L.kind === 'cat', n = 15, rings = [], skin = skinOf(L);
  const zAt = (t) => 0.5 - t * 0.89;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    // 머리는 빠르게 부풀고 꼬리자루로 갈수록 가늘어진다
    const f = L.kind === 'cat' ? Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.9 + 0.12) / 2), 0.6) * (1 - Math.pow(t, 1.5) * 0.86)
      : long ? Math.pow(Math.min(1, t * 5 + 0.16), 0.5) * (1 - Math.pow(t, 3.4) * 0.66)
        : Math.pow(Math.sin(Math.PI * Math.pow(t * 0.93 + 0.012, 0.72)), 0.85) * (1 - t * 0.18) + 0.1 * t + 0.02;
    const h = Math.max(0.012, L.h * f), w = Math.max(0.01, L.w * (L.kind === 'cat' ? f * (1 - t * 0.3) : f * (1 - t * 0.45)));
    rings.push({ p: [0, L.kind === 'cat' ? -0.01 + t * 0.03 : 0, zAt(t)], rx: w, rz: h });
  }
  B.sweep(rings, { seg: 16, ref: [0, 1, 0], capStart: 'round', capEnd: 'flat', capLen: L.kind === 'cat' ? 0.03 : 0.02, colorFn: (a, i) => skin(i / (n - 1), Math.sin(a), i, a) });
  const top = (z) => { const t = (0.5 - z) / 0.89, i = Math.max(0, Math.min(n - 2, Math.floor(t * (n - 1)))), k = t * (n - 1) - i; return rings[i].rz + (rings[i + 1].rz - rings[i].rz) * k; };
  const [z0, z1, fh] = L.top, m = 9, pts = [];
  // 등지느러미: 가시가 있으면 톱니처럼
  for (let i = 0; i <= m; i++) { const t = i / m, z = z0 + (z1 - z0) * t, sail = L.kind === 'sail' ? Math.sin(Math.PI * Math.pow(t * 0.94 + 0.05, 0.7)) : Math.pow(1 - t, 0.55) * Math.min(1, t * 5 + 0.25); pts.push([z - fh * 0.35 * (1 - t * 0.4), top(z) * 0.9 + fh * sail * (L.spike && i % 2 ? 0.74 : 1)]); }
  for (let i = m; i >= 0; i--) { const z = z0 + (z1 - z0) * (i / m); pts.push([z, top(z) * 0.82]); }
  fin(B, pts, mix(L.fin, '#ffffff', 0.05), { col2: mix(L.fin, L.kind === 'sail' ? '#6fb0ff' : '#ffffff', 0.32) });
  fin(B, tailPts[L.veil ? 'veil' : L.tail](1), L.fin, { t: 0.009, col2: mix(L.fin, '#ffffff', 0.25) });
  // 뒷지느러미·배지느러미
  const lo = (z) => -top(z) * 0.86, an = long ? [-0.02, -0.34] : [-0.14, -0.27];
  fin(B, [[an[0], lo(an[0])], [an[0] - 0.07, lo(an[0]) - (long ? 0.045 : 0.075) * (L.veil ? 1.5 : 1)], [an[1] - 0.04, lo(an[1]) - 0.03], [an[1], lo(an[1])]], L.fin);
  for (const s of [-1, 1]) {
    fin(B, [[0.06, 0], [0, -0.075 * (L.veil ? 1.5 : 1)], [-0.045, -0.05], [-0.01, 0]], L.fin, { rot: [0, 0, s * 0.5], pos: [s * 0.02, lo(0.06) * 0.92, 0] });
    fin(B, [[0.03, 0.02], [-0.05, 0.035 * (L.veil ? 1.4 : 1)], [-0.125 * (L.veil ? 1.4 : 1), -0.01], [-0.06, -0.045], [0.02, -0.025]], mix(L.fin, '#ffffff', 0.12), { rot: [0, -s * 0.55, s * 0.25], pos: [s * L.w * 0.86, -0.02, 0.21] });
  }
  if (L.kind === 'sail') { B.rod(0.02, 0.003, 0.47, 0.82, 8, '#24407e', { color2: '#7a9ac8', axis: 2 }); }
  // 아가미 덮개 선과 입
  for (const s of [-1, 1]) B.orb(0.03, mix(L.c, '#000000', 0.25), { pos: [s * rings[3].rx * 0.985, 0, zAt(3.2 / 14)], scale: [0.12, L.h * 20, 0.22] }, 8, 8);
  const er = L.kind === 'cat' ? 0.017 : 0.03 - (long ? 0.006 : 0);
  if (L.kind === 'cat') eyes(B, rings[2].rx * 0.82, 0.045, zAt(1.6 / 14), er, L); else eyes(B, rings[1].rx * 0.9 + 0.004, L.h * 0.2, zAt(1.55 / 14), er, L);
  if (L.kind === 'cat') B.orb(0.05, mix(L.b, '#5a2c2c', 0.45), { pos: [0, -0.035, 0.502], scale: [1.5, 0.22, 0.5] }, 10, 6);
  if (L.whisk) for (const s of [-1, 1]) for (let k = 0; k < Math.min(3, L.whisk); k++) {
    const len = (L.kind === 'cat' ? 0.3 : 0.09) * (1 - k * 0.32) * (L.whisk > 3 ? 1.35 : 1), x = 0.03 + k * 0.022;
    B.sweep([0, 0.35, 0.7, 1].map((t) => ({ p: [s * (x + len * 0.62 * t), -0.02 - len * 0.35 * t * t + (k ? 0 : 0.05 * t), 0.48 - len * 0.55 * t * t + 0.02], r: 0.0065 * (1 - t * 0.75) })), { seg: 5, color: mix(L.c, '#ffffff', 0.18), capEnd: 'round' });
  }
  // 오래 산 물고기의 등에 낀 이끼
  if (L.moss) for (let i = 0; i < 9; i++) { const z = 0.24 - i * 0.055, x = (hash(i, 3) - 0.5) * L.w * 0.9; B.orb(0.026 + hash(i, 5) * 0.02, mix('#5a7a3a', '#8aa84a', hash(i, 9)), { pos: [x, top(z) * 0.97 - Math.abs(x) * 0.5, z], scale: [1.1, 0.42, 1.3] }, 7, 5); }
}
function eel(B, L) {
  const n = 20, k = L.fat || 1, skin = skinOf(L), rings = [];
  for (let i = 0; i < n; i++) { const t = i / (n - 1), r = 0.034 * k * Math.pow(Math.min(1, t * 6 + 0.3), 0.6) * (1 - Math.pow(t, 2.6) * 0.8); rings.push({ p: [Math.sin(t * 7) * 0.05 * t, 0, 0.5 - t], rx: r * 0.85, rz: r }); }
  B.sweep(rings, { seg: 10, ref: [0, 1, 0], capStart: 'round', capEnd: 'round', colorFn: (a, i) => skin(i / (n - 1), Math.sin(a), i, a) });
  const up = [], dn = [];
  for (let i = 5; i < n; i++) { const r = rings[i]; up.push([r.p[2], r.rz + 0.02 * k]); dn.unshift([r.p[2], -r.rz - 0.012 * k]); }
  fin(B, [...up, [-0.54, 0], ...dn], mix(L.c, '#ffffff', 0.12), { t: 0.005 });
  eyes(B, 0.022 * k, 0.012 * k, 0.455, 0.009 * k, L);
  if (L.whisk) for (const s of [-1, 1]) for (let j = 0; j < 2; j++) B.tube([s * 0.01, -0.01, 0.5], [s * (0.05 + j * 0.02), -0.03 - j * 0.015, 0.53 - j * 0.02], 0.004, 0.001, 4, '#c8b27a');
}
function squid(B, L) {
  B.sweep([[0.5, 0.004], [0.44, 0.05], [0.3, 0.09], [0.1, 0.1], [-0.02, 0.095], [-0.06, 0.08]].map(([z, r]) => ({ p: [0, 0, z], rx: r, rz: r * 0.8 })), { seg: 14, ref: [0, 1, 0], capStart: 'round', colorFn: (a, i) => mix(Math.sin(a) > 0 ? L.m : L.b, L.c, hash(i, Math.round(a * 4)) > 0.6 ? 0.55 : 0.1) });
  B.orb(0.07, L.m, { pos: [0, 0, -0.1], scale: [1, 0.8, 1] }, 12, 8);
  for (const s of [-1, 1]) { fin(B, [[0.47, 0], [0.33, 0.13], [0.22, 0.1], [0.2, 0]], L.m, { rot: [0, 0, -s * Math.PI / 2], pos: [s * 0.03, 0, 0] }); }
  eyes(B, 0.058, 0.01, -0.1, 0.026, { glow: '#f8f4e0' });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU, long = i % 5 === 1, len = long ? 0.42 : 0.25, x = Math.cos(a) * 0.035, y = Math.sin(a) * 0.025;
    B.sweep([0, 0.3, 0.65, 1].map((t) => ({ p: [x + Math.cos(a) * 0.05 * t + Math.sin(t * 5 + i) * 0.015, y * (1 + t), -0.15 - len * t], r: (long && t === 1 ? 0.016 : 0.013 * (1 - t * 0.72)) })), { seg: 6, color: i % 2 ? L.m : mix(L.m, L.c, 0.3), capEnd: 'round' });
  }
}
function flat(B, L) {   // 넙치: 옆으로 누운 몸, 두 눈이 위에 있다
  const n = 13, skin = (i, a) => (Math.sin(a) > 0 ? (hash(i, Math.round(a * 3)) > 0.66 ? mix(L.c, '#2e2412', 0.5) : hash(i, Math.round(a * 5)) > 0.8 ? '#d8c890' : L.m) : L.b), rings = [];
  for (let i = 0; i < n; i++) { const t = i / (n - 1); rings.push({ p: [0, 0, 0.5 - t * 0.86], rx: Math.max(0.015, 0.21 * Math.pow(Math.sin(Math.PI * Math.pow(t * 0.94 + 0.02, 0.85)), 0.8)), rz: 0.035 * Math.sin(Math.PI * (t * 0.86 + 0.1)) + 0.006 }); }
  B.sweep(rings, { seg: 18, ref: [0, 1, 0], capStart: 'round', capEnd: 'flat', colorFn: (a, i) => skin(i, a) });
  for (const s of [-1, 1]) { const o = [], q = []; for (let i = 2; i < n - 1; i++) { const r = rings[i]; o.push([r.p[2] - 0.02, r.rx + 0.045 * (i % 2 ? 0.8 : 1)]); q.unshift([r.p[2], r.rx * 0.95]); } fin(B, [...o, ...q], mix(L.c, '#c8b070', 0.35), { rot: [0, 0, -s * Math.PI / 2], t: 0.006 }); }
  fin(B, tailPts.round(1.2), mix(L.c, '#c8b070', 0.3), { rot: [0, 0, Math.PI / 2] });
  for (const [x, z] of [[-0.02, 0.4], [0.055, 0.36]]) { B.orb(0.026, '#d8c890', { pos: [x, 0.034, z], scale: [1, 0.8, 1] }, 10, 8); B.orb(0.014, '#15131a', { pos: [x, 0.051, z], scale: [1, 0.6, 1] }, 8, 6); }
}
const geos = new Map();
function geoOf(id) {
  let g = geos.get(id);
  if (!g) {
    const L = LOOKS[id] || LOOKS.crucian, B = new Builder(null);
    (L.kind === 'eel' ? eel : L.kind === 'squid' ? squid : L.kind === 'flat' ? flat : body)(B, L);
    geos.set(id, g = B.build());
  }
  return g;
}
// 몸길이 len(m) 의 물고기 하나
export function buildFish(id, len) {
  const mesh = new THREE.Mesh(geoOf(id), baseMaterial());
  mesh.castShadow = true;
  addOutline(mesh);
  mesh.scale.setScalar(len);
  mesh.userData.flat = LOOKS[id]?.kind === 'flat';
  return mesh;
}
export const fishGlow = (id) => LOOKS[id]?.glow || null;

// 찌: 빨강·하양 몸에 가는 대
export function bobberGeometry() {
  const B = new Builder(null);
  B.orb(0.055, '#f6f1e6', { pos: [0, 0, 0], scale: [1, 1.15, 1] }, 12, 10);
  B.lathe([[0, 0.02], [0.057, 0.02], [0.05, 0.05], [0.02, 0.085], [0, 0.09]], 12, '#e2402f');
  B.cyl(0.007, 0.007, 0.2, 6, '#e2402f', { pos: [0, 0.16, 0] });
  B.cyl(0.006, 0.004, 0.12, 6, '#5a4a3a', { pos: [0, -0.1, 0] });
  return B.build();
}
// 물속에 비친 그림자(수면에 눕힌 물고기 꼴)
export function shadowGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0, 0.5); s.quadraticCurveTo(0.13, 0.28, 0.1, 0); s.quadraticCurveTo(0.07, -0.25, 0.025, -0.36); s.lineTo(0.12, -0.52); s.lineTo(0, -0.46); s.lineTo(-0.12, -0.52); s.lineTo(-0.025, -0.36);
  s.quadraticCurveTo(-0.07, -0.25, -0.1, 0); s.quadraticCurveTo(-0.13, 0.28, 0, 0.5);
  const g = new THREE.ShapeGeometry(s, 8);
  g.rotateX(Math.PI / 2); g.scale(1, 1, 1);
  return g;
}

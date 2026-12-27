// 풀·들꽃: 플레이어 둘레의 칸(8m)마다 풀포기를 심고, 걸어가면 뒤쪽 칸을 앞쪽으로 옮겨 다시 심는다.
// 한 겹(풀/꽃)이 그리기 호출 하나. 흔들림·밟힘·거리별 솎아내기는 정점 셰이더가 한다.
import * as THREE from 'three';
import { makeToon, wind, shading } from '../models/util.js';
import { heightAt, groundInfo, groundShade } from './terrain.js';
import { wildAt } from '@shared/forms.js';
import { CLEARS } from '@shared/nm/spots.js';
import { JINE } from '@shared/jine.js';
import { ringDist } from '@shared/ring.js';
import { biomeAt, deckHeight, inBounds, REED, REED_CAMP, SORGHUM, FALL, SUNHILL, ISLE } from '@shared/world.js';
import { hash2, vnoise, smoothstep } from '@shared/noise.js';

const CELL = 8;
const TIERS = {
  low: { r: 3, grass: 30, flower: 4, brush: 1, reed: 12, far: 22 },
  mid: { r: 4, grass: 66, flower: 8, brush: 4, reed: 24, far: 33 },
  high: { r: 5, grass: 104, flower: 11, brush: 6, reed: 34, far: 42 },
};
// 생태별: 풀 밀도, 키, 꽃 밀도, 꽃 색(선형 rgb 로 바꿔 둔다)
const lin = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const BIOME = {
  plains: { d: 1, h: 1, f: 1, cols: ['#ffffff', '#ffe36a', '#ff9ec4', '#ffffff'] },
  pine: { d: 0.62, h: 0.9, f: 0.5, cols: ['#bcd6ff', '#ffffff'] },
  bamboo: { d: 0.8, h: 1.05, f: 0.7, cols: ['#ffffff', '#d2b6ff'] },
  pass: { d: 0.55, h: 0.85, f: 0.6, cols: ['#ffe36a', '#ffb45e'] },
  maple: { d: 0.75, h: 0.95, f: 1, cols: ['#ff8a4a', '#ffcf5a', '#ff6248'] },
  marsh: { d: 0.9, h: 1.7, f: 0.25, cols: ['#f4f0c8'] },
  ruins: { d: 0.6, h: 1, f: 0.6, cols: ['#c59cff', '#ffffff'] },
  hill: { d: 0.3, h: 0.8, f: 0.15, cols: ['#b9a6ff'] },
  reed: { d: 0.5, h: 1.15, f: 0.35, cols: ['#ffffff', '#c9b6ff', '#ffe08a'] },
  nether: { d: 0.22, h: 0.75, f: 0.9, cols: ['#ff3a2a', '#ff5a48', '#e8283a'] },      // 마른 풀 사이로 핀 붉은 꽃무릇
  temple: { d: 0.7, h: 0.9, f: 0.7, cols: ['#ffffff', '#ffd0e4', '#ffe36a'] }, palace: { d: 0, h: 1, f: 0, cols: ['#ffffff'] }, forge: { d: 0, h: 1, f: 0, cols: ['#ffffff'] },
  north: { d: 0.4, h: 0.9, f: 0.5, cols: ['#ffffff', '#ffd9ea', '#cfe4ff'] }, snowfield: { d: 0.45, h: 0.95, f: 1, cols: ['#ffffff', '#ffc4dc', '#ffe27a', '#e6d2ff'] },
  birch: { d: 0.5, h: 0.95, f: 0.7, cols: ['#ffffff', '#ffe98a'] }, spring: { d: 0.7, h: 1.15, f: 0.9, cols: ['#ff9a5a', '#ffd06a', '#ffffff'] },
  cliff: { d: 0.18, h: 0.7, f: 0.3, cols: ['#cfe4ff', '#ffffff'] }, peak: { d: 0.18, h: 0.7, f: 0.4, cols: ['#ffffff', '#bcd6ff'] }, fortress: { d: 0, h: 1, f: 0, cols: ['#ffffff'] },
  shoal: { d: 0, h: 1, f: 0, cols: ['#ffffff'] }, sky: { d: 0, h: 1, f: 0, cols: ['#ffffff'] },
  // 해거름: 마른 금빛 풀, 달맞이꽃이 핀 골, 이끼 낀 숲, 붉은 밭두렁
  dusk: { d: 0.8, h: 1.1, f: 0.6, cols: ['#ffd06a', '#ff9a5a', '#ffffff'] }, passes: { d: 0.55, h: 0.95, f: 0.45, cols: ['#ffb45e', '#e6d2ff'] },
  mill: { d: 0.8, h: 0.9, f: 1, cols: ['#fff3a0', '#ffffff', '#fff9d0'] }, ropewood: { d: 0.4, h: 0.85, f: 0.25, cols: ['#d8c8ff', '#b8a0d0'] }, sorghum: { d: 0.4, h: 1, f: 0.4, cols: ['#ff5a48', '#ffb45e'] },
  strand: { d: 0.35, h: 1.05, f: 0.5, cols: ['#ff8fb4', '#ffffff'] }, salt: { d: 0.18, h: 0.7, f: 0.6, cols: ['#ff6a6a', '#ffb0b0'] }, kite: { d: 0.95, h: 0.85, f: 1, cols: ['#ffffff', '#ffe36a', '#ffb8d8'] },
  goat: { d: 0.5, h: 0.75, f: 0.7, cols: ['#ffffff', '#d8c4ff', '#ffe27a'] }, floe: { d: 0.16, h: 0.7, f: 0.4, cols: ['#ffffff', '#bcd6ff'] },
  gamgol: { d: 0.6, h: 0.9, f: 0.4, cols: ['#ffb45e', '#ffffff'] }, sunhill: { d: 0.75, h: 0.9, f: 0.7, cols: ['#ffd84a', '#ffffff'] }, longshade: { d: 0.5, h: 1.2, f: 0.25, cols: ['#ffb45e', '#e0b8d0'] }, isle: { d: 0.6, h: 0.9, f: 1, cols: ['#ffe24a', '#ffb030', '#fff6c0'] },
  whale: { d: 0.3, h: 0.8, f: 0.7, cols: ['#ffffff', '#bcd0ff'] }, bells: { d: 0.75, h: 1, f: 1, cols: ['#b8a0ff', '#e8dcff', '#ffe9a8'] }, glassy: { d: 0.5, h: 1.05, f: 0.8, cols: ['#b8fff0', '#ffffff'] }, wish: { d: 0.8, h: 0.9, f: 1, cols: ['#ffd0ec', '#ffffff', '#ffe9a8'] }, dials: { d: 0.4, h: 0.75, f: 0.8, cols: ['#ffeb9a', '#cfe0ff'] },
  altar: { d: 0.16, h: 0.6, f: 0.5, cols: ['#fff3c0', '#ffffff'] },
  // 미리내: 별빛 어린 푸른 풀과 스스로 빛나는 잔꽃
  miri: { d: 0.8, h: 1.05, f: 0.9, cols: ['#fff6c8', '#d8e4ff', '#ffffff'] }, starfield: { d: 0.75, h: 1, f: 1, cols: ['#ffeb9a', '#ffffff', '#cfe0ff'] }, fords: { d: 0.85, h: 1.3, f: 0.7, cols: ['#b8fff0', '#ffffff'] },
  dolmens: { d: 0.55, h: 0.85, f: 0.6, cols: ['#e8d8ff', '#ffffff'] }, loom: { d: 0.8, h: 1.1, f: 1, cols: ['#ffc8ec', '#fff0fa', '#e4ccff'] }, crows: { d: 0.3, h: 0.9, f: 0.2, cols: ['#a8b4f0'] }, nightend: { d: 0.2, h: 0.9, f: 0.25, cols: ['#8f7ce0', '#c4b0ff'] }, night: { d: 0, h: 1, f: 0, cols: ['#ffffff'] },
};
for (const b of Object.values(BIOME)) b.cols = b.cols.map(lin);

// ---------------------------------------------------------------- 지오메트리
function push(arr, ...v) { for (const x of v) arr.push(x); }

// 풀포기: 바깥으로 휘는 가는 잎 여섯 장(밑동은 짙고 끝은 밝다)
function tuftGeometry() {
  const pos = [], col = [], mixA = [], idx = [];
  const blades = 6;
  for (let b = 0; b < blades; b++) {
    const a = (b / blades) * Math.PI * 2 + (b % 2) * 0.55;
    const dx = Math.sin(a), dz = Math.cos(a);          // 잎이 눕는 방향
    const ta = a + (b % 3 - 1) * 0.7, sx = Math.cos(ta), sz = -Math.sin(ta);                 // 잎 너비 방향
    const r0 = 0.02 + ((b * 5) % 6) * 0.026, h = 0.24 + ((b * 7) % 6) * 0.042, lean = 0.07 + ((b * 3) % 5) * 0.04;
    const w0 = 0.021, w1 = 0.026;
    const o = pos.length / 3, bx = dx * r0, bz = dz * r0;
    push(pos, bx - sx * w0, 0, bz - sz * w0, bx + sx * w0, 0, bz + sz * w0);
    const mx = bx + dx * lean * 0.32, mz = bz + dz * lean * 0.32;
    push(pos, mx - sx * w1, h * 0.55, mz - sz * w1, mx + sx * w1, h * 0.55, mz + sz * w1);
    push(pos, bx + dx * lean, h, bz + dz * lean);
    push(col, 0.74, 0.8, 0.86, 0.74, 0.8, 0.86, 1.04, 1.06, 0.94, 1.12, 1.12, 0.94, 1.5, 1.4, 0.86);
    push(mixA, 1, 1, 1, 1, 1);
    push(idx, o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4);
  }
  return finish(pos, col, mixA, idx);
}

// 덤불풀: 가운데서 사방으로 휘어 늘어지는 넓은 잎(고사리·비비추 같은 숲 바닥 풀)
function brushGeometry() {
  const pos = [], col = [], mixA = [], idx = [];
  const F = 7, SEG = [[0, 0.02, 0.012], [0.16, 0.2, 0.05], [0.36, 0.31, 0.062], [0.56, 0.3, 0.044], [0.72, 0.2, 0.004]];     // [바깥으로, 높이, 반너비]
  for (let f = 0; f < F; f++) {
    const a = (f / F) * Math.PI * 2 + (f % 2) * 0.3, dx = Math.sin(a), dz = Math.cos(a), sx = dz, sz = -dx, k = 0.72 + ((f * 5) % 7) * 0.055, o = pos.length / 3;
    SEG.forEach(([r, h, w], i) => {
      const t = i / (SEG.length - 1), c = 0.62 + t * 0.62;
      push(pos, (dx * r - sx * w) * k, h * (1.25 - k * 0.3) - w * 0.25, (dz * r - sz * w) * k, (dx * r + sx * w) * k, h * (1.25 - k * 0.3) + w * 0.12, (dz * r + sz * w) * k);
      push(col, c * 0.9, c * 0.95, c, c * 1.12, c * 1.1, c * 0.92);
      push(mixA, 1, 1);
      if (i) { const q = o + i * 2; push(idx, q - 2, q - 1, q, q - 1, q + 1, q); }
    });
  }
  return finish(pos, col, mixA, idx);
}

// 들꽃 세 송이: 가는 줄기 + 위로 벌어진 꽃잎 다섯 장
function flowerGeometry() {
  const pos = [], col = [], mixA = [], idx = [];
  const spots = [[0, 0, 0.27], [0.15, 0.06, 0.2], [-0.1, 0.14, 0.33]];
  for (const [fx, fz, h] of spots) {
    let o = pos.length / 3;
    push(pos, fx - 0.008, 0, fz, fx + 0.008, 0, fz, fx, h, fz);
    push(col, 0.25, 0.5, 0.2, 0.25, 0.5, 0.2, 0.34, 0.62, 0.26);
    push(mixA, 0, 0, 0);
    push(idx, o, o + 1, o + 2);
    o = pos.length / 3;
    push(pos, fx, h, fz); push(col, 1.0, 0.82, 0.25); push(mixA, 0);
    const P = 5, R = 0.092;
    // 꽃잎 한 장 = 삼각형 하나
    for (let i = 0; i < P; i++) {
      const a0 = (i / P) * Math.PI * 2, a1 = a0 + (Math.PI * 2 / P) * 0.8;
      push(pos, fx + Math.sin(a0) * R, h + 0.035, fz + Math.cos(a0) * R);
      push(pos, fx + Math.sin(a1) * R, h + 0.035, fz + Math.cos(a1) * R);
      push(col, 1.05, 1.05, 1.05, 1.05, 1.05, 1.05);
      push(mixA, 1, 1);
      const q = o + 1 + i * 2;
      push(idx, o, q, q + 1);
    }
  }
  return finish(pos, col, mixA, idx);
}

// 억새: 길게 휘는 잎과, 한쪽으로 늘어진 은빛 이삭 셋
function reedGeometry() {
  const pos = [], col = [], mixA = [], idx = [];
  for (let b = 0; b < 4; b++) {
    const a = (b / 4) * Math.PI * 2 + (b % 2) * 0.5, dx = Math.sin(a), dz = Math.cos(a), sx = dz, sz = -dx, h = 0.62 + ((b * 3) % 5) * 0.09, lean = 0.2 + ((b * 2) % 5) * 0.07, o = pos.length / 3;
    push(pos, dx * 0.03 - sx * 0.016, 0, dz * 0.03 - sz * 0.016, dx * 0.03 + sx * 0.016, 0, dz * 0.03 + sz * 0.016);
    push(pos, dx * lean * 0.35 - sx * 0.017, h * 0.62, dz * lean * 0.35 - sz * 0.017, dx * lean * 0.35 + sx * 0.017, h * 0.62, dz * lean * 0.35 + sz * 0.017);
    push(pos, dx * lean, h * 0.94, dz * lean);
    push(col, 0.6, 0.62, 0.56, 0.6, 0.62, 0.56, 1, 1, 0.9, 1, 1, 0.9, 1.3, 1.2, 0.86); push(mixA, 1, 1, 1, 1, 1);
    push(idx, o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4);
  }
  // 이삭: 대 끝에서 가는 술 여러 가닥이 부챗살로 퍼졌다가 한쪽으로 숙는다
  [[0.02, 0.03, 1.2, 0.2], [-0.09, 0.03, 1.0, 1.1], [0.08, -0.07, 0.88, -0.6], [-0.02, -0.09, 1.09, 0.6]].forEach(([ax, az, h, tw], n) => {
    const o = pos.length / 3, wx = Math.cos(0.4 + tw * 0.35), wz = Math.sin(0.4 + tw * 0.35), tx = ax + wx * 0.05, tz = az + wz * 0.05;
    push(pos, ax - 0.008, 0, az, ax + 0.008, 0, az, tx, h * 0.8, tz); push(col, 0.8, 0.74, 0.5, 0.8, 0.74, 0.5, 1, 0.88, 0.62); push(mixA, 0.8, 0.8, 0.8); push(idx, o, o + 1, o + 2);
    for (let i = 0; i < 5; i++) {
      const q = pos.length / 3, u = i / 4 - 0.5, y0 = h * 0.8 - 0.1 + Math.abs(u) * -0.05 + i * 0.012, l = 0.3 - Math.abs(u) * 0.12 + ((i + n) % 3) * 0.03, sx = -wz, sz = wx, out = 0.05 + (i % 2) * 0.035, c = 0.94 + ((i * 2 + n) % 5) * 0.045;
      const P = (t, d) => { const y = y0 + l * (1.25 * t - 0.62 * t * t), a = out * t + 0.15 * t * t, b = u * 0.17 * Math.sqrt(t); return [ax + wx * (0.045 + a) + sx * (b + d), y, az + wz * (0.045 + a) + sz * (b + d)]; };
      push(pos, ...P(0, -0.006), ...P(0, 0.006), ...P(0.45, -0.021), ...P(0.45, 0.021), ...P(1, 0));
      push(col, 0.92 * c, 0.78 * c, 0.58 * c, 0.92 * c, 0.78 * c, 0.58 * c, 1.03 * c, 0.95 * c, 0.8 * c, 1.03 * c, 0.95 * c, 0.8 * c, 1.12 * c, 1.08 * c, 0.98 * c); push(mixA, 0.3, 0.3, 0.2, 0.2, 0.12);
      push(idx, q, q + 1, q + 2, q + 1, q + 3, q + 2, q + 2, q + 3, q + 4);
    }
  });
  return finish(pos, col, mixA, idx);
}

// 수수: 곧은 대 하나에 길게 휘어 늘어지는 잎과 묵직한 붉은 이삭
function sorghumGeometry() {
  const pos = [], col = [], mixA = [], idx = [], H = 1.74;
  for (const a of [0, 1.57]) { const sx = Math.cos(a) * 0.022, sz = -Math.sin(a) * 0.022; const o = pos.length / 3; push(pos, -sx, 0, -sz, sx, 0, sz, -sx * 0.6, H, -sz * 0.6, sx * 0.6, H, sz * 0.6); for (const k of [0.7, 0.7, 1.05, 1.05]) push(col, 0.78 * k, 0.72 * k, 0.4 * k); push(mixA, 0.35, 0.35, 0.35, 0.35); push(idx, o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  [[0.34, 0.1, 0.62], [0.62, 2.3, 0.74], [0.9, 4.4, 0.72], [1.16, 1.2, 0.6], [1.36, 3.5, 0.5]].forEach(([y, a, L], n) => {
    const dx = Math.sin(a), dz = Math.cos(a), sx = dz, sz = -dx, o = pos.length / 3, S = [[0, 0, 0.022], [0.36, 0.24, 0.05], [0.74, 0.16, 0.036], [1, -0.12, 0.002]];
    S.forEach(([t, up, w], i) => { const c = 0.62 + i * 0.16 + n * 0.03; push(pos, dx * L * t - sx * w, y + up * L, dz * L * t - sz * w, dx * L * t + sx * w, y + up * L + w * 0.35, dz * L * t + sz * w); push(col, 0.62 * c, 0.74 * c, 0.34 * c, 0.86 * c, 0.9 * c, 0.42 * c); push(mixA, 0.3, 0.3); if (i) { const q = o + i * 2; push(idx, q - 2, q - 1, q, q - 1, q + 1, q); } });
  });
  // 이삭: 여섯 모 방추를 두 겹으로
  const R = [[H - 0.06, 0.02, 0.5], [H + 0.08, 0.085, 0.72], [H + 0.24, 0.1, 1], [H + 0.38, 0.055, 1.25], [H + 0.45, 0.004, 1.4]], N = 5, o = pos.length / 3;
  for (const [y, r, k] of R) for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2 + y * 3, b = r * (1 + (i % 2) * 0.22), lean = Math.max(0, y - H) * 0.22; push(pos, Math.sin(a) * b + lean, y - lean * 0.25, Math.cos(a) * b); const q = k * (i % 2 ? 0.86 : 1.06); push(col, 0.62 * q, 0.13 * q, 0.07 * q); push(mixA, 0); }
  for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < N; i++) { const a = o + j * N + i, b = o + j * N + ((i + 1) % N); push(idx, a, b, a + N, b, b + N, a + N); }
  return finish(pos, col, mixA, idx);
}

// 해바라기: 굵은 대, 넓은 잎 넷, 커다란 꽃 한 송이. 꽃은 +z 를 보고 살짝 고개를 숙인다
function sunflowerGeometry() {
  const pos = [], col = [], mixA = [], idx = [], H = 1.5, T = 0.32, c0 = Math.cos(T), s0 = Math.sin(T);
  for (const a of [0, 1.57]) { const sx = Math.cos(a) * 0.026, sz = -Math.sin(a) * 0.026, o = pos.length / 3; push(pos, -sx, 0, -sz, sx, 0, sz, -sx * 0.7, H, -sz * 0.7 - 0.02, sx * 0.7, H, sz * 0.7 - 0.02); for (const k of [0.5, 0.5, 0.86, 0.86]) push(col, 0.42 * k, 0.62 * k, 0.24 * k); push(mixA, 0.2, 0.2, 0.2, 0.2); push(idx, o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  [[0.42, 1.1, 0.42], [0.62, 4.0, 0.44], [0.86, 2.4, 0.38], [1.06, 5.3, 0.32]].forEach(([y, a, L], n) => {
    const dx = Math.sin(a), dz = Math.cos(a), sx = dz, sz = -dx, o = pos.length / 3;
    [[0.04, 0.02, 0.012], [0.4, 0.16, 0.15], [0.78, 0.1, 0.1], [1.05, -0.1, 0.004]].forEach(([t, up, w], i) => { const c = 0.7 + i * 0.14 + n * 0.04; push(pos, dx * L * t - sx * w, y + up * L, dz * L * t - sz * w, dx * L * t + sx * w, y + up * L + 0.02, dz * L * t + sz * w); push(col, 0.28 * c, 0.5 * c, 0.16 * c, 0.4 * c, 0.66 * c, 0.22 * c); push(mixA, 0.12, 0.12); if (i) { const q = o + i * 2; push(idx, q - 2, q - 1, q, q - 1, q + 1, q); } });
  });
  // 꽃: 겹으로 돌려난 꽃잎과 볼록한 씨방. 뒤에서는 꽃받침이 보인다
  const at = (x, y, z) => { push(pos, x, H + 0.06 + y * c0 - z * s0, 0.05 + z * c0 + y * s0 * -1 + 0.02); };
  for (const [n, r, w, z, k, off] of [[13, 0.35, 0.062, 0.0, 0.86, 0], [13, 0.31, 0.056, 0.024, 1.05, 0.24]]) for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + off, x = Math.sin(a), y = Math.cos(a), o = pos.length / 3; at(x * 0.1 - y * w * 0.7, y * 0.1 + x * w * 0.7, z); at(x * 0.1 + y * w * 0.7, y * 0.1 - x * w * 0.7, z); at(x * r * 0.72 - y * w, y * r * 0.72 + x * w, z + 0.03); at(x * r * 0.72 + y * w, y * r * 0.72 - x * w, z + 0.03); at(x * r, y * r, z + 0.005); for (const q of [0.82, 0.82, 1, 1, 1.12]) push(col, 1.0 * q * k, 0.62 * q * k, 0.05 * q * k); push(mixA, 0, 0, 0, 0, 0); push(idx, o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4); }
  { const o = pos.length / 3, N = 9; at(0, 0, 0.075); push(col, 0.2, 0.1, 0.03); push(mixA, 0); for (const [r, z, q] of [[0.075, 0.066, 0.75], [0.135, 0.03, 1.3]]) for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2; at(Math.sin(a) * r, Math.cos(a) * r, z); push(col, 0.24 * q, 0.12 * q, 0.03 * q); push(mixA, 0); } for (let i = 0; i < N; i++) { const j = (i + 1) % N; push(idx, o, o + 1 + i, o + 1 + j, o + 1 + i, o + 1 + N + i, o + 1 + j, o + 1 + j, o + 1 + N + i, o + 1 + N + j); } }
  { const o = pos.length / 3, N = 8; at(0, 0, -0.07); push(col, 0.3, 0.5, 0.16); push(mixA, 0.1); for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2, r = i % 2 ? 0.2 : 0.13; at(Math.sin(a) * r, Math.cos(a) * r, -0.012); push(col, 0.3, 0.52, 0.18); push(mixA, 0.1); } for (let i = 0; i < N; i++) push(idx, o, o + 1 + ((i + 1) % N), o + 1 + i); }
  return finish(pos, col, mixA, idx);
}

function finish(pos, col, mixA, idx) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aMix', new THREE.Float32BufferAttribute(mixA, 1));
  // 법선은 모두 위쪽: 땅과 똑같이 빛을 받는다
  const nor = new Float32Array(pos.length);
  for (let i = 1; i < nor.length; i += 3) nor[i] = 1;
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

// ---------------------------------------------------------------- 재질
function grassMaterial(shared) {
  const m = makeToon({ rim: 0, side: THREE.DoubleSide, trans: 0.3 });
  const base = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    base(sh, r);
    sh.uniforms.uTime = wind.uTime;
    sh.uniforms.uFocus = shared.uFocus;
    sh.uniforms.uRange = shared.uRange;
    sh.uniforms.uTrim = shared.uTrim;
    // 양면 재질은 뒷면 법선을 뒤집어 어둡게 만든다 → 앞뒤 모두 위쪽 법선 그대로 쓴다
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n\tnormal = normalize( vNormal );');
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 aTuft;
attribute vec4 aTint;
attribute float aMix;
uniform float uTime;
uniform vec3 uFocus;
uniform vec2 uRange;
uniform float uTrim;`)
      .replace('#include <color_vertex>', '#include <color_vertex>\n\tvColor.rgb *= mix( vec3( 1.0 ), aTint.rgb, aMix );')
      .replace('#include <begin_vertex>', `
	float gA = aTint.a * 6.2831853;
	float gs = sin( gA ), gc = cos( gA );
	vec3 transformed = vec3( position.x * gc + position.z * gs, position.y, position.z * gc - position.x * gs ) * aTuft.w;
	{
		vec2 gd = aTuft.xz - uFocus.xz;
		float gl = length( gd );
		// 멀수록 솎아낸다(포기마다 사라지는 거리가 다르다)
		float gmax = mix( uRange.x, uRange.y, fract( aTint.a * 7.31 ) );
		transformed *= 1.0 - smoothstep( gmax * 0.78, gmax, gl );
		// 이야기 장면의 무대에서는 키를 낮춘다(배우를 가리지 않게)
		transformed.y /= 1.0 + transformed.y * uTrim * 2.2 * ( 1.0 - smoothstep( 6.0, 10.0, gl ) );
		float gh = transformed.y;
		// 바람: 잔 떨림 + 들판을 훑고 가는 큰 물결
		float gp = uTime * 1.7 + aTuft.x * 0.37 + aTuft.z * 0.29;
		float gust = sin( uTime * 0.8 + aTuft.x * 0.11 - aTuft.z * 0.07 ) * 0.5 + 0.5;
		// 바람결이 지나가는 자리는 잎 뒷면이 뒤집혀 밝게 빛난다
		float wave = smoothstep( 0.72, 1.0, sin( uTime * 1.15 + aTuft.x * 0.16 + aTuft.z * 0.09 + sin( aTuft.z * 0.13 + aTuft.x * 0.05 ) * 1.6 ) );
		vColor.rgb *= 1.0 + wave * smoothstep( 0.1, 0.45, gh ) * aMix * vec3( 0.3, 0.3, 0.22 );
		transformed.x += ( sin( gp ) * 0.1 + gust * 0.3 + wave * 0.22 ) * gh;
		transformed.z += ( cos( gp * 0.83 ) * 0.08 + gust * 0.12 ) * gh;
		// 밟으면 바깥으로 눕는다
		float gpush = ( 1.0 - smoothstep( 0.25, 1.0, gl ) ) * gh;
		transformed.xz += normalize( gd + vec2( 0.0001 ) ) * gpush * 1.1;
		transformed.y -= gpush * 0.45;
		transformed += aTuft.xyz;
	}`);
  };
  m.customProgramCacheKey = () => (shading.lite ? 'grass:lite' : 'grass');
  return m;
}

// ---------------------------------------------------------------- 한 겹
const _gi = new Float32Array(4);

class Layer {
  constructor(geo, mat, perCell, fill) {
    this.geo = geo; this.mat = mat; this.perCell = perCell; this.fill = fill;
    this.mesh = null; this.slots = []; this.map = new Map();
  }
  build(scene, r) {
    this.dispose(scene);
    const n = (2 * r + 1) ** 2, K = this.perCell;
    const g = this.geo.clone();
    this.tuft = new THREE.InstancedBufferAttribute(new Float32Array(n * K * 4), 4);
    this.tint = new THREE.InstancedBufferAttribute(new Float32Array(n * K * 4), 4);
    this.tuft.setUsage(THREE.DynamicDrawUsage); this.tint.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aTuft', this.tuft); g.setAttribute('aTint', this.tint);
    g.instanceCount = n * K;
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    this.mesh.name = 'grass';
    scene.add(this.mesh);
    this.slots = Array.from({ length: n }, (_, i) => ({ i, key: null }));
    this.map.clear();
    this.r = r;
  }
  dispose(scene) {
    if (!this.mesh) return;
    scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mesh = null;
  }
  // 필요한 칸 중 아직 없는 것을 빈 자리에 채운다. 한 번에 budget 칸까지
  update(ccx, ccz, budget) {
    const r = this.r, need = [];
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      const key = (ccx + dx) + ',' + (ccz + dz);
      if (!this.map.has(key)) need.push([ccx + dx, ccz + dz, key, dx * dx + dz * dz]);
    }
    if (!need.length) return;
    need.sort((a, b) => a[3] - b[3]);
    const free = this.slots.filter((s) => {
      if (s.key === null) return true;
      const [x, z] = s.key.split(',').map(Number);
      return Math.abs(x - ccx) > r || Math.abs(z - ccz) > r;
    });
    const K = this.perCell;
    let lo = Infinity, hi = -Infinity;
    for (let k = 0; k < need.length && k < budget && free.length; k++) {
      const [cx, cz, key] = need[k], slot = free.pop();
      if (slot.key !== null) this.map.delete(slot.key);
      slot.key = key; this.map.set(key, slot);
      this.fill(cx, cz, this.tuft.array, this.tint.array, slot.i * K, K);
      lo = Math.min(lo, slot.i * K); hi = Math.max(hi, slot.i * K + K);
    }
    if (hi > lo) {
      // 바뀐 범위만 올린다
      for (const a of [this.tuft, this.tint]) { a.addUpdateRange(lo * 4, (hi - lo) * 4); a.needsUpdate = true; }
    }
  }
}

// 한 자리에 풀이 자랄 수 있나: 0(안 됨) … 1
function grow(x, z, out) {
  if (!inBounds(x, z)) return 0;
  for (const p of CLEARS) { const a = x - p.x, b = z - p.z, d = a * a + b * b; if (d < 130 || (d < 220 && hash2(Math.floor(x / 1.7), Math.floor(z / 1.7), 33) < 0.5)) return 0; }      // 도깨비 장이 서는 빈터
  { const d = ringDist(x, z); if (d < 19.6 || (d < 22.5 && hash2(Math.floor(x / 1.7), Math.floor(z / 1.7), 34) < 0.55)) return 0; }      // 비무장
  { const d = Math.hypot(x - JINE.x, z - JINE.z); if (d < JINE.R - 5 || (d < JINE.R + 2 && hash2(Math.floor(x / 1.7), Math.floor(z / 1.7), 35) < 0.7)) return 0; }      // 지네골
  groundInfo(x, z, out);
  if (out[3] > 0.3) return 0;
  const h = heightAt(x, z);
  if (h < 0.3 || deckHeight(x, z) > h || wildAt(x, z, 0)) return 0;
  out[3] = h;
  return 1;
}

function fillGrass(cx, cz, tuft, tint, start, K) {
  const x0 = cx * CELL, z0 = cz * CELL;
  const bi = biomeAt(x0 + CELL / 2, z0 + CELL / 2), B = BIOME[bi.biome] || BIOME.plains;
  const dens = bi.w > 0.12 ? B.d : 1, tall = bi.w > 0.12 ? B.h : 1;
  for (let i = 0; i < K; i++) {
    const o = (start + i) * 4;
    const u = hash2(cx * 131 + i, cz * 71 - i, 5), v = hash2(cx * 37 - i, cz * 113 + i, 6), w = hash2(cx + i * 17, cz - i * 29, 7);
    const x = x0 + u * CELL, z = z0 + v * CELL;
    // 듬성듬성한 빈터를 만든다
    const patch = hash2(Math.floor(x / 2.6), Math.floor(z / 2.6), 9);
    if (w > dens || patch < 0.16 || !grow(x, z, _gi)) { tuft[o + 3] = 0; continue; }
    const sc = (0.85 + w * 0.75) * tall * (patch > 0.8 ? 1.35 : 1);
    tuft[o] = x; tuft[o + 1] = _gi[3] - 0.02; tuft[o + 2] = z; tuft[o + 3] = sc;
    const k = (0.94 + v * 0.14) * (1 - 0.42 * groundShade.at(x, z));
    tint[o] = _gi[0] * k; tint[o + 1] = _gi[1] * k; tint[o + 2] = _gi[2] * k; tint[o + 3] = u;
  }
}

function fillFlowers(cx, cz, tuft, tint, start, K) {
  const x0 = cx * CELL, z0 = cz * CELL;
  const bi = biomeAt(x0 + CELL / 2, z0 + CELL / 2), B = BIOME[bi.biome] || BIOME.plains;
  const dens = (bi.w > 0.12 ? B.f : 1) * (0.25 + hash2(cx, cz, 21) * 0.95);      // 칸마다 꽃이 많고 적다
  // 꽃은 무리 지어 핀다: 칸마다 무리 두 곳
  const c1x = x0 + hash2(cx, cz, 22) * CELL, c1z = z0 + hash2(cx, cz, 23) * CELL;
  const c2x = x0 + hash2(cx, cz, 24) * CELL, c2z = z0 + hash2(cx, cz, 25) * CELL;
  const col1 = B.cols[Math.floor(hash2(cx, cz, 26) * B.cols.length)], col2 = B.cols[Math.floor(hash2(cx, cz, 27) * B.cols.length)];
  for (let i = 0; i < K; i++) {
    const o = (start + i) * 4;
    const u = hash2(cx * 53 + i, cz * 97 - i, 31), v = hash2(cx * 19 - i, cz * 41 + i, 32), w = hash2(cx + i * 13, cz - i * 7, 33);
    const first = i % 2 === 0;
    const a = u * Math.PI * 2, rad = 0.2 + v * 1.5;
    const x = (first ? c1x : c2x) + Math.sin(a) * rad, z = (first ? c1z : c2z) + Math.cos(a) * rad;
    if (w > dens || !grow(x, z, _gi)) { tuft[o + 3] = 0; continue; }
    const c = first ? col1 : col2;
    tuft[o] = x; tuft[o + 1] = _gi[3] - 0.01; tuft[o + 2] = z; tuft[o + 3] = 0.9 + w * 0.6;
    tint[o] = c[0]; tint[o + 1] = c[1]; tint[o + 2] = c[2]; tint[o + 3] = u;
  }
}

// 숲마다 다른 덤불풀 색과 양
const BRUSH = {
  reed: [0.12, '#a89c56'],
  plains: [0.16, '#4f9a3e'], pine: [0.85, '#3f8a56'], bamboo: [0.9, '#5aa24a'], pass: [0.3, '#8a9a4a'], maple: [0.8, '#a8843a'],
  marsh: [0.7, '#4f8a58'], ruins: [0.4, '#6a9468'], hill: [0.3, '#6e6a94'], nether: [0.2, '#7a4a48'], altar: [0.05, '#8a9a62'],
  north: [0.12, '#6f9468'], snowfield: [0.12, '#7fa66a'], birch: [0.55, '#a89a4e'], spring: [0.7, '#8a8a4a'], cliff: [0.12, '#7a8a94'], peak: [0.14, '#6f8a84'], fortress: [0, '#7a8a9a'],
  dusk: [0.2, '#a08a48'], passes: [0.3, '#96884a'], mill: [0.35, '#7fa282'], ropewood: [0.75, '#5a6a44'], sorghum: [0.16, '#9a6a3e'], sky: [0, '#c8b8a0'],
  miri: [0.22, '#6a80c4'], starfield: [0.14, '#7a8cd4'], fords: [0.4, '#58a8b4'], dolmens: [0.2, '#8478bc'], loom: [0.55, '#b088cc'], crows: [0.24, '#5a588c'], nightend: [0.2, '#443a6c'], night: [0, '#443a6c'],
  strand: [0.1, '#a8a05c'], salt: [0.06, '#b06a5a'], kite: [0.1, '#6aa844'], goat: [0.12, '#6f8a6a'], floe: [0.05, '#7f9aa4'],
  gamgol: [0.35, '#a07a3a'], sunhill: [0.1, '#8a9a3e'], longshade: [0.16, '#a08448'], isle: [0.2, '#c08a34'],
  whale: [0.08, '#7f8cc0'], bells: [0.25, '#7a70bc'], glassy: [0.3, '#58a8a8'], wish: [0.25, '#8f8ad0'], dials: [0.06, '#7078b4'],
  temple: [0.5, '#6f9a56'], palace: [0, '#7ac0b0'], shoal: [0, '#7d8a5a'], forge: [0, '#6a4a4a'],
};
for (const k in BRUSH) BRUSH[k] = { d: BRUSH[k][0], c: lin(BRUSH[k][1]) };
function fillBrush(cx, cz, tuft, tint, start, K) {
  const x0 = cx * CELL, z0 = cz * CELL;
  const bi = biomeAt(x0 + CELL / 2, z0 + CELL / 2), B = (bi.w > 0.12 && BRUSH[bi.biome]) || BRUSH.plains;
  const mx = x0 + hash2(cx, cz, 41) * CELL, mz = z0 + hash2(cx, cz, 42) * CELL;      // 무리의 한가운데
  for (let i = 0; i < K; i++) {
    const o = (start + i) * 4, u = hash2(cx * 61 + i, cz * 89 - i, 43), v = hash2(cx * 23 - i, cz * 47 + i, 44), w = hash2(cx + i * 19, cz - i * 11, 45);
    const a = u * Math.PI * 2, rad = 0.3 + v * 2.6, x = mx + Math.sin(a) * rad, z = mz + Math.cos(a) * rad;
    if (w > B.d || !grow(x, z, _gi)) { tuft[o + 3] = 0; continue; }
    tuft[o] = x; tuft[o + 1] = _gi[3] - 0.03; tuft[o + 2] = z; tuft[o + 3] = 0.7 + v * 0.75;
    const k = 0.85 + u * 0.35;
    tint[o] = (B.c[0] * 0.7 + _gi[0] * 0.3) * k; tint[o + 1] = (B.c[1] * 0.7 + _gi[1] * 0.3) * k; tint[o + 2] = (B.c[2] * 0.7 + _gi[2] * 0.3) * k; tint[o + 3] = u;
  }
}

// 억새는 바람벌에만 자란다. 모래톱 가까이에서는 성기다
const REED_C = lin('#cfc27e');
function fillReed(cx, cz, tuft, tint, start, K) {
  const x0 = cx * CELL, z0 = cz * CELL;
  for (let i = 0; i < K; i++) {
    const o = (start + i) * 4, j = i >> 2, u = hash2(cx * 67 + i, cz * 83 - i, 51), v = hash2(cx * 29 - i, cz * 59 + i, 52), w = hash2(cx + j * 23, cz - j * 13, 53);
    const x = x0 + hash2(cx * 41 + j, cz * 37 - j, 55) * CELL + (u - 0.5) * 1.5, z = z0 + hash2(cx * 53 - j, cz * 31 + j, 56) * CELL + (v - 0.5) * 1.5;      // 네 포기씩 떨기를 이룬다
    tuft[o + 3] = 0;
    const d = Math.hypot(x - REED.x, z - REED.z); if (d > REED.r + 14) continue;
    const patch = vnoise(x / 7, z / 7, 54), dens = smoothstep(REED.r + 14, REED.r - 16, d) * (0.25 + 1.1 * smoothstep(0.3, 0.52, patch));
    if (w > dens || Math.hypot(x - REED_CAMP.x, z - REED_CAMP.z) < REED_CAMP.r - 1 || !grow(x, z, _gi)) continue;
    const low = smoothstep(1.6, 5, _gi[3]); if (w > low * dens) continue;
    tuft[o] = x; tuft[o + 1] = _gi[3] - 0.03; tuft[o + 2] = z; tuft[o + 3] = 0.8 + v * 0.36 + patch * 0.2;
    const k = (0.9 + w * 0.25) * (1 - 0.35 * groundShade.at(x, z));
    tint[o] = (REED_C[0] * 0.75 + _gi[0] * 0.25) * k; tint[o + 1] = (REED_C[1] * 0.75 + _gi[1] * 0.25) * k; tint[o + 2] = (REED_C[2] * 0.75 + _gi[2] * 0.25) * k; tint[o + 3] = u;
  }
}

// 붉은 수수밭: 줄을 맞춰 심은 수수. 밭과 밭 사이는 비어 있어 싸울 자리가 난다
const SUSU_C = lin('#c9b25a');
const inField = (x, z) => { const u = x * 0.8 + z * 0.6, v = z * 0.8 - x * 0.6; return smoothstep(0.4, 0.47, vnoise(u / 21, v / 13, 57)) * smoothstep(SORGHUM.r + 6, SORGHUM.r - 14, Math.hypot(x - SORGHUM.x, z - SORGHUM.z)) * (Math.hypot(x - FALL.x, z - FALL.z) > FALL.r + 6 ? 1 : 0); };
function fillSusu(cx, cz, tuft, tint, start, K) {
  const x0 = cx * CELL, z0 = cz * CELL, NR = 5, per = Math.ceil(K / NR);
  for (let i = 0; i < K; i++) {
    const o = (start + i) * 4, row = i % NR, j = Math.floor(i / NR), u = hash2(cx * 71 + i, cz * 79 - i, 61), v = hash2(cx * 31 - i, cz * 61 + i, 62);
    const x = x0 + ((row + 0.5) / NR) * CELL + (u - 0.5) * 0.3, z = z0 + ((j + 0.15 + v * 0.7) / per) * CELL;
    tuft[o + 3] = 0;
    if (u * 0.6 > inField(x, z) || !grow(x, z, _gi) && !(_gi[3] <= 0.78)) continue;
    const h = heightAt(x, z); if (h < 1) continue;
    tuft[o] = x; tuft[o + 1] = h - 0.04; tuft[o + 2] = z; tuft[o + 3] = 0.84 + v * 0.26;
    const k = 0.86 + u * 0.3;
    tint[o] = SUSU_C[0] * k * 1.5; tint[o + 1] = SUSU_C[1] * k * 1.5; tint[o + 2] = SUSU_C[2] * k * 1.5; tint[o + 3] = v;
  }
}

// 해바라기밭: 모두 해 걸린 섬 쪽을 본다. 고개를 돌린 몇 송이만 빼고
const SUN_C = lin('#8fae4a');
const sunField = (x, z) => { const u = x * 0.46 + z * 0.89, v = z * 0.46 - x * 0.89; return smoothstep(0.36, 0.44, vnoise(u / 24, v / 15, 58)) * smoothstep(SUNHILL.r + 4, SUNHILL.r - 14, Math.hypot(x - SUNHILL.x, z - SUNHILL.z)); };
function fillSun(cx, cz, tuft, tint, start, K) {
  const x0 = cx * CELL, z0 = cz * CELL, NR = 4, n = Math.min(K, 20), per = n / NR;
  for (let i = 0; i < K; i++) {
    const o = (start + i) * 4; tuft[o + 3] = 0; if (i >= n) continue;
    const row = i % NR, j = Math.floor(i / NR), u = hash2(cx * 73 + i, cz * 83 - i, 63), v = hash2(cx * 37 - i, cz * 67 + i, 64);
    const x = x0 + ((row + 0.5) / NR) * CELL + (u - 0.5) * 0.5, z = z0 + ((j + 0.15 + v * 0.7) / per) * CELL;
    if (u * 0.6 > sunField(x, z) || !grow(x, z, _gi)) continue;
    const h = heightAt(x, z); if (h < 1.2) continue;
    tuft[o] = x; tuft[o + 1] = h - 0.04; tuft[o + 2] = z; tuft[o + 3] = 0.86 + v * 0.42;
    const k = 0.9 + u * 0.25; tint[o] = SUN_C[0] * k * 1.5; tint[o + 1] = SUN_C[1] * k * 1.5; tint[o + 2] = SUN_C[2] * k * 1.5;
    tint[o + 3] = 2 + i + (Math.atan2(ISLE.tree[0] - x, ISLE.tree[1] - z) + (v - 0.5) * 0.5) / (Math.PI * 2) + (u < 0.012 ? 0.5 : 0);
  }
}

// ---------------------------------------------------------------- 바깥에서 쓰는 것
export class Grass {
  constructor(scene, quality = 'mid') {
    this.scene = scene;
    this.shared = { uFocus: { value: new THREE.Vector3() }, uRange: { value: new THREE.Vector2(10, 30) }, uTrim: { value: 0 } };
    this.mat = grassMaterial(this.shared);
    this.layers = [];
    this.cx = null; this.cz = null;
    this.setQuality(quality);
  }
  setQuality(q) {
    const t = TIERS[q] || TIERS.mid;
    if (this.tier === t) return;
    this.tier = t;
    for (const l of this.layers) l.dispose(this.scene);
    this.layers = [
      new Layer(tuftGeometry(), this.mat, t.grass, fillGrass),
      new Layer(flowerGeometry(), this.mat, t.flower, fillFlowers),
      new Layer(brushGeometry(), this.mat, t.brush, fillBrush),
      new Layer(reedGeometry(), this.mat, t.reed, fillReed),
      new Layer(sorghumGeometry(), this.mat, t.reed, fillSusu),
      new Layer(sunflowerGeometry(), this.mat, t.reed, fillSun),
    ];
    // 한 땅에만 자라는 것: 그 땅에서 멀면 겹이 통째로 쉰다
    this.local = [[this.layers[3], REED], [this.layers[4], SORGHUM], [this.layers[5], SUNHILL]].map(([l, at]) => ({ l, at, on: false }));
    for (const l of this.layers) l.build(this.scene, t.r);
    this.shared.uRange.value.set(Math.min(11, t.far * 0.4), t.far);
    this.cx = null;
  }
  setTrim(on) { this.shared.uTrim.value = on ? 1 : 0; }
  // (x, y, z): 플레이어 발 위치
  update(x, y, z) {
    this.shared.uFocus.value.set(x, y, z);
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    const first = this.cx === null || Math.abs(cx - this.cx) > 2 || Math.abs(cz - this.cz) > 2;
    this.cx = cx; this.cz = cz;
    for (let i = 0; i < 3; i++) this.layers[i].update(cx, cz, first ? 1e9 : 10);
    for (const o of this.local) {
      const by = o.l.mesh.visible = Math.hypot(x - o.at.x, z - o.at.z) < o.at.r + 64;
      if (by) o.l.update(cx, cz, first || !o.on ? 1e9 : 10);
      o.on = by;
    }
  }
}

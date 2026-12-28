// 던전의 배경: 들어갈 때 짓고 나올 때 허문다. 방 둘레의 담(인스턴스)과 큰 볼거리(한 덩이), 떠다니는 것들
//   turtle 젖은 바위와 부러진 배, 난바다 | temple 기와 담장과 석탑, 구름바다 | palace 산호 울타리와 물고기 떼 | forge 검은 바위와 쇳물 바다 | fortress 눈 덮인 성벽과 장대, 얼음 벼랑 | sky 구름바다에 뜬 돌마루와 하늘문 | night 어둠이 삼킨 것들이 가라앉은 뱃속, 휘어 오른 갈비뼈
import * as THREE from 'three';
import { DUNGEONS, dunEdge, roomPos, inDir, linkWidth } from '@shared/dungeons.js';
import { Builder, baseMaterial, glowMaterial, rng } from '../models/util.js';
import { rockBlob, propOutline } from '../models/propkit.js';
import { getTreeTypes } from '../models/nature.js';
import { createStructure } from '../models/structures.js';
import { starShape } from '../models/miri.js';
import { fadeMaterial } from './scatter.js';

const PI = Math.PI, TAU = PI * 2;
const ST = { a: '#b2b0a4', d: '#85837a', l: '#d6d3c6' };

// 구름 한 덩이
export function puffGeo() { const B = new Builder(); for (const [x, y, z, r] of [[0, 0, 0, 1], [0.95, -0.12, 0.2, 0.74], [-0.9, -0.1, 0.1, 0.8], [0.35, 0.34, -0.2, 0.66], [-0.4, 0.28, 0.25, 0.6], [-1.45, -0.22, 0, 0.5]]) B.orb(r, '#eeb8b4', { pos: [x, y, z], scale: [1.1, 0.62, 1], color2: '#fff6ea' }, r > 0.7 ? 9 : 7, 5); return B.build(); }

// ---------------------------------------------------------------- 담의 한 칸(길이 2, 가운데가 원점, +Z 가 바깥)
const WALLS = {
  // 모래톱의 가장자리: 젖은 갯바위 | 물풀 덮인 낮은 바위 | 부러진 말뚝과 밧줄
  turtle: [
    (B) => { for (const [x, z, r, i] of [[-0.6, 0.1, 0.62, 1], [0.15, 0.3, 0.8, 2], [0.75, -0.1, 0.5, 3]]) rockBlob(B, { p: [x, r * 0.35, z], r, s: [1.1, 0.86, 0.95], seed: i, detail: 1, cuts: 8, c0: '#59646a', c1: '#a9b0a6', moss: '#6f8a58', mossAmt: 0.42 }); },
    (B) => { for (const [x, z, r, i] of [[-0.7, 0.2, 0.44, 5], [0, 0, 0.5, 6], [0.66, 0.25, 0.42, 7], [0.2, -0.55, 0.26, 8]]) rockBlob(B, { p: [x, r * 0.2, z], r, s: [1.25, 0.6, 1], seed: i, detail: 1, cuts: 6, c0: '#646c68', c1: '#b4b6a6', moss: '#86935a', mossAmt: 0.62 }); for (let i = 0; i < 9; i++) { const a = i * 0.7, x = -0.9 + i * 0.22; B.tube([x, 0.05, -0.62], [x + Math.sin(a) * 0.24, 0.1, -1.0 - (i % 3) * 0.12], 0.05, 0.02, 4, i % 2 ? '#7c8a4c' : '#5f7446'); } },
    (B) => { for (const [x, h, t] of [[-0.75, 1.5, 0.16], [-0.1, 1.05, -0.1], [0.62, 1.8, -0.2]]) { B.cyl(0.11, 0.14, h, 7, '#7a6652', { pos: [x, h / 2 - 0.2, 0], rot: [t * 0.6, 0, t], color2: '#a8937a' }); B.cyl(0.15, 0.17, 0.34, 7, '#55604a', { pos: [x, 0.1, 0] }); } B.tube([-0.7, 1.05, 0], [-0.1, 0.62, 0.05], 0.035, 0.035, 5, '#cbb48a'); B.tube([-0.1, 0.62, 0.05], [0.6, 1.2, 0], 0.035, 0.035, 5, '#cbb48a'); rockBlob(B, { p: [0.2, 0.1, 0.4], r: 0.42, s: [1.3, 0.6, 1], seed: 11, detail: 1, c0: '#59646a', c1: '#a9b0a6', moss: '#6f8a58' }); },
  ],
  temple: [
    (B) => { B.box(2.08, 0.55, 0.56, ST.d, { pos: [0, 0.2, 0] }); for (const x of [-0.7, 0, 0.7]) B.box(0.62, 0.3, 0.06, ST.a, { pos: [x, 0.3, -0.29] }); B.box(2.06, 0.75, 0.4, '#efe3c6', { pos: [0, 0.82, 0] }); B.box(2.08, 0.1, 0.46, '#8c5c3e', { pos: [0, 1.22, 0] }); for (const s of [1, -1]) B.box(2.12, 0.08, 0.5, '#46566f', { pos: [0, 1.38, s * 0.2], rot: [s * 0.55, 0, 0] }); for (let i = 0; i < 5; i++) for (const s of [1, -1]) B.cyl(0.05, 0.05, 0.5, 5, '#5d6f8c', { pos: [-0.84 + i * 0.42, 1.43, s * 0.2], rot: [PI / 2 + s * 0.55, 0, 0] }); B.box(2.1, 0.14, 0.16, '#dcdcd0', { pos: [0, 1.55, 0] }); },
    // 허물어진 칸
    (B) => { B.box(2.06, 0.5, 0.56, ST.d, { pos: [0, 0.2, 0] }); B.box(0.8, 0.5, 0.4, '#e2d3b2', { pos: [-0.62, 0.68, 0] }); for (let i = 0; i < 5; i++) rockBlob(B, { p: [0.2 + (i % 3) * 0.35, 0.5 + (i % 2) * 0.12, -0.1 + (i % 3) * 0.12], r: 0.24, seed: i, detail: 0, moss: '#86b05c' }); B.orb(0.5, '#7fae58', { pos: [0.4, 0.5, 0.1], scale: [1.2, 0.4, 0.8] }, 8, 5); },
  ],
  palace: [
    (B, G) => { rockBlob(B, { p: [0, 0.15, 0], r: 0.9, s: [1.25, 0.42, 0.6], seed: 2, c0: '#4e7f8e', c1: '#b8d8d0' }); for (const [x, h, c, r] of [[-0.7, 1.5, '#ff8a80', 0.12], [-0.25, 1.05, '#ffb09a', 0.1], [0.3, 1.7, '#f2707c', 0.13], [0.78, 1.15, '#ffa088', 0.1]]) { B.tube([x, 0.1, 0], [x + 0.12, h * 0.55, 0.05], r, r * 0.8, 6, c); B.tube([x + 0.12, h * 0.55, 0.05], [x - 0.14, h, -0.05], r * 0.8, r * 0.45, 6, c); B.tube([x + 0.1, h * 0.5, 0.05], [x + 0.4, h * 0.85, 0.1], r * 0.62, r * 0.35, 6, c); B.orb(r * 0.62, '#ffe2d8', { pos: [x - 0.14, h, -0.05] }, 6, 4); B.orb(r * 0.5, '#ffe2d8', { pos: [x + 0.4, h * 0.85, 0.1] }, 6, 4); } G.orb(0.07, '#c8fbff', { pos: [0.05, 0.55, -0.45] }, 6, 4); },
    // 조가비 기둥
    (B, G) => { B.cyl(0.4, 0.5, 0.36, 9, '#e8dcc2', { pos: [0, 0.18, 0] }); B.cyl(0.24, 0.28, 1.5, 9, '#6fc0b4', { pos: [0, 1.05, 0] }); for (const y of [0.5, 1.0, 1.5]) B.add(new THREE.TorusGeometry(0.285, 0.045, 5, 14), '#f2c650', { pos: [0, y, 0], rot: [PI / 2, 0, 0] }); for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * 2.3; B.orb(1, i % 2 ? '#f8d8cc' : '#f2b8a8', { pos: [Math.sin(a) * 0.3, 2.0 + Math.cos(a) * 0.3, 0], scale: [0.11, 0.36, 0.13], rot: [0, 0, -a] }, 7, 5); } G.orb(0.17, '#eafcff', { pos: [0, 1.98, -0.16] }, 10, 7); for (const s of [1, -1]) rockBlob(B, { p: [s * 0.75, 0.12, 0], r: 0.45, s: [1, 0.5, 0.8], seed: 5 + s, c0: '#4e7f8e', c1: '#a8ccc8' }); },
  ],
  forge: [
    (B, G) => { for (const [x, h, r] of [[-0.75, 1.35, 0.5], [-0.1, 1.95, 0.56], [0.62, 1.2, 0.5]]) { B.cone(r, h, 5, '#4a4048', { pos: [x, h / 2 - 0.1, 0.1], rot: [0.05, x * 3, x * 0.12] }); B.cone(r * 0.62, h * 0.62, 5, '#6a5a60', { pos: [x + 0.24, h * 0.28, -0.24], rot: [-0.1, x, -0.1] }); } G.box(0.05, 0.5, 0.05, '#ff7a2a', { pos: [0.24, 0.3, -0.38], rot: [0, 0, 0.5] }); G.box(0.04, 0.36, 0.05, '#ffb04a', { pos: [0.1, 0.55, -0.36], rot: [0, 0, -0.4] }); },
    // 쇠말뚝 울
    (B, G) => { B.box(2.1, 0.3, 0.6, '#3e363c', { pos: [0, 0.1, 0] }); for (const x of [-0.8, -0.4, 0, 0.4, 0.8]) { B.box(0.1, 1.5, 0.1, '#525866', { pos: [x, 0.9, 0], rot: [0, PI / 4, 0] }); B.cone(0.12, 0.34, 4, '#7c8496', { pos: [x, 1.8, 0] }); } B.box(2.08, 0.1, 0.08, '#6b7284', { pos: [0, 1.25, 0] }); B.box(2.08, 0.1, 0.08, '#6b7284', { pos: [0, 0.6, 0] }); G.orb(0.09, '#ff8a3a', { pos: [0, 1.25, -0.08] }, 7, 5); },
  ],
  fortress: [
    // 성벽: 층층이 쌓은 돌과 여장, 그 위에 앉은 눈
    (B) => {
      B.box(2.1, 0.5, 0.95, '#59667a', { pos: [0, 0.16, 0.04] });
      for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const w = 0.66, x = -0.7 + i * 0.7 + (j % 2 ? 0.17 : -0.17); B.box(w, 0.36, 0.78, ['#7c8aa0', '#8b98ac', '#6f7d94'][(i + j * 2) % 3], { pos: [Math.max(-0.72, Math.min(0.72, x)), 0.6 + j * 0.38, (i % 2) * 0.03], color2: '#a3b0c2' }); }
      B.box(2.12, 0.12, 0.98, '#5d6a80', { pos: [0, 1.78, 0] });
      for (const x of [-0.53, 0.53]) { B.box(0.78, 0.52, 0.5, '#8290a6', { pos: [x, 2.08, 0.14], color2: '#a3b0c2' }); B.box(0.2, 0.2, 0.52, '#39465c', { pos: [x, 2.08, 0.13] }); B.orb(0.44, '#f6faff', { pos: [x, 2.36, 0.14], scale: [1, 0.34, 0.72] }, 9, 5); }
      B.orb(0.62, '#eef5ff', { pos: [0, 1.84, -0.2], scale: [1.62, 0.2, 0.52] }, 9, 5); B.orb(0.7, '#f3f8ff', { pos: [-0.35, 0.06, -0.52], scale: [1.4, 0.42, 0.6] }, 9, 5);
      for (const [x, h] of [[-0.8, 0.34], [-0.52, 0.55], [-0.1, 0.28], [0.34, 0.6], [0.7, 0.38]]) B.cone(0.055, h, 5, '#d4f0ff', { pos: [x, 1.74 - h / 2, -0.48], rot: [PI, 0, 0] });
    },
    // 허물어져 얼음이 메운 칸
    (B, G) => {
      B.box(2.1, 0.5, 0.95, '#59667a', { pos: [0, 0.16, 0.04] }); B.box(0.72, 0.8, 0.78, '#7c8aa0', { pos: [-0.68, 0.74, 0], color2: '#9aa8bc' }); B.box(0.5, 0.36, 0.7, '#6f7d94', { pos: [-0.72, 1.3, 0.02], rot: [0, 0.1, 0.06] }); B.orb(0.42, '#f6faff', { pos: [-0.7, 1.5, 0], scale: [1, 0.34, 0.95] }, 9, 5);
      for (const [x, z, r, h, t] of [[0.05, 0, 0.3, 1.9, 0.1], [0.46, 0.12, 0.34, 2.35, -0.08], [0.82, -0.1, 0.26, 1.5, -0.24], [0.3, -0.34, 0.2, 1.05, 0.2]]) { B.cyl(r * 0.7, r, h * 0.7, 6, '#6fb4de', { pos: [x, h * 0.35, z], rot: [0, x * 4, t], color2: '#cdeeff' }); B.cone(r * 0.7, h * 0.4, 6, '#d6f2ff', { pos: [x - Math.sin(t) * h * 0.53, h * 0.88, z], rot: [0, x * 4, t], color2: '#ffffff' }); }
      G.box(0.04, 0.7, 0.04, '#a8ecff', { pos: [0.46, 1.1, -0.2], rot: [0, 0, -0.08] });
      B.orb(0.7, '#f3f8ff', { pos: [0.3, 0.06, -0.56], scale: [1.5, 0.4, 0.6] }, 9, 5);
    },
  ],
  // 하늘 마루의 끝: 뭉게구름 턱 | 새끼줄을 두른 흰 돌난간
  sky: [
    (B) => { for (const [x, y, z, r] of [[-0.78, 0.2, 0.25, 0.62], [-0.2, 0.42, 0.45, 0.78], [0.5, 0.25, 0.2, 0.7], [0.95, 0.12, 0.5, 0.5], [0.1, 0.05, -0.28, 0.42]]) B.orb(r, '#f6d4c8', { pos: [x, y, z], scale: [1.12, 0.78, 1], color2: '#fffaf2' }, 10, 7); },
    (B, G) => {
      B.box(2.1, 0.24, 0.62, '#cdbfc0', { pos: [0, 0.06, 0], color2: '#efe4de' }); for (const x of [-0.92, 0.92]) { B.box(0.3, 1.02, 0.3, '#e9dcd6', { pos: [x, 0.62, 0], color2: '#fbf4ee' }); B.box(0.4, 0.12, 0.4, '#cdbfc0', { pos: [x, 1.18, 0] }); B.orb(0.17, '#f4e9e2', { pos: [x, 1.36, 0], scale: [1, 1.15, 1] }, 10, 7); }
      for (const y of [0.46, 0.86]) { const n = 10; for (let i = 0; i < n; i++) { const q = (t) => [-0.78 + 1.56 * t, y - Math.sin(t * PI) * 0.1, 0]; B.tube(q(i / n), q((i + 1) / n), 0.05, 0.05, 6, i % 2 ? '#e0bd74' : '#b88c44'); } } for (const x of [-0.4, 0.05, 0.42]) B.box(0.13, 0.34, 0.02, '#fffdf4', { pos: [x, 0.58, -0.05], rot: [0, 0, x * 0.2] });
      B.orb(0.55, '#f6d4c8', { pos: [-0.3, 0.02, 0.62], scale: [1.5, 0.7, 0.8], color2: '#fffaf2' }, 12, 8); void G;
    },
  ],
};

// 밤의 뱃속의 가장자리: 겹겹이 접힌 어둠의 주름과 그 사이로 비치는 빛줄기 | 안으로 굽은 이빨과 박힌 별 조각
WALLS.night = [
  (B, G) => {
    for (const [x, z, h, r, t] of [[-0.72, 0.18, 1.5, 0.5, 0.16], [-0.12, 0.34, 2.15, 0.58, 0.1], [0.56, 0.16, 1.75, 0.52, 0.2]]) { const p = Array.from({ length: 6 }, (_, i) => { const u = i / 5; return { p: [x + Math.sin(u * 2.6 + x * 3) * 0.12, -0.2 + u * h, z - u * u * t * 3.2], r: r * (1 - u * 0.72) * (1 + 0.1 * Math.sin(u * 14)), col: ['#1c1524', '#2e2238', '#4a3652', '#6e5070'][Math.min(3, Math.floor(u * 4))] }; }); B.sweep(p, { seg: 7, ref: [1, 0, 0], capStart: 'flat', capEnd: 'round' }); }
    for (const [x, z, r] of [[-0.95, -0.26, 0.34], [-0.38, -0.34, 0.4], [0.24, -0.3, 0.36], [0.86, -0.24, 0.38]]) B.orb(r, '#241a2c', { pos: [x, 0.04, z], scale: [1.2, 0.72, 0.9], color2: '#4a3650' }, 7, 4);
    for (const [x, h] of [[-0.42, 1.1], [0.22, 1.35]]) for (let i = 0; i < 4; i++) { const q = (u) => [x + Math.sin(u * 5 + x * 9) * 0.07, 0.14 + u * h, -0.16 - u * 0.1]; G.tube(q(i / 4), q((i + 1) / 4), 0.026 - i * 0.005, 0.021 - i * 0.005, 4, i < 2 ? '#8a6af0' : '#5a3ec0'); }
  },
  (B, G) => {
    for (const [x, z, r] of [[-0.7, 0.1, 0.52], [0.1, 0.2, 0.6], [0.8, 0.1, 0.48]]) B.orb(r, '#1c1524', { pos: [x, 0.1, z], scale: [1.15, 0.7, 1], color2: '#3e2e46' }, 8, 5);
    for (const [x, h, k] of [[-0.62, 2.3, 0.2], [0.06, 1.6, 0.16], [0.68, 2.7, 0.22]]) B.sweep(Array.from({ length: 7 }, (_, i) => { const u = i / 6; return { p: [x + Math.sin(u * 1.4) * 0.16 * Math.sign(x || 1), 0.1 + Math.sin(u * 1.35) * h, 0.24 - (1 - Math.cos(u * 1.5)) * h * 0.52], r: k * (1 - u) + 0.012, col: u < 0.2 ? '#7a6a76' : u < 0.6 ? '#c8b8b4' : '#f6ecdc' }; }), { seg: 6, ref: [1, 0, 0], capStart: 'flat', capEnd: 'round' });
    G.add(starShape(0.24, 0.3, 0.46, 5, 'gold'), null, { pos: [0.32, 0.66, -0.36], rot: [-0.5, 0.2, 0.4] });
  },
];

// ---------------------------------------------------------------- 큰 볼거리(던전마다 한 덩이). put(x, z) 는 땅 높이
function templeScene(B, G, d, at) {
  // 석탑
  const pagoda = (x, z, s) => { const y = at(x, z); B.box(2.6 * s, 0.6 * s, 2.6 * s, ST.d, { pos: [x, y + 0.3 * s, z] }); let h = y + 0.6 * s; for (let i = 0; i < 5; i++) { const w = (1.8 - i * 0.26) * s, t = (i ? 0.62 : 1.3) * s; B.box(w, t, w, ST.a, { pos: [x, h + t / 2, z] }); h += t; B.box(w * 1.55, 0.16 * s, w * 1.55, ST.l, { pos: [x, h + 0.08 * s, z] }); B.cyl(w * 0.52, w * 1.02, 0.24 * s, 4, ST.d, { pos: [x, h + 0.28 * s, z], rot: [0, PI / 4, 0] }); h += 0.36 * s; } B.cyl(0.07 * s, 0.1 * s, 1.3 * s, 6, '#d8b040', { pos: [x, h + 0.6 * s, z] }); for (const k of [0.3, 0.6, 0.9]) B.orb(0.19 * s, '#e8c458', { pos: [x, h + k * s, z], scale: [1, 0.6, 1] }, 8, 5); };
  // 빈 터의 주춧돌과 부러진 기둥
  const col = (x, z, h) => { const y = at(x, z); B.cyl(0.75, 0.85, 0.4, 9, ST.d, { pos: [x, y + 0.2, z] }); B.cyl(0.42, 0.46, h, 10, '#a5503c', { pos: [x, y + 0.4 + h / 2, z] }); B.cyl(0.3, 0.44, 0.24, 7, '#6d3a2c', { pos: [x + 0.05, y + 0.4 + h + 0.08, z], rot: [0.2, 0, 0.15] }); };
  return { pagoda, col };
}
// 땅에 새긴 무늬: 얇은 고리와 살
const inlay = (B, x, y, z, r0, r1, c, seg = 72, a0 = 0, len = TAU) => B.add(new THREE.RingGeometry(r0, r1, seg, 1, a0, len).rotateX(-PI / 2), c, { pos: [x, y, z] });
const SETS = {
  // 하늘 마루: 해와 달을 새긴 바닥, 무너진 하늘문, 허공에 늘어진 끊긴 줄들
  sky(B, G, d, at, o, R) {
    const y = at(d.x, d.z), P = (r, a, h = 0) => [d.x + Math.sin(a) * r, y + h, d.z + Math.cos(a) * r], gold = '#d99a4a', pale = '#fff2dc';
    // 바닥: 고리 셋과 열두 살, 동쪽에 해, 서쪽에 달
    for (const [r0, r1, c] of [[29.7, 30.3, gold], [28.9, 29.15, pale], [20.2, 20.55, gold], [9.7, 10.05, gold], [9.2, 9.36, pale]]) inlay(B, d.x, y + 0.035, d.z, r0, r1, c, 96);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + PI / 12, [x0, , z0] = P(24.7, a); B.box(0.16, 0.03, 8, i % 2 ? pale : gold, { pos: [x0, y + 0.03, z0], rot: [0, a, 0] }); const [x1, , z1] = P(24.7, a + PI / 12); inlay(B, x1, y + 0.034, z1, 0.75, 0.95, pale, 24); B.orb(0.36, gold, { pos: [x1, y + 0.01, z1], scale: [1, 0.12, 1] }, 14, 5); }
    { const [x, , z] = P(14.8, PI / 2); B.cyl(2.5, 2.5, 0.05, 40, '#f08a34', { pos: [x, y + 0.02, z] }); inlay(B, x, y + 0.05, z, 1.7, 1.95, '#ffe2a0', 40); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, l = i % 2 ? 0.8 : 1.3; B.cone(0.3, l, 3, i % 2 ? '#ffc65e' : '#f08a34', { pos: [x + Math.sin(a) * (2.85 + l / 2), y + 0.03, z + Math.cos(a) * (2.85 + l / 2)], rot: [PI / 2, 0, -a], scale: [1, 1, 0.12] }); } }
    { const [x, , z] = P(14.8, -PI / 2), M = new THREE.Shape(); M.absarc(0, 0, 3.4, 0.55, TAU - 0.55, false); M.absarc(1.35, 0, 2.35, TAU - 0.95, 0.95, true); B.add(new THREE.ShapeGeometry(M, 28).rotateX(-PI / 2), '#6f9fe8', { pos: [x, y + 0.045, z] }); inlay(B, x, y + 0.03, z, 3.75, 3.92, '#cfe2ff', 48); for (const [a, b, r] of [[1.5, 0.4, 0.3], [2.2, -1, 0.2], [0.9, -0.5, 0.16]]) B.orb(r, '#e4f0ff', { pos: [x + a, y + 0.03, z + b], scale: [1, 0.15, 1] }, 10, 4); }
    // 하늘문: 해와 달을 인 둥근 돌문. 한쪽이 무너졌다
    { const gx = d.x, gz = d.z - 41, gy = y - 0.8, N = 30; B.box(17, 1.5, 5, '#c9babc', { pos: [gx, gy, gz], color2: '#efe2da' }); B.box(14, 0.7, 4, '#e6d8d2', { pos: [gx, gy + 1, gz] });
      for (let i = 0; i < N; i++) { const a = (i / N) * TAU; if (a > 0.62 && a < 1.35) continue; const w = i % 3 === 0; B.box(w ? 2.3 : 1.95, w ? 2.6 : 2.2, w ? 2.5 : 2.1, w ? '#f0e4dc' : i % 2 ? '#dccdca' : '#cdbdbe', { pos: [gx + Math.sin(a) * 9.4, gy + 10.6 + Math.cos(a) * 9.4, gz], rot: [0, 0, -a], color2: '#fff8f0' }); }
      for (const [x, yy, z, r, i] of [[8.8, 1.7, 1.8, 1.3, 1], [11, 1, 3.6, 1, 2], [7.2, 0.8, 4.4, 0.8, 3], [12.6, 0.8, 0.6, 1.1, 4]]) B.box(r * 1.7, r * 1.5, r * 1.5, '#d8c9c6', { pos: [gx + x, gy + yy, gz + z], rot: [i * 0.5, i * 1.1, i * 0.4], color2: '#f6ebe4' });
      G.orb(1.5, '#ffb24a', { pos: [gx - 3.0, gy + 21.4, gz + 0.4], scale: [1, 1, 0.4] }, 24, 14); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; G.cone(0.24, 0.9, 4, '#ffd27a', { pos: [gx - 3.0 + Math.sin(a) * 2.2, gy + 21.4 + Math.cos(a) * 2.2, gz + 0.4], rot: [0, 0, -a] }); }
      { const M = new THREE.Shape(); M.absarc(0, 0, 1.7, 0.5, TAU - 0.5, false); M.absarc(0.7, 0, 1.2, TAU - 0.95, 0.95, true); G.add(new THREE.ExtrudeGeometry(M, { depth: 0.4, bevelEnabled: false, curveSegments: 20 }), '#9cc4ff', { pos: [gx + 3.0, gy + 21.5, gz + 0.2], rot: [0, 0, 0.4] }); } }
    // 끊긴 줄들: 그동안 하늘에 오르려던 흔적
    for (const [a, r, h, l] of [[0.5, 37, 7, 1], [1.25, 41, 11, 0], [2.0, 38, 5.5, 1], [2.75, 46, 9, 0], [3.7, 45, 6.5, 1], [4.4, 39, 10, 1], [5.05, 42, 6, 0], [5.85, 38, 12, 1]]) { const [x, , z] = P(r, a); let p = [x + 0.5, y + h, z]; for (let i = 1; i <= 16; i++) { const t = i / 16, q = [x + Math.sin(t * 7 + a) * 0.5 * (1 - t), y + h + 44 * t, z + Math.cos(t * 5) * 0.4 * (1 - t)]; B.tube(p, q, 0.24, 0.23, 7, i % 2 ? '#b8894a' : '#8d6430'); p = q; } for (let i = 0; i < 9; i++) { const b = i * 0.9; B.tube([x + 0.5, y + h + 0.3, z], [x + 0.5 + Math.sin(b) * (0.35 + l * 0.25), y + h - 0.9 - (i % 3) * 0.35, z + Math.cos(b) * (0.35 + l * 0.25)], 0.055, 0.015, 4, i % 2 ? '#e0bd74' : '#7a5628'); } }
    // 허공에 뜬 바위섬과 굽은 소나무
    for (const [a, r, h, s, i] of [[0.95, 62, 5, 5.5, 1], [2.35, 70, 10, 7, 2], [3.45, 78, 14, 8, 3], [4.75, 64, 4, 6, 4], [5.6, 74, 9, 6.5, 5]]) { const [x, , z] = P(r, a), t = y + h; rockBlob(B, { p: [x, t - s * 0.35, z], r: s, s: [1.25, 0.8, 1.1], seed: i * 7, detail: 2, cuts: 10, c0: '#7a6478', c1: '#e8cdbc', moss: '#b8a468', mossAmt: 0.6 }); B.cone(s * 0.95, s * 1.7, 7, '#6d5870', { pos: [x, t - s * 1.45, z], rot: [PI, i, 0], color2: '#a88a94' });
      for (let k = 0; k < 2 + (i % 2); k++) { const q = i + k * 2.3, px = x + Math.sin(q) * s * 0.4, pz = z + Math.cos(q) * s * 0.4, py = t + s * 0.36; B.tube([px, py - 0.6, pz], [px + 0.9, py + 2.6, pz + 0.3], 0.34, 0.2, 6, '#6a4638'); for (const [ox, oy, oz, rr] of [[1, 2.9, 0.3, 2], [-0.6, 2.1, 0.5, 1.4], [2.1, 2.2, -0.4, 1.4]]) B.orb(rr, '#5c7a56', { pos: [px + ox, py + oy, pz + oz], scale: [1.2, 0.5, 1.1], color2: '#c8b070' }, 12, 7); } }
    // 들어서는 길목의 돌등 둘과 떡 접시(누군가 놓고 갔다)
    for (const s of [1, -1]) { const x = d.x + s * 6.4, z = d.z + 34.5, h = at(x, z); B.cyl(0.5, 0.62, 0.4, 8, '#cdbfc0', { pos: [x, h + 0.2, z] }); B.cyl(0.2, 0.26, 1.3, 8, '#e6dad4', { pos: [x, h + 1, z] }); B.box(0.8, 0.12, 0.8, '#cdbfc0', { pos: [x, h + 1.7, z] }); G.box(0.42, 0.44, 0.42, s > 0 ? '#ffb650' : '#8fbcff', { pos: [x, h + 2, z] }); for (const [q, w] of [[0.24, 0], [-0.24, 0], [0, 0.24], [0, -0.24]]) B.box(0.08, 0.5, 0.08, '#e6dad4', { pos: [x + q * 1.1 + w * 1.1, h + 2, z + (w ? w * 1.1 : 0.27) * (q > 0 ? 1 : -1)] }); B.cone(0.75, 0.5, 4, '#d8cac8', { pos: [x, h + 2.5, z], rot: [0, PI / 4, 0] }); }
    { const x = d.x - 5.2, z = d.z + 33.4, h = at(x, z); B.cyl(0.55, 0.3, 0.16, 14, '#8a4a34', { pos: [x, h + 0.1, z] }); for (const [a, b, c] of [[0.2, 0, 0], [-0.18, 0.12, 0], [0, -0.2, 0], [0.02, 0, 0.15]]) B.orb(0.16, '#fffaf0', { pos: [x + a, h + 0.24 + c, z + b], scale: [1, 0.75, 1], color2: '#ffe2d8' }, 9, 6); }
    void o; void R;
  },
  // 밤의 뱃속: 휘어 오른 갈비뼈, 비스듬히 가라앉은 집과 배와 장승, 바닥에 스민 별빛 줄기, 우두머리 방 너머의 커다란 눈
  night(B, G, d, at, o, R) {
    const lerp = (a, b, t) => a + (b - a) * t, RIB = ['#6a5a64', '#a8988e', '#dccdb8', '#fff4dc'];
    // 갈비뼈: 방 둘레에서 솟아 머리 위로 굽는다
    const rib = (cx, cz, r, a, h, w) => { const y = at(cx, cz) - 1.4, sx = Math.sin(a), sz = Math.cos(a), n = 14; B.sweep(Array.from({ length: n + 1 }, (_, i) => { const u = i / n, q = u * 1.92, rr = (r + 3.4) * (1 - 0.86 * Math.pow(Math.max(0, Math.sin(q - 0.62)), 1.5) * u) + Math.sin(q * 1.4) * 2.2 * (1 - u); return { p: [cx + sx * rr, y + Math.sin(q * 0.82) * h, cz + sz * rr], r: Math.max(0.05, w * (0.62 + 0.5 * Math.sin(u * 2.6)) * (1 - Math.pow(u, 5))) * (1 + 0.05 * Math.sin(u * 40)), col: RIB[Math.min(3, Math.floor(u * 4.4))] }; }), { seg: 9, ref: [sz, 0, -sx], capStart: 'flat', capEnd: 'round' });
      B.orb(w * 1.9, '#241a2c', { pos: [cx + sx * (r + 3.6), y + 1.2, cz + sz * (r + 3.6)], scale: [1.3, 0.8, 1.3], color2: '#4a3650' }, 12, 8); };
    const Z = d.boss.room; for (const i of roomsOf(d)) { const n = i === Z ? 11 : 7, h = i === Z ? 17 : 11 + (i % 3); const [x, z] = roomPos(d, i), r = d.rooms[i][2]; for (let k = 0; k < n; k++) { const a = (k / n) * TAU + 0.35 + i, q = dunEdge(d, x + Math.sin(a) * (r + 3.4), z + Math.cos(a) * (r + 3.4)); if (q > 1.6) rib(x, z, r, a, h * (0.88 + R() * 0.24), i === Z ? 0.78 : 0.5); } }
    // 가라앉은 것들: [방, 각, 가장자리에서 떨어진 거리, 무엇, 크기, 기울기 x, z, 깊이]
    const sink = (i, a, off, kind, k, rx, rz, dy, yaw = 0) => { const r = d.rooms[i][2] + off; let q = a; for (let k = 0; k < 40; k++) { q = a + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.16; if (dunEdge(d, d.x + d.rooms[i][0] + Math.sin(q) * r, d.z + d.rooms[i][1] + Math.cos(q) * r) > off - 0.6) break; } const s = createStructure(kind); s.position.set(d.x + d.rooms[i][0] + Math.sin(q) * r, dy, d.z + d.rooms[i][1] + Math.cos(q) * r); s.rotation.set(rx, q + PI + yaw, rz, 'YXZ'); s.scale.setScalar(k); o.add(s); };
    for (const [i, a, off, kind, k, rx, rz, dy, yaw] of [[1, 2.6, 9, 'house_tile', 1.4, -0.34, 0.24, 0.6, 0.5], [1, -1.6, 10, 'boat', 2.1, 0.5, -0.4, 2.2, 0.9], [2, 2.4, 9.5, 'pavilion', 1.4, 0.3, -0.36, 0.2, 0], [3, 1.6, 9, 'boat', 2.3, -0.7, 0.35, 3.4, 1.7], [4, 2.4, 9, 'gate', 1.5, -0.3, 0.42, 0.4, 0.4], [5, 2.4, 9, 'house_tile', 1.4, 0.42, -0.3, 0.4, -0.6], [6, 1.6, 10, 'pavilion', 1.8, -0.3, -0.3, 0, 0.7], [7, -1.7, 9, 'gate', 1.7, 0.3, 0.4, 0.4, 0.2], [7, -2.6, 11, 'house_tile', 1.8, -0.4, 0.3, 0.2, 1], [9, 1.7, 9, 'boat', 2, 0.6, 0.3, 2.6, 2.2], [9, 2.6, 11, 'pavilion', 1.8, 0.4, 0.3, 0, 0],
      [Z, 1.6, 11, 'pavilion', 2.0, -0.42, 0.3, 0, 0], [Z, -1.6, 12, 'house_tile', 2.0, 0.36, 0.4, 0, 0.8], [Z, -2.4, 10, 'gate', 2.0, 0.24, -0.4, 0.6, 0.3]]) sink(i, a, off, kind, k, rx, rz, dy, yaw);
    for (const [i, a, off] of [[1, 0.6, 3], [3, -0.6, 3.4], [4, -1.7, 3.2], [6, 1.4, 3.2], [7, 3.4, 3.4], [9, 2.9, 3.4], [Z, 0.9, 3.6], [Z, 3.6, 3.4]]) sink(i, a, off, 'jangseung', 1.25, 0.22 - R() * 0.44, 0.3 - R() * 0.6, 2.9);
    // 바닥에 스민 별빛 줄기: 방 가운데에서 가장자리로 뻗는 핏줄
    for (const i of roomsOf(d)) { const [cx, cz] = roomPos(d, i), r = d.rooms[i][2], N = i === Z ? 11 : 6; for (let k = 0; k < N; k++) { let a = (k / N) * TAU + R() * 0.5, q = r * (i === Z ? 0.52 : 0.4) + R() * 2, x = cx + Math.sin(a) * q, z = cz + Math.cos(a) * q; const L = 7 + Math.floor(R() * 4); for (let j = 0; j < L; j++) { a += (R() - 0.5) * 0.5; const l = (r + 0.6 - r * 0.45) / L, x1 = x + Math.sin(a) * l, z1 = z + Math.cos(a) * l; if (dunEdge(d, x1, z1) > -0.3) break; const w = lerp(0.025, 0.085, j / L), mx = (x + x1) / 2, mz = (z + z1) / 2; G.box(w, 0.02, Math.hypot(x1 - x, z1 - z) + w, ['#33237c', '#4a34a8', '#6a4cd8'][Math.min(2, Math.floor((j / L) * 3))], { pos: [mx, at(mx, mz) + 0.03, mz], rot: [0, Math.atan2(x1 - x, z1 - z), 0] }); if (j > 1 && R() < 0.3) { const b = a + (R() < 0.5 ? 1 : -1) * 0.8, bx = x1 + Math.sin(b) * l * 0.5, bz = z1 + Math.cos(b) * l * 0.5; G.box(w * 0.6, 0.02, l, '#3d2a90', { pos: [bx, at(bx, bz) + 0.028, bz], rot: [0, b, 0] }); } x = x1; z = z1; } } }
    // 우두머리 방의 바닥: 이지러진 달과 별 일곱 자리
    { const [cx, cz] = roomPos(d, Z), y = at(cx, cz), M = new THREE.Shape(); M.absarc(0, 0, 7.2, 0.5, TAU - 0.5, false); M.absarc(2.6, 0, 5.2, TAU - 0.85, 0.85, true); B.add(new THREE.ShapeGeometry(M, 40).rotateX(-PI / 2), '#8a7a84', { pos: [cx, y + 0.028, cz] });
      for (const [r0, r1, c] of [[19.2, 19.5, '#a097b4'], [18.5, 18.66, '#7c7294'], [9.2, 9.42, '#a097b4']]) inlay(B, cx, y + 0.026, cz, r0, r1, c, 96); for (let i = 0; i < 28; i++) { const a = (i / 28) * TAU, r = 18.85; B.add(starShape(i % 4 ? 0.2 : 0.46, 0.06, 0.46, 4), i % 4 ? '#a097b4' : '#d0c4d4', { pos: [cx + Math.sin(a) * r, y + 0.03, cz + Math.cos(a) * r], rot: [-PI / 2, 0, a] }); } }
    // 저 너머 어둠 속에서 내려다보는 눈: 방마다 하나, 우두머리 방에는 큰 것
    const eye = (x, y, z, yaw, k, c) => { const q = (a, b, e = 0) => [x + Math.cos(yaw) * a * k + Math.sin(yaw) * e * k, y + b * k, z - Math.sin(yaw) * a * k + Math.cos(yaw) * e * k], N = 22, up = (t) => Math.pow(Math.sin(t * PI), 0.8) * 1.2, dn = (t) => -Math.pow(Math.sin(t * PI), 1.2) * 0.72;
      for (let i = 0; i < N; i++) { const t0 = i / N, t1 = (i + 1) / N; for (const f of [up, dn]) G.tube(q(t0 * 6 - 3, f(t0)), q(t1 * 6 - 3, f(t1)), 0.05 * k, 0.05 * k, 5, c); } G.add(new THREE.RingGeometry(0.42, 0.62, 28), c, { pos: q(0, 0.2, 0.02), rot: [0, yaw, 0], scale: k }); G.box(0.12 * k, 1.1 * k, 0.03, '#ffd98a', { pos: q(0, 0.2, 0.03), rot: [0, yaw, 0] }); };
    for (const [i, h, k, off] of [[1, 10, 1.6, 20], [3, 9, 1.5, 19], [4, 11, 2, 26], [6, 10, 1.7, 22], [7, 9, 1.5, 19], [9, 10, 1.6, 20]]) { const [x, z] = roomPos(d, i), a = view(d, i), r = d.rooms[i][2] + off; eye(x + Math.sin(a) * r, h, z + Math.cos(a) * r, a + PI, k, '#a884ff'); }
    { const [x, z] = roomPos(d, Z), a = view(d, Z), r = d.rooms[Z][2] + 22; eye(x + Math.sin(a) * r, 13, z + Math.cos(a) * r, a + PI, 3.6, '#c09aff'); }
    // 갇힌 별들: 갈비뼈 사이에 매달려 희미하게 빛난다
    for (const i of roomsOf(d)) { const [x, z] = roomPos(d, i), r = d.rooms[i][2]; for (let k = 0; k < (i === Z ? 9 : 4); k++) { const a = R() * TAU, q = r * (0.35 + R() * 0.8), h = d.h + 7 + R() * 5, px = x + Math.sin(a) * q, pz = z + Math.cos(a) * q; B.tube([px, h, pz], [px + (R() - 0.5), h + 6, pz + (R() - 0.5)], 0.02, 0.02, 4, '#4a3a92'); G.add(starShape(0.26 + R() * 0.3, 0.3, 0.46, 5, k % 3 ? 'lilac' : 'gold'), null, { pos: [px, h, pz], rot: [(R() - 0.5) * 0.6, R() * TAU, (R() - 0.5) * 0.8] }); } }
  },
  turtle(B, G, d, at, o, R) {
    // 부서진 배: 기운 뱃몸, 갈비뼈, 부러진 돛대와 찢긴 돛
    const wreck = (wx, wz, yaw, k) => {
      const y = -0.7, q = (a, b, c) => [wx + Math.cos(yaw) * a * k + Math.sin(yaw) * c * k, y + b * k, wz - Math.sin(yaw) * a * k + Math.cos(yaw) * c * k], N = 11, hull = (t) => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 2.6)), 0.8);
      for (let i = 0; i < N; i++) { const t = (i / (N - 1)) * 2 - 1, w = 2.6 * hull(t) + 0.12, z = t * 8.5, up = 2.2 + t * t * 1.6, brk = i > 6 && i < 9; for (const s of [1, -1]) { const h = brk && s > 0 ? up * 0.4 : up; let a = q(0, 0, z); for (let j = 1; j <= 5; j++) { const u = j / 5, p = q(s * w * Math.sin(u * PI * 0.5) + 0.22 * u * h * 0.4, h * (1 - Math.cos(u * PI * 0.5)), z); B.tube(a, p, 0.12 * k, 0.1 * k, 5, '#5f4c3c'); a = p; } } }
      for (let r = 1; r < 6; r++) for (let i = 0; i < N - 1; i++) for (const s of [1, -1]) { if ((s > 0 && i > 5 && i < 9 && r > 2) || (r * 7 + i * 3 + (s > 0 ? 1 : 0)) % 11 === 0) continue; const P = (ii) => { const t = (ii / (N - 1)) * 2 - 1, w = 2.7 * hull(t) + 0.14, h = 2.2 + t * t * 1.6, u = (r - 0.3) / 5; return q(s * w * Math.sin(u * PI * 0.5) + 0.22 * u * h * 0.4, h * (1 - Math.cos(u * PI * 0.5)), t * 8.5); }; const a = P(i), b = P(i + 1); B.box(0.1 * k, 0.5 * k, Math.hypot(b[0] - a[0], b[2] - a[2]) + 0.1, r > 3 ? '#8a6f56' : '#6f7158', { pos: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], rot: [Math.atan2(a[1] - b[1], Math.hypot(b[0] - a[0], b[2] - a[2])), Math.atan2(b[0] - a[0], b[2] - a[2]), -s * (1 - r / 6) * 0.9], order: 'YXZ' }); }
      const m0 = q(0.4, 0.2, 1), m1 = q(2.6, 6.8, 0.4); B.tube(m0, m1, 0.24 * k, 0.17 * k, 8, '#7a6250'); B.tube(q(-1.6, 4.5, 0.6), q(5.2, 5.6, 0.2), 0.11 * k, 0.09 * k, 6, '#7a6250');
      for (let i = 0; i < 6; i++) { const a = q(-1.2 + i * 1.05, 4.5 + i * 0.17, 0.55), b = q(-0.9 + i * 0.95, 2.4 + (i % 2) * 0.7, 1.1 + (i % 3) * 0.3); B.box(0.86 * k, Math.hypot(a[1] - b[1], 0.5) * 1.02, 0.05, i % 3 === 1 ? '#c9b48c' : '#e2d3ae', { pos: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], rot: [0.16, yaw, 0.06 * (i - 2)] }); }
    };
    wreck(d.x - 47, d.z + 26, 0.9, 1.15); wreck(d.x + 55, d.z - 20, -0.5, 0.95);
    // 난바다에 선 바위섬: 어깨에 소나무를 인 것도 있다
    const stack = (x, z, h, w, i, pine) => {
      for (let k = 0; k < 4; k++) { const a = i * 1.9 + k * 1.7, r = w * (1 - k * 0.16), hh = h * (1 - k * 0.2); rockBlob(B, { p: [x + Math.sin(a) * w * 0.42 * (k ? 1 : 0), hh * 0.36 - 1.5, z + Math.cos(a) * w * 0.42 * (k ? 1 : 0)], r, s: [1, hh / w * 0.72, 0.9], seed: i * 5 + k, detail: 2, cuts: 11, c0: '#56636c', c1: '#b9bcae', moss: '#7d9a5a', mossAmt: 0.5 }); }
      B.orb(w * 1.5, '#eef8f6', { pos: [x, 0.02, z], scale: [1, 0.05, 1] }, 18, 4);
      if (pine) for (let k = 0; k < 3; k++) { const a = i + k * 2.2, px = x + Math.sin(a) * w * 0.34, pz = z + Math.cos(a) * w * 0.34, py = h * 0.92 - k * 0.7; B.tube([px, py - 1, pz], [px + 0.4, py + 2.2, pz + 0.2], 0.2, 0.11, 6, '#6a4a3a'); for (const [ox, oy, oz, r] of [[0.5, 2.3, 0.2, 1.3], [-0.5, 1.6, 0.4, 0.95], [1.2, 1.7, -0.3, 0.9]]) B.orb(r, '#4f8456', { pos: [px + ox, py + oy, pz + oz], scale: [1.15, 0.52, 1.1], color2: '#8fbf74' }, 12, 7); }
    };
    let n = 0;
    for (const [a, r, h, w, p] of [[0.55, 74, 15, 6.2, 1], [1.15, 96, 24, 8.5, 1], [1.9, 82, 10, 5, 0], [2.5, 104, 30, 10, 1], [3.35, 78, 13, 5.6, 1], [3.9, 98, 20, 8, 0], [4.6, 72, 9, 4.6, 0], [5.2, 92, 26, 9, 1], [5.85, 80, 12, 5.4, 1]]) stack(d.x + Math.sin(a) * r, d.z + Math.cos(a) * r, h, w, ++n, p);
    // 싸움터 안의 자잘한 것: 떠밀려 온 널판, 조개, 불가사리, 닻
    for (let i = 0; i < 46; i++) { const q = R() * TAU, r = 19 + R() * 24, x = d.x + Math.sin(q) * r, z = d.z + Math.cos(q) * r, y = at(x, z), k = i % 6;
      if (k === 0) B.box(0.34, 0.08, 2.2 + R(), '#8f7a62', { pos: [x, y + 0.04, z], rot: [0.04, q * 3, 0.05] });
      else if (k === 1) { for (let j = 0; j < 5; j++) { const a = (j / 5) * TAU + q; B.tube([x, y + 0.07, z], [x + Math.sin(a) * 0.3, y + 0.04, z + Math.cos(a) * 0.3], 0.085, 0.03, 5, '#e88a5a'); } }
      else if (k === 2) B.orb(0.2, '#f4e6d8', { pos: [x, y + 0.05, z], scale: [1, 0.42, 0.85], color2: '#ffffff' }, 9, 5);
      else rockBlob(B, { p: [x, y + 0.04, z], r: 0.2 + R() * 0.26, s: [1.2, 0.6, 1], seed: i, detail: 0, c0: '#6f7674', c1: '#b9b8a8' }); }
    { const x = d.x + 31, z = d.z + 27, y = at(x, z); B.cyl(0.16, 0.2, 3.4, 8, '#4a4f58', { pos: [x, y + 1.2, z], rot: [0.5, 0, 0.5] }); B.add(new THREE.TorusGeometry(1.15, 0.15, 7, 14, PI), '#4a4f58', { pos: [x + 0.75, y + 0.55, z - 0.7], rot: [0.5, 0.6, 2.7] }); B.add(new THREE.TorusGeometry(0.34, 0.08, 6, 12), '#6a4c3a', { pos: [x - 0.8, y + 2.75, z + 0.85], rot: [0.2, 0.5, 0] }); }
  },
  temple(B, G, d, at, o, R) {
    const { pagoda, col } = templeScene(B, G, d, at);
    for (const [i, a, s] of [[1, 0.8, 1.2], [1, -0.8, 1.2], [2, -1.2, 1.0], [3, 1.2, 1.1], [4, 1.3, 1.0]]) { const [x, z, r] = [d.x + d.rooms[i][0], d.z + d.rooms[i][1], d.rooms[i][2]]; const q = free(d, i, a); pagoda(x + Math.sin(q) * (r + 4.6), z + Math.cos(q) * (r + 4.6), s); }
    for (const i of roomsOf(d)) for (let k = 0; k < 3; k++) { const q = free(d, i, k * 2.1 + i), r = d.rooms[i][2] + 3.2; col(d.x + d.rooms[i][0] + Math.sin(q) * r, d.z + d.rooms[i][1] + Math.cos(q) * r, 1.4 + R() * 2.6); }
    // 법당: 세 갈래 길 끝마다 하나씩, 돌부처의 법당이 가장 크다
    for (const [i, k, off] of [[4, 2.0, 8], [2, 1.35, 8.5], [3, 1.35, 8.5]]) { const [bx, bz] = roomPos(d, i), a = inDir(d, i) + PI, r = d.rooms[i][2] + off, hall = createStructure('pavilion'); hall.position.set(bx + Math.sin(a) * r, 3.8, bz + Math.cos(a) * r); hall.rotation.y = a + PI; hall.scale.setScalar(k); o.add(hall); if (i === 4) for (const s of [1, -1]) { const g = createStructure('house_tile'); g.position.set(bx + Math.sin(a + s * 0.95) * (r + 1), 3.6, bz + Math.cos(a + s * 0.95) * (r + 1)); g.rotation.y = a + s * 0.95 + PI; o.add(g); } }
    // 마당의 돌바닥: 연꽃 무늬
    { const [cx, cz] = roomPos(d, 1), y = at(cx, cz) + 0.026; for (const [r0, r1, c] of [[7.6, 7.85, '#c9b892'], [15.4, 15.6, '#b9ab90']]) inlay(B, cx, y, cz, r0, r1, c, 72); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, P = new THREE.Shape(); P.moveTo(0, 0); P.quadraticCurveTo(1.15, 1.7, 0, 3.9); P.quadraticCurveTo(-1.15, 1.7, 0, 0); B.add(new THREE.ShapeGeometry(P, 8).rotateX(-PI / 2).rotateY(PI), i % 2 ? '#cfae9c' : '#c9b48e', { pos: [cx + Math.sin(a) * 3.4, y, cz + Math.cos(a) * 3.4], rot: [0, a, 0] }); } }
    // 연등: 방 위에 걸린 줄
    for (const i of roomsOf(d)) { const [x, z] = roomPos(d, i), r = d.rooms[i][2], q = inDir(d, i) + PI / 2, y = d.h; for (const s of i === 1 ? [-0.62, 0.62] : [-0.55, 0.55]) { const n = 9, p = (t) => [x + Math.sin(q) * (t - 0.5) * r * 1.9 + Math.sin(q + PI / 2) * s * r, y + 6.4 - Math.sin(t * PI) * 1.5, z + Math.cos(q) * (t - 0.5) * r * 1.9 + Math.cos(q + PI / 2) * s * r];
      for (let k = 0; k < n; k++) { const A = p(k / n), C = p((k + 1) / n); B.tube(A, C, 0.02, 0.02, 4, '#e4cc88'); if (k) { const c = ['#ff7a8a', '#ffd86a', '#8ae0b0', '#ffa0d0'][k % 4]; G.orb(0.24, c, { pos: [A[0], A[1] - 0.3, A[2]], scale: [1, 0.85, 1] }, 9, 6); B.box(0.05, 0.3, 0.02, c, { pos: [A[0], A[1] - 0.68, A[2]] }); } }
      for (const t of [0, 1]) { const A = p(t); B.cyl(0.1, 0.13, A[1] - y + 0.6, 6, '#8c5c3e', { pos: [A[0], (A[1] + y - 0.6) / 2, A[2]] }); } } }
  },
  palace(B, G, d, at, o, R) {
    // 용기둥: 방 둘레에 선 높은 기둥과 휘감은 용
    const pillar = (x, z, h) => { const y = at(x, z) - 0.6; B.cyl(1.3, 1.6, 0.8, 10, '#e8dcc2', { pos: [x, y + 0.4, z] }); B.cyl(0.62, 0.72, h, 12, '#d8efe6', { pos: [x, y + 0.8 + h / 2, z] }); B.cyl(1.1, 0.7, 0.5, 10, '#f2c650', { pos: [x, y + 1.0 + h, z] }); const pts = []; for (let i = 0; i <= 34; i++) { const t = i / 34, q = t * TAU * 2.4; pts.push({ p: [x + Math.sin(q) * 0.86, y + 1 + t * (h - 1), z + Math.cos(q) * 0.86], r: 0.24 * (0.5 + Math.sin(Math.min(1, t * 1.15) * PI) * 0.6) + 0.03, col: i % 2 ? '#2f9a9a' : '#46b8a8' }); } B.sweep(pts, { seg: 7, capStart: 'round', capEnd: 'round' }); const e = pts.at(-1).p; B.orb(0.36, '#46b8a8', { pos: e, scale: [1, 0.8, 1.3] }, 10, 7); for (const s of [1, -1]) { G.orb(0.07, '#ffe27a', { pos: [e[0] + s * 0.2, e[1] + 0.12, e[2] + 0.3] }, 6, 4); B.tube([e[0] + s * 0.16, e[1] + 0.2, e[2] - 0.1], [e[0] + s * 0.3, e[1] + 0.62, e[2] - 0.35], 0.06, 0.02, 5, '#fff0c8'); } G.orb(0.26, '#c8fbff', { pos: [x, y + 1.6 + h, z] }, 10, 7); };
    for (const i of roomsOf(d)) for (const k of i === d.boss.room ? [0.6, -0.6, 2.2, -2.2] : i < 6 ? [1.5] : [1.3, -1.7]) { const q = free(d, i, inDir(d, i) + PI + k), r = d.rooms[i][2] + 2.6; pillar(d.x + d.rooms[i][0] + Math.sin(q) * r, d.z + d.rooms[i][1] + Math.cos(q) * r, 5.5 + R() * 1.6); }
    const [bx, bz] = roomPos(d, d.boss.room), a = view(d, d.boss.room), hall = createStructure('pavilion'); hall.position.set(bx + Math.sin(a) * 27.5, 2.0, bz + Math.cos(a) * 27.5); hall.rotation.y = a + PI; hall.scale.setScalar(2.1); o.add(hall);
    // 거대한 조개와 바위
    for (let i = 0; i < 26; i++) { const q = R() * TAU, r = 40 + R() * 70, x = d.x + Math.sin(q) * r, z = d.z + Math.cos(q) * r; const e = dunEdge(d, x, z); if (e < 6 || e > 34) continue; rockBlob(B, { p: [x, -1.5, z], r: 2.4 + R() * 3, s: [1, 0.8 + R() * 0.9, 1], seed: i, c0: '#2f6478', c1: '#7fb8b8', detail: 1 }); if (i % 2) for (let k = 0; k < 4; k++) { const t = R() * TAU, h = 2 + R() * 3; B.tube([x + Math.sin(t) * 1.4, 0, z + Math.cos(t) * 1.4], [x + Math.sin(t) * 2.4, h, z + Math.cos(t) * 2.4], 0.3, 0.12, 6, k % 2 ? '#ff8a80' : '#c87ad0'); } }
  },
  forge(B, G, d, at, o, R) {
    // 굴뚝 가마, 쇠사슬, 거대한 모루
    const chimney = (x, z, h) => { const y = -1; B.lathe([[0, 0], [2.6, 0], [2.2, h * 0.3], [1.4, h * 0.62], [1.1, h], [1.35, h + 0.1], [1.35, h + 0.5], [0.9, h + 0.5]], 9, '#5a4a4c', { pos: [x, y, z] }); for (const k of [0.16, 0.4, 0.75]) B.add(new THREE.TorusGeometry(lerp3(k), 0.13, 5, 18), '#3a3e4a', { pos: [x, y + h * k, z], rot: [PI / 2, 0, 0] }); G.cyl(0.85, 0.85, 0.1, 9, '#ff8a2a', { pos: [x, y + h + 0.46, z] }); for (let i = 0; i < 4; i++) { const q = i * 1.6 + x; G.box(0.5, 0.7, 0.1, '#ff6a1a', { pos: [x + Math.sin(q) * 2.05, y + h * 0.32, z + Math.cos(q) * 2.05], rot: [0, q, 0] }); } };
    const lerp3 = (k) => (k < 0.3 ? 2.6 - k * 1.4 : k < 0.62 ? 2.2 - (k - 0.3) * 2.5 : 1.4 - (k - 0.62) * 0.7);
    for (const i of roomsOf(d)) for (const k of [1.1, -1.4]) { const q = free(d, i, inDir(d, i) + PI + k), r = d.rooms[i][2] + 6.5; chimney(d.x + d.rooms[i][0] + Math.sin(q) * r, d.z + d.rooms[i][1] + Math.cos(q) * r, 7 + R() * 5); }
    const [bx, bz] = roomPos(d, 3), a = view(d, 3), ax = bx + Math.sin(a) * 21, az = bz + Math.cos(a) * 21, q = (x, y, z) => [ax + Math.cos(a) * x + Math.sin(a) * z, y, az - Math.sin(a) * x + Math.cos(a) * z], bx2 = (w, h, t, c, x, y, z) => B.box(w, h, t, c, { pos: q(x, y, z), rot: [0, a, 0] });
    bx2(9, 3.4, 5, '#454a58', 0, 1.6, 0); bx2(5.5, 3, 3.4, '#525866', 0, 4.6, 0); bx2(13, 2.8, 5, '#6b7284', 0, 7.4, 0); bx2(13.2, 0.3, 5.2, '#949db0', 0, 8.85, 0); G.box(6, 0.2, 1.1, '#ff7a2a', { pos: q(0, 9.05, 0), rot: [0, a, 0] });
    // 쇳물 폭포가 걸린 검은 벼랑
    for (let i = 0; i < 22; i++) { const t = R() * TAU, r = 45 + R() * 70, x = d.x + Math.sin(t) * r, z = d.z + Math.cos(t) * r, e = dunEdge(d, x, z); if (e < 8 || e > 40) continue; const h = 5 + R() * 12, w = 2.4 + R() * 3; B.cone(w, h, 6, '#3c333a', { pos: [x, h / 2 - 2, z], rot: [0, R() * 3, (R() - 0.5) * 0.2] }); B.cone(w * 0.7, h * 0.66, 5, '#54464c', { pos: [x + w * 0.5, h * 0.3 - 2, z + w * 0.4], rot: [0, R() * 3, 0.1] }); if (i % 2) G.box(0.3, h * 0.5, 0.2, '#ff7a2a', { pos: [x - w * 0.42, h * 0.24 - 1.4, z], rot: [0, 0, -0.3] }); }
    // 방 위를 가로지르는 쇠사슬
    for (const i of roomsOf(d)) { const [x, z] = roomPos(d, i), r = d.rooms[i][2] + 5, t = inDir(d, i) + 1.4, n = 26; for (let k = 0; k < n; k++) { const u = k / (n - 1) - 0.5, y = d.h + 8.5 - Math.cos(u * PI) * 2.4; B.add(new THREE.TorusGeometry(0.3, 0.085, 4, 9), '#4a4f5c', { pos: [x + Math.sin(t) * u * 2 * r, y, z + Math.cos(t) * u * 2 * r], rot: [k % 2 ? PI / 2 : 0, t + PI / 2, 0], order: 'YXZ' }); } }
  },
  fortress(B, G, d, at, o, R) {
    const snow = '#f4f9ff';
    // 장대: 돌로 쌓은 네모 대 위의 누각. 지붕에 눈이 두텁다
    const tower = (x, z, h, yaw) => {
      const y = at(x, z) - 0.8, q = (a, b, c) => [x + Math.cos(yaw) * a + Math.sin(yaw) * c, y + b, z - Math.sin(yaw) * a + Math.cos(yaw) * c], bx = (w, t, l, c, a, b, e, c2) => B.box(w, t, l, c, { pos: q(a, b, e), rot: [0, yaw, 0], color2: c2 });
      for (let i = 0; i < 6; i++) { const w = 5.4 - i * 0.26; bx(w, h / 6 + 0.03, w, i % 2 ? '#76849a' : '#66748a', 0, (i + 0.5) * (h / 6), 0, '#93a1b6'); }
      bx(4.7, 0.3, 4.7, '#55627a', 0, h + 0.12, 0); for (const s of [1, -1]) for (const t of [-1.6, 0, 1.6]) { bx(1, 0.55, 0.36, '#8290a6', t, h + 0.52, s * 2.1); bx(0.36, 0.55, 1, '#8290a6', s * 2.1, h + 0.52, t); }
      for (const s of [1, -1]) for (const t of [1, -1]) B.cyl(0.13, 0.15, 2.3, 8, '#8f3a34', { pos: q(s * 1.35, h + 1.4, t * 1.35) });
      bx(3.2, 0.26, 3.2, '#3f7a74', 0, h + 2.5, 0); bx(3.4, 0.1, 3.4, '#a5443a', 0, h + 2.68, 0);
      B.cyl(0.55, 3.0, 1.25, 4, '#44546c', { pos: q(0, h + 3.32, 0), rot: [0, yaw + PI / 4, 0] }); B.cyl(0.42, 2.72, 1.08, 4, snow, { pos: q(0, h + 3.5, 0), rot: [0, yaw + PI / 4, 0] }); B.box(0.9, 0.3, 0.9, '#5d6d86', { pos: q(0, h + 4.06, 0), rot: [0, yaw, 0] }); B.orb(0.24, '#d8b040', { pos: q(0, h + 4.4, 0) }, 8, 6);
      G.orb(0.24, '#ffb860', { pos: q(0, h + 1.9, 0) }, 8, 6);
    };
    // 찢어진 깃발
    const flag = (x, z, yaw, c) => { const y = at(x, z) - 0.3; B.cyl(0.07, 0.09, 6.4, 6, '#4a3a34', { pos: [x, y + 3.2, z] }); B.cone(0.14, 0.4, 6, '#c8d2de', { pos: [x, y + 6.55, z] }); const n = 7; for (let i = 0; i < n; i++) { const t = i / n, w = 0.27, l = 1.5 - t * 0.5 - (i % 2) * 0.22, a = yaw + Math.sin(t * 5) * 0.22; B.box(w, l, 0.04, c, { pos: [x + Math.cos(a) * (0.2 + i * w), y + 6.0 - l / 2 - t * 0.22, z - Math.sin(a) * (0.2 + i * w)], rot: [0, a, 0], color2: '#e8eef6' }); } };
    // 얼음 벼랑
    const crag = (x, z, h, w, i) => { rockBlob(B, { p: [x, -1.2, z], r: w * 1.25, s: [1.1, 0.7, 1], seed: i, c0: '#4c5b74', c1: '#8b9cb4', detail: 1 }); for (let k = 0; k < 4; k++) { const a = i * 1.7 + k * 1.9, r = k ? w * 0.7 : 0, hh = h * (k ? 0.4 + ((i * 7 + k * 3) % 5) * 0.09 : 1), ww = w * (k ? 0.42 : 0.66), px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r; B.cyl(ww * 0.62, ww, hh * 0.7, 6, '#4f8fc0', { pos: [px, hh * 0.35 - 1.5, pz], rot: [Math.cos(a) * r * 0.05, a, -Math.sin(a) * r * 0.05], color2: '#b4e2fa' }); B.cone(ww * 0.62, hh * 0.45, 6, '#c8ecff', { pos: [px + Math.sin(a) * r * 0.1, hh * 0.9 - 1.5, pz + Math.cos(a) * r * 0.1], rot: [Math.cos(a) * r * 0.05, a, -Math.sin(a) * r * 0.05], color2: '#ffffff' }); } B.orb(w * 0.9, snow, { pos: [x + w * 0.5, -0.4, z + w * 0.4], scale: [1.4, 0.5, 1.2] }, 9, 5); };
    for (const i of roomsOf(d)) for (const k of i === d.boss.room ? [0.8, -0.8] : i % 2 ? [1.35] : [-1.6]) { const q = free(d, i, inDir(d, i) + PI + k), r = d.rooms[i][2] + 4.4; tower(d.x + d.rooms[i][0] + Math.sin(q) * r, d.z + d.rooms[i][1] + Math.cos(q) * r, 5 + R() * 1.6, q + PI); }
    for (let i = 0; i < d.rooms.length; i++) for (let k = 0; k < (i ? 3 : 2); k++) { const q = free(d, i, k * 1.57 + i * 0.6), r = d.rooms[i][2] + 1.9; flag(d.x + d.rooms[i][0] + Math.sin(q) * r, d.z + d.rooms[i][1] + Math.cos(q) * r, 0.5, ['#2f4f86', '#8f2f38', '#d8dfe8'][(i + k) % 3]); }
    // 우두머리 방 너머의 큰 문루
    const [bx, bz] = roomPos(d, d.boss.room), a = view(d, d.boss.room), wall = (s) => { const c = [bx + Math.sin(a) * 29 + Math.cos(a) * s, bz + Math.cos(a) * 29 - Math.sin(a) * s]; return c; };
    for (const s of [-13, -8.4, 8.4, 13]) { const [x, z] = wall(s); B.box(4.8, 9.6, 4, '#6d7b92', { pos: [x, 3, z], rot: [0, a, 0], color2: '#93a1b6' }); for (const t of [-1.5, 0, 1.5]) B.box(1, 0.9, 4.1, '#8794aa', { pos: [x + Math.cos(a) * t, 8.2, z - Math.sin(a) * t], rot: [0, a, 0] }); B.orb(2.5, snow, { pos: [x, 8.5, z], scale: [1, 0.24, 0.85] }, 10, 5); }
    { const [x, z] = wall(0); B.box(12.2, 3, 4, '#6d7b92', { pos: [x, 6.4, z], rot: [0, a, 0], color2: '#93a1b6' }); B.box(5.6, 6.4, 1.2, '#4a2f2c', { pos: [x, 2.2, z], rot: [0, a, 0] }); const hall = createStructure('pavilion'); hall.position.set(x, 7.8, z); hall.rotation.y = a + PI; hall.scale.set(2.2, 1.7, 1.5); o.add(hall); }
    // 성 밖의 얼음 벼랑들
    for (let i = 0; i < 46; i++) { const t = R() * TAU, r = 30 + R() * 90, x = d.x + Math.sin(t) * r, z = d.z + Math.cos(t) * r, e = dunEdge(d, x, z); if (e < 9 || e > 44) continue; crag(x, z, 6 + R() * 13, 2.2 + R() * 2.4, i); }
    // 방 안의 쌓인 눈과 부러진 창
    for (const i of roomsOf(d)) for (let k = 0; k < 6; k++) { const q = R() * TAU, r = d.rooms[i][2] - 0.4 - R() * 1.2, x = d.x + d.rooms[i][0] + Math.sin(q) * r, z = d.z + d.rooms[i][1] + Math.cos(q) * r; if (dunEdge(d, x, z) < -1.9) continue; B.orb(0.8 + R() * 0.5, snow, { pos: [x, d.h - 0.05, z], scale: [1.5, 0.42, 1.2], rot: [0, q, 0] }, 9, 5); if (k % 2) { B.cyl(0.035, 0.035, 1.7, 5, '#7a5a40', { pos: [x, d.h + 0.7, z], rot: [0.3, q, 0.35] }); B.cone(0.08, 0.3, 4, '#c8d2de', { pos: [x - 0.3, d.h + 1.55, z + 0.24], rot: [0.3, q, 0.35] }); } }
  },
};
// 방 i 에서 가장 멀리 트인 쪽(길도 방도 없는 쪽)
function view(d, i) {
  let best = 0, bd = -1e9; const [x, z] = roomPos(d, i), r = d.rooms[i][2];
  for (let k = 0; k < 48; k++) { const a = (k / 48) * TAU; let m = 1e9; for (const q of [5, 12, 20, 30]) for (const s of [-0.24, 0, 0.24]) m = Math.min(m, dunEdge(d, x + Math.sin(a + s) * (r + q), z + Math.cos(a + s) * (r + q)) - q * 0.5); if (m > bd) { bd = m; best = a; } }
  return best;
}
// 일이 있는 방들(들머리 빼고)
const roomsOf = (d) => d.rooms.map((_, i) => i).slice(1);
// 길이 나지 않은 쪽으로 각도를 비킨다
function free(d, i, a) {
  for (let k = 0; k < 24; k++) { const q = a + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.27, r = d.rooms[i][2]; if (dunEdge(d, d.x + d.rooms[i][0] + Math.sin(q) * (r + 3.5), d.z + d.rooms[i][1] + Math.cos(q) * (r + 3.5)) > 2.6) return q; }
  return a;
}

// ---------------------------------------------------------------- 짓기
const CELL = 30;
export class DungeonScene {
  constructor(world, id, groundAt) {
    const d = DUNGEONS[id], R = rng(77 + d.lv), g = (this.group = new THREE.Group());
    this.world = world; this.d = d; this.t = 0; this.mats = [];
    g.name = 'dungeon';
    const mat = fadeMaterial(baseMaterial()), line = propOutline({ thick: 0.02 }), glow = fadeMaterial(glowMaterial());
    const mesh = (b, l, inst) => {
      const out = [];
      for (const [geo, m, sh] of [[b, mat, true], [l, glow, false]]) {
        if (!geo) continue;
        const o = inst ? new THREE.InstancedMesh(geo, m, inst.length) : new THREE.Mesh(geo, m);
        o.castShadow = sh; o.receiveShadow = sh; out.push(o);
        if (sh) { const h = inst ? new THREE.InstancedMesh(geo, line, inst.length) : new THREE.Mesh(geo, line); h.userData.outline = true; out.push(h); }
      }
      for (const o of out) { if (inst) { inst.forEach((mm, i) => o.setMatrixAt(i, mm)); o.computeBoundingSphere?.(); } o.matrixAutoUpdate = false; g.add(o); }
      return out;
    };
    // ---- 담: 방과 길의 가장자리를 따라 2m 마다
    const kinds = WALLS[id], slots = kinds.map(() => []), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
    let n = 0;
    const put = (x, z, yaw, len) => {
      if (dunEdge(d, x, z) < 0.55) return;
      n++;
      const flat = id === 'temple' || id === 'fortress', k = id === 'turtle' ? (R() < 0.44 ? 0 : R() < 0.8 ? 1 : 2) : flat ? (R() < (id === 'temple' ? 0.12 : 0.17) ? 1 : 0) : id === 'palace' ? (n % 4 === 0 ? 1 : 0) : R() < 0.3 ? 1 : 0;
      p.set(x, d.h - 0.12, z); q.setFromAxisAngle(up, yaw); s.set(len / 2, flat ? 1 : 0.85 + R() * 0.35, id === 'forge' && !k ? 0.9 + R() * 0.5 : 1);
      slots[k].push(m.compose(p, q, s).clone());
    };
    const off = 0.75;
    for (const [rx, rz, r] of d.rooms) { const cnt = Math.round((TAU * (r + off)) / 2), len = (TAU * (r + off)) / cnt + 0.06; for (let i = 0; i < cnt; i++) { const a = (i / cnt) * TAU; put(d.x + rx + Math.sin(a) * (r + off), d.z + rz + Math.cos(a) * (r + off), a, len); } }
    d.links.forEach((l, li) => {
      const a = d.rooms[l[0]], b = d.rooms[l[1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, w = linkWidth(d, li) + off, cnt = Math.round(L / 2);
      for (let k = 0; k < cnt; k++) for (const sd of [1, -1]) { const t = ((k + 0.5) / cnt) * L; put(d.x + a[0] + ux * t + uz * sd * w, d.z + a[1] + uz * t - ux * sd * w, Math.atan2(uz * sd, -ux * sd), L / cnt + 0.06); }
    });
    // 담은 구역마다 따로 묶는다: 등 뒤나 먼 곳은 그리지 않고, 테두리 선은 가까운 데만 긋는다
    this.cells = new Map();
    slots.forEach((list, k) => {
      if (!list.length) return; const B = new Builder(), G = new Builder(), by = new Map(); kinds[k](B, G); const b = B.build(), l = G.build();
      for (const mm of list) { const cx = Math.floor((mm.elements[12] - d.x) / CELL), cz = Math.floor((mm.elements[14] - d.z) / CELL), key = cx * 99 + cz; if (!by.has(key)) by.set(key, { x: d.x + (cx + 0.5) * CELL, z: d.z + (cz + 0.5) * CELL, l: [] }); by.get(key).l.push(mm); }
      for (const [key, c] of by) { let e = this.cells.get(key); if (!e) this.cells.set(key, (e = { x: c.x, z: c.z, os: [] })); e.os.push(...mesh(b, l, c.l)); }
    });
    // ---- 큰 볼거리
    { const B = new Builder(), G = new Builder(); SETS[id](B, G, d, (x, z) => Math.max(groundAt(x, z), -0.5), g, R); mesh(B.build(), G.build()); }
    this[id]?.(g, R, groundAt);
    this.windows = []; g.traverse((o) => { if (o.userData.lamp) this.windows.push(o.material); });
    for (const w of new Set(this.windows)) if (!world.lamps.includes(w)) world.lamps.push(w);
    world.scene.add(g);
  }

  // 절터: 담 너머의 소나무와 벚나무
  temple(g, R) {
    const T = getTreeTypes(), d = this.d, lists = { pine: [], cherry: [], maple: [] }, m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < 260; i++) {
      const x = d.x + (R() - 0.5) * 2 * d.R, z = d.z + (R() - 0.5) * 2 * d.R, e = dunEdge(d, x, z);
      if (e < 2.2 || e > 4.4) continue;
      const k = 0.75 + R() * 0.5, y = d.h + (0 - d.h) * Math.min(1, Math.max(0, (e - 1.2) / 5));
      lists[R() < 0.6 ? 'pine' : R() < 0.6 ? 'cherry' : 'maple'].push(m.compose(new THREE.Vector3(x, y - 0.3, z), q.setFromAxisAngle(up, R() * TAU), new THREE.Vector3(k, k, k)).clone());
    }
    for (const id in lists) { const def = T[id], l = lists[id]; if (!def || !l.length) continue; const o = new THREE.InstancedMesh(def.geometry, fadeMaterial(def.material), l.length); l.forEach((mm, i) => o.setMatrixAt(i, mm)); o.castShadow = true; o.userData.keep = true; o.computeBoundingSphere(); g.add(o); }
  }

  // 산성: 성 밖 비탈의 눈 쌓인 소나무
  fortress(g, R) {
    const def = getTreeTypes().pine, d = this.d, l = [], q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < 420; i++) {
      const x = d.x + (R() - 0.5) * 2 * d.R, z = d.z + (R() - 0.5) * 2 * d.R, e = dunEdge(d, x, z);
      if (e < 2.8 || e > 5) continue;
      const k = 0.7 + R() * 0.55, y = d.h - d.h * Math.min(1, Math.max(0, (e - 1.2) / 5));
      l.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y - 0.3, z), q.setFromAxisAngle(up, R() * TAU), new THREE.Vector3(k, k, k)));
    }
    const o = new THREE.InstancedMesh(def.geometry, fadeMaterial(def.material), l.length); l.forEach((mm, i) => o.setMatrixAt(i, mm)); o.castShadow = true; o.userData.keep = true; o.computeBoundingSphere(); g.add(o);
  }

  // 하늘 마루: 둘레를 메운 구름바다. 느릿느릿 오르내린다
  sky(g, R) {
    const d = this.d;
    const N = 176, o = new THREE.InstancedMesh(puffGeo(), fadeMaterial(baseMaterial()), N), list = []; o.frustumCulled = false; g.add(o);
    for (let i = 0; i < N; i++) { const a = R() * TAU, u = R(), r = 34 + u * u * 72, x = d.x + Math.sin(a) * r, z = d.z + Math.cos(a) * r, e = dunEdge(d, x, z), k = 2.4 + R() * 3.4 + u * 4; if (e < k * 1.5) { i--; continue; } list.push({ x, z, y: d.h - 3.6 + R() * 1.8 - u * 1.2, k, a: R() * TAU, w: 0.2 + R() * 0.3, o: R() * 9 }); }
    this.clouds = { o, list, i: 0 }; this._drift(true);
  }
  // 밤의 뱃속: 삼켜진 자잘한 것들이 허공을 떠돈다(등롱, 갓, 짚신짝, 별 부스러기)
  night(g, R) {
    const d = this.d, make = (fn) => { const B = new Builder(), G = new Builder(); fn(B, G); return [B.build(), G.build()]; };
    const kinds = [
      make((B, G) => { G.orb(0.3, '#e8a83c', { scale: [1, 1.12, 1], color2: '#c86a2a' }, 12, 8); B.cyl(0.16, 0.18, 0.08, 10, '#3a2a5a', { pos: [0, 0.34, 0] }); B.cyl(0.18, 0.16, 0.08, 10, '#3a2a5a', { pos: [0, -0.34, 0] }); B.tube([0, 0.36, 0], [0.05, 0.62, 0], 0.018, 0.018, 4, '#6a5a9c'); for (const x of [-0.04, 0.04]) B.tube([x, -0.36, 0], [x * 1.6, -0.7, 0.02], 0.02, 0.012, 4, '#a0486a'); }),
      make((B) => { B.lathe([[0, 0.34], [0.17, 0.33], [0.2, 0.03], [0.21, 0], [0.62, -0.02], [0.63, 0.01], [0.21, 0.03]].reverse(), 20, '#1c1734', {}); B.add(new THREE.TorusGeometry(0.21, 0.02, 5, 20), '#7a5ac0', { pos: [0, 0.05, 0], rot: [PI / 2, 0, 0] }); }),
      make((B, G) => { G.add(starShape(0.26, 0.32, 0.46, 5, 'gold')); }),
      make((B, G) => { G.add(starShape(0.18, 0.32, 0.46, 5, 'blue')); }),
    ];
    const N = 22, mats = [fadeMaterial(baseMaterial()), fadeMaterial(glowMaterial())];
    this.floats = kinds.map((geos, k) => ({ k, os: geos.map((geo, j) => { if (!geo) return null; const o = new THREE.InstancedMesh(geo, mats[j], N); o.frustumCulled = false; g.add(o); return o; }).filter(Boolean), list: Array.from({ length: N }, () => { const i = 1 + Math.floor(R() * (d.rooms.length - 1)), [x, z] = roomPos(d, i), a = R() * TAU, r = d.rooms[i][2] * (0.5 + R() * 0.75); return { x: x + Math.sin(a) * r, z: z + Math.cos(a) * r, y: d.h + 3.4 + R() * 6, w: 0.12 + R() * 0.2, o: R() * 9, s: 0.8 + R() * 0.7, t: R() * TAU }; }) }));
    this._float();
  }
  _float() { const t = this.t; for (const { os, list } of this.floats) { list.forEach((c, i) => { _e.set(Math.sin(t * c.w + c.o) * 0.5, c.t + t * c.w * 0.7, Math.cos(t * c.w * 1.3 + c.o) * 0.45); _m.compose(_p.set(c.x + Math.sin(t * c.w * 0.6 + c.o) * 1.4, c.y + Math.sin(t * c.w * 1.6 + c.o * 2) * 0.7, c.z + Math.cos(t * c.w * 0.5 + c.o) * 1.4), _q.setFromEuler(_e), _s.setScalar(c.s)); for (const o of os) o.setMatrixAt(i, _m); }); for (const o of os) o.instanceMatrix.needsUpdate = true; } }
  _drift(all) { const { o, list } = this.clouds, n = all ? list.length : Math.ceil(list.length / 6); for (let j = 0; j < n; j++) { const i = this.clouds.i = (this.clouds.i + 1) % list.length, c = list[i]; _m.compose(_p.set(c.x, c.y + Math.sin(this.t * c.w + c.o) * 0.5, c.z), _q.setFromAxisAngle(_up, c.a), _s.set(c.k, c.k * 0.72, c.k)); o.setMatrixAt(i, _m); } o.instanceMatrix.needsUpdate = true; }

  // 용궁: 물고기 떼와 해파리, 내리비치는 빛
  palace(g, R) {
    const d = this.d, B = new Builder();
    B.orb(0.3, '#ffffff', { scale: [0.38, 0.62, 1.3] }, 9, 6); B.cone(0.2, 0.34, 4, '#ffffff', { pos: [0, 0, -0.5], rot: [PI / 2, 0, 0], scale: [0.4, 1, 1] }); B.orb(0.045, '#20303a', { pos: [0.09, 0.05, 0.24] }, 5, 4); B.orb(0.045, '#20303a', { pos: [-0.09, 0.05, 0.24] }, 5, 4);
    const geo = B.build(), N = 90, fish = new THREE.InstancedMesh(geo, baseMaterial(), N), cols = ['#ff9a4a', '#ffd84a', '#6ad0ff', '#ff7a9a', '#f4f4ff'].map((c) => new THREE.Color(c));
    fish.frustumCulled = false; g.add(fish);
    this.fish = { o: fish, list: [...Array(N)].map((_, i) => { const s = i % 10, [x, z] = roomPos(d, [6, 7, 8, 9, 9, 1, 3, 5, 6, 7][s]); fish.setColorAt(i, cols[s % 5]); return { x: x + Math.sin(s * 2) * 4, z: z + Math.cos(s * 2) * 4, r: 6 + (s % 5) * 1.7, y: d.h + 4.2 + (s % 3) * 1.3, w: (s % 2 ? 1 : -1) * (0.16 + s * 0.02), a: (i / 10) * 0.13 + s, k: 0.7 + R() * 0.6, o: R() * 9, d: (R() - 0.5) * 1.8 }; }) };
    // 빛줄기
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec2 v; varying float s; void main(){ v = uv; s = instanceMatrix[3].x + instanceMatrix[3].z; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float t; varying vec2 v; varying float s; void main(){ float a = smoothstep(0.0, 0.5, v.x) * smoothstep(1.0, 0.5, v.x) * smoothstep(0.0, 0.35, v.y) * smoothstep(1.0, 0.6, v.y); a *= 0.55 + 0.45 * sin(t * 0.7 + s); gl_FragColor = vec4(vec3(0.5, 0.9, 1.0) * a * 0.16, 1.0); }' });
    const beams = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, 46), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0; i < 46; i++) { const [x, z] = roomPos(d, 1 + (i % 9)), a = R() * TAU, r = R() * 13; m.compose(new THREE.Vector3(x + Math.sin(a) * r, d.h + 7, z + Math.cos(a) * r), q.setFromEuler(e.set(0.1, R() * PI, 0.26)), new THREE.Vector3(2 + R() * 3, 18, 1)); beams.setMatrixAt(i, m); }
    beams.frustumCulled = false; beams.renderOrder = 7; g.add(beams); this.mats.push(mat); this.beams = mat;
  }

  // 틀마다: 물고기 떼가 돈다
  update(dt) {
    this.t += dt;
    if ((this.tick = (this.tick || 0) - dt) < 0) {
      this.tick = 0.3; const c = this.world.camera.position, low = this.world.quality === 'low', near = low ? 30 : 58, far = low ? 78 : 130;
      for (const e of this.cells.values()) { const q = Math.hypot(e.x - c.x, e.z - c.z) - CELL * 0.7; for (const o of e.os) o.visible = q < (o.userData.outline ? near : far); }
    }
    if (this.beams) this.beams.uniforms.t.value = this.t;
    if (this.clouds) this._drift();
    if (this.floats) this._float();
    if (this.fish) {
      const { o, list } = this.fish, m = _m, q = _q;
      list.forEach((f, i) => { const a = f.a + this.t * f.w, y = f.y + Math.sin(this.t * 0.8 + f.o) * 0.4, r = f.r + f.d; q.setFromAxisAngle(_up, a + (f.w > 0 ? PI / 2 : -PI / 2) + Math.sin(this.t * 9 + f.o) * 0.16); m.compose(_p.set(f.x + Math.sin(a) * r, y, f.z + Math.cos(a) * r), q, _s.setScalar(f.k)); o.setMatrixAt(i, m); });
      o.instanceMatrix.needsUpdate = true;
    }
  }

  dispose() {
    this.world.scene.remove(this.group);
    this.group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && !o.userData.keep && o.parent === this.group) o.geometry.dispose(); });
    for (const m of this.mats) m.dispose();
  }
}
const _e = new THREE.Euler(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0), _p = new THREE.Vector3(), _s = new THREE.Vector3();

// 자연물: 나무(인스턴싱용 지오메트리), 바위, 덤불, 채집 노드.
//   getTreeTypes() → { pine, broadleaf, maple, bamboo, cherry, dead, willow }
//       각 { geometry, material (가까이: 줄기 + 속 덩어리 + 촘촘한 잎 카드), lod, lodMaterial (멀리: 같은 그림의 큼직한 카드 몇 장),
//            line (외곽선을 두를 부분 = 줄기), sway, trunkRadius, height, outline:{ thick, fadeT } }
//   getRockTypes() → [{ geometry, lod, material, radius, outline } x3]     getBushType() → { geometry, lod, material, lodMaterial, sway }
//   createNode(nodeType) → { group, setUp(bool), update(dt) }
// 원점 = 밑동/바닥 중심. 그림체: 손으로 그린 듯한 잎 무더기 카드(늘 카메라를 본다, 법선은 수관 바깥쪽 → 큼직한 빛/그늘)
//   + 매끈한 줄기와 외곽선(scatter.js 가 붙인다).
import * as THREE from 'three';
import { Builder, baseMaterial, foliageMaterial, glowMaterial, outlineGeometry, shade as shadeRaw, mix } from './util.js';
import { canopy, leafCanopy, Cards, joinLeaves, leafMaterial, LEAF, rockBlob, limb, blade, propOutline, swayMaterial, hash3, SWAY_TREE, SWAY_SOFT, SWAY_BUSH } from './propkit.js';

// 어두운 나무껍질 색이 새까맣게 뭉개지지 않도록 바닥을 둔 shade
const shade = (c, k) => shadeRaw(c, k, 0.5);

const PI = Math.PI, TAU = PI * 2;

// ------------------------------------------------------------------ 도우미
// 나무 하나를 짓는 동안의 묶음. T: 줄기(외곽선을 두른다), S: 속 덩어리·잎 띠(외곽선 없음), K: 잎 카드, lod: 저해상도
function kit(lod) {
  const T = new Builder();
  return lod ? { T, S: T, K: new Cards(), lod: true } : { T, S: new Builder(), K: new Cards(), lod: false };
}
// 수관: 가까이는 촘촘한 잎 카드, 멀리는 같은 그림의 큼직한 카드 몇 장(색·모양이 이어져 거리 전환이 눈에 띄지 않는다)
function foliage(c, blobs, o) {
  if (c.lod) leafCanopy(c.S, c.K, blobs, { ...o, cards: o.lodCards ?? 1, inner: o.lodInner ?? 0.5, size: (o.size ?? 1.1) * (o.lodSize ?? 1.6), shrink: o.lodShrink ?? 0.88, jitter: (o.jitter ?? 0.22) * 0.6 });
  else leafCanopy(c.S, c.K, blobs, o);
}
// 저해상도에서는 줄기의 고리를 솎는다
const thin = (pts, lod) => (lod ? pts.filter((_, i) => i === 0 || i === pts.length - 1 || (pts.length > 4 && i === (pts.length >> 1))) : pts);
function trunk(c, pts, o) {
  limb(c.T, thin(pts, c.lod), { seg: c.lod ? 4 : (o.seg ?? 7), c0: o.c0, c1: o.c1, streak: c.lod ? null : o.streak, cap: o.cap ?? null, seed: o.seed });
}
function branch(c, pts, o) {
  if (c.lod && o.lodSkip) return;
  limb(c.T, thin(pts, c.lod), { seg: c.lod ? 3 : (o.seg ?? 5), c0: o.c0, c1: o.c1, cap: o.cap ?? null, seed: o.seed });
}
function oct(B, r, color, o) { return B.add(new THREE.OctahedronGeometry(r, 0), color, { flat: true, ...o }); }
function ring(n, fn) { for (let i = 0; i < n; i++) fn((i / n) * TAU, i); }

// 소나무의 납작한 구름 모양 잎 층
function pinePad(c, x, y, z, r, seed, col, nSat = 3, big = false) {
  const blobs = [[x, y, z, r, 0.44]];
  for (let i = 0; i < nSat; i++) {
    const a = (i / nSat) * TAU + seed * 1.7, d = r * 0.78;
    blobs.push([x + Math.cos(a) * d, y - r * 0.04 + (i % 2) * r * 0.07, z + Math.sin(a) * d, r * (0.55 + 0.1 * ((i + seed) % 3)), 0.5]);
  }
  blobs.push([x + r * 0.15, y + r * 0.24, z - r * 0.08, r * 0.6, 0.5]);
  foliage(c, blobs, { ...col, center: [x, y - r * 1.1, z], bend: 0.5, flat: 0.42, lump: 0.1, seed, lodCards: big ? 0.5 : 0, lodInner: 0, lodSize: 1.75,
    cards: big ? 2 : 1, inner: big ? 1 : 0.5, shrink: 0.78, size: 0.62 + r * 0.42, cells: LEAF.pine, skipBelow: -0.35, out: 0.04, jitter: 0.16, roll: 2.5 });
}

// ------------------------------------------------------------------ 나무
const TREES = {
  // 소나무(적송): 붉은 줄기가 휘어 오르고, 가지 끝마다 납작한 잎 구름
  pine: {
    trunkRadius: 0.3,
    build(c) {
      const b0 = '#664238', b1 = '#b27a5c', streak = '#46302a';
      const col = { c0: '#1f6248', c1: '#4fa862', hi: '#a2dc88', dark: '#12403a' };
      trunk(c, [[0, -0.25, 0, 0.42], [0.05, 0.45, 0.01, 0.29], [0.34, 1.9, 0.08, 0.23], [0.3, 3.3, 0.05, 0.19], [-0.04, 4.5, -0.06, 0.14], [-0.14, 5.6, -0.1, 0.08]], { c0: b0, c1: b1, streak, seed: 3 });
      branch(c, [[0.33, 2.6, 0.08, 0.1], [1.1, 3.3, 0.4, 0.07], [1.7, 3.65, 0.6, 0.04]], { c0: b1, c1: b1 });
      branch(c, [[0.15, 3.7, 0, 0.09], [-0.8, 4.2, -0.4, 0.06], [-1.5, 4.5, -0.72, 0.035]], { c0: b1, c1: b1 });
      branch(c, [[-0.02, 4.4, -0.05, 0.07], [0.5, 4.85, -0.5, 0.045], [0.85, 5.1, -0.75, 0.03]], { c0: b1, c1: b1, lodSkip: true });
      // 부러진 옛 가지
      if (!c.lod) branch(c, [[0.3, 1.6, 0.07, 0.07], [-0.1, 1.95, 0.35, 0.045]], { c0: b0, c1: b0, cap: 'flat' });
      pinePad(c, -0.15, 5.95, -0.1, 1.4, 11, col, 4, true);
      pinePad(c, 1.8, 3.95, 0.62, 1.02, 12, col);
      pinePad(c, -1.6, 4.8, -0.78, 0.98, 13, col);
      pinePad(c, 0.95, 5.3, -0.82, 0.68, 14, col, 2);
    },
  },
  // 활엽수(느티나무): 굵은 줄기와 풍성하고 둥근 수관
  broadleaf: {
    trunkRadius: 0.34,
    build(c) {
      const b0 = '#574538', b1 = '#8c7058';
      trunk(c, [[0, -0.25, 0, 0.5], [0.02, 0.45, 0, 0.34], [0.06, 1.5, 0.02, 0.28], [0.0, 2.6, 0, 0.24], [0.05, 3.9, -0.05, 0.14]], { c0: b0, c1: b1, streak: '#40291f', seed: 5 });
      branch(c, [[0.02, 2.2, 0, 0.17], [0.8, 3.2, 0.25, 0.11], [1.4, 3.9, 0.45, 0.06]], { c0: b1, c1: b1 });
      branch(c, [[0.02, 2.3, 0, 0.16], [-0.75, 3.3, -0.3, 0.1], [-1.3, 4.0, -0.55, 0.06]], { c0: b1, c1: b1 });
      branch(c, [[0.0, 2.5, 0, 0.13], [0.2, 3.3, -0.8, 0.08], [0.3, 3.9, -1.3, 0.05]], { c0: b1, c1: b1, lodSkip: true });
      foliage(c, [
        [0, 4.95, 0, 1.95, 0.86], [1.55, 4.05, 0.5, 1.32, 0.8], [-1.45, 4.2, -0.6, 1.28, 0.8],
        [0.3, 4.1, -1.45, 1.15, 0.8], [-0.5, 4.05, 1.45, 1.2, 0.8], [0.2, 6.15, -0.1, 1.18, 0.8],
        [2.3, 4.95, -0.3, 0.72, 0.85], [-2.2, 5.05, 0.5, 0.7, 0.85], [0.95, 5.95, 0.95, 0.78, 0.85], [-0.85, 5.95, -0.95, 0.72, 0.85],
      ], { c0: '#2c8044', c1: '#6cc64e', hi: '#c0ee72', dark: '#1a5a40', bend: 0.5, flat: 0.16, seed: 21, detail: 4, cards: 3, inner: 2, size: 1.3, cells: LEAF.round });
    },
  },
  // 전나무: 곧게 솟은 줄기에 층층이 좁아지는 푸른 잎. 숲의 키를 들쭉날쭉하게 만든다
  fir: {
    trunkRadius: 0.28, shade: 2.6,
    build(c) {
      const b0 = '#4e3d34', b1 = '#7c6250';
      trunk(c, [[0, -0.25, 0, 0.36], [0.01, 0.5, 0, 0.25], [0.04, 2.6, 0.01, 0.19], [0.02, 5.4, 0, 0.12], [0, 8.6, 0, 0.03]], { c0: b0, c1: b1, streak: '#352820', seed: 23 });
      const col = this.col || { c0: '#1b5648', c1: '#3f9468', hi: '#8fd08e', dark: '#0f3838' }, n = c.lod ? 4 : 7;
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1), y = 1.75 + t * 6.2, r = 1.9 * (1 - t * 0.9) + 0.12, blobs = [[0, y + r * 0.2, 0, r * 0.72, 0.7]], m = c.lod ? 3 : 5;
        for (let k = 0; k < m; k++) { const a = (k / m) * TAU + i * 1.13, d = r * 0.62; blobs.push([Math.cos(a) * d, y - r * 0.12, Math.sin(a) * d, r * (0.4 + 0.07 * ((k + i) % 3)), 0.55]); }
        foliage(c, blobs, { ...col, center: [0, y - r * 0.5, 0], bend: 0.55, flat: 0.3, lump: 0.12, seed: 130 + i, lodCards: 1, lodInner: 0.5, lodSize: 1.5, cards: 1.4, inner: 0.6, shrink: 0.76, size: 0.5 + r * 0.42, cells: LEAF.pine, skipBelow: -0.55, out: 0.05, jitter: 0.2, roll: 2.5 });
      }
    },
  },
  // 은사시나무: 은빛 줄기와, 별빛에 하얗게 뒤집히는 잎. 가지마다 별 하나씩이 걸려 있다
  silver: {
    trunkRadius: 0.24, shade: 2.6,
    build(c) {
      const b0 = '#8f94bc', b1 = '#e6e8fa';
      trunk(c, [[0, -0.2, 0, 0.32], [-0.03, 0.5, 0.02, 0.21], [-0.12, 1.6, 0.05, 0.17], [0.02, 2.9, 0, 0.14], [0.12, 4.3, -0.04, 0.09], [0.08, 5.4, -0.02, 0.04]], { c0: b0, c1: b1, streak: '#6a6e9c', seed: 33 });
      branch(c, [[-0.08, 1.9, 0.04, 0.1], [0.62, 2.8, 0.3, 0.065], [1.12, 3.4, 0.5, 0.03]], { c0: b1, c1: b1 });
      branch(c, [[-0.04, 2.2, 0.02, 0.09], [-0.72, 3.05, -0.28, 0.06], [-1.15, 3.7, -0.48, 0.03]], { c0: b1, c1: b1 });
      branch(c, [[0.02, 2.7, 0, 0.08], [0.1, 3.4, -0.72, 0.05], [0.12, 3.9, -1.08, 0.025]], { c0: b1, c1: b1, lodSkip: true });
      foliage(c, [
        [0.1, 4.9, 0, 1.3, 0.92], [1.14, 3.85, 0.5, 0.98, 0.85], [-1.16, 4.1, -0.46, 0.98, 0.85], [0.12, 4.0, -1.1, 0.86, 0.85], [-0.2, 3.95, 1.05, 0.88, 0.85], [0.05, 5.95, 0, 0.84, 0.95],
      ], { c0: '#8a8fd6', c1: '#cdd2f8', hi: '#ffffff', dark: '#5a5cae', core: '#7c80c8', bend: 0.48, flat: 0.14, lump: 0.12, seed: 171, detail: 3, hiAmt: 0.9, cards: 2.6, inner: 1, size: 0.96, cells: LEAF.round, jitter: 0.3 });
      if (!c.lod) for (const [x, y, z, r] of [[1.32, 2.92, 0.62, 0.1], [-1.3, 3.1, -0.62, 0.11], [0.2, 2.98, -1.36, 0.09], [-0.42, 2.86, 1.24, 0.1], [0.82, 3.0, -0.72, 0.08]]) {
        c.T.tube([x * 0.94, y + 0.5, z * 0.94], [x, y + 0.1, z], 0.008, 0.008, 3, '#d8dcf4');
        oct(c.T, r, '#fff0a8', { pos: [x, y, z], scale: [1, 1.5, 1], color2: '#ffffff' }); oct(c.T, r * 0.9, '#ffe48a', { pos: [x, y, z], rot: [0, 0, PI / 2], scale: [1, 1.5, 1], color2: '#ffffff' });
      }
    },
  },
  // 별전나무: 밤빛 잎 끝마다 서리처럼 별빛이 앉았다
  starfir: { trunkRadius: 0.28, shade: 2.6, col: { c0: '#235a72', c1: '#4c9cae', hi: '#d4fff0', dark: '#1a2c58' }, build(c) { TREES.fir.build.call(this, c); } },
  // 은행나무: 위로 뻗은 갸름한 수관, 연둣빛에서 금빛으로 물드는 잎
  ginkgo: {
    trunkRadius: 0.28, shade: 2.5,
    build(c) {
      const b0 = '#5c5048', b1 = '#93836f';
      trunk(c, [[0, -0.25, 0, 0.4], [0, 0.5, 0, 0.27], [0.05, 2.0, 0.02, 0.22], [-0.03, 3.8, 0, 0.16], [0.03, 6.2, 0, 0.07]], { c0: b0, c1: b1, streak: '#40362e', seed: 27 });
      for (const [y, a, l, s] of [[1.9, 0.4, 0.95, 0], [2.3, 2.6, 0.95, 0], [2.8, 4.5, 0.9, 1], [3.4, 1.5, 0.8, 1]]) branch(c, [[0.03, y, 0, 0.1], [Math.cos(a) * l * 0.6, y + 0.7, Math.sin(a) * l * 0.6, 0.06], [Math.cos(a) * l, y + 1.5, Math.sin(a) * l, 0.03]], { c0: b1, c1: b1, lodSkip: !!s });
      foliage(c, [
        [0, 4.5, 0, 1.38, 1.05], [0.72, 3.5, 0.42, 0.98, 0.95], [-0.74, 3.65, -0.36, 0.96, 0.95], [0.1, 3.5, -0.85, 0.86, 0.9], [-0.18, 3.6, 0.88, 0.86, 0.9],
        [0.42, 5.4, -0.2, 0.98, 1.0], [-0.4, 5.5, 0.25, 0.94, 1.0], [0.02, 6.3, 0, 0.82, 1.0],
      ], { c0: '#7f9a2c', c1: '#d6cf48', hi: '#fff39a', dark: '#4f7030', core: '#6f8a2c', bend: 0.5, flat: 0.14, lump: 0.11, seed: 141, detail: 3, cards: 3.4, inner: 1.6, size: 1.02, cells: LEAF.round });
    },
  },
  // 감나무: 거뭇하고 구불구불한 가지에 잎보다 감이 많다
  gam: {
    trunkRadius: 0.24, shade: 2.2,
    build(c) {
      const b0 = '#4a3a36', b1 = '#84695a';
      trunk(c, [[0, -0.2, 0, 0.3], [0.02, 0.45, 0.02, 0.2], [-0.1, 1.2, 0.03, 0.16], [0.06, 2.0, -0.04, 0.13], [-0.02, 2.8, 0, 0.09], [0.06, 3.7, 0, 0.04]], { c0: b0, c1: b1, streak: '#33282a', seed: 47 });
      branch(c, [[-0.06, 1.35, 0.02, 0.1], [0.62, 1.95, 0.24, 0.075], [1.05, 2.05, 0.5, 0.05], [1.4, 2.5, 0.5, 0.03]], { c0: b1, c1: b1 });
      branch(c, [[0, 1.7, 0, 0.095], [-0.66, 2.3, 0.2, 0.07], [-1.25, 2.4, 0.32, 0.035]], { c0: b1, c1: b1 });
      branch(c, [[0.04, 2.1, 0, 0.08], [0.1, 2.75, -0.7, 0.055], [0.2, 2.9, -1.2, 0.03]], { c0: b1, c1: b1, lodSkip: true });
      foliage(c, [[0.05, 3.9, 0, 0.98, 0.82], [1.2, 2.95, 0.5, 0.74, 0.76], [-1.08, 2.95, 0.3, 0.76, 0.76], [0.2, 3.25, -1.05, 0.72, 0.78], [0, 3.2, 0.95, 0.66, 0.78]],
        { c0: '#b8481e', c1: '#ee9a3c', hi: '#ffe08a', dark: '#7a2a1e', core: '#a04420', bend: 0.5, flat: 0.14, lump: 0.12, seed: 163, detail: 3, cards: 2.4, inner: 0.9, size: 0.86, cells: LEAF.round });
      const R = [[1.34, 2.2, 0.66], [0.82, 2.1, 0.86], [1.55, 2.62, 0.2], [-1.3, 2.18, 0.56], [-0.82, 2.24, 0.78], [-1.58, 2.6, 0.12], [0.36, 2.4, -1.36], [-0.3, 2.56, -1.2], [0.24, 2.44, 1.36], [-0.34, 2.7, 1.36], [0.94, 3.6, -0.3], [-0.8, 3.7, -0.4], [0.5, 4.2, 0.7], [1.72, 3.0, 0.72]];
      for (const [i, [x, y, z]] of (c.lod ? R.filter((_, i) => i % 2) : R).entries()) c.T.orb(c.lod ? 0.15 : 0.125, i % 3 ? '#f07a22' : '#e85f1a', { pos: [x, y, z], scale: [1.08, 0.9, 1.08], color2: '#ffae5a' }, c.lod ? 6 : 8, c.lod ? 4 : 6);
    },
  },
  // 단풍나무: 낮게 갈라진 줄기, 붉고 노란 수관
  maple: {
    trunkRadius: 0.24,
    build(c) {
      const b0 = '#4a3028', b1 = '#6e4a3a';
      trunk(c, [[0, -0.2, 0, 0.32], [-0.03, 0.45, 0.01, 0.21], [-0.1, 1.4, 0.04, 0.17], [-0.06, 2.3, 0, 0.13], [0.0, 3.0, -0.05, 0.07]], { c0: b0, c1: b1, streak: '#34201c', seed: 7 });
      branch(c, [[-0.08, 1.55, 0.03, 0.11], [0.6, 2.4, 0.25, 0.07], [1.0, 2.95, 0.38, 0.04]], { c0: b1, c1: b1 });
      branch(c, [[-0.08, 1.7, 0.03, 0.1], [-0.7, 2.5, -0.25, 0.07], [-1.0, 3.05, -0.38, 0.04]], { c0: b1, c1: b1 });
      foliage(c, [
        [0, 3.6, 0, 1.48, 0.8], [1.12, 2.98, 0.4, 1.02, 0.76], [-1.08, 3.08, -0.46, 1.0, 0.76],
        [0.15, 3.02, -1.08, 0.86, 0.76], [-0.3, 2.98, 1.02, 0.88, 0.76], [0.1, 4.55, -0.1, 0.88, 0.8],
        [1.68, 3.62, -0.2, 0.52, 0.85], [-1.6, 3.72, 0.3, 0.5, 0.85],
      ], { c0: '#b4261f', c1: '#f4702a', hi: '#ffd052', dark: '#7a1a28', bend: 0.5, flat: 0.16, seed: 31, detail: 3, cards: 2, inner: 1, size: 1.15, cells: LEAF.maple });
    },
  },
  // 대나무: 끝이 휘어 늘어진 마디진 줄기 네 대와 가는 잎
  bamboo: {
    trunkRadius: 0.22,
    build(c) {
      const lod = c.lod;
      const s0 = '#4f9440', s1 = '#a6d468', sN = '#3a7836', l0 = '#3f8a3c', l1 = '#a2dc62';
      //         x,    z,    높이, 휘는 쪽(x, z), 굵기, 잎 마디 수
      const stalks = [[0, 0, 6.3, 0.55, 0.2, 0.085, 6], [0.42, 0.2, 5.4, -0.4, 0.55, 0.075, 6], [-0.32, -0.36, 4.8, -0.35, -0.55, 0.07, 5], [0.12, -0.5, 3.7, 0.5, -0.45, 0.06, 4]];
      stalks.forEach(([x, z, h, lx, lz, r, nNode], si) => {
        const at = (t) => [x + lx * t * t * t * 1.6, h * (t - 0.12 * t * t * t), z + lz * t * t * t * 1.6];
        const nR = lod ? 3 : 7;
        const rings = [];
        for (let i = 0; i < nR; i++) {
          const t = i / (nR - 1), p = at(t);
          if (i === 0) p[1] = -0.2;
          rings.push({ p, r: r * (1 - 0.7 * t), col: i % 2 ? mix(s0, s1, t) : mix(sN, s1, t * 0.8) });
        }
        c.T.sweep(rings, { seg: lod ? 3 : 5, capEnd: null });
        // 위쪽 마디마다 가는 잎이 처진다
        const nn = lod ? 3 : nNode;
        for (let ni = 0; ni < nn; ni++) {
          const t = 0.5 + 0.5 * ((ni + 0.6) / nn), p = at(t), a0 = si * 1.9 + ni * 2.4;
          const nl = lod ? 2 : 3;
          for (let k = 0; k < nl; k++) {
            const a = a0 + (k / nl) * TAU + 0.4 * hash3(si, ni, k, 5);
            const len = (lod ? 1.5 : 1.05) * (1.2 - 0.35 * t) + 0.25 * hash3(si, ni, k, 6);
            blade(c.S, p, [Math.cos(a), 0.5 - 0.2 * k, Math.sin(a)], len, lod ? 0.2 : 0.13, l0, l1, { bow: 0.55, thin: 0.3, at: 0.42 });
          }
        }
      });
    },
  },
  // 벚나무: 검은 줄기, 넓게 퍼진 연분홍 꽃구름
  cherry: {
    trunkRadius: 0.24,
    build(c) {
      const b0 = '#3a2828', b1 = '#5c4040';
      trunk(c, [[0, -0.2, 0, 0.33], [0.03, 0.45, 0, 0.22], [0.12, 1.3, -0.03, 0.18], [0.1, 2.0, -0.05, 0.14], [0.0, 2.9, 0, 0.07]], { c0: b0, c1: b1, streak: '#2a1c1e', seed: 9 });
      branch(c, [[0.1, 1.45, -0.04, 0.12], [0.8, 2.2, 0.2, 0.075], [1.35, 2.75, 0.3, 0.04]], { c0: b1, c1: b1 });
      branch(c, [[0.1, 1.55, -0.04, 0.11], [-0.65, 2.3, -0.3, 0.07], [-1.2, 2.85, -0.45, 0.04]], { c0: b1, c1: b1 });
      branch(c, [[0.1, 1.7, -0.04, 0.09], [0.1, 2.4, 0.7, 0.06], [0.0, 2.8, 1.1, 0.035]], { c0: b1, c1: b1, lodSkip: true });
      foliage(c, [
        [0.1, 3.5, 0, 1.5, 0.74], [1.4, 3.0, 0.35, 1.1, 0.7], [-1.25, 3.1, -0.5, 1.08, 0.7],
        [0.0, 3.0, 1.25, 0.95, 0.7], [0.3, 3.05, -1.2, 0.92, 0.7], [0.0, 4.35, 0.1, 0.86, 0.75],
        [2.05, 3.45, -0.15, 0.55, 0.8], [-1.95, 3.6, 0.2, 0.55, 0.8], [0.9, 4.1, -0.7, 0.6, 0.8],
      ], { c0: '#ee8cb4', c1: '#ffc8de', hi: '#fff8fb', dark: '#c85c8e', core: '#d878a4', bend: 0.45, flat: 0.16, lump: 0.11, seed: 41, detail: 4, hiAmt: 0.9, cards: 3, inner: 1, size: 1.0, cells: LEAF.blossom });
    },
  },
  // 자작나무: 검은 눈이 박힌 흰 줄기와 성긴 금빛 잎
  birch: {
    trunkRadius: 0.2,
    build(c) {
      const b0 = '#c9c6c0', b1 = '#fbf8f0', dk = '#3a3436';
      const T0 = [[0, -0.2, 0, 0.24], [0.02, 0.5, 0, 0.17], [0.1, 1.9, 0.03, 0.145], [0.04, 3.4, 0.0, 0.115], [-0.06, 4.8, -0.04, 0.07], [-0.02, 5.7, -0.04, 0.03]];
      trunk(c, T0, { c0: b0, c1: b1, streak: '#a9a39c', seed: 19 });
      if (!c.lod) for (let i = 0; i < 17; i++) {
        const y = 0.35 + i * 0.25, k = Math.min(1, y / 4.8), a = i * 2.35, r = 0.172 - 0.085 * k, x = 0.1 * Math.sin(Math.min(1, y / 3.4) * 2.4);
        c.T.box(0.1 + (i % 3) * 0.035, 0.03 + (i % 4 === 0 ? 0.045 : 0), 0.03, dk, { pos: [x + Math.sin(a) * r, y, Math.cos(a) * r + 0.01], rot: [0, a, (i % 2 ? 1 : -1) * 0.06] });
      }
      for (const [y, a, l, s] of [[2.2, 0.6, 1.0, 0], [2.75, 2.9, 1.05, 0], [3.2, 4.8, 0.95, 1], [3.75, 1.6, 0.85, 1], [4.2, 3.8, 0.7, 1]]) {
        const cx = Math.cos(a), sn = Math.sin(a);
        branch(c, [[0.05, y, 0, 0.05], [cx * l * 0.55, y + 0.55, sn * l * 0.55, 0.035], [cx * l, y + 1.0, sn * l, 0.015]], { c0: b1, c1: '#d8d2c8', lodSkip: !!s });
      }
      foliage(c, [
        [0.0, 5.2, 0, 0.92, 0.95], [0.72, 3.5, 0.5, 0.72, 0.85], [-0.85, 3.95, 0.25, 0.72, 0.85], [0.1, 4.25, -0.75, 0.72, 0.85], [-0.02, 4.4, 0.75, 0.62, 0.85], [0.75, 4.55, -0.25, 0.62, 0.9],
      ], { c0: '#b98a2a', c1: '#efc548', hi: '#fff2a4', dark: '#8a5f20', core: '#a87c28', bend: 0.45, flat: 0.12, lump: 0.12, seed: 71, detail: 3, cards: 2, inner: 1, size: 0.82, cells: LEAF.round, jitter: 0.3 });
    },
  },
  // 고목(죽은 나무): 뒤틀린 줄기와 앙상한 가지
  dead: {
    trunkRadius: 0.3,
    build(c) {
      const w0 = '#4a4039', w1 = '#a39686', w2 = '#b8ac9c';
      trunk(c, [[0, -0.2, 0, 0.4], [0.04, 0.4, 0.01, 0.28], [0.18, 1.3, 0.06, 0.23], [0.12, 2.1, 0.04, 0.18], [-0.2, 3.0, -0.08, 0.12], [-0.28, 3.7, -0.1, 0.06]], { c0: w0, c1: w1, streak: '#352c28', seed: 11, cap: 'flat' });
      branch(c, [[0.14, 1.8, 0.04, 0.11], [0.8, 2.5, 0.3, 0.075], [1.3, 3.05, 0.42, 0.045], [1.55, 3.9, -0.05, 0.015]], { c0: w1, c1: w2 });
      branch(c, [[0.12, 1.5, 0.03, 0.1], [-0.6, 2.1, -0.3, 0.07], [-1.15, 2.55, -0.48, 0.04], [-1.6, 3.35, 0.0, 0.015]], { c0: w1, c1: w2 });
      branch(c, [[-0.24, 3.4, -0.1, 0.06], [0.05, 4.1, 0.1, 0.035], [0.28, 4.6, 0.22, 0.012]], { c0: w1, c1: w2 });
      branch(c, [[-0.2, 3.2, -0.1, 0.055], [-0.55, 3.8, -0.3, 0.03], [-0.85, 4.3, -0.42, 0.012]], { c0: w1, c1: w2, lodSkip: true });
      branch(c, [[0.95, 2.68, 0.33, 0.045], [1.5, 2.7, 0.75, 0.025], [1.9, 3.0, 0.95, 0.01]], { c0: w1, c1: w2, lodSkip: true });
      branch(c, [[-0.85, 2.3, -0.4, 0.04], [-1.2, 2.2, -0.9, 0.022], [-1.5, 2.45, -1.2, 0.01]], { c0: w1, c1: w2, lodSkip: true });
      if (!c.lod) {
        // 옹이와 밑동의 이끼
        c.T.orb(0.11, '#3a302a', { pos: [0.3, 1.05, 0.2], scale: [1, 1.3, 0.7] }, 6, 5);
        canopy(c.S, [[-0.3, 0.12, 0.25, 0.3, 0.5]], { c0: '#52703c', c1: '#86a850', bend: 0.3, flat: 0.4, seed: 61, detail: 0.5 });
        canopy(c.S, [[0.34, 0.08, -0.1, 0.24, 0.5]], { c0: '#52703c', c1: '#86a850', bend: 0.3, flat: 0.4, seed: 62, detail: 0.5 });
      }
    },
  },
  // 버드나무: 기운 줄기와 발처럼 늘어진 가지
  willow: {
    trunkRadius: 0.32, sway: SWAY_SOFT,
    build(c) {
      const lod = c.lod;
      const b0 = '#4f4336', b1 = '#7a6a52', l0 = '#6fa23e', l1 = '#c2e070';
      trunk(c, [[0, -0.2, 0, 0.44], [-0.04, 0.5, 0.02, 0.3], [-0.22, 2.0, 0.1, 0.23], [0.08, 3.3, 0.02, 0.18], [0.4, 4.2, -0.08, 0.1]], { c0: b0, c1: b1, streak: '#382e26', seed: 13 });
      branch(c, [[-0.2, 2.3, 0.09, 0.12], [-0.9, 3.3, 0.4, 0.08], [-1.2, 3.9, 0.55, 0.04]], { c0: b1, c1: b1 });
      foliage(c, [
        [0.3, 4.55, 0, 1.55, 0.62], [-1.0, 4.05, 0.5, 1.05, 0.6], [1.3, 4.15, -0.4, 0.98, 0.6],
        [0.25, 4.2, 1.1, 0.92, 0.6], [0.1, 4.25, -1.15, 0.92, 0.6],
      ], { c0: '#5a9a3c', c1: '#a8d85c', hi: '#dcf28a', dark: '#3f7a3a', bend: 0.5, flat: 0.35, seed: 51, detail: 3, cards: 2, inner: 1, size: 1.1, cells: LEAF.round, skipBelow: -0.3 });
      // 늘어진 가지(납작한 띠)
      const n = lod ? 7 : 13;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + 0.3, cs = Math.cos(a), sn = Math.sin(a);
        const k = hash3(i, 5, 9, 77), cx = 0.25 - 0.35 * (cs < 0 ? -cs : 0), R = 1.5 + 0.45 * k, len = 2.3 + 1.1 * hash3(i, 6, 9, 77);
        const y1 = 4.15 - 0.2 * k;
        const pts = [
          { p: [cx + cs * R * 0.62, y1 + 0.15, sn * R * 0.62], rx: 0.3, rz: 0.12, col: l0 },
          { p: [cx + cs * R, y1 - 0.35, sn * R], rx: 0.34, rz: 0.11, col: l0 },
          { p: [cx + cs * (R + 0.12), y1 - len * 0.6, sn * (R + 0.12)], rx: 0.27, rz: 0.08, col: mix(l0, l1, 0.5) },
          { p: [cx + cs * (R + 0.05), y1 - len, sn * (R + 0.05)], rx: 0.05, rz: 0.02, col: l1 },
        ];
        c.S.sweep(lod ? [pts[0], pts[1], pts[3]] : pts, { seg: lod ? 3 : 4, ref: [cs, 0, sn], capEnd: null });
      }
    },
  },
};

// 묶음(kit)을 인스턴싱용 정의로. 가까이: 줄기 + 속 + 카드(잎 재질), 외곽선은 줄기만
function finishKit(c, reach) {
  const tg = c.T.empty ? null : c.T.build();
  const line = tg ? tg.clone() : null;
  const height = tg ? tg.boundingBox.max.y : 0;
  const sg = c.S === c.T || c.S.empty ? null : c.S.build();
  const geometry = joinLeaves([tg, sg], c.K, reach);
  return { geometry, line, height: Math.max(height, sg ? sg.boundingBox.max.y : 0) };
}

let _trees = null;
export function getTreeTypes() {
  if (_trees) return _trees;
  const T = {};
  for (const name in TREES) {
    const def = TREES[name];
    const hi = kit(false), lo = kit(true);
    def.build(hi);
    def.build(lo);
    const sway = def.sway || SWAY_TREE;
    const f = finishKit(hi, 0.9);
    const fl = finishKit(lo, 1.4);
    fl.line?.dispose();
    T[name] = {
      geometry: f.geometry, line: f.line, material: leafMaterial(sway),
      lod: fl.geometry, lodMaterial: leafMaterial(sway),
      sway, trunkRadius: def.trunkRadius, shade: def.shade, height: f.height + 0.4, outline: { thick: 0.026, fadeT: 1.2 },
    };
  }
  _trees = T;
  return T;
}

// ------------------------------------------------------------------ 바위·덤불
const ROCK = { c0: '#6c7282', c1: '#d2d3c8', moss: '#4f9460' };
function grassTuft(B, x, z, r, seed, n = 4) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + seed, d = r * (0.6 + 0.4 * hash3(i, 1, 2, seed | 0));
    blade(B, [x + Math.cos(a) * d * 0.4, 0.05, z + Math.sin(a) * d * 0.4], [Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5], 0.34 + 0.2 * hash3(i, 2, 2, seed | 0), 0.06, '#4f9a44', '#a6dc66', { bow: 0.15 });
  }
}
const ROCKS = [
  // 큰 바위 하나
  { radius: 1.05, build(B, lod) {
    rockBlob(B, { p: [0, 0.4, 0], r: 0.98, s: [1.22, 0.88, 1.02], detail: lod ? 0.5 : 2, seed: 61, cuts: 8, ...ROCK, mossAmt: 0.34 });
    rockBlob(B, { p: [0.92, 0.1, 0.5], r: 0.4, s: [1.1, 0.8, 1], detail: lod ? 0 : 0.5, seed: 62, cuts: 5, ...ROCK, moss: null });
    if (!lod) { grassTuft(B, -0.95, 0.75, 0.5, 1.3); grassTuft(B, 0.55, -1.0, 0.5, 4.1, 3); }
  } },
  // 넓적한 바위 무더기
  { radius: 0.85, build(B, lod) {
    rockBlob(B, { p: [0, 0.18, 0], r: 0.74, s: [1.3, 0.55, 1.0], detail: lod ? 0.5 : 1, seed: 63, cuts: 7, ...ROCK, mossAmt: 0.45 });
    rockBlob(B, { p: [0.78, 0.12, 0.3], r: 0.38, s: [1.0, 0.72, 1.0], detail: lod ? 0 : 0.5, seed: 64, cuts: 5, ...ROCK, moss: null });
    rockBlob(B, { p: [-0.5, 0.1, -0.62], r: 0.3, s: [1.2, 0.65, 0.9], detail: lod ? 0 : 0.5, seed: 65, cuts: 5, ...ROCK, moss: null });
    if (!lod) grassTuft(B, -0.7, 0.6, 0.45, 2.2);
  } },
  // 선 바위
  { radius: 0.65, build(B, lod) {
    rockBlob(B, { p: [0, 0.66, 0], r: 0.66, s: [0.88, 1.5, 0.78], detail: lod ? 0.5 : 2, seed: 66, cuts: 8, ...ROCK, mossAmt: 0.3, rot: 0.5 });
    rockBlob(B, { p: [0.5, 0.2, -0.22], r: 0.42, s: [1.0, 0.85, 1.0], detail: lod ? 0 : 0.5, seed: 67, cuts: 5, ...ROCK, moss: null });
    if (!lod) grassTuft(B, -0.55, 0.45, 0.4, 5.5, 3);
  } },
];
let _rocks = null;
export function getRockTypes() {
  if (_rocks) return _rocks;
  _rocks = ROCKS.map((def) => {
    const hi = new Builder(), lo = new Builder();
    def.build(hi, false);
    def.build(lo, true);
    return { geometry: hi.build(), lod: lo.build(), material: baseMaterial(), sway: null, radius: def.radius, outline: { thick: 0.024, fadeT: 2 } };
  });
  return _rocks;
}

let _bush = [];                                       // [여느 떨기, 별 떨기]
export function getBushType(star = false) {      // star: 미리내의 푸른 덤불. 별꽃이 핀다
  const id = star ? 1 : 0; if (_bush[id]) return _bush[id];
  const col = star ? { c0: '#4a7ea8', c1: '#8cc4d4', hi: '#e4fff8', dark: '#2c4880' } : { c0: '#2e8042', c1: '#76cc54', hi: '#ccf27e', dark: '#1c5a3c' };
  const blobs = [[0, 0.36, 0, 0.58, 0.8], [0.5, 0.26, 0.22, 0.4, 0.8], [-0.42, 0.24, -0.2, 0.38, 0.8], [0.05, 0.22, -0.46, 0.32, 0.8]];
  const o = { ...col, bend: 0.4, flat: 0.3, lump: 0.14, seed: 71, detail: 2, lodCards: 0, lodInner: 0, lodSize: 1.5, center: [0, -0.3, 0], cards: 1, inner: 0.5, shrink: 0.74, size: 0.62, cells: LEAF.small, skipBelow: -0.2, out: 0.03, jitter: 0.12 };
  const hi = kit(false), lo = kit(true);
  foliage(hi, blobs, o);
  foliage(lo, blobs, o);
  // 작은 꽃
  for (const [x, y, z] of [[0.2, 0.8, 0.3], [-0.3, 0.7, 0.2], [0.58, 0.54, 0.42], [-0.1, 0.76, -0.3], [0.3, 0.6, -0.47]]) oct(hi.S, star ? 0.075 : 0.06, star ? '#ffe9a0' : '#fff3b8', { pos: [x, y, z] });
  const f = finishKit(hi, 0.4);
  const fl = finishKit(lo, 0.6);
  fl.line?.dispose();
  _bush[id] = { geometry: f.geometry, line: null, material: leafMaterial(SWAY_BUSH), lod: fl.geometry, lodMaterial: leafMaterial(SWAY_BUSH), sway: SWAY_BUSH, outline: null };
  return _bush[id];
}

// ------------------------------------------------------------------ 채집 노드
// up(c)/down(c): c = kit — c.T 는 외곽선을 두르는 덩어리, c.S 는 얇은 잎 등(외곽선 없음), c.K 는 잎 카드
const DIRT = '#7a5438';
const ORE = { c0: '#565a66', c1: '#a4a8ae', moss: null };

function mound(B, r, h, c = DIRT) { B.orb(r, shade(c, -0.04), { pos: [0, 0, 0], scale: [1, h / r, 1], color2: shade(c, 0.07) }, 9, 5); }
function oreRock(B, seed) {
  rockBlob(B, { p: [0, 0.36, 0], r: 0.66, s: [1.25, 0.95, 1.08], detail: 2, seed, cuts: 7, ...ORE });
  rockBlob(B, { p: [-0.62, 0.17, 0.34], r: 0.36, s: [1.0, 0.82, 1.0], detail: 0.5, seed: seed + 1, cuts: 5, ...ORE });
}
function oreRubble(B, seed) {
  rockBlob(B, { p: [0.1, 0.14, 0], r: 0.34, s: [1.3, 0.7, 1.1], detail: 1, seed, cuts: 5, ...ORE });
  rockBlob(B, { p: [-0.42, 0.09, 0.25], r: 0.22, s: [1.1, 0.7, 1.0], detail: 0.5, seed: seed + 1, cuts: 5, ...ORE });
  rockBlob(B, { p: [0.4, 0.06, -0.3], r: 0.16, s: [1.1, 0.7, 1.0], detail: 0.5, seed: seed + 2, cuts: 4, ...ORE });
}
// 각진 결정(보석은 각져야 반짝여 보인다)
function crystals(B, list, c0, c1) {
  for (const [x, y, z, r, rx, rz, sy] of list) oct(B, r, c0, { pos: [x, y, z], rot: [rx, 0, rz], scale: [1, sy || 1.5, 1], color2: c1 });
}

const NODE_DEFS = {
  // 쑥: 은빛 도는 잎이 수북한 포기
  herb_ssuk: {
    glintY: 1.15, glint: '#eaffc8',
    up({ T, S }) {
      const c0 = '#5f9a5a', c1 = '#d6ecb8';
      ring(8, (a, i) => blade(S, [Math.cos(a) * 0.08, 0, Math.sin(a) * 0.08], [Math.cos(a) * 0.95, 0.9, Math.sin(a) * 0.95], 0.74 + (i % 3) * 0.1, 0.13, c0, c1, { bow: 0.3, thin: 0.3 }));
      ring(6, (a, i) => blade(S, [Math.cos(a + 0.5) * 0.04, 0.04, Math.sin(a + 0.5) * 0.04], [Math.cos(a + 0.5) * 0.4, 1, Math.sin(a + 0.5) * 0.4], 0.86 + (i % 2) * 0.12, 0.12, c0, c1, { bow: 0.12, thin: 0.3 }));
      T.orb(0.1, '#e4efcd', { pos: [0, 0.92, 0], scale: [1, 1.35, 1], color2: '#fbfdec' }, 7, 5);
      for (const [x, y, z] of [[0.09, 0.8, 0.05], [-0.08, 0.84, 0.04], [0.0, 0.78, -0.09]]) T.orb(0.06, '#f2f6dc', { pos: [x, y, z] }, 6, 4);
    },
    down({ S }) {
      ring(5, (a) => blade(S, [Math.cos(a) * 0.06, 0, Math.sin(a) * 0.06], [Math.cos(a), 0.7, Math.sin(a)], 0.24, 0.075, '#5f8a52', '#9ab884', { thin: 0.3 }));
    },
  },
  // 인삼: 붉은 열매와 다섯 갈래 잎, 흙 위로 드러난 뿌리
  herb_insam: {
    glintY: 1.3, glint: '#ffe9c0',
    up({ T, S }) {
      const st = '#5a9a3c', lf0 = '#3a8438', lf1 = '#86d058', root = '#f0d49c';
      mound(T, 0.42, 0.13);
      limb(T, [[0, 0.02, 0.05, 0.1], [0.01, 0.14, 0.04, 0.085], [0.02, 0.24, 0.03, 0.05]], { seg: 7, c0: root, c1: shade(root, 0.05), cap: 'round' });
      limb(T, [[0.02, 0.12, 0.05, 0.04], [0.14, 0.07, 0.1, 0.03], [0.24, 0.03, 0.16, 0.012]], { seg: 5, c0: root, c1: root });
      limb(T, [[0.0, 0.12, 0.05, 0.04], [-0.12, 0.07, 0.09, 0.028], [-0.22, 0.03, 0.13, 0.012]], { seg: 5, c0: root, c1: root });
      const stems = [[0.38, 0.72, 0.1], [-0.3, 0.66, 0.26], [-0.08, 0.76, -0.38]];
      for (const [x, y, z] of stems) {
        limb(S, [[0.02, 0.2, 0.03, 0.022], [x * 0.5, y * 0.7, z * 0.5, 0.019], [x, y, z, 0.015]], { seg: 4, c0: st, c1: st });
        ring(5, (a) => blade(S, [x, y, z], [Math.cos(a), 0.18, Math.sin(a)], 0.32, 0.085, lf0, lf1, { bow: 0.25, thin: 0.25 }));
      }
      limb(S, [[0.02, 0.2, 0.03, 0.02], [0.03, 0.6, 0.01, 0.017], [0.03, 1.0, 0.0, 0.014]], { seg: 4, c0: st, c1: st });
      T.orb(0.085, '#d42a20', { pos: [0.03, 1.06, 0], color2: '#ff6a48' }, 8, 6);
      for (const [x, y, z] of [[0.11, 1.0, 0.03], [-0.05, 0.99, 0.08], [0.0, 1.0, -0.09], [0.08, 1.02, -0.06]]) T.orb(0.05, '#e83a28', { pos: [x, y, z], color2: '#ff7a58' }, 6, 4);
    },
    down({ T, S }) {
      mound(T, 0.4, 0.11);
      T.orb(0.13, '#3a2418', { pos: [0, 0.1, 0.03], scale: [1, 0.25, 1] }, 8, 4);
      blade(S, [0.2, 0.08, -0.1], [1, 0.2, 0.4], 0.24, 0.07, '#5f8a44', '#96b868', { thin: 0.25 });
    },
  },
  // 영지: 그루터기에 층층이 난 붉은 버섯
  herb_yeongji: {
    glintY: 1.45, glint: '#ffd9a0',
    up(c) {
      this.down(c);
      const B = c.T;
      const caps = [[0.3, 0.6, 0.2, 0.37, 0.4], [-0.27, 0.88, 0.12, 0.31, 2.6], [0.14, 1.1, -0.06, 0.25, 5.0]];
      for (const [x, y, z, r, a] of caps) {
        const o = { pos: [x, y, z], rot: [0.14 * Math.sin(a), a, 0.14 * Math.cos(a)], scale: [1.25, 1, 0.92] };
        // 윤기 나는 갓(가장자리는 밝은 띠)
        B.lathe([[0, -0.03], [r * 0.9, -0.025], [r, 0.0], [r * 0.96, 0.03], [r * 0.7, 0.075], [r * 0.35, 0.105], [0, 0.115]], 10, '#a82c1c', o);
        B.lathe([[r * 0.93, -0.03], [r * 1.02, 0.0], [r * 0.97, 0.03]], 10, '#f6dfa8', o);
        B.orb(r * 0.32, '#d8643a', { ...o, pos: [x, y + 0.085, z], scale: [1.3, 0.3, 1] }, 8, 4);
      }
    },
    down({ T, S }) {
      limb(T, [[0, -0.05, 0, 0.36], [0.0, 0.25, 0, 0.28], [0.03, 0.7, 0.02, 0.25], [0.05, 1.0, 0.04, 0.23]], { seg: 9, c0: '#463428', c1: '#7a6048', streak: '#2e221c', cap: 'flat', seed: 4 });
      T.lathe([[0.215, -0.02], [0.2, 0], [0, 0]], 9, '#c8a878', { pos: [0.05, 1.012, 0.04] });
      S.lathe([[0.09, 0], [0, 0]], 9, '#a88860', { pos: [0.05, 1.016, 0.04] });
      canopy(S, [[0.16, 0.18, 0.24, 0.22, 0.6]], { c0: '#4f8a46', c1: '#96c860', bend: 0.3, flat: 0.4, seed: 84, detail: 0.5 });
      canopy(S, [[-0.24, 0.1, 0.14, 0.16, 0.6]], { c0: '#4f8a46', c1: '#96c860', bend: 0.3, flat: 0.4, seed: 85, detail: 0.5 });
      limb(T, [[0.2, 0.1, -0.15, 0.1], [0.42, 0.02, -0.3, 0.06], [0.6, -0.05, -0.4, 0.03]], { seg: 5, c0: '#463428', c1: '#463428' });
      limb(T, [[-0.2, 0.1, 0.12, 0.1], [-0.44, 0.02, 0.26, 0.06], [-0.6, -0.05, 0.34, 0.03]], { seg: 5, c0: '#463428', c1: '#463428' });
    },
  },
  // 설삼: 눈을 비집고 나온 흰 뿌리와 서리 앉은 푸른 잎, 얼음 같은 열매
  herb_seolsam: {
    glintY: 1.3, glint: '#d8f2ff',
    up({ T, S }) {
      const st = '#6aa79a', lf0 = '#3f8f8a', lf1 = '#c4f0e6', root = '#fdf6e8';
      mound(T, 0.46, 0.17, '#e4eef8');
      limb(T, [[0, 0.02, 0.05, 0.13], [0.01, 0.2, 0.04, 0.115], [0.02, 0.33, 0.03, 0.06]], { seg: 7, c0: root, c1: '#e8dcc4', cap: 'round' });
      for (const [x, z] of [[0.27, 0.17], [-0.25, 0.15], [0.05, -0.29]]) limb(T, [[0.01, 0.18, 0.04, 0.05], [x * 0.6, 0.13, z * 0.7, 0.035], [x, 0.07, z, 0.012]], { seg: 5, c0: root, c1: '#efe4cc' });
      for (const [x, y, z] of [[0.36, 0.76, 0.12], [-0.3, 0.72, 0.24], [-0.04, 0.82, -0.36]]) {
        limb(S, [[0.02, 0.28, 0.03, 0.022], [x * 0.5, y * 0.74, z * 0.5, 0.019], [x, y, z, 0.015]], { seg: 4, c0: st, c1: st });
        ring(5, (a) => blade(S, [x, y, z], [Math.cos(a), 0.22, Math.sin(a)], 0.31, 0.09, lf0, lf1, { bow: 0.25, thin: 0.25 }));
      }
      limb(S, [[0.02, 0.28, 0.03, 0.02], [0.03, 0.7, 0.01, 0.017], [0.03, 1.02, 0, 0.014]], { seg: 4, c0: st, c1: st });
      oct(T, 0.1, '#7ac8f0', { pos: [0.03, 1.12, 0], scale: [1, 1.25, 1], color2: '#f2fcff' });
      for (const [x, y, z] of [[0.12, 1.02, 0.03], [-0.06, 1.0, 0.09], [0.0, 1.02, -0.1]]) oct(T, 0.06, '#8fd4f4', { pos: [x, y, z], color2: '#ffffff' });
    },
    down({ T, S }) {
      mound(T, 0.42, 0.13, '#e4eef8');
      T.orb(0.14, '#5a4638', { pos: [0, 0.12, 0.03], scale: [1, 0.25, 1] }, 8, 4);
      blade(S, [0.2, 0.09, -0.1], [1, 0.2, 0.4], 0.24, 0.07, '#5a948e', '#b4dcd4', { thin: 0.25 });
    },
  },
  // 붉은 수수: 한데 묶인 키 큰 수수 세 대. 베고 나면 그루터기만 남는다
  herb_susu: {
    glintY: 2.1, glint: '#ffd0a0',
    up({ T, S }) {
      mound(T, 0.42, 0.12, '#8a5238');
      for (const [x, z, h, lx, lz] of [[0.02, 0.02, 2.0, 0.12, 0.05], [-0.22, 0.1, 1.72, -0.24, 0.08], [0.2, -0.14, 1.6, 0.26, -0.12]]) {
        limb(S, [[x, 0.02, z, 0.036], [x + lx * 0.4, h * 0.5, z + lz * 0.4, 0.03], [x + lx, h, z + lz, 0.02]], { seg: 6, c0: '#8a9040', c1: '#c9b85e' });
        for (const [q, a] of [[0.25, 0.4], [0.42, 3.3], [0.58, 1.9], [0.74, 5.0]]) blade(S, [x + lx * q, h * q, z + lz * q], [Math.cos(a), 0.62, Math.sin(a)], 0.62, 0.05, '#6f8c3c', '#c4cc6a', { bow: 0.5, thin: 0.2 });
        // 이삭: 알알이 뭉친 붉은 낟알
        for (let i = 0; i < 15; i++) { const v = i / 14, a = i * 2.399, r = 0.085 * Math.sin((0.16 + v * 0.8) * Math.PI); T.orb(0.05, i % 3 ? '#a8261a' : '#7e1a16', { pos: [x + lx * (1 + v * 0.3) + Math.cos(a) * r, h - 0.02 + v * 0.42, z + lz * (1 + v * 0.3) + Math.sin(a) * r], color2: '#e0583a' }, 6, 5); }
      }
      T.add(new THREE.TorusGeometry(0.2, 0.03, 6, 16), '#e2c272', { pos: [0.02, 0.62, 0], rot: [Math.PI / 2, 0, 0], scale: [1.1, 0.9, 1] });
    },
    down({ T, S }) {
      mound(T, 0.4, 0.1, '#8a5238');
      for (const [x, z, h] of [[0.02, 0.02, 0.32], [-0.2, 0.1, 0.24], [0.18, -0.13, 0.27]]) limb(S, [[x, 0.02, z, 0.036], [x * 1.1, h, z * 1.1, 0.034]], { seg: 6, c0: '#8a9040', c1: '#c9b85e', cap: 'flat' });
      blade(S, [0.25, 0.06, 0.2], [1, 0.12, 0.6], 0.5, 0.05, '#8c8a40', '#c8b860', { thin: 0.2 }); blade(S, [-0.2, 0.06, -0.15], [-1, 0.1, 0.2], 0.45, 0.05, '#8c8a40', '#c8b860', { thin: 0.2 });
    },
  },
  // 얼음 수정: 눈 덮인 바위에서 솟은 맑고 푸른 결정
  ore_ice: {
    glintY: 1.6, glint: '#dff6ff',
    up({ T }) {
      oreRock(T, 99);
      for (const [x, y, z, r, h, rx, rz] of [[0.08, 0.6, 0.08, 0.19, 0.78, 0.08, 0.04], [0.44, 0.52, 0.22, 0.14, 0.52, 0.45, -0.55], [-0.3, 0.6, 0.02, 0.15, 0.6, -0.25, 0.42], [0.02, 0.5, 0.5, 0.11, 0.42, 0.85, 0], [0.3, 0.56, -0.32, 0.12, 0.46, -0.6, -0.3], [-0.66, 0.28, 0.36, 0.09, 0.3, 0.5, 0.6]]) {
        const g = new THREE.CylinderGeometry(r * 0.72, r, h, 6); g.translate(0, h / 2, 0); T.add(g, '#4a9ad4', { rot: [rx, 0, rz], pos: [x, y, z], color2: '#c8f0ff', flat: true });
        const t = new THREE.ConeGeometry(r * 0.72, r * 1.3, 6); t.translate(0, h + r * 0.65, 0); T.add(t, '#c8f0ff', { rot: [rx, 0, rz], pos: [x, y, z], color2: '#ffffff', flat: true });
      }
      T.orb(0.42, '#f2f8ff', { pos: [0.28, 0.72, -0.2], scale: [1.3, 0.3, 1] }, 8, 5); T.orb(0.26, '#f2f8ff', { pos: [-0.62, 0.36, 0.3], scale: [1.2, 0.35, 1] }, 7, 5);
    },
    down({ T }) { oreRubble(T, 99); crystals(T, [[0.3, 0.16, 0.3, 0.08, 0.6, 0.4], [-0.2, 0.14, -0.3, 0.07, 0.2, 1]], '#5aa8dc', '#dff6ff'); },
  },
  // 철광맥: 검푸른 쇳덩이와 녹
  ore_iron: {
    glintY: 1.3, glint: '#dfe8ff',
    up({ T }) {
      oreRock(T, 91);
      crystals(T, [[0.32, 0.78, 0.2, 0.2, 0.3, -0.4], [-0.2, 0.9, -0.05, 0.24, -0.2, 0.3], [0.05, 0.62, 0.62, 0.17, 0.9, 0.1], [0.72, 0.45, -0.1, 0.18, 0.2, -1.0], [-0.66, 0.46, 0.4, 0.14, 0.4, 0.7], [0.2, 0.86, -0.38, 0.15, -0.7, -0.2]], '#3a4660', '#a8b8dc');
      for (const [x, y, z] of [[0.5, 0.62, 0.42], [-0.42, 0.72, 0.3], [0.0, 0.98, 0.1]]) oct(T, 0.09, '#c0642c', { pos: [x, y, z], scale: [1.2, 0.7, 1.2] });
    },
    down({ T }) { oreRubble(T, 91); },
  },
  // 구리 광맥: 주황 구리와 청록 녹청
  ore_copper: {
    glintY: 1.3, glint: '#ffe2c0',
    up({ T }) {
      oreRock(T, 94);
      crystals(T, [[0.3, 0.8, 0.22, 0.2, 0.3, -0.4, 1.2], [-0.22, 0.9, -0.02, 0.23, -0.2, 0.3, 1.2], [0.08, 0.6, 0.62, 0.18, 0.9, 0.1, 1.2], [0.72, 0.46, -0.1, 0.17, 0.2, -1.0, 1.2], [0.18, 0.88, -0.38, 0.15, -0.7, -0.2, 1.2]], '#c45e20', '#ffb060');
      for (const [x, y, z] of [[0.52, 0.6, 0.42], [-0.44, 0.7, 0.3], [-0.66, 0.44, 0.42], [0.0, 1.0, 0.12]]) oct(T, 0.1, '#38b09a', { pos: [x, y, z], scale: [1.2, 0.7, 1.2], color2: '#86e6d0' });
    },
    down({ T }) { oreRubble(T, 94); },
  },
  // 옥 광맥: 위로 솟은 옥 결정
  ore_jade: {
    glintY: 1.5, glint: '#c8ffe0',
    up({ T }) {
      oreRock(T, 97);
      const spikes = [[0.1, 0.7, 0.1, 0.15, 0.62, 0.1, 0.05], [0.42, 0.62, 0.25, 0.11, 0.44, 0.5, -0.5], [-0.28, 0.68, 0.0, 0.12, 0.5, -0.3, 0.45], [0.0, 0.6, 0.5, 0.09, 0.36, 0.8, 0.0], [0.3, 0.66, -0.3, 0.1, 0.4, -0.6, -0.3], [-0.64, 0.34, 0.36, 0.08, 0.3, 0.2, 0.6]];
      for (const [x, y, z, r, h, rx, rz] of spikes) {
        const g = new THREE.CylinderGeometry(r * 0.25, r, h, 5);
        g.translate(0, h / 2, 0);
        T.add(g, '#18a468', { rot: [rx, 0, rz], pos: [x, y, z], color2: '#b4ffd8', flat: true });
      }
    },
    down({ T }) { oreRubble(T, 97); },
  },
  // 별옥 광맥: 떨어진 별이 박혀 식은 바위. 별 모양 옥이 삐죽이 솟고, 갈라진 틈으로 푸른빛이 샌다
  ore_star: {
    glintY: 1.7, glint: '#bfe0ff',
    up({ T }) {
      const N = { c0: '#2b2c5a', c1: '#5d62a8', c2: '#3c3e78' };
      rockBlob(T, { p: [0, 0.34, 0], r: 0.68, s: [1.22, 0.9, 1.08], detail: 2, seed: 131, cuts: 7, ...N }); rockBlob(T, { p: [-0.64, 0.16, 0.32], r: 0.34, s: [1, 0.8, 1], detail: 0.5, seed: 132, cuts: 5, ...N });
      const spike = (x, y, z, r, h, rx, rz, c0 = '#4f86f0', c1 = '#e4f4ff') => { const g = new THREE.CylinderGeometry(r * 0.7, r * 0.86, h, 5); g.translate(0, h / 2, 0); T.add(g, c0, { rot: [rx, 0, rz], pos: [x, y, z], color2: c1, flat: true }); const t = new THREE.ConeGeometry(r * 0.7, r * 1.9, 5); t.translate(0, h + r * 0.95, 0); T.add(t, c1, { rot: [rx, 0, rz], pos: [x, y, z], color2: '#ffffff', flat: true }); };
      // 다섯 갈래로 벌어진 별옥 하나와 곁의 작은 별옥들
      for (let i = 0; i < 5; i++) { const a = -1.15 + i * 0.575; spike(0.08, 0.7, 0.04, 0.13 - Math.abs(i - 2) * 0.012, 0.52 - Math.abs(i - 2) * 0.09, 0.12, -a); }
      for (const q of [[0.52, 0.5, 0.3, 0.09, 0.26, 0.6, -0.8], [0.4, 0.46, 0.44, 0.07, 0.2, 1.05, -0.25], [-0.42, 0.55, 0.3, 0.08, 0.24, 0.6, 0.6], [0.3, 0.5, -0.46, 0.08, 0.24, -0.8, -0.3], [-0.72, 0.3, 0.42, 0.06, 0.16, 0.5, 0.5]]) spike(...q);
      for (const [x, y, z] of [[0.62, 0.3, 0.5], [-0.24, 0.4, 0.66], [0.2, 0.26, 0.74], [-0.9, 0.12, 0.5]]) oct(T, 0.075, '#ffe08a', { pos: [x, y, z], scale: [1, 1.3, 1], rot: [0.4, x * 4, 0.3], color2: '#fffbe0' });
    },
    down({ T }) { const N = { c0: '#2b2c5a', c1: '#5d62a8' }; rockBlob(T, { p: [0.1, 0.13, 0], r: 0.34, s: [1.3, 0.7, 1.1], detail: 1, seed: 131, cuts: 5, ...N }); rockBlob(T, { p: [-0.42, 0.09, 0.25], r: 0.22, s: [1.1, 0.7, 1], detail: 0.5, seed: 133, cuts: 5, ...N }); crystals(T, [[0.32, 0.16, 0.3, 0.07, 0.6, 0.4], [-0.2, 0.14, -0.3, 0.06, 0.2, 1]], '#4f86f0', '#e4f4ff'); },
  },
  // 별꽃: 다섯모 꽃잎이 밤에 벌어진다. 대는 은빛, 꽃 속에 노란 별가루
  herb_star: {
    glintY: 1.25, glint: '#fff2b0',
    up({ T, S }) {
      const st = '#6f86b8', lf = ['#4f6cae', '#b8ccf4'];
      ring(6, (a, i) => blade(S, [Math.cos(a) * 0.06, 0, Math.sin(a) * 0.06], [Math.cos(a), 0.62, Math.sin(a)], 0.5 + (i % 2) * 0.12, 0.11, ...lf, { bow: 0.4, thin: 0.3 }));
      [[0.02, 1.02, 0.02, 0.27, 0.25, 0], [0.4, 0.78, 0.16, 0.21, 0.5, 1.2], [-0.36, 0.72, 0.24, 0.2, 0.55, -1.0], [-0.1, 0.66, -0.38, 0.19, 0.6, 3.4], [0.3, 0.54, -0.3, 0.14, 0.7, 2.4]].forEach(([x, y, z, r, tilt, yaw], k) => {
        limb(S, [[x * 0.1, 0, z * 0.1, 0.024], [x * 0.55, y * 0.6, z * 0.55, 0.019], [x, y, z, 0.013]], { seg: 4, c0: st, c1: '#a9bce4' });
        const nx = Math.sin(yaw) * Math.sin(tilt), nz = Math.cos(yaw) * Math.sin(tilt), ny = Math.cos(tilt), c = [['#ffffff', '#ffe9a0'], ['#e8e2ff', '#c8b4ff'], ['#ffffff', '#bfe0ff']][k % 3];
        ring(5, (a) => { const u = Math.cos(a), v = Math.sin(a), ex = [Math.cos(yaw), 0, -Math.sin(yaw)], ey = [nz * ex[1] - ny * ex[2], nx * ex[2] - nz * ex[0], ny * ex[0] - nx * ex[1]], d = [0, 1, 2].map((q) => ex[q] * u - ey[q] * v + [nx, ny, nz][q] * 0.28); blade(T, [x, y, z], d, r, r * 0.52, c[1], c[0], { bow: 0.12, thin: 0.15 }); });
        T.orb(r * 0.2, '#ffc93a', { pos: [x + nx * 0.02, y + ny * 0.03, z + nz * 0.02], color2: '#fff2a0' }, 7, 5);
      });
    },
    down({ S }) { ring(6, (a) => blade(S, [Math.cos(a) * 0.05, 0, Math.sin(a) * 0.05], [Math.cos(a), 0.4, Math.sin(a)], 0.3, 0.09, '#4f6cae', '#9fb2dc', { thin: 0.3 })); limb(S, [[0, 0, 0, 0.022], [0.02, 0.2, 0, 0.018]], { seg: 4, c0: '#6f86b8', c1: '#a9bce4', cap: 'flat' }); },
  },
  // 은사시나무(벌목용): 금줄을 두른 가는 은빛 나무
  wood_silver: {
    glintY: 3.6, glint: '#f0f2ff',
    up(c) {
      const B = c.T, b0 = '#8f94bc', b1 = '#eceefc';
      limb(B, [[0, -0.1, 0, 0.23], [-0.02, 0.35, 0.01, 0.155], [-0.08, 1.4, 0.03, 0.125], [0.03, 2.4, 0, 0.09], [0.06, 3.2, -0.02, 0.05]], { seg: 7, c0: b0, c1: b1, streak: '#5f6494', cap: null, seed: 33 });
      limb(B, [[-0.04, 1.8, 0.02, 0.055], [0.42, 2.4, 0.2, 0.036], [0.66, 2.7, 0.3, 0.02]], { seg: 4, c0: b1, c1: b1, cap: null }); limb(B, [[0, 2.05, 0, 0.05], [-0.44, 2.6, -0.18, 0.032], [-0.68, 2.86, -0.28, 0.018]], { seg: 4, c0: b1, c1: b1, cap: null });
      B.lathe([[0.16, -0.04], [0.195, 0], [0.16, 0.04]], 8, '#e6ca7c', { pos: [-0.05, 0.95, 0.02] }); B.box(0.05, 0.2, 0.015, '#fbf7ea', { pos: [-0.02, 0.82, 0.19] }); B.box(0.05, 0.16, 0.015, '#fbf7ea', { pos: [-0.16, 0.84, 0.16] });
      foliage(c, [[0.06, 3.1, 0, 0.92, 0.95], [0.66, 2.62, 0.3, 0.66, 0.85], [-0.68, 2.78, -0.28, 0.66, 0.85], [0.05, 3.85, 0, 0.6, 0.95]], { c0: '#8a8fd6', c1: '#cdd2f8', hi: '#ffffff', dark: '#5a5cae', core: '#7c80c8', bend: 0.48, flat: 0.14, lump: 0.12, seed: 173, detail: 2, hiAmt: 0.9, cards: 2.6, inner: 1, size: 0.8, cells: LEAF.round, jitter: 0.3 });
      for (const [x, y, z] of [[0.72, 1.98, 0.36], [-0.78, 2.1, -0.34], [-0.1, 2.0, 0.62]]) { B.tube([x * 0.95, y + 0.34, z * 0.95], [x, y + 0.08, z], 0.007, 0.007, 3, '#d8dcf4'); oct(B, 0.085, '#ffd76a', { pos: [x, y, z], scale: [1, 1.3, 1], color2: '#fff6d0' }); }
    },
    down({ T, S }) { limb(T, [[0, -0.1, 0, 0.24], [0, 0.12, 0, 0.17], [0, 0.32, 0, 0.155]], { seg: 8, c0: '#8f94bc', c1: '#d8dcf4', streak: '#5f6494', cap: 'flat' }); T.lathe([[0.15, -0.015], [0.135, 0], [0, 0]], 8, '#f4ecdc', { pos: [0, 0.332, 0] }); S.lathe([[0.07, 0], [0, 0]], 8, '#c9bcd8', { pos: [0, 0.336, 0] }); for (const [x, z, r] of [[0.36, 0.2, 0.5], [-0.32, 0.26, 2.0], [0.1, -0.4, 4.0]]) T.box(0.13, 0.03, 0.06, '#f4ecdc', { pos: [x, 0.02, z], rot: [0, r, 0.1] }); },
  },
  // 보물 궤짝: 쇠띠를 두른 나무 궤 → 뚜껑이 열린 빈 궤
  chest: {
    glintY: 1.25, glint: '#ffe27a',
    box(T, open) {
      const w0 = '#7a4326', w1 = '#a8643a', iron = '#5a4a3a', gold = '#ffcf4a';
      T.box(1.02, 0.5, 0.64, w0, { pos: [0, 0.29, 0], color2: w1 });
      for (const x of [-0.36, 0.36]) T.box(0.1, 0.54, 0.69, iron, { pos: [x, 0.29, 0], color2: gold });
      T.box(1.08, 0.07, 0.7, iron, { pos: [0, 0.05, 0] });
      T.box(1.08, 0.06, 0.7, iron, { pos: [0, 0.54, 0], color2: gold });
      for (const x of [-0.42, 0.42]) for (const z of [-0.24, 0.24]) T.box(0.14, 0.08, 0.14, '#4a2a18', { pos: [x, 0, z] });
      const o = open ? { rot: [-1.25, 0, 0], pos: [0, 0.76, -0.46] } : { pos: [0, 0.68, 0] };
      T.box(1.06, 0.22, 0.68, w0, { ...o, color2: w1 });
      if (!open) {
        for (const x of [-0.36, 0.36]) T.box(0.1, 0.26, 0.73, iron, { pos: [x, 0.68, 0], color2: gold });
        T.box(0.22, 0.24, 0.06, gold, { pos: [0, 0.54, 0.35], color2: '#fff0b0' });
        T.box(0.05, 0.09, 0.03, '#2a1a10', { pos: [0, 0.52, 0.385] });
      } else {
        T.box(0.86, 0.04, 0.48, '#2e1a10', { pos: [0, 0.55, 0] });
        for (const [x, z] of [[-0.2, 0.1], [0.24, -0.06]]) T.cyl(0.05, 0.05, 0.02, 8, gold, { pos: [x, 0.58, z] });
      }
    },
    up({ T }) { this.box(T, false); },
    down({ T }) { this.box(T, true); },
  },
  // 소나무(벌목용): 새끼줄을 두른 어린 소나무 → 그루터기
  wood_pine: {
    glintY: 3.7, glint: '#f4ffd0',
    up(c) {
      const B = c.T;
      const b0 = '#7a4430', b1 = '#c87a50';
      const col = { c0: '#1f6248', c1: '#52aa64', hi: '#a6de8a', dark: '#124440' };
      limb(B, [[0, -0.1, 0, 0.26], [0.02, 0.3, 0, 0.19], [0.12, 1.5, 0.04, 0.15], [0.02, 2.5, -0.02, 0.1], [-0.05, 3.0, -0.05, 0.06]], { seg: 7, c0: b0, c1: b1, streak: '#4a2a22', cap: null, seed: 3 });
      limb(B, [[0.1, 1.8, 0.03, 0.06], [0.55, 2.2, 0.2, 0.04], [0.8, 2.4, 0.28, 0.025]], { seg: 4, c0: b1, c1: b1, cap: null });
      limb(B, [[0.06, 2.2, 0, 0.055], [-0.45, 2.5, -0.2, 0.035], [-0.72, 2.66, -0.3, 0.02]], { seg: 4, c0: b1, c1: b1, cap: null });
      // 금줄과 흰 종이
      B.lathe([[0.2, -0.04], [0.235, 0], [0.2, 0.04]], 8, '#e6ca7c', { pos: [0.07, 0.95, 0.02] });
      B.box(0.05, 0.2, 0.015, '#fbf7ea', { pos: [0.1, 0.82, 0.23] });
      B.box(0.05, 0.16, 0.015, '#fbf7ea', { pos: [-0.07, 0.84, 0.22] });
      pinePad(c, -0.05, 3.12, 0, 0.98, 101, col);
      pinePad(c, 0.82, 2.42, 0.28, 0.72, 102, col, 2);
      pinePad(c, -0.76, 2.68, -0.32, 0.68, 103, col, 2);
    },
    down({ T, S }) {
      limb(T, [[0, -0.1, 0, 0.28], [0, 0.12, 0, 0.21], [0, 0.34, 0, 0.19]], { seg: 8, c0: '#6e3e2c', c1: '#8a5038', streak: '#4a2a22', cap: 'flat' });
      T.lathe([[0.18, -0.015], [0.165, 0], [0, 0]], 8, '#ecd09c', { pos: [0, 0.352, 0] });
      S.lathe([[0.08, 0], [0, 0]], 8, '#cfa878', { pos: [0, 0.356, 0] });
      for (const [x, z, r] of [[0.4, 0.2, 0.5], [-0.35, 0.3, 2.0], [0.1, -0.42, 4.0]]) T.box(0.14, 0.03, 0.07, '#ecd09c', { pos: [x, 0.02, z], rot: [0, r, 0.1] });
    },
  },
  // 자작나무(벌목용): 새끼줄을 두른 가는 자작 → 흰 그루터기
  wood_birch: {
    glintY: 4.1, glint: '#fff6c8',
    up(c) {
      const B = c.T, b0 = '#cdc9c2', b1 = '#fbf8f0', dk = '#3a3436';
      limb(B, [[0, -0.1, 0, 0.22], [0.02, 0.4, 0, 0.155], [0.08, 1.7, 0.03, 0.13], [0.0, 2.9, 0, 0.08], [-0.04, 3.7, -0.03, 0.04]], { seg: 7, c0: b0, c1: b1, streak: '#a9a39c', cap: null, seed: 5 });
      for (let i = 0; i < 10; i++) { const y = 0.35 + i * 0.27, a = i * 2.35, r = 0.155 - 0.02 * y; B.box(0.1 + (i % 3) * 0.03, i % 3 ? 0.03 : 0.065, 0.03, dk, { pos: [0.05 + Math.sin(a) * r, y, 0.01 + Math.cos(a) * r], rot: [0, a, 0] }); }
      limb(B, [[0.05, 2.0, 0.02, 0.045], [0.5, 2.5, 0.2, 0.03], [0.75, 2.85, 0.3, 0.014]], { seg: 4, c0: b1, c1: b1, cap: null });
      limb(B, [[0.03, 2.3, 0, 0.04], [-0.42, 2.8, -0.2, 0.026], [-0.66, 3.1, -0.3, 0.014]], { seg: 4, c0: b1, c1: b1, cap: null });
      B.lathe([[0.17, -0.04], [0.205, 0], [0.17, 0.04]], 8, '#e6ca7c', { pos: [0.05, 1.0, 0.02] });
      B.box(0.05, 0.2, 0.015, '#c4402f', { pos: [0.08, 0.87, 0.2] }); B.box(0.05, 0.16, 0.015, '#fbf7ea', { pos: [-0.07, 0.89, 0.19] });
      foliage(c, [[-0.02, 3.6, 0, 0.72, 0.9], [0.68, 2.95, 0.28, 0.5, 0.85], [-0.62, 3.15, -0.28, 0.5, 0.85], [0.05, 3.1, 0.5, 0.44, 0.85]], { c0: '#b98a2a', c1: '#efc548', hi: '#fff2a4', dark: '#8a5f20', core: '#a87c28', bend: 0.45, flat: 0.12, lump: 0.12, seed: 75, detail: 3, cards: 2, inner: 1, size: 0.74, cells: LEAF.round, jitter: 0.3 });
    },
    down({ T, S }) {
      limb(T, [[0, -0.1, 0, 0.23], [0, 0.12, 0, 0.17], [0, 0.34, 0, 0.155]], { seg: 8, c0: '#cdc9c2', c1: '#fbf8f0', streak: '#6a6260', cap: 'flat' });
      T.lathe([[0.145, -0.015], [0.13, 0], [0, 0]], 8, '#f4e0b4', { pos: [0, 0.352, 0] });
      S.lathe([[0.065, 0], [0, 0]], 8, '#d8b984', { pos: [0, 0.356, 0] });
      for (const [x, z, r] of [[0.36, 0.2, 0.5], [-0.33, 0.28, 2.0], [0.1, -0.4, 4.0]]) T.box(0.14, 0.03, 0.07, '#f4ead0', { pos: [x, 0.02, z], rot: [0, r, 0.1] });
    },
  },
  // 대나무(벌목용): 다섯 줄기 → 잘린 밑동
  wood_bamboo: {
    glintY: 3.6, glint: '#e8ffd0',
    stalks: [[0, 0, 3.3, 0.2, 0.1], [0.3, 0.16, 2.8, -0.15, 0.25], [-0.26, 0.2, 3.0, -0.25, -0.1], [0.14, -0.3, 2.5, 0.2, -0.25], [-0.2, -0.22, 2.2, -0.1, -0.3]],
    up({ T, S }) {
      const s0 = '#4f9440', s1 = '#b0d870', sN = '#3c7a38', l0 = '#3f8a3c', l1 = '#9ad860';
      this.stalks.forEach(([x, z, h, lx, lz], si) => {
        const at = (t) => [x + lx * t * t, h * t, z + lz * t * t];
        const rings = [];
        for (let i = 0; i < 7; i++) { const t = i / 6; rings.push({ p: at(t), r: 0.068 * (1 - 0.55 * t), col: i % 2 ? mix(s0, s1, t) : mix(sN, s1, t * 0.8) }); }
        rings[0].p[1] = -0.1;
        T.sweep(rings, { seg: 5, capEnd: null });
        [0.6, 0.78, 0.95].forEach((t, ni) => {
          const p = at(t), a0 = si * 1.9 + ni * 2.4;
          for (let k = 0; k < 3; k++) { const a = a0 + (k / 3) * TAU; blade(S, p, [Math.cos(a), 0.4 - 0.1 * k, Math.sin(a)], 0.8 - 0.2 * t + 0.1 * k, 0.11, l0, l1, { bow: 0.35, thin: 0.3 }); }
        });
        const top = at(1);
        for (let k = 0; k < 3; k++) { const a = si * 2.1 + (k / 3) * TAU; blade(S, top, [Math.cos(a) * 0.7, 0.75, Math.sin(a) * 0.7], 0.7, 0.1, l0, l1, { bow: 0.45, thin: 0.3 }); }
      });
    },
    down({ T }) {
      for (const [x, z, h] of this.stalks) {
        const hh = 0.18 + (h - 2.2) * 0.25;
        const g = new THREE.CylinderGeometry(0.06, 0.068, hh, 6);
        g.translate(0, hh / 2, 0);
        T.add(g, '#4f9440', { pos: [x, 0, z], color2: '#a8d070' });
        T.cyl(0.05, 0.05, 0.012, 6, '#eef6c0', { pos: [x, hh + 0.004, z] });
      }
    },
  },
};

// 조개: 물 밑 모래에 반쯤 묻혀 입을 벌린 큰 조개. 주우면 모래 구덩이만 남는다
NODE_DEFS.shell = {
  glintY: 0.62, glint: '#dffaff',
  up({ T, S }) {
    T.orb(0.62, '#b9a67c', { pos: [0, -0.02, 0], scale: [1.15, 0.24, 1], color2: '#dccaa0' }, 12, 5);
    const fan = (y, tilt, c0, c1) => {      // 부챗살 조가비 한 짝
      const N = 13, g = new THREE.BufferGeometry(), P = [], I = [];
      for (let j = 0; j <= 5; j++) for (let i = 0; i <= N * 2; i++) { const a = -1.25 + (i / (N * 2)) * 2.5, r = (j / 5) * 0.46 * (1 + 0.05 * (i % 2 ? 1 : -1) * (j / 5)); P.push(Math.sin(a) * r, Math.sin((j / 5) * Math.PI * 0.62) * 0.17 + (i % 2 ? 0.018 : 0) * (j / 5), Math.cos(a) * r - 0.2); }
      for (let j = 0; j < 5; j++) for (let i = 0; i < N * 2; i++) { const a = j * (N * 2 + 1) + i, b = a + N * 2 + 1; I.push(a, b, a + 1, b, b + 1, a + 1, a + 1, b, a, a + 1, b + 1, b); }
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
      T.add(g, c0, { pos: [0, y, 0], rot: [tilt, 0, 0], color2: c1, axis: 2 });
    };
    fan(0.12, 0.04, '#d98a6a', '#fbe6d0'); fan(0.17, -0.62, '#e39a78', '#fff0de');
    T.orb(0.085, '#fffaf2', { pos: [0, 0.21, 0.1] }, 9, 7);
    for (const [x, z, h] of [[0.52, -0.2, 0.7], [-0.5, 0.16, 0.55], [-0.42, -0.32, 0.8]]) blade(S, [x, 0, z], [x * 0.25, 1, z * 0.25], h, 0.07, '#2f7a58', '#8fd08a', { bow: 0.12, thin: 0.3 });
  },
  down({ T }) { T.orb(0.55, '#a8956c', { pos: [0, -0.03, 0], scale: [1.1, 0.2, 1], color2: '#cbb98e' }, 12, 5); T.orb(0.3, '#8d7a56', { pos: [0, 0.05, 0], scale: [1.1, 0.16, 1] }, 10, 4); },
};

const _nodeCache = new Map();
let _glintGeo = null;
function nodeProto(type) {
  let p = _nodeCache.get(type);
  if (p) return p;
  const def = NODE_DEFS[type] || NODE_DEFS.herb_ssuk;
  const U = kit(false), D = kit(false);
  def.up(U);
  def.down(D);
  if (!_glintGeo) {
    const G = new Builder();
    oct(G, 0.11, '#ffffff', { scale: [0.45, 1.6, 0.45] });
    oct(G, 0.11, '#ffffff', { scale: [1.3, 0.4, 0.4] });
    _glintGeo = G.build();
  }
  p = { up: finishKit(U, 0.6), down: finishKit(D, 0.2), glintY: def.glintY, glint: new THREE.Color(def.glint) };
  _nodeCache.set(type, p);
  return p;
}

export function createNode(nodeType) {
  const p = nodeProto(nodeType);
  const group = new THREE.Group();
  const line = propOutline({ thick: 0.016, sway: SWAY_TREE, fadeT: 1 });
  const mk = (part) => {
    const m = new THREE.Mesh(part.geometry, leafMaterial(SWAY_TREE));
    m.castShadow = true;
    if (part.line) {
      const o = new THREE.Mesh(outlineGeometry(part.line), line);
      o.name = 'outline';
      o.userData.outline = true;
      o.matrixAutoUpdate = false;
      m.add(o);
    }
    return m;
  };
  const up = mk(p.up), down = mk(p.down);
  down.visible = false;
  // 반짝임 표식(채집 가능할 때만)
  const glint = new THREE.Mesh(_glintGeo, glowMaterial());
  glint.position.y = p.glintY;
  group.add(up, down, glint);
  let isUp = true;
  let t = Math.random() * 6;
  return {
    group,
    type: nodeType,
    setUp(on) {
      isUp = !!on;
      up.visible = isUp;
      down.visible = !isUp;
      glint.visible = isUp;
    },
    update(dt) {
      if (!isUp) return;
      t += dt;
      const k = 0.5 + 0.5 * Math.sin(t * 3.1);
      glint.scale.setScalar(0.55 + 0.75 * k * k);
      glint.rotation.y = t * 1.4;
      glint.position.y = p.glintY + 0.06 * Math.sin(t * 1.7);
    },
    dispose() { group.removeFromParent(); },
  };
}

// 캐시한 지오메트리를 모두 해제(게임 종료·핫 리로드용)
export function disposeNature() {
  const drop = (g) => { if (!g) return; g.userData.outline?.dispose(); g.dispose(); };
  if (_trees) for (const k in _trees) { drop(_trees[k].geometry); drop(_trees[k].lod); drop(_trees[k].line); }
  if (_rocks) for (const r of _rocks) { drop(r.geometry); drop(r.lod); }
  for (const b of _bush) if (b) { drop(b.geometry); drop(b.lod); }
  for (const p of _nodeCache.values()) for (const part of [p.up, p.down]) { drop(part.geometry); drop(part.line); }
  if (_glintGeo) _glintGeo.dispose();
  _trees = _rocks = _glintGeo = null; _bush = [];
  _nodeCache.clear();
}

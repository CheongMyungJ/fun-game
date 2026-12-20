// 자연물: 나무(인스턴싱용 지오메트리), 바위, 덤불, 채집 노드.
//   getTreeTypes() → { pine, broadleaf, maple, bamboo, cherry, dead, willow } 각 { geometry, material, trunkRadius, height }
//   getRockTypes() → [{ geometry, material, radius } x3]     getBushType() → { geometry, material }
//   createNode(nodeType) → { group, setUp(bool), update(dt) }
// 모든 지오메트리는 정점 색을 가진 하나의 병합 지오메트리이고 재질은 util.js 의 공유 재질이다(원점 = 밑동/바닥 중심).
import * as THREE from 'three';
import { Builder, baseMaterial, glowMaterial, shade as shadeRaw } from './util.js';

// 어두운 나무껍질 색이 새까맣게 뭉개지지 않도록 바닥을 둔 shade
const shade = (c, k) => shadeRaw(c, k, 0.5);

const PI = Math.PI;

// ------------------------------------------------------------------ 도우미
function hash3(x, y, z, seed) {
  let h = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791) ^ Math.imul(seed + 1, 2654435761);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  h ^= h >>> 13;
  return ((h >>> 0) % 100003) / 100003;
}
// 같은 위치의 정점은 같은 만큼 밀어서(틈이 벌어지지 않게) 울퉁불퉁하게 만든다
function jitter(geo, amt, seed = 1) {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const qx = Math.round(x * 997), qy = Math.round(y * 997), qz = Math.round(z * 997);
    const k = 1 + (hash3(qx, qy, qz, seed) - 0.5) * 2 * amt;
    pos.setXYZ(i, x * k, y * k, z * k);
  }
  return geo;
}
// 울퉁불퉁한 덩어리(잎 뭉치, 바위)
function blob(B, r, color, color2, pos, scale, seed, detail = 0, amt = 0.16) {
  const g = jitter(new THREE.IcosahedronGeometry(r, detail), amt, seed);
  return B.add(g, color, { pos, scale, color2 });
}
function oct(B, r, color, o) { return B.add(new THREE.OctahedronGeometry(r, 0), color, o); }
// 납작한 잎(4각 뿔을 눌러 만든 잎사귀). dir 쪽으로 뻗는다.
const _q = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0), _d = new THREE.Vector3();
function leaf(B, len, wid, base, dir, color, color2 = null, flat = 0.3) {
  const g = new THREE.ConeGeometry(wid, len, 4);
  g.scale(1, 1, flat);
  g.translate(0, len / 2, 0);
  _q.setFromUnitVectors(_up, _d.set(dir[0], dir[1], dir[2]).normalize());
  g.applyQuaternion(_q);
  g.translate(base[0], base[1], base[2]);
  return B.add(g, color, { color2 });
}

// ------------------------------------------------------------------ 나무
let _trees = null;
export function getTreeTypes() {
  if (_trees) return _trees;
  const material = baseMaterial();
  const T = {};

  // 소나무: 붉은 줄기가 휘고, 납작한 구름 모양 잎 뭉치
  {
    const B = new Builder();
    const bark = '#8a5238', n0 = '#28523a', n1 = '#4c8a50';
    B.tube([0, 0, 0], [0.28, 2.7, 0.1], 0.3, 0.21, 5, shade(bark, -0.08), { open: true, color2: bark });
    B.tube([0.28, 2.7, 0.1], [-0.12, 5.2, -0.1], 0.21, 0.11, 5, bark, { open: true });
    B.tube([0.2, 3.2, 0.05], [1.35, 4.05, 0.45], 0.09, 0.05, 3, bark, { open: true });
    B.tube([0.05, 3.9, 0], [-1.2, 4.65, -0.5], 0.08, 0.04, 3, bark, { open: true });
    blob(B, 1.5, n0, n1, [-0.15, 5.55, -0.1], [1.25, 0.42, 1.1], 11);
    blob(B, 1.15, n0, n1, [1.45, 4.35, 0.5], [1.1, 0.4, 1.0], 12);
    blob(B, 1.0, n0, n1, [-1.3, 4.9, -0.55], [1.1, 0.4, 1.0], 13);
    blob(B, 0.8, n0, n1, [0.15, 6.2, 0.05], [1.0, 0.45, 1.0], 14);
    T.pine = { geometry: B.build(), material, trunkRadius: 0.3 };
  }
  // 활엽수(느티나무)
  {
    const B = new Builder();
    const bark = '#6b4a35', l0 = '#356f38', l1 = '#72b352';
    B.tube([0, 0, 0], [0.05, 2.5, 0], 0.34, 0.2, 5, shade(bark, -0.08), { open: true, color2: bark });
    B.tube([0.03, 2.1, 0], [1.1, 3.3, 0.4], 0.11, 0.06, 3, bark, { open: true });
    B.tube([0.03, 2.2, 0], [-1.0, 3.4, -0.5], 0.11, 0.06, 3, bark, { open: true });
    blob(B, 1.9, l0, l1, [0, 4.35, 0], [1.15, 0.9, 1.1], 21);
    blob(B, 1.35, l0, l1, [1.35, 3.6, 0.5], [1.0, 0.85, 1.0], 22);
    blob(B, 1.3, l0, l1, [-1.25, 3.75, -0.6], [1.0, 0.85, 1.0], 23);
    blob(B, 1.1, l0, l1, [0.2, 5.6, -0.2], [1.0, 0.8, 1.0], 24);
    T.broadleaf = { geometry: B.build(), material, trunkRadius: 0.34 };
  }
  // 단풍나무
  {
    const B = new Builder();
    const bark = '#5a3d30';
    B.tube([0, 0, 0], [-0.1, 1.9, 0.05], 0.24, 0.15, 5, shade(bark, -0.08), { open: true, color2: bark });
    B.tube([-0.08, 1.6, 0.04], [0.9, 2.6, 0.3], 0.08, 0.04, 3, bark, { open: true });
    B.tube([-0.08, 1.7, 0.04], [-0.9, 2.7, -0.3], 0.08, 0.04, 3, bark, { open: true });
    blob(B, 1.45, '#a8321f', '#ea7a2a', [0, 3.4, 0], [1.15, 0.85, 1.1], 31);
    blob(B, 1.05, '#b8401f', '#f0a030', [1.05, 2.85, 0.35], [1.0, 0.8, 1.0], 32);
    blob(B, 1.0, '#a02c22', '#e86a2a', [-1.0, 2.95, -0.4], [1.0, 0.8, 1.0], 33);
    blob(B, 0.8, '#c8501f', '#f6b83a', [0.1, 4.35, -0.1], [1.0, 0.8, 1.0], 34);
    T.maple = { geometry: B.build(), material, trunkRadius: 0.24 };
  }
  // 대나무(세 줄기)
  {
    const B = new Builder();
    const s0 = '#6f9a48', s1 = '#a9c86c', lf = '#4f8f42', lf2 = '#86c060';
    const stalks = [[0, 0, 5.8, 0.25, 0.1], [0.42, 0.2, 5.0, -0.2, 0.3], [-0.3, -0.35, 4.5, -0.15, -0.3]];
    for (const [x, z, h, lx, lz] of stalks) {
      const mid = [x + lx * 0.35, h * 0.5, z + lz * 0.35], top = [x + lx, h, z + lz];
      B.tube([x, 0, z], mid, 0.075, 0.06, 4, s0, { open: true, color2: s1 });
      B.tube(mid, top, 0.06, 0.03, 4, s1, { open: true });
      leaf(B, 1.5, 0.42, [top[0], top[1] - 1.0, top[2]], [lx * 0.3, 1, lz * 0.3], lf, lf2, 0.8);
      leaf(B, 1.3, 0.3, [mid[0] + lx * 0.4, h * 0.72, mid[2] + lz * 0.4], [lx * 2 + 0.5, 0.5, lz * 2 + 0.3], lf, lf2, 0.5);
      leaf(B, 1.2, 0.28, [mid[0] + lx * 0.2, h * 0.6, mid[2] + lz * 0.2], [-lx * 2 - 0.5, 0.45, -lz * 2 + 0.4], lf, lf2, 0.5);
    }
    T.bamboo = { geometry: B.build(), material, trunkRadius: 0.22 };
  }
  // 벚나무
  {
    const B = new Builder();
    const bark = '#4a3430';
    B.tube([0, 0, 0], [0.12, 1.8, -0.05], 0.24, 0.15, 5, shade(bark, -0.06), { open: true, color2: bark });
    B.tube([0.1, 1.5, -0.04], [1.05, 2.5, 0.25], 0.09, 0.04, 3, bark, { open: true });
    B.tube([0.1, 1.6, -0.04], [-0.85, 2.6, -0.35], 0.09, 0.04, 3, bark, { open: true });
    blob(B, 1.5, '#ee9fbd', '#ffe3ee', [0.1, 3.35, 0], [1.2, 0.8, 1.15], 41);
    blob(B, 1.1, '#f0a8c4', '#ffe9f2', [1.2, 2.8, 0.35], [1.0, 0.75, 1.0], 42);
    blob(B, 1.05, '#e995b6', '#ffdcea', [-1.05, 2.9, -0.45], [1.0, 0.75, 1.0], 43);
    blob(B, 0.85, '#f6b6cf', '#fff2f7', [0.0, 4.25, 0.1], [1.0, 0.75, 1.0], 44);
    T.cherry = { geometry: B.build(), material, trunkRadius: 0.24 };
  }
  // 고목(죽은 나무)
  {
    const B = new Builder();
    const w0 = '#4f463f', w1 = '#8a7f72';
    B.tube([0, 0, 0], [0.15, 2.0, 0.05], 0.3, 0.17, 5, w0, { open: true, color2: w1 });
    B.tube([0.15, 2.0, 0.05], [-0.25, 3.5, -0.1], 0.17, 0.07, 4, w1, { open: true });
    B.tube([0.12, 1.8, 0.04], [1.25, 3.0, 0.4], 0.1, 0.04, 3, w1, { open: true });
    B.tube([0.9, 2.65, 0.3], [1.5, 3.9, -0.1], 0.05, 0.015, 3, w1);
    B.tube([0.1, 1.5, 0.03], [-1.1, 2.5, -0.45], 0.09, 0.035, 3, w1, { open: true });
    B.tube([-0.75, 2.2, -0.3], [-1.55, 3.3, 0.05], 0.045, 0.015, 3, w1);
    B.tube([-0.25, 3.5, -0.1], [0.25, 4.5, 0.2], 0.06, 0.015, 3, w1);
    B.tube([-0.2, 3.3, -0.1], [-0.8, 4.2, -0.4], 0.05, 0.015, 3, w1);
    T.dead = { geometry: B.build(), material, trunkRadius: 0.3 };
  }
  // 버드나무: 늘어진 가지
  {
    const B = new Builder();
    const bark = '#5f5040', l0 = '#7fa844', l1 = '#bcdc72';
    B.tube([0, 0, 0], [-0.2, 2.4, 0.1], 0.32, 0.2, 5, shade(bark, -0.08), { open: true, color2: bark });
    B.tube([-0.2, 2.4, 0.1], [0.5, 3.9, -0.1], 0.2, 0.09, 4, bark, { open: true });
    blob(B, 1.6, l0, l1, [0.25, 4.3, 0], [1.25, 0.6, 1.2], 51);
    blob(B, 1.0, l0, l1, [-0.9, 3.7, 0.4], [1.1, 0.55, 1.0], 52);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * PI * 2 + 0.3, r = 1.45 + (i % 3) * 0.18;
      const g = new THREE.ConeGeometry(0.42, 2.3 + (i % 2) * 0.5, 4, 1, true);
      g.rotateX(PI);
      B.add(g, l1, { pos: [0.25 + Math.cos(a) * r, 3.25 - (i % 2) * 0.2, Math.sin(a) * r * 0.95], color2: l0, scale: [1, 1, 0.6], rot: [0, -a, 0] });
    }
    T.willow = { geometry: B.build(), material, trunkRadius: 0.32 };
  }
  for (const k in T) T[k].height = T[k].geometry.boundingBox.max.y;
  _trees = T;
  return T;
}

// ------------------------------------------------------------------ 바위·덤불
let _rocks = null;
export function getRockTypes() {
  if (_rocks) return _rocks;
  const material = baseMaterial();
  const g0 = '#6f716c', g1 = '#a6a89f', moss = '#6f8f4e';
  const list = [];
  {
    const B = new Builder();
    blob(B, 0.95, g0, g1, [0, 0.42, 0], [1.2, 0.8, 1.0], 61, 1, 0.14);
    list.push({ geometry: B.build(), material, radius: 1.05 });
  }
  {
    const B = new Builder();
    blob(B, 0.7, g0, g1, [0, 0.22, 0], [1.3, 0.55, 1.0], 62, 0, 0.2);
    blob(B, 0.36, g0, g1, [0.75, 0.14, 0.3], [1.0, 0.7, 1.0], 63, 0, 0.2);
    blob(B, 0.3, moss, shade(moss, 0.1), [-0.2, 0.5, 0.05], [1.5, 0.35, 1.2], 64, 0, 0.1);
    list.push({ geometry: B.build(), material, radius: 0.85 });
  }
  {
    const B = new Builder();
    blob(B, 0.62, shade(g0, -0.04), g1, [0, 0.72, 0], [0.9, 1.55, 0.8], 65, 0, 0.18);
    blob(B, 0.42, g0, g1, [0.45, 0.25, -0.2], [1.0, 0.9, 1.0], 66, 0, 0.2);
    list.push({ geometry: B.build(), material, radius: 0.65 });
  }
  _rocks = list;
  return list;
}

let _bush = null;
export function getBushType() {
  if (_bush) return _bush;
  const B = new Builder();
  blob(B, 0.55, '#3f7a3a', '#7fba58', [0, 0.3, 0], [1.2, 0.78, 1.1], 71, 0, 0.18);
  oct(B, 0.34, '#4f8a42', { pos: [0.5, 0.2, 0.22], color2: '#8cc462', scale: [1, 0.8, 1] });
  _bush = { geometry: B.build(), material: baseMaterial() };
  return _bush;
}

// ------------------------------------------------------------------ 채집 노드
const DIRT = '#6b4a32';
function ring(n, fn) { for (let i = 0; i < n; i++) fn((i / n) * PI * 2, i); }

function oreRock(B, seed) {
  blob(B, 0.62, '#55585c', '#8b8e90', [0, 0.38, 0], [1.3, 0.95, 1.1], seed, 1, 0.16);
  blob(B, 0.36, '#55585c', '#85888a', [-0.62, 0.2, 0.32], [1.0, 0.85, 1.0], seed + 1, 0, 0.2);
}
function oreRubble(B, seed) {
  blob(B, 0.34, '#55585c', '#85888a', [0.1, 0.16, 0], [1.3, 0.7, 1.1], seed, 0, 0.22);
  blob(B, 0.22, '#55585c', '#85888a', [-0.42, 0.1, 0.25], [1.1, 0.7, 1.0], seed + 1, 0, 0.22);
  blob(B, 0.16, '#4d5054', '#7d8082', [0.4, 0.07, -0.3], [1.1, 0.7, 1.0], seed + 2, 0, 0.22);
}
function crystals(B, list, c0, c1) {
  for (const [x, y, z, r, rx, rz, sy] of list) oct(B, r, c0, { pos: [x, y, z], rot: [rx, 0, rz], scale: [1, sy || 1.5, 1], color2: c1 });
}

const NODE_DEFS = {
  // 쑥: 은빛 도는 잎이 수북한 포기
  herb_ssuk: {
    glintY: 1.15, glint: '#eaffc8',
    up(B) {
      const c0 = '#6f9460', c1 = '#cfe0b4';
      ring(7, (a, i) => leaf(B, 0.72 + (i % 3) * 0.1, 0.13, [Math.cos(a) * 0.1, 0, Math.sin(a) * 0.1], [Math.cos(a) * 0.9, 1, Math.sin(a) * 0.9], c0, c1));
      ring(5, (a, i) => leaf(B, 0.85 + (i % 2) * 0.12, 0.12, [Math.cos(a + 0.5) * 0.04, 0.05, Math.sin(a + 0.5) * 0.04], [Math.cos(a + 0.5) * 0.35, 1, Math.sin(a + 0.5) * 0.35], c0, c1));
      blob(B, 0.1, '#dfeacb', '#f4f8e4', [0, 0.95, 0], [1, 1.3, 1], 81);
    },
    down(B) {
      ring(4, (a) => leaf(B, 0.2, 0.07, [Math.cos(a) * 0.08, 0, Math.sin(a) * 0.08], [Math.cos(a), 0.8, Math.sin(a)], '#5f7a50', '#8fa878'));
    },
  },
  // 인삼: 붉은 열매와 다섯 갈래 잎, 흙 위로 드러난 뿌리
  herb_insam: {
    glintY: 1.3, glint: '#ffe9c0',
    up(B) {
      const st = '#5a8a3c', lf0 = '#3f7a34', lf1 = '#7cc050';
      blob(B, 0.36, DIRT, shade(DIRT, 0.08), [0, 0.02, 0], [1.2, 0.35, 1.2], 82);
      B.tube([0, 0.02, 0.05], [0.02, 0.22, 0.03], 0.1, 0.06, 5, '#e8cc96');
      B.tube([0.02, 0.1, 0.05], [0.2, 0.03, 0.14], 0.035, 0.015, 3, '#e8cc96');
      B.tube([0.0, 0.1, 0.05], [-0.18, 0.03, 0.12], 0.035, 0.015, 3, '#e8cc96');
      const stems = [[0.38, 0.72, 0.1], [-0.3, 0.66, 0.26], [-0.08, 0.76, -0.38]];
      for (const [x, y, z] of stems) {
        B.tube([0.02, 0.2, 0.03], [x, y, z], 0.022, 0.016, 3, st, { open: true });
        ring(5, (a) => leaf(B, 0.3, 0.085, [x, y, z], [Math.cos(a), 0.12, Math.sin(a)], lf0, lf1, 0.25));
      }
      B.tube([0.02, 0.2, 0.03], [0.03, 1.0, 0.0], 0.02, 0.014, 3, st, { open: true });
      blob(B, 0.1, '#c8241e', '#ff5a3a', [0.03, 1.05, 0], [1.15, 0.9, 1.15], 83);
      for (const [x, y, z] of [[0.11, 1.0, 0.03], [-0.05, 0.99, 0.08], [0.0, 1.0, -0.09]]) oct(B, 0.055, '#e03a28', { pos: [x, y, z] });
    },
    down(B) {
      blob(B, 0.34, DIRT, shade(DIRT, 0.08), [0, 0.02, 0], [1.2, 0.3, 1.2], 82);
      B.cyl(0.13, 0.1, 0.03, 6, '#2e1e14', { pos: [0, 0.1, 0.03] });
      leaf(B, 0.22, 0.07, [0.2, 0.06, -0.1], [1, 0.1, 0.4], '#5f7a40', '#8faa60', 0.2);
    },
  },
  // 영지: 그루터기에 층층이 난 붉은 버섯
  herb_yeongji: {
    glintY: 1.45, glint: '#ffd9a0',
    up(B) {
      this.down(B);
      const caps = [[0.3, 0.62, 0.2, 0.36, 0.4], [-0.26, 0.9, 0.12, 0.3, 2.6], [0.14, 1.12, -0.06, 0.24, 5.0]];
      for (const [x, y, z, r, a] of caps) {
        const o = { pos: [x, y, z], rot: [0.14 * Math.sin(a), a, 0.14 * Math.cos(a)], scale: [1.25, 1, 0.9] };
        B.cyl(r * 0.5, r * 0.96, 0.07, 7, '#9a2a1c', { ...o, pos: [x, y + 0.035, z] });
        B.cyl(r * 0.96, r, 0.035, 7, '#f2dca6', o);
        B.cyl(r * 0.22, r * 0.5, 0.06, 5, '#c85a30', { ...o, pos: [x, y + 0.09, z] });
      }
    },
    down(B) {
      B.cyl(0.24, 0.3, 1.05, 6, '#4a382c', { pos: [0, 0.5, 0], rot: [0.06, 0, -0.05], color2: '#6b5442' });
      B.cyl(0.2, 0.2, 0.02, 6, '#b89a70', { pos: [-0.03, 1.035, 0.03], rot: [0.06, 0, -0.05] });
      blob(B, 0.2, '#5f8a46', '#86ac5a', [0.14, 0.2, 0.22], [1.3, 0.6, 1.0], 84);
      B.tube([0.2, 0, -0.15], [0.5, 0.0, -0.35], 0.09, 0.03, 4, '#4a382c');
      B.tube([-0.2, 0, 0.12], [-0.52, 0.0, 0.3], 0.09, 0.03, 4, '#4a382c');
    },
  },
  // 철광맥: 검푸른 쇳덩이와 녹
  ore_iron: {
    glintY: 1.3, glint: '#dfe8ff',
    up(B) {
      oreRock(B, 91);
      crystals(B, [[0.32, 0.78, 0.2, 0.2, 0.3, -0.4], [-0.2, 0.9, -0.05, 0.24, -0.2, 0.3], [0.05, 0.62, 0.62, 0.17, 0.9, 0.1], [0.72, 0.45, -0.1, 0.18, 0.2, -1.0], [-0.66, 0.46, 0.4, 0.14, 0.4, 0.7], [0.2, 0.86, -0.38, 0.15, -0.7, -0.2]], '#3b4354', '#9aa6c0');
      for (const [x, y, z] of [[0.5, 0.62, 0.42], [-0.42, 0.72, 0.3], [0.0, 0.98, 0.1]]) oct(B, 0.09, '#a85a2c', { pos: [x, y, z], scale: [1.2, 0.7, 1.2] });
    },
    down(B) { oreRubble(B, 91); },
  },
  // 구리 광맥: 주황 구리와 청록 녹청
  ore_copper: {
    glintY: 1.3, glint: '#ffe2c0',
    up(B) {
      oreRock(B, 94);
      crystals(B, [[0.3, 0.8, 0.22, 0.2, 0.3, -0.4, 1.2], [-0.22, 0.9, -0.02, 0.23, -0.2, 0.3, 1.2], [0.08, 0.6, 0.62, 0.18, 0.9, 0.1, 1.2], [0.72, 0.46, -0.1, 0.17, 0.2, -1.0, 1.2], [0.18, 0.88, -0.38, 0.15, -0.7, -0.2, 1.2]], '#b85a22', '#f0a058');
      for (const [x, y, z] of [[0.52, 0.6, 0.42], [-0.44, 0.7, 0.3], [-0.66, 0.44, 0.42], [0.0, 1.0, 0.12]]) oct(B, 0.1, '#3fa893', { pos: [x, y, z], scale: [1.2, 0.7, 1.2], color2: '#7fd8c2' });
    },
    down(B) { oreRubble(B, 94); },
  },
  // 옥 광맥: 위로 솟은 옥 결정
  ore_jade: {
    glintY: 1.5, glint: '#c8ffe0',
    up(B) {
      oreRock(B, 97);
      const spikes = [[0.1, 0.7, 0.1, 0.15, 0.62, 0.1, 0.05], [0.42, 0.62, 0.25, 0.11, 0.44, 0.5, -0.5], [-0.28, 0.68, 0.0, 0.12, 0.5, -0.3, 0.45], [0.0, 0.6, 0.5, 0.09, 0.36, 0.8, 0.0], [0.3, 0.66, -0.3, 0.1, 0.4, -0.6, -0.3], [-0.64, 0.34, 0.36, 0.08, 0.3, 0.2, 0.6]];
      for (const [x, y, z, r, h, rx, rz] of spikes) {
        const g = new THREE.CylinderGeometry(r * 0.25, r, h, 5);
        g.translate(0, h / 2, 0);
        B.add(g, '#1f9a62', { rot: [rx, 0, rz], pos: [x, y, z], color2: '#a8f5cc' });
      }
    },
    down(B) { oreRubble(B, 97); },
  },
  // 소나무(벌목용): 새끼줄을 두른 어린 소나무 → 그루터기
  wood_pine: {
    glintY: 3.6, glint: '#f4ffd0',
    up(B) {
      const bark = '#9a5a3a', n0 = '#2a5a3c', n1 = '#58985a';
      B.tube([0, 0, 0], [0.12, 1.6, 0.04], 0.2, 0.14, 6, shade(bark, -0.08), { open: true, color2: bark });
      B.tube([0.12, 1.6, 0.04], [-0.05, 2.9, -0.05], 0.14, 0.07, 5, bark, { open: true });
      B.cyl(0.19, 0.2, 0.07, 6, '#e0c478', { pos: [0.07, 0.95, 0.02] });
      B.box(0.05, 0.2, 0.015, '#f4efe0', { pos: [0.1, 0.82, 0.21] });
      B.box(0.05, 0.16, 0.015, '#f4efe0', { pos: [-0.06, 0.84, 0.2] });
      blob(B, 0.95, n0, n1, [-0.05, 3.05, 0], [1.2, 0.45, 1.1], 101);
      blob(B, 0.75, n0, n1, [0.75, 2.35, 0.25], [1.1, 0.42, 1.0], 102);
      blob(B, 0.7, n0, n1, [-0.7, 2.6, -0.3], [1.1, 0.42, 1.0], 103);
      blob(B, 0.5, n0, n1, [0.05, 3.5, 0.05], [1.0, 0.5, 1.0], 104);
    },
    down(B) {
      B.cyl(0.19, 0.22, 0.34, 6, '#7a4a32', { pos: [0, 0.17, 0] });
      B.cyl(0.17, 0.17, 0.02, 6, '#e0c090', { pos: [0, 0.35, 0] });
      B.cyl(0.08, 0.08, 0.01, 6, '#c8a070', { pos: [0, 0.362, 0] });
      for (const [x, z, r] of [[0.4, 0.2, 0.5], [-0.35, 0.3, 2.0], [0.1, -0.42, 4.0]]) B.box(0.14, 0.03, 0.07, '#e0c090', { pos: [x, 0.02, z], rot: [0, r, 0.1] });
    },
  },
  // 대나무(벌목용): 다섯 줄기 → 잘린 밑동
  wood_bamboo: {
    glintY: 3.5, glint: '#e8ffd0',
    stalks: [[0, 0, 3.3, 0.2, 0.1], [0.3, 0.16, 2.8, -0.15, 0.25], [-0.26, 0.2, 3.0, -0.25, -0.1], [0.14, -0.3, 2.5, 0.2, -0.25], [-0.2, -0.22, 2.2, -0.1, -0.3]],
    up(B) {
      const s0 = '#6f9a48', s1 = '#b2d070', lf = '#4f8f42', lf2 = '#8cc864';
      for (const [x, z, h, lx, lz] of this.stalks) {
        const top = [x + lx, h, z + lz];
        B.tube([x, 0, z], top, 0.065, 0.035, 5, s0, { open: true, color2: s1 });
        for (const f of [0.3, 0.58]) B.cyl(0.07 - f * 0.03, 0.07 - f * 0.03, 0.035, 5, '#4f7a38', { pos: [x + lx * f, h * f, z + lz * f] });
        leaf(B, 0.9, 0.26, [top[0], top[1] - 0.5, top[2]], [lx * 0.5, 1, lz * 0.5], lf, lf2, 0.8);
        leaf(B, 0.8, 0.2, [x + lx * 0.7, h * 0.72, z + lz * 0.7], [lx * 3 + 0.4, 0.5, lz * 3 + 0.2], lf, lf2, 0.5);
        leaf(B, 0.75, 0.2, [x + lx * 0.55, h * 0.6, z + lz * 0.55], [-lx * 3 - 0.3, 0.45, -lz * 3 + 0.3], lf, lf2, 0.5);
      }
    },
    down(B) {
      for (const [x, z, h] of this.stalks) {
        const hh = 0.18 + (h - 2.2) * 0.25;
        const g = new THREE.CylinderGeometry(0.06, 0.065, hh, 5);
        g.translate(0, hh / 2, 0);
        B.add(g, '#6f9a48', { pos: [x, 0, z], color2: '#a8c870' });
        B.cyl(0.05, 0.05, 0.012, 5, '#e6efb8', { pos: [x, hh + 0.004, z] });
      }
    },
  },
};

const _nodeCache = new Map();
let _glintGeo = null;
function nodeProto(type) {
  let p = _nodeCache.get(type);
  if (p) return p;
  const def = NODE_DEFS[type] || NODE_DEFS.herb_ssuk;
  const U = new Builder(), D = new Builder();
  def.up(U);
  def.down(D);
  if (!_glintGeo) {
    const G = new Builder();
    oct(G, 0.11, '#ffffff', { scale: [0.45, 1.6, 0.45] });
    oct(G, 0.11, '#ffffff', { scale: [1.3, 0.4, 0.4] });
    _glintGeo = G.build();
  }
  p = { up: U.build(), down: D.build(), glintY: def.glintY, glint: new THREE.Color(def.glint) };
  _nodeCache.set(type, p);
  return p;
}

export function createNode(nodeType) {
  const p = nodeProto(nodeType);
  const group = new THREE.Group();
  const up = new THREE.Mesh(p.up, baseMaterial());
  up.castShadow = true;
  const down = new THREE.Mesh(p.down, baseMaterial());
  down.castShadow = true;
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
  if (_trees) for (const k in _trees) _trees[k].geometry.dispose();
  if (_rocks) for (const r of _rocks) r.geometry.dispose();
  if (_bush) _bush.geometry.dispose();
  for (const p of _nodeCache.values()) { p.up.dispose(); p.down.dispose(); }
  if (_glintGeo) _glintGeo.dispose();
  _trees = _rocks = _bush = _glintGeo = null;
  _nodeCache.clear();
}

// 선바위와 숨은 자리에 놓이는 것들의 모양(어디에 무엇이 있는지는 shared/stones.js·forms.js, 세우고 움직이는 일은 engine/wilds.js)
//   WILD[prop]() → { group, seal 부적이 붙는 높이, h, set(on, now), update(dt, t), dispose? }
import * as THREE from 'three';
import { stoneRim } from '@shared/stones.js';
import { rng, Builder, baseMaterial, outlineGeometry, glowMaterial } from './util.js';
import { rockBlob, limb, blade, propOutline, Cards, LEAF, leafCanopy, leafMaterial, joinLeaves, SWAY_TREE, SWAY_BUSH, swayMaterial } from './propkit.js';
import { fadeMaterial } from '../engine/scatter.js';
import { getTreeTypes } from './nature.js';
import { createStructure } from './structures.js';
import { createProp, part, halo } from './props.js';

const TAU = Math.PI * 2, PI = Math.PI, ease = (t) => t * t * (3 - 2 * t);
const solid = (geo, thick = 0.028) => {
  const m = new THREE.Mesh(geo, fadeMaterial(baseMaterial())); m.castShadow = m.receiveShadow = true;
  const l = new THREE.Mesh(outlineGeometry(geo), propOutline({ thick, fadeT: 3 })); l.userData.outline = true; l.matrixAutoUpdate = false; m.add(l); return m;
};
const leaves = (build, sway = SWAY_BUSH) => { const B = new Builder(); build(B); const m = new THREE.Mesh(B.build(), swayMaterial(sway)); m.castShadow = true; return m; };

// ---------------------------------------------------------------- 선바위: 층층이 쌓여 갈라진 바위기둥. 꼭대기는 stoneRim 과 꼭 같은 모양
const LOOK = {
  r1: ['#7c7a7e', '#c9c2b2', '#7fb85c'], r2: ['#6f7480', '#bfc2be', '#6aa858'], r3: ['#7a7672', '#cdc6b6', '#8fae5c'], r4: ['#5c6a66', '#a4b0a0', '#6a9a52'], r5: ['#8a7a5e', '#d8c496', '#b8a858'], r6: ['#71808f', '#c6d2dc', '#93a88c'],
  s1: ['#6a7684', '#b8c2c4', '#6fae62'], s2: ['#8a6a58', '#e0b896', '#a8b45c'], s3: ['#6c6470', '#bfa9a4', '#8aa05a'], s4: ['#74727c', '#cfc9be', '#7fb060'], s5: ['#5a4c5e', '#b48f98', '#a08a86'],
};
export function createStone(s) {
  const R = rng(Math.round(Math.abs(s.x * 13 + s.z * 7)) + 3), SEG = 54, root = new THREE.Group(), [cd, cl, cm] = LOOK[s.id].map((c) => new THREE.Color(c));
  const bot = s.base - 1.4, H = s.y - bot, spread = s.sky ? 0.55 : 0.34;
  // 층: 위에서부터 [위 높이, 아래 높이, 배율, 깎인 면들, 색]
  const L = []; let y = s.y;
  while (y > bot + 0.01) {
    const first = !L.length, th = first ? 0.8 + R() * 0.3 : Math.min(y - bot, 1.1 + R() * R() * 3), y1 = y - bot - th < 0.6 ? bot : y - th, d = (s.y - y) / H, n = 6 + Math.floor(R() * 4), a0 = R() * TAU, cut = [];
    for (let i = 0; i < n; i++) cut.push([a0 + (i + (R() - 0.5) * 0.5) / n * TAU, 0.84 + R() * 0.17]);
    L.push({ y0: y, y1, k: first ? 1 : 1 - 0.07 + R() * 0.1 + spread * d * d + 0.05 * d, cut, tone: 0.32 + R() * 0.5, first, lean: [(R() - 0.5) * 0.3 * d, (R() - 0.5) * 0.3 * d] });
    y = y1;
  }
  const P = [], K = [], c = new THREE.Color(), tri = (a, b, q, col) => { P.push(...a, ...b, ...q); for (let i = 0; i < 3; i++) K.push(col[0], col[1], col[2]); };
  const rad = (l, a, m) => { const rim = stoneRim(s, a); if (l.first) return rim * m; let f = 1.14; for (const [q, p] of l.cut) { const co = Math.cos(a - q); if (co > 0.2) f = Math.min(f, p / co); } return rim * l.k * f * m; };
  const at = (l, a, m, h) => { const r = rad(l, a, m); return [Math.sin(a) * r + l.lean[0], h - s.y, Math.cos(a) * r + l.lean[1]]; };
  const tint = (tone, h, moss) => { c.copy(cd).lerp(cl, Math.max(0, Math.min(1, tone * (0.55 + 0.45 * (h - bot) / H) + (R() - 0.5) * 0.05))); if (moss) c.lerp(cm, moss); if (s.base < 0 && h < 0.5) c.multiplyScalar(0.66); return [c.r, c.g, c.b]; };
  L.forEach((l, i) => {
    const rings = l.first ? [[1, l.y0], [1.035, l.y0 - 0.16], [1.0, l.y1]] : [[0.93, l.y0], [1, l.y0 - 0.12], [1.0, (l.y0 + l.y1) / 2], [0.985, l.y1 + 0.08], [0.93, l.y1]];
    for (let j = 0; j < rings.length - 1; j++) for (let q = 0; q < SEG; q++) {
      const a = q / SEG * TAU, b = (q + 1) / SEG * TAU, [m0, h0] = rings[j], [m1, h1] = rings[j + 1], A = at(l, a, m0, h0), B = at(l, b, m0, h0), C = at(l, a, m1, h1), D = at(l, b, m1, h1), lip = j === 0 ? l.first ? 0.85 : R() < 0.42 ? 0.55 : 0.08 : R() < 0.03 ? 0.4 : 0;
      const col = tint(l.tone + (j === 0 ? 0.25 : 0), (h0 + h1) / 2, lip); tri(A, C, B, col); tri(B, C, D, col);
    }
    // 층 사이의 턱: 아래층이 더 넓으면 그 윗면, 좁으면 위층의 밑면
    const n = L[i + 1]; if (n) for (let q = 0; q < SEG; q++) { const a = q / SEG * TAU, b = (q + 1) / SEG * TAU, m = l.first ? 1 : 0.93, A = at(l, a, m, l.y1), B = at(l, b, m, l.y1), C = at(n, a, 0.93, n.y0), D = at(n, b, 0.93, n.y0), col = tint(n.tone + 0.15, l.y1, R() < 0.5 ? 0.6 : 0.2); tri(A, C, B, col); tri(B, C, D, col); }
  });
  // 꼭대기: 풀이 덮인 마당
  { const RR = [1, 0.72, 0.4, 0], n = L[0], hy = (a, k) => (k === 1 ? 0 : 0.05 * Math.sin(a * 2 + s.x) * k);
    for (let j = 0; j < 3; j++) for (let q = 0; q < SEG; q++) { const a = q / SEG * TAU, b = (q + 1) / SEG * TAU, p = (t, k) => [Math.sin(t) * rad(n, t, 1) * k, hy(t, k), Math.cos(t) * rad(n, t, 1) * k]; const A = p(a, RR[j]), B = p(b, RR[j]), C = p(a, RR[j + 1]), D = p(b, RR[j + 1]), col = tint(0.85, s.y, 0.72 + 0.2 * R()); tri(A, B, C, col); if (RR[j + 1]) tri(B, D, C, col); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2).fill(0), 2)); g.computeVertexNormals();
  g.setIndex([...Array(P.length / 3).keys()]);
  root.add(solid(g, 0.034));

  // 풀 포기와 늘어진 덩굴, 둘레에 굴러떨어진 돌
  const green = [`#${cm.clone().multiplyScalar(0.62).getHexString()}`, `#${cm.clone().lerp(new THREE.Color('#f0f4a8'), 0.35).getHexString()}`];
  root.add(leaves((B) => {
    for (let i = 0; i < 26; i++) { const a = R() * TAU, k = 0.35 + 0.6 * Math.sqrt(R()), r = stoneRim(s, a) * k; for (let j = 0; j < 3; j++) { const q = R() * TAU; blade(B, [Math.sin(a) * r + Math.sin(q) * 0.05, -0.02, Math.cos(a) * r + Math.cos(q) * 0.05], [Math.sin(q) * 0.45, 1, Math.cos(q) * 0.45], 0.26 + R() * 0.28, 0.05, green[0], green[1], { bow: 0.2 }); } }
    if (s.id !== 's5') for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + R() * 0.5, r = stoneRim(s, a) * 1.03, n = 4 + Math.floor(R() * 5); for (let j = 0; j < n; j++) { const q = a + (R() - 0.5) * 0.14; blade(B, [Math.sin(q) * r, -0.06 - j * 0.3, Math.cos(q) * r], [Math.sin(q) * 0.55 + (R() - 0.5) * 0.5, -0.9, Math.cos(q) * 0.55 + (R() - 0.5) * 0.5], 0.42, 0.11, green[0], green[1], { bow: 0.1, thin: 0.3 }); } }
  }));
  if (s.base > -1) { const B = new Builder(); for (let i = 0; i < 6; i++) { const a = R() * TAU, r = s.r * (1.35 + R() * 0.5), q = 0.3 + R() * 0.65; rockBlob(B, { p: [Math.sin(a) * r, s.base - s.y + q * 0.25, Math.cos(a) * r], r: q, s: [1.2, 0.8, 1], detail: 1, seed: 70 + i, cuts: 6, c0: LOOK[s.id][0], c1: LOOK[s.id][1], moss: LOOK[s.id][2], mossAmt: 0.4 }); } root.add(solid(B.build(), 0.024)); }
  // 바위틈에서 자란 소나무
  if (s.id !== 's5' && s.id !== 'r5' && s.id !== 'r2') { const t = getTreeTypes().pine, a = R() * TAU, r = stoneRim(s, a) * 0.99, m = new THREE.Mesh(t.geometry, t.material); m.castShadow = true; m.position.set(Math.sin(a) * r, -0.95, Math.cos(a) * r); m.rotation.set(Math.cos(a) * 0.62, 0, -Math.sin(a) * 0.62); m.scale.setScalar(s.sky ? 0.36 : 0.27); root.add(m); }

  // 저마다의 표시
  if (s.id === 'r1' || s.id === 'r2') root.add(part('stone:claw', (B) => { for (let i = 0; i < 4; i++) B.tube([-0.55 + i * 0.32, 0.0, -0.7 + Math.abs(i - 1.5) * 0.12], [-0.3 + i * 0.32, 0.0, 0.75 - Math.abs(i - 1.5) * 0.14], 0.06, 0.02, 5, '#35302e'); }, false));
  if (s.id === 'r5') root.add(part('stone:hole', (B) => { for (let i = 0; i < 5; i++) B.cyl(0.16 + (i % 3) * 0.05, 0.16, 0.05, 12, '#40352a', { pos: [-0.9 + i * 0.45, 0.04, Math.sin(i * 1.9) * 0.4] }); }, false));
  if (s.id === 's1') root.add(part('stone:nest', (B) => { for (let i = 0; i < 70; i++) { const a = i * 2.399, u = i / 70, r = 0.62 + u * 0.24, d = 0.42, h = 0.05 + u * 0.3, co = Math.cos(a), si = Math.sin(a); B.tube([co * r - si * d, h, si * r + co * d], [co * r + si * d, h + ((i * 7) % 5) * 0.03, si * r - co * d], 0.03, 0.018, 4, ['#6a4c34', '#9a7a52', '#bfa070'][i % 3]); } for (const [x, z, q] of [[0.15, 0.1, 0.3], [-0.2, -0.1, 2.1]]) B.add(new THREE.SphereGeometry(0.17, 10, 6, 0, TAU, 0, 1.5), '#f4f8ff', { pos: [x, 0.16, z], rot: [PI + q, 0.4, 0], color2: '#c8dcf8' }); }));
  if (s.id === 's3') { const q = createProp('lamp'); q.setState(1, true); q.group.scale.setScalar(0.8); q.group.position.set(-0.9, -0.02, 0.7); root.add(q.group); root.userData.tick = (dt) => q.update(dt); }
  if (s.id === 's4') { const q = createStructure('cairn'); q.scale.setScalar(0.55); q.position.set(1.2, -0.03, -0.9); root.add(q); }
  if (s.id === 's5') { const q = part('stone:star', (B, G) => { G.add(new THREE.OctahedronGeometry(0.2, 0), '#fff0b8', { scale: [0.5, 1.5, 0.5] }); G.add(new THREE.OctahedronGeometry(0.2, 0), '#fff0b8', { scale: [1.5, 0.5, 0.5] }); G.add(new THREE.OctahedronGeometry(0.2, 0), '#fff0b8', { scale: [0.5, 0.5, 1.5] }); }), h = halo(2.4, '#ffd8a0', 0.5); q.position.y = 2.5; let t = 0; root.add(q, h); root.userData.tick = (dt) => { t += dt; q.position.y = 2.5 + Math.sin(t * 1.2) * 0.14; q.rotation.y = t * 0.8; h.material.opacity = 0.38 + 0.14 * Math.sin(t * 2.3); }; }
  root.position.set(s.x, s.y, s.z); root.name = 'stone:' + s.id;
  return root;
}

// ---------------------------------------------------------------- 물풀 무더기(깊은 자리 둘레)
const weeds = (n, r0, r1, seed, h = 1.6) => leaves((B) => { const R = rng(seed); for (let i = 0; i < n; i++) { const a = R() * TAU, r = r0 + (r1 - r0) * R(), x = Math.sin(a) * r, z = Math.cos(a) * r, k = h * (0.5 + 0.7 * R()), dx = (R() - 0.5) * 0.5, dz = (R() - 0.5) * 0.5; blade(B, [x, -0.05, z], [dx, 1, dz], k, 0.09, '#1f6a54', ['#7fd07a', '#b8dc6a', '#58c0a0'][i % 3], { bow: 0.15, thin: 0.2, at: 0.5 }); } }, { k: 0.06, y0: 0.1 });
const still = (group, h, o = {}) => ({ group, h, seal: h * 0.6, set() {}, update() {}, ...o });
const jar = (B, x, z, s, lie, seed) => {
  const y = lie ? 0.42 * s : 0, o = { pos: [x, y, z], rot: lie ? [PI / 2 - 0.12, 0, lie] : [0.08 * Math.sin(seed), 0, 0.08 * Math.cos(seed)], scale: s, color2: '#a8684a' };
  B.lathe([[0.001, 0], [0.3, 0], [0.44, 0.3], [0.5, 0.62], [0.42, 0.92], [0.3, 1.06], [0.34, 1.12], [0.34, 1.18], [0.26, 1.18], [0.24, 1.02], [0.001, 0.9]], 18, '#5a3426', o);
  if (!lie && seed % 2) B.lathe([[0.001, 0.2], [0.14, 0.18], [0.38, 0.05], [0.38, 0], [0.001, 0]].reverse(), 16, '#6a4030', { pos: [x, y + 1.18 * s, z], scale: s });
};

export const WILD = {
  // ---- 물 밑
  bell() {
    const g = new THREE.Group(), b = part('wild:bell', (B) => {
      B.lathe([[0, -0.32], [0.42, -0.36], [0.72, -0.5], [0.84, -0.8], [0.9, -1.4], [0.94, -2.0], [1.0, -2.36], [1.05, -2.48], [0.92, -2.5], [0.84, -2.0], [0.7, -0.8]].reverse(), 22, '#3f7a68', { color2: '#7fb89a' });
      for (const [y, r] of [[-0.62, 0.79], [-0.94, 0.88], [-2.24, 0.99]]) B.add(new THREE.TorusGeometry(r, 0.045, 6, 24), '#9ad0a8', { pos: [0, y, 0], rot: [PI / 2, 0, 0] });
      B.add(new THREE.TorusGeometry(0.17, 0.06, 6, 14), '#3f6a58', { pos: [0, -0.2, 0] });
      for (let i = 0; i < 9; i++) { const a = i * 2.4; B.orb(0.12 + (i % 3) * 0.06, '#5fa85a', { pos: [Math.sin(a) * 0.94, -0.8 - (i % 5) * 0.32, Math.cos(a) * 0.94], scale: [1, 1, 0.5], color2: '#a8d86a' }, 7, 5); }
    });
    b.rotation.set(1.18, 0, 0.3); b.position.set(0, 0.5, 1.1); g.add(b, weeds(22, 1.3, 2.8, 5, 1.3)); return still(g, 1.7);
  },
  boat() { const g = new THREE.Group(), b = createStructure('boat'); b.rotation.set(0.12, 0.5, 0.52); b.position.y = 0.45; b.scale.setScalar(1.05); g.add(b, weeds(30, 1.2, 3.2, 8, 1.8)); const m = part('wild:mast', (B) => { B.tube([0, 0, 0], [0.7, 3.1, -0.3], 0.09, 0.06, 7, '#5a4434'); B.tube([0.4, 2.2, -0.9], [0.62, 2.4, 0.9], 0.05, 0.04, 6, '#6a5240'); }); m.position.y = 0.4; g.add(m); return still(g, 2.4); },
  jar() { const g = part('wild:jars', (B) => { [[0, 0, 1.25, 0], [1.3, 0.5, 1, 0], [-1.2, 0.4, 0.9, 0.6], [0.4, -1.4, 1.1, 0], [-0.9, -1.1, 0.75, 0], [1.6, -0.9, 0.85, -0.9], [-0.3, 1.5, 0.95, 0], [1.1, 1.9, 0.7, 1.4], [-2.0, -0.4, 0.8, 0], [-1.7, 1.6, 0.65, 0]].forEach(([x, z, s, l], i) => jar(B, x, z, s, l, i)); }), q = new THREE.Group(); q.add(g, weeds(24, 1.4, 3.2, 11, 1.1)); return still(q, 1.6); },
  gate() {
    const g = new THREE.Group(); g.add(part('wild:gate', (B) => {
      for (const s of [1, -1]) { B.cyl(0.3, 0.36, 4.2, 10, '#7a4a40', { pos: [s * 1.9, 2.1, 0], color2: '#a86a52' }); B.cyl(0.55, 0.62, 0.4, 10, '#6f7a7c', { pos: [s * 1.9, 0.2, 0] }); B.box(0.24, 0.3, 1.6, '#5f8a78', { pos: [s * 1.9, 3.9, 0] }); for (let i = 0; i < 4; i++) B.orb(0.16, '#4f9a62', { pos: [s * 1.9 + 0.24 * Math.sin(i * 2), 0.8 + i * 0.7, 0.26 * Math.cos(i * 2)], scale: [1, 1.3, 0.6], color2: '#9ad070' }, 7, 5); }
      B.box(5.2, 0.34, 0.4, '#6a4238', { pos: [0, 4.2, 0] }); B.box(4.3, 0.24, 0.3, '#5f8a78', { pos: [0, 3.5, 0] });
      for (const s of [1, -1]) for (let i = -5; i <= 5; i++) B.tube([i * 0.54, 5.0, s * 0.1], [i * 0.57, 4.36, s * 1.2], 0.13, 0.13, 6, i % 2 ? '#4a6470' : '#5a7680'); B.box(6.1, 0.26, 0.34, '#8fa8aa', { pos: [0, 5.12, 0] });
    }), weeds(34, 1.5, 3.6, 14, 2.2)); return still(g, 5);
  },
  turtle() {
    const g = new THREE.Group(), b = part('wild:turtle', (B) => {
      B.orb(1, '#6a7a78', { pos: [0, 0.42, 0], scale: [1.15, 0.56, 1.45], color2: '#a4b8ac' }, 16, 8); B.orb(0.4, '#7a8a84', { pos: [0, 0.72, 1.55], scale: [0.85, 0.8, 1.15], color2: '#b4c4b4' }, 12, 8); B.tube([0, 0.45, 1.0], [0, 0.66, 1.4], 0.32, 0.28, 9, '#7a8a84');
      for (const s of [1, -1]) { B.orb(0.06, '#2c3432', { pos: [s * 0.22, 0.86, 1.8] }, 6, 5); for (const z of [0.9, -0.85]) B.orb(0.34, '#7a8a84', { pos: [s * 1.02, 0.2, z], scale: [1.25, 0.6, 1] }, 9, 6); }
      B.box(1.3, 2.4, 0.36, '#8a9a94', { pos: [0, 2.0, -0.1], color2: '#bccabc' }); B.box(1.55, 0.4, 0.56, '#a4b4a8', { pos: [0, 3.3, -0.1] }); B.orb(0.55, '#a4b4a8', { pos: [0, 3.46, -0.1], scale: [1.25, 0.55, 0.45] }, 12, 6);
      for (let i = 0; i < 10; i++) B.orb(0.18, '#4f9a62', { pos: [Math.sin(i * 2.4) * 0.66, 0.95 + i * 0.24, 0.1], scale: [1, 0.7, 0.5], color2: '#9ad070' }, 7, 5);
      for (let i = 0; i < 5; i++) for (let j = 0; j < 2 + (i % 2); j++) B.box(0.3, 0.035, 0.02, '#4c5854', { pos: [-0.28 + j * 0.3, 2.8 - i * 0.34, 0.09] });
    }); g.add(b, weeds(26, 1.8, 3.4, 17, 1.6)); return still(g, 3.6);
  },

  // ---- 여우굴: 나무뿌리 밑에 뚫린 굴
  den() {
    const g = new THREE.Group(); g.add(part('wild:den', (B) => {
      const c = { c0: '#5e4a36', c1: '#94784e', moss: '#6fae52', mossAmt: 0.62 };
      rockBlob(B, { p: [0, 0.32, -0.75], r: 1.15, s: [1.25, 0.86, 0.95], detail: 2, seed: 21, cuts: 6, ...c }); rockBlob(B, { p: [0.95, 0.2, 0.05], r: 0.6, s: [0.8, 1.1, 1], detail: 1, seed: 22, cuts: 5, ...c }); rockBlob(B, { p: [-0.95, 0.2, 0.05], r: 0.58, s: [0.8, 1.05, 1], detail: 1, seed: 23, cuts: 5, ...c }); rockBlob(B, { p: [0, 1.02, 0.05], r: 0.66, s: [1.7, 0.55, 0.9], detail: 1, seed: 24, cuts: 5, ...c });
      B.orb(0.5, '#120c0a', { pos: [0, 0.38, 0.08], scale: [1.05, 1.1, 0.7] }, 16, 10);
      for (const [a, b, d] of [[-0.62, 0.9, -0.5], [0.5, 1.0, 0.72], [-0.15, 1.12, -0.22], [0.2, 1.1, 0.95]]) limb(B, [[a, b, 0.35, 0.08], [(a + d) / 2, b * 0.55, 0.66, 0.06], [d, 0.02, 0.74 + Math.abs(d) * 0.2, 0.03]], { seg: 6, c0: '#4a3526', c1: '#7a5a3e' });
      B.orb(0.72, '#a88a5e', { pos: [0, -0.02, 0.85], scale: [1, 0.12, 0.8], color2: '#c8a878' }, 12, 4);
    }), leaves((B) => { const R = rng(9); for (let i = 0; i < 30; i++) { const a = R() * TAU, r = 1.0 + R() * 0.8, x = Math.sin(a) * r, z = Math.cos(a) * r - 0.5; if (z > 0.3 && Math.abs(x) < 0.8) continue; blade(B, [x, 0.02, z], [(R() - 0.5) * 0.9, 1, (R() - 0.5) * 0.9], 0.4 + R() * 0.4, 0.06, '#4f8a3a', '#b4d868', { bow: 0.25 }); } }));
    return still(g, 1.5, { seal: 0.8 });
  },

  // ---- 부적을 기다리는 것들
  lamp() { const q = createProp('lamp'); return { group: q.group, h: 2.7, seal: 1.7, set(on, now) { q.setState(on ? 1 : 0, true); if (!now) q.setState(1, true); }, update(dt) { q.update(dt); } }; },
  tree() {
    const g = new THREE.Group(), T = new Builder(), tips = [], b0 = '#3c2c28', b1 = '#6e5448';
    limb(T, [[0, -0.2, 0, 0.36], [0.06, 0.5, 0, 0.25], [-0.18, 1.2, 0.06, 0.21], [0.12, 1.9, 0, 0.17], [0.55, 2.5, -0.1, 0.11], [1.1, 2.9, -0.05, 0.05]], { seg: 9, c0: b0, c1: b1, streak: '#241a18', seed: 3 });
    const br = (...p) => { limb(T, p, { seg: 6, c0: b1, c1: '#8a6c5c' }); const e = p[p.length - 1]; tips.push(e); };
    br([0.02, 1.75, 0, 0.12], [-0.6, 2.35, 0.25, 0.08], [-1.3, 2.6, 0.3, 0.05], [-1.85, 3.0, 0.2, 0.02]); br([-0.1, 1.3, 0.05, 0.1], [0.4, 1.8, 0.7, 0.07], [0.5, 2.2, 1.35, 0.025]); br([0.4, 2.3, -0.06, 0.09], [0.3, 2.95, -0.6, 0.06], [0.0, 3.5, -0.9, 0.025]); br([-0.7, 2.38, 0.26, 0.06], [-0.9, 2.95, -0.2, 0.04], [-0.8, 3.45, -0.3, 0.02]); br([0.6, 2.52, -0.1, 0.07], [0.9, 3.2, 0.3, 0.045], [0.95, 3.7, 0.5, 0.02]); tips.push([1.15, 2.95, -0.05]);
    g.add(solid(T.build(), 0.02));
    // 꽃: 가지 끝마다 매화 무더기
    const S = new Builder(), K = new Cards(), blobs = [...tips.map(([x, y, z], i) => [x, y, z, 0.5 + (i % 3) * 0.1]), [0.2, 2.9, 0.1, 0.55], [-0.5, 2.62, 0.1, 0.42], [0.95, 2.95, -0.1, 0.46], [-1.3, 2.72, 0.3, 0.4], [0.45, 1.98, 0.95, 0.34]];
    for (const [i, [x, y, z, r]] of blobs.entries()) leafCanopy(S, K, [[x, y, z, r, 0.78], [x + r * 0.5 * Math.sin(i * 2.4), y + r * 0.16, z + r * 0.5 * Math.cos(i * 2.4), r * 0.7, 0.8]], { c0: '#ff9cc0', c1: '#ffe2ee', hi: '#ffffff', dark: '#e0709c', core: '#f090b4', bend: 0.4, flat: 0.1, lump: 0.1, seed: 7 + i, detail: 1, cards: 1, inner: 1, size: 0.5, cells: LEAF.blossom });
    const f = new THREE.Mesh(joinLeaves([S.empty ? null : S.build()], K, 1), leafMaterial(SWAY_TREE)); f.castShadow = true; g.add(f); let k = 0, want = 0;
    return { group: g, h: 3.6, seal: 1.9, set(on, now) { want = on ? 1 : 0; if (now) k = want; f.visible = k > 0.01; }, update(dt) { if (k !== want) { k = Math.min(want, k + dt / 1.7); f.visible = true; const e = 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2; f.scale.set(e, 0.25 + 0.75 * e, e); f.position.y = (1 - e) * 1.6; } else if (want) { f.scale.setScalar(1); f.position.y = 0; } } };
  },
  fog() {
    // 짙은 안개 덩이: 늘 카메라를 보는 뭉치 수십. 걷히면 흩어지고 나비 떼가 남는다
    const g = new THREE.Group(), n = 46, R = rng(31), at = new Float32Array(n * 4), sd = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const a = R() * TAU, r = Math.sqrt(R()) * 2.7; at.set([Math.sin(a) * r, 0.5 + R() * 2.5 * (1 - r / 5), Math.cos(a) * r, 1.0 + R() * 0.8], i * 4); sd.set([R(), R(), R(), R()], i * 4); }
    const q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); q.setIndex([0, 1, 2, 2, 1, 3]); q.setAttribute('aAt', new THREE.InstancedBufferAttribute(at, 4)); q.setAttribute('aSeed', new THREE.InstancedBufferAttribute(sd, 4)); q.instanceCount = n;
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uK: { value: 0 }, uCol: { value: new THREE.Color('#dfe8f0') } },
      vertexShader: `attribute vec4 aAt; attribute vec4 aSeed; uniform float uT; uniform float uK; varying vec2 vQ; varying vec2 vS;
        void main(){ float a = uT * (0.18 + aSeed.x * 0.2) + aSeed.y * 6.28 + uK * uK * 7.0; float o = 1.0 + uK * 2.6; vec3 p = vec3(aAt.x * cos(a * 0.35) - aAt.z * sin(a * 0.35), aAt.y, aAt.x * sin(a * 0.35) + aAt.z * cos(a * 0.35)); p.xz *= o; p.y += uK * 4.0 * aSeed.z + sin(a * 2.0) * 0.12;
          vec4 mv = modelViewMatrix * vec4(p, 1.0); mv.xy += position.xy * aAt.w * (1.0 + 0.6 * uK); vQ = position.xy; vS = vec2(aSeed.w, aAt.y); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform float uK; uniform float uT; uniform vec3 uCol; varying vec2 vQ; varying vec2 vS;
        void main(){ float r = length(vQ) + 0.12 * sin(atan(vQ.y, vQ.x) * 5.0 + vS.x * 20.0 + uT * 0.6); float a = smoothstep(1.0, 0.15, r) * 0.42 * (1.0 - uK); if (a < 0.01) discard; gl_FragColor = vec4(uCol * (0.86 + 0.14 * smoothstep(0.0, 3.0, vS.y)), a);
        #include <colorspace_fragment>
        }` });
    const m = new THREE.Mesh(q, mat); m.frustumCulled = false; m.renderOrder = 4;
    const fly = butterflies(12, 2.6), base = part('wild:foglog', (B) => { rockBlob(B, { p: [0.4, 0.2, 0.2], r: 0.6, s: [1.3, 0.7, 1], detail: 1, seed: 51, cuts: 6, c0: '#66707a', c1: '#aab4b0', moss: '#6aa05a', mossAmt: 0.6 }); limb(B, [[-1.4, 0.18, -0.4, 0.26], [-0.2, 0.24, -0.7, 0.24], [1.3, 0.3, -0.9, 0.18]], { seg: 9, c0: '#5a4436', c1: '#7a6048', cap: 'flat', capStart: 'flat' }); });
    g.add(base, m, fly.group); let k = 0, want = 0; fly.group.visible = false;
    return { group: g, h: 3, seal: 1.5, mat, set(on, now) { want = on ? 1 : 0; if (now) k = want; m.visible = k < 1; fly.group.visible = want === 1; if (!now) fly.burst(); }, update(dt) { mat.uniforms.uT.value += dt; if (k !== want) { k = Math.min(1, k + dt / 1.6); m.visible = k < 1; } mat.uniforms.uK.value = ease(k); if (want) fly.update(dt); } };
  },
  jang() {
    const q = createProp('totem'), g = new THREE.Group(), body = q.group.children[0], glow = q.group.children[1]; g.add(q.group);
    const lids = part('wild:lids', (B) => { for (const s of [1, -1]) { B.orb(0.165, '#9a6a42', { pos: [s * 0.2, 2.06, 0.35], scale: [1.04, 1.04, 0.6], color2: '#b9824f' }, 12, 8); B.tube([s * 0.06, 2.0, 0.46], [s * 0.34, 2.0, 0.4], 0.022, 0.016, 5, '#3a2618'); } B.orb(0.09, '#1c120e', { pos: [0, 1.38, 0.44], scale: [1.4, 0.8, 0.4] }, 10, 6); }, false); body.add(lids);
    const char = part('wild:char', (B) => { B.tube([0.32, 2.5, 0.3], [0.2, 1.7, 0.46], 0.05, 0.03, 5, '#2a2220'); B.tube([0.2, 1.7, 0.46], [0.34, 1.0, 0.4], 0.035, 0.02, 5, '#2a2220'); B.tube([0.22, 1.75, 0.46], [-0.1, 1.2, 0.46], 0.03, 0.012, 5, '#2a2220'); }, false); body.add(char);
    let on = false, z = 0;
    return { group: g, h: 3, seal: 2, sleepy: () => !on, set(v, now, game, at) { on = v; lids.visible = !v; char.visible = v; glow.visible = v; if (v) q.setState(1, now, game, at); }, update(dt) { q.update(dt); if (!on) { z += dt; body.rotation.z = 0.07 + Math.sin(z * 0.9) * 0.035; body.children.forEach((c) => { if (c.children.length === 0 || c === lids || c === char) return; }); } } };
  },
  mirror() {
    const g = new THREE.Group(); g.add(part('wild:mirror', (B) => {
      rockBlob(B, { p: [0, 0.22, 0], r: 0.95, s: [1.25, 0.5, 0.95], detail: 2, seed: 71, cuts: 7, c0: '#6c7282', c1: '#c4c8c8', moss: '#5f9a5a', mossAmt: 0.45 });
      B.cyl(1.1, 1.16, 0.26, 32, '#8c929e', { pos: [0, 1.5, 0], rot: [PI / 2 - 0.24, 0, 0], color2: '#c8ccd0' }); B.add(new THREE.TorusGeometry(1.03, 0.09, 8, 40), '#aab0b8', { pos: [0, 1.535, 0.14], rot: [-0.24, 0, 0] });
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, x = Math.sin(a) * 1.03, y = Math.cos(a) * 1.03; B.orb(0.085, '#dfe2e2', { pos: [x, 1.535 + y * 0.97, 0.2 - y * 0.24] }, 8, 6); }
    }));
    const mat = new THREE.ShaderMaterial({ transparent: false, uniforms: { uT: { value: 0 }, uK: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uT; uniform float uK; varying vec2 v; float c(vec2 p, vec2 o, float r){ return smoothstep(r, r * 0.55, length(p - o)); }
        void main(){ float d = length(v); vec3 sky = mix(vec3(0.10, 0.15, 0.30), vec3(0.30, 0.38, 0.55), 0.5 + 0.5 * v.y) + 0.10 * smoothstep(0.03, 0.0, abs(v.x + v.y * 0.6 - 0.25 + 0.04 * sin(uT))); 
          float sp = pow(max(0.0, sin(v.x * 37.0 + 1.0) * sin(v.y * 41.0 + 2.0)), 24.0) * (0.6 + 0.4 * sin(uT * 2.0 + v.x * 20.0)); sky += sp * 0.7;
          float m = smoothstep(0.80, 0.77, d); float cr = c(v, vec2(-0.22, 0.24), 0.26) * 0.5 + c(v, vec2(0.28, 0.02), 0.2) * 0.42 + c(v, vec2(-0.08, -0.32), 0.3) * 0.4 + c(v, vec2(0.36, 0.42), 0.12) * 0.4; vec3 moon = mix(vec3(1.0, 0.97, 0.80), vec3(0.93, 0.80, 0.50), cr); moon *= 1.02 - 0.25 * d * d;
          vec3 col = mix(sky, sky + vec3(0.5, 0.45, 0.3) * smoothstep(1.0, 0.75, d), uK); col = mix(col, moon, m * uK); gl_FragColor = vec4(col, 1.0); }` });
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.97, 40), mat); face.position.set(0, 1.535, 0.15); face.rotation.x = -0.24; const h = halo(3.4, '#ffe9a8', 0); g.add(face, h); let k = 0, want = 0;
    return { group: g, h: 2.7, seal: 1.5, set(on, now) { want = on ? 1 : 0; if (now) k = want; }, update(dt) { mat.uniforms.uT.value += dt; if (k !== want) k = Math.min(1, k + dt / 1.2); mat.uniforms.uK.value = ease(k); h.material.opacity = 0.5 * k; } };
  },
  chart() {
    const g = new THREE.Group(), P = CHART.map(([x, y]) => [(x - 0.5) * 2.5, (0.5 - y) * 1.6 + 1.62]);
    g.add(part('wild:chart', (B) => {
      const w = 1.72, prof = [[-w, 0.1], [-w * 0.98, 1.6], [-w * 0.7, 2.6], [-0.1, 2.95], [w * 0.62, 2.72], [w * 0.98, 1.9], [w * 0.94, 0.1]]; B.prism(prof, 0.5, '#5c6478', { pos: [0, -0.1, -0.02], rot: [-0.1, 0, 0], color2: '#a8b0bc' });
      for (const [x, y] of P) B.cyl(0.075, 0.075, 0.03, 12, '#20242e', { pos: [x, y - 0.1, 0.24 - (y - 0.1) * 0.1], rot: [PI / 2 - 0.1, 0, 0] });
      for (const [x, z, r, s] of [[-1.5, 0.5, 0.5, 81], [1.4, 0.45, 0.42, 82], [0.4, 0.7, 0.24, 83]]) rockBlob(B, { p: [x, r * 0.35, z], r, s: [1.2, 0.75, 1], detail: 1, seed: s, cuts: 6, c0: '#5c6478', c1: '#a8b0bc', moss: '#6aa05a', mossAmt: 0.5 });
    }));
    // 돌에 박힌 별과 하늘에 떠오르는 별자리
    const star = new THREE.Group(), dots = new Builder(), z = (y) => 0.27 - (y - 0.1) * 0.1; P.forEach(([x, y], i) => dots.add(new THREE.OctahedronGeometry(i % 4 === 0 ? 0.085 : 0.06, 0), i % 3 ? '#fff4cc' : '#d8c8ff', { pos: [x, y - 0.1, z(y)] })); star.add(new THREE.Mesh(dots.build(), glowMaterial()));
    const pos = []; for (const [a, b] of CHART_LINES) pos.push(P[a][0], P[a][1] - 0.1, z(P[a][1]), P[b][0], P[b][1] - 0.1, z(P[b][1])); const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); const lm = new THREE.LineBasicMaterial({ color: '#cbbcff', transparent: true, opacity: 0.9 }); star.add(new THREE.LineSegments(lg, lm)); g.add(star);
    const sky = star.clone(); sky.children.forEach((c) => { c.material = c.material.clone(); c.material.transparent = true; }); sky.scale.setScalar(2.6); g.add(sky); let k = 0, want = 0, t = 0; const h = halo(3, '#c8b4ff', 0); g.add(h);
    return { group: g, h: 3, seal: 1.6, set(on, now) { want = on ? 1 : 0; if (now) k = want; star.visible = sky.visible = k > 0; }, update(dt) { t += dt; if (k !== want) { k = Math.min(1, k + dt / 1.8); star.visible = sky.visible = true; } const e = ease(k); star.scale.z = 1; sky.position.set(0, 0.4 + 2.6 * e, -1.2 * e); sky.scale.setScalar(1 + 1.6 * e); sky.children.forEach((c, i) => { c.material.opacity = e * (i ? 0.42 : 0.8) * (0.8 + 0.2 * Math.sin(t * 2 + i)); }); h.material.opacity = 0.4 * e; } };
  },
};
// 엎드린 범의 별자리
const CHART = [[0.06, 0.42], [0.14, 0.2], [0.24, 0.32], [0.2, 0.55], [0.38, 0.34], [0.58, 0.42], [0.78, 0.36], [0.86, 0.6], [0.7, 0.8], [0.46, 0.7], [0.3, 0.84], [0.93, 0.3], [0.98, 0.08], [0.55, 0.86]];
const CHART_LINES = [[0, 1], [1, 2], [2, 3], [3, 0], [2, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 13], [5, 9], [9, 10], [3, 9], [6, 11], [11, 12]];

// 나비 떼
export function butterflies(n = 10, rad = 2.4) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.5, 1, 0, -0.75, 0, 0, 0.55, 1, 0, 0.6, 0, 0, -0.5, -1, 0, -0.75, 0, 0, 0.55, -1, 0, 0.6], 3)); g.setIndex([0, 2, 1, 1, 2, 3, 4, 5, 6, 5, 7, 6]);
  const s = new Float32Array(n * 4); for (let i = 0; i < s.length; i++) s[i] = Math.random(); g.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n;
  const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uR: { value: rad }, uB: { value: 0 } },
    vertexShader: `attribute vec4 aS; uniform float uT; uniform float uR; uniform float uB; varying vec2 vW; varying float vC;
      void main(){ float t = uT * (0.5 + aS.x * 0.5) + aS.y * 40.0; vec3 c = vec3(sin(t) * uR * (0.4 + aS.z) + sin(t * 2.3) * 0.5, 1.2 + aS.w * 1.6 + sin(t * 1.7) * 0.5 + uB * (3.0 + 5.0 * aS.z), cos(t * 0.9) * uR * (0.4 + aS.x) + cos(t * 1.9) * 0.5); c.xz *= 1.0 + uB * 1.5;
        float yaw = t * 1.3 + aS.z * 6.0, f = sin(uT * (15.0 + aS.x * 8.0) + aS.y * 20.0) * 0.95 + 0.35; vec3 p = position * 0.14 * (0.8 + aS.w * 0.5); float w = abs(p.x); p.y += w * sin(f); p.x *= cos(f); float a = cos(yaw), b = sin(yaw); p = vec3(p.x * a + p.z * b, p.y, -p.x * b + p.z * a); vW = position.xz; vC = aS.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(p + c, 1.0); }`,
    fragmentShader: `varying vec2 vW; varying float vC; void main(){ float x = abs(vW.x); vec2 q = vec2(x - 0.52, vW.y + 0.32), r = vec2(x - 0.42, vW.y - 0.28); float d = min(length(q * vec2(1.0, 1.35)) - 0.44, length(r * vec2(1.0, 1.4)) - 0.36); if (d > 0.0 && x > 0.1) discard; vec3 c = vC < 0.4 ? vec3(1.0, 0.83, 0.36) : vC < 0.7 ? vec3(0.62, 0.8, 1.0) : vec3(1.0, 0.97, 0.94); c = mix(c, vec3(0.16, 0.12, 0.16), smoothstep(-0.12, -0.02, d) + step(x, 0.09)); gl_FragColor = vec4(c, 1.0); }` });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; const group = new THREE.Group(); group.add(m); let b = 0;
  return { group, burst() { b = 1; }, update(dt) { mat.uniforms.uT.value += dt; b *= Math.exp(-dt * 0.5); mat.uniforms.uB.value = b * Math.min(1, (1 - b) * 3 + 0.05); } };
}

// 바람기둥: 나선으로 감아 오르는 바람결
export function createDraft(h, r) {
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: Math.random() * 9 }, uA: { value: 0 }, uH: { value: h } },
    vertexShader: 'uniform float uH; varying vec2 v; varying float vD; void main(){ v = vec2(uv.x, uv.y * uH); vec3 p = position; p.xz *= 0.72 + 0.4 * uv.y; vec4 mv = modelViewMatrix * vec4(p, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform float uT; uniform float uA; uniform float uH; varying vec2 v; varying float vD;
      float line(float s, float seed, float w){ float x = fract(v.x * s + v.y * 0.045 - uT * 0.12 + seed); float y = fract(v.y * 0.055 - uT * 0.42 + seed * 7.3 + floor(v.x * s + v.y * 0.045 - uT * 0.12 + seed) * 0.37); return smoothstep(w, 0.0, abs(x - 0.5)) * smoothstep(0.0, 0.35, y) * smoothstep(0.75, 0.4, y); }
      void main(){ float a = line(3.0, 0.1, 0.035) + line(4.0, 0.6, 0.022) + line(2.0, 0.35, 0.05) * 0.8; a *= smoothstep(0.0, 2.5, v.y) * smoothstep(uH, uH * 0.7, v.y) * uA * smoothstep(1.5, 6.0, vD); if (a < 0.01) discard; gl_FragColor = vec4(vec3(1.0), a * 0.75); }` });
  const g = new THREE.CylinderGeometry(r, r, h, 40, 1, true); g.translate(0, h / 2, 0); const m = new THREE.Mesh(g, mat); m.renderOrder = 5; const q = new THREE.Mesh(g, mat); q.scale.set(0.5, 1, 0.5); q.rotation.y = 2; m.add(q); m.userData.mat = mat; return m;
}

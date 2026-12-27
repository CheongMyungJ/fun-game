// 무역길의 모형: 마을마다의 짐터, 길에 난 바퀴 자국, 돌·웅덩이·나뭇가지·풀, 떨어진 보따리
import * as THREE from 'three';
import { STOPS, DEPOTS, spotOn } from '@shared/caravan.js';
import { insideSolid } from '@shared/collision.js';
import { deckAt, walkable } from '@shared/world.js';
import { kit, Part, finishKit, makeGroup, cloth, plaque, paperLamp, addRoof, C } from '../models/structures.js';
import { rng, shade as shadeRaw } from '../models/util.js';
import { buildLoad } from '../models/ox.js';
import { baseAt } from '../engine/terrain.js';

const PI = Math.PI, TAU = PI * 2, shade = (c, k) => shadeRaw(c, k, 0.5), cache = new Map();
export const piece = (key, make) => { let e = cache.get(key); if (!e) { const K = kit(); make(new Part(K, 0, 0, 0, 0)); cache.set(key, (e = finishKit(K))); } return makeGroup(e, 'van_' + key); };
// 땅마다의 천과 지붕 빛깔
const LOOK = [
  { roof: 'thatch', tile: [C.thatchD, C.thatch], c: ['#3f7fb8', '#f7efda'], post: '#7a5234', sign: '#2f3b33' }, { roof: 'tile', tile: ['#aebccd', '#eef4fb', '#ffffff'], c: ['#b83a34', '#f4f0e8'], post: '#5e4a40', sign: '#3a2a2e' },
  { roof: 'thatch', tile: ['#c07a3c', '#f0b45e'], c: ['#e07a34', '#ffe2a0'], post: '#8a4a34', sign: '#4a2420' }, { roof: 'tile', tile: ['#3c3a72', '#6a68b4', '#d8d4f6'], c: ['#6a5ad0', '#e8e4ff'], post: '#4a4468', sign: '#241f44' },
];
// ---------------------------------------------------------------- 짐터: 지붕 하나, 쌓아 둔 짐, 소를 매는 말뚝과 여물통, 이름 적은 나무패
function depot(P, land) {
  const L = LOOK[land], w = L.post;
  for (const x of [-1.75, 1.75]) for (const z of [-1.05, 1.05]) { P.cyl(C.stoneD, 0.2, 0.24, 0.18, 9, x, 0.09, z); P.cyl(w, 0.085, 0.1, 2.35, 9, x, 1.3, z); }
  for (const z of [-1.05, 1.05]) P.box(w, 3.8, 0.13, 0.13, 0, 2.46, z); for (const x of [-1.75, 1.75]) P.box(w, 0.12, 0.12, 2.3, x, 2.36, 0);
  const T = L.tile; addRoof(P.K, L.roof === 'thatch' ? { tex: 'thatch', a: 2.5, b: 1.75, y0: 2.5, rise: 1.0, round: 3.2, thick: 0.24, sx: 8, sz: 6, color: T[0], color2: T[1], edge: shade(T[0], -0.04), under: C.woodL } : { a: 2.45, b: 1.7, y0: 2.52, rise: 0.95, lift: 0.3, thick: 0.16, sx: 8, sz: 6, color: T[0], color2: T[1], edge: T[1], under: C.woodL, ridge: T[2] });
  // 뒤쪽 널벽과 마루
  P.box(shade(w, 0.12), 3.42, 1.15, 0.07, 0, 0.92, -1.05); for (let i = 0; i < 8; i++) P.det(shade(w, -0.14), 0.02, 1.12, 0.012, -1.5 + i * 0.43, 0.92, -1.008);
  for (let i = 0; i < 6; i++) P.box(i % 2 ? '#a87c50' : '#b88a5a', 3.3, 0.1, 0.33, 0, 0.3, -0.84 + i * 0.335); for (const x of [-1.4, 0, 1.4]) P.box(shade(w, -0.1), 0.14, 0.26, 1.9, x, 0.13, 0);
  // 앞에 드리운 천 조각
  for (let i = 0; i < 7; i++) { const x = -1.5 + i * 0.5; cloth(P, [x - 0.23, 2.4, 1.14], [x + 0.23, 2.4, 1.14], 0.42, L.c[i % 2], 0.06, { nx: 1, ny: 2, cut: 0.08, ph: i * 0.4 }); }
  // 나무패: 짐터
  P.B.tube(P.p(2.5, 0, 0.9), P.p(2.5, 2.2, 0.9), 0.07, 0.06, 8, w); P.box(w, 0.9, 0.08, 0.08, 2.72, 2.08, 0.9); const Q = new Part(P.K, ...P.p(2.86, 0, 0.92), P.yaw); for (const s of [-0.18, 0.18]) Q.det(C.rope, 0.02, 0.16, 0.02, s, 1.96, 0); plaque(Q, '짐터', 0, 1.62, 0, 0.72, 0.4, L.sign, '#f6dc9a', 0);
  paperLamp(P, 1.75, 1.86, 1.28, land === 3 ? '#a08aff' : '#ff8a4a', '#fff0c8', 0.15);
  // 저울과 궤
  P.box('#7a3a2a', 0.62, 0.36, 0.42, 1.18, 0.53, 0.35); P.box('#8f4636', 0.66, 0.08, 0.46, 1.18, 0.74, 0.35); P.det('#e8b84c', 0.1, 0.12, 0.02, 1.18, 0.66, 0.585); P.B.tube(P.p(0.86, 0.79, 0.35), P.p(1.5, 0.83, 0.35), 0.016, 0.012, 6, '#5a4030'); P.cyl('#d8a84a', 0.13, 0.11, 0.025, 14, 0.9, 0.82, 0.42);
  // 여물통과 소 매는 말뚝
  P.B.tube(P.p(-2.75, 0, 1.2), P.p(-2.75, 1.15, 1.2), 0.075, 0.07, 8, w); P.B.tube(P.p(-4.1, 0, 1.2), P.p(-4.1, 1.15, 1.2), 0.075, 0.07, 8, w); P.B.tube(P.p(-4.3, 0.95, 1.2), P.p(-2.55, 0.95, 1.2), 0.05, 0.05, 8, shade(w, 0.1));
  P.box('#8a6a48', 1.2, 0.1, 0.5, -3.42, 0.2, 0.62); for (const z of [0.38, 0.86]) P.box('#9a7852', 1.2, 0.34, 0.07, -3.42, 0.4, z); for (const x of [-4.02, -2.82]) P.box('#9a7852', 0.07, 0.34, 0.5, x, 0.4, 0.62);
  const R = rng(77); for (let i = 0; i < 26; i++) P.K.D.box(0.018, 0.018, 0.3 + R() * 0.2, i % 3 ? '#e2c468' : '#b8d070', { ...P.o(-3.9 + R() * 0.98, 0.5 + R() * 0.1, 0.62 + (R() - 0.5) * 0.3, [(R() - 0.5) * 0.7, R() * 3, 0]) });
  // 돌에 기대어 둔 헌 바퀴
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; P.box('#8f6238', 0.08, 0.09, 0.28, 2.28, 0.68 + Math.sin(a) * 0.6, -0.55 + Math.cos(a) * 0.6, [-a + PI * 1.5, 0, 0]); } for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; P.B.tube(P.p(2.28, 0.68, -0.55), P.p(2.28, 0.68 + Math.sin(a) * 0.58, -0.55 + Math.cos(a) * 0.58), 0.024, 0.02, 6, '#a87848'); } P.cyl('#6a4632', 0.11, 0.11, 0.18, 10, 2.28, 0.68, -0.55, [0, 0, PI / 2]);
}
export const depotPiece = (land) => piece('depot' + land, (P) => depot(P, land));
// 짐터가 설 자리: 길옆 어느 쪽이든 트인 곳. [x, z, 바라보는 쪽]
const SOLID = [[0, 0, 1.5], [-1.4, 0, 1.0], [1.4, 0, 1.0], [-3.42, 0.8, 0.7], [2.4, 0.2, 0.5]];
const SPOTS = [];
export const depotAt = (i) => (SPOTS[i] ||= site(DEPOTS[i]));
function site(D) {
  let best = null, bs = 1e9; const c = Math.cos(D.r), s = Math.sin(D.r);
  for (const side of [1, -1]) for (const along of [0, -3, 3, -6, 6]) for (const off of [4.6, 5.4, 6.4]) {
    const x = D.x + c * side * off + s * along, z = D.z - s * side * off + c * along, r = Math.atan2(D.x + s * along - x, D.z + c * along - z), cr = Math.cos(r), sr = Math.sin(r); let bad = Math.abs(along) * 0.12 + off * 0.1;
    for (const [lx, lz, rad] of [...SOLID, [0, 2.2, 0.6]]) { const px = x + lx * cr + lz * sr, pz = z - lx * sr + lz * cr; if (insideSolid(px, pz, rad)) bad += 5; if (!walkable(px, pz) || deckAt(px, pz, 3) > -Infinity) bad += 8; bad += Math.abs(baseAt(px, pz) - baseAt(x, z)) * 1.2; }
    if (bad < bs) { bs = bad; best = [x, z, r]; }
  }
  return best;
}
export const depotSolids = (i) => { const [x, z, r] = depotAt(i); return SOLID.map(([lx, lz, q]) => [x + lx * Math.cos(r) + lz * Math.sin(r), z - lx * Math.sin(r) + lz * Math.cos(r), q]); };
export const depotFront = (i) => { const [x, z, r] = depotAt(i); return [x + 0.15 * Math.cos(r) + 2.6 * Math.sin(r), z - 0.15 * Math.sin(r) + 2.6 * Math.cos(r)]; };
export function buildDepot(i) {
  const D = DEPOTS[i], S = STOPS[D.s], [x, z, r] = depotAt(i), root = new THREE.Group(), g = depotPiece(S.land), y = baseAt(x, z); root.name = 'depot'; root.add(g);
  // 마루에 그 고을의 짐을 쌓아 둔다
  const PUT = [[0, -1.15, 0.36, -0.5, 0.1], [0, -1.1, 0.36, 0.1, -0.2], [0, -0.62, 0.36, -0.62, 0.3], [1, -0.2, 0.36, -0.55, -0.1], [1, 0.22, 0.36, -0.1, 0.2], [2, 0.72, 0.36, -0.62, -0.1], [0, -1.12, 0.76, -0.42, 0.6]];
  for (const [n, lx, ly, lz, a] of PUT) { const k = S.goods[n].k; if (ly > 0.5 && k === 'f') continue; const m = buildLoad(k); m.position.set(lx, ly, lz); m.rotation.y = a; root.add(m); }
  // 땅이 기울었으면 가장 낮은 데까지 내려 심는다
  const low = Math.min(...SOLID.map(([lx, lz]) => baseAt(x + lx * Math.cos(r) + lz * Math.sin(r), z - lx * Math.sin(r) + lz * Math.cos(r)))); root.position.set(x, y + Math.max(-0.5, (low - y) * 0.6), z); root.rotation.y = r;
  const to = (lx, lz) => [x + lx * Math.cos(r) + lz * Math.sin(r), z - lx * Math.sin(r) + lz * Math.cos(r)];
  return { i, root, x, z, r, y, man: to(0.15, 1.75), front: to(0.15, 2.6), lamp: { x: to(1.75, 1.5)[0], y: y + 1.9, z: to(1.75, 1.5)[1], s: 0.7 } };
}

// ---------------------------------------------------------------- 길에 놓인 것
const BUMP = {
  rock(P) { const R = rng(12); P.rock(0.62, 0, 0.2, 0, [1, 0.8, 1.1], 31, C.stoneD, C.stoneL); P.rock(0.4, 0.62, 0.12, 0.2, [1, 0.8, 1], 32, C.stoneD, C.stone); P.rock(0.34, -0.58, 0.1, -0.22, [1, 0.7, 1], 33, C.stoneD, C.stoneL); for (let i = 0; i < 6; i++) { const a = R() * 6; P.rock(0.12 + R() * 0.07, Math.sin(a) * 0.95, 0.04, Math.cos(a) * 0.9, [1, 0.7, 1], 40 + i, C.stoneD, C.stone); } },
  hole(P) { P.K.D.cyl(1.16, 1.16, 0.03, 22, '#8a6a4a', { pos: P.p(0, 0.012, 0) }); P.K.D.cyl(1.0, 1.0, 0.03, 22, '#5e4836', { pos: P.p(0, 0.022, 0) }); P.K.D.cyl(0.82, 0.82, 0.03, 22, '#5a86a8', { pos: P.p(0.03, 0.032, 0) }); P.K.D.cyl(0.52, 0.52, 0.03, 18, '#86b4d0', { pos: P.p(-0.1, 0.036, 0.1) }); for (let i = 0; i < 9; i++) { const a = i * 0.7; P.rock(0.13 + (i % 3) * 0.03, Math.sin(a) * 1.08, 0.03, Math.cos(a) * 1.08, [1.3, 0.55, 1], 60 + i, '#7a5a3e', '#a08058'); } },
  log(P) { P.B.tube(P.p(-1.35, 0.17, 0.1), P.p(1.3, 0.15, -0.08), 0.17, 0.12, 9, '#7e5638'); P.K.D.cyl(0.14, 0.14, 0.02, 9, '#e2bd86', { ...P.o(-1.36, 0.17, 0.1, [0, 0, PI / 2]) }); for (const [x, y, z, a] of [[0.35, 0.55, 0.42, 1], [0.8, 0.5, -0.5, -1], [-0.4, 0.62, -0.25, -1]]) P.B.tube(P.p(x - 0.2, 0.18, 0), P.p(x, y, z * a * a), 0.055, 0.025, 6, '#8f6644'); for (let i = 0; i < 9; i++) P.cone(i % 2 ? '#5f9a4a' : '#7ab05a', 0.09, 0.3, 5, 0.3 + (i % 5) * 0.16, 0.5 + (i % 3) * 0.08, (i % 2 ? 0.42 : -0.42) + (i % 4) * 0.05, [i, 0, i * 0.7]); },
  grass(P) { for (let i = 0; i < 26; i++) { const a = i * 2.4, d = 0.09 + i * 0.024; P.cone(['#6fc04a', '#8ed45a', '#58a83e'][i % 3], 0.07, 0.62 + (i % 4) * 0.12, 4, Math.sin(a) * d, 0.3, Math.cos(a) * d, [Math.cos(a) * d * 0.7, 0, -Math.sin(a) * d * 0.7]); } for (let i = 0; i < 7; i++) { const a = i * 0.9; P.orb(i % 2 ? '#ffffff' : '#ffd86a', 0.055, Math.sin(a) * 0.45, 0.62 + (i % 3) * 0.08, Math.cos(a) * 0.45); } },
};
export const buildBump = (k) => piece('bump_' + k, BUMP[k]);
export const buildPack = () => piece('pack', (P) => {
  P.B.sweep([[0, 0.3], [0.1, 0.42], [0.28, 0.42], [0.42, 0.26], [0.5, 0.1]].map(([y, r]) => ({ p: P.p(0, y, 0), r, col: '#c8553a' })), { seg: 14, capStart: 'flat', capEnd: 'round' }); for (const s of [1, -1]) { P.B.tube(P.p(0, 0.48, 0), P.p(s * 0.24, 0.66, 0.06), 0.07, 0.02, 7, '#d8694a'); P.orb('#d8694a', 0.1, s * 0.13, 0.56, 0.03, [1.3, 0.8, 0.8]); }
  P.orb('#e88060', 0.09, 0, 0.5, 0); for (let i = 0; i < 6; i++) P.K.D.orb(0.05, '#f6d8a0', { pos: P.p(Math.sin(i * 1.05) * 0.4, 0.2, Math.cos(i * 1.05) * 0.4), scale: [1, 1, 0.3] }, 8, 6);
});
// 산적이 둘러멘 짐
export const buildLoot = (k) => { const g = new THREE.Group(), m = buildLoad(k); m.scale.setScalar(0.92); m.rotation.y = PI / 2; m.position.set(0, 1.12, -0.42); g.add(m); return g; };

// ---------------------------------------------------------------- 바퀴 자국: 앞뒤로 이어지는 두 줄. 수레가 나아가는 대로 다시 깐다
let _rut = null;
function rutTex() {
  if (_rut) return _rut; const cv = document.createElement('canvas'); cv.width = 128; cv.height = 256; const c = cv.getContext('2d'), R = rng(5), G = c.createLinearGradient(0, 0, 128, 0);
  G.addColorStop(0, 'rgba(255,240,205,0)'); G.addColorStop(0.2, 'rgba(255,240,205,0.2)'); G.addColorStop(0.8, 'rgba(255,240,205,0.2)'); G.addColorStop(1, 'rgba(255,240,205,0)'); c.fillStyle = G; c.fillRect(0, 0, 128, 256);
  for (const x of [34, 94]) { const g = c.createLinearGradient(x - 11, 0, x + 11, 0); g.addColorStop(0, 'rgba(92,62,38,0)'); g.addColorStop(0.35, 'rgba(92,62,38,0.3)'); g.addColorStop(0.65, 'rgba(92,62,38,0.3)'); g.addColorStop(1, 'rgba(92,62,38,0)'); c.fillStyle = g; c.fillRect(x - 11, 0, 22, 256); }
  c.fillStyle = 'rgba(110,78,48,0.22)'; for (let i = 0; i < 46; i++) { c.beginPath(); c.ellipse(20 + R() * 88, R() * 256, 1 + R() * 3, 1 + R() * 2.500, 0, 0, TAU); c.fill(); }
  _rut = new THREE.CanvasTexture(cv); _rut.colorSpace = THREE.SRGBColorSpace; _rut.wrapT = THREE.RepeatWrapping; _rut.anisotropy = 4; return _rut;
}
export class Ruts {
  constructor(scene, n = 74) {
    this.n = n; const g = (this.geo = new THREE.BufferGeometry()), idx = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 9), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 6), 2)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 12), 4));
    for (let i = 0; i < n - 1; i++) for (const k of [0, 1]) { const a = i * 3 + k; idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); } g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: rutTex(), vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; this.mesh.receiveShadow = true; scene.add(this.mesh); this.at = -99;
    const nn = new Float32Array(n * 9); for (let i = 1; i < nn.length; i += 3) nn[i] = 1; g.setAttribute('normal', new THREE.BufferAttribute(nn, 3));
  }
  // d 를 가운데로 back 뒤에서 ahead 앞까지
  lay(w, d, back = 26) {
    if (Math.abs(d - this.at) < 5) return; this.at = d; const { n } = this, P = this.geo.attributes.position, U = this.geo.attributes.uv, K = this.geo.attributes.color, d0 = Math.max(0, d - back), step = 1.6;
    for (let i = 0; i < n; i++) { const q = Math.min(w.len, d0 + i * step), [x, z, r] = spotOn(w, q), c = Math.cos(r), s = Math.sin(r), a = Math.min(1, i / 5, (n - 1 - i) / 14) * (q >= w.len ? 0 : 1); for (let k = 0; k < 3; k++) { const o = (k - 1) * 1.45, px = x + c * o, pz = z - s * o; P.setXYZ(i * 3 + k, px, baseAt(px, pz) + 0.055, pz); U.setXY(i * 3 + k, k / 2, q / 4.4); K.setXYZW(i * 3 + k, 1, 1, 1, a); } }
    P.needsUpdate = U.needsUpdate = K.needsUpdate = true;
  }
  dispose() { this.mesh.removeFromParent(); this.geo.dispose(); this.mesh.material.dispose(); }
}

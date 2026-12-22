// 풀·들꽃: 플레이어 둘레의 칸(8m)마다 풀포기를 심고, 걸어가면 뒤쪽 칸을 앞쪽으로 옮겨 다시 심는다.
// 한 겹(풀/꽃)이 그리기 호출 하나. 흔들림·밟힘·거리별 솎아내기는 정점 셰이더가 한다.
import * as THREE from 'three';
import { makeToon, wind } from '../models/util.js';
import { heightAt, groundInfo } from './terrain.js';
import { biomeAt, deckHeight, WORLD } from '@shared/world.js';
import { hash2 } from '@shared/noise.js';

const CELL = 8;
const TIERS = {
  low: { r: 3, grass: 26, flower: 4, far: 22 },
  mid: { r: 4, grass: 64, flower: 8, far: 33 },
  high: { r: 5, grass: 96, flower: 11, far: 42 },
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
  nether: { d: 0.22, h: 0.75, f: 0.9, cols: ['#ff3a2a', '#ff5a48', '#e8283a'] },      // 마른 풀 사이로 핀 붉은 꽃무릇
  altar: { d: 0.16, h: 0.6, f: 0.5, cols: ['#fff3c0', '#ffffff'] },
};
for (const b of Object.values(BIOME)) b.cols = b.cols.map(lin);

// ---------------------------------------------------------------- 지오메트리
function push(arr, ...v) { for (const x of v) arr.push(x); }

// 풀포기: 바깥으로 휘는 잎 다섯 장
function tuftGeometry() {
  const pos = [], col = [], mixA = [], idx = [];
  const blades = 4;
  for (let b = 0; b < blades; b++) {
    const a = (b / blades) * Math.PI * 2 + (b % 2) * 0.5;
    const dx = Math.sin(a), dz = Math.cos(a);          // 잎이 눕는 방향
    const sx = dz, sz = -dx;                           // 잎 너비 방향
    const r0 = 0.03 + (b % 3) * 0.03, h = 0.2 + ((b * 7) % 5) * 0.04, lean = 0.12 + ((b * 3) % 4) * 0.04;
    const w0 = 0.062, w1 = 0.046;
    const o = pos.length / 3;
    const bx = dx * r0, bz = dz * r0;
    // 잎 한 장 = 삼각형 둘(밑변 → 한쪽으로 휜 허리 → 끝): 낫처럼 휜 잎
    push(pos, bx - sx * w0, 0, bz - sz * w0, bx + sx * w0, 0, bz + sz * w0);
    const side = b % 2 ? 1 : -1;
    const mx = bx + dx * lean * 0.3 + sx * w1 * side, mz = bz + dz * lean * 0.3 + sz * w1 * side;
    push(pos, mx, h * 0.58, mz);
    push(pos, bx + dx * lean, h, bz + dz * lean);
    push(col, 0.97, 0.99, 0.97, 0.97, 0.99, 0.97, 1.1, 1.1, 0.98, 1.28, 1.24, 0.92);
    push(mixA, 1, 1, 1, 1);
    if (side > 0) push(idx, o, o + 1, o + 2, o, o + 2, o + 3);
    else push(idx, o, o + 1, o + 2, o + 1, o + 3, o + 2);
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
  const m = makeToon({ rim: 0, side: THREE.DoubleSide });
  const base = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    base(sh, r);
    sh.uniforms.uTime = wind.uTime;
    sh.uniforms.uFocus = shared.uFocus;
    sh.uniforms.uRange = shared.uRange;
    // 양면 재질은 뒷면 법선을 뒤집어 어둡게 만든다 → 앞뒤 모두 위쪽 법선 그대로 쓴다
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n\tnormal = normalize( vNormal );');
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 aTuft;
attribute vec4 aTint;
attribute float aMix;
uniform float uTime;
uniform vec3 uFocus;
uniform vec2 uRange;`)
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
		float gh = transformed.y;
		// 바람: 잔 떨림 + 들판을 훑고 가는 큰 물결
		float gp = uTime * 1.7 + aTuft.x * 0.37 + aTuft.z * 0.29;
		float gust = sin( uTime * 0.8 + aTuft.x * 0.11 - aTuft.z * 0.07 ) * 0.5 + 0.5;
		transformed.x += ( sin( gp ) * 0.1 + gust * 0.3 ) * gh;
		transformed.z += ( cos( gp * 0.83 ) * 0.08 + gust * 0.12 ) * gh;
		// 밟으면 바깥으로 눕는다
		float gpush = ( 1.0 - smoothstep( 0.25, 1.0, gl ) ) * gh;
		transformed.xz += normalize( gd + vec2( 0.0001 ) ) * gpush * 1.1;
		transformed.y -= gpush * 0.45;
		transformed += aTuft.xyz;
	}`);
  };
  m.customProgramCacheKey = () => 'grass';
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
  if (Math.abs(x) > WORLD.bound + 10 || Math.abs(z) > WORLD.bound + 10) return 0;
  groundInfo(x, z, out);
  if (out[3] > 0.3) return 0;
  const h = heightAt(x, z);
  if (h < 0.3 || deckHeight(x, z) > h) return 0;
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
    const k = 0.94 + v * 0.14;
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

// ---------------------------------------------------------------- 바깥에서 쓰는 것
export class Grass {
  constructor(scene, quality = 'mid') {
    this.scene = scene;
    this.shared = { uFocus: { value: new THREE.Vector3() }, uRange: { value: new THREE.Vector2(10, 30) } };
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
    ];
    for (const l of this.layers) l.build(this.scene, t.r);
    this.shared.uRange.value.set(Math.min(11, t.far * 0.4), t.far);
    this.cx = null;
  }
  // (x, y, z): 플레이어 발 위치
  update(x, y, z) {
    this.shared.uFocus.value.set(x, y, z);
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    const first = this.cx === null || Math.abs(cx - this.cx) > 2 || Math.abs(cz - this.cz) > 2;
    this.cx = cx; this.cz = cz;
    for (const l of this.layers) l.update(cx, cz, first ? 1e9 : 10);
  }
}

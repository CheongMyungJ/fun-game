// 지형: 높이 캐시, 청크 메시, 물.
import * as THREE from 'three';
import { WORLD, terrainHeight, deckHeight, TOWNS, biomeAt, roadDist, HILL, MARSH } from '@shared/world.js';
import { vnoise, smoothstep, clamp, lerp } from '@shared/noise.js';
import { MAX_WADE_DEPTH } from '@shared/constants.js';

export const CELL = 3;                       // 격자 한 칸(m)
export const GRID = WORLD.size / CELL;       // 384 칸
export const CHUNK_CELLS = 32;               // 청크 한 변 32칸 = 96m
export const CHUNK_SIZE = CHUNK_CELLS * CELL;
export const CHUNKS = GRID / CHUNK_CELLS;    // 12 x 12
const N = GRID + 1;
const HALF = WORLD.half;

let H = null;        // 높이 격자
let C = null;        // 꼭짓점 색 격자

const nextFrame = () => new Promise((r) => setTimeout(r, 0));

// ------------------------------------------------------------ 높이 조회
export function heightAt(x, z) {
  const fx = (x + HALF) / CELL, fz = (z + HALF) / CELL;
  if (!H || fx < 0 || fz < 0 || fx >= GRID || fz >= GRID) return terrainHeight(x, z);
  const ix = Math.floor(fx), iz = Math.floor(fz);
  const tx = fx - ix, tz = fz - iz;
  const i = iz * N + ix;
  const ha = H[i], hc = H[i + 1], hb = H[i + N], hd = H[i + N + 1];
  // 메시의 삼각형 분할(대각선 b–c)과 같은 보간
  if (tx + tz <= 1) return ha + (hc - ha) * tx + (hb - ha) * tz;
  return hd + (hb - hd) * (1 - tx) + (hc - hd) * (1 - tz);
}
export function groundAt(x, z) {
  return Math.max(heightAt(x, z), deckHeight(x, z));
}
export function canWalk(x, z) {
  return Math.abs(x) < WORLD.bound && Math.abs(z) < WORLD.bound && groundAt(x, z) > -MAX_WADE_DEPTH;
}
// 지면 법선(장판·그림자 정렬용)
const _n = new THREE.Vector3();
export function normalAt(x, z, out = _n) {
  const e = 1.5;
  const hx = heightAt(x + e, z) - heightAt(x - e, z);
  const hz = heightAt(x, z + e) - heightAt(x, z - e);
  return out.set(-hx, 2 * e, -hz).normalize();
}

// ------------------------------------------------------------ 색
const COL = {
  plains: [0.47, 0.63, 0.31], pine: [0.34, 0.52, 0.28], bamboo: [0.48, 0.66, 0.34], pass: [0.56, 0.58, 0.36],
  maple: [0.66, 0.58, 0.32], marsh: [0.36, 0.46, 0.3], ruins: [0.52, 0.55, 0.45], hill: [0.36, 0.33, 0.38],
  sand: [0.84, 0.77, 0.58], bed: [0.36, 0.42, 0.36], rock: [0.52, 0.5, 0.46], dirt: [0.69, 0.57, 0.39],
  town: [0.74, 0.65, 0.47], summit: [0.3, 0.28, 0.32], mud: [0.32, 0.34, 0.26],
};
const tmp = [0, 0, 0];
function mix(a, b, t) { tmp[0] = a[0] + (b[0] - a[0]) * t; tmp[1] = a[1] + (b[1] - a[1]) * t; tmp[2] = a[2] + (b[2] - a[2]) * t; return tmp; }

function colorAt(x, z, h, slope) {
  const bi = biomeAt(x, z);
  let c = mix(COL.plains, COL[bi.biome] || COL.plains, smoothstep(0, 0.3, bi.w)).slice();
  // 얼룩
  const n = vnoise(x / 14, z / 14, 77) * 0.6 + vnoise(x / 4.5, z / 4.5, 78) * 0.4;
  const k = 0.88 + n * 0.24;
  c[0] *= k; c[1] *= k; c[2] *= k;
  // 높은 곳은 조금 메마르게
  if (h > 22) c = mix(c, [0.5, 0.55, 0.36], smoothstep(22, 42, h) * 0.5).slice();
  // 가파른 곳은 바위
  if (slope > 0.55) c = mix(c, COL.rock, smoothstep(0.55, 0.95, slope)).slice();
  // 언덕 정상
  const dh = Math.hypot(x - HILL.x, z - HILL.z);
  if (dh < 60) c = mix(c, COL.summit, smoothstep(58, 40, dh) * 0.8).slice();
  // 늪 진흙
  const dm = Math.hypot(x - MARSH.x, z - MARSH.z);
  if (dm < 90 && h < 0.5) c = mix(c, COL.mud, smoothstep(0.5, -0.1, h)).slice();
  // 길
  const rd = roadDist(x, z);
  if (rd < 4.5) c = mix(c, COL.dirt, smoothstep(4.5, 1.6, rd) * 0.92).slice();
  // 마을 바닥
  for (const t of TOWNS) {
    const d = Math.hypot(x - t.x, z - t.z);
    if (d < t.r + 8) c = mix(c, COL.town, smoothstep(t.r + 8, t.r - 6, d) * 0.9).slice();
  }
  // 물가 모래, 물밑
  if (h < 1.3 && !(dm < 90)) c = mix(c, COL.sand, smoothstep(1.3, 0.35, h)).slice();
  if (h < -0.4) c = mix(c, COL.bed, smoothstep(-0.4, -2.5, h)).slice();
  return c;
}

// ------------------------------------------------------------ 생성
// onProgress(0..1) 를 부르며 여러 프레임에 걸쳐 만든다.
export async function buildTerrain(scene, onProgress = () => {}) {
  H = new Float32Array(N * N);
  for (let iz = 0; iz < N; iz++) {
    const z = -HALF + iz * CELL;
    for (let ix = 0; ix < N; ix++) H[iz * N + ix] = terrainHeight(-HALF + ix * CELL, z);
    if (iz % 48 === 0) { onProgress(0.35 * (iz / N)); await nextFrame(); }
  }
  C = new Float32Array(N * N * 3);
  const NRM = new Float32Array(N * N * 3);
  for (let iz = 0; iz < N; iz++) {
    const z = -HALF + iz * CELL;
    for (let ix = 0; ix < N; ix++) {
      const i = iz * N + ix;
      const hl = H[iz * N + Math.max(0, ix - 1)], hr = H[iz * N + Math.min(GRID, ix + 1)];
      const hu = H[Math.max(0, iz - 1) * N + ix], hd = H[Math.min(GRID, iz + 1) * N + ix];
      const dx = (hr - hl) / (2 * CELL), dz = (hd - hu) / (2 * CELL);
      const inv = 1 / Math.hypot(dx, 1, dz);
      NRM[i * 3] = -dx * inv; NRM[i * 3 + 1] = inv; NRM[i * 3 + 2] = -dz * inv;
      const c = colorAt(-HALF + ix * CELL, z, H[i], Math.hypot(dx, dz));
      C[i * 3] = c[0]; C[i * 3 + 1] = c[1]; C[i * 3 + 2] = c[2];
    }
    if (iz % 32 === 0) { onProgress(0.35 + 0.55 * (iz / N)); await nextFrame(); }
  }

  // 모든 청크가 같은 인덱스 버퍼를 쓴다
  const V = CHUNK_CELLS + 1;
  const idx = new Uint16Array(CHUNK_CELLS * CHUNK_CELLS * 6);
  let p = 0;
  for (let j = 0; j < CHUNK_CELLS; j++) for (let i = 0; i < CHUNK_CELLS; i++) {
    const a = j * V + i, b = a + V, c = a + 1, d = b + 1;
    idx[p++] = a; idx[p++] = b; idx[p++] = c; idx[p++] = c; idx[p++] = b; idx[p++] = d;
  }
  const index = new THREE.BufferAttribute(idx, 1);
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const group = new THREE.Group();
  group.name = 'terrain';
  const chunks = [];
  for (let cz = 0; cz < CHUNKS; cz++) for (let cx = 0; cx < CHUNKS; cx++) {
    const pos = new Float32Array(V * V * 3), nrm = new Float32Array(V * V * 3), col = new Float32Array(V * V * 3);
    let minH = Infinity, maxH = -Infinity;
    for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) {
      const gi = (cz * CHUNK_CELLS + j) * N + cx * CHUNK_CELLS + i, o = (j * V + i) * 3;
      const h = H[gi];
      pos[o] = i * CELL; pos[o + 1] = h; pos[o + 2] = j * CELL;
      nrm[o] = NRM[gi * 3]; nrm[o + 1] = NRM[gi * 3 + 1]; nrm[o + 2] = NRM[gi * 3 + 2];
      col[o] = C[gi * 3]; col[o + 1] = C[gi * 3 + 1]; col[o + 2] = C[gi * 3 + 2];
      if (h < minH) minH = h; if (h > maxH) maxH = h;
    }
    if (maxH < -3) continue;   // 완전히 깊은 바다 청크는 생략
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(index);
    const half = CHUNK_SIZE / 2;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(half, (minH + maxH) / 2, half), Math.hypot(half, half, (maxH - minH) / 2) + 1);
    g.boundingBox = new THREE.Box3(new THREE.Vector3(0, minH, 0), new THREE.Vector3(CHUNK_SIZE, maxH, CHUNK_SIZE));
    const mesh = new THREE.Mesh(g, material);
    mesh.position.set(-HALF + cx * CHUNK_SIZE, 0, -HALF + cz * CHUNK_SIZE);
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    group.add(mesh);
    chunks.push({ mesh, cx: mesh.position.x + half, cz: mesh.position.z + half });
  }
  scene.add(group);
  onProgress(0.95);
  await nextFrame();
  return { group, chunks, material };
}

// ------------------------------------------------------------ 물
export function createWater() {
  const geo = new THREE.PlaneGeometry(3200, 3200, 1, 1);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uTime: { value: 0 }, uShallow: { value: new THREE.Color('#4fb3b0') }, uDeep: { value: new THREE.Color('#2a6f95') },
      uSky: { value: new THREE.Color('#cfe8ff') }, uLight: { value: 1 },
    }]),
    vertexShader: `
      varying vec3 vWorld;
      #include <fog_pars_vertex>
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform float uTime; uniform vec3 uShallow; uniform vec3 uDeep; uniform vec3 uSky; uniform float uLight;
      varying vec3 vWorld;
      #include <fog_pars_fragment>
      void main() {
        vec3 v = normalize(cameraPosition - vWorld);
        float fres = pow(1.0 - clamp(v.y, 0.0, 1.0), 3.0);
        float w1 = sin(vWorld.x * 0.33 + uTime * 0.9) * sin(vWorld.z * 0.29 - uTime * 0.7);
        float w2 = sin((vWorld.x + vWorld.z) * 0.85 + uTime * 1.5) * sin((vWorld.x - vWorld.z) * 0.6 - uTime * 1.1);
        vec3 col = mix(uDeep, uShallow, 0.5 + 0.3 * w1) * uLight;
        col = mix(col, uSky, fres * 0.55);
        col += uSky * 0.22 * smoothstep(0.55, 1.0, w1 * w2 + 0.35 * w2);
        gl_FragColor = vec4(col, 0.8 + fres * 0.15);
        #include <fog_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = WORLD.seaLevel;
  mesh.renderOrder = 2;
  mesh.frustumCulled = false;
  return mesh;
}

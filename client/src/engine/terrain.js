// 지형: 높이 캐시, 청크 메시, 물.
import * as THREE from 'three';
import { WORLD, terrainHeight, deckHeight, TOWNS, biomeAt, roadDist, HILL, ALTAR, MARSH } from '@shared/world.js';
import { vnoise, smoothstep, clamp, lerp } from '@shared/noise.js';
import { MAX_WADE_DEPTH } from '@shared/constants.js';
import { makeToon } from '../models/util.js';
import { noiseTexture } from './noisetex.js';

export const CELL = 3;                       // 격자 한 칸(m)
export const GRID = WORLD.size / CELL;       // 384 칸
export const CHUNK_CELLS = 32;               // 청크 한 변 32칸 = 96m
export const CHUNK_SIZE = CHUNK_CELLS * CELL;
export const CHUNKS = GRID / CHUNK_CELLS;    // 12 x 12
const N = GRID + 1;
const HALF = WORLD.half;

let H = null;        // 높이 격자
let C = null;        // 꼭짓점 색 격자(풀밭 바탕색)
let OV = null;       // 맨땅(길·모래·바위) 색 + 섞임 정도 (rgba, 0..255)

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
// 색은 sRGB 로 적고 선형 값으로 바꿔 쓴다. 풀밭 바탕색과, 그 위에 또렷한 경계로 덮이는 맨땅 색을 따로 낸다.
const lin = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const COL = {
  plains: lin('#8cc864'), pine: lin('#5fa461'), bamboo: lin('#9ed06c'), pass: lin('#aebc70'),
  maple: lin('#d2b25e'), marsh: lin('#6c9a68'), ruins: lin('#9bb088'), hill: lin('#8d84a8'),
  sand: lin('#f0deaa'), bed: lin('#79b3a2'), rock: lin('#a39a94'), dirt: lin('#dcb680'),
  town: lin('#e4cc98'), summit: lin('#746a92'), mud: lin('#6f7050'), dry: lin('#a9bc6a'),
  nether: lin('#8f7672'), altar: lin('#b4b890'), scorch: lin('#5e4a4c'), slab: lin('#cdc3b0'), slab2: lin('#a99f90'),
};
const tmp = [0, 0, 0];
function mix(a, b, t) { tmp[0] = a[0] + (b[0] - a[0]) * t; tmp[1] = a[1] + (b[1] - a[1]) * t; tmp[2] = a[2] + (b[2] - a[2]) * t; return tmp; }

// out: [풀 r,g,b, 맨땅 r,g,b, 맨땅 정도]
const _gc = new Float32Array(7);
function colorAt(x, z, h, slope, out = _gc) {
  const bi = biomeAt(x, z);
  let c = mix(COL.plains, COL[bi.biome] || COL.plains, smoothstep(0, 0.3, bi.w)).slice();
  // 큰 얼룩: 노르스름하게 밝은 곳 ↔ 푸르게 짙은 곳
  const n = vnoise(x / 34, z / 34, 77) * 0.65 + vnoise(x / 11, z / 11, 78) * 0.35;
  const k = (n - 0.5) * 2;
  if (k > 0) { c[0] *= 1 + k * 0.22; c[1] *= 1 + k * 0.1; c[2] *= 1 - k * 0.1; }
  else { c[0] *= 1 + k * 0.3; c[1] *= 1 + k * 0.16; c[2] *= 1 + k * 0.06; }
  // 높은 곳은 조금 메마르게
  if (h > 22) c = mix(c, COL.dry, smoothstep(22, 42, h) * 0.5).slice();
  // 언덕 정상
  const dh = Math.hypot(x - HILL.x, z - HILL.z);
  if (dh < 60) c = mix(c, COL.summit, smoothstep(58, 40, dh) * 0.8).slice();
  // 늪 진흙
  const dm = Math.hypot(x - MARSH.x, z - MARSH.z);
  if (dm < 90 && h < 0.5) c = mix(c, COL.mud, smoothstep(0.5, -0.1, h)).slice();

  // 맨땅: 가장 센 것 하나
  let oc = COL.rock, ow = slope > 0.5 ? smoothstep(0.5, 0.9, slope) : 0;
  // 저승 어귀: 군데군데 검게 그을린 땅
  if (bi.biome === 'nether') { const w = smoothstep(0.56, 0.68, vnoise(x / 9, z / 9, 91)) * smoothstep(0, 0.3, bi.w) * 0.9; if (w > ow) { ow = w; oc = COL.scorch; } }
  // 산군의 제단: 둥글게 깐 돌바닥
  const da = Math.hypot(x - ALTAR.x, z - ALTAR.z);
  if (da < ALTAR.r + 2) { ow = Math.max(ow, smoothstep(ALTAR.r + 2, ALTAR.r - 1, da)); oc = Math.abs(da - 13) < 1.1 || Math.abs(da - 6) < 0.9 || Math.abs(da - ALTAR.r + 1) < 1 ? COL.slab2 : COL.slab; }
  const rd = roadDist(x, z);
  if (rd < 4.5) { const w = smoothstep(4.5, 1.6, rd) * 0.95; if (w > ow) { ow = w; oc = COL.dirt; } }
  for (const t of TOWNS) {
    const d = Math.hypot(x - t.x, z - t.z);
    if (d < t.r + 8) { const w = smoothstep(t.r + 8, t.r - 6, d) * 0.92; if (w > ow) { ow = w; oc = COL.town; } }
  }
  // 물가 모래, 물밑
  if (h < 1.3 && !(dm < 90)) { const w = smoothstep(1.3, 0.35, h); if (w > ow) { ow = w; oc = COL.sand; } }
  if (h < -0.4) {
    const src = dm < 90 ? COL.mud : COL.sand;
    oc = mix(src, COL.bed, smoothstep(-0.4, -2.5, h)).slice(); ow = 1;
  }
  out[0] = c[0]; out[1] = c[1]; out[2] = c[2];
  out[3] = oc[0]; out[4] = oc[1]; out[5] = oc[2]; out[6] = ow;
  return out;
}

// 풀·꽃 심을 자리 판단용: 바탕색과 맨땅 정도(0 풀밭 … 1 맨땅)를 격자에서 읽는다.
export function groundInfo(x, z, out) {
  const fx = clamp((x + HALF) / CELL, 0, GRID - 0.001), fz = clamp((z + HALF) / CELL, 0, GRID - 0.001);
  const ix = Math.floor(fx), iz = Math.floor(fz), tx = fx - ix, tz = fz - iz;
  const i = iz * N + ix;
  const w00 = (1 - tx) * (1 - tz), w10 = tx * (1 - tz), w01 = (1 - tx) * tz, w11 = tx * tz;
  for (let k = 0; k < 3; k++) out[k] = C[i * 3 + k] * w00 + C[(i + 1) * 3 + k] * w10 + C[(i + N) * 3 + k] * w01 + C[(i + N + 1) * 3 + k] * w11;
  out[3] = (OV[i * 4 + 3] * w00 + OV[(i + 1) * 4 + 3] * w10 + OV[(i + N) * 4 + 3] * w01 + OV[(i + N + 1) * 4 + 3] * w11) / 255;
  return out;
}

// 땅 전용 재질: 셀 셰이딩(부드러운 경계) + 붓자국 얼룩 + 또렷한 길/모래/바위 경계
function terrainMaterial() {
  const W = 128, data = new Uint8Array(W * 4);
  for (let i = 0; i < W; i++) {
    const n = ((i + 0.5) / W) * 2 - 1;
    const v = smoothstep(-0.12, 0.2, n) * 0.9 + smoothstep(0.55, 0.9, n) * 0.1;
    data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = Math.round(v * 255); data[i * 4 + 3] = 255;
  }
  const ramp = new THREE.DataTexture(data, W, 1, THREE.RGBAFormat);
  ramp.minFilter = ramp.magFilter = THREE.LinearFilter; ramp.generateMipmaps = false; ramp.needsUpdate = true;
  const m = makeToon({ rim: 0, gradientMap: ramp });
  const base = m.onBeforeCompile;
  const uNoise = { value: noiseTexture() };
  m.onBeforeCompile = (sh, r) => {
    base(sh, r);
    sh.uniforms.uNoise = uNoise;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aOver;\nvarying vec4 vOver;\nvarying vec3 vTPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvOver = aOver;\n\tvTPos = ( modelMatrix * vec4( position, 1.0 ) ).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uNoise;\nvarying vec4 vOver;\nvarying vec3 vTPos;')
      .replace('#include <color_fragment>', `#include <color_fragment>
	{
		vec4 nA = texture2D( uNoise, vTPos.xz * 0.021 );
		vec4 nB = texture2D( uNoise, vTPos.xz * 0.083 );
		vec4 nC = texture2D( uNoise, vTPos.xz * 0.37 );
		float ow = smoothstep( 0.45, 0.55, vOver.a + ( nB.r - 0.5 ) * 0.42 + ( nC.a - 0.5 ) * 0.2 );
		float pt = nA.r * 0.5 + nB.a * 0.5;
		float tone = smoothstep( 0.4, 0.43, pt ) * 0.5 + smoothstep( 0.58, 0.61, pt ) * 0.5;
		vec3 grass = diffuseColor.rgb * mix( vec3( 0.78, 0.88, 0.96 ), vec3( 1.1, 1.06, 0.9 ), tone );
		grass *= 1.0 - smoothstep( 0.62, 0.68, nC.b ) * 0.07;
		vec3 bare = vOver.rgb * mix( 0.92, 1.05, smoothstep( 0.45, 0.5, nB.g ) );
		bare *= 1.0 - smoothstep( 0.6, 0.66, nC.r ) * 0.07;
		diffuseColor.rgb = mix( grass, bare, ow ) * ( 1.0 - ow * ( 1.0 - ow ) * 0.5 );
	}`);
  };
  m.customProgramCacheKey = () => 'terrain';
  return m;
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
  OV = new Uint8Array(N * N * 4);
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
      OV[i * 4] = c[3] * 255; OV[i * 4 + 1] = c[4] * 255; OV[i * 4 + 2] = c[5] * 255; OV[i * 4 + 3] = c[6] * 255;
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
  const material = terrainMaterial();
  const group = new THREE.Group();
  group.name = 'terrain';
  const chunks = [];
  for (let cz = 0; cz < CHUNKS; cz++) for (let cx = 0; cx < CHUNKS; cx++) {
    const pos = new Float32Array(V * V * 3), nrm = new Float32Array(V * V * 3), col = new Float32Array(V * V * 3), ovr = new Uint8Array(V * V * 4);
    let minH = Infinity, maxH = -Infinity;
    for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) {
      const gi = (cz * CHUNK_CELLS + j) * N + cx * CHUNK_CELLS + i, o = (j * V + i) * 3;
      const h = H[gi];
      pos[o] = i * CELL; pos[o + 1] = h; pos[o + 2] = j * CELL;
      nrm[o] = NRM[gi * 3]; nrm[o + 1] = NRM[gi * 3 + 1]; nrm[o + 2] = NRM[gi * 3 + 2];
      col[o] = C[gi * 3]; col[o + 1] = C[gi * 3 + 1]; col[o + 2] = C[gi * 3 + 2];
      const o4 = (j * V + i) * 4;
      ovr[o4] = OV[gi * 4]; ovr[o4 + 1] = OV[gi * 4 + 1]; ovr[o4 + 2] = OV[gi * 4 + 2]; ovr[o4 + 3] = OV[gi * 4 + 3];
      if (h < minH) minH = h; if (h > maxH) maxH = h;
    }
    if (maxH < -3) continue;   // 완전히 깊은 바다 청크는 생략
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aOver', new THREE.BufferAttribute(ovr, 4, true));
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
  // 물 셰이더가 물 깊이를 알 수 있게 높이를 텍스처로 (-6..6m → 0..255)
  const hd = new Uint8Array(N * N);
  for (let i = 0; i < N * N; i++) hd[i] = clamp(Math.round(((H[i] + 6) / 12) * 255), 0, 255);
  const heightTex = new THREE.DataTexture(hd, N, N, THREE.RedFormat);
  heightTex.minFilter = heightTex.magFilter = THREE.LinearFilter;
  heightTex.generateMipmaps = false;
  heightTex.needsUpdate = true;
  return { group, chunks, material, heightTex };
}

// ------------------------------------------------------------ 물
// 만화풍 물: 깊이에 따라 끊어지는 색 띠, 물가로 밀려오는 거품 줄, 반짝이는 물결 선.
export function createWater(heightTex = null) {
  const geo = new THREE.PlaneGeometry(3200, 3200, 1, 1);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true,
    defines: { HAS_HEIGHT: heightTex ? 1 : 0 },
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uTime: { value: 0 }, uShallow: { value: new THREE.Color('#7fe6d4') }, uDeep: { value: new THREE.Color('#2f83cc') },
      uSky: { value: new THREE.Color('#cfe8ff') }, uLight: { value: 1 },
      uHeight: { value: null }, uNoise: { value: null },
      uMap: { value: new THREE.Vector3(HALF, CELL, N) },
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
      uniform sampler2D uHeight; uniform sampler2D uNoise; uniform vec3 uMap;
      varying vec3 vWorld;
      #include <fog_pars_fragment>
      void main() {
        vec2 p = vWorld.xz;
        float depth = 6.0;
        #if HAS_HEIGHT == 1
          vec2 huv = ((p + uMap.x) / uMap.y + 0.5) / uMap.z;
          if (huv.x > 0.0 && huv.x < 1.0 && huv.y > 0.0 && huv.y < 1.0) depth = 6.0 - texture2D(uHeight, huv).r * 12.0;
        #endif
        vec3 v = normalize(cameraPosition - vWorld);
        float fres = pow(1.0 - clamp(v.y, 0.0, 1.0), 3.0);
        float n1 = texture2D(uNoise, p * 0.031 + vec2(uTime * 0.011, uTime * 0.006)).r;
        float n2 = texture2D(uNoise, p * 0.083 - vec2(uTime * 0.015, -uTime * 0.01)).g;
        float n3 = texture2D(uNoise, p * 0.012 + vec2(-uTime * 0.004, uTime * 0.003)).a;
        // 깊이에 따른 색 띠
        float dk = clamp((depth + (n1 - 0.5) * 0.9) / 3.4, 0.0, 1.0);
        float band = smoothstep(0.1, 0.13, dk) * 0.3 + smoothstep(0.36, 0.4, dk) * 0.3 + smoothstep(0.72, 0.78, dk) * 0.4;
        vec3 col = mix(uShallow, uDeep, band) * uLight;
        col = mix(col, uSky, fres * 0.5);
        // 물결 선(두 노이즈가 만나는 등고선)
        float line = (1.0 - smoothstep(0.0, 0.028, abs(n1 - n2))) * smoothstep(0.42, 0.58, n3);
        vec3 white = mix(vec3(1.0), uSky, 0.2) * (0.3 + 0.7 * uLight);
        col = mix(col, white, line * 0.55);
        // 물가 거품: 물가를 두른 띠 + 밀려오는 줄
        float sh = depth + (n2 - 0.5) * 0.3;
        float foam = 1.0 - smoothstep(0.1, 0.15, sh);
        float ph = fract(sh * 1.25 + uTime * 0.22);
        foam = max(foam, smoothstep(0.82, 0.86, ph) * (1.0 - smoothstep(0.93, 0.97, ph)) * (1.0 - smoothstep(0.5, 1.5, sh)) * step(0.4, n1));
        col = mix(col, white, foam * 0.92);
        float a = mix(0.5, 0.9, smoothstep(0.0, 1.7, depth)) + fres * 0.1;
        gl_FragColor = vec4(col, max(a, foam * 0.95));
        #include <fog_fragment>
      }`,
  });
  mat.uniforms.uHeight.value = heightTex;
  mat.uniforms.uNoise.value = noiseTexture();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = WORLD.seaLevel;
  mesh.renderOrder = 2;
  mesh.frustumCulled = false;
  return mesh;
}

// 지형: 높이 캐시, 청크 메시, 물.
import * as THREE from 'three';
import { WORLD, terrainHeight, deckHeight, TOWNS, biomeAt, roadDist, inBounds, isNorth, isDusk, isMiri, landNo, galaxyDist, NIGHT, CRATERS, DIPPER, HILL, ALTAR, MARSH, PEAK, ICE, SPRINGS, REED_CAMP, FALL, MILL, ISLE, PYRE, DIALS } from '@shared/world.js';
import { dungeonAt, dunEdge } from '@shared/dungeons.js';
import { plotDist } from '@shared/plot.js';
import { CLEARS } from '@shared/nm/spots.js';
import { RING, ringDist } from '@shared/ring.js';
import { JINE } from '@shared/jine.js';
import { VIL, vilDist } from '@shared/gvsite.js';
import { vnoise, smoothstep, clamp, lerp } from '@shared/noise.js';
import { MAX_WADE_DEPTH } from '@shared/constants.js';
import { makeToon, shading, wind, env, AIR_PARS, airGLSL } from '../models/util.js';
import { noiseTexture, groundTexture } from './noisetex.js';

export const CELL = 3;                       // 격자 한 칸(m)
export const GRID = WORLD.w / CELL;          // 동서 384 칸
export const GRID_Z = WORLD.d / CELL;        // 남북 640 칸
export const CHUNK_CELLS = 32;               // 청크 한 변 32칸 = 96m
export const CHUNK_SIZE = CHUNK_CELLS * CELL;
export const CHUNKS = GRID / CHUNK_CELLS;    // 12 x 20
export const CHUNKS_Z = GRID_Z / CHUNK_CELLS;
const N = GRID + 1, NZ = GRID_Z + 1;
const X0 = WORLD.x0, Z0 = WORLD.z0;
const DEEP = -5.5;                           // 이보다 깊은 바닥은 색을 따지지 않는다(물빛에 가려 보이지 않는다)

let H = null;        // 높이 격자
let C = null;        // 꼭짓점 색 격자(풀밭 바탕색)
let OV = null;       // 맨땅(길·모래·바위) 색 + 섞임 정도 (rgba, 0..255)
let KD = null;       // 땅의 성질 (판돌 깔린 곳, 흙길, 바위 비탈, 숲 바닥) 0..255

const nextFrame = () => new Promise((r) => setTimeout(r, 0));

// ------------------------------------------------------------ 높이 조회
export function heightAt(x, z) {
  const fx = (x - X0) / CELL, fz = (z - Z0) / CELL;
  if (!H || fx < 0 || fz < 0 || fx >= GRID || fz >= GRID_Z) return terrainHeight(x, z);
  const ix = Math.floor(fx), iz = Math.floor(fz);
  const tx = fx - ix, tz = fz - iz;
  const i = iz * N + ix;
  const ha = H[i], hc = H[i + 1], hb = H[i + N], hd = H[i + N + 1];
  // 메시의 삼각형 분할(대각선 b–c)과 같은 보간
  if (tx + tz <= 1) return ha + (hc - ha) * tx + (hb - ha) * tz;
  return hd + (hb - hd) * (1 - tx) + (hc - hd) * (1 - tz);
}
// 섬거북의 등(titanfight.js): 땅 위에 한 층이 더 겹친다. DECK(x,z) 는 등의 높이, 등 밖이면 null.
// aloft: 내가 등에 올라 있으면 groundAt 이 등을 딛는다(발밑의 효과와 장판도 따라온다)
let DECK = null, aloft = false;
export const setDeck = (fn) => { DECK = fn; if (!fn) aloft = false; };
export const setAloft = (on) => { aloft = !!on; };
export const baseAt = (x, z) => Math.max(heightAt(x, z), deckHeight(x, z));
export function groundAt(x, z) {
  if (aloft && DECK) { const y = DECK(x, z); if (y !== null) return y; }
  return baseAt(x, z);
}
// up: 그 몸이 등 위에 있는가
export const floorAt = (x, z, up) => (up && DECK ? DECK(x, z) ?? baseAt(x, z) : baseAt(x, z));
export const topAt = (x, z) => floorAt(x, z, true);
export function canWalk(x, z) {
  return inBounds(x, z) && groundAt(x, z) > -MAX_WADE_DEPTH;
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
  plains: lin('#7db458'), pine: lin('#55945a'), bamboo: lin('#8cbc5e'), pass: lin('#a5b069'),
  maple: lin('#d2b25e'), marsh: lin('#6c9a68'), ruins: lin('#9bb088'), hill: lin('#8d84a8'),
  sand: lin('#f0deaa'), bed: lin('#79b3a2'), rock: lin('#a39a94'), dirt: lin('#cdb189'),
  town: lin('#cfbd98'), summit: lin('#746a92'), mud: lin('#6f7050'), dry: lin('#a9bc6a'),
  temple: lin('#8fa67a'), palace: lin('#c9c0a0'), forge: lin('#6a565a'), dtemple: lin('#a8a692'), dpalace: lin('#d8cdb2'), dforge: lin('#5c4c52'), dturtle: lin('#e2d2a8'), shoal: lin('#d8c79c'), wrack: lin('#a3a271'), wet: lin('#c3b086'),
  thaw: lin('#93806c'), yard: lin('#a99a84'), north: lin('#8fae72'), snowfield: lin('#9dbb7c'), birch: lin('#a2ac66'), spring: lin('#a39a66'), cliff: lin('#8c9cb0'), peak: lin('#8d9db2'), ice: lin('#b9e0f0'), sinter: lin('#d8c094'), iron: lin('#b8764a'), dfortress: lin('#8794a8'),
  // 해거름: 마른 금빛 풀, 자갈 섞인 고갯길, 달빛 어린 은초록 풀, 이끼 낀 짙은 숲, 붉은 밭흙
  dusk: lin('#b7ad66'), passes: lin('#ab9f62'), mill: lin('#92b08c'), ropewood: lin('#6d7a52'), sorghum: lin('#b0874e'), ochre: lin('#c79a6c'), tilled: lin('#96573c'), blood: lin('#5c2a32'), ash: lin('#47323a'), pebble: lin('#b0a08c'), moonsand: lin('#d6dbd2'), sky: lin('#e9dcc6'), dsky: lin('#efe3cf'),
  quay: lin('#ddd0b0'), clay: lin('#c99c74'), loam: lin('#a3825f'),
  // 미리내: 별빛을 먹고 자란 푸른 풀, 별똥에 그을린 구덩이와 별가루, 옥빛 여울, 비단 풀빛 골, 먹빛 벼랑
  miri: lin('#86b2c0'), starfield: lin('#8b98da'), fords: lin('#74b4c4'), dolmens: lin('#9aa4c4'), loom: lin('#c0a0d0'), crows: lin('#7a78a6'), nightend: lin('#4c4472'), dnight: lin('#5a4e62'),
  stardust: lin('#d9cff6'), glass: lin('#ffe2a0'), burn: lin('#4c426e'), slate: lin('#66629a'), void: lin('#120c24'), starbed: lin('#4a48b0'), starway: lin('#8d84b4'), mossy: lin('#8fa8b4'),
  // 새 바닷가: 모래톱 풀, 소금기 밴 땅, 연 날리는 언덕, 산양의 고원, 물범 곶, 감나무 골, 해바라기 언덕, 그림자 벌, 해 걸린 섬
  strand: lin('#cdbd7c'), salt: lin('#b9bb92'), saltcrust: lin('#efeadc'), kite: lin('#94c866'), beach: lin('#ecd9a4'), goat: lin('#93a588'), scour: lin('#8a93a2'), floe: lin('#b4cad6'), floeice: lin('#d2ebf5'),
  gamgol: lin('#bfa058'), sunhill: lin('#a8b456'), longshade: lin('#c2a572'), isle: lin('#ecc46e'), glow: lin('#ffdf96'), seared: lin('#d98a4a'),
  // 미리내의 조각들: 뼛가루 내려앉은 벌, 종소리 언덕, 유리 숲, 소원 언덕, 별시계 마당
  whale: lin('#a3b2cc'), bone: lin('#e2deea'), bells: lin('#9a96cc'), glassy: lin('#8cc4c8'), frit: lin('#c4f0ea'), wish: lin('#b2b4e2'), dials: lin('#9298c6'),
  reed: lin('#bdb468'), nether: lin('#8f7672'), altar: lin('#b4b890'), scorch: lin('#5e4a4c'), slab: lin('#cdc3b0'), slab2: lin('#a99f90'),
};
// 수숫골은 멈춘 해시계에서 번지는 햇살 무늬 전돌, 별나루는 별자리를 새긴 검푸른 판돌이다
// 마을 땅: 바탕 흙빛, 판돌을 깐 마당의 크기(마을 반지름에 대한 비율, 0 이면 깔지 않는다), 큰길에도 깔까, 무늬 번호(셰이더)
//   범골은 당산나무 둘레에만 판돌을 두른 흙마당, 나루는 물결무늬 돌바닥, 산채는 밟아 다진 흙, 흰여울은 화톳불에서 뻗어 나가는 넓적돌
const GROUND = { beomgol: { col: COL.town, pave: 0.27, way: 0, look: 0 }, naru: { col: COL.quay, pave: 0.58, way: 1, look: 1 }, sanchae: { col: COL.loam, pave: 0, way: 0, look: 2 }, hin: { col: COL.yard, pave: 0.5, way: 1, look: 3 }, susu: { col: COL.clay, pave: 0.42, way: 0, look: 4 }, star: { col: COL.starway, pave: 0.62, way: 1, look: 5 } };
const tmp = [0, 0, 0];
function mix(a, b, t) { tmp[0] = a[0] + (b[0] - a[0]) * t; tmp[1] = a[1] + (b[1] - a[1]) * t; tmp[2] = a[2] + (b[2] - a[2]) * t; return tmp; }

// 숲 바닥(낙엽·솔잎이 깔린 짙은 땅)이 되는 정도
const FLOOR = { pine: 1, bamboo: 0.8, maple: 1, ruins: 0.35, hill: 0.6, marsh: 0.5, nether: 0.5, birch: 0.9, spring: 0.4, ropewood: 1, passes: 0.35, mill: 0.2, loom: 0.3, crows: 0.5, nightend: 0.8, gamgol: 0.7, bells: 0.25 };
// out: [풀 r,g,b, 맨땅 r,g,b, 맨땅 정도, 판돌, 그을린 판돌(대장간), 바위, 숲 바닥]
const _gc = new Float32Array(11);
function colorAt(x, z, h, slope, out = _gc) {
  const bi = biomeAt(x, z);
  const north = isNorth(z), late = isDusk(z), miri = isMiri(z), base = [COL.plains, COL.north, COL.dusk, COL.miri][landNo(z)];
  let c = mix(base, COL[bi.biome] || base, smoothstep(0, 0.3, bi.w)).slice();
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
  // 모래톱과 소금밭: 풀 사이로 모래가 드러나고, 소금밭은 하얗게 버캐가 앉았다
  if (bi.biome === 'strand' || bi.biome === 'salt') { const s = bi.biome === 'salt', w = smoothstep(s ? 0.36 : 0.44, s ? 0.56 : 0.6, vnoise(x / 8, z / 8, 121)) * smoothstep(0, 0.3, bi.w) * 0.9; if (w > ow) { ow = w; oc = s ? COL.saltcrust : COL.beach; } }
  if (north) {
    // 산양 고원: 바람이 눈을 쓸어 간 자리에 자갈과 바위 결이 줄지어 드러난다
    if (bi.biome === 'goat') { const u = (x * 0.62 + z * 0.78) / 7, v = (x * 0.78 - z * 0.62) / 26, w = smoothstep(0.54, 0.68, vnoise(u, v, 123)) * smoothstep(0, 0.3, bi.w) * 0.92; if (w > ow) { ow = w; oc = COL.scour; } }
    if (bi.biome === 'floe') { const w = smoothstep(0.5, 0.62, vnoise(x / 10, z / 10, 122)) * smoothstep(0, 0.3, bi.w) * 0.9; if (w > ow) { ow = w; oc = COL.floeice; } }
    // 하늘못 둘레의 얼음 깔린 바위, 얼음못, 더운샘 가의 누런 물때
    for (const p of ICE) { const w = smoothstep(p.r + 3, p.r - 1, Math.hypot(x - p.x, z - p.z)); if (w > ow) { ow = w; oc = COL.ice; } }
    if (bi.biome === 'spring') for (const p of SPRINGS) {
      const q = Math.hypot(x - p[0], z - p[1]) - p[2] + (vnoise(x / 5, z / 5, 93) - 0.5) * 4, w = smoothstep(7, 2, q) * 0.95;
      if (w > ow) { ow = w; oc = mix(COL.sinter, COL.iron, smoothstep(2.6, 0.2, q) * 0.8).slice(); }
    }
    if (h > 47 && Math.hypot(x - PEAK.x, z - PEAK.z) < 70) { const w = 0.55 * smoothstep(0.42, 0.6, vnoise(x / 8, z / 8, 94)); if (w > ow) { ow = w; oc = COL.rock; } }
  }
  if (late) {
    const w0 = smoothstep(0, 0.3, bi.w), n9 = vnoise(x / 9, z / 9, 101), n4 = vnoise(x / 4, z / 4, 102);
    // 고개의 자갈밭, 숲의 맨흙, 갈아 놓은 붉은 밭흙
    if (bi.biome === 'passes') { const w = smoothstep(0.56, 0.7, n9) * w0 * 0.85; if (w > ow) { ow = w; oc = COL.pebble; } }
    if (bi.biome === 'ropewood') { const w = smoothstep(0.6, 0.72, n9) * w0 * 0.8; if (w > ow) { ow = w; oc = COL.ash; } }
    if (bi.biome === 'sorghum') { const w = smoothstep(0.42, 0.58, n9 * 0.6 + n4 * 0.4) * w0 * 0.72; if (w > ow) { ow = w; oc = COL.tilled; } }
    if (bi.biome === 'longshade') { const w = smoothstep(0.55, 0.7, n9) * w0 * 0.7; if (w > ow) { ow = w; oc = COL.pebble; } }
    // 해 걸린 섬: 해나무에 다가갈수록 땅이 달아올라 밝아진다
    if (bi.biome === 'isle') { const d = Math.hypot(x - ISLE.tree[0], z - ISLE.tree[1]) + (n4 - 0.5) * 7, w = smoothstep(32, 8, d) * 0.95; if (w > ow) { ow = w; oc = mix(COL.seared, COL.glow, smoothstep(22, 7, d)).slice(); } }
    // 달집터: 해마다 태운 자리라 둥글게 검다
    { const d = Math.hypot(x - PYRE[0], z - PYRE[1]) + (n4 - 0.5) * 2; if (d < 11) { const w = smoothstep(9.5, 5.5, d) * 0.9; if (w > ow) { ow = w; oc = COL.ash; } } }
    // 달그림자 못 둘레의 흰 모래
    const dp = Math.hypot(x - MILL.x, z - MILL.z) - MILL.pond;
    if (dp < 9) { const w = smoothstep(7.5, 3, dp + (n4 - 0.5) * 3); if (w > ow) { ow = w; oc = COL.moonsand; } }
    // 범 떨어진 자리: 핏빛으로 그을린 구덩이. 가운데로 갈수록 검다
    const df = Math.hypot(x - FALL.x, z - FALL.z) + (n4 - 0.5) * 6;
    if (df < FALL.r + 8) { const w = smoothstep(FALL.r + 7, FALL.r - 3, df); if (w > ow) { ow = w; oc = mix(COL.blood, COL.ash, smoothstep(FALL.r * 0.7, FALL.r * 0.2, df)).slice(); } }
  }
  if (miri) {
    const w0 = smoothstep(0, 0.3, bi.w), n9 = vnoise(x / 9, z / 9, 111), n4 = vnoise(x / 4, z / 4, 112), put = (w, col) => { if (w > ow) { ow = w; oc = col; } };
    // 벼랑의 먹빛 너럭바위, 어둠에 물든 땅
    if (bi.biome === 'whale') put(smoothstep(0.48, 0.62, n9) * w0 * 0.85, COL.bone);
    if (bi.biome === 'glassy') put(smoothstep(0.54, 0.66, n9) * w0 * 0.85, COL.frit);
    if (bi.biome === 'dials') put(smoothstep(24, 19, Math.hypot(x - DIALS.at[0], z - DIALS.at[1]) + (n4 - 0.5) * 2) * 0.95, COL.starway);
    if (bi.biome === 'bells') put(smoothstep(0.6, 0.7, n9) * w0 * 0.6, COL.slate);
    if (bi.biome === 'crows') put(smoothstep(0.5, 0.64, n9) * w0 * 0.85, COL.slate);
    if (bi.biome === 'nightend') { const d = Math.hypot(x - NIGHT.x, z - NIGHT.z); put(Math.max(smoothstep(0.52, 0.66, n9) * w0 * 0.8, smoothstep(NIGHT.hole + 13, NIGHT.hole - 2, d + (n4 - 0.5) * 9)), mix(COL.burn, COL.void, smoothstep(NIGHT.hole + 10, NIGHT.hole - 6, d + (n4 - 0.5) * 5)).slice()); }
    if (bi.biome === 'dolmens') { let q = 99; for (const [a, b] of DIPPER) q = Math.min(q, Math.hypot(x - a, z - b)); put(smoothstep(7.5, 4, q + (n4 - 0.5) * 4) * 0.8, COL.mossy); }
    // 별이 떨어진 구덩이: 가장자리는 그을리고 바닥은 별빛에 녹아 유리가 되었다
    for (const [a, b, r] of CRATERS) { const q = Math.hypot(x - a, z - b) / r + (n4 - 0.5) * 0.3; if (q < 1.7) put(smoothstep(1.66, 1.1, q), mix(COL.glass, COL.burn, smoothstep(0.42, 0.86, q)).slice()); }
    const g = galaxyDist(x, z); if (g < 26 && h < 2.6) put(smoothstep(2.6, 1.1, h + (n4 - 0.5) * 0.8), COL.stardust);
  }
  // 산군의 제단: 둥글게 깐 돌바닥
  const da = Math.hypot(x - ALTAR.x, z - ALTAR.z);
  if (da < ALTAR.r + 2) { ow = Math.max(ow, smoothstep(ALTAR.r + 2, ALTAR.r - 1, da)); oc = Math.abs(da - 13) < 1.1 || Math.abs(da - 6) < 0.9 || Math.abs(da - ALTAR.r + 1) < 1 ? COL.slab2 : COL.slab; }
  const rd = roadDist(x, z);
  let pave = da < ALTAR.r + 2 ? 1 : 0;
  if (rd < 4.5) { const w = smoothstep(4.5, 1.6, rd) * 0.95; if (w > ow) { ow = w; oc = mix(north ? COL.thaw : late ? COL.ochre : miri ? COL.starway : COL.dirt, c, bi.biome === 'hill' || bi.biome === 'nether' || bi.biome === 'altar' ? 0.5 * smoothstep(0, 0.3, bi.w) : 0.12).slice(); } }
  for (const t of TOWNS) {
    const d = Math.hypot(x - t.x, z - t.z), G = GROUND[t.id];
    if (d < t.r + 8) {
      // 마당 둘레의 집들 사이에는 풀이 군데군데 돋아 있다(길 위는 다져져 맨땅이다)
      const green = smoothstep(0.46, 0.62, vnoise(x / 10, z / 10, 97) * 0.7 + vnoise(x / 4, z / 4, 98) * 0.3) * smoothstep(t.r * 0.5, t.r * 0.68, d) * smoothstep(3, 6, rd);
      const w = smoothstep(t.r + 8, t.r - 6, d) * (0.92 - 0.8 * green); if (w > ow) { ow = w; oc = G.col; }
      // 마을 마당 한가운데와 큰길에는 판돌을 깐다
      const R = t.r * G.pave, inner = R ? smoothstep(R + 5, R - 3, d + (vnoise(x / 7, z / 7, 95) - 0.5) * (G.look ? 9 : 3)) : 0;
      pave = Math.max(pave, inner * 0.9, G.way * smoothstep(3.4, 1.6, rd) * smoothstep(t.r + 2, t.r - 6, d));
    }
  }
  // 벼랑 주막의 마당
  const dc = Math.hypot(x - REED_CAMP.x, z - REED_CAMP.z) + (vnoise(x / 4, z / 4, 96) - 0.5) * 5;
  if (dc < REED_CAMP.r) { const w = smoothstep(REED_CAMP.r, REED_CAMP.r - 5, dc) * 0.92; if (w > ow) { ow = w; oc = COL.town; } }
  // 도깨비 장이 서는 자리: 낮에는 까닭 모르게 둥글게 풀이 눌린 빈터다
  for (const p of CLEARS) { const d = Math.hypot(x - p.x, z - p.z); if (d > 17) continue; const w = smoothstep(15.5, 9, d + (vnoise(x / 4, z / 4, 93) - 0.5) * 6) * 0.8; if (w > ow) { ow = w; oc = COL.town; } }
  // 비무장: 사람들이 다져 놓은 마당(모래판은 arena/ground.js 가 따로 깐다)
  { const d = ringDist(x, z); if (d < RING.flat + 3) { const w = smoothstep(RING.flat + 1.5, 17, d + (vnoise(x / 4, z / 4, 92) - 0.5) * 5) * 0.94; if (w > ow) { ow = w; oc = COL.town; } } }
  // 지네골: 풀이 말라 죽은 흙바닥(금과 자국은 models/jineground.js 가 따로 깐다)
  { const d = Math.hypot(x - JINE.x, z - JINE.z); if (d < JINE.R + 5) { const w = smoothstep(JINE.R + 4, JINE.R - 5, d + (vnoise(x / 4, z / 4, 94) - 0.5) * 7) * 0.9; if (w > ow) { ow = w; oc = COL.loam; } } }
  // 문파 마을 터: 당산나무 둘레와 문으로 드는 길은 맨땅, 목책 밑에는 풀
  { const d = vilDist(x, z); if (d < VIL.flat) { const lane = Math.min(Math.abs(x - VIL.x), Math.abs(z - VIL.z)), n5 = vnoise(x / 5, z / 5, 91) - 0.5, w = Math.max(smoothstep(27, 13, d + n5 * 11), smoothstep(3.4, 1.4, lane + n5 * 1.6) * smoothstep(40, 32, d)) * 0.92; if (w > ow) { ow = w; oc = COL.town; } } }
  // 집터: 잘 쓸어 놓은 마당. 담 밑에는 풀이 조금 남아 있다
  const pd = plotDist(x, z);
  if (pd < 2) { const w = smoothstep(1.6, -1.6, pd) * 0.94; if (w > ow) { ow = w; oc = COL.town; } }
  // 던전 바닥: 방과 길에는 돌을 깐다
  let burnt = 0;
  const dn = dungeonAt(x, z, 4), de = dn ? dunEdge(dn, x, z) : 9;
  if (dn && de < 6) {
    ow = Math.max(ow, smoothstep(0.6, -1.2, de)); if (de < 0.6) oc = COL['d' + dn.id];
    pave = smoothstep(0.4, -1.6, de) * (dn.id === 'palace' || dn.id === 'fortress' || dn.id === 'sky' || dn.id === 'night' ? 0.9 : (dn.id === 'temple' ? 0.62 : 0.74) + (vnoise(x / 6, z / 6, 55) - 0.5) * 1.1);
    burnt = dn.id === 'forge' ? 1 : 0;
    // 모래톱: 젖은 모래와 밀려온 물풀이 물결 자국을 이룬다
    if (dn.id === 'turtle') { pave = 0; const w = Math.sin(de * 1.5 + vnoise(x / 9, z / 9, 57) * 9) * 0.5 + 0.5, v = vnoise(x / 3, z / 3, 58); if (de < 0.6) oc = v > 0.63 && w > 0.45 ? COL.wrack : mix(COL.dturtle, COL.wet, 0.8 * smoothstep(0.55, 0.95, w * 0.6 + v * 0.45)).slice(); }
    if (dn.id === 'forge') { const w = vnoise(x / 4, z / 4, 56); if (w > 0.6 && de < 0) oc = COL.scorch; }
    if (de >= 0.6) { oc = dn.id === 'turtle' ? COL.wet : COL.rock; ow = Math.max(ow, dn.id === 'temple' ? 0.35 : 0.9); }
  }
  // 물가 모래, 물밑
  if (!(dn && de < 6) && h < 1.3 && !(dm < 90) && bi.biome !== 'spring') { const w = smoothstep(1.3, 0.35, h); if (w > ow) { ow = w; oc = miri ? COL.stardust : COL.sand; } }
  if (h < -0.4) {
    const src = dm < 90 ? COL.mud : bi.biome === 'spring' ? COL.sinter : miri ? COL.stardust : COL.sand;
    oc = mix(src, miri ? COL.starbed : COL.bed, smoothstep(-0.4, -2.5, h)).slice(); ow = 1;
  }
  out[0] = c[0]; out[1] = c[1]; out[2] = c[2];
  out[3] = oc[0]; out[4] = oc[1]; out[5] = oc[2]; out[6] = ow;
  out[7] = h > 0.2 ? pave : 0; out[8] = burnt; out[9] = smoothstep(0.42, 0.85, slope); out[10] = (FLOOR[bi.biome] || 0) * smoothstep(0.1, 0.4, bi.w);
  return out;
}

// 풀·꽃 심을 자리 판단용: 바탕색과 맨땅 정도(0 풀밭 … 1 맨땅)를 격자에서 읽는다.
export function groundInfo(x, z, out) {
  const fx = clamp((x - X0) / CELL, 0, GRID - 0.001), fz = clamp((z - Z0) / CELL, 0, GRID_Z - 0.001);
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
  const uGround = { value: groundTexture() }, uTown = nearTown;
  m.onBeforeCompile = (sh, r) => {
    base(sh, r);
    sh.uniforms.uGround = uGround; sh.uniforms.uShadeMap = shadeMap; sh.uniforms.uTime = wind.uTime; sh.uniforms.uTown = uTown;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aOver;\nattribute vec4 aKind;\nvarying vec4 vOver;\nvarying vec4 vKind;\nvarying vec3 vTPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvOver = aOver;\n\tvKind = aKind;\n\tvTPos = ( modelMatrix * vec4( position, 1.0 ) ).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uGround;\nuniform sampler2D uShadeMap;\nuniform float uTime;\nuniform vec3 uTown;\nvarying vec4 vOver;\nvarying vec4 vKind;\nvarying vec3 vTPos;')
      .replace('#include <color_fragment>', `#include <color_fragment>
	{
		vec4 nA = texture2D( uNoise, vTPos.xz * 0.021 );
		vec4 nB = texture2D( uNoise, vTPos.xz * 0.083 );
		#ifdef LITE
		vec4 nC = nB.gbar;
		#else
		vec4 nC = texture2D( uNoise, vTPos.xz * 0.37 );
		#endif
		// 풀 붓자국은 두 방향으로 겹쳐 타일 무늬가 드러나지 않게 한다
		vec4 g1 = texture2D( uGround, vTPos.xz * 0.21 );
		#ifdef LITE
		vec4 g2 = g1;
		#else
		vec4 g2 = texture2D( uGround, vec2( vTPos.z - vTPos.x * 0.4, vTPos.x + vTPos.z * 0.4 ) * 0.127 );
		#endif
		float blade = ( g1.a + g2.a ) * 0.5 - 0.462;
		// 풀밭과 맨땅의 경계: 풀잎이 삐죽삐죽 넘어온다
		float om = vOver.a + ( nB.r - 0.5 ) * 0.42 + ( nC.a - 0.5 ) * 0.2 - blade * 0.5;
		float ow = smoothstep( 0.46, 0.53, om );
		float pt = nA.r * 0.5 + nB.a * 0.5;
		float tone = smoothstep( 0.38, 0.45, pt ) * 0.5 + smoothstep( 0.56, 0.63, pt ) * 0.5;
		vec3 grass = diffuseColor.rgb * mix( vec3( 0.74, 0.86, 0.94 ), vec3( 1.12, 1.07, 0.88 ), tone );
		grass *= 1.0 + blade * vec3( 1.0, 0.82, 0.5 );
		// 숲 바닥: 떨어진 잎과 솔잎이 덮인 얼룩
		float litter = vKind.a * smoothstep( 0.5, 0.6, nB.g * 0.6 + nC.r * 0.4 );
		grass = mix( grass, grass * vec3( 1.02, 0.74, 0.62 ) * ( 0.86 + g1.b * 0.35 ), litter * 0.75 );
		// 맨땅: 다져진 얼룩, 박힌 잔돌, 길 가운데의 바퀴·발자국 결
		vec3 bare = vOver.rgb * mix( 0.88, 1.06, smoothstep( 0.42, 0.52, nB.g * 0.7 + nC.g * 0.3 ) );
		bare *= 1.0 - smoothstep( 0.58, 0.66, nC.r ) * 0.1;
		bare = mix( bare, bare * vec3( 0.8, 0.77, 0.75 ) + 0.03, g2.b * 0.55 );
		bare = mix( bare, bare * 1.16, g1.b * 0.7 );
		// 판돌(박석): 돌마다 다른 밝기, 빛 받는 모서리, 이끼 낀 틈
		if ( vKind.r > 0.02 ) {
			vec4 sl = g1;
			#ifdef LITE
			float edge = 0.0;
			#else
			float edge = sl.r - texture2D( uGround, vTPos.xz * 0.21 + vec2( 0.0035, 0.0045 ) ).r;
			#endif
			vec3 stone = mix( vec3( 0.42, 0.37, 0.31 ), vec3( 0.68, 0.62, 0.52 ), sl.g ) * ( 0.94 + 0.12 * nC.r );
			stone *= 1.0 + clamp( edge, -0.6, 0.6 ) * 0.5;
			stone *= mix( vec3( 1.0 ), vec3( 0.42, 0.33, 0.36 ), vKind.g );
			// 마을 마당: 고을마다 다른 무늬로 놓은 돌
			float td = distance( vTPos.xz, uTown.xy );
			if ( td < 46.0 && uTown.z > 4.5 ) {
				// 별나루: 검푸른 판돌에 여덟 모 큰 별과 궤도 고리, 돌마다 박힌 별가루
				float ta = atan( vTPos.x - uTown.x, vTPos.z - uTown.y ), fa = abs( fract( ta * 1.2732 + 0.5 ) - 0.5 ) * 2.0, e8 = td - mix( 9.6, 4.4, sqrt( fa ) );
				float rg = smoothstep( 0.34, 0.2, abs( td - 12.4 ) ) + smoothstep( 0.24, 0.12, abs( td - 13.3 ) ) + smoothstep( 0.3, 0.16, abs( td - 18.6 ) ) * step( 0.35, fract( ta * 5.7296 ) );
				stone = mix( stone, vec3( dot( stone, vec3( 0.34 ) ) ) * vec3( 0.68, 0.74, 1.2 ), 0.86 );
				stone = mix( stone, vec3( 0.86, 0.88, 1.0 ) * ( 0.7 + 0.3 * sl.g ), 0.75 * smoothstep( 0.1, -0.1, e8 ) );
				stone = mix( stone, vec3( 1.0, 0.86, 0.5 ), min( rg + smoothstep( 0.22, 0.1, abs( e8 ) ), 1.0 ) * 0.72 );
				stone += vec3( 0.55, 0.6, 0.9 ) * smoothstep( 0.8, 0.86, nC.b * 0.55 + sl.g * 0.45 );
			} else if ( td < 46.0 && uTown.z > 3.5 ) {
				// 수숫골: 구운 전돌에 해시계에서 뻗는 열두 갈래 햇살. 북동쪽 한 갈래만 그림자로 멎어 있다
				float ta = atan( vTPos.x - uTown.x, vTPos.z - uTown.y ), fa = abs( fract( ta * 1.9099 + 0.5 ) - 0.5 ), ray = smoothstep( 0.02, -0.02, fa - 0.17 * smoothstep( 17.0, 3.0, td ) ) * smoothstep( 2.6, 3.0, td );
				float rg = smoothstep( 0.42, 0.3, abs( td - 3.0 ) ) + smoothstep( 0.4, 0.28, abs( td - 15.4 ) ) + smoothstep( 0.2, 0.1, abs( td - 16.4 ) );
				stone = mix( stone, vec3( dot( stone, vec3( 0.34 ) ) ) * vec3( 1.3, 0.98, 0.76 ), 0.72 );
				stone = mix( stone, stone * vec3( 1.26, 1.24, 1.06 ) + vec3( 0.05, 0.035, 0.0 ), ray );
				stone *= mix( vec3( 1.0 ), vec3( 0.62, 0.5, 0.5 ), min( rg, 1.0 ) );
				stone *= mix( vec3( 1.0 ), vec3( 0.42, 0.36, 0.46 ), smoothstep( 0.09, 0.06, abs( ta - 0.66 ) ) * smoothstep( 14.6, 14.0, td ) );
			} else if ( td < 46.0 && uTown.z > 2.5 ) {
				// 흰여울: 화톳불에서 여덟 갈래로 뻗는 넓적돌과 두 겹의 띠
				float ta = atan( vTPos.x - uTown.x, vTPos.z - uTown.y ), sp = abs( fract( ta * 1.2732 ) - 0.5 ) * td * 0.7854;
				float ray = smoothstep( 0.62, 0.5, abs( sp - 0.0 ) ) * smoothstep( 4.6, 5.0, td ) * smoothstep( 21.0, 19.0, td );
				float rg = smoothstep( 0.7, 0.6, abs( td - 5.2 ) ) + smoothstep( 0.45, 0.35, abs( td - 14.0 ) );
				stone = mix( stone, vec3( dot( stone, vec3( 0.34 ) ) ) * vec3( 0.96, 1.02, 1.14 ), 0.7 );
				stone *= mix( 1.0, 0.62, min( rg + ray, 1.0 ) );
			} else if ( td < 46.0 && uTown.z > 0.5 ) {
				// 해오름 나루: 바닷물에 씻긴 옅은 돌에 겹겹의 물결
				float ta = atan( vTPos.x - uTown.x, vTPos.z - uTown.y ), n = td < 8.0 ? 8.0 : td < 16.0 ? 16.0 : 24.0;
				float wv = fract( ( td + 0.75 * abs( sin( ta * n * 0.5 + floor( td / 2.6 ) * 1.5708 ) ) ) / 2.6 );
				stone = mix( stone, vec3( dot( stone, vec3( 0.34 ) ) ) * vec3( 1.1, 1.14, 1.16 ), 0.75 );
				stone *= mix( 1.0, 0.66, smoothstep( 0.13, 0.08, abs( wv - 0.5 ) ) );
				stone = mix( stone, stone * vec3( 0.72, 0.9, 1.02 ), smoothstep( 4.4, 4.2, td ) );
			} else if ( td < 24.0 ) {
				float ta = atan( vTPos.x - uTown.x, vTPos.z - uTown.y );
				float b0 = smoothstep( 0.62, 0.52, abs( td - 10.5 ) ), b1 = smoothstep( 0.3, 0.2, abs( td - 11.6 ) );
				// 띠를 가르는 이음매, 안쪽 바탕의 꽃잎 무늬
				float jt = smoothstep( 0.0, 0.05, abs( fract( ta * ( td < 15.0 ? 5.73 : 9.55 ) ) - 0.5 ) - 0.02 );
				float pt = smoothstep( 0.5, 0.0, abs( td - 6.0 - 1.7 * abs( sin( ta * 4.0 ) ) ) );
				stone = mix( stone, stone * vec3( 0.56, 0.58, 0.66 ) * ( 0.7 + 0.3 * jt ), min( b0, 1.0 ) );
				stone = mix( stone, stone * vec3( 1.2, 1.14, 1.02 ), min( b1, 1.0 ) );
				stone *= 1.0 - pt * 0.2;
			}
			vec3 gap = mix( vec3( 0.3, 0.25, 0.18 ), vec3( 0.24, 0.31, 0.13 ), smoothstep( 0.5, 0.68, nB.a ) );
			gap = mix( gap, vec3( 0.95, 0.24, 0.05 ) * smoothstep( 0.4, 0.62, nA.r ) + vec3( 0.07, 0.03, 0.03 ), vKind.g );
			stone = mix( gap, stone, smoothstep( 0.02, 0.26, sl.r ) );
			float pv = smoothstep( 0.42, 0.56, vKind.r + ( sl.g - 0.5 ) * 0.42 + ( nB.r - 0.5 ) * 0.3 );
			bare = mix( bare, stone, pv );
		}
		// 바위 비탈: 층층이 쌓인 결
		float rk = vKind.b;
		if ( rk > 0.02 ) {
			vec4 st = texture2D( uNoise, vec2( ( vTPos.x + vTPos.z ) * 0.035, vTPos.y * 0.19 ) );
			#ifdef LITE
			vec4 sf = st.gbar;
			#else
			vec4 sf = texture2D( uNoise, vec2( ( vTPos.x - vTPos.z ) * 0.12, vTPos.y * 0.6 ) );
			#endif
			float ly = smoothstep( 0.44, 0.48, st.r ) * 0.5 + smoothstep( 0.55, 0.59, st.a * 0.6 + sf.g * 0.4 ) * 0.5;
			bare = mix( bare, bare * mix( vec3( 0.68, 0.68, 0.76 ), vec3( 1.12, 1.08, 1.02 ), ly ), rk );
			gWob = ( sf.r - 0.5 ) * 0.5 * rk;
		}
		vec3 gc = mix( grass, bare, ow );
		// 풀 끝 그늘과 길섶의 밝은 테
		gc *= 1.0 - smoothstep( 0.36, 0.47, om ) * ( 1.0 - ow ) * 0.2;
		gc *= 1.0 + smoothstep( 0.52, 0.56, om ) * ( 1.0 - smoothstep( 0.58, 0.7, om ) ) * 0.08;
		#ifndef LITE
		// 바람결: 풀밭을 훑고 가는 밝은 물결(가까운 풀포기의 물결과 같은 쪽으로 흐른다)
		float gw = texture2D( uNoise, vTPos.xz * vec2( 0.011, 0.019 ) - uTime * vec2( 0.016, 0.009 ) ).g;
		gc *= 1.0 + smoothstep( 0.6, 0.86, gw ) * ( 1.0 - ow ) * vec3( 0.2, 0.17, 0.08 );
		#endif
		// 나무와 건물이 땅에 닿는 곳의 그늘(미리 그려 둔 그림에서 읽는다)
		float sm = texture2D( uShadeMap, ( vTPos.xz - vec2( ${X0.toFixed(1)}, ${Z0.toFixed(1)} ) ) / vec2( ${WORLD.w.toFixed(1)}, ${WORLD.d.toFixed(1)} ) ).r;
		gc *= mix( vec3( 1.0 ), vec3( 0.5, 0.56, 0.72 ), sm );
		diffuseColor.rgb = gc;
		// 날씨: 길은 밟혀서 눈이 얇고, 맨땅의 낮은 얼룩에 물이 고인다
		gSnow = 1.0 - 0.5 * ow;
		gPud = ow * ( 1.0 - rk ) * smoothstep( 0.555, 0.6, nB.r * 0.5 + nA.g * 0.3 + nC.g * 0.2 - blade * vKind.r * 0.2 );
	}`);
  };
  m.customProgramCacheKey = () => (shading.lite ? 'terrain:lite' : 'terrain');
  return m;
}

// 마당 무늬를 놓을 마을: 보는 곳에서 가장 가까운 마을 하나(world3d 가 옮겨 갈 때마다 알려 준다)
const nearTown = { value: new THREE.Vector3(TOWNS[0].x, TOWNS[0].z, 0) };
export function aimTown(x, z) {
  let b = Infinity;
  for (const t of TOWNS) { const d = (t.x - x) ** 2 + (t.z - z) ** 2; if (d < b) { b = d; nearTown.value.set(t.x, t.z, GROUND[t.id].look); } }
}
// ------------------------------------------------------------ 땅에 닿는 그늘
// 나무·바위·건물 밑의 부드러운 그늘을 1m 눈금 그림 한 장에 미리 그려 둔다. 그림자를 끈 기기와 그림자가 닿지 않는 먼 곳에서도
// 물체가 땅에 붙어 보인다. scatter.js 가 stamp 로 찍고 upload 로 올린다.
const SW = WORLD.w, SD = WORLD.d;
const shadeData = new Uint8Array(SW * SD);
const shadeMap = { value: null };
export const groundShade = {
  // (x, z) 둘레 반지름 r 의 둥근 그늘. k: 짙기 0..1
  stamp(x, z, r, k) {
    const cx = x - X0, cz = z - Z0;
    for (let j = Math.max(0, Math.floor(cz - r)); j <= Math.min(SD - 1, cz + r); j++) for (let i = Math.max(0, Math.floor(cx - r)); i <= Math.min(SW - 1, cx + r); i++) {
      const d = Math.hypot(i + 0.5 - cx, j + 0.5 - cz) / r;
      if (d < 1) this._add(j * SW + i, k * (1 - d * d) * (1 - d * d));
    }
  },
  // 돌려 놓인 네모(건물) 둘레의 그늘. soft: 벽에서 번지는 거리
  box(x, z, hw, hd, rot, soft, k) {
    const c = Math.cos(rot), s = Math.sin(rot), R = Math.hypot(hw, hd) + soft, cx = x - X0, cz = z - Z0;
    for (let j = Math.max(0, Math.floor(cz - R)); j <= Math.min(SD - 1, cz + R); j++) for (let i = Math.max(0, Math.floor(cx - R)); i <= Math.min(SW - 1, cx + R); i++) {
      const dx = i + 0.5 - cx, dz = j + 0.5 - cz, ex = Math.max(0, Math.abs(dx * c - dz * s) - hw), ez = Math.max(0, Math.abs(dx * s + dz * c) - hd), d = Math.hypot(ex, ez) / soft;
      if (d < 1) this._add(j * SW + i, k * (1 - d) * (1 - d));
    }
  },
  // 겹친 그늘은 곱으로 짙어져 숲 속도 새까매지지 않는다
  _add(i, v) { shadeData[i] = Math.round(255 - (255 - shadeData[i]) * (1 - v)); },
  at(x, z) { const i = Math.floor(x - X0), j = Math.floor(z - Z0); return i < 0 || j < 0 || i >= SW || j >= SD ? 0 : shadeData[j * SW + i] / 255; },
  upload() { shadeMap.value.needsUpdate = true; },
};

// ------------------------------------------------------------ 생성
// onProgress(0..1) 를 부르며 여러 프레임에 걸쳐 만든다.
export async function buildTerrain(scene, onProgress = () => {}) {
  H = new Float32Array(N * NZ);
  for (let iz = 0; iz < NZ; iz++) {
    const z = Z0 + iz * CELL;
    for (let ix = 0; ix < N; ix++) H[iz * N + ix] = terrainHeight(X0 + ix * CELL, z);
    if (iz % 64 === 0) { onProgress(0.35 * (iz / NZ)); await nextFrame(); }
  }
  C = new Float32Array(N * NZ * 3);
  OV = new Uint8Array(N * NZ * 4);
  KD = new Uint8Array(N * NZ * 4);
  const NRM = new Float32Array(N * NZ * 3);
  const bed = COL.bed.map((v) => v * 255);
  for (let iz = 0; iz < NZ; iz++) {
    const z = Z0 + iz * CELL;
    for (let ix = 0; ix < N; ix++) {
      const i = iz * N + ix;
      if (H[i] < DEEP) { NRM[i * 3 + 1] = 1; C[i * 3] = COL.plains[0]; C[i * 3 + 1] = COL.plains[1]; C[i * 3 + 2] = COL.plains[2]; OV[i * 4] = bed[0]; OV[i * 4 + 1] = bed[1]; OV[i * 4 + 2] = bed[2]; OV[i * 4 + 3] = 255; continue; }
      const hl = H[iz * N + Math.max(0, ix - 1)], hr = H[iz * N + Math.min(GRID, ix + 1)];
      const hu = H[Math.max(0, iz - 1) * N + ix], hd = H[Math.min(GRID_Z, iz + 1) * N + ix];
      const dx = (hr - hl) / (2 * CELL), dz = (hd - hu) / (2 * CELL);
      const inv = 1 / Math.hypot(dx, 1, dz);
      NRM[i * 3] = -dx * inv; NRM[i * 3 + 1] = inv; NRM[i * 3 + 2] = -dz * inv;
      const c = colorAt(X0 + ix * CELL, z, H[i], Math.hypot(dx, dz));
      C[i * 3] = c[0]; C[i * 3 + 1] = c[1]; C[i * 3 + 2] = c[2];
      OV[i * 4] = c[3] * 255; OV[i * 4 + 1] = c[4] * 255; OV[i * 4 + 2] = c[5] * 255; OV[i * 4 + 3] = c[6] * 255;
      for (let k = 0; k < 4; k++) KD[i * 4 + k] = c[7 + k] * 255;
    }
    if (iz % 40 === 0) { onProgress(0.35 + 0.55 * (iz / NZ)); await nextFrame(); }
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
  { const t = shadeMap.value = new THREE.DataTexture(shadeData, SW, SD, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.unpackAlignment = 1; t.needsUpdate = true; }
  const material = terrainMaterial();
  const group = new THREE.Group();
  group.name = 'terrain';
  const chunks = [];
  for (let cz = 0; cz < CHUNKS_Z; cz++) for (let cx = 0; cx < CHUNKS; cx++) {
    const pos = new Float32Array(V * V * 3), nrm = new Float32Array(V * V * 3), col = new Float32Array(V * V * 3), ovr = new Uint8Array(V * V * 4), knd = new Uint8Array(V * V * 4);
    let minH = Infinity, maxH = -Infinity;
    for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) {
      const gi = (cz * CHUNK_CELLS + j) * N + cx * CHUNK_CELLS + i, o = (j * V + i) * 3;
      const h = H[gi];
      pos[o] = i * CELL; pos[o + 1] = h; pos[o + 2] = j * CELL;
      nrm[o] = NRM[gi * 3]; nrm[o + 1] = NRM[gi * 3 + 1]; nrm[o + 2] = NRM[gi * 3 + 2];
      col[o] = C[gi * 3]; col[o + 1] = C[gi * 3 + 1]; col[o + 2] = C[gi * 3 + 2];
      const o4 = (j * V + i) * 4;
      ovr[o4] = OV[gi * 4]; ovr[o4 + 1] = OV[gi * 4 + 1]; ovr[o4 + 2] = OV[gi * 4 + 2]; ovr[o4 + 3] = OV[gi * 4 + 3];
      for (let k = 0; k < 4; k++) knd[o4 + k] = KD[gi * 4 + k];
      if (h < minH) minH = h; if (h > maxH) maxH = h;
    }
    if (maxH < -3) continue;   // 완전히 깊은 바다 청크는 생략
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aOver', new THREE.BufferAttribute(ovr, 4, true));
    g.setAttribute('aKind', new THREE.BufferAttribute(knd, 4, true));
    g.setIndex(index);
    const half = CHUNK_SIZE / 2;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(half, (minH + maxH) / 2, half), Math.hypot(half, half, (maxH - minH) / 2) + 1);
    g.boundingBox = new THREE.Box3(new THREE.Vector3(0, minH, 0), new THREE.Vector3(CHUNK_SIZE, maxH, CHUNK_SIZE));
    const mesh = new THREE.Mesh(g, material);
    mesh.position.set(X0 + cx * CHUNK_SIZE, 0, Z0 + cz * CHUNK_SIZE);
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
  const hd = new Uint8Array(N * NZ);
  for (let i = 0; i < N * NZ; i++) hd[i] = clamp(Math.round(((H[i] + 6) / 12) * 255), 0, 255);
  const heightTex = new THREE.DataTexture(hd, N, NZ, THREE.RedFormat);
  heightTex.minFilter = heightTex.magFilter = THREE.LinearFilter;
  heightTex.generateMipmaps = false;
  heightTex.needsUpdate = true;
  return { group, chunks, material, heightTex };
}

// ------------------------------------------------------------ 물
// 만화풍 물: 깊이에 따라 짙어지는 맑은 물빛, 하늘을 비추는 잔물결, 해·달의 반짝임, 바닥에 어른거리는 빛그물, 물가로 밀려오는 거품 줄.
export function createWater(heightTex = null) {
  const geo = new THREE.PlaneGeometry(3200, 3200, 1, 1);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true,
    defines: { HAS_HEIGHT: heightTex ? 1 : 0 },
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uTime: { value: 0 }, uShallow: { value: new THREE.Color('#6fdccb') }, uMid: { value: new THREE.Color('#2f9fc4') }, uDeep: { value: new THREE.Color('#1c5fa6') },
      uSky: { value: new THREE.Color('#cfe8ff') }, uTop: { value: new THREE.Color('#2f86ea') }, uSunCol: { value: new THREE.Color('#fff4de') }, uSunDir: { value: new THREE.Vector3(0.4, 0.8, 0.3) }, uLight: { value: 1 }, uStar: { value: 0 },
      uHeight: { value: null }, uNoise: { value: null },
      uMap: { value: new THREE.Vector4(X0, Z0, N * CELL, NZ * CELL) },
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
      uniform float uTime; uniform vec3 uShallow; uniform vec3 uMid; uniform vec3 uDeep; uniform vec3 uSky; uniform vec3 uTop; uniform vec3 uSunCol; uniform vec3 uSunDir; uniform float uLight; uniform float uStar;
      uniform sampler2D uHeight; uniform sampler2D uNoise; uniform vec4 uMap;
      varying vec3 vWorld;${AIR_PARS}
      #include <fog_pars_fragment>
      // 은하: 물 대신 별이 흐른다. 칸마다 별 하나가 떠내려가며 깜박인다
      float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      vec3 flowStars(vec2 p, float n, float rare, float t) {
        vec2 q = vec2(p.x - t, p.y) * n, g = floor(q), o = vec2(h2(g + 1.7), h2(g + 5.3)) * 0.6 + 0.2; float r = length(q - g - o), on = step(rare, h2(g)), tw = 0.55 + 0.45 * sin(uTime * (1.4 + 3.0 * h2(g + 9.1)) + h2(g + 3.7) * 6.28);
        return mix(vec3(0.72, 0.84, 1.0), vec3(1.0, 0.86, 0.6), step(0.6, h2(g + 2.2))) * on * tw * (smoothstep(0.13, 0.02, r) * 1.5 + 0.3 * smoothstep(0.46, 0.0, r));
      }
      void main() {
        vec2 p = vWorld.xz;
        float depth = 6.0;
        #if HAS_HEIGHT == 1
          vec2 huv = (p - uMap.xy + 1.5) / uMap.zw;
          if (huv.x > 0.0 && huv.x < 1.0 && huv.y > 0.0 && huv.y < 1.0) {
            // 네 곳을 섞어 높이 격자의 각진 모서리가 드러나지 않게 한다
            #ifdef LITE
            depth = 6.0 - texture2D(uHeight, huv).r * 12.0;
            #else
            vec2 e = vec2(1.8, 1.8) / uMap.zw;
            float hs = texture2D(uHeight, huv + e).r + texture2D(uHeight, huv - e).r + texture2D(uHeight, huv + vec2(e.x, -e.y)).r + texture2D(uHeight, huv + vec2(-e.x, e.y)).r;
            depth = 6.0 - hs * 3.0;
            #endif
          }
        #endif
        vec3 toC = cameraPosition - vWorld;
        float dist = length(toC);
        vec3 v = toC / dist;
        vec4 a1 = texture2D(uNoise, p * 0.031 + vec2(uTime * 0.011, uTime * 0.006));
        vec4 a2 = texture2D(uNoise, p * 0.083 - vec2(uTime * 0.015, -uTime * 0.01));
        #ifdef LITE
        vec4 a3 = a2.barg; float big = a1.b;
        #else
        vec4 a3 = texture2D(uNoise, p.yx * 0.21 + vec2(uTime * 0.021, -uTime * 0.017));
        float big = texture2D(uNoise, p * 0.012 + vec2(-uTime * 0.004, uTime * 0.003)).a;
        #endif
        // 잔물결의 기울기(멀수록 잔잔하게 보여 반짝임이 자글거리지 않는다)
        float calm = 1.0 / (1.0 + dist * 0.018);
        vec2 sl = (vec2(a1.r - a2.a, a2.r - a1.a) * 0.26 + vec2(a3.r - 0.5, a3.a - 0.5) * 0.2) * calm;
        vec3 n = normalize(vec3(sl.x, 1.0, sl.y));
        float fres = 0.04 + 0.96 * pow(1.0 - max(dot(v, n), 0.0), 4.0);
        // 물빛: 얕은 옥빛 → 맑은 청록 → 깊은 남빛
        float dk = max(0.0, depth + (a1.r - 0.5) * 0.7);
        vec3 col = mix(uShallow, uMid, smoothstep(0.1, 1.7, dk));
        col = mix(col, uDeep, smoothstep(1.3, 5.2, dk));
        col *= 0.93 + 0.14 * smoothstep(0.42, 0.56, big);
        // 바닥에 어른거리는 빛그물(얕은 곳)
        float net = 1.0 - smoothstep(0.0, 0.05, abs(a2.g - a3.g));
        col += uShallow * net * 0.32 * smoothstep(0.12, 0.5, dk) * (1.0 - smoothstep(1.0, 2.6, dk));
        col *= uLight;
        // 하늘 비침
        vec3 r = reflect(-v, n);
        float up = clamp(r.y, 0.0, 1.0);
        vec3 sky = mix(uSky, uTop, smoothstep(0.02, 0.75, up));
        col = mix(col, sky, clamp(fres * 0.92, 0.0, 0.86));
        // 해·달의 반짝임: 넓은 윤슬 + 또렷한 점
        float sp = max(dot(r, uSunDir), 0.0);
        float glit = smoothstep(0.72, 0.9, pow(sp, 60.0) * (0.55 + a3.b * 0.9));
        col += uSunCol * (pow(sp, 26.0) * 0.3 + glit * 0.9);
        if (uStar > 0.01) {
          float t = uTime * 0.9, riv = 1.0 - smoothstep(2.3, 3.6, depth), dn = texture2D(uNoise, vec2(p.x - t, p.y) * vec2(0.022, 0.05)).r, d2 = texture2D(uNoise, vec2(p.x - t * 1.3, p.y) * vec2(0.06, 0.13) + 0.4).g, cl = dn * 0.6 + d2 * 0.4;
          vec3 gal = mix(vec3(0.02, 0.03, 0.2), vec3(0.16, 0.16, 0.78), smoothstep(0.3, 0.62, cl)) + vec3(0.62, 0.24, 0.66) * smoothstep(0.5, 0.74, cl) * (0.35 + 0.5 * riv) + vec3(0.9, 0.78, 0.7) * smoothstep(0.62, 0.84, cl) * riv * 0.8;
          gal += flowStars(p, 1.25, 0.62, t) * (0.5 + 0.7 * riv) + flowStars(p + 3.7, 0.5, 0.72, t * 0.8) * 1.3; gal = mix(gal, sky, clamp(fres * 0.5, 0.0, 0.4));
          col = mix(col, gal, uStar * 0.94);
        }
        // 물결 선(두 노이즈가 만나는 등고선): 군데군데만
        float line = (1.0 - smoothstep(0.0, 0.024, abs(a1.r - a2.g))) * smoothstep(0.5, 0.66, big) * calm;
        vec3 white = mix(vec3(1.0), uSky, 0.25) * (0.22 + 0.78 * uLight);
        col = mix(col, white, line * 0.42);
        // 물가 거품: 물가를 두른 띠 + 밀려오는 줄
        float sh = depth + (a2.g - 0.5) * 0.34;
        float foam = 1.0 - smoothstep(0.06, 0.16, sh);
        // 바닥이 판판한 얕은 늪이 온통 거품으로 덮이지 않게, 물가가 비탈진 곳에서만 인다
        float slope = length(vec2(dFdx(depth), dFdy(depth))) / max(1e-4, length(vec2(length(dFdx(p)), length(dFdy(p)))));
        foam *= smoothstep(0.02, 0.09, slope);
        float ph = fract(sh * 1.25 + uTime * 0.2);
        foam = max(foam, smoothstep(0.78, 0.88, ph) * (1.0 - smoothstep(0.91, 0.98, ph)) * (1.0 - smoothstep(0.4, 1.4, sh)) * smoothstep(0.36, 0.46, a1.r) * 0.85);
        foam *= 0.7 + 0.3 * smoothstep(0.35, 0.5, a3.b);
        col = mix(col, white, foam * 0.9);
        float a = mix(0.34, 0.93, smoothstep(0.0, 2.0, depth));
        a = mix(a, max(a, 0.86), uStar);
        gl_FragColor = vec4(col, clamp(max(a + fres * 0.4, foam * 0.95), 0.0, 1.0));
        #include <colorspace_fragment>
        ${airGLSL('toC', '0.0')}
      }`,
  });
  mat.uniforms.uHeight.value = heightTex;
  mat.uniforms.uNoise.value = noiseTexture();
  for (const k of ['uAirSun', 'uAirDir', 'uAirMist']) mat.uniforms[k] = env[k];
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = WORLD.seaLevel;
  mesh.renderOrder = 2;
  mesh.frustumCulled = false;
  return mesh;
}

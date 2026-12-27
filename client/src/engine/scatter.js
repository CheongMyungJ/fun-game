// 월드 장식: 나무·바위·덤불(인스턴싱), 마을 구조물, 다리/선착장. 그리고 충돌체.
import * as THREE from 'three';
import { DUNGEON_IDS } from '@shared/dungeons.js';
import { WORLD, TOWNS, HILL, ALTAR, PEAK, ICE, DECKS, STRUCTURES, STRUCTURE_LIST, biomeAt, roadDist, isNorth, isDusk, isMiri, REED_CAMP, FALL, NIGHT, CRATERS } from '@shared/world.js';
import { TOWN_TREES } from '@shared/town.js';
import { SIGHTS } from '@shared/sights.js';
import { TAVERNS, INN, innWorld } from '@shared/tavern.js';
import { innBoxes } from '@shared/collision.js';
import { hash2, fbm, smoothstep, lerp } from '@shared/noise.js';
import { heightAt, groundAt, normalAt, groundShade, CHUNK_SIZE, CHUNKS, CHUNKS_Z } from './terrain.js';
import { getTreeTypes, getRockTypes, getBushType } from '../models/nature.js';
import { createStructure, createDeck } from '../models/structures.js';
import { createTownDecor } from '../models/decorkit.js';
import { screenArt } from '../fold/screen.js';
import { shrineArt } from '../sangun/shrine.js';
import { InnScene } from './inn.js';
import { Smoke } from './smoke.js';
import { outlineGeometry } from '../models/util.js';
import { PLOT, inPlot } from '@shared/plot.js';
import { CLEARS } from '@shared/nm/spots.js';
import { RING, onRing } from '@shared/ring.js';
import { onVil } from '@shared/gvsite.js';
import { onVanRoad } from '@shared/caravan.js';
import { JINE, inJine } from '@shared/jine.js';
import { jineGround, STONES } from '../models/jineground.js';
import { ringGround } from '../arena/ground.js';
import '../models/ringside.js';
import { wildAt } from '@shared/forms.js';
import { fadeU, lodU, propOutline, FADE_PARS, fadeGLSL } from '../models/propkit.js';

const X0 = WORLD.x0, Z0 = WORLD.z0;
const CELL = 6;                       // 나무 배치 격자(m)
const CELLS_PER_CHUNK = CHUNK_SIZE / CELL;

const BIOME_TREES = {
  plains: { d: 0.07, types: [['broadleaf', 0.46], ['cherry', 0.18], ['pine', 0.14], ['ginkgo', 0.12], ['fir', 0.1]] },
  pine: { d: 0.33, types: [['pine', 0.6], ['fir', 0.27], ['broadleaf', 0.13]] },
  bamboo: { d: 0.4, types: [['bamboo', 0.85], ['broadleaf', 0.15]] },
  pass: { d: 0.13, types: [['pine', 0.42], ['fir', 0.2], ['dead', 0.23], ['broadleaf', 0.15]] },
  maple: { d: 0.31, types: [['maple', 0.72], ['ginkgo', 0.16], ['pine', 0.12]] },
  marsh: { d: 0.14, types: [['willow', 0.6], ['dead', 0.4]] },
  ruins: { d: 0.1, types: [['dead', 0.3], ['pine', 0.3], ['ginkgo', 0.18], ['broadleaf', 0.22]] },
  hill: { d: 0.17, types: [['dead', 0.7], ['pine', 0.3]] },
  reed: { d: 0.028, types: [['pine', 0.84], ['dead', 0.16]] },
  nether: { d: 0.11, types: [['dead', 0.92], ['pine', 0.08]] },
  north: { d: 0.13, types: [['fir', 0.46], ['pine', 0.36], ['dead', 0.18]] },
  snowfield: { d: 0.05, types: [['fir', 0.44], ['pine', 0.38], ['dead', 0.18]] },
  birch: { d: 0.38, types: [['birch', 0.86], ['fir', 0.09], ['pine', 0.05]] },
  spring: { d: 0.15, types: [['maple', 0.45], ['pine', 0.4], ['willow', 0.15]] },
  cliff: { d: 0.08, types: [['pine', 0.6], ['dead', 0.4]] },
  peak: { d: 0.15, types: [['fir', 0.5], ['pine', 0.32], ['dead', 0.18]] },
  dusk: { d: 0.11, types: [['maple', 0.4], ['pine', 0.34], ['ginkgo', 0.26]] },
  passes: { d: 0.1, types: [['pine', 0.56], ['dead', 0.26], ['maple', 0.18]] },
  mill: { d: 0.12, types: [['birch', 0.44], ['ginkgo', 0.36], ['willow', 0.2]] },
  ropewood: { d: 0.34, types: [['dead', 0.4], ['pine', 0.38], ['fir', 0.22]] },
  sorghum: { d: 0.012, types: [['dead', 0.6], ['ginkgo', 0.4]] },
  strand: { d: 0.035, types: [['pine', 0.9], ['dead', 0.1]] }, salt: { d: 0.012, types: [['pine', 1]] }, kite: { d: 0.03, types: [['cherry', 0.6], ['pine', 0.4]] },
  goat: { d: 0.045, types: [['pine', 0.7], ['dead', 0.3]] }, floe: { d: 0.022, types: [['fir', 0.6], ['dead', 0.4]] },
  gamgol: { d: 0.2, types: [['gam', 0.72], ['ginkgo', 0.16], ['pine', 0.12]] }, sunhill: { d: 0.01, types: [['ginkgo', 1]] }, longshade: { d: 0.012, types: [['dead', 0.6], ['ginkgo', 0.4]] }, isle: { d: 0.05, types: [['ginkgo', 0.85], ['maple', 0.15]] },
  whale: { d: 0.018, types: [['starfir', 0.6], ['dead', 0.4]] }, bells: { d: 0.1, types: [['silver', 0.6], ['starfir', 0.4]] }, glassy: { d: 0.05, types: [['silver', 0.7], ['starfir', 0.3]] }, wish: { d: 0.07, types: [['silver', 1]] }, dials: { d: 0.03, types: [['starfir', 1]] },
  miri: { d: 0.12, types: [['silver', 0.6], ['starfir', 0.4]] },
  starfield: { d: 0.035, types: [['silver', 0.5], ['starfir', 0.5]] },
  fords: { d: 0.1, types: [['silver', 0.55], ['starfir', 0.45]] },
  dolmens: { d: 0.09, types: [['starfir', 0.66], ['silver', 0.34]] },
  loom: { d: 0.26, types: [['silver', 0.86], ['starfir', 0.14]] },
  crows: { d: 0.13, types: [['dead', 0.56], ['starfir', 0.44]] },
  nightend: { d: 0.09, types: [['dead', 0.9], ['starfir', 0.1]] },
  fortress: { d: 0, types: [['pine', 1]] },
  altar: { d: 0, types: [['pine', 1]] },
  temple: { d: 0, types: [['pine', 1]] }, palace: { d: 0, types: [['pine', 1]] }, forge: { d: 0, types: [['pine', 1]] },      // 던전은 engine/dungeon.js 가 꾸민다
};

// ------------------------------------------------------------ 카메라 가까이의 나무·건물 비쳐 보이기
// 카메라와 캐릭터 사이를 가로막는 물체를 점점이 지워(디더) 시야를 틔운다. (외곽선 재질은 propOutline 이 같은 일을 한다)
const fadeCache = new Map();
export function fadeMaterial(src) {
  if (src.userData.faded) return src;        // 이미 가려지는 재질
  let m = fadeCache.get(src);
  if (m) return m;
  m = src.clone(); m.userData.faded = true;
  const prev = src.onBeforeCompile;
  m.onBeforeCompile = (shader, renderer) => {
    if (prev) prev.call(m, shader, renderer);
    shader.uniforms.uFadeNear = fadeU.uFadeNear;
    shader.uniforms.uFadeFar = fadeU.uFadeFar;
    shader.uniforms.uFadeHole = fadeU.uFadeHole;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FADE_PARS)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>' + fadeGLSL('1.0 / gl_FragCoord.w'));
  };
  m.customProgramCacheKey = () => 'nearfade:' + (src.customProgramCacheKey ? src.customProgramCacheKey() : '');
  fadeCache.set(src, m);
  return m;
}
// ------------------------------------------------------------ 멀리 있는 나무(저해상도)
// 가까운 구역(lodU) 안의 인스턴스는 고해상도 모델이 대신 그려지므로 정점 셰이더에서 화면 밖으로 치운다.
const farCache = new Map();
function farMaterial(src) {
  let m = farCache.get(src);
  if (m) return m;
  m = src.clone();
  const prev = src.onBeforeCompile;
  m.onBeforeCompile = (shader, renderer) => {
    if (prev) prev.call(m, shader, renderer);
    shader.uniforms.uLodC = lodU.uLodC;
    shader.uniforms.uLodR = lodU.uLodR;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uLodC;\nuniform float uLodR;')
      .replace('#include <fog_vertex>', `#include <fog_vertex>
  #ifdef USE_INSTANCING
  {
    vec2 ld = instanceMatrix[3].xz - uLodC.xz;
    if (dot(ld, ld) < uLodR * uLodR) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  }
  #endif`);
  };
  m.customProgramCacheKey = () => 'lodfar:' + (src.customProgramCacheKey ? src.customProgramCacheKey() : '');
  farCache.set(src, m);
  return m;
}
// 품질별 고해상도 구역 반지름(m)과 외곽선 여부
const NEAR = { low: { r: 18, line: 0 }, mid: { r: 32, line: 24 }, high: { r: 50, line: 36 } };
const NEAR_CELL = 24;

// ------------------------------------------------------------ 충돌체 (공간 해시)
const CGRID = 8;
const colliders = new Map();
const ckey = (cx, cz) => cx * 4096 + cz;
// 나무마다 잎이 덮은 둥근 자리 [x, z, 반지름, 밑, 위] (장면 카메라가 가리지 않는 방향을 고를 때 본다)
const crowns = [];
function crown(t, x, z, y, sc) { if (!t.box) { t.geometry.computeBoundingBox(); const b = t.geometry.boundingBox; t.box = [Math.max(b.max.x - b.min.x, b.max.z - b.min.z) / 2, b.max.y]; } crowns.push([x, z, t.box[0] * sc, y + t.box[1] * sc * 0.22, y + t.box[1] * sc]); }
export const crownsNear = (x, z, r) => crowns.filter((c) => Math.abs(c[0] - x) < r + c[2] && Math.abs(c[1] - z) < r + c[2]);
function addCollider(c, reach) {
  const x0 = Math.floor((c.x - reach) / CGRID), x1 = Math.floor((c.x + reach) / CGRID);
  const z0 = Math.floor((c.z - reach) / CGRID), z1 = Math.floor((c.z + reach) / CGRID);
  for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
    const k = ckey(cx, cz);
    if (!colliders.has(k)) colliders.set(k, []);
    colliders.get(k).push(c);
  }
}

// 건물 벽이 pad 안쪽에 있는가 (길찾기에서 꼼꼼히 따질 곳을 고르는 용도)
export function nearWall(x, z, pad) {
  const list = colliders.get(ckey(Math.floor(x / CGRID), Math.floor(z / CGRID)));
  if (!list) return false;
  for (const c of list) {
    if (c.r !== undefined || c.inn !== undefined) continue;
    const dx = x - c.x, dz = z - c.z;
    if (Math.abs(dx * c.cos - dz * c.sin) < c.hw + pad && Math.abs(dx * c.sin + dz * c.cos) < c.hd + pad) return true;
  }
  return false;
}

// 안에 들어가 있는 주막은 카메라를 막지 않는다(지붕을 걷고 보여 준다)
let innOpen = -1;
export function openInn(i) { innOpen = i; }
// (x,z) 가 건물 안이면 그 건물의 대략적인 높이, 아니면 0 (카메라 가림 판정용)
export function buildingHeightAt(x, z) {
  const list = colliders.get(ckey(Math.floor(x / CGRID), Math.floor(z / CGRID)));
  if (!list) return 0;
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    if (!c.camH || c.inn === innOpen) continue;
    const dx = x - c.x, dz = z - c.z;
    if (c.r !== undefined) { if (dx * dx + dz * dz < (c.r + 0.3) * (c.r + 0.3)) return c.camH; continue; }
    const lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
    if (Math.abs(lx) < c.hw + 0.3 && Math.abs(lz) < c.hd + 0.3) return c.camH;
  }
  return 0;
}

// (x,z) 반경 rad 인 원을 충돌체 밖으로 밀어낸다. out = [x, z]
export function resolveCollision(x, z, rad, out) {
  for (let pass = 0; pass < 2; pass++) {
    const list = colliders.get(ckey(Math.floor(x / CGRID), Math.floor(z / CGRID)));
    if (!list) break;
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      if (c.inn !== undefined) continue;
      if (c.r !== undefined) {
        const dx = x - c.x, dz = z - c.z, min = c.r + rad;
        const d2 = dx * dx + dz * dz;
        if (d2 < min * min) {
          const d = Math.sqrt(d2) || 0.001;
          x = c.x + (dx / d) * min; z = c.z + (dz / d) * min;
        }
      } else {
        // 회전된 상자: 로컬 좌표로 옮겨 가장 가까운 점 계산
        const dx = x - c.x, dz = z - c.z;
        const lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
        const px = Math.max(-c.hw, Math.min(c.hw, lx)), pz = Math.max(-c.hd, Math.min(c.hd, lz));
        let ox = lx - px, oz = lz - pz;
        const d2 = ox * ox + oz * oz;
        if (d2 < rad * rad) {
          let nx, nz;
          if (d2 > 1e-8) {
            const d = Math.sqrt(d2);
            nx = px + (ox / d) * rad; nz = pz + (oz / d) * rad;
          } else {
            // 상자 안쪽: 가장 가까운 면으로
            const ex = c.hw - Math.abs(lx), ez = c.hd - Math.abs(lz);
            if (ex < ez) { nx = Math.sign(lx || 1) * (c.hw + rad); nz = lz; } else { nx = lx; nz = Math.sign(lz || 1) * (c.hd + rad); }
          }
          x = c.x + nx * c.cos + nz * c.sin;
          z = c.z - nx * c.sin + nz * c.cos;
        }
      }
    }
  }
  out[0] = x; out[1] = z;
  return out;
}

// ------------------------------------------------------------ 식생
function pickType(types, h) {
  let acc = 0;
  for (const [name, w] of types) { acc += w; if (h < acc) return name; }
  return types[0][0];
}

function nearTown(x, z, margin) {
  for (const t of TOWNS) if (Math.hypot(x - t.x, z - t.z) < t.r + margin) return true;
  return false;
}
function nearDeck(x, z) {
  for (const d of DECKS) if (Math.hypot(x - d.x, z - d.z) < d.len / 2 + 7) return true;
  return false;
}
function nearStructure(x, z) {
  for (const s of STRUCTURE_LIST) if (!s.town && Math.hypot(x - s.x, z - s.z) < 7) return true;
  if (wildAt(x, z)) return true;             // 선바위와 숨은 자리
  for (const p of CLEARS) if (Math.hypot(x - p.x, z - p.z) < 17.5) return true;      // 도깨비 장이 서는 빈터
  if (onRing(x, z, 3)) return true;          // 비무장
  if (inJine(x, z, 7)) return true;          // 지네골
  if (inPlot(x, z, 5)) return true;          // 집터 둘레는 비워 둔다
  if (onVil(x, z, 3)) return true;           // 문파 마을의 터
  return false;
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0), _nrm = new THREE.Vector3();

export function buildScatter(scene, world3d, { low = false } = {}) {
  const trees = getTreeTypes();
  const rocks = getRockTypes();
  const bush = getBushType(), starbush = getBushType(true);
  const root = new THREE.Group();
  root.name = 'scatter';
  const chunkList = [];

  // 종류 목록과, 가까운 구역을 채울 때 쓰는 인스턴스 색인
  const types = [];
  const typeIndex = new Map();
  const typeOf = (key) => {
    let i = typeIndex.get(key);
    if (i === undefined) {
      const def = key[0] === 't' ? trees[key.slice(2)] : key[0] === 'r' ? rocks[+key.slice(2)] : key === 'bs' ? starbush : bush;
      i = types.length;
      types.push({ key, def, shadow: key[0] !== 'b', near: null });
      typeIndex.set(key, i);
    }
    return i;
  };
  const nearGrid = new Map();     // 칸 → [{ k, x, z, m }]
  const ncell = (x, z) => Math.floor((x - X0) / NEAR_CELL) * 1024 + Math.floor((z - Z0) / NEAR_CELL);

  // 마을 안에 심은 나무(shared/town.js)
  const planted = new Map();
  for (const t of TOWNS) for (const [name, dx, dz, sc] of TOWN_TREES[t.id] || []) {
    const x = t.x + dx, z = t.z + dz, k = Math.floor((z - Z0) / CHUNK_SIZE) * CHUNKS + Math.floor((x - X0) / CHUNK_SIZE);
    if (!planted.has(k)) planted.set(k, []);
    planted.get(k).push([name, x, z, sc]);
  }

  const yards = SIGHTS.map((s) => [s.x, s.z, { stars: 17, kite: 17 }[s.act] || (s.act ? 12 : 7)]), nearSight = (x, z) => yards.some(([a, b, r]) => Math.abs(x - a) < r && Math.hypot(x - a, z - b) < r);      // 볼거리와 놀이마당은 비워 둔다
  for (let cz = 0; cz < CHUNKS_Z; cz++) for (let cx = 0; cx < CHUNKS; cx++) {
    const buckets = new Map();     // 종류 → 행렬 배열
    const push = (key, m, x, z) => {
      if (!buckets.has(key)) buckets.set(key, []);
      const mm = m.clone();
      buckets.get(key).push(mm);
      const c = ncell(x, z);
      if (!nearGrid.has(c)) nearGrid.set(c, []);
      nearGrid.get(c).push({ k: typeOf(key), x, z, m: mm.elements });
    };
    for (let j = 0; j < CELLS_PER_CHUNK; j++) for (let i = 0; i < CELLS_PER_CHUNK; i++) {
      const ix = cx * CELLS_PER_CHUNK + i, iz = cz * CELLS_PER_CHUNK + j + (Z0 + WORLD.half) / CELL;
      // 남쪽 땅의 나무가 예전 자리에 그대로 서 있도록 칸 번호는 남쪽 땅의 모서리에서부터 센다
      const x = -WORLD.half + (ix + 0.15 + 0.7 * hash2(ix, iz, 11)) * CELL;
      const z = -WORLD.half + (iz + 0.15 + 0.7 * hash2(ix, iz, 12)) * CELL;
      const h = heightAt(x, z);
      if (h < 0.45) continue;
      const bi = biomeAt(x, z);
      if (DUNGEON_IDS.includes(bi.biome)) continue;
      if (h < 0.9 && bi.biome !== 'marsh') continue;
      if (nearTown(x, z, 9) || roadDist(x, z) < 4.2 || nearDeck(x, z) || nearStructure(x, z) || nearSight(x, z) || onVanRoad(x, z, 3.4)) continue;
      if (Math.hypot(x - HILL.x, z - HILL.z) < 45 || Math.hypot(x - ALTAR.x, z - ALTAR.z) < ALTAR.r + 12) continue;
      const north = isNorth(z), late = isDusk(z), miri = isMiri(z);
      if (late && Math.hypot(x - FALL.x, z - FALL.z) < FALL.r + 5) continue;
      if (miri && (Math.hypot(x - NIGHT.x, z - NIGHT.z) < NIGHT.hole + 12 || CRATERS.some(([a, b, r]) => Math.hypot(x - a, z - b) < r * 1.5))) continue;
      if (north && (Math.hypot(x - PEAK.x, z - PEAK.z) < 60 || ICE.some((p) => Math.hypot(x - p.x, z - p.z) < p.r + 6))) continue;
      normalAt(x, z, _nrm);
      if (_nrm.y < 0.74) continue;

      const base = north ? BIOME_TREES.north : late ? BIOME_TREES.dusk : miri ? BIOME_TREES.miri : BIOME_TREES.plains, zone = BIOME_TREES[bi.biome] || base;
      const wild = base.d + 0.24 * smoothstep(0.52, 0.7, fbm(x / 70, z / 70, 41, 3));
      const k = bi.biome === 'plains' || bi.biome === 'north' || bi.biome === 'dusk' || bi.biome === 'miri' ? 0 : smoothstep(0, 0.3, bi.w);
      const density = lerp(wild, zone.d, k);
      const zt = k > 0.4 ? zone.types : base.types;
      const roll = hash2(ix, iz, 13), pick = hash2(ix, iz, 14), rot = hash2(ix, iz, 15) * Math.PI * 2;

      if (roll < density) {
        let name = pickType(zt, pick);
        if (!trees[name]) name = 'broadleaf';
        const t = trees[name];
        const big = hash2(ix, iz, 18), sc = (0.78 + hash2(ix, iz, 16) * 0.55) * (big > 0.93 && name !== 'bamboo' ? 1.45 : 1);          // 드문드문 오래 묵은 큰 나무
        _p.set(x, h - 0.15, z); _q.setFromAxisAngle(_up, rot); _s.set(sc, sc * (0.9 + hash2(ix, iz, 17) * 0.25), sc);
        push('t:' + name, _m.compose(_p, _q, _s), x, z); crown(t, x, z, h, sc);
        addCollider({ x, z, r: Math.max(0.3, (t.trunkRadius || 0.35) * sc) }, 1.5);
        groundShade.stamp(x, z, (t.shade ?? 3.1) * sc, 0.62);
      } else if (roll > 0.972) {
        const ri = Math.floor(pick * rocks.length) % rocks.length;
        const sc = 0.7 + hash2(ix, iz, 16) * 1.3;
        _p.set(x, h - 0.2 * sc, z); _q.setFromAxisAngle(_up, rot); _s.set(sc, sc * (0.7 + hash2(ix, iz, 17) * 0.5), sc);
        push('r:' + ri, _m.compose(_p, _q, _s), x, z);
        addCollider({ x, z, r: (rocks[ri].radius || 0.8) * sc * 0.85 }, 3);
        groundShade.stamp(x, z, (rocks[ri].radius || 0.8) * sc * 1.7, 0.6);
      } else if (!low && roll > 0.86) {
        const sc = 0.7 + hash2(ix, iz, 16) * 0.8;
        _p.set(x, h - 0.05, z); _q.setFromAxisAngle(_up, rot); _s.set(sc, sc, sc);
        push(miri ? 'bs' : 'b', _m.compose(_p, _q, _s), x, z);
      }
    }
    for (const [name, x, z, sc] of planted.get(cz * CHUNKS + cx) || []) {
      const t = trees[name];
      _p.set(x, heightAt(x, z) - 0.12, z); _q.setFromAxisAngle(_up, x * 1.7 + z); _s.set(sc, sc * 1.04, sc);
      push('t:' + name, _m.compose(_p, _q, _s), x, z); crown(t, x, z, _p.y, sc);
      addCollider({ x, z, r: Math.max(0.3, (t.trunkRadius || 0.35) * sc) }, 1.5);
      groundShade.stamp(x, z, (t.shade ?? 3.1) * sc, 0.6);
    }
    if (!buckets.size) continue;
    const g = new THREE.Group();
    for (const [key, mats] of buckets) {
      const def = types[typeIndex.get(key)].def;
      const im = new THREE.InstancedMesh(def.lod || def.geometry, farMaterial(def.lodMaterial || def.material), mats.length);
      for (let n = 0; n < mats.length; n++) im.setMatrixAt(n, mats[n]);
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      im.castShadow = false;          // 그림자는 가까운(고해상도) 쪽이 드리운다
      im.receiveShadow = false;
      im.matrixAutoUpdate = false;
      g.add(im);
    }
    g.matrixAutoUpdate = false;
    root.add(g);
    chunkList.push({ g, x: X0 + (cx + 0.5) * CHUNK_SIZE, z: Z0 + (cz + 0.5) * CHUNK_SIZE });
  }

  // ---- 가까운 구역: 종류마다 고해상도 인스턴스 + 외곽선(인스턴스 행렬 공유)
  const nearRoot = new THREE.Group();
  nearRoot.name = 'scatter-near';
  nearRoot.matrixAutoUpdate = false;
  root.add(nearRoot);
  function allocNear(t, cap) {
    const old = t.near;
    if (old) { nearRoot.remove(old.main); old.main.dispose(); if (old.line) { nearRoot.remove(old.line); old.line.dispose(); } }
    const def = t.def;
    const main = new THREE.InstancedMesh(def.geometry, fadeMaterial(def.material), cap);
    main.frustumCulled = false; main.matrixAutoUpdate = false; main.receiveShadow = false; main.castShadow = t.shadow; main.count = 0;
    nearRoot.add(main);
    // 외곽선: def.line(줄기만) 이 있으면 그것만, 없으면 전체. def.outline 이 null 이면 외곽선 없음
    let line = null;
    const ol = def.outline;
    const lg = def.line === undefined ? def.geometry : def.line;
    if (ol && lg) {
      line = new THREE.InstancedMesh(outlineGeometry(lg), propOutline({ thick: ol.thick, sway: def.sway || null, fadeT: ol.fadeT, lod: true }), cap);
      line.instanceMatrix = main.instanceMatrix;
      line.frustumCulled = false; line.matrixAutoUpdate = false; line.receiveShadow = false; line.castShadow = false; line.count = 0;
      line.userData.outline = true;
      nearRoot.add(line);
    }
    t.near = { main, line, cap, n: 0, nLine: 0 };
  }
  const near = { x: 1e9, z: 1e9, r: 0, line: -1, clear: null };
  const counts = [];
  function refillNear(cx, cz, r, rLine) {
    near.x = cx; near.z = cz; near.r = r; near.line = rLine;
    lodU.uLodC.value.set(cx, 0, cz);
    lodU.uLodR.value = r;
    lodU.uLineR.value = Math.max(1, rLine);
    const r2 = r * r, rl2 = rLine * rLine;
    const x0 = Math.floor((cx - r - X0) / NEAR_CELL), x1 = Math.floor((cx + r - X0) / NEAR_CELL);
    const z0 = Math.floor((cz - r - Z0) / NEAR_CELL), z1 = Math.floor((cz + r - Z0) / NEAR_CELL);
    for (let i = 0; i < types.length; i++) counts[i] = 0;
    const inner = [], outer = [];
    for (let gx = x0; gx <= x1; gx++) for (let gz = z0; gz <= z1; gz++) {
      const list = nearGrid.get(gx * 1024 + gz);
      if (!list) continue;
      for (const it of list) {
        const dx = it.m[12] - cx, dz = it.m[14] - cz, d2 = dx * dx + dz * dz;
        if (d2 >= r2) continue;
        if (near.clear && near.clear.some((c) => Math.hypot(it.m[12] - c.x, it.m[14] - c.z) < c.r)) continue;
        (d2 < rl2 ? inner : outer).push(it);
        counts[it.k]++;
      }
    }
    for (let i = 0; i < types.length; i++) {
      const t = types[i];
      if (counts[i] && (!t.near || t.near.cap < counts[i])) allocNear(t, Math.max(32, Math.ceil(counts[i] * 1.5)));
      if (t.near) t.near.n = t.near.nLine = 0;
    }
    // 외곽선을 그릴(안쪽) 인스턴스를 앞에 채운다 → 외곽선 메시는 앞의 nLine 개만 그린다
    for (const it of inner) { const nr = types[it.k].near; nr.main.instanceMatrix.array.set(it.m, nr.n * 16); nr.n++; nr.nLine++; }
    for (const it of outer) { const nr = types[it.k].near; nr.main.instanceMatrix.array.set(it.m, nr.n * 16); nr.n++; }
    for (const t of types) {
      const nr = t.near;
      if (!nr) continue;
      nr.main.count = nr.n;
      nr.main.instanceMatrix.needsUpdate = true;
      nr.main.visible = nr.n > 0;
      if (nr.line) { nr.line.count = nr.nLine; nr.line.visible = nr.nLine > 0; }
    }
  }

  // 구조물(배는 물 위에 뜬다)
  const FLOAT = { boat: -0.22, sailboat: -0.6, moonboat: 0.75 };
  const structures = [], frosts = [], chimneys = [];
  const extras = (obj) => { obj.traverse((o) => { if (o.userData.frost) frosts.push(o); for (const p of o.userData.smoke || []) chimneys.push(new THREE.Vector3(...p).applyMatrix4(obj.matrixWorld).toArray()); }); };
  // 반환: 그 구조물의 외곽선 메시들(품질이 낮거나 멀면 끈다)
  addCollider({ x: PLOT.x, z: PLOT.z, hw: PLOT.hw + 0.3, hd: PLOT.hd + 0.3, cos: Math.cos(PLOT.rot), sin: Math.sin(PLOT.rot), camH: 0 }, PLOT.r + 1.5);        // 집터의 담(집 안에서는 home.js 가 막는다)
  // solid: 카메라가 가까워도 비쳐 보이지 않는다(주막 바닥과 살림)
  const dress = (obj, solid = false) => {
    const lines = [];
    obj.traverse((o) => {
      if (o.userData.outline) { o.castShadow = false; o.receiveShadow = false; lines.push(o); return; }
      if (o.userData.lamp || o.name === 'lamp') {
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of ms) if (m && m.emissive && !world3d.lamps.includes(m)) world3d.lamps.push(m);
        o.castShadow = false;
        return;
      }
      if (!o.isMesh) return;
      o.castShadow = true;
      o.receiveShadow = !o.userData.sway;
      if (!solid && !Array.isArray(o.material)) o.material = fadeMaterial(o.material);
    });
    return lines;
  };
  const FEW = { starway: [9, 0.3], glasscrag: [3, 0.55], whalerib: [5, 0.3], whalespine: [5, 0.3], whalevert: [5, 0.3], whaleskull: [5, 0.3], skydial: [4, 0.4] };
  const lightsOf = (obj, kind) => obj.traverse((o) => { if (!o.isMesh || !(o.userData.lamp || o.name === 'lamp')) return; const f = FEW[kind]; if (f) world3d.lights.addFew(o, ...f); else world3d.lights.add(o, !!o.userData.window); });
  // 충돌체와 땅에 닿는 그늘
  const ground = (s, def) => {
    const k = s.s || 1, w = s.len || def.w;
    if (def.solid && def.round) addCollider({ x: s.x, z: s.z, r: (def.w / 2) * k, camH: s.kind === 'bigtree' ? 9 : 0 }, (def.w / 2) * k + 1.5);
    else if (def.solid) addCollider({ x: s.x, z: s.z, hw: w / 2, hd: def.d / 2, cos: Math.cos(s.rot), sin: Math.sin(s.rot), camH: !def.decor && def.w >= 5 && def.d >= 4 ? 4.6 : 0 }, Math.hypot(w, def.d) / 2 + 1.5);
    if (FLOAT[s.kind]) return;
    if (def.round) groundShade.stamp(s.x, s.z, s.kind === 'bigtree' ? 8 : (def.w / 2) * k + 1.3, 0.6);
    else if (def.solid) groundShade.box(s.x, s.z, w * k / 2, def.d * k / 2, s.rot, def.decor ? 1.1 : 1.9, def.decor ? 0.5 : 0.66);
  };
  // 고을 밖 쉼터의 살림도 쉼터마다 한 덩어리로
  for (const t of [...TOWNS, { id: 'reed', ...REED_CAMP }]) {
    const items = STRUCTURE_LIST.filter((s) => s.decor && (s.town ? s.town === t.id : Math.hypot(s.x - t.x, s.z - t.z) < t.r + 6)), y0 = groundAt(t.x, t.z);
    for (const s of items) ground(s, STRUCTURES[s.kind]);
    try {
      const obj = createTownDecor(items.map((s) => ({ kind: s.kind, v: s.v, len: s.len, x: s.x - t.x, y: groundAt(s.x, s.z) - y0 - 0.03, z: s.z - t.z, rot: s.rot })), 'decor-' + t.id);
      obj.position.set(t.x, y0, t.z);
      const lines = dress(obj);
      obj.updateMatrixWorld(true); lightsOf(obj); extras(obj); root.add(obj);
      structures.push({ obj, x: t.x, z: t.z, lines, big: true });
    } catch (e) { console.error('마을 살림 만들기 실패', t.id, e); }
  }
  const marks = {};      // 놀이가 모양을 바꾸는 것(sightfx.js)
  for (const s of STRUCTURE_LIST) {
    if (s.decor || s.kind === 'tavern') continue;
    const def = STRUCTURES[s.kind];
    let obj;
    try { obj = createStructure(s.v !== undefined ? s.kind + ':' + s.v : s.kind); } catch (e) { console.error('구조물 생성 실패', s.kind, e); continue; }
    if (!obj) continue;
    obj.position.set(s.x, Math.max(groundAt(s.x, s.z) - 0.05, FLOAT[s.kind] ?? -99), s.z);
    obj.rotation.y = s.rot;
    if (s.s) obj.scale.setScalar(s.s);
    const lines = dress(obj);
    obj.updateMatrixWorld(true);
    lightsOf(obj, s.kind); extras(obj);
    if (s.kind === 'foldscreen') obj.add(screenArt()); if (s.kind === 'sansindang') obj.add(shrineArt()); if (s.kind === 'sandcastle' && s.s > 1) marks.castle = obj;
    root.add(obj);
    structures.push({ obj, x: s.x, z: s.z, lines });
    if (def) ground(s, def);
  }
  { const obj = ringGround(world3d.quality === 'low'); root.add(obj); structures.push({ obj, x: RING.x, z: RING.z, lines: [], big: true }); }
  { const obj = jineGround(world3d.quality === 'low'); root.add(obj); structures.push({ obj, x: JINE.x, z: JINE.z, lines: obj.children.filter((q) => q.userData.outline), big: true }); for (const p of STONES) addCollider({ x: p.x, z: p.z, r: p.r * p.s, camH: 0 }, 2); }
  // 주막: 벽과 상이 따로 막고, 바깥에 있을 때만 건물 한 채로 카메라를 막는다
  for (const t of TAVERNS) {
    for (const b of innBoxes(t)) addCollider({ x: b.x, z: b.z, hw: b.hw, hd: b.hd, cos: b.cos, sin: b.sin, camH: 0 }, b.reach + 1.5);
    const [cx, cz] = innWorld(t, 0, (INN.z0 + INN.porch) / 2);
    addCollider({ x: cx, z: cz, hw: INN.x + 0.3, hd: (INN.porch - INN.z0) / 2 + 0.3, cos: t.c, sin: t.s, camH: 4.4, inn: t.i }, 10);
    groundShade.box(cx, cz, INN.x + 0.3, (INN.porch - INN.z0) / 2 + 0.3, t.rot, 1.9, 0.66);
  }
  const inns = new InnScene(world3d, root, { dress, extras });
  for (const d of DECKS) {
    let obj;
    try { obj = createDeck(d); } catch (e) { console.error('상판 생성 실패', d.id, e); continue; }
    obj.position.set(d.x, d.y, d.z);
    obj.rotation.y = d.rot;
    const lines = dress(obj);
    obj.updateMatrixWorld(true);
    lightsOf(obj, d.kind); if (d.kind === 'starway') for (const e of [1, -1]) world3d.lights.list.push({ x: d.x + Math.sin(d.rot) * e * (d.len / 2 - 0.4), y: d.y + 2.6, z: d.z + Math.cos(d.rot) * e * (d.len / 2 - 0.4), s: 0.6 });
    root.add(obj);
    structures.push({ obj, x: d.x, z: d.z, big: true, lines });
  }

  const smoke = chimneys.length ? new Smoke(root, chimneys) : null;
  scene.add(root);
  groundShade.upload();
  world3d.lights.build(); inns.lights();

  return {
    root, inns, smoke, marks,
    // 봄을 되찾은 이에게는 지붕의 눈이 녹아 보인다
    setSpring(on) { for (const o of frosts) o.visible = !on; },
    // camDist: 카메라와 캐릭터 사이 거리. 그보다 가까운 물체만 비쳐 보이게 한다
    setFade(camDist) {
      const far = Math.max(1.5, camDist * 0.8);
      fadeU.uFadeFar.value = far;
      fadeU.uFadeNear.value = far * 0.5;
    },
    // 캐릭터를 가리는 물체에 구멍을 낸다. (px, py): 캐릭터의 화면 좌표(그리기 버퍼 픽셀), r: 반지름(px), depth: 캐릭터까지 거리. r = 0 이면 끔
    setHole(px, py, r, depth) {
      fadeU.uFadeHole.value.set(px, py, Math.max(1, r), r > 0 ? depth : 0);
    },
    // 이야기 장면의 무대 둘레(r m)에서는 나무와 바위를 치운다. 여러 자리면 배열로. null 이면 되돌린다
    setClear(o) { if (!o && !near.clear) return; near.clear = o && [].concat(o); near.x = 1e9; },
    // 멀리 있는 청크/구조물은 그리지 않는다. (x, z) 둘레는 고해상도 모델 + 외곽선으로 바꾼다
    update(camX, camZ, viewDist) {
      const far = viewDist + 75;
      for (const c of chunkList) c.g.visible = Math.hypot(c.x - camX, c.z - camZ) < far;
      const q = NEAR[world3d.quality] || NEAR.mid;
      const lineR = q.line > 0 ? q.line + 34 : 0;          // 구조물 외곽선은 가까운 것만(멀면 선이 뭉개지고 그리기 호출만 는다)
      for (const s of structures) {
        const d = Math.hypot(s.x - camX, s.z - camZ);
        s.obj.visible = d < viewDist + (s.big ? 40 : 25);
        const on = d < lineR + (s.big ? 30 : 0);
        for (const o of s.lines) o.visible = on;
      }
      if (q.r !== near.r || q.line !== near.line || Math.hypot(camX - near.x, camZ - near.z) > 5) refillNear(camX, camZ, q.r, q.line);
    },
  };
}

// 월드 장식: 나무·바위·덤불(인스턴싱), 마을 구조물, 다리/선착장. 그리고 충돌체.
import * as THREE from 'three';
import { WORLD, TOWNS, HILL, DECKS, STRUCTURES, STRUCTURE_LIST, biomeAt, roadDist } from '@shared/world.js';
import { hash2, fbm, smoothstep, lerp } from '@shared/noise.js';
import { heightAt, groundAt, normalAt, CHUNK_SIZE, CHUNKS } from './terrain.js';
import { getTreeTypes, getRockTypes, getBushType } from '../models/nature.js';
import { createStructure, createDeck } from '../models/structures.js';

const HALF = WORLD.half;
const CELL = 6;                       // 나무 배치 격자(m)
const CELLS_PER_CHUNK = CHUNK_SIZE / CELL;

const BIOME_TREES = {
  plains: { d: 0.07, types: [['broadleaf', 0.6], ['cherry', 0.2], ['pine', 0.2]] },
  pine: { d: 0.33, types: [['pine', 0.85], ['broadleaf', 0.15]] },
  bamboo: { d: 0.4, types: [['bamboo', 0.85], ['broadleaf', 0.15]] },
  pass: { d: 0.13, types: [['pine', 0.6], ['dead', 0.25], ['broadleaf', 0.15]] },
  maple: { d: 0.31, types: [['maple', 0.85], ['pine', 0.15]] },
  marsh: { d: 0.14, types: [['willow', 0.6], ['dead', 0.4]] },
  ruins: { d: 0.1, types: [['dead', 0.35], ['pine', 0.35], ['broadleaf', 0.3]] },
  hill: { d: 0.17, types: [['dead', 0.7], ['pine', 0.3]] },
};

// ------------------------------------------------------------ 카메라 가까이의 나무·건물 비쳐 보이기
// 카메라와 캐릭터 사이를 가로막는 물체를 점점이 지워(디더) 시야를 틔운다.
const fadeU = { uFadeNear: { value: 2.4 }, uFadeFar: { value: 5.9 } };
const fadeCache = new Map();
function fadeMaterial(src) {
  let m = fadeCache.get(src);
  if (m) return m;
  m = src.clone();
  const prev = src.onBeforeCompile;
  m.onBeforeCompile = (shader, renderer) => {
    if (prev) prev.call(m, shader, renderer);
    shader.uniforms.uFadeNear = fadeU.uFadeNear;
    shader.uniforms.uFadeFar = fadeU.uFadeFar;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uFadeNear;\nuniform float uFadeFar;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
  {
    float nf = smoothstep(uFadeNear, uFadeFar, 1.0 / gl_FragCoord.w);
    if (nf < 1.0) {
      float dn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      if (dn > nf) discard;
    }
  }`);
  };
  m.customProgramCacheKey = () => 'nearfade:' + (src.customProgramCacheKey ? src.customProgramCacheKey() : '');
  fadeCache.set(src, m);
  return m;
}
function applyFade(obj) {
  obj.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material)) return;
    o.material = fadeMaterial(o.material);
  });
}

// ------------------------------------------------------------ 충돌체 (공간 해시)
const CGRID = 8;
const colliders = new Map();
const ckey = (cx, cz) => cx * 4096 + cz;
function addCollider(c, reach) {
  const x0 = Math.floor((c.x - reach) / CGRID), x1 = Math.floor((c.x + reach) / CGRID);
  const z0 = Math.floor((c.z - reach) / CGRID), z1 = Math.floor((c.z + reach) / CGRID);
  for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
    const k = ckey(cx, cz);
    if (!colliders.has(k)) colliders.set(k, []);
    colliders.get(k).push(c);
  }
}

// (x,z) 가 건물 안이면 그 건물의 대략적인 높이, 아니면 0 (카메라 가림 판정용)
export function buildingHeightAt(x, z) {
  const list = colliders.get(ckey(Math.floor(x / CGRID), Math.floor(z / CGRID)));
  if (!list) return 0;
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    if (!c.camH) continue;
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
  return false;
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0), _nrm = new THREE.Vector3();

export function buildScatter(scene, world3d, { low = false } = {}) {
  const trees = getTreeTypes();
  const rocks = getRockTypes();
  const bush = getBushType();
  const root = new THREE.Group();
  root.name = 'scatter';
  const chunkList = [];

  for (let cz = 0; cz < CHUNKS; cz++) for (let cx = 0; cx < CHUNKS; cx++) {
    const buckets = new Map();     // 종류 → 행렬 배열
    const push = (key, m) => { if (!buckets.has(key)) buckets.set(key, []); buckets.get(key).push(m.clone()); };
    for (let j = 0; j < CELLS_PER_CHUNK; j++) for (let i = 0; i < CELLS_PER_CHUNK; i++) {
      const ix = cx * CELLS_PER_CHUNK + i, iz = cz * CELLS_PER_CHUNK + j;
      const x = -HALF + (ix + 0.15 + 0.7 * hash2(ix, iz, 11)) * CELL;
      const z = -HALF + (iz + 0.15 + 0.7 * hash2(ix, iz, 12)) * CELL;
      const h = heightAt(x, z);
      if (h < 0.45) continue;
      const bi = biomeAt(x, z);
      if (h < 0.9 && bi.biome !== 'marsh') continue;
      if (nearTown(x, z, 9) || roadDist(x, z) < 4.2 || nearDeck(x, z) || nearStructure(x, z)) continue;
      if (Math.hypot(x - HILL.x, z - HILL.z) < 45) continue;
      normalAt(x, z, _nrm);
      if (_nrm.y < 0.74) continue;

      const zone = BIOME_TREES[bi.biome] || BIOME_TREES.plains;
      const wild = BIOME_TREES.plains.d + 0.24 * smoothstep(0.52, 0.7, fbm(x / 70, z / 70, 41, 3));
      const k = bi.biome === 'plains' ? 0 : smoothstep(0, 0.3, bi.w);
      const density = lerp(wild, zone.d, k);
      const types = k > 0.4 ? zone.types : BIOME_TREES.plains.types;
      const roll = hash2(ix, iz, 13), pick = hash2(ix, iz, 14), rot = hash2(ix, iz, 15) * Math.PI * 2;

      if (roll < density) {
        let name = pickType(types, pick);
        if (!trees[name]) name = 'broadleaf';
        const t = trees[name];
        const sc = 0.8 + hash2(ix, iz, 16) * 0.55;
        _p.set(x, h - 0.15, z); _q.setFromAxisAngle(_up, rot); _s.set(sc, sc * (0.9 + hash2(ix, iz, 17) * 0.25), sc);
        push('t:' + name, _m.compose(_p, _q, _s));
        addCollider({ x, z, r: Math.max(0.3, (t.trunkRadius || 0.35) * sc) }, 1.5);
      } else if (roll > 0.972) {
        const ri = Math.floor(pick * rocks.length) % rocks.length;
        const sc = 0.7 + hash2(ix, iz, 16) * 1.3;
        _p.set(x, h - 0.2 * sc, z); _q.setFromAxisAngle(_up, rot); _s.set(sc, sc * (0.7 + hash2(ix, iz, 17) * 0.5), sc);
        push('r:' + ri, _m.compose(_p, _q, _s));
        addCollider({ x, z, r: (rocks[ri].radius || 0.8) * sc * 0.85 }, 3);
      } else if (!low && roll > 0.86) {
        const sc = 0.7 + hash2(ix, iz, 16) * 0.8;
        _p.set(x, h - 0.05, z); _q.setFromAxisAngle(_up, rot); _s.set(sc, sc, sc);
        push('b', _m.compose(_p, _q, _s));
      }
    }
    if (!buckets.size) continue;
    const g = new THREE.Group();
    for (const [key, mats] of buckets) {
      let def;
      if (key[0] === 't') def = trees[key.slice(2)];
      else if (key[0] === 'r') def = rocks[+key.slice(2)];
      else def = bush;
      const im = new THREE.InstancedMesh(def.geometry, fadeMaterial(def.material), mats.length);
      for (let n = 0; n < mats.length; n++) im.setMatrixAt(n, mats[n]);
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      im.castShadow = key[0] !== 'b';
      im.receiveShadow = false;
      im.matrixAutoUpdate = false;
      g.add(im);
    }
    g.matrixAutoUpdate = false;
    root.add(g);
    chunkList.push({ g, x: -HALF + (cx + 0.5) * CHUNK_SIZE, z: -HALF + (cz + 0.5) * CHUNK_SIZE });
  }

  // 구조물
  const structures = [];
  for (const s of STRUCTURE_LIST) {
    const def = STRUCTURES[s.kind];
    let obj;
    try { obj = createStructure(s.kind); } catch (e) { console.error('구조물 생성 실패', s.kind, e); continue; }
    if (!obj) continue;
    obj.position.set(s.x, groundAt(s.x, s.z) - 0.05, s.z);
    obj.rotation.y = s.rot;
    obj.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true; o.receiveShadow = true;
        if (o.userData.lamp || o.name === 'lamp') {
          const ms = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of ms) if (m.emissive && !world3d.lamps.includes(m)) world3d.lamps.push(m);
          o.castShadow = false;
        } else if (!Array.isArray(o.material)) o.material = fadeMaterial(o.material);
      }
    });
    obj.updateMatrixWorld(true);
    root.add(obj);
    structures.push({ obj, x: s.x, z: s.z });
    if (def?.solid) {
      if (def.round) addCollider({ x: s.x, z: s.z, r: def.w / 2, camH: s.kind === 'bigtree' ? 9 : 0 }, def.w / 2 + 1.5);
      else addCollider({ x: s.x, z: s.z, hw: def.w / 2, hd: def.d / 2, cos: Math.cos(s.rot), sin: Math.sin(s.rot), camH: def.w >= 5 && def.d >= 4 ? 4.6 : 0 }, Math.hypot(def.w, def.d) / 2 + 1.5);
    }
  }
  for (const d of DECKS) {
    let obj;
    try { obj = createDeck(d); } catch (e) { console.error('상판 생성 실패', d.id, e); continue; }
    obj.position.set(d.x, d.y, d.z);
    obj.rotation.y = d.rot;
    obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    applyFade(obj);
    root.add(obj);
    structures.push({ obj, x: d.x, z: d.z, big: true });
  }

  scene.add(root);

  return {
    root,
    // 멀리 있는 청크/구조물은 그리지 않는다
    // camDist: 카메라와 캐릭터 사이 거리. 그보다 가까운 물체만 비쳐 보이게 한다
    setFade(camDist) {
      const far = Math.max(1.5, camDist * 0.8);
      fadeU.uFadeFar.value = far;
      fadeU.uFadeNear.value = far * 0.5;
    },
    update(camX, camZ, viewDist) {
      const far = viewDist + 75;
      for (const c of chunkList) c.g.visible = Math.hypot(c.x - camX, c.z - camZ) < far;
      for (const s of structures) s.obj.visible = Math.hypot(s.x - camX, s.z - camZ) < viewDist + (s.big ? 40 : 25);
    },
  };
}

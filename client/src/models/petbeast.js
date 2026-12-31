// 길들인 요괴의 몸: 몬스터의 몸을 품에 안을 만한 크기로 줄이고, 이마에 작은 부적을 붙이고, 드문 빛깔이면 온몸을 물들인다.
import * as THREE from 'three';
import { PETS, SIZES } from '@shared/pets.js';
import { MONSTERS } from '@shared/monsters.js';
import { tameBeast } from './friendbeast.js';
import { createMonster } from './monster.js';
import { outlineGeometry } from './util.js';
import { paperMesh } from '../talfx.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const _c = new THREE.Color(), _h = {}, _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion();

// ---------------------------------------------------------------- 드문 빛깔
// 본디의 밝고 어두움은 그대로 두고 빛깔만 옮긴다. 아주 어두운 곳(눈동자·발톱)은 어둡게 남는다
const DYES = [null,
  (l, s) => [0.58 + 0.03 * s, l < 0.1 ? 0.3 : 0.6, l < 0.1 ? l * 1.6 + 0.1 : 0.7 + l * 0.29],
  (l, s) => [(0.9 + l * 0.14) % 1, l < 0.1 ? 0.45 : 0.72 + 0.2 * s, l < 0.1 ? l * 1.6 + 0.1 : 0.56 + l * 0.36],
  (l, s) => [0.108 + l * 0.032, 0.82 + 0.12 * s, l < 0.1 ? l + 0.05 : 0.27 + l * 0.52]];
const dyed = new Map();      // 본디 모양 → [빛깔별 모양]
function dyeGeo(geo, hue) {
  let set = dyed.get(geo); if (!set) dyed.set(geo, (set = []));
  if (set[hue]) return set[hue];
  const g = new THREE.BufferGeometry(), C = geo.attributes.color, n = C.count, out = new Float32Array(n * 3), f = DYES[hue], seen = new Map();
  for (let i = 0; i < n; i++) {
    const r = C.getX(i), a = C.getY(i), b = C.getZ(i), k = ((r * 63) | 0) * 4096 + ((a * 63) | 0) * 64 + ((b * 63) | 0); let q = seen.get(k);
    if (!q) { _c.setRGB(r, a, b).getHSL(_h, THREE.SRGBColorSpace); const [H, S, L] = f(_h.l, _h.s); _c.setHSL(H, S, L, THREE.SRGBColorSpace); seen.set(k, (q = [_c.r, _c.g, _c.b])); }
    out[i * 3] = q[0]; out[i * 3 + 1] = q[1]; out[i * 3 + 2] = q[2];
  }
  for (const name in geo.attributes) if (name !== 'color') g.setAttribute(name, geo.attributes[name]);
  g.setAttribute('color', new THREE.BufferAttribute(out, 3)); g.setIndex(geo.index); g.boundingBox = geo.boundingBox; g.boundingSphere = geo.boundingSphere;
  const { outline, far, ...rest } = geo.userData; Object.assign(g.userData, rest); if (far) g.userData.far = dyeGeo(far, hue);
  return (set[hue] = g);
}
export function dye(m, hue) {
  if (!hue || !m.mesh?.geometry?.attributes.color || m.hue) return m;
  m.hue = hue; m.mesh.geometry = dyeGeo(m.mesh.geometry, hue); if (m.outline) m.outline.geometry = outlineGeometry(m.mesh.geometry);
  if (hue === 3 && m.material.emissive) m.material.emissive.set('#2e1a00');
  return m;
}

// ---------------------------------------------------------------- 부적이 붙을 자리
// 몸의 (옆 sx, 높이 sy) 자리를 앞에서 겨누어 살갗을 찾는다. 본디 자세에서 한 번 찾아 두고 뼈에 붙인다
const ray = new THREE.Raycaster();
const BROW = { quad: [0.1, 0.75], biped: [0.235, 0.35], crab: [0.02, 0.5], bird: [0.03, 0.6], fowl: [0.13, 0.3], serpent: [0.05, 0.6], dragonfly: [0.05, 0.6], spider: [0.03, 0.7], golem: [0.05, 0.1], bonefish: [0.1, 0.5] };      // 머리뼈에서 올라가는 높이(키의 비율), 내려다보는 기울기
export function skinSpot(m, sx = 0, sy = 0.72, arch = '') {
  const [lift, tip] = BROW[arch] || [0.08, 0.3], down = sx ? 0.12 : tip;
  const mesh = m.mesh; if (!mesh?.isSkinnedMesh) return null;
  m.group.updateMatrixWorld(true);
  const s = m.group.getWorldScale(_w).x || 1, box = mesh.geometry.boundingBox || (mesh.geometry.computeBoundingBox(), mesh.geometry.boundingBox);
  const from = new THREE.Vector3(sx, sy, 0), dir = new THREE.Vector3(0, -down, -1).normalize(), S = m.scale * s, was = mesh.boundingSphere;
  const head = m.rig.index.head, H = box.max.y;
  if (head !== undefined && !sx) { m.bones[head].getWorldPosition(from); m.group.worldToLocal(from); from.y += (sy - 0.72 + lift) * H * m.scale; from.x = 0; } else { from.x = sx * box.max.x * m.scale; from.y = sy * H * m.scale; }
  from.z = (box.max.z + 1) * m.scale; from.y += down * (from.z - (head !== undefined && !sx ? m.group.worldToLocal(m.bones[head].getWorldPosition(new THREE.Vector3())).z : 0));
  from.applyMatrix4(m.group.matrixWorld); dir.transformDirection(m.group.matrixWorld);
  ray.set(from, dir); ray.far = 1e3; mesh.boundingSphere = null; let hit = null;
  try { hit = ray.intersectObject(mesh, false)[0]; } catch { /* 자리를 못 찾으면 붙이지 않는다 */ } mesh.boundingSphere = was;
  if (!hit) return null;
  const n = hit.face.normal.clone(), i = hit.face.a, bi = mesh.geometry.attributes.skinIndex.getX(i), bone = m.skeleton.bones[bi] || m.bones[bi];
  // 살갗의 방향은 겨눈 쪽으로 조금 눌러 종이가 옆으로 돌아가지 않게 한다
  n.transformDirection(mesh.matrixWorld); if (n.dot(dir) > 0) n.negate(); n.lerp(dir.clone().negate(), 0.45).normalize();
  return { p: hit.point.clone(), n, bone, S };
}
const UP = new THREE.Vector3(0, 1, 0), _m = new THREE.Matrix4(), _x = new THREE.Vector3(), _y = new THREE.Vector3();
// 살갗 자리에 종이를 세우는 방향
export function paperPose(spot, tilt = 0) {
  _y.copy(UP); _x.crossVectors(_y, spot.n).normalize(); if (_x.lengthSq() < 0.1) _x.set(1, 0, 0); _y.crossVectors(spot.n, _x);
  return new THREE.Quaternion().setFromRotationMatrix(_m.makeBasis(_x, _y, spot.n)).multiply(_q.setFromAxisAngle(_v.set(0, 0, 1), tilt));
}
export function stickPaper(m, pat, { sx = 0, sy = 0.72, size = 0.3, tilt = 0, arch = MONSTERS[m.monsterId]?.look.arch } = {}) {
  const spot = skinSpot(m, sx, sy, arch); if (!spot) return null;
  const p = paperMesh(pat); p.scale.setScalar(size); p.quaternion.copy(paperPose(spot, tilt)); p.position.copy(spot.p).addScaledVector(spot.n, 0.012 + size * 0.02).addScaledVector(_y, -size * 0.3);
  (m.group.parent || m.group).updateMatrixWorld(true); spot.bone.attach(p);
  return p;
}

// ---------------------------------------------------------------- 곁에 데리고 다니는 몸
const TALL = 1.02;      // 보통 몸집의 키(m). 납작하고 긴 놈은 길이로 맞춘다
const FIT = {};
export function petScale(id, z = 0) {
  if (!FIT[id]) { const m = createMonster(id), box = m.mesh?.geometry.boundingBox || new THREE.Box3(new THREE.Vector3(-0.5, 0, -0.5), new THREE.Vector3(0.5, 1, 0.5)), k = m.scale || 1; FIT[id] = Math.min(TALL / Math.max(0.3, m.height), 1.55 / Math.max(0.3, (box.max.z - box.min.z) * k), 1.5 / Math.max(0.3, (box.max.x - box.min.x) * k), 0.92 / Math.max(0.3, Math.cbrt(m.height * (box.max.z - box.min.z) * (box.max.x - box.min.x) * k * k))); m.dispose?.(); }
  return FIT[id] * SIZES[z].k;
}
export function petBeast(id, { hue = 0, z = 0, paper = true } = {}) {
  const m = tameBeast(id, { red: false }); dye(m, hue); if (MONSTERS[id].look.arch !== 'jelly' && paper) { m.group.updateMatrixWorld(true); m.tag = stickPaper(m, PETS[id].pat, { size: clamp(m.height * 0.145, 0.14, 0.4) }); }
  const k = petScale(id, z); m.group.scale.multiplyScalar(k); m.height *= k; m.pet = id;
  return m;
}

// 건물 충돌체. 서버의 이동 검증과 클라이언트의 길찾기가 함께 쓴다.
import { STRUCTURE_LIST, STRUCTURES } from './world.js';

const CELL = 16;
const grid = new Map();
const key = (cx, cz) => cx * 4096 + cz;

export const SOLIDS = [];
for (const s of STRUCTURE_LIST) {
  const def = STRUCTURES[s.kind];
  if (!def.solid) continue;
  const o = def.round
    ? { x: s.x, z: s.z, r: def.w / 2, reach: def.w / 2 }
    : { x: s.x, z: s.z, hw: def.w / 2, hd: def.d / 2, cos: Math.cos(s.rot), sin: Math.sin(s.rot), reach: Math.hypot(def.w, def.d) / 2 };
  SOLIDS.push(o);
  const x0 = Math.floor((o.x - o.reach) / CELL), x1 = Math.floor((o.x + o.reach) / CELL);
  const z0 = Math.floor((o.z - o.reach) / CELL), z1 = Math.floor((o.z + o.reach) / CELL);
  for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
    const k = key(cx, cz);
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(o);
  }
}

// (x,z)가 건물 안쪽인가. pad 가 양수면 그만큼 넓게, 음수면 안쪽으로 줄여서 본다
export function insideSolid(x, z, pad = 0) {
  const list = grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL)));
  if (!list) return false;
  for (const o of list) {
    const dx = x - o.x, dz = z - o.z;
    if (o.r !== undefined) { if (o.r + pad > 0 && Math.hypot(dx, dz) < o.r + pad) return true; continue; }
    const lx = dx * o.cos - dz * o.sin, lz = dx * o.sin + dz * o.cos;
    if (Math.abs(lx) < o.hw + pad && Math.abs(lz) < o.hd + pad) return true;
  }
  return false;
}

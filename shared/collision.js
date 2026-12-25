// 건물 충돌체. 서버의 이동 검증과 클라이언트의 길찾기가 함께 쓴다.
import { STRUCTURE_LIST, STRUCTURES } from './world.js';
import { PLOT } from './plot.js';
import { SEAT, RING_GATE, ringAt } from './ring.js';
import { TAVERNS, INN_WALLS, INN_BOXES, innWorld } from './tavern.js';

const CELL = 16;
const grid = new Map();
const key = (cx, cz) => cx * 4096 + cz;

export const SOLIDS = [];
function add(o) {
  SOLIDS.push(o);
  const x0 = Math.floor((o.x - o.reach) / CELL), x1 = Math.floor((o.x + o.reach) / CELL);
  const z0 = Math.floor((o.z - o.reach) / CELL), z1 = Math.floor((o.z + o.reach) / CELL);
  for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
    const k = key(cx, cz);
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(o);
  }
}
for (const s of STRUCTURE_LIST) {
  const def = STRUCTURES[s.kind];
  if (!def.solid) continue;
  add(def.round
    ? { x: s.x, z: s.z, r: (def.w / 2) * (s.s || 1), reach: (def.w / 2) * (s.s || 1) }
    : { x: s.x, z: s.z, hw: (s.len || def.w) / 2, hd: def.d / 2, cos: Math.cos(s.rot), sin: Math.sin(s.rot), reach: Math.hypot(s.len || def.w, def.d) / 2 });
}
// 주막의 벽과 상
export const innBoxes = (t) => [...INN_WALLS, ...INN_BOXES].map(([lx, lz, hw, hd]) => { const [x, z] = innWorld(t, lx, lz); return { x, z, hw, hd, cos: t.c, sin: t.s, reach: Math.hypot(hw, hd) }; });
for (const t of TAVERNS) for (const b of innBoxes(t)) add(b);
// 비무장의 층계 자리: 활꼴이라 잘게 나눠 막는다
for (const side of [-1, 1]) for (let i = 0, n = 7; i < n; i++) {
  const a = RING_GATE + side * (Math.PI / 2) + ((i + 0.5) / n * 2 - 1) * SEAT.span, d = SEAT.step * SEAT.rows, r = SEAT.from + d / 2, [x, z] = ringAt(a, r), hw = r * SEAT.span / n + 0.2;
  add({ x, z, hw, hd: d / 2, cos: Math.cos(a), sin: Math.sin(a), reach: Math.hypot(hw, d / 2) });
}
// 집터는 담 안쪽이 통째로 막혀 있다(대문으로 들어가면 따로 떨어진 공간이다)
add({ x: PLOT.x, z: PLOT.z, hw: PLOT.hw, hd: PLOT.hd, cos: Math.cos(PLOT.rot), sin: Math.sin(PLOT.rot), reach: PLOT.r, plot: true });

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

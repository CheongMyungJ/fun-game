// 던전 안에서 돌아가는 길: 열린 길로 이어진 방의 한가운데와 한가운데를 잇는 줄을 따라간다
import { dunWalk, roomPos, roomAt, isOpen, dunRoute } from '../../shared/dungeons.js';

function clear(run, x0, z0, x1, z1) {
  const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 1.5);
  for (let i = 1; i < n; i++) if (!dunWalk(run.dun, run.open, x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n, 0.3)) return false;
  return true;
}
// 어디쯤인가: 방 안이면 { r 방 }, 길 위면 가장 가까운 열린 길 { k, a, b }
export function whereIn(run, x, z) {
  const d = run.dun, r = roomAt(d, x, z); if (r >= 0) return { r };
  let best = null, bd = Infinity;
  d.links.forEach((l, k) => {
    if (!isOpen(run.open, k)) return;
    const [ax, az] = roomPos(d, l[0]), [bx, bz] = roomPos(d, l[1]), dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))), q = Math.hypot(x - ax - dx * t, z - az - dz * t);
    if (q < bd) { bd = q; best = { k, a: l[0], b: l[1] }; }
  });
  return best || { r: 0 };
}
// (x,z) 에서 (tx,tz) 로 가려면 지금 어디를 보고 걸어야 하나
export function dunSteer(run, x, z, tx, tz) {
  if (clear(run, x, z, tx, tz)) return [tx, tz];
  const d = run.dun, a = whereIn(run, x, z), b = whereIn(run, tx, tz), from = a.r !== undefined ? [a.r] : [a.a, a.b], to = b.r !== undefined ? [b.r] : [b.a, b.b];
  let way = null, bl = Infinity;
  for (const i of from) for (const j of to) {
    const q = dunRoute(d, run.open, i, j); if (!q) continue;
    const [ix, iz] = roomPos(d, i), [jx, jz] = roomPos(d, j); let L = Math.hypot(ix - x, iz - z) + Math.hypot(jx - tx, jz - tz);
    for (let n = 1; n < q.length; n++) { const [ax, az] = roomPos(d, q[n - 1]), [bx, bz] = roomPos(d, q[n]); L += Math.hypot(bx - ax, bz - az); }
    if (L < bl) { bl = L; way = q; }
  }
  if (!way) return [tx, tz];
  // 갈 줄에서 바로 보이는 가장 먼 방(둘 앞까지만 본다)
  for (let n = Math.min(way.length - 1, 2); n >= 0; n--) { const [px, pz] = roomPos(d, way[n]); if (Math.hypot(px - x, pz - z) > 0.6 && clear(run, x, z, px, pz)) return [px, pz]; }
  return roomPos(d, way[0]);
}

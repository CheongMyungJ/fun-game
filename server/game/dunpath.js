// 던전 안에서 돌아가는 길: 방의 한가운데와 한가운데를 잇는 줄을 따라간다
import { dunWalk, roomPos, roomAt } from '../../shared/dungeons.js';

function clear(run, x0, z0, x1, z1) {
  const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 1.5);
  for (let i = 1; i < n; i++) if (!dunWalk(run.dun, run.open, x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n, 0.3)) return false;
  return true;
}
// 방의 줄에서 어디쯤인가: 방 i 안이면 i, 길 위면 i 와 i+1 사이
function along(d, x, z) {
  const r = roomAt(d, x, z);
  if (r >= 0) return r;
  let best = 0, bd = Infinity;
  for (let i = 0; i < d.rooms.length - 1; i++) {
    const [ax, az] = roomPos(d, i), [bx, bz] = roomPos(d, i + 1), dx = bx - ax, dz = bz - az;
    const t = Math.max(0.01, Math.min(0.99, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))), q = Math.hypot(x - ax - dx * t, z - az - dz * t);
    if (q < bd) { bd = q; best = i + t; }
  }
  return best;
}
// (x,z) 에서 (tx,tz) 로 가려면 지금 어디를 보고 걸어야 하나
export function dunSteer(run, x, z, tx, tz) {
  if (clear(run, x, z, tx, tz)) return [tx, tz];
  const d = run.dun, a = along(d, x, z), b = along(d, tx, tz);
  if (Math.abs(a - b) < 0.02) return [tx, tz];
  const next = roomPos(d, b > a ? Math.floor(a) + 1 : Math.ceil(a) - 1);
  return clear(run, x, z, next[0], next[1]) ? next : roomPos(d, Math.round(a));
}

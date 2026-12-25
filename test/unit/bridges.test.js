// 다리마다 양쪽 물가의 여러 자리에서 자동 이동으로 건너 본다. 길찾기(pathfind.js)가 낸 길을 화면과 같은 잔걸음으로 걸어,
// 다리 옆구리나 난간에 걸려 멈추지 않는지 본다
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

const shared = new URL('../../shared/', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, n) => n(s.startsWith('@shared/') ? '${shared}' + s.slice(8) : s, c);`));
const { PathSearch, canWalkStraight, nearestWalkable } = await import('../../client/src/pathfind.js');
const { DECKS, deckAt, STEP_UP } = await import('../../shared/world.js');
const { groundAt } = await import('../../client/src/engine/terrain.js');

// player.js 의 passable 과 같은 규칙
const ok = (x0, z0, x1, z1) => { const g = groundAt(x1, z1), up = g - groundAt(x0, z0), d = Math.hypot(x1 - x0, z1 - z0); return !(d > 0.01 && up / d > 1.6 && !(up <= STEP_UP && deckAt(x1, z1) === g)); };
function walk(x, z, tx, tz) {
  const s = new PathSearch(x, z, { x: tx, z: tz, r: 2 }, { level: 60 }); let n = 0; while (!s.done && n++ < 4000) s.step(20);
  if (!s.path) return '길 없음';
  const p = s.path; let i = 0, look = 0, stuck = 0;
  for (let t = 0; t < 9000; t++) {
    if (Math.hypot(tx - x, tz - z) < 3) return '';
    while (i < p.length - 1 && Math.hypot(p[i][0] - x, p[i][1] - z) < 1.4) i++;
    if (--look <= 0) { look = 15; for (let k = Math.min(p.length - 1, i + 4); k > i; k--) if (Math.hypot(p[k][0] - x, p[k][1] - z) < 22 && canWalkStraight(x, z, ...p[k])) { i = k; break; } }
    const dx = p[i][0] - x, dz = p[i][1] - z, d = Math.hypot(dx, dz) || 1, st = Math.min(d, 0.092), a = (dx / d) * st, b = (dz / d) * st;
    if (ok(x, z, x + a, z + b)) { x += a; z += b; } else if (Math.abs(a) > 1e-4 && ok(x, z, x + a, z)) x += a; else if (Math.abs(b) > 1e-4 && ok(x, z, x, z + b)) z += b; else stuck++;
    if (stuck > 60) return `걸림 ${x.toFixed(1)},${z.toFixed(1)}`;
  }
  return `못 닿음 ${x.toFixed(1)},${z.toFixed(1)}`;
}

test('모든 다리를 양쪽 어느 물가에서든 건넌다', () => {
  const bad = [];
  for (const d of DECKS) {
    if (d.kind === 'pier') continue;
    const at = (e, out, side) => { const a = e * (d.len / 2 + out), p = nearestWalkable(d.x + d.sin * a + d.cos * side, d.z + d.cos * a - d.sin * side, 12); return p && [p.x, p.z]; };
    for (const e of [1, -1]) for (const side of [-14, -6, 0, 6, 14]) { const a = at(e, side ? 3 : 8, side), b = at(-e, 6, -side * 0.5); if (!a || !b) continue; const r = walk(...a, ...b); if (r) bad.push(`${d.id} ${a.map((v) => v.toFixed(0))} → ${b.map((v) => v.toFixed(0))}: ${r}`); }
  }
  assert.deepEqual(bad, []);
});

// 마을과 주막: 건물이 겹치지 않고, 누구나 문으로 들어가 앉고, 한 상을 나눠 먹고, 소문을 듣는다
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../sim.js';
import { LAYOUT, DECOR, TOWN_TREES, STRUCTURES } from '../../shared/town.js';
import { boxesHit } from '../../shared/plot.js';
import { TAVERNS, TABLES, SEATS, REGULARS, DISHES, INN, INN_REST, innWorld, innLocal, innAt, seatOpen } from '../../shared/tavern.js';
import { TOWNS, NPCS, ROADS, walkable, terrainHeight, groundHeight } from '../../shared/world.js';
import { insideSolid } from '../../shared/collision.js';
import { INTERACT_RANGE } from '../../shared/constants.js';

const WALL = new Set(['fence', 'stonewall', 'palisade']);
// 0.25m 격자로 걸어서 닿는 곳(몸 두께 0.35m)
function reach(t, from) {
  const seen = new Set(), key = (a, b) => a + ',' + b, q = [from.map((v) => Math.round(v * 4))]; seen.add(key(...q[0]));
  while (q.length) {
    const [a, b] = q.pop();
    for (const [da, db] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const na = a + da, nb = b + db, k = key(na, nb); if (seen.has(k) || Math.abs(na) > 36 || nb < -26 || nb > 32) continue;
      const [x, z] = innWorld(t, na / 4, nb / 4); if (insideSolid(x, z, 0.35) || !walkable(x, z)) continue;
      seen.add(k); q.push([na, nb]);
    }
  }
  return (lx, lz, r) => { for (const s of seen) { const [a, b] = s.split(',').map(Number); if (Math.hypot(a / 4 - lx, b / 4 - lz) <= r) return true; } return false; };
}

test('마을: 건물과 살림이 서로 겹치지 않고, 나무와 마을 사람도 건물에 박히지 않는다', () => {
  for (const t of TOWNS) {
    const box = [...LAYOUT[t.id], ...DECOR[t.id]].filter(([k]) => k !== 'lanternline' && k !== 'starline').map(([k, x, z, r, o]) => { const d = STRUCTURES[k]; assert.ok(d, k); return { k, x, z, b: [x, z, (o?.len ?? d.w) / 2, d.d / 2, r] }; });
    box.forEach((a, i) => box.slice(0, i).forEach((b) => { if (!(WALL.has(a.k) && WALL.has(b.k)) && Math.hypot(a.x - b.x, a.z - b.z) < 16) assert.ok(!boxesHit(a.b, b.b, 0.05), `${t.id} ${a.k}(${a.x}, ${a.z}) × ${b.k}(${b.x}, ${b.z})`); }));
    for (const [k, x, z] of TOWN_TREES[t.id]) for (const b of box) assert.ok(!boxesHit([x, z, 0.5, 0.5, 0], b.b), `${t.id} ${k} × ${b.k}`);
  }
  for (const n of NPCS) if (TOWNS.some((t) => Math.hypot(t.x - n.x, t.z - n.z) < t.r)) assert.ok(walkable(n.x, n.z) && !insideSolid(n.x, n.z, 0.1), n.id);
});

test('마을: 큰길이 건물에 막히지 않는다', () => {
  for (const road of ROADS) { const pts = road.pts || road; for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])); for (let k = 0; k <= n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n; if (TOWNS.some((t) => { const d = Math.hypot(t.x - x, t.z - z); return d < t.r + 8 && d > 6; })) assert.ok(!insideSolid(x, z, 0.4), `길 (${x.toFixed(1)}, ${z.toFixed(1)})`); } } }
});

test('주막: 바깥에서 문으로 걸어 들어가 빈자리와 주모에게 닿고, 벽은 막혀 있다', () => {
  assert.deepEqual(TAVERNS.map((t) => t.id).sort(), ['beomgol', 'hin', 'naru', 'reed', 'sanchae', 'star', 'susu']);
  for (const t of TAVERNS) {
    const go = reach(t, [0, 7]);
    SEATS.forEach(([lx, lz], s) => { if (seatOpen(s)) assert.ok(go(lx, lz, 1.3), `${t.id} 자리 ${s}`); });
    const n = NPCS.find((o) => o.id === 'tavern_' + t.id), [kx, kz] = innLocal(t, n.x, n.z);
    assert.equal(innAt(n.x, n.z), t); assert.ok(go(kx, kz, INTERACT_RANGE - 0.3), t.id + ' 주모');
    for (const lx of [-4, 4]) { const [x, z] = innWorld(t, lx, INN.z1); assert.ok(insideSolid(x, z)); }
    const [dx, dz] = innWorld(t, 0, INN.z1); assert.ok(!insideSolid(dx, dz, 0.5), t.id + ' 문');
    // 바닥은 땅보다 한 단 높고 방 안에서 고르다
    const hs = [[0, 0.8], [-5, 2], [5, 0], [-1, -3]].map(([lx, lz]) => { const [x, z] = innWorld(t, lx, lz); assert.ok(groundHeight(x, z) > terrainHeight(x, z)); return groundHeight(x, z); });
    assert.ok(Math.max(...hs) - Math.min(...hs) < 0.02, t.id + ' 바닥 ' + hs);
  }
});

test('주막: 단골 자리와 남이 앉은 자리에는 앉지 못하고, 앉으면 천천히 차오르고, 오래 앉으면 푹 쉰다', () => {
  for (const s of REGULARS) assert.ok(!seatOpen(s)); assert.ok(TABLES.every((_, tb) => SEATS.some(([, , , k], s) => k === tb && seatOpen(s))));
  const s = new Sim(), t = TAVERNS[0], at = (n) => innWorld(t, SEATS[n][0], SEATS[n][1] + 0.3), a = s.join('swordsman', 12, at(0)), b = s.join('archer', 12, at(1));
  s.send(a, { t: 'inn', a: 'sit', i: 0, s: REGULARS[0] }); assert.equal(a.inn, null);
  s.send(a, { t: 'inn', a: 'sit', i: 1, s: 0 }); assert.equal(a.inn, null, '먼 주막');
  s.send(a, { t: 'inn', a: 'sit', i: 0, s: 0 }); assert.equal(a.inn.s, 0); s.send(b, { t: 'inn', a: 'sit', i: 0, s: 0 }); assert.equal(b.inn, null, '이미 앉은 자리');
  s.send(b, { t: 'inn', a: 'sit', i: 0, s: 1 }); assert.ok(b.inn); assert.ok(s.got(a, 'inn', (m) => m.s === 'sit' && m.id === b.id).length, '옆 사람이 앉는 것이 보인다');
  a.hp = 10; s.run(3); assert.ok(a.hp > 10 + a.stats.mhp * 0.09, 'hp ' + a.hp);
  s.run(INN_REST.sec); assert.ok(a.buffs.some((x) => x.id === 'rest'), '푹 쉼');
  s.send(a, { t: 'inn', a: 'up' }); assert.equal(a.inn, null); assert.deepEqual(s.errors, []);
});

test('주막: 한 상은 같은 상에 앉은 이들이 나눠 먹고, 걷거나 구르면 일어선다', () => {
  const s = new Sim(), t = TAVERNS[0], d = DISHES[t.id], at = (n) => innWorld(t, SEATS[n][0], SEATS[n][1] + 0.3);
  const a = s.join('swordsman', 12, at(0)), b = s.join('mage', 12, at(1)), c = s.join('archer', 12, at(4));
  a.gold = d.price + 5; [[a, 0], [b, 1], [c, 4]].forEach(([p, n]) => s.send(p, { t: 'inn', a: 'sit', i: 0, s: n }));
  s.send(a, { t: 'inn', a: 'order' }); assert.equal(a.gold, 5);
  const ate = (p) => p.buffs.some((x) => x.id === 'food' && x.name === d.name); assert.ok(ate(a) && ate(b)); assert.ok(!ate(c), '다른 상');
  s.run(7); s.send(c, { t: 'inn', a: 'order' }); if (c.gold < d.price) assert.ok(!ate(c));
  s.send(b, { t: 'dodge', x: b.x, z: b.z, r: 0 }); s.run(0.2); assert.equal(b.inn, null, '구르기');
  const [x, z] = innWorld(t, 0, 1.4); for (let i = 1; i <= 8; i++) { s.send(a, { t: 'mv', x: a.x + (x - a.x) * i / 8, z: a.z + (z - a.z) * i / 8, r: 0, m: 1 }); s.run(0.15); } assert.equal(a.inn, null, '걸어 나가기'); assert.deepEqual(s.errors, []);
});

test('주막: 소문은 늘 있고 빈칸이 없으며, 가 볼 곳이 붙으면 지도 안이다', () => {
  const s = new Sim({ empty: false });
  for (const t of TAVERNS) {
    const p = s.join('swordsman', 28, innWorld(t, SEATS[0][0], SEATS[0][1] + 0.3)); s.send(p, { t: 'inn', a: 'sit', i: t.i, s: 0 }); assert.ok(p.inn, t.id);
    const said = new Set();
    for (let i = 0; i < 6; i++) { s.send(p, { t: 'inn', a: 'talk' }); s.run(5); for (const m of s.got(p, 'inn', (o) => o.s === 'talk')) { said.add(m.text); assert.ok(m.text.length > 8 && !/undefined|NaN|null|\[object/.test(m.text), m.text); if (m.go) assert.ok(Number.isFinite(m.go.x) && Number.isFinite(m.go.z) && m.go.label, m.text); } }
    assert.ok(said.size >= 2, t.id + ' 소문 ' + said.size);
  }
  assert.deepEqual(s.errors.filter((e) => !/db|null/.test(e)), []);
});

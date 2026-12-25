// 우두머리가 제 돌진으로 울타리를 넘어도, 싸우던 사람이 안에 있으면 돌아가 체력을 채우지 않는다
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../sim.js';
import { SPAWNS, walkable, inTown } from '../../shared/world.js';

// 우두머리 자리에서 한쪽으로 46m 가 다 땅인 방향을 찾는다
const H = SPAWNS.find((q) => q.m === 'dongjang') || SPAWNS.find((q) => q.m === 'icedeer');
const dir = (() => { for (let a = 0; a < 6.28; a += 0.1) { let ok = true; for (let d = 0; d < 47 && ok; d++) ok = walkable(H.x + Math.sin(a) * d, H.z + Math.cos(a) * d) && !inTown(H.x + Math.sin(a) * d, H.z + Math.cos(a) * d); if (ok) return a; } })();
const at = (d) => [H.x + Math.sin(dir) * d, H.z + Math.cos(dir) * d];
const scene = (far) => {
  const s = new Sim({ empty: true }), p = s.join('swordsman', 40, at(far)), m = s.mob('geumdak', H.x, H.z);
  m.target = p.id; m.state = 'chase'; m.hp = Math.round(m.def.hp * 0.5); s.w.moveEnt(m, ...at(m.def.leash + 3)); s.put(p, ...at(far)); return { s, p, m };
};
const home = (m) => Math.hypot(m.x - m.hx, m.z - m.hz);

test('상대가 울타리 안에 있으면 넘어간 우두머리가 돌아와 계속 싸운다', () => {
  assert.ok(dir !== undefined); const { s, p, m } = scene(20), half = m.def.hp * 0.5 + 1; let back = false;
  s.run(5, () => { p.hp = p.stats.mhp; p.dead = false; assert.ok(m.hp <= half, '체력을 되찾았다'); back ||= home(m) < m.def.leash; });
  assert.ok(back, `못 돌아옴 ${home(m)}`);
});
test('상대까지 울타리를 넘었으면 예전처럼 돌아간다', () => { const { s, m } = scene(43); s.run(0.3); assert.equal(m.hp, m.def.hp); });
test('막힌 곳에 걸려 오래 못 돌아오면 물러간다', () => {
  const { s, p, m } = scene(20); s.run(8, () => { p.hp = p.stats.mhp; p.dead = false; m.target = p.id; if (m.state !== 'return' && m.state !== 'idle') { m.state = 'chase'; m.cur = null; s.w.moveEnt(m, ...at(m.def.leash + 3)); } else return true; }); assert.equal(m.hp, m.def.hp);
});

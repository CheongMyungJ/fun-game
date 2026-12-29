// 사냥터: 우두머리의 자리와 떨어져 있고, 자동사냥이 넓은 곳도 두루 돌고, 한꺼번에 날아온 여러 발에 쓰러지지 않고, 악몽은 앞 단계보다 질기다
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { Sim } from '../sim.js';
import { SPAWNS, areaAt, walkable } from '../../shared/world.js';
import { MONSTERS, scaleDef, wildDef } from '../../shared/monsters.js';
import { DUNGEON, DUNGEONS, lvAt } from '../../shared/dungeons.js';
import { MARE, MARE_FIELD, bossMul, mareMul } from '../../shared/mare.js';
import { SALVO } from '../../shared/constants.js';
import { spawnProjectiles } from '../../server/game/combat.js';
import { gridOf } from '../../server/game/aoi.js';

let G;
before(async () => { const root = new URL('../../shared/', import.meta.url).href; register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { return n(s.startsWith('@shared/') ? '${root}' + s.slice(8) : s, c); }`)); G = await import('../../client/src/ground.js'); });
const mobs = SPAWNS.filter((s) => !MONSTERS[s.m].boss), bosses = SPAWNS.filter((s) => MONSTERS[s.m].boss);

test('사냥터 한가운데에서 자동사냥으로 닿는 곳에, 또 가장자리에서 눈에 띄는 곳에 우두머리가 없다', () => {
  for (const b of bosses) for (const s of mobs) { const d = Math.hypot(s.x - b.x, s.z - b.z), see = MONSTERS[b.m].aggro; assert.ok(d > G.GROUND.reach && d > s.r + see + 5, `${b.m} ${s.m} ${d.toFixed(0)}`); }
  for (const s of mobs) { let ok = 0; for (let i = 0; i < 80; i++) { const a = i * 2.4, d = Math.sqrt(i / 80) * s.r; if (walkable(s.x + Math.sin(a) * d, s.z + Math.cos(a) * d)) ok++; } assert.ok(MONSTERS[s.m].float || ok >= 55, `${s.m} ${ok}`); assert.ok(areaAt(s.x, s.z), s.m); }
});

test('자동사냥: 넓은 사냥터에서도 오래도록 잡을 상대가 있다. 제 사냥터의 몬스터만 멀리까지 찾고 우두머리는 찾아가지 않는다', () => {
  for (const id of ['boar', 'wolf', 'fox', 'icedeer']) {
    const g = SPAWNS.find((s) => s.m === id), s = new Sim({ empty: false }), p = s.join('swordsman', 50, [g.x, g.z]), A = G.groundsAt(g.x, g.z); assert.ok(A.includes(g)); s.run(0.3);
    let kills = 0, idle = 0, n = 0, i = -1, to = null;
    s.run(200, () => {      // 닿으면 바로 쓰러뜨리는 사람: 되살아나는 수보다 빨리 잡아도 마르지 않는가
      n++; p.hp = p.stats.mhp; p.dead = false; const L = [...s.w.monsters.values()].filter((m) => !m.dead && !m.def.boss && G.inGrounds(A, m.type, m.x, m.z)).map((m) => [Math.hypot(m.x - p.x, m.z - p.z), m]).filter(([d]) => d < 48).sort((a, b) => a[0] - b[0]);
      let at = L[0] && [L[0][1].x, L[0][1].z]; if (!L.length) { idle++; if (!to || Math.hypot(to[0] - p.x, to[1] - p.z) < 3) to = G.tourAt(A, ++i); at = to; }
      else if (L[0][0] < 2.5) { if (n % 40 === 0) { const m = L[0][1]; m.hp = 0; m.dead = true; m.slot.mon = null; m.slot.respawnAt = s.t + 4000 + g.respawn * 1000; s.w.monsters.delete(m.id); gridOf(s.w, m).remove(m); kills++; } return false; }
      const r = Math.atan2(at[0] - p.x, at[1] - p.z); s.put(p, p.x + Math.sin(r) * 0.32, p.z + Math.cos(r) * 0.32); return false;
    });
    assert.ok(kills > 24, `${id} ${kills}`); assert.ok(idle / n < 0.3, `${id} 빈 시간 ${(idle / n).toFixed(2)}`);
  }
  for (const b of bosses) assert.ok(!G.inGrounds(G.groundsAt(b.x, b.z), b.m, b.x, b.z), b.m);
  const g = SPAWNS.find((s) => s.m === 'wolf'); assert.deepEqual(G.tourAt([g], 0), [g.x, g.z]); for (let i = 1; i < 9; i++) { const [x, z] = G.tourAt([g], i); assert.ok(Math.hypot(x - g.x, z - g.z) < g.r); }
  assert.deepEqual(G.groundsAt(0, 230), []);      // 마을
});

test('여러 발을 한꺼번에 맞으면 셋째 발부터는 덜 아프다. 따로 쏜 것과 다른 사람이 맞은 것은 온전하다', () => {
  const s = new Sim({ empty: true }), p = s.join('swordsman', 28, [0, 700]), q = s.join('archer', 28, [0, 704]); s.run(0.3);
  const m = s.mob('gangcheori', 0, 690), take = (who, n) => { who.hp = who.stats.mhp = 1e7; who.graceUntil = 0; const h = who.hp; spawnProjectiles(s.w, m.id, false, who.x, who.z - 1, 0, { shape: 'proj', speed: 14, range: 3, rad: 0.9, n, spread: 0, mult: 1 }, null, 500, gridOf(s.w, m), 28); s.run(0.6); return h - who.hp; };
  const one = take(p, 1), nine = take(p, 9); assert.ok(one > 0); assert.ok(nine / one > SALVO.full && nine / one < SALVO.full + 7 * SALVO.rest * 1.4 + 0.5, `${(nine / one).toFixed(2)}`);
  const two = take(q, 2) / take(q, 1); assert.ok(two > 1.6 && two < 2.5, `${two}`);
  // 코앞에서 다 맞아도 체력이 가득하면 버틴다(그 레벨의 우두머리)
  for (const b of bosses) for (const a of MONSTERS[b.m].attacks) if (a.shape === 'proj') assert.ok((SALVO.full + ((a.n || 1) - SALVO.full) * SALVO.rest) * a.mult < 5.6, `${b.m}`);
});

test('악몽의 우두머리는 앞 단계보다 체력이 적지 않다', () => {
  for (const d of Object.values(DUNGEONS)) { const m = d.boss.m; if (!MONSTERS[m].boss) continue; const hard = scaleDef(MONSTERS[m], lvAt(d, 1), { hp: DUNGEON.hard.hp }).hp, L = lvAt(d, 2), hp = scaleDef(MONSTERS[m], L, { hp: mareMul(m, L, hard).hp }).hp; assert.ok(hp > hard * (MARE.over - 0.02), `${d.id} ${hp} ${hard}`); }
  for (const [id, L] of Object.entries(MARE_FIELD)) { const was = wildDef(MONSTERS[id]).hp, k = mareMul(id, L, was); assert.ok(scaleDef(MONSTERS[id], L, { hp: k.hp }).hp > was * (MARE.over - 0.02), id); assert.equal(k.atk, bossMul(id, L).atk); }
});

// 바람벌: 땅과 길, 새 몬스터의 버릇, 이야기
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../sim.js';
import { REED, REED_CAMP, SPAWNS, NPCS, NPC_BY_ID, STRUCTURE_LIST, ZONES, TOWNS, ROADS, walkable, terrainHeight, areaAt, biomeAt, generateNodes, fishingSpotAt } from '../../shared/world.js';
import { insideSolid } from '../../shared/collision.js';
import { MONSTERS } from '../../shared/monsters.js';
import { ITEMS, SHOPS, RECIPES } from '../../shared/items.js';
import { QUESTS, QUEST_BY_ID } from '../../shared/quests.js';
import { xpToNext } from '../../shared/formulas.js';
import { ST_SHAM, ST_STUN } from '../../shared/protocol.js';
import { startAttack } from '../../server/game/monsters.js';

const near = (o) => Math.hypot(o.x - REED.x, o.z - REED.z) < REED.r + 12;
const IDS = ['heojaebi', 'gale', 'susal', 'topge'];

test('바람벌: 사람과 몬스터, 채집지는 디딜 수 있는 곳에 있고 이웃 땅과 겹치지 않는다', () => {
  const people = NPCS.filter((n) => n.id.endsWith('_reed')); assert.equal(people.length, 4);
  for (const n of people) {
    if (n.inn !== undefined) { assert.ok(walkable(n.x, n.z) && !insideSolid(n.x, n.z, 0.1), n.id); continue; }      // 주모는 술청 뒤에 선다(닿을 수 있는지는 inn.test.js)
    assert.ok(walkable(n.x, n.z) && !insideSolid(n.x, n.z, 0.2), n.id); assert.ok(Math.hypot(n.x - REED_CAMP.x, n.z - REED_CAMP.z) < 13, n.id);
    let free = 0; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, x = n.x + Math.sin(a) * 2, z = n.z + Math.cos(a) * 2; if (walkable(x, z) && !insideSolid(x, z, 0.4)) free++; } assert.ok(free >= 6, '다가갈 수 있다 ' + n.id + free);
  }
  const sp = SPAWNS.filter((s) => IDS.includes(s.m)); assert.deepEqual(sp.map((s) => s.m).sort(), [...IDS].sort());
  for (const s of sp) {
    let ok = 0; for (let i = 0; i < 80; i++) { const a = i * 2.4, d = Math.sqrt(i / 80) * s.r, x = s.x + Math.sin(a) * d, z = s.z + Math.cos(a) * d; if (terrainHeight(x, z) > (MONSTERS[s.m].amphibious ? -0.8 : 0.3)) ok++; }
    assert.ok(ok >= 60, s.m + ' ' + ok); assert.ok(Math.hypot(s.x - REED_CAMP.x, s.z - REED_CAMP.z) - s.r > 24, '주막은 안전하다 ' + s.m);
    assert.equal(areaAt(s.x, s.z).id, 'reed', s.m); assert.equal(biomeAt(s.x, s.z).biome, 'reed');
  }
  for (const n of generateNodes().filter(near)) assert.ok(walkable(n.x, n.z), n.type);
  for (const o of ZONES) if (o.id !== 'reed') assert.ok(Math.hypot(o.x - REED.x, o.z - REED.z) > o.r + REED.r - 36, o.id);
  for (const t of TOWNS) assert.ok(Math.hypot(t.x - REED.x, t.z - REED.z) > t.r + REED.r, t.id);
  for (const s of STRUCTURE_LIST.filter((o) => o.town === null && near(o))) assert.ok(terrainHeight(s.x, s.z) > 0, s.kind);
  assert.equal(fishingSpotAt(468, -20), 'sea');
});

test('바람벌: 길은 막힘없이 이어지고 가파르지 않다', () => {
  for (const road of ROADS.filter((r) => r.some(([x, z]) => Math.hypot(x - REED.x, z - REED.z) < 60))) {
    let prev = null, steep = 0;
    for (let i = 1; i < road.length; i++) {
      const [ax, az] = road[i - 1], [bx, bz] = road[i], len = Math.hypot(bx - ax, bz - az);
      for (let s = 0; s <= len; s += 0.8) {
        const x = ax + ((bx - ax) * s) / len, z = az + ((bz - az) * s) / len, h = terrainHeight(x, z);
        assert.ok(walkable(x, z) && !insideSolid(x, z, 0.5), `${x.toFixed(1)},${z.toFixed(1)}`);
        if (prev !== null) steep = Math.max(steep, Math.abs(h - prev) / 0.8); prev = h;
      }
    }
    assert.ok(steep < 1.1, '가파르지 않다 ' + steep.toFixed(2));
  }
});

test('허재비: 허수아비인 척 꼼짝 않다가 다가가면 덤비고, 먼저 알아보고 때리면 크게 다친다', () => {
  const s = new Sim(), p = s.join('archer', 27, [340, -130]), m = s.mob('heojaebi', 340, -112); p.graceUntil = s.t + 1e9;
  s.run(12); assert.ok(m.st & ST_SHAM); assert.equal(m.state, 'idle'); assert.deepEqual([m.x, m.z], [m.hx, m.hz], '배회하지 않는다');
  s.put(p, 340, -107.5); s.run(1.5); assert.ok(!(m.st & ST_SHAM)); assert.notEqual(m.state, 'idle');
  // 멀리 달아나면 돌아가 다시 허수아비가 된다
  s.put(p, 250, -20); s.run(20, () => m.st & ST_SHAM); assert.ok(m.st & ST_SHAM); assert.equal(m.hp, m.mhp);
  // 먼저 쏜다
  s.put(p, 340, -122); s.clear(p);
  const r = Math.atan2(m.x - p.x, m.z - p.z); s.run(1); s.cast(p, 'b0', r); s.run(1.6, () => s.got(p, 'hit').length);
  const hit = s.got(p, 'hit')[0]; assert.ok(hit, '화살이 맞는다'); assert.equal(hit.b, 3); assert.ok(m.st & ST_STUN); assert.ok(!(m.st & ST_SHAM)); assert.deepEqual(s.errors, []);
});

test('수살귀: 닻에 걸리면 끌려가고, 끌려가는 동안 보낸 자리는 듣지 않는다', () => {
  const s = new Sim(), p = s.join('swordsman', 28, [440, -40]); s.run(6); p.hp = p.stats.mhp = 99999; p.graceUntil = 0;
  const m = s.mob('susal', 440, -30); m.state = 'chase'; m.target = p.id; m.awake = true; s.clear(p);
  startAttack(s.w, m, p, 1, s.t); s.run(1.4, () => s.got(p, 'pull').length);
  const g = s.got(p, 'pull')[0]; assert.ok(g); assert.equal(g.id, p.id); assert.equal(g.s, m.id); assert.ok(Math.hypot(p.x - m.x, p.z - m.z) < 3.2); assert.ok(walkable(p.x, p.z));
  const at = [p.x, p.z], rej = s.w.metrics.moveRejects; s.send(p, { t: 'mv', x: 440, z: -40, r: 0, m: 1 }); assert.deepEqual([p.x, p.z], at); assert.equal(s.w.metrics.moveRejects, rej);
  s.run(0.6); s.send(p, { t: 'mv', x: at[0], z: at[1] - 0.4, r: 0, m: 1 }); assert.ok(Math.abs(p.z - at[1] + 0.4) < 1e-6, '그 뒤로는 다시 걷는다');
  // 이어서 내려친다
  s.run(1.2, () => m.cur); assert.equal(m.cur?.idx ?? 2, 2); assert.deepEqual(s.errors, []);
});

test('회오리매와 탑게: 들이받다 빗나가면 한동안 일어나지 못한다', () => {
  for (const [id, x, z, idx] of [['gale', 420, -150, 1], ['topge', 430, -4, 1]]) {
    const s = new Sim(), p = s.join('swordsman', 29, [x - 8, z]); s.run(6); p.hp = p.stats.mhp = 99999;
    const m = s.mob(id, x, z); m.state = 'chase'; m.target = p.id; m.awake = true;
    startAttack(s.w, m, p, idx, s.t); s.put(p, x - 8, z + 9); s.run(1.4, () => m.st & ST_STUN);
    assert.ok(m.st & ST_STUN, id); s.run(MONSTERS[id].attacks[idx].whiff - 0.6); assert.ok(m.st & ST_STUN, id); s.run(1.2); assert.ok(!(m.st & ST_STUN), id); assert.deepEqual(s.errors, []);
  }
});

test('바람벌 이야기: 25~29레벨을 임무로 채우고, 물건과 자리가 모두 맞는다', () => {
  const chain = ['mb1', 'mb2', 'mb3', 'mb4', 'mb5']; let prev = 'm16';
  for (const id of chain) { const q = QUEST_BY_ID[id]; assert.equal(q.prereq, prev, id); prev = id; assert.ok(NPC_BY_ID[q.giver] && NPC_BY_ID[q.turnIn || q.giver]); }
  const mine = QUESTS.filter((q) => /^(mb|b)\d/.test(q.id) || ['r16', 'r17'].includes(q.id)); assert.ok(mine.length >= 11);
  for (const q of mine) for (const o of q.obj) {
    for (const [x, z] of [...(o.pts || []), ...(o.path || []), ...(o.at ? [o.at] : [])]) assert.ok(walkable(x, z) && !insideSolid(x, z, 0.4), `${q.id} ${x},${z}`);
    for (const [id] of [...(q.reward?.items || [])]) assert.ok(ITEMS[id], id);
  }
  let need = 0, xp = 0; for (let l = 25; l < 30; l++) need += xpToNext(l); for (const q of QUESTS) if (q.lv >= 25 && q.lv < 30) xp += q.reward?.xp || 0;
  assert.ok(xp / need > 1.0 && xp / need < 1.4, '임무가 채우는 몫 ' + (xp / need).toFixed(2));
  for (const id of ['food3', 'general3']) for (const i of SHOPS[id]) assert.ok(ITEMS[i]?.buy > 0, id + ' ' + i);
  for (const m of ['straw_doll', 'gale_feather', 'sea_lantern', 'tower_stone']) assert.ok(RECIPES.some((r) => r.in.some((i) => i.id === m)), m + ' 쓸 곳');
});

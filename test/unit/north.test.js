// 흰뫼: 땅, 뱃길, 추위, 새 몬스터의 버릇, 얼어붙은 산성, 이야기
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../sim.js';
import { WORLD, NORTH, FERRY, ICE, PEAK, SPAWNS, NPCS, NPC_BY_ID, ZONES, TOWN_BY_ID, isNorth, walkable, terrainHeight, areaAt, fishingSpotAt, generateNodes, inBounds, landAt } from '../../shared/world.js';
import { insideSolid } from '../../shared/collision.js';
import { MONSTERS } from '../../shared/monsters.js';
import { ITEMS } from '../../shared/items.js';
import { QUESTS, QUEST_BY_ID } from '../../shared/quests.js';
import { DUNGEONS, roomPos, hardLv, hardMin } from '../../shared/dungeons.js';
import { xpToNext, tradeSellPrice } from '../../shared/formulas.js';
import { snowy } from '../../shared/weather.js';
import { startAttack, killMonster, removeMonster, engage } from '../../server/game/monsters.js';
import { sheltered } from '../../server/game/dungeon.js';

test('흰뫼: 바다로 끊겨 있고, 사람과 몬스터는 모두 디딜 수 있는 곳에 있다', () => {
  for (let x = -570; x <= 570; x += 6) for (let z = -596; z <= -562; z += 3) assert.ok(!walkable(x, z), `바다 ${x},${z}`);
  assert.ok(Math.abs(terrainHeight(120, -574.9) - terrainHeight(120, -575.1)) < 0.01, '두 땅의 바다 바닥이 이어진다');
  for (const n of NPCS.filter((o) => isNorth(o.z))) assert.ok(walkable(n.x, n.z) && !insideSolid(n.x, n.z, 0), n.id);
  for (const s of SPAWNS.filter((o) => isNorth(o.z))) {
    let ok = 0; for (let i = 0; i < 60; i++) { const a = i * 2.4, d = Math.sqrt(i / 60) * s.r; if (walkable(s.x + Math.sin(a) * d, s.z + Math.cos(a) * d)) ok++; }
    assert.ok(ok > 50, s.m); assert.ok(MONSTERS[s.m].lv >= 30);
  }
  const nodes = generateNodes().filter((n) => isNorth(n.z));
  assert.ok(nodes.length > 60); for (const n of nodes) assert.ok(walkable(n.x, n.z), n.type);
  assert.ok(inBounds(0, -1200) && !inBounds(0, -2600) && !inBounds(0, 570));
  assert.equal(landAt(-900).id, 'north'); assert.equal(landAt(0).id, 'south'); assert.equal(snowy(0, -900), 1);
  assert.equal(fishingSpotAt(ICE[0].x, ICE[0].z), 'ice'); assert.equal(fishingSpotAt(0, -616), 'cold');
});

test('흰뫼: 마을 북문에서 하늘못까지 걸어 올라갈 수 있고, 다른 쪽은 둑이 높다', () => {
  // 길을 따라 걸으며 한 걸음에 오르는 높이를 잰다
  let prev = terrainHeight(0, -744), steep = 0;
  const road = [[0, -744], [7, -800], [-9, -852], [10, -902], [-3, -940], [0, -972], [0, -1000]];
  for (let i = 1; i < road.length; i++) for (let t = 0.02; t <= 1; t += 0.02) {
    const x = road[i - 1][0] + (road[i][0] - road[i - 1][0]) * t, z = road[i - 1][1] + (road[i][1] - road[i - 1][1]) * t, h = terrainHeight(x, z);
    assert.ok(walkable(x, z) && !insideSolid(x, z, 0.3), `${x},${z}`);
    steep = Math.max(steep, h - prev); prev = h;
  }
  assert.ok(steep < 1.6, '가파른 계단 없음 ' + steep);
  assert.ok(Math.abs(terrainHeight(PEAK.x, PEAK.z) - PEAK.floor) < 0.6);
  assert.equal(areaAt(0, -1015).id, 'peak'); assert.equal(areaAt(0, -700).id, 'hin');
});

test('뱃길: 30레벨부터, 싸움과 짐이 없을 때, 뱃사공 앞에서만', () => {
  const n = NPC_BY_ID.ferry_naru, s = new Sim(), p = s.join('swordsman', 29, [n.x - 1.5, n.z]);
  s.run(5);
  s.send(p, { t: 'ferry', id: 'ferry_naru' }); assert.ok(!isNorth(p.z), '29레벨');
  p.lv = 30; p.lastCombatAt = s.t; s.send(p, { t: 'ferry', id: 'ferry_naru' }); assert.ok(!isNorth(p.z), '싸움 직후');
  p.lastCombatAt = 0; p.carry = { k: 'ember', until: s.t + 9e4 }; s.send(p, { t: 'ferry', id: 'ferry_naru' }); assert.ok(!isNorth(p.z), '짐'); p.carry = null;
  s.send(p, { t: 'ferry', id: 'ferry_hin' }); s.send(p, { t: 'ferry', id: 'chief_naru' }); s.send(p, { t: 'ferry' }); assert.ok(!isNorth(p.z), '엉뚱한 사람');
  s.send(p, { t: 'ferry', id: 'ferry_naru' }); assert.ok(isNorth(p.z) && walkable(p.x, p.z)); assert.equal(s.got(p, 'ferry')[0].to, 'hin');
  // 쓰러지면 북쪽 마을에서 깨어난다
  s.put(p, 0, -900); p.graceUntil = 0; p.dead = false; p.hp = 1; const m = s.mob('nundo', 2, -900);
  s.run(12, () => p.dead); assert.ok(p.dead); s.run(12); s.send(p, { t: 'respawn' });
  assert.ok(Math.hypot(p.x - TOWN_BY_ID.hin.x, p.z - TOWN_BY_ID.hin.z) < 20); removeMonster(s.w, m);
  const b = NPC_BY_ID.ferry_hin; s.put(p, b.x, b.z - 2); s.run(5); p.lastCombatAt = 0;
  s.send(p, { t: 'ferry', id: 'ferry_hin' }); assert.ok(!isNorth(p.z) && walkable(p.x, p.z)); assert.deepEqual(s.errors, []);
  for (const [id, f] of Object.entries(FERRY)) { assert.ok(NPC_BY_ID[id].roles.includes('ferry')); assert.ok(walkable(f.x, f.z)); assert.ok(FERRY[f.to]); }
});

test('추위: 맞으면 몸이 얼고, 뜨끈한 국은 그 시간을 반으로 줄인다', () => {
  const s = new Sim(), p = s.join('swordsman', 34, [0, -800]), m = s.mob('nundo', 6, -800);
  s.run(5); const cast = (i) => { p.hp = p.stats.mhp; p.coldUntil = 0; s.clear(p); m.state = 'chase'; m.cur = null; m.stunUntil = 0; s.put(m, p.x + 6, p.z); startAttack(s.w, m, p, i, s.t); s.run(2.5, () => s.got(p, 'cold').length); return s.got(p, 'cold')[0]?.dur; };
  assert.equal(cast(0), 3);
  p.inv[0] = { id: 'food_gomtang', n: 1 }; s.send(p, { t: 'use', slot: 0 }); s.run(0.1);
  assert.ok(p.buffs.some((b) => b.warm)); assert.equal(cast(0), 1.5);
  // 저장했다가 다시 들어와도 남는다
  s.w.savePlayer(p); const data = JSON.parse(typeof [...s.saved.values()].at(-1).data === 'string' ? [...s.saved.values()].at(-1).data : JSON.stringify([...s.saved.values()].at(-1).data));
  assert.equal(data.food.buff.warm, 1);
});

test('눈사람 귀신은 둘로 갈라지고, 창귀는 등 뒤에 나타난다', () => {
  const s = new Sim(), p = s.join('archer', 34, [0, -800]); p.graceUntil = s.t + 1e9;
  const m = s.mob('snowman', 5, -800); killMonster(s.w, m, p); s.run(0.2);
  const small = [...s.w.monsters.values()].filter((o) => o.type === 'snowman' && !o.dead); assert.equal(small.length, 2);
  assert.ok(small.every((o) => o.def.small && o.mhp < m.mhp * 0.3)); for (const o of small) killMonster(s.w, o, p); s.run(0.2);
  assert.equal([...s.w.monsters.values()].filter((o) => o.type === 'snowman' && !o.dead).length, 0, '작은 것은 다시 갈라지지 않는다');
  p.r = 0; const g = s.mob('changgwi', 0, -790); engage(s.w, g, p); startAttack(s.w, g, p, 2, s.t); s.run(1.0);
  assert.ok(g.z < p.z - 1.5, '바라보는 쪽(북이 아닌 남)의 반대편'); assert.deepEqual(s.errors, []);
});

test('산성: 돌풍은 바위 뒤에서 피하고, 화차로 얼음벽과 얼음 갑옷을 깬다', () => {
  const s = new Sim(), p = s.join('swordsman', 36); p.graceUntil = 0;
  s.run(5); s.send(p, { t: 'dunGo', d: 'fortress', solo: true }); s.run(0.2);
  const run = p.run; assert.ok(run?.dun); assert.equal(run.lv, 35); const god = (v) => { p.graceUntil = v ? s.t + 1e9 : 0; };
  const toRoom = () => { const [x, z] = roomPos(run.dun, run.room); s.put(p, x, z + 1.5); s.run(0.2); };
  const props = (t) => [...run.props].filter((e) => e.type === t);
  const touch = (e, sec = 3) => { s.put(p, e.x + 1.8, e.z); p.stunUntil = 0; s.send(p, { t: 'touch', id: e.id }); s.run(sec, () => !p.gather); };
  const skip = () => { for (const m of [...run.mons]) removeMonster(s.w, m); run.st = null; run.open = run.room + 1; run.room++; };
  god(1); toRoom(); assert.ok(run.mons.size >= 3); skip();
  // 돌풍
  toRoom(); assert.equal(props('boulder').length, 5); assert.equal(props('beacon').length, 4);
  const calm = () => { for (const m of [...run.mons]) removeMonster(s.w, m); };
  const gust = () => p.out.filter((m) => m.t === 'dun' && m.s === 'gust');
  s.run(8, () => { calm(); return gust().length; }); let g = gust().at(-1); assert.ok(g);
  god(0); p.hp = p.stats.mhp; const e = props('boulder')[0], [cx, cz] = roomPos(run.dun, 2);
  s.put(p, e.x + Math.sin(g.a) * 2.6, e.z + Math.cos(g.a) * 2.6); assert.ok(sheltered(e, Math.sin(g.a), Math.cos(g.a), p.x, p.z)); s.run(2.8, () => { calm(); }); assert.equal(Math.ceil(p.hp), p.stats.mhp, '바위 뒤');
  let n = gust().length; s.run(12, () => { calm(); return gust().length > n; }); g = gust().at(-1); s.put(p, cx - Math.sin(g.a) * 13, cz - Math.cos(g.a) * 13); s.clear(p); s.run(2.8, () => { calm(); });
  assert.ok(p.hp < p.stats.mhp * 0.85, '한데'); assert.equal(s.got(p, 'cold').length, 1);
  god(1); for (const b of props('beacon')) touch(b); s.run(1); assert.equal(run.open, 3);
  // 화차
  s.run(9); toRoom(); const car = props('hwacha')[0], wall = props('icewall')[0]; assert.ok(car && wall);
  for (let i = 0; i < 5; i++) { s.run(11, () => car.usable !== false && car.s === 0); touch(car); assert.equal(wall.s, i + 1); }
  s.run(2.5); assert.equal(run.open, 4);
  // 서리 거인
  s.run(9); toRoom(); const m = run.boss; assert.ok(m && m.armor > 0.5); const c = props('hwacha')[0]; assert.equal(props('hwacha').length, 2);
  s.run(3); m.cur = null; m.state = 'recover'; m.until = s.t + 9000; s.run(4, () => { m.state = 'recover'; m.until = s.t + 9000; }); touch(c, 1.2); s.run(1.2, () => { m.state = 'recover'; m.until = s.t + 9000; });
  assert.equal(m.armor, 0, '얼음 갑옷'); s.run(19); assert.ok(m.armor > 0.5, '다시 언다');
  killMonster(s.w, m, p); s.run(3); assert.equal(run.state, 'won'); assert.equal(p.dun.n.fortress, 1); touch(props('treasure')[0]);
  assert.ok(p.inv.some((it) => it && ITEMS[it.id].tier === 8), '여덟째 단계 장비'); assert.deepEqual(s.errors, []);
  assert.equal(hardLv(DUNGEONS.fortress), 40); assert.equal(hardMin(DUNGEONS.fortress), 38); assert.equal(hardLv(DUNGEONS.temple), 30);
});

test('이야기: 30레벨부터 40레벨까지 끊기지 않고 이어진다', () => {
  const main = []; for (let q = QUEST_BY_ID.m20; q; q = QUESTS.find((o) => o.prereq === q.id && /^m\d/.test(o.id))) main.push(q);
  assert.deepEqual(main.map((q) => q.id), ['m20', 'm21', 'm22', 'm23', 'm24', 'm25', 'm26', 'm27', 'm28', 'm29', 'm30', 'm31', 'm32', 'm33', 'm34', 'm35', 'm36', 'm37', 'm38', 'm39', 'm40', 'm41', 'm42', 'm43', 'm44', 'm45', 'm46', 'm47']);
  main.length = 18;      // 여기서부터는 미리내 이야기다(miri.test.js)
  let need = 0; for (let l = 30; l < 40; l++) need += xpToNext(l);
  const got = main.reduce((n, q) => n + q.reward.xp, 0); assert.ok(got > need * 0.6 && got < need, `${got} / ${need}`);
  // 다음 임무의 레벨에 닿기까지 임무만으로 모자란 몫이 한꺼번에 몰리지 않는다
  let xp = 0; const lvAt = (v) => { let l = 30; while (l < 40 && v >= xpToNext(l)) { v -= xpToNext(l); l++; } return l; };
  for (const q of main) { assert.ok(q.lv - lvAt(xp) <= 2, `${q.id} ${q.lv} ${lvAt(xp)}`); xp += q.reward.xp; }
  assert.ok(ZONES.filter((o) => isNorth(o.z)).every((o) => o.lv[0] >= NORTH.lv));
});

test('바다 건너 장사: 나루까지의 거리에 뱃길 몫을 더한 값이다', () => {
  const far = tradeSellPrice('tg_icehoney', 'beomgol'), near = tradeSellPrice('tg_icehoney', 'naru');
  assert.ok(near > ITEMS.tg_icehoney.base && far > near); assert.ok(far < ITEMS.tg_icehoney.base * 2.2);
  assert.ok(WORLD.d > WORLD.w);
});

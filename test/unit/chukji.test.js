// 축지 짚신: 거리만큼 닳고, 갈 수 있는 땅의 디딜 수 있는 자리에만, 하던 일이 없을 때만 간다
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../sim.js';
import { CHUK, chukCost, landingOf } from '../../shared/chukji.js';
import { ITEMS, SHOPS, RECIPE_BY_ID } from '../../shared/items.js';
import { ALTAR, SPAWNS, NPC_BY_ID, landNo, walkable } from '../../shared/world.js';
import { handleChuk, onFootLand } from '../../server/game/chukji.js';
import { countItem, addItem } from '../../server/game/inventory.js';

const go = (s, p, x, z, r) => { p.chukAt = 0; p.lastCombatAt = -1e9; handleChuk(s.w, p, { x, z, r }); };

test('멀수록 여러 켤레가 닳고, 가까우면 쓰지 않으며, 아무리 멀어도 정해 둔 만큼만', () => {
  assert.equal(chukCost(CHUK.min - 1), 0); assert.equal(chukCost(CHUK.min), 1); assert.equal(chukCost(100), 1); assert.equal(chukCost(101), 2); assert.equal(chukCost(640), 7); assert.equal(chukCost(1e5), CHUK.max);
  assert.equal(ITEMS[CHUK.item].type, 'consum'); assert.ok(SHOPS.general.includes(CHUK.item) && SHOPS.general5.includes(CHUK.item) && RECIPE_BY_ID.r_chuk_sin);
  for (const n of [1, 2, 3]) { const [x, z] = landingOf(n); assert.equal(landNo(z), n); assert.ok(walkable(x, z)); }
});

test('걸어서 오갈 수 있는 땅만 알아본다', () => {
  assert.ok(!onFootLand(ALTAR.x, ALTAR.z), '외딴섬'); assert.ok(!onFootLand(0, -580), '바다'); assert.ok(!onFootLand(9999, 0), '세상 밖');
  for (const m of SPAWNS) { let ok = 0; for (let a = 0; a < 6; a++) if (onFootLand(m.x + Math.sin(a) * 4, m.z + Math.cos(a) * 4)) ok++; assert.ok(ok, m.m); }
});

test('축지: 켤레가 줄고 그 자리로 옮겨지며, 잠깐 다치지 않는다', () => {
  const s = new Sim(), p = s.join('swordsman', 12, [0, 200]); p.inv.fill(null); addItem(p.inv, CHUK.item, 10);
  const n = NPC_BY_ID.smith_naru, x = n.x - 6, z = n.z + 6, cost = chukCost(Math.hypot(x - p.x, z - p.z)); assert.ok(cost >= 3);
  go(s, p, x, z, 1); assert.deepEqual([p.x, p.z], [x, z]); assert.equal(countItem(p.inv, CHUK.item), 10 - cost); assert.ok(p.graceUntil > s.w.now);
  const left = countItem(p.inv, CHUK.item), stay = (why) => { assert.deepEqual([p.x, p.z], [x, z], why); assert.equal(countItem(p.inv, CHUK.item), left, why); };
  handleChuk(s.w, p, { x: 0, z: 200 }); stay('숨 고르기');
  go(s, p, x + 20, z); stay('너무 가깝다'); go(s, p, ALTAR.x, ALTAR.z); stay('외딴섬'); go(s, p, NaN, 3); stay('숫자가 아니다');
  p.chukAt = 0; p.lastCombatAt = s.w.now; handleChuk(s.w, p, { x: 0, z: 200 }); stay('싸우는 중');
  p.carry = { k: 'sack' }; go(s, p, 0, 200); stay('짐을 들었다'); p.carry = null; p.dead = true; go(s, p, 0, 200); stay('쓰러졌다'); p.dead = false;
  p.duel = {}; go(s, p, 0, 200); stay('결투'); p.duel = null; p.room = {}; go(s, p, 0, 200); stay('집 안'); p.room = null; p.run = {}; go(s, p, 0, 200); stay('던전'); p.run = null;
  const [hx, hz] = landingOf(1); go(s, p, hx, hz); stay('레벨이 모자란 땅'); const [dx, dz] = landingOf(2); p.lv = 40; go(s, p, dx, dz); stay('임무를 마치지 않은 땅');
  p.inv.fill(null); addItem(p.inv, CHUK.item, 1); go(s, p, 0, 200); assert.deepEqual([p.x, p.z], [x, z]); assert.equal(countItem(p.inv, CHUK.item), 1, '모자라면 그대로');
  addItem(p.inv, CHUK.item, 20); go(s, p, hx, hz); assert.deepEqual([p.x, p.z], [hx, hz], '열린 땅은 바다 건너도');
});

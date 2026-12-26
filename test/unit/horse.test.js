// 말: 털빛과 빠르기, 자라기, 길들이기 놀이의 규칙, 들말이 사는 곳
import test from 'node:test';
import assert from 'node:assert/strict';
import { COATS, COAT_IDS, HORSE, HERDS, TAME, HORSE_GRADES, horseSpeed, dashSec, horseXpNeed, gainHorseXp, horseLook, tackOf, rollCoat, tameAt, tameZone } from '../../shared/horses.js';
import { RUN_SPEED } from '../../shared/constants.js';
import { ITEMS, SHOPS } from '../../shared/items.js';
import { QUESTS } from '../../shared/quests.js';
import { NPC_BY_ID, SPAWNS, TOWNS, walkable, inTown } from '../../shared/world.js';
import { insideSolid } from '../../shared/collision.js';
import { MONSTERS } from '../../shared/monsters.js';
import { sanitizeHorses } from '../../server/game/horse.js';

const H = (c, lv, full = 100) => ({ id: 1, c, n: '콩떡', lv, xp: 0, full });

test('빠르기: 뛰는 것보다 빠르고, 귀하고 자랄수록 더 빠르다', () => {
  for (const c of COAT_IDS) {
    let prev = RUN_SPEED * 1.3;
    for (let lv = 1; lv <= HORSE.maxLv; lv++) { const v = horseSpeed(H(c, lv)); assert.ok(v > prev, `${c} ${lv}`); prev = v; }
    assert.ok(prev < RUN_SPEED * 2.05, `${c} 는 너무 빠르다 ${prev}`);
    assert.ok(horseSpeed(H(c, 1, 0)) < horseSpeed(H(c, 1)), '배고프면 느리다');
    assert.ok(horseSpeed(H(c, 1, 0)) > RUN_SPEED, '배고파도 뛰는 것보다 빠르다');
    assert.ok(HORSE_GRADES[COATS[c].g]);
  }
  assert.ok(horseSpeed(H('noeul', 1)) > horseSpeed(H('jeolda', 1)));
  assert.ok(dashSec(H('jeolda', 20)) < HORSE.dash.cd, '질주는 끊긴다');
});

test('자라기: 여러 단계를 한꺼번에 오르고 끝에서 멈춘다', () => {
  const h = H('gureong', 1);
  assert.equal(gainHorseXp(h, horseXpNeed(1) - 1), false);
  assert.equal(gainHorseXp(h, 1 + horseXpNeed(2)), true);
  assert.equal(h.lv, 3); assert.equal(h.xp, 0);
  gainHorseXp(h, 1e7);
  assert.equal(h.lv, HORSE.maxLv); assert.equal(h.xp, 0);
  assert.equal(horseLook(h), 'gureong.3');
  assert.deepEqual([1, 6, 7, 14, 15].map(tackOf), [1, 1, 2, 2, 3]);
});

test('털빛 뽑기: 운이 좋은 곳일수록 귀한 말이 많다', () => {
  const rare = (luck) => { let n = 0, seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 20000; i++) if (COATS[rollCoat(luck, rnd)].g >= 3) n++; return n / 20000; };
  const a = rare(1), b = rare(3.5);
  assert.ok(a > 0.02 && a < 0.09, String(a)); assert.ok(b > a * 1.8, `${a} ${b}`);
  for (let i = 0; i < 50; i++) assert.ok(COATS[rollCoat(1, () => i / 50)]);
});

test('길들이기: 표시는 왼쪽 끝에서 시작해 오가고, 칸은 귀할수록 좁다', () => {
  for (let g = 1; g <= 4; g++) {
    for (let r = 0; r < TAME.win; r++) {
      assert.equal(tameAt(0, g, r), -1);
      let lo = 1, hi = -1, wide = 0;
      for (let t = 0; t < 4; t += 0.005) { const v = tameAt(t, g, r); lo = Math.min(lo, v); hi = Math.max(hi, v); if (Math.abs(v) <= tameZone(g, false)) wide += 0.005; }
      assert.ok(lo < -0.99 && hi > 0.99);
      // 칸에 머무는 때가 사람이 누를 수 있을 만큼은 된다(한 번 지날 때 0.1초 넘게)
      const pass = (Math.asin(tameZone(g, false)) / Math.PI) * TAME.period[g] * (1 - r * 0.1);
      assert.ok(pass > 0.1, `급 ${g} ${r}번째: ${pass.toFixed(3)}초`); assert.ok(wide > 0);
    }
    if (g > 1) assert.ok(tameZone(g, false) < tameZone(g - 1, false));
    assert.ok(tameZone(g, true) > tameZone(g, false) && 0.5 + tameZone(g, true) <= 1.01, '칸이 막대 밖으로 많이 나가지 않는다');
  }
});

test('들말이 사는 곳: 걸을 수 있고, 마을과 사나운 몬스터에게서 떨어져 있다', () => {
  for (const o of HERDS) {
    let ok = 0, n = 0;
    for (let a = 0; a < 6.28; a += 0.4) for (let d = 0; d <= o.r; d += 5) { const x = o.x + Math.sin(a) * d, z = o.z + Math.cos(a) * d; n++; if (walkable(x, z) && !insideSolid(x, z, 0.8) && !inTown(x, z)) ok++; }
    assert.ok(ok / n > 0.8, `${o.id}: ${ok}/${n}`);
    for (const t of TOWNS) assert.ok(Math.hypot(t.x - o.x, t.z - o.z) > t.r, `${o.id} 이 ${t.name} 안에 있다`);
    for (const s of SPAWNS) if (MONSTERS[s.m].boss) assert.ok(Math.hypot(s.x - o.x, s.z - o.z) > o.r + 20, `${o.id} 가까이에 우두머리가 있다`);
  }
});

test('먹이는 마방지기와 보부상이 팔고, 임무는 이어진다', () => {
  assert.ok(ITEMS[HORSE.feed].buy > 0 && SHOPS.groom.includes(HORSE.feed) && SHOPS.general.includes(HORSE.feed));
  assert.ok(NPC_BY_ID.groom_beomgol.roles.includes('stable'));
  const mine = QUESTS.filter((q) => q.id[0] === 'h' && q.giver === 'groom_beomgol');
  assert.ok(mine.length >= 2 && mine.every((q) => q.lv >= HORSE.need));
});

test('저장 자료 고치기: 이상한 값은 버리고 하나는 늘 부를 말이다', () => {
  assert.deepEqual(sanitizeHorses(null), { list: [], on: 0, seq: 1 });
  const s = sanitizeHorses({ on: 99, list: [{ id: 3, c: 'gara', n: '번개', lv: 99, xp: -4, full: 400 }, { id: 3, c: 'buru', n: '<b>', lv: 0, xp: 'x', full: NaN }, { id: 4, c: '__proto__' }, null, { id: 9, c: 'wora', n: '바람', lv: 2, xp: 5, full: 50 }] });
  assert.equal(s.list.length, 2);                                // 앞의 네 마리까지만 본다
  assert.deepEqual(s.list[0], { id: 3, c: 'gara', n: '번개', lv: HORSE.maxLv, xp: 0, full: 100 });
  assert.notEqual(s.list[1].id, 3); assert.match(s.list[1].n, /^[가-힣]+$/); assert.equal(s.list[1].lv, 1); assert.equal(s.list[1].full, 0);
  assert.equal(s.on, 3); assert.ok(s.seq > Math.max(...s.list.map((h) => h.id)));
});

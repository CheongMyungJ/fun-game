// 강화(shared/forging.js, server/game/forge.js): 확률과 정성, 망치질, 물러남과 금줄, 불똥이 먹이와 단지
import test from 'node:test';
import assert from 'node:assert/strict';
import { FORGE, WAKES, forgeChance, forgeInfo, fallTo, afterWin, hammer, enhMul, wakeOf, cleanForge, feed, feedNeed, feedValue, flameSize, jarCost, SHOP_DAY, shopLeft, shopPrice, rollForge, againN } from '../../shared/forging.js';
import { equipStats } from '../../shared/formulas.js';
import { gearName } from '../../shared/gear.js';
import { lookString, parseLook, newDress } from '../../shared/looks.js';
import { NPC_BY_ID } from '../../shared/world.js';
import { ITEMS, RECIPES, SHOPS } from '../../shared/items.js';
import { recalc, sanitizeData } from '../../server/game/player.js';
import { addItem, countItem } from '../../server/game/inventory.js';
import { Sim } from '../sim.js';

const N = NPC_BY_ID.smith_beomgol, gear = (id, r = 2, e = 0) => ({ id, r, e, o: [] });
const luck = (v, fn) => { const o = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = o; } };
function smithy(e = 0, id = 'w_sword_10') {
  const s = new Sim({ empty: true }), p = s.join('swordsman', 45, [N.x + 1, N.z + 1]); p.eq.weapon = gear(id, 2, e); recalc(p); p.gold = 1e8; for (const k of ['stone_w', 'star_iron', 'geumjul']) addItem(p.inv, k, 900);
  return { s, p, go: (m = {}) => { p.out.length = 0; s.send(p, { t: 'enhance', npc: N.id, where: 'eq', slot: 'weapon', ...m }); return p.out.find((o) => o.t === 'enh'); } };
}

test('확률: +5 까지는 반드시, 정성이 쌓일수록 오르되 끝이 있고, 깨움일수록 어렵다', () => {
  for (let e = 0; e < FORGE.safe; e++) assert.equal(forgeChance(e, 0), 1);
  for (let e = FORGE.safe; e < FORGE.top; e++) { assert.ok(forgeChance(e, 0) < forgeChance(e - 1, 0)); let was = 0; for (const s of [0, 5, 20, 60, 300]) { const c = forgeChance(e, s); assert.ok(c > was || c === FORGE.cap, `${e} ${s}`); was = c; } assert.ok(was <= FORGE.cap); }
  for (let e = 0; e < FORGE.top; e++) assert.ok(enhMul(e + 1) > enhMul(e)); assert.equal(enhMul(10), 1.8);
  assert.equal(fallTo(9), 9); assert.equal(fallTo(11), 11, '한 번 눈뜬 범은 다시 잠들지 않는다'); assert.equal(fallTo(13), 12); assert.equal(afterWin(3, 40), 40); assert.equal(afterWin(8, 41), 20);
  assert.equal(wakeOf(10), null); assert.equal(wakeOf(11).name, '눈뜬'); assert.equal(WAKES.length, FORGE.top - FORGE.max); assert.ok(gearName(gear('w_sword_10', 2, 15)).startsWith('산군의 '));
});
test('망치질: 때에 맞으면 확률이 오르고, 기다리지 않고 보낸 것은 쳐주지 않는다', () => {
  assert.deepEqual(hammer(FORGE.beat).q, [2, 2, 2]); assert.ok(hammer(FORGE.beat).mul > 1.2); assert.deepEqual(hammer([0, null, 'x']).q, [0, 0, 0]); assert.equal(hammer(null).mul, 1);
  const { s, go } = smithy(8), fair = luck(0.99, () => go({ h: FORGE.beat })); assert.deepEqual(fair.q, [0, 0, 0]);
  assert.equal(go({ a: 'start' }).s, 'go'); assert.deepEqual(luck(0.99, () => go({ h: FORGE.beat })).q, [0, 0, 0], '바로 보내면 헛방');
  go({ a: 'start' }); s.run(2.6); const r = luck(0.99, () => go({ h: FORGE.beat })); assert.deepEqual(r.q, [2, 2, 2]); assert.ok(r.p > forgeChance(8, 0)); assert.deepEqual(s.errors, []);
});
test('실패는 정성이 되고, 성공하면 반이 남는다. +10 까지는 물러나지 않는다', () => {
  const { s, p, go } = smithy(8), a = luck(0.999, () => go()); assert.equal(a.ok, false); assert.equal(p.eq.weapon.e, 8); assert.equal(a.ate, p.fg.s); assert.ok(p.fg.s > 0 && p.fg.n === 1);
  for (let i = 0; i < 20; i++) luck(0.999, () => go()); const was = p.fg.s, atk = p.stats.atk; const b = luck(0, () => go()); assert.ok(b.ok && b.e === 9); assert.equal(p.fg.s, Math.floor(was / 2)); assert.ok(p.stats.atk > atk);
  assert.equal(parseLook(p.look).glow, 9, '칼에 서린 빛이 남에게도 보인다'); p.eq.weapon = gear('w_sword_8', 2, 10); assert.ok(go().no); assert.deepEqual(s.errors, []);
});
test('깨움: 맨손이면 두 배로 배우되 물러날 수 있고, 금줄을 두르면 지킨다', () => {
  const { s, p, go } = smithy(13), i = forgeInfo(p.eq.weapon), need = i.rope; assert.ok(need > 0 && i.star > 0); const atk = p.stats.atk;
  const a = luck(0.4999, () => go({ rope: 1 })); assert.ok(!a.ok && !a.fell); assert.equal(p.eq.weapon.e, 13); assert.equal(countItem(p.inv, 'geumjul'), 900 - need); assert.equal(a.ate, i.gain);
  const b = luck(0.4999, () => go()); assert.equal(b.fell, 1); assert.equal(p.eq.weapon.e, 12); assert.equal(b.ate, i.gain * FORGE.bare); assert.ok(p.stats.atk < atk); assert.equal(countItem(p.inv, 'geumjul'), 900 - need);
  const c = luck(0.95, () => go()); assert.ok(!c.ok && !c.fell); p.eq.weapon.e = 14; const d = luck(0, () => go()); assert.equal(d.e, 15); assert.ok(p.out.some((o) => o.t === 'herald' && o.e === 15)); assert.equal(p.deeds.cnt.wake, 5); assert.ok(go().no, '끝까지 올랐다');
  const e = smithy(11); for (let k = 0; k < 10; k++) luck(0.4, () => e.go()); assert.equal(e.p.eq.weapon.e >= 11, true); assert.deepEqual([...s.errors, ...e.s.errors], []);
});
test('불똥이: 안 쓰는 장비를 먹이고, 정성을 단지에 담았다가 꺼낸다', () => {
  const { s, p, go } = smithy(8); p.inv[20] = gear('w_bow_8', 2); p.inv[21] = gear('a_head_8', 1); p.inv[22] = { id: 'l_dok_sword_10', r: 4, e: 0 }; assert.equal(feedValue(p.inv[22]), 0); assert.equal(feedValue(null), 0);
  go({ a: 'feed', slots: [22] }); assert.ok(p.inv[22], '보물은 먹이지 않는다'); go({ a: 'feed', slots: [20, 21, 20] }); assert.ok(!p.inv[20] && !p.inv[21]); assert.ok(p.fg.s >= 4, String(p.fg.s)); for (const bad of [[], [-1], 'x', [999], [20]]) go({ a: 'feed', slots: bad });
  const f = { s: 0, m: 0 }; feed(f, 1e5); assert.equal(f.s, FORGE.feedMax); assert.equal(feed(f, 1e5), 0); assert.ok(feedNeed(5) > feedNeed(4));
  p.fg.s = 60; const g = p.gold; go({ a: 'jar', i: 1 }); assert.deepEqual([p.fg.s, p.fg.jar[1]], [0, 60]); assert.equal(p.gold, g - jarCost(60)); p.fg.s = 5; go({ a: 'jar', i: 1 }); assert.deepEqual([p.fg.s, p.fg.jar[1]], [60, 5]); go({ a: 'jar', i: 3 }); go({ a: 'jar', i: '0' }); assert.equal(p.fg.jar.length, 2);
  s.w.savePlayer(p); assert.equal(JSON.parse(s.saved.get(p.charId).data).fg.s, 60); assert.deepEqual([0, 10, 30, 50, 99].map(flameSize), [0, 1, 2, 3, 4]); assert.deepEqual(s.errors, []);
});
test('옛 저장: 장비에 쌓였던 실패는 불똥이가 먹고, 모르는 값은 버린다', () => {
  const d = sanitizeData({ inv: [{ id: 'w_sword_8', r: 2, e: 9, f: 6 }], eq: { head: { id: 'a_head_8', r: 1, e: 3, f: 2 } } }, 'swordsman', 40); assert.equal(d.fg.s, 8); assert.equal(d.inv[0].e, 9); assert.equal(d.inv[0].f, undefined);
  assert.deepEqual(cleanForge({ s: 'x', jar: [5, -3, 1e9, 7], n: NaN }), { s: 0, m: 0, jar: [5, 0, FORGE.sMax], n: 0, d: '', b: {}, k: {} }); assert.equal(sanitizeData({ fg: { s: 12 } }, 'mage', 5).fg.s, 12);
  const L = lookString({ weapon: gear('w_sword_10', 2, 12) }, newDress()); assert.equal(parseLook(L).glow, 12); assert.equal(parseLook(L).weapon, '10'); assert.equal(parseLook('10.....').glow, 0); assert.equal(parseLook(L + '9').glow, 0);
  assert.ok(ITEMS.geumjul.buy > 0 && SHOPS.smith5.includes('geumjul') && RECIPES.some((r) => r.out.id === 'geumjul')); assert.ok(equipStats(gear('w_sword_10', 2, 15)).atk > equipStats(gear('w_sword_10', 2, 14)).atk * 1.05);
});
test('강화 재료: 가게는 하루에 몇 개만 팔고, 우두머리는 그날 처음 잡을 때만 온전히 내놓는다. 단계가 높은 장비일수록 영석이 더 든다', () => {
  const s = new Sim({ empty: true }), p = s.join('swordsman', 45, [N.x + 1, N.z + 1]); p.gold = 1e8; const stone = () => countItem(p.inv, 'stone_w'), had = stone(), buy = (n, item = 'stone_w') => s.send(p, { t: 'buy', npc: N.id, item, n });
  const g = p.gold; buy(SHOP_DAY.stone_w - 1); assert.equal(stone() - had, SHOP_DAY.stone_w - 1); assert.ok(g - p.gold > ITEMS.stone_w.buy * SHOP_DAY.stone_w, '레벨이 높으면 비싸다'); buy(2); assert.equal(stone() - had, SHOP_DAY.stone_w - 1, '남은 수보다 많이는 못 산다'); buy(1); buy(1); assert.equal(stone() - had, SHOP_DAY.stone_w);
  assert.equal(shopLeft(p.fg, 'stone_w', p.fg.d), 0); assert.equal(shopLeft(p.fg, 'stone_w', '2099-01-01'), SHOP_DAY.stone_w); assert.equal(shopLeft(p.fg, 'pot_hp3', p.fg.d), Infinity); assert.equal(shopPrice(ITEMS.stone_w, 5), ITEMS.stone_w.buy); assert.equal(shopPrice(ITEMS.pot_hp3, 50), ITEMS.pot_hp3.buy);
  s.w.savePlayer(p); assert.equal(JSON.parse(s.saved.get(p.charId).data).fg.b.stone_w, SHOP_DAY.stone_w); assert.equal(rollForge(p.fg, p.fg.d), false); assert.ok(rollForge(p.fg, '2099-01-01')); assert.deepEqual(p.fg.b, {});
  assert.equal(againN(8, 0), 8); assert.ok(againN(8, 1, () => 0.99) <= 3); assert.equal(againN(2, 3, () => 0), 0); assert.ok(forgeInfo(gear('w_sword_10', 2, 9)).n > forgeInfo(gear('w_sword_3', 2, 9)).n * 1.5);
  assert.deepEqual(cleanForge({ d: 'x', b: { stone_w: 3, bad: -1, '<x>': 2 }, k: 'q' }), { s: 0, m: 0, jar: [], n: 0, d: '', b: { stone_w: 3 }, k: {} }); assert.deepEqual(s.errors, []);
});

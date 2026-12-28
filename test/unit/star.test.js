// 레벨 50 바탕: 별빛 장비, 강화 물려주기, +15 까지의 강화, 별 깨우기, 쌍비결
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../sim.js';
import { ITEMS } from '../../shared/items.js';
import { MAX_LEVEL, tierAt, EQUIP_SLOTS } from '../../shared/constants.js';
import { equipStats, maxEnhance, passInfo, passLevel, xpToNext } from '../../shared/formulas.js';
import { forgeInfo } from '../../shared/forging.js';
import { STAR_WAKE, canStarWake, rollOptions, uniquesFor } from '../../shared/gear.js';
import { TRAITS, TWIN, twinMax, resolveAction, sanitizeBuild, skillsOf, oneTrait } from '../../shared/growth.js';
import { SKILLS, CLASSES } from '../../shared/classes.js';
import { NPCS } from '../../shared/world.js';
import { sanitizeInv } from '../../server/game/inventory.js';
import { ringAction } from '../../server/game/bimu.js';
import { addItem, countItem } from '../../server/game/inventory.js';
import { recalc } from '../../server/game/player.js';
import { lookString, parseLook, newDress } from '../../shared/looks.js';

const SMITH = NPCS.find((n) => n.roles.includes('forge')), AT = [SMITH.x + 2, SMITH.z];
const gear = (id, r, e = 0) => { const it = rollOptions({ id, n: 1, r, e }); return it; };

test('별빛 장비: 레벨 41부터 떨어지고, 꿈쇠 단계는 들판에서 나오지 않는다', () => {
  for (let lv = 1; lv <= MAX_LEVEL; lv++) assert.notEqual(tierAt(lv), 9);
  assert.deepEqual([1, 35, 40, 41, 50].map(tierAt), [1, 8, 8, 10, 10]);
  for (const id of ['w_sword', 'w_bow', 'w_staff', 'w_dagger', 'a_head', 'a_body', 'a_feet', 'a_acc']) {
    const a = ITEMS[id + '_10'], b = ITEMS[id + '_9']; assert.equal(a.lv, 41); assert.ok(!a.bound);
    for (const k of ['atk', 'def', 'hp', 'crit']) if (b[k]) assert.ok(a[k] > b[k] * 1.1 && a[k] < b[k] * 1.3, `${id} ${k}`);
  }
  assert.ok(ITEMS.star_iron.bound); for (let lv = 40; lv < MAX_LEVEL; lv++) assert.ok(xpToNext(lv + 1) > xpToNext(lv));
  const eq = { weapon: { id: 'w_bow_10', r: 4, e: 3 }, head: { id: 'a_head_10', r: 2, e: 0 } }, s = lookString(eq, newDress()); assert.equal(s, '10s.10.....'); assert.equal(parseLook(s).weapon, '10s'); assert.equal(parseLook(s).head, '10');
});

test('강화: 별빛 장비만 +10 을 넘고, 그때부터는 별쇠가 든다', () => {
  assert.equal(maxEnhance('w_sword_9'), 10); assert.equal(maxEnhance('w_sword_10'), 15); assert.equal(maxEnhance('l_dok_sword_10'), 15); assert.equal(maxEnhance('l_dok_sword_9'), 10);
  assert.equal(forgeInfo({ id: 'w_sword_8', e: 10 }), null); assert.equal(forgeInfo({ id: 'w_sword_10', e: 15 }), null);
  assert.equal(forgeInfo({ id: 'w_sword_10', e: 9 }).star, 0); let was = 1; for (let e = 10; e < 15; e++) { const i = forgeInfo({ id: 'w_sword_10', e }); assert.ok(i.star === [2, 3, 4, 6, 9][e - 10] && i.chance < was); was = i.chance; }
  const S = new Sim(), p = S.join('swordsman', 45, AT); p.eq.weapon = gear('w_sword_10', 3, 10); recalc(p); p.gold = 1e7; addItem(p.inv, 'stone_w', 99); addItem(p.inv, 'stone_w', 900);
  const go = () => S.send(p, { t: 'enhance', npc: SMITH.id, where: 'eq', slot: 'weapon' });
  go(); assert.equal(countItem(p.inv, 'stone_w'), 999, '별쇠가 없으면 두드리지 않는다'); addItem(p.inv, 'star_iron', 60);
  for (let i = 0; i < 90 && p.eq.weapon.e === 10; i++) { if (countItem(p.inv, 'stone_w') < 60) addItem(p.inv, 'stone_w', 900); go(); } assert.equal(p.eq.weapon.e, 11); assert.ok(countItem(p.inv, 'star_iron') < 60);
  assert.equal(sanitizeInv([{ id: 'w_sword_10', r: 3, e: 15 }, { id: 'w_sword_9', r: 3, e: 15 }])[0].e, 15); assert.equal(sanitizeInv([{ id: 'w_sword_9', r: 3, e: 15 }])[0].e, 10); assert.deepEqual(S.errors, []);
});

test('강화 물려주기: 같은 부위로만, 열에 셋은 흩어지고 옛 장비는 강화가 사라진다', () => {
  assert.deepEqual([1, 2, 3, 5, 7, 10, 15].map(passLevel), [0, 1, 2, 3, 4, 7, 10]);
  const old = { id: 'w_sword_8', r: 4, e: 10 }; assert.equal(passInfo(old, { id: 'a_head_10', r: 2, e: 0 }), null); assert.equal(passInfo(old, { id: 'w_sword_10', r: 2, e: 7 }), null, '이미 더 높으면 옮길 것이 없다'); assert.equal(passInfo(old, old), null);
  const S = new Sim(), p = S.join('swordsman', 42, AT); p.eq.weapon = gear('w_sword_8', 4, 10); p.inv[5] = gear('w_sword_10', 3); recalc(p);
  const o = JSON.stringify(p.eq.weapon.o), atk = p.stats.atk, go = (from, to) => S.send(p, { t: 'pass', npc: SMITH.id, from, to });
  go(['eq', 'weapon'], ['inv', 5]); assert.equal(p.inv[5].e, 0, '값이 없으면 안 된다');
  const c = passInfo(p.eq.weapon, p.inv[5]); p.gold = c.gold + 3; addItem(p.inv, c.stone, c.n);
  for (const bad of [[['eq', 'weapon'], ['eq', 'weapon']], [['eq', 'head'], ['inv', 5]], [['inv', -1], ['inv', 5]], ['eq', 'inv'], [['eq', 'constructor'], ['inv', 5]], [null, null]]) go(...bad);
  assert.equal(p.gold, c.gold + 3); go(['eq', 'weapon'], ['inv', 5]);
  assert.equal(p.inv[5].e, 7); assert.equal(p.eq.weapon.e, 0); assert.equal(JSON.stringify(p.eq.weapon.o), o, '옛 장비의 옵션은 그대로'); assert.deepEqual([p.gold, countItem(p.inv, c.stone)], [3, 0]); assert.ok(p.stats.atk < atk);
  assert.equal(S.got(p, 'passed')[0].e, 7); S.send(p, { t: 'equip', slot: 5 }); assert.equal(p.eq.weapon.id, 'w_sword_10'); assert.ok(p.stats.atk > atk * 0.93, '갈아타도 크게 약해지지 않는다'); assert.deepEqual(S.errors, []);
});

test('별 깨우기: 영웅 등급의 별빛 장비를 고른 능력의 전설로', () => {
  assert.ok(canStarWake({ id: 'w_bow_10', r: 3 }) && !canStarWake({ id: 'w_bow_10', r: 4 }) && !canStarWake({ id: 'w_bow_8', r: 3 }) && !canStarWake(null));
  const S = new Sim(), p = S.join('archer', 45, AT); p.eq.body = gear('a_body_10', 3, 4); const u = uniquesFor('body')[1], old = JSON.stringify(p.eq.body.o), go = (more) => S.send(p, { t: 'starWake', npc: SMITH.id, where: 'eq', slot: 'body', u, ...more });
  go(); assert.equal(p.eq.body.r, 3); addItem(p.inv, 'star_iron', STAR_WAKE.star); addItem(p.inv, 'essence', STAR_WAKE.essence); p.gold = STAR_WAKE.gold;
  go({ u: 'thunder' }); go({ slot: 'head' }); assert.equal(p.eq.body.r, 3); go();
  const it = p.eq.body; assert.deepEqual([it.r, it.u, it.e, it.o.length], [4, u, 4, 4]); assert.equal(JSON.stringify(it.o.slice(0, 3)), old); assert.deepEqual([countItem(p.inv, 'star_iron'), countItem(p.inv, 'essence'), p.gold], [0, 0, 0]); assert.ok(S.got(p, 'starWoke').length); assert.deepEqual(S.errors, []);
});

test('쌍비결: 45레벨에 하나, 50레벨에 하나 더. 5단까지 단련한 기술에만', () => {
  assert.deepEqual([44, 45, 49, 50].map(twinMax), [0, 1, 1, 2]);
  const S = new Sim(), p = S.join('swordsman', 45, AT); p.sk = { r: { sw_dash: 5, sw_spin: 5, sw_roar: 4 }, t: { sw_dash: 1 }, p: {} }; const go = (id, v) => { p.lastCombatAt = 0; S.send(p, { t: 'skTrait', id, v }); return p.sk.t[id]; };
  S.run(6); assert.equal(go('sw_dash', 3), 3); assert.equal(go('sw_spin', 3), undefined, '하나뿐이다'); p.lv = 50; assert.equal(go('sw_roar', 3), undefined, '5단이 아니다'); assert.equal(go('sw_spin', 3), 3); assert.equal(go('sw_dash', 2), 2); assert.equal(go('sw_dash', 4), 2);
  const full = Object.fromEntries(['sw_dash', 'sw_spin', 'sw_roar'].map((k) => [k, 5])), three = Object.fromEntries(Object.keys(full).map((k) => [k, 3]));
  assert.deepEqual(sanitizeBuild({ r: full, t: three, p: {} }, 'swordsman', 50).t, { sw_dash: 3, sw_spin: 3, sw_roar: 1 }); assert.deepEqual(sanitizeBuild({ r: { sw_dash: 4 }, t: { sw_dash: 3 }, p: {} }, 'swordsman', 50).t, { sw_dash: 1 });
  p.sk.t = { sw_dash: 3 }; assert.equal(ringAction(p, 'sw_dash').trait, 1, '비무장에서는 하나만'); assert.equal(oneTrait(2), 2);
  // 두 비결의 이점이 모두 남고, 그렇다고 한 비결보다 두 배로 세지지는 않는다
  const sum = (a) => a.hits.reduce((n, h) => n + h.mult * (h.n || 1), 0) + (a.art?.mult || 0) * (a.art?.n || a.art?.max || 1);
  for (const c of Object.keys(CLASSES)) for (const id of skillsOf(c)) {
    if (!TRAITS[id]) continue; const [a, b, two] = [1, 2, 3].map((t) => resolveAction(c, id, TWIN.rank, t)), big = Math.max(sum(a), sum(b));
    assert.ok(sum(two) >= big * 0.99 && sum(two) <= big * 1.65, `${id} ${big} → ${sum(two)}`); assert.ok(two.cd <= Math.max(a.cd, b.cd) && SKILLS[id]);
  }
});

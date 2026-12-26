// 사냥 살림: 숨 고르기, 약값, 장비 자동 정리
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../sim.js';
import { ITEMS, SHOPS } from '../../shared/items.js';
import { BREATH } from '../../shared/constants.js';
import { newTidy, cleanTidy, tidies, tidyGain, betterThanWorn, TIDY_TOP } from '../../shared/tidy.js';
import { sellValue } from '../../shared/formulas.js';
import { newTally, tallyLoot, tallyPot, tallySum, worthShowing } from '../../shared/tally.js';
import { tidyLoot } from '../../server/game/tidy.js';
import { killMonster, engage } from '../../server/game/monsters.js';
import { createPlayer } from '../../server/game/player.js';

const g = (id, r = 0, more = {}) => ({ id, n: 1, r, e: 0, ...more });

test('자동 정리: 고른 등급 아래의 장비만, 강화한 것과 고유 능력과 보물은 두고', () => {
  const eq = { weapon: g('w_sword_3', 1), body: g('a_body_3') }, T = { r: 1, how: 'sell', up: 1 };
  assert.ok(tidies(T, g('w_sword_2', 1), eq, 'swordsman')); assert.ok(!tidies(T, g('w_sword_2', 2), eq, 'swordsman')); assert.ok(!tidies(newTidy(), g('w_sword_1'), eq, 'swordsman'), '처음에는 꺼져 있다');
  assert.ok(!tidies(T, g('w_sword_2', 1, { e: 1 }), eq, 'swordsman')); assert.ok(!tidies({ ...T, r: 3 }, g('w_sword_2', 3, { u: 'thunder' }), eq, 'swordsman')); assert.ok(!tidies({ ...T, r: 3 }, g('l_dok_sword_3', 1), eq, 'swordsman'));
  // 지금 찬 것보다 좋거나 비어 있는 부위의 것은 남긴다. 다른 직업의 무기는 아무리 좋아도 치운다
  assert.ok(!tidies(T, g('w_sword_5'), eq, 'swordsman')); assert.ok(tidies({ ...T, up: 0 }, g('w_sword_5'), eq, 'swordsman')); assert.ok(!tidies(T, g('a_feet_1'), eq, 'swordsman')); assert.ok(tidies(T, g('w_bow_9', 1), eq, 'swordsman'));
  assert.ok(betterThanWorn(g('a_body_4'), eq, 'swordsman')); assert.ok(!tidies(T, { id: 'boar_hide', n: 3 }, eq, 'swordsman')); assert.ok(!tidies(T, null, eq, 'swordsman'));
  assert.deepEqual(cleanTidy({ r: 9, how: 'x', up: 0 }), { r: TIDY_TOP, how: 'sell', up: 0 }); assert.deepEqual(cleanTidy(null), newTidy()); assert.deepEqual(cleanTidy({ r: 1.5 }), newTidy());
  const L = [g('w_bow_4', 1), g('a_head_2')]; assert.equal(tidyGain(L, 'sell').gold, sellValue(L[0]) + sellValue(L[1])); assert.ok(tidyGain(L, 'melt').items[0].n > 0); assert.equal(tidyGain(L, 'melt').gold, 0);
});

test('자동 정리: 사냥에서 주울 때와 가방을 한꺼번에', () => {
  const s = new Sim(), p = s.join('swordsman', 20, [30, 60]); s.run(0.2);
  p.eq.weapon = g('w_sword_4', 2); p.eq.body = g('a_body_4', 2); p.eq.head = g('a_head_4', 2); p.eq.feet = g('a_feet_4', 2); p.eq.acc = g('a_acc_4', 2);
  s.send(p, { t: 'tidy', set: { r: 1, how: 'sell', up: 1 } }); assert.equal(p.tidy.r, 1);
  const { keep, did } = tidyLoot(p, [g('w_sword_2'), g('w_sword_6'), { id: 'boar_hide', n: 2 }, g('a_body_1', 3)]); assert.deepEqual(keep.map((x) => x.id), ['w_sword_6', 'boar_hide', 'a_body_1']); assert.equal(did.n, 1); assert.equal(did.gold, sellValue(g('w_sword_2')));
  // 백 마리를 잡아도 일반·고급 장비는 가방에 들어오지 않고, 엽전으로 들어온다
  for (const k in p.eq) p.eq[k] = g(p.eq[k].id.replace('_4', '_7'), 2);
  p.inv.fill(null); s.clear(p); let sold = 0; for (let i = 0; i < 900; i++) { const m = s.mob('yacha', p.x + 2, p.z); m.dmgBy.set(p.id, m.def.hp); killMonster(s.w, m, p); }
  const L = s.got(p, 'loot'); for (const m of L) sold += m.tidy?.n || 0; assert.ok(sold > 6, `${sold}`); assert.ok(p.inv.every((it) => !it || ITEMS[it.id].type !== 'equip' || !tidies(p.tidy, it, p.eq, p.classId)));
  // 지금 정리: 설정과 따로 고른 규칙으로 가방을 비운다
  p.inv.fill(null); p.inv[0] = g('w_sword_2'); p.inv[1] = g('a_head_1', 2); p.inv[2] = g('w_sword_2', 0, { e: 2 }); p.inv[3] = { id: 'pot_hp1', n: 4 }; const gold = p.gold; s.clear(p);
  s.send(p, { t: 'tidy', now: { r: 0, how: 'sell', up: 1 } }); assert.equal(p.inv[0], null); assert.ok(p.inv[1] && p.inv[2] && p.inv[3]); assert.equal(p.gold, gold + sellValue(g('w_sword_2'))); assert.equal(s.got(p, 'tidy')[0].done.n, 1);
  s.send(p, { t: 'tidy', now: { r: 2, how: 'melt', up: 1 } }); assert.equal(p.inv[1]?.id === 'a_head_1', false); assert.ok(p.inv.some((it) => it?.id === 'essence')); assert.equal(p.gold, gold + sellValue(g('w_sword_2')));
  for (const bad of [{}, { now: 1 }, { set: 'x' }, { now: { r: 'a' } }]) s.send(p, { t: 'tidy', ...bad }); assert.deepEqual(s.errors, []);
  s.send(p, { t: 'tidy', set: { r: 1, how: 'melt', up: 0 } }); s.w.savePlayer(p); const again = createPlayer(99, null, { id: 9, account_id: 9, rev: 1, name: '살림', class_id: 'swordsman', level: 20, data: s.saved.get(p.charId).data }, { role: 'user', muted_until: 0 }, s.t); assert.deepEqual(again.tidy, { r: 1, how: 'melt', up: 0 });
});

test('숨 고르기: 노리는 적이 없으면 체력이 빠르게 차고, 쫓기는 동안과 던전에서는 차지 않는다', () => {
  const s = new Sim({ empty: true }), p = s.join('swordsman', 20, [30, 60]); s.run(0.2); const M = p.stats.mhp;
  p.hp = M * 0.4; p.lastCombatAt = s.w.now; s.run(1); assert.ok(p.hp < M * 0.45); s.run(3); assert.ok(p.hp > M * 0.55, `${p.hp / M}`); assert.equal(p.br, 1);
  s.run(8); assert.ok(p.hp >= M - 1); assert.ok(BREATH.rate * 10 < 1);
  const m = s.mob('yacha', p.x + 12, p.z, { hp: 1e7 }); engage(s.w, m, p); p.hp = M * 0.4; p.lastCombatAt = s.w.now - 5000; m.x = p.x + 60; const h = p.hp; s.run(0.5, () => { m.target = p.id; m.x = p.x + 40; m.z = p.z; return false; }); assert.ok(p.hp - h < M * 0.03, '쫓기는 동안'); assert.deepEqual(s.errors, []);
});

test('약값: 단계마다 체력 1을 채우는 값이 크게 뛰지 않고, 만들어 팔아 남기지 못한다', () => {
  const P = ['pot_hp1', 'pot_hp2', 'pot_hp3', 'pot_hp4'].map((k) => ITEMS[k]); for (const d of P) { assert.ok(d.value <= d.buy * 0.5); assert.ok(d.buy / d.use.heal < 0.3, d.name); }
  for (let i = 1; i < P.length; i++) assert.ok(P[i].buy > P[i - 1].buy && P[i].use.heal > P[i - 1].use.heal); assert.ok(Object.values(SHOPS).flat().includes('pot_hp4'));
});

test('사냥 장부: 잡은 수와 번 돈과 약값을 바르게 더한다', () => {
  const t = newTally(1000, { lv: 20, xp: 5 }); for (let i = 0; i < 6; i++) tallyLoot(t, { m: i % 2 ? 'yacha' : 'bulgae', gold: 10, xp: 50, items: i === 0 ? [g('w_sword_2', 1), { id: 'essence', n: 2 }] : [{ id: 'essence', n: 1 }], ...(i === 3 ? { tidy: { n: 2, gold: 90 } } : {}) });
  tallyLoot(t, { items: [g('w_sword_2', 1), { id: '없는것', n: 1 }], gold: 5 }); tallyPot(t, 'pot_hp2'); tallyPot(t, 'pot_hp2'); t.end = 121000; t.off = 60000;
  const s = tallySum(t, 999999, { lv: 20 }); assert.equal(s.sec, 60); assert.equal(s.kills, 6); assert.equal(s.earn, 65 + 90); assert.equal(s.cost, ITEMS.pot_hp2.buy * 2); assert.equal(s.goods, sellValue(g('w_sword_2', 1)) * 2 + sellValue({ id: 'essence' }) * 7);
  assert.equal(s.all, s.earn + s.goods - s.cost); assert.equal(s.perMin, s.all); assert.equal(s.items[0].id, 'w_sword_2'); assert.equal(s.items.find((x) => x.id === 'essence').n, 7); assert.ok(worthShowing(s)); assert.ok(!worthShowing({ kills: 0, sec: 900 })); assert.equal(tallySum(t, 0, { lv: 22 }).up, 2);
});

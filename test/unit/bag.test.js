// 가방: 늘리기, 정리, 옛 저장 자료 이어받기
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../sim.js';
import { ITEMS } from '../../shared/items.js';
import { INV_SIZE, BAG, bagSize } from '../../shared/constants.js';
import { sanitizeInv, sortInv, addItem, countItem, emptyInv } from '../../server/game/inventory.js';
import { giveItems } from '../../server/game/rewards.js';
import { saveData, createPlayer } from '../../server/game/player.js';

const again = (p, now) => createPlayer(9, {}, { id: 1, account_id: 1, rev: 1, name: p.name, class_id: p.classId, level: p.lv, data: JSON.stringify(saveData(p, now)) }, { role: 'user', muted_until: 0 }, now);

test('엽전을 내면 가방이 늘고, 모자라거나 두 번 눌리면 그대로다', () => {
  const s = new Sim(), p = s.join('swordsman', 20);
  assert.equal(p.inv.length, INV_SIZE);
  p.gold = BAG.costs[0] - 1; s.send(p, { t: 'bagUp', n: 0 });
  assert.equal(p.inv.length, INV_SIZE); assert.equal(p.gold, BAG.costs[0] - 1);
  p.gold = 1e6; s.send(p, { t: 'bagUp', n: 0 }); s.send(p, { t: 'bagUp', n: 0 });
  assert.equal(p.inv.length, bagSize(1)); assert.equal(p.gold, 1e6 - BAG.costs[0]);
  for (const n of ['1', null, -1, 2, 1.5, {}]) s.send(p, { t: 'bagUp', n });
  assert.equal(p.bag, 1);
  for (let i = 1; i < BAG.costs.length + 2; i++) s.send(p, { t: 'bagUp', n: i });
  assert.equal(p.inv.length, bagSize(BAG.costs.length)); assert.equal(p.gold, 1e6 - BAG.costs.reduce((a, b) => a + b));
  // 늘어난 칸도 쓸 수 있고, 다시 들어와도 그대로 남는다
  const last = p.inv.length - 1; p.inv[last] = { id: 'pine_log', n: 7 };
  const q = again(p, s.t); assert.equal(q.inv.length, last + 1); assert.deepEqual(q.inv[last], { id: 'pine_log', n: 7 }); assert.equal(q.bag, BAG.costs.length);
  s.send(p, { t: 'move', from: last, to: 0 }); s.send(p, { t: 'drop', slot: 0, n: 7 }); assert.equal(countItem(p.inv, 'pine_log'), 0);
  assert.deepEqual(s.errors, []);
});

test('마흔 칸이던 때의 자료는 물건을 잃지 않고 넓은 가방으로 이어진다', () => {
  const old = Array.from({ length: 40 }, () => ({ id: 'iron_ore', n: 99 })), inv = sanitizeInv(old);
  assert.equal(inv.length, INV_SIZE); assert.equal(countItem(inv, 'iron_ore'), 40 * 99);
  const s = new Sim(), p = s.join('archer', 10); p.inv = old; delete p.bag;
  const q = again(p, s.t); assert.equal(q.bag, 0); assert.equal(q.inv.length, INV_SIZE); assert.equal(countItem(q.inv, 'iron_ore'), 40 * 99);
});

test('정리하면 같은 물건이 합쳐지고 개수와 장비는 그대로다', () => {
  const inv = emptyInv(); let x = 7; const rnd = (n) => (x = (x * 1103515245 + 12345) & 0x7fffffff) % n;
  const ids = Object.keys(ITEMS);
  for (let i = 0; i < inv.length - 6; i++) { const d = ITEMS[ids[rnd(ids.length)]]; inv[rnd(inv.length)] = d.type === 'equip' ? { id: d.id, r: rnd(4), e: rnd(8), o: [['crit', 0.01]] } : { id: d.id, n: 1 + rnd(d.stack) }; }
  for (const i of [3, 20, 41]) inv[i] = { id: 'pine_log', n: 60 };
  const cnt = (v) => { const m = {}; for (const it of v) if (it) m[it.id] = (m[it.id] || 0) + (it.n || 1); return m; };
  const out = sortInv(inv);
  assert.equal(out.length, inv.length); assert.deepEqual(cnt(out), cnt(inv));
  const gear = (v) => v.filter((it) => it && it.n === undefined).map((it) => JSON.stringify(it)).sort(); assert.deepEqual(gear(out), gear(inv));
  assert.equal(out.filter((it) => it?.id === 'pine_log').length, 1);
  const end = out.indexOf(null); assert.ok(out.slice(end).every((it) => it === null));
  assert.ok(out.every((it) => !it || it.n === undefined || (it.n > 0 && it.n <= ITEMS[it.id].stack)));
  assert.deepEqual(sortInv(out), out);
  const s = new Sim(), p = s.join('mage', 10); p.inv = inv; s.send(p, { t: 'bagSort' }); assert.deepEqual(p.inv, out); assert.deepEqual(s.errors, []);
});

test('재료와 물고기는 한 칸에 999개까지, 물약은 99개까지 쌓인다', () => {
  const inv = emptyInv(3);
  assert.equal(addItem(inv, 'iron_ore', 999), 0); assert.equal(inv[1], null);
  assert.equal(addItem(inv, 'pot_hp1', 150), 0); assert.deepEqual(inv.slice(1).map((it) => it.n), [99, 51]);
  for (const d of Object.values(ITEMS)) if (d.type === 'fish') assert.equal(d.stack, 999);
});

test('가방이 가득 찼다는 알림은 잡을 때마다 뜨지 않는다', () => {
  const s = new Sim(), p = s.join('assassin', 10); p.inv = p.inv.map(() => ({ id: 'w_dagger_1', r: 0, e: 0 }));
  const warns = () => s.got(p, 'sys').filter((m) => /가득/.test(m.text)).length;
  for (let i = 0; i < 5; i++) giveItems(s.w, p, [{ id: 'iron_ore', n: 1 }]);
  assert.equal(warns(), 1); s.run(9); giveItems(s.w, p, [{ id: 'iron_ore', n: 1 }]); assert.equal(warns(), 2);
});

// 남은 발자취: 넋, 나그네의 사연, 있었던 일과 이야기
import test from 'node:test';
import assert from 'node:assert/strict';
import { WANDERERS, wanderersFor, SOUL, CHRON, CHRON_KINDS, WORDS, buildTale, oldTale, OLD_TALES, validChron, soulGift, backGift } from '../../shared/trace.js';
import { walkable, inTown } from '../../shared/world.js';
import { insideSolid } from '../../shared/collision.js';
import { ITEMS } from '../../shared/items.js';
import { chron, traceState, restoreTrace, traceForget, sanitizeTr, newTrace } from '../../server/game/trace.js';
import { Sim } from '../sim.js';

test('나그네 스물넷은 저마다의 사연과 설 자리가 있다', () => {
  assert.equal(WANDERERS.length, 28); assert.equal(new Set(WANDERERS.map((w) => w.id)).size, 28);
  for (const w of WANDERERS) { assert.ok(walkable(w.x, w.z) && !insideSolid(w.x, w.z, 0.8) && !inTown(w.x, w.z), w.id); assert.ok(w.story.length === 3 && w.bye && w.who, w.id); }
  for (let i = 0; i < 28; i++) for (let j = 0; j < i; j++) assert.ok(Math.hypot(WANDERERS[i].x - WANDERERS[j].x, WANDERERS[i].z - WANDERERS[j].z) > 40, `${i} ${j}`);
});

test('못 들은 사연은 늘 보이고, 들은 넋은 날마다 몇만 다시 나온다', () => {
  const tr = sanitizeTr({}); assert.equal(wanderersFor(tr, 40, '2027-01-01', 7).length, 25); assert.equal(wanderersFor(tr, 1, '2027-01-01', 7).length, 2);
  tr.w = WANDERERS.map((w) => w.id); const days = new Set();
  for (let d = 1; d < 9; d++) { const l = wanderersFor(tr, 40, `2027-01-0${d}`, 7); assert.equal(l.length, SOUL.again); days.add(l.map((w) => w.id).join()); }
  assert.ok(days.size > 4, '날마다 다르다');
  const l = wanderersFor(tr, 40, '2027-01-02', 7); tr.day = '2027-01-02'; tr.d = [l[0].id]; assert.equal(wanderersFor(tr, 40, '2027-01-02', 7).length, SOUL.again - 1);
  tr.day = '2027-01-03'; tr.w = ['w01']; tr.d = ['w01']; tr.nw = ['w01']; assert.ok(!wanderersFor(tr, 40, '2027-01-03', 7).some((w) => w.id === 'w01'), '오늘 처음 들은 넋은 오늘 다시 나오지 않는다');
  for (const g of [soulGift(1, true), soulGift(40, false), backGift(1), backGift(40)]) { assert.ok(g.gold > 0); for (const [id, n] of g.items) assert.ok(ITEMS[id] && n > 0); }
});

const E = { eosa: ['사라진 제사 그릇', 0], gvil: ['hall', 2, ['청룡']], gvraid: [5, 0, ['청룡']], bimu: [2, 0], boss: ['gumiho', 0], fish: ['gold_carp', 71], bug: ['bug_jewel', 4.2], gear: ['천둥검', 0], up: ['단검', 10], lv: [40, 0], trial: [25, 0], kim: ['', 0], seal: [6, 0], tg: [1, 0], horse: ['눈꽃말', 0], awk: ['', 0], soul: ['솔이', 0], hunt: ['heukho', 4], gogae: [14, 0] };
test('있었던 일마다 이야기가 되고, 이름에 맞는 조사가 붙는다', () => {
  assert.deepEqual(Object.keys(E).sort(), [...CHRON_KINDS].sort());
  for (const k of CHRON_KINDS) for (const n of ['달래', '바람']) for (let i = 0; i < 4; i++) for (const w of E[k][2] ? [E[k][2]] : [[], ['솔이', '막동']]) {
    const e = { k, id: 3, ac: 3, n, c: 'mage', lv: 20, at: Date.now() - i * 2 * 86400e3, a: E[k][0], b: E[k][1], w, h: 0 }; assert.ok(validChron(e), k);
    const t = buildTale(e, i), all = t.title + t.lines.join(''); assert.ok(t.lines.length >= 4 && t.lines.length <= 6 && all.includes(n), k); assert.ok(!/undefined|NaN|\(이\)|\(가\)|\[object/.test(all), all); assert.ok(!/달래이 |달래을|바람가 |바람를/.test(all), all);
  }
  OLD_TALES.forEach((_, i) => { const t = oldTale(i); assert.ok(t.lines.length >= 5 && t.title); });
  assert.ok(!validChron({ k: 'boss', n: 'a', c: 'mage', at: 1, a: '없는것' }) && !validChron(null) && !validChron({ k: 'constructor', n: 'a', c: 'mage', at: 1 }));
});

test('있었던 일은 정해진 수만 남고, 저장했다 되살아나며, 지운 사람의 것은 사라진다', () => {
  const now = Date.now(), world = { trace: newTrace(), clock: () => now, sendAll() {} }, p = (i) => ({ charId: i, accountId: i, name: '이' + i, classId: 'mage', lv: 30 });
  for (let i = 1; i <= 40; i++) chron(world, p(i), 'boss', { a: 'gumiho' });
  assert.equal(world.trace.chron.length, CHRON.each);
  chron(world, p(40), 'boss', { a: 'gumiho' }); assert.equal(world.trace.chron.length, CHRON.each); assert.equal(world.trace.chron.filter((e) => e.id === 40).length, 1, '같은 일은 한 줄');
  for (const k of CHRON_KINDS) for (let i = 1; i <= 20; i++) chron(world, p(i), k, { a: E[k][0], b: E[k][1], w: E[k][2] });
  assert.ok(world.trace.chron.length <= CHRON.max);
  world.trace.souls.set(5, { id: 5, char: 9, acc: 9, n: '이9', lv: 3, c: 'mage', by: 'boar', x: 1, z: 2, w: 3, at: now - 1000 }); world.trace.souls.set(6, { id: 6, char: 8, acc: 8, n: '이8', lv: 3, c: 'mage', by: '', x: 1, z: 2, w: 3, at: now - SOUL.keep - 1 }); world.trace.owe.set(9, 50);
  const saved = JSON.parse(JSON.stringify(traceState(world))), next = { trace: newTrace(), clock: () => now, sendAll() {} }; restoreTrace(next, saved);
  assert.deepEqual([...next.trace.souls.keys()], [5], '오래된 넋은 흩어진다'); assert.equal(next.trace.next, 6); assert.equal(next.trace.owe.get(9), 50); assert.equal(next.trace.chron.length, world.trace.chron.length);
  traceForget(next, 9); assert.equal(next.trace.souls.size, 0); assert.ok(!next.trace.chron.some((e) => e.id === 9) && !next.trace.owe.has(9));
  for (const bad of [null, 5, { souls: [null, { id: 1 }], chron: [{}, null], owe: [[1], 'x'] }]) { const w = { trace: newTrace(), clock: () => now, sendAll() {} }; restoreTrace(w, bad); assert.equal(w.trace.souls.size + w.trace.chron.length + w.trace.owe.size, 0); }
  assert.equal(new Set(WORDS).size, WORDS.length);
});

test('넋을 달래는 동안에는 몬스터가 먼저 덤비지 않는다. 이미 쫓던 놈은 덤빈다', () => {
  const sit = (chased) => {
    const s = new Sim(), w = WANDERERS[0], p = s.join('mage', 12, [w.x + 1, w.z]);
    if (chased) { s.mob('wolf', w.x + 9, w.z); s.run(1.2); }
    s.send(p, { t: 'tr', a: 'soothe', id: w.id }); assert.ok(p.gather?.soul, '앉는다');
    if (!chased) s.mob('wolf', w.x + 6, w.z);
    s.run(SOUL.ms / 1000 + 0.4); return p.out.some((m) => m.t === 'tr' && m.s === 'done');
  };
  assert.equal(sit(false), true); assert.equal(sit(true), false);
});

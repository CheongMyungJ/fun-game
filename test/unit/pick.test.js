// 골라 캐기: 고른 것이 있는 자리를 고르는 셈, 다시 돋을 때, 센 요괴 피하기, 모은 수 세기
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { Sim } from '../sim.js';
import { NODE_TYPES } from '../../shared/world.js';
import { ITEMS } from '../../shared/items.js';
import { BEAT } from '../../shared/gathering.js';

register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, n) => n(s.startsWith('@shared/') ? ${JSON.stringify(new URL('../../shared/', import.meta.url).href)} + s.slice(8) : s, c);`));
globalThis.window ??= {};
const { state } = await import('../../client/src/state.js');
const { PICKS, PICK_IDS, Picker, choose, pickNodes } = await import('../../client/src/pick.js');

const N = (x, z, o = {}) => ({ x, z, item: 'ssuk', land: 0, risk: 0, ...o });

test('캘 수 있는 것은 모두 고를 수 있고, 저마다 갈 자리가 있다', () => {
  for (const [k, d] of Object.entries(NODE_TYPES)) if (['herb', 'ore', 'wood'].includes(d.kind)) assert.equal(PICKS[d.item]?.type, k);
  for (const id of PICK_IDS) { assert.ok(ITEMS[id]); assert.ok(pickNodes().some((n) => n.item === id), id); }
});

test('가까운 자리로 가되, 다 캔 자리는 돋을 때를 셈하고 센 요괴 곁은 미룬다', () => {
  const at = { x: 0, z: 0, lv: 10, land: 0, now: 0 }, a = N(10, 0), b = N(40, 0), far = N(300, 0), other = N(5, 0, { land: 1 });
  assert.equal(choose([b, a, other], at), a);
  assert.equal(choose([a, b, far], { ...at, back: new Map([['10,0', 40000]]) }), b);                       // 곁은 40초 뒤에 돋는다
  assert.equal(choose([a, far], { ...at, back: new Map([['10,0', 40000]]) }), a);                          // 먼 데까지 가느니 기다린다
  assert.equal(choose([N(10, 0, { risk: 28 }), b], at), b);
  assert.equal(choose([other], at), other);                                                               // 이 땅에 없으면 다른 땅으로
});

test('모은 수: 쓰거나 맡겨도 줄지 않고, 정한 수를 채운 것은 더 찾지 않는다', () => {
  state.me = { x: 0, z: 0, lv: 20 }; state.life = { gather: { lv: 8 } }; state.quests = { done: [], active: {} }; state.inv = [{ id: 'ssuk', n: 5 }, null];
  const P = new Picker(['ssuk', 'iron_ore', 'clam'], 20);
  assert.deepEqual(P.items, ['ssuk', 'iron_ore']);
  state.inv = [{ id: 'ssuk', n: 20 }, null]; P.count(); state.inv = [null, null]; P.count(); state.inv = [{ id: 'ssuk', n: 6 }, null]; P.count();
  assert.equal(P.got.ssuk, 21); assert.deepEqual(P.want, ['iron_ore']); assert.equal(P.goal(() => true).item, 'iron_ore'); assert.equal(P.done, false);
  state.inv = [{ id: 'iron_ore', n: 20 }]; assert.equal(P.done, true);
  assert.match(P.bye('다 모았습니다.'), /다 모았습니다\. 쑥 21개, 철광석 20개를 모았습니다\./);
});

test('두드리지 않고 캔 채집은 경험치가 열에 넷', () => {
  const xp = (hit) => {
    const s = new Sim(), node = [...s.w.nodes.values()].find((n) => n.type === 'herb_ssuk'), p = s.join('swordsman', 20, [node.x + 1, node.z]);
    node.up = 1; s.send(p, { t: 'gather', id: node.id }); p.gather.hit = hit; p.gather.fine = 0; p.gather.endAt = s.w.now + 100; s.run(1);
    return s.got(p, 'loot').at(-1).xp;
  };
  const none = xp(0), some = xp(1); assert.ok(some > 0); assert.ok(Math.abs(none / some - BEAT.idle) < 0.02, `${none} / ${some}`);
});

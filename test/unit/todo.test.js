// 왼쪽의 할 일 목록: 어떤 크기의 화면에서도 자리를 넘지 않고, 꼭 볼 것은 남는다
import test from 'node:test';
import assert from 'node:assert/strict';
import { fitTodo, todoRank } from '../../client/src/ui/todofit.js';

const near = { rank: todoRank('ev', true), tall: 46, one: 22 }, far = { rank: todoRank('ev', false), tall: 46, one: 22 }, nm = { rank: todoRank('nm', false), tall: 46, one: 22 }, fest = { rank: todoRank('ft', false), tall: 40, one: 22 };
const mine = { rank: todoRank('q', false, true), tall: 40, one: 22 }, done = { rank: todoRank('q', false, false, true), tall: 40, one: 22 }, other = { rank: todoRank('q', false, false), tall: 52, one: 22 }, CHIP = 25;
const high = (list, how) => list.reduce((s, c, i) => s + [0, c.one, c.tall][how[i]], 0) + (how.includes(0) ? CHIP : 0);

test('넉넉하면 모두 보이되, 따라가는 임무와 곁의 일만 펼친다', () => {
  assert.deepEqual(fitTodo([near, nm, fest, mine, done, other], 400, CHIP), [2, 1, 1, 2, 1, 1]);
});
test('좁으면 덜 급한 것부터 접는다: 잔치, 밤장, 먼 사건, 다른 임무', () => {
  const list = [near, far, nm, fest, mine, done, other, other];
  let last = 99; for (let room = 300; room >= 70; room -= 1) { const how = fitTodo(list, room, CHIP), n = how.filter(Boolean).length; assert.ok(n <= last || n === list.length, `${room}: 줄어들기만 한다`); last = n; assert.ok(high(list, how) <= room, `${room}: ${high(list, how)}`); assert.ok(how[0] && how[4], `${room}: 곁의 일과 따라가는 임무는 남는다`); }
  assert.deepEqual(fitTodo(list, 160, CHIP), [2, 0, 0, 0, 2, 1, 1, 0]);
});
test('아주 좁으면 펼친 것도 한 줄로 줄인다', () => { assert.deepEqual(fitTodo([near, fest, mine, other], 72, CHIP), [1, 0, 1, 0]); });
test('싸우는 동안에는 곁의 일과 따라가는 임무만', () => {
  assert.deepEqual(fitTodo([near, nm, mine, done, other], 400, CHIP, true), [2, 0, 2, 0, 0]);
  assert.deepEqual(fitTodo([], 400, CHIP, true), []);
});

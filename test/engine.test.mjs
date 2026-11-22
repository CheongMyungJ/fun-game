import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseLevel, initialState, move, solve, isWon, runPath, DIR_INDEX } from '../src/engine.js';

const { L, R, U, D } = DIR_INDEX;
const at = (lv, x, y) => y * lv.w + x;
const tilt = (lv, s, ...dirs) => {
  for (const d of dirs) s = move(lv, s, d) ?? s;
  return s;
};

test('구슬은 벽에 닿을 때까지 굴러간다', () => {
  const lv = parseLevel(['a....', '.....']);
  const s = move(lv, initialState(lv), R);
  assert.equal(s.pos[0], at(lv, 4, 0));
});

test('움직임이 없으면 null', () => {
  const lv = parseLevel(['a....']);
  assert.equal(move(lv, initialState(lv), L), null);
  assert.equal(move(lv, initialState(lv), U), null);
});

test('안쪽 벽에서 멈춘다', () => {
  const lv = parseLevel(['a..#.']);
  assert.equal(move(lv, initialState(lv), R).pos[0], 2);
});

test('구슬끼리는 서로 막고, 줄지어 함께 움직인다', () => {
  const lv = parseLevel(['ab...']);
  const s = move(lv, initialState(lv), R);
  assert.deepEqual(s.pos, [3, 4]);
  const rec = {};
  move(lv, initialState(lv), R, rec);
  assert.equal(rec.ticks, 3);
});

test('같은 색 구멍에 들어가고, 다른 색 구멍은 지나간다', () => {
  const lv = parseLevel(['a.B.A.']);
  const s = move(lv, initialState(lv), R);
  assert.equal(s.pos[0], -1);
  assert.equal(s.holes, 1 << lv.holeAt[4]);
  assert.ok(isWon(lv, s));
});

test('찬 구멍은 바닥이 된다', () => {
  const lv = parseLevel(['aa.A..']);
  const s = move(lv, initialState(lv), R);
  // 앞 구슬이 들어가고 뒤 구슬은 그 위를 지나 끝까지 간다
  assert.deepEqual([...s.pos].sort((p, q) => p - q), [-1, 5]);
});

test('구슬이 구덩이에 빠지면 실패', () => {
  const lv = parseLevel(['a.o.A']);
  const s = move(lv, initialState(lv), R);
  assert.ok(s.lost);
  assert.ok(!isWon(lv, s));
});

test('상자는 구덩이를 메우고, 그 뒤로는 지나갈 수 있다', () => {
  const lv = parseLevel(['ax.o.A']);
  const s = move(lv, initialState(lv), R);
  assert.ok(!s.lost);
  assert.equal(s.pits, 1);
  assert.ok(isWon(lv, s));
});

test('상자는 구멍 위를 그냥 지나간다', () => {
  const lv = parseLevel(['x.A..']);
  const s = move(lv, initialState(lv), R);
  assert.equal(s.pos[0], 4);
  assert.equal(s.holes, 0);
});

test('끈끈이에서 멈추고, 다음에는 다시 떠날 수 있다', () => {
  const lv = parseLevel(['a.~..']);
  let s = move(lv, initialState(lv), R);
  assert.equal(s.pos[0], 2);
  s = move(lv, s, R);
  assert.equal(s.pos[0], 4);
});

test('금 간 돌은 굴러와 부딪혀야 부서진다', () => {
  const lv = parseLevel(['a.%..']);
  let s = move(lv, initialState(lv), R);
  assert.equal(s.pos[0], 1);
  assert.equal(s.crumbles, 1);
  s = move(lv, s, R);
  assert.equal(s.pos[0], 4);

  const still = parseLevel(['a%..']);
  assert.equal(move(still, initialState(still), R), null);
});

test('포털은 짝으로 보내고 같은 방향으로 계속 굴린다', () => {
  const lv = parseLevel(['a.1..', '.....', '1....']);
  const s = move(lv, initialState(lv), R);
  assert.equal(s.pos[0], at(lv, 4, 2));
});

test('포털은 한 번 기울일 때 한 번만 탄다', () => {
  const lv = parseLevel(['1.a.1.']);
  const s = move(lv, initialState(lv), R);
  // 오른쪽 포털 → 왼쪽 포털로 나와서, 다시 오른쪽 포털은 그냥 지나 끝까지
  assert.equal(s.pos[0], 5);
});

test('출구가 막힌 포털은 바닥처럼 지나간다', () => {
  const lv = parseLevel(['a.1...', '#.b...', '1#....']);
  // b 를 위로 굴리면 포털을 타고 나와 벽에 막혀 출구 포털 위에 선다
  let s = move(lv, initialState(lv), U);
  assert.equal(s.pos[1], at(lv, 0, 2));
  s = move(lv, s, R);
  assert.equal(s.pos[1], at(lv, 0, 2));
  assert.equal(s.pos[0], at(lv, 5, 0));
});

test('일방통행은 화살표 방향으로만 들어갈 수 있다', () => {
  const lv = parseLevel(['a.>..']);
  assert.equal(move(lv, initialState(lv), R).pos[0], 4);
  const lv2 = parseLevel(['a.<..']);
  assert.equal(move(lv2, initialState(lv2), R).pos[0], 1);
});

test('풀이 탐색: 가장 짧은 풀이를 찾는다', () => {
  const lv = parseLevel([
    'a...',
    '.#..',
    '...A',
  ]);
  const r = solve(lv, initialState(lv));
  assert.equal(r.path.length, 2);
  assert.ok(isWon(lv, runPath(lv, r.path)));
});

test('풀이 탐색: 풀 수 없으면 null', () => {
  const lv = parseLevel(['a#A']);
  const r = solve(lv, initialState(lv));
  assert.equal(r.path, null);
  assert.equal(r.capped, false);
});

test('기록: 구멍에 들어간 시점과 멈춘 이유', () => {
  const lv = parseLevel(['ab..A', '.....']);
  const rec = {};
  move(lv, initialState(lv), R, rec);
  assert.equal(rec.ends[0], null);
  assert.equal(rec.rests[1].why, 'wall');
  assert.equal(rec.rests[0].why, 'mover');
  const rec2 = {};
  const s = tilt(lv, initialState(lv), D);
  move(lv, s, R, rec2);
  assert.ok(rec2.tracks[0].length > 0);
});

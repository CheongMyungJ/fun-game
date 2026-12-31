// 지도 위의 이름과 그림: 겹치면 비켜서되, 제자리에서 멀어지거나 지도 밖으로 나가지 않는다
import test from 'node:test';
import assert from 'node:assert/strict';
import { spread } from '../../client/src/ui/mapfit.js';

const over = (list, d) => { let s = 0; for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const a = list[i], b = list[j], x = (a.w + b.w) / 2 - Math.abs(a.x + d[i][0] - b.x - d[j][0]), y = (a.h + b.h) / 2 - Math.abs(a.y + d[i][1] - b.y - d[j][1]); if (x > 0.2 && y > 0.2) s += x * y; } return s; };

test('겹치지 않으면 움직이지 않는다', () => {
  assert.deepEqual(spread([{ x: 50, y: 50, w: 20, h: 10, free: 30 }, { x: 90, y: 50, w: 20, h: 10, free: 30 }], 200, 200), [[0, 0], [0, 0]]);
});
test('붙박이는 그대로 두고 다른 것이 비켜선다. 같은 자리에 겹친 그림도 갈라진다', () => {
  const list = [{ x: 100, y: 100, w: 40, h: 16, free: 0 }, { x: 102, y: 104, w: 50, h: 22, free: 34 }, { x: 160, y: 60, w: 20, h: 20, free: 15 }, { x: 160, y: 60, w: 20, h: 20, free: 15 }], d = spread(list, 300, 300);
  assert.deepEqual(d[0], [0, 0]); assert.equal(over(list, d), 0);
});
test('아무리 붐벼도 정해진 만큼만 물러나고 지도 안에 남는다', () => {
  const list = Array.from({ length: 30 }, (_, i) => ({ x: 40 + (i * 37) % 60, y: 5 + (i * 23) % 50, w: 44, h: 20, free: i % 5 ? 34 : 0 })), d = spread(list, 160, 160);
  const none = list.map(() => [0, 0]); assert.ok(over(list, d) < over(list, none) * 0.8);
  d.forEach(([x, y], i) => { if (!list[i].free) return assert.deepEqual([x, y], [0, 0]); const p = [list[i].x + x, list[i].y + y]; assert.ok(p[0] >= 21.9 && p[0] <= 138.1 && p[1] >= 9.9 && p[1] <= 150.1, `${i}: ${p}`); });
});

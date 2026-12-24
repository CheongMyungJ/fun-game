// 자동사냥이 예고된 공격을 받아넘기는 법: 약하면 맞고, 아프면 걸어서 비켜서고, 늦었을 때만 구른다
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { return n(s.startsWith('@shared/') ? new URL('../../shared/' + s.slice(8), ${JSON.stringify(import.meta.url)}).href : s, c); }`));
const { autoShy, stepsInto, inShape, wayOut, SHY } = await import('../../client/src/shy.js');

const me = (hp = 1) => ({ hp: 1000 * hp, mhp: 1000, def: 0, lv: 10 }), LATE = 0.41;
// f: 최대 체력의 얼마나 다치나
const ring = (f, left, o = {}) => ({ shape: { shape: 'circle', rad: 3 }, x: 0, z: 0, r: 0, until: left, cut: f, ...o });
const c = (dangers, o = {}) => ({ dangers, x: 0, z: 1.5, clock: 0, me: me(), late: LATE, since: 99, roll: true, sta: 100, cost: 30, speed: 6.5, ...o });

test('약한 공격은 맞으면서 싸운다', () => {
  for (const f of [0.02, 0.04, 0.055]) for (const left of [0.3, 0.5, 0.7, 1.2]) assert.equal(autoShy(c([ring(f, left)])), null, `${f} ${left}`);
  assert.equal(autoShy(c([ring(0.3, 0.6)], { x: 9 })), null, '자리 밖');
  assert.equal(autoShy(c([ring(0.3, 0.6, { h: 1 })], { light: 1 })), null, '같은 빛은 스며든다');
});
test('아픈 공격은 걸어 나갈 틈이 있으면 걷고, 늦었을 때만 구른다', () => {
  assert.equal(autoShy(c([ring(0.3, 1.3)])), null, '아직 넉넉하다');
  const w = autoShy(c([ring(0.3, 0.7)])); assert.ok(w.walk !== undefined); assert.ok(Math.abs(Math.sin(w.walk)) < 0.4 && Math.cos(w.walk) > 0.9, '가까운 쪽으로');
  const r = autoShy(c([ring(0.3, 0.55)], { z: 0 })); assert.ok(r.roll !== undefined);
  assert.equal(inShape(ring(0.3, 1), Math.sin(r.roll) * 4.6, Math.cos(r.roll) * 4.6), false, '구른 끝은 바깥');
  assert.equal(autoShy(c([ring(0.3, 0.2)], { z: 0 })), null, '이미 늦었다: 간파는 손의 몫');
});
test('구른 지 얼마 안 됐거나 기력이 없거나 꺼 두었으면 구르지 않는다. 쓰러질 공격이면 곧 다시 구른다', () => {
  for (const o of [{ since: 3 }, { sta: 10 }, { roll: false }]) assert.equal(autoShy(c([ring(0.3, 0.55)], { z: 0, ...o }))?.roll, undefined, JSON.stringify(o));
  assert.ok(autoShy(c([ring(0.3, 0.55)], { z: 0, since: SHY.dire + 0.1, me: me(0.2) })).roll !== undefined);
  // 하나씩은 약해도 한꺼번에 맞으면 아프다
  const pack = (n) => Array.from({ length: n }, () => ring(0.07, 0.55));
  assert.equal(autoShy(c(pack(1), { z: 0 }))?.roll, undefined); assert.equal(autoShy(c(pack(3), { z: 0 }))?.roll, undefined); assert.ok(autoShy(c(pack(4), { z: 0 })).roll !== undefined);
  assert.ok(autoShy(c(pack(2), { z: 0, me: me(0.4) })).roll !== undefined, '체력이 적으면 더 조심한다'); assert.ok(autoShy(c([ring(0.07, 0.55)], { z: 0, me: me(0.2) })).roll !== undefined); assert.equal(autoShy(c(pack(4), { z: 0, since: 3 }))?.roll, undefined);
});
test('조금 아픈 공격은 걸어서만 비켜서고(우두머리는 더 조심), 비켜선 자리에서 다시 들어가지 않는다', () => {
  assert.ok(autoShy(c([ring(0.12, 0.6)])).walk !== undefined); assert.equal(autoShy(c([ring(0.09, 0.6)])), null);
  assert.ok(autoShy(c([ring(0.09, 0.6)], { me: me(0.6) })).walk !== undefined, '다쳤으면 더 조심한다'); assert.ok(autoShy(c([ring(0.055, 0.6, { strong: true })])).walk !== undefined);
  // 걸어서 빠져나가기에 늦었으면 비켜 걷느라 헛되이 멈추지 않고 때린다. 하던 동작이 길어도 마찬가지다
  assert.equal(autoShy(c([ring(0.12, 0.3)])), null); assert.equal(autoShy(c([ring(0.12, 0.6)], { busy: 0.5 })), null); assert.equal(autoShy(c([ring(0.12, 0.6)], { lag: 0.2 })), null);
  assert.equal(autoShy(c([ring(0.12, 0.45, { strong: true })], { z: 0 }))?.roll, undefined, '그 정도로는 구르지 않는다');
  const q = c([ring(0.2, 0.5)], { z: 3.8 }); assert.equal(stepsInto(q, 0, -1), true); assert.equal(stepsInto(q, 0, 1), false); assert.equal(stepsInto(c([ring(0.05, 0.5)], { z: 3.8 }), 0, -1), false);
});
test('빠져나갈 길: 어느 모양에서든 바깥에 닿는다', () => {
  for (const shape of [{ shape: 'arc', range: 4, angle: 120 }, { shape: 'rect', len: 8, wid: 3 }, { shape: 'ring', rad: 9, inner: 3 }, { shape: 'circle', rad: 5 }]) for (let i = 0; i < 60; i++) {
    const g = { shape, x: 0, z: 0, r: i / 9, until: 1, cut: 0.3 }, x = Math.sin(i) * 3.5, z = Math.cos(i * 1.7) * 3.5, w = wayOut([g], x, z);
    assert.ok(w, shape.shape); assert.ok(!inShape(g, x + Math.sin(w.r) * w.d, z + Math.cos(w.r) * w.d)); assert.ok(w.d < 7);
  }
});

// 카메라: 장면이나 낚시가 끝나면 보던 높이로 돌아온다
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { PerspectiveCamera } from 'three';

register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, n) => n(s.startsWith('@shared/') ? ${JSON.stringify(new URL('../../shared/', import.meta.url).href)} + s.slice(8) : s, c);`));
const { FollowCamera } = await import('../../client/src/engine/camera.js');

const make = () => { const c = new FollowCamera(new PerspectiveCamera(50, 2, 0.1, 900)); c.pitch = 0.38; return c; }, run = (c, sec) => { for (let t = 0; t < sec; t += 1 / 30) c.update(1 / 30, 0, 5, 200); };

test('자유 시점 장면이 땅바닥 높이로 끝나도 그 눈높이가 남지 않는다', () => {
  const c = make(); run(c, 0.5); c.free = { x: 0, y: 6, z: 200, yaw: 1, pitch: -0.05, dist: 4, fov: 40 }; run(c, 2); assert.ok(c.pitch < 0); c.free = null; run(c, 0.2); assert.ok(c.pitch >= 0.25, String(c.pitch));
});
test('잠깐 다른 곳을 보다가 돌아오면 보던 높이를 되찾고, 그사이 손으로 돌리면 그대로 둔다', () => {
  const c = make(); run(c, 0.5); const L = () => { c.look = { yaw: 1, pitch: 0.15, x: 2, z: 202, dist: 5 }; run(c, 3); assert.ok(Math.abs(c.pitch - 0.15) < 0.02); c.look = null; };
  L(); run(c, 3); assert.ok(Math.abs(c.pitch - 0.38) < 0.02, String(c.pitch));
  L(); c.rotate(0, 100); const p = c.pitch; run(c, 2); assert.equal(c.pitch, p);
});

// ---------------------------------------------------------------- 화면 따라 돌기
const { FOLLOW, followHand } = await import('../../client/src/engine/camera.js');
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const turn = (c, sec, how, to, held) => { for (let t = 0; t < sec; t += 1 / 30) { c.follow(1 / 30, how, typeof to === 'function' ? to(t, c) : to, held); c.update(1 / 30, 0, 5, 200); } };

test('저절로 걸을 때는 가는 쪽을 바라볼 때까지 돌고, 가만히 있으면 돌지 않는다', () => {
  const c = make(); c.yaw = 0; turn(c, 3, 'walk', 2.4); assert.ok(Math.abs(wrap(c.yaw - 2.4)) < 0.12, String(c.yaw));
  const y = c.yaw; turn(c, 1, '', 0); const z = c.yaw; turn(c, 2, '', 0); assert.equal(c.yaw, z); assert.ok(Math.abs(z - y) < 0.05);
});
test('막대: 옆으로 밀면 그쪽으로 꾸준히 돌고, 곧장 앞이나 뒤로 달리면 돌지 않는다', () => {
  assert.equal(followHand(0.2), 0); assert.ok(Math.abs(followHand(Math.PI)) < 1e-6); assert.ok(followHand(1.6) > 1 && followHand(-1.6) < -1);
  const c = make(); c.yaw = 0; turn(c, 3, 'hand', (t, k) => k.yaw + Math.PI / 2); assert.ok(c.yaw > 1.6 && c.yaw < FOLLOW.hand * 3, String(c.yaw));
  const d = make(); d.yaw = 0; turn(d, 3, 'hand', (t, k) => k.yaw + Math.PI); assert.ok(Math.abs(d.yaw) < 0.02);
});
test('싸울 때: 상대가 곁에 있으면 그대로, 등 뒤면 천천히 돌고, 이리저리 휘둘러도 흔들리지 않는다', () => {
  const c = make(); c.yaw = 0; turn(c, 4, 'fight', 0.5); assert.equal(c.yaw, 0);
  turn(c, 5, 'fight', 2.6); assert.ok(c.yaw > 1.6 && c.yaw < 2.6, String(c.yaw));
  const d = make(); d.yaw = 0; let far = 0; turn(d, 6, 'fight', (t, k) => { far = Math.max(far, Math.abs(k.yaw)); return Math.floor(t * 2) % 2 ? 1.6 : -1.6; }); assert.ok(far < 0.35, String(far));
});
test('손으로 돌리거나 화면을 쥐고 있으면 멈춘다', () => {
  const c = make(); c.yaw = 0; c.rotate(10, 0); const y = c.yaw; turn(c, 2, 'walk', 2); assert.equal(c.yaw, y);
  c.turnedAt = -1e9; turn(c, 1, 'walk', 2, true); assert.equal(c.yaw, y); c.turnedAt = -1e9; turn(c, 2, 'walk', 2); assert.ok(c.yaw > 1.5);
  const d = make(); d.yaw = 0; d.look = { yaw: 0, pitch: 0.3, x: 0, z: 200, dist: 5 }; turn(d, 1, 'walk', 2); assert.ok(Math.abs(d.yaw) < 1e-6);
});

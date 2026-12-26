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

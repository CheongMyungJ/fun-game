// 몬스터의 몸은 뒤에서(Web Worker) 빚어 보내고, 화면 쪽은 뼈와 재질만 다시 세운다(Builder.replay).
// 그때는 살이 비어 있어 살갗을 되묻는 코드가 멈출 수 있다. 모든 몬스터를 그 길로 세워 본다
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

const shared = new URL('../../shared/', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, n) => n(s.startsWith('@shared/') ? '${shared}' + s.slice(8) : s, c);`));
const THREE = await import('three');
const { MONSTERS } = await import('../../shared/monsters.js');
const { putMonster, createMonster } = await import('../../client/src/models/monster.js');

// 받은 모양 대신 쓰는 작은 상자
function box() {
  const g = new THREE.BoxGeometry(1, 1, 1), n = g.attributes.position.count;
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(n * 4), 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(n * 4).fill(0.25), 4));
  g.computeBoundingBox(); return g;
}

test('뒤에서 빚은 몸을 받아 세울 수 있다: 모든 몬스터', () => {
  const bad = [];
  for (const id of Object.keys(MONSTERS)) {
    if (MONSTERS[id].look?.arch === 'part') continue;
    putMonster(id, { shift: box, length: 1 });
    try {
      const m = createMonster(id); if (m.legs?.length === 2) for (const g of m.legs) assert.ok(m.bones[g.fi / 3] && Number.isFinite(g.ank), '발밑 그림자를 놓을 발');
      for (const [a, o] of [['windup', { attack: 0 }], ['strike', { attack: 0 }], ['roar', {}], ['hit', {}]]) { m.play?.(a, 0.4, o); m.update?.(0.1); m.update?.(0.1); }
      m.setMove?.(1); m.update?.(0.1); m.setDead?.(true); m.update?.(0.1);
    } catch (e) { bad.push(id + ': ' + String(e.stack || e).split('\n').slice(0, 3).join(' | ')); }
  }
  assert.deepEqual(bad, []);
});

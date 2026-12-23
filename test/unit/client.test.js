// 화면 쪽의 작은 규칙들: 기기에 적어 두는 자료
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

const shared = new URL('../../shared/', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, n) => n(s.startsWith('@shared/') ? '${shared}' + s.slice(8) : s, c);`));
globalThis.window ??= {};
const box = new Map();
globalThis.localStorage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, String(v)), removeItem: (k) => box.delete(k) };
const { loadMap, storeMap } = await import('../../client/src/state.js');

test('기기에 적은 묶음은 그대로 돌아오고, 상한 글이면 빈 묶음부터 시작한다', () => {
  assert.deepEqual(loadMap('없는것'), {});
  storeMap('버릇', { wolf: 2, fox: 1 });
  assert.deepEqual(loadMap('버릇'), { wolf: 2, fox: 1 });
  for (const bad of ['[object Object]', 'null', '3', '[1]', '{']) {
    box.set('버릇', bad);
    const m = loadMap('버릇'); m.fox = 1;
    assert.deepEqual(m, { fox: 1 }, bad);
  }
});

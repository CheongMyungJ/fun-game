// 텃밭: 심을 수 있는 작물은 모두, 싹부터 다 자랄 때까지 그릴 수 있어야 한다. 하나라도 못 그리면 그 캐릭터는 게임에 들어가지 못한다
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { CROPS } from '../../shared/home.js';

const shared = new URL('../../shared/', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, n) => n(s.startsWith('@shared/') ? '${shared}' + s.slice(8) : s, c);`));
const { PLANT, bedGeo } = await import('../../client/src/models/furniture.js');

test('작물마다 자란 모습이 있다', () => {
  assert.deepEqual(Object.keys(CROPS).filter((k) => !PLANT[k]), []);
  for (const k of Object.keys(CROPS)) for (const st of [0, 1, 2]) for (const wet of [false, true]) assert.ok(bedGeo(k, st, wet).main, `${k} ${st}`);
});

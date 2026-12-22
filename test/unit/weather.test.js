// 날씨: 때와 자리에서 바로 셈하며, 갬이 가장 잦고, 높은 북쪽에는 비 대신 눈이 온다
import test from 'node:test';
import assert from 'node:assert/strict';
import { frontAt, weatherAt, WEATHER, SPELL } from '../../shared/weather.js';
import { ALTAR, NETHER, TOWNS, ZONES } from '../../shared/world.js';
import { DUNGEONS } from '../../shared/dungeons.js';

test('하늘은 때에서 바로 정해지고 갬이 가장 잦으며 궂은 날이 길게 이어지지 않는다', () => {
  const n = { clear: 0, wet: 0, mist: 0 }, T = 1.8e12;
  let run = 0, was = null;
  for (let i = 0; i < 20000; i++) {
    const t = T + i * SPELL * 1000, f = frontAt(t);
    assert.deepEqual(f, frontAt(t));
    assert.ok(f.v >= 0.6 && f.v <= 1 && f.at <= t);
    n[f.id]++;
    run = f.id === was ? run + 1 : 1; was = f.id;
    if (f.id !== 'clear') assert.ok(run <= 4, `${f.id} 가 ${run} 마디 이어졌다`);
  }
  assert.ok(n.clear > 9000 && n.clear < 12500 && n.wet > 3500 && n.mist > 2500, JSON.stringify(n));
});

test('땅마다 다르게 내린다', () => {
  const wet = { id: 'wet', v: 1 }, mist = { id: 'mist', v: 1 }, clear = { id: 'clear', v: 1 };
  const [beomgol, naru, sanchae] = TOWNS, z = Object.fromEntries(ZONES.map((o) => [o.id, o]));
  for (const o of [beomgol, naru, z.pine, z.marsh, z.bamboo]) assert.equal(weatherAt(wet, o.x, o.z).k, 'rain', o.name);
  for (const o of [sanchae, z.maple, z.hill, z.ruins]) assert.equal(weatherAt(wet, o.x, o.z).k, 'snow', o.name);
  for (const o of [ALTAR, NETHER, ...Object.values(DUNGEONS)]) for (const f of [wet, mist]) assert.equal(weatherAt(f, o.x, o.z).k, 'clear', o.name);
  assert.ok(weatherAt(mist, z.marsh.x, z.marsh.z).v > weatherAt(mist, beomgol.x, beomgol.z).v);
  assert.equal(weatherAt(clear, 0, 0).k, 'clear'); assert.equal(weatherAt(null, 0, 0).k, 'clear');
  for (const w of Object.values(WEATHER)) assert.ok(w.name && w.text && w.sight > 0.5 && w.sight <= 1 && w.bite > 0.4);
});

// 옷 물들이기: 부호와 값, 침선장에서 물들이기, 옷에 물이 드는 자리
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { ITEMS } from '../../shared/items.js';
import { NPC_BY_ID } from '../../shared/world.js';
import { DYES, DYE_SLOTS, DYE_GOLD, cleanDye, setDye, dyeOf, dyeCost } from '../../shared/dye.js';
import { lookString, parseLook, sanitizeDress, newDress } from '../../shared/looks.js';
import { Sim } from '../sim.js';

const shared = new URL('../../shared/', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, n) => n(s.startsWith('@shared/') ? '${shared}' + s.slice(8) : s, c);`));
const ctx2d = () => new Proxy({}, { get: (t, k) => (k in t ? t[k] : /^create.*Gradient$/.test(String(k)) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 10 }) : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document ??= { createElement: () => { const c = { width: 1, height: 1, style: {} }; const g = ctx2d(); g.canvas = c; c.getContext = () => g; return c; } };
globalThis.window ??= globalThis;
const { createCharacter } = await import('../../client/src/models/character.js');
const LEVELS = { weapon: { id: 'w_sword_1' } };

test('물감: 이름과 빛깔이 겹치지 않고, 재료는 있는 물건이다', () => {
  const all = DYES.slice(1);
  assert.ok(all.length >= 28 && DYES.length <= 36, '한 글자로 적을 수 있는 만큼');
  assert.equal(new Set(all.map((d) => d.name)).size, all.length); assert.equal(new Set(all.map((d) => d.col)).size, all.length);
  for (const d of all) { assert.ok(DYE_GOLD[d.rank] > 0 && d.from, d.name); if (d.mat) assert.ok(ITEMS[d.mat[0]] && d.mat[1] > 0, d.name); assert.equal(!!d.mat, d.rank > 0, d.name); }
});

test('부호: 부위마다 바탕과 장식을 적고, 망가진 부호는 본디 빛깔로 읽는다', () => {
  let c = '';
  DYE_SLOTS.forEach((s, i) => [0, 1].forEach((p) => { c = setDye(c, s, p, 1 + i * 2 + p); }));
  assert.equal(c, '12345678');
  DYE_SLOTS.forEach((s, i) => [0, 1].forEach((p) => assert.equal(dyeOf(c, s, p), 1 + i * 2 + p)));
  for (const bad of ['', '1', '123456789', '0'.repeat(8), null, {}, 5]) assert.equal(cleanDye(bad), '');
  assert.equal(cleanDye('z1.A0000'), '01000000');
  assert.equal(setDye('10000000', 'head', 0, 0), '', '다 빼면 빈 글');
  const free = dyeCost(c, ''); assert.equal(free.gold, 0); assert.deepEqual(free.mats, {});
  const one = dyeCost('', setDye('', 'body', 0, 9)); assert.equal(one.gold, DYE_GOLD[1]); assert.deepEqual(one.mats, { pepper: 5 });
  assert.equal(dyeCost(c, c).gold, 0);
});

test('모습 글: 물들인 빛깔이 붙고, 예전 글도 그대로 읽힌다', () => {
  const d = newDress(), old = lookString(LEVELS, d, '');
  assert.equal(parseLook(old).dye, ''); assert.equal(old, '1......');
  d.dye = '00390000';
  const l = parseLook(lookString(LEVELS, d, '')); assert.equal(l.dye, '00390000'); assert.equal(l.fc, ''); assert.equal(l.weapon, '1');
  assert.equal(sanitizeDress({ dye: '00390000' }, {}, 'mage').dye, '00390000'); assert.equal(sanitizeDress({ dye: ['x'] }, {}, 'mage').dye, '');
});

test('침선장: 바꾼 자리만큼 값을 치르고, 모자라거나 멀면 들지 않는다', () => {
  const s = new Sim(), a = s.join('swordsman', 30), b = s.join('mage', 30), t = NPC_BY_ID.tailor_beomgol;
  const go = (p) => { p.x = t.x + 1; p.z = t.z; }, want = setDye(setDye('', 'body', 0, 9), 'body', 1, 3), n0 = () => a.inv.filter((i) => i?.id === 'pepper').reduce((q, i) => q + (i.n || 1), 0);
  a.gold = 5000; a.inv.fill(null); go(b);
  s.send(a, { t: 'dye', npc: t.id, dye: want }); assert.equal(a.dress.dye, '', '멀리서는 안 된다');
  go(a);
  s.send(a, { t: 'dye', npc: t.id, dye: want }); assert.equal(a.dress.dye, '', '재료가 없다'); assert.equal(a.gold, 5000);
  a.inv[0] = { id: 'pepper', n: 7 };
  for (const dye of [5, null, 'zzzzzzzz', '', { length: 8 }]) s.send(a, { t: 'dye', npc: t.id, dye }); assert.equal(a.gold, 5000);
  s.send(a, { t: 'dye', npc: 'smith_beomgol', dye: want }); assert.equal(a.dress.dye, '');
  s.send(a, { t: 'dye', npc: t.id, dye: want });
  assert.equal(a.dress.dye, want); assert.equal(a.gold, 5000 - DYE_GOLD[1] - DYE_GOLD[0]); assert.equal(n0(), 2);
  assert.equal(parseLook(a.look).dye, want, '남에게 보이는 모습에도 든다'); assert.equal(s.got(a, 'dress').at(-1).dress.dye, want);
  const g = a.gold; s.send(a, { t: 'dye', npc: t.id, dye: want }); assert.equal(a.gold, g, '같은 빛깔은 다시 받지 않는다');
  s.send(a, { t: 'dye', npc: t.id, dye: '' }); assert.equal(a.dress.dye, ''); assert.equal(a.gold, g, '물을 빼는 것은 그냥');
});

test('옷에 드는 물: 고른 부위만 바뀌고 살결·머리카락·모양은 그대로다', () => {
  const G = (cls, look, dye) => { const m = createCharacter({ classId: cls, look: look + (dye ? '..' + dye : ''), seed: 7 }); let g = null; m.group.traverse((o) => { if (o.isSkinnedMesh && (!g || o.geometry.attributes.position.count > g.attributes.position.count)) g = o.geometry; }); return g; };
  for (const cls of ['swordsman', 'archer', 'mage', 'assassin', 'mudang']) for (const look of ['1......', '3.3..3..3.', '1.satgat..dopo.cape.kkotsin.']) {
    const a = G(cls, look, ''), n = a.attributes.position.count, was = Float32Array.from(a.attributes.color.array);
    let most = 0;
    for (const [slot, dye] of [['body', '00t00000'], ['feet', '000000t0']]) {
      const b = G(cls, look, dye), c = b.attributes.color.array;
      assert.equal(b.attributes.position.count, n, `${cls} ${look}: 모양은 그대로`);
      let ch = 0; for (let i = 0; i < n * 3; i += 3) if (Math.abs(c[i] - was[i]) + Math.abs(c[i + 1] - was[i + 1]) + Math.abs(c[i + 2] - was[i + 2]) > 0.02) ch++;
      assert.ok(ch > 20 && ch < n * 0.75, `${cls} ${look} ${slot}: ${ch}/${n}`); most = Math.max(most, ch);
    }
    assert.ok(most > n * 0.04);
  }
});

// 생김새: 부호가 되읽히고, 틀린 부호는 걸러지며, 고른 대로 모델이 만들어지는가
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { FACE_PARTS, FACE_GROUPS, defaultFace, encodeFace, parseFace, cleanFace, randomFace } from '../../shared/face.js';
import { CLASS_IDS } from '../../shared/classes.js';
import { lookString, parseLook, newDress } from '../../shared/looks.js';
import { newCharacterData, savedLook } from '../../server/game/player.js';

const shared = new URL('../../shared/', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, n) => n(s.startsWith('@shared/') ? '${shared}' + s.slice(8) : s, c);`));
const ctx2d = () => new Proxy({}, { get: (t, k) => (k in t ? t[k] : /^create.*Gradient$/.test(String(k)) ? () => ({ addColorStop() {} }) : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document ??= { createElement: () => { const c = { width: 1, height: 1, style: {} }; c.getContext = () => ctx2d(); return c; }, createElementNS: () => ({ style: {} }) };
globalThis.window ??= globalThis;
const { createCharacter, sameBody } = await import('../../client/src/models/character.js');
const { SWATCH, TALL, HEIGHT_CM, applyFace } = await import('../../client/src/models/custom.js');

test('생김새 부호: 직업의 첫 값과 아무 값이나 그대로 되읽힌다', () => {
  for (const cls of CLASS_IDS) for (let s = 0; s < 4; s++) { const f = defaultFace(cls, s); assert.deepEqual(parseFace(encodeFace(f)), f); assert.equal(f.skin, s); }
  for (let i = 0; i < 200; i++) { const f = randomFace({ sex: i % 2 }); assert.equal(f.sex, i % 2); assert.deepEqual(parseFace(encodeFace(f)), f); if (f.sex) assert.equal(f.beard, 0); }
  assert.ok(FACE_PARTS.every((p) => p.opts.length > 1 && p.opts.length <= 36 && FACE_GROUPS.some(([g]) => g === p.group)));
  assert.equal(new Set(FACE_PARTS.map((p) => p.id)).size, FACE_PARTS.length);
});

test('생김새 부호: 틀린 것은 빈 글, 짧은 옛 부호는 0번으로 채운다', () => {
  for (const bad of [null, undefined, 7, {}, '', 'z', '2', '0 3', '<b>', '0'.repeat(FACE_PARTS.length + 1), '0.3']) assert.equal(cleanFace(bad), '', String(bad));
  assert.equal(cleanFace('13'), '13' + '0'.repeat(FACE_PARTS.length - 2));
});

test('모습 글 끝에 붙어 함께 전해진다. 고르지 않은 사람은 예전 글 그대로', () => {
  const eq = { weapon: { id: 'w_bow_3' }, head: null, body: null, feet: null, acc: null }, code = encodeFace(defaultFace('archer'));
  assert.equal(lookString(eq, newDress()), '3......');
  assert.equal(lookString(eq, newDress(), code), '3.......' + code);
  assert.equal(parseLook('3.......' + code).fc, code);
  assert.equal(parseLook('3.......zz<').fc, '');
  assert.equal(savedLook(JSON.stringify(newCharacterData('mage', code)), 'mage').split('.').pop(), code);
  assert.equal(newCharacterData('mage', '../x').face, '');
});

test('고른 대로 만들어진다: 색의 수, 키, 성별, 같은 몸 나눠 쓰기', () => {
  for (const p of FACE_PARTS) if (SWATCH[p.id]) assert.equal(SWATCH[p.id].length, p.opts.length, p.id);
  const n = FACE_PARTS.find((p) => p.id === 'tall').opts.length;
  assert.ok(TALL.length === n && HEIGHT_CM.every((h) => h.length === n && h.every((v, i) => !i || v > h[i - 1])));
  for (const p of FACE_PARTS) for (let i = 0; i < p.opts.length; i++) for (const sex of [0, 1]) {
    const s = applyFace({}, { ...defaultFace('mage'), sex, [p.id]: i });
    assert.ok(s.skin && s.eye && s.hair && s.hair2 && s.hairStyle && s.bangs && s.face.style, `${p.id} ${i}`);
    assert.ok(Object.values(s.bodyK).every(Number.isFinite) && Object.values(s.face).every((v) => v !== undefined));
  }
  const look = (o) => '1.......' + encodeFace({ ...defaultFace('swordsman'), ...o });
  const a = createCharacter({ classId: 'swordsman', look: look({ tall: 0 }) }), b = createCharacter({ classId: 'swordsman', look: look({ tall: 6 }) }), c = createCharacter({ classId: 'swordsman', look: look({ sex: 1 }) });
  assert.ok(b.stature > a.stature * 1.15, '키가 다르다');
  assert.equal(a.body, b.body, '키만 다르면 같은 몸을 나눠 쓴다');
  assert.ok(!sameBody(a, look({ tall: 6 })) && sameBody(b, look({ tall: 6 })) && c.body !== b.body);
  for (const m of [a, b, c]) m.dispose();
});

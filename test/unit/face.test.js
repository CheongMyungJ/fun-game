// 생김새: 부호가 되읽히고, 틀린 부호는 걸러지며, 고른 대로 모델이 만들어지는가
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { FACE_PARTS, FACE_GROUPS, FACE_LEN, FACE_LEN0, STEPS, FINE, POS, PRESETS, DECALS, amount, refine, kindred, usePreset, withKin, defaultFace, encodeFace, parseFace, cleanFace, randomFace } from '../../shared/face.js';
import { CLASS_IDS } from '../../shared/classes.js';
import { lookString, parseLook, newDress } from '../../shared/looks.js';
import { newCharacterData, savedLook } from '../../server/game/player.js';

const shared = new URL('../../shared/', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, n) => n(s.startsWith('@shared/') ? '${shared}' + s.slice(8) : s, c);`));
const ctx2d = () => new Proxy({}, { get: (t, k) => (k in t ? t[k] : /^create.*Gradient$/.test(String(k)) ? () => ({ addColorStop() {} }) : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document ??= { createElement: () => { const c = { width: 1, height: 1, style: {} }; c.getContext = () => ctx2d(); return c; }, createElementNS: () => ({ style: {} }) };
globalThis.window ??= globalThis;
const { createCharacter, sameBody } = await import('../../client/src/models/character.js');
const { SWATCH, TALL, HEIGHT_CM, applyFace, hexOf, codeOf } = await import('../../client/src/models/custom.js');
const { DECAL_COUNT } = await import('../../client/src/models/decal.js');
const edge = (p) => (p.fine ? FINE : STEPS);

test('생김새 부호: 직업의 첫 값과 아무 값이나 그대로 되읽힌다', () => {
  for (const cls of CLASS_IDS) for (let s = 0; s < 4; s++) { const f = defaultFace(cls, s); assert.deepEqual(parseFace(encodeFace(f)), f); assert.equal(f.skin, s); }
  for (let i = 0; i < 200; i++) { const f = randomFace({ sex: i % 2 }); assert.equal(f.sex, i % 2); assert.deepEqual(parseFace(encodeFace(f)), f); if (f.sex) assert.equal(f.beard, 0); }
  assert.ok(FACE_PARTS.every((p) => (p.group === 'touch' || FACE_GROUPS.some(([g]) => g === p.group)) && (p.ends ? p.ends.length === 2 && !p.opts : p.col || p.pos || p.turn || (p.opts.length > 1 && p.opts.length <= 36))));
  const back = (id, v) => assert.equal(parseFace(encodeFace({ ...defaultFace('mage'), [id]: v }))[id], v, `${id} ${v}`);
  for (const p of FACE_PARTS) { if (p.ends) for (let v = -edge(p); v <= edge(p); v++) back(p.id, v); if (p.col) for (const v of ['', '001', 'zzz', 'a9k']) back(p.id, v); if (p.pos) for (const v of [-POS, -1, 0, 7, POS]) back(p.id, v); if (p.turn) for (const v of [0, 1, 35]) back(p.id, v); }
  assert.equal(new Set(FACE_PARTS.map((p) => p.id)).size, FACE_PARTS.length);
});

test('생김새 부호: 틀린 것은 빈 글, 짧은 옛 부호는 0번으로 채운다', () => {
  for (const bad of [null, undefined, 7, {}, '', 'z', '2', '0 3', '<b>', '0'.repeat(FACE_LEN + 1), '0.3']) assert.equal(cleanFace(bad), '', String(bad));
  assert.equal(cleanFace('13'), '13' + '0'.repeat(FACE_LEN0 - 2));
  // 조절 막대가 생기기 전의 열네 글자 부호: 고른 것은 그대로, 새 항목은 사람 핏줄에 가운데 값
  const old = parseFace('13102100121' + '221');
  assert.ok(old && old.sex === 1 && old.hairC === 1 && FACE_PARTS.slice(14).every((p) => old[p.id] === (p.col ? '' : 0)));
  // 항목이 모두 찬 부호에서 막대가 끝을 넘으면 틀린 것
  assert.equal(cleanFace('0'.repeat(FACE_LEN0 - 1) + (STEPS * 2 + 1).toString(36)), '');
  // 세밀한 항목이 생기기 전의 부호는 글자 하나 바뀌지 않고, 세밀한 항목은 뒤에 이어 적힌다
  const was = '1310210012' + '1221' + '0'.repeat(FACE_LEN0 - 14);
  assert.ok(cleanFace(was) === was && FACE_LEN0 === 34 && encodeFace({ ...parseFace(was), hrL: 3 }).startsWith(was) && encodeFace({ ...parseFace(was), hrL: 3 }).length > FACE_LEN0);
  assert.ok(FACE_LEN < 400);
});

test('세밀한 꾸미기: 옛 막대를 옮겨 적어도 모습이 같고, 닮은 얼굴은 얼굴과 눈만 조금 달라진다', () => {
  const f = { ...defaultFace('archer'), eyeS: 2, jaw: -4, lim: 3, wai: 1 }, g = refine(f);
  assert.ok(!g.eyeS && !g.jaw && !g.lim && g.amT && g.thT && g.cfT);
  for (const id of ['eyeS', 'jaw', 'wai']) assert.ok(Math.abs(amount(f, id) - amount(g, id)) < 0.05, id);
  for (let i = 0; i < 60; i++) { const k = kindred(g); assert.deepEqual(parseFace(encodeFace(k)), k); for (const p of FACE_PARTS) if (k[p.id] !== g[p.id]) assert.ok(p.fine && (p.group === 'face' || p.group === 'eye'), p.id); }
  // 마음대로 고른 색은 적은 그대로 되읽힌다
  for (const hex of ['#d02a3a', '#7fd4f0', '#ffffff', '#34302e']) { const a = hexOf(codeOf(hex)); assert.equal(codeOf(a), codeOf(hex)); for (const i of [1, 3, 5]) assert.ok(Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(hex.slice(i, i + 2), 16)) < 16, hex); }
  assert.ok(hexOf(codeOf('#000000')) && hexOf('') === null && DECALS.length === DECAL_COUNT);
});

test('추천 모습과 핏줄: 성별과 키는 그대로, 핏줄은 제 무늬를 얹되 따로 고른 문신은 지킨다', () => {
  for (const sex of [0, 1]) PRESETS.forEach((p, i) => { const f = usePreset({ ...defaultFace('mage'), sex, tall: 5 }, i); assert.ok(f.sex === sex && f.tall === 5 && (!sex || !f.beard)); assert.deepEqual(parseFace(encodeFace(f)), f, p.name); });
  assert.equal(new Set(PRESETS.map((p, i) => encodeFace(usePreset({ sex: 0, tall: 3 }, i)))).size, PRESETS.length);
  const f = defaultFace('archer'), fox = withKin(f, 2);
  assert.ok(fox.kin === 2 && fox.ink === 2 && withKin(fox, 4).ink === 4 && withKin(fox, 0).ink === 0);
  assert.equal(withKin({ ...f, ink: 5 }, 1).ink, 5);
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
  for (const p of FACE_PARTS) for (const i of p.ends ? [-edge(p), -1, 1, edge(p)] : p.col ? ['', 'a9k', 'zzz'] : p.pos ? [-POS, POS] : p.turn ? [0, 35] : p.opts.keys()) for (const sex of [0, 1]) {
    const s = applyFace({}, { ...defaultFace('mage'), sex, [p.id]: i });
    assert.ok(s.skin && s.eye && s.hair && s.hair2 && s.hairdo.back && s.hairdo.bang && s.imp && s.frame && s.face, `${p.id} ${i}`);
    assert.ok(Object.values(s.bodyK).every(Number.isFinite) && Object.values(s.face).every((v) => v !== undefined));
  }
  const look = (o) => '1.......' + encodeFace({ ...defaultFace('swordsman'), ...o });
  const a = createCharacter({ classId: 'swordsman', look: look({ tall: 0 }) }), b = createCharacter({ classId: 'swordsman', look: look({ tall: 6 }) }), c = createCharacter({ classId: 'swordsman', look: look({ sex: 1 }) });
  assert.ok(b.stature > a.stature * 1.15, '키가 다르다');
  assert.equal(a.body, b.body, '키만 다르면 같은 몸을 나눠 쓴다');
  assert.ok(!sameBody(a, look({ tall: 6 })) && sameBody(b, look({ tall: 6 })) && c.body !== b.body);
  // 핏줄, 문신, 짝눈, 물들인 머리, 막대는 저마다 다른 몸이 되고, 끝까지 밀어도 모델이 깨지지 않는다
  const all = (v) => Object.fromEntries(FACE_PARTS.filter((p) => p.ends).map((p) => [p.id, v * edge(p)]));
  const more = [{}, { kin: 1 }, { kin: 2 }, { kin: 3 }, { kin: 4 }, { ink: 5 }, { eye2: 3 }, { tip: 2 }, { jaw: 1 }, { hrL: 5 }, { d0k: 4 }, { mkS: 3 }, all(-1), { ...all(1), shape: 4 }].map((o) => createCharacter({ classId: 'swordsman', look: look(o) }));
  assert.equal(new Set(more.map((m) => m.body)).size, more.length);
  for (const m of more) { m.body.geometry.computeBoundingBox(); const { min, max } = m.body.geometry.boundingBox; assert.ok([...min, ...max].every((v) => Number.isFinite(v) && Math.abs(v) < 3)); }
  for (const m of [a, b, c, ...more]) m.dispose();
});

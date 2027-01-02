// 감정 표현과 사진: 목록과 몸짓이 맞는지, 서버가 둘레에 알리는지, 사진 자리에 설 수 있는지
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { EMOTES, EMOTE, POSES } from '../../shared/emotes.js';
import { walkable, areaAt } from '../../shared/world.js';
import { Sim } from '../sim.js';

const shared = new URL('../../shared/', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, n) => n(s.startsWith('@shared/') ? '${shared}' + s.slice(8) : s, c);`));
await (await import('../figure.js')).loadFigure();
const { createCharacter } = await import('../../client/src/models/character.js');
const { EXPRESSIONS } = await import('../../client/src/models/face.js');
const { PHOTO_SPOTS } = await import('../../client/src/photospots.js');
const { QUESTS } = await import('../../shared/quests.js');
const { drawFrame, FRAMES } = await import('../../client/src/photoframe.js');

test('감정 표현마다 몸짓과 표정이 있고, 화답하는 몸짓도 있다', () => {
  const m = createCharacter({ classId: 'mage' });
  assert.equal(new Set(EMOTES.map((e) => e.name)).size, EMOTES.length);
  for (const e of EMOTES) {
    assert.ok(e.dur >= 1.5 && e.dur <= 8, e.id);
    if (e.face) assert.ok(EXPRESSIONS.includes(e.face), `${e.id} 의 표정 ${e.face}`);
    if (e.npc) { assert.ok(e.npc[0] === 'nod' || EMOTE[e.npc[0]], `${e.id} 의 화답`); assert.ok(e.npc[1].length); }
    assert.ok(m.emote(e.id, 3.2), e.id); assert.equal(m.emoting, e.id);
    for (let i = 0; i < 40; i++) m.update(1 / 20);
    assert.ok(m.bones.every((b) => Number.isFinite(b.quaternion.x + b.position.y)), `${e.id} 자세가 깨지지 않는다`);
    if (e.loop) assert.equal(m.emoting, e.id, `${e.id} 은(는) 이어진다`);
    else { for (let i = 0; i < 20 * (e.dur - 1.9); i++) m.update(1 / 20); assert.equal(m.emoting, '', `${e.id} 은(는) 끝난다`); }
    m.stop();
  }
  m.emote('dance', 0); m.setMove(5); m.update(1 / 30); assert.equal(m.emoting, '', '걸으면 멈춘다');
});

test('서버: 둘레 사람에게 알리고, 이어지는 몸짓은 나중에 온 사람에게도 보인다', () => {
  const s = new Sim(), a = s.join('swordsman'), b = s.join('mage');
  s.run(0.5); b.out.length = 0;
  s.send(a, { t: 'emo', k: 'dance' });
  assert.deepEqual(s.got(b, 'emo').map((m) => [m.id, m.k]), [[a.id, 'dance']]);
  assert.equal(s.w.entityMsg(a).emo, 'dance');
  s.send(a, { t: 'emo', k: '' });
  assert.equal(s.w.entityMsg(a).emo, undefined);
  s.send(a, { t: 'emo', k: 'sit' }); a.x += 2;
  assert.equal(s.w.entityMsg(a).emo, undefined, '자리를 옮기면 이어지지 않는다');
  b.out.length = 0;
  for (const k of ['없음', '__proto__', 5, null, ['wave']]) s.send(a, { t: 'emo', k });
  assert.equal(s.got(b, 'emo').length, 0, '목록에 없는 것은 알리지 않는다');
  let n = 0; s.w.limiter = { hit: (k, max) => ++n > max };
  for (let i = 0; i < 40; i++) s.send(a, { t: 'emo', k: 'wave' });
  assert.ok(s.got(b, 'emo').length <= 16, '너무 잦으면 막는다');
  assert.ok(a.deeds.cnt.emote > 0);
});

test('사진 배경은 모두 설 수 있는 땅이고, 틀은 어떤 크기로도 그려진다', () => {
  assert.equal(new Set(PHOTO_SPOTS.map((p) => p.id)).size, PHOTO_SPOTS.length); assert.equal(new Set(PHOTO_SPOTS.map((p) => p.name)).size, PHOTO_SPOTS.length);
  for (const p of PHOTO_SPOTS) { assert.ok(walkable(p.x, p.z), `${p.name} 에 설 수 있다`); assert.ok(areaAt(p.x, p.z).name); }
  for (const [k] of FRAMES) for (const [w, h] of [[2400, 1100], [1080, 1920], [400, 400]]) drawFrame(document.createElement('canvas').getContext('2d'), w, h, k, { name: '가나다', place: '달못', date: '2026. 1. 2.' });
});

test('사진 임무가 바라는 자세는 모두 사진기에서 고를 수 있다', () => {
  const names = new Map([...POSES, ...EMOTES.map((e) => [e.id, e.name])]), want = QUESTS.flatMap((q) => q.obj.filter((o) => o.k === 'photo' && o.pose).map((o) => [q.id, o]));
  assert.ok(want.length >= 4);
  for (const [id, o] of want) assert.equal(names.get(o.pose), o.poseName, `${id} 의 ${o.poseName} 자세`);
});

test('브이 자세: 오른손만 브이 손으로 바뀌고, 그만두면 본디 손으로 돌아온다', () => {
  for (const classId of ['swordsman', 'archer', 'mage', 'assassin', 'mudang']) {
    const m = createCharacter({ classId }), big = (n) => m.bones[m.I[n]].scale.x > 0.5;
    m.play('p_v', 2); m.update(0.05);
    assert.ok(m.vee.visible && !big('handOR') && !big('handGR') && big('handOL'), classId);
    m.play('p_back', 2); assert.ok(!m.vee.visible && big('handOR'), classId);
    m.play('p_v', 2); m.stop(); assert.ok(!m.vee.visible && big('handOR') !== big('handGR'), classId); m.dispose();
  }
});

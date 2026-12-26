// 볼거리와 놀이: 자리, 찾기, 놀이마다의 셈, 하루 첫 선물, 세계가 함께 바꾸는 것
import test from 'node:test';
import assert from 'node:assert/strict';
import { SIGHTS, SIGHT_BY_ID, PLAY, PLAY_IDS, playSight, sightsOf, landDone, landFound, BOON, STARS_SAY, starOf, WISHES, WISH_KEEP, PYRE_COST, PYRE_NEED, CASTLE_FULL, CASTLE_TAPS, castleTall, KITE_SEC, KITE_MAX, kiteCap, BELL_N, BELL_ROUNDS, STAR_N, STAR_R, WIND_TO, cleanSg, playedToday } from '../../shared/sights.js';
import { walkable, landNo, npcHere, NPC_BY_ID, terrainHeight } from '../../shared/world.js';
import { insideSolid } from '../../shared/collision.js';
import { QUEST_BY_ID } from '../../shared/quests.js';
import { hasUiIcon } from '../../client/src/ui/icons.js';
import { starPlan } from '../../server/game/sights.js';
import { Sim } from '../sim.js';

const at = (k) => { const s = playSight(k); for (let r = 0; r < PLAY[k].reach; r += 0.7) for (let a = 0; a < 12; a++) { const x = s.x + Math.sin(a / 12 * 6.283) * r, z = s.z + Math.cos(a / 12 * 6.283) * r; if (walkable(x, z) && !insideSolid(x, z, 0.6)) return [x, z]; } return null; };
const go = (k, lv = 45, more) => { const s = new Sim(), p = s.join('mage', lv, at(k)); Object.assign(p, more); s.run(0.2); return { s, p, say: (o = {}) => s.send(p, { t: 'sight', a: k, ...o }), out: (f) => p.out.filter((m) => m.t === 'sight' && m.s === f) }; };

test('볼거리 서른둘: 땅마다 일곱 곳이 넘고, 저마다 설 자리와 글이 있다', () => {
  assert.equal(SIGHTS.length, 32); assert.equal(new Set(SIGHTS.map((s) => s.id)).size, 32); assert.equal(new Set(SIGHTS.map((s) => s.name)).size, 32);
  for (let l = 0; l < 4; l++) assert.ok(sightsOf(l).length >= 7, String(l));
  for (const s of SIGHTS) { let ok = false; for (let r = 0; r < s.r && !ok; r++) for (let a = 0; a < 16 && !ok; a++) { const x = s.x + Math.sin(a * 0.3927) * r, z = s.z + Math.cos(a * 0.3927) * r; ok = walkable(x, z) && !insideSolid(x, z, 0.5) && terrainHeight(x, z) > -0.4; } assert.ok(ok, s.id + ' ' + s.name); assert.ok(s.text.length > 20 && s.zone, s.id); }
  assert.equal(PLAY_IDS.length, 12);
  for (const k of PLAY_IDS) { assert.ok(playSight(k) && at(k), k); assert.ok(hasUiIcon(PLAY[k].icon), PLAY[k].icon); assert.ok(PLAY[k].line && PLAY[k].verb, k); }
  for (const t of WIND_TO) assert.ok(walkable(t.x, t.z) && !insideSolid(t.x, t.z, 0.6) && landNo(t.z) === 1, t.id);
});

test('가까이 가면 수첩에 적히고, 처음 한 번만 선물이 있다', () => {
  const s = new Sim(), a = SIGHT_BY_ID.a7, p = s.join('archer', 12, at('kite')); s.run(1.4);
  assert.deepEqual(p.sg.s, ['a7']); assert.equal(s.got(p, 'sight', (m) => m.s === 'found').length, 1); assert.equal(landFound(p.sg, 0), 1); assert.ok(!landDone(p.sg, 0));
  s.put(p, a.x + 60, a.z + 60); s.run(1.4); s.put(p, ...at('kite')); s.clear(p); s.run(1.4); assert.equal(s.got(p, 'sight', (m) => m.s === 'found').length, 0);
  assert.deepEqual(cleanSg({ s: ['a7', '없는 곳', 'a7'], b: { kite: 1e9 }, d: { kite: 'x' } }).s, ['a7']); assert.ok(cleanSg({ b: { kite: 1e9 } }).b.kite <= KITE_MAX);
});

test('연: 버틴 만큼만 인정하고, 하루 첫 판에만 선물을 준다', () => {
  const { s, p, say, out } = go('kite'); say({ k: 'go' }); assert.equal(p.play.k, 'kite'); s.run(10); const g0 = p.gold; say({ k: 'end', h: 9999 });
  const m = out('kite')[0]; assert.ok(m.h <= Math.round(kiteCap(10.6)) && m.h > 100, String(m.h)); assert.equal(m.top, 1); assert.ok(p.gold > g0); assert.ok(playedToday(p.sg, 'kite', s.w.now)); assert.equal(p.play, null);
  const g1 = p.gold; say({ k: 'go' }); s.run(5); say({ k: 'end', h: 60 }); assert.equal(p.gold, g1); assert.equal(out('kite')[1].top, 0); assert.equal(p.sg.b.kite, m.h);
  say({ k: 'end', h: 300 }); assert.equal(out('kite').length, 2, '하고 있지 않은 놀이의 끝은 듣지 않는다'); assert.ok(kiteCap(KITE_SEC) <= KITE_MAX);
});

test('모래성: 여럿이 쌓은 만큼 자라고, 너무 빨리 끝났다는 말은 믿지 않는다', () => {
  const { s, p, say } = go('castle'), c0 = s.w.sights.castle; say({ k: 'go' }); say({ k: 'end', n: CASTLE_TAPS }); assert.equal(s.w.sights.castle, c0);
  for (let i = 0; i < CASTLE_FULL / CASTLE_TAPS; i++) { say({ k: 'go' }); s.run(2.4); say({ k: 'end', n: CASTLE_TAPS }); }
  assert.equal(s.w.sights.castle, CASTLE_FULL); assert.equal(castleTall(CASTLE_FULL), 1); assert.ok(p.buffs.some((b) => b.name === BOON.castle.name)); s.w.sights.tide = s.w.now; s.run(1.2); assert.equal(s.w.sights.castle, 0, '밀물이 든다');
});

test('별종: 맞히면 길어지고, 틀리면 끝난다', () => {
  const { s, p, say, out } = go('bells'); say({ k: 'go' });
  for (let r = 0; r < BELL_ROUNDS; r++) { const q = out('bells').at(-1); assert.equal(q.k, 'seq'); assert.equal(q.seq.length, 3 + r); assert.ok(q.seq.every((v) => v >= 0 && v < BELL_N)); s.run(0.5); say({ k: 'ans', seq: q.seq }); }
  assert.deepEqual([out('bells').at(-1).k, out('bells').at(-1).r, p.sg.b.bells], ['end', BELL_ROUNDS, BELL_ROUNDS]);
  say({ k: 'go' }); const q = out('bells').at(-1).seq; say({ k: 'ans', seq: q.map((v) => (v + 1) % BELL_N) }); assert.deepEqual([out('bells').at(-1).k, out('bells').at(-1).r], ['end', 0]); assert.equal(p.play, null);
});

test('별똥별: 뛰어서 닿을 자리에 떨어지고, 그 자리에 있어야 받는다', () => {
  for (let i = 0; i < 20; i++) { const l = starPlan(); assert.equal(l.length, STAR_N); for (let k = 0; k < l.length; k++) { assert.ok(walkable(l[k][0], l[k][1]), 'walk'); if (k) assert.ok(Math.hypot(l[k][0] - l[k - 1][0], l[k][1] - l[k - 1][1]) < 14.5 && l[k][2] > l[k - 1][2]); } }
  const { s, p, say, out } = go('stars'); say({ k: 'go' }); const list = out('stars')[0].list, t0 = s.w.now;
  s.run(32, () => { const i = list.findIndex((o) => t0 + o[2] > s.w.now); if (i >= 0 && i % 2 === 0) s.put(p, list[i][0], list[i][1]); else if (i >= 0) s.put(p, list[i][0] + STAR_R + 1.6, list[i][1]); });
  const end = out('stars').find((m) => m.k === 'end'); assert.ok(end, '끝난다'); assert.ok(end.got >= 5 && end.got <= 8, String(end.got)); assert.equal(p.play, null); assert.ok(playedToday(p.sg, 'stars', s.w.now));
});

test('바람 타기: 날아가는 동안 멈추지 않고, 고른 곳에 내린다', () => {
  const { s, p, say, out } = go('wind', 34); say({ to: '없는 곳' }); assert.equal(p.play, null); const t = WIND_TO[2]; say({ to: t.id }); assert.equal(out('wind')[0].dur, t.dur); assert.ok(p.pullUntil > s.w.now);
  s.send(p, { t: 'mv', x: p.x + 2, z: p.z, r: 0, m: 1 }); say({ k: 'quit' }); assert.equal(p.play.k, 'wind'); s.run(t.dur + 0.4); assert.ok(Math.hypot(p.x - t.x, p.z - t.z) < 3, `${p.x} ${p.z}`); assert.equal(p.play, null);
});

test('달집·등대·소원·별점: 세계가 함께 바뀌고 기운이 깃든다', () => {
  const a = go('pyre'); a.say(); assert.equal(a.s.w.sights.pyre, 0, '수수가 있어야 한다'); a.p.inv[5] = { id: 'susu', n: PYRE_COST * PYRE_NEED };
  for (let i = 0; i < PYRE_NEED; i++) { a.say(); a.s.run(6.4); } assert.ok(a.s.w.sights.fire > a.s.w.now); assert.equal(a.s.w.sights.pyre, 0); a.s.run(1.2); assert.ok(a.p.buffs.some((b) => b.name === BOON.pyre.name)); assert.equal(a.p.inv.reduce((n, i) => n + (i?.id === 'susu' ? i.n : 0), 0), 0);
  const b = go('wish'); for (let i = 0; i < WISHES.length + 8; i++) { b.say({ i: i % WISHES.length }); b.s.run(21); } assert.equal(b.s.w.sights.wish.length, Math.min(WISH_KEEP, WISHES.length + 8)); b.say({ i: 99 }); b.say({ i: 1.5 }); assert.ok(b.s.w.sights.wish.every((w) => WISHES[w.i]));
  const c = go('dial'); c.say(); c.s.run(1); c.say(); assert.deepEqual(c.out('dial').map((m) => m.first), [1, 0]); assert.ok(c.p.buffs.some((o) => STARS_SAY.some((q) => q.name === o.name))); assert.ok(new Set(Array.from({ length: 60 }, (_, i) => starOf('2027-01-01', i))).size === STARS_SAY.length);
});

test('물범에게는 전설의 물고기를 주지 않고, 가장 값싼 것부터 준다', () => {
  const { s, p, say, out } = go('seal'); for (let i = 0; i < p.inv.length; i++) p.inv[i] = null; say(); assert.equal(out('seal').length, 0); p.inv[2] = { id: 'gold_carp', n: 1 }; p.inv[3] = { id: 'crucian', n: 2 }; say(); assert.equal(out('seal')[0]?.f, 'crucian'); s.run(6); assert.ok(p.inv.some((i) => i?.id === 'gold_carp'));
});

test('멀어지거나 싸움이 붙으면 놀이가 끝나고, 볼거리 임무는 자리와 놀이로 채워진다', () => {
  const { s, p, say } = go('kite'); say({ k: 'go' }); s.put(p, p.x + 60, p.z + 10); s.run(1.2); assert.equal(p.play, null);
  assert.equal(QUEST_BY_ID.p7.lv > 0, true); const kim = NPC_BY_ID.salt_kim, dad = NPC_BY_ID.salt_dad; assert.ok(npcHere(kim, []) && !npcHere(dad, [])); assert.ok(!npcHere(kim, ['p3', 'p7']) && npcHere(dad, ['p7'])); assert.ok(npcHere(kim, ['p7']), '받을 일이 남았으면 떠나지 않는다');
});

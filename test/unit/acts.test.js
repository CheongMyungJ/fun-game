// 놀이로 푸는 임무: 자료가 맞는지, 자리에서 시작해 제때 끝나는지, 고른 것이 남는지
import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTS, CASES, DEBATES, DISHES, PAPERS, STROKES, PICTURES, STAGES, FORKS, RECALLS, SAYS, drawable, actMin, actEnd } from '../../shared/acts.js';
import { QUESTS, QUEST_BY_ID, objectiveLabel } from '../../shared/quests.js';
import { MONSTERS } from '../../shared/monsters.js';
import { ITEMS } from '../../shared/items.js';
import { EMOTE } from '../../shared/emotes.js';
import { NPC_BY_ID, walkable, groundHeight } from '../../shared/world.js';
import { insideSolid } from '../../shared/collision.js';
import { Sim } from '../sim.js';

const TABLE = { case: CASES, debate: DEBATES, mend: PICTURES, taste: DISHES, paper: PAPERS, fork: FORKS, stage: STAGES, recall: RECALLS };
const all = QUESTS.flatMap((q) => q.obj.filter((o) => o.type === 'act').map((o) => [q, o]));
const open = (x, z) => walkable(x, z) && !insideSolid(x, z, 0.5) && groundHeight(x, z) > 0.1;
const pawns = (s) => [...s.w.pawns.values()].filter((e) => e.act && !e.gone);
function begin(s, p, id, i) { const q = QUEST_BY_ID[id]; p.q.active[id] = q.obj.map((o, k) => (k < i ? o.n : 0)); s.put(p, ...q.obj[i].at); s.run(2); return q.obj[i]; }
function touch(s, p) { const e = pawns(s)[0]; assert.ok(e, '자리에 선 것이 있다'); s.put(p, e.x + 1.3, e.z); p.mv = 0; s.run(0.3); s.send(p, { t: 'touch', id: e.id }); s.run(0.3); return e; }

test('놀이 임무의 자료: 종류·내용·이름표·설 자리', () => {
  assert.ok(all.length >= 65, '놀이 목표 ' + all.length);
  const used = new Set();
  for (const [q, o] of all) {
    assert.ok(ACTS[o.k], q.id); used.add(o.k); assert.ok(objectiveLabel(o), q.id); assert.equal(o.n, 1, q.id);
    if (TABLE[o.k]) { assert.ok(TABLE[o.k][o.id], `${q.id} ${o.k} ${o.id}`); used.add(o.k + ':' + o.id); }
    if (o.who?.mon) assert.ok(MONSTERS[o.who.mon], q.id); if (o.beast && o.beast !== 'hen') assert.ok(MONSTERS[o.beast], q.id);
    for (const id of o.ids || []) assert.ok(STROKES[id], q.id);
    for (const [x, z] of [o.at, ...(o.to ? [o.to] : []), ...(o.pen ? [o.pen] : []), ...(o.spots || []), ...(o.path || []), ...(o.pts || [])]) assert.ok(open(x, z), `${q.id} ${o.k} (${x}, ${z})`);
    if (o.spots) assert.ok(o.spots.length > o.kids.length + 1, q.id);
    if (o.k === 'recall') assert.equal(o.pts.length, RECALLS[o.id].say.length, q.id);
    if (o.k === 'listen' && o.say) assert.equal(o.say.length, o.pts.length, q.id);
    if (o.k === 'fork') { assert.ok(q.alt, q.id); assert.equal(q.alt.length, FORKS[o.id].opts.length, q.id); }
    assert.ok(actMin(o) < 40 || o.k === 'race' || o.k === 'carry');
  }
  // 만들어 둔 이야기는 빠짐없이 쓰인다
  for (const [k, T] of Object.entries(TABLE)) for (const id of Object.keys(T)) assert.ok(used.has(k + ':' + id), `쓰이지 않은 ${k} ${id}`);
  for (const k of Object.keys(ACTS)) assert.ok(used.has(k), k);
});

test('놀이 내용: 추리의 답, 입씨름의 갈래, 재료, 한붓, 몸짓', () => {
  for (const [id, c] of Object.entries(CASES)) { assert.equal(c.who.length, 3, id); for (const w of c.who) assert.equal(w.length, 3 + c.ask.length, id); assert.ok(c.who[c.ans] && c.why && c.no.length === 3, id); c.no.forEach((t, i) => assert.equal(!t, i === c.ans, id)); assert.ok(c.left >= 4 && c.left < 9, id); }
  for (const [id, d] of Object.entries(DEBATES)) { assert.ok(d.L.length >= 7, id); for (const [k, a, b] of d.L) assert.ok(SAYS[k] && a && b, id); for (const k of [0, 1, 2]) assert.ok(d.L.some((l) => l[0] === k), id); }
  for (const [id, d] of Object.entries(DISHES)) { assert.equal(d.ing.length, 6, id); assert.equal(new Set(d.ans).size, 3, id); for (const [, it] of d.ing) assert.ok(ITEMS[it], id + ' ' + it); }
  for (const [id, s] of Object.entries(STROKES)) assert.ok(drawable(s), id);
  for (const [id, s] of Object.entries(STAGES)) for (const [t, e] of s.L) assert.ok(t && EMOTE[e], id + ' ' + e);
});

test('비둘기와 갈림길: 끝말이 고른 수만큼 있고 마칠 이가 있다', () => {
  const birds = QUESTS.filter((q) => q.bird); assert.ok(birds.length >= 5);
  for (const q of birds) { assert.ok(NPC_BY_ID[q.turnIn]); for (const t of [q.done, ...(q.alt || [])]) assert.match(t, /^「[^]*」$/, q.id); }
});

test('되풀이가 줄었다: 이야기 임무에서 몬스터 처치와 모으기만 있는 것은 드물다', () => {
  const plain = (q) => q.obj.length && q.obj.every((o) => ['kill', 'collect'].includes(o.type)), side = QUESTS.filter((q) => !q.rep);
  assert.ok(side.filter(plain).length <= side.length * 0.1, side.filter(plain).map((q) => q.id).join(' '));
  const kinds = new Set(side.flatMap((q) => q.obj.map((o) => (o.type === 'act' ? o.k : o.type)))); assert.ok(kinds.size >= 45, String(kinds.size));
  // 이어지는 큰 이야기에서 똑같은 짜임이 두 번 잇따르지 않는다
  const sig = (q) => q.obj.map((o) => (o.type === 'act' ? o.k : o.type)).join('+'), main = QUESTS.filter((q) => /^m\d+$/.test(q.id));
  for (let i = 1; i < main.length; i++) if (sig(main[i])) assert.notEqual(sig(main[i]), sig(main[i - 1]), main[i].id);
});

test('말을 걸면 놀이가 열리고, 너무 빨리 끝내거나 멀리서 끝내면 받지 않는다', () => {
  const s = new Sim({ empty: true }), p = s.join('swordsman', 12, [0, 200]), o = begin(s, p, 'u7', 0);
  touch(s, p); assert.ok(p.act); assert.equal(s.got(p, 'act').at(-1).s, 'go');
  s.send(p, { t: 'act', a: 'end' }); assert.equal(p.q.active.u7[0], 0, '눈 깜짝할 새에 끝낼 수는 없다'); assert.equal(p.act, null);
  touch(s, p); s.run(actMin(o) + 1); s.put(p, o.at[0] + 40, o.at[1]); s.send(p, { t: 'act', a: 'end' }); assert.equal(p.q.active.u7[0], 0, '멀리서는 끝나지 않는다');
  touch(s, p); s.run(actMin(o) + 1); s.send(p, { t: 'act', a: 'end' }); assert.equal(p.q.active.u7[0], 1); assert.equal(p.act, null);
  assert.deepEqual(s.errors, []);
});

test('나르는 놀이는 닿은 자리에서, 되풀이해도 한 번만 센다. 하는 동안에는 다치지 않는다', () => {
  const s = new Sim({ empty: true }), p = s.join('mage', 14, [0, 200]), o = begin(s, p, 'r4', 0);
  touch(s, p); s.run(actMin(o) + 1); assert.ok(p.graceUntil > s.w.now); s.send(p, { t: 'act', a: 'end' }); assert.equal(p.q.active.r4[0], 0, '아직 옮기지 않았다');
  touch(s, p); s.run(actMin(o) + 1); s.put(p, ...actEnd(o)); s.run(0.2); s.send(p, { t: 'act', a: 'end' }); assert.equal(p.q.active.r4[0], 1); s.send(p, { t: 'act', a: 'end' }); assert.equal(p.q.active.r4[0], 1);
  assert.deepEqual(s.errors, []);
});

test('소리를 끝까지 따라가면 그 자리에서 마쳐진다', () => {
  for (const [q, o] of all.filter(([, x]) => x.k === 'listen')) {
    const s = new Sim({ empty: true }), i = q.obj.indexOf(o), p = s.join('swordsman', 40, [0, 200]); begin(s, p, q.id, i);
    touch(s, p); assert.ok(p.act, q.id); s.run(actMin(o) + 1); s.put(p, ...o.pts.at(-1)); s.run(0.3); s.send(p, { t: 'act', a: 'end' });
    assert.equal(p.q.active[q.id][i], 1, q.id); assert.deepEqual(s.errors, []);
  }
});

test('갈림길: 고른 것이 남고, 비둘기로 어디서나 마친다', () => {
  const s = new Sim({ empty: true }), p = s.join('archer', 12, [0, 200]); begin(s, p, 'u10', 0); touch(s, p); s.run(4);
  s.send(p, { t: 'act', a: 'end', v: 9 }); assert.equal(p.q.active.u10[0], 0, '없는 것은 고를 수 없다');
  if (!p.act) touch(s, p); s.run(4); s.send(p, { t: 'act', a: 'end', v: 1 }); assert.equal(p.q.active.u10[0], 1); assert.equal(p.q.way.u10, 1);
  s.put(p, 90, 180); s.send(p, { t: 'qTurnIn', id: 'u10' }); assert.ok(p.q.done.includes('u10')); assert.deepEqual(s.errors, []);
});

test('사진: 그 자리 가까이에서 찍은 것만 받는다', () => {
  const s = new Sim({ empty: true }), p = s.join('assassin', 12, [0, 200]); p.q.active.u6 = [0, 0, 0]; s.run(1);
  s.send(p, { t: 'act', a: 'photo', id: 'u6' }); assert.deepEqual(p.q.active.u6, [0, 0, 0]);
  s.put(p, ...QUEST_BY_ID.u6.obj[0].at); s.run(1); s.send(p, { t: 'act', a: 'photo', id: 'u6' }); assert.deepEqual(p.q.active.u6, [1, 0, 0]); assert.deepEqual(s.errors, []);
});

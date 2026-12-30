// 동료의 이야기: 마당 열기와 닫기, 고른 말, 들판의 일, 저장, 새 옷
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../sim.js';
import { TALES, CHAPTER, TALE_QUESTS, cleanTale, taleAt, taleDone, taleEnd, nextTale, taleQuest, wornLook, looksOf, AFTER } from '../../shared/matestory.js';
import { MATES, MATE_IDS, BOND_AT } from '../../shared/mates.js';
import { QUESTS, QUEST_BY_ID, SCENE_TYPES, RIDDLES, objectiveLabel } from '../../shared/quests.js';
import { MONSTERS, ELITES } from '../../shared/monsters.js';
import { NPC_BY_ID, walkable, inTown } from '../../shared/world.js';
import { ITEMS } from '../../shared/items.js';
import { insideSolid } from '../../shared/collision.js';
import { plotDist } from '../../shared/plot.js';
import { parseLook } from '../../shared/looks.js';
import { cleanDye } from '../../shared/dye.js';
import { killMonster } from '../../server/game/monsters.js';
import { sanitizeMates, joinMate, setBond, speak } from '../../server/game/mates.js';
import { pruneTales, setTale } from '../../server/game/tale.js';

const START = { sol: [-140, 130], bawu: [150, -30], yeoul: [150, 178], geumeum: [-50, 188], ari: [-120, 262] };
const friend = (s, id, lv = 30, at = START[id], bond = BOND_AT[3]) => { const p = s.join('swordsman', lv, at); joinMate(s.w, p, id); setBond(s.w, p, id, bond); s.run(0.3); return p; };
const tireless = (s, p) => { p.stats.mhp = 1e6; p.hp = 1e6; };
const say = (s, p, m) => s.send(p, { t: 'tale', ...m });
const mate = (p, id) => p.band.find((e) => e.mate === id);

test('이야기 자료: 자리마다 걸어갈 수 있고, 두 갈래의 보상이 같다', () => {
  assert.equal(TALE_QUESTS.length, 30); assert.deepEqual(Object.keys(TALES), MATE_IDS);
  for (const q of TALE_QUESTS) {
    assert.equal(QUEST_BY_ID[q.id], q); assert.ok(!QUESTS.includes(q)); assert.ok(q.progress && q.name && CHAPTER[q.tale]);
    const ok = (x, z, w) => assert.ok(walkable(x, z) && !insideSolid(x, z, 0.4) && plotDist(x, z) > 2, `${q.id} ${w} (${x},${z})`);
    for (const o of q.obj) {
      assert.ok(SCENE_TYPES.has(o.type) && objectiveLabel(o), q.id);
      if (o.pts) { assert.equal(o.pts.length, o.n, q.id); for (const [x, z] of o.pts) { ok(x, z, o.type); assert.ok(!inTown(x, z), q.id); } }
      if (o.say) assert.equal(o.say.length, o.n, q.id);
      if (o.at) ok(...o.at, o.type);
      if (o.path) for (let i = 1; i < o.path.length; i++) { const [a, b] = o.path[i - 1], [c, d] = o.path[i], n = Math.ceil(Math.hypot(c - a, d - b)); for (let k = 0; k <= n; k++) ok(a + (c - a) * k / n, b + (d - b) * k / n, 'path'); }
      for (const f of o.foes || []) assert.ok(MONSTERS[f.find((v) => typeof v === 'string')], q.id);
      if (o.type === 'slay') assert.ok(MONSTERS[o.m] && ELITES[o.elite], q.id);
      if (o.type === 'steal') assert.ok(MONSTERS[o.foe], q.id);
      if (o.type === 'courier') assert.ok(NPC_BY_ID[o.to] && MONSTERS[o.foe[0]], q.id);
      if (o.who?.mon) assert.ok(MONSTERS[o.who.mon], q.id);
    }
  }
  for (const id of MATE_IDS) {
    const L = TALES[id].ch; assert.equal(L.length, 3);
    L.forEach((c, i) => { assert.equal(c.id, id + (i + 1)); assert.equal(c.rank, i + 2); assert.ok(i === 0 || c.lv > L[i - 1].lv); for (const [k] of c.reward.items) assert.ok(ITEMS[k], k); assert.ok(c.sum.a && c.sum.b); });
    assert.equal(L[2].end, 1);
    for (const e of ['a', 'b']) {
      assert.ok(AFTER[id][e].length >= 3);
      const lk = parseLook(wornLook(id, { xp: 0, tale: 'a-a-a' + e })); assert.ok(cleanDye(lk.dye), id + e); assert.equal(lk.dye, cleanDye(lk.dye));
    }
    assert.notEqual(wornLook(id, { xp: 0, tale: 'a-a-aa' }), wornLook(id, { xp: 0, tale: 'a-a-ab' }));
  }
});

test('저장된 이야기를 바로잡는다', () => {
  assert.equal(cleanTale('a-b-ab'), 'a-b-ab'); assert.equal(cleanTale('a-b'), 'a-'); assert.equal(cleanTale('x-'), ''); assert.equal(cleanTale(3), ''); assert.equal(cleanTale('a-a-a-a-a-'), 'a-a-a-');
  const m = sanitizeMates({ own: { sol: { xp: 5, tale: 'a-<b>', w: 9 }, bawu: { xp: 5, tale: 'a-a-ab', w: 3 } }, on: ['sol'] });
  assert.equal(m.own.sol.tale, 'a-'); assert.equal(m.own.sol.w, undefined); assert.equal(m.own.bawu.tale, 'a-a-ab'); assert.equal(m.own.bawu.w, 3);
  const q = { active: { sol1a: [0], sol2b: [1, 0], bawu3a: [0, 0], yeoul1a: [0], m1: [0] } };
  pruneTales(q, m); assert.deepEqual(Object.keys(q.active), ['sol2b', 'm1']);
  assert.equal(taleQuest('sol', q.active), 'sol2b'); assert.equal(taleQuest('bawu', q.active), null);
});

test('마당 열기: 정과 레벨이 차고 동료가 곁에 있을 때만', () => {
  const s = new Sim(), p = friend(s, 'sol', 7, START.sol, 10);
  say(s, p, { a: 'start', m: 'sol', w: 'a' }); assert.deepEqual(p.q.active, {}, '정이 모자란다');
  setBond(s.w, p, 'sol', BOND_AT[1]); say(s, p, { a: 'start', m: 'sol', w: 'a' }); assert.deepEqual(p.q.active, {}, '레벨이 모자란다');
  assert.equal(nextTale('sol', p.mates.own.sol, 7).why, 'lv'); p.lv = 8; assert.equal(nextTale('sol', p.mates.own.sol, 8).why, '');
  for (const bad of [{ m: 'sol', w: 'c' }, { m: 'bawu', w: 'a' }, { m: '__proto__', w: 'a' }, { m: 7, w: 'a' }, { m: 'constructor', w: 'a' }]) say(s, p, { a: 'start', ...bad });
  say(s, p, { a: 'end', m: 'sol' }); assert.deepEqual(p.q.active, {});
  s.send(p, { t: 'mateGo', id: 'sol', slot: -1 }); s.run(0.3); say(s, p, { a: 'start', m: 'sol', w: 'a' }); assert.deepEqual(p.q.active, {}, '곁에 없다');
  s.send(p, { t: 'mateGo', id: 'sol', slot: 0 }); s.run(0.3); say(s, p, { a: 'start', m: 'sol', w: 'a' }); assert.deepEqual(p.q.active, { sol1a: [0] });
  say(s, p, { a: 'start', m: 'sol', w: 'b' }); assert.deepEqual(Object.keys(p.q.active), ['sol1a'], '한 마당은 하나만');
  say(s, p, { a: 'end', m: 'sol' }); assert.ok(p.q.active.sol1a, '아직 할 일이 남았다');
  // 포기하고 다른 말을 고를 수 있다
  s.send(p, { t: 'qAbandon', id: 'sol1a' }); assert.deepEqual(p.q.active, {}); say(s, p, { a: 'start', m: 'sol', w: 'b' }); assert.deepEqual(Object.keys(p.q.active), ['sol1b']);
  // 마을 사람에게서는 받거나 마칠 수 없다
  s.send(p, { t: 'qAbandon', id: 'sol1b' }); s.send(p, { t: 'qAccept', id: 'sol1a' }); assert.deepEqual(p.q.active, {});
  say(s, p, { a: 'start', m: 'sol', w: 'a' }); p.q.active.sol1a = [4]; s.send(p, { t: 'qTurnIn', id: 'sol1a' }); assert.ok(p.q.active.sol1a);
  assert.deepEqual(s.errors, []);
});

test('마당 닫기: 상과 정을 얻고, 셋째 마당을 마치면 고른 결말의 옷을 입는다', () => {
  const s = new Sim(), p = friend(s, 'bawu', 24), m = p.mates.own.bawu, gold = p.gold, bond = m.xp;
  say(s, p, { a: 'start', m: 'bawu', w: 'b' }); p.q.active.bawu1b = [3]; say(s, p, { a: 'end', m: 'bawu', e: 'a' });
  assert.equal(m.tale, 'b-'); assert.equal(p.gold - gold, 400); assert.equal(m.xp - bond, 60); assert.deepEqual(p.q.active, {}); assert.deepEqual(p.q.done, []);
  assert.equal(s.got(p, 'taleEnd')[0].c, 'bawu1'); assert.equal(p.deeds.cnt.tale, 1);
  say(s, p, { a: 'end', m: 'bawu' }); assert.equal(m.tale, 'b-', '두 번 받을 수 없다');
  say(s, p, { a: 'start', m: 'bawu', w: 'a' }); p.q.active.bawu2a = [1]; say(s, p, { a: 'end', m: 'bawu' }); assert.equal(m.tale, 'b-a-');
  say(s, p, { a: 'start', m: 'bawu', w: 'a' }); p.q.active.bawu3a = [3, 1];
  say(s, p, { a: 'end', m: 'bawu' }); assert.equal(m.tale, 'b-a-', '결말을 고르지 않으면 닫히지 않는다');
  const before = mate(p, 'bawu').look;
  say(s, p, { a: 'end', m: 'bawu', e: 'b' }); assert.equal(m.tale, 'b-a-ab'); assert.ok(taleDone(m)); assert.equal(taleEnd(m), 'b'); assert.equal(nextTale('bawu', m, 40), null);
  assert.notEqual(mate(p, 'bawu').look, before); assert.equal(mate(p, 'bawu').look, wornLook('bawu', m)); assert.equal(looksOf('bawu', m), 3);
  s.send(p, { t: 'mateWear', id: 'bawu', w: 1 }); assert.equal(mate(p, 'bawu').look, MATES.bawu.look[0]);
  s.send(p, { t: 'mateWear', id: 'bawu', w: 2 }); assert.equal(mate(p, 'bawu').look, MATES.bawu.look[1]);
  s.send(p, { t: 'mateWear', id: 'bawu', w: 4 }); s.send(p, { t: 'mateWear', id: '__proto__', w: 1 }); assert.equal(m.w, 2);
  assert.equal(taleAt(sanitizeMates(JSON.parse(JSON.stringify(p.mates))).own.bawu), 3);
  assert.deepEqual(s.errors, []);
});

test('가방이 가득 차면 마당이 닫히지 않고 그대로 남는다', () => {
  const s = new Sim(), p = friend(s, 'sol', 20);
  say(s, p, { a: 'start', m: 'sol', w: 'a' }); p.q.active.sol1a = [4];
  p.inv = p.inv.map(() => ({ id: 'w_sword_2', n: 1, r: 1 })); if (!ITEMS.w_sword_2) p.inv = p.inv.map(() => ({ id: Object.values(ITEMS).find((i) => i.type === 'equip').id, n: 1, r: 1 }));
  say(s, p, { a: 'end', m: 'sol' }); assert.ok(p.q.active.sol1a); assert.ok(!p.mates.own.sol.tale);
  p.inv[0] = null; say(s, p, { a: 'end', m: 'sol' }); assert.equal(p.mates.own.sol.tale, 'a-'); assert.deepEqual(s.errors, []);
});

test('이야기를 마친 동료는 그 뒤의 말을 한다', () => {
  const s = new Sim(), p = friend(s, 'yeoul', 30); setTale(s.w, p, 'yeoul', 'a-a-ab'); s.run(0.2);
  const e = mate(p, 'yeoul'), said = new Set(); assert.equal(e.look, wornLook('yeoul', p.mates.own.yeoul));
  s.run(1); for (let i = 0; i < 60; i++) speak(s.w, e, 'idle', true); for (const m of s.got(p, 'mateSay')) said.add(m.txt); assert.ok(AFTER.yeoul.b.some((t) => said.has(t))); assert.ok(!AFTER.yeoul.a.some((t) => said.has(t))); assert.deepEqual(s.errors, []);
});

// ---------------------------------------------------------------- 서른 갈래를 모두 들판에서 해 본다
const sc = (s, p, id) => s.w.scenes.get(p.id + ':' + id);
const things = (s) => [...s.w.pawns.values()].filter((e) => e.kind === 'o' && e.usable !== false && !e.gone && e.use && [...s.w.scenes.values()].some((c) => c.props.has(e)));       // 곁에 우연히 나타난 풀벌레 채 같은 것은 빼고 임무의 것만
const slayAll = (s, p) => { for (const m of [...s.w.monsters.values()]) if (!m.dead && Math.hypot(m.x - p.x, m.z - p.z) < 40) killMonster(s.w, m, p); };
const touch = (s, p, e) => { s.put(p, e.x + 1.3, e.z); p.mv = 0; s.send(p, { t: 'touch', id: e.id }); s.run(3, () => !p.gather); };
function run(s, p, id) {
  const q = QUEST_BY_ID[id];
  q.obj.forEach((o, i) => {
    const done = () => !p.q.active[id] || p.q.active[id][i] >= o.n, [x, z] = o.at || o.path?.[0] || o.pts[0];
    s.put(p, x + 2, z + 1); s.run(1.6);
    if (o.type === 'track' || o.type === 'steal') for (let k = 0; k < o.n * 3 && !done(); k++) { const [e] = things(s); if (!e) { const a = o.pts[p.q.active[id][i]]; s.put(p, a[0] + 2, a[1]); s.run(1.2); continue; } touch(s, p, e); slayAll(s, p); }
    else if (o.type === 'slay') s.run(12, () => { const m = [...s.w.monsters.values()].find((x) => x.sc); if (m) killMonster(s.w, m, p); return done(); });
    else if (o.type === 'escort') s.run(150, () => { const c = sc(s, p, id); if (c?.e) { s.put(p, c.e.x + 2, c.e.z); for (const m of [...c.mons]) if (!m.dead) killMonster(s.w, m, p); } return done(); });
    else if (o.type === 'tail') s.run(150, () => { const c = sc(s, p, id); if (c?.e && !c.wait) { if (c.eye === 0) { const a = Math.atan2(p.x - c.e.x, p.z - c.e.z); if (Math.hypot(p.x - c.e.x, p.z - c.e.z) > 14) s.put(p, c.e.x + Math.sin(a) * 13, c.e.z + Math.cos(a) * 13); p.mv = 1; } else p.mv = 0; } return done(); });
    else if (o.type === 'riddle') for (let k = 0; k < 12 && !done(); k++) {
      const a = o.pts[p.q.active[id][i]]; s.put(p, a[0] + 1.4, a[1]); s.run(1); const [e] = things(s); if (!e) continue; touch(s, p, e);
      const ask = s.got(p, 'sc', (m) => m.s === 'ask').at(-1); assert.equal(ask.w, o.who); s.send(p, { t: 'riddle', i: ask.a.indexOf(RIDDLES.find((r) => r[0] === ask.q)[1]) }); s.run(0.3); }
    else if (o.type === 'defend') s.run(140, () => { const c = sc(s, p, id); if (c && !c.until && !c.wait) { const [e] = things(s); if (e) touch(s, p, e); } if (c) for (const m of [...c.mons]) if (!m.dead) killMonster(s.w, m, p); return done(); });
    else if (o.type === 'courier') { const [e] = things(s); assert.ok(e, id); touch(s, p, e); assert.ok(p.carry, id); const n = NPC_BY_ID[o.to]; s.put(p, n.x + 2.4, n.z + 1.6); s.run(0.6, done); }
    assert.ok(done(), `${id} ${o.type} ${JSON.stringify(p.q.active[id])}`);
  });
}
for (const id of MATE_IDS) for (const w of ['a', 'b']) test(`${MATES[id].name}의 이야기 ${w}: 처음부터 끝까지`, () => {
  const s = new Sim(), p = friend(s, id, 33); tireless(s, p);
  for (const c of TALES[id].ch) {
    say(s, p, { a: 'start', m: id, w }); assert.ok(p.q.active[c.id + w], c.id + w);
    run(s, p, c.id + w); s.run(8, () => !p.carry && mate(p, id) && !mate(p, id).dead && Math.hypot(mate(p, id).x - p.x, mate(p, id).z - p.z) < 12); tireless(s, p);
    say(s, p, { a: 'end', m: id, e: w }); assert.equal(taleAt(p.mates.own[id]), c.lv ? TALES[id].ch.indexOf(c) + 1 : 0, c.id);
  }
  assert.equal(taleEnd(p.mates.own[id]), w); assert.deepEqual(s.errors, []);
});

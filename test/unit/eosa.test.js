// 암행어사: 사건 짓기, 묻고 살피기, 지목, 출두한 밤의 싸움, 판결과 보상, 저장
import test from 'node:test';
import assert from 'node:assert/strict';
import { EO, TALES8, FOLK, ATTR_IDS, SPOTS_P, SPOTS_T, PRIZES, makeCase, reveal, judge, gradeOf, weekCases, eosaWeekNo, caseSeed, siteAt, cleanEosa, newEosa, eosaPay, raidOf, eosaLeft, RANKS, rankOf } from '../../shared/eosa.js';
import { walkable, groundHeight, SPAWNS, NPCS, STRUCTURE_LIST, landNo, inTown } from '../../shared/world.js';
import { insideSolid } from '../../shared/collision.js';
import { ITEMS } from '../../shared/items.js';
import { QUEST_BY_ID } from '../../shared/quests.js';
import { killMonster } from '../../server/game/monsters.js';
import { Sim } from '../sim.js';

test('사건: 흔적 넷이 가리키는 사람은 하나, 거짓말은 흔적과 어긋난다', () => {
  for (const t of TALES8) for (let s = 0; s < 120; s++) {
    const C = makeCase(t.id, caseSeed('2026-12-28', s, s % 3)), T = t.tr.map((x) => x.a), it = C.who[C.c].a;
    assert.deepEqual(C.who.map((_, i) => i).filter((i) => T.every((a) => C.who[i].a[a] === it[a])), [C.c]);
    for (const a of T) { const n = C.who.filter((w) => w.a[a] === it[a]).length; assert.ok(n >= 2 && n <= 3, '흔적 하나로는 끝나지 않는다'); }
    assert.equal(new Set(C.who.map((w) => w.id)).size, 5); assert.equal(new Set([C.c, ...C.pair, C.shy, C.lone]).size, 5);
    C.saw.forEach((x, i) => { if (x.k === 'saw') assert.equal(x.v === it[x.a], i !== C.c, '범인만 거짓을 말한다'); });
    assert.ok(T.includes(C.saw[C.c].a)); assert.deepEqual(makeCase(t.id, caseSeed('2026-12-28', s, s % 3)), C, '같은 씨는 같은 사건');
  }
  assert.equal(FOLK.length, 12); assert.equal(new Set(TALES8.map((t) => t.id)).size, 8);
});

test('사건: 때 아홉 안에 별 셋으로 풀 수 있다', () => {
  for (const t of TALES8) for (let s = 0; s < 60; s++) {
    const C = makeCase(t.id, caseSeed('2027-01-04', s, 0)), got = [], ask = (k) => { got.push(k); return reveal(C, k); }; let left = [0, 1, 2, 3, 4];
    for (let i = 0; i < 4; i++) { const r = ask('t' + i); if (['shoe', 'cloth', 'tall'].includes(r.a)) left = left.filter((n) => C.who[n].a[r.a] === r.v); else left = left.map((n) => n); }
    const need = t.tr.map((x) => x.a).filter((a) => a === 'hand' || a === 'smell'); for (const n of [...left]) { if (left.length < 2) break; const h = ask('h' + n); if (need.some((a) => h[a] !== C.who[C.c].a[a])) left = left.filter((x) => x !== n); }
    assert.deepEqual(left, [C.c]); ask('s' + C.c); const lie = C.saw[C.c].a, key = 't' + t.tr.findIndex((x) => x.a === lie), r = judge(C, C.c, key, got);
    assert.equal(r.ev, 2); assert.equal(gradeOf(r, 0), 3); assert.ok(got.length <= EO.steps, `${got.length}번`);
  }
});

test('지목: 거짓말을 깨는 증거가 가장 세다', () => {
  const C = makeCase('jegi', 77), c = C.c, [i] = C.pair, o = (c + 1) % 5;
  assert.deepEqual(judge(C, c, 'a' + i, ['a' + i]), { right: true, ev: 0, how: '' }, '범인의 말을 듣지 않았으면 무엇이 거짓인지 모른다');
  assert.equal(judge(C, c, 'a' + i, ['a' + i, 'A' + c]).how, 'two'); assert.equal(judge(C, c, 'h' + o, ['h' + o]).ev, 0);
  assert.equal(gradeOf(judge(C, c, 'a' + i, ['a' + i, 'a' + c]), EO.wary), 2, '눈치를 채이면 별 하나를 잃는다'); assert.equal(gradeOf(judge(C, o, 't0', ['t0']), 0), 1);
  assert.equal(reveal(C, 'a' + C.shy).p, -1); assert.equal(reveal(C, 'A' + C.shy).own, 1); assert.equal(reveal(C, 'S' + c).nerv, 1); assert.ok(!('lie' in reveal(C, 's' + c)), '거짓인지는 알려 주지 않는다');
  assert.ok(raidOf(30, judge(C, c, 't0', ['t0']), EO.wary).n > raidOf(30, judge(C, c, 't0', ['t0']), 0).n);
});

test('주마다: 세 사건이 바뀌고 여덟 가지가 돌아온다', () => {
  const at = Date.parse('2026-12-31T00:00:00Z'), W = 7 * 86400000, seen = new Set(); assert.equal(eosaWeekNo(at), 0);
  for (let i = 0; i < 8; i++) { const w = weekCases(at + i * W); assert.equal(new Set(w).size, 3); w.forEach((x) => seen.add(x)); if (i) assert.notDeepEqual(w, weekCases(at + (i - 1) * W)); }
  assert.equal(seen.size, 8);
});

test('자리: 서 있을 수 있고, 사냥터와 마을 사람에게서 떨어져 있다', () => {
  for (const t of TALES8) {
    const [x, z] = t.at; assert.equal(landNo(z), 0); assert.ok(!inTown(x, z), t.id);
    for (const p of [...SPOTS_P, ...SPOTS_T]) { const [a, b] = siteAt(t, p); assert.ok(walkable(a, b) && groundHeight(a, b) > 0.8 && !insideSolid(a, b, 0.6), `${t.id} ${p}`); }
    for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.283, r = 12; assert.ok(walkable(x + Math.sin(a) * r, z + Math.cos(a) * r), `${t.id} 싸움터`); }
    for (const s of SPAWNS) assert.ok(Math.hypot(s.x - x, s.z - z) - (s.r || 0) > 22, `${t.id} ${s.m}`);
    for (const n of NPCS) assert.ok(Math.hypot(n.x - x, n.z - z) > 15, `${t.id} ${n.id}`); for (const s of STRUCTURE_LIST) assert.ok(Math.hypot(s.x - x, s.z - z) > 9, `${t.id} 집`);
    for (const o of TALES8) if (o !== t) assert.ok(Math.hypot(o.at[0] - x, o.at[1] - z) > 50, `${t.id} ${o.id}`);
  }
});

const setup = (lv = 20, k = 0) => {
  const s = new Sim(), p = s.join('swordsman', lv, [0, 200]); p.q.done.push(EO.quest); s.send(p, { t: 'eosa', a: 'start', k });
  const cur = p.eosa.cur, t = TALES8.find((x) => x.id === cur.t), C = makeCase(cur.t, cur.s); s.put(p, ...t.at); return { s, p, C, t };
};
const last = (s, p) => s.got(p, 'eosa', () => true).at(-1);

test('서버: 마패가 있어야 맡고, 자리에서만 묻고, 때가 다하면 멈춘다', () => {
  const s = new Sim(), q = s.join('mage', 20, [0, 200]); s.send(q, { t: 'eosa', a: 'start', k: 0 }); assert.equal(q.eosa.cur, null);
  const { s: S, p, C, t } = setup(); assert.ok(p.eosa.cur); assert.ok(!('c' in last(S, p).eosa.cur), '범인을 알려 주지 않는다'); assert.ok(!last(S, p).eosa.cur.who.some((w) => 'hand' in w.a || 'smell' in w.a), '물어야 아는 것');
  S.put(p, t.at[0] + 90, t.at[1]); S.send(p, { t: 'eosa', a: 'ask', q: 't0' }); assert.equal(p.eosa.cur.got.length, 0); S.put(p, ...t.at);
  S.send(p, { t: 'eosa', a: 'ask', q: 't0' }); S.send(p, { t: 'eosa', a: 'ask', q: 't0' }); S.send(p, { t: 'eosa', a: 'ask', q: 'x9' }); assert.deepEqual(p.eosa.cur.got, ['t0']); assert.equal(p.eosa.cur.left, EO.steps - 1);
  assert.deepEqual(last(S, p).eosa.cur.got, [reveal(C, 't0')]);
  for (const k of ['A0', 'A1', 'A2']) S.send(p, { t: 'eosa', a: 'ask', q: k }); assert.equal(p.eosa.cur.wary, 3); assert.equal(last(S, p).warn, 1);
  S.send(p, { t: 'eosa', a: 'ask', q: 'a0' }); assert.equal(p.eosa.cur.got.length, 4, '캐물은 것을 다시 묻지 않는다');
  for (const k of ['S0', 'S1']) S.send(p, { t: 'eosa', a: 'ask', q: k }); assert.equal(p.eosa.cur.left, 0); assert.equal(last(S, p).bolt, 1); S.send(p, { t: 'eosa', a: 'ask', q: 't1' }); assert.ok(!p.eosa.cur.got.includes('t1'));
  S.send(p, { t: 'eosa', a: 'start', k: 1 }); assert.equal(p.eosa.cur.k, 0); S.send(p, { t: 'eosa', a: 'drop' }); assert.equal(p.eosa.cur, null); S.send(p, { t: 'eosa', a: 'start', k: 0 }); assert.equal(p.eosa.cur.s, caseSeed(p.eosa.w, p.charId, 0), '다시 맡아도 같은 사건');
  assert.deepEqual(S.errors, []);
});

test('서버: 지목하고 출두해 이기면 판결하고 상을 받는다', () => {
  const { s, p, C } = setup(30), c = C.c, [i] = C.pair, gold = p.gold; p.q.active.eo1 = [0]; p.q.done.splice(p.q.done.indexOf('eo1'), 1);
  for (const k of ['a' + i, 'a' + c]) s.send(p, { t: 'eosa', a: 'ask', q: k });
  s.send(p, { t: 'eosa', a: 'name', i: c, key: 't0' }); assert.equal(p.eosa.cur.st, 'look', '얻지 않은 증거'); s.send(p, { t: 'eosa', a: 'raid' }); assert.equal(p.run, null);
  s.send(p, { t: 'eosa', a: 'name', i: c, key: 'a' + i }); assert.equal(p.eosa.cur.st, 'raid'); assert.equal(last(s, p).eosa.cur.c, c); s.send(p, { t: 'eosa', a: 'judge', w: 'a' }); assert.ok(p.eosa.cur, '싸움 전에는 판결할 수 없다');
  s.send(p, { t: 'eosa', a: 'raid' }); assert.ok(p.run?.eosa && p.grid); s.run(2); assert.equal(p.run.mons.size, raidOf(30, { right: true, ev: 2 }, 0).n + 1); assert.ok(p.run.boss.def.lv === 30);
  for (const m of [...p.run.mons]) killMonster(s.w, m, p); assert.equal(p.run.state, 'over');
  s.run(3); assert.equal(p.run, null); assert.equal(p.eosa.cur.st, 'judge'); assert.equal(last(s, p).ev, 'won');
  s.send(p, { t: 'eosa', a: 'judge', w: 'b' }); const m = last(s, p); assert.equal(m.ev, 'paid'); assert.equal(m.g, 3); assert.equal(m.prize, '패랭이'); assert.ok(p.inv.some((x) => x?.id === 'c_head_paeraengi')); assert.ok(p.gold > gold);
  assert.deepEqual(p.eosa.d, [3, 0, 0]); assert.equal(p.eosa.cur, null); assert.equal(p.q.active.eo1[0], 1); assert.equal(p.eosa.way[C.t.id], 'b');
  s.send(p, { t: 'eosa', a: 'start', k: 0 }); assert.equal(p.eosa.cur, null, '이미 푼 사건'); s.send(p, { t: 'eosa', a: 'start', k: 1 }); assert.ok(p.eosa.cur); assert.deepEqual(s.errors, []);
});

test('서버: 마을 어귀에서도 산적이 다가와 싸운다', () => {
  for (const t of TALES8) for (const at of [[0, 0], SPOTS_P[0], SPOTS_P[4]]) {
    const { s, p } = setup(20); Object.assign(p.eosa.cur, { t: t.id, s: 7, got: ['t0'], i: 0, ev: 't0', st: 'raid' }); s.put(p, ...t.at); s.send(p, { t: 'eosa', a: 'raid' }); assert.ok(p.run?.eosa, t.id); s.run(2);
    const [x, z] = siteAt(t, at), hp = (p.hp = p.stats.mhp); s.put(p, x, z); s.run(12, () => p.hp < hp); assert.ok(p.hp < hp, `${t.id} ${at}: 산적이 가만히 서 있다`); assert.deepEqual(s.errors, []);
  }
});

test('서버: 쓰러지거나 끊기면 다시 출두할 수 있다', () => {
  const { s, p } = setup(20); s.send(p, { t: 'eosa', a: 'ask', q: 't0' }); s.send(p, { t: 'eosa', a: 'name', i: 0, key: 't0' }); s.send(p, { t: 'eosa', a: 'raid' }); s.run(2); assert.ok(p.run);
  s.send(p, { t: 'trialLeave' }); s.run(0.2); assert.equal(p.run, null); assert.equal(p.eosa.cur.st, 'raid'); assert.equal(p.grid, null);
  s.run(5); s.send(p, { t: 'eosa', a: 'raid' }); assert.ok(p.run); s.w.removePlayer(p); assert.equal(s.w.runs.size, 0); assert.deepEqual(s.errors, []);
});

test('저장: 이상한 값은 버리고, 맡은 사건은 이어진다', () => {
  assert.deepEqual(cleanEosa(null), newEosa()); assert.deepEqual(cleanEosa({ w: 'x', d: [9, -1, 'a'], cur: { t: 'none' }, pt: -3, best: { jegi: 7 }, way: { jegi: 'c' }, pz: 99 }), newEosa());
  const cur = { w: '2026-12-28', k: 1, t: 'well', s: 123, st: 'look', left: 4, wary: 2, got: ['t0', 'A3'], i: -1, ev: '' }, o = cleanEosa({ w: '2026-12-28', d: [3, 0, 1], cur, pt: 4, n: 2, best: { jegi: 3 }, way: { jegi: 'a' }, pz: 1 });
  assert.deepEqual(o.cur, cur); assert.deepEqual(cleanEosa(JSON.parse(JSON.stringify(o))), o); assert.equal(cleanEosa({ cur: { ...cur, got: ['t0', 't0', 'zz', 5] } }).cur.got.length, 1); assert.equal(cleanEosa({ cur: { ...cur, st: 'judge' } }).cur.st, 'look');
  assert.equal(eosaLeft(o, Date.parse('2026-12-31T00:00:00Z')), 1); assert.equal(eosaLeft(o, Date.parse('2027-01-08T00:00:00Z')), 3);
});

test('보상: 별과 차례에 따라 달라지고, 상으로 주는 옷이 있다', () => {
  const a = eosaPay(30, 3, 0, 'a'), b = eosaPay(30, 3, 0, 'b'), c = eosaPay(30, 1, 0, 'a'), d = eosaPay(30, 3, 1, 'a'); assert.ok(a.gold > b.gold && b.xp > a.xp); assert.ok(c.xp < a.xp / 2 && d.xp <= a.xp / 2 + 1); assert.equal(c.pt, 1);
  for (const [, id] of PRIZES) assert.equal(ITEMS[id].type, 'costume'); assert.equal(rankOf(0), 0); assert.equal(rankOf(999), RANKS.length - 1); assert.ok(QUEST_BY_ID.eo1 && QUEST_BY_ID.eo2); assert.equal(ATTR_IDS.length, 5);
});

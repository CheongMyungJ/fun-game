// 산군의 하루: 끝을 정하는 셈, 드나들기, 차례와 시간 확인, 보상, 털빛과 옛이야기
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../sim.js';
import { SG, DAYS, ENDS, MARKS, SKINS, NTH, cleanTg, countMarks, endOf, dayDone, daysDone, endsSeen, dayOpen, nextDay, dayPay } from '../../shared/sangun.js';
import { ITEMS } from '../../shared/items.js';
import { QUESTS } from '../../shared/quests.js';
import { NPCS, walkable, groundHeight } from '../../shared/world.js';
import { insideSolid } from '../../shared/collision.js';
import { ACT_BY_ID } from '../../shared/guide.js';

const front = [SG.x + Math.sin(SG.r) * 4, SG.z + Math.cos(SG.r) * 4], full = (v, o = {}) => ({ tg: { d: 63, c: Array(6).fill(v), ...o } });

test('자료: 이레가 차례로 이어지고, 산신당 앞은 비어 있다', () => {
  assert.equal(DAYS.length, 7); assert.equal(NTH.length, 7); assert.equal(ENDS.length, MARKS.length); assert.equal(new Set(DAYS.map((d) => d.id)).size, 7);
  DAYS.forEach((d, i) => { assert.equal(d.n, i); assert.ok(i === 0 || d.lv >= DAYS[i - 1].lv); assert.ok(d.time >= 0 && d.time < 1); assert.equal(d.did.length, i < 6 ? 3 : 0); assert.ok(d.gap.length && d.gap.every((g) => g > 0)); assert.ok(d.first.gold > 0); for (const [id] of d.first.items) assert.ok(ITEMS[id], id); });
  ENDS.forEach((e, i) => { assert.equal(SKINS[e.skin].end, i); assert.equal(e.id, MARKS[i].id); });
  assert.ok(walkable(...front) && !insideSolid(...front, 0.8)); assert.ok(insideSolid(SG.x, SG.z)); assert.ok(Math.abs(groundHeight(...front) - groundHeight(SG.x, SG.z)) < 1.2);
  assert.ok(NPCS.find((n) => n.id === 'shaman_beomgol')); assert.ok(ACT_BY_ID.tg);
  for (const q of QUESTS) for (const o of q.obj) if (o.type === 'tg') { const d = DAYS.find((x) => x.id === o.k); assert.ok(d && d.lv <= q.lv, `${q.id} ${o.k}`); }
});

test('끝: 고마움 넷이면 횃불의 밤, 두려움 셋이면 닫힌 문, 나머지는 아무도 모르는 밤', () => {
  assert.equal(endOf([0, 0, 0, 0, 1, 2]), 0); assert.equal(endOf([0, 0, 0, 2, 2, 2]), 2); assert.equal(endOf([0, 0, 0, 1, 2, 2]), 1); assert.equal(endOf([1, 1, 1, 1, 1, 1]), 1); assert.equal(endOf([]), 1);
  assert.deepEqual(countMarks([0, 1, 2, 2, -1, 0]), [2, 1, 2]);
  // 세 끝 모두 닿을 수 있고, 어느 하나로 쏠리지 않는다
  const n = [0, 0, 0]; for (let i = 0; i < 729; i++) n[endOf([0, 1, 2, 3, 4, 5].map((k) => Math.floor(i / 3 ** k) % 3))]++; assert.ok(n.every((v) => v > 60), n.join());
});

test('저장: 망가진 값은 버리고, 보지 않은 끝의 털빛은 고를 수 없다', () => {
  const none = { d: 0, c: [-1, -1, -1, -1, -1, -1], e: 0, n: -1, sk: '', day: '' };
  for (const bad of [null, 'x', 7, [], { d: -1, c: 'x', e: 99, n: 4, sk: 'x', day: 'x' }, { d: 1.5, c: [3, 'a', null, {}, -5, 9], e: 0, n: 1, sk: 'geum', day: '2026-1-1' }, { sk: 'constructor', e: 7 }]) { const r = cleanTg(bad); assert.deepEqual({ ...r, e: 0 }, none); }
  const ok = { d: 127, c: [0, 1, 2, 0, 1, 2], e: 2, n: 1, sk: 'hin', day: '2026-12-27' }; assert.deepEqual(cleanTg(ok), ok); assert.equal(cleanTg({ ...ok, sk: 'meok' }).sk, ''); assert.equal(cleanTg({ ...ok, n: 0 }).n, -1);
  const t = cleanTg({ d: 5, e: 5 }); assert.ok(dayDone(t, 0) && !dayDone(t, 1)); assert.equal(daysDone(t), 2); assert.equal(endsSeen(t), 2);
  assert.ok(dayOpen(cleanTg(null), 0, 12)); assert.ok(!dayOpen(cleanTg(null), 0, 11)); assert.ok(!dayOpen(cleanTg(null), 1, 50)); assert.ok(dayOpen(cleanTg({ d: 1 }), 1, 12)); assert.equal(nextDay(cleanTg({ d: 3 }), 13), -1); assert.equal(nextDay(cleanTg({ d: 3 }), 14), 2); assert.equal(nextDay(cleanTg({ d: 127 }), 50), -1);
});

const go = (s, p, n) => { p.lastTrialAt = 0; s.send(p, { t: 'tg', a: 'in', n }); assert.ok(p.run?.tg, `${n}`); s.send(p, { t: 'tg', a: 'go' }); };
const live = (s, p, n, c) => { go(s, p, n); DAYS[n].gap.forEach((g, i) => { s.run(g + 0.2); s.send(p, { t: 'tg', a: 'mark', n: i + 1 }); }); s.send(p, { t: 'tg', a: 'end', c }); return s.got(p, 'tg').at(-1); };

test('드나들기: 산신당 앞에서만, 열린 날만, 차례와 시간을 지켜야 끝난다', () => {
  const s = new Sim(), p = s.join('swordsman', 12, front, {});
  p.x += 30; s.send(p, { t: 'tg', a: 'in', n: 0 }); assert.equal(p.run, null, '멀리서'); p.x -= 30;
  for (const n of [1, 6, 7, -1, 0.5, 'a', null, undefined]) { p.lastTrialAt = 0; s.send(p, { t: 'tg', a: 'in', n }); assert.equal(p.run, null, `${n}`); }
  p.lastTrialAt = 0; s.send(p, { t: 'tg', a: 'in', n: 0 }); assert.ok(p.run.tg && p.grid); assert.equal(s.got(p, 'tg').at(-1).s, 'in');
  s.send(p, { t: 'form', f: 'beom' }); assert.equal(p.form, ''); s.send(p, { t: 'tg', a: 'mark', n: 1 }); assert.equal(p.run.mark, 0, '시작 전'); s.send(p, { t: 'tg', a: 'go' });
  s.send(p, { t: 'tg', a: 'mark', n: 1 }); assert.equal(p.run.mark, 0, '너무 빠르다'); s.run(DAYS[0].gap[0]); s.send(p, { t: 'tg', a: 'mark', n: 2 }); assert.equal(p.run.mark, 0, '건너뛴다'); s.send(p, { t: 'tg', a: 'mark', n: 1 }); assert.equal(p.run.mark, 1);
  s.send(p, { t: 'tg', a: 'end', c: 0 }); assert.equal(p.tg.d, 0, '끝까지 가지 않았다'); s.run(DAYS[0].gap[1]); s.send(p, { t: 'tg', a: 'mark', n: 2 });
  for (const c of [3, -1, 'x', null, undefined]) s.send(p, { t: 'tg', a: 'end', c }); assert.equal(p.tg.d, 0, '없는 일을 골랐다');
  s.send(p, { t: 'tg', a: 'out' }); assert.equal(p.run, null); assert.equal(p.grid, null); assert.ok(Math.hypot(p.x - front[0], p.z - front[1]) < 0.1); assert.equal(s.w.runs.size, 0);
  // 끊기거나 때가 지나면 이야기도 닫힌다
  go(s, p, 0); p.run.until = s.w.now; s.run(0.4); assert.equal(p.run, null); assert.equal(s.got(p, 'tg').at(-1).why, 'time');
  go(s, p, 0); assert.equal(s.w.runs.size, 1); s.w.removePlayer(p); s.run(0.3); assert.equal(s.w.runs.size, 0); assert.deepEqual(s.errors, []);
});

test('보상: 날마다 처음 하루에만 덤을 주고, 다시 살아도 고른 일은 바뀐다', () => {
  const s = new Sim(), p = s.join('mage', 24, front, {}), g0 = p.gold; let e = live(s, p, 0, 2);
  assert.equal(e.s, 'end'); assert.equal(e.first, 1); assert.equal(p.gold - g0, DAYS[0].first.gold + dayPay(24).gold); assert.ok(e.pay.xp > 0); assert.deepEqual(p.tg.c.slice(0, 2), [2, -1]);
  s.send(p, { t: 'tg', a: 'end', c: 1 }); assert.equal(p.tg.c[0], 2, '두 번 끝나지 않는다'); s.send(p, { t: 'tg', a: 'out' }); assert.equal(s.got(p, 'tg').at(-1).why, 'done');
  const g1 = p.gold; e = live(s, p, 1, 0); assert.equal(p.gold - g1, DAYS[1].first.gold, '덤은 하루 한 번'); assert.equal(e.pay.xp, 0); s.send(p, { t: 'tg', a: 'out' });
  const g2 = p.gold; e = live(s, p, 0, 1); assert.equal(p.gold, g2); assert.equal(e.first, 0); assert.equal(p.tg.c[0], 1); s.send(p, { t: 'tg', a: 'out' });
  assert.equal(p.deeds.cnt.tg, 3); assert.equal(p.deeds.cnt.tgday, 2); assert.deepEqual(s.errors, []);
});

test('이레째 밤: 엿새가 끝을 정하고, 본 끝에서 털빛과 옛이야기를 고른다', () => {
  const s = new Sim(), p = s.join('archer', 24, front, full(0)); p.q.active.bm3 = [0]; let e = live(s, p, 6); assert.equal(e.end, 0); assert.equal(e.fresh, 1); assert.equal(p.tg.n, 0); assert.equal(p.q.active.bm3[0], 1); s.send(p, { t: 'tg', a: 'out' });
  for (const k of ['hin', 'x', 'constructor', 7, null]) s.send(p, { t: 'tg', a: 'skin', k }); assert.equal(p.tg.sk, ''); s.send(p, { t: 'tg', a: 'skin', k: 'geum' }); assert.equal(p.tg.sk, 'geum'); s.send(p, { t: 'tg', a: 'keep', n: 2 }); assert.equal(p.tg.n, 0);
  p.tg.c.fill(2); e = live(s, p, 6); assert.equal(e.end, 2); assert.equal(p.tg.n, 2); s.send(p, { t: 'tg', a: 'out' }); s.send(p, { t: 'tg', a: 'keep', n: 0 }); assert.equal(p.tg.n, 0); assert.equal(p.deeds.cnt.tgend, 2);
  s.w.savePlayer(p); assert.deepEqual(cleanTg(p.tg), p.tg); assert.deepEqual(s.errors, []);
});

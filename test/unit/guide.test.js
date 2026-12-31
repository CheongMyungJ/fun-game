// 할 거리 길잡이: 목록, 때에 맞는 알림, 오늘의 나들이
import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTS, ACT_BY_ID, NEWBIE, guideOf, questFirst, soonOf, openedBy } from '../../shared/guide.js';
import { QUESTS, QUEST_BY_ID } from '../../shared/quests.js';
import { OUTINGS, OUTING_IDS, pickOuting, dailyOf, dailyQuests, dailyLabel, dayKey } from '../../shared/daily.js';
import { cleanHunt, weekKey } from '../../shared/dreamhunt.js';
import { cleanInsight } from '../../shared/insight.js';
import { MAX_LEVEL } from '../../shared/constants.js';
import { ITEMS } from '../../shared/items.js';
import { PANELS } from '../../shared/folding.js';
import { newDaily, sanitizeDaily } from '../../server/game/daily.js';
import { hasArt } from '../../client/src/ui/skillart.js';
import { WINDOWS } from '../../shared/festival.js';
import { hasMark } from '../../client/src/ui/marks.js';

const NOW = Date.UTC(2027, 2, 3, 5);
const S = (lv, o = {}) => ({ me: { lv, classId: 'swordsman' }, quests: { active: {}, done: QUESTS.filter((q) => q.lv < lv && !q.rep).map((q) => q.id), rep: {} }, daily: { ...newDaily(dayKey(NOW), lv, 'chest') }, att: { can: false }, life: { book: {} }, mates: { own: {}, on: [] }, dos: { f: [], s: [], tal: 0 },
  horses: { list: [] }, trial: { best: 0, wk: '', wf: 0, last: 0 }, nm: { day: '', t: [], w: 0, b: {} }, nmk: null, day: 0.5, home: null, events: new Map(), dun: { day: '', got: {}, n: {} }, fold: { s: PANELS.map(() => 0), f: {}, b: {}, day: '', t: [] }, bosses: {}, guild: null, deeds: { cnt: {}, got: [] }, ...o });

test('어느 레벨에서든 권할 것이 있고, 그림과 데려갈 곳이 갖춰져 있다', () => {
  for (const a of ACTS) { assert.ok(hasArt(a.ic) && hasMark(a.ic), a.id); assert.ok(a.name && a.line && ['play', 'fight', 'life', 'folk'].includes(a.cat), a.id); }
  for (let lv = 1; lv <= MAX_LEVEL; lv++) for (const done of [undefined, []]) {
    const s = S(lv); if (done) s.quests.done = done;
    const g = guideOf(s, NOW);
    assert.ok(g.top.length >= 1 && g.top.length <= 3, `레벨 ${lv}`);
    for (const x of g.all) { assert.ok(x.a.lv <= lv && x.t && !/undefined|NaN|null/.test(x.t), `${lv} ${x.a.id} ${x.t}`); if (x.go?.quest) assert.ok(QUEST_BY_ID[x.go.quest], x.go.quest); if (x.of) assert.ok(x.n <= x.of); }
    for (const x of g.top) assert.ok(x.go, x.a.id);
    assert.ok(g.soon.every((x, i, l) => x.lv > lv && hasMark(x.ic) && (!i || l[i - 1].lv <= x.lv)));
  }
  assert.equal(soonOf(S(MAX_LEVEL)).length, 0);
});

test('받을 것, 지금만 되는 것, 남은 것의 차례', () => {
  const s = S(12, { att: { can: true } }); assert.equal(guideOf(s, NOW).top[0].a.id, 'daily');
  s.att.can = false; s.nmk = { i: 0, n: 1, until: NOW + 90000 };
  const nm = guideOf(s, NOW).all.find((x) => x.a.id === 'nm'); assert.equal(nm.k, 'now'); assert.deepEqual(nm.go, { nm: 1 }); assert.ok(guideOf(s, NOW).top.some((x) => x.a.id === 'nm'));
  assert.ok(/다음은 .+ \d+일 뒤/.test(ACT_BY_ID.fest.look(s, NOW).t)); const w = WINDOWS.find((x) => x.id === 'dano'), t0 = w.from + 3600000; s.fest = { id: 'dano', from: w.from, until: w.until };
  const ft = ACT_BY_ID.fest.look(s, t0); assert.equal(ft.k, 'now'); assert.deepEqual(ft.go, { fest: 1 }); assert.equal(ft.n, 0); assert.ok(guideOf(s, t0).all.find((x) => x.a.id === 'fest').w >= 10); assert.ok(!ACT_BY_ID.fest.look(s, w.until + 1).go);
  s.nmk = null; const shut = ACT_BY_ID.nm.look(s, NOW); assert.equal(shut.k, 'day'); assert.ok(/다음 장까지/.test(shut.t) && !shut.go);
  s.dun = { day: dayKey(NOW), got: { temple: 1 }, n: { temple: 1 } }; assert.equal(ACT_BY_ID.dungeon.look(s, NOW).k, 'done'); s.dun.day = '2020-01-01'; assert.equal(ACT_BY_ID.dungeon.look(s, NOW).k, 'day');
  s.daily.c = [1, 1, 1, 1]; s.daily.b = 1; assert.equal(ACT_BY_ID.daily.look(s, NOW).k, 'done'); s.daily.b = 0; assert.equal(ACT_BY_ID.daily.look(s, NOW).k, 'ready');
  s.daily.c = [1, 1, 1, 0]; assert.deepEqual([ACT_BY_ID.daily.look(s, NOW).n, ACT_BY_ID.daily.look(s, NOW).of], [3, 4]);
});

test('레벨 40 뒤: 이번 주의 꿈과 놓지 않은 깨달음', () => {
  const s = S(40, { hunt: cleanHunt(null), ins: cleanInsight({ n: 2 }) });
  assert.equal(ACT_BY_ID.hunt.look(s, NOW).k, 'new'); assert.equal(ACT_BY_ID.insight.look(s, NOW).k, 'ready');
  s.hunt.best = 3; assert.deepEqual([ACT_BY_ID.hunt.look(s, NOW).k, ACT_BY_ID.hunt.look(s, NOW).n, ACT_BY_ID.hunt.look(s, NOW).of], ['day', 0, 4]);
  s.hunt.wk = weekKey(NOW); s.hunt.w = 15; assert.match(ACT_BY_ID.hunt.look(s, NOW).t, /꿈쇠 2개/); s.hunt.day = dayKey(NOW); s.hunt.dn = 2; assert.equal(ACT_BY_ID.hunt.look(s, NOW).k, 'free');
});

test('레벨이 오를 때 새로 열린 것을 알려 준다', () => {
  assert.deepEqual(openedBy(4, 5).map((a) => a.id).sort(), ACTS.filter((a) => a.lv === 5).map((a) => a.id).sort());
  assert.ok(openedBy(4, 5).length && !openedBy(5, 5).length);
});

test('오늘의 나들이: 할 수 있는 것만 고르고 어제 것은 피한다', () => {
  const p = (lv, o = {}) => ({ lv, q: { done: [] }, dos: {}, ...o });
  assert.equal(pickOuting(p(1)), '');
  for (let i = 0; i < 60; i++) { const k = pickOuting(p(8), 'chest'); assert.ok(k && k !== 'chest' && OUTINGS[k].can(p(8)), k); }
  for (const k of OUTING_IDS) for (const lv of [4, 20, 40]) {
    const qs = dailyQuests('2027-03-03', lv, k); assert.equal(qs.length, 4); assert.deepEqual(qs.slice(0, 3), dailyQuests('2027-03-03', lv));
    assert.ok(qs[3].reward.gold > 0 && dailyLabel(qs[3].obj) && dailyLabel(qs[3].obj) !== dailyLabel({ type: '?' }), k); for (const [id] of qs[3].reward.items) assert.ok(ITEMS[id]);
  }
  const old = sanitizeDaily({ day: '2027-03-03', lv: 9, p: [1, 2, 3], c: [1, 0, 1], b: 0 });      // 나들이가 생기기 전에 저장된 하루
  assert.deepEqual([old.p.length, old.c.length, old.o, dailyOf(old).length], [4, 4, '', 3]);
  assert.equal(sanitizeDaily({ day: '2027-03-03', lv: 9, o: 'constructor' }).o, '');
});

test('임무 창: 새로 온 사람에게는 이야기 임무가 먼저, 익숙한 사람에게는 오늘의 일이 먼저 보인다', () => {
  const at = (lv, active = {}, done = []) => ({ me: { lv }, quests: { active, done } });
  assert.deepEqual(questFirst(at(1), [], 2), { tab: 'avail', id: 'm1' });
  assert.deepEqual(questFirst(at(1, { l1: [0], m1: [0] }), [], 2), { tab: 'active', id: 'm1' }, '하던 이야기가 다른 임무보다 앞선다');
  assert.deepEqual(questFirst(at(3, { l1: [9], m2: [0] }, ['m1']), ['l1'], 2), { tab: 'active', id: 'l1' }, '마칠 것이 있으면 그것부터');
  const old = S(NEWBIE + 5); assert.equal(questFirst(old, [], 1).tab, 'daily'); assert.notEqual(questFirst(old, [], 0).tab, 'daily');
  assert.equal(questFirst({ me: { lv: MAX_LEVEL }, quests: { active: {}, done: QUESTS.map((q) => q.id) } }, [], 0).tab, 'active');
});

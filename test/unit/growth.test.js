// 성장 규칙 단위 테스트: 기술 단련, 장비 옵션, 산군의 시련, 업적
import test from 'node:test';
import assert from 'node:assert/strict';
import { CLASSES, SKILLS } from '../../shared/classes.js';
import { TRAITS, PASSIVES, RANK_MAX, skillsOf, newBuild, pointsTotal, pointsSpent, pointsLeft, sanitizeBuild, resolveAction, buildAction, passiveMods, traitOf } from '../../shared/growth.js';
import { OPTIONS, UNIQUES, MOD_KEYS, rollOptions, cleanOptions, optionsFor, optionRange, uniquesFor, gearMods, salvageYield, rerollCost, rerollLine } from '../../shared/gear.js';
import { BOONS, BOON_IDS, rollBoons, boonMods } from '../../shared/boons.js';
import { TRIAL, TRIAL_MONSTERS, startFloors, startPicks, floorPlan, floorLevel, floorReward, isBossFloor, weeklyReward, weekKey, msToNextWeek } from '../../shared/trial.js';
import { DEEDS, DEED_GROUPS } from '../../shared/deeds.js';
import { MONSTERS, ELITE_IDS, eliteDef, scaleDef } from '../../shared/monsters.js';
import { ITEMS } from '../../shared/items.js';
import { rollTrialWeek, sanitizeTrial } from '../../server/game/trial.js';
import { MAX_LEVEL, EQUIP_SLOTS } from '../../shared/constants.js';

const power = (a) => a.hits.reduce((s, h) => s + h.mult * (h.n || 1), 0);

test('단련: 모든 기술과 비결이 올바른 동작을 만든다', () => {
  for (const c of Object.keys(CLASSES)) for (const id of skillsOf(c)) {
    const base = resolveAction(c, id, 1, 0);
    let last = power(base);
    for (let r = 2; r <= RANK_MAX; r++) { const a = resolveAction(c, id, r, 0); assert.ok(power(a) >= last && a.cd <= base.cd, `${id} ${r}단`); last = power(a); }
    assert.equal(SKILLS[id].ult ? undefined : TRAITS[id].length, SKILLS[id].ult ? undefined : 2, id);
    for (const t of TRAITS[id] ? [1, 2] : []) {
      const a = resolveAction(c, id, 3, t);
      assert.ok(a.dur > 0 && a.cancel <= a.dur && a.cd >= 1 && Number.isFinite(a.mp), `${id} 비결 ${t}`);
      for (const h of a.hits) { assert.ok(h.t >= 0 && h.mult > 0 && ['arc', 'circle', 'rect', 'proj'].includes(h.shape), `${id} 비결 ${t} 판정`); }
      assert.notDeepEqual({ ...a, trait: 0 }, { ...resolveAction(c, id, 3, 0), trait: 0 }, `${id} 비결 ${t} 은 무언가 바꾼다`);
    }
  }
});

test('단련: 점수 계산과 저장된 값 정리', () => {
  assert.equal(pointsTotal(1), 0);
  assert.equal(pointsTotal(14), 13);
  assert.equal(pointsTotal(15), 16, '새 기술을 배울 때 2점을 더 얻는다');
  assert.equal(pointsTotal(20), 25, '둘째 무기를 얻을 때 4점을 더 얻는다');
  assert.equal(pointsTotal(40), 54); assert.equal(pointsTotal(MAX_LEVEL), 69);
  const sk = { r: { sw_dash: 4 }, t: { sw_dash: 2 }, p: { might: 3 } };
  assert.equal(pointsSpent(sk), 6);
  assert.equal(pointsLeft(10, sk), 3);
  assert.deepEqual(sanitizeBuild(sk, 'swordsman', 10), sk);
  assert.deepEqual(sanitizeBuild(sk, 'swordsman', 5), newBuild(), '점수를 넘기면 처음부터');
  assert.deepEqual(sanitizeBuild({ r: { mg_fire: 3, sw_dash: 99, __proto__: 3 }, t: { sw_dash: 7 }, p: { nope: 4, might: -2 } }, 'swordsman', 20), { r: { sw_dash: RANK_MAX }, t: {}, p: {} });
  assert.deepEqual(sanitizeBuild('엉뚱한 값', 'mage', 20), newBuild());
  assert.equal(traitOf({ r: { sw_dash: 2 }, t: { sw_dash: 1 }, p: {} }, 'sw_dash'), 0, '3단 아래에서는 비결이 듣지 않는다');
  assert.equal(buildAction('swordsman', 'sw_dash', sk).trait, 2);
  assert.ok(Math.abs(passiveMods({ p: { might: 5 } }).atk - 0.1) < 1e-9);
  for (const p of Object.values(PASSIVES)) for (const k of Object.keys(p.mods)) assert.ok(MOD_KEYS.includes(k), k);
});

test('장비 옵션: 등급만큼, 겹치지 않고, 범위 안에서 붙는다', () => {
  for (const id of ['w_sword_1', 'a_head_3', 'a_body_6', 'a_feet_4', 'a_acc_5']) for (let r = 0; r <= 4; r++) for (let i = 0; i < 40; i++) {
    const it = rollOptions({ id, r, e: 0 }), def = ITEMS[id];
    assert.equal(it.o?.length || 0, r);
    assert.equal(!!it.u, r === 4);
    if (it.u) assert.equal(UNIQUES[it.u].slot, def.slot);
    assert.equal(new Set((it.o || []).map((x) => x[0])).size, r);
    for (const [k, v] of it.o || []) { const [a, b] = optionRange(k, def.tier); assert.ok(OPTIONS[k].slots.includes(def.slot) && v >= a && v <= b, `${id} ${k} ${v}`); }
    if (r) assert.deepEqual(cleanOptions(it, def), { o: it.o, ...(it.u ? { u: it.u } : null) });
  }
  for (const s of EQUIP_SLOTS) { assert.ok(optionsFor(s).length >= 5, s); assert.ok(uniquesFor(s).length >= 2, s); }
  assert.equal(cleanOptions({ id: 'w_sword_3', r: 2, o: [['atk', 2], ['atk', 3]] }, ITEMS.w_sword_3), null, '겹친 옵션');
  assert.equal(cleanOptions({ id: 'w_sword_3', r: 1, o: [['luck', 2]] }, ITEMS.w_sword_3), null, '무기에 없는 옵션');
  const [, b] = optionRange('atk', 3);
  assert.equal(cleanOptions({ id: 'w_sword_3', r: 1, o: [['atk', 999]] }, ITEMS.w_sword_3).o[0][1], b, '범위를 넘으면 깎는다');
  assert.ok(Math.abs(gearMods({ o: [['atk', 4]], u: 'fortune' }).gold - 0.3) < 1e-9);
});

test('재련과 분해: 비용과 결과', () => {
  const it = rollOptions({ id: 'w_bow_4', r: 3, e: 0 });
  const before = it.o.map((x) => [...x]), c0 = rerollCost(it);
  rerollLine(it, 1);
  assert.deepEqual(it.o[0], before[0]); assert.deepEqual(it.o[2], before[2]);
  assert.notDeepEqual(it.o[1], before[1]);
  assert.equal(it.q, 1);
  assert.ok(rerollCost(it).essence > c0.essence && rerollCost(it).gold > c0.gold);
  assert.equal(rerollCost({ id: 'w_bow_4', r: 0, e: 0 }), null);
  let last = 0;
  for (let r = 0; r <= 4; r++) { const n = salvageYield({ id: 'a_body_4', r, e: 0 })[0].n; assert.ok(n > last); last = n; }
  assert.deepEqual(salvageYield({ id: 'a_body_4', r: 0, e: 6 })[1], { id: 'stone_a', n: 3 });
  assert.deepEqual(salvageYield({ id: 'ore_iron', n: 3 }), []);
});

test('시련: 층 구성, 시작 층, 가호', () => {
  assert.deepEqual(startFloors(0), [1]);
  assert.deepEqual(startFloors(5), [1]);
  assert.deepEqual(startFloors(12), [1, 6, 11]);
  assert.equal(startPicks(1), 1);
  assert.ok(startPicks(11) > startPicks(6));
  for (let f = 1; f <= TRIAL.maxFloor; f++) for (const n of [1, 2, 4]) {
    const p = floorPlan(f, n);
    assert.equal(p.boss, isBossFloor(f));
    assert.equal(p.lv, floorLevel(f));
    assert.ok(p.waves.length && p.waves.every((w) => w.length && w.every((o) => MONSTERS[o.m] && !MONSTERS[o.m].flee && !!MONSTERS[o.m].boss === p.boss)), `${f}층`);
    const r = floorReward(f, 20);
    assert.ok(r.xp >= 0 && r.gold > 0 && r.essence > 0);
  }
  // 층에 나오는 것은 모두 저 혼자 보이고, 움직이고, 싸운다(거대 우두머리의 다리와 쇠못이 섞여 나온 적이 있다)
  for (const id of TRIAL_MONSTERS) { const m = MONSTERS[id]; assert.ok(m.speed > 0 && m.attacks.length && !m.still && !m.ghost && m.look.arch !== 'part', id); }
  for (let f = 1; f <= TRIAL.maxFloor; f++) for (let i = 0; i < 40; i++) for (const o of floorPlan(f, 4).waves.flat()) assert.ok(MONSTERS[o.m].boss || TRIAL_MONSTERS.includes(o.m), `${f}층 ${o.m}`);
  for (const id of BOON_IDS) { assert.ok(BOONS[id].mods || BOONS[id].fx, id); for (const k of Object.keys(BOONS[id].mods || {})) assert.ok(MOD_KEYS.includes(k), k); }
  const full = Object.fromEntries(BOON_IDS.map((id) => [id, BOONS[id].max]));
  assert.deepEqual(rollBoons(full), []);
  delete full.vigor;
  assert.deepEqual(rollBoons(full), ['vigor']);
  for (let i = 0; i < 50; i++) assert.equal(new Set(rollBoons({})).size, 3);
  assert.ok(Math.abs(boonMods({ might: 2 }).atk - 0.32) < 1e-9);
});

test('시련: 주는 한국 시각 월요일 0시에 바뀐다', () => {
  const at = Date.UTC(2026, 0, 4, 14, 59, 59);       // 2026-01-04(일) 23:59:59 KST
  assert.equal(weekKey(at), '2025-12-29');
  assert.equal(weekKey(at + 1000), '2026-01-05');
  assert.equal(msToNextWeek(at), 1000);
  assert.equal(msToNextWeek(at + 1000), 7 * 86400000);
  assert.equal(weeklyReward(4), null);
  for (const f of [5, 15, 25, 50]) for (const [id, n] of weeklyReward(f).items) assert.ok(ITEMS[id] && n > 0);
});

test('시련 기록: 주가 바뀌면 지난주 기록이 보상으로 남는다', () => {
  const now = Date.UTC(2026, 0, 7), p = { trial: { best: 12, wk: '2025-12-29', wf: 9, last: 3 } };
  assert.equal(rollTrialWeek(p, now), true);
  assert.deepEqual(p.trial, { best: 12, wk: '2026-01-05', wf: 0, last: 9 });
  assert.equal(rollTrialWeek(p, now + 1000), false);
  const fresh = { trial: sanitizeTrial(null) };
  rollTrialWeek(fresh, now);
  assert.equal(fresh.trial.last, 0);
  assert.deepEqual(sanitizeTrial({ best: 9999, wk: 5, wf: -3, last: 'x' }), { best: TRIAL.maxFloor, wk: '', wf: 0, last: 0 });
});

test('업적: 이름, 보상, 칭호가 올바르다', () => {
  assert.equal(new Set(DEEDS.map((d) => d.id)).size, DEEDS.length);
  for (const d of DEEDS) {
    assert.ok(DEED_GROUPS.includes(d.group) && d.n > 0 && d.name && d.desc, d.id);
    for (const [id, n] of d.reward.items) assert.ok(ITEMS[id] && n > 0, `${d.id} ${id}`);
    for (const k of Object.keys(d.title?.mods || {})) assert.ok(MOD_KEYS.includes(k), `${d.id} ${k}`);
  }
});

test('몬스터: 정예와 우두머리 단계', () => {
  for (const id of ELITE_IDS) { const base = scaleDef(MONSTERS.wolf, 10), e = eliteDef(base, id); assert.ok(e.elite === id && e.hp > base.hp && e.xp > base.xp, id); }
  for (const m of Object.values(MONSTERS)) {
    let last = 1;
    for (const ph of m.phases || []) { assert.ok(ph.at > 0 && ph.at < last, m.id); last = ph.at; assert.ok((ph.text || ph.seize) && (ph.haste || 1) >= 1 && (ph.atk || 1) >= 1, m.id); if (ph.call) assert.ok(MONSTERS[ph.call.m] && ph.call.n > 0, `${m.id} 부르는 졸개`); }
    for (const a of m.attacks) assert.ok(['arc', 'circle', 'rect', 'proj', 'ring', 'haz', 'hop', 'howl'].includes(a.shape), `${m.id} ${a.shape}`);
  }
});

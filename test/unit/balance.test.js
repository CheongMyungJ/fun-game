// 장비 균형: 레벨 차이, 들판의 기세, 자동사냥이 먼저 건드리지 않는 우두머리
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../sim.js';
import { GAP, gapOf } from '../../shared/formulas.js';
import { MONSTERS, wildDef, wildOf, eliteDef, scaleDef, edgeOf } from '../../shared/monsters.js';
import { MARE_FIELD, MARE, bossMul } from '../../shared/mare.js';
import { dunBite } from '../../shared/dungeons.js';
import { powerOf, recPower, powerFit } from '../../shared/power.js';
import { passiveMods, skillsOf, pointsTotal } from '../../shared/growth.js';
import { optionsFor, optionRange } from '../../shared/gear.js';
import { gapWith, strike } from '../../server/game/effects.js';
import { biteOn } from '../../server/game/monsters.js';

test('레벨 차이: 조금 높은 상대는 그대로, 많이 높을수록 덜 통하고 더 아프다. 낮은 상대에게 덤은 없다', () => {
  for (const d of [-20, -1, 0, GAP.free]) assert.deepEqual([gapOf(30, 30 + d).give, gapOf(30, 30 + d).take], [1, 1]);
  let last = gapOf(10, 10 + GAP.free);
  for (let d = GAP.free + 1; d <= GAP.free + GAP.max; d++) { const g = gapOf(10, 10 + d); assert.ok(g.give < last.give && g.take > last.take, `${d}`); last = g; }
  assert.deepEqual(gapOf(1, 99), last); assert.ok(last.give > 0.3 && last.take < 3);
  const boss = gapOf(30, 40); assert.ok(boss.give < 0.65 && boss.take > 1.7);      // 레벨 30 과 동장군
});

test('레벨 차이: 들판과 던전에서만 셈하고, 층으로 세기를 정하는 무대에서는 셈하지 않는다', () => {
  const p = { lv: 20 }, def = { lv: 40 };
  assert.ok(gapWith(p, { def }).give < 1); assert.ok(gapWith(p, { def, run: { dun: {} } }).give < 1);
  assert.equal(gapWith(p, { def, run: {} }).give, 1); assert.equal(gapWith(p, { def, jine: {} }).take, 1);
});

test('레벨 차이: 실제로 때리고 맞는 피해에 들어간다', () => {
  const sum = (lv, mob) => { const s = new Sim({ empty: true }), p = s.join('swordsman', 30, [0, -300]); s.run(0.3); const m = s.mob('spearman', 0, -296, {}, { ...MONSTERS.spearman, lv: mob, hp: 1e9 }); p.lv = lv; let t = 0; for (let i = 0; i < 300; i++) t += strike(s.w, p, m, 1, { kind: 'basic' })?.dmg || 0; return t; };
  const near = sum(30, 33), far = sum(30, 40), want = gapOf(30, 40).give; assert.ok(Math.abs(far / near / want - 1) < 0.12, `${far / near} ${want}`);
});

test('들판의 기세: 첫 레벨들은 그대로, 그 위는 세지고, 한 번만 곱한다', () => {
  for (const d of Object.values(MONSTERS)) { const w = wildDef(d); assert.ok(w.atk >= d.atk && w.hp >= d.hp, d.id); if (d.lv <= 8) assert.equal(w.atk, d.atk, d.id); assert.equal(wildDef(w), w); assert.equal(wildDef(d), w); }
  assert.ok(wildDef(MONSTERS.shadowtiger).atk > MONSTERS.shadowtiger.atk * 1.7); assert.ok(wildDef(MONSTERS.dongjang).atk > MONSTERS.dongjang.atk * 2.2);
  for (const boss of [false, true]) for (let lv = 2; lv <= 50; lv++) assert.ok(Math.abs(wildOf(lv, boss)[1] - wildOf(lv - 1, boss)[1]) < 0.16, `${lv}`);      // 어느 레벨에서도 갑자기 뛰지 않는다
  const e = eliteDef(MONSTERS.yacha, 'fierce') || MONSTERS.yacha; assert.ok(wildDef(e).atk > e.atk);
});

test('들판의 기세: 야생에만 싣고, 동료가 아닌 사람들에게는 덜어 낸다', () => {
  const s = new Sim(); s.run(0.2); let n = 0;
  for (const m of s.w.monsters.values()) if (m.slot && m.def.lv >= 20) { n++; assert.ok(m.def.wild > 1, m.def.id); if (!m.def.elite) assert.ok(Math.abs((biteOn({ type: 'folk' }, m) * m.def.atk) / MONSTERS[m.type].atk - 1) < 0.02, m.def.id); }
  assert.ok(n > 50); assert.equal(biteOn({ type: 'folk' }, { def: MONSTERS.yacha }), 1); assert.equal(biteOn({ type: 'mate', lv: 22 }, { def: wildDef(MONSTERS.yacha) }), 1);
});

test('들판의 악몽은 같은 우두머리의 평소보다 세고, 던전도 들판을 따라 세진다', () => {
  for (const [id, lv] of Object.entries(MARE_FIELD)) { const m = bossMul(id, lv), b = scaleDef(MONSTERS[id], lv, { hp: m.hp, atk: m.atk * MARE.wild }), w = wildDef(MONSTERS[id]); assert.ok(b.atk > w.atk, `${id} ${b.atk} ${w.atk}`); }
  assert.equal(dunBite(5), 1); assert.ok(dunBite(12) < dunBite(18) && dunBite(18) === dunBite(50) && dunBite(50) < 1.3);
});

test('높은 땅의 기세: 스물여섯까지는 그대로, 그 위는 고르게 세지고, 권장 전투력과 보상이 같은 몫으로 오른다', () => {
  for (let lv = 1; lv <= 60; lv++) { const g = edgeOf(lv); assert.ok(lv <= 26 ? g === 1 : g > 1 && g >= edgeOf(lv - 1) && g - edgeOf(lv - 1) < 0.08, `${lv} ${g}`); }
  for (const d of Object.values(MONSTERS)) { const w = wildDef(d), g = edgeOf(d.lv); if (!d.xp) continue; assert.ok(Math.abs(w.xp / d.xp / g - 1) < 0.01 && Math.abs(w.hp / d.hp / g - 1) < 0.01, d.id); assert.ok(w.drops.every((o, i) => o.p >= d.drops[i].p && o.p <= 1), d.id); }
});

test('높은 땅의 권장 전투력: 옵션이 보통인 영웅 +5 는 넉넉하고, 아홉 레벨 위의 우두머리는 전설 +10 에게도 벅차다', () => {
  const wear = (t, r, e) => Object.fromEntries(['weapon', 'head', 'body', 'feet', 'acc'].map((s) => [s, { id: s === 'weapon' ? `w_sword_${t}` : `a_${s}_${t}`, r, e }]));
  // 한 부위에 붙을 수 있는 옵션을 고루, 값은 가운데로 셈한다
  const mid = (t, r) => { const m = {}; for (const s of ['weapon', 'head', 'body', 'feet', 'acc']) { const pool = optionsFor(s); for (const k of pool) { const [a, b] = optionRange(k, t); m[k] = (m[k] || 0) + ((a + b) / 200) * (r / pool.length); } } return m; };
  const pow = (lv, t, r, e, n) => powerOf({ sk: { r: Object.fromEntries(skillsOf('swordsman').map((k) => [k, Math.min(5, 1 + (pointsTotal(lv) * 0.6) / 12)])) }, classId: 'swordsman', lv, eq: wear(t, r, e), mods: [mid(t, r), passiveMods({ p: { might: n, body: n, keen: n, breath: n, spirit: n } })] });
  for (const [lv, t, n] of [[30, 7, 2], [34, 7, 3], [38, 8, 3], [47, 10, 5], [50, 10, 5]]) assert.equal(powerFit(pow(lv, t, 3, 5, n), recPower(lv), lv, lv), 'fit', `${lv} ${pow(lv, t, 3, 5, n)} ${recPower(lv)}`);
  const best = pow(38, 8, 4, 10, 5); assert.equal(powerFit(best, recPower(38), 38, 38), 'fit'); assert.equal(powerFit(best, recPower(47, true), 38, 47), 'hard', `${best}`);
});

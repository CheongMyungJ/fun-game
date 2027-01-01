// 전투력: 숫자가 실제 세기를 따르는가, 권장 전투력이 고르게 오르는가
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../sim.js';
import { powerOf, recPower, refPower, powerFit } from '../../shared/power.js';
import { CLASSES, CLASS_IDS } from '../../shared/classes.js';
import { OPTIONS } from '../../shared/gear.js';
import { MONSTERS, wildDef } from '../../shared/monsters.js';
import { recalc } from '../../server/game/player.js';
import { strike } from '../../server/game/effects.js';

const SLOTS = ['weapon', 'head', 'body', 'feet', 'acc'];
const set = (c, t, r, e, o = {}) => Object.fromEntries(SLOTS.map((s) => [s, { id: s === 'weapon' ? `w_${CLASSES[c].weapon}_${t}` : `a_${s}_${t}`, r, e, ...o[s] }]));
const pow = (c, lv, eq, more = {}) => powerOf({ classId: c, lv, eq, ...more });

// 한 자리에서 맞붙어, 한 목숨에 몇 마리를 쓰러뜨릴 힘인지 잰다
function worth(c, lv, eq, mob) {
  const s = new Sim(), p = s.join(c, lv, [0, -300]), d = wildDef(MONSTERS[mob]), HP = 1e9;
  p.eq = eq; recalc(p); p.hp = p.stats.mhp;
  const m = s.mob(mob, 0, -298, {}, { ...d, hp: HP }); let dealt = 0, lost = 0;
  for (let i = 0; i < 4000; i++) dealt += strike(s.w, p, m, 1, { kind: 'basic' }).dmg;
  m.hp = HP;
  s.run(90, () => { lost += p.stats.mhp - p.hp; p.hp = p.stats.mhp; p.dead = false; if (Math.hypot(p.x - m.x, p.z - m.z) > 2) s.put(p, m.x, m.z - 1.8); });
  assert.ok(lost > 0, `${mob} 가 때리지 않았다`); assert.deepEqual(s.errors, []);
  return (dealt / d.hp) / (lost / p.stats.mhp);
}

test('전투력은 진짜 싸움에서 잰 세기의 제곱근을 따라간다', () => {
  for (const [c, lv, t, mob] of [['swordsman', 10, 3, 'jangseung'], ['mage', 20, 5, 'shadowtiger'], ['archer', 30, 7, 'snowman']]) {
    const k = [[t - 1, 1, 2], [t, 1, 2], [t, 3, 5], [t, 4, 8]].map(([a, r, e]) => { const eq = set(c, a, r, e); return Math.sqrt(worth(c, lv, eq, mob)) / pow(c, lv, eq); });
    for (const v of k) assert.ok(Math.abs(v / k[1] - 1) < 0.2, `${c} ${lv} ${mob}: ${k.map((x) => (x / k[1]).toFixed(2))}`);
  }
});

// 그 레벨에 찰 수 있는 장비로만 본다
test('레벨, 등급, 강화, 단련, 몸에 밴 힘이 오르면 전투력도 오른다', () => {
  for (const c of CLASS_IDS) {
    for (const [t, r, e, from] of [[1, 0, 0, 1], [5, 2, 5, 20], [10, 4, 15, 41]]) for (let lv = from + 1; lv <= 50; lv++) assert.ok(pow(c, lv, set(c, t, r, e)) >= pow(c, lv - 1, set(c, t, r, e)), `${c} ${lv} ${t}`);
    const at = pow(c, 30, set(c, 7, 3, 5));
    assert.ok(pow(c, 30, set(c, 7, 4, 5)) > at); assert.ok(pow(c, 30, set(c, 7, 3, 6)) > at); assert.ok(pow(c, 30, set(c, 6, 3, 5)) < at);
    assert.ok(pow(c, 30, set(c, 7, 3, 5), { sk: { r: { [CLASSES[c].skills[0]]: 5 } } }) > at);
    assert.ok(pow(c, 30, set(c, 7, 3, 5), { mods: [{ atk: 0.02 }] }) > at); assert.equal(pow(c, 30, set(c, 7, 3, 5), { mods: [{ gold: 0.3, luck: 0.3, xp: 0.1 }] }), at);
    assert.ok(Number.isFinite(pow(c, 1, {})) && pow(c, 1, {}) > 0); assert.ok(Number.isFinite(pow(c, 1, null)));
  }
  for (const k of ['atk', 'mhp', 'def', 'crit', 'critd', 'cdr', 'leech', 'boss', 'basic', 'skill', 'ult']) {
    const s = OPTIONS[k].slots[0], eq = set('archer', 7, 1, 0), o = { ...eq, [s]: { ...eq[s], o: [[k, 5]] } }; assert.ok(pow('archer', 30, o) > pow('archer', 30, eq), k);
  }
});

test('같은 레벨에 같은 장비면 직업이 달라도 전투력이 비슷하다', () => {
  for (let lv = 5; lv <= 50; lv += 5) { const v = CLASS_IDS.map((c) => refPower(c, lv)); assert.ok(Math.max(...v) / Math.min(...v) < 1.09, `${lv}: ${v.map(Math.round)}`); }
});

test('권장 전투력: 레벨마다 고르게 오르고, 처음 시작한 사람은 첫 들판에서 벅차지 않다', async () => {
  for (let lv = 2; lv <= 50; lv++) { assert.ok(recPower(lv) >= recPower(lv - 1), `${lv}`); assert.ok(recPower(lv) / recPower(lv - 1) < 1.35, `${lv}`); assert.ok(recPower(lv, true) > recPower(lv)); }
  assert.equal(recPower(70), recPower(50));
  const { newCharacterData } = await import('../../server/game/player.js');
  for (const c of CLASS_IDS) assert.notEqual(powerFit(pow(c, 1, newCharacterData(c).eq), recPower(1), 1, 1), 'hard', c);
});

test('알맞은가: 모자라면 벅차고, 레벨이 많이 모자라면 같은 전투력이라도 더 벅차다', () => {
  assert.equal(powerFit(1000, 1000, 20, 20), 'fit'); assert.equal(powerFit(850, 1000, 20, 20), 'near'); assert.equal(powerFit(600, 1000, 20, 20), 'hard');
  assert.equal(powerFit(1000, 1000, 20, 30), 'hard');
});

test('서버가 보내는 재료로 셈한 능력치가 서버의 능력치와 같고, 음식과 가호는 섞이지 않는다', () => {
  const s = new Sim(), p = s.join('swordsman', 30, [0, -300]); p.eq = set('swordsman', 7, 3, 5); p.sk = { r: {}, t: {}, p: { might: 3, keen: 2 } }; recalc(p); s.w.sendStats(p);
  const m = s.got(p, 'me').at(-1), at = () => powerOf({ classId: p.classId, lv: p.lv, eq: p.eq, sk: p.sk, mods: [m.om, m.pm] });
  assert.ok(Math.abs(m.om.atk - 0.06) < 1e-9); const was = at();
  p.buffs.push({ id: 'food', name: '쑥떡', until: s.t + 1e6, atk: 0.5 }); const atk = p.stats.atk; recalc(p); s.w.sendStats(p); assert.ok(p.stats.atk > atk);
  const n = s.got(p, 'me').at(-1); assert.deepEqual(n.om, m.om); assert.equal(at(), was);
});

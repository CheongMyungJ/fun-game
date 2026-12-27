// 꿈사냥과 깨달음: 주마다 바뀌는 꿈, 꿈의 규칙, 보상, 꿈쇠 장비, 레벨 40 뒤의 성장
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Sim as Base } from '../sim.js';
import { HUNT, IRON, RULES, RULE_IDS, DREAMS, DREAM_COST, DREAM_SET, WAKE, weekDream, rulesAt, dreamDef, huntReward, cleanHunt, canDepth, dreamItem, isDream, dreamWorn, setMods, setFx, growOf } from '../../shared/dreamhunt.js';
import { MAX_LEVEL } from '../../shared/constants.js';
import { INSIGHT, insightOpen, ROADS, ROAD_IDS, insightCost, insightLeft, insightMods, cleanInsight, feedInsight, roadMods } from '../../shared/insight.js';
import { MOD_KEYS, uniquesFor } from '../../shared/gear.js';
import { ITEMS } from '../../shared/items.js';
import { MONSTERS } from '../../shared/monsters.js';
import { NPC_BY_ID, ALTAR, TOWNS } from '../../shared/world.js';
import { insideSolid } from '../../shared/collision.js';
import { bazaarCat } from '../../shared/bazaar.js';
import { equipStats } from '../../shared/formulas.js';
import { gainInsight } from '../../server/game/dreamhunt.js';
import { addXp } from '../../server/game/rewards.js';
import { killMonster } from '../../server/game/monsters.js';
import { killPlayer } from '../../server/game/combat.js';
import { onEvade, breakPose } from '../../server/game/effects.js';
import { countItem, addItem } from '../../server/game/inventory.js';
import { hasMark } from '../../client/src/ui/marks.js';
import { hasUiIcon } from '../../client/src/ui/icons.js';

class Sim extends Base {
  give(p, id, n) { addItem(p.inv, id, n); }
  hurt(p) { p.graceUntil = 0; killPlayer(this.w, p, 0); }
  back(p) { const d = JSON.parse(this.saved.get(p.charId).data), ws = { readyState: 1, bufferedAmount: 0, send: (s) => out.push(JSON.parse(s)), close() {}, terminate() {} }, out = []; const q = this.w.addPlayer(ws, { id: p.charId, account_id: p.accountId, name: p.name, class_id: p.classId, level: p.lv, xp: 0, rev: 2, data: JSON.stringify(d) }, { id: p.accountId, role: 'user', muted_until: 0 }); q.out = out; return q; }
  ok() { assert.deepEqual(this.errors, []); }
}
const WEEK = 7 * 86400000, T0 = Date.parse('2026-12-24T03:00:00Z');
const N = NPC_BY_ID.soedong, AT = [N.x - 2, N.z];
const got = (p, s) => p.out.filter((m) => m.t === 'hunt' && m.s === s);
// 정한 꿈과 규칙으로 들어가 우두머리 앞에 선다
function enter(rules, o = {}) {
  const S = o.S || new Sim(), p = o.p || S.join(o.cls || 'swordsman', 40, AT);
  S.w.dreamOver = { n: o.n ?? 0, rules }; p.hunt.best = 9; p.lastTrialAt = 0;
  S.send(p, { t: 'hunt', a: 'go', d: o.d ?? (rules.length > 2 ? 7 : rules.length > 1 ? 3 : 1), solo: true });
  assert.ok(p.run?.hunt, '들어갔다'); if (!o.stay) S.run(HUNT.ready + 0.3);
  return { S, p, run: p.run, boss: () => [...p.run.bosses][0] };
}
const god = (p) => { p.graceUntil = Infinity; };

test('주마다 꿈과 규칙이 바뀌고, 이어지는 두 주에 같은 규칙이 겹치지 않는다', () => {
  const seen = new Set(), rules = new Set(); let old = [];
  for (let w = 0; w < 72; w++) {
    const d = weekDream(T0 + w * WEEK); seen.add(d.m); d.rules.slice(0, 2).forEach((r) => rules.add(r));
    assert.equal(new Set(d.rules).size, 3);
    for (const r of d.rules) for (const no of RULES[r].no || []) assert.ok(!d.rules.includes(no), `${d.wk} ${r}+${no}`);
    if (w) assert.ok(!d.rules.slice(0, 2).some((r) => old.includes(r)), d.wk);
    old = d.rules.slice(0, 2);
    assert.deepEqual([rulesAt(d, 1).length, rulesAt(d, 3).length, rulesAt(d, 7).length], [1, 2, 3]);
  }
  assert.equal(seen.size, DREAMS.length); assert.equal(rules.size, RULE_IDS.length);
  assert.equal(weekDream(T0).wk, weekDream(T0 + 2 * 86400000).wk);
  for (const d of DREAMS) { const M = MONSTERS[d.m]; assert.ok(M.boss && !M.marks && !M.ghost && !M.still && M.speed > 0, d.m); }
});
test('어느 꿈이든 같은 깊이면 같은 세기, 깊을수록 세다', () => {
  for (const d of [1, 5, 10]) { const l = DREAMS.map((x) => dreamDef(x.m, d)); assert.equal(new Set(l.map((x) => x.hp)).size, 1); assert.equal(new Set(l.map((x) => x.atk)).size, 1); }
  assert.ok(dreamDef('gumiho', 10).hp > 5 * dreamDef('gumiho', 1).hp); assert.ok(dreamDef('gumiho', 1, 4).hp > 3 * dreamDef('gumiho', 1).hp);
  for (let d = 1; d < HUNT.max; d++) for (const f of [true, false]) assert.ok(huntReward(d + 1, f).xp > huntReward(d, f).xp && huntReward(d + 1, f).iron >= huntReward(d, f).iron);
});
test('깨달음: 넘친 경험치가 점이 되고, 길마다 스무 점까지 놓는다', () => {
  const ins = cleanInsight(null); assert.deepEqual(ins, { x: 0, n: 0, s: {} });
  assert.equal(feedInsight(ins, insightCost(0) - 1), 0); assert.equal(feedInsight(ins, 1), 1); assert.equal(ins.x, 0);
  assert.equal(feedInsight(ins, insightCost(1) + insightCost(2) + 7), 2); assert.equal(ins.n, 3); assert.equal(ins.x, 7);
  assert.equal(insightLeft({ n: 5, s: { blade: 2 } }), 3);
  feedInsight(ins, 1e9); assert.equal(ins.n, INSIGHT.max); assert.equal(ins.x, 0); assert.equal(feedInsight(ins, 1e9), 0);
  assert.ok(INSIGHT.max < ROAD_IDS.length * INSIGHT.road, '모두 채울 수는 없다');
  for (const k of ROAD_IDS) for (const v of [1, 10, 20]) for (const [a, b] of Object.entries(roadMods(k, v))) { assert.ok(MOD_KEYS.includes(a), a); assert.ok(b > 0); }
  assert.ok(Math.abs(insightMods({ s: { blade: 20 } }).atk - 0.1) < 1e-9);
  assert.deepEqual(cleanInsight({ n: 12, x: 1e12, s: { blade: 99, rock: 5, 없는: 4, __proto__: 3 } }).s, { blade: 12 });
  assert.equal(cleanInsight({ n: 'x', s: [] }).n, 0);
});
test('마지막 레벨에 이르면 경험치가 깨달음으로 쌓이고, 저장했다가 되살아난다', () => {
  const S = new Sim(), p = S.join('swordsman', MAX_LEVEL, AT), atk = p.stats.atk;
  addXp(S.w, p, insightCost(0) + 10); assert.equal(p.ins.n, 1); assert.equal(p.xp, 0);
  assert.ok(p.out.some((m) => m.t === 'ins' && m.got === 1)); assert.equal(p.deeds.cnt.insight, 1);
  gainInsight(S.w, p, insightCost(10) * 10); assert.ok(p.ins.n >= 10);
  S.run(5); S.send(p, { t: 'hunt', a: 'road', k: 'blade', n: 10 }); assert.equal(p.ins.s.blade, 10); assert.ok(p.stats.atk > atk && Math.abs(p.stats.mods.boss - 0.03) < 1e-9);
  S.send(p, { t: 'hunt', a: 'road', k: '__proto__', n: 1 }); S.send(p, { t: 'hunt', a: 'road', k: 'rock', n: 500 }); assert.equal(p.ins.s.rock, undefined);
  p.lastCombatAt = S.w.now; S.send(p, { t: 'hunt', a: 'unroad' }); assert.equal(p.ins.s.blade, 10, '싸우는 중에는 안 된다');
  p.lastCombatAt = 0; S.send(p, { t: 'hunt', a: 'unroad' }); assert.deepEqual(p.ins.s, {}); assert.equal(p.stats.atk, atk);
  S.w.savePlayer(p); const d = JSON.parse(S.saved.get(p.charId).data); assert.equal(d.ins.n, p.ins.n); assert.ok(d.hunt);
  const old = S.join('archer', 41, AT); old.ins = cleanInsight({ x: 5, n: 7, s: { blade: 4 } }); addXp(S.w, old, 1000); assert.equal(old.ins.n, 7, '마흔에 얻어 둔 깨달음은 그대로 남고, 경험치는 레벨로 간다'); assert.equal(old.xp, 1000); assert.ok(insightOpen(41, old.ins) && !insightOpen(41, { n: 0 }));
  const q = S.join('mage', MAX_LEVEL - 1, AT); addXp(S.w, q, 1e9); assert.equal(q.lv, MAX_LEVEL); assert.ok(q.ins.n > 0, '남은 몫도 깨달음으로'); S.ok();
});

test('들어가기: 레벨, 깊이, 쇠동이 곁, 이불 밖으로는 못 나간다', () => {
  const S = new Sim(), low = S.join('archer', 39, AT), p = S.join('archer', 40, AT);
  S.send(low, { t: 'hunt', a: 'go', d: 1, solo: true }); assert.ok(!low.run);
  S.send(p, { t: 'hunt', a: 'go', d: 2, solo: true }); assert.ok(!p.run, '한 길부터'); S.send(p, { t: 'hunt', a: 'go', d: 'x' }); S.send(p, { t: 'hunt', a: 'go', d: 1.5 }); assert.ok(!p.run);
  const far = S.join('archer', 40, [0, 100]); S.send(far, { t: 'hunt', a: 'go', d: 1, solo: true }); assert.ok(!far.run);
  S.run(2); S.send(p, { t: 'hunt', a: 'go', d: 1, solo: true }); assert.ok(p.run?.hunt); assert.equal(got(p, 'in')[0].rules.length, 1);
  p.x = ALTAR.x + HUNT.r; p.z = ALTAR.z; p.budget = 6; S.send(p, { t: 'mv', x: ALTAR.x + HUNT.r + 2, z: ALTAR.z, r: 0, m: 1 }); assert.ok(p.x <= ALTAR.x + HUNT.r + 0.01);
  S.send(p, { t: 'hunt', a: 'out' }); assert.ok(!p.run); assert.ok(Math.hypot(p.x - AT[0], p.z - AT[1]) < 0.1); assert.equal(S.w.runs.size, 0); S.ok();
});

test('이기면 꿈쇠를 얻고, 그 주에 처음이면 더 많이. 한 길 더 내려갈 수 있다', () => {
  const { S, p, run, boss } = enter(['glass'], { d: 1 }); p.hunt.best = 0; god(p);
  assert.equal(run.deal, RULES.glass.deal); killMonster(S.w, boss(), p); assert.equal(run.state, 'over');
  const w = got(p, 'won')[0]; assert.ok(w.first && w.deep && w.rank === 1); assert.equal(countItem(p.inv, IRON), huntReward(1, true).iron); assert.equal(p.hunt.best, 1); assert.equal(p.hunt.d, 1);
  assert.equal(p.deeds.cnt.hunt, 1); assert.equal(p.deeds.cnt.dreams, 1);
  S.send(p, { t: 'hunt', a: 'next' }); assert.equal(run.d, 2); assert.equal(run.state, 'ready'); S.run(HUNT.ready + 0.2); assert.equal(run.bosses.size, 1);
  killMonster(S.w, boss(), p); assert.equal(p.hunt.best, 2);
  // 이미 깬 깊이는 하루 두 번만 하나씩
  for (let i = 0; i < 4; i++) { S.send(p, { t: 'hunt', a: 'again' }); S.run(HUNT.ready + 0.2); const n = countItem(p.inv, IRON); killMonster(S.w, boss(), p); assert.equal(countItem(p.inv, IRON) - n, i < HUNT.dayIron ? 1 : 0); }
  S.send(p, { t: 'hunt', a: 'board' }); const b = got(p, 'board').at(-1); assert.equal(b.list[0].d, 2); assert.equal(b.rank, 1);
  S.run(41); assert.ok(!p.run, '가만히 있으면 꿈에서 깬다');
  const saved = S.w.worldState().hunt; const T = new Sim(); T.w.restore({ market: {}, hunt: saved }); assert.equal(T.w.huntBoard?.list[0]?.d, 2); S.ok();
});
test('쓰러지면 두 번까지 다시 일어나고, 그다음에는 꿈에서 깬다', () => {
  const { S, p, run } = enter(['dark']); run.mons.forEach((m) => { m.stunUntil = Infinity; });
  for (let i = 0; i < HUNT.lives; i++) { S.hurt(p); assert.ok(p.dead); S.send(p, { t: 'respawn' }); assert.ok(p.run, '포기로 치지 않는다'); S.run(HUNT.riseSec + 0.3); assert.ok(!p.dead); p.graceUntil = 0; }
  S.hurt(p); assert.equal(run.state, 'over'); assert.equal(got(p, 'lost')[0].why, 'dead');
  S.send(p, { t: 'hunt', a: 'again' }); assert.ok(!p.dead); assert.equal(run.lives, HUNT.lives); S.ok();
});
test('시간이 다 되면 진다', () => { const { S, p, run } = enter(['dark']); god(p); run.until = S.w.now + 500; S.run(1); assert.equal(got(p, 'lost')[0].why, 'time'); S.ok(); });

test('규칙: 무궁화 꽃이 피었습니다', () => {
  const { S, p, run, boss } = enter(['mugung']); run.mg.at = S.w.now; S.run(0.1); const sing = got(p, 'sing')[0]; assert.ok(sing.dur >= 1.7);
  p.x = ALTAR.x; p.z = ALTAR.z + 15; boss().stunUntil = S.w.now + 60000;
  S.run(sing.dur + 0.1); assert.equal(got(p, 'look').length, 1); S.run(RULES.mugung.grace + 0.1);
  const hp = p.hp; S.run(0.3); assert.equal(p.hp, hp, '가만히 있으면 괜찮다');
  p.x += 1; S.run(0.2); assert.equal(got(p, 'caught').length, 1); assert.ok(p.hp < hp - p.stats.mhp * 0.2); const h2 = p.hp; p.x += 1; S.run(0.2); assert.equal(got(p, 'caught').length, 1, '한 번만');
  assert.ok(p.hp >= h2 - 1); S.run(2); assert.deepEqual(got(p, 'blink')[0].ok, []); assert.equal(run.mg.k, 'wait'); S.ok();
});
test('규칙: 쌍둥이는 함께 재워야 한다', () => {
  const { S, p, run } = enter(['twin']); god(p); assert.equal(run.bosses.size, 2);
  killMonster(S.w, [...run.bosses][0], p); assert.equal(run.state, 'fight'); assert.equal(got(p, 'fell').length, 1);
  S.run(RULES.twin.sec + 0.2); assert.equal(run.bosses.size, 2, '다시 일어났다'); assert.equal(got(p, 'back').length, 1);
  const [a, b] = [...run.bosses]; assert.ok(b.hp < b.mhp * 0.4); killMonster(S.w, a, p); killMonster(S.w, b, p); assert.ok(run.won); S.ok();
});
test('규칙: 말려드는 이불은 밖에 있으면 아프고, 자세를 무너뜨리면 펴진다', () => {
  const { S, p, run, boss } = enter(['ring']); boss().stunUntil = Infinity; p.x = ALTAR.x + 19; p.z = ALTAR.z; S.run(20); assert.ok(p.hp < p.stats.mhp || p.dead);
  const r = got(p, 'ring').at(-1); assert.equal(r.r1, RULES.ring.to); boss().dmgBy.set(p.id, 1); const n = got(p, 'ring').length; breakPose(S.w, boss(), 3); assert.equal(got(p, 'ring').length, n + 1); assert.ok(run.rg.r0 > 15); S.ok();
});
test('규칙: 메아리는 친 자리를 다시 친다', () => {
  const { S, p, boss } = enter(['echo']); god(p); const m = boss(); m.x = ALTAR.x; m.z = ALTAR.z; p.x = ALTAR.x; p.z = ALTAR.z + 2.5; p.out.length = 0; S.run(9);
  const atk = p.out.filter((g) => g.t === 'matk'), haz = p.out.filter((g) => g.t === 'haz' && g.dur === RULES.echo.delay); assert.ok(atk.length && haz.length, `${atk.length} ${haz.length}`); S.ok();
});
test('규칙: 마른 꿈에서는 약이 안 듣고, 자세를 무너뜨리면 체력이 찬다', () => {
  const { S, p, boss } = enter(['dry']); boss().stunUntil = Infinity; S.give(p, 'pot_hp4', 1); p.hp = 100; const i = p.inv.findIndex((x) => x?.id === 'pot_hp4');
  S.send(p, { t: 'use', slot: i }); assert.equal(p.hp, 100); assert.ok(p.inv[i], '약을 잃지 않는다');
  boss().dmgBy.set(p.id, 1); breakPose(S.w, boss(), 3); assert.ok(p.hp > p.stats.mhp * 0.25); S.ok();
});
test('규칙: 허깨비는 셋으로 갈라지고 건드리면 터진다', () => {
  const { S, p, run, boss } = enter(['fake']); god(p); const real = boss(); run.fk = S.w.now; for (let i = 0; i < 40 && !got(p, 'split').length; i++) S.run(0.2);
  const sp = got(p, 'split')[0]; assert.ok(sp && sp.id === real.id && sp.ids.length === 2); const f = S.w.monsters.get(sp.ids[0]); assert.ok(f.fake && f.hp < real.mhp * 0.05);
  const spawn = p.out.flatMap((g) => (g.t === 'enter' ? g.e : [])).filter((e) => e.fk); assert.ok(spawn.length >= 2, '화면이 알아볼 표시');
  p.out.length = 0; killMonster(S.w, f, p); assert.ok(p.out.some((g) => g.t === 'haz')); assert.equal(run.state, 'fight'); S.run(RULES.fake.sec + 1); assert.ok(![...run.mons].some((m) => m.fake && m.id === sp.ids[1])); S.ok();
});
test('접속이 끊겨도 자리가 남고, 돌아오면 이어진다', () => {
  const { S, p, run } = enter(['ring', 'mugung'], { d: 3 }); god(p); const left = run.until - S.w.now; const n = [...run.bosses][0].id;
  S.w.removePlayer(p); assert.ok(run.pausedAt); S.run(10);
  const q = S.back(p); assert.equal(q.run, run); assert.ok(Math.abs(run.until - S.w.now - left) < 600); assert.ok(q.out.some((m) => m.t === 'hunt' && m.s === 'go' && m.ids.includes(n))); S.ok();
});

test('꿈쇠 장비: 쇠동이가 빚고 깨운다. 남에게 넘길 수 없다', () => {
  const S = new Sim(), p = S.join('mage', 40, AT); S.give(p, IRON, 80); S.give(p, 'essence', 500); p.gold = 1e6;
  for (const k of Object.keys(DREAM_COST)) S.send(p, { t: 'hunt', a: 'forge', k });
  const made = got(p, 'made'); assert.equal(made.length, 5); assert.equal(p.hunt.fed, 54); assert.equal(growOf(54), 2); assert.ok(made.some((m) => m.grew));
  for (const m of made) { assert.ok(isDream(m.it.id)); assert.equal(m.it.r, 3); assert.equal(m.it.o.length, 3); assert.equal(bazaarCat(m.it.id), null); }
  S.send(p, { t: 'hunt', a: 'forge', k: '__proto__' }); S.send(p, { t: 'hunt', a: 'forge', k: 'back' }); assert.equal(got(p, 'made').length, 5);
  for (let i = 0; i < p.inv.length; i++) if (p.inv[i] && isDream(p.inv[i].id)) S.send(p, { t: 'equip', slot: i });
  assert.equal(dreamWorn(p.eq), 5); assert.ok(p.fx.calf); assert.equal(p.stats.mods.boss >= 0.06, true); assert.ok(p.look.startsWith('9.9.'));
  const u = uniquesFor('weapon')[1]; S.send(p, { t: 'hunt', a: 'wake', k: 'weapon', u: 'undying' }); assert.equal(p.eq.weapon.r, 3, '다른 부위의 능력은 안 된다');
  S.send(p, { t: 'hunt', a: 'wake', k: 'weapon', u }); assert.equal(p.eq.weapon.r, 4); assert.equal(p.eq.weapon.u, u); assert.equal(p.eq.weapon.o.length, 4); assert.equal(p.fx[u], 1); assert.equal(countItem(p.inv, IRON), 80 - 54 - WAKE.iron);
  // 셋을 차면 간파할 때 쇠동이의 넋이 달려든다
  const m = S.mob('gumiho', p.x + 5, p.z); m.stunUntil = Infinity; const hp = m.hp; p.lastDodgeAt = S.w.now; S.w.now = S.t; m.dmgBy.set(p.id, 1);
  p.lastEvadeAt = 0; onEvade(S.w, p); assert.ok(p.out.some((g) => g.t === 'fx' && g.f === 'calf')); S.run(0.7); assert.ok(m.hp < hp); S.ok();
});
test('꿈쇠 장비는 봄맞이보다 한 단계 세고, 가게와 드랍에는 없다', () => {
  for (const c of ['swordsman', 'archer', 'mage', 'assassin', 'mudang']) for (const s of Object.keys(DREAM_COST)) {
    const id = dreamItem(s, c), a = equipStats({ id, r: 3, e: 0 }), b = equipStats({ id: id.replace('_9', '_8'), r: 3, e: 0 }); assert.ok(ITEMS[id].bound && !ITEMS[id].buy, id);
    for (const k of ['atk', 'def', 'hp']) if (b[k]) assert.ok(a[k] > b[k] * 1.1 && a[k] < b[k] * 1.25, `${id} ${k}`);
  }
  assert.deepEqual(setFx({}), []); assert.deepEqual(setMods({}), {}); assert.equal(DREAM_SET.at(-1).n, 5);
});
test('저장값 다듬기', () => {
  const h = cleanHunt({ best: 99, wk: 'x', w: -4, d: '3', t: 'a', fed: 12.7, b: 1e9 }); assert.deepEqual([h.best, h.wk, h.w, h.d, h.t, h.fed, h.b], [10, '', 0, 3, 0, 12, 255]);
  assert.ok(canDepth(cleanHunt(null), 1) && !canDepth(cleanHunt(null), 2) && !canDepth({ best: 10 }, 11));
  assert.ok(!insideSolid(N.x, N.z, 1) && Math.hypot(N.x - TOWNS[0].x, N.z - TOWNS[0].z) < 40);
  for (const r of ROAD_IDS) assert.equal(ROADS[r].at.length, INSIGHT.steps.length);
});

test('규칙과 길마다 그림이 있다', () => {
  for (const k of RULE_IDS) assert.ok(hasMark('r_' + k), k);
  for (const k of ROAD_IDS) assert.ok(hasMark(ROADS[k].ic) || hasUiIcon(ROADS[k].ic), k);
});

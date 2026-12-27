// 끝없는 고개: 주마다 정해지는 길, 떡과 저주, 우두머리 고개, 끝없이 세지는 힘, 순위와 상, 나갔다 돌아오기
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../sim.js';
import { GOGAE, VENUES, VENUE_BY_ID, GOGAE_BOSS, GOGAE_FIRST, TIGER, TTEOK, passOf, passName, passPower, passCount, passGain, isBossPass, isTiger, gogaeWeek, cleanGogae, rollGogaeWeek, curseCount } from '../../shared/gogae.js';
import { CURSES, CURSE_IDS } from '../../shared/curses.js';
import { MONSTERS } from '../../shared/monsters.js';
import { ITEMS } from '../../shared/items.js';
import { NPC_BY_ID, terrainHeight } from '../../shared/world.js';
import { ACT_BY_ID } from '../../shared/guide.js';
import { weekKey } from '../../shared/trial.js';
import { gogaeState, restoreGogae, gogaeCheat } from '../../server/game/gogae.js';
import { damagePlayer } from '../../server/game/combat.js';

const gg = (p, s) => p.out.filter((m) => m.t === 'gg' && m.s === s), last = (p, s) => gg(p, s).at(-1);
const start = (n = 1, lv = 45, k = 1) => { const s = new Sim(), ps = Array.from({ length: n }, (_, i) => s.join(['swordsman', 'archer', 'mage', 'assassin', 'mudang'][i % 5], lv, [900 + i * 2, 900])); for (const p of ps) p.graceUntil = 1e18; s.run(0.3); return { s, ps, p: ps[0], k }; };
const go = (f, k) => { if (k > 1) gogaeCheat(f.s.w, f.p, [k]); else f.s.send(f.p, { t: 'gg', a: 'go' }); f.s.run(0.1); assert.ok(f.p.run?.gg, '고개로 들어갔다'); return f; };
const picks = (f) => { for (let r = 0; r < 40; r++) { const l = f.ps.filter((p) => p.mem?.ch); if (!l.length) return; for (const p of l) f.s.send(p, { t: 'trialPick', id: p.mem.ch[0] }); f.s.run(0.06); } };
const till = (f, st, sec = 12) => { for (let i = 0; i < sec * 20 && f.p.run?.state !== st; i++) f.s.run(0.05); assert.equal(f.p.run?.state, st); };

test('고갯길: 같은 주에는 누구에게나 같고, 주가 바뀌면 달라진다', () => {
  const L = (wk) => Array.from({ length: 60 }, (_, i) => { const q = passOf(wk, i + 1); return q.v.id + (q.boss || q.kinds.join()); }).join('/');
  assert.equal(L('2030-01-07'), L('2030-01-07')); assert.notEqual(L('2030-01-07'), L('2030-01-14'));
  for (let k = 1; k <= 60; k++) { const q = passOf('2030-01-07', k); assert.ok(q.v && VENUE_BY_ID[q.v.id], `${k}`); assert.equal(!!q.boss, k % 5 === 0); if (isTiger(k)) assert.equal(q.boss, TIGER); else if (!isBossPass(k)) { assert.equal(q.v.land, Math.floor((k - 1) / 5) % 4); assert.ok(q.kinds.every((m) => MONSTERS[m] && !MONSTERS[m].boss)); } }
  const seen = new Set(); for (let k = 5; k <= 135; k += 10) seen.add(passOf('2030-01-07', k).boss); assert.equal(seen.size, GOGAE_BOSS.length, '범 말고도 일곱 우두머리가 돌아가며 나온다');
  assert.equal(passName(1), '첫 고개'); assert.equal(passName(12), '12번째 고개');
});

test('자리: 싸움터가 판판하고 걸을 수 있으며, 우두머리의 자리가 모두 있다', () => {
  for (const v of VENUES) for (let i = 0; i < 24; i++) { const a = i * 0.7, d = (i % 6) * 3; assert.ok(Math.abs(terrainHeight(v.x + Math.sin(a) * d, v.z + Math.cos(a) * d) - terrainHeight(v.x, v.z)) < 7, `${v.id} ${i}`); }
  for (const [m, at] of GOGAE_BOSS) assert.ok(MONSTERS[m].boss && VENUE_BY_ID[at], m); assert.ok(MONSTERS[TIGER].boss);
});

test('세지는 힘: 고개마다 꾸준히 세져서 끝내는 누구도 넘지 못한다', () => {
  for (let k = 2; k < 60; k++) { const a = passPower(k - 1), b = passPower(k); assert.ok(b.hp > a.hp && b.atk > a.atk); }
  assert.ok(passPower(30).hp > passPower(10).hp * 12); assert.ok(passCount(40) <= 10 && passCount(1, 4) > passCount(1)); assert.ok(passGain(10).xp > passGain(9).xp * 2);
  assert.equal(gogaeWeek(2), null); assert.ok(gogaeWeek(20).gold > gogaeWeek(10).gold); for (const F of GOGAE_FIRST) for (const [id] of F.items) assert.ok(ITEMS[id], id);
});

test('떡과 저주: 첫 고개는 그냥 넘고, 다음부터 떡이나 저주로 값을 치른다', () => {
  const f = go(start()), run = f.p.run; assert.equal(run.tteok, GOGAE.tteok); picks(f); till(f, 'fight'); assert.ok(run.mons.size > 0);
  gogaeCheat(f.s.w, f.p, ['clear']); f.s.run(0.1); assert.equal(last(f.p, 'clear').why, 'safe'); assert.equal(run.tteok, 4, '한 번도 맞지 않으면 떡 하나'); assert.equal(f.p.gg.best, 1);
  till(f, 'pick'); picks(f); till(f, 'toll', 3); const T = last(f.p, 'toll'); assert.equal(T.opts.length, 3); assert.equal(T.who, f.p.id); const at = [f.p.x, f.p.z];
  const bad = CURSE_IDS.find((id) => !T.opts.includes(id)); f.s.send(f.p, { t: 'gg', a: 'pay', id: bad }); f.s.run(0.1); assert.equal(run.state, 'toll', '내놓지 않은 저주는 고를 수 없다');
  f.s.send(f.p, { t: 'gg', a: 'pay', id: TTEOK }); f.s.run(0.1); assert.equal(run.tteok, 3); assert.equal(curseCount(run.cu), 0); till(f, 'fight'); assert.ok(Math.hypot(f.p.x - run.gg.x, f.p.z - run.gg.z) <= GOGAE.R + 0.6); assert.ok(passOf(run.wk, 1).v.id === passOf(run.wk, 2).v.id || Math.hypot(at[0] - f.p.x, at[1] - f.p.z) > 5, '다른 자리로 옮겼다');
  f.p.graceUntil = 0; damagePlayer(f.s.w, 0, f.p, 1); f.p.graceUntil = 1e18; f.s.run(0.1); assert.equal(gg(f.p, 'hurt').length, 1); gogaeCheat(f.s.w, f.p, ['clear']); f.s.run(0.1); assert.equal(run.tteok, 3, '맞으면 떡이 없다');
  till(f, 'pick'); picks(f); till(f, 'toll', 3); const c = last(f.p, 'toll').opts[1]; f.s.send(f.p, { t: 'gg', a: 'pay', id: c }); f.s.run(0.1); assert.equal(run.cu[c], 1); assert.ok(CURSES[c]); assert.equal(run.tteok, 3); assert.equal(f.s.errors.length, 0);
});

test('값을 고르지 않으면 떡이 나가고, 떡이 없으면 첫 저주를 받는다', () => {
  const f = go(start()), run = f.p.run; picks(f); till(f, 'fight'); gogaeCheat(f.s.w, f.p, ['clear']); till(f, 'pick'); picks(f); till(f, 'toll', 3); f.s.run(GOGAE.tollSec + 0.3); assert.equal(run.tteok, 3); assert.equal(run.ate, 1);
  till(f, 'fight'); gogaeCheat(f.s.w, f.p, ['clear']); f.s.run(0.1); gogaeCheat(f.s.w, f.p, ['tteok', '0']); till(f, 'pick'); picks(f); till(f, 'toll', 3); const c = last(f.p, 'toll').opts[0]; f.s.send(f.p, { t: 'gg', a: 'pay', id: TTEOK }); f.s.run(0.1); assert.equal(run.state, 'toll', '없는 떡은 줄 수 없다'); f.s.run(GOGAE.tollSec + 0.3); assert.equal(run.cu[c], 1); assert.equal(f.s.errors.length, 0);
});

test('우두머리 고개: 떡과 별쇠를 얻고, 하루 별쇠는 넷까지, 처음 넘은 상은 한 번', () => {
  const f = go(start(1, 50, 1), 10), run = f.p.run, iron = () => f.p.inv.filter((x) => x?.id === 'star_iron').reduce((n, x) => n + x.n, 0); picks(f); till(f, 'fight'); assert.equal([...run.mons][0].def.id, TIGER); assert.equal(run.tteok, 3);
  gogaeCheat(f.s.w, f.p, ['clear']); f.s.run(0.1); assert.equal(last(f.p, 'clear').why, 'both'); assert.equal(run.tteok, 5); assert.ok(f.p.inv.some((x) => x?.id === 'c_head_beomsu')); assert.equal(iron(), 11);
  for (let i = 0; i < 6; i++) { gogaeCheat(f.s.w, f.p, ['10']); till(f, 'fight', 20); gogaeCheat(f.s.w, f.p, ['clear']); f.s.run(0.1); }
  assert.equal(iron(), 10 + GOGAE.iron); assert.equal(f.p.inv.filter((x) => x?.id === 'c_head_beomsu').length, 1); assert.equal(f.s.errors.length, 0);
});

test('가방이 가득 차 못 받은 첫 상은 비운 뒤에 다시 받는다', () => {
  const f = go(start(1, 50), 10); picks(f); till(f, 'fight'); const inv = f.p.inv.slice(); for (let i = 0; i < f.p.inv.length; i++) f.p.inv[i] ||= { id: 'hp1', n: 1 }; for (let i = f.p.inv.length; i < 400; i++) f.p.inv.push({ id: 'c_back_cub', n: 1 });
  gogaeCheat(f.s.w, f.p, ['clear']); f.s.run(0.1); assert.equal(f.p.gg.ms, 0); assert.equal(f.p.gg.best, 10); f.p.inv.splice(0, f.p.inv.length, ...inv); f.s.send(f.p, { t: 'gg', a: 'board' }); f.s.run(0.1); assert.equal(f.p.gg.ms, 3); assert.ok(f.p.inv.some((x) => x?.id === 'c_head_beomsu')); assert.equal(f.s.errors.length, 0);
});

test('쓰러지면 끝나고, 있던 자리로 돌아오며 기록과 순위가 남는다', () => {
  const f = start(), home = [f.p.x, f.p.z]; go(f); picks(f); till(f, 'fight'); gogaeCheat(f.s.w, f.p, ['clear']); f.s.run(0.1); till(f, 'pick'); picks(f); till(f, 'toll', 3); f.s.send(f.p, { t: 'gg', a: 'pay', id: TTEOK }); till(f, 'fight');
  f.p.phoenixUsed = true; f.p.graceUntil = 0; for (let i = 0; i < 6 && !f.p.dead; i++) damagePlayer(f.s.w, 0, f.p, 1e7); f.s.run(6); assert.ok(!f.p.run && !f.p.dead); assert.ok(Math.hypot(f.p.x - home[0], f.p.z - home[1]) < 3);
  const E = last(f.p, 'end'); assert.equal(E.k, 1); assert.equal(E.why, 'dead'); assert.equal(E.rank, 1); assert.ok(E.rec); assert.ok(E.sum.xp > 0); f.s.send(f.p, { t: 'gg', a: 'board' }); f.s.run(0.1); const b = last(f.p, 'board'); assert.equal(b.solo.rank, 1); assert.ok(b.solo.list[0].me); assert.equal(b.party.list.length, 0);
  const w2 = { now: f.s.w.now }, saved = JSON.parse(JSON.stringify(gogaeState(f.s.w))); restoreGogae(w2, saved); assert.equal(gogaeState(w2).solo.length, 1); restoreGogae(w2, { wk: 'x', solo: [1] }); assert.equal(f.s.errors.length, 0);
});

test('시간이 다 되면 끝나고, 스스로 나올 수도 있다', () => {
  const f = go(start()); picks(f); till(f, 'fight'); f.p.graceUntil = 1e18; f.s.run(GOGAE.sec + 3); assert.equal(last(f.p, 'end').why, 'time'); assert.ok(!f.p.run);
  go(f); f.s.send(f.p, { t: 'trialLeave' }); f.s.run(0.2); assert.equal(last(f.p, 'end').why, 'quit'); assert.equal(f.s.errors.length, 0);
});

test('레벨과 싸움터의 끝: 40부터 떠나고, 금줄 밖으로는 나갈 수 없다', () => {
  const f = start(1, 39); f.s.send(f.p, { t: 'gg', a: 'go' }); f.s.run(0.2); assert.ok(!f.p.run);
  const g = go(start()); picks(g); till(g, 'fight'); const { x, z } = g.p.run.gg; for (let i = 0; i < 60; i++) { g.s.send(g.p, { t: 'move', x: g.p.x + 0.3, z: g.p.z, r: 0, m: 1 }); g.s.run(0.05); } assert.ok(Math.hypot(g.p.x - x, g.p.z - z) <= GOGAE.R + 0.7);
});

test('주가 바뀌면 지난주의 상을 한 번 받는다', () => {
  const g = cleanGogae({ best: 12, wk: '2020-01-06', wf: 12 }); assert.ok(rollGogaeWeek(g, Date.UTC(2020, 0, 14))); assert.equal(g.last, 12); assert.equal(g.wf, 0); assert.ok(!rollGogaeWeek(g, Date.UTC(2020, 0, 14)));
  const f = start(); Object.assign(f.p.gg, { wk: weekKey(f.s.w.now), last: 12, best: 12 }); const gold = f.p.gold; f.s.send(f.p, { t: 'gg', a: 'claim' }); f.s.run(0.1); assert.equal(f.p.gold - gold, gogaeWeek(12).gold); assert.equal(f.p.gg.last, 0); const g2 = f.p.gold; f.s.send(f.p, { t: 'gg', a: 'claim' }); f.s.run(0.1); assert.equal(f.p.gold, g2);
  assert.deepEqual(cleanGogae({ best: 'x', ms: -3, wk: 5 }), cleanGogae(null)); assert.ok(NPC_BY_ID.tteok_dusk.roles.includes('gogae')); assert.ok(ACT_BY_ID.gogae);
});

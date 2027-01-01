// 귀문: 전투력으로 정하는 단, 주마다 바뀌는 문, 넋과 문지기, 쓰러짐과 시간, 상과 귀문패, 새기기, 나갔다 돌아오기
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../sim.js';
import {
  GWI, CARVE, FLAME_IDS, GWI_FIRST, GWI_SHOP, WOE_AT, gwiPower, gwiStage, gwiOpen, gwiJump, gwiWeek, lordOf, woesOf, gwiDef, gwiPay, gwiNewTok, gwiWeekPay, cleanGwi, rollGwiWeek, gwiLeft, canCarve, carveList,
} from '../../shared/gwimun.js';
import { CURSES } from '../../shared/curses.js';
import { MONSTERS } from '../../shared/monsters.js';
import { ITEMS } from '../../shared/items.js';
import { NPC_BY_ID } from '../../shared/world.js';
import { ACT_BY_ID } from '../../shared/guide.js';
import { weekKey } from '../../shared/trial.js';
import { gwiState, restoreGwi, gwiCheat, powerNow } from '../../server/game/gwimun.js';
import { damagePlayer } from '../../server/game/combat.js';
import { killMonster } from '../../server/game/monsters.js';

const msgs = (p, s) => p.out.filter((m) => m.t === 'gwi' && m.s === s), last = (p, s) => msgs(p, s).at(-1);
const start = (n = 1, lv = 38) => { const s = new Sim(), ps = Array.from({ length: n }, (_, i) => s.join(['swordsman', 'archer', 'mage', 'assassin'][i], lv, [900 + i * 2, 900])); for (const p of ps) p.graceUntil = 1e18; s.run(0.3); return { s, ps, p: ps[0] }; };
const go = (f, n = 1) => { f.s.send(f.p, { t: 'gwi', a: 'go', n }); f.s.run(0.1); assert.ok(f.p.run?.gwi, '귀문으로 들어갔다'); return f; };
const till = (f, st, sec = 12) => { for (let i = 0; i < sec * 20 && f.p.run?.state !== st; i++) f.s.run(0.05); assert.equal(f.p.run?.state, st); };
const cheat = (f, ...a) => { gwiCheat(f.s.w, f.p, a); f.s.run(0.1); };
const count = (p, id) => p.inv.reduce((n, x) => n + (x?.id === id ? x.n : 0), 0);

test('단: 꾸준히 세지고, 내 전투력에 맞는 단까지는 처음부터 열려 있다', () => {
  for (let n = 2; n <= GWI.max; n++) { const k = gwiPower(n) / gwiPower(n - 1); assert.ok(k > 1.05 && k < 1.11, `${n} ${k}`); }
  for (const n of [1, 7, 19, 50, 120]) assert.equal(gwiStage(gwiPower(n)), n); assert.equal(gwiStage(10), 1);
  assert.ok(gwiStage(121333) >= 17 && gwiStage(121333) <= 20, '레벨 38, 전투력 12만은 열여덟 단 언저리'); assert.equal(gwiOpen({ open: 30 }, 121333), 30); assert.equal(gwiOpen(cleanGwi(null), 121333), gwiStage(121333));
  assert.deepEqual([gwiJump(200), gwiJump(100), gwiJump(3)], [3, 2, 1]);
});

test('세기는 레벨이 아니라 단으로 정해진다', () => {
  for (const id of Object.keys(MONSTERS).filter((k) => gwiWeek('2030-01-07').kinds.includes(k))) { const a = gwiDef(id, 10, 31), b = gwiDef(id, 10, 50), c = gwiDef(id, 11, 31), d = gwiDef(id, 10, 31, { heads: 4 }); assert.equal(a.hp, b.hp); assert.equal(a.atk, b.atk); assert.ok(c.hp > a.hp && c.atk > a.atk); assert.ok(d.hp > a.hp * 2 && d.atk === a.atk); }
});

test('이번 주의 귀문: 모두에게 같고 주가 바뀌면 달라진다', () => {
  const key = (wk) => { const W = gwiWeek(wk); return [W.v.id, W.kinds, W.lords, W.woes].join('|'); }, seen = new Set(); assert.equal(key('2030-01-07'), key('2030-01-07'));
  for (let i = 0; i < 20; i++) { const W = gwiWeek('week' + i); seen.add(key('week' + i)); assert.equal(new Set(W.kinds).size, W.kinds.length); assert.ok(W.kinds.every((m) => MONSTERS[m] && !MONSTERS[m].boss)); assert.ok(W.lords.every((m) => MONSTERS[m].boss)); assert.equal(new Set(W.woes).size, WOE_AT.length); assert.ok(W.woes.every((c) => CURSES[c])); assert.notEqual(lordOf(W, 1), lordOf(W, 2)); assert.equal(Object.keys(woesOf(W, 9)).length, 0); assert.equal(Object.keys(woesOf(W, 30)).length, 3); }
  assert.ok(seen.size > 15);
});

test('넋을 모으면 문지기가 나오고, 쓰러뜨리면 문이 닫힌다', () => {
  const f = go(start()), run = f.p.run; assert.equal(last(f.p, 'in').k, 1); till(f, 'fight'); assert.ok(run.mons.size >= GWI.alive - 1); const m = [...run.mons][0], soul = run.soul; killMonster(f.s.w, m, f.p); f.s.run(0.1); assert.ok(run.soul > soul);
  cheat(f, 'soul', '100'); till(f, 'lord', 4); assert.equal(run.lord.type, lordOf(run.W, 1)); f.s.run(1); const gold = f.p.gold; killMonster(f.s.w, run.lord, f.p); f.s.run(0.1); assert.equal(run.state, 'over');
  const W = last(f.p, 'won'); assert.ok(W.fresh && W.full && W.lead); assert.equal(W.jump, 3); assert.equal(W.rank, 1); assert.equal(f.p.gwi.best, 1); assert.ok(f.p.gold > gold); assert.ok(W.items.some((x) => ITEMS[x.id].type === 'equip' && x.r >= 3)); assert.equal(f.p.gwi.tok, W.tok); assert.equal(gwiLeft(f.p.gwi, f.p.gwi.day), GWI.daily - 1);
  f.s.send(f.p, { t: 'gwi', a: 'next', n: 2 }); f.s.run(0.1); assert.equal(run.n, 2); assert.equal(run.state, 'ready'); f.s.send(f.p, { t: 'trialLeave' }); f.s.run(0.2); assert.ok(!f.p.run); assert.equal(last(f.p, 'end').why, 'quit'); assert.equal(f.s.errors.length, 0);
});

test('쓰러지면 시간이 줄고 다시 일어난다. 시간이 다 되면 못 닫은 것이다', () => {
  const f = go(start()), run = f.p.run; till(f, 'fight'); const end = run.end; f.p.graceUntil = 0; damagePlayer(f.s.w, 0, f.p, 1e9); f.s.run(0.1); assert.ok(f.p.dead); assert.equal(end - run.end, GWI.fallCut * 1000); assert.equal(last(f.p, 'fall').id, f.p.id);
  f.s.run(GWI.riseSec + 0.3); assert.ok(!f.p.dead); assert.ok(f.p.run === run); run.end = f.s.w.now + 200; f.p.graceUntil = 1e18; f.s.run(0.5); assert.equal(run.state, 'over'); assert.ok(last(f.p, 'lost')); assert.equal(f.p.gwi.best, 0); assert.equal(f.s.errors.length, 0);
});

test('넋불: 닿으면 힘을 얻고 사라진다', () => {
  const f = go(start()), run = f.p.run; till(f, 'fight'); cheat(f, 'flame'); const q = run.flames[0]; assert.ok(FLAME_IDS.includes(q.k)); f.p.x = q.x; f.p.z = q.z; f.s.run(0.15); assert.equal(run.flames.length, 0); assert.equal(last(f.p, 'gone').by, f.p.id); assert.ok(f.p.buffs.some((b) => b.id === 'gwi_' + q.k)); assert.equal(f.s.errors.length, 0);
});

test('열리지 않은 단과 낮은 레벨은 막고, 하루의 몫이 끝나면 조금만 준다', () => {
  const low = start(1, 29); low.s.send(low.p, { t: 'gwi', a: 'go', n: 1 }); low.s.run(0.2); assert.ok(!low.p.run);
  const f = start(), top = gwiOpen(f.p.gwi, powerNow(f.p)); f.s.send(f.p, { t: 'gwi', a: 'go', n: top + 1 }); f.s.run(0.2); assert.ok(!f.p.run); go(f, top);
  for (let i = 0; i < GWI.daily + 1; i++) { till(f, 'fight'); cheat(f, 'win'); const W = last(f.p, 'won'); assert.equal(!!W.full, i < GWI.daily); if (i < GWI.daily) f.s.send(f.p, { t: 'gwi', a: 'next', n: top }); f.s.run(0.1); }
  const a = gwiPay(20, 38, true), b = gwiPay(20, 38, false); assert.ok(a.gold > b.gold * 3 && a.tok > b.tok && !b.gear); assert.equal(gwiNewTok(5, 9), 0); assert.equal(f.s.errors.length, 0);
});

test('첫 상과 주간 상: 가방이 가득 차면 나중에 받는다', () => {
  for (const F of GWI_FIRST) for (const [id] of F.items) assert.ok(ITEMS[id], id); for (const o of GWI_SHOP) assert.ok(ITEMS[o.id], o.id); assert.equal(gwiWeekPay(0), null); assert.ok(gwiWeekPay(20).gold > gwiWeekPay(10).gold);
  const f = start(); Object.assign(f.p.gwi, { best: 25, wk: weekKey(f.s.w.now), last: 12 }); const keep = [...f.p.inv]; f.p.inv.fill({ id: 'w_sword_1', r: 0, e: 0 }); f.s.send(f.p, { t: 'gwi', a: 'board' }); f.s.run(0.1); assert.equal(f.p.gwi.ms, 0);
  f.p.inv.splice(0, f.p.inv.length, ...keep); f.s.send(f.p, { t: 'gwi', a: 'board' }); f.s.run(0.1); assert.equal(f.p.gwi.ms, 31); assert.ok(count(f.p, 'c_back_gwi') || f.p.inv.some((x) => x?.id === 'c_back_gwi'));
  const gold = f.p.gold; f.s.send(f.p, { t: 'gwi', a: 'claim' }); f.s.run(0.1); assert.equal(f.p.gold - gold, gwiWeekPay(12).gold); assert.equal(f.p.gwi.tok, gwiWeekPay(12).tok); f.s.send(f.p, { t: 'gwi', a: 'claim' }); f.s.run(0.1); assert.equal(f.p.gold - gold, gwiWeekPay(12).gold); assert.equal(f.s.errors.length, 0);
});

test('귀문패: 바꾸기와 고유 능력 새기기', () => {
  const f = start(); f.p.gwi.tok = 200; const o = GWI_SHOP[0], had = count(f.p, o.id); f.s.send(f.p, { t: 'gwi', a: 'buy', i: 0 }); f.s.run(0.1); assert.equal(count(f.p, o.id) - had, o.n); assert.equal(f.p.gwi.tok, 200 - o.tok);
  const it = { id: 'w_sword_5', r: 4, e: 10, u: 'thunder' }; f.p.eq = { ...f.p.eq, weapon: it }; f.p.gold = CARVE.gold * 2; assert.ok(canCarve(it)); assert.ok(!canCarve({ id: 'w_sword_5', r: 3, e: 10 })); const u = carveList(it)[0], tok = f.p.gwi.tok;
  f.s.send(f.p, { t: 'gwi', a: 'carve', k: 'weapon', u: 'undying_x' }); f.s.run(0.1); assert.equal(f.p.eq.weapon.u, 'thunder'); f.s.send(f.p, { t: 'gwi', a: 'carve', k: 'weapon', u }); f.s.run(0.1); assert.equal(f.p.eq.weapon.u, u); assert.equal(f.p.eq.weapon.e, 10); assert.equal(f.p.gwi.tok, tok - CARVE.tok); assert.equal(f.p.gold, CARVE.gold);
  f.p.gwi.tok = 0; f.s.send(f.p, { t: 'gwi', a: 'buy', i: 0 }); f.s.send(f.p, { t: 'gwi', a: 'carve', k: 'weapon', u: 'thunder' }); f.s.run(0.1); assert.equal(f.p.eq.weapon.u, u); assert.equal(f.s.errors.length, 0);
});

test('순위와 저장: 더 높이, 더 빨리. 이상한 기록은 씻어 낸다', () => {
  const f = start(); f.p.gwi.open = 3; go(f, 3); till(f, 'fight'); cheat(f, 'win'); f.s.send(f.p, { t: 'gwi', a: 'board' }); f.s.run(0.1); const b = last(f.p, 'board'); assert.equal(b.solo.rank, 1); assert.ok(b.solo.list[0].me); assert.equal(b.party.list.length, 0);
  const w2 = { now: f.s.w.now }; restoreGwi(w2, JSON.parse(JSON.stringify(gwiState(f.s.w)))); assert.equal(gwiState(w2).solo.length, 1); restoreGwi(w2, { wk: 'x', solo: [1] }); assert.equal(gwiState(w2).solo.length, 1);
  assert.deepEqual(cleanGwi({ best: 'x', ms: -3, wk: 5, tok: NaN }), cleanGwi(null)); const g = cleanGwi({ wk: '2030-01-07', wn: 9, ws: 100 }); assert.ok(rollGwiWeek(g, Date.UTC(2030, 0, 16))); assert.equal(g.last, 9); assert.equal(g.wn, 0);
  assert.ok(NPC_BY_ID[GWI.npc].roles.includes('gwimun')); assert.ok(ACT_BY_ID.gwimun); assert.equal(f.s.errors.length, 0);
});

test('함께: 파티에 묻고, 나갔다 돌아와도 이어진다. 이끌던 사람이 떠나면 다음 사람이 고른다', () => {
  const f = start(2), [a, b] = f.ps, { s } = f; s.send(a, { t: 'partyReq', id: b.id }); s.run(0.1); s.send(b, { t: 'partyAns', id: a.id, ok: true }); s.run(0.1);
  s.send(a, { t: 'gwi', a: 'go', n: 1 }); s.run(0.1); assert.equal(last(b, 'req').k, 1); s.send(b, { t: 'trialAns', ok: true }); s.run(0.1); assert.ok(a.run?.gwi && a.run === b.run); const run = a.run; assert.equal(run.size, 2); till(f, 'fight'); assert.ok(run.mons.size > GWI.alive);
  s.w.removePlayer(b); s.run(1); assert.equal(run.state, 'fight'); assert.ok(run.mem.some((x) => !x.p)); cheat(f, 'win'); assert.equal(last(a, 'won').party, 1); assert.equal(s.errors.length, 0);
});

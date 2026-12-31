// 합동기: 동료·요괴의 재주에 이어 쓰면 터진다. 때를 맞추면 더 세고, 짝마다 하나씩 다르다
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../sim.js';
import { DUO, DUOS, DUO_IDS, DUO_FX, cleanDuo, duoOf, duosFor, petDuo } from '../../shared/duo.js';
import { MATE_IDS } from '../../shared/mates.js';
import { CLASSES } from '../../shared/classes.js';
import { PETS, PET_IDS, PET, PET_AT } from '../../shared/pets.js';
import { PATTERN_IDS } from '../../shared/talisman.js';
import { duoOpen, duoCast, fire } from '../../server/game/duo.js';
import { joinMate } from '../../server/game/mates.js';
import { joinPet } from '../../server/game/pets.js';

const X = -170, Z = 245, calm = (m, hp = 1e7) => { m.atkReady = m.atkReady.map(() => Infinity); m.hp = m.mhp = hp; return m; };
const pair = (cls = 'swordsman', mate = 'ari', lv = 20) => { const s = new Sim(), p = s.join(cls, lv, [X, Z]); joinMate(s.w, p, mate); s.run(0.3); const m = calm(s.mob('dokkaebi', X, Z + 4)); m.target = p.id; m.state = 'chase'; return { s, p, m, e: p.band[0] }; };
const act = { id: CLASSES.swordsman.skills[0] };

test('자료: 동료 다섯과 직업 다섯, 요괴의 여섯 기운마다 하나씩, 이름과 꼴이 있다', () => {
  assert.equal(DUO_IDS.length, 5 * 5 + 6); assert.equal(new Set(DUO_IDS.map((k) => DUOS[k].name)).size, DUO_IDS.length);
  for (const m of MATE_IDS) for (const c of Object.keys(CLASSES)) assert.ok(duoOf(m, c), m + c); for (const k of PATTERN_IDS) assert.ok(petDuo(k)); for (const id of PET_IDS) assert.ok(petDuo(PETS[id].pat));
  for (const k of DUO_IDS) { const d = DUOS[k]; assert.ok(DUO_FX[d.fx] && d.line.length <= 48 && /^#[0-9a-f]{6}$/.test(d.c), k); }
  for (const c of Object.keys(CLASSES)) { assert.equal(duosFor(c).length, 11); assert.ok(new Set(MATE_IDS.map((m) => duoOf(m, c).fx)).size >= 3, c + ' 는 동료마다 꼴이 다르다'); }
  const sum = Object.values(DUO_FX).map((f) => f.hits.reduce((a, h) => a + h[1], 0)); assert.ok(Math.max(...sum) / Math.min(...sum) < 1.4, `꼴마다 세기가 비슷하다 ${sum}`);
  assert.deepEqual(cleanDuo({ sol_archer: 3.7, x: 1, constructor: 5, pet_fire: -1 }), { sol_archer: 3 }); assert.deepEqual(cleanDuo('x'), {});
});

test('재주에 이어 기술을 쓰면 터진다. 때를 맞추면 더 세고, 자동사냥은 조금 약하다', () => {
  const run = (wait, au) => { const { s, p, m, e } = pair(); duoOpen(s.w, p, e, m); assert.equal(s.got(p, 'duo').at(-1).s, 'open'); s.run(wait); s.w.now = s.t; s.clear(p); const hp = m.hp; duoCast(s.w, p, act, au); const f = s.got(p, 'duo', (x) => x.s === 'fire').at(-1); assert.ok(f, '터짐'); s.run(2.4); assert.deepEqual(s.errors, []); return { p: f.p, dealt: s.got(p, 'hit', (h) => h.g === m.id && h.k === 'fx_duo').length, out: hp - m.hp, me: p, s }; };
  const good = run(DUO.beat, false), late = run(2.4, false), auto = run(DUO.beat, true); assert.equal(good.p, 1); assert.equal(late.p, 0); assert.equal(auto.p, 0, '자동사냥은 한마음이 되지 않는다'); assert.ok(good.dealt >= 5);
  assert.equal(good.me.duo.ari_swordsman, 1); assert.ok(good.me.gold >= DUO.first); assert.equal(good.s.got(good.me, 'duo', (x) => x.s === 'did')[0].fresh, 1); assert.ok(good.me.deeds.cnt.duoFine === 1 && good.me.deeds.cnt.duoNew === 1);
  assert.ok(DUO.perfect > 1 && DUO.auto < 1);
});

test('틈이 지나면 닫히고, 한 번 터뜨리면 한참 뒤에야 다시 열린다. 기본 공격은 셈하지 않는다', () => {
  const { s, p, m, e } = pair(); duoOpen(s.w, p, e, m); s.w.now = s.t; duoCast(s.w, p, { basic: true }, false); assert.ok(p.duoWin); s.run(DUO.sec + 1); s.w.now = s.t; duoCast(s.w, p, act, false); assert.equal(s.got(p, 'duo', (x) => x.s === 'fire').length, 0);
  s.run(DUO.retry); s.w.now = s.t; p.duoWin = null; p.duoAt = 0; duoOpen(s.w, p, e, m); duoCast(s.w, p, act, false); assert.equal(s.got(p, 'duo', (x) => x.s === 'fire').length, 1); p.duoWin = null; duoOpen(s.w, p, e, m); assert.equal(p.duoWin, null, '쉬는 동안'); assert.deepEqual(s.errors, []);
});

test('싸우다 보면 저절로 틈이 열린다: 동료의 재주, 다섯 단계가 된 요괴의 재주', () => {
  const { s, p, m } = pair('swordsman', 'sol'); s.run(25, () => { p.hp = p.stats.mhp; p.lastCombatAt = s.w.now; p.hitId = m.id; return s.got(p, 'duo', (x) => x.s === 'open').length > 0; }); assert.ok(s.got(p, 'duo', (x) => x.s === 'open').some((x) => x.k === 'sol_swordsman'));
  const t = new Sim(), q = t.join('mudang', 20, [X, Z]); joinPet(t.w, q, 'wolf'); const n = calm(t.mob('dokkaebi', X, Z + 4)); n.target = q.id; n.state = 'chase';
  const wait = () => t.run(22, () => { q.hp = q.stats.mhp; q.lastCombatAt = t.w.now; q.hitId = n.id; return t.got(q, 'duo').length > 0; }); wait(); assert.equal(t.got(q, 'duo').length, 0, '아직 어리다'); q.pets.own.wolf.xp = PET_AT[PET.duo - 1]; wait(); assert.equal(t.got(q, 'duo')[0].k, 'pet_' + PETS.wolf.pat); assert.deepEqual([...s.errors, ...t.errors], []);
});

test('모든 합동기가 탈 없이 터지고, 세기가 서로 비슷하다', () => {
  const by = {}; for (const k of DUO_IDS) {
    const d = DUOS[k], { s, p, m, e } = pair(d.cls || 'swordsman', d.mate || 'sol'); p.stats.crit = 0; p.band.length = 0; m.target = 0; p.hp = p.stats.mhp * 0.5; const hp = p.hp; fire(s.w, p, d, d.mate ? e : { pet: 'wolf', id: 9, gone: false }, m, false, 1); s.run(2.4); assert.deepEqual(s.errors, [], k); assert.ok(m.hp < 1e7, k); by[k] = (1e7 - m.hp) / p.stats.atk; if (d.heal) assert.ok(p.hp > hp, k); if (d.fx === 'seal') assert.ok(m.weakUntil > 0);
  }
  const v = Object.values(by); assert.ok(Math.max(...v) / Math.min(...v) < 2.2, JSON.stringify(by));
});

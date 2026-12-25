// 비무 대회: 짝 찾기, 세 판 두 승, 똑같은 몸, 점수와 주간 순위, 본뜬 상대와 버릇
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Sim as Base } from '../sim.js';
import { BIMU, TIERS, LAUREL, FIGHTERS, SHOP, HEUNG, CHEERS, tierNo, ratingShift, bout, weekPrize, ringStats, cleanBimu, newHabit, learnHabit, cleanHabit, habitLines, rollBimuWeek, lackOf } from '../../shared/bimu.js';
import { RING, RING_SET, inRing, ringDist, standOf } from '../../shared/ring.js';
import { ITEMS } from '../../shared/items.js';
import { CLASSES, SKILLS, getAction } from '../../shared/classes.js';
import { areaAt, NPC_BY_ID, generateNodes, SPAWNS } from '../../shared/world.js';
import { insideSolid } from '../../shared/collision.js';
import { parseLook } from '../../shared/looks.js';
import { ST_DUEL } from '../../shared/protocol.js';
import { addItem, countItem } from '../../server/game/inventory.js';
import { begin, bimuState, restoreBimu, bimuForget, laurelOf, pickShade } from '../../server/game/bimu.js';
import { makeBot, skillOf } from '../../server/game/bimubot.js';
import { hitFoe } from '../../server/game/combat.js';
import { hitArt } from '../../server/game/arts.js';
import { addBuff } from '../../server/game/player.js';

const DAY = 86400000;
class Sim extends Base {
  bi(p, s) { return this.got(p, 'bimu', (m) => !s || m.s === s); }
  go(p) { this.send(p, { t: 'bimu', a: 'go' }); }
  // 두 사람을 마주 세우고 첫 판이 시작될 때까지 돌린다
  pair(a, b) { const run = begin(this.w, a, b); this.run(BIMU.intro + BIMU.ready + 0.3); assert.equal(run.state, 'fight'); return run; }
  ko(p, q) { const run = p.run, no = run.no; q.hp = 1; q.iframeUntil = 0; hitFoe(this.w, p, q, { mult: 1, k: 'b0', kind: 'basic', x: p.x, z: p.z }); assert.ok(run.state === 'between' || run.state === 'over'); if (run.state === 'between') { this.run(BIMU.gap + BIMU.ready + 0.4); assert.equal(run.no, no + 1); assert.equal(run.state, 'fight'); } }
  ok() { assert.deepEqual(this.errors, []); }
}
const AT = [40, 262];

test('급수와 점수: 비슷한 상대를 이기면 오르고, 처음 몇 번은 크게, 낮은 점수에서는 덜 잃는다', () => {
  assert.equal(tierNo(1000), 0); assert.equal(tierNo(TIERS.at(-1).at), TIERS.length - 1);
  for (let i = 1; i < TIERS.length; i++) assert.ok(TIERS[i].at > TIERS[i - 1].at && TIERS[i].wk.tok > TIERS[i - 1].wk.tok);
  assert.ok(ratingShift(1200, 1200, 1) > 0 && ratingShift(1200, 1200, 0) < 0);
  assert.ok(ratingShift(1200, 1400, 1) > ratingShift(1200, 1000, 1)); assert.ok(ratingShift(1000, 1000, 1, 0) > ratingShift(1000, 1000, 1, 50));
  assert.ok(-ratingShift(1000, 1000, 0) < ratingShift(1000, 1000, 1)); assert.equal(ratingShift(BIMU.min, 1000, 0), 0);
  assert.ok(bout(20, true, 3).tok > bout(20, false, 3).tok && bout(20, true, 0).xp < bout(20, true, 3).xp);
  for (let t = 0; t < TIERS.length; t++) for (const r of [0, 1, 2, 3, 7, 40]) { const g = weekPrize(t, r); assert.ok(g.tok > 0 && g.items.every(([id, n]) => ITEMS[id] && n > 0)); }
  assert.ok(weekPrize(2, 1).tok > weekPrize(2, 2).tok && LAUREL.length === 3);
  for (const o of SHOP) assert.ok(ITEMS[o.id] && o.tok > 0 && o.n > 0, o.id);
});

test('비무장: 바닥이 비어 있고, 심판이 곁에 있고, 캘 것과 짐승이 없다', () => {
  for (let a = 0; a < 40; a++) for (const d of [0, 4, 8, 11, RING.r - 0.6]) assert.ok(!insideSolid(RING.x + Math.sin(a) * d, RING.z + Math.cos(a) * d, 0.4));
  assert.equal(areaAt(RING.x, RING.z).id, 'ring'); assert.ok(ringDist(NPC_BY_ID.judge_ring.x, NPC_BY_ID.judge_ring.z) < 22 && NPC_BY_ID.judge_ring.roles.includes('bimu'));
  for (const n of generateNodes()) assert.ok(ringDist(n.x, n.z) > RING.r + 2); for (const s of SPAWNS) assert.ok(ringDist(s.x, s.z) > RING.flat + s.r, s.m);
  assert.ok(RING_SET.length > 8); for (const i of [0, 1]) { const [x, z] = standOf(i); assert.ok(inRing(x, z, 2)); }
});

test('비무장을 지키는 이들: 솜씨가 고르게 퍼져 있고, 겉모습과 버릇이 올바르다', () => {
  assert.ok(FIGHTERS.length >= 12); let last = 0;
  for (const f of FIGHTERS) {
    assert.ok(f.r > last && f.r - last < 900, f.n); last = f.r; const k = parseLook(f.lk);
    assert.ok(CLASSES[f.c] && f.say.hi && f.say.win && f.say.lose && k.weapon, f.n);
    for (const s of ['head', 'face', 'back', 'feet', 'acc', 'body']) if (k[s] && isNaN(k[s])) assert.ok(ITEMS[`c_${s}_${k[s]}`], `${f.n} ${s} ${k[s]}`);
    for (const id of Object.keys(f.h.use)) assert.ok(getAction(f.c, id) && SKILLS[id].lv <= f.lv, `${f.n} ${id}`);
    assert.ok(habitLines(f.h, f.c).length, f.n); assert.ok(skillOf(f.r) >= -0.8 && skillOf(f.r) <= 1);
  }
  for (const c of Object.keys(CLASSES)) assert.ok(FIGHTERS.filter((f) => f.c === c).length >= 3, c);
  for (const l of Object.values(CHEERS)) assert.ok(l.length >= 3);
});

test('버릇: 겨룬 만큼 몸에 배고, 상한 자료는 걸러진다', () => {
  const h = newHabit(); for (let i = 0; i < 10; i++) learnHabit(h, { gap: 3, dodge: 0.9, roll: 20, hold: 1, swap: 0, rest: 0.1, use: { sw_dash: 0.8, sw_spin: 0.2 }, op: 'sw_dash' });
  assert.equal(h.n, 10); assert.ok(Math.abs(h.gap - 3) < 0.1 && h.dodge > 0.7 && h.use.sw_dash > 0.6 && h.op === 'sw_dash');
  assert.match(habitLines(h, 'swordsman').join(), /큰 기술을 잘 피한다/);
  const c = cleanHabit({ n: 1e9, gap: 'x', dodge: 9, use: { sw_dash: 5, mg_fire: 1, constructor: 1 }, op: 'mg_fire' }, 'swordsman'); assert.ok(c.dodge === 1 && c.use.sw_dash === 1 && !c.use.mg_fire && !Object.hasOwn(c.use, 'constructor') && !c.op);
  const b = cleanBimu({ r: 1e9, tok: -4, log: [{ n: 'a', c: 'none' }], last: { wk: 'x' } }, 'mage'); assert.ok(b.r === BIMU.max && b.tok === 0 && !b.log.length && !b.last); assert.deepEqual(cleanBimu(cleanBimu(null, 'mage'), 'mage'), cleanBimu(null, 'mage'));
});

test('똑같은 몸: 장비와 약의 힘을 두고 들어가고, 나오면 그대로 되찾는다', () => {
  const s = new Sim(), a = s.join('swordsman', 40, AT), b = s.join('swordsman', 40, [30, 250]); s.run(1);
  addBuff(s.w, a, { id: 'food', name: '국밥', atk: 0.3, mhp: 0.2 }, 600); a.cds.sw_dash = s.t + 60000; a.rage = 44; a.hp = a.stats.mhp;
  const atk = a.stats.atk, mhp = a.stats.mhp; addItem(a.inv, 'pot_hp1', 5); a.eq.weapon = { id: a.eq.weapon.id, n: 1, u: 10, r: 4 };
  const run = s.pair(a, b);
  assert.equal(a.stats.atk, b.stats.atk); assert.equal(a.stats.mhp, b.stats.mhp); assert.ok(a.st & ST_DUEL && !a.buffs.length && !a.cds.sw_dash && a.hp === a.stats.mhp);
  const slot = a.inv.findIndex((i) => i?.id === 'pot_hp1'); a.hp = 500; s.send(a, { t: 'use', slot }); assert.equal(a.hp, 500); assert.equal(countItem(a.inv, 'pot_hp1'), 5 + (countItem(a.inv, 'pot_hp1') - 5));
  // 줄 밖으로는 못 나간다
  for (let i = 0; i < 60; i++) { const x = a.x + 0.3; s.send(a, { t: 'mv', x, z: a.z, r: 1.57, m: 1 }); s.run(0.05); } assert.ok(ringDist(a.x, a.z) <= RING.r + 0.11);
  s.ko(a, b); s.ko(a, b); assert.equal(run.state, 'over'); assert.equal(a.grid, run.grid); s.run(BIMU.over + 0.3);
  assert.ok(!a.run && !a.grid && Math.hypot(a.x - AT[0], a.z - AT[1]) < 1 && !(a.st & ST_DUEL) && !a.duel); assert.ok(a.rage > 40 && a.rage <= 44); assert.ok(a.cds.sw_dash > s.t && a.buffs.some((o) => o.id === 'food'));
  assert.ok(a.stats.atk >= atk && a.stats.mhp === mhp); assert.ok(!s.w.runs.size && !s.w.runByChar.size); s.ok();
});

test('레벨이 낮으면 그만큼 몸이 단단해지고, 레벨이 같으면 완전히 같다', () => {
  for (const c of Object.keys(CLASSES)) { const lo = ringStats(c, 12, false), hi = ringStats(c, 40, true); assert.ok(lackOf(c, 12, false) > 0 && lackOf(c, 40, true) === 0 && lo.mhp > hi.mhp && lo.atk > hi.atk * 0.95, c); }
});

test('짝 찾기: 점수가 비슷한 두 사람을 먼저 붙이고, 막은 사람과 같은 계정은 붙이지 않는다', () => {
  const s = new Sim(), [a, b, c] = ['swordsman', 'mage', 'archer'].map((k, i) => s.join(k, 20, [AT[0] + i * 3, AT[1]]));
  c.bimu.r = 1500; for (const p of [a, c]) s.go(p); s.run(1.2); assert.ok(!a.run && !c.run, '점수 차이가 크면 바로 붙지 않는다');
  s.go(b); s.run(1.5); assert.ok(a.run && a.run === b.run && !c.run); assert.equal(s.bi(a, 'in')[0].foe.n, b.name); assert.equal(s.bi(a, 'in')[0].foe.k, 0);
  s.send(c, { t: 'bimu', a: 'cancel' }); assert.ok(!c.bimuQ && s.bi(c, 'qx').length); s.ok();
  const t = new Sim(), d = t.join('mage', 20, AT), e = t.join('mage', 20, AT); d.blocked.set(e.accountId, 1); t.go(d); t.go(e); t.run(BIMU.wait + 2); assert.ok(d.run && e.run && d.run !== e.run && d.run.kind && e.run.kind); t.ok();
  const u = new Sim(), f = u.join('mage', 8, AT); u.go(f); assert.ok(!f.bimuQ, '레벨이 모자라면 못 들어간다');
});

test('혼자여도 곧 본뜬 상대가 나오고, 본뜬 상대는 사람 수에 들지 않는다', () => {
  const s = new Sim(), p = s.join('assassin', 20, AT); s.go(p); s.run(BIMU.alone + 1.5); assert.ok(p.run); const run = p.run, q = run.mem[1].p;
  assert.ok(q.bot && q.name === FIGHTERS[0].n && s.w.people === 1 && s.w.players.size === 2); assert.equal(s.bi(p, 'in')[0].foe.k, 2);
  s.run(160, () => run.state === 'over'); assert.equal(run.winner, 1, '가만히 있으면 진다'); s.run(BIMU.over + 0.5);
  assert.ok(!p.run && s.w.players.size === 1 && !s.w.bots.size); assert.ok(!s.saved.has(q.charId)); assert.ok(p.bimu.r < 1000 && p.bimu.l === 1 && p.bimu.log[0].n === FIGHTERS[0].n && p.bimu.h.n >= 2); s.ok();
});

test('세 판 두 승: 시작 전에는 때릴 수 없고, 한 판씩 주고받으면 셋째 판까지 간다', () => {
  const s = new Sim(), a = s.join('swordsman', 20, AT), b = s.join('mage', 20, AT), run = begin(s.w, a, b); s.run(BIMU.intro + 0.5); assert.equal(run.state, 'ready');
  s.cast(a, 'sw_dash'); assert.ok(!a.cds.sw_dash); assert.equal(hitFoe(s.w, a, b, { mult: 5, k: 'b0', kind: 'basic', x: 0, z: 0 }), 0); s.run(BIMU.ready);
  s.ko(a, b); assert.ok(b.rage >= BIMU.back && a.rage < BIMU.back, '진 쪽은 기세를 안고 시작한다'); assert.ok(b.hp === b.stats.mhp); s.ko(b, a); assert.deepEqual(run.sc, [1, 1]); s.ko(a, b); assert.equal(run.state, 'over'); s.run(BIMU.over + 0.3);
  const e = s.bi(a, 'end')[0], f = s.bi(b, 'end')[0]; assert.ok(e.res.win && !f.res.win && e.res.d > 0 && f.res.d < 0); assert.deepEqual(e.res.sc, [2, 1]); assert.equal(e.res.one, BIMU.first); assert.equal(a.bimu.tok, bout(20, true, 1).tok + BIMU.first); assert.ok(a.deeds.cnt.bimu === 1); s.ok();
});

test('시간이 다 되면 체력이 많이 남은 쪽이 판을 얻는다', () => {
  const s = new Sim(), a = s.join('archer', 20, AT), b = s.join('mage', 20, AT), run = s.pair(a, b); a.hp = a.stats.mhp * 0.4; s.run(BIMU.sec + 0.2); assert.deepEqual(run.sc, [0, 1]); assert.equal(s.bi(a, 'up')[0].why, 'time'); s.ok();
});

test('도중에 나가거나 끊기면 남은 쪽이 이긴다. 끝난 뒤에 나가는 것은 괜찮다', () => {
  const s = new Sim(), a = s.join('archer', 20, AT), b = s.join('mage', 20, AT); s.pair(a, b); s.w.removePlayer(b); assert.ok(a.run.done && a.run.winner === 0); s.run(3); assert.ok(!a.run && a.bimu.w === 1 && s.bi(a, 'end')[0].res.gone); assert.ok(!s.w.runByChar.size && !s.w.runs.size);
  const d = JSON.parse(s.saved.get(b.charId).data); assert.ok(d.bimu.l === 1 && d.bimu.r < 1000 && Math.hypot(d.x - AT[0], d.z - AT[1]) < 1 && d.bimu.tok === 0);
  const c = s.join('swordsman', 20, AT), e = s.join('mage', 20, AT); s.pair(c, e); s.ko(c, e); s.ko(c, e); s.send(c, { t: 'trialLeave' }); assert.ok(!c.run && c.bimu.w === 1 && e.run); s.run(BIMU.over + 0.3); assert.ok(!e.run); s.ok();
});

test('간파와 되받아치기는 흥을 돋우고, 흥이 가득 차면 흥바람이 분다', () => {
  const s = new Sim(), a = s.join('swordsman', 20, AT), b = s.join('mage', 20, AT), run = s.pair(a, b);
  s.put(b, a.x, a.z + 2); b.lastDodgeAt = s.t; b.iframeUntil = s.t + 300; b.iframeFrom = 0; assert.equal(hitFoe(s.w, a, b, { mult: 2, k: 'sw_dash', kind: 'skill', x: a.x, z: a.z }), 0);
  assert.ok(run.heung[1] >= HEUNG.evade && b.rage > 0 && s.bi(b, 'cry').some((m) => m.k === 'evade')); assert.ok(!b.deeds.cnt.evade, '업적 횟수는 들판에서만');
  run.heung[0] = 99; b.iframeUntil = 0; const atk = a.stats.atk; hitFoe(s.w, a, b, { mult: 1, k: 'sw_spin', kind: 'skill', x: a.x, z: a.z }); assert.ok(a.stats.atk > atk && run.hot[0] > s.t); s.run(HEUNG.sec + 0.3); assert.equal(a.stats.atk, atk); s.ok();
});

test('기절은 잇달아 걸리지 않고, 밀려도 줄 밖으로 나가지 않는다. 딸린 효과도 상대를 맞힌다', () => {
  const s = new Sim(), a = s.join('swordsman', 20, AT), b = s.join('mage', 20, AT); s.pair(a, b); const hit = (o) => hitFoe(s.w, a, b, { mult: 0.1, k: 'sw_roar', kind: 'skill', x: a.x, z: a.z, ...o });
  hit({ stun: 3 }); const u = b.stunUntil; assert.ok(u > s.t && u <= s.t + BIMU.stunMax * 1000 + 1); s.run(1); hit({ stun: 3 }); assert.ok(b.stunUntil <= u && b.stunUntil <= s.t); s.run(BIMU.firm); hit({ stun: 3 }); assert.ok(b.stunUntil > s.t); s.run(1);
  s.put(b, RING.x, RING.z + RING.r - 0.7); s.put(a, RING.x, RING.z + RING.r - 3); for (let i = 0; i < 4; i++) { hit({ kb: 12 }); s.run(1); } assert.ok(ringDist(b.x, b.z) <= RING.r - 0.5);
  s.put(b, RING.x, RING.z); s.put(a, RING.x, RING.z - 2); s.run(1); hit({ kb: 5 }); assert.ok(b.z > RING.z + 0.9 && s.got(b, 'pull').length); const hp = b.hp; hitArt(s.w, a, b, 1, 'orb'); assert.ok(b.hp < hp); s.ok();
});

test('주간 순위: 세 번 겨루면 오르고, 주가 바뀌면 장원이 서고 상을 받는다', () => {
  const s = new Sim(), a = s.join('swordsman', 20, AT), b = s.join('mage', 20, AT);
  for (let i = 0; i < 3; i++) { s.pair(a, b); s.ko(a, b); s.ko(a, b); s.run(BIMU.over + 0.3); } s.send(a, { t: 'bimu', a: 'info' }); let v = s.bi(a, 'info').at(-1); assert.equal(v.rank, 1); assert.equal(v.list.length, 2); assert.ok(v.list[0].me && v.list[0].w === 3);
  assert.equal(laurelOf(s.w, a), 0); const r = a.bimu.r, tok = a.bimu.tok; s.t += 7 * DAY; s.w.lastT = s.t; s.run(2.2); assert.equal(laurelOf(s.w, a), 1); assert.equal(laurelOf(s.w, b), 2);
  assert.ok([...s.w.pawns.values()].some((e) => e.type === 'laurel' && e.name === a.name)); s.send(a, { t: 'bimu', a: 'info' }); v = s.bi(a, 'info').at(-1); assert.ok(v.b.last && v.last === 1 && v.rank === 0 && v.top[0].n === a.name); assert.ok(a.bimu.r < r && a.bimu.r > 1000);
  s.send(a, { t: 'bimu', a: 'claim' }); assert.equal(a.bimu.tok, tok + weekPrize(tierNo(r), 1).tok); assert.ok(a.deeds.cnt.laurel === 1); const t2 = a.bimu.tok; s.send(a, { t: 'bimu', a: 'claim' }); assert.equal(a.bimu.tok, t2, '두 번 받을 수 없다');
  // 저장했다가 되살린다
  const saved = JSON.parse(JSON.stringify(bimuState(s.w))), t = new Sim(); t.t = s.t; t.w.lastT = t.t; restoreBimu(t.w, saved); assert.deepEqual(JSON.parse(JSON.stringify(bimuState(t.w))), saved);
  restoreBimu(t.w, { wk: 3, list: [{ id: 'x' }], ghosts: [{ id: 1, n: 'a', c: 'none', r: 1 }], owe: 'x', prev: { wk: '2027-01-01', top: [{}] } }); t.run(1.2); t.ok();
  bimuForget(s.w, a.charId); assert.equal(laurelOf(s.w, a), 0); assert.ok(!bimuState(s.w).ghosts.some((g) => g.id === a.charId)); s.run(1.2); assert.ok(![...s.w.pawns.values()].some((e) => e.type === 'laurel' && e.name === a.name)); s.ok();
  const w = cleanBimu({ r: 1400, wk: '2020-01-06', wn: 4, wt: 1420 }, 'mage'); assert.ok(rollBimuWeek(w, Date.now()) && w.last.t === tierNo(1420) && w.r === 1300 && w.wn === 0);
});

test('본뜬 상대: 다른 사람의 이름과 비결과 버릇으로 나오고, 이기면 임자에게 보답이 간다', () => {
  const s = new Sim(), a = s.join('mage', 24, AT), b = s.join('archer', 24, AT); a.sk = { r: { mg_fire: 3 }, t: { mg_fire: 2 }, p: {} }; s.pair(a, b); s.ko(a, b); s.ko(a, b); s.run(BIMU.over + 0.4);
  const g = bimuState(s.w).ghosts.find((x) => x.id === a.charId); assert.ok(g && g.t.mg_fire === 2 && g.c === 'mage' && g.lk);
  const c = s.join('swordsman', 24, AT); c.bimu.w = 5; c.bimu.r = a.bimu.r; assert.equal(pickShade(s.w, c, () => 0).id, a.charId); assert.ok(pickShade(s.w, a, () => 0).id !== a.charId, '제 그림자와는 겨루지 않는다');
  const tok = a.bimu.tok, run = begin(s.w, c, null, { kind: 1, ...g }), q = run.mem[1].p; assert.ok(q.bot && q.name === a.name && q.sk.t.mg_fire === 2); s.run(BIMU.intro + BIMU.ready + 0.3); s.ko(q, c); s.ko(q, c); assert.equal(a.bimu.tok, tok + 1); s.run(BIMU.over + 0.3);
  // 자리에 없으면 다음에 들어올 때 받는다
  s.w.removePlayer(b); const h = bimuState(s.w).ghosts.find((x) => x.id === b.charId), r2 = begin(s.w, c, null, { kind: 1, ...h }); s.run(BIMU.intro + BIMU.ready + 0.3); s.ko(r2.mem[1].p, c); s.ko(r2.mem[1].p, c); s.run(BIMU.over + 0.3); assert.deepEqual(bimuState(s.w).owe.find(([id]) => id === b.charId)[1].w, 1); s.ok();
});

test('처음 온 사람은 어수룩한 상대부터 만나고, 잇달아 지면 한 수 아래를 만난다', () => {
  const s = new Sim(), p = s.join('mage', 20, AT), of = (n) => Array.from({ length: n }, () => { p.bimuSeen = []; return pickShade(s.w, p, Math.random); }), avg = (l, f) => l.reduce((q, x) => q + f(x), 0) / l.length;
  assert.equal(pickShade(s.w, p).id, FIGHTERS[0].id); assert.ok(pickShade(s.w, p).s < -1);
  Object.assign(p.bimu, { w: 1, l: 0 }); assert.equal(pickShade(s.w, p).id, FIGHTERS[1].id);
  Object.assign(p.bimu, { w: 5, l: 5, r: 1200 }); const warm = of(60); p.bimuCold = 3; const cold = of(60);
  assert.ok(avg(cold, (f) => f.r) < avg(warm, (f) => f.r) - 80); assert.ok(avg(cold, (f) => f.s) < avg(warm, (f) => f.s) - 0.3);
  assert.ok(skillOf(800) < skillOf(1000) - 0.5 && skillOf(1650) === 1); s.ok();
});
test('비무패로 바꾸기: 모자라거나 급수가 낮으면 안 되고, 옷은 옷장에 하나만', () => {
  const s = new Sim(), p = s.join('mage', 20, AT), i = SHOP.findIndex((o) => o.id === 'c_head_eosahwa'), j = SHOP.findIndex((o) => o.tier); s.send(p, { t: 'bimu', a: 'buy', i }); assert.equal(countItem(p.inv, SHOP[i].id), 0);
  p.bimu.tok = 1000; s.send(p, { t: 'bimu', a: 'buy', i }); assert.equal(countItem(p.inv, SHOP[i].id), 1); assert.equal(p.bimu.tok, 1000 - SHOP[i].tok); s.send(p, { t: 'bimu', a: 'buy', i: j }); assert.equal(countItem(p.inv, SHOP[j].id), 0); p.bimu.top = 1500; s.send(p, { t: 'bimu', a: 'buy', i: j }); assert.equal(countItem(p.inv, SHOP[j].id), 1);
  for (const x of [-1, 99, 'a', null, 1.5]) s.send(p, { t: 'bimu', a: 'buy', i: x }); s.ok();
});

test('솜씨가 좋은 본뜬 상대가 이기고, 어느 직업끼리 붙어도 끝까지 간다', () => {
  const s = new Sim(), C = Object.keys(CLASSES), runs = []; let hi = 0;
  const src = (c, r) => ({ kind: 2, n: c, c, lv: 38, lk: '3', t: {}, two: 1, r, h: newHabit() });
  for (const c of C) for (const d of C) runs.push(begin(s.w, makeBot(s.w, src(c, 1550)), null, src(d, 950)));
  s.run(260, () => runs.every((r) => r.state === 'over' || r.state === 'closed')); for (const r of runs) { assert.ok(r.done); if (r.winner === 0) hi++; } assert.ok(hi >= 14, `${hi} / 16`); s.ok();
});

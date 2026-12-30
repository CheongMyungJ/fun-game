// 동료: 자료가 맞는지, 어디에 몇이 따라오는지, 함께 싸우고 쓰러지고 정이 드는지
import test from 'node:test';
import assert from 'node:assert/strict';
import { MATES, MATE_IDS, ARTS, BOND, BOND_AT, BOND_MAX, BOND_GIVES, BOND_NAMES, GIFT, GIFT_ITEMS, MATE, bondRank, bondNext, giftValue, mateKit, mateLook, mateSeats } from '../../shared/mates.js';
import { CLASSES, SKILLS } from '../../shared/classes.js';
import { QUEST_BY_ID, QUESTS } from '../../shared/quests.js';
import { ITEMS, RECIPES } from '../../shared/items.js';
import { parseLook } from '../../shared/looks.js';
import { COATS } from '../../shared/horses.js';
import { DUNGEON } from '../../shared/dungeons.js';
import { sanitizeMates, joinMate } from '../../server/game/mates.js';
import { killMonster } from '../../server/game/monsters.js';
import { hurtPawn } from '../../server/game/pawns.js';
import { addBuff } from '../../server/game/player.js';
import { roomPos } from '../../shared/dungeons.js';
import { NPC_BY_ID } from '../../shared/world.js';
import { Sim } from '../sim.js';

const X = -170, Z = 245;       // 평평한 들
const own = (...ids) => ({ mates: { own: Object.fromEntries(ids.map(([id, xp = 0]) => [id, { xp }])), on: ids.map(([id]) => id).slice(0, 2) } });
const calm = (m, hp) => { m.atkReady = m.atkReady.map(() => Infinity); if (hp) m.hp = m.mhp = hp; return m; };      // 때리지 않는 몬스터
const clean = (s) => assert.deepEqual(s.errors.filter((e) => /동료|mates|TypeError|ReferenceError/.test(e)), []);

test('동료 자료: 생김새, 기술, 말, 임무가 모두 이어져 있다', () => {
  assert.equal(new Set(MATE_IDS.map((id) => MATES[id].cls)).size, 5, '다섯 직업이 고루 있다');
  for (const id of MATE_IDS) {
    const d = MATES[id], q = QUEST_BY_ID[d.quest];
    assert.ok(CLASSES[d.cls]); assert.equal(q.reward.mate, id); assert.equal(d.story.length, BOND_MAX);
    for (const lk of d.look) { const L = parseLook(lk); assert.ok(L.body && L.weapon, id + ' 차림'); assert.ok(L.fc, id + ' 얼굴'); }
    assert.notEqual(d.look[0], d.look[1]);
    for (const k of d.kit) assert.ok(ARTS[k.k] || CLASSES[d.cls].skills.includes(k.k) || CLASSES[d.cls].ult === k.k, `${id} 기술 ${k.k}`);
    assert.ok(mateKit(id, 1).length >= 1 && mateKit(id, 3).length > mateKit(id, 2).length, id + ' 3단계에 새 기술');
    for (const k of ['join', 'fight', 'strong', 'kill', 'hurt', 'down', 'rise', 'ownerDown', 'warn', 'dungeon', 'boss', 'ride', 'rain', 'snow', 'fog', 'night', 'town', 'idle', 'like', 'gift', 'up'])
      assert.ok(d.say[k]?.length && d.say[k].every((t) => t.length <= 40), `${id} 말 ${k}`);
    const [coat, tack] = d.horse.split('.'); assert.ok(COATS[coat] && ['1', '2', '3'].includes(tack), id + ' 말');
    assert.ok(GIFT_ITEMS.includes(d.like)); assert.equal(giftValue(id, d.like), GIFT.like);
  }
  assert.equal(new Set(MATE_IDS.map((id) => MATES[id].like)).size, 5, '좋아하는 음식이 서로 다르다');
  for (const f of GIFT_ITEMS) assert.ok(ITEMS[f] && RECIPES.some((r) => r.out.id === f), f + ' 는 만들 수 있다');
  assert.equal(QUESTS.filter((q) => q.reward.mate).length, 5);
  assert.ok(BOND_NAMES.length === BOND_MAX && BOND_GIVES.length === BOND_MAX && BOND_AT.length === BOND_MAX);
  assert.deepEqual([bondRank(0), bondRank(79.9), bondRank(80), bondRank(1e9)], [1, 1, 2, 5]);
  assert.deepEqual(bondNext(100), [20, 220]); assert.equal(bondNext(BOND_AT.at(-1)), null);
});

test('자리: 던전에서는 사람과 동료를 합쳐 네 명을 넘지 않고, 혼자일 때 가장 많이 온다', () => {
  for (let n = 1; n <= DUNGEON.max; n++) { const s = mateSeats(n); assert.equal(s.length, n); assert.ok(n + s.reduce((a, b) => a + b, 0) <= MATE.crew); }
  assert.deepEqual(mateSeats(1), [2]);
});

test('저장된 것을 믿지 않고 고쳐 읽는다', () => {
  assert.deepEqual(sanitizeMates(undefined), { own: {}, on: [] });
  const m = sanitizeMates({ own: { sol: { xp: 1e9, day: 5, n: 99 }, constructor: { xp: 1 }, 없는이: { xp: 3 }, bawu: 'x' }, on: ['sol', 'sol', 'bawu', '__proto__', 'yeoul'] });
  assert.deepEqual(Object.keys(m.own), ['sol']); assert.equal(m.own.sol.xp, BOND_AT.at(-1)); assert.ok(m.own.sol.n <= GIFT.perDay); assert.deepEqual(m.on, ['sol']);
});

test('들판에서는 길동무 한 사람만 따라오고, 고르고 쉬게 할 수 있다', () => {
  const s = new Sim(), p = s.join('swordsman', 12, [X, Z]);
  assert.equal(p.band.length, 0);
  joinMate(s.w, p, 'sol'); joinMate(s.w, p, 'sol'); joinMate(s.w, p, 'bawu'); joinMate(s.w, p, 'yeoul'); s.run(0.3);
  assert.deepEqual(p.mates.on, ['sol', 'bawu']); assert.deepEqual(p.band.map((e) => e.mate), ['sol']);
  assert.equal(p.out.filter((m) => m.t === 'mateNew').length, 3);
  const enter = p.out.filter((m) => m.t === 'enter').flatMap((m) => m.e).find((e) => e.mt === 'sol'); assert.ok(enter && enter.own === p.id && enter.lk === mateLook('sol', 1));
  s.send(p, { t: 'mateGo', id: 'yeoul', slot: 0 }); s.run(0.2);
  assert.deepEqual(p.mates.on, ['yeoul', 'sol']); assert.deepEqual(p.band.map((e) => e.mate), ['yeoul']);
  for (const bad of [{ id: 'geumeum', slot: 0 }, { id: '__proto__', slot: 0 }, { id: 'sol', slot: 7 }, { id: 5, slot: 0 }]) s.send(p, { t: 'mateGo', ...bad });
  assert.deepEqual(p.mates.on, ['yeoul', 'sol']);
  s.send(p, { t: 'mateGo', id: 'yeoul', slot: -1 }); s.send(p, { t: 'mateGo', id: 'sol', slot: -1 }); s.run(0.2);
  assert.equal(p.band.length, 0);
  clean(s);
});

test('주인을 따라 걷고, 멀리 옮겨 가면 곁으로 온다', () => {
  const s = new Sim(), p = s.join('archer', 12, [X, Z], own(['bawu'])), e = p.band[0], d = () => Math.hypot(e.x - p.x, e.z - p.z);
  assert.ok(d() < 4);
  let far = 0;
  for (let i = 0; i < 80; i++) { s.put(p, p.x + 0.32, p.z); p.mv = 1; p.r = Math.PI / 2; s.run(0.05); if (i > 30) far = Math.max(far, p.x - e.x); }
  assert.ok(far < 3, `나란히 달린다 ${far}`); p.mv = 0; s.run(3); assert.ok(d() < 5, `곁에 섬 ${d()}`);
  s.w.teleport(p, 0, 226); assert.ok(Math.hypot(p.band[0].x - 0, p.band[0].z - 226) < 6);
  clean(s);
});

test('가만히 있는 몬스터는 건드리지 않고, 싸움이 붙으면 거든다', () => {
  const s = new Sim(), p = s.join('swordsman', 14, [X, Z], own(['geumeum', 300])), m = calm(s.mob('boar', X, Z + 14), 4000);      // 눈에는 보이지만 아직 덤비지 않는 거리
  s.run(4); assert.equal(m.state, 'idle'); assert.equal(m.hp, m.mhp, '먼저 건드리지 않는다');
  s.put(p, m.x, m.z - 1.6); p.r = 0; s.cast(p, 'b0', 0); s.run(0.6);
  const mine = m.dmgBy.get(p.id) || 0; assert.ok(mine > 0);
  s.run(6, () => m.dead);
  assert.ok(m.dead || (m.dmgBy.get(p.id) || 0) > mine, '동료의 몫이 주인에게 쌓인다');
  assert.ok(![...m.dmgBy.keys()].some((k) => k !== p.id), '동료 이름으로는 쌓이지 않는다');
  clean(s);
});

test('쓰러지면 한참 뒤에 다시 일어난다', () => {
  const s = new Sim(), p = s.join('mage', 12, [X, Z], own(['sol'])), e = p.band[0], m = s.mob('boar', X, Z + 30);
  e.iframeUntil = 0; hurtPawn(s.w, e, m.id, 1e6, 1, 12); s.run(0.2);
  assert.ok(e.dead && !e.gone); assert.equal(p.band[0], e);
  s.run(MATE.riseSec - 2); assert.ok(e.dead);
  s.run(3); assert.ok(!e.dead && e.hp >= e.mhp * 0.55); assert.ok(p.out.some((x) => x.t === 'revive' && x.id === e.id));
  clean(s);
});

test('여울은 다친 주인을 고쳐 준다', () => {
  const s = new Sim(), p = s.join('swordsman', 14, [X, Z], own(['yeoul', 900])); s.mob('boar', X, Z + 25);
  p.hp = p.stats.mhp * 0.3; const hp = p.hp; s.run(4);
  assert.ok(p.out.some((x) => x.t === 'mateHeal' && x.to === p.id)); assert.ok(p.hp > hp + p.stats.mhp * 0.05); clean(s);
});

test('아리의 굿판: 안에 선 우리 편의 공격력이 오르고, 내 굿판이 있으면 겹치지 않는다', () => {
  const s = new Sim(), p = s.join('swordsman', 20, [X, Z], own(['ari'])), e = p.band[0], atk = p.stats.atk, m = calm(s.mob('boar', X, Z + 3), 1e6);
  s.cast(p, 'b0', s.face(p, m)); s.run(3);
  const zn = s.w.zones.find((z) => z.k === 'gut'); assert.ok(zn && zn.mate === e && zn.p === p); assert.ok(p.out.some((x) => x.t === 'cast' && x.id === e.id && x.k === 'mu_gut'));
  assert.ok(Math.abs(p.stats.atk / atk - 1 - ARTS.gut.atk(1)) < 0.03, `${p.stats.atk} / ${atk}`); assert.ok(p.buffs.some((b) => b.id === 'mgut'));
  s.run(1.1); assert.ok(Math.abs(e.atk / (p.stats.atk * MATES.ari.f.atk) - 1) < 0.02, '아리도 함께 세진다');
  addBuff(s.w, p, { id: 'gut', name: '굿판', atk: 0.15 }, 3); p.buffs = p.buffs.filter((b) => b.id !== 'mgut'); s.run(1.5); assert.ok(!p.buffs.some((b) => b.id === 'mgut'), '더 센 굿판이 있으면 물러난다');
  s.put(p, X, Z - 40); s.run(3); assert.equal(p.stats.atk, atk, '벗어나면 사라진다');
  s.send(p, { t: 'mateGo', id: 'ari', slot: -1 }); s.run(0.5); assert.ok(!s.w.zones.length, '아리가 쉬면 굿판도 걷힌다'); clean(s);
});

test('아리의 살 날리기: 3단계에 열리고, 맞은 적은 더 아프게 맞으며, 더 센 것을 덮어쓰지 않는다', () => {
  for (const xp of [0, BOND_AT[2]]) {
    const s = new Sim(), p = s.join('archer', 20, [X, Z], own(['ari', xp])), m = calm(s.mob('boar', X, Z + 6), 1e6);
    s.cast(p, 'b0', s.face(p, m)); let pct = 0; s.run(12, () => { if (s.t < m.weakUntil) pct = m.weakPct; return false; });
    assert.equal(p.out.some((x) => x.t === 'mateSal' && x.to === m.id), xp > 0); assert.equal(pct, xp ? ARTS.sal.weak(3) : 0); clean(s);
  }
  const s = new Sim(), p = s.join('archer', 20, [X, Z], own(['ari', BOND_AT[2]])), m = calm(s.mob('boar', X, Z + 6), 1e6); m.weakUntil = s.t + 1e6; m.weakPct = 0.3;
  s.cast(p, 'b0', s.face(p, m)); s.run(8); assert.equal(m.weakPct, 0.3); assert.ok(!p.out.some((x) => x.t === 'mateSal')); clean(s);
});

test('무당의 굿판과 아리의 굿판은 서로 걷지 않고, 아리의 굿판에서는 신이 되풀이되지 않는다', () => {
  const s = new Sim(), p = s.join('mudang', 30, [X, Z], own(['ari'])), m = calm(s.mob('boar', X, Z + 3), 1e6);
  s.cast(p, 'b0', s.face(p, m)); s.run(2); const mine = s.w.zones.find((z) => z.mate); assert.ok(mine);
  s.cast(p, 'mu_jang', s.face(p, m)); s.run(2); assert.ok(!p.out.some((x) => x.t === 'fx' && x.f === 'godecho'), '되울림은 내 굿판에서만');
  s.cast(p, 'mu_gut', 0); s.run(1); assert.ok(s.w.zones.includes(mine) && s.w.zones.some((z) => z.k === 'gut' && !z.mate)); clean(s);
});

test('정: 함께 싸우면 들고, 단계마다 힘이 붙고, 음식은 하루 세 번', () => {
  const s = new Sim(), p = s.join('swordsman', 12, [X, Z], own(['sol', BOND_AT[1] - 0.1])), e = p.band[0], crit = p.stats.crit, atk = e.atk;
  const m = s.mob('boar', X, Z + 3, { lv: 12 }); m.dmgBy.set(p.id, 5); killMonster(s.w, m, p); s.run(0.2);
  assert.equal(bondRank(p.mates.own.sol.xp), 2); assert.ok(p.stats.crit > crit, '곁에 있으면 힘이 된다'); assert.ok(e.atk > atk);
  assert.ok(p.out.some((x) => x.t === 'mateUp' && x.m === 'sol' && x.r === 2)); assert.ok(BOND.kill >= 0.5);
  p.inv[30] = { id: 'food_ssuk', n: 9 }; const was = p.mates.own.sol.xp, n = () => p.inv.reduce((a, it) => a + (it?.id === 'food_ssuk' ? it.n : 0), 0), n0 = n();
  for (let i = 0; i < 5; i++) { s.send(p, { t: 'mateGift', id: 'sol', item: 'food_ssuk' }); s.run(0.6); }
  assert.equal(n0 - n(), GIFT.perDay); assert.equal(Math.round(p.mates.own.sol.xp - was), GIFT.perDay * GIFT.like);
  s.send(p, { t: 'mateGift', id: 'sol', item: 'pot_hp1' }); s.send(p, { t: 'mateGift', id: 'bawu', item: 'food_ssuk' }); assert.equal(n0 - n(), GIFT.perDay);
  s.send(p, { t: 'mateGo', id: 'sol', slot: -1 }); s.run(0.2); assert.equal(p.stats.crit, crit, '쉬면 힘도 사라진다');
  clean(s);
});

test('단짝이 되면 옷을 갈아입고, 한 식구는 필살기를 잇는다', () => {
  const s = new Sim(), p = s.join('assassin', 20, [X, Z], own(['bawu', BOND_AT[3] - 1])), e = p.band[0]; p.inv[30] = { id: 'food_fish', n: 3 };
  s.send(p, { t: 'mateGift', id: 'bawu', item: 'food_fish' }); s.run(0.3);
  assert.equal(e.look, MATES.bawu.look[1]); assert.ok(p.out.some((x) => x.t === 'look' && x.id === e.id)); clean(s);
  const s2 = new Sim(), q = s2.join('assassin', 20, [X, Z], own(['geumeum', BOND_AT[4]])), f = q.band[0]; const w = calm(s2.mob('boar', X, Z + 3), 1e6);
  q.rage = 100; s2.cast(q, CLASSES.assassin.ult, s2.face(q, w)); s2.run(4);
  assert.ok(q.out.some((x) => x.t === 'cast' && x.id === f.id && x.k === CLASSES.assassin.ult), '이어서 필살기'); clean(s2);
});

test('던전: 혼자면 둘이 따라오고 몬스터가 조금 튼튼해진다. 시련에는 못 들어온다', () => {
  const hp = [];
  for (const ids of [[], [['sol', 300], ['bawu', 300]]]) {
    const s = new Sim(), p = s.join('swordsman', 14, null, own(...ids)); s.run(5); s.send(p, { t: 'dunGo', d: 'temple', hard: false, solo: true }); s.run(0.3);
    assert.ok(p.run?.dun); assert.equal(p.band.length, ids.length); p.graceUntil = s.t + 1e9;
    const [x, z] = roomPos(p.run.dun, 1); s.put(p, x, z + 6); s.run(2.5);
    const m = [...p.run.mons][0]; if (m) hp.push(m.mhp);
    for (const e of p.band) assert.equal(e.run, p.run);
    if (ids.length) { s.run(14); assert.ok([...p.run.mons].some((q) => q.hp < q.mhp) || p.out.some((q) => q.t === 'die'), '동료가 싸운다'); s.send(p, { t: 'dunLeave' }); s.run(6); if (!p.run) assert.equal(p.band.length, 1); }
    clean(s);
  }
  assert.ok(hp.length < 2 || hp[1] > hp[0] * 1.1 && hp[1] < hp[0] * 1.6, String(hp));
  const s = new Sim(), p = s.join('swordsman', 14, null, own(['sol'], ['bawu'])); s.run(5); assert.equal(p.band.length, 1);
  s.send(p, { t: 'trialGo', f: 1, solo: true }); s.run(0.5); assert.ok(p.run && !p.run.dun); assert.equal(p.band.length, 0); clean(s);
});

test('떠나면 함께 사라지고, 정은 저장된다', () => {
  const s = new Sim(), a = s.join('swordsman', 12, [X, Z], own(['sol', 123.4])), b = s.join('mage', 12, [X + 4, Z]), e = a.band[0]; s.run(0.3);
  assert.ok(b.out.some((m) => m.t === 'enter' && m.e.some((x) => x.id === e.id)), '남에게도 보인다');
  s.w.removePlayer(a); s.run(0.3);
  assert.ok(e.gone); assert.ok(b.out.some((m) => m.t === 'leave' && m.ids.includes(e.id)));
  const data = s.saved.get(1)?.data; const d = typeof data === 'string' ? JSON.parse(data) : data; assert.equal(Math.round(d.mates.own.sol.xp * 10) / 10, 123.4); assert.deepEqual(d.mates.on, ['sol']);
  clean(s);
});

test('임무를 마치면 그 사람이 따라나선다', () => {
  for (const id of MATE_IDS) {
    const q = QUEST_BY_ID[MATES[id].quest], n = NPC_BY_ID[q.turnIn || q.giver];
    const s = new Sim(), p = s.join('swordsman', q.lv, [n.x + 2, n.z]);
    if (q.prereq) p.q.done.push(q.prereq);
    s.send(p, { t: 'qAccept', id: q.id }); assert.ok(p.q.active[q.id], q.id + ' 받기');
    p.q.active[q.id] = q.obj.map((o) => o.n); q.obj.forEach((o, i) => { if (o.item) p.inv[30 + i] = { id: o.item, n: o.n }; }); s.send(p, { t: 'qTurnIn', id: q.id }); s.run(2.5);
    assert.ok(p.q.done.includes(q.id)); assert.ok(p.mates.own[id]); assert.equal(p.band[0].mate, id);
    assert.ok(p.out.some((m) => m.t === 'mateSay' && m.m === id && MATES[id].say.join.includes(m.txt)), id + ' 첫마디');
    clean(s);
  }
});

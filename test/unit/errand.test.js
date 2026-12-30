// 임무 현장: 자취, 이름난 놈, 길동무, 뒤밟기, 수수께끼, 되찾기, 나르기, 지키기
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../sim.js';
import { QUESTS, QUEST_BY_ID, SCENE_TYPES, RIDDLES, objectiveLabel, questReward, currentObj } from '../../shared/quests.js';
import { MONSTERS, ELITES } from '../../shared/monsters.js';
import { NPC_BY_ID, walkable, inTown } from '../../shared/world.js';
import { ITEMS } from '../../shared/items.js';
import { DUNGEONS } from '../../shared/dungeons.js';
import { insideSolid } from '../../shared/collision.js';
import { killMonster } from '../../server/game/monsters.js';
import { dayKey } from '../../shared/daily.js';
import { MAX_LEVEL } from '../../shared/constants.js';

const give = (s, p, id) => { const q = QUEST_BY_ID[id]; p.q.active[id] = q.obj.map(() => 0); };
const sc = (s, p, id) => s.w.scenes.get(p.id + ':' + id);
const props = (s, type) => [...s.w.pawns.values()].filter((e) => e.type === type && e.kind === 'o' && e.usable !== false && !e.gone);
const touch = (s, p, e, sec = 3) => { s.put(p, e.x + 1.4, e.z); p.mv = 0; s.send(p, { t: 'touch', id: e.id }); s.run(sec, () => !p.gather); };
// 손에 닿는 현장의 몬스터를 모두 쓰러뜨린다
const slayAll = (s, p, scene) => { for (const m of [...scene.mons]) if (!m.dead) killMonster(s.w, m, p); };
const tireless = (s, p) => { p.stats.mhp = 1e6; p.hp = 1e6; };
// 남은 표시가 없는지 본다(끝난 직후의 한 틱까지 돌린 뒤)
const clean = (s) => { s.run(0.6); for (const p of s.w.players.values()) assert.deepEqual(s.staleScenes(p), [], '남은 표시'); };
const lines = (s, p) => s.got(p, 'sc', (m) => m.s === 'line').map((m) => m.txt);

test('임무 자료: 자리마다 걸어갈 수 있고 이름이 모두 있다', () => {
  const at = (q, x, z, what) => { assert.ok(walkable(x, z), `${q.id} ${what} (${x},${z}) 걸을 수 없는 곳`); assert.ok(!insideSolid(x, z, 0.4), `${q.id} ${what} (${x},${z}) 막힌 곳`); };
  const seen = new Set();
  for (const q of QUESTS) {
    assert.ok(!seen.has(q.id)); seen.add(q.id);
    assert.ok(NPC_BY_ID[q.giver] && NPC_BY_ID[q.turnIn], q.id);
    if (q.prereq) assert.ok(QUEST_BY_ID[q.prereq], q.id);
    for (const [id] of questReward(q, 20).items || []) assert.ok(ITEMS[id], `${q.id} ${id}`);
    for (const o of q.obj) {
      assert.ok(objectiveLabel(o), q.id + ' ' + o.type); assert.ok(o.n > 0);
      if (o.type === 'dungeon') assert.ok(o.hard || DUNGEONS[o.id]);
      if (!SCENE_TYPES.has(o.type)) continue;
      if (o.pts) { if (o.type !== 'act') assert.equal(o.pts.length, o.n, q.id); for (const [x, z] of o.pts) { at(q, x, z, o.type); assert.ok(o.type === 'act' || !inTown(x, z), q.id); } }
      if (o.say && o.type !== 'act') assert.equal(o.say.length, o.n, q.id);
      if (o.at) at(q, ...o.at, o.type);
      if (o.path) for (let i = 1; i < o.path.length; i++) {
        const [ax, az] = o.path[i - 1], [bx, bz] = o.path[i], n = Math.ceil(Math.hypot(bx - ax, bz - az));
        for (let k = 0; k <= n; k++) at(q, ax + (bx - ax) * k / n, az + (bz - az) * k / n, 'path');
      }
      for (const f of o.foes || []) assert.ok(MONSTERS[f.find((v) => typeof v === 'string')], q.id);
      if (o.type === 'slay') assert.ok(MONSTERS[o.m] && (MONSTERS[o.m].boss || ELITES[o.elite]), q.id);
      if (o.type === 'steal') assert.ok(MONSTERS[o.foe], q.id);
      if (o.type === 'courier') assert.ok(NPC_BY_ID[o.to] && MONSTERS[o.foe[0]], q.id);
    }
  }
  for (const [q, ...a] of RIDDLES) { assert.ok(q.endsWith('?')); assert.equal(new Set(a).size, 3); }
});

test('자취 쫓기: 하나를 살피면 다음 것이 나타나고, 다 살피면 이름난 놈이 나온다', () => {
  const s = new Sim(), p = s.join('swordsman', 6, [-165, 126]), other = s.join('archer', 6, [-160, 126]);
  tireless(s, p); give(s, p, 'm3'); s.run(1.2);
  for (let i = 0; i < 4; i++) {
    const [e] = props(s, 'trace'); assert.ok(e, '자취 ' + i);
    s.run(0.3); assert.ok(p.known.has(e.id)); assert.ok(!other.known.has(e.id), '남에게는 보이지 않는다');
    touch(s, p, e);
    assert.equal(p.q.active.m3[0], i + 1);
  }
  s.put(p, -232, -10); s.run(1.5);
  const m = [...s.w.monsters.values()].find((x) => x.sc);
  assert.ok(m && m.def.name === '애꾸눈 잿빛 늑대'); assert.equal(s.w.entityMsg(m).nm, '애꾸눈');
  killMonster(s.w, m, p); s.run(1.2);
  assert.deepEqual(p.q.active.m3, [4, 1]); assert.equal(s.w.scenes.size, 0); assert.deepEqual(s.errors, []); clean(s);
});

test('등불 잇기: 늦으면 처음부터', () => {
  const s = new Sim(), p = s.join('swordsman', 14, [232, -100]);
  tireless(s, p); give(s, p, 'm11'); s.run(1.2);
  touch(s, p, props(s, 'beacon')[0], 1); assert.equal(p.q.active.m11[0], 1);
  touch(s, p, props(s, 'beacon')[0], 1); assert.equal(p.q.active.m11[0], 2);
  s.run(27); assert.equal(p.q.active.m11[0], 0);
  s.put(p, 232, -100); s.run(7);
  for (let i = 0; i < 5; i++) touch(s, p, props(s, 'beacon')[0], 1);
  assert.equal(p.q.active.m11[0], 5); assert.deepEqual(s.errors, []); clean(s);
});

test('길동무: 가까이 있어야 걷고, 덮치는 놈을 물리치면 끝까지 간다. 쓰러지면 가던 데부터 다시', () => {
  const s = new Sim(), p = s.join('swordsman', 12, [-204, 52]);
  tireless(s, p); give(s, p, 'm8'); s.run(1.5);
  let c = sc(s, p, 'm8'); assert.ok(c.go);
  s.put(p, -150, 80); const d = c.d; s.run(4); assert.ok(c.d - d < 1, '멀면 기다린다');
  s.run(40, () => { s.put(p, c.e.x + 3, c.e.z); return c.mons.size > 0; }); assert.ok(c.mons.size >= 2);
  assert.ok([...c.mons].some((m) => m.target === c.e.id), '길동무도 노린다');
  c.e.hp = 1; s.run(25, () => c.e.dead); assert.ok(c.e.dead); s.run(1); assert.equal(c.mons.size, 0);
  s.run(7); assert.ok(c.at > 30 && !c.e.dead, '덮친 자리 가까이에서 다시 시작');
  const t0 = s.t;
  s.run(150, () => { if (!p.q.active.m8[0]) { s.put(p, c.e.x + 2, c.e.z); slayAll(s, p, c); } return p.q.active.m8[0] === 1; });
  assert.equal(p.q.active.m8[0], 1); assert.ok((s.t - t0) / 1000 < 70); assert.deepEqual(s.errors, []); clean(s);
});

test('현장 표시: 어느 순간에 끝나도 화면에 남지 않고, 멀어진 파티원에게서도 걷힌다', () => {
  for (let k = 0; k < 8; k++) {
    const s = new Sim(), a = s.join('swordsman', 12, [-204, 52]), b = s.join('archer', 12, [-206, 54]);
    tireless(s, a); tireless(s, b); s.send(a, { t: 'partyReq', id: b.id }); s.send(b, { t: 'partyAns', id: a.id, ok: 1 }); s.run(0.2 + k * 0.1);
    give(s, a, 'm8'); give(s, b, 'm8'); s.run(1.5); const c = sc(s, a, 'm8') || sc(s, b, 'm8');
    assert.ok(s.got(b, 'sc', (m) => m.s === 'on').length, '파티원도 본다');
    if (k === 0) { s.put(b, -330, 60); s.run(0.6); assert.deepEqual(s.staleScenes(b), [], '멀어진 사람'); s.put(b, -206, 54); s.run(0.6); assert.ok(c.seen.has(b), '돌아오면 다시 보인다'); }
    c.wave = 9; c.d = c.len - 1.2 - k * 0.11; s.run(4, () => { if (a.q.active.m8[0]) return true; s.put(a, c.e.x + 2, c.e.z); s.put(b, c.e.x - 2, c.e.z); });
    assert.equal(a.q.active.m8[0], 1); s.run(0.6); assert.deepEqual([s.staleScenes(a), s.staleScenes(b)], [[], []], '끝난 때 ' + k); assert.deepEqual(s.errors, []);
  }
});

test('뒤밟기: 돌아볼 때 움직이면 들키고, 멈추면 끝까지 따라간다', () => {
  const s = new Sim(), p = s.join('assassin', 12, [-300, -204]);
  tireless(s, p); give(s, p, 'm9'); s.run(1.5);
  let c = sc(s, p, 'm9');
  const follow = (still) => () => {
    if (p.q.active.m9[0] || c.wait) return true;
    const [x, z] = [c.e.x - Math.sin(Math.atan2(29, -24)) * 0, c.e.z];
    if (c.eye === 0) { const a = Math.atan2(p.x - x, p.z - z), d = Math.hypot(p.x - x, p.z - z); if (d > 14) s.put(p, x + Math.sin(a) * 13, z + Math.cos(a) * 13); p.mv = 1; } else p.mv = still ? 0 : 1;
    return false;
  };
  s.run(60, follow(false)); assert.ok(c.wait, '움직이면 들킨다'); assert.ok(lines(s, p).some((t) => t.includes('들켰습니다')));
  s.put(p, -300, -204); p.mv = 0; s.run(8);
  c = sc(s, p, 'm9'); s.run(120, follow(true)); assert.equal(p.q.active.m9[0], 1);
  assert.equal(p.q.active.m9.length, 3); p.q.active.m9[1] = 1;      // 창호지 엿보기는 acts.test.js 에서
  s.put(p, -216, -262); s.run(2); assert.ok([...s.w.monsters.values()].some((m) => m.def.tag === '둔갑한')); assert.deepEqual(s.errors, []); clean(s);
});

test('수수께끼: 맞히면 다음 장승, 틀리면 장승귀가 나온다', () => {
  const s = new Sim(), p = s.join('mage', 9, [-62, -6]);
  tireless(s, p); give(s, p, 'm7'); s.run(1.2);
  const answer = (right) => {
    touch(s, p, props(s, 'totem')[0], 0.2);
    const ask = s.got(p, 'sc', (m) => m.s === 'ask').at(-1); assert.equal(ask.a.length, 3); assert.equal(ask.ok, undefined, '답을 미리 알려 주지 않는다');
    const ok = ask.a.indexOf(RIDDLES.find((r) => r[0] === ask.q)[1]);
    s.send(p, { t: 'riddle', i: right ? ok : (ok + 1) % 3 }); s.run(0.3);
  };
  answer(false); assert.equal(p.q.active.m7[0], 0); assert.equal(sc(s, p, 'm7').mons.size, 1); s.run(7);
  for (let i = 0; i < 3; i++) answer(true);
  assert.equal(p.q.active.m7[0], 3); assert.deepEqual(s.errors, []); clean(s);
});

test('되찾기: 집어 들면 둘레의 놈들이 덤빈다', () => {
  const s = new Sim(), p = s.join('archer', 8, [190, -70]);
  tireless(s, p); give(s, p, 'm5'); s.run(1.2);
  assert.equal(props(s, 'sack').length, 4);
  const near = props(s, 'sack')[0], m = s.mob('dokkaebi', near.x + 10, near.z + 6); m.nextScan = Infinity;
  touch(s, p, near); assert.equal(p.q.active.m5[0], 1); assert.equal(m.target, p.id);
  p.stats.mhp = p.hp = 1e6; for (const x of [...s.w.monsters.values()]) killMonster(s.w, x, p);
  for (let i = 0; i < 3; i++) { const e = props(s, 'sack')[0]; touch(s, p, e); for (const x of [...s.w.monsters.values()]) if (!x.dead) killMonster(s.w, x, p); }
  assert.equal(p.q.active.m5[0], 4); assert.deepEqual(s.errors, []); clean(s);
});

test('나르기: 무기를 쓰면 내려놓고, 맞으면 금이 가고, 늦으면 처음부터', () => {
  const s = new Sim(), p = s.join('swordsman', 5, [-20, 204]);
  tireless(s, p); give(s, p, 'l11'); s.run(1.2);
  touch(s, p, props(s, 'parcel')[0], 1); assert.equal(p.carry.k, 'pack');
  s.put(p, 10, 160); s.cast(p, 'b0'); s.run(0.4); assert.equal(p.carry, null);
  const [e] = props(s, 'parcel'); assert.ok(e && Math.hypot(e.x - 10, e.z - 160) < 3, '그 자리에 내려놓는다');
  s.run(1); touch(s, p, e, 1); assert.ok(p.carry);
  s.put(p, 30, 120); p.mv = 1; s.run(0.5); assert.ok(sc(s, p, 'l11').mons.size > 0, '길을 막는다');
  const npc = NPC_BY_ID.fisher_lake; s.put(p, npc.x + 3, npc.z + 2); s.run(0.4);
  assert.deepEqual(s.errors, []); assert.equal(p.q.active.l11[0], 1); assert.ok(!p.carry);
  // 늦음
  const r = s.join('archer', 5, [-20, 204]); tireless(s, r); give(s, r, 'l11'); s.run(1.2);
  touch(s, r, props(s, 'parcel')[0], 1); s.run(61); assert.equal(r.carry, null); assert.equal(r.q.active.l11[0], 0);
  s.run(6); assert.equal(props(s, 'parcel').length, 1); assert.deepEqual(s.errors, []); clean(s);
});

test('지키기: 버티면 끝, 무너지면 다시', () => {
  const s = new Sim(), p = s.join('swordsman', 4, [-150, 232]);
  tireless(s, p); give(s, p, 'm2'); p.q.active.m2[0] = 3; s.run(1.2);
  let c = sc(s, p, 'm2'); touch(s, p, props(s, 'gong')[0], 1.2); assert.ok(c.until);
  s.run(60, () => c.wait); assert.ok(c.wait, '내버려 두면 무너진다');
  s.run(6); touch(s, p, props(s, 'gong')[0], 1.2);
  s.run(45, () => { slayAll(s, p, c); return p.q.active.m2[1] === 1; }); assert.equal(p.q.active.m2[1], 1); assert.deepEqual(s.errors, []); clean(s);
});

test('현장은 멀어지면 걷히고, 파티원은 한 현장을 함께 쓴다', () => {
  const s = new Sim(), a = s.join('swordsman', 12, [-204, 52]), b = s.join('archer', 12, [-206, 54]);
  tireless(s, a); tireless(s, b);
  s.send(a, { t: 'partyReq', id: b.id }); s.send(b, { t: 'partyAns', id: a.id, ok: 1 }); s.run(0.2);
  give(s, a, 'm8'); give(s, b, 'm8'); s.run(1.5); assert.equal(s.w.scenes.size, 1);
  const c = [...s.w.scenes.values()][0];
  s.run(120, () => { if (a.q.active.m8[0]) return true; s.put(a, c.e.x + 2, c.e.z); s.put(b, c.e.x - 2, c.e.z); slayAll(s, a, c); return false; });
  assert.equal(a.q.active.m8[0], 1); assert.equal(b.q.active.m8[0], 1);
  s.run(0.6); assert.deepEqual(s.staleScenes(a), [], '마친 사람의 화면'); assert.deepEqual(s.staleScenes(b), [], '함께 마친 파티원의 화면');
  give(s, a, 'r2'); s.put(a, -262, -112); s.run(1.2); assert.equal(s.w.scenes.size, 1);
  s.put(a, 0, 200); s.run(0.3); assert.equal(s.w.scenes.size, 0); s.run(3); assert.equal(s.w.pawns.size, 0); assert.deepEqual(s.errors, []); clean(s);
});

test('되풀이 부탁: 하루에 한 번, 보상은 레벨을 따른다', () => {
  const s = new Sim(), q = QUEST_BY_ID.r2, n = NPC_BY_ID.trader_sanchae, p = s.join('swordsman', 16, [n.x + 2, n.z]);
  s.send(p, { t: 'qAccept', id: 'r2' }); assert.ok(p.q.active.r2);
  p.q.active.r2 = [1]; const xp = p.xp;
  s.send(p, { t: 'qTurnIn', id: 'r2' }); assert.equal(p.q.rep.r2, dayKey(s.t)); assert.ok(!p.q.done.includes('r2')); assert.equal(p.xp - xp, questReward(q, 16).xp);
  s.send(p, { t: 'qAccept', id: 'r2' }); assert.ok(!p.q.active.r2);
  s.t += 86400000; s.run(1.1); s.put(p, n.x + 2, n.z); s.send(p, { t: 'qAccept', id: 'r2' }); assert.ok(p.q.active.r2);
  assert.ok(questReward(q, 25).xp > questReward(q, 16).xp); assert.ok(questReward(q, MAX_LEVEL).xp > 0, '끝 레벨에서는 깨달음이 된다'); assert.equal(currentObj(q, [1]), -1);
});

test('첫 우두머리: 허수아비 밭을 지켜 내면 나타나고, 상으로 고른 옷을 바로 입는다', () => {
  const s = new Sim(), p = s.join('swordsman', 3, [-150, 226]), other = s.join('mage', 3, [-146, 226]);
  tireless(s, p); give(s, p, 'm2'); p.q.active.m2 = [2, 1, 0]; s.run(1.2);
  let c = sc(s, p, 'm2'); assert.ok(c && !c.foe, '한숨 돌릴 틈을 준다');
  s.run(2.2); c = sc(s, p, 'm2'); const m = c.foe;
  assert.equal(m.def.id, 'boarking'); assert.ok(m.def.boss); assert.ok(m.def.poise !== 0);
  assert.ok(s.got(p, 'sc', (x) => x.s === 'boss' && x.m === m.id).length); assert.ok(!s.got(other, 'sc', (x) => x.s === 'boss').length);
  killMonster(s.w, m, p); s.run(0.3);
  assert.deepEqual(p.q.active.m2, [2, 1, 1]);
  const chief = NPC_BY_ID.chief_beomgol; s.put(p, chief.x + 2, chief.z); s.run(0.2);
  s.send(p, { t: 'qTurnIn', id: 'm2' }); assert.ok(p.q.active.m2, '옷을 고르지 않으면 마칠 수 없다');
  s.send(p, { t: 'qTurnIn', id: 'm2', pick: 'c_body_yongpo' }); assert.ok(p.q.active.m2, '목록에 없는 옷은 안 된다');
  s.send(p, { t: 'qTurnIn', id: 'm2', pick: 'c_body_cheollik' });
  assert.ok(p.q.done.includes('m2')); assert.ok(p.dress.own.includes('c_body_cheollik')); assert.equal(p.dress.sel.body, 'c_body_cheollik');
  assert.equal(s.got(p, 'newDress')[0].id, 'c_body_cheollik');
  // 세 벌을 모두 가진 사람은 고르지 않고도 마친다
  give(s, other, 'm2'); other.q.active.m2 = [2, 1, 1]; other.dress.own.push('c_body_dopo', 'c_body_cheollik', 'c_body_night'); s.put(other, chief.x + 2, chief.z); s.run(0.2);
  s.send(other, { t: 'qTurnIn', id: 'm2' }); assert.ok(other.q.done.includes('m2'));
});

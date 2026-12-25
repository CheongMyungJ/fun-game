// 악몽 단계: 새 공격의 셈, 던전과 들판에서 여는 법, 저주, 보상
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../sim.js';
import { MARE, MOVES, MOVES_OF, MARE_FIELD, struck, refuge, dragOf, moveSec, ringAt, wallAt } from '../../shared/mare.js';
import { CURSES, CURSE_IDS, CURSE, weekCurse, rollCurses, curseText } from '../../shared/curses.js';
import { DUNGEONS, DUNGEON_IDS, MODES, lvAt, minAt, recKey, modeOpen, hardLv, dungeonChest, sanitizeDungeon, roomPos } from '../../shared/dungeons.js';
import { MONSTERS, scaleDef } from '../../shared/monsters.js';
import { SPAWNS } from '../../shared/world.js';
import { bitsFor, newRel } from '../../shared/relics.js';
import { startMare, cast, raise, mareOn } from '../../server/game/mare.js';
import { setCurse } from '../../server/game/curse.js';
import { killMonster, removeMonster } from '../../server/game/monsters.js';
import { dodgeCost } from '../../server/game/effects.js';
import { damagePlayer } from '../../server/game/combat.js';

const mare = (p, s) => p.out.filter((m) => m.t === 'mare' && m.s === s);
function ring(id, k, dist = 6, lv = 46) {      // 들판에 허수아비 우두머리를 세우고 그 공격만 쓰게 한다
  const s = new Sim(), p = s.join('swordsman', 50, [40, 80]); s.run(0.3);
  const m = s.mob(id, 40, 80 + dist, {}, { ...scaleDef(MONSTERS[id], lv), attacks: [], speed: 0, leash: 999, aggro: 40 }); m.state = 'chase'; m.target = p.id;
  startMare(s.w, m, { keys: [k], first: 999 }); p.graceUntil = 0; p.hp = p.stats.mhp = 1e6; s.run(0.1); cast(s.w, m, k); s.run(0.05);
  return { s, p, m, M: MOVES[k], a: m.mare.on[0] };
}

test('악몽: 우두머리마다 새 공격이 둘씩 있고, 이름과 안내가 있다', () => {
  for (const d of Object.values(DUNGEONS)) assert.equal(MOVES_OF[d.stages.at(-1).m]?.length, 2, d.id);
  for (const id of Object.keys(MARE_FIELD)) { assert.equal(MOVES_OF[id]?.length, 2, id); assert.ok(SPAWNS.some((x) => x.m === id), id); }
  const used = new Set(Object.values(MOVES_OF).flat()); assert.deepEqual([...used].sort(), Object.keys(MOVES).sort());
  for (const M of Object.values(MOVES)) { assert.ok(M.name && M.line && M.skin, M.id); assert.ok(moveSec(M) > 3 && moveSec(M) <= 40, M.id); if (['rings', 'wall', 'sweep'].includes(M.kind)) assert.ok(M.warn >= 1.3 && M.mult <= 1.4, M.id); }
  // 같은 우두머리의 두 공격은 피하는 법이 다르다
  for (const [id, ks] of Object.entries(MOVES_OF)) assert.notEqual(MOVES[ks[0]].kind, MOVES[ks[1]].kind, id);
});

test('악몽: 고리와 벽은 틈으로 지나가면 맞지 않는다', () => {
  const r = { k: 'mi_bell', x: 0, z: 0, a: [0, 0, 0] }, M = MOVES.mi_bell, walk = (mv, x, z, T) => { let n = 0; for (let t = 0; t < T; t += 0.05) if (struck(mv, x, z, t, x, z, t + 0.05) >= 0) n++; return n; };
  assert.equal(walk(r, 0, 6, 12), 0, '틈'); assert.equal(walk(r, 0, -6, 12), 0, '반대쪽 틈'); assert.equal(walk(r, 6, 0, 12), 3, '틈 밖'); assert.equal(walk(r, 0.3, 0.3, 12), 0, '한가운데');
  assert.ok(Math.abs(ringAt(M, 0, M.warn + 1) - (1 + M.v)) < 1e-9);
  const w = { k: 'ja_tide', x: 0, z: 0, a: [0, 0, 5, -5] }; assert.equal(walk(w, 0, 3, 14), 2); assert.equal(walk(w, 5, 3, 14), 2); assert.equal(walk(w, 12, 3, 14), 3);
  assert.equal(wallAt(MOVES.ja_tide, 0, MOVES.ja_tide.warn), -MOVES.ja_tide.R);
  const d = dragOf({ k: 'ja_whirl', x: 0, z: 0 }, 0, 10, 3); assert.ok(d[1] < -3 && Math.abs(d[0]) < 1e-9); assert.equal(dragOf({ k: 'ja_whirl', x: 0, z: 0 }, 0, 10, 0.2), null); assert.equal(dragOf(r, 0, 5, 2), null);
});

test('악몽: 서버도 같은 셈으로 맞히고, 구르면 고리를 흘린다', () => {
  { const { s, p, m, M, a } = ring('mireuk', 'mi_bell', 6); const g = Math.atan2(p.x - a.x, p.z - a.z); a.a = [g + Math.PI / 2, g + Math.PI / 2, g + Math.PI / 2]; s.run(moveSec(M) + 0.4); assert.equal(s.got(p, 'hit', (x) => x.g === p.id).length, 3); assert.ok(!mareOn(m, s.t)); assert.deepEqual(s.errors, []); }
  { const { s, p, M, a } = ring('mireuk', 'mi_bell', 6); const g = Math.atan2(p.x - a.x, p.z - a.z); a.a = [g, g + Math.PI / 2, g]; s.run(moveSec(M) + 0.4); assert.equal(s.got(p, 'hit', (x) => x.g === p.id).length, 1, '틈이 비낀 고리만'); }
  { const { s, p, M, a } = ring('mireuk', 'mi_bell', 6); const g = Math.atan2(p.x - a.x, p.z - a.z); a.a = [g + 1.57, g, g]; const at = M.warn + 5 / M.v + MARE.lag; s.run(at - 0.2); s.send(p, { t: 'dodge', x: p.x, z: p.z, r: 0 }); s.run(0.6); assert.equal(s.got(p, 'hit', (x) => x.g === p.id).length, 0); assert.ok(s.got(p, 'miss', (x) => x.g === p.id).length); }
});

test('악몽: 안전한 곳 밖은 구르기로도 피할 수 없다. 가짜 등불은 뒤늦게 꺼진다', () => {
  const { s, p, m, M, a } = ring('jangsan', 'jg_voice', 5); const go = mare(p, 'go')[0]; assert.equal(go.pts.length, 3); assert.ok(go.pts.every((q) => q.length === 2), '어느 것이 가짜인지 미리 새지 않는다');
  s.run(M.gone + 0.2); const bad = mare(p, 'gone')[0].i; assert.equal(bad.length, 2); const real = go.pts.find((_, i) => !bad.includes(i));
  const T = (sec) => s.run(a.at / 1000 + sec - s.t / 1000);
  s.put(p, go.pts[bad[0]][0], go.pts[bad[0]][1]); T(M.T); s.send(p, { t: 'dodge', x: p.x, z: p.z, r: 0 }); const hp = p.hp; s.run(0.3); assert.ok(hp - p.hp > p.stats.mhp * 0.6, '가짜 등불');
  s.run(1); p.hp = p.stats.mhp; p.graceUntil = 0; cast(s.w, m, 'jg_voice'); s.run(M.gone + 0.2); const g2 = mare(p, 'go')[1], b2 = mare(p, 'gone')[1].i, ok = g2.pts.find((_, i) => !b2.includes(i)); assert.ok(real && ok); s.put(p, ok[0], ok[1]); s.run(M.T - M.gone + 0.4); assert.ok(p.hp >= p.stats.mhp - 1, '진짜 등불');
});

test('악몽: 구슬이 닿으면 낫고 세지며, 깨뜨리면 사라진다. 불씨는 우두머리의 자세를 흔든다', () => {
  const { s, p, m, M } = ring('gumiho', 'gu_orb', 6); assert.equal(m.mare.orbs.size, 3); m.hp = m.mhp * 0.5; const [e] = [...m.mare.orbs]; assert.equal(e.type, 'mare_orb'); killMonster(s.w, e, p); s.run(0.1); assert.equal(m.mare.orbs.size, 2); assert.equal(s.got(p, 'loot').length, 0, '구슬에는 전리품이 없다');
  s.run(M.d / M.v + 1); assert.equal(m.mare.orbs.size, 0); assert.equal(mare(p, 'eat').length, 2); assert.ok(Math.abs(m.hp / m.mhp - (0.5 + 2 * M.heal)) < 0.01); assert.ok(m.atkMul > 1.1);
  cast(s.w, m, 'gu_orb'); assert.equal(m.mare.orbs.size, 3); removeMonster(s.w, m); assert.equal(m.mare.orbs.size, 0); s.run(0.2); assert.ok(![...s.w.monsters.values()].some((x) => x.type === 'mare_orb' && !x.dead)); assert.ok(mare(p, 'stop').length);
  const q = ring('dokkaebi_boss', 'do_ember', 2.5); assert.deepEqual(mare(q.p, 'go')[0].who, [q.p.id]); q.m.dmgBy.set(q.p.id, 1); q.s.run(q.M.T + 0.1); assert.equal(mare(q.p, 'drop')[0].pts.length, 1); q.s.put(q.p, q.p.x, q.p.z - 8); q.s.run(q.M.fuse + 0.2); assert.equal(q.s.got(q.p, 'hit', (x) => x.g === q.p.id).length, 0); assert.ok(q.m.poise >= q.m.poiseMax * 0.4); assert.equal(mare(q.p, 'back').length, 1);
});

test('악몽: 안내대로 걸으면 피할 길이 있다', () => {
  for (const k of ['fr_ice', 'gu_tail', 'sa_halo', 'he_moon', 'eo_ink', 'ja_whirl']) {
    const { s, p, M } = ring('gumiho', k, 6); let seen = 0, mv = null, dodge = 0, rolls = 0;
    s.run(moveSec(M) + 0.5, () => {
      for (; seen < p.out.length; seen++) { const q = p.out[seen]; if (q.t !== 'mare') continue; if (q.s === 'go') mv = { ...q, pts: q.pts?.map((x) => [...x, 0]) || [] }; else if (q.s === 'pool') mv.pts.push(q.p); else if (q.s === 'gone') for (const i of q.i) mv.pts[i][2] = 1; }
      if (!mv) return false; const t = (s.t - mv.at) / 1000, D = dragOf(mv, p.x, p.z, t), go = (r, v) => s.put(p, p.x + Math.sin(r) * v * 0.05, p.z + Math.cos(r) * v * 0.05);
      if (D) s.put(p, p.x + D[0] * 0.05, p.z + D[1] * 0.05); if (dodge > 0) { dodge -= 0.05; go(p.dr, 12.8); return false; }
      const q = refuge(mv, p.x, p.z, t); if (!q) return false; const d = Math.hypot(q.x - p.x, q.z - p.z); if (q.roll && q.left < 0.16 && d > 0.6) { p.dr = q.r; p.sta = 100; s.send(p, { t: 'dodge', x: p.x, z: p.z, r: q.r }); dodge = 0.36; rolls++; } else if (d > 0.2) go(Math.atan2(q.x - p.x, q.z - p.z), 6.5); return false;
    });
    assert.ok(s.got(p, 'hit', (x) => x.g === p.id).length <= 1, k); assert.ok(rolls <= 2, `${k} 구르기 ${rolls}`); assert.deepEqual(s.errors, []);
  }
});

test('악몽 던전: 어려움을 깨야 열리고, 레벨·넋·저주·보상이 다르다', () => {
  assert.equal(MODES.length, 3); assert.deepEqual([0, 1, 2].map((h) => recKey('sky', h)), ['sky', 'sky+', 'sky++']); assert.ok(!modeOpen({ sky: 3 }, 'sky', 2)); assert.ok(modeOpen({ 'sky+': 1 }, 'sky', 2));
  for (const id of DUNGEON_IDS) { const d = DUNGEONS[id]; assert.ok(lvAt(d, 2) > hardLv(d), id); assert.ok(minAt(d, 2) <= 50 && minAt(d, 2) >= 40, id); }
  const c = dungeonChest(45, 2, true), n = dungeonChest(45, 2, false); assert.equal(c.iron, 3); assert.equal(n.iron, 1); assert.equal(dungeonChest(45, 1, true).iron, 0); assert.ok(c.essence > dungeonChest(45, true, true).essence);
  const k = sanitizeDungeon({ n: { 'temple++': 2, b_gumiho: 3, b_x: 1 }, best: { 'temple++': 300 }, got: { b_gumiho: 1 } }); assert.deepEqual(k.n, { 'temple++': 2, b_gumiho: 3 }); assert.equal(k.best['temple++'], 300); assert.equal(k.got.b_gumiho, 1);
  const rel = newRel(), day = Date.now(), [a, b, z] = [0, 1, 2].map((h) => bitsFor(rel, 'gumiho', day, h)); assert.ok(z > b && b > a);

  const s = new Sim(), p = s.join('swordsman', 44); s.run(5); s.send(p, { t: 'dunGo', d: 'temple', hard: 2, solo: true }); s.run(0.2); assert.equal(p.run, null, '아직 안 열렸다');
  p.dun.n['temple+'] = 1; s.send(p, { t: 'dunGo', d: 'temple', hard: 2, solo: true }); s.run(0.2); const run = p.run; assert.ok(run?.dun); assert.equal(run.hard, 2); assert.equal(run.lv, 42); assert.equal(run.lives, MARE.lives);
  const inn = p.out.filter((m) => m.t === 'dun' && m.s === 'in').at(-1); assert.equal(inn.hard, 2); assert.equal(Object.keys(inn.cu).length, 1); p.graceUntil = s.t + 1e9;
  s.send(p, { t: 'chat', text: '/room 4' }); s.run(0.6); const [x, z2] = roomPos(run.dun, 4); s.put(p, x, z2 + 2); s.run(2); const m = run.boss; assert.equal(m?.type, 'mireuk'); assert.ok(m.mare); assert.ok(m.mhp > scaleDef(MONSTERS.mireuk, 42).hp * 1.6);
  s.run(12, () => mare(p, 'go').length > 0); assert.equal(mare(p, 'go').length, 1); assert.ok(MOVES_OF.mireuk.includes(mare(p, 'go')[0].k));
  killMonster(s.w, m, p); s.run(2); assert.equal(run.state, 'won'); assert.equal(p.dun.n['temple++'], 1); assert.ok(p.deeds?.mare === undefined || p.deeds.mare >= 0);
  const iron = () => p.inv.reduce((v, it) => v + (it?.id === 'star_iron' ? it.n : 0), 0), was = iron(); s.send(p, { t: 'trialLeave' }); s.run(0.3); assert.ok(iron() - was >= 3, '별쇠'); assert.equal(p.out.filter((q) => q.t === 'dun' && q.s === 'end').at(-1).hard, 2); assert.deepEqual(s.errors, []);
});

test('악몽 던전: 모든 우두머리가 악몽의 공격을 쓰며 오류 없이 싸운다', () => {
  for (const id of DUNGEON_IDS) {
    const s = new Sim(), p = s.join('archer', 50); s.run(5); p.dun.n[id + '+'] = 1; s.send(p, { t: 'dunGo', d: id, hard: 2, solo: true }); s.run(0.2); const run = p.run; assert.ok(run, id); p.graceUntil = s.t + 1e9;
    const last = run.dun.rooms.length - 1; s.send(p, { t: 'chat', text: '/room ' + last }); s.run(0.6); const [x, z] = roomPos(run.dun, last); s.put(p, x + 7, z + 7);
    s.run(75, () => { p.graceUntil = s.t + 1e9; const b = run.boss || run.tt?.m || run.sky?.m; return b?.mare?.n >= 3; });
    const got = new Set(mare(p, 'go').map((q) => q.k)); assert.ok(got.size >= 2, `${id} ${[...got]}`); assert.deepEqual(s.errors, [], id);
  }
});

test('저주: 이름과 설명이 있고, 주마다 던전마다 달라지며, 정말로 걸린다', () => {
  for (const id of CURSE_IDS) for (let n = 1; n <= CURSES[id].max; n++) { const t = curseText(id, n); assert.ok(t.length > 8 && !/undefined|NaN/.test(t), t); }
  const wk = '2026-12-21', next = '2026-12-28', a = DUNGEON_IDS.map((_, i) => weekCurse(wk, i)), b = DUNGEON_IDS.map((_, i) => weekCurse(next, i)); assert.ok(new Set(a).size >= 5); assert.ok(a.every((x, i) => x !== b[i] && CURSES[x]));
  assert.equal(rollCurses({}, 3).length, 3); assert.ok(!rollCurses(Object.fromEntries(CURSE_IDS.filter((x) => x !== 'dry').map((x) => [x, CURSES[x].max])), 3).some((x) => x !== 'dry'));
  const s = new Sim(), p = s.join('swordsman', 44); s.run(5); p.dun.n['temple+'] = 1; s.send(p, { t: 'dunGo', d: 'temple', hard: 2, solo: true }); s.run(0.2); const run = p.run;
  setCurse(run, { dry: 2, heavy: 1, paper: 2, leak: 1 }); assert.ok(Math.abs(dodgeCost(p, 30) - 30 * (1 + CURSE.heavy)) < 1e-9);
  p.hp = 100; s.run(0.1); const was = p.hp; p.hp += 1000; s.run(0.05); assert.ok(p.hp - was < 1000 * 0.5 && p.hp - was > 300, String(p.hp - was));
  p.graceUntil = 0; p.hp = p.stats.mhp; const h = p.hp; damagePlayer(s.w, 0, p, 100); assert.equal(Math.round(h - p.hp), Math.round(100 * (1 + CURSE.paper * 2)));
  setCurse(run, { thorn: 1, grudge: 1 }); p.hp = p.stats.mhp; s.run(CURSE.thorn[1] + 1.4); assert.ok(p.out.some((m) => m.t === 'haz' && m.sk === 'thorn')); assert.ok(p.hp < p.stats.mhp); assert.deepEqual(s.errors, []);
});

test('들판의 악몽: 쓰러진 자리에 검은 꽃이 피고, 손을 대면 악몽이 나타난다', () => {
  const s = new Sim({ empty: false }), slot = s.w.slots.find((x) => x.spawn.m === 'gumiho'), m = slot.mon, p = s.join('swordsman', 44, [m.x, m.z + 4]), low = s.join('archer', 20, [m.x, m.z + 5]); p.graceUntil = low.graceUntil = s.t + 1e9; s.run(5);
  killMonster(s.w, m, p); s.run(3); const e = [...s.w.pawns.values()].find((x) => x.type === 'bloom'); assert.ok(e, '검은 꽃'); assert.equal(mare(p, 'bloom').length, 1);
  s.put(low, e.x + 1, e.z); s.send(low, { t: 'touch', id: e.id }); s.run(2); assert.ok(!e.gone, '낮은 레벨은 부를 수 없다');
  s.put(p, e.x + 1.4, e.z); s.send(p, { t: 'touch', id: e.id }); s.run(2.4); assert.ok(e.gone); const n = [...s.w.monsters.values()].find((x) => x.type === 'gumiho' && x.mare); assert.ok(n, '악몽의 구미호'); assert.equal(n.def.lv, MARE_FIELD.gumiho); assert.equal(n.def.tag, `악몽의 ${MONSTERS.gumiho.name}`); assert.equal(mare(p, 'rise').length, 1);
  s.run(14, () => mare(p, 'go').length > 0); assert.equal(mare(p, 'go').length, 1);
  const iron = () => p.inv.reduce((v, it) => v + (it?.id === 'star_iron' ? it.n : 0), 0); n.dmgBy.set(p.id, n.mhp); killMonster(s.w, n, p); s.run(3); assert.equal(iron(), 2); assert.equal(p.dun.got.b_gumiho, 1); assert.equal(p.dun.n.b_gumiho, 1); assert.ok(![...s.w.pawns.values()].some((x) => x.type === 'bloom'), '악몽이 쓰러진 자리에는 다시 피지 않는다');
  raise(s.w, 'gumiho', p.x + 4, p.z, p); s.run(0.2); assert.ok(s.w.mareUp.has('gumiho')); assert.deepEqual(s.errors, []);
});

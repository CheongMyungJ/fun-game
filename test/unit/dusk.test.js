// 해거름: 땅과 길, 새 몬스터의 버릇, 이야기의 마지막 장, 첫 범과의 싸움
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../sim.js';
import { DUSK, TOWN_BY_ID, FALL, CAIRNS, SPAWNS, NPCS, NPC_BY_ID, STRUCTURE_LIST, ROADS, FERRY, walkable, terrainHeight, groundHeight, areaAt, biomeAt, generateNodes, isNorth, isDusk, landNo, landAt, ferryman } from '../../shared/world.js';
const DUSK_CAMP = TOWN_BY_ID.susu;
import { insideSolid } from '../../shared/collision.js';
import { MONSTERS } from '../../shared/monsters.js';
import { ITEMS, SHOPS, RECIPES } from '../../shared/items.js';
import { QUESTS, QUEST_BY_ID } from '../../shared/quests.js';
import { DUNGEONS, dunWalk, roomPos, hardLv } from '../../shared/dungeons.js';
import { SKY, sectorHue, noteRow, other } from '../../shared/skyfight.js';
import { xpToNext } from '../../shared/formulas.js';
import { weatherAt } from '../../shared/weather.js';
import { ST_SHAM, ST_STUN, ST_BROKEN } from '../../shared/protocol.js';
import { startAttack, killMonster } from '../../server/game/monsters.js';

const IDS = { yagwang: 'passes', moonrabbit: 'mill', ropesnake: 'ropewood', mimictiger: 'sorghum' };

test('해거름: 사람과 몬스터, 채집지는 디딜 수 있는 곳에 있고 쉼터는 안전하다', () => {
  assert.deepEqual([landNo(0), landNo(-800), landNo(-1600)], [0, 1, 2]); assert.ok(!isNorth(-1600) && isDusk(-1600)); assert.equal(landAt(-1600).id, 'dusk');
  const people = NPCS.filter((n) => isDusk(n.z)); assert.ok(people.length >= 12);
  for (const n of [...people, NPC_BY_ID.kkachi_hin].filter((o) => o.inn === undefined)) { assert.ok(walkable(n.x, n.z) && !insideSolid(n.x, n.z, 0.2), n.id); let free = 0; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, x = n.x + Math.sin(a) * 2, z = n.z + Math.cos(a) * 2; if (walkable(x, z) && !insideSolid(x, z, 0.4)) free++; } assert.ok(free >= 6, n.id); }
  for (const [id, zone] of Object.entries(IDS)) {
    const list = SPAWNS.filter((s) => s.m === id); assert.ok(list.length, id);
    for (const s of list) {
      let ok = 0; for (let i = 0; i < 80; i++) { const a = i * 2.4, d = Math.sqrt(i / 80) * s.r, x = s.x + Math.sin(a) * d, z = s.z + Math.cos(a) * d; if (walkable(x, z) && !insideSolid(x, z, 0.4)) ok++; }
      assert.ok(ok >= 55, id + ' ' + ok); assert.equal(areaAt(s.x, s.z).id, zone, id); assert.equal(biomeAt(s.x, s.z).biome, zone, id); assert.ok(Math.hypot(s.x - DUSK_CAMP.x, s.z - DUSK_CAMP.z) - s.r > DUSK_CAMP.r + 6, '쉼터 ' + id);
    }
  }
  const nodes = generateNodes().filter((n) => isDusk(n.z)); assert.ok(nodes.some((n) => n.type === 'herb_susu') && nodes.some((n) => n.type === 'chest')); for (const n of nodes) assert.ok(walkable(n.x, n.z), n.type);
  for (const s of STRUCTURE_LIST.filter((o) => isDusk(o.z) && o.kind !== 'moonboat')) assert.ok(terrainHeight(s.x, s.z) > 0, s.kind);
  assert.equal(CAIRNS.length, 12); for (let t = 0; t < 60; t++) assert.ok(!['rain', 'snow'].includes(weatherAt(-40, -1650, t * 137000).kind));
});

test('해거름: 길은 막힘없이 이어지고 가파르지 않다. 까치 다리로 오간다', () => {
  const mine = ROADS.filter((r) => r.some(([, z]) => isDusk(z))); assert.ok(mine.length >= 3);
  for (const road of mine) {
    let prev = null, steep = 0;
    for (let i = 1; i < road.length; i++) {
      const [ax, az] = road[i - 1], [bx, bz] = road[i], len = Math.hypot(bx - ax, bz - az);
      for (let s = 0; s <= len; s += 0.8) { const x = ax + ((bx - ax) * s) / len, z = az + ((bz - az) * s) / len, h = groundHeight(x, z); assert.ok(walkable(x, z) && !insideSolid(x, z, 0.4), `${x.toFixed(1)},${z.toFixed(1)}`); if (prev !== null) steep = Math.max(steep, Math.abs(h - prev) / 0.8); prev = h; }
    }
    assert.ok(steep < 1.2, '가파르지 않다 ' + steep.toFixed(2));
  }
  // 땅 사이를 건널 때 찾아갈 뱃사공과 까치
  const all = ['m18', 'm20', 'm30']; assert.equal(ferryman(1, 2, all), 'kkachi_hin'); assert.equal(ferryman(2, 0, all), 'kkachi_dusk'); assert.ok(ferryman(0, 2, all) && ferryman(0, 2, all) !== 'kkachi_hin');
  const s = new Sim(), k = NPC_BY_ID.kkachi_hin, p = s.join('swordsman', 38, [k.x + 1, k.z + 1]); p.gold = 1e6; s.run(5.5);
  s.send(p, { t: 'ferry', id: 'kkachi_hin' }); s.run(8); assert.ok(isNorth(p.z), '이야기를 듣기 전에는 건널 수 없다');
  for (const q of QUESTS) if (/^m\d+$/.test(q.id) && Number(q.id.slice(1)) <= 30) p.q.done.push(q.id);
  s.send(p, { t: 'ferry', id: 'kkachi_hin' }); s.run(8, () => isDusk(p.z)); assert.ok(isDusk(p.z)); assert.ok(Math.hypot(p.x - DUSK_CAMP.x, p.z - DUSK_CAMP.z) < 36);
  s.run(6); s.send(p, { t: 'ferry', id: 'kkachi_dusk' }); if (Math.hypot(p.x - NPC_BY_ID.kkachi_dusk.x, p.z - NPC_BY_ID.kkachi_dusk.z) > 6) s.put(p, NPC_BY_ID.kkachi_dusk.x + 1, NPC_BY_ID.kkachi_dusk.z + 1); s.run(0.2);
  s.send(p, { t: 'ferry', id: 'kkachi_dusk' }); s.run(8, () => isNorth(p.z)); assert.ok(isNorth(p.z)); assert.equal(FERRY.kkachi_hin.need, 'm30'); assert.deepEqual(s.errors, []);
});

test('야광귀: 신을 벗겨 달아나고, 쫓아가 잡으면 더 내놓는다', () => {
  const s = new Sim(), p = s.join('swordsman', 38, [-112, -1580]); s.run(5.5); p.hp = p.stats.mhp = 99999; p.graceUntil = 0;
  const m = s.mob('yagwang', -112, -1574); m.state = 'chase'; m.target = p.id; s.clear(p);
  startAttack(s.w, m, p, 1, s.t); s.run(1.2, () => s.got(p, 'cold').length);
  const c = s.got(p, 'cold')[0]; assert.ok(c, '신을 빼앗겼다'); assert.equal(c.k, 'shoe'); assert.equal(c.by, m.id);
  const d0 = Math.hypot(m.x - p.x, m.z - p.z); s.run(3); assert.ok(Math.hypot(m.x - p.x, m.z - p.z) > d0 + 4, '달아난다'); assert.ok(!m.cur);
  s.clear(p); m.dmgBy.set(p.id, m.mhp); killMonster(s.w, m, p); const l = s.got(p, 'loot')[0]; assert.ok(l.items.some((i) => i.id === 'glow_shoe') && l.items.some((i) => i.id === 'essence'));
  // 쫓지 않으면 다시 덤빈다
  const n = s.mob('yagwang', p.x, p.z + 5); n.state = 'chase'; n.target = p.id; n.runUntil = s.t + 1500; s.run(6, () => n.cur || n.state === 'return' || n.state === 'idle'); assert.ok(n.cur || n.state !== 'chase'); assert.deepEqual(s.errors, []);
});

test('줄구렁이: 감기면 발이 느려지고, 구르면 풀린다', () => {
  const s = new Sim(), p = s.join('archer', 39, [122, -1738]); s.run(5.5); p.hp = p.stats.mhp = 99999; p.graceUntil = 0;
  const m = s.mob('ropesnake', 122, -1732); m.state = 'chase'; m.target = p.id; s.clear(p); startAttack(s.w, m, p, 1, s.t); s.run(1.2, () => s.got(p, 'cold').length);
  assert.equal(s.got(p, 'cold')[0].k, 'rope'); assert.ok(p.coldUntil > s.t); s.send(p, { t: 'dodge', r: 0, x: p.x, z: p.z }); assert.ok(p.coldUntil <= s.t); assert.equal(s.got(p, 'cold').at(-1).dur, 0);
  s.run(1.2, () => m.cur); assert.equal(m.cur?.idx ?? 2, 2, '이어서 조인다'); assert.deepEqual(s.errors, []);
});

test('달토끼는 세 박자로 내려치고, 흉내범은 먼저 알아보면 휘청인다', () => {
  const s = new Sim(), p = s.join('swordsman', 40, [118, -1600]); s.run(5.5); p.hp = p.stats.mhp = 99999; p.graceUntil = s.t + 1e9;
  const m = s.mob('moonrabbit', 118, -1597); s.run(0.2); m.state = 'chase'; m.cur = null; m.target = p.id; s.clear(p); startAttack(s.w, m, p, 0, s.t); s.run(4, () => s.got(p, 'matk').length >= 3); assert.deepEqual(s.got(p, 'matk').slice(0, 3).map((a) => a.a), [0, 1, 2]);
  const at = s.t; s.run(1.05); const n = s.got(p, 'matk').length; s.run(1.4); assert.equal(s.got(p, 'matk').length, n, '떡메를 뽑느라 쉰다'); void at; killMonster(s.w, m, p);
  // 멀리서 쏘아 맞힌다(코앞에서는 휘두르는 사이에 먼저 깨어날 수 있다)
  const q = s.join('archer', 40, [-56, -1744]); s.run(5.5); q.graceUntil = s.t + 1e9; s.put(q, -56, -1743); const t = s.mob('mimictiger', -56, -1732); s.run(1); assert.ok(t.st & ST_SHAM); s.clear(q); s.cast(q, 'b0', s.face(q, t)); s.run(1.5, () => s.got(q, 'hit').length); assert.equal(s.got(q, 'hit')[0].b, 3); assert.ok(t.st & ST_STUN); assert.deepEqual(s.errors, []);
});

test('해와 달이 된 오누이: 36~40레벨을 임무로 채우고, 물건과 자리가 모두 맞는다', () => {
  let prev = 'm29'; for (let i = 30; i <= 37; i++) { const q = QUEST_BY_ID['m' + i]; assert.equal(q.prereq, prev, q.id); prev = q.id; assert.ok(NPC_BY_ID[q.giver] && NPC_BY_ID[q.turnIn || q.giver]); }
  const mine = QUESTS.filter((q) => q.lv >= 36 && q.lv <= 40 && !['m38', 'm39'].includes(q.id)); assert.ok(mine.length >= 18, String(mine.length));
  for (const q of mine) {
    for (const o of q.obj) { for (const [x, z] of [...(o.pts || []), ...(o.path || []), ...(o.at ? [o.at] : [])]) assert.ok(walkable(x, z) && !insideSolid(x, z, 0.4), `${q.id} ${x},${z}`); if (o.type === 'collect') assert.ok(ITEMS[o.item]); if (o.target) assert.ok(MONSTERS[o.target]); for (const f of o.foes || []) assert.ok(MONSTERS[typeof f[0] === 'string' ? f[0] : f[1]]); }
    for (const [id] of q.reward?.items || []) assert.ok(ITEMS[id], id); for (const k of ['offer', 'progress', 'done']) assert.ok(q[k], q.id);
  }
  // 임무만으로도 거의 채워지고, 레벨마다 할 일이 있다
  const sum = (a, b) => mine.filter((q) => !q.rep && q.lv >= a && q.lv <= b).reduce((n, q) => n + (q.reward.xp || 0), 0), need = (a, b) => { let n = 0; for (let l = a; l <= b; l++) n += xpToNext(l); return n; };
  assert.ok(sum(36, 37) / need(36, 37) > 0.75, '36~37'); assert.ok(sum(38, 39) / need(38, 39) > 0.85 && sum(38, 39) / need(38, 39) < 1.45, '38~39 ' + sum(38, 39) / need(38, 39));
  for (let l = 36; l <= 39; l++) assert.ok(mine.filter((q) => q.lv === l).length >= (l < 38 ? 2 : 3), 'Lv' + l);
  // 새로 나는 것은 모두 쓸 데가 있다
  for (const id of ['susu', 'glow_shoe', 'moon_rice', 'rotten_rope', 'blood_susu', 'sky_rope']) assert.ok(RECIPES.some((r) => r.in.some((i) => i.id === id)), id);
  for (const id of SHOPS.general4) assert.ok(ITEMS[id]?.buy, id); for (const n of NPCS) if (n.shop) assert.ok(SHOPS[n.shop], n.shop);
});

// ---------------------------------------------------------------- 하늘 마루
const sk = (p, k) => p.out.filter((m) => m.t === 'dun' && m.s === 'sk' && (!k || m.k === k));
function go(cls = 'swordsman', lv = 40) {
  const s = new Sim(), p = s.join(cls, lv); s.run(5); s.send(p, { t: 'dunGo', d: 'sky', solo: true }); s.run(0.3); assert.ok(p.run?.sky, '들어갔다');
  const run = p.run, k = run.sky; p.graceUntil = s.t + 1e9; s.put(p, k.x, k.z + 14);
  s.run(1); assert.equal(k.st, 'intro'); s.run(SKY.introSec + 1, () => k.st === 'fight'); assert.equal(k.st, 'fight');
  return { s, p, run, k, m: k.m };
}

test('하늘 마루: 싸우는 동안 범도 사람도 싸움터를 벗어나지 않고, 밖에서는 들어올 수 있다', async () => {
  const { s, p, run, k, m } = go(), { applyMove } = await import('../../server/game/combat.js'), { shut } = await import('../../server/game/skyfight.js'), R = DUNGEONS.sky.rooms[1][2];
  const step = (z) => { p.budget = 9; p.pullUntil = 0; return applyMove(s.w, p, k.x, z, 0, 1); };
  assert.ok(shut(run)); s.put(p, k.x, k.z + R - 1); assert.ok(step(k.z + R - 0.6), '가장자리까지는 간다'); assert.equal(step(k.z + R + 2), false, '들머리로 나가지 못한다'); assert.ok(p.z < k.z + R);
  s.put(p, k.x, k.z + R + 4); assert.ok(step(k.z + R + 5), '밖에서는 마음대로'); assert.ok(step(k.z + R + 2)); assert.ok(step(k.z + R - 2), '들어올 수 있다'); assert.equal(step(k.z + R + 2), false);
  s.put(p, k.x, k.z + R + 5); for (let i = 0; i < 80; i++) { s.run(0.1); assert.ok(Math.hypot(m.x - k.x, m.z - k.z) < R - 2.5, '범은 싸움터 안에'); }
});
const setLight = (s, p, v) => { p.mem.light = v; p.mem.was = 0; p.mem.lightAt = s.t - 5000; };

test('하늘 마루: 자리와 빛의 셈', () => {
  const d = DUNGEONS.sky; const [x, z] = roomPos(d, 1); assert.ok(terrainHeight(x, z) > 2); assert.ok(dunWalk(d, 1, x + 20, z, 0.5)); assert.ok(hardLv(d) <= 42);
  for (let i = 0; i < 200; i++) { const a = Math.random() * 6.28, t = Math.random() * 6.28, h = sectorHue(a, 4, Math.sin(t), Math.cos(t)); assert.equal(sectorHue(a, 4, Math.sin(t), Math.cos(t), 1), other(h)); assert.equal(sectorHue(a, 2, Math.sin(t), Math.cos(t)), other(sectorHue(a, 2, -Math.sin(t), -Math.cos(t)))); }
  for (let i = 0; i < 60; i++) { const r = noteRow(11); assert.equal(r.length, 11); for (let j = 2; j < 11; j++) assert.ok(!(r[j] === r[j - 1] && r[j] === r[j - 2])); }
});

test('하늘 마루: 반대되는 빛은 깊이 베고, 같은 빛은 스며든다', () => {
  const { s, p, k, m } = go(); m.brain = () => true; k.spAt = k.turnAt = s.t + 1e9; assert.equal(m.hue, 1);
  const hitWith = (v) => { setLight(s, p, v); m.stunUntil = 0; s.put(p, m.x, m.z + 3); m.r = 0; let n = 0, sum = 0, l; for (let i = 0; i < 14; i++) { s.refill(p); s.clear(p); s.cast(p, 'b0', Math.PI); s.run(0.5); for (const h of s.got(p, 'hit', (h) => h.g === m.id && !h.c)) { sum += h.d; n++; l = h.l; } m.poise = 0; } return [sum / n, l]; };
  const [same, l2] = hitWith(1), [opp, l1] = hitWith(2); assert.equal(l1, 1); assert.equal(l2, 2); const k1 = opp / same; assert.ok(k1 > 3.4 && k1 < 5.8, '배율 ' + k1);
  // 바꿔 들기에는 틈이 있다
  setLight(s, p, 1); s.send(p, { t: 'light', v: 2 }); assert.equal(p.mem.light, 2); s.send(p, { t: 'light', v: 1 }); assert.equal(p.mem.light, 2, '바로는 못 바꾼다'); s.run(1.1); s.send(p, { t: 'light', v: 1 }); assert.equal(p.mem.light, 1); s.send(p, { t: 'light', v: 7 }); assert.equal(p.mem.light, 1);
  // 맞을 때: 같은 빛은 다치지 않고 빛이 차오른다. 다른 빛은 다친다
  const smash = (v) => { setLight(s, p, v); p.graceUntil = 0; p.hp = p.stats.mhp = 99999; s.put(p, m.x, m.z + 5); m.brain = (_, now) => m.state !== 'windup'; m.state = 'chase'; startAttack(s.w, m, p, 0, s.t); assert.equal(m.cur.hue, 1); s.run(1.1); m.forced = -1; m.state = 'chase'; return 99999 - p.hp; };
  s.clear(p); assert.equal(smash(1), 0); assert.ok(k.gauge > 0); assert.equal(sk(p, 'soak').length, 1); assert.ok(smash(2) > 50);
  // 가득 차면 비틀거리고, 그동안은 빛과 상관없이 벤다
  k.gauge = SKY.full - 2; smash(1); assert.ok(m.st & ST_BROKEN); assert.equal(sk(p, 'flood').length, 1); assert.equal(k.gauge, 0); assert.deepEqual(s.errors, []);
});

test('하늘 마루: 물결과 갈라진 바닥, 해가림은 같은 빛이면 스며든다', () => {
  const { s, p, k, m } = go(); k.turnAt = s.t + 1e9; p.graceUntil = 0; m.def = { ...m.def, atk: 0 };
  for (const good of [true, false]) for (const [name, idx] of [['wave', 0], ['sector', 1], ['eclipse', 2]]) {
    k.climbs = idx; k.spN = [0, 0, 0][idx]; k.waves.length = 0; k.burst = k.ecl = null; m.state = 'chase'; m.cur = null; m.stunUntil = m.brokenUntil = 0; k.gauge = 0; m.hp = m.mhp; k.climbs = idx;
    const keep = SKY.climbAt.slice(); SKY.climbAt.length = 0; k.spAt = s.t; k.hold = 0; s.clear(p); p.hp = p.stats.mhp = 50000; s.run(0.1, () => sk(p, name).length); assert.ok(sk(p, name).length, name);
    const hueNow = () => { if (k.waves.length) return k.waves.slice().sort((a, b) => a.at - b.at).find((w) => !w.seen?.has(p.id))?.h; if (k.burst) return sectorHue(k.burst.a, k.burst.n, p.x - k.x, p.z - k.z, k.burst.i); return k.ecl?.h; };
    s.run(7, () => { m.gcd = s.t + 1e6; k.spAt = s.t + 1e9; const h = hueNow(); if (h) setLight(s, p, good ? h : other(h)); return false; });
    const hurt = s.got(p, 'hit', (h) => h.g === p.id).length; assert.ok(good ? hurt === 0 : hurt > 0, `${name} ${good} ${hurt}`); SKY.climbAt.push(...keep);
  }
  assert.deepEqual(s.errors, []);
});

test('하늘 마루: 썩은 줄은 끊어지고, 성한 줄을 빛에 맞춰 오르면 범이 떨어진다', () => {
  const g = go(), { s, p, run, k, m } = g; k.spAt = k.turnAt = s.t + 1e9;
  m.hp = Math.round(m.mhp * 0.69); s.run(0.3); assert.equal(k.st, 'climb'); assert.ok(m.diving); s.run(2.2); assert.equal(k.ropes.length, 2);
  const [ok, bad] = [k.ropes.find((e) => e.type === 'rope_ok'), k.ropes.find((e) => e.type === 'rope_bad')], touch = (e) => { s.put(p, e.x + 1.4, e.z); s.send(p, { t: 'touch', id: e.id }); s.run(0.5); };
  p.graceUntil = 0; p.hp = p.stats.mhp; const hp = p.hp; touch(bad); s.run(0.9); assert.ok(p.hp < hp, '떨어져 다쳤다'); assert.equal(k.ropes.length, 1); assert.equal(sk(p, 'snap').length, 1);
  touch(ok); assert.ok(p.mem.up); const x = p.x, z = p.z; s.send(p, { t: 'mv', x: x + 1, z, r: 0, m: 1 }); assert.equal(p.x, x, '줄 위에서는 걷지 못한다'); s.cast(p, 'b0', 0); assert.equal(s.got(p, 'castNo').at(-1).why, 'stun');
  // 일부러 한 번 틀린다
  let miss = 1; s.run(20, () => { const u = p.mem.up; if (!u || u.top) return true; const c = u.seq[u.i]; if (c) setLight(s, p, miss ? other(c) : c); if (sk(p, 'step').length) miss = 0; return false; });
  assert.equal(sk(p, 'step')[0].ok, 0); assert.ok(sk(p, 'step').filter((e) => e.ok).length >= SKY.climb.need); assert.ok(sk(p, 'top').length); s.run(2.8, () => k.st === 'fight');
  assert.equal(k.st, 'fight'); assert.equal(k.climbs, 1); assert.ok(m.st & ST_BROKEN); assert.ok(!m.diving && !p.mem.up); assert.ok(m.hp < m.mhp * 0.65); assert.equal(k.ropes.length, 0); assert.ok(m.frail > 0); s.run(SKY.downSec + 0.2); assert.equal(m.frail, 0);
  s.send(p, { t: 'mv', x: p.x, z: p.z - 0.5, r: 0, m: 1 }); assert.equal(p.run, run);
  // 두 번째: 아무도 오르지 못하면 범이 기운을 차리고, 앞뒤의 빛이 달라진다
  p.graceUntil = s.t + 1e9; m.hp = Math.round(m.mhp * 0.35); s.run(0.5, () => k.st === 'climb'); assert.equal(k.st, 'climb'); s.run(SKY.climb.sec + 1, () => k.st === 'fight'); assert.equal(k.climbs, 2); assert.ok(m.split); assert.ok(m.hp > m.mhp * 0.37); assert.ok(k.ecl);
  setLight(s, p, 1); m.r = 0; const { tone } = g.tone || {}; void tone; assert.deepEqual(s.errors, []);
});

test('하늘 마루: 앞뒤의 빛이 다르고, 쓰러뜨리면 마무리 뒤에 보물이 나온다', async () => {
  const { tone } = await import('../../server/game/skyfight.js');
  const { s, p, run, k, m } = go('archer'); m.hue = 1; m.split = true; m.r = 0; m.brokenUntil = 0; setLight(s, p, 2);
  s.put(p, m.x, m.z + 6); assert.equal(tone(s.w, p, m), 1); s.put(p, m.x, m.z - 6); assert.equal(tone(s.w, p, m), -1); setLight(s, p, 1); assert.equal(tone(s.w, p, m), 1);
  k.climbs = 2; m.hp = 1; m.dmgBy.set(p.id, m.mhp); killMonster(s.w, m, p); assert.equal(k.st, 'end'); assert.equal(run.state, 'play'); assert.equal(sk(p, 'end').length, 1); assert.ok(s.got(p, 'loot').some((l) => l.items.some((i) => i.id === 'sky_rope')));
  s.run(SKY.endSec + 0.5, () => run.state === 'won'); assert.equal(run.state, 'won'); s.run(2); const box = [...run.props].find((e) => e.type === 'treasure'); assert.ok(box); assert.ok(p.dun.n.sky >= 1); s.send(p, { t: 'dunLeave' }); s.run(0.3); assert.ok(!p.run || p.run === run); assert.deepEqual(s.errors, []);
});

// 미리내: 땅과 길, 새 몬스터의 버릇, 일곱 별 이야기, 밤의 뱃속과 어둑시니
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../sim.js';
import { MIRI, TOWN_BY_ID, DIPPER, SPAWNS, NPCS, NPC_BY_ID, STRUCTURE_LIST, ROADS, FERRY, walkable, terrainHeight, groundHeight, areaAt, biomeAt, generateNodes, isDusk, isMiri, landNo, landAt, ferryman } from '../../shared/world.js';
const STAR_CAMP = TOWN_BY_ID.star;
import { insideSolid } from '../../shared/collision.js';
import { MONSTERS } from '../../shared/monsters.js';
import { ITEMS, SHOPS, RECIPES } from '../../shared/items.js';
import { FISH } from '../../shared/fishing.js';
import { QUESTS, QUEST_BY_ID } from '../../shared/quests.js';
import { DUNGEONS, dunWalk, roomPos, hardLv, openOf, isOpen, dunRoute } from '../../shared/dungeons.js';
import { NIGHT, STONES, driftAt } from '../../shared/nightfight.js';
import { STARS, starsOf, starMods } from '../../shared/stars.js';
import { ST_STUN, ST_BROKEN } from '../../shared/protocol.js';
import { startAttack, killMonster } from '../../server/game/monsters.js';
import { looking } from '../../server/game/miri.js';
import { skipTo } from '../../server/game/dungeon.js';

const IDS = { starling: 'starfield', starox: 'fords', jelly: 'fords', dolman: 'dolmens', silkspider: 'loom', crowman: 'crows', samjogo: 'crows', murk: 'nightend', eyelamp: 'nightend' };
const free = (x, z, r = 0.4) => walkable(x, z) && !insideSolid(x, z, r);

test('미리내: 사람과 몬스터, 채집지는 디딜 수 있는 곳에 있고 별나루는 안전하다', () => {
  assert.equal(landNo(-2200), 3); assert.ok(isMiri(-2200) && !isDusk(-2200) && isDusk(-1600)); assert.equal(landAt(-2200).id, 'miri');
  const people = NPCS.filter((n) => isMiri(n.z)); assert.ok(people.length >= 6);
  for (const n of [...people, NPC_BY_ID.boat_dusk].filter((o) => o.inn === undefined)) { assert.ok(free(n.x, n.z, 0.2), n.id); let ok = 0; for (let i = 0; i < 12; i++) if (free(n.x + Math.sin(i * 0.524) * 2, n.z + Math.cos(i * 0.524) * 2)) ok++; assert.ok(ok >= 6, n.id); }
  for (const [id, zone] of Object.entries(IDS)) {
    const list = SPAWNS.filter((s) => s.m === id); assert.ok(list.length, id);
    for (const s of list) {
      let ok = 0; for (let i = 0; i < 80; i++) { const a = i * 2.4, d = Math.sqrt(i / 80) * s.r; if (free(s.x + Math.sin(a) * d, s.z + Math.cos(a) * d)) ok++; }
      assert.ok(MONSTERS[id].float || ok >= 55, id + ' ' + ok); assert.equal(areaAt(s.x, s.z).id, zone, id); assert.equal(biomeAt(s.x, s.z).biome, zone, id); assert.ok(Math.hypot(s.x - STAR_CAMP.x, s.z - STAR_CAMP.z) - s.r > STAR_CAMP.r + 6, '쉼터 ' + id);
    }
  }
  const nodes = generateNodes().filter((n) => isMiri(n.z)); for (const k of ['ore_star', 'herb_star', 'wood_silver', 'chest']) assert.ok(nodes.some((n) => n.type === k), k); for (const n of nodes) assert.ok(walkable(n.x, n.z), n.type);
  for (const s of STRUCTURE_LIST.filter((o) => isMiri(o.z))) assert.ok(terrainHeight(s.x, s.z) > 0, s.kind);
  assert.equal(DIPPER.length, 7); assert.equal(STRUCTURE_LIST.filter((o) => o.kind === 'dolmen').length, 7);
});

test('미리내: 길은 막힘없이 이어지고, 달배로 오간다', () => {
  const mine = ROADS.filter((r) => r.some(([, z]) => isMiri(z))); assert.ok(mine.length >= 4);
  for (const road of mine) {
    let prev = null, steep = 0;
    for (let i = 1; i < road.length; i++) {
      const [ax, az] = road[i - 1], [bx, bz] = road[i], len = Math.hypot(bx - ax, bz - az);
      for (let s = 0; s <= len; s += 0.8) { const x = ax + ((bx - ax) * s) / len, z = az + ((bz - az) * s) / len, h = groundHeight(x, z); assert.ok(free(x, z), `${x.toFixed(1)},${z.toFixed(1)}`); if (prev !== null) steep = Math.max(steep, Math.abs(h - prev) / 0.8); prev = h; }
    }
    assert.ok(steep < 1.2, '가파르지 않다 ' + steep.toFixed(2));
  }
  const all = ['m18', 'm20', 'm30', 'm37']; assert.equal(ferryman(2, 3, all), 'boat_dusk'); assert.equal(ferryman(3, 0, all), 'boat_star'); assert.equal(ferryman(1, 3, all), 'kkachi_hin');
  const s = new Sim(), k = NPC_BY_ID.boat_dusk, p = s.join('swordsman', 40, [k.x + 1, k.z + 1]); p.gold = 1e6; s.run(5.5);
  s.send(p, { t: 'ferry', id: 'boat_dusk' }); s.run(8); assert.ok(isDusk(p.z), '오누이 이야기를 마치기 전에는 건널 수 없다');
  for (const q of QUESTS) if (/^m\d+$/.test(q.id) && Number(q.id.slice(1)) <= 37) p.q.done.push(q.id);
  s.send(p, { t: 'ferry', id: 'boat_dusk' }); s.run(8, () => isMiri(p.z)); assert.ok(isMiri(p.z)); assert.ok(Math.hypot(p.x - STAR_CAMP.x, p.z - STAR_CAMP.z) < 24);
  const f = s.got(p, 'ferry')[0]; assert.equal(f.n, STAR_CAMP.name); assert.equal(f.by, 'moon');
  // 쓰러지면 별나루에서 깨어난다
  s.run(6); p.graceUntil = 0; p.hp = 0; p.dead = true; p.diedAt = s.t; s.run(12); s.send(p, { t: 'respawn' }); s.run(0.5); assert.ok(isMiri(p.z));
  s.put(p, NPC_BY_ID.boat_star.x + 1, NPC_BY_ID.boat_star.z + 1); p.dead = false; p.hp = p.stats.mhp; s.run(0.2); s.send(p, { t: 'ferry', id: 'boat_star' }); s.run(8, () => isDusk(p.z)); assert.ok(isDusk(p.z)); assert.equal(FERRY.boat_dusk.need, 'm37'); assert.deepEqual(s.errors, []);
});

const calm = (s, m) => { m.brain = () => true; m.state = 'chase'; return m; };
test('별해파리: 둘 사이 번갯줄을 밟으면 다치고, 한 마리를 쓰러뜨리면 다른 놈이 굳는다', () => {
  const s = new Sim(), p = s.join('swordsman', 43, [98, -2160]); s.run(5.5); p.graceUntil = 0; p.hp = p.stats.mhp = 99999;
  const a = calm(s, s.mob('jelly', 94, -2164)), b = calm(s, s.mob('jelly', 102, -2164)); s.put(p, 98, -2164); s.clear(p);
  s.run(6, () => p.hp < 99999 && s.got(p, 'bolt').length); const w = s.got(p, 'bolt')[0]; assert.ok(w && w.w > 0.5); assert.ok(p.hp < 99999, '줄을 밟았다');
  s.put(p, 98, -2158); p.hp = 99999; s.run(6, () => s.got(p, 'bolt').length >= 3); assert.equal(p.hp, 99999, '비켜서면 다치지 않는다');
  a.dmgBy.set(p.id, a.mhp); killMonster(s.w, a, p); assert.ok(b.st & ST_STUN, '감전'); assert.ok(s.got(p, 'bolt', (m) => m.z).length); assert.ok(s.got(p, 'loot').length); assert.deepEqual(s.errors, []);
});

test('고인돌 거인: 덮개돌이 떨어지면 무르고 빨라진다. 돌아가면 다시 진다', () => {
  const s = new Sim(), p = s.join('swordsman', 44, [128, -2262]); s.run(5.5); p.graceUntil = s.t + 1e9; const m = calm(s, s.mob('dolman', 128, -2265)); s.put(p, 128, -2262); assert.equal(m.armor, 0.5); assert.equal(m.form, 1);
  const hit = () => { s.refill(p); s.clear(p); s.cast(p, 'b0', s.face(p, m)); s.run(0.6); const l = s.got(p, 'hit', (h) => h.g === m.id && !h.c); return l.length ? l[0].d : 0; };
  let hard = 0; for (let i = 0; i < 8 && !hard; i++) hard = hit(); m.hp = Math.round(m.mhp * 0.5); m.poise = 0; hit(); hit(); assert.equal(m.armor, 0, '떨어졌다'); assert.equal(m.form, 0); assert.ok(m.haste > 1.2);
  m.poise = 0; let soft = 0; for (let i = 0; i < 8 && !soft; i++) { m.poise = 0; m.hp = m.mhp; soft = hit(); } assert.ok(soft > hard * 1.5, `${hard} ${soft}`); assert.deepEqual(s.errors, []);
});

test('어둑이: 쳐다보면 커지고, 등을 돌리면 폭삭 꺼진다. 초롱의 빛에도 꺼진다', () => {
  const s = new Sim(), p = s.join('swordsman', 48, [54, -2346]); s.run(5.5); p.graceUntil = s.t + 1e9; const m = calm(s, s.mob('murk', 54, -2338)); s.put(p, 54, -2346);
  p.r = s.face(p, m); assert.ok(looking(p, m.x, m.z)); s.run(3.4); assert.ok(m.form >= 6, String(m.form)); const big = m.atkMul; assert.ok(big > 1.25);
  p.r += Math.PI; assert.ok(!looking(p, m.x, m.z)); s.clear(p); s.run(2, () => s.got(p, 'pop').length); assert.equal(s.got(p, 'pop').length, 1); assert.ok(m.st & ST_STUN); assert.ok(m.frail > 0.3); assert.equal(m.atkMul, 1); s.run(3.6); assert.equal(m.frail, 0);
  p.r = s.face(p, m); s.run(3); assert.ok(m.form >= 5); s.put(p, 54, -2330); p.r = Math.PI; const l = s.mob('eyelamp', 54, -2346); l.state = 'chase'; l.target = p.id; l.r = 0; s.clear(p); startAttack(s.w, l, p, 1, s.t); s.run(1.6, () => s.got(p, 'pop').length); assert.equal(s.got(p, 'pop').length, 1, '별빛 줄기에 꺼진다'); assert.deepEqual(s.errors, []);
});

test('은실거미는 끌어당기고, 까막귀신은 눈앞을 가린다', () => {
  const s = new Sim(), p = s.join('archer', 46, [-122, -2246]); s.run(5.5); p.graceUntil = 0; p.hp = p.stats.mhp = 99999;
  const m = s.mob('silkspider', -122, -2256); s.put(p, -122, -2246); m.state = 'chase'; m.target = p.id; m.r = 0; startAttack(s.w, m, p, 1, s.t); s.run(1.4, () => Math.hypot(p.x - m.x, p.z - m.z) < 5); assert.ok(Math.hypot(p.x - m.x, p.z - m.z) < 5, '끌려갔다'); killMonster(s.w, m, p);
  s.put(p, -76, -2336); const c = s.mob('crowman', -76, -2342); c.state = 'chase'; c.target = p.id; c.r = 0; s.clear(p); startAttack(s.w, c, p, 2, s.t); s.run(2.4, () => s.got(p, 'dark').length); assert.ok(s.got(p, 'dark')[0].dur > 2); assert.deepEqual(s.errors, []);
});

test('일곱 별 이야기: 41~50레벨에 할 일이 있고, 물건과 자리가 모두 맞는다', () => {
  let prev = 'm37'; for (let i = 38; i <= 47; i++) { const q = QUEST_BY_ID['m' + i]; assert.equal(q.prereq, prev, q.id); prev = q.id; assert.ok(NPC_BY_ID[q.giver] && NPC_BY_ID[q.turnIn || q.giver]); }
  const mine = QUESTS.filter((q) => q.lv > 40 || /^(m38|m39)$/.test(q.id)); assert.ok(mine.length >= 19, String(mine.length));
  for (const q of mine) {
    for (const o of q.obj) { for (const [x, z] of [...(o.pts || []), ...(o.path || []), ...(o.at ? [o.at] : [])]) assert.ok(free(x, z), `${q.id} ${x},${z}`); if (o.type === 'collect') assert.ok(ITEMS[o.item]); for (const id of [o.target, o.m]) if (id) assert.ok(MONSTERS[id], id); for (const f of o.foes || []) assert.ok(MONSTERS[typeof f[0] === 'string' ? f[0] : f[1]]); }
    for (const [id] of q.reward?.items || []) assert.ok(ITEMS[id], id); for (const k of ['offer', 'progress', 'done']) assert.ok(q[k], q.id);
  }
  for (let l = 41; l <= 48; l++) assert.ok(mine.some((q) => q.lv === l), 'Lv' + l);
  for (const id of ['star_jade', 'star_flower', 'silver_log', 'star_shard', 'star_horn', 'jelly_bell', 'old_slab', 'silver_silk', 'crow_plume', 'murk_lump', 'lamp_wick', 'sun_plume', 'night_heart']) assert.ok(ITEMS[id] && RECIPES.some((r) => r.in.some((i) => i.id === id)), id);
  for (const id of ['star_minnow', 'silver_bung', 'galaxy_carp', 'baby_mir']) assert.ok(ITEMS[id] && FISH[id], id);
  for (const k of ['general5', 'smith5']) for (const id of SHOPS[k]) assert.ok(ITEMS[id]?.buy, id); for (const n of NPCS) if (n.shop) assert.ok(SHOPS[n.shop], n.shop);
});

test('되찾은 별은 하나마다 힘을 보탠다', () => {
  assert.equal(starsOf([]), 0); assert.equal(starsOf(['m39', 'm46']), 0b1000001); assert.deepEqual(starMods(['m1']), {}); assert.equal(Object.keys(starMods(STARS.map((s) => s.q))).length, 7);
  const s = new Sim(), g = NPC_BY_ID.gyeonu, p = s.join('mage', 41, [g.x + 1, g.z + 1]); s.run(1); const atk = p.stats.atk;
  p.q.done.push('m37', 'm38'); p.q.active.m39 = [10, 0]; p.inv[p.inv.findIndex((x) => !x)] = { id: 'star_shard', n: 5 };
  s.send(p, { t: 'qTurnIn', id: 'm39' }); assert.ok(p.q.done.includes('m39'), JSON.stringify(p.out.slice(-2)).slice(0, 300)); assert.ok(p.stats.atk > atk, '첫째 별의 힘'); assert.deepEqual(s.errors, []);
});

// ---------------------------------------------------------------- 밤의 뱃속
const nt = (p, k) => p.out.filter((m) => m.t === 'dun' && m.s === 'nt' && (!k || m.k === k));
function enter(cls = 'swordsman') {
  const s = new Sim(), p = s.join(cls, 50); s.run(5); s.send(p, { t: 'dunGo', d: 'night', solo: true }); s.run(0.3); assert.ok(p.run?.dun, '들어갔다');
  const run = p.run; p.graceUntil = s.t + 1e9; const go = (i) => { const [x, z] = roomPos(run.dun, i); s.put(p, x, z + 5); s.run(0.4); };
  const wipe = () => { for (const m of [...run.mons]) if (!m.def.boss) killMonster(s.w, m, p); };
  return { s, p, run, go, wipe };
}

const lampRoom = (run, kind) => run.defs.findIndex((o) => o?.lamp && o.kind === kind);
const inner = (d) => d.links.map((_, k) => k).filter((k) => k && k !== d.maze.door);

test('밤의 뱃속: 들어갈 때마다 길이 바뀌지만 어느 방이든 갈 수 있다. 별빛은 방을 벗어나지 않는다', () => {
  const d = DUNGEONS.night, all = openOf(d.links.map((_, k) => k)); assert.equal(d.rooms.length, 11); assert.ok(hardLv(d) <= 54);
  for (let i = 0; i < d.rooms.length; i++) { const [x, z] = roomPos(d, i); assert.ok(terrainHeight(x, z) > 1, String(i)); assert.ok(dunWalk(d, all, x, z, 0.5)); }
  for (let i = 1; i <= 9; i++) { const [x2, z2] = roomPos(d, i); for (const [dx, dz] of STONES) assert.ok(dunWalk(d, all, x2 + dx, z2 + dz, 0.6)); } for (let i = 0; i < 7; i++) for (let j = 0; j < i; j++) assert.ok(Math.hypot(STONES[i][0] - STONES[j][0], STONES[i][1] - STONES[j][1]) > NIGHT.dipper.rad * 2 + 0.8);
  for (let t = 0; t < 80; t += 0.5) for (const k of [0, 0.3, 0.8]) { const [a, b] = driftAt(t, k), [c, e] = driftAt(t + 0.5, k); assert.ok(Math.hypot(a, b) < 12, String(Math.hypot(a, b))); assert.ok(Math.hypot(a - c, b - e) < 2.2, '따라 걸을 수 있다'); }
  const shapes = new Set(), lamps = new Set();
  for (let n = 0; n < 12; n++) {
    const { s, run } = enter(); for (let i = 1; i <= 9; i++) assert.ok(dunRoute(d, run.open, 0, i), `${i} 번 방까지 길이 있다`);
    assert.ok(!dunRoute(d, run.open, 0, 10), '우두머리의 문은 닫혀 있다'); assert.equal(inner(d).filter((k) => isOpen(run.open, k)).length, 8 + d.maze.extra);
    assert.equal(run.defs.filter((o) => o?.lamp).length, 3); assert.ok(!run.defs[d.maze.first]); assert.equal([...run.props].filter((e) => e.type === 'veil').length, (12 - 8 - d.maze.extra) * 2);
    shapes.add(run.open); lamps.add(run.defs.map((o, i) => (o?.lamp ? i : '')).join('')); assert.deepEqual(s.errors, []);
  }
  assert.ok(shapes.size > 6, '길'); assert.ok(lamps.size > 4, '별등 자리');
});

test('밤의 뱃속: 차례대로 밟으면 별자리가 이어지고, 틀리면 어둠이 솟는다. 별빛 안에서 버틴다. 별등 셋이면 문이 열린다', () => {
  const { s, p, run, go, wipe } = enter(), R = lampRoom(run, 'dipper'); go(R); s.run(1); wipe(); s.run(0.4); const st = run.st, [x, z] = roomPos(run.dun, R), step = (i) => { s.put(p, x + STONES[i][0], z + STONES[i][1]); s.run(0.25); };
  assert.equal(st.phase, 'show'); let m = nt(p, 'show').at(-1); assert.equal(m.seq.length, 3); s.put(p, x, z); s.run(5, () => st.phase === 'walk'); assert.equal(st.phase, 'walk');
  const bad = STONES.findIndex((_, i) => i !== m.seq[0]); p.graceUntil = 0; p.hp = p.stats.mhp; step(bad); assert.equal(nt(p, 'step').at(-1).ok, 0); assert.ok(p.hp < p.stats.mhp); assert.ok(run.mons.size, '어둠이 솟았다'); p.graceUntil = s.t + 1e9; wipe();
  s.put(p, x, z); s.run(6, () => st.phase === 'walk' && nt(p, 'show').length >= 2); assert.deepEqual(nt(p, 'show').at(-1).seq, m.seq, '같은 차례를 다시 보여 준다');
  for (let r = 0; r < 3; r++) { m = nt(p, 'show').at(-1); const want = m.seq.slice(); for (const i of want) { s.put(p, x + (STONES[i][0]) * 0.99, z + STONES[i][1]); s.run(0.25); } if (r < 2) { s.put(p, x - 1, z + 12); s.run(9, () => st.phase === 'walk' && st.round === r + 1); assert.equal(st.round, r + 1); } }
  s.run(2.5); assert.equal(run.step, 1); assert.equal(run.lamps[R].s, 1, '별등이 켜졌다'); assert.ok(!isOpen(run.open, run.dun.maze.door));
  s.run(9); go(lampRoom(run, 'drift')); s.run(3); const dr = nt(p, 'drift')[0]; assert.ok(dr); const S2 = run.st, spot = () => { const [a, b] = driftAt((s.t - S2.at) / 1000, S2.seed); return [S2.x + a, S2.z + b]; };
  p.graceUntil = 0; p.hp = p.stats.mhp; s.run(3, () => { wipe(); s.put(p, ...spot()); }); assert.equal(Math.ceil(p.hp), p.stats.mhp, '빛 안'); s.run(2.4, () => { wipe(); const [a, b] = spot(); s.put(p, a, b + (b > S2.z ? -7.5 : 7.5)); }); assert.ok(p.hp < p.stats.mhp * 0.95, '빛 밖');
  p.graceUntil = s.t + 1e9; s.run(60, () => { wipe(); s.put(p, ...spot()); return run.step >= 2; }); assert.equal(run.step, 2);
  s.run(9); go(lampRoom(run, 'fight')); s.run(20, () => { wipe(); return run.step >= 3; }); assert.equal(run.step, 3); s.run(1.5); assert.ok(isOpen(run.open, run.dun.maze.door), '문이 열렸다'); assert.deepEqual(run.to, [10]); assert.deepEqual(s.errors, []);
});

test('밤의 뱃속: 그림자는 쓰러지지 않고 쫓아오며, 별등이 켜진 방에는 들어오지 못한다', () => {
  const { s, p, run, go, wipe } = enter(), d = run.dun; go(d.maze.first); s.run(0.5); assert.ok(run.stalk.on); run.stalk.at = s.t; s.run(0.5); const m = run.stalk.m; assert.ok(m, '나타났다'); assert.equal(m.type, 'stalker');
  const d0 = Math.hypot(m.x - p.x, m.z - p.z); assert.ok(d0 > 16, '멀리서 온다'); const hp = m.hp; s.put(m, p.x + 5, p.z); s.cast(p, 'sw_dash', s.face(p, m)); s.run(0.4); assert.equal(m.hp, hp, '때려도 닿지 않는다');
  p.graceUntil = 0; p.hp = p.stats.mhp; s.run(12, () => !run.stalk.m); assert.equal(run.stalk.m, null); assert.ok(p.hp < p.stats.mhp * 0.8, '붙잡혔다'); s.run(6); assert.ok(!s.w.monsters.has(m.id), '붙잡고 나면 자취를 감춘다'); assert.equal(s.got(p, 'dark').length, 1); p.graceUntil = s.t + 1e9;
  // 별등이 켜진 방
  const R = lampRoom(run, 'fight'); go(R); s.run(20, () => { wipe(); return run.step >= 1; }); assert.equal(run.lamps[R].s, 1); s.run(1); const q = s.join('mage', 50); void q; run.stalk.at = s.t; s.run(2); assert.equal(run.stalk.m, null, '빛 속에 있으면 나타나지 않는다');
  const other = d.links.filter((l, k) => isOpen(run.open, k) && l.includes(R)).map((l) => (l[0] === R ? l[1] : l[0])).find((i) => i && !run.defs[i]?.kind) ?? d.maze.first; go(other); run.stalk.at = s.t; s.run(1); if (run.stalk.m) { const n = run.stalk.m, [x, z] = roomPos(d, R); s.put(p, x, z); s.run(4); assert.ok(Math.hypot(n.x - x, n.z - z) > d.rooms[R][2] - 2, '들어오지 못한다'); s.run(4); assert.equal(run.stalk.m, null, '놓치고 사라진다'); }
  skipTo(s.w, p, 4, true); s.run(1); assert.ok(run.boss); s.run(30); assert.equal(run.stalk.m, null); assert.deepEqual(s.errors, []);
});

function boss() { const g = enter('archer'), { s, p, run } = g; s.run(4); skipTo(s.w, p, 4); g.go(10); s.run(1); const k = run.night; assert.ok(k, '어둑시니가 나왔다'); assert.equal(nt(p, 'intro').length, 1); s.run(NIGHT.introSec); return { ...g, k, m: k.m, c: roomPos(run.dun, 10) }; }

test('어둑시니: 마주 보면 커지고, 등을 돌리면 쪼그라들어 비틀거린다', () => {
  const { s, p, run, k, m } = boss(); k.gazeAt = s.t; m.gcd = s.t + 1e9; m.cur = null; m.state = 'chase'; p.graceUntil = 0; p.hp = p.stats.mhp = 99999; s.put(p, m.x, m.z + 8); s.run(0.3, () => k.gaze); assert.ok(k.gaze); assert.ok(nt(p, 'gaze').length);
  s.run(NIGHT.gaze.warn + 0.3, () => { p.r = s.face(p, m); }); assert.equal(k.size, 1); assert.equal(m.form, 1); assert.ok(p.hp < 99999 * 0.7); assert.ok(m.atkMul > 1.05); assert.equal(s.got(p, 'dark').length, 1); assert.deepEqual(nt(p, 'stare').at(-1).hit, [p.id]);
  k.gazeAt = s.t + 1e9; m.gcd = s.t + 1e9; s.run(4);      // 이미 떨어지던 것이 지나가기를 기다린다
  p.hp = 99999; k.gazeAt = s.t; k.hold = 0; m.state = 'chase'; m.cur = null; s.run(0.4, () => k.gaze); s.run(NIGHT.gaze.warn + 0.3, () => { p.r = s.face(p, m) + Math.PI; }); assert.equal(k.size, 0); assert.ok(m.st & ST_BROKEN); assert.ok(m.frail > 0.2); assert.equal(p.hp, 99999); s.run(3.2); assert.equal(m.frail, 0); assert.ok(run.boss === m); assert.deepEqual(s.errors, []);
});

test('어둑시니: 그림자를 나누면 진짜를 찾고, 불이 꺼지면 별빛으로 간다. 마지막에는 별이 쏟아진다', () => {
  const { s, p, run, k, m, c } = boss(); k.gazeAt = s.t + 1e9; m.hp = Math.round(m.mhp * 0.65); m.state = 'chase'; m.cur = null; s.run(0.4, () => k.st === 'split'); assert.equal(k.st, 'split'); s.run(1.6); assert.equal(k.fakes.length, NIGHT.split.n[0] - 1); const sp = nt(p, 'split').at(-1); assert.ok(!sp.ids.includes(m.id));
  // 헛것은 한 대에 터진다
  s.clear(p); const f = k.fakes[0]; s.put(p, f.x * 0.6 + c[0] * 0.4, f.z * 0.6 + c[1] * 0.4); s.cast(p, 'b0', s.face(p, f)); s.run(1); assert.ok(f.dead); assert.equal(nt(p, 'fake').length, 1); assert.ok(!s.got(p, 'loot').length, '헛것은 아무것도 내놓지 않는다');
  m.hp -= m.mhp * 0.02; s.run(0.3); assert.equal(k.st, 'fight'); assert.equal(nt(p, 'merge').at(-1).ok, 1); assert.ok(m.st & ST_BROKEN); assert.equal(k.fakes.length, 0);
  // 불이 꺼진다
  s.run(6); k.gazeAt = s.t + 1e9; k.blackAt = s.t; m.gcd = s.t + 1e9; m.state = 'chase'; m.cur = null; k.hold = 0; s.run(0.4, () => k.black); const b = nt(p, 'black').at(-1); assert.equal(b.pools.length, 3); assert.equal(b.pools.filter((o) => o[2]).length, 1); for (const [x, z] of b.pools) assert.ok(dunWalk(run.dun, run.open, x, z, 0.5));
  p.graceUntil = 0; p.hp = p.stats.mhp = 99999; const good = b.pools.find((o) => !o[2]); s.put(p, good[0], good[1]); s.run(NIGHT.black.warn + 0.2, () => s.put(p, good[0], good[1])); assert.equal(p.hp, 99999); assert.equal(k.size, 0);
  // 두 번째 나누기는 놓친다
  m.hp = Math.round(m.mhp * 0.3); m.state = 'chase'; m.cur = null; k.hold = 0; k.blackAt = s.t + 1e9; s.run(0.6, () => k.st === 'split'); assert.equal(k.splits, 2); s.run(NIGHT.split.sec + 2, () => k.st === 'fight'); assert.ok(p.hp < 99999); assert.equal(k.size, 1);
  m.hp = Math.round(m.mhp * 0.14); m.state = 'chase'; m.cur = null; s.run(0.5, () => k.last); assert.equal(k.last, 1); assert.equal(k.size, 0); assert.ok(nt(p, 'stars').length);
  p.graceUntil = s.t + 1e9; m.dmgBy.set(p.id, m.mhp); killMonster(s.w, m, p); s.run(3); assert.equal(k.st, 'end'); assert.equal(run.state, 'play', '스러지는 장면 동안은 기다린다'); s.run(NIGHT.endSec); assert.equal(run.state, 'won'); assert.ok(s.got(p, 'loot').some((l) => l.items.some((i) => i.id === 'night_heart'))); assert.ok(p.dun.n.night >= 1); assert.deepEqual(s.errors, []);
});

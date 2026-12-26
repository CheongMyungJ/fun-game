// 우리 집: 자리와 규칙이 맞는지, 드나들고 꾸미고 심고 맡기고 놀러 가는 일이 제대로 되는지
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HOMES, HOME_MAX, FURN, FURN_IDS, MAKE_IDS, CROPS, CROP_IDS, JOBS, JOB_IDS, JOB_HOURS, KEEPSAKE, COZY, WATER, HELP, STORE_MAX,
  cozyOf, cozyRank, placeWhy, boxOf, grown, canWater, ripeAt, jobCount, jobGold, jobDone, jobYield, newHome,
} from '../../shared/home.js';
import { PLOT, HOUSE, BEDS, BED, KEEP, GATE, WALLS, toLocal, toWorld, inPlot, plotDist, floorAt, pushOut, boxesHit } from '../../shared/plot.js';
import { NPC_BY_ID, NPCS, STRUCTURE_LIST, SPAWNS, terrainHeight, groundHeight, areaAt, inTown, walkable, roadDist, generateNodes } from '../../shared/world.js';
import { insideSolid } from '../../shared/collision.js';
import { HERDS } from '../../shared/horses.js';
import { ITEMS } from '../../shared/items.js';
import { MATE_IDS } from '../../shared/mates.js';
import { wornLook } from '../../shared/matestory.js';
import { QUESTS, QUEST_BY_ID } from '../../shared/quests.js';
import { sanitizeHome, homeChanged } from '../../server/game/home.js';
import { joinMate } from '../../server/game/mates.js';
import { saveData } from '../../server/game/player.js';
import { countItem } from '../../server/game/inventory.js';
import { Refused } from '../../server/db/together.js';
import { Sim } from '../sim.js';

const HOUR = 3600e3, FRONT = toWorld(0, GATE.out);
const home = (o = {}) => ({ home: { ...newHome(), lv: 1, beds: [null, null, null, null], ...o } });
const full = (list) => ({ inv: list.map(([id, n]) => ({ id, n })) });
const go = (s, p, o = {}) => { p.lastCombatAt = 0; s.send(p, { t: 'home', a: 'go', ...o }); };
const act = (s, p, a, o = {}) => s.send(p, { t: 'home', a, ...o });
const wait = () => new Promise((r) => { setImmediate(r); });
// 놀러 가기와 방명록에 쓰는 가짜 DB
const fakeDb = (rows = {}) => {
  const seen = new Map(), nop = async () => [];
  return {
    seen, friends: async () => ({ list: [], reqs: [], sent: [] }), guildIdOf: async () => 0, guildJoins: nop, mails: nop,
    homeRow: async (id) => rows[id] || null,
    homeVisit: async (o, g, n, d, v) => { const k = [o, g, d, v.help ? 'h' : 'w'].join(); if (seen.has(k)) throw new Refused('done'); seen.set(k, { n, ...v }); },
    homeBook: async (o) => [...seen].filter(([k]) => k.startsWith(o + ',')).map(([, v]) => ({ n: v.n, w: v.word ?? -1, help: v.help ? 1 : 0, at: 1 })),
    homeHelps: async () => [],
  };
};
const befriend = (a, b) => { for (const [x, y] of [[a, b], [b, a]]) x.fr = { list: [{ id: y.charId, name: y.name, classId: y.classId, lv: y.lv }], reqs: [], sent: [] }; };

test('집터: 평평하고, 다른 것과 겹치지 않고, 대문 앞까지 걸어갈 수 있다', () => {
  for (let lx = -17.9; lx < PLOT.hw; lx += 2.2) for (let lz = -16.9; lz < PLOT.hd; lz += 2.1) {
    const [x, z] = toWorld(lx, lz);
    assert.ok(Math.abs(terrainHeight(x, z) - PLOT.h) < 0.02, `${lx},${lz}`);
    assert.equal(areaAt(x, z).id, 'home'); assert.ok(inTown(x, z)); assert.ok(insideSolid(x, z)); assert.ok(roadDist(x, z) > 0.8, '길이 집터를 지난다');
  }
  assert.deepEqual(toLocal(...toWorld(3, -4)).map((v) => Math.round(v * 1e6) / 1e6), [3, -4]);
  for (const s of STRUCTURE_LIST) assert.ok(plotDist(s.x, s.z) > 5, s.kind);
  for (const n of NPCS) assert.ok(plotDist(n.x, n.z) > 0.8, n.id);
  for (const n of generateNodes()) assert.ok(!inPlot(n.x, n.z, 2), n.type);
  for (const s of SPAWNS) assert.ok(plotDist(s.x, s.z) > s.r - 1 || s.r > 60, s.m);
  for (const h of HERDS) assert.ok(plotDist(h.x, h.z) > h.r);
  for (const q of QUESTS) for (const o of q.obj) for (const at of [...(o.pts || []), ...(o.path || []), ...(o.at ? [o.at] : [])]) assert.ok(plotDist(...at) > 2, q.id);
  // 길 끝에서 대문까지 막힘이 없다
  const [ax, az] = [47, 188], [bx, bz] = FRONT;
  for (let k = 0; k <= 1; k += 0.05) { const x = ax + (bx - ax) * k, z = az + (bz - az) * k; assert.ok(walkable(x, z) && !insideSolid(x, z, 0.4), `${x},${z}`); }
  assert.ok(Math.hypot(NPC_BY_ID.carpenter_beomgol.x - bx, NPC_BY_ID.carpenter_beomgol.z - bz) < 6);
});

test('집 안: 바닥이 이어지고 벽이 막고 문으로 드나든다', () => {
  assert.equal(floorAt(0, -10), HOUSE.floor); assert.equal(floorAt(0, 0), 0);
  let was = 0; for (let z = 0; z > -14; z -= 0.1) { const f = floorAt(0, z); assert.ok(Math.abs(f - was) / 0.1 < 1.5, '걸어 오를 수 있는 비탈'); was = f; }
  assert.ok(groundHeight(...toWorld(0, -10)) > PLOT.h + 0.4);
  const walk = (from, to) => { const p = [...from]; for (let i = 0; i < 400; i++) { const d = Math.hypot(to[0] - p[0], to[1] - p[1]); if (d < 0.2) return true; p[0] += (to[0] - p[0]) / d * 0.1; p[1] += (to[1] - p[1]) / d * 0.1; pushOut(p, 0.42, WALLS); } return false; };
  assert.ok(walk([0, 5], [0, -12]), '문으로 들어간다'); assert.ok(!walk([5, 0], [5, -12]), '벽은 못 지나간다');
  const out = pushOut([99, 99], 0.42, WALLS); assert.ok(out[0] < PLOT.hw && out[1] < PLOT.hd);
  for (const [x, z] of BEDS) { const [x0, z0, x1, z1] = KEEP.garden; assert.ok(x - BED.w / 2 >= x0 && x + BED.w / 2 <= x1 && z - BED.d / 2 >= z0 && z + BED.d / 2 <= z1); }
  for (let i = 0; i < BEDS.length; i++) for (let j = 0; j < i; j++) assert.ok(!boxesHit([...BEDS[i], BED.w / 2, BED.d / 2, 0], [...BEDS[j], BED.w / 2, BED.d / 2, 0]));
  assert.ok(boxesHit([0, 0, 1, 1, 0], [1.9, 0, 1, 1, 0])); assert.ok(!boxesHit([0, 0, 1, 1, 0], [2.2, 0, 1, 1, 0])); assert.ok(!boxesHit([0, 0, 1, 1, 0], [2.3, 2.3, 1, 1, Math.PI / 4]));
});

test('가구·작물·일 자료가 물건과 이어져 있다', () => {
  for (const f of Object.values(FURN)) {
    assert.ok(f.name.length <= 14 && f.desc.length <= 40, f.id); assert.ok(f.c > 0 && f.w > 0 && f.d > 0);
    if (f.mats) { for (const [id, n] of Object.entries(f.mats)) assert.ok(ITEMS[id]?.type === 'mat' && n > 0, `${f.id} ${id}`); assert.ok(f.lv >= 1); } else assert.ok(MATE_IDS.includes(f.from) || f.fromText, f.id);
    // 어디든 한 곳에는 놓을 수 있어야 한다
    let ok = 0; for (let x = -17; x <= 17; x += 1) for (let z = -16; z <= 16; z += 1) for (const r of [0, 2]) if (!placeWhy([], [f.id, x, z, r])) ok++;
    assert.ok(ok > 6, `${f.id} 놓을 자리 ${ok}`);
  }
  assert.equal(MAKE_IDS.length + MATE_IDS.length + FURN_IDS.filter((k) => FURN[k].fromText).length, FURN_IDS.length);
  for (const st of ['cook', 'sew', 'forge']) assert.ok(FURN_IDS.some((k) => FURN[k].station === st));
  for (const c of Object.values(CROPS)) { assert.ok(ITEMS[c.item], c.item); assert.ok(c.gold < c.n * ITEMS[c.item].value * 2); }
  for (const j of Object.values(JOBS)) { assert.ok(MATE_IDS.includes(j.best)); for (const [id, lv] of j.items || []) assert.ok(ITEMS[id] && lv >= 1, id); if (j.items) assert.ok(j.items.some((x) => x[1] === 1)); }
  for (let l = 1; l < HOMES.length; l++) { assert.ok(HOMES[l].beds <= BEDS.length); if (l > 1) { assert.ok(HOMES[l].max > HOMES[l - 1].max && HOMES[l].beds > HOMES[l - 1].beds); for (const id of Object.keys(HOMES[l].mats)) assert.ok(ITEMS[id]); } }
  const all = FURN_IDS.reduce((a, k) => a + FURN[k].c, 0);
  assert.ok(all + HOMES[HOME_MAX].cozy > COZY.at(-1).at, '가장 아늑한 집에 닿을 수 있다');
  for (const q of QUESTS) for (const [k] of q.reward.furn || []) assert.ok(FURN[k], q.id);
  assert.equal(QUESTS.filter((q) => q.reward.home).length, 1);
});

test('놓을 자리: 방과 마당을 가리고, 겹치지 않고, 문과 밭을 막지 않는다', () => {
  assert.equal(placeWhy([], ['soban', 0, -12, 0]), ''); assert.ok(placeWhy([], ['soban', 0, 3, 0])); assert.ok(placeWhy([], ['bench', 0, -12, 0])); assert.equal(placeWhy([], ['bench', -4, 3, 0]), '');
  assert.ok(placeWhy([], ['bench', KEEP.garden[0] + 2, 5, 0])); assert.ok(placeWhy([], ['fence', 0, 15, 0])); assert.ok(placeWhy([], ['seoan', 0, -7.8, 0])); assert.equal(placeWhy([], ['cushion', 0, -8, 0]), '');
  const items = [['mat', 0, -11, 0]];
  assert.equal(placeWhy(items, ['soban', 0, -11, 0]), '', '돗자리 위에 상을 놓는다'); assert.equal(placeWhy(items, ['cushion', 0, -11, 0]), '', '돗자리 위에 방석을 깐다');
  assert.ok(placeWhy(items, ['fur', 0, -11, 0]), '깔개끼리는 겹치지 않는다'); assert.ok(placeWhy([['bedding', 0, -11, 0]], ['cushion', 0, -11, 0]));
  assert.ok(placeWhy([['tea', 0, -11, 0]], ['soban', 0.5, -11, 0])); assert.equal(placeWhy([['tea', 0, -11, 0]], ['tea', 0.5, -11, 0], 0), '', '제자리에서 옮길 때는 저와 겹쳐도 된다');
  // 같은 가구를 늘어놓아도 아늑함은 조금씩만 는다
  const n = (k) => cozyOf({ lv: 1, items: Array.from({ length: k }, () => ['soban', 0, 0, 0]) }) - HOMES[1].cozy;
  assert.ok(n(1) === 3 && n(3) < 6 && n(9) === n(3)); assert.deepEqual([0, 39, 40, 999].map(cozyRank), [0, 0, 1, COZY.length - 1]);
});

test('저장된 것을 믿지 않고 고쳐 읽고, 놓을 수 없게 된 가구는 보관함으로 보낸다', () => {
  assert.deepEqual(sanitizeHome(undefined), newHome()); assert.deepEqual(sanitizeHome({ lv: 0, store: { soban: 5 } }), newHome());
  const h = sanitizeHome({ lv: 9, open: 7, items: [['soban', 0, -12, 0], ['soban', 0, -12, 0], ['__proto__', 0, 0, 0], ['bench', 1e9, NaN, 99], 5], store: { soban: 1e9, constructor: 4, tea: -3 }, beds: [{ k: 'ssuk', at: 5, w: 99 }, { k: 'toString', at: 1 }], jobs: { sol: { k: 'herb', h: 4, at: 1 }, bawu: { k: 'herb', h: 5, at: 1 }, __proto__: {} }, done: { sol: 3 } });
  assert.equal(h.lv, HOME_MAX); assert.equal(h.items.length, 1); assert.equal(h.store.soban, STORE_MAX * 4); assert.equal(h.store.bench, 1); assert.deepEqual(Object.keys(h.store).sort(), ['bench', 'soban']);
  assert.equal(h.beds.length, HOMES[HOME_MAX].beds); assert.equal(h.beds[0].w, WATER.max); assert.equal(h.beds[1], null); assert.deepEqual(Object.keys(h.jobs), ['sol']); assert.equal(h.open, 1);
  assert.deepEqual(sanitizeHome(JSON.parse(JSON.stringify(h))), h);
});

test('드나들기: 따로 떨어진 공간으로 갔다가 있던 곳으로 돌아온다. 담을 넘거나 싸우다 도망칠 수 없다', () => {
  const s = new Sim(), p = s.join('swordsman', 12, [-170, 245], home()), q = s.join('archer', 12, FRONT);
  joinMate(s.w, p, 'sol'); s.run(0.2); assert.equal(p.band.length, 1);
  p.lastCombatAt = s.t; act(s, p, 'go'); assert.equal(p.room, null, '싸우는 중에는 갈 수 없다');
  go(s, p); assert.ok(p.room); assert.ok(inPlot(p.x, p.z)); assert.equal(p.band.length, 0); s.run(0.3);
  const m = s.got(p, 'home', (x) => x.s === 'in')[0]; assert.equal(m.id, p.charId); assert.deepEqual(m.ms, [['sol', 1, wornLook('sol', p.mates.own.sol)]]); assert.ok(p.buffs.some((b) => b.id === 'rest' && b.xp > 0));
  assert.ok(!s.got(q, 'enter').some((x) => x.e.some((e) => e.id === p.id && inPlot(e.x, e.z))), '밖에서는 보이지 않는다');
  const at = [p.x, p.z], step = (lx, lz) => { p.budget = 8; const [x, z] = toWorld(lx, lz); s.send(p, { t: 'mv', x, z, r: 0, m: 1 }); };
  step(0, 10); assert.notDeepEqual([p.x, p.z], at); const now = [p.x, p.z]; step(0, 17.4); assert.deepEqual([p.x, p.z], now, '담을 넘지 못한다');
  assert.deepEqual([saveData(p, s.t).x, saveData(p, s.t).z], [-170, 245], '집에서 나가도 밖의 자리가 남는다');
  s.send(p, { t: 'ride', on: 1 }); s.send(p, { t: 'home', a: 'go' }); s.send(p, { t: 'dunGo', d: 'temple' }); assert.ok(p.room && !p.run);
  act(s, p, 'out'); assert.equal(p.room, null); assert.equal(p.grid, null); assert.ok(Math.hypot(p.x + 170, p.z - 245) < 0.1); assert.equal(p.band.length, 1); assert.equal(s.w.homes.size, 0);
  // 대문으로 들어갔으면 대문으로 나온다
  const g = s.join('mage', 9, toWorld(1.5, 18), home()); go(s, g); act(s, g, 'out'); assert.ok(Math.hypot(g.x - FRONT[0], g.z - FRONT[1]) < 0.1);
  // 집터 안쪽 자리가 저장되어 있던 사람은 대문 앞에서 시작한다. 집이 없으면 못 들어간다
  const old = s.join('mage', 9, toWorld(0, 0)); assert.ok(!inPlot(old.x, old.z)); go(s, old); assert.equal(old.room, null);
  s.put(old, ...FRONT); old.budget = 8; const [ix, iz] = toWorld(0, 12); s.send(old, { t: 'mv', x: ix, z: iz, r: 0, m: 1 }); assert.ok(!inPlot(old.x, old.z), '들판에서는 담 안으로 걸어 들어갈 수 없다');
  assert.deepEqual(s.errors.filter((e) => /TypeError|ReferenceError/.test(e) && /home/.test(e)), []);
});

test('푹 쉼은 접속을 끊어도 이어지고, 드나들어도 쌓이지 않는다', () => {
  const s = new Sim(), p = s.join('swordsman', 12, [-170, 245], home());
  go(s, p); const b = p.buffs.find((x) => x.id === 'rest'), d = JSON.parse(JSON.stringify(saveData(p, s.t))); act(s, p, 'out'); go(s, p); assert.equal(p.buffs.filter((x) => x.id === 'rest').length, 1);
  assert.ok(p.stats.mods.xp >= b.xp); const p2 = s.join('swordsman', 12, null, d); assert.ok(p2.buffs.some((x) => x.id === 'rest' && x.xp === b.xp));
});

test('가구: 만들어서 놓고 옮기고 넣는다. 내 집 안에서만 된다', () => {
  const s = new Sim(), p = s.join('swordsman', 12, [-170, 245], { ...home(), ...full([['pine_log', 50]]), gold: 500 });
  act(s, p, 'make', { k: 'wardrobe' }); act(s, p, 'make', { k: 'k_sol' }); act(s, p, 'make', { k: 'constructor' }); assert.deepEqual(p.home.store, {});
  act(s, p, 'make', { k: 'soban', n: 2 }); assert.equal(p.home.store.soban, 2); assert.equal(countItem(p.inv, 'pine_log'), 38); assert.equal(p.gold, 440); assert.ok(p.life.craft.xp > 0);
  act(s, p, 'put', { k: 'soban', x: 0, z: -12, r: 0 }); assert.equal(p.home.items.length, 0, '집 밖에서는 놓을 수 없다');
  go(s, p); act(s, p, 'put', { k: 'soban', x: 0.1, z: -12, r: 1 }); assert.deepEqual(p.home.items, [['soban', 0, -12, 1]]);
  act(s, p, 'put', { k: 'soban', x: 0.2, z: -12, r: 0 }); assert.equal(p.home.items.length, 1); act(s, p, 'put', { k: 'soban', x: 3, z: -12, r: 0 }); assert.equal(p.home.items.length, 2); assert.deepEqual(p.home.store, {});
  act(s, p, 'put', { k: 'soban', x: 3, z: -13, r: 0 }); assert.equal(p.home.items.length, 2, '없는 가구는 놓을 수 없다');
  act(s, p, 'put', { i: 1, k: 'soban', x: 4, z: -12, r: 3 }); assert.deepEqual(p.home.items[1], ['soban', 4, -12, 3]); act(s, p, 'put', { i: 7, k: 'soban', x: 4, z: -12, r: 3 }); act(s, p, 'put', { i: 0, k: 'tea', x: 4, z: -12, r: 3 }); assert.equal(p.home.items.length, 2);
  act(s, p, 'take', { i: 0, k: 'soban' }); assert.deepEqual(p.home.items, [['soban', 4, -12, 3]]); assert.equal(p.home.store.soban, 1); act(s, p, 'take', { i: 'all' }); assert.equal(p.home.store.soban, 2);
  assert.deepEqual(sanitizeHome(saveData(p, s.t).home), p.home, '저장한 그대로 읽힌다');
});

test('집 고쳐 짓기: 레벨과 재료가 있어야 하고, 밭과 가구 자리가 는다', () => {
  const H = HOMES[2], s = new Sim(), p = s.join('swordsman', H.lv - 1, [-170, 245], { ...home(), ...full(Object.entries(H.mats)), gold: H.gold });
  act(s, p, 'up'); assert.equal(p.home.lv, 1); p.lv = H.lv; act(s, p, 'up'); assert.equal(p.home.lv, 2); assert.equal(p.home.beds.length, H.beds); assert.equal(p.gold, 0); assert.equal(countItem(p.inv, 'pine_log'), 0); act(s, p, 'up'); assert.equal(p.home.lv, 2);
});

test('집에 놓은 부뚜막에서 요리하고, 모루에서 강화는 안 된다', () => {
  const s = new Sim(), p = s.join('swordsman', 12, [-170, 245], { ...home({ items: [['stove', 4, -13, 0]] }), ...full([['ssuk', 9]]) });
  s.send(p, { t: 'craft', recipe: 'r_food_ssuk', npc: 'home' }); assert.equal(countItem(p.inv, 'food_ssuk'), 0);
  go(s, p); s.send(p, { t: 'craft', recipe: 'r_food_ssuk', npc: 'home' }); assert.equal(countItem(p.inv, 'food_ssuk'), 0, '가까이 가야 한다');
  s.put(p, ...toWorld(4, -11)); s.send(p, { t: 'craft', recipe: 'r_food_ssuk', npc: 'home' }); assert.equal(countItem(p.inv, 'food_ssuk'), 1); s.send(p, { t: 'craft', recipe: 'r_iron_ingot', npc: 'home' }); assert.equal(countItem(p.inv, 'iron_ingot'), 0);
});

test('텃밭: 진짜 시간으로 자라고, 물을 주면 빨라지고, 다 자라야 거둔다', () => {
  const s = new Sim(), p = s.join('swordsman', 12, [-170, 245], { ...home(), gold: 100 });
  act(s, p, 'sow', { i: 0, k: 'ssuk' }); assert.equal(p.home.beds[0], null, '집 안에서만 심는다');
  go(s, p); act(s, p, 'sow', { i: 0, k: 'yeongji' }); assert.equal(p.home.beds[0], null, '채집 레벨이 모자라다'); act(s, p, 'sow', { i: 0, k: 'ssuk' }); act(s, p, 'sow', { i: 0, k: 'carrot' }); act(s, p, 'sow', { i: 9, k: 'ssuk' }); act(s, p, 'sow', { i: 1, k: 'toString' });
  const b = p.home.beds[0]; assert.equal(b.k, 'ssuk'); assert.equal(p.gold, 100 - CROPS.ssuk.gold); assert.equal(p.home.beds[1], null);
  assert.ok(canWater(b, s.w.now)); act(s, p, 'water', { i: 0 }); assert.equal(b.w, 1); act(s, p, 'water', { i: 0 }); assert.equal(b.w, 1, '반쯤 자란 뒤에야 한 번 더 줄 수 있다'); act(s, p, 'reap', { i: 0 }); assert.ok(p.home.beds[0]);
  s.t += HOUR * 0.25; act(s, p, 'water', { i: 'all' }); assert.equal(b.w, 2); assert.ok(ripeAt(b) < b.at + HOUR * 0.5 * 0.8);
  s.t += HOUR * 0.2; assert.equal(grown(b, s.t), 1); act(s, p, 'reap', { i: 'all' }); const n = countItem(p.inv, 'ssuk'); assert.ok(n === 9 || n === 18, String(n)); assert.equal(p.home.beds[0], null); assert.equal(p.deeds.cnt.reap, 1);
  for (const [id, c] of Object.entries(CROPS)) { const q = { k: id, at: 0, cut: 0, w: 0 }; assert.equal(grown(q, c.h * HOUR), 1); assert.ok(grown(q, c.h * HOUR * 0.5) === 0.5); }
  assert.ok(CROP_IDS.length >= 6);
});

test('동료 일: 접속을 끊은 동안에도 시간이 흐르고, 일하는 동안 따라나서지 못한다', () => {
  const s = new Sim(), p = s.join('swordsman', 20, [-170, 245], home());
  joinMate(s.w, p, 'sol'); joinMate(s.w, p, 'bawu'); s.run(0.1);
  act(s, p, 'job', { m: 'sol', k: 'herb', h: 3 }); act(s, p, 'job', { m: 'yeoul', k: 'herb', h: 4 }); act(s, p, 'job', { m: 'sol', k: 'valueOf', h: 4 }); assert.deepEqual(p.home.jobs, {});
  act(s, p, 'job', { m: 'sol', k: 'herb', h: 8 }); assert.ok(p.home.jobs.sol); assert.deepEqual(p.mates.on, ['bawu']); assert.deepEqual(p.band.map((e) => e.mate), ['bawu']);
  s.send(p, { t: 'mateGo', id: 'sol', slot: 0 }); assert.deepEqual(p.mates.on, ['bawu']); act(s, p, 'job', { m: 'sol', k: 'wood', h: 1 }); assert.equal(p.home.jobs.sol.k, 'herb');
  const d = JSON.parse(JSON.stringify(saveData(p, s.t))); s.w.removePlayer(p); s.t += HOUR * 8 + 1000;
  const q = s.join('swordsman', 20, null, d); assert.ok(jobDone(q.home.jobs.sol, s.t)); act(s, q, 'jobEnd', { m: 'sol' });
  assert.equal(countItem(q.inv, 'ssuk'), jobCount('sol', 'herb', 8, 1)); assert.deepEqual(q.home.jobs, {}); assert.ok(q.mates.own.sol.xp > 0); assert.equal(q.home.store.k_sol, 1, '여덟 시간을 채우면 정표를 만들어 온다'); act(s, q, 'jobEnd', { m: 'sol' }); assert.equal(q.home.done.sol, 8);
  // 일찍 부르면 일한 만큼만
  act(s, q, 'job', { m: 'bawu', k: 'trade', h: 4 }); const g = q.gold; act(s, q, 'jobEnd', { m: 'bawu' }); assert.equal(q.gold, g); act(s, q, 'job', { m: 'bawu', k: 'trade', h: 4 }); s.t += HOUR * 2; act(s, q, 'jobEnd', { m: 'bawu' }); assert.ok(q.gold > g && q.gold < g + jobGold('bawu', 4, 1, 20) * 0.5); assert.equal(q.home.done.bawu || 0, 0);
});

test('동료 일의 벌이: 오래 맡길수록 시간당은 줄고, 솜씨 좋은 일과 정이 보탬이 된다', () => {
  for (const k of JOB_IDS) for (const m of MATE_IDS) { const per = JOB_HOURS.map((h) => jobCount(m, k, h, 1) / h); assert.ok(per[0] > per[1] && per[1] > per[2]); assert.ok(jobCount(m, k, 8, 5) > jobCount(m, k, 8, 1)); if (JOBS[k].best === m) assert.ok(MATE_IDS.every((o) => jobCount(o, k, 8, 1) <= jobCount(m, k, 8, 1))); }
  let r = 0.1; const y = jobYield('sol', { k: 'herb', h: 8 }, 1, 20, 20, () => (r = (r * 7.3 + 0.17) % 1)); assert.ok(Object.keys(y.items).length >= 2); assert.equal(Object.values(y.items).reduce((a, b) => a + b, 0), jobCount('sol', 'herb', 8, 1));
  // 하루 종일 셋을 부려도 사냥의 곁다리를 넘지 않는다: 24시간 장사가 같은 레벨 사냥 한 시간 남짓
  assert.ok(jobGold('geumeum', 8, 5, 30) * 3 < 9000, String(jobGold('geumeum', 8, 5, 30) * 3));
  assert.ok(KEEPSAKE >= 8);
});

test('놀러 가기: 친구만, 문을 잠그면 못 들어온다. 텃밭을 돌봐 주고 글을 남긴다', async () => {
  const db = fakeDb(), s = new Sim({ db }), a = s.join('swordsman', 12, [-170, 245], home({ beds: [{ k: 'insam', at: 1.8e12, cut: 0, w: 0 }, null, null, null] })), b = s.join('mage', 12, [-170, 240]), c = s.join('mage', 12, [-170, 240]);
  await wait(); befriend(a, b);
  go(s, c, { id: a.charId }); await wait(); assert.equal(c.room, null, '모르는 사람 집에는 못 간다');
  go(s, b, { id: a.charId }); await wait(); assert.ok(b.room); assert.equal(b.room.own, a); assert.ok(b.buffs.some((x) => x.id === 'rest' && x.xp < 0.03));
  go(s, a); assert.equal(a.room, b.room); s.run(0.3); assert.ok(s.got(a, 'enter').some((m) => m.e.some((e) => e.id === b.id)), '한집에서 서로 보인다');
  act(s, b, 'put', { k: 'soban', x: 0, z: -12, r: 0 }); act(s, b, 'sow', { i: 1, k: 'ssuk' }); act(s, b, 'reap', { i: 0 }); assert.equal(a.home.beds[1], null);
  act(s, b, 'help'); await wait(); assert.equal(a.home.beds[0].cut, CROPS.insam.h * HOUR * HELP.cut); const g = b.gold; act(s, b, 'help'); await wait(); assert.equal(b.gold, g, '하루 한 번'); act(s, a, 'help'); await wait(); assert.equal(a.gold, a.gold);
  act(s, b, 'note', { w: 2 }); await wait(); act(s, a, 'book'); await wait(); assert.ok(s.got(a, 'home', (m) => m.s === 'book')[0].list.some((r) => r.n === b.name && r.w === 2));
  act(s, a, 'open', { v: 0 }); assert.equal(b.room, null, '문을 잠그면 손님은 나간다'); assert.ok(a.room); go(s, b, { id: a.charId }); await wait(); assert.equal(b.room, null);
});

test('놀러 가기: 주인이 없어도 저장된 집을 볼 수 있고, 주인이 들어오면 이어진다', async () => {
  const data = home({ items: [['soban', 0, -12, 0]], beds: [{ k: 'insam', at: 1.8e12, cut: 0, w: 0 }, null, null, null] });
  const db = fakeDb({ 77: { name: '먼친구', level: 15, data: JSON.stringify({ ...data, mates: { own: { sol: { xp: 100 } }, on: ['sol'] } }) } }), s = new Sim({ db }), b = s.join('mage', 12, [-170, 240]);
  await wait(); b.fr = { list: [{ id: 77, name: '먼친구' }], reqs: [], sent: [] };
  go(s, b, { id: 77 }); await wait(); assert.ok(b.room && !b.room.own); const m = s.got(b, 'home', (x) => x.s === 'in')[0]; assert.equal(m.h.items.length, 1); assert.deepEqual(m.ms, [['sol', 2, wornLook('sol', { xp: 100 })]]); assert.equal(m.n, '먼친구');
  act(s, b, 'help'); await wait(); assert.equal([...db.seen.values()][0].help, 1, '주인이 없으면 적어 둔다');
  s.n = 76; const a = s.join('swordsman', 15, [-170, 245], data); assert.equal(a.charId, 77); assert.equal(b.room.own, a); go(s, a); assert.equal(a.room, b.room);
  s.w.removePlayer(a); assert.ok(b.room && !b.room.own && b.room.snap.home.items.length === 1); act(s, b, 'out'); assert.equal(s.w.homes.size, 0);
  homeChanged(s.w, b);
});

test('임무: 목수의 부탁을 마치면 집과 첫 가구를 얻는다', () => {
  const q = QUEST_BY_ID.o1, N = NPC_BY_ID[q.giver], s = new Sim(), p = s.join('swordsman', 8, [N.x, N.z + 1]);
  s.send(p, { t: 'qAccept', id: 'o1' }); assert.ok(p.q.active.o1); p.q.active.o1 = q.obj.map((o) => o.n); s.send(p, { t: 'qTurnIn', id: 'o1' });
  assert.equal(p.home.lv, 1); assert.ok(p.home.store.soban && p.home.beds.length === HOMES[1].beds); s.send(p, { t: 'qAccept', id: 'o2' }); go(s, p); assert.ok(p.room);
  for (const [k, x, z] of [['soban', 0, -12], ['cushion', 1, -13.5], ['cushion', -1, -13.5], ['lamp', 5, -13]]) act(s, p, 'put', { k, x, z, r: 0 });
  act(s, p, 'sow', { i: 0, k: 'ssuk' }); act(s, p, 'sow', { i: 1, k: 'ssuk' }); assert.deepEqual(p.q.active.o2, [4, 2]);
  act(s, p, 'out'); s.put(p, N.x, N.z + 1); s.send(p, { t: 'qTurnIn', id: 'o2' }); assert.equal(p.home.store.bench, 1); for (const k of ['o1', 'o2', 'o3', 'o4', 'o5']) assert.ok(QUEST_BY_ID[k]);
});

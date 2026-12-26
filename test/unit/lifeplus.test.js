// 새 생활: 등급과 특기, 연장, 풀벌레, 도자기, 담그기, 납품, 흥정
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../sim.js';
import { LIFE_SKILLS, LIFE_MAX_LEVEL } from '../../shared/constants.js';
import { ITEMS, RECIPES, SHOPS } from '../../shared/items.js';
import { readFileSync } from 'node:fs';
import { glide } from '../../client/src/glide.js';
import { NPCS, NPC_BY_ID, TOWNS, terrainHeight } from '../../shared/world.js';
import { PERKS, LIFE_RANKS, hasPerk, rankName, rankNo, toolId, toolOf, TOOL_KINDS, lifeXp, WORK } from '../../shared/lifeskill.js';
import { BUGS, BUG_IDS, HUNTBUG, bugItem, bugPool, bugScare, bugWindows, rollBug, rollCm } from '../../shared/bugs.js';
import { N, POTS, POT_IDS, GLAZES, LUMP, KILN, KILN_STEPS, kilnBand, newKiln, stepKiln, runKiln, fireScore, shapeScore, press, potQ, potItem, cleanWork } from '../../shared/clay.js';
import { BREWS, JARS, ripe, stirNow, brewYield, cleanJar } from '../../shared/brew.js';
import { ORDER, FRIEND, TRIBUTE, ORDER_IDS, TRIBUTE_IDS, makeOrders, orderPay, orderTowns, friendRank, priceAt, tributeOf, tributeSum, tributeOk, cleanOrders, skillOf } from '../../shared/orders.js';
import { HAGGLE, RAISE, closing, moodOf, newHaggle, raise } from '../../shared/haggle.js';
import { countItem, addItem } from '../../server/game/inventory.js';
import { clearBugs, spawnBug, spreadHoney } from '../../server/game/bugs.js';
import { rollOrders } from '../../server/game/orders.js';
import { jarSlots } from '../../server/game/brewing.js';
import { saveData, sanitizeData } from '../../server/game/player.js';

const near = (s, p, id) => { const n = NPC_BY_ID[id]; s.put(p, n.x + 1.4, n.z + 1.4); p.mv = 0; };
const FIELD = [30, 60];

test('생활: 기술마다 등급 이름과 특기 셋이 있고, 만드는 데 드는 것과 나오는 것이 모두 있다', () => {
  assert.equal(LIFE_SKILLS.length, 8); assert.equal(LIFE_RANKS.length, 9); assert.equal(rankName(1), '풋내기'); assert.equal(rankName(LIFE_MAX_LEVEL), '신선의 손'); assert.equal(rankNo(39), 7);
  for (const k of LIFE_SKILLS) { assert.equal(PERKS[k].length, 3, k); assert.ok(PERKS[k].every(([lv, n, t]) => lv <= LIFE_MAX_LEVEL && n && t)); }
  for (const B of Object.values(BREWS)) { assert.ok(ITEMS[B.out], B.out); for (const id of Object.keys(B.in)) assert.ok(ITEMS[id], id); const cost = Object.entries(B.in).reduce((a, [id, n]) => a + ITEMS[id].value * n, 0); assert.ok(ITEMS[B.out].value * B.n > cost, B.name + ' 밑지는 장사'); }
  for (const k of POT_IDS) { assert.ok(ITEMS[potItem(k)] && ITEMS[potItem(k, 1)]); assert.equal(POTS[k].prof.length, N); }
  for (const id of [...ORDER_IDS, ...TRIBUTE_IDS]) assert.ok(ITEMS[id], id);
  for (const l of Object.values(SHOPS)) for (const id of l) assert.ok(ITEMS[id]?.buy > ITEMS[id].value, id);
  for (const role of ['clay', 'order']) assert.ok(NPCS.filter((n) => n.roles.includes(role)).length >= 4, role);
  for (const t of TOWNS) assert.ok(NPCS.some((n) => n.town === t.id && n.roles.includes('order')), t.id);
  assert.ok(lifeXp('gather', 30) > 0 && Object.values(WORK).every((v) => v > 0));
});

test('연장: 세 단계를 대장간에서 만들고, 가방의 가장 좋은 것이 캐는 시간을 줄인다', () => {
  for (const k of Object.keys(TOOL_KINDS)) for (const t of [1, 2, 3]) { assert.ok(ITEMS[toolId(k, t)]); assert.ok(RECIPES.some((r) => r.out.id === toolId(k, t))); }
  assert.equal(toolOf([{ id: 'tool_ore_1' }, null, { id: 'tool_ore_3' }, { id: 'tool_wood_2' }], 'ore'), 3);
  const s = new Sim(), node = [...s.w.nodes.values()].find((n) => n.type === 'ore_iron' && n.up), p = s.join('swordsman', 10, [node.x + 1, node.z]);
  s.send(p, { t: 'gather', id: node.id }); const slow = s.got(p, 'gather').at(-1).dur; s.send(p, { t: 'gatherCancel' });
  addItem(p.inv, 'tool_ore_3', 1); p.life.gather.lv = 20; s.send(p, { t: 'gather', id: node.id }); const fast = s.got(p, 'gather').at(-1).dur;
  assert.ok(fast < slow * 0.62 && fast >= 1.5, `${slow} → ${fast}`); const xp = p.xp; s.run(4); assert.ok(countItem(p.inv, 'iron_ore') > 0); assert.ok(p.xp > xp, '생활로도 경험치를 얻는다'); assert.deepEqual(s.errors, []);
});

test('풀벌레: 땅과 때마다 나오는 것이 있고, 채가 좋을수록 틈이 길다', () => {
  for (const l of [0, 1, 2, 3]) for (const d of [0.5, 0.95]) { const p = bugPool(l, d, 'clear'); assert.ok(p.length >= 1, `${l} ${d}`); for (let i = 0; i < 40; i++) assert.equal(BUGS[rollBug(l, d, 'clear', 1)].land, l); }
  assert.ok(!bugPool(0, 0.5, 'clear').some(([k]) => k === 'firefly')); assert.ok(bugPool(0, 0.95, 'clear').some(([k]) => k === 'firefly'));
  for (const k of BUG_IDS) { const c = rollCm(k); assert.ok(c >= BUGS[k].cm[0] && c <= BUGS[k].cm[1]); assert.ok(ITEMS[bugItem(k)]); const w = bugWindows(k, 0, () => 0.5), v = bugWindows(k, 3, () => 0.5); assert.equal(w.length, HUNTBUG.wins); assert.ok(v[0][1] - v[0][0] > w[0][1] - w[0][0]); for (let i = 1; i < 3; i++) assert.ok(w[i][0] > w[i - 1][1]); }
  assert.ok(bugScare('red', 5, 5) > bugScare('red', 1.5, 5) * 3); assert.equal(bugScare('red', 0, 2), 0); assert.equal(bugScare('red', 5, 20), 0);
});

test('풀벌레: 다가가 채를 들고 날개 접는 틈에 휘두르면 잡혀 도감에 남고, 헛치면 달아난다', () => {
  const s = new Sim({ empty: true }), p = s.join('archer', 12, FIELD), q = s.join('mage', 12, [FIELD[0] + 2, FIELD[1]]);
  const e = spawnBug(s.w, p, 'white'); assert.ok(e, '나타날 자리'); assert.ok(!e.only(q), '남에게는 보이지 않는다');
  s.put(p, e.x + 1.5, e.z); p.mv = 0; s.run(1); s.send(p, { t: 'touch', id: e.id });
  let net = s.got(p, 'bug', (m) => m.s === 'net').at(-1); assert.ok(net); assert.equal(net.wins.length, 3);
  s.run((net.wins[0][0] - 300) / 1000); s.send(p, { t: 'bug', a: 'swing', k: net.wins[0][0] - 320 }); assert.equal(s.got(p, 'bug').at(-1).s, 'miss'); assert.equal(e.hops, 1);
  s.run(3); assert.equal(e.s, 0); s.put(p, e.x + 1.5, e.z); s.run(0.6); s.send(p, { t: 'touch', id: e.id }); net = s.got(p, 'bug', (m) => m.s === 'net').at(-1);
  const k = Math.round((net.wins[0][0] + net.wins[0][1]) / 2); s.run(k / 1000); s.send(p, { t: 'bug', a: 'swing', k });
  assert.equal(s.got(p, 'bug').at(-1).s, 'catch'); assert.equal(countItem(p.inv, 'bug_white'), 1); assert.equal(p.life.bugs.white[0], 1); assert.ok(p.life.bug.xp > 0 || p.life.bug.lv > 1); assert.ok(e.gone);
  // 앞질러 보낸 시각은 받아 주지 않는다
  const f = spawnBug(s.w, p, 'red'); s.put(p, f.x + 1, f.z); s.run(0.5); s.send(p, { t: 'touch', id: f.id }); net = s.got(p, 'bug', (m) => m.s === 'net').at(-1); s.send(p, { t: 'bug', a: 'swing', k: net.wins[0][0] + 50 }); assert.equal(countItem(p.inv, 'bug_red'), 0); assert.ok(p.net);
  assert.deepEqual(s.errors, []);
});

test('풀벌레: 뛰어들면 놀라 달아나고, 살금살금 가면 남아 있다. 단물은 셋을 부른다', () => {
  const s = new Sim({ empty: true }), p = s.join('archer', 12, FIELD), go = (e, v) => { s.put(p, e.x + 8, e.z); s.run(1); const x0 = p.x, z0 = p.z, dx = e.x - x0, dz = e.z - z0, L = Math.hypot(dx, dz), sec = (L - 1.5) / v; s.run(sec, (t) => { const u = Math.min(1, (t * v) / L); s.put(p, x0 + dx * u, z0 + dz * u); }); };
  const a = spawnBug(s.w, p, 'red'); go(a, 5.4); assert.ok(a.hops >= 1, '뛰면 달아난다');
  s.w.players.get(p.id).pace = 0; const b = spawnBug(s.w, p, 'white'); go(b, 2); assert.equal(b.hops, 0, '걸으면 남는다');
  addItem(p.inv, 'honey', 1); const n = p.bugs.length; s.send(p, { t: 'use', slot: p.inv.findIndex((o) => o?.id === 'honey') }); assert.ok(p.bugs.length > n); assert.equal(countItem(p.inv, 'honey'), 0);
  s.put(p, 0, 210); s.run(1); assert.equal(p.bugs.length, 0, '마을에 들어가면 사라진다'); assert.deepEqual(s.errors, []);
});

test('풀벌레: 물가에서도 마른 땅에만 앉고, 놀라 옮겨 앉은 자리를 화면도 그대로 따라간다', () => {
  const s = new Sim({ empty: true }), p = s.join('archer', 12, [60, 20]);
  for (let i = 0; i < 120; i++) { const e = spawnBug(s.w, p, 'white'); if (e) assert.ok(terrainHeight(e.x, e.z) > 0, `${e.x} ${e.z}`); }
  clearBugs(s.w, p); const e = spawnBug(s.w, p, 'white'), x0 = e.x, z0 = e.z, ent = { kind: 'o', x: x0, z: z0, tx: x0, tz: z0, y: 0, group: { position: { set(x, y, z) { this.x = x; this.y = y; this.z = z; } } } }, n = s.got(p, 'snap').length;
  s.put(p, e.x + 1.5, e.z); s.run(0.5); s.send(p, { t: 'touch', id: e.id }); s.run(0.2); s.send(p, { t: 'bug', a: 'swing', k: 150 }); assert.equal(e.hops, 1); s.run(3); assert.ok(Math.hypot(e.x - x0, e.z - z0) > 6);
  for (const m of s.got(p, 'snap').slice(n)) for (const v of m.s) if (v[0] === e.id) { [, ent.tx, ent.tz] = v; for (let i = 0; i < 3; i++) glide(ent, 1 / 30, () => 0); }
  for (let i = 0; i < 40; i++) glide(ent, 1 / 30, () => 0);
  assert.ok(Math.hypot(ent.x - e.x, ent.z - e.z) < 0.05, `그린 자리 ${ent.x},${ent.z} 서버 자리 ${e.x},${e.z}`); assert.equal(ent.group.position.x, ent.x);
  assert.match(readFileSync(new URL('../../client/src/entities.js', import.meta.url), 'utf8'), /ent\.kind === 'o' && \(ent\.tx !== ent\.x[^\n]*glide\(ent, dt/); assert.deepEqual(s.errors, []);
});

const good = (k) => POTS[k].prof.map((v) => Math.round(v * 100));
const bellows = (wide = 0) => { const s = newKiln(), f = []; for (let k = 1; k <= KILN_STEPS; k++) { const [a, b] = kilnBand(k * KILN.step, wide), puff = s.h + s.v * 0.8 < (a + b) / 2 - 0.02 && (!f.length || k - f.at(-1) >= 3); if (puff) f.push(k); stepKiln(s, puff, wide); } return f; };
test('도자기: 본에 가까울수록 점수가 높고, 아무렇게나 두면 낮다. 가마는 풀무로 다스린다', () => {
  for (const k of POT_IDS) { assert.equal(shapeScore(k, POTS[k].prof), 1); assert.ok(shapeScore(k, LUMP) < 0.62, `${k} ${shapeScore(k, LUMP)}`); const off = POTS[k].prof.map((v, i) => v + (i % 2 ? 0.04 : -0.04)); const v = shapeScore(k, off); assert.ok(v > 0.8 && v < 1, `${k} ${v}`); }
  let q = LUMP; for (let n = 0; n < 14; n++) for (let i = 0; i < N; i++) q = press(q, i / (N - 1), POTS.maebyeong.prof[i]); assert.ok(shapeScore('maebyeong', q) > 0.85, '손가락만으로 본을 맞출 수 있다 ' + shapeScore('maebyeong', q));
  const f = bellows(), v = fireScore(runKiln(f)); assert.ok(v > 0.85, `잘 다스린 불 ${v} (${f.length}번)`); assert.ok(fireScore(runKiln([])) < 0.2); assert.ok(fireScore(runKiln(Array.from({ length: KILN_STEPS }, (_, i) => i + 1))) < 0.2); assert.ok(f.length > 8 && f.length < 60);
  assert.equal(potQ(1, 1), 3); assert.equal(potQ(0.3, 0.2), 0); assert.equal(potQ(0.95, 0.3), 2); assert.equal(cleanWork({ k: 'dal', p: [1] }), null); assert.equal(cleanWork({ k: 'dal', p: good('dal'), g: 'x', m: 'crane', q: 9 }).g, 'ash');
});

test('도자기: 옹기장이 앞에서 빚고 구워 그릇을 얻고, 작품은 우리 집에 남는다', () => {
  const s = new Sim({ empty: true }), p = s.join('mage', 12, [0, 210]); near(s, p, 'potter_beomgol'); addItem(p.inv, 'chalheuk', 10); addItem(p.inv, 'pine_log', 10);
  s.send(p, { t: 'clay', a: 'start', npc: 'potter_beomgol', k: 'dal' }); assert.ok(!p.clay, '솜씨가 모자라면 못 빚는다');
  s.send(p, { t: 'clay', a: 'start', npc: 'potter_beomgol', k: 'sabal' }); assert.equal(s.got(p, 'clay').at(-1).s, 'wheel');
  s.send(p, { t: 'clay', a: 'shape', p: good('sabal') }); assert.equal(p.clay.st, 'wheel', '눈 깜짝할 새에는 못 빚는다'); s.run(6); s.send(p, { t: 'clay', a: 'shape', p: good('sabal') }); assert.equal(s.got(p, 'clay').at(-1).a, 100); assert.equal(countItem(p.inv, 'chalheuk'), 8); assert.equal(countItem(p.inv, 'pine_log'), 8);
  s.send(p, { t: 'clay', a: 'fire', g: 'red', m: 'none' }); assert.equal(p.clay.st, 'paint', '아직 못 쓰는 유약'); s.send(p, { t: 'clay', a: 'fire', g: 'ash', m: 'line' }); const f = bellows(); s.send(p, { t: 'clay', a: 'done', f }); assert.equal(p.clay.st, 'kiln'); s.run(KILN.sec); s.send(p, { t: 'clay', a: 'done', f });
  const d = s.got(p, 'clay').at(-1); assert.equal(d.s, 'done'); assert.equal(d.q, 3); assert.equal(countItem(p.inv, 'pot_c_sabal_x'), 1); assert.ok(p.deeds);
  p.home.lv = 1; s.send(p, { t: 'clay', a: 'keep', i: 0 }); assert.equal(p.home.pots[0].k, 'sabal'); assert.equal(p.home.store.work1, 1); assert.deepEqual(p.home.pots[0].p, good('sabal')); assert.deepEqual(s.errors, []);
});

test('담그기: 안치고, 때마다 젓고, 익으면 거둔다. 꺼 두어도 익고 저장에도 남는다', () => {
  const s = new Sim({ empty: true }), p = s.join('swordsman', 12, [0, 210]); near(s, p, 'tavern_beomgol'); const npc = 'tavern_beomgol'; for (const [id, n] of [['ssal', 20], ['nuruk', 5], ['pumpkin', 2], ['ssuk', 6]]) addItem(p.inv, id, n);
  s.send(p, { t: 'brew', a: 'set', npc, i: 0, k: 'sansamju' }); assert.ok(!p.life.jars[0]); s.send(p, { t: 'brew', a: 'set', npc, i: 5, k: 'honey' }); assert.ok(!p.life.jars[5], '없는 독');
  s.send(p, { t: 'brew', a: 'set', npc, i: 1, k: 'honey' }); assert.equal(p.life.jars[1].k, 'honey'); assert.equal(countItem(p.inv, 'pumpkin'), 1); s.send(p, { t: 'brew', a: 'take', npc, i: 1 }); assert.ok(p.life.jars[1]);
  const j = p.life.jars[1], H = 3600e3; for (const [u, k] of [[0.1, -1], [0.25, 0], [0.5, 1], [0.8, 2]]) { assert.equal(stirNow(j, j.at + u * j.h * H), k, String(u)); if (k >= 0) { j.at = s.w.now - u * j.h * H; s.send(p, { t: 'brew', a: 'stir', npc, i: 1 }); assert.equal(stirNow(j, s.w.now), -1); } }
  assert.equal(j.s, 7); assert.equal(brewYield(j), BREWS.honey.n + 1); const back = sanitizeData(JSON.parse(JSON.stringify(saveData(p, s.w.now))), 'swordsman', 12); assert.equal(back.life.jars[1].k, 'honey'); assert.equal(back.life.jars[1].s, 7);
  j.at = s.w.now - 2 * H; assert.equal(ripe(j, s.w.now), 1); s.send(p, { t: 'brew', a: 'take', npc, i: 1 }); assert.equal(countItem(p.inv, 'honey'), 4); assert.equal(p.life.jars[1], null);
  assert.equal(jarSlots(p.life), JARS.base); addItem(p.inv, 'pot_c_onggi', 1); s.send(p, { t: 'brew', a: 'jar', npc }); assert.equal(jarSlots(p.life), JARS.base + 1); p.life.brew.lv = 10; assert.equal(jarSlots(p.life), JARS.base + 2);
  addItem(p.inv, 'dr_makgeolli', 1); addItem(p.inv, 'food_ssuk', 1); for (const id of ['dr_makgeolli', 'food_ssuk']) s.send(p, { t: 'use', slot: p.inv.findIndex((o) => o?.id === id) }); assert.deepEqual(p.buffs.map((b) => b.id).sort(), ['drink', 'food'], '술과 음식은 따로 듣는다');
  assert.equal(cleanJar({ k: 'x', at: 1 }), null); assert.deepEqual(s.errors, []);
});

test('납품: 날마다 마을마다 셋, 솜씨에 맞는 것이 붙고, 들어주면 단골이 되어 싸게 산다', () => {
  const life = (lv) => Object.fromEntries(LIFE_SKILLS.map((k) => [k, { lv, xp: 0 }]));
  for (const lv of [1, 5, 12, 20, 40]) for (const t of TOWNS) { const l = makeOrders('2027-01-0' + (lv % 9), t.id, life(lv), 'a'); assert.equal(l.length, ORDER.per, `${lv} ${t.id}`); assert.equal(new Set(l.map((x) => x[0])).size, 3); assert.equal(new Set(l.map((x) => skillOf(x[0]))).size, 3); for (const [id, n] of l) { const g = orderPay(id, n); assert.ok(g.gold > ITEMS[id].value * n && g.pt >= 8 && n >= 1); } }
  assert.deepEqual(makeOrders('d', 'naru', life(3), 'x'), makeOrders('d', 'naru', life(3), 'x')); assert.equal(orderTowns(10).length, 3); assert.equal(orderTowns(50).length, 6);
  const s = new Sim({ empty: true }), p = s.join('swordsman', 12, [0, 210]), npc = 'merchant_beomgol'; near(s, p, npc); const O = p.life.ord, L = O.o.beomgol; assert.equal(L.length, 3);
  const g0 = p.gold; s.send(p, { t: 'order', a: 'give', npc, i: 0, id: L[0][0] }); assert.equal(L[0][2], 0); for (const [i, [id, n]] of L.entries()) { addItem(p.inv, id, n); s.send(p, { t: 'order', a: 'give', npc, i, id }); assert.equal(L[i][2], 1, id); assert.equal(countItem(p.inv, id), 0); } assert.ok(p.gold > g0); assert.ok(O.pt.beomgol >= 32); const pt = O.pt.beomgol; s.send(p, { t: 'order', a: 'give', npc, i: 0, id: L[0][0] }); assert.equal(O.pt.beomgol, pt, '두 번은 안 된다');
  O.pt.beomgol = 200; assert.equal(friendRank(200), 2); s.send(p, { t: 'order', a: 'gift', npc }); assert.equal(O.g.beomgol, 1); s.send(p, { t: 'order', a: 'gift', npc }); s.send(p, { t: 'order', a: 'gift', npc }); assert.equal(O.g.beomgol, 2);
  p.gold = 10000; s.send(p, { t: 'buy', npc, item: 'pot_hp1', n: 10 }); assert.equal(10000 - p.gold, priceAt(ITEMS.pot_hp1.buy, 200) * 10); assert.ok(priceAt(1000, 200) < 1000);
  const was = JSON.stringify(O.o); O.d = '2020-01-01'; O.tr = 2; assert.ok(rollOrders(p, s.w.now)); assert.equal(O.tr, 0); assert.ok(O.o.beomgol.every((x) => !x[2])); void was; assert.deepEqual(cleanOrders(JSON.parse(JSON.stringify(O))), O); assert.deepEqual(s.errors, []);
});

test('진상: 서로 다른 으뜸 셋으로 궤를 채워 하루 두 번 올린다', () => {
  const s = new Sim({ empty: true }), p = s.join('swordsman', 30, [0, 210]), npc = 'merchant_beomgol'; near(s, p, npc); p.inv = p.inv.map(() => null); const l = [['pot_c_sabal_x', 3], ['bug_rhino', 2], ['sansam', 1]];
  assert.ok(tributeSum(l) < 200 && tributeOk([...l, ['pearl', 1]])); assert.ok(!tributeOk([['sansam', 9]]), '한 가지로는 안 된다');
  const give = [...l, ['pearl', 1]]; for (const [id, n] of give) addItem(p.inv, id, n * 4); for (let i = 0; i < 3; i++) s.send(p, { t: 'order', a: 'tribute', npc, l: give }); assert.equal(p.life.ord.tr, TRIBUTE.day); assert.equal(countItem(p.inv, 'pearl'), 2); assert.ok(countItem(p.inv, 'essence') > 20); assert.ok(TRIBUTE_IDS.every((id) => tributeOf(id) > 0)); assert.deepEqual(s.errors, []);
});

test('흥정: 욕심을 부리면 토라지고, 알맞게 멈추면 이문이 는다', () => {
  let sum = 0, bust = 0; const R = (n) => () => ((n = (n * 16807) % 2147483647) / 2147483647), T = 600, life = { trade: { lv: 10 } };
  for (const [up, lo, hi] of [[1, 0.03, 0.075], [2, 0.03, 0.16]]) { sum = 0; for (let i = 1; i <= T; i++) { const r = R(i * 7919), g = newHaggle(life, r); for (let k = 0; k < up; k++) if (!g.bust) raise(g, 1, life, r); sum += closing(g); } assert.ok(sum / T > lo && sum / T < hi, `${up}: ${sum / T}`); }
  sum = 0; for (let i = 1; i <= T; i++) { const r = R(i * 104729), g = newHaggle(life, r); while (!g.bust && moodOf(g) < 2) raise(g, 0, life, r); while (!g.bust && moodOf(g) === 2) raise(g, 0, life, r); if (g.bust) bust++; sum += closing(g); } assert.ok(sum / T > 0.05, `낯빛을 읽는 사람 ${sum / T}`); assert.ok(bust < T * 0.5, `토라짐 ${bust}`);
  for (let i = 1; i < 50; i++) { const r = R(i), g = newHaggle(life, r); for (let k = 0; k < 20 && !g.bust; k++) raise(g, 1, life, r); assert.equal(closing(g), HAGGLE.bust); }
  const s = new Sim({ empty: true }), p = s.join('swordsman', 12, [0, 210]), npc = 'trader_naru'; near(s, p, npc); const good = Object.values(ITEMS).find((d) => d.type === 'trade' && d.origin === 'beomgol').id; addItem(p.inv, good, 5); addItem(p.inv, 'dr_makgeolli', 2); const slot = p.inv.findIndex((o) => o?.id === good), g0 = p.gold;
  s.send(p, { t: 'hag', a: 'on', npc, slot, n: 5 }); assert.equal(s.got(p, 'hag').at(-1).mood, 0); s.send(p, { t: 'hag', a: 'up', i: 0, npc, slot, n: 5 }); s.send(p, { t: 'hag', a: 'up', i: 2, npc, slot, n: 5 }); s.send(p, { t: 'hag', a: 'up', i: 2, npc, slot, n: 5 }); assert.equal(countItem(p.inv, 'dr_makgeolli'), 1, '술은 한 잔만'); assert.equal(countItem(p.inv, good), 5);
  s.send(p, { t: 'hag', a: 'deal', npc, slot, n: 5 }); assert.equal(countItem(p.inv, good), 0); assert.ok(p.gold > g0); assert.ok(!p.hag[npc]); assert.equal(RAISE.length, 3); assert.deepEqual(s.errors, []);
});

test('특기: 레벨이 되면 저절로 듣는다', () => {
  assert.ok(!hasPerk({ cook: { lv: 9 } }, 'cook', 0)); assert.ok(hasPerk({ cook: { lv: 10 } }, 'cook', 0));
  const s = new Sim({ empty: true }), p = s.join('swordsman', 12, [0, 210]); near(s, p, 'tavern_beomgol'); p.life.cook.lv = 30; for (let i = 0; i < 8; i++) { addItem(p.inv, 'ssuk', 300); s.send(p, { t: 'craft', npc: 'tavern_beomgol', recipe: 'r_food_ssuk', n: 20 }); }
  const all = s.got(p, 'craftOk'); assert.ok(all.length >= 1 && all.some((m) => m.plus > 0), '요리는 덤이 나온다'); assert.ok(FRIEND.at(-1).gift.some(([id]) => id === 'c_back_jige')); assert.ok(GLAZES.ash.lv === 1); assert.deepEqual(s.errors, []); void spreadHoney;
});

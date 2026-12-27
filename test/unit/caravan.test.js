// 짐수레 무역길: 길의 모양, 짐 싣기와 값, 덜컹임·비·산적·길손, 이어하기와 호위 몫
import test from 'node:test';
import assert from 'node:assert/strict';
import { VAN, STOPS, STOP_IDS, ROUTES, ROUTE, DEPOTS, RANKS, GOOD_IDS, GUESTS, FINDS, OX_CARE, outOf, wayOf, spotOn, onWay, bumpsOf, eventsOf, dealOf, priceMul, goodOf, rankOf, cleanVan, vanCode, vanParse, pushAt, vanSpeed, creditOf } from '../../shared/caravan.js';
import { walkable, inBounds, landNo, groundHeight, deckAt, STEP_UP } from '../../shared/world.js';
import { insideSolid } from '../../shared/collision.js';
import { killMonster } from '../../server/game/monsters.js';
import { killPlayer } from '../../server/game/combat.js';
import { Sim } from '../sim.js';

const last = (s, p, a) => s.got(p, 'van', (m) => m.s === a).at(-1);
const start = (o = {}) => { const s = new Sim(), d = DEPOTS.find((q) => q.s === (o.s || 'beomgol') && outOf(q.s).length), p = s.join('swordsman', o.lv || 30, [d.x + 2, d.z], o.x); p.gold = 90000; return { s, p }; };
const go = (s, p, o = {}) => s.send(p, { t: 'van', a: 'go', s: 'beomgol', id: 'naru', wild: 0, load: ['rice', 'paper', 'honey'], ...o });
// 길을 따라 d 까지 몬다. off 는 길 가운데서 비키는 만큼
function drive(s, p, to, v = 5, stop = () => false) { const V = p.vt; for (let i = 0; i < 4000 && p.vt && p.ride?.van && !V.ev?.hold && V.t.d < to && !stop(); i++) { const [x, z, r] = spotOn(V.w, V.t.d + v * 0.1); s.send(p, { t: 'mv', x, z, r, m: 1 }); s.run(0.1); } }

test('길은 모두 걸어갈 수 있고, 짐터·돌·만날 일이 길 위에 있다', () => {
  for (const r of ROUTES) for (const wild of [0, 1]) for (const from of [r.a, r.b]) {
    const w = wayOf(r.id, from, wild); assert.ok(w.len > 180 && w.len < 1400, r.id + ' ' + w.len);
    for (let d = 0; d < w.len; d += 3) { const [x, z] = spotOn(w, d); assert.ok(inBounds(x, z) && walkable(x, z) && !insideSolid(x, z, 0.5), `${r.id} ${wild} ${d | 0} ${x | 0},${z | 0}`); }
    const E = eventsOf(r.id, from, wild, 77, 0); assert.ok(E.length >= 2 && E.every((e, i) => e.d > 20 && e.d < w.len - VAN.end && (!i || e.d > E[i - 1].d)), r.id);
    for (const b of bumpsOf(r.id, from, wild, 77)) { const [, off] = onWay(w, b.x, b.z, b.d); assert.ok(off < 4); }
  }
  assert.equal(new Set(DEPOTS.map((d) => d.s)).size, STOP_IDS.length); for (const d of DEPOTS) assert.ok(walkable(d.x, d.z));
  assert.equal(new Set(GOOD_IDS).size, STOP_IDS.length * 3); assert.ok(FINDS.some((f) => f.good) && FINDS.some((f) => !f.good));
});

test('멀리, 험하게 갈수록 더 남고, 상한 짐은 덜 받는다', () => {
  const a = dealOf('rice', 'salt', 'beomgol', 0), b = dealOf('rice', 'sanchae', 'beomgol', 0), c = dealOf('rice', 'sanchae', 'beomgol', 1); assert.ok(b.gain > a.gain && c.gain > b.gain && c.cost > b.cost);
  assert.ok(priceMul(100) > priceMul(85) && priceMul(85) > priceMul(50) && priceMul(0) > 0.3); assert.ok(priceMul(0) * (a.cost + a.gain) < a.cost);
  assert.ok(creditOf('sanchae', 'beomgol', 1, 1) > creditOf('naru', 'beomgol', 0, 1)); assert.ok(vanSpeed({ n: 6 }) < vanSpeed({ n: 1 }) && vanSpeed({ n: 3, trot: 1 }) > 7);
  const v = vanParse(vanCode({ c: 800, ox: 'chik' }, [{ id: 'rice' }, { id: 'pearl' }], 1, 'guest_fox')); assert.deepEqual([v.cart, v.ox, v.load, v.cover, v.guest], [3, 'chik', 'bd', true, 'guest_fox']);
});

test('싣고 떠나 닿으면 값을 받고 상단의 신용이 쌓인다', () => {
  const { s, p } = start(); go(s, p, { load: ['rice', 'rice', 'rice', 'rice'] }); assert.equal(p.vt, null);      // 짐칸은 셋
  go(s, p, { load: ['pearl'] }); assert.equal(p.vt, null); go(s, p, { id: 'glass' }); assert.equal(p.vt, null);
  const g0 = p.gold; go(s, p); assert.ok(p.vt && p.ride?.van); const cost = p.van.trip.load.reduce((a, q) => a + q.cost, 0); assert.equal(p.gold, g0 - cost); go(s, p); assert.equal(p.gold, g0 - cost);
  p.vt.E.length = 0; drive(s, p, 1e9); const e = last(s, p, 'end'); assert.ok(e, '닿았다'); assert.equal(p.vt, null); assert.equal(p.ride, null); assert.equal(p.van.trip, null);
  assert.equal(p.gold, g0 - cost + e.gold); assert.ok(e.gold > cost && e.c > 5 && e.xp > 0); assert.equal(p.van.n, 1); assert.equal(p.van.d, 1); assert.deepEqual(s.errors, []);
});

test('제값은 하루 네 번. 그 뒤에는 덜 남는다', () => {
  const { s, p } = start(); p.van.d = VAN.paid; go(s, p); p.vt.E.length = 0; drive(s, p, 1e9); const e = last(s, p, 'end'); assert.equal(e.paid, 0); assert.equal(e.xp, 0); assert.equal(e.c, 1); assert.ok(e.gold > e.cost);
});

test('돌을 빠르게 밟으면 깨지는 짐이 상하고, 천천히 지나면 멀쩡하다', () => {
  const run = (v) => { const { s, p } = start(); go(s, p, { load: ['honey', 'rice'] }); const V = p.vt; V.E.length = 0; V.L = V.L.filter((b) => b.k !== 'grass').slice(0, 1); const b = V.L[0], [x, z] = spotOn(V.w, b.d); b.x = x; b.z = z; drive(s, p, b.d + 8, v); return V.t.load.map((q) => q.c); };
  const [h, r] = run(5.2), slow = run(3.4); assert.ok(h < 99.9 && h < r, `${h} ${r}`); assert.deepEqual(slow, [100, 100]);
});

test('비에는 젖는 짐이 상하고 거적을 덮으면 괜찮다', () => {
  for (const cover of [0, 1]) { const { s, p } = start(); go(s, p, { load: ['paper'] }); p.vt.E.length = 0; p.vt.rain = s.t + 20000; if (cover) s.send(p, { t: 'van', a: 'cover' }); s.run(10); const c = p.vt.t.load[0].c; assert.ok(cover ? c > 97 : c < 92, `${cover} ${c}`); }
});

test('산적: 도둑이 짐을 메고 달아나고, 잡으면 되찾는다. 다 물리쳐야 다시 오른다', () => {
  const { s, p } = start(); go(s, p); const V = p.vt; V.E = [{ k: 'foe', d: 30, v: 1 }]; drive(s, p, 40); assert.equal(V.ev?.k, 'foe'); assert.equal(p.ride, null); assert.ok(V.cart && V.foes.size === 3);
  s.send(p, { t: 'ride', on: 1, van: 1 }); assert.equal(p.ride, null); p.hp = p.stats.mhp = 1e7;
  const th = [...V.foes].find((m) => m.thief); s.run(14, () => { p.hp = 1e7; return !!th.loot; }); for (let i = 0; i < 200 && !th.loot; i++) { p.hp = 1e7; s.run(0.1); } assert.ok(th.loot, '짐을 훔쳤다'); assert.equal(V.t.load.length, 2); assert.equal(goodOf(th.loot.id).id, 'honey');
  for (const m of [...V.foes]) killMonster(s.w, m, p); s.run(0.3); assert.equal(V.t.load.length, 3); assert.equal(V.ev, null); assert.ok(V.t.bonus >= 3);
  p.x = V.t.x + 1; p.z = V.t.z; s.send(p, { t: 'ride', on: 1, van: 1 }); assert.ok(p.ride?.van); assert.deepEqual(s.errors, []);
});

test('산적에게 쓰러지면 짐 하나를 더 잃지만 수레로 돌아갈 수 있다', () => {
  const { s, p } = start(); go(s, p); const V = p.vt; V.E = [{ k: 'foe', d: 30, v: 1 }]; drive(s, p, 40); killPlayer(s.w, p, 0); s.run(0.3); assert.ok(p.dead); assert.equal(V.foes.size, 0); assert.equal(V.t.load.length, 2); assert.equal(V.ev, null);
  s.run(12); s.send(p, { t: 'respawn' }); s.run(5); s.send(p, { t: 'van', a: 'back' }); assert.ok(Math.hypot(p.x - V.t.x, p.z - V.t.z) < 4); s.send(p, { t: 'ride', on: 1, van: 1 }); assert.ok(p.ride?.van);
});

test('바퀴가 빠지면 때맞춰 세 번 민다', () => {
  const { s, p } = start(); go(s, p); const V = p.vt; V.E = [{ k: 'stuck', d: 30, v: 5 }]; drive(s, p, 40); assert.equal(V.ev?.k, 'stuck'); const at = V.ev.at; let n = 0;
  for (let i = 0; i < 400 && V.ev; i++) { s.run(0.05); const d = Math.round(s.t - at); if (d > 0 && pushAt(d, 5, V.ev.n) && d > (V.ev.last || 0) + 360) { s.send(p, { t: 'van', a: 'push', d }); n++; } } assert.equal(V.ev, null); assert.equal(n, 3); assert.ok(p.ride?.van);
});

test('길손: 착한 이는 고마움을, 여우는 짐을. 보따리와 소도 살펴야 안다', () => {
  const ask = (E, k, load) => { const { s, p } = start(); go(s, p, load ? { load } : {}); const V = p.vt; V.E = [E]; drive(s, p, 40); assert.ok(V.ev?.hold); s.send(p, { t: 'van', a: 'ans', k }); return { s, p, V }; };
  const gi = (id) => GUESTS.findIndex((g) => g.id === id); let r = ask({ k: 'guest', d: 30, v: gi('sage') }, 0); assert.ok(r.V.guest && vanParse(r.p.ride.look).guest === 'guest_sage'); drive(r.s, r.p, 200); assert.equal(r.V.t.clear, 1); assert.equal(r.V.guest, null);
  r = ask({ k: 'guest', d: 30, v: gi('fox') }, 0); drive(r.s, r.p, 200, 5, () => !!r.V.ev); assert.equal(r.V.ev?.k, 'foe'); assert.equal(r.V.t.load.length, 2); assert.ok([...r.V.foes][0].loot);
  r = ask({ k: 'guest', d: 30, v: gi('spy') }, 1); assert.equal(r.V.ev, null); assert.ok(r.V.t.bonus > 0);
  r = ask({ k: 'find', d: 30, v: 0 }, 0); assert.equal(r.V.t.load.length, 4); r = ask({ k: 'find', d: 30, v: 1 }, 0); assert.equal(r.V.ev.k, 'foe');
  r = ask({ k: 'ox', d: 30, v: 2 }, 0); assert.equal(r.V.ev.k, 'ox'); r.s.run(2); r.s.send(r.p, { t: 'van', a: 'ans', k: 2 }); assert.equal(r.V.ev, null); assert.equal(OX_CARE[2], 'scratch');
  r = ask({ k: 'toll', d: 30, v: 1 }, 1); const q = last(r.s, r.p, 'ask'); assert.equal(q.a.length, 3); r.s.send(r.p, { t: 'van', a: 'ans', k: r.V.ev.ask }); assert.equal(r.V.ev, null); assert.ok(r.V.t.load[0].c > 98);
  r = ask({ k: 'toll', d: 30, v: 1 }, 2); assert.equal(r.V.ev.k, 'foe'); assert.equal(r.V.foes.size, 3); assert.deepEqual(r.s.errors, []);
});

test('나갔다 와도 수레가 그 자리에 있고, 그만두면 짐값의 일부를 돌려받는다', () => {
  const { s, p } = start(); go(s, p); p.vt.E.length = 0; drive(s, p, 60); const d = p.vt.t.d, saved = JSON.parse(JSON.stringify(cleanVan(JSON.parse(JSON.stringify(p.van))))); assert.ok(saved.trip && Math.abs(saved.trip.d - d) < 1);
  s.w.removePlayer(p); assert.equal(s.w.vans.size, 0); assert.equal([...s.w.pawns.values()].filter((e) => e.type === 'van').length, 0);
  const q = s.join('swordsman', 30, [saved.trip.x + 3, saved.trip.z], { van: saved }); assert.ok(q.vt?.cart); s.send(q, { t: 'ride', on: 1, van: 1 }); assert.ok(q.ride?.van); const g = q.gold; s.send(q, { t: 'van', a: 'quit' }); assert.equal(q.vt, null); assert.equal(q.ride, null); assert.ok(q.gold > g);
  assert.equal(cleanVan({ trip: { id: '__proto__', from: 'x', load: [] } }).trip, null); assert.equal(cleanVan({ c: 10, ox: 'chik' }).ox, 'nureong');
});

test('같은 편이 함께 걸으면 호위 몫을 받는다', () => {
  const { s, p } = start(), q = s.join('archer', 30, [p.x + 2, p.z]); s.send(p, { t: 'partyReq', id: q.id }); s.send(q, { t: 'partyAns', id: p.id, ok: true }); s.run(0.2); go(s, p); const V = p.vt; V.E.length = 0; const g = q.gold;
  for (let i = 0; i < 4000 && p.vt; i++) { const [x, z, r] = spotOn(V.w, V.t.d + 0.5); s.send(p, { t: 'mv', x, z, r, m: 1 }); s.put(q, x + 2, z); s.run(0.1); } assert.ok(last(s, p, 'end').mates.includes(q.name)); assert.ok(last(s, q, 'share').gold > 0); assert.ok(q.gold > g);
});

test('수레길은 어디서나 수레가 지나갈 만큼 트여 있고, 다리는 끝으로 오르내린다', () => {
  for (const R of ROUTES) for (const wild of [0, 1]) { const w = wayOf(R.id, R.a, wild); for (let d = 5; d < w.len - 5; d += 1) { const [x, z] = spotOn(w, d); assert.ok(walkable(x, z) && !insideSolid(x, z, 0.8), `${R.id} ${wild} ${d}m`); } }
  for (const R of ROUTES) for (const from of [R.a, R.b]) for (const wild of [0, 1]) { const w = wayOf(R.id, from, wild); let h = null; for (let d = 0; d < w.len; d += 0.4) { const [x, z] = spotOn(w, d), g = groundHeight(x, z); if (h !== null) assert.ok((g - h) / 0.4 <= 1.6 || (g - h <= STEP_UP && deckAt(x, z) === g), `${R.id} ${from} ${wild} ${d.toFixed(0)}m 턱 ${(g - h).toFixed(2)}`); h = g; } }
});

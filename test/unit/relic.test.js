// 전설 보물: 조각이 모이는 빠르기, 만들기와 키우기, 저장, 열한 가지 능력
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../sim.js';
import { RELICS, RELIC, RELIC_IDS, relicId, relicOf, relicName, makeCost, growCost, bitsFor, newRel, cleanRel, feedOf } from '../../shared/relics.js';
import { UNIQUES, uniquesFor, rollOptions, growInst, optionQuality, gearName, salvageYield } from '../../shared/gear.js';
import { ITEMS } from '../../shared/items.js';
import { MONSTERS } from '../../shared/monsters.js';
import { SPAWNS, NPCS } from '../../shared/world.js';
import { DUNGEONS } from '../../shared/dungeons.js';
import { bazaarCat } from '../../shared/bazaar.js';
import { lookString, parseLook, newDress, collect, canSelect } from '../../shared/looks.js';
import { relicKill, ownRelic } from '../../server/game/relics.js';
import { killMonster } from '../../server/game/monsters.js';
import { damagePlayer } from '../../server/game/combat.js';
import { onEvade, onDodge } from '../../server/game/effects.js';
import { recalc, createPlayer } from '../../server/game/player.js';
import { addItem, countItem } from '../../server/game/inventory.js';

const AT = [30, 60], KIND = { swordsman: 'sword', archer: 'bow', mage: 'staff', assassin: 'dagger', mudang: 'bell' };
const ok = (S) => assert.deepEqual(S.errors, []);
const wear = (p, k, tier) => { const id = relicId(k, KIND[p.classId], tier), it = rollOptions({ id, n: 1, r: 4, e: 0 }); delete it.n; p.eq[RELICS[k].slot] = it; recalc(p); p.hp = p.stats.mhp; return it; };
const fxs = (p, f) => p.out.filter((m) => m.t === 'fx' && m.f === f), hits = (p, k) => p.out.filter((m) => m.t === 'hit' && m.k === 'fx_' + k);
const DUMMY = { ...MONSTERS.imp, hp: 1e7, still: true, eq: null, attacks: [] };

test('보물마다 우두머리·부위·이름·능력이 있고, 그 우두머리를 실제로 만날 수 있다', () => {
  const slots = new Set();
  for (const k of RELIC_IDS) {
    const R = RELICS[k]; slots.add(R.slot);
    assert.ok(MONSTERS[R.m]?.boss, k); assert.ok(SPAWNS.some((s) => s.m === R.m) || Object.values(DUNGEONS).some((d) => d.stages.some((s) => s?.m === R.m)), k + ' 만나는 곳');
    if (R.also) assert.ok(Object.values(DUNGEONS).some((d) => d.stages.some((s) => s?.m === R.also)), R.also);
    for (const m of [R.m, R.also].filter(Boolean)) assert.equal(relicOf(m).k, k);
    assert.ok(R.desc && R.tale && R.bit && R.pow); assert.equal(UNIQUES['r_' + k].slot, R.slot);
    const base = ITEMS[relicId(k, 'sword')]; assert.ok(base.lv <= MONSTERS[R.m].lv, k + ' 잡을 무렵에 찰 수 있다');
    for (let t = R.tier; t <= 9; t++) for (const kind of ['sword', 'bow', 'staff', 'dagger']) { const d = ITEMS[relicId(k, kind, t)]; assert.equal(d.tier, t); assert.equal(d.name, relicName(k, kind)); assert.equal(d.relic, k); assert.ok(d.bound); assert.equal(bazaarCat?.(d.id) ?? null, null); }
  }
  assert.deepEqual([...slots].sort(), ['acc', 'body', 'feet', 'head', 'weapon']);
  for (const s of slots) assert.ok(!uniquesFor(s).some((u) => UNIQUES[u].relic), '보통 전설에는 붙지 않는다');
});

test('조각: 오늘 첫 처치는 더 주고, 열 번 안팎이면 반드시 다 모인다', () => {
  const now = Date.parse('2026-12-24T03:00:00Z');
  for (const k of RELIC_IDS) {
    const rel = newRel(); let n = 0;
    while ((rel.f[k] || 0) < makeCost(k).bits) { const b = bitsFor(rel, RELICS[k].m, now); assert.ok(b > 0); rel.f[k] = (rel.f[k] || 0) + b; rel.d[k] = '2026-12-24'; n++; }
    assert.ok(n >= 3 && n <= 8, `${k} 하루에 몰아서 ${n}번`);
  }
  assert.ok(bitsFor(newRel(), 'mireuk', now, true) > bitsFor(newRel(), 'mireuk', now)); assert.equal(bitsFor(newRel(), 'imp', now), 0);
});

test('우두머리를 쓰러뜨리면 조각이 쌓이고 알려 준다. 통째로 나온 것은 하나만 갖는다', () => {
  const S = new Sim(), p = S.join('swordsman', 12, AT), rnd = Math.random;
  const m = S.mob('dokkaebi_boss', AT[0] + 3, AT[1]); m.dmgBy.set(p.id, m.mhp);
  try { Math.random = () => 0.5; killMonster(S.w, m, p); } finally { Math.random = rnd; }
  const g = S.got(p, 'rel').at(-1); assert.deepEqual([g.got.k, g.got.n, g.got.drop], ['dok', RELICS.dok.n + RELIC.day, 0]); assert.equal(p.rel.f.dok, g.got.n); assert.equal(p.rel.k.dok, 1);
  try {
    Math.random = () => 0; const it = relicKill(S.w, p, 'dokkaebi_boss'); assert.equal(it.id, 'l_dok_sword_3'); assert.equal(it.u, 'r_dok'); assert.equal(it.o.length, 4);
    addItem(p.inv, it.id, 1, it); const f = p.rel.f.dok; assert.equal(relicKill(S.w, p, 'dokkaebi_boss'), null); assert.equal(p.rel.f.dok, f + RELICS.dok.n + RELIC.dupe, '이미 가졌으면 조각으로');
  } finally { Math.random = rnd; }
  assert.equal(p.deeds.cnt.relic, 1); ok(S);
});

test('만들기: 조각·엽전·기운 조각이 모두 있어야 하고 두 벌은 만들 수 없다', () => {
  const S = new Sim(), p = S.join('mage', 12, AT), c = makeCost('dok'), make = () => S.send(p, { t: 'rel', a: 'make', k: 'dok' });
  make(); assert.equal(ownRelic(p, 'dok'), null);
  p.rel.f.dok = c.bits + 2; make(); assert.equal(ownRelic(p, 'dok'), null, '값이 모자라다');
  p.gold = c.gold + 7; addItem(p.inv, 'essence', c.essence + 1); make();
  const own = ownRelic(p, 'dok'); assert.equal(own.it.id, 'l_dok_staff_3'); assert.equal(gearName(own.it), '도깨비불 지팡이');
  assert.deepEqual([p.rel.f.dok, p.gold, countItem(p.inv, 'essence')], [2, 7, 1]); assert.ok(S.got(p, 'rel').at(-1).got.made); assert.ok(S.got(p, 'sys', (m) => /전설/.test(m.text)).length);
  p.rel.f.dok = 99; p.gold = 1e6; addItem(p.inv, 'essence', 500); make(); assert.equal(p.inv.filter((it) => it && ITEMS[it.id].relic).length, 1);
  p.rel.f.tig = 99; S.send(p, { t: 'rel', a: 'make', k: 'tig' }); assert.equal(ownRelic(p, 'tig'), null, '레벨이 모자라다');
  for (const k of ['없음', 'constructor', 3, null]) S.send(p, { t: 'rel', a: 'make', k });
  ok(S);
});

test('키우기: 다음 우두머리의 조각으로 열째 단계까지. 옵션의 좋고 나쁨과 강화는 그대로다', () => {
  const S = new Sim(), p = S.join('assassin', 40, AT), it = wear(p, 'dok'); it.e = 5;
  const q = it.o.map((l) => optionQuality(l, 3)), atk0 = p.stats.atk; p.gold = 1e7; addItem(p.inv, 'essence', 900); addItem(p.inv, 'dream_iron', 50);
  S.send(p, { t: 'rel', a: 'grow', k: 'dok' }); assert.equal(it.id, 'l_dok_dagger_3', '조각이 없다');
  for (let t = 4; t <= 8; t++) { const f = feedOf(t); assert.ok(f.length, t + '단계의 먹이'); p.rel.f[f[0]] = RELIC.grow; S.send(p, { t: 'rel', a: 'grow', k: 'dok' }); assert.equal(it.id, `l_dok_dagger_${t}`); assert.equal(p.rel.f[f[0]], 0); }
  S.send(p, { t: 'rel', a: 'grow', k: 'dok' }); assert.equal(it.id, 'l_dok_dagger_9'); assert.equal(countItem(p.inv, 'dream_iron'), 50 - RELIC.topIron);
  S.send(p, { t: 'rel', a: 'grow', k: 'dok' }); assert.equal(it.id, 'l_dok_dagger_9', '별쇠가 없으면 더 못 키운다'); p.lv = 45; addItem(p.inv, 'star_iron', RELIC.starIron); S.send(p, { t: 'rel', a: 'grow', k: 'dok' }); assert.equal(it.id, 'l_dok_dagger_10'); assert.equal(countItem(p.inv, 'star_iron'), 0); assert.equal(growCost(10), null);
  it.o.forEach((l, i) => assert.ok(Math.abs(optionQuality(l, 10) - q[i]) < 0.03, '옵션의 질')); assert.equal(it.e, 5); assert.ok(p.stats.atk > atk0 * 2);
  const low = S.join('swordsman', 12, AT); wear(low, 'dok'); low.gold = 1e7; low.rel.f.fox = 99; addItem(low.inv, 'essence', 900); S.send(low, { t: 'rel', a: 'grow', k: 'dok' }); assert.equal(low.eq.weapon.id, 'l_dok_sword_3', '레벨이 모자라다'); ok(S);
});

test('저장: 다시 들어와도 보물과 조각이 그대로고, 엉뚱한 자료는 걸러진다', () => {
  const S = new Sim(), p = S.join('archer', 30, AT), it = wear(p, 'gang'); p.rel.f.gang = 11; p.rel.m.gang = 1; p.rel.d.gang = '2026-12-24';
  S.w.savePlayer(p); const d = S.saved.get(p.charId).data, q = createPlayer(99, null, { id: 9, account_id: 9, rev: 1, name: '다시', class_id: 'archer', level: 30, data: d }, { role: 'user', muted_until: 0 }, S.t);
  assert.deepEqual(q.eq.weapon, it); assert.deepEqual(q.rel, p.rel); assert.equal(q.fx.r_gang, 1);
  assert.deepEqual(cleanRel({ f: { dok: -3, zz: 4, fox: '7' }, d: { dok: 'x' }, m: 5 }), { f: { fox: 7 }, d: {}, k: {}, m: {} }); assert.deepEqual(cleanRel(null), newRel());
  const bad = JSON.parse(d); bad.eq.weapon = { ...it, r: 1, u: 'thunder', o: [] }; const w = createPlayer(98, null, { id: 9, account_id: 9, rev: 1, name: '다시', class_id: 'archer', level: 30, data: JSON.stringify(bad) }, { role: 'user', muted_until: 0 }, S.t).eq.weapon;
  assert.deepEqual([w.r, w.u, w.o.length], [4, 'r_gang', 4]);
});

test('팔거나 버리거나 분해할 수 없다', () => {
  const S = new Sim(), n = NPCS.find((x) => x.roles?.includes('forge')), p = S.join('swordsman', 12, [n.x + 1.5, n.z]), it = rollOptions({ id: 'l_dok_sword_3', n: 1, r: 4, e: 0 });
  p.inv.fill(null); addItem(p.inv, it.id, 1, it); const g = p.gold;
  S.send(p, { t: 'drop', slot: 0 }); S.send(p, { t: 'sell', npc: n.id, slot: 0 }); S.send(p, { t: 'salvage', npc: n.id, slots: [0] });
  assert.equal(p.inv[0]?.id, it.id); assert.equal(p.gold, g); assert.ok(salvageYield(it)); ok(S);
});

test('겉모습: 보물은 제 이름의 부호로, 전설 등급의 보통 장비는 빛 표시를 달고 나간다', () => {
  const dress = newDress(), eq = { weapon: { id: 'l_dok_sword_6', r: 4 }, head: { id: 'l_heuk_5', r: 4 }, body: { id: 'a_body_5', r: 4 }, feet: { id: 'a_feet_5', r: 3 }, acc: { id: 'l_fox_9', r: 4 } };
  const L = parseLook(lookString(eq, dress)); assert.deepEqual([L.weapon, L.head, L.body, L.feet, L.acc], ['dok', 'heuk', '5s', '5', 'fox']);
  collect(dress, 'l_dok_sword_6', 'swordsman'); assert.deepEqual(dress.own, ['l_dok_sword_3']); assert.ok(!collect(dress, 'l_dok_sword_9', 'swordsman')); assert.ok(canSelect(dress, 'weapon', 'l_dok_sword_3'));
  dress.sel.weapon = 'l_dok_sword_3'; assert.equal(parseLook(lookString({ weapon: { id: 'w_sword_9', r: 4 } }, dress)).weapon, 'dok');
  assert.equal(parseLook('dok.dok.fox').head, '', '다른 부위의 이름은 받지 않는다');
});

// 기본 공격을 한 번 휘두른다(이어지는 동작은 차례대로)
const swing = (S, p, m) => { S.refill(p); p.stats.crit = S.crit ?? 0; S.bi = ((S.bi ?? -1) + 1) % 3; S.cast(p, 'b' + S.bi, S.face(p, m)); S.run(1.1); };
const shot = (S, p, m, k) => { S.refill(p); S.cast(p, k, S.face(p, m), Math.hypot(p.x - m.x, p.z - m.z)); S.run(1.2); };

test('능력: 뚝딱(기본 공격 여섯 번)과 불비(기술)', () => {
  const S = new Sim(), p = S.join('swordsman', 28, AT); p.graceUntil = Infinity; const m = S.mob(null, AT[0] + 1.6, AT[1], {}, DUMMY);
  wear(p, 'dok'); let n = 0; while (!fxs(p, 'r_dok').length && n < 12) { swing(S, p, m); n++; }
  assert.ok(n >= 3 && n <= 7, `${n}번 만에`); S.run(0.6); assert.ok(hits(p, 'r_dok').length);
  // 방망이에 쓰러지면 엽전을 더 준다
  const weak = S.mob(null, m.x + 1.5, m.z, {}, { ...MONSTERS.boar, still: true, attacks: [], hp: 30 }); p.rx.dokN = 5; S.clear(p); swing(S, p, m); S.run(0.6); assert.ok(weak.dead);
  wear(p, 'gang'); S.clear(p); swing(S, p, m); assert.equal(fxs(p, 'r_gang').length, 0, '기본 공격으로는 붙지 않는다');
  shot(S, p, m, 'sw_spin'); S.run(3.2); assert.equal(fxs(p, 'r_gang').length, 1); assert.ok(hits(p, 'r_gang').length >= 5); ok(S);
});

test('능력: 첫 포효는 치명타 여덟 번에 한 번', () => {
  const S = new Sim(), p = S.join('archer', 40, AT); p.graceUntil = Infinity; const m = S.mob(null, AT[0], AT[1] + 6, {}, DUMMY); wear(p, 'tig'); S.crit = 1;
  for (let i = 0; i < 9; i++) swing(S, p, m); S.run(0.5);
  assert.deepEqual(S.got(p, 'rx', (x) => x.k === 'tig').slice(0, 8).map((x) => x.n), [1, 2, 3, 4, 5, 6, 7, 0]); assert.ok(fxs(p, 'r_tig').length >= 1); assert.ok(hits(p, 'r_tig').length); ok(S);
});

test('능력: 여우구슬·그림자 사냥·물 껍질·흰 메아리·된서리', () => {
  const S = new Sim(), p = S.join('assassin', 40, AT), m = S.mob(null, AT[0] + 1.6, AT[1], {}, DUMMY); const mad = () => { p.graceUntil = 0; m.state = 'chase'; m.target = p.id; }; mad();
  for (const k of ['fox', 'heuk', 'geo', 'jang']) wear(p, k);
  S.run(5.2, () => { mad(); }); assert.ok(hits(p, 'r_fox').length >= 2); assert.ok(m.weakUntil > S.w.now && m.weakPct === 0.12);
  const hurt = (n) => { const h = p.hp; mad(); damagePlayer(S.w, m.id, p, n); return Math.round(h - p.hp); };
  assert.equal(p.rx.geoOn, 1); assert.equal(hurt(100), 40); assert.equal(fxs(p, 'r_geo').length, 1); assert.ok(hits(p, 'r_geo').length); assert.equal(hurt(100), 100, '다시 차기 전에는 막지 않는다');
  p.lastDodgeAt = S.w.now; p.lastEvadeAt = 0; onEvade(S.w, p); assert.equal(p.rx.heukOn, 1); swing(S, p, m); assert.equal(fxs(p, 'r_heuk').length, 1); assert.ok(hits(p, 'r_heuk').length); assert.equal(p.rx.heukOn, 0);
  mad(); onDodge(S.w, p, p.x, p.z); assert.notEqual(m.target, p.id, '허깨비에게 홀린다'); S.run(1.8); assert.equal(fxs(p, 'r_jang').length, 1); assert.ok(hits(p, 'r_jang').length);
  wear(p, 'dong'); S.clear(p); hurt(10); hurt(10); assert.equal(fxs(p, 'r_dong').length, 1, '6초에 한 번'); assert.ok(hits(p, 'r_dong').length); ok(S);
});

test('능력: 첫새벽은 죽을 피해를 한 번 버티고, 둘레를 굳힌다', () => {
  const S = new Sim(), p = S.join('swordsman', 45, AT), m = S.mob(null, AT[0] + 2, AT[1], {}, { ...DUMMY, still: false }); wear(p, 'dak'); p.graceUntil = 0; m.state = 'chase'; m.target = p.id;
  damagePlayer(S.w, m.id, p, 1e7); assert.equal(p.dead, false); assert.equal(p.hp, Math.ceil(p.stats.mhp * 0.4)); assert.equal(fxs(p, 'r_dak').length, 1); S.run(0.5); assert.ok(hits(p, 'r_dak').length); assert.ok(m.stunUntil > S.w.now);
  p.graceUntil = 0; damagePlayer(S.w, m.id, p, 1e7); assert.ok(p.dead, '두 번은 버티지 못한다'); ok(S);
});

test('능력: 셋째 발자국은 걸은 만큼 차올라 적이 가까우면 해가 뜨고, 순간이동은 걸음이 아니다', () => {
  const S = new Sim({ empty: true }), p = S.join('archer', 47, AT); wear(p, 'sam'); p.graceUntil = Infinity; S.run(0.2);
  p.x += 40; S.run(0.1); p.x -= 40; S.run(0.1); assert.ok((p.rx.samD || 0) < 1);
  const x0 = p.x; for (let i = 0; i < 40; i++) { p.x = x0 + (i % 2 ? 0 : 0.8); S.run(0.05); } S.run(0.3); assert.equal(fxs(p, 'r_sam').length, 0, '적이 없으면 뜨지 않는다'); assert.equal(S.got(p, 'rx', (x) => x.k === 'sam').at(-1).n, 3);
  const m = S.mob(null, p.x + 5, p.z, {}, DUMMY); const mad = () => { m.state = 'chase'; m.target = p.id; m.x = p.x + 5; m.z = p.z; }; mad(); S.run(6.6, mad); assert.equal(fxs(p, 'r_sam').length, 1); assert.ok(hits(p, 'r_sam').length >= 7, hits(p, 'r_sam').length); assert.ok(fxs(p, 'r_samray').every((f) => f.to === m.id)); ok(S);
});

test('능력: 올려다보기는 맞힐수록 자라고, 다 자라면 기술과 함께 덮친다. 오래 쉬면 사그라든다', () => {
  const S = new Sim(), p = S.join('swordsman', 47, AT); p.graceUntil = Infinity; const m = S.mob(null, AT[0] + 1.6, AT[1], {}, DUMMY); wear(p, 'eod');
  swing(S, p, m); const n1 = p.rx.eodN; assert.ok(n1 >= 1); let i = 0; while (p.rx.eodN < 12 && i++ < 30) swing(S, p, m); assert.equal(p.rx.eodN, 12); swing(S, p, m); assert.equal(fxs(p, 'r_eod').length, 0, '기본 공격으로는 덮치지 않는다');
  shot(S, p, m, 'sw_spin'); S.run(0.8); assert.equal(fxs(p, 'r_eod').length, 1); assert.ok(hits(p, 'r_eod').length); const n = p.rx.eodN; assert.ok(n < 12); swing(S, p, m); assert.ok(p.rx.eodN > 0); S.run(5.5); assert.equal(p.rx.eodN, 0); assert.equal(S.got(p, 'rx', (x) => x.k === 'eod').at(-1).n, 0); ok(S);
});

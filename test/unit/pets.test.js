// 요괴 길들이기: 자료, 지친 요괴에게 부적 붙이기, 벗이 된 뒤의 싸움과 성장, 드문 빛깔, 요괴첩
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../sim.js';
import { PETS, PET_IDS, PET_ARTS, PET_AT, PET_MAX, PET, GIVES, GIVE_IDS, HUES, TAME, RARE, BOOK, cleanPets, giveGain, kindsOf, petAtk, petFeed, petGift, petLv, rollHue, tameGain, tameNo, tamePats, tameStart } from '../../shared/pets.js';
import { MONSTERS, wildDef } from '../../shared/monsters.js';
import { SPAWNS } from '../../shared/world.js';
import { ITEMS } from '../../shared/items.js';
import { QUEST_BY_ID, objectiveLabel } from '../../shared/quests.js';
import { ACTS } from '../../shared/guide.js';
import { guide, packStroke } from '../../shared/talisman.js';
import { dayKey } from '../../shared/daily.js';
import { joinPet } from '../../server/game/pets.js';
import { damagePlayer } from '../../server/game/combat.js';
import { killMonster } from '../../server/game/monsters.js';
import { giveItems } from '../../server/game/rewards.js';

const X = -170, Z = 245, ALL = { dos: { f: [], s: [], tal: 1 }, pets: { ok: 1 } };
const hand = (id, w = 0) => packStroke(guide(id, 60).map(([x, y], i) => [300 + (x - 0.5) * 220 + Math.sin(i * 1.7) * w, 200 + (y - 0.5) * 220 + Math.cos(i * 2.3) * w]));
const calm = (m) => { m.atkReady = m.atkReady.map(() => Infinity); return m; };
const ok = (s) => assert.deepEqual(s.errors, []);
const last = (s, p) => s.got(p, 'pet').at(-1);
// 지친 요괴 앞에 앉아 세 장까지 그린다. pick(무늬) 은 그을 획
function tame(s, p, m, pick = (k) => hand(k), item = null) {
  s.send(p, { t: 'pet', a: 'open', id: m.id }); if (!p.taming) return last(s, p);
  if (item) s.send(p, { t: 'pet', a: 'give', item });
  s.send(p, { t: 'pet', a: 'go' });
  for (let i = 0; i < 3 && p.taming; i++) { s.send(p, { t: 'pet', a: 'draw', p: pick(last(s, p).pat) }); s.run(0.2); }
  return last(s, p);
}

test('자료: 들판의 요괴마다 기운·좋아하는 것·재주·이로움·말이 있다', () => {
  assert.equal(PET_IDS.length, 40);
  for (const id of PET_IDS) {
    const d = PETS[id]; assert.ok(MONSTERS[id] && !MONSTERS[id].boss, id); assert.ok(GIVES[d.like] && PET_ARTS[d.art], id); assert.equal(d.say.length, 3); assert.ok(d.say.every((t) => t && t.length <= 40) && d.line.length <= 60, id);
    const g = petGift(id, PET_MAX); assert.ok(Object.keys(g).length >= 1 && Object.keys(g).length <= 2); assert.equal(petGift(id, 1), null); const [a, b] = [petGift(id, PET.gift), g]; for (const k in g) assert.ok(a[k] > 0 && b[k] >= a[k], id + k);
  }
  for (const k of GIVE_IDS) { assert.ok(GIVES[k].items.length >= 2, k); for (const i of GIVES[k].items) assert.ok(ITEMS[i], i); assert.ok(PET_IDS.some((id) => PETS[id].like === k), k + ' 를 좋아하는 요괴'); }
  for (const k of Object.keys(PET_ARTS)) assert.ok(PET_IDS.some((id) => PETS[id].art === k), k);
  const wild = [...new Set(SPAWNS.map((x) => x.m))].filter((m) => !MONSTERS[m].boss); for (const m of PET_IDS) assert.ok(wild.includes(m) || m === 'goldimp', m + ' 는 들판에 산다'); assert.ok(wild.every((m) => PETS[m] || tameNo(m, 1, 0.1, 50, false) === 'kind'), '사람 모습의 귀신과 병사는 길들이지 않는다');
  for (let i = 1; i < BOOK.length; i++) assert.ok(BOOK[i].n > BOOK[i - 1].n); assert.equal(BOOK.at(-1).n, PET_IDS.length); for (const b of BOOK) for (const [i] of b.items) assert.ok(ITEMS[i], i);
  assert.ok(petLv(0) === 1 && petLv(PET_AT.at(-1)) === PET_MAX && petAtk(PET_MAX) > petAtk(1));
});

test('셈: 지칠수록·잘 그릴수록·좋아하는 것을 줄수록 잘 붙는다. 운은 없다', () => {
  assert.ok(tameStart(0.05, 12, 12) > tameStart(0.38, 12, 12)); for (let g = 2; g <= 4; g++) assert.ok(tameGain(g, 12, 12) > tameGain(g - 1, 12, 12));
  assert.ok(tameGain(3, 20, 12) > tameGain(3, 12, 12) && tameGain(3, 12, 15) < tameGain(3, 12, 12));
  const at = tameStart(0.3, 12, 12); assert.ok(at + tameGain(2, 12, 12) * 3 < TAME.full && at + tameGain(3, 12, 12) * 3 >= TAME.full, '보통으로 셋은 모자라고 잘 그린 셋이면 된다');
  assert.ok(at + TAME.like + tameGain(2, 12, 12) * 3 >= TAME.full, '좋아하는 것을 주면 보통으로도 된다');
  assert.equal(tameNo('wolf', 6, 0.9, 6, false), 'strong'); assert.equal(tameNo('wolf', 6, 0.3, 6, false), ''); assert.equal(tameNo('wolf', 6, 0.3, 6, true), 'elite'); assert.equal(tameNo('heukho', 20, 0.1, 50, false), 'kind'); assert.equal(tameNo('wolf', 30, 0.1, 6, false), 'high'); assert.equal(tameNo('imp', 1, 1, 20, false), '', '한참 약한 요괴는 그대로 붙는다');
  for (const id of PET_IDS) { const t = tamePats(id, 12); assert.equal(t.length, 3); assert.ok(t[0] === PETS[id].pat && t[1] !== t[0] && t[2] !== t[1]); }
  let n = 0; for (let i = 0; i < 60000; i++) if (rollHue()) n++; assert.ok(n > 300 && n < 800, `드문 빛깔 ${n}/60000`);
});

test('저장된 것을 믿지 않고 고쳐 읽는다', () => {
  assert.deepEqual(cleanPets(undefined), { ok: 0, on: '', own: {}, like: {}, got: 0 });
  const c = cleanPets({ ok: 1, on: 'heukho', own: { wolf: { xp: 1e9, v: 999, w: 3, z: 9, g: 99, nm: '<b>' }, constructor: { xp: 1 }, heukho: { xp: 3 }, imp: 'x' }, like: { wolf: 1, x: 1 }, got: 99 });
  assert.deepEqual(Object.keys(c.own), ['wolf']); assert.equal(c.on, ''); assert.equal(c.own.wolf.xp, PET_AT.at(-1)); assert.ok(c.own.wolf.v & 1 && c.own.wolf.v < 1 << HUES.length); assert.equal(c.own.wolf.nm, ''); assert.deepEqual(c.like, { wolf: 1 }); assert.ok(c.got <= BOOK.length);
  assert.deepEqual(cleanPets(c), c);
});

test('지친 요괴에게 부적 세 장을 붙이면 벗이 된다. 쓰러뜨린 것과 같은 보상, 임무도 채운다', () => {
  const s = new Sim(), p = s.join('swordsman', 6, [X, Z], { dos: { f: [], s: [], tal: 1 }, q: { active: { yo1: [0] }, done: ['z1', 'z2'], rep: {} } }), m = calm(s.mob('wolf', X, Z + 4)); s.run(0.3);
  assert.equal(tame(s, p, m).s, 'shut', '팔팔하면 붙지 않는다'); assert.equal(p.taming, null);
  m.hp = m.mhp * 0.3; s.clear(p); s.send(p, { t: 'pet', a: 'open', id: m.id }); const o = last(s, p); assert.equal(o.s, 'open'); assert.equal(o.pats.length, 3); assert.equal(m.tamer, p.id); assert.ok(m.state === 'return');
  const hp = m.hp; s.cast(p, 'slash'); s.run(1); assert.equal(m.hp, hp, '달래는 동안에는 다치지 않는다');
  s.send(p, { t: 'pet', a: 'go' }); s.send(p, { t: 'pet', a: 'draw', p: hand(o.pats[0] === 'fire' ? 'moon' : 'fire') }); assert.equal(last(s, p).s, 'miss'); assert.ok(p.taming);
  const xp = p.xp; for (let i = 0; i < 3 && p.taming; i++) s.send(p, { t: 'pet', a: 'draw', p: hand(o.pats[i]) });
  assert.equal(last(s, p).s, 'ok'); assert.equal(last(s, p).fresh, 1); assert.ok(m.dead); assert.ok(p.xp > xp, '경험치'); assert.equal(p.q.active.yo1[0], 1); assert.equal(p.pets.on, 'wolf'); assert.equal(kindsOf(p.pets), 1); assert.ok(p.pal && p.pal.grid === null);
  s.run(1); const e = s.got(p, 'near').flatMap((x) => x.list || x.es || []); assert.ok(JSON.stringify(p.out).includes('"m:wolf"')); assert.ok(e); ok(s);
  s.w.removePlayer(p); const d = s.saved.get(1).data; const back = cleanPets((typeof d === 'string' ? JSON.parse(d) : d).pets); assert.equal(back.on, 'wolf'); assert.ok(back.own.wolf);
});

test('배우지 않았거나, 멀거나, 정예거나, 남이 달래는 중이면 앉을 수 없다', () => {
  const s = new Sim(), p = s.join('archer', 12, [X, Z], { dos: { f: [], s: [], tal: 1 } }), m = calm(s.mob('wolf', X, Z + 4)); m.hp = 20; s.run(0.2);
  s.send(p, { t: 'pet', a: 'open', id: m.id }); assert.equal(p.taming, null, '배우기 전'); p.pets.ok = 1;
  s.put(m, X, Z + 30); s.send(p, { t: 'pet', a: 'open', id: m.id }); assert.equal(p.taming, null, '멀다'); s.put(m, X, Z + 4);
  const q = s.join('mage', 12, [X + 1, Z], ALL); s.send(q, { t: 'pet', a: 'open', id: m.id }); assert.ok(q.taming); s.send(p, { t: 'pet', a: 'open', id: m.id }); assert.equal(p.taming, null, '남이 달래는 중');
  s.send(q, { t: 'pet', a: 'close' }); assert.equal(m.tamer, 0); s.run(0.3); assert.ok(m.state !== 'return' && !m.dead);
  for (const bad of [{}, { a: 5 }, { a: 'open' }, { a: 'open', id: '__proto__' }, { a: 'give', item: 'constructor' }, { a: 'draw', p: 'x' }, { a: 'on', id: '__proto__' }, { a: 'feed', id: 'constructor', item: 'food_ssuk' }, { a: 'hue', id: 'wolf', w: 1 }, { a: 'size', id: 'toString', z: 1 }, { a: 'name', id: 'x', n: 3 }, { a: 'claim' }]) s.send(p, { t: 'pet', ...bad });
  ok(s);
});

test('세 장을 다 써도 마음을 열지 않으면 토라진다. 좋아하는 것은 알아 둔다', () => {
  const s = new Sim(), p = s.join('mudang', 12, [X, Z], ALL), m = calm(s.mob('boar', X, Z + 4)); m.hp = m.mhp * 0.39; s.run(0.2);
  s.send(p, { t: 'pet', a: 'open', id: m.id }); s.send(p, { t: 'pet', a: 'go' }); s.run((TAME.sec + 1) * 3 + 1); assert.equal(p.taming, null); assert.equal(last(s, p).s, 'no'); assert.ok(m.cross > s.w.now);
  s.send(p, { t: 'pet', a: 'open', id: m.id }); assert.equal(p.taming, null, '토라진 동안');
  s.run(TAME.again + 1); const like = GIVES[PETS.boar.like].items[0]; giveItems(s.w, p, [{ id: like, n: 2 }]); m.hp = m.mhp * 0.35; s.put(m, p.x, p.z + 4); assert.ok(giveGain('boar', like) === TAME.like);
  s.send(p, { t: 'pet', a: 'open', id: m.id }); const mind = p.taming.mind; s.send(p, { t: 'pet', a: 'give', item: like }); s.send(p, { t: 'pet', a: 'give', item: like }); assert.equal(p.taming.mind, mind + TAME.like, '한 번만'); assert.equal(p.pets.like.boar, 1);
  s.send(p, { t: 'pet', a: 'close' }); ok(s);
});

test('달래는 동안 둘레가 느려지고 덜 아프다. 쓰러지거나 떠나면 풀린다', () => {
  const s = new Sim(), p = s.join('swordsman', 12, [X, Z], ALL), m = calm(s.mob('wolf', X, Z + 4)), o = calm(s.mob('wolf', X + 5, Z)); m.hp = 20; s.run(0.2);
  damagePlayer(s.w, o.id, p, 100); const full = p.stats.mhp - p.hp; p.hp = p.stats.mhp; s.send(p, { t: 'pet', a: 'open', id: m.id }); damagePlayer(s.w, o.id, p, 100); assert.ok(p.stats.mhp - p.hp < full * 0.8); assert.ok(p.taming, '맞아도 끊기지 않는다'); assert.ok(o.holdUntil > s.w.now);
  damagePlayer(s.w, o.id, p, 1e6); assert.ok(p.dead); assert.equal(p.taming, null); assert.equal(m.tamer, 0); s.run(1); assert.ok(!m.dead);
  const q = s.join('archer', 12, [X, Z - 1], ALL); m.hp = 20; s.put(m, X, Z + 3); m.state = 'chase'; s.send(q, { t: 'pet', a: 'open', id: m.id }); assert.ok(q.taming); s.w.removePlayer(q); assert.equal(m.tamer, 0); ok(s);
});

test('데리고 다니는 요괴: 따라오고 함께 싸우며 자란다. 다치지 않고, 바꾸고 쉬게 할 수 있다', () => {
  const s = new Sim(), p = s.join('swordsman', 12, [X, Z], ALL); joinPet(s.w, p, 'wolf'); joinPet(s.w, p, 'imp'); assert.equal(p.pets.on, 'imp'); s.send(p, { t: 'pet', a: 'on', id: 'wolf' }); assert.equal(p.pal.pet, 'wolf');
  const m = calm(s.mob('dokkaebi', X, Z + 5)); m.hp = m.mhp = 1e6; s.run(0.3); s.cast(p, 'slash', s.face(p, m)); s.run(12);
  const hits = s.got(p, 'hit', (h) => h.g === m.id && h.s === p.pal.id); assert.ok(hits.length >= 5, `때림 ${hits.length}`); assert.ok(s.got(p, 'petAct').some((a) => a.k === PETS.wolf.art), '재주'); assert.ok(m.dmgBy.get(p.id) > 0, '준 피해는 내 것'); assert.ok(m.target !== p.pal.id, '요괴를 노리지 않는다');
  m.hp = 1; const xp = p.pets.own.wolf.xp; killMonster(s.w, m, p); assert.ok(p.pets.own.wolf.xp > xp);
  s.put(p, X + 60, Z); s.run(2); assert.ok(Math.hypot(p.pal.x - p.x, p.pal.z - p.z) < 12, '떨어지면 곁으로');
  const id = p.pal.id; s.send(p, { t: 'pet', a: 'on', id: '' }); assert.equal(p.pal, null); assert.ok(!s.w.pawns?.get?.(id)); s.run(1); assert.equal(p.pal, null); ok(s);
});

test('이로움은 데리고 있을 때만 붙고, 레벨이 오르면 커진다', () => {
  const s = new Sim(), p = s.join('mage', 12, [X, Z], ALL), k = Object.keys(PETS.wolf.gift)[0], was = p.stats.mods[k] || 0; joinPet(s.w, p, 'wolf'); assert.equal(p.stats.mods[k] || 0, was, '아직 어리다'); p.pets.own.wolf.xp = PET_AT[PET.gift - 1] - 0.5; { const m = s.mob('wolf', p.x, p.z + 3); m.hp = 1; killMonster(s.w, m, p); } const one = p.stats.mods[k]; assert.ok(one > was);
  s.w.tick(); p.pets.own.wolf.xp = PET_AT.at(-1) - 1; for (let i = 0; i < 3; i++) { const m = s.mob('wolf', p.x, p.z + 3); m.hp = 1; killMonster(s.w, m, p); } assert.equal(petLv(p.pets.own.wolf.xp), PET_MAX); assert.ok(p.stats.mods[k] > one); assert.ok(s.got(p, 'pet', (x) => x.s === 'up').length);
  s.send(p, { t: 'pet', a: 'on', id: '' }); assert.equal(p.stats.mods[k] || 0, was); ok(s);
});

test('먹이는 하루 세 번, 이름·빛깔·몸집을 바꾸고, 요괴첩을 채우면 상을 받는다', () => {
  const s = new Sim(), p = s.join('assassin', 12, [X, Z], ALL); joinPet(s.w, p, 'wolf'); const like = GIVES[PETS.wolf.like].items[0]; giveItems(s.w, p, [{ id: like, n: 9 }]);
  for (let i = 0; i < 5; i++) s.send(p, { t: 'pet', a: 'feed', id: 'wolf', item: like }); assert.equal(p.pets.own.wolf.xp, petFeed('wolf', like) * PET.perDay); assert.equal(p.pets.own.wolf.day, dayKey(s.w.now)); assert.equal(p.pets.like.wolf, 1);
  s.send(p, { t: 'pet', a: 'name', id: 'wolf', n: '바둑이' }); assert.equal(p.pal.name, '바둑이'); s.send(p, { t: 'pet', a: 'name', id: 'wolf', n: '너무나긴이름' + '이' }); assert.equal(p.pets.own.wolf.nm, '바둑이');
  s.send(p, { t: 'pet', a: 'hue', id: 'wolf', w: 2 }); assert.equal(p.pets.own.wolf.w, 0, '없는 빛깔'); joinPet(s.w, p, 'wolf', 2); assert.equal(p.pets.own.wolf.w, 2); assert.equal(p.pets.own.wolf.v, 0b101); assert.equal(p.pets.own.wolf.n, 2); s.send(p, { t: 'pet', a: 'hue', id: 'wolf', w: 0 }); assert.equal(p.pal.tint, 0);
  s.send(p, { t: 'pet', a: 'size', id: 'wolf', z: 2 }); assert.equal(p.pets.own.wolf.z, 0, '다 자라야'); p.pets.own.wolf.xp = PET_AT.at(-1); s.send(p, { t: 'pet', a: 'size', id: 'wolf', z: 2 }); assert.equal(p.pal.big, 2);
  s.send(p, { t: 'pet', a: 'claim' }); assert.equal(p.pets.got, 0); for (const id of PET_IDS.slice(0, BOOK[0].n)) joinPet(s.w, p, id); const g = p.gold; s.send(p, { t: 'pet', a: 'claim' }); assert.equal(p.pets.got, 1); assert.equal(p.gold, g + BOOK[0].gold); s.send(p, { t: 'pet', a: 'claim' }); assert.equal(p.pets.got, 1); ok(s);
});

test('빛깔이 다른 요괴: 보이면 알려 주고, 쓰러지는 대신 주저앉아 기다린다', () => {
  const s = new Sim(), p = s.join('swordsman', 12, [X, Z], ALL), m = calm(s.mob('wolf', X, Z + 12, { tint: 2 }, wildDef(MONSTERS.wolf))); assert.equal(m.mhp, Math.round(m.def.hp * RARE.hp)); s.run(1.5);
  const see = s.got(p, 'pet', (x) => x.s === 'rare'); assert.equal(see.length, 1); assert.equal(see[0].v, 2); s.run(3); assert.equal(s.got(p, 'pet', (x) => x.s === 'rare').length, 1, '한 번만');
  killMonster(s.w, m, p); assert.ok(!m.dead && m.tired > s.w.now); const hp = m.hp; s.cast(p, 'slash', s.face(p, m)); s.run(1); assert.ok(!m.dead && m.hp === hp); s.put(p, X, Z + 8);
  const r = tame(s, p, m); assert.equal(r.s, 'ok'); assert.equal(r.v, 2); assert.equal(p.pets.own.wolf.w, 2); assert.ok(p.pets.own.wolf.v & 4); assert.equal(p.pal.tint, 2);
  const n = calm(s.mob('wolf', X, Z + 14, { tint: 1 })); s.run(0.2); killMonster(s.w, n, p); assert.ok(n.tired); const xp = p.xp; s.run(RARE.tired + 2); assert.ok(n.dead && p.xp > xp, '때를 놓치면 보통처럼 쓰러진다');
  const q = new Sim(), o = q.join('swordsman', 12, [X, Z]), z = q.mob('wolf', X, Z + 3, { tint: 1 }); killMonster(q.w, z, o); assert.ok(z.dead, '길들일 줄 모르면 그냥 쓰러진다'); ok(s); ok(q);
});

test('임무와 길잡이: 묘한 할미가 가르쳐 주고, 목표마다 말이 있다', () => {
  assert.equal(QUEST_BY_ID.yo1.prereq, 'z2'); for (const id of ['yo1', 'yo2', 'yo3']) for (const o of QUEST_BY_ID[id].obj) assert.ok(objectiveLabel(o).length > 3);
  const a = ACTS.find((x) => x.id === 'pet'), S = { me: { lv: 8 }, quests: { done: [], active: {} }, pets: cleanPets(null) }; assert.equal(a.look(S, Date.now()).go.quest, 'z1'); S.quests.done = ['z1', 'z2']; assert.equal(a.look(S, Date.now()).go.quest, 'yo1');
  S.pets = cleanPets({ ok: 1, on: 'wolf', own: { wolf: { xp: 3 }, imp: {}, boar: {} } }); assert.equal(a.look(S, Date.now()).k, 'ready'); S.pets.got = 1; assert.ok(['day', 'free'].includes(a.look(S, Date.now()).k));
});

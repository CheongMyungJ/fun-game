// 도깨비 밤장: 자리와 물건, 씨름과 장단의 셈, 서버의 확인, 하루 한 번의 거래와 단골 선물, 그림자와 혹
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../sim.js';
import { NM, SPOTS, STALLS, STALL_ID, CLUB, NM_GIFTS, WHIMS, spotOf, isOpen, nightNo, goodsOf, toWorld, cleanNm, rollNm, fishTier, whimOf, purseGold } from '../../shared/nightmarket.js';
import { Bout, FOES, GOOD, LIMIT, replay } from '../../shared/nm/ssireum.js';
import { SONGS, Beat, chartOf, judge, songLen, NEAR } from '../../shared/nm/jangdan.js';
import { ST_SHADE, ST_LUMP } from '../../shared/protocol.js';
import { DAY_LENGTH } from '../../shared/constants.js';
import { ITEMS } from '../../shared/items.js';
import { FURN } from '../../shared/home.js';
import { walkable, groundHeight, SPAWNS, inTown, NPC_BY_ID } from '../../shared/world.js';
import { insideSolid } from '../../shared/collision.js';
import { QUEST_BY_ID, objectiveLabel } from '../../shared/quests.js';
import { countItem } from '../../server/game/inventory.js';
import { playSsireum, playJangdan } from '../bots/nm.js';

const DAY = DAY_LENGTH * 1000;
const night = (s, at = 0.84) => { s.w.dayBase = s.t - at * DAY; s.run(1.2); };
const go = (s, p, k) => { const S = SPOTS[s.w.nm.i], [x, z] = toWorld(S, ...STALLS[k].at); s.put(p, x, z); };
const last = (s, p, what) => s.got(p, 'nm', (m) => m.s === what).at(-1);

test('자리: 평평하고 비어 있으며 몬스터가 없고, 이어지는 두 밤은 다른 곳이다', () => {
  for (const s of SPOTS) {
    let lo = 1e9, hi = -1e9;
    for (let a = 0; a < 6.28; a += 0.4) for (const d of [0, 5, 10, 14]) { const x = s.x + Math.sin(a) * d, z = s.z + Math.cos(a) * d, y = groundHeight(x, z); lo = Math.min(lo, y); hi = Math.max(hi, y); assert.ok(walkable(x, z) && !insideSolid(x, z, 0.4), s.id); }
    assert.ok(hi - lo < 1.6, `${s.id} ${hi - lo}`); assert.ok(!inTown(s.x, s.z)); for (const sp of SPAWNS) assert.ok(Math.hypot(sp.x - s.x, sp.z - s.z) > sp.r + NM.r, s.id);
  }
  const seen = new Set();
  for (let n = -30; n < 200; n++) { const i = spotOf(n); assert.ok(SPOTS[i]); assert.notEqual(i, spotOf(n + 1), `${n}`); if (n >= 0 && n < 7) seen.add(i); }
  assert.equal(seen.size, SPOTS.length);
  assert.ok(isOpen(0.9) && isOpen(0.1) && !isOpen(0.5)); assert.equal(nightNo(0.95 * DAY, 0), nightNo(1.15 * DAY, 0)); assert.equal(nightNo(1.9 * DAY, 0), nightNo(0.9 * DAY, 0) + 1);
});

test('물건: 단마다 셋, 모두 있는 물건이고, 방망이는 가지지 않은 사람에게만', () => {
  for (let n = 0; n < 40; n++) for (let k = 0; k < 4; k++) for (const lv of [5, 20, 40]) {
    const g = goodsOf(n, k, lv); assert.equal(g.length, 9); g.forEach((o, i) => { assert.ok(ITEMS[o.id], o.id); assert.equal(o.tier, Math.floor(i / 3) + 1); assert.ok(o.n >= 1); });
    for (const t of [1, 2, 3]) assert.equal(new Set(g.filter((o) => o.tier === t).map((o) => o.id)).size, 3); assert.equal(g.some((o) => o.id === CLUB), k < 2); assert.ok(!goodsOf(n, k, lv, true).some((o) => o.id === CLUB)); assert.deepEqual(g, goodsOf(n, k, lv));
  }
  for (const g of NM_GIFTS) assert.ok(g.id ? ITEMS[g.id].type === 'costume' : FURN[g.furn]);
  for (const c of [0, 1, 2]) { assert.ok(WHIMS.every((w) => w.gold || w.item)); assert.ok(whimOf(c, 0) && whimOf(c, 0.9999)); }
  assert.equal(purseGold(0.1, 0, 10), 0); assert.ok(purseGold(0.95, 0, 10) > purseGold(0.6, 1, 10)); assert.deepEqual([10, 30, 65, 99, 100, 300].map(fishTier), [0, 1, 2, 2, 3, 3]);
});

test('씨름: 솜씨대로 이기고, 서버가 다시 놓아도 같은 결과다', () => {
  const rate = (r, sk) => { let w = 0; for (let i = 1; i <= 40; i++) { const { b, moves } = playSsireum(i * 977, r, sk); if (b.over === 1) w++; const q = replay(i * 977, r, moves); assert.equal(q.over, b.over); assert.equal(q.me, b.me); assert.equal(q.hp, b.hp); assert.ok(b.t < LIMIT); } return w / 40; };
  assert.ok(rate(0, 0.65) > 0.85); assert.ok(rate(2, 0.85) > 0.8); assert.ok(rate(2, 0.3) < 0.4);
  // 가만히 있으면 진다. 마구 쓸어도 진다
  assert.equal(replay(5, 0, []).over, -1); let wild = 0; for (let i = 0; i < 30; i++) { const m = []; for (let t = 1500; t < 60000; t += 180) m.push([t, (t / 180 | 0) % 4]); if (replay(i * 31 + 1, 0, m).over === 1) wild++; } assert.ok(wild <= 2, `${wild}`);
  // 오른다리를 걸면 끝나지 않는다
  for (const sd of [3, 9]) { const { b } = playSsireum(sd, 1, 0.95, { leg: 6 }); assert.equal(b.over, -1); assert.equal(b.why, 'time'); }
  // 잘게 나누어 보든 한꺼번에 보든 같다
  const { moves } = playSsireum(77, 2, 0.8), a = new Bout(77, 2); for (const [t, k] of moves) { for (let u = a.t; u < t; u += 7) a.advance(u); a.input(t, k); } const c = replay(77, 2, moves); assert.equal(a.over, c.over); assert.equal(a.ev.length, c.ev.length);
  assert.equal(FOES.length, 3); assert.ok(GOOD < 300);
});

test('장단: 악보는 손이 갈 만하고, 맞춘 만큼 점수가 되며, 마구 두드리면 깎인다', () => {
  SONGS.forEach((s, i) => {
    const c = chartOf(i, 9); assert.deepEqual(c, chartOf(i, 9)); c.forEach((n, j) => { if (j) assert.ok(n.t - c[j - 1].t >= s.slot - 1); }); assert.ok(songLen(s) < 40000 && c.at(-1).t < songLen(s));
    const v = judge(i, 9, playJangdan(9, i, 25)).score(); assert.ok(v > 0.9, `${v}`); assert.equal(judge(i, 9, []).score(), 0);
    const mash = []; for (let t = 2400; t < songLen(s); t += 90) mash.push([t, 0], [t, 1]); assert.ok(judge(i, 9, mash).score() < s.need, `${s.name} ${judge(i, 9, mash).score()}`);
    assert.ok(judge(i, 9, playJangdan(9, i, 60, { drop: 0.03 })).score() > s.need);
  });
  // 덩은 두 손이 다 맞아야 한다
  const b = new Beat(0, 3), n = b.notes[0]; assert.equal(n.k, 2); assert.equal(b.hit(n.t, 0), 1); assert.equal(b.pts, 0); assert.equal(b.hit(n.t + 30, 1), 2); assert.equal(b.pts, 1); assert.ok(NEAR > 100);
  assert.equal(judge(0, 3, [[500, 0], [100, 0]]), null);
});

test('장이 서고 걷힌다: 밤에만, 찾아가면 알아주고, 낮에는 거래할 수 없다', () => {
  const s = new Sim(), p = s.join('swordsman', 10, [0, 205], { q: { active: { nm1: [0] }, done: [], rep: {} } }); s.run(1.2); assert.equal(s.w.nm, null);
  s.send(p, { t: 'nm', a: 'club', k: 4, w: 0 }); assert.match(s.got(p, 'sys').at(-1).text, /걷혔/);
  night(s); assert.ok(s.w.nm); assert.ok(last(s, p, 'open').left > 300000); assert.equal(p.q.active.nm1[0], 0); go(s, p, 0); s.run(1.2); assert.ok(p.nmIn); assert.equal(p.q.active.nm1[0], 1);
  // 장터 안의 사람은 몬스터가 노리지 않는다
  const m = s.mob('wolf', p.x + 5, p.z); s.run(3); assert.equal(m.state === 'windup', false); assert.ok(p.hp >= p.stats.mhp);
  night(s, 1.21 - 1); s.run(1.2); assert.equal(s.w.nm, null); assert.ok(last(s, p, 'shut'));
  const late = s.join('mage', 9, [0, 205]); assert.equal(late.out.find((o) => o.t === 'welcome').nm, null); night(s); const q = s.join('mage', 9, [0, 205]); assert.ok(q.out.find((o) => o.t === 'welcome').nm.left > 0); assert.equal(s.errors.length, 0, s.errors[0]);
});

test('씨름판: 손놀림을 다시 놓아 확인하고, 이긴 단까지 하나 고르며, 하루에 한 번뿐이다', () => {
  const s = new Sim(), p = s.join('swordsman', 20, [0, 205], { q: { active: { nm2: [0], nm5: [0] }, done: ['nm1'], rep: {} } }); night(s); go(s, p, 0); s.run(0.3);
  const bout = (r, skill, wait = 1) => { s.send(p, { t: 'nm', a: 'play', k: 0, r }); const g = last(s, p, 'go'); if (!p.nmRun) return null; const { moves, b } = playSsireum(g.seed, r, skill); s.run(b.t / 1000 * wait + 0.2); s.send(p, { t: 'nm', a: 'done', m: moves }); return last(s, p, 'end'); };
  assert.equal(bout(1, 1), null, '아직 열리지 않은 상대'); s.send(p, { t: 'nm', a: 'take', k: 0, g: 0 }); assert.equal(p.nm.t, 0, '이기지 않고는 고를 수 없다');
  assert.equal(bout(0, 1, 0.1).ok, 0, '너무 빨리 끝났다고 우기면 이긴 것이 아니다');
  s.send(p, { t: 'nm', a: 'play', k: 0, r: 0 }); s.send(p, { t: 'nm', a: 'done', m: [['x', 1]] }); assert.equal(p.nm.w[0], 0);
  let e = bout(0, 1); assert.equal(e.ok, 1); assert.equal(e.first, 1); assert.equal(p.nm.w[0], 1); assert.equal(p.q.active.nm2[0], 1);
  s.send(p, { t: 'nm', a: 'take', k: 0, g: 3 }); assert.equal(p.nm.t, 0, '둘째 단은 아직'); for (let i = 0; i < 5 && p.nm.w[0] < 2; i++) bout(1, 1); for (let i = 0; i < 8 && p.nm.w[0] < 3; i++) bout(2, 1); assert.equal(p.nm.w[0], 3); assert.equal(p.nm.k, 1); assert.ok(p.deeds.cnt.nmkim >= 1);
  const list = goodsOf(s.w.nm.n, 0, p.lv), g = list[4], had = countItem(p.inv, g.id); s.send(p, { t: 'nm', a: 'take', k: 0, g: 4 }); assert.equal(countItem(p.inv, g.id), had + g.n); assert.equal(p.nm.n, 1); assert.equal(p.q.active.nm5[0], 1); assert.ok(last(s, p, 'got').xp > 0);
  s.send(p, { t: 'nm', a: 'take', k: 0, g: 5 }); assert.equal(p.nm.n, 1, '하루에 하나'); e = bout(0, 1); assert.equal(e.ok, 1, '값을 치른 뒤에도 놀이는 할 수 있다');
  // 날이 바뀌면 다시
  s.t += 86400000; night(s); go(s, p, 0); s.send(p, { t: 'nm', a: 'fish', k: 0 }); assert.equal(p.nm.t, 0); assert.equal(p.nm.w[0], 0); assert.equal(p.nm.b[0], 7); assert.equal(s.errors.length, 0, s.errors[0]);
});

test('장단과 저울과 그림자와 방망이, 그리고 단골 선물', () => {
  const s = new Sim(), p = s.join('archer', 20, [0, 205], { q: { active: { nm3: [0], nm4: [0, 0] }, done: ['nm1', 'nm2'], rep: {} } }); night(s); go(s, p, 1); s.run(0.3);
  const song = (r, sd) => { s.send(p, { t: 'nm', a: 'play', k: 1, r }); const g = last(s, p, 'go'); s.run(songLen(SONGS[r]) / 1000); s.send(p, { t: 'nm', a: 'done', m: playJangdan(g.seed, r, sd) }); return last(s, p, 'end'); };
  let e = song(0, 400); assert.equal(e.ok, 0); e = song(0, 25); assert.equal(e.ok, 1); assert.ok(e.score > 85 && p.nm.s[0] === e.score); assert.equal(p.q.active.nm3[0], 1); go(s, p, 1); s.send(p, { t: 'nm', a: 'take', k: 1, g: 0 }); assert.equal(p.nm.n, 1);
  // 저울: 오늘 낚은 것 가운데 가장 큰 놈만
  go(s, p, 2); s.send(p, { t: 'nm', a: 'fish', k: 2 }); assert.match(s.got(p, 'sys').at(-1).text, /없습니다/); p.nm.f = { id: 'carp', cm: 70 }; s.send(p, { t: 'nm', a: 'fish', k: 2 }); assert.equal(last(s, p, 'end').tier, 2); assert.equal(p.q.active.nm4[1], 1); s.send(p, { t: 'nm', a: 'take', k: 2, g: 5 }); assert.equal(p.nm.n, 2);
  // 그림자: 하루 맡기면 상태가 붙고, 때가 되면 돌아온다
  go(s, p, 3); s.send(p, { t: 'nm', a: 'shade', k: 3 }); assert.ok(p.st & ST_SHADE); s.send(p, { t: 'nm', a: 'take', k: 3, g: 3 }); assert.equal(p.nm.n, 3); assert.deepEqual(last(s, p, 'got').gifts, [3]); assert.ok(p.dress.own.includes('c_head_gamtu')); s.send(p, { t: 'nm', a: 'shade', k: 3 }); assert.equal(p.nm.n, 3);
  // 방망이는 하루에 한 번
  go(s, p, 4); s.send(p, { t: 'nm', a: 'club', k: 4, w: 0 }); assert.ok(last(s, p, 'whim')); assert.equal(p.nm.n, 4); s.send(p, { t: 'nm', a: 'club', k: 4, w: 0 }); assert.equal(p.nm.n, 4);
  const saved = JSON.parse(JSON.stringify(p.nm)); assert.deepEqual(cleanNm(saved, s.t), p.nm);
  s.run(1); s.t += NM.shadeMs; s.run(1.2); assert.ok(!(p.st & ST_SHADE)); assert.equal(p.nm.sh, 0); assert.ok(last(s, p, 'back'));
  // 여덟 번째에는 등, 열다섯 번째에는 도깨비불
  for (let i = p.nm.n; i < 15; i++) { p.nm.day = ''; night(s); go(s, p, 4); s.send(p, { t: 'nm', a: 'club', k: 4, w: 2 }); } assert.equal(p.nm.n, 15); assert.equal(p.home.store.dokbul, 1); assert.ok(p.dress.own.includes('c_back_dokbul')); assert.equal(p.nm.g, 3); assert.ok(!(p.st & ST_LUMP) || p.nm.hy > s.t); assert.equal(s.errors.length, 0, s.errors[0]);
});

test('돈주머니와 낚시 기록, 자료 씻기, 임무 글', () => {
  const s = new Sim(), p = s.join('mage', 12, [0, 205]); p.inv[5] = { id: 'dok_purse', n: 30 }; const g0 = p.gold; for (let i = 0; i < 30; i++) s.send(p, { t: 'use', slot: 5 }); assert.ok(!p.inv[5]); assert.ok(p.gold > g0); const got = s.got(p, 'nm', (m) => m.s === 'purse'); assert.equal(got.length, 30); assert.ok(got.some((m) => !m.gold));
  assert.deepEqual(cleanNm(null), cleanNm({ t: -5, w: 'x', b: ['x'], f: { id: 'dragon', cm: 5 }, sh: 'a', s: null })); assert.equal(cleanNm({ f: { id: 'carp', cm: 9999 } }).f.cm, 85); assert.equal(cleanNm({ sh: 5 }, 10).sh, 0);
  const n = cleanNm({ day: '2020-01-01', t: 7, w: [1, 2, 3, 0, 0], n: 4 }); assert.ok(rollNm(n, s.t)); assert.equal(n.t, 0); assert.equal(n.n, 4); assert.ok(!rollNm(n, s.t));
  for (const id of ['nm1', 'nm2', 'nm3', 'nm4', 'nm5']) { const q = QUEST_BY_ID[id]; assert.ok(NPC_BY_ID[q.giver]); for (const o of q.obj) { assert.ok(objectiveLabel(o), id); if (o.type === 'nm') assert.ok(['see', 'buy'].includes(o.k) || STALL_ID[o.k] !== undefined); } }
});

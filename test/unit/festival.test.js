// 절기 잔치: 날짜표가 진짜 음력과 맞는가, 놀이의 셈이 되풀이되는가, 서버가 복과 물건을 바르게 주는가
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FESTS, FEST_IDS, GAMES, LUNAR, WINDOWS, FT, FEST, RITES, festAt, nextFest, daysTo, judgeGame, starOf, bokOf, goodsOf, goodKey, goodName, gamesOf, cleanFt, rollFt, riteOpen } from '../../shared/festival.js';
import { pathOf, Yut, HOME, OUT, SPOT_XY } from '../../shared/fest/yut.js';
import { toWorld } from '../../shared/nightmarket.js';
import { terrainHeight, roadDist, STRUCTURE_LIST, isWater } from '../../shared/world.js';
import { onRing } from '../../shared/ring.js';
import { ITEMS } from '../../shared/items.js';
import { FURN } from '../../shared/home.js';
import { saveData } from '../../server/game/player.js';
import { festMsg, forceFest } from '../../server/game/festival.js';
import { handOf, HANDS } from '../bots/fest.js';
import { Sim } from '../sim.js';

const KST = 9 * 3600000, day = (s, h = 0) => Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8), h) - KST;
test('명절 날짜가 진짜 음력과 같다', () => {
  const f = new Intl.DateTimeFormat('en-u-ca-dangi', { timeZone: 'Asia/Seoul', year: 'numeric', month: 'numeric', day: 'numeric' });
  if (!f.resolvedOptions().calendar.includes('dangi')) return;
  const want = { seol: '1/1', boreum: '1/15', dano: '5/5', hangawi: '8/15' };
  for (const k in want) for (const s of LUNAR[k]) { const p = f.formatToParts(new Date(day(s, 12))), g = (t) => p.find((x) => x.type === t).value; assert.equal(`${g('month')}/${g('day')}`, want[k], k + s); }
});
test('잔치는 겹치지 않고, 한국 시각 자정에 열리고 닫힌다', () => {
  WINDOWS.reduce((a, b) => { assert.ok(a.until <= b.from, a.key + b.key); return b; });
  assert.equal(festAt(day('20261229', 23)), null); assert.equal(festAt(day('20261230')).key, 'hae2027'); assert.equal(festAt(day('20270105', 23)).id, 'hae'); assert.equal(festAt(day('20270106')), null);
  assert.equal(nextFest(day('20261228')).id, 'hae'); assert.equal(daysTo(nextFest(day('20261228')), day('20261228')), 2);
  for (const id of FEST_IDS) { const w = WINDOWS.find((q) => q.id === id && q.key.endsWith('2028')); assert.ok(w, id); if (LUNAR[id]) assert.equal(festAt(day(LUNAR[id][1], 12)).id, id); }
});
test('마당은 평평하고 길과 집을 막지 않는다', () => {
  const h = []; for (let a = 0; a < 16; a++) for (const r of [0, 8, 15]) h.push(terrainHeight(FEST.x + Math.sin(a) * r, FEST.z + Math.cos(a) * r));
  assert.ok(Math.max(...h) - Math.min(...h) < 2.2); assert.ok(Math.min(...h) > 2); assert.ok(roadDist(FEST.x, FEST.z) > 17); assert.ok(!onRing(FEST.x, FEST.z, 14));
  assert.ok(STRUCTURE_LIST.every((s) => Math.hypot(s.x - FEST.x, s.z - FEST.z) > 17));
  for (const f of FEST_IDS) for (const s of FESTS[f].stalls) { const [x, z] = toWorld(FEST, ...s.at); assert.ok(!isWater(x, z)); assert.ok(Math.hypot(s.x - s.at[0], s.z - s.at[1]) < 4.6, s.id); for (const q of FESTS[f].stalls) if (q !== s) assert.ok(Math.hypot(q.at[0] - s.at[0], q.at[1] - s.at[1]) > 3.4, `${f} ${s.id} ${q.id}`); }
});
test('놀이: 잘하면 별 셋, 대충 하면 덜, 안 하면 없다. 같은 손놀림은 같은 점수', () => {
  for (const g of Object.keys(HANDS)) {
    const avg = (skill) => { let n = 0, s = 0; for (let i = 0; i < 40; i++) { const seed = 1000 + i * 77, m = handOf(g, seed, skill), r = judgeGame(g, seed, m); assert.ok(r, g + seed); assert.deepEqual(judgeGame(g, seed, m).pts, r.pts); assert.ok(r.pts >= 0 && r.pts <= 100, `${g} ${r.pts}`); n += r.pts; s += starOf(g, r.pts); } return [n / 40, s / 40]; };
    const best = avg(1), mid = avg(0.7), low = avg(0.2); if (process.env.SHOW) console.log(g, [best, mid, low].map((a) => a.map((v) => v.toFixed(1)).join('/')).join('  '));
    if (g === 'yut') { assert.ok(best[1] > 1.3, g + best); continue; }
    assert.ok(best[1] > 2.7, g + best); assert.ok((g === 'ssireum' ? mid[0] <= best[0] : mid[0] < best[0]) && low[0] < mid[0], g); assert.ok(low[1] < 1.6, g + low);
    const idle = judgeGame(g, 5, []); assert.equal(starOf(g, idle.pts), 0, g);
  }
  for (const bad of [null, 1, [[1]], [[-1, 0]], [[1.5, 0]], [[5, 0], [3, 0]], 'x', [[0, 99]]]) for (const g of ['bell', 'jwi', 'geune', 'song', 'ssireum', 'dance']) { const r = judgeGame(g, 3, bad); assert.ok(r === null || r.pts === 0 || Number.isNaN(r.pts) === false); }
  assert.equal(judgeGame('yut', 3, [[0, 0]]), null); assert.equal(judgeGame('kite', 3, []), null);
});
test('윷판의 길: 지름길과 방, 뒷도와 나기', () => {
  assert.deepEqual(pathOf(OUT, 3), [1, 2, 3]); assert.deepEqual(pathOf(5, 3), [20, 21, 22]); assert.deepEqual(pathOf(4, 3), [5, 6, 7]); assert.deepEqual(pathOf(10, 5), [25, 26, 22, 27, 28]);
  assert.deepEqual(pathOf(20, 4), [21, 22, 23, 24]); assert.deepEqual(pathOf(22, 4), [27, 28, 0, HOME]); assert.deepEqual(pathOf(19, 2), [0, HOME]); assert.deepEqual(pathOf(0, 1), [HOME]);
  assert.deepEqual(pathOf(1, -1), [0]); assert.deepEqual(pathOf(5, -1), [4]); assert.equal(pathOf(OUT, -1), null); assert.equal(SPOT_XY.length, 29);
  let win = 0; for (let i = 0; i < 300; i++) { const y = new Yut(i * 31 + 7); let k = 0; while (!y.over && k++ < 400) { if (y.who) y.foe(); else { y.toss(); y.move(y.think()); } } assert.ok(y.over, '끝나지 않는 판'); win += y.over === 1; } assert.ok(win > 110 && win < 200, '비슷한 솜씨면 반반 ' + win);
});
test('물건과 풍속의 자료가 온전하다', () => {
  for (const f of FEST_IDS) { const G = goodsOf(f); for (const g of G) { assert.ok(goodName(g)); assert.ok(g.c > 0); assert.ok(g.furn ? FURN[g.furn] : ITEMS[g.id]); } assert.equal(new Set(G.map(goodKey)).size, G.length); assert.ok(FESTS[f].stalls.some((s) => s.rite && RITES[s.rite]) && FESTS[f].stalls.some((s) => s.shop)); assert.equal(gamesOf(f).length, 2 - (f === 'hae' ? 0 : 0)); }
  // 날마다 놀이 둘을 별 둘로 세 판씩, 풍속까지 하면 이레 안에 절기 물건을 모두 갖춘다
  for (const f of FEST_IDS) { const w = WINDOWS.find((q) => q.id === f), days = Math.round((w.until - w.from) / 86400000), all = FESTS[f].goods.reduce((a, [, c]) => a + c, 0), d = 2 * FT.plays * bokOf(2) + FT.rite + FT.all; assert.ok(all <= d * days && all > d * 3, `${f} ${all} ${d * days}`); }
  assert.ok(riteOpen('sun', 0.25) && !riteOpen('sun', 0.5) && riteOpen('moon', 0.9) && riteOpen('moon', 0.1) && !riteOpen('moon', 0.4) && riteOpen('sebae', 0.5));
});
test('저장: 이상한 값은 버리고, 날과 잔치가 바뀌면 비운다', () => {
  assert.equal(cleanFt(null).bok, 0); const c = cleanFt({ bok: -5, n: { bell: 99, zz: 3 }, got: ['c_head_haedoji', 'gold', 'c_head_haedoji'], b: { yut: 1e9 }, key: '__proto__', day: 'x' }); assert.deepEqual([c.bok, c.n, c.got, c.key, c.day], [0, { bell: 3 }, ['c_head_haedoji'], '', '']);
  const now = day('20270207', 12), f = cleanFt({ bok: 50, key: 'hae2027', day: '2027-01-02', n: { yut: 3 }, r: 1, a: 1, got: ['c_head_haedoji'] }); assert.ok(rollFt(f, now, 'seol2027')); assert.deepEqual([f.bok, f.n, f.r, f.a, f.got], [50, {}, 0, 0, []]); assert.ok(!rollFt(f, now, 'seol2027'));
});
const last = (s, p, k) => s.got(p, 'fest', (m) => m.s === k).at(-1);
const stand = (s, p, f, id) => { const k = FESTS[f].stalls.findIndex((q) => q.id === id), [x, z] = toWorld(FEST, ...FESTS[f].stalls[k].at); s.put(p, x, z); return k; };
test('서버: 놀이와 풍속, 가게, 꽃가마, 날짜', () => {
  const s = new Sim(), p = s.join('swordsman', 20, [0, 210]); s.send(p, { t: 'fest', a: 'play', k: 0 }); assert.equal(s.w.fest, null); assert.equal(last(s, p, 'go'), undefined);
  forceFest(s.w, 'hae'); assert.equal(last(s, p, 'open').f.id, 'hae'); assert.ok(festMsg(s.w).until > s.w.now);
  s.send(p, { t: 'fest', a: 'ride' }); assert.ok(Math.hypot(p.x - FEST.x, p.z - FEST.z) < 14); assert.ok(last(s, p, 'here'));
  let k = stand(s, p, 'hae', 'bell'); const play = (g, skill, wait) => { s.send(p, { t: 'fest', a: 'play', k }); const go = last(s, p, 'go'); assert.equal(go.g, g); const m = handOf(g, go.seed, skill); if (wait) s.run((m.at(-1)[0] > 100 ? m.at(-1)[0] : m.length * 1500) / 1000 + 2); s.send(p, { t: 'fest', a: 'done', m }); return last(s, p, 'end'); };
  assert.equal(play('bell', 1, false), undefined, '눈 깜짝할 새에 끝낼 수는 없다');
  let e = play('bell', 1, true); assert.equal(e.star, 3); assert.equal(e.bok, 12); assert.equal(p.ft.bok, 12); assert.equal(s.w.bells, 12);
  play('bell', 1, true); play('bell', 0.3, true); e = play('bell', 1, true); assert.equal(e.bok, 0, '하루 세 판까지'); const had = p.ft.bok;
  k = stand(s, p, 'hae', 'yut'); e = play('yut', 1, true); assert.ok(e.bok >= 3); assert.ok(e.pts > 0);
  // 해돋이는 동틀 때만
  k = stand(s, p, 'hae', 'sun'); s.w.dayBase = s.w.now - 0.6 * 1200e3; s.send(p, { t: 'fest', a: 'rite', k, w: 1 }); assert.equal(p.ft.r, 0); s.w.dayBase = s.w.now - 0.26 * 1200e3; s.send(p, { t: 'fest', a: 'rite', k, w: 1 });
  const r = last(s, p, 'rite'); assert.ok(r && r.all === 1); assert.equal(p.ft.bok, had + e.bok + FT.rite + FT.all); assert.ok(p.buffs.some((b) => b.id === 'fest' && b.gold)); s.send(p, { t: 'fest', a: 'rite', k, w: 0 }); assert.equal(s.got(p, 'fest', (m) => m.s === 'rite').length, 1);
  // 가게
  k = stand(s, p, 'hae', 'shop'); p.ft.bok = 200; s.send(p, { t: 'fest', a: 'buy', k, i: 0 }); assert.ok(p.dress.own.includes('c_head_haedoji')); assert.equal(p.ft.bok, 130); s.send(p, { t: 'fest', a: 'buy', k, i: 0 }); assert.equal(p.ft.bok, 130);
  s.send(p, { t: 'fest', a: 'buy', k, i: 3 }); assert.equal(p.home.store.haepan, 1); assert.equal(p.ft.bok, 80); s.send(p, { t: 'fest', a: 'buy', k, i: 2 }); assert.equal(p.ft.bok, 80, '모자라면 못 산다'); for (const i of [-1, 99, 1.5, null]) s.send(p, { t: 'fest', a: 'buy', k, i });
  // 저장했다가 다시 들어와도 그대로. 기운도 이어진다
  const d = JSON.parse(JSON.stringify(saveData(p, s.t))), q = s.join('swordsman', 20, null, d); assert.equal(q.ft.bok, 80); assert.equal(q.ft.b.bell, p.ft.b.bell); assert.ok(q.buffs.some((b) => b.id === 'fest'));
  s.send(p, { t: 'fest', a: 'back' }); assert.ok(Math.hypot(p.x, p.z - 210) < 3);
  forceFest(s.w, 'off'); s.w.festForce = null; s.w.fest = null; s.send(p, { t: 'fest', a: 'ride' }); assert.ok(Math.hypot(p.x, p.z - 210) < 3); assert.equal(s.errors?.length || 0, 0);
});
test('서버: 설날의 연과 세배, 다른 놀이도 끝까지 간다', () => {
  const s = new Sim(), p = s.join('archer', 30, [0, 210]); forceFest(s.w, 'seol'); let k = stand(s, p, 'seol', 'sebae'); const g0 = p.gold; s.send(p, { t: 'fest', a: 'rite', k, w: 0 }); assert.ok(p.gold > g0);
  k = stand(s, p, 'seol', 'kite'); s.send(p, { t: 'fest', a: 'play', k }); assert.equal(p.play?.k, 'kite'); s.run(20); assert.ok(p.play, '연 언덕이 아니어도 이어진다'); s.send(p, { t: 'sight', a: 'kite', k: 'end', h: 170 }); assert.equal(last(s, p, 'end').star, 2); assert.equal(p.play, null);
  for (const [f, g] of [['boreum', 'jwi'], ['dano', 'geune'], ['dano', 'ssireum'], ['hangawi', 'dance'], ['hangawi', 'song']]) {
    forceFest(s.w, f); k = stand(s, p, f, g); s.send(p, { t: 'fest', a: 'play', k }); const go = last(s, p, 'go'), m = handOf(g, go.seed, 1); assert.equal(go.g, g); s.run(m.at(-1)[0] / 1000 + 3); s.send(p, { t: 'fest', a: 'done', m }); assert.equal(last(s, p, 'end').g, g); assert.equal(last(s, p, 'end').star, 3, g);
  }
  for (const [f, id] of [['boreum', 'bureom'], ['dano', 'changpo']]) { forceFest(s.w, f); p.ft.r = 0; k = stand(s, p, f, id); s.send(p, { t: 'fest', a: 'rite', k, w: 2 }); assert.equal(last(s, p, 'rite').r, id); }
  assert.equal(s.errors?.length || 0, 0);
});

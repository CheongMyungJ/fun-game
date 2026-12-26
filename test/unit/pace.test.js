// 성장의 속도(shared/pace.js): 만렙까지 한 달 가까이 걸리는가, 활력과 마디, 옛 저장 옮기기
import test from 'node:test';
import assert from 'node:assert/strict';
import { VIGOR, KNOTS, PACE, hourXp, oldNeed, xpToNext, xpShare, questXp, rollVigor, spendVigor, vigorState, vigorText, knotOf, cleanVigor, movePace } from '../../shared/pace.js';
import { MAX_LEVEL } from '../../shared/constants.js';
import { INSIGHT, insightCost } from '../../shared/insight.js';
import { DUNGEON } from '../../shared/dungeons.js';
import { QUESTS } from '../../shared/quests.js';
import { MONSTERS } from '../../shared/monsters.js';
import { SPAWNS } from '../../shared/world.js';
import { addXp, rewardKill } from '../../server/game/rewards.js';
import { sanitizeData } from '../../server/game/player.js';
import { removeMonster } from '../../server/game/monsters.js';
import { Sim } from '../sim.js';

test('곡선: 레벨마다 늘고, 그 레벨의 몬스터로 재면 정한 시간이 나온다', () => {
  for (let l = 1; l < MAX_LEVEL; l++) { assert.ok(xpToNext(l + 1) > xpToNext(l), 'Lv' + l); assert.ok(xpShare(l + 1) > xpShare(l)); assert.ok(hourXp(l + 1) >= hourXp(l)); }
  const mobs = [...new Set(SPAWNS.map((s) => s.m))].map((id) => MONSTERS[id]).filter((m) => !m.boss && m.lv >= 6);
  for (const m of mobs) { const k = xpToNext(m.lv) / m.xp; assert.ok(m.lv < 12 || k > 250, `${m.id} ${Math.round(k)}마리`); }
});

// 하루 min 분 하는 사람이 만렙에 이르는 날. 일감(오늘의 일·부탁·던전·놀이)을 먼저 하고, 임무를 하고, 남는 시간에 사냥한다
function days(min) {
  let lv = 1, xp = 0, day = 0; const g = cleanVigor(), left = QUESTS.filter((q) => !q.rep && q.reward.xp).sort((a, b) => a.lv - b.lv);
  const add = (v) => { xp += v; while (lv < MAX_LEVEL && xp >= xpToNext(lv)) { xp -= xpToNext(lv); lv++; } };
  while (lv < MAX_LEVEL && day < 120) {
    rollVigor(g, new Date(Date.UTC(2030, 0, 1 + day)).toISOString().slice(0, 10)); day++; let t = min; const job = (m, s) => { if (t >= m) { t -= m; add(xpShare(lv) * s); } };
    for (const s of [0.16, 0.2, 0.14, 0.22]) job(5, s);
    if (lv >= 10) job(13, DUNGEON.roomXp * 4 + DUNGEON.clearXp + DUNGEON.dayXp);
    for (let i = 0; i < Math.min(5, min / 60); i++) job(5, 0.17); for (let i = 0; i < Math.min(8, min / 30); i++) job(2, 0.022);
    for (let used = 0; left.length && left[0].lv <= lv && used < min * 0.5 && t > 7; ) { const q = left.shift(); add(questXp(q.reward.xp, q.lv)); t -= 7; used += 7; }
    for (; t > 0; t--) { const v = hourXp(lv) / 60; add(v * spendVigor(g, v, lv)); }
  }
  return day;
}
test('하루 세 시간이면 만렙까지 스무 날이 넘고, 온종일 해도 아흐레는 걸린다', () => {
  const d1 = days(60), d2 = days(120), d3 = days(180), all = days(960), say = `60분 ${d1} / 120분 ${d2} / 180분 ${d3} / 960분 ${all}`;
  assert.ok(d3 >= 20 && d3 <= 32, say); assert.ok(d2 >= 26 && d2 <= 45, say); assert.ok(d1 <= 75, say); assert.ok(all >= 9, say);
  // 만렙 뒤의 깨달음도 한 달 몫이다
  let h = 0; for (let n = 0; n < INSIGHT.max; n++) h += insightCost(n) / hourXp(MAX_LEVEL); assert.ok(h > 180 && h < 420, h.toFixed(0) + '시간치');
});
test('임무가 채우는 몫: 처음에는 넘치고, 뒤로 갈수록 줄되 끊기지 않는다', () => {
  const fill = (a, b) => { let n = 0, x = 0; for (let l = a; l <= b; l++) n += xpToNext(l); for (const q of QUESTS) if (!q.rep && q.lv >= a && q.lv <= b) x += questXp(q.reward.xp || 0, q.lv); return x / n; };
  for (const [a, b, lo, hi] of [[1, 5, 1, 3], [6, 9, 0.8, 2], [10, 19, 0.3, 0.9], [20, 29, 0.2, 0.7], [30, 39, 0.15, 0.6], [40, 49, 0.1, 0.5]]) { const v = fill(a, b); assert.ok(v >= lo && v <= hi, `${a}~${b} ${v.toFixed(2)}`); }
});

test('활력: 날마다 차고 쌓이며, 있을 때 두 배, 다 쓰면 제값, 오래 하면 줄어든다', () => {
  const g = cleanVigor({ d: 5, v: 'x' }), H = hourXp(20); assert.deepEqual(g, { d: '', v: 0, u: 0 });
  assert.ok(rollVigor(g, '2030-01-01')); assert.equal(g.v, VIGOR.day); assert.ok(!rollVigor(g, '2030-01-01')); assert.equal(vigorState(g, 20), 'full'); assert.equal(vigorState(g, 3), 'none'); assert.equal(vigorText(g, 20), '활력 2시간');
  assert.equal(spendVigor(g, H, 20), 2); assert.ok(Math.abs(g.v - 1) < 1e-9);
  assert.equal(spendVigor(g, H * 2, 20), 1.5, '반은 두 배, 반은 제값'); assert.equal(vigorState(g, 20), 'calm');
  assert.equal(spendVigor(g, H * 2, 20), 1); assert.equal(vigorState(g, 20), 'tired'); assert.equal(spendVigor(g, H, 20), VIGOR.tired);
  rollVigor(g, '2030-01-02'); assert.equal(g.v, VIGOR.day); assert.equal(g.u, 0); rollVigor(g, '2030-01-09'); assert.equal(g.v, VIGOR.max, '오래 쉬어도 여섯 시간치까지');
  assert.equal(spendVigor(cleanVigor(), 50, 3), 1, '처음 다섯 레벨은 활력과 상관없다');
});
test('활력은 사냥에만 쓰이고, 접속한 사람에게 알려 준다', () => {
  const s = new Sim({ empty: true }), p = s.join('swordsman', 20, [20, 20]); s.run(1.2); assert.equal(p.vig.v, VIGOR.day);
  const v0 = p.vig.v; addXp(s.w, p, 500); assert.equal(p.vig.v, v0, '임무 보상에는 쓰이지 않는다');
  const near20 = Object.keys(MONSTERS).find((id) => MONSTERS[id].lv === 20 && !MONSTERS[id].boss && SPAWNS.some((o) => o.m === id)) || 'wolf';
  const kill = () => { const m = s.mob(near20, p.x + 2, p.z); m.dmgBy.set(p.id, m.mhp); p.out.length = 0; rewardKill(s.w, m, p); removeMonster(s.w, m); return p.out.find((o) => o.t === 'loot').xp; };
  p.spirit = 0; const two = kill(); assert.ok(p.vig.v < v0); p.vig.v = 0; p.vig.u = 0; p.spirit = 0; const one = kill(); p.vig.u = 99; p.spirit = 0; const low = kill();
  assert.ok(two > one * 1.8 && two < one * 2.2, `${two} ${one}`); assert.ok(low < one * 0.6, `${low}`); assert.deepEqual(s.errors, []);
});

test('레벨의 마디: 넷으로 나눈 자리를 지날 때마다 한 번씩 받는다', () => {
  const s = new Sim({ empty: true }), p = s.join('mage', 12, [20, 20]); const need = xpToNext(12), knots = () => p.out.filter((o) => o.t === 'knot').length;
  assert.equal(p.kn, 12 * KNOTS); addXp(s.w, p, need * 0.2); assert.equal(knots(), 0); addXp(s.w, p, need * 0.1); assert.equal(knots(), 1); addXp(s.w, p, need * 0.1); assert.equal(knots(), 1);
  addXp(s.w, p, need * 0.4); assert.equal(knots(), 2); assert.equal(p.kn, knotOf(12, p.xp)); addXp(s.w, p, need); assert.equal(p.lv, 13); assert.equal(knots(), 3, '한꺼번에 지나도 알림은 하나'); assert.deepEqual(s.errors, []);
  s.w.savePlayer(p); const d = JSON.parse(s.saved.get(p.charId).data); assert.equal(d.kn, p.kn); assert.equal(d.xv, PACE); assert.ok(d.vig.d);
});

test('옛 저장: 레벨은 그대로, 레벨 안에서 찬 몫도 그대로 옮긴다', () => {
  const old = { xp: Math.floor(oldNeed(30) * 0.4), gold: 5, x: 0, z: 0 }, d = sanitizeData({ ...old }, 'swordsman', 30);
  assert.ok(Math.abs(d.xp / xpToNext(30) - 0.4) < 0.001); const again = sanitizeData({ ...old, xp: d.xp, xv: PACE }, 'swordsman', 30); assert.equal(again.xp, d.xp, '두 번 옮기지 않는다');
  assert.ok(movePace(1e12, 30) < xpToNext(30)); assert.equal(movePace(-5, 30), 0);
  const top = sanitizeData({ ...old, xp: 0, ins: { x: 30000, n: 0, s: {} } }, 'swordsman', MAX_LEVEL); assert.ok(Math.abs(top.ins.x / insightCost(0) - 0.5) < 0.001);
});

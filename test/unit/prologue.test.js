// 첫 장면 '쫓기는 밤': 처음부터 끝까지, 끊겼다 다시 들어오기, 건너뛰기, 다칠 때의 바닥
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../sim.js';
import { ROAD, PRO, GATE, STEP_AT, roadPos, roadAt } from '../../shared/prologue.js';
import { CLASSES, CLASS_IDS } from '../../shared/classes.js';
import { RUN_SPEED, DODGE, TICK_HZ } from '../../shared/constants.js';
import { walkable, inTown, SPAWN_POINT } from '../../shared/world.js';
import { insideSolid } from '../../shared/collision.js';

const fresh = (cls = 'swordsman', pro = 1) => { const s = new Sim(), p = s.join(cls, 1, [SPAWN_POINT.x, SPAWN_POINT.z], { pro }); return { s, p, run: p.run }; };
const step = (s, p, r) => { const x = p.x + Math.sin(r) * (RUN_SPEED / TICK_HZ), z = p.z + Math.cos(r) * (RUN_SPEED / TICK_HZ); s.send(p, { t: 'mv', x, z, r, m: 1 }); };
const said = (p, k) => p.out.filter((m) => m.t === 'pro' && m.s === k);

// 손에 익지 않은 사람 흉내: 배운 것을 그때그때 해 본다
function play(s, p, { roll = true, max = 150 } = {}) {
  let dodged = 0, t = 0;
  s.send(p, { t: 'proGo' });
  s.run(max, (sec) => {
    t = sec;
    const run = p.run; if (!run) return true;
    if (run.step === 1) { const a = roadAt(p.x, p.z), [x, z] = roadPos(a.d + 4); step(s, p, Math.atan2(x - p.x, z - p.z)); }
    if (run.step === 2) {
      const m = run.pets.find((o) => !o.dead);
      if (m) { const r = s.face(p, m), d = Math.hypot(m.x - p.x, m.z - p.z), reach = CLASSES[p.classId].basic[0].range; if (d > reach * 0.8) step(s, p, r); else if (s.t >= p.actReadyAt) s.cast(p, 'b0', r); }
    }
    if (run.step === 3 && run.act === 'judge' && run.boss.cur && roll && dodged !== run.tries && run.boss.cur.at - s.t < 450) {
      dodged = run.tries; const r = run.boss.r + Math.PI / 2;
      s.send(p, { t: 'dodge', r, x: p.x, z: p.z }); const x = p.x + Math.sin(r) * DODGE.dist, z = p.z + Math.cos(r) * DODGE.dist; s.send(p, { t: 'mv', x, z, r, m: 1 });
    }
    if (run.step === 4 && p.rage >= 100 && s.t >= p.actReadyAt) { const m = run.boss, d = Math.hypot(m.x - p.x, m.z - p.z); s.cast(p, CLASSES[p.classId].ult, s.face(p, m), d); }
    if (run.step === 5) s.send(p, { t: 'proGo' });
    return false;
  });
  return t;
}

test('길: 막힌 데 없이 마을 쪽으로 이어진다', () => {
  for (let d = PRO.tiger; d < GATE + 60; d += 1) for (const off of [0, 1.5, -1.5]) { const [x, z] = roadPos(d, off); assert.ok(walkable(x, z) && !insideSolid(x, z, 0.5), `${d}m ${off}`); }
  for (const d of [5, 40, GATE, GATE + 30]) assert.ok(Math.abs(roadAt(...roadPos(d, 3)).d - d) < 2.5 && Math.abs(roadAt(...roadPos(d, 3)).off - 3) < 0.6, String(d));
  assert.ok(STEP_AT.every((d, i) => !i || d >= STEP_AT[i - 1]) && ROAD.length > 3);
});

test('네 직업 모두 처음부터 끝까지 마친다', () => {
  for (const cls of CLASS_IDS) {
    const { s, p, run } = fresh(cls);
    assert.ok(run?.pro && p.grid === run.grid && said(p, 'in').length === 1, cls);
    const sec = play(s, p);
    assert.deepEqual(s.errors, [], cls);
    assert.ok(!p.run && p.pro === 0 && !p.dead, `${cls} ${run.step} ${run.act}`);
    assert.ok(inTown(p.x, p.z) && p.grid === null && p.lv === 2 && p.rage === 0, `${cls} ${p.x} ${p.z} ${p.lv}`);
    assert.deepEqual(said(p, 'step').map((m) => m.n), [1, 2, 3, 4, 5], cls);
    assert.ok(said(p, 'judged').every((m) => m.ok), cls);
    assert.ok(sec < 80, `${cls} ${sec}초`);
    assert.equal(JSON.parse(s.saved.get(p.charId).data).pro, undefined);
    assert.ok(!s.w.runs.size && !s.w.runByChar.size && !s.w.pawns.size && ![...s.w.monsters.values()].some((m) => m.run));
  }
});

test('굴러 보지 않아도, 가만히 서 있어도 쓰러지지 않고 언젠가 넘어간다', () => {
  const { s, p } = fresh();
  play(s, p, { roll: false });
  assert.ok(!p.run && !p.dead);
  assert.ok(said(p, 'judged').length === PRO.tries && said(p, 'judged').every((m) => !m.ok));
  const b = fresh('mage'); let low = 1;
  b.s.send(b.p, { t: 'proGo' });
  b.s.run(40, () => { low = Math.min(low, b.p.hp / b.p.stats.mhp); });
  assert.ok(!b.p.dead && low >= PRO.floor - 0.01 && low < 0.9, String(low));
  assert.equal(b.p.run.step, 1);
});

test('끊겼다가 다시 들어오면 배우던 단계부터 이어지고, 건너뛸 수도 있다', () => {
  const { s, p } = fresh();
  play(s, p, { roll: false, max: 45 });
  assert.ok(p.run.step >= 2, String(p.run.step));
  const at = p.run.step;
  s.w.removePlayer(p);
  const d = JSON.parse(s.saved.get(p.charId).data);
  assert.equal(d.pro, Math.min(at, 4));
  assert.ok(inTown(d.x, d.z) && !s.w.runs.size && !s.w.runByChar.size);
  const q = s.join('swordsman', 1, null, d);
  assert.equal(q.run?.step, d.pro);
  assert.ok(Math.abs(roadAt(q.x, q.z).d - STEP_AT[d.pro]) < 2);
  s.send(q, { t: 'proSkip' });
  assert.ok(!q.run && q.pro === 0 && q.lv === 2 && inTown(q.x, q.z));
  s.send(q, { t: 'proSkip' }); s.send(q, { t: 'proGo' });
  s.run(1); assert.deepEqual(s.errors, []);
  assert.equal(q.lv, 2);
});

test('필살기: 한참 망설여도 기세가 식지 않는다', () => {
  const { s, p, run } = fresh('swordsman', 4);
  p.lastCombatAt = s.t - 60000; s.send(p, { t: 'proGo' });
  s.run(8); assert.ok(p.rage >= 100 && said(p, 'ready').length === 1);
  s.run(26); assert.ok(p.rage >= 100); assert.equal(said(p, 'ready').length, 1); assert.equal(run.step, 4);
});

test('이미 있던 캐릭터와 이상한 값은 첫 장면을 거치지 않는다', () => {
  for (const pro of [null, 0, -3, 'x', {}]) { const { p } = fresh('archer', pro ?? null); assert.ok(!p.run && p.pro === 0, String(pro)); }
  assert.equal(fresh('archer', 99).run.step, 4);
});

test('배우는 동안: 길에서 벗어나면 되돌아오고, 필살기는 준비될 때만 나간다', () => {
  const { s, p } = fresh('archer');
  s.send(p, { t: 'proGo' }); s.run(0.2);
  s.cast(p, 'ar_ult'); assert.ok(p.out.some((m) => m.t === 'castNo'));
  s.put(p, p.x + 60, p.z); s.run(0.3);
  assert.ok(roadAt(p.x, p.z).off < 2 && said(p, 'lost').length === 1);
  s.send(p, { t: 'trialLeave' }); assert.ok(p.run?.pro);
});

// 부적 그리기: 무늬 알아보기, 느려지는 시간, 도술의 힘, 먹, 들판의 부적 자리
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../sim.js';
import { PATTERNS, PATTERN_IDS, GRADES, INK, DRAW, CHAINS, chainOf, gradeOf, guide, packStroke, readSpot, readStroke } from '../../shared/talisman.js';
import { SECRETS, SECRET_BY_ID, FORM_IDS } from '../../shared/forms.js';

const ALL = { dos: { f: FORM_IDS, s: [], tal: 1 } };
// 손으로 그은 듯 조금 떨리고 기울어진 획
function hand(id, seed = 1, shake = 0.012, size = 220) {
  let s = seed * 7919 % 2147483647; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647 - 0.5, rot = rnd() * 0.3, c = Math.cos(rot), n = Math.sin(rot);
  return packStroke(guide(id, 60).map(([x, y]) => { const u = (x - 0.5) * size, v = (y - 0.5) * size; return [300 + u * c - v * n + rnd() * size * shake * 2, 200 + u * n + v * c + rnd() * size * shake * 2]; }));
}

test('무늬: 여섯 가지를 손떨림이 있어도 알아보고, 아무렇게나 그은 것은 버린다', () => {
  for (const id of PATTERN_IDS) {
    let ok = 0; for (let i = 1; i <= 40; i++) if (readStroke(hand(id, i), PATTERN_IDS)?.id === id) ok++;
    assert.ok(ok >= 38, `${id} ${ok}/40`);
  }
  const line = packStroke(Array.from({ length: 30 }, (_, i) => [i * 8, i * 3])); assert.equal(readStroke(line, PATTERN_IDS), null);
  for (const bad of [null, 'x', [], [1, 2, 3], Array(200).fill(1), Array(40).fill(9999), Array(40).fill('a'), Array(40).fill(10), { length: 40 }]) assert.equal(readStroke(bad, PATTERN_IDS), null);
  assert.equal(readStroke(hand('star', 3), ['fire']), null, '배우지 않은 무늬는 읽지 않는다');
  assert.ok(JSON.stringify({ t: 'tal', a: 'draw', p: hand('whirl', 2) }).length < 1200);
  assert.ok(gradeOf(99) === 4 && gradeOf(10) === 1); for (let g = 2; g <= 4; g++) assert.ok(GRADES[g].k > GRADES[g - 1].k);
  for (const c of Object.values(CHAINS)) assert.ok(c.name); assert.equal(chainOf('fire', 'fire'), null); assert.ok(chainOf('whirl', 'fire'));
  assert.equal(new Set(PATTERN_IDS.map((k) => PATTERNS[k].name)).size, 6);
});

test('붓을 들면 둘레의 요괴가 느려지고, 덜 아프고, 닫으면 돌아온다', () => {
  const s = new Sim(), p = s.join('swordsman', 20, [-30, 120], ALL), m = s.mob('wolf', -30, 133); s.run(0.4);
  m.state = 'chase'; m.target = p.id; m.dmgBy.set(p.id, 1); m.hx = -30; m.hz = 122;
  const z0 = m.z; s.run(0.5); const free = z0 - m.z; assert.ok(free > 0.8, `${free}`);
  s.send(p, { t: 'tal', a: 'open' }); const o = s.got(p, 'tal').at(-1); assert.equal(o.s, 'open'); assert.ok(s.got(p, 'hold').at(-1).g.some(([id, k]) => id === m.id && k === DRAW.slow));
  const z1 = m.z; s.run(0.5); assert.ok(z1 - m.z < free * 0.25, `${z1 - m.z}`);
  s.send(p, { t: 'tal', a: 'close' }); assert.equal(m.holdUntil, 0);
  // 모으던 공격은 느려진 만큼 뒤로 밀린다
  const wait = (open) => {
    const w = new Sim(), q = w.join('swordsman', 20, [-30, 120], ALL), n = w.mob('wolf', -30, 121.5); w.run(0.2); n.target = q.id; n.state = 'chase'; n.dmgBy.set(q.id, 1);
    w.run(4, () => n.state === 'windup'); assert.equal(n.state, 'windup'); if (open) w.send(q, { t: 'tal', a: 'open' });
    let k = 0; w.run(8, (sec) => { k = sec; return n.state !== 'windup'; }); return k;
  };
  const a = wait(false), b = wait(true); assert.ok(b > a * 4, `${a} ${b}`);
  assert.deepEqual(s.errors, []);
});

test('느린 시간을 공짜로 이어 쓸 수 없다', () => {
  const s = new Sim(), p = s.join('swordsman', 20, [-30, 120], ALL); s.mob('wolf', -30, 128); s.run(0.4);
  let held = 0; for (let i = 0; i < 60; i++) { s.send(p, { t: 'tal', a: 'open' }); if (p.draw) held++; s.run(2.5); s.send(p, { t: 'tal', a: 'close' }); s.run(0.5); }
  assert.ok(held < 60 * 0.45, `${held}`);
});

test('그은 무늬대로 도술이 나가고, 잘 그을수록 세다', () => {
  const cast = (id, make, { lv = 25, n = 1, d = 4 } = {}) => {
    const s = new Sim(), p = s.join('swordsman', lv, [-30, 120], ALL), ms = Array.from({ length: n }, (_, i) => { const m = s.mob('jangseung', -30 + i * 1.5, 120 + d); m.hp = m.mhp = 1e7; return m; });
    s.run(0.3); s.send(p, { t: 'tal', a: 'open' }); s.send(p, { t: 'tal', a: 'draw', p: make(id) }); const t = s.got(p, 'talis').at(-1); s.run(3.6);
    assert.deepEqual(s.errors, []); return { s, p, ms, t, dmg: ms.reduce((a, m) => a + 1e7 - m.hp, 0) };
  };
  for (const id of ['fire', 'bolt', 'whirl', 'star', 'wave']) { const r = cast(id, (k) => hand(k, 4)); assert.equal(r.t.k, id); assert.ok(r.dmg > r.p.stats.atk * 0.5, `${id} ${r.dmg}`); assert.equal(r.p.ink.n, INK.max - 1); }
  let good = 0, poor = 0; for (let i = 1; i <= 8; i++) { good += cast('fire', (k) => hand(k, i, 0)).dmg; poor += cast('fire', (k) => hand(k, i, 0.055)).dmg; }
  assert.ok(good > poor * 1.12, `${good} ${poor}`);
  assert.ok(cast('bolt', (k) => hand(k, 4), { n: 5 }).ms.every((m) => m.hp < 1e7), '벼락은 옮겨붙는다');
  const w = cast('moon', (k) => hand(k, 4)); assert.ok(w.p.wardUntil > w.s.w.now && w.p.wardCut > 0.2);
  assert.equal(cast('star', (k) => hand(k, 4), { lv: 10 }).t, undefined, '레벨이 모자란 무늬');
});

test('먹은 줄고 다시 차며, 이어 그리면 어우러진다', () => {
  const s = new Sim(), p = s.join('swordsman', 25, [-30, 120], ALL), m = s.mob('jangseung', -30, 124); m.hp = m.mhp = 1e7;
  const one = (id) => { s.run(1.2); s.send(p, { t: 'tal', a: 'open' }); s.send(p, { t: 'tal', a: 'draw', p: hand(id, 4) }); return s.got(p, 'talis').at(-1); };
  assert.equal(one('whirl').c, undefined); assert.equal(one('fire').c, 'firewind'); assert.equal(one('fire').c, undefined);
  const n = s.got(p, 'talis').length; one('fire'); assert.equal(s.got(p, 'talis').length, n, '먹이 없으면 붓이 들리지 않는다');
  s.run(INK.sec + 1); one('bolt'); assert.equal(s.got(p, 'talis').length, n + 1);
});

test('배우기 전, 결투, 던전 밖 등: 안 되는 때', () => {
  const s = new Sim(), p = s.join('swordsman', 25, [-30, 120]); s.send(p, { t: 'tal', a: 'open' }); assert.equal(p.draw, null);
  p.dos.tal = 1; p.duel = {}; s.send(p, { t: 'tal', a: 'open' }); assert.equal(p.draw, null); p.duel = null;
  s.send(p, { t: 'tal', a: 'draw', p: hand('fire') }); assert.equal(s.got(p, 'talis').length, 0, '붓을 들지 않고는');
  s.send(p, { t: 'tal', a: 'open' }); s.run(DRAW.sec + 2); assert.equal(p.draw, null, '때가 지나면 저절로 닫힌다');
  for (const m of [{}, { a: 'draw' }, { a: 5 }, { a: 'open', p: 1 }]) s.send(p, { t: 'tal', ...m }); assert.deepEqual(s.errors, []);
});

// 손가락으로 따라 그은 획: 느리게 휘어지고, 넓적하거나 길쭉하고, 끝이 조금 모자란다
function finger(id, seed) {
  let s = seed * 7919 % 2147483647; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, a = (v) => (R() - 0.5) * 2 * v, sx = 1 + a(0.12), sy = 1 + a(0.2), rot = a(0.12), W = [1, 2, 3, 4.7].map(() => [a(0.03), R() * 6.3, a(0.03), R() * 6.3]), g = guide(id, 120).slice(0, 118 - Math.floor(R() * 6));
  return packStroke(g.map(([x, y], i) => { let u = (x - 0.5) * sx, v = (y - 0.5) * sy; W.forEach((w, k) => { const f = 6.283 * (k + 1) * i / 119; u += w[0] * Math.sin(f + w[1]); v += w[2] * Math.sin(f + w[3]); }); return [300 + 240 * (u * Math.cos(rot) - v * Math.sin(rot)), 200 + 240 * (u * Math.sin(rot) + v * Math.cos(rot))]; }));
}
test('무늬: 손가락으로 보통 따라 그으면 거의 읽힌다', () => {
  for (const id of PATTERN_IDS) { let ok = 0, spot = 0; for (let i = 1; i <= 60; i++) { const p = finger(id, i); if (readStroke(p)?.id === id) ok++; if (readSpot(p, id)?.id === id) spot++; } assert.ok(ok >= 52 && spot >= 52, `${id} 싸움 ${ok} 자리 ${spot} /60`); }
});

test('들판의 부적 자리: 아직 배우지 않은 무늬도 본보기를 따라 그으면 열린다(레벨 5)', () => {
  for (const q of SECRETS.filter((o) => o.k === 'tal')) {
    const s = new Sim({ empty: true }), p = s.join('swordsman', 5, [q.x + 2, q.z], ALL); s.w.dayBase = s.w.now;
    s.send(p, { t: 'tal', a: 'open' }); assert.equal(s.got(p, 'tal').at(-1).at, q.id); s.send(p, { t: 'tal', a: 'draw', p: finger(q.pat, 3) }); s.run(1); assert.deepEqual(p.dos.s, [q.id], q.id); assert.deepEqual(s.errors, []);
  }
  // 싸움에서는 배운 무늬만 나간다
  const s = new Sim(), p = s.join('swordsman', 5, [-30, 120], ALL); s.send(p, { t: 'tal', a: 'open' }); s.send(p, { t: 'tal', a: 'draw', p: hand('wave', 4) }); assert.equal(s.got(p, 'talis').length, 0);
});

test('들판의 부적 자리: 맞는 무늬를 제대로 그으면 열리고 먹이 줄지 않는다', () => {
  for (const q of SECRETS.filter((o) => o.k === 'tal')) {
    const s = new Sim(), p = s.join('swordsman', 30, [q.x + 2, q.z], ALL); s.w.dayBase = s.w.now; assert.ok(s.w.dayTime() < 0.01);
    s.send(p, { t: 'tal', a: 'open' }); assert.equal(s.got(p, 'tal').at(-1).at, q.id, q.id);
    s.send(p, { t: 'tal', a: 'draw', p: hand(q.pat === 'fire' ? 'moon' : 'fire', 4) }); assert.equal(s.got(p, 'tal').at(-1).s, 'wrong'); assert.ok(p.draw, '다시 그을 수 있다');
    s.send(p, { t: 'tal', a: 'draw', p: hand(q.pat, 4, 0.004) }); s.run(1); assert.deepEqual(p.dos.s, [q.id]); assert.equal(p.ink.n, INK.max);
  }
  const q = SECRET_BY_ID.n1, s = new Sim(), p = s.join('swordsman', 30, [q.x + 2, q.z], ALL); assert.ok(s.w.dayTime() > 0.3);
  s.send(p, { t: 'tal', a: 'open' }); s.send(p, { t: 'tal', a: 'draw', p: hand('moon', 4, 0.004) }); assert.equal(s.got(p, 'tal').at(-1).s, 'night');
});

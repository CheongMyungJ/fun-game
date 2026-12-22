// 싸움: 15·25레벨 기술, 몬스터의 버릇, 맥 끊기와 신명
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../sim.js';
import { MONSTERS, eliteDef } from '../../shared/monsters.js';
import { ST_STUN, ST_STEALTH } from '../../shared/protocol.js';

// 마을에서 떨어진 평평한 들판
const X = -160, Z = 130;
const calm = (m) => { m.atkReady = m.atkReady.map(() => Infinity); return m; };      // 때리지 않는 몬스터
const fin = (s) => assert.deepEqual(s.errors, []);
const windup = (s, m, idx, t) => { m.state = 'chase'; m.target = t.id; m.gcd = 0; m.atkReady = m.atkReady.map((_, i) => (i === idx ? 0 : Infinity)); s.run(3, () => m.state === 'windup' && m.cur.idx === idx); assert.equal(m.state, 'windup', '예고를 시작한다'); };

test('되받아치기: 맞을 공격을 흘리고 되받아친다', () => {
  const s = new Sim(), p = s.join('swordsman', 15, [X, Z]), m = s.mob('boar', X, Z + 1.6);
  m.hp = m.mhp = 1e6;
  windup(s, m, 1, p);
  s.cast(p, 'sw_parry', s.face(p, m));
  const cd = p.cds.sw_parry - s.t, hp = p.hp;
  s.run(1);
  assert.equal(p.hp, hp, '맞지 않는다');
  assert.ok(m.hp < 1e6, '되받아친다');
  assert.ok(s.got(p, 'fx', (o) => o.f === 'parry').length === 1);
  assert.ok(p.cds.sw_parry - s.t < cd * 0.6, '재사용 대기를 돌려받는다');
  assert.equal(p.spirit, 1, '신명이 오른다');
  fin(s);
});

test('춤추는 칼: 맞힐 때마다 한 자루씩, 구르면 남은 칼이 쏟아진다', () => {
  const s = new Sim(), p = s.join('swordsman', 25, [X, Z]), m = calm(s.mob('boar', X, Z + 2));
  m.hp = m.mhp = 1e7;
  s.cast(p, 'sw_swords', s.face(p, m)); s.run(0.8);
  assert.equal(p.orbs.n, 6);
  s.cast(p, 'b0', s.face(p, m)); s.run(0.6);
  assert.equal(p.orbs.n, 5);
  assert.equal(s.got(p, 'hit', (o) => o.k === 'fx_orb').length, 1);
  s.send(p, { t: 'dodge', r: 0 }); s.run(0.6);
  assert.equal(p.orbs, null);
  assert.equal(s.got(p, 'hit', (o) => o.k === 'fx_orb').length, 6);
  fin(s);
});

test('올무: 준비된 뒤 밟으면 터지고, 두 개까지만 놓인다', () => {
  const s = new Sim(), p = s.join('archer', 15, [X, Z]);
  for (const r of [0, 1.5, 3]) { s.cast(p, 'ar_trap', r, 6); s.run(1); s.refill(p); }
  assert.equal(s.w.zones.length, 2);
  const zn = s.w.zones[0], m = calm(s.mob('wolf', zn.x, zn.z));
  m.hp = m.mhp = 1e6;
  s.run(0.2);
  assert.ok(m.stunUntil > s.t && m.st & ST_STUN, '묶인다');
  assert.equal(s.w.zones.length, 1);
  s.run(27);
  assert.equal(s.w.zones.length, 0, '시간이 지나면 사라진다');
  fin(s);
});

test('매: 내가 때린 적을 쫓아 쪼고, 쪼인 적은 더 아프다', () => {
  const s = new Sim(), p = s.join('archer', 25, [X, Z]), m = calm(s.mob('boar', X, Z + 6));
  m.hp = m.mhp = 1e7;
  s.cast(p, 'ar_hawk', 0); s.run(0.7);
  s.cast(p, 'b0', s.face(p, m)); s.run(3);
  assert.ok(s.got(p, 'hit', (o) => o.k === 'fx_peck').length >= 2);
  assert.ok(m.weakUntil > s.t - 1000 && m.weakPct === 0.15);
  s.run(14);
  assert.equal(p.hawk, null);
  fin(s);
});

test('태극 소용돌이: 적을 가운데로 모으고 터진다', () => {
  const s = new Sim(), p = s.join('mage', 15, [X, Z]);
  const mobs = [[5, 8], [-5, 8], [0, 13]].map(([dx, dz]) => { const m = calm(s.mob('boar', X + dx, Z + dz)); m.hp = m.mhp = 1e6; m.stunUntil = s.t + 1e5; return m; });
  s.cast(p, 'mg_well', 0, 8); s.run(4.2);
  for (const m of mobs) assert.ok(Math.hypot(m.x - X, m.z - (Z + 8)) < 2.2, `모였다 ${Math.hypot(m.x - X, m.z - Z - 8).toFixed(1)}`);
  s.run(1);
  assert.ok(s.got(p, 'zoneEnd', (o) => o.b === 1).length === 1);
  fin(s);
});

test('금줄 치기: 피해를 줄이고 탄을 지우고 재사용 대기를 빨리 돌린다', () => {
  const s = new Sim(), p = s.join('mage', 25, [X, Z]);
  s.cast(p, 'mg_ward', 0); s.run(0.6);
  p.cds.mg_fire = s.t + 10000;
  s.run(2);
  assert.ok(Math.abs(p.cds.mg_fire - s.t - 6000) < 300, `두 배로 돈다 ${p.cds.mg_fire - s.t}`);
  assert.ok(p.wardUntil > s.t && p.wardCut === 0.4);
  const fox = s.mob('fox', X, Z + 10); fox.hp = fox.mhp = 1e6;
  windup(s, fox, 0, p);
  const hp = p.hp;
  s.run(2);
  assert.ok(p.hp >= hp, '탄이 지워진다');
  fin(s);
});

test('그림자 분신: 적이 분신을 노리고, 분신은 사라지며 터진다', () => {
  const s = new Sim(), p = s.join('assassin', 15, [X, Z]), m = s.mob('boar', X, Z + 3);
  m.hp = m.mhp = 1e6; s.run(0.6);
  s.cast(p, 'as_decoy', s.face(p, m));
  const d = [...s.w.pawns.values()][0];
  assert.ok(d && m.target === d.id, '분신을 노린다');
  s.run(4);
  assert.ok(d.hp < d.mhp, '분신이 맞는다');
  s.run(1.5);
  assert.equal(s.w.pawns.size, 0);
  assert.ok(m.hp < 1e6, '터진다');
  fin(s);
});

test('숨통 끊기: 쓰러뜨리면 바로 다시 쓸 수 있다', () => {
  const s = new Sim(), p = s.join('assassin', 25, [X, Z]), m = calm(s.mob('boar', X, Z + 8));
  s.send(p, { t: 'cast', k: 'as_exec', x: p.x, z: p.z, r: 0, d: 6.4 });
  s.send(p, { t: 'mv', x: X, z: Z + 6.4, r: 0, m: 1 });
  s.run(0.5);
  assert.ok(m.dead, '쓰러진다');
  assert.ok(p.cds.as_exec <= s.t);
  assert.ok(Math.abs(p.z - (Z + 6.4)) < 0.01, '그만큼 옮겨 갈 수 있다');
  fin(s);
});

test('맥 끊기: 큰 기술을 모으는 정예를 기절시키면 끊기고 신명이 오른다', () => {
  const s = new Sim(), p = s.join('swordsman', 12, [X, Z]), def = eliteDef(MONSTERS.boar, 'fierce'), m = s.mob('boar', X, Z + 3, {}, def);
  m.hp = m.mhp = 1e6;
  const idx = def.attacks.findIndex((a) => a.brk);
  assert.ok(idx >= 0);
  windup(s, m, idx, p);
  s.cast(p, 'sw_roar', s.face(p, m)); s.run(0.5);
  assert.equal(m.cur, null);
  assert.equal(s.got(p, 'cut').length, 1);
  assert.equal(p.spirit, 1);
  assert.ok(m.stunUntil - s.t > 1200);
  fin(s);
});

test('버릇: 멧돼지는 빗나가면 비틀거리고, 석상은 앞을 막고, 먹범은 숨어 다가온다', () => {
  const s = new Sim(), p = s.join('swordsman', 20, [X, Z]);
  const boar = s.mob('boar', X, Z + 5); boar.hp = boar.mhp = 1e6;
  windup(s, boar, 0, p);
  s.put(p, X + 6, Z);
  s.run(1);
  assert.ok(boar.stunUntil > s.t && boar.st & ST_STUN);
  s.w.monsters.get(boar.id).hp = 0; s.w.monsters.delete(boar.id); s.w.grid.remove(boar);

  s.put(p, X, Z);
  const st = calm(s.mob('statue', X, Z + 2)); st.hp = st.mhp = 1e7; st.state = 'chase'; st.target = p.id;
  s.run(0.2);
  s.cast(p, 'b0', s.face(p, st)); s.run(0.6);
  const front = s.got(p, 'hit', (o) => o.g === st.id).at(-1);
  assert.equal(front.b, 2, '앞에서는 막힌다');
  st.state = 'recover'; st.until = s.t + 5000; st.r = 0;      // 등을 보인 틈
  s.cast(p, 'b1', s.face(p, st)); s.run(0.6);
  const back = s.got(p, 'hit', (o) => o.g === st.id).at(-1);
  assert.equal(back.b, 1, '등 뒤');
  assert.ok(back.d > front.d * 2);
  s.w.monsters.delete(st.id); s.w.grid.remove(st);

  const t = calm(s.mob('shadowtiger', X, Z + 11));
  s.run(0.7);
  assert.ok(t.st & ST_STEALTH, '숨는다');
  s.run(3);
  assert.ok(!(t.st & ST_STEALTH), '가까이 오면 드러난다');
  fin(s);
});

test('버릇: 늑대는 함께 덤비고 한꺼번에 둘까지만 때린다. 도깨비는 엽전을 빼앗고 두 배로 돌려준다', () => {
  const s = new Sim(), p = s.join('swordsman', 30, [X, Z]);
  const pack = [0, 1, 2, 3, 4].map((i) => s.mob('wolf', X - 4 + i * 2, Z + 9));
  s.run(1);
  assert.ok(pack.every((m) => m.state !== 'idle'), '모두 덤빈다');
  let most = 0;
  s.run(12, () => { most = Math.max(most, pack.filter((m) => m.state === 'windup' && !MONSTERS.wolf.attacks[m.cur.idx].brk).length); return false; });
  assert.ok(most >= 1 && most <= 2, `한꺼번에 ${most}`);
  for (const m of pack) { s.w.monsters.delete(m.id); s.w.grid.remove(m); }

  p.gold = 1000; p.hp = p.stats.mhp;
  const d = s.mob('dokkaebi', X, Z + 2);
  windup(s, d, 0, p); s.run(1.3);
  const lost = 1000 - p.gold;
  assert.ok(lost > 0, '빼앗긴다');
  d.hp = 1; d.state = 'chase';
  s.refill(p); s.cast(p, 'b0', s.face(p, d)); s.run(0.4);
  assert.ok(d.dead && p.gold >= 1000 - lost + lost * 2);
  fin(s);
});

test('모든 몬스터가 모든 공격을 오류 없이 쓴다', () => {
  for (const def of Object.values(MONSTERS)) {
    if (!def.attacks.length) continue;
    const s = new Sim(), p = s.join('archer', 30, [X, Z]);
    for (let i = 0; i < def.attacks.length; i++) {
      const m = s.mob(def.id, X, Z + Math.min(4, def.attacks[i].trigger)), mate = s.mob(def.id, X + 3, Z + 4);
      calm(mate); m.phase = 9; m.hp = m.mhp = 1e8;
      m.state = 'chase'; m.target = p.id; m.gcd = 0;
      m.cur = null; m.atkReady = def.attacks.map((_, j) => (j === i ? 0 : Infinity));
      if (def.attacks[i].ph === 9) m.phase = 9;
      s.run(4, () => { p.hp = p.stats.mhp; return false; });
      for (const o of [...s.w.monsters.values()]) { s.w.monsters.delete(o.id); s.w.grid.remove(o); }
      s.put(p, X, Z);
    }
    assert.deepEqual(s.errors, [], def.id);
  }
});

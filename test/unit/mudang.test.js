// 무당: 신불과 큰 신, 굿판의 메아리, 짚 인형, 꽂은 기와 금줄 터, 기 거두기, 기 뽑기
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../sim.js';
import { CLASSES, SKILLS, kitOf } from '../../shared/classes.js';
import { resolveAction, buildAction, TRAITS } from '../../shared/growth.js';
import { BIG, LIGHT, FLAGS, GODS, MU_SKILLS, enlarge } from '../../shared/mudang.js';
import { blessing } from '../../server/game/godarts.js';
import { damagePlayer, killPlayer } from '../../server/game/combat.js';

const make = (lv = 40, awk = true) => { const s = new Sim(), p = s.join('mudang', lv, [120, -140], awk ? { awk: { on: 1, best: 0 } } : {}); s.clear(p); return [s, p]; };
const dummy = (s, x, z, id = 'fox') => { const m = s.mob(id, x, z); m.hp = m.mhp = 1e9; m.def = { ...m.def, atk: 0, speed: 0 }; return m; };
const wait = (s, p, k, d, r = 0) => { p.cds = {}; p.mp = p.stats.mmp; s.cast(p, k, r, d); s.run(1.5); };
const lights = (p) => p.gods?.l || [];
const lost = (m, f) => { const h = m.hp; f(); return h - m.hp; };
const back = (s, m, x, z) => { s.put(m, x, z); m.stunUntil = 0; };

test('기술과 비결: 다른 직업처럼 여섯 기술·필살기·둘째 무기를 갖추고, 네 신이 모두 있다', () => {
  const c = CLASSES.mudang;
  assert.equal(c.skills.length, 6); assert.equal(kitOf('mudang', 1).skills.length, 4); assert.equal(kitOf('mudang', 1).weapon, 'flag');
  assert.deepEqual(new Set(c.skills.map((k) => SKILLS[k].god).filter(Boolean)), new Set(Object.keys(GODS)));
  for (const k of [...c.skills, ...kitOf('mudang', 1).skills]) assert.equal(TRAITS[k].length, 2, k);
  for (let i = 0; i < 3; i++) assert.ok(buildAction('mudang', 'b' + i, null) && buildAction('mudang', 'b' + (i + 5), null));
});

test('신불: 다른 신을 부를 때마다 하나씩 켜지고, 같은 신은 다시 켜지지 않으며, 두면 꺼진다', () => {
  const [s, p] = make();
  wait(s, p, 'mu_jang'); assert.deepEqual(lights(p), ['jang']);
  wait(s, p, 'mu_jang'); assert.deepEqual(lights(p), ['jang'], '같은 신');
  wait(s, p, 'mu_dong', 5); assert.deepEqual(lights(p), ['jang', 'dong']);
  assert.ok(s.got(p, 'art', (m) => m.k === 'gods' && m.n === 2).length, '둘레에 알린다');
  s.run(LIGHT.sec + 0.5); assert.deepEqual(lights(p), []); assert.ok(s.got(p, 'art', (m) => m.k === 'gods' && m.n === 0).length);
  wait(s, p, 'mu_doll'); assert.deepEqual(lights(p), [], '신이 아닌 기술');
  assert.deepEqual(s.errors, []);
});

test('큰 신: 불 셋이 모이면 다음 신이 크게 내려와 더 아프게 때리고 불은 모두 꺼진다', () => {
  const [s, p] = make(), foe = dummy(s, 120, -135); p.stats.crit = 0;
  const avg = () => { let n = 0; for (let i = 0; i < 6; i++) { back(s, foe, 120, -136); p.gods = null; n += lost(foe, () => wait(s, p, 'mu_jang')); } return n / 6; };
  const small = avg();
  let big = 0;
  for (let i = 0; i < 6; i++) { back(s, foe, 120, -136); p.gods = { l: ['dong', 'san', 'yong'], until: s.t + 20000 }; s.clear(p); big += lost(foe, () => wait(s, p, 'mu_jang')) / 6; assert.deepEqual(lights(p), []); }
  assert.ok(big > small * 1.35, `${Math.round(small)} → ${Math.round(big)}`);
  const a = resolveAction('mudang', 'mu_jang', 1, 0), b = resolveAction('mudang', 'mu_jang', 1, BIG); assert.equal(b.big, 1); assert.ok(b.hits[0].range > a.hits[0].range);
  assert.equal(resolveAction('mudang', 'mu_san', 1, 1 + BIG).healParty, 9, '비결은 큰 신에도 남는다');
  assert.ok(enlarge(MU_SKILLS.mu_dong).hits.every((h, i) => h.mult > MU_SKILLS.mu_dong.hits[i].mult));
});

test('둘레의 사람에게는 큰 신으로 알려 준다', () => {
  const [s, p] = make(), q = s.join('swordsman', 40, [123, -140]); s.clear(q);
  p.gods = { l: ['dong', 'san', 'yong'], until: s.t + 20000 }; wait(s, p, 'mu_jang');
  assert.equal(s.got(q, 'cast', (m) => m.id === p.id && m.k === 'mu_jang')[0].v, BIG);
});

test('굿판: 안의 우리 편을 북돋우고, 안에서 부른 신은 한 번 더 온다', () => {
  const [s, p] = make(), foe = dummy(s, 120, -135);
  p.stats.crit = 0; const one = lost(foe, () => { wait(s, p, 'mu_jang'); s.run(1); });
  wait(s, p, 'mu_gut'); assert.ok(s.w.zones.some((z) => z.k === 'gut' && z.p === p)); s.run(0.5); assert.ok(p.buffs.some((b) => b.id === 'gut'), '공격력이 오른다');
  back(s, foe, 120, -135); s.clear(p); p.stats.crit = 0; const two = lost(foe, () => { wait(s, p, 'mu_jang'); s.run(1); });
  assert.ok(s.got(p, 'fx', (m) => m.f === 'godecho').length, '메아리'); assert.ok(two > one * 1.2, `${Math.round(one)} → ${Math.round(two)}`);
  wait(s, p, 'mu_gut'); assert.equal(s.w.zones.filter((z) => z.k === 'gut' && z.p === p).length, 1, '굿판은 하나만');
  s.run(13); assert.equal(s.w.zones.filter((z) => z.k === 'gut').length, 0); s.run(2); assert.ok(!p.buffs.some((b) => b.id === 'gut'));
});

test('짚 인형: 아픔을 나눠 맡았다가 둘레에 되갚는다', () => {
  const [s, p] = make(), foe = dummy(s, 122, -140), hit = () => { p.hp = p.stats.mhp; p.iframeUntil = 0; const h = p.hp; damagePlayer(s.w, foe.id, p, 200); return h - p.hp; };
  const bare = hit(); wait(s, p, 'mu_doll'); assert.ok(p.doll); const less = hit();
  assert.ok(less < bare * 0.75 && less > bare * 0.4, `${bare} → ${less}`); assert.ok(p.doll.sum > 0);
  s.run(4.8); back(s, foe, 122, -140); const pay = lost(foe, () => s.run(3)); assert.equal(p.doll, null); assert.ok(pay > 0, '되갚는다'); assert.ok(s.got(p, 'fx', (m) => m.f === 'dollburst').length);
});

test('꽂은 기: 셋까지 서고, 셋이면 사이에 선 적도 때리며, 넷째를 꽂으면 가장 오래된 것이 뽑힌다', () => {
  const [s, p] = make(); p.two = 1; const poles = () => s.w.zones.filter((z) => z.k === 'pole' && z.p === p);
  const mid = dummy(s, 119.5, -132.6), R = (x, z) => [Math.atan2(x - p.x, z - p.z), Math.hypot(x - p.x, z - p.z)];
  const put = (x, z) => { const [r, d] = R(x, z); wait(s, p, 'mb_plant', d, r); };
  put(120, -138.6); put(113, -131); s.run(1); let n = lost(mid, () => s.run(3)); assert.equal(n, 0, '둘일 때 사이는 비어 있다');
  put(125.5, -131.5); assert.equal(poles().length, 3); s.clear(p); n = lost(mid, () => s.run(3)); assert.ok(n > 0, '셋이 서면 사이도 신의 터'); assert.ok(s.got(p, 'fx', (m) => m.f === 'jin').length);
  const first = poles()[0].id; put(118, -139); assert.equal(poles().length, 3); assert.ok(!poles().some((z) => z.id === first));
  assert.ok(new Set(poles().map((z) => z.c)).size === 3, '빛깔이 차례로');
  // 거두기
  s.put(p, 120, -139); wait(s, p, 'mb_reap'); s.run(0.5); assert.equal(poles().length, 0); assert.ok(s.got(p, 'cd', (m) => m.k === 'mb_plant').length >= 1);
  assert.deepEqual(s.errors, []);
});

test('기 뽑기: 다섯 빛깔 가운데 하나, 비결이면 서로 다른 둘. 무엇이 나와도 좋은 일이다', () => {
  const [s, p] = make(); p.two = 1; const art = SKILLS.mb_draw.art;
  for (let i = 0; i < 12; i++) { s.clear(p); wait(s, p, 'mb_draw'); const m = s.got(p, 'art', (o) => o.k === 'draw')[0]; assert.equal(m.n, 1); assert.ok(FLAGS[m.g[0]]); }
  p.sk = { ...p.sk, mb_draw: 5 }; const two = resolveAction('mudang', 'mb_draw', 5, 1); assert.equal(two.art.n, 2);
  const q = s.join('swordsman', 40, [122, -140]), [red, white, yellow, blue, green] = FLAGS, foe = dummy(s, 123, -138);
  p.buffs = []; blessing(s.w, p, red, art); assert.ok(p.buffs.some((b) => b.atk > 0)); assert.ok(!q.buffs.some((b) => b.id === 'flag_red'), '남은 돕지 않는다');
  p.hp = 10; blessing(s.w, p, white, art); assert.ok(p.hp > 10 + p.stats.mhp * 0.1);
  blessing(s.w, p, yellow, art); assert.ok(p.buffs.some((b) => b.def > 0));
  p.cds = { mb_silk: s.t + 8000 }; blessing(s.w, p, blue, art); assert.ok(p.cds.mb_silk <= s.t + 4600);
  foe.weakUntil = 0; blessing(s.w, p, green, art); assert.ok(foe.weakUntil > s.t);
});

test('쓰러지거나 자리를 옮기면 신불과 인형을 거둔다', () => {
  const [s, p] = make(); wait(s, p, 'mu_jang'); wait(s, p, 'mu_doll'); assert.ok(p.gods && p.doll);
  killPlayer(s.w, p, 0);
  assert.ok(p.dead); s.run(0.3); assert.ok(!p.doll, '인형'); assert.deepEqual(s.errors, []);
});

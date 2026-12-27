// 직업 각성: 둘째 무기의 정의, 바꿔 쥐는 규칙, 이어지는 기술, 그림자 겨루기
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../sim.js';
import { CLASS_IDS, CLASSES, SKILLS, kitOf, getAction } from '../../shared/classes.js';
import { AWAKEN, SWAP, SHADOW, cleanAwk } from '../../shared/awaken.js';
import { TRAITS, skillsOf, resolveAction, sanitizeBuild, rankOf } from '../../shared/growth.js';
import { NPC_BY_ID, ALTAR } from '../../shared/world.js';
import { MONSTERS } from '../../shared/monsters.js';

const AT = [-160, 130];
const on = { awk: { on: 1, best: 0 } };
// 허수아비처럼 맞기만 하는 표적
const dummy = (s, x, z) => { const m = s.mob('boar', x, z, {}, { ...MONSTERS.boar, hp: 1e7, atk: 1, attacks: [], aggro: 0, speed: 0 }); return m; };
const no = (s, p) => s.got(p, 'castNo').at(-1)?.why;

test('정의: 직업마다 둘째 무기 한 벌', () => {
  for (const c of CLASS_IDS) {
    const a = kitOf(c, 0), b = kitOf(c, 1);
    assert.equal(a, CLASSES[c]); assert.notEqual(b.weapon, a.weapon); assert.equal(b.id, c);
    assert.equal(b.skills.length, 4); assert.ok(SKILLS[b.ult].ult);
    assert.equal(skillsOf(c).length, 12);
    for (const k of [...b.skills, b.ult]) { const d = getAction(c, k); assert.equal(d.two, 1, k); assert.ok(d.desc && d.anim && d.fx && d.lv >= 20, k); if (!d.ult) assert.equal(TRAITS[k].length, 2, k); }
    for (const [i, k] of AWAKEN[c].swap.entries()) { const d = getAction(c, k); assert.equal(d.swap, i); assert.equal(d.cdk, 'swap'); }
    b.basic.forEach((x, i) => { const d = getAction(c, 'b' + (5 + i)); assert.equal(d.step, i); assert.equal(d.two, 1); assert.equal(d.anim, x.anim); });
    // 비결을 고르면 무엇이든 달라진다
    for (const k of b.skills) for (const v of [1, 2]) assert.notDeepEqual(JSON.stringify({ ...resolveAction(c, k, 3, v) }), JSON.stringify({ ...resolveAction(c, k, 3, 0) }), k + v);
    // 판정은 모두 동작이 끝나기 전에 나온다
    for (const k of [...b.skills, b.ult, ...AWAKEN[c].swap]) for (const v of [0, 1, 2]) { const d = resolveAction(c, k, 5, v); for (const h of d.hits) assert.ok(h.t <= d.dur, k); assert.ok(d.cancel <= d.dur, k); }
  }
  assert.equal(new Set(CLASS_IDS.map((c) => AWAKEN[c].weapon)).size, CLASS_IDS.length);
  assert.deepEqual(cleanAwk({ on: 'x', best: 33.27 }), { on: 1, best: 33.3 });
  assert.deepEqual(cleanAwk(null), { on: 0, best: 0 });
});

test('바꿔 쥐기: 각성해야 하고, 든 무기의 기술만 나간다', () => {
  const s = new Sim(), p = s.join('swordsman', 25, AT);
  s.cast(p, 'sg_on'); assert.equal(no(s, p), 'two', '각성하기 전'); assert.equal(p.two, 0);
  p.awk.on = 1;
  s.cast(p, 'sg_moon'); assert.equal(no(s, p), 'two', '첫 무기를 들고 둘째 무기의 기술'); s.clear(p);
  s.cast(p, 'sg_off'); assert.equal(no(s, p), 'two', '이미 첫 무기'); s.clear(p);
  s.cast(p, 'sg_on'); assert.equal(p.two, 1); assert.ok(!no(s, p));
  assert.ok(s.got(p, 'cd', (m) => m.k === 'swap').length, '두 동작이 재사용 대기를 함께 쓴다');
  s.run(0.7);
  s.cast(p, 'b0'); assert.equal(no(s, p), 'two', '첫 무기의 기본 공격'); s.clear(p);
  s.cast(p, 'sw_dash'); assert.equal(no(s, p), 'two'); s.clear(p);
  s.cast(p, 'b5'); assert.ok(!no(s, p)); s.run(0.8);
  s.cast(p, 'sg_off'); assert.equal(no(s, p), 'cd'); s.clear(p);
  s.run(SWAP.cd); s.cast(p, 'sg_off'); assert.equal(p.two, 0);
  assert.equal(s.w.entityMsg(p).w, undefined);
  assert.deepEqual(s.errors, []);
});

test('바꿔 쥐기는 하던 동작을 끊고, 잠깐 기술이 세진다', () => {
  const s = new Sim(), p = s.join('swordsman', 25, AT, on), m = dummy(s, AT[0], AT[1] + 2.5);
  s.cast(p, 'sw_tiger', 0); s.run(0.05);
  s.cast(p, 'sg_on', 0); assert.ok(no(s, p)); assert.equal(p.two, 0, '막 시작한 동작은 못 끊는다');
  s.run(0.15); s.clear(p);
  s.cast(p, 'sg_on', 0); assert.equal(p.two, 1);
  // 이음: 바꾼 뒤 3초 동안 기술 피해가 는다
  const avg = (flow) => { let n = 0; for (let i = 0; i < 40; i++) { s.run(1); s.refill(p); p.flowUntil = flow ? s.t + 3000 : 0; const h = m.hp; s.cast(p, 'sg_split', 0); s.run(1); n += h - m.hp; } return n / 40; };
  const a = avg(false), b = avg(true);
  assert.ok(b / a > 1.1 && b / a < 1.32, `${a} → ${b}`);
  assert.deepEqual(s.errors, []);
});

test('벼르기: 때린 만큼 모았다가 터진다', () => {
  const s = new Sim(), p = s.join('swordsman', 26, AT, on), m = dummy(s, AT[0], AT[1] + 2.5);
  p.two = 1;
  s.cast(p, 'sg_store', 0); assert.ok(p.store); assert.ok(p.buffs.some((b) => b.id === 'store'));
  s.run(1); for (let i = 0; i < 5; i++) { s.refill(p); s.cast(p, 'b5', 0); s.run(0.8); }
  assert.ok(p.store.sum > 0);
  s.run(2.5); assert.equal(p.store, null);
  assert.ok(s.got(p, 'hit', (h) => h.k === 'fx_store' && h.g === m.id).length, '둘레에 터졌다');
});

test('저승 사슬: 하나를 때리면 엮인 적이 함께 아파한다', () => {
  const s = new Sim(), p = s.join('assassin', 26, AT, on);
  const near = dummy(s, AT[0], AT[1] + 2), far = dummy(s, AT[0] + 7, AT[1]), out = dummy(s, AT[0] + 14, AT[1]);
  p.two = 1;
  s.cast(p, 'ac_bind', 0); s.run(0.8);
  assert.ok(near.link && near.link === far.link); assert.ok(!out.link);
  const a = far.hp, c = out.hp; s.cast(p, 'b5', 0); s.run(0.6);
  assert.ok(far.hp < a, '멀리 있는 적도 맞았다'); assert.equal(out.hp, c);
  s.run(7.5); s.refill(p); const b = far.hp; s.cast(p, 'b5', 0); s.run(0.6);
  assert.equal(far.hp, b, '풀린 뒤에는 나누지 않는다');
});

test('돌개바람은 흘러가고, 꽃보라는 따라다니며 돌보고, 꽂힌 창은 남는다', () => {
  const s = new Sim(), p = s.join('mage', 26, AT, on), far = dummy(s, AT[0], AT[1] + 12);
  p.two = 1;
  s.cast(p, 'mf_twister', 0); s.run(0.4);
  assert.equal(s.w.zones.length, 1); const z = s.w.zones[0], z0 = z.z; s.run(1); assert.ok(z.z > z0 + 4);
  s.run(2.6); assert.ok(far.hp < 1e7, '멀리까지 가서 때린다'); assert.equal(s.w.zones.length, 0);
  p.hp = p.stats.mhp * 0.4; const h = p.hp, m = dummy(s, AT[0] + 3, AT[1]);
  s.cast(p, 'mf_petal', 0); s.run(0.6); s.put(p, AT[0] + 1, AT[1]); s.run(3);
  assert.equal(s.w.zones[0].x, p.x); assert.ok(p.hp > h + p.stats.mhp * 0.03); assert.ok(m.hp < 1e7);
  const q = s.join('archer', 26, [AT[0] + 30, AT[1]], on), t = dummy(s, AT[0] + 30, AT[1] + 8);
  q.two = 1;
  s.cast(q, 'ap_throw', 0, 8); s.run(1.2); const t0 = t.hp; s.run(2); assert.ok(t.hp < t0, '꽂힌 뒤에도 때린다');
  assert.ok(t.slowUntil > s.t);
  assert.deepEqual(s.errors, []);
});

test('학춤: 가까운 파티원도 세진다', () => {
  const s = new Sim(), p = s.join('mage', 25, AT, on), q = s.join('archer', 25, [AT[0] + 3, AT[1]]), far = s.join('archer', 25, [AT[0] + 60, AT[1]]);
  s.send(p, { t: 'partyReq', id: q.id }); s.send(q, { t: 'partyAns', ok: true }); s.run(0.2);
  p.two = 1; s.cast(p, 'mf_crane', 0);
  const has = (o) => o.buffs.some((b) => b.id === 'crane');
  assert.ok(has(p)); assert.equal(has(q), !!p.party && p.party === q.party); assert.ok(!has(far));
});

test('단련: 각성해야 둘째 무기 기술에 점수를 쓴다', () => {
  const s = new Sim(), p = s.join('mage', 24, AT);
  s.send(p, { t: 'skUp', id: 'mf_gust' }); assert.equal(rankOf(p.sk, 'mf_gust'), 1);
  p.awk.on = 1;
  s.send(p, { t: 'skUp', id: 'mf_gust' }); assert.equal(rankOf(p.sk, 'mf_gust'), 2);
  s.send(p, { t: 'skUp', id: 'mf_petal' }); assert.equal(rankOf(p.sk, 'mf_petal'), 1, '26레벨 기술');
  assert.equal(rankOf(sanitizeBuild(p.sk, 'mage', 24), 'mf_gust'), 2, '저장했다가 불러와도 남는다');
});

const npc = NPC_BY_ID[SHADOW.npc];
const quest = { q: { active: { k3: [0] }, done: ['k1', 'k2'], rep: {} } };
test('그림자 겨루기: 임무를 받아야 들어가고, 이기면 둘째 무기를 얻는다', () => {
  for (const c of CLASS_IDS) {
    const s = new Sim(), other = s.join(c, 21, [npc.x + 2, npc.z]);
    s.send(other, { t: 'awkGo' }); assert.equal(other.run, null, '임무 없이는 못 들어간다');
    const p = s.join(c, 21, [npc.x + 1, npc.z], quest);
    s.send(p, { t: 'awkGo' }); assert.ok(p.run?.awk); assert.ok(Math.hypot(p.x - ALTAR.x, p.z - ALTAR.z) < 12);
    s.run(SHADOW.ready + 0.2);
    const m = p.run.boss; assert.equal(m.type, 'shade_' + c); assert.ok(m.mhp > p.stats.atk * 100);
    assert.equal(s.got(other, 'spawn', (x) => x.e.id === m.id).length, 0, '남에게는 보이지 않는다');
    // 가만히 있으면 맞기는 해도 금방 죽지는 않는다
    const h = p.hp; s.run(6); assert.ok(p.hp < h && !p.dead, `${c} ${Math.round(p.hp)}/${Math.round(h)}`);
    assert.ok(!p.mem.two);
    p.hp = p.stats.mhp; m.hp = m.mhp * 0.53; s.put(m, p.x, p.z + 1.5); const hold = () => { m.cur = null; m.forced = -1; m.state = 'recover'; m.until = s.t + 5000; }; hold();
    s.run(1, () => { hold(); p.actReadyAt = 0; s.cast(p, 'b0', s.face(p, m)); return p.mem.two; });
    assert.ok(p.mem.two, '절반쯤에서 무기를 빼앗는다'); assert.ok(s.got(p, 'awk', (x) => x.s === 'seize').length);
    p.actReadyAt = 0; s.cast(p, AWAKEN[c].swap[1], s.face(p, m)); assert.equal(p.two, 1);
    m.hp = 1; s.run(3, () => { hold(); s.put(m, p.x, p.z + 2); p.actReadyAt = 0; s.cast(p, 'b5', s.face(p, m)); return m.dead; });
    assert.ok(m.dead); assert.equal(p.q.active.k3[0], 1); assert.ok(p.awk.best > 0);
    s.run(4); assert.equal(p.run, null); assert.equal(p.two, 0, '아직 보상을 받지 않았다'); assert.equal(s.w.runs.size, 0);
    assert.equal(s.got(p, 'awk', (x) => x.s === 'end').at(-1).why, 'win');
    s.send(p, { t: 'qTurnIn', id: 'k3' }); assert.equal(p.awk.on, 1); assert.ok(p.q.done.includes('k3'));
    s.w.savePlayer(p); const d = s.saved.get(p.charId).data; assert.equal((typeof d === 'string' ? JSON.parse(d) : d).awk.on, 1, '저장된다');
    assert.deepEqual(s.errors, []);
  }
});

test('그림자 겨루기: 지거나 나가거나 끊기면 제자리로 돌아온다', () => {
  const s = new Sim(), p = s.join('archer', 22, [npc.x + 1, npc.z], quest);
  s.send(p, { t: 'awkGo' }); s.run(4); p.hp = 1; s.run(20, () => p.dead); assert.ok(p.dead);
  s.run(3); assert.equal(p.run, null); assert.ok(!p.dead); assert.ok(Math.hypot(p.x - npc.x, p.z - npc.z) < 3); assert.equal(p.q.active.k3[0], 0);
  s.t += 5000; s.send(p, { t: 'awkGo' }); assert.ok(p.run); s.send(p, { t: 'trialLeave' }); assert.equal(p.run, null);
  s.t += 5000; s.send(p, { t: 'awkGo' }); assert.ok(p.run); s.run(4); s.w.removePlayer(p);
  assert.equal(s.w.runs.size, 0); assert.equal(s.w.runByChar.size, 0);
  assert.deepEqual(s.errors, []);
});

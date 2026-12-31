// 둔갑: 바꾸고 풀기, 짐승마다 다른 길, 요괴와 마을 사람의 반응, 숨은 자리
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../sim.js';
import { FORMS, FORM_IDS, FORM, LEAP, SECRETS, SECRET_BY_ID, PERKS, SHELLS, STONES, DRAFTS, cleanDos, formCan, secretsOf, standable } from '../../shared/forms.js';
import { QUESTS } from '../../shared/quests.js';
import { NPC_BY_ID, groundHeight, landNo, terrainHeight, walkable, inTown } from '../../shared/world.js';
import { insideSolid } from '../../shared/collision.js';
import { dungeonAt } from '../../shared/dungeons.js';
import { getAction, kitOf } from '../../shared/classes.js';

const ALL = { dos: { f: FORM_IDS, s: [], tal: 1 } };
const walk = (s, p, x, z, v, y) => { const d = Math.hypot(x - p.x, z - p.z), n = Math.ceil(d / (v / 10)), x0 = p.x, z0 = p.z; for (let i = 1; i <= n; i++) { s.send(p, { t: 'mv', x: x0 + ((x - x0) * i) / n, z: z0 + ((z - z0) * i) / n, r: 0, m: 1, y: typeof y === 'function' ? y(i / n) : y }); s.run(0.1); } };
const at = (p, x, z, d = 0.7) => Math.hypot(p.x - x, p.z - z) < d;

test('숨은 자리: 서른 곳이 저마다 제 짐승에게만 열린다', () => {
  assert.equal(SECRETS.length, 30); assert.equal(new Set(SECRETS.map((s) => s.name)).size, 30);
  for (const s of SECRETS) {
    const land = landNo(s.z), f = { rock: 'beom', sky: 'du', deep: 'su', den: 'yeo', tal: null }[s.k];
    assert.ok(!dungeonAt(s.x, s.z) && !inTown(s.x, s.z), s.id);
    if (f) assert.ok(formCan(f, land, s.x, s.z), `${s.id} ${f}`); else assert.ok(standable(s.x, s.z), s.id);
    if (s.k === 'deep') assert.ok(!walkable(s.x, s.z) && terrainHeight(s.x, s.z) < -3.5, s.id);
    if (s.k === 'den') assert.ok(standable(s.x, s.z), s.id);
  }
  for (const s of STONES) {
    const g = groundHeight(s.x, s.z), low = [];
    for (let a = 0; a < 6.28; a += 0.3) low.push(Math.max(-0.4, terrainHeight(s.x + Math.sin(a) * (s.r + 1.6), s.z + Math.cos(a) * (s.r + 1.6))));
    assert.equal(g, s.y);
    const rise = s.y - Math.max(...low), least = s.y - Math.min(...low);
    if (s.sky) assert.ok(rise > LEAP.up + 3, `${s.id} 뛰어서 닿으면 안 된다 ${rise}`);
    else assert.ok(rise > 3 && rise < LEAP.up - 0.4, `${s.id} 뛰어오를 만하다 ${rise.toFixed(1)} ${least.toFixed(1)}`);
    assert.ok(!insideSolid(s.x, s.z, 1), s.id);
  }
  for (const d of DRAFTS) assert.ok(d.top > groundHeight(d.x, d.z) + 12);
  for (const s of SHELLS) assert.ok(terrainHeight(s.x, s.z) < -2.2);
  assert.deepEqual(PERKS.map((p) => p.n), [...PERKS.map((p) => p.n)].sort((a, b) => a - b)); assert.equal(PERKS.at(-1).n, 30);
});

test('저장: 모르는 이름과 이상한 값은 버린다', () => {
  assert.deepEqual(cleanDos({ f: ['beom', 'beom', 'gom', 3, '__proto__'], s: ['r1', 'zz', 'constructor'], tal: 5, day: 'x', dig: 9 }), { f: ['beom'], s: ['r1'], tal: 1, day: '', dig: 0 });
  assert.deepEqual(cleanDos(null), { f: [], s: [], tal: 0, day: '', dig: 0 });
});

test('배우지 않은 둔갑은 할 수 없고, 배우면 둘레에 알린다', () => {
  const s = new Sim(), p = s.join('swordsman', 20, [-30, 120]), q = s.join('mage', 20, [-28, 121]);
  s.send(p, { t: 'form', f: 'beom' }); assert.equal(p.form, '');
  p.dos.f = [...FORM_IDS]; s.run(0.3); s.clear(q);
  s.send(p, { t: 'form', f: 'beom' }); assert.equal(p.form, 'beom');
  assert.deepEqual(s.got(q, 'form').at(-1), { t: 'form', id: p.id, f: 'beom' });
  s.send(p, { t: 'form', f: 'yeo' }); assert.equal(p.form, 'beom', '바로 또 바꿀 수는 없다');
  s.run(1.4); s.send(p, { t: 'form', f: 'yeo' }); assert.equal(p.form, 'yeo');
  s.send(p, { t: 'form', f: '' }); assert.equal(p.form, '');
  for (const f of ['constructor', 5, null, 'x'.repeat(50)]) s.send(p, { t: 'form', f });
  assert.equal(p.form, ''); assert.deepEqual(s.errors, []);
});

test('범: 선바위로 뛰어오르고, 사람은 오르지 못하는 숨은 자리를 찾는다', () => {
  const s = new Sim(), b = STONES[0], p = s.join('swordsman', 20, [b.x + b.r + 2.4, b.z], ALL);
  s.send(p, { t: 'fact', a: 'find', id: 'r1' }); assert.equal(p.dos.s.length, 0);
  s.send(p, { t: 'form', f: 'beom' }); s.run(0.2);
  const sta = p.sta;
  s.send(p, { t: 'fact', a: 'leap', x: b.x, z: b.z }); assert.ok(p.sta < sta - 15);
  walk(s, p, b.x, b.z, 11); assert.ok(at(p, b.x, b.z), `${p.x} ${p.z}`);
  const gold = p.gold; s.send(p, { t: 'fact', a: 'find', id: 'r1' });
  assert.deepEqual(p.dos.s, ['r1']); assert.ok(p.gold > gold); assert.equal(s.got(p, 'secret').length, 1);
  s.send(p, { t: 'fact', a: 'find', id: 'r1' }); assert.equal(p.dos.s.length, 1, '한 번만');
  s.run(2); s.send(p, { t: 'fact', a: 'leap', x: b.x + 40, z: b.z }); assert.ok(p.leapUntil < s.w.now, '너무 먼 곳으로는 뛸 수 없다');
});

test('범: 발톱으로 싸우고, 한참 약한 놈은 달아나고, 사람의 기술은 쓰지 않는다', () => {
  assert.equal(kitOf('beom', 0).skills.length, 3); assert.ok(getAction('beom', 'b2') && getAction('beom', 'fm_roar'));
  const s = new Sim(), p = s.join('mage', 12, [-30, 120], ALL);
  s.send(p, { t: 'form', f: 'beom' });
  const m = s.mob('boar', -30, 122.4), hp = m.hp; s.run(0.1);
  s.cast(p, 'b0', s.face(p, m)); s.run(0.4); assert.ok(m.hp < hp, '할퀴기');
  assert.equal(p.form, 'beom', '싸워도 둔갑은 풀리지 않는다');
  s.cast(p, 'm1', 0); assert.ok(s.got(p, 'castNo').length, '도사의 기술은 나가지 않는다');
  const t = new Sim(), q = t.join('swordsman', 20, [-30, 120], ALL); t.send(q, { t: 'form', f: 'beom' });
  const weak = t.mob('imp', -30, 126), d0 = Math.hypot(weak.x - q.x, weak.z - q.z); t.run(3);
  assert.equal(weak.state, 'idle'); assert.ok(Math.hypot(weak.x - q.x, weak.z - q.z) > d0 + 2, '달아난다');
  t.send(q, { t: 'form', f: '' }); t.put(weak, -30, 123); t.run(3); assert.notEqual(weak.state, 'idle', '사람이면 덤빈다');
});

test('여우: 요괴가 알아보지 못하고, 홀리면 넋을 잃는다. 냄새를 따라가면 무언가 묻혀 있다', () => {
  const s = new Sim(), p = s.join('assassin', 20, [-30, 120], ALL);
  s.send(p, { t: 'form', f: 'yeo' });
  const m = s.mob('wolf', -30, 122.5, {}); s.run(4); assert.equal(m.state, 'idle', '곁에 있어도 모른다');
  s.send(p, { t: 'fact', a: 'charm' }); assert.equal(p.form, ''); assert.ok(m.stunUntil > s.w.now + 1000); assert.ok(p.buffs.some((b) => b.id === 'charm' && b.atk > 0));
  const t = new Sim(), q = t.join('assassin', 20, [-60, 130], ALL); t.send(q, { t: 'form', f: 'yeo' });
  t.send(q, { t: 'fact', a: 'dig' }); assert.equal(q.dos.dig, 0);
  t.send(q, { t: 'fact', a: 'sniff' }); const c = t.got(q, 'scent').at(-1); assert.ok(c, '냄새');
  t.put(q, c.x, c.z); const gold = q.gold; t.send(q, { t: 'fact', a: 'dig' }); assert.equal(q.dos.dig, 1); assert.ok(q.gold > gold);
  q.dos.dig = FORM.sniff.day; t.run(6); t.clear(q); t.send(q, { t: 'fact', a: 'sniff' }); assert.equal(t.got(q, 'scent').length, 0, '하루에 정해진 만큼');
});

test('두루미: 물 위로 날고, 높이 뜨면 닿지 못하고, 물 위에서 풀리면 뭍으로 돌아온다', () => {
  const s = new Sim(), p = s.join('archer', 20, [60, 90], ALL), from = [p.x, p.z];
  assert.ok(standable(60, 90));
  s.send(p, { t: 'form', f: 'du' });
  s.send(p, { t: 'mv', x: 95, z: 55, r: 0, m: 1, y: 12 }); assert.ok(at(p, ...from), '한 번에 건너뛸 수 없다');
  const sta = p.sta; s.send(p, { t: 'fact', a: 'flap' }); assert.ok(p.sta < sta);
  walk(s, p, 80, 72, 10, (k) => 4 + k * 8); assert.ok(at(p, 80, 72), `${p.x} ${p.z}`); assert.ok(p.y > 10 && p.away);
  const st = p.sta; s.run(1.5); assert.ok(p.sta <= st + 0.01, '떠 있는 동안 기력이 차지 않는다');
  s.send(p, { t: 'mv', x: 80, z: 72, r: 0, m: 0, y: 1e9 }); assert.ok(p.y < 200); s.send(p, { t: 'mv', x: 80, z: 72, r: 0, m: 0, y: 9 });
  s.send(p, { t: 'form', f: '' }); assert.ok(standable(p.x, p.z), '물에 빠지지 않는다');
  // 높은 바위
  const b = SECRET_BY_ID.s1; s.run(1.5); s.put(p, b.x, b.z + 2); p.dos.f = [...FORM_IDS]; s.send(p, { t: 'form', f: 'du' });
  s.send(p, { t: 'mv', x: b.x, z: b.z, r: 0, m: 0, y: b.y + 6 }); s.send(p, { t: 'fact', a: 'find', id: 's1' }); assert.equal(p.dos.s.length, 0, '떠서는 못 찾는다');
  s.send(p, { t: 'mv', x: b.x, z: b.z, r: 0, m: 0 }); s.send(p, { t: 'fact', a: 'find', id: 's1' }); assert.deepEqual(p.dos.s, ['s1']);
});

test('수달: 깊은 물에서 조개를 줍고 바닥의 것을 찾는다. 조개는 수달에게만 보인다', () => {
  const s = new Sim(), d = SECRET_BY_ID.d1, p = s.join('mage', 20, [60, 90], ALL), q = s.join('mage', 20, [62, 92]);
  s.run(0.5); const shells = (o) => [...o.known].filter((id) => s.w.nodes.get(id)?.type === 'shell').length;
  assert.equal(shells(p), 0);
  s.send(p, { t: 'mv', x: 95, z: 74, r: 0, m: 1 }); assert.ok(at(p, 60, 90));
  s.send(p, { t: 'form', f: 'su' }); s.run(0.5); assert.ok(shells(p) > 0); assert.equal(shells(q), 0);
  walk(s, p, d.x, d.z, 8, -3.5); assert.ok(at(p, d.x, d.z), `${p.x} ${p.z}`); assert.ok(p.y < -3);
  s.send(p, { t: 'fact', a: 'find', id: 'd1' }); assert.deepEqual(p.dos.s, ['d1']);
  const n = [...s.w.nodes.values()].find((o) => o.type === 'shell' && Math.hypot(o.x - 108, o.z - 58) < 1); walk(s, p, n.x, n.z, 8, -3.5);
  s.send(q, { t: 'fact', a: 'pick', id: n.id }); assert.equal(n.up, 1);
  s.send(p, { t: 'fact', a: 'pick', id: n.id }); assert.equal(n.up, 0); assert.ok(p.inv.some((i) => i?.id === 'clam'));
  s.w.savePlayer(p); const sv = JSON.parse(s.saved.get(p.charId).data); assert.ok(walkable(sv.x, sv.z), '물속에서 나가도 뭍에 저장된다'); assert.deepEqual(sv.dos.s, ['d1']);
});

test('맞으면 풀린다(범은 버틴다). 다른 공간으로 가거나 쓰러져도 풀린다', () => {
  for (const f of FORM_IDS) {
    const s = new Sim(), p = s.join('swordsman', 20, [-30, 120], ALL); s.send(p, { t: 'form', f });
    const m = s.mob('wolf', -30, 121.2); s.w.monsters.get(m.id).target = p.id; m.state = 'chase'; m.dmgBy.set(p.id, 1); m.atkReady.fill(0);
    s.run(6, () => p.hp < p.stats.mhp); assert.ok(p.hp < p.stats.mhp, f + ' 맞았다');
    assert.equal(p.form, f === 'beom' ? 'beom' : '', f);
  }
  const s = new Sim(), p = s.join('swordsman', 20, [-30, 120], ALL); s.send(p, { t: 'form', f: 'beom' }); s.send(p, { t: 'form', f: 'beom' });
  const m = s.mob('wolf', -30, 121.2); m.target = p.id; m.state = 'chase'; m.dmgBy.set(p.id, 1); s.run(8, () => { p.hp = Math.min(p.hp, 1); return p.dead; }); assert.ok(p.dead); assert.equal(p.form, '');
  const t = new Sim(), q = t.join('swordsman', 20, [-30, 120], ALL); t.send(q, { t: 'form', f: 'yeo' }); t.w.teleport(q, 0, -860); assert.equal(q.form, '', '다른 땅');
});

test('임무: 할미의 이야기를 차례로 하면 넷을 모두 얻는다', () => {
  const all = QUESTS.filter((q) => q.giver === 'granny_beomgol'), z = all.filter((q) => !q.id.startsWith('yo')); assert.equal(z.length, 10);
  assert.deepEqual(all.filter((q) => q.id.startsWith('yo')).map((q) => q.prereq), ['z2', 'yo1', 'yo2'], '길들이기는 부적을 배운 뒤 갈라지는 다른 줄기');
  assert.deepEqual(z.map((q) => q.reward.form).filter(Boolean), FORM_IDS); assert.equal(z[0].reward.tal, 1);
  z.forEach((q, i) => { assert.equal(q.prereq, i ? z[i - 1].id : null); if (i) assert.ok(q.lv >= z[i - 1].lv); if (q.reward.form) assert.equal(q.lv, FORMS[q.reward.form].lv); });
  for (const q of z) for (const o of q.obj) if (o.type === 'mark') assert.ok(secretsOf(o.k).filter((s) => landNo(s.z) === 0).length >= o.n, q.id);
  const s = new Sim(), n = NPC_BY_ID.granny_beomgol, p = s.join('swordsman', 20, [n.x + 1, n.z + 1]);
  const go = (id, fn) => { s.send(p, { t: 'qAccept', id }); assert.ok(p.q.active[id], id); fn?.(); s.put(p, n.x + 1, n.z + 1); s.send(p, { t: 'qTurnIn', id }); assert.ok(p.q.done.includes(id), `${id} ${p.q.active[id]}`); };
  go('z1', () => { p.q.active.z1[0] = 2; }); assert.equal(p.dos.tal, 1);
  go('z2', () => { p.q.active.z2 = [2, 1]; });
  go('z3', () => { p.q.active.z3 = [3]; }); assert.deepEqual(p.dos.f, ['beom']);
  p.dos.s.push('r1');      // 받기 전에 이미 찾았어도 막히지 않는다
  s.send(p, { t: 'qAccept', id: 'z4' }); assert.equal(p.q.active.z4[1], 1);
  s.run(1.3); s.put(p, 0, 229); s.send(p, { t: 'form', f: 'beom' }); s.run(1.2); assert.ok(p.q.active.z4[0] >= 1, '촌장이 놀랐다');
});

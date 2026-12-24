// 낚시: 무는 때, 크기, 줄다리기(양쪽이 같은 셈), 도감. 채집: 박자
import test from 'node:test';
import assert from 'node:assert/strict';
import { FISH, FISH_IDS, FISH_RANK, FISH_AT, BIG, PULL, cleanBook, fishPool, newPull, pulling, rodOf, rollFish, stepPull } from '../../shared/fishing.js';
import { BEAT, RARE_FIND, beatsFor, judge } from '../../shared/gathering.js';
import { ITEMS } from '../../shared/items.js';
import { NODE_TYPES, NPC_BY_ID, fishingSpotAt, generateNodes, walkable } from '../../shared/world.js';
import { DEED_BY_ID } from '../../shared/deeds.js';
import { Sim } from '../sim.js';

test('물고기마다 크기와 힘과 사는 물이 있고 도감 업적의 수가 맞는다', () => {
  for (const id of FISH_IDS) {
    assert.equal(ITEMS[id]?.type, 'fish', id);
    assert.ok(FISH[id].cm[0] < FISH[id].cm[1] && FISH[id].pow > 0 && FISH[id].pow <= 1 && FISH_AT[id].length, id);
  }
  for (const [id, def] of Object.entries(ITEMS)) if (def.type === 'fish') assert.ok(FISH[id], id + ' 의 크기가 없다');
  assert.equal(DEED_BY_ID.fishKind2.n, FISH_IDS.length);
});

test('전설은 정해진 때에만 물고, 떡밥과 레벨이 귀한 물고기를 부른다', () => {
  const at = (spot, day, w, lv = 1, bait = false) => fishPool(spot, lv, bait, { day, w }).map((e) => e[0]);
  assert.ok(!at('lake', 0.5, 'clear').includes('old_catfish') && at('lake', 0.9, 'clear').includes('old_catfish'));
  assert.ok(!at('river', 0.5, 'clear').includes('mist_mandarin') && at('river', 0.5, 'fog').includes('mist_mandarin'));
  assert.ok(at('marsh', 0.5, 'rain').includes('marsh_king') && !at('sea', 0.9, 'clear').includes('sailfish') && at('sea', 0.5, 'clear').includes('sailfish'));
  for (const spot of ['lake', 'river', 'marsh', 'sea', 'ice', 'cold']) for (const day of [0, 0.3, 0.5, 0.9]) for (const w of ['clear', 'rain', 'snow', 'fog']) assert.ok(at(spot, day, w).length >= 3, spot);
  const rate = (lv, bait, sky) => { const p = fishPool('lake', lv, bait, sky), all = p.reduce((a, e) => a + e[1], 0); return p.filter((e) => e[2] === 2).reduce((a, e) => a + e[1], 0) / all; };
  const night = { day: 0.95, w: 'clear' };
  assert.ok(rate(1, false, night) < 0.03 && rate(10, true, night) > rate(1, false, night) * 3 && rate(20, true, night) < 0.16, String(rate(20, true, night)));
  let big = 0;
  for (let i = 0; i < 4000; i++) { const f = rollFish('sea', 5, true, { day: 0.5, w: 'clear' }), [lo, hi] = FISH[f.id].cm; assert.ok(f.cm >= lo && f.cm <= hi && f.pow > 0 && f.pow <= 1); if (f.q >= BIG) big++; }
  assert.ok(big > 250 && big < 700, `월척 ${big}`);
});

// 사람 흉내: lag 걸음 늦게 알아챈다
function fight(style, o, lag) {
  const f = newPull(o), seen = [];
  while (!f.end) {
    seen.push([pulling(f), f.dir, f.ten]);
    const [run, dir, ten] = seen[Math.max(0, seen.length - 1 - lag)];
    f.hold = style === 'hold' ? 1 : style === 'none' ? 0 : ten < 0.62 ? 1 : 0;
    f.tilt = style === 'lean' && run ? -dir : 0;
    stepPull(f);
  }
  return f;
}
test('줄다리기: 잔챙이는 당기기만 해도 되고, 큰 물고기는 늦췄다 당겨야 하며, 놓아두면 달아난다', () => {
  const run = (style, pow, lag, extra = {}) => { let win = 0, sec = 0; for (let s = 1; s <= 120; s++) { const f = fight(style, { seed: s * 7919, pow, lv: 5, ...extra }, lag); if (f.end === 'land') { win++; sec += f.k * PULL.step / 1000; } } return [win / 120, sec / Math.max(1, win)]; };
  const small = run('hold', 0.15, 0), brute = run('hold', 0.95, 0), good = run('gauge', 0.95, 6), lean = run('lean', 0.95, 6), mid = run('gauge', 0.4, 7);
  assert.ok(small[0] === 1 && small[1] < 5, String(small));
  assert.ok(brute[0] < 0.05 && good[0] > 0.9 && good[1] > 12 && good[1] < 35, `${brute} / ${good}`);
  assert.ok(lean[0] > 0.9 && lean[1] < good[1] * 0.85, `기울이면 빠르다 ${lean} < ${good}`);
  assert.ok(mid[0] > 0.95 && mid[1] < 12, String(mid));
  assert.equal(run('none', 0.4, 0)[0], 0);
  assert.ok(run('gauge', 0.95, 6, { rod: 3 })[1] < good[1], '좋은 낚싯대는 빨리 끌어온다');
});

const spotOf = (npc) => { const n = NPC_BY_ID[npc]; for (let r = 1; r < 9; r++) for (let a = 0; a < 6.3; a += 0.3) { const x = n.x + Math.sin(a) * r, z = n.z + Math.cos(a) * r; if (walkable(x, z) && fishingSpotAt(x, z)) return [x, z]; } throw new Error('물가 없음'); };
test('서버와 손의 셈이 같고, 낚으면 도감과 크기가 남는다', () => {
  const s = new Sim(), p = s.join('archer', 10, spotOf('fisher_lake'));
  const fish = (o, lagMs = 80) => {
    s.clear(p); s.send(p, { t: 'fish' });
    assert.equal(s.got(p, 'fish')[0].s, 'cast');
    s.run(12, () => s.got(p, 'fish').some((m) => m.s === 'bite'));
    if (o) p.rigFish = { q: 0.5, rank: 0, ...o };
    s.send(p, { t: 'fishReel' });
    const h = s.got(p, 'fish').find((m) => m.s === 'hook'), me = newPull(h), t0 = s.t, wire = [];
    s.run(70, () => {
      while (!me.end && me.k < (s.t - t0) / PULL.step) {
        const hold = me.ten < 0.62 ? 1 : 0, d = pulling(me) ? -me.dir : 0;
        if (hold !== me.hold || d !== me.tilt) { wire.push([s.t + lagMs, { t: 'fishPull', k: me.k, h: hold, d }]); me.hold = hold; me.tilt = d; }
        stepPull(me);
      }
      while (wire.length && wire[0][0] <= s.t) s.send(p, wire.shift()[1]);
      return !p.fishing;
    });
    return [me, s.got(p, 'fish').at(-1)];
  };
  for (const [id, cm, pow] of [['crucian', 20.5, 0.12], ['old_catfish', 171.2, 0.98], ['carp', 61, 0.4], ['crucian', 31.4, 0.14]]) {
    const [me, end] = fish({ id, cm, pow, rank: FISH_RANK[id], q: id === 'carp' ? 0.9 : 0.5 });
    assert.equal(me.end, 'land'); assert.equal(end.s, 'catch', JSON.stringify(end)); assert.equal(end.item, id);
  }
  assert.deepEqual(p.life.book.crucian, [2, 31.4]);
  assert.deepEqual(p.life.book.old_catfish, [1, 171.2]);
  assert.equal(s.got(p, 'fish').at(-1).rec, 1);
  assert.ok(p.inv.some((e) => e?.id === 'carp' && e.n === 2), '월척은 두 마리 몫');
  // 손을 놓고 있으면 바늘이 빠진다
  s.clear(p); s.send(p, { t: 'fish' }); s.run(12, () => p.fishing.state === 'bite'); s.send(p, { t: 'fishReel' }); s.run(70, () => !p.fishing);
  assert.equal(s.got(p, 'fish').at(-1).s, 'fail');
  // 앞서 가거나 되돌아간 걸음, 이상한 값은 받지 않는다
  s.send(p, { t: 'fish' }); s.run(12, () => p.fishing.state === 'bite'); s.send(p, { t: 'fishReel' });
  for (const m of [{ k: 9000, h: 1, d: 0 }, { k: -1, h: 1, d: 0 }, { k: 1.5, h: 1, d: 0 }, { k: 0, h: 1, d: 5 }, {}]) s.send(p, { t: 'fishPull', ...m });
  assert.ok(!p.fishing || p.fishing.pull.k <= 3, '미래로 건너뛸 수 없다');
  assert.deepEqual(s.errors, []);
});

test('도감은 이상한 저장값을 걸러 낸다', () => {
  assert.deepEqual(cleanBook({ carp: [3, 999], ghost: [1, 1], crucian: 'x', catfish: [0, 5], __proto__: { eel: [1, 2] } }), { carp: [3, 85] });
  assert.deepEqual(cleanBook(null), {});
  assert.equal(rodOf([null, { id: 'rod_ash', n: 1 }, { id: 'rod_jade', n: 1 }]), 3);
});

test('채집: 박자를 모두 맞추면 덤이 나오고 빨리 끝난다. 안 눌러도 예전처럼 캔다', () => {
  for (const [id, t] of Object.entries(NODE_TYPES)) {
    const b = beatsFor(t.kind, t.dur);
    if (t.kind === 'chest' || t.kind === 'shell') { assert.deepEqual(b, []); continue; }      // 궤짝은 열고, 조개는 수달이 집는다
    assert.ok(b.length >= 2 && b.every((v, i) => v >= 700 && v <= t.dur * 1000 - 200 && (!i || v - b[i - 1] > BEAT.good * 2)), `${id} ${b}`);
    assert.ok(ITEMS[RARE_FIND.of[t.kind]]);
  }
  assert.deepEqual([0, 100, -200, 260].map(judge), [2, 2, 1, 0]);
  const s = new Sim(), node = [...s.w.nodes.values()].find((n) => n.type === 'ore_iron' || n.def?.kind === 'ore' || NODE_TYPES[n.type]?.lv === 1 && NODE_TYPES[n.type].kind === 'ore'), at = [node.x + 1, node.z], p = s.join('swordsman', 10, at);
  const dig = (hit) => {
    p.life.gather.lv = 1; node.up = true; s.put(p, ...at); s.clear(p); s.send(p, { t: 'gather', id: node.id });
    const st = s.got(p, 'gather')[0], t0 = s.t; assert.equal(st.s, 'start', JSON.stringify(st));
    let i = 0;
    s.run(6, () => { if (hit && i < st.beats.length && s.t - t0 >= st.beats[i] + 20) { s.send(p, { t: 'gatherHit', i, k: Math.round(s.t - t0) }); i++; } return !p.gather; });
    return [s.got(p, 'loot')[0].items[0].n, (s.t - t0) / 1000];
  };
  let a = 0, b = 0, ta = 0, tb = 0;
  for (let i = 0; i < 60; i++) { p.inv.fill(null); let r = dig(true); a += r[0]; ta += r[1]; p.inv.fill(null); r = dig(false); b += r[0]; tb += r[1]; }
  assert.ok(a > b + 30, `박자 ${a} 그냥 ${b}`); assert.ok(ta < tb, '빨리 끝난다');
  assert.ok(generateNodes().length > 100 && !s.errors.length, s.errors.join());
});

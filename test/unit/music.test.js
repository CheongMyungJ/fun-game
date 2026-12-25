// 배경 음악: 악보가 마디에 맞고 화음과 부딪치지 않는지, 악기 소리가 멀쩡하고 음이 맞는지
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PIECES, play, chord, voice, open, line, midi, needs, hunts } from '../../client/src/music/score.js';
import { BANK, SR, hz, room, drift } from '../../client/src/music/instruments.js';
import { PACK } from '../../client/src/music/pack.js';
import { moodOf } from '../../client/src/music/where.js';
import { ZONES } from '../../shared/world.js';
import { MONSTERS } from '../../shared/monsters.js';

const REAL = Object.assign({}, ...Object.values(PACK)), src = fs.readFileSync(new URL('../../client/src/music.js', import.meta.url), 'utf8');

test('음이름과 화음 읽기', () => {
  assert.equal(midi('A4'), 69); assert.equal(midi('Bb3'), 58); assert.equal(midi('F#5'), 78);
  assert.deepEqual(line('A4 1.5 r .5 | C5 1').map((n) => [n.t, n.d, n.m]), [[0, 1.5, 69], [2, 1, 72]]);
  assert.equal(chord('Ebmaj7/D').bass, 2);
  assert.throws(() => chord('Dm13'));
  assert.deepEqual(open(chord('Dm9')).slice(0, 5), [38, 45, 50, 53, 57]);
});

test('가락의 길이가 마디와 맞고, 버티는 음이 화음과 반음으로 부딪치지 않는다', () => {
  for (const [k, P] of Object.entries(PIECES)) for (const [n, s] of Object.entries(P.secs)) {
    const bars = s.ch.split(' '), len = bars.length * P.beats;
    const ch = bars.flatMap((x, b) => { const l = x.split(','); return l.map((y, i) => ({ c: chord(y), t: b * P.beats + (i * P.beats) / l.length, d: P.beats / l.length })); });
    for (const w of ['mel', 'cnt']) if (s[w]) {
      assert.ok(Math.abs(s[w].len - len) < 1e-6, `${k} ${n} ${w}: ${s[w].len}박 ≠ ${len}박`);
      for (const e of s[w]) { const { c } = ch.find((c) => e.t >= c.t - 1e-6 && e.t < c.t + c.d - 1e-6), pc = e.m % 12; assert.ok(c.pcs.includes(pc) || !c.pcs.some((q) => (pc - q + 12) % 12 === 1), `${k} ${n} ${w} ${e.t}박: ${c.sym} 와 부딪친다`); }
    }
  }
});

test('모든 편곡이 제대로 펼쳐진다', () => {
  for (const [k, P] of Object.entries(PIECES)) {
    assert.ok(new RegExp(`TRIM = .*\\b${k}: [\\d.]+`).test(src), `${k} 의 크기가 정해지지 않았다`);
    for (const i of needs(k, true)) {
      assert.ok(BANK[i] || REAL[i], `${k}: 악기 ${i} 가 없다`); assert.ok(new RegExp(`\\b${i}: \\[`).test(src), `${i} 의 크기가 정해지지 않았다`);
      if (REAL[i]) assert.ok(new RegExp(`PLAIN = .*\\b${i}: \\['`).test(src), `${i}: 녹음을 못 받았을 때 대신할 악기가 없다`);
    }
    for (const f of [...P.forms, ...(P.peak ? [P.peak] : [])]) for (const [s, parts, up] of f) {
      const { evs, beats } = play(k, s, parts, up), len = P.secs[s].ch.split(' ').length * P.beats;
      assert.ok(evs.length && beats >= len && beats < len + P.beats * 0.2);
      let last = 0;
      for (const e of evs) {
        assert.ok(e.t >= last - 1e-9 && e.t <= beats + 1e-6 && e.v > 0 && e.v < 1.6, `${k} ${s} ${e.part} ${e.v}`); last = e.t;
        for (const n of e.notes || (e.m ? [e] : [])) assert.ok(n.m >= 28 && n.m <= 103 && n.d > 0, `${k} ${s} ${e.part} 음 ${n.m}`);
      }
    }
  }
});

test('사냥할 때 얹는 북과 현이 들판과 던전의 모든 구절에 맞고, 곳마다 장단이 다르다', () => {
  const l = ['crow', 'dun', 'dusk', 'field', 'maple', 'night', 'snow', 'starry', 'wild', 'wood'], seen = new Set();
  assert.deepEqual(Object.keys(PIECES).filter(hunts).sort(), l);
  for (const k of l) {
    for (const s of Object.keys(PIECES[k].secs)) for (const h of ['h1', 'h2']) {
      const { evs, beats } = play(k, s, h);
      assert.ok(evs.length > 20 && beats === play(k, s, PIECES[k].forms[0][0][1]).beats, `${k} ${s} ${h}`);
      for (const e of evs) assert.ok((BANK[e.i] || REAL[e.i]) && e.v > 0 && e.v < 1.4 && e.t <= beats + 1e-6 && (h === 'h1' ? !e.m : e.m >= 28 && e.m < 100), `${k} ${s} ${e.i} ${e.m}`);
    }
    // 북이 떨어지는 자리와 빠르기, 가락에 나서는 악기를 한 줄로 적어 견준다
    const s = Object.keys(PIECES[k].secs).find((x) => PIECES[k].secs[x].mel); seen.add(PIECES[k].bpm + play(k, s, 'h1').evs.slice(0, 12).map((e) => e.i + e.t.toFixed(2)).join() + play(k, s, 'h2').evs.find((e) => e.lead).i);
    // 물러서는 조각은 정말 있는 조각이다
    for (const p of PIECES[k].duck.split(' ')) assert.ok(PIECES[k].parts[p], `${k}: ${p}`);
  }
  assert.equal(seen.size, l.length);
});

test('곡마다 조와 박자와 빠르기가 다르고, 한 곡의 편곡끼리도 다르다', () => {
  const l = ['town', 'field', 'night', 'wood', 'maple', 'wild', 'snow', 'dusk', 'starry', 'crow', 'dun', 'battle', 'doom', 'bimu'];
  const first = (k) => { const P = PIECES[k], s = P.secs.A || P.secs.I; return `${(chord(s.ch.split(' ')[0]).root + (P.key ?? 0) + 12) % 12}/${P.beats}/${P.bpm}`; };
  assert.equal(new Set(l.map(first)).size, l.length);
  for (const k of l) { const f = PIECES[k].forms.map((x) => JSON.stringify(x)); assert.equal(new Set(f).size, f.length); }
});

test('악기 녹음: 자리표가 파일과 맞고, 고리와 음높이가 바르다', () => {
  let total = 0;
  for (const [p, l] of Object.entries(PACK)) {
    total += fs.statSync(new URL(`../../client/src/music/snd/${p}.mp3`, import.meta.url)).size;
    let end = 0;
    for (const [k, rows] of Object.entries(l)) for (const [m, lay, t, d, real, r, ls, le] of rows) {
      assert.ok(t >= end - 1e-3 && d > 0.2 && r > 0 && (lay === 0 || lay === 1), `${p} ${k} ${m}`); end = t + d;
      if (m) assert.ok(Math.abs(real - m) < 0.4, `${k} ${m} 음높이 ${real}`);
      if (le) assert.ok(ls > 0.9 && le - ls > 0.6 && le <= d, `${k} ${m} 고리 ${ls}~${le}/${d}`);
    }
  }
  assert.ok(total < 3 * 1048576, `소리 묶음이 너무 크다: ${total}`);
});

test('땅마다 알맞은 곡으로 바뀐다', () => {
  const zone = (z) => ({ kind: 'zone', id: z.id, biome: z.biome, lv: z.lv }), at = Object.fromEntries(ZONES.map((z) => [z.id, moodOf({ area: zone(z) })]));
  for (const [k, m] of Object.entries(at)) assert.ok(PIECES[m], `${k}: ${m}`);
  assert.deepEqual([at.field, at.pine, at.maple, at.marsh, at.birch], ['field', 'wood', 'maple', 'wild', 'snow']); assert.deepEqual([at.starfield, at.crows, moodOf({ area: { kind: 'town' }, miri: true }), moodOf({ area: { kind: 'wild' }, miri: true, night: 1 })], ['starry', 'crow', 'starry', 'starry']);
  assert.ok(new Set(Object.values(at)).size >= 6);
  const town = { kind: 'town' }, wild = { kind: 'wild' };
  assert.equal(moodOf({ area: town }), 'town'); assert.equal(moodOf({ area: wild }), 'field'); assert.equal(moodOf({ area: wild, night: 1 }), 'night'); assert.equal(moodOf({ area: wild, dusk: true }), 'dusk'); assert.equal(moodOf({ area: wild, cold: true }), 'snow');
  const boss = Object.values(MONSTERS).filter((d) => d.boss), of = (d) => moodOf({ area: wild, boss: d });
  assert.equal(of(boss.find((d) => d.name === '두억시니')), 'battle'); assert.equal(of(boss.find((d) => d.name === '첫 범')), 'doom');
  assert.equal(moodOf({ area: { kind: 'dun' }, run: { boss: 'jara' }, boss: MONSTERS.jara }), 'battle'); assert.equal(moodOf({ area: { kind: 'dun' } }), 'dun');
  assert.equal(moodOf({ area: wild, run: { hunt: true, phase: 'fight' } }), 'doom'); assert.equal(moodOf({ area: town, run: { bimu: true } }), 'bimu'); assert.equal(moodOf({ area: town, tale: 'tale' }), 'tale');
});

test('깔리는 화음은 네 성부가 서로 다르고 조금씩만 움직인다', () => {
  let prev = null;
  for (const s of 'Dm9 Bbmaj9 Gm9 F/A Csus4 C Dm9'.split(' ')) { const v = voice(chord(s), prev); assert.equal(new Set(v).size, v.length); assert.equal(v.length, 4); if (prev) v.forEach((m, i) => assert.ok(Math.abs(m - prev[i]) <= 7, `${s}: ${prev} → ${v}`)); prev = v; }
});

test('악기 소리: 찢어지지 않고, 고리가 이어지고, 음이 맞는다', () => {
  // 목표 둘레 ±40센트에서 가장 센 곳
  const off = (x, f) => { let b = 0, best = 0; for (let c = -40; c <= 40; c += 4) { const w = (2 * Math.PI * f * 2 ** (c / 1200)) / SR; let re = 0, im = 0; for (let i = 3000; i < 23000; i++) { const h = 0.5 - 0.5 * Math.cos((2 * Math.PI * (i - 3000)) / 20000); re += x[i] * h * Math.cos(w * i); im += x[i] * h * Math.sin(w * i); } const v = Math.hypot(re, im); if (v > b) { b = v; best = c; } } return best; };
  for (const [k, l] of Object.entries(BANK)) l.forEach((s, n) => {
    if (n % 2) return;
    const { data, f, loop } = s.make();
    let pk = 0, step = 0;
    for (let i = 0; i < data.length; i++) { assert.ok(Number.isFinite(data[i])); pk = Math.max(pk, Math.abs(data[i])); if (i) step = Math.max(step, Math.abs(data[i] - data[i - 1])); }
    assert.ok(pk > 0.2 && pk <= 1.05, `${k} ${s.m} 봉우리 ${pk}`);
    if (loop) assert.ok(Math.abs(data[0] - data[data.length - 1]) <= step * 1.01, `${k} ${s.m} 고리가 튄다`);
    if (['piano', 'gaya', 'bass', 'flute'].includes(k)) assert.ok(Math.abs(off(data, hz(s.m))) <= 4, `${k} ${s.m} 음정`);
    if (f) assert.ok(Math.abs(1200 * Math.log2(f / hz(s.m))) < 6);
  });
  for (const c of room(8000)) assert.ok(c.every(Number.isFinite));
  const d = drift(); assert.ok(Math.abs(d[0] - d[d.length - 1]) < 0.01 && d.every((v) => Math.abs(v) <= 1));
});

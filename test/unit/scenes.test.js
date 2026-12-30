// 동료 이야기의 장면(client/src/taletext.js): 마당마다 장면이 있고, 나오는 사람·기물·몸짓·표정이 실제로 있는 것이다
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import { TALES } from '../../shared/matestory.js';
import { MATES } from '../../shared/mates.js';
import { EMOTE } from '../../shared/emotes.js';
import { walkable, isWater } from '../../shared/world.js';
import { insideSolid } from '../../shared/collision.js';

const shared = new URL('../../shared/', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, n) => n(s.startsWith('@shared/') ? '${shared}' + s.slice(8) : s, c);`));
const { SCENES, EXTRAS } = await import('../../client/src/taletext.js');
const src = (f) => readFileSync(new URL('../../client/src/' + f, import.meta.url), 'utf8');
const between = (s, a, b) => { const i = s.indexOf(a); assert.ok(i >= 0, a); return s.slice(i, s.indexOf(b, i)); };
const ACTORS = new Set(['me', ...Object.keys(MATES), ...Object.keys(EXTRAS), ...[...between(src('tale.js'), '  _actor(k) {', '}[k];').matchAll(/(\w+): (?:[LNB]\(|\{ (?:make|\.\.\.N))/g)].map((m) => m[1])]);
const PROPS = new Set([...src('models/props.js').matchAll(/^ {2}(\w+)\([^)]*\) \{/gm)].map((m) => m[1]));
const FACES = new Set(['', ...[...between(src('models/face.js'), 'const EXPR = {', '\n};').matchAll(/^ {2}(\w+): \(o\)/gm)].map((m) => m[1])]);
const MOODS = new Set([undefined, '', 'tale', 'night', 'town', 'field', 'wild']);
const SKY = new Set([undefined, 'clear', 'rain', 'snow', 'fog']);

// 마당마다 고른 말의 모든 갈래: [마당, 장면, 여는 말, 닫는 말]
const all = () => Object.entries(TALES).flatMap(([id, T]) => T.ch.flatMap((c, i) => ['a', 'b'].flatMap((w) => ['a', 'b'].map((p) => ({ id, c, w, past: ['', `${p}-`, `a-${p}-`][i], me: '나' })))));
// 걸음을 펴서 fn 으로 넘긴다. 고르기는 두 갈래를 모두 지난다
function walk(steps, set, fn) {
  let st = set;
  for (const s of steps.flat(9)) {
    if (!s) continue;
    if (s.stage) st = s.stage;
    fn(s, st);
    if (s.pick) for (const [, then] of s.pick) walk(then, st, fn);
  }
}
function stageOk(st, at) {
  assert.ok(st.at.every(Number.isFinite) && walkable(...st.at), at + ' 가운데 자리'); assert.ok(st.day >= 0 && st.day <= 1, at + ' 때'); assert.ok(MOODS.has(st.mood), at + ' 음악 ' + st.mood); assert.ok(SKY.has(st.sky), at + ' 날씨 ' + st.sky);
  const s = Math.sin(st.r), c = Math.cos(st.r), W = (x, z) => [st.at[0] + x * c + z * s, st.at[1] - x * s + z * c];
  for (const [k, [x, z, , how]] of Object.entries(st.cast)) {
    assert.ok(ACTORS.has(k), at + ' 배우 ' + k); assert.ok(how === undefined || how === 'off' || how === 'armed' || EMOTE[how], at + ' 몸짓 ' + how);
    const p = W(x, z); assert.ok(!insideSolid(...p, 0.3), `${at} ${k} 가 집 안에 서 있다`); if (k !== 'nuri') assert.ok(!isWater(...p), `${at} ${k} 가 물에 서 있다`);
  }
  for (const [type, x, z] of st.props || []) { assert.ok(PROPS.has(type), at + ' 기물 ' + type); assert.equal(isWater(...W(x, z)), type === 'flamp', `${at} ${type} 의 자리`); }
}

test('열다섯 마당 모두 여는 장면과 닫는 장면이 있고, 등장인물과 몸짓이 실제로 있다', () => {
  assert.deepEqual(Object.keys(SCENES).sort(), Object.values(TALES).flatMap((T) => T.ch.map((c) => c.id)).sort());
  assert.ok(ACTORS.size > 15 && PROPS.size > 10 && FACES.size > 8, [ACTORS.size, PROPS.size, FACES.size].join());
  for (const v of all()) {
    const S = SCENES[v.c.id];
    for (const [part, st] of [['여는', S.open], ['닫는', S.end(v)]]) {
      const at = `${v.c.id}${v.w} ${part} 장면`, steps = part === '여는' ? st.go(v) : st.go; let picks = 0, lines = 0;
      stageOk(st, at); assert.ok(st.cast[v.id] && st.cast.me, at + ' 두 사람');
      walk(steps, st, (s, set) => {
        if (set !== st && s.stage) stageOk(set, at);
        const has = (k) => assert.ok(set.cast[k], `${at}: ${k} 가 무대에 없다`);
        if (typeof s === 'string') { lines++; assert.ok(s.length < 90, at + ' 긴 해설: ' + s); }
        if (s.who) { lines++; has(s.who); assert.ok(s.txt && s.txt.length < 110, `${at} 대사: ${s.txt}`); assert.ok(FACES.has(s.face || ''), `${at} 표정 ${s.face}`); if (s.emo) assert.ok(EMOTE[s.emo], `${at} 몸짓 ${s.emo}`); if (s.to) has(s.to); }
        if (s.act) { has(s.act[0]); if (s.act[1]) assert.ok(EMOTE[s.act[1]], at); assert.ok(FACES.has(s.act[2] || ''), at); }
        if (s.walk) has(s.walk[0]); if (s.show) has(s.show[0]); if (s.hide) [s.hide].flat().forEach(has); if (s.arm) has(s.arm); if (typeof s.shot === 'string' && s.shot !== 'wide') has(s.shot);
        if (s.pick) { picks++; assert.equal(s.pick.length, 2, at); for (const [label, then] of s.pick) assert.ok(label.length <= 26 && then.length, `${at} 고르기 ${label}`); }
      });
      // 고르기는 여는 장면에 한 번, 마지막 마당은 닫는 장면에도 한 번
      assert.equal(picks, part === '여는' || v.c.end ? 1 : 0, at + ' 고르기'); assert.ok(lines >= 8, `${at} 말 ${lines}줄`);
    }
  }
});

test('닫는 장면은 여는 장면에서 고른 말에 따라 달라진다', () => {
  const text = (st) => { const out = []; walk(st.go, st, (s) => out.push(typeof s === 'string' ? s : s.txt || '')); return out.join('\n'); };
  for (const T of Object.values(TALES)) for (const c of T.ch) { const E = (w) => text(SCENES[c.id].end({ w, past: '', me: '나' })); assert.notEqual(E('a'), E('b'), c.id); }
});

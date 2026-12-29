// 사진의 수염과 점: 그려 만든 얼굴에서 찍어 둔 점과 덮은 수염을 되찾고, 그늘·주름·뾰루지에는 속지 않는가. 늘어난 머리 모양의 부호와 갈래도 함께 본다
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { FACE_PARTS, HAIR_KINDS, FINE, POS, defaultFace, refine, plainFace, encodeFace, parseFace, cleanFace } from '../../shared/face.js';

const shared = new URL('../../shared/', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, n) => n(s.startsWith('@shared/') ? '${shared}' + s.slice(8) : s, c);`));
const { loadFigure, loadHuman } = await import('../figure.js'); await loadFigure(); await loadHuman();
const { predict } = await import('../../client/src/fit/solve.js'), { readBeard, beardOf, readMoles, spotOf, molesOf } = await import('../../client/src/fit/marks.js'), { BANGS, BACKS, OWN, TOPS } = await import('../../client/src/fit/hairsign.js'), { choose, OWNS, LINES, dress } = await import('../../client/src/fit/hair.js');

const { toonOf } = await import('../../client/src/models/tooncustom.js');
const N = 640, part = (id) => FACE_PARTS.find((p) => p.id === id), plain = (sex) => ({ ...plainFace(refine(defaultFace('mage'))), sex });
const P = Array.from({ length: 478 }, () => [320, 320]); for (const [i, p] of predict(plain(0), { R: [1, 0, 0, 0, 1, 0, 0, 0, 1], k: 0.07 })) P[i] = [320 + p[0] * 215, 330 - p[1] * 215];
const L = Math.hypot(P[10][0] - P[152][0], P[10][1] - P[152][1]), mix = (a, b, t) => [P[a][0] + (P[b][0] - P[a][0]) * t, P[a][1] + (P[b][1] - P[a][1]) * t];
// 살빛에 비스듬한 빛과 고운 결. ink(x, y) → [살을 얼마나 남기는가, 빛깔마다의 덧셈]
function skin(ink = () => null) { let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647 - 0.5, data = new Uint8ClampedArray(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = 1.04 - (x / N) * 0.14 - (y / N) * 0.05, n = rnd() * 5, q = ink(x, y, rnd), i = (y * N + x) * 4; [222, 178, 150].forEach((c, j) => { data[i + j] = c * k * (q ? q[j] ?? q[0] : 1) + n; }); data[i + 3] = 255; } return { width: N, height: N, data }; }
const dot = ([a, b], r, deep = 0.45, tint = [1, 1, 1]) => (x, y) => { const d = Math.hypot(x - a, y - b) / r; return d > 1.4 ? null : tint.map((t) => 1 - deep * t * Math.min(1, Math.max(0, 1.4 - d) / 0.6)); }, both = (...f) => (x, y, r) => { for (const q of f) { const v = q(x, y, r); if (v) return v; } return null; };

test('점 읽기: 뺨과 눈 밑의 점을 제자리에서 찾고, 주름·그늘·뾰루지는 점이 아니다', () => {
  const cheek = mix(50, 205, 0.4), under = mix(374, 280, 0.55), O = readMoles(skin(), P); assert.equal(O.length, 0, '맨얼굴 ' + JSON.stringify(O));
  const M = readMoles(skin(both(dot(cheek, 4), dot(under, 3.2, 0.4))), P); assert.equal(M.length, 2, JSON.stringify(M.map((m) => [m.x, m.y, m.deep]))); for (const c of [cheek, under]) assert.ok(M.some((m) => Math.hypot(m.x - c[0], m.y - c[1]) < 3), '제자리');
  const a = mix(280, 425, 0.3), line = (x, y) => (Math.abs(x - a[0] - (y - a[1]) * 0.4) < 2.5 && Math.abs(y - a[1]) < 34 ? [0.6] : null), shade = (x, y) => { const d = Math.hypot(x - a[0], y - a[1]); return d < 60 ? [0.72 + (d / 60) * 0.28] : null; }, spot = dot(a, 4, 0.35, [0.15, 1, 1]);
  assert.deepEqual(readMoles(skin(line), P).map((m) => [Math.round(m.x - a[0]), Math.round(m.y - a[1]), m.r, m.deep, m.even]), [], '주름'); assert.equal(readMoles(skin(shade), P).length, 0, '그늘'); assert.equal(readMoles(skin(spot), P).length, 0, '뾰루지');
  assert.equal(readMoles(skin(dot(mix(199, 200, 0.5), 4)), P, { bearded: true }).length, 0, '수염 난 턱에서는 찾지 않는다'); assert.equal(readMoles(skin(dot(cheek, 4)), P, { hair: (x) => (x < 320 ? 1 : 0) }).length, 0, '머리카락에 가린 자리');
});

test('점 옮기기: 사진의 왼쪽은 왼쪽, 눈 밑은 만화 눈 바로 아래, 코와 입 사이는 그 사이에', () => {
  const at = (a, b, t) => spotOf(P, ...mix(a, b, t)), l = at(50, 205, 0.4), r = at(280, 425, 0.4); assert.ok(l[0] < -0.3 && r[0] > 0.3 && Math.abs(l[0] + r[0]) < 0.08 && Math.abs(l[1] - r[1]) < 0.06, JSON.stringify([l, r]));
  const eye = spotOf(P, P[374][0], P[374][1] + L * 0.03); assert.ok(eye[1] < -0.35 && eye[1] > -0.62 && eye[0] > 0.3 && eye[0] < 0.55, '눈 밑 ' + eye); const lip = at(2, 0, 0.5); assert.ok(lip[1] < -0.61 && lip[1] > -0.78 && Math.abs(lip[0]) < 0.03, '인중 ' + lip); for (const [i] of [[33], [263], [159], [386]]) { const [x, y] = spotOf(P, ...P[i]); assert.ok(((Math.abs(x) - 0.42) / 0.2) ** 2 + ((y + 0.23) / 0.17) ** 2 > 0.98, '눈동자 위에는 찍지 않는다'); }
  const list = [0.5, 0.4, 0.3, 0.25, 0.2].map((deep, i) => ({ at: [i / 10, -0.4], size: 0.02 + i / 100, deep })), was = { ...plain(1), d1k: 5, d1x: 40, d2k: 1, d2x: 9 }, o = { ...was, ...molesOf(list, was) }; assert.ok(o.d0k === 1 && o.d1k === 5 && o.d1x === 40 && o.d2k === 1 && o.d2x !== 9 && o.d3k === 1, '다른 무늬는 그대로, 점은 새로'); assert.deepEqual(parseFace(encodeFace(o)), o);
  const none = { ...was, ...molesOf([], was) }; assert.ok(!none.d0k && none.d1k === 5 && !none.d2k); for (const i of [0, 2, 3]) assert.ok(Math.abs(o[`d${i}x`]) <= POS && Math.abs(o[`d${i}s`]) <= FINE);
});

test('수염 읽기: 맨얼굴·그늘은 수염이 아니고, 덮인 자리와 짙기에 맞는 모양을 고른다', () => {
  const near = (ids, r) => (x, y) => ids.some((i) => Math.hypot(x - P[i][0], y - P[i][1]) < r), MUS = [164, 167, 393, 165, 391, 92, 322], CHI = [200, 199, 201, 421, 208, 428, 171, 396, 152], JAW = [211, 431, 210, 430, 169, 394, 135, 364, 214, 434, 138, 367], hairy = (ids, deep) => { const on = near(ids, L * 0.07); return (x, y, rnd) => (on(x, y) ? [1 - deep * (0.7 + rnd() * 1.2)] : null); }, of = (ink) => beardOf(readBeard(skin(ink), P, L));
  assert.equal(of().beard, 0); const low = P[2][1]; assert.equal(of((x, y) => (y > low ? [1 - 0.28 * Math.min(1, (y - low) / 40)] : null)).beard, 0, '턱 밑의 그늘');
  const light = of(hairy([...MUS, ...CHI, ...JAW], 0.24)), dark = of(hairy([...MUS, ...CHI, ...JAW], 0.62)); assert.ok([3, 4].includes(light.beard), '까칠한 수염 ' + JSON.stringify(light)); assert.ok([2, 10].includes(dark.beard) || (dark.beard === 4 && dark.bdD > 8), '짙은 수염 ' + JSON.stringify(dark));
  assert.ok([1, 13].includes(of(hairy(MUS, 0.55)).beard), '콧수염'); assert.equal(of(hairy([...MUS, ...CHI], 0.55)).beard, 7, '입가를 두른 수염'); assert.equal(of(hairy(CHI, 0.55)).beard, 6, '턱 끝 수염'); for (const v of [light, dark]) assert.ok(v.beard < part('beard').opts.length && Math.abs(v.bdD) <= FINE && Math.abs(v.bdL) <= FINE); assert.deepEqual(beardOf(null), { beard: 0, bdD: 0, bdL: 0 });
});

test('머리 모양 예순둘과 앞머리 스물: 부호가 되읽히고, 갈래에 하나씩 들며, 사진과 견줄 표가 모두 있다', () => {
  const hair = part('hair').opts, bang = part('bang').opts; assert.ok(hair.length === 62 && bang.length === 20 && new Set(hair).size === 62 && new Set(bang).size === 20 && part('beard').opts.length === 16); assert.deepEqual(HAIR_KINDS.flatMap(([, l]) => l).sort((a, b) => a - b), hair.map((_, i) => i));
  for (let i = 0; i < 62; i++) { const f = { ...plain(i % 2), hair: i, bang: i % 20 }, c = encodeFace(f); assert.deepEqual(parseFace(c), f); assert.equal(cleanFace(c), c); }
  for (const sex of [0, 1]) { assert.ok(BANGS[sex].length === 20 && BACKS[sex].length === 62 && TOPS[sex].length === 62); for (let i = 0; i < 62; i++) { assert.equal(BACKS[sex][i].length, LINES.length); assert.equal(!!OWN[sex][i], OWNS.includes(i), hair[i]); } }
});

test('머리 고르기: 우리 머리를 그대로 보여 주면 같은 갈래의 머리를 내놓고, 눈이 보이면 눈을 덮는 앞머리는 멀리한다', () => {
  const real = (T) => T.map((r) => r.map((q) => (Array.isArray(q) ? q.map((v) => (v == null ? NaN : v / 100)) : q == null ? NaN : q / 100))), kind = (i) => HAIR_KINDS.findIndex(([, l]) => l.includes(i)); let hit = 0, all = 0;
  for (const sex of [0, 1]) for (const i of sex ? [2, 4, 11, 16, 38, 41, 42, 44, 45, 46, 12, 49, 50] : [3, 0, 17, 19, 20, 21, 24, 26, 28, 35, 36]) { const o = choose({ bang: real(OWN[sex][i] || BANGS[sex][sex ? 5 : 7]), back: real(BACKS[sex][i]), wave: [11, 45, 46, 28].includes(i) ? 40 : 12, top: NaN }, sex); assert.ok(o.list.length >= 5 && new Set(o.list.map((q) => q.hair)).size === o.list.length); all++; if (o.list.some((q) => q.hair === i)) hit++; assert.ok(o.list.slice(0, 2).some((q) => kind(q.hair) === kind(i)), `${sex}:${part('hair').opts[i]} → ${part('hair').opts[o.list[0].hair]}`); for (let j = 0; j < o.list.length; j++) { const f = { ...plain(sex), ...dress(o, j) }; assert.deepEqual(parseFace(encodeFace(f)), f); } }
  assert.ok(hit >= all * 0.7, `같은 모양을 후보에 넣은 것 ${hit}/${all}`);
});

test('수염 막대: 수염이 있을 때만 그림이 달라지고, 여자에게는 수염이 없다', () => {
  const look = (o) => JSON.stringify(toonOf({ ...plain(0), ...o }, { skin: '#f2cdb4', hair: '#2b2734', eye: '#4a3020' }).look); for (const id of ['bdD', 'bdL']) assert.notEqual(look({ beard: 4, [id]: FINE }), look({ beard: 4, [id]: -FINE }), id); assert.equal(new Set(part('beard').opts.map((_, i) => look({ beard: i }))).size, 16);
});

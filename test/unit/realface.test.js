// 만화 얼굴과 사진 맞추기: 막대마다 실제로 움직이고, 어떤 얼굴도 깨지지 않으며, 사진에서 찾은 자리로 그 얼굴을 되찾는가
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import { FACE_PARTS, FACE_TYPES, PRESETS, FINE, firstFace, defaultFace, plainFace, useType, usePreset, randomFace, refine, encodeFace, parseFace, renewFace, FACE_ERA } from '../../shared/face.js';
import { CLASS_IDS } from '../../shared/classes.js';
import { handleFace } from '../../server/game/items.js';

const shared = new URL('../../shared/', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, n) => n(s.startsWith('@shared/') ? '${shared}' + s.slice(8) : s, c);`));
const { loadFigure, loadHuman } = await import('../figure.js'); await loadFigure();
const head = await loadHuman(), { BAR, realWeights } = await import('../../client/src/fit/bars.js');
const { TOON_BARS, toonOf } = await import('../../client/src/models/tooncustom.js'), { warper, pose } = await import('../../client/src/models/toonface.js'), { toonData } = await import('../../client/src/models/toondata.js');
const { createCharacter } = await import('../../client/src/models/character.js');
const { NPC_LOOK } = await import('../../client/src/models/character.js').then((m) => (m.NPC_LOOK ? m : import('../../client/src/models/npclook.js').catch(() => ({}))));
const { solve, predict, wear } = await import('../../client/src/fit/solve.js');
const { matchTone, toLin, toHex } = await import('../../client/src/fit/tint.js');
const { hexOf } = await import('../../client/src/models/custom.js');

const shape = (f) => head.shapeHead(f.sex === 1, realWeights(f)).P, far = (A, B) => { let m = 0; for (let i = 0; i < A.length; i++) m = Math.max(m, Math.abs(A[i] - B[i])); return m; };
const plain = (sex, imp = 0) => ({ ...plainFace(refine(defaultFace('mage'))), sex, imp });

// 만화 얼굴의 모양과 그림 설정
const COL = { skin: '#f2cdb4', hair: '#2b2734', eye: '#4a3020' }, toon = (f) => { const R = toonOf(f, COL), F = toonData().faces[f.sex ? 'f' : 'm'], P = pose(F, R.base), go = warper(R.w, R.fem), o = [0, 0, 0], out = []; for (let i = 0; i < F.kind.length; i++) { go(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], F.kind[i], F.ear[i], o); out.push(...o); } return { P: out, look: JSON.stringify(R.look) }; };
test('막대마다 게임 속 얼굴이 정말 움직인다: 모양이나 그림이 양쪽 끝에서 저마다 다르다', () => {
  const ids = new Set(FACE_PARTS.filter((p) => p.ends).map((p) => p.id)), fine = (p) => p.ends && (TOON_BARS.has(p.id) || (p.id[0] === 'x' && TOON_BARS.has(p.id.slice(1))) || p.group === 'touch'), wild = (v) => Object.fromEntries(FACE_PARTS.filter((p) => p.ends).map((p, i) => [p.id, (i % 3 === 1 ? -v : v) * FINE]));
  for (const id of TOON_BARS) assert.ok(ids.has(id), id + ' 라는 막대가 없다');
  // 꾸미기 화면이 내놓는 얼굴·눈 막대는 모두 이 얼굴이 알아듣는 것이어야 한다
  const tabs = readFileSync(new URL('../../client/src/ui/facedit.js', import.meta.url), 'utf8').split('const TABS = [')[1].split('\n];')[0], shown = FACE_PARTS.filter((p) => p.ends && (p.group === 'face' || p.group === 'eye') && p.id !== 'hdS' && tabs.includes(`'${p.id}'`)); assert.ok(shown.length > 60); for (const p of shown) assert.ok(fine(p), `${p.id}(${p.name}) 막대는 보이는데 얼굴이 움직이지 않는다`);
  for (const sex of [0, 1]) { const f = plain(sex), P = toon(f);
    for (const p of FACE_PARTS) if (fine(p)) { const a = toon({ ...f, [p.id]: -FINE }), b = toon({ ...f, [p.id]: FINE }), n = Math.max(far(a.P, P.P), far(b.P, P.P)); assert.ok((n > 0.0006 || a.look !== b.look) && n < 0.05, `${p.id} (${sex}) 움직임 ${(n * 1000).toFixed(2)}mm`); }
    for (const v of [-1, 1]) for (const q of toon({ ...f, ...wild(v) }).P) assert.ok(Number.isFinite(q) && Math.abs(q) < 0.35); }
});

test('멀리서 쓰는 성긴 얼굴도 같은 얼굴이다: 삼각형이 엉뚱한 점을 잇지 않는다', () => {
  for (const q of ['f', 'm']) { const F = toonData().faces[q], P = F.pos, area = (L) => { let s = 0; for (let i = 0; i < L.length; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => L[i + k] * 3), u = [0, 1, 2].map((k) => P[b + k] - P[a + k]), v = [0, 1, 2].map((k) => P[c + k] - P[a + k]); if (!F.kind[L[i]]) s += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; } return s; }, full = area(F.lv[0]);
    F.lv.forEach((L, l) => { for (let i = 0; i < L.length; i += 3) { const k = [0, 1, 2].map((c) => F.kind[L[i + c]]); assert.ok(k[0] === k[1] && k[1] === k[2], `${q} ${l} 단계: 다른 조각을 잇는 삼각형`); } const r = area(L) / full; assert.ok(r > 0.8 && r < 1.1, `${q} ${l} 단계의 겉넓이 ${r.toFixed(2)}배`); assert.ok(!l || L.length < F.lv[l - 1].length * 0.6); }); }
});

test('사진을 푸는 자(사람 머리)도 막대마다 움직인다', () => {
  const ids = new Set(FACE_PARTS.filter((p) => p.ends).map((p) => p.id));
  for (const id in BAR) assert.ok(ids.has(id), id + ' 라는 막대가 없다');
  for (const sex of [0, 1]) { const f = plain(sex), P = shape(f);
    for (const p of FACE_PARTS) if (p.ends && (BAR[p.id] || p.group === 'touch')) { const a = shape({ ...f, [p.id]: -FINE }), b = shape({ ...f, [p.id]: FINE }), n = Math.max(far(a, P), far(b, P)); assert.ok(n > 0.006 && n < 1.2, `${p.id} (${sex}) 움직임 ${n.toFixed(4)}dm`); assert.ok(far(a, b) > 0.006, p.id); }
    for (const v of [-1, 1]) for (const q of shape({ ...f, ...Object.fromEntries(FACE_PARTS.filter((p) => p.ends).map((p) => [p.id, v * FINE])) })) assert.ok(Number.isFinite(q) && Math.abs(q) < 3); }
});

test('첫 얼굴·추천·얼굴상·아무 얼굴이 온전한 인물이 된다', () => {
  const list = CLASS_IDS.map((c) => [c, firstFace(c)]); assert.ok(list.every(([, f]) => f.real === 1));
  for (const sex of [0, 1]) { PRESETS.forEach((_, i) => list.push(['archer', usePreset({ ...firstFace('archer'), sex }, i)])); FACE_TYPES.forEach((_, i) => list.push(['mage', useType({ ...firstFace('mage'), sex }, i)])); } for (let i = 0; i < 12; i++) list.push(['mudang', { ...randomFace({ ...firstFace('mudang'), sex: i % 2 }), real: 1 }]);
  for (const [c, f] of list) {
    assert.deepEqual(parseFace(encodeFace(f)), f); const m = createCharacter({ classId: c, look: '1.......' + encodeFace(f) }); assert.ok(m.real?.mesh, c + ' 의 얼굴이 새 결이 아니다'); const g = m.real.mesh.geometry;
    for (const k of ['position', 'normal', 'aBlink', 'skinWeight']) for (const v of g.attributes[k].array) if (!Number.isFinite(v)) assert.fail(`${c}: ${k} 에 수가 아닌 값`);
    const w = g.attributes.skinWeight.array; for (let i = 0; i < w.length; i += 4) assert.ok(Math.abs(w[i] + w[i + 1] + w[i + 2] + w[i + 3] - 1) < 0.02);
    assert.ok(m.mesh.geometry.index.count / 3 + g.index.count / 3 < 80000); m.setExpr('grin'); m.update(0.2); m.dispose();
  }
  const m = createCharacter({ classId: 'mage' }); assert.ok(m.real, '얼굴을 고르지 않은 사람도 새 결'); m.dispose();
  const old = createCharacter({ classId: 'mage', look: '1.......' + encodeFace(refine(defaultFace('mage'))) }); assert.ok(old.real, '예전 그림 얼굴로 지내던 사람도 새 얼굴로 보인다'); old.dispose();
  for (const npc of ['elder', 'smith', 'tailor', 'shaman', 'granny', 'guest_child']) { const q = createCharacter({ npcLook: npc, seed: 1 }); assert.ok(q.real, npc); q.dispose(); }
});

test('추천과 얼굴상은 고른 결·성별을 지키고, 다듬은 자국을 말끔히 비운다', () => {
  const f = { ...firstFace('archer'), t8x: 9, rKi: 7, hair: 5, tall: 6 }, p = plainFace(f), u = useType(f, 2); assert.ok(!p.t8x && !p.rKi && p.hair === 5 && p.tall === 6 && p.real === 1 && p.skin === f.skin);
  assert.ok(u.hair === 5 && u.sex === f.sex && !u.t8x && encodeFace(u) !== encodeFace(p)); assert.equal(usePreset(f, 1).real, 1); assert.equal(usePreset({ ...f, real: 0 }, 1).real, 0);
});

test('사진 맞추기: 아는 얼굴의 자리만 보고 그 얼굴을 되찾는다', () => {
  const R = (y, x) => { const c = Math.cos(y), s = Math.sin(y), a = Math.cos(x), b = Math.sin(x); return [c, 0, s, s * b, a, -c * b, -s * a, b, c * a]; };
  const view = (f, pose, noise = 0) => { const said = predict(f, pose), pts = Array.from({ length: 478 }, () => [0, 0]); let k = 7; const rnd = () => ((k = (k * 16807) % 2147483647) / 2147483647 - 0.5) * noise; for (const [i, p] of said) pts[i] = [500 + p[0] * 180 + rnd(), 480 - p[1] * 180 + rnd(), -p[2] * 180 + rnd()]; for (const i of [10, 152, 33, 263, 1, 234, 454]) assert.ok(said.has(i), '자리 ' + i); return { pts, mood: {} }; };
  const real = { ...plain(1), xjaw: -14, xchin: 12, xnose: 12, nsW: -14, xlipW: 14, lpU: 14, xeyeS: 13, xeyeT: 12, ckW: 10 }, start = plain(1);
  const err = (f) => { const a = predict(real, { R: [1, 0, 0, 0, 1, 0, 0, 0, 1], k: 0.07 }), b = predict(f, { R: [1, 0, 0, 0, 1, 0, 0, 0, 1], k: 0.07 }); let s = 0; for (const [i, p] of a) { const q = b.get(i); s += Math.hypot(p[0] - q[0], p[1] - q[1]); } return s / a.size; };
  const one = solve([view(real, { R: R(0.15, 0.05), k: 0.07 }, 0.8)], start), was = err(start), now = err(wear(start, one.v)); assert.ok(now < was * 0.45 && now < 0.009, `한 장: ${was.toFixed(4)} → ${now.toFixed(4)}dm`);
  const two = solve([view(real, { R: R(0.1, 0), k: 0.07 }, 0.8), view(real, { R: R(-0.7, 0), k: 0.07 }, 0.8)], start); assert.ok(err(wear(start, two.v)) < 0.009); assert.equal(two.poses.length, 2); assert.ok(Math.abs(Math.asin(two.poses[1].R[2]) + 0.7) < 0.08, '고개 방향');
  const got = wear(start, one.v); assert.deepEqual(parseFace(encodeFace(got)), got); assert.ok(got.xlipW > 2 && got.xjaw < 0 && got.xeyeS > 0);
});

test('사진의 빛깔: 살빛은 사람 살빛 안에서, 민머리면 머리색을 두고, 실눈이면 눈동자는 갈래만', () => {
  const now = { skin: '#f0c8a8', hair: '#2b2734', lip: '#d08078', iris: '#2c1d17' }, tone = (o) => ({ skin: toLin('#f0c8a8'), lip: toLin('#d08078'), hair: toLin('#2b2734'), iris: toLin('#3a2a20'), brow: { mass: 0.05, peak: 0.5, rgb: toLin('#4a3830') }, ...o }), f = firstFace('mage');
  const same = matchTone(f, now, [tone()], [tone()]), lum = (h) => toLin(h).reduce((a, b) => a + b); assert.ok(Math.abs(lum(hexOf(same.cSk)) - lum(now.skin)) < 0.12);
  const dark = matchTone(f, now, [tone({ skin: toLin('#8a5a40'), hair: toLin('#6a4a20') })], [tone()]); assert.ok(lum(hexOf(dark.cSk)) < lum(now.skin) * 0.5 && dark.cHr);
  assert.ok(!matchTone(f, now, [tone({ bald: true, hair: toLin('#c0c0c0') })], [tone()]).cHr);
  assert.equal(matchTone(f, now, [tone()], [tone({ iris: toLin('#d0a890') })]).cE1, ''); assert.equal(matchTone(f, now, [tone({ iris: toLin('#5a90d0') })], [tone()]).eyeC, 2);
  const blue = matchTone(f, now, [tone({ skin: toLin('#7080f0') })], [tone()]).cSk, c = toLin(hexOf(blue)); assert.ok(c[0] > c[1] && c[1] > c[2], '파란 불빛에도 살빛'); assert.equal(toHex(toLin('#7a4a2a')), '#7a4a2a');
});

test('인물 그림이 바뀐 뒤 한 번은 침선장 없이 바꾼다. 예전 얼굴은 새 첫 얼굴로 옮긴다', () => {
  const was = { ...defaultFace('mage'), hair: 5, tall: 6, skin: 3, kin: 2, xjaw: 9, nsW: -7, mkS: 3 }, now = parseFace(renewFace(encodeFace(was), 'mage')), first = firstFace('mage', 3);
  assert.ok(now.real && now.hair === 5 && now.tall === 6 && now.skin === 3 && now.kin === 2 && now.xjaw === first.xjaw && now.nsW === (first.nsW | 0) && now.mkS === 0);
  for (const c of CLASS_IDS) for (const sex of [0, 1]) { const n = parseFace(renewFace(encodeFace({ ...defaultFace(c), sex }), c)); assert.ok(n.real && n.sex === sex); }
  const real = encodeFace(firstFace('mage')), next = encodeFace(firstFace('archer')); assert.equal(renewFace(real, 'mage'), real); assert.equal(renewFace('', 'mage'), ''); assert.equal(renewFace('z<', 'mage'), '');
  const world = { now: 1e6, send() {}, sys() {}, savePlayer() {}, broadcastNear() {}, near: () => [], cellSend() {} }, p = { x: 0, z: 0, fv: 0, face: renewFace(encodeFace(was), 'mage'), dress: { sel: {} }, equip: {}, classId: 'mage' };
  const go = (face, npc = '') => { world.now += 5000; try { handleFace(world, p, { face, npc }); } catch { /* 겉모습을 알리는 일은 여기서 보지 않는다 */ } return p.face === face; };
  assert.ok(!go('zz')); assert.ok(go(real)); assert.equal(p.fv, FACE_ERA); assert.ok(!go(next), '두 번째부터는 침선장에게');
  const q = { ...p, fv: 0 }; try { handleFace(world, q, { face: q.face, npc: '' }); } catch { /* 위와 같다 */ } assert.equal(q.fv, FACE_ERA, '그대로 두어도 한 번으로 친다');
});

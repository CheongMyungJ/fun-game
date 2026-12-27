// 화면 쪽의 작은 규칙들: 기기에 적어 두는 자료
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { register } from 'node:module';

const shared = new URL('../../shared/', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, n) => n(s.startsWith('@shared/') ? '${shared}' + s.slice(8) : s, c);`));
globalThis.window ??= {};
const box = new Map();
globalThis.localStorage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, String(v)), removeItem: (k) => box.delete(k) };
const { loadMap, storeMap } = await import('../../client/src/state.js');

test('기기에 적은 묶음은 그대로 돌아오고, 상한 글이면 빈 묶음부터 시작한다', () => {
  assert.deepEqual(loadMap('없는것'), {});
  storeMap('버릇', { wolf: 2, fox: 1 });
  assert.deepEqual(loadMap('버릇'), { wolf: 2, fox: 1 });
  for (const bad of ['[object Object]', 'null', '3', '[1]', '{']) {
    box.set('버릇', bad);
    const m = loadMap('버릇'); m.fox = 1;
    assert.deepEqual(m, { fox: 1 }, bad);
  }
});

const { digest, choose, blame } = await import('../../client/src/bench.js');
test('성능 재기: 프레임 간격에서 평균과 느린 순간을 뽑는다', () => {
  const d = digest([...Array(95).fill(16), ...Array(5).fill(50)]);
  assert.ok(d.fps > 55 && d.fps < 58, `평균 ${d.fps}`);
  assert.equal(d.low, 20);
  assert.ok(d.hitch > 0);
  assert.equal(digest([]).fps, 0);
});
test('성능 재기: 매끈한 것 가운데 가장 높은 품질을 고르고, 발목 잡는 것을 가린다', () => {
  const S = (...v) => v.map(([fps, low], i) => ({ q: ['low', 'mid', 'high', 'mid', 'mid'][i], fps, low }));
  assert.equal(choose(S([60, 58], [59, 50], [57, 45])), 'high');
  assert.equal(choose(S([60, 58], [59, 50], [40, 27])), 'mid');
  assert.equal(choose(S([48, 30], [36, 25], [20, 12])), 'mid', '60 을 못 내면 30 은 지키는 것으로');
  assert.equal(choose(S([20, 10], [12, 8], [8, 5])), 'low');
  assert.match(blame(S([60, 58], [30, 20], [20, 12], [45, 30], [31, 20])), /그래픽 칩/);
  assert.match(blame(S([60, 58], [30, 20], [20, 12], [32, 21], [42, 30])), /그림자/);
  assert.match(blame(S([32, 20], [30, 20], [28, 12], [31, 21], [31, 20])), /계산/);
  assert.equal(blame(S([60, 58], [60, 55], [60, 50], [60, 58], [60, 58])), '');
});

test('창에서 부르는 게임 기능은 모두 게임이 창에 넘겨준 것이다', () => {
  const dir = new URL('../../client/src/', import.meta.url), read = (f) => readFileSync(new URL(f, dir), 'utf8'), src = read('game.js');
  const i = src.indexOf('initPanels({ game: {'), given = src.slice(i + 19, src.indexOf('\n', i)); assert.ok(i > 0);
  for (const f of readdirSync(new URL('ui/', dir)).filter((f) => f.startsWith('p_'))) for (const [, k] of read('ui/' + f).matchAll(/ctx\.game\??\.(\w+)/g)) assert.match(given, new RegExp(`[{,] ${k}:`), `${f}: ctx.game.${k}`);
});

// 창을 다시 그릴 때마다 나타나는 효과가 되풀이되면 화면이 깜빡여 보인다
test('쉴 새 없이 오는 소식에는 창을 다시 그리지 않고, 대화창의 나타나는 효과는 이야기가 바뀔 때만 돈다', () => {
  const read = (f) => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
  const often = [...read('server/game/player.js').matchAll(/\(msg \|\|= \{ t: 'me' \}\)\.(\w+)/g)].map((m) => m[1]);
  const vitals = read('client/src/ui/panels.js').match(/const VITALS = new Set\(\[(.*?)\]\)/)[1];
  assert.ok(often.length >= 4);
  for (const k of often) assert.ok(vitals.includes(`'${k}'`), `초마다 오는 ${k}`);
  for (const [, sel] of read('client/src/ui/talk.css').replace(/\/\*[^]*?\*\//g, '').matchAll(/([^{}]+)\{[^{}]*animation:\s*tk-(?:in|rise)/g)) assert.match(sel, /\.fresh|\.pn-talk/, sel.trim());
});

// 손쓰기 단추: 낚시·채집·길들이기를 하는 동안에는 동료의 ‘이야기’가 끼어들지 않는다(입질 때 당기려다 대화가 열렸다)
test('낚시하거나 말을 길들이는 동안, 또 싸우는 동안에는 이야기 단추가 나오지 않는다', () => {
  const read = (f) => readFileSync(new URL('../../client/src/' + f, import.meta.url), 'utf8');
  assert.match(read('player.js'), /if \(!it && !this\.game\.acts\.on && !this\.fishing && !this\.game\.hands && !ent\.beast && !ent\.horse\?\.van\) it = this\.game\.tale\.interact\(\)/);
  assert.match(read('tale.js').match(/\n  interact\(\) \{[^]*?\n  \}/)[0], /bossEnt \|\|.*foughtAt/);
});

// 화면 모양: 서로 다른 화면이 같은 이름의 틀을 쓰면 한쪽 모양이 다른 쪽을 덮는다(친구 창이 얼굴 꾸미기 틀에 덮여 닫기 단추까지 막힌 적이 있다)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const SRC = new URL('../../client/src/', import.meta.url).pathname;
const files = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(d, e.name)) : e.name.endsWith('.css') ? [path.join(d, e.name)] : []));
const SAME = new Set(['.bar']);      // 어디서나 같은 뜻으로 쓰는 것

test('한 이름의 틀은 한 파일에서만 정한다', () => {
  const where = new Map();
  for (const f of files(SRC)) for (const [, sel, body] of fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!/(^|;)\s*(position|display|inset|width|height|padding)\s*:/.test(body) || /^\s*(display: none|visibility: hidden)( !important)?;?\s*$/.test(body)) continue;
    for (const s of sel.split(',').map((x) => x.trim())) if (/^\.[a-zA-Z][\w-]*$/.test(s) && !SAME.has(s)) (where.get(s) || where.set(s, new Set()).get(s)).add(path.relative(SRC, f));
  }
  assert.ok(where.size > 300, `읽은 이름 ${where.size}가지`);
  assert.deepEqual([...where].filter(([, v]) => v.size > 1).map(([k, v]) => `${k}: ${[...v].join(', ')}`), []);
});

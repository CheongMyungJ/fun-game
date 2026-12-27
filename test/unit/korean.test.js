// 게임에 한자가 섞이지 않는가, 글자 대신 쓰는 표식이 빠짐없이 있는가, 현판의 한글이 제대로 풀리는가
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { SKILLS, CLASSES, kitOf } from '../../shared/classes.js';
import { BOONS } from '../../shared/boons.js';
import { PASSIVES } from '../../shared/growth.js';
import { DUNGEONS } from '../../shared/dungeons.js';
import { FIELD_EVENTS } from '../../shared/fieldevents.js';
import { LOOK_SLOTS } from '../../shared/looks.js';
import { NPCS } from '../../shared/world.js';
import { mark, hasMark, MARKS } from '../../client/src/ui/marks.js';
import { hangul } from '../../client/src/models/hangul.js';
import { josa } from '../../shared/josa.js';

const root = path.resolve(import.meta.dirname, '../..');
const HANJA = /[\u2e80-\u2fdf\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/;

test('화면과 코드에 한자가 없다', () => {
  const bad = [];
  for (const dir of ['client/src', 'client/public', 'client/index.html', 'shared', 'server']) {
    const at = path.join(root, dir), list = fs.statSync(at).isFile() ? [at] : fs.readdirSync(at, { recursive: true }).map((f) => path.join(at, f));
    for (const f of list) {
      if (!/\.(js|css|html|svg|webmanifest)$/.test(f)) continue;
      fs.readFileSync(f, 'utf8').split('\n').forEach((l, i) => { if (HANJA.test(l)) bad.push(`${path.relative(root, f)}:${i + 1}`); });
    }
  }
  assert.deepEqual(bad, []);
});

test('기술·가호·직업·던전마다 표식이 있다', () => {
  const need = [...Object.keys(SKILLS), ...Object.keys(CLASSES).map((k) => 'c_' + k), ...Object.keys(BOONS).map((k) => 'b_' + k), ...Object.keys(PASSIVES).map((k) => 'p_' + k),
    ...Object.keys(DUNGEONS).map((k) => 'd_' + k), ...Object.keys(FIELD_EVENTS).map((k) => 'e_' + k), ...LOOK_SLOTS.map((k) => 's_' + k)];
  assert.deepEqual(need.filter((k) => !hasMark(k)), []);
  for (const k of MARKS) { const s = mark(k); assert.match(s, /<(path|circle|ellipse)/, k); assert.doesNotMatch(s, /undefined|NaN/, k); }
  // 한 직업 안에서 같은 그림이 겹치면 단추를 헷갈린다
  for (const c of Object.values(CLASSES)) {
    const two = kitOf(c.id, 1), sets = [[...c.skills, c.ult, 'dodge', 'c_' + c.id, 'w_' + two.weapon], [...two.skills, two.ult, 'dodge', 'w_' + two.weapon, 'c_' + c.id]];
    for (const k of sets) { const l = k.map((x) => mark(x)); assert.ok(k.every(hasMark), c.id); assert.equal(new Set(l).size, l.length, c.id); }
  }
});

test('화면 코드가 부르는 도장 그림이 모두 있다', () => {
  const ui = path.join(root, 'client/src/ui'), miss = [];
  for (const f of fs.readdirSync(ui).filter((x) => x.endsWith('.js'))) {
    const t = fs.readFileSync(path.join(ui, f), 'utf8');
    for (const m of t.matchAll(/(?:seal: |mark\(|para\()'([a-z_]+)'[,) }]/g)) if (!m[1].endsWith('_') && !hasMark(m[1])) miss.push(`${f}: ${m[1]}`);
  }
  assert.deepEqual(miss, []);
  assert.ok(NPCS.some((n) => hasMark('n_' + n.look)));
});

test('현판 글씨: 글자마다 획이 있고 칸을 벗어나지 않는다', () => {
  for (const text of ['호랑이언덕', '산신각', '솔바람', '언덕지기', '주막', '등불을켜면길이열린다']) {
    const l = hangul(text);
    assert.equal(l.length, text.length);
    for (const segs of l) { assert.ok(segs.length >= 3, text); for (const s of segs) for (const v of s) assert.ok(Math.abs(v) <= 1.05, `${text} ${v}`); }
  }
  // 문파 이름은 사람이 짓는다: 어떤 한글이든, 로마자와 숫자도 현판에 새길 수 있어야 한다
  for (let i = 0xac00; i < 0xac00 + 11172; i++) { const [l] = hangul(String.fromCharCode(i)); assert.ok(l.length >= 2 && l.every((s) => s.length === 4 && s.every((v) => Math.abs(v) < 1.25)), String.fromCharCode(i)); }
  for (const c of 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcxyz0123456789') { const [l] = hangul(c); assert.ok(l.length >= 2 && l.every((s) => s.every((v) => Math.abs(v) <= 1)), c); }
});

test('표식의 이름(sym)을 다른 화면 요소가 함께 쓰지 않는다', () => {
  // 예전에 이름이 겹쳐 장터 화면이 1.3em 으로 줄어든 적이 있다
  assert.match(mark(MARKS[0]), /class="ic sym"/);
  const ui = path.join(root, 'client/src/ui'), bad = [];
  for (const f of fs.readdirSync(ui).filter((x) => x.endsWith('.js') && x !== 'marks.js')) {
    for (const m of fs.readFileSync(path.join(ui, f), 'utf8').matchAll(/class(?:: |=)['"`]([^'"`]*)/g)) if (m[1].split(/\s+/).includes('sym')) bad.push(`${f}: ${m[1]}`);
  }
  assert.deepEqual(bad, []);
});

test('조사는 받침에 맞게 붙고, 모르는 조사가 와도 멈추지 않는다', () => {
  assert.equal(josa('늑대', '이'), '늑대가'); assert.equal(josa('산군', '으로'), '산군으로'); assert.equal(josa('방울', '으로'), '방울로');
  assert.equal(josa('늑대', '에게'), '늑대에게'); assert.equal(josa('산군', 'constructor'), '산군constructor'); assert.equal(josa('산군'), '산군');
});

// 타격감: 판정 모양, 타격음, 미리 맞추기와 서버 답의 짝
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { inShape } from '../../shared/geom.js';
import { CLASSES, getAction } from '../../shared/classes.js';
import { bake, SOUNDS, VARIANTS, seeded } from '../../client/src/hitsound.js';

// 클라이언트 코드가 쓰는 '@shared' 별칭과 브라우저 전역을 흉내 낸다
const shared = new URL('../../shared/', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, n) => n(s.startsWith('@shared/') ? '${shared}' + s.slice(8) : s, c);`));
globalThis.window ??= {};
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const I = await import('../../client/src/impact.js');

test('판정 모양: 부채꼴·원·고리·직선', () => {
  const arc = { shape: 'arc', range: 3, angle: 120 };
  assert.ok(inShape(arc, 0, 0, 0, 0, 2.5, 0.5));
  assert.ok(!inShape(arc, 0, 0, 0, 0, -2, 0.5), '등 뒤는 맞지 않는다');
  assert.ok(!inShape(arc, 0, 0, 0, 0, 5, 0.5), '멀면 맞지 않는다');
  assert.ok(inShape(arc, 0, 0, Math.PI / 2, 2, 0, 0.5), '바라보는 쪽을 따라 돈다');
  assert.ok(inShape({ shape: 'circle', rad: 2 }, 0, 0, 0, 2.3, 0, 0.5));
  assert.ok(!inShape({ shape: 'circle', rad: 2 }, 0, 0, 0, 2.6, 0, 0.5));
  assert.ok(inShape({ shape: 'rect', len: 6, wid: 2 }, 0, 0, 0, 0.8, 5, 0.4));
  assert.ok(!inShape({ shape: 'rect', len: 6, wid: 2 }, 0, 0, 0, 2, 5, 0.4));
});

test('타격음: 크기가 고르고, 닿자마자 가장 크게 터진다', () => {
  for (const [name, sp] of Object.entries(SOUNDS)) for (let v = 0; v < VARIANTS; v++) {
    const sr = 44100, a = bake(sp, sr, seeded(v + 1), 1 + (v - 1) * 0.05);
    let peak = 0;
    for (const x of a) { assert.ok(Number.isFinite(x), name); peak = Math.max(peak, Math.abs(x)); }
    assert.ok(peak > 0.5 && peak <= 1, `${name} 크기 ${peak}`);
    const half = a.findIndex((x) => Math.abs(x) > peak / 2) / sr * 1000;
    assert.ok(half < 6, `${name} 는 ${half.toFixed(1)}ms 만에 터진다`);
    assert.ok(Math.abs(a[a.length - 1]) < 0.02, `${name} 끝이 뚝 끊긴다`);
  }
});

test('세기: 센 기술일수록 묵직하고, 멈춤은 길어도 0.13초를 넘지 않는다', () => {
  assert.ok(I.powerOf({ mult: 0.8 }) < I.powerOf({ mult: 2 }));
  assert.ok(I.powerOf({ mult: 2 }) < I.powerOf({ mult: 2, kb: 3 }));
  for (const c of Object.values(CLASSES)) for (const k of [...c.skills]) for (const h of getAction(c.id, k)?.hits || []) {
    const p = I.powerOf(h);
    assert.ok(p >= 0.15 && p <= 1);
    assert.ok(I.stopOf(p) <= 0.13);
  }
  assert.ok(I.powerFromKey('swordsman', 'sw_tiger') > I.powerFromKey('swordsman', 'b0'));
});

// 화면·소리 대신 부른 횟수만 세는 가짜 게임
function fakeGame() {
  const n = { strike: 0, sound: 0, freeze: 0 }, nop = () => {};
  const model = { flash: nop, play: nop, update: nop };
  const mon = (id, x, z, more = {}) => ({ id, kind: 'm', x, z, y: 0, r: 0, height: 1.4, radius: 0.6, hp: 100, mid: 'boar', lv: 1, def: { radius: 0.6, look: { arch: 'quad' } }, model, windupUntil: 0, ...more });
  const me = { id: 'me', kind: 'p', x: 0, z: 0, y: 0, r: 0, radius: 0.5, height: 1.8, model, dead: false, windupUntil: 0 };
  const map = new Map();
  const ents = { me, map, clock: 10, hitReact: nop, freeze: () => n.freeze++, canHit: (e) => e.kind === 'm' && !e.dead && !e.def.ghost && !e.deck === !me.deck };
  const game = {
    ents, n, mon, me,
    player: { cls: CLASSES.swordsman, stunned: () => false, action: null },
    fx: { strike: () => n.strike++, hold: nop }, sfx: { hit: () => n.sound++, duck: nop },
    cam: { yaw: 0, kick: nop, tilt: nop, addShake: nop, punch: nop },
  };
  return game;
}
const basic = getAction('swordsman', 'b0'), pal = { main: '#fff', core: '#fff' };

test('미리 맞추기: 닿는 적에게만 바로 반응하고, 서버 답과 한 번씩 짝을 이룬다', () => {
  const g = fakeGame(), near = g.mon(1, 0, 1.6), far = g.mon(2, 0, 9), back = g.mon(3, 0, -2);
  for (const e of [near, far, back]) g.ents.map.set(e.id, e);
  I.predictArea(g, g.me, basic, basic.hits[0], 0, 0, null, null, pal, {});
  assert.equal(g.n.strike, 1);
  assert.ok(g.n.sound > 0);
  assert.equal(near.pre.length, 1);
  assert.ok(!far.pre && !back.pre);
  assert.equal(I.takePredicted(near, 'sw_spin'), null, '다른 기술의 답과는 짝이 아니다');
  assert.ok(I.takePredicted(near, basic.id));
  assert.equal(I.takePredicted(near, basic.id), null, '한 번 쓴 기록은 없어진다');
});

test('미리 맞추기: 구르기로 끊었거나 쓰러졌거나 기절했으면 하지 않는다', () => {
  const g = fakeGame(); g.ents.map.set(1, g.mon(1, 0, 1.6));
  I.predictArea(g, g.me, basic, basic.hits[0], 0, 0, null, null, pal, { cut: true });
  g.player.stunned = () => true;
  I.predictArea(g, g.me, basic, basic.hits[0], 0, 0, null, null, pal, {});
  g.player.stunned = () => false; g.me.dead = true;
  I.predictArea(g, g.me, basic, basic.hits[0], 0, 0, null, null, pal, {});
  assert.equal(g.n.strike, 0);
});

test('층이 다른 상대는 맞지 않는다: 거북의 등과 땅', () => {
  const g = fakeGame(), e = g.mon(1, 0, 1.6); g.ents.map.set(1, e); e.deck = true;
  I.predictArea(g, g.me, basic, basic.hits[0], 0, 0, null, null, pal, {});
  assert.equal(g.n.strike, 0);
  g.me.deck = true; I.predictArea(g, g.me, basic, basic.hits[0], 0, 0, null, null, pal, {});
  assert.equal(g.n.strike, 1);
});

test('서버 답이 먼저 와서 울렸으면 거듭 울리지 않는다', () => {
  const g = fakeGame(), e = g.mon(1, 0, 1.6); g.ents.map.set(1, e);
  I.noteServed(e, basic.id);
  I.predictArea(g, g.me, basic, basic.hits[0], 0, 0, null, null, pal, {});
  assert.equal(g.n.strike, 0);
  I.predictArea(g, g.me, basic, basic.hits[0], 0, 0, null, null, pal, {});
  assert.equal(g.n.strike, 1, '다음 한 대는 다시 울린다');
});

test('칼보다 먼저 온 서버 답은 닿을 때까지만 기다린다', () => {
  const g = fakeGame(), e = g.mon(1, 0, 1.6), t = basic.hits[0].t;
  assert.equal(I.untilContact(g, e, basic.id), 0, '쓰고 있는 동작이 없으면 기다리지 않는다');
  g.player.action = { k: basic.id, def: basic, at: g.ents.clock - t + 0.08 };
  assert.ok(Math.abs(I.untilContact(g, e, basic.id) - 0.08) < 1e-6);
  g.player.action.at = g.ents.clock - t + 0.5;
  assert.equal(I.untilContact(g, e, basic.id), 0, '너무 이르면 다른 까닭이니 바로 보여 준다');
  g.player.action.at = g.ents.clock - t - 0.05;
  assert.equal(I.untilContact(g, e, basic.id), 0);
});

test('쓰러뜨림: 맞은 쪽으로 날아가고, 우두머리는 자리를 지킨다', () => {
  const g = fakeGame(), e = g.mon(1, 0, 1.6, { last: { dx: 0, dz: 1, p: 0.4, at: 10, mine: true } });
  assert.ok(I.launch(g, e) > 0);
  assert.ok(e.fvz > 4 && Math.abs(e.fvx) < 1e-9 && e.hvy > 2);
  const b = g.mon(2, 0, 1.6, { boss: true, last: { dx: 0, dz: 1, p: 1, at: 10 } });
  assert.equal(I.launch(g, b), 0);
  assert.equal(b.fvz, undefined);
});

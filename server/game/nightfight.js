// 밤의 뱃속(던전 'night')의 방 둘과 어둑시니와의 싸움(shared/nightfight.js)
//   run.night { m 어둑시니, size 0..5, st: fight|split|end, hold, gazeAt, gaze, blackAt, black, splits, fakes, real }
import { NIGHT, STONES, driftAt } from '../../shared/nightfight.js';
import { roomPos } from '../../shared/dungeons.js';
import { createMonster, removeMonster, hazard, setMv } from './monsters.js';
import { breakPose } from './effects.js';
import { damagePlayer } from './combat.js';
import { looking, darken } from './miri.js';
import { setProp } from './pawns.js';
import { mareOn, mareEnd } from './mare.js';
import { say, line, goal, prop, alive, trap, call, clear, win } from './dungeon.js';
import { r2 } from './util.js';

const sec = (s) => s * 1000, PI2 = Math.PI * 2;
const tell = (world, run, k, o) => say(world, run, { s: 'nt', k, ...o });

// ---------------------------------------------------------------- 별자리 잇기
export const dipper = {
  start(world, run, st) {
    const [x, z] = roomPos(run.dun, run.room), D = NIGHT.dipper;
    st.rounds = run.hard ? D.hard : D.rounds; st.round = 0; st.miss = 0; st.on = new Map(); st.done = 0; st.lockUntil = Infinity;
    st.stones = STONES.map(([dx, dz], i) => prop(world, run, 'starstone', x + dx, z + dz, { rad: 0, name: String(i) }));
    const [id, n] = st.def.guard; call(world, run, run.room, id, n);
    st.phase = 'guard';
    goal(world, run, { txt: '먼저 별돌을 지키는 놈들을 물리치세요', sub: '별돌 일곱이 북두칠성처럼 놓여 있습니다' });
  },
  kill(world, run, st) { if (st.phase === 'guard' && !run.mons.size) this.show(world, run, st, true); },
  show(world, run, st, fresh) {
    const D = NIGHT.dipper, n = st.rounds[st.round];
    if (fresh) { st.seq = []; while (st.seq.length < n) { const k = Math.floor(Math.random() * STONES.length); if (!st.seq.includes(k)) st.seq.push(k); } st.miss = 0; }
    st.phase = 'show'; st.step = 0; st.on.clear();
    for (const e of st.stones) if (e.s) setProp(world, e, 0);
    const wait = sec(D.wait), end = world.now + wait + sec(D.show) * n;
    st.lockUntil = end;
    tell(world, run, 'show', { seq: st.seq, ids: st.stones.map((e) => e.id), at: world.now + wait, gap: D.show });
    goal(world, run, { txt: '별이 반짝이는 차례를 외우세요', sub: `별자리 ${st.round + 1}/${st.rounds.length}` });
    world.schedule(end, () => { if (run.st !== st || st.done || st.phase !== 'show') return; st.phase = 'walk'; for (const { p } of alive(run)) st.on.set(p.id, this.at(st, p)); this.ask(world, run, st); });      // 이미 돌 위에 서 있던 이는 내려섰다가 다시 밟아야 한다
  },
  ask(world, run, st) {
    goal(world, run, { txt: '반짝인 차례대로 별돌을 밟으세요', n: st.step, of: st.seq.length, sub: `별자리 ${st.round + 1}/${st.rounds.length}` });
    if (st.miss >= NIGHT.dipper.help) tell(world, run, 'hint', { id: st.stones[st.seq[st.step]].id });
  },
  // 다시 들어온 사람도 차례를 볼 수 있게 처음부터 다시 보여 준다
  sync(world, run, st) { if (st.phase === 'walk' || st.phase === 'show') { st.phase = 'rest'; world.schedule(world.now + 3000, () => { if (run.st === st && !st.done) this.show(world, run, st, false); }); } },
  at: (st, p) => st.stones.findIndex((e) => Math.hypot(e.x - p.x, e.z - p.z) < NIGHT.dipper.rad),
  tick(world, run, st, now) {
    if (st.phase !== 'walk' || st.done) return;
    for (const { p } of alive(run)) {
      const i = this.at(st, p), was = st.on.get(p.id) ?? -1;
      if (i === was) continue;
      st.on.set(p.id, i);
      if (i < 0 || st.stones[i].s) continue;
      if (i === st.seq[st.step]) {
        setProp(world, st.stones[i], 1); st.step++;
        tell(world, run, 'step', { id: st.stones[i].id, n: st.step, ok: 1 });
        if (st.step < st.seq.length) { this.ask(world, run, st); continue; }
        if (++st.round >= st.rounds.length) { tell(world, run, 'joined', { ids: st.seq.map((k) => st.stones[k].id), end: 1 }); return clear(world, run, '북두칠성이 어둠 속에 길을 냈습니다'); }
        tell(world, run, 'joined', { ids: st.seq.map((k) => st.stones[k].id) });
        st.phase = 'rest'; world.schedule(now + 1600, () => { if (run.st === st) this.show(world, run, st, true); });
        return;
      }
      st.miss++; st.phase = 'rest';
      tell(world, run, 'step', { id: st.stones[i].id, ok: 0 });
      line(world, run, '차례가 틀렸습니다! 별이 모두 꺼지고 어둠이 솟구칩니다.');
      for (const { p: q } of alive(run)) trap(world, q, NIGHT.dipper.slip);
      const [id, n] = st.def.foe; if (run.mons.size < 5) call(world, run, run.room, id, n, 0, { all: 1 });
      world.schedule(now + 1800, () => { if (run.st === st) this.show(world, run, st, false); });
      return;
    }
  },
};

// ---------------------------------------------------------------- 떠도는 별빛
export const drift = {
  start(world, run, st) {
    const D = NIGHT.drift, [x, z] = roomPos(run.dun, run.room);
    st.x = x; st.z = z; st.seed = Math.random(); st.at = world.now + sec(D.warn); st.until = st.at + sec(D.sec); st.next = st.at + 1500; st.i = 0; st.burn = st.at;
    tell(world, run, 'drift', { x: r2(x), z: r2(z), sd: r2(st.seed), at: st.at, end: st.until });
    goal(world, run, { txt: '떠도는 별빛 안에서 버티세요', sub: '빛 밖은 숨이 막히고, 요괴도 빛 밖에서는 잘 다치지 않습니다', until: st.until });
  },
  // 다시 들어온 사람에게 빛이 어디 있는지 알려 준다
  sync(world, run, st, p) { world.send(p, { t: 'dun', s: 'nt', k: 'drift', x: r2(st.x), z: r2(st.z), sd: r2(st.seed), at: st.at, end: st.until }); p.graceUntil = Math.max(p.graceUntil, world.now + 6000); },
  spot: (st, now) => { const [dx, dz] = driftAt((now - st.at) / 1000, st.seed); return [st.x + dx, st.z + dz]; },
  tick(world, run, st, now) {
    if (now < st.at || st.done) return;
    const D = NIGHT.drift, [x, z] = this.spot(st, now), inn = (e, pad) => Math.hypot(e.x - x, e.z - z) < D.rad + pad;
    if (now >= st.until) { for (const m of run.mons) m.armor = 0; tell(world, run, 'drift', { end: 0 }); return clear(world, run, '별빛이 방 안에 가득 찼습니다'); }
    for (const m of run.mons) m.armor = inn(m, m.def.radius) ? 0 : D.armor;
    if (now >= st.burn) {
      st.burn = now + 1000;
      for (const { p } of alive(run)) if (!inn(p, 0.4)) damagePlayer(world, 0, p, Math.max(1, Math.round(p.stats.mhp * D.burn * (run.hard ? 1.25 : 1))));
    }
    if (now >= st.next && now < st.until - 6000) {
      st.next = now + sec(st.def.every);
      const [id, n] = st.def.foe[st.i++ % st.def.foe.length];
      if (run.mons.size < st.def.most) call(world, run, run.room, id, n, 0, { all: 1 });
    }
  },
};

// ---------------------------------------------------------------- 어둑시니
const phase = (s) => Math.min(2, s.splits);
function setSize(world, run, n) {
  const s = run.night, m = s.m;
  n = Math.max(0, Math.min(NIGHT.size, n));
  if (n === s.size) return;
  const up = n > s.size; s.size = n;
  m.atkMul = 1 + NIGHT.sizeAtk * n; m.grow = (n * NIGHT.sizeThick) / 0.4;      // grow: miri.js 의 단단함(thick)과 같은 셈
  m.form = n; world.sendNear(m, { t: 'form', id: m.id, f: n });
  tell(world, run, 'size', { n, up: up ? 1 : 0 });
}
function hold(world, s, until) { const m = s.m; m.cur = null; m.forced = -1; m.state = 'chase'; s.hold = until; m.gcd = until + 500; setMv(world, m, 0); }
const show = (world, run) => goal(world, run, { txt: '어둑시니를 쓰러뜨리세요', sub: '눈을 뜨려 하면 등을 돌리세요. 마주 보면 커집니다' });

export function start(world, run, m) {
  const now = world.now;
  run.night = { m, size: 0, st: 'fight', hold: now + sec(NIGHT.introSec), gazeAt: now + sec(12), gaze: null, blackAt: 0, black: null, splits: 0, fakes: [], last: 0, until: 0 };
  const s = run.night;
  m.brain = (_, t) => t < s.hold || s.st === 'split';
  show(world, run); tell(world, run, 'intro', { id: m.id, dur: NIGHT.introSec });
  for (const { p } of alive(run)) p.graceUntil = Math.max(p.graceUntil, s.hold);
  world.schedule(now + sec(NIGHT.introSec) + 300, () => { if (!m.dead) line(world, run, '“나를 보아라. 올려다보아라. 그러면 나는 하늘만큼 커질 것이다.”'); });
}
export function tick(world, run, now) {
  const s = run.night;
  if (s?.st === 'end' && now >= s.until) return win(world, run);
  if (!s || s.m.dead) return;
  const m = s.m;
  if (s.st === 'split') return splitTick(world, run, now);
  if (now < m.brokenUntil) return;
  if (s.gaze) { if (now >= s.gaze.at) stare(world, run); return; }
  if (s.black) { if (now >= s.black.at) blackout(world, run); return; }
  if (s.splits < NIGHT.split.at.length && m.hp <= m.mhp * NIGHT.split.at[s.splits]) return split(world, run, now);
  if (!s.last && m.hp <= m.mhp * NIGHT.last.at) return lastStars(world, run);
  if (m.state !== 'chase' || now < s.hold || mareOn(m, now)) return;
  const ph = phase(s);
  if (now >= s.gazeAt) {
    const G = NIGHT.gaze; s.gazeAt = now + sec(G.every[ph] + G.warn);
    s.gaze = { at: now + sec(G.warn) }; hold(world, s, s.gaze.at + 700);
    tell(world, run, 'gaze', { at: s.gaze.at });
    line(world, run, '어둑시니가 눈을 뜹니다! 등을 돌리세요!');
  } else if (s.blackAt && now >= s.blackAt) startBlack(world, run, now);
}
// 눈을 마주친 만큼 커진다. 아무도 보지 않으면 쪼그라들며 비틀거린다
function stare(world, run) {
  const s = run.night, m = s.m, G = NIGHT.gaze, hit = [];
  s.gaze = null;
  const list = alive(run);
  for (const { p } of list) if (looking(p, m.x, m.z, G.ang)) { hit.push(p.id); trap(world, p, G.pct * (run.hard ? 1.15 : 1)); darken(world, p, G.dark); }
  tell(world, run, 'stare', { hit });
  if (hit.length) { setSize(world, run, s.size + 1); return; }
  if (!list.length) return;
  setSize(world, run, s.size - 2);
  line(world, run, '아무도 보아 주지 않자 어둑시니가 쪼그라듭니다! 지금입니다!');
  weaken(world, run, G.weak, G.frail);
}
function weaken(world, run, dur, frail) {
  const s = run.night, m = s.m, seq = s.seq = (s.seq || 0) + 1;
  s.hold = 0; breakPose(world, m, dur); m.frail = frail + (s.last ? NIGHT.last.frail : 0);
  world.schedule(world.now + sec(dur), () => { if (s.seq === seq) m.frail = s.last ? NIGHT.last.frail : 0; });
}
// 불이 모두 꺼진다: 남은 별빛 셋 가운데 하나는 놈의 눈이다
function startBlack(world, run, now) {
  const s = run.night, B = NIGHT.black, [cx, cz] = roomPos(run.dun, run.room), n = run.hard ? 4 : 3, a0 = Math.random() * PI2, lie = Math.floor(Math.random() * n);
  s.blackAt = now + sec(B.every[phase(s)] + B.warn);
  const pools = Array.from({ length: n }, (_, i) => { const a = a0 + (i / n) * PI2 + (Math.random() - 0.5) * 0.5, d = 7 + Math.random() * 6; return [r2(cx + Math.sin(a) * d), r2(cz + Math.cos(a) * d), i === lie ? 1 : 0]; });
  s.black = { at: now + sec(B.warn), pools };
  hold(world, s, s.black.at + 500);
  tell(world, run, 'black', { at: s.black.at, pools });
  line(world, run, '불빛이 모두 꺼집니다! 별빛 속으로 들어가세요. 깜박이는 것은 눈입니다!');
}
function blackout(world, run) {
  const s = run.night, B = NIGHT.black, { pools } = s.black; s.black = null;
  let bad = 0;
  for (const { p } of alive(run)) {
    const q = pools.find(([x, z]) => Math.hypot(p.x - x, p.z - z) < B.rad);
    if (q && !q[2]) continue;
    trap(world, p, (q ? B.lie : B.pct) * (run.hard ? 1.12 : 1)); bad++;
  }
  tell(world, run, 'blackout', {});
  if (bad) setSize(world, run, s.size + 1);
}
// 그림자를 나눈다: 가슴에 별빛이 비치는 하나만 진짜다
function split(world, run, now) {
  mareEnd(world, run.night.m);
  const s = run.night, m = s.m, S = NIGHT.split, [cx, cz] = roomPos(run.dun, run.room), n = S.n[run.hard ? 1 : 0];
  s.st = 'split'; s.splits++; s.until = 0; m.cur = null; m.forced = -1; m.hazSeq++; m.diving = true; m.state = 'chase'; setMv(world, m, 0);
  tell(world, run, 'sink', { id: m.id });
  line(world, run, '어둑시니가 그림자를 나눕니다! 가슴에 별빛이 비치는 놈을 치세요!');
  goal(world, run, { txt: '진짜 어둑시니를 찾아 치세요', sub: '삼킨 별은 숨기지 못합니다. 가슴이 희미하게 빛나는 하나' });
  world.schedule(now + sec(S.warn), () => {
    if (m.dead || !world.runs.has(run.id)) return;
    const a0 = Math.random() * PI2, real = Math.floor(Math.random() * n), face = (e) => { e.r = Math.atan2(cx - e.x, cz - e.z); };
    s.fakes = [];
    for (let i = 0; i < n; i++) {
      const x = cx + Math.sin(a0 + (i / n) * PI2) * S.r, z = cz + Math.cos(a0 + (i / n) * PI2) * S.r;
      if (i === real) { world.moveEnt(m, x, z); face(m); world.markMoved(m); m.diving = false; continue; }
      const f = createMonster(world, { ...m.def, fake: true, attacks: [], hp: 1, xp: 0, gold: [0, 0], drops: [], eq: { p: 0, tier: 1 }, marks: undefined, still: true, scaled: m.def.scaled + ':f' }, x, z, { run });
      f.fake = true; f.awake = true; f.state = 'chase'; f.brain = () => true; f.poiseMax = 0; face(f); run.mons.add(f); s.fakes.push(f);
    }
    s.hp0 = m.hp; s.until = world.now + sec(S.sec);
    tell(world, run, 'split', { at: s.until, ids: s.fakes.map((f) => f.id) });
  });
}
const clearFakes = (world, run) => { for (const f of run.night.fakes) if (!f.dead) removeMonster(world, f); run.night.fakes = []; };
function splitTick(world, run, now) {
  const s = run.night, m = s.m, S = NIGHT.split;
  if (!s.until) return;
  const hit = s.hp0 - m.hp >= m.mhp * S.need;
  if (!hit && now < s.until) return;
  clearFakes(world, run); s.st = 'fight'; s.until = 0; m.gcd = now + 1200;
  s.gazeAt = now + sec(hit ? 12 : 8); s.blackAt = now + sec(hit ? 20 : 15); m.haste = [1, 1.1, 1.2][phase(s)]; m.phase = 1;
  tell(world, run, 'merge', { ok: hit ? 1 : 0 });
  show(world, run);
  if (hit) { setSize(world, run, s.size - 1); line(world, run, '진짜를 찾았습니다! 어둑시니가 비틀거립니다!'); return weaken(world, run, S.weak, NIGHT.gaze.frail); }
  line(world, run, '그림자들이 한꺼번에 덮쳐 옵니다!');
  for (const { p } of alive(run)) trap(world, p, S.pct * (run.hard ? 1.15 : 1));
  setSize(world, run, s.size + 1);
}
// 헛그림자를 쳤다: 그 자리가 터진다
export function fakeDown(world, run, m) {
  tell(world, run, 'fake', { x: r2(m.x), z: r2(m.z) });
  hazard(world, m, { mult: 1.25, after: true }, m.x, m.z, 4.4, 0.9, new Map());
}
// 삼켜졌던 일곱 별이 어둠을 찢고 나온다
function lastStars(world, run) {
  const s = run.night, m = s.m;
  s.last = 1; m.haste = NIGHT.last.haste; m.frail = NIGHT.last.frail;
  setSize(world, run, 0);
  tell(world, run, 'stars', {});
  line(world, run, '삼켜졌던 일곱 별이 어둠을 찢고 새어 나옵니다! 이제 끝낼 때입니다!');
  breakPose(world, m, 3);
}
export function kill(world, run) { const s = run.night; if (!s || s.st === 'end') return;
  s.st = 'end'; s.until = world.now + sec(NIGHT.endSec); clearFakes(world, run);
  for (const { p } of alive(run)) p.graceUntil = Math.max(p.graceUntil, s.until);
  tell(world, run, 'end', { x: r2(s.m.x), z: r2(s.m.z), dur: NIGHT.endSec });
  goal(world, run, { txt: '일곱 별이 제자리로 돌아갑니다' });
}

// 첫 범과의 싸움(던전 '하늘 마루'). 해와 달의 빛을 바꿔 들며 겨루고, 범이 줄을 타고 달아나면 성한 동아줄을 골라 뒤쫓아 올라가 줄을 끊는다.
//   run.sky  { m 범, st, until, hue 두른 빛(m.hue 와 같다), gauge 스며든 빛, climbs 지금까지 오른 횟수, waves, burst, ropes, ... }
//   st: sleep 기다린다 → intro 일어난다 → fight 겨룬다 → climb 줄을 타고 달아난다 → fall 떨어진다 → fight … → end 쓰러졌다
//   mem.light 그 사람이 든 빛, mem.was 바로 앞의 빛, mem.lightAt 바꾼 때, mem.up 줄을 타는 중
import { SKY, HUE_NAME, other, sectorHue, noteRow } from '../../shared/skyfight.js';
import { roomPos, inRoom } from '../../shared/dungeons.js';
import { createMonster, removeMonster, killMonster, hazard, engage, setMv } from './monsters.js';
import { breakPose, gainRage } from './effects.js';
import { damagePlayer } from './combat.js';
import { BUDGET_CAP } from './player.js';
import { stopLife } from './life.js';
import { mareOn, mareEnd } from './mare.js';
import { gridOf } from './aoi.js';
import { say, line, goal, prop, drop, alive, trap, tuned, win } from './dungeon.js';
import { r2, normAngle } from './util.js';
import { josa } from '../../shared/josa.js';

const sec = (s) => s * 1000;
const tell = (world, run, k, o) => say(world, run, { s: 'sk', k, ...o });
const walkers = (run) => alive(run).filter((x) => !x.up);
const now0 = (world) => world.now;

// ---------------------------------------------------------------- 빛
// 그 사람이 hue 의 빛을 들고 있다고 볼 수 있는가(막 바꾼 때는 앞의 빛도 쳐준다)
const lit = (mem, hue, now) => mem.light === hue || (mem.was === hue && now - mem.lightAt < sec(SKY.grace));
export function handleLight(world, p, msg) {
  const run = p.run, mem = p.mem, now = now0(world);
  if (!run?.sky || p.dead || (msg.v !== 1 && msg.v !== 2)) return;
  if (msg.v === mem.light || now - mem.lightAt < sec(mem.up ? SKY.climbCd : SKY.swapCd) - 120) return world.send(p, { t: 'dun', s: 'sk', k: 'light', id: p.id, v: mem.light, no: 1 });
  mem.was = mem.light; mem.light = msg.v; mem.lightAt = now;
  tell(world, run, 'light', { id: p.id, v: mem.light });
}
// 범을 벨 때의 배율. 0 이면 빛과 상관없다(비틀거리는 동안은 빛이 꺼진다)
export function tone(world, p, m) {
  if (!m.hue || !p.mem || world.now < m.brokenUntil) return 0;
  const behind = m.split && Math.abs(normAngle(Math.atan2(p.x - m.x, p.z - m.z) - m.r)) > Math.PI / 2;
  return lit(p.mem, other(behind ? other(m.hue) : m.hue), world.now) ? 1 : -1;
}
// 빛이 실린 공격이 닿았다: 같은 빛이면 스며들고(true), 아니면 false. w: 차오르는 양
export function soak(world, p, hue, w = SKY.soak.hit) {
  const run = p.run, mem = p.mem;
  if (!run?.sky || !hue || p.dead || !lit(mem, hue, world.now)) return false;
  gainRage(world, p, 5);
  tell(world, run, 'soak', { id: p.id, h: hue });
  const s = run.sky;
  if (s.st !== 'fight' || world.now < s.m.brokenUntil) return true;
  s.gauge = Math.min(SKY.full, s.gauge + w / Math.max(1, alive(run).length * 0.75));
  if (s.gauge < SKY.full) { if (world.now > s.gaugeAt) { s.gaugeAt = world.now + 120; tell(world, run, 'gauge', { n: Math.round(s.gauge) }); } return true; }
  s.gauge = 0; s.waves.length = 0; s.burst = null;
  tell(world, run, 'flood', { id: p.id });
  line(world, run, '넘친 빛이 첫 범을 삼켰습니다! 지금입니다!');
  breakPose(world, s.m, SKY.breakSec);
  return true;
}
const harm = (world, run, p, hue, w, pct) => { if (!soak(world, p, hue, w)) trap(world, p, pct * (run.hard ? 1.15 : 1)); };

// 싸움이 벌어진 동안 들머리는 구름으로 닫힌다: 들어올 수는 있어도 나갈 수는 없다. 범도 싸움터를 벗어나지 않는다
export const shut = (run) => !!run?.sky && run.sky.st !== 'sleep' && run.sky.st !== 'end';
export function barred(p, x, z) {
  const run = p.run, mem = p.mem;
  if (!shut(run) || !mem) return false;
  if (!inRoom(run.dun, 1, p.x, p.z, -0.7)) mem.in = 0; else if (inRoom(run.dun, 1, p.x, p.z, 0.5)) mem.in = 1;
  return !!mem.in && !inRoom(run.dun, 1, x, z, -0.7);
}

// ---------------------------------------------------------------- 시작
export function setup(world, run) {
  const [x, z] = roomPos(run.dun, 1), m = createMonster(world, tuned(world, run, 'firsttiger'), x, z - 6, { run });
  m.r = 0; m.state = 'chase'; m.awake = true; m.diving = true;
  run.mons.add(m);
  run.sky = { m, x, z, st: 'sleep', until: 0, gauge: 0, gaugeAt: 0, climbs: 0, turnAt: 0, turnTo: 0, spAt: 0, spN: 0, waves: [], burst: null, ropes: [], rainAt: 0, last: 0 };
  m.brain = (_, now) => run.sky.st !== 'fight' || now < run.sky.hold;
  m.tint = () => (m.split && Math.random() < 0.5 ? other(m.hue) : m.hue);
  for (const x of run.mem) Object.assign(x, { light: 1, was: 0, lightAt: 0, up: null });
}
export function start(world, run) {
  const s = run.sky;
  s.st = 'intro'; s.until = world.now + sec(SKY.introSec);
  goal(world, run, { txt: '첫 범이 눈을 뜹니다' });
  tell(world, run, 'intro', { dur: SKY.introSec });
}
// 다시 들어온 이에게 지금 모습을 알린다
export function sync(world, run, p) {
  const s = run.sky;
  p.mem.up = null; p.mem.light ||= 1;
  world.send(p, { t: 'dun', s: 'sk', k: 'sync', st: s.st, id: s.m.id, h: s.m.hue || 0, sp: s.m.split ? 1 : 0, n: Math.round(s.gauge), l: run.mem.filter((x) => x.p).map((x) => [x.p.id, x.light]) });
  tell(world, run, 'light', { id: p.id, v: p.mem.light });
}
const ph = (s) => Math.min(2, s.climbs);
function told(world, run) {
  const s = run.sky;
  goal(world, run, s.m.split ? { txt: '첫 범의 앞뒤 빛을 보고 베세요', sub: '앞과 뒤가 다른 빛입니다. 선 자리와 반대되는 빛을 드세요' } : { txt: '첫 범과 반대되는 빛으로 베세요', sub: '같은 빛을 들면 놈의 공격이 스며듭니다' });
}
function fight(world, run) {
  const s = run.sky, m = s.m, now = world.now;
  s.st = 'fight'; m.diving = false; m.state = 'chase'; m.cur = null; m.forced = -1; m.gcd = now + 900; s.hold = 0;
  if (!m.hue) m.hue = 1;
  s.turnAt = now + sec(SKY.turn[ph(s)]); s.turnTo = 0; s.spAt = now + sec(s.climbs ? 7 : 11);
  m.haste = [1, 1.12, 1.25][ph(s)]; m.phase = s.climbs ? 1 : 0;
  coat(world, run);
  const t = walkers(run)[0]?.p; if (t) engage(world, m, t);
  told(world, run);
}
const coat = (world, run) => { const m = run.sky.m; tell(world, run, 'coat', { h: m.hue, sp: m.split ? 1 : 0 }); };

// ---------------------------------------------------------------- 큰 재주
// 제자리에 멈춰 서서 재주를 부린다. 그동안은 마음껏 벨 수 있다
function hold(world, run, dur) { const s = run.sky, m = s.m; m.cur = null; m.forced = -1; m.state = 'chase'; s.hold = world.now + sec(dur); m.gcd = s.hold + 500; setMv(world, m, 0); }
const SPECIAL = {
  // 해와 달의 물결이 번갈아 퍼진다
  wave(world, run, now) {
    const s = run.sky, W = SKY.wave, n = [2, 3, 4][ph(s)], h = Math.random() < 0.5 ? 1 : 2;
    hold(world, run, W.warn + 0.4);
    for (let i = 0; i < n; i++) { const w = { x: s.m.x, z: s.m.z, h: i % 2 ? other(h) : h, at: now + sec(W.warn + i * W.gap), r: 0 }; s.waves.push(w); tell(world, run, 'wave', { x: r2(w.x), z: r2(w.z), h: w.h, at: w.at }); }
  },
  // 바닥이 해와 달의 조각으로 갈라져 터진다. 마지막에는 넷으로 갈라져 두 번 터지고, 두 번째에는 빛이 뒤바뀐다
  sector(world, run, now) {
    const s = run.sky, S = SKY.sector, n = ph(s) > 1 ? 4 : 2, twice = ph(s) > 0, a = Math.random() * Math.PI * 2;
    hold(world, run, S.warn);
    s.burst = { a, n, at: [now + sec(S.warn), ...(twice ? [now + sec(S.warn + S.gap)] : [])], i: 0 };
    tell(world, run, 'sector', { x: r2(s.x), z: r2(s.z), a: r2(a), n, at: s.burst.at });
  },
  // 해나 달 하나만 남고 하늘이 닫힌다. 남은 빛을 들고 있지 않으면 크게 다친다
  eclipse(world, run, now) {
    const s = run.sky, h = Math.random() < 0.5 ? 1 : 2;
    hold(world, run, SKY.eclipse.warn);
    s.ecl = { h, at: now + sec(SKY.eclipse.warn) };
    tell(world, run, 'eclipse', { h, at: s.ecl.at });
    line(world, run, h === 1 ? '해가 달을 삼킵니다! 해의 빛을 드세요!' : '달이 해를 삼킵니다! 달의 빛을 드세요!');
  },
};
const ORDER = [['wave'], ['sector', 'wave'], ['eclipse', 'sector', 'wave']];

function specials(world, run, now, dt) {
  const s = run.sky, W = SKY.wave;
  for (const w of s.waves) {
    if (now < w.at) continue;
    const r1 = ((now - w.at) / 1000) * W.speed, r0 = Math.max(0, r1 - W.speed * dt - W.thick * 0.5);
    for (const { p } of walkers(run)) { const d = Math.hypot(p.x - w.x, p.z - w.z); if (d > r0 && d <= r1 + W.thick * 0.5 && !(w.seen ||= new Set()).has(p.id)) { w.seen.add(p.id); harm(world, run, p, w.h, SKY.soak.wave, W.pct); } }
    if (r1 > W.far) w.done = 1;
  }
  if (s.waves.some((w) => w.done)) s.waves = s.waves.filter((w) => !w.done);
  const b = s.burst;
  if (b && now >= b.at[b.i]) {
    for (const { p } of walkers(run)) harm(world, run, p, sectorHue(b.a, b.n, p.x - s.x, p.z - s.z, b.i), SKY.soak.sector, SKY.sector.pct);
    if (++b.i >= b.at.length) s.burst = null;
  }
  if (s.ecl && now >= s.ecl.at) { const h = s.ecl.h; s.ecl = null; for (const { p } of walkers(run)) harm(world, run, p, h, SKY.soak.eclipse, SKY.eclipse.pct); }
}

// ---------------------------------------------------------------- 줄 타기
function flee(world, run) {
  const s = run.sky, m = s.m, now = world.now, C = SKY.climb;
  mareEnd(world, m); s.st = 'climb'; s.until = now + sec(C.sec); s.waves.length = 0; s.burst = s.ecl = null; s.rainAt = now + 3600; s.cutAt = 0;
  m.cur = null; m.forced = -1; m.hazSeq++; m.state = 'chase'; m.diving = true; m.stunUntil = 0; m.brokenUntil = 0; m.poise = 0;
  setMv(world, m, 0); world.moveEnt(m, s.x, s.z);
  tell(world, run, 'flee', { x: r2(s.x), z: r2(s.z), in: C.ropeIn });
  line(world, run, s.climbs ? '첫 범이 다시 줄을 붙듭니다!' : '첫 범이 하늘로 줄을 타고 달아납니다!');
  world.schedule(now + sec(C.ropeIn), () => {
    if (!world.runs.has(run.id) || s.st !== 'climb') return;
    const a = Math.random() * Math.PI * 2;
    s.ropes = [['rope_ok', a], ['rope_bad', a + Math.PI * (0.8 + Math.random() * 0.4)]].map(([type, b]) => {
      const x = s.x + Math.sin(b) * C.r, z = s.z + Math.cos(b) * C.r;
      const e = prop(world, run, type, x, z, { r: b, rad: 0.8, hold: 0.35, can: (p) => (p.mem?.up ? '이미 줄을 타고 있습니다.' : ''), use: (p) => (type === 'rope_ok' ? grab(world, run, p, e) : snap(world, run, p, e)) });
      return e;
    });
    goal(world, run, { txt: '성한 동아줄을 잡고 오르세요', sub: '금빛 보푸라기가 이는 줄이 성한 줄입니다', until: s.until });
  });
}
function snap(world, run, p, e) {
  const s = run.sky;
  if (s.st !== 'climb') return;
  tell(world, run, 'snap', { id: p.id, x: r2(e.x), z: r2(e.z) });
  s.ropes = s.ropes.filter((r) => r !== e);
  drop(world, run, e);
  line(world, run, `썩은 줄이 끊어져 ${josa(p.name, '이')} 떨어졌습니다!`);
  world.schedule(world.now + 700, () => { if (p.run === run && !p.dead) damagePlayer(world, 0, p, Math.max(1, Math.round(p.stats.mhp * SKY.climb.snap))); });
}
function grab(world, run, p, e) {
  const s = run.sky, mem = p.mem, now = world.now, C = SKY.climb;
  if (s.st !== 'climb' || p.dead || mem.up) return;
  stopLife(world, p, null);
  mem.up = { i: 0, hit: 0, at: now + sec(C.first), seq: noteRow(C.notes), x: e.x, z: e.z };
  // 줄 위에서는 움직임도 기술도 받지 않고, 다치지 않는다
  p.budget = BUDGET_CAP; p.pullUntil = p.stunUntil = s.until + 6000; p.graceUntil = s.until + 6000; p.mv = 0;
  if (p.curCast) p.cutCast = { seq: p.curCast.seq, before: p.curCast.cancelAt };
  p.x = e.x + Math.sin(e.r) * 0.7; p.z = e.z + Math.cos(e.r) * 0.7; p.r = normAngle(e.r + Math.PI);
  gridOf(world, p).update(p);
  tell(world, run, 'up', { id: p.id, x: r2(p.x), z: r2(p.z), r: r2(p.r), seq: mem.up.seq, at: mem.up.at });
}
// 줄에서 내려놓는다. k: slip 미끄러져 떨어졌다, down 스르르 내려온다
function release(world, run, mem, k) {
  const p = mem.p, up = mem.up;
  mem.up = null;
  if (!p || !up) return;
  const now = world.now;
  p.pullUntil = now + 900; p.stunUntil = now + 700; p.graceUntil = now + 1500; p.budget = BUDGET_CAP;
  tell(world, run, 'down', { id: p.id, x: r2(p.x), z: r2(p.z), w: k });
}
export function leave(world, run, mem) { const p = mem.p; if (mem.up && p) { p.pullUntil = p.stunUntil = p.graceUntil = 0; } mem.up = null; }

function climbing(world, run, now) {
  const s = run.sky, C = SKY.climb;
  for (const mem of run.mem) {
    const u = mem.up, p = mem.p;
    if (!u) continue;
    if (!p || p.dead) { mem.up = null; continue; }
    if (u.top) continue;
    const at = u.at + u.i * sec(C.every);
    if (now < at + sec(C.late)) continue;
    const c = u.seq[u.i++], ok = mem.light === c || (mem.was === c && mem.lightAt > at - 100);
    if (ok) u.hit++; else { p.hp = Math.max(1, p.hp - p.stats.mhp * C.slip); world.sendVitals(p); world.sendHp(p); }
    tell(world, run, 'step', { id: p.id, i: u.i - 1, ok: ok ? 1 : 0, n: u.hit });
    if (u.hit >= C.need) { u.top = 1; s.cutAt ||= now + 1000; s.cutter = p; tell(world, run, 'top', { id: p.id }); } else if (u.i >= u.seq.length) release(world, run, mem, 'slip');
  }
  if (s.cutAt && now >= s.cutAt) return cut(world, run, s.cutter);
  if (!s.cutAt && now >= s.until) return fail(world, run);
  // 위에서 돌덩이처럼 빛을 떨군다
  if (now >= s.rainAt && !s.cutAt) {
    s.rainAt = now + 2500;
    for (const { p } of walkers(run)) hazard(world, s.m, { mult: 0.8, hue: Math.random() < 0.5 ? 1 : 2 }, p.x, p.z, 3.2, 1.15, new Map());
  }
}
function clearRopes(world, run) { for (const e of run.sky.ropes) drop(world, run, e); run.sky.ropes = []; }
function cut(world, run, p) {
  const s = run.sky, m = s.m;
  s.st = 'fall'; s.until = world.now + 1300; s.cutter = p; s.climbs++;
  tell(world, run, 'cut', { id: p?.id || 0, x: r2(s.x), z: r2(s.z), in: 1.3 });
  line(world, run, p ? `${josa(p.name, '이')} 첫 범의 줄을 끊었습니다!` : '첫 범의 줄이 끊어졌습니다!');
  goal(world, run, { txt: '떨어진 첫 범을 몰아치세요' });
  void m;
}
function crash(world, run) {
  const s = run.sky, m = s.m, now = world.now, p = s.cutter && !s.cutter.gone ? s.cutter : null;
  clearRopes(world, run);
  for (const mem of run.mem) release(world, run, mem, 'down');
  if (s.climbs > 1) m.split = true;
  fight(world, run);
  const dmg = Math.round(m.mhp * SKY.cutDmg);
  m.hp = Math.max(1, m.hp - dmg);
  if (p) m.dmgBy.set(p.id, (m.dmgBy.get(p.id) || 0) + dmg);
  world.sendNear(m, { t: 'hit', s: p?.id || 0, g: m.id, d: dmg, c: 1, hp: Math.ceil(m.hp) });
  m.frail = SKY.frail; s.gauge = 0;
  breakPose(world, m, SKY.downSec);
  s.turnAt = m.brokenUntil + sec(SKY.turn[ph(s)]); s.spAt = m.brokenUntil + 5000;
  world.schedule(now + sec(SKY.downSec), () => { m.frail = 0; });
}
// 아무도 줄을 끊지 못했다: 하늘의 빛을 베어 먹고 기운을 차린다
function fail(world, run) {
  const s = run.sky, m = s.m;
  clearRopes(world, run);
  for (const mem of run.mem) release(world, run, mem, 'slip');
  s.climbs++;
  if (s.climbs > 1) m.split = true;
  m.hp = Math.min(m.mhp, m.hp + m.mhp * SKY.heal); world.sendHp(m);
  tell(world, run, 'back', { x: r2(s.x), z: r2(s.z) });
  line(world, run, '첫 범이 하늘의 빛을 베어 먹고 기운을 차렸습니다!');
  fight(world, run);
  SPECIAL.eclipse(world, run, world.now);
}

// ---------------------------------------------------------------- 틱
export function tick(world, run, st, now) {
  const s = run.sky, m = s.m, dt = Math.min(0.2, (now - (s.last || now)) / 1000); s.last = now;
  if (s.st === 'intro') { if (now >= s.until) { m.hue = 1; fight(world, run); line(world, run, '첫 범이 해의 빛을 둘렀습니다. 달의 빛을 드세요!'); } return; }
  if (s.st === 'climb') return climbing(world, run, now);
  if (s.st === 'fall') { if (now >= s.until) crash(world, run); return; }
  if (s.st === 'end') { if (now >= s.until) win(world, run); return; }
  if (s.st !== 'fight' || m.dead) return;
  specials(world, run, now, dt);
  if (now < m.brokenUntil) return;
  if (s.climbs < SKY.climbAt.length && m.hp <= m.mhp * SKY.climbAt[s.climbs]) return flee(world, run);
  // 두른 빛이 바뀐다
  if (s.turnTo && now >= s.turnAt) { m.hue = s.turnTo; s.turnTo = 0; s.turnAt = now + sec(SKY.turn[ph(s)]); coat(world, run); }
  else if (!s.turnTo && now >= s.turnAt - sec(SKY.turnWarn)) { s.turnTo = other(m.hue); tell(world, run, 'turn', { h: s.turnTo, in: SKY.turnWarn }); }
  if (now >= s.spAt && !mareOn(m, now) && m.state === 'chase' && !s.ecl && !s.burst && !s.waves.length) {
    const list = ORDER[ph(s)];
    s.spAt = now + sec(SKY.special[ph(s)]);
    SPECIAL[list[s.spN++ % list.length]](world, run, now);
  }
}
export function kill(world, run, st, m) {
  const s = run.sky;
  if (m !== s.m || s.st === 'end') return;
  s.st = 'end'; s.until = world.now + sec(SKY.endSec); s.waves.length = 0; s.burst = s.ecl = null;
  clearRopes(world, run);
  for (const mem of run.mem) release(world, run, mem, 'down');
  for (const o of [...run.mons]) if (o !== m && !o.dead) removeMonster(world, o);
  for (const { p } of alive(run)) p.graceUntil = Math.max(p.graceUntil, s.until);
  tell(world, run, 'end', { dur: SKY.endSec, x: r2(m.x), z: r2(m.z) });
  goal(world, run, { txt: `${HUE_NAME[1]}와 ${HUE_NAME[2]}이 제자리로 돌아갑니다` });
}

// 확인용(/room): 다음 차례로 건너뛴다
export function skip(world, run, p) {
  const s = run.sky, m = s.m;
  if (s.st === 'intro') s.until = 0;
  else if (s.st === 'climb') { s.cutAt = 1; s.cutter = p; } else if (s.st === 'fight') { if (s.climbs < 2) { m.hp = Math.min(m.hp, Math.round(m.mhp * SKY.climbAt[s.climbs])); m.brokenUntil = 0; world.sendHp(m); } else { m.hp = 0; m.dmgBy.set(p.id, m.mhp); killMonster(world, m, p); } }
}

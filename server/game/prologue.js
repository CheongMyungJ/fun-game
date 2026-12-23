// 첫 장면 '쫓기는 밤'(shared/prologue.js). 혼자만의 격자에서 산군에게 쫓기며 조작을 배운다. 시련과 같은 run 을 쓴다(run.pro)
//   wait(화면이 준비되기를 기다림) → 1 달리기 → 2 공격 → 3 구르기 → 4 필살기 → 5 마무리 장면 → 마을
//   여기서는 쓰러지지 않는다. 산군은 스스로 생각하지 않고 아래의 lead 가 시키는 대로 움직인다(monsters.js 의 brain)
import { PRO, GATE, STEP_AT, roadPos, roadAt } from '../../shared/prologue.js';
import { MONSTERS } from '../../shared/monsters.js';
import { COMBAT, STAMINA_MAX, RUN_SPEED } from '../../shared/constants.js';
import { CLASSES } from '../../shared/classes.js';
import { MATES } from '../../shared/mates.js';
import { ST_STUN, ST_BROKEN } from '../../shared/protocol.js';
import { createMonster, startAttack, stepToward, setMv } from './monsters.js';
import { createPawn, removePawn } from './pawns.js';
import { nextRunId, openGrid, closeRun, backHome } from './trial.js';
import { addXp } from './rewards.js';

const say = (world, run, obj) => { const p = run.mem[0]?.p; if (p) world.send(p, { t: 'pro', ...obj }); };
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const SWIPE = 0, POUNCE = [1, 2, 3];      // 산군의 공격 번호: 할퀴기, 덮치기(갈수록 빨라진다)

// 접속하자마자 부른다. 아직 배우는 중이면 무대를 연다
export function proJoinWorld(world, p) {
  if (!p.pro || p.run || p.room || p.dead) return;
  if (world.runs.size >= 200) return finishAt(world, p);
  const mem = { cid: p.charId, name: p.name, p, boons: {}, down: false, left: 0 };
  const run = { id: nextRunId(), grid: openGrid(), pro: true, state: 'wait', step: p.pro, until: world.now + PRO.wait * 1000, pausedAt: 0, mons: new Set(), mem: [mem], boss: null, at: world.now, pets: [] };
  world.runs.set(run.id, run);
  world.runByChar.set(p.charId, run);
  p.run = run; p.mem = mem; p.phoenixUsed = true;
  p.ret = { x: p.x, z: p.z, r: p.r };
  const [x, z, r] = roadPos(STEP_AT[run.step]);
  world.teleport(p, x, z, r, run.grid);
  refill(world, p);
  const [tx, tz, tr] = roadPos(run.step === 1 ? PRO.tiger : run.step === 2 ? PRO.hold : STEP_AT[run.step] - 11, run.step === 1 ? 4 : 0);
  const m = run.boss = createMonster(world, MONSTERS.sangun_dark, tx, tz, { run });
  m.awake = true; m.state = 'chase'; m.r = tr; m.target = p.id; m.poiseMax = 0;
  m.brain = (_, now, dt) => lead(world, run, m, now, dt);
  run.mons.add(m);
  say(world, run, { s: 'in', n: run.step, m: m.id });
}
function refill(world, p) {
  p.hp = p.stats.mhp; p.mp = p.stats.mmp; p.sta = STAMINA_MAX;
  world.sendVitals(p); world.sendHp(p);
}

// 화면이 준비되었거나 장면을 다 보았다
export function handleProGo(world, p) {
  const run = p.run;
  if (!run?.pro) return;
  if (run.state === 'wait') begin(world, run, run.step);
  else if (run.step === 5) finish(world, p, 'done');
}
export function handleProSkip(world, p) { if (p.run?.pro) finish(world, p, 'skip'); }

function begin(world, run, n) {
  const p = run.mem[0].p, now = world.now, m = run.boss;
  run.state = 'on'; run.step = n; run.at = now; run.until = Infinity;
  if (n < 5) p.pro = n;
  Object.assign(run, { act: '', far: roadAt(p.x, p.z).d, leapt: 0, seen: 0, ranAt: 0, wave: 0, good: 0, tries: 0, from: 0, next: now, hit: 0 });
  if (n === 4) refill(world, p); else { p.sta = STAMINA_MAX; world.sendVitals(p); }
  m.cur = null; m.state = 'chase';
  if (n === 5) { m.stunUntil = 0; world.setSt(m, 0); }
  say(world, run, { s: 'step', n });
  if (n === 1) run.next = now + 5000;      // 조작을 찾는 동안은 으르렁거리기만 한다
  if (n === 3) { run.act = 'tear'; run.next = now + 700; }
  if (n === 5) run.until = now + 26000;
  world.savePlayer(p);
}

// 매 틱(trial.js 의 updateTrials)
export function updatePro(world, run, now) {
  const p = run.mem[0]?.p;
  if (!p) return closeRun(world, run);
  if (run.state === 'wait') { if (now >= run.until) begin(world, run, run.step); return; }
  const at = roadAt(p.x, p.z);
  if (at.off > PRO.far && run.step < 5) { const [x, z, r] = roadPos(at.d); world.teleport(p, x, z, r); say(world, run, { s: 'lost' }); }
  run.far = Math.max(run.far, at.d);
  if (run.step === 1) { if (at.d > PRO.pass) begin(world, run, 2); }
  else if (run.step === 2) fightImps(world, run, p, now);
  else if (run.step === 4) stirUlt(world, run, p, now);
  else if (run.step === 5 && now >= run.until) finish(world, p, 'done');
}

// ---------------------------------------------------------------- 2 공격: 졸개 하나, 그다음 둘
function fightImps(world, run, p, now) {
  if (run.act === 'done') { if (now >= run.next) begin(world, run, 3); return; }
  if (now < run.next || run.pets.some((x) => !x.dead)) return;
  if (run.wave === 2) { run.act = 'done'; run.next = now + 1500; say(world, run, { s: 'cut' }); return; }
  if (!run.wave && now < run.at + 900) return;
  const at = run.wave++ ? PRO.imps.slice(1) : PRO.imps.slice(0, 1), back = Math.max(0, run.far - PRO.imps[0][0] + 6);
  run.pets = at.map(([d, off]) => {
    const [x, z, r] = roadPos(d + back, off), m = createMonster(world, { ...MONSTERS.imp, aggro: 40, leash: 99, drops: [], eq: { p: 0 }, gold: [0, 0] }, x, z, { run });
    m.awake = true; m.r = r + Math.PI; m.state = 'chase'; m.target = p.id; m.gcd = now + 1300;
    run.mons.add(m);
    return m;
  });
  run.next = now + 600;
  say(world, run, { s: 'imps', n: run.pets.length });
}
export function proKill(world, m) {
  const run = m.run, p = run.mem[0]?.p;
  if (p && run.step === 2) say(world, run, { s: 'felled', left: run.pets.filter((x) => !x.dead).length, w: run.wave });
}

// ---------------------------------------------------------------- 4 필살기: 솔이의 화살에 산군이 비틀거리는 틈
function stirUlt(world, run, p, now) {
  const m = run.boss;
  p.lastCombatAt = now;      // 망설이는 동안 기세가 식지 않게
  // 산군이 한 걸음 물러나 다시 노린다(사람과 겹쳐 서지 않게)
  if (!run.act && now > run.at + 500 && m.state === 'chase') {
    run.act = 'back';
    const r = dist(m, p) > 0.5 ? Math.atan2(m.x - p.x, m.z - p.z) : m.r + Math.PI;
    startAttack(world, m, { x: p.x + Math.sin(r) * 6.5, z: p.z + Math.cos(r) * 6.5 }, POUNCE[2], now);
    run.next = m.cur.at + 900;
  } else if (run.act === 'back' && now >= run.next && m.state === 'chase') {
    run.act = 'open';
    const [x, z, r] = roadPos(roadAt(p.x, p.z).d + 14, 1), sol = MATES.sol;
    run.sol = createPawn(world, { kind: 'e', type: 'guest', name: sol.name, classId: sol.cls, look: sol.look[0], x, z, r: r + Math.PI, hp: 0, safe: true, bait: false, run, grid: run.grid });
    m.stunUntil = now + 1e9; m.cur = null;
    world.setSt(m, m.st | ST_STUN | ST_BROKEN);
    say(world, run, { s: 'arrow', id: run.sol.id });
    run.next = now + 1100;
  } else if (run.act === 'open' && now >= run.next) {
    // 기세를 채워 준다. 빗나갔으면 다시 채워 준다
    run.next = now + 3500;
    if (!run.hit && p.rage < COMBAT.rageMax && now >= p.actReadyAt) {
      p.rage = COMBAT.rageMax; p.sent.rage = p.rage; delete p.cds[CLASSES[p.classId].ult];
      world.send(p, { t: 'me', rage: p.rage }); world.send(p, { t: 'cd', k: CLASSES[p.classId].ult, until: 0 });
      say(world, run, { s: 'ready' });
    }
  }
  if (run.hit && now > run.hit + 1700) begin(world, run, 5);
  else if (now > run.at + 60000) begin(world, run, 5);
}
// 산군이 맞았다(combat.js). 필살기에 맞으면 검은 기운이 흩어진다
export function proHit(world, m, kind) { const run = m.run; if (m === run.boss && run.step === 4 && kind === 'ult' && !run.hit) run.hit = world.now; }

// ---------------------------------------------------------------- 산군의 움직임. true 면 여기서 다 정했다(보통 몬스터의 생각을 건너뛴다)
function lead(world, run, m, now, dt) {
  const p = run.mem[0]?.p;
  if (m.state === 'windup' || (m.state === 'recover' && now < m.until)) return false;
  m.state = 'chase';
  if (run.step === 3 && run.act === 'judge') judge(world, run, p, now);
  if (!p || run.state === 'wait' || run.step >= 4) { face(world, m, p); return true; }
  const d = dist(m, p), go = (x, z, v) => { if (stepToward(world, m, x, z, v, dt)) setMv(world, m, 0); };
  if (run.step === 1) {
    // 비스듬히 뒤에서 바싹 뒤따르되 달리는 사람은 잡지 못한다(5초마다 쪽을 바꾼다). 멈추면 할퀸다
    if (run.far > run.seen + 0.3) { run.seen = run.far; run.ranAt = now; }
    if (run.leapt < PRO.pounce.length && run.far >= PRO.pounce[run.leapt]) { run.leapt++; startAttack(world, m, p, POUNCE[2], now); return false; }
    if (now - run.ranAt < 600) {
      const yaw = roadPos(run.far)[2], side = Math.floor((now - run.at) / 5000) % 2 ? -3.3 : 3.3, x = p.x - Math.sin(yaw) * 4 + Math.cos(yaw) * side, z = p.z - Math.cos(yaw) * 4 - Math.sin(yaw) * side, g = Math.hypot(m.x - x, m.z - z);
      go(x, z, g > 9 ? 11 : g > 2.5 ? RUN_SPEED * 1.12 : RUN_SPEED * 0.98);
    } else if (d < 3.8 && now >= run.next) { run.next = now + 2400; startAttack(world, m, p, SWIPE, now); return false; } else if (d > (now < run.at + 5000 ? 6.5 : 3)) go(p.x, p.z, d > 14 ? 11 : 4.6); else face(world, m, p);
    return true;
  }
  if (run.step === 2) {
    // 금줄 앞을 서성인다. 고개로 되돌아가면 할퀴어 쫓는다
    if (d < 4.5 && now >= run.next) { run.next = now + 2400; startAttack(world, m, p, SWIPE, now); return false; }
    const side = Math.floor((now - run.at) / 2600) % 2 ? 1 : -1, [x, z] = roadPos(PRO.hold, side * 5);
    if (Math.hypot(m.x - x, m.z - z) > 0.6) go(x, z, Math.hypot(m.x - x, m.z - z) > 12 ? 9 : 2.6); else face(world, m, p);
    return true;
  }
  // 3 구르기: 금줄을 끊고(tear) 뒤따르다(run) 머리 위를 넘어 앞을 막고(over) 덮친다(judge 로 결과를 본다)
  if (now < run.next) { if (run.act === 'run' && d > 4) go(p.x, p.z, d > 9 ? 10 : 5.5); else face(world, m, p); return true; }
  if (run.act === 'tear') { const [x, z] = roadPos(GATE + 1); run.act = 'run'; run.next = now + 3300; startAttack(world, m, { x, z }, POUNCE[2], now); return false; }
  if (run.act === 'run') { const [x, z] = roadPos(roadAt(p.x, p.z).d + PRO.block); run.act = 'over'; run.next = now + 2000; startAttack(world, m, { x, z }, POUNCE[2], now); say(world, run, { s: 'over' }); return false; }
  run.act = 'judge'; run.from = now; run.tries++;
  p.sta = STAMINA_MAX; world.sendVitals(p);
  startAttack(world, m, p, POUNCE[Math.min(2, run.good)], now);
  say(world, run, { s: 'dodge', n: run.good, sec: (m.cur.at - now) / 1000 });
  return false;
}
function face(world, m, p) {
  setMv(world, m, 0);
  if (!p) return;
  const r = Math.atan2(p.x - m.x, p.z - m.z);
  if (Math.abs(r - m.r) > 0.06) { m.r = r; world.markMoved(m); }
}
// 덮치기를 굴러서 피했나
function judge(world, run, p, now) {
  const rolled = p.lastDodgeAt >= run.from, ok = rolled && !(run.hurtAt >= run.from);
  if (ok) run.good++;
  say(world, run, { s: 'judged', ok: ok ? 1 : 0, rolled: rolled ? 1 : 0, left: PRO.need - run.good });
  run.act = 'over'; run.next = now + (ok ? 1100 : 1700);
  if (run.good >= PRO.need || run.tries >= PRO.tries) begin(world, run, 4);
}

// 맞은 피해를 고쳐 준다(combat.js 의 damagePlayer): 정해진 몫만 아프고, 바닥 밑으로는 내려가지 않는다
export function proHurt(world, p, srcId) {
  const run = p.run, boss = srcId === run.boss?.id;
  if (boss) run.hurtAt = world.now;
  const low = p.stats.mhp * PRO.floor, dmg = Math.max(1, Math.min(Math.round(p.stats.mhp * (boss ? PRO.hurt.tiger : PRO.hurt.imp)), Math.floor(p.hp - low)));
  if (p.hp - dmg < low) p.hp = low + dmg;
  return dmg;
}

// ---------------------------------------------------------------- 끝
function finish(world, p, why) {
  detach(world, p.run, p.mem);
  p.pro = 0; p.rage = 0;
  backHome(world, p);
  world.send(p, { t: 'me', rage: 0 });
  world.send(p, { t: 'pro', s: 'end', why });
  finishAt(world, p);
}
function finishAt(world, p) { p.pro = 0; refill(world, p); addXp(world, p, PRO.xp); world.savePlayer(p); }
function detach(world, run, mem) {
  world.runByChar.delete(mem.cid);
  if (run.sol) removePawn(world, run.sol);
  mem.p = null; run.mem = [];
  closeRun(world, run);
}
export const proLeaveWorld = (world, p) => detach(world, p.run, p.mem);

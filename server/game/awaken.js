// 직업 각성의 마지막 관문 '그림자 겨루기'. 산군의 제단에서 나와 똑같이 센 그림자와 홀로 겨룬다.
//   run.awk 가 있는 도전이다(시련·던전과 같은 run 을 쓴다). ready(마주 서기) → fight → over
//   그림자의 체력과 공격력은 내 능력치에 맞춘다. 좋은 장비로 쉽게 넘거나 낡은 장비라서 못 넘는 일이 없게
//   그림자가 기울면 손에서 무기를 빼앗는다(mem.two). 그때부터 이 싸움 동안 무기를 바꿔 쥘 수 있다
import { backPoint } from './form.js';
import { AWAKEN, AWAKEN_LV, SHADOW, shadeOf } from '../../shared/awaken.js';
import { MONSTERS } from '../../shared/monsters.js';
import { ALTAR } from '../../shared/world.js';
import { hurtDamage } from '../../shared/formulas.js';
import { QUEST_BY_ID } from '../../shared/quests.js';
import { recalc } from './player.js';
import { createMonster } from './monsters.js';
import { nearNpc, questCredit } from './quests.js';
import { countDeed } from './deeds.js';
import { chron } from './trace.js';
import { cannotEnter } from './invite.js';
import { dismount } from './horse.js';
import { nextRunId, openGrid, closeRun, backHome } from './trial.js';

const say = (world, run, obj) => { const p = run.mem[0]?.p; if (p) world.send(p, { t: 'awk', ...obj }); };
// 둘째 무기를 쥘 수 있나
export const canTwo = (p) => !!(p.awk.on || p.mem?.two);
const wants = (p) => Object.entries(p.q.active).some(([id, prog]) => QUEST_BY_ID[id]?.obj.some((o, i) => o.type === 'shadow' && prog[i] < o.n));

export function handleAwkGo(world, p) {
  if (!wants(p) && !p.awk.on) return world.sys(p, '아직 그림자와 겨룰 때가 아닙니다.', 'warn');
  if (!nearNpc(world, p, SHADOW.npc)) return;
  const no = cannotEnter(world, p, AWAKEN_LV);
  if (no) return world.sys(p, no, 'warn');
  if (world.runs.size >= 200) return world.sys(p, '지금은 붐빕니다. 잠시 뒤에 다시 와 주세요.', 'warn');
  begin(world, p);
}

export function begin(world, p) {
  const now = world.now, mem = { cid: p.charId, name: p.name, p, boons: {}, down: false, left: 0, two: false };
  const run = { id: nextRunId(), grid: openGrid(), awk: true, state: 'ready', until: now + SHADOW.ready * 1000, pausedAt: 0, mons: new Set(), mem: [mem], boss: null, startAt: 0, sec: 0 };
  world.runs.set(run.id, run);
  world.runByChar.set(p.charId, run);
  dismount(world, p);
  p.run = run; p.mem = mem; p.phoenixUsed = true; p.two = 0;
  p.ret = backPoint(p);
  world.teleport(p, ALTAR.x, ALTAR.z + 7, Math.PI, run.grid);
  recalc(p);
  p.hp = p.stats.mhp; p.mp = p.stats.mmp;
  world.sendStats(p); world.sendVitals(p);
  say(world, run, { s: 'in', at: run.until });
  world.savePlayer(p);
}

// 나와 똑같이 센 그림자. 내 기본 공격으로 SHADOW.hp 초쯤 걸리고, 한 번 맞으면 체력이 SHADOW.hit 만큼 깎인다(몸이 약한 직업은 ease 만큼 덜)
export function shadeDef(p) {
  const base = MONSTERS[shadeOf(p.classId)], hurt = hurtDamage(1000, 1, p.stats.def, p.lv, 0.5);
  return { ...base, lv: p.lv, hp: Math.round(p.stats.atk * SHADOW.hp), atk: Math.max(1, Math.round((1000 * p.stats.mhp * SHADOW.hit * (SHADOW.ease[p.classId] || 1)) / Math.max(1, hurt))), aggro: 99, leash: 999, scaled: 'shade', tag: `${p.name}의 그림자` };
}
function fight(world, run) {
  const p = run.mem[0].p, now = world.now;
  run.state = 'fight'; run.startAt = now; run.until = now + SHADOW.sec * 1000;
  const m = createMonster(world, shadeDef(p), ALTAR.x, ALTAR.z - 5, { run });
  m.awake = true; m.r = 0; m.nextScan = now + 600;
  run.boss = m; run.mons.add(m);
  say(world, run, { s: 'go', until: run.until, m: m.id });
}

// 그림자의 체력이 단계 아래로 내려갔다(monsters.js 의 checkPhase)
export function awkPhase(world, m) {
  const run = m.run, mem = run.mem[0];
  if (!mem?.p || mem.two || !m.def.phases[m.phase - 1]?.seize) return;
  mem.two = true;
  mem.p.cds.swap = 0;
  say(world, run, { s: 'seize' });
}

const over = (world, run, why, ms) => { run.state = 'over'; run.why = why; run.until = world.now + ms; };
export function awkKill(world, m) {
  const run = m.run, p = run.mem[0]?.p;
  if (run.state !== 'fight' || !p) return;
  run.sec = Math.max(1, Math.round((world.now - run.startAt) / 100) / 10);
  over(world, run, 'win', 3400);
  const old = p.awk.best;
  if (!old || run.sec < old) { p.awk.best = run.sec; run.rec = !!old; }
  countDeed(world, p, 'shade', 1);
  questCredit(world, p, 'shadow', '', 1);
  say(world, run, { s: 'won', sec: run.sec });
}
export function awkDeath(world, p) {
  p.mem.down = true;
  if (p.run.state !== 'over') over(world, p.run, 'dead', 2600);
  say(world, p.run, { s: 'down' });
}

export function leaveAwk(world, p, why = 'quit') {
  const run = p.run;
  detach(world, run, run.mem[0]);
  backHome(world, p);
  world.send(p, { t: 'awk', s: 'end', why, sec: run.sec, rec: run.rec ? 1 : 0, awk: p.awk });
  world.savePlayer(p);
}
function detach(world, run, mem) {
  world.runByChar.delete(mem.cid);
  if (mem.p && !mem.p.awk.on) mem.p.two = 0;
  mem.p = null;
  run.mem = [];
  closeRun(world, run);
}
// 접속이 끊기면 겨루기도 끝난다. 다시 들어오면 제단에 오르기 전 자리에 선다
export const awkLeaveWorld = (world, p) => detach(world, p.run, p.mem);

export function updateAwk(world, run, now) {
  if (now < run.until) return;
  const p = run.mem[0]?.p;
  if (!p) return closeRun(world, run);
  if (run.state === 'ready') fight(world, run);
  else if (run.state === 'fight') { over(world, run, 'time', 1500); say(world, run, { s: 'time' }); }
  else if (run.state === 'over') leaveAwk(world, p, run.why);
}

// 각성 임무의 보상: 둘째 무기를 얻는다
export function awaken(world, p) {
  if (p.awk.on) return;
  p.awk.on = 1;
  countDeed(world, p, 'awaken', 1); chron(world, p, 'awk');
  world.send(p, { t: 'awk', s: 'on', awk: p.awk });
}

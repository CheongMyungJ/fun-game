// 산군의 시련. 도전마다 격자(보이는 공간)를 따로 가져서 같은 제단에 여러 무리가 있어도 서로 보이지 않는다.
//   진행: ready(잠깐 숨 고르기) → fight(물결마다 몬스터) → pick(가호 고르기) → ready ...
import { TRIAL, floorPower, floorPlan, floorReward, isBossFloor, startFloors, startPicks, chestRarity, weeklyReward, weekKey } from '../../shared/trial.js';
import { MONSTERS, ELITE_IDS, eliteDef, scaleDef } from '../../shared/monsters.js';
import { BOONS, rollBoons } from '../../shared/boons.js';
import { ALTAR } from '../../shared/world.js';
import { ITEMS } from '../../shared/items.js';
import { ST_DEAD } from '../../shared/protocol.js';
import { Grid } from './aoi.js';
import { recalc } from './player.js';
import { createMonster, spotNear } from './monsters.js';
import { giveItems, addXp, rollDrop } from './rewards.js';
import { canAddAll } from './inventory.js';
import { questCredit } from './quests.js';
import { countDeed } from './deeds.js';
import { partyOf, partyPlayers } from './party.js';
import { isInt } from './util.js';

const BOARD_MAX = 50;
let nextRun = 1;
const spare = [];          // 다 쓴 격자는 돌려쓴다

// ---------------------------------------------------------------- 저장되는 기록
// { best: 가장 높이 넘은 층, wk: 이번 주, wf: 이번 주 최고, last: 지난주 최고(보상을 아직 안 받았으면) }
export function sanitizeTrial(t) {
  const n = (v) => Math.max(0, Math.min(TRIAL.maxFloor, v | 0));
  return { best: n(t?.best), wk: typeof t?.wk === 'string' ? t.wk.slice(0, 10) : '', wf: n(t?.wf), last: n(t?.last) };
}
export function rollTrialWeek(p, now) {
  const wk = weekKey(now), t = p.trial;
  if (t.wk === wk) return false;
  t.last = t.wk ? t.wf : 0;
  t.wk = wk; t.wf = 0;
  return true;
}
const sendRecord = (world, p) => world.send(p, { t: 'trial', s: 'rec', trial: p.trial });

// 주간 순위
function board(world) {
  const wk = weekKey(world.now);
  if (world.trialBoard.wk !== wk) world.trialBoard = { wk, list: [] };
  return world.trialBoard;
}
export const trialState = (world) => { const b = board(world); return { wk: b.wk, list: b.list }; };
export function restoreTrials(world, saved) {
  if (!saved || saved.wk !== weekKey(world.now) || !Array.isArray(saved.list)) return;
  world.trialBoard = { wk: saved.wk, list: saved.list.filter((x) => x && Number.isInteger(x.id) && Number.isInteger(x.f) && typeof x.n === 'string').slice(0, BOARD_MAX) };
}
function record(world, p, f, now) {
  const b = board(world);
  const old = b.list.find((x) => x.id === p.charId);
  if (old && old.f >= f) return;
  b.list = b.list.filter((x) => x !== old);
  b.list.push({ id: p.charId, n: p.name, c: p.classId, lv: p.lv, f, at: now });
  b.list.sort((x, y) => y.f - x.f || x.at - y.at);
  b.list.length = Math.min(b.list.length, BOARD_MAX);
}
export const trialRanking = (world) => { const b = board(world); return { week: b.wk, list: b.list.map(({ n, c, lv, f }) => ({ name: n, classId: c, level: lv, floor: f })) }; };

// ---------------------------------------------------------------- 들어가기
function whyNot(world, p) {
  if (p.run) return '이미 시련 중입니다.';
  if (p.lv < TRIAL.minLv) return `레벨 ${TRIAL.minLv}부터 도전할 수 있습니다.`;
  if (p.dead) return '쓰러진 상태입니다.';
  if (p.duel) return '결투 중에는 들어갈 수 없습니다.';
  if (world.now - p.lastCombatAt < 4000) return '싸움을 마친 뒤에 들어갈 수 있습니다.';
  return '';
}

export function handleTrialGo(world, p, msg) {
  const now = world.now;
  if (now - p.lastTrialAt < 1500) return;
  p.lastTrialAt = now;
  const start = msg.f === undefined ? 1 : msg.f;
  if (!isInt(start, 1, TRIAL.maxFloor) || !startFloors(p.trial.best).includes(start)) return world.sys(p, '아직 갈 수 없는 층입니다.', 'warn');
  const no = whyNot(world, p);
  if (no) return world.sys(p, no, 'warn');
  if (world.runs.size >= 200) return world.sys(p, '제단이 붐빕니다. 잠시 뒤에 다시 와 주세요.', 'warn');
  const party = msg.solo ? null : partyOf(world, p);
  const mates = party ? partyPlayers(party).filter((q) => q !== p && !q.run && q.lv >= TRIAL.minLv) : [];
  if (party && party.lead !== p.charId) return world.sys(p, '파티장이 시련을 시작할 수 있습니다. 혼자 도전하려면 "혼자"를 고르세요.', 'warn');
  if (!mates.length) return begin(world, [p], start);
  const inv = { at: now + TRIAL.joinSec * 1000, start, lead: p, wait: new Set(mates.map((q) => q.id)), yes: [p] };
  p.trialInv = inv;
  for (const q of mates) { q.trialAsk = inv; world.send(q, { t: 'trial', s: 'req', n: p.name, f: start, sec: TRIAL.joinSec }); }
  world.send(p, { t: 'trial', s: 'wait', sec: TRIAL.joinSec, n: mates.length });
  world.schedule(inv.at, () => launch(world, inv));
}
export function handleTrialAns(world, p, msg) {
  const inv = p.trialAsk;
  if (!inv) return;
  p.trialAsk = null;
  if (inv.done || !inv.wait.delete(p.id)) return;
  if (msg.ok) {
    const no = whyNot(world, p);
    if (no) world.sys(p, no, 'warn'); else inv.yes.push(p);
  }
  if (!msg.ok && !inv.lead.gone) world.sys(inv.lead, `${p.name}님은 이번 시련에 함께하지 않습니다.`);
  if (!inv.wait.size) launch(world, inv);
}
function launch(world, inv) {
  if (inv.done) return;
  inv.done = true;
  inv.lead.trialInv = null;
  const list = inv.yes.filter((q) => !q.gone && !whyNot(world, q));
  if (!list.includes(inv.lead)) { for (const q of list) world.sys(q, '시련이 취소되었습니다.', 'warn'); return; }
  begin(world, list, inv.start);
}

function begin(world, list, start) {
  const run = {
    id: nextRun++, grid: spare.pop() || new Grid(), floor: start, start, cleared: start - 1, state: 'pick', until: 0, mons: new Set(), waves: [], wave: 0, floorEnd: 0, pausedAt: 0,
    mem: list.map((p) => ({ cid: p.charId, name: p.name, p: null, boons: {}, picks: startPicks(start), ch: null, sum: { xp: 0, gold: 0, items: {} }, down: false, left: 0 })),
  };
  world.runs.set(run.id, run);
  list.forEach((p, i) => { world.runByChar.set(p.charId, run); enter(world, run, run.mem[i], p); });
  startPick(world, run);
}

function enter(world, run, mem, p) {
  mem.p = p; mem.left = 0;
  p.run = run; p.mem = mem; p.phoenixUsed = !!mem.phoenix;
  p.ret = { x: p.x, z: p.z, r: p.r };
  const i = run.mem.indexOf(mem), a = ((i + 0.5) / run.mem.length) * Math.PI * 2;
  world.teleport(p, ALTAR.x + Math.sin(a) * 2.2, ALTAR.z + 8 + Math.cos(a) * 1.6, Math.PI, run.grid);
  recalc(p);
  world.sendStats(p);
  world.send(p, { t: 'trial', s: 'in', f: run.floor, start: run.start, m: run.mem.map((x) => x.name), boons: mem.boons });
  world.savePlayer(p);
}

const alive = (run) => run.mem.filter((x) => x.p && !x.down);
const say = (world, run, obj) => { const s = JSON.stringify(obj); for (const x of run.mem) if (x.p) world.send(x.p, s); };

// ---------------------------------------------------------------- 가호 고르기
function offer(world, mem) {
  mem.ch = mem.picks > 0 ? rollBoons(mem.boons) : null;
  if (mem.ch && !mem.ch.length) { mem.ch = null; mem.picks = 0; }
}
function startPick(world, run) {
  run.state = 'pick';
  const most = Math.max(...run.mem.map((x) => x.picks));
  run.until = world.now + (TRIAL.pickSec + Math.max(0, most - 1) * 8) * 1000;
  for (const x of run.mem) { offer(world, x); sendPick(world, run, x); }
  if (run.mem.every((x) => !x.ch)) ready(world, run);
}
function sendPick(world, run, mem) {
  if (mem.p) world.send(mem.p, mem.ch ? { t: 'trial', s: 'pick', ch: mem.ch, left: mem.picks, until: run.until } : { t: 'trial', s: 'picked', wait: run.mem.filter((x) => x.ch).length });
}
function take(world, run, mem, id) {
  mem.boons[id] = (mem.boons[id] || 0) + 1;
  mem.picks--;
  if (BOONS[id].fx === 'phoenix') { mem.phoenix = false; if (mem.p) mem.p.phoenixUsed = false; }
  if (mem.p) {
    const p = mem.p, old = p.stats.mhp;
    recalc(p);
    if (p.stats.mhp > old && !p.dead) p.hp += p.stats.mhp - old;
    world.sendStats(p);
    world.sendHp(p);
    world.send(p, { t: 'trial', s: 'boons', boons: mem.boons });
  }
  offer(world, mem);
}
export function handleTrialPick(world, p, msg) {
  const run = p.run, mem = p.mem;
  if (!run || run.state !== 'pick' || !mem.ch || typeof msg.id !== 'string' || !mem.ch.includes(msg.id)) return;
  take(world, run, mem, msg.id);
  for (const x of run.mem) if (x === mem || !x.ch) sendPick(world, run, x);
  if (run.mem.every((x) => !x.ch || !x.p)) finishPick(world, run);
}
function finishPick(world, run) {
  for (const mem of run.mem) while (mem.ch) take(world, run, mem, mem.ch[Math.floor(Math.random() * mem.ch.length)]);
  ready(world, run);
}

// ---------------------------------------------------------------- 층
function ready(world, run) {
  run.state = 'ready';
  run.until = world.now + TRIAL.startSec * 1000;
  const n = run.mem.filter((x) => x.p).length || 1;
  const plan = floorPlan(run.floor, n);
  run.plan = plan; run.waves = plan.waves; run.wave = 0; run.n = n;
  say(world, run, { t: 'trial', s: 'floor', f: run.floor, lv: plan.lv, boss: plan.boss ? plan.waves[0][0].m : undefined, at: run.until });
}
function spawnWave(world, run) {
  const { lv, boss } = run.plan, pow = floorPower(run.floor);
  const hp = Math.round((boss ? 0.36 : 0.62) * pow.hp * (1 + TRIAL.hpPerPlayer * (run.n - 1)) * 1000) / 1000, atk = Math.round(0.86 * pow.atk * 1000) / 1000;
  for (const o of run.waves[run.wave++]) {
    let def = scaleDef(MONSTERS[o.m], lv, { hp, atk });
    if (o.elite) def = eliteDef(def, ELITE_IDS[Math.floor(Math.random() * ELITE_IDS.length)]);
    def = { ...def, aggro: 99, leash: 999 };
    const a = boss ? Math.PI : Math.random() * Math.PI * 2, d = boss ? 9 : 12 + Math.random() * 6;
    const [x, z] = spotNear(def, ALTAR.x + Math.sin(a) * d, ALTAR.z + Math.cos(a) * d, 2);
    const m = createMonster(world, def, x, z, { run });
    m.awake = true;
    m.nextScan = world.now + 900;      // 나타나고 잠시 뒤에 달려든다
    run.mons.add(m);
  }
  say(world, run, { t: 'trial', s: 'left', n: run.mons.size, w: run.wave, ws: run.waves.length, until: run.floorEnd });
}

export function trialKill(world, m, killer) {
  const run = m.run;
  run.mons.delete(m);
  if (killer) countDeed(world, killer, 'kill', 1);
  if (killer && m.def.elite) countDeed(world, killer, 'elite', 1);
  if (run.state !== 'fight') return;
  // 우두머리가 쓰러지면 남은 졸개도 함께 사라졌다
  if (run.mons.size) return say(world, run, { t: 'trial', s: 'left', n: run.mons.size, w: run.wave, ws: run.waves.length, until: run.floorEnd });
  if (run.wave < run.waves.length) return spawnWave(world, run);
  clearFloor(world, run);
}

function clearFloor(world, run) {
  const f = run.floor, now = world.now;
  run.cleared = f;
  for (const mem of run.mem) {
    const p = mem.p;
    mem.picks = 1;
    if (!p) continue;
    if (mem.down) revive(world, p, mem);
    else { p.hp = Math.min(p.stats.mhp, p.hp + p.stats.mhp * 0.2); p.mp = Math.min(p.stats.mmp, p.mp + p.stats.mmp * 0.3); world.sendVitals(p); world.sendHp(p); }
    const r = floorReward(f, p.lv), items = [{ id: 'essence', n: r.essence }];
    if (isBossFloor(f)) items.push(rollDrop(p, Math.min(6, Math.floor(run.plan.lv / 5) + 1), chestRarity(f)));
    const gold = Math.round(r.gold * (1 + p.stats.mods.gold));
    const got = giveItems(world, p, items);
    p.gold += gold;
    mem.sum.xp += r.xp; mem.sum.gold += gold;
    for (const it of got) if (ITEMS[it.id].type !== 'equip') mem.sum.items[it.id] = (mem.sum.items[it.id] || 0) + it.n; else (mem.sum.gear ||= []).push(it);
    world.send(p, { t: 'loot', items: got, gold, xp: r.xp });
    world.sendGold(p);
    world.sendInv(p);
    rollTrialWeek(p, now);
    const t = p.trial;
    if (f > t.best) { t.best = f; mem.record = true; }
    if (f > t.wf) t.wf = f;
    record(world, p, f, now);
    sendRecord(world, p);
    addXp(world, p, r.xp);
    questCredit(world, p, 'trial', f, 1);
    countDeed(world, p, 'trial', f);
  }
  say(world, run, { t: 'trial', s: 'clear', f });
  if (f >= TRIAL.maxFloor) { run.state = 'over'; run.why = 'top'; run.until = now + 3500; return; }
  run.floor = f + 1;
  startPick(world, run);
}

function revive(world, p, mem) {
  mem.down = false;
  p.dead = false;
  p.hp = Math.ceil(p.stats.mhp * 0.5); p.mp = Math.max(p.mp, Math.ceil(p.stats.mmp * 0.5));
  p.st &= ~ST_DEAD;
  world.send(p, { t: 'revive', id: p.id, x: p.x, z: p.z, hp: p.hp });
  world.sendNear(p, { t: 'revive', id: p.id, x: p.x, z: p.z, hp: p.hp }, p);
  world.sendNear(p, { t: 'st', id: p.id, st: p.st });
  world.sendVitals(p);
  world.sendHp(p);
}

export function trialDeath(world, p) {
  const run = p.run;
  p.mem.down = true;
  const left = alive(run).length;
  world.send(p, { t: 'trial', s: 'down', left });
  if (!left && run.state !== 'over') { run.state = 'over'; run.why = 'dead'; run.until = world.now + 2600; }
}

// ---------------------------------------------------------------- 나가기
export function leaveTrial(world, p) { if (p.run) exit(world, p, 'quit'); }
export function handleTrialLeave(world, p) { leaveTrial(world, p); }

function exit(world, p, why) {
  const run = p.run, mem = p.mem, ret = p.ret, fell = p.dead;
  detach(world, run, mem);
  p.run = null; p.mem = null; p.ret = null;
  p.dead = false;
  p.st &= ~ST_DEAD;
  p.stunUntil = 0;
  recalc(p);
  p.hp = Math.max(p.hp, Math.ceil(p.stats.mhp * 0.6)); p.mp = Math.max(p.mp, Math.ceil(p.stats.mmp * 0.6));
  p.lastCombatAt = 0;
  world.teleport(p, ret.x, ret.z, ret.r, null);
  if (fell) world.send(p, { t: 'revive', id: p.id, x: ret.x, z: ret.z, hp: p.hp });
  world.send(p, { t: 'st', id: p.id, st: p.st });
  world.sendStats(p);
  const rank = board(world).list.findIndex((x) => x.id === p.charId) + 1;
  world.send(p, { t: 'trial', s: 'end', why, f: run.cleared >= run.start ? run.cleared : 0, rec: mem.record ? 1 : 0, sum: mem.sum, rank });
  world.savePlayer(p);
}
function detach(world, run, mem) {
  run.mem = run.mem.filter((x) => x !== mem);
  world.runByChar.delete(mem.cid);
  mem.p = null;
  if (!run.mem.length) return close(world, run);
  if (!alive(run).length && run.mem.some((x) => x.p) && run.state !== 'over') { run.state = 'over'; run.why = 'dead'; run.until = world.now + 1500; }
}
function close(world, run) {
  if (!world.runs.delete(run.id)) return;
  run.state = 'closed';
  for (const m of world.monsters.values()) if (m.run === run) { m.dead = true; run.grid.remove(m); world.monsters.delete(m.id); }
  run.mons.clear();
  world.projectiles = world.projectiles.filter((pr) => pr.grid !== run.grid);
  for (const c of run.grid.cells) { c.players.clear(); c.others.clear(); }
  if (spare.length < 20) spare.push(run.grid);
}

// 접속이 끊기면 잠시 자리를 남겨 둔다. 모두 끊기면 층의 시간도 멈춘다
export function trialLeaveWorld(world, p) {
  const run = p.run, mem = p.mem;
  if (!run) return;
  if (mem.down) return detach(world, run, mem);
  mem.phoenix = p.phoenixUsed;
  mem.p = null; mem.left = world.now;
  if (!run.mem.some((x) => x.p)) run.pausedAt = world.now;
  else if (!alive(run).length) { run.state = 'over'; run.why = 'dead'; run.until = world.now + 1500; }
}
export function trialJoinWorld(world, p) {
  const run = world.runByChar.get(p.charId);
  if (!run || run.state === 'over') return;
  const mem = run.mem.find((x) => x.cid === p.charId);
  if (run.pausedAt) { const d = world.now - run.pausedAt; run.floorEnd += d; run.until += d; run.pausedAt = 0; }
  enter(world, run, mem, p);
  if (run.state === 'pick') sendPick(world, run, mem);
  else world.send(p, { t: 'trial', s: 'floor', f: run.floor, lv: run.plan.lv, at: run.state === 'ready' ? run.until : 0, boss: run.plan.boss ? run.plan.waves[0][0].m : undefined });
  if (run.state === 'fight') world.send(p, { t: 'trial', s: 'left', n: run.mons.size, w: run.wave, ws: run.waves.length, until: run.floorEnd });
}

// ---------------------------------------------------------------- 매 틱
export function updateTrials(world, now) {
  for (const run of [...world.runs.values()]) {
    for (const mem of [...run.mem]) if (!mem.p && now - mem.left > TRIAL.keepSec * 1000) detach(world, run, mem);
    if (run.pausedAt || run.state === 'closed') continue;
    if (run.state === 'pick' && now >= run.until) finishPick(world, run);
    else if (run.state === 'ready' && now >= run.until) {
      run.state = 'fight';
      run.floorEnd = now + (run.plan.boss ? TRIAL.bossSec : TRIAL.floorSec) * 1000;
      spawnWave(world, run);
    } else if (run.state === 'fight' && now >= run.floorEnd) { run.state = 'over'; run.why = 'time'; run.until = now + 1500; say(world, run, { t: 'trial', s: 'time' }); }
    else if (run.state === 'over' && now >= run.until) for (const mem of [...run.mem]) { if (mem.p) exit(world, mem.p, run.why); else detach(world, run, mem); }
  }
}

// ---------------------------------------------------------------- 주간 보상
export function handleTrialClaim(world, p) {
  if (rollTrialWeek(p, world.now)) sendRecord(world, p);
  const r = weeklyReward(p.trial.last);
  if (!r) return;
  const items = r.items.map(([id, n]) => ({ id, n }));
  if (!canAddAll(p.inv, items)) return world.sys(p, '가방이 가득 차서 보상을 받을 수 없습니다.', 'warn');
  p.trial.last = 0;
  const got = giveItems(world, p, items);
  p.gold += r.gold;
  world.send(p, { t: 'loot', items: got, gold: r.gold, xp: 0 });
  world.sendGold(p);
  world.sendInv(p);
  sendRecord(world, p);
  world.savePlayer(p);
}

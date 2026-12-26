// 꿈사냥(shared/dreamhunt.js). run.hunt 가 있는 도전이다(시련·던전과 같은 run 을 쓴다).
//   ready(마주 서기) → fight → over(이겼으면 더 깊이 내려갈지, 졌으면 다시 할지 고른다)
//   자리는 산군의 제단 터를 빌리되 화면은 꿈속 이불 위로 그린다(client/src/dream/)
import {
  HUNT, IRON, RULES, DREAMS, WAKE, DREAM_COST, DREAM_GOLD, CALF, weekDream, rulesAt, dreamDef, huntReward, rollHuntWeek, firstLeft, dayIronLeft, canDepth, dreamsWon, growOf, dreamItem, isDream, weekKey,
} from '../../shared/dreamhunt.js';
import { INSIGHT, ROADS, insightLeft, feedInsight } from '../../shared/insight.js';
import { dayKey } from '../../shared/daily.js';
import { ALTAR } from '../../shared/world.js';
import { ITEMS } from '../../shared/items.js';
import { EQUIP_SLOTS } from '../../shared/constants.js';
import { rollOptions, wakeOptions, uniquesFor } from '../../shared/gear.js';
import { ST_STUN } from '../../shared/protocol.js';
import { nextRunId, openGrid, closeRun, backHome, revive } from './trial.js';
import { gather } from './invite.js';
import { recalc } from './player.js';
import { createMonster, removeMonster, killMonster, hazard, engage } from './monsters.js';
import { damagePlayer } from './combat.js';
import { monstersNear, strike, show } from './effects.js';
import { giveItems, addXp, legend } from './rewards.js';
import { canAddAll, addItem, countItem, removeItem } from './inventory.js';
import { nearNpc, questCredit } from './quests.js';
import { countDeed } from './deeds.js';
import { chron } from './trace.js';
import { releaseForm, backPoint } from './form.js';
import { isInt, r2 } from './util.js';

const BOARD_MAX = 50;
const say = (world, run, o) => { const s = JSON.stringify({ t: 'hunt', ...o }); for (const x of run.mem) if (x.p) world.send(x.p, s); };
const tell = (world, p, o) => world.send(p, { t: 'hunt', ...o });
const here = (run) => run.mem.filter((x) => x.p);
const up = (run) => run.mem.filter((x) => x.p && !x.down && !x.p.dead);
const rand = ([a, b]) => a + Math.random() * (b - a);
// 시험용 명령(/dream)으로 정한 꿈이 있으면 그것으로
export const dreamNow = (world) => { const w = weekDream(world.now), o = world.dreamOver; return o ? { ...w, ...(o.n >= 0 ? { n: o.n, ...DREAMS[o.n] } : null), rules: o.rules || w.rules } : w; };

// ---------------------------------------------------------------- 주간 순위: 깊은 순, 같으면 빠른 순
function board(world) {
  const wk = weekKey(world.now);
  if (world.huntBoard?.wk !== wk) world.huntBoard = { wk, list: [] };
  return world.huntBoard;
}
export const huntState = (world) => { const b = board(world); return { wk: b.wk, list: b.list }; };
export function restoreHunt(world, saved) {
  if (!saved || saved.wk !== weekKey(world.now) || !Array.isArray(saved.list)) return;
  world.huntBoard = { wk: saved.wk, list: saved.list.filter((x) => x && Number.isInteger(x.id) && Number.isInteger(x.d) && Number.isFinite(x.s) && typeof x.n === 'string').slice(0, BOARD_MAX) };
}
function record(world, p, d, s) {
  const b = board(world), old = b.list.find((x) => x.id === p.charId);
  if (old && (old.d > d || (old.d === d && old.s <= s))) return;
  b.list = b.list.filter((x) => x !== old);
  b.list.push({ id: p.charId, n: p.name, c: p.classId, d, s });
  b.list.sort((x, y) => y.d - x.d || x.s - y.s);
  b.list.length = Math.min(b.list.length, BOARD_MAX);
}
const rankOf = (world, p) => board(world).list.findIndex((x) => x.id === p.charId) + 1;
const ranking = (world, p) => ({ s: 'board', rank: rankOf(world, p), list: board(world).list.slice(0, 20).map(({ n, c, d, s, id }) => ({ n, c, d, s, me: id === p.charId ? 1 : undefined })) });

// ---------------------------------------------------------------- 들어가기
export function handleHunt(world, p, msg) {
  const a = msg.a, run = p.run?.hunt ? p.run : null;
  if (a === 'board') return tell(world, p, ranking(world, p));
  if (a === 'go') return go(world, p, msg);
  if (a === 'forge') return forge(world, p, msg.k);
  if (a === 'wake') return wake(world, p, msg);
  if (a === 'road') return road(world, p, msg.k, msg.n);
  if (a === 'unroad') return unroad(world, p);
  if (!run) return;
  if (a === 'out') return leaveHunt(world, p, 'quit');
  if ((a === 'next' || a === 'again') && run.state === 'over' && here(run)[0]?.p === p) {
    const d = run.d + (a === 'next' ? 1 : 0);
    if (a === 'next' ? !run.won || d > HUNT.max : false) return;
    if (d > 1 && !canDepth(p.hunt, d)) return;
    restart(world, run, d);
  }
}

function go(world, p, msg) {
  const d = msg.d === undefined ? 1 : msg.d;
  if (!canDepth(p.hunt, d)) return world.sys(p, '아직 내려갈 수 없는 깊이입니다.', 'warn');
  if (!p.run && !nearNpc(world, p, HUNT.npc)) return;
  gather(world, p, {
    what: '꿈사냥이', solo: !!msg.solo, minLv: HUNT.lv, sec: HUNT.joinSec, begin: (list) => begin(world, list, d),
    ask: { t: 'hunt', s: 'req', n: p.name, d, sec: HUNT.joinSec }, wait: (n) => ({ t: 'hunt', s: 'wait', sec: HUNT.joinSec, n }),
  });
}

function begin(world, list, d) {
  const run = {
    id: nextRunId(), grid: openGrid(), hunt: true, state: 'ready', until: 0, pausedAt: 0, mons: new Set(), bosses: new Set(),
    mem: list.map((p) => ({ cid: p.charId, name: p.name, p, boons: {}, down: false, rise: 0, left: 0 })),
  };
  world.runs.set(run.id, run);
  for (const mem of run.mem) {
    const p = mem.p;
    world.runByChar.set(p.charId, run);
    releaseForm(world, p, 'move');
    p.run = run; p.mem = mem; p.phoenixUsed = false; p.ret = backPoint(p);
  }
  restart(world, run, d);
  for (const { p } of run.mem) world.savePlayer(p);
}

// 그 깊이의 꿈을 처음부터. 이미 꿈속에 있으면 그대로 이어서
function restart(world, run, d) {
  const now = world.now, dream = dreamNow(world), rules = rulesAt(dream, d);
  for (const m of [...run.mons]) removeMonster(world, m);
  run.bosses.clear();
  Object.assign(run, {
    d, dream, rules, has: Object.fromEntries(rules.map((k) => [k, 1])), state: 'ready', until: now + HUNT.ready * 1000, startAt: 0, n: here(run).length, lives: HUNT.lives + here(run).length - 1, won: false,
    deal: rules.includes('glass') ? RULES.glass.deal : 1, take: rules.includes('glass') ? RULES.glass.take : 1, mg: null, rg: null, fk: 0, fallen: null, hurtAt: 0,
  });
  here(run).forEach((mem) => { mem.down = false; mem.rise = 0; place(world, run, mem); });
  say(world, run, inMsg(run));
}
const inMsg = (run) => ({ s: 'in', d: run.d, n: run.dream.n, rules: run.rules, at: run.until, lives: run.lives, m: run.mem.map((x) => x.name) });
function place(world, run, mem) {
  const p = mem.p, i = run.mem.indexOf(mem), off = (i - (run.mem.length - 1) / 2) * 2.4;
  if (p.dead) revive(world, p, mem, 1);
  world.teleport(p, ALTAR.x + off, ALTAR.z + 9, Math.PI, run.grid);
  recalc(p);
  p.hp = p.stats.mhp; p.mp = p.stats.mmp; p.graceUntil = 0;
  world.sendStats(p); world.sendVitals(p); world.sendHp(p);
}

// ---------------------------------------------------------------- 우두머리
function spawn(world, run, x, z, o = {}, more = null) {
  const def = dreamDef(run.dream.m, run.d, run.n, o), m = createMonster(world, more ? { ...def, ...more } : def, x, z, { run });
  m.awake = true; m.r = 0; m.nextScan = world.now + 700;
  run.mons.add(m);
  return m;
}
function fight(world, run) {
  const now = world.now, t = RULES.twin;
  run.state = 'fight'; run.startAt = now; run.until = now + HUNT.sec * 1000;
  for (const x of run.has.twin ? [-4.5, 4.5] : [0]) run.bosses.add(spawn(world, run, ALTAR.x + x, ALTAR.z - 6, run.has.twin ? { hp: t.hp, atk: t.atk } : {}));
  if (run.has.mugung) run.mg = { k: 'wait', at: now + 9000 };
  if (run.has.ring) coil(world, run, RULES.ring.from, 6);
  if (run.has.fake) run.fk = now + 10000;
  say(world, run, { s: 'go', until: run.until, ids: [...run.bosses].map((m) => m.id) });
}

export function huntKill(world, m, killer) {
  const run = m.run, now = world.now;
  if (m.fake) {      // 허깨비가 터진다
    if (killer) hazard(world, m, { mult: 1.3, after: true }, m.x, m.z, RULES.fake.rad, 1.0, new Map());
    return;
  }
  if (!run.bosses.delete(m) || run.state !== 'fight') return;
  if (run.has.twin && run.bosses.size && !run.fallen) {
    run.fallen = { at: now + RULES.twin.sec * 1000, x: m.x, z: m.z };
    return say(world, run, { s: 'fell', until: run.fallen.at, x: r2(m.x), z: r2(m.z) });
  }
  if (!run.bosses.size) win(world, run);
}

function win(world, run) {
  const now = world.now, d = run.d, sec = Math.max(1, Math.round((now - run.startAt) / 100) / 10);
  for (const m of [...run.mons]) if (!m.dead) removeMonster(world, m);
  Object.assign(run, { state: 'over', won: true, until: now + 40000, mg: null, rg: null, fk: 0, fallen: null });
  for (const mem of here(run)) {
    const p = mem.p, h = p.hunt;
    if (p.dead || mem.down) revive(world, p, mem, 0.6);
    mem.rise = 0;
    rollHuntWeek(h, now);
    const first = firstLeft(h, d, now), r = huntReward(d, first), extra = !first && dayIronLeft(h, now) > 0;
    if (extra) { const day = dayKey(now); if (h.day !== day) { h.day = day; h.dn = 0; } h.dn++; }
    const iron = r.iron + (extra ? 1 : 0), items = [{ id: 'essence', n: r.essence }]; if (iron) items.unshift({ id: IRON, n: iron });
    const gold = Math.round(r.gold * (1 + p.stats.mods.gold)), was = { best: h.best, b: h.b, d: h.d, t: h.t };
    h.w |= 1 << (d - 1); h.best = Math.max(h.best, d); h.b |= 1 << run.dream.n;
    if (d > h.d || (d === h.d && sec < h.t)) { h.d = d; h.t = sec; }
    const got = giveItems(world, p, items, '쇠동이의 꿈에서 얻은 것');
    p.gold += gold;
    world.sendGold(p); world.sendInv(p);
    record(world, p, d, sec);
    addXp(world, p, r.xp);
    questCredit(world, p, 'hunt', d, 1);
    countDeed(world, p, 'hunt', d); countDeed(world, p, 'dreams', dreamsWon(h)); countDeed(world, p, 'boss', 1);
    if (d > was.best && d >= 3) chron(world, p, 'hunt', { a: run.dream.m, b: d });
    tell(world, p, { s: 'won', d, sec, first: first ? 1 : 0, items: got, gold, xp: r.xp, deep: d > was.best ? 1 : 0, fast: d === was.d && was.t && sec < was.t ? 1 : 0, rank: rankOf(world, p), left: dayIronLeft(h, now), lead: here(run)[0] === mem ? 1 : 0, h });
    world.savePlayer(p);
  }
}

function lose(world, run, why) {
  Object.assign(run, { state: 'over', won: false, until: world.now + 30000, mg: null, rg: null, fk: 0, fallen: null });
  for (const m of [...run.mons]) removeMonster(world, m);
  for (const mem of here(run)) tell(world, mem.p, { s: 'lost', why, d: run.d, lead: here(run)[0] === mem ? 1 : 0 });
}

// ---------------------------------------------------------------- 쓰러짐
export function huntDeath(world, p) {
  const run = p.run, mem = p.mem;
  if (run.state === 'fight' && run.lives > 0) { run.lives--; mem.rise = world.now + HUNT.riseSec * 1000; say(world, run, { s: 'fall', id: p.id, lives: run.lives, at: mem.rise }); return; }
  mem.down = true;
  say(world, run, { s: 'fall', id: p.id, lives: 0 });
  if (run.state === 'fight' && !run.mem.some((x) => x.p && !x.down)) lose(world, run, 'dead');
}

// ---------------------------------------------------------------- 나가기
export function leaveHunt(world, p, why = 'quit') {
  detach(world, p.run, p.mem);
  backHome(world, p);
  tell(world, p, { s: 'end', why, h: p.hunt });
  world.savePlayer(p);
}
function detach(world, run, mem) {
  run.mem = run.mem.filter((x) => x !== mem);
  if (world.runByChar.get(mem.cid) === run) world.runByChar.delete(mem.cid);
  mem.p = null;
  if (!run.mem.length) return closeRun(world, run);
  if (run.state === 'over' && here(run).length) tell(world, here(run)[0].p, { s: 'lead' });      // 이끌던 사람이 떠나면 다음 사람이 고른다
  if (run.state === 'fight' && here(run).length && !run.mem.some((x) => x.p && !x.down)) lose(world, run, 'dead');
}
export function huntLeaveWorld(world, p) {
  const run = p.run, mem = p.mem;
  if (run.state === 'over' || mem.down) return detach(world, run, mem);
  if (mem.rise) mem.rise = 0;
  mem.p = null; mem.left = world.now;
  if (!here(run).length) run.pausedAt = world.now;
}
export function huntJoinWorld(world, p, run) {
  const mem = run.mem.find((x) => x.cid === p.charId), now = world.now;
  if (!mem) return;
  if (run.pausedAt) {      // 비어 있던 만큼 모든 시계를 민다
    const d = now - run.pausedAt; run.pausedAt = 0; run.until += d; run.startAt += d;
    if (run.mg) { run.mg.at += d; run.mg.pos = null; run.mg.from = (run.mg.from || 0) + d; }
    if (run.rg) { run.rg.t0 += d; run.rg.t1 += d; }
    if (run.fk) run.fk += d; if (run.fallen) run.fallen.at += d;
  }
  mem.p = p; mem.left = 0;
  p.run = run; p.mem = mem; p.phoenixUsed = true; p.ret = backPoint(p);
  world.teleport(p, ALTAR.x, ALTAR.z + 9, Math.PI, run.grid);
  recalc(p); world.sendStats(p);
  p.graceUntil = Math.max(p.graceUntil, now + 4000);
  tell(world, p, inMsg(run));
  if (run.state === 'fight') { tell(world, p, { s: 'go', until: run.until, ids: [...run.bosses].map((m) => m.id) }); if (run.rg) tell(world, p, ringMsg(run)); }
}

// ---------------------------------------------------------------- 꿈의 규칙
// 체력의 pct 만큼 다친다(규칙이 주는 벌은 종이 몸의 배율을 타지 않는다)
const sting = (world, run, p, pct) => damagePlayer(world, 0, p, Math.max(1, Math.round((p.stats.mhp * pct) / run.take)));

// 무궁화 꽃이 피었습니다
function mugung(world, run, now) {
  const g = run.mg, R = RULES.mugung;
  if (g.k === 'look' && now >= g.from) {
    if (!g.pos) { g.pos = new Map(up(run).map((x) => [x.p.id, [x.p.x, x.p.z]])); g.got = new Set(); }
    for (const { p } of up(run)) {
      const at = g.pos.get(p.id); if (!at || g.got.has(p.id) || now < p.graceUntil) continue;
      if (Math.hypot(p.x - at[0], p.z - at[1]) < 0.35 && !(p.lastDodgeAt > g.from) && !(p.curCast && p.curCast.from > g.from)) continue;
      g.got.add(p.id);
      say(world, run, { s: 'caught', id: p.id });
      sting(world, run, p, R.hurt);
    }
  }
  if (now < g.at) return;
  if (g.k === 'wait') { const dur = rand(R.sing); run.mg = { k: 'sing', at: now + dur * 1000 }; say(world, run, { s: 'sing', dur: r2(dur) }); }
  else if (g.k === 'sing') {
    run.mg = { k: 'look', at: now + R.look * 1000, from: now + (R.grace + (run.has.ice ? 0.4 : 0)) * 1000 };
    for (const m of run.mons) freeze(world, m, R.look);
    say(world, run, { s: 'look', dur: R.look });
  } else { say(world, run, { s: 'blink', ok: up(run).filter((x) => !g.got?.has(x.p.id)).map((x) => x.p.id) }); run.mg = { k: 'wait', at: now + rand(R.every) * 1000 }; }
}
function freeze(world, m, sec) {
  if (m.dead) return;
  if (m.cur) { m.cur = null; m.forced = -1; m.hazSeq++; }
  if (m.state === 'windup' || m.state === 'recover') m.state = 'chase';
  m.diving = false;
  m.stunUntil = Math.max(m.stunUntil, world.now + sec * 1000); m.gcd = Math.max(m.gcd, m.stunUntil + 250);
  world.setSt(m, m.st | ST_STUN);
}

// 말려드는 이불: from 에서 to 까지 줄어든다
const radius = (g, now) => g.r0 + (g.r1 - g.r0) * Math.max(0, Math.min(1, (now - g.t0) / (g.t1 - g.t0)));
const ringMsg = (run) => ({ s: 'ring', r0: r2(run.rg.r0), r1: run.rg.r1, t0: run.rg.t0, t1: run.rg.t1 });
function coil(world, run, from, wait = 1.5) {
  const R = RULES.ring, t0 = world.now + wait * 1000;
  run.rg = { r0: from, r1: R.to, t0, t1: t0 + Math.max(4, R.sec * ((from - R.to) / (R.from - R.to))) * 1000 };
  say(world, run, ringMsg(run));
}
export function huntBroke(world, m) {
  const run = m.run;
  if (run.rg) coil(world, run, Math.min(RULES.ring.from, radius(run.rg, world.now) + RULES.ring.back), 4);
  if (run.has.dry) for (const { p } of up(run)) heal(world, p, RULES.dry.broke);
}
function heal(world, p, pct) { p.hp = Math.min(p.stats.mhp, p.hp + p.stats.mhp * pct); world.sendVitals(p); world.sendHp(p); }
export const huntEvade = (world, p) => { if (p.run.has.dry && p.run.state === 'fight') { heal(world, p, RULES.dry.evade); tell(world, p, { s: 'sip' }); } };

// 메아리: 방금 친 자리가 한 박자 뒤에 다시 터진다
export function huntAttack(world, m, cur, a) {
  const run = m.run, R = RULES.echo;
  if (!run.has.echo || m.fake || run.state !== 'fight' || a.mult <= 0) return;
  const fx = Math.sin(cur.r), fz = Math.cos(cur.r), list = [];
  if (a.shape === 'arc') list.push([cur.x + fx * a.range * 0.5, cur.z + fz * a.range * 0.5, a.range * 0.6]);
  else if (a.shape === 'rect') { const n = Math.min(5, Math.ceil(a.len / (a.wid * 1.15))); for (let i = 0; i < n; i++) { const s = (a.len * (i + 0.5)) / n; list.push([cur.x + fx * s, cur.z + fz * s, Math.max(1.6, a.wid * 0.6)]); } }
  else if (a.shape === 'circle') { const f = a.fwd || 0; list.push(a.atTarget ? [cur.tx, cur.tz, a.rad] : [cur.x + fx * f, cur.z + fz * f, a.rad]); }
  else if (a.shape === 'ring') list.push([cur.x, cur.z, a.inner]);      // 고리는 비켜섰던 안쪽이 터진다
  const hit = new Map();
  for (const [x, z, rad] of list) hazard(world, m, { mult: a.mult * R.mult }, x, z, r2(rad), R.delay, hit);
}

// 허깨비: 진짜와 가짜가 자리를 바꾸어 선다
function split(world, run, now) {
  const R = RULES.fake, m = [...run.bosses][0], t = up(run)[0]?.p;
  if (!m || !t || m.state === 'windup' || now < m.stunUntil) { run.fk = now + 700; return; }
  const n = R.n + 1, a0 = Math.random() * Math.PI * 2, spots = [];
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * Math.PI * 2; let x = t.x + Math.sin(a) * 6.5, z = t.z + Math.cos(a) * 6.5; const dx = x - ALTAR.x, dz = z - ALTAR.z, d = Math.hypot(dx, dz);
    if (d > HUNT.r - 2.5) { x = ALTAR.x + (dx / d) * (HUNT.r - 2.5); z = ALTAR.z + (dz / d) * (HUNT.r - 2.5); }
    spots.push([x, z]);
  }
  const [rx, rz] = spots.shift();
  world.moveEnt(m, rx, rz); m.r = Math.atan2(t.x - rx, t.z - rz);
  m.gcd = Math.max(m.gcd, now + 900);
  const ids = [];
  for (const [x, z] of spots) {
    const f = spawn(world, run, x, z, { hp: 0.02, atk: 0.55 }, { fake: 1 });
    f.fake = true; f.poiseMax = 0; f.r = Math.atan2(t.x - x, t.z - z); f.phase = 9; f.gcd = now + 900; f.gone = now + R.sec * 1000; ids.push(f.id);
    engage(world, f, t);
  }
  say(world, run, { s: 'split', id: m.id, x: r2(rx), z: r2(rz), ids, dur: R.sec });
  run.fk = now + (R.sec + rand(R.every) - 6) * 1000;
}

// 쌍둥이: 혼자 남은 쪽이 버티면 다른 쪽이 다시 일어난다
function twinBack(world, run) {
  const f = run.fallen, t = RULES.twin; run.fallen = null;
  if (!run.bosses.size) return;
  const m = spawn(world, run, f.x, f.z, { hp: t.hp, atk: t.atk });
  m.hp = Math.round(m.mhp * t.back); m.phase = m.def.phases.filter((ph) => m.hp <= m.mhp * ph.at).length;
  run.bosses.add(m); world.sendHp(m);
  say(world, run, { s: 'back', id: m.id });
}

export function updateHunt(world, run, now) {
  for (const mem of [...run.mem]) if (!mem.p && now - mem.left > HUNT.keepSec * 1000) detach(world, run, mem);
  if (run.pausedAt || run.state === 'closed') return;
  if (run.state === 'ready') { if (now >= run.until) fight(world, run); return; }
  if (run.state === 'over') { if (now >= run.until) for (const mem of [...run.mem]) { if (mem.p) leaveHunt(world, mem.p, run.won ? 'done' : 'lost'); else detach(world, run, mem); } return; }
  for (const mem of run.mem) if (mem.p && mem.rise && now >= mem.rise) { mem.rise = 0; if (mem.p.dead) { revive(world, mem.p, mem, 0.7); mem.p.graceUntil = now + 2500; } }
  for (const m of [...run.mons]) if (m.gone && now >= m.gone) removeMonster(world, m);
  if (run.fallen && now >= run.fallen.at) twinBack(world, run);
  if (run.mg) mugung(world, run, now);
  if (run.fk && now >= run.fk) split(world, run, now);
  if (run.rg && now >= run.hurtAt) {
    run.hurtAt = now + 500;
    const r = radius(run.rg, now);
    for (const { p } of up(run)) if (Math.hypot(p.x - ALTAR.x, p.z - ALTAR.z) > r + 0.3) sting(world, run, p, RULES.ring.hurt);
  }
  if (run.state === 'fight' && now >= run.until) lose(world, run, 'time');
}

// ---------------------------------------------------------------- 꿈쇠 장비
export function calfRush(world, p) {
  const now = world.now; if (now < (p.calfAt || 0)) return;
  let best = null, bd = 13;
  for (const m of monstersNear(world, p, p.x, p.z, 13)) { const d = Math.hypot(m.x - p.x, m.z - p.z); if (d < bd && m.state !== 'return') { best = m; bd = d; } }
  if (!best) return;
  p.calfAt = now + CALF.cd * 1000;
  show(world, p, 'calf', p.x, p.z, CALF.rad, best.id);
  world.schedule(now + 420, () => {
    if (p.gone) return;
    for (const m of monstersNear(world, p, best.x, best.z, CALF.rad)) {
      const r = strike(world, p, m, CALF.mult, { kind: 'fx', stun: m === best ? CALF.stag / 3 : 0 }); if (!r) continue;
      engage(world, m, p);
      world.sendNear(m, { t: 'hit', s: p.id, g: m.id, d: r.dmg, c: r.crit ? 1 : 0, hp: Math.max(0, m.hp), k: 'fx_calf' });
      if (m.hp <= 0) killMonster(world, m, p);
    }
  });
}

function pay(world, p, iron, essence, gold) {
  if (countItem(p.inv, IRON) < iron) return void world.sys(p, `꿈쇠가 ${iron}개 있어야 합니다.`, 'warn');
  if (countItem(p.inv, 'essence') < essence) return void world.sys(p, `기운 조각이 ${essence}개 있어야 합니다.`, 'warn');
  if (p.gold < gold) return void world.sys(p, '엽전이 모자랍니다.', 'warn');
  return true;
}
function eat(world, p, iron, essence, gold) {
  removeItem(p.inv, IRON, iron); if (essence) removeItem(p.inv, 'essence', essence);
  p.gold -= gold; if (gold) world.sendGold(p);
  const was = growOf(p.hunt.fed); p.hunt.fed += iron; countDeed(world, p, 'iron', iron);
  return growOf(p.hunt.fed) > was ? growOf(p.hunt.fed) : 0;
}
function forge(world, p, slot) {
  if (!EQUIP_SLOTS.includes(slot) || p.lv < HUNT.lv || !nearNpc(world, p, HUNT.npc)) return;
  const id = dreamItem(slot, p.classId), inst = rollOptions({ id, n: 1, r: 3, e: 0 }), iron = DREAM_COST[slot];
  if (!pay(world, p, iron, 0, DREAM_GOLD)) return;
  if (!canAddAll(p.inv, [inst])) return world.sys(p, '가방에 빈칸이 없습니다.', 'warn');
  const grew = eat(world, p, iron, 0, DREAM_GOLD);
  addItem(p.inv, id, 1, inst);
  world.sendInv(p);
  tell(world, p, { s: 'made', it: inst, grew, h: p.hunt });
  countDeed(world, p, 'dreamGear', 1);
  world.savePlayer(p);
}
// 영웅 등급의 꿈쇠 장비를 전설로 깨운다. msg: { i 가방 칸 | k 찬 부위, u 고른 고유 능력 }
function wake(world, p, msg) {
  if (!nearNpc(world, p, HUNT.npc)) return;
  const on = EQUIP_SLOTS.includes(msg.k), it = on ? p.eq[msg.k] : isInt(msg.i, 0, p.inv.length - 1) ? p.inv[msg.i] : null;
  if (!it || !isDream(it.id) || it.r !== 3 || !uniquesFor(ITEMS[it.id].slot).includes(msg.u)) return;
  if (!pay(world, p, WAKE.iron, WAKE.essence, 0)) return;
  wakeOptions(it, msg.u);
  const grew = eat(world, p, WAKE.iron, WAKE.essence, 0);
  if (on) { recalc(p); world.sendEq(p); world.sendStats(p); world.sendHp(p); }
  world.sendInv(p);
  legend(world, p, it);
  tell(world, p, { s: 'woke', it, grew, h: p.hunt });
  world.savePlayer(p);
}

// ---------------------------------------------------------------- 깨달음
export function gainInsight(world, p, xp) {
  const was = p.ins.n, got = feedInsight(p.ins, xp);
  if (got) { countDeed(world, p, 'insight', p.ins.n); world.sendNear(p, { t: 'fx', id: p.id, f: 'insight', x: r2(p.x), z: r2(p.z), rad: 2 }); world.savePlayer(p); }
  if (xp > 0 && was < INSIGHT.max) world.send(p, { t: 'ins', ins: p.ins, got: got || undefined });
}
const calm = (world, p) => { if ((p.run && p.run.state !== 'ready') || world.now - p.lastCombatAt < 4000) { world.sys(p, '싸우는 중에는 바꿀 수 없습니다.', 'warn'); return false; } return true; };
function after(world, p) { const k = p.hp / p.stats.mhp; recalc(p); p.hp = Math.max(1, Math.min(p.stats.mhp, p.stats.mhp * k)); world.sendStats(p); world.sendVitals(p); world.sendHp(p); world.send(p, { t: 'ins', ins: p.ins }); }
function road(world, p, k, n = 1) {
  if (typeof k !== 'string' || !Object.hasOwn(ROADS, k) || !isInt(n, 1, INSIGHT.road) || !calm(world, p)) return;
  const can = Math.min(n, insightLeft(p.ins), INSIGHT.road - (p.ins.s[k] || 0));
  if (can < 1) return;
  p.ins.s[k] = (p.ins.s[k] || 0) + can;
  after(world, p); world.savePlayer(p);
}
function unroad(world, p) { if (!Object.keys(p.ins.s).length || !calm(world, p)) return; p.ins.s = {}; after(world, p); world.savePlayer(p); }

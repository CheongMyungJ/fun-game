// 끝없는 고개(shared/gogae.js). run.gg 가 있는 도전이다. 가호 고르기는 시련(trial.js)의 것을 함께 쓴다.
//   pick(가호) → toll(범에게 값을 치른다) → go(다음 고개로) → ready → fight → pick → …
//   자리는 들판의 고개를 빌리되 저마다 다른 공간(run.grid)이라 들판의 요괴와 사람은 보이지 않는다.
import {
  GOGAE, TTEOK, passOf, passPower, passCount, passSec, isBossPass, passGain, gogaeWeek, GOGAE_FIRST, rollGogaeWeek, farther, curseCount,
} from '../../shared/gogae.js';
import { CURSES, rollCurses } from '../../shared/curses.js';
import { MONSTERS, ELITE_IDS, eliteDef, scaleDef } from '../../shared/monsters.js';
import { MOVES_OF, bossMul } from '../../shared/mare.js';
import { weekKey } from '../../shared/trial.js';
import { dayKey } from '../../shared/daily.js';
import { ITEMS } from '../../shared/items.js';
import { tierAt } from '../../shared/constants.js';
import { nextRunId, openGrid, closeRun, backHome, revive, startPick, detach, alive } from './trial.js';
import { gather } from './invite.js';
import { recalc } from './player.js';
import { createMonster, removeMonster, spotNear } from './monsters.js';
import { giveItems, addXp, rollDrop } from './rewards.js';
import { canAddAll } from './inventory.js';
import { questCredit } from './quests.js';
import { countDeed } from './deeds.js';
import { chron } from './trace.js';
import { releaseForm, backPoint } from './form.js';
import { startMare, mareEnd } from './mare.js';
import { setCurse, curseMul, curseTime, curseTick } from './curse.js';

const say = (world, run, o) => { const s = JSON.stringify({ t: 'gg', ...o }); for (const x of run.mem) if (x.p) world.send(x.p, s); };
const tell = (world, p, o) => world.send(p, { t: 'gg', ...o });
const here = (run) => run.mem.filter((x) => x.p);
// 시험용 명령(/gogae week)으로 정한 주가 있으면 그 주로
const wkOf = (world) => world.gogaeWk || weekKey(world.now);

// ---------------------------------------------------------------- 주간 순위(혼자 solo, 함께 party)
function board(world) { const wk = weekKey(world.now); if (world.gogaeBoard?.wk !== wk) world.gogaeBoard = { wk, solo: [], party: [] }; return world.gogaeBoard; }
export const gogaeState = (world) => board(world);
export function restoreGogae(world, saved) {
  if (!saved || saved.wk !== weekKey(world.now)) return;
  const ok = (l) => (Array.isArray(l) ? l.filter((x) => x && Number.isInteger(x.id) && Number.isInteger(x.k) && Number.isFinite(x.s) && Number.isFinite(x.at) && typeof x.n === 'string').slice(0, GOGAE.board) : []);
  world.gogaeBoard = { wk: saved.wk, solo: ok(saved.solo), party: ok(saved.party) };
}
function record(world, run, p, k, s) {
  const b = board(world), key = run.size > 1 ? 'party' : 'solo', old = b[key].find((x) => x.id === p.charId), e = { id: p.charId, n: p.name, c: p.classId, k, s, m: run.size, at: world.now };
  if (old && farther(old, e) <= 0) return;
  b[key] = [...b[key].filter((x) => x !== old), e].sort(farther).slice(0, GOGAE.board);
}
const ranks = (world, p, key) => ({ rank: board(world)[key].findIndex((x) => x.id === p.charId) + 1, list: board(world)[key].slice(0, 20).map(({ id, n, c, k, s, m }) => ({ n, c, k, s, m, me: id === p.charId ? 1 : undefined })) });
const sendRec = (world, p) => tell(world, p, { s: 'rec', g: p.gg });

// ---------------------------------------------------------------- 들어가기
export function handleGogae(world, p, msg) {
  const run = p.run?.gg ? p.run : null, a = msg.a;
  if (a === 'board') { const due = firsts(world, p); if (due.length) { world.send(p, { t: 'loot', items: due, gold: 0, xp: 0 }); world.sendInv(p); } if (rollGogaeWeek(p.gg, world.now) || due.length) sendRec(world, p); return tell(world, p, { s: 'board', solo: ranks(world, p, 'solo'), party: ranks(world, p, 'party') }); }
  if (a === 'go') return gather(world, p, {
    what: '고개 넘기가', solo: !!msg.solo, minLv: GOGAE.lv, sec: GOGAE.joinSec, begin: (list) => begin(world, list),
    ask: { t: 'gg', s: 'req', n: p.name, sec: GOGAE.joinSec }, wait: (n) => ({ t: 'gg', s: 'wait', sec: GOGAE.joinSec, n }),
  });
  if (a === 'claim') return claim(world, p);
  if (run && a === 'pay') return pay(world, run, p, msg.id);
}

export function begin(world, list, k = 1) {
  const run = {
    id: nextRunId(), grid: openGrid(), gg: { x: 0, z: 0 }, k, from: k, cleared: k - 1, state: 'pick', until: 0, mons: new Set(), waves: [], wave: 0, floorEnd: 0, pausedAt: 0, wk: wkOf(world),
    size: list.length, tteok: GOGAE.tteok, cu: {}, sec: 0, turn: 0, hurt: false, toll: null,
    mem: list.map((p) => ({ cid: p.charId, name: p.name, p: null, boons: {}, picks: Math.max(1, k - 1), ch: null, sum: { xp: 0, gold: 0, items: {} }, down: false, left: 0 })),
  };
  world.runs.set(run.id, run); setPlace(run);
  list.forEach((p, i) => {
    const mem = run.mem[i]; world.runByChar.set(p.charId, run); releaseForm(world, p, 'move');
    mem.p = p; p.run = run; p.mem = mem; p.phoenixUsed = false; p.ret = backPoint(p);
  });
  for (const x of run.mem) { arrive(world, run, x); tell(world, x.p, inMsg(run, x)); world.savePlayer(x.p); }
  startPick(world, run);
}
function setPlace(run) { const q = (run.pass = passOf(run.wk, run.k)); run.gg.x = q.v.x; run.gg.z = q.v.z; }
const inMsg = (run, mem) => ({ s: 'in', k: run.k, v: run.pass.v.id, m: run.mem.map((x) => x.name), boons: mem.boons, cu: run.cu, tteok: run.tteok, sec: Math.round(run.sec) });
function arrive(world, run, mem) {
  const p = mem.p, i = run.mem.indexOf(mem), off = (i - (run.mem.length - 1) / 2) * 2.2;
  world.teleport(p, run.gg.x + off, run.gg.z + GOGAE.R - 5, Math.PI, run.grid);
  recalc(p); world.sendStats(p);
}

// ---------------------------------------------------------------- 범이 값을 달라고 한다
// 가호를 다 골랐다(trial.js). 첫 고개는 그냥 넘는다
export function gogaeNext(world, run) {
  if (run.k === run.from) return ready(world, run);
  const opts = rollCurses(run.cu, 3); run.turn++;
  if (!opts.length) return go(world, run);
  const l = here(run), who = l[(run.turn - 1) % Math.max(1, l.length)];
  run.state = 'toll'; run.until = world.now + GOGAE.tollSec * 1000; run.toll = { opts, cid: who?.cid };
  sendToll(world, run);
}
const sendToll = (world, run) => { const w = run.mem.find((x) => x.cid === run.toll.cid); say(world, run, { s: 'toll', k: run.k, opts: run.toll.opts, who: w?.p?.id ?? 0, name: w?.name || '', tteok: run.tteok, cu: run.cu, until: run.until }); };
function pay(world, run, p, id) {
  const T = run.toll; if (run.state !== 'toll' || !T || T.cid !== p.charId) return;
  if (id === TTEOK ? run.tteok < 1 : !T.opts.includes(id)) return;
  paid(world, run, id);
}
function paid(world, run, id) {
  if (id === TTEOK) { run.tteok--; run.ate = (run.ate || 0) + 1; } else { run.cu[id] = (run.cu[id] || 0) + 1; setCurse(run, run.cu); for (const x of here(run)) { recalc(x.p); world.sendStats(x.p); } }
  run.toll = null; say(world, run, { s: 'paid', id, tteok: run.tteok, cu: run.cu });
  run.state = 'go'; run.until = world.now + 1900; run.leaving = false;
}
function go(world, run) { run.state = 'go'; run.toll = null; run.leaving = false; run.until = world.now + 200; }

// ---------------------------------------------------------------- 고개
function ready(world, run) {
  run.state = 'ready'; run.until = world.now + GOGAE.startSec * 1000; run.n = here(run).length || 1; run.wave = 0; run.hurt = false;
  const q = run.pass, pow = passPower(run.k), cu = curseMul(run), head = 1 + GOGAE.perHead * (run.n - 1);
  run.pow = { hp: pow.hp * cu.hp * head, atk: pow.atk * cu.atk };
  run.waves = q.boss ? [[{ m: q.boss, boss: true }]] : Array.from({ length: q.waves }, (_, w) => { const n = passCount(run.k, run.n), last = w === q.waves - 1; return Array.from({ length: last && q.elites ? Math.ceil(n * 0.7) : n }, (_, i) => ({ m: q.kinds[(i + w) % q.kinds.length], elite: last && i < q.elites })); });
  say(world, run, { s: 'pass', k: run.k, v: q.v.id, boss: q.boss, at: run.until, cu: run.cu, tteok: run.tteok, sec: Math.round(run.sec) });
}
function spawnWave(world, run) {
  const r3 = (v) => Math.round(v * 1000) / 1000, L = GOGAE.mlv;
  for (const o of run.waves[run.wave++]) {
    const M = MONSTERS[o.m], bm = o.boss ? bossMul(o.m, L).hp * (GOGAE.base.bossHp / GOGAE.base.hp) : GOGAE.ease[run.pass.v.land], am = o.boss ? 1 : 0.6 + GOGAE.ease[run.pass.v.land] * 0.4;
    let def = scaleDef(M, L, { hp: r3(run.pow.hp * bm), atk: r3(run.pow.atk * am) });
    if (o.elite) def = eliteDef(def, ELITE_IDS[Math.floor(Math.random() * ELITE_IDS.length)]);
    def = { ...def, aggro: 99, leash: 999 };
    const a = o.boss ? Math.PI : Math.random() * Math.PI * 2, d = o.boss ? 7 : 8 + Math.random() * 6, [x, z] = spotNear(def, run.gg.x + Math.sin(a) * d, run.gg.z + Math.cos(a) * d, 2, run);
    const m = createMonster(world, def, x, z, { run });
    m.awake = true; m.nextScan = world.now + 900; run.mons.add(m);
    if (o.boss && MOVES_OF[o.m]) startMare(world, m, { first: 14 });
  }
  say(world, run, { s: 'left', n: run.mons.size, w: run.wave, ws: run.waves.length, until: run.floorEnd });
}
export function gogaeKill(world, m, killer) {
  const run = m.run;
  if (killer) { countDeed(world, killer, 'kill', 1); if (m.def.elite) countDeed(world, killer, 'elite', 1); }
  if (run.state !== 'fight') return;
  if (m.def.boss) { mareEnd(world, m); for (const q of [...run.mons]) removeMonster(world, q); run.mons.clear(); }      // 우두머리가 쓰러지면 불려 나온 것도 함께 사라진다
  if (run.mons.size) return say(world, run, { s: 'left', n: run.mons.size, w: run.wave, ws: run.waves.length, until: run.floorEnd });
  if (run.wave < run.waves.length) return spawnWave(world, run);
  cleared(world, run);
}

// 처음 넘은 고개의 상. 가방이 가득 차 못 받았으면 다음 고개를 넘거나 떡장수의 창을 열 때 다시 준다
function firsts(world, p) {
  const g = p.gg, out = [];
  GOGAE_FIRST.forEach((F, i) => { if (g.best < F.k || g.ms >> i & 1) return; const items = F.items.map(([id, n]) => ({ id, n })); if (!canAddAll(p.inv, items)) return world.sys(p, `가방에 자리가 없어 ${F.k}고개의 상을 받지 못했습니다. 비운 뒤 떡장수를 찾아가세요.`, 'warn'); g.ms |= 1 << i; out.push(...giveItems(world, p, items)); });
  return out;
}
function cleared(world, run) {
  const k = run.k, now = world.now, boss = isBossPass(k), sec = (now - run.startAt) / 1000; run.sec += sec; run.cleared = k;
  let cakes = 0, why = ''; if (boss) { cakes = 1; why = 'boss'; } if (!run.hurt) { cakes++; why = why ? 'both' : 'safe'; }
  const had = run.tteok; run.tteok = Math.min(GOGAE.hold, run.tteok + cakes); cakes = run.tteok - had;
  run.k = k + 1;
  for (const mem of run.mem) {
    const p = mem.p; mem.picks = 1; if (!p) continue;
    if (mem.down) revive(world, p, mem); else { p.hp = Math.min(p.stats.mhp, p.hp + p.stats.mhp * 0.2); p.mp = Math.min(p.stats.mmp, p.mp + p.stats.mmp * 0.3); world.sendVitals(p); world.sendHp(p); }
    p.dryHp = p.hp;
    const g = p.gg, r = passGain(k), items = [{ id: 'essence', n: r.essence }], day = dayKey(now), gold = Math.round(r.gold * (1 + p.stats.mods.gold));
    if (g.day !== day) { g.day = day; g.n = 0; }
    if (boss) { items.push(rollDrop(p, tierAt(p.lv), 2)); if (g.n < GOGAE.iron) { g.n++; items.push({ id: 'star_iron', n: 1 }); } }
    rollGogaeWeek(g, now); g.t++; if (k > g.wf) g.wf = k;
    if (k > g.best) { g.best = k; mem.record = true; if (boss) chron(world, p, 'gogae', { a: k }); }
    const got = giveItems(world, p, items, boss ? '고개의 우두머리가 남긴 것' : ''), due = firsts(world, p); if (due.length) { mem.first = k; got.push(...due); } p.gold += gold;
    mem.sum.xp += r.xp; mem.sum.gold += gold; for (const it of got) if (ITEMS[it.id].type !== 'equip') mem.sum.items[it.id] = (mem.sum.items[it.id] || 0) + it.n; else (mem.sum.gear ||= []).push(it);
    world.send(p, { t: 'loot', items: got, gold, xp: r.xp }); world.sendGold(p); world.sendInv(p);
    record(world, run, p, k, Math.round(run.sec * 10) / 10); sendRec(world, p); addXp(world, p, r.xp); questCredit(world, p, 'gogae', k, 1); countDeed(world, p, 'gogae', k);
  }
  say(world, run, { s: 'clear', k, sec: Math.round(sec * 10) / 10, cakes, why, tteok: run.tteok });
  run.state = 'rest'; run.until = now + 1500;      // 숨을 고른 뒤 가호를 고른다
}
export const gogaeHurt = (world, run) => { if (run.state !== 'fight' || run.hurt) return; run.hurt = true; say(world, run, { s: 'hurt' }); };

// ---------------------------------------------------------------- 매 틱
export function updateGogae(world, run, now) {
  for (const mem of [...run.mem]) if (!mem.p && now - mem.left > 60000) detach(world, run, mem);
  if (run.pausedAt || run.state === 'closed') return;
  if (run.state === 'fight') {
    if (run.curse) curseTick(world, run, now, here(run).map((x) => x.p));
    if (now >= run.floorEnd) { run.state = 'over'; run.why = 'time'; run.until = now + 1800; say(world, run, { s: 'time' }); }
    return;
  }
  if (now < run.until) return;
  if (run.state === 'rest') startPick(world, run);
  else if (run.state === 'toll') paid(world, run, run.tteok > 0 ? TTEOK : run.toll.opts[0]);
  else if (run.state === 'go') {
    if (!run.leaving) { run.leaving = true; run.pass = passOf(run.wk, run.k); run.until = now + 450; return say(world, run, { s: 'go', k: run.k, v: run.pass.v.id }); }      // 화면이 어두워지는 사이에
    setPlace(run); for (const x of here(run)) arrive(world, run, x);
    run.until = now + GOGAE.goSec * 1000; run.state = 'land';
  } else if (run.state === 'land') ready(world, run);
  else if (run.state === 'ready') { run.state = 'fight'; run.startAt = now; run.floorEnd = now + passSec(run.k) * 1000 * curseTime(run); run.thornAt = 0; spawnWave(world, run); }
  else if (run.state === 'over') for (const mem of [...run.mem]) { if (mem.p) exitGogae(world, mem.p, run.why); else detach(world, run, mem); }
}

// ---------------------------------------------------------------- 나가기와 다시 들어오기
export function exitGogae(world, p, why) {
  const run = p.run, mem = p.mem, key = run.size > 1 ? 'party' : 'solo';
  detach(world, run, mem); backHome(world, p);
  tell(world, p, { s: 'end', why, k: run.cleared >= run.from ? run.cleared : 0, sec: Math.round(run.sec), rec: mem.record ? 1 : 0, first: mem.first, sum: mem.sum, rank: board(world)[key].findIndex((x) => x.id === p.charId) + 1, party: run.size > 1 ? 1 : 0, ate: run.ate || 0, cu: curseCount(run.cu) });
  world.savePlayer(p);
}
export const leaveGogae = (world, p) => exitGogae(world, p, 'quit');
export function gogaeJoinWorld(world, p, run) {
  const mem = run.mem.find((x) => x.cid === p.charId), at = { x: p.x, z: p.z, r: p.r };
  if (run.pausedAt) { const d = world.now - run.pausedAt; run.floorEnd += d; run.until += d; if (run.startAt) run.startAt += d; run.pausedAt = 0; }
  mem.p = p; mem.left = 0; p.run = run; p.mem = mem; p.phoenixUsed = !!mem.phoenix; p.ret = at;
  arrive(world, run, mem); tell(world, p, inMsg(run, mem));
  if (run.state === 'toll') sendToll(world, run);
  else if (run.state === 'fight' || run.state === 'ready') { tell(world, p, { s: 'pass', k: run.k, v: run.pass.v.id, boss: run.pass.boss, at: run.state === 'ready' ? run.until : 0, cu: run.cu, tteok: run.tteok, sec: Math.round(run.sec) }); if (run.state === 'fight') tell(world, p, { s: 'left', n: run.mons.size, w: run.wave, ws: run.waves.length, until: run.floorEnd }); }
}

// ---------------------------------------------------------------- 지난주의 상
function claim(world, p) {
  if (rollGogaeWeek(p.gg, world.now)) sendRec(world, p);
  const r = gogaeWeek(p.gg.last); if (!r) return;
  const items = r.items.map(([id, n]) => ({ id, n })); if (!canAddAll(p.inv, items)) return world.sys(p, '가방이 가득 차서 상을 받을 수 없습니다.', 'warn');
  p.gg.last = 0; const got = giveItems(world, p, items); p.gold += r.gold;
  world.send(p, { t: 'loot', items: got, gold: r.gold, xp: 0 }); world.sendGold(p); world.sendInv(p); sendRec(world, p); world.savePlayer(p);
}

// ---------------------------------------------------------------- 시험용 명령: /gogae [k] | toll | pay 저주 | clear | cu 저주 겹 | tteok n | end
export function gogaeCheat(world, p, a) {
  const run = p.run?.gg ? p.run : null, n = Math.floor(Number(a[0]));
  if (!run) { if (!p.run) begin(world, [p], n > 0 ? n : 1); return; }
  if (a[0] === 'clear' && run.state === 'fight') { for (const m of [...run.mons]) removeMonster(world, m); run.mons.clear(); run.wave = run.waves.length; cleared(world, run); }
  else if (a[0] === 'cu' && CURSES[a[1]]) { run.cu[a[1]] = Math.min(CURSES[a[1]].max, Number(a[2]) || 1); setCurse(run, run.cu); }
  else if (a[0] === 'tteok') run.tteok = Math.max(0, Math.min(GOGAE.hold, Number(a[1]) || 0));
  else if (a[0] === 'end') { run.state = 'over'; run.why = 'dead'; run.until = 0; }
  else if (n > 0) { for (const m of [...run.mons]) removeMonster(world, m); run.mons.clear(); run.k = n; run.from = 0; go(world, run); }
}

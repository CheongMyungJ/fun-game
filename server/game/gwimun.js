// 귀문(shared/gwimun.js). run.gwi 가 있는 도전이다.
//   ready(마주 서기) → fight(넋 모으기) → lord(문지기) → over(다음 단을 열지, 다시 할지 고른다)
//   자리는 끝없는 고개의 싸움터를 빌리되 저마다 다른 공간(run.grid)이다.
import {
  GWI, FLAMES, FLAME_IDS, FLAME, GWI_FIRST, GWI_SHOP, CARVE, gwiWeek, lordOf, woesOf, gwiDef, gwiCap, gwiOpen, gwiJump, gwiPay, gwiLegend, gwiNewTok, gwiWeekPay, rollGwiWeek, gwiLeft, gwiBetter, canCarve, carveList,
} from '../../shared/gwimun.js';
import { powerOf } from '../../shared/power.js';
import { ELITE_IDS, eliteDef } from '../../shared/monsters.js';
import { MOVES_OF } from '../../shared/mare.js';
import { weekKey } from '../../shared/trial.js';
import { dayKey } from '../../shared/daily.js';
import { ITEMS } from '../../shared/items.js';
import { EQUIP_SLOTS, tierAt } from '../../shared/constants.js';
import { nextRunId, openGrid, closeRun, backHome, revive } from './trial.js';
import { gather } from './invite.js';
import { recalc, addBuff } from './player.js';
import { createMonster, removeMonster, spotNear } from './monsters.js';
import { giveItems, addXp, rollDrop } from './rewards.js';
import { canAddAll } from './inventory.js';
import { countDeed } from './deeds.js';
import { releaseForm, backPoint } from './form.js';
import { startMare, mareEnd } from './mare.js';
import { setCurse, curseTick } from './curse.js';
import { isInt, r2 } from './util.js';

const say = (world, run, o) => { const s = JSON.stringify({ t: 'gwi', ...o }); for (const x of run.mem) if (x.p) world.send(x.p, s); };
const tell = (world, p, o) => world.send(p, { t: 'gwi', ...o });
const here = (run) => run.mem.filter((x) => x.p);
const weekNow = (world) => world.gwiWk || weekKey(world.now);      // 시험용 명령(/gwi week)으로 정한 주가 있으면 그 주로
// 동료와 요괴는 들어오지 않으므로 내 몸과 장비의 힘만 본다
export const powerNow = (p) => powerOf({ classId: p.classId, lv: p.lv, eq: p.eq, sk: p.sk, mods: [p.ownMods] });
const openFor = (p) => gwiOpen(p.gwi, powerNow(p));

// ---------------------------------------------------------------- 주간 순위(혼자 solo, 함께 party)
function board(world) { const wk = weekKey(world.now); if (world.gwiBoard?.wk !== wk) world.gwiBoard = { wk, solo: [], party: [] }; return world.gwiBoard; }
export const gwiState = (world) => board(world);
export function restoreGwi(world, saved) {
  if (!saved || saved.wk !== weekKey(world.now)) return;
  const ok = (l) => (Array.isArray(l) ? l.filter((x) => x && Number.isInteger(x.id) && Number.isInteger(x.k) && Number.isFinite(x.s) && Number.isFinite(x.at) && typeof x.n === 'string').slice(0, GWI.board) : []);
  world.gwiBoard = { wk: saved.wk, solo: ok(saved.solo), party: ok(saved.party) };
}
function record(world, run, p, k, s) {
  const b = board(world), key = run.size > 1 ? 'party' : 'solo', old = b[key].find((x) => x.id === p.charId), e = { id: p.charId, n: p.name, c: p.classId, k, s, m: run.size, at: world.now };
  if (old && gwiBetter(old, e) <= 0) return;
  b[key] = [...b[key].filter((x) => x !== old), e].sort(gwiBetter).slice(0, GWI.board);
}
const rankOf = (world, p, key) => board(world)[key].findIndex((x) => x.id === p.charId) + 1;
const ranks = (world, p, key) => ({ rank: rankOf(world, p, key), list: board(world)[key].slice(0, 20).map(({ id, n, c, k, s, m }) => ({ n, c, k, s, m, me: id === p.charId ? 1 : undefined })) });
const sendRec = (world, p) => tell(world, p, { s: 'rec', g: p.gwi });

// ---------------------------------------------------------------- 부름
export function handleGwi(world, p, msg) {
  const a = msg.a, run = p.run?.gwi ? p.run : null;
  if (a === 'board') {
    const due = firsts(world, p); if (due.length) { world.send(p, { t: 'loot', items: due, gold: 0, xp: 0 }); world.sendInv(p); }
    if (rollGwiWeek(p.gwi, world.now) || due.length) sendRec(world, p);
    return tell(world, p, { s: 'board', solo: ranks(world, p, 'solo'), party: ranks(world, p, 'party') });
  }
  if (a === 'claim') return claim(world, p);
  if (a === 'buy') return buy(world, p, msg.i);
  if (a === 'carve') return carve(world, p, msg);
  if (a === 'go') {
    const n = msg.n; if (!isInt(n, 1, GWI.max)) return;
    if (p.lv >= GWI.lv && n > openFor(p)) return world.sys(p, '아직 열리지 않은 단입니다.', 'warn');
    return gather(world, p, {
      what: '귀문 닫기가', solo: !!msg.solo, minLv: GWI.lv, sec: GWI.joinSec, begin: (list) => begin(world, list, n),
      ask: { t: 'gwi', s: 'req', n: p.name, k: n, sec: GWI.joinSec }, wait: (c) => ({ t: 'gwi', s: 'wait', sec: GWI.joinSec, n: c }),
    });
  }
  if (run && a === 'next' && run.state === 'over' && here(run)[0]?.p === p && isInt(msg.n, 1, openFor(p))) restart(world, run, msg.n);
}

export function begin(world, list, n) {
  const run = {
    id: nextRunId(), grid: openGrid(), gwi: { x: 0, z: 0 }, n, state: 'ready', until: 0, end: 0, pausedAt: 0, mons: new Set(), flames: [], size: list.length,
    mem: list.map((p) => ({ cid: p.charId, name: p.name, p, boons: {}, down: false, rise: 0, left: 0 })),
  };
  world.runs.set(run.id, run);
  for (const mem of run.mem) {
    const p = mem.p; world.runByChar.set(p.charId, run); releaseForm(world, p, 'move');
    p.run = run; p.mem = mem; p.phoenixUsed = true; p.ret = backPoint(p);
  }
  restart(world, run, n);
  for (const { p } of run.mem) world.savePlayer(p);
}
function restart(world, run, n) {
  const now = world.now, W = gwiWeek(weekNow(world));
  for (const m of [...run.mons]) removeMonster(world, m); run.mons.clear();
  Object.assign(run, { n, W, state: 'ready', until: now + GWI.readySec * 1000, end: 0, startAt: 0, soul: 0, count: 0, falls: 0, flames: [], flameNo: 0, nextAt: 0, won: false, heads: here(run).length || 1, lord: null });
  run.gwi.x = W.v.x; run.gwi.z = W.v.z;
  setCurse(run, woesOf(W, n));
  for (const mem of here(run)) { mem.down = false; mem.rise = 0; arrive(world, run, mem, true); }
  say(world, run, inMsg(run));
}
const inMsg = (run) => ({ s: 'in', k: run.n, v: run.W.v.id, kinds: run.W.kinds, lord: lordOf(run.W, run.n), cu: run.curse || {}, at: run.until, m: run.mem.map((x) => x.name) });
function arrive(world, run, mem, full) {
  const p = mem.p, i = run.mem.indexOf(mem), off = (i - (run.mem.length - 1) / 2) * 2.2;
  if (p.dead) revive(world, p, mem, 1);
  world.teleport(p, run.gwi.x + off, run.gwi.z + GWI.R - 6, Math.PI, run.grid);
  recalc(p); if (full) { p.hp = p.stats.mhp; p.mp = p.stats.mmp; }
  p.dryHp = p.hp; world.sendStats(p); world.sendVitals(p); world.sendHp(p);
}

// ---------------------------------------------------------------- 쏟아지는 요괴
const levelOf = (run) => Math.max(1, ...here(run).map((x) => x.p.lv));
function pour(world, run) {
  const now = world.now, { x: cx, z: cz } = run.gwi, lv = levelOf(run);
  while (run.mons.size < gwiCap(run.heads)) {
    const no = run.count++, elite = no % GWI.eliteEvery === GWI.eliteEvery - 2; let def = gwiDef(run.W.kinds[Math.floor(Math.random() * run.W.kinds.length)], run.n, lv, { heads: run.heads });
    if (elite) def = eliteDef(def, ELITE_IDS[Math.floor(Math.random() * ELITE_IDS.length)]);
    // 반은 문에서, 반은 둘레의 어둠에서
    const gate = no % 2 === 0, a = gate ? Math.PI + (Math.random() - 0.5) * 0.7 : Math.random() * Math.PI * 2, d = gate ? GWI.R - 3 : 9 + Math.random() * 5, [x, z] = spotNear(def, cx + Math.sin(a) * d, cz + Math.cos(a) * d, 1.8, run);
    const m = createMonster(world, def, x, z, { run }); m.awake = true; m.nextScan = now + 500 + Math.random() * 500; run.mons.add(m);
  }
  run.nextAt = now + 7000;
}
const soulMsg = (run) => ({ s: 'soul', v: Math.min(100, Math.round(run.soul * 10) / 10), end: run.end });
export function gwiKill(world, m, killer) {
  const run = m.run;
  if (killer) { countDeed(world, killer, 'kill', 1); if (m.def.elite) countDeed(world, killer, 'elite', 1); }
  if (run.state === 'lord') { if (m === run.lord) { mareEnd(world, m); if (killer) countDeed(world, killer, 'boss', 1); win(world, run); } return; }
  if (run.state !== 'fight') return;
  run.soul += m.def.elite ? GWI.eliteFill : GWI.fill;
  if (m.def.elite) flame(world, run, m.x, m.z);
  say(world, run, soulMsg(run));
  if (run.soul >= 100) return wake(world, run);
  if (run.mons.size <= gwiCap(run.heads) * 0.45) pour(world, run);
}
function wake(world, run) {
  for (const m of [...run.mons]) removeMonster(world, m); run.mons.clear();
  run.state = 'wake'; run.until = world.now + GWI.bossWait * 1000; say(world, run, { s: 'wake', lord: lordOf(run.W, run.n), at: run.until });
}
function lord(world, run) {
  const id = lordOf(run.W, run.n), def = gwiDef(id, run.n, levelOf(run), { heads: run.heads, boss: true }), [x, z] = spotNear(def, run.gwi.x, run.gwi.z - 8, 1.5, run), m = createMonster(world, def, x, z, { run });
  m.awake = true; m.r = 0; m.nextScan = world.now + 700; run.mons.add(m); run.lord = m; run.state = 'lord';
  if (MOVES_OF[id]) startMare(world, m, { first: 12 });
  say(world, run, { s: 'lord', id: m.id, lord: id, end: run.end });
}

// ---------------------------------------------------------------- 넋불
function flame(world, run, x, z) { const f = { no: ++run.flameNo, k: FLAME_IDS[Math.floor(Math.random() * FLAME_IDS.length)], x, z, until: world.now + FLAME.stay * 1000 }; run.flames.push(f); say(world, run, { s: 'flame', no: f.no, k: f.k, x: r2(x), z: r2(z), until: f.until }); }
function touchFlames(world, run, now) {
  for (const f of [...run.flames]) {
    const by = run.mem.find((x) => x.p && !x.p.dead && Math.hypot(x.p.x - f.x, x.p.z - f.z) < FLAME.rad); if (!by && now < f.until) continue;
    run.flames.splice(run.flames.indexOf(f), 1); say(world, run, { s: 'gone', no: f.no, by: by?.p.id || 0, k: f.k }); if (!by) continue;
    const F = FLAMES[f.k];
    for (const { p } of here(run)) {
      if (p.dead) continue;
      addBuff(world, p, { id: 'gwi_' + f.k, name: F.name, ...F.buff }, F.sec);
      if (F.heal) { p.hp = Math.min(p.stats.mhp, p.hp + p.stats.mhp * F.heal); p.mp = p.stats.mmp; p.dryHp = p.hp; world.sendVitals(p); world.sendHp(p); }
      if (f.k === 'wind') for (const k of Object.keys(p.cds)) if (k !== 'potion' && p.cds[k] > now) { p.cds[k] = now; world.send(p, { t: 'cd', k, until: now }); }
    }
  }
}

// ---------------------------------------------------------------- 닫거나, 못 닫거나
// 처음 닫은 단의 상. 가방이 가득 차 못 받았으면 창을 열 때 다시 준다
function firsts(world, p) {
  const g = p.gwi, out = [];
  GWI_FIRST.forEach((F, i) => { if (g.best < F.n || g.ms >> i & 1) return; const items = F.items.map(([id, n]) => ({ id, n })); if (!canAddAll(p.inv, items)) return world.sys(p, `가방에 자리가 없어 귀문 ${F.n}단의 상을 받지 못했습니다. 비운 뒤 귀문 창을 다시 여세요.`, 'warn'); g.ms |= 1 << i; out.push(...giveItems(world, p, items)); });
  return out;
}
function finish(world, run, won) {
  for (const m of [...run.mons]) { if (m.mare) mareEnd(world, m); if (!m.dead) removeMonster(world, m); } run.mons.clear();
  for (const f of run.flames) say(world, run, { s: 'gone', no: f.no, by: 0, k: f.k });
  Object.assign(run, { state: 'over', won, until: world.now + GWI.overSec * 1000, flames: [], lord: null });
  for (const mem of here(run)) { mem.rise = 0; if (mem.p.dead) revive(world, mem.p, mem, 0.6); mem.p.hp = mem.p.stats.mhp; world.sendVitals(mem.p); world.sendHp(mem.p); }
}
function win(world, run) {
  const now = world.now, left = Math.max(0, (run.end - now) / 1000), sec = Math.max(1, Math.round((now - run.startAt) / 100) / 10), jump = gwiJump(left), day = dayKey(now), lead = here(run)[0];
  finish(world, run, true);
  for (const mem of here(run)) {
    const p = mem.p, g = p.gwi, mine = openFor(p), n = Math.min(run.n, mine + GWI.carry), full = gwiLeft(g, day) > 0, pay = gwiPay(n, p.lv, full), fresh = n > g.best, tok = pay.tok + gwiNewTok(n, g.best);
    if (full) { if (g.day !== day) { g.day = day; g.dn = 0; } g.dn++; }
    rollGwiWeek(g, now); g.t++; g.tok += tok; g.open = Math.min(GWI.max, Math.max(g.open, n + jump)); if (fresh) g.best = n;
    if (n > g.wn || (n === g.wn && sec < g.ws)) { g.wn = n; g.ws = Math.round(sec); }
    const items = pay.items.map(([id, c]) => ({ id, n: c })); if (pay.gear) items.unshift(rollDrop(p, tierAt(p.lv), Math.random() < gwiLegend(n) ? 4 : 3));
    const got = [...giveItems(world, p, items, '귀문을 닫은 상'), ...firsts(world, p)], gold = Math.round(pay.gold * (1 + p.stats.mods.gold)); p.gold += gold;
    world.sendGold(p); world.sendInv(p); addXp(world, p, pay.xp); countDeed(world, p, 'gwi', n);
    if (n === run.n) record(world, run, p, n, sec);
    tell(world, p, { s: 'won', k: run.n, sec, left: Math.round(left), jump, open: openFor(p), fresh: fresh ? 1 : 0, full: full ? 1 : 0, rest: gwiLeft(g, day), items: got, gold, xp: pay.xp, tok, rank: rankOf(world, p, run.size > 1 ? 'party' : 'solo'), party: run.size > 1 ? 1 : 0, lead: mem === lead ? 1 : 0, falls: run.falls, g });
    world.savePlayer(p);
  }
}
function lose(world, run) {
  const k = Math.round(Math.min(100, run.soul)), hp = run.lord && !run.lord.dead ? Math.max(1, Math.ceil((run.lord.hp / run.lord.mhp) * 100)) : 0, lead = here(run)[0];
  finish(world, run, false);
  for (const mem of here(run)) tell(world, mem.p, { s: 'lost', k: run.n, soul: k, hp, open: openFor(mem.p), falls: run.falls, lead: mem === lead ? 1 : 0 });
}

// 쓰러져도 곧 일어난다. 그만큼 시간이 줄어든다
export function gwiDeath(world, p) {
  const run = p.run, mem = p.mem; if (run.state === 'over') return;
  mem.rise = world.now + GWI.riseSec * 1000; if (run.end) run.end -= GWI.fallCut * 1000; run.falls++;
  say(world, run, { s: 'fall', id: p.id, at: mem.rise, end: run.end, cut: GWI.fallCut });
}

// ---------------------------------------------------------------- 매 틱
export function updateGwi(world, run, now) {
  for (const mem of [...run.mem]) if (!mem.p && now - mem.left > GWI.keepSec * 1000) detach(world, run, mem);
  if (run.pausedAt || run.state === 'closed') return;
  for (const mem of run.mem) if (mem.p && mem.rise && now >= mem.rise) { mem.rise = 0; if (mem.p.dead) { revive(world, mem.p, mem, 0.7); mem.p.dryHp = mem.p.hp; mem.p.graceUntil = now + 2500; } }
  if (run.state === 'over') { if (now >= run.until) for (const mem of [...run.mem]) { if (mem.p) leaveGwi(world, mem.p, 'done'); else detach(world, run, mem); } return; }
  if (run.state === 'ready') { if (now >= run.until) { run.state = 'fight'; run.startAt = now; run.end = now + GWI.sec * 1000; run.heads = here(run).length || 1; say(world, run, soulMsg(run)); pour(world, run); } return; }
  if (run.curse) curseTick(world, run, now, here(run).map((x) => x.p));
  if (run.flames.length) touchFlames(world, run, now);
  if (now >= run.end) return lose(world, run);
  if (run.state === 'wake') { if (now >= run.until) lord(world, run); return; }
  if (run.state === 'fight' && now >= run.nextAt) pour(world, run);
}

// ---------------------------------------------------------------- 나가기와 다시 들어오기
export function leaveGwi(world, p, why = 'quit') { detach(world, p.run, p.mem); backHome(world, p); tell(world, p, { s: 'end', why, g: p.gwi }); world.savePlayer(p); }
function detach(world, run, mem) {
  const lead = here(run)[0]; run.mem = run.mem.filter((x) => x !== mem); if (world.runByChar.get(mem.cid) === run) world.runByChar.delete(mem.cid); mem.p = null;
  if (!run.mem.length) return closeRun(world, run);
  if (run.state === 'over' && lead === mem && here(run).length) tell(world, here(run)[0].p, { s: 'lead' });      // 이끌던 사람이 떠나면 다음 사람이 고른다
}
export function gwiLeaveWorld(world, p) {
  const run = p.run, mem = p.mem; if (run.state === 'over') return detach(world, run, mem);
  mem.rise = 0; mem.p = null; mem.left = world.now; if (!here(run).length) run.pausedAt = world.now;
}
export function gwiJoinWorld(world, p, run) {
  const mem = run.mem.find((x) => x.cid === p.charId), now = world.now; if (!mem) return; const at = backPoint(p);
  if (run.pausedAt) { const d = now - run.pausedAt; run.pausedAt = 0; run.until += d; run.end += run.end ? d : 0; run.startAt += run.startAt ? d : 0; for (const f of run.flames) f.until += d; }
  mem.p = p; mem.left = 0; p.run = run; p.mem = mem; p.phoenixUsed = true; p.ret = at; arrive(world, run, mem); p.graceUntil = Math.max(p.graceUntil, now + 3000);
  tell(world, p, inMsg(run)); if (run.state === 'ready') return; tell(world, p, soulMsg(run));
  for (const f of run.flames) tell(world, p, { s: 'flame', no: f.no, k: f.k, x: r2(f.x), z: r2(f.z), until: f.until });
  if (run.state === 'lord') tell(world, p, { s: 'lord', id: run.lord.id, lord: run.lord.type, end: run.end });
}

// ---------------------------------------------------------------- 지난주의 상, 귀문패로 바꾸기, 고유 능력 새기기
function claim(world, p) {
  const g = p.gwi; if (rollGwiWeek(g, world.now)) sendRec(world, p);
  const r = gwiWeekPay(g.last); if (!r) return; const items = r.items.map(([id, n]) => ({ id, n })); if (!canAddAll(p.inv, items)) return world.sys(p, '가방이 가득 차서 상을 받을 수 없습니다.', 'warn');
  g.last = 0; g.tok += r.tok; const got = giveItems(world, p, items); p.gold += r.gold;
  world.send(p, { t: 'loot', items: got, gold: r.gold, xp: 0 }); world.sendGold(p); world.sendInv(p); sendRec(world, p); world.savePlayer(p);
}
function buy(world, p, i) {
  const o = isInt(i, 0, GWI_SHOP.length - 1) && GWI_SHOP[i], g = p.gwi; if (!o) return;
  if (g.tok < o.tok) return world.sys(p, '귀문패가 모자랍니다.', 'warn');
  const items = [{ id: o.id, n: o.n }]; if (!canAddAll(p.inv, items)) return world.sys(p, '가방이 가득 찼습니다.', 'warn');
  g.tok -= o.tok; world.send(p, { t: 'loot', items: giveItems(world, p, items), gold: 0, xp: 0 }); world.sendInv(p); sendRec(world, p); world.savePlayer(p);
}
// msg: { k 찬 부위, u 고른 고유 능력 }
function carve(world, p, msg) {
  const it = EQUIP_SLOTS.includes(msg.k) ? p.eq[msg.k] : null, g = p.gwi; if (!it || p.run || !canCarve(it) || !carveList(it).includes(msg.u)) return;
  if (g.tok < CARVE.tok) return world.sys(p, '귀문패가 모자랍니다.', 'warn');
  if (p.gold < CARVE.gold) return world.sys(p, '엽전이 모자랍니다.', 'warn');
  g.tok -= CARVE.tok; p.gold -= CARVE.gold; it.u = msg.u; recalc(p);
  world.sendGold(p); world.sendEq(p); world.sendStats(p); world.sendHp(p); sendRec(world, p); tell(world, p, { s: 'carved', k: msg.k, u: msg.u, id: it.id }); world.savePlayer(p);
}

// ---------------------------------------------------------------- 시험용 명령: /gwi [단] | soul 값 | win | lose | flame | tok n | week 주
export function gwiCheat(world, p, a) {
  const run = p.run?.gwi ? p.run : null, n = Math.floor(Number(a[0]));
  if (a[0] === 'tok') { p.gwi.tok += Number(a[1]) || 500; return sendRec(world, p); }
  if (a[0] === 'week') { world.gwiWk = a[1] || ''; return; }
  if (!run) { if (!p.run) begin(world, [p], n > 0 ? n : openFor(p)); return; }
  if (a[0] === 'soul' && run.state === 'fight') { run.soul = Number(a[1]) || 100; say(world, run, soulMsg(run)); if (run.soul >= 100) wake(world, run); }
  else if (a[0] === 'win' && run.startAt && run.state !== 'over') win(world, run);
  else if (a[0] === 'lose' && run.startAt && run.state !== 'over') lose(world, run);
  else if (a[0] === 'flame') flame(world, run, p.x + 4, p.z);
  else if (n > 0) restart(world, run, n);
}

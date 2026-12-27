// 비무 대회(shared/bimu.js). run.bimu 가 있는 도전이다(시련·던전과 같은 run 을 쓴다). 들판의 비무장과 같은 자리의 따로 떨어진 공간에서 겨룬다
//   짝 찾기(world.bimuQ) → intro(마주 서서 소개) → 판마다 ready → fight → between … → over
//   결투의 틀(p.duel)을 그대로 쓰되 duel.ring = run 이다. 판정은 combat.js 의 hitFoe, 본뜬 상대는 bimubot.js
//   → { t:'bimu', a:'go' | 'cancel' | 'leave' | 'info' | 'claim' | 'buy', i }
//   ← { t:'bimu', s:'q' | 'qx' | 'in' | 'round' | 'go' | 'h' 흥 | 'up' 판이 끝남 | 'won' | 'end' | 'rec' | 'info' }
import { BIMU, TIERS, LAUREL, HEUNG, FIGHTERS, SHOP, tierNo, ratingShift, bout, weekPrize, habitLines, learnHabit, rollBimuDay, rollBimuWeek, bimuLeft, ringStats, weekKey, cleanHabit } from '../../shared/bimu.js';
import { RING, RING_GATE, standOf, ringAt, ringDist } from '../../shared/ring.js';
import { getAction, CLASSES } from '../../shared/classes.js';
import { resolveAction, traitOf, oneTrait, TRAITS } from '../../shared/growth.js';
import { inShape } from '../../shared/geom.js';
import { STAMINA_MAX } from '../../shared/constants.js';
import { ITEMS } from '../../shared/items.js';
import { josa } from '../../shared/josa.js';
import { ST_DUEL, ST_STUN, ST_STEALTH } from '../../shared/protocol.js';
import { nextRunId, openGrid, closeRun, backHome } from './trial.js';
import { cannotEnter } from './invite.js';
import { recalc, addBuff } from './player.js';
import { clearArts } from './arts.js';
import { gainRage } from './effects.js';
import { releaseForm, backPoint } from './form.js';
import { giveItems, addXp } from './rewards.js';
import { canAddAll } from './inventory.js';
import { questCredit } from './quests.js';
import { countDeed } from './deeds.js';
import { createPawn, removePawn } from './pawns.js';
import { chron } from './trace.js';
import { makeBot, dropBot, botSees, botRound, skillOf } from './bimubot.js';
import { isInt, r2 } from './util.js';

const BOARD = 100;
const say = (world, run, o) => { const s = JSON.stringify({ t: 'bimu', ...o }); for (const x of run.mem) if (x.p) world.send(x.p, s); };
const tell = (world, p, o) => world.send(p, { t: 'bimu', ...o });
const other = (run, mem) => run.mem[mem.i ^ 1];

// ---------------------------------------------------------------- 저장: 이번 주 순위, 지난주의 순위와 장원, 본뜬 모습
const B = (world) => { const b = (world.bimu ||= { wk: weekKey(world.clock()), list: [], prev: null, ghosts: new Map(), owe: new Map() }); rollWeek(world, b); return b; };
function rollWeek(world, b) {
  const wk = weekKey(world.clock()); if (b.wk === wk) return;
  const done = b.list.filter((x) => x.w >= BIMU.rank);
  b.prev = { wk: b.wk, ranks: done.map((x) => x.id), top: done.slice(0, 3).map((x) => ({ id: x.id, n: x.n, c: x.c, r: x.r, lv: x.lv, lk: x.lk })) };
  b.wk = wk; b.list = [];
  world.bimuStone = null;      // 장원의 모습을 새로 세운다
}
export function bimuState(world) { const b = B(world); return { wk: b.wk, list: b.list, prev: b.prev, ghosts: [...b.ghosts.values()], owe: [...b.owe] }; }
export function restoreBimu(world, saved) {
  if (!saved || typeof saved !== 'object') return;
  const row = (x) => x && isInt(x.id, 1, 1e12) && typeof x.n === 'string' && CLASSES[x.c] && Number.isFinite(x.r), text = (v) => (typeof v === 'string' ? v.slice(0, 140) : '');
  const b = world.bimu = { wk: String(saved.wk || ''), list: (Array.isArray(saved.list) ? saved.list : []).filter(row).slice(0, BOARD), prev: null, ghosts: new Map(), owe: new Map() };
  const pv = saved.prev; if (pv && typeof pv.wk === 'string') b.prev = { wk: pv.wk, ranks: (Array.isArray(pv.ranks) ? pv.ranks : []).filter((id) => isInt(id, 1, 1e12)).slice(0, BOARD), top: (Array.isArray(pv.top) ? pv.top : []).filter(row).slice(0, 3) };
  for (const g of Array.isArray(saved.ghosts) ? saved.ghosts : []) if (row(g)) b.ghosts.set(g.id, { id: g.id, ac: g.ac | 0, n: g.n.slice(0, 16), c: g.c, lv: Math.max(BIMU.lv, g.lv | 0), lk: text(g.lk), t: picks(g.t), two: g.two ? 1 : 0, r: g.r, h: cleanHabit(g.h, g.c), at: Number(g.at) || 0 });
  for (const o of Array.isArray(saved.owe) ? saved.owe : []) if (Array.isArray(o) && isInt(o[0], 1, 1e12) && o[1]) b.owe.set(o[0], { tok: o[1].tok | 0, w: o[1].w | 0, l: o[1].l | 0, day: String(o[1].day || ''), dn: o[1].dn | 0 });
  rollWeek(world, b);
}
const picks = (t) => { const out = {}; if (t && typeof t === 'object') for (const [k, v] of Object.entries(t)) if (Object.hasOwn(TRAITS, k) && isInt(v, 1, TRAITS[k].length)) out[k] = v; return out; };
// 캐릭터를 지우면 순위와 본뜬 모습도 지운다
export function bimuForget(world, id) {
  const b = B(world); b.ghosts.delete(id); b.owe.delete(id); b.list = b.list.filter((x) => x.id !== id);
  if (b.prev) { b.prev.ranks = b.prev.ranks.map((x) => (x === id ? 0 : x)); if (b.prev.top.some((x) => x.id === id)) { b.prev.top = b.prev.top.filter((x) => x.id !== id); world.bimuStone = null; } }
}
// 지난주에 몇째였나(없으면 0)
const pastRank = (world, id, wk) => { const p = B(world).prev; return p && p.wk === wk ? p.ranks.indexOf(id) + 1 : 0; };
// 이름 앞에 달리는 것: 1 장원, 2 방안, 3 탐화
export const laurelOf = (world, p) => { const t = world.bimu?.prev?.top; if (!t || p.bot) return 0; const i = t.findIndex((x) => x.id === p.charId); return i + 1; };
function record(world, p) {
  const b = B(world), i = b.list.findIndex((x) => x.id === p.charId); if (i >= 0) b.list.splice(i, 1);
  b.list.push({ id: p.charId, n: p.name, c: p.classId, r: p.bimu.r, w: p.bimu.wn, v: p.bimu.ww, lv: p.lv, lk: p.look });
  b.list.sort((x, y) => (y.w >= BIMU.rank) - (x.w >= BIMU.rank) || y.r - x.r || y.v - x.v);
  b.list.length = Math.min(b.list.length, BOARD);
}
function keepGhost(world, p) {
  const G = B(world).ghosts, t = {};
  for (const k of Object.keys(p.sk.t || {})) { const v = oneTrait(traitOf(p.sk, k)); if (v) t[k] = v; }
  G.delete(p.charId);
  G.set(p.charId, { id: p.charId, ac: p.accountId, n: p.name, c: p.classId, lv: p.lv, lk: p.look, t, two: p.awk.on ? 1 : 0, r: p.bimu.r, h: p.bimu.h, at: world.clock() });
  while (G.size > BIMU.ghosts) G.delete(G.keys().next().value);
}

const roll = (world, p) => { const now = world.clock(), a = rollBimuDay(p.bimu, now), b = rollBimuWeek(p.bimu, now); return a || b; };
const sendRec = (world, p) => tell(world, p, { s: 'rec', b: p.bimu });
export function bimuJoin(world, p) {
  roll(world, p); sendRec(world, p);
  const o = B(world).owe.get(p.charId); if (!o) return;
  if (!o.w && !o.l) return;
  world.sys(p, `자리를 비운 사이 그대를 본뜬 이가 비무장에서 ${o.w}번 이기고 ${o.l}번 졌습니다.${o.tok ? ` 비무패 ${o.tok}개를 받았습니다.` : ''}`, 'good');
  p.bimu.tok += o.tok; o.tok = o.w = o.l = 0; sendRec(world, p);
}
function info(world, p) {
  roll(world, p);
  const b = B(world), i = b.list.findIndex((x) => x.id === p.charId), ranked = b.list.filter((x) => x.w >= BIMU.rank);
  tell(world, p, { s: 'info', b: p.bimu, rank: i >= 0 && b.list[i].w >= BIMU.rank ? i + 1 : 0, list: ranked.slice(0, 30).map((x) => ({ n: x.n, c: x.c, r: x.r, w: x.v, l: x.w - x.v, me: x.id === p.charId ? 1 : undefined })), top: b.prev?.top.map(({ n, c, r }) => ({ n, c, r })) || [], last: p.bimu.last ? pastRank(world, p.charId, p.bimu.last.wk) : 0, lines: habitLines(p.bimu.h, p.classId, 4), on: [...world.players.values()].filter((q) => !q.bot && q.lv >= BIMU.lv).length });
}

// ---------------------------------------------------------------- 부름
export function handleBimu(world, p, msg) {
  if (msg.a === 'go') return enqueue(world, p);
  if (msg.a === 'cancel') return unqueue(world, p, 'you');
  if (msg.a === 'leave') return p.run?.bimu && leaveBimu(world, p);
  if (msg.a === 'info') { if (world.now - (p.bimuAt || 0) < 400) return; p.bimuAt = world.now; return info(world, p); }
  if (msg.a === 'claim') return claim(world, p);
  if (msg.a === 'buy') return buy(world, p, msg.i);
}
function claim(world, p) {
  roll(world, p);
  const L = p.bimu.last; if (!L) return;
  const rank = pastRank(world, p.charId, L.wk), g = weekPrize(L.t, rank); if (!g) return;
  const items = g.items.map(([id, n]) => ({ id, n }));
  if (!canAddAll(p.inv, items)) return world.sys(p, '가방이 가득 차서 상을 받을 수 없습니다.', 'warn');
  p.bimu.last = null; p.bimu.tok += g.tok; p.gold += g.gold;
  const got = giveItems(world, p, items);
  world.send(p, { t: 'loot', items: got, gold: g.gold, xp: 0 }); world.sendGold(p); world.sendInv(p);
  if (rank && rank <= 3) countDeed(world, p, rank === 1 ? 'laurel' : 'laurel3', 1);
  world.sys(p, `지난주 ${TIERS[L.t].name}의 상으로 비무패 ${g.tok}개를 받았습니다.${rank ? ` 순위는 ${rank}위였습니다.` : ''}`, 'good');
  info(world, p); world.savePlayer(p);
}
function buy(world, p, i) {
  const o = isInt(i, 0, SHOP.length - 1) ? SHOP[i] : null; if (!o) return;
  if (o.tier && tierNo(p.bimu.top) < o.tier) return world.sys(p, `${TIERS[o.tier].name}에 오른 적이 있어야 바꿀 수 있습니다.`, 'warn');
  if (p.bimu.tok < o.tok) return world.sys(p, '비무패가 모자랍니다.', 'warn');
  if (ITEMS[o.id].type === 'costume' && p.dress.own.includes(o.id)) return world.sys(p, '이미 옷장에 있는 옷입니다.', 'warn');
  if (!canAddAll(p.inv, [{ id: o.id, n: o.n }])) return world.sys(p, '가방이 가득 찼습니다.', 'warn');
  p.bimu.tok -= o.tok;
  world.send(p, { t: 'loot', items: giveItems(world, p, [{ id: o.id, n: o.n }]), gold: 0, xp: 0 }); world.sendInv(p);
  sendRec(world, p); world.savePlayer(p);
}

// ---------------------------------------------------------------- 짝 찾기
const why = (world, p) => (p.ftRun ? '잔치 놀이를 마친 뒤에 겨룰 수 있습니다.' : p.nmRun || p.nmIn ? '도깨비 장에서 나온 뒤에 겨룰 수 있습니다.' : p.carry ? '들고 있는 것을 내려놓은 뒤에 겨룰 수 있습니다.' : p.pro?.on ? '지금은 겨룰 수 없습니다.' : cannotEnter(world, p, BIMU.lv));
function enqueue(world, p) {
  if (p.bimuQ || world.now - (p.bimuGo || 0) < 700) return;
  p.bimuGo = world.now;
  const no = why(world, p); if (no) return world.sys(p, no, 'warn');
  if (world.runs.size >= 200) return world.sys(p, '비무장이 붐빕니다. 잠시 뒤에 다시 와 주세요.', 'warn');
  roll(world, p);
  const some = [...world.players.values()].some((q) => q !== p && !q.bot && !q.run && q.lv >= BIMU.lv && q.accountId !== p.accountId), sec = some ? BIMU.wait : BIMU.alone;
  p.bimuQ = { at: world.now, until: world.now + sec * 1000 };
  (world.bimuQ ||= new Set()).add(p);
  tell(world, p, { s: 'q', sec, some: some ? 1 : 0 });
}
export function unqueue(world, p, reason = '') {
  if (!p.bimuQ) return;
  p.bimuQ = null; world.bimuQ.delete(p);
  if (!p.gone) tell(world, p, { s: 'qx', why: reason });
}
const barred = (a, b) => a.accountId === b.accountId || a.blocked.has(b.accountId) || b.blocked.has(a.accountId);
function updateQueue(world, now) {
  const Q = world.bimuQ; if (!Q?.size) return;
  for (const p of [...Q]) {
    if (p.gone) { Q.delete(p); p.bimuQ = null; continue; }
    const no = why(world, p); if (no) { unqueue(world, p); world.sys(p, no, 'warn'); }
  }
  const list = [...Q].sort((a, b) => a.bimuQ.at - b.bimuQ.at);
  for (const p of list) {
    if (!p.bimuQ) continue;
    const span = (q) => BIMU.near + BIMU.widen * (now - q.bimuQ.at) / 1000;
    const q = list.filter((o) => o !== p && o.bimuQ && !barred(o, p) && Math.abs(o.bimu.r - p.bimu.r) <= Math.max(span(p), span(o))).sort((a, b) => Math.abs(a.bimu.r - p.bimu.r) - Math.abs(b.bimu.r - p.bimu.r))[0];
    if (q) { for (const x of [p, q]) { x.bimuQ = null; Q.delete(x); } begin(world, p, q); continue; }
    if (now >= p.bimuQ.until) { p.bimuQ = null; Q.delete(p); begin(world, p, null, pickShade(world, p)); }
  }
}
// 본뜬 상대 고르기: 솜씨가 비슷한 사람의 모습을 먼저, 없으면 비무장을 지키는 이. 처음 온 사람은 쉬운 상대부터 만나고, 잇달아 지면(cold) 한 수 아래를 만난다
export function pickShade(world, p, rnd = Math.random) {
  const cold = Math.min(4, p.bimuCold || 0), r = p.bimu.r - 55 * cold, n = p.bimu.w + p.bimu.l, seen = (p.bimuSeen ||= []), as = (f, s) => ({ kind: 2, ...f, s });
  if (n < 2) return as(FIGHTERS[n], n ? -0.85 : -1.2);
  const ghosts = [...B(world).ghosts.values()].filter((g) => g.ac !== p.accountId && !p.blocked.has(g.ac) && Math.abs(g.r - r) <= 170 && !seen.includes(g.id));
  if (ghosts.length && rnd() < 0.8) { const list = ghosts.sort((a, b) => Math.abs(a.r - r) - Math.abs(b.r - r)).slice(0, 6); return { kind: 1, ...list[Math.floor(rnd() * list.length)] }; }
  const list = FIGHTERS.filter((f) => !seen.includes(f.id)).sort((a, b) => Math.abs(a.r - r) - Math.abs(b.r - r)).slice(0, 3);
  const f = list[Math.floor(rnd() ** 1.4 * list.length)]; return as(f, skillOf(f.r) - 0.16 * cold);
}

// ---------------------------------------------------------------- 시작
// shade: 본뜬 상대의 자료. a·b 둘 다 본뜬 상대일 수도 있다(균형 모의)
export function begin(world, a, b, shade = null) {
  const now = world.now, run = {
    id: nextRunId(), grid: openGrid(), bimu: true, state: 'intro', until: now + BIMU.intro * 1000, startAt: now, no: 0, sc: [0, 0], pausedAt: 0, mons: new Set(), mem: [],
    heung: [0, 0], hot: [0, 0], lastHit: 0, hAt: 0, hSent: '', kind: shade ? shade.kind : 0, shade, duel: null, upAt: 0,
  };
  world.runs.set(run.id, run);
  if (shade) b = makeBot(world, shade, run);
  [a, b].forEach((p, i) => {
    const mem = { i, cid: p.charId, name: p.name, p, boons: {}, down: false, left: 0, r: p.bot ? p.bot.r : p.bimu.r, keep: null, s: null, last: '' };
    run.mem.push(mem);
    if (!p.bot) world.runByChar.set(p.charId, run);
  });
  for (const mem of run.mem) enter(world, run, mem);
  for (const mem of run.mem) if (!mem.p.bot) {
    const o = other(run, mem), q = o.p;
    tell(world, mem.p, {
      s: 'in', i: mem.i, at: run.until, me: { id: mem.p.id, r: mem.r }, w: mem.p.bimu.w, l: mem.p.bimu.l,
      foe: { id: q.id, n: q.name, c: q.classId, lk: q.look, lv: q.lv, r: o.r, k: run.kind, title: shade?.title, hi: shade?.say?.hi, h: q.bot ? habitLines(q.bot.h, q.classId) : q.bimu.h.n > 2 ? habitLines(q.bimu.h, q.classId) : [], two: q.awk.on ? 1 : 0 },
    });
    if (shade) { mem.p.bimuSeen = [...(mem.p.bimuSeen || []), shade.id].slice(-2); }
  }
  return run;
}
function enter(world, run, mem) {
  const p = mem.p, [x, z, r] = standOf(mem.i);
  releaseForm(world, p, 'move');
  mem.keep = { buffs: p.buffs, cds: p.cds, hp: p.hp, mp: p.mp, rage: p.rage, two: p.two };
  p.run = run; p.mem = mem; p.phoenixUsed = true; p.ret = backPoint(p);
  p.buffs = []; p.cds = {}; p.two = 0; p.rage = 0;
  world.teleport(p, x, z, r, run.grid);
  world.setSt(p, (p.st & ~(ST_STUN | ST_STEALTH)) | ST_DUEL);
  p.duel = run.duel ||= { a: null, b: null, at: Infinity, ring: run, done: false };
  if (mem.i) p.duel.b = p; else p.duel.a = p;
  p.duelHurt = 0;
  recalc(p); p.hp = p.stats.mhp; p.mp = p.stats.mmp;
  for (const k of Object.keys(mem.keep.cds)) world.send(p, { t: 'cd', k, until: 0 });
  world.sendBuffs(p); world.sendStats(p); world.sendVitals(p);
  if (!p.bot) world.savePlayer(p);
}

const fresh = () => ({ t0: 0, gap: 0, gapN: 0, calls: 0, ducks: 0, rolls: 0, fullAt: 0, held: [], swaps: 0, use: {}, uses: 0, op: '', castAt: 0, slack: 0, slackN: 0, eyes: [] });
function startRound(world, run) {
  const now = world.now;
  run.no++; run.state = 'ready'; run.until = now + BIMU.ready * 1000;
  run.heung = [run.heung[0] * 0.5, run.heung[1] * 0.5]; run.hot = [0, 0];
  run.duel.at = run.until; run.duel.done = false;
  for (const mem of run.mem) {
    const p = mem.p, [x, z, r] = standOf(mem.i), behind = run.sc[mem.i] < run.sc[mem.i ^ 1];
    clearArts(world, p);
    p.buffs = []; p.two = 0; p.cds = {}; p.castWait = false; p.curCast = null; p.cutCast = null; p.actReadyAt = 0; p.flowUntil = 0; p.wardUntil = 0; p.counterUntil = 0;
    p.stunUntil = p.firmUntil = p.pullUntil = p.shoveAt = p.weakUntil = p.stealthUntil = p.iframeUntil = p.iframeFrom = p.lastDodgeAt = 0;
    if (p.coldUntil > now) { p.coldUntil = 0; world.sendNear(p, { t: 'cold', id: p.id, dur: 0, k: p.coldK }); }
    world.setSt(p, (p.st & ~(ST_STUN | ST_STEALTH)) | ST_DUEL);
    recalc(p);
    p.hp = p.stats.mhp; p.mp = p.stats.mmp; p.sta = STAMINA_MAX;
    p.rage = Math.min(99, run.no > 1 ? Math.round(p.rage * 0.5) + (behind ? BIMU.back : 0) : 0);
    world.teleport(p, x, z, r);
    world.sendBuffs(p); world.sendStats(p); world.sendVitals(p); world.sendHp(p);
    p.nextMeAt = 0;
    mem.s = fresh(); mem.last = '';
    if (p.bot) botRound(world, p);
  }
  world.projectiles = world.projectiles.filter((pr) => pr.grid !== run.grid);
  say(world, run, { s: 'round', no: run.no, at: run.until, sc: run.sc, ids: run.mem.map((m) => m.p.id) });
}

// ---------------------------------------------------------------- 매 틱
export function updateBimu(world, run, now) {
  if (run.state === 'closed') return;
  if (run.state === 'fight') { watch(world, run, now); if (run.state === 'fight' && now >= run.until) timeUp(world, run); }
  else if (now < run.until) return;
  else if (run.state === 'intro') startRound(world, run);
  else if (run.state === 'ready') {
    run.state = 'fight'; run.until = now + BIMU.sec * 1000; run.lastHit = now;
    for (const m of run.mem) m.s.t0 = now;
    say(world, run, { s: 'go', until: run.until });
  } else if (run.state === 'between') startRound(world, run);
  else if (run.state === 'over') finish(world, run);
}
export const updateBimuQueue = (world, now) => updateQueue(world, now);

// 싸우는 동안: 흥을 식히고, 몸에 밴 버릇을 지켜본다
function watch(world, run, now) {
  const dt = run.seenAt ? Math.min(0.5, (now - run.seenAt) / 1000) : 0;
  if (now - (run.seenAt || 0) >= 180) {
    run.seenAt = now;
    const [a, b] = run.mem.map((m) => m.p), gap = Math.hypot(a.x - b.x, a.z - b.z);
    for (const mem of run.mem) {
      const s = mem.s, p = mem.p;
      if (p.bot) continue;
      if (p.stunUntil <= now) { s.gap += gap; s.gapN++; s.slackN++; if (now - Math.max(s.castAt, s.t0) > 1300) s.slack++; }
      if (p.rage >= 100) s.fullAt ||= now;
      s.eyes = s.eyes.filter((e) => { if (now < e.until) return true; s.calls++; if (!e.hit) s.ducks++; return false; });
    }
    if (now - run.lastHit > HEUNG.calm * 1000) for (const i of [0, 1]) if (now >= run.hot[i]) run.heung[i] = Math.max(0, run.heung[i] - HEUNG.cool * dt);
  }
  if (now - run.hAt >= 240) {
    const v = run.heung.map((x, i) => (now < run.hot[i] ? 100 : Math.floor(x))), key = v.join();
    if (key !== run.hSent) { run.hAt = now; run.hSent = key; say(world, run, { s: 'h', v, hot: run.hot }); }
  }
}
function excite(world, run, mem, v, k) {
  const now = world.now, i = mem.i;
  if (run.state !== 'fight' || now < run.hot[i]) return;
  run.heung[i] = Math.min(HEUNG.max, run.heung[i] + v);
  if (k) say(world, run, { s: 'cry', k, id: mem.p.id });
  if (run.heung[i] < HEUNG.max) return;
  run.heung[i] = 0; run.hot[i] = now + HEUNG.sec * 1000; run.hAt = 0;
  addBuff(world, mem.p, { id: 'heung', name: '흥바람', atk: HEUNG.atk, sta: HEUNG.sta }, HEUNG.sec);
  say(world, run, { s: 'cry', k: 'hot', id: mem.p.id, until: run.hot[i] });
  if (!mem.p.bot) countDeed(world, mem.p, 'heung', 1);
}

// ---------------------------------------------------------------- 겨루는 사람의 몸과 움직임(combat.js 가 부른다)
// 비무장에서는 기술 단련의 깊이를 따지지 않는다. 고른 비결은 그대로 쓴다
export function ringAction(p, k) { const base = getAction(p.classId, k); return base && (base.basic ? base : resolveAction(p.classId, k, 1, oneTrait(traitOf(p.sk, k)))); }
export const ringBody = (p) => ringStats(p.classId, p.lv, !!p.awk.on, p.buffs);
const heavy = (a) => a.hits.reduce((n, h) => n + h.mult * (h.n || 1), 0);

// p 가 기술을 냈다
export function ringCast(world, p, a, r, gx, gz) {
  const run = p.run, mem = p.mem, foe = other(run, mem)?.p, now = world.now; if (!foe || run.state !== 'fight') return;
  const s = mem.s; s.castAt = now;
  if (!p.bot) {
    if (a.swap !== undefined) s.swaps++;
    else if (a.ult) { if (s.fullAt) s.held.push((now - s.fullAt) / 1000); s.fullAt = 0; }
    else if (!a.basic) { s.use[a.id] = (s.use[a.id] || 0) + 1; s.uses++; if (!s.op) s.op = a.id; }
  }
  if (foe.bot) botSees(world, foe, p, a, r, gx, gz);
  else if (heavy(a) >= 1.5 && now >= (foe.stunUntil || 0)) {      // 큰 기술이 나를 겨눴다: 피하는지 본다
    const h = a.hits[0], d = Math.hypot(foe.x - p.x, foe.z - p.z), hits = a.hits.some((o) => (o.shape === 'proj' ? d < o.range : inShape(o, gx ?? p.x + Math.sin(r) * (a.move?.dist || 0), gz ?? p.z + Math.cos(r) * (a.move?.dist || 0), r, foe.x, foe.z, 1)));
    if (hits) other(run, mem).s.eyes.push({ k: a.id, until: now + (h.t + (h.shape === 'proj' ? d / h.speed : 0) + 0.45) * 1000, hit: false });
  }
  if (a.ult) excite(world, run, mem, HEUNG.ult, 'ult');
}
export function ringSaw(world, p, what, o) {
  const run = p.run, mem = p.mem; if (!run?.bimu || run.state !== 'fight' || !mem.s) return;
  if (what === 'dodge') { mem.s.rolls++; return; }
  if (what === 'evade') { run.lastHit = world.now; return excite(world, run, mem, HEUNG.evade, 'evade'); }
  if (what === 'parry') { run.lastHit = world.now; return excite(world, run, mem, HEUNG.parry, 'parry'); }
  run.lastHit = world.now;
  const foe = other(run, mem), same = mem.last === o.k && o.kind !== 'basic' && o.kind !== 'fx';
  for (const e of foe.s.eyes) if (e.k === o.k) e.hit = true;
  let v = o.dmg * HEUNG.dmg * (same && o.kind !== 'ult' ? HEUNG.same : 1);
  if (o.kind !== 'fx' && o.k !== mem.last) { if (o.kind !== 'basic') { v += HEUNG.fresh; mem.last = o.k; } }
  if (o.stun) v += HEUNG.down;
  const t = o.t; if (t.hp > 0 && t.hp < t.stats.mhp * 0.3 && !foe.low) { foe.low = run.no; say(world, run, { s: 'cry', k: 'low', id: t.id }); }
  excite(world, run, mem, v);
}

// ---------------------------------------------------------------- 판이 끝나다
// duel.js 의 endDuel 이 부른다. win·lose: 사람
export function ringDown(world, duel, win, lose, reason) {
  const run = duel.ring;
  if (reason === 'leave' || reason === 'quit') return forfeit(world, run, lose, reason);
  if (run.state !== 'fight') return;
  roundOver(world, run, win ? win.mem.i : -1, reason);
}
function timeUp(world, run) {
  const h = run.mem.map((m) => m.p.hp / m.p.stats.mhp), d = h[0] - h[1];
  // 체력이 비기면 흥이 더 오른 쪽
  roundOver(world, run, Math.abs(d) > 0.005 ? (d > 0 ? 0 : 1) : run.heung[0] >= run.heung[1] ? 0 : 1, 'time');
}
function roundOver(world, run, w, reason) {
  const now = world.now; if (run.state !== 'fight') return;
  if (w >= 0) run.sc[w]++;
  run.duel.at = Infinity;      // 판과 판 사이에는 아무도 다치지 않는다
  learn(run, now);
  for (const m of run.mem) { m.low = 0; m.p.stunUntil = 0; m.p.parry = null; world.setSt(m.p, m.p.st & ~(ST_STUN | ST_STEALTH)); }
  const over = run.sc.some((n) => n >= BIMU.wins);
  run.state = over ? 'over' : 'between'; run.until = now + (over ? BIMU.over : BIMU.gap) * 1000; run.winner = over ? w : -1;
  say(world, run, { s: 'up', win: w >= 0 ? run.mem[w].p.id : 0, why: reason, sc: run.sc, over: over ? 1 : 0, line: over && run.shade?.say ? run.shade.say[w === 1 ? 'win' : 'lose'] : undefined });
  if (over) settle(world, run, w);
}
function learn(run, now) {
  for (const { p, s } of run.mem) {
    if (p.bot || !s?.gapN) continue;
    const sec = Math.max(4, (now - s.t0) / 1000), use = {};
    if (s.fullAt) s.held.push((now - s.fullAt) / 1000);
    for (const [k, n] of Object.entries(s.use)) use[k] = n / Math.max(1, s.uses);
    learnHabit(p.bimu.h, { gap: s.gap / s.gapN, dodge: s.calls ? s.ducks / s.calls : NaN, roll: (s.rolls / sec) * 60, hold: s.held.length ? s.held.reduce((a, b) => a + b, 0) / s.held.length : NaN, swap: (s.swaps / sec) * 60, rest: s.slackN ? s.slack / s.slackN : NaN, use, op: s.op });
  }
}

// 승부가 났다: 점수, 순위, 상
function settle(world, run, w, left = -1) {
  const now = world.now;
  if (run.done) return; run.done = true;
  for (const mem of run.mem) {
    const p = mem.p, foe = other(run, mem), win = mem.i === w; if (!p || p.bot) continue;
    roll(world, p);
    const b = p.bimu, d = left === mem.i ? Math.min(-6, ratingShift(b.r, foe.r, 0, b.w + b.l)) : Math.round(ratingShift(b.r, foe.r, win ? 1 : 0, b.w + b.l, run.sc[mem.i ^ 1] === 0) * (run.kind ? 0.8 : 1)) || (win ? 1 : -1), was = tierNo(b.r), full = bimuLeft(b, now) > 0;
    b.r = Math.max(BIMU.min, b.r + d); const best = b.r > b.top && b.w + b.l >= BIMU.fresh; b.top = Math.max(b.top, b.r);
    if (win) { b.w++; b.ww++; b.st++; p.bimuCold = 0; } else { b.l++; b.st = 0; p.bimuCold = (p.bimuCold || 0) + 1; }
    b.wn++; b.dn++; b.wt = Math.max(b.wt, b.r);
    const g = left === mem.i ? { tok: 0, gold: 0, xp: 0 } : bout(p.lv, win, full), one = win && !b.dw ? BIMU.first : 0;
    if (win) b.dw = 1;
    b.tok += g.tok + one; p.gold += g.gold;
    b.log.unshift({ n: foe.name, c: foe.p.classId, w: win ? 1 : 0, a: run.sc[mem.i], b: run.sc[mem.i ^ 1], d, g: run.kind }); b.log.length = Math.min(5, b.log.length);
    record(world, p); keepGhost(world, p);
    const now_ = tierNo(b.r);
    mem.res = { win: win ? 1 : 0, sc: [run.sc[mem.i], run.sc[mem.i ^ 1]], d, r: b.r, up: now_ > was ? 1 : 0, tier: now_, best: best ? 1 : 0, tok: g.tok, one, gold: g.gold, xp: g.xp, rank: rankOf(world, p), foe: { n: foe.name, c: foe.p.classId, k: run.kind, r: foe.r }, st: b.st, left: left === mem.i ? 1 : 0, gone: left >= 0 && left !== mem.i ? 1 : 0 };
    if (win) countDeed(world, p, 'bimu', 1);
    countDeed(world, p, 'bimuT', now_); if (b.st >= 3) countDeed(world, p, 'bimuS', b.st);
    questCredit(world, p, 'bimu', win ? 'win' : 'try', 1);
    if (now_ > was && now_ >= 1) chron(world, p, 'bimu', { a: now_ });
    if (one) world.savePlayer(p);
  }
  // 본뜬 모습의 임자에게 보답
  if (run.kind === 1 && run.shade) shadeBack(world, run.shade.id, w === 1);
}
const rankOf = (world, p) => { const l = B(world).list, i = l.findIndex((x) => x.id === p.charId); return i >= 0 && l[i].w >= BIMU.rank ? i + 1 : 0; };
function shadeBack(world, id, won) {
  const now = world.clock(), day = new Date(now).toISOString().slice(0, 10), q = world.byChar?.get(id) || null, o = B(world).owe.get(id) || { tok: 0, w: 0, l: 0, day, dn: 0 };
  if (o.day !== day) { o.day = day; o.dn = 0; }
  const tok = won && o.dn < BIMU.shade ? 1 : 0; o.dn += tok;
  if (q && !q.gone) { if (tok) { q.bimu.tok += tok; sendRec(world, q); world.sys(q, `그대를 본뜬 이가 비무장에서 이겼습니다. 비무패 ${tok}개를 받았습니다.`, 'good'); } }
  else { o.tok += tok; if (won) o.w++; else o.l++; }
  B(world).owe.set(id, o); while (B(world).owe.size > 400) B(world).owe.delete(B(world).owe.keys().next().value);
}

// 겨루다 나간다: 남은 쪽이 이긴다. 소개하는 동안에 나가도 진 것이다
function forfeit(world, run, p, reason) {
  const mem = p.mem; if (!mem || run.state === 'closed') return;
  const foe = other(run, mem);
  if (!run.done) {
    if (run.state === 'fight') learn(run, world.now);
    run.sc[foe.i] = BIMU.wins; run.duel.at = Infinity; run.state = 'over'; run.until = world.now + 2200; run.winner = foe.i;
    if (foe.p && !foe.p.bot) say(world, run, { s: 'up', win: foe.p.id, why: 'left', sc: run.sc, over: 1 });
    settle(world, run, foe.i, mem.i);
  }
  exit(world, run, mem, reason);
  if (!run.mem.some((m) => m.p && !m.p.bot)) shut(world, run);
}
export function leaveBimu(world, p) { const run = p.run; if (run.done && run.state === 'over') { exit(world, run, p.mem, 'quit'); if (!run.mem.some((m) => m.p && !m.p.bot)) shut(world, run); } else forfeit(world, run, p, 'quit'); }
export function bimuLeaveWorld(world, p) { if (p.run?.bimu) leaveBimu(world, p); }

function finish(world, run) { for (const mem of run.mem) if (mem.p && !mem.p.bot) exit(world, run, mem, 'over'); shut(world, run); }
function shut(world, run) {
  for (const mem of run.mem) if (mem.p?.bot) { dropBot(world, mem.p); mem.p = null; }
  closeRun(world, run);
}
function exit(world, run, mem, reason) {
  const p = mem.p; if (!p || p.bot) return;
  const now = world.now, k = mem.keep;
  mem.p = null; world.runByChar.delete(mem.cid);
  p.duel = null; clearArts(world, p);
  for (const key of Object.keys(p.cds)) if (!k.cds[key]) world.send(p, { t: 'cd', k: key, until: 0 });
  p.buffs = k.buffs.filter((b) => b.until > now); p.cds = k.cds; p.two = k.two; p.rage = k.rage; p.nextMeAt = 0; p.weakUntil = p.firmUntil = 0; p.spirit = 0;
  for (const key of Object.keys(p.cds)) world.send(p, { t: 'cd', k: key, until: p.cds[key] });
  p.st &= ~(ST_DUEL | ST_STUN | ST_STEALTH); p.stealthUntil = 0;
  p.hp = 1;
  const at = p.gone;
  backHome(world, p);
  p.hp = Math.min(p.stats.mhp, Math.max(p.hp, k.hp)); p.mp = Math.min(p.stats.mmp, Math.max(p.mp, k.mp));
  if (at) return;
  world.sendBuffs(p); world.sendVitals(p); world.sendHp(p);
  world.setSt(p, p.st);
  tell(world, p, { s: 'end', why: reason, res: mem.res || null, b: p.bimu });
  if (mem.res) { const r = mem.res; if (r.gold) world.sendGold(p); addXp(world, p, r.xp); }
  world.savePlayer(p);
}

// ---------------------------------------------------------------- 지난주 장원의 모습. 비무장 문 옆 단 위에 서 있다
const STONE = ringAt(RING_GATE - 0.42, 21.4);
export function bimuSecond(world) {
  const b = B(world), top = b.prev?.top[0] || null, cur = world.bimuStone;
  if (cur && cur.key === (top ? top.id + top.n : '')) return;
  if (world.bimuPawn) removeStone(world);
  world.bimuStone = { key: top ? top.id + top.n : '' };
  if (top) world.bimuPawn = createPawn(world, { kind: 'e', type: 'laurel', name: top.n, classId: top.c, look: top.lk, lv: top.lv || 1, x: STONE[0], z: STONE[1], r: RING_GATE, hp: 1, bait: false });
}
function removeStone(world) { const e = world.bimuPawn; world.bimuPawn = null; world.sendNear(e, { t: 'leave', ids: [e.id] }); for (const q of world.players.values()) q.known.delete(e.id); removePawn(world, e); }
export { RING, ringDist, r2, LAUREL };

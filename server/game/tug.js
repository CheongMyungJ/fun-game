// 문파 큰줄다리기(shared/tug.js): 문파 마을에서 당기고, 한 주의 기록은 world.tug 에 모아 서버 상태와 함께 적는다
//   world.tug = { wk, g: Map(문파 id → 이번 주 줄 r), hist: Map(문파 id → 쌓인 전적), owe: Map(캐릭터 id → 지난 줄다리기의 상) }
//   r: { id, n, em, sz, raw 모은 힘, base 지금 상대를 만났을 때의 raw, foe 상대 문파 id(0 이웃 마을), tier, since, by: Map(캐릭터 id → [이름, 힘, 판 수, 직업, 차림]) }
//   → { t:'gv', a:'tug' 줄 잡기 | 'th' { i, k, o } 구령에 맞춘 것 | 'tugInfo' | 'tugClaim' }
//   ← { t:'gv', s:'tugGo' | 'th' | 'tugEnd' | 'tug' { i: 판세 } | 'tugGot' }
import { TUG, tugCalls, tugBeatAt, tugLen, tugJudge, tugPoints, tugForce, tugPrize, villageOf, villageRate, villageForce, ropeAt, weekKey, msToNextWeek } from '../../shared/tug.js';
import { okMark } from '../../shared/gvil.js';
import { CLASSES } from '../../shared/classes.js';
import { QUEST_XP } from '../../shared/guild.js';
import { josa } from '../../shared/josa.js';
import { guildPlayers, guildSay, guildXp } from './guild.js';
import { mine, busy, vsay, vtell, sendMe, vlog, fresh } from './gvil.js';
import { giveItems } from './rewards.js';
import { canAddAll } from './inventory.js';
import { countDeed } from './deeds.js';
import { questCredit } from './quests.js';
import { tooFast } from './later.js';
import { isInt } from './util.js';

const OWE_MAX = 4000, HIST_MAX = 2000;
const blank = () => ({ wk: '', g: new Map(), hist: new Map(), owe: new Map() });
const histOf = (T, id) => { let h = T.hist.get(id); if (!h) T.hist.set(id, (h = { w: 0, l: 0, st: 0, tier: 1, wk: T.wk, last: null, xp: 0 })); return h; };
const ownForce = (r) => tugForce(r.raw - r.base, r.sz);
// 두 편의 힘 [우리, 상대]. now 는 이번 주 끝을 넘지 않게 부른다
function forces(T, r, now) { const f = r.foe && T.g.get(r.foe); return [ownForce(r), f ? ownForce(f) : villageForce(r.tier, r.sz, r.since, now)]; }

// 주가 바뀌면 지난 줄의 승부를 가린다
function T(world) {
  const t = (world.tug ||= blank()), now = world.clock(), wk = weekKey(now); if (t.wk === wk) return t;
  if (t.wk && t.g.size) {
    const end = Date.parse(t.wk + 'T00:00:00Z') - 9 * 3600e3 + 7 * 86400e3, out = [];
    for (const r of t.g.values()) { const [a, b] = forces(t, r, end), f = r.foe && t.g.get(r.foe); out.push([r, a, b, f ? f.n : villageOf(r.tier).name]); }
    for (const [r, a, b, foe] of out) {
      if (!r.by.size) continue; const won = a >= b && a > 0, h = histOf(t, r.id); h[won ? 'w' : 'l']++; h.st = won ? h.st + 1 : 0; h.tier = Math.max(1, Math.min(TUG.tiers, h.tier + (won ? 1 : -1))); h.wk = wk; h.last = { won: won ? 1 : 0, foe, a: Math.round(a), b: Math.round(b) }; if (won) h.xp = 1;
      for (const [cid, o] of r.by) if (o[2]) { t.owe.delete(cid); t.owe.set(cid, { won: won ? 1 : 0, foe, n: o[2] }); }
    }
    while (t.owe.size > OWE_MAX) t.owe.delete(t.owe.keys().next().value);
    const old = weekKey(now - TUG.keep * 7 * 86400e3); for (const [id, h] of t.hist) if (h.wk < old || t.hist.size > HIST_MAX) t.hist.delete(id);
  }
  t.wk = wk; t.g = new Map(); return t;
}

// ---------------------------------------------------------------- 저장
export function tugState(world) { const t = T(world); return { wk: t.wk, g: [...t.g.values()].map((r) => ({ ...r, by: [...r.by] })), hist: [...t.hist], owe: [...t.owe] }; }
export function restoreTug(world, s) {
  const t = (world.tug = blank()); if (!s || typeof s !== 'object') return;
  const num = (v) => (Number.isFinite(v) && v > 0 ? v : 0), str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : ''), id = (v) => isInt(v, 1, 1e15), list = (v) => (Array.isArray(v) ? v : []);
  t.wk = /^\d{4}-\d\d-\d\d$/.test(s.wk) ? s.wk : '';
  for (const r of list(s.g)) if (r && id(r.id) && okMark(r.em)) {
    const by = new Map(); for (const e of list(r.by)) if (Array.isArray(e) && id(e[0]) && Array.isArray(e[1]) && CLASSES[e[1][3]]) by.set(e[0], [str(e[1][0], 16), num(e[1][1]), num(e[1][2]), e[1][3], str(e[1][4], 160)]);
    t.g.set(r.id, { id: r.id, n: str(r.n, 16), em: r.em, sz: Math.max(1, num(r.sz)), raw: num(r.raw), base: Math.min(num(r.raw), num(r.base)), foe: id(r.foe) ? r.foe : 0, tier: Math.max(1, Math.min(TUG.tiers, num(r.tier) | 0)), since: num(r.since), by });
  }
  for (const r of t.g.values()) if (r.foe && t.g.get(r.foe)?.foe !== r.id) r.foe = 0;
  const last = (l) => (l && typeof l === 'object' ? { won: l.won ? 1 : 0, foe: str(l.foe, 24), a: num(l.a), b: num(l.b) } : null);
  for (const e of list(s.hist)) if (Array.isArray(e) && id(e[0]) && e[1]) t.hist.set(e[0], { w: num(e[1].w), l: num(e[1].l), st: num(e[1].st), tier: Math.max(1, Math.min(TUG.tiers, num(e[1].tier) | 0)), wk: str(e[1].wk, 10), last: last(e[1].last), xp: e[1].xp ? 1 : 0 });
  for (const e of list(s.owe)) if (Array.isArray(e) && id(e[0]) && e[1]) t.owe.set(e[0], { won: e[1].won ? 1 : 0, foe: str(e[1].foe, 24), n: num(e[1].n) });
}
// 해산한 문파, 지운 캐릭터
export function tugGone(world, gid) {
  const t = T(world), r = t.g.get(gid); t.g.delete(gid); t.hist.delete(gid);
  const f = r?.foe && t.g.get(r.foe); if (f) { f.foe = 0; f.base = f.raw; f.since = world.clock(); }
}
export function tugForget(world, cid) { const t = T(world); t.owe.delete(cid); for (const r of t.g.values()) r.by.delete(cid); }

// ---------------------------------------------------------------- 상대
function ropeOf(world, g) {
  const t = T(world), now = world.clock(); let r = t.g.get(g.id); if (r) { r.n = g.name; r.em = g.vil.em; r.sz = Math.max(r.sz, g.m.size); return r; }
  r = { id: g.id, n: g.name, em: g.vil.em, sz: g.m.size, raw: 0, base: 0, foe: 0, tier: histOf(t, g.id).tier, since: now, by: new Map() };
  if (msToNextWeek(now) >= TUG.last) {
    let f = null, best = Infinity; for (const o of t.g.values()) { if (o.foe) continue; const d = Math.abs(o.tier - r.tier) + Math.abs(Math.log2(o.sz / r.sz)) * 2; if (d < best) { best = d; f = o; } }
    if (f) {
      r.foe = f.id; f.foe = r.id; f.base = f.raw; f.since = now; const G = world.guilds.get(f.id);
      if (G) { guildSay(world, G, `큰줄다리기에 「${r.n}」 문파가 줄을 잡았습니다! 줄을 가운데로 돌리고 새로 당깁니다.`, 'good'); }
    }
  }
  t.g.set(g.id, r); return r;
}
const men = (r) => [...r.by.values()].sort((a, b) => b[1] - a[1]).slice(0, 8);
function info(world, g, cid = 0) {
  const t = T(world), now = world.clock(), r = t.g.get(g.id), h = t.hist.get(g.id), o = t.owe.get(cid), end = now + msToNextWeek(now), f = r?.foe && t.g.get(r.foe);
  return {
    end, w: h?.w || 0, l: h?.l || 0, st: h?.st || 0, last: h?.last || null, owe: o || null, sz: g.m.size, tier: r?.tier || h?.tier || 1,
    me: r ? { n: r.n, em: r.em, f: ownForce(r), men: men(r) } : null,
    foe: !r ? null : f ? { n: f.n, em: f.em, f: ownForce(f), sz: f.sz, men: men(f) } : { v: r.tier, f: villageForce(r.tier, r.sz, r.since, now), rate: villageRate(r.tier, r.sz), at: now },
  };
}
const send = (world, p) => vtell(world, p, { s: 'tug', i: info(world, p.guild, p.charId) });
export function tugHello(world, p) { if (!p.guild) return; send(world, p); const o = T(world).owe.get(p.charId); if (o) world.sys(p, `${o.won ? '지난주 큰줄다리기를 이겼습니다! ' : '지난주 큰줄다리기의 '}상이 기다립니다. 문파 마을 창의 줄다리기에서 받으세요.`, 'good'); }

// ---------------------------------------------------------------- 한 판
const goMsg = (run) => { const G = run.gv.tug; return { s: 'tugGo', at: G.at, seed: G.seed, by: G.by, who: [...G.who.values()].map((o) => o.id) }; };
export const tugResume = (world, run, p) => { if (run.gv.tug) vtell(world, p, goMsg(run)); };
function start(world, p) {
  const run = mine(p); if (!run) return world.sys(p, p.run?.gv ? '줄은 이 문파 사람만 잡을 수 있습니다.' : '문파 마을에서 당길 수 있습니다.', 'warn'); if (busy(world, p, run) || p.dead) return;
  if (run.gv.beat) return world.sys(p, '터다지기를 마친 뒤에 하세요.', 'warn');
  let G = run.gv.tug; const now = world.now;
  if (G && now > G.at) return world.sys(p, '한창 당기는 중입니다. 다음 판에 함께하세요.', 'warn');
  if (!G) { ropeOf(world, p.guild); G = run.gv.tug = { at: now + TUG.ready, seed: 1 + Math.floor(Math.random() * 1e9), by: p.name, who: new Map() }; G.calls = tugCalls(G.seed); for (const q of guildPlayers(world, p.guild)) send(world, q); }
  if (!G.who.has(p.charId)) G.who.set(p.charId, { p, id: p.id, sc: 0, i: -1 });
  vsay(world, run, goMsg(run));
}
function hit(world, p, msg) {
  const G = p.run?.gv?.tug, o = G?.who.get(p.charId); if (!o || !isInt(msg.i, 0, TUG.n - 1) || msg.i <= o.i || typeof msg.o !== 'number' || !Number.isFinite(msg.o)) return;
  o.i = msg.i; const late = world.now - (G.at + tugBeatAt(msg.i) + msg.o), q = Math.abs(late) < 900 ? tugJudge(G.calls[msg.i], msg.k, msg.o) : 0; o.sc += q;
  vsay(world, p.run, { s: 'th', id: p.id, i: msg.i, k: msg.k === 1 ? 1 : 0, q });
}
function finish(world, run) {
  const G = run.gv.tug, g = run.gv.g, list = [], crew = [...G.who.values()].filter((o) => !o.p.gone && o.p.run === run && o.sc > 0).length; run.gv.tug = null;
  const r = ropeOf(world, g), was = ropeAt(...forces(T(world), r, world.clock())); let sum = 0;
  for (const o of G.who.values()) {
    const p = o.p; if (p.gone || p.run !== run || p.guild !== g) continue; fresh(world, p);
    const paid = p.gv.t < TUG.day && o.sc > 0, pts = tugPoints(o.sc, crew);
    if (paid) { p.gv.t++; p.gv.m += TUG.merit; const e = r.by.get(p.charId) || ['', 0, 0]; r.by.set(p.charId, [p.name, e[1] + pts, e[2] + 1, p.classId, p.look || '']); r.raw += pts; sum += pts; countDeed(world, p, 'gvtug', 1); questCredit(world, p, 'gvil', 'do', 1); }
    list.push([p.id, p.name, o.sc, paid ? pts : 0]); sendMe(world, p); world.savePlayer(p);
  }
  const t = T(world), to = ropeAt(...forces(t, r, world.clock())); if (sum) vlog(world, g, list.find((x) => x[3])[1], 'tug', sum);
  vsay(world, run, { s: 'tugEnd', list, crew, was, to });
  const all = new Set(guildPlayers(world, g)), F = r.foe && world.guilds.get(r.foe); if (F) for (const q of guildPlayers(world, F)) all.add(q);
  for (const q of all) send(world, q);
  if (F && sum && was <= 0 && to > 0) guildSay(world, F, `큰줄다리기: 「${g.name}」 문파가 줄을 자기 쪽으로 넘겼습니다!`, 'warn');
}
export function updateTug(world, run, now) { const G = run.gv.tug; if (!G) return; if (!G.who.size) run.gv.tug = null; else if (now > G.at + tugLen()) finish(world, run); }

// ---------------------------------------------------------------- 상
function claim(world, p) {
  if (!p.guild || tooFast(world, p, 'gvTug', 5)) return;
  const t = T(world), o = t.owe.get(p.charId); if (!o) return; const P = tugPrize(o.won, o.n);
  if (!canAddAll(p.inv, P.items)) return world.sys(p, '가방을 비운 뒤에 받으세요.', 'warn');
  t.owe.delete(p.charId); giveItems(world, p, P.items); world.sendInv(p); p.gv.m += P.m; if (o.won) countDeed(world, p, 'gvtugwin', 1);
  const h = t.hist.get(p.guild.id); if (h?.xp) { h.xp = 0; guildXp(world, p.guild, QUEST_XP); guildSay(world, p.guild, `큰줄다리기에서 ${josa(h.last?.foe || '상대', '을')} 이겨 문파 경험치 ${josa(String(QUEST_XP), '을')} 얻었습니다.`, 'good'); }
  sendMe(world, p); world.savePlayer(p); vtell(world, p, { s: 'tugGot', won: o.won, foe: o.foe, ...P }); send(world, p);
}
export const TUG_ACTS = { tug: start, th: hit, tugInfo: (world, p) => { if (p.guild && !tooFast(world, p, 'gvTugI', 10)) send(world, p); }, tugClaim: claim };

// 시험용: /gvil tug [week | pts n | owe]
export function tugCheat(world, p, a) {
  const t = T(world), r = ropeOf(world, p.guild);
  if (a[1] === 'pts') { const n = Number(a[2]) || 100, e = r.by.get(p.charId) || ['', 0, 0]; r.raw += n; r.by.set(p.charId, [p.name, e[1] + n, e[2] + 1, p.classId, p.look || '']); } else if (a[1] === 'week') t.wk = weekKey(world.clock() - 7 * 86400e3); else if (a[1] === 'again') p.gv.t = 0;
  sendMe(world, p); send(world, p);
}

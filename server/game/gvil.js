// 문파 마을(shared/gvil.js): 문파마다 하나씩 열리는 공간. 안에 있는 사람들이 함께 짓고, 북을 울리면 그대로 함께 야습을 막는다.
//   run.gv 가 있는 도전이다: { g 문파, beat 터다지기 | null, raid 야습 | null, res 마을을 거니는 문파원들의 모습 }
//   state: calm → ask(북을 울리고 모이는 동안) → prep → wave ↔ rest → over → calm
//   당산나무와 목책문은 개체가 아니라 raid 의 숫자다. 요괴는 brain 으로 길목을 따라 걷다가 가까운 사람에게 덤비고, 문과 나무 앞에서는 bash 로 두드린다
import {
  VIL, VGATE, HEART, BLD, BLD_IDS, NEED_KEYS, planWhy, costOf, worthOf, doneOf, shareOf, levelOf, BEATS, beatAt, beatJudge, beatWork, MERIT, GOODS_V, cleanGv, okMark, markCode, LOG_MAX, packVil, shareOfDay, hasShare, BUFF_SEC,
  RAID, LANES, SLOTS, GEAR_V, GEAR_UP, upCost, TOWERS, DUMMIES, nightOf, raidPower, isBossNight, raidPlan, isHot, beanStart, wakeSec, roars, HIT, BRK, heartMax, gateMax, RING_R, vilWalk, onVil, vilDist,
} from '../../shared/gvil.js';
import { MONSTERS, ELITE_IDS, eliteDef, scaleDef } from '../../shared/monsters.js';
import { walkable } from '../../shared/world.js';
import { ITEMS } from '../../shared/items.js';
import { FURN } from '../../shared/home.js';
import { hourXp } from '../../shared/pace.js';
import { dayKey } from '../../shared/daily.js';
import { josa } from '../../shared/josa.js';
import { mateSeats } from '../../shared/mates.js';
import { ST_COMBAT, ST_STEALTH } from '../../shared/protocol.js';
import { Refused } from '../db/together.js';
import { nextRunId, openGrid, closeRun, backHome, revive } from './trial.js';
import { getGuild, guildPlayers, guildSay, guildXp, gradeOf } from './guild.js';
import { recalc, addBuff, savedLook } from './player.js';
import { createMonster, removeMonster, killMonster, startAttack, stepToward, setMv, stunMonster } from './monsters.js';
import { createPawn, removePawn, setProp, bodyOf } from './pawns.js';
import { giveItems, addXp } from './rewards.js';
import { wearNew } from './items.js';
import { canAddAll, countItem, removeItem } from './inventory.js';
import { homeChanged } from './home.js';
import { countDeed } from './deeds.js';
import { questCredit } from './quests.js';
import { chron } from './trace.js';
import { releaseForm, backPoint } from './form.js';
import { later, tooFast } from './later.js';
import { TUG_ACTS, tugHello, tugResume, updateTug, tugCheat } from './tug.js';
import { isInt, r2, clamp, normAngle } from './util.js';

const KEEP_MS = 60000, SPAR_SEC = 15, CROWD = 30, MAX_FIGHT = 8;
const say = (world, run, o) => { const s = JSON.stringify({ t: 'gv', ...o }); for (const x of run.mem) if (x.p) world.send(x.p, s); };
const tell = (world, p, o) => world.send(p, { t: 'gv', ...o });
const here = (run) => run.mem.filter((x) => x.p);
const wx = (x) => VIL.x + x, wz = (z) => VIL.z + z;
export const sendMe = (world, p) => tell(world, p, { s: 'me', gv: p.gv });
export const fresh = (world, p) => { const day = dayKey(world.now); if (p.gv.day !== day) { p.gv = cleanGv(p.gv, day); return true; } return false; };
export const mine = (p) => (p.run?.gv && p.guild && p.run.gv.g === p.guild ? p.run : null);

// ---------------------------------------------------------------- 알리기
// 마을에 있는 사람(손님도)과 접속해 있는 문파원 모두에게 마을의 모습을 보낸다. ev: 방금 있었던 일
function spread(world, g, ev = undefined) {
  const s = JSON.stringify({ t: 'gv', s: 'set', v: packVil(g), ev }), to = new Set(guildPlayers(world, g));
  if (g.vrun) for (const x of here(g.vrun)) to.add(x.p);
  for (const q of to) world.send(q, s);
}
function log(world, g, name, k, what = '') { g.vil.log.push([world.clock(), name, k, String(what)]); if (g.vil.log.length > LOG_MAX) g.vil.log.shift(); g.dirty = true; }

// ---------------------------------------------------------------- 드나들기
const cannot = (world, p) => (p.run?.gv ? '이미 문파 마을에 있습니다.' : p.run || p.grid ? '지금은 문파 마을에 갈 수 없습니다.' : p.room ? '집에서 나온 뒤에 갈 수 있습니다.' : p.dead ? '쓰러진 상태입니다.' : p.duel ? '결투 중에는 갈 수 없습니다.'
  : p.carry ? '짐을 든 채로는 들어갈 수 없습니다.' : p.stunUntil > world.now || world.now - p.lastCombatAt < 5000 ? '싸움을 마친 뒤에 갈 수 있습니다.' : '');

function openVil(world, g) {
  const run = { id: nextRunId(), grid: openGrid(), gv: { g, beat: null, raid: null, res: [], looks: false }, state: 'calm', until: 0, mons: new Set(), pawns: new Set(), dummies: [], mem: [], pausedAt: 0 };
  world.runs.set(run.id, run); g.vrun = run;
  setDummies(world, run);
  residents(world, run);
  return run;
}
// 접속해 있지 않은 문파원들의 모습. 마을을 거닌다
function residents(world, run) {
  const g = run.gv.g, ids = [...g.m.values()].filter((x) => !world.byChar.has(x.id)).sort((a, b) => b.seen - a.seen).slice(0, 7).map((x) => x.id);
  if (!world.db?.guildLooks || !ids.length) return;
  world.db.guildLooks(ids).then((rows) => {
    run.gv.res = rows.map((r) => ({ n: r.name, c: r.class_id, lv: r.level, g: g.m.get(r.id)?.grade || 0, lk: savedLook(r.data, r.class_id) }));
    if (world.runs.has(run.id)) say(world, run, { s: 'res', res: run.gv.res });
  }).catch((e) => world.fail('문파원 모습 읽기', e));
}
function enterVil(world, p, g) {
  const run = g.vrun && world.runs.has(g.vrun.id) ? g.vrun : openVil(world, g), guest = p.guild !== g;
  const mem = { cid: p.charId, name: p.name, p, boons: {}, sum: null, down: false, wake: 0, left: 0, guest };
  run.mem.push(mem); world.runByChar.set(p.charId, run);
  releaseForm(world, p, 'move');
  p.ret = backPoint(p); if (onVil(p.x, p.z, 5)) Object.assign(p.ret, { x: VIL.x, z: wz(VGATE.out), r: 0 });
  p.run = run; p.mem = mem; p.phoenixUsed = false;
  place(world, run, p);
  if (fresh(world, p)) sendMe(world, p);
  tell(world, p, inMsg(run, p)); names(world, run);
  if (run.gv.beat) tell(world, p, beatMsg(run));
  if (run.gv.raid) tell(world, p, raidMsg(run));
  tugResume(world, run, p); if (!p.mem.guest) tugHello(world, p);
  world.savePlayer(p);
}
function place(world, run, p) {
  const i = Math.max(0, run.mem.indexOf(p.mem)), fight = !!run.gv.raid;
  world.teleport(p, wx((((i % 5) + 1) >> 1) * (i % 2 ? 1.2 : -1.2)), wz(fight ? 7 : 23.5 - Math.floor(i / 5) * 1.3), Math.PI, run.grid);
  recalc(p); world.sendStats(p);
}
const inMsg = (run, p) => ({ s: 'in', v: packVil(run.gv.g), guest: p.mem.guest ? 1 : 0, res: run.gv.res, st: run.state });
const names = (world, run) => say(world, run, { s: 'who', who: here(run).map((x) => [x.p.id, x.name, x.guest ? 1 : 0]) });

function detach(world, run, mem) {
  run.mem = run.mem.filter((x) => x !== mem);
  if (world.runByChar.get(mem.cid) === run) world.runByChar.delete(mem.cid);
  mem.p = null;
  if (!run.mem.length) shut(world, run); else names(world, run);
}
// 아무도 없는 마을을 닫는다. 남은 불과 기물도 함께 치운다
function shut(world, run) {
  for (const e of run.pawns) removePawn(world, e);
  run.pawns.clear();
  const g = run.gv.g; if (g.vrun === run) g.vrun = null;
  g.idleAt = world.now;
  closeRun(world, run);
}
export function exitVil(world, p, why = '') {
  const run = p.run, mem = p.mem;
  run.gv.beat?.who.delete(p.charId); run.gv.tug?.who.delete(p.charId);
  detach(world, run, mem); backHome(world, p);
  tell(world, p, { s: 'out' }); if (why) world.sys(p, why, 'warn');
  world.savePlayer(p);
}
export function closeVil(world, g, why) { if (g.vrun) for (const x of [...g.vrun.mem]) if (x.p) exitVil(world, x.p, why); else detach(world, g.vrun, x); }
export function vilLeaveWorld(world, p) {
  const run = p.run, mem = p.mem;
  if (!run.gv.raid || mem.down) return detach(world, run, mem);
  mem.p = null; mem.left = world.now; names(world, run);
}
export function vilJoinWorld(world, p, run) {
  const mem = run.mem.find((x) => x.cid === p.charId), at = { x: p.x, z: p.z, r: p.r };
  mem.p = p; mem.left = 0; p.run = run; p.mem = mem; p.ret = at;
  place(world, run, p); tell(world, p, inMsg(run, p)); names(world, run);
  if (run.gv.raid) tell(world, p, raidMsg(run));
}

function go(world, p, msg) {
  const no = cannot(world, p); if (no) return world.sys(p, no, 'warn');
  if (msg.id === undefined || msg.id === p.guild?.id) { if (!p.guild) return world.sys(p, '문파에 들어 있지 않습니다. 사람들 → 문파에서 세우거나 들어갈 수 있습니다.', 'warn'); return crowded(world, p, p.guild) || enterVil(world, p, p.guild); }
  if (!isInt(msg.id, 1, 1e15) || tooFast(world, p, 'gvGo', 6, 10000)) return;
  later(world, p, '이웃 마을 가기', async () => {
    const g = await getGuild(world, msg.id);
    if (!g) throw new Refused('gone');
    if (!levelOf(g.vil, 'hall') && !g.vil.on) throw new Refused('none');
    if (p.gone || cannot(world, p) || crowded(world, p, g)) return;
    world.now = world.clock(); enterVil(world, p, g);
    world.sys(p, `「${g.name}」 문파의 마을에 놀러 왔습니다. 터다지기를 거들거나 야습을 함께 막아 줄 수 있습니다.`, 'good');
    guildSay(world, g, `${p.name}님이 마을에 놀러 왔습니다.`, 'good');
  }, { gone: '이미 사라진 문파입니다.', none: '아직 빈터뿐인 마을입니다.' });
}
const crowded = (world, p, g) => { if ((g.vrun?.mem.length || 0) < CROWD) return false; world.sys(p, '마을이 사람으로 가득 찼습니다.', 'warn'); return true; };

// ---------------------------------------------------------------- 짓기
export { say as vsay, tell as vtell, log as vlog };
export const busy = (world, p, run) => (run.gv.raid || run.state !== 'calm' ? (world.sys(p, '야습이 끝난 뒤에 할 수 있습니다.', 'warn'), true) : false);
function plan(world, p, msg) {
  const run = mine(p); if (!run || busy(world, p, run)) return;
  const g = p.guild; if (gradeOf(g, p) < 1) return world.sys(p, '무엇을 지을지는 장로와 문주가 정합니다.', 'warn');
  if (typeof msg.id !== 'string' || !Object.hasOwn(BLD, msg.id)) return;
  const why = planWhy(g.vil, msg.id); if (why) return world.sys(p, why, 'warn');
  const lv = levelOf(g.vil, msg.id) + 1;
  g.vil.on = { id: msg.id, need: costOf(msg.id, lv, g.m.size), got: { w: 0, s: 0, f: 0, m: 0, k: 0 }, by: {} };
  log(world, g, p.name, 'plan', msg.id + lv); g.saveAt = 0;
  guildSay(world, g, `${josa(BLD[msg.id].name, '을')} ${lv === 1 ? '짓기로' : '고쳐 짓기로'} 했습니다. 문파 마을에 재료를 모아 주세요.`, 'good');
  spread(world, g, { k: 'plan', id: msg.id });
}
// 보탠 몫만큼 공로를 준다
function credit(world, p, g, share) {
  const by = g.vil.on.by[p.charId] ||= [p.name, 0], gv = p.gv, was = Math.floor(gv.w / MERIT.per);
  by[0] = p.name; by[1] += share; gv.w = Math.round((gv.w + share) * 10) / 10;
  const m = Math.floor(gv.w / MERIT.per) - was; gv.m += m; return m;
}
function give(world, p, msg) {
  const run = mine(p); if (!run || busy(world, p, run)) return;
  const g = p.guild, on = g.vil.on; if (!on || tooFast(world, p, 'gvGive', 20)) return;
  let share = 0; const put = {};
  const list = Array.isArray(msg.list) ? msg.list.slice(0, 60) : [];
  for (const e of list) {
    if (!Array.isArray(e) || !isInt(e[1], 1, 99999)) continue;
    const w = typeof e[0] === 'string' ? worthOf(e[0]) : null; if (!w) continue;
    const left = on.need[w.k] - on.got[w.k]; if (left <= 0) continue;
    const n = Math.min(e[1], countItem(p.inv, e[0]), Math.ceil(left / w.v)); if (n <= 0) continue;
    removeItem(p.inv, e[0], n); const v = Math.min(left, n * w.v); on.got[w.k] += v; put[w.k] = (put[w.k] || 0) + v; share += shareOf(w.k, v);
  }
  if (isInt(msg.gold, 1, 1e9)) { const n = Math.min(msg.gold, p.gold, on.need.m - on.got.m); if (n > 0) { p.gold -= n; on.got.m += n; put.m = n; share += shareOf('m', n); world.sendGold(p); } }
  if (!share) return world.sys(p, '보탤 것이 없습니다.', 'warn');
  const m = credit(world, p, g, share);
  world.sendInv(p); countDeed(world, p, 'gvgive', Math.round(share)); questCredit(world, p, 'gvil', 'do', 1);
  log(world, g, p.name, 'give', Math.round(share)); g.saveAt = 0; sendMe(world, p);
  tell(world, p, { s: 'gave', put, m });
  if (!raised(world, g)) spread(world, g, { k: 'give', id: on.id, who: p.id });
  world.savePlayer(p);
}
// 다 모였으면 상량식. 지은 사람들의 이름을 들보에 적는다
function raised(world, g) {
  const V = g.vil, on = V.on; if (!on || doneOf(on) < 1) return false;
  const lv = (V.lv[on.id] = levelOf(V, on.id) + 1), top = Object.entries(on.by).sort((a, b) => b[1][1] - a[1][1]);
  V.by[on.id] = top.slice(0, 3).map(([, [n]]) => n); V.on = null;
  log(world, g, '', 'done', on.id + lv); g.saveAt = 0;
  guildSay(world, g, `문파 마을에 ${josa(BLD[on.id].name, '이')} ${lv === 1 ? '섰습니다' : `${['', '첫째', '둘째', '셋째'][lv]} 급이 되었습니다`}!`, 'good');
  for (const [cid] of top) { const q = world.byChar.get(Number(cid)); if (q) { countDeed(world, q, 'gvbuild', 1); chron(world, q, 'gvil', { a: on.id, b: lv, w: [g.name] }); } }
  if (on.id === 'yard' && g.vrun) setDummies(world, g.vrun);
  spread(world, g, { k: 'done', id: on.id, lv, top: V.by[on.id] });
  guildXp(world, g, 25 * lv);
  return true;
}

// ---------------------------------------------------------------- 터다지기
const beatMsg = (run) => ({ s: 'beat', at: run.gv.beat.at, by: run.gv.beat.by, who: [...run.gv.beat.who.values()].map((o) => o.id) });
function beat(world, p) {
  const run = p.run?.gv ? p.run : null; if (!run || busy(world, p, run)) return;
  const g = run.gv.g, on = g.vil.on, now = world.now; let B = run.gv.beat;
  if (run.gv.tug) return world.sys(p, '줄다리기를 마친 뒤에 하세요.', 'warn');
  if (p.dead || !on) return on ? undefined : world.sys(p, '지금은 짓고 있는 것이 없습니다.', 'warn');
  if (on.got.k >= on.need.k && !B) return world.sys(p, '터는 이미 단단히 다졌습니다. 재료를 모아 주세요.', 'warn');
  if (B && now > B.at + 900) return world.sys(p, '한창 다지는 중입니다. 다음 판에 함께하세요.', 'warn');
  if (!B) { B = run.gv.beat = { at: now + 5000, by: p.name, who: new Map() }; }
  if (!B.who.has(p.charId)) B.who.set(p.charId, { p, id: p.id, sc: 0, i: -1 });
  say(world, run, beatMsg(run));
}
function hit(world, p, msg) {
  const B = p.run?.gv?.beat, o = B?.who.get(p.charId); if (!o || !isInt(msg.i, 0, BEATS.n - 1) || msg.i <= o.i || typeof msg.o !== 'number' || !Number.isFinite(msg.o)) return;
  o.i = msg.i;
  const late = world.now - (B.at + beatAt(msg.i) + msg.o), q = Math.abs(late) < 900 ? beatJudge(msg.o) : 0; o.sc += q;
  say(world, p.run, { s: 'bh', id: p.id, i: msg.i, q });
}
function beatEnd(world, run) {
  const B = run.gv.beat, g = run.gv.g, on = g.vil.on, list = []; run.gv.beat = null;
  const crew = B.who.size + [...B.who.values()].reduce((n, o) => n + (o.p.band?.length || 0), 0);
  for (const o of B.who.values()) {
    const p = o.p; if (p.gone || p.run !== run) continue;
    const w = beatWork(o.sc) + (crew > 1 && o.sc >= 5 ? 1 : 0), paid = p.gv.k < BEATS.day; let m = 0;
    if (on && paid) { const n = Math.min(w, on.need.k - on.got.k); on.got.k += n; p.gv.k++; m = credit(world, p, g, shareOf('k', n)) + MERIT.beat; p.gv.m += MERIT.beat; }
    if (o.sc > 0) { countDeed(world, p, 'gvbeat', 1); questCredit(world, p, 'gvil', 'do', 1); }
    list.push([p.id, p.name, o.sc, paid ? w : 0, m]); sendMe(world, p); world.savePlayer(p);
  }
  if (list.length) log(world, g, list[0][1], 'beat', list.length);
  say(world, run, { s: 'beatEnd', list, crew }); g.saveAt = 0;
  if (!raised(world, g)) spread(world, g);
}

// ---------------------------------------------------------------- 오늘의 몫, 공로, 문장
function share(world, p) {
  const run = mine(p); if (!run) return;
  fresh(world, p); const V = p.guild.vil;
  if (!hasShare(V)) return world.sys(p, '곳간이나 약방, 밥집, 서낭당을 지으면 날마다 몫을 받습니다.', 'warn');
  if (p.gv.s) return world.sys(p, '오늘의 몫은 이미 받았습니다. 내일 또 오세요.', 'warn');
  const S = shareOfDay(V, p.lv); if (!canAddAll(p.inv, S.items)) return world.sys(p, '가방이 가득 찼습니다.', 'warn');
  p.gv.s = 1; const got = giveItems(world, p, S.items);
  if (S.rice) addBuff(world, p, { id: 'gvrice', name: '한솥밥', atk: S.rice, def: S.rice }, BUFF_SEC);
  if (S.luck) addBuff(world, p, { id: 'gvluck', name: '서낭의 복', xp: S.luck }, BUFF_SEC);
  if (got.length) { world.send(p, { t: 'loot', items: got, gold: 0, xp: 0, quiet: 1 }); world.sendInv(p); }
  countDeed(world, p, 'gvshare', 1);
  sendMe(world, p); tell(world, p, { s: 'share', items: got, rice: S.rice, luck: S.luck }); world.savePlayer(p);
}
function buy(world, p, msg) {
  const i = msg.i, o = isInt(i, 0, GOODS_V.length - 1) ? GOODS_V[i] : null; if (!o || !p.guild || tooFast(world, p, 'gvBuy', 20)) return;
  fresh(world, p); const gv = p.gv;
  if (o.once && p.dress.own.includes(o.id)) return world.sys(p, '이미 옷장에 있습니다.', 'warn');
  if (o.day && (gv.b[i] || 0) >= o.day) return world.sys(p, '오늘은 더 바꿀 수 없습니다.', 'warn');
  if (gv.m < o.m) return world.sys(p, `공로가 ${o.m - gv.m} 모자랍니다.`, 'warn');
  if (o.furn && !p.home.lv) return world.sys(p, '우리 집이 있어야 들여놓을 수 있습니다.', 'warn');
  if (!o.once && !o.furn && !canAddAll(p.inv, [{ id: o.id, n: o.n }])) return world.sys(p, '가방이 가득 찼습니다.', 'warn');
  gv.m -= o.m; if (o.day) gv.b[i] = (gv.b[i] || 0) + 1;
  if (o.furn) { p.home.store[o.furn] = (p.home.store[o.furn] || 0) + 1; homeChanged(world, p); world.sys(p, `${josa(FURN[o.furn].name, '을')} 우리 집 살림에 넣어 두었습니다.`, 'good'); }
  else if (o.once) { wearNew(world, p, o.id); world.send(p, { t: 'newDress', id: o.id }); }
  else { world.send(p, { t: 'loot', items: giveItems(world, p, [{ id: o.id, n: o.n }]), gold: 0, xp: 0, quiet: 1 }); world.sendInv(p); }
  sendMe(world, p); world.savePlayer(p);
}
function mark(world, p, msg) {
  const g = p.guild; if (!g || gradeOf(g, p) < 1 || !okMark(msg.e) || tooFast(world, p, 'gvMark', 10)) return;
  g.vil.em = msg.e; g.dirty = true; g.saveAt = 0; spread(world, g, { k: 'mark' });
  for (const q of guildPlayers(world, g)) world.sendNear(q, { t: 'look', id: q.id, gn: g.name, ge: markCode(msg.e) }, q);
}

// ---------------------------------------------------------------- 연무장의 허수아비: 열다섯 초 동안 친 것을 잰다
function setDummies(world, run) {
  const n = [0, 1, 3, 3][levelOf(run.gv.g.vil, 'yard')];
  for (let i = run.dummies.length; i < n; i++) {
    const [x, z] = DUMMIES[i], m = createMonster(world, MONSTERS.gv_dummy, wx(x), wz(z), { run }); m.r = -Math.PI / 2; m.brain = () => true; m.awake = true; m.spar = new Map(); run.dummies.push(m);
  }
}
function sparTick(world, run, m, now) {
  if (m.hp < m.mhp * 0.6) { m.hp = m.mhp; world.sendHp(m); }
  for (const [pid, sum] of m.dmgBy) {
    const p = world.players.get(pid); if (!p || p.run !== run) { m.dmgBy.delete(pid); m.spar.delete(pid); continue; }
    const s = m.spar.get(pid);
    if (!s) { m.spar.set(pid, { at: now, i: run.dummies.indexOf(m) }); tell(world, p, { s: 'spar', on: 1, until: now + SPAR_SEC * 1000 }); continue; }
    if (now < s.at + SPAR_SEC * 1000) continue;
    m.dmgBy.delete(pid); m.spar.delete(pid);
    const d = Math.round(sum / SPAR_SEC), V = run.gv.g.vil, old = V.spar.find((e) => e[3] === p.charId), mineToo = p.guild === run.gv.g; let rank = 0;
    if (mineToo && (!old || old[2] < d)) { V.spar = [...V.spar.filter((e) => e !== old), [p.name, p.classId, d, p.charId]].sort((a, b) => b[2] - a[2]).slice(0, 10); rank = V.spar.findIndex((e) => e[3] === p.charId) + 1; run.gv.g.dirty = true; spread(world, run.gv.g); }
    tell(world, p, { s: 'spar', d, best: old?.[2] || 0, rank }); countDeed(world, p, 'gvspar', 1);
  }
}

// ---------------------------------------------------------------- 야습: 북을 울린다
function drum(world, p, msg) {
  const run = p.run?.gv ? p.run : null; if (!run) return;
  const g = run.gv.g, st = msg.st;
  if (run.state === 'ask' && msg.now) { if (run.gv.raid.cid === p.charId) run.until = world.now; return; }
  if (run.state !== 'calm' || run.gv.raid) return world.sys(p, '이미 북이 울렸습니다.', 'warn');
  if (p.guild !== g) return world.sys(p, '북은 이 문파 사람만 칠 수 있습니다.', 'warn');
  if (!levelOf(g.vil, 'hall')) return world.sys(p, '대청을 세운 뒤에 야습을 막을 수 있습니다. 지킬 마을이 있어야지요.', 'warn');
  if (run.gv.beat || run.gv.tug) return world.sys(p, `${run.gv.beat ? '터다지기' : '줄다리기'}를 마친 뒤에 하세요.`, 'warn');
  if (!isInt(st, 1, Math.min(RAID.max, g.vil.best + 1)) || tooFast(world, p, 'gvDrum', 5)) return;
  const out = guildPlayers(world, g).filter((q) => q.run !== run), now = world.now;
  run.state = 'ask'; run.until = now + (out.length ? RAID.joinSec : 3.2) * 1000;
  run.gv.raid = { st, cid: p.charId, by: p.name, hot: isHot(now) ? 1 : 0 };
  say(world, run, { s: 'ask', st, by: p.name, id: p.id, until: run.until, hot: run.gv.raid.hot, out: out.length });
  for (const q of out) tell(world, q, { s: 'call', n: p.name, st, sec: RAID.joinSec, hot: run.gv.raid.hot });
}
function begin(world, run) {
  const g = run.gv.g, V = g.vil, R = run.gv.raid, now = world.now, l = here(run), n = Math.min(MAX_FIGHT, Math.max(1, l.length)), N = nightOf(R.st), pow = raidPower(R.st);
  const lv = clamp(Math.round(l.reduce((a, x) => a + x.p.lv, 0) / Math.max(1, l.length)), 5, 50);
  Object.assign(R, {
    n, lv, plan: raidPlan(R.st, n), w: 0, queue: [], from: 0, hp: heartMax(V), max: heartMax(V), beans: beanStart(V) + (n - 1) * 15, roar: roars(V), gear: SLOTS.map(() => null), gates: {}, dirty: false, sentAt: 0, kills: 0, broke: 0,
    unit: scaleDef(MONSTERS.dokkaebi, lv).hp * 0.46 * pow.hp, pow, startAt: now, night: N, arrowAt: TOWERS.map(() => 0), slots: [], fixes: {}, pupils: [], late: 0,
  });
  const lanes = [...new Set(R.plan.flatMap((w) => w.lanes))].filter((k) => k !== 's'), gm = gateMax(V);
  R.lanes = lanes;
  if (gm) for (const k of lanes) {
    R.gates[k] = { hp: gm, max: gm };
    const [x, z, r] = LANES[k].gate, d = Math.hypot(x, z), q = (d - 2.6) / d, side = Math.cos(r) > 0.5 ? [2.6, 0] : [0, 2.9];
    R.fixes[k] = pawn(world, run, { kind: 'o', type: 'gv_fix', x: wx(x * q + side[0]), z: wz(z * q + side[1]), r, hold: RAID.fixSec, can: () => (R.gates[k].hp >= R.gates[k].max ? '문이 멀쩡합니다.' : R.beans < RAID.fix ? `팥이 ${RAID.fix} 있어야 합니다.` : ''), use: (p) => fix(world, run, p, k) });
  }
  SLOTS.forEach(([x, z, k], i) => { if (!lanes.includes(k)) return; R.slots[i] = pawn(world, run, { kind: 'o', type: 'gv_slot', x: wx(x), z: wz(z), r: Math.atan2(-x, -z), use: (p) => tell(world, p, { s: 'slot', i }) }); });
  for (let i = 0; i < levelOf(V, 'yard'); i++) pupil(world, run, i);
  for (const x of l) { x.kills = 0; x.fixes = 0; x.gears = 0; if (x.p.dead) revive(world, x.p, x, 1); x.p.hp = x.p.stats.mhp; world.sendVitals(x.p); world.sendHp(x.p); }
  run.state = 'prep'; run.until = now + RAID.prep * 1000;
  say(world, run, raidMsg(run));
}
const pawn = (world, run, o) => { const e = createPawn(world, { ...o, run, grid: run.grid }); run.pawns.add(e); return e; };
const drop = (world, run, e) => { if (!e || e.gone) return; run.pawns.delete(e); removePawn(world, e); world.sendAt(run.grid, e.x, e.z, { t: 'leave', ids: [e.id] }); for (const x of here(run)) x.p.known.delete(e.id); };
const pct = (o) => Math.ceil((o.hp / o.max) * 100);
function raidMsg(run) {
  const R = run.gv.raid;
  if (run.state === 'ask') return { s: 'ask', st: R.st, by: R.by, until: run.until, hot: R.hot, out: 0 };
  return { s: 'raid', st: R.st, hot: R.hot, lv: R.lv, lanes: R.lanes, ...liveMsg(run), gear: R.gear.map((g) => g?.k || 0), gl: R.gear.map((g) => g?.lv || 0) };
}
function liveMsg(run) {
  const R = run.gv.raid, next = run.state === 'wave' ? null : R.plan[R.w];
  return { ph: run.state, until: run.until, w: run.state === 'wave' ? R.w : R.w + 1, ws: R.plan.length, hp: Math.max(0, Math.ceil(R.hp)), max: R.max, beans: Math.floor(R.beans), roar: R.roar, gates: Object.fromEntries(Object.entries(R.gates).map(([k, g]) => [k, pct(g)])), left: foes(run).length + R.queue.length, next: next ? next.lanes : undefined, boss: (next || R.plan[R.w - 1])?.list.some((e) => e.k === 'boss') ? 1 : 0 };
}
const live = (world, run) => { const R = run.gv.raid; R.dirty = false; R.sentAt = world.now; say(world, run, { s: 'rd', ...liveMsg(run) }); };
const touch = (run) => { run.gv.raid.dirty = true; };

// ---------------------------------------------------------------- 물결
function wave(world, run) {
  const R = run.gv.raid, now = world.now, W = R.plan[R.w++];
  run.state = 'wave'; run.until = now + RAID.sec * 1000; R.from = now; R.queue = [...W.list].sort((a, b) => a.at - b.at); R.late = 0;
  live(world, run);
}
function spawn(world, run, e) {
  const R = run.gv.raid, L = LANES[e.lane], id = R.night[e.k], M = MONSTERS[id], boss = e.k === 'boss', U = R.unit;
  const hpK = { run: 0.62, mob: 1, far: 0.72, brk: 1.35, boss: 15 + 5 * (R.n - 1) }[e.k];
  let def = scaleDef(M, R.lv, { hp: 1, atk: r2(R.pow.atk * (boss ? 0.8 : 0.72)) });
  def = { ...def, hp: Math.round(U * hpK), scaled: `${R.lv}:gv${R.st}:${e.k}`, split: 0, pack: 0, stalk: false, sham: false };
  if (e.elite) def = eliteDef(def, ELITE_IDS[Math.floor(Math.random() * ELITE_IDS.length)]);
  def = { ...def, aggro: 30, leash: 999, speed: Math.min(5.2, Math.max(2.5, def.speed * (e.k === 'run' ? 1 : 0.86))) };
  const off = (Math.random() - 0.5) * 4, across = e.lane === 'n' || e.lane === 's', x = wx(L.pts[0][0] + (across ? off : 0)), z = wz(L.pts[0][1] + (across ? 0 : off));
  const m = createMonster(world, def, x, z, { run });
  march(world, run, m, e.k, e.lane); run.mons.add(m);
  if (boss) say(world, run, { s: 'boss', m: id, id: m.id });
}
// 길목을 걷는 몸으로 바꾼다
function march(world, run, m, role, lane) {
  m.role = role; m.lane = lane; m.li = 1; m.lx = (Math.random() - 0.5) * 2.4; m.awake = true; m.state = 'chase'; m.scanAt = world.now + 300 + Math.random() * 300; m.gcd = world.now + 600; m.jam = 0;
  m.r = Math.atan2(VIL.x - m.x, VIL.z - m.z);
  m.brain = (o, now, dt) => think(world, run, m, now, dt);
  world.setSt(m, m.st | ST_COMBAT);
}
const gateUp = (R, k) => R.gates[k]?.hp > 0;
const okBody = (t) => !!t && !t.dead && !t.gone && !t.away && !(t.st & ST_STEALTH);
// 요괴가 설 수 있는 자리: 목책은 길목으로만 지나고, 성한 문은 막혀 있다
export function vilMonOk(run, x, z, rad = 0.4) {
  const R = run.gv.raid, V = run.gv.g.vil, lx = x - VIL.x, lz = z - VIL.z;
  if (!vilWalk(V, lx, lz, Math.min(0.4, rad * 0.4))) return false;
  if (R && levelOf(V, 'fence') && Math.abs(Math.hypot(lx, lz) - RING_R) < 0.7) for (const k of Object.keys(R.gates)) if (gateUp(R, k)) { const [gx, gz] = LANES[k].gate; if (Math.hypot(lx - gx, lz - gz) < 4) return false; }
  return walkable(x, z);
}
function pick(world, run, m, now) {
  const R = run.gv.raid, lx = m.x - VIL.x, lz = m.z - VIL.z, out = Math.hypot(lx, lz) > RING_R;
  // 허수아비가 가까이 있으면 사람인 줄 안다
  for (const G of R.gear) if (G?.pawn && !G.pawn.dead && Math.hypot(G.pawn.x - m.x, G.pawn.z - m.z) < GEAR_V.doll.r) return G.pawn;
  if (m.role === 'run') return null;
  const wall = out && gateUp(R, m.lane), see = m.role === 'boss' ? 9 : m.role === 'brk' ? 4 : m.role === 'far' ? 10 : 7; let best = null, bd = see;
  const old = bodyOf(world, m.target); if (okBody(old) && old.role !== 'doll') { const d = Math.hypot(old.x - m.x, old.z - m.z); if (d < see + 5 && !(wall && vilDist(old.x, old.z) < RING_R)) { best = old; bd = Math.min(bd, d - 1.5); } }
  const look = (t) => { if (!okBody(t) || (wall && vilDist(t.x, t.z) < RING_R)) return; const d = Math.hypot(t.x - m.x, t.z - m.z); if (d < bd) { bd = d; best = t; } };
  for (const x of here(run)) { look(x.p); for (const b of x.p.band) look(b); }
  for (const e of R.pupils) look(e);
  return best;
}
// 한 마리의 생각. true 를 돌려주면 이 틱의 움직임을 여기서 끝낸 것이다
function think(world, run, m, now, dt) {
  if (m.state !== 'chase' || !run.gv.raid || run.state === 'over') return m.state === 'chase';
  const R = run.gv.raid;
  if (now >= m.scanAt) { m.scanAt = now + 380 + Math.random() * 120; const t = pick(world, run, m, now); m.target = t ? t.id : 0; }
  if (m.target && okBody(bodyOf(world, m.target))) return false;      // 몸에 밴 싸움 방식 그대로 덤빈다
  m.target = 0;
  const L = LANES[m.lane], lx = m.x - VIL.x, lz = m.z - VIL.z, d = Math.hypot(lx, lz), outside = d > RING_R - 0.2, reach = m.role === 'far' ? 6.5 : 0;
  // 문 앞: 문을 두드린다
  if (outside && gateUp(R, m.lane)) { const [gx, gz] = L.gate, gd = Math.hypot(lx - gx, lz - gz); if (gd < 3.4 + m.def.radius + reach) return bash(world, run, m, gx, gz, now, m.lane); }
  if (d < HEART.r + m.def.radius + 1.1 + reach) return bash(world, run, m, 0, 0, now, '');
  let [tx, tz] = L.pts[m.li]; const across = m.lane === 'n' || m.lane === 's';
  if (m.li < L.pts.length - 1) { if (Math.hypot(lx - tx, lz - tz) < 2 || (d < Math.hypot(tx, tz) - 1.5 && !outside)) { m.li++; [tx, tz] = L.pts[m.li]; } } else { tx = 0; tz = 0; }
  if (m.li < L.pts.length - 1) { if (across) tx += m.lx; else tz += m.lx; }
  const sp = m.def.speed * m.haste * (now < m.slowUntil ? 1 - m.slowPct : 1), x0 = m.x, z0 = m.z;
  stepToward(world, m, wx(tx), wz(tz), sp, dt);
  // 끼었으면 살짝 돌아서 간다
  if (Math.hypot(m.x - x0, m.z - z0) < sp * dt * 0.2) { m.jam += dt; if (m.jam > 1.2) { m.jam = 0; m.lx = (Math.random() - 0.5) * 2.4; if (d < RING_R - 2 && m.li < L.pts.length - 1) m.li++; } } else m.jam = 0;
  return true;
}
// 문이나 당산나무를 친다: 공격 동작은 그대로 쓰고, 깎이는 양은 갈래마다 정해져 있다
function bash(world, run, m, gx, gz, now, gate) {
  const r = Math.atan2(wx(gx) - m.x, wz(gz) - m.z);
  if (m.mv || Math.abs(normAngle(r - m.r)) > 0.2) { m.r = r; setMv(world, m, 0); world.markMoved(m); }
  if (now < m.gcd) return true;
  let idx = 0; m.def.attacks.forEach((a, i) => { if (['arc', 'rect', 'circle', 'proj'].includes(a.shape) && !a.ph && !a.charge && !a.leap && !a.dive && (a.cd || 0) < (m.def.attacks[idx].cd || 0)) idx = i; });
  startAttack(world, m, { x: wx(gx), z: wz(gz), isPlayer: false }, idx, now);
  const at = m.cur.at; m.gcd = at + 1300;
  world.schedule(at, () => {
    if (m.dead || m.cur?.at !== at || !run.gv.raid || run.state === 'over') return;
    const R = run.gv.raid, base = (HIT[m.role] || 2) * (m.def.elite ? 1.6 : 1);
    if (gate) { const G = R.gates[gate]; if (!(G.hp > 0)) return; G.hp = Math.max(0, G.hp - base * (m.role === 'brk' ? BRK : 1)); say(world, run, { s: 'gh', k: gate, p: pct(G) }); if (!G.hp) { R.broke++; touch(run); } return; }
    R.hp = Math.max(0, R.hp - base); say(world, run, { s: 'hh', hp: Math.ceil(R.hp) }); if (R.hp <= 0) over(world, run, false);
  });
  return true;
}

// ---------------------------------------------------------------- 막는 쪽
// 망루의 활잡이, 쇠뇌, 화톳불, 수련생이 주는 피해. k 는 보통 요괴의 체력에 견준 비율
function burn(world, run, m, k, src) {
  const d = Math.max(1, Math.round(run.gv.raid.unit * k * (0.9 + Math.random() * 0.2) * (m.def.boss ? 1.3 : 1)));
  m.hp -= d; world.sendNear(m, { t: 'hit', s: src || 0, g: m.id, d, c: 0, hp: Math.max(0, m.hp), k: 'gv' });
  if (m.hp <= 0) killMonster(world, m, null);
}
const foes = (run) => [...run.mons].filter((m) => !m.dead && m.role);
function nearest(run, x, z, r) { let b = null, bd = r; for (const m of foes(run)) { const d = Math.hypot(m.x - x, m.z - z) - m.def.radius; if (d < bd) { bd = d; b = m; } } return b; }
function gear(world, p, msg) {
  const run = p.run?.gv ? p.run : null, R = run?.gv.raid; if (!R || !R.plan || run.state === 'over' || p.dead || !isInt(msg.i, 0, SLOTS.length - 1) || !Object.hasOwn(GEAR_V, msg.k)) return;
  const e = R.slots[msg.i], G = GEAR_V[msg.k], was = R.gear[msg.i], cost = was ? upCost(msg.k, was.lv) : G.cost; if (!e || was && (was.k !== msg.k || was.lv >= GEAR_UP.max)) return;
  if (Math.hypot(e.x - p.x, e.z - p.z) > 6) return world.sys(p, '너무 멉니다.', 'warn');
  if (R.beans < cost) return world.sys(p, `팥이 ${Math.ceil(cost - R.beans)} 모자랍니다.`, 'warn');
  R.beans -= cost; if (p.mem) p.mem.gears = (p.mem.gears || 0) + 1;
  const o = R.gear[msg.i] = was || { k: msg.k, lv: 0, x: e.x, z: e.z, at: 0 }; o.lv++;
  if (was) { if (o.pawn) { o.pawn.hp = o.pawn.mhp = Math.round(G.hp * GEAR_UP.pow[o.lv - 1]); world.sendHp(o.pawn); } }      // 덧대기
  else if (msg.k === 'doll') { o.pawn = pawn(world, run, { kind: 'e', type: 'gv_doll', name: '허수아비', role: 'doll', x: e.x, z: e.z, r: e.r, hp: G.hp, tick: 1, lv: R.lv, onDeath: () => { R.gear[msg.i] = null; const d = o.pawn; world.schedule(world.now + 900, () => drop(world, run, d)); if (!e.gone) setProp(world, e, 0, true); say(world, run, { s: 'gone', i: msg.i }); } }); }
  setProp(world, e, Object.keys(GEAR_V).indexOf(msg.k) + 1 + (o.lv - 1) * 4, o.lv < GEAR_UP.max);
  say(world, run, { s: 'geared', i: msg.i, k: msg.k, lv: o.lv, id: p.id, n: p.name }); live(world, run);
}
function fix(world, run, p, k) {
  const R = run.gv.raid, G = R?.gates?.[k]; if (!G || run.state === 'over' || R.beans < RAID.fix || G.hp >= G.max) return;
  R.beans -= RAID.fix; G.hp = Math.min(G.max, G.hp + G.max * RAID.fixUp); if (p.mem) p.mem.fixes = (p.mem.fixes || 0) + 1;
  // 문 안에 갇힌 놈이 없게: 문 자리에 서 있던 요괴는 바깥으로 밀려난다
  for (const m of foes(run)) { const lx = m.x - VIL.x, lz = m.z - VIL.z, [gx, gz] = LANES[k].gate; if (Math.hypot(lx - gx, lz - gz) < 4 && Math.abs(Math.hypot(lx, lz) - RING_R) < 1.2) { const d = Math.hypot(lx, lz), s = (RING_R + 1.6) / d; world.moveEnt(m, wx(lx * s), wz(lz * s)); } }
  say(world, run, { s: 'fixed', k, id: p.id, p: pct(G) }); live(world, run);
}
function roar(world, p) {
  const run = p.run?.gv ? p.run : null, R = run?.gv.raid; if (!R?.plan || run.state !== 'wave' || p.dead || R.roar < 1 || world.now < (R.roarAt || 0)) return;
  R.roar--; R.roarAt = world.now + 6000; const lv = levelOf(run.gv.g.vil, 'shrine');
  say(world, run, { s: 'roar', id: p.id, n: p.name, roar: R.roar });
  world.schedule(world.now + 1300, () => { if (!run.gv.raid || run.state === 'over') return; for (const m of foes(run)) { const s = stunMonster(world, m, 3.4); if (s) world.sendNear(m, { t: 'st', id: m.id, st: m.st }); burn(world, run, m, m.def.boss ? 1.2 : lv > 1 ? 0.75 : 0.5, 0); } });
}
// 함께 싸우는 수련생
const PUPILS = [['막둥이', 'assassin', 'pupil1'], ['곰바위', 'swordsman', 'pupil2'], ['달래', 'archer', 'pupil3']];
function pupil(world, run, i) {
  const R = run.gv.raid, [name, cls, look] = PUPILS[i], a = 0.7 + i * 1.3, hx = Math.sin(a) * 5, hz = Math.cos(a) * 5;
  const e = pawn(world, run, { kind: 'e', type: 'pupil', name, classId: cls, npcLook: look, x: wx(hx), z: wz(hz), r: 0, hp: 60, tick: 1, lv: R.lv, hx: wx(hx), hz: wz(hz), at: 0, seq: 0, onDeath: () => { e.riseAt = world.now + 14000; } });
  R.pupils.push(e);
}
function pupilTick(world, run, e, now, dt) {
  if (e.dead) { if (now >= e.riseAt) { e.dead = false; e.hp = e.mhp; world.sendNear(e, { t: 'revive', id: e.id, x: r2(e.x), z: r2(e.z), hp: e.hp }); } return; }
  const far = e.classId === 'archer' ? 11 : 1.9; let m = nearest(run, e.x, e.z, 15); if (m && Math.hypot(m.x - e.hx, m.z - e.hz) > 21) m = null;
  if (now < e.at) return;
  const tx = m ? m.x : e.hx, tz = m ? m.z : e.hz, d = Math.hypot(tx - e.x, tz - e.z) - (m ? m.def.radius : 0);
  if (m && d < far) {
    e.r = Math.atan2(tx - e.x, tz - e.z); e.mv = 0; world.markMoved(e); e.at = now + 1250; e.seq = (e.seq + 1) % 3;
    world.sendNear(e, { t: 'cast', id: e.id, k: 'b' + (e.seq + 1), x: r2(e.x), z: r2(e.z), r: r2(e.r) });
    world.schedule(now + 260, () => { if (!m.dead && !e.dead && run.gv.raid) burn(world, run, m, 0.09, e.id); });
  } else if (d > 0.6) {
    const s = Math.min(d, 5 * dt), nx = e.x + ((tx - e.x) / (d || 1)) * s, nz = e.z + ((tz - e.z) / (d || 1)) * s;
    if (vilWalk(run.gv.g.vil, nx - VIL.x, nz - VIL.z, 0.3)) { e.r = Math.atan2(tx - e.x, tz - e.z); e.mv = 1; world.moveEnt(e, nx, nz); } else if (e.mv) { e.mv = 0; world.markMoved(e); }
  } else if (e.mv) { e.mv = 0; world.markMoved(e); }
}
function defend(world, run, now, dt) {
  const R = run.gv.raid, forge = 1 + 0.2 * levelOf(run.gv.g.vil, 'forge');
  if (now >= (R.gearAt || 0)) {
    R.gearAt = now + 400;
    for (const G of R.gear) {
      if (!G) continue; const pw = GEAR_UP.pow[G.lv - 1], wide = GEAR_UP.wide[G.lv - 1];
      if (G.k === 'rope') { for (const m of foes(run)) if (Math.hypot(m.x - G.x, m.z - G.z) < GEAR_V.rope.r * wide + m.def.radius) { m.slowUntil = now + 900; m.slowPct = GEAR_UP.slow[G.lv - 1]; } }
      else if (G.k === 'fire') { for (const m of foes(run)) if (Math.hypot(m.x - G.x, m.z - G.z) < GEAR_V.fire.r * wide + m.def.radius) burn(world, run, m, 0.036 * forge * pw, 0); }
      else if (G.k === 'bow' && now >= G.at) { const m = nearest(run, G.x, G.z, GEAR_V.bow.r); if (m) { G.at = now + 1900; shoot(world, run, m, G.x, G.z, 0.24 * forge * pw, 'bolt'); } }
    }
    for (let i = 0; i < levelOf(run.gv.g.vil, 'tower'); i++) if (now >= R.arrowAt[i]) { const [x, z] = TOWERS[i], m = nearest(run, wx(x), wz(z), 25); if (m) { R.arrowAt[i] = now + 1700; shoot(world, run, m, wx(x), wz(z), 0.13, 'arrow'); } }
  }
  for (const e of R.pupils) pupilTick(world, run, e, now, dt);
}
function shoot(world, run, m, x, z, k, what) {
  const d = Math.hypot(m.x - x, m.z - z), t = d / 34;
  say(world, run, { s: 'shot', w: what, x: r2(x), z: r2(z), id: m.id, t: r2(t) });
  world.schedule(world.now + t * 1000, () => { if (!m.dead && run.gv.raid) burn(world, run, m, k, 0); });
}
export function vilKill(world, m, killer) {
  const run = m.run, R = run.gv.raid; if (!R || !m.role) return;
  R.kills++; R.beans += m.def.boss ? 60 : m.def.elite ? RAID.elite : RAID.kill;
  if (killer) { countDeed(world, killer, 'kill', 1); if (m.def.elite) countDeed(world, killer, 'elite', 1); if (killer.mem) killer.mem.kills = (killer.mem.kills || 0) + 1; }
  touch(run);
}
export function vilDeath(world, p) {
  const run = p.run, mem = p.mem, sec = run.gv.raid ? wakeSec(run.gv.g.vil) : 4;
  mem.down = true; mem.wake = world.now + sec * 1000;
  tell(world, p, { s: 'down', until: mem.wake });
}
function wake(world, run, mem) {
  const p = mem.p, i = run.mem.indexOf(mem);
  world.teleport(p, wx(((i % 3) - 1) * 1.6), wz(4.2), 0, run.grid); revive(world, p, mem, 0.7);
  p.iframeFrom = world.now; p.iframeUntil = world.now + 1500;
  tell(world, p, { s: 'woke' });
}

// ---------------------------------------------------------------- 끝: 상과 공로
function over(world, run, won) {
  const R = run.gv.raid, g = run.gv.g, V = g.vil, now = world.now; if (run.state === 'over') return;
  run.state = 'over'; run.until = now + 6500; R.won = won; R.queue = [];
  for (const m of foes(run)) removeMonster(world, m);
  const first = won && R.st > V.best, day = dayKey(now); if (first) V.best = R.st;
  const list = [];
  for (const mem of here(run)) {
    const p = mem.p; if (p.gv.day !== day) p.gv = cleanGv(p.gv, day);
    if (mem.down) wake(world, run, mem);
    const paid = won && p.gv.r < MERIT.day, mul = R.hot ? MERIT.hot : 1; let xp = 0, gold = 0, items = [], m = Math.round((won ? MERIT.win + MERIT.step * R.st : MERIT.lose) * mul * (won && !paid ? 0.25 : 1));
    if (won) {
      const k = 1 + Math.min(1, R.st * 0.03);
      if (paid) { p.gv.r++; xp = Math.round(hourXp(p.lv) * 0.13 * k); gold = Math.round((60 + p.lv * 26) * k); items = [{ id: 'essence', n: 5 + R.st }, { id: 'stone_w', n: 1 + (R.st >= 10 ? 1 : 0) }, { id: 'stone_a', n: 1 + (R.st >= 10 ? 1 : 0) }]; } else { xp = Math.round(hourXp(p.lv) * 0.035); gold = Math.round(20 + p.lv * 6); }
      if (first && R.st % 10 === 0) items.push({ id: 'geumjul', n: 1 });
      countDeed(world, p, 'gvwin', 1); countDeed(world, p, 'gvbest', R.st); questCredit(world, p, 'gvil', 'do', 1);
    }
    p.gv.m += m; const got = items.length ? giveItems(world, p, items, '야습을 막은 상') : [];
    if (gold) { p.gold += gold; world.sendGold(p); } if (got.length) world.sendInv(p);
    list.push({ mem, p, xp, gold, got, m, paid });
  }
  const board = here(run).map((x) => [x.name, x.kills || 0, x.fixes || 0, x.gears || 0]).sort((a, b) => b[1] - a[1]);
  for (const o of list) { tell(world, o.p, { s: 'end', won: won ? 1 : 0, st: R.st, first: first ? 1 : 0, hp: Math.ceil(R.hp), max: R.max, xp: o.xp, gold: o.gold, items: o.got, m: o.m, paid: o.paid ? 1 : 0, hot: R.hot, board }); sendMe(world, o.p); if (o.xp) addXp(world, o.p, o.xp); world.savePlayer(o.p); }
  if (won) { const head = list.find((o) => o.p.guild === g)?.p; if (head) { log(world, g, head.name, 'win', R.st); if (first && (isBossNight(R.st) || R.st === 1)) chron(world, head, 'gvraid', { a: R.st, w: [g.name] }); } guildXp(world, g, list.filter((o) => o.paid && !o.mem.guest).length * 4 + (first ? 10 + (isBossNight(R.st) ? 20 : 0) : 0)); }
  if (first) guildSay(world, g, `문파 마을이 ${R.st}째 밤의 야습을 막아 냈습니다!`, 'good');
  g.dirty = true; g.saveAt = 0; spread(world, g);
}
function calm(world, run) {
  const R = run.gv.raid; run.gv.raid = null; run.state = 'calm';
  if (R?.plan) { for (const e of [...R.pupils, ...R.slots, ...Object.values(R.fixes)]) drop(world, run, e); for (const G of R.gear) if (G?.pawn) drop(world, run, G.pawn); }
  for (const x of here(run)) { const p = x.p; if (x.down) wake(world, run, x); p.hp = p.stats.mhp; p.mp = p.stats.mmp; world.sendVitals(p); world.sendHp(p); }
  say(world, run, { s: 'calm' });
}

// ---------------------------------------------------------------- 매 틱
export function updateVil(world, run, now) {
  const V = run.gv, dt = Math.min(0.25, (now - (run.lastAt || now)) / 1000); run.lastAt = now;
  for (const mem of [...run.mem]) {
    if (!mem.p) { if (now - mem.left > KEEP_MS || !V.raid) detach(world, run, mem); continue; }
    if (mem.down && now >= mem.wake) wake(world, run, mem);
    if (mem.guest !== (mem.p.guild !== V.g)) { mem.guest = !mem.guest; names(world, run); }
  }
  if (run.state === 'closed') return;
  for (const m of run.dummies) if (m.dmgBy.size) sparTick(world, run, m, now);
  if (V.beat) { const B = V.beat; if (!B.who.size) V.beat = null; else if (now > B.at + beatAt(BEATS.n - 1) + 1100) beatEnd(world, run); }
  updateTug(world, run, now);
  const R = V.raid; if (!R) return;
  if (!here(run).length) { if (run.state !== 'over') over(world, run, false); }
  if (run.state === 'ask') { if (now >= run.until) begin(world, run); return; }
  if (run.state === 'over') { if (now >= run.until) calm(world, run); return; }
  defend(world, run, now, dt);
  if (run.state === 'prep' || run.state === 'rest') { if (now >= run.until) wave(world, run); }
  else if (run.state === 'wave') {
    while (R.queue.length && now >= R.from + R.queue[0].at * 1000) spawn(world, run, R.queue.shift());
    for (const m of run.mons) if (!m.brain && !m.dead) { let k = 's', b = 99; for (const q of ['w', 'e', 'n', 's']) { const [x, z] = LANES[q].pts[2], d = Math.hypot(m.x - wx(x), m.z - wz(z)); if (d < b) { b = d; k = q; } } march(world, run, m, 'mob', k); m.li = 3; }      // 우두머리가 부른 졸개
    const left = foes(run).length + R.queue.length;
    if (!left) return next(world, run, now);
    // 너무 오래 끌면 밤기운에 나무가 시든다
    if (now >= run.until && now >= R.late) { R.late = now + 1500; R.hp = Math.max(0, R.hp - 2); say(world, run, { s: 'hh', hp: Math.ceil(R.hp), late: 1 }); if (R.hp <= 0) return over(world, run, false); }
  }
  if (R.dirty && now - R.sentAt > 350) live(world, run);
}
function next(world, run, now) {
  const R = run.gv.raid, V = run.gv.g.vil; if (R.w >= R.plan.length) return over(world, run, true);
  R.beans += RAID.wave; const heal = [0, 0.2, 0.35, 0.5][levelOf(V, 'kitchen')];
  for (const x of here(run)) { if (x.down) wake(world, run, x); if (heal) { const p = x.p; p.hp = Math.min(p.stats.mhp, p.hp + p.stats.mhp * heal); p.mp = Math.min(p.stats.mmp, p.mp + p.stats.mmp * heal); world.sendVitals(p); world.sendHp(p); } }
  run.state = 'rest'; run.until = now + RAID.rest * 1000; live(world, run);
}
// 동료가 함께 서는 수: 혼자면 둘, 둘이면 하나씩
export const vilSeats = (run, p) => { const l = here(run); return mateSeats(l.length)[l.findIndex((x) => x.p === p)] || 0; };
// 대장간 앞인가(economy.js 의 제작)
export const vilStation = (p, station) => !!p.run?.gv && station === 'forge' && levelOf(p.run.gv.g.vil, 'forge') > 0 && Math.hypot(p.x - wx(BLD.forge.at[0]), p.z - wz(BLD.forge.at[1])) < 8;

const ACTS = { go, out: (world, p) => { if (p.run?.gv) exitVil(world, p); }, plan, give, beat, hit, share, buy, mark, drum, gear, roar };
export function handleVil(world, p, msg) { if (typeof msg.a === 'string' && Object.hasOwn(ACTS, msg.a)) ACTS[msg.a](world, p, msg); else if (typeof msg.a === 'string' && Object.hasOwn(TUG_ACTS, msg.a)) TUG_ACTS[msg.a](world, p, msg); }

// ---------------------------------------------------------------- 시험용 명령: /gvil [in|lv 건물 급|full|on 건물|fill|raid 단계|win|lose|best n|merit n|beans n|wave]
export function vilCheat(world, p, a) {
  const g = p.guild; if (!g) return world.sys(p, '문파가 있어야 합니다.', 'warn');
  const run = p.run?.gv ? p.run : null, n = Math.floor(Number(a[1])) || 0, V = g.vil;
  if (!a[0] || a[0] === 'in') { if (!run) enterVil(world, p, g); return; }
  if (a[0] === 'tug') return tugCheat(world, p, a);
  if (a[0] === 'full') { for (const id of BLD_IDS) V.lv[id] = clamp(n || 3, 0, 3); V.on = null; } else if (a[0] === 'lv' && BLD[a[1]]) { V.lv[a[1]] = clamp(Number(a[2]) || 0, 0, 3); V.on = null; }
  else if (a[0] === 'on' && BLD[a[1]]) V.on = { id: a[1], need: costOf(a[1], Math.min(3, levelOf(V, a[1]) + 1), g.m.size), got: { w: 0, s: 0, f: 0, m: 0, k: 0 }, by: {} };
  else if (a[0] === 'fill' && V.on) { const k = Number(a[1]) || 1; for (const q of NEED_KEYS) V.on.got[q] = Math.round(V.on.need[q] * Math.min(1, k)); V.on.by[p.charId] = [p.name, 100]; raised(world, g); }
  else if (a[0] === 'raid') { V.best = Math.max(V.best, n - 1); if (run) { run.state = 'calm'; drum(world, p, { st: Math.max(1, n) }); } } else if (a[0] === 'win' && run?.gv.raid) over(world, run, true); else if (a[0] === 'lose' && run?.gv.raid) over(world, run, false);
  else if (a[0] === 'wave' && run?.gv.raid) { for (const m of foes(run)) removeMonster(world, m); run.gv.raid.queue = []; if (run.state !== 'wave') run.until = 0; } else if (a[0] === 'best') V.best = clamp(n, 0, RAID.max); else if (a[0] === 'merit') { p.gv.m += n; sendMe(world, p); } else if (a[0] === 'beans' && run?.gv.raid) { run.gv.raid.beans += n; live(world, run); } else if (a[0] === 'day') { p.gv = cleanGv({ m: p.gv.m, w: p.gv.w }, ''); sendMe(world, p); }
  if (run) setDummies(world, run); g.dirty = true; spread(world, g);
}

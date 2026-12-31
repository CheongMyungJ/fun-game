// 암행어사(shared/eosa.js): 사건을 맡고, 묻고 살피고, 지목한 뒤 그 자리에서 산적과 싸운다. 범인은 지목할 때까지 화면에 알려 주지 않는다
//   싸움은 run.eosa 가 있는 도전이다(다른 도전과 같은 run 을 쓴다). 사건이 벌어진 자리에서, 혼자만의 밤에 싸운다
//   쓰러지거나 끊기면 '지목했다(raid)'에 머문다. 다시 출두하면 된다
import { EO, TALE8, TALES8, GOT, PRIZES, makeCase, caseSeed, weekCases, rollEosa, reveal, judge, gradeOf, raidOf, foeDef, eosaPay, siteAt, SPOTS_T, weekKey } from '../../shared/eosa.js';
import { ITEMS } from '../../shared/items.js';
import { canAddAll } from './inventory.js';
import { giveItems, addXp } from './rewards.js';
import { createMonster, spotNear } from './monsters.js';
import { questCredit } from './quests.js';
import { countDeed } from './deeds.js';
import { chron } from './trace.js';
import { cannotEnter } from './invite.js';
import { dismount } from './horse.js';
import { recalc } from './player.js';
import { backPoint } from './form.js';
import { isInt } from './util.js';
import { nextRunId, openGrid, closeRun, backHome } from './trial.js';

const caseOf = (cur) => makeCase(cur.t, cur.s);
// 화면에 보내는 것: 저장된 것에 사람들의 겉모습(보면 아는 결)과 얻은 말을 덧붙인다
export function eosaOut(e) {
  const { cur, ...o } = e; if (!cur) return { ...o, cur: null };
  const C = caseOf(cur), done = cur.st !== 'look';
  return { ...o, cur: { k: cur.k, t: cur.t, st: cur.st, left: cur.left, wary: cur.wary, who: C.who.map((w) => ({ id: w.id, a: { shoe: w.a.shoe, cloth: w.a.cloth, tall: w.a.tall } })), got: cur.got.map((k) => reveal(C, k)), ...(done ? { i: cur.i, key: cur.ev, c: C.c, ...judge(C, cur.i, cur.ev, cur.got) } : null) } };
}
export const sendEosa = (world, p, more = {}) => world.send(p, { t: 'eosa', s: 'set', eosa: eosaOut(p.eosa), ...more });
const no = (world, p, text) => world.sys(p, text, 'warn');
export const eosaOpen = (p) => p.lv >= EO.lv && (EO.quest in p.q.active || p.q.done.includes(EO.quest));

function here(world, p) {
  const t = TALE8[p.eosa.cur.t];
  if (p.dead || p.gone || p.run || p.grid || p.room || p.duel) return false;
  if (Math.hypot(p.x - t.at[0], p.z - t.at[1]) > EO.near) { no(world, p, `${t.town}에서 할 수 있습니다.`); return false; }
  return true;
}

export function handleEosa(world, p, msg) {
  if (rollEosa(p.eosa, world.now)) sendEosa(world, p);
  const e = p.eosa, cur = e.cur;
  if (msg.a === 'start') return start(world, p, msg.k);
  if (!cur) return;
  if (msg.a === 'ask' && cur.st === 'look') return ask(world, p, msg);
  if (msg.a === 'name' && cur.st === 'look') return name(world, p, msg);
  if (msg.a === 'raid' && cur.st === 'raid') return raid(world, p);
  if (msg.a === 'judge' && cur.st === 'judge') return sentence(world, p, msg.w);
  if (msg.a === 'drop' && !p.run) { e.cur = null; sendEosa(world, p); }        // 손을 뗀다. 그 사건은 이번 주에 다시 맡을 수 있다(범인은 그대로다)
}

function start(world, p, k) {
  const e = p.eosa; if (!isInt(k, 0, EO.per - 1) || e.cur) return;
  if (!eosaOpen(p)) return no(world, p, '아직 마패가 없습니다.');
  if (e.d[k]) return no(world, p, '이번 주에 이미 푼 사건입니다.');
  const t = weekCases(world.now)[k];
  e.cur = { w: e.w, k, t, s: caseSeed(e.w, p.charId, k), st: 'look', left: EO.steps, wary: 0, got: [], i: -1, ev: '' };
  sendEosa(world, p, { ev: 'start' });
}

// 묻기와 비추기. 한 번에 때 하나가 간다. 캐물으면 눈치도 하나 는다
function ask(world, p, { q: key }) {
  const cur = p.eosa.cur; if (typeof key !== 'string' || !GOT.test(key) || cur.got.includes(key) || !here(world, p)) return;
  if (cur.left < 1) return no(world, p, '날이 저물었습니다. 이제 범인을 지목해야 합니다.');
  const press = key[0] === 'A' || key[0] === 'S';
  if (!press && cur.got.includes(key[0].toUpperCase() + key[1])) return;      // 이미 캐물은 것을 넌지시 다시 묻지는 않는다
  cur.got.push(key); cur.left--; if (press) cur.wary = Math.min(EO.bolt, cur.wary + 1);
  const bolt = cur.wary >= EO.bolt; if (bolt) cur.left = 0;
  sendEosa(world, p, { ev: 'got', key, ...(press && cur.wary === EO.wary ? { warn: 1 } : null), ...(bolt ? { bolt: 1 } : null) });
}

// 지목. 내미는 증거는 얻은 것 가운데 하나다
function name(world, p, { i, key }) {
  const e = p.eosa, cur = e.cur; if (!isInt(i, 0, 4) || !cur.got.includes(key) || !here(world, p)) return;
  if (cannotEnter(world, p, EO.lv)) return no(world, p, cannotEnter(world, p, EO.lv));
  cur.i = i; cur.ev = key; cur.st = 'raid';
  world.savePlayer(p); sendEosa(world, p, { ev: 'named' });
}

// ---------------------------------------------------------------- 출두
function raid(world, p) {
  if (!here(world, p)) return;
  const why = cannotEnter(world, p, EO.lv); if (why) return no(world, p, why);
  if (world.runs.size >= 200) return no(world, p, '지금은 붐빕니다. 잠시 뒤에 다시 해 주세요.');
  const cur = p.eosa.cur, t = TALE8[cur.t], C = caseOf(cur), R = raidOf(p.lv, judge(C, cur.i, cur.ev, cur.got), cur.wary), now = world.now;
  const mem = { cid: p.charId, name: p.name, p, boons: {}, down: false, left: 0 }, run = { id: nextRunId(), grid: openGrid(), eosa: true, state: 'ready', until: now + 1600, pausedAt: 0, mons: new Set(), mem: [mem], boss: null, startAt: 0, sec: 0, R, tale: t };
  world.runs.set(run.id, run); world.runByChar.set(p.charId, run);
  dismount(world, p); p.run = run; p.mem = mem; p.phoenixUsed = true; p.ret = backPoint(p);
  const [x, z] = siteAt(t, SPOTS_T[0]); world.teleport(p, x, z, t.r, run.grid);
  recalc(p); p.hp = p.stats.mhp; p.mp = p.stats.mmp; world.sendStats(p); world.sendVitals(p);
  say(world, run, { s: 'in', at: run.until, n: R.n + 1 });
}
const say = (world, run, o) => { const p = run.mem[0]?.p; if (p) world.send(p, { t: 'eosaRun', ...o }); };
function fight(world, run) {
  const { n, lv } = run.R, t = run.tale, now = world.now; run.state = 'fight'; run.startAt = now; run.until = now + EO.sec * 1000;
  for (let i = 0; i <= n; i++) {
    const boss = i === n, k = boss ? 'bandit_chief' : i % 3 === 2 ? 'bandit_bow' : 'bandit', a = t.r + Math.PI + (boss ? 0 : (i / Math.max(1, n - 1) - 0.5) * 3.2), def = foeDef(k, lv);
    const far = boss ? 9 : 11, [x, z] = spotNear(def, t.at[0] + Math.sin(a) * far, t.at[1] + Math.cos(a) * far, 2, run), m = createMonster(world, def, x, z, { run });
    m.awake = true; m.r = a + Math.PI; m.nextScan = now + 300 + i * 120; run.mons.add(m); if (boss) run.boss = m;
  }
  say(world, run, { s: 'go', until: run.until, n: run.mons.size, m: run.boss.id });
}
const over = (world, run, why, ms) => { run.state = 'over'; run.why = why; run.until = world.now + ms; };
export function eosaKill(world, m) {
  const run = m.run; if (run.state !== 'fight') return;
  say(world, run, { s: 'left', n: run.mons.size }); if (run.mons.size) return;
  const p = run.mem[0]?.p; if (!p) return;
  run.sec = Math.round((world.now - run.startAt) / 100) / 10; over(world, run, 'win', 2200);
  if (p.eosa.cur?.st === 'raid') p.eosa.cur.st = 'judge';
  say(world, run, { s: 'won', sec: run.sec });
}
export function eosaDeath(world, p) { p.mem.down = true; if (p.run.state !== 'over') over(world, p.run, 'dead', 2600); say(world, p.run, { s: 'down' }); }
function detach(world, run, mem) { world.runByChar.delete(mem.cid); mem.p = null; run.mem = []; closeRun(world, run); }
export function leaveEosa(world, p, why = 'quit') { const run = p.run; detach(world, run, run.mem[0]); backHome(world, p); world.send(p, { t: 'eosaRun', s: 'end', why }); sendEosa(world, p, why === 'win' ? { ev: 'won' } : {}); world.savePlayer(p); }
export const eosaLeaveWorld = (world, p) => detach(world, p.run, p.mem);
export function updateEosa(world, run, now) {
  if (now < run.until) return; const p = run.mem[0]?.p; if (!p) return closeRun(world, run);
  if (run.state === 'ready') fight(world, run); else if (run.state === 'fight') { over(world, run, 'time', 1500); say(world, run, { s: 'time' }); } else leaveEosa(world, p, run.why);
}

// ---------------------------------------------------------------- 판결과 보상
function sentence(world, p, w) {
  const e = p.eosa, cur = e.cur; if (w !== 'a' && w !== 'b') return;
  const C = caseOf(cur), g = gradeOf(judge(C, cur.i, cur.ev, cur.got), cur.wary), nth = e.d.filter(Boolean).length, pay = eosaPay(p.lv, g, nth, w), prize = PRIZES[e.pz] && e.pt + pay.pt >= PRIZES[e.pz][0] ? PRIZES[e.pz] : null, items = [...pay.items, ...(prize ? [{ id: prize[1], n: 1 }] : [])];
  if (!canAddAll(p.inv, items)) return no(world, p, '가방에 자리가 없습니다. 비우고 다시 판결해 주세요.');
  if (cur.w === e.w) e.d[cur.k] = g;
  const fresh = !e.best[cur.t]; e.best[cur.t] = Math.max(e.best[cur.t] || 0, g); e.way[cur.t] = w; e.n++; e.pt += pay.pt; if (prize) e.pz++; e.cur = null;
  addXp(world, p, pay.xp); p.gold += pay.gold; world.sendGold(p); giveItems(world, p, items, '암행어사의 상'); world.sendInv(p);
  questCredit(world, p, 'eosa', g, 1); countDeed(world, p, 'eosa', 1); if (g === 3) countDeed(world, p, 'eosaFine', 1); if (fresh && Object.keys(e.best).length === TALES8.length) countDeed(world, p, 'eosaAll', 1);
  chron(world, p, 'eosa', { a: C.t.name });
  world.savePlayer(p); sendEosa(world, p, { ev: 'paid', t8: C.t.id, g, w, xp: pay.xp, gold: pay.gold, items, prize: prize ? ITEMS[prize[1]].name : undefined });
}
// 임무를 받아 마패가 생겼을 때, 주가 바뀌었을 때
export function eosaSecond(world, now) { const wk = weekKey(now); for (const p of world.players.values()) if (p.eosa.w !== wk && rollEosa(p.eosa, now)) sendEosa(world, p); }

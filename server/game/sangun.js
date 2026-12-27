// 산군의 하루(shared/sangun.js). 혼자만의 격자에 몸을 옮겨 두고, 그 사람의 화면이 알려 오는 차례와 시간만 확인한다(run.tg)
import { SG, DAYS, ENDS, SKINS, dayOpen, dayDone, daysDone, endsSeen, endOf, paidToday, dayPay } from '../../shared/sangun.js';
import { dayKey } from '../../shared/daily.js';
import { xpShare } from '../../shared/formulas.js';
import { nextRunId, openGrid, closeRun, backHome } from './trial.js';
import { cannotEnter } from './invite.js';
import { giveItems, addXp } from './rewards.js';
import { questCredit, refreshCollect } from './quests.js';
import { countDeed } from './deeds.js';
import { chron } from './trace.js';
import { releaseForm, backPoint } from './form.js';
import { dismount } from './horse.js';
import { stopLife } from './life.js';
import { standUp } from './inn.js';
import { isInt } from './util.js';

const say = (world, p, o) => world.send(p, { t: 'tg', ...o });

export function handleTg(world, p, msg) {
  const run = p.run?.tg ? p.run : null, now = world.now;
  if (msg.a === 'in') return enter(world, p, msg.n);
  if (msg.a === 'skin') return wearSkin(world, p, msg.k);
  if (msg.a === 'keep') return keepEnd(world, p, msg.n);
  if (!run) return;
  if (msg.a === 'go') { if (run.state === 'wait') { run.state = 'on'; run.at = now; run.until = now + SG.sec * 1000; say(world, p, { s: 'go' }); } }
  else if (msg.a === 'out') leaveTg(world, p, 'quit');
  else if (run.state !== 'on') return;
  else if (msg.a === 'mark') {      // 한 자리씩 차례로, 처음부터 걸릴 만큼 걸려서 와야 한다
    const g = DAYS[run.n].gap;
    if (msg.n !== run.mark + 1 || msg.n > g.length || now - run.at < g.slice(0, msg.n).reduce((a, b) => a + b, 0) * 1000 - 400) return;
    run.mark = msg.n;
  } else if (msg.a === 'end') { if (run.mark === DAYS[run.n].gap.length && (run.n === 6 || isInt(msg.c, 0, 2))) finish(world, p, run, msg.c); }
}

function enter(world, p, n) {
  if (!isInt(n, 0, DAYS.length - 1) || p.run || world.now - p.lastTrialAt < 1200) return;
  p.lastTrialAt = world.now;
  const no = cannotEnter(world, p, SG.lv) || (p.carry ? '짐을 내려놓고 들어가세요.' : p.grid ? '지금은 들어갈 수 없습니다.' : Math.hypot(p.x - SG.x, p.z - SG.z) > SG.reach ? '산신당 앞으로 가까이 가세요.' : !dayOpen(p.tg, n, p.lv) ? (p.lv < DAYS[n].lv ? `레벨 ${DAYS[n].lv}부터 떠올릴 수 있는 날입니다.` : '앞선 날부터 차례로 떠올릴 수 있습니다.') : '');
  if (no) return world.sys(p, no, 'warn');
  stopLife(world, p, ''); standUp(world, p); dismount(world, p, 'act'); releaseForm(world, p, 'move');
  p.parry = null; p.emo = null;
  const mem = { cid: p.charId, name: p.name, p, boons: {}, down: false, left: 0 };
  const run = { id: nextRunId(), grid: openGrid(), tg: true, n, mark: 0, state: 'wait', until: world.now + SG.load * 1000, at: world.now, pausedAt: 0, mons: new Set(), mem: [mem], boss: null };
  world.runs.set(run.id, run); world.runByChar.set(p.charId, run);
  p.run = run; p.mem = mem; p.ret = backPoint(p);
  world.teleport(p, p.x, p.z, p.r, run.grid);
  say(world, p, { s: 'in', n });
  world.savePlayer(p);
}

function finish(world, p, run, c) {
  const d = DAYS[run.n], s = p.tg, now = world.now, first = !dayDone(s, run.n), again = paidToday(s, now);
  run.state = 'over'; run.until = now + 120000;
  s.d |= 1 << run.n;
  if (run.n < 6) s.c[run.n] = c;
  let end = -1, fresh = false;
  if (run.n === 6) { end = endOf(s.c); fresh = !(s.e >> end & 1); s.e |= 1 << end; s.n = end; }
  // 처음 살아 낸 보상과 날마다 한 번의 보상
  const pay = { gold: 0, xp: 0, items: [] }, add = (o) => { pay.gold += o.gold; for (const [id, n] of o.items) { const x = pay.items.find((i) => i.id === id); if (x) x.n += n; else pay.items.push({ id, n }); } };
  if (first) add(d.first);
  if (!again) { const r = dayPay(p.lv); add(r); pay.xp = Math.round(xpShare(p.lv) * r.xp) || 0; s.day = dayKey(now); }
  const got = pay.items.length ? giveItems(world, p, pay.items, '산신당에서 가져온 것') : [];
  p.gold += pay.gold;
  world.send(p, { t: 'loot', items: got, gold: pay.gold, xp: pay.xp, quiet: 1 });
  world.sendGold(p); world.sendInv(p);
  if (pay.xp) addXp(world, p, pay.xp);
  questCredit(world, p, 'tg', d.id, 1); refreshCollect(world, p);
  countDeed(world, p, 'tg', 1); if (first) countDeed(world, p, 'tgday', daysDone(s)); if (fresh) { countDeed(world, p, 'tgend', endsSeen(s)); chron(world, p, 'tg', { a: end + 1 }); }
  say(world, p, { s: 'end', n: run.n, tg: s, c: run.n < 6 ? c : -1, end, fresh: fresh ? 1 : 0, first: first ? 1 : 0, pay: { gold: pay.gold, xp: pay.xp, items: got } });
  world.savePlayer(p);
}

// 범의 털빛: 본 끝에서 얻은 것 가운데 고른다. '' 은 본디 털빛
function wearSkin(world, p, k) {
  if (typeof k !== 'string' || k && !(Object.hasOwn(SKINS, k) && p.tg.e >> SKINS[k].end & 1) || p.tg.sk === k) return;
  p.tg.sk = k; say(world, p, { s: 'set', tg: p.tg });
  if (p.form === 'beom') world.sendNear(p, { t: 'form', id: p.id, f: 'beom', k: k || undefined, re: 1 });
}
// 마을에 전해질 옛이야기를 본 끝 가운데서 고른다
function keepEnd(world, p, n) { if (!isInt(n, 0, ENDS.length - 1) || !(p.tg.e >> n & 1) || p.tg.n === n) return; p.tg.n = n; say(world, p, { s: 'set', tg: p.tg }); }

export function leaveTg(world, p, why) {
  const run = p.run, over = run.state === 'over';
  detach(world, run); backHome(world, p);
  say(world, p, { s: 'out', why: over ? 'done' : why, n: run.n });
  world.savePlayer(p);
}
function detach(world, run) { const mem = run.mem[0]; if (mem) { world.runByChar.delete(mem.cid); mem.p = null; } run.mem = []; closeRun(world, run); }
export const tgLeaveWorld = (world, p) => detach(world, p.run);
export function updateTg(world, run, now) {
  const p = run.mem[0]?.p;
  if (!p) return closeRun(world, run);
  if (now >= run.until) leaveTg(world, p, 'time');
}

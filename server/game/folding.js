// 병풍 속 세상(shared/folding.js). 혼자만의 격자에 몸을 옮겨 두고, 그 사람의 화면이 알려 오는 차례와 시간만 확인한다(run.fold)
import { FOLD, PANELS, FOLD_GIFTS, sealCount, panelOpen, doneToday, dayReward } from '../../shared/folding.js';
import { dayKey } from '../../shared/daily.js';
import { xpToNext } from '../../shared/formulas.js';
import { nextRunId, openGrid, closeRun, backHome } from './trial.js';
import { cannotEnter } from './invite.js';
import { canAddAll } from './inventory.js';
import { giveItems, addXp } from './rewards.js';
import { questCredit, refreshCollect } from './quests.js';
import { countDeed } from './deeds.js';
import { chron } from './trace.js';
import { wearNew } from './items.js';
import { homeChanged } from './home.js';
import { releaseForm } from './form.js';
import { dismount } from './horse.js';
import { stopLife } from './life.js';
import { standUp } from './inn.js';
import { isInt } from './util.js';

const say = (world, p, o) => world.send(p, { t: 'fold', ...o });
export const sealsOf = (p) => sealCount(p.fold);

export function handleFold(world, p, msg) {
  const run = p.run?.fold ? p.run : null, now = world.now;
  if (msg.a === 'in') return enter(world, p, msg.n);
  if (!run) return;
  if (msg.a === 'go') { if (run.state === 'wait') { run.state = 'on'; run.at = now; run.until = now + FOLD.sec * 1000; say(world, p, { s: 'go' }); } }
  else if (msg.a === 'out') leaveFold(world, p, 'quit');
  else if (run.state !== 'on') return;
  else if (msg.a === 'mark') {      // 한 자리씩 차례로, 처음부터 걸릴 만큼 걸려서 와야 한다. 앞뒤 사이가 아니라 온 시간을 재므로 통신이 막혔다 한꺼번에 와도 된다
    const d = PANELS[run.n];
    if (msg.n !== run.mark + 1 || msg.n > d.gap.length || now - run.at < d.gap.slice(0, msg.n).reduce((a, b) => a + b, 0) * 1000 - 400) return;
    run.mark = msg.n;
  } else if (msg.a === 'end') { if (run.mark === PANELS[run.n].gap.length && isInt(msg.h, 0, 9999) && isInt(msg.f, 0, 7)) finish(world, p, run, msg.h, msg.f); }
}

function enter(world, p, n) {
  if (!isInt(n, 0, PANELS.length - 1) || p.run || world.now - p.lastTrialAt < 1200) return;
  p.lastTrialAt = world.now;
  const d = PANELS[n], no = cannotEnter(world, p, d.lv) || (p.carry ? '짐을 내려놓고 들어가세요.' : p.grid ? '지금은 들어갈 수 없습니다.' : Math.hypot(p.x - FOLD.x, p.z - FOLD.z) > FOLD.reach ? '병풍 앞으로 가까이 가세요.' : !panelOpen(d, p.lv, p.q) ? '아직 먹이 마르지 않은 그림입니다.' : world.runs.size >= 200 ? '지금은 붐빕니다. 잠시 뒤에 다시 와 주세요.' : '');
  if (no) return world.sys(p, no, 'warn');
  stopLife(world, p, ''); standUp(world, p); dismount(world, p, 'act'); releaseForm(world, p, 'move');
  p.parry = null; p.emo = null;
  const mem = { cid: p.charId, name: p.name, p, boons: {}, down: false, left: 0 };
  const run = { id: nextRunId(), grid: openGrid(), fold: true, n, mark: 0, state: 'wait', until: world.now + FOLD.load * 1000, at: world.now, pausedAt: 0, mons: new Set(), mem: [mem], boss: null };
  world.runs.set(run.id, run); world.runByChar.set(p.charId, run);
  p.run = run; p.mem = mem; p.ret = { x: p.x, z: p.z, r: p.r };
  world.teleport(p, p.x, p.z, p.r, run.grid);
  say(world, p, { s: 'in', n });
  world.savePlayer(p);
}

function finish(world, p, run, hurts, found) {
  const d = PANELS[run.n], f = p.fold, now = world.now, sec = Math.max(1, Math.round((now - run.at) / 100) / 10), was = f.s[run.n], first = !(was & 1);
  run.state = 'over'; run.until = now + 60000;
  const old = sealCount(f), day = dayKey(now), again = doneToday(f, run.n, now);
  f.f[run.n] |= found;
  f.s[run.n] |= 1 | (hurts <= d.safe ? 2 : 0) | (f.f[run.n] === 7 ? 4 : 0);
  const rec = !!f.b[run.n] && sec < f.b[run.n];
  if (!f.b[run.n] || sec < f.b[run.n]) f.b[run.n] = sec;
  // 처음 끝낸 보상과 날마다 한 번의 보상
  const pay = { gold: 0, xp: 0, items: [] }, add = (o) => { pay.gold += o.gold; for (const [id, n] of o.items) { const x = pay.items.find((i) => i.id === id); if (x) x.n += n; else pay.items.push({ id, n }); } };
  if (first) add(d.first);
  if (!again) { const r = dayReward(p.lv); add(r); pay.xp = Math.round(xpToNext(p.lv) * r.xp) || 0; if (f.day !== day) { f.day = day; f.t = 0; } f.t |= 1 << run.n; }
  if (pay.items.length && !canAddAll(p.inv, pay.items)) world.sys(p, '가방이 가득 차 몇 가지는 받지 못했습니다.', 'warn');
  const got = pay.items.length ? giveItems(world, p, pay.items) : [];
  p.gold += pay.gold;
  world.send(p, { t: 'loot', items: got, gold: pay.gold, xp: pay.xp, quiet: 1 });
  world.sendGold(p); world.sendInv(p);
  if (pay.xp) addXp(world, p, pay.xp);
  // 도장을 모으면 받는 선물
  const total = sealCount(f), gifts = [];
  while (f.g < FOLD_GIFTS.length && total >= FOLD_GIFTS[f.g].n) {
    const g = FOLD_GIFTS[f.g++]; gifts.push(g.n);
    if (g.id) { wearNew(world, p, g.id); world.send(p, { t: 'newDress', id: g.id }); }
    if (g.furn) { p.home.store[g.furn] = (p.home.store[g.furn] || 0) + 1; homeChanged(world, p); }
  }
  questCredit(world, p, 'fold', d.id, 1); refreshCollect(world, p);
  if (total !== old) { countDeed(world, p, 'seal', total); if (total >= 3) chron(world, p, 'seal', { a: total }); }
  countDeed(world, p, 'fold', 1);
  say(world, p, { s: 'end', why: 'done', n: run.n, sec, rec: rec ? 1 : 0, hurts, was, fold: f, gifts, first: first ? 1 : 0, pay: { gold: pay.gold, xp: pay.xp, items: got } });
  world.savePlayer(p);
}

export function leaveFold(world, p, why) {
  const run = p.run, over = run.state === 'over';
  detach(world, run); backHome(world, p);
  say(world, p, { s: 'out', why: over ? 'done' : why, n: run.n });
  world.savePlayer(p);
}
function detach(world, run) { const mem = run.mem[0]; if (mem) { world.runByChar.delete(mem.cid); mem.p = null; } run.mem = []; closeRun(world, run); }
// 접속이 끊기면 그림도 닫힌다. 다시 들어오면 병풍 앞에 선다
export const foldLeaveWorld = (world, p) => detach(world, p.run);
export function updateFold(world, run, now) {
  const p = run.mem[0]?.p;
  if (!p) return closeRun(world, run);
  if (now >= run.until) leaveFold(world, p, 'time');
}

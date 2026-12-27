// 우리 집: 대문으로 들어가면 같은 자리의 '그 사람 집'(따로 떨어진 공간)으로 옮겨 간다. 규칙과 자료는 shared/home.js, 자리는 shared/plot.js
//   world.homes: 캐릭터 id → 열려 있는 집 { id, name, grid, who: 안에 있는 사람들, own: 접속해 있는 주인 | null, snap: 주인이 없을 때 보는 자료 }
//   p.home 저장되는 내 집, p.room 지금 들어가 있는 집
//   가구·텃밭·말·쉬는 동료는 서버의 개체가 아니라 'home' 메시지로 한꺼번에 보내고 화면이 그린다
import { backPoint } from './form.js';
import {
  HOMES, HOME_MAX, FURN, FURN_IDS, STORE_MAX, CROPS, WATER, HELP, JOBS, JOB_HOURS, KEEPSAKE, NOTES, OPEN, COZY,
  cozyOf, cozyRank, placeWhy, snapTo, boxOf, grown, canWater, jobDone, jobYield, newHome,
} from '../../shared/home.js';
import { PLOT, GATE, toWorld, inPlot, plotDist } from '../../shared/plot.js';
import { MATES, MATE_IDS, bondRank } from '../../shared/mates.js';
import { wornLook } from '../../shared/matestory.js';
import { horseLook } from '../../shared/horses.js';
import { ITEMS } from '../../shared/items.js';
import { josa } from '../../shared/josa.js';
import { markCode } from '../../shared/gvil.js';
import { dayKey } from '../../shared/daily.js';
import { Refused } from '../db/together.js';
import { Grid } from './aoi.js';
import { addBuff } from './player.js';
import { sanitizeMates, bondHome, leaveTeam } from './mates.js';
import { sanitizeHorses, dismount } from './horse.js';
import { countItem, removeItem, canAddAll } from './inventory.js';
import { giveItems } from './rewards.js';
import { addLifeXp } from './life.js';
import { questCredit } from './quests.js';
import { countDeed } from './deeds.js';
import { WORKS, cleanWork } from '../../shared/clay.js';
import { later, tooFast } from './later.js';
import { isInt, isNum, clamp } from './util.js';

const GUESTS = 8;            // 한 집에 들어갈 수 있는 손님
const HOUR = 3600e3, MONEY = '엽전';
const spare = [];

// ---------------------------------------------------------------- 저장 자료
const has = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
export function sanitizeHome(raw) {
  const out = newHome();
  if (!raw || typeof raw !== 'object') return out;
  out.lv = clamp(raw.lv | 0, 0, HOME_MAX);
  if (!out.lv) return out;
  // 만들기는 STORE_MAX 에서 막지만 놓았던 것을 거두면 넘을 수 있다. 다시 들어올 때 넘친 것을 버리지 않는다
  const H = HOMES[out.lv], put = (k, n) => { out.store[k] = Math.min(STORE_MAX * 4, (out.store[k] || 0) + n); };
  if (raw.store && typeof raw.store === 'object') for (const k of FURN_IDS) if (raw.store[k] > 0) put(k, raw.store[k] | 0);
  if (Array.isArray(raw.items)) for (const it of raw.items) {
    if (!Array.isArray(it) || !has(FURN, it[0])) continue;
    const one = [it[0], snapTo(Number(it[1]) || 0), snapTo(Number(it[2]) || 0), (it[3] | 0) & 7];
    // 규칙이 바뀌어 놓을 수 없게 된 가구는 사라지지 않고 보관함으로 간다
    if (out.items.length < H.max && !placeWhy(out.items, one)) out.items.push(one); else put(one[0], 1);
  }
  for (let i = 0; i < H.beds; i++) {
    const b = raw.beds?.[i];
    out.beds.push(b && has(CROPS, b.k) && isNum(b.at) ? { k: b.k, at: b.at, cut: Math.max(0, Number(b.cut) || 0), w: clamp(b.w | 0, 0, WATER.max) } : null);
  }
  for (const id of MATE_IDS) {
    const j = raw.jobs?.[id];
    if (j && has(JOBS, j.k) && JOB_HOURS.includes(j.h) && isNum(j.at)) out.jobs[id] = { k: j.k, h: j.h, at: j.at };
    if (raw.done?.[id] > 0) out.done[id] = Math.min(1e6, raw.done[id] | 0);
  }
  for (let i = 0; i < WORKS; i++) out.pots[i] = cleanWork(raw.pots?.[i]);
  out.open = isInt(raw.open, 0, OPEN.length - 1) ? raw.open : 1;
  return out;
}
const sendMine = (world, p) => world.send(p, { t: 'home', s: 'my', h: p.home });

// ---------------------------------------------------------------- 열려 있는 집
// 집 안에 있는 사람에게 보이는 자료. 길동무는 주인이 집에 없으면 함께 나가 있다
function view(R) {
  const o = R.own, d = o ? { home: o.home, mates: o.mates, horses: o.horses, lv: o.lv } : R.snap, away = o && o.room !== R ? d.mates.on[0] : '';
  return {
    id: R.id, n: R.name, lv: d.lv, h: d.home, ge: o?.guild ? markCode(o.guild.vil.em) : undefined,
    ms: Object.entries(d.mates.own).filter(([id]) => id !== away && !d.home.jobs[id]).map(([id, m]) => [id, bondRank(m.xp), wornLook(id, m)]),
    hs: d.horses.list.filter((h) => !(o && o.ride === h)).map((h) => [horseLook(h), h.n]),
  };
}
const tell = (world, R, msg) => { const s = JSON.stringify(msg); for (const q of R.who) world.send(q, s); };
// 집에서 무언가 바뀌었다: 주인과 안에 있는 사람 모두에게
export function homeChanged(world, p, ev = null) {
  const R = world.homes.get(p.charId);
  if (!R || R.own !== p || !R.who.has(p)) sendMine(world, p);
  if (R) tell(world, R, { t: 'home', s: 'set', ...view(R), ev });
}

function enter(world, p, R) {
  const back = p.ret = backPoint(p);
  if (plotDist(p.x, p.z) < 6) { const [x, z] = toWorld(0, GATE.out); back.x = x; back.z = z; back.r = PLOT.rot; }     // 대문으로 들어왔으면 대문으로 나간다
  dismount(world, p);
  p.room = R; R.who.add(p);
  if (!R.grid) R.grid = spare.pop() || new Grid();
  const n = R.who.size - 1, [x, z] = toWorld(((n % 5) - 2) * (n ? 1.1 : 0), 13.2 - Math.floor(n / 5) * 1.2);
  world.teleport(p, x, z, PLOT.rot + Math.PI, R.grid);
  world.send(p, { t: 'home', s: 'in', ...view(R) });
  tell(world, R, { t: 'home', s: 'who', who: [...R.who].map((q) => q.name) });
  rest(world, p, R);
}
// 푹 쉼: 아늑한 집일수록 오래, 많이. 손님은 절반
function rest(world, p, R) {
  const home = R.own ? R.own.home : R.snap.home, c = COZY[cozyRank(cozyOf(home))], xp = R.id === p.charId ? c.xp : Math.round(c.xp * 50) / 100;
  const was = p.buffs.find((b) => b.id === 'rest');
  if (was && was.until - world.now > c.min * 30000 && was.xp >= xp) return;
  addBuff(world, p, { id: 'rest', name: '푹 쉼', xp: Math.max(xp, was?.xp || 0) }, c.min * 60);
  world.sys(p, `푹 쉬어서 몸이 가볍습니다. ${c.min}분 동안 경험치를 ${Math.round(Math.max(xp, was?.xp || 0) * 100)}% 더 얻습니다.`, 'good');
}
export function leaveHome(world, p, why = '') {
  const R = p.room, back = p.ret;
  if (!R) return;
  R.who.delete(p); p.room = null; p.ret = null;
  world.teleport(p, back.x, back.z, back.r, null);
  world.send(p, { t: 'home', s: 'out' });
  if (why) world.sys(p, why);
  settle(world, R);
  world.savePlayer(p);
}
// 빈 집을 치운다
function settle(world, R) {
  if (R.who.size) return tell(world, R, { t: 'home', s: 'who', who: [...R.who].map((q) => q.name) });
  world.homes.delete(R.id);
  if (R.grid) { world.projectiles = world.projectiles.filter((o) => o.grid !== R.grid); if (spare.length < 20) spare.push(R.grid); }
}

const cannot = (world, p) => (p.room ? '이미 집 안에 있습니다.' : p.run || p.grid ? '지금은 집에 갈 수 없습니다.' : p.dead ? '쓰러진 상태입니다.' : p.duel ? '결투 중에는 집에 갈 수 없습니다.'
  : p.carry ? '짐을 든 채로는 들어갈 수 없습니다.' : p.stunUntil > world.now || world.now - p.lastCombatAt < 5000 ? '싸움을 마친 뒤에 갈 수 있습니다.' : '');

function goHome(world, p, msg) {
  const no = cannot(world, p), cid = msg.id === undefined ? p.charId : msg.id;
  if (no) return world.sys(p, no, 'warn');
  if (cid === p.charId) {
    if (!p.home.lv) return world.sys(p, '아직 집이 없습니다. 범골 마을 북동쪽 집터의 목수에게 가 보세요.', 'warn');
    let R = world.homes.get(cid);
    if (!R) world.homes.set(cid, R = { id: cid, name: p.name, grid: null, who: new Set(), own: p, snap: null });
    return enter(world, p, R);
  }
  if (!Number.isSafeInteger(cid) || cid <= 0) return;
  const friend = p.fr?.list.some((f) => f.id === cid), guild = !!p.guild?.m?.has(cid);
  if (!friend && !guild) return world.sys(p, '친구나 같은 문파 사람의 집에만 갈 수 있습니다.', 'warn');
  if (tooFast(world, p, 'homeGo', 6, 10000)) return;
  later(world, p, '집 놀러 가기', async () => {
    let R = world.homes.get(cid);
    if (!R) {
      const o = world.byChar.get(cid), row = o ? null : await world.db.homeRow(cid);
      if (!o && !row) throw new Refused('gone');
      const d = row && JSON.parse(row.data);
      R = world.homes.get(cid) || { id: cid, name: o ? o.name : row.name, grid: null, who: new Set(), own: o || world.byChar.get(cid) || null, snap: row && { home: sanitizeHome(d.home), mates: sanitizeMates(d.mates), horses: sanitizeHorses(d.horses), lv: row.level } };
    }
    if (p.gone || cannot(world, p)) return;
    const home = R.own ? R.own.home : R.snap.home;
    if (!home.lv) throw new Refused('none');
    if (!(home.open === 2 || (home.open === 1 && friend))) throw new Refused('shut');
    if (R.who.size > GUESTS) throw new Refused('full');
    world.now = world.clock();
    world.homes.set(cid, R);
    enter(world, p, R);
    questCredit(world, p, 'visit', '', 1);
    if (R.own && R.own.room === R) world.sys(R.own, `${p.name}님이 놀러 왔습니다.`, 'good');
  }, { gone: '찾을 수 없는 사람입니다.', none: '아직 집이 없는 사람입니다.', shut: '문이 잠겨 있습니다.', full: '집이 손님으로 가득 찼습니다.' });
}

// ---------------------------------------------------------------- 드나들 때
export function homeInit(world) { world.homes = new Map(); }
export function homeJoin(world, p) {
  const R = world.homes.get(p.charId);
  if (R) { R.own = p; R.snap = null; homeChanged(world, p); }        // 손님이 먼저 와 있었다
  if (!p.home.lv) return;
  world.db?.homeHelps(p.charId).then((names) => {
    if (p.gone || !names.length) return;
    for (let i = 0; i < names.length; i++) helped(p.home);
    world.sys(p, `${names.slice(0, 3).join(', ')}님${names.length > 3 ? ` 등 ${names.length}명` : ''}이 텃밭을 돌봐 주고 갔습니다.`, 'good');
    homeChanged(world, p);
  }).catch((e) => world.fail('텃밭 도움 읽기', e));
}
export function homeLeave(world, p) {
  const mine = world.homes.get(p.charId);
  if (mine && mine.own === p) { mine.own = null; mine.snap = structuredClone({ home: p.home, mates: p.mates, horses: p.horses, lv: p.lv }); }
  const R = p.room;
  if (!R) return;
  R.who.delete(p); p.room = null;
  settle(world, R);
}
const helped = (home) => { for (const b of home.beds) if (b) b.cut += CROPS[b.k].h * HOUR * HELP.cut; };

// ---------------------------------------------------------------- 집을 얻고 키우기
export function giveHome(world, p) {
  if (p.home.lv) return;
  p.home.lv = 1;
  p.home.beds = new Array(HOMES[1].beds).fill(null);
  p.home.store = { soban: 1, cushion: 2, lamp: 1, flowers: 1 };
  sendMine(world, p);
  world.send(p, { t: 'home', s: 'new' });
}
function pay(world, p, gold, mats, times = 1) {
  if (p.gold < gold * times) { world.sys(p, `${MONEY}이 부족합니다.`, 'warn'); return false; }
  for (const [id, n] of Object.entries(mats)) if (countItem(p.inv, id) < n * times) { world.sys(p, `${josa(ITEMS[id].name, '이')} 부족합니다.`, 'warn'); return false; }
  p.gold -= gold * times;
  for (const [id, n] of Object.entries(mats)) removeItem(p.inv, id, n * times);
  world.sendGold(p); world.sendInv(p);
  return true;
}
function raise(world, p) {
  const H = HOMES[p.home.lv + 1];
  if (!p.home.lv || !H) return;
  if (p.lv < H.lv) return world.sys(p, `레벨 ${H.lv}부터 고쳐 지을 수 있습니다.`, 'warn');
  if (!pay(world, p, H.gold, H.mats)) return;
  p.home.lv++;
  while (p.home.beds.length < H.beds) p.home.beds.push(null);
  world.sys(p, `집을 고쳐 지었습니다. 이제 ${H.name}입니다!`, 'good');
  questCredit(world, p, 'homelv', p.home.lv, 1);
  countDeed(world, p, 'homeLv', p.home.lv);
  homeChanged(world, p, 'up');
  world.savePlayer(p);
}

// ---------------------------------------------------------------- 가구
function make(world, p, msg) {
  const f = has(FURN, msg.k) ? FURN[msg.k] : null, n = msg.n === undefined ? 1 : msg.n;
  if (!p.home.lv || !f?.mats || !isInt(n, 1, 10)) return;
  if (p.life.craft.lv < f.lv) return world.sys(p, `제작 레벨 ${f.lv}부터 만들 수 있습니다.`, 'warn');
  if ((p.home.store[f.id] || 0) + n > STORE_MAX) return world.sys(p, '보관함에 더 넣을 자리가 없습니다.', 'warn');
  if (!pay(world, p, f.gold, f.mats, n)) return;
  p.home.store[f.id] = (p.home.store[f.id] || 0) + n;
  addLifeXp(world, p, 'craft', (6 + f.c * 2) * n);
  questCredit(world, p, 'craft', 'furn', n);
  countDeed(world, p, 'craft', n);
  homeChanged(world, p);
  world.send(p, { t: 'home', s: 'made', k: f.id, n });
}
// 내 집 안에 있어야 만질 수 있다
const mine = (p) => p.room && p.room.id === p.charId && p.home.lv > 0;
const kinds = (h) => new Set(h.items.map((x) => x[0])).size;

// i 가 있으면 그 자리의 가구를 옮기고, 없으면 보관함에서 꺼내 놓는다
function put(world, p, msg) {
  const h = p.home, fail = (why) => { if (why) world.sys(p, why, 'warn'); homeChanged(world, p); };
  if (!mine(p) || !has(FURN, msg.k) || !isNum(msg.x) || !isNum(msg.z) || !isInt(msg.r, 0, 7)) return;
  const at = msg.i === undefined ? -1 : msg.i, one = [msg.k, snapTo(clamp(msg.x, -PLOT.hw, PLOT.hw)), snapTo(clamp(msg.z, -PLOT.hd, PLOT.hd)), msg.r];
  if (at !== -1 && !(isInt(at, 0, h.items.length - 1) && h.items[at][0] === msg.k)) return fail('');
  if (at === -1) {
    if (!h.store[msg.k]) return fail('');
    if (h.items.length >= HOMES[h.lv].max) return fail(`가구는 ${HOMES[h.lv].max}개까지 놓을 수 있습니다. 집을 고쳐 지으면 늘어납니다.`);
  }
  const why = placeWhy(h.items, one, at);
  if (why) return fail(why);
  if (at === -1) {
    h.items.push(one);
    if (!--h.store[msg.k]) delete h.store[msg.k];
    questCredit(world, p, 'place', msg.k, 1);
    countDeed(world, p, 'furn', kinds(h));
  } else h.items[at] = one;
  homeChanged(world, p, 'put');
}
function take(world, p, msg) {
  const h = p.home;
  if (!mine(p)) return;
  if (msg.i === 'all') { for (const [k] of h.items) h.store[k] = (h.store[k] || 0) + 1; h.items = []; return homeChanged(world, p); }
  if (!isInt(msg.i, 0, h.items.length - 1) || h.items[msg.i][0] !== msg.k) return homeChanged(world, p);
  h.items.splice(msg.i, 1);
  h.store[msg.k] = (h.store[msg.k] || 0) + 1;
  homeChanged(world, p, 'take');
}
// 집에 놓은 작업대 앞에 서 있는가(economy.js 의 제작)
export function atStation(p, station) {
  const R = p.room;
  if (!R) return false;
  const home = R.own ? R.own.home : R.snap.home;
  return home.items.some((it) => { if (FURN[it[0]].station !== station) return false; const b = boxOf(it), [x, z] = toWorld(b[0], b[1]); return Math.hypot(p.x - x, p.z - z) < 4.5; });
}

// ---------------------------------------------------------------- 텃밭. 내 집 안에서만 손댈 수 있다
const bedOf = (p, i) => (mine(p) && isInt(i, 0, p.home.beds.length - 1) ? p.home.beds[i] : undefined);
function sow(world, p, msg) {
  const c = has(CROPS, msg.k) ? CROPS[msg.k] : null, b = bedOf(p, msg.i);
  if (!c || b === undefined || b) return;
  if (p.life.gather.lv < c.lv) return world.sys(p, `채집 레벨 ${c.lv}부터 심을 수 있습니다.`, 'warn');
  if (p.gold < c.gold) return world.sys(p, `${MONEY}이 부족합니다.`, 'warn');
  p.gold -= c.gold; world.sendGold(p);
  p.home.beds[msg.i] = { k: msg.k, at: world.now, cut: 0, w: 0 };
  questCredit(world, p, 'sow', msg.k, 1);
  homeChanged(world, p, 'sow');
}
function water(world, p, msg) {
  const list = msg.i === 'all' ? p.home.beds.map((_, i) => i) : [msg.i];
  let n = 0;
  for (const i of list) {
    const b = bedOf(p, i);
    if (!b || !canWater(b, world.now)) continue;
    b.w++; b.cut += CROPS[b.k].h * HOUR * WATER.cut; n++;
  }
  if (n) homeChanged(world, p, 'water');
}
function reap(world, p, msg) {
  const list = msg.i === 'all' ? p.home.beds.map((_, i) => i) : [msg.i], got = {};
  let xp = 0, lucky = 0, full = false;
  for (const i of list) {
    const b = bedOf(p, i);
    if (!b || grown(b, world.now) < 1) continue;
    const c = CROPS[b.k], luck = b.w >= WATER.max && Math.random() < WATER.lucky, n = Math.round(c.n * (b.w >= WATER.max ? 1.5 : 1) * (luck ? 2 : 1));
    const next = { ...got, [c.item]: (got[c.item] || 0) + n }; if (c.more) next[c.more[0]] = (next[c.more[0]] || 0) + Math.round((c.more[1] * n) / c.n);
    if (!canAddAll(p.inv, Object.entries(next).map(([id, m]) => ({ id, n: m })))) { full = true; break; }
    Object.assign(got, next);
    if (luck) lucky++;
    xp += c.xp;
    p.home.beds[i] = null;
    questCredit(world, p, 'reap', b.k, 1); countDeed(world, p, 'reap', 1);
  }
  const items = Object.entries(got).map(([id, n]) => ({ id, n }));
  if (items.length) {
    world.send(p, { t: 'loot', items: giveItems(world, p, items), gold: 0, xp: 0 });
    world.sendInv(p);
    addLifeXp(world, p, 'gather', xp);
    if (lucky) world.sys(p, '알이 꽉 찬 것이 두 배로 달렸습니다!', 'good');
    homeChanged(world, p, 'reap');
  }
  if (full) world.sys(p, '가방이 가득 차서 다 거두지 못했습니다.', 'warn');
}

// ---------------------------------------------------------------- 동료에게 맡기는 일
function jobGo(world, p, msg) {
  const { m, k, h } = msg;
  if (!p.home.lv || !has(p.mates.own, m) || !has(JOBS, k) || !JOB_HOURS.includes(h) || p.home.jobs[m]) return;
  leaveTeam(world, p, m);
  p.home.jobs[m] = { k, h, at: world.now };
  world.sys(p, `${josa(MATES[m].name, '이')} ${JOBS[k].say}`, 'good');
  questCredit(world, p, 'job', k, 1);
  homeChanged(world, p);
  world.savePlayer(p);
}
// 돌아온 동료에게서 받기. 아직 일하는 중이면 일한 만큼만 받고 불러들인다
function jobEnd(world, p, msg) {
  const { m } = msg, j = has(p.home.jobs, m) ? p.home.jobs[m] : null;
  if (!j) return;
  const done = jobDone(j, world.now), part = done ? 1 : clamp((world.now - j.at) / (j.h * HOUR), 0, 1) * 0.8, J = JOBS[j.k], rank = bondRank(p.mates.own[m].xp);
  const y = jobYield(m, j, rank, p.life[J.life].lv, p.lv, Math.random, part), items = Object.entries(y.items).map(([id, n]) => ({ id, n }));
  if (!canAddAll(p.inv, items)) return world.sys(p, '가방이 가득 찼습니다. 비우고 다시 받으세요.', 'warn');
  delete p.home.jobs[m];
  const got = giveItems(world, p, items), hours = done ? j.h : j.h * part;
  p.gold += y.gold;
  world.sendGold(p); world.sendInv(p);
  addLifeXp(world, p, J.life, Math.round(hours * 14));
  bondHome(world, p, m, hours * 1.5);
  const was = p.home.done[m] || 0;
  p.home.done[m] = was + (done ? j.h : 0);
  let gift = '';
  const keep = 'k_' + m;
  if (was < KEEPSAKE && p.home.done[m] >= KEEPSAKE && FURN[keep]) { gift = keep; p.home.store[keep] = 1; }
  if (done) countDeed(world, p, 'job', 1);
  world.send(p, { t: 'home', s: 'job', m, k: j.k, h: j.h, items: got, gold: y.gold, early: done ? 0 : 1, gift });
  homeChanged(world, p);
  world.savePlayer(p);
}

// ---------------------------------------------------------------- 손님
function setOpen(world, p, msg) {
  if (!p.home.lv || !isInt(msg.v, 0, OPEN.length - 1) || msg.v === p.home.open) return;
  p.home.open = msg.v;
  const R = world.homes.get(p.charId);
  if (!msg.v && R) for (const q of [...R.who]) if (q !== p) leaveHome(world, q, '주인이 문을 잠갔습니다.');
  homeChanged(world, p);
}
const WHY = { done: '오늘은 이미 돌봐 주었습니다. 내일 다시 와 주세요.' };
// 텃밭 돌봐 주기(하루 한 번). 주인이 없으면 다음에 들어올 때 자라 있다
function help(world, p) {
  const R = p.room;
  if (!R || R.id === p.charId || tooFast(world, p, 'homeHelp', 5)) return;
  if (!(R.own ? R.own.home : R.snap.home).beds.some(Boolean)) return world.sys(p, '돌볼 작물이 없습니다.', 'warn');
  later(world, p, '텃밭 돕기', async () => {
    const own = R.own;       // 주인이 없으면 적어 두었다가 다음에 들어올 때 자라게 한다
    await world.db.homeVisit(R.id, p.charId, p.name, dayKey(world.now), { help: own ? 2 : 1 });
    if (own) { helped(own.home); homeChanged(world, own, 'water'); world.sys(own, `${p.name}님이 텃밭을 돌봐 주었습니다.`, 'good'); }
    else if (R.snap) { helped(R.snap.home); tell(world, R, { t: 'home', s: 'set', ...view(R), ev: 'water' }); }
    if (p.gone) return;
    p.gold += HELP.gold; world.sendGold(p);
    addLifeXp(world, p, 'gather', HELP.xp);
    world.send(p, { t: 'loot', items: [], gold: HELP.gold, xp: 0 });
    world.sys(p, '텃밭에 물을 주고 풀을 뽑았습니다. 마음이 뿌듯합니다.', 'good');
  }, WHY);
}
function note(world, p, msg) {
  const R = p.room;
  if (!R || R.id === p.charId || !isInt(msg.w, 0, NOTES.length - 1) || tooFast(world, p, 'homeNote', 5)) return;
  later(world, p, '방명록 쓰기', async () => {
    await world.db.homeVisit(R.id, p.charId, p.name, dayKey(world.now), { word: msg.w });
    if (R.own) world.sys(R.own, `${p.name}님이 방명록에 글을 남겼습니다.`, 'good');
    world.sys(p, '방명록에 글을 남겼습니다.', 'good');
  }, { done: '오늘은 이미 글을 남겼습니다.' });
}
function book(world, p) {
  if (!p.home.lv || tooFast(world, p, 'homeBook', 10)) return;
  later(world, p, '방명록 읽기', async () => { const list = await world.db.homeBook(p.charId, 40); if (!p.gone) world.send(p, { t: 'home', s: 'book', list }); });
}

const ACTS = {
  go: goHome, out: (world, p) => leaveHome(world, p), up: raise, make, put, take, sow, water, reap, job: jobGo, jobEnd, open: setOpen, help, note, book,
};
export function handleHome(world, p, msg) { if (has(ACTS, msg.a)) ACTS[msg.a](world, p, msg); }

// 이동 검사: 집 안에서는 담을 넘을 수 없다
export const roomOk = (x, z) => inPlot(x, z, -0.2);
export const homeName = (p) => (p.room.id === p.charId ? '우리 집' : `${p.room.name}의 집`);

// 도깨비 밤장(shared/nightmarket.js): 밤마다 장을 세우고 거두며, 씨름과 장단은 손놀림을 받아 처음부터 다시 셈해 확인한다
import { NM, SPOTS, STALLS, NM_GIFTS, CLUB, SHADE_TIER, isOpen, nightNo, spotOf, msToDawn, toWorld, goodsOf, taken, rankOpen, rollNm, fishTier, whimOf, purseGold, giftName } from '../../shared/nightmarket.js';
import { LIMIT, FOES, replay, cleanMoves } from '../../shared/nm/ssireum.js';
import { SONGS, songLen, judge } from '../../shared/nm/jangdan.js';
import { ST_SHADE, ST_LUMP } from '../../shared/protocol.js';
import { xpToNext } from '../../shared/formulas.js';
import { ITEMS } from '../../shared/items.js';
import { josa } from '../../shared/josa.js';
import { canAddAll } from './inventory.js';
import { giveItems, addXp } from './rewards.js';
import { questCredit } from './quests.js';
import { countDeed } from './deeds.js';
import { chron } from './trace.js';
import { wearNew } from './items.js';
import { homeChanged } from './home.js';
import { releaseForm } from './form.js';
import { dismount } from './horse.js';
import { stopLife } from './life.js';
import { isInt } from './util.js';

const say = (world, p, o) => world.send(p, { t: 'nm', ...o });
const tell = (world, p, text) => world.sys(p, text, 'warn');

// ---------------------------------------------------------------- 장이 서고 걷힌다
export const nightOf = (world) => nightNo(world.now, world.dayBase);
export const spotNow = (world) => SPOTS[spotOf(nightOf(world))];
export const marketMsg = (world) => { const day = world.dayTime(world.now); if (!isOpen(day)) return null; const n = nightOf(world); return { i: spotOf(n), n, left: msToDawn(day) }; };
export function updateNight(world, now) {
  const m = marketMsg(world), was = world.nm;
  if (m?.n !== was?.n || (m && m.i !== was.i)) { world.nm = m; world.sendAll(m ? { t: 'nm', s: 'open', ...m } : { t: 'nm', s: 'shut' }); }
  const s = world.nm && SPOTS[world.nm.i];
  for (const p of world.players.values()) {
    p.nmIn = !!s && !p.run && !p.grid && Math.hypot(p.x - s.x, p.z - s.z) < NM.r + 5;
    if (p.nmIn && p.nmSeen !== world.nm.n && !p.dead) { p.nmSeen = world.nm.n; questCredit(world, p, 'nm', 'see', 1); }
    const a = p.nm; if (!a.sh && !a.hy) continue;
    if (a.sh && now >= a.sh) { a.sh = 0; world.setSt(p, p.st & ~ST_SHADE); say(world, p, { s: 'back', nm: a }); world.sys(p, '맡겨 둔 그림자가 발밑으로 돌아왔습니다.', 'good'); }
    if (a.hy && now >= a.hy) { a.hy = 0; world.setSt(p, p.st & ~ST_LUMP); say(world, p, { s: 'pop', nm: a }); world.sys(p, '뺨에 붙었던 혹이 톡 떨어졌습니다.', 'good'); }
  }
}
// 저장된 그림자와 혹(접속할 때의 상태 비트)
export const nmBits = (nm, now) => (nm.sh > now ? ST_SHADE : 0) | (nm.hy > now ? ST_LUMP : 0);
export const keepAway = (world, x, z) => { const s = spotNow(world); return Math.hypot(s.x - x, s.z - z) < 60; };      // 돌발 사건은 장터 가까이에서 벌어지지 않는다

// ---------------------------------------------------------------- 손님
export function handleNm(world, p, msg) {
  if (msg.a === 'stop') { p.nmRun = null; return; }
  if (msg.a === 'done') return done(world, p, msg.m);
  const k = msg.k, s = world.nm && SPOTS[world.nm.i];
  if (!isInt(k, 0, STALLS.length - 1)) return;
  if (!s) return tell(world, p, '동이 터서 장이 걷혔습니다. 밤이 오면 다시 섭니다.');
  const [x, z] = toWorld(s, ...STALLS[k].at);
  if (p.run || p.grid || p.dead || p.nmRun || Math.hypot(p.x - x, p.z - z) > NM.reach + 1.5) return;
  if (p.lv < NM.lv) return tell(world, p, `레벨 ${NM.lv}부터 거래할 수 있습니다.`);
  if (p.carry) return tell(world, p, '짐을 내려놓고 오세요.');
  if (rollNm(p.nm, world.now)) say(world, p, { s: 'set', nm: p.nm });
  if (msg.a === 'play') play(world, p, s, k, msg.r); else if (msg.a === 'fish') weigh(world, p); else if (msg.a === 'shade') pawn(world, p); else if (msg.a === 'club') knock(world, p, msg.w); else if (msg.a === 'take') take(world, p, k, msg.g);
}

// 씨름과 장단
function play(world, p, s, k, r) {
  if (k > 1 || !isInt(r, 0, 2) || !rankOpen(p.nm, k, r)) return;
  stopLife(world, p, ''); dismount(world, p, 'act'); releaseForm(world, p, 'move'); p.parry = null; p.emo = null;
  const at = k ? [-6, 2.6, -Math.PI / 2] : [-0.95, 3.8, Math.PI / 2], [x, z] = toWorld(s, at[0], at[1]);
  world.teleport(p, x, z, s.r + at[2]);
  p.nmRun = { k, r, seed: Math.floor(Math.random() * 2 ** 31), at: world.now };
  say(world, p, { s: 'go', k, r, seed: p.nmRun.seed });
}
function done(world, p, m) {
  const run = p.nmRun, now = world.now; if (!run) return; p.nmRun = null;
  const nm = p.nm, { k, r, seed } = run, took = now - run.at;
  let ok = false, out = null;
  if (k === 0) {
    if (!cleanMoves(m, 600, 6, LIMIT + 2000)) return;
    const b = replay(seed, r, m); if (!b) return;
    ok = b.over === 1 && took >= b.t - 1500; out = { fine: b.fine, miss: b.miss, me: Math.max(0, b.me), sec: Math.round(b.t / 100) / 10 };
  } else {
    if (!cleanMoves(m, 1500, 1, songLen(SONGS[r]) + 2000)) return;
    const b = judge(r, seed, m); if (!b) return;
    const v = b.score(); ok = v >= SONGS[r].need && took >= b.notes.at(-1).t - 1500; out = { score: Math.round(v * 100), best: b.best, fine: b.fine, near: b.near, miss: b.miss, all: b.notes.length };
    if (ok) nm.s[r] = Math.max(nm.s[r], out.score);
  }
  const first = ok && !(nm.b[k] & (1 << r));
  if (ok) {
    nm.w[k] = Math.max(nm.w[k], r + 1); nm.b[k] |= 1 << r;
    questCredit(world, p, 'nm', STALLS[k].id, 1); countDeed(world, p, k ? 'nmbeat' : 'nmwin', 1);
    if (k === 0 && r === 2) { nm.k++; countDeed(world, p, 'nmkim', 1); chron(world, p, 'kim'); if (first || nm.k % 5 === 0) world.sendAll({ t: 'sys', text: `${p.name}님이 도깨비 장 씨름판에서 김서방을 메다꽂았습니다!`, kind: 'good' }); }
    if (k === 1 && r === 2) countDeed(world, p, 'nmhwi', 1);
  }
  say(world, p, { s: 'end', k, r, ok: ok ? 1 : 0, first: first ? 1 : 0, ...out, nm }); world.savePlayer(p);
}
// 오늘 낚은 가장 큰 물고기(life.js 가 낚을 때마다 부른다)
export function noteFish(world, p, id, cm) { rollNm(p.nm, world.now); const f = p.nm.f; if (!f || cm > f.cm) { p.nm.f = { id, cm }; say(world, p, { s: 'set', nm: p.nm }); } }
function weigh(world, p) {
  const nm = p.nm, f = nm.f; if (!f) return tell(world, p, '오늘 낚은 물고기가 없습니다. 아무 물가에서나 한 마리 낚아 오세요.');
  const tier = fishTier(f.cm); nm.w[2] = Math.max(nm.w[2], tier);
  if (tier) questCredit(world, p, 'nm', 'fish', 1);
  say(world, p, { s: 'end', k: 2, ok: tier ? 1 : 0, tier, f, nm });
}
function pawn(world, p) {
  const nm = p.nm; if (nm.sh > world.now) return tell(world, p, '이미 그림자를 맡겼습니다. 발밑을 보세요.');
  if (taken(nm, 3)) return tell(world, p, '오늘은 벌써 맡겼다 찾아갔습니다. 내일 다시 오세요.');
  nm.sh = world.now + NM.shadeMs; nm.w[3] = SHADE_TIER; world.setSt(p, p.st | ST_SHADE); questCredit(world, p, 'nm', 'shade', 1);
  say(world, p, { s: 'end', k: 3, ok: 1, tier: SHADE_TIER, nm }); world.savePlayer(p);
}
function knock(world, p, w) {
  const nm = p.nm; if (!isInt(w, 0, 2)) return; if (taken(nm, 4)) return tell(world, p, '방망이도 쉬어야 합니다. 내일 다시 오세요.');
  let d = whimOf(w, Math.random()), it = d.item?.(p.lv); if (it && !canAddAll(p.inv, [{ id: it[0], n: it[1] }])) { d = whimOf(0, 0); it = null; }      // 가방이 가득하면 엽전으로
  const gold = d.gold ? d.gold(p.lv) : 0, items = it ? giveItems(world, p, [{ id: it[0], n: it[1] }]) : [];
  p.gold += gold; if (d.lump) { nm.hy = world.now + msToDawn(world.dayTime(world.now)); world.setSt(p, p.st | ST_LUMP); }
  world.send(p, { t: 'loot', items, gold, xp: 0, quiet: 1 }); world.sendGold(p); world.sendInv(p);
  nm.t |= 1 << 4; questCredit(world, p, 'nm', 'club', 1);
  say(world, p, { s: 'whim', id: d.id, gold, items, ...trade(world, p) }); world.savePlayer(p);
}
// 이긴 단까지의 물건 하나를 고른다
function take(world, p, k, g) {
  const nm = p.nm; if (k > 3 || taken(nm, k)) return;
  const it = isInt(g, 0, 8) ? goodsOf(world.nm.n, k, p.lv, p.dress.own.includes(CLUB))[g] : null; if (!it || it.tier > nm.w[k]) return;
  const cos = ITEMS[it.id].type === 'costume';
  if (!cos && !canAddAll(p.inv, [{ id: it.id, n: it.n }])) return tell(world, p, '가방이 가득 찼습니다.');
  if (cos) { wearNew(world, p, it.id); world.send(p, { t: 'newDress', id: it.id }); } else { world.send(p, { t: 'loot', items: giveItems(world, p, [{ id: it.id, n: it.n }]), gold: 0, xp: 0, quiet: 1 }); world.sendInv(p); }
  nm.t |= 1 << k; say(world, p, { s: 'got', k, id: it.id, n: it.n, ...trade(world, p) }); world.savePlayer(p);
}
// 값을 한 번 치른 셈. 단골이 되면 선물이 있다
function trade(world, p) {
  const nm = p.nm, gifts = []; nm.n++;
  questCredit(world, p, 'nm', 'buy', 1); countDeed(world, p, 'nm', 1);
  const xp = Math.round(xpToNext(p.lv) * 0.012) || 0; if (xp) addXp(world, p, xp);
  while (nm.g < NM_GIFTS.length && nm.n >= NM_GIFTS[nm.g].n) {
    const g = NM_GIFTS[nm.g++]; gifts.push(g.n);
    if (g.id) { wearNew(world, p, g.id); world.send(p, { t: 'newDress', id: g.id }); } else { p.home.store[g.furn] = (p.home.store[g.furn] || 0) + 1; homeChanged(world, p); }
    world.sys(p, `단골 선물로 ${josa(giftName(g), '을')} 받았습니다!`, 'good');
  }
  return { nm, gifts, xp };
}
export function openPurse(world, p) { const g = purseGold(Math.random(), Math.random(), p.lv); p.gold += g; say(world, p, { s: 'purse', gold: g }); if (g) world.sendGold(p); }

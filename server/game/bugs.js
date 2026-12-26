// 풀벌레: 들판을 다니는 사람 둘레에 그 사람에게만 보이는 벌레가 나타난다(기물 b:종류). 뛰면 놀라 달아나고, 다가가 채를 들면 날개를 접는 틈에 휘두른다
import { BUGS, BUG_IDS, HUNTBUG, bugItem, bugScare, bugWindows, bugXp, rollBug, rollCm } from '../../shared/bugs.js';
import { hasPerk, lifeXp, toolOf, TOOL_TIERS } from '../../shared/lifeskill.js';
import { walkable, inTown, landNo, terrainHeight } from '../../shared/world.js';
import { insideSolid } from '../../shared/collision.js';
import { ITEMS } from '../../shared/items.js';
import { josa } from '../../shared/josa.js';
import { addItem, canAddAll } from './inventory.js';
import { addLifeXp, stopLife } from './life.js';
import { addXp } from './rewards.js';
import { createPawn, removePawn, setProp } from './pawns.js';
import { questCredit } from './quests.js';
import { countDeed } from './deeds.js';
import { chron } from './trace.js';
import { dismount } from './horse.js';
import { isInt, randRange } from './util.js';

// 물가에서도 마른 땅에만 앉는다(물속이나 물 건너 얕은 데 앉으면 다가갈 수 없다)
const okSpot = (x, z) => walkable(x, z) && terrainHeight(x, z) > 0.1 && !insideSolid(x, z, 0.6) && !inTown(x, z);
// 벌레가 나타날 만한 때인가: 들판에 혼자 서 있을 때만. 무대나 집 안, 결투 중, 말 위에서는 나오지 않는다
const outdoors = (p) => !p.dead && !p.grid && !p.run && !p.room && !p.duel && !p.form && p.lv >= 3 && !p.away && !inTown(p.x, p.z);

function spotRound(x, z, a, b) {
  for (let i = 0; i < 14; i++) { const t = Math.random() * Math.PI * 2, d = randRange(a, b), X = x + Math.sin(t) * d, Z = z + Math.cos(t) * d; if (okSpot(X, Z) && landNo(Z) === landNo(z)) return { x: X, z: Z }; }
  return null;
}
export function spawnBug(world, p, k = null, ring = HUNTBUG.ring) {
  k ||= rollBug(landNo(p.z), world.dayTime(), world.weather(p.x, p.z).k, (p.life.bug && hasPerk(p.life, 'bug', 2) ? 2 : 1) * (ring[0] < 6 ? HUNTBUG.honey.rare : 1));
  const at = k && spotRound(p.x, p.z, ring[0], ring[1]); if (!at) return null;
  const e = createPawn(world, { kind: 'o', type: 'b:' + k, ...at, r: randRange(-3, 3), rad: 0.3, name: BUGS[k].name, only: (q) => q === p, use: () => netUp(world, p, e), can: () => (p.net ? '이미 채를 들고 있습니다.' : !canAddAll(p.inv, [{ id: bugItem(k), n: 1 }]) ? '가방이 가득 찼습니다.' : null) });
  Object.assign(e, { bug: k, cm: rollCm(k), scare: 0, hops: 0, end: world.now + HUNTBUG.life * 1000, move: null });
  (p.bugs ||= []).push(e); return e;
}
export function clearBugs(world, p) { for (const e of p.bugs || []) removePawn(world, e); p.bugs = []; p.net = null; }
function leave(world, p, e) { p.bugs = p.bugs.filter((o) => o !== e); removePawn(world, e); }

// 놀라 달아난다. 세 번이면 아주 가 버린다
function hop(world, p, e, why) {
  if (p.net?.e === e) { p.net = null; world.send(p, { t: 'bug', s: 'miss', why: why || 'fly' }); }
  e.scare = 0; e.hops++;
  const to = e.hops >= HUNTBUG.hops ? null : spotRound(e.x, e.z, ...HUNTBUG.hop);
  if (!to) { setProp(world, e, 3, false); e.end = Math.min(e.end, world.now + 1500); if (!why) world.sys(p, `${josa(ITEMS[bugItem(e.bug)].name, '이')} 멀리 날아가 버렸습니다.`, 'warn'); return; }
  setProp(world, e, 2, false); e.move = { ...to, v: 7.5 };
}

// ---------------------------------------------------------------- 채 들기와 휘두르기
function netUp(world, p, e) {
  stopLife(world, p, ''); dismount(world, p, 'act');
  const tool = toolOf(p.inv, 'bug'), wins = bugWindows(e.bug, tool);
  p.net = { e, t0: world.now, wins, x: p.x, z: p.z, tool }; e.end = Math.max(e.end, world.now + 12000);
  world.send(p, { t: 'bug', s: 'net', id: e.id, k: e.bug, wins });
}
export function handleBug(world, p, msg) {
  const N = p.net; if (!N) return;
  if (msg.a === 'quit') { p.net = null; return; }
  if (msg.a !== 'swing' || !isInt(msg.k, 0, 60000)) return;
  const past = world.now - N.t0; if (msg.k > past + 80 || msg.k < past - 1500) return;
  const ok = N.wins.some(([a, b]) => msg.k >= a - 30 && msg.k <= b + HUNTBUG.lag / 2);
  if (!ok) return hop(world, p, N.e, 'early');
  caught(world, p, N);
}
function caught(world, p, N) {
  const { e, tool } = N, k = e.bug, id = bugItem(k), B = BUGS[k], more = Math.random() < (TOOL_TIERS[tool]?.more || 0) ? 1 : 0;
  p.net = null;
  if (addItem(p.inv, id, 1)) { world.sys(p, '가방이 가득 찼습니다.', 'warn'); return hop(world, p, e, 'full'); }
  const n = 1 + (more && !addItem(p.inv, id, 1) ? 1 : 0), book = p.life.bugs, old = book[k];
  book[k] = [(old?.[0] || 0) + 1, Math.max(old?.[1] || 0, e.cm)];
  leave(world, p, e);
  world.send(p, { t: 'bug', s: 'catch', k, n, cm: e.cm, rank: B.rank, first: old ? 0 : 1, rec: old && e.cm > old[1] ? 1 : 0 });
  const xp = lifeXp('bug', p.lv, [1, 2.5, 6][B.rank] * (old ? 1 : 2));
  world.send(p, { t: 'loot', items: [{ id, n }], gold: 0, xp }); world.sendInv(p); addXp(world, p, xp);
  addLifeXp(world, p, 'bug', bugXp(k) * (old ? 1 : 2)); world.sendLife(p);
  questCredit(world, p, 'bug', k, 1); countDeed(world, p, 'bug', 1);
  if (!old) countDeed(world, p, 'bugKinds', BUG_IDS.filter((o) => book[o]).length);
  if (B.rank === 2) { chron(world, p, 'bug', { a: id, b: e.cm }); if (!old) world.sendAll({ t: 'sys', text: `${p.name}님이 전설의 풀벌레 ${josa(B.name, '을')} 잡았습니다! (${e.cm}cm)`, kind: 'good' }); }
}

// 단물 바르기(items.js 가 부른다). 쓸 수 없으면 까닭을 돌려준다
export const honeyWhy = (p) => (!outdoors(p) ? '마을 밖 풀숲에서 바르세요.' : (p.bugs?.length || 0) > 3 ? '이미 벌레가 잔뜩 모였습니다.' : null);
export function spreadHoney(world, p) { let n = 0; for (let i = 0; i < HUNTBUG.honey.n; i++) if (spawnBug(world, p, null, [5, 10])) n++; world.sys(p, n ? '달콤한 냄새에 풀벌레가 모여듭니다.' : '둘레에 앉을 풀숲이 없습니다.', n ? 'good' : 'warn'); }

// 0.25초마다(말의 눈치 살피기와 같은 걸음 빠르기 p.pace 를 쓴다)
export function updateBugs(world, now, dt) {
  world.bugT = (world.bugT || 0) + dt; const step = world.bugT, slow = step >= 0.25; if (slow) world.bugT = 0;
  for (const p of world.players.values()) {
    const list = p.bugs;
    if (list?.length) for (const e of [...list]) if (e.move) { const M = e.move, dx = M.x - e.x, dz = M.z - e.z, d = Math.hypot(dx, dz), s = M.v * dt; if (d <= s) { e.move = null; world.moveEnt(e, M.x, M.z); setProp(world, e, 0, true); } else { e.r = Math.atan2(dx, dz); world.moveEnt(e, e.x + (dx / d) * s, e.z + (dz / d) * s); } }
    if (!slow) continue;
    if (!outdoors(p)) { if (list?.length) clearBugs(world, p); p.bugAt = 0; continue; }
    const N = p.net; if (N) { if (Math.hypot(p.x - N.x, p.z - N.z) > 1.6) hop(world, p, N.e, 'move'); else if (now - N.t0 > N.wins.at(-1)[1] + 900) hop(world, p, N.e, 'late'); }
    if (list?.length) for (const e of [...list]) {
      const d = Math.hypot(p.x - e.x, p.z - e.z);
      if (now > e.end || d > HUNTBUG.far) { if (p.net?.e !== e) leave(world, p, e); continue; }
      if (e.move || e.s === 3 || p.net?.e === e) continue;
      const add = bugScare(e.bug, p.stealthUntil > now ? 0 : p.pace || 0, d, hasPerk(p.life, 'bug', 1) ? 0.67 : 1), was = e.scare;
      e.scare = add ? e.scare + add * step : Math.max(0, e.scare - step * 0.5);
      if (e.scare >= 1) hop(world, p, e, ''); else if (was < 0.45 !== e.scare < 0.45) setProp(world, e, e.scare >= 0.45 ? 1 : 0);
    }
    if (!p.bugAt) p.bugAt = now + HUNTBUG.first * 1000;
    if (now >= p.bugAt) { p.bugAt = now + randRange(...HUNTBUG.every) * 1000 * (hasPerk(p.life, 'bug', 0) ? 0.7 : 1); if ((p.bugs?.length || 0) < HUNTBUG.max && now - p.lastCombatAt > 4000) spawnBug(world, p); }
  }
}
export function cleanBugBook(raw) {
  const out = {}; if (raw && typeof raw === 'object') for (const k of BUG_IDS) { const e = raw[k]; if (Array.isArray(e) && e[0] > 0) out[k] = [Math.min(1e6, e[0] | 0), Math.max(0, Math.min(99, Number(e[1]) || 0))]; }
  return out;
}

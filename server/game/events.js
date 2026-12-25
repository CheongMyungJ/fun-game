// 돌발 사건: 사람이 있는 사냥터 가까이에서 가끔 벌어진다
import { FIELD_EVENTS, EVENT } from '../../shared/fieldevents.js';
import { MONSTERS, ELITE_IDS, eliteDef, scaleDef } from '../../shared/monsters.js';
import { tierAt } from '../../shared/constants.js';
import { onRing } from '../../shared/ring.js';
import { inJine } from '../../shared/jine.js';
import { SPAWNS, ZONES, areaAt, walkable, inTown } from '../../shared/world.js';
import { insideSolid } from '../../shared/collision.js';
import { floorReward } from '../../shared/trial.js';
import { createMonster, removeMonster, spotNear, engage } from './monsters.js';
import { giveItems, addXp, rollDrop } from './rewards.js';
import { questCredit } from './quests.js';
import { countDeed } from './deeds.js';
import { bondAll } from './mates.js';
import { keepAway } from './nightmarket.js';
import { clamp, randInt, r2 } from './util.js';

const KINDS = Object.keys(FIELD_EVENTS);
let nextId = 1;

export const eventMsg = (ev) => ({ id: ev.id, k: ev.kind, x: r2(ev.x), z: r2(ev.z), lv: ev.lv, until: ev.until, v: Math.round(ev.v) });

// 그 자리의 사냥터에 사는 몬스터 종류
function localKinds(x, z) {
  const out = new Set();
  for (const sp of SPAWNS) if (!MONSTERS[sp.m].boss && Math.hypot(sp.x - x, sp.z - z) < sp.r + 45) out.add(sp.m);
  return [...out];
}

function findPlace(world) {
  const list = [...world.players.values()].filter((p) => !p.run && !p.dead && !inTown(p.x, p.z));
  while (list.length) {
    const p = list.splice(Math.floor(Math.random() * list.length), 1)[0];
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2, d = EVENT.dist[0] + Math.random() * (EVENT.dist[1] - EVENT.dist[0]);
      const x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d;
      if (!walkable(x, z) || insideSolid(x, z, 2) || inTown(x, z) || inTown(x + 14, z) || inTown(x - 14, z) || inTown(x, z + 14) || inTown(x, z - 14)) continue;
      if (keepAway(world, x, z) || onRing(x, z, 18) || inJine(x, z, 30)) continue;
      const area = areaAt(x, z), zone = area.kind === 'zone' ? ZONES.find((o) => o.id === area.id) : null;
      if (!zone || zone.calm || !localKinds(x, z).length) continue;
      if ([...world.fieldEvents.values()].some((e) => Math.hypot(e.x - x, e.z - z) < 120)) continue;
      return { x, z, lv: clamp(p.lv, zone.lv[0], zone.lv[1] + 1) };
    }
  }
  return null;
}

export function startEvent(world, kind, x, z, lv) {
  const now = world.now, def = FIELD_EVENTS[kind];
  const near = [...world.players.values()].filter((p) => !p.run && Math.hypot(p.x - x, p.z - z) < 90).length;
  const ev = { id: nextId++, kind, x, z, lv, until: now + def.sec * 1000, v: 0, sent: -1, n: Math.max(1, near), wave: 0, mons: new Set(), helpers: new Map(), kinds: localKinds(x, z), nextAt: 0, total: 0, killed: 0 };
  if (!ev.kinds.length) ev.kinds = ['boar'];
  world.fieldEvents.set(ev.id, ev);
  world.sendAll({ t: 'event', s: 'start', e: eventMsg(ev) });
  if (kind === 'raid') { ev.total = 3 * raidSize(ev) + 1; raidWave(world, ev); }
  if (kind === 'gold') {
    const m = createMonster(world, scaleDef(MONSTERS.goldimp, lv, { hp: 2.2 + 0.9 * (ev.n - 1) }), x, z, { ev });
    ev.mons.add(m);
  }
  return ev;
}

const raidSize = (ev) => Math.min(9, 4 + ev.n);
function call(world, ev, elite, dist) {
  const base = scaleDef(MONSTERS[ev.kinds[Math.floor(Math.random() * ev.kinds.length)]], ev.lv, { hp: 0.8 + 0.12 * ev.n });
  const def = { ...(elite ? eliteDef(base, ELITE_IDS[Math.floor(Math.random() * ELITE_IDS.length)]) : base), aggro: 24, leash: 60 };
  const a = Math.random() * Math.PI * 2;
  const [x, z] = spotNear(def, ev.x + Math.sin(a) * dist, ev.z + Math.cos(a) * dist, 4);
  const m = createMonster(world, def, x, z, { ev });
  m.awake = true;
  ev.mons.add(m);
  // 가까이 있는 사람에게 바로 달려든다
  let best = null, bd = 34;
  for (const p of world.players.values()) { const d = Math.hypot(p.x - x, p.z - z); if (!p.dead && !p.grid && d < bd) { bd = d; best = p; } }
  if (best) engage(world, m, best);
  return m;
}
function raidWave(world, ev) {
  ev.wave++;
  for (let i = 0; i < raidSize(ev); i++) call(world, ev, false, 8);
  if (ev.wave === 3) call(world, ev, true, 4);
}

function help(ev, p, v = 1) { ev.helpers.set(p.charId, (ev.helpers.get(p.charId) || 0) + v); }

// 사건 몬스터를 때렸을 때. 금도깨비는 맞을 때마다 엽전을 흘린다
export function eventHit(world, p, m, dmg) {
  help(m.ev, p, dmg / m.mhp);
  if (m.def.flee && Math.random() < 0.5) {
    const g = randInt(1, 2 + Math.floor(m.def.lv / 2));
    p.gold += g;
    world.sendGold(p);
  }
}

export function eventKill(world, m, killer) {
  const ev = m.ev;
  if (!world.fieldEvents.has(ev.id)) return;
  ev.mons.delete(m);
  ev.killed++;
  if (killer) help(ev, killer, 0.2);
  if (ev.kind === 'gold') return finish(world, ev, true);
  if (ev.kind === 'raid') {
    ev.v = Math.min(100, (ev.killed / ev.total) * 100);
    if (ev.mons.size) return;
    if (ev.wave >= 3) finish(world, ev, true); else raidWave(world, ev);
  }
}

function finish(world, ev, ok) {
  if (!world.fieldEvents.delete(ev.id)) return;
  for (const m of ev.mons) removeMonster(world, m);
  world.sendAll({ t: 'event', s: 'end', id: ev.id, ok: ok ? 1 : 0 });
  if (!ok) return;
  for (const p of world.players.values()) {
    if (!ev.helpers.has(p.charId) || p.grid || Math.hypot(p.x - ev.x, p.z - ev.z) > 110) continue;
    const r = floorReward(Math.max(1, Math.round((ev.lv - 2) / 1.15)), p.lv);
    const items = [{ id: 'essence', n: 3 + Math.floor(ev.lv / 4) }];
    if (Math.random() < 0.4) items.push(rollDrop(p, tierAt(ev.lv), 1));
    const got = giveItems(world, p, items);
    const gold = Math.round(r.gold * 2.5), xp = Math.round(r.xp * 2.2);
    p.gold += gold;
    world.send(p, { t: 'loot', items: got, gold, xp });
    world.sendGold(p);
    world.sendInv(p);
    addXp(world, p, xp);
    questCredit(world, p, 'event', ev.kind, 1);
    countDeed(world, p, 'event', 1);
    bondAll(world, p, 'event');
  }
}

// 1초마다
export function updateEvents(world, now) {
  for (const ev of [...world.fieldEvents.values()]) {
    if (ev.kind === 'seal') {
      const inside = [...world.players.values()].filter((p) => !p.grid && !p.dead && Math.hypot(p.x - ev.x, p.z - ev.z) <= EVENT.sealRad);
      ev.v = clamp(ev.v + (inside.length ? 1.5 + 0.6 * Math.min(3, inside.length - 1) : -0.8), 0, 100);
      for (const p of inside) help(ev, p, 0.02);
      if (inside.length && now >= ev.nextAt && ev.mons.size < 4 + 2 * ev.n) { ev.nextAt = now + 9000; for (let i = 0; i < 1 + Math.min(4, ev.n); i++) call(world, ev, ev.v > 60 && i === 0 && Math.random() < 0.4, 14); }
      if (ev.v >= 100) { finish(world, ev, true); continue; }
    }
    if (ev.kind === 'gold') { const m = [...ev.mons][0]; if (m) { ev.x = m.x; ev.z = m.z; ev.v = 100 * (1 - m.hp / m.mhp); } }
    if (now > ev.until) { finish(world, ev, false); continue; }
    const s = `${Math.round(ev.v)}|${Math.round(ev.x)}|${Math.round(ev.z)}`;
    if (s !== ev.sent) { ev.sent = s; world.sendAll({ t: 'event', s: 'prog', id: ev.id, v: Math.round(ev.v), x: r2(ev.x), z: r2(ev.z) }); }
  }
  if (world.quiet || now < world.nextEventAt) return;
  const max = 1 + Math.min(3, Math.floor(world.people / 20));
  if (!world.people || world.fieldEvents.size >= max) { world.nextEventAt = now + 15000; return; }
  const at = findPlace(world);
  if (!at) { world.nextEventAt = now + 15000; return; }
  world.nextEventAt = now + (EVENT.everySec + Math.random() * EVENT.jitterSec) * 1000 / max;
  startEvent(world, KINDS[Math.floor(Math.random() * KINDS.length)], at.x, at.z, at.lv);
}

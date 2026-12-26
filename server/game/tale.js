// 동료의 이야기: 마당을 열고(말을 고르면 들판의 일을 맡는다) 닫는다(보상과 정, 고른 말을 적어 둔다). 자료는 shared/matestory.js
import { MATES } from '../../shared/mates.js';
import { TALES, CHAPTER, nextTale, taleAt, taleDone, cleanTale } from '../../shared/matestory.js';
import { QUEST_BY_ID } from '../../shared/quests.js';
import { ITEMS } from '../../shared/items.js';
import { josa } from '../../shared/josa.js';
import { canAddAll } from './inventory.js';
import { questXp } from '../../shared/pace.js';
import { giveItems, addXp } from './rewards.js';
import { bond, dressMate, sendMates } from './mates.js';
import { MAX_ACTIVE } from './quests.js';
import { countDeed } from './deeds.js';

const NEAR = 16;
const own = (p, id) => (typeof id === 'string' && Object.hasOwn(p.mates.own, id) ? p.mates.own[id] : null);
// 그 동료가 곁에 서 있는가. 아니면 까닭을 알린다
function beside(world, p, id) {
  if (p.dead || p.gone) return false;
  if (p.run || p.grid || p.room) { world.sys(p, '이야기는 들판이나 마을에서 들을 수 있습니다.', 'warn'); return false; }
  const e = p.band.find((x) => x.mate === id);
  if (e && !e.dead && Math.hypot(e.x - p.x, e.z - p.z) < NEAR) return true;
  world.sys(p, `${josa(MATES[id].name, '이')} 곁에 있어야 합니다.`, 'warn');
  return false;
}
const going = (p, c) => ['a', 'b'].map((w) => c.id + w).find((q) => q in p.q.active);

export function handleTale(world, p, msg) {
  const m = own(p, msg.m); if (!m) return;
  const n = nextTale(msg.m, m, p.lv); if (!n) return;
  if (msg.a === 'start') start(world, p, msg, n); else if (msg.a === 'end') finish(world, p, msg, m, n.c);
}

function start(world, p, msg, { c, why }) {
  if (why || (msg.w !== 'a' && msg.w !== 'b') || going(p, c) || !beside(world, p, msg.m)) return;
  if (Object.keys(p.q.active).length >= MAX_ACTIVE) return world.sys(p, `의뢰는 한 번에 ${MAX_ACTIVE}개까지 받을 수 있습니다.`, 'warn');
  const q = QUEST_BY_ID[c.id + msg.w];
  p.q.active[q.id] = q.obj.map(() => 0);
  world.sendQuests(p);
  world.sys(p, `${MATES[msg.m].name}의 이야기: ${c.name}`, 'good');
}

function finish(world, p, msg, m, c) {
  const id = going(p, c), end = c.end ? msg.e : '-';
  if (!id || (c.end && end !== 'a' && end !== 'b')) return;
  const q = QUEST_BY_ID[id], prog = p.q.active[id];
  if (q.obj.some((o, i) => (prog[i] || 0) < o.n)) return world.sys(p, '아직 할 일이 남았습니다.', 'warn');
  if (!beside(world, p, msg.m)) return;
  const items = c.reward.items.map(([k, n]) => (ITEMS[k].type === 'equip' ? { id: k, n, r: 1 } : { id: k, n }));
  if (!canAddAll(p.inv, items)) return world.sys(p, '가방이 가득 차서 보상을 받을 수 없습니다.', 'warn');
  delete p.q.active[id];
  m.tale = cleanTale((m.tale || '') + id.at(-1) + end);
  const got = giveItems(world, p, items), xp = questXp(c.reward.xp, q.lv);
  p.gold += c.reward.gold;
  world.send(p, { t: 'loot', items: got, gold: c.reward.gold, xp });
  world.sendGold(p); world.sendQuests(p); world.sendInv(p);
  addXp(world, p, xp);
  bond(world, p, msg.m, c.bond); sendMates(world, p);
  if (taleDone(m)) { m.w = 3; sendMates(world, p); dressMate(world, p, msg.m); }
  world.send(p, { t: 'taleEnd', m: msg.m, c: c.id, full: taleDone(m) ? 1 : undefined });
  const all = Object.values(p.mates.own);
  countDeed(world, p, 'tale', all.reduce((n, x) => n + taleAt(x), 0));
  world.savePlayer(p);
}

// 저장된 이야기와 맞지 않는 들판의 일은 치운다(이미 마친 마당이거나 아직 열리지 않은 마당)
export function pruneTales(q, mates) {
  for (const id of Object.keys(q.active)) {
    const c = CHAPTER[QUEST_BY_ID[id]?.tale]; if (!c) continue;
    if (!mates.own[c.mate] || taleAt(mates.own[c.mate]) !== c.i) delete q.active[id];
  }
  return q;
}
// 시험용 명령: 그 동료의 이야기를 n 번째 마당 앞까지 넘긴다
export function setTale(world, p, id, s) { const m = own(p, id); if (!m) return; m.tale = cleanTale(s); if (taleDone(m)) m.w = 3; pruneTales(p.q, p.mates); sendMates(world, p); world.sendQuests(p); dressMate(world, p, id); }
export const TALE_MAX = Object.values(TALES).reduce((n, t) => n + t.ch.length, 0);

// 마을 납품과 단골, 진상(orders.js 의 규칙). 날이 바뀌면 새 부탁이 붙는다
import { ORDER, FRIEND, TRIBUTE, makeOrders, orderPay, orderTowns, skillOf, friendRank, tributeOf, tributeSum, tributeOk, tributeGift } from '../../shared/orders.js';
import { lifeXp } from '../../shared/lifeskill.js';
import { dayKey } from '../../shared/day.js';
import { ITEMS } from '../../shared/items.js';
import { TOWN_BY_ID } from '../../shared/world.js';
import { countItem, removeItem, canAddAll } from './inventory.js';
import { addLifeXp } from './life.js';
import { addXp, giveItems } from './rewards.js';
import { nearNpc, questCredit } from './quests.js';
import { countDeed } from './deeds.js';
import { isInt } from './util.js';

const has = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
// 오늘 것이 없으면 새로 붙인다. 레벨이 올라 새 마을이 열려도 그 마을 것이 붙는다
export function rollOrders(p, now) {
  const O = p.life.ord, day = dayKey(now); let fresh = false;
  if (O.d !== day) { O.d = day; O.o = {}; O.tr = 0; O.sent = O.sent | 0; fresh = true; }
  for (const t of orderTowns(p.lv)) if (!O.o[t.id]) { O.o[t.id] = makeOrders(day, t.id, p.life, p.charId, { lv: p.lv, home: p.home?.lv > 0 }); fresh = true; }
  return fresh;
}
const ACTS = {
  see(world, p) { if (rollOrders(p, world.now)) world.sendLife(p); },
  give(world, p, m, npc) {
    if (rollOrders(p, world.now)) world.sendLife(p);
    const O = p.life.ord, L = O.o[npc.town], o = isInt(m.i, 0, ORDER.per - 1) && L?.[m.i]; if (!o || o[2] || o[0] !== m.id) return;
    if (countItem(p.inv, o[0]) < o[1]) return world.sys(p, '물건이 부족합니다.', 'warn');
    removeItem(p.inv, o[0], o[1]); o[2] = 1; O.sent++;
    const all = L.every((x) => x[2]), pay = orderPay(o[0], o[1]), was = friendRank(O.pt[npc.town] || 0), xp = lifeXp('order', p.lv, all ? 1.6 : 1), gold = Math.round(pay.gold * (all ? ORDER.all : 1)), pt = pay.pt + (all ? 8 : 0);
    O.pt[npc.town] = (O.pt[npc.town] || 0) + pt; p.gold += gold; world.sendGold(p); world.sendInv(p);
    world.send(p, { t: 'loot', items: [], gold, xp }); addXp(world, p, xp); addLifeXp(world, p, skillOf(o[0]), pay.xp); world.sendLife(p);
    const r = friendRank(O.pt[npc.town]); world.send(p, { t: 'order', s: 'give', town: npc.town, i: m.i, gold, pt, all: all ? 1 : 0, up: r > was ? r : 0 });
    questCredit(world, p, 'order', npc.town, 1); countDeed(world, p, 'order', 1); if (r > was) countDeed(world, p, 'friend', r);
    if (r > was) world.sys(p, `${TOWN_BY_ID[npc.town].name} 사람들이 이제 「${FRIEND[r].name}」으로 맞아 줍니다.`, 'good');
    world.savePlayer(p);
  },
  // 단골이 된 선물
  gift(world, p, m, npc) {
    const O = p.life.ord, got = O.g[npc.town] || 0, r = friendRank(O.pt[npc.town] || 0); if (got >= r) return;
    const items = FRIEND[got + 1].gift.map(([id, n]) => (ITEMS[id].type === 'costume' && (p.dress.own.includes(id) || countItem(p.inv, id)) ? { id: 'geumjul', n: 3 } : { id, n })); if (!canAddAll(p.inv, items)) return world.sys(p, '가방이 가득 찼습니다.', 'warn');
    O.g[npc.town] = got + 1; world.send(p, { t: 'loot', items: giveItems(world, p, items), gold: 0, xp: 0 }); world.sendInv(p); world.sendLife(p); world.savePlayer(p);
  },
  // 진상: 궤에 담을 물건 [[id, 수]…]
  tribute(world, p, m) {
    if (rollOrders(p, world.now)) world.sendLife(p);
    const O = p.life.ord, l = m.l; if (p.lv < TRIBUTE.lv || O.tr >= TRIBUTE.day || !Array.isArray(l) || !l.length || l.length > 12) return;
    if (!l.every((x) => Array.isArray(x) && has(ITEMS, x[0]) && tributeOf(x[0]) && isInt(x[1], 1, 99)) || new Set(l.map((x) => x[0])).size !== l.length || !tributeOk(l)) return;
    if (tributeSum(l) - Math.min(...l.map((x) => tributeOf(x[0]))) >= TRIBUTE.full * 2) return world.sys(p, '너무 많이 담았습니다. 궤는 100점이면 찹니다.', 'warn');      // 잘못 눌러 귀한 것을 쏟아붓지 않게
    if (l.some(([id, n]) => countItem(p.inv, id) < n)) return world.sys(p, '물건이 부족합니다.', 'warn');
    const g = tributeGift(p.lv), items = g.items.map(([id, n]) => ({ id, n })); if (!canAddAll(p.inv, items)) return world.sys(p, '가방이 가득 찼습니다.', 'warn');
    for (const [id, n] of l) removeItem(p.inv, id, n); O.tr++; p.gold += g.gold; const xp = lifeXp('tribute', p.lv);
    const got = giveItems(world, p, items); world.sendInv(p); world.sendGold(p); world.sendLife(p); world.send(p, { t: 'loot', items: got, gold: g.gold, xp }); addXp(world, p, xp);
    world.send(p, { t: 'order', s: 'tribute', items: got, gold: g.gold }); questCredit(world, p, 'tribute', '', 1); countDeed(world, p, 'tribute', 1); world.savePlayer(p);
  },
};
export function handleOrder(world, p, m) { const npc = nearNpc(world, p, m.npc); if (npc?.town && npc.roles.includes('order') && has(ACTS, m.a)) ACTS[m.a](world, p, m, npc); }

// 경제: 상점, 무역 시세, 제작/요리, 강화
import { ITEMS, SHOPS, TRADE, TRADE_GOODS, RECIPE_BY_ID, hasTag } from '../../shared/items.js';
import { dressable } from '../../shared/looks.js';
import { TOWNS } from '../../shared/world.js';
import { sellValue, tradeBuyPrice, tradeSellPrice, demandFactor, enhanceInfo, passInfo, MAX_ENHANCE } from '../../shared/formulas.js';
import { EQUIP_SLOTS, LIFE_NAMES } from '../../shared/constants.js';
import { nearNpc, questCredit } from './quests.js';
import { addItem, removeItem, countItem, cloneInv, removeFromSlot, canAddAll } from './inventory.js';
import { addLifeXp } from './life.js';
import { recalc } from './player.js';
import { salvageYield, rerollCost, rerollLine, optionText, wakeOptions, uniquesFor, STAR_WAKE, canStarWake, ESSENCE } from '../../shared/gear.js';
import { countDeed } from './deeds.js';
import { chron } from './trace.js';
import { legend } from './rewards.js';
import { atStation } from './home.js';
import { isInt } from './util.js';

const SELL_ROLES = ['shop', 'forge', 'cook', 'fish', 'trade'];
const MONEY = '엽전';
const itemOf = (id) => (typeof id === 'string' && Object.hasOwn(ITEMS, id) ? ITEMS[id] : null);

// 꾸미기 장비는 하나만 있으면 된다: 이미 있거나 다른 직업의 것이면 헛돈을 쓰지 않게 막는다
function costumeBlock(p, def) {
  if (def.type !== 'costume') return null;
  if (!dressable(def.id, p.classId)) return '다른 직업의 꾸미기 장비입니다.';
  if (p.dress.own.includes(def.id)) return '이미 옷장에 있습니다.';
  return countItem(p.inv, def.id) ? '이미 가방에 있습니다.' : null;
}

// ---------------------------------------------------------------- 상점
export function handleBuy(world, p, msg) {
  const npc = nearNpc(world, p, msg.npc);
  if (!npc) return;
  const def = itemOf(msg.item);
  if (!def || !def.buy || !npc.shop || !SHOPS[npc.shop]?.includes(def.id)) return;
  if (!isInt(msg.n, 1, def.type === 'costume' ? 1 : 99)) return;
  const block = costumeBlock(p, def);
  if (block) return world.sys(p, block, 'warn');
  const cost = def.buy * msg.n;
  if (p.gold < cost) return world.sys(p, `${MONEY}이 부족합니다.`, 'warn');
  if (!canAddAll(p.inv, [{ id: def.id, n: msg.n }])) return world.sys(p, '가방이 가득 찼습니다.', 'warn');
  addItem(p.inv, def.id, msg.n);
  p.gold -= cost;
  world.sendGold(p);
  world.sendInv(p);
}

export function handleSell(world, p, msg) {
  const npc = nearNpc(world, p, msg.npc);
  if (!npc || !npc.roles.some((r) => SELL_ROLES.includes(r))) return;
  if (!isInt(msg.slot, 0, p.inv.length - 1)) return;
  const it = p.inv[msg.slot];
  if (!it) return;
  const have = it.n ?? 1;
  const n = msg.n === undefined ? have : msg.n;
  if (!isInt(n, 1, have)) return;
  const def = ITEMS[it.id];
  if (def.relic) return world.sys(p, '전설 보물은 팔 수 없습니다.', 'warn');
  let unit = sellValue(it);
  if (def.type === 'fish' && npc.roles.includes('fish')) unit = Math.round(unit * 1.2);
  removeFromSlot(p.inv, msg.slot, n);
  p.gold += unit * n;
  world.sendGold(p);
  world.sendInv(p);
}

// ---------------------------------------------------------------- 무역
export function createMarket(now) {
  const m = { stock: {}, restockAt: {}, sold: {}, decayAt: now + TRADE.demandRecoverSec * 1000 };
  for (const g of TRADE_GOODS) { m.stock[g] = TRADE.stockMax; m.restockAt[g] = now + TRADE.restockSec * 1000; }
  for (const t of TOWNS) {
    m.sold[t.id] = {};
    for (const g of TRADE_GOODS) m.sold[t.id][g] = 0;
  }
  return m;
}

// 저장해 둔 시세 되살리기(서버를 다시 켤 때)
export function restoreMarket(m, saved) {
  if (!saved || typeof saved !== 'object') return;
  for (const g of TRADE_GOODS) {
    const st = saved.stock?.[g];
    if (Number.isInteger(st)) m.stock[g] = Math.max(0, Math.min(TRADE.stockMax, st));
    for (const t of TOWNS) { const v = saved.sold?.[t.id]?.[g]; if (Number.isInteger(v)) m.sold[t.id][g] = Math.max(0, Math.min(10000, v)); }
  }
}

export function updateMarket(m, now) {
  for (const g of TRADE_GOODS) {
    if (now < m.restockAt[g]) continue;
    m.restockAt[g] = now + TRADE.restockSec * 1000;
    if (m.stock[g] < TRADE.stockMax) m.stock[g]++;
  }
  if (now >= m.decayAt) {
    m.decayAt = now + TRADE.demandRecoverSec * 1000;
    for (const t of TOWNS) for (const g of TRADE_GOODS) if (m.sold[t.id][g] > 0) m.sold[t.id][g]--;
  }
}

function marketMsg(world, p, town) {
  const m = world.market, lv = p.life.trade.lv;
  return {
    t: 'market', town,
    goods: TRADE_GOODS.map((id) => {
      const here = ITEMS[id].origin === town;
      return { id, buy: here ? tradeBuyPrice(id) : null, sell: tradeSellPrice(id, town, demandFactor(m.sold[town][id]), lv), stock: here ? m.stock[id] : null, sold: here ? 0 : m.sold[town][id] };
    }),
  };
}

function traderNpc(world, p, npcId) {
  const npc = nearNpc(world, p, npcId);
  return npc && npc.town && npc.roles.includes('trade') ? npc : null;
}

export function handleTradeInfo(world, p, msg) {
  const npc = traderNpc(world, p, msg.npc);
  if (npc) world.send(p, marketMsg(world, p, npc.town));
}

export function handleTradeBuy(world, p, msg) {
  const npc = traderNpc(world, p, msg.npc);
  if (!npc) return;
  const def = itemOf(msg.item);
  if (!def || def.type !== 'trade' || def.origin !== npc.town) return;
  if (!isInt(msg.n, 1, 99)) return;
  const m = world.market;
  if (m.stock[def.id] < msg.n) { world.sys(p, '재고가 부족합니다.', 'warn'); return world.send(p, marketMsg(world, p, npc.town)); }
  const cost = tradeBuyPrice(def.id) * msg.n;
  if (p.gold < cost) return world.sys(p, `${MONEY}이 부족합니다.`, 'warn');
  if (!canAddAll(p.inv, [{ id: def.id, n: msg.n }])) return world.sys(p, '가방이 가득 찼습니다.', 'warn');
  addItem(p.inv, def.id, msg.n);
  m.stock[def.id] -= msg.n;
  p.gold -= cost;
  world.sendGold(p);
  world.sendInv(p);
  world.send(p, marketMsg(world, p, npc.town));
}

export function handleTradeSell(world, p, msg) {
  const npc = traderNpc(world, p, msg.npc);
  if (!npc || !isInt(msg.slot, 0, p.inv.length - 1)) return;
  const it = p.inv[msg.slot];
  const def = it && ITEMS[it.id];
  if (!def || def.type !== 'trade') return;
  const n = msg.n === undefined ? it.n : msg.n;
  if (!isInt(n, 1, it.n)) return;
  const m = world.market, town = npc.town, lv = p.life.trade.lv;
  const away = def.origin !== town;
  let total = 0;
  for (let i = 0; i < n; i++) total += tradeSellPrice(def.id, town, demandFactor(m.sold[town][def.id] + (away ? i : 0)), lv);
  removeFromSlot(p.inv, msg.slot, n);
  p.gold += total;
  world.sendGold(p);
  world.sendInv(p);
  if (away) {
    m.sold[town][def.id] += n;
    const profit = total - tradeBuyPrice(def.id) * n;
    addLifeXp(world, p, 'trade', Math.max(5, Math.round(profit / 10)));
    questCredit(world, p, 'tradeSell', def.id, n);
    countDeed(world, p, 'tradeSell', n);
  }
  world.send(p, marketMsg(world, p, town));
}

// ---------------------------------------------------------------- 제작/요리
// 태그 재료는 값싼 것부터 쓴다
function removeByTag(inv, tag, n) {
  const slots = [];
  for (let i = 0; i < inv.length; i++) if (inv[i] && hasTag(inv[i].id, tag)) slots.push(i);
  slots.sort((a, b) => ITEMS[inv[a].id].value - ITEMS[inv[b].id].value);
  for (const i of slots) {
    if (n <= 0) break;
    n -= removeFromSlot(inv, i, n);
  }
  return n <= 0;
}

export function handleCraft(world, p, msg) {
  const rec = typeof msg.recipe === 'string' && Object.hasOwn(RECIPE_BY_ID, msg.recipe) ? RECIPE_BY_ID[msg.recipe] : null;
  if (!rec) return;
  if (msg.npc === 'home') { if (!atStation(p, rec.station)) return world.sys(p, '작업대에 더 가까이 가세요.', 'warn'); } else {
    const npc = nearNpc(world, p, msg.npc);
    if (!npc || !npc.roles.includes(rec.station)) return;
  }
  const n = msg.n === undefined ? 1 : msg.n;
  if (!isInt(n, 1, 20)) return;
  if (p.life[rec.life].lv < rec.lv) return world.sys(p, `${LIFE_NAMES[rec.life]} Lv.${rec.lv} 필요`, 'warn');
  const block = costumeBlock(p, ITEMS[rec.out.id]) || (ITEMS[rec.out.id].type === 'costume' && n > 1 ? '하나만 지을 수 있습니다.' : null);
  if (block) return world.sys(p, block, 'warn');
  const inv = cloneInv(p.inv);
  for (const ing of rec.in) {
    const ok = ing.id ? removeItem(inv, ing.id, ing.n * n) : removeByTag(inv, ing.tag, ing.n * n);
    if (!ok) return world.sys(p, '재료가 부족합니다.', 'warn');
  }
  const outDef = ITEMS[rec.out.id];
  const count = outDef.type === 'equip' ? n : rec.out.n * n;
  if (addItem(inv, rec.out.id, count, { r: rec.out.r || 0, e: 0 }) > 0) return world.sys(p, '가방이 가득 찼습니다.', 'warn');
  p.inv = inv;
  world.send(p, { t: 'craftOk', recipe: rec.id, n, item: rec.out.id });
  world.sendInv(p);
  addLifeXp(world, p, rec.life, rec.xp * n);
  questCredit(world, p, 'craft', rec.out.id, count);
  countDeed(world, p, 'craft', n);
}

// ---------------------------------------------------------------- 강화
const STAR = 'star_iron';
// 찬 것(eq)이나 가방(inv)의 장비 한 점
function gearAt(p, where, slot) {
  const it = where === 'inv' && isInt(slot, 0, p.inv.length - 1) ? p.inv[slot] : where === 'eq' && EQUIP_SLOTS.includes(slot) ? p.eq[slot] : null;
  return it && ITEMS[it.id]?.type === 'equip' ? it : null;
}
export function handleEnhance(world, p, msg) {
  const npc = nearNpc(world, p, msg.npc);
  if (!npc || !npc.roles.includes('forge')) return;
  const inst = gearAt(p, msg.where, msg.slot);
  if (!inst) return;
  const info = enhanceInfo(inst);
  if (!info) return world.sys(p, '더 이상 강화할 수 없습니다.', 'warn');
  if (countItem(p.inv, info.stone) < 1) return world.sys(p, `${ITEMS[info.stone].name}이 필요합니다.`, 'warn');
  if (info.star && countItem(p.inv, STAR) < info.star) return world.sys(p, `+${MAX_ENHANCE} 너머로는 별쇠가 ${info.star}개 있어야 합니다.`, 'warn');
  if (p.gold < info.gold) return world.sys(p, `${MONEY}이 부족합니다.`, 'warn');
  removeItem(p.inv, info.stone, 1); if (info.star) removeItem(p.inv, STAR, info.star);
  p.gold -= info.gold;
  const ok = Math.random() < info.chance;
  if (ok) { inst.e = (inst.e || 0) + 1; delete inst.f; } else inst.f = (inst.f || 0) + 1;
  world.send(p, { t: 'enh', ok, e: inst.e || 0, where: msg.where, slot: msg.slot });
  world.sendGold(p);
  world.sendInv(p);
  if (msg.where === 'eq') {
    world.sendEq(p);
    if (ok) { recalc(p); world.sendStats(p); world.sendHp(p); }
  }
  if (ok) { questCredit(world, p, 'enhance', inst.id, 1); countDeed(world, p, 'enh', inst.e); if (inst.e >= 9) chron(world, p, 'up', { a: ITEMS[inst.id].name, b: inst.e }); }
}

// ---------------------------------------------------------------- 강화 물려주기: 옛 장비의 강화를 같은 부위의 새 장비로
export function handlePass(world, p, msg) {
  const npc = nearNpc(world, p, msg.npc);
  if (!npc || !npc.roles.includes('forge') || !Array.isArray(msg.from) || !Array.isArray(msg.to)) return;
  const a = gearAt(p, msg.from[0], msg.from[1]), b = gearAt(p, msg.to[0], msg.to[1]), info = a && b && passInfo(a, b);
  if (!info) return;
  if (countItem(p.inv, info.stone) < info.n) return world.sys(p, `${ITEMS[info.stone].name}이 ${info.n}개 필요합니다.`, 'warn');
  if (p.gold < info.gold) return world.sys(p, `${MONEY}이 부족합니다.`, 'warn');
  removeItem(p.inv, info.stone, info.n); p.gold -= info.gold;
  b.e = info.e; a.e = 0; delete a.f; delete b.f;
  world.send(p, { t: 'passed', to: msg.to, e: b.e, lost: info.lost });
  world.sendGold(p); world.sendInv(p);
  if (msg.from[0] === 'eq' || msg.to[0] === 'eq') wornChanged(world, p);
  countDeed(world, p, 'enh', b.e);
  world.savePlayer(p);
}
function wornChanged(world, p) { const k = p.hp / p.stats.mhp; world.sendEq(p); recalc(p); p.hp = Math.max(1, Math.min(p.stats.mhp, p.stats.mhp * k)); world.sendStats(p); world.sendHp(p); }

// ---------------------------------------------------------------- 별 깨우기: 영웅 등급의 별빛 장비를 별쇠로 전설까지. u: 고른 고유 능력
export function handleStarWake(world, p, msg) {
  const npc = nearNpc(world, p, msg.npc);
  if (!npc || !npc.roles.includes('forge')) return;
  const it = gearAt(p, msg.where, msg.slot);
  if (!it || !canStarWake(it) || !uniquesFor(ITEMS[it.id].slot).includes(msg.u)) return;
  const c = STAR_WAKE;
  if (countItem(p.inv, STAR) < c.star) return world.sys(p, `별쇠가 ${c.star}개 있어야 합니다.`, 'warn');
  if (countItem(p.inv, ESSENCE) < c.essence) return world.sys(p, `${ITEMS[ESSENCE].name}이 ${c.essence}개 있어야 합니다.`, 'warn');
  if (p.gold < c.gold) return world.sys(p, `${MONEY}이 부족합니다.`, 'warn');
  removeItem(p.inv, STAR, c.star); removeItem(p.inv, ESSENCE, c.essence); p.gold -= c.gold;
  wakeOptions(it, msg.u);
  world.sendGold(p); world.sendInv(p);
  if (msg.where === 'eq') wornChanged(world, p);
  legend(world, p, it);
  world.send(p, { t: 'starWoke', it });
  world.savePlayer(p);
}

// ---------------------------------------------------------------- 분해: 장비 → 기운 조각
export function handleSalvage(world, p, msg) {
  const npc = nearNpc(world, p, msg.npc);
  if (!npc || !npc.roles.includes('forge')) return;
  if (!Array.isArray(msg.slots) || !msg.slots.length || msg.slots.length > p.inv.length) return;
  const slots = [...new Set(msg.slots)];
  if (!slots.every((s) => isInt(s, 0, p.inv.length - 1) && ITEMS[p.inv[s]?.id]?.type === 'equip' && !ITEMS[p.inv[s].id].relic)) return;
  const got = new Map(), inv = cloneInv(p.inv);
  for (const s of slots) { for (const y of salvageYield(inv[s])) got.set(y.id, (got.get(y.id) || 0) + y.n); inv[s] = null; }
  for (const [id, n] of got) if (addItem(inv, id, n) > 0) return world.sys(p, '가방이 가득 찼습니다.', 'warn');
  p.inv = inv;
  world.send(p, { t: 'loot', items: [...got].map(([id, n]) => ({ id, n })), gold: 0, xp: 0 });
  world.sendInv(p);
}

// ---------------------------------------------------------------- 재련: 옵션 한 줄 다시 뽑기
export function handleReroll(world, p, msg) {
  const npc = nearNpc(world, p, msg.npc);
  if (!npc || !npc.roles.includes('forge')) return;
  const inst = gearAt(p, msg.where, msg.slot), cost = inst && rerollCost(inst);
  if (!cost || !isInt(msg.i, 0, inst.o.length - 1)) return;
  if (countItem(p.inv, ESSENCE) < cost.essence) return world.sys(p, `${ITEMS[ESSENCE].name}이 부족합니다.`, 'warn');
  if (p.gold < cost.gold) return world.sys(p, `${MONEY}이 부족합니다.`, 'warn');
  removeItem(p.inv, ESSENCE, cost.essence);
  p.gold -= cost.gold;
  const line = rerollLine(inst, msg.i);
  world.send(p, { t: 'reroll', where: msg.where, slot: msg.slot, i: msg.i, text: optionText(line) });
  world.sendGold(p);
  world.sendInv(p);
  if (msg.where === 'eq') { recalc(p); world.sendEq(p); world.sendStats(p); world.sendHp(p); }
}

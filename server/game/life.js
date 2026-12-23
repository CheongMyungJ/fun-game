// 생활: 채집, 낚시, 생활 기술 경험치
import { EXTRA_CHANCE } from '../../shared/weather.js';
import { josa } from '../../shared/josa.js';
import { NODE_TYPES, ZONES, areaAt, fishingSpotAt, isNorth } from '../../shared/world.js';
import { ITEMS, FISH_TABLE, FISHING, CHEST_COSTUMES } from '../../shared/items.js';
import { lifeXpToNext, gatherBonusChance } from '../../shared/formulas.js';
import { INTERACT_RANGE, LIFE_MAX_LEVEL, LIFE_NAMES, TIER_MAX } from '../../shared/constants.js';
import { ST_GATHER, ST_FISH } from '../../shared/protocol.js';
import { addItem, countItem, removeItem, freeSlots } from './inventory.js';
import { questCredit } from './quests.js';
import { countDeed } from './deeds.js';
import { giveItems, rollDrop } from './rewards.js';
import { finishTouch } from './pawns.js';
import { dismount } from './horse.js';
import { isInt, randInt, randRange, weightedPick } from './util.js';

export function addLifeXp(world, p, skill, xp) {
  const l = p.life[skill];
  if (!l || xp <= 0) return;
  if (l.lv >= LIFE_MAX_LEVEL) return;
  l.xp += Math.round(xp);
  let up = false;
  while (l.lv < LIFE_MAX_LEVEL && l.xp >= lifeXpToNext(l.lv)) { l.xp -= lifeXpToNext(l.lv); l.lv++; up = true; }
  if (l.lv >= LIFE_MAX_LEVEL) l.xp = 0;
  world.sendLife(p);
  if (up) world.sys(p, `${LIFE_NAMES[skill]} 기술이 ${l.lv}레벨이 되었습니다!`, 'good');
}

// 채집/낚시 중단. why 가 null 이 아니면 클라이언트에 알린다
export function stopLife(world, p, why) {
  if (p.gather) {
    p.gather = null;
    world.setSt(p, p.st & ~ST_GATHER);
    world.send(p, { t: 'gather', s: 'cancel', why: why || '' });
  }
  if (p.fishing) {
    p.fishing = null;
    world.setSt(p, p.st & ~ST_FISH);
    world.send(p, { t: 'fish', s: 'fail', why: why || '' });
  }
}

// ---------------------------------------------------------------- 채집
const gone = (node) => (node?.type === 'chest' ? '이미 누군가 열어 갔습니다.' : '이미 누군가 캐 갔습니다.');

export function handleGather(world, p, msg) {
  if (!isInt(msg.id, 1, 1e9) || p.dead || p.stunUntil > world.now) return;
  const node = world.nodes.get(msg.id);
  if (!node) return;
  if (Math.hypot(p.x - node.x, p.z - node.z) > INTERACT_RANGE + 1) return world.sys(p, '너무 멉니다.', 'warn');
  const type = NODE_TYPES[node.type];
  if (!node.up) return world.send(p, { t: 'gather', s: 'cancel', why: gone(node) });
  if (p.life.gather.lv < type.lv) return world.sys(p, `채집 Lv.${type.lv} 필요`, 'warn');
  stopLife(world, p, '');
  dismount(world, p, 'act');
  p.gather = { id: node.id, endAt: world.now + type.dur * 1000, x: p.x, z: p.z };
  p.mv = 0;
  world.setSt(p, p.st | ST_GATHER);
  world.send(p, { t: 'gather', s: 'start', id: node.id, dur: type.dur });
}

function finishGather(world, p) {
  const g = p.gather;
  p.gather = null;
  world.setSt(p, p.st & ~ST_GATHER);
  if (g.prop) return finishTouch(world, p, g.prop);
  const node = world.nodes.get(g.id);
  if (!node || !node.up) return world.send(p, { t: 'gather', s: 'cancel', why: gone(node) });
  const type = NODE_TYPES[node.type];
  if (type.kind === 'chest') return openChest(world, p, node, type);
  let n = randInt(type.n[0], type.n[1]);
  if (Math.random() < gatherBonusChance(p.life.gather.lv)) n++;
  if (world.weather(node.x, node.z).extra === type.kind && Math.random() < EXTRA_CHANCE) n++;
  const left = addItem(p.inv, type.item, n);
  if (left >= n) {
    world.send(p, { t: 'gather', s: 'cancel', why: '가방이 가득 찼습니다.' });
    return;
  }
  node.up = 0;
  node.respawnAt = world.now + type.respawn * 1000;
  world.sendNear(node, { t: 'node', id: node.id, up: 0 });
  world.send(p, { t: 'gather', s: 'done', id: node.id });
  world.send(p, { t: 'loot', items: [{ id: type.item, n: n - left }], gold: 0, xp: 0 });
  world.sendInv(p);
  addLifeXp(world, p, 'gather', type.xp);
  questCredit(world, p, 'gather', type.kind, 1);
  countDeed(world, p, 'gather', 1);
}

// 보물 궤짝: 그 자리의 지역 레벨에 맞는 물건이 나온다
export function chestLevel(x, z) {
  const area = areaAt(x, z), zone = area.kind === 'zone' && ZONES.find((o) => o.id === area.id);
  return zone ? Math.round((zone.lv[0] + zone.lv[1]) / 2) : isNorth(z) ? 32 : 8;
}
function openChest(world, p, node, type) {
  if (freeSlots(p.inv) < 3) return world.send(p, { t: 'gather', s: 'cancel', why: '가방을 세 칸 이상 비워 두세요.' });
  node.up = 0;
  node.respawnAt = world.now + type.respawn * 1000 * (0.7 + Math.random() * 0.6);
  world.sendNear(node, { t: 'node', id: node.id, up: 0 });
  world.send(p, { t: 'gather', s: 'done', id: node.id });
  const lv = Math.max(1, Math.min(chestLevel(node.x, node.z), p.lv + 4));
  const items = [];
  if (Math.random() < CHEST_COSTUMES.p) items.push({ id: CHEST_COSTUMES.ids[Math.floor(Math.random() * CHEST_COSTUMES.ids.length)], n: 1 });
  items.push({ id: 'essence', n: 2 + Math.floor(lv / 3) }, rollDrop(p, Math.min(TIER_MAX, Math.floor(lv / 5) + 1), 1));
  const extra = Math.random();
  if (extra < 0.35) items.push({ id: Math.random() < 0.5 ? 'stone_w' : 'stone_a', n: 1 + Math.floor(lv / 8) });
  else if (extra < 0.7) items.push({ id: lv < 8 ? 'pot_hp1' : lv < 18 ? 'pot_hp2' : lv < 30 ? 'pot_hp3' : 'pot_hp4', n: 3 });
  const gold = Math.round((12 + lv * 9) * (0.8 + Math.random() * 0.4) * (1 + p.stats.mods.gold));
  const got = giveItems(world, p, items);
  p.gold += gold;
  world.send(p, { t: 'loot', items: got, gold, xp: 0, chest: 1 });
  world.sendGold(p);
  world.sendInv(p);
  questCredit(world, p, 'chest', node.type, 1);
  countDeed(world, p, 'chest', 1);
}

// ---------------------------------------------------------------- 낚시
export function handleFish(world, p) {
  if (p.dead || p.stunUntil > world.now || p.fishing || p.grid) return;
  const spot = fishingSpotAt(p.x, p.z);
  if (!spot) return world.send(p, { t: 'fish', s: 'fail', why: '물가에서만 낚시할 수 있습니다.' });
  stopLife(world, p, '');
  dismount(world, p, 'act');
  p.fishing = { state: 'wait', at: world.now + randRange(FISHING.waitMin, FISHING.waitMax) * 1000 * world.weather(p.x, p.z).bite, spot, x: p.x, z: p.z };
  p.mv = 0;
  world.setSt(p, p.st | ST_FISH);
  world.send(p, { t: 'fish', s: 'cast', spot });
}

function endFishing(world, p, msg) {
  p.fishing = null;
  world.setSt(p, p.st & ~ST_FISH);
  world.send(p, msg);
}

export function handleFishReel(world, p) {
  const f = p.fishing;
  if (!f) return;
  if (f.state !== 'bite') return endFishing(world, p, { t: 'fish', s: 'fail', why: '너무 빨리 당겼습니다.' });
  const lv = p.life.fish.lv;
  const bait = countItem(p.inv, 'bait') > 0;
  if (bait) removeItem(p.inv, 'bait', 1);
  const entry = weightedPick(FISH_TABLE[f.spot], (e) => e[1] * (e[2] ? (1 + 0.15 * (lv - 1)) * (bait ? 2 : 1) : 1));
  const id = entry[0];
  if (addItem(p.inv, id, 1) > 0) {
    if (bait) world.sendInv(p);
    return endFishing(world, p, { t: 'fish', s: 'fail', why: '가방이 가득 찼습니다.' });
  }
  endFishing(world, p, { t: 'fish', s: 'catch', item: id });
  world.send(p, { t: 'loot', items: [{ id, n: 1 }], gold: 0, xp: 0 });
  world.sendInv(p);
  addLifeXp(world, p, 'fish', entry[2] ? FISHING.rareXp : FISHING.xp);
  questCredit(world, p, 'fish', id, 1);
  countDeed(world, p, 'fish', 1);
  if (entry[2]) world.sys(p, `귀한 ${josa(ITEMS[id].name, '을')} 낚았습니다!`, 'good');
}

export function handleFishCancel(world, p) {
  if (!p.fishing) return;
  p.fishing = null;
  world.setSt(p, p.st & ~ST_FISH);
}

export function handleGatherCancel(world, p) {
  if (!p.gather) return;
  p.gather = null;
  world.setSt(p, p.st & ~ST_GATHER);
  world.send(p, { t: 'gather', s: 'cancel', why: '' });
}

// 틱마다: 채집 완료, 입질, 놓침
export function updateLife(world, p, now) {
  if (p.gather && now >= p.gather.endAt) finishGather(world, p);
  const f = p.fishing;
  if (!f) return;
  if (f.state === 'wait' && now >= f.at) {
    f.state = 'bite';
    f.at = now + (FISHING.biteWindow + 0.25) * 1000;
    world.send(p, { t: 'fish', s: 'bite', win: FISHING.biteWindow });
  } else if (f.state === 'bite' && now > f.at) {
    endFishing(world, p, { t: 'fish', s: 'fail', why: '물고기가 달아났습니다.' });
  }
}

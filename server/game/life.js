// 생활: 채집, 낚시, 생활 기술 경험치
import { noteFish } from './nightmarket.js';
import { EXTRA_CHANCE, weatherAt } from '../../shared/weather.js';
import { josa } from '../../shared/josa.js';
import { NODE_TYPES, ZONES, areaAt, fishingSpotAt, landNo } from '../../shared/world.js';
import { ITEMS, FISHING, CHEST_COSTUMES } from '../../shared/items.js';
import { BIG, FISH_IDS, FISH_RANK, PULL, PULL_WHY, newPull, stepPull, rollFish, rodOf } from '../../shared/fishing.js';
import { BEAT, RARE_FIND, beatsFor, judge } from '../../shared/gathering.js';
import { lifeXpToNext, gatherBonusChance } from '../../shared/formulas.js';
import { INTERACT_RANGE, LIFE_MAX_LEVEL, LIFE_NAMES, tierAt } from '../../shared/constants.js';
import { ST_GATHER, ST_FISH } from '../../shared/protocol.js';
import { TOOL_TIERS, hasPerk, lifeXp, rankName, rankNo, PERKS, toolOf } from '../../shared/lifeskill.js';
import { sendMail } from './mail.js';
import { addItem, countItem, removeItem, freeSlots } from './inventory.js';
import { questCredit } from './quests.js';
import { countDeed } from './deeds.js';
import { addXp, giveItems, rollDrop } from './rewards.js';
import { finishTouch } from './pawns.js';
import { finishSoothe, chron } from './trace.js';
import { dismount } from './horse.js';
import { isInt, randInt, randRange } from './util.js';

export function addLifeXp(world, p, skill, xp) {
  const l = p.life[skill];
  if (!l || xp <= 0) return;
  if (l.lv >= LIFE_MAX_LEVEL) return;
  l.xp += Math.round(xp);
  const was = l.lv; let up = false;
  while (l.lv < LIFE_MAX_LEVEL && l.xp >= lifeXpToNext(l.lv)) { l.xp -= lifeXpToNext(l.lv); l.lv++; up = true; }
  if (l.lv >= LIFE_MAX_LEVEL) l.xp = 0;
  world.sendLife(p);
  if (!up) return;
  world.sys(p, `${LIFE_NAMES[skill]} 기술이 ${l.lv}레벨이 되었습니다!`, 'good');
  const perk = PERKS[skill].findIndex((o) => o[0] > was && o[0] <= l.lv), rank = rankNo(l.lv) > rankNo(was);
  if (rank || perk >= 0) world.send(p, { t: 'lifeUp', k: skill, lv: l.lv, r: rank ? 1 : 0, p: perk });
  if (rank) { countDeed(world, p, 'lifeRank', rankNo(l.lv)); if (l.lv >= 25) world.sendAll({ t: 'sys', text: `${p.name}님이 ${LIFE_NAMES[skill]} 「${rankName(l.lv)}」이 되었습니다!`, kind: 'good' }); }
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
  if (!node || node.type === 'shell') return;      // 조개는 수달만 줍는다(form.js)
  if (Math.hypot(p.x - node.x, p.z - node.z) > INTERACT_RANGE + 1) return world.sys(p, '너무 멉니다.', 'warn');
  const type = NODE_TYPES[node.type];
  if (!node.up) return world.send(p, { t: 'gather', s: 'cancel', why: gone(node) });
  if (p.life.gather.lv < type.lv) return world.sys(p, `채집 Lv.${type.lv} 필요`, 'warn');
  stopLife(world, p, '');
  dismount(world, p, 'act');
  const tool = TOOL_TIERS[toolOf(p.inv, type.kind)], dur = type.kind === 'chest' ? type.dur : Math.round(Math.max(1.5, type.dur * (1 - (tool?.cut || 0)) * (hasPerk(p.life, 'gather', 1) ? 0.8 : 1)) * 10) / 10;
  const beats = beatsFor(type.kind, dur);
  p.gather = { id: node.id, at: world.now, endAt: world.now + dur * 1000, x: p.x, z: p.z, beats, i: 0, hit: 0, fine: 0, more: tool?.more || 0 };
  p.mv = 0;
  world.setSt(p, p.st | ST_GATHER);
  world.send(p, { t: 'gather', s: 'start', id: node.id, dur, beats });
}

// 때를 맞춘 한 번. k: 캐기 시작한 뒤 흐른 ms(누른 사람의 시계). 서버가 겪은 시간보다 앞설 수는 없다
export function handleGatherHit(world, p, msg) {
  const g = p.gather;
  if (!g?.beats?.length || g.i >= g.beats.length || !isInt(msg.i, g.i, g.beats.length - 1) || !isInt(msg.k, 0, 60000)) return;
  const past = world.now - g.at;
  if (msg.k > past + 60 || msg.k < past - BEAT.lag) return;
  g.i = msg.i + 1;                       // 건너뛴 박자는 놓친 것이다
  const v = judge(msg.k - g.beats[msg.i]);
  if (v) g.hit++;
  if (v === 2) g.fine++;
  if (g.hit === g.beats.length) g.endAt = Math.min(g.endAt, world.now + 150);      // 모두 맞추면 바로 거둔다
}

function finishGather(world, p) {
  const g = p.gather;
  p.gather = null;
  world.setSt(p, p.st & ~ST_GATHER);
  if (g.prop) return finishTouch(world, p, g.prop);
  if (g.soul) return finishSoothe(world, p, g.soul);
  const node = world.nodes.get(g.id);
  if (!node || !node.up) return world.send(p, { t: 'gather', s: 'cancel', why: gone(node) });
  const type = NODE_TYPES[node.type];
  if (type.kind === 'chest') return openChest(world, p, node, type);
  let n = randInt(type.n[0], type.n[1]);
  const all = !!g.beats?.length && g.hit === g.beats.length;
  if (all || Math.random() < gatherBonusChance(p.life.gather.lv) + (hasPerk(p.life, 'gather', 0) ? 0.1 : 0)) n++;
  if (Math.random() < g.more) n++;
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
  const items = [{ id: type.item, n: n - left }], find = RARE_FIND.of[type.kind];
  if (type.kind === 'ore' && Math.random() < 0.4) { const c = 1 + randInt(0, 2), l = addItem(p.inv, 'chalheuk', c); if (l < c) items.push({ id: 'chalheuk', n: c - l }); }      // 광맥 곁에는 찰흙이 있다
  if (find && Math.random() < (RARE_FIND.base + g.fine * RARE_FIND.fine) * (hasPerk(p.life, 'gather', 2) ? 2 : 1) && !addItem(p.inv, find, 1)) {
    items.push({ id: find, n: 1 });
    world.sys(p, `${josa(ITEMS[find].name, '을')} 찾았습니다!`, 'good');
  }
  const xp = lifeXp('gather', p.lv, all ? 1.25 : g.hit ? 1 : BEAT.idle);         // 한 번도 두드리지 않았으면(골라 캐기에 맡겨 둔 채) 사냥의 고단한 때만큼만
  world.send(p, { t: 'loot', items, gold: 0, xp });
  world.sendInv(p); addXp(world, p, xp);
  addLifeXp(world, p, 'gather', type.xp * (all ? 1.25 : 1));
  if (g.fine && g.fine === g.beats.length) countDeed(world, p, 'fineGather', 1);
  questCredit(world, p, 'gather', type.kind, 1);
  countDeed(world, p, 'gather', 1);
}

// 보물 궤짝: 그 자리의 지역 레벨에 맞는 물건이 나온다
export function chestLevel(x, z) {
  const area = areaAt(x, z), zone = area.kind === 'zone' && ZONES.find((o) => o.id === area.id);
  return zone ? Math.round((zone.lv[0] + zone.lv[1]) / 2) : [8, 32, 39, 45][landNo(z)];
}
function openChest(world, p, node, type) {
  if (freeSlots(p.inv) < 4) return world.send(p, { t: 'gather', s: 'cancel', why: '가방을 네 칸 이상 비워 두세요.' });
  node.up = 0;
  node.respawnAt = world.now + type.respawn * 1000 * (0.7 + Math.random() * 0.6);
  world.sendNear(node, { t: 'node', id: node.id, up: 0 });
  world.send(p, { t: 'gather', s: 'done', id: node.id });
  const lv = Math.max(1, Math.min(chestLevel(node.x, node.z), p.lv + 4));
  const items = [];
  if (Math.random() < CHEST_COSTUMES.p) items.push({ id: CHEST_COSTUMES.ids[Math.floor(Math.random() * CHEST_COSTUMES.ids.length)], n: 1 });
  items.push({ id: 'essence', n: 2 + Math.floor(lv / 3) }, rollDrop(p, tierAt(lv), 1));
  const extra = Math.random();
  if (extra < 0.35) items.push({ id: Math.random() < 0.5 ? 'stone_w' : 'stone_a', n: 1 + Math.floor(lv / 12) });
  else if (extra < 0.7) items.push({ id: lv < 8 ? 'pot_hp1' : lv < 18 ? 'pot_hp2' : lv < 30 ? 'pot_hp3' : lv < 41 ? 'pot_hp4' : 'pot_hp5', n: 3 });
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
  if (!freeSlots(p.inv)) return world.send(p, { t: 'fish', s: 'fail', why: '가방에 빈칸이 없습니다. 한 칸은 비우고 던지세요.' });
  stopLife(world, p, '');
  dismount(world, p, 'act');
  p.fishing = { state: 'wait', at: world.now + randRange(FISHING.waitMin, FISHING.waitMax) * 1000 * world.weather(p.x, p.z).bite * (hasPerk(p.life, 'fish', 0) ? 0.8 : 1) * (hasPerk(p.life, 'fish', 2) ? 0.67 : 1), spot, x: p.x, z: p.z };
  p.mv = 0;
  world.setSt(p, p.st | ST_FISH);
  world.send(p, { t: 'fish', s: 'cast', spot });
}

function endFishing(world, p, msg) {
  p.fishing = null;
  world.setSt(p, p.st & ~ST_FISH);
  world.send(p, msg);
}

// 입질에 맞춰 챈다: 무엇이 물었는지 이때 정해지고 줄다리기가 시작된다
export function handleFishReel(world, p) {
  const f = p.fishing;
  if (!f || f.state === 'pull') return;
  if (f.state !== 'bite') return endFishing(world, p, { t: 'fish', s: 'fail', why: '너무 빨리 당겼습니다.' });
  const lv = p.life.fish.lv, rod = rodOf(p.inv), bait = countItem(p.inv, 'bait') > 0;
  if (bait) { removeItem(p.inv, 'bait', 1); world.sendInv(p); }
  f.got = p.rigFish || rollFish(f.spot, lv, bait, { day: world.dayTime(), w: weatherAt(world.front, p.x, p.z).k });
  p.rigFish = null;
  const seed = (Math.random() * 4294967296) >>> 0;
  f.state = 'pull'; f.t0 = world.now;
  f.pull = newPull({ seed, pow: f.got.pow, lv, rod });
  world.send(p, { t: 'fish', s: 'hook', seed, pow: f.got.pow, lv, rod, sz: f.got.cm > 100 ? 2 : f.got.cm > 40 ? 1 : 0 });
}

const stepOf = (world, f) => Math.floor((world.now - f.t0) / PULL.step);
function runPull(world, p, f, k) {
  while (f.pull.k < k && !f.pull.end) stepPull(f.pull);
  if (!f.pull.end) return false;
  if (f.pull.end === 'land') landFish(world, p, f.got);
  else endFishing(world, p, { t: 'fish', s: 'fail', k: f.pull.end, why: PULL_WHY[f.pull.end] });
  return true;
}
// 손을 바꾼 때(k 걸음)와 바꾼 손. 그 걸음까지 셈한 뒤에 바꾼다. 서버가 지난 걸음보다 앞설 수 없다
export function handleFishPull(world, p, msg) {
  const f = p.fishing;
  if (f?.state !== 'pull' || !isInt(msg.k, 0, 1e5) || !isInt(msg.d, -1, 1)) return;
  if (runPull(world, p, f, Math.min(msg.k, stepOf(world, f) + 2))) return;
  f.pull.hold = msg.h ? 1 : 0; f.pull.tilt = msg.d;
}

function landFish(world, p, got) {
  const { id, rank, cm, q } = got, big = q >= BIG, n = (big && rank < 2 ? 2 : 1) + (rank < 2 && hasPerk(p.life, 'fish', 1) && Math.random() < 0.2 ? 1 : 0), left = addItem(p.inv, id, n);
  if (left > 0) sendMail(world, p.charId, { kind: 'keep', title: '가방에 넣지 못한 물고기', gold: 0, items: [{ id, n: left }] }, '가방이 가득 차서 물고기를 우편함에 넣어 두었습니다.').catch((e) => world.fail('물고기 우편', e));      // 다 잡은 고기를 놓치지 않게
  const book = p.life.book, old = book[id];
  book[id] = [(old?.[0] || 0) + 1, Math.max(old?.[1] || 0, cm)]; noteFish(world, p, id, cm);
  endFishing(world, p, { t: 'fish', s: 'catch', item: id, n: n - left, cm, rank, big: big ? 1 : 0, first: old ? 0 : 1, rec: old && cm > old[1] ? 1 : 0 });
  const cx = lifeXp('fish', p.lv, [1, 1.8, 5][rank] * (big ? 1.3 : 1) * (old ? 1 : 2));
  world.send(p, { t: 'loot', items: [{ id, n: n - left }], gold: 0, xp: cx });
  world.sendInv(p); addXp(world, p, cx);
  addLifeXp(world, p, 'fish', FISHING.xp[rank] * (big ? 1.5 : 1) * (old ? 1 : 2));
  if (p.life.fish.lv >= LIFE_MAX_LEVEL) world.sendLife(p);      // 더 오를 것이 없어도 도감은 새로 알린다
  questCredit(world, p, 'fish', id, 1);
  countDeed(world, p, 'fish', 1);
  if (big) countDeed(world, p, 'bigFish', 1);
  if (!old) countDeed(world, p, 'fishKinds', FISH_IDS.filter((k) => book[k]).length);
  if (rank === 2) {
    if (!old) countDeed(world, p, 'legendFish', FISH_IDS.filter((k) => FISH_RANK[k] === 2 && book[k]).length);
    chron(world, p, 'fish', { a: id, b: cm });
    world.sendAll({ t: 'sys', text: `${p.name}님이 전설의 물고기 ${josa(ITEMS[id].name, '을')} 낚았습니다! (${cm}cm)`, kind: 'good' });
  }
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
  } else if (f.state === 'pull') runPull(world, p, f, stepOf(world, f) - PULL.late);      // 손을 바꾼 소식이 늦게 오는 만큼 기다려 준다
}

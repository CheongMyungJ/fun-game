// 가방/장비 조작: 사용, 착용, 해제, 버리기, 칸 이동, 옷장(겉모습 고르기)
import { openPurse } from './nightmarket.js';
import { honeyWhy, spreadHoney } from './bugs.js';
import { ITEMS } from '../../shared/items.js';
import { BAG, EQUIP_SLOTS, POTION_CD } from '../../shared/constants.js';
import { FACE_ERA, renewFace } from '../../shared/face.js';
import { cleanDye, dyeCost } from '../../shared/dye.js';
import { LOOK_SLOTS, canSelect, collect, dressable } from '../../shared/looks.js';
import { josa } from '../../shared/josa.js';
import { recalc, addBuff, refreshLook } from './player.js';
import { countDeed } from './deeds.js';
import { nearNpc } from './quests.js';
import { removeFromSlot, countItem, removeItem, sortInv, emptyInv } from './inventory.js';
import { isInt } from './util.js';

export function handleUse(world, p, msg) {
  if (!isInt(msg.slot, 0, p.inv.length - 1) || p.dead) return;
  const it = p.inv[msg.slot];
  const def = it && ITEMS[it.id];
  if (!def || def.type !== 'consum' || def.noUse || !def.use) return;
  if (def.lv && p.lv < def.lv) return world.sys(p, `레벨 ${def.lv}부터 사용할 수 있습니다.`, 'warn');
  const now = world.now;
  const potion = def.id.startsWith('pot_');
  if (potion && (p.cds.potion || 0) > now + 100) return world.send(p, { t: 'cd', k: 'potion', until: p.cds.potion });
  if (p.run?.bimu) return world.sys(p, '비무장에서는 물건을 쓰지 않습니다. 솜씨로만 겨룹니다.', 'warn');
  if (def.use.heal && p.run?.hunt && p.run.has.dry) return world.sys(p, '꿈이 바싹 말라 약이 듣지 않습니다. 간파하면 체력이 차오릅니다.', 'warn');
  if (def.use.honey) { const why = honeyWhy(p); if (why) return world.sys(p, why, 'warn'); }
  removeFromSlot(p.inv, msg.slot, 1);
  if (potion) {
    p.cds.potion = now + POTION_CD * 1000;
    world.send(p, { t: 'cd', k: 'potion', until: p.cds.potion });
  }
  const u = def.use;
  if (u.buff) addBuff(world, p, u.buff, u.buff.dur);
  if (u.purse) openPurse(world, p);
  if (u.honey) spreadHoney(world, p);
  if (u.heal) p.hp = Math.min(p.stats.mhp, p.hp + u.heal);
  if (u.mp) p.mp = Math.min(p.stats.mmp, p.mp + u.mp);
  world.sendVitals(p);
  world.sendInv(p);
  if (u.heal || u.buff) world.sendHp(p);
}

function afterEquipChange(world, p, slot) {
  recalc(p);
  world.sendInv(p);
  world.sendEq(p);
  world.sendStats(p);
  world.sendHp(p);
  // 새로 찬 장비의 모습은 옷장에 남아, 더 좋은 장비로 바꾼 뒤에도 고를 수 있다
  if (p.eq[slot] && collect(p.dress, p.eq[slot].id, p.classId)) sendDress(world, p);
  refreshLook(world, p);
}

const sendDress = (world, p) => world.send(p, { t: 'dress', dress: p.dress });
export const costumeCount = (dress) => dress.own.filter((id) => ITEMS[id].type === 'costume').length;

// 꾸미기 장비 입기: 가방에서 옷장으로 옮기고 바로 걸친다
function wearCostume(world, p, slot, def) {
  if (!dressable(def.id, p.classId)) return world.sys(p, '다른 직업의 꾸미기 장비입니다.', 'warn');
  if (p.dress.own.includes(def.id)) return world.sys(p, `${josa(def.name, '은')} 이미 옷장에 있습니다.`, 'warn');
  removeFromSlot(p.inv, slot, 1);
  world.sendInv(p);
  wearNew(world, p, def.id);
  world.savePlayer(p);
}
// 새 꾸미기 옷이 옷장에 들어오고 바로 걸친다
export function wearNew(world, p, id) {
  if (!collect(p.dress, id, p.classId)) return;
  p.dress.sel[ITEMS[id].slot] = id;
  sendDress(world, p);
  refreshLook(world, p);
  countDeed(world, p, 'dress', costumeCount(p.dress));
}

// 부위마다 보여 줄 모습 고르기. id: '' 찬 장비 그대로 | '-' 기본 차림 | 'x' 벗기 | 옷장에 있는 물건
export function handleDress(world, p, msg) {
  if (!LOOK_SLOTS.includes(msg.slot) || typeof msg.id !== 'string' || !canSelect(p.dress, msg.slot, msg.id)) return;
  if ((p.dress.sel[msg.slot] || '') === msg.id) return;
  if (msg.id) p.dress.sel[msg.slot] = msg.id; else delete p.dress.sel[msg.slot];
  sendDress(world, p);
  refreshLook(world, p);
}

// 생김새 바꾸기: 침선장 앞에서만. 값은 받지 않는다. 인물 그림이 바뀐 뒤 한 번은 어디서나 된다
const FACE_GAP = 1500;
export function handleFace(world, p, msg) {
  const npc = nearNpc(world, p, msg.npc), face = renewFace(msg.face, p.classId);
  if (!face || p.dead || (!npc?.roles.includes('sew') && !(p.fv < FACE_ERA))) return;
  if (face === p.face) { p.fv = FACE_ERA; return; }          // 지금 얼굴 그대로 두기
  if (world.now - (p.lastFaceAt || 0) < FACE_GAP) return world.sys(p, '잠시 뒤에 다시 해 주세요.', 'warn');
  p.lastFaceAt = world.now; p.face = face; p.fv = FACE_ERA;
  world.send(p, { t: 'face', face });
  world.sys(p, '모습을 바꾸었습니다.', 'good');
  refreshLook(world, p);
  world.savePlayer(p);
}

// 옷 물들이기: 부위마다 바탕·장식의 빛깔. 바꾼 자리만큼 돈과 재료를 받는다
export function handleDye(world, p, msg) {
  const npc = nearNpc(world, p, msg.npc), dye = cleanDye(msg.dye), now = p.dress.dye || '';
  if (!npc || !npc.roles.includes('sew') || typeof msg.dye !== 'string' || p.dead || dye === now) return;
  const cost = dyeCost(now, dye), mats = Object.entries(cost.mats);
  if (p.gold < cost.gold) return world.sys(p, '엽전이 부족합니다.', 'warn');
  const lack = mats.find(([id, n]) => countItem(p.inv, id) < n);
  if (lack) return world.sys(p, `${josa(ITEMS[lack[0]].name, '이')} 부족합니다.`, 'warn');
  for (const [id, n] of mats) removeItem(p.inv, id, n);
  p.gold -= cost.gold; p.dress.dye = dye;
  world.sendGold(p); if (mats.length) world.sendInv(p);
  sendDress(world, p); refreshLook(world, p);
  world.sys(p, cost.gold ? '고운 물이 들었습니다.' : '물을 뺐습니다.', 'good');
  countDeed(world, p, 'dye', [...dye].filter((c) => c !== '0').length);
  world.savePlayer(p);
}

export function handleEquip(world, p, msg) {
  if (!isInt(msg.slot, 0, p.inv.length - 1) || p.dead) return;
  const it = p.inv[msg.slot];
  const def = it && ITEMS[it.id];
  if (def?.type === 'costume') return wearCostume(world, p, msg.slot, def);
  if (!def || def.type !== 'equip') return;
  if (p.lv < def.lv) return world.sys(p, `레벨 ${def.lv}부터 착용할 수 있습니다.`, 'warn');
  if (def.cls && def.cls !== p.classId) return world.sys(p, '다른 직업의 무기입니다.', 'warn');
  const old = p.eq[def.slot];
  p.eq[def.slot] = it;
  p.inv[msg.slot] = old || null;
  afterEquipChange(world, p, def.slot);
}

export function handleUnequip(world, p, msg) {
  if (!EQUIP_SLOTS.includes(msg.eslot) || p.dead) return;
  const it = p.eq[msg.eslot];
  if (!it) return;
  const free = p.inv.indexOf(null);
  if (free < 0) return world.sys(p, '가방이 가득 찼습니다.', 'warn');
  p.inv[free] = it;
  p.eq[msg.eslot] = null;
  afterEquipChange(world, p, msg.eslot);
}

export function handleDrop(world, p, msg) {
  if (!isInt(msg.slot, 0, p.inv.length - 1)) return;
  const it = p.inv[msg.slot];
  if (!it) return;
  const have = it.n ?? 1;
  const n = msg.n === undefined ? have : msg.n;
  if (!isInt(n, 1, have)) return;
  if (ITEMS[it.id].relic) return world.sys(p, '전설 보물은 버릴 수 없습니다.', 'warn');
  removeFromSlot(p.inv, msg.slot, n);
  world.sendInv(p);
}

// 엽전을 내고 가방을 늘린다. n: 지금까지 늘린 횟수(두 번 눌려도 한 번만 산다)
export function handleBagUp(world, p, msg) {
  const cost = BAG.costs[p.bag];
  if (msg.n !== p.bag || cost === undefined) return;
  if (p.gold < cost) return world.sys(p, '엽전이 부족합니다.', 'warn');
  p.gold -= cost; p.bag++;
  p.inv.push(...emptyInv(BAG.step));
  world.sendGold(p); world.sendInv(p);
  world.sys(p, `가방이 ${p.inv.length}칸으로 늘었습니다.`, 'good');
  world.savePlayer(p);
}
export function handleBagSort(world, p) { p.inv = sortInv(p.inv); world.sendInv(p); }

export function handleMove(world, p, msg) {
  if (!isInt(msg.from, 0, p.inv.length - 1) || !isInt(msg.to, 0, p.inv.length - 1) || msg.from === msg.to) return;
  const a = p.inv[msg.from], b = p.inv[msg.to];
  if (!a) return;
  if (b && a.id === b.id && a.n !== undefined && b.n !== undefined) {
    const k = Math.min(a.n, ITEMS[a.id].stack - b.n);   // 같은 아이템은 합친다
    b.n += k; a.n -= k;
    if (a.n <= 0) p.inv[msg.from] = null;
  } else {
    p.inv[msg.from] = b || null;
    p.inv[msg.to] = a;
  }
  world.sendInv(p);
}

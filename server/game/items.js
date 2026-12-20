// 가방/장비 조작: 사용, 착용, 해제, 버리기, 칸 이동
import { ITEMS } from '../../shared/items.js';
import { INV_SIZE, EQUIP_SLOTS, POTION_CD } from '../../shared/constants.js';
import { recalc, addBuff, weaponTier } from './player.js';
import { removeFromSlot } from './inventory.js';
import { isInt } from './util.js';

export function handleUse(world, p, msg) {
  if (!isInt(msg.slot, 0, INV_SIZE - 1) || p.dead) return;
  const it = p.inv[msg.slot];
  const def = it && ITEMS[it.id];
  if (!def || def.type !== 'consum' || def.noUse || !def.use) return;
  if (def.lv && p.lv < def.lv) return world.sys(p, `레벨 ${def.lv}부터 사용할 수 있습니다.`, 'warn');
  const now = world.now;
  const potion = def.id.startsWith('pot_');
  if (potion && (p.cds.potion || 0) > now + 100) return world.send(p, { t: 'cd', k: 'potion', until: p.cds.potion });
  removeFromSlot(p.inv, msg.slot, 1);
  if (potion) {
    p.cds.potion = now + POTION_CD * 1000;
    world.send(p, { t: 'cd', k: 'potion', until: p.cds.potion });
  }
  const u = def.use;
  if (u.buff) addBuff(world, p, u.buff, u.buff.dur);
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
  if (slot === 'weapon') world.sendNear(p, { t: 'look', id: p.id, w: weaponTier(p) }, p);
}

export function handleEquip(world, p, msg) {
  if (!isInt(msg.slot, 0, INV_SIZE - 1) || p.dead) return;
  const it = p.inv[msg.slot];
  const def = it && ITEMS[it.id];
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
  if (!isInt(msg.slot, 0, INV_SIZE - 1)) return;
  const it = p.inv[msg.slot];
  if (!it) return;
  const have = it.n ?? 1;
  const n = msg.n === undefined ? have : msg.n;
  if (!isInt(n, 1, have)) return;
  removeFromSlot(p.inv, msg.slot, n);
  world.sendInv(p);
}

export function handleMove(world, p, msg) {
  if (!isInt(msg.from, 0, INV_SIZE - 1) || !isInt(msg.to, 0, INV_SIZE - 1) || msg.from === msg.to) return;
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

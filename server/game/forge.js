// 강화(shared/forging.js): 망치질, 불똥이의 정성, 불씨 단지, 범의 다섯 깨움
import { ITEMS } from '../../shared/items.js';
import { FORGE, forgeInfo, hammer, fallTo, afterWin, feed, feedValue, jarCost, wakeOf } from '../../shared/forging.js';
import { gearName } from '../../shared/gear.js';
import { josa } from '../../shared/josa.js';
import { nearNpc, questCredit } from './quests.js';
import { removeItem, countItem } from './inventory.js';
import { gearAt } from './economy.js';
import { recalc, refreshLook } from './player.js';
import { countDeed } from './deeds.js';
import { chron } from './trace.js';
import { r2, isInt } from './util.js';

const STAR = 'star_iron', ROPE = 'geumjul';
const smith = (world, p, id) => { const npc = nearNpc(world, p, id); return npc && npc.roles.includes('forge') ? npc : null; };
export const sendForge = (world, p) => world.send(p, { t: 'fg', fg: p.fg });

// 두드릴 수 있는가. 안 되면 까닭을 알려 주고 null
function ready(world, p, msg) {
  const no = (t) => { world.sys(p, t, 'warn'); world.send(p, { t: 'enh', no: 1 }); return null; };
  if (!smith(world, p, msg.npc)) return no('대장장이 곁에서만 두드릴 수 있습니다.');
  const it = gearAt(p, msg.where, msg.slot); if (!it) return no('그 장비가 보이지 않습니다. 다시 골라 주세요.');
  const i = forgeInfo(it, p.fg.s); if (!i) return no('더 이상 강화할 수 없습니다.');
  const rope = i.rope && msg.rope ? i.rope : 0;
  if (countItem(p.inv, i.stone) < i.n) return no(`${ITEMS[i.stone].name}이 ${i.n}개 있어야 합니다.`);
  if (i.star && countItem(p.inv, STAR) < i.star) return no(`+${FORGE.max} 너머로는 별쇠가 ${i.star}개 있어야 합니다.`);
  if (rope && countItem(p.inv, ROPE) < rope) return no(`금줄이 ${rope}개 있어야 합니다.`);
  if (p.gold < i.gold) return no('엽전이 부족합니다.');
  return { it, i, rope };
}
export function handleEnhance(world, p, msg) {
  if (msg.a === 'start') {
    const r = ready(world, p, msg); if (!r) return;
    p.anvil = { it: r.it, at: world.now }; world.send(p, { t: 'enh', s: 'go', beat: FORGE.beat });
    if (r.i.wake) world.sendNear(p, { t: 'fx', id: p.id, f: 'forge', x: r2(p.x), z: r2(p.z), rad: 1 });
    return;
  }
  if (msg.a === 'feed') return feedGear(world, p, msg);
  if (msg.a === 'jar') return jar(world, p, msg);
  const r = ready(world, p, msg); if (!r) return;
  const { it, i, rope } = r, A = p.anvil; p.anvil = null;
  // 망치질은 정말로 그만큼 시간이 지났을 때만 쳐준다. 아니면 그냥 한 번 두드린 것으로 본다
  const H = hammer(A && A.it === it && world.now - A.at >= FORGE.beat[2] - 350 && Array.isArray(msg.h) ? msg.h : null);
  removeItem(p.inv, i.stone, i.n); if (i.star) removeItem(p.inv, STAR, i.star); if (rope) removeItem(p.inv, ROPE, rope);
  p.gold -= i.gold;
  const was = p.fg.s, chance = Math.min(FORGE.cap, i.chance * H.mul), ok = i.chance >= 1 || Math.random() < chance; let fell = 0;
  if (ok) { it.e = i.e + 1; p.fg.s = afterWin(i.e, was); }
  else {
    const bare = !rope && i.rope > 0; p.fg.n++; p.fg.s = Math.min(FORGE.sMax, was + i.gain * (bare ? FORGE.bare : 1));
    if (bare && Math.random() < FORGE.fall) { it.e = fallTo(i.e); fell = i.e - it.e; }
    countDeed(world, p, 'enhFail', 1);
  }
  delete it.f;
  world.send(p, { t: 'enh', ok, e: it.e || 0, was: i.e, fell: fell || undefined, where: msg.where, slot: msg.slot, id: it.id, ate: ok ? undefined : p.fg.s - was, q: H.q, p: Math.round(chance * 1000) / 1000 });
  sendForge(world, p); world.sendGold(p); world.sendInv(p);
  if (msg.where === 'eq') { world.sendEq(p); if (ok || fell) { recalc(p); world.sendStats(p); world.sendHp(p); refreshLook(world, p); } }
  if (!ok) return;
  questCredit(world, p, 'enhance', it.id, 1); countDeed(world, p, 'enh', it.e);
  if (it.e >= 9) chron(world, p, 'up', { a: ITEMS[it.id].name, b: it.e });
  const w = wakeOf(it.e);
  if (w) {
    world.sendNear(p, { t: 'fx', id: p.id, f: 'awake', x: r2(p.x), z: r2(p.z), rad: it.e - FORGE.max });
    if (it.e >= FORGE.max + 2) world.sendAll({ t: 'herald', n: p.name, g: gearName(it), id: it.id, e: it.e });
    countDeed(world, p, 'wake', it.e - FORGE.max); world.savePlayer(p);
  }
}

// 안 쓰는 장비를 불똥이에게 먹인다
function feedGear(world, p, msg) {
  if (!smith(world, p, msg.npc) || !Array.isArray(msg.slots) || !msg.slots.length || msg.slots.length > p.inv.length) return;
  if (p.fg.s >= FORGE.feedMax) return world.sys(p, '불똥이가 배부르다고 합니다. 이제 실패만 먹습니다.', 'warn');
  const slots = [...new Set(msg.slots)]; if (!slots.every((s) => isInt(s, 0, p.inv.length - 1) && feedValue(p.inv[s]) > 0)) return;
  let up = 0, ate = 0;
  for (const s of slots) { if (p.fg.s >= FORGE.feedMax) break; up += feed(p.fg, feedValue(p.inv[s])); p.inv[s] = null; ate++; }
  world.send(p, { t: 'fed', n: ate, up }); sendForge(world, p); world.sendInv(p); countDeed(world, p, 'fed', ate);
}

// 불씨 단지: 지금 정성을 담아 두거나, 담아 둔 것과 맞바꾼다
function jar(world, p, msg) {
  if (!smith(world, p, msg.npc) || !isInt(msg.i, 0, FORGE.jars - 1)) return;
  while (p.fg.jar.length <= msg.i) p.fg.jar.push(0);
  const a = p.fg.s, b = p.fg.jar[msg.i], cost = jarCost(Math.max(a, b)); if (!a && !b) return;
  if (p.gold < cost) return world.sys(p, '엽전이 부족합니다.', 'warn');
  p.gold -= cost; p.fg.s = b; p.fg.jar[msg.i] = a;
  world.sendGold(p); sendForge(world, p);
  world.sys(p, b ? `단지의 불씨와 바꾸었습니다. 정성 ${a} → ${b}` : `정성 ${josa(a, '을')} 단지에 담았습니다.`, 'good');
}

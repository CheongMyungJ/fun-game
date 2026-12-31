// 퀘스트: 수락/진행/완료
import { petLv } from '../../shared/pets.js';
import { STARS } from '../../shared/stars.js';
import { recalc } from './player.js';
import { foundOf, learnForm } from './form.js';
import { learnTal } from './talisman.js';
import { QUEST_BY_ID, questOpen, questReward } from '../../shared/quests.js';
import { dayKey } from '../../shared/daily.js';
import { NPC_BY_ID } from '../../shared/world.js';
import { ITEMS } from '../../shared/items.js';
import { NPC_RANGE } from '../../shared/constants.js';
import { dressable } from '../../shared/looks.js';
import { countItem, removeItem, canAddAll } from './inventory.js';
import { wearNew } from './items.js';
import { addXp, giveItems } from './rewards.js';
import { joinMate } from './mates.js';
import { giveHome, homeChanged } from './home.js';
import { awaken } from './awaken.js';
import { dailyCredit } from './daily.js';
import { countDeed } from './deeds.js';

export const MAX_ACTIVE = 8;
const questOf = (id) => (typeof id === 'string' && Object.hasOwn(QUEST_BY_ID, id) ? QUEST_BY_ID[id] : null);

export function nearNpc(world, p, npcId) {
  const npc = typeof npcId === 'string' && Object.hasOwn(NPC_BY_ID, npcId) ? NPC_BY_ID[npcId] : null;
  if (!npc) return null;
  if (p.dead) return null;
  if (Math.hypot(p.x - npc.x, p.z - npc.z) > NPC_RANGE) { world.sys(p, `${npc.name}에게 더 가까이 가세요.`, 'warn'); return null; }
  return npc;
}

function matches(o, type, key) {
  if (o.type !== type) return false;
  switch (type) {
    case 'kill': return o.target === key;
    case 'tal': case 'tg': case 'fold': case 'nm': case 'play': case 'bug': case 'clay': case 'clayBest': case 'brew': case 'brewSet': case 'stir': case 'gvil': case 'order': return !o.k || o.k === key;
    case 'look': return o.id === key;
    case 'mark': return false;      // 찾은 수를 그대로 센다(refreshCollect)
    case 'gather': return !o.kind || o.kind === key;
    case 'craft': return !o.item || o.item === key;
    case 'trial': case 'gogae': return key >= o.floor;
    case 'hunt': return key >= (o.d || 1);
    case 'event': return !o.kind || o.kind === key;
    case 'homelv': case 'petlv': return key >= o.lv;
    case 'eosa': return key >= (o.g || 1);
    case 'duo': return !o.pet || String(key).startsWith('pet_');
    case 'dungeon': return o.hard ? key === 'hard' : o.id === key;
    default: return true;   // fish, tradeSell, enhance, elite, chest
  }
}

// 진행 중인 퀘스트의 목표에 n 만큼 진척
export function questCredit(world, p, type, key, n = 1) {
  dailyCredit(world, p, type, key, n);
  let changed = false;
  for (const [id, prog] of Object.entries(p.q.active)) {
    const def = QUEST_BY_ID[id];
    if (!def) continue;
    def.obj.forEach((o, i) => {
      if (!matches(o, type, key) || prog[i] >= o.n) return;
      prog[i] = Math.min(o.n, prog[i] + n);
      changed = true;
    });
  }
  if (changed) world.sendQuests(p);
}

// 'collect' 목표의 진행 수는 가방에 든 개수를 그대로 반영한다(가방이 바뀔 때마다 호출)
export function refreshCollect(world, p) {
  let changed = false;
  for (const [id, prog] of Object.entries(p.q.active)) {
    const def = QUEST_BY_ID[id];
    if (!def) continue;
    def.obj.forEach((o, i) => {
      if (o.type !== 'collect' && o.type !== 'mark') return;
      const have = Math.min(o.n, o.type === 'mark' ? foundOf(p, o.k) : countItem(p.inv, o.item));
      if (prog[i] !== have) { prog[i] = have; changed = true; }
    });
  }
  if (changed) world.sendQuests(p);
}

export function handleQAccept(world, p, msg) {
  const def = questOf(msg.id);
  if (!def) return;
  if (!nearNpc(world, p, def.giver)) return;
  if (p.q.active[def.id] || p.q.done.includes(def.id)) return;
  if (def.rep && p.q.rep[def.id] === dayKey(world.now)) return world.sys(p, '오늘은 이미 들어준 부탁입니다. 내일 다시 와 주세요.', 'warn');
  if (p.lv < def.lv) return world.sys(p, `레벨 ${def.lv}부터 받을 수 있는 의뢰입니다.`, 'warn');
  if (!questOpen(def, p.q.done)) return world.sys(p, '먼저 끝내야 하는 의뢰가 있습니다.', 'warn');
  if (Object.keys(p.q.active).length >= MAX_ACTIVE) return world.sys(p, `의뢰는 한 번에 ${MAX_ACTIVE}개까지 받을 수 있습니다.`, 'warn');
  // 일에 쓸 물건을 쥐여 준다. 이미 가진 만큼은 뺀다(받았다 그만두기를 되풀이해도 쌓이지 않게)
  const give = (def.give || []).map(([id, n]) => ({ id, n: n - countItem(p.inv, id) })).filter((x) => x.n > 0);
  if (give.length && !canAddAll(p.inv, give)) return world.sys(p, '일에 쓸 물건을 넣을 자리가 없습니다. 가방을 비우고 다시 와 주세요.', 'warn');
  p.q.active[def.id] = def.obj.map((o) => (o.type === 'mark' ? Math.min(o.n, foundOf(p, o.k)) : o.type === 'collect' ? Math.min(o.n, countItem(p.inv, o.item)) : (o.type === 'trial' && p.trial.best >= o.floor) || (o.type === 'gogae' && p.gg.best >= o.floor) || (o.type === 'homelv' && p.home.lv >= o.lv) || (o.type === 'petlv' && Object.values(p.pets.own).some((x) => petLv(x.xp) >= o.lv)) ? o.n : 0));
  if (give.length) { world.send(p, { t: 'loot', items: giveItems(world, p, give), gold: 0, xp: 0 }); world.sendInv(p); }
  p.sgAt = '';      // 이미 그 앞에 서 있어도 다시 센다
  world.sendQuests(p);
  world.sys(p, `의뢰 수락: ${def.name}`, 'good');
}

export function handleQTurnIn(world, p, msg) {
  const def = questOf(msg.id);
  if (!def) return;
  const prog = p.q.active[def.id];
  if (!prog) return;
  if (!def.bird && !nearNpc(world, p, def.turnIn)) return;      // 비둘기로 알리는 일은 어디서나 마칠 수 있다
  if (p.dead) return;
  for (let i = 0; i < def.obj.length; i++) {
    const o = def.obj[i];
    const have = o.type === 'collect' ? countItem(p.inv, o.item) : prog[i];
    if (have < o.n) return world.sys(p, '아직 의뢰를 끝내지 못했습니다.', 'warn');
  }
  const pay = questReward(def, p.lv);
  // 고르는 옷: 이미 가진 옷은 고를 수 없다. 모두 가졌으면 그냥 지나간다
  const left = (pay.pick || []).filter((id) => dressable(id, p.classId) && !p.dress.own.includes(id));
  if (left.length && !left.includes(msg.pick)) return world.sys(p, '받을 옷을 골라 주세요.', 'warn');
  const rewards = (pay.items || []).map(([id, n]) => (ITEMS[id].type === 'equip' ? { id, n, r: 1 } : { id, n }));
  // 수집품을 낸 뒤의 가방에 보상이 들어가는지 확인
  const test = p.inv.map((it) => (it ? { ...it } : null));
  for (const o of def.obj) if (o.type === 'collect') removeItem(test, o.item, o.n);
  if (!canAddAll(test, rewards)) return world.sys(p, '가방이 가득 차서 보상을 받을 수 없습니다.', 'warn');

  for (const o of def.obj) if (o.type === 'collect') removeItem(p.inv, o.item, o.n);
  delete p.q.active[def.id];
  if (def.rep) p.q.rep[def.id] = dayKey(world.now); else p.q.done.push(def.id);
  if (STARS.some((o) => o.q === def.id)) { recalc(p); world.sendStats(p); }      // 되찾은 별이 하늘로 돌아간다
  const got = giveItems(world, p, rewards);
  p.gold += pay.gold || 0;
  world.send(p, { t: 'loot', items: got, gold: pay.gold || 0, xp: pay.xp || 0 });
  world.sendGold(p);
  world.sendQuests(p);
  world.sendInv(p);
  world.sys(p, `의뢰 완료: ${def.name}`, 'good');
  addXp(world, p, pay.xp || 0);
  if (pay.mate) joinMate(world, p, pay.mate);
  if (left.length) { wearNew(world, p, msg.pick); world.send(p, { t: 'newDress', id: msg.pick }); }
  if (pay.home) giveHome(world, p);
  if (pay.awk) awaken(world, p);
  if (pay.tal) learnTal(world, p);
  if (pay.form) learnForm(world, p, pay.form);
  if (pay.furn) for (const [k, n] of pay.furn) p.home.store[k] = (p.home.store[k] || 0) + n;
  if (pay.furn) homeChanged(world, p);
  if (def.rep) { questCredit(world, p, 'errand', def.id, 1); countDeed(world, p, 'errand', 1); }
  world.savePlayer(p);
}

export function handleQAbandon(world, p, msg) {
  if (typeof msg.id !== 'string' || !Object.hasOwn(p.q.active, msg.id)) return;
  delete p.q.active[msg.id];
  world.sendQuests(p);
}

// 뱃길: 해오름 나루와 흰여울 마을 사이를 뱃사공이 건네준다
import { FERRY, NORTH, TOWN_BY_ID } from '../../shared/world.js';
import { josa } from '../../shared/josa.js';
import { nearNpc } from './quests.js';
import { dismount } from './horse.js';

export function handleFerry(world, p, msg) {
  const npc = nearNpc(world, p, msg.id), f = npc && FERRY[npc.id];
  if (!f || p.run || p.room || (f.need && !p.q.done.includes(f.need))) return;
  if (p.lv < NORTH.lv) return world.sys(p, `바다가 거칠어 레벨 ${NORTH.lv}부터 건널 수 있습니다.`, 'warn');
  if (p.duel) return world.sys(p, '결투 중에는 배에 오를 수 없습니다.', 'warn');
  if (p.carry) return world.sys(p, '짐을 내려놓고 오르세요.', 'warn');
  if (world.now - p.lastCombatAt < 4000) return world.sys(p, '싸움을 마친 뒤에 오르세요.', 'warn');
  dismount(world, p, 'act');
  const a = Math.random() * Math.PI * 2, d = Math.random() * 1.2;
  world.send(p, { t: 'ferry', to: f.town, by: f.by });
  world.teleport(p, f.x + Math.sin(a) * d, f.z + Math.cos(a) * d, f.r);
  p.graceUntil = world.now + 3000;
  world.sys(p, `${josa(TOWN_BY_ID[f.town].name, '으로')} 건너왔습니다.`, 'good');
  world.savePlayer(p);
}

// 기술 단련: 점수 쓰기, 비결 고르기, 되돌리기
import { SKILLS } from '../../shared/classes.js';
import { TRAITS, PASSIVES, PASSIVE_MAX, RANK_MAX, TRAIT_RANK, TWIN, twinMax, twinUsed, skillsOf, rankOf, pointsLeft, pointsSpent, newBuild, resetCost } from '../../shared/growth.js';
import { recalc } from './player.js';

const send = (world, p) => { world.send(p, { t: 'sk', sk: p.sk }); world.savePlayer(p); };

export function handleSkUp(world, p, msg) {
  const id = msg.id;
  if (typeof id !== 'string' || pointsLeft(p.lv, p.sk) < 1) return;
  if (Object.hasOwn(PASSIVES, id)) {
    const n = p.sk.p[id] || 0;
    if (n >= PASSIVE_MAX) return;
    p.sk.p[id] = n + 1;
    recalc(p);
    world.sendStats(p);
    return send(world, p);
  }
  if (!skillsOf(p.classId).includes(id)) return;
  if (SKILLS[id].two && !p.awk.on) return world.sys(p, '각성한 뒤에 단련할 수 있습니다.', 'warn');
  if (p.lv < SKILLS[id].lv) return world.sys(p, '아직 배우지 못한 기술입니다.', 'warn');
  const r = rankOf(p.sk, id);
  if (r >= RANK_MAX) return;
  p.sk.r[id] = r + 1;
  send(world, p);
}

export function handleSkTrait(world, p, msg) {
  const id = msg.id;
  if (typeof id !== 'string' || !Object.hasOwn(TRAITS, id) || !skillsOf(p.classId).includes(id) || ![1, 2, 3].includes(msg.v)) return;
  if (rankOf(p.sk, id) < TRAIT_RANK) return world.sys(p, `${TRAIT_RANK}단부터 비결을 고를 수 있습니다.`, 'warn');
  if (world.now - p.lastCombatAt < 5000) return world.sys(p, '싸우는 중에는 바꿀 수 없습니다.', 'warn');
  if (msg.v === 3 && p.sk.t[id] !== 3) {
    if (rankOf(p.sk, id) < TWIN.rank) return world.sys(p, `쌍비결은 ${TWIN.rank}단까지 단련한 기술에 얹을 수 있습니다.`, 'warn');
    if (twinUsed(p.sk) >= twinMax(p.lv)) return world.sys(p, twinMax(p.lv) ? '쌍비결을 모두 쓰고 있습니다. 다른 기술에서 하나를 풀어 주세요.' : `레벨 ${TWIN.lv[0]}부터 쌍비결을 쓸 수 있습니다.`, 'warn');
  }
  p.sk.t[id] = msg.v;
  send(world, p);
}

export function handleSkReset(world, p) {
  if (!pointsSpent(p.sk)) return;
  if (p.run || world.now - p.lastCombatAt < 5000) return world.sys(p, '싸우는 중에는 되돌릴 수 없습니다.', 'warn');
  const cost = resetCost(p.lv);
  if (p.gold < cost) return world.sys(p, '엽전이 부족합니다.', 'warn');
  p.gold -= cost;
  p.sk = newBuild();
  recalc(p);
  world.sendGold(p);
  world.sendStats(p);
  send(world, p);
  world.sys(p, '기술 점수를 모두 되돌렸습니다.', 'good');
}

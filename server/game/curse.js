// 저주(shared/curses.js)를 도전에 건다. run.curse = { 저주: 겹 }
import { CURSE } from '../../shared/curses.js';
import { damagePlayer } from './combat.js';
import { onEvade } from './effects.js';
import { isInvulnerable } from './player.js';
import { r2 } from './util.js';

const n = (run, id) => run.curse?.[id] || 0;
export function setCurse(run, curse) {
  run.curse = Object.keys(curse).length ? curse : null;
  run.take = 1 + CURSE.paper * n(run, 'paper');
  run.quick = 1 + CURSE.haste * n(run, 'haste');
  run.thornAt = 0;
}
export const curseMul = (run) => ({ hp: 1 + CURSE.hide * n(run, 'hide'), atk: 1 + CURSE.fang * n(run, 'fang') });
export const curseTime = (run) => 1 - CURSE.hurry * n(run, 'hurry');

export function curseTick(world, run, now, list) {
  if (!run.curse) return;
  const dry = CURSE.dry[n(run, 'dry')], thorn = CURSE.thorn[n(run, 'thorn')];
  for (const p of list) {
    if (dry) {      // 어디서 얻은 것이든 늘어난 체력의 몫을 덜어 낸다. 다시 일어날 때는 빼고
      const was = p.dryRun === run ? p.dryHp : p.hp;
      if (was > 0 && p.hp > was) p.hp = was + (p.hp - was) * (1 - dry);
      p.dryHp = p.dead ? 0 : p.hp; p.dryRun = run;
    }
  }
  if (thorn && list.length) {
    if (!run.thornAt) run.thornAt = now + thorn * 1000;
    else if (now >= run.thornAt) { run.thornAt = now + thorn * 1000; for (const p of list) if (!p.dead) spike(world, run, p.x, p.z, p); }
  }
}
function spike(world, run, x, z, who) {
  const cut = CURSE.thornCut, rad = CURSE.thornRad;
  world.send(who, { t: 'haz', id: 0, x: r2(x), z: r2(z), rad, dur: 1.1, sk: 'thorn', cut });
  world.schedule(world.now + 1100, () => {
    const p = who; if (p.gone || p.dead || p.run !== run || Math.hypot(p.x - x, p.z - z) > rad + 0.2) return;
    if (isInvulnerable(p, world.now)) { world.sendNear(p, { t: 'miss', s: 0, g: p.id }); onEvade(world, p); return; }
    damagePlayer(world, 0, p, Math.max(1, Math.round(p.stats.mhp * cut)));
  });
}

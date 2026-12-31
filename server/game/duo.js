// 합동기: 동료나 요괴가 재주를 부리면 틈이 열리고(duoOpen), 그 틈에 기술을 쓰면 둘만의 큰 기술이 터진다(duoCast). 자료는 shared/duo.js
//   { t:'duo', s:'open', k, by, g, beat, sec } → 기술을 씀 → 둘레에 { t:'duo', s:'fire', k, id, by, x, z, r, g, p 한마음 } | 틈이 지나감 { s:'gone' }
import { DUO, DUOS, DUO_FX, duoOf, petDuo } from '../../shared/duo.js';
import { PETS } from '../../shared/pets.js';
import { inShape } from '../../shared/geom.js';
import { monstersNear } from './effects.js';
import { hitArt, friendsNear } from './arts.js';
import { knockback } from './monsters.js';
import { bond, speak } from './mates.js';
import { addPetXp } from './pets.js';
import { questCredit } from './quests.js';
import { countDeed } from './deeds.js';
import { r2 } from './util.js';

const okHere = (p) => !p.gone && !p.dead && p.lv >= DUO.lv && !p.duel && !p.form && !p.run?.bimu && !p.run?.pro && !p.run?.awk;
export function duoOpen(world, p, e, m) {
  const now = world.now; if (!okHere(p) || now < (p.duoAt || 0) || p.duoWin && now < p.duoWin.until || !m || m.dead) return;
  const D = e.pet ? petDuo(PETS[e.pet].pat) : duoOf(e.mate, p.classId); if (!D || Math.hypot(m.x - p.x, m.z - p.z) > 14) return;
  p.duoAt = now + DUO.retry * 1000;
  p.duoWin = { D, e, m, from: now, until: now + DUO.sec * 1000 };
  world.send(p, { t: 'duo', s: 'open', k: D.id, by: e.id, g: m.id, beat: DUO.beat, sec: DUO.sec });
}
// 내 기술이 나갔다(기본 공격과 무기 바꾸기는 셈하지 않는다)
export function duoCast(world, p, a, auto) {
  const w = p.duoWin, now = world.now; if (!w || a.basic || a.swap !== undefined) return;
  p.duoWin = null; if (now > w.until + 150 || !okHere(p) || w.e.gone) return;
  const fine = !auto && Math.abs(now - w.from - DUO.beat * 1000) <= DUO.slip * 1000 + 60;
  p.duoAt = now + DUO.cd * 1000;
  fire(world, p, w.D, w.e, w.m, fine, fine ? DUO.perfect : auto ? DUO.auto : 1);
}
export function fire(world, p, D, e, m, fine, k) {
  const now = world.now, F = DUO_FX[D.fx], foe = m && !m.dead && Math.hypot(m.x - p.x, m.z - p.z) < 18 ? m : monstersNear(world, p, p.x, p.z, 10).filter((o) => o.state !== 'idle' && o.state !== 'return')[0] || null;
  const r = foe ? Math.atan2(foe.x - p.x, foe.z - p.z) : p.r, x = F.self || F.len ? p.x : foe ? foe.x : p.x + Math.sin(r) * 4, z = F.self || F.len ? p.z : foe ? foe.z : p.z + Math.cos(r) * 4;
  world.sendNear(p, { t: 'duo', s: 'fire', k: D.id, id: p.id, by: e.id, x: r2(x), z: r2(z), r: r2(r), g: foe?.id, p: fine ? 1 : 0 });
  const seen = p.duo[D.id] || 0; p.duo[D.id] = seen + 1;
  if (!seen) { p.gold += DUO.first; world.sendGold(p); }
  world.send(p, { t: 'duo', s: 'did', k: D.id, n: p.duo[D.id], fresh: seen ? 0 : 1, p: fine ? 1 : 0, cd: DUO.cd });
  questCredit(world, p, 'duo', D.id, 1); countDeed(world, p, 'duo', 1); if (!seen) countDeed(world, p, 'duoNew', 1); if (fine) { countDeed(world, p, 'duoFine', 1); questCredit(world, p, 'duofine', D.id, 1); }
  if (e.mate) { bond(world, p, e.mate, DUO.bond); p.matesAt ||= now + 15000; if (fine && Math.random() < 0.5) speak(world, e, 'kill'); } else addPetXp(world, p, e.pet, DUO.bond);
  const grid = p.grid || null, live = () => !p.gone && !p.dead && (p.grid || null) === grid;
  F.hits.forEach(([t, mult], i) => world.schedule(now + t * 1000, () => {
    if (!live()) return;
    const cx = F.self ? p.x : x, cz = F.self ? p.z : z;
    const list = F.len ? monstersNear(world, p, x + Math.sin(r) * F.len * 0.5, z + Math.cos(r) * F.len * 0.5, F.len * 0.6).filter((o) => inShape({ shape: 'rect', len: F.len, wid: F.wid }, x, z, r, o.x, o.z, o.def.radius)) : monstersNear(world, p, cx, cz, F.rad);
    for (const o of list) {
      if (o.state === 'return' || o.diving) continue;
      hitArt(world, p, o, mult * k * (F.main && o === foe ? F.main : 1), 'duo', { kind: 'fx', stun: F.stun, cut: !!F.stun });
      if (o.dead) continue;
      const w = Math.max(F.weak || 0, D.weak || 0); if (w && !i && !(world.now < o.weakUntil && o.weakPct >= w)) { o.weakUntil = world.now + 6000; o.weakPct = w; }
      if (F.pull && i < F.hits.length - 1) knockback(world, o, cx, cz, -F.pull, 0); else if (F.kb) knockback(world, o, p.x, p.z, F.kb, r);
    }
    if (D.heal && !i) for (const q of friendsNear(world, p, p.x, p.z, 9)) { q.hp = Math.min(q.stats.mhp, q.hp + q.stats.mhp * D.heal); world.sendVitals(q); world.sendHp(q); }
  }));
}
export const duoGone = (world, p) => { if (p.duoWin && world.now > p.duoWin.until + 200) p.duoWin = null; };
export { DUOS };

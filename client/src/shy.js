// 자동사냥이 몬스터의 예고된 공격을 어떻게 받아넘길지 정한다. 약한 공격은 맞으면서 싸우고, 아픈 공격은 걸어서 비켜서고, 걸어서는 늦었을 때만 구른다.
//   dangers: [{ shape, x, z, r, until, pow 공격력×배율, lv, strong 우두머리·정예, cut 최대 체력의 몫, id }]
import { angleDiff } from '@shared/noise.js';
import { hurtDamage } from '@shared/formulas.js';
import { DODGE, RUN_SPEED } from '@shared/constants.js';

export const SHY = {
  heavy: 0.25,            // 곧 맞을 피해를 모두 더해 최대 체력의 이만큼을 넘으면 구를 만하다
  weak: 0.45, low: 0.1,   // 체력이 weak 아래로 떨어지면 low(남은 체력의 3분의 1이 더 작으면 그만큼)만 넘어도 구른다
  walk: 0.1, hale: 0.7, sting: 0.06, boss: 0.05,   // walk 를 넘게 다치는 공격은 걸어서 비켜선다. 체력이 hale 아래면 sting 만 넘어도, 우두머리와 정예의 공격이면 boss 만 넘어도
  gap: 10, tense: 5, dire: 1,        // 구르고 나서 다시 구를 때까지(초). 체력이 weak 아래면 tense, 맞으면 쓰러질 때는 dire
  pad: 0.5, far: 9,
};

export function inShape(dg, x, z, pad = SHY.pad) {
  const s = dg.shape, dx = x - dg.x, dz = z - dg.z;
  if (s.shape === 'gale') return false;
  if (s.shape === 'circle') return Math.hypot(dx, dz) < s.rad + pad;
  if (s.shape === 'ring') { const d = Math.hypot(dx, dz); return d < s.rad + pad && d > s.inner - pad; }
  if (s.shape === 'arc') return Math.hypot(dx, dz) < s.range + pad && Math.abs(angleDiff(Math.atan2(dx, dz), dg.r)) < ((s.angle || 90) * Math.PI) / 360 + 0.2;
  const along = dx * Math.sin(dg.r) + dz * Math.cos(dg.r), side = Math.abs(dx * Math.cos(dg.r) - dz * Math.sin(dg.r));
  return along > -pad - (s.back || 0) && along < s.len + pad && side < s.wid / 2 + pad;
}

// 맞으면 최대 체력의 얼마를 잃나
export function hurtOf(dg, me, take = 1) {
  if (dg.cut) return dg.cut;
  return dg.pow ? (hurtDamage(dg.pow, 1, me.def || 0, dg.lv || me.lv, 0.6) * take) / Math.max(1, me.mhp) : 0.12;
}
// 걸어서라도 비켜설 만한 공격인가
export function dread(dg, me, take = 1) {
  const f = hurtOf(dg, me, take);
  return f >= (dg.strong ? SHY.boss : me.hp < me.mhp * SHY.hale ? SHY.sting : SHY.walk);
}

// 가장 가까운 빠져나갈 길. { r 방향, d 거리 }
export function wayOut(list, x, z) {
  let best = null;
  for (let i = 0; i < 16; i++) {
    const r = (i / 16) * Math.PI * 2, sx = Math.sin(r), sz = Math.cos(r);
    for (let d = 0.4; d <= SHY.far && (!best || d < best.d); d += 0.4) if (!list.some((g) => inShape(g, x + sx * d, z + sz * d))) { best = { r, d }; break; }
  }
  return best;
}

// c: { dangers, x, z, clock, light, me, take, late 구르기가 통하는 가장 이른 때(초), since 마지막으로 구른 뒤 지난 초, roll 구르기를 켰나, sta, cost,
//      lag 내 걸음이 서버에 닿기까지(초), busy 지금 하던 동작에서 풀려날 때까지(초) }
//   → { roll: 방향 } | { walk: 방향 } | null
export function autoShy(c) {
  const { me, x, z } = c, hp = me.hp / Math.max(1, me.mhp), live = c.dangers.filter((g) => g.until - c.clock > 0.05 && !(g.h && g.h === c.light));
  const on = live.filter((g) => inShape(g, x, z)); if (!on.length) return null;
  // 곧 한꺼번에 맞을 피해를 더해서 구를지 정한다. 하나하나는 약해도 여럿이면 아프다
  const soon = on.filter((g) => g.until - c.clock < c.late + 0.36), sum = soon.reduce((n, g) => n + hurtOf(g, me, c.take), 0);
  const dire = sum * 1.1 >= hp, sore = dire || sum >= (hp < SHY.weak ? Math.min(SHY.low, hp / 3) : SHY.heavy), bad = on.filter((g) => dread(g, me, c.take));
  if (!bad.length && !sore) return null;
  const near = sore ? live : live.filter((g) => dread(g, me, c.take)), way = wayOut(near, x, z), left = Math.min(...(sore ? soon : bad).map((g) => g.until - c.clock));
  const need = way ? way.d / (c.speed || RUN_SPEED) + 0.14 + (c.lag || 0) + (c.busy || 0) : Infinity;
  if (need < left) return left - need < 0.4 ? { walk: way.r } : null;      // 아직 넉넉하면 조금 더 싸운다
  if (!sore || !c.roll || c.sta < c.cost || c.since < (dire ? SHY.dire : hp < SHY.weak ? SHY.tense : SHY.gap)) return null;       // 걸어서는 늦었고 구를 만큼은 아니다: 맞으면서 때린다
  if (left <= c.late || left >= c.late + 0.36) return null;
  // 구른 끝이 안전한 쪽으로. 없으면 가까운 길로
  let r = way?.r ?? 0;
  for (let i = 0; i < 16; i++) { const a = r + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 8); if (!near.some((g) => inShape(g, x + Math.sin(a) * DODGE.dist, z + Math.cos(a) * DODGE.dist))) { r = a; break; } }
  return { roll: r };
}
// 바깥에 서 있을 때, 그쪽으로 한 걸음 가면 아픈 자리로 들어서나
export const stepsInto = (c, dx, dz) => c.dangers.some((g) => g.until > c.clock + 0.05 && !(g.h && g.h === c.light) && dread(g, c.me, c.take) && !inShape(g, c.x, c.z) && inShape(g, c.x + dx * 0.8, c.z + dz * 0.8));

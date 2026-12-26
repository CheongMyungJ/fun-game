// 일일 의뢰와 출석 보상
import { dayKey, dailyOf, dailyBonus, pickOuting, OUTINGS, ATTENDANCE } from '../../shared/daily.js';
import { ITEMS } from '../../shared/items.js';
import { openLand } from '../../shared/world.js';
import { MAX_LEVEL } from '../../shared/constants.js';
import { canAddAll } from './inventory.js';
import { addXp, giveItems } from './rewards.js';
import { isInt, clamp } from './util.js';

export const newDaily = (day, lv, o = '', z = 3) => ({ day, lv, o, z, p: [0, 0, 0, 0], c: [0, 0, 0, 0], b: 0 });

export function sanitizeDaily(d) {
  if (!d || typeof d !== 'object' || !/^\d{4}-\d\d-\d\d$/.test(d.day)) return null;
  const nums = (a, max) => [0, 1, 2, 3].map((i) => clamp((Array.isArray(a) ? a[i] : 0) | 0, 0, max));
  return { day: d.day, lv: clamp(d.lv | 0, 1, MAX_LEVEL), o: typeof d.o === 'string' && Object.hasOwn(OUTINGS, d.o) ? d.o : '', z: Number.isInteger(d.z) ? clamp(d.z, 0, 3) : 3, p: nums(d.p, 9999), c: nums(d.c, 1), b: d.b ? 1 : 0 };
}
export function sanitizeAtt(a) {
  if (!a || typeof a !== 'object') return { day: '', n: 0 };
  return { day: typeof a.day === 'string' ? a.day.slice(0, 10) : '', n: Math.max(0, a.n | 0) };
}

export function attState(p, now) { return { n: p.att.n, can: p.att.day !== dayKey(now) }; }

// 날짜가 바뀌었으면 새 의뢰로. 바뀌었으면 true
export function rollDaily(p, now) {
  const day = dayKey(now);
  if (p.daily && p.daily.day === day) return false;
  p.daily = newDaily(day, p.lv, pickOuting(p, p.daily?.o), openLand(p.lv, p.q.done));
  return true;
}

export function dailyCredit(world, p, type, key, n) {
  const d = p.daily;
  if (!d) return;
  let changed = false;
  dailyOf(d).forEach((q, i) => {
    const o = q.obj;
    if (!(o.type === type ? (type !== 'kill' || o.target === key) && (!o.k || o.k === key) && !(type === 'dungeon' && key === 'hard') : o.type === 'killAny' && type === 'kill')) return;
    if (d.p[i] >= o.n) return;
    d.p[i] = Math.min(o.n, d.p[i] + n);
    changed = true;
    if (d.p[i] >= o.n) world.sys(p, `일일 의뢰 달성: ${q.name}`, 'good');
  });
  if (changed) world.sendDaily(p);
}

function give(world, p, r) {
  const items = (r.items || []).filter(([id]) => ITEMS[id]).map(([id, n]) => ({ id, n }));
  if (!canAddAll(p.inv, items)) { world.sys(p, '가방이 가득 차서 보상을 받을 수 없습니다.', 'warn'); return false; }
  const got = giveItems(world, p, items);
  p.gold += r.gold || 0;
  world.send(p, { t: 'loot', items: got, gold: r.gold || 0, xp: r.xp || 0 });
  world.sendGold(p);
  world.sendInv(p);
  return true;
}

export function handleDailyClaim(world, p, msg) {
  const d = p.daily;
  if (!d) return;
  const qs = dailyOf(d);
  if (msg.i === 'bonus') {
    if (d.b || qs.some((_, i) => !d.c[i])) return;
    if (!give(world, p, dailyBonus(d.lv))) return;
    d.b = 1;
  } else {
    if (!isInt(msg.i, 0, qs.length - 1) || d.c[msg.i]) return;
    const q = qs[msg.i];
    if (d.p[msg.i] < q.obj.n) return;
    if (!give(world, p, q.reward)) return;
    d.c[msg.i] = 1;
    world.sendDaily(p);
    addXp(world, p, q.reward.xp);
  }
  world.sendDaily(p);
  world.savePlayer(p);
}

export function handleAttClaim(world, p) {
  const day = dayKey(world.now);
  if (p.att.day === day) return;
  if (!give(world, p, ATTENDANCE[p.att.n % ATTENDANCE.length])) return;
  p.att = { day, n: p.att.n + 1 };
  world.sendDaily(p);
  world.savePlayer(p);
}

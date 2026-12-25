// 장비 자동 정리(shared/tidy.js): 설정을 바꾸고, 주운 것이나 가방에 있는 것을 한꺼번에 치운다
import { cleanTidy, tidies, tidyGain } from '../../shared/tidy.js';
import { addItem, canAddAll, cloneInv } from './inventory.js';

export function handleTidy(world, p, msg) {
  if (msg.set) { p.tidy = cleanTidy(msg.set); world.send(p, { t: 'tidy', tidy: p.tidy }); return; }
  if (!msg.now) return;
  const rule = cleanTidy(msg.now), inv = cloneInv(p.inv), out = [];
  for (let i = 0; i < inv.length; i++) if (tidies(rule, inv[i], p.eq, p.classId)) { out.push(inv[i]); inv[i] = null; }
  if (!out.length) return world.sys(p, '치울 장비가 없습니다.', 'info');
  const g = tidyGain(out, rule.how);
  if (!canAddAll(inv, g.items)) return world.sys(p, '가방이 가득 찼습니다.', 'warn');
  for (const it of g.items) addItem(inv, it.id, it.n);
  p.inv = inv; p.gold += g.gold;
  world.send(p, { t: 'tidy', tidy: p.tidy, done: { n: out.length, ...g } }); world.sendGold(p); world.sendInv(p);
}
// 몬스터가 떨군 것 가운데 바로 치울 것을 덜어 낸다. { keep, did: { n, gold, items } | null }
export function tidyLoot(p, items) {
  if (!(p.tidy?.r >= 0)) return { keep: items, did: null };
  const keep = [], out = []; for (const it of items) (tidies(p.tidy, it, p.eq, p.classId) ? out : keep).push(it);
  return out.length ? { keep, did: { n: out.length, ...tidyGain(out, p.tidy.how) } } : { keep, did: null };
}

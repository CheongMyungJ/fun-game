// 업적과 칭호: 세기, 보상 받기, 칭호 달기
import { DEEDS, DEED_BY_ID, PEAK_KEYS, titleOf } from '../../shared/deeds.js';
import { recalc } from './player.js';
import { giveItems } from './rewards.js';
import { canAddAll } from './inventory.js';
import { guildCredit } from './guild.js';

const KEYS = new Set(DEEDS.map((d) => d.key));
const BY_KEY = new Map();
for (const d of DEEDS) { if (!BY_KEY.has(d.key)) BY_KEY.set(d.key, []); BY_KEY.get(d.key).push(d); }

// { cnt: { [세는 값]: 수 }, got: [받은 업적 id], title: 달고 있는 칭호의 업적 id | '' }
export function sanitizeDeeds(raw) {
  const out = { cnt: {}, got: [], title: '' };
  if (!raw || typeof raw !== 'object') return out;
  for (const k of KEYS) { const v = Math.floor(raw.cnt?.[k]); if (v > 0) out.cnt[k] = Math.min(v, 1e9); }
  if (Array.isArray(raw.got)) for (const id of raw.got) if (DEED_BY_ID[id] && !out.got.includes(id)) out.got.push(id);
  if (titleOf(raw.title) && out.got.includes(raw.title)) out.title = raw.title;
  return out;
}

export function countDeed(world, p, key, n = 1) {
  guildCredit(world, p, key, n);
  if (!KEYS.has(key) || p.gone) return;
  const c = p.deeds.cnt, old = c[key] || 0;
  const v = PEAK_KEYS.has(key) ? Math.max(old, n) : old + n;
  if (v === old) return;
  c[key] = v;
  world.send(p, { t: 'cnt', k: key, v });
  for (const d of BY_KEY.get(key)) if (old < d.n && v >= d.n) world.send(p, { t: 'deed', s: 'done', id: d.id });
}

export function handleDeedClaim(world, p, msg) {
  const d = typeof msg.id === 'string' && Object.hasOwn(DEED_BY_ID, msg.id) ? DEED_BY_ID[msg.id] : null;
  if (!d || p.deeds.got.includes(d.id) || (p.deeds.cnt[d.key] || 0) < d.n) return;
  const items = d.reward.items.map(([id, n]) => ({ id, n }));
  if (!canAddAll(p.inv, items)) return world.sys(p, '가방이 가득 차서 보상을 받을 수 없습니다.', 'warn');
  p.deeds.got.push(d.id);
  const got = giveItems(world, p, items);
  p.gold += d.reward.gold;
  world.send(p, { t: 'loot', items: got, gold: d.reward.gold, xp: 0 });
  world.sendGold(p);
  world.sendInv(p);
  world.send(p, { t: 'deed', s: 'got', id: d.id });
  if (d.title && !p.title) setTitle(world, p, d.id);
  world.savePlayer(p);
}

function setTitle(world, p, id) {
  p.title = p.deeds.title = id;
  recalc(p);
  world.sendStats(p);
  world.send(p, { t: 'deed', s: 'title', id });
  world.sendNear(p, { t: 'look', id: p.id, ti: id }, p);
}
export function handleTitle(world, p, msg) {
  const id = msg.id === '' ? '' : typeof msg.id === 'string' && titleOf(msg.id) && p.deeds.got.includes(msg.id) ? msg.id : null;
  if (id !== null && id !== p.title) setTitle(world, p, id);
}

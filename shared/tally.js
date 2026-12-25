// 사냥 장부: 자동사냥을 켠 때부터 끌 때까지 잡은 것, 번 것, 쓴 것을 적는다. 화면만 쓰지만 셈은 따로 두어 시험한다
import { ITEMS } from './items.js';
import { sellValue, xpToNext } from './formulas.js';

export const TALLY = { again: 25000, sec: 40, kills: 4 };       // 잠깐 껐다 다시 켜면(again) 이어 적는다. 너무 짧은 사냥은 결과를 띄우지 않는다
const same = (a, b) => a.id === b.id && (a.r ?? -1) === (b.r ?? -1) && (a.u || '') === (b.u || '');

export const newTally = (at, me) => ({ at, end: 0, off: 0, lv: me.lv, xp0: me.xp || 0, xp: 0, coin: 0, sold: 0, tidy: 0, falls: 0, kills: {}, items: [], pots: {} });
export function tallyLoot(t, m) {
  if (m.m) t.kills[m.m] = (t.kills[m.m] || 0) + 1;
  t.coin += m.gold || 0; t.xp += m.xp || 0;
  if (m.tidy) { t.tidy += m.tidy.n; t.sold += m.tidy.gold || 0; }
  for (const it of m.items || []) { if (!ITEMS[it.id]) continue; const had = t.items.find((q) => same(q, it)); if (had) had.n += it.n || 1; else t.items.push({ ...it, n: it.n || 1 }); }
}
export const tallyPot = (t, id) => { t.pots[id] = (t.pots[id] || 0) + 1; };

// 귀한 것부터: 장비는 등급, 그다음 값
const rank = (it) => (ITEMS[it.id].type === 'equip' ? 1e7 * ((it.r || 0) + 1 + (it.u ? 3 : 0)) : 0) + sellValue(it);
export function tallySum(t, now, me) {
  const sec = Math.max(1, Math.round(((t.end || now) - t.at - t.off) / 1000)), kills = Object.values(t.kills).reduce((a, b) => a + b, 0);
  const pots = Object.values(t.pots).reduce((a, b) => a + b, 0), cost = Object.entries(t.pots).reduce((n, [id, k]) => n + (ITEMS[id]?.buy || 0) * k, 0);
  const goods = t.items.reduce((n, it) => n + sellValue(it) * it.n, 0), earn = t.coin + t.sold;
  const pct = me.lv === t.lv ? (t.xp / Math.max(1, xpToNext(me.lv))) * 100 : 0;
  return { sec, kills, xp: t.xp, pots, cost, goods, earn, net: earn - cost, all: earn + goods - cost, perMin: Math.round((earn + goods - cost) / Math.max(1, sec / 60)), up: me.lv - t.lv, pct, items: [...t.items].sort((a, b) => rank(b) - rank(a)), top: Object.entries(t.kills).sort((a, b) => b[1] - a[1]) };
}
export const worthShowing = (s) => s.kills >= TALLY.kills || (s.sec >= TALLY.sec && s.kills > 0);

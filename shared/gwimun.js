// 귀문: 내 힘에 맞는 단을 골라 여는 끝없는 도전. 레벨이 아니라 전투력(power.js)으로 세기를 정한다.
//   단마다 맞는 전투력이 정해져 있고 한 단에 8%씩 오른다. 몇 레벨이 들어가도 그 단의 세기는 같다.
//   문에서 쏟아지는 요괴를 쓰러뜨려 넋을 모으고, 가득 차면 나오는 문지기를 시간 안에 쓰러뜨린다. 빨리 닫을수록 여러 단이 한꺼번에 열린다.
//   같은 주에는 모두가 같은 자리에서 같은 요괴와 싸운다. 10·20·30단부터 그 주의 저주(curses.js)가 하나씩 얹힌다.
import { MONSTERS, wildDef } from './monsters.js';
import { GOGAE, GOGAE_BOSS, VENUES, TIGER, seeded } from './gogae.js';
import { recPower } from './power.js';
import { hourXp } from './pace.js';
import { weekKey } from './trial.js';
import { ITEMS } from './items.js';
import { UNIQUES, uniquesFor } from './gear.js';

export const GWI = {
  lv: 30, npc: 'shaman_beomgol', R: GOGAE.R, max: 200,
  base: 30000, up: 1.08,                              // 첫 단에 맞는 전투력, 한 단마다 곱하는 값
  sec: 300, readySec: 3.5, bossWait: 1.8, joinSec: 15, keepSec: 60, overSec: 90, riseSec: 5, fallCut: 15,      // fallCut: 쓰러질 때마다 줄어드는 시간(초)
  alive: 9, perAlive: 3, perHead: 0.62, fill: 1, eliteFill: 4, eliteEvery: 10,      // 한꺼번에 나와 있는 수, 사람마다 더, 요괴 하나가 채우는 넋(%), 몇 마리마다 정예
  mob: { hp: 0.1, atk: 0.34 }, boss: { hp: 6.5, atk: 0.6 },      // hp: 전투력에 곱하는 값, atk: 들판에서 그 전투력에 알맞은 요괴에 견준 몫
  carry: 3,                                           // 남의 힘으로 높은 단을 닫아도 내 단보다 이만큼 위의 상까지만 받는다
  daily: 3, board: 50,                                // 하루에 온전한 상을 받는 횟수, 순위에 남는 사람
};
export const gwiName = (n) => `${n}단`;
// 그 단에 맞는 전투력 / 그 전투력으로 여는 단
export function gwiPower(n) { const v = GWI.base * GWI.up ** (n - 1), q = v < 100000 ? 500 : v < 1e6 ? 1000 : 10000; return Math.round(v / q) * q; }
export function gwiStage(power) { let n = 1; while (n < GWI.max && gwiPower(n + 1) <= power) n++; return n; }
// 열 수 있는 가장 높은 단: 내 전투력에 맞는 단까지는 처음부터, 그 위는 앞 단을 닫아야
export const gwiOpen = (g, power) => Math.min(GWI.max, Math.max(1, g?.open || 1, gwiStage(power)));
// 남긴 시간만큼 여러 단이 열린다
export const gwiJump = (left) => (left >= GWI.sec * 0.5 ? 3 : left >= GWI.sec * 0.25 ? 2 : 1);

// ---------------------------------------------------------------- 이번 주의 귀문
const LORDS = [...GOGAE_BOSS.map(([m]) => m), TIGER];
const WOES = ['dry', 'haste', 'grudge', 'thorn', 'heavy', 'leak', 'paper'];
const mix = (list, rnd) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const WOE_AT = [10, 20, 30];
export function gwiWeek(wk) {
  const rnd = seeded('gwimun:' + wk), v = VENUES[Math.floor(rnd() * VENUES.length)], more = mix([...new Set(VENUES.filter((q) => q.land === v.land).flatMap((q) => q.mons))].filter((m) => !v.mons.includes(m)), rnd);
  return { wk, v, kinds: [...v.mons, ...more.slice(0, 2)], lords: mix(LORDS, rnd), woes: mix(WOES, rnd).slice(0, WOE_AT.length) };
}
export const lordOf = (W, n) => W.lords[(n - 1) % W.lords.length];
export const woesOf = (W, n) => Object.fromEntries(W.woes.filter((_, i) => n >= WOE_AT[i]).map((id) => [id, 1]));

// 그 단의 요괴. 들판의 요괴는 제 레벨의 권장 전투력에 맞춰져 있으므로, 그 비로 단의 전투력까지 끌어올린다. 방어가 단단한 것은 체력을 덜어 쓰러지는 데 드는 품을 고르게 한다
const r0 = (v) => Math.max(1, Math.round(v));
const tough = (M) => 1 + M.def / 50;
export function gwiDef(id, n, lv, { heads = 1, boss = false } = {}) {
  const M = MONSTERS[id], W = wildDef(M), P = gwiPower(n), K = boss ? GWI.boss : GWI.mob, head = 1 + GWI.perHead * (heads - 1);
  return { ...W, lv, hp: r0((K.hp * P * head) / tough(M)), atk: r0((W.atk / recPower(M.lv)) * P * K.atk), aggro: 99, leash: 999, scaled: `gwi${n}:${lv}:${heads}` };
}
export const gwiCap = (heads) => GWI.alive + GWI.perAlive * (heads - 1);

// ---------------------------------------------------------------- 넋불: 정예가 쓰러진 자리에 남는다. 닿으면 함께 싸우는 모두가 힘을 얻는다
export const FLAMES = {
  fire: { name: '성난 넋불', line: '공격력이 크게 오릅니다', c: '#ff6a3c', c2: '#ffd08a', sec: 10, buff: { atk: 0.5 } },
  wind: { name: '바쁜 넋불', line: '기술이 모두 돌아오고 더 빨리 찹니다', c: '#4ad8c8', c2: '#d8fff4', sec: 10, buff: { cdr: 0.35, sta: 1 } },
  moon: { name: '고운 넋불', line: '체력과 내공을 되찾습니다', c: '#8ab4ff', c2: '#eef4ff', sec: 8, buff: { def: 0.5 }, heal: 0.5 },
};
export const FLAME_IDS = Object.keys(FLAMES);
export const FLAME = { rad: 1.7, stay: 20 };

// ---------------------------------------------------------------- 상
export const TOKEN = '귀문패';
const legendP = (n) => Math.min(0.35, 0.06 + 0.007 * n);
export const gwiLegend = legendP;
// full: 오늘의 몫이 남았다
export function gwiPay(n, lv, full) {
  return full ? { xp: r0(hourXp(lv) * 0.12 * (1 + 0.01 * n)), gold: r0(900 + 110 * n), tok: 6 + Math.floor(n / 2), gear: true, items: [['essence', 10 + n], ...(n >= 10 ? [['star_iron', n >= 25 ? 2 : 1]] : [])] }
    : { xp: r0(hourXp(lv) * 0.03), gold: r0(200 + 25 * n), tok: 2, gear: false, items: [['essence', 2 + Math.floor(n / 5)]] };
}
// 이제껏 닫은 가장 높은 단을 넘어섰을 때 한 단마다 더 받는 패
export const gwiNewTok = (n, best) => Math.min(60, Math.max(0, n - best) * 5);
// 한 주에 닫은 가장 높은 단의 상(다음 주에 받는다)
export function gwiWeekPay(n) {
  if (n < 1) return null;
  return { gold: 1000 * n, tok: 10 + 2 * n, items: [['essence', 10 + n * 5], ['jade', 1 + Math.floor(n / 3)], ...(n >= 6 ? [['star_iron', Math.floor(n / 6)]] : [])] };
}
// 처음으로 그 단을 닫았을 때 한 번
export const GWI_FIRST = [
  { n: 5, items: [['stone_w', 10], ['stone_a', 10]] }, { n: 10, items: [['star_iron', 4], ['jade', 10]] }, { n: 15, items: [['geumjul', 4]] }, { n: 20, items: [['star_iron', 10]] },
  { n: 25, items: [['c_back_gwi', 1]] }, { n: 30, items: [['star_iron', 20], ['geumjul', 8]] }, { n: 40, items: [['star_iron', 40]] }, { n: 50, items: [['star_iron', 60], ['geumjul', 20]] },
];
export const GWI_SHOP = [
  { id: 'essence', n: 30, tok: 8 }, { id: 'jade', n: 3, tok: 8 }, { id: 'stone_w', n: 6, tok: 10 }, { id: 'stone_a', n: 6, tok: 10 }, { id: 'star_iron', n: 1, tok: 14 }, { id: 'geumjul', n: 1, tok: 16 },
];
// 전설 장비의 고유 능력을 고른 것으로 바꾼다. 보물과 꿈쇠처럼 제 능력이 정해진 것은 바꾸지 않는다
export const CARVE = { tok: 90, gold: 20000 };
export const canCarve = (it) => { const d = ITEMS[it?.id]; return d?.type === 'equip' && !d.relic && it.r >= 4 && !!UNIQUES[it.u]; };
export const carveList = (it) => uniquesFor(ITEMS[it.id].slot).filter((u) => u !== it.u);

// ---------------------------------------------------------------- 저장
// best 가장 높이 닫은 단, open 열린 단, wk·wn·ws 이번 주와 그 주의 최고 단·시간(초), last 지난주 최고(상을 아직 안 받았으면), day·dn 오늘 받은 온전한 상, ms 처음 상(비트), tok 귀문패, t 모두 닫은 수
export function cleanGwi(d) {
  const int = (v, m) => Math.max(0, Math.min(m, Math.floor(Number(v) || 0))), str = (v) => (typeof v === 'string' ? v.slice(0, 10) : '');
  return { best: int(d?.best, GWI.max), open: Math.max(1, int(d?.open, GWI.max)), wk: str(d?.wk), wn: int(d?.wn, GWI.max), ws: int(d?.ws, 999), last: int(d?.last, GWI.max), day: str(d?.day), dn: int(d?.dn, 99), ms: int(d?.ms, 65535), tok: int(d?.tok, 1e6), t: int(d?.t, 1e7) };
}
export function rollGwiWeek(g, now) { const wk = weekKey(now); if (g.wk === wk) return false; g.last = g.wk ? Math.max(g.last, g.wn) : 0; g.wk = wk; g.wn = 0; g.ws = 0; return true; }
export const gwiLeft = (g, day) => Math.max(0, GWI.daily - (g.day === day ? g.dn : 0));
export const gwiBetter = (a, b) => b.k - a.k || a.s - b.s || a.at - b.at;

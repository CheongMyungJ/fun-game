// 마을 납품: 날마다 마을마다 셋씩 부탁이 붙는다. 들어주면 값과 단골 점수를 받고, 단골이 될수록 물건값이 싸지고 선물이 온다
// 진상: 가장 잘된 물건만 골라 궤 하나를 채워 올린다(하루 둘)
import { TOWNS, NPCS, NODE_TYPES, SPAWNS, generateNodes, landNo } from './world.js';
import { ITEMS, RECIPES, SHOPS, FISH_TABLE } from './items.js';
import { MONSTERS } from './monsters.js';
import { BREWS } from './brew.js';
import { CROPS } from './home.js';
import { POT_IDS, POTS, potItem } from './clay.js';
import { BUG_IDS, BUGS, bugItem } from './bugs.js';
import { FISH_IDS, FISH_RANK } from './fishing.js';

export const ORDER = { per: 3, pay: 1.7, all: 1.25, lv: 4 };      // pay: 가게에 파는 값의 몇 배, all: 셋을 다 들어준 날의 덤
export const orderTowns = (lv) => TOWNS.filter((t) => lv >= [ORDER.lv, 29, 36, 40][landNo(t.z)]);

// 부탁거리 [물건, 솜씨, 필요한 솜씨 레벨, 수, 마을 갈래(없으면 어디나)]
const o = (id, k, lv, n, at) => ({ id, k, lv, n, at });
const POOL = [
  o('ssuk', 'gather', 1, 12), o('insam', 'gather', 3, 5), o('yeongji', 'gather', 6, 3), o('pine_log', 'gather', 1, 10), o('bamboo', 'gather', 3, 8), o('iron_ore', 'gather', 1, 10), o('copper_ore', 'gather', 4, 7), o('jade', 'gather', 7, 3),
  o('birch_log', 'gather', 9, 8), o('seolsam', 'gather', 10, 3), o('ice_crystal', 'gather', 11, 4), o('susu', 'gather', 12, 5), o('star_jade', 'gather', 13, 4), o('star_flower', 'gather', 13, 4), o('silver_log', 'gather', 13, 5),
  o('iron_ingot', 'craft', 1, 4), o('copper_ingot', 'craft', 3, 3), o('stone_a', 'craft', 2, 1),
  o('crucian', 'fish', 1, 4), o('carp', 'fish', 1, 3), o('mackerel', 'fish', 3, 4, 'naru'), o('seabream', 'fish', 5, 3, 'naru'), o('squid', 'fish', 4, 3, 'naru'), o('eel', 'fish', 6, 2), o('bingeo', 'fish', 8, 4, 'hin'), o('sancheoneo', 'fish', 10, 3, 'hin'), o('salmon', 'fish', 11, 2, 'hin'), o('star_minnow', 'fish', 13, 4, 'star'), o('silver_bung', 'fish', 14, 3, 'star'),
  o('food_fish', 'cook', 1, 4), o('food_ssuk', 'cook', 1, 4), o('food_insam', 'cook', 3, 3), o('food_kimchi', 'cook', 4, 3), o('food_jeon', 'cook', 5, 3), o('food_hobak', 'cook', 6, 3), o('food_bibim', 'cook', 9, 2), o('food_jjigae', 'cook', 7, 2), o('food_jorim', 'cook', 10, 2), o('food_gomtang', 'cook', 11, 2, 'hin'), o('food_susu', 'cook', 13, 2, 'susu'), o('food_starcake', 'cook', 16, 1, 'star'),
  o('dr_makgeolli', 'brew', 2, 2), o('doenjang', 'brew', 4, 2), o('food_kimjang', 'brew', 6, 2), o('gochujang', 'brew', 8, 2), o('dr_insamju', 'brew', 11, 1), o('dr_gamsik', 'brew', 15, 1), o('dr_seolju', 'brew', 19, 1), o('dr_byeolju', 'brew', 24, 1),
  ...POT_IDS.map((k) => o(potItem(k), 'clay', POTS[k].lv, POTS[k].lv < 7 ? 2 : 1)),
  ...BUG_IDS.filter((k) => BUGS[k].rank === 0).map((k) => o(bugItem(k), 'bug', [1, 8, 12, 14][BUGS[k].land], BUGS[k].land ? 1 : 2, ['', 'hin', 'susu', 'star'][BUGS[k].land] || undefined)),
];
export const ORDER_IDS = [...new Set(POOL.map((x) => x.id))];
const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
// 이 사람이 지금 구할 수 있는 물건인가: 갈 수 있는 땅(land), 집의 텃밭(home), 솜씨(life)를 따져 재료의 재료까지 본다
const FISH_LAND = { lake: 0, river: 0, marsh: 0, sea: 0, ice: 1, cold: 1, star: 3 }; let nodeLand = null;
export function canGet(id, who, seen = []) {
  if (seen.includes(id)) return false; const { lv, land, home, life } = who, sk = (k) => life[k]?.lv || 1, all = (l) => l.every((i) => canGet(i, who, [...seen, id]));
  if (!nodeLand) { nodeLand = {}; for (const n of generateNodes()) { const it = NODE_TYPES[n.type].item; nodeLand[it] = Math.min(nodeLand[it] ?? 9, landNo(n.z)); } }
  if (NPCS.some((n) => n.shop && landNo(n.z) <= land && SHOPS[n.shop]?.includes(id))) return true;
  if (nodeLand[id] <= land && Object.values(NODE_TYPES).some((t) => t.item === id && sk('gather') >= t.lv)) return true;
  if (SPAWNS.some((s) => landNo(s.z) <= land && MONSTERS[s.m].lv <= lv + 3 && !MONSTERS[s.m].boss && MONSTERS[s.m].drops?.some((d) => d.id === id))) return true;
  if (home && Object.values(CROPS).some((c) => (c.item === id || c.more?.[0] === id) && sk('gather') >= c.lv)) return true;
  if (Object.entries(FISH_TABLE).some(([k, l]) => FISH_LAND[k] <= land && l.some((f) => f[0] === id))) return true;
  if (POT_IDS.some((k) => potItem(k) === id && sk('clay') >= POTS[k].lv) || BUG_IDS.some((k) => bugItem(k) === id && BUGS[k].land <= land)) return true;
  return RECIPES.some((r) => r.out.id === id && sk(r.life) >= r.lv && all(r.in.filter((i) => i.id).map((i) => i.id))) || Object.values(BREWS).some((b) => b.out === id && sk('brew') >= b.lv && all(Object.keys(b.in)));
}
// 그날 그 마을의 부탁 셋 [[물건, 수, 들어줬나]…]. 내 솜씨로 그 땅에서 구할 수 있고, 서로 다른 솜씨에서 하나씩 나온다
export function makeOrders(day, town, life, who, { lv = 50, home = true } = {}) {
  const r = rng(hash(`${day}:${town}:${who}`)), out = [], used = new Set();
  const at = { lv, home, life, land: landNo(TOWNS.find((t) => t.id === town).z) }, can = (x) => (!x.at || x.at === town) && (life[x.k]?.lv || 1) >= x.lv && canGet(x.id, at);
  while (out.length < ORDER.per) {
    let list = POOL.filter((x) => can(x) && !used.has(x.k)); if (!list.length) list = POOL.filter((x) => can(x) && !out.some((y) => y[0] === x.id)); if (!list.length) break;
    const ks = [...new Set(list.map((x) => x.k))], k = ks[Math.floor(r() * ks.length)], same = list.filter((x) => x.k === k).sort((a, b) => b.lv - a.lv).slice(0, 7), x = same[Math.floor(r() * same.length)];
    used.add(k); out.push([x.id, Math.max(1, Math.round(x.n * (0.8 + r() * 0.5))), 0]);
  }
  return out;
}
export const skillOf = (id) => POOL.find((x) => x.id === id)?.k || 'gather';
export const orderLv = (id) => POOL.find((x) => x.id === id)?.lv || 1;
export function orderPay(id, n) { const v = ITEMS[id].value * n, lv = orderLv(id); return { gold: Math.round(v * ORDER.pay + 20 + lv * 12), xp: 24 + lv * lv * 1.6 + lv * 10, pt: 8 + Math.min(12, Math.floor(lv / 2)) }; }

// 단골: 마을마다 쌓이는 점수. off 물건값 할인, gift 그 단계에 처음 이른 날의 선물
export const FRIEND = [
  { at: 0, name: '낯선 손님', off: 0 }, { at: 60, name: '낯익은 얼굴', off: 0.03, gift: [['honey', 3], ['stone_w', 2], ['stone_a', 2]] }, { at: 200, name: '단골', off: 0.06, gift: [['essence', 30], ['geumjul', 1]] },
  { at: 500, name: '이웃사촌', off: 0.09, gift: [['essence', 60], ['geumjul', 2], ['sansam', 1]] }, { at: 1100, name: '한식구', off: 0.12, gift: [['essence', 120], ['geumjul', 4], ['c_back_jige', 1]] },
];
export const friendRank = (pt) => { let r = 0; while (r + 1 < FRIEND.length && pt >= FRIEND[r + 1].at) r++; return r; };
export const friendOff = (pt) => FRIEND[friendRank(pt || 0)].off;
export const priceAt = (buy, pt) => Math.max(1, Math.round(buy * (1 - friendOff(pt))));

// ---------------------------------------------------------------- 진상: 물건마다 매긴 점수로 궤 하나(100)를 채운다
export const TRIBUTE = { full: 100, day: 2, lv: 10, kinds: 3 };
const TV = {
  ...Object.fromEntries(POT_IDS.map((k) => [potItem(k, 1), 14 + Math.round(POTS[k].lv * 1.5)])), ...Object.fromEntries(BUG_IDS.filter((k) => BUGS[k].rank).map((k) => [bugItem(k), (BUGS[k].rank === 2 ? 60 : 18) + BUGS[k].land * 6])),
  ...Object.fromEntries(FISH_IDS.filter((k) => FISH_RANK[k]).map((k) => [k, FISH_RANK[k] === 2 ? 60 : 16])),
  dr_insamju: 12, dr_gamsik: 16, dr_seolju: 20, dr_byeolju: 26, dr_sansamju: 50, food_feast: 10, food_sansam: 22, food_daltteok: 16, food_starstew: 22, food_gangjeong: 14, food_sujeonggwa: 14, sansam: 30, clear_quartz: 26, thunder_wood: 26, pearl: 30,
};
export const tributeOf = (id) => TV[id] || 0;
export const TRIBUTE_IDS = Object.keys(TV);
// 서로 다른 물건 셋 이상으로 채운다. 넘친 점수는 버려진다
export const tributeSum = (list) => list.reduce((a, [id, n]) => a + tributeOf(id) * n, 0);
export const tributeOk = (list) => tributeSum(list) >= TRIBUTE.full && new Set(list.map((x) => x[0])).size >= TRIBUTE.kinds;
export function tributeGift(lv, rnd = Math.random) {
  const items = [['essence', 12 + Math.floor(lv * 0.8)], [rnd() < 0.5 ? 'stone_w' : 'stone_a', 2 + Math.floor(lv / 10)]];
  if (rnd() < 0.4) items.push(['geumjul', 1]);
  return { gold: 400 + lv * lv * 5, items };
}
export const cleanOrders = (raw) => {
  const out = { d: typeof raw?.d === 'string' ? raw.d.slice(0, 12) : '', o: {}, pt: {}, g: {}, tr: Math.max(0, Math.min(TRIBUTE.day, raw?.tr | 0)), sent: Math.max(0, raw?.sent | 0) };
  for (const t of TOWNS) {
    const l = raw?.o?.[t.id]; if (Array.isArray(l)) out.o[t.id] = l.slice(0, ORDER.per).filter((x) => Array.isArray(x) && ORDER_IDS.includes(x[0]) && Number.isInteger(x[1]) && x[1] > 0 && x[1] < 100).map((x) => [x[0], x[1], x[2] ? 1 : 0]);
    const v = Math.floor(Number(raw?.pt?.[t.id]) || 0); if (v > 0) out.pt[t.id] = Math.min(1e6, v); const g = raw?.g?.[t.id] | 0; if (g > 0) out.g[t.id] = Math.min(FRIEND.length - 1, g);
  }
  return out;
};

// 강화: 화로에 사는 불꽃 도깨비 '불똥이'가 실패를 먹고 자란다. 그 불기운(정성)이 셀수록 다음 두드림이 잘 된다.
//   +5 까지는 반드시 되고, +10 까지는 실패해도 장비가 상하지 않는다. 별빛 장비(열째 단계)는 그 너머 '범의 다섯 깨움'이 있다.
//   깨움에서는 실패하면 반은 한 단계 물러난다(한 번 눈뜬 범은 다시 잠들지 않으므로 +11 아래로는 내려가지 않는다). 금줄을 두르면 물러나지 않지만, 맨손으로 두드리면 실패가 두 배로 쌓인다.
//   성공하면 불똥이가 힘을 써서 정성이 반으로 준다.
//   드는 영석은 장비의 단계가 높을수록 많아진다. 가게의 영석은 날마다 몇 개뿐이고, 우두머리는 그날 처음 잡을 때 재료를 온전히 내놓는다.
//   캐릭터에 남는 기록 p.fg = { s: 정성, m: 먹다 남은 것, jar: [단지마다 담아 둔 정성], n: 여태 실패한 수, d: 날, b: { 물건: 오늘 산 수 }, k: { 우두머리: 오늘 잡은 수 } }
import { ITEMS } from './items.js';

export const FORGE = {
  safe: 5, max: 10, tier: 10, top: 15, cap: 0.85, keep: 0.5, fall: 0.5, bare: 2,          // cap: 정성이 아무리 많아도 이 확률까지
  per: 0.06, over: 0.012,                                  // 정성 하나마다 처음 확률의 6%씩, 알맞은 양을 넘으면 1.2%씩
  jars: 3, jarGold: 400, feedMax: 12, sMax: 300,
  again: 0.25,                                             // 그날 이미 잡은 우두머리가 내놓는 강화 재료의 몫
  beat: [900, 1650, 2350], perfect: 70, good: 170, hot: [1, 1.03, 1.07],      // 망치질: 맞출 때(ms), 딱 맞음·맞음의 너비, 그때마다 확률에 곱하는 값
};
//               +1 … +5         +6    +7    +8   +9    +10    눈뜬  웅크린  뛰어오른 포효하는 산군의
const BASE = [1, 1, 1, 1, 1, 0.36, 0.27, 0.19, 0.13, 0.095, 0.085, 0.06, 0.04, 0.025, 0.014];
const SOFT = [0, 0, 0, 0, 0, 10, 15, 20, 28, 36, 40, 50, 65, 85, 115];         // 알맞은 정성: 여기까지는 크게, 그 뒤로는 조금씩 오른다
const GAIN = [0, 0, 0, 0, 0, 1, 1, 2, 2, 3, 4, 5, 6, 8, 10];                    // 실패하면 불똥이가 먹는 정성
const STONE = [1, 1, 2, 2, 3, 3, 5, 7, 9, 12, 13, 15, 17, 19, 22];
const GRADE = [1, 1, 1, 1.1, 1.2, 1.3, 1.45, 1.6, 1.8, 2, 2];                  // 장비의 단계마다 영석에 곱하는 값
const STAR = [2, 3, 4, 6, 9];                                                  // 깨움마다 드는 별쇠
const ROPE = [0, 0, 2, 3, 5];                                                  // 물러나지 않으려면 두를 금줄
// 한 단계마다 능력치에 더하는 몫. 깨움은 걸음이 크다
const MUL = [0, 0.08, 0.16, 0.24, 0.32, 0.4, 0.48, 0.56, 0.64, 0.72, 0.8, 0.9, 1.01, 1.13, 1.27, 1.45];
export const enhMul = (e) => 1 + (MUL[e] ?? MUL[FORGE.top]);

// 범의 다섯 깨움. say: 깨어날 때의 한마디, c: 빛깔
export const WAKES = [
  { name: '눈뜬', c: '#8fe6ff', say: '쇠 속에서 범이 눈을 떴다' },
  { name: '웅크린', c: '#7fffc4', say: '범이 몸을 낮추고 숨을 고른다' },
  { name: '뛰어오른', c: '#ffd76a', say: '범이 쇠를 박차고 뛰어올랐다' },
  { name: '포효하는', c: '#ff8f5a', say: '범의 소리에 화로의 불이 누웠다' },
  { name: '산군의', c: '#ff5a8a', say: '산군이 이 쇠를 제 것으로 삼았다' },
];
export const wakeOf = (e) => (e > FORGE.max ? WAKES[Math.min(e, FORGE.top) - FORGE.max - 1] : null);
export const maxEnhance = (id) => (ITEMS[id]?.tier >= FORGE.tier ? FORGE.top : FORGE.max);

// 정성 s 일 때 e 에서 e+1 로 갈 확률
export function forgeChance(e, s = 0) {
  if (BASE[e] >= 1) return 1;
  const a = Math.min(s, SOFT[e]), b = Math.max(0, s - SOFT[e]);
  return Math.min(FORGE.cap, BASE[e] * (1 + a * FORGE.per + b * FORGE.over));
}
// 실패했을 때 내려갈 단계 / 성공했을 때 남는 정성
export const fallTo = (e) => (e > FORGE.max + 1 ? e - 1 : e);
export const afterWin = (e, s) => (BASE[e] >= 1 ? s : Math.floor(s * FORGE.keep));
export const softOf = (e) => SOFT[e] || 0;
// inst 를 한 번 두드릴 때의 모든 것. 끝까지 오른 것이면 null
export function forgeInfo(inst, s = 0) {
  const def = ITEMS[inst?.id], e = inst?.e || 0;
  if (!def || def.type !== 'equip' || e >= maxEnhance(inst.id)) return null;
  const w = e - FORGE.max;
  return {
    e, chance: forgeChance(e, s), base: BASE[e], soft: SOFT[e], gain: GAIN[e], stone: def.slot === 'weapon' ? 'stone_w' : 'stone_a', n: Math.ceil(STONE[e] * GRADE[def.tier] - 1e-6),
    gold: Math.round(40 * (e + 1) * def.tier * (1 + Math.max(0, def.tier - 2) * 0.25)) * (w >= 0 ? 3 : 1), star: w >= 0 ? STAR[w] : 0, rope: w >= 0 ? ROPE[w] : 0, wake: w >= 0 ? WAKES[w] : null,
  };
}
// 망치질 h(누른 때들)의 솜씨: 0 빗나감 | 1 맞음 | 2 딱 맞음, 그리고 확률에 곱하는 값
export const judgeHit = (off) => { const a = Math.abs(off); return a <= FORGE.perfect ? 2 : a <= FORGE.good ? 1 : 0; };
export function hammer(h) {
  const q = FORGE.beat.map((b, i) => (Number.isFinite(h?.[i]) ? judgeHit(h[i] - b) : 0));
  return { q, mul: q.reduce((m, k) => m * FORGE.hot[k], 1) };
}

// ---------------------------------------------------------------- 불똥이
export const newForge = () => ({ s: 0, m: 0, jar: [], n: 0, d: '', b: {}, k: {} });
const int = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v)) || 0));
const tally = (o) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k, v]) => /^\w{1,24}$/.test(k) && Number.isInteger(v) && v > 0).slice(0, 40).map(([k, v]) => [k, Math.min(v, 999)]));
export const cleanForge = (raw) => ({ s: int(raw?.s, FORGE.sMax), m: int(raw?.m, 999), jar: (Array.isArray(raw?.jar) ? raw.jar : []).slice(0, FORGE.jars).map((v) => int(v, FORGE.sMax)), n: int(raw?.n, 1e7),
  d: /^\d{4}-\d{2}-\d{2}$/.test(raw?.d) ? raw.d : '', b: tally(raw?.b), k: tally(raw?.k) });
// 장비 한 점의 먹이 값과, 정성 하나를 올리는 데 드는 먹이
export const feedValue = (inst) => { const d = ITEMS[inst?.id]; return d?.type === 'equip' && !d.relic ? d.tier * ((inst.r || 0) + 1) + (inst.e || 0) * 2 : 0; };
export const feedNeed = (s) => 6 + s * 2;
// 먹이 v 를 먹인다(fg 를 고친다). 오른 정성의 수
export function feed(fg, v) {
  let up = 0; fg.m += v;
  while (fg.s < FORGE.feedMax && fg.m >= feedNeed(fg.s)) { fg.m -= feedNeed(fg.s); fg.s++; up++; }
  if (fg.s >= FORGE.feedMax) fg.m = 0;
  return up;
}
// 불똥이의 몸집: 0 가물가물 | 1 | 2 | 3 | 4 파랗게 타오름
export const flameSize = (s) => (s >= 90 ? 4 : s >= 45 ? 3 : s >= 20 ? 2 : s >= 6 ? 1 : 0);
export const jarCost = (s) => FORGE.jarGold + s * 60;

// ---------------------------------------------------------------- 강화 재료가 들어오는 길
// 날이 바뀌었으면 오늘 산 수와 잡은 수를 비운다
export function rollForge(fg, day) { if (fg.d === day) return false; fg.d = day; fg.b = {}; fg.k = {}; return true; }
// 가게가 한 사람에게 하루에 파는 수. 영석은 레벨이 높을수록 비싸다
export const SHOP_DAY = { stone_w: 5, stone_a: 8, geumjul: 2 };
export const shopLeft = (fg, id, day) => (SHOP_DAY[id] ? Math.max(0, SHOP_DAY[id] - ((fg.d === day && fg.b[id]) || 0)) : Infinity);
export const shopPrice = (def, lv) => (def.type === 'stone' ? Math.round((def.buy * Math.max(1, Math.pow(lv / 10, 1.6))) / 10) * 10 : def.buy);
// 우두머리가 내놓는 재료: 그날 n 번째(0부터) 잡은 것이면 얼마나 줄어드나. 소수는 운에 맡긴다
export const FORGE_MATS = { stone_w: 1, stone_a: 1, star_iron: 1 };
export const againN = (n, had, rnd = Math.random) => (had > 0 ? Math.floor(n * FORGE.again + rnd()) : n);

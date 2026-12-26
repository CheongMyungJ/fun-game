// 깨달음: 마지막 레벨에 이른 뒤의 성장. 넘치는 경험치가 차오르면 깨달음 한 점이 되고, 여섯 갈래 길에 놓는다.
//   모두 채울 수는 없으므로 무엇을 먼저 걸을지 고른다. 싸우지 않을 때는 언제든 거저 되돌린다.
//   p.ins = { x: 다음 한 점까지 모인 경험치, n: 이제까지 얻은 점, s: { 길: 놓은 점 } }
import { MAX_LEVEL } from './constants.js';

export const INSIGHT = { lv: MAX_LEVEL, max: 90, road: 20, base: 3600000, up: 84000, steps: [10, 20] };
// per: 한 점마다, at: 10점·20점에 이르면 더해지는 깨침
export const ROADS = {
  blade: { name: '칼날의 길', c: '#ff8a6a', ic: 'c_swordsman', line: '더 세게 벤다', per: { atk: 0.005 }, at: [{ boss: 0.03 }, { critd: 0.1 }] },
  rock: { name: '바위의 길', c: '#c8a878', ic: 'sw_parry', line: '더 오래 버틴다', per: { mhp: 0.008 }, at: [{ def: 0.05 }, { regen: 10 }] },
  spark: { name: '번개의 길', c: '#ffd75a', ic: 't_bolt', line: '한 번에 크게 친다', per: { critd: 0.01 }, at: [{ crit: 0.015 }, { crit: 0.025 }] },
  wind: { name: '바람의 길', c: '#7fe0c0', ic: 'b_wind', line: '쉬지 않고 움직인다', per: { sta: 0.01 }, at: [{ basic: 0.05 }, { cdr: 0.03 }] },
  spring: { name: '샘물의 길', c: '#6ab8ff', ic: 'water', line: '기술이 마르지 않는다', per: { mpr: 0.015 }, at: [{ skill: 0.05 }, { leech: 0.01 }] },
  luck: { name: '복의 길', c: '#ffb0d0', ic: 'purse', line: '좋은 것이 따라온다', per: { gold: 0.01, luck: 0.01 }, at: [{ luck: 0.05 }, { gold: 0.15 }] },
};
export const ROAD_IDS = Object.keys(ROADS);

// n 점을 얻은 뒤 다음 한 점에 드는 경험치
// 한 점에 한 시간 반치 사냥에서 시작해, 마지막 점은 네 시간 반치다(하루 세 시간이면 아흔 점에 한 달 남짓)
export const insightCost = (n) => INSIGHT.base + INSIGHT.up * n;
export const oldInsight = (n) => 60000 + 5000 * n;      // 예전 값(옛 저장을 옮길 때)
export const insightSpent = (ins) => ROAD_IDS.reduce((s, k) => s + (ins?.s?.[k] || 0), 0);
// 끝 레벨이거나, 끝이 더 낮던 때에 얻어 둔 깨달음이 있으면 길을 볼 수 있다
export const insightOpen = (lv, ins) => lv >= INSIGHT.lv || (ins?.n || 0) > 0;
export const insightLeft = (ins) => (ins?.n || 0) - insightSpent(ins);

const int = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v)) || 0));
export function cleanInsight(raw) {
  const out = { x: 0, n: int(raw?.n, INSIGHT.max), s: {} };
  out.x = out.n >= INSIGHT.max ? 0 : int(raw?.x, insightCost(out.n) - 1);
  let left = out.n;
  for (const k of ROAD_IDS) { const v = Math.min(left, int(raw?.s?.[k], INSIGHT.road)); if (v) { out.s[k] = v; left -= v; } }
  return out;
}
// 경험치를 부어 넣는다(ins 를 고친다). 새로 얻은 점의 수
export function feedInsight(ins, xp) {
  if (!(xp > 0) || ins.n >= INSIGHT.max) return 0;
  let got = 0; ins.x += Math.floor(xp);
  while (ins.n < INSIGHT.max && ins.x >= insightCost(ins.n)) { ins.x -= insightCost(ins.n); ins.n++; got++; }
  if (ins.n >= INSIGHT.max) ins.x = 0;
  return got;
}
// 길 하나에 v 점을 놓았을 때 / 모든 길의 능력 배율
export function roadMods(k, v) {
  const r = ROADS[k], out = {}, add = (o, m = 1) => { for (const [a, b] of Object.entries(o)) out[a] = (out[a] || 0) + b * m; };
  add(r.per, v); INSIGHT.steps.forEach((n, i) => { if (v >= n) add(r.at[i]); });
  return out;
}
export function insightMods(ins) {
  const out = {};
  for (const k of ROAD_IDS) { const v = ins?.s?.[k]; if (v) for (const [a, b] of Object.entries(roadMods(k, v))) out[a] = (out[a] || 0) + b; }
  return out;
}

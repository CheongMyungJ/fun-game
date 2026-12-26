// 산군의 시련: 1~4명이 외딴 제단에서 층마다 몰려오는 요괴와 겨룬다. 다섯 층마다 우두머리, 층을 넘을 때마다 가호 하나.
import { MONSTERS, MONSTER_IDS } from './monsters.js';
import { xpScale } from './formulas.js';
import { hourXp } from './pace.js';
import { ITEMS } from './items.js';

export const TRIAL = {
  minLv: 5, maxFloor: 50, step: 5,
  floorSec: 90, bossSec: 180,      // 제한 시간(초)
  joinSec: 15, startSec: 3, pickSec: 25, keepSec: 60,   // keepSec: 접속이 끊긴 사람을 기다리는 시간
  hpPerPlayer: 0.6,                // 함께하는 사람 한 명당 몬스터 체력 가산
};
// 층의 몬스터 레벨
export const floorLevel = (f) => Math.round(2 + f * 1.15);
// 층이 오를수록 가호가 쌓이는 만큼 요괴도 거세진다(레벨에 따른 몫에 더해)
export const floorPower = (f) => ({ hp: Math.pow(1.045, f), atk: Math.pow(1.026, f) });
export const isBossFloor = (f) => f % 5 === 0;
// 지름길: 다섯 층마다 다시 시작할 수 있는 곳(가장 높이 오른 층보다 아래만)
export function startFloors(best) { const out = [1]; for (let f = TRIAL.step + 1; f <= best && f <= TRIAL.maxFloor; f += TRIAL.step) out.push(f); return out; }
// 들어가면서 고르는 가호 수: 하나에, 지름길로 건너뛴 다섯 층마다 둘씩 더
export const startPicks = (f) => 1 + Math.floor((f - 1) / TRIAL.step) * 2;

const BOSSES = ['dokkaebi_boss', 'gumiho', 'heukho', 'gangcheori', 'jangsan', 'dongjang'];
// 층에 나오는 요괴: 제 발로 걸어와 싸우는 것만(거대 우두머리의 다리나 쇠못 같은 부위는 저 혼자서는 보이지도 움직이지도 않는다)
export const TRIAL_MONSTERS = MONSTER_IDS.filter((id) => { const m = MONSTERS[id]; return !m.boss && !m.flee && !m.still && !m.ghost && m.speed > 0 && m.attacks.length; }).sort((a, b) => MONSTERS[a].lv - MONSTERS[b].lv);

// 층 구성. waves: [[{ m, elite? }, ...], ...]
export function floorPlan(f, players = 1, rnd = Math.random) {
  const lv = floorLevel(f);
  if (isBossFloor(f)) return { lv, boss: true, waves: [[{ m: BOSSES[f <= 20 ? f / 5 - 1 : (f / 5 - 1) % BOSSES.length] }]] };
  // 그 층 레벨에 어울리는 종류 셋(가장 센 요괴의 레벨을 넘어선 높은 층은 더 여러 가지에서)
  const near = TRIAL_MONSTERS.filter((id) => MONSTERS[id].lv <= lv + 3).slice(f > 30 ? -10 : -6);
  const kinds = [];
  while (kinds.length < Math.min(3, near.length)) { const k = near[Math.floor(rnd() * near.length)]; if (!kinds.includes(k)) kinds.push(k); }
  const n = Math.min(9, Math.round((3 + f / 6) * (1 + 0.35 * (players - 1))));
  const wave = (count, elites) => Array.from({ length: count }, (_, i) => ({ m: kinds[Math.floor(rnd() * kinds.length)], elite: i < elites }));
  const elites = f % 5 === 3 ? 1 + (f > 15 ? 1 : 0) : f > 25 ? 1 : 0;
  return { lv, boss: false, waves: [wave(n, 0), wave(n, 0), ...(elites ? [wave(Math.ceil(n / 2), elites)] : f > 20 ? [wave(n, 0)] : [])] };
}

// 넘은 층의 보상
export function floorReward(f, plv) {
  const lv = floorLevel(f);
  return { xp: Math.round(Math.max(26 + 9 * lv + 2.6 * lv * lv, lv > 5 ? hourXp(lv) * 0.02 : 0) * xpScale(plv, lv) * (isBossFloor(f) ? 3 : 1)), gold: Math.round((8 + 6 * lv) * (isBossFloor(f) ? 3 : 1)), essence: 1 + Math.floor(f / 4) + (isBossFloor(f) ? 4 + Math.floor(f / 2) : 0) };
}
// 우두머리 층의 궤짝: 장비 등급의 하한
export const chestRarity = (f) => (f >= 20 ? 2 : 1);

// 주간 보상(지난주에 가장 높이 오른 층)
export function weeklyReward(f) {
  if (f < 5) return null;
  const items = [['essence', f * 3], ['stone_w', 1 + Math.floor(f / 8)], ['stone_a', 1 + Math.floor(f / 8)]];
  if (f >= 15) items.push(['jade', Math.floor(f / 5)]);
  if (f >= 25) items.push(['food_feast', 3]);
  return { gold: f * 120, items: items.filter(([id]) => ITEMS[id]) };
}
// 한국 시각 월요일 0시에 바뀌는 주 이름('YYYY-MM-DD' 월요일 날짜)
export function weekKey(now) {
  const d = new Date(now + 9 * 3600000);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}
export function msToNextWeek(now) {
  const k = now + 9 * 3600000, day = 86400000;
  const monday = Math.floor(k / day) - ((new Date(k).getUTCDay() + 6) % 7);
  return (monday + 7) * day - k;
}

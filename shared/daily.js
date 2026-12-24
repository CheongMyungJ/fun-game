// 매일 바뀌는 의뢰 세 가지와 출석 보상. 날짜와 '받은 때의 레벨'만으로 정해지므로 서버와 클라이언트가 같은 목록을 만든다.
import { MONSTERS } from './monsters.js';
import { mulberry32 } from './noise.js';
import { xpToNext } from './formulas.js';
import { MAX_LEVEL } from './constants.js';

// 한국 시각 기준 날짜 'YYYY-MM-DD' (자정에 바뀐다)
export function dayKey(now) { return new Date(now + 9 * 3600000).toISOString().slice(0, 10); }
export function msToNextDay(now) { return 86400000 - ((now + 9 * 3600000) % 86400000); }

// 레벨에 맞는 사냥감
const HUNTS = [[1, 'imp'], [3, 'boar'], [5, 'wolf'], [7, 'dokkaebi'], [9, 'jangseung'], [12, 'fox'], [14, 'imugi'], [16, 'statue'], [18, 'shadowtiger'], [22, 'yacha'], [24, 'geuseundae'], [25, 'heojaebi'], [26, 'bulgae'], [27, 'gale'], [28, 'susal'], [29, 'topge'], [30, 'nundo'], [31, 'snowman'], [32, 'frostwolf'], [33, 'changgwi'], [34, 'toad'], [35, 'icedeer'], [37, 'spearman'], [38, 'bowman'], [38, 'yagwang'], [39, 'moonrabbit'], [39, 'ropesnake'], [40, 'mimictiger']];

function seedOf(day) { let h = 7; for (const c of day) h = (h * 31 + c.charCodeAt(0)) | 0; return h >>> 0; }

export function dailyQuests(day, lv) {
  const rnd = mulberry32(seedOf(day));
  const near = HUNTS.filter(([l]) => l <= lv);
  const pick = near[Math.max(0, near.length - 1 - (lv >= 18 ? Math.floor(rnd() * 3) : near.length > 1 ? Math.floor(rnd() * 2) : 0))][1];
  const life = lv < 3
    ? [{ type: 'gather', n: 6 }, { type: 'fish', n: 3 }]
    : [{ type: 'gather', n: 12 }, { type: 'fish', n: 6 }, { type: 'craft', n: 4 }, { type: 'tradeSell', n: 5 }];
  const l = life[Math.floor(rnd() * life.length)];
  const xp = lv >= MAX_LEVEL ? 0 : xpToNext(lv);
  const reward = (k, items) => ({ xp: Math.round(xp * k), gold: Math.round((30 + lv * 14) * (k * 7)), items });
  const LIFE = { gather: ['부지런한 손', '아무 채집이나'], fish: ['오늘의 찌맛', '낚시'], craft: ['손재주', '요리나 제작'], tradeSell: ['발품 장사', '무역'] };
  return [
    { name: `${MONSTERS[pick].name} 소탕`, obj: { type: 'kill', target: pick, n: 20 }, reward: reward(0.16, [['pot_hp1', 3]]) },
    lv >= 9 ? { name: '마을 사람 돕기', obj: { type: 'errand', n: 2 }, reward: reward(0.2, [['pot_mp1', 3], ['essence', 4]]) }
      : { name: '몸풀기 사냥', obj: { type: 'killAny', n: 40 }, reward: reward(0.14, [['pot_mp1', 3]]) },
    { name: LIFE[l.type][0], obj: l, reward: reward(0.14, [['bait', 5]]) },
  ];
}
// 셋을 모두 끝냈을 때 덤
export function dailyBonus(lv) { return { gold: 60 + lv * 20, items: lv < 5 ? [['pot_hp1', 5], ['stone_a', 1]] : [['stone_w', 1], ['stone_a', 1]] }; }
export function dailyLabel(o) {
  switch (o.type) {
    case 'kill': return `${MONSTERS[o.target].name} 처치`;
    case 'killAny': return '몬스터 처치';
    case 'errand': return '되풀이 부탁 들어주기';
    case 'gather': return '채집하기';
    case 'fish': return '물고기 낚기';
    case 'craft': return '요리하거나 만들기';
    case 'tradeSell': return '다른 마을에 무역품 팔기';
    default: return '';
  }
}

// 출석: 이레마다 되풀이
export const ATTENDANCE = [
  { items: [['pot_hp1', 10]] },
  { gold: 200, items: [] },
  { items: [['bait', 15], ['pot_mp1', 5]] },
  { items: [['stone_a', 1]] },
  { gold: 400, items: [['pot_hp2', 5]] },
  { items: [['stone_w', 1]] },
  { gold: 800, items: [['food_feast', 1], ['stone_w', 1], ['stone_a', 1]] },
];

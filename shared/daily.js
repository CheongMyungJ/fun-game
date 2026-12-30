// 매일 바뀌는 의뢰 세 가지와 나들이 하나, 출석 보상. 날짜와 '받은 때의 레벨', 나들이의 이름만으로 정해지므로 서버와 클라이언트가 같은 목록을 만든다.
import { MONSTERS } from './monsters.js';
import { mulberry32 } from './noise.js';
import { xpShare } from './pace.js';
import { MAX_LEVEL } from './constants.js';
import { SPAWNS, landNo } from './world.js';

export { dayKey, msToNextDay } from './day.js';

// 레벨에 맞는 사냥감
const HUNTS = [[1, 'imp'], [3, 'boar'], [5, 'wolf'], [7, 'dokkaebi'], [9, 'jangseung'], [10, 'potcrab'], [12, 'fox'], [14, 'imugi'], [16, 'statue'], [18, 'shadowtiger'], [22, 'yacha'], [24, 'geuseundae'], [25, 'heojaebi'], [26, 'bulgae'], [27, 'gale'], [28, 'susal'], [29, 'topge'], [30, 'nundo'], [31, 'snowman'], [32, 'frostwolf'], [33, 'changgwi'], [34, 'toad'], [35, 'icedeer'], [35, 'walrus'], [36, 'ram'], [37, 'spearman'], [38, 'bowman'], [38, 'yagwang'], [38, 'gamneo'], [39, 'redfly'], [39, 'moonrabbit'], [39, 'ropesnake'], [40, 'mimictiger'], [40, 'sunpuppet'], [40, 'longman'], [41, 'starling'], [42, 'starox'], [43, 'jelly'], [44, 'dolman'], [44, 'bonefish'], [45, 'silkspider'], [45, 'bellghost'], [46, 'crowman'], [47, 'glasshog'], [48, 'murk'], [49, 'eyelamp']];

const LAND = {}; for (const s of SPAWNS) LAND[s.m] = Math.min(LAND[s.m] ?? 9, landNo(s.z));      // 사냥감이 사는 땅
function seedOf(day) { let h = 7; for (const c of day) h = (h * 31 + c.charCodeAt(0)) | 0; return h >>> 0; }

// 오늘의 나들이: 여러 놀 거리 가운데 그 사람이 이미 할 수 있는 것 하나. 무엇이 될지는 서버가 날이 바뀔 때 고른다(can: 고를 수 있나. 캐릭터의 저장 자료를 본다)
export const OUTINGS = {
  chest: { name: '궤짝 두 개만', obj: { type: 'chest', n: 2 }, can: (p) => p.lv >= 4 },
  soul: { name: '떠도는 넋 달래기', obj: { type: 'soul', n: 2 }, can: (p) => p.lv >= 3 },
  trial: { name: '제단 오르기', obj: { type: 'trial', n: 3 }, can: (p) => p.lv >= 6 },
  event: { name: '소란 잠재우기', obj: { type: 'event', n: 1 }, can: (p) => p.lv >= 7 },
  van: { name: '짐 한 수레', obj: { type: 'van', n: 1 }, can: (p) => p.lv >= 8 },
  gvil: { name: '문파 마을 거들기', obj: { type: 'gvil', n: 1 }, can: (p) => !!p.guild },
  nm: { name: '밤장 나들이', obj: { type: 'nm', k: 'buy', n: 1 }, can: (p) => p.lv >= 6 },
  tal: { name: '붓 끝의 바람', obj: { type: 'tal', n: 6 }, can: (p) => !!p.dos?.tal },
  fold: { name: '그림 속 산책', obj: { type: 'fold', n: 1 }, can: (p) => p.q.done.includes('w1') },
  tg: { name: '범의 눈으로 하루', obj: { type: 'tg', n: 1 }, can: (p) => p.lv >= 12 && !!p.tg?.d },
  dungeon: { name: '깊은 곳 다녀오기', obj: { type: 'dungeon', n: 1 }, can: (p) => p.lv >= 12 },
  jine: { name: '지네골 원정', obj: { type: 'event', k: 'jine', kind: 'jine', n: 1 }, can: (p) => p.lv >= 20 },
  play: { name: '볼거리에서 한 판', obj: { type: 'play', n: 2 }, can: (p) => p.sg?.s.length >= 1 },
  gogae: { name: '떡 셋 들고 밤마실', obj: { type: 'gogae', n: 3 }, can: (p) => p.lv >= 40 },
};
export const OUTING_IDS = Object.keys(OUTINGS);
// 어제 한 것은 되도록 피한다
export function pickOuting(p, was = '', rnd = Math.random) { const can = OUTING_IDS.filter((k) => OUTINGS[k].can(p)), l = can.length > 1 ? can.filter((k) => k !== was) : can; return l[Math.floor(rnd() * l.length)] || ''; }
// 저장된 오늘의 일 { day, lv, o 나들이, z 그날 갈 수 있던 가장 먼 땅, p, c, b } 의 목록
export const dailyOf = (d) => dailyQuests(d.day, d.lv, d.o, d.z);

export function dailyQuests(day, lv, out = '', land = 3) {
  const rnd = mulberry32(seedOf(day));
  const near = HUNTS.filter(([l, m]) => l <= lv && LAND[m] <= land);
  const pick = near[Math.max(0, near.length - 1 - (lv >= 18 ? Math.floor(rnd() * 3) : near.length > 1 ? Math.floor(rnd() * 2) : 0))][1];
  const life = lv < 3
    ? [{ type: 'gather', n: 6 }, { type: 'fish', n: 3 }]
    : [{ type: 'gather', n: 12 }, { type: 'fish', n: 6 }, { type: 'craft', n: 4 }, { type: 'tradeSell', n: 5 }, ...(lv >= 5 ? [{ type: 'bug', n: 4 }, { type: 'order', n: 2 }] : [])];
  const l = life[Math.floor(rnd() * life.length)];
  const xp = xpShare(lv);
  const reward = (k, items) => ({ xp: Math.round(xp * k), gold: Math.round((30 + lv * 14) * (k * 7)), items });
  const LIFE = { gather: ['부지런한 손', '아무 채집이나'], fish: ['오늘의 찌맛', '낚시'], craft: ['손재주', '요리나 제작'], tradeSell: ['발품 장사', '무역'], bug: ['살금살금', '풀벌레'], order: ['단골 만들기', '납품'] };
  return [
    { name: `${MONSTERS[pick].name} 소탕`, obj: { type: 'kill', target: pick, n: 20 }, reward: reward(0.16, [['pot_hp1', 3]]) },
    lv >= 9 ? { name: '마을 사람 돕기', obj: { type: 'errand', n: 2 }, reward: reward(0.2, [['pot_mp1', 3], ['essence', 4]]) }
      : { name: '몸풀기 사냥', obj: { type: 'killAny', n: 40 }, reward: reward(0.14, [['pot_mp1', 3]]) },
    { name: LIFE[l.type][0], obj: l, reward: reward(0.14, [['bait', 5]]) },
    ...(OUTINGS[out] ? [{ name: OUTINGS[out].name, obj: OUTINGS[out].obj, reward: reward(0.22, [['essence', 5 + Math.floor(lv / 5)]]), out }] : []),
  ];
}
// 모두 끝냈을 때 덤
export function dailyBonus(lv) { return { gold: 60 + lv * 20, items: lv < 5 ? [['pot_hp1', 5], ['stone_a', 1], ['chuk_sin', 3]] : [['stone_w', 1], ['stone_a', 1], ['chuk_sin', 5]] }; }
export function dailyLabel(o) {
  switch (o.type) {
    case 'kill': return `${MONSTERS[o.target].name} 처치`;
    case 'killAny': return '몬스터 처치';
    case 'errand': return '되풀이 부탁 들어주기';
    case 'chest': return '궤짝 열기';
    case 'soul': return '넋 달래 주기';
    case 'trial': return '산군의 시련에서 층 넘기';
    case 'event': return o.kind === 'jine' ? '천 마디 지네 쓰러뜨리기' : '돌발 사건 거들기';
    case 'gogae': return '끝없는 고개 넘기';
    case 'van': return '짐수레로 짐 나르기';
    case 'gvil': return '문파 마을에서 재료 보태기, 터다지기, 야습 막기 가운데 하나';
    case 'play': return '볼거리에서 놀이 즐기기';
    case 'nm': return '도깨비 장에서 값 치르기';
    case 'tal': return '부적 그려 쓰기';
    case 'fold': return '병풍 한 폭 끝까지 걷기';
    case 'tg': return '산신당에서 산군의 하루 살아 보기';
    case 'dungeon': return '던전 한 곳 깨기';
    case 'gather': return '채집하기';
    case 'fish': return '물고기 낚기';
    case 'craft': return '요리하거나 만들기';
    case 'tradeSell': return '다른 마을에 무역품 팔기';
    case 'bug': return '풀벌레 잡기';
    case 'order': return '마을 납품 들어주기';
    default: return '';
  }
}

// 출석: 이레마다 되풀이
export const ATTENDANCE = [
  { items: [['pot_hp1', 10]] },
  { gold: 200, items: [['chuk_sin', 10]] },
  { items: [['bait', 15], ['pot_mp1', 5]] },
  { items: [['stone_a', 1]] },
  { gold: 400, items: [['pot_hp2', 5], ['chuk_sin', 10]] },
  { items: [['stone_w', 1]] },
  { gold: 800, items: [['food_feast', 1], ['stone_w', 1], ['stone_a', 1]] },
];

// 문파 큰줄다리기: 문파끼리 한 주 내내 줄 하나를 당긴다. 서버(server/game/tug.js)와 화면(client/src/gv/tug.js)이 함께 쓴다
//   한 판은 구령 열둘. 앞소리를 듣고 '당겨'와 '버텨'를 때에 맞춰 누른다. 한 사람이 하루 세 판까지 힘이 실린다
//   줄을 처음 잡으면 그 주의 상대가 정해진다: 상대를 기다리는 문파가 있으면 그 문파, 없으면 이웃 마을(tier 가 높을수록 세다).
//   이웃 마을과 당기는 동안 다른 문파가 줄을 잡으면 둘이 짝이 되어 줄을 가운데로 돌리고 새로 당긴다
import { mulberry32 } from './noise.js';
import { weekKey, msToNextWeek } from './trial.js';
export { weekKey, msToNextWeek };

const DAY = 86400e3;
export const TUG = { n: 12, first: 2400, gap: 1050, fine: 140, good: 290, day: 3, ready: 6000, sync: 0.15, syncMax: 0.45, last: 2 * DAY, merit: 4, full: 3, tiers: 10, keep: 8 };
export const ROPE = { x: 0, z: 16, half: 9.5 };      // 줄이 놓이는 자리(마을 한가운데가 0, 0). 우리는 서쪽에서 당긴다
export const CALLS = [['당겨', '영차!'], ['버텨', '으랏차!']];
export const tugBeatAt = (i) => TUG.first + i * TUG.gap;
export const tugLen = () => tugBeatAt(TUG.n - 1) + 1100;
// 구령의 차례: 0 당겨 1 버텨. 처음 둘은 당기고, 같은 구령이 네 번 잇따르지 않으며, 버티기가 셋에서 여섯
export function tugCalls(seed) {
  const rnd = mulberry32(seed >>> 0 || 1);
  for (;;) {
    const L = [0, 0]; while (L.length < TUG.n) L.push(rnd() < 0.42 ? 1 : 0);
    const n = L.reduce((a, b) => a + b, 0); if (n >= 3 && n <= 6 && !/0000|1111/.test(L.slice(1).join(''))) return L;
  }
}
export const tugJudge = (call, key, off) => (call !== key ? 0 : Math.abs(off) <= TUG.fine ? 2 : Math.abs(off) <= TUG.good ? 1 : 0);
export const tugPoints = (sc, crew = 1) => Math.round((Math.min(sc, TUG.n * 2) / (TUG.n * 2)) * 100 * (1 + Math.min(TUG.syncMax, TUG.sync * Math.max(0, crew - 1))));
// 문파의 힘: 사람이 많을수록 한 사람의 힘은 조금씩 덜 실린다
export const tugForce = (pts, size) => Math.max(0, pts) / Math.max(1, size) ** 0.75;

// 이웃 마을: 상대 문파가 없을 때 마주 당긴다. 하루에 얼마씩 당기는지는 tier 와 우리 문파의 크기로 정한다
export const VILLAGES = [
  { name: '꼬마 도깨비 마을', mon: 'imp', say: '방망이 대신 줄을 잡았습니다.' },
  { name: '너구리 고을', mon: 'gamneo', say: '꼬리로 땅을 짚고 버팁니다.' },
  { name: '달토끼 방앗간', mon: 'moonrabbit', say: '절구질로 다진 팔 힘이 만만치 않습니다.' },
  { name: '새우 나루', mon: 'saeu', say: '물살을 거스르던 힘으로 당깁니다.' },
  { name: '도깨비 씨름판', mon: 'dokkaebi', say: '왼쪽으로 넘기는 버릇이 있습니다.' },
  { name: '눈사람 골짜기', mon: 'snowman', say: '발이 땅에 얼어붙어 꿈쩍하지 않습니다.' },
  { name: '장승 고개', mon: 'jangseung', say: '천 년을 서 있던 다리입니다.' },
  { name: '큰뿔 산양 목장', mon: 'ram', say: '산비탈에서 자란 뒷다리가 무섭습니다.' },
  { name: '바다코끼리 섬', mon: 'walrus', say: '드러눕기만 해도 줄이 끌려갑니다.' },
  { name: '고인돌 언덕', mon: 'dolman', say: '한 걸음 물러서는 데 백 년이 걸립니다.' },
];
export const villageOf = (tier) => VILLAGES[Math.max(1, Math.min(TUG.tiers, tier)) - 1];
export const villageRate = (tier, size) => (70 + 14 * tier) * Math.max(1, size) ** 0.25;      // 하루에 느는 힘
export const villageForce = (tier, size, since, now) => villageRate(tier, size) * Math.max(0, now - since) / DAY;

// 줄 가운데의 매듭이 있는 자리: 1 우리가 다 끌어왔다, 0 한가운데, -1 다 끌려갔다
export const ropeAt = (a, b) => { const v = (a - b) / (a + b + 160); return Math.max(-1, Math.min(1, v * 1.7)); };

// 한 주가 끝나고 받는 것. 세 판 넘게 당겼으면 온 몫, 아니면 반
export function tugPrize(won, pulls) {
  const k = pulls >= TUG.full ? 1 : 0.5;
  return won ? { m: Math.round(50 * k), items: [{ id: 'essence', n: Math.round(24 * k) }, { id: 'stone_w', n: Math.round(2 * k) }, { id: 'stone_a', n: Math.round(2 * k) }] }
    : { m: Math.round(20 * k), items: [{ id: 'essence', n: Math.round(12 * k) }] };
}

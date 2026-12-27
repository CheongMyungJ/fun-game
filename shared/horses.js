// 말: 털빛, 자라는 정도, 빠르기, 길들이기. 서버와 클라이언트가 함께 쓴다.
// 말 하나: { id, c: 털빛, n: 이름, lv, xp, full: 배부름 0~100 }
import { RUN_SPEED } from './constants.js';

// 털빛. 말의 옛 우리말 이름을 쓴다.  g: 귀한 정도 1~4,  w: 들판에 나올 비중
export const COATS = {
  jeolda: { name: '절따말', desc: '온몸의 털빛이 붉은 말', g: 1, w: 30 },
  gureong: { name: '구렁말', desc: '털빛이 밤색인 말', g: 1, w: 30 },
  gonggol: { name: '공골말', desc: '털빛이 누런 말', g: 1, w: 24 },
  gara: { name: '가라말', desc: '털빛이 온통 검은 말', g: 2, w: 11 },
  chongi: { name: '총이말', desc: '갈기와 꼬리가 푸르스름한 잿빛 말', g: 2, w: 11 },
  wora: { name: '워라말', desc: '흰 바탕에 얼룩이 있는 말', g: 2, w: 9 },
  buru: { name: '부루말', desc: '온몸의 털빛이 흰 말', g: 3, w: 4 },
  dalbit: { name: '달빛말', desc: '갈기에서 달빛이 도는 말. 산군의 언덕에서 났다고 한다', g: 4, w: 1 },
  noeul: { name: '노을말', desc: '갈기가 노을처럼 타오르는 말. 하루에 천 리를 간다고 한다', g: 4, w: 1 },
};
export const COAT_IDS = Object.keys(COATS);
export const HORSE_GRADES = ['', '들말', '날랜 말', '준마', '명마'];

export const HORSE = {
  max: 4,               // 한 사람이 거느리는 말
  maxLv: 20,
  need: 5,              // 길들이려면 이 레벨부터
  dash: { mult: 1.38, sec: 4, cd: 11 },     // 질주
  feed: 'carrot', feedFull: 25, feedXp: 45,
  hungry: 90,           // 이만큼(m) 달릴 때마다 배부름 1 이 준다
  xpM: 9,               // 이만큼(m) 달릴 때마다 경험치 1. 배부름이 good 이상이면 두 배
  good: 40,
  fallHp: 0.09,         // 한 번에 최대 체력의 이 비율 넘게 맞으면 말에서 떨어진다
  callSec: 3,           // 맞은 뒤 다시 부르기까지
  fallSec: 6,           // 말에서 떨어진 뒤 다시 부르기까지
  slow: 0.86,           // 배가 고프면 이만큼 느려지고 질주하지 못한다
  nameMax: 8,
};
const NAMES = ['번개', '구름', '바람', '밤톨', '콩떡', '돌이', '새벽', '천둥', '보리', '달음이', '들꽃', '까치', '솔이', '여울', '누룩', '먹구름'];
export const horseName = (rnd = Math.random) => NAMES[Math.floor(rnd() * NAMES.length)];

export const horseXpNeed = (lv) => Math.round(60 * Math.pow(lv, 1.35));
// 달리는 빠르기(m/s). 귀할수록, 자랄수록 빠르다
export function horseSpeed(h) {
  const g = COATS[h.c]?.g || 1;
  return Math.round((RUN_SPEED * (1.38 + g * 0.07) + (h.lv - 1) * 0.1) * (h.full > 0 ? 1 : HORSE.slow) * 100) / 100;
}
// 질주하는 시간(초)
export const dashSec = (h) => HORSE.dash.sec + Math.floor(h.lv / 5) * 0.6;
// 마구: 자라면서 안장과 치레가 좋아진다. 0 이면 안장 없는 들말
export const tackOf = (lv) => (lv >= 15 ? 3 : lv >= 7 ? 2 : 1);
// 남에게 보내는 모습: '털빛.마구'
export const horseLook = (h) => (h.van ? h.look : `${h.c}.${tackOf(h.lv)}`);      // 짐수레(caravan.js)는 제 모습 코드를 그대로 쓴다

export function gainHorseXp(h, n) {
  if (h.lv >= HORSE.maxLv) { h.xp = 0; return false; }
  h.xp += n;
  let up = false;
  while (h.lv < HORSE.maxLv && h.xp >= horseXpNeed(h.lv)) { h.xp -= horseXpNeed(h.lv); h.lv++; up = true; }
  if (h.lv >= HORSE.maxLv) h.xp = 0;
  return up;
}

// ------------------------------------------------------------ 들말 떼
// g: 이곳 말들의 급에 더하는 운(귀한 털빛의 비중을 곱한다)
export const HERDS = [
  { id: 'south', x: 116, z: 280, r: 26, n: 3, luck: 1, area: '범골 남동쪽 강가 풀밭' },
  { id: 'west', x: -62, z: 322, r: 32, n: 3, luck: 1, area: '범골 남서쪽 바닷가 풀밭' },
  { id: 'east', x: 262, z: 150, r: 36, n: 3, luck: 1.6, area: '나루 가는 길 풀밭' },
  { id: 'wide', x: -365, z: 135, r: 36, n: 3, luck: 2.4, area: '서쪽 끝 너른 들' },
  { id: 'far', x: 330, z: -40, r: 30, n: 2, luck: 3.5, area: '동쪽 바닷가 언덕' },
];
export function rollCoat(luck, rnd = Math.random) {
  const list = COAT_IDS.map((id) => [id, COATS[id].w * (COATS[id].g > 1 ? luck : 1)]);
  let r = rnd() * list.reduce((s, x) => s + x[1], 0);
  for (const [id, w] of list) { r -= w; if (r < 0) return id; }
  return COAT_IDS[0];
}

// ------------------------------------------------------------ 길들이기
// 막대 위를 오가는 표시가 풀빛 칸에 들었을 때 고삐를 당긴다. 세 번 맞히면 길들고 세 번 놓치면 달아난다
//   lead: 한 번 당긴 뒤 다시 움직이기까지(ms), back·fore: 화면에서 당긴 때와 서버 시각이 어긋나도 봐주는 폭(ms)
export const TAME = { win: 3, lose: 3, lead: 700, back: 450, fore: 60, sec: 40, near: 3.4, zone: [0, 0.375, 0.33, 0.29, 0.26], carrot: 1.35, period: [0, 2.2, 2.05, 1.9, 1.8] };
// 표시의 자리(-1~1). t: 움직이기 시작하고 지난 초, round: 지금까지 맞힌 수
export const tameAt = (t, grade, round) => -Math.cos((t * Math.PI * 2) / (TAME.period[grade] * (1 - round * 0.1)));
export const tameZone = (grade, carrot) => TAME.zone[grade] * (carrot ? TAME.carrot : 1);
// 들말은 뛰어오는 사람을 보면 달아난다. sight: 눈치채는 거리, calm: 이보다 천천히(m/s) 다가가면 괜찮다, bolt: 이만큼(초) 놀라면 달아난다
export const WARY = { sight: 13, close: 6.5, calm: 3.6, bolt: 1.5 };

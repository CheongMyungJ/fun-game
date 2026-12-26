// 흥정: 특산품을 넘기기 전에 값을 올려 부른다. 장사꾼의 참을성은 보이지 않고, 말과 낯빛으로만 짐작한다. 넘치면 오히려 깎인다
import { hasPerk } from './lifeskill.js';

export const RAISE = [{ id: 0, name: '한 푼만 더', up: 0.025, cost: [0.7, 1.2] }, { id: 1, name: '크게 불러 본다', up: 0.07, cost: [1.8, 3.1] }, { id: 2, name: '막걸리 한 잔 권하기', up: 0, cost: [-2.6, -1.8], need: 'dr_makgeolli' }];
export const HAGGLE = { min: 3.6, max: 7.6, bust: -0.06, knack: 0.05, near: 0.86 };      // 참을성의 범위, 넘쳤을 때 깎이는 몫, 아슬아슬하게 멈췄을 때의 덤
export const newHaggle = (life, rnd = Math.random) => ({ left: HAGGLE.min + rnd() * (HAGGLE.max - HAGGLE.min) + (life?.trade?.lv || 1) * 0.045 + (hasPerk(life, 'trade', 0) ? 1 : 0), full: 0, up: 0, n: 0, tea: 0 });
export function raise(g, i, life, rnd = Math.random) {
  const R = RAISE[i]; g.full ||= g.left; const c = R.cost[0] + rnd() * (R.cost[1] - R.cost[0]); g.left = Math.min(g.full, g.left - c); g.n++; if (i === 2) g.tea = 1;
  g.up += R.up * (hasPerk(life, 'trade', 2) ? 1.33 : 1); if (g.left <= 0) { g.bust = 1; g.up = HAGGLE.bust; } return g;
}
export const moodOf = (g) => { const u = g.bust ? 0 : g.left / (g.full || g.left); return g.bust ? 4 : u > 0.72 ? 0 : u > 0.45 ? 1 : u > HAGGLE.near - 0.62 ? 2 : 3; };      // 0 느긋 1 갸웃 2 언짢음 3 벼랑 끝 4 토라짐
export const closing = (g) => (g.bust ? HAGGLE.bust : g.up + (g.n && moodOf(g) === 3 ? HAGGLE.knack : 0));
export const MOOD_SAY = [
  ['허허, 물건은 좋구먼. 얼마를 부르시려고?', '그래그래, 들어나 봅시다.', '날도 좋은데 천천히 하시지요.'],
  ['음… 조금 센 것 같기도 하고.', '옆집은 그보다 싸게 주던데 말이오.', '(주판알을 튕기다 말고 고개를 갸웃한다)'],
  ['아이고, 이 사람. 나도 먹고살아야지!', '(부채질이 빨라진다)', '그 값이면 내가 지고 가서 사 오겠소.'],
  ['(한쪽 눈썹이 바르르 떨린다)', '…한 마디만 더 하면 나 일어납니다.', '(짐을 반쯤 싸 들었다)'],
  ['에잇! 안 사고 말지! …그래도 헛걸음은 시킬 수 없으니 이 값에 놓고 가시오.', '됐소, 됐어! 깎은 값 아니면 안 삽니다!'],
];

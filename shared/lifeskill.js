// 생활 솜씨: 등급 이름, 솜씨마다의 특기, 연장, 생활로 얻는 경험치. 새 생활(풀벌레·도자기·담그기)의 규칙은 bugs.js · clay.js · brew.js 에 있다
import { hourXp } from './pace.js';

// 다섯 레벨마다 부르는 이름이 달라진다
export const LIFE_RANKS = ['풋내기', '손익은이', '일꾼', '솜씨꾼', '능수', '장인', '명장', '명인', '신선의 손'];
export const LIFE_RANK_C = ['#9fb0c8', '#8fd0a0', '#6cc8c0', '#6cb0f0', '#9a92f4', '#d48af0', '#f59ac0', '#ffb060', '#ffe08a'];
export const rankNo = (lv) => Math.min(LIFE_RANKS.length - 1, Math.floor(lv / 5));
export const rankName = (lv) => LIFE_RANKS[rankNo(lv)];

// 특기: 그 레벨이 되면 저절로 익힌다 [레벨, 이름, 하는 일]
export const PERKS = {
  gather: [[10, '한 움큼 더', '덤이 나올 확률 +10%'], [20, '재빠른 손', '캐는 시간이 다섯에 하나 줄어든다'], [30, '귀한 것을 보는 눈', '산삼·수정·벼락나무를 두 배로 잘 찾는다']],
  fish: [[10, '물때 읽기', '입질이 다섯에 하나 빨리 온다'], [20, '두 마리째', '열에 두 번은 한 마리가 더 딸려 온다'], [30, '물속의 벗', '입질이 셋에 하나 빨리 온다']],
  cook: [[10, '넉넉한 손', '열에 한 번은 하나가 더 나온다'], [20, '깊은 손맛', '열에 두 번은 하나가 더 나온다'], [30, '수라간 솜씨', '열에 세 번은 하나가 더 나온다']],
  craft: [[10, '아껴 쓰기', '열에 한 번은 재료 하나가 남는다'], [20, '자투리 모으기', '열에 두 번은 재료 하나가 남는다'], [30, '버릴 것 없는 손', '열에 세 번은 재료 하나가 남는다']],
  trade: [[10, '넉살', '흥정할 때 장사꾼이 더 참아 준다'], [20, '단골 장부', '특산품을 5% 싸게 산다'], [30, '천 냥 빚도 갚는 말', '흥정으로 얹는 값이 셋에 하나 커진다']],
  clay: [[10, '흔들림 없는 손', '모양이 조금 어긋나도 좋게 쳐 준다'], [20, '불길 읽기', '가마의 알맞은 불이 넓어진다'], [30, '쌍둥이 그릇', '열에 세 번은 같은 그릇이 하나 더 나온다']],
  bug: [[10, '풀 냄새', '풀벌레가 더 자주 나타난다'], [20, '숨죽이기', '벌레가 셋에 하나 덜 놀란다'], [30, '여름의 벗', '귀한 풀벌레가 두 배로 잘 나온다']],
  brew: [[10, '장독 하나 더', '담글 수 있는 독이 하나 늘어난다'], [20, '잘 띄운 누룩', '익는 시간이 열에 두 몫 줄어든다'], [30, '넘치는 독', '담글 때마다 한 병이 더 나온다']],
};
export const hasPerk = (life, k, i) => (life?.[k]?.lv || 1) >= PERKS[k][i][0];
export const perkCount = (life, k) => PERKS[k].filter((_, i) => hasPerk(life, k, i)).length;

// ---------------------------------------------------------------- 연장: 가방에 넣어 두면 저절로 쓴다. 가장 좋은 것 하나만 친다
//   cut 줄어드는 시간, more 덤이 나올 확률
export const TOOL_KINDS = { herb: '호미', ore: '곡괭이', wood: '도끼', bug: '잠자리채' };
export const TOOL_TIERS = [null, { pre: '무쇠', net: '대나무', cut: 0.12, more: 0.06 }, { pre: '구리날', net: '비단', cut: 0.24, more: 0.12 }, { pre: '별쇠', net: '별실', cut: 0.36, more: 0.2 }];
export const toolId = (kind, t) => `tool_${kind}_${t}`;
export function toolOf(inv, kind) {
  let best = 0;
  for (const it of inv) if (it && it.id.startsWith('tool_' + kind)) best = Math.max(best, +it.id.at(-1));
  return best;
}

// ---------------------------------------------------------------- 생활로 얻는 경험치. 일마다 '사냥 몇 시간치'로 친다. 고단해진 뒤의 사냥보다는 낫고, 활력이 있는 사냥보다는 적다
export const WORK = { gather: 0.0018, fish: 0.005, bug: 0.005, clay: 0.016, brew: 0.014, stir: 0.003, order: 0.024, trade: 0.004, tribute: 0.06 };
export const lifeXp = (k, lv, n = 1) => Math.max(1, Math.round(hourXp(lv) * WORK[k] * n * (lv < 6 ? 0.25 : 1)));

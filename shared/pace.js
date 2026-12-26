// 성장의 속도. 하루 세 시간쯤 하는 사람이 스무닷새 남짓에 만렙이 되고, 한 달이면 큰 줄기를 다 겪도록 맞춘다.
//
// 모든 경험치는 '한 시간의 사냥'을 자로 삼는다. hourXp(lv) 는 그 레벨 또래의 몬스터를 한 시간 잡아 얻는 값이고,
// 다음 레벨까지는 그 몇 시간치(UNITS)로, 임무와 던전과 놀이의 보상은 또 그 몇 시간치로 정한다.
const lerp = (T, lv) => { for (let i = 1; i < T.length; i++) if (lv <= T[i][0]) { const [a, x] = T[i - 1], [b, y] = T[i]; return x + ((y - x) * (lv - a)) / (b - a); } return T[T.length - 1][1]; };
const KILLS = 510;                             // 한 시간에 잡는 수(장비를 제때 갖춘 사람의 자동 사냥)
const MOB = [[1, 14], [3, 34], [5, 62], [9, 140], [12, 220], [16, 370], [20, 540], [24, 770], [28, 960], [31, 1060], [34, 1500], [37, 1800], [40, 2150], [43, 2850], [46, 3750], [50, 4700]];
export const hourXp = (lv) => KILLS * lerp(MOB, lv);

// 다음 레벨까지 몇 시간치인가. 처음 다섯 레벨은 첫 10분의 흐름 그대로 둔다
const UNITS = [[5, 0.036], [7, 0.12], [10, 0.5], [13, 1.0], [16, 1.7], [20, 2.8], [25, 4.2], [30, 5.6], [35, 7.2], [40, 8.6], [45, 10.2], [49, 12]];
// 예전 곡선. 처음 다섯 레벨과, 옛 저장의 경험치를 옮길 때 쓴다
export const oldNeed = (lv) => Math.round((40 * Math.pow(lv, 1.9) + 60 * lv) * (1 + 0.13 * Math.max(0, lv - 9)) * (1 + 0.08 * Math.max(0, lv - 39)));
const NEED = Array.from({ length: 101 }, (_, lv) => (lv <= 5 ? oldNeed(lv) : Math.round((hourXp(lv) * lerp(UNITS, lv)) / 10) * 10));
export const xpToNext = (lv) => NEED[Math.max(0, Math.min(100, lv))];

// 하루 일감의 보상에 쓰는 '한 몫': 예전에 '다음 레벨까지의 몇 할'이라 적어 둔 비율을 여기에 곱한다
const SHARE = [[5, 0.036], [8, 0.16], [12, 0.6], [16, 1.0], [20, 1.4], [30, 1.9], [50, 2.2]];
export const xpShare = (lv) => (lv <= 5 ? oldNeed(lv) : Math.round(hourXp(lv) * lerp(SHARE, lv)));

// 한 번뿐인 임무: 적어 둔 값을 그 레벨의 새 자로 옮긴다
const QUEST = [[5, 0.036], [8, 0.13], [12, 0.42], [16, 0.75], [20, 1.0], [30, 1.2], [50, 1.35]];
export const questXp = (xp, lv) => (lv <= 5 ? xp : Math.round((xp / oldNeed(lv)) * hourXp(lv) * lerp(QUEST, lv) / 10) * 10);

// ---------------------------------------------------------------- 활력
// 날마다 두 시간치가 차고, 사흘치까지 쌓인다. 활력이 있으면 사냥 경험치가 두 배다. 다 쓰면 한동안 제값, 그 뒤에는 고단해져 줄어든다
export const VIGOR = { lv: 6, day: 2, max: 6, mul: 2, calm: 3, tired: 0.4 };
const num = (v, max) => Math.max(0, Math.min(max, Number(v) || 0));
export const cleanVigor = (raw) => ({ d: typeof raw?.d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.d) ? raw.d : '', v: num(raw?.v, VIGOR.max), u: num(raw?.u, 1e4) });
// 날이 바뀌었으면 지난 날만큼 채운다. 바뀌었으면 true
export function rollVigor(g, day) {
  if (g.d === day) return false;
  const n = g.d ? Math.max(1, Math.round((Date.parse(day) - Date.parse(g.d)) / 86400e3)) : 1;
  g.d = day; g.v = Math.min(VIGOR.max, g.v + VIGOR.day * n); g.u = 0;
  return true;
}
// 사냥으로 얻을 경험치 xp 에 활력을 쓴다(g 를 고친다). 돌려주는 값은 곱할 배율
export function spendVigor(g, xp, lv) {
  if (lv < VIGOR.lv || !(xp > 0)) return 1;
  const h = xp / hourXp(lv), a = Math.min(g.v, h), b = h - a, c = Math.min(b, Math.max(0, VIGOR.calm - g.u)), d = b - c;
  g.v -= a; if (g.v < 1e-6) g.v = 0; g.u += b;
  return (a * VIGOR.mul + c + d * VIGOR.tired) / h;
}
// full 활력 있음 | calm 제값 | tired 고단함
export const vigorState = (g, lv) => (lv < VIGOR.lv ? 'none' : g.v > 0 ? 'full' : g.u < VIGOR.calm ? 'calm' : 'tired');

// ---------------------------------------------------------------- 레벨의 마디
// 한 레벨이 길어진 만큼, 넷으로 나눈 마디마다 작은 보상을 준다(마지막 마디는 레벨이 오를 때)
export const KNOTS = 4;
export const knotOf = (lv, xp) => lv * KNOTS + Math.min(KNOTS - 1, Math.floor((xp / Math.max(1, xpToNext(lv))) * KNOTS));
export function knotReward(k) {
  const lv = Math.floor(k / KNOTS), q = k % KNOTS, items = [['essence', 1 + Math.floor(lv / 6)]];
  if (q === 2) items.push([lv % 2 ? 'stone_w' : 'stone_a', 1 + Math.floor(lv / 14)]);
  if (q === 0) items.push(['stone_w', 1 + Math.floor(lv / 16)], ['stone_a', 1 + Math.floor(lv / 16)]);
  return { gold: 40 + lv * 14, items };
}

// 옛 저장(xv 가 없는 것)의 레벨 안 경험치를 같은 몫만큼 새 곡선으로 옮긴다
export const PACE = 2;
export const movePace = (xp, lv) => Math.floor(Math.min(0.999, Math.max(0, xp) / Math.max(1, oldNeed(lv))) * xpToNext(lv));
// 화면에 적을 말: 활력이 남은 시간(또래 몬스터를 잡는 사냥의 시간)
export function vigorText(g, lv) {
  const st = vigorState(g, lv), m = Math.round(g.v * 60), t = m >= 60 ? `${Math.floor(m / 60)}시간${m % 60 ? ` ${m % 60}분` : ''}` : `${Math.max(1, m)}분`;
  return st === 'none' ? '' : st === 'full' ? `활력 ${t}` : st === 'calm' ? '활력 없음' : '고단함';
}
export const VIGOR_SAY = { full: '사냥 경험치를 두 배로 얻습니다. 날마다 두 시간치씩 차고 여섯 시간치까지 모입니다.', calm: '활력을 다 써서 사냥 경험치가 제값입니다. 내일 다시 찹니다.', tired: '오늘은 오래 싸웠습니다. 사냥 경험치가 열에 넷으로 줄어듭니다. 임무와 던전, 생활은 그대로입니다.' };

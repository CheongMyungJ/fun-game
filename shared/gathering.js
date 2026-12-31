// 채집의 손맛: 캐는 동안 정해진 박자에 맞춰 누르면 덤을 얻고 빨리 끝난다. 누르지 않아도 예전처럼 캔다
export const BEAT = { good: 230, fine: 110, first: 800, tail: 350, lag: 1500, idle: 0.4 };    // ms. idle: 손을 놓고 캔 몫의 경험치
const COUNT = { herb: 2, ore: 3, wood: 3 };

// 박자를 두드릴 때(ms). 종류마다 가락이 다르다: 약초는 느긋하게 두 번, 돌은 고르게 세 번, 나무는 점점 빠르게 세 번
export function beatsFor(kind, dur, rnd = Math.random) {
  const n = COUNT[kind], span = dur * 1000 - BEAT.first - BEAT.tail;
  if (!n || span < 500) return [];
  const at = kind === 'wood' ? [0, 0.58, 1] : kind === 'ore' ? [0, 0.5, 1] : [0.1, 0.9];
  return at.map((a, i) => Math.round(BEAT.first + span * a + (i && i < n - 1 ? (rnd() - 0.5) * 160 : 0)));
}
// 2 딱 맞음, 1 맞음, 0 놓침
export const judge = (off) => (Math.abs(off) <= BEAT.fine ? 2 : Math.abs(off) <= BEAT.good ? 1 : 0);

// 딱 맞출수록 잘 나오는 귀한 것
export const RARE_FIND = { base: 0.003, fine: 0.012, of: { herb: 'sansam', ore: 'clear_quartz', wood: 'thunder_wood' } };

// 밤의 뱃속: 별자리 잇기, 떠도는 별빛, 그리고 어둑시니와의 싸움. 서버(server/game/nightfight.js)와 화면(client/src/nightfight.js)이 함께 쓰는 수.
//   어둑시니는 쳐다볼수록 커진다. 눈을 뜰 때 등을 돌리면 쪼그라든다.
export const NIGHT = {
  // 별자리 잇기: 반짝인 차례대로 밟는다
  dipper: { rounds: [3, 4, 5], hard: [4, 5, 6], show: 0.75, wait: 1.2, rad: 1.35, slip: 0.14, help: 2 },
  // 떠도는 별빛: 빛 안에 있어야 숨을 쉰다
  drift: { rad: 5.4, sec: 55, burn: 0.045, armor: 0.65, warn: 2.5 },
  introSec: 4.2, endSec: 7.4,       // 깨어나는 장면과 스러지는 장면
  // 싸움
  size: 5, sizeAtk: 0.1, sizeThick: 0.05,          // 한 단계마다 세지고 단단해진다
  gaze: { warn: 2.4, ang: 1.35, pct: 0.36, every: [19, 17, 15], weak: 2.8, frail: 0.25, dark: 3 },
  black: { warn: 3.4, rad: 3.7, pct: 0.55, lie: 0.75, every: [0, 24, 20] },
  split: { at: [0.66, 0.33], n: [4, 5], r: 9.5, warn: 1.2, sec: 11, need: 0.016, pct: 0.42, weak: 5.5 },
  last: { at: 0.15, frail: 0.3, haste: 1.3 },
};
// 북두칠성 모양의 디딤돌 일곱 [x, z] (방 한가운데 기준)
export const STONES = [[8.2, -5.6], [8.8, 0.2], [3.4, 2.6], [1.4, -3.2], [-3.4, -4.6], [-7.2, -3.4], [-10, 1.6]];
// 떠도는 별빛의 자리. t: 시작한 뒤 흐른 초, k: 사람마다 다르지 않은 씨앗 0..1
export function driftAt(t, k = 0) {
  const a = t * 0.21 + k * 6.283, b = t * 0.31 + k * 3.1;
  return [Math.sin(a) * 7.4 + Math.sin(b * 1.7) * 1.2, Math.sin(a * 1.62 + 1.1) * 6.6 + Math.cos(b) * 1.2];
}

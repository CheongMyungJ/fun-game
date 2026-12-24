// 하늘 마루: 첫 범과의 마지막 싸움. 서버(server/game/skyfight.js)와 화면(client/src/skyfight.js)이 함께 쓰는 수.
//   빛(hue) 1 해, 2 달. 사람마다 하나를 들고(언제든 바꿔 든다), 범도 하나를 두른다
//   범을 벨 때: 반대되는 빛은 깊이 베고(opp), 같은 빛은 스며들어 거의 다치지 않는다(same)
//   범이 벨 때: 같은 빛을 들고 있으면 스며들어 다치지 않고 기세와 빛이 차오른다. 다른 빛이면 더 아프다(foe)
export const SUN = 1, MOON = 2;
export const other = (h) => 3 - h;
export const HUE_NAME = ['', '해', '달'];

export const SKY = {
  swapCd: 1.0,                 // 빛을 바꿔 든 뒤 다시 바꿀 수 있을 때까지(초)
  climbCd: 0.3,                // 줄 위에서는 더 빨리 바꿔 든다
  grace: 0.2,                  // 바꾸기 직전의 빛도 이만큼은 쳐준다(통신이 늦어도 억울하지 않게)
  opp: 1.35, same: 0.3, foe: 1.25,
  turn: [16, 14, 11], turnWarn: 1.4,          // 단계마다 범의 빛이 바뀌는 사이, 바뀌기 전의 예고
  full: 100, soak: { hit: 13, wave: 9, sector: 15, eclipse: 22 }, breakSec: 4.5,      // 스며든 빛이 가득 차면 범이 비틀거린다
  introSec: 5.4, endSec: 7,
  special: [15, 13, 11.5],     // 단계마다 큰 재주 사이의 시간
  wave: { speed: 11, thick: 1.3, far: 36, gap: 1.15, pct: 0.17, warn: 1.1 },
  sector: { warn: 2.7, gap: 1.35, pct: 0.24 },
  eclipse: { warn: 3.2, pct: 0.4 },
  climbAt: [0.7, 0.36],        // 체력이 이만큼 남으면 줄을 타고 달아난다
  climb: { sec: 24, ropeIn: 1.8, need: 6, notes: 11, first: 1.3, every: 1.05, late: 0.24, slip: 0.04, snap: 0.12, r: 9.5, h: 11 },
  cutDmg: 0.05, downSec: 7.5, frail: 0.25, heal: 0.05,
};
// 갈라진 바닥에서 (dx,dz) 가 어느 빛의 자리인가. a: 첫 조각이 시작하는 각, n: 조각 수
export function sectorHue(a, n, dx, dz, flip = 0) {
  const t = ((Math.atan2(dx, dz) - a) / (Math.PI * 2) + 4) % 1;
  return ((Math.floor(t * n) + flip) % 2) + 1;
}
// 줄을 탈 때 비추는 빛의 차례: 같은 빛이 셋 잇달아 오지 않는다
export function noteRow(n, rnd = Math.random) {
  const out = [];
  for (let i = 0; i < n; i++) { const a = out[i - 1], b = out[i - 2]; out.push(a && a === b ? other(a) : a ? (rnd() < 0.66 ? other(a) : a) : rnd() < 0.5 ? SUN : MOON); }
  return out;
}

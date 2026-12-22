// 돌발 사건: 사람이 있는 사냥터 근처에서 가끔 벌어진다. 가까이서 거든 사람 모두가 보상을 받는다.
export const FIELD_EVENTS = {
  raid: { name: '요괴 습격', glyph: '襲', sec: 180, text: '요괴 떼가 몰려듭니다! 모두 물리치세요.', goal: '몰려온 요괴를 물리치기' },
  gold: { name: '달아나는 금도깨비', glyph: '金', sec: 60, text: '금도깨비가 나타났습니다! 달아나기 전에 잡으세요.', goal: '달아나는 금도깨비 붙잡기' },
  seal: { name: '흔들리는 봉인', glyph: '封', sec: 150, text: '봉인이 흔들립니다! 원 안을 지키며 다시 묶으세요.', goal: '원 안을 지키며 봉인 다시 묶기' },
};
export const EVENT = { firstSec: 90, everySec: 300, jitterSec: 150, dist: [28, 60], range: 45, sealRad: 7, minPlayers: 1 };

// 첫 장면 '쫓기는 밤': 새로 만든 캐릭터가 검은 기운에 물들어 가는 산군에게 쫓겨 장승 고개를 넘어 범골로 내려온다.
//   도망치며 조작을 하나씩 배운다: 달리기 → 공격 → 구르기 → 필살기. 서버(server/game/prologue.js)와 화면(client/src/prologue.js)이 함께 쓴다.
//   자리는 모두 길을 따라 잰 거리(m)로 정한다. 저장 자료의 pro 에 배우던 단계가 남아, 끊겨도 그 단계부터 이어진다(0 이면 마쳤거나 해당 없음)
export const ROAD = [[-20, -165], [-45, -110], [-62, -40], [-47, 0], [-35, 30], [-8, 110]];
const LEN = [0];
for (let i = 1; i < ROAD.length; i++) LEN.push(LEN[i - 1] + Math.hypot(ROAD[i][0] - ROAD[i - 1][0], ROAD[i][1] - ROAD[i - 1][1]));

// 길을 따라 d 미터 간 자리 [x, z, 나아가는 쪽]. off: 나아가는 쪽에서 볼 때 왼쪽으로 비킨 거리
export function roadPos(d, off = 0) {
  let i = 1;
  while (i < ROAD.length - 1 && d > LEN[i]) i++;
  const [a, b] = [ROAD[i - 1], ROAD[i]], L = LEN[i] - LEN[i - 1], t = (d - LEN[i - 1]) / L, ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
  return [a[0] + (b[0] - a[0]) * t + uz * off, a[1] + (b[1] - a[1]) * t - ux * off, Math.atan2(ux, uz)];
}
// 그 자리에서 가장 가까운 길 { d: 길을 따라 잰 거리, off: 길에서 벗어난 거리 }
export function roadAt(x, z) {
  let best = { d: 0, off: Infinity };
  for (let i = 1; i < ROAD.length; i++) {
    const [a, b] = [ROAD[i - 1], ROAD[i]], L = LEN[i] - LEN[i - 1], ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
    const t = Math.max(i === 1 ? -30 : 0, Math.min(L, (x - a[0]) * ux + (z - a[1]) * uz)), off = Math.hypot(x - a[0] - ux * t, z - a[1] - uz * t);
    if (off < best.off) best = { d: LEN[i - 1] + t, off };
  }
  return best;
}

export const GATE = Math.round(LEN[2]);              // 장승 한 쌍이 선 고갯마루
export const PRO = {
  start: 20, tiger: 5,                                // 처음에 선 곳과 산군이 나타나는 곳
  pounce: [52, 92],                                   // 여기를 지나면 산군이 등 뒤로 덮친다
  pass: GATE + 9,                                     // 여기까지 오면 고개를 넘은 것으로 친다
  imps: [[GATE + 19, 0], [GATE + 17, -3], [GATE + 20, 3]],   // 졸개가 튀어나오는 곳: 하나, 그다음 둘
  hold: GATE - 9,                                     // 금줄 앞에서 산군이 서성이는 곳
  block: 10,                                          // 구르기를 배울 때 이만큼 앞을 막아선다
  need: 2, tries: 6,                                  // 구르기는 두 번 성공하면 넘어간다. 여섯 번 안에 못 해도 넘어간다
  far: 26,                                            // 길에서 이보다 멀어지면 길로 되돌린다
  hurt: { tiger: 0.13, imp: 0.05 }, floor: 0.3,       // 맞으면 체력의 몇 할이 깎이나. 이 밑으로는 내려가지 않는다
  wait: 40, xp: 100,                                  // 화면의 준비를 기다리는 가장 긴 시간(초). 마치거나 건너뛰면 얻는 경험치
};

// 이어서 시작할 때 설 자리
export const STEP_AT = [0, PRO.start, GATE + 10, GATE + 14, GATE + 24, GATE + 24];
export const PRO_LAST = 4;
export const cleanPro = (v) => Math.max(0, Math.min(PRO_LAST, v | 0));

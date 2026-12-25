// 비무장: 범골 마을 남동쪽의 둥근 모래판. 들판에 서 있는 그대로가 겨루는 자리이고, 겨룰 때는 같은 자리의 '그 두 사람만의 판'으로 옮겨 간다(server/game/bimu.js)
//   가운데에서 재는 방위 a 의 자리는 (sin a, cos a). 문은 마을 쪽, 심판석은 그 맞은편, 구경꾼의 층계 자리는 양옆이다
export const RING = { x: 60, z: 276, r: 13.5, flat: 23, h: 5.4, name: '비무장' };
export const RING_GATE = Math.atan2(-58, -64);                              // 마을에서 들어오는 문
export const RING_AXIS = RING_GATE + Math.PI / 2;                           // 두 사람이 마주 서는 줄
export const RING_STAND = 6.5;                                              // 가운데에서 첫 자리까지
export const ringAt = (a, d) => [RING.x + Math.sin(a) * d, RING.z + Math.cos(a) * d];
export const ringDist = (x, z) => Math.hypot(x - RING.x, z - RING.z);
export const onRing = (x, z, pad = 0) => ringDist(x, z) < RING.flat + pad;
// 겨루는 동안 줄 밖으로는 나가지 못한다
export const inRing = (x, z, pad = 0) => ringDist(x, z) < RING.r + pad;
// 첫째·둘째 사람이 서는 자리 [x, z, 바라보는 쪽]
export function standOf(i) {
  const a = RING_AXIS + (i ? Math.PI : 0), [x, z] = ringAt(a, RING_STAND);
  return [x, z, a + Math.PI];
}
// 둘레의 살림(world.js 의 STRUCTURE_LIST 에 더해진다). [kind, 방위, 거리, rot 을 가운데로 돌릴 때 더할 값, 그 밖]
const P = Math.PI, T = RING_GATE + P;
export const RING_SET = [
  ['ringgate', RING_GATE, 21, 0], ['ringtent', T, 18.6, 0], ['ringboard', RING_GATE + 0.42, 21.6, P, { v: 0 }],
  ['bigdrum', T + 0.36, 17.2, 0], ['bigdrum', T - 0.36, 17.2, 0],
  ...[-1, 1].map((s) => ['ringseat', RING_GATE + s * (P / 2), 0, 0, { side: s }]),
  ...[0.27, -0.27, P - 0.56, P + 0.56].map((d, i) => ['ringflag', RING_GATE + d, 17.6, 0, { v: i }]),
];
// 층계 자리: 방위로 ±span 만큼 두르는 세 단. 겨루지 않을 때도 서 있어서 부딪힌다
export const SEAT = { from: 15.6, step: 1.35, rows: 3, rise: 0.42, span: 0.86 };
export function seatAt(x, z, pad = 0) {
  const d = ringDist(x, z); if (d < SEAT.from - pad || d > SEAT.from + SEAT.step * SEAT.rows + pad) return false;
  const a = Math.atan2(x - RING.x, z - RING.z);
  for (const s of [-1, 1]) { let k = a - (RING_GATE + s * (P / 2)); k = Math.atan2(Math.sin(k), Math.cos(k)); if (Math.abs(k) < SEAT.span + pad / d) return true; }
  return false;
}

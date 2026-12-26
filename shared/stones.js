// 선바위: 사람의 걸음으로는 오르지 못하는 꼭대기가 평평한 바위. 땅 높이에 그대로 더해져(world.js deckHeight) 위에 설 수 있다.
//   r 꼭대기 반지름, y 꼭대기 높이, base 둘레 땅(물이면 바닥) 높이, sky: 뛰어서는 못 오르고 날아야 닿는다
export const STONES = [
  { id: 'r1', x: -78, z: 176, r: 3.2, y: 9.4, base: 3.4 },
  { id: 'r2', x: -104, z: -30, r: 3, y: 10.2, base: 3.6 },
  { id: 'r3', x: -327.6, z: -95.6, r: 3.4, y: 38.4, base: 31.4 },
  { id: 'r4', x: 299, z: -184.7, r: 3, y: 7.5, base: 0.9 },
  { id: 'r5', x: 372, z: -128, r: 3.4, y: 11.8, base: 5.1 },
  { id: 'r6', x: -121.2, z: -833.1, r: 3.2, y: 14.8, base: 7.6 },
  { id: 's1', x: 95, z: 55, r: 3, y: 15, base: -4, sky: 1 },
  { id: 's2', x: 488, z: 40, r: 3.4, y: 20, base: -5.6, sky: 1 },
  { id: 's3', x: -479.5, z: -53.6, r: 3.6, y: 23, base: -5.4, sky: 1 },
  { id: 's4', x: 38.4, z: -236.1, r: 3.2, y: 77, base: 58.6, sky: 1 },
  { id: 's5', x: 150, z: -1640, r: 3.4, y: 23, base: 2.9, sky: 1 },
];
export const STONE_BY_ID = Object.fromEntries(STONES.map((s) => [s.id, s]));
// 꼭대기는 조금 울퉁불퉁한 원이다(그림과 판정이 같은 모양을 쓴다)
export const stoneRim = (s, a) => s.r * (1 + 0.09 * Math.sin(a * 3 + s.x) + 0.05 * Math.sin(a * 5 + s.z));

const CELL = 32, near = new Map();
for (const s of STONES) for (let cx = Math.floor((s.x - s.r * 1.2) / CELL); cx <= Math.floor((s.x + s.r * 1.2) / CELL); cx++) for (let cz = Math.floor((s.z - s.r * 1.2) / CELL); cz <= Math.floor((s.z + s.r * 1.2) / CELL); cz++) { const k = cx * 4096 + cz; if (!near.has(k)) near.set(k, []); near.get(k).push(s); }
export function stoneAt(x, z) {
  const list = near.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL));
  if (list) for (const s of list) { const dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz); if (d < s.r * 0.86 || (d < s.r * 1.2 && d < stoneRim(s, Math.atan2(dx, dz)))) return s; }
  return null;
}
export const stoneTop = (x, z) => stoneAt(x, z)?.y ?? -Infinity;

// 바람기둥: 두루미가 들면 떠오른다. 높은 선바위 곁에 하나씩. by: 물 위에 있는 것은 걸어서 갈 수 있는 가까운 물가
export const DRAFTS = [
  { x: 82, z: 66, r: 5, top: 26, by: [67.5, 82.5] }, { x: 470, z: 52, r: 5, top: 32 }, { x: -466, z: -40, r: 5, top: 34, by: [-493.5, -52.5] }, { x: 26, z: -226, r: 4.5, top: 90 }, { x: 136, z: -1630, r: 5, top: 34 },
  { x: -96, z: 118, r: 5, top: 30 }, { x: 214, z: 212, r: 5, top: 34 }, { x: -262, z: -180, r: 5, top: 62 }, { x: 60, z: -700, r: 5, top: 34 },
];

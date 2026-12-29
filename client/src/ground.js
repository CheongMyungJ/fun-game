// 자동사냥이 제 사냥터를 두루 도는 법.
//   가까이(near 안, 처음 선 자리에서 reach 안)에 상대가 있으면 그것부터. 없으면 같은 사냥터 안의 먼 것을 찾아가고, 그마저 안 보이면 한 바퀴 돌며 찾는다.
//   넓은 사냥터에서는 되살아난 몬스터가 바깥쪽에 모여, 한자리만 지키면 곧 잡을 것이 없어진다.
//   먼 것을 고를 때는 그 사냥터의 몬스터만 본다. 다른 사냥터나 우두머리를 찾아 떠나지 않는다(우두머리는 가까이 있을 때만 전처럼 친다).
import { SPAWNS } from '@shared/world.js';
import { MONSTERS } from '@shared/monsters.js';

export const GROUND = { near: 32, reach: 44, keep: 50, rim: 12, look: 0.4, tour: 0.6 };
const LIST = SPAWNS.filter((s) => !MONSTERS[s.m].boss);
// 이 자리를 품은 사냥터들
export const groundsAt = (x, z) => LIST.filter((s) => Math.hypot(s.x - x, s.z - z) < s.r + 4);
export const inGrounds = (G, id, x, z) => G.some((s) => s.m === id && Math.hypot(s.x - x, s.z - z) < s.r + GROUND.rim);
// 돌아볼 자리 i: 한가운데와 둘레를 번갈아
export function tourAt(G, i) {
  const s = G[i % G.length], k = Math.floor(i / G.length);
  if (k % 4 === 0) return [s.x, s.z];
  const a = k * 2.4, d = s.r * GROUND.tour; return [s.x + Math.sin(a) * d, s.z + Math.cos(a) * d];
}

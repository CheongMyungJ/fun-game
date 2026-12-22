// 집터: 범골 마을 북동쪽, 강을 내려다보는 언덕. 담으로 둘러싸인 마당과 그 안의 집 한 채.
//   들판에서는 담과 대문이 막고 서 있고, 대문으로 들어가면 같은 자리의 '그 사람 집'으로 옮겨 간다(server/game/home.js).
//   집터 안의 자리는 앞(대문 쪽)이 +z 인 집터 좌표 [lx, lz] 로 다룬다. 서버와 화면이 함께 쓴다.
export const PLOT = { x: 48, z: 156, rot: -0.6, hw: 18, hd: 17, h: 6.9, name: '우리 집' };
const C = Math.cos(PLOT.rot), S = Math.sin(PLOT.rot);
PLOT.r = Math.hypot(PLOT.hw, PLOT.hd);

export const toLocal = (x, z) => { const dx = x - PLOT.x, dz = z - PLOT.z; return [dx * C - dz * S, dx * S + dz * C]; };
export const toWorld = (lx, lz) => [PLOT.x + lx * C + lz * S, PLOT.z - lx * S + lz * C];

// 집터의 담까지 거리. 안쪽이면 음수
export function plotDist(x, z) {
  const dx = x - PLOT.x, dz = z - PLOT.z;
  if (dx * dx + dz * dz > 6400) return 1e9;
  return Math.max(Math.abs(dx * C - dz * S) - PLOT.hw, Math.abs(dx * S + dz * C) - PLOT.hd);
}
export const inPlot = (x, z, pad = 0) => plotDist(x, z) < pad;

// 집 한 채. 뒤쪽 담 앞에 앉아 있고 앞에 툇마루와 디딤돌이 있다. door: 문의 반너비
export const HOUSE = { x: 7.5, z0: -15, z1: -7, porch: -5.7, step: -4.8, floor: 0.45, door: 1.7, wall: 0.16 };
export const GATE = { x: 1.7, out: 19.4 };
// 가구를 놓을 수 없는 자리 [x0, z0, x1, z1]: 집, 텃밭, 마구간, 대문 앞
export const KEEP = {
  house: [-HOUSE.x - 0.4, HOUSE.z0 - 0.4, HOUSE.x + 0.4, HOUSE.step - 0.1],
  garden: [8.7, 0.5, 16.9, 12.9],
  stable: [-17.6, -16.6, -9.2, -8],
  gate: [-2, 13.4, 2, PLOT.hd],
  door: [-HOUSE.door, HOUSE.z1 - 1.5, HOUSE.door, HOUSE.step],
};
// 텃밭 이랑의 가운데. 집이 커지면 차례로 늘어난다
export const BED = { w: 3.3, d: 2.3 };
export const BEDS = Array.from({ length: 8 }, (_, i) => [i % 2 ? 14.7 : 10.8, 2.2 + Math.floor(i / 2) * 3]);

// 바닥의 높이(땅에서 얼마나 높은가). 툇마루 앞은 디딤돌을 밟고 오르는 비탈로 친다
export function floorAt(lx, lz) {
  if (lx < -HOUSE.x || lx > HOUSE.x || lz < HOUSE.z0 || lz > HOUSE.step) return 0;
  return lz <= HOUSE.porch ? HOUSE.floor : HOUSE.floor * (HOUSE.step - lz) / (HOUSE.step - HOUSE.porch);
}
export function plotFloor(x, z) {
  if (plotDist(x, z) > 0) return -Infinity;
  const [lx, lz] = toLocal(x, z), f = floorAt(lx, lz);
  return f > 0 ? PLOT.h + f : -Infinity;
}
export const inHouse = (lx, lz) => Math.abs(lx) < HOUSE.x && lz > HOUSE.z0 && lz < HOUSE.z1;

// 막아서는 벽 [가운데 x, z, 반너비, 반깊이, 돌린 각]
const W = HOUSE.wall, FW = (HOUSE.x - HOUSE.door) / 2;
export const WALLS = [
  [0, HOUSE.z0, HOUSE.x + W, W], [-HOUSE.x, (HOUSE.z0 + HOUSE.z1) / 2, W, 4], [HOUSE.x, (HOUSE.z0 + HOUSE.z1) / 2, W, 4],
  [-HOUSE.door - FW, HOUSE.z1, FW, W], [HOUSE.door + FW, HOUSE.z1, FW, W],
];

// 반지름 r 인 몸을 상자들 밖으로 밀어낸다. boxes: [x, z, 반너비, 반깊이, 각]. 집터 좌표를 고쳐서 돌려준다
export function pushOut(p, r, boxes) {
  for (let pass = 0; pass < 2; pass++) for (const [bx, bz, hw, hd, a = 0] of boxes) {
    const dx = p[0] - bx, dz = p[1] - bz, c = Math.cos(a), s = Math.sin(a);
    const u = dx * c - dz * s, v = dx * s + dz * c, ou = hw + r - Math.abs(u), ov = hd + r - Math.abs(v);
    if (ou <= 0 || ov <= 0) continue;
    let nu = u, nv = v;
    const eu = Math.abs(u) - hw, ev = Math.abs(v) - hd;
    if (eu > 0 && ev > 0) {            // 모서리는 둥글게
      const d = Math.hypot(eu, ev);
      if (d >= r) continue;
      nu = Math.sign(u) * (hw + eu / d * r); nv = Math.sign(v) * (hd + ev / d * r);
    } else if (ou < ov) nu = (u < 0 ? -1 : 1) * (hw + r); else nv = (v < 0 ? -1 : 1) * (hd + r);
    p[0] = bx + nu * c + nv * s; p[1] = bz - nu * s + nv * c;
  }
  p[0] = Math.max(-PLOT.hw + r + 0.3, Math.min(PLOT.hw - r - 0.3, p[0]));
  p[1] = Math.max(-PLOT.hd + r + 0.3, Math.min(PLOT.hd - r - 0.3, p[1]));
  return p;
}

// 두 상자가 겹치는가(가르는 축 찾기). 살짝 맞닿는 것은 봐준다
export function boxesHit(a, b, slack = 0.04) {
  const ax = (o, k) => { const t = o[4] || 0; return k ? [Math.sin(t), Math.cos(t)] : [Math.cos(t), -Math.sin(t)]; };
  for (const [o, q] of [[a, b], [b, a]]) for (const k of [0, 1]) {
    const n = ax(o, k), q0 = ax(q, 0), q1 = ax(q, 1);
    const d = Math.abs((q[0] - o[0]) * n[0] + (q[1] - o[1]) * n[1]);
    if (d > (k ? o[3] : o[2]) + Math.abs(q0[0] * n[0] + q0[1] * n[1]) * q[2] + Math.abs(q1[0] * n[0] + q1[1] * n[1]) * q[3] - slack) return false;
  }
  return true;
}

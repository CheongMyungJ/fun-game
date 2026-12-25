// 주막: 문으로 걸어 들어가는 건물(따로 떨어진 공간이 아니다). 벽·상·자리와 바닥 높이를 서버와 화면이 함께 쓴다.
//   주막 안의 자리는 가운데가 원점이고 문 쪽이 +z 인 주막 좌표 [lx, lz] 로 다룬다. 어디에 서 있는지는 shared/town.js
export const INN = { x: 6.1, z0: -4.9, z1: 2.5, porch: 4.1, step: 4.9, floor: 0.32, door: 1.6, wall: 0.16, h: 2.85, w: 12.6, d: 9.8 };
// 주모가 서는 자리(술청 뒤)와 가야금 타는 자리
export const KEEPER = [-3.6, -3.0], STAGE = [4.75, -3.95], HEARTH = [0.1, -0.85], TELLER = [1.35, -0.55];      // 이야기꾼은 화덕 곁에 선다
// 상 [x, z]. 자리는 상마다 넷: 앞(남) 뒤(북) 왼 오른
export const TABLES = [[-3.75, 0.62], [3.5, 0.95], [3.2, -1.8], [0.15, -3.4]];
export const TABLE = { w: 1.4, d: 0.9, h: 0.36 };
export const SEATS = TABLES.flatMap(([x, z], t) => [[x, z + 0.92, Math.PI, t], [x, z - 0.92, 0, t], [x - 1.14, z, Math.PI / 2, t], [x + 1.14, z, -Math.PI / 2, t]]);
// 늘 앉아 있는 단골의 자리(손님은 앉을 수 없다)
export const REGULARS = [5, 7, 10, 13];
export const seatOpen = (s) => Number.isInteger(s) && s >= 0 && s < SEATS.length && !REGULARS.includes(s);

// 막아서는 것 [x, z, 반너비, 반깊이]
const FW = (INN.x - INN.door) / 2, ZM = (INN.z0 + INN.z1) / 2, ZH = (INN.z1 - INN.z0) / 2;
export const INN_WALLS = [
  [0, INN.z0, INN.x + INN.wall, INN.wall], [-INN.x, ZM, INN.wall, ZH], [INN.x, ZM, INN.wall, ZH],
  [-INN.door - FW, INN.z1, FW, INN.wall], [INN.door + FW, INN.z1, FW, INN.wall],
];
export const INN_BOXES = [
  ...TABLES.map(([x, z]) => [x, z, TABLE.w / 2, TABLE.d / 2]),
  [-3.8, -1.9, 1.75, 0.34], [-3.4, -4.4, 2.5, 0.42], [STAGE[0], STAGE[1], 1.15, 0.78], [HEARTH[0], HEARTH[1], 0.42, 0.42],
];

// 주막마다의 상차림. price 는 한 상 값(같은 상에 앉은 이들이 함께 먹는다)
export const DISHES = {
  beomgol: { name: '장터국밥 한 상', what: '뜨끈한 국밥과 막걸리', price: 60, min: 20, buff: { regen: 6, mhp: 0.06 } },
  naru: { name: '갯바람 회 한 상', what: '오늘 잡은 생선회와 해물탕', price: 180, min: 20, buff: { atk: 0.05, crit: 0.02 } },
  sanchae: { name: '산나물 비빔밥 한 상', what: '곰취쌈과 더덕구이', price: 260, min: 20, buff: { def: 0.08, mhp: 0.06 } },
  reed: { name: '메밀국수 한 상', what: '벼랑 메밀로 뽑은 국수와 전', price: 420, min: 20, buff: { atk: 0.05, mhp: 0.05 } },
  hin: { name: '화덕 만둣국 한 상', what: '김이 오르는 만둣국', price: 560, min: 25, buff: { def: 0.06, mhp: 0.08, warm: 1 } },
  susu: { name: '수수팥떡 한 상', what: '갓 찐 수수팥떡과 곶감 띄운 수정과', price: 740, min: 25, buff: { atk: 0.07, regen: 14 } },
  star: { name: '별나물밥 한 상', what: '은하 물로 지은 밥과 별꽃 나물', price: 960, min: 25, buff: { atk: 0.05, def: 0.05, mhp: 0.06 } },
};
export const INN_REST = { sec: 20, xp: 0.03, min: 15, hp: 0.05, mp: 0.05 };      // 앉은 지 sec 초 뒤에 '푹 쉼', 앉아 있는 동안 1초마다 차는 체력과 기력

export const TAVERNS = [];           // { i, id, name, x, z, rot, y, look } — shared/world.js 가 채운다
export function addTavern(o) { const t = { ...o, i: TAVERNS.length, c: Math.cos(o.rot), s: Math.sin(o.rot) }; TAVERNS.push(t); return t; }
export const innLocal = (t, x, z) => { const dx = x - t.x, dz = z - t.z; return [dx * t.c - dz * t.s, dx * t.s + dz * t.c]; };
export const innWorld = (t, lx, lz) => [t.x + lx * t.c + lz * t.s, t.z - lx * t.s + lz * t.c];
// 바닥이 땅보다 얼마나 높은가. 툇마루 가장자리는 디딤돌을 밟고 오르는 비탈로 친다
export function innRise(lx, lz) {
  const d = Math.min(INN.x + 0.35 - Math.abs(lx), INN.step - lz, lz - INN.z0 + 0.35);
  return d <= 0 ? 0 : INN.floor * Math.min(1, d / 0.8);
}
export function innFloor(x, z) {
  for (const t of TAVERNS) {
    const dx = x - t.x, dz = z - t.z;
    if (dx * dx + dz * dz > 70) continue;
    const r = innRise(dx * t.c - dz * t.s, dx * t.s + dz * t.c);
    if (r > 0) return t.y + r;
  }
  return -Infinity;
}
// 그 자리가 방 안인 주막
export function innAt(x, z) {
  for (const t of TAVERNS) {
    const dx = x - t.x, dz = z - t.z;
    if (dx * dx + dz * dz > 70) continue;
    const lx = dx * t.c - dz * t.s, lz = dx * t.s + dz * t.c;
    if (Math.abs(lx) < INN.x && lz > INN.z0 && lz < INN.z1 + 0.1) return t;
  }
  return null;
}

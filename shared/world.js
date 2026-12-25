// 월드 정의: 지형 함수, 마을, 지역, 스폰, 채집지, NPC.
// 좌표계: x = 동쪽(+), z = 남쪽(+), y = 위. 북쪽은 -z.
// 방향(yaw) r 의 전방 벡터는 (sin r, cos r) 이다. (three.js 에서 rotation.y = r 인 +Z 전방 모델과 같다)
import { fbm, vnoise, smoothstep, lerp, distToPolyline, distToSegment, mulberry32, clamp } from './noise.js';
import { MAX_WADE_DEPTH } from './constants.js';
import { dungeonAt, dungeonHeight } from './dungeons.js';
import { stoneTop } from './stones.js';
import { onSpot } from './nm/spots.js';
import { inJine, JINE_PLACE, jineGround } from './jine.js';
import { RING, RING_SET, RING_GATE, ringAt, ringDist, onRing } from './ring.js';
import { PLOT, plotDist, plotFloor, inPlot, toWorld } from './plot.js';
import { STRUCTURES, LAYOUT, DECOR } from './town.js';
import { TAVERNS, KEEPER, TELLER, addTavern, innFloor, innWorld } from './tavern.js';
export { STRUCTURES };

// 땅은 넷이다: 가운데의 범의 땅, 바다 건너 북쪽의 흰뫼, 그 너머 해거름, 맨 끝의 별이 쏟아진 미리내. 격자는 x0..x0+w, z0..z0+d 를 덮는다
export const WORLD = { size: 1152, half: 576, x0: -576, z0: -2592, w: 1152, d: 3168, seaLevel: 0, seed: 20261, bound: 560, north: -2576 };
const S = WORLD.seed;
export const NORTH = { z: -575, cz: -925, lv: 30 };           // 이 선보다 북쪽은 흰뫼. 배는 lv 부터 태워 준다
export const DUSK = { z: -1344, cz: -1645, lv: 38 };          // 이 선보다 북쪽은 해거름. 까치들이 놓은 다리로 건넌다
export const MIRI = { z: -1920, cz: -2221, lv: 40 };          // 이 선보다 북쪽은 미리내. 달배를 타고 건넌다
export const isDusk = (z) => z < DUSK.z && z >= MIRI.z;
export const isMiri = (z) => z < MIRI.z;
export const isNorth = (z) => z < NORTH.z && z >= DUSK.z;
// 지도 한 장에 담는 넓이(한가운데와 한 변)
export const LANDS = [
  { id: 'south', name: '범의 땅', x: 0, z: 0, size: 1152 },
  { id: 'north', name: '흰뫼', x: 0, z: -925, size: 800 },
  { id: 'dusk', name: '해거름', x: 0, z: -1645, size: 580 },
  { id: 'miri', name: '미리내', x: 0, z: -2221, size: 580 },
];
export const landNo = (z) => (z >= NORTH.z ? 0 : z >= DUSK.z ? 1 : z >= MIRI.z ? 2 : 3);
export const landAt = (z) => LANDS[landNo(z)];

// ---------------------------------------------------------------- 마을
export const TOWNS = [
  { id: 'beomgol', name: '범골 마을', x: 0, z: 210, r: 46, h: 6, desc: '호랑이언덕 남쪽의 평화로운 시작 마을' },
  { id: 'naru', name: '해오름 나루', x: 375, z: 95, r: 42, h: 2.6, desc: '동쪽 바다를 낀 어촌 겸 무역항' },
  { id: 'sanchae', name: '구름재 산채', x: -300, z: -170, r: 40, h: 30, desc: '북서쪽 산중의 광부와 나무꾼 마을' },
  { id: 'hin', name: '흰여울 마을', x: 0, z: -700, r: 44, h: 4, desc: '봄을 잃어버린 북쪽 땅의 하나 남은 마을' },
];
export const TOWN_BY_ID = Object.fromEntries(TOWNS.map((t) => [t.id, t]));
export const SPAWN_POINT = { x: 3, z: 222, r: Math.PI };

// ---------------------------------------------------------------- 지형 특징
export const HILL = { x: 0, z: -255, sigma: 95, h: 62, cap: 52, summitR: 38 };
export const LAKE = { x: 95, z: 55, r: 42, name: '달못' };
export const RIVER = [[95, 55], [75, 120], [120, 175], [165, 250], [190, 330], [215, 420], [245, 600]];
export const BAY = { ax: 448, az: 95, bx: 620, bz: 95 };
export const MARSH = { x: 255, z: -225, r: 75 };
export const NETHER = { x: -35, z: -428, r: 66 };                                   // 저승 어귀(언덕 너머 북쪽 끝)
// 바람벌: 나루 북쪽, 억새가 물결치는 바닷가 벼랑. 남동쪽은 난파선이 떠밀려 온 모래톱이다
export const REED = { x: 402, z: -88, r: 116, edge: 474 };
export const REED_CAMP = { x: 351, z: -62, r: 13, h: 7.6 };                          // 벼랑 주막이 선 자리
export const ALTAR = { name: '산군의 제단', x: -430, z: 330, r: 20, h: 4 };          // 시련이 열리는 외딴섬. 걸어서는 갈 수 없다

// 흰뫼: 꼭대기에 얼어붙은 못을 이고 있는 산. 못으로 드는 길은 남쪽 어귀 하나뿐이다
export const PEAK = { x: 0, z: -1015, sigma: 105, h: 72, cap: 52, r: 31, floor: 50 };
const BAY_HIN = { ax: 0, az: -628, bx: 0, bz: -560 };
// 얼어붙은 못: 걸어 다닐 수 있고, 얼음못에서는 구멍을 뚫고 낚시를 한다
export const ICE = [
  { id: 'pond', name: '얼음못', x: 98, z: -872, r: 27, h: 3 },
  { id: 'sky', name: '하늘못', x: PEAK.x, z: PEAK.z, r: PEAK.r, h: PEAK.floor },
];
// 더운샘 골: 김이 오르는 웅덩이들
export const SPRINGS = [[252, -958, 11], [276, -984, 8], [228, -986, 7.5], [288, -948, 6.5], [240, -932, 6]];

// 해거름: 해가 저물다 말고 멈춘 땅. 남쪽 끝 쉼터에서 두 갈래 길이 붉은 수수밭으로 모인다
export const DUSK_CAMP = { name: '수숫골', x: 0, z: -1482, r: 16, h: 5.2 };
export const PASSES = { x: -112, z: -1580, r: 82 };                                    // 열두 고개
export const MILL = { x: 118, z: -1586, r: 78, pond: 13 };                             // 달방아 골과 달그림자 못
export const ROPEWOOD = { x: 122, z: -1738, r: 82 };                                   // 썩은 줄 숲
export const SORGHUM = { x: -56, z: -1744, r: 102 };                                   // 붉은 수수밭
export const FALL = { name: '범 떨어진 자리', x: -66, z: -1784, r: 21, h: 3.4 };       // 첫 범이 하늘에서 떨어져 파인 자리. 동아줄이 드리워 있다

// 걸을 수 있는 구조물 상판(다리, 선착장). rot 방향(sin,cos)이 길이 방향.
export const DECKS = [
  { id: 'bridge_east', kind: 'bridge', x: 126, z: 181, rot: Math.atan2(80, -28), len: 46, wid: 5, y: 2.0 },
  { id: 'pier_naru', kind: 'pier', x: 375 + 57, z: 95, rot: Math.PI / 2, len: 54, wid: 5, y: 2.2 },
  { id: 'pier_hin', kind: 'pier', x: 0, z: -643, rot: 0, len: 54, wid: 5, y: 2.2 },
];
// 지형을 특정 높이로 평탄화하는 곳(다리 양끝 등)
const FLATS = [];
for (const d of DECKS) {
  if (d.kind !== 'bridge') continue;
  const sx = Math.sin(d.rot), sz = Math.cos(d.rot);
  FLATS.push({ x: d.x + sx * (d.len / 2 + 2), z: d.z + sz * (d.len / 2 + 2), r: 7, h: d.y });
  FLATS.push({ x: d.x - sx * (d.len / 2 + 2), z: d.z - sz * (d.len / 2 + 2), r: 7, h: d.y });
}

// 길(장식 + 길찾기 안내용)
export const ROADS = [
  [[0, 165], [-8, 110], [-35, 30], [-62, -40], [-45, -110], [-20, -165], [-5, -205], [0, -232]],
  [[45, 205], [95, 188], [126, 181], [175, 160], [250, 125], [335, 98]],
  [[-45, 205], [-110, 185], [-165, 120], [-200, 50], [-245, -50], [-285, -125]],
  [[-110, 185], [-160, 240]],
  [[45, 205], [47, 188], [39.5, 172]],      // 집터로 가는 샛길
  [[18, 238], [23, 244.5], [29, 251], [38, 256.8], [46, 260.4]],      // 비무장으로 가는 길
  [[-290, -210], [-240, -255], [-195, -285]],
  [[350, 60], [300, -20], [225, -60], [200, -80]],
  [[225, -60], [240, -150], [255, -215]],
  [[255, -215], [190, -290], [130, -340]],
  [[130, -340], [70, -320], [35, -292]],
  [[-8, 110], [30, 86], [48, 74]],
  [[-195, -285], [-155, -345], [-100, -390], [-52, -412]],
  [[130, -340], [82, -382], [22, -410]],
  [[300, -20], [326, -44], [351, -70], [384, -96], [420, -120], [452, -146]],                // 바람벌
  [[384, -96], [414, -76], [440, -46], [449, -14]],
];
// 흰뫼의 길
const ROADS_N = [
  [[0, -744], [7, -800], [-9, -852], [10, -902], [-3, -940], [0, -972]],
  [[-43, -712], [-95, -738], [-150, -778], [-196, -838], [-226, -900], [-242, -950]],
  [[43, -712], [95, -738], [150, -782], [206, -842], [236, -892], [246, -930]],
  [[-9, -852], [-70, -872], [-150, -880], [-226, -900]],
  [[10, -902], [60, -880], [98, -845], [128, -800], [150, -782]],
];
// 미리내: 하늘에 난 구멍으로 별이 쏟아져 내린 밤의 땅. 은하가 땅 위로 흐르고, 북쪽 끝에는 별빛이 닿지 않는 어둠이 고여 있다
export const STAR_CAMP = { name: '별나루', x: 0, z: -2058, r: 16, h: 5 };
export const STARFIELD = { x: -92, z: -2124, r: 62 };                                  // 별밭
export const FORDS = { x: 98, z: -2160, r: 66 };                                       // 은하 여울
export const DOLMENS = { x: 128, z: -2268, r: 64 };                                    // 칠성 고개
export const LOOM = { x: -122, z: -2250, r: 62, at: [-126, -2262] };                   // 베틀 골짜기와 직녀의 베틀
export const CROWS = { x: -76, z: -2342, r: 54, nest: [-104, -2368] };                 // 까막 벼랑
export const NIGHT = { x: 54, z: -2354, r: 60, hole: 15 };                             // 밤의 끝
// 땅 위로 흐르는 은하. 깊어서 여울 세 곳으로만 건넌다
export const GALAXY = [[-330, -2214], [-224, -2202], [-164, -2184], [-112, -2188], [-58, -2204], [0, -2186], [52, -2176], [106, -2196], [164, -2214], [224, -2204], [330, -2220]];
export const GAL_FORDS = [[-112, -2188], [0, -2186], [106, -2196]];
// 별이 떨어져 파인 자리 [x, z, 반지름]
export const CRATERS = [[-70, -2104, 7], [-104, -2098, 6], [-128, -2120, 8], [-78, -2140, 6.5], [-108, -2152, 7], [-46, -2130, 5.5], [84, -2128, 6]];
// 북두칠성을 본떠 놓인 고인돌 일곱. 첫째 별부터 차례로
export const DIPPER = [[160, -2288], [162, -2268], [140, -2260], [134, -2279], [116, -2284], [101, -2282], [84, -2270]];

// 해거름의 길
const ROADS_D = [
  [[0, -1498], [-18, -1524], [-50, -1546], [-92, -1558], [-130, -1574], [-150, -1602], [-138, -1636], [-108, -1660], [-86, -1692], [-72, -1728], [-67, -1760]],
  [[0, -1498], [24, -1526], [62, -1548], [98, -1562], [138, -1574], [148, -1606], [140, -1650], [128, -1692], [116, -1736]],
  [[116, -1736], [66, -1752], [12, -1758], [-34, -1772]],
];
const ROADS_S = [...ROADS];
// 미리내의 길: 여울 세 곳을 건너 북쪽에서 다시 만난다
const ROADS_M = [
  [[0, -2074], [-26, -2094], [-58, -2112], [-92, -2124], [-116, -2150], [-112, -2188], [-114, -2216], [-118, -2242], [-106, -2278], [-88, -2308], [-76, -2336]],
  [[0, -2074], [28, -2098], [66, -2118], [98, -2142], [106, -2168], [106, -2196], [112, -2224], [124, -2252], [106, -2296], [80, -2326], [58, -2334]],
  [[0, -2074], [3, -2110], [0, -2150], [0, -2186], [4, -2222], [-34, -2240], [-78, -2240], [-118, -2242]],
  [[4, -2222], [44, -2236], [84, -2240], [124, -2252]],
  [[-76, -2336], [-34, -2344], [6, -2336], [58, -2334]],
];
ROADS.push(...ROADS_N, ...ROADS_D, ...ROADS_M);
// 열두 고개의 돌무더기: 고갯길을 따라 고르게 열둘
export const CAIRNS = (() => {
  const road = ROADS_D[0].slice(1, 9), out = [], legs = road.slice(1).map((b, i) => Math.hypot(b[0] - road[i][0], b[1] - road[i][1])), all = legs.reduce((a, b) => a + b, 0);
  for (let i = 0; i < 12; i++) {
    let d = (all * (i + 0.5)) / 12, k = 0;
    while (d > legs[k]) d -= legs[k++];
    const [ax, az] = road[k], [bx, bz] = road[k + 1], ux = (bx - ax) / legs[k], uz = (bz - az) / legs[k], side = i % 2 ? 3.6 : -3.6;
    out.push([Math.round((ax + ux * d + uz * side) * 10) / 10, Math.round((az + uz * d - ux * side) * 10) / 10]);
  }
  return out;
})();

export function roadDist(x, z) {
  let best = Infinity;
  for (const r of [ROADS_S, ROADS_N, ROADS_D, ROADS_M][landNo(z)]) {
    const d = distToPolyline(x, z, r);
    if (d < best) best = d;
  }
  return best;
}

// ---------------------------------------------------------------- 지형 높이
export function terrainHeight(x, z) {
  if (z < NORTH.z) return isMiri(z) ? miriHeight(x, z) : isDusk(z) ? duskHeight(x, z) : northHeight(x, z);
  const d = Math.hypot(x, z);
  const coast = 480 + (fbm(x / 95 + 7.3, z / 95 - 2.1, S + 1, 3) - 0.5) * 90;
  const m = smoothstep(coast + 35, coast - 70, d);
  let h = -9 + m * 14.5;
  h += (fbm(x / 75, z / 75, S + 2, 4) - 0.5) * 13 * m;
  h += (vnoise(x / 9, z / 9, S + 3) - 0.5) * 0.5 * m;

  // 북서쪽 산지
  const dm = Math.hypot(x + 300, z + 170);
  h += 23 * smoothstep(200, 70, dm) * m;

  // 호랑이언덕
  const dh = Math.hypot(x - HILL.x, z - HILL.z);
  let hill = HILL.h * Math.exp(-(dh * dh) / (HILL.sigma * HILL.sigma));
  if (hill > HILL.cap) hill = HILL.cap + (hill - HILL.cap) * 0.12;
  h += hill * m;
  if (dh < 50) h = lerp(h, SUMMIT_H, smoothstep(48, 30, dh));

  // 달못(호수), 강, 나루 앞바다
  const dl = Math.hypot(x - LAKE.x, z - LAKE.z);
  if (dl < LAKE.r + 12) h = lerp(h, Math.min(h, -4), smoothstep(LAKE.r + 10, LAKE.r - 12, dl));
  const dr = distToPolyline(x, z, RIVER);
  if (dr < 28) h = lerp(h, Math.min(h, -0.7), smoothstep(26, 6, dr));
  const db = distToSegment(x, z, BAY.ax, BAY.az, BAY.bx, BAY.bz);
  if (db < 75) h = lerp(h, Math.min(h, -6), smoothstep(70, 30, db));

  // 늪
  const dms = Math.hypot(x - MARSH.x, z - MARSH.z);
  if (dms < 92) h = lerp(h, 0.25 + (vnoise(x / 11, z / 11, S + 9) - 0.5) * 1.5, smoothstep(90, 55, dms));

  // 바람벌: 바람에 깎인 둔덕이 겹겹이 이어지다 벼랑으로 끊긴다
  const dw = Math.hypot(x - REED.x, z - REED.z);
  if (dw < 138) {
    const beach = smoothstep(-84, -52, z + (vnoise(x / 18, z / 18, S + 14) - 0.5) * 16), edge = REED.edge + (fbm(z / 34 + 2.7, x / 90, S + 15, 3) - 0.5) * 34;
    const roll = Math.sin((x * 0.42 + z * 0.9) / 11 + (vnoise(x / 40, z / 40, S + 16) - 0.5) * 5), land = 7.4 + roll * 1.7 + (vnoise(x / 26, z / 26, S + 17) - 0.5) * 3 + 8 * smoothstep(400, 456, x) * (1 - beach) - 4.6 * smoothstep(404, 446, x) * beach;
    const sea = smoothstep(edge + 6 + beach * 16, edge - 5 - beach * 26, x), f = -8 + (land + 8) * sea;
    h = lerp(h, f, smoothstep(136, 98, dw));
    const dc = Math.hypot(x - REED_CAMP.x, z - REED_CAMP.z);
    if (dc < REED_CAMP.r + 14) h = lerp(h, REED_CAMP.h, smoothstep(REED_CAMP.r + 13, REED_CAMP.r - 2, dc));
  }
  // 저승 어귀: 바닷가까지 이어지는 메마른 벌판
  const dn = Math.hypot(x - NETHER.x, z - NETHER.z);
  if (dn < 96) h = lerp(h, 3.4 + (vnoise(x / 17, z / 17, S + 11) - 0.5) * 3.4 + (vnoise(x / 6, z / 6, S + 12) - 0.5) * 0.7, smoothstep(94, 60, dn));
  // 산군의 제단
  const da = Math.hypot(x - ALTAR.x, z - ALTAR.z);
  if (da < ALTAR.r + 16) h = lerp(h, ALTAR.h, smoothstep(ALTAR.r + 15, ALTAR.r + 3, da));

  // 마을, 평탄화 지점
  for (let i = 0; i < TOWNS.length; i++) {
    const t = TOWNS[i];
    const dt = Math.hypot(x - t.x, z - t.z);
    if (dt < t.r + 30) h = lerp(h, t.h, smoothstep(t.r + 28, t.r - 4, dt));
  }
  for (let i = 0; i < FLATS.length; i++) {
    const f = FLATS[i];
    const df = Math.hypot(x - f.x, z - f.z);
    if (df < f.r + 10) h = lerp(h, f.h, smoothstep(f.r + 9, f.r - 1, df));
  }
  const dg = ringDist(x, z);        // 비무장
  if (dg < RING.flat + 12) h = lerp(h, RING.h, smoothstep(RING.flat + 11, RING.flat - 2, dg));
  h = jineGround(x, z, h);          // 지네골
  const dp = plotDist(x, z);        // 집터
  if (dp < 11) h = lerp(h, PLOT.h, smoothstep(10.5, 1, dp));
  return dungeonHeight(x, z, h);
}
export const SUMMIT_H = 58.5;

function northHeight(x, z) {
  const d = Math.hypot(x / 1.25, z - NORTH.cz);
  const coast = d > 200 ? 285 + (fbm(x / 85 + 3.1, z / 85 + 8.4, S + 21, 3) - 0.5) * 70 : 285;
  const m = smoothstep(coast + 30, coast - 55, d);
  let h = -9 + m * 15.4;
  if (m > 0) {
    h += (fbm(x / 70, z / 70, S + 22, 4) - 0.5) * 11 * m + (vnoise(x / 9, z / 9, S + 23) - 0.5) * 0.5 * m;
    // 얼음 벼랑: 서쪽으로 솟은 언 언덕
    const dc = Math.hypot(x + 262, z + 972);
    if (dc < 100) h += (15 * smoothstep(98, 58, dc) + 7 * smoothstep(46, 30, dc)) * m;
    // 흰뫼와 하늘못
    const dp = Math.hypot(x - PEAK.x, z - PEAK.z);
    let k = PEAK.h * Math.exp(-(dp * dp) / (PEAK.sigma * PEAK.sigma));
    if (k > PEAK.cap) k = PEAK.cap + (k - PEAK.cap) * 0.12;
    h += k * m;
    if (dp < 62) {
      const gap = smoothstep(0.66, 0.34, Math.abs(Math.atan2(x - PEAK.x, z - PEAK.z)));
      h = lerp(h, PEAK.floor + 10 * smoothstep(PEAK.r, PEAK.r + 13, dp) * (1 - gap), smoothstep(61, 47, dp));
    }
    // 더운샘 골: 움푹 꺼진 골짜기
    const ds = Math.hypot(x - 256, z + 962);
    if (ds < 88) h = lerp(h, 1.7 + (vnoise(x / 13, z / 13, S + 24) - 0.5) * 1.5, smoothstep(86, 48, ds));
    for (let i = 0; i < SPRINGS.length; i++) {
      const p = SPRINGS[i], q = Math.hypot(x - p[0], z - p[1]);
      if (q < p[2] + 5) h = lerp(h, -0.75, smoothstep(p[2] + 4, p[2] - 2.5, q));
    }
  }
  const db = distToSegment(x, z, BAY_HIN.ax, BAY_HIN.az, BAY_HIN.bx, BAY_HIN.bz);
  if (db < 75) h = lerp(h, Math.min(h, -6), smoothstep(70, 30, db));
  for (let i = 0; i < ICE.length; i++) {
    const p = ICE[i], q = Math.hypot(x - p.x, z - p.z);
    if (q < p.r + 12) h = lerp(h, p.h, smoothstep(p.r + (i ? 4 : 11), p.r - 0.5, q));
  }
  const t = TOWN_BY_ID.hin, dt = Math.hypot(x - t.x, z - t.z);
  if (dt < t.r + 30) h = lerp(h, t.h, smoothstep(t.r + 28, t.r - 4, dt));
  return dungeonHeight(x, z, h);
}
// 은하까지의 거리와, 여울이면 얕아지는 정도(0..1)
export const galaxyDist = (x, z) => distToPolyline(x, z, GALAXY);
const fordK = (x, z) => { let k = 0; for (const [fx, fz] of GAL_FORDS) k = Math.max(k, smoothstep(15, 7, Math.hypot((x - fx) * 1.15, (z - fz) * 0.55))); return k; };
function miriHeight(x, z) {
  const d = Math.hypot(x / 1.18, z - MIRI.cz);
  const coast = 213 + (d > 140 ? (fbm(x / 78 + 6.1, z / 78 - 3.3, S + 41, 3) - 0.5) * 46 : 0);
  const m = smoothstep(coast + 26, coast - 44, d);
  let h = -9 + m * 15;
  if (m > 0) {
    h += (fbm(x / 70, z / 70, S + 42, 4) - 0.5) * 10 * m + (vnoise(x / 9, z / 9, S + 43) - 0.5) * 0.5 * m;
    // 별밭: 별이 떨어져 움푹움푹 파인 너른 들
    const df = Math.hypot(x - STARFIELD.x, z - STARFIELD.z);
    if (df < 80) h = lerp(h, 5.6 + (vnoise(x / 32, z / 32, S + 44) - 0.5) * 3, smoothstep(78, 44, df) * m);
    // 은하 여울: 물가로 완만하게 내려가는 낮은 땅
    const dw = Math.hypot(x - FORDS.x, z - FORDS.z);
    if (dw < 84) h = lerp(h, 3.6 + (vnoise(x / 26, z / 26, S + 45) - 0.5) * 2.4, smoothstep(82, 48, dw) * m);
    // 칠성 고개: 높고 평평한 고갯마루
    const dd = Math.hypot(x - DOLMENS.x, z - DOLMENS.z);
    if (dd < 84) h = lerp(h, 11.5 + (vnoise(x / 24, z / 24, S + 46) - 0.5) * 2.2, smoothstep(82, 40, dd) * m);
    // 베틀 골짜기: 남북으로 길게 팬 골과 양옆의 등성이
    const dl = Math.hypot(x - LOOM.x, z - LOOM.z);
    if (dl < 80) { const u = Math.abs(x - LOOM.x + Math.sin((z - LOOM.z) / 26) * 7); h = lerp(h, 3.8 + 8.5 * smoothstep(24, 46, u) + (vnoise(x / 12, z / 12, S + 47) - 0.5) * 1.2, smoothstep(78, 46, dl) * m); }
    // 까막 벼랑: 북쪽으로 갈수록 층층이 높아진다
    const dc2 = Math.hypot(x - CROWS.x, z - CROWS.z);
    if (dc2 < 72) { const t = clamp((CROWS.z + 34 - z) / 24, 0, 2.99) , f = Math.floor(t); h = lerp(h, 6 + (f + smoothstep(0.3, 0.95, t - f)) * 4 + (vnoise(x / 10, z / 10, S + 48) - 0.5) * 0.9, smoothstep(70, 44, dc2) * m); }
    // 밤의 끝: 어둠이 고인 구덩이로 꺼져 내린다
    const dn = Math.hypot(x - NIGHT.x, z - NIGHT.z);
    if (dn < 78) h = lerp(h, 5.4 + (vnoise(x / 18, z / 18, S + 49) - 0.5) * 2 - 3.4 * smoothstep(NIGHT.hole + 12, NIGHT.hole - 4, dn), smoothstep(76, 44, dn) * m);
    for (const [cx, cz, r] of CRATERS) { const q = Math.hypot(x - cx, z - cz) / r; if (q < 1.7) h += q < 1 ? -1.7 * (1 - q * q) + 0.6 * q * q : 0.6 * smoothstep(1.7, 1, q); }
    // 은하: 깊은 물길. 여울에서는 발목까지 얕아진다
    const g = galaxyDist(x, z), wide = 8.5 + (vnoise(x / 20, z / 20, S + 50) - 0.5) * 3;
    if (g < wide + 16) h = lerp(h, lerp(-2.1, -0.32, fordK(x, z)), smoothstep(wide + 13, wide - 3, g));
    const dc = Math.hypot(x - STAR_CAMP.x, z - STAR_CAMP.z);
    if (dc < STAR_CAMP.r + 18) h = lerp(h, STAR_CAMP.h, smoothstep(STAR_CAMP.r + 17, STAR_CAMP.r - 1, dc));
  }
  return dungeonHeight(x, z, h);
}
function duskHeight(x, z) {
  const d = Math.hypot(x / 1.18, z - DUSK.cz);
  const coast = 213 + (d > 140 ? (fbm(x / 80 - 4.4, z / 80 + 2.7, S + 31, 3) - 0.5) * 46 : 0);
  const m = smoothstep(coast + 26, coast - 44, d);
  let h = -9 + m * 15;
  if (m > 0) {
    h += (fbm(x / 72, z / 72, S + 32, 4) - 0.5) * 9 * m + (vnoise(x / 9, z / 9, S + 33) - 0.5) * 0.5 * m;
    // 열두 고개: 물결처럼 거듭되는 등성이
    const dp = Math.hypot(x - PASSES.x, z - PASSES.z);
    if (dp < 98) h += (4.6 + 1.45 * Math.sin((x * 0.6 + z * 0.8) / 2.25 + (vnoise(x / 30, z / 30, S + 34) - 0.5) * 2)) * smoothstep(96, 58, dp) * m;
    // 달방아 골: 오목한 분지와 한가운데의 못
    const dm = Math.hypot(x - MILL.x, z - MILL.z);
    if (dm < 88) h = lerp(h, 2.5 + (vnoise(x / 15, z / 15, S + 35) - 0.5) * 1.3, smoothstep(86, 50, dm) * m);
    if (dm < MILL.pond + 7) h = lerp(h, -0.75, smoothstep(MILL.pond + 5, MILL.pond - 3, dm));
    // 썩은 줄 숲: 울퉁불퉁한 숲 바닥
    const dr = Math.hypot(x - ROPEWOOD.x, z - ROPEWOOD.z);
    if (dr < 90) h = lerp(h, 4.6 + (vnoise(x / 13, z / 13, S + 36) - 0.5) * 3.4, smoothstep(88, 56, dr) * m);
    // 붉은 수수밭: 너른 언덕배기와 범 떨어진 자리
    const ds = Math.hypot(x - SORGHUM.x, z - SORGHUM.z);
    if (ds < 110) h = lerp(h, 6.8 + (vnoise(x / 36, z / 36, S + 37) - 0.5) * 4 + (vnoise(x / 14, z / 14, S + 38) - 0.5) * 0.9, smoothstep(108, 70, ds) * m);
    const df = Math.hypot(x - FALL.x, z - FALL.z);
    if (df < FALL.r + 18) h = lerp(h, FALL.h + 4.4 * smoothstep(FALL.r - 7, FALL.r + 5, df), smoothstep(FALL.r + 17, FALL.r + 4, df));
    const dc = Math.hypot(x - DUSK_CAMP.x, z - DUSK_CAMP.z);
    if (dc < DUSK_CAMP.r + 18) h = lerp(h, DUSK_CAMP.h, smoothstep(DUSK_CAMP.r + 17, DUSK_CAMP.r - 1, dc));
  }
  return dungeonHeight(x, z, h);
}
export const iceAt = (x, z) => (isNorth(z) ? ICE.find((p) => Math.hypot(x - p.x, z - p.z) < p.r) || null : null);

// 구조물 상판 높이(없으면 -Infinity)
export function deckHeight(x, z) {
  for (let i = 0; i < DECKS.length; i++) {
    const d = DECKS[i];
    const dx = x - d.x, dz = z - d.z;
    const sx = Math.sin(d.rot), sz = Math.cos(d.rot);
    const along = dx * sx + dz * sz;
    const side = dx * sz - dz * sx;
    if (Math.abs(along) <= d.len / 2 && Math.abs(side) <= d.wid / 2) return d.y;
  }
  return Math.max(plotFloor(x, z), innFloor(x, z), stoneTop(x, z));          // 집터의 집 바닥, 주막의 마루, 선바위 꼭대기
}

// 캐릭터가 서는 높이
export function groundHeight(x, z) {
  return Math.max(terrainHeight(x, z), deckHeight(x, z));
}

export function inBounds(x, z) {
  return Math.abs(x) < WORLD.bound && z < WORLD.bound && z > WORLD.north;
}

// 걸어 들어갈 수 있는 곳인가 (깊은 물·세계 밖은 불가)
export function walkable(x, z) {
  return inBounds(x, z) && groundHeight(x, z) > -MAX_WADE_DEPTH;
}

export function isWater(x, z) {
  return terrainHeight(x, z) < -0.3 && deckHeight(x, z) === -Infinity;
}

// 낚시 가능 여부: 주변 6m 안에 물이 있는가. 가능하면 낚시터 종류를 돌려준다.
export function fishingSpotAt(x, z) {
  if (isNorth(z) && Math.hypot(x - ICE[0].x, z - ICE[0].z) < ICE[0].r + 3) return 'ice';
  let found = false;
  for (let i = 0; i < 8 && !found; i++) {
    const a = (i / 8) * Math.PI * 2;
    for (const dist of [3.5, 6.5]) {
      if (terrainHeight(x + Math.sin(a) * dist, z + Math.cos(a) * dist) < -0.35) { found = true; break; }
    }
  }
  if (!found) return null;
  if (isMiri(z)) return galaxyDist(x, z) < 26 && Math.abs(x) < 215 ? 'star' : 'cold';                    // 은하에는 별빛을 먹고 자란 물고기가 산다
  if (isDusk(z)) return Math.hypot(x - MILL.x, z - MILL.z) < MILL.r ? null : 'cold';                    // 달그림자 못에는 달만 산다
  if (isNorth(z)) return Math.hypot(x - 256, z + 962) < 60 ? null : 'cold';      // 더운샘에는 물고기가 살지 않는다
  if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 25) return 'lake';
  if (Math.hypot(x - MARSH.x, z - MARSH.z) < MARSH.r + 15) return 'marsh';
  if (distToPolyline(x, z, RIVER) < 40 && Math.hypot(x, z) < 420) return 'river';
  return 'sea';
}
export const FISH_SPOT_NAMES = { lake: '달못', river: '강', sea: '바다', marsh: '늪', ice: '얼음못', cold: '북쪽 바다', star: '은하' };

// ---------------------------------------------------------------- 지역(사냥터)
export const ZONES = [
  { id: 'field', name: '범골 들판', x: -10, z: 120, r: 95, biome: 'plains', lv: [1, 2] },
  { id: 'boar', name: '멧돼지 밭', x: -170, z: 250, r: 75, biome: 'plains', lv: [3, 4] },
  { id: 'pine', name: '늑대 숲', x: -210, z: 40, r: 90, biome: 'pine', lv: [5, 6] },
  { id: 'bamboo', name: '도깨비 터', x: 200, z: -80, r: 80, biome: 'bamboo', lv: [7, 10] },
  { id: 'pass', name: '장승 고개', x: -70, z: -50, r: 65, biome: 'pass', lv: [9, 10] },
  { id: 'maple', name: '여우고개', x: -190, z: -290, r: 75, biome: 'maple', lv: [12, 15] },
  { id: 'marsh', name: '이무기 늪', x: 255, z: -225, r: 75, biome: 'marsh', lv: [14, 15] },
  { id: 'ruins', name: '옛 성터', x: 125, z: -345, r: 65, biome: 'ruins', lv: [16, 17] },
  { id: 'hill', name: '호랑이언덕', x: 0, z: -255, r: 125, biome: 'hill', lv: [18, 20] },
  { id: 'nether', name: '저승 어귀', x: NETHER.x, z: NETHER.z, r: NETHER.r, biome: 'nether', lv: [22, 28] },
  { id: 'reed', name: '바람벌', x: REED.x, z: REED.z, r: REED.r, biome: 'reed', lv: [25, 29] },
  // 흰뫼
  { id: 'snowfield', name: '눈꽃벌', x: -178, z: -790, r: 86, biome: 'snowfield', lv: [30, 31] },
  { id: 'birch', name: '자작숲', x: 178, z: -792, r: 88, biome: 'birch', lv: [32, 34] },
  { id: 'spring', name: '더운샘 골', x: 256, z: -962, r: 74, biome: 'spring', lv: [34, 35] },
  { id: 'cliff', name: '얼음 벼랑', x: -262, z: -972, r: 88, biome: 'cliff', lv: [35, 36] },
  { id: 'peak', name: '흰뫼', x: PEAK.x, z: PEAK.z + 5, r: 122, biome: 'peak', lv: [37, 40] },
  // 해거름
  { id: 'passes', name: '열두 고개', x: PASSES.x, z: PASSES.z, r: PASSES.r, biome: 'passes', lv: [38, 38] },
  { id: 'mill', name: '달방아 골', x: MILL.x, z: MILL.z, r: MILL.r, biome: 'mill', lv: [39, 39] },
  { id: 'ropewood', name: '썩은 줄 숲', x: ROPEWOOD.x, z: ROPEWOOD.z, r: ROPEWOOD.r, biome: 'ropewood', lv: [39, 39] },
  { id: 'sorghum', name: '붉은 수수밭', x: SORGHUM.x, z: SORGHUM.z, r: SORGHUM.r, biome: 'sorghum', lv: [40, 40] },
  // 미리내
  { id: 'starfield', name: '별밭', x: STARFIELD.x, z: STARFIELD.z, r: STARFIELD.r, biome: 'starfield', lv: [41, 42] },
  { id: 'fords', name: '은하 여울', x: FORDS.x, z: FORDS.z, r: FORDS.r, biome: 'fords', lv: [42, 43] },
  { id: 'dolmens', name: '칠성 고개', x: DOLMENS.x, z: DOLMENS.z, r: DOLMENS.r, biome: 'dolmens', lv: [44, 45] },
  { id: 'loom', name: '베틀 골짜기', x: LOOM.x, z: LOOM.z, r: LOOM.r, biome: 'loom', lv: [45, 46] },
  { id: 'crows', name: '까막 벼랑', x: CROWS.x, z: CROWS.z, r: CROWS.r, biome: 'crows', lv: [46, 47] },
  { id: 'nightend', name: '밤의 끝', x: NIGHT.x, z: NIGHT.z, r: NIGHT.r, biome: 'nightend', lv: [48, 50] },
];

export const CAMPS = [DUSK_CAMP, STAR_CAMP];
export const campAt = (x, z, pad = 6) => CAMPS.find((c) => Math.hypot(x - c.x, z - c.z) < c.r + pad) || null;
export const inCamp = (x, z, pad = 6) => !!campAt(x, z, pad);
// 사람이 있는 곳의 이름: 마을에 살지 않으면 둘레의 땅 이름으로 부른다
export const npcPlace = (n) => (n.at ? n.at : n.town ? TOWNS.find((t) => t.id === n.town).name : Math.hypot(n.x - REED_CAMP.x, n.z - REED_CAMP.z) < REED_CAMP.r + 4 ? '벼랑 주막' : inCamp(n.x, n.z) ? campAt(n.x, n.z).name : areaAt(n.x, n.z).name + ' 물가');

// 현재 위치의 지역 이름/정보. 마을 > 사냥터 > 야외 순.
const HOME_AREA = { kind: 'town', id: 'home', name: PLOT.name, safe: true };
// spring: 흰뫼에 봄을 되찾아 준 사람인가
export function areaAt(x, z, spring = false) {
  if (inPlot(x, z)) return HOME_AREA;
  for (const t of TOWNS) if (Math.hypot(x - t.x, z - t.z) < t.r + 6) return { kind: 'town', id: t.id, name: t.name, safe: true };
  const dn = dungeonAt(x, z);
  if (dn) return { kind: 'dun', id: dn.id, name: dn.name, biome: dn.mood };
  if (inJine(x, z, 6)) return { kind: 'wild', id: 'jine', name: JINE_PLACE, biome: 'plains' };
  if (onRing(x, z)) return { kind: 'wild', id: 'ring', name: RING.name, biome: 'plains' };
  const camp = campAt(x, z); if (camp) return { kind: 'wild', id: 'camp', name: camp.name, biome: isMiri(z) ? 'miri' : 'dusk' };
  if (onAltar(x, z)) return { kind: 'trial', id: 'altar', name: ALTAR.name, biome: 'altar' };
  let best = null, bestK = 1;
  for (const zn of ZONES) {
    const k = Math.hypot(x - zn.x, z - zn.z) / zn.r;
    if (k < bestK) { bestK = k; best = zn; }
  }
  if (best) return { kind: 'zone', id: best.id, name: best.name, biome: best.biome, lv: best.lv, k: bestK };
  if (isMiri(z)) return { kind: 'wild', id: 'miri', name: '미리내', biome: 'miri' };
  if (isDusk(z)) return { kind: 'wild', id: 'dusk', name: '해거름', biome: 'dusk' };
  if (isNorth(z)) return Math.hypot(x - ICE[0].x, z - ICE[0].z) < ICE[0].r + 8 ? { kind: 'wild', id: 'pond', name: ICE[0].name, biome: 'north' } : { kind: 'wild', id: 'north', name: spring ? '봄이 온 땅' : '봄 잃은 땅', biome: 'north' };
  if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 20) return { kind: 'wild', id: 'lake', name: LAKE.name, biome: 'plains' };
  return { kind: 'wild', id: 'wild', name: '범의 땅', biome: 'plains' };
}

export const onAltar = (x, z, pad = 14) => Math.hypot(x - ALTAR.x, z - ALTAR.z) < ALTAR.r + pad;

const HOME_TOWN = { id: 'home', name: PLOT.name, x: PLOT.x, z: PLOT.z, r: PLOT.r };
export function inTown(x, z) {
  if (inPlot(x, z, 3)) return HOME_TOWN;
  for (const t of TOWNS) if (Math.hypot(x - t.x, z - t.z) < t.r + 6) return t;
  return null;
}

// 지형 장식용 생태(나무 종류/밀도 결정). w 는 지역 중심에 가까울수록 1.
export function biomeAt(x, z) {
  if (Math.hypot(x - ALTAR.x, z - ALTAR.z) < ALTAR.r + 14) return { biome: 'altar', w: 1 };
  const dn = dungeonAt(x, z);
  if (dn) return { biome: dn.mood, w: 1 };
  const base = ['plains', 'north', 'dusk', 'miri'][landNo(z)];
  let best = base, w = 0;
  for (const zn of ZONES) {
    const k = 1 - Math.hypot(x - zn.x, z - zn.z) / (zn.r * 1.15);
    if (k > w) { w = k; best = zn.biome; }
  }
  if (base !== 'plains') return { biome: best, w: best === base ? 1 : w };
  const dm = Math.hypot(x + 300, z + 170);
  if (best === 'plains' && dm < 190) return { biome: 'pine', w: clamp(1 - dm / 190, 0, 1) };
  return { biome: best, w };
}

// ---------------------------------------------------------------- 몬스터 스폰
// m: 몬스터 id, (x,z,r): 스폰 원, n: 마릿수, respawn: 초
export const SPAWNS = [
  { m: 'imp', x: -65, z: 135, r: 48, n: 14, respawn: 12 },
  { m: 'imp', x: 8, z: 122, r: 32, n: 10, respawn: 12 },
  { m: 'boar', x: -170, z: 250, r: 60, n: 15, respawn: 15 },
  { m: 'wolf', x: -210, z: 40, r: 72, n: 17, respawn: 16 },
  { m: 'dokkaebi', x: 200, z: -80, r: 62, n: 16, respawn: 18 },
  { m: 'dokkaebi_boss', x: 236, z: -118, r: 4, n: 1, respawn: 240 },
  { m: 'jangseung', x: -70, z: -50, r: 52, n: 13, respawn: 18 },
  { m: 'fox', x: -190, z: -290, r: 62, n: 14, respawn: 20 },
  { m: 'gumiho', x: -222, z: -330, r: 4, n: 1, respawn: 240 },
  { m: 'imugi', x: 255, z: -225, r: 60, n: 14, respawn: 20 },
  { m: 'statue', x: 125, z: -345, r: 52, n: 14, respawn: 22 },
  { m: 'shadowtiger', x: -78, z: -240, r: 30, n: 5, respawn: 24 },
  { m: 'shadowtiger', x: 78, z: -240, r: 30, n: 5, respawn: 24 },
  { m: 'shadowtiger', x: 0, z: -338, r: 30, n: 5, respawn: 24 },
  { m: 'shadowtiger', x: -18, z: -178, r: 24, n: 4, respawn: 24 },
  { m: 'heukho', x: 0, z: -258, r: 3, n: 1, respawn: 600 },
  { m: 'yacha', x: -72, z: -414, r: 28, n: 8, respawn: 24 },
  { m: 'geuseundae', x: 8, z: -416, r: 28, n: 8, respawn: 24 },
  { m: 'bulgae', x: -34, z: -440, r: 26, n: 7, respawn: 24 },
  { m: 'gangcheori', x: -34, z: -472, r: 3, n: 1, respawn: 900 },
  // 바람벌
  { m: 'heojaebi', x: 340, z: -130, r: 34, n: 10, respawn: 24 },
  { m: 'gale', x: 424, z: -152, r: 34, n: 8, respawn: 24 },
  { m: 'susal', x: 453, z: -36, r: 19, n: 8, respawn: 24 },
  { m: 'topge', x: 437, z: -4, r: 24, n: 8, respawn: 24 },
  // 흰뫼
  { m: 'nundo', x: -150, z: -770, r: 46, n: 10, respawn: 22 },
  { m: 'snowman', x: -212, z: -806, r: 44, n: 9, respawn: 24 },
  { m: 'frostwolf', x: 140, z: -806, r: 42, n: 10, respawn: 24 },
  { m: 'changgwi', x: 206, z: -776, r: 46, n: 9, respawn: 24 },
  { m: 'jangsan', x: 244, z: -836, r: 3, n: 1, respawn: 900 },
  { m: 'toad', x: 256, z: -962, r: 54, n: 12, respawn: 24 },
  { m: 'icedeer', x: -262, z: -972, r: 60, n: 13, respawn: 24 },
  { m: 'spearman', x: -62, z: -958, r: 32, n: 7, respawn: 26 },
  { m: 'spearman', x: 66, z: -962, r: 32, n: 7, respawn: 26 },
  { m: 'bowman', x: -84, z: -1040, r: 34, n: 7, respawn: 26 },
  { m: 'bowman', x: 84, z: -1042, r: 34, n: 7, respawn: 26 },
  { m: 'spearman', x: 0, z: -1102, r: 32, n: 6, respawn: 26 },
  { m: 'dongjang', x: PEAK.x, z: PEAK.z - 6, r: 2, n: 1, respawn: 1200 },
  // 해거름
  { m: 'yagwang', x: -84, z: -1566, r: 36, n: 8, respawn: 24 },
  { m: 'yagwang', x: -138, z: -1606, r: 34, n: 7, respawn: 24 },
  { m: 'moonrabbit', x: 118, z: -1586, r: 52, n: 13, respawn: 24 },
  { m: 'ropesnake', x: 122, z: -1742, r: 54, n: 13, respawn: 24 },
  { m: 'mimictiger', x: -112, z: -1746, r: 32, n: 6, respawn: 26 },
  { m: 'mimictiger', x: -10, z: -1732, r: 32, n: 6, respawn: 26 },
  { m: 'mimictiger', x: -40, z: -1822, r: 22, n: 3, respawn: 26 },
  // 미리내
  { m: 'starling', x: -84, z: -2114, r: 34, n: 9, respawn: 24 },
  { m: 'starling', x: -118, z: -2142, r: 26, n: 5, respawn: 24 },
  { m: 'starox', x: 92, z: -2146, r: 38, n: 10, respawn: 26 },
  { m: 'jelly', x: 100, z: -2196, r: 28, n: 8, respawn: 24 },
  { m: 'jelly', x: 46, z: -2174, r: 22, n: 5, respawn: 24 },
  { m: 'dolman', x: 128, z: -2272, r: 46, n: 10, respawn: 28 },
  { m: 'silkspider', x: -122, z: -2250, r: 42, n: 13, respawn: 26 },
  { m: 'crowman', x: -72, z: -2338, r: 40, n: 13, respawn: 26 },
  { m: 'samjogo', x: CROWS.nest[0], z: CROWS.nest[1], r: 4, n: 1, respawn: 420 },
  { m: 'murk', x: 62, z: -2352, r: 40, n: 11, respawn: 26 },
  { m: 'eyelamp', x: 34, z: -2362, r: 36, n: 6, respawn: 28 },
];

// ---------------------------------------------------------------- 채집지
export const NODE_TYPES = {
  herb_ssuk: { name: '쑥', kind: 'herb', item: 'ssuk', n: [1, 2], lv: 1, dur: 2.0, respawn: 40, xp: 6 },
  herb_insam: { name: '인삼', kind: 'herb', item: 'insam', n: [1, 1], lv: 3, dur: 2.6, respawn: 70, xp: 14 },
  herb_yeongji: { name: '영지', kind: 'herb', item: 'yeongji', n: [1, 1], lv: 6, dur: 3.0, respawn: 100, xp: 26 },
  ore_iron: { name: '철광맥', kind: 'ore', item: 'iron_ore', n: [1, 2], lv: 1, dur: 2.8, respawn: 55, xp: 8 },
  ore_copper: { name: '구리 광맥', kind: 'ore', item: 'copper_ore', n: [1, 2], lv: 4, dur: 3.0, respawn: 75, xp: 16 },
  ore_jade: { name: '옥 광맥', kind: 'ore', item: 'jade', n: [1, 1], lv: 7, dur: 3.4, respawn: 110, xp: 30 },
  wood_pine: { name: '소나무', kind: 'wood', item: 'pine_log', n: [1, 2], lv: 1, dur: 2.8, respawn: 55, xp: 7 },
  wood_bamboo: { name: '대나무', kind: 'wood', item: 'bamboo', n: [1, 2], lv: 3, dur: 2.8, respawn: 65, xp: 13 },
  herb_seolsam: { name: '설삼', kind: 'herb', item: 'seolsam', n: [1, 1], lv: 10, dur: 3.2, respawn: 110, xp: 44 },
  ore_ice: { name: '얼음 수정', kind: 'ore', item: 'ice_crystal', n: [1, 2], lv: 11, dur: 3.4, respawn: 110, xp: 48 },
  herb_susu: { name: '붉은 수수', kind: 'herb', item: 'susu', n: [1, 2], lv: 12, dur: 3.0, respawn: 90, xp: 52 },
  ore_star: { name: '별옥 광맥', kind: 'ore', item: 'star_jade', n: [1, 2], lv: 13, dur: 3.4, respawn: 110, xp: 60 },
  herb_star: { name: '별꽃', kind: 'herb', item: 'star_flower', n: [1, 2], lv: 13, dur: 3.2, respawn: 100, xp: 58 },
  wood_silver: { name: '은사시나무', kind: 'wood', item: 'silver_log', n: [1, 2], lv: 13, dur: 3.2, respawn: 90, xp: 56 },
  wood_birch: { name: '자작나무', kind: 'wood', item: 'birch_log', n: [1, 2], lv: 9, dur: 3.0, respawn: 80, xp: 36 },
  shell: { name: '조개', kind: 'shell', item: 'clam', n: [1, 2], lv: 1, dur: 2, respawn: 150, xp: 0 },       // 물 밑. 수달로 둔갑해야 보이고 줍는다(forms.js)
  chest: { name: '보물 궤짝', kind: 'chest', item: null, n: [1, 1], lv: 1, dur: 1.6, respawn: 1500, xp: 0 },   // 내용물은 그 자리의 지역 레벨로 정한다
};
export const NODE_KIND_VERB = { herb: '캐기', ore: '채광', wood: '벌목', chest: '열기' };

const NODE_AREAS = [
  { type: 'herb_ssuk', x: -20, z: 135, r: 85, n: 16 },
  { type: 'herb_ssuk', x: -170, z: 250, r: 70, n: 8 },
  { type: 'herb_ssuk', x: 250, z: 120, r: 70, n: 8 },
  { type: 'herb_insam', x: -210, z: 40, r: 85, n: 10 },
  { type: 'herb_insam', x: -70, z: -50, r: 60, n: 6 },
  { type: 'herb_insam', x: 200, z: -80, r: 75, n: 6 },
  { type: 'herb_yeongji', x: -190, z: -290, r: 70, n: 8 },
  { type: 'herb_yeongji', x: 0, z: -255, r: 110, n: 8 },
  { type: 'herb_yeongji', x: 255, z: -225, r: 70, n: 5 },
  { type: 'ore_iron', x: -90, z: 60, r: 70, n: 8 },
  { type: 'ore_iron', x: -270, z: -110, r: 70, n: 10 },
  { type: 'ore_iron', x: 150, z: 60, r: 60, n: 5 },
  { type: 'ore_copper', x: -300, z: -230, r: 60, n: 8 },
  { type: 'ore_copper', x: 200, z: -80, r: 75, n: 6 },
  { type: 'ore_copper', x: -70, z: -50, r: 60, n: 5 },
  { type: 'ore_jade', x: 125, z: -345, r: 60, n: 7 },
  { type: 'ore_jade', x: 0, z: -255, r: 110, n: 6 },
  { type: 'wood_pine', x: -210, z: 40, r: 85, n: 12 },
  { type: 'wood_pine', x: -60, z: 250, r: 55, n: 6 },
  { type: 'wood_pine', x: -260, z: -100, r: 60, n: 6 },
  { type: 'wood_bamboo', x: 200, z: -80, r: 75, n: 12 },
  { type: 'wood_bamboo', x: 290, z: 20, r: 40, n: 5 },
  { type: 'ore_jade', x: NETHER.x, z: NETHER.z, r: 60, n: 5 },
  { type: 'herb_yeongji', x: NETHER.x, z: NETHER.z, r: 60, n: 5 },
  { type: 'herb_yeongji', x: 372, z: -120, r: 70, n: 7 },
  { type: 'ore_jade', x: 440, z: -140, r: 44, n: 7 },
  { type: 'ore_copper', x: 400, z: -40, r: 50, n: 4 },
  { type: 'wood_pine', x: 330, z: -150, r: 40, n: 5 },
  ...ZONES.filter((o) => landNo(o.z) === 0).map((o) => ({ type: 'chest', x: o.x, z: o.z, r: o.r * 0.95, n: 2 })),
  { type: 'chest', x: -120, z: 340, r: 90, n: 2 }, { type: 'chest', x: 90, z: 360, r: 90, n: 2 },      // 남쪽 바닷가
  { type: 'chest', x: 300, z: 230, r: 80, n: 2 }, { type: 'chest', x: -350, z: 90, r: 80, n: 2 }, { type: 'chest', x: 380, z: -80, r: 70, n: 1 },
  // 흰뫼
  { type: 'herb_seolsam', x: -178, z: -790, r: 80, n: 7 },
  { type: 'herb_seolsam', x: 178, z: -792, r: 80, n: 7 },
  { type: 'herb_seolsam', x: 0, z: -1010, r: 115, n: 6 },
  { type: 'herb_yeongji', x: 256, z: -962, r: 70, n: 6 },
  { type: 'ore_ice', x: -262, z: -972, r: 80, n: 9 },
  { type: 'ore_ice', x: 0, z: -1010, r: 115, n: 9 },
  { type: 'ore_jade', x: 256, z: -962, r: 66, n: 6 },
  { type: 'wood_birch', x: 178, z: -792, r: 82, n: 13 },
  { type: 'wood_birch', x: 60, z: -800, r: 60, n: 5 },
  { type: 'wood_pine', x: -80, z: -820, r: 60, n: 6 },
  ...ZONES.filter((o) => isNorth(o.z)).map((o) => ({ type: 'chest', x: o.x, z: o.z, r: o.r * 0.95, n: 2 })),
  { type: 'chest', x: 0, z: -1155, r: 60, n: 2 }, { type: 'chest', x: -300, z: -870, r: 50, n: 1 }, { type: 'chest', x: 320, z: -880, r: 45, n: 1 },
  // 해거름
  { type: 'herb_seolsam', x: PASSES.x, z: PASSES.z, r: 76, n: 6 },
  { type: 'herb_yeongji', x: ROPEWOOD.x, z: ROPEWOOD.z, r: 76, n: 7 },
  { type: 'ore_jade', x: MILL.x, z: MILL.z, r: 70, n: 7 },
  { type: 'ore_ice', x: PASSES.x, z: PASSES.z, r: 76, n: 6 },
  { type: 'herb_susu', x: SORGHUM.x, z: SORGHUM.z, r: 90, n: 12 },
  { type: 'wood_birch', x: ROPEWOOD.x, z: ROPEWOOD.z, r: 78, n: 6 },
  ...ZONES.filter((o) => isDusk(o.z)).map((o) => ({ type: 'chest', x: o.x, z: o.z, r: o.r * 0.9, n: 2 })),
  { type: 'chest', x: 6, z: -1640, r: 40, n: 1 },
  // 미리내
  { type: 'ore_star', x: STARFIELD.x, z: STARFIELD.z, r: 58, n: 7 },
  { type: 'ore_star', x: DOLMENS.x, z: DOLMENS.z, r: 58, n: 7 },
  { type: 'ore_jade', x: CROWS.x, z: CROWS.z, r: 48, n: 5 },
  { type: 'herb_star', x: STARFIELD.x, z: STARFIELD.z, r: 58, n: 8 },
  { type: 'herb_star', x: FORDS.x, z: FORDS.z, r: 58, n: 7 },
  { type: 'wood_silver', x: LOOM.x, z: LOOM.z, r: 56, n: 8 },
  { type: 'wood_silver', x: 0, z: -2262, r: 46, n: 6 },
  ...ZONES.filter((o) => isMiri(o.z)).map((o) => ({ type: 'chest', x: o.x, z: o.z, r: o.r * 0.9, n: 2 })),
  { type: 'chest', x: 6, z: -2268, r: 40, n: 1 },
];

// 결정적으로 채집지 목록을 만든다. (서버가 엔티티로 관리, 클라는 서버가 보내주는 것만 그린다)
export function generateNodes() {
  const rnd = mulberry32(S + 777);
  const out = [];
  for (const a of NODE_AREAS) {
    let placed = 0, tries = 0;
    while (placed < a.n && tries < a.n * 40) {
      tries++;
      const ang = rnd() * Math.PI * 2, rad = Math.sqrt(rnd()) * a.r;
      const x = Math.round((a.x + Math.sin(ang) * rad) * 10) / 10;
      const z = Math.round((a.z + Math.cos(ang) * rad) * 10) / 10;
      if (terrainHeight(x, z) < 0.6 || inTown(x, z) || roadDist(x, z) < 3.5) continue;
      if (out.some((o) => Math.hypot(o.x - x, o.z - z) < 7)) continue;
      out.push({ type: a.type, x, z });
      placed++;
    }
  }
  return out.filter((n) => !onSpot(n.x, n.z) && !onRing(n.x, n.z, 3) && !inJine(n.x, n.z, 3));      // 도깨비 장이 서는 빈터와 비무장은 비워 둔다
}

// ---------------------------------------------------------------- 마을 구조물(크기와 배치는 town.js)
const P = Math.PI;
// 월드 좌표로 풀어낸 구조물 목록
export const STRUCTURE_LIST = [];
for (const t of TOWNS) for (const [list, decor] of [[LAYOUT[t.id], false], [DECOR[t.id], true]]) {
  for (const [kind, dx, dz, rot, o] of list) { const s = { kind, x: t.x + dx, z: t.z + dz, rot, town: t.id }; if (decor) s.decor = true; if (o) Object.assign(s, o); STRUCTURE_LIST.push(s); }
}
// 야외 구조물
STRUCTURE_LIST.push(
  { kind: 'tigershrine', x: 0, z: -282, rot: 0, town: null },   // 호랑이언덕 정상의 산신각
  { kind: 'cairn', x: -12, z: -226, rot: 0, town: null },
  { kind: 'cairn', x: 12, z: -226, rot: 0, town: null },
  { kind: 'jangseung', x: -58, z: -36, rot: 0.4, town: null },
  { kind: 'jangseung', x: -66, z: -44, rot: 0.4, town: null },
  { kind: 'pavilion', x: 42, z: 82, rot: -0.9, town: null },    // 달못 정자
  { kind: 'cairn', x: -196, z: -280, rot: 0, town: null },
  { kind: 'gate', x: -58, z: -378, rot: 0.35, town: null },     // 저승 어귀 들머리
  { kind: 'jangseung', x: -66, z: -381, rot: 0.35, town: null },
  { kind: 'jangseung', x: -50, z: -375, rot: 0.35, town: null },
  { kind: 'cairn', x: -10, z: -392, rot: 0, town: null },
  // 바람벌: 벼랑 주막과 솟대 길, 떠밀려 온 배들
  { kind: 'tavern', x: 359.5, z: -54.5, rot: -P * 0.72, town: null, v: 'reed' }, { kind: 'bench', x: 349.6, z: -57.6, rot: 0.5, town: null, decor: true }, { kind: 'bench', x: 354.6, z: -65.4, rot: -0.7, town: null, decor: true },
  { kind: 'jars', x: 365.6, z: -61.6, rot: 0.2, town: null, decor: true }, { kind: 'haystack', x: 343.2, z: -51.4, rot: 0, town: null, decor: true }, { kind: 'haystack', x: 345.8, z: -49.4, rot: 0, town: null, decor: true }, { kind: 'cart', x: 340.6, z: -55.4, rot: 0.9, town: null, decor: true }, { kind: 'banner', x: 344.6, z: -66.6, rot: 0.7, town: null, decor: true },
  { kind: 'vane', x: 364.4, z: -70.6, rot: 0.6, town: null }, { kind: 'vane', x: 338.4, z: -62.2, rot: 2.3, town: null }, { kind: 'pavilion', x: 457, z: -153, rot: -0.8, town: null },
  ...[[330.6, -52.4], [340.6, -65.4], [362.6, -83.6], [376.4, -94.8], [394.2, -108.6], [407.4, -117.4], [423.6, -127.8], [437, -139.2], [400.6, -80.2], [424.2, -65.6]].map(([x, z], i) => ({ kind: 'sotdae', x, z, rot: i * 1.7, town: null })),
  ...[[322, -118, 0.4], [351, -146, 2.6], [334, -154, 1.2], [362, -122, 3.6], [316, -140, 5.1], [346, -112, 4.2], [372, -140, 0.9]].map(([x, z, rot]) => ({ kind: 'strawman', x, z, rot, town: null })),
  { kind: 'wreck', x: 453.6, z: -49, rot: 0.75, town: null }, { kind: 'wreck', x: 451.6, z: 10, rot: -0.35, town: null }, { kind: 'cairn', x: 452, z: -148, rot: 0, town: null }, { kind: 'cairn', x: 431, z: -38, rot: 0, town: null },
  // 흰뫼
  { kind: 'pavilion', x: 70, z: -846, rot: 0.8, town: null },      // 얼음못 정자
  { kind: 'cairn', x: -13, z: -968, rot: 0, town: null }, { kind: 'cairn', x: 13, z: -968, rot: 0, town: null },      // 하늘못 어귀
  { kind: 'gate', x: 0, z: -950, rot: 0, town: null },
  { kind: 'jangseung', x: -158, z: -772, rot: -0.6, town: null }, { kind: 'jangseung', x: 158, z: -776, rot: 0.6, town: null },
  ...[[-292, -930, 1.3], [-318, -968, 1.7], [-300, -1010, 1.4], [-252, -1022, 1.1], [-216, -1004, 1], [-228, -926, 0.8], [-46, -1062, 1.2], [44, -1066, 1.1], [-52, -978, 0.9], [118, -1000, 1]].map(([x, z, s], i) => ({ kind: 'icecrag', x, z, rot: i * 1.7, s, town: null })),
  // 해거름: 수숫골 쉼터, 열두 고개의 돌무더기, 달토끼의 절구, 하늘에서 드리운 줄
  { kind: 'house_thatch', x: 8.6, z: -1488.6, rot: -0.55, town: null, v: 'susu' }, { kind: 'hut', x: -10.4, z: -1487.4, rot: 0.6, town: null }, { kind: 'bonfire', x: 0.4, z: -1479.4, rot: 0, town: null }, { kind: 'bigtree', x: -9.6, z: -1473.6, rot: 0, town: null, v: 'magpie' },
  { kind: 'jars', x: 13.6, z: -1482.4, rot: -1.2, town: null, decor: true }, { kind: 'bench', x: 5.4, z: -1475.6, rot: 0.5, town: null, decor: true }, { kind: 'haystack', x: -13.4, z: -1481.6, rot: 0, town: null, decor: true }, { kind: 'haystack', x: -12.2, z: -1478.8, rot: 0, town: null, decor: true },
  { kind: 'ropewheel', x: -4.8, z: -1490.6, rot: 0.25, town: null }, { kind: 'cart', x: 11.8, z: -1475.4, rot: -0.7, town: null, decor: true }, { kind: 'jangseung', x: -4.4, z: -1499.4, rot: P, town: null }, { kind: 'jangseung', x: 4.4, z: -1499.4, rot: P, town: null },
  ...CAIRNS.map(([x, z], i) => ({ kind: 'cairn', x, z, rot: i * 1.3, town: null })),
  ...[[96, -1566, 0.4], [142, -1598, 2.2], [104, -1612, 1.1], [132, -1556, 3.4], [88, -1594, 5.2], [150, -1572, 4.1], [124, -1624, 0.8]].map(([x, z, rot]) => ({ kind: 'mortar', x, z, rot, town: null })),
  ...[[92, -1716, 0.9], [138, -1708, 1.15], [152, -1744, 1], [104, -1768, 1.2], [84, -1744, 0.85], [134, -1776, 1.05], [128, -1734, 1.3]].map(([x, z, s], i) => ({ kind: 'oldrope', x, z, rot: i * 1.9, s, town: null })),
  { kind: 'skyrope', x: FALL.x, z: FALL.z - 3, rot: 0, town: null }, ...[[-118, -1720, 0.6], [-92, -1772, 2.4], [-24, -1708, 1.2], [-6, -1758, 3.9], [-130, -1752, 4.8], [-58, -1716, 0.2]].map(([x, z, rot]) => ({ kind: 'strawman', x, z, rot, town: null, v: 'susu' })),
  // 미리내: 별나루 쉼터, 떨어진 별, 여울목의 별등, 고인돌 일곱, 직녀의 베틀, 까마귀 둥지, 밤의 구멍. 달배는 해거름에도 떠 있다
  { kind: 'moonboat', x: 5.2, z: -1465.4, rot: 1.35, town: null, after: 'm37' }, { kind: 'moonboat', x: 5.4, z: -2040.6, rot: 1.35, town: null },
  { kind: 'house_thatch', x: -10.2, z: -2053.8, rot: 1.05, town: null, v: 'star' }, { kind: 'starforge', x: -8.6, z: -2064.4, rot: 0.65, town: null }, { kind: 'oxstall', x: 8.8, z: -2065.2, rot: -0.55, town: null }, { kind: 'hut', x: 11.8, z: -2052.8, rot: -1.45, town: null },
  { kind: 'bonfire', x: 0.6, z: -2056.2, rot: 0, town: null, v: 'star' }, { kind: 'bigtree', x: -9.4, z: -2045.6, rot: 0, town: null, v: 'silver' }, { kind: 'bench', x: 4.6, z: -2053, rot: 0.6, town: null, decor: true }, { kind: 'jars', x: -13.4, z: -2060.4, rot: 0.4, town: null, decor: true },
  { kind: 'haystack', x: 12.8, z: -2060.6, rot: 0, town: null, decor: true }, { kind: 'cart', x: 11.6, z: -2047.4, rot: 0.9, town: null, decor: true },
  ...[-4.6, 4.6].map((x) => ({ kind: 'starpost', x, z: -2073.4, rot: 0, town: null })),
  ...GAL_FORDS.flatMap(([x, z]) => [[-6.4, -15.5], [6.4, -15.5], [-6.4, 15.5], [6.4, 15.5]].map(([dx, dz]) => ({ kind: 'starpost', x: x + dx, z: z + dz, rot: 0, town: null }))),
  ...CRATERS.map(([x, z, r], i) => ({ kind: 'fallenstar', x, z, rot: i * 1.7, s: r / 7, town: null, v: i % 3 })),
  ...DIPPER.map(([x, z], i) => ({ kind: 'dolmen', x, z, rot: [0.3, 1.2, 0.1, 0.7, 1.4, 0.4, 0.9][i], s: i === 3 ? 0.85 : 1, town: null, v: i })),
  { kind: 'greatloom', x: LOOM.at[0], z: LOOM.at[1], rot: 0.35, town: null }, { kind: 'crownest', x: CROWS.nest[0] - 9, z: CROWS.nest[1] - 5, rot: 0.8, town: null }, { kind: 'nighthole', x: NIGHT.x, z: NIGHT.z, rot: 0, town: null },
  // 비무장(shared/ring.js)
  ...RING_SET.map(([kind, a, d, turn, o]) => { const [x, z] = ringAt(a, d); return { kind, x, z, rot: a + P + turn, town: null, ...o }; }),
  // 산군의 제단
  { kind: 'tigershrine', x: ALTAR.x, z: ALTAR.z - ALTAR.r - 1.5, rot: 0, town: null },
  ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = ((i + 0.5) / 8) * Math.PI * 2; return { kind: 'lantern', x: ALTAR.x + Math.sin(a) * (ALTAR.r + 0.5), z: ALTAR.z + Math.cos(a) * (ALTAR.r + 0.5), rot: 0, town: null }; }),
);

// 주막: 문으로 걸어 들어갈 수 있다(shared/tavern.js)
const INNS = { beomgol: '범골 주막', naru: '갯마을 주막', sanchae: '산채 주막', hin: '화덕 주막', reed: '벼랑 주막' };
for (const s of STRUCTURE_LIST) if (s.kind === 'tavern') { const id = s.town || 'reed'; addTavern({ id, name: INNS[id], x: s.x, z: s.z, rot: s.rot, look: s.v, y: terrainHeight(s.x, s.z) }); }

// ---------------------------------------------------------------- NPC
// roles: stable(마구간), trial(산군의 시련), quest(퀘스트), shop(잡화), sew(옷 짓기), cook(요리·음식), forge(제작·강화·장비), trade(무역), fish(낚시 용품/물고기 매입)
function npc(id, name, title, town, dx, dz, rot, roles, look, shop, at) {
  const t = town ? TOWN_BY_ID[town] : { x: 0, z: 0 };
  return { id, name, title, town, x: t.x + dx, z: t.z + dz, r: rot, roles, look, shop: shop || null, ...(at ? { at } : null) };
}
// 주모는 저마다의 주막 술청 뒤에 선다
function keeper(id, name, title, inn, roles, shop) {
  const t = TAVERNS.find((o) => o.id === inn), [x, z] = innWorld(t, KEEPER[0], KEEPER[1]);
  return { id, name, title, town: inn === 'reed' ? null : inn, x, z, r: t.rot, roles, look: 'tavern', shop, inn: t.i };
}
// 이야기꾼은 화덕 곁에 선다. 다섯 주막에 하나씩, 꼭 닮은 다섯 쌍둥이다(shared/trace.js)
function teller(n, inn) {
  const t = TAVERNS.find((o) => o.id === inn), [x, z] = innWorld(t, TELLER[0], TELLER[1]);
  return { id: 'teller_' + inn, name: ['한마당', '두마당', '세마당', '네마당', '닷마당'][n], title: '이야기꾼', town: inn === 'reed' ? null : inn, x, z, r: t.rot + 0.5, roles: ['teller'], look: 'teller', shop: null, inn: t.i };
}
export const NPCS = [
  npc('chief_beomgol', '황보 어르신', '범골 촌장', 'beomgol', 0, 23, P, ['quest'], 'elder'),
  keeper('tavern_beomgol', '달래', '주모', 'beomgol', ['cook', 'quest'], 'food'),
  teller(0, 'beomgol'), teller(1, 'naru'), teller(2, 'sanchae'), teller(3, 'reed'), teller(4, 'hin'),
  npc('smith_beomgol', '쇠돌이', '대장장이', 'beomgol', 18, 10, -P / 2, ['forge', 'quest'], 'smith', 'smith1'),
  npc('soedong', '쇠동이', '쇠를 먹는 아기 불가살이', 'beomgol', 20.4, 14.8, -P / 2 - 0.35, ['dream', 'quest'], 'soedong'),
  npc('merchant_beomgol', '칠성', '보부상', 'beomgol', 11, -11, -P / 4, ['shop'], 'merchant', 'general'),
  npc('trader_beomgol', '만석', '객주', 'beomgol', -13, -13, P / 4, ['trade', 'quest'], 'trader'),
  npc('herbalist_beomgol', '순이', '약초꾼', 'beomgol', -9, -33, 0.4, ['quest'], 'villager_f'),
  npc('shaman_beomgol', '연화', '산신을 모시는 무녀', 'beomgol', 10.6, 28, P + 0.5, ['trial', 'quest'], 'shaman'),
  npc('tailor_beomgol', '옥단', '침선장', 'beomgol', 12.3, 18.8, -P * 0.8, ['shop', 'sew'], 'tailor', 'sew1'),
  npc('groom_beomgol', '막동', '마방지기', 'beomgol', 14.5, -33.5, -P / 2, ['stable', 'quest', 'shop'], 'groom', 'groom'),
  npc('screen_beomgol', '담이', '화공의 손주', 'beomgol', -24.8, 31.2, 2.4, ['quest', 'fold'], 'child'),
  { ...npc('painter_beomgol', '먹구름 영감', '병풍을 그린 화공', 'beomgol', -17.4, 36.2, 2.9, ['quest', 'fold'], 'painter'), after: 'w5' },      // 셋째 폭에서 걸어 나온 뒤에야 보인다
  npc('lump_beomgol', '허구', '혹 둘 달린 영감', 'beomgol', 26, -14, -P / 2, ['quest'], 'lump'),
  npc('granny_beomgol', '묘한 할미', '나이를 알 수 없는 노인', null, -56.6, 235, 0.9, ['quest', 'dosul'], 'granny', null, '범골 서쪽 언덕'),
  npc('bori_jine', '보리', '두꺼비를 돌보는 아이', null, 270.4, -26.4, 2.92, ['jine', 'quest'], 'toadkid', null, JINE_PLACE),
  npc('judge_ring', '우렁 별감', '비무장 심판', null, ...ringAt(RING_GATE + P, 16.1), RING_GATE, ['bimu', 'quest'], 'judge', null, RING.name),
  npc('fisher_lake', '강 영감', '낚시꾼', null, 53, 70.5, 1.25, ['fish', 'quest'], 'fisher', 'fish'),

  npc('chief_naru', '해랑', '나루 선주', 'naru', -2, -16, 0, ['quest'], 'elder'),
  keeper('tavern_naru', '옥분', '갯마을 주모', 'naru', ['cook'], 'food'),
  npc('smith_naru', '무쇠', '닻장이', 'naru', -14, 20, P, ['forge'], 'smith', 'smith2'),
  npc('merchant_naru', '판돌', '어물전 주인', 'naru', 12, 9, -P / 2, ['shop', 'fish'], 'merchant', 'general'),
  npc('trader_naru', '금동', '객주', 'naru', 9, -8, 0, ['trade'], 'trader'),
  npc('tailor_naru', '다홍', '침선장', 'naru', -14.6, -10.7, P * 0.28, ['shop', 'sew'], 'tailor', 'sew2'),
  npc('fisher_naru', '파도 할아범', '늙은 어부', 'naru', 44, 1.5, P / 2, ['fish', 'quest'], 'fisher', 'fish'),

  npc('chief_sanchae', '장백', '산채 두령', 'sanchae', 0, -12, 0, ['quest'], 'warrior'),
  keeper('tavern_sanchae', '봉순', '산채 주모', 'sanchae', ['cook'], 'food'),
  npc('smith_sanchae', '곰쇠', '도끼장이', 'sanchae', 16, 11, -P / 2, ['forge'], 'smith', 'smith3'),
  npc('merchant_sanchae', '덕팔', '심마니', 'sanchae', 7, -6, -P / 6, ['shop'], 'merchant', 'general'),
  npc('tailor_sanchae', '도담', '침선장', 'sanchae', -13.3, -8.8, P * 0.32, ['shop', 'sew'], 'tailor', 'sew3'),
  npc('trader_sanchae', '흑돌', '숯장수', 'sanchae', -7, 16, P * 0.9, ['trade'], 'trader'),

  npc('piper_reed', '소슬', '피리장이', null, 347.4, -61.4, -2.1, ['quest', 'ferry'], 'piper'),
  keeper('tavern_reed', '끝순', '벼랑 주모', 'reed', ['cook', 'quest'], 'food3'),
  npc('merchant_reed', '도래', '떠돌이 장수', null, 341.8, -58.2, 2.2, ['shop', 'quest'], 'merchant', 'general3'),
];
// 이 임무를 마친 사람에게만 보이는 이(after)
export const npcHere = (n, done) => !n.after || done.includes(n.after);
// 배를 타고 바다를 건넌다: 뱃사공 → 닿는 곳
export const FERRY = {
  ferry_naru: { to: 'ferry_hin', town: 'hin', x: 0, z: -634, r: P },
  ferry_hin: { to: 'ferry_naru', town: 'naru', x: 441, z: 95, r: -P / 2 },
  piper_reed: { to: 'ferry_hin', town: 'hin', x: 0, z: -634, r: P, need: 'mb6', by: 'turtle' },      // 풀려난 섬거북의 등을 타고
  kkachi_hin: { to: 'kkachi_dusk', place: DUSK_CAMP.name, x: -1, z: -1484.4, r: P, need: 'm30', lv: DUSK.lv, by: 'magpie' },      // 까치들이 놓은 다리를 건넌다
  kkachi_dusk: { to: 'kkachi_hin', town: 'hin', x: 20.5, z: -716.5, r: 0.4, by: 'magpie' },
  boat_dusk: { to: 'boat_star', place: STAR_CAMP.name, x: 1.4, z: -2047.4, r: P, need: 'm37', lv: MIRI.lv, by: 'moon' },      // 하늘에서 내려온 달배
  boat_star: { to: 'boat_dusk', place: DUSK_CAMP.name, x: 0.6, z: -1472.4, r: P, by: 'moon' },
};
export const ferryTo = (f) => f.place || TOWN_BY_ID[f.town].name;
// 땅 from 에서 땅 to 로 가려면 지금 만나야 할 사람. done: 마친 임무(없으면 따지지 않는다)
export function ferryman(from, to, done = null) {
  const step = Math.sign(to - from), all = Object.keys(FERRY).filter((id) => landNo(NPC_BY_ID[id].z) === from && Math.sign(landNo(FERRY[id].z) - from) === step);
  return all.find((id) => !FERRY[id].need || !done || done.includes(FERRY[id].need)) || all[0] || null;
}
NPCS.push(
  npc('ferry_naru', '노을', '뱃사공', 'naru', 77, -1.7, -P / 2, ['ferry', 'quest'], 'ferry'),
  npc('chief_hin', '한솔 어르신', '흰여울 촌장', 'hin', -12.6, -13.8, 0.35, ['quest'], 'elder'),
  keeper('tavern_hin', '이레', '화덕지기', 'hin', ['cook', 'quest'], 'food2'),
  npc('smith_hin', '모루', '얼음 대장장이', 'hin', 19, 3, -P / 2, ['forge', 'quest'], 'smith', 'smith4'),
  npc('merchant_hin', '보름', '방물장수', 'hin', 10.5, -11.6, -P / 5, ['shop'], 'merchant', 'general2'),
  npc('trader_hin', '달포', '객주', 'hin', -10.5, 14.6, P * 0.8, ['trade'], 'trader'),
  npc('tailor_hin', '아람', '침선장', 'hin', 11.5, 15.6, -P * 0.8, ['shop', 'sew'], 'tailor', 'sew4'),
  npc('healer_hin', '솔잎', '의원', 'hin', 15.4, -26.5, -0.35, ['quest'], 'villager_f'),
  npc('ferry_hin', '물결', '뱃사공', 'hin', 1.7, 77, P, ['ferry'], 'ferry'),
  npc('kkachi_hin', '깍지', '까치 치는 아이', 'hin', 22.5, -13.5, -0.5, ['ferry', 'quest'], 'magpie_kid'),
  npc('fisher_hin', '빙어 영감', '얼음 낚시꾼', null, 76, -853, 2.2, ['fish', 'quest'], 'fisher', 'fish'),
);
// 해거름
NPCS.push(
  npc('tteok_dusk', '떡장수', '고개를 넘는 아주머니', null, 3.4, -1484.6, 0.3, ['quest', 'gogae', 'cook'], 'tteok'),
  npc('rope_dusk', '늘품 할아범', '새끼 꼬는 노인', null, -4.2, -1487.6, 0.35, ['quest', 'forge'], 'ropeman', 'smith4'),
  npc('merchant_dusk', '그믐', '방물장수', null, 9.4, -1477.6, -2.0, ['shop', 'quest'], 'merchant', 'general4'),
  npc('kkachi_dusk', '꼬리', '깍지의 누이', null, -6.6, -1475.8, 1.6, ['ferry', 'quest'], 'magpie_kid'),
);
// 미리내
NPCS.push(
  { ...npc('boat_dusk', '삿대', '달배 사공', null, 1.6, -1469.2, -2.8, ['ferry'], 'moonferry'), after: 'm37' },
  npc('boat_star', '노리', '달배 사공의 아우', null, 1.8, -2044.4, -2.9, ['ferry', 'quest'], 'moonferry'),
  npc('gyeonu', '견우', '소 잃은 소몰이', null, 3.4, -2061, -0.5, ['quest', 'cook'], 'oxherd'),
  npc('pulmu_star', '풀무 할멈', '별쇠 대장장이', null, -4.4, -2062.6, 0.55, ['quest', 'forge'], 'starsmith', 'smith5'),
  npc('merchant_star', '초하루', '방물장수', null, 8.8, -2054.8, -1.9, ['shop', 'quest'], 'merchant', 'general5'),
  npc('chilmom', '칠성 어멈', '여울목의 할머니', null, 9.6, -2166, 0.4, ['quest'], 'starmom'),
  npc('jiknyeo', '직녀', '베 짜는 이', null, LOOM.at[0] + 4.6, LOOM.at[1] + 4.4, 0.7, ['quest'], 'weaver'),
);
{ const [x, z] = toWorld(4.6, 18.9); NPCS.push(npc('carpenter_beomgol', '대들보 영감', '목수', null, x, z, PLOT.rot + 0.35, ['quest', 'home'], 'carpenter')); }
export const NPC_BY_ID = Object.fromEntries(NPCS.map((n) => [n.id, n]));

// 결정적 난수(월드 장식용)
export function worldRng(salt) { return mulberry32(S * 31 + salt); }

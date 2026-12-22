// 월드 정의: 지형 함수, 마을, 지역, 스폰, 채집지, NPC.
// 좌표계: x = 동쪽(+), z = 남쪽(+), y = 위. 북쪽은 -z.
// 방향(yaw) r 의 전방 벡터는 (sin r, cos r) 이다. (three.js 에서 rotation.y = r 인 +Z 전방 모델과 같다)
import { fbm, vnoise, smoothstep, lerp, distToPolyline, distToSegment, mulberry32, clamp } from './noise.js';
import { MAX_WADE_DEPTH } from './constants.js';
import { dungeonAt, dungeonHeight } from './dungeons.js';
import { PLOT, plotDist, plotFloor, inPlot, toWorld } from './plot.js';

export const WORLD = { size: 1152, half: 576, seaLevel: 0, seed: 20261, bound: 560 };
const S = WORLD.seed;

// ---------------------------------------------------------------- 마을
export const TOWNS = [
  { id: 'beomgol', name: '범골 마을', x: 0, z: 210, r: 46, h: 6, desc: '호랑이언덕 남쪽의 평화로운 시작 마을' },
  { id: 'naru', name: '해오름 나루', x: 375, z: 95, r: 42, h: 2.6, desc: '동쪽 바다를 낀 어촌 겸 무역항' },
  { id: 'sanchae', name: '구름재 산채', x: -300, z: -170, r: 40, h: 30, desc: '북서쪽 산중의 광부와 나무꾼 마을' },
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
export const ALTAR = { name: '산군의 제단', x: -430, z: 330, r: 20, h: 4 };          // 시련이 열리는 외딴섬. 걸어서는 갈 수 없다

// 걸을 수 있는 구조물 상판(다리, 선착장). rot 방향(sin,cos)이 길이 방향.
export const DECKS = [
  { id: 'bridge_east', kind: 'bridge', x: 126, z: 181, rot: Math.atan2(80, -28), len: 46, wid: 5, y: 2.0 },
  { id: 'pier_naru', kind: 'pier', x: 375 + 57, z: 95, rot: Math.PI / 2, len: 54, wid: 5, y: 2.2 },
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
  [[-290, -210], [-240, -255], [-195, -285]],
  [[350, 60], [300, -20], [225, -60], [200, -80]],
  [[225, -60], [240, -150], [255, -215]],
  [[255, -215], [190, -290], [130, -340]],
  [[130, -340], [70, -320], [35, -292]],
  [[-8, 110], [30, 86], [48, 74]],
  [[-195, -285], [-155, -345], [-100, -390], [-52, -412]],
  [[130, -340], [82, -382], [22, -410]],
];

export function roadDist(x, z) {
  let best = Infinity;
  for (const r of ROADS) {
    const d = distToPolyline(x, z, r);
    if (d < best) best = d;
  }
  return best;
}

// ---------------------------------------------------------------- 지형 높이
export function terrainHeight(x, z) {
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
  const dp = plotDist(x, z);        // 집터
  if (dp < 11) h = lerp(h, PLOT.h, smoothstep(10.5, 1, dp));
  return dungeonHeight(x, z, h);
}
export const SUMMIT_H = 58.5;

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
  return plotFloor(x, z);          // 집터의 집 바닥
}

// 캐릭터가 서는 높이
export function groundHeight(x, z) {
  return Math.max(terrainHeight(x, z), deckHeight(x, z));
}

export function inBounds(x, z) {
  return Math.abs(x) < WORLD.bound && Math.abs(z) < WORLD.bound;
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
  let found = false;
  for (let i = 0; i < 8 && !found; i++) {
    const a = (i / 8) * Math.PI * 2;
    for (const dist of [3.5, 6.5]) {
      if (terrainHeight(x + Math.sin(a) * dist, z + Math.cos(a) * dist) < -0.35) { found = true; break; }
    }
  }
  if (!found) return null;
  if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 25) return 'lake';
  if (Math.hypot(x - MARSH.x, z - MARSH.z) < MARSH.r + 15) return 'marsh';
  if (distToPolyline(x, z, RIVER) < 40 && Math.hypot(x, z) < 420) return 'river';
  return 'sea';
}
export const FISH_SPOT_NAMES = { lake: '달못', river: '강', sea: '바다', marsh: '늪' };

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
];

// 현재 위치의 지역 이름/정보. 마을 > 사냥터 > 야외 순.
const HOME_AREA = { kind: 'town', id: 'home', name: PLOT.name, safe: true };
export function areaAt(x, z) {
  if (inPlot(x, z)) return HOME_AREA;
  for (const t of TOWNS) if (Math.hypot(x - t.x, z - t.z) < t.r + 6) return { kind: 'town', id: t.id, name: t.name, safe: true };
  const dn = dungeonAt(x, z);
  if (dn) return { kind: 'dun', id: dn.id, name: dn.name, biome: dn.mood };
  if (onAltar(x, z)) return { kind: 'trial', id: 'altar', name: ALTAR.name, biome: 'altar' };
  let best = null, bestK = 1;
  for (const zn of ZONES) {
    const k = Math.hypot(x - zn.x, z - zn.z) / zn.r;
    if (k < bestK) { bestK = k; best = zn; }
  }
  if (best) return { kind: 'zone', id: best.id, name: best.name, biome: best.biome, lv: best.lv, k: bestK };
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
  let best = 'plains', w = 0;
  for (const zn of ZONES) {
    const k = 1 - Math.hypot(x - zn.x, z - zn.z) / (zn.r * 1.15);
    if (k > w) { w = k; best = zn.biome; }
  }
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
  ...ZONES.map((o) => ({ type: 'chest', x: o.x, z: o.z, r: o.r * 0.95, n: 2 })),
  { type: 'chest', x: -120, z: 340, r: 90, n: 2 }, { type: 'chest', x: 90, z: 360, r: 90, n: 2 },      // 남쪽 바닷가
  { type: 'chest', x: 300, z: 230, r: 80, n: 2 }, { type: 'chest', x: -350, z: 90, r: 80, n: 2 }, { type: 'chest', x: 380, z: -80, r: 70, n: 1 },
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
  return out;
}

// ---------------------------------------------------------------- 마을 구조물
// kind 별 바닥 크기(w: 로컬 x, d: 로컬 z). solid 가 true 면 충돌체.
export const STRUCTURES = {
  house_tile: { w: 10, d: 7, solid: true, name: '기와집' },
  house_thatch: { w: 7, d: 6, solid: true, name: '초가집' },
  tavern: { w: 10, d: 7, solid: true, name: '주막' },
  forge: { w: 8, d: 6, solid: true, name: '대장간' },
  stall: { w: 5, d: 3, solid: true, name: '좌판' },
  pavilion: { w: 6, d: 6, solid: false, name: '정자' },
  gate: { w: 9, d: 2, solid: false, name: '일주문' },
  well: { w: 2.4, d: 2.4, solid: true, round: true, name: '우물' },
  bigtree: { w: 2.2, d: 2.2, solid: true, round: true, name: '당산나무' },
  lantern: { w: 0.8, d: 0.8, solid: true, round: true, name: '석등' },
  jangseung: { w: 0.8, d: 0.8, solid: true, round: true, name: '장승' },
  cairn: { w: 1.6, d: 1.6, solid: true, round: true, name: '돌탑' },
  crate: { w: 1.4, d: 1.4, solid: true, name: '짐 상자' },
  stable: { w: 9, d: 5, solid: true, name: '마구간' },
  boat: { w: 2.2, d: 6, solid: false, name: '나룻배' },
  tigershrine: { w: 5, d: 4, solid: true, name: '산신각' },
};

// 마을 중심 기준 로컬 좌표(dx 동, dz 남). rot: 정면(+Z)이 향하는 yaw.
const P = Math.PI;
const TOWN_LAYOUT = {
  beomgol: [
    ['house_tile', 0, 30, P], ['tavern', -25, 6, P / 2], ['forge', 25, 10, -P / 2],
    ['stall', 14, -14, -P / 4], ['stall', -16, -16, P / 4], ['stall', 15, 22, -P * 0.8],
    ['house_thatch', -33, -22, P / 3], ['house_thatch', 35, -20, -P / 3], ['house_thatch', -37, 27, P * 0.6],
    ['house_thatch', 37, 31, -P * 0.6], ['house_thatch', 17, 39, P],
    ['gate', 0, -45, 0], ['jangseung', -6, -49, 0], ['jangseung', 6, -49, 0],
    ['bigtree', 3, 2, 0], ['well', -8, -3, 0], ['pavilion', -15, 24, 0],
    ['lantern', -5, 20, 0], ['lantern', 5, 20, 0], ['lantern', -12, -8, 0], ['lantern', 12, -6, 0],
    ['stable', 21, -34, -P / 2], ['cairn', -24, -34, 0], ['crate', -19, -12, 0.3], ['crate', 20, 4, 0.2],
  ],
  naru: [
    ['house_tile', 0, -22, 0], ['tavern', -24, 4, P / 2], ['forge', -10, 28, P],
    ['stall', 17, 9, -P / 2], ['stall', 8, -13, 0], ['stall', -18, -13, P * 0.28],
    ['house_thatch', -31, -24, P / 4], ['house_thatch', 24, -28, -P / 6], ['house_thatch', -33, 29, P * 0.7],
    ['gate', -44, 4, P / 2], ['lantern', 28, -4, 0], ['lantern', 28, 4, 0], ['lantern', -8, -12, 0],
    ['crate', 24, 12, 0.4], ['crate', 26, 14, 0.1], ['crate', 12, -15, 0.7], ['well', -10, 8, 0],
    ['boat', 62, 6, 0.2], ['boat', 70, -7, -0.3], ['pavilion', 8, 28, 0],
  ],
  sanchae: [
    ['house_tile', 0, -20, 0], ['tavern', -24, 6, P / 2], ['forge', 22, 8, -P / 2],
    ['stall', 10, -9, -P / 6], ['stall', -8, 20, P * 0.9], ['stall', -17, -11, P * 0.32],
    ['house_thatch', -28, -20, P / 4], ['house_thatch', 27, -20, -P / 4], ['house_thatch', 30, 26, -P * 0.7],
    ['gate', 14, 42, 0.33], ['jangseung', 8, 45, 0.33], ['jangseung', 21, 43, 0.33],
    ['lantern', -5, -11, 0], ['lantern', 5, -11, 0], ['cairn', -18, 28, 0], ['cairn', -30, 14, 0],
    ['well', 4, 6, 0], ['crate', 17, 14, 0.5],
  ],
};

// 월드 좌표로 풀어낸 구조물 목록
export const STRUCTURE_LIST = [];
for (const t of TOWNS) {
  for (const [kind, dx, dz, rot] of TOWN_LAYOUT[t.id]) {
    STRUCTURE_LIST.push({ kind, x: t.x + dx, z: t.z + dz, rot, town: t.id });
  }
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
  // 산군의 제단
  { kind: 'tigershrine', x: ALTAR.x, z: ALTAR.z - ALTAR.r - 1.5, rot: 0, town: null },
  ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = ((i + 0.5) / 8) * Math.PI * 2; return { kind: 'lantern', x: ALTAR.x + Math.sin(a) * (ALTAR.r + 0.5), z: ALTAR.z + Math.cos(a) * (ALTAR.r + 0.5), rot: 0, town: null }; }),
);

// ---------------------------------------------------------------- NPC
// roles: stable(마구간), trial(산군의 시련), quest(퀘스트), shop(잡화), sew(옷 짓기), cook(요리·음식), forge(제작·강화·장비), trade(무역), fish(낚시 용품/물고기 매입)
function npc(id, name, title, town, dx, dz, rot, roles, look, shop) {
  const t = town ? TOWN_BY_ID[town] : { x: 0, z: 0 };
  return { id, name, title, town, x: t.x + dx, z: t.z + dz, r: rot, roles, look, shop: shop || null };
}
export const NPCS = [
  npc('chief_beomgol', '황보 어르신', '범골 촌장', 'beomgol', 0, 22, P, ['quest'], 'elder'),
  npc('tavern_beomgol', '달래', '주모', 'beomgol', -18, 6, P / 2, ['cook', 'quest'], 'tavern', 'food'),
  npc('smith_beomgol', '쇠돌이', '대장장이', 'beomgol', 18, 10, -P / 2, ['forge', 'quest'], 'smith', 'smith1'),
  npc('merchant_beomgol', '칠성', '보부상', 'beomgol', 11, -11, -P / 4, ['shop'], 'merchant', 'general'),
  npc('trader_beomgol', '만석', '객주', 'beomgol', -13, -13, P / 4, ['trade', 'quest'], 'trader'),
  npc('herbalist_beomgol', '순이', '약초꾼', 'beomgol', -9, -33, 0.4, ['quest'], 'villager_f'),
  npc('shaman_beomgol', '연화', '산신을 모시는 무녀', 'beomgol', 8, 26, P + 0.5, ['trial', 'quest'], 'shaman'),
  npc('tailor_beomgol', '옥단', '침선장', 'beomgol', 12.3, 18.8, -P * 0.8, ['shop', 'sew'], 'tailor', 'sew1'),
  npc('groom_beomgol', '막동', '마방지기', 'beomgol', 14.5, -33.5, -P / 2, ['stable', 'quest', 'shop'], 'groom', 'groom'),
  npc('fisher_lake', '강 영감', '낚시꾼', null, 53, 70.5, 1.25, ['fish', 'quest'], 'fisher', 'fish'),

  npc('chief_naru', '해랑', '나루 선주', 'naru', 0, -14, 0, ['quest'], 'elder'),
  npc('tavern_naru', '옥분', '갯마을 주모', 'naru', -17, 4, P / 2, ['cook'], 'tavern', 'food'),
  npc('smith_naru', '무쇠', '닻장이', 'naru', -10, 21, P, ['forge'], 'smith', 'smith2'),
  npc('merchant_naru', '판돌', '어물전 주인', 'naru', 12, 9, -P / 2, ['shop', 'fish'], 'merchant', 'general'),
  npc('trader_naru', '금동', '객주', 'naru', 8, -9, 0, ['trade'], 'trader'),
  npc('tailor_naru', '다홍', '침선장', 'naru', -14.6, -10.7, P * 0.28, ['shop', 'sew'], 'tailor', 'sew2'),
  npc('fisher_naru', '파도 할아범', '늙은 어부', 'naru', 44, 1.5, P / 2, ['fish', 'quest'], 'fisher', 'fish'),

  npc('chief_sanchae', '장백', '산채 두령', 'sanchae', 0, -12, 0, ['quest'], 'warrior'),
  npc('tavern_sanchae', '봉순', '산채 주모', 'sanchae', -17, 6, P / 2, ['cook'], 'tavern', 'food'),
  npc('smith_sanchae', '곰쇠', '도끼장이', 'sanchae', 15, 8, -P / 2, ['forge'], 'smith', 'smith3'),
  npc('merchant_sanchae', '덕팔', '심마니', 'sanchae', 7, -6, -P / 6, ['shop'], 'merchant', 'general'),
  npc('tailor_sanchae', '도담', '침선장', 'sanchae', -13.3, -8.8, P * 0.32, ['shop', 'sew'], 'tailor', 'sew3'),
  npc('trader_sanchae', '흑돌', '숯장수', 'sanchae', -7, 16, P * 0.9, ['trade'], 'trader'),
];
{ const [x, z] = toWorld(4.6, 18.9); NPCS.push(npc('carpenter_beomgol', '대들보 영감', '목수', null, x, z, PLOT.rot + 0.35, ['quest', 'home'], 'carpenter')); }
export const NPC_BY_ID = Object.fromEntries(NPCS.map((n) => [n.id, n]));

// 결정적 난수(월드 장식용)
export function worldRng(salt) { return mulberry32(S * 31 + salt); }

// 월드 지도 이미지. 공용 지형 함수로 한 번만 그려 두고 지도 패널과 미니맵이 함께 쓴다.
import { dungeonAt } from '@shared/dungeons.js';
import { LANDS, terrainHeight, biomeAt, landAt, iceAt, ROADS, TOWNS, DECKS, FALL, NIGHT, CRATERS, galaxyDist } from '@shared/world.js';
import { PLOT, HOUSE } from '@shared/plot.js';

const SIZE = 512;      // 결과 캔버스 크기(px)
const GRID = 256;      // 지형 표본 해상도
const cached = {};      // 땅마다 한 장

// 월드 좌표 → size 픽셀 지도 위 좌표. 북쪽(-z)이 위. land: 어느 땅의 지도인가(world.js 의 LANDS)
export function worldToMap(x, z, size, land = LANDS[0]) {
  return [((x - land.x) / land.size + 0.5) * size, ((z - land.z) / land.size + 0.5) * size];
}
export const mapToWorld = (u, v, land) => [land.x + (u - 0.5) * land.size, land.z + (v - 0.5) * land.size];

const BIOME_RGB = {
  plains: [140, 200, 100],
  pine: [95, 164, 97],
  bamboo: [158, 208, 108],
  pass: [174, 188, 112],
  maple: [214, 150, 80],
  marsh: [108, 154, 104],
  ruins: [155, 176, 136],
  hill: [124, 118, 144],
  reed: [214, 200, 132],
  nether: [132, 104, 100],
  altar: [206, 196, 160],
  north: [232, 240, 247], snowfield: [244, 248, 252], birch: [226, 224, 206], spring: [206, 186, 150], cliff: [186, 206, 226], peak: [222, 232, 244],
  dusk: [206, 178, 112], passes: [196, 164, 108], mill: [160, 186, 164], ropewood: [122, 126, 90], sorghum: [196, 104, 72],
  strand: [226, 212, 160], salt: [232, 230, 218], kite: [156, 200, 120], goat: [190, 204, 196], floe: [212, 232, 244],
  gamgol: [214, 150, 78], sunhill: [226, 196, 76], longshade: [184, 152, 104], isle: [250, 206, 110],
  whale: [170, 176, 206], bells: [140, 132, 200], glassy: [142, 200, 206], wish: [170, 166, 226], dials: [120, 122, 180],
  miri: [116, 124, 188], starfield: [128, 142, 206], fords: [120, 150, 204], dolmens: [128, 126, 172], loom: [168, 142, 204], crows: [84, 78, 132], nightend: [58, 48, 104],
};
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export function getMapCanvas(land = LANDS[0]) {
  if (cached[land.id]) return cached[land.id];
  const step = land.size / GRID, x0 = land.x - land.size / 2, z0 = land.z - land.size / 2, snow = land.id === 'north', late = land.id === 'dusk', star = land.id === 'miri';
  const hts = new Float32Array((GRID + 1) * (GRID + 1));
  for (let j = 0; j <= GRID; j++) {
    for (let i = 0; i <= GRID; i++) {      // 바다 저편의 던전은 지도에 그리지 않는다
      const x = x0 + i * step, z = z0 + j * step;
      hts[j * (GRID + 1) + i] = dungeonAt(x, z, 14) ? -6 : terrainHeight(x, z);
    }
  }
  const small = document.createElement('canvas');
  small.width = small.height = GRID;
  const sctx = small.getContext('2d');
  const img = sctx.createImageData(GRID, GRID);
  const d = img.data;
  for (let j = 0; j < GRID; j++) {
    for (let i = 0; i < GRID; i++) {
      const k = j * (GRID + 1) + i;
      const hh = hts[k];
      let c;
      if (hh < -0.3) {
        // 물: 얕을수록 밝게
        const t = Math.min(1, (-hh - 0.3) / 5);
        c = star ? mix([190, 196, 255], [92, 84, 200], Math.min(1, -hh / 2.4)) : mix([86, 160, 176], [28, 74, 108], t);
        if (star && galaxyDist(x0 + i * step, z0 + j * step) > 16) c = mix([72, 82, 156], [30, 30, 84], t);          // 은하가 아닌 물은 밤바다
      } else {
        const x = x0 + (i + 0.5) * step, z = z0 + (j + 0.5) * step;
        const b = biomeAt(x, z);
        const base = BIOME_RGB[land.id] || BIOME_RGB.plains;
        c = mix(base, BIOME_RGB[b.biome] || base, Math.min(1, b.w * 2.2));
        if (hh < 1.1) c = mix(snow ? [190, 200, 206] : star ? [206, 204, 244] : [222, 204, 150], c, Math.max(0, (hh + 0.3) / 1.4));       // 모래톱
        if (snow && iceAt(x, z)) c = [168, 214, 236];
        if (late) { const f = Math.hypot(x - FALL.x, z - FALL.z); if (f < FALL.r) c = mix(c, [92, 44, 52], Math.min(1, (FALL.r - f) / 8)); }
        if (star) { const f = Math.hypot(x - NIGHT.x, z - NIGHT.z); if (f < NIGHT.hole + 8) c = mix([14, 8, 30], c, Math.max(0, (f - NIGHT.hole + 2) / 10)); for (const q of CRATERS) { const e = Math.hypot(x - q[0], z - q[1]); if (e < q[2]) c = mix(c, [255, 214, 110], 0.75 * (1 - e / q[2])); } }
        if (hh > 26 && !snow) c = mix(c, star ? [92, 92, 140] : [150, 140, 122], Math.min(0.7, (hh - 26) / 40));          // 높은 산은 바위빛
        // 음영: 북서쪽에서 비추는 빛
        const sx = hts[k + 1] - hh, sz = hts[k + GRID + 1] - hh;
        const shade = 1 + Math.max(-0.38, Math.min(0.38, (sx + sz) * 0.11));
        c = [c[0] * shade, c[1] * shade, c[2] * shade];
      }
      const o = (j * GRID + i) * 4;
      d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
    }
  }
  sctx.putImageData(img, 0, 0);

  const cv = document.createElement('canvas');
  cv.width = cv.height = SIZE;
  const ctx = cv.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(small, 0, 0, SIZE, SIZE);

  // 길
  const line = (pts, width, color) => {
    ctx.beginPath();
    pts.forEach(([x, z], i) => { const [px, py] = worldToMap(x, z, SIZE, land); if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); });
    ctx.lineWidth = width; ctx.strokeStyle = color; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
  };
  const here = (z) => landAt(z) === land, roads = ROADS.filter((r) => here(r[0][1]));
  for (const r of roads) line(r, 3.2, 'rgba(70, 52, 30, 0.35)');
  for (const r of roads) line(r, 1.8, snow ? 'rgba(196, 168, 128, 0.9)' : star ? 'rgba(222, 218, 255, 0.85)' : 'rgba(226, 200, 150, 0.9)');

  // 다리·선착장
  for (const dk of DECKS) {
    if (!here(dk.z)) continue;
    const sx = Math.sin(dk.rot) * dk.len / 2, sz = Math.cos(dk.rot) * dk.len / 2;
    line([[dk.x - sx, dk.z - sz], [dk.x + sx, dk.z + sz]], dk.kind === 'starway' ? 3 : 3.4, dk.kind === 'starway' ? 'rgba(190, 206, 255, 1)' : dk.kind === 'rope' ? 'rgba(128, 92, 58, 1)' : 'rgba(92, 62, 34, 1)');
  }

  // 마을 터
  for (const t of TOWNS) {
    if (!here(t.z)) continue;
    const [px, py] = worldToMap(t.x, t.z, SIZE, land);
    const rr = (t.r / land.size) * SIZE;
    ctx.beginPath(); ctx.arc(px, py, rr * 0.8, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(232, 214, 170, 0.75)'; ctx.fill();
    ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(110, 70, 36, 0.8)'; ctx.stroke();
  }
  // 우리 집터
  if (here(PLOT.z)) {
    const [px, py] = worldToMap(PLOT.x, PLOT.z, SIZE, land), k = SIZE / land.size;
    ctx.save(); ctx.translate(px, py); ctx.rotate(-PLOT.rot);
    ctx.fillStyle = 'rgba(232, 214, 170, 0.85)'; ctx.strokeStyle = 'rgba(110, 70, 36, 0.8)'; ctx.lineWidth = 1;
    ctx.fillRect(-PLOT.hw * k, -PLOT.hd * k, PLOT.hw * 2 * k, PLOT.hd * 2 * k); ctx.strokeRect(-PLOT.hw * k, -PLOT.hd * k, PLOT.hw * 2 * k, PLOT.hd * 2 * k);
    ctx.fillStyle = 'rgba(122, 74, 40, 0.9)'; ctx.fillRect(-HOUSE.x * k, HOUSE.z0 * k, HOUSE.x * 2 * k, (HOUSE.z1 - HOUSE.z0) * k);
    ctx.restore();
  }
  cached[land.id] = cv;
  return cv;
}

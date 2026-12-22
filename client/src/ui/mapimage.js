// 월드 지도 이미지. 공용 지형 함수로 한 번만 그려 두고 지도 패널과 미니맵이 함께 쓴다.
import { dungeonAt } from '@shared/dungeons.js';
import { WORLD, terrainHeight, biomeAt, ROADS, TOWNS, DECKS } from '@shared/world.js';
import { PLOT, HOUSE } from '@shared/plot.js';

const SIZE = 512;      // 결과 캔버스 크기(px)
const GRID = 256;      // 지형 표본 해상도
let cached = null;

// 월드 좌표 → size 픽셀 지도 위 좌표. 북쪽(-z)이 위.
export function worldToMap(x, z, size) {
  return [((x + WORLD.half) / WORLD.size) * size, ((z + WORLD.half) / WORLD.size) * size];
}

const BIOME_RGB = {
  plains: [140, 200, 100],
  pine: [95, 164, 97],
  bamboo: [158, 208, 108],
  pass: [174, 188, 112],
  maple: [214, 150, 80],
  marsh: [108, 154, 104],
  ruins: [155, 176, 136],
  hill: [124, 118, 144],
  nether: [132, 104, 100],
  altar: [206, 196, 160],
};
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export function getMapCanvas() {
  if (cached) return cached;
  const step = WORLD.size / GRID;
  const hts = new Float32Array((GRID + 1) * (GRID + 1));
  for (let j = 0; j <= GRID; j++) {
    for (let i = 0; i <= GRID; i++) {      // 바다 저편의 던전은 지도에 그리지 않는다
      const x = -WORLD.half + i * step, z = -WORLD.half + j * step;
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
        c = mix([86, 160, 176], [28, 74, 108], t);
      } else {
        const x = -WORLD.half + (i + 0.5) * step, z = -WORLD.half + (j + 0.5) * step;
        const b = biomeAt(x, z);
        c = mix(BIOME_RGB.plains, BIOME_RGB[b.biome] || BIOME_RGB.plains, Math.min(1, b.w * 2.2));
        if (hh < 1.1) c = mix([222, 204, 150], c, Math.max(0, (hh + 0.3) / 1.4));       // 모래톱
        if (hh > 26) c = mix(c, [150, 140, 122], Math.min(0.7, (hh - 26) / 40));          // 높은 산은 바위빛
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
    pts.forEach(([x, z], i) => { const [px, py] = worldToMap(x, z, SIZE); if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); });
    ctx.lineWidth = width; ctx.strokeStyle = color; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
  };
  for (const r of ROADS) line(r, 3.2, 'rgba(70, 52, 30, 0.35)');
  for (const r of ROADS) line(r, 1.8, 'rgba(226, 200, 150, 0.9)');

  // 다리·선착장
  for (const dk of DECKS) {
    const sx = Math.sin(dk.rot) * dk.len / 2, sz = Math.cos(dk.rot) * dk.len / 2;
    line([[dk.x - sx, dk.z - sz], [dk.x + sx, dk.z + sz]], 3.4, 'rgba(92, 62, 34, 1)');
  }

  // 마을 터
  for (const t of TOWNS) {
    const [px, py] = worldToMap(t.x, t.z, SIZE);
    const rr = (t.r / WORLD.size) * SIZE;
    ctx.beginPath(); ctx.arc(px, py, rr * 0.8, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(232, 214, 170, 0.75)'; ctx.fill();
    ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(110, 70, 36, 0.8)'; ctx.stroke();
  }
  // 우리 집터
  {
    const [px, py] = worldToMap(PLOT.x, PLOT.z, SIZE), k = SIZE / WORLD.size;
    ctx.save(); ctx.translate(px, py); ctx.rotate(-PLOT.rot);
    ctx.fillStyle = 'rgba(232, 214, 170, 0.85)'; ctx.strokeStyle = 'rgba(110, 70, 36, 0.8)'; ctx.lineWidth = 1;
    ctx.fillRect(-PLOT.hw * k, -PLOT.hd * k, PLOT.hw * 2 * k, PLOT.hd * 2 * k); ctx.strokeRect(-PLOT.hw * k, -PLOT.hd * k, PLOT.hw * 2 * k, PLOT.hd * 2 * k);
    ctx.fillStyle = 'rgba(122, 74, 40, 0.9)'; ctx.fillRect(-HOUSE.x * k, HOUSE.z0 * k, HOUSE.x * 2 * k, (HOUSE.z1 - HOUSE.z0) * k);
    ctx.restore();
  }
  cached = cv;
  return cv;
}

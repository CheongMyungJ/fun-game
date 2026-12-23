// 섬거북: 등에 산을 진 거북. 싸움터 한가운데에 서서 몸을 돌리며 싸운다.
//   자리는 거북을 기준으로 한 좌표(앞이 +z, 왼쪽 옆이 +x)로 적고, T = { x, z, r, low } 로 땅의 자리와 오간다
//   사람은 땅에 있거나(up 0) 등 위에 있다(up 1). 두 층은 같은 (x,z) 를 쓰되 서로 닿지 않는다
// 등딱지 윗면의 높이(shellAt)는 서버의 걸음과 화면의 모양이 함께 쓴다
const { sin, cos, hypot, atan2, min, max, exp, PI } = Math;

export const TITAN = {
  a: 12.5, b: 15.5,            // 등딱지의 반폭(옆), 반길이(앞뒤)
  stand: 5.4, low: 0.7,        // 섰을 때와 주저앉았을 때 등딱지 테두리의 높이
  dome: 4.2, edge: 0.86,       // 가운데가 솟은 높이, 등 위에서 걸을 수 있는 끝(테두리에 대한 비율)
  peak: { x: 0.6, z: -6.4, r: 4.3, h: 8.6 },      // 등에 솟은 바위산
  posts: [[-6.6, -7.4, 1.1], [5.9, 1.6, 1.0]],     // 등 위의 소나무와 바위
  legs: [[10.4, 9.8], [-10.4, 9.8], [9.9, -10.2], [-9.9, -10.2]], legR: 2.1,
  legName: ['왼쪽 앞다리', '오른쪽 앞다리', '왼쪽 뒷다리', '오른쪽 뒷다리'],
  chains: [[15.4, 0.4], [-15.4, 0.4]], hook: [10.9, 0.4],   // 쇠사슬 추가 놓인 자리, 사슬이 등딱지에 박힌 자리
  up: [8.8, 0.4],              // 사슬을 타고 올라서는 자리(왼쪽. 오른쪽은 부호만 다르다)
  nails: [[-5.4, 5.6], [6.2, -4.2], [0, 10.2]],    // 검은 쇠못: 왼 어깨, 산기슭, 목덜미
  need: 2,                     // 이만큼 꺾이면 주저앉는다
  wakeSec: 7, fallSec: 1.5, downSec: 24, rideSec: 72, freeSec: 7,
  shake: { first: 9, every: [13, 11, 9], warn: 1.7, dur: 1.8 },   // 등에서 털어내기
  offPct: 0.11,                // 떨어질 때 다치는 정도(최대 체력에 대한 비율)
};
// 몸짓에 실어 보내는 상태(form)
export const TF = { low: 16, sleep: 32, free: 64, out: (n) => n << 8, hot: (i) => (i + 1) << 10 };
export const tfOut = (f) => (f >> 8) & 3, tfHot = (f) => ((f >> 10) & 3) - 1;

export const toWorld = (T, lx, lz) => { const s = sin(T.r), c = cos(T.r); return [T.x + lx * c + lz * s, T.z - lx * s + lz * c]; };
export const toLocal = (T, x, z) => { const s = sin(T.r), c = cos(T.r), dx = x - T.x, dz = z - T.z; return [dx * c - dz * s, dx * s + dz * c]; };

// 등딱지 윗면의 높이(테두리에서 잰 값)
// bare: 바위산을 뺀 맨 등(화면에서는 그 자리에 따로 빚은 바위를 세운다)
export function shellAt(lx, lz, bare = false) {
  const u = hypot(lx / TITAN.a, lz / TITAN.b), P = TITAN.peak;
  const d = hypot(lx - P.x, lz - P.z), k = d / P.r;
  const dome = TITAN.dome * (1 - Math.pow(min(1, u), 2.3)) + 0.16 * sin(lx * 0.9 + 1.3) * cos(lz * 0.75) + 0.1 * sin(lx * 1.9 - lz * 1.4);
  return dome + (bare ? min(0.9, P.h * exp(-Math.pow(k * 1.45, 3))) : P.h * exp(-Math.pow(k * 1.45, 3)));
}
export const onShell = (T, x, z) => { const [lx, lz] = toLocal(T, x, z); return hypot(lx / TITAN.a, lz / TITAN.b) < 1; };

// 걸을 수 있는 자리인가. pad 만큼 더 넉넉히(음수면 너그럽게) 본다
export function titanWalk(T, up, x, z, pad = 0) {
  if (!T) return true;
  const [lx, lz] = toLocal(T, x, z);
  if (up) {
    if (hypot(lx / (TITAN.a * TITAN.edge - pad), lz / (TITAN.b * TITAN.edge - pad)) > 1) return false;
    if (hypot(lx - TITAN.peak.x, lz - TITAN.peak.z) < TITAN.peak.r + pad) return false;
    for (const p of TITAN.posts) if (hypot(lx - p[0], lz - p[1]) < p[2] + pad) return false;
    return true;
  }
  if (T.low) return hypot(lx / (TITAN.a + pad), lz / (TITAN.b + pad)) > 1;
  for (const l of TITAN.legs) if (hypot(lx - l[0], lz - l[1]) < TITAN.legR - 0.5 + pad) return false;
  return true;
}
// 막힌 자리에서 가장 가까운 트인 자리로 밀어낸다 → [x, z]
export function titanPush(T, up, x, z, pad = 0) {
  if (!T) return [x, z];
  let [lx, lz] = toLocal(T, x, z);
  const out = (cx, cz, r) => { const dx = lx - cx, dz = lz - cz, d = hypot(dx, dz); if (d < r) { const k = d > 1e-3 ? r / d : 0; lx = cx + (k ? dx * k : r); lz = cz + dz * k; } };
  if (up) {
    out(TITAN.peak.x, TITAN.peak.z, TITAN.peak.r + pad);
    for (const p of TITAN.posts) out(p[0], p[1], p[2] + pad);
    const k = hypot(lx / (TITAN.a * TITAN.edge - pad), lz / (TITAN.b * TITAN.edge - pad));
    if (k > 1) { lx /= k; lz /= k; }
  } else if (T.low) {
    const k = hypot(lx / (TITAN.a + pad), lz / (TITAN.b + pad));
    if (k < 1) { if (k < 0.05) lx = TITAN.a + pad; else { lx /= k; lz /= k; } }
  } else for (const l of TITAN.legs) out(l[0], l[1], TITAN.legR - 0.5 + pad);
  return toWorld(T, lx, lz);
}
// 땅에서 (x,z) → (tx,tz) 로 가려는데 주저앉은 몸이 가로막으면 둘레를 돌아가는 다음 자리
export function titanSteer(T, up, x, z, tx, tz) {
  if (!T || up || !T.low) return [tx, tz];
  const A = TITAN.a + 1.4, B = TITAN.b + 1.4, [x0, z0] = toLocal(T, x, z), [x1, z1] = toLocal(T, tx, tz);
  const ux = x0 / A, uz = z0 / B, dx = x1 / A - ux, dz = z1 / B - uz, L = dx * dx + dz * dz;
  if (L < 1e-6) return [tx, tz];
  const t = max(0, min(1, -(ux * dx + uz * dz) / L));
  if (hypot(ux + dx * t, uz + dz * t) > 0.97) return [tx, tz];
  const a0 = atan2(ux, uz), a1 = atan2(x1 / A, z1 / B);
  let d = a1 - a0; while (d > PI) d -= 2 * PI; while (d < -PI) d += 2 * PI;
  const a = a0 + max(-0.32, min(0.32, d));
  return toWorld(T, sin(a) * A * 1.08, cos(a) * B * 1.08);
}

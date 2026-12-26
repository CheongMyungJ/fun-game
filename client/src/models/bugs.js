// 풀벌레의 모습: 앉을 자리(꽃대·갈대·그루터기·돌) 위에서 날개를 폈다 접는다. 몸이 +Z, 등이 +Y
//   createBug(종류) → { group, height, update(dt), setState(s, 처음인가), net(칸들) }. s: 0 앉음 1 눈치챔 2 날아감 3 아주 떠남
import * as THREE from 'three';
import { BUGS } from '@shared/bugs.js';
import { Builder, addOutline, baseMaterial, doubleMaterial, glowMaterial, mix } from './util.js';

const PI = Math.PI, V2 = THREE.Vector2;
// 여섯 몸의 크기: 실제보다 훨씬 크게 그려 폰에서도 무늬가 보인다
const SIZE = { butterfly: 0.52, dragonfly: 0.64, hopper: 0.86, beetle: 0.74, cicada: 0.68, firefly: 0.62 };
const PERCH = { butterfly: 'flower', dragonfly: 'reed', hopper: 'rock', beetle: 'stump', cicada: 'post', firefly: 'grass' };
const TOP = { flower: 0.8, reed: 1.02, rock: 0.375, stump: 0.46, post: 0.9, grass: 0.74 };

// ------------------------------------------------------------ 날개 도구: XZ 평면의 다각형(점은 [옆, 앞])
const smooth = (pts, n = 26) => new THREE.SplineCurve(pts.concat([pts[0]]).map((p) => new V2(p[0], p[1]))).getPoints(n).slice(0, -1);
function leafOf(B, pts, col, y, o = {}) {
  const g = new THREE.ShapeGeometry(new THREE.Shape(o.hard ? pts.map((p) => new V2(p[0], p[1])) : smooth(pts, o.n)), 1);
  g.rotateX(PI / 2);                     // (x, y) → (x, 0, y)
  B.add(g, col, { color2: o.col2, axis: o.axis ?? 0, pos: [0, y, 0], line: o.line });
}
const shrink = (pts, k, a = [0, 0]) => { const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length; return pts.map(([x, y]) => [cx + a[0] + (x - cx) * k, cy + a[1] + (y - cy) * k]); };
const both = (B, pts, col, e, o) => { leafOf(B, pts, col, e, { ...o, line: false }); leafOf(B, pts, col, -e, { ...o, line: false }); };
const strip = (B, a, b, w, col, e) => { const dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1, nx = (-dy / m) * w, ny = (dx / m) * w; both(B, [[a[0] + nx, a[1] + ny], [b[0] + nx * 0.4, b[1] + ny * 0.4], [b[0] - nx * 0.4, b[1] - ny * 0.4], [a[0] - nx, a[1] - ny]], col, e, { hard: 1 }); };
const spot = (B, x, y, r, col, e) => both(B, Array.from({ length: 10 }, (_, i) => [x + Math.cos(i * 0.628) * r, y + Math.sin(i * 0.628) * r]), col, e, { hard: 1 });

// 나비마다의 날개. up 윗날개, lo 아랫날개, rim 테두리 빛, 안쪽은 K.c[1]
const FLY = {
  white: { up: [[0, 0.06], [0.24, 0.5], [0.6, 0.66], [0.88, 0.52], [0.84, 0.16], [0.5, -0.1], [0, -0.1]], lo: [[0, 0], [0.42, -0.06], [0.7, -0.26], [0.66, -0.58], [0.34, -0.7], [0.08, -0.34]], in: 0.95, deco(B, c) { both(B, [[0.6, 0.66], [0.88, 0.52], [0.86, 0.34], [0.74, 0.5]], c[2], 0.008); spot(B, 0.52, 0.22, 0.06, c[2], 0.008); spot(B, 0.48, -0.32, 0.04, c[2], 0.008); } },
  tigerfly: { up: [[0, 0.08], [0.26, 0.6], [0.7, 0.92], [0.98, 0.84], [0.86, 0.36], [0.5, -0.06], [0, -0.1]], lo: [[0, 0], [0.46, -0.04], [0.72, -0.24], [0.74, -0.56], [0.68, -0.96], [0.56, -0.98], [0.52, -0.66], [0.3, -0.66], [0.06, -0.34]], in: 0.86, dark: 1, deco(B, c) { for (const [a, b, w] of [[[0.05, 0.1], [0.84, 0.86], 0.035], [[0.1, 0.02], [0.86, 0.5], 0.03], [[0.4, 0.28], [0.36, 0.66], 0.03], [[0.6, 0.42], [0.6, 0.82], 0.03], [[0.06, -0.06], [0.62, -0.3], 0.028], [[0.06, -0.12], [0.46, -0.56], 0.028]]) strip(B, a, b, w, c[2], 0.009); spot(B, 0.6, -0.56, 0.06, '#e8583a', 0.01); spot(B, 0.46, -0.58, 0.045, '#4a8ae0', 0.01); } },
  snowfly: { hard: 1, up: [[0, 0.08], [0.3, 0.56], [0.52, 0.52], [0.66, 0.8], [0.8, 0.6], [1, 0.56], [0.86, 0.3], [0.74, 0.02], [0.4, -0.06], [0, -0.1]], lo: [[0, 0], [0.4, -0.08], [0.62, -0.16], [0.74, -0.42], [0.56, -0.5], [0.5, -0.72], [0.3, -0.56], [0.08, -0.36]], in: 0.9, deco(B, c) { for (const [a, b] of [[[0.08, 0.08], [0.72, 0.62]], [[0.4, 0.34], [0.42, 0.52]], [[0.44, 0.38], [0.74, 0.34]], [[0.1, -0.08], [0.54, -0.42]], [[0.34, -0.26], [0.52, -0.2]], [[0.34, -0.26], [0.34, -0.48]]]) strip(B, a, b, 0.026, c[2], 0.009); } },
  aurora: { up: [[0, 0.06], [0.3, 0.52], [0.74, 0.7], [1.06, 0.46], [0.94, 0.22], [0.9, -0.02], [0.5, -0.08], [0, -0.1]], lo: [[0, 0], [0.42, -0.06], [0.66, -0.2], [0.6, -0.44], [0.62, -0.76], [0.84, -1.12], [0.64, -1.14], [0.44, -0.86], [0.34, -0.56], [0.08, -0.34]], in: 0.88, deco(B, c) { strip(B, [0.08, 0.04], [0.98, 0.42], 0.05, c[2], 0.009); strip(B, [0.12, -0.12], [0.58, -0.96], 0.05, c[2], 0.009); spot(B, 0.6, 0.38, 0.11, '#fff6dc', 0.01); spot(B, 0.6, 0.38, 0.055, '#2c2440', 0.012); spot(B, 0.42, -0.28, 0.07, '#fff6dc', 0.01); } },
  dusk: { up: [[0, 0.06], [0.22, 0.5], [0.6, 0.78], [0.86, 0.76], [0.84, 0.6], [0.92, 0.48], [0.84, 0.34], [0.86, 0.18], [0.5, -0.06], [0, -0.1]], lo: [[0, 0], [0.42, -0.06], [0.74, -0.18], [0.68, -0.32], [0.72, -0.46], [0.58, -0.54], [0.54, -0.68], [0.34, -0.66], [0.08, -0.36]], in: 0.84, dark: 1, deco(B, c) { both(B, [[0.04, 0.06], [0.24, 0.42], [0.52, 0.58], [0.5, 0.26]], '#ffd98a', 0.009); spot(B, 0.68, 0.46, 0.07, '#ffe08a', 0.01); spot(B, 0.46, -0.36, 0.1, '#ffe08a', 0.01); spot(B, 0.46, -0.36, 0.05, c[2], 0.012); } },
  milky: { up: [[0, 0.08], [0.26, 0.66], [0.74, 0.94], [1.06, 0.78], [0.98, 0.34], [0.6, -0.04], [0, -0.1]], lo: [[0, 0], [0.5, -0.04], [0.86, -0.22], [0.84, -0.62], [0.5, -0.82], [0.18, -0.6], [0.05, -0.3]], in: 0.88, dark: 1, deco(B, c) { strip(B, [0.12, 0.02], [0.9, 0.62], 0.075, c[2], 0.009); for (const [x, y, r] of [[0.7, 0.72, 0.04], [0.88, 0.7, 0.026], [0.5, 0.56, 0.03], [0.34, 0.5, 0.022], [0.8, 0.36, 0.022], [0.36, -0.5, 0.024], [0.66, -0.6, 0.03]]) spot(B, x, y, r, '#ffffff', 0.011); for (let i = 0; i < 9; i++) { const a = i * 0.75, r = 0.05 + i * 0.022; spot(B, 0.54 + Math.cos(a) * r, -0.32 + Math.sin(a) * r, 0.036, c[2], 0.01); } } },
};
function flyWing(k, K) {
  const F = FLY[k], B = new Builder(), rim = F.dark ? K.c[2] : mix(K.c[1], K.c[2], 0.35), o = { hard: F.hard };
  leafOf(B, F.lo, rim, -0.014, o); both(B, shrink(F.lo, F.in, [-0.01, 0.01]), K.c[1], 0.005, { ...o, col2: mix(K.c[1], K.c[2], F.dark ? 0.3 : 0.12) });
  leafOf(B, F.up, rim, 0.02, o); for (const e of [0.026, 0.014]) leafOf(B, shrink(F.up, F.in, [-0.01, -0.01]), K.c[1], e, { ...o, line: false, col2: mix(K.c[1], K.c[2], F.dark ? 0.3 : 0.12) });
  const D = new Builder(); F.deco(D, K.c); for (const g of D.geos) { const up = g.boundingBox || (g.computeBoundingBox(), g.boundingBox); if (up.max.z > -0.02) g.translate(0, up.max.y > 0 ? 0.022 : 0.018, 0); B.geos.push(g); }
  return B.build();
}
function flyBody(K) {
  const B = new Builder();
  B.capsule(0.052, 0.5, K.c[0], { rot: [PI / 2, 0, 0], pos: [0, 0, -0.26], color2: mix(K.c[0], '#ffffff', 0.18), scale: [1, 1, 1] }, 10, 4);
  B.orb(0.085, mix(K.c[0], '#ffffff', 0.12), { pos: [0, 0.01, 0.06], scale: [1, 1, 1.45] }, 12, 8); B.orb(0.066, K.c[0], { pos: [0, 0.02, 0.24] }, 12, 8);
  for (const s of [-1, 1]) { B.orb(0.03, '#17151c', { pos: [s * 0.05, 0.035, 0.27] }, 8, 6); B.tube([s * 0.02, 0.05, 0.28], [s * 0.2, 0.22, 0.52], 0.008, 0.007, 5, K.c[0]); B.ball(0.022, mix(K.c[1], K.c[2], 0.4), { pos: [s * 0.2, 0.22, 0.52] }); for (const z of [0.12, 0, -0.1]) B.tube([s * 0.04, -0.04, z], [s * 0.13, -0.17, z + 0.04], 0.009, 0.006, 4, K.c[0]); }
  return B.build();
}
// 잠자리: 맑은 날개 넷, 긴 꼬리
function dragWing(K) {
  const B = new Builder(), wide = K.shine ? 1.25 : 1;
  for (const [z, a, l] of [[0.1, 0.12, 1.02], [-0.08, -0.16, 0.94]]) {
    const c = Math.cos(a), s = Math.sin(a), at = (x, y) => [x * c * l, z + x * s * l + y * wide], pts = [at(0, 0.02), at(0.4, 0.1), at(0.86, 0.1), at(1, 0.02), at(0.9, -0.07), at(0.4, -0.12), at(0, -0.04)];
    leafOf(B, pts, K.c[1], 0); strip(B, at(0, 0.02), at(0.95, 0.06), 0.012, K.c[2], 0.004); strip(B, at(0, -0.01), at(0.85, -0.03), 0.008, K.c[2], 0.004); both(B, [at(0.8, 0.1), at(0.92, 0.08), at(0.92, 0.03), at(0.8, 0.045)], K.c[2], 0.005, { hard: 1 });
  }
  return B.build();
}
function dragBody(K) {
  const B = new Builder();
  for (let i = 0; i < 8; i++) { const r = 0.05 - i * 0.003 + (i === 0 ? 0.01 : 0) + (K.w && i % 2 ? 0.012 : 0); B.cyl(r, r * 1.06, 0.115, 9, i % 2 ? K.c[0] : mix(K.c[0], K.c[2], 0.3), { rot: [PI / 2, 0, 0], pos: [0, 0.008 * i - 0.002 * i * i, -0.2 - i * 0.112] }); }
  B.orb(0.1, K.c[0], { pos: [0, 0.01, 0.04], scale: [1, 1.05, 1.75], color2: mix(K.c[0], '#ffffff', 0.25) }, 12, 9); B.orb(0.07, mix(K.c[0], K.c[2], 0.4), { pos: [0, 0.02, 0.27] }, 10, 8);
  for (const s of [-1, 1]) { B.orb(0.075, K.c[2], { pos: [s * 0.065, 0.045, 0.27], color2: mix(K.c[2], '#ffffff', 0.45) }, 12, 9); B.orb(0.018, '#ffffff', { pos: [s * 0.08, 0.1, 0.31] }, 6, 5); for (const z of [0.14, 0.06, -0.02]) B.tube([s * 0.05, -0.06, z], [s * 0.12, -0.2, z + 0.08], 0.01, 0.006, 4, '#2c2430'); }
  if (!K.w) B.box(0.1, 0.015, 0.05, K.c[2], { pos: [0, -0.06, -1.05] });
  return B.build();
}
// 메뚜기 무리와 사마귀
function hopBody(k, K) {
  const B = new Builder(), m = K.arm, L = K.long ? 1.35 : 1, w = K.long ? 0.075 : 0.105, c = K.c, dark = mix(c[0], c[2], 0.6);
  if (m) {
    B.capsule(0.085, 0.42, c[0], { rot: [PI / 2 - 0.16, 0, 0], pos: [0, 0.04, -0.22], color2: c[1] }, 10, 4); B.tube([0, 0.06, 0.08], [0, 0.34, 0.36], 0.05, 0.038, 9, c[0]);
    B.cone(0.1, 0.15, 3, c[0], { rot: [PI - 0.4, PI, 0], pos: [0, 0.38, 0.44], scale: [1.15, 1, 0.6] }); B.orb(0.05, c[0], { pos: [0, 0.4, 0.42], scale: [1.5, 0.8, 1] }, 10, 7);
    for (const s of [-1, 1]) {
      B.orb(0.042, k === 'shade' ? '#ff8ad8' : '#3a4a20', { pos: [s * 0.085, 0.43, 0.42] }, 9, 7); B.tube([s * 0.03, 0.45, 0.44], [s * 0.16, 0.72, 0.62], 0.007, 0.004, 4, c[2]);
      B.tube([s * 0.04, 0.26, 0.28], [s * 0.13, 0.16, 0.5], 0.026, 0.032, 7, c[0]); B.tube([s * 0.13, 0.16, 0.5], [s * 0.1, 0.42, 0.62], 0.034, 0.022, 7, c[0]); B.tube([s * 0.1, 0.42, 0.62], [s * 0.07, 0.22, 0.68], 0.02, 0.004, 6, c[2]);
      for (const [z, e, y] of [[0.02, 0.2, -0.16], [-0.12, -0.3, -0.16]]) { B.tube([s * 0.06, 0.02, z], [s * 0.26, 0.14, z + e * 0.5], 0.014, 0.012, 5, c[0]); B.tube([s * 0.26, 0.14, z + e * 0.5], [s * 0.34, y, z + e], 0.012, 0.007, 5, dark); }
    }
    return B.build();
  }
  B.capsule(w, 0.46 * L, c[0], { rot: [PI / 2, 0, 0], pos: [0, 0, -0.16 * L], color2: c[1], scale: [1, 1.15, 1] }, 11, 4); B.orb(w * 1.25, c[0], { pos: [0, 0.03, 0.14 * L], scale: [1, 1.15, 1.15] }, 12, 9);
  B.orb(w * 1.02, c[0], { pos: [0, 0.01 + (K.long ? 0.03 : 0), 0.3 * L], scale: [0.95, 1.2, K.long ? 1.7 : 0.95] }, 12, 9); B.tube([0, 0.13, 0.18 * L], [0, 0.09, -0.12 * L], 0.02, 0.012, 5, dark);
  for (const s of [-1, 1]) {
    B.orb(0.036, '#1c1a20', { pos: [s * w * 0.86, 0.05 + (K.long ? 0.04 : 0), 0.33 * L] }, 9, 7); B.orb(0.011, '#ffffff', { pos: [s * w * 1.2, 0.07 + (K.long ? 0.04 : 0), 0.35 * L] }, 5, 4);
    const an = k === 'cricket' ? [[s * 0.26, 0.34, 0.6], [s * 0.4, 0.3, 0.05]] : [[s * 0.12, 0.26, 0.48 * L + 0.1]]; B.tube([s * 0.03, 0.1, 0.36 * L], an[0], 0.008, 0.006, 4, dark); if (an[1]) B.tube(an[0], an[1], 0.006, 0.003, 4, dark);
    // 뒷다리: 굵은 넓적다리와 가는 종아리
    B.tube([s * (w + 0.01), 0, -0.02], [s * (w + 0.12), 0.3, -0.3 * L], 0.03, 0.05, 8, c[0]); B.orb(0.03, dark, { pos: [s * (w + 0.12), 0.3, -0.3 * L] }, 8, 6); B.tube([s * (w + 0.12), 0.3, -0.3 * L], [s * (w + 0.15), -0.13, -0.5 * L], 0.018, 0.01, 6, dark); B.tube([s * (w + 0.15), -0.13, -0.5 * L], [s * (w + 0.17), -0.14, -0.36 * L], 0.012, 0.008, 5, dark);
    for (const z of [0.2, 0.06]) { B.tube([s * w, -0.02, z * L], [s * (w + 0.1), 0.04, z * L + 0.03], 0.013, 0.011, 5, c[0]); B.tube([s * (w + 0.1), 0.04, z * L + 0.03], [s * (w + 0.14), -0.13, z * L + 0.06], 0.011, 0.007, 5, dark); }
  }
  if (k === 'cricket') for (const s of [-1, 1]) B.tube([s * 0.03, 0, -0.42], [s * 0.12, 0.02, -0.64], 0.01, 0.004, 4, dark);
  return B.build();
}
function hopWing(k, K) {
  const B = new Builder(), L = K.long ? 1.35 : 1, m = K.arm, pts = m ? [[0, 0.1], [0.09, 0], [0.16, -0.36], [0.06, -0.66], [0, -0.56]] : [[0, 0.12], [0.07, 0.02], [0.09, -0.3 * L], [0.03, -0.56 * L], [0, -0.5 * L]];
  leafOf(B, pts, m ? mix(K.c[1], K.c[0], 0.25) : K.c[1], 0, { col2: K.c[0] }); strip(B, [0.02, 0.04], [0.05, -0.44 * L], 0.008, K.c[2], 0.006); if (k === 'shade') { spot(B, 0.09, -0.3, 0.035, '#ff8ad8', 0.008); }
  return B.build();
}
// 딱정벌레: 등딱지 반쪽이 날개처럼 열린다
const half = (r, col, o = {}) => (B, s = [1, 1, 1], pos = [0, 0, 0]) => B.add(new THREE.SphereGeometry(r, 9, 10, PI / 2, PI, 0, PI), col, { scale: s, pos, ...o });
function beetleWing(k, K) {
  const B = new Builder(), long = k === 'frost' || k === 'jewel', sz = k === 'lady' || k === 'gold' ? [1.12, 0.86, 1.06] : long ? [0.78, 0.7, 1.5] : [1, 0.82, 1.3];
  half(0.2, K.c[0], { color2: mix(K.c[0], '#ffffff', K.shine ? 0.24 : 0.14) })(B, sz, [0, 0, 0]);
  const on = (th, ph, r, col, sq = 0.35) => { const x = Math.sin(th) * Math.cos(ph) * 0.2 * sz[0], y = Math.sin(ph) * 0.2 * sz[1], z = Math.cos(th) * Math.cos(ph) * 0.2 * sz[2]; B.orb(r, col, { pos: [x, y, z], scale: [1, sq * 1.6, 1], line: false }, 9, 6); };
  if (k === 'lady') { on(0.9, 0.55, 0.05, K.c[2]); on(1.7, 0.5, 0.055, K.c[2]); on(2.5, 0.6, 0.045, K.c[2]); on(2.0, 1.1, 0.04, K.c[2]); }
  if (k === 'frost') for (const [a, b, r] of [[0.7, 0.8, 0.03], [1.5, 0.75, 0.034], [2.3, 0.75, 0.03], [1.1, 0.35, 0.024], [2, 0.35, 0.024]]) on(a, b, r, K.c[1]);
  if (k === 'jewel') for (let i = 0; i < 9; i++) on(0.35 + i * 0.28, 0.82, 0.03, K.c[1]);
  if (k === 'gold') { B.box(0.05, 0.016, 0.1, '#7a4a10', { pos: [0.026, 0.17, 0.01] }); on(0.8, 0.7, 0.03, '#fff6d0'); }
  if (k === 'meteor') { on(1.5, 0.95, 0.055, '#fff6d0'); on(0.8, 0.6, 0.028, '#fff6d0'); on(2.3, 0.6, 0.028, K.c[2]); }
  return B.build();
}
function beetleBody(k, K) {
  const B = new Builder(), long = k === 'frost' || k === 'jewel', zf = k === 'lady' || k === 'gold' ? 0.2 : long ? 0.27 : 0.25, col = k === 'lady' ? K.c[1] : k === 'gold' || k === 'meteor' || k === 'rhino' || k === 'stag' ? K.c[1] : K.c[2], dark = mix(K.c[2], '#17151c', 0.35);
  B.orb(0.17, dark, { pos: [0, -0.02, 0], scale: [long ? 0.8 : 1.05, 0.6, long ? 1.6 : 1.25] }, 12, 8);
  B.orb(0.15, col, { pos: [0, 0.015, zf], scale: [long ? 0.82 : 1.08, 0.78, 0.8], color2: mix(col, '#ffffff', 0.12) }, 13, 9); B.orb(0.085, dark, { pos: [0, -0.005, zf + 0.14], scale: [1.15, 0.85, 1] }, 11, 8);
  if (k === 'rhino') { B.tube([0, 0.03, zf + 0.18], [0, 0.2, zf + 0.44], 0.035, 0.026, 8, dark); for (const s of [-1, 1]) B.tube([0, 0.2, zf + 0.44], [s * 0.1, 0.3, zf + 0.5], 0.026, 0.012, 7, dark); B.tube([0, 0.11, zf + 0.03], [0, 0.2, zf + 0.2], 0.03, 0.012, 7, dark); }
  for (const s of [-1, 1]) {
    B.orb(0.022, k === 'stag' ? '#d8b060' : '#f4f0e4', { pos: [s * 0.085, 0.03, zf + 0.17] }, 7, 5);
    if (k === 'stag') { B.tube([s * 0.05, 0, zf + 0.18], [s * 0.17, 0.02, zf + 0.36], 0.03, 0.026, 8, dark); B.tube([s * 0.17, 0.02, zf + 0.36], [s * 0.06, 0.03, zf + 0.54], 0.026, 0.008, 8, dark); B.tube([s * 0.15, 0.02, zf + 0.38], [s * 0.07, 0.02, zf + 0.38], 0.015, 0.005, 6, dark); }
    else if (k === 'frost') { const P = [[s * 0.05, 0.05, zf + 0.18], [s * 0.26, 0.22, zf + 0.36], [s * 0.5, 0.2, zf + 0.1], [s * 0.6, 0.1, -0.4]]; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const q = (t) => P[i].map((v, n) => v + (P[i + 1][n] - v) * t); B.tube(q(j / 3), q((j + 0.92) / 3), 0.014, 0.012, 6, j % 2 ? K.c[1] : K.c[2]); } }
    else { B.tube([s * 0.04, 0.02, zf + 0.2], [s * 0.15, 0.08, zf + 0.34], 0.01, 0.008, 5, dark); B.ball(0.022, dark, { pos: [s * 0.15, 0.08, zf + 0.34] }); }
    for (const [z, e] of [[0.17, 0.14], [0.02, 0.02], [-0.13, -0.14]]) { B.tube([s * 0.13, -0.05, z], [s * 0.31, 0.02, z + e * 0.6], 0.019, 0.015, 6, dark); B.tube([s * 0.31, 0.02, z + e * 0.6], [s * 0.4, -0.13, z + e], 0.014, 0.007, 5, dark); }
  }
  return B.build();
}
const membrane = (c) => { const B = new Builder(); leafOf(B, [[0, 0.04], [0.3, 0.12], [0.66, 0.04], [0.7, -0.12], [0.4, -0.2], [0, -0.08]], c, 0); return B.build(); };
// 매미: 맑은 날개를 지붕처럼 덮는다
function cicWing(k, K) {
  const B = new Builder(); leafOf(B, [[0, 0.1], [0.12, 0.08], [0.26, -0.22], [0.24, -0.66], [0.12, -0.74], [0.02, -0.36]], K.c[1], 0);
  for (const [a, b] of [[[0.03, 0.08], [0.2, -0.6]], [[0.1, -0.1], [0.14, -0.66]], [[0.14, -0.2], [0.24, -0.4]]]) strip(B, a, b, 0.01, mix(K.c[2], '#2c2430', 0.35), 0.005); if (k === 'late') both(B, [[0.1, -0.1], [0.22, -0.2], [0.22, -0.4], [0.12, -0.36]], K.c[2], 0.004);
  return B.build();
}
function cicBody(k, K) {
  const B = new Builder(); B.cone(0.13, 0.52, 11, K.c[0], { rot: [-PI / 2, 0, 0], pos: [0, 0, -0.26] }); for (let i = 0; i < 4; i++) { const t = i * 0.2 + 0.1; B.cyl(0.13 * (1 - t) + 0.008, 0.13 * (1 - t) + 0.012, 0.022, 11, K.c[2], { rot: [PI / 2, 0, 0], pos: [0, 0, -0.52 * t] }); }
  B.orb(0.155, K.c[0], { pos: [0, 0.02, 0.1], scale: [1.05, 0.86, 1], color2: mix(K.c[0], K.c[2], 0.5) }, 13, 9); B.orb(0.12, K.c[0], { pos: [0, 0.01, 0.25], scale: [1.35, 0.72, 0.7] }, 12, 8); B.box(0.12, 0.015, 0.03, K.c[2], { pos: [0, 0.13, 0.12] });
  for (const s of [-1, 1]) { B.orb(0.05, k === 'late' ? '#7a3a2a' : '#23302a', { pos: [s * 0.16, 0.04, 0.27] }, 10, 7); B.orb(0.014, '#ffffff', { pos: [s * 0.185, 0.075, 0.3] }, 5, 4); for (const z of [0.18, 0.06, -0.04]) B.tube([s * 0.1, -0.06, z], [s * 0.21, -0.14, z + 0.05], 0.015, 0.008, 5, mix(K.c[0], '#17151c', 0.4)); }
  for (const x of [-0.04, 0, 0.04]) B.ball(0.012, '#e84a3a', { pos: [x, 0.095, 0.3] });
  return B.build();
}
function fireBody(K) {
  const B = new Builder(); B.capsule(0.09, 0.3, K.c[0], { rot: [PI / 2, 0, 0], pos: [0, 0, -0.08], scale: [1.1, 0.8, 1] }, 11, 4); B.orb(0.105, K.c[1], { pos: [0, 0.02, 0.2], scale: [1.1, 0.75, 0.95], color2: mix(K.c[1], '#ffffff', 0.3) }, 12, 8); B.orb(0.055, '#1c1a20', { pos: [0, 0, 0.3] }, 9, 7);
  for (const s of [-1, 1]) { B.orb(0.026, '#f4f0e4', { pos: [s * 0.045, 0.02, 0.33] }, 7, 5); B.tube([s * 0.03, 0.03, 0.34], [s * 0.13, 0.12, 0.5], 0.01, 0.008, 5, '#1c1a20'); for (const z of [0.14, 0.02, -0.1]) B.tube([s * 0.07, -0.05, z], [s * 0.19, -0.13, z + 0.04], 0.013, 0.007, 5, '#1c1a20'); }
  return B.build();
}
const fireWing = (K) => { const B = new Builder(); half(0.12, mix(K.c[0], K.c[1], 0.15), { color2: mix(K.c[0], '#ffffff', 0.2) })(B, [1, 0.72, 1.75]); return B.build(); };

// ------------------------------------------------------------ 앉을 자리
const LANDC = [['#6aa644', '#4f8a34'], ['#9ab8b0', '#6f949a'], ['#b08a4a', '#86602f'], ['#5a78c8', '#3a4f9a']];
function perch(kind, land) {
  const B = new Builder(), [g1, g2] = LANDC[land], y = TOP[kind], leaf = (a, h, w, c, x = 0, z = 0, bend = 0.4) => { const n = 4; for (let i = 0; i < n; i++) { const t = i / n, u = (i + 1) / n, at = (q) => [x + Math.sin(a) * bend * h * q * q, h * q * (1 - 0.25 * q), z + Math.cos(a) * bend * h * q * q]; B.tube(at(t), at(u), w * (1 - t * 0.85), w * (1 - u * 0.85), 4, c); } };
  if (kind === 'flower') {
    const pet = ['#ff9ac0', '#cfe4ff', '#ffb04a', '#c8a0ff'][land]; B.tube([0.03, 0, 0], [0, y - 0.06, 0], 0.022, 0.016, 6, g1);
    for (let i = 0; i < 9; i++) { const a = (i / 9) * PI * 2; B.orb(0.085, pet, { pos: [Math.sin(a) * 0.12, y - 0.045, Math.cos(a) * 0.12], scale: [0.62, 0.24, 1.15], rot: [0.28, a, 0], order: 'YXZ', color2: mix(pet, '#ffffff', 0.4) }, 9, 6); } B.orb(0.062, '#ffd257', { pos: [0, y - 0.035, 0], scale: [1, 0.55, 1] }, 10, 7);
    for (const [a, h] of [[0.6, 0.42], [2.6, 0.36], [4.4, 0.46], [5.6, 0.3]]) leaf(a, h, 0.045, a > 3 ? g1 : g2); B.tube([0.03, 0, 0.02], [0.26, 0.5, 0.1], 0.015, 0.01, 5, g2); B.orb(0.05, pet, { pos: [0.27, 0.53, 0.1], scale: [1, 1.2, 1] }, 9, 7);
  } else if (kind === 'reed') { B.tube([0.05, 0, 0], [0, y - 0.03, 0], 0.03, 0.02, 7, land === 1 ? '#cfe0ea' : land === 3 ? '#8a9ae0' : '#b89a5a'); for (let i = 1; i < 4; i++) B.cyl(0.031, 0.031, 0.018, 7, land === 3 ? '#5a6ac0' : '#8a6a34', { pos: [0.05 * (1 - i / 4), (y * i) / 4, 0] }); for (const [a, h] of [[0.4, 0.62], [1.9, 0.5], [3.4, 0.7], [4.9, 0.55]]) leaf(a, h, 0.032, a > 2 ? g1 : g2, Math.sin(a) * 0.07, Math.cos(a) * 0.07); }
  else if (kind === 'rock') { B.add(new THREE.DodecahedronGeometry(0.36, 1), ['#9a958c', '#b8c4cc', '#a8805a', '#6a74b0'][land], { scale: [1.25, 0.8, 1], pos: [0, 0.12, 0], flat: true, color2: ['#b8b2a4', '#eef6fa', '#c8a07a', '#8f9ae0'][land] }); B.orb(0.2, g1, { pos: [-0.2, 0.3, 0.1], scale: [1.1, 0.35, 0.8] }, 9, 6); for (const [a, h] of [[0.9, 0.42], [2.2, 0.34], [4, 0.46], [5.3, 0.36]]) leaf(a, h, 0.036, a > 3 ? g1 : g2, Math.sin(a) * 0.34, Math.cos(a) * 0.3, 0.6); }
  else if (kind === 'stump') { const bark = ['#7a5636', '#8a8a94', '#8a5a34', '#4a4a86'][land], top = ['#e0bd84', '#eef4f8', '#eab870', '#b8bff4'][land]; B.cyl(0.27, 0.33, y - 0.03, 13, bark, { pos: [0, (y - 0.03) / 2, 0] }); B.cyl(0.25, 0.26, 0.035, 13, top, { pos: [0, y - 0.018, 0] }); B.cyl(0.13, 0.13, 0.04, 11, mix(top, bark, 0.3), { pos: [0, y - 0.018, 0] }); B.cyl(0.1, 0.1, 0.043, 11, top, { pos: [0, y - 0.018, 0] }); for (const a of [0.5, 2.4, 4.3]) B.tube([Math.sin(a) * 0.24, 0.14, Math.cos(a) * 0.24], [Math.sin(a) * 0.52, -0.02, Math.cos(a) * 0.52], 0.09, 0.04, 7, bark); B.orb(0.09, g1, { pos: [0.27, 0.32, 0.1], scale: [0.5, 0.8, 1] }, 8, 6); for (const [a, h] of [[1.6, 0.34], [3.5, 0.3]]) leaf(a, h, 0.036, g2, Math.sin(a) * 0.36, Math.cos(a) * 0.36, 0.6); }
  else if (kind === 'post') { B.cyl(0.13, 0.17, y + 0.32, 10, ['#7a5636', '#8a8a94', '#8a5a34', '#4a4a86'][land], { pos: [0, (y + 0.32) / 2, -0.17], color2: ['#94704a', '#b8bcc8', '#a8744a', '#6a6ab8'][land] }); B.cyl(0.115, 0.13, 0.03, 10, '#e0bd84', { pos: [0, y + 0.33, -0.17] }); B.tube([0, y * 0.86, -0.17], [0.34, y + 0.14, -0.1], 0.045, 0.02, 7, '#7a5636'); for (const [px, py] of [[0.34, y + 0.14], [0.25, y + 0.12]]) B.orb(0.09, g1, { pos: [px, py + 0.04, -0.1], scale: [1, 0.35, 0.7] }, 9, 6); for (const [a, h] of [[1, 0.36], [2.5, 0.3], [5, 0.34]]) leaf(a, h, 0.034, g2, Math.sin(a) * 0.2, -0.17 + Math.cos(a) * 0.2, 0.5); }
  else for (const [a, h, w, c] of [[0, y * 1.32, 0.036, g1], [0.9, 0.7, 0.036, g2], [2, 0.86, 0.034, g1], [3.1, 0.6, 0.038, g2], [4.1, 0.8, 0.034, g1], [5.2, 0.66, 0.036, g2]]) leaf(a, h, w, c, Math.sin(a) * 0.06, Math.cos(a) * 0.06, a ? 0.5 : 0.06);
  return B.build();
}

// ------------------------------------------------------------ 모아서 한 마리로
const cache = new Map(), once = (k, fn) => { let g = cache.get(k); if (!g) cache.set(k, (g = fn())); return g; };
let clear = null, halo = null;
const clearMat = () => (clear ||= Object.assign(doubleMaterial().clone(), { transparent: true, opacity: 0.62, depthWrite: false }));
function haloTex() {
  if (halo) return halo; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 1, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return (halo = new THREE.CanvasTexture(c));
}
// 벌레만(손바닥 위, 도감 그림). { root, pose(열림 0..1, 퍼덕임) }
export function bugBody(k) {
  const K = BUGS[k], f = K.form, root = new THREE.Group(), see = f === 'dragonfly' || f === 'cicada', mat = baseMaterial();
  const body = new THREE.Mesh(once('b' + k, () => ({ butterfly: () => flyBody(K), dragonfly: () => dragBody(K), hopper: () => hopBody(k, K), beetle: () => beetleBody(k, K), cicada: () => cicBody(k, K), firefly: () => fireBody(K) })[f]()), mat);
  body.castShadow = true; addOutline(body); root.add(body);
  const wg = once('w' + k, () => ({ butterfly: () => flyWing(k, K), dragonfly: () => dragWing(K), hopper: () => hopWing(k, K), beetle: () => beetleWing(k, K), cicada: () => cicWing(k, K), firefly: () => fireWing(K) })[f]());
  const at = { butterfly: [0.03, 0.05, 0.05], dragonfly: [0.05, 0.07, 0.05], hopper: K.arm ? [0.01, 0.13, 0.02] : [0.015, 0.125, 0.08], beetle: [0.004, 0.03, -0.02], cicada: [0.07, 0.12, 0.08], firefly: [0.004, 0.02, -0.08] }[f];
  const wings = [1, -1].map((s) => { const h = new THREE.Group(), m = new THREE.Mesh(wg, see ? clearMat() : f === 'beetle' || f === 'firefly' ? mat : doubleMaterial()); h.position.set(s * at[0], at[1], at[2]); h.scale.x = s; h.add(m); if (!see && (f === 'beetle' || f === 'firefly')) addOutline(m); root.add(h); return h; });
  const flaps = f === 'beetle' || f === 'firefly' || f === 'hopper' ? [1, -1].map((s) => { const h = new THREE.Group(), m = new THREE.Mesh(once('m' + (K.glow || K.c[1]), () => membrane(mix(K.glow || K.c[1], '#ffffff', 0.55))), clearMat()); h.position.set(s * 0.05, 0.06, 0.02); h.scale.set(s * (f === 'hopper' ? 0.75 : 0.95), 1, f === 'hopper' ? 0.8 : 1); h.add(m); root.add(h); return h; }) : [];
  let lamp = null, tail = null;
  if (K.glow) {
    lamp = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: K.glow, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending })); lamp.scale.setScalar(f === 'firefly' ? 1.3 : 1.7); lamp.position.set(0, 0.02, f === 'firefly' ? -0.28 : 0); root.add(lamp);
    if (f === 'firefly') { tail = new THREE.Mesh(once('t' + k, () => { const B = new Builder(); B.orb(0.1, K.c[2], { pos: [0, -0.005, -0.27], scale: [0.98, 0.78, 1.15], color2: '#ffffff' }, 11, 8); return B.build(); }), glowMaterial()); root.add(tail); }
  }
  // open: 날개가 펴진 정도 0(접음)~1, t: 흐르는 시각, buzz: 퍼덕이는 세기 0~1
  const pose = (open, t, buzz) => {
    const q = Math.sin(t * (f === 'butterfly' ? 13 : 46));
    wings.forEach((h, i) => {
      const s = i ? -1 : 1;
      if (f === 'butterfly') h.rotation.set(0, 0, s * (1.42 - open * 1.3 + q * 0.62 * buzz));
      else if (f === 'dragonfly') h.rotation.set(0, s * (-0.5 * (1 - open)), s * (0.06 - 0.42 * (1 - open) + q * 0.4 * buzz));
      else if (f === 'cicada') h.rotation.set(0, s * open * -1.05, s * (-0.55 + open * 0.5 + q * 0.45 * buzz));
      else if (f === 'hopper') h.rotation.set(0, s * open * -0.7, s * ((K.arm ? -0.3 : -0.75) + open * 0.8));
      else h.rotation.set(open * -0.35, s * open * -0.75, s * open * 0.5);
    });
    flaps.forEach((h, i) => { const s = i ? -1 : 1; h.visible = open > 0.12; h.rotation.set(0, s * (1.15 - open * 0.95), s * (0.1 + q * 0.75 * buzz)); });
    if (lamp) { const g = 0.5 + 0.5 * Math.sin(t * 2.1); lamp.material.opacity = f === 'firefly' ? 0.2 + 0.55 * g : 0.16 + 0.1 * g; if (tail) tail.scale.setScalar(0.9 + 0.12 * g); }
  };
  pose(0, 0, 0);
  return { root, K, pose, dispose() { lamp?.material.dispose(); } };
}
export const bugSize = (k) => SIZE[BUGS[k].form] * (0.9 + 0.1 * BUGS[k].rank) * (k === 'lady' ? 0.78 : k === 'aurora' || k === 'milky' ? 1.15 : 1);

export function createBug(k) {
  const K = BUGS[k], land = K.land, pk = PERCH[K.form], group = new THREE.Group(), seat = new THREE.Mesh(once('p' + pk + land, () => perch(pk, land)), baseMaterial()), body = bugBody(k), size = bugSize(k), y0 = TOP[pk] + (K.form === 'cicada' ? 0 : K.form === 'dragonfly' ? 0.2 * size : 0.135 * size);
  seat.castShadow = true; addOutline(seat); group.add(seat); const fly = new THREE.Group(); fly.add(body.root); fly.scale.setScalar(size); group.add(fly);
  let t = Math.random() * 9, s = 0, up = 0, open = 0.3, busy = 0, hush = 0, wins = null, t0 = 0, gone = 0, grow = 1, twitch = 0;
  const M = {
    group, height: TOP[pk] + 0.45, bug: k, fly, body,
    // 채를 든 동안의 틈: 이 칸에서만 날개를 접고 가만히 있는다
    net(list, now) { wins = list; t0 = now; }, still: () => busy < 0.5 && !up,
    setState(v, now) { if (v === 2 && s !== 2) { wins = null; seat.visible = false; } if (v === 0 || v === 1) { if (s === 2) { seat.visible = true; grow = 0; } } if (v === 3) { wins = null; gone = 0.01; } s = v; if (now) { up = v === 2 ? 1 : 0; } },
    update(dt) {
      t += dt; const go = s === 2 ? 1 : 0; up += (go - up) * (1 - Math.exp(-dt * (go ? 5 : 7))); if (grow < 1) grow = Math.min(1, grow + dt * 3.2);
      if (gone) { gone += dt; seat.scale.setScalar(Math.max(0.01, 1 - gone * 0.9)); } else seat.scale.setScalar(0.3 + 0.7 * grow);
      let want = 0;
      if (wins) { const k2 = performance.now() - t0; want = wins.some(([a, b]) => k2 >= a && k2 <= b) ? 0 : 1; } else if (s === 1) want = 0.75; else { hush -= dt; if (hush < -1.2) hush = 1.5 + Math.random() * 3.5; want = hush < 0 ? 0.55 : 0; }
      if (up > 0.12 || gone) want = 1.2;
      busy += (want - busy) * (1 - Math.exp(-dt * (wins ? 22 : 9)));
      const fine = K.form === 'butterfly' && !wins && s === 0 && up < 0.1; open += ((fine ? 0.5 + 0.5 * Math.sin(t * 1.7) : Math.min(1, busy * 1.1)) - open) * (1 - Math.exp(-dt * (wins ? 24 : 8)));
      body.pose(open, t, fine ? 0 : Math.min(1, busy));
      twitch = s === 1 || wins ? Math.sin(t * 31) * 0.05 * busy : 0;
      const lift = up * (1.15 + 0.4 * Math.sin(t * 3.1)) + gone * gone * 5.5;
      fly.position.set(up * Math.sin(t * 5.2) * 0.28 + gone * 1.2, y0 + lift + Math.abs(twitch) * 0.35 + Math.sin(t * 1.9) * 0.008, up * Math.cos(t * 4.3) * 0.2);
      fly.rotation.set(K.form === 'cicada' ? -1.35 * (1 - Math.min(1, up + gone * 2)) : -0.25 * up, twitch * 1.6 + (up < 0.1 && !gone ? Math.sin(t * 0.5) * 0.35 : 0), up * Math.sin(t * 5.2) * 0.3);
      if (gone > 0.4) fly.scale.setScalar(Math.max(0.001, size * (1 - (gone - 0.4) * 0.9)));
    },
    point(out) { return out.copy(fly.position).applyMatrix4(group.matrixWorld); },
    dispose() { body.dispose(); },
  };
  M.update(0.001); return M;
}

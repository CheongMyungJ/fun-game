// 마을을 채우는 작은 살림들: 청사초롱 줄, 물들인 천 널이, 돌 화단, 장독대, 평상, 깃발, 낟가리, 수레.
//   createTownDecor(목록) → THREE.Group : 한 마을의 살림을 한 덩어리로 묶어 그리기 호출을 아낀다(본체·외곽선·불빛 셋).
// 자리는 shared/world.js 의 TOWN_DECOR 가 정하고, 부딪히는 크기는 STRUCTURES 에 있다.

import { Part, kit, finishKit, makeGroup, planks, C } from './structures.js';
import { shade as shadeRaw } from './util.js';
import { hash3 } from './propkit.js';

const PI = Math.PI, shade = (c, k) => shadeRaw(c, k, 0.5);
const DYE = ['#33539e', '#e8788e', '#f4c04a', '#f7f0de', '#3f9a78', '#a04a78'];

// 청사초롱: 위는 푸르고 아래는 붉은 비단 등
function silkLamp(P, x, y, z, k = 1) {
  const r = 0.17 * k, p = P.p(x, y, z);
  P.det(C.ink, 0.02, 0.16, 0.02, x, y + r * 2.0, z);
  P.det(C.gold, r * 1.5, 0.045, r * 1.5, x, y + r * 1.5, z).det(C.gold, r * 1.5, 0.045, r * 1.5, x, y - r * 1.5, z);
  P.K.Lm.lathe([[r * 0.8, 0], [r * 1.02, r * 0.5], [r * 0.8, r * 1.45]], 8, '#6aa4ff', { pos: p });
  P.K.Lm.lathe([[r * 0.8, -r * 1.45], [r * 1.02, -r * 0.5], [r * 0.8, 0]], 8, '#ff7a5c', { pos: p });
  P.det('#e8503a', 0.035, 0.2, 0.035, x, y - r * 1.5 - 0.12, z);
}
// 두 점 사이에 늘어진 줄의 높이
const sag = (t, h, d) => h - d * 4 * t * (1 - t);

const DECOR = {
  // 큰길 위로 건 등 줄(폭 9m, 아래로 지나다닌다)
  lanternline(P) {
    const W = 4.5, H = 4.5;
    for (const s of [-1, 1]) {
      P.cyl(C.woodD, 0.075, 0.1, H + 0.3, 8, s * W, (H + 0.3) / 2, 0);
      P.cyl(C.stone, 0.24, 0.3, 0.26, 8, s * W, 0.13, 0);
      P.orb(C.gold, 0.11, s * W, H + 0.38, 0, [1, 1.2, 1], 8, 6);
      P.box(C.woodD, 0.5, 0.07, 0.07, s * (W - 0.18), H - 0.02, 0);
      // 기둥에 두른 오색 띠
      DYE.slice(0, 4).forEach((c, i) => P.cyl(c, 0.112, 0.112, 0.09, 8, s * W, 2.5 + i * 0.1, 0));
    }
    const n = 14, at = (t) => [(-1 + 2 * t) * W, sag(t, H, 0.62)];
    for (let i = 0; i < n; i++) {
      const [x0, y0] = at(i / n), [x1, y1] = at((i + 1) / n), l = Math.hypot(x1 - x0, y1 - y0);
      P.det(C.ink, l + 0.02, 0.028, 0.028, (x0 + x1) / 2, (y0 + y1) / 2, 0, [0, 0, Math.atan2(y1 - y0, x1 - x0)]);
    }
    for (let i = 1; i <= 6; i++) { const [x, y] = at(i / 7); silkLamp(P, x, y - 0.44, 0, 1.15); }
  },
  // 물들인 천을 널어 말리는 바지랑대
  clothline(P) {
    for (const s of [-1, 1]) {
      for (const d of [-1, 1]) P.cyl(C.woodL, 0.045, 0.055, 2.7, 6, s * 2.3, 1.3, d * 0.22, [d * -0.16, 0, 0]);
      P.det(C.rope, 0.16, 0.12, 0.16, s * 2.3, 2.46, 0);
    }
    P.cyl(C.woodL, 0.04, 0.04, 5.1, 6, 0, 2.5, 0, [0, 0, PI / 2]);
    let x = -2.05;
    [[0.78, 1.7, 0], [0.62, 1.35, 1], [0.86, 1.85, 3], [0.7, 1.5, 2], [0.74, 1.72, 4]].forEach(([w, h, c], i) => {
      const col = DYE[c], cx = x + w / 2, bow = i % 2 ? 0.1 : -0.08;
      for (const [k, y0, hh, tilt] of [[0, 2.5, h * 0.5, bow], [1, 2.5 - h * 0.5, h * 0.5, -bow * 1.4]]) P.box(k ? shade(col, -0.05) : col, w, hh, 0.035, cx, y0 - hh / 2, k ? bow * 0.8 : bow * 0.25, [tilt, 0, 0]);
      P.det(shade(col, 0.12), w * 0.98, 0.05, 0.05, cx, 2.53, 0);
      x += w + 0.1;
    });
    for (const sx of [-1.4, 1.5]) { P.cyl('#c89c62', 0.36, 0.28, 0.26, 9, sx, 0.13, 0.62); P.orb(DYE[sx < 0 ? 1 : 5], 0.27, sx, 0.27, 0.62, [1, 0.6, 1], 8, 5); }
  },
  // 돌로 두른 꽃밭
  flowerbed(P, seed) {
    for (let i = 0; i < 18; i++) {
      const t = (i / 18) * PI * 2, x = Math.cos(t) * 1.45, z = Math.sin(t) * 0.62;
      P.rock(0.17 + 0.05 * hash3(i, seed, 1, 4), x, 0.08, z, [1.15, 0.85, 1], 40 + i, C.stoneD, C.stoneL, 0);
    }
    P.orb('#6a5038', 1.42, 0, 0.02, 0, [1, 0.16, 0.42], 12, 4);
    const cols = [['#ff86ab', '#ffd3e0'], ['#ffd34a', '#fff0a0'], ['#ffffff', '#e4ecff'], ['#b98cf0', '#e6d2ff']];
    for (let i = 0; i < 30; i++) {
      const a = hash3(i, seed, 2, 4) * PI * 2, d = Math.sqrt(hash3(i, seed, 3, 4)), x = Math.cos(a) * d * 1.22, z = Math.sin(a) * d * 0.46, h = 0.3 + 0.26 * hash3(i, seed, 5, 4);
      const [c0, c1] = cols[(i % 3 + seed) % cols.length];
      P.det(i % 2 ? '#4f9a44' : '#6fb850', 0.03, h, 0.03, x, 0.16 + h / 2, z, [(hash3(i, 6, 1, 4) - 0.5) * 0.4, 0, (hash3(i, 7, 1, 4) - 0.5) * 0.4]);
      P.det('#5aa648', 0.22, 0.03, 0.08, x, 0.24 + h * 0.3, z, [0.3, a, 0.35]);
      P.orb(c0, 0.105, x, 0.2 + h, z, [1, 0.62, 1], 6, 4, { color2: c1 });
    }
  },
  // 장독대: 돌단 위에 크고 작은 독
  jars(P) {
    P.tbox(C.stone, { y0: 384, y1: 512 }, 2.6, 3, 0.24, 2.1, 0, 0.12, 0, null, { vt: [0, 0.5] });
    P.box('#c9c7bb', 3.08, 0.06, 2.18, 0, 0.25, 0);
    for (const [x, z, r, c] of [[-1.02, -0.5, 0.46, '#6a4432'], [-0.02, -0.52, 0.5, '#5c3a2e'], [1.0, -0.48, 0.44, '#744c36'], [-0.62, 0.42, 0.33, '#7e543a'], [0.18, 0.46, 0.3, '#64402f'], [0.86, 0.46, 0.26, '#8a5f44'], [1.24, 0.12, 0.2, '#7a5038']]) P.jar(c, r, x, 0.28, z);
    for (const x of [-0.02, -0.62]) P.det(C.rope, 0.5, 0.05, 0.5, x, x < -0.1 ? 0.9 : 1.23, x < -0.1 ? 0.42 : -0.52);
  },
  // 평상과 소반
  bench(P) {
    planks(P, C.woodL, 2.7, 0.1, 1.9, 0, 0.48, 0, 6);
    for (const [x, z] of [[-1.2, -0.8], [1.2, -0.8], [-1.2, 0.8], [1.2, 0.8]]) P.box(C.wood, 0.13, 0.45, 0.13, x, 0.22, z);
    P.box(C.wood, 2.75, 0.1, 0.08, 0, 0.4, 0.93).box(C.wood, 2.75, 0.1, 0.08, 0, 0.4, -0.93);
    P.cyl('#7a3f2c', 0.36, 0.34, 0.05, 10, 0.25, 0.78, -0.1);
    for (const a of [0.7, 2.3, 3.9, 5.5]) P.det('#7a3f2c', 0.05, 0.24, 0.05, 0.25 + Math.cos(a) * 0.24, 0.65, -0.1 + Math.sin(a) * 0.24);
    P.cyl('#e8ecea', 0.09, 0.06, 0.09, 8, 0.14, 0.85, -0.16).cyl('#e8ecea', 0.09, 0.06, 0.09, 8, 0.4, 0.85, 0.0).orb('#dfe8ea', 0.11, 0.28, 0.9, -0.28, [1, 0.95, 1], 8, 6);
    for (const [x, z, c] of [[-0.55, 0.2, '#c4483c'], [0.85, 0.5, '#33539e'], [-0.75, -0.45, '#e0b040']]) P.box(c, 0.52, 0.09, 0.52, x, 0.575, z, [0, x, 0]).det('#f4ecd6', 0.2, 0.1, 0.2, x, 0.58, z, [0, x + 0.78, 0]);
  },
  // 높이 세운 깃발
  banner(P, seed) {
    const c = [['#b8382e', '#f2c650'], ['#33539e', '#f7f0de'], ['#2f8a6c', '#f2c650'], ['#e0a83a', '#8f2d25']][seed % 4];
    P.cyl(C.stone, 0.26, 0.32, 0.3, 8, 0, 0.15, 0);
    P.cyl(C.woodD, 0.055, 0.075, 5.4, 7, 0, 2.85, 0);
    P.cone(C.gold, 0.08, 0.26, 6, 0, 5.68, 0).orb('#d8483a', 0.13, 0, 5.46, 0, [1, 0.8, 1], 8, 5);
    P.cyl(C.woodD, 0.035, 0.035, 1.0, 6, 0.42, 5.18, 0, [0, 0, PI / 2]);
    const n = 6, H = 3.1;
    for (let i = 0; i < n; i++) {
      const y = 5.14 - (i + 0.5) * (H / n), z = Math.sin(i * 0.9 + seed) * 0.09 * (i / n + 0.3), w = 0.76 - i * 0.012;
      P.box(i % 2 ? c[0] : shade(c[0], 0.035), w, H / n + 0.02, 0.035, 0.48, y, z, [Math.cos(i * 0.9 + seed) * 0.12, 0, 0]);
      P.det(c[1], 0.055, H / n + 0.02, 0.042, 0.48 + w / 2, y, z).det(c[1], 0.055, H / n + 0.02, 0.042, 0.48 - w / 2, y, z);
    }
    // 범의 줄무늬를 본뜬 문양
    for (const [y, w] of [[4.42, 0.4], [4.22, 0.5], [4.02, 0.4], [3.82, 0.26]]) for (const s of [-1, 1]) P.det(c[1], w * 0.5, 0.07, 0.06, 0.48 + s * w * 0.32, y, 0.02, [0, 0, s * 0.42]);
    for (const x of [0.2, 0.48, 0.76]) P.det(c[1], 0.07, 0.3, 0.03, x, 1.9, 0);
  },
  // 볏짚 낟가리
  haystack(P, seed) {
    P.B.lathe([[0.001, 0], [0.92, 0], [0.98, 0.5], [0.84, 1.15], [0.46, 1.75], [0.12, 2.1], [0.001, 2.14]], 11, '#c89c48', { pos: P.p(0, 0, 0), color2: '#f4dc92' });
    for (let i = 0; i < 16; i++) { const a = (i / 16) * PI * 2 + seed, r = 0.93 - (i % 3) * 0.1, y = 0.35 + (i % 4) * 0.34; P.det(i % 2 ? '#e8c670' : '#b88c3c', 0.05, 0.62, 0.05, Math.cos(a) * r, y, Math.sin(a) * r, [0.18 * Math.sin(a), 0, -0.18 * Math.cos(a)]); }
    P.cyl(C.rope, 0.62, 0.7, 0.07, 11, 0, 1.4, 0);
  },
  // 짐수레
  cart(P) {
    planks(P, C.woodL, 1.5, 0.09, 2.2, 0, 0.72, 0, 7);
    for (const s of [-1, 1]) {
      P.box(C.wood, 0.08, 0.34, 2.2, s * 0.74, 0.92, 0);
      P.box(C.wood, 0.1, 0.1, 3.5, s * 0.6, 0.62, 0.62, [0.06, 0, 0]);
      // 바퀴: 테와 살
      for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; P.box(C.woodD, 0.1, 0.1, 0.36, s * 0.9, 0.6 + Math.sin(a) * 0.56, -0.2 + Math.cos(a) * 0.56, [-a + PI / 2 + PI / 2, 0, 0]); }
      for (let i = 0; i < 4; i++) P.det(C.wood, 0.05, 1.08, 0.06, s * 0.9, 0.6, -0.2, [(i / 4) * PI, 0, 0]);
      P.cyl(C.iron, 0.12, 0.12, 0.16, 8, s * 0.9, 0.6, -0.2, [0, 0, PI / 2]);
    }
    for (const [x, y, z, r, c] of [[-0.3, 0.98, -0.6, 0.34, '#d8c094'], [0.36, 0.98, -0.5, 0.32, '#c9ae7e'], [0.02, 1.0, 0.16, 0.36, '#e0cba2'], [0.05, 1.42, -0.35, 0.3, '#d2b886']]) P.orb(c, r, x, y, z, [1, 0.82, 1.1], 9, 6, { color2: shade(c, 0.08) }).det(C.rope, 0.1, 0.12, 0.1, x, y + r * 0.8, z);
    P.jar('#6a4432', 0.22, -0.42, 0.78, 0.72).jar('#7e543a', 0.19, 0.4, 0.78, 0.74);
  },
};
export const DECOR_KINDS = Object.keys(DECOR);

// items: [{ kind, x, y, z, rot }] (마을 한가운데 기준). 보기용으로 하나만 넣어도 된다
export function createTownDecor(items, name = 'decor') {
  const K = kit();
  items.forEach((s, i) => DECOR[s.kind](new Part(K, s.x, s.y || 0, s.z, s.rot || 0), i));
  const g = makeGroup(finishKit(K), name);
  g.userData.kind = name;
  return g;
}

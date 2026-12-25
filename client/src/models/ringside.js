// 비무장의 살림: 문, 심판석, 방목(순위를 적어 거는 게시판), 큰북, 네 빛깔 영기, 세 단 층계 자리와 모래판을 두른 새끼줄. 자리는 shared/ring.js
import { hangul } from './hangul.js';
import { shade as shadeRaw } from './util.js';
import { hash3 } from './propkit.js';
import { C, BAND, BUILD, Part, addRoof, paperLamp, planks, plaque, podium, writeSyl, cloth } from './structures.js';
import { SEAT, RING } from '@shared/ring.js';

const PI = Math.PI, TAU = PI * 2, shade = (c, k) => shadeRaw(c, k, 0.5), rnd = (i, s = 1) => hash3(i, s, 5, 23);
const SQUARE = (a) => 1 / (Math.cos(a) ** 4 + Math.sin(a) ** 4) ** 0.25;
const RED = '#c23c30', NAVY = '#2c4a8c', IVORY = '#f6efdc', PINE = '#c79a66', PINED = '#8a5d3e';
export const FLAGS = [['#3a68c4', '#fff3d0'], ['#d2402f', '#ffe08a'], ['#f4f0e4', '#3a3f55'], ['#2f3242', '#ffd76a']];          // 동·남·서·북의 빛깔
// 세 갈래 태극: 붉은·푸른·노란 물방울이 돌아가는 무늬. 북 가죽과 깃발에 쓴다(z 로 조금씩 겹쳐 올린다)
const SAM = ['#d8392e', '#2f62c0', '#f3c245'];
function samtae(P, x, y, z, r, face = 1) {
  P.K.D.cyl(r, r, 0.012, 30, '#fff8e6', P.o(x, y, z, [PI / 2, 0, 0]));
  SAM.forEach((c, i) => {
    const a = (i / 3) * TAU + PI / 2, q = r * 0.93;
    for (let k = 0; k < 9; k++) { const t = k / 8, b = a + t * 2.05, d = q * (0.5 + 0.23 * Math.sin(t * PI * 0.5)), s = q * (0.45 - t * 0.375); P.K.D.cyl(s, s, 0.01, 16, c, P.o(x + face * Math.cos(b) * d, y + Math.sin(b) * d, z + 0.004 + k * 0.0008, [PI / 2, 0, 0])); }
  });
}
// 둥근 기둥 하나: 주춧돌, 붉은 몸, 밑동의 검은 띠
const pillar = (P, x, z, h, r = 0.19) => { P.cyl(C.stone, r * 1.7, r * 2.05, 0.3, 12, x, 0.15, z); P.cyl(RED, r, r * 1.12, h, 12, x, 0.3 + h / 2, z); P.cyl('#2b2a33', r * 1.16, r * 1.2, 0.34, 12, x, 0.48, z); P.cyl(C.gold, r * 1.2, r * 1.2, 0.05, 12, x, 0.67, z); };
const tassel = (P, x, y, z, c, l = 0.34) => { P.orb(C.gold, 0.05, x, y, z, null, 8, 6); P.cone(c, 0.075, l, 8, x, y - l / 2 - 0.02, z); };

Object.assign(BUILD, {
  // 문: 붉은 두 기둥에 단청 도리, 날렵한 지붕, 감아 늘인 비단
  ringgate(K) {
    const P = new Part(K);
    for (const s of [1, -1]) {
      pillar(P, s * 3.2, 0, 4.1, 0.21);
      for (const k of [1, -1]) { P.cyl(RED, 0.075, 0.09, 2.5, 7, s * 3.2, 1.25, k * 0.68, [-k * 0.24, 0, 0]); P.box(C.stone, 0.34, 0.2, 0.34, s * 3.2, 0.1, k * 0.96); }
      P.box(C.gold, 0.6, 0.12, 0.6, s * 3.2, 4.44, 0);
      paperLamp(P, s * 2.35, 2.9, 0.5, '#ffb35a', '#ff7a4a', 0.21); paperLamp(P, s * 2.35, 2.9, -0.5, '#ffb35a', '#ff7a4a', 0.21);
      P.det(PINED, 0.05, 0.05, 1.2, s * 2.35, 3.5, 0);
      cloth(P, [s * 3.05, 3.42, 0.12], [s * 1.4, 3.42, 0.12], 0.62, s > 0 ? NAVY : RED, 0.05, { sag: 0.24, nx: 8 }); cloth(P, [s * 3.02, 3.44, 0.16], [s * 2.72, 3.44, 0.16], 2.1, s > 0 ? NAVY : RED, 0.2, { cut: 0.16 });
      tassel(P, s * 1.4, 3.3, 0.14, '#ffd25e');
    }
    P.tbox('#ffffff', BAND.dan, 1.6, 7.4, 0.4, 0.28, 0, 4.18, 0, null, { faces: 'all' }); P.tbox('#ffffff', BAND.dan, 1.3, 6.6, 0.26, 0.2, 0, 3.55, 0, null, { faces: 'all' });
    P.box(RED, 7.6, 0.1, 0.34, 0, 4.43, 0);
    for (let i = 0; i < 9; i++) { const x = (i - 4) * 0.82; P.box(i % 2 ? '#2f9a7c' : C.blue, 0.26, 0.2, 0.62, x, 4.58, 0); P.box(i % 2 ? '#ffe3a0' : '#f3a04a', 0.14, 0.09, 0.8, x, 4.7, 0); }
    for (const s of [1, -1]) plaque(new Part(K, 0, 0, 0, s > 0 ? 0 : PI), RING.name, 0, 3.86, 0.2, 2.0, 0.7, '#22355a', C.gold, 0.14);
    addRoof(K, { a: 4.75, b: 1.7, y0: 4.78, rise: 1.15, lift: 0.75, sx: 12, sz: 4, color: C.tile, color2: C.tileL, edge: C.tileL, under: C.soffit, ridge: C.ridge });
  },

  // 심판석: 널마루 위에 차일을 치고 병풍을 둘렀다. 상 위에는 장원에게 줄 어사화와 두루마리, 곁에는 징
  ringtent(K) {
    const P = new Part(K), y = 0.62;
    podium(P, 9, 0.42, 3.4); planks(P, PINE, 8.6, 0.12, 3.05, 0, 0.55, 0);
    for (const s of [1, -1]) { P.box(C.stoneL, 1.5, 0.2, 0.34, s * 2.6, 0.1, 1.86); P.box(PINED, 0.07, 0.42, 2.9, s * 4.24, y + 0.21, 0); P.box(RED, 0.1, 0.07, 3, s * 4.24, y + 0.44, 0); }
    // 차일: 네 기둥, 물결치는 흰 지붕, 푸른 단
    for (const sx of [1, -1]) for (const z of [1.46, -1.46]) { P.cyl(RED, 0.075, 0.085, 3.5, 9, sx * 4.1, y + 1.75, z); P.orb(C.gold, 0.12, sx * 4.1, y + 3.56 + (z > 0 ? 0 : 0.5), z, null, 9, 7); if (z < 0) P.cyl(RED, 0.075, 0.075, 0.5, 9, sx * 4.1, y + 3.72, z); }
    for (let i = 0; i < 9; i++) { const x0 = -4.35 + i * 0.967, x1 = x0 + 0.967, c = i % 2 ? '#3f63b0' : '#fbf7ea', f = (x) => 0.2 * Math.sin((x + 4.35) / 8.7 * PI); P.B.beam(P.p((x0 + x1) / 2, y + 3.56 - f((x0 + x1) / 2), 1.72), P.p((x0 + x1) / 2, y + 4.06 - f((x0 + x1) / 2), -1.72), 0.98, 0.035, c); cloth(P, [x0, y + 3.56 - f(x0), 1.74], [x1, y + 3.56 - f(x1), 1.74], 0.42, i % 2 ? '#3f63b0' : '#fbf7ea', 0.05, { nx: 2, ny: 3, cut: 0.14 }); }
    // 병풍 여덟 폭: 먹빛 산과 붉은 해, 활·칼
    for (let i = 0; i < 8; i++) {
      const x = -2.63 + i * 0.75, a = i % 2 ? 0.2 : -0.2, q = new Part(K, x, y, -1.12, a);
      q.box('#5d2a2a', 0.76, 1.86, 0.05, 0, 0.98, 0); q.det(i % 2 ? '#f7f2e2' : '#fbf8ee', 0.66, 1.72, 0.02, 0, 1.0, 0.026);
      const h = 0.5 + 0.34 * Math.sin(i * 0.9 + 0.5); for (const [w, hh, c, z] of [[0.62, h + 0.26, '#a9b8c8', 0.037], [0.5, h, '#6d86a4', 0.041]]) q.K.D.prism([[-w / 2, 0], [w / 2, 0], [w * 0.16, hh], [-w * 0.12, hh * 0.92]], 0.005, c, q.o((i % 3 - 1) * 0.05, 0.2, z));
      q.det('#8fc0c8', 0.64, 0.1, 0.012, 0, 0.2, 0.04); if (i === 2) q.K.D.cyl(0.15, 0.15, 0.01, 20, '#e0503a', q.o(0, 1.52, 0.042, [PI / 2, 0, 0])); if (i === 5) q.K.D.cyl(0.15, 0.15, 0.01, 20, '#fff3c8', q.o(0, 1.52, 0.042, [PI / 2, 0, 0])).cyl(0.17, 0.17, 0.008, 20, '#c9a45a', q.o(0, 1.52, 0.038, [PI / 2, 0, 0]));
      for (const e of [0.12, 1.86]) q.det(C.gold, 0.7, 0.03, 0.02, 0, e, 0.03);
    }
    // 교의와 상
    for (const x of [-1.15, 1.15]) { P.box('#7a3a2a', 0.7, 0.08, 0.6, x, y + 0.5, -0.45); P.box('#c23c50', 0.64, 0.07, 0.54, x, y + 0.57, -0.45); P.box('#7a3a2a', 0.7, 0.75, 0.06, x, y + 0.95, -0.74, [-0.08, 0, 0]); P.det('#c23c50', 0.5, 0.5, 0.02, x, y + 1.0, -0.7, [-0.08, 0, 0]); for (const a of [1, -1]) for (const b of [1, -1]) P.box('#7a3a2a', 0.06, 0.5, 0.06, x + a * 0.31, y + 0.25, -0.45 + b * 0.26); for (const a of [1, -1]) P.box('#7a3a2a', 0.06, 0.05, 0.56, x + a * 0.33, y + 0.8, -0.45); }
    P.box(PINED, 3.2, 0.09, 0.8, 0, y + 0.78, 0.42); P.box('#7a3a2a', 3.06, 0.14, 0.06, 0, y + 0.68, 0.78); for (const a of [1, -1]) for (const b of [1, -1]) P.box('#7a3a2a', 0.1, 0.74, 0.1, a * 1.5, y + 0.37, 0.42 + b * 0.32);
    cloth(P, [-1.62, y + 0.83, 0.84], [1.62, y + 0.83, 0.84], 0.62, RED, 0.03, { nx: 8, ny: 3 }); for (let i = 0; i < 6; i++) P.orb(C.gold, 0.028, -1.45 + i * 0.58, y + 0.83, 0.85, null, 6, 5);
    // 비단 방석 위의 복두와 어사화
    P.orb('#3f63b0', 0.3, 0, y + 0.88, 0.42, [1.1, 0.28, 0.9], 14, 8); P.cyl('#22212b', 0.17, 0.19, 0.16, 14, 0, y + 1.02, 0.42); P.box('#2e2c38', 0.26, 0.17, 0.17, 0, y + 1.18, 0.36);
    for (const s of [1, -1]) for (let k = 0; k < 6; k++) { const t = k / 5, a0 = -0.3 + t * 1.9, X = s * (0.03 + t * 0.2), Y = y + 1.12 + Math.cos(a0) * 0.42, Z = 0.36 + Math.sin(a0) * 0.42; P.orb(['#f04a5e', '#ffd84a', '#5a86f0', '#ff9ac0', '#fff', '#b06ae8'][(k + (s > 0 ? 0 : 3)) % 6], 0.055, X, Y, Z, null, 7, 5); if (k) { const b = -0.3 + (t - 0.2) * 1.9; P.tube('#4f9a48', [s * (0.03 + (t - 0.2) * 0.2), y + 1.12 + Math.cos(b) * 0.42, 0.36 + Math.sin(b) * 0.42], [X, Y, Z], 0.012); } }
    for (const [x, r] of [[-0.85, 0.3], [-1.05, -0.2], [0.95, 0.15]]) { P.cyl('#fbf3dc', 0.055, 0.055, 0.5, 10, x, y + 0.88, 0.42 + r * 0.3, [0, r, PI / 2]); P.cyl(RED, 0.06, 0.06, 0.06, 10, x, y + 0.88, 0.42 + r * 0.3, [0, r, PI / 2]); }
    // 징과 채
    P.cyl('#7a3a2a', 0.05, 0.06, 1.7, 8, 3.0, y + 0.85, 0.2).cyl('#7a3a2a', 0.05, 0.06, 1.7, 8, 4.0, y + 0.85, 0.2).box('#7a3a2a', 1.24, 0.09, 0.09, 3.5, y + 1.7, 0.2); for (const x of [2.86, 4.14]) P.orb(C.gold, 0.07, x, y + 1.7, 0.2, null, 8, 6);
    P.B.lathe([[0.001, 0.07], [0.2, 0.06], [0.36, 0.05], [0.41, 0.0], [0.41, -0.08], [0.38, -0.08], [0.37, 0]], 24, '#d8a040', P.o(3.5, y + 1.08, 0.22, [PI / 2, 0, 0], { color2: '#f4cf72' })); P.det('#b07a28', 0.02, 0.24, 0.02, 3.3, y + 1.55, 0.2).det('#b07a28', 0.02, 0.24, 0.02, 3.7, y + 1.55, 0.2); P.K.D.cyl(0.1, 0.1, 0.02, 16, '#fbe09a', P.o(3.5, y + 1.08, 0.3, [PI / 2, 0, 0]));
    for (const s of [1, -1]) paperLamp(P, s * 3.95, y + 2.75, 1.5, '#ffb35a', '#ff7a4a', 0.2);
  },

  // 방목: 이름을 적어 거는 널. 네 장의 종이에 붓글씨가 줄줄이 적혔다
  ringboard(K) {
    const P = new Part(K);
    for (const s of [1, -1]) { P.cyl(C.stone, 0.26, 0.32, 0.24, 9, s * 1.85, 0.12, 0); P.cyl(PINED, 0.11, 0.13, 2.7, 9, s * 1.85, 1.45, 0); }
    P.tbox('#a5744c', BAND.wood, 3, 3.6, 1.6, 0.1, 0, 1.55, 0, null, { faces: 'all' }); for (const y of [0.72, 2.38]) P.box(PINED, 3.9, 0.12, 0.18, 0, y, 0);
    [['장원', '#fff6d8'], ['방안', '#fbf8ee'], ['탐화', '#fbf8ee'], ['급제', '#f4eedc']].forEach(([t, c], i) => {
      const x = -1.28 + i * 0.86, tilt = (rnd(i, 3) - 0.5) * 0.07; P.box(c, 0.74, 1.34, 0.02, x, 1.53, 0.066, [0, 0, tilt]); P.det(i ? '#3f63b0' : RED, 0.74, 0.06, 0.012, x, 2.17, 0.08, [0, 0, tilt]); P.orb(C.iron, 0.024, x, 2.2, 0.09, null, 6, 4);
      hangul(t).forEach((g, k) => writeSyl(P, i ? '#2b2a33' : '#b0281e', g, x + (k ? 0.17 : -0.17), 1.96, 0.084, 0.26, 0.26, 0.034));
      for (let r = 0; r < 5; r++) for (let q = 0; q < 2; q++) { const w = 0.16 + rnd(i * 9 + r, q + 4) * 0.09; P.det('#4a4754', w, 0.032, 0.006, x - 0.17 + q * 0.33, 1.68 - r * 0.15, 0.08, [0, 0, tilt]); if (!q && r % 2 === 0) P.det('#4a4754', 0.03, 0.07, 0.006, x - 0.2, 1.69 - r * 0.15, 0.08); }
      if (!i) P.K.D.cyl(0.07, 0.07, 0.008, 12, '#d8302f', P.o(x + 0.24, 0.97, 0.084, [PI / 2, 0, 0]));
    });
    addRoof(K, { a: 2.5, b: 0.78, y0: 2.72, rise: 0.55, lift: 0.36, sx: 8, sz: 3, thick: 0.13, color: C.tile, color2: C.tileL, edge: C.tileL, under: C.woodL, ridge: C.ridge, ridgeR: 0.1, hipR: 0.07 });
  },

  // 큰북: 붉은 통에 세 갈래 태극. 비스듬히 세워 두 손으로 친다
  bigdrum(K) {
    const P = new Part(K), T = -0.16, y = 1.62;
    for (const s of [1, -1]) { P.box('#7a3428', 0.2, 2.1, 0.24, s * 1.02, 1.05, 0); P.box('#7a3428', 0.24, 0.2, 1.7, s * 1.02, 0.1, 0); for (const z of [1, -1]) P.B.beam(P.p(s * 1.02, 0.16, z * 0.72), P.p(s * 1.02, 1.1, z * 0.08), 0.12, 0.12, '#93402f'); P.orb(C.gold, 0.14, s * 1.02, 2.2, 0, null, 9, 7); tassel(P, s * 1.18, 1.95, 0.12, '#ffd25e', 0.4); }
    P.box('#93402f', 2.1, 0.14, 0.16, 0, 0.5, 0);
    P.B.lathe([[0.84, -0.62], [0.9, -0.6], [0.99, -0.3], [1.02, 0], [0.99, 0.3], [0.9, 0.6], [0.84, 0.62]], 28, '#c8382e', P.o(0, y, 0, [PI / 2 + T, 0, 0]));
    for (const s of [1, -1]) {
      const q = (r, z) => { const c = Math.cos(T), k = Math.sin(T); return [y - k * z * s + 0 * r, z * s * c]; }, [yy, zz] = q(0, 0.63);
      P.B.lathe([[0.001, 0.02], [0.8, 0.02], [0.87, 0.0], [0.885, -0.05]], 28, '#f4e6c4', P.o(0, yy, zz, [s > 0 ? PI / 2 + T : -PI / 2 + T, 0, 0]));
      const d = new Part(K, 0, yy, zz, s > 0 ? 0 : PI); samtaeTilt(d, s > 0 ? T : -T);
      for (let i = 0; i < 28; i++) { const a = (i / 28) * TAU, X = Math.cos(a) * 0.91, Y = Math.sin(a) * 0.91, c = Math.cos(T), k = Math.sin(T), z = 0.55 * s; P.K.D.orb(0.032, '#ffd98a', { pos: P.p(X, y + Y * c - z * k, z * c + Y * k) }, 6, 4); }
    }
    for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, X = Math.cos(a) * 1.03, Y = Math.sin(a) * 1.03; P.K.D.cyl(0.1, 0.1, 0.02, 14, i % 2 ? '#2f9a7c' : '#2f62c0', P.o(X, y + Y * Math.cos(T), Y * Math.sin(T), [0, 0, a - PI / 2])).cyl(0.045, 0.045, 0.026, 12, '#ffe3a0', P.o(X, y + Y * Math.cos(T), Y * Math.sin(T), [0, 0, a - PI / 2])); }
    // 디딤널과 북채
    P.box(PINE, 1.5, 0.22, 0.6, 0, 0.11, 1.0); for (const s of [1, -1]) { P.tube('#e3c48c', [s * 0.3, 0.27, 0.86], [s * 0.42, 0.27, 1.3], 0.024); P.orb('#c8382e', 0.06, s * 0.42, 0.28, 1.32, null, 8, 6); }
  },

  // 영기: 높은 깃대에 네모난 큰 깃발. 네 방위의 빛깔이 다르다
  ringflag(K, v) {
    const P = new Part(K), [c, d] = FLAGS[v] || FLAGS[0], H = 6.6;
    P.cyl(C.stone, 0.3, 0.4, 0.34, 10, 0, 0.17, 0); P.cyl('#7a3428', 0.055, 0.075, H, 9, 0, H / 2, 0); P.cyl(C.gold, 0.1, 0.1, 0.08, 10, 0, H, 0); P.cone(C.gold, 0.085, 0.42, 8, 0, H + 0.25, 0);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; P.K.D.cone(0.035, 0.42, 4, '#d8302f', P.o(Math.cos(a) * 0.09, H - 0.2, Math.sin(a) * 0.09, [PI, 0, 0])); }
    P.tube('#7a3428', [0, H - 0.5, 0], [1.75, H - 0.42, 0], 0.03); P.orb(C.gold, 0.055, 1.77, H - 0.42, 0, null, 7, 5);
    cloth(P, [0.06, H - 0.52, 0], [1.72, H - 0.44, 0], 2.5, c, 0.2, { nx: 7, ny: 8, cut: 0.2 }); cloth(P, [0.34, H - 0.86, 0.014], [1.44, H - 0.81, 0.014], 1.55, d, 0.12, { nx: 5, ny: 6 }); cloth(P, [0.34, H - 0.86, -0.014], [1.44, H - 0.81, -0.014], 1.55, d, 0.12, { nx: 5, ny: 6 });
    cloth(P, [0.44, H - 0.97, 0.026], [1.34, H - 0.93, 0.026], 1.3, c, 0.1, { nx: 5, ny: 6 }); cloth(P, [0.44, H - 0.97, -0.026], [1.34, H - 0.93, -0.026], 1.3, c, 0.1, { nx: 5, ny: 6 });
    for (const x of [0.1, 1.68]) cloth(P, [x - 0.05, H - 0.52, 0.03], [x + 0.05, H - 0.52, 0.03], 3.1, d, 0.34, { nx: 1, ny: 9 });
  },

  // 층계 자리 한쪽: 활처럼 굽은 세 단의 널. 바깥을 보는 뒤쪽에는 낮은 난간과 오색 천. 모래판의 새끼줄 반쪽도 여기에 딸린다
  ringseat(K) {
    const P = new Part(K), n = 15, W = SEAT.span, A = (k) => PI + k, at = (a, r, y) => [Math.sin(a) * r, y, Math.cos(a) * r];
    for (let r = 0; r < SEAT.rows; r++) {
      const r0 = SEAT.from + SEAT.step * r, rm = r0 + SEAT.step / 2, y = SEAT.rise * (r + 1);
      for (let i = 0; i < n; i++) {
        const a = A(((i + 0.5) / n * 2 - 1) * W), l = (2 * W * (r0 + SEAT.step)) / n - 0.03, q = new Part(K, ...at(a, rm, 0), a), c = shade(PINE, (rnd(i, r + 2) - 0.5) * 0.12);
        q.tbox(c, BAND.wood, 4, l * (rm / (r0 + SEAT.step)) + 0.05, 0.09, SEAT.step - 0.02, 0, y - 0.045, 0, null, { faces: 'top', u0: rnd(i, r) });
        q.tbox(shade(PINED, 0.04 + (rnd(i, r + 9) - 0.5) * 0.08), BAND.board, 3.4, (2 * W * r0) / n + 0.02, SEAT.rise, 0.05, 0, y - SEAT.rise / 2 - 0.05, -SEAT.step / 2 + 0.03);
        // 방석: 빛깔을 섞어 띄엄띄엄
        if (rnd(i, r + 31) > 0.3) { const k = Math.floor(rnd(i, r + 40) * 5); q.B.sweep([[-0.045, 0.27], [0, 0.31], [0.045, 0.27]].map(([yy, w]) => ({ p: q.p(0, y + 0.045 + yy, 0.08), rx: w, rz: w * 0.86, col: ['#c8504a', '#4a6cb4', '#e0b04a', '#5f9c78', '#9a6ab0'][k] })), { seg: 14, shape: SQUARE, ref: [0, 0, 1], capStart: 'flat', capEnd: 'flat' }); }
      }
    }
    const R = SEAT.from + SEAT.step * SEAT.rows, top = SEAT.rise * SEAT.rows;
    for (let i = 0; i <= n; i++) {
      const a = A((i / n * 2 - 1) * W), [x, , z] = at(a, R - 0.02, 0); P.cyl(PINED, 0.065, 0.075, top + 0.95, 7, x, (top + 0.95) / 2, z); P.orb(i % 3 ? C.woodL : C.gold, 0.085, x, top + 0.98, z, null, 7, 5);
      if (i < n) { const b = A(((i + 1) / n * 2 - 1) * W); for (const [y, r] of [[top + 0.84, 0.045], [top + 0.42, 0.034]]) P.tube(PINED, at(a, R - 0.02, y), at(b, R - 0.02, y), r); P.B.beam(P.p(...at(a, R - 0.03, 0.08)), P.p(...at(b, R - 0.03, top - 0.06)), 0.07, 0.07, C.woodD); cloth(P, at(a, R + 0.02, top + 0.82), at(b, R + 0.02, top + 0.82), 0.62, ['#c23c50', '#3f63b0', '#f2c650', '#f6efdc', '#3f9a78'][i % 5], 0.07, { nx: 3, ny: 3, sag: 0.05 }); }
    }
    // 양 끝을 막는 널
    for (const s of [1, -1]) for (let r = 0; r < SEAT.rows; r++) { const a = A(s * W), rm = SEAT.from + SEAT.step * (r + 0.5), q = new Part(K, ...at(a, rm, 0), a), h = SEAT.rise * (r + 1); q.tbox(shade(PINED, 0.02), BAND.board, 3.4, 0.06, h - 0.05, SEAT.step, 0, h / 2 - 0.02, 0, null, { faces: 'all' }); }
    // 새끼줄: 말뚝 열둘에 두 줄, 사이사이 오색 천조각. 문 쪽은 틔워 둔다
    const Q = RING.r + 0.36, m = 11, open = 0.17;
    const span = (k) => A(-PI / 2 + open + (k / m) * (PI - open));
    for (let i = 0; i <= m; i++) {
      const a = span(i), [x, , z] = at(a, Q, 0); P.cyl(RED, 0.07, 0.085, 1.02, 8, x, 0.51, z); P.cyl('#2b2a33', 0.088, 0.09, 0.14, 8, x, 0.08, z); P.orb(C.gold, 0.085, x, 1.05, z, null, 8, 6);
      if (i < m) for (const [y, sag] of [[0.88, 0.1], [0.5, 0.08]]) { const b = span(i + 1), N = 6; let p = at(a, Q, y); for (let k = 1; k <= N; k++) { const t = k / N, e = at(a + (b - a) * t, Q, y - sag * 4 * t * (1 - t)); P.tube(k % 2 ? '#e2c88a' : '#cfb070', p, e, 0.03, 0.03, 6); p = e; } if (y > 0.6) for (const t of [0.25, 0.5, 0.75]) { const c = at(a + (b - a) * t, Q, y - sag * 4 * t * (1 - t)), w = 0.085, u = [Math.cos(a) * w, 0, -Math.sin(a) * w]; cloth(P, [c[0] - u[0], c[1], c[2] - u[2]], [c[0] + u[0], c[1], c[2] + u[2]], 0.3, ['#d8402f', '#fffaf0', '#3f6fd0', '#f4c04a', '#3f9a78'][(i * 3 + t * 4) % 5], 0.09, { nx: 1, ny: 3 }); } }
    }
  },
});
// 기운 북 가죽 위의 태극
function samtaeTilt(P, t) {
  const K = P.K, keep = K.D, c = Math.cos(t), s = Math.sin(t), D = { cyl: (r0, r1, h, seg, col, o) => keep.cyl(r0, r1, h, seg, col, o) };
  const Q = Object.create(P); Q.K = { D }; Q.o = (x, y, z, rot) => P.o(x, y * c - z * s, z * c + y * s, [rot[0] + t, rot[1], rot[2]]);
  samtae(Q, 0, 0, 0.026, 0.62);
}

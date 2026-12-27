// 절기 잔치에서 얻는 가구 다섯. 원점 = 바닥 가운데, 앞이 +Z (furniture.js 의 MAKE 에 더해진다)
import * as THREE from 'three';
const PI = Math.PI, TAU = PI * 2;
const at = (r, a) => [Math.sin(a) * r, Math.cos(a) * r];

export function festFurn({ lat, C, blade }) {
  const T = (P, g, c, x, y, z, rot, scale, extra = {}) => { P.B.add(g, c, { pos: P.p(x, y, z), ...(rot ? { rot } : {}), ...(scale ? { scale } : {}), ...extra }); return P; };
  // 납작한 반원·원판을 벽에 붙이듯 세운다
  const disc = (B, P, c, r, x, y, z, th = 0.012, half = false) => B.add(half ? new THREE.CylinderGeometry(r, r, th, 28, 1, false, PI / 2, PI) : new THREE.CylinderGeometry(r, r, th, 28), c, { pos: P.p(x, y, z), rot: [PI / 2, 0, 0] });
  // 송편 하나: 반달 떡에 맞물린 자리
  const cake = (P, c, x, y, z, a, k = 1) => { P.B.add(new THREE.SphereGeometry(0.066 * k, 12, 9), c, { pos: P.p(x, y, z), rot: [0, a, 0], scale: [1.25, 0.72, 0.82] }); const s = Math.sin(a), q = Math.cos(a); for (let i = -2; i <= 2; i++) P.K.D.orb(0.011 * k, '#ffffff', { pos: P.p(x + q * i * 0.021 * k + s * 0.018 * k, y + (0.047 - Math.abs(i) * 0.005) * k, z - s * i * 0.021 * k + q * 0.018 * k), scale: [0.8, 0.7, 1.5], rot: [0, a, 0] }, 6, 4); };
  return {
    // 해돋이 가리개: 옻칠 받침 위의 한 폭. 바다 위로 해가 뜬다
    haepan(P) {
      const w = '#5a2c22', wl = '#8a4632'; for (const s of [1, -1]) { P.box(w, 0.09, 0.09, 0.46, s * 0.74, 0.045, 0); P.B.tube(P.p(s * 0.74, 0.08, 0.17), P.p(s * 0.74, 0.32, 0.03), 0.025, 0.02, 7, wl); P.B.tube(P.p(s * 0.74, 0.08, -0.17), P.p(s * 0.74, 0.32, -0.03), 0.025, 0.02, 7, wl); P.box(w, 0.075, 1.36, 0.075, s * 0.8, 0.72, 0); P.orb(C.gold, 0.055, s * 0.8, 1.45, 0, null, 10, 8); }
      P.box(w, 1.62, 0.08, 0.075, 0, 1.37, 0); P.box(w, 1.62, 0.09, 0.075, 0, 0.2, 0);
      // 하늘: 새벽 보라에서 주황까지
      const sky = ['#ffb35e', '#ffc074', '#ffd092', '#fbd3b0', '#eec2cc', '#d5b2e0', '#b2a0e4', '#8f92dc'], y0 = 0.62, h = 0.0875; P.box('#6a5a9c', 1.54, 1.1, 0.024, 0, 0.79, 0); sky.forEach((c, i) => P.K.D.box(1.52, h + 0.001, 0.034, c, { pos: P.p(0, y0 + h * (i + 0.5), 0) })); P.K.D.box(1.52, 0.4, 0.034, '#1f4c9c', { pos: P.p(0, 0.43, 0) });
      const D = P.K.D; for (const s of [1, -1]) {
        const z = s * 0.02; disc(P.K.Lm, P, '#fff0b4', 0.29, 0, y0, z * 1.02, 0.01, true); disc(P.K.Lm, P, '#ffd45a', 0.235, 0, y0, z * 1.25, 0.01, true); disc(P.K.Lm, P, '#ff6a3c', 0.185, 0, y0, z * 1.5, 0.01, true);
        for (let i = 0; i < 9; i++) { const a = -1.35 + i * 0.3375, r = 0.36 + (i % 2) * 0.05; D.box(0.012, 0.09 + (i % 2) * 0.04, 0.008, '#fff3cc', { pos: P.p(Math.sin(a) * r, y0 + Math.cos(a) * r, z), rot: [0, 0, -a] }); }
        // 구름과 물결
        for (const [x, y, k, c] of [[-0.5, 1.1, 1, '#fff2ea'], [0.52, 1.2, 0.8, '#fff2ea'], [0.42, 0.88, 0.62, '#ffe2d2'], [-0.38, 0.84, 0.5, '#ffe2d2']]) for (const [dx, dy, r] of [[-0.1, 0, 0.045], [-0.03, 0.03, 0.06], [0.06, 0.015, 0.052], [0.125, -0.005, 0.034]]) D.orb(r * k, c, { pos: P.p(x + dx * k, y + dy * k, z), scale: [1.25, 0.8, 0.22] }, 9, 6);
        for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) { const x = (i - 4) * 0.178 + (r % 2 ? 0.089 : 0); if (Math.abs(x) > 0.71) continue; for (const [q, c] of [[0.083, '#dff2ff'], [0.068, ['#5aa8e4', '#4090d6', '#3478c4', '#2a62ae'][r]], [0.036, '#a8d8f8']]) D.add(new THREE.CylinderGeometry(q, q, 0.006, 14, 1, false, PI / 2, PI), c, { pos: P.p(x, 0.5 - r * 0.083, z * (1.05 + r * 0.16) + s * (q < 0.05 ? 0.004 : q < 0.08 ? 0.002 : 0)), rot: [PI / 2, 0, 0] }); }
        for (let i = 0; i < 5; i++) D.box(0.2 - i * 0.034, 0.009, 0.006, '#ffd27a', { pos: P.p((i % 2 ? 0.02 : -0.02), 0.605 - i * 0.024, z * 1.3) });
        // 멀리 나는 갈매기 둘
        for (const [x, y, k] of [[-0.2, 1.2, 1], [-0.08, 1.14, 0.7]]) for (const q of [1, -1]) D.tube(P.p(x, y, z), P.p(x + q * 0.055 * k, y + 0.022 * k, z), 0.007, 0.003, 4, '#4a3a5a');
      }
    },
    // 윷판 상: 낮은 상 위에 스물아홉 밭, 말 넷, 윷가락
    yutsang(P) {
      const w = '#8a4a2c', wl = '#b87444'; lat(P, w, [[0.001, 0], [0.5, 0], [0.54, 0.02], [0.54, 0.07], [0.5, 0.055], [0.001, 0.055]], 0, 0.29, 0, 8, { color2: wl }); P.det('#e9cf9a', 0.82, 0.012, 0.66, 0, 0.35, 0);
      for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4, [x, z] = at(0.4, a); P.B.sweep([[1, 0.3, 0.05], [1.12, 0.2, 0.045], [1.02, 0.08, 0.035], [1.14, 0, 0.045]].map(([k, y, r]) => ({ p: P.p(x * k, y, z * k), r, col: wl })), { seg: 8, capEnd: 'round', capStart: 'flat' }); }
      const dot = (x, z, big) => { P.K.D.cyl(big ? 0.036 : 0.024, big ? 0.036 : 0.024, 0.006, 14, big ? '#b8342c' : '#4a3226', { pos: P.p(x, 0.359, z) }); if (big) P.K.D.cyl(0.02, 0.02, 0.007, 12, '#ffe0a0', { pos: P.p(x, 0.36, z) }); };
      const X = 0.35, Z = 0.27; for (let i = 0; i < 20; i++) { const s = i / 5 | 0, t = (i % 5) / 5 * 2 - 1, [x, z] = [[1, -t], [-t, -1], [-1, t], [t, 1]][s]; dot(x * X, z * Z, i % 5 === 0); }
      for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) for (const k of [0.34, 0.67]) dot(a * X * k, b * Z * k); dot(0, 0, true);
      for (const [x, z, c] of [[X, -Z * 0.2, '#e8503c'], [X * 0.67, -Z * 0.67, '#e8503c'], [-X, -Z * 0.6, '#3f78d0'], [-X * 0.34, Z * 0.34, '#3f78d0']]) { P.B.cone(0.034, 0.075, 12, c, { pos: P.p(x, 0.397, z) }); P.orb(c, 0.02, x, 0.436, z, null, 9, 7); }
      for (const [x, z, a, f] of [[0.02, 0.14, 0.3, 0], [0.08, 0.05, -0.5, 1], [-0.05, 0.02, 1.2, 1], [0.13, 0.17, 0.95, 0]]) { P.B.add(new THREE.CylinderGeometry(0.021, 0.021, 0.21, 10, 1, false, 0, PI), f ? '#fff0cc' : '#9a5a34', { pos: P.p(x, f ? 0.375 : 0.362, z), rot: [PI / 2, 0, a], scale: [1, 1, 1] }); if (!f) for (const k of [-0.05, 0, 0.05]) P.K.D.box(0.022, 0.006, 0.007, '#3a2018', { pos: P.p(x + Math.sin(a) * k, 0.384, z + Math.cos(a) * k), rot: [0, a, 0] }); }
    },
    // 달등: 구름 받침 위에 뜬 보름달
    daldeung(P) {
      lat(P, '#3c3a6a', [[0.001, 0], [0.32, 0], [0.34, 0.04], [0.24, 0.08], [0.07, 0.13], [0.05, 0.3], [0.001, 0.3]], 0, 0, 0, 18, { color2: '#6a68a8' }); for (let i = 0; i < 9; i++) { const [x, z] = at(0.25 + (i % 2) * 0.03, i / 9 * TAU); P.orb(i % 3 ? '#eef2ff' : '#d4dcf8', 0.1 - (i % 3) * 0.014, x, 0.1, z, [1.2, 0.72, 1], 11, 8); }
      T(P, new THREE.TorusGeometry(0.4, 0.024, 9, 40, PI * 1.36), '#e8b84a', 0, 0.72, -0.02, [0, 0, -PI * 0.68 - PI * 0.5]); P.K.Lm.orb(0.32, '#ffe9a6', { pos: P.p(0, 0.72, 0), color2: '#fffbe2' }, 24, 18);
      for (const [a, b, r] of [[0.35, 0.3, 0.07], [-0.5, -0.1, 0.05], [0.1, -0.45, 0.055], [2.4, 0.2, 0.07], [3.4, -0.3, 0.05], [-1.7, 0.25, 0.06], [1.6, -0.2, 0.045]]) { const q = Math.cos(b), x = Math.sin(a) * q, y = Math.sin(b), z = Math.cos(a) * q; P.K.Lm.add(new THREE.SphereGeometry(r, 12, 6), '#f7cf6a', { pos: P.p(x * 0.306, 0.72 + y * 0.306, z * 0.306), rot: [0, a, 0], scale: [1, 1, 0.34] }); }
      for (const [x, y, z, k] of [[-0.3, 0.6, 0.18, 1], [0.32, 0.84, 0.1, 0.76]]) for (const [dx, dy, r] of [[-0.08, 0, 0.045], [-0.01, 0.025, 0.062], [0.075, 0.004, 0.046]]) P.orb('#f4f6ff', r * k, x + dx * k, y + dy * k, z, [1.2, 0.78, 0.7], 10, 7);
      // 달 위에 엎드린 토끼
      P.orb('#ffffff', 0.075, 0.03, 1.075, 0, [1.35, 0.85, 1], 12, 9).orb('#ffffff', 0.056, -0.075, 1.115, 0.01, null, 12, 9).orb('#ffffff', 0.026, 0.13, 1.1, 0, null, 8, 6); for (const s of [1, -1]) { P.B.sweep([[-0.07, 1.16, 0.014], [-0.045, 1.22, 0.02], [-0.005, 1.265, 0.017], [0.02, 1.28, 0.006]].map(([x, y, r], i) => ({ p: P.p(x, y, 0.01 + s * (0.02 + i * 0.006)), r, col: '#ffffff' })), { seg: 7, capEnd: 'round', capStart: 'round' }); P.K.D.orb(0.0095, '#2a1c28', { pos: P.p(-0.112, 1.125, 0.01 + s * 0.031) }, 7, 5); P.K.D.orb(0.012, '#ffb0c4', { pos: P.p(-0.108, 1.102, 0.01 + s * 0.036), scale: [0.6, 0.7, 1] }, 7, 5); }
    },
    // 창포 항아리
    changpo(P) {
      lat(P, '#e6f0ee', [[0.001, 0], [0.18, 0], [0.24, 0.1], [0.3, 0.26], [0.27, 0.42], [0.17, 0.52], [0.19, 0.57], [0.15, 0.565], [0.13, 0.5], [0.001, 0.48]], 0, 0, 0, 22, { color2: '#f8fcfa' }); const D = P.K.D;
      for (const [y, r, c] of [[0.1, 0.243, '#3f6fb8'], [0.415, 0.276, '#3f6fb8'], [0.12, 0.255, '#8ab4e0']]) D.add(new THREE.TorusGeometry(r, 0.006, 5, 30), c, { pos: P.p(0, y, 0), rot: [PI / 2, 0, 0] });
      for (let i = 0; i < 4; i++) { const a = i * PI / 2 + 0.4; for (let k = 0; k < 5; k++) { const t = -0.7 + k * 0.35, [x, z] = at(0.301, a + t * 0.34); D.tube(P.p(x, 0.19, z), P.p(x * 0.985, 0.34 - Math.abs(t) * 0.09, z * 0.985), 0.007, 0.003, 4, '#4a7cc4'); } const [x, z] = at(0.3, a); D.orb(0.026, '#5a86d0', { pos: P.p(x, 0.35, z), scale: [1, 1, 1] }, 8, 6); }
      for (let i = 0; i < 22; i++) { const a = i * 2.4, r = 0.03 + (i % 5) * 0.018, [x, z] = at(r, a), h = 0.62 + ((i * 7) % 9) * 0.045; blade(D, P.p(x, 0.48, z), [Math.sin(a) * (0.1 + r), 1, Math.cos(a) * (0.1 + r)], h, 0.028, i % 3 ? '#4f9a4a' : '#3f8444', '#a4d884', 0.12 + (i % 4) * 0.08); }
      for (const [a, r, h, c] of [[0.3, 0.1, 1.12, '#7a52d8'], [1.6, 0.13, 0.98, '#8a62e4'], [2.9, 0.09, 1.2, '#6a46c8'], [4.1, 0.15, 1.02, '#9a72ee'], [5.2, 0.12, 1.1, '#7a52d8'], [0.95, 0.2, 0.84, '#a884f4']]) {
        const [x, z] = at(r, a), [bx, bz] = at(r * 0.35, a); P.B.tube(P.p(bx, 0.48, bz), P.p(x, h - 0.03, z), 0.011, 0.009, 6, '#5c9c4c'); P.K.D.orb(0.016, '#ffe48a', { pos: P.p(x, h, z) }, 7, 5);
        for (let i = 0; i < 3; i++) { const q = a + i * TAU / 3, s = Math.sin(q), k = Math.cos(q), s2 = Math.sin(q + PI / 3), k2 = Math.cos(q + PI / 3); P.B.sweep([[0.01, 0, 0.01], [0.05, 0.028, 0.032], [0.09, 0.008, 0.044], [0.112, -0.045, 0.03], [0.108, -0.08, 0.008]].map(([d, y, w], j) => ({ p: P.p(x + s * d, h + y, z + k * d), rx: w, rz: 0.006, col: j === 0 ? '#ffe48a' : j === 1 ? '#d8c0ff' : c })), { seg: 6, capEnd: 'round', capStart: 'round', ref: [0, 1, 0] }); P.B.sweep([[0.008, 0, 0.01], [0.036, 0.05, 0.028], [0.03, 0.1, 0.022], [0.012, 0.125, 0.006]].map(([d, y, w]) => ({ p: P.p(x + s2 * d, h + y, z + k2 * d), rx: w, rz: 0.006, col: '#b898ff' })), { seg: 6, capEnd: 'round', capStart: 'round', ref: [s2, 0, k2] }); }
      }
    },
    // 송편 소반: 솔잎 깐 접시에 산처럼 쌓은 송편, 햅쌀 술과 감
    songsoban(P) {
      const w = '#7a3426', wl = '#a4543a'; lat(P, w, [[0.001, 0], [0.38, 0], [0.43, 0.07], [0.4, 0.07], [0.36, 0.03], [0.001, 0.03]], 0, 0.27, 0, 12, { color2: wl }); for (let i = 0; i < 4; i++) { const [x, z] = at(0.27, i * PI / 2 + PI / 4); P.B.sweep([[1, 0.29, 0.034], [1.2, 0.19, 0.036], [1.06, 0.08, 0.026], [1.26, 0, 0.034]].map(([k, y, r]) => ({ p: P.p(x * k, y, z * k), r, col: w })), { seg: 8, capEnd: 'round', capStart: 'flat' }); }
      lat(P, '#f2f6f4', [[0.001, 0], [0.1, 0], [0.11, 0.03], [0.22, 0.055], [0.23, 0.075], [0.2, 0.07], [0.001, 0.045]], -0.05, 0.3, -0.05, 24, { color2: '#ffffff' }); for (let i = 0; i < 26; i++) { const [x, z] = at(0.13 + (i % 3) * 0.022, i * 2.4); P.K.D.box(0.004, 0.004, 0.11, i % 2 ? '#3f7a3c' : '#5a9a4a', { pos: P.p(-0.05 + x, 0.367 + (i % 4) * 0.003, -0.05 + z), rot: [0, i * 1.7, 0] }); }
      const col = ['#fffaf0', '#b8d890', '#f6b8c4', '#fffaf0', '#e8c890', '#b8d890', '#fffaf0', '#f6b8c4']; let n = 0; for (const [r, y, m, o] of [[0.13, 0.405, 7, 0], [0.066, 0.468, 4, 0.5], [0, 0.528, 1, 0.3]]) for (let i = 0; i < m; i++) { const a = o + i / m * TAU, [x, z] = at(r, a); cake(P, col[(n++ * 3) % 8], -0.05 + x, y, -0.05 + z, a + PI / 2 + (i % 2) * 0.3, 0.86); }
      for (const [x, z, r] of [[0.24, 0.12, 0.062], [0.17, 0.22, 0.056]]) { P.orb('#ff8f35', r, x, 0.3 + r * 0.8, z, [1, 0.86, 1], 14, 10); for (let i = 0; i < 4; i++) { const [dx, dz] = at(r * 0.42, i * PI / 2); P.K.D.orb(r * 0.3, '#6f9a3c', { pos: P.p(x + dx, 0.3 + r * 1.58, z + dz), scale: [1, 0.24, 1] }, 7, 4); } P.cyl('#6a4a2a', 0.006, 0.008, 0.03, 5, x, 0.3 + r * 1.74, z); }
      lat(P, '#bfe0d2', [[0.001, 0], [0.05, 0], [0.075, 0.05], [0.062, 0.1], [0.024, 0.14], [0.022, 0.19], [0.036, 0.205], [0.018, 0.2], [0.001, 0.19]], 0.24, 0.3, -0.13, 16, { color2: '#e6f6ee' }); lat(P, '#bfe0d2', [[0.001, 0], [0.022, 0], [0.042, 0.035], [0.036, 0.034], [0.001, 0.014]], -0.24, 0.3, 0.2, 12);
    },
  };
}

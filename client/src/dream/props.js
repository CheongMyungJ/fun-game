// 꿈속 이불 둘레에 떠 있는 집채만 한 살림들. 좌표는 이불 가운데가 원점이고 이불 바닥이 y = 0, 사람은 +Z 쪽에서 -Z 를 보고 선다.
//   common: 어느 꿈에나 있는 베개·바늘·실패·골무.  SET: 그 주의 우두머리에 맞춘 큰 볼거리(-Z 쪽)
//   함수마다 (B, G, C, R): B 빛을 받는 덩이, G 스스로 빛나는 덩이, C 이불 조각의 빛깔, R 난수
import * as THREE from 'three';
import { star, crescent } from '../models/weaponkit.js';

const PI = Math.PI, TAU = PI * 2, WOOL = '#f6ecda', GOLD = '#f0c65a', INK = '#3a2a58';
const arc = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1), i));
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// 베개: 솜이 도톰하고 양 끝에 수놓은 베갯모가 달렸다. m: 놓는 자리(Matrix4)
function pillow(B, C, m, L = 11, r = 3) {
  const on = (o = {}) => { const q = new THREE.Matrix4().compose(V(...(o.pos || [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.rot || [0, 0, 0]))), V(...(Array.isArray(o.scale) ? o.scale : [o.scale || 1, o.scale || 1, o.scale || 1]))); return { matrix: q.premultiply(m) }; };
  const P = (g, col, o) => { g.applyMatrix4(on(o).matrix); B.add(g, col); };
  const lathe = (pts, seg) => new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), seg);
  P(lathe([[r * 0.9, -L / 2], [r * 1.02, -L * 0.42], [r * 1.12, -L * 0.2], [r * 1.14, 0], [r * 1.12, L * 0.2], [r * 1.02, L * 0.42], [r * 0.9, L / 2]], 26), WOOL, { rot: [0, 0, PI / 2], scale: [0.78, 1, 1.06] });
  for (const s of [1, -1]) {
    P(lathe([[r * 0.93, L * 0.4], [r * 1.045, L * 0.4], [r * 0.99, L * 0.47], [r * 0.93, L * 0.47]], 26), C[0], { rot: [0, 0, s * PI / 2], scale: [0.79, 1, 1.07] });
    P(new THREE.CylinderGeometry(r * 0.92, r * 0.92, 0.36, 26), INK, { pos: [s * L * 0.5, 0, 0], rot: [0, 0, PI / 2], scale: [0.79, 1, 1.07] });
    P(new THREE.CylinderGeometry(r * 0.82, r * 0.82, 0.36, 26), C[1], { pos: [s * (L * 0.5 + 0.08), 0, 0], rot: [0, 0, PI / 2], scale: [0.79, 1, 1.07] });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; P(new THREE.SphereGeometry(r * 0.2, 8, 6), i % 2 ? C[0] : '#ffffff', { pos: [s * (L * 0.5 + 0.24), Math.cos(a) * r * 0.36, Math.sin(a) * r * 0.48], scale: [0.4, 1, 1.1] }); }
    P(new THREE.SphereGeometry(r * 0.2, 10, 7), GOLD, { pos: [s * (L * 0.5 + 0.3), 0, 0], scale: [0.6, 1, 1] });
  }
}
const at = (x, y, z, rx, ry, rz) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1));
const thread = (B, pts, r, col) => { const cv = new THREE.CatmullRomCurve3(pts.map((p) => V(...p))); B.sweep(cv.getPoints(pts.length * 7).map((p) => ({ p: [p.x, p.y, p.z], r, col })), { seg: 6, capStart: 'round', capEnd: 'round' }); };

export function common(B, G, C) {
  pillow(B, C, at(27.5, -0.6, 7, 0.06, 1.25, 0.16)); pillow(B, [C[2], C[3], C[0], C[1], C[4]], at(30, 3.6, 5.5, -0.12, 1.45, -0.1), 9.4, 2.6); pillow(B, [C[3], C[0], C[1], C[2], C[4]], at(-29, -1.2, 13, 0, -0.9, -0.08), 10.5, 2.9);
  // 바늘: 이불 가장자리를 꿰고 비스듬히 솟았다. 바늘귀에 꿴 실이 허공에 늘어진다
  const n0 = V(-15.5, -3.6, -16.5), n1 = V(-25.5, 17, -24.5), d = n1.clone().sub(n0);
  B.sweep(arc(7, (t) => { const p = n0.clone().addScaledVector(d, t); return { p: [p.x, p.y, p.z], r: [0.03, 0.24, 0.32, 0.34, 0.34, 0.36, 0.3][Math.round(t * 6)], col: t > 0.75 ? '#eef2ff' : '#b9c2dc' }; }), { seg: 10, capStart: 'flat', capEnd: 'round' });
  { const e = n0.clone().addScaledVector(d, 0.93), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()); const g = new THREE.TorusGeometry(0.46, 0.16, 6, 16); g.scale(0.7, 1.7, 1); g.applyQuaternion(q); g.translate(e.x, e.y, e.z); B.add(g, '#dfe6f6'); }
  thread(B, [[-24.8, 15.7, -23.9], [-22.6, 13.2, -22.4], [-24.6, 8, -23], [-28.5, 5.2, -21], [-29.5, 7.8, -16], [-27, 4, -11.5], [-30.5, -0.5, -8.5], [-28.5, -5, -4]], 0.13, C[0]);
  for (let i = 0; i < 4; i++) { const a = -2.36 + (i - 1.5) * 0.1; thread(B, [[Math.sin(a) * 18.1, 0.02, Math.cos(a) * 18.1], [Math.sin(a) * 18.7, 0.18, Math.cos(a) * 18.7], [Math.sin(a) * 19.5, 0.02, Math.cos(a) * 19.5]], 0.1, C[0]); }
  // 실패와 골무
  { const m = at(23.5, -2.4, -16.5, 0.3, -0.7, 0.34), p = (g, col, x, y, z, s = [1, 1, 1], r = [0, 0, 0]) => { g.scale(...s); g.applyMatrix4(at(x, y, z, ...r)); g.applyMatrix4(m); B.add(g, col); };
    for (const y of [-3, 3]) { p(new THREE.CylinderGeometry(2.6, 2.6, 0.8, 22), '#a8623c', 0, y, 0); p(new THREE.CylinderGeometry(2.05, 2.05, 0.9, 22), '#d99a5a', 0, y, 0); }
    p(new THREE.CylinderGeometry(1.2, 1.2, 6.4, 14), '#8a4c30', 0, 0, 0); for (let i = 0; i < 9; i++) p(new THREE.TorusGeometry(1.72 + Math.sin((i / 8) * PI) * 0.3, 0.34, 6, 22), i % 3 === 1 ? C[1] : C[0], 0, -2.3 + i * 0.575, 0, [1, 1, 1], [PI / 2 + (i % 2 ? 0.05 : -0.05), 0, 0]); }
  B.lathe([[2.1, 0], [2.2, 0.5], [2.02, 2.4], [1.6, 3.5], [0.8, 4.1], [0, 4.25]], 20, C[3], { pos: [17.5, -3.6, 22], rot: [-0.2, 0, 0.3] }); B.lathe([[2.24, 0.1], [2.3, 0.3], [2.24, 0.8]], 20, GOLD, { pos: [17.5, -3.6, 22], rot: [-0.2, 0, 0.3] });
  void G;
}

export const SET = {
  // 산만 한 방망이와 쏟아진 엽전
  dokkaebi_boss(B, G, C, R) {
    const a = V(9, -9, -37), b = V(-4, 24, -42), d = b.clone().sub(a);
    B.sweep(arc(8, (t) => { const p = a.clone().addScaledVector(d, t); return { p: [p.x, p.y, p.z], r: 2 + t * 4.4 - (t > 0.9 ? 1.6 : 0), col: t < 0.2 ? '#6a3a2a' : '#9a5a34' }; }), { seg: 14, capStart: 'round', capEnd: 'round' });
    const u = d.clone().normalize(), s = V(1, 0, 0).cross(u).normalize(), w = u.clone().cross(s); for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) { const t = 0.42 + j * 0.155, q = (i / 6) * TAU + j * 0.5, r = 2 + t * 4.4, n = s.clone().multiplyScalar(Math.cos(q)).addScaledVector(w, Math.sin(q)), p = a.clone().addScaledVector(d, t).addScaledVector(n, r * 0.96); const g = new THREE.ConeGeometry(0.95, 2.2, 8); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), n)); g.translate(p.x, p.y, p.z); B.add(g, GOLD); }
    for (let i = 0; i < 16; i++) { const x = -22 + R() * 44, z = -29 - R() * 12, y = -5 + R() * 6 - Math.abs(x) * 0.08, g = new THREE.TorusGeometry(1.5, 0.62, 6, 18); g.scale(1, 1, 0.5); g.rotateX(R() * 3); g.rotateY(R() * 3); g.translate(x, y, z); B.add(g, i % 3 ? GOLD : '#d99a3a'); }
  },
  // 이불 너머에서 부챗살처럼 피어오르는 아홉 꼬리. 꼬리마다 끝에 여우불
  gumiho(B, G, C) {
    for (let i = 0; i < 9; i++) { const k = (i - 4) / 4, a = k * 0.98, H = 27 - Math.abs(k) * 7; const pts = arc(12, (t) => { const bend = Math.sin(t * PI * 0.9) * k * 3.2, l = t * H; return [Math.sin(a) * l + bend + Math.sin(t * 5 + i) * 0.7, -9 + Math.cos(a) * l, -41 - Math.cos(i * 2.1) * 2.5 + t * 3]; });
      B.sweep(pts.map((p, j) => { const t = j / 11; return { p, r: 0.6 + Math.pow(Math.sin(PI * Math.min(1, 0.08 + t * 0.86)), 0.8) * 2.5, col: t > 0.72 ? '#ff7aa0' : t > 0.6 ? '#ffc4d4' : '#fff4f2' }; }), { seg: 12, capStart: 'flat', capEnd: 'round', capLen: 3 }); const e = pts[11]; G.orb(0.95, '#ffd0f0', { pos: [e[0] * 1.06, e[1] + 4, e[2]] }, 12, 8); G.orb(1.5, '#ff5aa8', { pos: [e[0] * 1.06, e[1] + 4, e[2] - 0.6], scale: [1, 1.25, 0.4] }, 12, 8); }
  },
  // 등을 돌리고 누운 어미의 산만 한 등과, 그 품에 놓인 솥과 호미
  bulgasari(B, G, C) {
    B.orb(15, '#69749c', { pos: [2, -7, -44], scale: [1.5, 1.05, 0.72] }, 30, 20); B.orb(8.5, '#7480aa', { pos: [-21, -4, -41], scale: [1.08, 1, 0.9] }, 24, 16); B.orb(5.2, '#5a648c', { pos: [-24.5, 2.5, -38.5], scale: [0.9, 1.1, 0.36], rot: [0, 0.3, 0.4] }, 18, 12); B.orb(3.6, '#d98ca6', { pos: [-24.6, 2.4, -37.4], scale: [0.9, 1.1, 0.3], rot: [0, 0.3, 0.4] }, 16, 10);
    B.sweep(arc(9, (t) => ({ p: [-27 - Math.sin(t * 2.6) * 5.5, -7 - t * 3 + Math.sin(t * PI) * 2, -38 + t * 10], r: 3 - t * 1.5, col: '#7480aa' })), { seg: 12, capStart: 'round', capEnd: 'round' });
    for (let i = 0; i < 17; i++) { const t = i / 16, a = -0.92 + t * 1.9, x = 2 + Math.sin(a) * 21.5, y = -7 + Math.cos(a) * 15.4; for (const z of [-1, 1]) B.cone(1.15, 5.4, 6, z > 0 ? '#c4ccec' : '#99a4d0', { pos: [x + z * 0.7, y + 1, -44 + z * 2.4], rot: [z * 0.24, 0, -a * 0.9] }); }
    for (const s of [0, 1]) B.sweep(arc(7, (t) => ({ p: [-22 + s * 4.6 + Math.cos(t * 2.7 + 0.24) * -1.5, -5.6 - Math.sin(t * PI) * 0.9, -33.2 + s * 0.4], r: 0.17, col: INK })), { seg: 5 });
    B.lathe([[0, -3], [2.6, -2.6], [4, -0.6], [4.2, 1.3], [3.7, 2], [3.9, 2.3], [3.4, 2.4], [3.3, 1.6], [0, 1.4]], 22, '#3f4660', { pos: [20, -1.5, -25], rot: [0.34, 0, -0.3] }); B.add(new THREE.TorusGeometry(4.3, 0.42, 6, 24), '#5a6482', { pos: [20.1, -1.2, -25], rot: [PI / 2 + 0.34, 0.3, 0] }); void C; void G;
  },
  // 꺼진 초와 켜진 초, 그리고 어둠 속의 눈
  heukho(B, G, C, R) {
    for (const [x, z, h, on] of [[-17, -31, 13, 1], [-10, -36, 18, 0], [-3, -33, 10, 1], [5, -38, 21, 1], [12, -33, 12, 0], [19, -31, 16, 1], [26, -24, 9, 0], [-25, -25, 8, 1]]) {
      B.cyl(1.9, 2.3, h, 16, '#efe0ec', { pos: [x, -8 + h / 2, z] }); B.cyl(2.7, 3.1, 1, 16, GOLD, { pos: [x, -8, z] }); for (let i = 0; i < 5; i++) { const a = R() * TAU, l = 1.4 + R() * 3; B.capsule(0.42, l, '#fff6f2', { pos: [x + Math.sin(a) * 1.85, -8 + h - l / 2, z + Math.cos(a) * 1.85] }, 7, 3); } B.cyl(0.13, 0.13, 1.4, 6, INK, { pos: [x, -7.5 + h, z] });
      if (on) { G.orb(0.95, '#ffcf5a', { pos: [x, -5.3 + h, z], scale: [1, 2, 1] }, 12, 10); G.orb(0.52, '#fffbe0', { pos: [x, -5.8 + h, z + 0.6], scale: [1, 1.6, 0.8] }, 10, 8); } else for (const [q, y] of [[0, 1.6], [0.5, 2.8], [-0.2, 4]]) B.orb(0.42, '#8c86b4', { pos: [x + q, -7 + h + y, z] }, 8, 6);
    }
    for (const [x, y, z, s] of [[-14, 10, -46, 1.5], [9, 15, -50, 2.2], [24, 7, -42, 1.2], [-30, 5, -34, 1.1], [-2, 5, -48, 1]]) for (const q of [-1, 1]) { G.orb(s * 0.62, '#ffcf4a', { pos: [x + q * s * 1.15, y, z], scale: [1.25, 0.62, 0.3], rot: [0, 0, q * 0.32] }, 14, 9); B.orb(s * 0.5, '#0a0818', { pos: [x + q * s * 1.15, y, z + s * 0.2], scale: [0.24, 0.9, 0.2] }, 8, 7); } void C;
  },
  // 구름 사이로 넘실거리는 긴 몸
  gangcheori(B, G, C) {
    const at2 = (t) => [-36 + t * 74, 4 + Math.sin(t * 9.4) * 9 + Math.sin(t * PI) * 3, -42 + Math.sin(t * 6.1) * 5], N = 54;
    B.sweep(arc(N, (t, i) => ({ p: at2(t), r: 0.7 + Math.pow(Math.sin(PI * (0.03 + t * 0.94)), 0.6) * 2.7, col: i % 3 ? '#2f8a7c' : '#53b39c' })), { seg: 12, capStart: 'round', capEnd: 'round', colorFn: (a) => (Math.cos(a) > 0.5 ? '#f4d79a' : null) });
    for (let i = 2; i < N - 2; i++) { const p = at2(i / (N - 1)), q = at2((i + 1) / (N - 1)), an = Math.atan2(q[1] - p[1], q[0] - p[0]), r = 0.7 + Math.pow(Math.sin(PI * (0.03 + (i / (N - 1)) * 0.94)), 0.6) * 2.7; B.cone(0.7, 2.6, 5, i % 2 ? '#ff8a3a' : '#ffc24a', { pos: [p[0] - Math.sin(an) * (r + 0.7), p[1] + Math.cos(an) * (r + 0.7), p[2]], rot: [0, 0, an] }); }
    // 거꾸로 오르는 물방울
    for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 24 + (i % 5) * 4.4, y = -4 + ((i * 7) % 24); G.orb(0.42 + (i % 3) * 0.16, '#9fe6ff', { pos: [Math.sin(a) * r, y, Math.cos(a) * r] }, 9, 7); G.cone(0.3 + (i % 3) * 0.1, 1.4, 8, '#9fe6ff', { pos: [Math.sin(a) * r, y - 0.8, Math.cos(a) * r], rot: [PI, 0, 0] }); } void C;
  },
  // 허공에 선 세 짝 문. 가운데 문은 이미 열려 있다
  jangsan(B, G, C) {
    const door = (x, z, ry, open, k) => {
      const m = at(x, -7, z, 0, ry, 0), P = (g, col, X = B) => { g.applyMatrix4(m); X.add(g, col); }, bx = (w, h, d, col, px, py, pz, r = 0, X = B) => { const g = new THREE.BoxGeometry(w, h, d); if (r) { g.translate(w / 2, 0, 0); g.rotateY(r); g.translate(-w / 2, 0, 0); } g.translate(px, py, pz); P(g, col, X); };
      const H = 20 * k, W = 6 * k; for (const s of [-1, 1]) bx(1.1, H + 1.4, 1.4, '#7a4630', s * (W + 0.5), H / 2, 0); bx(W * 2 + 4, 1.3, 1.7, '#8c5236', 0, H + 0.6, 0); bx(W * 2 + 3, 1, 1.7, '#6a3a2a', 0, -0.4, 0);
      if (open) { bx(W * 2, H, 0.2, '#fff2c4', 0, H / 2, -0.8, 0, G); const g = new THREE.CapsuleGeometry(1.5, 6.4, 4, 12); g.translate(0.4, 4.7, -0.5); P(g, '#2a2038'); const q = new THREE.SphereGeometry(1.6, 12, 9); q.translate(0.4, 10.4, -0.5); P(q, '#2a2038'); }
      for (const s of [-1, 1]) { const pivot = new THREE.Matrix4().makeRotationY(open ? s * 1.15 : 0), put = (g, col, X = B) => { g.applyMatrix4(pivot); g.translate(s * W, 0, 0.4); P(g, col, X); }, pl = (w, h, d, col, px, py, X) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(-s * (W / 2) + px, py, d > 0.2 ? 0 : 0.02); put(g, col, X); };
        pl(W - 0.2, H - 0.2, 0.12, '#fbf3e0', 0, H / 2); for (const px of [-W / 2 + 0.35, W / 2 - 0.35]) pl(0.62, H - 0.1, 0.5, '#8c5236', px, H / 2); for (const py of [0.4, H * 0.3, H - 0.4]) pl(W - 0.2, 0.62, 0.5, '#8c5236', 0, py); pl(W - 1, H * 0.27, 0.36, C[2], 0, H * 0.15); for (let i = 1; i < 5; i++) pl(0.2, H * 0.68, 0.36, '#a8683f', -W / 2 + (i * W) / 5, H * 0.64); for (let i = 1; i < 7; i++) pl(W - 0.6, 0.2, 0.36, '#a8683f', 0, H * 0.3 + (i * H * 0.68) / 7); }
    };
    door(0, -40, 0, true, 1); door(-21, -33, 0.55, false, 0.72); door(22, -33, -0.6, false, 0.72);
  },
  // 얼어붙은 밥그릇에 꽂힌 숟가락, 하늘에서 내려온 고드름
  frostgiant(B, G, C) {
    B.lathe([[0, -7], [4.4, -7], [4.8, -6], [4.4, -5.4], [8, -2.6], [10.6, 1.6], [11.4, 5], [10.7, 5], [9.8, 2.6], [0, 2.4]], 32, '#5f86c0', { pos: [3, 0, -39] }); B.lathe([[11, 3.4], [11.5, 4.9], [11.3, 5.2], [10.6, 5]], 32, '#f6fbff', { pos: [3, 0, -39] });
    B.orb(10.3, '#f4fbff', { pos: [3, 4, -39], scale: [1, 0.62, 1] }, 26, 16); for (let i = 0; i < 40; i++) { const a = i * 2.4, v = Math.sqrt(i / 40), r = v * 9.6; B.capsule(0.42, 0.9, '#ffffff', { pos: [3 + Math.sin(a) * r, 4 + Math.sqrt(Math.max(0, 1 - v * v)) * 6.3, -39 + Math.cos(a) * r], rot: [a, a * 1.7, 0] }, 7, 3); }
    { const a = V(5, 6, -37), b = V(19, 27, -34), d = b.clone().sub(a); B.sweep(arc(6, (t) => { const p = a.clone().addScaledVector(d, t); return { p: [p.x, p.y + Math.sin(t * PI) * -1, p.z], rx: 0.55 + t * 0.5, rz: 0.3, col: '#d8b04a' }; }), { seg: 10, capStart: 'round', capEnd: 'round' }); }
    for (let i = 0; i < 15; i++) { const x = -34 + i * 4.9, h = 7 + ((i * 5) % 7) * 1.9; B.cone(1.5, h, 7, '#bfeaff', { pos: [x, 33 - h / 2, -46 + (i % 3) * 3], rot: [PI, i, 0], color2: '#f4fcff' }); }
    for (let i = 0; i < 9; i++) { const a = -0.9 + i * 0.23, h = 3 + (i % 4) * 1.4; B.cone(0.9, h, 6, '#8fd4f8', { pos: [3 + Math.sin(a * 2.2) * 12.5, -4 + h / 2, -39 + Math.cos(a * 2.2) * 9], rot: [Math.cos(a) * 0.3, 0, -Math.sin(a * 2.2) * 0.4], color2: '#ecfaff' }); } void C; void G;
  },
  // 눈을 인 매화 한 그루. 한 가지에만 꽃이 피었다
  dongjang(B, G, C, R) {
    const limb = (pts, r0, r1) => { const cv = new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), l = cv.getPoints(14); B.sweep(l.map((p, i) => ({ p: [p.x, p.y, p.z], r: r0 + (r1 - r0) * (i / 14), col: '#4c4668' })), { seg: 9, capStart: 'flat', capEnd: 'round' }); for (let i = 2; i < 14; i++) if (i % 2) B.orb((r0 + (r1 - r0) * (i / 14)) * 1.25, '#f4f8ff', { pos: [l[i].x, l[i].y + (r0 + (r1 - r0) * (i / 14)) * 0.72, l[i].z], scale: [1.5, 0.42, 1] }, 9, 6); return l; };
    limb([[-20, -12, -40], [-16, -2, -40], [-12, 7, -39], [-3, 14, -38], [6, 20, -38], [16, 22, -37]], 2.7, 0.6); limb([[-14, 3, -40], [-22, 11, -39], [-27, 19, -38], [-34, 23, -37]], 1.5, 0.35); limb([[-4, 13.6, -38], [-6, 21, -38], [-1, 28, -38]], 1, 0.25); limb([[6, 20, -38], [12, 26, -37], [13, 32, -37]], 0.7, 0.2);
    const l = limb([[-10, 8.6, -39], [1, 8, -36], [11, 11, -34], [20, 9, -31], [25, 12, -29]], 1, 0.22);
    for (let i = 3; i < 15; i++) { const p = l[i], q = i % 2 ? 1 : -1; for (let j = 0; j < 5; j++) { const a = (j / 5) * TAU + i; B.orb(0.62, j % 2 ? '#ff9ab8' : '#ffb8cc', { pos: [p.x + Math.cos(a) * 0.72, p.y + q * 0.9 + Math.sin(a) * 0.72, p.z + 0.6], scale: [1, 1, 0.42] }, 8, 6); } G.orb(0.28, '#ffe08a', { pos: [p.x, p.y + q * 0.9, p.z + 0.95] }, 7, 5); }
    for (let i = 0; i < 10; i++) B.orb(2.2 + R() * 2.4, '#eef3ff', { pos: [-26 + i * 5.6, -9 + R() * 2, -34 - R() * 8], scale: [1.5, 0.7, 1.1] }, 12, 8); void C;
  },
};
// 허공에 실로 매단 별과 초승달(모빌) 한 개. 실은 따로 긋는다
export const hangStar = (B, i, C) => { if (i % 4 === 3) crescent(B, [0, 0, 0], 0.85, 0.36, 0.6, GOLD, 'z'); else star(B, [0, 0, 0], 0.95, i % 4 === 1 ? C[0] : i % 4 === 2 ? C[1] : '#fff0b8', 'z'); };

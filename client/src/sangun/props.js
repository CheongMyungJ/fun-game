// 산군의 이레에만 나오는 물건들: 억새 덤불, 덫, 꽃신, 초롱·횃불·북, 외양간, 굴, 벼랑, 콩밭, 곶감 줄
import * as THREE from 'three';
import { kit, Part, finishKit, makeGroup, cloth, addRoof, planks, C } from '../models/structures.js';
import { rng, shade as shadeRaw, mix } from '../models/util.js';

const PI = Math.PI, TAU = PI * 2, shade = (c, k) => shadeRaw(c, k, 0.5), cache = new Map();
// 휘어진 풀잎 하나: 세 마디로 가늘어진다
const blade = (P, x, z, h, a, lean, w, c0, c1) => { const s = Math.sin(a), c = Math.cos(a), q = (t) => [x + s * lean * t * t, h * t * (1 - 0.1 * t * lean), z + c * lean * t * t]; P.tube(c0, q(0), q(0.5), w, w * 0.85, 3, { color2: mix(c0, c1, 0.5) }); P.tube(mix(c0, c1, 0.5), q(0.48), q(1), w * 0.85, w * 0.15, 3, { color2: c1 }); return q(1); };
const fur = (P, pts, r, col) => P.B.sweep(pts.map((p, i) => ({ p: P.p(...p), r: r * Math.sin(PI * (0.12 + 0.86 * i / (pts.length - 1))), col })), { seg: 6, capStart: 'round', capEnd: 'round' });

export const PROPS = {
  // 억새 덤불: 범이 들어가 엎드리면 보이지 않는다. 지름 약 5m
  reeds(P) {
    const R = rng(41); for (let i = 0; i < 74; i++) { const a = R() * TAU, d = Math.sqrt(R()) * 2.3, x = Math.sin(a) * d, z = Math.cos(a) * d, h = 1.5 + R() * 0.9 - d * 0.16, la = a + (R() - 0.5) * 1.6, ln = 0.25 + R() * 0.5; blade(P, x, z, h, la, ln, 0.035 + R() * 0.018, i % 3 ? '#6f8a3e' : '#8a8a44', i % 4 ? '#c9c06a' : '#a9b85a'); }
    for (let i = 0; i < 26; i++) { const a = R() * TAU, d = Math.sqrt(R()) * 2.0, x = Math.sin(a) * d, z = Math.cos(a) * d, la = 0.7 + (R() - 0.5) * 1.1, h = 1.9 + R() * 0.55, t = blade(P, x, z, h, la, 0.3 + R() * 0.2, 0.024, '#9a9048', '#d8c888'), s = Math.sin(la), c = Math.cos(la); fur(P, [[t[0], t[1] - 0.1, t[2]], [t[0] + s * 0.1, t[1] + 0.12, t[2] + c * 0.1], [t[0] + s * 0.24, t[1] + 0.26, t[2] + c * 0.24], [t[0] + s * 0.42, t[1] + 0.3, t[2] + c * 0.42]], 0.075, i % 3 ? '#f4ead2' : '#e6d6b6'); }
  },
  // 쇠덫: 벌어진 것, 닫힌 것, 낙엽
  trap(P) { jaws(P, 1.32); }, trapshut(P) { jaws(P, 0.16); },
  leaves(P) { const R = rng(9); for (let i = 0; i < 58; i++) { const a = R() * TAU, d = Math.sqrt(R()) * 0.86; P.det(['#c8642e', '#b8452c', '#d89a3c', '#8a6a3c', '#a8783c'][i % 5], 0.17 + R() * 0.1, 0.014, 0.12 + R() * 0.06, Math.sin(a) * d, 0.03 + R() * 0.12 * (1 - d), Math.cos(a) * d, [(R() - 0.5) * 0.7, R() * 6, (R() - 0.5) * 0.7]); } },
  chain(P) { for (let i = 0; i < 9; i++) P.B.add(new THREE.TorusGeometry(0.055, 0.016, 5, 9), '#7a848f', P.o(0, 0.05 + (i % 2) * 0.012, 0.6 + i * 0.1, [i % 2 ? PI / 2 : 0.2, PI / 2, 0])); P.tube('#6a4a32', [0, 0, 1.55], [0, 0.42, 1.5], 0.07, 0.08, 8); P.cyl('#8a6442', 0.1, 0.1, 0.06, 8, 0, 0.44, 1.5); },
  // 꽃신 한 짝
  shoe(P) {
    P.B.sweep([[-0.17, 0.05, 0.03, 0.02], [-0.13, 0.05, 0.062, 0.05], [-0.02, 0.045, 0.066, 0.045], [0.09, 0.045, 0.07, 0.045], [0.17, 0.055, 0.045, 0.04], [0.215, 0.1, 0.012, 0.016]].map(([z, y, rx, rz]) => ({ p: P.p(0, y, z), rx, rz, col: '#e84a5e' })), { seg: 10, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
    P.orb('#fff2dc', 0.055, 0, 0.082, -0.03, [0.86, 0.3, 1.7], 10, 6); P.orb('#ffd23e', 0.02, 0, 0.1, 0.1, [1, 0.6, 1], 8, 5); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; P.orb('#fff6ec', 0.018, Math.sin(a) * 0.03, 0.094, 0.1 + Math.cos(a) * 0.03, [1, 0.5, 1], 7, 5); }
  },
  bundle(P) { P.orb('#4f8a5a', 0.16, 0, 0.14, 0, [1.15, 0.85, 1], 12, 8); for (const s of [1, -1]) P.tube('#66a86e', [0, 0.25, 0], [s * 0.13, 0.36, 0.02], 0.045, 0.012, 6); },
  // 손에 드는 것(원점이 손)
  lantern(P) { P.tube('#6a4632', [0, 0, -0.05], [0, 0.04, 0.42], 0.014, 0.012, 6); P.tube('#3a2c28', [0, 0.03, 0.4], [0, -0.1, 0.4], 0.006, 0.006, 4); P.K.Lm.orb(0.12, '#ffd27a', { pos: P.p(0, -0.24, 0.4), scale: [1, 1.15, 1], color2: '#fff2c0' }, 12, 8); for (const y of [-0.1, -0.38]) P.cyl('#8a3a2a', 0.062, 0.062, 0.03, 10, 0, y, 0.4); P.tube('#d8452f', [0, -0.39, 0.4], [0, -0.54, 0.4], 0.012, 0.018, 5); },
  torch(P) { P.tube('#7a5234', [0, -0.34, 0], [0, 0.46, 0], 0.024, 0.03, 7); P.cyl('#4a3428', 0.062, 0.045, 0.16, 9, 0, 0.5, 0); P.K.Lm.orb(0.085, '#ff7a2a', { pos: P.p(0, 0.64, 0), scale: [1, 1.5, 1], color2: '#ffd45a' }, 10, 8); P.K.Lm.cone(0.055, 0.22, 7, '#ffc24a', { pos: P.p(0.01, 0.8, 0), color2: '#fff2b0' }); },
  bow(P) { P.B.sweep([[-0.62, -0.1], [-0.5, 0.05], [-0.26, 0.1], [0, 0.0], [0.26, 0.1], [0.5, 0.05], [0.62, -0.1]].map(([y, z], i) => ({ p: P.p(0, y, z), r: 0.012 + 0.012 * Math.sin(PI * (i + 0.5) / 7), col: i === 3 ? '#4a2c22' : '#a8642e' })), { seg: 6, capStart: 'round', capEnd: 'round' }); P.tube('#f4ead2', [0, -0.62, -0.1], [0, 0.62, -0.1], 0.004, 0.004, 3); },
  drum(P) { P.cyl('#c0432f', 0.25, 0.25, 0.2, 18, 0, 0, 0.3, [PI / 2, 0, 0]); for (const s of [1, -1]) P.cyl('#f6e8c8', 0.232, 0.232, 0.012, 18, 0, 0, 0.3 + s * 0.104, [PI / 2, 0, 0]); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; P.tube('#f4d88a', [Math.sin(a) * 0.256, Math.cos(a) * 0.256, 0.21], [Math.sin(a + 0.26) * 0.256, Math.cos(a + 0.26) * 0.256, 0.39], 0.008, 0.008, 4); } },
  axe(P) { P.tube('#8a6240', [0, -0.3, 0], [0, 0.42, 0], 0.018, 0.02, 7); P.B.prism([[-0.03, -0.05], [0.16, -0.09], [0.17, 0.1], [-0.03, 0.05]], 0.03, '#aab4bf', P.o(0, 0.36, 0, [0, PI / 2, 0])); },
  // 곶감 줄: 장대 사이에 주렁주렁
  gotgam(P) { for (const x of [-1.3, 1.3]) P.tube(C.woodL, [x, 0, 0], [x, 2.2, 0], 0.05, 0.045, 7); P.tube(C.woodL, [-1.5, 2.12, 0], [1.5, 2.12, 0], 0.04, 0.04, 7); for (let i = 0; i < 8; i++) { const x = -1.12 + i * 0.32, n = 5 + (i * 3) % 3; P.tube('#d8c79a', [x, 2.12, 0], [x, 2.05 - n * 0.2, 0], 0.008, 0.008, 4); for (let k = 0; k < n; k++) P.K.D.orb(0.075, k % 3 === 1 ? '#d8542a' : '#ea7a34', { pos: P.p(x, 1.94 - k * 0.2, 0), scale: [1, 0.86, 1], color2: '#ffc07a' }, 9, 6); } },
  // 외양간: 앞이 트인 짚지붕. 문(byregate)은 따로
  byre(P) {
    const w = '#7a5234', y0 = 0; P.tbox('#8a7a62', 0, 3, 5.6, 0.1, 4, 0, 0.05, 0, null, { faces: 'all' });
    for (const x of [-2.5, 0, 2.5]) for (const z of [-1.7, 1.7]) if (x || z < 0) P.cyl(w, 0.1, 0.12, 2.4, 8, x, 1.2, z); for (const z of [-1.7, 1.7]) P.box(w, 5.4, 0.14, 0.14, 0, 2.42, z);
    planks(P, '#a47c54', 5, 0.08, 1.7, 0, y0 + 0.9, -1.7, 1); P.box('#9a7450', 5, 1.6, 0.08, 0, 0.9, -1.7); for (const s of [1, -1]) P.box('#94704c', 0.08, 1.6, 3.3, s * 2.5, 0.9, 0); for (let i = 0; i < 11; i++) P.det('#6a4a32', 0.03, 1.56, 0.02, -2.4 + i * 0.48, 0.9, -1.65);
    P.box('#8a6442', 4.4, 0.36, 0.5, 0, 0.36, -1.3); const R = rng(3); for (let i = 0; i < 60; i++) P.K.D.box(0.02, 0.02, 0.4, i % 3 ? '#e2c468' : '#cfae50', P.o((R() - 0.5) * 4.6, i < 30 ? 0.56 : 0.12, i < 30 ? -1.3 + (R() - 0.5) * 0.3 : (R() - 0.5) * 2.6, [(R() - 0.5) * 0.4, R() * 3, 0]));
    addRoof(P.K, { tex: 'thatch', a: 3.3, b: 2.5, y0: 2.5, rise: 1.3, round: 3, thick: 0.28, sx: 8, sz: 7, color: C.thatchD, color2: C.thatch, edge: shade(C.thatchD, -0.04), under: C.woodL });
  },
  byregate(P) { for (const y of [0.45, 0.85, 1.25]) P.tube('#8a6442', [-2.45, y, 0], [2.45, y, 0], 0.055, 0.05, 7); for (const x of [-1.2, 0, 1.2]) P.tube('#6a4a32', [x, 0.2, 0.06], [x, 1.45, 0.06], 0.045, 0.045, 6); for (const [x, y] of [[-2.35, 0.85], [2.35, 0.85]]) P.B.add(new THREE.TorusGeometry(0.1, 0.03, 6, 12), '#e0cc94', P.o(x, y, 0, [0, PI / 2, 0])); },
  // 굴: 바위 사이 어두운 구멍
  den(P) {
    for (const [r, x, y, z, s, k] of [[1.7, -1.9, 0.7, -0.4, [1, 0.95, 1.1], 1], [1.8, 1.9, 0.75, -0.5, [1, 1, 1.1], 2], [2.0, 0, 2.0, -0.9, [1.35, 0.62, 1], 3], [1.6, 0, 0.7, -2.2, [1.7, 1, 0.8], 4], [0.6, -1.6, 0.2, 1.2, [1.2, 0.7, 1], 5], [0.5, 1.7, 0.2, 1.3, [1.1, 0.8, 1], 6]]) P.rock(r, x, y, z, s, 60 + k, '#77756e', '#b2afa2', 1);
    P.B.orb(1.0, '#17131a', { pos: P.p(0, 0.62, -0.72), scale: [1.05, 0.95, 0.5] }, 14, 10); const R = rng(8); for (let i = 0; i < 26; i++) { const x = (R() - 0.5) * 3.4, z = 0.4 + R() * 1.1; blade(P, x, z, 0.35 + R() * 0.4, R() * TAU, 0.3, 0.025, '#5a8a44', '#a4c468'); }
  },
  // 벼랑: 높은 바위와, 허공으로 뻗은 굽은 솔. 앞(+z)이 낭떠러지
  crag(P) {
    for (const [r, x, y, z, s, k] of [[4.4, 0, 1.4, -4.6, [1.25, 0.86, 1], 1], [3.2, -3.4, 0.9, -2.4, [1, 1.1, 1], 2], [3.1, 3.5, 0.9, -2.6, [1, 1.15, 0.95], 3], [2.6, 0, 3.0, -1.8, [1.35, 0.75, 1], 4], [1.3, -4.8, 0.2, 0.7, [1.2, 0.7, 1], 5], [1.0, 4.4, 0.1, 1.2, [1.2, 0.7, 1], 6], [0.7, 2.6, 0.1, 2.4, [1.2, 0.7, 1], 7]]) P.rock(r, x, y, z, s, 80 + k, '#6f7178', '#b6b8b4', 1.4);
    const T = [[0.3, 4.2, -1.4], [0.5, 4.75, -0.2], [0.2, 4.9, 1.1], [-0.3, 5.5, 2.3], [-0.2, 6.5, 2.9]]; P.B.sweep(T.map((p, i) => ({ p: P.p(...p), r: 0.26 - i * 0.045, col: i % 2 ? '#8a5638' : '#7a4a32' })), { seg: 8, capStart: 'round', capEnd: 'round' });
    P.tube('#7a4a32', [0.2, 4.9, 1.1], [1.3, 5.3, 2.0], 0.1, 0.05, 7); P.tube('#7a4a32', [-0.3, 5.5, 2.3], [-1.4, 5.9, 2.6], 0.09, 0.04, 7); for (const [x, y, z, r] of [[-0.2, 6.8, 2.9, 1.0], [1.5, 5.6, 2.1, 0.8], [-1.6, 6.15, 2.6, 0.78], [0.5, 6.4, 2.2, 0.72]]) { P.orb('#2f6a52', r, x, y, z, [1.25, 0.4, 1.1], 12, 7, { color2: '#6fae86' }); P.orb('#3a7a5c', r * 0.7, x + 0.2, y + 0.24, z, [1.2, 0.4, 1], 10, 6, { color2: '#8ac49a' }); }
  },
  // 콩밭: 두둑 여섯
  crops(P) { const R = rng(5); for (let r = 0; r < 6; r++) { const z = (r - 2.5) * 1.35; P.B.orb(0.5, '#7a5638', { pos: P.p(0, 0.02, z), scale: [9, 0.36, 0.95], color2: '#96704a' }, 16, 6); for (let i = 0; i < 11; i++) { const x = (i - 5) * 0.8 + (R() - 0.5) * 0.2, g = 0.24 + R() * 0.08; P.orb('#4a8a3e', g, x, 0.26 + g * 0.6, z, [1, 0.85, 1], 8, 5, { color2: '#a8d468' }); P.K.D.orb(0.1, '#86c258', { pos: P.p(x + 0.14, 0.46, z + 0.1), scale: [1.3, 0.4, 1] }, 6, 4); } } },
  // 무너져 가는 굴 밖의 샘: 맑은 물이 고인 자리
  spring(P) { const R = rng(6); for (let i = 0; i < 13; i++) { const a = i / 13 * TAU; P.rock(0.5 + R() * 0.24, Math.sin(a) * 2.7, 0.12, Math.cos(a) * 2.7, [1.15, 0.72, 1], 30 + i, '#84867f', '#bcbdb2', 0.5); } P.cyl('#5fb4d8', 2.5, 2.5, 0.06, 26, 0, 0.12, 0, null, { color2: '#a8e4f0' }); P.K.D.cyl(1.2, 1.2, 0.02, 22, '#d4f4fa', P.o(0.4, 0.16, -0.4)); },
  // 하늘에서 내려온 썩은 줄: 굵게 꼬인 두 가닥
  rope(P) { for (const [s, c] of [[0, '#1d1826'], [PI, '#2f2446']]) { const L = []; for (let i = 0; i <= 90; i++) { const a = i * 0.62 + s, r = 0.17; L.push({ p: P.p(Math.sin(a) * r, i * 0.6, Math.cos(a) * r), r: 0.21, col: i % 6 === 0 ? '#4a3a7a' : c }); } P.B.sweep(L, { seg: 7, capStart: 'round', capEnd: 'round' }); } P.orb('#241b34', 0.55, 0, 0.1, 0, [1, 1.1, 1], 12, 8); for (let i = 0; i < 9; i++) { const a = i * 0.7; P.tube('#2a2138', [Math.sin(a) * 0.3, -0.1, Math.cos(a) * 0.3], [Math.sin(a) * 0.62, -0.9 - (i % 3) * 0.2, Math.cos(a) * 0.62], 0.06, 0.015, 5); } },
  kerchief(P) { P.orb('#3a4a7a', 0.2, 0, 0.14, 0, [1.2, 0.8, 1], 11, 7); P.tube('#4a5a8c', [0, 0.26, 0], [0.16, 0.36, 0], 0.05, 0.012, 6); P.tube('#4a5a8c', [0, 0.26, 0], [-0.16, 0.34, 0], 0.05, 0.012, 6); },
};
function jaws(P, open) {
  const R = 0.62; P.tube('#5c6570', [-R - 0.16, 0.05, 0], [R + 0.16, 0.05, 0], 0.045, 0.045, 7); P.cyl('#76808c', 0.17, 0.17, 0.03, 14, 0, 0.09, 0); for (const s of [1, -1]) P.B.sweep([[R, 0.05], [R + 0.13, 0.14], [R + 0.26, 0.05]].map(([x, y]) => ({ p: P.p(s * x, y, 0), r: 0.05, col: '#6a7480' })), { seg: 7, capStart: 'round', capEnd: 'round' });
  for (const s of [1, -1]) { const pt = (a, k = 1) => { const x = Math.cos(a) * R * k, d = Math.sin(a) * R * k; return [x, 0.07 + d * Math.cos(open), s * d * Math.sin(open)]; }, L = []; for (let i = 0; i <= 14; i++) L.push({ p: P.p(...pt(PI * i / 14)), r: 0.034, col: '#8b96a2' }); P.B.sweep(L, { seg: 6 }); for (let i = 1; i < 12; i++) { const a = PI * i / 12, p = pt(a), n = [0, Math.sin(open) * 0.16, -s * Math.cos(open) * 0.16]; P.tube('#aeb8c4', p, [p[0] * 0.92, p[1] + n[1] + (open < 1 ? 0 : 0.02), p[2] + n[2]], 0.032, 0.004, 5); } }
}
// 물건 하나. 모양은 한 번만 빚고 함께 쓴다
export function prop(k) { let e = cache.get(k); if (!e) { const K = kit(); PROPS[k](new Part(K, 0, 0, 0, 0)); cache.set(k, (e = finishKit(K))); } const g = makeGroup(e, 'tg_' + k); g.traverse((o) => { if (o.isMesh) { o.castShadow = k !== 'leaves'; o.receiveShadow = true; } }); return g; }

// ---- 불 켜진 창호지 창. 안에 앉은 할머니와 아이의 그림자가 비친다. set(0 우는 아이, 1 곶감을 내민다, 2 뚝 그치고 오물오물)
function shadows(k, flick = 0) {
  const W = 384, H = 288, c = document.createElement('canvas'); c.width = W; c.height = H; const q = c.getContext('2d'), G = q.createRadialGradient(W * 0.52, H * 0.42, 10, W * 0.5, H * 0.5, W * 0.62);
  G.addColorStop(0, '#fff3c4'); G.addColorStop(0.45, '#ffdf96'); G.addColorStop(1, '#e8a552'); q.fillStyle = G; q.fillRect(0, 0, W, H); for (let i = 0; i < 70; i++) { q.strokeStyle = `rgba(150,90,30,${0.03 + (i % 5) * 0.012})`; q.beginPath(); const x = (i * 97) % W, y = (i * 53) % H; q.moveTo(x, y); q.lineTo(x + 14 - (i * 7) % 28, y + 10 - (i * 11) % 20); q.stroke(); }
  q.fillStyle = '#5a3420'; q.shadowColor = '#5a3420'; q.shadowBlur = 5; const P = (f) => { q.beginPath(); f(); q.closePath(); q.fill(); };
  // 할머니: 쪽 찐 머리와 비녀, 굽은 등, 넓은 치마
  P(() => { q.moveTo(20, H); q.bezierCurveTo(26, 214, 50, 176, 88, 158); q.bezierCurveTo(116, 150, 146, 164, 158, 194); q.bezierCurveTo(168, 224, 176, 252, 182, H); });
  P(() => q.ellipse(126, 122, 31, 36, 0.14, 0, TAU)); P(() => { q.moveTo(150, 116); q.lineTo(165, 129); q.lineTo(153, 135); }); P(() => q.ellipse(88, 128, 17, 15, 0, 0, TAU)); q.lineWidth = 5; q.lineCap = 'round'; q.strokeStyle = '#5a3420'; q.beginPath(); q.moveTo(64, 118); q.lineTo(108, 136); q.stroke();
  // 아이: 댕기머리, 우는 얼굴은 위를 보고 두 손을 번쩍
  const cry = k === 0, tx = 272, ty = cry ? 168 + flick * 3 : 172; q.save(); q.translate(tx, ty); q.rotate(cry ? 0.36 : k === 1 ? -0.05 : -0.16); P(() => q.ellipse(0, 0, 30, 30, 0, 0, TAU)); P(() => { q.moveTo(24, -8); q.quadraticCurveTo(50, 8, 44, 44); q.lineTo(34, 40); q.quadraticCurveTo(36, 18, 18, 14); }); if (cry) { q.globalCompositeOperation = 'source-over'; q.shadowBlur = 0; q.fillStyle = '#ffd98a'; q.beginPath(); q.moveTo(-31, 2); q.lineTo(-12, 7); q.lineTo(-30, 19); q.closePath(); q.fill(); q.fillStyle = '#5a3420'; q.shadowBlur = 5; } else P(() => q.ellipse(-30, 4, 5, 4, 0, 0, TAU)); q.restore();
  P(() => { q.moveTo(222, H); q.bezierCurveTo(228, 232, 240, 204, 268, 198); q.bezierCurveTo(300, 200, 318, 236, 324, H); });
  const arm = (a, w = 13) => { q.lineWidth = w; q.lineCap = 'round'; q.lineJoin = 'round'; q.beginPath(); q.moveTo(...a[0]); for (let i = 1; i < a.length - 1; i++) q.quadraticCurveTo(...a[i], ...a[i + 1]); q.stroke(); };
  if (cry) { arm([[252, 220], [222, 214], [226, 180 + flick * 8]]); arm([[296, 222], [330, 210], [328, 172 - flick * 8]]); arm([[146, 196], [180, 206], [196, 232]], 15); }
  else { arm([[146, 196], [184, 214], [k === 1 ? 206 : 178, k === 1 ? 176 : 226]], 15); arm(k === 1 ? [[252, 222], [226, 224], [222, 204]] : [[252, 224], [226, 220], [238, 186]]); const gx = k === 1 ? 212 : 236, gy = k === 1 ? 172 : 182; for (let i = 0; i < (k === 1 ? 3 : 1); i++) P(() => q.ellipse(gx + 2, gy + i * 17, 10, 8, 0, 0, TAU)); if (k === 1) { q.lineWidth = 2.5; q.beginPath(); q.moveTo(gx + 2, gy - 16); q.lineTo(gx + 2, gy + 34); q.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export function paperWindow() {
  const g = new THREE.Group(), w = 1.72, h = 1.28, wood = new THREE.MeshBasicMaterial({ color: '#4a2f1e' }), mat = new THREE.MeshBasicMaterial({ toneMapped: false, color: new THREE.Color(1.3, 1.3, 1.3) }), T = [shadows(0), shadows(0, 1), shadows(1), shadows(2)], bars = [];
  g.add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat)); const bar = (x, y, bw, bh) => { const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.05), wood); m.position.set(x, y, 0.02); g.add(m); bars.push(m); };
  for (const s of [1, -1]) { bar(s * (w / 2 + 0.04), 0, 0.1, h + 0.18); bar(0, s * (h / 2 + 0.04), w + 0.18, 0.1); } bar(0, 0, 0.05, h); for (const x of [-0.29, 0.29]) bar(x * w, 0, 0.018, h); for (const y of [-0.3, 0, 0.3]) bar(0, y * h, w, 0.018);
  let k = 0, t = 0; mat.map = T[0]; g.userData.live = true;
  return Object.assign(g, { set(n) { k = n; mat.map = n ? T[n + 1] : T[0]; mat.needsUpdate = true; }, tick(dt) { t += dt; if (k === 0) mat.map = T[Math.floor(t * 4.6) % 2]; const f = 1.24 + Math.sin(t * 7) * 0.03 + Math.sin(t * 17.3) * 0.025; mat.color.setRGB(f, f, f); }, dispose() { for (const m of [mat, wood, ...T]) m.dispose(); g.traverse((o) => o.geometry?.dispose()); } });
}

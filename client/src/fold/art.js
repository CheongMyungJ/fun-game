// 병풍에 그려진 그림들. 모두 여기서 붓질로 그린다: 0 풀벌레 그림(민화) 1 먹 산수(수묵) 2 남빛 종이의 금빛 밤(금니) 3~7 아직 마르지 않은 폭
//   병풍 모델, 고르는 창, 그림으로 들어가는 연출이 같은 그림을 나눠 쓴다
import { seeded } from '@shared/fold/body.js';

export const ART_W = 512, ART_H = 1024;
const TAU = Math.PI * 2, cache = new Map(), urls = new Map();
let R = seeded(1);
const rr = (a, b) => a + (b - a) * R();

// ---------------------------------------------------------------- 종이와 붓
function paper(g, w, h, base, spots, seed) {
  R = seeded(seed); g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) { const x = rr(0, w), y = rr(0, h), r = rr(30, 190), k = g.createRadialGradient(x, y, 0, x, y, r); k.addColorStop(0, spots[i % spots.length]); k.addColorStop(1, spots[i % spots.length].replace(/[\d.]+\)$/, '0)')); g.fillStyle = k; g.fillRect(x - r, y - r, r * 2, r * 2); }
  // 닥나무 결: 짧고 가는 올
  g.lineWidth = 0.7;
  for (let i = 0; i < 900; i++) { const x = rr(0, w), y = rr(0, h), a = rr(0, TAU), l = rr(4, 26); g.strokeStyle = i % 2 ? 'rgba(255,255,255,.10)' : 'rgba(80,50,20,.055)'; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + rr(-4, 4), y + Math.sin(a) * l * 0.5 + rr(-4, 4), x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
}
// 붓 한 획: 점들을 부드럽게 이으며 굵기가 변한다. w: (0..1) → 굵기
function stroke(g, pts, w, col, dry = 0) {
  const out = []; for (let i = 0; i < pts.length - 1; i++) { const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)], n = Math.max(3, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 2.2)); for (let k = 0; k < n; k++) { const t = k / n, a = t * t, b = a * t; out.push([0, 1].map((q) => 0.5 * (2 * p1[q] + (p2[q] - p0[q]) * t + (2 * p0[q] - 5 * p1[q] + 4 * p2[q] - p3[q]) * a + (3 * p1[q] - p0[q] - 3 * p2[q] + p3[q]) * b))); } } out.push(pts[pts.length - 1]);
  g.fillStyle = col; const f = typeof w === 'function' ? w : (t) => w * (0.35 + 0.65 * Math.sin(Math.min(1, t * 1.15 + 0.12) * Math.PI));
  out.forEach(([x, y], i) => { const t = i / Math.max(1, out.length - 1), r = Math.max(0.25, f(t) / 2); if (dry && R() < dry * t) return; g.beginPath(); g.ellipse(x + rr(-0.25, 0.25), y + rr(-0.25, 0.25), r, r * rr(0.86, 1.1), 0, 0, TAU); g.fill(); });
}
const poly = (g, pts, close = true) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (close) g.closePath(); };
// 바림: 모양 안을 한쪽에서 다른 쪽으로 옅어지게 칠한다
function wash(g, path, x0, y0, x1, y1, stops) { g.save(); path(); const k = g.createLinearGradient(x0, y0, x1, y1); stops.forEach((c, i) => k.addColorStop(i / (stops.length - 1), c)); g.fillStyle = k; g.fill(); g.restore(); }
const seal = (g, x, y, s, col = '#c8302a') => { g.save(); g.translate(x, y); g.rotate(-0.04); g.fillStyle = col; g.beginPath(); g.roundRect(-s / 2, -s / 2, s, s * 1.12, s * 0.12); g.fill(); g.strokeStyle = 'rgba(255,238,220,.92)'; g.lineWidth = s * 0.085; g.lineCap = 'round'; for (const L of [[[-0.28, -0.26], [0.02, -0.26], [0.02, 0.0], [-0.28, 0.0]], [[0.24, -0.32], [0.24, 0.1]], [[0.24, -0.12], [0.36, -0.12]], [[-0.26, 0.26], [0.3, 0.26], [0.3, 0.44]]]) { g.beginPath(); L.forEach(([a, b], i) => (i ? g.lineTo(a * s, b * s) : g.moveTo(a * s, b * s))); g.stroke(); } g.restore(); };

// ---------------------------------------------------------------- 풀벌레 그림의 것들
const INK = '#4a3226';
// 다섯 갈래로 갈라진 큰 잎
function lobed(g, x, y, r, a, col, dark, vein = '#cfd98a') {
  g.save(); g.translate(x, y); g.rotate(a);
  const P = []; for (let i = 0; i <= 80; i++) { const t = (i / 80) * TAU, l = 0.62 + 0.38 * Math.pow(Math.abs(Math.cos(t * 2.5)), 0.7), n = Math.exp(-(((t - Math.PI + Math.PI) / 0.3) ** 2)) * 0, q = r * l * (1 - 0.5 * Math.exp(-(((t > Math.PI ? t - TAU : t) / 0.3) ** 2))) * (1 + n); P.push([Math.sin(t) * q * 0.94 + rr(-1, 1), Math.cos(t) * q + rr(-1, 1)]); }
  wash(g, () => poly(g, P), 0, -r, 0, r, [dark, col, col]); g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = 1.5; poly(g, P); g.stroke();
  for (let i = 0; i < 5; i++) { const t = (i + 0.0) / 5 * TAU + Math.PI, L = r * 0.8; stroke(g, [[0, r * 0.2], [Math.sin(t) * L * 0.5 + 2, Math.cos(t) * L * 0.5 + r * 0.1], [Math.sin(t) * L, Math.cos(t) * L]], (u) => 2.8 * (1 - u * 0.75), vein); }
  g.restore();
}
function melon(g, x, y, rx, ry, a, cut) {
  g.save(); g.translate(x, y); g.rotate(a);
  const el = () => { g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, TAU); }; wash(g, el, -rx, -ry, rx * 0.4, ry, ['#7f9c4e', '#5c8244', '#2f5434']); g.save(); el(); g.clip();
  for (let i = -5; i <= 5; i++) { const u = i / 5.4, pts = []; for (let k = 0; k <= 12; k++) { const v = k / 12 * 2 - 1; pts.push([Math.sin(u * 1.45) * rx * Math.sqrt(1 - v * v * 0.97) + Math.sin(k * 2.1 + i) * rx * 0.03, v * ry]); } stroke(g, pts, (t) => rx * 0.07 * (0.6 + 0.5 * Math.sin(t * 19 + i)), '#28492e'); }
  g.restore(); g.strokeStyle = '#2a3a26'; g.lineWidth = 2; el(); g.stroke();
  if (cut) {
    const C = []; for (let i = 0; i <= 40; i++) { const t = (i / 40) * TAU, q = 1 + 0.07 * Math.sin(t * 5) + 0.05 * Math.sin(t * 11 + 1); C.push([cut * rx * 0.3 + Math.cos(t) * rx * 0.52 * q, ry * 0.12 + Math.sin(t) * ry * 0.6 * q]); }
    poly(g, C); g.fillStyle = '#eee7c4'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = INK; g.stroke();
    g.save(); g.translate(cut * rx * 0.3, ry * 0.12); g.scale(0.84, 0.84); g.translate(-cut * rx * 0.3, -ry * 0.12); wash(g, () => poly(g, C), 0, -ry * 0.5, 0, ry * 0.7, ['#a82c2a', '#d8483c', '#e87058']); g.restore();
    g.fillStyle = '#2a1a16'; for (let i = 0; i < 15; i++) { const t = rr(0, TAU), q = Math.sqrt(R()); g.beginPath(); g.ellipse(cut * rx * 0.3 + Math.cos(t) * rx * 0.36 * q, ry * 0.14 + Math.sin(t) * ry * 0.4 * q, 2.3, 3.8, t, 0, TAU); g.fill(); }
  }
  g.restore();
}
function mouse(g, x, y, s, flip, col = '#8d8078') {
  g.save(); g.translate(x, y); g.scale(flip * s, s);
  stroke(g, [[-26, 6], [-44, 12], [-58, 2], [-70, 8]], (t) => 3 * (1 - t * 0.7), '#6b5a50');
  const B = [[-28, 8], [-26, -8], [-12, -18], [6, -16], [18, -12], [30, -3], [34, 2], [28, 6], [16, 9], [-8, 12]];
  g.beginPath(); g.moveTo(...B[0]); for (let i = 0; i < B.length; i++) { const p = B[i], n = B[(i + 1) % B.length]; g.quadraticCurveTo(p[0], p[1], (p[0] + n[0]) / 2, (p[1] + n[1]) / 2); } g.closePath();
  const k = g.createLinearGradient(0, -18, 0, 12); k.addColorStop(0, col); k.addColorStop(1, '#e6dccb'); g.fillStyle = k; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.3; g.stroke();
  for (const [ex, ey, r] of [[12, -15, 6], [7, -17, 5]]) { g.beginPath(); g.ellipse(ex, ey, r, r * 1.1, 0.3, 0, TAU); g.fillStyle = '#d9a596'; g.fill(); g.stroke(); }
  g.fillStyle = '#1c1412'; g.beginPath(); g.arc(23, -4, 2.1, 0, TAU); g.fill(); g.beginPath(); g.arc(34, 1.5, 1.7, 0, TAU); g.fill();
  g.lineWidth = 0.7; for (const d of [-5, -1, 4]) { g.beginPath(); g.moveTo(31, 3); g.lineTo(42, 3 + d * 1.6); g.stroke(); }
  for (const fx of [16, -16]) stroke(g, [[fx, 9], [fx + 5, 14]], 3, '#cfa390');
  g.restore();
}
function butterfly(g, x, y, s, a, c1, c2) {
  g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s);
  for (const f of [1, -1]) { g.save(); g.scale(f, 1); for (const [P, c, d] of [[[[2, -2], [14, -26], [36, -34], [42, -20], [30, -4], [6, 3]], c1, c2], [[[2, 2], [26, 2], [32, 16], [20, 30], [8, 22]], c2, c1]]) { g.beginPath(); P.forEach((p, i) => { const n = P[(i + 1) % P.length]; if (!i) g.moveTo((P[P.length - 1][0] + p[0]) / 2, (P[P.length - 1][1] + p[1]) / 2); g.quadraticCurveTo(p[0], p[1], (p[0] + n[0]) / 2, (p[1] + n[1]) / 2); }); g.closePath(); const k = g.createRadialGradient(0, 0, 2, 0, 0, 46); k.addColorStop(0, '#fff3d6'); k.addColorStop(0.55, c); k.addColorStop(1, d); g.fillStyle = k; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke(); } g.fillStyle = '#fff7e0'; g.beginPath(); g.arc(30, -20, 3.4, 0, TAU); g.fill(); g.fillStyle = INK; g.beginPath(); g.arc(22, 14, 2.4, 0, TAU); g.fill(); g.restore(); }
  stroke(g, [[0, -9], [0, 14]], (t) => 6 - t * 3, '#4a3226'); g.strokeStyle = INK; g.lineWidth = 1.1; for (const f of [1, -1]) { g.beginPath(); g.moveTo(0, -9); g.quadraticCurveTo(f * 5, -24, f * 13, -27); g.stroke(); }
  g.restore();
}
function pink(g, x, y, r, col, dark) {      // 패랭이꽃
  for (let i = 0; i < 5; i++) { const t = (i / 5) * TAU - Math.PI / 2; g.save(); g.translate(x, y); g.rotate(t); const P = [[0, 0], [r * 0.55, -r * 0.42]]; for (let k = 0; k <= 6; k++) P.push([r * (k % 2 ? 0.9 : 1.05), r * (-0.42 + k * 0.14)]); P.push([r * 0.55, r * 0.42]); wash(g, () => poly(g, P), 0, 0, r, 0, [dark, col, '#fff0ea']); g.strokeStyle = 'rgba(110,30,40,.7)'; g.lineWidth = 1; poly(g, P); g.stroke(); g.restore(); }
  g.fillStyle = '#fff2c0'; g.beginPath(); g.arc(x, y, r * 0.16, 0, TAU); g.fill();
}
const curl = (g, x, y, s, f, col) => { const p = []; for (let i = 0; i <= 26; i++) { const t = i / 26, a = t * TAU * 2.1, q = (1 - t * 0.8) * s; p.push([x + f * (Math.sin(a) * q * 0.45 + t * s * 1.1), y - t * s * 0.9 + Math.cos(a) * q * 0.45]); } stroke(g, p, 2, col); };

function garden(g, w, h) {
  paper(g, w, h, '#ecdcb8', ['rgba(214,184,130,.20)', 'rgba(255,246,220,.26)', 'rgba(190,150,96,.10)'], 11);
  const k = g.createLinearGradient(0, h * 0.72, 0, h); k.addColorStop(0, 'rgba(176,138,74,0)'); k.addColorStop(1, 'rgba(150,112,58,.5)'); g.fillStyle = k; g.fillRect(0, h * 0.7, w, h * 0.3);
  // 덩굴: 왼쪽 아래에서 휘어 올라 오른쪽 위로
  const V = [[70, 900], [40, 760], [96, 600], [208, 520], [300, 430], [286, 300], [350, 190], [452, 150]]; stroke(g, V, (t) => 11 - t * 6, '#5f7a3a'); stroke(g, V.map(([x, y]) => [x - 2, y - 2]), (t) => 3.6 - t * 2, '#a9bf66');
  for (const [x, y, r, a, c, d] of [[58, 690, 74, 0.5, '#7ea04c', '#3f6a3a'], [168, 470, 84, -0.6, '#8aab54', '#45703c'], [330, 520, 66, 1.6, '#789a48', '#3a6236'], [230, 316, 62, -1.1, '#93b25c', '#4c7840'], [394, 262, 56, 1.2, '#86a850', '#46703c'], [420, 118, 44, 2.4, '#98b862', '#558046'], [130, 612, 50, 2.2, '#a0a850', '#6a7a3a']]) lobed(g, x, y, r, a, c, d);
  for (const [x, y, s, f] of [[214, 540, 34, 1], [300, 398, 30, -1], [356, 200, 28, -1], [92, 740, 30, 1]]) curl(g, x, y, s, f, '#6a8440');
  for (const [x, y, r] of [[250, 420, 17], [118, 520, 15], [362, 372, 14]]) { for (let i = 0; i < 5; i++) { const t = (i / 5) * TAU; g.fillStyle = i % 2 ? '#f2c232' : '#f7d45a'; g.beginPath(); g.ellipse(x + Math.cos(t) * r * 0.6, y + Math.sin(t) * r * 0.6, r * 0.62, r * 0.44, t, 0, TAU); g.fill(); g.strokeStyle = '#a8761c'; g.lineWidth = 1; g.stroke(); } g.fillStyle = '#c8861c'; g.beginPath(); g.arc(x, y, r * 0.24, 0, TAU); g.fill(); }
  // 패랭이꽃
  for (const [x, y, x2, y2] of [[440, 900, 430, 640], [466, 910, 480, 700], [420, 905, 384, 742]]) { stroke(g, [[x, y], [(x + x2) / 2 + 8, (y + y2) / 2], [x2, y2]], (t) => 4 - t * 2, '#5c7c40'); for (let i = 0; i < 4; i++) { const t = 0.25 + i * 0.18, a = x + (x2 - x) * t, b = y + (y2 - y) * t, f = i % 2 ? 1 : -1; stroke(g, [[a, b], [a + f * 22, b - 16], [a + f * 42, b - 14]], (u) => 6 * (1 - u), '#6c9048'); } }
  pink(g, 430, 632, 34, '#e0607a', '#a82848'); pink(g, 482, 694, 26, '#e88a96', '#b83a54'); pink(g, 382, 736, 24, '#d84a62', '#98203c');
  // 수박과 들쥐
  melon(g, 166, 850, 128, 104, -0.12, 1); melon(g, 352, 900, 78, 66, 0.2, 0);
  mouse(g, 268, 900, 1.05, -1); mouse(g, 88, 942, 0.95, 1, '#7a6e68');
  for (let i = 0; i < 26; i++) { const x = rr(10, w - 10), y = rr(948, 1012), f = rr(-1, 1); stroke(g, [[x, y], [x + f * 9, y - rr(12, 24)], [x + f * 20, y - rr(26, 52)]], (t) => 3.4 * (1 - t), i % 3 ? '#8a9a4a' : '#5f7a3e'); }
  butterfly(g, 118, 150, 1.55, 0.32, '#e88a3a', '#b8402a'); butterfly(g, 300, 86, 1.05, -0.4, '#5a86b8', '#2c4a78'); butterfly(g, 470, 440, 0.8, 0.7, '#f3ead0', '#d0a85a');
  g.save(); g.translate(330, 640); g.rotate(-0.3); g.fillStyle = '#c8362c'; g.beginPath(); g.ellipse(0, 0, 11, 9, 0, 0, TAU); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.4; g.stroke(); g.fillStyle = '#241612'; for (const [a, b] of [[-4, -3], [4, -2], [-3, 4], [5, 4]]) { g.beginPath(); g.arc(a, b, 1.8, 0, TAU); g.fill(); } g.restore();
  seal(g, 54, 56, 34);
}

// ---------------------------------------------------------------- 먹 산수
// 산 한 겹: 윗선을 먹으로 긋고 아래로 옅게 번진다. 바위 주름(준)을 친다
function peak(g, pts, w, h, top, ink, folds) {
  const P = [...pts, [pts[pts.length - 1][0], h], [pts[0][0], h]], y0 = Math.min(...pts.map((p) => p[1])); wash(g, () => poly(g, P), 0, y0, 0, y0 + (h - y0) * 0.72, [top, top.replace(/[\d.]+\)$/, '.05)'), 'rgba(240,238,230,0)']);
  for (let i = 0; i < folds; i++) { const j = 1 + Math.floor(R() * (pts.length - 2)), [x, y] = pts[j], l = rr(40, 200), f = rr(-0.5, 0.5); stroke(g, [[x + rr(-20, 20), y + rr(4, 40)], [x + f * l * 0.4, y + l * 0.5], [x + f * l, y + l]], (t) => rr(4, 9) * (1 - t) + 0.6, ink.replace(/[\d.]+\)$/, `${rr(0.08, 0.32).toFixed(2)})`), 0.55); }
  stroke(g, pts, (t) => 3.4 + 3 * Math.abs(Math.sin(t * 23)), ink, 0.12);
}
function pine(g, x, y, s, lean) {
  const T = [[x, y], [x + lean * 14 * s, y - 42 * s], [x - lean * 6 * s, y - 84 * s], [x + lean * 34 * s, y - 128 * s]]; stroke(g, T, (t) => (13 - t * 8) * s, 'rgba(26,28,34,.9)', 0.1);
  for (const [i, dx, dy, r] of [[1, 44, -14, 34], [1, -34, -30, 28], [2, 50, -6, 36], [2, -46, -4, 32], [3, 6, -14, 40], [3, 44, 4, 26]]) { const [bx, by] = T[i]; stroke(g, [[bx, by], [bx + dx * 0.6 * s * lean, by + dy * 0.4 * s], [bx + dx * s * lean, by + dy * s]], (t) => 5 * s * (1 - t * 0.6), 'rgba(26,28,34,.85)'); const cx = bx + dx * s * lean, cy = by + dy * s; for (let k = 0; k < 74; k++) { const a = Math.PI + (k / 74) * Math.PI, q = r * s * rr(0.6, 1.12); g.strokeStyle = `rgba(20,24,30,${rr(0.3, 0.85).toFixed(2)})`; g.lineWidth = rr(0.8, 1.7); g.beginPath(); g.moveTo(cx + rr(-7, 7) * s, cy + rr(0, 4)); g.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q * 0.5); g.stroke(); } }
}
function warrior(g, x, y, s, f, bow) {
  g.save(); g.translate(x, y); g.scale(f * s, s); const K = 'rgba(18,20,26,.95)';
  stroke(g, [[-7, 0], [-4, -16], [0, -28]], 6, K); stroke(g, [[11, 0], [6, -15], [0, -28]], 6, K); stroke(g, [[0, -26], [2, -40], [3, -52]], (t) => 16 - t * 5, K); g.fillStyle = K; g.beginPath(); g.arc(5, -60, 6, 0, TAU); g.fill(); g.beginPath(); g.ellipse(5, -64, 14, 3.2, 0.1, 0, TAU); g.fill(); g.beginPath(); g.ellipse(5, -68, 6, 5, 0, 0, TAU); g.fill();
  if (bow) { stroke(g, [[24, -72], [35, -50], [22, -26]], 2.6, K); g.strokeStyle = K; g.lineWidth = 0.9; g.beginPath(); g.moveTo(24, -72); g.lineTo(6, -49); g.lineTo(22, -26); g.stroke(); stroke(g, [[3, -48], [30, -49]], 3.4, K); } else { stroke(g, [[3, -46], [18, -52], [24, -58]], 4.4, K); stroke(g, [[22, -56], [44, -86], [52, -102]], (t) => 3.6 * (1 - t * 0.7), K); stroke(g, [[0, -30], [-14, -22], [-24, -10]], (t) => 7 * (1 - t), K, 0.4); }
  g.restore();
}
function inkwar(g, w, h) {
  paper(g, w, h, '#efece2', ['rgba(206,204,196,.20)', 'rgba(255,255,250,.28)', 'rgba(170,166,154,.07)'], 23);
  const ridge = (x0, x1, y, amp, n, sharp) => { const p = []; for (let i = 0; i <= n; i++) { const t = i / n; p.push([x0 + (x1 - x0) * t, y - Math.pow(Math.abs(Math.sin(t * 5.3 + y)), sharp) * amp + rr(-9, 9)]); } return p; };
  peak(g, ridge(-20, w + 20, 330, 170, 16, 1.6), w, h * 0.55, 'rgba(120,128,136,.34)', 'rgba(90,98,108,.34)', 8); peak(g, [[120, 520], [170, 330], [206, 168], [236, 132], [266, 176], [286, 268], [330, 372], [372, 470], [420, 540]], w, h * 0.66, 'rgba(74,82,92,.55)', 'rgba(38,42,50,.75)', 46);
  // 폭포
  stroke(g, [[246, 214], [250, 330], [242, 430], [250, 540]], (t) => 9 + t * 8, 'rgba(246,244,238,.95)'); for (const d of [-7, 1, 8]) stroke(g, [[246 + d, 220], [250 + d, 330], [242 + d * 1.4, 430], [250 + d * 1.6, 530]], 1.2, 'rgba(90,96,106,.6)', 0.5);
  // 안개
  for (const [y, a] of [[560, 0.95], [505, 0.5], [630, 0.75]]) for (let i = 0; i < 9; i++) { const x = rr(-30, w + 30), r = rr(70, 150), k = g.createRadialGradient(x, y, 0, x, y, r); k.addColorStop(0, `rgba(241,239,231,${a})`); k.addColorStop(1, 'rgba(241,239,231,0)'); g.save(); g.scale(1, 0.42); g.translate(0, y / 0.42 - y); g.fillStyle = k; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); }
  // 양쪽 벼랑과 솔
  peak(g, [[-30, 560], [30, 500], [78, 520], [120, 560], [146, 640], [158, 760], [150, 880], [186, 1010]], w, h * 1.12, 'rgba(34,38,46,.86)', 'rgba(16,18,24,.92)', 58); peak(g, [[330, 1010], [352, 900], [346, 800], [372, 700], [410, 650], [462, 636], [540, 660]], w, h * 1.12, 'rgba(40,44,52,.82)', 'rgba(16,18,24,.92)', 50);
  pine(g, 92, 536, 1.25, 1); pine(g, 446, 646, 0.95, -1);
  // 떨어지다 멎은 바위들과 화살
  for (const [x, y, r] of [[214, 690, 26], [282, 742, 21], [232, 800, 30], [296, 858, 23], [250, 922, 27]]) { const P = []; for (let i = 0; i < 9; i++) { const t = (i / 9) * TAU; P.push([x + Math.cos(t) * r * rr(0.8, 1.15), y + Math.sin(t) * r * rr(0.55, 0.8)]); } wash(g, () => poly(g, P), x, y - r, x, y + r, ['rgba(150,156,164,.9)', 'rgba(38,42,50,.95)']); stroke(g, [...P, P[0]], (t) => 2 + 2.4 * Math.abs(Math.sin(t * 9)), 'rgba(16,18,24,.95)'); for (let i = 0; i < 3; i++) stroke(g, [[x + rr(-r, r) * 0.6, y - r * 0.8], [x + rr(-r, r) * 0.6, y - r * 0.8 - rr(16, 40)]], 1.4, 'rgba(60,66,76,.45)', 0.5); }
  warrior(g, 74, 502, 0.78, 1, false); warrior(g, 418, 648, 0.86, -1, true);
  for (const [x, y] of [[340, 596], [286, 612], [214, 598]]) { stroke(g, [[x, y], [x - 38, y + 3]], 1.9, 'rgba(18,20,26,.9)'); stroke(g, [[x + 2, y - 3], [x - 5, y], [x + 2, y + 3]], 1.6, 'rgba(18,20,26,.8)'); }
  // 정자
  g.save(); g.translate(250, 566); g.scale(0.9, 0.9); for (const x of [-20, -7, 7, 20]) stroke(g, [[x, 0], [x, -24]], 2.4, 'rgba(18,20,26,.8)'); stroke(g, [[-38, -20], [-18, -28], [0, -46], [18, -28], [38, -20]], 5.4, 'rgba(18,20,26,.9)'); stroke(g, [[-26, 1], [26, 1]], 3, 'rgba(18,20,26,.8)'); g.restore();
  for (const [x, y, s] of [[352, 250, 1], [386, 232, 0.8], [330, 226, 0.7]]) stroke(g, [[x - 14 * s, y - 5 * s], [x, y], [x + 15 * s, y - 7 * s]], 2.3 * s, 'rgba(30,34,42,.8)');
  seal(g, w - 50, 60, 36);
}

// ---------------------------------------------------------------- 금빛 밤
function goldnight(g, w, h) {
  paper(g, w, h, '#142044', ['rgba(36,58,112,.24)', 'rgba(8,14,36,.24)', 'rgba(60,84,140,.08)'], 37);
  const G1 = 'rgba(236,196,104,.95)', G2 = 'rgba(214,168,74,.6)', G3 = 'rgba(255,226,150,.95)', ln = (p, a = 1.8, c = G1) => stroke(g, p, a, c, 0.05);
  // 달과 달무리, 구름
  const m = g.createRadialGradient(350, 170, 40, 350, 170, 230); m.addColorStop(0, 'rgba(255,226,150,.34)'); m.addColorStop(1, 'rgba(255,226,150,0)'); g.fillStyle = m; g.fillRect(0, 0, w, 420); g.beginPath(); g.arc(350, 170, 66, 0, TAU); g.fillStyle = '#f2d68c'; g.fill(); g.strokeStyle = '#fff2c4'; g.lineWidth = 2; g.stroke();
  for (const [x, y, s, f] of [[170, 196, 1.2, 1], [430, 246, 1, -1], [86, 320, 0.8, 1]]) for (const [dy, l] of [[0, 1], [14, 0.72], [28, 1.15]]) { const p = [[x - 70 * s * l * f, y + dy], [x, y + dy - 4], [x + 64 * s * l * f, y + dy]]; ln(p, 2.6); const q = []; for (let i = 0; i <= 14; i++) { const t = i / 14 * TAU * 0.9; q.push([x + (64 * l + Math.sin(t) * 11) * s * f, y + dy - 11 * s + Math.cos(t) * 11 * s]); } ln(q, 2); }
  for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(255,232,170,${rr(0.25, 0.9).toFixed(2)})`; g.beginPath(); g.arc(rr(0, w), rr(0, 470), rr(0.7, 2.1), 0, TAU); g.fill(); }
  // 먼 산: 금선만 겹겹이
  for (const [y, a, k] of [[470, 74, 0.5], [512, 56, 0.75]]) { const p = []; for (let i = 0; i <= 26; i++) { const t = i / 26; p.push([t * w, y - Math.abs(Math.sin(t * 6.1 + k * 7)) * a]); } for (let j = 0; j < 4; j++) ln(p.map(([x, v]) => [x, v + j * 9]), 2 - j * 0.35, `rgba(224,180,88,${(0.75 - j * 0.17) * k})`); }
  // 기와집: 겹지붕과 문살, 문 안의 불빛
  g.save(); g.translate(256, 640); const roof = (y, W, H) => { const P = [[-W, y], [-W * 0.62, y - H * 0.55], [-W * 0.36, y - H], [W * 0.36, y - H], [W * 0.62, y - H * 0.55], [W, y], [W * 0.6, y - H * 0.16], [0, y - H * 0.1], [-W * 0.6, y - H * 0.16]]; poly(g, P); g.fillStyle = '#0e1836'; g.fill(); for (let i = -11; i <= 11; i++) { const u = i / 11; ln([[u * W * 0.36, y - H], [u * W * 0.66, y - H * 0.5], [u * W * 0.9, y - H * 0.13]], 1.3, G2); } ln([[-W - 8, y - 9], [-W * 0.62, y - H * 0.5], [-W * 0.36, y - H], [W * 0.36, y - H], [W * 0.62, y - H * 0.5], [W + 8, y - 9]], 4.2); ln([[-W - 8, y - 9], [-W * 0.6, y - H * 0.13], [0, y - H * 0.07], [W * 0.6, y - H * 0.13], [W + 8, y - 9]], 3.2); };
  g.fillStyle = '#0c1530'; g.fillRect(-124, -90, 248, 92); const L = g.createRadialGradient(0, -40, 4, 0, -40, 96); L.addColorStop(0, 'rgba(255,190,96,.95)'); L.addColorStop(1, 'rgba(255,150,60,0)'); g.fillStyle = L; g.fillRect(-124, -90, 248, 92); g.fillStyle = '#ffdf9c'; g.fillRect(-30, -74, 60, 74); for (const x of [-124, -80, -36, 36, 80, 124]) ln([[x, 0], [x, -92]], 4); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) ln([[s * 42, -14 - i * 19], [s * 118, -14 - i * 19]], 1.2, G2); g.fillStyle = 'rgba(40,24,20,.92)'; g.beginPath(); g.ellipse(0, -22, 18, 22, 0, 0, TAU); g.fill(); g.beginPath(); g.arc(0, -50, 9, 0, TAU); g.fill(); g.beginPath(); g.ellipse(0, -56, 19, 3.4, 0, 0, TAU); g.fill(); roof(-84, 170, 74); ln([[-140, 2], [140, 2]], 5); ln([[-150, 10], [150, 10]], 3, G2); g.restore();
  // 물결
  for (let r = 0; r < 15; r++) for (let i = -1; i < 9; i++) { const x = i * 64 + (r % 2) * 32, y = 712 + r * 22, a = 0.16 + r * 0.02; for (const q of [30, 20, 10]) { g.strokeStyle = `rgba(224,180,88,${a})`; g.lineWidth = 1.2; g.beginPath(); g.arc(x, y + 24, q, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); } }
  // 징검널 다리와 등불 든 사람
  const E = g.createRadialGradient(214, 852, 6, 214, 852, 124); E.addColorStop(0, 'rgba(255,196,104,.85)'); E.addColorStop(0.5, 'rgba(255,160,70,.32)'); E.addColorStop(1, 'rgba(255,150,60,0)'); g.fillStyle = E; g.fillRect(60, 700, 310, 300);
  for (let i = 0; i < 9; i++) { const t = i / 8, x = 150 + t * 120, y = 978 - t * 250, s = 1 - t * 0.55; g.save(); g.translate(x, y); g.rotate(-0.16); g.globalAlpha = i > 1 && i < 7 ? 1 : 0.32; g.fillStyle = '#a8502c'; g.fillRect(-46 * s, -8 * s, 92 * s, 15 * s); g.strokeStyle = G3; g.lineWidth = 1.8; g.strokeRect(-46 * s, -8 * s, 92 * s, 15 * s); g.restore(); }
  g.save(); g.translate(198, 868); stroke(g, [[-6, 0], [-3, -18], [0, -30]], 7, '#f3e6c4'); stroke(g, [[8, 0], [5, -18], [0, -30]], 7, '#f3e6c4'); stroke(g, [[0, -24], [0, -40], [1, -56]], (t) => 24 - t * 9, '#c8403a'); g.fillStyle = '#f2c8a4'; g.beginPath(); g.arc(1, -64, 7.5, 0, TAU); g.fill(); g.fillStyle = '#1c1a26'; g.beginPath(); g.arc(1, -67, 8, Math.PI, TAU); g.fill(); g.beginPath(); g.arc(1, -76, 4, 0, TAU); g.fill(); stroke(g, [[4, -50], [18, -46], [26, -52]], 5, '#c8403a'); stroke(g, [[24, -46], [30, -76]], 2.2, G1); g.fillStyle = '#fff0c0'; g.beginPath(); g.ellipse(32, -38, 9, 11, 0, 0, TAU); g.fill(); g.strokeStyle = '#d8402f'; g.lineWidth = 2.4; g.stroke(); g.restore();
  for (const [x, y, s] of [[410, 800, 1.1], [446, 908, 1.4], [62, 760, 0.9], [360, 984, 1.2]]) { for (let i = 0; i < 7; i++) { const a = Math.PI + (i / 6) * Math.PI, q = 26 * s; const px = x + Math.cos(a) * q, py = y + Math.sin(a) * q * 0.8; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a - 0.35) * q * 0.8, y + Math.sin(a - 0.35) * q * 0.7, px, py); g.quadraticCurveTo(x + Math.cos(a + 0.35) * q * 0.8, y + Math.sin(a + 0.35) * q * 0.7, x, y); g.fillStyle = 'rgba(20,32,70,.9)'; g.fill(); g.strokeStyle = G1; g.lineWidth = 1.5; g.stroke(); } ln([[x - 34 * s, y + 3], [x, y + 9], [x + 34 * s, y + 3]], 2); }
  for (let i = 0; i < 16; i++) { const x = rr(260, 480), y = rr(560, 860), k = g.createRadialGradient(x, y, 0, x, y, 11); k.addColorStop(0, 'rgba(226,255,150,.95)'); k.addColorStop(1, 'rgba(190,240,110,0)'); g.fillStyle = k; g.fillRect(x - 11, y - 11, 22, 22); }
  seal(g, 48, 58, 34);
}
// 아직 마르지 않은 폭: 밑그림만 어렴풋하다
function unborn(g, w, h, n) {
  paper(g, w, h, '#e9dec4', ['rgba(208,184,140,.20)', 'rgba(255,248,228,.26)', 'rgba(180,150,104,.08)'], 50 + n);
  const c = 'rgba(96,84,72,.17)', L = (p, a = 4) => stroke(g, p, a, c, 0.35);
  if (n % 5 === 0) for (let i = 0; i < 4; i++) L([[40 + i * 20, 900], [120 + i * 60, 620 - i * 60], [160 + i * 80, 340 - i * 40]], 7);
  else if (n % 5 === 1) for (let i = 0; i < 5; i++) L([[-10, 560 + i * 70], [160, 500 + i * 74], [330, 590 + i * 66], [530, 530 + i * 70]], 5);
  else if (n % 5 === 2) { const p = []; for (let i = 0; i <= 30; i++) p.push([256 + Math.cos(i / 30 * TAU) * 130, 380 + Math.sin(i / 30 * TAU) * 130]); L(p, 6); L([[60, 860], [200, 700], [300, 760], [470, 640]], 7); }
  else if (n % 5 === 3) { L([[256, 940], [240, 700], [276, 480], [250, 240]], 12); for (let i = 0; i < 6; i++) L([[256, 780 - i * 90], [256 + (i % 2 ? 150 : -150), 700 - i * 90]], 6); }
  else for (let i = 0; i < 6; i++) L([[60, 960], [100 + i * 50, 700], [90 + i * 70, 420 - i * 30]], 4);
  // 번져 있는 먹 자국
  for (let i = 0; i < 3; i++) { const x = rr(90, w - 90), y = rr(200, h - 200), q = rr(50, 120), k = g.createRadialGradient(x, y, 0, x, y, q); k.addColorStop(0, 'rgba(70,66,70,.20)'); k.addColorStop(0.8, 'rgba(70,66,70,.09)'); k.addColorStop(1, 'rgba(70,66,70,0)'); g.fillStyle = k; g.fillRect(x - q, y - q, q * 2, q * 2); }
}
const DRAW = [garden, inkwar, goldnight];

export function panelArt(n) {
  let c = cache.get(n);
  if (!c) { c = document.createElement('canvas'); c.width = ART_W; c.height = ART_H; const g = c.getContext('2d'); g.lineCap = g.lineJoin = 'round'; if (DRAW[n]) DRAW[n](g, ART_W, ART_H); else unborn(g, ART_W, ART_H, n); cache.set(n, c); }
  return c;
}
export function panelUrl(n) { if (!urls.has(n)) urls.set(n, panelArt(n).toDataURL('image/jpeg', 0.86)); return urls.get(n); }

// ---------------------------------------------------------------- 무대를 두른 먼 그림. 가로로 긴 한 장을 두 번 이어 감는다(양 끝이 맞물린다). 땅과 만나는 줄은 아래에서 0.18 쯤
const SW = 2048, SH = 512, HOR = SH * 0.82;
const long = (draw) => { const c = document.createElement('canvas'); c.width = SW; c.height = SH; const g = c.getContext('2d'); g.lineCap = g.lineJoin = 'round'; draw(g); return c; };
const tile = (g, fn) => { for (const o of [-SW, 0, SW]) { g.save(); g.translate(o, 0); fn(g); g.restore(); } };
export const gardenScroll = () => long((g) => {
  const P = '#ecdcb8'; paper(g, SW, SH, P, ['rgba(220,192,140,.10)', 'rgba(255,246,220,.16)'], 5); const spots = [];
  for (let i = 0; i < 26; i++) spots.push([rr(0, SW), rr(0.5, 1), rr(0, 1), R()]);
  tile(g, () => {
    // 멀리 비치는 큰 풀과 꽃: 옅은 물감으로만
    for (const [x, s, a, k] of spots) { const y = HOR + 30, h = 190 + s * 190; g.globalAlpha = 0.2 + a * 0.16; R = seeded(Math.floor(k * 9999) + 3); stroke(g, [[x, y], [x + (k - 0.5) * 60, y - h * 0.5], [x + (k - 0.5) * 130, y - h]], (t) => 11 - t * 6, '#8a9a58'); for (let i = 0; i < 6; i++) { const t = 0.15 + i * 0.13, X = x + (k - 0.5) * 130 * t, Y = y - h * t, f = i % 2 ? 1 : -1; stroke(g, [[X, Y], [X + f * 46, Y - 34], [X + f * 96, Y - 22]], (u) => 20 * Math.sin(Math.PI * Math.min(1, u + 0.15)), i % 3 ? '#a3ae6c' : '#8a9a58'); }
      const X = x + (k - 0.5) * 130, Y = y - h, q = 30 + s * 26, c = ['#e2a08a', '#d98c8c', '#e8c47c', '#c8a8c8'][Math.floor(k * 4)]; for (let i = 0; i < 6; i++) { const t = i / 6 * TAU; g.fillStyle = c; g.beginPath(); g.ellipse(X + Math.cos(t) * q * 0.62, Y + Math.sin(t) * q * 0.62, q * 0.6, q * 0.4, t, 0, TAU); g.fill(); } g.fillStyle = '#f6e6b0'; g.beginPath(); g.arc(X, Y, q * 0.26, 0, TAU); g.fill(); }
    g.globalAlpha = 0.34; butterfly(g, 420, 120, 1.3, 0.4, '#e0a070', '#c88058'); butterfly(g, 1160, 90, 0.9, -0.5, '#9ab0c0', '#7890a8'); butterfly(g, 1700, 160, 1.1, 0.2, '#e8d4a0', '#d0b070'); g.globalAlpha = 1;
  });
  const f = g.createLinearGradient(0, 0, 0, SH); f.addColorStop(0, 'rgba(236,220,184,.75)'); f.addColorStop(0.35, 'rgba(236,220,184,0)'); f.addColorStop(0.62, 'rgba(236,220,184,.1)'); f.addColorStop(0.84, 'rgba(236,220,184,1)'); f.addColorStop(1, 'rgba(236,220,184,1)'); g.fillStyle = f; g.fillRect(0, 0, SW, SH);
});
// 먹은 1 - 밝기로 읽는다. 흰 바탕이 곧 종이다
export const inkScroll = () => long((g) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, SW, SH); R = seeded(41);
  const mist = (y, a, n) => { const L = Array.from({ length: n }, () => [rr(0, SW), rr(140, 330), rr(0.6, 1)]); tile(g, () => { for (const [x, r, k] of L) { g.save(); g.translate(x, y); g.scale(1, 0.24); const q = g.createRadialGradient(0, 0, 0, 0, 0, r); q.addColorStop(0, `rgba(255,255,255,${a * k})`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(-r, -r, r * 2, r * 2); g.restore(); } }); };
  const range = (y, amp, top, ink, seed, folds) => {      // 봉우리 여럿이 겹친 산줄기
    R = seeded(seed); const K = Array.from({ length: 7 }, (_, i) => [i / 7 * SW + rr(-70, 70), rr(0.45, 1), rr(70, 150)]), H = (x) => { let v = 0; for (const [c, h, w] of K) for (const o of [-SW, 0, SW]) { const d = (x - c - o) / w; v = Math.max(v, h * Math.exp(-Math.pow(Math.abs(d), 1.5))); } return v; };
    const pts = []; for (let i = 0; i <= 150; i++) { const x = i / 150 * SW; pts.push([x, y - H(x) * amp + (i % 150 ? rr(-5, 5) : 0)]); } const P = [...pts, [SW, SH], [0, SH]];
    wash(g, () => poly(g, P), 0, y - amp, 0, y + 30, [top, top.replace(/[\d.]+\)$/, '.12)'), 'rgba(255,255,255,0)']);
    for (let i = 0; i < folds; i++) { const j = 2 + Math.floor(R() * 146), [a, b] = pts[j], l = rr(30, 130), f = rr(-0.4, 0.4); if (b > y - amp * 0.25) continue; stroke(g, [[a + rr(-14, 14), b + rr(4, 26)], [a + f * l * 0.4, b + l * 0.5], [a + f * l, b + l]], (t) => rr(3, 7) * (1 - t) + 0.5, ink.replace(/[\d.]+\)$/, `${rr(0.06, 0.26).toFixed(2)})`), 0.5); }
    stroke(g, pts, (t) => 2.4 + 2 * Math.abs(Math.sin(t * 61)), ink, 0.1);
  };
  range(HOR - 10, 330, 'rgba(120,126,134,.34)', 'rgba(90,96,104,.4)', 3, 40); mist(HOR - 60, 0.95, 12); range(HOR + 10, 230, 'rgba(70,76,84,.5)', 'rgba(40,44,52,.62)', 8, 110); mist(HOR - 14, 1, 16); mist(HOR + 26, 1, 18);
  R = seeded(6); for (const [x, y, s] of [[640, 120, 1], [690, 100, 0.8], [736, 126, 0.7], [1500, 90, 0.9], [1556, 112, 0.7]]) stroke(g, [[x - 18 * s, y - 7 * s], [x, y], [x + 19 * s, y - 9 * s]], 2.8 * s, 'rgba(30,34,42,.7)');
  const f = g.createLinearGradient(0, HOR - 70, 0, SH); f.addColorStop(0, 'rgba(255,255,255,0)'); f.addColorStop(0.62, 'rgba(255,255,255,1)'); f.addColorStop(1, 'rgba(255,255,255,1)'); g.fillStyle = f; g.fillRect(0, HOR - 70, SW, SH - HOR + 70);
});
export const goldScroll = () => long((g) => {
  R = seeded(77); const k = g.createLinearGradient(0, 0, 0, SH); k.addColorStop(0, '#0b1432'); k.addColorStop(0.55, '#152450'); k.addColorStop(0.84, '#101b3e'); k.addColorStop(1, '#0a1230'); g.fillStyle = k; g.fillRect(0, 0, SW, SH);
  const G1 = 'rgba(236,196,104,.95)', G2 = 'rgba(214,168,74,.5)', star = Array.from({ length: 210 }, () => [rr(0, SW), Math.pow(R(), 1.3) * HOR * 0.85, rr(0.6, 2.2), rr(0.25, 0.95)]);
  for (const [x, y, r, a] of star) { g.fillStyle = `rgba(255,232,170,${a.toFixed(2)})`; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); if (r > 1.9) { g.strokeStyle = `rgba(255,232,170,${(a * 0.5).toFixed(2)})`; g.lineWidth = 0.8; g.beginPath(); g.moveTo(x - 7, y); g.lineTo(x + 7, y); g.moveTo(x, y - 7); g.lineTo(x, y + 7); g.stroke(); } }
  const mx = 1150, my = 128; const m = g.createRadialGradient(mx, my, 30, mx, my, 250); m.addColorStop(0, 'rgba(255,226,150,.36)'); m.addColorStop(1, 'rgba(255,226,150,0)'); g.fillStyle = m; g.fillRect(mx - 250, 0, 500, 380); g.beginPath(); g.arc(mx, my, 58, 0, TAU); g.fillStyle = '#f4d98e'; g.fill(); g.strokeStyle = '#fff2c4'; g.lineWidth = 2; g.stroke(); g.fillStyle = 'rgba(214,168,74,.32)'; for (const [a, b, r] of [[-18, -12, 13], [14, 10, 17], [-8, 24, 9], [24, -22, 7]]) { g.beginPath(); g.arc(mx + a, my + b, r, 0, TAU); g.fill(); }
  // 여의 머리 같은 구름 띠
  const cloud = (x, y, s, f) => { for (const [dy, l] of [[0, 1], [15, 0.66], [30, 1.2]]) { stroke(g, [[x - 96 * s * l * f, y + dy * s], [x, y + dy * s - 5], [x + 88 * s * l * f, y + dy * s]], 2.6, G1, 0.05); const q = []; for (let i = 0; i <= 18; i++) { const t = i / 18 * TAU * 1.15, r = 14 * s * (1 - i / 18 * 0.5); q.push([x + 88 * s * l * f + Math.sin(t) * r * f, y + dy * s - 14 * s + Math.cos(t) * r]); } stroke(g, q, 2, G1, 0.05); } };
  tile(g, () => { R = seeded(9); for (const [x, y, s, f] of [[960, 170, 1.2, 1], [1330, 92, 0.9, -1], [560, 110, 1, -1], [180, 190, 1.2, 1], [1720, 170, 1.1, 1]]) cloud(x, y, s, f);
    for (const [y, a, n, d] of [[HOR - 18, 130, 5, 0.42], [HOR + 6, 84, 8, 0.7]]) { const H = (x) => y - Math.abs(Math.sin(x / SW * Math.PI * n)) ** 1.4 * a * (0.7 + 0.3 * Math.sin(x / SW * TAU * 3 + n)), P = []; for (let i = 0; i <= 170; i++) P.push([i / 170 * SW, H(i / 170 * SW)]); poly(g, [...P, [SW, SH], [0, SH]]); g.fillStyle = `rgba(14,24,56,${d + 0.25})`; g.fill(); for (let j = 0; j < 4; j++) stroke(g, P.map(([u, v]) => [u, v + j * 8]), 2.1 - j * 0.4, `rgba(224,180,88,${((0.85 - j * 0.2) * d).toFixed(2)})`, 0.06); } });
  const f = g.createLinearGradient(0, HOR - 40, 0, SH); f.addColorStop(0, 'rgba(11,20,46,0)'); f.addColorStop(0.7, 'rgba(11,20,46,1)'); f.addColorStop(1, 'rgba(11,20,46,1)'); g.fillStyle = f; g.fillRect(0, HOR - 40, SW, SH - HOR + 40); void G2;
});

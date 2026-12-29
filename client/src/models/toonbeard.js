// 만화 얼굴의 수염. 얼굴 그림(toonskin.js)에 그리고, 턱에서 늘어지는 털은 models/hats.js 의 realBeard 가 가닥으로 붙인다.
//   좌표는 얼굴 그림의 자리에서 입 가운데를 (0, 0)으로 둔 것. 오른쪽 반만 적고 왼쪽은 되비춘다. 아래가 +y
const PI = Math.PI, rnd = (n) => () => (n = (n * 16807) % 2147483647) / 2147483647, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// 윗선: 귀 앞(구레나룻)에서 볼을 지나 입가로. 아래는 턱 밑까지 이어진다
const LINE = {
  full: [[0.385, -0.27], [0.345, -0.17], [0.305, -0.06], [0.255, 0.008], [0.185, 0.046], [0.125, 0.054], [0.086, 0.034], [0.062, 0.046], [0.03, 0.036], [0, 0.034]],
  bushy: [[0.385, -0.27], [0.335, -0.2], [0.28, -0.12], [0.225, -0.05], [0.165, -0.006], [0.115, 0.006], [0.088, 0.02], [0.064, 0.04], [0.03, 0.036], [0, 0.034]],
  strap: [[0.385, -0.27], [0.352, -0.18], [0.325, -0.08], [0.29, -0.01], [0.23, 0.045], [0.15, 0.076], [0.08, 0.088], [0, 0.09]],
  chin: [[0.066, 0.2], [0.07, 0.12], [0.058, 0.082], [0.034, 0.066], [0, 0.062]],
  ring: [[0.09, 0.2], [0.098, 0.11], [0.094, 0.05], [0.088, 0.004], [0.074, -0.006], [0.066, 0.02], [0.056, 0.05], [0.03, 0.05], [0, 0.046]],
};
// 콧수염의 가운데 줄과 굵기
const MUS = {
  plain: [[[0.006, -0.032], [0.03, -0.033], [0.058, -0.014], [0.076, 0.012]], (t) => 0.021 * Math.sin(PI * Math.min(1, 0.2 + 0.8 * t)) + 0.0015],
  thin: [[[0.007, -0.023], [0.03, -0.025], [0.05, -0.016], [0.066, -0.002]], (t) => 0.0085 * Math.sin(PI * Math.min(1, 0.25 + 0.75 * t)) + 0.0012],
  drop: [[[0.005, -0.033], [0.034, -0.036], [0.072, -0.012], [0.088, 0.032], [0.083, 0.082]], (t) => 0.02 * Math.sin(PI * Math.min(1, 0.24 + 0.76 * t)) ** 0.8 + 0.001],
  curl: [[[0.004, -0.031], [0.034, -0.028], [0.07, -0.012], [0.104, -0.022], [0.112, -0.052], [0.094, -0.058]], (t) => 0.021 * Math.sin(PI * Math.min(1, 0.3 + 0.7 * t)) + 0.0012],
  wide: [[[0.004, -0.034], [0.034, -0.035], [0.066, -0.012], [0.09, 0.026]], (t) => 0.029 * Math.sin(PI * Math.min(1, 0.22 + 0.74 * t)) + 0.002],
};
// 차례는 shared/face.js 의 beard. mus 콧수염, line 뺨과 턱, soul 아랫입술 밑, side 구레나룻만, dots 자국, a 바탕의 짙기(1 이면 살이 비치지 않는다), hair 겉에 긋는 털의 양
const KIND = [null, { mus: 'plain' }, { mus: 'plain', line: 'full' }, { dots: 1 }, { mus: 'plain', line: 'full', a: 0.42, hair: 1.5, soul: 1 }, { mus: 'drop' }, { line: 'chin', soul: 1 }, { mus: 'plain', line: 'ring' }, { side: 1 }, { line: 'strap' },
  { mus: 'wide', line: 'bushy', soul: 1 }, { mus: 'drop', line: 'full', soul: 1 }, { soul: 1.35 }, { mus: 'thin' }, { mus: 'thin', line: 'chin', a: 0.9, narrow: 0.62 }, { mus: 'curl' }];
export const BEARDS = KIND.length;

const spline = (P, n) => { const o = [], m = P.length - 1; for (let i = 0; i <= n; i++) { const t = (i / n) * m, k = Math.min(m - 1, Math.floor(t)), u = t - k, a = P[Math.max(0, k - 1)], b = P[k], c = P[k + 1], d = P[Math.min(m, k + 2)]; o.push([0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * u + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * u * u + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * u ** 3))); } return o; };
const poly = (g, P) => { g.beginPath(); P.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fill(); };
const inside = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i][1] > y !== P[j][1] > y && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
// 털 한 올: 뿌리 (x, y)에서 a 쪽으로 l 만큼, 끝이 가늘다
const hair = (g, x, y, a, l, w, bend = 0) => { const dx = Math.cos(a), dy = Math.sin(a), m = [x + dx * l * 0.5 - dy * bend * l, y + dy * l * 0.5 + dx * bend * l], e = [x + dx * l, y + dy * l]; g.beginPath(); g.moveTo(x - dy * w, y + dx * w); g.quadraticCurveTo(m[0] - dy * w, m[1] + dx * w, e[0], e[1]); g.quadraticCurveTo(m[0] + dy * w, m[1] - dx * w, x + dy * w, y - dx * w); g.fill(); };

// g 의 원점은 입 가운데. o: { kind, col 수염빛, hi 밝은 올, deep 진하기 -1~1, size 크기 -1~1, al(색, 짙기) }
export function drawBeard(g, o) {
  const K = KIND[o.kind]; if (!K) return; const R = rnd(911 + o.kind * 37), D = 1 + o.deep * (o.deep < 0 ? 0.62 : 0.45), Z = 1 + o.size * (o.size < 0 ? 0.4 : 0.45), ink = (a) => o.al(o.col, clamp(a * D, 0, 1)), lit = o.al(o.hi, clamp(0.5 * D, 0, 0.7)), A = K.a || 0.97, soft = A * D < 0.7;
  if (K.dots) {                                                                    // 면도한 자국
    for (const [y, rx, ry, a] of [[0.045, 0.16, 0.06, 0.2], [-0.03, 0.09, 0.025, 0.16]]) { g.save(); g.translate(0, y); g.scale(rx * Z, ry * Z); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, ink(a)); q.addColorStop(0.55, ink(a * 0.45)); q.addColorStop(1, ink(0)); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); }
    g.fillStyle = ink(0.4); for (let i = 0; i < 360; i++) { const x = (R() - 0.5) * 0.36 * Z, y = -0.045 + R() * 0.13; if (Math.abs(x) < 0.06 && Math.abs(y) < 0.018) continue; if (y < 0 && Math.abs(x) > 0.1 + (y + 0.045) * 2) continue; g.beginPath(); g.arc(x, y, 0.0014, 0, 7); g.fill(); } return;
  }
  // 한 덩이: 바탕을 칠하고, 안에는 밝고 어두운 올을, 가장자리에는 삐져나온 올을 긋는다. way(x, y): 털이 눕는 쪽
  const mass = (P, edge, way, n, l) => {
    g.fillStyle = ink(A); poly(g, P); const xs = P.map((p) => p[0]), ys = P.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.min(0.2, Math.max(...ys));
    for (let i = 0, m = Math.round(n * (K.hair || 1)); i < m; i++) { const x = x0 + R() * (x1 - x0), y = y0 + R() * (y1 - y0); if (!inside(P, x, y)) continue; g.fillStyle = soft ? ink(0.75) : i % 3 ? lit : ink(1); hair(g, x, y, way(x, y) + (R() - 0.5) * 0.5, l * (0.7 + R() * 0.6), 0.0011, (R() - 0.5) * 0.25); }
    g.fillStyle = ink(soft ? Math.min(0.85, A * 1.6) : A); edge.forEach(([x, y], i) => { if (i % 2) return; const a = way(x, y); hair(g, x - Math.cos(a) * l * 0.35, y - Math.sin(a) * l * 0.35, a + (R() - 0.5) * 0.7, l * (0.8 + R() * 0.7), 0.0019, (R() - 0.5) * 0.3); });
  };
  const down = (x, y) => PI / 2 + clamp(x * 3.2, -0.75, 0.75) * (y > 0.03 ? 1 : 0.35);           // 볼에서는 아래로, 턱에서는 가운데로 모인다
  if (K.line) {
    const w = K.line === 'chin' ? (K.narrow || 1) * Z : 1, L = spline(LINE[K.line].map(([x, y]) => [x * w, K.line === 'chin' ? 0.1 + (y - 0.1) * (0.6 + 0.4 * Z) : y - (K.line === 'strap' || K.line === 'ring' ? 0 : (Z - 1) * 0.045 * Math.min(1, x / 0.1))]), 40), top = [...L.map(([x, y]) => [-x, y]), ...L.slice(0, -1).reverse()], P = K.line === 'chin' || K.line === 'ring' ? top : [...top, [0.42, 0.25], [0.3, 0.6], [-0.3, 0.6], [-0.42, 0.25]];
    mass(P, top, down, K.line === 'chin' ? 70 : 300, 0.02);
  }
  if (K.side) for (const s of [-1, 1]) { const P = spline([[0.4, -0.27], [0.352, -0.21], [0.325, -0.09], [0.292 - 0.03 * (Z - 1), 0.0 + 0.05 * (Z - 1)], [0.262 - 0.06 * (Z - 1), 0.045 + 0.05 * (Z - 1)], [0.34, 0.08], [0.43, 0.02]], 30).map(([x, y]) => [x * s, y]); mass(P, P.slice(4, 22), (x, y) => PI / 2 + s * 0.25, 110, 0.02); }
  if (K.soul) { const w = 0.02 * K.soul * Z, h = 0.03 * K.soul * Z, P = spline([[-w, 0.036], [-w * 0.55, 0.036 + h * 0.7], [0, 0.036 + h], [w * 0.55, 0.036 + h * 0.7], [w, 0.036], [0, 0.041], [-w, 0.036]], 24); mass(P, P.slice(3, 15), () => PI / 2, 24, 0.013); }
  if (K.mus) { const [pts, w] = MUS[K.mus], C = spline(pts, 22), m = K.mus === 'thin' ? 1 : Z; for (const s of [-1, 1]) {
    const a = [], b = []; C.forEach((p, i) => { const q = C[Math.min(22, i + 1)], r = C[Math.max(0, i - 1)], dx = q[0] - r[0], dy = q[1] - r[1], l = Math.hypot(dx, dy) || 1, h = (w(i / 22) * m) / 2; a.push([(p[0] + (dy / l) * h) * s, p[1] - (dx / l) * h]); b.push([(p[0] - (dy / l) * h) * s, p[1] + (dx / l) * h]); });
    const P = [...a, ...b.reverse()], flow = (x) => { const i = clamp(Math.round((Math.abs(x) / Math.max(...C.map((q) => q[0]))) * 22), 1, 21), dx = C[i + 1][0] - C[i - 1][0], dy = C[i + 1][1] - C[i - 1][1]; return Math.atan2(dy + 0.004, dx * s); }; mass(P, K.mus === 'thin' ? [] : b.filter((_, i) => i < 17), flow, K.mus === 'thin' ? 0 : 60, 0.016); } }
}

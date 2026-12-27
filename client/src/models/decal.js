// 얼굴에 찍는 무늬: 가운데가 (0, 0)이고 반지름이 1쯤인 작은 그림. 차례는 shared/face.js 의 DECALS 와 같다.
//   색 하나로 그리고, 짙고 옅은 것은 a(진하기)로 나타낸다. 위쪽이 +y.
const PI = Math.PI, TAU = PI * 2;
// 고르지 않았을 때의 색
export const DECAL_COLOR = [null, '#4a2c30', '#b8505a', '#ff86a6', '#e0455f', '#f08ab4', '#3f7a4e', '#4a5ac0', '#e8c24a', '#f0c84a', '#e2562e', '#5a86c4', '#2f6fc0', '#f2d23a', '#e8502a', '#3aa8ff', '#7cc8f4', '#3a2a2e', '#5a6a9a', '#3f8a5a', '#5a5a70', '#b83a3a', '#c4304a', '#3a3a5a', '#a8dcff', '#5a9ad0', '#3aa89a', '#e0406a'];

const dot = (g, x, y, r, ry = r, a = 0) => { g.beginPath(); g.ellipse(x, y, r, ry, a, 0, 7); g.fill(); };
// 끝이 뾰족한 잎·꽃잎: (0,0)에서 a 쪽으로 l 만큼, 너비 w
const leaf = (g, x, y, a, l, w, notch = 0) => {
  g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(l * 0.3, w, l * 0.8, w, l, notch); if (notch) g.lineTo(l * 0.86, 0); g.lineTo(l, -notch); g.bezierCurveTo(l * 0.8, -w, l * 0.3, -w, 0, 0); g.fill(); g.restore();
};
// 가운데가 두툼한 획
const stroke = (g, pts, w, f = (t) => Math.sin(PI * t)) => {
  const q = [], n = 18, b = (t, k) => { const s = 1 - t, [p0, p1, p2, p3] = pts.length === 4 ? pts : [pts[0], pts[1], pts[1], pts[2]]; return s * s * s * p0[k] + 3 * s * s * t * p1[k] + 3 * s * t * t * p2[k] + t * t * t * p3[k]; };
  for (let i = 0; i <= n; i++) { const t = i / n, x = b(t, 0), y = b(t, 1), dx = b(Math.min(1, t + 0.02), 0) - b(Math.max(0, t - 0.02), 0), dy = b(Math.min(1, t + 0.02), 1) - b(Math.max(0, t - 0.02), 1), l = Math.hypot(dx, dy) || 1, r = (w * f(t)) / 2 + 0.008; q.push([x - (dy / l) * r, y + (dx / l) * r, x + (dy / l) * r, y - (dx / l) * r]); }
  g.beginPath(); q.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); for (let i = n; i >= 0; i--) g.lineTo(q[i][2], q[i][3]); g.closePath(); g.fill();
};
const star = (g, x, y, r, n, k) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = PI / 2 + (i * PI) / n, q = i % 2 ? r * k : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); };
const thin = (t) => 1 - t * 0.92, both = (t) => Math.pow(Math.sin(PI * t), 0.6), al = (g, a, f) => { const o = g.globalAlpha; g.globalAlpha = o * a; f(); g.globalAlpha = o; };
const spin = (n, f, a0 = PI / 2) => { for (let i = 0; i < n; i++) f(a0 + (i / n) * TAU, i); };

const DRAW = [
  null,
  (g) => dot(g, 0, 0, 0.42),
  (g) => { stroke(g, [[-0.95, 0.55], [-0.3, 0.2], [0.3, -0.1], [0.95, -0.6]], 0.24, both); for (const [x, y] of [[-0.45, 0.27], [0, 0.03], [0.45, -0.24]]) stroke(g, [[x - 0.12, y - 0.24], [x, y], [x + 0.13, y + 0.24]], 0.09, both); },
  (g) => { for (const [x, y, a, l] of [[-0.55, -0.35, 1.1, 0.78], [0.32, 0.18, 2.2, 0.7], [0.45, -0.75, 0.5, 0.5]]) leaf(g, x, y, a, l, l * 0.42, l * 0.09); },
  (g) => { spin(5, (a) => { dot(g, Math.cos(a) * 0.52, Math.sin(a) * 0.52, 0.38, 0.36, a); }); g.save(); g.globalCompositeOperation = 'destination-out'; spin(5, (a) => stroke(g, [[Math.cos(a + 0.63) * 0.24, Math.sin(a + 0.63) * 0.24], [Math.cos(a + 0.63) * 0.5, Math.sin(a + 0.63) * 0.5], [Math.cos(a + 0.63) * 0.84, Math.sin(a + 0.63) * 0.84]], 0.05, both)); dot(g, 0, 0, 0.17); g.restore(); spin(7, (a) => { dot(g, Math.cos(a) * 0.12, Math.sin(a) * 0.12, 0.035); }); dot(g, 0, 0, 0.06); },
  (g) => { for (const [a, l, w, k] of [[0, 0.95, 0.24, 0.55], [PI, 0.95, 0.24, 0.55], [0.55, 0.98, 0.26, 0.75], [PI - 0.55, 0.98, 0.26, 0.75], [1.08, 1.0, 0.26, 0.88], [PI - 1.08, 1.0, 0.26, 0.88], [PI / 2, 1.05, 0.3, 1]]) al(g, k, () => leaf(g, 0, -0.45, a, l, w)); al(g, 0.7, () => stroke(g, [[-0.8, -0.55], [0, -0.78], [0.8, -0.55]], 0.12, both)); },
  (g) => { stroke(g, [[-0.9, -0.75], [-0.3, -0.2], [0.55, 0.65]], 0.07, () => 1); for (const [x, y, a, l] of [[-0.45, -0.32, 1.9, 0.75], [-0.4, -0.28, 0.05, 0.8], [0.02, 0.12, 1.85, 0.7], [0.06, 0.14, 0.15, 0.78], [0.42, 0.52, 0.75, 0.62]]) leaf(g, x, y, a, l, l * 0.17); },
  (g) => { for (const s of [-1, 1]) { leaf(g, 0, 0.05, PI / 2 - s * 0.88, 1.05, 0.42); al(g, 0.8, () => leaf(g, 0, -0.02, -PI / 2 + s * 0.82, 0.78, 0.3)); stroke(g, [[0, 0.3], [s * 0.12, 0.62], [s * 0.3, 0.78]], 0.05, thin); } stroke(g, [[0, 0.38], [0, 0], [0, -0.5]], 0.14, both); },
  (g) => { g.beginPath(); g.arc(0, 0, 0.9, PI * 0.28, PI * 1.72); g.arc(0.34, 0, 0.66, PI * 1.62, PI * 0.38, true); g.closePath(); g.fill(); },
  (g) => star(g, 0, 0, 0.95, 5, 0.42),
  (g) => { dot(g, 0, 0, 0.42); spin(10, (a, i) => leaf(g, Math.cos(a) * 0.52, Math.sin(a) * 0.52, a, i % 2 ? 0.34 : 0.5, 0.1)); },
  (g) => { for (const [x, y, k] of [[-0.35, 0.02, 1], [0.42, -0.1, -0.85]]) { stroke(g, [[x - 0.08 * k, y], [x + 0.42 * k, y + 0.05], [x + 0.36 * k, y + 0.62], [x - 0.12 * k, y + 0.5]], 0.15, both); stroke(g, [[x - 0.12 * k, y + 0.5], [x - 0.62 * k, y + 0.35], [x - 0.5 * k, y - 0.3], [x + 0.1 * k, y - 0.36]], 0.15, both); } stroke(g, [[-1, -0.4], [-0.3, -0.52], [0.3, -0.5], [1.02, -0.4]], 0.13, both); },
  (g) => { for (const [y, k] of [[0.42, 0.75], [0, 1], [-0.42, 0.75]]) { stroke(g, [[-0.95 * k, y - 0.1], [-0.6 * k, y + 0.34], [-0.35 * k, y + 0.3], [0, y - 0.05]], 0.14, both); stroke(g, [[0, y - 0.05], [0.35 * k, y - 0.4], [0.6 * k, y - 0.3], [0.95 * k, y + 0.12]], 0.14, both); } },
  (g) => { g.beginPath(); [[0.18, 1], [-0.62, -0.08], [-0.08, -0.02], [-0.3, -1], [0.62, 0.22], [0.08, 0.18], [0.5, 1]].forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.fill(); },
  (g) => { for (const [x, b, h, k] of [[0, -0.9, 1.9, 1], [-0.5, -0.8, 1.25, 0.9], [0.5, -0.8, 1.1, 0.9]]) al(g, k, () => { g.beginPath(); g.moveTo(x, b); g.bezierCurveTo(x - 0.62, b + 0.1, x - 0.4, b + h * 0.55, x - 0.02, b + h); g.bezierCurveTo(x - 0.04, b + h * 0.66, x + 0.66, b + h * 0.42, x, b); g.fill(); }); g.save(); g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 0.6; leaf(g, 0.02, -0.78, PI / 2, 0.8, 0.2); g.restore(); },
  (g) => { stroke(g, [[-0.15, -0.85], [-0.9, -0.2], [0.35, 0.15], [-0.15, 0.95]], 0.5, (t) => Math.pow(1 - t, 0.8) * (0.4 + Math.min(1, t * 5) * 0.6)); stroke(g, [[0.2, -0.75], [0.95, -0.35], [0.35, 0.1], [0.62, 0.6]], 0.3, (t) => Math.pow(1 - t, 0.8)); dot(g, 0.02, -0.72, 0.24); },
  (g) => { g.beginPath(); g.moveTo(0, 0.95); g.bezierCurveTo(-0.12, 0.35, -0.5, 0, -0.5, -0.42); g.bezierCurveTo(-0.5, -1.05, 0.5, -1.05, 0.5, -0.42); g.bezierCurveTo(0.5, 0, 0.12, 0.35, 0, 0.95); g.fill(); g.save(); g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 0.7; dot(g, -0.16, -0.42, 0.1, 0.17, 0.3); g.restore(); },
  (g) => { g.beginPath(); g.moveTo(0, -0.02); g.bezierCurveTo(-0.7, 0, -0.7, -0.85, -0.18, -0.72); g.bezierCurveTo(-0.06, -0.68, 0.06, -0.68, 0.18, -0.72); g.bezierCurveTo(0.7, -0.85, 0.7, 0, 0, -0.02); g.fill(); for (const [x, y, a] of [[-0.62, 0.16, 0.4], [-0.24, 0.52, 0.12], [0.24, 0.52, -0.12], [0.62, 0.16, -0.4]]) dot(g, x, y, 0.17, 0.25, a); },
  (g) => { stroke(g, [[-0.75, -0.95], [-0.35, -0.3], [0.1, 0.2], [0.6, 0.95]], 0.08, () => 1); for (let i = 0; i < 9; i++) { const t = 0.2 + i * 0.09, x = -0.75 + 1.35 * t, y = -0.95 + 1.9 * t, l = 0.62 * Math.sin(PI * (0.2 + t * 0.72)); al(g, 0.9, () => { leaf(g, x, y, 0.95 + 0.95, l, 0.075); leaf(g, x, y, 0.95 - 0.8, l, 0.075); }); } leaf(g, 0.5, 0.78, 0.95, 0.4, 0.13); },
  (g) => { stroke(g, [[-1, -0.35], [-0.4, 0.65], [0.3, -0.75], [1, 0.3]], 0.09, () => 0.9); for (const [x, y, a, l] of [[-0.72, 0, 2.2, 0.42], [-0.42, 0.12, -0.9, 0.42], [-0.08, 0, 1.3, 0.46], [0.2, -0.16, -1.9, 0.42], [0.48, -0.12, 1.5, 0.44], [0.75, 0.08, -0.7, 0.36]]) leaf(g, x, y, a, l, l * 0.32); stroke(g, [[1, 0.3], [1.2, 0.62], [0.82, 0.68], [0.86, 0.46]], 0.06, thin); },
  (g) => { g.lineWidth = 0.045; g.strokeStyle = g.fillStyle; spin(8, (a) => { g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a), Math.sin(a)); g.stroke(); }); for (const r of [0.3, 0.58, 0.86]) { g.beginPath(); spin(8, (a, i) => { const x = Math.cos(a) * r, y = Math.sin(a) * r, b = a - TAU / 16; if (i) g.quadraticCurveTo(Math.cos(b) * r * 0.78, Math.sin(b) * r * 0.78, x, y); else g.moveTo(x, y); }); const b = PI / 2 - TAU / 16; g.quadraticCurveTo(Math.cos(b) * r * 0.78, Math.sin(b) * r * 0.78, 0, r); g.stroke(); } },
  (g) => { for (const [y, l] of [[0.5, 0.8], [0, 1], [-0.5, 0.8]]) stroke(g, [[-l, y + 0.06], [0, y - 0.05], [l, y + 0.02]], 0.24, thin); },
  (g) => { for (const [x, y, r] of [[0, 0, 0.55], [0, 0.82, 0.18], [0, -0.82, 0.18], [0.62, 0, 0.13], [-0.62, 0, 0.13]]) { g.beginPath(); g.moveTo(x, y + r); g.quadraticCurveTo(x + r * 0.2, y + r * 0.2, x + r * 0.7, y); g.quadraticCurveTo(x + r * 0.2, y - r * 0.2, x, y - r); g.quadraticCurveTo(x - r * 0.2, y - r * 0.2, x - r * 0.7, y); g.quadraticCurveTo(x - r * 0.2, y + r * 0.2, x, y + r); g.fill(); } },
  (g) => { g.strokeStyle = g.fillStyle; g.lineWidth = 0.16; g.beginPath(); g.arc(0, 0, 0.78, 0, 7); g.stroke(); dot(g, 0, 0, 0.2); },
  (g) => { spin(6, (a) => { stroke(g, [[0, 0], [Math.cos(a) * 0.5, Math.sin(a) * 0.5], [Math.cos(a) * 0.98, Math.sin(a) * 0.98]], 0.1, () => 0.9); for (const [r, l] of [[0.5, 0.26], [0.74, 0.18]]) for (const s of [-1, 1]) stroke(g, [[Math.cos(a) * r, Math.sin(a) * r], [Math.cos(a) * r + Math.cos(a + s * 0.9) * l * 0.5, Math.sin(a) * r + Math.sin(a + s * 0.9) * l * 0.5], [Math.cos(a) * r + Math.cos(a + s * 0.9) * l, Math.sin(a) * r + Math.sin(a + s * 0.9) * l]], 0.08, () => 0.9); }); },
  (g) => { for (let i = 0; i < 3; i++) for (let j = 0; j <= i; j++) dot(g, (j - i / 2) * 0.62, 0.62 - i * 0.58, 0.15 + (2 - i) * 0.02); },
  (g) => { for (const [x, y, k] of [[0, 0.62, 1], [-0.42, 0.12, 0.95], [0.42, 0.12, 0.95], [0, -0.38, 0.9], [-0.8, -0.4, 0.75], [0.8, -0.4, 0.75], [-0.4, -0.86, 0.6], [0.4, -0.86, 0.6]]) al(g, k, () => { g.beginPath(); g.moveTo(x, y + 0.3); g.quadraticCurveTo(x + 0.4, y + 0.12, x + 0.32, y - 0.16); g.quadraticCurveTo(x, y - 0.42, x - 0.32, y - 0.16); g.quadraticCurveTo(x - 0.4, y + 0.12, x, y + 0.3); g.fill(); }); },
  (g) => { g.beginPath(); g.moveTo(0, -0.85); g.bezierCurveTo(-1.35, 0.1, -0.7, 1.05, 0, 0.42); g.bezierCurveTo(0.7, 1.05, 1.35, 0.1, 0, -0.85); g.fill(); },
];
export const DECAL_COUNT = DRAW.length;

// list: [[무늬, x, y, 크기, 기울기, 진하기, 양쪽, 색]…] 를 얼굴 그림에 얹는다. g 의 단위는 R
//   오려 내는 붓질이 살결을 지우지 않게, 무늬마다 따로 그린 다음 붙인다
let pad = null;
export function drawDecals(g, list) {
  for (const [k, x, y, r, rot, a, both2, color] of list) {
    if (!DRAW[k]) continue;
    pad ||= document.createElement('canvas');
    const n = 128; pad.width = pad.height = n;
    const q = pad.getContext('2d'); q.translate(n / 2, n / 2); q.scale(n / 2.5, -n / 2.5); q.fillStyle = color || DECAL_COLOR[k]; q.lineCap = q.lineJoin = 'round'; DRAW[k](q);
    for (const s of both2 && Math.abs(x) > 0.02 ? [1, -1] : [1]) { g.save(); g.globalAlpha = Math.min(1, a); g.translate(x * s, y); g.scale(s, 1); g.rotate(rot); g.scale(1, -1); g.imageSmoothingQuality = 'high'; g.drawImage(pad, -r * 1.25, -r * 1.25, r * 2.5, r * 2.5); g.restore(); }
  }
}
// 고르기 단추에 넣을 작은 그림
export function decalIcon(k, size = 72, color = '#ffffff') {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const q = cv.getContext('2d'); q.translate(size / 2, size / 2); q.scale(size / 2.6, -size / 2.6); q.fillStyle = color; q.lineCap = q.lineJoin = 'round'; DRAW[k]?.(q);
  return cv;
}

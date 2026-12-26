// 놀이판에 쓰는 그림: 찢어진 종이에 그려진 것들과 창호지에 비친 그림자. 모두 그때그때 그린다
const PI = Math.PI, TAU = PI * 2;
const seeded = (n) => () => ((n = (n * 16807) % 2147483647) / 2147483647);
const line = (g, pts, w, c, close) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); if (close) g.closePath(); g.lineWidth = w; g.strokeStyle = c; g.stroke(); };
const dot = (g, x, y, r, c, ry = r) => { g.beginPath(); g.ellipse(x, y, r, ry, 0, 0, TAU); g.fillStyle = c; g.fill(); };
const font = (px, w = 700) => `${w} ${px}px "Gowun Batang", "Nanum Myeongjo", "Noto Serif KR", serif`;

function paper(g, w, h, a = '#fbf1d8', b = '#e6cf9e') {
  const L = g.createLinearGradient(0, 0, w, h); L.addColorStop(0, a); L.addColorStop(1, b); g.fillStyle = L; g.fillRect(0, 0, w, h);
  const r = seeded(77); for (let i = 0; i < 170; i++) { g.globalAlpha = 0.05 + r() * 0.07; const x = r() * w, y = r() * h, t = r() * PI, l = 6 + r() * 26; line(g, [[x, y], [x + Math.cos(t) * l, y + Math.sin(t) * l]], 0.9, r() < 0.5 ? '#8a6236' : '#fff'); } g.globalAlpha = 1;
}
const petal = (g, x, y, s, c, n = 5) => { for (let i = 0; i < n; i++) { const a = i / n * TAU - PI / 2; dot(g, x + Math.cos(a) * s * 0.62, y + Math.sin(a) * s * 0.62, s * 0.5, c); } dot(g, x, y, s * 0.28, '#f2c14a'); };

const DRAW = {
  letter(g, P, w, h) {
    paper(g, w, h); const n = P.text.length, fs = Math.min(h / (n + 2.6), w / 15);
    g.strokeStyle = 'rgba(190,96,70,.32)'; g.lineWidth = 1; for (let i = 0; i <= n; i++) { const y = h * 0.17 + i * (h * 0.7 / n) + fs * 0.5; g.beginPath(); g.moveTo(w * 0.08, y); g.lineTo(w * 0.92, y); g.stroke(); }
    g.fillStyle = '#2c2430'; g.textBaseline = 'middle'; P.text.forEach((t, i) => { g.font = font(i === 0 ? fs * 1.08 : fs * 0.96); g.textAlign = i === n - 1 && t.startsWith('—') ? 'right' : 'left'; g.fillText(t, g.textAlign === 'right' ? w * 0.9 : w * 0.1, h * 0.17 + i * (h * 0.7 / n)); }); g.textAlign = 'left';
    line(g, [[w * 0.99, h * 0.72], [w * 0.88, h * 0.84], [w * 0.8, h * 0.99]], 5, '#7a4b36'); line(g, [[w * 0.88, h * 0.84], [w * 0.8, h * 0.83]], 3, '#7a4b36'); for (const [x, y, s] of [[0.87, 0.83, 0.045], [0.94, 0.77, 0.036], [0.8, 0.82, 0.03], [0.82, 0.94, 0.04]]) petal(g, w * x, h * y, w * s, '#f08aa4');
    g.save(); g.translate(w * 0.13, h * 0.9); g.rotate(-0.08); g.fillStyle = '#cf3f2f'; g.fillRect(-w * 0.035, -w * 0.035, w * 0.07, w * 0.07); g.strokeStyle = '#ffeeda'; g.lineWidth = 1.6; g.strokeRect(-w * 0.024, -w * 0.024, w * 0.048, w * 0.048); g.restore();
  },
  map(g, P, w, h) {
    paper(g, w, h, '#d9eee6', '#8cc4c4'); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.6; for (let y = 0; y < 8; y++) for (let x = 0; x < 11; x++) { const X = (x + (y % 2) * 0.5) / 10.5 * w, Y = (y + 0.5) / 8 * h; g.beginPath(); g.arc(X, Y, w * 0.02, PI * 1.1, PI * 1.9); g.stroke(); }
    const land = (pts, c) => { g.beginPath(); pts.forEach(([x, y], i) => { const n = pts[(i + 1) % pts.length], mx = (x + n[0]) / 2 * w, my = (y + n[1]) / 2 * h; if (!i) g.moveTo(mx, my); else g.quadraticCurveTo(x * w, y * h, mx, my); }); const [f, s] = pts; g.quadraticCurveTo(f[0] * w, f[1] * h, (f[0] + s[0]) / 2 * w, (f[1] + s[1]) / 2 * h); g.closePath(); g.fillStyle = c; g.fill(); g.lineWidth = 3; g.strokeStyle = '#7a5a34'; g.stroke(); };
    land([[-0.1, -0.1], [0.34, -0.1], [0.38, 0.14], [0.24, 0.3], [0.26, 0.52], [0.12, 0.66], [-0.1, 0.62]], '#eed79a'); land([[0.62, 0.56], [0.82, 0.5], [0.92, 0.66], [0.84, 0.84], [0.66, 0.82], [0.56, 0.7]], '#e8cd8c'); land([[0.7, 0.08], [0.86, 0.06], [0.88, 0.2], [0.76, 0.26], [0.66, 0.18]], '#f0dca4');
    for (const [x, y, s] of [[0.09, 0.16, 0.055], [0.17, 0.11, 0.045], [0.14, 0.36, 0.05], [0.76, 0.62, 0.045]]) { g.beginPath(); g.moveTo((x - s) * w, y * h + s * w * 0.8); g.lineTo(x * w, y * h - s * w * 0.6); g.lineTo((x + s) * w, y * h + s * w * 0.8); g.closePath(); g.fillStyle = '#8aa85c'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#5a6a34'; g.stroke(); }
    g.setLineDash([7, 7]); line(g, [[w * 0.28, h * 0.42], [w * 0.42, h * 0.5], [w * 0.5, h * 0.36], [w * 0.63, h * 0.3], [w * 0.7, h * 0.44], [w * 0.77, h * 0.72]], 3.4, '#c23c2c'); g.setLineDash([]);
    const cross = (x, y, s, c) => { line(g, [[x - s, y - s], [x + s, y + s]], 5, c); line(g, [[x + s, y - s], [x - s, y + s]], 5, c); }; cross(w * 0.77, h * 0.73, w * 0.026, '#d2311f'); g.textAlign = 'center'; g.font = font(w * 0.036); g.fillStyle = '#4a3420'; g.fillText(P.text[2], w * 0.86, h * 0.73); g.fillText(P.text[0], w * 0.78, h * 0.15); g.fillText(P.text[1], w * 0.13, h * 0.52); g.textAlign = 'left';
    g.save(); g.translate(w * 0.13, h * 0.83); for (let i = 0; i < 8; i++) { g.rotate(PI / 4); g.beginPath(); g.moveTo(0, -w * (i % 2 ? 0.062 : 0.04)); g.lineTo(w * 0.012, 0); g.lineTo(-w * 0.012, 0); g.closePath(); g.fillStyle = i % 2 ? '#b8452f' : '#3f5a66'; g.fill(); } dot(g, 0, 0, w * 0.014, '#fff6dc'); g.restore();
    g.save(); g.translate(w * 0.47, h * 0.7); g.fillStyle = '#7a4a2e'; g.beginPath(); g.moveTo(-w * 0.07, 0); g.quadraticCurveTo(0, h * 0.075, w * 0.07, 0); g.closePath(); g.fill(); line(g, [[0, 0], [0, -h * 0.17]], 3, '#5a3622'); g.fillStyle = '#fff8e6'; g.beginPath(); g.moveTo(w * 0.006, -h * 0.17); g.quadraticCurveTo(w * 0.075, -h * 0.09, w * 0.006, -h * 0.02); g.closePath(); g.fill(); g.restore();
  },
  // 아이가 그린 식구 그림
  family(g, P, w, h) {
    paper(g, w, h, '#fffaf0', '#f3e2c0'); g.fillStyle = '#a6cf7a'; g.beginPath(); g.moveTo(0, h * 0.8); g.quadraticCurveTo(w * 0.4, h * 0.7, w, h * 0.82); g.lineTo(w, h); g.lineTo(0, h); g.fill();
    dot(g, w * 0.88, h * 0.16, w * 0.055, '#f0603c'); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; line(g, [[w * 0.88 + Math.cos(a) * w * 0.07, h * 0.16 + Math.sin(a) * w * 0.07], [w * 0.88 + Math.cos(a) * w * 0.095, h * 0.16 + Math.sin(a) * w * 0.095]], 4, '#f0603c'); }
    g.fillStyle = '#d8a468'; g.fillRect(w * 0.05, h * 0.42, w * 0.24, h * 0.36); g.fillStyle = '#5a6a86'; g.beginPath(); g.moveTo(w * 0.01, h * 0.44); g.quadraticCurveTo(w * 0.17, h * 0.2, w * 0.33, h * 0.44); g.closePath(); g.fill(); g.fillStyle = '#fff4d4'; g.fillRect(w * 0.13, h * 0.53, w * 0.08, h * 0.25); line(g, [[w * 0.17, h * 0.53], [w * 0.17, h * 0.78]], 2.4, '#7a4a2e');
    const man = (x, s, c, hat, skirt) => { const y = h * 0.86; line(g, [[x - s * 0.2, y - s * 0.6], [x - s * 0.24, y]], 5, '#4a3a34'); line(g, [[x + s * 0.2, y - s * 0.6], [x + s * 0.24, y]], 5, '#4a3a34'); g.fillStyle = c; g.beginPath(); g.moveTo(x - s * 0.28, y - s * 1.5); g.lineTo(x + s * 0.28, y - s * 1.5); g.lineTo(x + s * (skirt ? 0.62 : 0.4), y - s * 0.45); g.lineTo(x - s * (skirt ? 0.62 : 0.4), y - s * 0.45); g.closePath(); g.fill(); line(g, [[x - s * 0.28, y - s * 1.38], [x - s * 0.75, y - s * 0.95]], 5, c); line(g, [[x + s * 0.28, y - s * 1.38], [x + s * 0.75, y - s * 0.95]], 5, c); dot(g, x, y - s * 1.9, s * 0.42, '#f7d2ae'); if (hat) { g.fillStyle = '#2e2832'; g.fillRect(x - s * 0.62, y - s * 2.24, s * 1.24, s * 0.1); g.fillRect(x - s * 0.26, y - s * 2.62, s * 0.52, s * 0.4); } else { g.fillStyle = '#3a2c30'; g.beginPath(); g.arc(x, y - s * 1.96, s * 0.45, PI, 0); g.fill(); if (skirt) dot(g, x, y - s * 2.46, s * 0.15, '#3a2c30'); } dot(g, x - s * 0.15, y - s * 1.88, s * 0.055, '#2a2024'); dot(g, x + s * 0.15, y - s * 1.88, s * 0.055, '#2a2024'); g.beginPath(); g.arc(x, y - s * 1.82, s * 0.16, 0.2, PI - 0.2); g.lineWidth = 2.6; g.strokeStyle = '#c2402c'; g.stroke(); dot(g, x - s * 0.27, y - s * 1.76, s * 0.07, '#f4a08c'); dot(g, x + s * 0.27, y - s * 1.76, s * 0.07, '#f4a08c'); };
    man(w * 0.44, h * 0.21, '#5f88c4', 1); man(w * 0.6, h * 0.195, '#e58aa0', 0, 1); man(w * 0.735, h * 0.13, '#f2bd4c');
    dot(g, w * 0.88, h * 0.82, w * 0.045, '#f0a24a', h * 0.05); dot(g, w * 0.92, h * 0.74, w * 0.032, '#f0a24a'); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(w * 0.92 + s * w * 0.012, h * 0.705); g.lineTo(w * 0.92 + s * w * 0.034, h * 0.665); g.lineTo(w * 0.92 + s * w * 0.032, h * 0.73); g.fillStyle = '#f0a24a'; g.fill(); dot(g, w * 0.92 + s * w * 0.011, h * 0.735, 2.2, '#2a2024'); } for (const x of [0.85, 0.87, 0.895]) line(g, [[w * x, h * 0.785], [w * x, h * 0.835]], 3, '#6a3a1c'); line(g, [[w * 0.84, h * 0.83], [w * 0.805, h * 0.77], [w * 0.82, h * 0.72]], 6, '#f0a24a');
    g.font = font(w * 0.05); g.fillStyle = '#c2402c'; g.textAlign = 'center'; g.fillText(P.text[0], w * 0.55, h * 0.13); g.textAlign = 'left';
  },
  // 물 밑에 누운 고래의 뼈
  whale(g, P, w, h) {
    const L = g.createLinearGradient(0, 0, 0, h); L.addColorStop(0, '#2f6c94'); L.addColorStop(1, '#12304e'); g.fillStyle = L; g.fillRect(0, 0, w, h); const r = seeded(19), B = '#f6eed8', D = '#c9b890';
    g.globalAlpha = 0.16; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(w * (0.1 + i * 0.16), 0); g.lineTo(w * (0.18 + i * 0.16), 0); g.lineTo(w * (0.06 + i * 0.17), h); g.lineTo(w * (-0.06 + i * 0.17), h); g.closePath(); g.fillStyle = '#bfe8ff'; g.fill(); } g.globalAlpha = 1; for (let i = 0; i < 34; i++) { g.globalAlpha = 0.2 + r() * 0.5; dot(g, r() * w, r() * h, 1 + r() * 3.4, '#cfeeff'); } g.globalAlpha = 1;
    g.beginPath(); g.moveTo(0, h * 0.9); g.quadraticCurveTo(w * 0.3, h * 0.83, w * 0.55, h * 0.9); g.quadraticCurveTo(w * 0.8, h * 0.96, w, h * 0.87); g.lineTo(w, h); g.lineTo(0, h); g.fillStyle = '#d8c48e'; g.fill();
    const S = []; for (let i = 0; i <= 15; i++) { const k = i / 15; S.push([w * (0.33 + k * 0.52), h * (0.36 - Math.sin(k * 2.5) * 0.09 + k * k * 0.1)]); }
    for (let i = 1; i < 10; i++) { const [x, y] = S[i], len = h * (0.42 - Math.abs(i - 4) * 0.036), b = w * 0.036; for (const [c, t] of [[D, 11], [B, 7.5]]) { g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + b * 1.5, y + len * 0.3, x + b * 1.2, y + len * 0.8, x - b * 0.7, y + len); g.lineWidth = t; g.strokeStyle = c; g.stroke(); } }
    S.forEach(([x, y], i) => { const s = w * (0.019 - i * 0.0006); g.beginPath(); g.moveTo(x - s * 0.4, y); g.lineTo(x, y - s * 2.6); g.lineTo(x + s * 0.7, y); g.closePath(); g.fillStyle = D; g.fill(); dot(g, x, y, s, D, s * 1.25); dot(g, x - 1, y - 1.5, s * 0.8, B, s); });
    g.beginPath(); g.moveTo(w * 0.34, h * 0.29); g.bezierCurveTo(w * 0.24, h * 0.17, w * 0.1, h * 0.26, w * 0.03, h * 0.52); g.quadraticCurveTo(w * 0.18, h * 0.43, w * 0.29, h * 0.47); g.quadraticCurveTo(w * 0.36, h * 0.44, w * 0.34, h * 0.29); g.closePath(); g.fillStyle = B; g.fill(); g.lineWidth = 4; g.strokeStyle = D; g.stroke();
    g.beginPath(); g.moveTo(w * 0.3, h * 0.5); g.quadraticCurveTo(w * 0.17, h * 0.68, w * 0.035, h * 0.58); g.quadraticCurveTo(w * 0.17, h * 0.6, w * 0.27, h * 0.48); g.closePath(); g.fillStyle = B; g.fill(); g.stroke(); dot(g, w * 0.255, h * 0.35, w * 0.024, '#1c3a56'); dot(g, w * 0.25, h * 0.345, w * 0.008, '#9fdcff');
    line(g, [[w * 0.37, h * 0.44], [w * 0.4, h * 0.62], [w * 0.36, h * 0.8]], 12, D); line(g, [[w * 0.37, h * 0.44], [w * 0.4, h * 0.62], [w * 0.36, h * 0.8]], 8, B); for (const d of [-0.03, 0, 0.03]) line(g, [[w * 0.36, h * 0.79], [w * (0.35 + d), h * 0.87]], 5, B);
    const [tx, ty] = S[15]; g.beginPath(); g.moveTo(tx - 4, ty); g.quadraticCurveTo(tx + w * 0.05, ty - h * 0.03, tx + w * 0.11, ty - h * 0.2); g.quadraticCurveTo(tx + w * 0.095, ty + h * 0.02, tx + w * 0.06, ty + h * 0.03); g.quadraticCurveTo(tx + w * 0.11, ty + h * 0.1, tx + w * 0.11, ty + h * 0.22); g.quadraticCurveTo(tx + w * 0.04, ty + h * 0.1, tx - 4, ty + h * 0.03); g.closePath(); g.fillStyle = B; g.fill(); g.lineWidth = 4; g.strokeStyle = D; g.stroke();
    for (const [x, y, c] of [[0.52, 0.93, '#e58a5a'], [0.74, 0.95, '#e5b85a'], [0.16, 0.92, '#d9708a']]) { g.save(); g.translate(w * x, h * y); g.fillStyle = c; g.beginPath(); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU - PI / 2, R = w * (k % 2 ? 0.009 : 0.021); g.lineTo(Math.cos(a) * R, Math.sin(a) * R); } g.closePath(); g.fill(); g.restore(); }
  },
  // 등대지기의 오래된 등잔
  lamp(g, P, w, h) {
    const L = g.createRadialGradient(w * 0.5, h * 0.24, 8, w * 0.5, h * 0.4, w * 0.62); L.addColorStop(0, '#ffe6a8'); L.addColorStop(0.35, '#d98a48'); L.addColorStop(1, '#3a2a44'); g.fillStyle = L; g.fillRect(0, 0, w, h);
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.2; for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; g.beginPath(); g.moveTo(w * 0.5, h * 0.24); g.lineTo(w * 0.5 + Math.cos(a - 0.08) * w, h * 0.24 + Math.sin(a - 0.08) * w); g.lineTo(w * 0.5 + Math.cos(a + 0.08) * w, h * 0.24 + Math.sin(a + 0.08) * w); g.closePath(); g.fillStyle = '#ffd98a'; g.fill(); } g.restore();
    const body = () => { g.beginPath(); g.moveTo(w * 0.22, h * 0.42); g.quadraticCurveTo(w * 0.24, h * 0.66, w * 0.42, h * 0.7); g.lineTo(w * 0.39, h * 0.84); g.lineTo(w * 0.3, h * 0.9); g.lineTo(w * 0.7, h * 0.9); g.lineTo(w * 0.61, h * 0.84); g.lineTo(w * 0.58, h * 0.7); g.quadraticCurveTo(w * 0.76, h * 0.66, w * 0.78, h * 0.42); g.closePath(); }; body(); const C = g.createLinearGradient(w * 0.2, 0, w * 0.8, 0); C.addColorStop(0, '#5f8f8a'); C.addColorStop(0.35, '#b9ded0'); C.addColorStop(1, '#4a7470'); g.fillStyle = C; g.fill(); g.lineWidth = 4; g.strokeStyle = '#2f4c4c'; g.stroke();
    g.save(); body(); g.clip(); g.strokeStyle = 'rgba(38,74,92,.75)'; g.lineWidth = 3; for (let i = 0; i < 7; i++) { const x = w * (0.24 + i * 0.09); g.beginPath(); g.arc(x, h * 0.55, w * 0.036, PI, 0); g.stroke(); g.beginPath(); g.arc(x, h * 0.55, w * 0.018, PI, 0); g.stroke(); } line(g, [[w * 0.2, h * 0.57], [w * 0.8, h * 0.57]], 3, 'rgba(38,74,92,.75)'); g.restore();
    g.beginPath(); g.ellipse(w * 0.5, h * 0.42, w * 0.28, h * 0.075, 0, 0, TAU); g.fillStyle = '#8fbcb0'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#2f4c4c'; g.stroke(); dot(g, w * 0.5, h * 0.43, w * 0.23, '#6a3c1c', h * 0.052); dot(g, w * 0.44, h * 0.42, w * 0.07, 'rgba(255,214,140,.55)', h * 0.014);
    line(g, [[w * 0.5, h * 0.43], [w * 0.5, h * 0.33]], 8, '#f4e2b8'); for (const [s, c] of [[1, '#ff8a3a'], [0.72, '#ffc14a'], [0.4, '#fff6d0']]) { g.beginPath(); g.moveTo(w * 0.5, h * (0.36 - 0.28 * s)); g.bezierCurveTo(w * (0.5 + 0.075 * s), h * (0.36 - 0.12 * s), w * (0.5 + 0.06 * s), h * 0.36, w * 0.5, h * 0.36); g.bezierCurveTo(w * (0.5 - 0.06 * s), h * 0.36, w * (0.5 - 0.075 * s), h * (0.36 - 0.12 * s), w * 0.5, h * (0.36 - 0.28 * s)); g.fillStyle = c; g.fill(); }
    g.font = font(w * 0.036); g.fillStyle = '#ffe6bc'; g.textAlign = 'center'; g.fillText(P.text[0], w / 2, h * 0.955); g.textAlign = 'left';
  },
  star(g, P, w, h) {
    const L = g.createRadialGradient(w / 2, h * 0.5, 10, w / 2, h / 2, w * 0.62); L.addColorStop(0, '#33498c'); L.addColorStop(1, '#121a3c'); g.fillStyle = L; g.fillRect(0, 0, w, h); const r = seeded(31);
    for (let i = 0; i < 120; i++) { g.globalAlpha = 0.25 + r() * 0.6; dot(g, r() * w, r() * h, 0.6 + r() * 1.5, r() < 0.3 ? '#ffd98a' : '#dfe8ff'); } g.globalAlpha = 1; g.strokeStyle = 'rgba(232,202,130,.5)'; g.lineWidth = 1.8; for (const R of [0.2, 0.33, 0.46]) { g.beginPath(); g.ellipse(w / 2, h / 2, w * R, h * R * 1.02, 0, 0, TAU); g.stroke(); } for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; line(g, [[w / 2 + Math.cos(a) * w * 0.2, h / 2 + Math.sin(a) * h * 0.2], [w / 2 + Math.cos(a) * w * 0.46, h / 2 + Math.sin(a) * h * 0.47]], 1, 'rgba(232,202,130,.28)'); }
    const D = [[0.2, 0.3], [0.33, 0.26], [0.44, 0.36], [0.55, 0.47], [0.53, 0.68], [0.73, 0.71], [0.76, 0.5]].map(([x, y]) => [x * w, y * h]); line(g, [...D, D[3]], 3, '#ffdf8f'); D.forEach(([x, y], i) => { dot(g, x, y, w * 0.024, 'rgba(255,220,140,.25)'); g.save(); g.translate(x, y); g.fillStyle = i === 6 ? '#ff9a7a' : '#fff3c4'; g.beginPath(); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU - PI / 2, R = w * (k % 2 ? 0.0085 : 0.02); g.lineTo(Math.cos(a) * R, Math.sin(a) * R); } g.closePath(); g.fill(); g.restore(); });
    g.font = font(w * 0.036); g.fillStyle = '#ffe9b4'; g.textAlign = 'center'; g.fillText(P.text[0], w / 2, h * 0.9); g.textAlign = 'left'; g.lineWidth = 6; g.strokeStyle = '#c79a4a'; g.strokeRect(5, 5, w - 10, h - 10);
  },
};
export function drawPicture(g, P, w, h, k = 1) { g.save(); g.scale(k, k); g.lineCap = g.lineJoin = 'round'; g.textBaseline = 'middle'; DRAW[P.draw](g, P, w, h); g.restore(); }

// ---------------------------------------------------------------- 창호지에 비친 그림자. m { x, v 걷는 쪽, s 크기, hat 차림, ph 걸음, go 걷는 정도, odd 수상한 데 }, open 0~1 정체가 드러나는 정도
export function drawShade(g, m, H, t, open = 0) {
  const s = H * 0.0066 * m.s, dir = Math.sign(m.v) * (m.odd === 'back' ? -1 : 1), step = Math.sin(m.ph) * (m.go ?? 1), bob = Math.abs(Math.cos(m.ph)) * 1.6 * (m.go ?? 1), lift = m.odd === 'float' ? 13 + Math.sin(t * 2.2) * 2.2 : 0;
  g.save(); g.translate(m.x, H - 9 - (lift - bob) * s * 0.6); g.scale(s * dir, s); g.lineCap = g.lineJoin = 'round';
  const paint = (c, grow) => {
    g.fillStyle = g.strokeStyle = c; const fill = () => { g.fill(); if (grow) { g.lineWidth = grow; g.stroke(); } };
    // 다리(뜬 귀신은 없다)
    if (m.odd !== 'float') { for (const k of [1, -1]) { g.beginPath(); g.moveTo(k * 3, -34); g.lineTo(k * 3 + step * k * 8, -3); g.lineTo(k * 3 + step * k * 8 + 6, -2); g.lineWidth = 7 + grow; g.stroke(); } }
    // 도포
    g.beginPath(); g.moveTo(-8, -66); g.quadraticCurveTo(-15, -40, -17 - step * 2, -15); g.quadraticCurveTo(0, m.odd === 'float' ? 6 : -10, 17 - step * 2, -15); g.quadraticCurveTo(13, -42, 9, -66); g.quadraticCurveTo(0, -72, -8, -66); fill();
    // 소매
    const arm = Math.sin(m.ph + PI) * 7 * (m.go ?? 1); g.beginPath(); g.moveTo(2, -63); g.quadraticCurveTo(15 + arm, -54, 12 + arm, -36); g.lineTo(1 + arm, -34); g.quadraticCurveTo(-3, -48, -3, -60); fill();
    // 머리와 코
    g.beginPath(); g.ellipse(1, -77, 8.6, 10, 0, 0, TAU); fill(); if (m.odd !== 'beak' || open < 0.3) { g.beginPath(); g.moveTo(8.4, -79); g.lineTo(11.6, -75); g.lineTo(8, -73.6); fill(); } g.fillRect(-3, -70, 7, 7);
    const hat = m.odd === 'horn' ? 3 : m.odd === 'tiger' ? 1 : m.hat;
    if (hat === 0) { g.beginPath(); g.ellipse(1, -85, 21, 2.6, 0, 0, TAU); fill(); g.fillRect(-7, -102, 16, 17); }      // 갓
    else if (hat === 1) { g.beginPath(); g.ellipse(-7, -81, 7, 8, 0, 0, TAU); fill(); g.beginPath(); g.moveTo(-15, -79); g.lineTo(-1, -83); g.lineWidth = 2; g.stroke(); }      // 쪽
    else if (hat === 2) { g.beginPath(); g.moveTo(-20, -83); g.lineTo(1, -101); g.lineTo(22, -83); g.closePath(); fill(); }      // 삿갓
    else { g.beginPath(); g.ellipse(1, -90, 4, 6, 0, 0, TAU); fill(); }      // 상투
    // 수상한 데
    if (m.odd === 'tail') { const w = Math.sin(t * 3.1) * 7, k = 0.62 + open * 0.8; g.beginPath(); g.moveTo(-14, -22); g.bezierCurveTo(-30 * k, -16, -34 * k + w, -36 * k, -27 * k + w, -52 * k); g.bezierCurveTo(-24 * k + w, -36, -20, -30, -12, -32); fill(); }
    if (m.odd === 'horn') for (const k of [0, 1]) { g.beginPath(); g.moveTo(-3 + k * 7, -85); g.quadraticCurveTo(-4 + k * 8, -91 - open * 5, 0 + k * 8, -95 - open * 9); g.lineTo(2 + k * 7, -85); fill(); }
    if (m.odd === 'tiger') { const w = Math.sin(t * 2.6) * 6; g.beginPath(); g.moveTo(-14, -19); g.bezierCurveTo(-28, -10, -36 + w, -22, -31 + w, -42 - open * 14); g.lineWidth = 5.4 + grow; g.stroke(); for (const k of [-5, 7]) { g.beginPath(); g.arc(k, -87, 3.6 + open * 1.6, 0, TAU); fill(); } }
    if (m.odd === 'beak') { g.beginPath(); g.moveTo(7, -80); g.quadraticCurveTo(18 + open * 6, -79, 21 + open * 8, -73); g.quadraticCurveTo(13, -73, 7, -71.5); fill(); if (open) { g.beginPath(); g.moveTo(-6, -62); g.quadraticCurveTo(-34 * open, -84 * open, -44 * open, -48); g.lineTo(-10, -32); fill(); } }
  };
  g.globalAlpha = 0.2; paint('#5a2a18', 6); g.globalAlpha = 0.86; paint(open ? `rgb(${60 + open * 90},${26 + open * 6},${30})` : '#3a1d18', 0.6); g.restore();
}

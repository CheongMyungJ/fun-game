// 도자기 화면의 그림: 볕 드는 옹기 헛간, 물레 위의 흙, 손, 오름가마와 불. 가로 가운데가 0, 바닥이 0 이고 위로 갈수록 -390 인 자리에 그린다
import { GLAZES } from '@shared/clay.js';
import { mix, rgba } from './anvilart.js';

const TAU = Math.PI * 2, INK = '#2a1a18';
const box = (c, col, x, y, w, h, r = 0, ln = 0) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); if (ln) { c.lineWidth = ln; c.strokeStyle = INK; c.stroke(); } };
const oval = (c, col, x, y, rx, ry, ln = 0, a0 = 0, a1 = TAU) => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, a0, a1); if (col) { c.fillStyle = col; c.fill(); } if (ln) { c.lineWidth = ln; c.strokeStyle = INK; c.stroke(); } };

// 옆모습을 부드러운 선으로. dir 1 오른쪽, -1 왼쪽
export function outline(prof, R, H, y0, x0 = 0) {
  const n = prof.length - 1, R1 = [], L = []; for (let i = 0; i <= n; i++) { const y = y0 - (i / n) * H; R1.push([x0 + prof[i] * R, y]); L.push([x0 - prof[i] * R, y]); } return [R1, L];
}
const curve = (c, P, move = true) => { if (move) c.moveTo(...P[0]); else c.lineTo(...P[0]); for (let i = 1; i < P.length - 1; i++) { const m = i === P.length - 2 ? P[i + 1] : [(P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2]; c.quadraticCurveTo(P[i][0], P[i][1], m[0], m[1]); } };

// 그릇 하나. o: { col: [밝은, 가운데, 어두운], t 도는 각, open, wet, y0, ln }
const TILT = 0.17;
export function paintPot(c, prof, R, H, o = {}) {
  const y0 = o.y0 || 0, x0 = o.x || 0, n = prof.length - 1, [r, l] = outline(prof, R, H, y0, x0), top = prof[n] * R, bot = prof[0] * R, [hi, mid, low] = o.col || ['#d8a47c', '#b57a54', '#744630'];
  const body = () => { c.beginPath(); curve(c, r); c.ellipse(x0, y0 - H, top, top * TILT, 0, 0, Math.PI, true); const q = l.slice().reverse(); curve(c, q, false); c.ellipse(x0, y0, bot, bot * TILT, 0, Math.PI, 0, true); c.closePath(); };
  c.lineJoin = 'round'; body(); const g = c.createLinearGradient(x0 - R, 0, x0 + R, 0); g.addColorStop(0, mix(mid, low, 0.35)); g.addColorStop(0.24, mid); g.addColorStop(0.38, hi); g.addColorStop(0.6, mid); g.addColorStop(1, low); c.fillStyle = g; c.fill();
  c.save(); body(); c.clip();
  // 손가락이 남긴 골과 함께 도는 얼룩
  const at = (f) => { const i = Math.min(n - 1, Math.floor(f)), k = f - i; return prof[i] + (prof[i + 1] - prof[i]) * k; };
  for (let i = 0; i < 17; i++) { const f = ((i + 0.5) / 17) * n, q = at(f) * R, y = y0 - (f / n) * H; c.lineWidth = 1.3; c.strokeStyle = i % 2 ? rgba(low, 0.3) : rgba('#fff4e2', 0.2); c.beginPath(); c.ellipse(x0, y, q, q * TILT, 0, 0.06, Math.PI - 0.06); c.stroke(); }
  if (o.t !== undefined) for (let i = 0; i < 15; i++) { const a = (o.t + i * 2.399) % TAU; if (a > Math.PI) continue; const f = ((i * 0.618) % 1) * n, q = at(f) * R, w = Math.sin(a); c.fillStyle = i % 3 ? rgba(low, 0.24) : rgba('#fff4e2', 0.26); c.beginPath(); c.ellipse(x0 + Math.cos(a) * q, y0 - (f / n) * H + w * q * TILT, 2 + w * (9 + (i % 4) * 5), 2.6, 0, 0, TAU); c.fill(); }
  if (o.wet !== 0) { const s = c.createLinearGradient(x0 - R * 0.5, 0, x0 - R * 0.1, 0); s.addColorStop(0, 'rgba(255,250,240,0)'); s.addColorStop(0.5, `rgba(255,250,240,${o.wet || 0.34})`); s.addColorStop(1, 'rgba(255,250,240,0)'); c.fillStyle = s; c.fillRect(x0 - R * 0.5, y0 - H, R * 0.4, H); }
  const b = c.createLinearGradient(0, y0 - H * 0.3, 0, y0 + 8); b.addColorStop(0, rgba(low, 0)); b.addColorStop(1, rgba(low, 0.55)); c.fillStyle = b; c.fillRect(x0 - R * 1.2, y0 - H * 0.3, R * 2.4, H * 0.3 + 20); c.restore();
  // 아가리
  oval(c, mix(mid, hi, 0.5), x0, y0 - H, top, top * TILT); oval(c, mix(low, '#1a0f10', 0.45), x0, y0 - H + 1.5, Math.max(2, top - 6), Math.max(1.5, (top - 6) * TILT));
  if (o.ln !== 0) { c.lineWidth = o.ln || 3; c.strokeStyle = INK; body(); c.stroke(); oval(c, null, x0, y0 - H, top, top * TILT, 2); }
}
export const potColors = (glaze) => { const G = GLAZES[glaze]; return [G.l, G.c, G.d]; };

// ------------------------------------------------------------ 헛간
export function paintShed(c, x0, x1, night = 0) {
  const W = x1 - x0, g = c.createLinearGradient(0, -400, 0, 0); g.addColorStop(0, '#8a5b3e'); g.addColorStop(0.3, '#c08a5a'); g.addColorStop(1, '#8a5a3e'); c.fillStyle = g; c.fillRect(x0, -400, W, 410);
  // 흙벽의 결과 기둥
  for (let i = 0; i < 90; i++) { const x = x0 + ((i * 97.3) % W), y = -390 + ((i * 53.7) % 330); c.fillStyle = i % 2 ? 'rgba(90,50,30,0.13)' : 'rgba(255,226,180,0.13)'; c.fillRect(x, y, 12 + (i % 5) * 7, 1.8); }
  // 창: 볕이 드는 들판
  const wx = -58, wy = -372, ww = 300, wh = 196; c.save(); c.beginPath(); c.roundRect(wx, wy, ww, wh, 5); c.clip();
  const s = c.createLinearGradient(0, wy, 0, wy + wh); s.addColorStop(0, '#9fd8f4'); s.addColorStop(0.62, '#e8f6ec'); c.fillStyle = s; c.fillRect(wx, wy, ww, wh); oval(c, '#fffdf0', wx + 62, wy + 44, 19, 19);
  oval(c, '#b8dcc0', wx + 210, wy + 176, 190, 72); oval(c, '#86c088', wx + 60, wy + 206, 190, 74); oval(c, '#5fa564', wx + 250, wy + 224, 190, 68);
  for (const [x, y, r] of [[236, 132, 24], [262, 140, 19], [212, 146, 16]]) { c.fillStyle = '#7a5636'; c.fillRect(wx + x - 3, wy + y, 6, 40); oval(c, '#f7a8bc', wx + x, wy + y - 4, r, r * 0.86); oval(c, '#ffd0dc', wx + x - 6, wy + y - 11, r * 0.5, r * 0.4); } c.restore();
  c.strokeStyle = '#5a3828'; c.lineWidth = 9; c.beginPath(); c.roundRect(wx, wy, ww, wh, 5); c.stroke(); c.lineWidth = 5; c.beginPath(); c.moveTo(wx + ww / 2, wy); c.lineTo(wx + ww / 2, wy + wh); c.moveTo(wx, wy + wh * 0.5); c.lineTo(wx + ww, wy + wh * 0.5); c.stroke();
  // 선반과 그릇들
  for (const [sx, n] of [[-330, 4], [270, 4]]) for (let j = 0; j < 2; j++) {
    const y = -238 + j * 92, w = 232; box(c, '#6e4630', sx, y, w, 11, 3, 2.5);
    for (let i = 0; i < n; i++) { const x = sx + 30 + i * 57, G = potColors(['ash', 'white', 'celadon', 'bun', 'black', 'red'][(i * 2 + j * 3 + (sx > 0 ? 1 : 0)) % 6]), pr = [[0.5, 0.66, 0.82, 0.95, 1, 0.95, 0.78, 0.52, 0.5], [0.6, 0.86, 1, 0.9, 0.6, 0.32, 0.26, 0.3, 0.4], [0.5, 0.5, 0.62, 0.8, 0.96, 1, 0.8, 0.42, 0.4]][(i + j) % 3]; paintPot(c, pr, 20 + (i % 2) * 3, 38 + ((i + j) % 3) * 8, { x, y0: y - 2, col: G, wet: 0.5, ln: 2 }); }
  }
  for (const x of [-344, 246 + 268]) { const p = c.createLinearGradient(x, 0, x + 26, 0); p.addColorStop(0, '#7a4e34'); p.addColorStop(0.4, '#9a6644'); p.addColorStop(1, '#4e3024'); c.fillStyle = p; c.fillRect(x, -400, 26, 410); } box(c, '#5e3a2a', x0, -400, W, 20);
  // 바닥
  const f = c.createLinearGradient(0, -74, 0, 6); f.addColorStop(0, '#6e4630'); f.addColorStop(1, '#4a2c22'); c.fillStyle = f; c.fillRect(x0, -74, W, 84); for (let i = 0; i < 9; i++) { c.fillStyle = 'rgba(30,14,12,0.18)'; c.fillRect(x0 + (i / 9) * W, -74, 2, 84); }
  // 볕 한 줄기
  c.save(); c.globalCompositeOperation = 'lighter'; const b = c.createLinearGradient(40, -330, -120, 0); b.addColorStop(0, 'rgba(255,232,170,0.24)'); b.addColorStop(1, 'rgba(255,220,150,0)'); c.fillStyle = b; c.beginPath(); c.moveTo(-50, -370); c.lineTo(236, -370); c.lineTo(90, 0); c.lineTo(-330, 0); c.closePath(); c.fill(); c.restore();
  if (night) { c.fillStyle = `rgba(22,12,36,${night})`; c.fillRect(x0, -400, W, 410); }
}
// 물레. a 도는 각, y 윗판의 높이
export function paintWheel(c, a, y = -92) {
  oval(c, 'rgba(20,8,10,0.35)', 0, -8, 190, 20); for (const [yy, rx, ry, h, k0, k1] of [[-32, 158, 24, 16, '#8a5c3c', '#5a3826']]) { box(c, k1, -rx, yy, rx * 2, h, 0); oval(c, k1, 0, yy + h, rx, ry, 3); box(c, k1, -rx + 1.5, yy, rx * 2 - 3, h, 0); oval(c, k0, 0, yy, rx, ry, 3); for (let i = 0; i < 6; i++) { const q = a * 0.9 + (i / 6) * TAU; c.strokeStyle = 'rgba(42,20,16,0.32)'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(Math.cos(q) * 22, yy + Math.sin(q) * 4); c.lineTo(Math.cos(q) * rx * 0.96, yy + Math.sin(q) * ry * 0.96); c.stroke(); } }
  const s = c.createLinearGradient(-14, 0, 14, 0); s.addColorStop(0, '#7a5036'); s.addColorStop(0.4, '#b07c54'); s.addColorStop(1, '#4e3022'); c.fillStyle = s; c.fillRect(-13, y + 8, 26, -32 - y - 4); c.lineWidth = 2.5; c.strokeStyle = INK; c.strokeRect(-13, y + 8, 26, -32 - y - 4);
  box(c, '#6e4630', -132, y, 264, 13); oval(c, '#6e4630', 0, y + 13, 132, 21, 3); box(c, '#6e4630', -130.5, y, 261, 13); oval(c, '#b98a5c', 0, y, 132, 21, 3);
  for (let i = 0; i < 3; i++) { c.strokeStyle = 'rgba(90,54,34,0.45)'; c.lineWidth = 1.6; c.beginPath(); c.ellipse(0, y, 118 - i * 26, (118 - i * 26) * 0.16, 0, 0, TAU); c.stroke(); } for (let i = 0; i < 5; i++) { const q = a + (i / 5) * TAU; oval(c, 'rgba(240,206,160,0.55)', Math.cos(q) * 106, y + Math.sin(q) * 16, 8, 2.4); }
}
export function paintTools(c) {
  // 물그릇과 헝겊, 흙덩이
  box(c, '#5e7f96', -262, -70, 84, 44, 12, 3); oval(c, '#8fc4dc', -220, -70, 42, 9, 3); oval(c, '#d8eef6', -230, -71, 12, 2.4); c.save(); c.translate(-188, -74); c.rotate(0.5); box(c, '#f0e4c8', -16, -6, 34, 24, 6, 2.5); c.restore();
  oval(c, '#a8704e', 222, -44, 58, 34, 3); oval(c, '#c48c66', 206, -58, 30, 14); oval(c, '#a8704e', 262, -32, 34, 24, 3); oval(c, '#c48c66', 254, -42, 16, 8);
}
// 손: 왼손과 오른손이 마주 감싼다. x 는 흙 겉면
export function paintHand(c, x, y, dir, k = 0) {
  c.save(); c.translate(x, y); c.scale(dir, 1); c.rotate(0.1 + k * 0.06); c.lineJoin = 'round'; c.lineCap = 'round'; const skin = '#f2c49c', dark = '#c98a64';
  c.fillStyle = '#e9e2d0'; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.moveTo(74, 14); c.lineTo(150, 74); c.lineTo(176, 34); c.lineTo(88, -18); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = skin; c.beginPath(); c.moveTo(78, 16); c.quadraticCurveTo(52, 30, 30, 24); c.quadraticCurveTo(10, 24, 1, 32); c.quadraticCurveTo(-7, 28, -3, 16); c.quadraticCurveTo(-8, 8, -3, 1); c.quadraticCurveTo(-8, -8, -1, -14); c.quadraticCurveTo(0, -26, 12, -27); c.quadraticCurveTo(40, -36, 64, -26); c.quadraticCurveTo(82, -22, 90, -14); c.closePath(); c.fill(); c.stroke();
  c.strokeStyle = dark; c.lineWidth = 2.2; for (const [y0, l] of [[-13, 32], [1, 36], [16, 30]]) { c.beginPath(); c.moveTo(2, y0); c.quadraticCurveTo(l * 0.6, y0 - 3, l, y0 + 2); c.stroke(); }
  c.fillStyle = 'rgba(168,112,78,0.5)'; for (const [q, w, r] of [[8, -18, 5], [6, 8, 6], [24, -4, 4], [10, 24, 4]]) { c.beginPath(); c.ellipse(q, w, r, r * 0.7, 0, 0, TAU); c.fill(); } c.restore();
}

// ------------------------------------------------------------ 가마
const arch = (c, w, h, y) => { c.beginPath(); c.moveTo(-w, y); c.lineTo(-w, y - h * 0.5); c.bezierCurveTo(-w, y - h * 1.05, w, y - h * 1.05, w, y - h * 0.5); c.lineTo(w, y); c.closePath(); };
export function paintKiln(c, x0, x1) {
  const W = x1 - x0, g = c.createLinearGradient(0, -400, 0, 0); g.addColorStop(0, '#1b1836'); g.addColorStop(0.55, '#4a2f52'); g.addColorStop(1, '#2a1822'); c.fillStyle = g; c.fillRect(x0, -400, W, 410);
  for (let i = 0; i < 26; i++) oval(c, `rgba(255,240,210,${0.25 + (i % 4) * 0.12})`, x0 + ((i * 83.7) % W), -388 + ((i * 37.1) % 150), 1.2 + (i % 3) * 0.4, 1.2 + (i % 3) * 0.4); oval(c, '#241a34', x0 + W * 0.2, -90, 260, 120); oval(c, '#2c1f3a', x0 + W * 0.85, -80, 300, 130);
  c.fillStyle = '#2f1d22'; c.fillRect(x0, -66, W, 76);
  // 굴뚝 쪽으로 이어 오르는 뒤 칸들
  for (const [x, y, r, k] of [[250, -190, 104, 0.42], [150, -168, 134, 0.26]]) { oval(c, mix('#a8603c', '#241626', k), x, y + 60, r, r * 1.02, 3.5); oval(c, mix('#c47e52', '#241626', k), x - r * 0.24, y + 20, r * 0.5, r * 0.34); } box(c, mix('#8a4a32', '#241626', 0.42), 300, -340, 34, 130, 5, 3.5);
  const b = c.createRadialGradient(-50, -270, 20, 0, -120, 250); b.addColorStop(0, '#d08a5c'); b.addColorStop(0.6, '#a05a3a'); b.addColorStop(1, '#5e3024'); c.fillStyle = b; c.beginPath(); c.moveTo(-196, -34); c.bezierCurveTo(-206, -300, -96, -346, 0, -346); c.bezierCurveTo(96, -346, 206, -300, 196, -34); c.closePath(); c.fill(); c.lineWidth = 4.5; c.strokeStyle = INK; c.stroke();
  c.save(); c.clip(); for (let r = 0; r < 11; r++) for (let i = -5; i < 6; i++) { const x = i * 46 + (r % 2) * 23, y = -340 + r * 29; if ((i * 7 + r * 5) % 4) continue; c.fillStyle = (i + r) % 2 ? 'rgba(60,24,18,0.24)' : 'rgba(255,214,164,0.16)'; c.beginPath(); c.roundRect(x, y, 42, 25, 6); c.fill(); } c.restore();
  // 아궁이 둘레의 돌
  c.lineWidth = 26; c.strokeStyle = '#6a3a2c'; arch(c, 104, 218, -42); c.stroke(); c.lineWidth = 4; c.strokeStyle = INK; arch(c, 118, 238, -42); c.stroke(); for (let i = 0; i < 11; i++) { const a = Math.PI * (1 - i / 10), x = Math.cos(a) * 104, y = -140 - Math.sin(a) * 98; c.save(); c.translate(x, i === 0 || i === 10 ? y + 4 : y); c.rotate(Math.PI / 2 - a); c.fillStyle = i % 2 ? '#8a4e38' : '#a0644a'; c.beginPath(); c.roundRect(-15, -13, 30, 26, 5); c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke(); c.restore(); }
  c.fillStyle = '#180a0c'; arch(c, 92, 206, -42); c.fill(); c.lineWidth = 4; c.strokeStyle = INK; c.stroke(); box(c, '#5e3024', -214, -44, 428, 24, 6, 4);
}
const heat = (h) => (h < 0.4 ? [mix('#7a1c14', '#e0491c', h / 0.4), mix('#c43a18', '#ff8c2e', h / 0.4), '#ffb45a'] : [mix('#e0491c', '#ffb23a', (h - 0.4) / 0.6), mix('#ff8c2e', '#ffe28a', (h - 0.4) / 0.6), mix('#ffd070', '#ffffff', (h - 0.4) / 0.6)]);
export function paintHeat(c, t, h, pot) {
  const P = heat(h); c.save(); arch(c, 90, 202, -42); c.clip(); const g = c.createRadialGradient(0, -70, 8, 0, -110, 190); g.addColorStop(0, rgba(P[1], 0.35 + h * 0.6)); g.addColorStop(0.5, rgba(P[0], 0.25 + h * 0.6)); g.addColorStop(1, 'rgba(30,8,14,0)'); c.fillStyle = g; c.fillRect(-100, -260, 200, 230);
  const fl = (col, H, n, w, a, s) => { c.fillStyle = rgba(col, a); for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * 172, q = H * (0.35 + h * 0.95) * (0.7 + 0.3 * Math.sin(t * (7 + i * 1.3) + i * 2.1 + s)), dx = Math.sin(t * 4.1 + i * 1.7 + s) * 12; c.beginPath(); c.moveTo(x - w, -38); c.bezierCurveTo(x - w * 0.9, -44 - q * 0.5, x + dx - 5, -44 - q * 0.6, x + dx, -44 - q); c.bezierCurveTo(x + dx + 5, -44 - q * 0.6, x + w * 0.9, -44 - q * 0.5, x + w, -38); c.fill(); } };
  fl(P[0], 150, 6, 34, 0.8, 0);
  if (pot) { const { prof, w, h: ph } = pot, s = Math.min(112 / ph, 56 / w), k = Math.min(1, h * 1.15), f = (a, b) => mix(a, b, k); paintPot(c, prof, w * s, ph * s, { y0: -52, col: [f('#a8644a', '#fff2c0'), f('#7a3a2a', '#ffc05a'), f('#3a1a18', '#e0641c')], wet: 0, ln: 2.5 }); }
  fl(P[1], 96, 6, 26, 0.75, 1.4); fl(P[2], 52, 5, 19, 0.8, 2.6); c.restore();
  c.save(); c.globalCompositeOperation = 'lighter'; const l = c.createRadialGradient(0, -120, 40, 0, -120, 330); l.addColorStop(0, rgba(P[1], 0.1 + h * 0.3)); l.addColorStop(1, rgba(P[0], 0)); c.fillStyle = l; c.fillRect(-340, -400, 680, 410); c.restore();
}
// 발풀무: k 0 부푼 채, 1 눌림
export function paintBellows(c, x, k) {
  c.save(); c.translate(x, -30); c.lineJoin = 'round'; box(c, '#5a3a28', -56, 4, 118, 14, 4, 3); const h = 50 - k * 34; c.fillStyle = '#8a4a3a'; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.moveTo(-50, 4); for (let i = 0; i < 4; i++) { c.lineTo(-50 + (i % 2 ? 0 : -7), 4 - (h * (i + 1)) / 4); } c.lineTo(46, 4 - h * 0.55); c.lineTo(46, 4); c.closePath(); c.fill(); c.stroke();
  c.strokeStyle = 'rgba(42,20,16,0.5)'; c.lineWidth = 2; for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(-50, 4 - (h * i) / 4); c.lineTo(46, 4 - (h * 0.55 * i) / 4); c.stroke(); } c.save(); c.translate(-50, 2 - h); c.rotate(0.24 * (1 - k * 0.7)); box(c, '#b98a5c', -10, -9, 122, 11, 4, 3); c.restore(); box(c, '#6a5a58', -86, -8, 34, 11, 4, 3); c.restore();
}

// 만화 얼굴의 그림: 살빛·홍조·코·입, 눈동자, 눈매, 속눈썹, 눈썹, 화장, 찍은 무늬를 한 장에 모아 그린다. 좌표는 자료의 그림 자리(uv) 그대로.
import * as THREE from 'three';
import { toonData } from './toondata.js';
import { PLANE } from './toonface.js';
import { drawInk } from './face.js';
import { drawDecals } from './decal.js';

const PI = Math.PI, clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), rgb = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
export const mixC = (a, b, t) => { const p = rgb(a), q = rgb(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const al = (h, a) => { const [r, g, b] = rgb(h); return `rgba(${r},${g},${b},${clamp(a)})`; };
// 칸: [x, y, 너비, 높이](그림 한 장에서의 비율). 선·속눈썹·눈썹은 두 눈이 함께 쓴다(바깥쪽이 왼편)
export const CELL = { skin: [0, 0, 0.655, 0.655], line: [0.675, 0.005, 0.32, 0.155], lash: [0.675, 0.17, 0.32, 0.155], brow: [0.675, 0.335, 0.32, 0.155], irisL: [0.005, 0.67, 0.24, 0.32], irisR: [0.255, 0.67, 0.24, 0.32], hi: [0.505, 0.67, 0.24, 0.32], white: [0.76, 0.67, 0.03, 0.32], flat: [0.81, 0.67, 0.03, 0.1], mouth: [0.86, 0.52, 0.135, 0.27] };
const IU = [0.09, 0.59, 0.32], IV = [0.17, 0.65];          // 눈동자 조각이 쓰는 그림 자리
export function toonUV(k, u, v, out) {
  const at = (c, a, b) => { out[0] = c[0] + clamp(a) * c[2]; out[1] = c[1] + clamp(b) * c[3]; return out; }, L = u > 0.5;
  if (k === 0) return at(CELL.skin, u, v); if (k === 1) return at(CELL.mouth, u, v); if (k === 2) return at(CELL.white, 0.5, v);
  if (k === 3 || k === 4) return at(k === 4 ? CELL.hi : L ? CELL.irisL : CELL.irisR, (u - IU[L ? 1 : 0]) / IU[2], (v - IV[0]) / IV[1]);
  return at(CELL[k === 5 ? 'line' : k === 6 ? 'lash' : 'brow'], L ? 2 - u * 2 : u * 2, v);
}
// 얼굴의 자리: 눈높이, 입 높이, 눈 가운데, 코끝, uv 를 자리(m)로 옮기는 기울기
const SPOT = { f: { ey: 0.557, my: 0.756, ex: 0.152, ny: 0.665, ku: 3.294, v0: 0.5434 }, m: { ey: 0.533, my: 0.757, ex: 0.155, ny: 0.658, ku: 3.434, v0: 0.5227 } }, KV = 3.412;

export const LOOK0 = {
  skin: '#fff0e6', fem: 1, brow: '#2a2228', eyeL: '#b0503c', eyeR: null, irisX: 1, irisY: 1, pupil: 1, irisM: 0, hl: 0, white: 0, line: '#1a1118', lineT: 1, lineLow: 1, wing: 0, lash: 1, lashLow: 0,
  crease: 0.5, creaseH: 0, bag: 0, shade: null, shadeA: 0, shadeS: 0, blush: null, blushA: 0.4, blushS: 0, flush: 0, lip: null, lipA: 0.28, lipS: 0, lipU: 1, lipL: 1, lipB: 0, mouthW: 0.045, smile: 0.7, mouthD: 1,
  bT: 12, bL: 1, bA: 0, bC: 22, bD: 1, cut: 0, noseA: 0.75, noseW: 1, freck: 0, gloss: 0, age: 0, fold: 0, stub: 0, beard: 0, beardC: null, mark: 0, ink: 0, inkC: null, decals: null,
};
const rnd = (n) => () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
const soft = (g, x, y, rx, ry, c, a, k = 0) => { if (a <= 0) return; g.save(); g.translate(x, y); g.scale(rx, ry); const r = g.createRadialGradient(0, 0, k, 0, 0, 1); r.addColorStop(0, al(c, a)); r.addColorStop(0.55, al(c, a * 0.45)); r.addColorStop(1, al(c, 0)); g.fillStyle = r; g.fillRect(-1, -1, 2, 2); g.restore(); };
const curve = (g, P) => { g.moveTo(...P[0]); for (let i = 1; i < P.length - 1; i++) { const m = [(P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2]; g.quadraticCurveTo(...P[i], ...(i === P.length - 2 ? P[i + 1] : m)); } };
const band = (g, top, bot) => { g.beginPath(); curve(g, top); const b = bot.slice().reverse(); g.lineTo(...b[0]); for (let i = 1; i < b.length - 1; i++) { const m = [(b[i][0] + b[i + 1][0]) / 2, (b[i][1] + b[i + 1][1]) / 2]; g.quadraticCurveTo(...b[i], ...(i === b.length - 2 ? b[i + 1] : m)); } g.closePath(); g.fill(); };
// 붓 자국: 가운데 줄 pts 를 따라 굵기 w(t) 로 칠한다
const stroke = (g, pts, w) => { const n = pts.length - 1, a = [], b = []; pts.forEach((p, i) => { const q = pts[Math.min(n, i + 1)], r = pts[Math.max(0, i - 1)], dx = q[0] - r[0], dy = q[1] - r[1], l = Math.hypot(dx, dy) || 1, h = w(i / n) / 2; a.push([p[0] - (dy / l) * h, p[1] + (dx / l) * h]); b.push([p[0] + (dy / l) * h, p[1] - (dx / l) * h]); }); band(g, a, b); };

// 칸 하나 안에서만 그린다. 칸의 왼쪽 위가 원점, 한 변이 w × h
const cell = (g, S, c, w, h, f) => { g.save(); g.beginPath(); g.rect(c[0] * S, c[1] * S, c[2] * S, c[3] * S); g.clip(); g.translate(c[0] * S, c[1] * S); g.scale((c[2] * S) / w, (c[3] * S) / h); g.lineCap = g.lineJoin = 'round'; f(g); g.restore(); };

let base = null;
function skin(g, o) {
  const q = o.fem ? 'f' : 'm', m = SPOT[q], B = rgb(o.skin), sh = toonData().faces[q].shade, Z = Math.sqrt(sh.length), dark = (B[0] * 0.3 + B[1] * 0.59 + B[2] * 0.11) / 255, line = mixC(o.skin, dark < 0.6 ? '#3a1210' : '#7a2f22', 0.75), glow = mixC(o.skin, dark < 0.6 ? '#a83c28' : '#d8765f', 0.5);
  // 귀와 머리 밑의 그늘
  base ||= document.createElement('canvas'); base.width = base.height = Z; const b = base.getContext('2d'), im = b.createImageData(Z, Z); for (let i = 0; i < Z * Z; i++) { const x = ((i % Z) + 0.5) / Z - 0.5, y = (Math.floor(i / Z) + 0.5) / Z, ear = Math.abs(x) > 0.27 && (y < 0.17 || y > 0.87) ? 1 : 0, r = Math.hypot(x / 0.4, (y - 0.56) / 0.42), k = (1 - Math.min(212, sh[i]) / 200) * (ear ? 0.75 : 0.42 * clamp((r - 0.72) / 0.5)); for (let c = 0; c < 3; c++) im.data[i * 4 + c] = Math.min(255, B[c] * (1 - k * [0.35, 0.85, 1][c])); im.data[i * 4 + 3] = 255; } b.putImageData(im, 0, 0);
  g.fillStyle = o.skin; g.fillRect(0, 0, 1, 1); g.imageSmoothingEnabled = true; g.drawImage(base, 0, 0, 1, 1);
  const X = [0.5 - m.ex, 0.5 + m.ex], two = (dx, dy, rx, ry, c, a, k) => { for (const s of [-1, 1]) soft(g, 0.5 + s * dx, m.ey + dy, rx, ry, c, a, k); }, pink = o.blush || (dark < 0.45 ? '#c2453a' : '#ff8a80');
  if (dark < 0.5) soft(g, 0.5, m.ny - 0.03, 0.05, 0.1, mixC(o.skin, '#ffffff', 0.35), 0.35);
  // 눈화장: 1 없음, 2 은은하게, 3 넓게, 4 눈꼬리만, 5 눈 밑까지, 6 짙게 두르기, 7 반짝이
  if (o.shadeA > 0) {
    const c = o.shade || '#c2708a', A = o.shadeA, s = o.shadeS; for (const sd of [-1, 1]) { const x = 0.5 + sd * m.ex, y = m.ey;
      if (s === 4) soft(g, x + sd * 0.055, y - 0.02, 0.06, 0.045, c, A); else { soft(g, x + sd * 0.012, y - 0.038, s === 3 ? 0.115 : 0.09, s === 3 ? 0.062 : 0.042, c, A * (s === 6 ? 1 : 0.8)); soft(g, x + sd * 0.045, y - 0.026, 0.055, 0.035, c, A * 0.7); }
      if (s === 5 || s === 6) soft(g, x + sd * 0.012, y + 0.045, 0.085, 0.024, c, A * 0.8); if (s === 6) { soft(g, x, y - 0.012, 0.1, 0.05, mixC(c, '#20101a', 0.45), A * 0.8); }
      if (s === 7) { const R = rnd(31); g.fillStyle = al('#ffffff', 0.9); for (let i = 0; i < 26; i++) { const t = (i / 25) * PI, r = 0.75 + R() * 0.5; g.beginPath(); g.arc(x - sd * Math.cos(t) * 0.075 * r, y - 0.03 - Math.sin(t) * 0.03 * r, 0.0012 + R() * 0.0018, 0, 7); g.fill(); } } }
  }
  // 눈 밑의 붉은 기와 볼: 2 앞볼에 동그랗게, 3 광대 따라, 4 콧등까지, 5 눈 밑, 6 연지
  two(m.ex, 0.05, 0.07, 0.03, pink, 0.1 + 0.22 * o.flush + o.blushA * 0.25);
  const A = o.blushA; if (A > 0) [() => two(0.2, 0.105, 0.095, 0.059, pink, A), () => {}, () => two(0.175, 0.1, 0.075, 0.062, pink, A * 1.1, 0.1), () => { two(0.215, 0.085, 0.1, 0.05, pink, A); two(0.25, 0.06, 0.07, 0.045, pink, A * 0.6); }, () => { two(0.17, 0.085, 0.1, 0.05, pink, A * 0.9); soft(g, 0.5, m.ny - 0.03, 0.1, 0.035, pink, A * 0.9); }, () => two(0.15, 0.066, 0.1, 0.03, pink, A * 1.1), () => { for (const s of [-1, 1]) { g.fillStyle = al(o.blush || '#d8283a', Math.min(1, A * 1.5)); g.beginPath(); g.arc(0.5 + s * 0.195, m.ey + 0.115, 0.026, 0, 7); g.fill(); } }][o.blushS]?.();
  // 애교살
  if (o.bag > 0.02) for (const x of X) { soft(g, x, m.ey + 0.054, 0.05, 0.013, '#ffffff', o.bag * 0.8); g.strokeStyle = al(glow, o.bag * 0.75); g.lineWidth = 0.003; g.beginPath(); g.moveTo(x - 0.045, m.ey + 0.056); g.quadraticCurveTo(x, m.ey + 0.074, x + 0.045, m.ey + 0.056); g.stroke(); }
  // 쌍꺼풀
  if (o.crease > 0.02) { g.strokeStyle = al(line, o.crease); g.lineWidth = 0.003; for (const s of [-1, 1]) { const x = 0.5 + s * m.ex, y = m.ey - 0.052 - o.creaseH * 0.012; g.beginPath(); g.moveTo(x + s * 0.064, y + 0.016); g.quadraticCurveTo(x + s * 0.013, y - 0.014, x - s * 0.054, y + 0.01); g.stroke(); } }
  // 주근깨
  if (o.freck > 0) { const R = rnd(77); for (let i = 0; i < 46 * Math.min(1.4, o.freck); i++) { const s = i % 2 ? 1 : -1, x = 0.5 + s * (0.04 + R() * 0.2), y = m.ey + 0.06 + R() * 0.075 + Math.abs(x - 0.5) * 0.06; g.fillStyle = al(mixC(o.skin, '#8a4a24', 0.62), 0.3 + 0.4 * R()); g.beginPath(); g.arc(x, y, 0.0022 + R() * 0.0022, 0, 7); g.fill(); } }
  // 나이: 눈 밑과 이마의 잔주름, 입가의 골
  if (o.age > 0.05) { const a = o.age; g.lineWidth = 0.0028; g.strokeStyle = al(line, 0.42 * a); for (const s of [-1, 1]) { const x = 0.5 + s * m.ex; g.beginPath(); g.moveTo(x - s * 0.05, m.ey + 0.058); g.quadraticCurveTo(x - s * 0.01, m.ey + 0.082, x + s * 0.045, m.ey + 0.07); g.stroke(); for (const d of [-0.012, 0.004, 0.02]) { g.beginPath(); g.moveTo(x + s * 0.092, m.ey + d * 0.6); g.lineTo(x + s * 0.118, m.ey + d * 1.7 - 0.004); g.stroke(); } } for (const [y, w] of [[-0.19, 0.12], [-0.165, 0.15]]) { g.strokeStyle = al(line, 0.24 * a); g.beginPath(); g.moveTo(0.5 - w, m.ey + y); g.quadraticCurveTo(0.5, m.ey + y - 0.012, 0.5 + w, m.ey + y); g.stroke(); } }
  if (o.fold > 0.05) for (const s of [-1, 1]) { g.fillStyle = al(line, 0.5 * o.fold); stroke(g, [[0.5 + s * 0.052, m.ny + 0.022], [0.5 + s * 0.082, m.ny + 0.05], [0.5 + s * 0.094, m.my + 0.002]], (t) => 0.005 * Math.sin(PI * (0.1 + 0.85 * t))); }
  // 코
  const nx = 0.5, ny = m.ny; g.fillStyle = al(line, o.noseA); g.beginPath(); g.ellipse(nx + 0.002, ny, 0.0044 * o.noseW, 0.0058, 0.3, 0, 7); g.fill(); soft(g, nx + 0.009, ny + 0.006, 0.02 * o.noseW, 0.015, glow, 0.55); if (o.noseW > 1.12) for (const s of [-1, 1]) { g.fillStyle = al(line, 0.5); g.beginPath(); g.ellipse(nx + s * 0.018 * o.noseW, ny + 0.007, 0.0035, 0.0028, 0, 0, 7); g.fill(); }
  // 수염 자국과 수염
  const hc = o.beardC || mixC(o.brow, '#1a1214', 0.2); if (o.stub) { const R = rnd(5); soft(g, 0.5, m.my + 0.045, 0.16, 0.06, hc, 0.2 * o.stub); soft(g, 0.5, m.my - 0.03, 0.09, 0.025, hc, 0.16 * o.stub); g.fillStyle = al(hc, 0.4); for (let i = 0; i < 360; i++) { const x = (R() - 0.5) * 0.36, y = m.my - 0.045 + R() * 0.13; if (Math.abs(x) < 0.06 && Math.abs(y - m.my) < 0.018) continue; if (y < m.my && Math.abs(x) > 0.1 + (y - m.my + 0.045) * 2) continue; g.beginPath(); g.arc(0.5 + x, y, 0.0014, 0, 7); g.fill(); } }
  // 입술과 입
  const mw = o.mouthW, my = m.my, up = o.smile * 0.0098, lipC = o.lip || (dark < 0.5 ? '#a8433c' : o.fem ? '#d9626a' : '#c0685c'), lips = (k = 1, t = 1) => { g.beginPath(); g.moveTo(nx - mw * 0.86 * k, my - up * 0.4); g.quadraticCurveTo(nx - mw * 0.35 * k, my - (0.0147 + 0.003 * o.lipB) * o.lipU * t, nx, my - 0.0098 * o.lipU * t * (1 - 0.35 * o.lipB)); g.quadraticCurveTo(nx + mw * 0.35 * k, my - (0.0147 + 0.003 * o.lipB) * o.lipU * t, nx + mw * 0.86 * k, my - up * 0.4); g.quadraticCurveTo(nx, my + 0.0264 * o.lipL * t, nx - mw * 0.86 * k, my - up * 0.4); };
  if (o.lipA > 0.01) {
    const s = o.lipS, a = o.lipA; if (s === 3 || s === 4) { for (let k = 1; k > 0.3; k -= 0.12) { g.fillStyle = al(lipC, a * 0.3); lips(k * (s === 4 ? 0.72 : 1), k); g.fill(); } } else { g.fillStyle = al(lipC, a * 0.45); lips(1.03, 1.12); g.fill(); g.fillStyle = al(lipC, a * 0.75); lips(); g.fill(); }
    if (s === 6) { g.strokeStyle = al(mixC(lipC, '#4a0c18', 0.45), Math.min(1, a)); g.lineWidth = 0.003; lips(1.02, 1.05); g.stroke(); }
    soft(g, nx - 0.002, my + 0.0088 * o.lipL, mw * 0.32, 0.005 * (s === 5 ? 1.7 : 1), '#ffffff', s === 5 ? 0.95 : 0.55);
  }
  g.strokeStyle = al(mixC(line, lipC, o.lipA > 0.6 ? 0.25 : 0), 0.9); g.lineWidth = 0.0049 * o.mouthD; g.beginPath(); g.moveTo(nx - mw, my - up); g.quadraticCurveTo(nx - mw * 0.45, my + up * 0.35, nx, my); g.quadraticCurveTo(nx + mw * 0.45, my + up * 0.35, nx + mw, my - up); g.stroke();
  if (o.lipL > 1.02 || !o.fem) { g.strokeStyle = al(glow, 0.5); g.lineWidth = 0.0036; g.beginPath(); g.moveTo(nx - 0.015, my + 0.027 * Math.max(0.9, o.lipL)); g.quadraticCurveTo(nx, my + 0.032 * Math.max(0.9, o.lipL), nx + 0.015, my + 0.027 * Math.max(0.9, o.lipL)); g.stroke(); }
  if (o.beard === 1 || o.beard === 2) { g.fillStyle = hc; for (const s of [-1, 1]) stroke(g, [[nx + s * 0.006, my - 0.032], [nx + s * 0.03, my - 0.033], [nx + s * 0.058, my - 0.014], [nx + s * 0.076, my + 0.012]], (t) => 0.021 * Math.sin(PI * Math.min(1, 0.2 + 0.8 * t)) + 0.0015); if (o.beard === 2) { const e = [[0.32, -0.19], [0.29, -0.07], [0.25, 0.004], [0.185, 0.046], [0.125, 0.054], [0.086, 0.034], [0.062, 0.046], [0.03, 0.036], [0, 0.034]], P = [...e.map(([x, y]) => [nx - x, my + y]), ...e.slice(0, -1).reverse().map(([x, y]) => [nx + x, my + y])]; g.beginPath(); curve(g, P); g.lineTo(0.9, 1); g.lineTo(0.1, 1); g.closePath(); g.fill(); } }
  // 볼과 콧등의 윤기
  if (o.gloss > 0) { soft(g, nx - 0.004, ny - 0.03, 0.009, 0.03, '#ffffff', 0.8 * o.gloss); two(0.19, 0.075, 0.05, 0.018, '#ffffff', 0.55 * o.gloss); }
  // 문신·흉터·찍은 무늬: 옛 얼굴판의 자리를 그대로 옮긴다
  if (o.ink || o.mark || o.decals?.length) { g.save(); g.translate(0.5, m.v0 - KV * PLANE.k * PLANE.y); g.scale(m.ku * PLANE.k, -KV * PLANE.k); drawInk(g, { ink: o.ink, inkC: o.inkC, deco: o.mark, eyeX: 0.38, eyeY: -0.2, eyeH: 0.27, eyeW: 0.42, skin: o.skin, line }); if (o.decals) drawDecals(g, o.decals); g.restore(); }
}
// 눈동자. 위는 짙고 아래는 환하다. 칸은 100 × 100
function iris(g, col, o) {
  const x = 50, y = 49, rx = 29.5 * o.irisX * (o.fem ? 1.05 : 1), ry = 36 * o.irisY * (o.fem ? 1.06 : 1), deep = mixC(col, '#0a0614', 0.72), glow = mixC(col, '#ffffff', 0.55), black = mixC(deep, '#000000', 0.45), el = (a, b = a, r = 0, s = 0, e = 7) => { g.beginPath(); g.ellipse(x, y, rx * a, ry * b, r, s, e); };
  g.save(); el(1); g.clip(); const q = g.createLinearGradient(0, y - ry, 0, y + ry); q.addColorStop(0, deep); q.addColorStop(0.38, mixC(col, deep, 0.45)); q.addColorStop(0.72, col); q.addColorStop(1, glow); g.fillStyle = q; g.fillRect(x - rx, y - ry, rx * 2, ry * 2);
  if (o.irisM === 8) { g.fillStyle = al(mixC(col, '#4aa0ff', 0.75), 0.8); g.fillRect(x - rx, y + ry * 0.05, rx * 2, ry); }
  g.globalAlpha = 0.35; for (let i = 0; i < 40; i++) { const a = (i / 40) * PI * 2; g.strokeStyle = i % 2 ? glow : deep; g.lineWidth = 0.75; g.beginPath(); g.moveTo(x + Math.cos(a) * rx * 0.42, y + Math.sin(a) * ry * 0.42); g.lineTo(x + Math.cos(a) * rx * 0.88, y + Math.sin(a) * ry * 0.88); g.stroke(); } g.globalAlpha = 1;
  soft(g, x, y + ry * 0.62, rx * 0.72, ry * 0.42, glow, 0.95); const M = o.irisM, p = clamp(o.pupil, 0.3, 1.8); g.fillStyle = M === 9 ? '#f6f2ff' : black;
  if (M === 6) { g.strokeStyle = al(glow, 0.75); g.lineWidth = 1.6; for (let i = 0; i < 16; i++) { const t = (i / 16) * PI * 2; g.beginPath(); g.moveTo(x + Math.cos(t) * rx * 0.46, y + Math.sin(t) * ry * 0.46); g.lineTo(x + Math.cos(t) * rx * 0.8, y + Math.sin(t) * ry * 0.8); g.stroke(); } }
  if (M === 7) { g.strokeStyle = al(glow, 0.65); g.lineWidth = 1.4; for (const e of [0.56, 0.72, 0.88]) { g.beginPath(); for (let i = 0; i <= 60; i++) { const t = (i / 60) * PI * 2, l = e + 0.045 * Math.sin(t * 8); g.lineTo(x + Math.cos(t) * rx * l, y + Math.sin(t) * ry * l); } g.stroke(); } }
  if (M === 2) { g.beginPath(); g.ellipse(x, y, rx * 0.17 * p, ry * 0.74, 0, 0, 7); g.fill(); } else if (M === 5) { g.beginPath(); for (let i = 0; i < 10; i++) { const t = (i / 10) * PI * 2 - PI / 2, e = (i % 2 ? 0.26 : 0.6) * p; g.lineTo(x + Math.cos(t) * rx * e, y + Math.sin(t) * ry * e); } g.fill(); } else if (M === 4) { for (let i = 0; i < 5; i++) { const t = (i / 5) * PI * 2 - PI / 2; g.beginPath(); g.ellipse(x + Math.cos(t) * rx * 0.3 * p, y + Math.sin(t) * ry * 0.3 * p, rx * 0.24 * p, ry * 0.24 * p, 0, 0, 7); g.fill(); } g.fillStyle = al(glow, 0.9); g.beginPath(); g.ellipse(x, y, rx * 0.13, ry * 0.13, 0, 0, 7); g.fill(); } else { el(0.38 * p, 0.42 * p); g.fill(); if (M !== 9) { g.strokeStyle = al(glow, 0.5); g.lineWidth = 1; el(0.44 * p, 0.48 * p, 0, 0.5, 2.6); g.stroke(); } }
  if (M === 3) { g.strokeStyle = al(glow, 0.95); g.lineWidth = 2.4; el(0.68); g.stroke(); }
  const s = g.createLinearGradient(0, y - ry, 0, y - ry * 0.1); s.addColorStop(0, al('#0a0614', 0.75)); s.addColorStop(1, al('#0a0614', 0)); g.fillStyle = s; g.fillRect(x - rx, y - ry, rx * 2, ry); g.restore(); g.strokeStyle = black; g.lineWidth = 2.5; el(0.98); g.stroke();
}
// 눈빛: 0·1 본디, 2 별, 3 점 셋, 4 꽃잎, 5 큰 빛, 6 없음 (차례는 shared/face.js 의 hlM)
function shine(g, o) {
  const x = 50, y = 49, rx = 29.5 * o.irisX, ry = 36 * o.irisY, dot = (a, b, c, d, r = -0.3) => { g.beginPath(); g.ellipse(x + a * rx, y + b * ry, c * rx, d * ry, r, 0, 7); g.fill(); }, m = o.hl; g.fillStyle = '#ffffff';
  if (m === 6) return; if (m === 1) { g.lineWidth = 5; g.strokeStyle = '#ffffff'; g.beginPath(); g.ellipse(x, y, rx * 0.62, ry * 0.62, 0, PI * 1.02, PI * 1.6); g.stroke(); dot(0.36, 0.46, 0.13, 0.11); return; }
  if (m === 2) { for (const [a, b, r] of [[-0.34, -0.42, 0.36], [0.38, 0.44, 0.18]]) { g.beginPath(); for (let i = 0; i < 8; i++) { const t = (i / 8) * PI * 2 - PI / 2, e = i % 2 ? r * 0.36 : r; g.lineTo(x + a * rx + Math.cos(t) * e * rx, y + b * ry + Math.sin(t) * e * rx); } g.fill(); } return; }
  if (m === 3) { dot(-0.36, -0.46, 0.2, 0.17); dot(0.06, -0.62, 0.12, 0.1); dot(-0.56, -0.12, 0.1, 0.09); dot(0.36, 0.46, 0.12, 0.1); return; }
  if (m === 4) { for (let i = 0; i < 5; i++) { const t = (i / 5) * PI * 2 - PI / 2; g.beginPath(); g.arc(x - 0.32 * rx + Math.cos(t) * 3.6, y - 0.42 * ry + Math.sin(t) * 3.6, 3, 0, 7); g.fill(); } dot(0.36, 0.46, 0.13, 0.11); return; }
  if (m === 5) { dot(-0.28, -0.4, 0.42, 0.34); dot(0.36, 0.44, 0.2, 0.17); dot(-0.02, 0.68, 0.1, 0.07); return; }
  dot(-0.34, -0.42, 0.3, 0.25); dot(0.36, 0.46, 0.13, 0.11);
}
// 눈매. 칸은 512 × 256, 바깥 꼬리가 왼쪽. 위 띠의 아래 끝(y 120)이 눈꺼풀 가장자리, 아래 띠는 y 128 부터
function lids(g, o) {
  const T = (o.fem ? 28 : 25) * o.lineT, col = o.line, e = 120, a = 92, b = 500, n = 14, top = [], bot = [], W = (o.fem ? 4 : 0) + [0, 14, 30, -24, 18, 10][o.wing]; g.fillStyle = col;
  for (let i = 0; i <= n; i++) { const u = i / n, x = a + (b - a) * u, th = T * Math.pow(Math.sin(PI * Math.min(1, 0.12 + 0.88 * (1 - u) ** 0.7)), 0.6) * (0.35 + 0.65 * (1 - u) ** 0.5) + 3; top.push([x, e - th]); bot.push([x, e + 2]); } band(g, top, bot);
  if (o.fem || o.wing) { const L = [34, 62, 58, 52, 60, 46][o.wing]; g.beginPath(); g.moveTo(a + 60, e - T * 0.9); g.quadraticCurveTo(a + 6, e - T * 0.95 - W * 0.4, a - L, e - T * 0.6 - W); g.quadraticCurveTo(a - 4, e - T * 0.2, a + 40, e + 2); g.fill(); if (o.wing === 4) { g.beginPath(); g.moveTo(a + 36, e - 4); g.quadraticCurveTo(a, e + 2, a - 46, e - 2 + 10); g.quadraticCurveTo(a, e + 12, a + 40, e + 2); g.fill(); } }
  // 아랫눈매
  const k = 5 * o.lineLow * (o.wing === 5 ? 2.2 : 1), to = o.wing === 5 ? 300 : 170, p = [], q = []; g.globalAlpha = o.wing === 5 ? 0.95 : 0.8; for (let i = 0; i <= 9; i++) { const u = i / 9, x = 140 + to * u, th = k * (1 - u) ** 0.8 + 0.5; p.push([x, 126]); q.push([x, 128 + th]); } band(g, p, q); g.globalAlpha = 1;
}
function lash(g, o) {
  if (o.lash > 0.05) { g.fillStyle = o.line; const N = 4 + (o.lash > 1.25 ? 2 : 0), H = 31 * o.lash; for (let i = 0; i < N; i++) { const u = i / (N - 1), x = 120 + u * 70 * (N > 4 ? 1.5 : 1), h = H * (1 - u * 0.55); g.beginPath(); g.moveTo(x - 9, 118); g.quadraticCurveTo(x - 12, 118 - h * 0.6, x - 22 + u * 14, 118 - h); g.quadraticCurveTo(x + 2, 118 - h * 0.5, x + 11, 118); g.fill(); } }
  if (o.lashLow > 0.05) { g.fillStyle = al(o.line, 0.85); for (let i = 0; i < 4; i++) { const x = 160 + i * 34, h = 20 * o.lashLow * (1 - i * 0.14); g.beginPath(); g.moveTo(x - 4, 130); g.quadraticCurveTo(x - 6, 130 + h * 0.6, x - 12 + i * 2, 130 + h); g.quadraticCurveTo(x, 130 + h * 0.5, x + 4, 130); g.fill(); } }
}
function brow(g, o) {
  const n = 12, top = [], bot = [], y = 142, mid = 268, half = 184 * clamp(o.bL, 0.35, 1.18); g.fillStyle = al(o.bD > 1 ? mixC(o.brow, '#0e080c', Math.min(0.75, (o.bD - 1) * 2)) : o.brow, clamp(o.bD, 0.15, 1));
  for (let i = 0; i <= n; i++) { const u = i / n, x = mid + 0.35 * (184 - half) - half + half * 2 * u, arch = -Math.sin(PI * Math.min(1, 0.25 + u * 0.85)) * o.bC + (u - 0.5) * o.bA, w = o.bT * Math.sin(PI * (0.08 + 0.84 * u)) ** 0.5 * (u > 0.96 ? 0.75 : 1); top.push([x, y + arch - w * 0.5]); bot.push([x, y + arch + w * 0.5]); } band(g, top, bot);
  if (o.cut) { g.globalCompositeOperation = 'destination-out'; g.lineWidth = 9; g.strokeStyle = '#000'; g.beginPath(); g.moveTo(178, y - 40); g.lineTo(156, y + 26); g.stroke(); g.globalCompositeOperation = 'source-over'; }
}
// 입속: 왼쪽 위가 이, 오른쪽 위가 혀, 아래가 안쪽 벽
function mouth(g) {
  const wall = '#a8464f'; g.fillStyle = wall; g.fillRect(0, 0, 1, 1); const q = g.createLinearGradient(0, 0.5, 0, 1); q.addColorStop(0, '#7c2c38'); q.addColorStop(0.5, '#98404a'); q.addColorStop(1, '#b8565c'); g.fillStyle = q; g.fillRect(0, 0.5, 1, 0.5);
  g.fillStyle = '#e57f83'; g.beginPath(); g.ellipse(0.5, 0.34, 0.29, 0.15, 0, 0, 7); g.fill(); g.fillStyle = '#e57f83'; g.fillRect(0.5, 0.18, 0.3, 0.3);
  g.fillStyle = '#fbf8f4'; g.fillRect(0, 0, 0.495, 0.26); g.fillStyle = '#e2aaa6'; g.fillRect(0, 0.26, 0.495, 0.24);          // 윗니는 희게, 아랫니는 그늘에 묻힌다
}
export function paintToon(g, S, look) {
  const o = { ...LOOK0, ...look }; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, S, S);
  cell(g, S, CELL.skin, 1, 1, () => skin(g, o)); cell(g, S, CELL.mouth, 1, 1, mouth); cell(g, S, CELL.flat, 1, 1, () => { g.fillStyle = o.skin; g.fillRect(0, 0, 1, 1); });
  cell(g, S, CELL.irisL, 100, 100, () => iris(g, o.eyeL, o)); cell(g, S, CELL.irisR, 100, 100, () => iris(g, o.eyeR || o.eyeL, o)); cell(g, S, CELL.hi, 100, 100, () => shine(g, o));
  cell(g, S, CELL.white, 1, 1, () => { const w = o.white, a = w < 0 ? mixC('#ffffff', '#c9a88c', -w * 0.6) : '#ffffff', b = mixC(w < 0 ? mixC('#c9c0d8', '#a08a80', -w * 0.6) : '#c9c0d8', '#ffffff', Math.max(0, w) * 0.6), q = g.createLinearGradient(0, 0, 0, 1); q.addColorStop(0, b); q.addColorStop(0.42, b); q.addColorStop(0.5, a); q.addColorStop(1, a); g.fillStyle = q; g.fillRect(0, 0, 1, 1); });
  cell(g, S, CELL.line, 512, 256, () => lids(g, o)); cell(g, S, CELL.lash, 512, 256, () => lash(g, o)); cell(g, S, CELL.brow, 512, 256, () => brow(g, o));
}
export function toonTexture(S) {
  const cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'), t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.flipY = false; t.premultiplyAlpha = true;
  return { tex: t, cv, paint(o) { paintToon(g, S, o); t.needsUpdate = true; } };
}

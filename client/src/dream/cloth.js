// 꿈속의 그림들: 조각보 이불 무늬, 가운데 수, 달의 얼굴. 모두 캔버스에 그려 무늬 칸으로 쓴다
import * as THREE from 'three';
import { rng } from '../models/util.js';

const TAU = Math.PI * 2;
const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const tex = (c, rep = false) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const mix = (a, b, k) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();
const lum = (c) => { const q = new THREE.Color(c); return q.r * 0.3 + q.g * 0.59 + q.b * 0.11; };
const petal = (g, x, y, r, n, a0 = 0, w = 0.42) => { for (let i = 0; i < n; i++) { const a = a0 + (i / n) * TAU; g.beginPath(); g.ellipse(x + Math.cos(a) * r * 0.58, y + Math.sin(a) * r * 0.58, r * 0.46, r * w * 0.7, a, 0, TAU); g.fill(); } };
const star = (g, x, y, r, k = 0.42, n = 5, a0 = -Math.PI / 2) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = a0 + (i / (n * 2)) * TAU, q = i % 2 ? r * k : r; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); };
const moonCut = (g, x, y, r, a = -0.6) => { g.beginPath(); g.arc(x, y, r, a + 0.62, a - 0.62 + TAU); g.arc(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.82, a - 0.95 + TAU, a + 0.95, true); g.closePath(); g.fill(); };
// 구름무늬: 말린 고사리 세 덩이와 꼬리
const cloud = (g, x, y, r) => { g.beginPath(); for (const [dx, dy, q] of [[-0.55, 0.12, 0.36], [0, -0.16, 0.48], [0.56, 0.14, 0.34]]) { g.moveTo(x + dx * r + q * r, y + dy * r); g.arc(x + dx * r, y + dy * r, q * r, 0, TAU); } g.fill(); g.fillRect(x - r * 0.9, y + r * 0.2, r * 1.8, r * 0.28); };
// 실로 뜬 땀
const stitch = (g, x0, y0, x1, y1, col, w, on = 9, off = 7) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.setLineDash([on, off]); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.setLineDash([]); };

const MOTIF = [
  (g, x, y, r) => { petal(g, x, y, r * 0.78, 5, -Math.PI / 2, 0.62); }, (g, x, y, r) => star(g, x, y, r * 0.66), (g, x, y, r) => moonCut(g, x, y, r * 0.52), (g, x, y, r) => cloud(g, x, y, r * 0.7),
  (g, x, y, r) => { petal(g, x, y, r * 0.72, 8, 0, 0.34); }, (g, x, y, r) => { for (const [i, j] of [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]]) { g.beginPath(); g.arc(x + i * r * 0.44, y + j * r * 0.44, r * 0.13, 0, TAU); g.fill(); } },
];
// 이불 한 장(되풀이해 깐다). 칸은 6×6, 어떤 칸은 다시 넷이나 둘로 나뉜다
export function quiltTexture(cloth, size = 1024) {
  const [c, g] = canvas(size), R = rng(17), N = 6, S = size / N, last = [];
  const pick = (x, y) => { for (let t = 0; t < 9; t++) { const i = Math.floor(R() * cloth.length); if (last[(y * N + x - 1)] !== i && last[(y - 1) * N + x] !== i) { last[y * N + x] = i; return cloth[i]; } } return cloth[0]; };
  const piece = (x, y, w, h, col, motif) => {
    g.fillStyle = col; g.fillRect(x, y, w, h);
    // 천의 결
    g.globalAlpha = 0.07; g.fillStyle = lum(col) > 0.4 ? '#3a2040' : '#ffffff'; for (let i = 2; i < w; i += 6) g.fillRect(x + i, y, 1.6, h); for (let i = 2; i < h; i += 6) g.fillRect(x, y + i, w, 1.6); g.globalAlpha = 1;
    // 솜이 든 도톰함: 가운데는 밝고 시접은 짙다
    const q = g.createRadialGradient(x + w * 0.42, y + h * 0.38, 0, x + w / 2, y + h / 2, Math.hypot(w, h) * 0.56); q.addColorStop(0, 'rgba(255,255,255,.2)'); q.addColorStop(0.5, 'rgba(255,255,255,0)'); q.addColorStop(1, 'rgba(24,8,48,.4)'); g.fillStyle = q; g.fillRect(x, y, w, h);
    const m = Math.min(w, h), thread = mix(col, lum(col) > 0.42 ? '#3c1c50' : '#fff6e0', 0.62);
    if (motif >= 0) { g.save(); g.shadowColor = 'rgba(20,8,40,.35)'; g.shadowBlur = 4; g.shadowOffsetY = 2; g.fillStyle = mix(col, lum(col) > 0.42 ? cloth[(motif + 2) % cloth.length] : '#fff2d4', 0.78); MOTIF[motif](g, x + w / 2, y + h / 2, m * 0.5); g.restore(); }
    const e = 10; stitch(g, x + e, y + e, x + w - e, y + e, thread, 2.4); stitch(g, x + e, y + h - e, x + w - e, y + h - e, thread, 2.4); stitch(g, x + e, y + e, x + e, y + h - e, thread, 2.4); stitch(g, x + w - e, y + e, x + w - e, y + h - e, thread, 2.4);
    g.strokeStyle = 'rgba(30,10,52,.55)'; g.lineWidth = 3.4; g.strokeRect(x, y, w, h);
  };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const X = x * S, Y = y * S, k = R(), col = pick(x, y), o = cloth[(cloth.indexOf(col) + 1 + Math.floor(R() * (cloth.length - 1))) % cloth.length];
    if (k < 0.18) { piece(X, Y, S / 2, S, col, -1); piece(X + S / 2, Y, S / 2, S, o, -1); } else if (k < 0.36) { for (let i = 0; i < 4; i++) piece(X + (i % 2) * S / 2, Y + (i >> 1) * S / 2, S / 2, S / 2, (i === 0 || i === 3) ? col : o, i === 0 ? Math.floor(R() * 6) : -1); }
    else if (k < 0.46) { for (let i = 0; i < 4; i++) piece(X, Y + (i * S) / 4, S, S / 4, i % 2 ? col : o, -1); } else piece(X, Y, S, S, col, R() < 0.72 ? Math.floor(R() * 6) : -1);
  }
  return tex(c, true);
}

// 이불 한가운데의 수: 연꽃 테 안에서 잠든 쇠동이. 둘레는 비어 있다(alpha)
export function medalTexture(cloth, size = 1024) {
  const [c, g] = canvas(size), C = size / 2, k = size / 1024, dark = '#2a1c4c';
  const disc = (r, col) => { g.fillStyle = col; g.beginPath(); g.arc(C, C, r * k, 0, TAU); g.fill(); };
  const ring = (r, col, w, dash) => { g.strokeStyle = col; g.lineWidth = w * k; g.setLineDash(dash ? dash.map((v) => v * k) : []); g.lineCap = 'round'; g.beginPath(); g.arc(C, C, r * k, 0, TAU); g.stroke(); g.setLineDash([]); };
  // 바깥 꽃잎 열여섯 장
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; g.save(); g.translate(C, C); g.rotate(a); g.fillStyle = cloth[i % cloth.length]; g.strokeStyle = dark; g.lineWidth = 6 * k; g.beginPath(); g.moveTo(380 * k, -78 * k); g.quadraticCurveTo(505 * k, -64 * k, 506 * k, 0); g.quadraticCurveTo(505 * k, 64 * k, 380 * k, 78 * k); g.closePath(); g.fill(); g.stroke(); g.strokeStyle = 'rgba(255,248,224,.8)'; g.lineWidth = 4 * k; g.setLineDash([12 * k, 10 * k]); g.beginPath(); g.moveTo(400 * k, -54 * k); g.quadraticCurveTo(478 * k, -44 * k, 480 * k, 0); g.quadraticCurveTo(478 * k, 44 * k, 400 * k, 54 * k); g.stroke(); g.restore(); }
  disc(396, dark); disc(386, '#f3e6c8'); disc(346, dark); disc(338, mix(cloth[2], '#1c1846', 0.55));
  // 색동 테
  for (let i = 0; i < 40; i++) { g.fillStyle = cloth[(i * 3) % cloth.length]; g.beginPath(); g.arc(C, C, 380 * k, (i / 40) * TAU, ((i + 0.94) / 40) * TAU); g.arc(C, C, 352 * k, ((i + 0.94) / 40) * TAU, (i / 40) * TAU, true); g.fill(); }
  ring(322, 'rgba(255,240,196,.75)', 4, [14, 11]);
  // 잔별과 구름
  g.fillStyle = '#fff0b8'; const R = rng(5); for (let i = 0; i < 26; i++) { const a = R() * TAU, r = (190 + R() * 118) * k; star(g, C + Math.cos(a) * r, C + Math.sin(a) * r, (6 + R() * 12) * k, 0.36, 4); }
  g.fillStyle = 'rgba(214,204,255,.5)'; cloud(g, C - 190 * k, C + 150 * k, 92 * k); cloud(g, C + 196 * k, C - 138 * k, 80 * k);
  // 잠든 쇠동이: 몸을 말고 코를 앞발에 얹었다
  g.save(); g.translate(C, C + 16 * k); g.scale(k, k); g.lineJoin = 'round'; g.strokeStyle = dark; g.lineWidth = 9;
  const blob = (fn, f) => { g.fillStyle = f; g.beginPath(); fn(); g.fill(); g.stroke(); };
  g.fillStyle = '#f3cf6a'; g.lineWidth = 7; g.save(); g.translate(120, -196); moonCut(g, 0, 0, 58, -0.4); g.restore(); g.lineWidth = 9;
  for (let i = 0; i < 8; i++) { const a = -2.75 + i * 0.29; g.save(); g.translate(18 + Math.cos(a) * 172, 22 + Math.sin(a) * 134); g.rotate(a + Math.PI / 2); blob(() => { g.moveTo(-19, 14); g.lineTo(0, -46); g.lineTo(19, 14); g.closePath(); }, '#56619c'); g.restore(); }
  blob(() => g.ellipse(20, 40, 178, 134, 0, 0, TAU), '#8d9bd0'); blob(() => g.ellipse(150, 118, 58, 40, -0.2, 0, TAU), '#8d9bd0');
  g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.ellipse(-6, -24, 118, 56, -0.1, 0, TAU); g.fill();
  blob(() => g.ellipse(-128, 40, 50, 60, 0.35, 0, TAU), '#7f8dc4'); g.fillStyle = '#f39ab0'; g.beginPath(); g.ellipse(-130, 44, 30, 40, 0.35, 0, TAU); g.fill();
  blob(() => g.ellipse(-52, 70, 104, 88, 0.1, 0, TAU), '#9aa8da'); blob(() => g.ellipse(46, 46, 36, 50, -0.6, 0, TAU), '#7f8dc4'); g.fillStyle = '#f39ab0'; g.beginPath(); g.ellipse(48, 48, 21, 34, -0.6, 0, TAU); g.fill();
  blob(() => { g.moveTo(-86, 92); g.quadraticCurveTo(-118, 150, -58, 166); g.quadraticCurveTo(-26, 172, -26, 146); g.quadraticCurveTo(-58, 142, -44, 100); }, '#9aa8da');
  g.lineWidth = 10; g.lineCap = 'round'; for (const s of [-1, 1]) { g.beginPath(); g.arc(-54 + s * 50, 74, 17, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); } g.fillStyle = 'rgba(243,154,176,.8)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(-54 + s * 74, 104, 15, 10, 0, 0, TAU); g.fill(); }
  g.restore();
  return tex(c);
}

// 달의 얼굴. mode: 0 자는 얼굴, 1 노래하는 얼굴(눈을 손으로 가렸다), 2 눈을 뜬 얼굴
export function moonTexture(mode, size = 512) {
  const [c, g] = canvas(size), C = size / 2, k = size / 512; g.translate(C, C); g.scale(k, k);
  const halo = g.createRadialGradient(0, 0, 150, 0, 0, 254); halo.addColorStop(0, mode === 2 ? 'rgba(255,120,110,.75)' : 'rgba(255,236,180,.62)'); halo.addColorStop(0.4, mode === 2 ? 'rgba(255,90,110,.24)' : 'rgba(255,226,170,.2)'); halo.addColorStop(1, 'rgba(255,220,160,0)'); g.fillStyle = halo; g.beginPath(); g.arc(0, 0, 254, 0, TAU); g.fill();
  const body = g.createRadialGradient(-50, -60, 20, 0, 0, 172); body.addColorStop(0, '#fffdf0'); body.addColorStop(0.62, mode === 2 ? '#ffe2b0' : '#fff0c4'); body.addColorStop(1, mode === 2 ? '#f4a878' : '#f2d08a'); g.fillStyle = body; g.beginPath(); g.arc(0, 0, 170, 0, TAU); g.fill(); g.lineWidth = 7; g.strokeStyle = '#6a3f6e'; g.stroke();
  g.fillStyle = 'rgba(214,160,96,.3)'; for (const [x, y, r] of [[-104, -76, 21], [-78, -112, 11], [112, 62, 24], [84, 104, 13], [96, -92, 14], [-116, 70, 13]]) { g.beginPath(); g.ellipse(x, y, r, r * 0.86, 0.3, 0, TAU); g.fill(); }
  const ink = '#4a2a56'; g.strokeStyle = g.fillStyle = ink; g.lineCap = 'round';
  g.fillStyle = 'rgba(255,120,130,.5)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 98, 34, 27, 17, 0, 0, TAU); g.fill(); } g.fillStyle = ink;
  if (mode === 0) { g.lineWidth = 10; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 58, -10, 27, 0.12 * Math.PI, 0.88 * Math.PI); g.stroke(); for (const a of [0.24, 0.5, 0.76]) { g.beginPath(); g.moveTo(s * 58 + Math.cos(a * Math.PI) * 28, -10 + Math.sin(a * Math.PI) * 28); g.lineTo(s * 58 + Math.cos(a * Math.PI) * 38, -10 + Math.sin(a * Math.PI) * 39); g.stroke(); } } g.lineWidth = 8; g.beginPath(); g.arc(0, 44, 18, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); }
  else if (mode === 1) {      // 두 손으로 눈을 가리고 노래한다. 손가락 사이가 살짝 벌어졌다
    g.beginPath(); g.ellipse(0, 72, 27, 34, 0, 0, TAU); g.fill(); g.fillStyle = '#ff8a94'; g.beginPath(); g.ellipse(0, 90, 18, 13, 0, 0, TAU); g.fill();
    for (const s of [-1, 1]) { g.save(); g.translate(s * 62, 4); g.scale(s, 1); g.lineWidth = 6; g.strokeStyle = '#6a3f6e'; for (const [x, a, l] of [[-34, 0.14, 62], [-12, 0.04, 72], [11, -0.05, 70], [32, -0.16, 58]]) { g.save(); g.translate(x, 18); g.rotate(a); g.fillStyle = '#fff6dc'; g.beginPath(); g.roundRect(-13, -l, 26, l + 12, 13); g.fill(); g.stroke(); g.restore(); } g.fillStyle = '#fff6dc'; g.beginPath(); g.ellipse(0, 32, 49, 31, 0, 0, TAU); g.fill(); g.stroke(); g.fillRect(-40, 10, 80, 18); g.restore(); }
  } else {      // 부릅뜬 눈
    for (const s of [-1, 1]) {
      g.fillStyle = '#fffef8'; g.strokeStyle = ink; g.lineWidth = 9; g.beginPath(); g.arc(s * 60, -6, 46, 0, TAU); g.fill(); g.stroke();
      const q = g.createRadialGradient(s * 60, 2, 4, s * 60, 0, 27); q.addColorStop(0, '#ffcf4a'); q.addColorStop(1, '#ff4a3a'); g.fillStyle = q; g.beginPath(); g.arc(s * 60, 2, 27, 0, TAU); g.fill(); g.fillStyle = '#2a0f22'; g.beginPath(); g.ellipse(s * 60, 2, 8, 19, 0, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(s * 60 - 9, -9, 7, 0, TAU); g.fill();
      g.lineWidth = 14; g.beginPath(); g.moveTo(s * 22, -56); g.quadraticCurveTo(s * 66, -84, s * 108, -52); g.stroke();
    }
    g.lineWidth = 9; g.beginPath(); g.moveTo(-34, 84); g.quadraticCurveTo(-17, 70, 0, 84); g.quadraticCurveTo(17, 98, 34, 84); g.stroke();
  }
  return tex(c);
}
export { mix, lum };

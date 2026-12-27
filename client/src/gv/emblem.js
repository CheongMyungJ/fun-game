// 문파의 문장: 바탕 천 위에 무늬 하나. 깃발의 결, 등에 진 큰기, 창의 그림이 모두 여기서 나온다.
//   무늬는 100x100 칸의 SVG 길로 적는다. f 채움, s 선(굵기), x 바탕빛으로 파내는 자리
import * as THREE from 'three';
import { CLOTHS, INKS, MARKS_V, markFrom, markOf } from '@shared/gvil.js';

const ring = (cx, cy, r) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0z`;
const oval = (cx, cy, a, b, deg = 0) => { const t = (deg * Math.PI) / 180, x = Math.cos(t) * a, y = Math.sin(t) * a; return `M${(cx - x).toFixed(1)} ${(cy - y).toFixed(1)}A${a} ${b} ${deg} 1 0 ${(cx + x).toFixed(1)} ${(cy + y).toFixed(1)}A${a} ${b} ${deg} 1 0 ${(cx - x).toFixed(1)} ${(cy - y).toFixed(1)}z`; };
const petals = (n, r, a, b, from = -90) => Array.from({ length: n }, (_, i) => { const d = from + (i * 360) / n, t = (d * Math.PI) / 180; return oval(50 + Math.cos(t) * r, 50 + Math.sin(t) * r, a, b, d); }).join('');
const MARK = [
  // 범 발자국
  { f: 'M50 47C36 47 24 61 24 72C24 82 33 85 41 82C47 80 53 80 59 82C67 85 76 82 76 72C76 61 64 47 50 47z' + oval(21, 43, 8.5, 12, -18) + oval(39, 26, 9, 13.5, -5) + oval(61, 26, 9, 13.5, 5) + oval(79, 43, 8.5, 12, 18) },
  // 소나무
  { f: 'M50 6C36 6 27 14 27 22C16 24 12 32 17 39C8 42 6 54 16 58C26 62 36 60 44 57L42 88H58L56 57C64 60 74 62 84 58C94 54 92 42 83 39C88 32 84 24 73 22C73 14 64 6 50 6zM30 92C38 87 62 87 70 92L72 95H28z', x: 'M30 40C38 34 46 36 50 41C54 36 62 34 70 40C62 41 56 44 50 48C44 44 38 41 30 40zM36 23C42 18 58 18 64 23C58 24 54 26 50 29C46 26 42 24 36 23z' },
  // 초승달
  { f: 'M62 10A41 41 0 1 0 88 68A33 33 0 1 1 62 10z' + oval(77, 30, 3.2, 12) + oval(77, 30, 12, 3.2) },
  // 해돋이
  { f: 'M22 62A28 28 0 0 1 78 62zM8 68H92V74H8zM18 80H82V85.500H18zM31 91H69V95.500H31zM47.500 8H52.500L52 27H48zM19 17L23 14L35 29L31.500 32zM81 17L77 14L65 29L68.500 32zM4 41L6.500 36.500L24 45L21.500 49.500zM96 41L93.500 36.500L76 45L78.500 49.500z' },
  // 물결
  { s: ['M6 34C14 16 34 14 40 28C44 38 34 44 28 38C36 50 56 48 62 34C66 24 84 20 94 32', 8], f: '', s2: ['M4 60C14 48 24 48 34 60S54 72 64 60S84 48 96 60M4 80C14 68 24 68 34 80S54 92 64 80S84 68 96 80', 7] },
  // 연꽃
  { f: 'M50 12C62 26 64 48 50 68C36 48 38 26 50 12zM30 24C42 32 48 50 46 70C30 62 24 42 30 24zM70 24C58 32 52 50 54 70C70 62 76 42 70 24zM10 42C26 42 40 54 44 73C26 74 12 60 10 42zM90 42C74 42 60 54 56 73C74 74 88 60 90 42zM18 80C36 86 64 86 82 80C74 92 26 92 18 80z' },
  // 매화
  { f: petals(5, 25, 19, 17.5), x: ring(50, 50, 10) + petals(5, 15.5, 5, 1.300), f2: ring(50, 50, 5.5) + petals(5, 21.5, 2.6, 2.6) },
  // 산봉우리
  { f: 'M4 82L30 34L40 50L56 16L96 82zM14 88H86V94H14z', x: 'M56 30L48 47L54 53L58 46L63 54L68 50zM30 46L24 57L29 61L33 56L37 59z' },
  // 칼 두 자루
  { f: 'M86 6L92 8L90 16L42 66L34 58zM14 6L8 8L10 16L58 66L66 58zM24 56L46 78L41 83L19 61zM76 56L54 78L59 83L81 61zM27 72L33 78L18 94C13 95 10 92 11 87zM73 72L67 78L82 94C87 95 90 92 89 87z' },
  // 구름
  { s: ['M20 70C4 68 4 46 20 46C20 28 44 22 52 36C62 24 84 32 80 50C96 52 94 70 80 70zM34 58C30 48 44 44 48 52M56 56C56 46 70 44 72 54', 8], f: 'M30 80H92V87H30zM12 80H22V87H12z' },
  // 물고기
  { f: 'M6 50C20 26 52 22 72 44C80 38 88 32 95 31C90 43 90 57 95 69C88 68 80 62 72 56C52 78 20 74 6 50zM40 24C46 14 58 14 64 24C56 26 48 26 40 24zM42 76C48 84 56 84 60 77C54 74 48 74 42 76z', x: ring(23, 46, 4.5) + 'M36 34C44 44 44 56 36 66L40 67C49 56 49 44 40 33zM52 36C58 45 58 55 52 64L55.500 63C62 54 62 46 55.500 37z' },
  // 번개
  { f: 'M58 4L18 54H44L34 96L82 40H54L70 4z' },
];
if (MARK.length !== MARKS_V.length) throw new Error('문장의 무늬 수');

// 천 위에 무늬를 그린다. ctx 의 (x, y) 를 왼쪽 위로 하는 s 크기의 칸
export function paintMark(ctx, em, x, y, s) {
  if (typeof Path2D === 'undefined') return;
  const M = MARK[em[0]], ink = INKS[em[2]][0], bg = CLOTHS[em[1]][0];
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 100, s / 100); ctx.lineCap = ctx.lineJoin = 'round';
  ctx.fillStyle = ink; ctx.strokeStyle = ink;
  if (M.f) ctx.fill(new Path2D(M.f));
  for (const q of [M.s, M.s2]) if (q) { ctx.lineWidth = q[1]; ctx.stroke(new Path2D(q[0])); }
  if (M.x) { ctx.fillStyle = bg; ctx.fill(new Path2D(M.x)); }
  if (M.f2) { ctx.fillStyle = ink; ctx.fill(new Path2D(M.f2)); }
  ctx.restore();
}
// 창에 넣는 그림. round: 둥근 문장
export function markSvg(em, o = {}) {
  const M = MARK[em[0]], ink = INKS[em[2]][0], bg = CLOTHS[em[1]][0], st = (q) => (q ? `<path d="${q[0]}" fill="none" stroke="${ink}" stroke-width="${q[1]}" stroke-linecap="round" stroke-linejoin="round"/>` : '');
  return `<svg viewBox="0 0 100 100" class="gvm" aria-hidden="true">${o.bare ? '' : `<rect width="100" height="100" rx="${o.rx ?? 26}" fill="${bg}"/><rect x="3" y="3" width="94" height="94" rx="${(o.rx ?? 26) - 3}" fill="none" stroke="${ink}" stroke-opacity=".34" stroke-width="2.4"/>`}`
    + `<g transform="translate(${o.bare ? 0 : 16} ${o.bare ? 0 : 16}) scale(${o.bare ? 1 : 0.68})">${M.f ? `<path d="${M.f}" fill="${ink}"/>` : ''}${st(M.s)}${st(M.s2)}${M.x ? `<path d="${M.x}" fill="${bg}"/>` : ''}${M.f2 ? `<path d="${M.f2}" fill="${ink}"/>` : ''}</g></svg>`;
}

// 깃발의 결. kind: 'long' 세로로 긴 깃발(1:2), 'back' 등에 진 큰기(3:4)
const texes = new Map();
export function flagTexture(em, kind = 'long') {
  const key = em.join() + kind; let t = texes.get(key); if (t) return t;
  const W = 256, H = kind === 'long' ? 512 : 352, c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d'), bg = CLOTHS[em[1]][0], ink = INKS[em[2]][0];
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  const g = ctx.createLinearGradient(0, 0, W, 0); g.addColorStop(0, 'rgba(0,0,0,.2)'); g.addColorStop(0.18, 'rgba(255,255,255,.1)'); g.addColorStop(0.55, 'rgba(0,0,0,.06)'); g.addColorStop(0.8, 'rgba(255,255,255,.08)'); g.addColorStop(1, 'rgba(0,0,0,.16)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // 가장자리의 띠와 구름 자락
  ctx.strokeStyle = ink; ctx.globalAlpha = 0.9; ctx.lineWidth = 7; ctx.strokeRect(13, 13, W - 26, H - 26); ctx.lineWidth = 2.5; ctx.strokeRect(24, 24, W - 48, H - 48); ctx.globalAlpha = 1;
  const s = kind === 'long' ? 176 : 180, y = kind === 'long' ? 92 : (H - s) / 2;
  ctx.globalAlpha = 0.16; ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(W / 2, y + s / 2, s * 0.62, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
  paintMark(ctx, em, (W - s) / 2, y, s);
  if (kind === 'long') {
    ctx.fillStyle = ink; for (const [k, a] of [[0, 1], [1, 0.8], [2, 0.6]]) { ctx.globalAlpha = a; ctx.fillRect(52 + k * 16, 336 + k * 26, W - 104 - k * 32, 9); } ctx.globalAlpha = 1;
    ctx.beginPath(); ctx.moveTo(W / 2, 424); ctx.lineTo(W / 2 + 20, 446); ctx.lineTo(W / 2, 468); ctx.lineTo(W / 2 - 20, 446); ctx.fill();
  }
  // 올이 보이는 천
  for (let i = 0; i < H; i += 4) { ctx.fillStyle = i % 8 ? 'rgba(255,255,255,.028)' : 'rgba(0,0,0,.05)'; ctx.fillRect(0, i, W, 2); }
  t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; texes.set(key, t); return t;
}
export const markIn = (code, name = '') => markFrom(code) || markOf(name);

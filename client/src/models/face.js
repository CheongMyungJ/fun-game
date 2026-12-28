// 캐릭터 텍스처: 캔버스에 눈·눈썹·코·입·혈색과 머리결·옷감 무늬를 직접 그린다(외부 그림 파일 없음).
//   아틀라스 256 x 384 (그릴 때는 RES 배로 또렷하게)
//     0 ~ 256   얼굴(머리 앞면을 정면에서 투영)      256 ~ 272  살색
//     272 ~ 328 머리결: 가로 = 가닥, 세로 = 뿌리 → 끝. 그 인물의 머리색으로 칠한다(정점 색은 흰색)
//     328 ~ 376 옷감: 가로 = 주름, 세로 = 위 → 아랫단. 회색조라 정점 색에 곱해진다      376 ~ 384 흰색(무늬 없는 곳)
//   얼굴 칸의 길이 단위는 모두 머리 반지름(R)이다. 머리 중심이 (128, 128), 화면 오른쪽(+x)이 캐릭터의 왼쪽(+X).
import * as THREE from 'three';
import { STYLE, drawFeatures } from './facedraw.js';
import { sculptMap } from './skull.js';
import { drawDecals } from './decal.js';

const FACE_HALF = 1.16;                        // 얼굴 칸이 덮는 반폭(R)
const ATLAS_W = 256, ATLAS_H = 384, RES = 2;
const Y_SKIN = 256, Y_HAIR = 272, Y_CLOTH = 328, Y_WHITE = 376;
export const SKIN_UV = [0.5, 1 - (Y_SKIN + 8) / ATLAS_H];     // 살색 띠의 가운데
export const PLAIN_UV = [0.5, 1 - (Y_WHITE + 5) / ATLAS_H];   // 흰 칸
const strip = (y0, y1) => (u, v) => [0.01 + Math.min(1, Math.max(0, u)) * 0.98, 1 - (y0 + 3 + Math.min(1, Math.max(0, v)) * (y1 - y0 - 6)) / ATLAS_H];
export const hairUV = strip(Y_HAIR, Y_CLOTH), clothUV = strip(Y_CLOTH, Y_WHITE);
const PX = 256 / (FACE_HALF * 2);              // R → px
// 머리 로컬 좌표(머리 중심 기준, R 단위) → uv
export function faceUV(x, y, out) {
  out[0] = 0.5 + x / (FACE_HALF * 2);
  out[1] = 1 - (128 - y * PX) / ATLAS_H;
  return out;
}

const mixHex = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
function tone(hex, k, s = 1) {
  const c = new THREE.Color(hex), hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL(hsl.h, Math.min(1, hsl.s * s), Math.min(1, Math.max(0, hsl.l + k)));
  return '#' + c.getHexString();
}
// 색상을 t 바퀴 돌린 색
function turn(hex, t) { const c = new THREE.Color(hex), q = { h: 0, s: 0, l: 0 }; c.getHSL(q); c.setHSL((q.h + t + 1) % 1, Math.max(0.35, q.s), q.l); return '#' + c.getHexString(); }
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
const bez = (p, t) => { const s = 1 - t, a = s * s * s, b = 3 * s * s * t, c = 3 * s * t * t, d = t * t * t; return [p[0][0] * a + p[1][0] * b + p[2][0] * c + p[3][0] * d, p[0][1] * a + p[1][1] * b + p[2][1] * c + p[3][1] * d]; };
const line = (g, pts, close) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); if (close) g.closePath(); };
// 가운데가 두툼하고 양 끝이 가는 붓 획. wAt(t) → 굵기
function brush(g, pts, wAt) {
  const up = [], dn = [], n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, w = wAt(i / (n - 1)) / 2;
    up.push([pts[i][0] - (dy / l) * w, pts[i][1] + (dx / l) * w]); dn.push([pts[i][0] + (dy / l) * w, pts[i][1] - (dx / l) * w]);
  }
  line(g, up.concat(dn.reverse()), true); g.fill();
}
const curve = (p, n = 22) => Array.from({ length: n + 1 }, (_, i) => bez(p, i / n));
// 뿌연 얼룩(혈색, 그늘)
function glow(g, x, y, rx, ry, col, a) {
  g.save(); g.translate(x, y); g.scale(rx, ry);
  const q = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  q.addColorStop(0, rgba(col, a)); q.addColorStop(0.45, rgba(col, a * 0.55)); q.addColorStop(1, rgba(col, 0));
  g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore();
}

// 수염: 귀 앞에서 턱선을 따라 내려와 입가를 두른다. 윗선은 가는 털 획으로 풀어 준다. beard: 'full' 턱수염까지 | 'mus' 콧수염만
function drawBeard(g, o) {
  const c = o.beardCol || o.brow, my = o.mouthY, R = seq(2203);
  if (o.beard === 'stub') {
    // 거뭇한 수염 자국: 넓게 번진 그늘 위에 잔 점
    for (const [x, y, a, b, k] of [[0, my - 0.2, 0.34, 0.17, 0.5], [0.36, my - 0.08, 0.26, 0.2, 0.34], [-0.36, my - 0.08, 0.26, 0.2, 0.34], [0, my + 0.095, 0.22, 0.05, 0.5]]) glow(g, x, y, a, b, c, k);
    g.fillStyle = rgba(c, 0.3);
    for (let i = 0; i < 900; i++) { const x = (R() - 0.5) * 1.2, y = my + 0.13 - R() * 0.46, ax = Math.abs(x); if (y > my - 0.07 && ax < 0.19 && y < my + 0.06) continue; if (y > my + 0.02 && ax > 0.2 && y > my + 0.02 + (ax - 0.4) * 0.6) continue; g.beginPath(); g.arc(x, y, 0.0055, 0, 7); g.fill(); }
    return;
  }
  if (o.beard === 'full') {
    const edge = curve([[0.92, -0.1], [0.84, -0.5], [0.52, -0.62], [0.33, my + 0.02]], 14).concat(curve([[0.33, my + 0.02], [0.24, my - 0.12], [0.1, my - 0.135], [0, my - 0.13]], 8).slice(1));
    const all = [...edge, ...edge.slice(0, -1).reverse().map((p) => [-p[0], p[1]])];
    g.fillStyle = rgba(c, 0.9);
    line(g, [...all, [-1.2, -0.1], [-1.2, -1.3], [1.2, -1.3], [1.2, -0.1]], true); g.fill();
    // 윗선의 털: 바깥 아래로 눕는다
    for (let i = 1; i < all.length; i++) for (let k = 0; k < 3; k++) {
      const t = (k + R()) / 3, x = all[i - 1][0] + (all[i][0] - all[i - 1][0]) * t, y = all[i - 1][1] + (all[i][1] - all[i - 1][1]) * t, l = 0.05 + R() * 0.05;
      g.fillStyle = rgba(c, 0.55 + R() * 0.3); brush(g, [[x - Math.sign(x) * l * 0.35, y + l * 0.62], [x, y], [x + Math.sign(x) * l * 0.2, y - l]], (q) => 0.03 * Math.sin(Math.PI * Math.min(1, q + 0.12)));
    }
    g.fillStyle = rgba(tone(c, 0.12), 0.5);
    for (let i = 0; i < 26; i++) { const x = (R() - 0.5) * 1.3, y = my - 0.2 - R() * 0.25, l = 0.12 + R() * 0.08; brush(g, [[x, y], [x * 0.97, y - l]], (q) => 0.014 * Math.sin(Math.PI * q)); }
  }
  // 콧수염
  g.fillStyle = rgba(c, 0.94);
  for (const sx of [-1, 1]) brush(g, curve([[sx * 0.015, my + 0.1], [sx * 0.12, my + 0.125], [sx * 0.24, my + 0.05], [sx * 0.33, my - 0.05]], 14), (t) => 0.075 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.14)) + 0.004);
}

const seq = (n) => () => { n = (n * 16807) % 2147483647; return n / 2147483647; };

// 머리결: 뿌리는 짙고 끝은 밝은 바탕 + 붓으로 그은 윤기 띠
function drawHair(g, o) {
  const y0 = Y_HAIR, H = Y_CLOTH - Y_HAIR, R = seq(7919), c0 = o.hair, c1 = o.hair2 || tone(c0, 0.1), hi = o.hairHi || mixHex(mixHex(c1, '#ffffff', 0.34), '#d6dcff', 0.2), lo = mixHex(c0, '#0c0814', 0.3), gl = 1 + (o.gloss || 0) * (o.gloss < 0 ? 0.75 : 0.9);
  const lg = g.createLinearGradient(0, y0, 0, y0 + H);
  lg.addColorStop(0, mixHex(c0, '#0c0814', 0.12)); lg.addColorStop(0.2, c0); if (o.hairTip) { lg.addColorStop(0.46, c0); lg.addColorStop(0.74, o.hairTip); lg.addColorStop(1, mixHex(o.hairTip, '#ffffff', 0.12)); } else { lg.addColorStop(0.55, mixHex(c0, c1, 0.3)); lg.addColorStop(1, c1); }
  g.save(); g.beginPath(); g.rect(0, y0, ATLAS_W, H); g.clip(); g.fillStyle = lg; g.fillRect(0, y0, ATLAS_W, H);
  const st = (x, a, b, w, col, al) => { const y = y0 + a * H, z = y0 + b * H, q = g.createLinearGradient(0, y, 0, z); q.addColorStop(0, rgba(col, 0)); q.addColorStop(0.5, rgba(col, al)); q.addColorStop(1, rgba(col, 0)); g.fillStyle = q; g.fillRect(x, y, w, z - y); };
  if (o.blank === 'real') { g.restore(); return; }          // 사실체는 올과 윤기를 셰이더가 새긴다
  for (let x = 0; x < 256; x += 2 + R() * 4) st(x, R() * 0.4 - 0.1, 0.7 + R() * 0.5, 0.7 + R() * 1.1, lo, 0.1 + R() * 0.16);
  for (let x = 0; x < 256; x += 4 + R() * 6) st(x, 0.3 + R() * 0.3, 0.9 + R() * 0.4, 0.8 + R() * 1.4, hi, 0.06 + R() * 0.1);
  // 윤기 고리: 넓고 옅은 띠 위에 길이가 다른 가는 빛줄기
  const b = g.createLinearGradient(0, y0 + 0.16 * H, 0, y0 + 0.5 * H); b.addColorStop(0, rgba(hi, 0)); b.addColorStop(0.45, rgba(hi, Math.min(1, 0.26 * gl))); b.addColorStop(1, rgba(hi, 0)); g.fillStyle = b; g.fillRect(0, y0 + 0.16 * H, ATLAS_W, 0.34 * H);
  for (let x = 0; x < 256; x += 1.5 + R() * 3) { const m = 0.31 + (R() - 0.5) * 0.05, l = 0.05 + R() * 0.11; st(x, m - l, m + l * 1.2, 1 + R() * 2, hi, Math.min(1, (0.24 + R() * 0.4) * gl)); }
  g.restore();
}
// 옷감: 허리에서 아랫단으로 퍼지는 넓은 주름(한쪽 가장자리는 또렷하고 다른 쪽은 번진다)
function drawCloth(g) {
  const y0 = Y_CLOTH, H = Y_WHITE - Y_CLOTH, R = seq(104729);
  g.fillStyle = '#ffffff'; g.fillRect(0, y0, ATLAS_W, H);
  g.save(); g.beginPath(); g.rect(0, y0, ATLAS_W, H); g.clip();
  for (let i = 0; i < 8; i++) {
    const x = (i + 0.35 + R() * 0.4) * 32, w = 9 + R() * 8, y1 = y0 + 8 + R() * 14;
    const sg = g.createLinearGradient(x, 0, x + w, 0);
    sg.addColorStop(0, 'rgba(92,80,132,0.24)'); sg.addColorStop(1, 'rgba(92,80,132,0)');
    g.fillStyle = sg;
    g.beginPath(); g.moveTo(x + w * 0.2, y1); g.quadraticCurveTo(x, y0 + H * 0.6, x - 1, y0 + H); g.lineTo(x + w, y0 + H); g.quadraticCurveTo(x + w * 0.7, y0 + H * 0.6, x + w * 0.2, y1); g.fill();
  }
  const v = g.createLinearGradient(0, y0, 0, y0 + H);
  v.addColorStop(0, 'rgba(92,80,132,0)'); v.addColorStop(0.7, 'rgba(92,80,132,0.03)'); v.addColorStop(1, 'rgba(92,80,132,0.14)');
  g.fillStyle = v; g.fillRect(0, y0, ATLAS_W, H);
  g.restore();
}

// 굴곡에 지는 그늘과 빛을 살결 위에 얹는다. 광대·콧대·턱을 어떻게 빚었는지가 그림에서도 보이게
const SCULPT = 112;
function sculptLayer(o) {
  const { shade, light, rim } = sculptMap(o.sk, SCULPT, FACE_HALF), cv = document.createElement('canvas'), n = SCULPT; cv.width = cv.height = n;
  const g = cv.getContext('2d'), im = g.createImageData(n, n) || { data: [] }, d = im.data, a = new THREE.Color(o.line).convertLinearToSRGB(), b = new THREE.Color(mixHex(o.skin, '#ffffff', 0.72)).convertLinearToSRGB();
  for (let i = 0; i < n * n; i++) { const s = shade[i] * 0.46, l = light[i] * 0.34 * (1 - shade[i]), t = s + l || 1, k = s / t; d[i * 4] = 255 * (a.r * k + b.r * (1 - k)); d[i * 4 + 1] = 255 * (a.g * k + b.g * (1 - k)); d[i * 4 + 2] = 255 * (a.b * k + b.b * (1 - k)); d[i * 4 + 3] = 255 * Math.min(0.62, s + l); }
  g.putImageData(im, 0, 0);
  // 가장자리를 살색으로 되돌리는 막. 이목구비를 그리기 전에 덮는다
  const ed = document.createElement('canvas'), h = ed.getContext('2d'); ed.width = ed.height = n; const im2 = h.createImageData(n, n) || { data: [] }, e = im2.data, s = new THREE.Color(o.skin).convertLinearToSRGB();
  for (let i = 0; i < n * n; i++) { e[i * 4] = 255 * s.r; e[i * 4 + 1] = 255 * s.g; e[i * 4 + 2] = 255 * s.b; e[i * 4 + 3] = 255 * (1 - rim[i]); }
  h.putImageData(im2, 0, 0);
  return [cv, ed];
}

// 고른 색으로 물들인 문신: 따로 그려 색을 입힌 뒤 붙인다
function tinted(g, color, draw) {
  const n = 512, cv = document.createElement('canvas'); cv.width = cv.height = n;
  const q = cv.getContext('2d'); q.lineCap = q.lineJoin = 'round'; q.translate(n / 2, n / 2); q.scale(n / (FACE_HALF * 2), -n / (FACE_HALF * 2)); draw(q);
  q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-atop'; q.fillStyle = color; q.globalAlpha = 0.88; q.fillRect(0, 0, n, n);
  g.save(); g.scale(1, -1); g.drawImage(cv, -FACE_HALF, -FACE_HALF, FACE_HALF * 2, FACE_HALF * 2); g.restore();
}

function drawFace(g, o, closed, only) {
  g.fillStyle = o.skin; g.fillRect(0, 0, ATLAS_W, only ? 256 : Y_HAIR);
  if (!only) { drawHair(g, o); drawCloth(g); g.fillStyle = '#ffffff'; g.fillRect(0, Y_WHITE, ATLAS_W, ATLAS_H - Y_WHITE); }
  if (o.blank) return;
  g.save(); g.beginPath(); g.rect(0, 0, 256, 256); g.clip();
  g.translate(128, 128); g.scale(PX, -PX);                   // 이제부터 R 단위, 위쪽이 +y
  const lay = (i) => { if (!o.sk) return; const m = (o.sculpt ||= sculptLayer(o))[i]; g.save(); g.scale(1, -1); g.imageSmoothingQuality = 'high'; g.drawImage(m, -FACE_HALF, -FACE_HALF, FACE_HALF * 2, FACE_HALF * 2); g.restore(); };
  lay(0);
  drawFeatures(g, o, closed, { brush, glow, rgba, tone, turn, mixHex, curve, drawBeard, rim: () => lay(1) });
  drawInk(g, o);
  if (o.decals) drawDecals(g, o.decals);
  g.restore();
}

// 점과 흉터·화장(번호는 shared/face.js 의 mark 순서)
const scar = (g, o, pts, w) => { const c = curve(pts, 16), q = (t) => Math.sin(Math.PI * Math.min(1, t * 0.94 + 0.05)); g.fillStyle = rgba(o.line, 0.7); brush(g, c.map(([x, y]) => [x + 0.008, y - 0.008]), (t) => w * 1.25 * q(t)); g.fillStyle = rgba(mixHex(o.skin, '#ff9a90', 0.45), 0.95); brush(g, c, (t) => w * 0.7 * q(t)); };
const MARK = {
  1(g, o) { g.fillStyle = rgba('#4a2c30', 0.9); g.beginPath(); g.ellipse(o.eyeX + 0.13, o.eyeY - 0.25, 0.02, 0.021, 0, 0, 7); g.fill(); },
  2(g, o) { scar(g, o, [[0.72, -0.3], [0.58, -0.42], [0.46, -0.5], [0.34, -0.63]], 0.05); scar(g, o, [[0.6, -0.36], [0.57, -0.42], [0.52, -0.48], [0.49, -0.54]], 0.032); },
  3(g, o) { scar(g, o, [[-0.24, 0.22], [-0.34, 0.05], [-0.42, -0.24], [-0.5, -0.5]], 0.044); },
  4(g, o) { const R = seq(4242); g.fillStyle = rgba(mixHex(tone(o.skin, -0.3), '#a0522d', 0.5), 0.5); for (let i = 0; i < 26; i++) { const x = (R() - 0.5) * 1.25, y = -0.42 - R() * 0.17 + Math.abs(x) * 0.07; if (Math.abs(x) < 0.07) continue; g.beginPath(); g.ellipse(x, y, 0.011 + R() * 0.008, 0.01 + R() * 0.007, 0, 0, 7); g.fill(); } },
  5(g, o) { for (const s of [-1, 1]) { glow(g, s * (o.eyeX + 0.12), o.eyeY + 0.05, 0.2, 0.15, '#d8283a', 0.55); g.fillStyle = rgba('#c4203a', 0.9); brush(g, curve([[s * (o.eyeX + 0.1), o.eyeY + o.eyeH * 0.42], [s * (o.eyeX + 0.18), o.eyeY + o.eyeH * 0.36], [s * (o.eyeX + 0.25), o.eyeY + o.eyeH * 0.36], [s * (o.eyeX + 0.36), o.eyeY + o.eyeH * 0.72]], 12), (t) => 0.05 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.12))); } },
  6(g) { for (let i = 0; i < 5; i++) { const a = Math.PI / 2 + (i * Math.PI * 2) / 5; g.save(); g.translate(0, 0.24); g.rotate(a); g.fillStyle = '#d8283a'; g.beginPath(); g.ellipse(0.05, 0, 0.04, 0.027, 0, 0, 7); g.fill(); g.restore(); } g.fillStyle = '#ffd65a'; g.beginPath(); g.arc(0, 0.24, 0.018, 0, 7); g.fill(); },
  7(g) { g.fillStyle = rgba('#c4283a', 0.82); for (const s of [-1, 1]) for (const [y, l] of [[-0.46, 0.25], [-0.56, 0.21]]) brush(g, curve([[s * 0.72, y + 0.05], [s * (0.72 - l * 0.4), y + 0.02], [s * (0.72 - l * 0.7), y], [s * (0.72 - l), y - 0.01]], 10), (t) => 0.045 * (1 - t * 0.8)); },
  // 눈을 가로지른 큰 흉터와 볼의 흉터
  8(g, o) { scar(g, o, [[0.2, 0.18], [0.32, 0.02], [0.42, -0.34], [0.5, -0.6]], 0.05); scar(g, o, [[-0.52, -0.5], [-0.42, -0.56], [-0.36, -0.62], [-0.28, -0.72]], 0.036); },
};

// 문신(번호는 shared/face.js 의 ink 순서)
const INK = {
  // 범 무늬: 볼과 이마의 줄
  1(g) { g.fillStyle = rgba('#3a2226', 0.86); for (const s of [-1, 1]) for (const [y, l, d] of [[-0.38, 0.29, 0.05], [-0.51, 0.31, 0.02], [-0.64, 0.23, -0.02]]) brush(g, curve([[s * 0.78, y + 0.07], [s * (0.78 - l * 0.4), y + 0.035], [s * (0.78 - l * 0.7), y + d * 0.3], [s * (0.78 - l), y - 0.012]], 12), (t) => 0.062 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.2))); for (const [y, w] of [[0.36, 0.12], [0.26, 0.085], [0.17, 0.05]]) brush(g, curve([[-w, y + 0.03], [-w * 0.3, y], [w * 0.3, y], [w, y + 0.03]], 10), (t) => 0.035 * Math.sin(Math.PI * t)); },
  // 도깨비불 문신: 한쪽 눈가에서 뺨으로 타오르는 불꽃
  3(g, o) { const c = '#2ea8ff', s = 1, X = o.eyeX, Y = o.eyeY; for (const [a, k] of [[0.45, 2.6], [0.95, 1]]) { g.fillStyle = rgba(a < 0.5 ? c : '#0b4f9e', a); for (const [p, w] of [[[[0.3, 0.2], [0.44, 0.1], [0.36, -0.12], [0.24, -0.3]], 0.04], [[[0.24, -0.3], [0.12, -0.46], [0.2, -0.56], [0.06, -0.66]], 0.05], [[[0.3, -0.06], [0.44, -0.14], [0.4, -0.3], [0.32, -0.4]], 0.032], [[[0.06, -0.3], [-0.04, -0.42], [0.06, -0.5], [-0.05, -0.58]], 0.034], [[[0.3, 0.2], [0.34, 0.36], [0.2, 0.42], [0.24, 0.58]], 0.04]]) brush(g, curve(p.map(([x, y]) => [s * (X + x), Y + y]), 16), (t) => w * k * (a < 0.5 ? 1 : 1) * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.06))); } g.fillStyle = '#7fd4ff'; for (const [x, y, r] of [[0.14, -0.2, 0.018], [0.4, -0.5, 0.014], [0.12, -0.78, 0.012]]) { g.beginPath(); g.arc(X + x, Y + y, r, 0, 7); g.fill(); } },
  // 꽃잎 문신: 눈꼬리 아래 핀 꽃과 흩날리는 꽃잎
  5(g, o) { const X = -(o.eyeX + 0.17), Y = o.eyeY - 0.27, pet = (x, y, r, a, al) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = rgba('#ff7fa6', al); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(r * 0.75, r * 0.4, r * 0.24, r * 1.02); g.quadraticCurveTo(0, r * 0.84, -r * 0.24, r * 1.02); g.quadraticCurveTo(-r * 0.75, r * 0.4, 0, 0); g.fill(); g.restore(); }; for (let i = 0; i < 5; i++) pet(X, Y, 0.105, (i / 5) * Math.PI * 2, 0.95); g.fillStyle = '#ffd76a'; g.beginPath(); g.arc(X, Y, 0.022, 0, 7); g.fill(); pet(X + 0.17, Y - 0.12, 0.07, 1.1, 0.85); pet(X + 0.08, Y - 0.24, 0.055, 2.4, 0.75); pet(X - 0.1, Y + 0.17, 0.06, -0.7, 0.8); pet(X + 0.26, Y - 0.26, 0.045, 0.4, 0.6); },
  // 용 비늘: 관자놀이와 광대를 따라 반짝이는 비늘
  4(g, o) { for (const s of [-1, 1]) for (const [x, y, r] of [[0.76, 0.02, 0.055], [0.79, -0.09, 0.055], [0.71, -0.08, 0.045], [0.77, -0.2, 0.052], [0.7, -0.28, 0.046], [0.73, -0.38, 0.044], [0.65, -0.42, 0.036], [0.66, -0.52, 0.03], [0.72, 0.13, 0.042]]) { g.save(); g.translate(s * x, y); g.beginPath(); g.moveTo(0, r); g.quadraticCurveTo(r * 0.9, r * 0.2, 0, -r); g.quadraticCurveTo(-r * 0.9, r * 0.2, 0, r); g.fillStyle = rgba('#2f9c90', 0.86); g.fill(); g.fillStyle = rgba('#c9fff0', 0.75); g.beginPath(); g.ellipse(-r * 0.12, r * 0.25, r * 0.16, r * 0.34, 0.3, 0, 7); g.fill(); g.restore(); } g.fillStyle = '#ffe08a'; g.beginPath(); g.ellipse(0, 0.2, 0.032, 0.05, 0, 0, 7); g.fill(); },
  // 붉은 눈화장과 이마 점
  2(g, o) { for (const s of [-1, 1]) { glow(g, s * (o.eyeX + 0.14), o.eyeY + 0.06, 0.2, 0.13, '#e0304a', 0.6); g.fillStyle = rgba('#d42a48', 0.92); brush(g, curve([[s * (o.eyeX + 0.12), o.eyeY + o.eyeH * 0.5 + 0.03], [s * (o.eyeX + 0.22), o.eyeY + o.eyeH * 0.44 + 0.02], [s * (o.eyeX + 0.3), o.eyeY + o.eyeH * 0.6 + 0.02], [s * (o.eyeX + 0.37), o.eyeY + o.eyeH + 0.02]], 12), (t) => 0.045 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.2))); } g.fillStyle = '#d42a48'; g.beginPath(); g.moveTo(0, 0.3); g.quadraticCurveTo(0.06, 0.18, 0, 0.1); g.quadraticCurveTo(-0.06, 0.18, 0, 0.3); g.fill(); },
};
// 표정: 본디 치수에서 바꿀 것만 돌려준다. shut: 감은 눈(true) 또는 한쪽만(1 왼쪽, -1 오른쪽)
const up = (v, d, m = 1) => Math.min(m, (v || 0) + d);
// 닮게 빚는 얼굴(realskin.js)에도 같은 문신·흉터를 얹는다
export function drawInk(g, o) { if (INK[o.ink]) { if (o.inkC) tinted(g, o.inkC, (q) => INK[o.ink](q, o)); else INK[o.ink](g, o); } MARK[o.deco]?.(g, o); }
const EXPR = {
  smile: (o) => ({ smile: o.smile + 0.03, mouthW: o.mouthW * 1.12, blush: up(o.blush, 0.16), lid: o.lid === 'sharp' ? 'sharp' : 'smile', eyeH: o.eyeH * 0.94 }),
  joy: (o) => ({ shut: true, happy: true, mouth: 'D', mouthK: 1.24, mouthD: 0.14, smile: 0.035, blush: up(o.blush, 0.34), browGap: o.browGap + 0.02, browAng: o.browAng * 0.4 - 0.01 }),
  laugh: (o) => ({ shut: true, happy: true, mouth: 'D', mouthK: 1.46, mouthD: 0.21, smile: 0.05, blush: up(o.blush, 0.4), browGap: o.browGap + 0.045, browAng: -0.02, browArch: (o.browArch || 0) + 0.02 }),
  bright: (o) => ({ mouth: 'D', mouthK: 1.2, mouthD: 0.13, smile: 0.034, blush: up(o.blush, 0.28), browGap: o.browGap + 0.02 }),
  wink: (o) => ({ shut: -1, happy: true, mouth: 'D', mouthK: 1.1, mouthD: 0.11, smile: 0.034, blush: up(o.blush, 0.3), browGap: o.browGap + 0.015 }),
  proud: (o) => ({ shut: true, happy: false, smile: o.smile + 0.035, mouthW: o.mouthW * 1.1, blush: up(o.blush, 0.1), browGap: o.browGap + 0.03 }),
  sad: (o) => ({ mouth: 'wave', mouthK: 0.92, eyeH: o.eyeH * 0.9, iy: o.iy - 0.02, browAng: -0.075, browArch: 0.004, browGap: o.browGap + 0.015, tears: 1, blush: up(o.blush, 0.12) }),
  cry: (o) => ({ shut: true, happy: false, mouth: 'wave', mouthK: 1.15, browAng: -0.095, browArch: 0, browGap: o.browGap + 0.01, tears: 2, blush: up(o.blush, 0.3) }),
  wow: (o) => ({ eyeH: o.eyeH * 1.17, irx: o.irx * 0.84, iry: o.iry * 0.84, mouth: 'o', mouthK: 1.1, browGap: o.browGap + 0.075, browAng: o.browAng * 0.3 }),
  angry: (o) => ({ eyeH: o.eyeH * 0.9, browAng: Math.max(0.085, o.browAng + 0.06), browArch: 0.004, browGap: Math.max(0.012, o.browGap - 0.05), mouth: 'tight', mouthK: 1.02 }),
  doze: (o) => ({ shut: true, happy: false, mouth: 'sip', browGap: o.browGap + 0.02, browAng: -0.02 }),
};
export const EXPRESSIONS = Object.keys(EXPR);
const cache = new Map();
// o: { imp 인상, fem, skin, eye, brow, lash, hair…, ...덮어쓸 치수 } → { open, closed }  (THREE.CanvasTexture)
// solo: 나눠 쓰지 않고 혼자 쓰는 그림. redraw 로 그 자리에서 고쳐 그린다(꾸미기 화면)
const full = (o) => { const S = STYLE[o.imp] || STYLE.B, st = { ...((o.fem && S.f) || S.m), ...o }; st.line ||= mixHex(tone(st.skin, -0.36, 0.62), '#8a2f38', 0.45); return st; };          // line: 살결 위의 그늘·선 색
let soloNo = 0;
export function faceTextures(o, solo) {
  let st = full(o);
  const key = solo ? 'solo' + ++soloNo : JSON.stringify(o);
  let t = cache.get(key);
  if (t) return t;
  const make = (closed, st1 = st) => {
    const cv = document.createElement('canvas');
    const k = st1.res || RES; cv.width = ATLAS_W * k; cv.height = ATLAS_H * k;
    const g = cv.getContext('2d');
    g.scale(k, k); g.lineCap = 'round'; g.lineJoin = 'round';
    drawFace(g, st1, closed === true || st1.alwaysClosed ? true : closed);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  };
  // 혼자 쓰는 그림의 감은 눈은 처음 깜빡일 때 그린다
  let shut = solo || st.alwaysClosed || st.blank ? null : make(true);
  t = { open: make(false), get closed() { return (shut ||= solo && !st.alwaysClosed && !st.blank ? make(true) : t.open); }, get drawn() { return [t.open, shut, ...t.ex.values()].filter((x, i, A) => x && A.indexOf(x) === i); }, key, refs: 0, ex: new Map() };
  // 표정: 처음 지을 때 그려 두고 나눠 쓴다. shut: 눈을 깜빡인 모습
  t.expr = (name, shut) => {
    const E = EXPR[name];
    if (!E || st.blank) return shut ? t.closed : t.open;
    const o = { ...st, ...E(st) }, sh = shut || o.shut || false, id = name + '|' + sh;
    if (!t.ex.has(id)) t.ex.set(id, make(sh, o));
    return t.ex.get(id);
  };
  // 뜬 눈의 얼굴 칸만 고쳐 그린다. 감은 눈과 표정은 다음에 쓸 때 새로 그리도록 버린다
  t.redraw = (o2) => {
    st = full(o2); const cv = t.open.image, k = cv.width / ATLAS_W, g = cv.getContext('2d');
    g.setTransform(k, 0, 0, k, 0, 0); drawFace(g, st, false, true); t.open.needsUpdate = true;
    for (const x of t.drawn) if (x !== t.open) x.dispose();
    shut = null; t.ex.clear();
  };
  cache.set(key, t);
  return t;
}
// 몸이 생기고 사라질 때마다 세어, 아무도 쓰지 않는 얼굴 그림은 지운다(사람마다 얼굴이 다르므로 쌓이지 않게)
export const holdFace = (t) => { t.refs++; };
export function dropFace(t) {
  if (--t.refs > 0 || cache.get(t.key) !== t) return;
  cache.delete(t.key);
  for (const x of t.drawn) x.dispose();
}

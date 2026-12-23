// 캐릭터 텍스처: 캔버스에 눈·눈썹·코·입·혈색과 머리결·옷감 무늬를 직접 그린다(외부 그림 파일 없음).
//   아틀라스 256 x 384 (그릴 때는 RES 배로 또렷하게)
//     0 ~ 256   얼굴(머리 앞면을 정면에서 투영)      256 ~ 272  살색
//     272 ~ 328 머리결: 가로 = 가닥, 세로 = 뿌리 → 끝. 그 인물의 머리색으로 칠한다(정점 색은 흰색)
//     328 ~ 376 옷감: 가로 = 주름, 세로 = 위 → 아랫단. 회색조라 정점 색에 곱해진다      376 ~ 384 흰색(무늬 없는 곳)
//   얼굴 칸의 길이 단위는 모두 머리 반지름(R)이다. 머리 중심이 (128, 128), 화면 오른쪽(+x)이 캐릭터의 왼쪽(+X).
import * as THREE from 'three';
import { STYLE2, drawFace2 } from './face2.js';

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
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
const bez = (p, t) => { const s = 1 - t, a = s * s * s, b = 3 * s * s * t, c = 3 * s * t * t, d = t * t * t; return [p[0][0] * a + p[1][0] * b + p[2][0] * c + p[3][0] * d, p[0][1] * a + p[1][1] * b + p[2][1] * c + p[3][1] * d]; };
const smooth = (t) => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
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

// 눈 하나. 바깥쪽이 +x, 위쪽이 +y 인 좌표에서 그린다(왼눈·오른눈은 거울). 빛나는 점만 두 눈 모두 같은 쪽에 찍는다
function drawEye(g, sx, o, closed) {
  const w = o.eyeW, h = o.eyeH;
  g.save();
  g.translate(sx * o.eyeX, o.eyeY); g.scale(sx, 1); g.rotate(o.eyeTilt || 0);
  const I = [-0.5 * w, -0.13 * h], O = [0.5 * w, 0.1 * h];
  const up = [I, [-0.36 * w, 0.44 * h], [0.1 * w, 0.68 * h], O], u = o.cheekUp || 0, lo = [O, [0.42 * w, (-0.4 + u) * h], [-0.12 * w, (-0.56 + u) * h], I];     // cheekUp: 웃을 때 아래 눈꺼풀이 올라간 정도
  const T = o.lashW ?? 0.05, lash = o.lash;
  if (closed) {
    // 감은 눈: 아래로 휜 속눈썹(웃는 눈은 위로)
    const c = o.happy ? [[-0.5 * w, -0.16 * h], [-0.25 * w, 0.26 * h], [0.2 * w, 0.28 * h], [0.52 * w, -0.1 * h]] : [[-0.48 * w, -0.1 * h], [-0.2 * w, -0.46 * h], [0.22 * w, -0.44 * h], [0.54 * w, 0.02 * h]];
    g.fillStyle = lash; brush(g, curve(c), (t) => T * (0.35 + 0.75 * smooth(t * 1.4)) * (t > 0.92 ? (1 - t) / 0.08 : 1));
    if (o.wing) for (const [t, l] of [[0.78, 0.055], [0.93, 0.07]]) { const p = bez(c, t); brush(g, [p, [p[0] + l * 0.7, p[1] - l * 0.55]], (k) => 0.022 * (1 - k)); }
    g.strokeStyle = rgba(o.line, 0.4); g.lineWidth = 0.011;
    line(g, curve([[-0.4 * w, 0.24 * h], [-0.15 * w, 0.5 * h], [0.2 * w, 0.5 * h], [0.46 * w, 0.28 * h]])); g.stroke();
    g.restore();
    return;
  }
  // 눈두덩의 옅은 그늘
  glow(g, 0.06 * w, 0.42 * h, 0.62 * w, 0.42 * h, o.lidCol || o.line, o.lidA ?? 0.2);
  const shape = () => { g.beginPath(); g.moveTo(I[0], I[1]); g.bezierCurveTo(...up[1], ...up[2], ...up[3]); g.bezierCurveTo(...lo[1], ...lo[2], ...lo[3]); g.closePath(); };
  shape(); g.fillStyle = '#f7f4f6'; g.fill();
  g.save(); shape(); g.clip();
  // 홍채: 위는 짙고 아래로 갈수록 맑게 비친다
  const ry = h * o.irisK, rx = ry * (o.irisR || 0.84), cx = -0.015 * w, cy = 0.05 * h, eye = o.eye;
  const ig = g.createLinearGradient(0, cy + ry, 0, cy - ry);
  ig.addColorStop(0, tone(eye, -0.3)); ig.addColorStop(0.42, tone(eye, -0.1, 1.05)); ig.addColorStop(0.72, tone(eye, 0.06, 1.1)); ig.addColorStop(1, tone(eye, 0.24, 1.15));
  const ell = (x, y, a, b) => { g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); };
  g.fillStyle = tone(eye, -0.36); ell(cx, cy, rx, ry); g.fill();
  g.fillStyle = ig; ell(cx, cy, rx * 0.88, ry * 0.9); g.fill();
  // 홍채 결
  g.strokeStyle = rgba(tone(eye, 0.3), 0.35); g.lineWidth = 0.008;
  for (let i = 0; i < 11; i++) { const a = -0.25 - (i / 10) * 2.64; g.beginPath(); g.moveTo(cx + Math.cos(a) * rx * 0.5, cy + Math.sin(a) * ry * 0.5); g.lineTo(cx + Math.cos(a) * rx * 0.82, cy + Math.sin(a) * ry * 0.84); g.stroke(); }
  // 동공
  g.fillStyle = tone(eye, -0.46); ell(cx, cy + ry * 0.06, rx * 0.4, ry * 0.46); g.fill();
  // 아래쪽에 고인 빛
  g.fillStyle = rgba(tone(eye, 0.38, 1.2), 0.55);
  g.beginPath(); g.ellipse(cx, cy - ry * 0.5, rx * 0.62, ry * 0.3, 0, Math.PI, Math.PI * 2); g.ellipse(cx, cy - ry * 0.5, rx * 0.62, ry * 0.08, 0, 0, Math.PI); g.fill();
  // 눈꺼풀이 드리운 그늘
  const lg = g.createLinearGradient(0, 0.52 * h, 0, 0.12 * h);
  lg.addColorStop(0, 'rgba(38,24,52,0.62)'); lg.addColorStop(0.55, 'rgba(38,24,52,0.26)'); lg.addColorStop(1, 'rgba(38,24,52,0)');
  g.fillStyle = lg; g.fillRect(-w, 0.1 * h, 2 * w, h);
  // 빛나는 점
  g.fillStyle = '#ffffff';
  g.save(); g.translate(cx - sx * rx * 0.36, cy + ry * 0.36); g.rotate(sx * 0.5); ell(0, 0, rx * 0.27, ry * 0.21); g.fill(); g.restore();
  g.globalAlpha = 0.9; ell(cx + sx * rx * 0.42, cy - ry * 0.3, rx * 0.12, ry * 0.1); g.fill(); g.globalAlpha = 1;
  g.restore();
  // 아래 눈꺼풀: 바깥쪽만 가늘게
  g.fillStyle = rgba(o.lowCol || lash, 0.72); brush(g, curve(lo).slice(0, 15), (t) => 0.02 * (1 - t) + 0.004);
  if (o.wing) { g.fillStyle = rgba(lash, 0.7); for (const [t, l] of [[0.1, 0.05], [0.24, 0.042]]) { const p = bez(lo, t); brush(g, [p, [p[0] + l * 0.55, p[1] - l * 0.8]], (k) => 0.016 * (1 - k)); } }
  // 위 속눈썹: 안쪽은 가늘고 바깥으로 갈수록 두툼하게, 끝을 살짝 뺀다
  const lid = curve(up);
  const tail = o.wing ? [O[0] + 0.12 * w, O[1] + (o.wingUp ?? 0.1) * h] : [O[0] + 0.05 * w, O[1] - 0.04 * h];
  g.fillStyle = lash;
  brush(g, [...lid.map((p, i) => [p[0], p[1] + T * 0.28 * (0.4 + 0.6 * smooth(i / 14))]), tail], (t) => (t > 0.985 ? 0.002 : T * (0.34 + 0.72 * smooth(t * 1.5)) * (t > 0.9 ? 0.55 + 4.5 * (1 - t) : 1)));
  if (o.wing) for (const [t, dx, dy] of [[0.7, 0.045, 0.085], [0.86, 0.075, 0.075]]) { const p = bez(up, t); brush(g, [[p[0], p[1] + T * 0.3], [p[0] + dx, p[1] + T * 0.3 + dy]], (k) => 0.034 * (1 - k)); }
  // 쌍꺼풀
  if (o.crease) { g.fillStyle = rgba(o.line, o.crease); const d = o.creaseY ?? 0.075; brush(g, curve([[-0.42 * w, 0.18 * h + d], [-0.22 * w, 0.52 * h + d], [0.14 * w, 0.62 * h + d], [0.52 * w, 0.2 * h + d]]), (t) => 0.017 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.08))); }
  g.restore();
}

// 눈썹: 안쪽이 두툼하고 끝으로 갈수록 가늘어지는 획
function drawBrow(g, sx, o) {
  g.save(); g.translate(sx * o.eyeX, o.eyeY + o.eyeH * 0.5 + o.browGap); g.scale(sx, 1);
  const L = o.browL ?? 0.46, a = o.browAng || 0, k = o.browArch ?? 0.05, y0 = -a, y1 = a;
  const c = curve([[-0.52 * L, y0], [-0.15 * L, y0 * 0.4 + k * 0.7], [0.16 * L, y1 * 0.5 + k * 1.25], [0.56 * L, y1 - k * 0.35]]);
  g.fillStyle = rgba(o.brow, 0.92);
  brush(g, c, (t) => o.browW * (t < 0.12 ? 0.55 + t * 3.4 : 1 - Math.pow((t - 0.12) / 0.88, 1.7) * 0.94));
  g.restore();
}

function drawMouth(g, o) {
  const y = o.mouthY, w = o.mouthW, s = o.smile;
  const top = curve([[-w / 2, y + s], [-w * 0.2, y - s * 0.35 - 0.006], [-w * 0.08, y - 0.006], [0, y - 0.013]], 10), pts = [...top, ...top.slice(0, -1).reverse().map((p) => [-p[0], p[1]])];
  if (o.lip) {
    // 입술: 윗입술은 짙게, 아랫입술은 도톰하고 가운데가 반짝인다
    const k = o.lipK ?? 1;
    g.fillStyle = rgba(o.lip, 0.72 * (o.lipA ?? 1));
    g.beginPath(); g.moveTo(-w * 0.4, y + s * 0.6); g.quadraticCurveTo(-w * 0.16, y + 0.034 * k, 0, y + 0.018 * k); g.quadraticCurveTo(w * 0.16, y + 0.034 * k, w * 0.4, y + s * 0.6); g.quadraticCurveTo(0, y - 0.02, -w * 0.4, y + s * 0.6); g.fill();
    g.fillStyle = rgba(tone(o.lip, 0.07), 0.66 * (o.lipA ?? 1));
    g.beginPath(); g.moveTo(-w * 0.36, y + s * 0.4 - 0.005); g.quadraticCurveTo(0, y - 0.105 * k, w * 0.36, y + s * 0.4 - 0.005); g.quadraticCurveTo(0, y - 0.02, -w * 0.36, y + s * 0.4 - 0.005); g.fill();
    glow(g, 0, y - 0.032 * k, w * 0.16, 0.013, '#ffffff', 0.5 * (o.lipA ?? 1));
  }
  g.fillStyle = o.mouthCol || '#8e3f3c';
  brush(g, pts, (t) => 0.021 * (0.32 + 0.68 * Math.pow(Math.sin(Math.PI * t), 0.6)));
  // 입꼬리와 아랫입술 그늘
  for (const sx of [-1, 1]) glow(g, sx * w * 0.52, y + s, 0.026, 0.02, o.line, 0.5);
  g.fillStyle = rgba(o.line, 0.26); brush(g, curve([[-w * 0.2, y - 0.092], [-w * 0.07, y - 0.106], [w * 0.07, y - 0.106], [w * 0.2, y - 0.092]], 8), (t) => 0.017 * Math.sin(Math.PI * t));
}

// 수염: 귀 앞에서 턱선을 따라 내려와 입가를 두른다. 윗선은 가는 털 획으로 풀어 준다. beard: 'full' 턱수염까지 | 'mus' 콧수염만
function drawBeard(g, o) {
  const c = o.beardCol || o.brow, my = o.mouthY, R = seq(2203);
  if (o.beard === 'stub' && o.art) {
    // 거뭇한 수염 자국: 넓게 번진 그늘 위에 잔 점
    for (const [x, y, a, b, k] of [[0, my - 0.2, 0.34, 0.17, 0.5], [0.36, my - 0.08, 0.26, 0.2, 0.34], [-0.36, my - 0.08, 0.26, 0.2, 0.34], [0, my + 0.095, 0.22, 0.05, 0.5]]) glow(g, x, y, a, b, c, k);
    g.fillStyle = rgba(c, 0.3);
    for (let i = 0; i < 900; i++) { const x = (R() - 0.5) * 1.2, y = my + 0.13 - R() * 0.46, ax = Math.abs(x); if (y > my - 0.07 && ax < 0.19 && y < my + 0.06) continue; if (y > my + 0.02 && ax > 0.2 && y > my + 0.02 + (ax - 0.4) * 0.6) continue; g.beginPath(); g.arc(x, y, 0.0055, 0, 7); g.fill(); }
    return;
  }
  if (o.beard === 'stub') {
    // 깎은 자국: 턱과 입가의 푸르스름한 점들
    glow(g, 0, my - 0.2, 0.62, 0.3, c, 0.3);
    g.fillStyle = rgba(c, 0.4);
    for (let i = 0; i < 260; i++) { const x = (R() - 0.5) * 1.5, y = my + 0.16 - R() * 0.52; if (y > my - 0.05 && Math.abs(x) < 0.2 && y < my + 0.05) continue; if (y > -0.62 + (0.75 - Math.abs(x)) * -0.1 && Math.abs(x) > 0.36) continue; g.beginPath(); g.arc(x, y, 0.008, 0, 7); g.fill(); }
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

// 코: 콧날 옆의 옅은 그늘, 코끝 아래 그늘, 코끝의 빛
function drawNose(g, o) {
  const y = o.noseY ?? -0.47, k = o.noseK ?? 1;
  glow(g, 0, y + 0.02, 0.13, 0.1, '#ff8a78', 0.2);
  const s = g.createLinearGradient(0, o.eyeY + 0.14, 0, y + 0.04);
  s.addColorStop(0, rgba(o.line, 0)); s.addColorStop(0.55, rgba(o.line, 0.13 * k)); s.addColorStop(1, rgba(o.line, 0.02));
  g.fillStyle = s; g.beginPath(); g.moveTo(-0.075, o.eyeY + 0.14); g.quadraticCurveTo(-0.03, -0.3, -0.062, y + 0.03); g.quadraticCurveTo(-0.005, -0.32, -0.02, o.eyeY + 0.12); g.fill();
  g.fillStyle = rgba(o.line, 0.62);
  brush(g, curve([[-0.05 * k, y - 0.026], [-0.022, y - 0.052], [0.022, y - 0.052], [0.05 * k, y - 0.026]], 10), (t) => 0.026 * Math.sin(Math.PI * t) + 0.002);
  glow(g, 0, y - 0.075, 0.1 * k, 0.042, o.line, 0.36);
  glow(g, 0.004, y + 0.022, 0.026, 0.032, '#ffffff', 0.62);
}

// 잇달아 같은 값을 내는 난수(그림이 늘 같게)
const seq = (n) => () => { n = (n * 16807) % 2147483647; return n / 2147483647; };

// 머리결: 뿌리는 짙고 끝은 밝은 바탕 + 붓으로 그은 윤기 띠
function drawHair2(g, o) {
  const y0 = Y_HAIR, H = Y_CLOTH - Y_HAIR, R = seq(7919), c0 = o.hair, c1 = o.hair2 || tone(c0, 0.1), hi = o.hairHi || mixHex(mixHex(c1, '#ffffff', 0.34), '#d6dcff', 0.2), lo = mixHex(c0, '#0c0814', 0.3);
  const lg = g.createLinearGradient(0, y0, 0, y0 + H);
  lg.addColorStop(0, mixHex(c0, '#0c0814', 0.12)); lg.addColorStop(0.2, c0); if (o.hairTip) { lg.addColorStop(0.46, c0); lg.addColorStop(0.74, o.hairTip); lg.addColorStop(1, mixHex(o.hairTip, '#ffffff', 0.12)); } else { lg.addColorStop(0.55, mixHex(c0, c1, 0.3)); lg.addColorStop(1, c1); }
  g.save(); g.beginPath(); g.rect(0, y0, ATLAS_W, H); g.clip(); g.fillStyle = lg; g.fillRect(0, y0, ATLAS_W, H);
  const st = (x, a, b, w, col, al) => { const y = y0 + a * H, z = y0 + b * H, q = g.createLinearGradient(0, y, 0, z); q.addColorStop(0, rgba(col, 0)); q.addColorStop(0.5, rgba(col, al)); q.addColorStop(1, rgba(col, 0)); g.fillStyle = q; g.fillRect(x, y, w, z - y); };
  for (let x = 0; x < 256; x += 2 + R() * 4) st(x, R() * 0.4 - 0.1, 0.7 + R() * 0.5, 0.7 + R() * 1.1, lo, 0.1 + R() * 0.16);
  for (let x = 0; x < 256; x += 4 + R() * 6) st(x, 0.3 + R() * 0.3, 0.9 + R() * 0.4, 0.8 + R() * 1.4, hi, 0.06 + R() * 0.1);
  // 윤기 고리: 넓고 옅은 띠 위에 길이가 다른 가는 빛줄기
  const b = g.createLinearGradient(0, y0 + 0.16 * H, 0, y0 + 0.5 * H); b.addColorStop(0, rgba(hi, 0)); b.addColorStop(0.45, rgba(hi, 0.26)); b.addColorStop(1, rgba(hi, 0)); g.fillStyle = b; g.fillRect(0, y0 + 0.16 * H, ATLAS_W, 0.34 * H);
  for (let x = 0; x < 256; x += 1.5 + R() * 3) { const m = 0.31 + (R() - 0.5) * 0.05, l = 0.05 + R() * 0.11; st(x, m - l, m + l * 1.2, 1 + R() * 2, hi, 0.24 + R() * 0.4); }
  g.restore();
}
function drawHair(g, o) {
  if (o.hairArt) { drawHair2(g, o); return; }
  const y0 = Y_HAIR, H = Y_CLOTH - Y_HAIR, R = seq(7919), c0 = o.hair || '#2a2430', c1 = o.hair2 || tone(c0, 0.1), hi = o.hairHi || mixHex(mixHex(c1, '#ffffff', 0.2), '#c8d4ff', 0.18);
  const lg = g.createLinearGradient(0, y0, 0, y0 + H);
  lg.addColorStop(0, mixHex(c0, '#0c0814', 0.22)); lg.addColorStop(0.24, c0); lg.addColorStop(0.62, mixHex(c0, c1, 0.42)); lg.addColorStop(1, c1);
  g.fillStyle = lg; g.fillRect(0, y0, ATLAS_W, H);
  g.save(); g.beginPath(); g.rect(0, y0, ATLAS_W, H); g.clip();
  // 뾰족한 획: 위아래 끝이 가늘다
  const dash = (x, a, b, w, col, al) => { g.globalAlpha = al; g.fillStyle = col; const y = y0 + a * H, z = y0 + b * H, m = (y + z) / 2; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w, m, x + (R() - 0.5) * 2, z); g.quadraticCurveTo(x - w, m, x, y); g.fill(); };
  for (let x = 2; x < 256; x += 11 + R() * 11) dash(x, 0.42 + R() * 0.12, 1.1, 1 + R() * 0.8, mixHex(c0, '#0c0814', 0.35), 0.34);
  for (let x = 5; x < 256; x += 13 + R() * 14) dash(x, 0.46 + R() * 0.15, 1.05, 1.4 + R() * 1.4, mixHex(c1, hi, 0.35), 0.4);
  // 윤기 띠: 이어진 옅은 띠 위에 굵은 획 몇 개
  g.globalAlpha = 0.34; g.fillStyle = hi; g.beginPath(); g.moveTo(-4, y0 + 0.27 * H);
  for (let x = 0; x <= 260; x += 5 + R() * 6) g.lineTo(x, y0 + (0.255 + R() * 0.02) * H);
  for (let x = 262, i = 0; x >= -6; x -= 3 + R() * 4, i++) g.lineTo(x, y0 + (i % 2 ? 0.33 : 0.38 + R() * 0.05) * H);
  g.fill();
  for (let x = 3; x < 256; x += 8 + R() * 10) dash(x, 0.24, 0.42 + R() * 0.08, 2.6 + R() * 2.4, hi, 0.55);
  g.restore(); g.globalAlpha = 1;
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

function drawFace(g, o, closed) {
  g.fillStyle = o.skin; g.fillRect(0, 0, ATLAS_W, Y_HAIR);
  drawHair(g, o);
  drawCloth(g);
  g.fillStyle = '#ffffff'; g.fillRect(0, Y_WHITE, ATLAS_W, ATLAS_H - Y_WHITE);
  if (o.blank) return;
  g.save(); g.beginPath(); g.rect(0, 0, 256, 256); g.clip();
  g.translate(128, 128); g.scale(PX, -PX);                   // 이제부터 R 단위, 위쪽이 +y
  if (o.art) { drawFace2(g, o, closed, { brush, glow, rgba, tone, mixHex, curve, drawBeard }); if (o.extra2) for (const k of o.extra2) DECO2[k]?.(g, o); if (o.deco) DECO[o.deco]?.(g, o); g.restore(); return; }
  // 혈색
  if (o.blush) for (const sx of [-1, 1]) glow(g, sx * (o.eyeX + 0.13), o.eyeY - 0.27, 0.25, 0.16, '#ff7a70', o.blush);
  // 앞머리 그늘, 볼 바깥과 턱 아래의 그늘
  const f = g.createLinearGradient(0, 0.62, 0, 0.02);
  f.addColorStop(0, rgba(o.line, 0.4 * (o.bangK ?? 1))); f.addColorStop(0.6, rgba(o.line, 0.2 * (o.bangK ?? 1))); f.addColorStop(1, rgba(o.line, 0));
  g.fillStyle = f; g.fillRect(-2, 0.02, 4, 2);
  for (const sx of [-1, 1]) { const q = g.createLinearGradient(sx * 0.62, 0, sx * 0.98, 0); q.addColorStop(0, rgba(o.line, 0)); q.addColorStop(1, rgba(o.line, 0.3)); g.fillStyle = q; g.fillRect(sx > 0 ? 0.62 : -1.2, -1.2, 0.58, 2.4); }
  const j = g.createLinearGradient(0, -0.93, 0, -1.12);
  j.addColorStop(0, rgba(o.line, 0)); j.addColorStop(1, rgba(o.line, 0.34)); g.fillStyle = j; g.fillRect(-1.2, -1.2, 2.4, 0.27);
  for (const sx of [-1, 1]) drawEye(g, sx, o, closed);
  for (const sx of [-1, 1]) drawBrow(g, sx, o);
  drawNose(g, o);
  if (o.beard) drawBeard(g, o);
  drawMouth(g, o);
  // 수염 자국·흉터·주름 같은 덧그림(R 단위 좌표)
  if (o.extra) o.extra(g, { brush, curve, glow, rgba });
  if (o.deco) DECO[o.deco]?.(g, o);
  g.restore();
}

// 고를 수 있는 덧그림(번호는 shared/face.js 의 mark 순서)
const scar = (g, o, pts, w) => { const c = curve(pts, 16), q = (t) => Math.sin(Math.PI * Math.min(1, t * 0.94 + 0.05)); g.fillStyle = rgba(o.line, 0.7); brush(g, c.map(([x, y]) => [x + 0.008, y - 0.008]), (t) => w * 1.25 * q(t)); g.fillStyle = rgba(mixHex(o.skin, '#ff9a90', 0.45), 0.95); brush(g, c, (t) => w * 0.7 * q(t)); };
const DECO = {
  1(g, o) { g.fillStyle = rgba('#4a2c30', 0.9); g.beginPath(); g.ellipse(o.eyeX + 0.13, o.eyeY - 0.25, 0.02, 0.021, 0, 0, 7); g.fill(); },
  2(g, o) { scar(g, o, [[0.72, -0.3], [0.58, -0.42], [0.46, -0.5], [0.34, -0.63]], 0.05); scar(g, o, [[0.6, -0.36], [0.57, -0.42], [0.52, -0.48], [0.49, -0.54]], 0.032); },
  3(g, o) { scar(g, o, [[-0.24, 0.22], [-0.34, 0.05], [-0.42, -0.24], [-0.5, -0.5]], 0.044); },
  4(g, o) { const R = seq(4242); g.fillStyle = rgba(mixHex(tone(o.skin, -0.3), '#a0522d', 0.5), 0.5); for (let i = 0; i < 26; i++) { const x = (R() - 0.5) * 1.25, y = -0.42 - R() * 0.17 + Math.abs(x) * 0.07; if (Math.abs(x) < 0.07) continue; g.beginPath(); g.ellipse(x, y, 0.011 + R() * 0.008, 0.01 + R() * 0.007, 0, 0, 7); g.fill(); } },
  5(g, o) { for (const s of [-1, 1]) { glow(g, s * (o.eyeX + 0.12), o.eyeY + 0.05, 0.2, 0.15, '#d8283a', 0.55); g.fillStyle = rgba('#c4203a', 0.9); brush(g, curve([[s * (o.eyeX + 0.1), o.eyeY + o.eyeH * 0.42], [s * (o.eyeX + 0.18), o.eyeY + o.eyeH * 0.36], [s * (o.eyeX + 0.25), o.eyeY + o.eyeH * 0.36], [s * (o.eyeX + 0.36), o.eyeY + o.eyeH * 0.72]], 12), (t) => 0.05 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.12))); } },
  6(g) { for (let i = 0; i < 5; i++) { const a = Math.PI / 2 + (i * Math.PI * 2) / 5; g.save(); g.translate(0, 0.24); g.rotate(a); g.fillStyle = '#d8283a'; g.beginPath(); g.ellipse(0.05, 0, 0.04, 0.027, 0, 0, 7); g.fill(); g.restore(); } g.fillStyle = '#ffd65a'; g.beginPath(); g.arc(0, 0.24, 0.018, 0, 7); g.fill(); },
  7(g) { g.fillStyle = rgba('#c4283a', 0.82); for (const s of [-1, 1]) for (const [y, l] of [[-0.46, 0.25], [-0.56, 0.21]]) brush(g, curve([[s * 0.72, y + 0.05], [s * (0.72 - l * 0.4), y + 0.02], [s * (0.72 - l * 0.7), y], [s * (0.72 - l), y - 0.01]], 10), (t) => 0.045 * (1 - t * 0.8)); },
};

const DECO2 = {
  // 범 무늬: 볼과 이마의 줄
  tiger(g) { g.fillStyle = rgba('#3a2226', 0.86); for (const s of [-1, 1]) for (const [y, l, d] of [[-0.38, 0.29, 0.05], [-0.51, 0.31, 0.02], [-0.64, 0.23, -0.02]]) brush(g, curve([[s * 0.78, y + 0.07], [s * (0.78 - l * 0.4), y + 0.035], [s * (0.78 - l * 0.7), y + d * 0.3], [s * (0.78 - l), y - 0.012]], 12), (t) => 0.062 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.2))); for (const [y, w] of [[0.36, 0.12], [0.26, 0.085], [0.17, 0.05]]) brush(g, curve([[-w, y + 0.03], [-w * 0.3, y], [w * 0.3, y], [w, y + 0.03]], 10), (t) => 0.035 * Math.sin(Math.PI * t)); },
  // 도깨비불 문신: 한쪽 눈가에서 뺨으로 타오르는 불꽃
  flame(g, o) { const c = '#2ea8ff', s = 1, X = o.eyeX, Y = o.eyeY; for (const [a, k] of [[0.45, 2.6], [0.95, 1]]) { g.fillStyle = rgba(a < 0.5 ? c : '#0b4f9e', a); for (const [p, w] of [[[[0.3, 0.2], [0.44, 0.1], [0.36, -0.12], [0.24, -0.3]], 0.04], [[[0.24, -0.3], [0.12, -0.46], [0.2, -0.56], [0.06, -0.66]], 0.05], [[[0.3, -0.06], [0.44, -0.14], [0.4, -0.3], [0.32, -0.4]], 0.032], [[[0.06, -0.3], [-0.04, -0.42], [0.06, -0.5], [-0.05, -0.58]], 0.034], [[[0.3, 0.2], [0.34, 0.36], [0.2, 0.42], [0.24, 0.58]], 0.04]]) brush(g, curve(p.map(([x, y]) => [s * (X + x), Y + y]), 16), (t) => w * k * (a < 0.5 ? 1 : 1) * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.06))); } g.fillStyle = '#7fd4ff'; for (const [x, y, r] of [[0.14, -0.2, 0.018], [0.4, -0.5, 0.014], [0.12, -0.78, 0.012]]) { g.beginPath(); g.arc(X + x, Y + y, r, 0, 7); g.fill(); } },
  // 꽃잎 문신: 눈꼬리 아래 핀 꽃과 흩날리는 꽃잎
  blossom(g, o) { const X = -(o.eyeX + 0.17), Y = o.eyeY - 0.27, pet = (x, y, r, a, al) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = rgba('#ff7fa6', al); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(r * 0.75, r * 0.4, r * 0.24, r * 1.02); g.quadraticCurveTo(0, r * 0.84, -r * 0.24, r * 1.02); g.quadraticCurveTo(-r * 0.75, r * 0.4, 0, 0); g.fill(); g.restore(); }; for (let i = 0; i < 5; i++) pet(X, Y, 0.105, (i / 5) * Math.PI * 2, 0.95); g.fillStyle = '#ffd76a'; g.beginPath(); g.arc(X, Y, 0.022, 0, 7); g.fill(); pet(X + 0.17, Y - 0.12, 0.07, 1.1, 0.85); pet(X + 0.08, Y - 0.24, 0.055, 2.4, 0.75); pet(X - 0.1, Y + 0.17, 0.06, -0.7, 0.8); pet(X + 0.26, Y - 0.26, 0.045, 0.4, 0.6); },
  // 용 비늘: 관자놀이와 광대를 따라 반짝이는 비늘
  scale(g, o) { for (const s of [-1, 1]) for (const [x, y, r] of [[0.76, 0.02, 0.055], [0.79, -0.09, 0.055], [0.71, -0.08, 0.045], [0.77, -0.2, 0.052], [0.7, -0.28, 0.046], [0.73, -0.38, 0.044], [0.65, -0.42, 0.036], [0.66, -0.52, 0.03], [0.72, 0.13, 0.042]]) { g.save(); g.translate(s * x, y); g.beginPath(); g.moveTo(0, r); g.quadraticCurveTo(r * 0.9, r * 0.2, 0, -r); g.quadraticCurveTo(-r * 0.9, r * 0.2, 0, r); g.fillStyle = rgba('#2f9c90', 0.86); g.fill(); g.fillStyle = rgba('#c9fff0', 0.75); g.beginPath(); g.ellipse(-r * 0.12, r * 0.25, r * 0.16, r * 0.34, 0.3, 0, 7); g.fill(); g.restore(); } g.fillStyle = '#ffe08a'; g.beginPath(); g.ellipse(0, 0.2, 0.032, 0.05, 0, 0, 7); g.fill(); },
  // 붉은 눈화장과 이마 점
  fox(g, o) { for (const s of [-1, 1]) { glow(g, s * (o.eyeX + 0.14), o.eyeY + 0.06, 0.2, 0.13, '#e0304a', 0.6); g.fillStyle = rgba('#d42a48', 0.92); brush(g, curve([[s * (o.eyeX + 0.12), o.eyeY + o.eyeH * 0.5 + 0.03], [s * (o.eyeX + 0.22), o.eyeY + o.eyeH * 0.44 + 0.02], [s * (o.eyeX + 0.3), o.eyeY + o.eyeH * 0.6 + 0.02], [s * (o.eyeX + 0.37), o.eyeY + o.eyeH + 0.02]], 12), (t) => 0.045 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.2))); } g.fillStyle = '#d42a48'; g.beginPath(); g.moveTo(0, 0.3); g.quadraticCurveTo(0.06, 0.18, 0, 0.1); g.quadraticCurveTo(-0.06, 0.18, 0, 0.3); g.fill(); },
  // 눈을 가로지른 흉터
  slash(g, o) { scar(g, o, [[0.2, 0.18], [0.32, 0.02], [0.42, -0.34], [0.5, -0.6]], 0.05); scar(g, o, [[-0.52, -0.5], [-0.42, -0.56], [-0.36, -0.62], [-0.28, -0.72]], 0.036); },
};
// 얼굴 생김새 기본값들(길이는 R 단위)
const STYLES = {
  // 청년: 길고 시원한 눈, 또렷한 눈썹
  m: { eyeW: 0.41, eyeH: 0.27, eyeX: 0.385, eyeY: -0.2, eyeTilt: 0.07, irisK: 0.52, lashW: 0.05, crease: 0.5, creaseY: 0.06,
    browW: 0.062, browL: 0.5, browGap: 0.105, browAng: 0.012, browArch: 0.04, mouthY: -0.715, mouthW: 0.3, smile: 0.014, blush: 0.12, lip: '#d98a7c', lipA: 0.42, lipK: 0.8 },
  // 아가씨: 크고 맑은 눈, 긴 속눈썹, 도톰한 입술
  f: { eyeW: 0.42, eyeH: 0.36, eyeX: 0.385, eyeY: -0.22, eyeTilt: 0.05, irisK: 0.49, lashW: 0.056, wing: true, crease: 0.5, creaseY: 0.055, lidCol: '#d8786a', lidA: 0.26,
    browW: 0.04, browL: 0.44, browGap: 0.12, browAng: -0.004, browArch: 0.045, mouthY: -0.725, mouthW: 0.23, smile: 0.017, blush: 0.26, noseK: 0.75, lip: '#e2706c', mouthCol: '#a4403f' },
  // 날카로운 눈매(자객·무사)
  sharp: { eyeW: 0.42, eyeH: 0.23, eyeX: 0.385, eyeY: -0.19, eyeTilt: 0.13, irisK: 0.56, lashW: 0.056, wing: true, wingUp: 0.16, crease: 0.4, creaseY: 0.05,
    browW: 0.058, browL: 0.5, browGap: 0.075, browAng: 0.035, browArch: 0.03, mouthY: -0.715, mouthW: 0.27, smile: 0.002, blush: 0.05, lip: '#c87a70', lipA: 0.4, lipK: 0.8 },
  // 어르신: 웃는 눈과 주름
  elder: { eyeW: 0.36, eyeH: 0.2, eyeX: 0.375, eyeY: -0.18, eyeTilt: -0.06, irisK: 0.55, lashW: 0.05, happy: true, alwaysClosed: true, bangK: 0.5,
    browW: 0.09, browL: 0.5, browGap: 0.13, browAng: -0.035, browArch: 0.05, mouthY: -0.7, mouthW: 0.26, smile: 0.018, blush: 0.12,
    extra(g, { brush: b, curve: c }) {
      g.fillStyle = 'rgba(140,78,60,0.42)';
      const w = (t) => 0.018 * Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.05));
      for (const sx of [-1, 1]) {
        for (const [y0, y1] of [[-0.14, -0.07], [-0.19, -0.19], [-0.24, -0.3]]) b(g, c([[sx * 0.6, y0], [sx * 0.65, y0], [sx * 0.69, y1], [sx * 0.73, y1]], 6), w);
        b(g, c([[sx * 0.17, -0.5], [sx * 0.26, -0.56], [sx * 0.27, -0.68], [sx * 0.24, -0.76]], 10), w);
        b(g, c([[sx * 0.2, -0.36], [sx * 0.32, -0.4], [sx * 0.42, -0.4], [sx * 0.52, -0.34]], 10), (t) => w(t) * 0.7);
      }
      for (const [y, l] of [[0.3, 0.3], [0.4, 0.24]]) b(g, c([[-l, y], [-l * 0.3, y + 0.025], [l * 0.3, y - 0.01], [l, y + 0.015]], 12), (t) => w(t) * 0.8);
    } },
  // 아저씨: 작고 순한 눈, 굵은 눈썹
  man: { eyeW: 0.35, eyeH: 0.21, eyeX: 0.375, eyeY: -0.19, eyeTilt: 0.03, irisK: 0.58, lashW: 0.045, crease: 0.35, creaseY: 0.05, noseK: 1.35,
    browW: 0.088, browL: 0.5, browGap: 0.11, browAng: 0.012, browArch: 0.035, mouthY: -0.715, mouthW: 0.31, smile: 0.008, blush: 0.08, lip: '#c07a68', lipA: 0.35, lipK: 0.8,
    extra(g, { brush: b, curve: c }) {
      g.fillStyle = 'rgba(140,78,60,0.26)';
      for (const sx of [-1, 1]) b(g, c([[sx * 0.16, -0.5], [sx * 0.24, -0.56], [sx * 0.26, -0.64], [sx * 0.24, -0.71]], 10), (t) => 0.016 * Math.sin(Math.PI * t));
    } },
};

const cache = new Map();
// o: { style, skin, eye, brow, lash, ...덮어쓸 값 } → { open, closed }  (THREE.CanvasTexture)
export function faceTextures(o) {
  const st = { ...(o.art ? STYLE2[o.art][o.style === 'f' ? 'f' : 'm'] : STYLES[o.style] || STYLES.m), ...o };
  st.line ||= mixHex(tone(st.skin, -0.36, 0.62), '#8a2f38', 0.45);          // 살결 위의 그늘·선 색
  const key = JSON.stringify(o, (k, v) => (typeof v === 'function' ? 'fn' : v));
  let t = cache.get(key);
  if (t) return t;
  const make = (closed) => {
    const cv = document.createElement('canvas');
    cv.width = ATLAS_W * RES; cv.height = ATLAS_H * RES;
    const g = cv.getContext('2d');
    g.scale(RES, RES); g.lineCap = 'round'; g.lineJoin = 'round';
    drawFace(g, st, closed || st.alwaysClosed);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  };
  t = { open: make(false), closed: st.alwaysClosed || st.blank ? null : make(true), key, refs: 0 };
  if (!t.closed) t.closed = t.open;
  cache.set(key, t);
  return t;
}
// 몸이 생기고 사라질 때마다 세어, 아무도 쓰지 않는 얼굴 그림은 지운다(사람마다 얼굴이 다르므로 쌓이지 않게)
export const holdFace = (t) => { t.refs++; };
export function dropFace(t) {
  if (--t.refs > 0 || cache.get(t.key) !== t) return;
  cache.delete(t.key);
  t.open.dispose(); if (t.closed !== t.open) t.closed.dispose();
}

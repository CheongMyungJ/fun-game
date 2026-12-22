// 캐릭터 텍스처: 캔버스에 눈·눈썹·코·입·홍조와 머리결·옷감 무늬를 직접 그린다(외부 그림 파일 없음).
//   아틀라스 256 x 512 (그릴 때는 RES 배로 또렷하게)
//     0 ~ 256   얼굴(머리 앞면을 정면에서 투영)      256 ~ 304  살색
//     304 ~ 368 머리결: 가로 = 가닥, 세로 = 뿌리 → 끝. 그 인물의 머리색으로 칠한다(정점 색은 흰색)
//     368 ~ 432 옷감: 가로 = 주름, 세로 = 위 → 아랫단. 회색조라 정점 색에 곱해진다      432 ~ 512 흰색(무늬 없는 곳)
//   얼굴 칸 좌표: 머리 중심이 (128, 128), 1px = FACE_HALF * 2 / 256 m. 화면 오른쪽(+x)이 캐릭터의 왼쪽(+X).
import * as THREE from 'three';

export const FACE_HALF = 0.155;                // 얼굴 칸이 덮는 반폭(m)
export const ATLAS_W = 256, ATLAS_H = 512;
const RES = 1.5;
export const SKIN_UV = [0.5, 1 - 280 / ATLAS_H];     // 살색 띠의 가운데
const strip = (y0, y1) => (u, v) => [0.02 + Math.min(1, Math.max(0, u)) * 0.96, 1 - (y0 + 3 + Math.min(1, Math.max(0, v)) * (y1 - y0 - 6)) / ATLAS_H];
export const hairUV = strip(304, 368), clothUV = strip(368, 432);
// 머리 로컬 좌표(x, y: 머리 중심 기준 m) → uv
export function faceUV(x, y, out) {
  out[0] = 0.5 + x / (FACE_HALF * 2);
  out[1] = 1 - ((0.5 - y / (FACE_HALF * 2)) * 256) / ATLAS_H;
  return out;
}

const PX = 256 / (FACE_HALF * 2);              // m → px
const X = (m) => 128 + m * PX;
const Y = (m) => 128 - m * PX;

function shadeHex(hex, k) {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL(hsl.h, Math.min(1, hsl.s * (k < 0 ? 1.15 : 0.9)), Math.min(1, Math.max(0, hsl.l + k)));
  return '#' + c.getHexString();
}

// 눈 하나. sx: +1 = 화면 오른쪽 눈(캐릭터 왼눈). o: 얼굴 설정
function drawEye(g, cx, cy, sx, o, closed) {
  const w = o.eyeW * PX, h = o.eyeH * PX;
  const tilt = (o.eyeTilt || 0) * sx;          // 눈꼬리가 올라간 정도
  g.save();
  g.translate(cx, cy);
  g.rotate(-tilt);
  const lash = o.lash || '#2a1c1c';
  if (closed) {
    g.strokeStyle = lash; g.lineCap = 'round'; g.lineWidth = Math.max(2.2, h * 0.14);
    g.beginPath();
    if (o.happy) { g.moveTo(-w / 2, h * 0.12); g.quadraticCurveTo(0, -h * 0.34, w / 2, h * 0.12); }
    else { g.moveTo(-w / 2, -h * 0.02); g.quadraticCurveTo(0, h * 0.3, w / 2, -h * 0.02); }
    g.stroke();
    g.restore();
    return;
  }
  // 눈 모양(위 눈꺼풀은 둥글고 아래는 얕다). 바깥쪽이 살짝 처지거나 올라간다
  const outer = sx * w / 2, inner = -sx * w / 2;
  const shape = () => {
    g.beginPath();
    g.moveTo(inner, h * 0.1);
    g.bezierCurveTo(inner * 0.55, -h * 0.62, outer * 0.6, -h * 0.66, outer, -h * 0.06);
    g.bezierCurveTo(outer * 0.7, h * 0.52, inner * 0.5, h * 0.5, inner, h * 0.1);
    g.closePath();
  };
  shape();
  g.fillStyle = '#fbfbff';
  g.fill();
  g.save();
  shape();
  g.clip();
  // 흰자 위쪽 그늘
  const sg = g.createLinearGradient(0, -h * 0.62, 0, h * 0.1);
  sg.addColorStop(0, 'rgba(120,130,170,0.55)'); sg.addColorStop(1, 'rgba(120,130,170,0)');
  g.fillStyle = sg; g.fillRect(-w, -h, w * 2, h * 2);
  // 홍채
  const ir = h * (o.irisK || 0.5), iw = ir * 0.86;
  const icx = -sx * w * 0.02, icy = -h * 0.03;
  const ig = g.createLinearGradient(0, icy - ir, 0, icy + ir);
  ig.addColorStop(0, shadeHex(o.eye, -0.26)); ig.addColorStop(0.45, o.eye); ig.addColorStop(1, shadeHex(o.eye, 0.24));
  g.fillStyle = ig;
  g.beginPath(); g.ellipse(icx, icy, iw, ir, 0, 0, 7); g.fill();
  g.strokeStyle = shadeHex(o.eye, -0.34); g.lineWidth = Math.max(1.4, ir * 0.14);
  g.beginPath(); g.ellipse(icx, icy, iw - g.lineWidth / 2, ir - g.lineWidth / 2, 0, 0, 7); g.stroke();
  // 동공
  g.fillStyle = shadeHex(o.eye, -0.42);
  g.beginPath(); g.ellipse(icx, icy - ir * 0.08, iw * 0.42, ir * 0.48, 0, 0, 7); g.fill();
  // 아래쪽 반사광
  g.fillStyle = 'rgba(255,255,255,0.28)';
  g.beginPath(); g.ellipse(icx, icy + ir * 0.56, iw * 0.55, ir * 0.24, 0, 0, 7); g.fill();
  // 눈꺼풀 그늘
  const lg = g.createLinearGradient(0, -h * 0.66, 0, -h * 0.12);
  lg.addColorStop(0, 'rgba(20,10,20,0.6)'); lg.addColorStop(1, 'rgba(20,10,20,0)');
  g.fillStyle = lg; g.fillRect(-w, -h, w * 2, h);
  // 하이라이트
  g.fillStyle = '#ffffff';
  g.beginPath(); g.ellipse(icx - iw * 0.42, icy - ir * 0.42, iw * 0.3, ir * 0.25, -0.5, 0, 7); g.fill();
  g.beginPath(); g.ellipse(icx + iw * 0.4, icy + ir * 0.3, iw * 0.13, ir * 0.11, 0, 0, 7); g.fill();
  g.restore();
  // 위 속눈썹(굵게) + 눈꼬리
  g.strokeStyle = lash; g.lineCap = 'round'; g.lineJoin = 'round';
  g.lineWidth = Math.max(2.4, h * (o.lashK || 0.15));
  g.beginPath();
  g.moveTo(inner, h * 0.1);
  g.bezierCurveTo(inner * 0.55, -h * 0.62, outer * 0.6, -h * 0.66, outer, -h * 0.06);
  if (o.wing) g.lineTo(outer + sx * w * 0.12, -h * 0.2);
  g.stroke();
  // 아래 눈꺼풀(가늘게, 바깥쪽 절반)
  g.lineWidth = Math.max(1.1, h * 0.045);
  g.globalAlpha = 0.75;
  g.beginPath();
  g.moveTo(outer, -h * 0.06);
  g.bezierCurveTo(outer * 0.7, h * 0.52, outer * 0.1, h * 0.52, inner * 0.35, h * 0.4);
  g.stroke();
  g.globalAlpha = 1;
  // 쌍꺼풀 선
  if (o.crease) {
    g.lineWidth = 1.1; g.globalAlpha = 0.45;
    g.beginPath();
    g.moveTo(inner * 0.7, -h * 0.62);
    g.quadraticCurveTo(0, -h * 0.95, outer * 0.85, -h * 0.5);
    g.stroke();
    g.globalAlpha = 1;
  }
  g.restore();
}

const mixHex = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
// 잇달아 같은 값을 내는 난수(그림이 늘 같게)
const seq = (n) => () => { n = (n * 16807) % 2147483647; return n / 2147483647; };

// 머리결: 가닥 결 + 또렷한 윤기 띠(위아래 가장자리가 삐죽삐죽하다)
function drawHair(g, o) {
  const y0 = 304, H = 64, R = seq(7919), c0 = o.hair || '#2a2430', c1 = o.hair2 || shadeHex(c0, 0.1), hi = o.hairHi || mixHex(mixHex(c1, '#ffffff', 0.28), '#c8d4ff', 0.3);
  const lg = g.createLinearGradient(0, y0, 0, y0 + H);
  lg.addColorStop(0, mixHex(c0, '#000000', 0.12)); lg.addColorStop(0.35, mixHex(c0, c1, 0.25)); lg.addColorStop(1, c1);
  g.fillStyle = lg; g.fillRect(0, y0, ATLAS_W, H);
  g.save(); g.beginPath(); g.rect(0, y0, ATLAS_W, H); g.clip();
  for (let i = 0; i < 46; i++) {
    const x = R() * 256, w = 1.4 + R() * 4.5, dark = R() < 0.55;
    g.globalAlpha = 0.25 + R() * 0.35; g.fillStyle = dark ? mixHex(c0, '#0a0814', 0.5) : mixHex(c1, hi, 0.35);
    g.beginPath(); g.moveTo(x - w / 2, y0); g.lineTo(x + w / 2, y0); g.lineTo(x + w * 0.3 + (R() - 0.5) * 8, y0 + H); g.lineTo(x - w * 0.3, y0 + H); g.fill();
  }
  // 윤기 띠
  const top = [], bot = [];
  for (let x = 0; x <= 256; x += 6 + R() * 5) { const k = R(); top.push([x, y0 + 17 + k * 6]); bot.push([x + 2, y0 + 25 + R() * 11]); }
  g.globalAlpha = 0.62; g.fillStyle = hi;
  g.beginPath(); top.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(-4, p[1]))); g.lineTo(260, top[top.length - 1][1]);
  bot.reverse().forEach((p) => g.lineTo(p[0], p[1])); g.lineTo(-4, bot[bot.length - 1][1]); g.fill();
  g.globalAlpha = 0.5; g.fillStyle = mixHex(hi, '#ffffff', 0.5);
  for (let i = 0; i < 12; i++) { const x = R() * 250; g.fillRect(x, y0 + 21, 3 + R() * 10, 2.4); }
  g.restore(); g.globalAlpha = 1;
}
// 옷감: 아래로 갈수록 짙어지는 세로 주름, 은은한 구름·꽃 무늬
function drawCloth(g) {
  const y0 = 368, H = 64, R = seq(104729);
  g.fillStyle = '#ffffff'; g.fillRect(0, y0, ATLAS_W, H);
  g.save(); g.beginPath(); g.rect(0, y0, ATLAS_W, H); g.clip();
  for (let i = 0; i < 9; i++) {
    const x = (i + 0.3 + R() * 0.5) * (256 / 9), w = 9 + R() * 9, y1 = y0 + 6 + R() * 22, lean = (R() - 0.5) * 8;
    const sg = g.createLinearGradient(0, y1, 0, y0 + H);
    sg.addColorStop(0, 'rgba(84,72,120,0)'); sg.addColorStop(0.5, 'rgba(84,72,120,0.34)'); sg.addColorStop(1, 'rgba(84,72,120,0.46)');
    g.fillStyle = sg;
    g.beginPath(); g.moveTo(x, y1); g.quadraticCurveTo(x + lean * 0.3 + w * 0.5, y0 + H * 0.6, x + lean + w * 0.5, y0 + H); g.lineTo(x + lean - w * 0.42, y0 + H); g.quadraticCurveTo(x - w * 0.12, y0 + H * 0.6, x, y1); g.fill();
  }
  g.strokeStyle = 'rgba(70,60,110,0.1)'; g.lineWidth = 1.5;
  for (let i = 0; i < 15; i++) { const x = (i + 0.5) * 17, y = y0 + 12 + (i % 3) * 18, r = 4.2; g.beginPath(); for (let k = 0; k < 5; k++) { const a = k * 1.2566; g.moveTo(x + Math.cos(a) * r + 2.2, y + Math.sin(a) * r); g.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, 2.2, 0, 7); } g.stroke(); }
  g.restore();
}

function drawFace(g, o, closed) {
  const skin = o.skin;
  g.fillStyle = skin;
  g.fillRect(0, 0, ATLAS_W, 304);
  drawHair(g, o);
  drawCloth(g);
  g.fillStyle = '#ffffff';
  g.fillRect(0, 432, ATLAS_W, 80);
  if (o.blank) return;

  const ey = Y(o.eyeY), ex = o.eyeX * PX;
  // 홍조
  if (o.blush) {
    for (const sx of [-1, 1]) {
      const bx = X(sx * (o.eyeX + 0.014)), by = Y(o.eyeY - 0.034);
      const bg = g.createRadialGradient(bx, by, 0, bx, by, 17);
      bg.addColorStop(0, `rgba(255,120,120,${o.blush})`); bg.addColorStop(1, 'rgba(255,120,120,0)');
      g.fillStyle = bg;
      g.fillRect(bx - 20, by - 20, 40, 40);
    }
  }
  // 얼굴 아래쪽 그늘(턱선이 살아나게)
  const jg = g.createLinearGradient(0, Y(-0.085), 0, Y(-0.135));
  jg.addColorStop(0, 'rgba(0,0,0,0)'); jg.addColorStop(1, 'rgba(120,50,40,0.16)');
  g.fillStyle = jg; g.fillRect(0, Y(-0.085), 256, 60);
  // 앞머리가 이마에 드리우는 그늘
  const fg = g.createLinearGradient(0, Y(0.075), 0, Y(0.004));
  fg.addColorStop(0, 'rgba(150,70,80,0.34)'); fg.addColorStop(1, 'rgba(150,70,80,0)');
  g.fillStyle = fg; g.fillRect(0, Y(0.155), 256, Y(0.004) - Y(0.155));

  // 눈
  for (const sx of [-1, 1]) drawEye(g, 128 + sx * ex, ey, sx, o, closed);

  // 눈썹
  g.strokeStyle = o.brow; g.lineCap = 'round';
  for (const sx of [-1, 1]) {
    const bx = 128 + sx * ex, by = Y(o.eyeY + o.eyeH * 0.5 + o.browGap);
    const bw = o.eyeW * PX * 0.62;
    g.lineWidth = o.browW;
    g.beginPath();
    g.moveTo(bx - sx * bw, by + o.browIn * PX);
    g.quadraticCurveTo(bx, by - 2.5 + o.browArch * PX, bx + sx * bw, by + o.browOut * PX);
    g.stroke();
  }
  // 코(작은 그늘)
  g.strokeStyle = 'rgba(150,80,60,0.55)'; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(X(0.002), Y(o.eyeY - 0.03)); g.lineTo(X(0.0045), Y(o.eyeY - 0.037)); g.stroke();
  // 입
  const my = Y(o.mouthY), mw = o.mouthW * PX;
  g.strokeStyle = o.mouthCol || '#9a4a40'; g.lineWidth = 1.9;
  g.beginPath();
  g.moveTo(128 - mw / 2, my);
  g.quadraticCurveTo(128, my + o.smile * PX, 128 + mw / 2, my);
  g.stroke();
  if (o.lip) {
    g.fillStyle = o.lip;
    g.beginPath(); g.ellipse(128, my + 2.6, mw * 0.3, 1.7, 0, 0, 7); g.fill();
  }
  // 수염 자국·흉터·주름 같은 덧그림
  if (o.extra) o.extra(g, { X, Y, PX });
}

// 얼굴 생김새 기본값들
const STYLES = {
  // 소년/청년: 눈이 약간 길고 눈썹이 굵다
  m: { eyeW: 0.049, eyeH: 0.04, eyeX: 0.047, eyeY: -0.03, eyeTilt: 0.07, irisK: 0.53, lashK: 0.13, wing: false, crease: true,
    browW: 4.2, browGap: 0.013, browIn: 0.003, browOut: -0.002, browArch: -0.002, mouthY: -0.098, mouthW: 0.026, smile: 0.005, blush: 0.16 },
  // 소녀: 크고 둥근 눈, 속눈썹
  f: { eyeW: 0.052, eyeH: 0.053, eyeX: 0.047, eyeY: -0.034, eyeTilt: 0.04, irisK: 0.5, lashK: 0.14, wing: true, crease: true,
    browW: 2.6, browGap: 0.011, browIn: 0.0, browOut: 0.002, browArch: -0.004, mouthY: -0.1, mouthW: 0.02, smile: 0.006, blush: 0.36, lip: 'rgba(230,110,110,0.55)' },
  // 날카로운 눈매(자객·무사)
  sharp: { eyeW: 0.049, eyeH: 0.031, eyeX: 0.047, eyeY: -0.027, eyeTilt: 0.15, irisK: 0.58, lashK: 0.15, wing: true, crease: false,
    browW: 3.9, browGap: 0.009, browIn: 0.007, browOut: -0.005, browArch: 0.0, mouthY: -0.097, mouthW: 0.022, smile: 0.0, blush: 0 },
  // 어르신: 웃는 눈
  elder: { eyeW: 0.042, eyeH: 0.026, eyeX: 0.046, eyeY: -0.025, eyeTilt: -0.05, irisK: 0.55, lashK: 0.12, happy: true, alwaysClosed: true,
    browW: 4.8, browGap: 0.013, browIn: -0.002, browOut: 0.006, browArch: -0.005, mouthY: -0.097, mouthW: 0.024, smile: 0.006, blush: 0.12,
    extra(g, { X, Y }) {
      g.strokeStyle = 'rgba(140,80,60,0.4)'; g.lineWidth = 1.3;
      for (const sx of [-1, 1]) {
        g.beginPath(); g.moveTo(X(sx * 0.074), Y(-0.02)); g.lineTo(X(sx * 0.085), Y(-0.013)); g.stroke();
        g.beginPath(); g.moveTo(X(sx * 0.074), Y(-0.029)); g.lineTo(X(sx * 0.086), Y(-0.031)); g.stroke();
        g.beginPath(); g.moveTo(X(sx * 0.027), Y(-0.07)); g.quadraticCurveTo(X(sx * 0.036), Y(-0.085), X(sx * 0.034), Y(-0.1)); g.stroke();
      }
    } },
  // 아저씨: 작은 눈, 굵은 눈썹
  man: { eyeW: 0.04, eyeH: 0.029, eyeX: 0.046, eyeY: -0.025, eyeTilt: 0.02, irisK: 0.62, lashK: 0.13, crease: false,
    browW: 5.4, browGap: 0.012, browIn: 0.003, browOut: 0.0, browArch: -0.002, mouthY: -0.097, mouthW: 0.03, smile: 0.003, blush: 0.08 },
};

const cache = new Map();
// o: { style, skin, eye, brow, lash, ...덮어쓸 값 } → { open, closed, blink }  (THREE.CanvasTexture)
export function faceTextures(o) {
  const st = { ...(STYLES[o.style] || STYLES.m), ...o };
  const key = JSON.stringify(o, (k, v) => (typeof v === 'function' ? 'fn' : v));
  let t = cache.get(key);
  if (t) return t;
  const make = (closed) => {
    const cv = document.createElement('canvas');
    cv.width = ATLAS_W * RES; cv.height = ATLAS_H * RES;
    const g = cv.getContext('2d');
    g.scale(RES, RES);
    drawFace(g, st, closed || st.alwaysClosed);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  };
  t = { open: make(false), closed: st.alwaysClosed || st.blank ? null : make(true) };
  if (!t.closed) t.closed = t.open;
  cache.set(key, t);
  return t;
}

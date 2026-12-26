// 그릇의 무늬: 붓으로 그린 그림을 겉면에 얇게 입힌다 (물레 화면의 결과, 우리 집에 놓은 내 작품)
import * as THREE from 'three';
import { GLAZES, POTS } from '@shared/clay.js';

const TAU = Math.PI * 2;
// 유약마다 무늬 빛: a 그림, b 그늘 줄, c 곁들이는 빛
const INK = {
  ash: { a: '#ecd3a4', b: '#3f2216', c: '#d99a52' }, white: { a: '#3a5cae', b: '#22397c', c: '#c04a3a' }, bun: { a: '#f7f3e4', b: '#4b4c46', c: '#8a5a3c' },
  celadon: { a: '#fbfdf8', b: '#2f4a44', c: '#c9574a' }, black: { a: '#e0bd62', b: '#120f16', c: '#d86a4a' }, red: { a: '#ffe6cc', b: '#5a1218', c: '#ffc24a' },
};
const pen = (g, I) => {
  const P = (d) => new Path2D(d);
  return { g, I, f: (d, c = I.a) => { g.fillStyle = c; g.fill(P(d)); }, l: (d, w, c = I.a) => { g.strokeStyle = c; g.lineWidth = w; g.stroke(P(d)); }, o: (x, y, r, c = I.a, k = 1, a = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r, r * k, a, 0, TAU); g.fill(); },
    at: (x, y, s, a, fn) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(s, Math.abs(s)); fn(); g.restore(); } };
};
const cloud = (p) => { p.f('M-46 8C-60 8-62-10-46-12-44-26-24-28-18-17-12-32 14-32 18-16 30-26 48-18 44-4 58-4 60 12 46 12 30 14 24 8 10 12-6 16-22 6-46 8z'); p.l('M-34 2C-36-8-24-12-20-4M-4 0C-6-14 12-16 10-3M26 3C26-6 38-7 37 2', 3.4, p.I.b); };
const DRAW = {
  // 날개를 활짝 편 학
  crane(p) {
    const { I } = p;
    p.l('M-30 16C-60 26-76 30-96 32M-30 20C-58 34-74 40-92 44', 3.6, I.b);
    p.f('M-6-2C-16-40-34-72-66-92-60-78-60-70-62-62-54-66-50-62-52-52-44-55-38-50-41-40-32-42-26-36-30-26-22-28-18-20-20-8z'); p.f('M10-2C10-40 24-76 56-98 52-84 54-76 58-68 48-70 46-64 50-54 40-56 38-48 42-38 32-40 30-32 33-22 26-22 24-14 24-2z');
    p.f('M-66-92C-60-78-60-70-62-62L-52-68C-52-76-56-84-66-92zM-62-62C-54-66-50-62-52-52L-43-57C-46-64-52-66-62-62z', I.b); p.f('M56-98C52-84 54-76 58-68L47-70C44-78 48-88 56-98zM58-68C48-70 46-64 50-54L40-57C40-64 46-69 58-68z', I.b);
    p.f('M-44 14C-36-4-10-12 16-8 30-6 40-6 46-14 58-30 62-42 76-46 86-48 92-42 90-37 80-40 72-34 66-22 58-4 44 14 18 20-6 26-30 24-44 14z');
    p.f('M-30 6C-52 2-64 8-72 18-58 16-46 20-32 18z', I.b); p.f('M74-46C80-51 90-49 91-42 85-43 79-42 74-40z', I.c); p.f('M88-43L112-38 89-36z', I.b); p.o(82, -41, 1.9, I.b);
    p.l('M-20 6C-8 12 8 12 22 4M-50-72C-36-54-26-36-18-14M42-76C28-54 20-36 16-12M-42-52C-32-40-26-30-22-18M36-52C28-40 24-30 22-18', 2.2, I.b);
  },
  // 물살을 거스르는 잉어 두 마리
  fish(p) {
    const { I } = p;
    p.f('M-84 0C-60-34 0-42 46-14 60-24 80-36 98-36 88-20 84-8 86 2 88 14 94 26 104 38 84 34 64 24 48 14 4 38-58 32-84 0z');
    p.f('M-22-33C-8-54 22-56 34-38L30-20C12-34-6-36-22-33zM-16 27C-8 42 10 48 22 42L14 24z'); p.l('M-22-33C-8-54 22-56 34-38M-6-34L4-46M10-31L20-45M-16 27C-8 42 10 48 22 42', 2.6, I.b);
    p.l('M-46-24C-34-8-34 10-46 22', 3.4, I.b); p.o(-62, -7, 6.5, I.b); p.o(-63.500, -8.500, 2.2, I.a);
    for (let i = 0; i < 4; i++) for (let j = -1; j <= 1; j++) p.l(`M${-26 + i * 17} ${j * 12 - 6 + (i % 2) * 6}c9 1 9 11 0 12`, 2.4, I.b); p.l('M56-10C70-16 82-24 90-30M58 0C70 0 78 0 84 0M56 9C70 16 82 24 94 32M-88 2C-94 6-98 6-104 2M-84 5C-88 12-92 14-98 14', 2.6, I.b);
  },
  wave(p) { for (let i = 0; i < 3; i++) p.l(`M${-70 + i * 46} 0c4-20 34-22 36-2 1 12-16 14-18 3`, 4); p.l('M-90 10H90', 3); },
  bamboo(p) {
    for (const [x, y, h, w, a] of [[-14, 96, 190, 13, 0.03], [22, 96, 140, 9, 0.1]]) p.at(x, y, 1, a, () => { const n = Math.round(h / 38); for (let i = 0; i < n; i++) { p.f(`M${-w / 2} ${-i * 38}C${-w / 2 + 1.5} ${-i * 38 - 12} ${-w / 2 + 1.500} ${-i * 38 - 24} ${-w / 2} ${-i * 38 - 35}H${w / 2}C${w / 2 - 1.5} ${-i * 38 - 24} ${w / 2 - 1.5} ${-i * 38 - 12} ${w / 2} ${-i * 38}z`); p.l(`M${-w / 2 - 1.500} ${-i * 38 - 36.500}H${w / 2 + 1.500}`, 2.4, p.I.b); } });
    const leaf = (x, y, a, s = 1) => p.at(x, y, s, a, () => { p.f('M0 0C14-9 40-9 62 2 40 8 14 8 0 0z'); p.l('M4 0C22-2 40-1 54 1.500', 1.4, p.I.b); });
    for (const [x, y, a, s] of [[-10, -58, 0.5, 1], [-10, -58, 1.05, 0.9], [-10, -58, -0.1, 0.8], [-16, -20, 2.5, 1], [-16, -20, 2.0, 0.9], [-16, -20, 3.1, 0.75], [30, -28, 0.35, 0.95], [30, -28, 0.95, 0.85], [32, 24, 0.6, 0.85], [-14, 40, 2.7, 0.8], [-14, 40, 2.15, 0.7], [-8, -92, -0.9, 0.7], [-8, -92, -0.3, 0.8]]) leaf(x, y, a, s);
  },
  peony(p) {
    const { I } = p, petal = 'M0 0C-26-10-30-42-12-52-8-46-4-46 0-52 4-46 8-46 12-52 30-42 26-10 0 0z';
    p.l('M4 34C8 60 2 80-8 100M4 60C20 58 34 64 44 76M0 74C-16 68-32 72-42 82', 5);
    for (const [x, y, a, s] of [[44, 74, -0.2, 1], [-42, 80, 3.4, 0.95], [52, 40, -0.6, 0.8], [-50, 46, 3.7, 0.8]]) p.at(x, y, s, a, () => { p.f('M-4 0C6-18 20-18 26-26 28-14 40-14 50-10 42 0 44 8 34 14 20 20 6 14-4 0z'); p.l('M0 0C14-2 26-6 40-8M14-2L22-16M18-3L26 10', 1.8, I.b); });
    for (let i = 0; i < 8; i++) p.at(0, 0, 1.12, (i / 8) * TAU, () => { p.f(petal, i % 2 ? I.a : I.a); p.l(petal, 2, I.b); }); for (let i = 0; i < 6; i++) p.at(0, 0, 0.74, (i / 6) * TAU + 0.3, () => { p.f(petal, I.c); p.l(petal, 2.4, I.b); }); p.o(0, 0, 11, '#ffd76a'); for (let i = 0; i < 7; i++) p.o(Math.cos(i * 0.9) * 13, Math.sin(i * 0.9) * 13, 2.6, '#ffe9a8');
  },
  grape(p) {
    const { I } = p; p.l('M-100-70C-60-92-20-60 16-74 50-88 80-70 104-82M-6-68C-8-56-6-46-4-36M50-82C54-68 52-58 52-50M-70-82C-82-70-78-58-66-60-58-62-60-72-68-70', 4.6);
    for (const [x, y, s, a] of [[-52, -44, 1, 0.2], [62, -28, 0.85, -0.25], [20, -96, 0.6, 0.1]]) p.at(x, y, s, a, () => { p.f('M0-34C10-26 16-28 28-24 24-14 30-8 38 2 26 4 22 10 22 22 12 18 6 22 0 32-6 22-12 18-22 22-22 10-26 4-38 2-30-8-24-14-28-24-16-28-10-26 0-34z'); p.l('M0-30V26M0-10L24-20M0-10L-24-20M0 4L30 4M0 4L-30 4', 2, I.b); });
    for (const [bx, by, n, s] of [[-4, -34, 5, 1], [54, -4, 3, 0.8]]) for (let r = 0; r < n; r++) for (let i = 0; i < n - r; i++) { const x = bx + (i - (n - r - 1) / 2) * 20 * s, y = by + r * 17 * s; p.o(x, y, 10.5 * s, I.a === '#3a5cae' ? I.a : I.c); p.g.strokeStyle = I.b; p.g.lineWidth = 1.8; p.g.stroke(); p.o(x - 3 * s, y - 3.5 * s, 2.6 * s, '#ffffffcc'); }
  },
  // 소나무에 앉은 까치
  magpie(p) {
    const { I } = p; p.l('M-104 60C-60 44-30 46 4 34 40 22 70 24 104 4', 13); p.l('M-90 57C-50 44-20 44 8 34M-20 42C-10 30-10 18-18 6', 3, I.b); p.l('M-24 40C-22 26-22 16-30 4', 7);
    for (const [x, y, s] of [[-36, -4, 1], [-72, 28, 0.9], [78, -10, 1], [44, 48, 0.8]]) p.at(x, y, s, 0, () => { for (let i = -5; i <= 5; i++) p.l(`M0 10L${Math.sin(i * 0.27) * 34} ${10 - Math.cos(i * 0.27) * 32}`, 2.6); p.l('M-26-2A34 34 0 0 1 26-2', 2, I.b); });
    p.f('M-20 14C-40 22-58 30-80 46-58 44-36 36-10 26z', I.b); p.f('M-24 20C-26-2-6-22 18-24 20-40 40-46 50-34L66-30 52-24C52-2 34 26 4 28-8 28-20 26-24 20z', I.b); p.f('M22 22C36 12 44 0 46-14 36-10 24-4 14 8 14 16 16 20 22 22z'); p.f('M-16 16C-10 2 4-6 16-10 14 4 4 14-8 20z', I.c); p.o(40, -34, 2.6, '#fff'); p.l('M8 28L10 38M16 26L20 35', 3, I.b);
  },
  // 옛 그림의 익살스러운 범
  tiger(p) {
    const { I } = p, Y = I.a, D = I.b;
    p.l('M-58 48C-96 46-104 8-82-12-74-20-64-14-68-6', 12, Y); p.l('M-90 34L-102 38M-96 14L-108 12M-86-6L-94-16', 5, D);
    p.f('M-68 78C-78 40-60 2-20-4 20-10 48 10 52 40L56 78H34L28 52C20 58 8 60-4 58L-2 78H-26L-30 60-42 78z'); for (const [x, y, a] of [[-54, 26, -0.5], [-38, 10, -0.25], [-18, 2, 0], [-46, 50, -0.6], [-28, 34, -0.2], [-6, 22, 0.05]]) p.at(x, y, 1, a, () => p.f('M-4-6C2 4 4 14 0 26-6 16-8 4-4-6z', D));
    p.at(44, -30, 1, 0.06, () => {
      p.f('M-34-30C-46-50-28-58-18-42zM34-30C46-50 28-58 18-42z'); p.f('M0-46C30-46 44-26 42 0 40 28 22 40 0 40-22 40-40 28-42 0-44-26-30-46 0-46z'); p.l('M0-46C30-46 44-26 42 0 40 28 22 40 0 40-22 40-40 28-42 0-44-26-30-46 0-46z', 2.4, D);
      for (const s of [1, -1]) { p.o(s * 16, -8, 11.5, '#fffdf4'); p.g.strokeStyle = D; p.g.lineWidth = 2.6; p.g.stroke(); p.o(s * 16 - 4, -5, 5.2, D); p.l(`M${s * 5}-24C${s * 12}-30 ${s * 24}-28 ${s * 28}-20`, 4, D); p.l(`M${s * 38}-4L${s * 28} 2M${s * 38} 10L${s * 27} 12`, 4, D); p.l(`M${s * 14} 18L${s * 46} 12M${s * 14} 22L${s * 46} 24`, 1.6, D); }
      p.f('M-9 6H9L0 16z', I.c); p.l('M0 16V22M-18 24C-12 32-4 30 0 22 4 30 12 32 18 24', 3, D); p.f('M-9 28L-5 28-7 35zM9 28L5 28 7 35z', '#fffdf4'); p.l('M-8-38C-3-34 3-34 8-38', 3.4, D);
    });
    for (const x of [-34, -14, 45]) p.l(`M${x} 78v-7M${x + 7} 78v-7`, 2.4, D);
  },
};
// 그림 한 장: 그릇을 펼친 모양의 캔버스에 세 번 돌려 그린다. rAt(t): 높이 t 의 반지름, R 가장 넓은 반지름, H 높이
function sheet(w, rAt, H) {
  const mid = w.m === 'tiger' || w.m === 'fish' || w.m === 'peony' ? 0.56 : w.m === 'crane' ? 0.62 : 0.54, rm = rAt(mid), W = 1536, hh = Math.max(256, Math.min(1536, Math.round((W * H) / (TAU * rm)))), cv = document.createElement('canvas'); cv.width = W; cv.height = hh;
  const g = cv.getContext('2d'), I = INK[w.g] || INK.ash, p = pen(g, I), cell = W / 3, s = Math.min(cell * 0.4, hh * 0.35) / 100; g.lineCap = g.lineJoin = 'round';
  const band = (t, k) => { const y = hh * (1 - t); g.strokeStyle = I.a; g.lineWidth = 5; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, y + 11 * k); g.lineTo(W, y + 11 * k); g.stroke(); };
  band(0.1, -1); band(0.94, 1); for (let i = 0; i < 24; i++) { g.lineWidth = 3.5; g.beginPath(); const x = (i + 0.5) * (W / 24), y = hh * 0.9 - 2; g.moveTo(x - 22, y); g.quadraticCurveTo(x - 20, y - hh * 0.055, x, y - hh * 0.075); g.quadraticCurveTo(x + 20, y - hh * 0.055, x + 22, y); g.stroke(); }
  for (let k = 0; k < 3; k++) {
    const x = (k + 0.5) * cell, y = hh * (1 - mid);
    if (w.m === 'crane') { p.at(x - 8, y - 4 * s, (k % 2 ? -1 : 1) * s * 0.92, k % 2 ? 0.12 : -0.08, () => DRAW.crane(p)); p.at(x + cell * 0.36, y + hh * 0.2, s * 0.6, 0, () => cloud(p)); p.at(x - cell * 0.3, y - hh * 0.2, s * 0.5, 0, () => cloud(p)); p.at(x - cell * 0.12, y + hh * 0.27, s * 0.42, 0, () => cloud(p)); }
    else if (w.m === 'fish') { p.at(x, y, s, k % 2 ? 0.18 : -0.14, () => DRAW.fish(p)); p.at(x + cell * 0.5, y + hh * 0.17, s * 0.8, 0, () => DRAW.wave(p)); p.at(x, y - hh * 0.21, s * 0.6, 0, () => DRAW.wave(p)); }
    else if (w.m === 'tiger') p.at(x, y, s * (k === 1 ? 1 : 1.02), 0, () => (k === 1 ? DRAW.magpie(p) : DRAW.tiger(p)));
    else DRAW[w.m] && p.at(x, y, s, 0, () => DRAW[w.m](p));
  }
  return cv;
}
// 겉면에 덧씌우는 얇은 막. w: 그릇 자료 {k 꼴, p 옆모습, g 유약, m 무늬}. 민무늬와 줄무늬에는 없다
export function potShell(w, scale) {
  if (!DRAW[w.m] || typeof document === 'undefined') return null;
  const Q = POTS[w.k], prof = smooth(w.p.map((v) => v / 100), 3), n = prof.length - 1, R = Q.w * scale, H = Q.h * scale, geo = new THREE.LatheGeometry(prof.map((v, i) => new THREE.Vector2(v * R * 1.008 + 0.0012, 0.008 * scale + (i / n) * H)), 48);
  const map = new THREE.CanvasTexture(sheet(w, (t) => prof[Math.round(t * n)] * R, H)); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.name = 'shell'; m.renderOrder = 1; return m;
}
export const dropShell = (m) => { m.material.map.dispose(); m.material.dispose(); m.geometry.dispose(); };
// 열두 마디 옆모습을 매끈하게 잇는다
export function smooth(p, k) {
  const out = []; for (let i = 0; i < p.length - 1; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)]; for (let j = 0; j < k; j++) { const t = j / k; out.push(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t)); } } out.push(p.at(-1)); return out;
}

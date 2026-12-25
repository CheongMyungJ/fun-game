// 비무장의 모래판: 고운 모래에 비질한 자국, 세 갈래 태극과 두 사람의 첫 자리. 그림은 코드로 그린다
import * as THREE from 'three';
import { RING, RING_AXIS, RING_STAND } from '@shared/ring.js';
import { makeToon } from '../models/util.js';
import { hash2 } from '@shared/noise.js';

const PI = Math.PI, TAU = PI * 2, R = RING.r + 0.62;
function paint(size) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const c = cv.getContext('2d'), k = size / (R * 2); c.translate(size / 2, size / 2); c.scale(k, k);
  const disc = (r, col) => { c.fillStyle = col; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); };
  c.fillStyle = '#d9b98a'; c.fillRect(-R, -R, R * 2, R * 2); disc(RING.r - 0.1, '#ecd3a2'); disc(RING.r * 0.62, '#f1dbad');
  // 비로 쓸어 놓은 동심원
  c.lineCap = 'round';
  for (let i = 0; i < 46; i++) { const r = 1.2 + i * 0.265, n = 5 + (i % 4); for (let j = 0; j < n; j++) { const a = hash2(i, j, 3) * TAU, l = 0.5 + hash2(i, j, 4) * 1.1; c.strokeStyle = `rgba(150,108,58,${0.07 + hash2(i, j, 5) * 0.09})`; c.lineWidth = 0.05; c.beginPath(); c.arc(0, 0, r, a, a + l); c.stroke(); c.strokeStyle = 'rgba(255,248,224,.3)'; c.lineWidth = 0.045; c.beginPath(); c.arc(0, 0, r + 0.06, a + 0.02, a + l); c.stroke(); } }
  // 한가운데의 태극: 물들인 모래로 옅게
  c.save(); c.rotate(-RING_AXIS); c.globalAlpha = 0.66;
  { const r = 2.5, h = r / 2, T3 = TAU / 3; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.clip();
    for (const [i, col] of ['#dc4f3a', '#3468cc', '#f0b83a'].entries()) { const a = i * T3, b = a + T3; c.fillStyle = col; c.beginPath(); c.arc(Math.cos(a) * h, Math.sin(a) * h, h, a + PI, a); c.arc(0, 0, r, a, b); c.arc(Math.cos(b) * h, Math.sin(b) * h, h, b, b + PI, true); c.closePath(); c.fill(); } }
  c.restore(); c.save(); c.rotate(-RING_AXIS);
  c.globalAlpha = 0.72; c.strokeStyle = '#fff8e4'; for (const [r, w] of [[2.72, 0.12], [2.98, 0.05]]) { c.lineWidth = w; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); }
  // 두 사람의 첫 자리(붉은 쪽, 푸른 쪽)
  c.restore(); c.save(); c.rotate(PI / 2 - RING_AXIS);
  for (const [s, col] of [[1, '#d2503e'], [-1, '#4a70b8']]) { c.globalAlpha = 0.78; c.fillStyle = col; c.fillRect(s * RING_STAND - 0.09, -0.95, 0.18, 1.9); c.fillStyle = '#fff8e4'; c.fillRect(s * (RING_STAND + 0.2) - 0.03, -0.95, 0.06, 1.9); for (const e of [-0.95, 0.95]) { c.beginPath(); c.arc(s * RING_STAND, e, 0.13, 0, TAU); c.fillStyle = col; c.fill(); } }
  c.restore();
  // 흰 줄: 석회를 뿌려 그은 두 줄. 고르지 않다
  c.globalAlpha = 1; for (const [r, w, al] of [[RING.r - 0.42, 0.2, 0.92], [RING.r - 0.82, 0.07, 0.7]]) { for (let i = 0; i < 90; i++) { c.strokeStyle = `rgba(255,253,244,${al * (0.72 + hash2(i, r * 10, 9) * 0.28)})`; c.lineWidth = w * (0.82 + hash2(i, 3, 11) * 0.36); c.lineCap = 'butt'; c.beginPath(); c.arc(0, 0, r, (i / 90) * TAU, ((i + 1.1) / 90) * TAU); c.stroke(); } }
  // 발자국과 밀린 자국
  c.lineCap = 'round'; for (let i = 0; i < 130; i++) { const a = hash2(i, 1, 21) * TAU, r = 3.2 + Math.sqrt(hash2(i, 2, 21)) * 8.6, x = Math.cos(a) * r, y = Math.sin(a) * r, t = hash2(i, 3, 21) * TAU; c.save(); c.translate(x, y); c.rotate(t); const slide = i % 9 === 0; c.fillStyle = 'rgba(158,114,62,.2)'; c.beginPath(); c.ellipse(0, 0, slide ? 0.62 : 0.15, slide ? 0.11 : 0.075, 0, 0, TAU); c.fill(); c.strokeStyle = 'rgba(255,248,224,.42)'; c.lineWidth = 0.03; c.beginPath(); c.arc(0, -0.01, slide ? 0.16 : 0.12, 0.3, 2.8); c.stroke(); c.restore(); }
  const g = c.createRadialGradient(0, 0, RING.r - 1.6, 0, 0, R); g.addColorStop(0, 'rgba(120,80,40,0)'); g.addColorStop(1, 'rgba(120,80,40,.3)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fill();
  return cv;
}
export function ringGround(lite) {
  const t = new THREE.CanvasTexture(paint(lite ? 512 : 1024)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  // 가운데가 원점인 납작한 판. 그림의 위(-y)가 북쪽(-z)
  const g = new THREE.CircleGeometry(R, 56); g.rotateX(-PI / 2); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
  const m = makeToon({ rim: 0, map: t }); m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2; m.name = 'ring';
  // 모래판을 두른 가마니 둑: 짧게 묶은 짚 다발을 이어 놓았다
  const o = new THREE.Mesh(g, m); o.name = 'ringfloor'; o.receiveShadow = true; o.position.set(RING.x, RING.h + 0.035, RING.z); o.updateMatrix(); o.matrixAutoUpdate = false;
  return o;
}

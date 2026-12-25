// 지네골: 천 마디 지네가 솟는 우묵한 싸움터. 갈라진 흙바닥에 지네가 기어간 자국이 소용돌이로 남아 있고,
// 둔덕에는 금줄을 두른 선돌과 지네가 벗어 놓은 허물, 두꺼비가 앉는 물가의 너럭바위가 있다
import * as THREE from 'three';
import { JINE } from '@shared/jine.js';
import { hash2, vnoise } from '@shared/noise.js';
import { groundAt } from '../engine/terrain.js';
import { Builder, baseMaterial, glowMaterial, makeToon } from './util.js';
import { propOutline, rockBlob } from './propkit.js';
import { outlineGeometry } from './util.js';
import { moltShell } from './jine.js';

const { sin, cos, PI, max, min, hypot, sqrt } = Math, TAU = PI * 2, R = JINE.R + 1.5;
// 선돌 자리 [각도, 거리, 크기]. 사이사이가 드나드는 어귀다
export const STONES = Array.from({ length: 12 }, (_, i) => { const q = i >> 1, a = (q / 6) * TAU + (i % 2 ? 0.2 : -0.2) + 0.3; return { x: JINE.x + sin(a) * (JINE.R + 4.4), z: JINE.z + cos(a) * (JINE.R + 4.4), a, s: 0.9 + hash2(i, 3, 7) * 0.4, r: 0.75 }; });
export const TOADSEAT = { x: JINE.x + JINE.toad[0], z: JINE.z + JINE.toad[1] };

function paint(size) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size; const c = cv.getContext('2d'), k = size / (R * 2); c.translate(size / 2, size / 2); c.scale(k, k); const rn = (i, j) => hash2(i, j, 57);
  c.fillStyle = '#b99a72'; c.fillRect(-R, -R, R * 2, R * 2);
  for (let i = 0; i < 260; i++) { const a = rn(i, 1) * TAU, r = sqrt(rn(i, 2)) * R, w = 0.8 + rn(i, 3) * 3.2; c.fillStyle = ['rgba(214,184,138,.2)', 'rgba(132,98,66,.16)', 'rgba(168,120,84,.17)'][i % 3]; c.beginPath(); c.ellipse(cos(a) * r, sin(a) * r, w, w * (0.4 + rn(i, 4) * 0.5), rn(i, 5) * PI, 0, TAU); c.fill(); }
  // 갈라진 금: 가운데에서 뻗는 것과 거북등처럼 잘게 갈린 것
  c.lineCap = c.lineJoin = 'round'; const crack = (x, y, a, l, w, d) => { c.strokeStyle = 'rgba(66,42,34,.62)'; let px = x, py = y; const n = max(3, (l / 0.8) | 0); for (let i = 0; i < n; i++) { const q = 1 - i / n; a += (hash2(x * 31 + i, y * 17, d) - 0.5) * 0.8; const nx = px + cos(a) * l / n, ny = py + sin(a) * l / n; c.lineWidth = w * q + 0.03; c.beginPath(); c.moveTo(px, py); c.lineTo(nx, ny); c.stroke(); if (d < 3 && hash2(i, x * 7 + y, d) > 0.62) crack(nx, ny, a + (hash2(i, y, d + 9) > 0.5 ? 0.9 : -0.9), l * 0.4, w * 0.5 * q, d + 1); px = nx; py = ny; } };
  for (let i = 0; i < 13; i++) { const a = i / 13 * TAU + rn(i, 8) * 0.3; crack(cos(a) * 3, sin(a) * 3, a, 7 + rn(i, 9) * 8, 0.3, 1); } for (let i = 0; i < 70; i++) { const a = rn(i, 11) * TAU, r = 8 + rn(i, 12) * 21; crack(cos(a) * r, sin(a) * r, rn(i, 13) * TAU, 1.6 + rn(i, 14) * 2.4, 0.1, 2); }
  // 지네가 기어간 자국: 눌린 고랑과 양옆의 발톱 자국
  const trail = (f, t0, t1, al) => { const P = []; for (let t = t0; t <= t1; t += 0.02) P.push(f(t)); const line = (w, col) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); P.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); }; line(2.5, `rgba(120,86,58,${al * 0.42})`); line(1.8, `rgba(92,62,44,${al * 0.4})`); line(0.5, `rgba(214,180,134,${al * 0.32})`);
    let s = 0; for (let i = 1; i < P.length; i++) { const [x, y] = P[i], [ox, oy] = P[i - 1], d = hypot(x - ox, y - oy); s += d; if (s < 1.05) continue; s = 0; const a = Math.atan2(y - oy, x - ox); for (const e of [-1, 1]) { const bx = x - sin(a) * e * 1.75, by = y + cos(a) * e * 1.75; c.strokeStyle = `rgba(74,48,36,${al * 0.72})`; c.lineWidth = 0.17; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx - sin(a) * e * 0.85 - cos(a) * 0.35, by + cos(a) * e * 0.85 - sin(a) * 0.35); c.stroke(); } } };
  trail((t) => { const r = 4.5 + t * 3.1; return [cos(t * 1.02 + 0.4) * r, sin(t * 1.02 + 0.4) * r]; }, 0, 7.6, 1); trail((t) => { const a = 2.2 - t * 0.5, r = 11 + sin(t * 2.3) * 5.5; return [cos(a) * r, sin(a) * r]; }, 0, 6, 0.55);
  // 솟는 구멍
  { const g = c.createRadialGradient(0, 0, 0.4, 0, 0, 6.4); g.addColorStop(0, 'rgba(26,14,18,1)'); g.addColorStop(0.34, 'rgba(42,24,24,.96)'); g.addColorStop(0.55, 'rgba(84,54,42,.8)'); g.addColorStop(1, 'rgba(120,84,60,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 6.4, 0, TAU); c.fill(); }
  // 독이 스며든 자리
  for (let i = 0; i < 16; i++) { const a = rn(i, 31) * TAU, r = 6 + rn(i, 32) * 20, w = 0.7 + rn(i, 33) * 1.5, x = cos(a) * r, y = sin(a) * r, g = c.createRadialGradient(x, y, 0, x, y, w); g.addColorStop(0, 'rgba(124,138,44,.62)'); g.addColorStop(0.7, 'rgba(112,120,48,.4)'); g.addColorStop(1, 'rgba(112,120,48,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, w, 0, TAU); c.fill(); }
  // 가장자리는 들쭉날쭉 풀밭에 스민다
  const im = c.getImageData(0, 0, size, size), D = im.data; for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const px = (x / size - 0.5) * 2 * R, py = (y / size - 0.5) * 2 * R, d = hypot(px, py) + (vnoise(px / 3.4 + 9, py / 3.4, 61) - 0.5) * 6 + (vnoise(px / 0.9, py / 0.9 + 4, 62) - 0.5) * 1.6; D[(y * size + x) * 4 + 3] = 255 * max(0, min(1, (R - 3.2 - d) / 1.6)); } c.putImageData(im, 0, 0);
  return cv;
}

export function jineGround(lite) {
  const root = new THREE.Group(), gy = (x, z) => groundAt(JINE.x + x, JINE.z + z) - JINE.h; root.position.set(JINE.x, JINE.h, JINE.z);
  { const t = new THREE.CanvasTexture(paint(lite ? 768 : 1536)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const g = new THREE.RingGeometry(0.01, R, 72, 22); g.rotateX(-PI / 2); const P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, gy(P.getX(i), P.getZ(i)) + 0.045); g.computeVertexNormals(); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(P.count * 3).fill(1), 3));
    const m = makeToon({ rim: 0, map: t, transparent: true, depthWrite: false }); m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2; const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.renderOrder = 1; root.add(o); }
  const B = new Builder(), G = new Builder();
  // 솟는 구멍 둘레에 밀려 나온 흙덩이
  for (let i = 0; i < 15; i++) { const a = i / 15 * TAU + hash2(i, 1, 5) * 0.3, r = 4.7 + hash2(i, 2, 5) * 1.3, s = 0.34 + hash2(i, 3, 5) * 0.42; rockBlob(B, { p: [sin(a) * r, 0.04, cos(a) * r], r: s, s: [1.3, 0.55, 1], detail: 1, seed: 20 + i, cuts: 6, rot: a, c0: '#7d6044', c1: '#c2a072' }); }
  // 선돌과 금줄
  const top = STONES.map((S, i) => {
    const x = S.x - JINE.x, z = S.z - JINE.z, y = gy(x, z), h = 2.3 * S.s; rockBlob(B, { p: [x, y + h * 0.42, z], r: 1, s: [0.62 * S.s, h * 0.66, 0.5 * S.s], detail: 2, seed: 40 + i, cuts: 6, rough: 0.09, rot: S.a, c0: '#747a88', c1: '#c9cdc8', moss: '#7da25a', mossAmt: 0.4 });
    rockBlob(B, { p: [x + sin(S.a + 1.6) * 0.8, y + 0.08, z + cos(S.a + 1.6) * 0.8], r: 0.36, s: [1.2, 0.7, 1], detail: 1, seed: 70 + i, cuts: 6, c0: '#6f7480', c1: '#b8bcb8' });
    // 돌에 새긴 붉은 두꺼비 발자국 무늬
    { const f = [-sin(S.a), 0, -cos(S.a)], q = 0.5 * S.s + 0.03; for (const [u, v, r] of [[0, 0, 0.13], [-0.15, 0.17, 0.055], [0, 0.23, 0.06], [0.15, 0.17, 0.055]]) B.orb(r, '#d8433a', { pos: [x + f[0] * q + cos(S.a) * u, y + h * 0.66 + v, z + f[2] * q - sin(S.a) * u], scale: [1, 1, 0.35], rot: [0, S.a, 0], line: false }, 10, 7); }
    return [x, y + h * 0.76, z];
  });
  for (let i = 0; i < 12; i += 2) { const p = top[i], q = top[i + 1], L = hypot(p[0] - q[0], p[2] - q[2]); const at = (t) => { const x = p[0] + (q[0] - p[0]) * t, z = p[2] + (q[2] - p[2]) * t; return [x, p[1] + (q[1] - p[1]) * t - 0.06 * L * 4 * t * (1 - t) * 0.42, z]; };
    B.sweep(Array.from({ length: 15 }, (_, k) => ({ p: at(k / 14), rx: 0.075 + 0.02 * (k % 2), rz: 0.075 + 0.02 * (k % 2), col: k % 2 ? '#e2c685' : '#c9a862' })), { seg: 7, ref: [0, 1, 0] }); const a = Math.atan2(q[0] - p[0], q[2] - p[2]);
    for (let k = 2; k < 13; k += 2) { const [x, y, z] = at(k / 14); if (k % 4 === 2) { B.box(0.2, 0.3, 0.025, '#ffffff', { pos: [x, y - 0.22, z], rot: [0, a + PI / 2, 0.1] }); B.box(0.2, 0.3, 0.025, '#f1ede2', { pos: [x + sin(a) * 0.07, y - 0.48, z + cos(a) * 0.07], rot: [0, a + PI / 2, -0.12] }); } else B.lathe([[0, -0.2], [0.06, -0.16], [0.075, 0], [0.03, 0.12], [0, 0.14]], 8, '#d23c34', { pos: [x, y - 0.2, z] }); } }
  // 지네가 벗어 놓은 허물: 빛바랜 등딱지가 둔덕에 반쯤 묻혀 있다
  for (const [a, d, s, r, tilt] of [[0.72, 34.5, 1.5, 0.4, 0.32], [0.86, 36.2, 1.35, 0.9, -0.2], [3.42, 34.8, 1.6, 2.3, 0.26], [4.72, 35.4, 1.4, 1.2, 0.36], [2.42, 35, 1.2, 0.2, -0.3]]) { const x = sin(a) * d, z = cos(a) * d; moltShell(B, { pos: [x, gy(x, z) - 0.62 * s, z], rot: [tilt, r, tilt * 0.6], scale: s }); }
  // 두꺼비가 앉는 자리: 이끼 낀 너럭바위와 작은 웅덩이, 연잎, 밥그릇이 놓인 돌상
  { const [x0, z0] = JINE.toad; for (let i = 0; i < 13; i++) { const a = i / 13 * TAU, r = 3.1 + hash2(i, 5, 9) * 0.35; rockBlob(B, { p: [x0 + sin(a) * r, 0.05, z0 + cos(a) * r], r: 0.4 + hash2(i, 6, 9) * 0.2, s: [1.2, 0.6, 1], detail: 1, seed: 90 + i, cuts: 6, rot: a, c0: '#6e7a7c', c1: '#c2ccc0', moss: '#74a052', mossAmt: 0.6 }); }
    B.cyl(3, 3, 0.05, 36, '#3f9aa0', { pos: [x0, 0.03, z0], line: false }); B.cyl(2.5, 2.5, 0.05, 36, '#62bdb8', { pos: [x0, 0.045, z0], line: false });
    for (const [a, r, s] of [[0.4, 2.4, 0.5], [1.7, 2.5, 0.4], [3, 2.3, 0.55], [4.4, 2.5, 0.42], [5.5, 2.4, 0.5]]) { const x = x0 + sin(a) * r, z = z0 + cos(a) * r; B.cyl(s, s * 0.94, 0.05, 18, '#5fae52', { pos: [x, 0.1, z] }); B.cyl(s * 0.72, s * 0.72, 0.05, 18, '#86ca66', { pos: [x, 0.112, z], line: false }); if (s < 0.45) for (let k = 0; k < 6; k++) { const q = k / 6 * TAU; B.orb(0.1, k % 2 ? '#ffd0e0' : '#ff9ac0', { pos: [x + sin(q) * 0.13, 0.24, z + cos(q) * 0.13], scale: [0.7, 1.3, 0.5], rot: [0.5, q, 0] }, 8, 6); } }
    const tx = x0 + 4.7, tz = z0 + 2.2; B.box(1.5, 0.16, 0.9, '#aeb4b4', { pos: [tx, 0.72, tz], rot: [0, 0.6, 0] }); for (const s of [-1, 1]) B.box(0.3, 0.66, 0.7, '#8c949a', { pos: [tx + s * 0.45 * cos(0.6), 0.34, tz - s * 0.45 * sin(0.6)], rot: [0, 0.6, 0] });
    for (const [u, col] of [[-0.42, '#f4ead2'], [0, '#7ab0c8'], [0.42, '#f4ead2']]) { const x = tx + u * cos(0.6), z = tz - u * sin(0.6); B.lathe([[0.1, 0], [0.13, 0.03], [0.2, 0.14], [0.21, 0.17]], 16, col, { pos: [x, 0.8, z] }); B.orb(0.17, '#fffdf4', { pos: [x, 0.97, z], scale: [1, 0.55, 1] }, 12, 8); }
    for (const [dx, dz, h] of [[5.6, 1.1, 0.42], [6, 1.9, 0.34]]) { B.lathe([[0.1, 0], [0.24, 0.04], [0.3, h * 0.5], [0.22, h * 0.92], [0.15, h], [0.17, h + 0.05]], 16, '#6a4636', { pos: [x0 + dx, 0, z0 + dz] }); }
  }
  const geo = B.build(), mt = baseMaterial(), o = new THREE.Mesh(geo, mt); o.castShadow = o.receiveShadow = true; root.add(o); const l = new THREE.Mesh(outlineGeometry(geo), propOutline({ thick: 0.024 })); l.userData.outline = true; root.add(l); const gg = G.build(); if (gg) root.add(new THREE.Mesh(gg, glowMaterial()));
  root.traverse((q) => { q.updateMatrix(); q.matrixAutoUpdate = false; }); return root;
}

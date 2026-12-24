// 범골에 선 여덟 폭 병풍. 틀과 지붕은 다른 구조물처럼 한 덩이로 짓고, 그림은 한 장의 결로 묶어 따로 붙인다.
//   그림은 가까이 갔을 때 한 폭씩 그려 넣는다(처음 접속할 때 짐이 되지 않게)
import * as THREE from 'three';
import { PANELS } from '@shared/folding.js';
import { makeToon } from '../models/util.js';
import { panelArt } from './art.js';

export const LEAF = { n: 8, w: 1.06, h: 2.28, a: 0.2, y: 0.4, aw: 0.88, ah: 1.76 };
const TILE = 256;
// i 번째 폭의 가운데 자리와 꺾인 각도
export const leafAt = (i) => ({ x: (i - (LEAF.n - 1) / 2) * LEAF.w * Math.cos(LEAF.a), z: 0, a: i % 2 ? -LEAF.a : LEAF.a });
// 그 폭에 그려진 그림의 번호(0~2 는 들어갈 수 있는 폭, 나머지는 아직 마르지 않은 폭)
export const artOf = (i) => { const p = PANELS.find((q) => q.at === i); return p ? p.n : 3 + [1, 2, 4, 5, 7].indexOf(i); };

let mesh = null, cv = null, tex = null, step = -1;
export function screenArt() {
  cv = document.createElement('canvas'); cv.width = TILE * LEAF.n; cv.height = TILE * 2; const g = cv.getContext('2d'); g.fillStyle = '#e9dec4'; g.fillRect(0, 0, cv.width, cv.height);
  tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const pos = [], nor = [], uv = [], col = [], idx = [], y0 = LEAF.y + (LEAF.h - LEAF.ah) / 2;
  for (let i = 0; i < LEAF.n; i++) {
    const { x, a } = leafAt(i), c = Math.cos(a), s = Math.sin(a), b = i * 4;
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const l = (u - 0.5) * LEAF.aw, d = 0.043; pos.push(x + l * c + d * s, y0 + v * LEAF.ah, -l * s + d * c); nor.push(s * 0.2, 0.9, c * 0.4); uv.push((i + u) / LEAF.n, v); const k = i % 2 ? 0.86 : 1; col.push(k, k, k); }      // 위를 보는 것처럼 빛을 받는다(폭마다 꺾여도 그림이 고르게 보이게)
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx);
  mesh = new THREE.Mesh(geo, makeToon({ map: tex, rim: 0 })); mesh.name = 'foldart'; step = 0; return mesh;
}
// 가까이 왔다: 몇 프레임에 한 폭씩 그려 넣고, 다 그리면 한 번에 올린다
let wait = 0;
export function paintScreen() {
  if (!cv || step < 0 || step > LEAF.n || --wait > 0) return;
  wait = 4;
  if (step === LEAF.n) { tex.needsUpdate = true; step++; return; }
  const i = step++; cv.getContext('2d').drawImage(panelArt(artOf(i)), i * TILE, 0, TILE, TILE * 2);
}
// 화면에서 그 폭의 그림이 차지한 네모 [왼쪽, 위, 너비, 높이]. 보이지 않으면 null
const V = new THREE.Vector3();
export function leafRect(i, camera, W, H) {
  if (!mesh) return null;
  const { x, a } = leafAt(i), y0 = LEAF.y + (LEAF.h - LEAF.ah) / 2, R = [1e9, 1e9, -1e9, -1e9];
  mesh.updateWorldMatrix(true, false); camera.updateMatrixWorld();
  for (const u of [-0.5, 0.5]) for (const v of [0, 1]) { V.set(x + u * LEAF.aw * Math.cos(a), y0 + v * LEAF.ah, -u * LEAF.aw * Math.sin(a) + 0.05).applyMatrix4(mesh.matrixWorld).project(camera); if (V.z > 1) return null; const X = (V.x * 0.5 + 0.5) * W, Y = (0.5 - V.y * 0.5) * H; R[0] = Math.min(R[0], X); R[1] = Math.min(R[1], Y); R[2] = Math.max(R[2], X); R[3] = Math.max(R[3], Y); }
  const w = R[2] - R[0], h = R[3] - R[1]; return w < 6 || R[2] < 0 || R[0] > W || R[3] < 0 || R[1] > H ? null : [R[0], R[1], w, h];
}

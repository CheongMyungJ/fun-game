// 산신당의 벽 그림. 건물(models/village.js sansindang)과 따로, 한 장의 결로 붙인다. 남아 있는 옛이야기에 따라 그림이 바뀌고, 다가서면 범이 눈을 뜬다
import * as THREE from 'three';
import { SG } from '@shared/sangun.js';
import { makeToon } from '../models/util.js';
import { tigerArt } from './art.js';

let mesh = null, tex = null, cv = null, want = '', eye = 0, shown = '';
export function shrineArt(end = '') {
  want = end; cv = document.createElement('canvas'); cv.width = 512; cv.height = 560; cv.getContext('2d').fillStyle = '#e4d8ba'; cv.getContext('2d').fillRect(0, 0, 512, 560);
  tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const g = new THREE.PlaneGeometry(1.24, 1.356), n = g.attributes.normal; for (let i = 0; i < 4; i++) n.setXYZ(i, 0, 0.75, 0.66); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(12).fill(1), 3));
  mesh = new THREE.Mesh(g, makeToon({ map: tex, rim: 0 })); mesh.position.set(0, 1.54, -1.02); mesh.name = 'tigerart'; if (!('sangun' in window)) paint(end, 1); return mesh;
}
function paint(end, open) { const k = end + (open ? 1 : 0); if (k === shown || !cv) return; shown = k; cv.getContext('2d').drawImage(tigerArt(end, open), 0, 0); tex.needsUpdate = true; }
export const setTale = (end) => { want = end; if (shown) paint(want, eye); };
// 가까이 가면 그리고, 더 다가서면 눈을 뜬다. 뜨는 순간 true
export function nearShrine(x, z) {
  const d = Math.hypot(x - SG.x, z - SG.z); if (d > 60 || !cv) return false;
  const was = eye; if (d < 9) eye = 1; else if (d > 14) eye = 0; paint(want, eye); return !was && !!eye;
}

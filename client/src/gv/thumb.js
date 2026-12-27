// 짓기 창에 쓰는 건물 그림: 실제 모형을 작은 무대에 세워 한 번 찍어 둔다
import * as THREE from 'three';
import { BLD, TOWERS } from '@shared/gvil.js';
import { createStructure } from '../models/structures.js';
import { Studio, makeRenderer } from '../ui/studio.js';
import './build.js';
void BLD; void TOWERS;

const SHOT = { hall: [2.7, 10.6, 0.42], fence: [2.6, 9.6, 0.3], store: [2.2, 7, 0.5], forge: [2.1, 7.2, 0.5], herb: [1.8, 7, 0.45], kitchen: [1.8, 7.4, 0.45], yard: [0.6, 12.4, 0.95], tower: [3.4, 9, 0.3], shrine: [1.6, 5, 0.4] };
const got = new Map(), wait = []; let busy = false, R = null, S = null, idle = 0;
function shoot(id, lv) {
  R ||= makeRenderer(); S ||= new Studio(22); const W = 300, H = 190, o = createStructure(`gv_${id === 'fence' ? 'gate' : id}:${lv}`), [y, span, rise] = SHOT[id], g = new THREE.Group(); if (id === 'fence') o.position.z = -33; g.add(o); g.rotation.y = id === 'yard' ? 0.5 : -0.5; S.scene.add(g); o.traverse((m) => { if (m.userData?.lamp) m.material.emissiveIntensity = 0.35; });
  R.setPixelRatio(1); R.setSize(W, H, false); S.cam.far = 90; S.aim(y, span * 0.82, W / H, span * rise * 1.5); S.render(R); const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(R.domElement, 0, 0); g.removeFromParent(); o.traverse((m) => m.isMesh && m.geometry.dispose()); return c.toDataURL('image/png');
}
function step() {
  const j = wait.shift(); if (!j) { busy = false; clearTimeout(idle); idle = setTimeout(() => { R?.dispose(); R?.forceContextLoss?.(); R = S = null; }, 8000); return; }
  clearTimeout(idle); try { got.set(j.key, shoot(j.id, j.lv)); } catch (e) { console.error('건물 그림 실패', j.key, e); got.set(j.key, ''); } for (const im of j.to) if (got.get(j.key)) { im.src = got.get(j.key); im.classList.add('on'); } setTimeout(step, 24);
}
// <img> 하나를 돌려준다. 그림은 차례가 오면 채워진다
export function buildingPic(id, lv, cls = '') {
  const key = id + lv, im = document.createElement('img'); im.className = 'gv-pic ' + cls; im.alt = ''; if (got.has(key)) { if (got.get(key)) { im.src = got.get(key); im.classList.add('on'); } return im; }
  const j = wait.find((x) => x.key === key); if (j) j.to.push(im); else wait.push({ key, id, lv: Math.max(1, lv), to: [im] }); if (!busy) { busy = true; setTimeout(step, 30); } return im;
}

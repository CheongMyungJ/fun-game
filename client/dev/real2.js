// 닮게 빚는 얼굴 보기: 게임 무대와 같은 빛. cells: [{ t, fem, w, look:{ 살결 }, turn, up, span, y, x }]  uv: 1 이면 그림판
import * as THREE from 'three';
import { loadHead, shapeHead } from '../src/models/realhead.js';
import { faceGeometry, fleshMaterial } from '../src/models/realface.js';
import { realTexture } from '../src/models/realskin.js';
import { Studio, makeRenderer } from '../src/ui/studio.js';
const S = window.__sheet, G = document.getElementById('g'); G.style.gridTemplateColumns = `repeat(${S.cols}, max-content)`; await loadHead('/head.bin');
const r = makeRenderer(), st = new Studio(20); r.setPixelRatio(window.devicePixelRatio); r.setSize(S.w, S.h, false); st.scene.background = new THREE.Color('#5b678f'); const RES = S.res || 1024;
for (const c of S.cells) {
  const f = document.createElement('figure'), q = document.createElement('canvas'), t = document.createElement('figcaption'), T = realTexture(RES), t0 = performance.now(); T.paint({ fem: c.fem ?? 1, ...c.look }); T.cv.getContext('2d').getImageData(0, 0, 1, 1); window.__ms = performance.now() - t0;
  if (c.uv) { q.width = q.height = RES; q.style.width = (c.size || S.h) + 'px'; q.getContext('2d').drawImage(T.cv, 0, 0); }
  else {
    const { P, eye } = shapeHead(c.fem ?? 1, c.w || {}), m = new THREE.Mesh(faceGeometry(P, eye, { fem: c.fem ?? 1, ...c.look }), fleshMaterial(T.tex)), g = new THREE.Group(); g.add(m); g.rotation.y = c.turn || 0; if (c.gaze) m.material.userData.look.value.set(...c.gaze); st.scene.add(g); st.aim(c.y ?? 0.02, c.span || 2.4, S.w / S.h, c.up ?? 0.1, c.x || 0); st.render(r);
    q.width = r.domElement.width; q.height = r.domElement.height; q.style.width = S.w + 'px'; q.getContext('2d').drawImage(r.domElement, 0, 0); st.scene.remove(g); m.geometry.dispose();
  }
  t.textContent = c.t || ''; f.append(q, t); G.append(f);
}
window.__ready = 1;

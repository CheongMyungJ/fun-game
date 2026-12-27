// 문파 마을 모델 보기: /dev/gvil.html?show=marks | bld&ids=hall,store&lv=1,2,3 | village&v={"hall":3} &cam=거리,요,피치 &at=x,y,z &night=1
import * as THREE from 'three';
import { BLD_IDS, CLOTHS, INKS, MARKS_V, cleanVil, costOf } from '@shared/gvil.js';
import { markSvg, flagTexture } from '../src/gv/emblem.js';
const Q = new URLSearchParams(location.search), show = Q.get('show') || 'marks';
if (show === 'marks') {
  document.body.style.cssText = 'margin:0;padding:12px;background:#ddd;display:flex;flex-wrap:wrap;gap:8px';
  MARKS_V.forEach((n, i) => { const d = document.createElement('div'); d.innerHTML = markSvg([i, i % CLOTHS.length, (i % 3 === 2 ? 1 : 0)]); d.firstChild.style.cssText = 'width:120px;height:120px'; document.body.append(d); });
  for (const e of [[0, 0, 0], [5, 1, 1], [9, 2, 0], [8, 5, 3], [6, 6, 3], [3, 7, 0]]) { const c = flagTexture(e).image; c.style.cssText = 'height:260px'; document.body.append(c); const b = flagTexture(e, 'back').image; b.style.cssText = 'height:180px'; document.body.append(b); }
} else {
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(innerWidth, innerHeight); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; document.body.style.cssText = 'margin:0;padding:0'; document.body.append(r.domElement);
  const s = new THREE.Scene(), night = Q.get('night') === '1'; s.background = new THREE.Color(night ? '#1c2440' : '#cfe3f0'); s.add(new THREE.HemisphereLight('#eaf4ff', '#8a9a70', night ? 0.5 : 1.6)); const L = new THREE.DirectionalLight('#fff2d8', night ? 0.5 : 2.4); L.position.set(26, 50, 34); L.castShadow = true; L.shadow.mapSize.set(4096, 4096); const w = 44; Object.assign(L.shadow.camera, { left: -w, right: w, top: w, bottom: -w, far: 160 }); L.shadow.bias = -0.0006; L.shadow.normalBias = 0.04; s.add(L);
  const g = new THREE.Mesh(new THREE.PlaneGeometry(240, 240).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#a8c088' })); g.receiveShadow = true; s.add(g);
  const B = await import('../src/gv/build.js'), S = await import('../src/models/structures.js');
  if (show === 'bld') { const ids = (Q.get('ids') || 'hall').split(','), lvs = (Q.get('lv') || '1,2,3').split(','); ids.forEach((id, j) => lvs.forEach((lv, i) => { const o = S.createStructure('gv_' + id + ':' + lv); o.position.set((i - (lvs.length - 1) / 2) * (+Q.get('sp') || 15), 0, j * -14); s.add(o); })); }
  if (show === 'village') { const v = JSON.parse(Q.get('v') || '{}'), V = cleanVil({ lv: v }, '청룡문'); V.n = Q.get('n') || '청룡문'; if (Q.get('on')) { const [id, k] = Q.get('on').split(':'), need = costOf(id, Math.min(3, (v[id] || 0) + 1), 5); V.on = { id, need, got: Object.fromEntries(Object.entries(need).map(([a, b]) => [a, b * +k])), by: {} }; } const t = performance.now(), o = B.villageGroup(V); console.log('짓는 때', Math.round(performance.now() - t)); s.add(o); let n = 0; o.traverse((m) => { if (m.isMesh) n += (m.geometry.index?.count || m.geometry.attributes.position.count) / 3; }); console.warn('삼각형', n); const T = S.createStructure('bigtree'); s.add(T); }
  s.traverse((o) => { if (o.isMesh && o !== g) { o.castShadow = !o.userData.outline && !o.userData.lamp; o.receiveShadow = !o.userData.outline; if (o.userData.lamp) o.material.emissiveIntensity = night ? 1.2 : 0.25; } });
  const [d, y, p] = (Q.get('cam') || '30,20,16').split(',').map(Number), at = (Q.get('at') || '0,2,0').split(',').map(Number), c = new THREE.PerspectiveCamera(36, innerWidth / innerHeight, 0.1, 400), ya = (y * Math.PI) / 180, pi = (p * Math.PI) / 180;
  c.position.set(at[0] + Math.sin(ya) * Math.cos(pi) * d, at[1] + Math.sin(pi) * d, at[2] + Math.cos(ya) * Math.cos(pi) * d); c.lookAt(...at); (function f() { requestAnimationFrame(f); r.render(s, c); })();
}
void BLD_IDS; void INKS;

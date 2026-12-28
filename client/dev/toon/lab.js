// 시안을 나란히 그려 보는 화면. ?s=A,B&v=face,full&c=swordsman,mudang&w=420&h=520
import * as THREE from 'three';
import { createCharacter } from '../../src/models/character.js';
import { loadHead } from '../../src/models/realhead.js';
import { loadWear, loadWearTex } from '../../src/models/wear.js';
import { need, install } from './cast.js';
import { STYLES } from './styles.js';
const Q = new URLSearchParams(location.search), list = (k, d) => (Q.get(k) || d).split(','), W = +(Q.get('w') || 420), H = +(Q.get('h') || 520), g = document.getElementById('g');
await Promise.all([loadHead(), loadWear(), loadWearTex(), need()]); const FC = await (await fetch('./faces.json')).json();
const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setPixelRatio(devicePixelRatio); r.setSize(W, H, false); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
const VIEW = { face: { y: -0.025, span: 0.43, turn: 0.3 }, zoom: { y: -0.03, span: 0.2, turn: 0.2 }, front: { y: -0.035, span: 0.36, turn: 0 }, side: { y: -0.035, span: 0.4, turn: 1.45 }, bust: { y: -0.12, span: 0.68, turn: 0.3 }, back: { y: -0.12, span: 0.9, turn: 2.7 }, full: { full: 1, turn: 0.35 } };
const LOOK = JSON.parse(Q.get('look') || '{}'), DEF = { swordsman: '1.x.x.1..1..', mudang: '1.x.x.1..1..', archer: '1.x.x.1..1..' };
for (const id of list('s', Object.keys(STYLES).join())) {
  const S = install(id), row = document.createElement('div'); row.className = 'r'; g.append(row);
  for (const cls of list('c', 'swordsman,mudang')) for (const v of list('v', 'face,full')) {
    const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(18, W / H, 0.1, 40), sun = new THREE.DirectionalLight(0xfff3e0, 1.9); sc.add(new THREE.HemisphereLight(0xe8eeff, 0xb4a89e, 1.5)); sc.background = null;
    const m = createCharacter({ classId: cls, look: (LOOK[cls] || DEF[cls]) + (FC[cls + (cls === 'swordsman' ? 0 : 1)] || ''), solo: 1 }); m.gait = { ...m.gait, look: 0, idle: 0 }; sc.add(m.group); for (let i = 0; i < 50; i++) m.update(0.033); const V = VIEW[v]; m.group.rotation.y = V.turn; for (let i = 0; i < 8; i++) m.update(0.016); m.group.updateMatrixWorld(true);
    const c = m.toonHead.getWorldPosition(new THREE.Vector3()), k = m.toonHead.getWorldScale(new THREE.Vector3()).x / 1.13; let y, span; if (V.full) { const top = c.y + 0.17 * k; y = top * 0.49; span = top * 1.2; } else { y = c.y + V.y * k; span = V.span * k; }
    sun.position.set(c.x + 1.6, c.y + 2.6, 2.6); sun.target.position.set(0, c.y - 0.3, 0); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const b = V.full ? 1.3 : 0.6; Object.assign(sun.shadow.camera, { left: -b, right: b, top: b, bottom: -b, near: 0.1, far: 9 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.006; sc.add(sun, sun.target);
    if (V.full) { const f = new THREE.Mesh(new THREE.CircleGeometry(6, 40).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.28, color: 0x2a2450 })); f.receiveShadow = true; sc.add(f); }
    const X = V.full ? 0 : c.x; cam.position.set(X, y + (V.full ? 0.18 : 0.02), span / (2 * Math.tan(9 * Math.PI / 180))); cam.lookAt(X, y, 0); r.setClearColor(0, 0); r.render(sc, cam); r.render(sc, cam);
    const d = document.createElement('div'); d.className = 'c'; d.style.background = S.bg || 'linear-gradient(#8fb4dc,#d7e4ee 62%,#cfd3da 63%,#b8bcc8)'; const cv = document.createElement('canvas'); cv.width = r.domElement.width; cv.height = r.domElement.height; cv.style.width = W + 'px'; cv.style.height = H + 'px'; cv.getContext('2d').drawImage(r.domElement, 0, 0); d.append(cv); if (Q.get('t') !== '0') { const n = document.createElement('b'); n.textContent = id + '. ' + S.name; d.append(n); } row.append(d);
  }
}
window.__ready = 1;

// 얼굴 바탕 견주기: window.__sheet = { w, h, cols, cells: [{ t, fem, w: { 변형: 세기 }, turn, up, span, mode }] }
import * as THREE from 'three';
import { loadHead, headData, shapeHead, plainGeometry } from '../src/models/realhead.js';
const S = window.__sheet, G = document.getElementById('g'); G.style.gridTemplateColumns = `repeat(${S.cols}, max-content)`;
await loadHead('/head.bin');
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(S.w, S.h); r.setPixelRatio(window.devicePixelRatio); r.toneMapping = THREE.NoToneMapping;
const sc = new THREE.Scene(); sc.background = new THREE.Color('#7f8bb4'); const key = new THREE.DirectionalLight('#fff4e6', 2.4); key.position.set(0.5, 0.9, 1.4); sc.add(key, new THREE.HemisphereLight('#dfe6ff', '#b89a90', 1.5)); const rl = new THREE.DirectionalLight('#cfe0ff', 1.1); rl.position.set(-1.6, 0.6, -0.8); sc.add(rl);
const cam = new THREE.PerspectiveCamera(20, S.w / S.h, 0.1, 100), skin = new THREE.MeshStandardMaterial({ color: '#e9bea2', roughness: 0.62 }), dark = new THREE.MeshStandardMaterial({ color: '#5a2a2a', side: THREE.DoubleSide }), tooth = new THREE.MeshStandardMaterial({ color: '#f4efe6' }), white = new THREE.MeshStandardMaterial({ color: '#f3efec', roughness: 0.25 }), iris = new THREE.MeshStandardMaterial({ color: '#3a2417', roughness: 0.2 });
const ringMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, flatShading: false }), D = headData();
// 고리: 눈·입 가장자리에서 몇 줄째인지 색으로 본다
function rings(geo, keys) {
  const dist = new Int16Array(D.n).fill(-1), q = D.idx, rep = D.weld; let fr = new Set(keys.flatMap((k) => D.loops[k])); fr.forEach((v) => { dist[v] = 0; });
  for (let d = 1; d < 14; d++) { const nx = new Set(); for (let i = 0; i < D.quads[0] * 4; i += 4) { const f = [q[i], q[i + 1], q[i + 2], q[i + 3]]; if (f.some((v) => dist[rep[v]] === d - 1 || dist[v] === d - 1)) for (const v of f) if (dist[v] < 0) nx.add(v); } nx.forEach((v) => { dist[v] = d; }); }
  const C = ['#ff2020', '#ffa020', '#ffff30', '#40d040', '#30d0e0', '#4060ff', '#b040ff', '#ff60c0', '#ffffff', '#808080', '#603010', '#103060', '#204020', '#000000'].map((s) => new THREE.Color(s)), col = new Float32Array(D.n * 3).fill(0.75); for (let i = 0; i < D.n; i++) if (dist[i] >= 0) C[dist[i]].toArray(col, i * 3); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
}
for (const c of S.cells) {
  const g = new THREE.Group(), { P, eye } = shapeHead(c.fem ?? 1, c.w || {}), m = new THREE.Mesh(plainGeometry(P), [c.ring ? ringMat : skin, dark, tooth]); if (c.ring) rings(m.geometry, c.ring); g.add(m);
  for (const o of [0, 4]) { const e = new THREE.Mesh(new THREE.SphereGeometry(eye[o + 3], 32, 24), white), i = new THREE.Mesh(new THREE.SphereGeometry(eye[o + 3] * 1.012, 32, 12, 0, 6.3, 0, 0.5), iris); i.rotation.x = Math.PI / 2; e.add(i); e.position.set(eye[o], eye[o + 1], eye[o + 2]); g.add(e); }
  g.rotation.y = c.turn || 0; sc.add(g); const sp = c.span || 2.5, d = sp / 2 / Math.tan((10 * Math.PI) / 180), y = c.y ?? -0.02; const x = c.x || 0; cam.position.set(x, y + d * Math.sin(c.up || 0), d * Math.cos(c.up || 0)); cam.lookAt(x, y, 0); r.render(sc, cam);
  const f = document.createElement('figure'), q = document.createElement('canvas'); q.width = r.domElement.width; q.height = r.domElement.height; q.style.width = S.w + 'px'; q.getContext('2d').drawImage(r.domElement, 0, 0); const t = document.createElement('figcaption'); t.textContent = c.t || ''; f.append(q, t); G.append(f); sc.remove(g);
}
window.__ready = 1;

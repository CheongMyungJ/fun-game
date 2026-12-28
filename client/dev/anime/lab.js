// 사람을 여러 쪽에서 그려 보는 화면. ?j=[{…}]&col=4&w=300&h=360
//   한 칸: { c 직업, n 마을 사람, l 겉모습 글, lk 얼굴까지 든 온 겉모습 글, f 첫 얼굴에 덮어쓸 생김새, v 보는 쪽, x 표정, s 빛, a 동작, d 낮은 품질, t 이름표 }
import * as THREE from 'three';
import { createCharacter } from '../../src/models/character.js';
import { loadToon } from '../../src/models/toondata.js';
import { loadWear, loadWearTex } from '../../src/models/wear.js';
import { shading } from '../../src/models/util.js';
import { encodeFace, firstFace, FACE_TYPES, PRESETS, randomFace, usePreset, useType } from '@shared/face.js';
const Q = new URLSearchParams(location.search), W = +(Q.get('w') || 300), H = +(Q.get('h') || 360), g = document.getElementById('g'), J = JSON.parse(Q.get('j') || '[{"c":"swordsman"}]'); g.style.gridTemplateColumns = `repeat(${Q.get('col') || 4},max-content)`;
await Promise.all([loadToon(), loadWear(), loadWearTex()]);
const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setPixelRatio(devicePixelRatio); r.setSize(W, H, false); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
const VIEW = { face: { y: -0.025, span: 0.43, turn: 0.3 }, zoom: { y: -0.03, span: 0.22, turn: 0.2 }, front: { y: -0.02, span: 0.42, turn: 0 }, side: { y: -0.02, span: 0.46, turn: 1.45 }, q: { y: 0, span: 0.5, turn: 0.75 }, back: { y: -0.08, span: 0.7, turn: 2.7 }, rear: { y: -0.08, span: 0.7, turn: Math.PI }, bust: { y: -0.12, span: 0.68, turn: 0.3 }, full: { full: 1, turn: 0.35 }, fullb: { full: 1, turn: 2.8 } };
const rnd = (n) => () => ((n = (n * 16807) % 2147483647) / 2147483647);
for (const o of J) {
  const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(18, W / H, 0.1, 40), V = VIEW[o.v || 'face'], cid = o.c || 'swordsman'; let f = { ...firstFace(cid), ...(o.f || {}) }; if (o.preset !== undefined) f = { ...usePreset(f, o.preset), ...(o.f || {}) }; if (o.type !== undefined) f = { ...useType(f, o.type), ...(o.f || {}) }; if (o.rand) f = { ...randomFace(f, rnd(o.rand * 7919 + 13)), ...(o.f || {}) };
  shading.lite = !!o.d; globalThis.__raw = o.raw; globalThis.__rawc = o.rawc; const m = o.n ? createCharacter({ npcLook: o.n, seed: o.k || 0 }) : createCharacter({ classId: cid, look: o.lk || (o.l || '1.x.x.1..1..') + encodeFace(f), solo: 1, two: o.two ? 1 : 0 }); m.gait = { ...m.gait, look: 0, idle: 0 }; if (m.real) m.real.fixed = 1; sc.add(m.group); if (o.x) m.setExpr?.(o.x); if (o.a) m.play?.(o.a); for (let i = 0; i < (o.a ? o.at || 12 : 50); i++) m.update(0.033);
  m.group.rotation.y = o.turn ?? V.turn; m._blink = 99; if (o.shut) m._shut = 1; for (let i = 0; i < 8; i++) { m.update(0.016); m._shut = o.shut ? 1 : m._shut; } m.group.updateMatrixWorld(true);
  const at = m.body.real?.at, b = m.bones[m.body.rig.index.head], c = at ? b.localToWorld(new THREE.Vector3(at.hc[0], at.hc[1] - 0.045, at.hc[2])) : b.localToWorld(new THREE.Vector3(0, 0.16, 0)), k = m.scale || 1; let y, span; if (V.full) { const top = c.y + 0.2 * k; y = top * 0.49; span = top * 1.2; } else { y = c.y + V.y * k; span = V.span * k * (o.z || 1); }
  const L = o.s === 'night' ? [0xa9c2ff, 1.05, 0x8ba2f2, 0x333e70, 1.12] : o.s === 'dusk' ? [0xffb084, 1.42, 0xdcc0de, 0x6e5a80, 1.2] : [0xfff3e0, 1.9, 0xe8eeff, 0xb4a89e, 1.5], sun = new THREE.DirectionalLight(L[0], L[1]); sc.add(new THREE.HemisphereLight(L[2], L[3], L[4])); if (o.s === 'night') sc.background = new THREE.Color(0x22305c);
  sun.position.set(c.x + (o.lx ?? 1.6), c.y + 2.6, o.lz ?? 2.6); sun.target.position.set(0, c.y - 0.3, 0); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const e = V.full ? 1.3 : 0.6; Object.assign(sun.shadow.camera, { left: -e, right: e, top: e, bottom: -e, near: 0.1, far: 9 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.006; sc.add(sun, sun.target);
  if (V.full) { const q = new THREE.Mesh(new THREE.CircleGeometry(6, 40).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.28, color: 0x2a2450 })); q.receiveShadow = true; sc.add(q); } m.mesh.receiveShadow = true;
  const X = V.full ? 0 : c.x, far = span / (2 * Math.tan((9 * Math.PI) / 180)); cam.position.set(X, y + (o.up ?? (V.full ? 0.18 : 0.02)), far); cam.lookAt(X, y, 0); r.setClearColor(0, 0); r.render(sc, cam); m.update(0.001); r.render(sc, cam);
  if (Q.get('info')) console.log('log', o.c || o.n, r.info.render.triangles, r.info.render.calls);
  const d = document.createElement('div'); d.className = 'c'; const cv = document.createElement('canvas'); cv.width = r.domElement.width; cv.height = r.domElement.height; cv.style.width = W + 'px'; cv.style.height = H + 'px'; cv.getContext('2d').drawImage(r.domElement, 0, 0); d.append(cv); const t = o.t ?? (o.n || (o.type !== undefined ? FACE_TYPES[o.type].name : o.preset !== undefined ? PRESETS[o.preset].name : '')); if (t) { const n = document.createElement('b'); n.textContent = t; d.append(n); } g.append(d); sc.traverse((q) => q.isLight && q.dispose?.());
}
window.__ready = 1;

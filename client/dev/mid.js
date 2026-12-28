// 새 그림 결의 얼굴 보기: window.__sheet = { cols, w, h, cells: [{ t, fem, w, look, turn, up, span, y, x }] }
import * as THREE from 'three';
import { headData, loadHead, shapeHead } from '../src/models/realhead.js';
import { faceGeometry, fineFrame, growSkin, grow, faceFrame, shadeColors, fillFace, seal } from '../src/models/realface.js';
import { realTexture } from '../src/models/realskin.js';
import { skinMat } from './mid/skin.js';
const S = window.__sheet, G = document.getElementById('g'); G.style.gridTemplateColumns = `repeat(${S.cols}, max-content)`; await loadHead();
const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); R.setPixelRatio(S.dpr || 2); R.setSize(S.w, S.h, false); R.toneMapping = THREE.NeutralToneMapping;
const st = new THREE.Scene(); st.background = new THREE.Color('#7f8fa8'); const C = new THREE.PerspectiveCamera(16, S.w / S.h, 0.1, 60); const sun = new THREE.DirectionalLight('#fff0dc', 3.1); sun.position.set(-1.1, 1.3, 1.9); st.add(sun, new THREE.HemisphereLight('#cfdcf4', '#b89a8c', 1.7));
const WR = await (await fetch('./mid/wrap.json', { cache: 'no-store' })).json(), HD = headData(), B0 = { m: HD.base.m.slice(), f: HD.base.f.slice() }, E0 = { m: [...HD.eye.m], f: [...HD.eye.f] };
// t: 만화풍 얼굴 쪽으로 얼마나(0 지금 머리 → 1 만화풍). 코와 입은 따로 덜 당긴다
HD.ref = B0; for (const q of ['m', 'f']) HD.base[q] = Float32Array.from(WR[q]);
function wrapTo(q, t, o = {}) { const A = B0[q], W = WR[q], P = HD.base[q], e = HD.eye[q]; for (let i = 0; i < A.length; i++) P[i] = A[i] + (W[i] - A[i]) * t; for (let i = 0; i < 8; i++) e[i] = E0[q][i] + (WR['e' + q][i] - E0[q][i]) * t; }
export function fineGeo(P, eye, o) { const F = fineFrame(), F0 = faceFrame(), g = new THREE.BufferGeometry(), pos = new Float32Array(F.N * 3), nor = new Float32Array(F.N * 3); fillFace(P, eye, o, pos, nor); growSkin(pos, nor); const col = grow(new Float32Array(F.N * 3), shadeColors(o.fem, o.deep), 3); for (const [k, a, n] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3]]) g.setAttribute(k, new THREE.BufferAttribute(a, n)); g.setAttribute('uv', F.uvA); g.setAttribute('aFace', F.faceA); g.setIndex(F.levels[0]); return g; }
for (const c of S.cells) {
  const f = document.createElement('figure'), q = document.createElement('canvas'), t = document.createElement('figcaption'), T = realTexture(S.res || 2048); T.paint({ fem: c.fem ?? 1, ...c.look }); if (T.tex.colorSpace !== THREE.SRGBColorSpace) console.log('cs', T.tex.colorSpace);
  if (c.uv) { q.width = q.height = S.res || 2048; q.style.width = S.h + 'px'; q.getContext('2d').drawImage(T.cv, 0, 0); } else {
    wrapTo((c.fem ?? 1) ? 'f' : 'm', c.k || 0); const { P, eye } = shapeHead(c.fem ?? 1, c.w || {}), m = new THREE.Mesh(fineGeo(P, eye, { fem: c.fem ?? 1, ...c.look }), skinMat(T.tex, c.m)); m.rotation.y = c.turn || 0; st.add(m); const D = c.dist || 7.6; C.position.set(0, 0.15 + (c.up || 0), D); C.lookAt(c.x || 0, c.y ?? 0.05, 0); C.fov = c.fov || 18; C.updateProjectionMatrix(); R.render(st, C); q.width = R.domElement.width; q.height = R.domElement.height; q.style.width = S.w + 'px'; q.getContext('2d').drawImage(R.domElement, 0, 0); st.remove(m); }
  t.textContent = c.t || ''; f.append(q, t); G.append(f);
}

window.__ready = 1;

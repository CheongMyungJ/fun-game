// 하늘 마루의 두 빛: 해(1)와 달(2). 색과 작은 표(해는 햇살 두른 동그라미, 달은 초승달)
import * as THREE from 'three';

export const HUE = [null,
  { main: '#ff9330', core: '#fff3c4', edge: '#ffd070', deep: '#c8480c' },
  { main: '#4f95ff', core: '#eef7ff', edge: '#a8d2ff', deep: '#1c3f9c' }];

const TAU = Math.PI * 2, GEO = [];
function geo(h) {
  if (GEO[h]) return GEO[h];
  const P = [], C = [], a = new THREE.Color(HUE[h].core), b = new THREE.Color(HUE[h].main), put = (x, y, c) => { P.push(x, y, 0); C.push(c.r, c.g, c.b); }, N = 40;
  if (h === 1) {
    for (let i = 0; i < N; i++) { const p = (i / N) * TAU, q = ((i + 1) / N) * TAU; put(0, 0, a); put(Math.cos(p) * 0.6, Math.sin(p) * 0.6, i % 2 ? a : b); put(Math.cos(q) * 0.6, Math.sin(q) * 0.6, i % 2 ? b : a); }
    for (let i = 0; i < 10; i++) { const t = (i / 10) * TAU, w = 0.13; put(Math.cos(t - w) * 0.7, Math.sin(t - w) * 0.7, a); put(Math.cos(t + w) * 0.7, Math.sin(t + w) * 0.7, a); put(Math.cos(t) * (i % 2 ? 0.96 : 1.12), Math.sin(t) * (i % 2 ? 0.96 : 1.12), b); }
  } else {      // 초승달: 바깥 테와 안쪽으로 비켜 앉은 둥근 그늘 사이
    const at = (t) => { const x = Math.cos(t), y = Math.sin(t), k = Math.pow(0.5 - 0.5 * Math.cos(t - 0.6), 0.9); return [[x * 0.92, y * 0.92], [x * (0.92 - 0.74 * k), y * (0.92 - 0.74 * k)]]; };
    for (let i = 0; i < N; i++) { const [p, r] = at((i / N) * TAU), [q, s] = at(((i + 1) / N) * TAU); put(...p, b); put(...q, b); put(...r, a); put(...q, b); put(...s, a); put(...r, a); }
    for (const [x, y, r] of [[0.52, 0.42, 0.17], [0.3, -0.02, 0.09], [0.66, -0.12, 0.1]]) for (let i = 0; i < 4; i++) { const p = (i / 4) * TAU, q = p + TAU / 8, z = p - TAU / 8; put(x + Math.cos(p) * r, y + Math.sin(p) * r, a); put(x + Math.cos(q) * r * 0.3, y + Math.sin(q) * r * 0.3, a); put(x + Math.cos(z) * r * 0.3, y + Math.sin(z) * r * 0.3, a); put(x, y, a); put(x + Math.cos(z) * r * 0.3, y + Math.sin(z) * r * 0.3, a); put(x + Math.cos(q) * r * 0.3, y + Math.sin(q) * r * 0.3, a); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return (GEO[h] = g);
}
let MAT = null, PLANE = null; const HAZE = [];
const haze = (h) => HAZE[h] ||= new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color(HUE[h].main) } }, vertexShader: 'varying vec2 v; void main(){ v = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform vec3 c; varying vec2 v; void main(){ float d = max(0.0, 1.0 - length(v)); gl_FragColor = vec4(c * d * d * 0.75, 1.0); }' });
// 허공에 뜨는 빛의 표. face(camera) 로 늘 보는 쪽을 향한다
export function token(h, size = 1) {
  MAT ||= new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false }); PLANE ||= new THREE.PlaneGeometry(5, 5);
  const g = new THREE.Group(), m = new THREE.Mesh(geo(h), MAT), z = new THREE.Mesh(PLANE, haze(h)); z.position.z = -0.05; z.renderOrder = 6; m.renderOrder = 7; g.add(z, m); g.scale.setScalar(size); g.hue = h; g.m = m;
  g.face = (cam, t = 0) => { g.quaternion.copy(cam.quaternion); m.rotation.z = h === 1 ? t * 0.6 : Math.sin(t * 0.8) * 0.12; };
  return g;
}

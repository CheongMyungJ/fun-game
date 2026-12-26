// 강화의 빛: +7 부터 무기에 빛이 서리고, 범의 깨움(+11~)부터는 불길처럼 타오른다. 무기 둘레를 부풀린 껍질에 흐르는 무늬를 입힌다
import * as THREE from 'three';
import { wind } from './util.js';
import { WAKES } from '@shared/forging.js';

const COL = { 7: '#6ac8ff', 8: '#6affd8', 9: '#c49aff', 10: '#ffc04a' };
export const auraColor = (e) => (e > 10 ? WAKES[Math.min(e, 15) - 11].c : COL[e] || null);
const cache = new Map();
const VS = `uniform float uFat, uT, uFlow; varying vec3 vP; varying float vF; varying float vU;
float h31(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
void main(){ vP = position; vec3 n = normalize(normal); float w = sin(position.z * 21.0 - uT * 5.0 + position.x * 40.0) * 0.5 + sin(position.y * 33.0 + uT * 7.3 + position.z * 9.0) * 0.5;
  float fat = uFat * mix(0.3, 1.0, smoothstep(0.12, 0.6, length(position)));
  vec3 p = position + n * fat * (1.0 + 0.55 * w * uFlow); vec4 wp = modelMatrix * vec4(p, 1.0); wp.y += fat * uFlow * (0.6 + 0.6 * w); vec4 mv = viewMatrix * wp; vec3 N = normalize(normalMatrix * n); vF = 1.0 - abs(dot(N, normalize(-mv.xyz))); vU = w; gl_Position = projectionMatrix * mv; }`;
const FS = `uniform vec3 uC; uniform float uA, uT, uFlow, uSoft; varying vec3 vP; varying float vF; varying float vU;
void main(){ float b = sin(vP.z * 26.0 - uT * 6.2 + sin(vP.y * 31.0 + uT * 2.0) * 2.0) * 0.5 + 0.5; float run = pow(max(0.0, 1.0 - abs(fract(vP.z * 0.7 - uT * 0.55) - 0.5) * 3.2), 3.0);
  float a = clamp(uA * (mix(mix(0.42, 0.95, vF), pow(1.0 - vF, 1.35) * 1.25, uSoft) * mix(0.75, 0.35 + 0.9 * b, uFlow) + run * 0.8 * (1.0 - uSoft * vF)), 0.0, 1.0); gl_FragColor = vec4(mix(uC, vec3(1.0), run * 0.4) * a * 1.15, a * 0.5); }`;
function mats(e) {
  let m = cache.get(e); if (m) return m; const c = new THREE.Color(auraColor(e)), hs = {}, wake = e > 10 ? e - 10 : 0;
  c.getHSL(hs); c.setHSL(hs.h, 1, Math.min(hs.l, 0.56));      // 한낮에도 빛깔이 살도록 짙게
  const mk = (fat, a, flow, side) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { uC: { value: c }, uA: { value: a }, uFat: { value: fat }, uFlow: { value: flow }, uSoft: { value: side === THREE.BackSide ? 1 : 0 }, uT: wind.uTime }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side });
  m = wake ? [mk(0.01, 0.3 + wake * 0.03, 0.3, THREE.FrontSide), mk(0.04 + wake * 0.007, 0.62 + wake * 0.05, 1, THREE.BackSide)] : [mk(0.009, 0.3 + (e - 7) * 0.07, 0.2, THREE.FrontSide), mk(0.026 + (e - 7) * 0.003, 0.5 + (e - 7) * 0.09, 0.4, THREE.BackSide)];
  cache.set(e, m); return m;
}
// mesh(무기)에 빛 껍질을 씌운다. e 가 7 보다 낮으면 벗긴다
export function setAura(mesh, e) {
  for (const c of [...mesh.children]) if (c.userData.aura) c.removeFromParent();
  if (!auraColor(e)) return; for (const m of mats(e)) { const s = new THREE.Mesh(mesh.geometry, m); s.userData.aura = true; s.renderOrder = 3; s.raycast = () => {}; mesh.add(s); }
}

// 용왕과 그가 모는 물결. 곧게 빚은 용 한 마리를 꼭짓점 셈으로 길을 따라 굽힌다(길은 매 장면 path(거리) 로 준다)
import * as THREE from 'three';
import { Builder, shade } from '../models/util.js';

const N = 20, LEN = 10.5, TAU = Math.PI * 2, V = () => new THREE.Vector3();
const DEEP = '#1f7fd0', LITE = '#7fe0ff', PALE = '#f0ffff', FIN = '#38f0e0', GOLD = '#ffe08a';

let geo = null;
// 머리는 앞(+z), 몸은 뒤(-z)로 곧게 뻗는다
function shape() {
  if (geo) return geo;
  const B = new Builder(), R = (z) => { const s = -z / LEN; return 0.4 * (s < 0.1 ? 0.72 + s * 2.8 : Math.pow(1 - (s - 0.1) / 0.9, 0.62)) + 0.012; };
  const body = []; for (let i = 0; i <= 58; i++) { const z = -LEN * (i / 58); body.push({ p: [0, 0, z], rx: R(z) * 0.92, rz: R(z), col: DEEP }); }
  B.sweep(body, { seg: 14, ref: [0, 1, 0], capEnd: 'round', colorFn: (a, i) => { const down = -Math.sin(a); return down > 0.55 ? (i % 2 ? PALE : shade(PALE, -0.06)) : down > 0.2 ? LITE : shade(DEEP, 0.05 * Math.sin(i * 2.4 + a * 3)); } });
  // 등지느러미: 뒤로 누운 불꽃 모양
  for (let i = 0; i < 26; i++) { const z = -0.5 - i * 0.375, r = R(z), h = 0.42 * (1 - i / 34) * (i % 2 ? 0.8 : 1); B.sweep([[0, 0.12], [0.45, 0.085], [1, 0.004]].map(([t, w]) => ({ p: [0, r * 0.86 + h * t, z - t * t * 0.42], rx: w, rz: 0.02 * (1 - t) + 0.003, col: t > 0.7 ? '#e8fffb' : FIN })), { seg: 5, ref: [1, 0, 0] }); }
  // 머리: 긴 주둥이, 불거진 눈두덩, 사슴뿔, 갈기, 긴 수염
  B.sweep([[-0.35, 0.02, 0.34, 0.34], [0.0, 0.08, 0.4, 0.38], [0.3, 0.1, 0.36, 0.32], [0.58, 0.05, 0.25, 0.22], [0.9, 0.02, 0.215, 0.17], [1.14, 0.03, 0.2, 0.15], [1.26, 0.03, 0.12, 0.09]].map(([z, y, rx, rz]) => ({ p: [0, y, z], rx, rz, col: DEEP })), { seg: 14, ref: [0, 1, 0], capStart: 'round', capEnd: 'round', colorFn: (a) => (Math.sin(a) < -0.5 ? PALE : DEEP) });
  B.sweep([[0.12, -0.26, 0.2, 0.09], [0.5, -0.3, 0.19, 0.075], [0.86, -0.27, 0.15, 0.06], [1.06, -0.22, 0.1, 0.045]].map(([z, y, rx, rz]) => ({ p: [0, y, z], rx, rz, col: LITE })), { seg: 10, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' });
  for (const s of [1, -1]) {
    B.orb(0.085, '#fff6b0', { pos: [s * 0.25, 0.25, 0.42] }, 10, 8); B.orb(0.044, '#12203a', { pos: [s * 0.3, 0.27, 0.475] }, 8, 6);
    B.tube([s * 0.15, 0.36, 0.56], [s * 0.34, 0.34, 0.2], 0.07, 0.03, 6, FIN);
    B.orb(0.075, LITE, { pos: [s * 0.12, 0.15, 1.17], scale: [1, 0.8, 1.1] }, 8, 6);
    // 뿔
    const horn = [[0.16, 0.36, 0.1], [0.27, 0.68, -0.22], [0.31, 0.92, -0.66], [0.24, 1.16, -1.02]]; for (let i = 0; i < 3; i++) B.tube([s * horn[i][0], horn[i][1], horn[i][2]], [s * horn[i + 1][0], horn[i + 1][1], horn[i + 1][2]], 0.06 - i * 0.016, 0.044 - i * 0.016, 6, i ? '#fff6cc' : GOLD);
    B.tube([s * 0.27, 0.68, -0.22], [s * 0.47, 0.96, -0.12], 0.036, 0.008, 5, '#fff6cc'); B.tube([s * 0.31, 0.92, -0.66], [s * 0.5, 1.16, -0.62], 0.028, 0.006, 5, '#fff6cc');
    // 수염
    let q = [s * 0.18, 0.06, 1.12]; for (const n of [[0.62, 0.2, 1.0], [0.95, 0.04, 0.4], [1.05, 0.26, -0.5], [1.32, 0.08, -1.3], [1.24, 0.3, -2.1]]) { const e = [s * n[0], n[1], n[2]]; B.tube(q, e, 0.028, 0.02, 5, '#dffcff'); q = e; }
    // 갈기
    for (let i = 0; i < 7; i++) { const a = -0.5 + i * 0.42, l = 0.8 + (i % 3) * 0.26; B.sweep([[0, 0.09], [0.5, 0.075], [1, 0.004]].map(([t, w]) => ({ p: [s * Math.cos(a) * (0.32 + t * 0.34), 0.06 + Math.sin(a) * (0.32 + t * 0.2), -0.12 - t * l], rx: w, rz: w * 0.4, col: t > 0.6 ? '#eafffb' : i % 2 ? FIN : '#8ff4ff' })), { seg: 5, ref: [1, 0, 0] }); }
    // 다리와 발톱
    for (const z0 of [-2.3, -5.6]) {
      const r = R(z0), k = z0 < -4 ? 0.82 : 1; B.tube([s * r * 0.6, -r * 0.4, z0], [s * (r + 0.42 * k), -r - 0.12 * k, z0 - 0.42 * k], 0.15 * k, 0.09 * k, 7, DEEP); B.tube([s * (r + 0.42 * k), -r - 0.12 * k, z0 - 0.42 * k], [s * (r + 0.5 * k), -r - 0.4 * k, z0 + 0.1 * k], 0.09 * k, 0.06 * k, 7, LITE);
      for (const c of [-1, 0, 1]) B.tube([s * (r + 0.5 * k) + c * 0.05 * k, -r - 0.4 * k, z0 + 0.1 * k], [s * (r + 0.5 * k) + c * 0.14 * k, -r - 0.52 * k, z0 + 0.38 * k], 0.04 * k, 0.005, 5, '#fff6cc');
    }
  }
  // 꼬리 끝의 지느러미
  for (const [a, l] of [[0, 1.1], [0.5, 0.8], [-0.5, 0.8], [1, 0.5], [-1, 0.5]]) B.sweep([[0, 0.03], [0.4, 0.13], [1, 0.004]].map(([t, w]) => ({ p: [0, Math.sin(a) * l * t, -LEN - Math.cos(a) * l * t + 0.1], rx: w, rz: 0.012, col: t > 0.6 ? '#eafffb' : FIN })), { seg: 5, ref: [1, 0, 0] });
  geo = B.build(); geo.boundingSphere = new THREE.Sphere(V(), 60);
  return geo;
}

const VERT = `#include <common>
  uniform vec3 uC[${N}], uF[${N}]; uniform float uStep, uK, uT; varying vec3 vN, vV, vC, vP; varying float vS;
  void main() {
    float s = max(0.0, -position.z) * uK, f = clamp(s / uStep, 0.0, ${(N - 1).toFixed(1)} - 0.001); int i = int(floor(f)); float u = f - float(i);
    vec3 a = uC[max(0, i - 1)], b = uC[i], c = uC[min(${N - 1}, i + 1)], d = uC[min(${N - 1}, i + 2)];
    vec3 m0 = (c - a) * 0.5, m1 = (d - b) * 0.5; float u2 = u * u, u3 = u2 * u;
    vec3 o = b * (2.0 * u3 - 3.0 * u2 + 1.0) + m0 * (u3 - 2.0 * u2 + u) + c * (3.0 * u2 - 2.0 * u3) + m1 * (u3 - u2);
    vec3 T = -normalize(b * (6.0 * u2 - 6.0 * u) + m0 * (3.0 * u2 - 4.0 * u + 1.0) + c * (6.0 * u - 6.0 * u2) + m1 * (3.0 * u2 - 2.0 * u));
    vec3 U = mix(uF[i], uF[min(${N - 1}, i + 1)], u); U = normalize(U - T * dot(U, T)); vec3 R = cross(U, T);
    vec3 p = o + (R * position.x + U * position.y + T * max(0.0, position.z)) * uK;
    vec4 mv = viewMatrix * vec4(p, 1.0); vN = normalize(mat3(viewMatrix) * (R * normal.x + U * normal.y + T * normal.z)); vV = normalize(-mv.xyz); vC = color; vP = position; vS = s;
    gl_Position = projectionMatrix * mv;
  }`;
const FRAG = `uniform float uA, uT, uIn, uOut; varying vec3 vN, vV, vC, vP; varying float vS;
  void main() {
    float f = 1.0 - abs(dot(normalize(vN), normalize(vV))), rim = pow(f, 1.7);
    // 비늘: 엇갈린 반달
    vec2 q = vec2(atan(vP.x, vP.y) * 3.2, vP.z * 5.4); q.x += mod(floor(q.y), 2.0) * 0.5; vec2 g = fract(q) - vec2(0.5, 0.0); float sc = smoothstep(0.5, 0.42, length(g * vec2(1.0, 0.9))) - smoothstep(0.4, 0.3, length(g * vec2(1.0, 0.9)));
    float on = step(vP.z, -0.05) * step(vC.r, 0.4), run = 0.5 + 0.5 * sin(vP.z * 2.2 + uT * 9.0);
    vec3 c = vC * (0.62 + 0.4 * max(0.0, normalize(vN).y)) + vec3(0.5, 0.95, 1.0) * (sc * on * 0.5 + rim * 0.85 + run * 0.09 * on);
    float a = min(1.0, 0.8 + rim * 0.4) * uA * smoothstep(0.0, 0.9, uIn - vS) * smoothstep(0.0, 1.2, vS - uOut + 1.2);
    if (a < 0.02) discard; gl_FragColor = vec4(c, a);
    #include <colorspace_fragment>
  }`;
export function makeDragon() {
  const pts = () => Array.from({ length: N }, V);
  const m = new THREE.Mesh(shape(), new THREE.ShaderMaterial({ transparent: true, vertexColors: true, vertexShader: VERT, fragmentShader: FRAG, uniforms: { uC: { value: pts() }, uF: { value: pts() }, uStep: { value: LEN / (N - 1) }, uK: { value: 1 }, uT: { value: 0 }, uA: { value: 1 }, uIn: { value: 0 }, uOut: { value: 0 } } }));
  m.frustumCulled = false; m.renderOrder = 4; m.userData.keepGeo = true;
  return m;
}
const _t = V(), _p = V();
// 용을 길 위에 놓는다. head: 머리가 나아간 거리, path(거리, out): 길, end: 길의 끝(여기를 지난 몸은 사라진다), k: 크기
export function layDragon(m, path, head, { k = 1, a = 1, t = 0, end = 1e3 } = {}) {
  const u = m.material.uniforms, C = u.uC.value, F = u.uF.value, step = (LEN * k * 1.02) / (N - 1);
  for (let i = 0; i < N; i++) path(head - i * step, C[i]);
  // 등이 하늘을 보되, 곧추설 때는 앞 토막의 등을 이어받아 뒤집히지 않는다
  for (let i = 0; i < N; i++) {
    _t.subVectors(C[Math.max(0, i - 1)], C[Math.min(N - 1, i + 1)]).normalize(); _p.set(0, 1, 0); if (i) _p.multiplyScalar(Math.max(0, 0.75 - Math.abs(_t.y))).addScaledVector(F[i - 1], 0.6);
    F[i].copy(_p.addScaledVector(_t, -_p.dot(_t))); if (F[i].lengthSq() < 1e-4) F[i].set(1, 0, 0); F[i].normalize();
  }
  u.uStep.value = step; u.uK.value = k; u.uA.value = a; u.uT.value = t; u.uIn.value = head; u.uOut.value = Math.max(0, head - end);
}

// ------------------------------------------------------------------ 물결: 앞으로 말리는 마루와 뒤로 끌리는 물살
let waveGeo = null;
function waveShape() {
  if (waveGeo) return waveGeo;
  // [앞뒤, 높이] 앞발치 → 말린 안쪽 → 마루 → 등 → 물살
  const P = [[0.1, 0], [-0.16, 0.34], [-0.2, 0.72], [0.06, 1.06], [0.42, 1.22], [0.62, 1.14], [0.56, 1.34], [0.18, 1.52], [-0.4, 1.36], [-1.0, 0.9], [-1.8, 0.5], [-2.9, 0.22], [-4.6, 0.04]], X = 22, pos = [], uv = [], idx = [];
  P.forEach(([z, y], j) => { for (let i = 0; i <= X; i++) { pos.push((i / X) * 2 - 1, y, z); uv.push(i / X, j / (P.length - 1)); } });
  for (let j = 0; j < P.length - 1; j++) for (let i = 0; i < X; i++) { const a = j * (X + 1) + i, b = a + X + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  waveGeo = new THREE.BufferGeometry(); waveGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); waveGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); waveGeo.setIndex(idx);
  return waveGeo;
}
export function makeWave() {
  const m = new THREE.Mesh(waveShape(), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uA: { value: 1 }, uH: { value: 1 }, uW: { value: 2.7 } },
    vertexShader: `uniform float uT, uH, uW; varying vec2 vUv; varying float vY;
      void main() { vUv = uv; float x = position.x, e = 1.0 - pow(abs(x), 3.5) * 0.82, n = sin(x * 7.0 + uT * 5.0) * 0.1 + sin(x * 17.0 - uT * 8.0) * 0.05; vec3 p = vec3(x * uW, position.y * uH * e * (1.0 + n), position.z * (0.7 + 0.3 * uH) - x * x * 1.1 + n * 1.4 * step(0.2, position.y)); vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform float uT, uA; varying vec2 vUv; varying float vY;
      float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main() { float u = vUv.y, x = vUv.x; float st = n2(vec2(x * 34.0, u * 6.0 - uT * 7.0)), st2 = n2(vec2(x * 13.0 + 3.0, u * 9.0 - uT * 5.0));
        float crest = smoothstep(0.26, 0.4, u) * (1.0 - smoothstep(0.52, 0.72, u)), foam = smoothstep(0.62 - crest * 0.42, 0.82 - crest * 0.4, st * 0.6 + st2 * 0.5);
        vec3 c = mix(vec3(0.02, 0.26, 0.62), vec3(0.10, 0.62, 0.90), smoothstep(0.0, 1.3, vY)); c = mix(c, vec3(0.40, 0.92, 1.0), smoothstep(0.35, 0.6, st) * 0.45); c = mix(c, vec3(1.0), foam * 0.95);
        float a = mix(0.86, 0.5, smoothstep(0.5, 0.85, u)) * (1.0 - smoothstep(0.74, 1.0, u)) * smoothstep(0.0, 0.05, min(x, 1.0 - x)); a = max(a * 0.92, foam * a * 1.2) * uA;
        if (a < 0.01) discard; gl_FragColor = vec4(c, min(1.0, a));
        #include <colorspace_fragment>
      }`,
  }));
  m.frustumCulled = false; m.renderOrder = 3.5; m.userData.keepGeo = true;
  return m;
}

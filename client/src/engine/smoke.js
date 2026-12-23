// 굴뚝 연기: 마을 집집의 굴뚝에서 오르는 연기를 점 한 묶음으로 그린다(움직임은 모두 셰이더에서 셈한다)
import * as THREE from 'three';
import { hash2 } from '@shared/noise.js';

const PUFFS = 9;
export class Smoke {
  // spots: [[x, y, z]]
  constructor(scene, spots) {
    const n = spots.length * PUFFS, pos = new Float32Array(n * 3), seed = new Float32Array(n * 3);
    spots.forEach((p, i) => { for (let k = 0; k < PUFFS; k++) { const j = i * PUFFS + k; pos.set(p, j * 3); seed.set([(k + hash2(i, k, 5) * 0.6) / PUFFS, hash2(i, k, 6), hash2(i, 3, 7)], j * 3); } });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3));
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uTime: { value: 0 }, uScale: { value: 400 }, uFar: { value: 150 }, uCol: { value: new THREE.Color('#ffffff') }, uK: { value: 0.5 } },
      vertexShader: `
        attribute vec3 aSeed; uniform float uTime, uScale, uFar; varying float vA; varying vec2 vR;
        void main() {
          float t = fract(aSeed.x + uTime * (0.055 + aSeed.z * 0.02)), s = aSeed.y * 6.283;
          vec3 p = position;
          p.y += t * (5.2 + aSeed.z * 2.0);
          p.x += t * t * 2.6 + sin(uTime * 0.7 + s + t * 4.0) * 0.32 * t;
          p.z += t * t * 1.1 + cos(uTime * 0.6 + s * 1.3 + t * 3.0) * 0.3 * t;
          vec4 mv = viewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float d = -mv.z;
          gl_PointSize = min((0.42 + t * 1.75) * uScale / max(d, 0.5), 160.0);
          vA = smoothstep(0.0, 0.08, t) * pow(1.0 - t, 1.5) * (1.0 - smoothstep(uFar * 0.7, uFar, d)) * smoothstep(2.0, 6.0, d);
          vR = vec2(cos(s + t * 1.6), sin(s + t * 1.6));
          if (vA < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      // 동글동글한 뭉치 셋을 겹친 모양. 위쪽이 밝다
      fragmentShader: `
        uniform vec3 uCol; uniform float uK; varying float vA; varying vec2 vR;
        float puff(vec2 q, vec2 c, float r) { return smoothstep(r, r * 0.45, length(q - c)); }
        void main() {
          vec2 u = gl_PointCoord * 2.0 - 1.0, q = vec2(u.x * vR.x - u.y * vR.y, u.x * vR.y + u.y * vR.x);
          float a = max(puff(q, vec2(-0.26, 0.1), 0.62), max(puff(q, vec2(0.3, 0.2), 0.54), puff(q, vec2(0.04, -0.3), 0.6)));
          if (a < 0.02) discard;
          gl_FragColor = vec4(uCol * mix(1.05, 0.86, smoothstep(-0.5, 0.6, u.y)), a * vA * uK);
          #include <colorspace_fragment>
        }`,
    });
    this.points = new THREE.Points(g, this.mat);
    Object.assign(this.points, { frustumCulled: false, renderOrder: 3, name: 'smoke' });
    scene.add(this.points);
  }
  // day 0..1: 아침과 저녁밥 때에 짙다. night 0..1
  update(dt, camera, day, night, fog, viewH, viewDist) {
    const u = this.mat.uniforms, meal = Math.max(0, 1 - Math.abs(day - 0.3) / 0.09, 1 - Math.abs(day - 0.75) / 0.1);
    u.uTime.value += dt; u.uFar.value = viewDist;
    u.uScale.value = viewH / (2 * Math.tan((camera.fov * Math.PI) / 360));
    u.uCol.value.set('#ffffff').lerp(fog, 0.22).multiplyScalar(1 - night * 0.45);
    u.uK.value = 0.5 + 0.28 * meal;
  }
}

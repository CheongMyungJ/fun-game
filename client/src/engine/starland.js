// 미리내에만 있는 움직이는 그림: 소용돌이치는 밤의 구멍, 구덩이에서 피어오르는 별빛, 때때로 땅에 내려꽂히는 별똥.
import * as THREE from 'three';
import { NIGHT, CRATERS, inCamp } from '@shared/world.js';
import { noiseTexture } from './noisetex.js';
import { groundAt } from './terrain.js';

const near = (me, x, z, r) => Math.hypot(me.x - x, me.z - z) < r;

export class StarLand {
  constructor(world, fx) {
    this.world = world; this.fx = fx; this.t = 0; this.tick = 0; this.next = 6; this.fall = null; this.calm = 0;
    // 밤의 구멍: 땅의 생김새를 따라 덮은 검은 소용돌이. 가장자리는 너울거리고 속에서 보랏빛이 돈다
    const R = NIGHT.hole + 2, nr = 14, na = 56, pos = [], idx = [];
    for (let j = 0; j <= nr; j++) for (let i = 0; i <= na; i++) { const a = (i / na) * Math.PI * 2, r = (j / nr) * R, x = Math.cos(a) * r, z = Math.sin(a) * r; pos.push(x, groundAt(NIGHT.x + x, NIGHT.z + z) + 0.1, z); }
    for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) { const a = j * (na + 1) + i, b = a + na + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: { value: 0 }, uNoise: { value: noiseTexture() }, uR: { value: R }, uCalm: { value: 0 } },
      vertexShader: `varying vec2 vQ; uniform float uR;
        #include <fog_pars_vertex>
        void main() { vQ = position.xz / uR; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `uniform float uTime; uniform float uCalm; uniform sampler2D uNoise; varying vec2 vQ;
        #include <fog_pars_fragment>
        void main() {
          float r = length(vQ), t = uTime * mix(1.0, 0.25, uCalm); if (r > 0.999) discard;
          float an = 2.6 * (1.0 - r) + t * 0.12, c = cos(an), s = sin(an); vec2 q = mat2(c, -s, s, c) * vQ;
          float n = texture2D(uNoise, q * 0.42 + 0.31).r * 0.6 + texture2D(uNoise, q * 1.1 - t * 0.012).g * 0.4;
          float edge = 0.8 + (n - 0.5) * 0.5, a = 1.0 - smoothstep(edge - 0.12, edge + 0.08, r);
          float arm = smoothstep(0.52, 0.72, texture2D(uNoise, q * vec2(0.7, 0.24) + 0.7).g) * smoothstep(0.08, 0.5, r);
          vec3 col = mix(vec3(0.004, 0.002, 0.012), vec3(0.2, 0.06, 0.5), arm * 0.75);
          col = mix(col, vec3(0.34, 0.3, 0.72), uCalm * smoothstep(0.35, 0.7, n) * 0.7);
          col += vec3(0.5, 0.24, 1.0) * smoothstep(0.1, 0.0, abs(r - edge)) * (0.45 + 0.35 * sin(t * 1.4 + n * 9.0));
          gl_FragColor = vec4(col, a * 0.97 + smoothstep(0.1, 0.0, abs(r - edge)) * 0.4);
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    });
    this.hole = new THREE.Mesh(g, this.mat); this.hole.position.set(NIGHT.x, 0, NIGHT.z); Object.assign(this.hole, { renderOrder: 1, visible: false }); this.hole.updateMatrixWorld(true); this.hole.matrixAutoUpdate = false; world.scene.add(this.hole);
    // 별똥 하나: 머리와 꼬리
    const sm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { k: { value: 1 } }, vertexShader: 'varying float v; void main(){ v = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float k; varying float v; void main(){ float a = pow(v, 2.2); gl_FragColor = vec4(mix(vec3(0.35, 0.45, 1.0), vec3(1.0, 0.92, 0.7), a) * a * 1.6 * k, 1.0); }' });
    this.star = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.02, 1, 8, 1, true).rotateX(Math.PI).translate(0, 0.5, 0), sm); Object.assign(this.star, { visible: false, frustumCulled: false, renderOrder: 5 }); world.scene.add(this.star);
  }

  // x, z 에 별똥을 떨군다(이야기나 우두머리가 부르기도 한다)
  drop(x, z, big = 1) { const y = groundAt(x, z), a = Math.random() * 6.283, L = 74; this.fall = { x, y, z, big, k: 0, from: new THREE.Vector3(x + Math.cos(a) * L * 0.5, y + L, z + Math.sin(a) * L * 0.5) }; }

  update(dt, me, on, view, calm) {
    const F = this.fall;
    if (F) {
      F.k += dt / 0.85; const k = Math.min(1, F.k), p = F.p || (F.p = new THREE.Vector3()), to = F.to || (F.to = new THREE.Vector3(F.x, F.y, F.z)); p.copy(F.from).lerp(to, k * k);
      const S = this.star, dir = F.dir || (F.dir = to.clone().sub(F.from).normalize()), len = 16 * F.big; S.visible = true; S.position.copy(p).addScaledVector(dir, -len); S.quaternion.setFromUnitVectors(UP, dir); S.scale.set(F.big, len, F.big);
      if (F.k >= 1) { S.visible = false; this.fall = null; const fx = this.fx; fx.ring(F.x, F.z, { rad: 5 * F.big, color: '#ffe9a8', life: 0.6 }); fx.flash(F.x, F.y + 0.6, F.z, { color: '#fff0c0', size: 4 * F.big, life: 0.25 }); fx.glints(F.x, F.y + 0.5, F.z, { color: '#ffe48a', n: 22, rad: 2.4 * F.big, life: 1.4, rise: 2.2 }); fx.shards(F.x, F.y + 0.3, F.z, { color: '#ffd05a', color2: '#ffffff', n: 9, speed: 5, size: 0.16 }); this.onland?.(F); }
    }
    if (!on) { this.hole.visible = false; return; }
    this.t = (this.t + dt) % 1000; this.hole.visible = near(me, NIGHT.x, NIGHT.z, view + 20); this.calm += ((calm ? 1 : 0) - this.calm) * Math.min(1, dt); this.mat.uniforms.uTime.value = this.t; this.mat.uniforms.uCalm.value = this.calm;
    if ((this.tick -= dt) < 0) {
      this.tick = 0.16;
      for (const [x, z, r] of CRATERS) if (near(me, x, z, 46) && Math.random() < 0.5) { const a = Math.random() * 6.283, q = Math.random() * r * 0.8, X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q; this.fx.glints(X, groundAt(X, Z) + 0.3, Z, { color: Math.random() < 0.7 ? '#ffdc7a' : '#a8c4ff', n: 1, rad: 0.3, life: 2, rise: 1.5, size: 0.26 }); }
      if (near(me, NIGHT.x, NIGHT.z, 50)) { const a = Math.random() * 6.283, q = 6 + Math.random() * 8, X = NIGHT.x + Math.cos(a) * q, Z = NIGHT.z + Math.sin(a) * q; this.fx.puffs(X, groundAt(X, Z) + 0.4, Z, { color: '#1c1238', color2: '#4a2c86', n: 1, speed: 0.3, size: 0.9, life: 1.8, up: 1.1, rad: 0.3, alpha: 0.5 }); }
    }
    if (!F && (this.next -= dt) < 0) {
      this.next = 14 + Math.random() * 20;
      for (let i = 0; i < 8; i++) { const a = Math.random() * 6.283, d = 26 + Math.random() * 34, x = me.x + Math.sin(a) * d, z = me.z + Math.cos(a) * d; if (groundAt(x, z) < 0.6 || inCamp(x, z, 6)) continue; this.drop(x, z, 0.6 + Math.random() * 0.5); break; }
    }
  }
}
const UP = new THREE.Vector3(0, 1, 0);

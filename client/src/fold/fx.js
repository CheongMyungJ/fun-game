// 병풍 속의 효과: 튀는 물감 방울, 번지는 고리, 붓으로 휘두른 자국, 떠다니는 것들(꽃가루·먹 티끌·반딧불)
import * as THREE from 'three';
import { Pen, pigment, glow, mark, TAU, PI } from './kit.js';

const N = 260, Z = new THREE.Matrix4().makeScale(0, 0, 0);
export class FoldFx {
  constructor(scene, style) {
    this.scene = scene; this.style = style; this.o = new THREE.Object3D(); this.c = new THREE.Color();
    const p = new Pen(0.03); p.orb(0.62, '#ffffff', {}, 7, 5); this.drops = new THREE.InstancedMesh(p.geo(), style === 2 ? glow() : pigment(), N); this.drops.frustumCulled = false; this.drops.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.L = Array.from({ length: N }, () => ({ t: 1, life: 0 })); this.i = 0; for (let k = 0; k < N; k++) { this.drops.setMatrixAt(k, Z); this.drops.setColorAt(k, this.c.set('#ffffff')); } scene.add(this.drops);
    this.rings = []; this.slashes = [];
  }
  // 방울 n 개를 튀긴다. sp: 옆으로, up: 위로, g: 떨어지는 세기, flat: 납작하게
  burst(x, y, z, { n = 10, col = '#888', col2 = null, sp = 2, up = 3, g = 9, life = 0.7, size = 0.1, rad = 0.2, drag = 0.6 } = {}) {
    for (let k = 0; k < n; k++) { const i = this.i = (this.i + 1) % N, a = Math.random() * TAU, q = this.L[i], v = sp * (0.4 + Math.random() * 0.8), r = Math.random() * rad; Object.assign(q, { t: 0, life: life * (0.6 + Math.random() * 0.7), x: x + Math.cos(a) * r, y: y + Math.random() * rad * 0.6, z: z + Math.sin(a) * r, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: up * (0.5 + Math.random() * 0.8), g, s: size * (0.5 + Math.random()), drag }); this.drops.setColorAt(i, this.c.set(col2 && Math.random() < 0.5 ? col2 : col)); }
    this.drops.instanceColor.needsUpdate = true;
  }
  ring(x, y, z, { r = 3, col = '#5a3a28', life = 0.6, a = 0.8 } = {}) { const m = mark(0, col); m.position.set(x, y + 0.06, z); m.material.uniforms.uK.value = 0; this.scene.add(m); this.rings.push({ m, r, t: 0, life, a }); }
  // 붓으로 넓게 벤 자국. dir 1: 왼쪽으로, big: 크게
  slash(x, y, z, r, { col = '#14161c', dir = 1, big = 1, life = 0.34, tilt = 0.12 } = {}) {
    const g = new THREE.RingGeometry(1.0, 2.5, 34, 3, 0, 2.7); g.rotateX(-PI / 2); g.rotateY(-PI / 2 - 1.35);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { uC: { value: new THREE.Color(col) }, uK: { value: 0 }, uD: { value: dir }, uS: { value: Math.random() * 9 } },
      vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
      fragmentShader: `varying vec2 vP; uniform vec3 uC; uniform float uK; uniform float uD; uniform float uS;
        void main() { float r = ( length( vP ) - 1.0 ) / 1.5, a = atan( vP.x, vP.y ) / 1.35 * uD * 0.5 + 0.5;      // a: 붓이 지나간 차례 0..1
          float head = uK * 1.5, on = smoothstep( head, head - 0.1, a ) * smoothstep( head - 1.05, head - 0.35, a ), taper = smoothstep( 0.0, 0.25, a );
          float dry = sin( r * 41.0 + uS ) * 0.5 + sin( r * 97.0 + uS * 3.0 + a * 4.0 ) * 0.3 + sin( r * 19.0 - uS ) * 0.4;
          float edge = smoothstep( 0.5 * taper + 0.02, 0.5 * taper - 0.14, abs( r - 0.52 ) );
          float k = on * edge * smoothstep( -0.9 + ( 1.0 - ( head - a ) ) * -0.2, 0.15, dry + 0.75 - ( head - a ) * 1.3 );
          if ( k < 0.02 ) discard; gl_FragColor = vec4( uC, k );
          #include <colorspace_fragment>
        }` });
    const q = new THREE.Mesh(g, m); q.position.set(x, y, z); q.rotation.set(tilt * dir * 0.6, r, tilt * dir, 'YXZ'); q.scale.setScalar(big); q.renderOrder = 6; this.scene.add(q); this.slashes.push({ m: q, t: 0, life });
  }
  // st: 붓 자국만 따로 흐르는 때(먹 산수에서는 방울이 멎어도 내 붓은 멎지 않는다)
  update(dt, st = dt) {
    const o = this.o; let any = false;
    for (let i = 0; i < N; i++) { const q = this.L[i]; if (q.t >= q.life) { if (q.on) { q.on = false; this.drops.setMatrixAt(i, Z); any = true; } continue; } any = q.on = true; q.t += dt; q.vy -= q.g * dt; const f = Math.exp(-q.drag * dt * 2); q.vx *= f; q.vz *= f; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; const k = Math.max(0, 1 - q.t / q.life); o.position.set(q.x, q.y, q.z); o.scale.setScalar(q.s * Math.sqrt(k)); o.updateMatrix(); this.drops.setMatrixAt(i, o.matrix); }
    if (any) this.drops.instanceMatrix.needsUpdate = true;
    this.rings = this.rings.filter((r) => { r.t += dt; const k = Math.min(1, r.t / r.life); r.m.scale.setScalar(Math.max(0.01, r.r * (1 - (1 - k) ** 3))); r.m.material.uniforms.uA.value = r.a * (1 - k * k); if (k < 1) return true; r.m.removeFromParent(); r.m.geometry.dispose(); r.m.material.dispose(); return false; });
    this.slashes = this.slashes.filter((s) => { s.t += st; s.m.material.uniforms.uK.value = Math.min(1, s.t / s.life); if (s.t < s.life * 1.05) return true; s.m.removeFromParent(); s.m.geometry.dispose(); s.m.material.dispose(); return false; });
  }
}

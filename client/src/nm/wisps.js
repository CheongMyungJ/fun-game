// 도깨비불: 푸르스름한 불꽃 점들. 장터 둘레를 떠돌고, 밤길에서는 장이 선 쪽으로 앞서 날며 길을 알려 준다
import * as THREE from 'three';

const N = 34, COL = [['#2ad0e8', '#d8fffa'], ['#4a7aff', '#d8e8ff'], ['#4ae89a', '#eaffe0'], ['#a86aff', '#f0e0ff'], ['#ff8a3a', '#fff0c0']].map((p) => p.map((c) => new THREE.Color(c)));
export class Wisps {
  constructor(scene) {
    this.scene = scene; const g = this.geo = new THREE.BufferGeometry();
    this.p = new Float32Array(N * 3); this.s = new Float32Array(N * 3); const c0 = new Float32Array(N * 3), c1 = new Float32Array(N * 3); this.c0 = c0; this.c1 = c1;
    for (const [n, a, k] of [['position', this.p, 3], ['aS', this.s, 3], ['aA', c0, 3], ['aB', c1, 3]]) g.setAttribute(n, new THREE.BufferAttribute(a, k));
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: { value: 0 }, uScale: { value: 400 } },
      vertexShader: `attribute vec3 aS; attribute vec3 aA; attribute vec3 aB; uniform float uScale; varying vec3 vA; varying vec3 vB; varying vec2 vS;
        void main() { vec4 mv = modelViewMatrix * vec4( position, 1.0 ); vA = aA; vB = aB; vS = vec2( aS.y, aS.z * smoothstep( 1.2, 3.5, -mv.z ) ); gl_Position = projectionMatrix * mv; gl_PointSize = vS.y < 0.01 ? 0.0 : clamp( aS.x * uScale / max( 0.5, -mv.z ), 3.0, 260.0 ); }`,
      fragmentShader: `uniform float uTime; varying vec3 vA; varying vec3 vB; varying vec2 vS;
        void main() {
          vec2 q = gl_PointCoord * 2.0 - 1.0; q.y = -q.y; float t = uTime * 3.2 + vS.x * 40.0;
          float glow = pow( max( 0.0, 1.0 - length( q ) ), 2.4 );
          // 물방울꼴 불꽃: 위로 갈수록 가늘어지며 흔들린다
          float y = q.y + 0.16; float w = 0.17 * ( 1.0 - smoothstep( -0.02, 0.62, y ) ) * smoothstep( -0.24, -0.08, y ); float sway = ( sin( t + y * 7.0 ) * 0.6 + sin( t * 1.7 + y * 11.0 ) * 0.4 ) * 0.07 * smoothstep( 0.0, 0.5, y );
          float f = smoothstep( w + 0.045, w - 0.035, abs( q.x + sway ) ) * step( 0.004, w ); float core = smoothstep( 0.13, 0.03, length( q - vec2( -sway * 0.3, -0.14 ) ) );
          float fl = 0.88 + 0.12 * sin( t * 2.3 );
          vec3 c = vA * ( glow * 0.62 * fl + f * 0.75 ) + vB * core * 0.95; gl_FragColor = vec4( c * vS.y, 1.0 );
        }`,
    });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.renderOrder = 4; this.points.visible = false; this.points.name = 'wisps'; scene.add(this.points); this.n = 0; this.t = 0;
  }
  begin() { this.n = 0; }
  // size: 빛무리까지의 지름(m), a: 밝기
  add(x, y, z, size, a, kind, seed) {
    if (this.n >= N || a < 0.01) return; const i = this.n++; this.p.set([x, y, z], i * 3); this.s.set([size, seed, a], i * 3);
    const [q, w] = COL[kind % COL.length]; q.toArray(this.c0, i * 3); w.toArray(this.c1, i * 3);
  }
  end(dt, h, fov) {
    this.t += dt; this.mat.uniforms.uTime.value = this.t % 600; this.mat.uniforms.uScale.value = h / (2 * Math.tan((fov * Math.PI) / 360)); this.points.visible = this.n > 0; if (!this.n) return;
    this.geo.setDrawRange(0, this.n); for (const k of ['position', 'aS', 'aA', 'aB']) this.geo.attributes[k].needsUpdate = true;
  }
}

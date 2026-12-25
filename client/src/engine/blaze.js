// 화톳불의 불꽃: 세로로 선 판 하나에 일렁이는 불길을 그린다(늘 카메라 쪽을 본다). 색은 셀 그림처럼 네 겹으로 끊는다
import * as THREE from 'three';
import { env } from '../models/util.js';

export class Blaze {
  constructor(scene, at) {      // at: [{ x, y, z, s 크기, cool: 별빛처럼 푸른 불 }]
    this.time = 0;
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
      uniforms: { uTime: { value: 0 }, uNoise: env.uNoise, uCool: { value: 0 } },
      vertexShader: `uniform float uTime; varying vec2 vQ; varying float vS;
        void main() {
          vec3 o = modelMatrix[3].xyz, d = cameraPosition - o; d.y = 0.0;
          vec3 r = normalize(vec3(d.z, 0.0, -d.x) + vec3(1e-5, 0.0, 0.0)), f = normalize(d + vec3(0.0, 0.0, 1e-5));
          float s = length(modelMatrix[0].xyz);
          vQ = position.xy; vS = fract(o.x * 0.137 + o.z * 0.071);
          gl_Position = projectionMatrix * viewMatrix * vec4(o + r * position.x * 1.15 * s + vec3(0.0, position.y * 2.9 * s, 0.0) + f * 0.25 * s, 1.0);
        }`,
      fragmentShader: `uniform float uTime; uniform float uCool; uniform sampler2D uNoise; varying vec2 vQ; varying float vS;
        void main() {
          float y = vQ.y, t = uTime;
          float n1 = texture2D(uNoise, vec2(vQ.x * 0.09 + vS, y * 0.16 - t * 0.21)).r, n2 = texture2D(uNoise, vec2(vQ.x * 0.21 - vS * 3.0, y * 0.3 - t * 0.42)).g;
          float x = vQ.x + (n1 - 0.5) * 1.5 * y * (0.4 + y);                                  // 위로 갈수록 휘청인다
          float w = pow(max(1.0 - y, 0.0), 0.8) * (0.62 + 0.38 * smoothstep(0.0, 0.16, y));    // 밑동은 둥글고 끝은 뾰족하다
          float f = w * 0.8 - abs(x) + (n2 - 0.5) * (0.35 + 1.1 * y) - 0.1 * y;
          f = min(f, (y + 0.02) * 6.0);
          float a = smoothstep(0.0, 0.035, f);
          if (a < 0.02) discard;
          vec3 c = mix(vec3(0.92, 0.2, 0.04), vec3(1.35, 0.46, 0.07), smoothstep(0.09, 0.12, f));
          c = mix(c, vec3(1.6, 0.86, 0.2), smoothstep(0.24, 0.28, f + (1.0 - y) * 0.03));
          c = mix(c, vec3(1.8, 1.5, 0.8), smoothstep(0.42, 0.47, f - y * 0.2));
          vec3 b = mix(vec3(0.2, 0.16, 0.95), vec3(0.2, 0.34, 1.2), smoothstep(0.09, 0.12, f)); b = mix(b, vec3(0.26, 0.56, 1.25), smoothstep(0.24, 0.28, f + (1.0 - y) * 0.03)); b = mix(b, vec3(0.72, 0.95, 1.3), smoothstep(0.42, 0.47, f - y * 0.2));
          gl_FragColor = vec4(mix(c, b, uCool), a * 0.96);
          #include <colorspace_fragment>
        }`,
    });
    const g = new THREE.PlaneGeometry(2, 1, 1, 1).translate(0, 0.5, 0);
    this.cool = this.mat.clone(); this.cool.uniforms.uNoise = env.uNoise; this.cool.uniforms.uTime = this.mat.uniforms.uTime; this.cool.uniforms.uCool.value = 1;
    this.list = at.map((p) => { const m = new THREE.Mesh(g, p.cool ? this.cool : this.mat); m.position.set(p.x, p.y, p.z); m.scale.setScalar(p.s || 1); Object.assign(m, { frustumCulled: false, visible: false, renderOrder: 4 }); m.updateMatrixWorld(true); scene.add(m); return m; });
  }
  update(dt, me, view) {
    this.time = (this.time + dt) % 1000; this.mat.uniforms.uTime.value = this.time;
    for (const m of this.list) m.visible = Math.hypot(me.x - m.position.x, me.z - m.position.z) < view;
  }
}

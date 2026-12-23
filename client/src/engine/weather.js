// 날씨 그림: 빗줄기와 땅에 튀는 물방울, 흩날리는 눈. 하늘빛·안개·젖음·쌓인 눈은 여기서 셈한 값을 world3d 가 쓴다.
import * as THREE from 'three';
import { groundAt } from './terrain.js';

const N = { low: { rain: 360, snow: 420, ring: 16 }, mid: { rain: 900, snow: 1100, ring: 44 }, high: { rain: 1400, snow: 1700, ring: 70 } };
const BOX = 'vec3( 21.0, 11.0, 21.0 )';
// 카메라 둘레 상자 안을 끝없이 맴도는 자리
const WRAP = `
  vec3 wrap(vec3 p, vec3 c, vec3 box) { return mod(p - c + box * 0.5, box) - box * 0.5 + c; }`;

export class Weather {
  constructor(world, quality) {
    this.world = world; this.scene = world.scene;
    this.to = { k: 'clear', v: 0 }; this.goal = { wet: 0, cover: 0 };
    this.time = 0; this.bolt = 0; this.nextBolt = 18; this.onThunder = null;
    const U = this.u = { uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uAhead: { value: new THREE.Vector3() }, uK: { value: 0 }, uLight: { value: 1 }, uScale: { value: 400 }, uTint: { value: new THREE.Color() } };
    // 빗줄기: 떨어지는 쪽으로 길고 카메라를 바라보는 가는 네모
    this.rainMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: U,
      vertexShader: `attribute vec4 aSeed; uniform float uTime; uniform vec3 uCam; uniform vec3 uAhead; uniform float uK; varying vec2 vQ; varying float vA;${WRAP}
        void main() {
          vec3 fall = normalize(vec3(0.16, -1.0, 0.07));
          float sp = 15.0 + aSeed.w * 7.0;
          vec3 c = uCam + uAhead * 7.0, p = wrap(aSeed.xyz * ${BOX} + fall * sp * uTime, c, ${BOX});
          vec3 to = p - uCam; float d = length(to);
          vec3 side = normalize(cross(fall, to));
          p += fall * position.y * (0.55 + aSeed.w * 0.7) + side * position.x * (0.006 + 0.0013 * d);
          vQ = position.xy;
          vA = step(aSeed.x * 0.999, uK * 1.05) * smoothstep(0.6, 2.2, d) * (1.0 - smoothstep(9.0, 17.0, d)) * (0.55 + aSeed.y * 0.45);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `uniform float uLight; uniform vec3 uTint; varying vec2 vQ; varying float vA;
        void main() { float a = vA * (1.0 - abs(vQ.x)) * smoothstep(1.0, 0.1, abs(vQ.y)) * 0.8; if (a < 0.01) discard; gl_FragColor = vec4(uTint * uLight, a);
          #include <colorspace_fragment>
        }`,
    });
    // 물방울: 땅에 퍼지는 동그라미와 튀어 오르는 점
    this.ringMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: U,
      vertexShader: `attribute vec4 aAt; uniform float uTime; varying vec2 vQ; varying float vT;
        void main() { vT = clamp((uTime - aAt.w) / 0.42, 0.0, 1.0); vQ = position.xz; vec3 p = aAt.xyz + position * (0.05 + 0.2 * vT); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `uniform float uLight; uniform vec3 uTint; uniform float uK; varying vec2 vQ; varying float vT;
        void main() { float r = length(vQ), a = smoothstep(0.62, 0.8, r) * (1.0 - smoothstep(0.86, 1.0, r)) * (1.0 - vT) * 0.75 * step(0.001, vT) * uK; if (a < 0.01) discard; gl_FragColor = vec4(uTint * uLight, a);
          #include <colorspace_fragment>
        }`,
    });
    this.snowMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: U,
      vertexShader: `attribute vec4 aSeed; uniform float uTime; uniform vec3 uCam; uniform vec3 uAhead; uniform float uK; uniform float uScale; varying float vA;${WRAP}
        void main() {
          vec3 p = aSeed.xyz * ${BOX} + vec3(0.9, -(1.25 + aSeed.w * 0.9), 0.4) * uTime;
          p.x += sin(uTime * (0.6 + aSeed.w * 0.8) + aSeed.y * 40.0) * 0.6; p.z += cos(uTime * (0.5 + aSeed.x * 0.7) + aSeed.w * 50.0) * 0.6;
          vec3 c = uCam + uAhead * 6.0; p = wrap(p, c, ${BOX});
          float d = length(p - uCam);
          vA = step(aSeed.z * 0.999, uK * 1.05) * smoothstep(0.7, 2.4, d) * (1.0 - smoothstep(9.0, 15.0, d)) * 0.94;
          vec4 mv = viewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp((0.06 + aSeed.w * aSeed.w * 0.09) * uScale / max(0.5, -mv.z), 1.5, 26.0);
        }`,
      fragmentShader: `uniform float uLight; varying float vA;
        void main() { float a = vA * smoothstep(0.5, 0.26, length(gl_PointCoord - 0.5)); if (a < 0.02) discard; gl_FragColor = vec4(vec3(0.96, 0.98, 1.0) * uLight, a);
          #include <colorspace_fragment>
        }`,
    });
    // 눈 위의 발자국: 디딘 자리마다 하나씩, 천천히 메워진다
    this.stepMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
      uniforms: { uTime: U.uTime, uCover: { value: 0 }, uShade: { value: new THREE.Color() } },
      vertexShader: `attribute vec4 aAt; attribute vec4 aDir; attribute vec2 aSize; uniform float uTime; varying vec2 vQ; varying float vA;
        void main() {
          vec2 f = aDir.xy, o = vec2(f.y, -f.x) * position.x * aSize.x + f * position.z * aSize.y;
          vQ = position.xz; vA = (1.0 - smoothstep(14.0, 30.0, uTime - aAt.w)) * step(0.0, aAt.w);
          gl_Position = projectionMatrix * viewMatrix * vec4(aAt.x + o.x, aAt.y + dot(o, aDir.zw), aAt.z + o.y, 1.0);
        }`,
      fragmentShader: `uniform float uCover; uniform vec3 uShade; varying vec2 vQ; varying float vA;
        void main() { float a = vA * uCover * (1.0 - smoothstep(0.7, 1.0, length(vQ))) * 0.5; if (a < 0.01) discard; gl_FragColor = vec4(uShade, a);
          #include <colorspace_fragment>
        }`,
    });
    const S = 180, g = new THREE.InstancedBufferGeometry(), inst = (k, n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(S * n).fill(-99), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; };
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0, 1], 3)); g.setIndex([0, 1, 2, 2, 1, 3]); g.instanceCount = S;
    this.steps = { S, n: 0, at: inst('aAt', 4), dir: inst('aDir', 4), size: inst('aSize', 2), mesh: new THREE.Mesh(g, this.stepMat) };
    Object.assign(this.steps.mesh, { frustumCulled: false, visible: false, renderOrder: 1 });
    this.scene.add(this.steps.mesh);
    this.setQuality(quality);
  }

  // 걸은 거리마다 왼발 오른발
  _steps(list, me) {
    const P = this.steps, U = this.stepMat.uniforms, on = this.world.wx.cover > 0.4;
    P.mesh.visible = on;
    if (!on) return;
    U.uCover.value = Math.min(1, (this.world.wx.cover - 0.4) * 2.5); U.uShade.value.copy(this.world.scene.fog.color).multiplyScalar(0.52);
    for (const e of list) {
      if (e.kind === 'n' || e.dead || !(Math.abs(e.x - me.x) < 20 && Math.abs(e.z - me.z) < 20)) continue;
      const f = e._foot ||= { x: e.x, z: e.z, s: 1 }, dx = e.x - f.x, dz = e.z - f.z, d = Math.hypot(dx, dz), hoof = e.kind === 'h' || e.lift > 0, gap = hoof ? 0.5 : 0.62;
      if (d < gap) continue;
      f.x = e.x; f.z = e.z;
      if (d > 3) continue;
      f.s = -f.s;
      const r = Math.min(2, Math.max(0.7, (e.radius || 0.5) / 0.5)), nx = dx / d, nz = dz / d, w = (hoof ? 0.19 : 0.12 * r) * f.s, x = e.x + nz * w, z = e.z - nx * w, y = groundAt(x, z);
      if (y < 0.05) continue;
      const i = P.n; P.n = (i + 1) % P.S;
      P.at.setXYZW(i, x, y + 0.02, z, this.time);
      P.dir.setXYZW(i, nx, nz, (groundAt(x + 0.3, z) - y) / 0.3, (groundAt(x, z + 0.3) - y) / 0.3);
      P.size.setXY(i, hoof ? 0.09 : 0.075 * r, hoof ? 0.1 : 0.15 * r);
      P.at.needsUpdate = P.dir.needsUpdate = P.size.needsUpdate = true;
    }
  }

  setQuality(q) {
    const n = N[q] || N.mid;
    if (this.n === n) return;
    this.n = n;
    for (const m of [this.rain, this.snow, this.rings]) if (m) { this.scene.remove(m); m.geometry.dispose(); }
    const seeds = (k) => { const a = new Float32Array(k * 4); for (let i = 0; i < a.length; i++) a[i] = Math.random(); return a; };
    const quad = (p, attr, arr) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex([0, 1, 2, 2, 1, 3]); g.setAttribute(attr, new THREE.InstancedBufferAttribute(arr, 4)); g.instanceCount = arr.length / 4; return g; };
    const add = (m) => { m.frustumCulled = false; m.visible = false; m.renderOrder = 4; this.scene.add(m); return m; };
    this.rain = add(new THREE.Mesh(quad([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 'aSeed', seeds(n.rain)), this.rainMat));
    this.at = new Float32Array(n.ring * 4).fill(-9);
    this.rings = add(new THREE.Mesh(quad([-1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0, 1], 'aAt', this.at), this.ringMat));
    this.ringAttr = this.rings.geometry.attributes.aAt; this.ringAttr.setUsage(THREE.DynamicDrawUsage);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n.snow * 3), 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seeds(n.snow), 4));
    this.snow = add(new THREE.Points(g, this.snowMat));
  }

  // k·v: 지금 내리는 것과 세기, age: 내린 지 몇 초(이미 쌓였을 눈과 고인 물), snap: 순간이동·접속처럼 곧바로 바꾼다, land: 늘 쌓여 있는 눈과 흩날리는 눈가루(북쪽 땅)
  set(w, age, snap, land = null) {
    this.to = w; this.dust = w.k === 'clear' ? land?.dust || 0 : 0;
    this.goal.cover = Math.max(land?.cover || 0, w.k === 'snow' ? Math.min(1, 0.25 + age / 80) * (0.7 + 0.3 * w.v) : 0);
    this.goal.wet = w.k === 'rain' ? Math.min(1, 0.3 + age / 40) : w.k === 'fog' ? 0.25 * w.v : 0;
    if (snap) { const W = this.world.wx; for (const k of ['rain', 'snow', 'fog']) W[k] = w.k === k ? w.v : k === 'snow' ? this.dust : 0; W.wet = this.goal.wet; W.cover = this.goal.cover; }
  }

  update(dt, camera, me, night, viewH, list) {
    const W = this.world.wx, w = this.to, near = (v, to, r) => (v < to ? Math.min(to, v + dt * r) : Math.max(to, v - dt * r));
    for (const k of ['rain', 'snow', 'fog']) W[k] = near(W[k], w.k === k ? w.v : k === 'snow' ? this.dust || 0 : 0, 1 / 9);
    W.wet = near(W.wet, this.goal.wet, this.goal.wet > W.wet ? 1 / 16 : 1 / 45);
    W.cover = near(W.cover, this.goal.cover, this.goal.cover > W.cover ? 1 / 30 : 1 / 24);
    this.time += dt;
    const u = this.u;
    u.uTime.value = this.time;
    this._steps(list, me);
    this.rain.visible = this.rings.visible = W.rain > 0.02 && !this.roof; this.snow.visible = W.snow > 0.02 && !this.roof;       // roof: 지붕 아래
    if (this.rain.visible || this.snow.visible) {
      u.uCam.value.copy(camera.position);
      camera.getWorldDirection(u.uAhead.value);
      u.uK.value = Math.max(W.rain, W.snow);
      u.uLight.value = 1 - night * 0.42;
      u.uTint.value.copy(this.world.scene.fog.color).lerp(WHITE, 0.7);
      u.uScale.value = viewH / (2 * Math.tan((camera.fov * Math.PI) / 360));
    }
    if (this.rain.visible) this._rings(me);
    // 멀리서 치는 번개: 세찬 비에서만 드물게, 은은하게 한 번 밝아졌다 스러진다
    if (W.rain > 0.8 && w.k === 'rain' && w.v > 0.85) { this.nextBolt -= dt; if (this.nextBolt <= 0) { this.nextBolt = 26 + Math.random() * 40; this.bolt = 1; this.onThunder?.(1.2 + Math.random() * 2.2); } }
    this.bolt = Math.max(0, this.bolt - dt * 1.6);
    W.flash = this.bolt > 0 ? this.bolt * this.bolt * 0.5 : 0;
  }

  // 다 퍼진 동그라미를 둘레의 새 자리로 옮긴다
  _rings(me) {
    const A = this.at, now = this.time;
    let ch = false;
    for (let i = 0; i < A.length; i += 4) {
      if (now - A[i + 3] < 0.42) continue;
      const a = Math.random() * 6.283, r = 0.6 + Math.sqrt(Math.random()) * 8.5, x = me.x + Math.sin(a) * r, z = me.z + Math.cos(a) * r;
      A[i] = x; A[i + 1] = Math.max(groundAt(x, z), 0) + 0.04; A[i + 2] = z; A[i + 3] = now + Math.random() * 0.3;
      ch = true;
    }
    if (ch) this.ringAttr.needsUpdate = true;
  }
}
const WHITE = new THREE.Color(1, 1, 1);

// 등불: 건물에 달린 불빛(이름이 'lamp' 인 메시)을 모아, 밤이면 둘레 땅과 사람을 비추고(가까운 몇 개) 은은한 빛무리를 띄운다.
import * as THREE from 'three';
import { env, LAMP_MAX } from '../models/util.js';

const RADIUS = 11;            // 빛이 닿는 거리(m)
const REACH = 40;             // 이보다 멀면 비추지 않는다
const COUNT = { low: 0, mid: 5, high: LAMP_MAX };

const _v = new THREE.Vector3();

export class Lamps {
  constructor(scene) {
    this.scene = scene;
    this.list = [];           // { x, y, z, s: 크기 }
    this.groups = new Map();  // 이름 → { list, points }: 바뀔 수 있는 등불(집 안의 등)
    this.slots = Array.from({ length: LAMP_MAX }, () => ({ lamp: null, k: 0 }));
    this.acc = 1;
    this.boost = 1;           // 방 안에서는 낮춘다(좁은 곳에 등이 여럿이라 겹치면 하얗게 탄다)
    this.dim = 1;             // 별빛이 이미 밝은 땅에서는 낮춘다
    this.snow = 0;            // 눈이 쌓이면 땅이 빛을 많이 되비춘다: 0~1 만큼 낮춘다
  }

  // 불빛 메시의 꼭짓점을 가까운 것끼리 묶어 등불 하나하나의 자리를 찾는다. mesh.matrixWorld 가 맞춰져 있어야 한다
  add(mesh, isWindow) {
    for (const l of this.find(mesh, isWindow)) if (!this.list.some((q) => Math.hypot(q.x - l.x, q.y - l.y, q.z - l.z) < 0.7)) this.list.push(l);
  }
  // 스스로 빛나는 살이 많은 것(별빛 다리, 별유리, 고래 뼈)은 그대로 모으면 하얗게 탄다. 드문드문 몇 개만 약하게 남긴다
  addFew(mesh, gap, s) {
    const got = []; for (const l of this.find(mesh)) if (!got.some((q) => Math.hypot(q.x - l.x, q.y - l.y, q.z - l.z) < gap)) got.push({ ...l, s });
    this.list.push(...got);
  }
  find(mesh, isWindow) {
    const pos = mesh.geometry.attributes.position, idx = mesh.geometry.index;
    const n = idx ? idx.count : pos.count, C = isWindow ? 3 : 0.9, groups = new Map();
    for (let i = 0; i < n; i += 3) {
      _v.fromBufferAttribute(pos, idx ? idx.getX(i) : i);
      const k = Math.round(_v.x / C) + ',' + Math.round(_v.y / C) + ',' + Math.round(_v.z / C);
      let g = groups.get(k);
      if (!g) groups.set(k, g = { x: 0, y: 0, z: 0, n: 0 });
      g.x += _v.x; g.y += _v.y; g.z += _v.z; g.n++;
    }
    const found = [];
    for (const g of [...groups.values()].sort((a, b) => b.n - a.n)) {
      const x = g.x / g.n, y = g.y / g.n, z = g.z / g.n;
      if (found.some((o) => Math.hypot(o.x - x, o.y - y, o.z - z) < C * 1.15)) continue;
      found.push({ x, y, z });
    }
    // 창호지는 여러 장이 모여 있으니 빛무리만 아주 약하게
    return found.map((o) => { _v.set(o.x, o.y, o.z).applyMatrix4(mesh.matrixWorld); return { x: _v.x, y: _v.y, z: _v.z, s: isWindow ? 0.45 : 1 }; });
  }
  // 한 무리의 등불을 통째로 바꾼다. list: [{ x, y, z, s, bare: 빛무리 없이 비추기만 }]
  setGroup(name, list) {
    const old = this.groups.get(name);
    if (old) { old.points?.geometry.dispose(); old.points?.removeFromParent(); }
    this.groups.set(name, { list, points: this._points(list.filter((l) => !l.bare)) });
    this.acc = 1;
  }

  // 모두 모은 뒤 한 번: 빛무리(점 스프라이트)
  build() {
    if (!this.list.length) return;
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uK: { value: 0 }, uTime: { value: 0 }, uScale: { value: 400 }, uFar: { value: 150 }, uCol: { value: new THREE.Vector3(1.0, 0.66, 0.3) } },
      vertexShader: `
        attribute vec2 aS; uniform float uTime; uniform float uScale; uniform float uFar; varying float vK;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          // 등불보다 살짝 앞에 띄워 등갓에 파묻히지 않게 한다
          mv.xyz *= 1.0 - 0.35 / max(1.0, -mv.z);
          float d = -mv.z;
          vK = (0.88 + 0.12 * sin(uTime * (3.0 + aS.y * 3.0) + aS.y * 40.0)) * aS.x * (1.0 - smoothstep(uFar * 0.55, uFar, d)) * smoothstep(1.5, 5.0, d);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp((1.5 + aS.x) * uScale / max(0.5, d), 2.0, 220.0);
        }`,
      fragmentShader: `
        uniform float uK; uniform vec3 uCol; varying float vK;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          float a = pow(max(0.0, 1.0 - d), 2.2) * 0.62;
          gl_FragColor = vec4(uCol, a * vK * uK);
        }`,
    });
    this.points = this._points(this.list);
  }
  _points(list) {
    if (!list.length || !this.mat) return null;
    const n = list.length, g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), s = new Float32Array(n * 2);
    list.forEach((l, i) => { p[i * 3] = l.x; p[i * 3 + 1] = l.y; p[i * 3 + 2] = l.z; s[i * 2] = l.s; s[i * 2 + 1] = (i * 0.618) % 1; });
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('aS', new THREE.BufferAttribute(s, 2));
    const points = new THREE.Points(g, this.mat);
    points.frustumCulled = false;
    points.renderOrder = 3;
    this.scene.add(points);
    return points;
  }

  // night 0..1, (x, z): 보는 곳
  update(dt, camera, night, x, z, quality, viewH, viewDist) {
    const n = COUNT[quality] ?? COUNT.mid, on = Math.max(0, Math.min(1, (night - 0.12) * 1.6));
    if (this.mat) {
      this.points.visible = on > 0.01;
      for (const g of this.groups.values()) if (g.points) g.points.visible = on > 0.01;
      const u = this.mat.uniforms;
      u.uK.value = on * (0.45 + 0.55 * this.dim); u.uTime.value += dt; u.uFar.value = viewDist;
      u.uScale.value = viewH / (2 * Math.tan((camera.fov * Math.PI) / 360));
    }
    env.uLampK.value = n && this.list.length ? on * 1.25 * this.boost * this.dim * (1 - 0.45 * this.snow) : 0;
    if (!env.uLampK.value) { this.acc = 1; for (const s of this.slots) { s.lamp = null; s.k = 0; } return; }
    this.acc += dt;
    if (this.acc > 0.3) {
      this.acc = 0;
      const near = [];
      for (const list of [this.list, ...[...this.groups.values()].map((g) => g.list)]) for (const l of list) {
        if (l.s < 0.6) continue;
        const d = Math.hypot(l.x - x, l.z - z);
        if (d < REACH) near.push([d, l]);
      }
      near.sort((a, b) => a[0] - b[0]);
      this.want = new Set(near.slice(0, n).map((q) => q[1]));
    }
    const have = new Set();
    for (const s of this.slots) if (s.lamp && this.want.has(s.lamp)) have.add(s.lamp);
    const wait = [...this.want].filter((l) => !have.has(l));
    this.slots.forEach((s, i) => {
      // 자리에서 밀려난 등불은 서서히 꺼지고, 다 꺼진 자리에 새 등불이 켜진다
      const keep = s.lamp && this.want.has(s.lamp);
      if (keep) s.k = Math.min(1, s.k + dt * 2.2);
      else if (s.k > 0) s.k = Math.max(0, s.k - dt * 3);
      if (!keep && s.k <= 0) { s.lamp = wait.shift() || null; }
      const v = env.uLamps.value[i];
      if (!s.lamp) { env.uLampI.value[i] = 0; return; }
      _v.set(s.lamp.x, s.lamp.y, s.lamp.z).applyMatrix4(camera.matrixWorldInverse);
      v.set(_v.x, _v.y, _v.z, 1 / (RADIUS * RADIUS));
      const d = Math.hypot(s.lamp.x - x, s.lamp.z - z);
      env.uLampI.value[i] = s.k * (s.lamp.i ?? 1) * (1 - Math.max(0, d - REACH * 0.7) / (REACH * 0.3)) * (0.94 + 0.06 * Math.sin(this.mat.uniforms.uTime.value * (5 + (i % 3)) + i * 2.1));
    });
  }
}

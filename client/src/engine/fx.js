// 시각 효과: 베기 궤적, 충격파, 투사체, 예고 장판, 타격 불꽃, 번개 등.
import * as THREE from 'three';
import { groundAt } from './terrain.js';

const ADD = THREE.AdditiveBlending;
const basic = (color, opacity = 1, extra = {}) => new THREE.MeshBasicMaterial({
  color, transparent: true, opacity, blending: ADD, depthWrite: false, side: THREE.DoubleSide, fog: false, ...extra,
});

const geoCache = new Map();
function cached(key, make) {
  if (!geoCache.has(key)) geoCache.set(key, make());
  return geoCache.get(key);
}

// 지형을 따라 눕는 장판 지오메트리. map(u,v) → [로컬 x(오른쪽), 로컬 z(전방), 채움 매개변수, 테두리 매개변수]
function decalGeometry(nu, nv, map, x0, z0, yaw) {
  const pos = new Float32Array((nu + 1) * (nv + 1) * 3);
  const aT = new Float32Array((nu + 1) * (nv + 1)), aE = new Float32Array((nu + 1) * (nv + 1));
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  let p = 0;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const [lx, lz, t, e] = map(i / nu, j / nv);
    // 로컬 +z 가 전방(sin,cos), 로컬 +x 가 오른쪽(cos,-sin)
    const wx = x0 + lz * sin + lx * cos, wz = z0 + lz * cos - lx * sin;
    pos[p * 3] = wx; pos[p * 3 + 1] = Math.max(groundAt(wx, wz), 0) + 0.14; pos[p * 3 + 2] = wz;
    aT[p] = t; aE[p] = e; p++;
  }
  const idx = [];
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aT', new THREE.BufferAttribute(aT, 1));
  g.setAttribute('aE', new THREE.BufferAttribute(aE, 1));
  g.setIndex(idx);
  return g;
}

function decalMaterial(color) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    uniforms: { uColor: { value: new THREE.Color(color) }, uProgress: { value: 0 }, uAlpha: { value: 1 } },
    vertexShader: `attribute float aT; attribute float aE; varying float vT; varying float vE;
      void main(){ vT = aT; vE = aE; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 uColor; uniform float uProgress; uniform float uAlpha; varying float vT; varying float vE;
      void main(){
        float fill = 1.0 - smoothstep(uProgress - 0.02, uProgress + 0.02, vT);
        float edge = smoothstep(0.9, 0.97, vE);
        float a = 0.16 + 0.3 * fill + 0.55 * edge;
        gl_FragColor = vec4(uColor + vec3(0.35) * edge, a * uAlpha);
      }`,
  });
}

export class FX {
  constructor(scene) {
    this.scene = scene;
    this.list = [];
    this.findHit = null;      // (x, z, rad, againstPlayers, skip:Set) → 엔티티 | null   (game 이 연결)
    this.onImpact = null;     // (x, y, z, big) → 소리 등
  }

  _add(obj, life, update, onEnd) {
    if (obj) this.scene.add(obj);
    const e = { obj, t: 0, life, update, onEnd, dead: false };
    this.list.push(e);
    return e;
  }

  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const e = this.list[i];
      e.t += dt;
      const k = e.life > 0 ? Math.min(1, e.t / e.life) : 0;
      if (e.update && e.update(k, dt, e) === false) e.dead = true;
      if (e.dead || (e.life > 0 && e.t >= e.life)) {
        if (e.onEnd) e.onEnd(e);
        if (e.obj) { this.scene.remove(e.obj); disposeObj(e.obj); }
        this.list.splice(i, 1);
      }
    }
  }

  // ---------------------------------------------------------- 베기 궤적 (부채꼴 띠)
  slash(x, y, z, yaw, { range = 3, angle = 130, color = '#ffe6b0', tilt = 0, life = 0.22, flip = false } = {}) {
    const a = (angle * Math.PI) / 180;
    const geo = cached(`slash:${angle}`, () => {
      const g = new THREE.RingGeometry(0.55, 1, 24, 1, Math.PI / 2 - a / 2, a);
      g.rotateX(-Math.PI / 2);     // 바닥에 눕힘: 중심각 PI/2 방향이 로컬 -z → 아래에서 뒤집는다
      g.rotateY(Math.PI);          // 전방(+z)을 향하게
      return g;
    });
    const mat = basic(color, 0.9);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y + 1.05, z);
    m.rotation.set(0, yaw, tilt, 'YXZ');
    m.scale.setScalar(range * 0.7);
    this._add(m, life, (k) => {
      m.scale.setScalar(range * (0.7 + 0.35 * k));
      m.rotation.y = yaw + (flip ? 1 : -1) * (0.5 - k) * 0.9;
      mat.opacity = 0.9 * (1 - k * k);
    });
  }

  // 전방위 회전 베기
  spin(x, y, z, { rad = 3.8, color = '#ffe6b0', life = 0.32 } = {}) {
    const geo = cached('spin', () => { const g = new THREE.RingGeometry(0.62, 1, 36, 1); g.rotateX(-Math.PI / 2); return g; });
    const mat = basic(color, 0.85);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y + 1.0, z);
    this._add(m, life, (k) => { m.scale.setScalar(rad * (0.55 + 0.5 * k)); m.rotation.y += 0.5; mat.opacity = 0.85 * (1 - k); });
  }

  // 지면 충격파 고리
  ring(x, z, { rad = 4, color = '#ffffff', life = 0.45, y = null, width = 0.16 } = {}) {
    const geo = cached(`ring:${width}`, () => { const g = new THREE.RingGeometry(1 - width, 1, 40, 1); g.rotateX(-Math.PI / 2); return g; });
    const mat = basic(color, 0.9);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, (y ?? Math.max(groundAt(x, z), 0)) + 0.25, z);
    this._add(m, life, (k) => { m.scale.setScalar(Math.max(0.01, rad * (0.15 + 0.85 * Math.sqrt(k)))); mat.opacity = 0.9 * (1 - k); });
  }

  // 둥근 섬광(폭발)
  burst(x, y, z, { rad = 2, color = '#ffb060', life = 0.3 } = {}) {
    const geo = cached('sphere', () => new THREE.SphereGeometry(1, 12, 8));
    const mat = basic(color, 0.75, { side: THREE.FrontSide });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    this._add(m, life, (k) => { m.scale.setScalar(rad * (0.3 + 0.7 * Math.sqrt(k))); mat.opacity = 0.75 * (1 - k); });
  }

  // 타격 불꽃 (작은 입자)
  sparks(x, y, z, { color = '#fff2c0', n = 8, speed = 5, life = 0.32, size = 0.22, gravity = 9 } = {}) {
    const pos = new Float32Array(n * 3), vel = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, u = Math.random() * 0.9 + 0.1;
      vel[i * 3] = Math.cos(a) * speed * u; vel[i * 3 + 1] = (Math.random() * 0.9 + 0.3) * speed * 0.8; vel[i * 3 + 2] = Math.sin(a) * speed * u;
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color, size, transparent: true, opacity: 1, blending: ADD, depthWrite: false, fog: false, sizeAttenuation: true });
    const pts = new THREE.Points(g, mat);
    pts.frustumCulled = false;
    this._add(pts, life, (k, dt) => {
      for (let i = 0; i < n; i++) {
        vel[i * 3 + 1] -= gravity * dt;
        pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      }
      g.attributes.position.needsUpdate = true;
      mat.opacity = 1 - k;
    });
  }

  // 위로 솟는 빛기둥 (레벨 업, 부활)
  pillar(x, z, { color = '#ffd86a', rad = 1.2, height = 7, life = 1.1 } = {}) {
    const geo = cached('pillar', () => { const g = new THREE.CylinderGeometry(1, 1, 1, 20, 1, true); g.translate(0, 0.5, 0); return g; });
    const mat = basic(color, 0.6);
    const m = new THREE.Mesh(geo, mat);
    const y = Math.max(groundAt(x, z), 0);
    m.position.set(x, y, z);
    this._add(m, life, (k) => { m.scale.set(rad * (1 - 0.5 * k), height * Math.min(1, k * 3), rad * (1 - 0.5 * k)); mat.opacity = 0.6 * (1 - k); });
    this.ring(x, z, { rad: rad * 3.2, color, life: 0.7 });
    this.sparks(x, y + 1, z, { color, n: 16, speed: 6, life: 0.9, gravity: 2, size: 0.3 });
  }

  // 번개
  lightning(x, z, { color = '#fff48a', rad = 4.5 } = {}) {
    const y0 = Math.max(groundAt(x, z), 0);
    const pts = [];
    let px = x, pz = z;
    for (let i = 0; i <= 8; i++) {
      const yy = y0 + (i / 8) * 22;
      pts.push(new THREE.Vector3(px, yy, pz));
      px = x + (Math.random() - 0.5) * 2.4 * (i / 8 + 0.2); pz = z + (Math.random() - 0.5) * 2.4 * (i / 8 + 0.2);
    }
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.22, 5, false);
    const mat = basic(color, 1, { side: THREE.FrontSide });
    const m = new THREE.Mesh(geo, mat);
    m.userData.ownGeo = true;
    this._add(m, 0.24, (k) => { mat.opacity = 1 - k; });
    this.ring(x, z, { rad, color, life: 0.4 });
    this.burst(x, y0 + 0.8, z, { rad: rad * 0.55, color, life: 0.25 });
  }

  // 화살비: 원 안에 화살이 떨어진다
  rain(x, z, rad, dur, color = '#d8ffc0') {
    const geo = cached('rainArrow', () => new THREE.CylinderGeometry(0.035, 0.035, 1.6, 4));
    let acc = 0;
    this._add(null, dur, (k, dt) => {
      acc += dt;
      while (acc > 0.045) {
        acc -= 0.045;
        const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * rad;
        const ax = x + Math.cos(a) * r, az = z + Math.sin(a) * r, gy = Math.max(groundAt(ax, az), 0);
        const mat = basic(color, 0.95, { side: THREE.FrontSide });
        const m = new THREE.Mesh(geo, mat);
        m.position.set(ax + 1.2, gy + 9, az);
        m.rotation.z = 0.13;
        this._add(m, 0.2, (kk) => { m.position.set(ax + 1.2 * (1 - kk), gy + 9 * (1 - kk), az); }, () => {
          if (Math.random() < 0.35) this.sparks(ax, gy + 0.2, az, { color, n: 3, speed: 2.5, life: 0.2, size: 0.16 });
        });
      }
    });
  }

  // 연기 (은신, 축지)
  smoke(x, y, z, { color = '#8a7aa8', n = 10, life = 0.6 } = {}) {
    const geo = cached('sphereLow', () => new THREE.SphereGeometry(1, 7, 5));
    for (let i = 0; i < n; i++) {
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5, depthWrite: false });
      const m = new THREE.Mesh(geo, mat);
      const a = Math.random() * Math.PI * 2, r = Math.random() * 0.7;
      const vx = Math.cos(a) * (0.6 + Math.random()), vz = Math.sin(a) * (0.6 + Math.random()), vy = 0.6 + Math.random() * 1.4;
      m.position.set(x + Math.cos(a) * r, y + 0.3 + Math.random() * 1.3, z + Math.sin(a) * r);
      const s0 = 0.25 + Math.random() * 0.3;
      this._add(m, life * (0.7 + Math.random() * 0.6), (k, dt) => {
        m.position.x += vx * dt; m.position.y += vy * dt; m.position.z += vz * dt;
        m.scale.setScalar(s0 * (1 + 1.8 * k)); mat.opacity = 0.5 * (1 - k);
      });
    }
  }

  // ---------------------------------------------------------- 투사체
  // kind: 'arrow' | 'fireball' | 'bolt' | 'orb'.  hostile: 몬스터가 쏜 것(플레이어에게 맞는다)
  projectile({ x, y, z, yaw, speed, range, rad = 0.6, kind = 'bolt', color = '#ffffff', pierce = false, explode = 0, hostile = false, big = false }) {
    const g = new THREE.Group();
    const dirX = Math.sin(yaw), dirZ = Math.cos(yaw);
    let head;
    if (kind === 'arrow') {
      const shaft = new THREE.Mesh(cached('arrowShaft', () => { const s = new THREE.CylinderGeometry(0.03, 0.03, 1.3, 5); s.rotateX(Math.PI / 2); return s; }),
        new THREE.MeshBasicMaterial({ color: '#e8d8b0' }));
      g.add(shaft);
      head = new THREE.Mesh(cached('trail', () => { const p = new THREE.PlaneGeometry(0.16, 3.2); p.rotateX(Math.PI / 2); p.translate(0, 0, -1.6); return p; }), basic(color, big ? 0.9 : 0.55));
      if (big) { head.scale.set(3.2, 1, 1.6); shaft.scale.set(2, 2, 1.4); }
      g.add(head);
      const h2 = head.clone(); h2.rotation.z = Math.PI / 2; g.add(h2);
    } else {
      const s = kind === 'fireball' ? 0.5 : kind === 'orb' ? Math.max(0.35, rad * 0.6) : 0.3;
      head = new THREE.Mesh(cached('sphere', () => new THREE.SphereGeometry(1, 12, 8)), basic(color, 0.95, { side: THREE.FrontSide }));
      head.scale.setScalar(s);
      g.add(head);
      const core = new THREE.Mesh(cached('sphere', () => new THREE.SphereGeometry(1, 12, 8)), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
      core.scale.setScalar(s * 0.5);
      g.add(core);
      const tail = new THREE.Mesh(cached('trail', () => { const p = new THREE.PlaneGeometry(0.16, 3.2); p.rotateX(Math.PI / 2); p.translate(0, 0, -1.6); return p; }), basic(color, 0.5));
      tail.scale.set(s * 5, 1, 0.9);
      g.add(tail);
      const t2 = tail.clone(); t2.rotation.z = Math.PI / 2; g.add(t2);
    }
    g.position.set(x, y, z);
    g.rotation.y = yaw;
    let traveled = 0;
    const hitSet = new Set();
    const self = this;
    const impact = (px, py, pz) => {
      if (explode > 0) { self.burst(px, py, pz, { rad: explode * 0.8, color, life: 0.32 }); self.ring(px, pz, { rad: explode, color, life: 0.4 }); }
      self.sparks(px, py, pz, { color, n: explode > 0 ? 14 : 7, speed: explode > 0 ? 7 : 4.5 });
      if (self.onImpact) self.onImpact(px, py, pz, explode > 0);
    };
    this._add(g, 0, (k, dt) => {
      const step = speed * dt;
      traveled += step;
      g.position.x += dirX * step; g.position.z += dirZ * step;
      const gy = Math.max(groundAt(g.position.x, g.position.z), 0) + 1.15;
      g.position.y += (gy - g.position.y) * Math.min(1, dt * 10);
      if (kind !== 'arrow') head.scale.setScalar(head.scale.x * (1 + Math.sin(traveled * 3) * 0.02));
      if (self.findHit) {
        const ent = self.findHit(g.position.x, g.position.z, rad, hostile, hitSet);
        if (ent) {
          hitSet.add(ent);
          impact(g.position.x, g.position.y, g.position.z);
          if (!pierce) return false;
        }
      }
      if (traveled >= range) { if (explode > 0) impact(g.position.x, g.position.y, g.position.z); return false; }
      return true;
    });
  }

  // ---------------------------------------------------------- 예고 장판
  // shape: { shape:'arc'|'circle'|'rect', ... }  (x,z): 원점, yaw: 방향. dur: 차오르는 시간
  telegraph(shape, x, z, yaw, dur, color = '#ff4a3a', strength = 1) {
    let geo;
    if (shape.shape === 'circle') {
      const r = shape.rad;
      geo = decalGeometry(28, 5, (u, v) => { const a = u * Math.PI * 2; return [Math.sin(a) * r * v, Math.cos(a) * r * v, v, v]; }, x, z, yaw);
    } else if (shape.shape === 'arc') {
      const r = shape.range, half = ((shape.angle || 90) * Math.PI) / 360;
      geo = decalGeometry(16, 5, (u, v) => { const a = (u * 2 - 1) * half; return [Math.sin(a) * r * v, Math.cos(a) * r * v, v, Math.max(v, Math.abs(u * 2 - 1) * (v > 0.05 ? 1 : 0))]; }, x, z, yaw);
    } else {
      const len = shape.len, back = shape.back || 0, w = shape.wid / 2;
      geo = decalGeometry(3, 12, (u, v) => [(u * 2 - 1) * w, -back + v * (len + back), v, Math.max(Math.abs(u * 2 - 1), Math.abs(v * 2 - 1))], x, z, yaw);
    }
    const mat = decalMaterial(color);
    const m = new THREE.Mesh(geo, mat);
    m.userData.ownGeo = true;
    m.renderOrder = 3;
    m.frustumCulled = false;
    const total = dur + 0.18;
    return this._add(m, total, (k, dt, e) => {
      const t = e.t;
      mat.uniforms.uProgress.value = Math.min(1, t / Math.max(0.05, dur));
      mat.uniforms.uAlpha.value = (t < dur ? Math.min(1, t / 0.12) : Math.max(0, 1 - (t - dur) / 0.18) * 1.6) * strength;
    });
  }
}

function disposeObj(obj) {
  obj.traverse((o) => {
    if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const m of ms) m.dispose(); }
    if (o.geometry && o.userData.ownGeo) o.geometry.dispose();
    if (o.isPoints && o.geometry) o.geometry.dispose();
  });
}

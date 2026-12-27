// 문파 마을의 장면: 지은 건물(한 덩어리), 짓는 자리, 펄럭이는 문장 깃발, 여닫는 목책문, 굴뚝 연기, 밀려오는 길목의 표시, 당산나무의 기운, 날아가는 살.
//   들판에서는 말뚝과 금줄만 두른 빈터(lot)가 보이고, 마을에 들어가면 같은 자리에 우리 마을이 선다
import * as THREE from 'three';
import { VIL, LANES, RING_R, levelOf, doneOf, RAID } from '@shared/gvil.js';
import { villageGroup, siteGroup, lotGroup, stoneTiger } from './build.js';
import { flagTexture } from './emblem.js';
import { makeToon, Builder, baseMaterial, outlineGeometry } from '../models/util.js';
import { propOutline } from '../models/propkit.js';
import { fadeMaterial } from '../engine/scatter.js';
import { Smoke } from '../engine/smoke.js';
void stoneTiger; void RAID;

const PI = Math.PI, { sin, cos, min, max, hypot, atan2 } = Math;
const mesh = (B, thick = 0.022) => { const g = new THREE.Group(), geo = B.build(), m = new THREE.Mesh(geo, fadeMaterial(baseMaterial())), l = new THREE.Mesh(outlineGeometry(geo), propOutline({ thick })); m.castShadow = m.receiveShadow = true; l.userData.outline = true; g.add(m, l); return g; };

// ---------------------------------------------------------------- 깃발
// 펄럭이는 천 하나를 여러 깃대가 나눠 쓴다(정점은 매 프레임 한 번만 셈한다)
class FlagCloth {
  constructor(w, h, seed) {
    this.w = w; this.h = h; this.t = seed; const nx = 9, ny = 14, g = (this.geo = new THREE.PlaneGeometry(w, h, nx, ny)); g.translate(0, -h / 2, 0); this.base = g.attributes.position.array.slice();
    const c = new Float32Array(g.attributes.position.count * 3).fill(1); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -h / 2, 0), h);
  }
  update(dt, wind) {
    this.t += dt * (0.8 + wind * 0.7); const P = this.geo.attributes.position, N = this.geo.attributes.normal, B = this.base, t = this.t;
    for (let i = 0; i < P.count; i++) { const x = B[i * 3], y = B[i * 3 + 1], k = -y / this.h, a = k * (0.16 + wind * 0.2), p1 = y * 2.1 + t * 3.1 + x * 0.8, p2 = x * 3.0 - t * 2.3 + y * 1.1; P.setXYZ(i, x + sin(t * 1.3 + y) * 0.05 * k, y + k * k * wind * 0.22, sin(p1) * a + sin(p2) * a * 0.5 + k * k * wind * 0.55); N.setXYZ(i, -cos(p2) * a * 1.5, -cos(p1) * a * 2.1, 1); }
    P.needsUpdate = N.needsUpdate = true;
  }
}
let poleGeo = null;
function pole(cl, h, tex) {
  if (!poleGeo) { const B = new Builder(); B.cyl(0.055, 0.075, 1, 8, '#6f4d34', { pos: [0, 0.5, 0] }); poleGeo = B.build(); }
  const g = new THREE.Group(), p = new THREE.Mesh(poleGeo, fadeMaterial(baseMaterial())); p.scale.y = h; p.castShadow = p.userData.flag = true; const B = new Builder(); B.tube([-cl.w / 2 - 0.14, h - 0.32, 0.05], [cl.w / 2 + 0.14, h - 0.32, 0.05], 0.035, 0.035, 6, '#6f4d34'); B.cone(0.1, 0.36, 8, '#f0c14b', { pos: [0, h + 0.14, 0] }); B.orb(0.09, '#d8402e', { pos: [0, h - 0.04, 0] }, 8, 6); for (const s of [-1, 1]) { B.orb(0.06, '#f0c14b', { pos: [s * (cl.w / 2 + 0.16), h - 0.32, 0.05] }, 7, 5); B.tube([s * (cl.w / 2 + 0.14), h - 0.34, 0.05], [s * (cl.w / 2 + 0.16), h - 0.9, 0.05], 0.022, 0.03, 5, '#d8402e'); }
  B.cyl(0.2, 0.26, 0.24, 9, '#a9a598', { pos: [0, 0.12, 0] }); const t = mesh(B, 0.014), f = new THREE.Mesh(cl.geo, new THREE.Object3D()); f.material = makeToon({ map: tex, side: THREE.DoubleSide, rim: 0.2 }); f.position.set(0, h - 0.34, 0.06); f.castShadow = true; f.userData.flag = true; g.add(p, t, f); g.flag = f; return g;
}

// ---------------------------------------------------------------- 목책문
function gate(k, lv) {
  const [gx, gz] = LANES[k].gate, a = atan2(gx, gz), g = new THREE.Group(), leaves = []; g.position.set(sin(a) * RING_R, 0, cos(a) * RING_R); g.rotation.y = a;
  for (const s of [-1, 1]) {
    const B = new Builder(), w = 2.66, h = 2.5, c = lv > 2 ? ['#8f3a2c', '#a5452f'] : ['#94683f', '#a97c50']; for (let i = 0; i < 6; i++) { const x = -s * (0.24 + i * 0.44); B.tube([x, 0.1, 0], [x, h + (i % 2) * 0.16, 0], 0.19, 0.18, 7, c[i % 2]); B.cone(0.18, 0.3, 7, '#c79a66', { pos: [x, h + (i % 2) * 0.16 + 0.14, 0] }); }
    for (const y of [0.6, 1.9]) B.box(w, 0.2, 0.12, lv > 1 ? '#4a4c56' : '#6c452b', { pos: [-s * w / 2, y, -0.2] }); B.beam([-s * 0.15, 0.6, -0.2], [-s * (w - 0.2), 1.9, -0.2], 0.16, 0.1, '#6c452b'); if (lv > 1) for (let i = 0; i < 6; i++) for (const y of [0.6, 1.9]) B.orb(0.05, lv > 2 ? '#f0c14b' : '#8a8f9c', { pos: [-s * (0.24 + i * 0.44), y, -0.27] }, 6, 4);
    const m = mesh(B); m.position.x = s * 2.82; m.userData = { s, y: 0, x: 0 }; g.add(m); leaves.push(m);
  }
  g.leaves = leaves; g.k = k; g.a = a; g.shake = 0; g.open = 1; g.fall = 0; return g;
}

// ---------------------------------------------------------------- 요괴가 올 길목: 땅에 깔려 안쪽으로 흐르는 붉은 화살
function laneStrip(k) {
  const pts = LANES[k].pts, P = [], U = [], I = []; let d = 0; const L = [[0, ...pts[0]]]; for (let i = 1; i < pts.length; i++) { d += hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); L.push([d, ...pts[i]]); }
  const at = (s) => { let i = 1; while (i < L.length - 1 && L[i][0] < s) i++; const a = L[i - 1], b = L[i], u = (s - a[0]) / (b[0] - a[0]); return [a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, atan2(b[1] - a[1], b[2] - a[2])]; };
  const n = Math.ceil(d); for (let i = 0; i <= n; i++) { const s = (i / n) * (d - 3), [x, z, r] = at(s), w = 1.5; P.push(x + cos(r) * w, 0.14, z - sin(r) * w, x - cos(r) * w, 0.14, z + sin(r) * w); U.push(0, s, 1, s); if (i < n) { const q = i * 2; I.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, uniforms: { t: { value: 0 }, k: { value: 0 }, D: { value: d } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float t, k, D; varying vec2 u; void main(){ float x = abs(u.x - 0.5) * 2.0, v = fract((u.y + x * 1.1 - t * 5.0) / 3.4), a = smoothstep(0.0, 0.06, v) * smoothstep(0.36, 0.28, v) * smoothstep(1.0, 0.8, x), e = smoothstep(0.86, 0.94, x) * smoothstep(1.0, 0.96, x) * 0.6; float f = smoothstep(0.0, 6.0, u.y) * smoothstep(D - 3.0, D - 9.0, u.y); gl_FragColor = vec4(mix(vec3(1.0, 0.2, 0.12), vec3(1.0, 0.62, 0.3), a), (a * 0.8 + e + 0.07) * f * k); }' }));
  m.renderOrder = 3; m.visible = false; m.want = 0; return m;
}

export class VilScene {
  constructor(world) {
    this.world = world; this.root = new THREE.Group(); this.root.name = 'gvil'; this.root.position.set(VIL.x, VIL.h, VIL.z); this.root.updateMatrixWorld(true); world.scene.add(this.root);
    this.cloth = [new FlagCloth(1.25, 2.5, 0), new FlagCloth(1.25, 2.5, 7.3)]; this.gates = {}; this.lanes = {}; this.flags = []; this.key = this.siteKey = ''; this.t = 0; this.shots = []; this.on = false; this.lights = []; this.siteLights = [];
  }
  _dress(o) {
    o.traverse((m) => {
      if (!m.isMesh) return; if (m.userData.outline) { m.castShadow = m.receiveShadow = false; return; }
      if (m.userData.lamp) { if (!this.world.lamps.includes(m.material)) this.world.lamps.push(m.material); m.castShadow = false; return; }
      m.castShadow = true; m.receiveShadow = !m.userData.sway; if (!m.userData.flag) m.material = fadeMaterial(m.material);
    }); return o;
  }
  _add(o) { this._dress(o); this.root.add(o); o.updateMatrixWorld(true); return o; }
  _find(o) { const l = []; o.traverse((m) => { if (m.userData.lamp) l.push(...this.world.lights.find(m, !!m.userData.window)); }); return l; }
  _puff() { const S = this.smoke; if (!S) return; this.smoke = null; S.points.removeFromParent(); S.points.geometry.dispose(); S.mat.dispose(); }
  _drop(o) { if (!o) return; o.removeFromParent(); o.traverse((m) => { if (m.isMesh && !m.userData.flag) m.geometry.dispose(); }); }

  // 들판의 빈터
  lot(on) {
    if (on && !this.lotG) { this.lotG = this._add(lotGroup()); this.lotLights = this._find(this.lotG); }
    if (this.lotG) this.lotG.visible = on;
  }
  // V: 마을의 자료 | null(들판)
  show(V) {
    this.on = !!V; this.lot(!V); if (!V) { this._clear(); return; }
    const key = JSON.stringify([V.n, V.lv]); if (key !== this.key) { this.key = key; this._base(V); }
    const em = V.em.join(); if (em !== this.em) { this.em = em; const t = flagTexture(V.em); for (const f of this.flags) { f.flag.material.map = t; f.flag.material.needsUpdate = true; } }
    this._site(V); this._light();
  }
  _base(V) {
    this._drop(this.body); this._puff(); for (const f of this.flags) this._drop(f); this.flags = []; for (const k in this.gates) this._drop(this.gates[k]); this.gates = {};
    const g = (this.body = this._add(villageGroup(V))); this.lights = this._find(g); if (g.smoke.length) this.smoke = new Smoke(this.world.scene, g.smoke.map(([x, y, z]) => ({ x: x + VIL.x, y: y + VIL.h, z: z + VIL.z, *[Symbol.iterator]() { yield this.x; yield this.y; yield this.z; } })));
    const hall = levelOf(V, 'hall'), tex = flagTexture(V.em), put = (x, z, r, h, i) => { const p = pole(this.cloth[i % 2], h, tex); p.position.set(x, 0, z); p.rotation.y = r; this._add(p); this.flags.push(p); }; this.em = V.em.join();
    put(-2.6, 7.4, 0.15, 4.6, 0); if (hall) { put(-7.4, -15.2, 0.12, 5, 0); put(7.4, -15.2, -0.12, 5, 1); } if (hall > 1) { put(-4.7, 30.6, 0, 5.2, 1); put(4.7, 30.6, 0, 5.2, 0); } if (hall > 2) { put(-5.6, 14, 0.5, 4.8, 1); put(5.6, 14, -0.5, 4.8, 0); }
    const fl = levelOf(V, 'fence'); if (fl) for (const k of ['w', 'e', 'n']) this._add((this.gates[k] = gate(k, fl)));
  }
  // 짓는 자리: 모인 몫이 눈에 띄게 달라질 때만 다시 짓는다
  _site(V) {
    const on = V.on, d = doneOf(on), key = on ? [on.id, levelOf(V, on.id), Math.floor(d * 12), ...['w', 's', 'f'].map((k) => Math.floor(min(1, on.got[k] / on.need[k]) * 6))].join() : ''; if (key === this.siteKey) return; this.siteKey = key; this._drop(this.site); this.site = null; if (on) this.site = this._add(siteGroup(V, d));
  }
  _clear() { if (!this.key) return; this.key = this.siteKey = this.em = ''; this._drop(this.body); this._drop(this.site); this.body = this.site = null; this._puff(); for (const f of this.flags) this._drop(f); this.flags = []; for (const k in this.gates) this._drop(this.gates[k]); this.gates = {}; for (const m of Object.values(this.lanes)) m.visible = false; for (const s of this.shots) s.m.removeFromParent(); this.shots = []; this.lights = []; this._light(); }
  // 문 둘레처럼 등이 몰린 곳은 겹쳐서 하얗게 타지 않게, 가까이 있는 수만큼 나눈다
  _light() { const l = this.on ? this.lights : this.lotLights || []; this.world.lights.setGroup('gvil', l.map((a) => ({ ...a, s: (a.s ?? 1) * 0.92 / Math.sqrt(l.reduce((n, b) => n + (Math.hypot(a.x - b.x, a.z - b.z) < 9 ? 1 : 0), 0)) }))); }

  // ---------------------------------------------------------------- 야습
  // R: state.run.raid | null. 문은 야습 동안 닫혀 있다
  gateHit(k) { const g = this.gates[k]; if (g) g.shake = 1; return g; }
  lane(ks) { for (const k of Object.keys(LANES)) { let m = this.lanes[k]; const on = !!ks?.includes(k); if (on && !m) { m = this.lanes[k] = laneStrip(k); this.root.add(m); } if (m) m.want = on ? 1 : 0; } }
  // 망루와 쇠뇌에서 날아가는 살. from, to: 세계 자리, to() 는 맞을 때까지 따라간다
  shoot(from, to, sec, big) {
    const key = big ? 'bolt' : 'arrow'; this.geo ||= {}; if (!this.geo[key]) { const B = new Builder(), k = big ? 1.7 : 1; B.tube([0, 0, -0.55 * k], [0, 0, 0.5 * k], 0.022 * k, 0.018 * k, 5, '#caa36a'); B.cone(0.055 * k, 0.2 * k, 5, '#dfe6ee', { pos: [0, 0, 0.58 * k], rot: [PI / 2, 0, 0] }); for (let i = 0; i < 3; i++) B.box(0.012, 0.15 * k, 0.24 * k, i ? '#f4ecd8' : '#d8402e', { pos: [sin(i * 2.09) * 0.06 * k, cos(i * 2.09) * 0.06 * k, -0.46 * k], rot: [0, 0, -i * 2.09] }); this.geo[key] = B.build(); }
    const m = new THREE.Mesh(this.geo[key], baseMaterial()); this.world.scene.add(m); m.position.set(...from); this.shots.push({ m, from, to, t: 0, sec: max(0.12, sec), h: big ? 0.6 : 2.2 });
  }
  update(dt, cam, me, R) {
    this.t += dt; const c = cam.position, d = hypot(c.x - VIL.x, c.z - VIL.z), far = this.world.viewDist + 40; this.root.visible = d < far; if (!this.root.visible) return;
    if (this.smoke) this.smoke.points.visible = this.on;
    const near = d < 95; if (near !== this.near) { this.near = near; this.root.traverse((o) => { if (o.userData.outline) o.visible = near; }); }
    if (!this.on) return; const wind = 0.35 + (this.world.wx?.gust || 0) * 0.4 + (R ? 0.45 : 0); if (this.flags.length) { this.cloth[0].update(dt, wind); this.cloth[1].update(dt, wind); }
    for (const k in this.gates) {
      const g = this.gates[k], hp = R?.gates ? R.gates[k] : undefined, shut = R && hp !== undefined && hp > 0, broken = R && hp === 0, dx = me.x - VIL.x - g.position.x, dz = me.z - VIL.z - g.position.z, by = shut && hypot(dx, dz) < 2.4;
      g.open += ((shut && !by ? 0 : 1) - g.open) * min(1, dt * 6); g.fall += ((broken ? 1 : 0) - g.fall) * min(1, dt * (broken ? 7 : 4)); g.shake = max(0, g.shake - dt * 3.2);
      for (const m of g.leaves) { const s = m.userData.s; m.rotation.set(-g.fall * 1.42, s * g.open * 1.75 * (1 - g.fall) + sin(g.shake * 26 + s) * 0.07 * g.shake, 0, 'YXZ'); m.position.z = -g.fall * 0.3 - sin(g.shake * 20) * 0.12 * g.shake; }
    }
    for (const m of Object.values(this.lanes)) { const u = m.material.uniforms; u.t.value += dt; u.k.value += (m.want - u.k.value) * min(1, dt * 4); m.visible = u.k.value > 0.02; }
    this.shots = this.shots.filter((s) => { s.t += dt / s.sec; const u = min(1, s.t), b = s.to(), x = s.from[0] + (b[0] - s.from[0]) * u, z = s.from[2] + (b[2] - s.from[2]) * u, y = s.from[1] + (b[1] - s.from[1]) * u + sin(u * PI) * s.h, m = s.m; m.lookAt(x, y, z); if (hypot(x - m.position.x, y - m.position.y, z - m.position.z) > 1e-4) m.lookAt(x, y, z); m.position.set(x, y, z); if (u >= 1) m.removeFromParent(); return u < 1; });
  }
}

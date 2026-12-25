// 볼거리의 움직이는 그림: 등대의 빛줄기, 하늘에 뜬 연, 자라는 모래성, 손뼉 치는 물범, 타는 달집, 오르는 소원등, 울리는 종, 별고래의 넋, 떨어지는 별.
//   가까이 갔을 때 처음 만들고, 멀어지면 감춘다. 규칙은 shared/sights.js, 흐름은 ../sights.js
import * as THREE from 'three';
import { TAIL, PYRE, FLOE, WISH, WHALE, STRUCTURE_LIST } from '@shared/world.js';
import { castleTall, STAR_R, BELL_HZ, playSight } from '@shared/sights.js';
import { part, halo } from '../models/props.js';
import { createStructure } from '../models/structures.js';
import { BELL_X, BELL_R } from '../models/latesight.js';
import { Blaze } from './blaze.js';
import { groundAt } from './terrain.js';

const PI = Math.PI, TAU = PI * 2, rand = (a, b) => a + Math.random() * (b - a), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (t) => t * t * (3 - 2 * t);
const spot = (kind) => STRUCTURE_LIST.find((s) => s.kind === kind), far = (me, x, z) => Math.hypot(me.x - x, me.z - z);
const spin = (o, x, z) => [o.x + Math.cos(o.rot) * x + Math.sin(o.rot) * z, o.z - Math.sin(o.rot) * x + Math.cos(o.rot) * z];
export const WHALE_SEC = 15;
const PAPER = ['#e8503a', '#f6c83a', '#3a78d8', '#4aa86a', '#fbf3dc'];
const _v = new THREE.Vector3(), _w = new THREE.Vector3();

// ---------------------------------------------------------------- 연 네 가지. 사람마다 하나로 정해진다
function kiteMesh(v) {
  return part('skykite' + v, (B) => {
    const eye = (s, y, r) => { B.orb(r, '#ffffff', { pos: [s, y, 0.03], scale: [1, 1, 0.22] }, 12, 8); B.orb(r * 0.52, '#1f1a24', { pos: [s * 0.94, y - r * 0.1, 0.06], scale: [1, 1, 0.3] }, 10, 7); };
    if (v === 0) {      // 방패연
      B.box(1.7, 2.1, 0.03, '#fbf3dc', { pos: [0, 0, 0] }); B.box(1.72, 0.52, 0.04, PAPER[0], { pos: [0, 0.79, 0] }); B.box(1.72, 0.5, 0.04, PAPER[2], { pos: [0, -0.8, 0] }); B.add(new THREE.TorusGeometry(0.4, 0.05, 6, 26), '#2a2a34', { pos: [0, 0, 0.02] }); B.cyl(0.38, 0.38, 0.045, 22, '#bfe0f4', { pos: [0, 0, 0], rot: [PI / 2, 0, 0] });
      for (const s of [1, -1]) { B.box(2.62, 0.035, 0.03, '#c49a68', { pos: [0, 0, -0.03], rot: [0, 0, s * 0.89] }); B.box(0.3, 0.3, 0.05, PAPER[1], { pos: [s * 0.58, 0.79, 0], rot: [0, 0, PI / 4] }); }
    } else if (v === 1) {      // 가오리연
      B.box(1.5, 1.5, 0.03, PAPER[1], { pos: [0, 0, 0], rot: [0, 0, PI / 4] }); B.box(0.8, 0.8, 0.04, '#e87a2a', { pos: [0, 0.1, 0], rot: [0, 0, PI / 4] }); for (const s of [1, -1]) { eye(s * 0.3, 0.3, 0.17); B.box(0.5, 0.5, 0.03, PAPER[0], { pos: [s * 0.98, -0.06, 0], rot: [0, 0, PI / 4] }); }
      B.box(2.1, 0.035, 0.03, '#c49a68', { pos: [0, 0, -0.03] }); B.box(0.035, 2.1, 0.03, '#c49a68', { pos: [0, 0, -0.03] });
    } else if (v === 2) {      // 범 얼굴 연
      B.box(1.7, 1.7, 0.03, '#f59a38', { pos: [0, 0, 0] }); for (const s of [1, -1]) { B.orb(0.36, '#f59a38', { pos: [s * 0.7, 0.86, 0], scale: [1, 1, 0.08] }, 14, 9); B.orb(0.2, '#ffd8c0', { pos: [s * 0.7, 0.86, 0.02], scale: [1, 1, 0.1] }, 12, 8); eye(s * 0.38, 0.22, 0.23); for (const [x, y, r] of [[0.68, -0.1, 0.2], [0.7, -0.4, -0.1], [0.62, 0.62, -0.5]]) B.box(0.36, 0.09, 0.04, '#33211c', { pos: [s * x, y, 0], rot: [0, 0, s * r] }); }
      B.orb(0.52, '#fff0d8', { pos: [0, -0.36, 0.01], scale: [1.15, 0.74, 0.06] }, 16, 9); B.orb(0.13, '#d8584a', { pos: [0, -0.16, 0.05], scale: [1.2, 0.8, 0.4] }, 10, 7); for (const s of [1, -1]) B.box(0.2, 0.04, 0.045, '#33211c', { pos: [s * 0.1, -0.44, 0.02], rot: [0, 0, s * 0.4] }); for (const x of [-0.22, 0, 0.22]) B.box(0.08, 0.32, 0.04, '#33211c', { pos: [x, 0.7, 0] });
    } else {      // 까치연
      B.box(0.7, 1.5, 0.03, '#2a3044', { pos: [0, 0, 0] }); B.orb(0.36, '#2a3044', { pos: [0, 0.92, 0], scale: [1, 1, 0.1] }, 14, 9); B.cone(0.12, 0.34, 6, '#f6a83a', { pos: [0, 1.36, 0] }); B.box(0.5, 0.7, 0.04, '#ffffff', { pos: [0, -0.1, 0] });
      for (const s of [1, -1]) { B.box(1.1, 0.52, 0.03, '#2a3044', { pos: [s * 0.8, 0.22, 0], rot: [0, 0, s * 0.3] }); B.box(0.5, 0.2, 0.04, '#ffffff', { pos: [s * 1.0, 0.26, 0], rot: [0, 0, s * 0.3] }); eye(s * 0.14, 0.96, 0.08); }
    }
  });
}
// 바람에 나부끼는 종이 꼬리
class Tail {
  constructor(color, len) {
    this.n = 14; this.len = len; const g = this.geo = new THREE.BufferGeometry(), idx = [], col = new Float32Array((this.n + 1) * 6), a = new THREE.Color(color), b = new THREE.Color('#fbf3dc');
    for (let i = 0; i < this.n; i++) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } for (let i = 0; i <= this.n; i++) { const c = (i >> 1) % 2 ? b : a; col.set([c.r, c.g, c.b, c.r, c.g, c.b], i * 6); }
    this.p = new Float32Array((this.n + 1) * 6); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); this.mesh.frustumCulled = false;
  }
  set(t, x, y, ph) { for (let i = 0; i <= this.n; i++) { const u = i / this.n, w = 0.075 * (1 - u * 0.3), s = Math.sin(t * 5 - u * 7 + ph) * 0.28 * u, d = -u * this.len; this.p.set([x + s - w, y + d, Math.cos(t * 4 - u * 6 + ph) * 0.22 * u, x + s + w, y + d + s * 0.2, Math.cos(t * 4 - u * 6 + ph) * 0.22 * u], i * 6); } this.geo.attributes.position.needsUpdate = true; }
  dispose() { this.geo.dispose(); this.mesh.material.dispose(); }
}
class SkyKite {
  constructor(scene, v) {
    this.g = new THREE.Group(); this.body = kiteMesh(v); this.tails = v === 1 ? [new Tail(PAPER[0], 3.6)] : [new Tail(PAPER[v === 3 ? 2 : 0], 2.6), new Tail(PAPER[v === 0 ? 2 : 1], 2.6)]; this.g.add(this.body, ...this.tails.map((t) => t.mesh));
    this.pts = new Float32Array(17 * 3); this.lg = new THREE.BufferGeometry(); this.lg.setAttribute('position', new THREE.BufferAttribute(this.pts, 3)); this.line = new THREE.Line(this.lg, new THREE.LineBasicMaterial({ color: '#fffdf2', transparent: true, opacity: 0.8 })); this.line.frustumCulled = false;
    scene.add(this.g, this.line); this.h = 4; this.want = 40; this.t = rand(0, 20); this.sag = 0.4; this.drop = 0;
  }
  // x, y, z: 줄을 쥔 손. yaw: 바람이 가는 쪽
  update(dt, x, y, z, yaw, pull = 0.5) {
    const t = this.t += dt; this.h += (this.want - this.h) * Math.min(1, dt * 2.2); this.sag += ((1 - pull) * 0.7 + 0.12 - this.sag) * Math.min(1, dt * 3);
    const D = 8 + this.h * 0.12, e = 0.46 + Math.min(0.08, this.h * 0.0004) + Math.sin(t * 0.7) * 0.03, a = yaw + Math.sin(t * 0.43) * 0.12 + Math.sin(t * 1.3) * 0.03; if (this.drop) this.drop += dt;
    const kx = x + Math.sin(a) * Math.cos(e) * D, ky = y + Math.sin(e) * D - this.drop * this.drop * 2.4, kz = z + Math.cos(a) * Math.cos(e) * D;
    this.g.position.set(kx, ky, kz); this.g.scale.setScalar(0.92 + this.h * 0.0052); this.g.rotation.set(-0.3 - (1 - pull) * 0.25 + this.drop * 1.2, a + PI, Math.sin(t * 1.9) * 0.16 + Math.sin(t * 0.8) * 0.1, 'YXZ');
    this.tails.forEach((q, i) => q.set(t, this.tails.length > 1 ? (i ? 0.55 : -0.55) : 0, -1.02, i * 1.7));
    this.line.visible = !this.drop; for (let i = 0; i <= 16; i++) { const u = i / 16; this.pts.set([x + (kx - x) * u, y + (ky - y) * u - Math.sin(u * PI) * this.sag * D * 0.12, z + (kz - z) * u], i * 3); } this.lg.attributes.position.needsUpdate = true;
  }
  dispose() { this.g.removeFromParent(); this.line.removeFromParent(); this.lg.dispose(); this.line.material.dispose(); for (const t of this.tails) t.dispose(); }
}

// ---------------------------------------------------------------- 하늘로 오르는 소원등
const lampMesh = () => part('skylamp', (B, G) => {
  G.lathe([[0.2, 0], [0.34, 0.18], [0.4, 0.48], [0.33, 0.76], [0.14, 0.88], [0.001, 0.9]], 14, '#ffb45e', { color2: '#fff0c0' }); B.add(new THREE.TorusGeometry(0.215, 0.026, 6, 18), '#8c6242', { pos: [0, 0, 0], rot: [PI / 2, 0, 0] });
  for (let i = 0; i < 6; i++) { const q = (i / 6) * TAU; B.tube([Math.cos(q) * 0.215, 0.02, Math.sin(q) * 0.215], [Math.cos(q) * 0.405, 0.48, Math.sin(q) * 0.405], 0.01, 0.01, 4, '#c98a4a'); } B.box(0.09, 0.34, 0.01, '#e8503a', { pos: [0, -0.18, 0] }); G.cone(0.07, 0.2, 7, '#fff6d8', { pos: [0, 0.12, 0] });
}, false);

// ---------------------------------------------------------------- 별고래의 넋: 별빛으로 된 몸. 꼬리로 갈수록 크게 굽이친다
function whaleMesh() {
  const P = [], N = [], I = [], S = 28, H = 40, put = (fn, s, h) => { const o = P.length / 3; for (let j = 0; j <= h; j++) for (let i = 0; i <= s; i++) { const e = 1e-3, u = i / s, v = j / h, p = fn(u, v), a = fn(u + e, v), b = fn(u, Math.min(1, v + e)); _v.set(a[0] - p[0], a[1] - p[1], a[2] - p[2]); _w.set(b[0] - p[0], b[1] - p[1], b[2] - p[2]); if (v + e > 1) { const c = fn(u, v - e); _w.set(p[0] - c[0], p[1] - c[1], p[2] - c[2]); } _v.cross(_w).normalize(); P.push(...p); N.push(_v.x, _v.y, _v.z); } for (let j = 0; j < h; j++) for (let i = 0; i < s; i++) { const k = o + j * (s + 1) + i; I.push(k, k + s + 1, k + 1, k + 1, k + s + 1, k + s + 2); } };
  const R = (v) => { const a = clamp(v / 0.2), b = clamp((v - 0.36) / 0.64); return 2.5 * Math.sqrt(1 - (1 - a) * (1 - a)) * (1 - 0.92 * Math.pow(b, 1.35)) + 0.02; };
  put((u, v) => { const a = u * TAU, r = R(v), s = Math.sin(a); return [Math.cos(a) * r, (s < 0 ? s * 0.92 : s * 0.78) * r + v * v * 0.6, 8.6 - v * 17.6]; }, S, H);      // 몸: 머리는 뭉툭하고 꼬리자루는 가늘다
  for (const q of [1, -1]) {
    put((u, v) => { const a = u * TAU, w = Math.sin(Math.pow(v, 0.7) * PI) * 0.85 + 0.05; return [q * (1.9 + v * 4.2), -1.0 - v * 1.5 + Math.sin(a) * 0.16 * (1 - v), 3.4 - v * 2.6 + Math.cos(a) * w]; }, 12, 12);                  // 앞지느러미
    put((u, v) => { const a = u * TAU, w = (1 - v) * 1.0 + 0.08; return [q * v * 3.3, 0.62 + Math.sin(a) * 0.12 * (1 - v), -8.7 - Math.pow(v, 1.6) * 2.2 + Math.cos(a) * w + (1 - v) * 0.5]; }, 10, 12);                             // 꼬리
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I);
  const mat = new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, k: { value: 0 } },
    vertexShader: `uniform float t; varying vec3 vN; varying vec3 vP; varying vec3 vV; void main() { vec3 p = position; float w = smoothstep(4.0, -10.0, p.z); p.y += sin(p.z * 0.32 + t * 1.5) * (0.25 + 1.5 * w * w); p.x += sin(p.z * 0.2 + t * 0.7) * 0.3;
      if (abs(position.x) > 2.0 && position.z > -4.0) p.y += sin(t * 1.5 + 0.8) * (abs(position.x) - 2.0) * 0.32;
      vP = position; vN = normalize(mat3(modelMatrix) * normal); vec4 q = modelMatrix * vec4(p, 1.0); vV = normalize(cameraPosition - q.xyz); gl_Position = projectionMatrix * viewMatrix * q; }`,
    fragmentShader: `uniform float t; uniform float k; varying vec3 vN; varying vec3 vP; varying vec3 vV; float h(vec3 p) { return fract(sin(dot(p, vec3(12.9, 78.2, 37.7))) * 43758.5); }
      void main() { float f = 1.0 - abs(dot(normalize(vN), vV)), rim = pow(f, 2.2); vec3 c = mix(vec3(0.05, 0.12, 0.5), vec3(0.2, 0.1, 0.55), smoothstep(-8.0, 8.0, vP.z));
        vec3 q = vP * 1.9, i = floor(q), r = fract(q) - 0.5; float s = h(i), st = step(0.8, s) * smoothstep(0.24, 0.02, length(r + 0.3 * (vec3(h(i + 3.0), h(i + 5.0), h(i + 9.0)) - 0.5))) * (0.6 + 0.4 * sin(t * 4.0 + s * 80.0));
        float belly = smoothstep(-0.2, -1.4, vP.y) * smoothstep(-2.0, 2.0, vP.z) * step(abs(vP.x), 2.3); c = mix(c, vec3(0.42, 0.55, 0.95) * (0.62 + 0.38 * step(0.0, sin(vP.x * 10.0))), belly * 0.8);
        vec2 e = vec2(vP.y - 0.3, vP.z - 5.6); float eye = step(1.2, abs(vP.x)) * step(abs(vP.x), 2.7), el = length(e); c = mix(c, vec3(1.0, 0.86, 0.45), eye * smoothstep(0.42, 0.36, el)); c = mix(c, vec3(0.04, 0.03, 0.12), eye * smoothstep(0.24, 0.2, el));
        c += vec3(0.25, 0.5, 0.95) * rim * 0.95 + vec3(0.85, 0.92, 1.0) * st * 0.8; gl_FragColor = vec4(c, (0.8 + 0.2 * rim) * k);
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 7; return m;
}

export class SightFx {
  constructor(game) { this.game = game; this.scene = game.world.scene; this.t = 0; this.kites = new Map(); this.lamps = []; this.stars = []; this.fish = []; this.pulses = []; this.made = {}; this.lampT = 0; this.sparkT = 0; }
  _make(k, fn) { return (this.made[k] ||= fn()); }

  // ---- 등대: 둥근 불빛과 바다를 도는 두 갈래 빛줄기
  _light(dt, me, on) {
    const near = far(me, ...TAIL.light) < 210; if (!near || !on) { if (this.made.light) this.made.light.g.visible = false; return; }
    const L = this._make('light', () => {
      const s = spot('taillight'), [x, z] = spin(s, 4.55, 0), y = groundAt(s.x, s.z) + 9.62, g = new THREE.Group(); g.position.set(x, y, z);
      const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: 'varying float v; varying vec3 n; varying vec3 e; void main() { v = uv.y; vec4 q = modelMatrix * vec4(position, 1.0); n = normalize(mat3(modelMatrix) * normal); e = normalize(cameraPosition - q.xyz); gl_Position = projectionMatrix * viewMatrix * q; }',
        fragmentShader: 'uniform float k; varying float v; varying vec3 n; varying vec3 e; void main() { float a = pow(v, 1.7) * pow(abs(dot(normalize(n), e)), 1.6) * 0.34; gl_FragColor = vec4(vec3(1.0, 0.86, 0.52) * a * k, 1.0);\n#include <colorspace_fragment>\n}' });
      const geo = new THREE.ConeGeometry(5, 88, 26, 1, true).translate(0, -44, 0).rotateX(-PI / 2 + 0.03), beams = new THREE.Group(); for (const r of [0, PI]) { const m = new THREE.Mesh(geo, mat); m.rotation.y = r; m.frustumCulled = false; m.renderOrder = 6; beams.add(m); }
      const h = halo(3.4, '#ffd88a', 0.95); h.rotation.set(0, 0, 0); h.position.set(0, 0, 0); h.renderOrder = 7; g.add(beams, h); this.scene.add(g); return { g, beams, h, mat, k: 0 };
    });
    L.g.visible = true; L.k = Math.min(1, L.k + dt * 0.6); L.mat.uniforms.k.value = L.k; L.beams.rotation.y += dt * 0.42; L.h.quaternion.copy(this.game.world.camera.quaternion); L.h.material.opacity = 0.9 * L.k; L.h.scale.setScalar(1 + 0.05 * Math.sin(this.t * 7));
  }
  lampOn() { const L = this.made.light; if (L) L.k = 0; const s = spot('taillight'), [x, z] = spin(s, 4.55, 0), y = groundAt(s.x, s.z) + 9.6; this.game.fx.sparks(x, y, z, { color: '#ffd76a', n: 26, speed: 6, life: 0.7 }); this.game.fx.glints(x, y, z, { color: '#fff3b0', n: 16, rad: 1.6, life: 1.2 }); }

  // ---- 연
  kiteOn(ent, v) { this.kiteOff(ent.id, true); this.kites.set(ent.id, { k: new SkyKite(this.scene, v), ent, yaw: ent.isMe ? ent.r : playSight('kite').x > ent.x ? 0.6 : -0.4, own: ent.isMe }); }
  kiteOff(id, now) { const q = this.kites.get(id); if (!q) return; if (now) { q.k.dispose(); this.kites.delete(id); } else if (!q.end) { q.end = 1.1; q.k.want = 0; } }
  kiteSnap(id) { const q = this.kites.get(id); if (q) { q.k.drop = 0.01; q.end = 2.4; } }

  // ---- 모래성: 높이에 따라 자란다
  castle(n, now) { this.tall = castleTall(n); if (now) this.tallNow = this.tall; }
  _castle(dt) {
    const o = this.game.scatter?.marks?.castle; if (!o || this.tall === undefined) return; this.tallNow ??= this.tall; if (Math.abs(this.tall - this.tallNow) < 0.0005 && this.tallSet === this.tallNow) return;
    this.tallNow += (this.tall - this.tallNow) * Math.min(1, dt * 2.4); if (Math.abs(this.tall - this.tallNow) < 0.002) this.tallNow = this.tall; const k = this.tallNow, s = this.castle0 ||= o.scale.x; o.scale.set(s * (0.7 + 0.3 * k), s * (0.3 + 0.7 * k), s * (0.7 + 0.3 * k)); this.tallSet = this.tallNow;
  }

  // ---- 물범: 바위마다 세 마리. 물고기를 주면 손뼉을 치며 까딱인다
  _seals(dt, me) {
    const near = far(me, ...FLOE.rock) < 90; if (!near) { for (const s of this.made.seals || []) s.g.visible = false; return; }
    const L = this._make('seals', () => STRUCTURE_LIST.filter((s) => s.kind === 'sealrock').flatMap((r, q) => [0, 1, 2].map((v) => { const g = createStructure('sealpup:' + v); g.traverse((o) => { if (o.isMesh && !o.userData.outline) o.castShadow = true; }); g.position.set(r.x, Math.max(groundAt(r.x, r.z) - 0.05, -0.2), r.z); g.rotation.y = r.rot; g.scale.setScalar(r.s || 1); this.scene.add(g); return { g, v, y: g.position.y, joy: 0, t: rand(0, 9), main: q === 0 }; })));
    for (const s of L) { s.g.visible = true; s.t += dt; s.joy = Math.max(0, s.joy - dt); const j = Math.min(1, s.joy), h = Math.abs(Math.sin(s.t * 8 + s.v)) * 0.22 * j; s.g.position.y = s.y + h; s.g.rotation.x = Math.sin(s.t * 1.1 + s.v * 2) * 0.012 + Math.sin(s.t * 16) * 0.035 * j; s.g.rotation.z = Math.sin(s.t * 0.8 + s.v) * 0.012; }
  }
  feed(ent, sfx) {
    const L = (this.made.seals || []).filter((s) => s.main), [x, z] = FLOE.rock, y = groundAt(x, z) + 2.4, m = part('thrownfish', (B) => { B.orb(0.16, '#9fb6c8', { pos: [0, 0, 0], scale: [0.55, 0.7, 1.9], color2: '#eef4f8' }, 10, 8); B.cone(0.14, 0.2, 4, '#86a8c4', { pos: [0, 0, -0.36], rot: [PI / 2, 0, 0], scale: [0.35, 1, 1] }); });
    this.scene.add(m); this.fish.push({ m, t: 0, x0: ent.x, y0: ent.y + 1.4, z0: ent.z, x1: x, y1: y, z1: z, end: () => { this.game.fx.plash(x, z, { size: 0.6, y: y - 0.6 }); this.game.fx.glints(x, y, z, { color: '#ffd0e0', n: 14, rad: 1.8, life: 1.2, rise: 1.6 }); for (const s of L) s.joy = 4.2; sfx.play('sealbark'); setTimeout(() => sfx.play('sealclap'), 420); } });
  }

  // ---- 달집: 여섯 번 바치면 타오른다
  _pyre(dt, me, on) {
    const [x, z] = PYRE, near = far(me, x, z) < 120; if (!near || !on) { if (this.made.pyre) for (const m of this.made.pyre.list) m.visible = false; return; }
    const B = this._make('pyre', () => { const y = groundAt(x, z); return new Blaze(this.scene, [{ x, y: y + 1.6, z, s: 2.3 }, { x: x + 1.5, y: y + 0.2, z: z + 1.2, s: 1.35 }, { x: x - 1.6, y: y + 0.3, z: z + 0.9, s: 1.2 }, { x: x + 0.3, y: y + 0.2, z: z - 1.7, s: 1.3 }, { x: x - 0.7, y: y + 4.2, z: z + 0.4, s: 1.1 }]); });
    B.update(dt, me, 120); if ((this.sparkT -= dt) < 0) { this.sparkT = 0.12; const y = groundAt(x, z); this.game.fx.sparks(x + rand(-1.4, 1.4), y + rand(4, 9), z + rand(-1.4, 1.4), { color: '#ffb04a', n: 3, speed: 2.4, life: 1.1, size: 0.12, gravity: -3, up: 1 }); if (Math.random() < 0.35) this.game.fx.smoke(x, y + 10.5, z, { n: 1, life: 2.4, size: 2.2, color: '#5a4a52' }); }
  }
  offer(ent) { const [x, z] = PYRE, y = groundAt(x, z); this.game.fx.flames(x, y + 1.2, z, { n: 14, rad: 1.6, size: 1.6, speed: 2.4, life: 0.8 }); this.game.fx.sparks(x, y + 2, z, { color: '#ffb04a', n: 20, speed: 5, life: 0.8 }); ent?.model?.play?.('e_deepbow', 2.2); }

  // ---- 소원등
  launch(x, y, z, sway = 1) { if (this.lamps.length > 26) { const o = this.lamps.shift(); o.m.removeFromParent(); } const m = lampMesh(); m.position.set(x, y, z); this.scene.add(m); this.lamps.push({ m, t: 0, x, y, z, ph: rand(0, TAU), v: rand(0.75, 1.15), s: rand(0.85, 1.15), sway }); }
  _lamps(dt, me) {
    const [x, z] = WISH.tree, near = far(me, x, z) < 80; if (near && (this.lampT -= dt) < 0) { this.lampT = rand(3.2, 6); const a = rand(0, TAU), r = rand(4, 11); this.launch(x + Math.sin(a) * r, groundAt(x, z) + rand(2, 4), z + Math.cos(a) * r); }
    for (let i = this.lamps.length - 1; i >= 0; i--) { const L = this.lamps[i]; L.t += dt; const u = L.t / 34, y = L.y + L.t * L.v * (0.6 + Math.min(1, L.t * 0.3)); L.m.position.set(L.x + Math.sin(L.t * 0.4 + L.ph) * 1.4 * L.sway + L.t * 0.16, y, L.z + Math.cos(L.t * 0.33 + L.ph) * 1.2 * L.sway); L.m.rotation.set(Math.sin(L.t + L.ph) * 0.08, L.t * 0.2, Math.cos(L.t * 0.9 + L.ph) * 0.08); L.m.scale.setScalar(L.s * Math.min(1, L.t * 2) * (1 - ease(clamp((u - 0.8) / 0.2)))); if (u >= 1) { L.m.removeFromParent(); this.lamps.splice(i, 1); } }
  }

  // ---- 별종
  bellAt(i) { const s = this.bell0 ||= spot('starbells'), h = BELL_R[i] * 2.35, [x, z] = spin(s, BELL_X[i], 0); return [x, groundAt(s.x, s.z) + 3.72 - h * 0.55, z, BELL_R[i]]; }
  chime(i, good = true) {
    const me = this.game.ents.me, [x, y, z, r] = this.bellAt(i); if (!me || far(me, x, z) > 70) return; const c = ['#ffd76a', '#ff9ac0', '#8fd8ff', '#b49aff', '#9af0c0'][i];
    this.game.fx.ringBB(x, y, z, { color: c, size: r * 5.5, life: 0.6 }); this.game.fx.ringBB(x, y, z, { color: '#ffffff', size: r * 3.4, life: 0.42, delay: 0.08 }); this.game.fx.glints(x, y, z, { color: c, n: good ? 9 : 3, rad: r * 1.5, life: 0.9, rise: 1.3 });
    const h = halo(r * 2.4, c, 0.9); h.rotation.set(0, 0, 0); h.position.set(x, y, z + 0.1); this.scene.add(h); this.pulses.push({ h, t: 0 }); if (this.pulses.length > 8) { const o = this.pulses.shift(); o.h.removeFromParent(); }
    this.game.sfx.bell(BELL_HZ[i], clamp(1.1 - far(me, x, z) / 60, 0.1, 1));
  }

  // ---- 별고래
  // 뼈에서 일어나 하늘로 오르며 한 바퀴 돈다. WHALE_SEC 초
  whaleAt(u) { const a = -0.62 + u * 3.3, r = 19 + 14 * ease(clamp((u - 0.5) / 0.5)), y = groundAt(WHALE.x, WHALE.z); return [WHALE.x + 34 - Math.cos(a) * r, y + 1 + 13 * ease(clamp(u * 3)) + 26 * ease(clamp((u - 0.55) / 0.45)), WHALE.z + 20 - Math.sin(a) * r]; }
  whale() { this._make('whale', () => { const m = whaleMesh(); m.visible = false; this.scene.add(m); return m; }); if (!(this.whaleT > 0 && this.whaleT < WHALE_SEC - 3)) { this.whaleT = 0.001; this.game.sfx.play('whalesong'); } }
  _whale(dt) {
    const m = this.made.whale; if (!m || !this.whaleT) return; const u = (this.whaleT += dt) / WHALE_SEC; if (u >= 1) { this.whaleT = 0; m.visible = false; return; }
    const A = this.whaleAt(u), C = this.whaleAt(u + 0.012); m.visible = true; m.position.set(...A); m.lookAt(...C); m.rotateZ(-0.22 * Math.sin(u * PI)); m.material.uniforms.t.value += dt; m.material.uniforms.k.value = Math.min(1, u * 7) * Math.min(1, (1 - u) * 5);
    if ((this.dropT = (this.dropT || 0) - dt) < 0) { this.dropT = 0.09; this.game.fx.glints(A[0] + rand(-2, 2), A[1] - 1.4, A[2] + rand(-2, 2), { color: Math.random() < 0.5 ? '#a8d0ff' : '#ffe9a8', n: 2, rad: 2.2, life: 1.7, rise: -1.6, size: 0.4 }); }
  }

  // ---- 별똥별: 떨어질 자리를 먼저 비추고, 하늘에서 길게 긋는다. at: 닿는 때(ms, performance)
  star(x, z, at, lead) { this.stars.push({ x, z, at, lead: lead * 1000, shown: false, dx: rand(-9, 9), dz: rand(-14, -6) }); }
  _dropStar(s) { for (const o of [s.m, s.ring, s.beam]) o?.removeFromParent(); s.beam?.material.dispose(); s.h?.geometry.dispose(); }
  clearStars() { for (const s of this.stars) this._dropStar(s); this.stars.length = 0; }
  _stars() {
    const now = performance.now(); for (let i = this.stars.length - 1; i >= 0; i--) {
      const s = this.stars[i], left = s.at - now; if (left > s.lead) continue; const y = groundAt(s.x, s.z);
      if (!s.ring) { s.ring = halo(STAR_R * 1.15, '#ffd76a', 0.9); s.ring.position.set(s.x, y + 0.1, s.z); this.scene.add(s.ring); this.game.fx.telegraph({ shape: 'circle', rad: STAR_R }, s.x, s.z, 0, left / 1000, '#ffd24a'); s.m = part('fallstar', (B, G) => { G.orb(0.34, '#fff6d0', { pos: [0, 0, 0] }, 12, 9); for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; G.cone(0.17, 0.52, 4, '#ffd24a', { pos: [Math.sin(a) * 0.42, Math.cos(a) * 0.42, 0], rot: [0, 0, -a] }); } }, false); const h = halo(1.9, '#ffe9a0', 0.9); h.rotation.set(0, 0, 0); h.position.set(0, 0, 0); s.h = h; s.m.add(h); s.m.visible = false; this.scene.add(s.m); s.beam = new THREE.Mesh(this._make('beam', () => { const q = new THREE.CylinderGeometry(0.34, 0.5, 26, 12, 1, true).translate(0, 13, 0), n = q.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.fill(q.attributes.position.getY(i) < 1 ? 1 : 0, i * 3, i * 3 + 3); q.setAttribute('color', new THREE.BufferAttribute(c, 3)); return q; }), new THREE.MeshBasicMaterial({ color: '#ffd24a', vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); s.beam.position.set(s.x, y, s.z); this.scene.add(s.beam); }
      { const e = clamp(1 - left / s.lead); s.ring.material.opacity = 0.35 + 0.6 * e + 0.12 * Math.sin(now * 0.012); s.beam.material.opacity = left > 0 ? 0.12 + 0.75 * e * e : 0; s.beam.scale.set(0.5 + e, 1, 0.5 + e); } const u = clamp(1 - left / 1150); if (u > 0) { const q = 1 - u, p = [s.x + s.dx * q, y + 0.9 + 34 * q, s.z + s.dz * q]; s.m.visible = true; s.m.position.set(...p); s.m.rotation.z = now * 0.008; s.h.quaternion.copy(this.game.world.camera.quaternion); this.game.fx.glints(...p, { color: '#ffe9a0', n: 2, rad: 0.3, life: 0.5, rise: 0.2, size: 0.42 }); }
      if (left < -700) { this._dropStar(s); this.stars.splice(i, 1); }
    }
  }
  starHit(i, ok, list) { const [x, z] = list[i], y = groundAt(x, z), s = this.stars.find((o) => o.x === x && o.z === z); if (s) { this._dropStar(s); this.stars.splice(this.stars.indexOf(s), 1); } if (ok) { this.game.fx.glints(x, y + 1, z, { color: '#ffe27a', n: 20, rad: 1.2, life: 0.9, rise: 2.4 }); this.game.fx.ringBB(x, y + 1.1, z, { color: '#ffe27a', size: 4, life: 0.4 }); } else { this.game.fx.shards(x, y + 0.2, z, { color: '#ffe9a0', color2: '#b48aff', n: 9, speed: 4, size: 0.16 }); this.game.fx.dust(x, y, z, { n: 5, size: 0.5, speed: 2 }); } }

  update(dt, me, on) {
    const T = this.game.world, cq = T.camera.quaternion; this.t += dt;
    this._light(dt, me, on.lamp && T.night > 0.25); this._pyre(dt, me, on.fire); this._castle(dt); this._seals(dt, me); this._lamps(dt, me); this._whale(dt); this._stars();
    for (const [id, q] of this.kites) {
      const e = q.ent; if (q.end !== undefined && (q.end -= dt) <= 0 || !e.group?.parent && !e.isMe) { this.kiteOff(id, true); continue; } if (!q.own && q.end === undefined) q.k.want = Math.min(260, q.k.want + dt * 7);
      const b = e.model?.bones?.[e.model.rig?.index.handR]; if (b) b.getWorldPosition(_v); else _v.set(e.x, e.y + 1.3, e.z); q.k.update(dt, _v.x, _v.y, _v.z, q.yaw, q.pull ?? 0.6);
    }
    for (let i = this.fish.length - 1; i >= 0; i--) { const f = this.fish[i], u = clamp((f.t += dt) / 0.75); f.m.position.set(f.x0 + (f.x1 - f.x0) * u, f.y0 + (f.y1 - f.y0) * u + Math.sin(u * PI) * 2.6, f.z0 + (f.z1 - f.z0) * u); f.m.rotation.set(f.t * 9, Math.atan2(f.x1 - f.x0, f.z1 - f.z0), 0); if (u >= 1) { f.m.removeFromParent(); this.fish.splice(i, 1); f.end(); } }
    for (let i = this.pulses.length - 1; i >= 0; i--) { const p = this.pulses[i], u = (p.t += dt) / 0.7; p.h.quaternion.copy(cq); p.h.material.opacity = 0.9 * (1 - u) ** 2; p.h.scale.setScalar(1 + u * 0.8); if (u >= 1) { p.h.removeFromParent(); p.h.geometry.dispose(); p.h.material.dispose(); this.pulses.splice(i, 1); } }
  }
}

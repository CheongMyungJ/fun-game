// 무당이 세워 두거나 몸에 두르는 것: 신불(도는 불꽃), 짚 인형, 굿판, 꽂은 기와 기 사이의 금줄, 뽑은 기, 작두.
//   arts.js 가 자리(zone)와 몸(art) 소식을 넘겨준다
import * as THREE from 'three';
import { Builder, makeToon, shade } from '../models/util.js';
import { GODS, FLAGS } from '@shared/mudang.js';
import { groundAt } from '../engine/terrain.js';

const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a), cl = (x) => Math.max(0, Math.min(1, x)), sm = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const yAt = (x, z) => Math.max(groundAt(x, z), 0), CL = '#include <colorspace_fragment>';
const once = {}, geo = (k, make) => (once[k] ||= make());
export const FIVE = FLAGS.map((f) => f.color);

// ------------------------------------------------------------------ 바람을 타는 천. 색은 instance 가 아니라 재질마다
const clothMat = (color, hem) => new THREE.ShaderMaterial({
  side: THREE.DoubleSide, transparent: true, uniforms: { uT: { value: 0 }, uC: { value: new THREE.Color(color) }, uH: { value: new THREE.Color(hem) }, uA: { value: 1 }, uP: { value: Math.random() * 9 }, uW: { value: 1 } },
  vertexShader: `uniform float uT, uP, uW; varying vec2 vUv; varying float vL; void main() { vUv = uv; vec3 p = position; float u = uv.x, w = sin(u * 6.5 - uT * 6.0 + uP + uv.y * 1.4) * 0.16 * u * uW, d = cos(u * 6.5 - uT * 6.0 + uP + uv.y * 1.4); p.z += w; p.y += sin(u * 3.4 - uT * 3.1 + uP) * 0.05 * u - u * u * 0.12; vL = d * u; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
  fragmentShader: `uniform vec3 uC, uH; uniform float uA; varying vec2 vUv; varying float vL; void main() { float e = min(min(vUv.y, 1.0 - vUv.y) * 1.0, (1.0 - vUv.x) * 1.5); vec3 c = uC * (0.86 + vL * 0.22) + vec3(0.06); c = mix(uH, c, smoothstep(0.05, 0.075, e)); float r = length((vUv - vec2(0.48, 0.5)) * vec2(1.5, 1.0)); c = mix(c, uH, smoothstep(0.018, 0.0, abs(r - 0.24)) * 0.9); gl_FragColor = vec4(c, uA);
${CL}
}`,
});
const clothGeo = () => geo('cloth', () => { const g = new THREE.PlaneGeometry(1, 1, 14, 5); g.translate(0.5, 0, 0); const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) if (u.getX(i) > 0.99) p.setX(i, 0.84 + Math.abs(u.getY(i) - 0.5) * 0.36); return g; });      // 끝은 제비꼬리
let toon = null;
const toonMat = () => (toon ||= makeToon({ wx: false, rim: 0.4 }));
const solid = (k, make) => { const m = new THREE.Mesh(geo(k, () => { const B = new Builder(); make(B); return B.build(); }), toonMat()); m.castShadow = true; m.userData.keep = true; return m; };
function flagUnit(i, w = 0.98, h = 0.78) {
  const F = FLAGS[i], c = new THREE.Mesh(clothGeo(), clothMat(F.color, F.id === 'yellow' ? '#ff7a2a' : '#ffd35a')); c.scale.set(w, h, 1); c.userData.keepGeo = true; return c;
}

// ------------------------------------------------------------------ 꽂은 기
export function makePole(i) {
  const g = new THREE.Group(), p = solid('pole', (B) => {
    B.rod(0.032, 0.04, 0, 2.75, 8, '#7a3a22', { rot: [-Math.PI / 2, 0, 0] }); for (const y of [0.9, 1.72, 2.6]) B.rod(0.052, 0.052, y, y + 0.05, 10, '#e8b84a', { rot: [-Math.PI / 2, 0, 0] });
    B.orb(0.075, '#f0c858', { pos: [0, 2.8, 0] }, 12, 9); B.cone(0.05, 0.24, 8, '#f6e2a0', { pos: [0, 2.96, 0] });
    for (let k = 0; k < 7; k++) { const a = (k / 7) * TAU, r = 0.24 + (k % 3) * 0.06; B.orb(0.1 + (k % 2) * 0.04, k % 2 ? '#9a8f82' : '#b8aea0', { pos: [Math.sin(a) * r, 0.02, Math.cos(a) * r], scale: [1.1, 0.7, 1] }, 7, 5); }
  });
  const c = flagUnit(i); c.position.set(0.03, 2.22, 0); const t = flagUnit(i, 0.7, 0.16); t.position.set(0.03, 1.66, 0); t.material.uniforms.uP.value = c.material.uniforms.uP.value + 1.4;
  g.add(p, c, t); g.userData.cloth = [c.material, t.material]; g.userData.fly = [c, t]; return g;
}
// 땅에 그리는 동그란 터: 빛깔 고리와 구름무늬
const discTex = (k, draw) => geo('tex' + k, () => { const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.translate(256, 256); draw(g, 250); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; });
const poleTex = () => discTex('pole', (g, R) => {
  const rg = g.createRadialGradient(0, 0, R * 0.2, 0, 0, R); rg.addColorStop(0, 'rgba(255,255,255,0)'); rg.addColorStop(0.82, 'rgba(255,255,255,.16)'); rg.addColorStop(1, 'rgba(255,255,255,.3)'); g.fillStyle = rg; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill();
  g.strokeStyle = '#fff'; g.lineWidth = 9; g.beginPath(); g.arc(0, 0, R - 8, 0, TAU); g.stroke(); g.lineWidth = 3; g.beginPath(); g.arc(0, 0, R * 0.86, 0, TAU); g.stroke();
  for (let i = 0; i < 16; i++) { g.save(); g.rotate((i / 16) * TAU); g.translate(0, -R * 0.915); g.lineWidth = 4; g.beginPath(); g.arc(-6, 0, 7, 0, Math.PI * 1.4); g.arc(9, 3, 6, Math.PI, Math.PI * 2.3); g.stroke(); g.restore(); }
});
const gutTex = () => discTex('gut', (g, R) => {
  const rg = g.createRadialGradient(0, 0, 0, 0, 0, R); rg.addColorStop(0, 'rgba(255,240,250,.5)'); rg.addColorStop(0.6, 'rgba(255,150,205,.2)'); rg.addColorStop(1, 'rgba(255,120,190,.32)'); g.fillStyle = rg; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill();
  FIVE.forEach((c, i) => { g.strokeStyle = c; g.lineWidth = R * 0.034; g.beginPath(); g.arc(0, 0, R * (0.975 - i * 0.036), 0, TAU); g.stroke(); });
  g.strokeStyle = '#fff2c8'; g.lineWidth = 3; for (const r of [0.79, 0.36]) { g.beginPath(); g.arc(0, 0, R * r, 0, TAU); g.stroke(); }
  // 연꽃잎 두 겹, 그 사이의 구름
  for (const [n, r0, r1, w, f, a] of [[10, 0.38, 0.74, 0.15, '#ff9ccb', 0], [10, 0.38, 0.62, 0.11, '#ffd9ec', 0.5], [8, 0.08, 0.33, 0.09, '#fff3c8', 0]]) for (let i = 0; i < n; i++) { g.save(); g.rotate(((i + a) / n) * TAU); g.beginPath(); g.moveTo(0, -R * r0); g.bezierCurveTo(R * w, -R * (r0 * 0.6 + r1 * 0.4), R * w * 0.7, -R * (r0 * 0.15 + r1 * 0.85), 0, -R * r1); g.bezierCurveTo(-R * w * 0.7, -R * (r0 * 0.15 + r1 * 0.85), -R * w, -R * (r0 * 0.6 + r1 * 0.4), 0, -R * r0); g.fillStyle = f; g.globalAlpha = 0.62; g.fill(); g.globalAlpha = 1; g.strokeStyle = '#fffaf0'; g.lineWidth = 3; g.stroke(); g.restore(); }
});
export function disc(x, z, rad, tex, color, add) {
  const n = Math.max(6, Math.round(rad * 2.2)), g = new THREE.PlaneGeometry(rad * 2, rad * 2, n, n); g.rotateX(-Math.PI / 2); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, yAt(x + p.getX(i), z + p.getZ(i)) + 0.08);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, color, transparent: true, opacity: 0, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); m.position.set(x, 0, z); m.renderOrder = 3; m.userData.keepMap = true; return m;
}

// 금줄: 기와 기 사이에 늘어진 왼새끼와 흰 종이
const ROPE = 11;
function makeLine() {
  const g = geo('line', () => { const B = new Builder(); B.tube([0, 0, -0.5], [0, 0, 0.5], 0.03, 0.03, 5, '#e8cf94'); return B.build(); }), m = new THREE.InstancedMesh(g, toonMat(), ROPE * 3), pg = geo('paper', () => { const s = new THREE.PlaneGeometry(0.13, 0.42, 1, 3), q = s.attributes.position; s.translate(0, -0.21, 0); q.setX(2, q.getX(2) + 0.06); q.setX(3, q.getX(3) + 0.06); q.setX(6, q.getX(6) + 0.05); q.setX(7, q.getX(7) + 0.05); return s; }), p = new THREE.InstancedMesh(pg, new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide }), (ROPE - 1) * 3);
  m.frustumCulled = p.frustumCulled = false; const o = new THREE.Group(); o.add(m, p); o.userData = { m, p }; return o;
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _z = new THREE.Vector3(0, 0, 1), _e = new THREE.Euler();

// ------------------------------------------------------------------ 짚 인형
const makeDoll = () => solid('doll', (B) => {
  const S = '#e6c26a', D = '#c2953e', R = '#d83a34';
  B.sweep([[-0.02, 0.075, 0.06], [0.1, 0.1, 0.075], [0.22, 0.085, 0.065], [0.3, 0.05, 0.045]].map(([y, rx, rz], i) => ({ p: [0, y, 0], rx, rz, col: i % 2 ? S : shade(S, 0.06) })), { seg: 12, capStart: 'round', capEnd: 'flat', shape: (a) => 1 + 0.05 * Math.sin(a * 9) });
  B.sweep([[0.3, 0.045], [0.35, 0.088], [0.42, 0.096], [0.49, 0.07], [0.52, 0.03]].map(([y, r]) => ({ p: [0, y, 0], rx: r, rz: r * 0.92, col: S })), { seg: 12, capEnd: 'round', shape: (a) => 1 + 0.045 * Math.sin(a * 9 + 1) });
  for (const s of [1, -1]) { B.sweep([[0.03, 0.24, 0.036], [0.15, 0.27, 0.038], [0.27, 0.25, 0.03], [0.34, 0.22, 0.045]].map(([x, y, r]) => ({ p: [s * x, y, 0], rx: r, rz: r, col: S })), { seg: 8, ref: [0, 0, 1], capEnd: 'flat', shape: (a) => 1 + 0.07 * Math.sin(a * 6) }); B.sweep([[0.045, 0.02, 0.045], [0.065, -0.12, 0.042], [0.075, -0.22, 0.055]].map(([x, y, r]) => ({ p: [s * x, y, 0], rx: r, rz: r, col: D })), { seg: 8, ref: [0, 0, 1], capEnd: 'flat', shape: (a) => 1 + 0.08 * Math.sin(a * 6) }); B.rod(0.043, 0.043, -0.02, 0.02, 8, R, { rot: [0, s * Math.PI / 2, 0], pos: [s * 0.25, 0.253, 0] }); }
  B.rod(0.108, 0.108, -0.018, 0.018, 12, R, { rot: [Math.PI / 2, 0, 0], pos: [0, 0.14, 0], scale: [1, 1, 0.8] }); B.rod(0.056, 0.056, -0.014, 0.014, 10, R, { rot: [Math.PI / 2, 0, 0], pos: [0, 0.305, 0] });
  B.box(0.1, 0.15, 0.006, '#fff4d0', { pos: [0, 0.16, 0.088], rot: [-0.06, 0, 0] }); B.box(0.055, 0.014, 0.004, R, { pos: [0, 0.2, 0.093] }); B.box(0.014, 0.08, 0.004, R, { pos: [0, 0.16, 0.093] });
  for (const s of [1, -1]) B.orb(0.013, '#3a2a1a', { pos: [s * 0.034, 0.43, 0.087] }, 6, 5); B.box(0.034, 0.008, 0.006, '#3a2a1a', { pos: [0, 0.385, 0.088] });
});

// ------------------------------------------------------------------ 작두: 붉은 틀 위에 날을 세운 두 자루의 긴 칼. 날 끝의 높이가 JAKDU_Y
const JAKDU_Y = 0.86;
export function makeJakdu() {
  const X = 0.24, g = new THREE.Group(), base = solid('jakdu', (B) => {
    // 받침 틀: 네 다리, 가로대, 칼을 문 두 기둥 줄
    for (const z of [-1.0, 1.0]) { for (const x of [-0.5, 0.5]) B.tube([x * 1.16, 0, z * 1.1], [x, 0.44, z], 0.075, 0.06, 8, '#7a201c'); B.box(1.24, 0.11, 0.2, '#9a2c24', { pos: [0, 0.45, z] }); B.box(1.3, 0.03, 0.22, '#e8b84c', { pos: [0, 0.515, z] }); for (const x of [-0.62, 0.62]) B.orb(0.07, '#ffd86a', { pos: [x, 0.46, z] }, 10, 8); }
    for (const x of [-0.5, 0.5]) B.box(0.1, 0.09, 2.1, '#8a2620', { pos: [x, 0.4, 0] });
    for (const x of [-X, X]) {
      for (const z of [-1.0, 1.0]) B.box(0.11, 0.2, 0.13, '#c9973a', { pos: [x, 0.56, z] });
      for (const s of [1, -1]) { B.tube([x, 0.62, s * 1.5], [x, 0.7, s * 1.86], 0.045, 0.05, 8, '#6a1c1a'); B.orb(0.066, '#ffd86a', { pos: [x, 0.71, s * 1.9] }, 10, 8); B.orb(0.06, '#e8b84c', { pos: [x, 0.62, s * 1.49], scale: [1, 1, 0.6] }, 10, 8); }
    }
    // 다섯 빛깔 천 조각
    FIVE.forEach((c, i) => { const x = -0.44 + i * 0.22; B.box(0.13, 0.26, 0.014, c, { pos: [x, 0.32, 1.125], rot: [0.12, 0, (i - 2) * 0.05] }); });
  }), blade = new THREE.Mesh(geo('jakduBlade', () => {
    // 위쪽 날은 곧고 희게 빛나고 등은 어둡다
    const B = new Builder(), Z = [-1.5, -1.3, -0.9, -0.45, 0, 0.45, 0.9, 1.3, 1.5], H = [0.1, 0.17, 0.215, 0.235, 0.24, 0.235, 0.215, 0.17, 0.1];
    const T = (z) => JAKDU_Y - 0.05 * (z / 1.5) ** 2, strip = (a, b, w, col, x) => B.prism([...Z.map((z, i) => [z, T(z) - H[i] * a]), ...Z.map((z, i) => [z, T(z) - H[i] * b]).reverse()], w, col, { rot: [0, Math.PI / 2, 0], pos: [x, 0, 0] });
    for (const x of [-X, X]) { strip(0, 0.22, 0.008, '#ffffff', x); strip(0.18, 0.66, 0.026, '#c3cfdd', x); strip(0.62, 1, 0.044, '#7f8ea2', x); }
    return B.build();
  }), makeToon({ wx: false, rim: 0.5, spec: { k: 0.9, p: 26 } }));
  blade.castShadow = true; blade.userData.keep = true; g.add(base, blade); g.userData.tick = (t) => { blade.material.emissive.setRGB(0.5, 0.75, 1).multiplyScalar(0.12 + 0.1 * Math.sin(t * 22)); }; return g;
}

// ------------------------------------------------------------------ 신불: 어깨 위를 도는 작은 불꽃
const LAMP = 40, flameMat = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 } },
  vertexShader: `attribute vec3 aC; attribute vec2 aS; varying vec2 vUv; varying vec3 vC; varying float vS, vH; void main() { vUv = uv * 2.0 - 1.0; vC = aC; vS = aS.x; vH = aS.y; vec4 mv = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); float k = length(instanceMatrix[0].xyz); mv.xy += position.xy * k; mv.z += 0.1; gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `uniform float uT; varying vec2 vUv; varying vec3 vC; varying float vS, vH; void main() { vec2 p = vUv; float t = uT * 7.0 + vS; p.x += sin(p.y * 4.0 - t) * 0.1 * smoothstep(-0.4, 1.0, p.y); float w = 0.36 * smoothstep(0.98, -0.1, p.y) * smoothstep(-0.86, -0.36, p.y) + 0.001; float d = abs(p.x) / w, a = smoothstep(1.0, 0.55, d) * step(-0.86, p.y) * step(p.y, 0.98), core = smoothstep(0.62, 0.1, d) * smoothstep(0.5, -0.5, p.y); float g = exp(-dot(vUv - vec2(0.0, -0.2), vUv - vec2(0.0, -0.2)) * 4.2); vec3 c = mix(vC, vec3(1.0), core * 0.9) * (a * 1.1 + 0.05) + vC * g * (0.34 + 0.3 * vH); float o = max(a, g * 0.6); if (o < 0.01) discard; gl_FragColor = vec4(c, o);
${CL}
}`,
});

export class Stand {
  constructor(game) {
    this.game = game; this.scene = game.world.scene; this.t = 0; this.lit = new Map(); this.dolls = new Map(); this.draws = new Map(); this.jins = new Map(); this.lamps = null;
  }
  // ---- 자리
  zone(z, y) {      // 새 자리의 모습을 만든다
    if (z.k === 'pole') {
      const F = FLAGS[z.c] || FLAGS[0], g = makePole(z.c); g.position.set(z.x, y, z.z); g.rotation.y = rnd(-0.5, 0.5); z.obj.push(g); z.pole = g;
      z.disc = disc(z.x, z.z, z.rad, poleTex(), F.color, false); z.obj.push(z.disc); this.dirty = true;
    } else if (z.k === 'gut') {
      z.disc = disc(z.x, z.z, z.rad, gutTex(), '#ffffff', false); z.obj.push(z.disc); z.strips = [];
      const n = 10; for (let i = 0; i < n; i++) { const c = flagUnit(i % 5, 0.92, 0.26), a = (i / n) * TAU, x = z.x + Math.sin(a) * z.rad * 0.97, q = z.z + Math.cos(a) * z.rad * 0.97; c.position.set(x, yAt(x, q) + 1.5, q); c.rotation.set(0, a, -Math.PI / 2 + 0.12); c.userData.y = yAt(x, q); c.userData.a = a; z.obj.push(c); z.strips.push(c); }
    }
  }
  drop(z) { for (const o of z.obj) { this.scene.remove(o); if (o === z.disc) { o.geometry.dispose(); o.material.dispose(); } else for (const c of o.userData.fly || [o]) c.material.dispose(); } if (z.k === 'pole') this.dirty = true; }
  tickZone(z, dt, age, left, a) {
    const { fx } = this.game;
    if (z.k === 'pole') {
      const drop = Math.min(1, age / 0.12), sh = Math.sin(age * 52) * 0.09 * Math.exp(-age * 5); z.pole.scale.setScalar(left > 0 ? 0.6 + 0.4 * drop : 0.001); z.pole.rotation.x = sh; for (const m of z.pole.userData.cloth) { m.uniforms.uT.value = this.t; m.uniforms.uW.value = 1 + 1.6 * Math.exp(-age * 2.4) + (z.beat || 0); }
      z.beat = Math.max(0, (z.beat || 0) - dt * 4); z.disc.material.opacity = a * (0.5 + 0.35 * (z.beat || 0)); 
      if (left > 0 && this.t > z.from && (z.tick -= dt) <= 0) { z.tick = 0.75; z.beat = 1; fx.ring(z.x, z.z, { rad: z.rad, color: FLAGS[z.c].color, life: 0.5, width: 0.42, teeth: 26 }); }
    } else if (z.k === 'gut') {
      z.disc.material.opacity = a * 0.66;
      for (const c of z.strips) { const u = c.material.uniforms, g = sm(0, 0.5, age); u.uT.value = this.t * 0.7; u.uA.value = a * 0.92; c.position.y = c.userData.y + 0.5 + g * 1.3 + Math.sin(this.t * 1.3 + c.userData.a * 3) * 0.12; c.userData.a += dt * 0.16; const an = c.userData.a; c.position.x = z.x + Math.sin(an) * z.rad * 0.97; c.position.z = z.z + Math.cos(an) * z.rad * 0.97; c.rotation.y = an; }
      if (left > 0 && (z.tick -= dt) <= 0) { z.tick = 0.7; z.bar = ((z.bar || 0) + 1) % 4; const me = this.game.ents.me; if (me && Math.hypot(me.x - z.x, me.z - z.z) < z.rad + 6) this.game.sfx.play(z.bar === 1 ? 'buk' : 'bukTap', { gain: 0.4, rate: z.bar === 1 ? 1 : 1.2 }); fx.glints(z.x, yAt(z.x, z.z) + 0.6, z.z, { color: FIVE[z.bar], n: 3, rad: z.rad * 0.7, life: 1.1, rise: 1.6 }); if (z.bar === 1) fx.ring(z.x, z.z, { rad: z.rad, color: '#ff9ad0', life: 0.7, width: 0.4 }); }
    }
  }
  endZone(m, z, y, near) {      // b: 기를 거두며 터뜨렸다
    if (z.k === 'pole') {
      this.dirty = true; if (!m.b) { this.game.fx.poof(z.x, y + 1.6, z.z, { color: FLAGS[z.c].color, size: 0.9 }); return; }
      const { fx, sfx, cam, ents } = this.game, c = FLAGS[z.c].color, o = ents.get(z.o); fx.pillar(z.x, z.z, { color: c, rad: 1.1, height: 9, life: 0.6 }); fx.ring(z.x, z.z, { rad: z.rad * 1.15, color: c, life: 0.44 }); fx.burst(z.x, y + 0.8, z.z, { rad: 1.8, color: c, smoke: false }); fx.shards(z.x, y + 0.8, z.z, { color: c, color2: '#ffffff', n: 14, speed: 8, size: 0.24, gravity: 9, life: 0.6 });
      if (o) { const dx = o.x - z.x, dz = o.z - z.z, len = Math.hypot(dx, dz); if (len > 1) fx.thrust(z.x, y + 1.6, z.z, Math.atan2(dx, dz), { len, width: 0.5, color: c, core: '#ffffff', life: 0.26 }); } if (near) { sfx.play('pole', { rate: 1.3 }); cam.addShake(0.12); }
    }
  }
  // 셋이 서면 금줄을 두른다
  _jin(zones) {
    const by = new Map(); for (const z of zones.values()) if (z.k === 'pole' && z.until > this.t) { const l = by.get(z.o) || []; l.push(z); by.set(z.o, l); }
    for (const [id, o] of [...this.jins]) if ((by.get(id)?.length || 0) < 3) { this.scene.remove(o.g, o.f); o.g.userData.p.material.dispose(); o.g.userData.m.dispose(); o.g.userData.p.dispose(); o.f.geometry.dispose(); o.f.material.dispose(); this.jins.delete(id); }
    for (const [id, l] of by) {
      if (l.length < 3) continue; const P = l.slice(-3), key = P.map((z) => z.id).join(); if (this.jins.get(id)?.key === key) continue; if (P.some((a) => P.some((b) => Math.hypot(a.x - b.x, a.z - b.z) >= 26))) continue;
      const old = this.jins.get(id); if (old) { this.scene.remove(old.g, old.f); old.g.userData.p.material.dispose(); old.g.userData.m.dispose(); old.g.userData.p.dispose(); old.f.geometry.dispose(); old.f.material.dispose(); }
      // 세모꼴 터: 땅의 높낮이를 따라 잘게 나눈다
      const n = 9, pos = [], col = [], idx = [], C = P.map((z) => new THREE.Color(FLAGS[z.c].color)), at = (i, j) => (i * (i + 1)) / 2 + j; for (let i = 0; i <= n; i++) for (let j = 0; j <= i; j++) { const w = [1 - i / n, (i - j) / n, j / n], x = P[0].x * w[0] + P[1].x * w[1] + P[2].x * w[2], z = P[0].z * w[0] + P[1].z * w[1] + P[2].z * w[2]; pos.push(x, yAt(x, z) + 0.1, z); const e = Math.max(0.2, 1 - Math.min(...w) * 5); col.push(...[0, 1, 2].map((c) => (C[0].toArray()[c] * w[0] + C[1].toArray()[c] * w[1] + C[2].toArray()[c] * w[2]) * e)); }
      for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) { idx.push(at(i, j), at(i + 1, j), at(i + 1, j + 1)); if (j < i) idx.push(at(i, j), at(i + 1, j + 1), at(i, j + 1)); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
      const f = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); f.frustumCulled = false; f.renderOrder = 3; const L = makeLine(); this.scene.add(L, f); this.jins.set(id, { key, P, g: L, f, born: this.t, hot: 1 });
      const me = this.game.ents.me, cx = (P[0].x + P[1].x + P[2].x) / 3, cz = (P[0].z + P[1].z + P[2].z) / 3; if (me && Math.hypot(me.x - cx, me.z - cz) < 34) this.game.sfx.play('ward');
    }
  }
  jin(m) { for (const j of this.jins.values()) if (Math.hypot((j.P[0].x + j.P[1].x + j.P[2].x) / 3 - m.x, (j.P[0].z + j.P[1].z + j.P[2].z) / 3 - m.z) < 2) { j.hot = 1; for (const z of j.P) z.beat = 1; } this.game.fx.glints(m.x, yAt(m.x, m.z) + 0.8, m.z, { color: '#fff3c0', n: 6, rad: m.rad * 0.5, life: 0.5, rise: 1.8 }); }

  // ---- 몸
  art(m, sec) {
    if (!m.k || m.k === 'gods') { if (m.k && m.n && sec > 0) { const was = this.lit.get(m.id), g = [...m.g]; this.lit.set(m.id, { g, until: this.t + sec, born: g.map((id) => (was?.g.includes(id) ? was.born[was.g.indexOf(id)] : this.t)), full: g.length >= 3, a: was?.a ?? Math.random() * TAU }); if (g.length >= 3 && !(was?.full)) this._full(m.id); } else this.lit.delete(m.id); }
    if (!m.k || m.k === 'doll') { const old = this.dolls.get(m.id); if (old) { this.scene.remove(old.g); this.dolls.delete(m.id); } if (m.k && m.n && sec > 0) { const g = makeDoll(); this.scene.add(g); this.dolls.set(m.id, { g, until: this.t + sec, born: this.t, hit: 0 }); } }
    if (m.k === 'draw' && sec > 0) this._draw(m);
  }
  _full(id) {
    const e = this.game.ents.get(id); if (!e) return; const { fx, sfx, hud } = this.game; fx.ring(e.x, e.z, { rad: 2.6, color: '#ffe08a', life: 0.5, teeth: 24 }); fx.glints(e.x, e.y + 1.6, e.z, { color: '#fff3c0', n: 14, rad: 0.9, life: 0.8, rise: 1.6 });
    if (e.isMe) { sfx.play('fullGod'); hud.godsFull?.(); }
  }
  hurt(m) {      // 인형이 대신 맞았다
    const d = this.dolls.get(m.id), e = this.game.ents.get(m.id); if (!d || !e) return; d.hit = 1; const p = d.g.position, { fx } = this.game; fx.shards(p.x, p.y + 0.3, p.z, { color: '#e8c878', color2: '#c2953e', n: 5, speed: 3.4, size: 0.14, gravity: 6, life: 0.5 }); fx.flash(p.x, p.y + 0.3, p.z, { color: '#ffd0a0', size: 0.9, life: 0.12 });
    if (e.isMe) this.game.sfx.play('straw', { gain: 0.6 });
  }
  burst(m) {
    const d = this.dolls.get(m.id), { fx, sfx, cam, ents } = this.game, y = yAt(m.x, m.z), p = d ? d.g.position : { x: m.x, y: y + 1.6, z: m.z }; if (d) { this.scene.remove(d.g); this.dolls.delete(m.id); }
    fx.flash(p.x, p.y + 0.3, p.z, { color: '#ffe0a0', size: 2.4, life: 0.16 }); fx.shards(p.x, p.y + 0.3, p.z, { color: '#e8c878', color2: '#d83a34', n: 22, speed: 9, size: 0.24, gravity: 9, life: 0.8 });
    // 붉은 실 바늘이 사방으로 날아간다
    fx.later(0.12, () => { for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; fx.thrust(m.x + Math.sin(a) * 0.6, y + 1.2, m.z + Math.cos(a) * 0.6, a, { len: m.rad * 0.92, width: 0.24, color: '#ff6a5a', core: '#fff0d8', edge: '#c0201a', life: 0.28, pitch: 0.12 }); } fx.ring(m.x, m.z, { rad: m.rad, color: '#ffe0a0', life: 0.44 }); fx.dust(m.x, y, m.z, { n: 8, size: 0.6, speed: 4, ring: 1 }); });
    const me = ents.me; if (me && Math.hypot(m.x - me.x, m.z - me.z) < 30) { sfx.play('dollPop'); cam.addShake(0.16); }
  }
  // 다섯 기가 부채처럼 펼쳐지고, 뽑힌 기가 솟아 빛이 된다
  _draw(m) {
    const e = this.game.ents.get(m.id); if (!e) return; const g = new THREE.Group(), list = []; for (let i = 0; i < 5; i++) { const s = new THREE.Group(), c = flagUnit(i, 0.62, 0.42), r = solid('drawRod', (B) => { B.rod(0.014, 0.017, 0, 1.0, 6, '#8a4a2a', { rot: [-Math.PI / 2, 0, 0] }); B.orb(0.03, '#f0c858', { pos: [0, 1.02, 0] }, 8, 6); }); c.position.set(0.01, 0.76, 0); s.add(r, c); s.userData.c = c; g.add(s); list.push(s); }
    this.scene.add(g); const { sfx, hud } = this.game, near = this.game.ents.me && Math.hypot(e.x - this.game.ents.me.x, e.z - this.game.ents.me.z) < 26; this.draws.set(m.id + ':' + (this.n = (this.n || 0) + 1), { g, list, t: 0, e, got: [...m.g], shown: false });
    if (near) sfx.play('draw');
    if (e.isMe) for (const i of m.g) { const F = FLAGS[i]; hud.toast(`${F.name}! ${F.say}. ${F.eff}`, 'good'); }
  }

  clear() { for (const d of this.dolls.values()) this.scene.remove(d.g); for (const d of this.draws.values()) this.scene.remove(d.g); this.dolls.clear(); this.draws.clear(); this.lit.clear(); this._jin(new Map()); if (this.lamps) this.lamps.visible = false; }
  // 신불이 몇 개 켜졌나(화면의 단추가 묻는다)
  lights(id) { const o = this.lit.get(id); return o && this.t < o.until ? o : null; }

  update(dt, zones) {
    this.t += dt; const t = this.t, { fx, ents } = this.game; 
    if (this.dirty || (this.scan = (this.scan || 0) - dt) <= 0) { this.dirty = false; this.scan = 0.5; if (this.jins.size || [...zones.values()].some((z) => z.k === 'pole')) this._jin(zones); }
    for (const j of this.jins.values()) {
      j.hot = Math.max(0, j.hot - dt * 2.6); const a = sm(0, 0.4, t - j.born), { m, p } = j.g.userData; j.f.material.opacity = a * (0.22 + 0.3 * j.hot); let k = 0, q = 0;
      for (let i = 0; i < 3; i++) { const A = j.P[i], B = j.P[(i + 1) % 3], len = Math.hypot(B.x - A.x, B.z - A.z), ya = yAt(A.x, A.z) + 1.72, yb = yAt(B.x, B.z) + 1.72, sag = Math.min(0.9, len * 0.08), pt = (u, o) => o.set(A.x + (B.x - A.x) * u, ya + (yb - ya) * u - Math.sin(u * Math.PI) * sag + Math.sin(t * 2.2 + u * 5 + i) * 0.03, A.z + (B.z - A.z) * u), yaw = Math.atan2(B.x - A.x, B.z - A.z);
        for (let s = 0; s < ROPE; s++) { pt(s / ROPE, _a); pt((s + 1) / ROPE, _b); _p.copy(_a).lerp(_b, 0.5); if (s) { _m.compose(_a, _q.setFromEuler(_e.set(0, yaw + Math.PI / 2, Math.sin(t * 3 + s * 1.3 + i) * 0.22)), _s.setScalar(a)); p.setMatrixAt(q++, _m); } _b.sub(_a); const l = _b.length() || 0.01; _q.setFromUnitVectors(_z, _b.multiplyScalar(1 / l)); m.setMatrixAt(k++, _m.compose(_p, _q, _s.set(1, 1, l * 1.03))); } }
      m.instanceMatrix.needsUpdate = p.instanceMatrix.needsUpdate = true;
    }
    for (const [id, d] of [...this.dolls]) {
      const e = ents.get(id); if (!e || e.dead || t > d.until + 0.4) { this.scene.remove(d.g); this.dolls.delete(id); continue; }
      d.hit = Math.max(0, d.hit - dt * 5); const k = sm(0, 0.35, t - d.born), a = e.r - 1.15, left = d.until - t, s = 1.35 * k * (1 + 0.12 * d.hit) * (left < 1 ? 1 + 0.08 * Math.sin(t * 26) * (1 - left) : 1);
      d.g.visible = e.group.visible; d.g.position.set(e.x + Math.sin(a) * 0.72, e.y + 1.36 + Math.sin(t * 2.4) * 0.07, e.z + Math.cos(a) * 0.72); d.g.rotation.set(Math.sin(t * 50) * 0.3 * d.hit, e.r + Math.sin(t * 1.3) * 0.25, Math.sin(t * 1.9) * 0.1 + Math.sin(t * 44) * 0.35 * d.hit); d.g.scale.setScalar(s);
    }
    for (const [id, d] of [...this.draws]) {
      d.t += dt; const e = d.e, T = d.t; if (T > 1.7 || !ents.get(e.id)) { this.scene.remove(d.g); d.g.traverse((o) => { if (o.material && o.material !== toon) o.material.dispose(); }); this.draws.delete(id); continue; }
      d.g.position.set(e.x, e.y + 1.5, e.z); const cam = this.game.world.camera.position; d.g.rotation.y = Math.atan2(cam.x - e.x, cam.z - e.z);
      d.list.forEach((s, i) => { const u = s.userData.c.material.uniforms, on = d.got.indexOf(i), open = sm(0, 0.26, T); u.uT.value = t; if (on >= 0) { const up = sm(0.3, 0.62, T), side = d.got.length > 1 ? (on ? 0.6 : -0.6) : 0; s.rotation.z = -(i - 2) * 0.42 * open * (1 - up); s.position.set(side * up, up * 0.9, 0.1); s.scale.setScalar(0.9 + up * 0.75); u.uA.value = 1 - sm(1.35, 1.7, T); } else { s.rotation.z = -(i - 2) * 0.42 * open; s.scale.setScalar(0.9 * (1 - sm(0.34, 0.6, T))); u.uA.value = 1 - sm(0.34, 0.6, T); } s.visible = s.scale.x > 0.01; if (on >= 0 && T > 1.4) s.children[0].visible = false; else s.children[0].visible = true; });
      if (!d.shown && T > 0.5) { d.shown = true; d.got.forEach((i, k) => { const c = FLAGS[i].color; fx.pillar(e.x, e.z, { color: c, rad: 1.2 + k * 0.5, height: 9, life: 0.9 }); fx.ring(e.x, e.z, { rad: 9, color: c, life: 0.7 }); fx.glints(e.x, e.y + 1, e.z, { color: c, n: 14, rad: 1.6, life: 1, rise: 2 }); }); }
    }
    // 신불
    if (!this.lit.size && !this.lamps) return;
    if (!this.lamps) { const g = new THREE.PlaneGeometry(1, 1), L = (this.lamps = new THREE.InstancedMesh(g, flameMat(), LAMP)); g.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(LAMP * 3), 3)); g.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(LAMP * 2), 2)); L.frustumCulled = false; L.renderOrder = 5; this.scene.add(L); }
    const L = this.lamps, aC = L.geometry.attributes.aC, aS = L.geometry.attributes.aS; let n = 0; L.material.uniforms.uT.value = t;
    for (const [id, o] of [...this.lit]) {
      const e = ents.get(id); if (!e || t > o.until + 0.2 || e.dead) { this.lit.delete(id); continue; } if (!e.group.visible) continue; const out = o.until - t; o.a += dt * (o.full ? 2.6 : 1.1);
      o.g.forEach((gid, i) => { if (n >= LAMP) return; const a = o.a + (i / Math.max(3, o.g.length)) * TAU, k = sm(0, 0.3, t - o.born[i]) * (out < 3 ? 0.55 + 0.45 * Math.abs(Math.sin(t * 5)) : 1) * sm(-0.2, 0.2, out), r = 0.62 + (o.full ? 0.06 : 0); _s.setScalar(Math.max(0.001, (o.full ? 0.62 : 0.5) * k * (1 + 0.6 * Math.exp(-(t - o.born[i]) * 5)))); _m.compose(_p.set(e.x + Math.sin(a) * r, e.y + (e.height || 1.8) * 0.93 + Math.sin(t * 2.3 + i * 2) * 0.07, e.z + Math.cos(a) * r), _q.identity(), _s); L.setMatrixAt(n, _m); C1.set(GODS[gid].color); aC.setXYZ(n, C1.r, C1.g, C1.b); aS.setXY(n, i * 2.1, o.full ? 1 : 0); n++; });
      if (o.full && (o.tick = (o.tick || 0) - dt) <= 0) { o.tick = 0.9; fx.ring(e.x, e.z, { rad: 1.5, color: '#ffe08a', life: 0.6, width: 0.4, teeth: 16 }); }
    }
    L.count = n; L.visible = n > 0; if (n) { L.instanceMatrix.needsUpdate = true; aC.needsUpdate = aS.needsUpdate = true; }
  }
}
const C1 = new THREE.Color();

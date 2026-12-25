// 악몽의 우두머리에게 굴러가는 구슬(mare_orb). 모습은 셋: 1 여우 구슬, 2 쇳덩이, 3 눈덩이
import * as THREE from 'three';
import { Builder, baseMaterial, glowMaterial, outlineGeometry } from './util.js';
import { rockBlob, propOutline } from './propkit.js';

const TAU = Math.PI * 2, cache = new Map();
const dirs = (n, seed = 0) => Array.from({ length: n }, (_, i) => { const y = 1 - ((i + 0.5) / n) * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996 + seed; return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r); });
const face = (d) => new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d)).toArray().slice(0, 3);
function geos(k) {
  let e = cache.get(k); if (e) return e; const B = new Builder(), G = new Builder();
  if (k === 2) {
    B.orb(0.84, '#4a4b5a', { pos: [0, 0, 0] }, 26, 18);
    for (const [i, d] of dirs(14, 0.6).entries()) { B.cone(0.17, 0.34, 6, i % 3 ? '#6a6c7c' : '#a4a6b6', { pos: d.clone().multiplyScalar(0.93).toArray(), rot: face(d) }); G.orb(0.13, '#ff8a3a', { pos: d.clone().multiplyScalar(0.77).toArray(), scale: [1.5, 0.35, 1.5], rot: face(d) }, 9, 5); }
  } else {
    rockBlob(B, { p: [0, 0, 0], r: 0.93, seed: 31, cuts: 0, detail: 3, c0: '#b4cfe8', c1: '#ffffff' });
    for (const [i, d] of dirs(9, 1.7).entries()) { if (i % 3 === 0) B.tube(d.clone().multiplyScalar(0.8).toArray(), d.clone().multiplyScalar(1.2).add(new THREE.Vector3(0.1, 0.08, 0)).toArray(), 0.035, 0.014, 5, '#6a4a34'); else B.orb(0.24, '#eef7ff', { pos: d.clone().multiplyScalar(0.78).toArray() }, 10, 7); }
  }
  e = k === 1 ? {} : { b: B.build(), g: G.build() }; cache.set(k, e); return e;
}
const shellVert = 'varying vec3 n, e; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); e = normalize(-p.xyz); gl_Position = projectionMatrix * p; }';
// 구슬 속에 웅크린 작은 여우불은 셰이더로 그린다(늘 보는 쪽을 향한다)
const shellFrag = `uniform float t; varying vec3 n, e;
  float fl(vec2 p, float w, float h){ float v = clamp((p.y + 0.45) / h, 0.0, 1.0), sway = sin(t * 4.0 + p.y * 5.0) * 0.05 * v; return w * sin(3.1416 * min(1.0, v * 0.66 + 0.24)) * (1.0 - v * v) - abs(p.x + sway); }
  void main(){ float f = 1.0 - abs(dot(n, e)), s = 0.5 + 0.5 * sin(n.y * 7.0 + n.x * 4.0 + t * 3.0); vec2 p = n.xy * 1.05; vec3 q = mix(vec3(0.62, 0.12, 0.62), vec3(0.98, 0.42, 0.74), smoothstep(0.1, 0.9, f)); float a = 0.42 + 0.12 * s + 0.4 * f;
    float ear = max(fl(vec2(p.x - 0.24 - (p.y + 0.45) * 0.12, p.y), 0.15, 0.72), fl(vec2(p.x + 0.24 + (p.y + 0.45) * 0.12, p.y), 0.15, 0.72)), f0 = fl(p, 0.42, 1.12 + 0.06 * sin(t * 7.0)), f1 = fl(p + vec2(0.0, 0.03), 0.28, 0.76 + 0.05 * sin(t * 9.0)), f2 = fl(p + vec2(0.0, 0.05), 0.16, 0.46);
    if (max(f0, ear) > 0.0 && p.y > -0.47) { q = vec3(1.0, 0.36, 0.66); a = 0.96; } if (f1 > 0.0 && p.y > -0.45) q = vec3(1.0, 0.74, 0.86); if (f2 > 0.0 && p.y > -0.43) q = vec3(1.0, 0.98, 0.94);
    for (int i = 0; i < 2; i++) { vec2 k = p - vec2(i == 0 ? -0.1 : 0.1, -0.12); if (length(k * vec2(1.0, 0.62)) < 0.042) q = vec3(0.32, 0.06, 0.28); }
    float hi = smoothstep(0.17, 0.13, length((n.xy - vec2(-0.42, 0.5)) * vec2(1.0, 1.5))) + smoothstep(0.07, 0.05, length(n.xy - vec2(-0.62, 0.22))); q = mix(q, vec3(1.0), min(1.0, hi) * 0.9); a = max(a, hi * 0.95); float rim = smoothstep(0.62, 0.86, f); gl_FragColor = vec4(mix(q, vec3(1.0, 0.9, 0.97), rim * 0.85), max(a, rim));
    #include <colorspace_fragment>
  }`;

export class OrbModel {
  constructor(def) {
    this.group = new THREE.Group(); this.height = def.look.h; this.refSpeed = 1; this.scale = 1; this.bones = []; this.squash = 0; this.t = Math.random() * 9; this.hitK = 0; this.off = 0;
    this.spin = new THREE.Group(); this.spin.position.y = 0.95; this.group.add(this.spin); this.setForm(1);
  }
  setForm(k) {
    if (!k || this.k === k) return; this.k = k; this.spin.clear(); const e = geos(k); this.mats = [];
    if (e.b) { const mt = baseMaterial(); this.mats.push(mt); const m = new THREE.Mesh(e.b, mt); m.castShadow = true; this.spin.add(m); const l = new THREE.Mesh(outlineGeometry(e.b), propOutline({ thick: 0.024 })); l.userData.outline = true; this.spin.add(l); }
    if (e.g) this.spin.add(new THREE.Mesh(e.g, glowMaterial()));
    if (k === 1) { this.shell = new THREE.Mesh(new THREE.SphereGeometry(0.88, 28, 20), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 } }, vertexShader: shellVert, fragmentShader: shellFrag })); this.shell.renderOrder = 6; this.spin.add(this.shell); }
  }
  update(dt) {
    this.t += dt; const g = this.group, w = g.parent ? g.getWorldPosition(new THREE.Vector3()) : null;
    if (w && this.was) { const d = Math.min(0.6, Math.hypot(w.x - this.was.x, w.z - this.was.z)); this.roll = (this.roll || 0) + d / 0.9; } this.was = w;
    if (this.k === 1) { this.spin.position.y = 1.05 + Math.sin(this.t * 3) * 0.12; this.spin.rotation.y = this.t * 1.2; this.shell.material.uniforms.t.value = this.t; } else this.spin.rotation.x = this.roll || 0;
    this.hitK = Math.max(0, this.hitK - dt * 5); if (this.gone) this.off = Math.min(1, this.off + dt * 5); const s = (1 + 0.16 * Math.sin(this.hitK * 9) * this.hitK) * (1 - this.off); this.spin.scale.setScalar(Math.max(0.001, s));
  }
  play() {} stop() {} setMove() {} setStealth() {} setOutline() {} setFar() {} flash() { this.hitK = 1; } tickFlash() {}
  setDead(v) { this.gone = v !== false; }
  impact() { this.hitK = 1; }
  getAnchor() { return null; }
  dispose() { this.group.removeFromParent(); if (this.shell) { this.shell.geometry.dispose(); this.shell.material.dispose(); } }
}

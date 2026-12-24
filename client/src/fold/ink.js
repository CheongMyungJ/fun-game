// 둘째 폭 「멈춘 싸움」의 무대: 대숲 길, 둥근 마당, 바위가 떨어지다 멎은 골짜기, 정자 앞 뜰(규칙은 shared/fold/inkwar.js)
import * as THREE from 'three';
import { COURT, GORGE, FAR, YARD, GATE, HALF, COLS, CLIFF } from '@shared/fold/inkwar.js';
import { createCharacter } from '../models/character.js';
import { Pen, pigment, many, along, blade, stem, stone, sealStamp, bigBrush, roof, mark, blob, scroll, rnd, between, SOFT, TAU, PI } from './kit.js';
import { inkScroll } from './art.js';

const G = (x, y, z, parent) => { const g = new THREE.Group(); g.position.set(x, y, z); parent?.add(g); return g; }, cl = (v, a, b) => Math.max(a, Math.min(b, v));
const g1 = (k) => `rgb(${[0, 1, 2].map((i) => Math.round(255 * k * (i === 2 ? 1.03 : 1))).join()})`;      // 먹의 짙기: 0 검정 1 종이
// 먹 병사: 무기.머리.얼굴.몸.등.발.장신구
const KIND = { sword: ['swordsman', '1.satgat.mask.night..jipsin.', 0, 1], bow: ['archer', '1.satgat.mask.cheollik..jipsin.', 0, 1], spear: ['archer', '1.nambawi.mask.cheollik..jipsin.', 1, 1.08], boss: ['swordsman', '5.dongjang.mask.yongpo.flag.mokhwa.', 1, 1.32] };

export class InkView {
  constructor(ctx) {
    Object.assign(this, ctx); this.t = 0; this.root = new THREE.Group(); this.scene.add(this.root); this.R = rnd(19); this.f = 0;
    this.M = { p: pigment(), two: pigment({ side: THREE.DoubleSide }), leaf: pigment({ side: THREE.DoubleSide, sway: [0.09, 0.1] }), wash: pigment({ side: THREE.DoubleSide, wash: 0.42 }) };
    this.root.add(scroll(inkScroll(), 300, 215, -39));
    this._land(); this._bamboo(); this._court(); this._gorge(); this._yard(); this._pines(); this._foes(); this._flying(); this._petals();
    this.seals = this.stage.seals.map(() => { const m = sealStamp(); this.root.add(m); return m; });
    // 큰 붓을 무기 삼아 든다
    const h = this.hero.human, b = this.brushM = bigBrush(0.86); h._dropped = true; h._applyWeaponVis?.(); h._handsFor?.('sword'); b.rotation.x = PI / 2; b.position.set(0, h.weaponTip.position.y, 0.5); h.bones[h.I.handR].add(b); b.traverse((o) => { o.userData.keep = false; });
  }
  flow() { return Math.max(0.012, this.stage.down > 0 ? 0.5 : this.stage.flow); }
  // ---------------------------------------------------------------- 땅과 벼랑
  _plate(z0, z1, y, W, seed) {
    const n = 44, m = Math.ceil(Math.abs(z1 - z0) / 1.4), pos = [], col = [], idx = [], c = new THREE.Color(), nz = (x, z) => Math.sin(x * 0.3 + z * 0.2 + seed) + Math.sin(x * 0.17 - z * 0.31) + 0.5 * Math.sin(x * 0.9 + z * 0.7);
    const edge = (z) => { const a = Math.sqrt(Math.max(0, 15.5 ** 2 - (z - COURT.z) ** 2)), b = Math.sqrt(Math.max(0, 16.5 ** 2 - (z - YARD.z) ** 2)); return Math.max(HALF + 0.8, a, b); };
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const x = (i / n * 2 - 1) * W, z = z0 + (z1 - z0) * j / m, e = Math.max(0, Math.abs(x) - edge(z)), k = nz(x, z); pos.push(x, y + (e > 0 ? Math.min(3.4, e * 0.42) + Math.max(0, k) * Math.min(1, e * 0.3) * 0.8 : 0), z); c.setRGB(1, 1, 1).multiplyScalar(cl(0.9 - (e > 0 ? Math.min(0.42, e * 0.06) + Math.max(0, k) * 0.09 : Math.max(0, k - 0.8) * 0.07), 0.2, 1)); col.push(c.r, c.g, c.b); }
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const q = j * (n + 1) + i; if (z1 < z0) idx.push(q, q + 1, q + n + 1, q + 1, q + n + 2, q + n + 1); else idx.push(q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); const p = new Pen(0.06); p.add(g, null); p.mesh(this.M.p, this.root);
  }
  // 세로로 결이 진 벼랑: at(u, v) 로 자리를 정한다
  _crag(at, nu, nv, k0, k1, id, amp = 0.8) {
    const pos = [], col = [], idx = [], c = new THREE.Color(), a = new THREE.Color(g1(k0)), b = new THREE.Color(g1(k1));
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, w = Math.sin(u * nu * 0.9) * 0.5 + Math.sin(u * nu * 0.37 + v * 3) * 0.8 + Math.sin(v * nv * 0.8 + u * 9) * 0.25, q = at(u, v, w * amp); pos.push(...q); c.lerpColors(a, b, v).multiplyScalar(cl(0.86 + w * 0.2, 0.35, 1.3)); col.push(c.r, c.g, c.b); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = j * (nu + 1) + i; idx.push(q, q + 1, q + nu + 1, q + 1, q + nu + 2, q + nu + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); const p = new Pen(id); p.add(g, null); p.mesh(this.M.two, this.root);
  }
  _land() {
    const R = this.R; this._plate(14, GORGE[0], 0, 40, 1); this._plate(GORGE[1], -190, FAR, 40, 4);
    const s = new Pen(); stone(s, 0.5, g1(0.86), g1(0.28), R, { sy: 0.6 }); const L = [];
    for (let i = 0; i < 90; i++) { const z = between(R, 8, -160), a = between(R, 1.5, 15) * (R() < 0.5 ? -1 : 1); if (z < GORGE[0] + 1 && z > GORGE[1] - 1 || Math.abs(a) > 9 && Math.abs(z - COURT.z) < 14 && Math.abs(a) < 14) continue; const q = between(R, 0.15, Math.abs(a) > 8 ? 2.2 : 0.42); L.push({ x: a, y: (z < GORGE[1] ? FAR : 0) + q * 0.05 + Math.max(0, Math.abs(a) - 9) * 0.3, z, s: [q, q * between(R, 0.7, 1.3), q], r: R() * 6 }); } along(s.geo(), this.M.p, L, this.root);
    // 길섶의 난초: 몇 획
    const o = new Pen(); for (let i = 0; i < 9; i++) blade(o, between(R, 0.7, 1.5), 0.075, between(R, 0.5, 1.5), g1(0.16), g1(0.42), { r: R() * TAU, x: between(R, -0.14, 0.14), z: between(R, -0.14, 0.14) }); const O = []; for (let i = 0; i < 70; i++) { const z = between(R, 4, -160), a = between(R, 3.4, 11) * (R() < 0.5 ? -1 : 1); if (z < GORGE[0] + 0.6 && z > GORGE[1] - 0.6 || Math.hypot(a, z - COURT.z) < 12 || Math.hypot(a, z - YARD.z) < 12) continue; O.push({ x: a, y: (z < GORGE[1] ? FAR : 0) + Math.max(0, Math.abs(a) - 8) * 0.34, z, s: between(R, 0.7, 1.5), r: R() * 6 }); } along(o.geo(), this.M.leaf, O, this.root);
    // 먹 자국: 흩뿌린 점
    const d = new Pen(SOFT); d.orb(0.16, g1(0.5), { scale: [1, 0.12, 1] }, 9, 4); const D = []; for (let i = 0; i < 46; i++) { const z = between(R, 4, -158), a = between(R, -7, 7); if (z < GORGE[0] && z > GORGE[1]) continue; for (let k = 0; k < 5; k++) D.push({ x: a + between(R, -0.8, 0.8), y: (z < GORGE[1] ? FAR : 0) + 0.02, z: z + between(R, -0.6, 0.6), s: between(R, 0.3, 1.5) }); } along(d.geo(), this.M.p, D, this.root);
    // 길을 막은 바위들
    for (const q of this.stage.solids.filter((e) => e.stone)) { const p = new Pen(); stone(p, 1, g1(0.8), g1(0.2), R, { rough: 0.24, moss: null }); const m = p.mesh(this.M.p, this.root); m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox, h = q.y1 + 0.5; m.scale.set(q.r * 2.16 / (b.max.x - b.min.x), h / (b.max.y - b.min.y), q.r * 2.16 / (b.max.z - b.min.z)); m.position.set(q.x, q.y1 + 0.04 - b.max.y * m.scale.y, q.z); for (let i = 0; i < 4; i++) { const w = new Pen(SOFT); stem(w, [[0, 0, 0], [between(R, -0.2, 0.2), -0.5, 0.1], [between(R, -0.3, 0.3), -1.1, 0.1]], 0.05, 0.01, g1(0.2)); void w; } }
  }
  // 대나무: 곧은 마디와 처진 잎 다발
  _bamboo() {
    const R = this.R, make = (h, k) => { const p = new Pen(), n = 9; for (let i = 0; i < n; i++) { const y0 = h * i / n, y1 = h * (i + 1) / n, b = 0.014 * h; p.id(0.3 + (i % 2) * 0.03); p.cyl(0.115 - i * 0.006, 0.125 - i * 0.006, y1 - y0 - 0.05, 7, g1(k + (i % 2) * 0.06), { pos: [Math.sin(i / n * 1.4) * b, (y0 + y1) / 2, 0] }); p.cyl(0.14 - i * 0.006, 0.14 - i * 0.006, 0.06, 7, g1(k * 0.45), { pos: [Math.sin(i / n * 1.4) * b, y1 - 0.02, 0] }); }
      for (let i = 0; i < 13; i++) { const y = h * between(R, 0.42, 1), a = R() * TAU, l = between(R, 0.7, 1.7), bx = Math.sin(a) * l, bz = Math.cos(a) * l; p.id(); p.tube([0, y, 0], [bx, y + 0.5, bz], 0.02, 0.012, 4, g1(k)); for (let j = 0; j < 5; j++) { const c = Math.cos(a + (j - 2) * 0.42), s = Math.sin(a + (j - 2) * 0.42), q = 0.55 + (j % 3) * 0.7, x0 = bx * q, z0 = bz * q, y0 = y + 0.5 * q, L = between(R, 0.8, 1.35); const w = 0.085, pos = [x0, y0, z0, x0 + s * L * 0.4 + c * w, y0 - L * 0.16, z0 + c * L * 0.4 - s * w, x0 + s * L * 0.4 - c * w, y0 - L * 0.16, z0 + c * L * 0.4 + s * w, x0 + s * L, y0 - L * 0.62, z0 + c * L]; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex([0, 1, 2, 1, 3, 2]); g.computeVertexNormals(); p.id(SOFT); p.add(g, g1(k * between(R, 0.5, 1.1))); } } return p.geo(); };
    for (const [h, k, n] of [[11, 0.2, 48], [13.5, 0.34, 48], [9, 0.12, 30]]) { const L = []; for (let i = 0; i < n; i++) { const z = between(R, 10, -46), f = i % 2 ? 1 : -1, a = between(R, HALF + 1.6, 19); L.push({ x: f * a, y: (a - 8) * 0.3 - 0.3, z, s: between(R, 0.8, 1.15), r: R() * 6, rx: between(R, -0.06, 0.06), rz: between(R, -0.07, 0.07) }); } for (let i = 0; i < n * 0.6; i++) { const a = between(R, 0.35, PI - 0.35) * (i % 2 ? 1 : -1), r = between(R, 17.5, 25); L.push({ x: Math.sin(a) * r, y: 1.2, z: COURT.z + Math.cos(a) * r * 0.8, s: between(R, 0.8, 1.2), r: R() * 6 }); } along(make(h, k), this.M.leaf, L.filter((q) => q.z > GORGE[0] + 1.5), this.root, 30); }
  }
  // 둥근 마당: 돌 테두리와 낮은 담, 앞뒤의 문
  _court() {
    const R = this.R; for (const [C, y, r] of [[COURT, 0, 13], [YARD, FAR, 14]]) { const p = new Pen(); p.add(new THREE.RingGeometry(r - 0.55, r, 80).rotateX(-PI / 2), g1(0.5), { pos: [C.x, y + 0.03, C.z] }); p.id(); p.add(new THREE.RingGeometry(4.3, 4.6, 60).rotateX(-PI / 2), g1(0.62), { pos: [C.x, y + 0.03, C.z] }); p.id(SOFT); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; p.box(0.05, 0.01, r - 5.4, g1(0.66), { pos: [C.x + Math.sin(a) * (r + 4) / 2, y + 0.03, C.z + Math.cos(a) * (r + 4) / 2], rot: [0, a, 0] }); } p.mesh(this.M.p, this.root); }
    const w = new Pen(); for (let i = 0; i < 34; i++) { const a = i / 34 * TAU; if (Math.abs(Math.sin(a)) < 0.56) continue; w.id(); w.box(2.2, 1.0, 0.55, g1(0.8), { pos: [Math.sin(a) * 14.5, 0.5, COURT.z + Math.cos(a) * 14.5], rot: [0, a, 0], r: 0.05 }); w.id(); w.box(2.36, 0.24, 0.9, g1(0.16), { pos: [Math.sin(a) * 14.5, 1.1, COURT.z + Math.cos(a) * 14.5], rot: [0, a, 0] }); } w.mesh(this.M.p, this.root);
    this.gates = [this.stage.gateIn, this.stage.gateOut].map((o) => {
      const g = G(o.x, 0, o.z, this.root), p = new Pen(); for (const f of [-1, 1]) { p.id(); p.cyl(0.32, 0.36, 5.4, 14, g1(0.16), { pos: [f * 7.3, 2.7, 0] }); p.id(); p.cyl(0.5, 0.6, 0.5, 14, g1(0.6), { pos: [f * 7.3, 0.25, 0] }); } p.id(); p.box(16.4, 0.42, 0.42, g1(0.14), { pos: [0, 5.1, 0] }); p.box(15.6, 0.24, 0.3, g1(0.2), { pos: [0, 4.35, 0] }); for (let i = -5; i <= 5; i++) { p.id(); p.box(0.24, 0.56, 0.2, g1(0.3), { pos: [i * 1.4, 4.72, 0] }); } roof(p, 9.4, 1.9, 1.5, { col: g1(0.3), line: g1(0.08), under: g1(0.24), lift: 0.7, ridge: 0.72, gap: 0.62, y: 5.35 }); p.mesh(this.M.p, g);
      // 막는 먹: 아래에서 위로 그은 굵은 획들
      const b = new Pen(); for (let i = 0; i < 34; i++) { b.id(); const x = -6.9 + i / 33 * 13.8; blade(b, between(R, 3, 4.5), between(R, 0.4, 0.7), between(R, -0.5, 0.5), g1(0.05), g1(0.2), { x, z: between(R, -0.25, 0.25), r: between(R, -0.3, 0.3), n: 6 }); } const m = b.mesh(this.M.two, g); m.userData.k = o.on ? 1 : 0; return { o, m };
    });
  }
  // 골짜기: 양쪽 벼랑, 폭포, 떨어지는 바위
  _gorge() {
    const R = this.R, W = 40; this._crag((u, v, w) => [(u - 0.5) * 2 * W, -v * 26, GORGE[0] - 0.2 - w - v * 1.5], 90, 16, 0.42, 0.75, 0.21); this._crag((u, v, w) => [(0.5 - u) * 2 * W, FAR - v * 26, GORGE[1] + 0.2 + w + v * 1.5], 90, 16, 0.42, 0.75, 0.24);
    for (const f of [-1, 1]) this._crag((u, v, w) => [f * (15 + w * 1.6 + Math.sin(u * 7) * 2 + (1 - v) * 3), 17 + Math.sin(u * 9 + f) * 3 - v * 46, f > 0 ? GORGE[0] + 4 - u * 37 : GORGE[1] - 4 + u * 37], 50, 26, 0.2, 0.62, 0.3 + f * 0.05, 1.1);
    // 폭포
    const wf = this.fall = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 40, 1, 1), new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 } }, side: THREE.DoubleSide, vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }', fragmentShader: `varying vec2 vP; uniform float uT; void main() { float x = vP.x, y = vP.y + uT * 6.0, s = 0.0; for ( int i = 0; i < 5; i ++ ) { float f = float( i ), a = -1.7 + f * 0.85 + sin( y * 0.35 + f * 2.1 ) * 0.14; s = max( s, smoothstep( 0.09, 0.02, abs( x - a ) ) * smoothstep( -0.2, 0.7, sin( y * ( 0.8 + f * 0.17 ) + f * 4.0 ) ) ); } float e = smoothstep( 2.1, 1.7, abs( x ) + sin( y * 1.3 ) * 0.16 ); if ( e < 0.5 ) discard; gl_FragColor = vec4( vec3( 1.0 - s * 0.6 ), 0.5 ); }` })); wf.position.set(13.2, -3, -96); wf.rotation.y = -PI / 2; this.root.add(wf);
    // 바위: 윗면이 평평하고 밑이 뾰족하다. 위로 먹 줄이 길게 따라온다
    const p = new Pen(), g = new THREE.CylinderGeometry(1, 0.2, 1, 15, 5), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), a = Math.atan2(x, z), r = Math.hypot(x, z), k = y > 0.49 ? 1 + 0.05 * Math.sin(a * 5) : (1 + 0.16 * Math.sin(a * 4 + y * 5) + 0.09 * Math.sin(a * 9)) * (1 + (0.5 - Math.abs(y)) * 0.55); q.setXYZ(i, x * k, y > 0.49 ? y : y + 0.07 * Math.sin(a * 6) * r, z * k); } g.translate(0, -0.5, 0); g.computeVertexNormals(); p.free(g, (x, y) => g1(y > -0.02 ? 0.84 : cl(0.5 + y * 0.42, 0.1, 1)));
    const rock = p.geo(); this.rocks = this.stage.rocks.map((o, i) => { const m = new THREE.Mesh(rock, this.M.p); m.rotation.y = i * 1.7; m.userData.id = i; this.root.add(m); return m; });
    const l = new Pen(SOFT); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + R(), r = between(R, 0.3, 0.95), h = between(R, 1.2, 3.4); l.tube([Math.sin(a) * r, 0.1, Math.cos(a) * r], [Math.sin(a) * r, h, Math.cos(a) * r], 0.02, 0.002, 4, g1(0.5)); } const lg = l.geo(); this.lines = this.stage.rocks.map(() => { const m = new THREE.Mesh(lg, this.M.wash); this.root.add(m); return m; });
    // 발판이 떠오를 자리를 알리는 옅은 그늘은 두지 않는다(밑은 안개뿐)
  }
  _yard() {
    const g = this.pav = G(GATE.x, FAR, GATE.z - 3, this.root), p = new Pen(), R = this.R; p.box(7.2, 0.4, 5.6, g1(0.72), { pos: [0, 0.12, 0], r: 0.05 }); p.id(); p.box(6.8, 0.12, 5.2, g1(0.4), { pos: [0, 0.38, 0] }); for (const x of [-2.9, -1, 1, 2.9]) for (const z of [-2.1, 2.1]) { p.id(); p.cyl(0.16, 0.18, 3.1, 12, g1(0.12), { pos: [x, 1.95, z] }); p.id(); p.cyl(0.26, 0.3, 0.2, 12, g1(0.6), { pos: [x, 0.5, z] }); } p.id(); for (const z of [-2.1, 2.1]) p.box(6.2, 0.24, 0.2, g1(0.18), { pos: [0, 3.4, z] }); for (const x of [-2.9, 2.9]) p.box(0.2, 0.24, 4.4, g1(0.18), { pos: [x, 3.4, 0] }); p.id(); for (const x of [-2.9, 2.9]) for (let i = 0; i < 9; i++) p.box(0.06, 0.6, 0.06, g1(0.3), { pos: [x, 0.8, -2 + i * 0.5] }); for (const x of [-2.9, 2.9]) p.box(0.1, 0.09, 4.3, g1(0.16), { pos: [x, 1.12, 0] }); roof(p, 4.9, 3.9, 2.3, { col: g1(0.32), line: g1(0.07), under: g1(0.2), lift: 0.95, ridge: 0.42, gap: 0.5, y: 3.55 }); p.mesh(this.M.p, g);
    // 정자 뒤의 산과 양옆의 바위
    const s = new Pen(); stone(s, 1, g1(0.7), g1(0.14), R, { sy: 1.5, rough: 0.34 }); many(s.geo(), this.M.p, [{ x: -10, y: FAR, z: -143, s: [2.6, 2.4, 2.2], r: 1 }, { x: 10.6, y: FAR, z: -141, s: [2.2, 3, 2.3], r: 2.6 }, { x: -16, y: FAR + 1, z: -136, s: [3, 4, 3], r: 4 }, { x: 17, y: FAR + 1, z: -133, s: [3, 4.6, 3], r: 0.4 }, { x: -13, y: FAR + 1, z: -112, s: [2.4, 3.2, 2.4], r: 5 }, { x: 13, y: FAR + 1, z: -111, s: [2.6, 3.4, 2.4], r: 3 }], this.root);
  }
  // 소나무: 휜 줄기와 부채처럼 펼친 솔잎
  _pines() {
    const R = this.R, make = (f) => { const p = new Pen(), T = [[0, -0.5, 0], [f * 0.8, 1.8, 0.2], [f * 0.2, 3.6, -0.1], [f * 1.5, 5.4, 0.3], [f * 3.2, 6.4, 0.2]]; stem(p, T, 0.42, 0.12, g1(0.12), g1(0.24), 9); const pad = (x, y, z, r) => { p.id(); p.orb(r * 0.62, g1(0.4), { pos: [x, y - 0.02, z], scale: [1.25, 0.2, 1] }, 12, 6); p.id(SOFT); for (let k = 0; k < 74; k++) { const a = R() * TAU, q = Math.sqrt(R()) * r * 0.75, l = between(R, 0.45, 0.8), bx = x + Math.sin(a) * q * 1.25, bz = z + Math.cos(a) * q, t = 0.25 + q / r * 0.75; p.beam([bx, y, bz], [bx + Math.sin(a) * l * t, y + l * (1.15 - t * 0.7), bz + Math.cos(a) * l * t], 0.035, 0.01, g1(between(R, 0.06, 0.3))); } }; for (const [i, dx, dy, dz, r] of [[1, -1.7, 0.7, 0.3, 1.1], [2, -1.5, 0.5, -0.5, 1.25], [2, 1.5, 0.8, 0.9, 1.05], [3, 1.2, 0.9, -0.7, 1.35], [4, 0.9, 0.3, 0.3, 1.2], [3, -1.2, 0.8, 0.4, 1.1]]) { const b = T[i]; p.id(); stem(p, [b, [b[0] + dx * f * 0.6, b[1] + dy * 0.4, b[2] + dz * 0.6], [b[0] + dx * f, b[1] + dy, b[2] + dz]], 0.12, 0.05, g1(0.14)); pad(b[0] + dx * f, b[1] + dy, b[2] + dz, r); } return p.geo(); };
    const a = make(1), b = make(-1); many(a, this.M.two, [{ x: -11.5, y: 0.8, z: -76, s: 1.35, r: 0.2 }, { x: 8.6, y: FAR, z: -139, s: 1.2, r: 0.5 }, { x: -14, y: 9, z: -90, s: 1.1, r: 0.4 }, { x: -17, y: FAR + 2, z: -122, s: 1.5, r: 0.3 }], this.root); many(b, this.M.two, [{ x: 12, y: 0.9, z: -77, s: 1.3, r: -0.3 }, { x: -8.4, y: FAR, z: -141, s: 1.3, r: -0.4 }, { x: 15, y: 11, z: -99, s: 1.2, r: 0.2 }, { x: 17, y: FAR + 2, z: -119, s: 1.4, r: 2.6 }], this.root);
    const s = make(1); many(s, this.M.two, [{ x: CLIFF.x - 1.4, y: CLIFF.y - 0.3, z: CLIFF.z - 0.6, s: 0.6, r: 2.6 }], this.root);
  }

  // ---------------------------------------------------------------- 먹 병사
  _foes() {
    this.pool = []; const add = (kind, n) => { for (let i = 0; i < n; i++) { const [classId, look, two, sc] = KIND[kind], m = createCharacter({ classId, look, seed: i + 2, two }); m.inWorld = true; m.setOutline(false); m.group.rotation.order = 'YXZ'; m.group.scale.multiplyScalar(sc); for (const q of m._mats) q.color.setScalar(q === m.weaponMat ? 0.95 : kind === 'boss' ? 0.2 : 0.16); m.group.visible = false; this.scene.add(m.group); const s = blob('#14161c', 0.5); s.visible = false; this.scene.add(s); const o = { m, kind, s, f: null, st: '' };
      if (kind === 'boss') { const k = sealStamp(); k.scale.setScalar(0.42); k.position.set(0, 0.06, 0.155); m.bones[m.I.chest].add(k); o.seal = k; } this.pool.push(o); } };
    add('bow', 4); add('sword', 4); add('spear', 1); add('boss', 2);
    this.aims = Array.from({ length: 6 }, (_, i) => { const m = mark(i < 3 ? 1 : 2, '#1a1c22'); m.visible = false; this.root.add(m); return { m, id: 0 }; }); this.stains = [];
  }
  _foesTick(w, dt) {
    const st = this.stage, byId = new Map(this.pool.filter((o) => o.f).map((o) => [o.f.id, o]));
    for (const o of this.pool) if (o.f && (!o.f.on || !st.foes.includes(o.f))) { o.f = null; o.st = ''; o.m.group.visible = o.s.visible = false; o.m.stop(); }
    for (const f of st.foes) if (f.on && !byId.has(f.id)) { const o = this.pool.find((q) => !q.f && q.kind === f.kind); if (!o) continue; o.f = f; o.st = f.st; const g = o.m.group; g.visible = o.s.visible = true; g.position.set(f.x, f.y, f.z); g.rotation.y = f.r; o.pop = 0; o.m._at.on = false; if (o.seal) o.seal.visible = f.real; this.fx.burst(f.x, f.y + 0.9, f.z, { n: 18, col: '#14161c', col2: '#5a5e68', sp: 2, up: 2, size: 0.16, rad: 0.4 }); }
    for (const o of this.pool) { const f = o.f, m = o.m; if (!f) continue; const g = m.group; g.position.set(f.x, f.y, f.z); g.rotation.set(0, f.r, 0); o.s.position.set(f.x, f.y + 0.03, f.z); o.s.scale.setScalar(f.kind === 'boss' ? 0.95 : 0.6);
      if (o.st !== f.st) { if (f.st === 'wind') { const [n, at] = f.kind === 'bow' ? ['shoot', 0.42] : f.kind === 'sword' ? [f.id % 2 ? 'slashR' : 'slashDown', 0.34] : f.kind === 'spear' ? ['pThrustR', 0.34] : f.k === 'dash' ? ['gStore', 0.9] : f.k === 'call' ? ['roar', 0.5] : [f.no % 2 ? 'gSweepR' : 'gWhirl', 0.4]; m.play(n, f.t / at); } else if (f.st === 'dash') m.play('gSplit', 0.95); else if (f.st === 'idle' && f.safe > 0) m.play('hit', 0.5); o.st = f.st; }
      m.setMove(f.sp > 0.2 ? Math.min(1, f.sp / 5) : 0); m.alertT = 4; m.update(Math.max(1e-4, w)); }
    for (const a of this.aims) { const f = a.id && st.foes.find((q) => q.id === a.id), on = !!f && f.on && f.st === 'wind'; a.m.visible = on; if (!on) { a.id = 0; continue; } a.m.position.set(f.x, f.y + 0.05, f.z); a.m.material.uniforms.uK.value = 1 - f.t / f.wait; } void dt;
  }
  // 화살과 뒤를 따르는 먹 줄
  _flying() {
    const p = new Pen(0.7); p.cyl(0.02, 0.02, 1.1, 6, g1(0.05), { rot: [PI / 2, 0, 0] }); p.cone(0.055, 0.2, 5, g1(0.03), { pos: [0, 0, 0.63], rot: [PI / 2, 0, 0] }); for (let i = 0; i < 3; i++) p.box(0.012, 0.16, 0.26, g1(0.1), { pos: [Math.sin(i * 2.1) * 0.05, Math.cos(i * 2.1) * 0.05, -0.46], rot: [0, 0, -i * 2.1] }); this.arr = new THREE.InstancedMesh(p.geo(), this.M.p, 48); const t = new Pen(SOFT); for (const [x, y, l] of [[0, 0, 3.8], [0.06, 0.05, 2.4], [-0.06, 0.03, 3]]) t.beam([x, y, -0.5], [x, y, -0.5 - l], 0.035, 0.004, g1(0.1)); this.trail = new THREE.InstancedMesh(t.geo(), this.M.wash, 48); for (const m of [this.arr, this.trail]) { m.frustumCulled = false; m.count = 0; this.root.add(m); } this.o3 = new THREE.Object3D();
  }
  // 허공에 뜬 매화 꽃잎: 때가 멎으면 함께 멎는다. 이 그림에서 붉은 것은 꽃잎과 낙관뿐
  _petals() { const p = new Pen(SOFT); const g = new THREE.CircleGeometry(0.07, 7); g.scale(1, 0.72, 1); p.add(g, '#d8342c'); const n = this.nP = 90, R = this.R; this.pet = new THREE.InstancedMesh(p.geo(), this.M.two, n); this.pet.frustumCulled = false; this.P = Array.from({ length: n }, () => ({ x: between(R, -15, 15), y: between(R, -1, 8), z: between(R, -24, 8), a: R() * 6, s: between(R, 0.6, 1.3), v: between(R, 0.35, 0.8) })); this.root.add(this.pet); }

  on(e) {
    const { fx, sfx, cam } = this, f = e.id && this.stage.foes.find((q) => q.id === e.id); switch (e.e) {
      case 'cut': { const d = this.hero.cut(); fx.slash(e.x, e.y + 0.95, e.z, e.r, { dir: d, col: '#101218', big: 1.06, tilt: 0.16 }); fx.burst(e.x + Math.sin(e.r) * 1.6, e.y + 1, e.z + Math.cos(e.r) * 1.6, { n: 9, col: '#101218', sp: 3.4, up: 2, size: 0.09, rad: 0.7 }); sfx.play('brushCut'); break; }
      case 'clink': fx.burst(e.x, e.y, e.z, { n: 9, col: '#101218', sp: 3, up: 3, size: 0.07 }); sfx.play('clink'); cam.shake(0.16); break;
      case 'shot': sfx.play('arrow', { gain: 0.5 }); break;
      case 'aim': { const a = this.aims.find((q) => !q.id && (q.m.material.defines.SHAPE === 2) === (e.w < 0.4)); if (a) { a.id = e.id; a.m.rotation.y = e.a; a.m.scale.setScalar(e.r); a.m.material.uniforms.uW.value = e.w < 0.4 ? 0.85 / e.r : e.w; } break; }
      case 'swing': if (f) { fx.slash(f.x, f.y + 1, f.z, f.r, { col: '#33363e', big: e.big ? 1.62 : 0.86, dir: f.id % 2 ? 1 : -1, life: 0.42 }); sfx.play('swing', { gain: 0.6 }); if (e.big) cam.shake(0.25); } break;
      case 'kill': fx.burst(e.x, e.y + 1, e.z, { n: e.big ? 90 : 42, col: '#0e1016', col2: '#4a4e58', sp: e.big ? 6 : 4, up: 4.4, g: 7, size: e.big ? 0.3 : 0.2, rad: 0.5, life: 1.1 }); this._stain(e.x, e.y, e.z, e.big ? 2.6 : 1.3); sfx.play('inkKill'); cam.shake(e.big ? 0.8 : 0.34); break;
      case 'gate': sfx.play(e.n === 1 ? 'gateShut' : 'gateOpen'); if (e.n === 2) for (const o of this.gates) for (let i = -3; i <= 3; i++) fx.burst(o.o.x + i * 2, 1.6, o.o.z, { n: 9, col: '#14161c', sp: 1.6, up: 2, size: 0.24, rad: 1, life: 1 }); break;
      case 'wave': sfx.play('alarm'); break;
      case 'boss': sfx.play('drumLow'); break;
      case 'bossHit': cam.shake(0.7); sfx.play('inkKill'); fx.burst(e.x, e.y + 1.3, e.z, { n: 44, col: '#0e1016', col2: '#c8342c', sp: 5, up: 5, size: 0.2, rad: 0.5 }); break;
      case 'split': sfx.play('stealth'); fx.burst(e.x, FAR + 1, e.z, { n: 50, col: '#14161c', col2: '#5a5e68', sp: 3, up: 3, size: 0.26, rad: 0.7 }); break;
      case 'guard': sfx.play('clang'); cam.shake(0.4); fx.burst(e.x, e.y + 1.2, e.z, { n: 14, col: '#f4f2ea', col2: '#14161c', sp: 5, up: 3, size: 0.09 }); break;
      case 'call': sfx.play('horn'); break;
      case 'bolt': this._bolts(e.at.length ? e.at : [[this.me.x, this.me.y, this.me.z - 5]]); cam.shake(1); sfx.play('thunder'); break;
      default:
    }
  }
  _stain(x, y, z, r) { const b = blob('#14161c', 0.62); b.position.set(x, y + 0.035, z); b.scale.setScalar(0.1); b.userData.r = r * 0.8; this.scene.add(b); this.stains.push(b); if (this.stains.length > 12) { const o = this.stains.shift(); o.removeFromParent(); o.geometry.dispose(); } }
  _bolts(L) { this.bolts?.removeFromParent(); const p = new Pen(), R = Math.random; for (const [x, y, z] of L) { for (let k = 0; k < 3; k++) { p.id(); let q = [x, y, z]; for (let i = 1; i <= 9; i++) { const n = [x + (R() - 0.5) * (1.2 + i * 0.26), y + i * 1.7, z + (R() - 0.5) * (1.2 + i * 0.26)]; p.beam(q, n, 0.09 + i * 0.02, 0.09 + i * 0.02, k ? g1(0.06) : '#d8342c'); q = n; } } this.fx.ring(x, y, z, { r: 3.4, col: '#14161c', life: 0.5 }); } this.bolts = p.mesh(this.M.p, this.scene); this.boltT = 0.34; }

  update(dt) {
    const st = this.stage, me = this.me, w = st.down > 0 ? 0 : Math.min(dt, 0.1) * st.flow; this.t += dt; this.f += (st.flow - this.f) * Math.min(1, dt * 9); this.paint.u.uFlow.value = this.f; this.fall.material.uniforms.uT.value = st.wt;
    this.brushM.visible = !this.hero.form;
    this._foesTick(w, dt);
    st.rocks.forEach((o, i) => { const m = this.rocks[i], l = this.lines[i], v = o.on && o.y1 > -11.5; m.visible = l.visible = v && Math.abs(me.z + 90) < 70; if (!m.visible) return; const k = cl((14.6 - o.y1) / 2.4, 0.01, 1), h = o.r * 1.35; m.position.set(o.x, o.y1, o.z); m.scale.set(o.r * 1.06 * k, h * k, o.r * 1.06 * k); l.position.set(o.x, o.y1, o.z); l.scale.set(o.r, (0.35 + this.f * 0.9) * k, o.r); });
    const o = this.o3; let n = 0; for (const a of st.arrows) { if (n >= 48) break; o.position.set(a.x, a.y, a.z); o.rotation.set(0, Math.atan2(a.vx, a.vz), 0); o.scale.setScalar(1.15); o.updateMatrix(); this.arr.setMatrixAt(n, o.matrix); this.trail.setMatrixAt(n++, o.matrix); } for (const m of [this.arr, this.trail]) { m.count = n; m.instanceMatrix.needsUpdate = true; }
    for (let i = 0; i < this.nP; i++) { const p = this.P[i]; p.y -= p.v * w * 1.4; p.x += Math.sin(st.wt * 1.3 + p.a) * w * 0.9 + w * 0.5; p.z += Math.cos(st.wt * 0.9 + p.a) * w * 0.5; if (p.y < me.y - 1.5) p.y += 10; if (p.y > me.y + 9) p.y -= 10; if (p.x > me.x + 15) p.x -= 30; if (p.x < me.x - 15) p.x += 30; if (p.z > me.z + 9) p.z -= 34; if (p.z < me.z - 25) p.z += 34; o.position.set(p.x, p.y, p.z); o.rotation.set(st.wt * p.v * 2 + p.a, p.a + st.wt * p.v, p.a * 2); o.scale.setScalar(p.s); o.updateMatrix(); this.pet.setMatrixAt(i, o.matrix); } this.pet.instanceMatrix.needsUpdate = true;
    for (const g of this.gates) { const t = g.o.on ? 1 : 0; g.m.userData.k += (t - g.m.userData.k) * Math.min(1, dt * (t ? 7 : 3)); g.m.visible = g.m.userData.k > 0.02; g.m.scale.y = g.m.userData.k; }
    for (const b of this.stains) b.scale.setScalar(b.scale.x + (b.userData.r - b.scale.x) * Math.min(1, dt * 5));
    if (this.boltT > 0) { this.boltT -= dt; this.bolts.visible = Math.sin(this.boltT * 60) > -0.4; if (this.boltT <= 0) { this.bolts.removeFromParent(); this.bolts.geometry.dispose(); this.bolts = null; } }
    this.seals.forEach((m, i) => { const s = st.seals[i]; m.visible = !s.got && (i !== 2 || s.y > -9); m.position.set(s.x, s.y + Math.sin(this.t * 2 + i) * 0.1, s.z); m.rotation.y = this.t * 1.3; m.scale.setScalar(1.25); });
  }
  // 골짜기에서는 디딘 바위 위에 그늘을 떨군다
  floor() { const st = this.stage, me = this.me; if (me.z > GORGE[0] || me.z < GORGE[1]) return undefined; let y = -40; for (const o of st.rocks) if (o.on && o.y1 <= me.y + 0.3 && o.y1 > y && Math.hypot(me.x - o.x, me.z - o.z) < o.r + 0.15) y = o.y1; return y; }
  view(c) { const z = this.me.z, g = z < GORGE[0] + 2 && z > GORGE[1], fight = this.stage.foes.some((f) => f.on && f.kind !== 'bow'); c.dist = g ? 7.6 : fight ? 7.6 : 6.6; c.pitch0 = g ? 0.42 : fight ? 0.34 : 0.2; c.up = g ? 0 : 0.7; }
  dispose() { for (const o of this.pool) o.m.dispose(); }
}

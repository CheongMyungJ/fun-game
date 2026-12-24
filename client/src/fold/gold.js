// 셋째 폭 「등불이 비춘 곳」의 무대: 금선으로만 그려진 밤의 강. 빛이 닿은 자리에만 색이 돌고 길이 생긴다(규칙은 shared/fold/goldnight.js)
import * as THREE from 'three';
import { ISLES, HALL, WALL1, WALL2, STONE, HIGH, SHADE, DOOR } from '@shared/fold/goldnight.js';
import { createCharacter } from '../models/character.js';
import { Pen, pigment, glow, many, blade, petal, stem, stone, sealStamp, roof, scroll, skin, rnd, between, mix, SOFT, LIGHTS, TAU, PI } from './kit.js';
import { goldScroll } from './art.js';

const G = (x, y, z, parent) => { const g = new THREE.Group(); g.position.set(x, y, z); parent?.add(g); return g; }, cl = (v, a, b) => Math.max(a, Math.min(b, v)), Z = new THREE.Vector3();
const BRAZIER = { x: 3.4, z: -115.4 };

export class GoldView {
  constructor(ctx) {
    Object.assign(this, ctx); this.t = 0; this.root = new THREE.Group(); this.scene.add(this.root); this.R = rnd(33); this.amb = 0.13; skin.uAmb.value = this.amb;
    this.M = { p: pigment(), two: pigment({ side: THREE.DoubleSide }), leaf: pigment({ side: THREE.DoubleSide, sway: [0.3, 0.07] }), glow: glow(), add: glow({ add: true }) };
    this.root.add(scroll(goldScroll(), 300, 200, -36));
    this._water(); this._isles(); this._ways(); this._walls(); this._stone(); this._hall(); this._shade(); this._lamp(); this._flies();
    this.seals = this.stage.seals.map(() => { const m = sealStamp(); this.root.add(m); return m; });
  }
  _water() {
    const m = this.water = new THREE.Mesh(new THREE.PlaneGeometry(150, 250), new THREE.ShaderMaterial({ defines: { N: LIGHTS }, uniforms: { uT: { value: 0 }, uLit: skin.uLit, uLitK: skin.uLitK }, vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4( position, 1.0 ); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `varying vec3 vW; uniform float uT; uniform vec4 uLit[ N ]; uniform float uLitK[ N ];
        void main() { vec2 p = vW.xz * vec2( 0.42, 0.62 ); float row = floor( p.y ), f = fract( p.y ), x = p.x + mod( row, 2.0 ) * 0.5 + sin( uT * 0.5 + row * 0.7 ) * 0.1;
          vec2 q = vec2( fract( x ) - 0.5, f ); float d = length( q ), a = 0.0; for ( int i = 0; i < 3; i ++ ) a = max( a, smoothstep( 0.03, 0.008, abs( d - 0.49 + float( i ) * 0.14 ) ) );
          float L = 0.0; for ( int i = 0; i < N; i ++ ) if ( uLit[ i ].w > 0.0 ) L = max( L, uLitK[ i ] * ( 1.0 - smoothstep( 0.2, 1.7, length( vW.xz - uLit[ i ].xz ) / uLit[ i ].w ) ) );
          float s = 0.5 + 0.5 * sin( vW.x * 0.17 + uT * 0.3 ) * sin( vW.z * 0.23 - uT * 0.25 );
          vec3 c = vec3( 0.035, 0.06, 0.15 ) + vec3( 0.95, 0.72, 0.34 ) * a * ( 0.1 + 0.16 * s + 0.75 * L ) + vec3( 0.16, 0.12, 0.06 ) * L; gl_FragColor = vec4( c, 0.07 ); }` })); m.rotation.x = -PI / 2; m.position.set(0, -0.62, -84); this.root.add(m);
  }
  // 섬: 물에 뜬 바위와 풀, 소나무, 연꽃
  _isles() {
    const R = this.R; for (const [k, I] of ISLES.entries()) {
      const p = new Pen(), n = 64, H = 5, pos = [], col = [], idx = [], c = new THREE.Color(), w = (a) => 1 + 0.03 * Math.sin(a * 5 + k) + 0.02 * Math.sin(a * 11);
      const ring = [[0, 0, '#9a8a56'], [0.6, 0, '#a08c58'], [0.93, 0, '#8f8450'], [1.02, -0.05, '#7c7466'], [1.07, -0.35, '#6a6258'], [1.0, -1.2, '#4a463e']]; ring.forEach(([r, y, q], j) => { for (let i = 0; i <= n; i++) { const a = i / n * TAU, rr = I.r * r * (j > 1 ? w(a) : 1) * (j > 3 ? 1 + 0.06 * Math.sin(a * 9 + j) : 1); pos.push(Math.sin(a) * rr, y, Math.cos(a) * rr); c.set(q); if (j < 3) c.multiplyScalar(0.92 + 0.12 * Math.sin(a * 3 + j * 2)); col.push(c.r, c.g, c.b); } }); for (let j = 0; j < H; j++) for (let i = 0; i < n; i++) { const q = j * (n + 1) + i; idx.push(q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); p.add(g, null); p.mesh(this.M.p, G(I.x, 0, I.z, this.root));
    }
    const s = new Pen(); stone(s, 0.6, '#a89c84', '#4c463c', R, { sy: 0.7, rough: 0.26 }); const L = []; for (const I of ISLES) for (let i = 0; i < I.r * 4.4; i++) { const a = R() * TAU, r = I.r * between(R, 1.0, 1.14); if (Math.abs(Math.sin(a)) < 0.42 && I.r > 3) continue; L.push({ x: I.x + Math.sin(a) * r, y: between(R, -0.5, -0.1), z: I.z + Math.cos(a) * r, s: between(R, 0.4, 1.3), r: R() * 6 }); } L.push(...[[7, -9, 2.2], [-8, -7, 1.8], [-8.4, -38, 2.4], [8.6, -34, 2], [-7.6, -73, 2], [7.4, -77, 2.3], [-8, -117, 2.4], [8, -113, 2]].map(([x, z, q]) => ({ x, y: -0.4, z, s: q, r: x }))); many(s.geo(), this.M.p, L, this.root);
    const t = new Pen(); for (let i = 0; i < 9; i++) { t.id(); const c = i % 2 ? '#5f8a4a' : '#7a9a50'; blade(t, between(R, 0.7, 1.5), 0.11, between(R, 0.4, 1.1), c, '#c0c870', { r: i / 9 * TAU, x: between(R, -0.1, 0.1), n: 5 }); } const T = []; for (const I of ISLES) for (let i = 0; i < I.r * 2.6; i++) { const a = R() * TAU, r = I.r * between(R, 0.66, 0.97); if (Math.abs(Math.sin(a)) * r < 1.9) continue; T.push({ x: I.x + Math.sin(a) * r, z: I.z + Math.cos(a) * r, y: 0, s: between(R, 0.6, 1.25), r: R() * 6 }); } many(t.geo(), this.M.leaf, T, this.root);
    // 연잎과 연꽃: 금선 두른 그릇처럼
    const l = new Pen(), dg = new THREE.CircleGeometry(1, 22, 0.25, TAU - 0.5); dg.rotateX(-PI / 2); l.add(dg, '#3f7a5a'); for (let i = 0; i < 7; i++) l.beam([0, 0.01, 0], [Math.sin(0.6 + i * 0.8) * 0.94, 0.01, Math.cos(0.6 + i * 0.8) * 0.94], 0.02, 0.012, '#c8d890'); const f = new Pen(); for (const [n, a, len, c1] of [[8, 1.0, 0.85, '#f0a0b8'], [7, 0.55, 0.8, '#f6c0cc'], [4, 0.2, 0.62, '#fbdce0']]) for (let i = 0; i < n; i++) { f.id(); petal(f, len, 0.25, '#fff6ee', c1, { rot: [-(PI / 2 - a), i / n * TAU + a * 3, 0], order: 'YXZ', lift: 0.05, droop: -0.12, cup: 0.5, n: 5, m: 2 }); } f.id(); f.orb(0.16, '#f2c94c', { pos: [0, 0.12, 0] });
    const LL = [], FF = []; for (let i = 0; i < 70; i++) { const z = between(R, 6, -170), x = (R() < 0.5 ? -1 : 1) * between(R, 5, 24); if (ISLES.some((I) => Math.hypot(x - I.x, z - I.z) < I.r + 1.6) || z < -119 && Math.abs(x) < 7 || Math.hypot(x + 9.4, z + 104.6) < 3) continue; const q = between(R, 0.6, 1.5); LL.push({ x, y: -0.52, z, s: q, r: R() * 6 }); if (i % 3 === 0) FF.push({ x: x + q * 0.7, y: -0.42, z: z + 0.5, s: between(R, 0.7, 1.2), r: R() * 6 }); } many(l.geo(), this.M.two, LL, this.root); many(f.geo(), this.M.two, FF, this.root);
    // 솔 세 그루
    const P = new Pen(); stem(P, [[0, -0.4, 0], [0.5, 1.5, 0.1], [0, 3, -0.1], [1, 4.4, 0.2]], 0.3, 0.1, '#7a4a30', '#8a5a3a', 8); for (const [x, y, z, r] of [[-1, 2.4, 0.2, 0.95], [1.3, 3, 0.3, 1], [-0.8, 3.7, -0.4, 0.85], [1.2, 4.7, 0.2, 1.15]]) { P.id(); P.orb(r, '#2f6a4a', { pos: [x, y, z], scale: [1.3, 0.34, 1] }, 16, 8); for (let k = 0; k < 9; k++) { const a = k / 9 * TAU; P.id(); P.add(new THREE.TorusGeometry(r * 0.36, 0.025, 4, 12, PI), '#c8d890', { pos: [x + Math.sin(a) * r * 0.72, y + r * 0.18, z + Math.cos(a) * r * 0.58], rot: [0, a, 0] }); } } many(P.geo(), this.M.p, [{ x: -5.2, z: -6, s: 1.1, r: 0.4 }, { x: 5.4, z: -39, s: 1.25, r: 2.8 }, { x: -4.6, z: -77, s: 1.1, r: 1 }, { x: 5.2, z: -119.4, s: 1.2, r: 3 }, { x: 10.6, z: -21.6, s: 0.8, r: 2 }], this.root);
    // 범만 오르는 바위
    const h = new Pen(); stone(h, 1.62, '#a89c84', '#4c463c', R, { sy: 1.4, rough: 0.2, moss: '#7a9a50' }); const hm = h.mesh(this.M.p, G(HIGH.x, 0, HIGH.z, this.root)); hm.geometry.computeBoundingBox(); hm.position.y = HIGH.y - hm.geometry.boundingBox.max.y + 0.05; const h2 = new Pen(); stone(h2, 2, '#8f8470', '#3c372f', R, { sy: 0.8 }); h2.mesh(this.M.p, G(HIGH.x, -0.4, HIGH.z, this.root));
  }
  // 비춰야 생기는 것: 다리 널과 디딤돌
  _ways() {
    const p = new Pen(); p.box(1, 0.13, 1.1, '#c8462e', { r: 0.03 }); p.id(); for (const x of [-0.46, 0.46]) p.box(0.05, 0.15, 1.12, '#e8b84a', { pos: [x, 0.004, 0] }); p.id(SOFT); for (const z of [-0.26, 0.04, 0.3]) p.box(0.86, 0.006, 0.02, '#8f2a1c', { pos: [0, 0.068, z] }); const pg = p.geo();
    const t = new Pen(), tg = new THREE.CylinderGeometry(1, 0.92, 0.22, 26); t.add(tg, '#6fae7a'); t.id(); t.add(new THREE.TorusGeometry(0.62, 0.035, 5, 30).rotateX(PI / 2), '#f0d078', { pos: [0, 0.115, 0] }); for (let i = 0; i < 6; i++) { t.id(); petal(t, 0.5, 0.17, '#f8e4a0', '#e8a83a', { pos: [0, 0.118, 0], rot: [0, i / 6 * TAU, 0], lift: 0, droop: 0, n: 5, m: 1 }); } const tgeo = t.geo();
    this.ways = this.stage.solids.filter((o) => o.plank || o.tile).map((o, i) => { const m = new THREE.Mesh(o.plank ? pg : tgeo, this.M.p); m.position.set(o.x, -0.07, o.z); if (o.plank) { m.rotation.y = o.a; m.scale.set(o.hw * 2, 1, 1); } else { m.position.y = -0.11; m.scale.setScalar(o.r * 0.96); m.rotation.y = i * 2.1; } m.visible = false; this.root.add(m); return { o, m, k: 0, sx: m.scale.x, sz: m.scale.z, y: m.position.y }; });
  }
  // 비추면 생기는 담: 금칠한 병풍
  _walls() {
    this.wallM = [[this.stage.wall1, 6.4, 8], [this.stage.wall2, 2.6, 4]].map(([o, hw, n]) => {
      const g = G(o.x, 0, o.z, this.root), p = new Pen(), w = hw * 2 / n; for (let i = 0; i < n; i++) { const x = -hw + w * (i + 0.5), a = (i % 2 ? 1 : -1) * 0.22, P = (dx, dy, dz) => [x + Math.cos(a) * dx + Math.sin(a) * dz, dy, -Math.sin(a) * dx + Math.cos(a) * dz], ro = [0, a, 0]; p.id(); p.box(w * 1.01, 3.3, 0.07, '#8a2c22', { pos: P(0, 1.68, 0), rot: ro }); for (const f of [1, -1]) { p.id(); p.box(w * 0.88, 2.95, 0.02, '#e8b850', { pos: P(0, 1.72, f * 0.042), rot: ro });
          // 폭마다 모란과 구름
          const Y = 1.1 + ((i * 7) % 5) * 0.2; p.id(); p.tube(P(0.1, 0.35, f * 0.06), P(-0.12, Y, f * 0.06), 0.025, 0.02, 5, '#3f7a4a'); for (const [dx, dy, r] of [[-0.3, 0.75, 0.24], [0.28, 0.6, 0.22]]) { p.id(); p.orb(r, '#4f9a5a', { pos: P(dx * w * 0.6, dy, f * 0.058), scale: [1.3, 0.8, 0.1], rot: ro }, 10, 6); } for (let k = 0; k < 6; k++) { p.id(); const t = k / 6 * TAU; p.orb(0.2, k % 2 ? '#e2564a' : '#c8362e', { pos: P(-0.12 + Math.cos(t) * 0.2, Y + 0.1 + Math.sin(t) * 0.18, f * 0.062), scale: [1, 1, 0.12], rot: ro }, 10, 6); } p.id(); p.orb(0.13, '#fff0c0', { pos: P(-0.12, Y + 0.1, f * 0.075), scale: [1, 1, 0.12], rot: ro }, 9, 6); p.id(); for (const dy of [0, 0.13]) p.box(w * (0.5 - dy), 0.045, 0.01, '#fff4d0', { pos: P(dy * 0.8, 2.75 - dy, f * 0.058), rot: ro }); } } p.mesh(this.M.p, g); g.visible = false; return { o, g, k: 0 };
    });
  }
  _stone() {
    const g = G(STONE.x, 0, STONE.z, this.root), p = new Pen(), C = '#a8a294', D = '#7c766a'; p.cyl(0.62, 0.72, 0.26, 8, D, { pos: [0, 0.13, 0] }); p.id(); p.cyl(0.5, 0.6, 0.16, 8, C, { pos: [0, 0.34, 0] }); p.id(); p.cyl(0.16, 0.2, 0.62, 8, C, { pos: [0, 0.72, 0] }); p.id(); p.cyl(0.52, 0.3, 0.2, 8, C, { pos: [0, 1.12, 0] }); for (const a of [0, 1, 2, 3]) { p.id(); p.box(0.13, 0.5, 0.13, C, { pos: [Math.sin(a * PI / 2 + PI / 4) * 0.36, 1.46, Math.cos(a * PI / 2 + PI / 4) * 0.36], rot: [0, a * PI / 2 + PI / 4, 0] }); } p.id(); p.lathe([[0.06, 2.12], [0.12, 2.0], [0.2, 1.94], [0.5, 1.84], [0.74, 1.72], [0.7, 1.68], [0.3, 1.7]], 8, D); p.id(); p.orb(0.13, C, { pos: [0, 2.2, 0], scale: [1, 1.2, 1] }, 10, 8); p.mesh(this.M.two, g); this.stoneFire = this._fire(0.24); this.stoneFire.position.set(STONE.x, 1.3, STONE.z); this.root.add(this.stoneFire); this.stoneFire.visible = false;
    // 붓을 대라는 표시: 석등 앞에 떠 있는 붓털 하나
    const b = G(BRAZIER.x, 0, BRAZIER.z, this.root), q = new Pen(); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; q.id(); q.tube([Math.sin(a) * 0.5, 0, Math.cos(a) * 0.5], [Math.sin(a) * 0.3, 0.8, Math.cos(a) * 0.3], 0.05, 0.05, 6, '#5a4a3a'); } q.id(); q.lathe([[0.16, 0.7], [0.5, 0.82], [0.58, 1.08], [0.5, 1.08], [0.42, 0.9], [0.05, 0.84]], 18, '#8a7a60'); q.mesh(this.M.two, b); const f = this._fire(0.42); f.position.y = 0.95; b.add(f); this.fires = [f, this.stoneFire];
  }
  _fire(s) { const g = new THREE.Group(), p = new Pen(); for (const [r, h, c] of [[1, 2.5, '#e8582a'], [0.7, 1.9, '#ffa63a'], [0.4, 1.2, '#fff0b0']]) { p.lathe([[0, 0], [r * 0.7, h * 0.12], [r * 0.8, h * 0.3], [r * 0.45, h * 0.62], [r * 0.14, h * 0.88], [0, h]], 12, c, { pos: [0, 0, r === 1 ? -0.1 : r === 0.4 ? 0.3 : 0.1] }); } p.mesh(this.M.glow, g); g.scale.setScalar(s); g.userData.s = s; return g; }
  // 긴 마루: 기둥과 들보, 문살. 끝에 불 켜진 방
  _hall() {
    const L = HALL.z0 - HALL.z1, zc = (HALL.z0 + HALL.z1) / 2, g = this.root, p = new Pen(); for (let i = 0; i < 36; i++) { p.id(); p.box(9.4, 0.14, L / 36 * 0.985, i % 2 ? '#8a5a38' : '#7c4e30', { pos: [0, -0.07, HALL.z0 - (i + 0.5) * L / 36] }); } p.id(); for (const x of [-4.8, 4.8]) p.box(0.3, 0.42, L, '#5a3622', { pos: [x, -0.2, zc] }); for (const x of [-4.4, 4.4]) for (let i = 0; i <= 7; i++) { const z = HALL.z0 - 0.6 - i * 4.9; p.id(); p.cyl(0.2, 0.22, 4.6, 12, '#a83a28', { pos: [x, 2.3, z] }); p.id(); p.box(0.34, 0.24, 1.3, '#3f7a6a', { pos: [x, 4.55, z] }); p.box(1.3, 0.22, 0.28, '#3f7a6a', { pos: [x * 0.94, 4.7, z] }); p.id(); p.box(9, 0.3, 0.28, '#8a4a2e', { pos: [0, 4.95, z] }); } p.id(); for (const x of [-4.4, 4.4]) p.box(0.24, 0.34, L, '#a83a28', { pos: [x, 4.9, zc] }); p.mesh(this.M.p, g);
    // 난간 문살
    const w = new Pen(); for (const x of [-4.42, 4.42]) for (let i = 0; i < 7; i++) { const z0 = HALL.z0 - 0.9 - i * 4.9, z1 = z0 - 4.3; w.id(); for (const y of [0.16, 0.95]) w.box(0.09, 0.1, 4.3, '#c8923a', { pos: [x, y, (z0 + z1) / 2] }); for (let k = 0; k <= 8; k++) w.box(0.05, 0.76, 0.05, '#c8923a', { pos: [x, 0.55, z0 - k * 0.53] }); } w.mesh(this.M.p, g);
    // 끝 방: 문살 달린 벽과 열린 문, 겹처마
    const r = G(0, 0, HALL.z1 + 1.1, g), q = new Pen(); for (const f of [-1, 1]) { q.id(); q.box(3.1, 4.4, 0.24, '#7a4a30', { pos: [f * 3.1, 2.2, -0.2] }); for (let k = 0; k < 2; k++) { q.id(); q.box(1.2, 2.7, 0.04, '#ffe9b8', { pos: [f * (2.3 + k * 1.35), 1.7, -0.06] }); q.id(); for (let i = 0; i <= 4; i++) q.box(0.04, 2.7, 0.05, '#5a3420', { pos: [f * (2.3 + k * 1.35) - 0.6 + i * 0.3, 1.7, -0.03] }); for (let i = 0; i <= 6; i++) q.box(1.2, 0.04, 0.05, '#5a3420', { pos: [f * (2.3 + k * 1.35), 0.35 + i * 0.45, -0.03] }); } } q.id(); q.box(9.4, 1.3, 0.3, '#7a4a30', { pos: [0, 3.9, -0.2] }); q.id(); q.box(3.2, 0.2, 0.5, '#a83a28', { pos: [0, 3.2, 0] }); roof(q, 6.8, 2.6, 1.9, { col: '#33405e', line: '#e8c468', under: '#3f7a6a', lift: 0.9, ridge: 0.6, gap: 0.6, y: 4.7, z: 0.8 }); q.mesh(this.M.p, r);
    const back = new Pen(); back.box(3.1, 3.2, 0.1, '#f8cf80', { pos: [0, 1.6, -2.4] }); back.id(); back.box(0.1, 3.2, 2.2, '#c88a4a', { pos: [-1.6, 1.6, -1.3] }); back.box(0.1, 3.2, 2.2, '#c88a4a', { pos: [1.6, 1.6, -1.3] }); back.id(); back.box(3.2, 0.1, 2.3, '#8a5a38', { pos: [0, 0.02, -1.3] }); const bm = this.roomLit = new THREE.Group(); back.mesh(this.M.glow, bm); r.add(bm);
    // 앉은뱅이 상과 두루마리, 그 뒤에 앉은 할아버지
    const d = new Pen(); d.box(1.3, 0.08, 0.6, '#a83a28', { pos: [0, 0.5, -0.9] }); for (const x of [-0.55, 0.55]) d.box(0.08, 0.46, 0.5, '#7a2a1c', { pos: [x, 0.25, -0.9] }); d.id(); d.box(0.8, 0.015, 0.42, '#fff6e0', { pos: [0, 0.55, -0.88] }); d.id(); d.cyl(0.09, 0.07, 0.07, 12, '#2a2a34', { pos: [0.5, 0.58, -0.86] }); d.mesh(this.M.p, r);
    const c = this.gramp = createCharacter({ npcLook: 'painter' }); c.setOutline(false); c.group.position.set(0, 0.06, HALL.z1 + 1.1 - 1.75); this.scene.add(c.group); c.setSit?.({ h: 0.1, low: true, easy: true });
  }
  // 어둑시니: 크기가 곧 겁. 먹보다 검은 몸에 눈만 금빛이다
  _shade() {
    const g = this.sh = G(SHADE.x, 0, SHADE.z, this.root), p = new Pen(), B = '#05070f', prof = [[0.02, 0], [0.62, 0.02], [0.66, 0.2], [0.56, 0.55], [0.52, 0.95], [0.6, 1.35], [0.6, 1.62], [0.46, 1.92], [0.2, 2.1], [0, 2.14]];
    const geo = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 40), q = geo.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), a = Math.atan2(x, z), k = 1 + (y < 0.4 ? 0.16 * Math.sin(a * 7) * (0.4 - y) * 2.5 : 0) + 0.03 * Math.sin(a * 3 + y * 4); q.setXYZ(i, x * k, y, z * k * 0.86); } geo.computeVertexNormals(); p.add(geo, B); p.mesh(this.M.two, g);
    this.arms = [1, -1].map((f) => { const a = G(f * 0.55, 1.4, 0.1, g), r = new Pen(); r.sweep([[0, 0, 0, 0.16], [f * 0.24, -0.4, 0.12, 0.12], [f * 0.2, -0.86, 0.34, 0.1], [f * 0.12, -1.06, 0.46, 0.13]].map(([x, y, z, w]) => ({ p: [x, y, z], r: w, col: B })), { seg: 10, ref: [0, 0, 1], capStart: 'round', capEnd: 'round' }); for (const k of [-1, 0, 1]) r.tube([f * 0.12 + k * 0.07, -1.1, 0.5], [f * 0.1 + k * 0.12, -1.32, 0.62], 0.04, 0.008, 5, B); r.mesh(this.M.two, a); return a; });
    const face = this.face = G(0, 1.66, 0.44, g), e = new Pen(); this.eyeS = [1, -1].map((f) => { const n = G(f * 0.2, 0, 0, face), w = new Pen(); w.orb(0.135, '#ffd868', { scale: [1, 1, 0.35] }, 16, 12); w.mesh(this.M.glow, n); const u = new Pen(); u.orb(0.06, '#1a0e08', { scale: [1, 1, 0.3] }, 12, 9); const m = u.mesh(this.M.glow, n); m.position.z = 0.045; n.userData.u = m; return n; });
    e.orb(0.2, '#8f1f14', { scale: [1.25, 1, 0.24] }, 16, 10); const mo = this.mouth = e.mesh(this.M.glow, G(0, -0.32, 0.02, face)); const te = new Pen(); for (const [x, y] of [[-0.12, 0.13], [0.12, 0.13], [-0.04, 0.17], [0.05, 0.17]]) te.cone(0.035, 0.1, 5, '#fff4d8', { pos: [x, y, 0.045], rot: [PI, 0, 0] }); for (const x of [-0.08, 0.08]) te.cone(0.035, 0.1, 5, '#fff4d8', { pos: [x, -0.15, 0.045] }); te.mesh(this.M.glow, mo); this.shK = this.stage.shade.s;
  }
  // 청사초롱
  _lamp() {
    const g = this.lan = new THREE.Group(), p = new Pen(); p.lathe([[0.03, 0.16], [0.13, 0.13], [0.19, 0.02], [0.19, 0]], 16, '#e0402e'); p.id(); p.lathe([[0.19, 0], [0.19, -0.04], [0.14, -0.16], [0.04, -0.19]], 16, '#3a6ac8'); p.mesh(this.M.glow, g); const f = new Pen(); f.cyl(0.055, 0.055, 0.05, 10, '#e8b84a', { pos: [0, 0.18, 0] }); f.cyl(0.05, 0.05, 0.04, 10, '#e8b84a', { pos: [0, -0.2, 0] }); f.id(); f.tube([0, 0.2, 0], [0, 0.42, 0], 0.012, 0.012, 5, '#6a4426'); for (let i = 0; i < 4; i++) f.tube([0, -0.22, 0], [Math.sin(i * 1.6) * 0.04, -0.42, Math.cos(i * 1.6) * 0.04], 0.012, 0.008, 4, '#e0402e'); f.mesh(this.M.p, g); this.scene.add(g); g.scale.setScalar(1.25);
    const c = new Pen(); c.lathe([[0.02, 0.24], [0.16, 0.18], [0.25, 0], [0.28, -0.24], [0.24, -0.22]], 16, '#3c4668'); this.veil = c.mesh(this.M.two, g);
    this.post = G(this.stage.lamp.x, 0, this.stage.lamp.z, this.root); const q = new Pen(); q.cyl(0.05, 0.06, 1.7, 8, '#7a4a30', { pos: [0.34, 0.85, 0] }); q.tube([0.34, 1.66, 0], [-0.04, 1.62, 0], 0.03, 0.02, 6, '#7a4a30'); q.mesh(this.M.p, this.post);
    // 등불 둘레의 번짐
    const h = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { uC: { value: new THREE.Color('#d89a5c') }, uK: { value: 1 } }, vertexShader: 'varying vec2 vP; void main() { vP = position.xy; vec4 c = modelViewMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ); c.xy += position.xy * length( modelMatrix[ 0 ].xyz ); gl_Position = projectionMatrix * c; }', fragmentShader: 'varying vec2 vP; uniform vec3 uC; uniform float uK; void main() { float r = 1.0 - min( 1.0, length( vP ) ); gl_FragColor = vec4( uC * r * r * uK, 1.0 ); }' })); this.halo = h; h.scale.setScalar(2.4); h.renderOrder = 8; this.scene.add(h);
  }
  _halo(c, s) { const h = this.halo.clone(); h.material = this.halo.material.clone(); h.material.uniforms.uC.value.set(c); h.scale.setScalar(s); this.scene.add(h); return h; }
  _flies() {
    const p = new Pen(); p.orb(0.07, '#d8ff7a', {}, 7, 5); this.nF = 34; this.fl = new THREE.InstancedMesh(p.geo(), this.M.glow, this.nF); this.fl.frustumCulled = false; this.root.add(this.fl); const R = this.R; this.F = Array.from({ length: this.nF }, (_, i) => ({ a: R() * 6, b: R() * 6, r: between(R, 0.3, 1.5), h: between(R, 0.5, 2.1), v: between(R, 0.8, 2), k: i % 2 })); this.o3 = new THREE.Object3D(); this.fh = [this._halo('#5f7a34', 2.8), this._halo('#5f7a34', 2.8)]; this.sh2 = this._halo('#c89060', 2.4); this.bh = this._halo('#c89060', 2.8);
  }

  on(e) {
    const { fx, sfx, cam } = this; switch (e.e) {
      case 'lamp': case 'relight': fx.burst(this.me.x, this.me.y + 1.1, this.me.z, { n: 30, col: '#ffd98a', col2: '#ff9a3c', sp: 2.4, up: 3, g: 2, size: 0.07, life: 1.1 }); sfx.play('lampOn'); break;
      case 'cover': sfx.play('cloth'); break; case 'open': sfx.play('lampOn', { gain: 0.6 }); break;
      case 'stone': fx.burst(e.x, 1.6, e.z, { n: 40, col: '#ffd98a', col2: '#ff7a2a', sp: 3, up: 4, g: 3, size: 0.09, life: 1.2 }); sfx.play('ignite'); cam.shake(0.3); break;
      case 'gust': sfx.play('gust'); cam.shake(0.3); fx.burst(this.me.x, 1.2, this.me.z, { n: 20, col: '#8a8ea0', sp: 4, up: 1.4, g: 0, size: 0.12, life: 0.9 }); break;
      case 'wall': sfx.play(e.on ? 'foldOpen' : 'foldShut'); break;
      case 'grow': sfx.play('growl'); cam.shake(0.3); break;
      case 'roar': sfx.play('roar', { rate: 0.7 }); cam.shake(0.8); break;
      case 'shoo': fx.burst(e.x, 0.5, e.z, { n: 60, col: '#05070f', col2: '#ffd868', sp: 5, up: 5, g: 2, size: 0.12, life: 1.3 }); sfx.play('squeak'); break;
      default:
    }
  }
  update(dt) {
    const st = this.stage, me = this.me, L = st.lamp, t = this.t += dt, S = st.shade; this.water.material.uniforms.uT.value = t;
    // 빛: 등불·석등·반딧불에 화로와 끝 방의 불을 더해 가까운 다섯만 비춘다
    const fl = 0.94 + 0.06 * Math.sin(t * 13) * Math.sin(t * 7.3), li = st.lights.map((l) => ({ x: l.x, y: l.kind === 'lamp' ? me.y + 0.9 : 1, z: l.z, r: l.r * (l.kind === 'lamp' ? 1.12 : 1.06), k: (l.kind === 'fly' ? 0.86 : 1) * fl })); if (me.z < -90) li.push({ x: BRAZIER.x, y: 1, z: BRAZIER.z, r: 5, k: fl }); if (me.z < -112) li.push({ x: 0, y: 1.4, z: HALL.z1 + 0.6, r: S.gone ? 9 : 4.4, k: S.gone ? 1 : 0.75 });
    li.sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z)); let lit = 0; for (let i = 0; i < LIGHTS; i++) { const l = li[i], v = skin.uLit.value[i]; if (l) { v.set(l.x, l.y, l.z, l.r); skin.uLitK.value[i] = l.k; lit = Math.max(lit, l.k * cl(1.3 - Math.hypot(l.x - me.x, l.z - me.z) / l.r, 0, 1)); } else v.w = 0; }
    this.lit = (this.lit ?? lit) + (lit - (this.lit ?? lit)) * Math.min(1, dt * 7); this.lights.hemi.intensity = 0.3 + this.lit * 1.5; this.lights.sun.intensity = 0.1 + this.lit * 1.5;
    this.hero.lamp = L.has && !this.hero.form;
    for (const w of this.ways) { const on = w.o.on ? 1 : 0; if (!on && !w.k) continue; w.k = cl(w.k + (on ? dt * 5 : -dt * 4), 0, 1); const e = 1 - (1 - w.k) ** 3; w.m.visible = w.k > 0; w.m.scale.set(w.sx * (0.5 + 0.5 * e), 0.2 + 0.8 * e, w.sz * (0.5 + 0.5 * e)); w.m.position.y = w.y - (1 - e) * 0.35; }
    for (const w of this.wallM) { w.k = cl(w.k + (w.o.on ? dt * 4.5 : -dt * 5), 0, 1); w.g.visible = w.k > 0.01; const e = 1 - (1 - w.k) ** 3; w.g.scale.set(0.3 + 0.7 * e, e, 1 + (1 - e) * 2); }
    for (const [i, f] of this.fires.entries()) { f.visible = i === 0 || st.stone; const s = f.userData.s; f.scale.set(s * (1 + 0.08 * Math.sin(t * 17 + i)), s * (1 + 0.16 * Math.sin(t * 11 + i * 2)), s); f.rotation.y = t * 2; }
    this.sh2.visible = st.stone; this.sh2.position.set(STONE.x, 1.55, STONE.z); this.bh.position.set(BRAZIER.x, 1.4, BRAZIER.z);
    const o = this.o3; this.F.forEach((f, i) => { const q = st.fly[f.k], on = st.mark >= 3; o.position.set(q.x + Math.sin(t * f.v + f.a) * f.r, f.h + Math.sin(t * f.v * 1.4 + f.b) * 0.3, q.z + Math.cos(t * f.v * 0.8 + f.b) * f.r); o.scale.setScalar(on ? 0.7 + 0.5 * Math.sin(t * 5 + f.a) : 0); o.updateMatrix(); this.fl.setMatrixAt(i, o.matrix); }); this.fl.instanceMatrix.needsUpdate = true; this.fh.forEach((h, i) => { h.visible = st.mark >= 3; h.position.set(st.fly[i].x, 1.2, st.fly[i].z); });
    // 어둑시니
    const g = this.sh; g.visible = !S.gone || S.gone < 0.8; if (g.visible) { this.shK += (S.s - this.shK) * Math.min(1, dt * 7); const k = this.shK * (S.gone ? Math.max(0, 1 - S.gone * 1.3) : 1), hot = S.seen && !S.gone, small = cl((1.1 - S.s) / 0.5, 0, 1), jit = hot ? 0.03 * k : 0; g.position.set(S.x + (S.gone ? Math.sin(S.gone * 30) * 0.2 : 0) + Math.sin(t * 31) * jit, 0, S.z + (S.gone ? -S.gone * 8 : 0)); g.scale.set(k, k * (1 + 0.03 * Math.sin(t * 2.1)), k); g.rotation.y = S.r; this.arms.forEach((a, i) => { const f = i ? -1 : 1; a.rotation.set(S.st === 'come' ? -1.4 + Math.sin(t * 6 + i * 2) * 0.3 : hot ? -0.6 : -0.12 + Math.sin(t * 1.6 + i) * 0.1, 0, f * (hot ? 0.5 : 0.12)); }); for (const e of this.eyeS) { const b = (t % 3.7) < 0.12 && !hot ? 0.1 : 1, q = 1 + small * 0.9 + (hot ? 0.25 : 0); e.scale.set(q, q * b, 1); e.userData.u.scale.setScalar(hot ? 0.55 : 1 + small * 0.4); } this.mouth.parent.scale.setScalar(cl((S.s - 1.9) / 1.4, 0.02, 1.5)); }
    this.roomLit.visible = true; this.gramp.update(dt); if (S.gone && !this.hi) { this.hi = 1; this.gramp.play?.('nod', 1.4); }
    this.seals.forEach((m, i) => { const s = st.seals[i]; m.visible = !s.got && s.on !== false; m.position.set(s.x, s.y + Math.sin(t * 2 + i) * 0.1, s.z); m.rotation.y = t * 1.3; m.scale.setScalar(1.2); });
  }
  // 등불은 손끝에 매달려 조금 늦게 따라온다
  after(dt) {
    const L = this.stage.lamp, g = this.lan; if (!L.has) { g.position.set(this.post.position.x, 1.2, this.post.position.z); g.rotation.set(0, this.t, Math.sin(this.t * 1.7) * 0.05); } else if (this.hero.form) { const a = this.me.r; g.position.set(this.me.x + Math.sin(a) * 0.75, this.me.y + 0.75, this.me.z + Math.cos(a) * 0.75); } else { this.hero.hand('handL', Z); const vx = this.me.vx, vz = this.me.vz; this.sw = (this.sw || 0) + (Math.min(1, this.me.sp / 5) * 0.4 - (this.sw || 0)) * Math.min(1, dt * 5); g.position.set(Z.x - vx * 0.02, Z.y - 0.5, Z.z - vz * 0.02); g.rotation.set(Math.sin(this.t * 6) * 0.08 * this.sw * 2 + this.sw * 0.4, this.me.r, Math.sin(this.t * 3) * 0.06, 'YXZ'); }
    this.veil.visible = L.has && L.cover; const k = !L.has ? 1 : L.k; this.halo.visible = k > 0.03; this.halo.material.uniforms.uK.value = 0.8 * k; this.halo.position.copy(g.position); const m = g.children[0]; m.visible = !this.veil.visible; this.dim ??= m.material.clone(); m.material = L.out ? this.dim : this.M.glow; this.dim.uniforms.uFade.value = 0.3;
  }
  view(c) { const h = this.me.z < HALL.z0 - 1; c.dist = h ? 6 : 6.8; c.pitch0 = h ? 0.12 : 0.27; c.up = h ? 1 : 0.5; c.follow = h ? 0 : 1; }
  dispose() { this.gramp.dispose(); this.dim?.dispose(); }
}

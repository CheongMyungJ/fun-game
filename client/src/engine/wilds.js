// 둔갑과 부적의 땅: 선바위와 바람기둥, 숨은 자리에 놓인 것들, 뛰어오를 자리 표시, 물속 풍경.
import * as THREE from 'three';
import { SECRETS, DRAFTS, STONES } from '@shared/forms.js';
import { PATTERNS, guide } from '@shared/talisman.js';
import { hash2 } from '@shared/noise.js';
import { createStone, createDraft, WILD } from '../models/wildkit.js';
import { Builder, baseMaterial, env } from '../models/util.js';
import { blade, rockBlob, swayMaterial } from '../models/propkit.js';
import { SH, fxColor as C } from './fx.js';
import { heightAt, groundAt } from './terrain.js';
import { fadeMaterial } from './scatter.js';
import { state } from '../state.js';

const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a), YAW = { bell: 0.7, boat: 1.1, jar: 0, gate: 0.4, turtle: Math.PI, lamp: 0, tree: 0.6, fog: 0, jang: 2.4, mirror: -0.5, chart: 0.3 };
const WEEDS = 150, WR = 24, FISH = 30;

// 부적 자리 위에 떠 있는 무늬
const signs = new Map();
function signTex(id) {
  if (signs.has(id)) return signs.get(id);
  const S = 160, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'), p = guide(id, 80), P = PATTERNS[id]; g.lineCap = g.lineJoin = 'round';
  for (const [w, a, c] of [[30, 0.12, P.color], [20, 0.25, P.color], [11, 0.95, P.color], [4.5, 1, '#ffffff']]) { g.globalAlpha = a; g.strokeStyle = c; g.lineWidth = w; g.beginPath(); p.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](30 + x * 100, 30 + y * 100)); g.stroke(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; signs.set(id, t); return t;
}

export class Wilds {
  constructor(game) {
    this.game = game; this.t = 0; this.root = new THREE.Group(); this.root.name = 'wilds'; game.world.scene.add(this.root);
    this.stones = STONES.map((s) => ({ s, m: null })); this.drafts = DRAFTS.map((d) => ({ d, m: null, tick: 0 }));
    this.props = SECRETS.filter((s) => !s.stone).map((s) => ({ s, y: s.k === 'deep' ? s.y : heightAt(s.x, s.z), m: null, on: false, spark: Math.random() }));
    this.goal = null; this._lure();
  }
  // 저장된 도술에 맞춘다(접속했을 때, 새로 찾았을 때)
  refresh() {
    for (const p of this.props) { const on = state.dos.s.includes(p.s.id); if (on === p.on) continue; if (p.m && on && p.s.k === 'tal' && !p.lit) { clearTimeout(p.wait); p.wait = setTimeout(() => { if (!p.lit) this._set(p, true, true); }, 900); p.on = on; continue; } p.on = on; p.lit = on && p.lit; if (p.m) this._set(p, on, true); }
  }
  _at(p) { return { x: p.s.x, y: p.y, z: p.s.z, r: YAW[p.s.prop] || 0 }; }
  _set(p, on, now) { p.lit = on; p.m.set(on, now, this.game, this._at(p)); }
  sealAt(id) { const p = this.props.find((q) => q.s.id === id); if (!p) return null; const h = p.m?.seal ?? 1.6; return [p.s.x, p.y + h, p.s.z]; }

  // 내 부적이 가 붙었다
  solve(id) {
    const p = this.props.find((q) => q.s.id === id), { fx, sfx, cam } = this.game; if (!p || p.lit) return;
    if (!p.m) this._make(p);
    p.on = true; clearTimeout(p.wait); this._set(p, true, false);
    const { x, z } = p.s, y = p.y, col = PATTERNS[p.s.pat].color, h = p.m.seal; cam.addShake(0.12); fx.ring(x, z, { rad: 4.5, color: col, life: 0.6 }); fx.burst(x, y + h, z, { rad: 1.4, color: col }); fx.glints(x, y + h, z, { color: col, n: 18, rad: 1.3, life: 1.1, rise: 2 });
    if (p.s.prop === 'lamp') { sfx.play('ignite'); fx.flames(x, y + h, z, { n: 14, rad: 0.3, size: 0.9, speed: 2.6, life: 0.6 }); }
    else if (p.s.prop === 'tree') { sfx.play('bloom'); sfx.play('splash', { gain: 0.6 }); fx.shards(x, y + 3, z, { color: '#ffb8d2', color2: '#ffffff', n: 34, speed: 4, size: 0.18, gravity: 1.4, life: 2.2, drag: 1.4 }); }
    else if (p.s.prop === 'fog') { sfx.play('gale'); fx.spin(x, y + 1.2, z, { rad: 3.4, color: '#d8f0e0', core: '#ffffff', edge: '#9ac8b0', life: 0.6, width: 0.5, height: 0.6 }); }
    else if (p.s.prop === 'jang') { fx.lightning(x, z, { color: '#8ab4ff', rad: 3, height: 20 }); sfx.play('thunder'); cam.addShake(0.3); fx.smoke(x, y + 2.6, z, { n: 8 }); }
    else if (p.s.prop === 'mirror') { sfx.play('ward'); fx.pillar(x, z, { color: '#ffe9a0', rad: 1.2, height: 9, life: 1.1 }); }
    else { sfx.play('orbs'); sfx.play('chime'); fx.pillar(x, z, { color: '#c8b4ff', rad: 1.4, height: 9, life: 1.1 }); }
  }

  _make(p) {
    const def = (WILD[p.s.prop] || WILD.den)(); p.m = def; const { x, z } = p.s; def.group.position.set(x, p.y, z);
    // 굴 입구와 거울은 길 쪽을, 곧 땅이 낮은 쪽을 본다
    let yaw = YAW[p.s.prop]; if (yaw === undefined) { let lo = 1e9; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, h = heightAt(x + Math.sin(a) * 4, z + Math.cos(a) * 4); if (h < lo - 0.02) { lo = h; yaw = a; } } }
    def.group.rotation.y = yaw || 0; this.root.add(def.group);
    this._set(p, p.on, true); if (!p.on) p.lit = false;
    if (p.s.k === 'tal') { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: signTex(p.s.pat), transparent: true, depthWrite: false, fog: false })); m.scale.setScalar(1.15); m.renderOrder = 6; m.position.set(x, p.y + def.h + 0.75, z); this.root.add(m); p.sign = m; }
    def.group.traverse((o) => { if (o.isMesh) o.updateMatrix(); });
  }

  update(dt, me) {
    this.t += dt; const { fx, world } = this.game, vd = Math.min(world.viewDist, 170), dos = state.dos, away = !!(state.run || state.room), f = me.beast || '', high = f === 'du' && me.altY !== undefined;
    this.root.visible = !away; if (away) { this._deep(0, me, dt); return; }
    const far = (x, z) => Math.hypot(me.x - x, me.z - z);
    // 선바위
    for (const q of this.stones) {
      const d = far(q.s.x, q.s.z), show = d < vd + 6; if (show && !q.m) { if (this.busy) continue; this.busy = 1; q.m = createStone(q.s); this.root.add(q.m); }
      if (!q.m) continue; q.m.visible = show; if (d < 60) q.m.userData.tick?.(dt);
      // 아직 오르지 않은 꼭대기가 이따금 반짝인다
      if (show && !dos.s.includes(q.s.id) && (q.n = (q.n ?? Math.random()) - dt) < 0) { q.n = 0.55; fx.parts.spawn(SH.star, q.s.x + rnd(-0.6, 0.6), q.s.y + rnd(0.7, 1.5), q.s.z + rnd(-0.6, 0.6), 0, 0.25, 0, 0.9, d > 40 ? 1.9 : 1.1, 0.2, C('#ffe28a'), C('#ffffff'), 0, 0, 0, 0.2, 0, 1.4); }
    }
    this.busy = 0;
    // 바람기둥: 두루미에게는 또렷하고 다른 몸에는 옅다
    for (const q of this.drafts) {
      const { x, z, r, top } = q.d, d = far(x, z), show = d < vd * 0.8; if (show && !q.m) { q.y = Math.max(0, groundAt(x, z)); q.m = createDraft(top - q.y + 2, r * 0.92); q.m.position.set(x, q.y, z); this.root.add(q.m); }
      if (!q.m) continue; q.m.visible = show; if (!show) continue;
      const u = q.m.userData.mat.uniforms; u.uT.value += dt; u.uA.value += ((f === 'du' ? 1 : 0.42) - u.uA.value) * Math.min(1, dt * 3);
      if (d < 55 && (q.tick -= dt) < 0) { q.tick = f === 'du' ? 0.07 : 0.16; const a = rnd(0, TAU), k = rnd(0.2, 0.95) * r, h = rnd(0, 0.7) * (top - q.y); fx.parts.spawn(SH.shard, x + Math.sin(a) * k, q.y + h + 0.3, z + Math.cos(a) * k, Math.cos(a) * 3, rnd(4, 6.5), -Math.sin(a) * 3, 1.5, 0.17, 0.08, C(q.d.x < 0 ? '#8fc46a' : '#e8f4c8'), C('#ffffff'), 0, 0.3, 0, 1, rnd(0, 6), rnd(-7, 7)); }
    }
    // 숨은 자리
    for (const p of this.props) {
      const deep = p.s.k === 'deep', d = far(p.s.x, p.s.z), show = d < (deep ? 60 : 90); if (show && !p.m) this._make(p); if (!p.m) continue;
      p.m.group.visible = show; if (p.sign) { const s = p.sign, on = show && d < 30 && !p.lit && !!dos.tal; s.visible = on; if (on) { s.position.y = p.y + p.m.h + 0.75 + Math.sin(this.t * 1.6 + p.s.x) * 0.1; s.material.opacity = Math.min(1, (30 - d) / 8) * (0.72 + 0.22 * Math.sin(this.t * 2.4)) * (this.game.brush.on ? 0.25 : 1); } }
      if (!show) continue; if (d < 55) p.m.update(dt);
      if (!p.on && (p.spark -= dt) < 0) {      // 살필 수 있는 몸에게만 보이는 반짝임, 잠든 장승의 콧김
        p.spark = 0.4; if (deep ? f === 'su' : p.s.k === 'den' && f === 'yeo') fx.glints(p.s.x, p.y + p.m.h * 0.6, p.s.z, { color: deep ? '#c8f8ff' : '#ffd08a', n: 2, rad: 1.2, life: 0.9, rise: 0.7 });
        else if (p.m.sleepy?.() && d < 26) { p.spark = 1.5; fx.puffs(p.s.x + 0.4, p.y + 2.1, p.s.z + 0.4, { color: '#ffffff', color2: '#e8eef4', n: 2, speed: 0.2, size: 0.28, life: 1.4, up: 0.5, alpha: 0.6, grow: 2 }); }
      }
      if (p.lit && p.s.prop === 'tree' && d < 30 && (p.fall = (p.fall || 0) - dt) < 0) { p.fall = 0.45; fx.parts.spawn(SH.shard, p.s.x + rnd(-1.8, 1.8), p.y + rnd(2.2, 3.4), p.s.z + rnd(-1, 1), rnd(-0.6, 0.3), -0.5, rnd(-0.3, 0.3), 3.4, 0.11, 0.09, C('#ffb8d2'), C('#ffe6f0'), 0.1, 0.2, 0, 1, rnd(0, 6), rnd(-2, 2)); }
    }
    // 하늘에서 내려다보면 궤짝이 반짝인다
    if (high && (this.eye = (this.eye || 0) - dt) < 0) { this.eye = 0.35; for (const e of this.game.ents.map.values()) if (e.kind === 'n' && e.up && e.nid === 'chest') { const k = Math.min(2.6, 1 + far(e.x, e.z) / 26); fx.parts.spawn(SH.star, e.x, e.y + 1, e.z, 0, 0.8, 0, 0.7, 0.9 * k, 0.2, C('#ffd45a'), C('#ffffff'), 0, 0, 0, 0.2, 0, 2); } }
    this._goal(dt, me); this._deep(this.game.cam.sub, me, dt);
  }

  // ---------------------------------------------------------- 뛰어오를 자리
  _lure() {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineWidth = 7; g.beginPath(); g.arc(64, 64, 56, 0, 6.3); g.stroke(); g.globalAlpha = 0.18; g.beginPath(); g.arc(64, 64, 52, 0, 6.3); g.fill(); g.globalAlpha = 1;
    g.beginPath(); g.ellipse(64, 78, 19, 15, 0, 0, 6.3); g.fill(); for (const [x, y, r] of [[36, 58, -0.5], [53, 43, -0.15], [75, 43, 0.15], [92, 58, 0.5]]) { g.beginPath(); g.ellipse(x, y, 8, 11, r, 0, 6.3); g.fill(); }
    const t = new THREE.CanvasTexture(cv); this.mark = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3).rotateX(-Math.PI / 2).rotateY(Math.PI), new THREE.MeshBasicMaterial({ map: t, color: '#ffb45a', transparent: true, depthWrite: false, depthTest: false, fog: false })); this.mark.renderOrder = 8;
    this.dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.085, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffe2b4', transparent: true, opacity: 0.9, fog: false }), 11); this.dots.frustumCulled = false; this.mark.visible = this.dots.visible = false; this.root.add(this.mark, this.dots); this.k = 0;
  }
  lure(goal) { this.goal = goal; }
  _goal(dt, me) {
    const G = this.goal, on = G && G.up > 1.6 ? 1 : 0; this.k += (on - this.k) * Math.min(1, dt * 10); const v = this.k > 0.03; this.mark.visible = this.dots.visible = v; if (!v) return;
    if (G) { const M = this.mark.position, e = this.k < 0.2 ? 1 : Math.min(1, dt * 16); M.x += (G.x - M.x) * e; M.y += (G.y + 0.12 - M.y) * e; M.z += (G.z - M.z) * e; this.mark.rotation.y = Math.atan2(G.x - me.x, G.z - me.z); }
    const M = this.mark.position, s = 1 + 0.07 * Math.sin(this.t * 7); this.mark.scale.setScalar(s * this.k); this.mark.material.opacity = this.k * 0.95;
    const m = new THREE.Matrix4(), h = 1.2 + Math.max(0, M.y - me.y) * 0.2; for (let i = 0; i < 11; i++) { const u = ((i + this.t * 2.2) % 11) / 11, z = this.k * (0.6 + 0.6 * u); m.makeScale(z, z, z).setPosition(me.x + (M.x - me.x) * u, me.y + 0.6 + (M.y - me.y - 0.6) * (1 - (1 - u) ** 1.7) + h * 4 * u * (1 - u), me.z + (M.z - me.z) * u); this.dots.setMatrixAt(i, m); } this.dots.instanceMatrix.needsUpdate = true;
  }

  // ---------------------------------------------------------- 물속
  _build() {
    // 물낯의 밑면: 머리 위로 둥근 하늘빛 창이 뚫리고 그 밖은 물빛이 되비친다
    const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uA: { value: 0 }, uSky: { value: new THREE.Color() }, uDeep: { value: new THREE.Color() }, uL: { value: 1 } },
      vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position, 1.0); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: `uniform float uT; uniform float uA; uniform float uL; uniform vec3 uSky; uniform vec3 uDeep; varying vec3 w;
        void main(){ vec3 v = normalize(w - cameraPosition); vec2 q = w.xz; float n = sin(q.x * 1.1 + uT * 1.3 + sin(q.y * 0.9 + uT)) + sin(q.y * 1.4 - uT * 1.1 + sin(q.x * 1.3 - uT * 0.7)); float c = pow(1.0 - abs(n) * 0.5, 3.0);
          float k = smoothstep(0.42, 0.78, v.y + n * 0.045); vec3 col = mix(uDeep, uSky, k); col += (0.12 + 0.35 * k) * c * uL; float d = length(w - cameraPosition); gl_FragColor = vec4(mix(col, uDeep, smoothstep(14.0, 36.0, d)), uA);
        #include <colorspace_fragment>
        }` });
    this.lid = new THREE.Mesh(new THREE.CircleGeometry(60, 40).rotateX(-Math.PI / 2), mat); this.lid.position.y = 0.02; this.lid.renderOrder = 6; this.root.add(this.lid);
    // 물풀과 조약돌
    const B = new Builder(); for (let i = 0; i < 7; i++) { const a = i * 2.4, r = 0.08 + i * 0.03; blade(B, [Math.sin(a) * r, 0, Math.cos(a) * r], [Math.sin(a) * 0.22, 1, Math.cos(a) * 0.22], 0.8 + (i % 4) * 0.32, 0.075, '#1c5f54', i % 2 ? '#86d27c' : '#4fb8a0', { bow: 0.12, thin: 0.2, at: 0.5 }); }
    this.weed = new THREE.InstancedMesh(B.build(), swayMaterial({ k: 0.07, y0: 0.1 }), WEEDS); const R = new Builder(); rockBlob(R, { p: [0, 0.12, 0], r: 0.42, s: [1.3, 0.7, 1], detail: 1, seed: 5, cuts: 6, c0: '#4d6a74', c1: '#9cb8b4', moss: '#4f9a72', mossAmt: 0.5 }); this.peb = new THREE.InstancedMesh(R.build(), fadeMaterial(baseMaterial()), 60);
    for (const m of [this.weed, this.peb]) { m.frustumCulled = false; this.root.add(m); }
    // 물고기 떼
    const F = new Builder(); F.orb(0.5, '#4a7a9a', { scale: [0.2, 0.36, 1], color2: '#e8f6f4' }, 10, 7); F.prism([[0, 0], [0.34, 0.3], [0.26, 0], [0.34, -0.3]], 0.03, '#e8a04a', { pos: [0, 0, -0.42], rot: [0, Math.PI / 2, 0] }); F.prism([[-0.2, 0], [0.12, 0], [-0.14, 0.2]], 0.03, '#e8a04a', { pos: [0, 0.16, 0], rot: [0, Math.PI / 2, 0] }); for (const s of [1, -1]) F.orb(0.045, '#16202a', { pos: [s * 0.085, 0.05, 0.33] }, 6, 5);
    this.fish = new THREE.InstancedMesh(F.build(), fadeMaterial(baseMaterial()), FISH); this.fish.frustumCulled = false; this.root.add(this.fish);
    this.shoal = Array.from({ length: 3 }, (_, i) => ({ x: 0, z: 0, y: -2, a: i * 2, sp: 1.6, f: Array.from({ length: FISH / 3 }, () => [rnd(-1.4, 1.4), rnd(-0.6, 0.6), rnd(-1.6, 1.6), rnd(0, 6), rnd(0.3, 0.55)]) })); this.built = true; this.cell = null;
  }
  _deep(k, me, dt) {
    const on = k > 0.01 || (me.beast === 'su' && me.altY !== undefined);
    if (on && !this.built) this._build(); if (!this.built) return; for (const m of [this.weed, this.peb, this.fish]) m.visible = on; this.lid.visible = k > 0.01; if (!on) { this.cell = null; return; }
    const u = this.lid.material.uniforms; u.uT.value += dt; u.uA.value = k; this.lid.position.x = me.x; this.lid.position.z = me.z;
    // 둘레의 바닥에 물풀을 심는다
    const cx = Math.round(me.x / 5), cz = Math.round(me.z / 5), key = cx + ',' + cz, m = this._m || (this._m = new THREE.Matrix4()), q = this._q || (this._q = new THREE.Quaternion()), p = this._p || (this._p = new THREE.Vector3()), s = this._s || (this._s = new THREE.Vector3()), up = this._up || (this._up = new THREE.Vector3(0, 1, 0));
    if (key !== this.cell) {
      this.cell = key; let n = 0, r = 0; const G = 2.2, N = Math.ceil(WR / G), gx = Math.round(me.x / G), gz = Math.round(me.z / G);
      for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) { const X = gx + i, Z = gz + j, h = hash2(X, Z, 71); if (h > 0.42 || i * i + j * j > N * N) continue; const x = (X + hash2(X, Z, 72) - 0.5) * G, z = (Z + hash2(X, Z, 73) - 0.5) * G, y = heightAt(x, z); if (y > -1.5) continue; const w = hash2(X, Z, 74), a = w * TAU; q.setFromAxisAngle(up, a); p.set(x, y - 0.04, z);
        if (h > 0.3) { if (r < 60) { const c = 0.5 + w * 1.3; m.compose(p, q, s.set(c, c, c)); this.peb.setMatrixAt(r++, m); } } else if (n < WEEDS) { const c = Math.min(1.5, 0.55 + w * 1.1); m.compose(p, q, s.set(c, Math.min(c * 1.15, -y * 0.55), c)); this.weed.setMatrixAt(n++, m); } }
      this.weed.count = n; this.peb.count = r; this.weed.instanceMatrix.needsUpdate = this.peb.instanceMatrix.needsUpdate = true;
    }
    // 물고기: 다가가면 흩어진다
    let i = 0; for (const S of this.shoal) {
      if (Math.hypot(S.x - me.x, S.z - me.z) > 22) { const a = rnd(0, TAU), d = S.t ? 18 : rnd(7, 14); S.t = 1; S.x = me.x + Math.sin(a) * d; S.z = me.z + Math.cos(a) * d; S.a = a + Math.PI; }
      const b = heightAt(S.x, S.z), shy = Math.hypot(S.x - me.x, S.z - me.z) < 4 ? 1 : 0; if (shy) S.a = Math.atan2(S.x - me.x, S.z - me.z); else S.a += Math.sin(this.t * 0.3 + S.f[0][3]) * dt * 0.5;
      S.sp += ((shy ? 6.5 : 1.5) - S.sp) * Math.min(1, dt * 4); const nx = S.x + Math.sin(S.a) * S.sp * dt, nz = S.z + Math.cos(S.a) * S.sp * dt; if (heightAt(nx, nz) < -1.8) { S.x = nx; S.z = nz; } else S.a += 2.6 * dt; const wy = b < -1.6 ? Math.max(b + 1, b * 0.55) : b - 3; S.y += (wy - S.y) * Math.min(1, dt * 1.5);
      for (const [ox, oy, oz, ph, z] of S.f) { const w = Math.sin(this.t * (6 + S.sp) + ph) * 0.24, c = Math.cos(S.a), n = Math.sin(S.a), X = ox * (1 + shy * 0.5) + Math.sin(this.t * 0.7 + ph) * 0.3; q.setFromAxisAngle(up, S.a + w); p.set(S.x + X * c + oz * n, S.y + oy + Math.sin(this.t + ph) * 0.12, S.z - X * n + oz * c); m.compose(p, q, s.set(z, z, z)); this.fish.setMatrixAt(i++, m); }
    } this.fish.instanceMatrix.needsUpdate = true;
    // 떠다니는 알갱이와 거품, 물낯에서 내려오는 빛
    if (k > 0.3 && (this.mote = (this.mote || 0) - dt) < 0) {
      this.mote = 0.05; const { fx } = this.game, a = rnd(0, TAU), d = rnd(1.5, 13), x = me.x + Math.sin(a) * d, z = me.z + Math.cos(a) * d;
      fx.parts.spawn(SH.disc, x, rnd(Math.max(-8.6, me.y - 3), -0.3), z, rnd(-0.12, 0.12), rnd(-0.03, 0.1), rnd(-0.12, 0.12), 2.6, rnd(0.03, 0.07), 0.03, C('#d8fbff'), C('#ffffff'), 0, 0, 0, 0.4, 0, 0, 0, 0.6);
      if (Math.random() < 0.06) { const b = heightAt(x, z); if (b < -1.5) for (let j = 0; j < 6; j++) fx.parts.spawn(SH.puff, x + rnd(-0.1, 0.1), b + 0.1, z, 0, rnd(1.2, 1.9), 0, Math.min(3, -b / 1.6), rnd(0.07, 0.15), 0.17, C('#e4fbff'), C('#ffffff'), 0, 0, 0, 0.6, 0, 0, j * 0.14, 0.7); }
    }
  }
  // 물속의 빛과 안개. world.setDay 뒤, 그리기 앞에 부른다
  sky(world) {
    const k = this.game.cam.sub; if (!(k > 0.004)) return;
    const f = world.scene.fog, dn = 1 - 0.72 * world.night, u = world.post.u; (this._fog ||= new THREE.Color()).setRGB(0.045 * dn, 0.36 * dn, 0.47 * dn); f.color.lerp(this._fog, k); f.near += (1 - f.near) * k; f.far += (40 - f.far) * k;
    world.hemi.intensity *= 1 + 0.25 * k; world.hemi.color.lerp((this._hc ||= new THREE.Color('#9af0f4')), k * 0.6); world.sun.color.lerp((this._sc ||= new THREE.Color('#c8fff4')), k * 0.6);
    env.uAirSun.value.multiplyScalar(1 - k); env.uAirMist.value.x *= 1 - k; world.shaftK = (world.shaftK || 0) * (1 - k); u.uSat.value *= 1 + 0.08 * k; u.uLo.value.x -= 0.1 * k; u.uLo.value.y += 0.03 * k; u.uLo.value.z += 0.08 * k; u.uVig.value += 0.2 * k;
    const s = world.skyMat.uniforms; s.uTop.value.lerp(this._fog, k); s.uHor.value.lerp(this._fog, k);
    if (this.lid) { const l = this.lid.material.uniforms; l.uDeep.value.copy(f.color); l.uSky.value.setRGB(0.42 * dn, 0.86 * dn, 0.9 * dn); l.uL.value = dn; }
  }
}

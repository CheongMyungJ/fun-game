// 천 마디 지네(shared/jine.js, server/game/jine.js)와의 싸움에서 보이는 것: 이어지는 몸, 공격 예고, 두꺼비의 혀와 푸른 숨, 붉은 안개, 위쪽의 마디 표시, 자동사냥이 할 일.
// 맞았는지는 서버가 정한다
import * as THREE from 'three';
import { JINE, JMOVES, JF, JINE_NAME, jineTime, inJine, jineSolid } from '@shared/jine.js';
import { angleDiff } from '@shared/noise.js';
import { groundAt } from './engine/terrain.js';
import { createJine } from './models/jine.js';
import { Builder, baseMaterial } from './models/util.js';
import { rockBlob } from './models/propkit.js';
import { BossStage, cut } from './bossstage.js';
import { JineHud } from './ui/jinehud.js';
import { state, serverNow, events } from './state.js';
import { net } from './net.js';
import { buzz } from './impact.js';

const { sin, cos, hypot, min, max, atan2, abs, PI } = Math, TAU = PI * 2, cl = (v, a = 0, b = 1) => max(a, min(b, v)), rnd = (a, b) => a + Math.random() * (b - a), ease = (t) => t * t * (3 - 2 * t), lerp = (a, b, t) => a + (b - a) * t;
const EARTH = { color: '#a88a62', color2: '#e2cda4' }, VENOM = '#a8f04a', BLUE = '#5ad8ff', RED = '#ff4a3a';
const _a = new THREE.Vector3(), _b = new THREE.Vector3();

// 두꺼비의 혀: 두 점 사이에 살짝 처진 채 팽팽한 살 줄기
class Tongue {
  constructor(scene) {
    const N = this.N = 16, M = 8, g = new THREE.BufferGeometry(), idx = [], col = []; for (let i = 0; i <= N; i++) for (let j = 0; j < M; j++) { const k = i / N, q = j < 4 ? 1 : 0.82; col.push(0.98 * q, (0.36 + 0.14 * k) * q, (0.48 + 0.08 * k) * q); if (i < N) { const a = i * M + j, b = i * M + (j + 1) % M; idx.push(a, a + M, b, b, a + M, b + M); } }
    g.setAttribute('position', new THREE.Float32BufferAttribute((N + 1) * M * 3, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute((N + 1) * M * 3, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, baseMaterial()); this.mesh.frustumCulled = false; this.mesh.castShadow = true; scene.add(this.mesh); this.k = 0; this.t = 0;
  }
  set(a, b, k, dt) {
    this.t += dt; const P = this.mesh.geometry.attributes.position, Q = this.mesh.geometry.attributes.normal, N = this.N, dx = b.x - a.x, dz = b.z - a.z, L = hypot(dx, dz) || 1, sx = dz / L, sz = -dx / L; let v = 0;
    for (let i = 0; i <= N; i++) { const u = (i / N) * k, w = 0.17 + 0.1 * abs(u - 0.5) + (i > N - 3 ? 0.16 * (i - N + 3) / 3 : 0), sag = -0.5 * sin(u * PI) + 0.07 * sin(this.t * 26 + u * 12) * sin(u * PI), x = a.x + dx * u, y = a.y + (b.y - a.y) * u + sag, z = a.z + dz * u; for (let j = 0; j < 8; j++) { const q = (j / 8) * TAU, c = cos(q), s = sin(q); P.setXYZ(v, x + sx * c * w * 1.3, y + s * w * 0.72, z + sz * c * w * 1.3); Q.setXYZ(v++, sx * c, s, sz * c); } }
    P.needsUpdate = Q.needsUpdate = true;
  }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); }
}
// 두꺼비가 내쉰 푸른 숨: 안개를 막아 주는 둥근 막
function dome(rad) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(rad, 40, 18, 0, TAU, 0, PI * 0.5), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, k: { value: 0 } }, vertexShader: 'varying vec3 n, e, p; void main(){ p = position; vec4 v = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); e = normalize(-v.xyz); gl_Position = projectionMatrix * v; }',
    fragmentShader: `uniform float t, k; varying vec3 n, e, p; void main(){ float f = pow(1.0 - abs(dot(n, e)), 2.2), a = atan(p.x, p.z), y = p.y / ${rad.toFixed(1)}, w = smoothstep(0.7, 1.0, sin(a * 5.0 + y * 9.0 - t * 1.7) * 0.5 + 0.5) * 0.35 + smoothstep(0.92, 1.0, sin(y * 26.0 - t * 2.4) * 0.5 + 0.5) * 0.25, foot = smoothstep(0.12, 0.0, y);
      vec3 c = mix(vec3(0.2, 0.66, 1.0), vec3(0.86, 1.0, 1.0), clamp(f + w * 0.6 + foot, 0.0, 1.0)); gl_FragColor = vec4(c, k * clamp(0.1 + f * 0.62 + w * 0.3 + foot * 0.5, 0.0, 0.92)); }` }));
  m.renderOrder = 8; m.frustumCulled = false; return m;
}
// 붉은 독안개: 싸움터를 낮게 덮는 세 겹의 흐르는 안개. 푸른 막 둘레에서는 걷힌다
function redFog() {
  const Rr = JINE.R + 12, g = new THREE.Group(), U = { t: { value: 0 }, k: { value: 0 }, c: { value: new THREE.Vector2() } };
  const mk = (y, i) => { const m = new THREE.Mesh(new THREE.CircleGeometry(Rr, 40), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U, h: { value: i } }, vertexShader: 'varying vec2 p; varying float d; void main(){ p = vec2(position.x, -position.y); vec4 v = modelViewMatrix * vec4(position, 1.0); d = -v.z; gl_Position = projectionMatrix * v; }',
    fragmentShader: `uniform float t, k, h; uniform vec2 c; varying vec2 p; varying float d; float H(vec2 q){ return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); } float N(vec2 q){ vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f); return mix(mix(H(i), H(i + vec2(1.0, 0.0)), f.x), mix(H(i + vec2(0.0, 1.0)), H(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main(){ vec2 q = p * 0.13 + vec2(t * 0.11, -t * 0.07) * (1.0 + h * 0.5) + h * 7.3; float n = N(q + N(q * 1.7 - t * 0.09) * 1.6) * 0.62 + N(q * 2.9 + t * 0.13) * 0.38; float r = length(p) / ${Rr.toFixed(1)}, a = smoothstep(0.3 + h * 0.09, 0.66 + h * 0.06, n + 0.12) * (1.0 - smoothstep(0.72, 1.0, r + (n - 0.5) * 0.3)) * smoothstep(${(JMOVES.mist.rad + 0.1).toFixed(1)}, ${(JMOVES.mist.rad + 2.6).toFixed(1)}, distance(p, c)) * smoothstep(1.5, 6.0, d);
        vec3 col = mix(vec3(0.5, 0.05, 0.1), vec3(1.0, 0.42, 0.34), smoothstep(0.35, 0.85, n) * (0.55 + h * 0.2)); gl_FragColor = vec4(col, a * k * (0.62 - h * 0.1)); }` })); m.rotation.x = -PI / 2; m.position.y = y; m.renderOrder = 7; m.frustumCulled = false; g.add(m); };
  [0.35, 1.05, 1.8].forEach(mk); g.position.set(JINE.x, JINE.h, JINE.z); g.U = U; return g;
}
let MOUND = null; const mound = () => { if (!MOUND) { const B = new Builder(); rockBlob(B, { p: [0, 0, 0], r: 1, s: [1, 0.42, 1], detail: 2, seed: 71, cuts: 4, rough: 0.14, c0: '#6a5138', c1: '#b89468' }); for (let i = 0; i < 7; i++) { const a = i * 0.9; rockBlob(B, { p: [sin(a) * 0.8, 0.12, cos(a) * 0.8], r: 0.3, s: [1, 0.7, 1], detail: 1, seed: 80 + i, cuts: 5, c0: '#5e4832', c1: '#a88660' }); } MOUND = B.build(); } const m = new THREE.Mesh(MOUND, baseMaterial()); m.castShadow = true; return m; };

export class Jine extends BossStage {
  constructor(game) { super(game); this.b = null; this.tele = []; this.hud = new JineHud(this); this.seen = {}; this.heads = 0; this.mist = 0; this.leap = null; this._bind = new Set(); }
  get on_() { return !!this.b; }
  // 지금 싸움터 곁에 있나
  get here() { const me = this.game.ents.me; return !!this.b && !!me && inJine(me.x, me.z, 22); }

  // ---------------------------------------------------------------- 몸이 들어올 때
  bind(ent) {
    ent.jn = ent.mid === 'jine' ? 'head' : 'seg'; ent.plate?.classList.add('p-jine'); ent.tj = ent.yOff = ent.tj ?? 0; ent.slim = true;
    if (ent.jn === 'seg' && this.b) this._joint(ent);
  }
  _joint(ent) { const i = this.b.segs.indexOf(ent.id); if (i < 0 || ent.joint === i) return; ent.joint = i; if (i === JINE.n - 1 && ent.model.kind !== 'tail') { const m = createJine(ent.def, 'tail'); m.setForm(ent.form || 0, true); this.game.ents.remodel(ent, m); } ent.model.wave = i + 1; }
  head() { return this.b && this.game.ents.get(this.b.head); }
  seg(i) { return this.b && this.game.ents.get(this.b.segs[i]); }

  // ---------------------------------------------------------------- 소식
  on(m) {
    const f = this['_on_' + m.s]; if (f) f.call(this, m); this.hud.on(m);
  }
  _on_set(m) {
    this._wipe(); this.b = { ...m, end: m.end, segs: m.segs, head: m.head, at: m.now }; for (const id of m.segs) { const e = this.game.ents.get(id); if (e) this._joint(e); }
    if (m.st === 'down') this.b.st = 'down'; if (m.fog) this._mist(m.fog.x, m.fog.z, m.fog.on, m.fog.off); state.jineOver = 0;
  }
  _on_rise(m) {
    const g = this.game, { fx, sfx, cam, ents } = g, y = groundAt(m.x, m.z), me = ents.me; if (!this.b) return; this.b.st = 'rise';
    sfx.play('quake'); sfx.play('titanCry'); cam.addShake(0.5); buzz([80, 60, 120, 60, 200], true); fx.telegraph({ shape: 'circle', rad: 5 }, m.x, m.z, 0, m.dur, '#ff6a2a'); this._danger({ shape: 'circle', rad: 5 }, m.x, m.z, 0, m.dur, 0.25);
    for (let i = 0; i < 9; i++) ents.later(i * m.dur / 9, () => { const a = rnd(0, TAU), r = rnd(0, 4.6), x = m.x + sin(a) * r, z = m.z + cos(a) * r; fx.dust(x, y, z, { n: 5, size: 1.1, speed: 2.4, ring: 0.8, ...EARTH }); fx.debris(x, y + 0.2, z, { p: 0.5, size: 1.3, mat: 'stone', tint: '#8a6a48', tint2: '#d8bc90' }); cam.addShake(0.1 + i * 0.03); });
    fx.crack(m.x, m.z, { rad: 7, color: '#ff7a3a', life: m.dur + 2.4 }); ents.later(m.dur, () => this._burst(m.x, m.z, 1.4));
    if (me && !this.heads++ && inJine(me.x, me.z, 12) && !state.me.dead) this._open(m, y);
  }
  // 첫 만남: 땅이 갈라지고 지네가 솟구친다
  _open(m, y) {
    const me = this.game.ents.me, a = atan2(m.x - me.x, m.z - me.z), t0 = m.dur;
    this._play([
      { sec: t0, cam: (t) => cut(a + 0.5 - t * 0.12, 0.2, 12 - t * 1.1, m.x, y + 0.6, m.z, 50) },
      { sec: 2.6, on: () => this._card(JINE_NAME, '지네골을 삼킨 오래된 독'), cam: (t) => { const h = this.head(), k = ease(cl(t / 1.4)); return h ? cut(a + 0.1 + t * 0.1, -0.06 + 0.16 * k, 13 + 4 * k, lerp(m.x, h.x, 0.7), h.y * 0.75 + 1.2, lerp(m.z, h.z, 0.7), 56) : cut(a, 0.1, 14, m.x, y + 3, m.z, 54); } },
    ], () => { this.hud.lesson(); });
  }
  _on_go(m) { const M = JMOVES[m.k]; if (!M || !this.b) return; this.b.st = 'move'; this.b.mv = m.k; if (!m.i && !m.w0 && !(m.k === 'coil' && m.w) && !m.up) this._name(M); this['_go_' + m.k]?.(m, M); }
  _name(M) { const n = this.seen[M.id] = (this.seen[M.id] || 0) + 1; this.game.mare._name({ id: 'jine_' + M.id, name: M.name, line: M.line }, { c: M.id === 'mist' ? '#ff6a5a' : M.id === 'spit' ? '#c8f06a' : '#ffb04a' }); if (n === 1) this.game.sfx.play('alarm'); }
  _danger(shape, x, z, r, dur, cutK, id = 'jine', obj = null) { this.game.dangers.push({ shape, x, z, r, id, until: this.game.ents.clock + dur, cut: cutK, strong: true, obj }); }
  _tell(shape, x, z, r, dur, cutK, col = RED) { const obj = this.game.fx.telegraph(shape, x, z, r, dur, col); this._danger(shape, x, z, r, dur, cutK, 'jine', obj); return obj; }

  _go_bite(m, M) {
    const h = this.head(), { sfx, fx, ents, cam } = this.game, b = this.b; this._tell({ shape: 'rect', len: M.len, wid: M.w, back: 1 }, m.x, m.z, m.r, m.w, M.hurt); h?.model.play('bite', m.w); sfx.play('growl', { gain: 0.8 });
    ents.later(m.w - 0.02, () => { if (this.b !== b || b.cut) return; const e = this.head(); e?.model.play('snap', 0.55); sfx.play('nmClub'); sfx.play('clang', { gain: 0.5 }); cam.addShake(this.here ? 0.35 : 0); for (let i = 0; i < 7; i++) { const u = i * 1.7, x = m.x + sin(m.r) * u, z = m.z + cos(m.r) * u; ents.later(i * 0.045, () => fx.dust(x, groundAt(x, z), z, { n: 4, size: 0.9, speed: 3, ring: 0.6, ...EARTH })); } fx.speedLines(m.x + sin(m.r) * 5, groundAt(m.x, m.z) + 1.2, m.z + cos(m.r) * 5, sin(m.r), cos(m.r), { n: 14, color: '#ffe0b0', speed: 26, rad: 1.6, life: 0.28, size: 0.12 }); });
  }
  _go_spit(m, M) {
    const h = this.head(), { sfx, fx, ents, cam } = this.game, b = this.b; if (!h) return; h.model.play('spit', 0.4); sfx.play('volley'); sfx.play('snort', { gain: 0.6 });
    ents.later(0.3, () => h.model.play('spat', 0.5)); const y0 = h.y + 2.2, x0 = h.x + sin(h.r) * 2.2, z0 = h.z + cos(h.r) * 2.2;
    for (const [x, z] of m.pts) {
      this._tell({ shape: 'circle', rad: M.rad }, x, z, 0, m.w, M.hurt, '#b0e02a'); const y = groundAt(x, z), q = this._glob(), up = rnd(7, 10), off = rnd(0.15, 0.32); q.visible = false;
      fx._add(q, m.w, (k) => { const u = cl((k * m.w - off) / (m.w - off)); q.visible = u > 0; q.position.set(lerp(x0, x, u), lerp(y0, y + 0.2, u) + up * 4 * u * (1 - u), lerp(z0, z, u)); q.scale.set(1, 1 + 0.5 * abs(1 - 2 * u), 1); if (u > 0 && Math.random() < 0.3) fx.sparks(q.position.x, q.position.y, q.position.z, { color: VENOM, n: 1, speed: 1, life: 0.35, size: 0.18 }); });
      ents.later(m.w, () => { if (b.cut) return; fx.burst(x, y + 0.3, z, { rad: 1.5, color: VENOM, smoke: false }); fx.puffs(x, y + 0.3, z, { color: '#6aa02a', color2: '#d8f07a', n: 7, speed: 2, size: 0.9, life: 0.7, up: 1.2 }); fx.ring(x, z, { rad: M.rad, color: '#c8f05a', life: 0.4 }); });
    }
    ents.later(m.w, () => { if (!b.cut) { sfx.play('splash'); sfx.play('fire', { gain: 0.4 }); if (this.here) cam.addShake(0.18); } });
  }
  _glob() { this.globG ||= new THREE.SphereGeometry(0.3, 10, 8); this.globM ||= new THREE.MeshBasicMaterial({ color: '#c2f556' }); return new THREE.Mesh(this.globG, this.globM); }
  _go_stamp(m, M) {
    const { sfx, fx, ents, cam } = this.game, b = this.b; sfx.play('drumLow'); this.head()?.model.play('roar', 1);
    for (const [x, z, t, i] of m.pts) { this._tell({ shape: 'circle', rad: M.rad }, x, z, 0, t, M.hurt, '#ff7a2a'); ents.later(max(0, t - 0.22), () => { if (!b.cut) this.seg(i)?.model.stamp(); }); ents.later(t, () => { if (b.cut) return; const y = groundAt(x, z); fx.ring(x, z, { rad: M.rad + 0.3, color: '#ffb060', life: 0.38 }); fx.dust(x, y, z, { n: 7, size: 0.9, speed: 4, ring: 1.6, ...EARTH }); sfx.play('stamp', { gain: 0.7 }); const me = ents.me; if (me) cam.addShake(0.3 * cl(1 - hypot(me.x - x, me.z - z) / 14)); }); }
  }
  _go_coil(m, M) {
    const { sfx, fx, cam, ents } = this.game, b = this.b;
    if (!m.w) { b.coil = { x: m.x, z: m.z, rad: M.rad, t: 0, until: ents.clock + 7 }; sfx.play('nmGrunt'); fx.telegraph({ shape: 'ring', inner: M.rad - 0.9, rad: M.rad + 0.9 }, m.x, m.z, 0, 2.6, '#ffa03a', 0.4); return; }
    b.coil = { x: m.x, z: m.z, rad: M.rad, tight: ents.clock, dur: m.w, until: ents.clock + m.w + 0.3 }; sfx.play('alarm'); this.head()?.model.play('roar', 1.1); this._tell({ shape: 'circle', rad: M.to - 0.2 }, m.x, m.z, 0, m.w, M.hurt, '#ff3a2a'); if (this.here) this.game.hud.bossLine('조여 옵니다! 몸을 굴러 넘거나 끊긴 마디 사이로 빠져나가세요');
    ents.later(m.w, () => { if (b.cut) return; const y = groundAt(m.x, m.z); sfx.play('crash'); sfx.play('nmClub'); fx.burst(m.x, y + 0.8, m.z, { rad: 3.4, color: '#ff8a4a' }); fx.ring(m.x, m.z, { rad: M.to + 1, color: '#ffd0a0', life: 0.45 }); fx.dust(m.x, y, m.z, { n: 16, size: 1.2, speed: 5, ring: 2.6, ...EARTH }); if (this.here) { cam.addShake(0.5); buzz(60, true); } });
  }
  _go_dig(m, M) {
    const { sfx, fx, ents } = this.game; if (!m.up) { sfx.play('quake', { gain: 0.7 }); this._burst(m.x, m.z, 0.5); this.b.under = true; return; }
    this.b.under = true; this._tell({ shape: 'circle', rad: M.rad }, m.x, m.z, 0, m.w, M.hurt, '#ff8a2a'); sfx.play('titanStep'); ents.later(max(0, m.w - 0.9), () => { const y = groundAt(m.x, m.z); fx.crack(m.x, m.z, { rad: M.rad, color: '#ffa04a', life: 1.4 }); fx.dust(m.x, y, m.z, { n: 8, size: 1, speed: 2, ring: 2, ...EARTH }); });
  }
  _on_burst(m) { this.b && (this.b.under = false); this._burst(m.x, m.z, 1.2); }
  _burst(x, z, k = 1) {
    const { sfx, fx, cam, ents } = this.game, y = groundAt(x, z), me = ents.me, near = me ? cl(1 - hypot(me.x - x, me.z - z) / 40) : 0;
    sfx.play('boom', { gain: 0.5 + 0.5 * k }); if (k > 1) sfx.play('nmRoar'); cam.addShake(0.65 * k * near); if (near > 0.5) buzz(70, true); fx.dust(x, y, z, { n: 22 * k, size: 1.7 * k, speed: 7, ring: 2.4, life: 0.9, ...EARTH }); fx.ring(x, z, { rad: 6.5 * k, color: '#ffd9a0', life: 0.5 });
    for (let i = 0; i < 5 * k; i++) { const a = rnd(0, TAU); fx.debris(x + sin(a) * 1.4, y + 0.6, z + cos(a) * 1.4, { p: 1, dir: [sin(a), 1.4, cos(a)], size: 2.2, mat: 'stone', tint: '#7a5c3e', tint2: '#d2b488' }); } fx.puffs(x, y + 1, z, { color: '#8a6e4c', color2: '#dcc49a', n: 12 * k, speed: 4, size: 1.8, life: 1, up: 3.2, rad: 1.6 });
  }
  _go_mist(m) { this._mist(m.x, m.z, m.on, m.off); const { sfx } = this.game; this.head()?.model.play('puff', 1.6); sfx.play('galeWarn'); if (this.here) { this.game.hud.bossLine('두꺼비의 푸른 숨 안으로!'); buzz([40, 40, 40], true); } }
  _mist(x, z, on, off) { this._fogOut(); const D = dome(JMOVES.mist.rad), y = groundAt(x, z); D.position.set(x, y - 0.1, z); D.scale.setScalar(0.01); const M = redFog(); M.U.c.value.set(x - JINE.x, z - JINE.z); this.game.world.scene.add(D, M); this.fog = { x, z, on, off, D, M, k: 0, v: 0 }; }
  _fogOut() { if (this.fog) { const F = this.fog; this.fog = null; F.D.removeFromParent(); F.D.geometry.dispose(); F.D.material.dispose(); F.M.removeFromParent(); for (const m of F.M.children) { m.geometry.dispose(); m.material.dispose(); } } }
  _on_clear() { this._fogOut(); }
  _on_stop() { const b = this.b; if (!b) return; const c = this.game.ents.clock; b.mv = null; b.coil = null; b.under = false; b.cut = true; this.b = { ...b, cut: false }; this.game.dangers = this.game.dangers.filter((d) => { if (d.id !== 'jine') return true; if (d.obj) d.obj.dead = true; return false; }); this.head()?.model.stop(); this.stopAt = c; }
  _on_rest() { if (this.b) { this.b.st = 'rest'; this.b.coil = null; } }
  _on_cut(m) {
    const { fx, sfx, cam, ents } = this.game, b = this.b, e = ents.get(m.id); if (!b) return; b.mask = m.mask; b.back[m.i] = m.back; sfx.play('crash'); sfx.play('clang'); if (!e) return; e.form = (e.form || 0) | JF.broken; e.model.setForm(e.form);
    const y = e.y + 1.1; fx.burst(e.x, y, e.z, { rad: 2.2, color: '#ff8a3a' }); fx.shards(e.x, y, e.z, { color: '#2c3878', color2: '#e04a4a', n: 22, speed: 8, size: 0.34, life: 0.9, up: 1.4 }); for (let i = 0; i < 3; i++) fx.debris(e.x, y, e.z, { p: 1, size: 1.8, mat: 'stone', tint: '#232c5e', tint2: '#c8283a' }); fx.ringBB(e.x, y, e.z, { color: '#ffd0a0', size: 4 });
    const mine = m.by === ents.me?.id; if (mine) { cam.addShake(0.4); buzz([40, 20, 60], true); this.game.hud.combo?.(); }
    if (this.here && m.n < JINE.need) this.game.hud.toast(`마디를 끊었습니다 ${m.n}/${JINE.need}`, 'good', true);
  }
  _on_back(m) { const b = this.b, e = this.game.ents.get(m.id); if (!b) return; b.mask = m.mask; if (!e) return; e.form = (e.form || 0) & ~JF.broken; e.model.setForm(e.form); e.hp = m.hp; e.mhp = m.mhp; this.game.ents._setHpBar(e); this.game.fx.glints(e.x, e.y + 1.2, e.z, { color: '#ff9a5a', n: 10, rad: 1.2, life: 0.7 }); this.game.sfx.play('clang', { gain: 0.35 }); }
  _on_hp(m) { const e = this.game.ents.get(m.id); if (e) { e.hp = m.hp; e.mhp = m.mhp; this.game.ents._setHpBar(e); } }
  _on_down(m) {
    const { sfx, ents, cam, hud, fx } = this.game, b = this.b; if (!b) return; b.st = 'down'; b.until = m.until; b.coil = null; b.under = false;
    ents.later(0.75, () => { if (!this.b) return; this.tongue ||= new Tongue(this.game.world.scene); this.tongue.k = 0; sfx.play('gust'); sfx.play('nmGrunt'); }); ents.later(0.95, () => { const h = this.head(); if (!h) return; h.model.play('hurt', 0.8); sfx.play('boom'); sfx.play('clang'); if (this.here) cam.addShake(0.6); fx.dust(h.x, h.y, h.z, { n: 18, size: 1.4, speed: 5, ring: 2.2, ...EARTH }); fx.ring(h.x, h.z, { rad: 6, color: '#ffe0a0', life: 0.5 }); });
    if (this.here) { hud.center('두꺼비가 머리를 붙들었다!', '지금입니다. 머리를 치세요', 'gold'); buzz([50, 30, 90], true); }
  }
  _on_up(m) {
    const { sfx, cam, hud, ents, fx } = this.game, b = this.b; if (!b) return; b.st = 'up'; b.round = m.round; b.mask = m.mask; b.gone = m.gone; this._letGo(); const h = this.head(); h?.model.play('roar', 1.6); sfx.play('nmRoar'); if (this.here) cam.addShake(0.45);
    for (let i = 0; i < JINE.n; i++) { const e = this.seg(i); if (!e) continue; e.form = ((e.form || 0) & JF.under) | (m.mask & (1 << i) ? JF.broken : 0) | (m.gone & (1 << i) ? JF.gone : 0); e.model.setForm(e.form); }
    if (h) { fx.telegraph({ shape: 'circle', rad: 7 }, h.x, h.z, 0, 1.1, '#ff7a3a'); this._danger({ shape: 'circle', rad: 7 }, h.x, h.z, 0, 1.1, 0.12); ents.later(1.1, () => { fx.ring(h.x, h.z, { rad: 7.4, color: '#ffb070', life: 0.45 }); fx.dust(h.x, h.y, h.z, { n: 14, size: 1.2, speed: 7, ring: 2, ...EARTH }); }); h.model.furyTo = m.round * 0.5; }
    if (this.here) hud.center(m.won ? (m.round === 1 ? '독이 오른 지네' : '마지막 발악') : '지네가 머리를 빼냈다', m.won ? (m.round === 1 ? '이제 몸을 휘감고 땅속으로 파고듭니다' : '붉은 안개를 조심하세요. 두꺼비 곁이 안전합니다') : '마디 넷을 다시 끊어야 합니다', m.won ? 'red' : '');
  }
  _letGo() { if (this.tongue) { this.tongue.dispose(); this.tongue = null; } }
  // 두꺼비가 뛴다
  _on_toad(m) {
    const e = this.game.ents.get(m.id); if (!e) return; const y0 = groundAt(e.x, e.z); this.leap = { e, k: m.k, t: 0, dur: m.dur, x0: e.x, z0: e.z, y0, x1: m.x, z1: m.z, y1: groundAt(m.x, m.z), r: m.r, hi: 2 + hypot(m.x - e.x, m.z - e.z) * 0.16 }; e.leap = true; e.leapY = y0; e.tx = m.x; e.tz = m.z; e.tr = m.r; this.game.sfx.play('stamp', { gain: 0.6 }); this.game.fx.dust(e.x, y0, e.z, { n: 8, size: 0.9, speed: 3, ring: 1.4, ...EARTH });
  }
  _hop(dt) {
    const L = this.leap; if (!L) return; const e = L.e, { fx, sfx, cam } = this.game; L.t += dt; const u = cl(L.t / L.dur), k = ease(u); e.x = lerp(L.x0, L.x1, k); e.z = lerp(L.z0, L.z1, k); e.leapY = lerp(L.y0, L.y1, k) + L.hi * 4 * u * (1 - u); e.pitch = -0.7 * cos(u * PI) * sin(u * PI); e.r += angleDiff(L.k === 'hop' ? atan2(L.x1 - L.x0, L.z1 - L.z0) : L.r, e.r) * min(1, dt * 9);
    if (u < 1) return; this.leap = null; e.leap = null; e.leapY = undefined; e.pitch = 0; e.r = e.tr = L.r; e.stepX = e.x; e.stepZ = e.z; sfx.play('stamp'); fx.dust(e.x, L.y1, e.z, { n: 12, size: 1.1, speed: 4, ring: 1.8, ...EARTH }); if (this.here) cam.addShake(0.2);
    if (L.k === 'breath') { sfx.play('heal'); fx.puffs(e.x, L.y1 + 1.6, e.z, { color: '#4ab8f0', color2: '#e8fbff', n: 16, speed: 4, size: 1.3, life: 0.9, up: 1 }); }
  }
  _on_end(m) {
    const b = this.b, g = this.game, { ents, fx, sfx, cam, hud } = g; if (!b) return; b.st = m.win ? 'win' : 'flee'; b.coil = null; this._letGo(); this._fogOut(); state.jineOver = jineTime(serverNow()).no;
    if (!m.win) { sfx.play('titanCry'); if (this.here) hud.center('지네가 땅속으로 달아났습니다', '다음에는 마디를 나누어 맡아 보세요', ''); return; }
    // 꼬리에서 머리까지 차례로 부서진다
    sfx.play('nmRoar'); const h = this.head(); h?.model.play('roar', 1.8); if (this.here) { cam.addShake(0.6); g.slow(0.7, 0.35, true); }
    const pop = (e, last) => { if (!e) return; const y = e.y + 1; e.model.setDead?.(true); e.form = JF.broken | JF.gone; fx.burst(e.x, y, e.z, { rad: last ? 5 : 2.4, color: last ? '#ffd070' : '#ff7a3a' }); fx.shards(e.x, y, e.z, { color: '#2c3878', color2: '#ff6a4a', n: last ? 34 : 14, speed: 8, size: 0.32, life: 1, up: 1.6 }); fx.pillar(e.x, e.z, { color: last ? '#ffe08a' : '#ff9a5a', rad: last ? 2.6 : 1.2, height: last ? 16 : 6, life: 1 }); sfx.play(last ? 'boom' : 'crash', { gain: last ? 1 : 0.5 }); if (this.here) cam.addShake(last ? 0.8 : 0.16); };
    for (let i = 0; i < JINE.n; i++) ents.later(0.5 + i * 0.16, () => pop(this.seg(JINE.n - 1 - i)));
    ents.later(0.7 + JINE.n * 0.16, () => { pop(this.head(), true); if (this.here) { hud.center('천 마디 지네를 쓰러뜨렸다!', '', 'gold'); sfx.play('fanfare'); buzz([90, 40, 160], true); } });
    // 재가 되어 흩어진다
    ents.later(4.6, () => { for (const e of [h, ...Array.from({ length: JINE.n }, (_, i) => this.seg(i))]) if (e) { e.ash = 0.01; fx.puffs(e.x, e.y + 0.8, e.z, { color: '#3a2a3a', color2: '#ffb070', n: 8, speed: 1.4, size: 1.2, life: 1.2, up: 2.4, rad: 1 }); fx.glints(e.x, e.y + 0.8, e.z, { color: '#ffd080', n: 6, rad: 1.4, life: 1.2, rise: 2.4 }); } });
  }
  _on_soon(m) { this.next = { at: m.at }; }
  _on_open(m) { this.next = { at: m.at, until: m.until }; if (state.me && state.me.lv >= JINE.lv && !state.run) this.game.sfx.play('horn'); }
  _on_news(m) { state.jineOver = jineTime(serverNow()).no; this.game.hud.sysLine(`${m.by.slice(0, 3).join(', ')}님${m.n > 3 ? ` 등 ${m.n}명` : ''}이 천 마디 지네를 쓰러뜨렸습니다.`); }
  _on_pay(m) { if (m.jn) { state.jn = m.jn; events.emit('jine'); } }

  _wipe() { this._letGo(); this._fogOut(); if (this.moundM) this.moundM.visible = false; this.b = null; this.game.cam.arena = this.camOn ? null : this.game.cam.arena; this.camOn = false; }
  // 땅을 떠나거나 접속이 끊겼다
  clear() { this._wipe(); this._cineEnd(); if (this.leap) { this.leap.e.leap = null; this.leap.e.leapY = undefined; this.leap = null; } this._veil(0, 1); this.hud.clear(); }

  // ---------------------------------------------------------------- 매 프레임
  // 마디마다 앞 마디 쪽을 바라보고, 솟구칠 때는 몸이 활처럼 휜다. ents.update 바로 앞에서 부른다
  pose(dt) {
    const b = this.b; if (!b) return; const { fx, ents } = this.game; let p = this.head(), k = 1 - Math.exp(-dt * 12); { const q = this.seg(0); if (p && q) { const d = hypot(p.x - q.x, p.z - q.z), n = d > 0.6 ? max(-2, min(2, angleDiff(atan2(p.x - q.x, p.z - q.z), p.r))) : 0; p.model.neck += (n - p.model.neck) * k; } }
    const put = (e, ref, i) => {
      if (!e) return; const y0 = e.yOff || 0; e.yOff = y0 + ((e.tj || 0) - y0) * k; if (e.ash) { e.ash = min(1, e.ash + dt * 0.7); e.group.scale.setScalar(max(0.001, 1 - e.ash)); }
      e.model.air = e.yOff > 0.5 ? cl(e.yOff / 2) : 0; e.model.tint(e.model.gn * 0.8); const live = !e.dead && b.st !== 'win';
      if (ref && i >= 0) { const q = this.seg(i + 1) || e, dx = ref.x - q.x, dz = ref.z - q.z, d = hypot(dx, dz), dy = (ref.yOff || 0) - (q.yOff || 0); if (d > 0.3) e.tr = atan2(dx, dz); e.pitch = -atan2(dy, max(0.6, d)); } else if (i < 0) { const q = this.seg(0); if (q && b.st !== 'down') { const dy = (e.yOff || 0) - (q.yOff || 0), up = (e.tj || 0) - (e.jw ?? e.tj ?? 0); e.jw = lerp(e.jw ?? 0, e.tj || 0, min(1, dt * 6)); e.pitch = lerp(e.pitch || 0, abs(dy) > 0.25 || abs(up) > 0.2 ? cl(-up * 0.7, -1, 1) : 0, min(1, dt * 8)); } else e.pitch = (e.pitch || 0) * 0.9; }
      // 땅을 뚫고 드나드는 자리에서 흙이 튄다
      const in0 = y0 < -0.7, in1 = e.yOff < -0.7; if (live && in0 !== in1) { const y = groundAt(e.x, e.z); fx.dust(e.x, y, e.z, { n: 6, size: 1, speed: 3, ring: 1, ...EARTH }); fx.debris(e.x, y + 0.3, e.z, { p: 0.6, size: 1.3, mat: 'stone', tint: '#7a5c3e', tint2: '#d2b488' }); }
    };
    put(p, null, -1); let ref = p; for (let i = 0; i < JINE.n; i++) { const e = this.seg(i); put(e, ref, i); if (e) ref = e; }
  }
  update(dt) {
    this._cineStep(dt); this._hop(dt); const g = this.game, { ents, fx, cam } = g, me = ents.me, b = this.b; this.hud.update(dt);
    if (!b) { this._veil(0, dt); return; }
    const h = this.head(), here = this.here, now = serverNow();
    if (here !== !!this.camOn && !this.cine && !g.dun.stage) { this.camOn = here; cam.arena = here ? { far: 6.4, lift: 1.1, wide: 6, solid: () => false } : null; }
    // 땅속을 지나는 둔덕
    if (h && b.st === 'move' && b.mv === 'dig' && (h.tj || 0) < -1.4) { this.moundM ||= mound(); if (!this.moundM.parent) g.world.scene.add(this.moundM); const y = groundAt(h.x, h.z); this.moundK = min(1, (this.moundK || 0) + dt * 4); this.moundM.visible = true; this.moundM.position.set(h.x, y - 0.1, h.z); this.moundM.rotation.y = h.r; const s = 1.9 * this.moundK * (1 + 0.06 * sin(this.t2 = (this.t2 || 0) + dt * 30)); this.moundM.scale.set(s, s * 0.9, s * 1.2); if ((this.moundT = (this.moundT || 0) - dt) < 0) { this.moundT = 0.07; fx.dust(h.x, y, h.z, { n: 3, size: 0.9, speed: 2.2, ring: 1.2, ...EARTH }); if (Math.random() < 0.4) fx.debris(h.x, y + 0.4, h.z, { p: 0.4, size: 1.2, mat: 'stone', tint: '#7a5c3e', tint2: '#d2b488' }); cam.addShake(me ? 0.05 * cl(1 - hypot(me.x - h.x, me.z - h.z) / 18) : 0); } }
    else if (this.moundM?.visible) { this.moundK = max(0, (this.moundK || 0) - dt * 3); this.moundM.scale.setScalar(max(0.01, 1.9 * this.moundK)); if (!this.moundK) this.moundM.visible = false; }
    // 혀
    if (this.tongue && h) { const T = this.toad(); if (T) { this.tongue.k = min(1, this.tongue.k + dt * 5.5); _a.set(T.x + sin(T.r) * 1.5, T.y + 1.35, T.z + cos(T.r) * 1.5); h.model.at ? h.model.at('head', 0, 0.3, 1.3, _b) : _b.set(h.x, h.y + 1.4, h.z); this.tongue.set(_a, _b, 1 - (1 - this.tongue.k) ** 2, dt); } if (b.st !== 'down') this._letGo(); }
    // 붉은 안개와 푸른 숨
    const F = this.fog; let red = 0;
    if (F) {
      const u = (now - F.on) / 1000, on = u >= 0; F.k = min(1, F.k + dt * 1.1); F.D.scale.setScalar(max(0.01, ease(F.k))); F.D.material.uniforms.t.value += dt; F.D.material.uniforms.k.value = min(1, max(0, (F.off - now) / 500)) * F.k; red = on ? 1 : cl(1 + u / 2.4) * 0.45;
      F.v += ((on ? cl((F.off - now) / 700) : cl(1 + u / 2.6) * 0.55) - F.v) * min(1, dt * 3); F.M.U.t.value += dt; F.M.U.k.value = F.v;
      const safe = me && hypot(me.x - F.x, me.z - F.z) < JMOVES.mist.rad; if (me && here && (F.pt = (F.pt || 0) - dt) < 0) { F.pt = 0.12; for (let i = 0; i < 1; i++) { const a = rnd(0, TAU), r = rnd(3, 17), x = me.x + sin(a) * r, z = me.z + cos(a) * r; if (hypot(x - F.x, z - F.z) < JMOVES.mist.rad + 0.6) continue; fx.sparks(x, groundAt(x, z) + rnd(0.3, 2.2), z, { color: '#ff6a5a', n: 1, speed: 0.7, life: 1.4, size: 0.16, grav: -0.6 }); } }
      if (on && !F.go) { F.go = true; g.sfx.play('gale'); } red *= safe ? 0.35 : 1;
    }
    this._veil(here ? red : 0, dt);
    if (b.coil && ents.clock > b.coil.until) b.coil = null;
  }
  toad() { for (const e of this.game.ents.crewAll?.() || this.game.ents.map.values()) if (e.mid === 'bigtoad') return e; return null; }
  _veil(to, dt) { this.mist += (to - this.mist) * min(1, dt * 4); if (to === 0 && this.mist < 0.01) this.mist = 0; this.hud.veil(this.mist); }

  // ---------------------------------------------------------------- 자동사냥
  // 피할 일이 있으면 out.move 를 정하고 true
  auto(player, out) {
    const b = this.b, me = player.ent; if (!b || !inJine(me.x, me.z, 14) || player.dodge || me.horse) return false; const go = (x, z) => { const d = hypot(x - me.x, z - me.z) || 1; player.buffer = null; out.move = [(x - me.x) / d, (z - me.z) / d]; return true; };
    const F = this.fog; if (F && hypot(me.x - F.x, me.z - F.z) > JMOVES.mist.rad - 1.7) return go(F.x, F.z);
    const C = b.coil; if (C) {
      const dx = me.x - C.x, dz = me.z - C.z, d = hypot(dx, dz);
      if (d < C.rad + 1) {
        const a0 = d > 0.4 ? atan2(dx, dz) : me.r, body = []; for (let i = 0; i < JINE.n; i++) { const e = this.seg(i); if (e && jineSolid(e)) body.push(e); } const h = this.head(); if (h) body.push(h);
        let best = null; for (let i = 0; i < 24; i++) { const a = a0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (TAU / 24), s = sin(a), c = cos(a); if (body.some((e) => { const u = (e.x - me.x) * s + (e.z - me.z) * c, v = abs((e.x - me.x) * c - (e.z - me.z) * s); return u > -0.4 && u < C.rad * 2 + 1.5 && v < 1.75; })) continue; best = a; break; }
        if (best !== null) return go(me.x + sin(best) * 4, me.z + cos(best) * 4);
        if (C.tight === undefined) return go(me.x + sin(a0) * 4, me.z + cos(a0) * 4);
        let q = null, qd = 99; for (const e of body) { const w = hypot(e.x - me.x, e.z - me.z); if (w < qd) { qd = w; q = e; } }
        if (!q) return false; const a = atan2(q.x - me.x, q.z - me.z); if (qd < 2.9 && this.game.ents.clock - C.tight < C.dur - 0.1) { player.moveYaw = a; player.inputMoving = true; if (player.tryDodge()) player.autoRollAt = player.t; player.inputMoving = false; return true; } return go(q.x, q.z);
      }
    }
    return false;
  }
  // 안개 속에서는 푸른 숨 밖으로, 조이는 동안에는 고리 안으로 걸어 들어가지 않는다
  bars(x, z, dx, dz) { const F = this.fog, C = this.b?.coil; if (F && hypot(x + dx - F.x, z + dz - F.z) > JMOVES.mist.rad - 0.8 && hypot(x + dx - F.x, z + dz - F.z) > hypot(x - F.x, z - F.z)) return true; return !!C && hypot(x - C.x, z - C.z) > C.rad + 0.6 && hypot(x + dx - C.x, z + dz - C.z) < C.rad + 0.8; }
  // 칠 상대: 머리가 떨어졌으면 머리, 아니면 가깝고 많이 상한 마디. 싸움터 안인데 칠 것이 없으면 false
  target(me, cur) {
    const b = this.b; if (!b || !inJine(me.x, me.z, 14)) return null; if (b.st === 'down') { const h = this.head(); if (h && !h.dead) return h; }
    if (b.st === 'win' || b.st === 'flee') return null; let best = null, bs = Infinity;
    for (let i = 0; i < JINE.n; i++) { const e = this.seg(i); if (!e || e.dead || !jineSolid(e)) continue; const s = hypot(e.x - me.x, e.z - me.z) + 7 * (e.hp / max(1, e.mhp)) - (e === cur ? 3.5 : 0); if (s < bs) { bs = s; best = e; } }
    return best || false;
  }
  go() { net.send({ t: 'jine', a: 'go' }); }
  home() { net.send({ t: 'jine', a: 'back' }); }
}

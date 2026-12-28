// 밤의 뱃속에서 보이는 것: 별돌 차례, 떠도는 별빛, 어둑시니와의 싸움(뜨는 눈, 꺼지는 불, 나뉜 그림자, 쏟아지는 별, 깨어남과 끝)
// 판정은 모두 서버(server/game/nightfight.js)가 한다. 수와 규칙은 shared/nightfight.js 를 함께 쓴다
import * as THREE from 'three';
import { NIGHT, STONES, driftAt } from '@shared/nightfight.js';
import { DUNGEONS, roomPos } from '@shared/dungeons.js';
import { angleDiff } from '@shared/noise.js';
import { groundAt } from './engine/terrain.js';
import { starShape } from './models/miri.js';
import { glowMaterial } from './models/util.js';
import { BossStage, cut } from './bossstage.js';
import { cancelMonsterAttack, clearHazards } from './combatfx.js';
import { constellation, gloom, lightUp } from './mirifx.js';
import { buzz } from './impact.js';
import { state, serverNow } from './state.js';

const TAU = Math.PI * 2, { sin, cos, hypot, min, max, atan2, abs, PI } = Math;
const ease = (t) => t * t * (3 - 2 * t), lerp = (a, b, t) => a + (b - a) * t, rnd = (a, b) => a + Math.random() * (b - a), cl = (v, a = 0, b = 1) => max(a, min(b, v));

// ---------------------------------------------------------------- 그림
// 바닥에 고인 별빛. lie 는 눈: 이따금 눈꺼풀이 감기고 세로 눈동자가 비친다
const poolGeo = new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2), beamGeo = new THREE.CylinderGeometry(1, 0.94, 1, 40, 1, true).translate(0, 0.5, 0);
const poolMat = (lie) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: { value: Math.random() * 9 }, k: { value: 0 }, lid: { value: 0 }, lie: { value: lie ? 1 : 0 } }, vertexShader: 'varying vec2 p; void main(){ p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform float t, k, lid, lie; varying vec2 p; float h(vec2 q){ return fract(sin(dot(q, vec2(12.98, 78.23))) * 43758.5); }
    void main(){ float o = max(0.02, 1.0 - lid), r = length(vec2(p.x, p.y / o)); if (r > 1.0) discard; float in_ = smoothstep(1.0, 0.72, r), rim = smoothstep(0.84, 0.94, r) * smoothstep(1.0, 0.96, r);
      vec2 g = p * 9.0, c = floor(g), f = fract(g) - 0.5; float s = h(c), tw = smoothstep(0.86, 1.0, s) * (0.5 + 0.5 * sin(t * (2.0 + s * 5.0) + s * 40.0)) * smoothstep(0.26, 0.0, abs(f.x) + abs(f.y));
      vec3 a = mix(vec3(1.0, 0.86, 0.5), vec3(0.62, 0.72, 1.0), 0.35 + 0.35 * sin(r * 7.0 - t * 1.4)); float v = in_ * (0.1 + 0.05 * sin(r * 16.0 - t * 2.2)) + rim * 0.5 + tw * 0.7;
      float slit = lie * lid * smoothstep(0.13, 0.04, abs(p.x)) * smoothstep(0.9, 0.5, abs(p.y) / o); a = mix(a, vec3(1.0, 0.34, 0.5), lie * lid * 0.8); gl_FragColor = vec4(a * (v * (1.0 - slit * 0.92) + slit * 0.1) * k, 1.0); }` });
const beamMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, k: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform float t, k; varying vec2 v; void main(){ float a = pow(1.0 - v.y, 2.2) * (0.72 + 0.28 * sin(v.x * 56.0 + t * 0.8) * sin(v.x * 23.0 - t * 0.5)); gl_FragColor = vec4(vec3(1.0, 0.84, 0.52) * a * k * 0.16, 1.0); }' });
function pool(rad, lie, h = 6) {
  const g = new THREE.Group(), a = new THREE.Mesh(poolGeo, poolMat(lie)), b = new THREE.Mesh(beamGeo, beamMat()); a.scale.set(rad, 1, rad); a.position.y = 0.14; b.scale.set(rad, h, rad); a.renderOrder = 4; b.renderOrder = 6; a.frustumCulled = b.frustumCulled = false; g.add(a, b); g.k = 0; g.lie = lie;
  g.step = (dt, k, lid = 0) => { const A = a.material.uniforms, C = b.material.uniforms; A.t.value += dt; C.t.value += dt; A.k.value = k; C.k.value = k * (1 - lid); A.lid.value = lid; };
  g.dispose = () => { g.removeFromParent(); a.material.dispose(); b.material.dispose(); }; return g;
}
// 허공에 떠오르는 커다란 눈. open 0..1
function bigEye() {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: { o: { value: 0 }, k: { value: 0 }, t: { value: 0 }, look: { value: new THREE.Vector2() } }, vertexShader: 'varying vec2 p; void main(){ p = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float o, k, t; uniform vec2 look; varying vec2 p; void main(){ vec2 q = vec2(p.x, p.y * 0.62); float c = max(0.0, 1.0 - q.x * q.x * 1.12), up = 0.46 * pow(c, 0.85) * o, dn = -0.3 * pow(c, 1.2) * o; float d = min(up - q.y, q.y - dn), w = smoothstep(0.0, 0.02, d) * step(abs(q.x), 0.945);
      float line = smoothstep(0.05, 0.008, abs(d)) * smoothstep(0.99, 0.9, abs(q.x)), lash = 0.0; for (int i = 0; i < 7; i++) { float x = -0.72 + float(i) * 0.24, b = 0.46 * pow(1.0 - x * x * 1.12, 0.85) * o; vec2 r = vec2(q.x - x - (q.y - b) * x * 0.7, q.y - b); lash += smoothstep(0.022, 0.004, abs(r.x)) * step(0.0, r.y) * smoothstep(0.15 + 0.06 * o, 0.0, r.y); }
      vec2 e = q - look * 0.14 - vec2(0.0, 0.05 * o); float r = length(e), iris = smoothstep(0.27, 0.25, r), slit = smoothstep(0.052 * (0.6 + 0.4 * o), 0.02, abs(e.x)) * smoothstep(0.24, 0.16, abs(e.y)), ray = 0.6 + 0.4 * sin(atan(e.x, e.y) * 26.0 + t);
      vec3 white = mix(vec3(0.16, 0.09, 0.34), vec3(0.42, 0.26, 0.78), smoothstep(0.5, 0.0, r)), ir = mix(vec3(1.0, 0.42, 0.2), vec3(1.0, 0.88, 0.45), smoothstep(0.26, 0.06, r)) * (0.75 + 0.35 * ray); vec3 col = mix(white, ir, iris); col = mix(col, vec3(0.05, 0.02, 0.1), slit);
      vec3 rim = vec3(0.86, 0.68, 1.0); float a = max(w * 0.92, max(line, clamp(lash, 0.0, 1.0) * 0.9)); gl_FragColor = vec4(mix(col, rim * 1.5, max(line, clamp(lash, 0.0, 1.0) * (1.0 - w))), a * k); }` }));
  m.renderOrder = 8; m.frustumCulled = false; m.visible = false; return m;
}
const EYE = '<svg viewBox="0 0 64 40"><path class="w" d="M3 20C14 6 24 3 32 3s18 3 29 17C50 34 40 37 32 37S14 34 3 20z"/><circle class="i" cx="32" cy="20" r="11"/><path class="p" d="M32 9.500c2.600 4 2.600 17 0 21-2.600-4-2.600-17 0-21z"/><path class="x" d="M9 36L55 4"/></svg>';

export class NightFight extends BossStage {
  constructor(game) {
    super(game); const d = DUNGEONS.night, Z = d.boss.room, [cx, cz] = roomPos(d, Z); this.c = { x: cx, z: cz, y: groundAt(cx, cz) }; this.R = d.rooms[Z][2];
    this.t = 0; this.ent = null; this.size = 0; this.show = null; this.drift = null; this.gaze = null; this.black = null; this.fakes = new Set(); this.seen = new Set(); this.stars = null; this.dark = 0; this.won = false; this.sunk = false;
    this.group = new THREE.Group(); this.eye = bigEye(); this.group.add(this.eye); game.world.scene.add(this.group);
    const b = (this.bar = document.createElement('div')); b.className = 'nt-bar hidden'; b.innerHTML = `<em>몸집</em>${'<i></i>'.repeat(NIGHT.size)}`; document.querySelector('.hud-boss')?.append(b);
    const v = (this.veil = document.createElement('div')); v.className = 'nt-veil'; v.innerHTML = `<div class="nt-eye">${EYE}<b></b></div><u></u>`; game.hud.el.prepend(v);
    for (const e of game.ents.map.values()) this.bind(e);
  }
  dispose() { this.closeStage(); lightUp(); this.game.world.gloomK = 0; this.game.world.lights.setGroup('nt', []); this.game.cam.arena = null; for (const o of [this.bar, this.veil]) o.remove(); this._driftEnd(); this._blackEnd(); this.group.removeFromParent(); this.eye.geometry.dispose(); this.eye.material.dispose(); }
  bind(ent) { if (ent.mid !== 'eoduksini') return; if (this.fakes.has(ent.id)) { this._mask(ent); return; } if (!ent.def.fake && !this.fakes.size) { this.ent = ent; } }
  walk() {} push() {} layer() {} map() {}
  stones() { const o = []; for (const e of this.game.ents.props) if (e.mid === 'starstone') o[+e.name || 0] = e; return o; }

  on(m) {
    const { fx, sfx, cam, ents, hud } = this.game, me = ents.me, ent = this.ent, { x, y, z } = this.c, prop = (id) => ents.get(id); if (!me) return;
    // ---- 별자리 잇기
    if (m.k === 'show') { this.show = { ...m, i: 0 }; this.last = null; this.line = []; hud.center('차례를 외우세요', '별돌이 반짝이는 차례입니다', ''); for (const e of this.stones()) e?.model.hint?.(false); }
    else if (m.k === 'hint') prop(m.id)?.model.hint?.(true);
    else if (m.k === 'step') {
      const e = prop(m.id); if (!e) return; const gy = groundAt(e.x, e.z);
      if (m.ok) { sfx.play('chime', { rate: 0.8 + m.n * 0.12 }); buzz(18, true); fx.ring(e.x, e.z, { rad: 3, color: '#ffe08a', core: '#ffffff', life: 0.45 }); fx.glints(e.x, gy + 0.5, e.z, { color: '#ffe9a8', n: 16, rad: 1, life: 0.9, rise: 2.6 }); const L = this.last; if (L) { this._thread(L, e, 9); } this.last = e; }
      else { sfx.play('skSlip'); cam.addShake(0.3); buzz([40, 30, 60], true); this.last = null; this._cutThreads(); for (const s of this.stones()) if (s) { s.model.bad?.(); gloom(fx, s.x, groundAt(s.x, s.z), s.z, 1.2, 8); } }
    } else if (m.k === 'joined') {
      const P = m.ids.map(prop).filter(Boolean); this._cutThreads(); this.last = null; if (P.length < 2) return; const pts = P.map((e) => [e.x, e.z]), L = pts.slice(1).map((_, i) => [i, i + 1]);
      constellation(fx, pts, L, groundAt(pts[0][0], pts[0][1]) + 0.2, m.end ? 4 : 1.8); sfx.play(m.end ? 'fanfare' : 'clear'); for (const [i, e] of P.entries()) ents.later(i * 0.09, () => fx.pillar(e.x, e.z, { color: '#ffe08a', rad: 0.7, height: m.end ? 14 : 6, life: m.end ? 1.6 : 0.7 }));
      if (m.end) { cam.addShake(0.2); const q = this.stones().filter(Boolean); if (q.length > 6) ents.later(0.9, () => constellation(fx, q.map((e) => [e.x, e.z]), q.slice(1).map((_, i) => [i, i + 1]), groundAt(q[0].x, q[0].z) + 0.25, 3.4)); }
    }
    // ---- 떠도는 별빛
    else if (m.k === 'drift') { if (!m.end) { this._driftEnd(true); return; } this._driftEnd(); const g = pool(NIGHT.drift.rad, 0, 9), s = new THREE.Mesh(starShape(0.62, 0.32, 0.46, 5, 'gold'), glowMaterial()); g.add(s); this.group.add(g); this.drift = { ...m, g, s, k: 0, out: 0 }; sfx.play('chime'); hud.center('별빛을 따라가세요', '빛 밖에서는 숨이 막힙니다', ''); }
    // ---- 어둑시니
    else if (m.k === 'intro') { this.ent = prop(m.id) || this.ent; this._begin(); this._intro(m.dur); }
    else if (m.k === 'size') this._size(m.n, m.up);
    else if (m.k === 'gaze') { this.gaze = { at: m.at, t0: serverNow() }; this.veil.className = 'nt-veil gaze'; sfx.play('skDark'); ent?.model.play?.('roar', NIGHT.gaze.warn); buzz([30, 60, 30], true); if (ent) { fx.ring(ent.x, ent.z, { rad: 12, color: '#a070ff', life: 0.9 }); gloom(fx, ent.x, ent.y, ent.z, 2.2, 16); } }
    else if (m.k === 'stare') this._stare(m.hit);
    else if (m.k === 'black') this._black(m);
    else if (m.k === 'blackout') this._blackout();
    else if (m.k === 'sink') { this._stop(ent); if (ent) { ent.sink = -(ent.height * 1.8 + 0.8); this.sunk = true; for (let i = 0; i < 4; i++) ents.later(i * 0.12, () => gloom(fx, ent.x, ent.y, ent.z, 2.4 - i * 0.3, 14)); fx.ring(ent.x, ent.z, { rad: 7, color: '#6a4ad0', life: 0.7 }); } sfx.play('dive'); hud.center('그림자를 나눕니다', '가슴에 별이 든 하나가 진짜입니다', 'red'); }
    else if (m.k === 'split') { this.fakes = new Set(m.ids); this.seen.clear(); this.splitAt = this.t; this.splitEnd = m.at; if (ent) this._rise(ent); sfx.play('skDark'); cam.addShake(0.3); }
    else if (m.k === 'merge') { for (const id of this.fakes) { const f = prop(id); if (f) { gloom(fx, f.x, f.y, f.z, 2.4, 18); if (ent) fx.arcBolt(f.x, f.y + 2.4, f.z, ent.x, ent.y + 2.4, ent.z, { color: '#a070ff', width: 0.5, jitter: 1.2, life: 0.3 }); } } this.fakes.clear(); this.seen.clear(); if (ent && this.sunk) this._rise(ent); sfx.play(m.ok ? 'clear' : 'roar'); if (m.ok) { cam.addShake(0.3); this.game.slow(0.4, 0.3); if (ent) this._starBurst(ent, 14); } else { cam.addShake(0.5); buzz([60, 40, 90], true); } }
    else if (m.k === 'fake') { const gy = groundAt(m.x, m.z); gloom(fx, m.x, gy, m.z, 2.6, 22); fx.shards(m.x, gy + 1.6, m.z, { color: '#3a2880', color2: '#a884ff', n: 18, speed: 7, size: 0.34, gravity: 10, life: 0.8 }); sfx.play('dreamPoof'); hud.toast('헛그림자였습니다! 곧 터지니 물러서세요.', 'warn'); }
    else if (m.k === 'stars') this._starsOut();
    else if (m.k === 'end') this._end(m);
  }
  _begin() { this.on_ = true; this.bar.classList.remove('hidden'); state.run && (state.run.boss = 'eoduksini'); this.game.cam.arena = { far: 2.6, lift: 0.6, wide: 4, solid: () => false }; }
  _stop(e) { if (!e) return; cancelMonsterAttack(this.game, e); clearHazards(this.game, e.id); }

  // 별돌을 잇는 빛줄
  _thread(a, b, dur) { this.line ||= []; this.line.push(constellation(this.game.fx, [[a.x, a.z], [b.x, b.z]], [[0, 1]], groundAt(a.x, a.z) + 0.15, dur)); }
  _cutThreads() { for (const e of this.line || []) e.dead = true; this.line = []; }
  _driftEnd(full) { const D = this.drift; if (!D) return; this.drift = null; if (full) { const { fx, sfx } = this.game; sfx.play('clear'); fx.pillar(D.g.position.x, D.g.position.z, { color: '#ffe9b0', rad: 3, height: 16, life: 1.2 }); fx.glints(D.g.position.x, D.g.position.y + 2, D.g.position.z, { color: '#fff0c0', n: 40, rad: 9, life: 1.6, rise: 2 }); } D.g.dispose(); D.s.geometry.dispose(); this.game.world.lights.setGroup('nt', []); this.veil.classList.remove('choke'); }

  // ---------------------------------------------------------- 몸집
  _size(n, up) {
    const { fx, sfx, cam } = this.game, e = this.ent; this.size = n; [...this.bar.querySelectorAll('i')].forEach((o, i) => { o.classList.toggle('on', i < n); }); this.bar.classList.toggle('big', n >= 4); if (!e) return;
    if (up) { gloom(fx, e.x, e.y, e.z, 2 + n * 0.3, 18); fx.ring(e.x, e.z, { rad: 5 + n, color: '#8a5ae0', life: 0.6 }); sfx.play('roar', { rate: 1.1 - n * 0.07 }); cam.addShake(0.2 + n * 0.04); this.bar.classList.remove('grew'); void this.bar.offsetWidth; this.bar.classList.add('grew'); }
    else { gloom(fx, e.x, e.y + 1.6, e.z, 1.6, 12); fx.glints(e.x, e.y + 2, e.z, { color: '#ffe9a8', n: 14, rad: 1.6, life: 0.9, rise: 2 }); }
  }
  get turned() { const me = this.game.ents.me, e = this.ent; return !me || !e || abs(angleDiff(atan2(e.x - me.x, e.z - me.z), me.r)) >= NIGHT.gaze.ang; }
  _stare(hit) {
    const { fx, sfx, cam, ents } = this.game, e = this.ent, me = ents.me; this.gaze = null; this.veil.className = 'nt-veil'; this.eyeOut = 0.35; sfx.play('moonEye'); if (!e) return; const hy = e.y + e.height * 1.05;
    for (const id of hit) { const p = ents.get(id); if (!p) continue; for (let i = 0; i < 3; i++) ents.later(i * 0.05, () => fx.arcBolt(e.x, hy, e.z, p.x, p.y + 1.2, p.z, { color: i ? '#a070ff' : '#f0dcff', width: 0.6 - i * 0.14, jitter: 0.5 + i * 0.5, life: 0.28 })); gloom(fx, p.x, p.y, p.z, 1.4, 12); }
    if (hit.includes(me.id)) { sfx.play('moonHit'); cam.addShake(0.5); buzz([80, 30, 80], true); } else if (hit.length) sfx.play('moonHit', { gain: 0.6 });
    if (!hit.length) { sfx.play('dreamPoof'); sfx.play('clear'); this.game.slow(0.35, 0.3); this._starBurst(e, 18); }
  }
  _starBurst(e, n) { const { fx } = this.game, h = e.y + e.height * 0.55; fx.flash(e.x, h, e.z, { color: '#fff0c0', size: 6, life: 0.24 }); fx.shards(e.x, h, e.z, { color: '#ffd36a', color2: '#ffffff', n, speed: 9, size: 0.26, gravity: 9, life: 0.9 }); fx.glints(e.x, h, e.z, { color: '#ffe9a8', n, rad: 2, life: 1, rise: 2 }); }

  // ---------------------------------------------------------- 꺼지는 불
  _black(m) {
    const { sfx, cam, world, hud } = this.game; this._blackEnd(); this.black = { at: m.at, t0: serverNow(), pools: m.pools.map(([x, z, lie], i) => { const g = pool(NIGHT.black.rad, lie, 7); g.position.set(x, groundAt(x, z), z); g.rotation.y = atan2(x - this.c.x, z - this.c.z); g.seed = i * 1.7; this.group.add(g); return g; }) };
    this.darkTo = 1; sfx.play('snuff'); sfx.play('skDark'); cam.addShake(0.24); buzz([40, 60, 40], true); hud.center('불이 모두 꺼집니다', '별빛 속으로! 깜박이는 것은 눈입니다', 'red');
    world.lights.setGroup('nt', this.black.pools.map((g) => ({ x: g.position.x, y: g.position.y + 2, z: g.position.z, s: 1, i: 0.7, bare: true })));
  }
  _blackout() { const { fx, sfx, cam } = this.game, B = this.black; if (!B) return; sfx.play('boom'); cam.addShake(0.5); this.eyeOut = 0; for (const g of B.pools) { const { x, y, z } = g.position; if (g.lie) { gloom(fx, x, y, z, 3, 26); fx.ring(x, z, { rad: NIGHT.black.rad + 1, color: '#ff5a8a', life: 0.5 }); fx.pillar(x, z, { color: '#a040c0', rad: 2.4, height: 9, life: 0.5 }); } else { fx.pillar(x, z, { color: '#ffe9b0', rad: 2.2, height: 12, life: 0.7 }); fx.glints(x, y + 1, z, { color: '#ffe9a8', n: 16, rad: 2.6, life: 1, rise: 2 }); } } this._blackEnd(); for (let i = 0; i < 14; i++) { const a = rnd(0, TAU), r = rnd(4, this.R - 1); gloom(fx, this.c.x + sin(a) * r, this.c.y, this.c.z + cos(a) * r, 2, 6); } }
  _blackEnd() { this.darkTo = 0; const B = this.black; if (!B) return; this.black = null; for (const g of B.pools) g.dispose(); this.game.world.lights.setGroup('nt', []); }

  // ---------------------------------------------------------- 나뉜 그림자. 헛것의 가슴에서는 별을 뺀다
  _mask(e) { e.model.setHeart?.(0); e.model.setForm?.(this.size, true); }
  _rise(e) { const { fx } = this.game; this.sunk = false; e.sink = 0; gloom(fx, e.x, e.y, e.z, 2.4, 18); fx.ring(e.x, e.z, { rad: 4, color: '#6a4ad0', life: 0.6 }); }

  // ---------------------------------------------------------- 쏟아지는 별: 일곱 별이 놈의 둘레를 돈다
  _starsOut() {
    const { fx, sfx, cam, hud, ents } = this.game, e = this.ent; this._blackEnd(); this.gaze = null; this.veil.className = 'nt-veil'; sfx.play('fanfare'); sfx.play('skFlood'); cam.addShake(0.6); this.game.slow(0.3, 0.5); buzz([60, 40, 120], true); hud.center('일곱 별이 깨어납니다', '이제 끝낼 때입니다!', 'gold'); if (!e) return;
    this._starBurst(e, 30); for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; ents.later(i * 0.06, () => fx.lightning ? fx.arcBolt(e.x, e.y + 2, e.z, e.x + sin(a) * 9, e.y + 5, e.z + cos(a) * 9, { color: '#ffe08a', width: 0.4, jitter: 0.6, life: 0.3 }) : 0); }
    this._makeStars();
  }
  _makeStars() { if (this.stars) return; const g = new THREE.Group(); this.stars = Array.from({ length: 7 }, (_, i) => { const m = new THREE.Mesh(this.starGeo ||= starShape(0.36, 0.32, 0.46, 5, 'gold'), glowMaterial()); m.k = 0; m.scale.setScalar(i === 6 ? 1.25 : 0.9); g.add(m); return m; }); this.group.add(g); }

  // ---------------------------------------------------------- 장면
  _intro(dur) {
    const { ents, sfx, cam, fx, hud } = this.game, me = ents.me, e = this.ent; if (!me) return; const { x, y, z } = this.c, bx = e?.x ?? x, bz = e?.z ?? z, back = atan2(bx - me.x, bz - me.z), er = back + PI, P = () => (this.ent ? [this.ent.x, this.ent.z] : [bx, bz]);
    this.introEnd = serverNow() + dur * 1000; sfx.play('skDark'); if (e) { e.sink = -(e.height + 1); this.sunk = true; }
    for (let i = 0; i < 9; i++) ents.later(0.1 + i * 0.14, () => gloom(fx, P()[0] + rnd(-1.6, 1.6), y, P()[1] + rnd(-1.6, 1.6), 1.6 + i * 0.12, 6));
    ents.later(1.3, () => { const q = this.ent; if (q) { this._rise(q); q.sinkV = 5; ents.later(1.2, () => { q.sinkV = 0; }); } sfx.play('titanStep'); cam.addShake(0.3); });
    ents.later(2.3, () => { this.ent?.model.play?.('roar', 1.7); sfx.play('roar', { rate: 0.8 }); sfx.play('titanCry'); cam.addShake(0.5); buzz([80, 40, 120], true); for (let i = 0; i < 3; i++) ents.later(i * 0.18, () => fx.ring(...P(), { rad: 6 + i * 5, color: '#a070ff', life: 0.7 })); });
    this._play([
      { sec: 1.4, cam: (t) => cut(er + PI + 0.5 - t * 0.1, 0.32 - t * 0.08, 9 - t, P()[0], y + 0.8, P()[1], 46) },
      { sec: max(1.6, dur - 1.7), on: () => this._card('어둑시니', '올려다볼수록 커지는 밤'), cam: (t) => cut(er + PI - 0.3 + t * 0.05, -0.12 - t * 0.02, 12.4 - t * 0.5, P()[0], y + 3.4, P()[1], 48) },
    ], () => { cam.yaw = back; cam.pitch = 0.32; hud.bossLine('마주 볼수록 커집니다. 눈을 뜨려 하면 등을 돌리세요!'); });
  }
  _end(m) {
    this.won = true; const { ents, sfx, cam, fx, hud } = this.game, y = this.c.y, x = m.x, z = m.z, me = ents.me, a = atan2(x - me.x, z - me.z); this._blackEnd(); this.gaze = null; this.veil.className = 'nt-veil'; lightUp(); this.bar.classList.add('hidden'); this.game.slow(0.25, 0.7); sfx.play('titanCry'); cam.addShake(0.5); this._makeStars();
    this.rise = { t: 0, x, z, a, y0: y + 2.4 };
    for (let i = 0; i < 18; i++) ents.later(0.3 + i * 0.13, () => gloom(fx, x + rnd(-1.8, 1.8), y + i * 0.12, z + rnd(-1.8, 1.8), 1.8, 7));
    ents.later(1, () => { if (this.cine?.i === 0) this._card('“…보지 않으니, 나는… 작구나.”', '어둑시니'); else hud.bossLine('어둑시니: “…보지 않으니, 나는… 작구나.”'); }); ents.later(2.9, () => { sfx.play('fanfare'); sfx.play('chime'); });
    this._play([
      { sec: m.dur * 0.38, cam: (t) => cut(a + 0.6 + t * 0.06, 0.16, 10 - t * 0.5, x, y + 1.5, z, 44) },
      { sec: m.dur * 0.58, on: () => this._card('일곱 별이 돌아갑니다', '밤이 다시 별을 품었습니다'), cam: (t) => cut(a + 0.1 - t * 0.02, -0.2 - t * 0.02, 17 + t * 0.4, x, y + 5 + t * 0.9, z, 54) },
    ], () => { cam.pitch = 0.3; });
  }

  // ---------------------------------------------------------- 자동사냥: 눈을 뜨면 등을 돌리고, 불이 꺼지면 별빛으로, 떠도는 빛을 따라간다
  auto(p, out) {
    const me = this.game.ents.me, e = this.ent, now = serverNow(); if (!me) return false; if (this.cine) return true;
    const go = (x, z, near) => { const dx = x - me.x, dz = z - me.z, d = hypot(dx, dz); if (d <= near) return false; out.move = [dx / d, dz / d]; return true; };
    if (this.drift) { const [dx, dz] = driftAt((now + 500 - this.drift.at) / 1000, this.drift.sd); if (go(this.drift.x + dx, this.drift.z + dz, NIGHT.drift.rad - 1.6)) return true; p.autoAnchor = { x: this.drift.x + dx, z: this.drift.z + dz }; }
    if (this.gaze && this.gaze.at - now < 1500 && e) { if (p.dodgeDanger(out)) return true; const a = atan2(me.x - e.x, me.z - e.z); if (!this.turned || this.gaze.at - now > 900) { out.move = [sin(a), cos(a)]; } else me.r += angleDiff(a, me.r) * 0.4; return true; }
    if (this.black && now - this.black.t0 > 700) { let b = null, bd = 1e9; for (const g of this.black.pools) { const d = hypot(g.position.x - me.x, g.position.z - me.z); if (!g.lie && d < bd) { bd = d; b = g; } } if (b) go(b.position.x, b.position.z, 1.4); return true; }
    if (this.fakes.size && e) { if (this.t - this.splitAt < 2.2) return !p.dodgeDanger(out) || true; p.autoTarget = e; }
    if (this.on_ && e) p.autoAnchor = { x: this.c.x, z: this.c.z };
    return false;
  }

  // ---------------------------------------------------------- 매 프레임
  update(dt) {
    this.t += dt; const { ents, fx, sfx, world } = this.game, me = ents.me, e = this.ent, now = serverNow(), cm = world.camera; if (!me) return;
    if (this.introEnd && now > this.introEnd) { this.introEnd = 0; if (this.cine) this._cineEnd(); }
    // 별돌이 차례대로 반짝인다
    const Q = this.show; if (Q && now >= Q.at + Q.i * Q.gap * 1000) { const s = ents.get(Q.ids[Q.seq[Q.i]]); if (s) { s.model.flash?.(Q.gap * 0.72); sfx.play('chime', { rate: 0.86 + Q.i * 0.13 }); fx.pillar(s.x, s.z, { color: '#ffe08a', rad: 0.7, height: 6, life: 0.6 }); fx.glints(s.x, groundAt(s.x, s.z) + 0.5, s.z, { color: '#ffe9a8', n: 10, rad: 0.9, life: 0.7, rise: 2.4 }); } if (++Q.i >= Q.seq.length) this.show = null; }
    // 떠도는 별빛
    const D = this.drift; if (D) {
      const s = max(0, (now - D.at) / 1000), [dx, dz] = driftAt(s, D.sd), x = D.x + dx, z = D.z + dz, y = groundAt(x, z), warn = now < D.at; D.k = min(1, D.k + dt * 1.4); D.g.position.set(x, y, z); D.g.step(dt, (warn ? 0.55 + 0.45 * sin(this.t * 12) : 1) * D.k); D.s.position.y = 5.4 + sin(this.t * 1.6) * 0.3; D.s.rotation.y = this.t * 1.4; D.s.rotation.z = sin(this.t) * 0.2;
      if ((D.lt = (D.lt || 0) - dt) < 0) { D.lt = 0.25; const L = this._lamp ||= { s: 1, i: 0.55, bare: true }; L.x = x; L.y = y + 3; L.z = z; if (!D.lit) { D.lit = true; world.lights.setGroup('nt', [L]); } if (Math.random() < 0.7) fx.glints(x + rnd(-4, 4), y + 0.3, z + rnd(-4, 4), { color: '#ffe9a8', n: 2, rad: 0.4, life: 1.2, rise: 1.8 }); }
      const out = !warn && !me.dead && hypot(me.x - x, me.z - z) > NIGHT.drift.rad + 0.4; this.veil.classList.toggle('choke', out); if (now > D.end + 1500) this._driftEnd();
    }
    // 뜨는 눈
    const G = this.gaze, E = this.eye, u = E.material.uniforms; if (this.eyeOut > 0) this.eyeOut -= dt; u.t.value += dt; const h = e ? e.height * 1.5 : 5;
    if (G && now > G.at + 900) { this.gaze = null; this.veil.className = 'nt-veil'; }
    if (e && (G || this.eyeOut > 0)) {
      const k = G ? cl((now - G.t0) / (G.at - G.t0)) : 1, S = 7.4 + this.size * 0.5; E.visible = true; E.scale.set(S * (1 + (G ? 0 : 0.35 * (1 - this.eyeOut / 0.35))), S, 1); E.position.set(e.x, e.y + h + 2, e.z); E.quaternion.copy(cm.quaternion); u.o.value = G ? ease(cl((k - 0.12) / 0.8)) : 1; u.k.value = G ? min(1, k * 5) : max(0, this.eyeOut / 0.35); u.look.value.set(sin(this.t * 7) * 0.4 * (1 - k), 0);
      if (G) { const ok = this.turned; this.veil.classList.toggle('ok', ok); this.veil.style.setProperty('--o', u.o.value.toFixed(3)); const b = this.veil.querySelector('b'), txt = ok ? '좋습니다. 그대로!' : '등을 돌리세요!'; if (b.textContent !== txt) b.textContent = txt; }
    } else E.visible = false;
    // 꺼진 불
    this.dark += ((this.darkTo || 0) - this.dark) * min(1, dt * (this.darkTo ? 5 : 3)); world.gloomK = this.dark < 0.01 ? 0 : this.dark;
    const B = this.black; if (B) { const k = cl((now - B.t0) / 600), left = (B.at - now) / 1000; for (const g of B.pools) { let lid = 0; if (g.lie) { const c = (this.t + g.seed) % 1.15; lid = c < 0.36 ? sin((c / 0.36) * PI) : 0; } g.step(dt, k * (left < 0.7 ? 0.7 + 0.3 * sin(this.t * 30) : 1), lid); } if (now > B.at + 1500) this._blackEnd(); }
    // 나뉜 그림자가 화면에 들어오는 대로 가린다
    for (const id of this.fakes) if (!this.seen.has(id)) { const f = ents.get(id); if (f) { this.seen.add(id); this._mask(f); f.yOff = -(f.height + 1); f.sink = 0; gloom(fx, f.x, f.y, f.z, 2.4, 16); } }
    // 풀려난 별
    const N = this.stars; if (N && !this.rise && e) N.forEach((s, i) => { s.k = min(1, s.k + dt * 0.8); const a = this.t * 0.9 + (i / 7) * TAU, r = (e.radius + 2.2) * ease(s.k); s.position.set(e.x + sin(a) * r, e.y + e.height * 0.6 + sin(this.t * 1.7 + i * 2) * 0.9, e.z + cos(a) * r); s.rotation.set(0.3, this.t * 2 + i, 0.2); });
    // 끝: 일곱 별이 북두칠성으로 자리를 잡는다
    const r = this.rise; if (r && N) {
      r.t += dt; const X = cos(r.a), Z = -sin(r.a), gy = this.c.y;
      N.forEach((s, i) => { const u2 = cl((r.t - 1.4 - i * 0.22) / 2.4), k = ease(u2), a = this.t * 1.1 + (i / 7) * TAU, q = 2.6, [sx, sz] = STONES[i], tx = r.x + X * sx * 0.95 + sin(r.a) * 9, tz = r.z + Z * sx * 0.95 + cos(r.a) * 9, ty = gy + 13 - sz * 0.95; s.position.set(lerp(r.x + sin(a) * q, tx, k), lerp(r.y0, ty, k) + sin(k * PI) * 1.6, lerp(r.z + cos(a) * q, tz, k)); s.scale.setScalar((i === 6 ? 1.25 : 0.9) * (1 + k * 0.9)); s.rotation.set(0, r.a + PI + (1 - k) * this.t * 2, 0); if (k > 0 && k < 1 && Math.random() < 0.5) fx.glints(s.position.x, s.position.y, s.position.z, { color: '#ffe9a8', n: 1, rad: 0.2, life: 0.9, rise: -0.6 }); });
      if (r.t > 4.9 && !r.done) { r.done = 1; sfx.play('clear'); for (let i = 1; i < 7; i++) { const p = N[i - 1].position, q = N[i].position; fx.arcBolt(p.x, p.y, p.z, q.x, q.y, q.z, { color: '#ffe08a', width: 0.16, jitter: 0.02, life: 2.4 }); } fx.flash(N[6].position.x, N[6].position.y, N[6].position.z, { color: '#fff4d0', size: 5, life: 0.5 }); }
    }
    this._cineStep(dt);
  }
}

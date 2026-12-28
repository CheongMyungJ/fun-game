// 던전마다 다른 놀이의 화면(shared/dungeons.js, server/game/dunrooms.js). 판정은 모두 서버가 한다
//   노래하는 돌부처, 뒤쫓는 물, 용광로 달구기, 화차 밀기, 바뀌는 미로와 따라오는 그림자
import * as THREE from 'three';
import './ui/dunrun.css';
import { dunEdge, dunRoute, isOpen, linksOf, linkWidth, pathAt, pathOf, pathPos, roomAt, roomPos, inRoom } from '@shared/dungeons.js';
import { groundAt } from './engine/terrain.js';
import { createProp } from './models/props.js';
import { state } from './state.js';
import { buzz } from './impact.js';

const { hypot, sin, cos, min, max, PI, random } = Math, TAU = PI * 2;
const rnd = (a, b) => a + random() * (b - a);
const SONG = '무궁화 꽃이 피었습니다', TUNE = [1, 1, 1.12, 1.33, 1.33, 1.33, 1, 1, 0.89, 0.89, 1];
const EYES = '<svg viewBox="0 0 64 40"><path class="lid" d="M6 18C16 30 48 30 58 18"/><g class="eye"><path fill="#fff4d8" d="M3 20C14 6 24 3 32 3s18 3 29 17C50 34 40 37 32 37S14 34 3 20z"/><circle cx="32" cy="20" r="11" fill="#ff7a2a"/><circle cx="32" cy="20" r="5" fill="#3a0a04"/></g></svg>';

// 길을 따라 차오르는 물: 걸을 수 있는 자리에만 깔리는 그물. s 는 들머리에서 잰 길이, e 는 가장자리까지의 거리
function floodMesh(d) {
  const W = 1.6, R = d.R, P = [], A = [], I = [], id = new Map(), n = Math.ceil(R / W);
  const v = (i, j) => { const k = i * 4096 + j; let q = id.get(k); if (q === undefined) { const x = d.x + i * W, z = d.z + j * W; q = P.length / 3; P.push(x, groundAt(x, z), z); A.push(pathAt(d, x, z), dunEdge(d, x, z)); id.set(k, q); } return q; };
  for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) { const x = d.x + (i + 0.5) * W, z = d.z + (j + 0.5) * W, r = roomAt(d, x, z, -1.5); if (dunEdge(d, x, z) > 1.4 || r > d.path.at(-1)) continue; if (r < 0 && pathGap(d, x, z) > 6.4) continue; const a = v(i, j), b = v(i + 1, j), c = v(i, j + 1), e = v(i + 1, j + 1); I.push(a, c, b, b, c, e); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('q', new THREE.Float32BufferAttribute(A, 2)); g.setIndex(I);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, f: { value: -9 }, a: { value: 1 } },
    vertexShader: `uniform float t, f; attribute vec2 q; varying vec2 v, p; varying float w; void main(){ v = q; p = position.xz; float b = f - q.x; w = sin(p.x * 0.8 + t * 2.6) * 0.5 + sin(p.y * 1.1 - t * 2.1) * 0.5;
      float h = -0.35 + smoothstep(-0.5, 9.0, b) * 1.75 + smoothstep(1.6, 0.0, abs(b - 1.4)) * 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x, position.y + h + w * 0.13 * smoothstep(0.0, 6.0, b), position.z, 1.0); }`,
    fragmentShader: `uniform float t, f, a; varying vec2 v, p; varying float w; void main(){ float n = sin(p.x * 1.5 + sin(p.y * 1.2 + t * 1.7) * 1.4 + t) * sin(p.y * 1.6 + sin(p.x - t * 1.4) * 1.3), b = f - v.x + n * 0.55; if (b < 0.0) discard;
      float foam = smoothstep(3.4, 0.3, b) * (0.62 + 0.38 * n) + smoothstep(0.62, 0.82, n) * 0.45 + smoothstep(-1.1, 0.4, v.y) * 0.5; vec3 c = mix(vec3(0.03, 0.3, 0.5), vec3(0.2, 0.74, 0.86), 0.45 + w * 0.3 + smoothstep(7.0, 0.0, b) * 0.3);
      gl_FragColor = vec4(mix(c, vec3(0.93, 1.0, 1.0), clamp(foam, 0.0, 0.95)), a * mix(0.8, 0.96, foam) * smoothstep(0.0, 0.5, b)); }`,
  }));
  m.renderOrder = 5; m.frustumCulled = false; return m;
}
// 지나온 길 줄기에서 벗어난 거리(갈림길 쪽에는 물을 깔지 않는다)
function pathGap(d, x, z) { const q = pathPos(d, pathAt(d, x, z)); return hypot(x - q.x, z - q.z); }

export class DunRun {
  constructor(game, d) {
    this.game = game; this.d = d; this.t = 0; this.g = null; this.water = null; this.f = -9; this.v = 0; this.seen = new Set([0]); this.stalk = null; this.cold = new Map(); this.cart = null; this.ask = 0; this.lit = []; this.beat = 0;
    const el = (this.el = document.createElement('div')); el.className = 'dr';
    el.innerHTML = `<u class="red"></u><u class="wet"></u><u class="shade"></u><div class="dr-song">${EYES}<b>${[...SONG].map((c) => (c === ' ' ? ' ' : `<i>${c}</i>`)).join('')}</b><strong>꼼짝하지 마세요!</strong></div><div class="dr-near"></div>`; game.hud.el.prepend(el);
    this.song = [...el.querySelectorAll('.dr-song i')]; this.near = el.querySelector('.dr-near'); this.shade = el.querySelector('.shade');
  }
  dispose() { this.el.remove(); this._dry(); this.game.world.lights.setGroup('sl', []); for (const id of [...this.cold.keys()]) this._uncold(id); if (this.ring) { this.ring.removeFromParent(); this.ring.geometry.dispose(); this.ring.material.dispose(); this.ring = null; } }
  _dry() { const w = this.water; if (!w) return; w.removeFromParent(); w.geometry.dispose(); w.material.dispose(); this.water = null; }
  _uncold(id) { const o = this.cold.get(id); this.cold.delete(id); if (o) { o.group.removeFromParent(); o.dispose?.(); } }
  props(type) { const o = []; for (const e of this.game.ents.props) if (e.mid === type) o.push(e); return o; }

  on(m) {
    const { fx, sfx, cam, ents, hud } = this.game, me = ents.me, y = m.x !== undefined ? groundAt(m.x, m.z) : 0; if (!me) return;
    if (m.s === 'gaze') this._gaze(m);
    else if (m.s === 'flood') {
      if (m.end) { this.end = 1; this.v = 0; sfx.play('tide'); return; }
      if (!this.water) { this.water = floodMesh(this.d); this.game.world.scene.add(this.water); this.f = m.f; sfx.play('tide'); cam.addShake(0.3); }
      this.want = m.f; this.at = this.t; if (!m.v !== !this.v) { if (!m.v && this.v) sfx.play('splash'); } this.v = m.v; if (m.f < this.f - 6) this.f = m.f;
    } else if (m.s === 'pour') {      // 쇳물이 도랑을 타고 용광로로 흐른다
      const l = this.props('lever')[0], x0 = l?.x ?? m.x, z0 = l?.z ?? m.z, n = 14; sfx.play('lava'); cam.addShake(0.2);
      for (let i = 0; i <= n; i++) ents.later(i * 0.09, () => { const x = x0 + ((m.x - x0) * i) / n, z = z0 + ((m.z - z0) * i) / n, gy = max(groundAt(x, z), 0); fx.flames(x, gy + 0.2, z, { n: 6, rad: 0.9, size: 1.3, speed: 2.4, life: 0.6 }); fx.sparks(x, gy + 0.4, z, { color: '#ffb84a', n: 8, speed: 6, life: 0.6, gravity: 11 }); });
      ents.later(n * 0.09, () => { sfx.play('fire'); cam.addShake(0.35); fx.pillar(m.x, m.z, { color: '#ff8a2a', rad: 2, height: 12, life: 1 }); fx.ring(m.x, m.z, { rad: 9, color: '#ff9a3a', life: 0.7 }); });
    } else if (m.s === 'douse') { sfx.play('snuff'); sfx.play('splash'); cam.addShake(0.25); buzz([30, 30, 60], true); for (let i = 0; i < 4; i++) ents.later(i * 0.12, () => fx.smoke(m.x + rnd(-1, 1), y + 1.5 + i, m.z + rnd(-1, 1), { color: '#dfeaf2', n: 12, size: 1.6, life: 1 })); fx.ring(m.x, m.z, { rad: 6, color: '#8adcff', life: 0.6 }); }
    else if (m.s === 'cold') { const o = createProp('dongi'); o.setState?.(1, true); this.cold.set(m.id, o); ents.scene.add(o.group); sfx.play('alarm'); }
    else if (m.s === 'melt') {      // 하얗게 달아오른 용광로 밑에서 무언가 올라온다
      const T = 4.2; sfx.play('quake'); for (let i = 0; i < 9; i++) ents.later(i * 0.44, () => { cam.addShake(0.12 + i * 0.04); fx.flames(m.x, y + 0.4, m.z, { n: 12, rad: 2.6, size: 1.5, speed: 4 + i * 0.6, life: 0.6 }); fx.ring(m.x, m.z, { rad: 4 + i * 1.3, color: '#ffb04a', core: '#fff4d0', life: 0.6 }); if (i % 3 === 0) sfx.play('titanStep'); if (i === 5) { sfx.play('roar'); fx.crack(m.x, m.z, { rad: 8, color: '#ff8a2a', dark: '#3a1008', life: 3 }); } });
      ents.later(T - 0.15, () => { sfx.play('boom'); cam.addShake(0.8); buzz([60, 40, 120], true); fx.burst(m.x, y + 1.5, m.z, { rad: 7, color: '#ffb84a', life: 0.6 }); fx.pillar(m.x, m.z, { color: '#fff0c0', rad: 3.4, height: 16, life: 1.2 }); for (let i = 0; i < 6; i++) fx.debris(m.x + rnd(-2, 2), y + 1 + i * 0.4, m.z + rnd(-2, 2), { p: 1, size: 1.6, mat: 'stone', tint: '#8a6a5a', tint2: '#ffb06a' }); });
    } else if (m.s === 'wake') {
      sfx.play('quake'); buzz([40, 40, 40, 40, 90], true); for (let i = 0; i < 5; i++) ents.later(i * 0.38, () => { cam.addShake(0.15 + i * 0.08); fx.crack(m.x, m.z, { rad: 3 + i * 1.4, color: '#ffcf6a', life: 2.2 }); fx.dust(m.x, y, m.z, { n: 8, size: 0.9, speed: 4, ring: 1.8 }); }); ents.later(1.9, () => { fx.pillar(m.x, m.z, { color: '#ffcf6a', rad: 2.6, height: 14, life: 1.1 }); });
    } else if (m.s === 'lit') {
      const G = '#ffe08a'; sfx.play('fanfare'); buzz([20, 30, 40], true); fx.pillar(m.x, m.z, { color: G, rad: 1.3, height: 16, life: 1.6 }); for (let i = 0; i < 3; i++) ents.later(i * 0.2, () => fx.ring(m.x, m.z, { rad: 6 + i * 5, color: G, core: '#ffffff', life: 0.9 })); hud.center(`별등 ${m.n}/3`, m.n < 3 ? '이 방에는 그림자가 들어오지 못합니다' : '셋이 이어져 문이 열립니다', 'gold');
    } else if (m.s === 'stalk') { this.stalk = m.id; sfx.play('skDark'); for (let i = 0; i < 6; i++) ents.later(i * 0.12, () => fx.puffs(m.x, y + 0.6 + i * 0.3, m.z, { color: '#0c0616', color2: '#2a1036', n: 4, size: 1, life: 1, up: 1.4 })); }
    else if (m.s === 'grab') { sfx.play('howl'); sfx.play('skDark'); for (let i = 0; i < 10; i++) fx.puffs(m.x, y + 0.2 + i * 0.2, m.z, { color: '#0a0414', color2: '#2c1034', n: 4, size: 1.1, life: 0.9, up: 1.2 }); { const e = this.stalk && ents.get(this.stalk); if (e) { e.model.group.visible = false; e.plate?.remove(); e.plate = null; } } if (m.id === me.id) { cam.addShake(0.9); buzz([80, 30, 120], true); } this.stalk = null; }
    else if (m.s === 'open') { if (m.to?.length && this.d.id === 'night' && m.step >= 3) sfx.play('gate'); }
  }

  // ---- 노래하는 동안만 움직인다
  _gaze(m) {
    const { fx, sfx, ents, cam } = this.game, me = ents.me, d = this.d, r = state.run; if (!me || !r) return; const now = this.t, here = inRoom(d, r.room, me.x, me.z, -1);
    if (m.k === 'hit') { const e = ents.get(m.id); if (e) { fx.lightning?.(e.x, e.z, { color: '#ffcf6a', rad: 3 }); fx.burst(e.x, e.y + 1, e.z, { rad: 2.4, color: '#ffb84a' }); } if (m.id === me.id) { cam.addShake(0.6); buzz([60, 30, 90], true); sfx.play('thunder'); } return; }
    if (m.k === 'sing') { this.g = { k: 'sing', t0: now, dur: m.dur, i: 0 }; }
    else if (m.k === 'open') { this.g = { k: 'open', t0: now, dur: m.dur }; if (here) { sfx.play('alarm'); sfx.play('bell', { gain: 0.5 }); buzz(60, true); } const [x, z] = roomPos(d, r.room); fx.telegraph({ shape: 'circle', rad: d.rooms[r.room][2] }, x, z, 0, m.dur, '#ff4a2a', 0.45); }
    else this.g = null;
    this.el.dataset.g = here && this.g ? this.g.k : ''; for (const i of this.song) i.className = m.k === 'open' ? 'on' : '';
  }

  // ---- 매 프레임
  update(dt) {
    this.t += dt; const { ents, fx, sfx, cam, world } = this.game, me = ents.me, r = state.run, d = this.d; if (!me || !r?.d) return;
    const G = this.g; if (G?.k === 'sing') { const n = min(this.song.length, Math.floor(((this.t - G.t0) / (G.dur * 0.94)) * (this.song.length + 0.6))); while (G.i < n) { this.song[G.i].className = 'on'; if (this.el.dataset.g) sfx.play('pluck2', { rate: TUNE[G.i] || 1, gain: 0.8 }); G.i++; } } else if (G && this.t - G.t0 > G.dur + 1) { this.g = null; this.el.dataset.g = ''; }
    const W = this.water; if (W) this._flow(W, dt, me); else this.el.classList.remove('wet');
    let say = '', red = false;
    if (W && !this.end) { const gap = pathAt(d, me.x, me.z) - this.f; if (gap < 14 && !me.dead) say = gap < -1 ? '물에 잠겼습니다! 앞으로!' : `물이 바로 뒤에 <em>${max(0, Math.round(gap))}m</em>`; }
    // 찬물을 진 야차의 머리 위 물동이
    for (const [id, o] of this.cold) { const e = ents.get(id); if (!e) { o.group.visible = false; if ((o.gone = (o.gone || 0) + dt) > 3) this._uncold(id); continue; } if (e.dead) { this._uncold(id); continue; } o.gone = 0; o.group.visible = true; o.group.position.set(e.x, e.y + e.height + 0.1 + sin(this.t * 7) * 0.04, e.z); o.group.rotation.y = e.r; if ((o.tk = (o.tk || 0) - dt) < 0) { o.tk = 0.5; fx.ring(e.x, e.z, { rad: 2, color: '#6ad8ff', life: 0.5 }); } }
    // 화차: 밀 수 있는 둘레
    const car = this.cart = d.id === 'fortress' && !r.boss ? this.props('hwacha')[0] || null : null; this._ringOn(car, dt);
    if (d.maze) { const i = roomAt(d, me.x, me.z, 0); if (i >= 0) this.seen.add(i); const s = this._shadow(dt, me); if (s) { say = s; red = true; } this._lamps(world); }
    if (say !== this._say) { this._say = say; if (say) this.near.innerHTML = say; this.near.classList.toggle('on', !!say); this.near.classList.toggle('red', red); }
    void cam;
  }
  _flow(W, dt, me) {
    const { fx, sfx, cam } = this.game, u = W.material.uniforms, d = this.d; u.t.value += dt;
    if (this.end) { this.end += dt; W.position.y = -(this.end - 1) * 0.9; u.a.value = max(0, 1 - (this.end - 1) / 2.4); if (this.end > 3.4) { this._dry(); this.end = 0; } this.el.classList.remove('wet'); return; }
    const want = this.want + this.v * min(1.6, this.t - this.at); this.f += (want - this.f) * min(1, dt * 3); u.f.value = this.f;
    if ((this.bt = (this.bt || 0) - dt) < 0) { this.bt = 0.25; const q = this.game.hud.el.querySelector('.run-bar'), len = pathOf(d).len; if (q?.firstChild) { q.firstChild.style.width = (pathAt(d, me.x, me.z) / len) * 100 + '%'; const b = q.querySelector('b') || q.appendChild(document.createElement('b')); b.style.left = max(0, this.f / len) * 100 + '%'; } }
    const s = pathAt(d, me.x, me.z), gap = s - this.f, wet = gap < -1.5 && !me.dead; this.el.classList.toggle('wet', wet);
    if ((this.tk = (this.tk || 0) - dt) < 0) { this.tk = 0.22; if (gap < 40 && this.v) for (let i = 0; i < 2; i++) { const p = pathPos(d, this.f - 0.6), o = rnd(-5, 5); fx.splash(p.x + cos(p.r) * o, p.z - sin(p.r) * o, { size: rnd(0.8, 1.5) }); } if (wet) fx.glints(me.x, me.y + 1.2, me.z, { color: '#d8f6ff', n: 3, rad: 0.5, life: 0.9, size: 0.16, rise: 2 }); }
    if ((this.roar = (this.roar || 0) - dt) < 0 && gap < 30 && this.v) { this.roar = 2.3; sfx.play(wet ? 'bubble' : 'tide', { gain: max(0.25, min(1, 1 - gap / 34)) }); if (gap < 12) cam.addShake(0.08); }
  }
  _ringOn(car, dt) {
    const r = state.run, on = car && !car.usable && r.goal?.bar !== undefined && r.goal.bar < 1 && !r.won && !r.boss; if (!this.ring) { if (!on) return; const g = new THREE.RingGeometry(6.6, 7, 72).rotateX(-PI / 2); this.ring = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); this.ring.renderOrder = 4; this.game.world.scene.add(this.ring); }
    const R = this.ring, m = R.material; m.opacity += ((on ? 0.55 + 0.15 * sin(this.t * 4) : 0) - m.opacity) * min(1, dt * 6); R.visible = m.opacity > 0.01; if (!car) return;
    const { ents, sfx, fx } = this.game; let foe = false, near = false; for (const e of ents.map.values()) { if (e.dead) continue; if (e.kind === 'm' && hypot(e.x - car.x, e.z - car.z) < 4.8) foe = true; else if (e.kind === 'p' && hypot(e.x - car.x, e.z - car.z) < 7) near = true; }
    m.color.set(foe ? '#ff5a3a' : near ? '#7affb0' : '#ffd86a'); R.position.set(car.x, groundAt(car.x, car.z) + 0.08, car.z);
    const go = this.cx !== undefined && hypot(car.x - this.cx, car.z - this.cz) > dt * 0.8; this.cx = car.x; this.cz = car.z; car.model.roll?.(go ? dt : 0);
    if (go && (this.creak = (this.creak || 0) - dt) < 0) { this.creak = 0.62; if (hypot(ents.me.x - car.x, ents.me.z - car.z) < 16) sfx.play('vcreak'); for (const s of [1, -1]) fx.dust(car.x + cos(car.r) * s - sin(car.r) * 0.6, car.y, car.z - sin(car.r) * s - cos(car.r) * 0.6, { n: 2, size: 0.4, color: '#eaf2fa', color2: '#ffffff' }); }
  }
  // ---- 따라오는 그림자
  _shadow(dt, me) {
    const { ents, fx, sfx } = this.game, e = this.stalk && ents.get(this.stalk); let k = 0, out = '';
    if (e && !e.dead) {
      const q = hypot(e.x - me.x, e.z - me.z); k = me.dead ? 0 : max(0, min(1, (24 - q) / 19));
      if ((this.fog = (this.fog || 0) - dt) < 0) { this.fog = 0.09; fx.puffs(e.x + rnd(-0.6, 0.6), e.y + rnd(0, 1.2), e.z + rnd(-0.6, 0.6), { color: '#0c0616', color2: '#1e0e2a', n: 1, size: 0.6, life: 0.8, up: 0.9, speed: 0.7, alpha: 0.7 }); }
      if (q < 24) out = `그림자가 따라옵니다 <em>${Math.round(q)}m</em>`;
      if (k > 0 && (this.beat -= dt) < 0) { this.beat = 1.25 - k * 0.8; sfx.play('heart', { gain: 0.35 + k * 0.65 }); if (k > 0.5) buzz(14, true); }
    } else if (this.stalk && !e) this.lost = (this.lost || 0) + dt;
    this.sk = (this.sk || 0) + (k - (this.sk || 0)) * min(1, dt * 4); this.shade.style.opacity = (this.sk * (0.75 + 0.2 * sin(this.t * 5))).toFixed(2); return out;
  }
  _lamps(world) { const on = this.props('starlamp').filter((e) => e.s); if (on.length === this.lit.length && on.every((e, i) => e === this.lit[i])) return; this.lit = on; world.lights.setGroup('sl', on.map((e) => ({ x: e.x, y: e.y + 2.6, z: e.z, s: 1.6, i: 0.8, bare: true }))); }

  // 지금 있는 방에서 할 일이 남았는가(다음 방으로 가라고 하지 않는다)
  busy() { const r = state.run; return !!r.st && (r.to || []).includes(r.room); }
  // ---- 갈 곳: 짐을 들었으면 놓을 곳, 아니면 열린 다음 방 가운데 가까운 곳
  goal(me, pad = 0) {
    const r = state.run, d = this.d; if (state.carry?.k === 'ember') { const f = this.props('furnace')[0]; if (f) return f; }
    if (this.cart && r.st && !r.boss) return this.cart;
    if (this.busy()) { const [x, z] = roomPos(d, r.room); return hypot(x - me.x, z - me.z) > d.rooms[r.room][2] ? { x, z } : null; }
    let best = null, bd = 1e9; for (const i of r.to || []) { const [x, z] = roomPos(d, i), q = hypot(x - me.x, z - me.z); if (q > d.rooms[i][2] - pad && q < bd) { bd = q; best = { x, z }; } } return best;
  }

  // ---- 작은 지도: 열린 길은 밝게, 미로는 가 본 방만. 물과 화차와 그림자도 그린다
  map(ctx, R, k, me) {
    const { d } = this, r = state.run, open = r.open, X = (x) => R + (d.x + x - me.x) * k, Y = (z) => R + (d.z + z - me.z) * k, M = d.maze, to = new Set(r.to || []);
    const know = (i) => !M || this.seen.has(i) || to.has(i), lit = (i) => know(i) && (i === 0 || linksOf(d, i).some(([q]) => isOpen(open, q)));
    ctx.fillStyle = '#141b25'; ctx.fillRect(0, 0, R * 2, R * 2); ctx.lineCap = 'butt';
    const path = d.path && this.water && !this.end;
    for (const pass of [0, 1]) {
      d.links.forEach((l, q) => { const on = isOpen(open, q); if (M && (!on || !this.seen.has(l[0]) && !this.seen.has(l[1]))) return; const a = d.rooms[l[0]], b = d.rooms[l[1]]; ctx.strokeStyle = pass ? (on ? '#7f8fa3' : '#2b3542') : on ? '#dfe8f2' : '#465364'; ctx.lineWidth = linkWidth(d, q) * 2 * k + (pass ? 0 : 3); ctx.beginPath(); ctx.moveTo(X(a[0]), Y(a[1])); ctx.lineTo(X(b[0]), Y(b[1])); ctx.stroke(); });
      d.rooms.forEach(([x, z, w], i) => { const on = lit(i); if (M && !on && i !== d.boss.room) { if (pass) return; ctx.strokeStyle = '#2f3a48'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(X(x), Y(z), w * k, 0, TAU); ctx.stroke(); return; } ctx.fillStyle = pass ? (to.has(i) ? '#b89a5a' : on ? '#7f8fa3' : '#2b3542') : on ? '#dfe8f2' : '#465364'; ctx.beginPath(); ctx.arc(X(x), Y(z), w * k + (pass ? 0 : 1.5), 0, TAU); ctx.fill(); });
    }
    if (path) { const { at } = pathOf(d); ctx.strokeStyle = 'rgba(64, 176, 236, 0.9)'; ctx.lineWidth = 9 * k * 1.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); const s = max(0, this.f), e = pathPos(d, s); ctx.moveTo(X(d.rooms[d.path[0]][0]), Y(d.rooms[d.path[0]][1])); for (let i = 1; i < at.length && at[i] < s; i++) ctx.lineTo(X(d.rooms[d.path[i]][0]), Y(d.rooms[d.path[i]][1])); ctx.lineTo(X(e.x - d.x), Y(e.z - d.z)); ctx.stroke(); }
    const dot = (x, z, w, c) => { ctx.fillStyle = c; ctx.strokeStyle = '#10161f'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(X(x - d.x), Y(z - d.z), w, 0, TAU); ctx.fill(); ctx.stroke(); };
    if (M) for (const e of this.props('starlamp')) { const i = roomAt(d, e.x, e.z, 0); if (e.s) { const [x, z, w] = d.rooms[i]; ctx.fillStyle = 'rgba(255, 214, 110, 0.55)'; ctx.beginPath(); ctx.arc(X(x), Y(z), w * k, 0, TAU); ctx.fill(); dot(e.x, e.z, 4, '#ffe08a'); } else if (this.seen.has(i)) dot(e.x, e.z, 3.4, '#b09aff'); }
    if (this.cart) dot(this.cart.x, this.cart.z, 4.4, '#ffb84a');
  }
  // 지도 가장자리에 화살표로 짚어 줄 것 [x, z, 빛깔, 크기]
  edges() { const e = this.stalk && this.game.ents.get(this.stalk); return e && !e.dead ? [[e.x, e.z, sin(this.t * 8) > 0 ? '#ff3b5a' : '#8a1030', 5.5]] : []; }

  // ---- 자동사냥: 눈을 뜨면 멈추고, 물이 차면 달아나고, 화차를 밀고, 그림자를 피한다. 할 일을 정했으면 true
  auto(p, out) {
    const { ents, dangers } = this.game, me = ents.me, d = this.d, r = state.run; if (!me || !r || r.won) return false;
    const go = (x, z, near = 0.6) => { const dx = x - me.x, dz = z - me.z, q = hypot(dx, dz); if (q <= near) return false; out.move = [dx / q, dz / q]; return true; };
    const walk = (x, z, near) => { const a = whereAt(d, me.x, me.z), b = whereAt(d, x, z); if (a !== b) { const R = dunRoute(d, r.open, a, b); if (R && R.length > 1) { const i = R[1], [qx, qz] = roomPos(d, i), [ax, az] = roomPos(d, a); if (hypot(ax - me.x, az - me.z) > 3 && offLine(ax, az, qx, qz, me.x, me.z) > 2.4) return go(ax, az); return go(qx, qz); } } return go(x, z, near); };
    const use = (e) => { if (!e) return false; if (p.interactTarget?.ent === e && !p.busy()) { if (this.t - this.ask > 0.6) { this.ask = this.t; p.interact(); } return true; } return walk(e.x, e.z, 0.5) || true; };
    const foes = (x, z, R) => { let n = 0; for (const e of ents.map.values()) if (ents.canHit(e) && hypot(e.x - x, e.z - z) < R) n++; return n; };
    const G = this.g; if (G && inRoom(d, r.room, me.x, me.z, -1)) { if (G.k === 'open' || G.t0 + G.dur - this.t < 0.45) return true; if (p.dodgeDanger(out)) return true; if (foes(me.x, me.z, 6)) return false; const e = this.props('incense').filter((q) => q.usable).sort((a, b) => hypot(a.x - me.x, a.z - me.z) - hypot(b.x - me.x, b.z - me.z))[0]; return e ? use(e) : false; }
    if (dangers.some((q) => q.shape.shape === 'gale') || r.boss) return false;
    if (this.water && !this.end) {      // 앞이 열렸으면 달리고, 아니면 길목을 뚫는다
      const s = pathAt(d, me.x, me.z), gap = s - this.f, i = r.to?.[0]; p.autoAnchor = { x: me.x, z: me.z };
      if (i !== undefined && !inRoom(d, i, me.x, me.z, 2)) { const n = d.path.indexOf(i), q = pathPos(d, min(pathOf(d).at[n], s + 7)); return go(q.x, q.z); }
      if (gap < 4) { const q = pathPos(d, min(pathOf(d).at[d.path.indexOf(r.room)] + d.rooms[r.room][2] - 2, s + 6)); if (go(q.x, q.z, 2)) return true; }
      if (foes(me.x, me.z, 7)) return false; const e = [...this.props('dam').filter((q) => q.usable && gap < 26), ...this.props('wheel').filter((q) => q.usable)].find((q) => hypot(q.x - me.x, q.z - me.z) < 26); return e ? p.dodgeDanger(out) || use(e) : false;
    }
    const F = d.id === 'forge' && this.props('furnace')[0];
    if (F && r.st && !r.boss) {
      if (p.dodgeDanger(out)) return true; p.autoAnchor = { x: me.x, z: me.z }; if (state.carry?.k === 'ember') return use(F);
      const c = [...this.cold.keys()].map((id) => ents.get(id)).find((e) => e && !e.dead); if (c && hypot(c.x - me.x, c.z - me.z) > p.cls.range + 1) return walk(c.x, c.z, 1); if (c) { p.autoTarget = c; return false; }
      if (foes(me.x, me.z, 8)) return false; const e = this.props('lever').find((q) => q.usable) || this.props('bellows').find((q) => q.usable) || this.props('brazier').sort((a, b) => hypot(a.x - me.x, a.z - me.z) - hypot(b.x - me.x, b.z - me.z))[0]; return e ? use(e) : false;
    }
    if (this.cart && r.st) { const c = this.cart; p.autoAnchor = { x: c.x, z: c.z }; if (c.usable && foes(c.x, c.z, 4) < 3) return p.dodgeDanger(out) || use(c); if (foes(c.x, c.z, 13) || p.dodgeDanger(out)) return false; const q = hypot(c.x - me.x, c.z - me.z); return q > 3.4 ? go(c.x, c.z) : true; }
    if (this.stalk) { const e = ents.get(this.stalk); if (e && !e.dead && hypot(e.x - me.x, e.z - me.z) < 13 && !this._safe(me)) { const L = this.lit.map((q) => roomPos(d, roomAt(d, q.x, q.z, 0))).sort((a, b) => hypot(a[0] - me.x, a[1] - me.z) - hypot(b[0] - me.x, b[1] - me.z))[0]; if (L) return walk(L[0], L[1], 2); const a = Math.atan2(me.x - e.x, me.z - e.z); out.move = [sin(a), cos(a)]; return true; } }
    // 다음 방으로: 둘레가 잠잠하면 가까운 문으로 걸어간다
    if (foes(me.x, me.z, 13)) return false; const q = this.goal(me, 7); if (!q) return false;
    p.autoAnchor = { x: me.x, z: me.z }; p.autoTarget = null; return p.dodgeDanger(out) || walk(q.x, q.z, 1.5);
  }
  _safe(me) { const i = roomAt(this.d, me.x, me.z, 0); return this.lit.some((e) => roomAt(this.d, e.x, e.z, 0) === i) || i === 0; }
}
// 가장 가까운 방(길 위라면 가까운 쪽 방)
function whereAt(d, x, z) { const i = roomAt(d, x, z, 0); if (i >= 0) return i; let b = 0, bd = 1e9; d.rooms.forEach((r, n) => { const q = hypot(x - d.x - r[0], z - d.z - r[1]) - r[2]; if (q < bd) { bd = q; b = n; } }); return b; }
// 두 점을 잇는 줄에서 벗어난 거리
function offLine(ax, az, bx, bz, x, z) { const dx = bx - ax, dz = bz - az, l = hypot(dx, dz) || 1; return Math.abs((x - ax) * dz - (z - az) * dx) / l; }

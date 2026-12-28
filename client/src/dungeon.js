// 던전 안에서 보이는 것: 배경을 짓고 허물기, 장치의 예고(밀물, 쇳물), 종소리, 들고 있는 짐, 기물에 부딪히기
// 판정은 모두 서버가 한다
import * as THREE from 'three';
import { DUNGEONS, dunWalk, outDir } from '@shared/dungeons.js';
import { MONSTERS } from '@shared/monsters.js';
import { groundAt } from './engine/terrain.js';
import { DungeonScene } from './engine/dungeon.js';
import { TitanFight } from './titanfight.js';
import { SkyFight } from './skyfight.js';
import { NightFight } from './nightfight.js';
import { DunRun } from './dunrun.js';
import { state } from './state.js';
import { shade } from './models/util.js';
import { createProp } from './models/props.js';

const TAU = Math.PI * 2;
const CARRY = {
  ember: { color: '#ff9a2a', core: '#ffe9a0', glow: true },
  pack: { color: '#b98a54', core: '#e8c890' },
  letter: { color: '#f4ead2', core: '#c4402f' },
};

// 차오르는 물: 가운데서 퍼지는 물결 무늬의 둥근 판
function waterDisc() {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, a: { value: 0 }, r: { value: 1 } },
    vertexShader: 'uniform float t, r; varying vec2 p; varying float h; void main(){ p = position.xz * r; h = sin(p.x * 0.9 + t * 3.0) * 0.12 + sin(p.y * 1.2 - t * 2.4) * 0.1; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x, position.y + h, position.z, 1.0); }',
    fragmentShader: `uniform float t, a, r; varying vec2 p; varying float h; void main(){ float d = length(p);
      float w = sin(p.x * 1.6 + sin(p.y * 1.3 + t * 1.8) * 1.4 + t) * sin(p.y * 1.7 + sin(p.x * 1.1 - t * 1.5) * 1.3);
      float foam = smoothstep(0.55, 0.75, w) * 0.6 + smoothstep(1.6, 0.2, r - d) * 0.8; vec3 c = mix(vec3(0.05, 0.42, 0.62), vec3(0.3, 0.86, 0.92), 0.5 + h * 3.0);
      gl_FragColor = vec4(mix(c, vec3(0.92, 1.0, 1.0), foam), a * (0.62 + foam * 0.35)); }`,
  });
  const m = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), mat);
  m.renderOrder = 5; m.frustumCulled = false;
  return m;
}

export class Dungeon {
  constructor(game) {
    this.game = game; this.scene = null; this.t = 0;
    this.held = new Map();       // 사람 번호 → { obj, k, until }
    this.tide = null;
  }

  // 배경은 던전에 있는 동안만 둔다
  _build(id) {
    if (this.scene?.d.id === id) return;
    this._raze();
    if (DUNGEONS[id].stages.some((s) => s?.kind === 'titan')) this.titan = new TitanFight(this.game);
    if (DUNGEONS[id].stages.some((s) => s?.kind === 'sky')) this.sky = new SkyFight(this.game);
    if (id === 'night') this.night = new NightFight(this.game);
    if (!this.titan && !this.sky) this.run = new DunRun(this.game, DUNGEONS[id]);
    try { this.scene = new DungeonScene(this.game.world, id, groundAt); } catch (e) { console.error('던전 배경 실패', id, e); }
  }
  get stage() { return this.titan || this.sky || this.night || null; }      // 우두머리와의 싸움이 따로 있는 곳
  _raze() { this.titan?.dispose(); this.titan = null; this.sky?.dispose(); this.sky = null; this.night?.dispose(); this.night = null; this.run?.dispose(); this.run = null; this.scene?.dispose(); this.scene = null; this._tideEnd(); }

  on(m) {
    const { fx, sfx, cam, ents, hud } = this.game, me = ents.me;
    if (m.s === 'in') {
      this._build(m.d);
      const d = DUNGEONS[m.d]; cam.yaw = outDir(d, 0);
      this.game.world.setMood(d.mood, true);
    } else if (m.s === 'end') { this._raze(); this.game.world.setMood(null, true); }
    if (!me || !state.run?.d) return;
    this.run?.on(m);
    if (m.s === 'tt') this.titan?.on(m);
    else if (m.s === 'sk') this.sky?.on(m);
    else if (m.s === 'nt') this.night?.on(m);
    else if (m.s === 'open') { sfx.play('clear'); fx.pillar(me.x, me.z, { color: '#ffe9a0', rad: 1.4, height: 7, life: 0.9 }); }
    else if (m.s === 'bell') {
      const y = groundAt(m.x, m.z); sfx.play('bell');
      for (let i = 0; i < (m.big ? 5 : 3); i++) ents.later(i * 0.22, () => fx.ring(m.x, m.z, { rad: (m.big ? 14 : 8) + i * 2, color: '#ffe6a0', core: '#ffffff', life: 0.9, width: 0.6 }));
      if (m.big) { cam.addShake(0.3); fx.pillar(m.x, m.z, { color: '#ffe6a0', rad: 2.4, height: 12, life: 1.4 }); fx.glints(m.x, y + 2, m.z, { color: '#fff0b8', n: 24, rad: 5, life: 1.4, rise: 2 }); }
    } else if (m.s === 'tide') this._tide(m);
    else if (m.s === 'haz') {
      for (const [x, z] of m.ps) this._lava(x, z, m.rad, m.dur);
    } else if (m.s === 'gust') this._gust(m);
    else if (m.s === 'volley') this._volley(m);
    else if (m.s === 'mark') {
      const y = groundAt(m.x, m.z);
      for (let i = 0; i < 4; i++) ents.later(i * 1.2, () => fx.ring(m.x, m.z, { rad: 2.6, color: '#ff9a3a', core: '#ffe0a0', life: 0.9, from: 0.6 }));
      fx.glints(m.x, y + 1.4, m.z, { color: '#ffb84a', n: 14, rad: 0.9, life: 1.2, rise: 1.6 });
    } else if (m.s === 'boss' && !this.night) {
      const def = MONSTERS[m.m]; sfx.play('alarm'); cam.addShake(0.35);
      ents.later(0.25, () => { const e = ents.get(m.id); if (!e) return; fx.ring(e.x, e.z, { rad: 9, color: '#ff8a5a', life: 0.8 }); fx.dust(e.x, e.y, e.z, { n: 14, size: 1.1, speed: 6, ring: 2 }); e.model.play?.('roar', 1.4); });
      hud.bossCut(def);
    } else if (m.s === 'won') { sfx.play('fanfare'); for (let i = 0; i < 4; i++) ents.later(i * 0.2, () => fx.ring(me.x, me.z, { rad: 5 + i * 4, color: '#ffd76a', life: 0.8 })); fx.glints(me.x, me.y + 1, me.z, { color: '#ffe9a0', n: 24, rad: 2, life: 1.3, rise: 2.4 }); }
  }

  // 밀물: dur 초 동안 차올라 가득 차는 순간 덮친다
  _tide(m) {
    this._tideEnd();
    const w = waterDisc(), y = groundAt(m.x, m.z); w.position.set(m.x, y - 0.4, m.z); w.scale.set(m.rad, 1, m.rad); w.material.uniforms.r.value = m.rad;
    this.game.world.scene.add(w);
    this.tide = { w, y, t: 0, dur: m.dur, m, hit: false };
    this.game.sfx.play('tide');
    this.game.fx.ring(m.x, m.z, { rad: m.rad, color: '#5ae0ff', life: 0.9 });
  }
  _tideEnd() { if (!this.tide) return; const w = this.tide.w; this.game.world.scene.remove(w); w.geometry.dispose(); w.material.dispose(); this.tide = null; }

  // 돌풍: 방 전체가 위험하고 바위 뒤만 안전하다. 부는 쪽으로 눈발이 먼저 흐른다
  _gust(m) {
    const { fx, ents, sfx, cam } = this.game, X = Math.sin(m.a), Z = Math.cos(m.a), y = groundAt(m.x, m.z), me = ents.me;
    fx.telegraph({ shape: 'circle', rad: m.rad }, m.x, m.z, 0, m.dur, '#ff5a4a', 0.5);
    for (const [x, z, r] of m.ps) fx.telegraph({ shape: 'rect', len: 8, back: -r * 0.8, wid: 2 * (r + 0.5) }, x, z, m.a, m.dur, '#5affa0', 1);
    this.game.dangers.push({ shape: { shape: 'gale' }, x: m.x, z: m.z, r: m.a, rad: m.rad, ps: m.ps, id: 'gale', until: ents.clock + m.dur });
    if (!me || Math.hypot(me.x - m.x, me.z - m.z) > m.rad + 14) return;
    sfx.play('galeWarn');
    const blow = (n, speed, w) => { for (let i = 0; i < n; i++) { const u = (Math.random() - 0.5) * 2 * m.rad, v = -m.rad * (0.3 + Math.random() * 0.7) + Math.random() * m.rad, px = m.x + X * v + Z * u, pz = m.z + Z * v - X * u; fx.speedLines(px, y, pz, -X, -Z, { n: 3, color: '#f2f9ff', speed, rad: 1.6, life: 0.4, height: 2.6 }); if (w) fx.puffs(px, y + 0.7, pz, { color: '#e4f1ff', color2: '#ffffff', n: 2, speed: 2, size: 1.2, life: 0.55, up: 0.5, rad: 0.8, alpha: 0.5 }); } };
    for (let t = 0; t < m.dur - 0.2; t += 0.24) ents.later(t, () => blow(2 + Math.round(t * 2), 9 + t * 5, false));
    ents.later(m.dur, () => { sfx.play('gale'); cam.addShake(0.42); for (let k = 0; k < 5; k++) ents.later(k * 0.09, () => blow(8, 30, true)); for (const [x, z, r] of m.ps) fx.dust(x - X * r, y + 0.6, z - Z * r, { n: 8, size: 0.7, speed: 4, color: '#eaf4ff', color2: '#ffffff' }); });
  }
  // 돌풍을 피할 자리: 가장 가까운 바위의 바람 등진 쪽
  lee(g, x, z) {
    if (Math.hypot(x - g.x, z - g.z) > g.rad + 1) return null;
    let best = null, bd = 1e9;
    for (const [rx, rz, r] of g.ps) { const q = [rx + Math.sin(g.r) * (r + 1.7), rz + Math.cos(g.r) * (r + 1.7)], d = Math.hypot(q[0] - x, q[1] - z); if (d < bd) { bd = d; best = q; } }
    return best;
  }

  // 신기전: 불화살이 부채꼴로 쏟아진다
  _volley(m) {
    const { fx, ents, sfx, cam } = this.game, y = groundAt(m.x, m.z), T = 0.55, n = 14;
    sfx.play('volley'); cam.addShake(0.24);
    fx.smoke(m.x, y + 1.6, m.z, { color: '#b9b4ac', n: 12, size: 1.2 }); fx.flames(m.x + Math.sin(m.a), y + 1.6, m.z + Math.cos(m.a), { n: 10, rad: 0.8, size: 0.9, speed: 3 });
    for (let i = 0; i < n; i++) {
      const a = m.a + ((i + 0.5) / n - 0.5) * 1.12, R = m.range * (0.5 + Math.random() * 0.5), t = (i % 5) * 0.035, X = Math.sin(a), Z = Math.cos(a);
      ents.later(t, () => fx.projectile({ x: m.x + X, y: y + 1.9, z: m.z + Z, yaw: a, speed: R / (T - t), range: R, rad: 0.1, kind: 'arrow', color: '#ff9a3a', core: '#fff0b0', pierce: true, onStrike: () => {} }));
      ents.later(T, () => { const x = m.x + X * R, z = m.z + Z * R, gy = Math.max(groundAt(x, z), 0); if (i % 2) fx.burst(x, gy + 0.5, z, { rad: 1.5, color: '#ff9a3a', life: 0.34 }); else fx.sparks(x, gy + 0.5, z, { color: '#ffb84a', n: 10, speed: 7, life: 0.5 }); });
    }
    ents.later(T, () => { sfx.play('fire'); cam.addShake(0.3); });
  }

  // 쇳물: 바닥이 달아올랐다가 솟구친다
  _lava(x, z, rad, dur) {
    const { fx, ents, sfx, cam } = this.game, obj = fx.telegraph({ shape: 'circle', rad }, x, z, 0, dur, '#ff7a1a'), y = Math.max(groundAt(x, z), 0);
    this.game.dangers.push({ shape: { shape: 'circle', rad }, x, z, r: 0, id: 'lava', cut: 0.2, until: ents.clock + dur, obj });
    ents.later(dur * 0.55, () => fx.crack(x, z, { rad: rad * 0.85, color: '#ff8a2a', dark: '#4a1206', life: dur * 0.6 }));
    ents.later(dur, () => {
      const me = ents.me, d = me ? Math.hypot(x - me.x, z - me.z) : 99;
      fx.pillar(x, z, { color: '#ff7a1a', rad: rad * 0.5, height: 5, life: 0.55 });
      fx.flames(x, y, z, { n: 12, rad: rad * 0.55, size: 1.3, speed: 4, life: 0.6 });
      fx.sparks(x, y + 0.4, z, { color: '#ffb84a', n: 14, speed: 8, life: 0.7, gravity: 12 });
      if (d < 26 && ents.clock - (this.lavaAt || -1) > 0.25) { this.lavaAt = ents.clock; sfx.play('lava'); cam.addShake(Math.max(0.04, 0.2 - d * 0.01)); }
    });
  }

  _unhold(h) {
    this.game.ents.scene.remove(h.obj);
    if (h.obj.userData.prop) h.obj.userData.prop.dispose(); else h.obj.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  }
  // 짐을 들었다 / 내려놓았다(k 가 비었을 때)
  carry(m) {
    const { fx, sfx, ents, hud } = this.game, ent = ents.get(m.id), old = this.held.get(m.id);
    if (old) { this._unhold(old); this.held.delete(m.id); }
    if (ent?.isMe) { state.carry = m.k ? { k: m.k } : null; if (m.k && m.k !== 'ember') this.game.player.setAuto(false); hud.setCarry(m.k ? { k: m.k, dur: m.dur } : null); }
    if (!ent) return;
    if (!m.k) { if (old) { fx.smoke(ent.x, ent.y + ent.height + 0.3, ent.z, { n: 3, size: 0.4 }); if (ent.isMe && old.k === 'ember') sfx.play('snuff'); } return; }
    const c = CARRY[m.k] || CARRY.pack, g = new THREE.Group();
    if (c.glow) {
      g.add(new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 9), new THREE.MeshBasicMaterial({ color: c.core })));
      g.add(new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10), new THREE.MeshBasicMaterial({ color: c.color, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false })));
    } else if (m.k === 'pack') { const p = createProp('parcel'); p.setState(1, true); p.group.scale.setScalar(0.72); g.add(p.group); g.userData.prop = p; } else {
      const lam = (col) => new THREE.MeshLambertMaterial({ color: col });
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.44), lam(c.color)); g.add(b);
      for (const x of [-0.18, 0.18]) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.45, 0.47), lam(shade(c.color, -0.35))); s.position.x = x; g.add(s); }
    }
    ents.scene.add(g);
    this.held.set(m.id, { obj: g, k: m.k, c, tick: 0 });
    if (ent.isMe && c.glow) sfx.play('ignite');
  }

  // 걸을 수 있는가(던전의 방과 열린 길). 이미 밖에 있으면 막지 않는다
  walk(x0, z0, x1, z1) {
    const r = state.run;
    if (!r?.d) return true;
    const t = this.stage?.walk(x0, z0, x1, z1);
    if (t !== undefined) return t;
    const d = this._bare?.id === r.dun ? this._bare : (this._bare = { ...r.d, posts: [] });
    return dunWalk(d, r.open, x1, z1, 0.42) || !dunWalk(d, r.open, x0, z0, 0.3);
  }
  // 굳은 기물에서 밀어낸다. out = [x, z]
  push(x, z, rad, out) {
    out[0] = x; out[1] = z;
    for (const e of this.game.ents.props) {
      const s = e.look.solid;
      if (!s || e.model.solidOff?.() && e.mid !== 'post') continue;
      const dx = out[0] - e.x, dz = out[1] - e.z, d = Math.hypot(dx, dz), R = s + rad;
      if (d < R && d > 1e-4) { out[0] = e.x + (dx / d) * R; out[1] = e.z + (dz / d) * R; }
    }
    return out;
  }

  update(dt) {
    this.t += dt;
    const { ents, fx, sfx, cam } = this.game, me = ents.me;
    this.scene?.update(dt); this.stage?.update(dt); this.run?.update(dt);
    const T = this.tide;
    if (T) {
      T.t += dt;
      const u = T.w.material.uniforms, k = Math.min(1, T.t / T.dur); u.t.value += dt;
      if (T.t < T.dur) { T.w.position.y = T.y - 0.4 + k * k * 1.15; u.a.value = Math.min(1, T.t * 1.5) * (0.35 + 0.65 * k); }
      else {
        if (!T.hit) { T.hit = true; sfx.play('splash'); cam.addShake(0.3); for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU, r = T.m.rad * (0.3 + (i % 3) * 0.28); fx.splash(T.m.x + Math.sin(a) * r, T.m.z + Math.cos(a) * r, { size: 1.6 }); } }
        const f = (T.t - T.dur) / 1.3; T.w.position.y = T.y + 0.75 + Math.sin(Math.min(1, f * 2) * Math.PI) * 0.5 - f * 0.9; u.a.value = Math.max(0, 1 - f);
        if (f >= 1) this._tideEnd();
      }
    }
    for (const [id, h] of this.held) {
      const e = ents.get(id);
      if (!e || !e.group) { this._unhold(h); this.held.delete(id); continue; }
      h.obj.position.set(e.x, e.y + e.height + 0.35 + (h.c.glow ? Math.sin(this.t * 4) * 0.07 : 0), e.z); h.obj.rotation.y = h.c.glow ? this.t : e.r;
      if (h.c.glow && (h.tick -= dt) < 0) { h.tick = 0.07; fx.flames(e.x, e.y + e.height + 0.3, e.z, { n: 1, rad: 0.14, size: 0.4, speed: 1.2 }); }
    }
    void me;
  }
  clear() { this._raze(); for (const h of this.held.values()) this._unhold(h); this.held.clear(); state.carry = null; this.game.hud.setCarry(null); }
}

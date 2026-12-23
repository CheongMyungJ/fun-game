// 섬거북과의 싸움에서 보이는 것: 등과 땅 두 층의 높이, 오르고 떨어지는 몸, 쇠사슬, 큰 몸짓의 연출, 꽉 잡기 단추
// 판정은 모두 서버(server/game/titan.js)가 한다. 자리의 규칙은 shared/titan.js 를 함께 쓴다
import * as THREE from 'three';
import { TITAN, TF, tfOut, toWorld, toLocal, titanWalk, titanPush, titanSteer, shellAt } from '@shared/titan.js';
import { MONSTERS } from '@shared/monsters.js';
import { angleDiff, clamp } from '@shared/noise.js';
import { baseAt, setDeck, setAloft, floorAt } from './engine/terrain.js';
import { Builder, baseMaterial, outlineGeometry } from './models/util.js';
import { propOutline } from './models/propkit.js';
import { cancelMonsterAttack } from './combatfx.js';
import { buzz } from './impact.js';
import { mark } from './ui/marks.js';
import { state } from './state.js';
import { net } from './net.js';

const TAU = Math.PI * 2, { sin, cos, hypot, min, max, atan2, abs, PI } = Math;
const ease = (t) => t * t * (3 - 2 * t), lerp = (a, b, t) => a + (b - a) * t, rnd = (a, b) => a + Math.random() * (b - a);
const STRIKE = [0.8, 0.85, 1.1, 1.2, 1.2, 0.8, 1.2], LINKS = 22;
const SAND = { color: '#d2bf94', color2: '#f2e7ca' }, SEA = { color: '#e2f3f6', color2: '#ffffff' }, ILL = { color: '#2b2438', color2: '#7a68a8', alpha: 0.66 };
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1), _m = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);

// 물결: 가운데가 빈 둥근 물. crest 자리에 물마루가 솟는다
function swell() {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, a: { value: 0 }, r: { value: 44 }, r0: { value: 16 }, crest: { value: 60 }, high: { value: 0 }, edge: { value: 0 } },
    vertexShader: `uniform float t, r, crest, high; varying vec2 p; varying float h; void main(){ p = position.xz * r; float d = length(p), c = (d - crest) / 4.2;
      h = exp(-c * c) * high; float y = sin(p.x * 0.5 + t * 3.0) * 0.12 + sin(p.y * 0.62 - t * 2.4) * 0.1 + h; gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x, y, p.y, 1.0); }`,
    fragmentShader: `uniform float t, a, r, r0, edge; varying vec2 p; varying float h; void main(){ float d = length(p);
      float q = atan(p.x, p.y), n = sin(q * 9.0 + sin(d * 0.35) * 1.5) * 0.9 + sin(q * 23.0 - d * 0.5) * 0.5;      // 가운데로 밀려드는 물결의 결
      float w = sin(d * 1.15 + t * 5.0 + n * 1.6), brk = sin(q * 31.0 + d * 0.7 + t) * 0.5 + 0.5;
      float foam = smoothstep(0.72, 0.9, w) * smoothstep(0.25, 0.7, brk) * 0.7 + smoothstep(1.6, 0.3, abs(d - r0 - n * 0.35)) * 0.9 + smoothstep(0.62, 0.95, h / 3.6 + n * 0.1) + smoothstep(1.8, 0.2, abs(d - edge - n * 0.7)) * 0.9;
      vec3 c = mix(vec3(0.05, 0.42, 0.58), vec3(0.3, 0.84, 0.86), clamp(0.35 + h * 0.3, 0.0, 1.0));
      gl_FragColor = vec4(mix(c, vec3(0.94, 1.0, 1.0), min(1.0, foam)), a * smoothstep(r0 - 0.6, r0 + 0.4, d) * smoothstep(edge - 0.8, edge + 0.4, d - n * 0.7) * (0.72 + min(1.0, foam) * 0.28)); }`,
  });
  const m = new THREE.Mesh(new THREE.RingGeometry(0.34, 1, 72, 14).rotateX(-PI / 2), mat);
  m.renderOrder = 5; m.frustumCulled = false;
  return m;
}
// 물줄기: 입에서 땅까지 납작하게 벌어지는 원뿔. 거품 결이 앞으로 흐른다
function spout() {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, a: { value: 0 }, reach: { value: 0 } },
    vertexShader: `varying vec2 u; varying float n; void main(){ u = uv; vec3 q = normalMatrix * normal; n = abs(normalize(q).z); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float t, a, reach; varying vec2 u; varying float n; void main(){ float z = 1.0 - u.y; if (z > reach) discard;
      float k = floor(u.x * 64.0), h = fract(sin(k * 12.9898) * 43758.5453), c0 = abs(fract(u.x * 64.0) - 0.5) * 2.0;      // 앞으로 내달리는 물살 가닥
      float run = fract(z * (1.6 + h * 1.4) - t * (4.2 + h * 2.4) + h * 7.0), s = smoothstep(0.0, 0.25, run) * smoothstep(0.85, 0.35, run) * smoothstep(1.0, 0.35, c0);
      float foam = s * 0.95 + smoothstep(0.14, 0.0, reach - z) + smoothstep(0.3, 0.0, z) * 0.7;
      vec3 c = mix(vec3(0.18, 0.62, 0.8), vec3(0.62, 0.93, 1.0), 0.4 + 0.6 * z);
      gl_FragColor = vec4(mix(c, vec3(1.0), min(1.0, foam)), a * (0.5 + 0.45 * min(1.0, foam)) * smoothstep(1.0, 0.72, z) * (0.6 + 0.4 * n)); }`,
  });
  const g = new THREE.CylinderGeometry(1, 0.03, 1, 30, 10, true).translate(0, 0.5, 0).rotateX(PI / 2);      // 꼭지가 원점, +Z 로 벌어진다
  { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); }
  const m = new THREE.Mesh(g, mat);
  m.renderOrder = 6; m.frustumCulled = false; m.visible = false;
  return m;
}
let GEO = null;
function geos() {
  if (GEO) return GEO;
  const ring = new Builder(), wt = new Builder(), nail = new Builder();
  ring.add(new THREE.TorusGeometry(0.2, 0.062, 7, 12), '#4b5058', { scale: [0.8, 1.35, 1], color2: '#7a5a44' });
  // 추: 네모난 무쇠 덩이에 고리
  wt.cyl(0.62, 0.86, 1.15, 8, '#3f444d', { pos: [0, 0.55, 0], color2: '#5d646f' }); wt.cyl(0.9, 0.94, 0.2, 8, '#2f333b', { pos: [0, 0.1, 0] }); wt.cyl(0.5, 0.62, 0.16, 8, '#6a4c3a', { pos: [0, 1.18, 0] });
  wt.add(new THREE.TorusGeometry(0.24, 0.08, 7, 12), '#565c66', { pos: [0, 1.46, 0] });
  // 뽑혀 날아가는 쇠못
  nail.cyl(0.5, 0.42, 0.34, 6, '#2a2832', { pos: [0, 1.6, 0], color2: '#4b4660' }); nail.cyl(0.26, 0.3, 0.9, 6, '#23212b', { pos: [0, 1.0, 0] }); nail.cone(0.3, 2.6, 6, '#1c1a24', { pos: [0, -0.7, 0], rot: [PI, 0, 0], color2: '#3a3354' });
  return (GEO = { ring: ring.build(), weight: wt.build(), nail: nail.build() });
}

export class TitanFight {
  constructor(game) {
    this.game = game; this.ent = null; this.t = 0; this.leaps = new Map(); this.cine = null; this.quake = null; this.jet = null; this.wave = null; this.nail = null; this.stepT = 0; this.rumble = 0;
    this.T = null;
    const G = geos(), g = (this.group = new THREE.Group()), line = propOutline({ thick: 0.022 });
    this.ring = new THREE.InstancedMesh(G.ring, baseMaterial(), LINKS * 2); this.ringL = new THREE.InstancedMesh(outlineGeometry(G.ring), propOutline({ thick: 0.016 }), LINKS * 2);
    for (const o of [this.ring, this.ringL]) { o.frustumCulled = false; g.add(o); } this.ring.castShadow = true; this.ringL.userData.outline = true;
    this.weights = [0, 1].map(() => { const o = new THREE.Group(), m = new THREE.Mesh(G.weight, baseMaterial()), l = new THREE.Mesh(outlineGeometry(G.weight), line); m.castShadow = true; l.userData.outline = true; o.add(m, l); g.add(o); return o; });
    this.spout = spout(); this.sea = swell(); this.sea.visible = false; g.add(this.spout, this.sea);
    game.world.scene.add(g);
    // 꽉 잡기: 누르면 붙잡고, 움직이거나 다른 것을 하면 놓는다
    const b = (this.btn = document.createElement('button'));
    b.className = 'act grip hidden'; b.setAttribute('aria-label', '꽉 잡기'); b.innerHTML = `<i class="gr-ring"></i><span>${mark('fist')}</span><em>꽉 잡기</em>`;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.grip(!this.gripping); });
    document.querySelector('.hud-actions')?.append(b);
    this.over = document.createElement('div'); this.over.className = 'tt-over hidden'; this.over.innerHTML = '<i></i><i></i><div class="tt-card"><b></b><span></span></div><button class="tt-skip">건너뛰기</button>';
    this.over.querySelector('.tt-skip').addEventListener('pointerdown', (e) => { e.stopPropagation(); this._cineEnd(); });
    document.body.append(this.over);
    setDeck((x, z) => this.deckAt(x, z));
    for (const e of game.ents.map.values()) this.bind(e);
  }
  dispose() {
    this._cineEnd(); setAloft(false); setDeck(null); this.game.cam.arena = null; this.gripping = false; this.game.player.gripping = false;
    for (const L of this.leaps.values()) { L.e.leap = null; L.e.leapY = undefined; }
    for (const e of this.game.ents.map.values()) e.deck = false;
    this.btn.remove(); this.over.remove(); this.group.removeFromParent(); this.ring.dispose(); this.ringL.dispose();
    for (const o of [this.spout, this.sea]) { o.geometry.dispose(); o.material.dispose(); }
  }

  // ---------------------------------------------------------- 자리
  bind(ent) {
    if (ent.mid === 'geobuk') {
      this.ent = ent; this._see();
      ent.model.onStep = (i) => this._footfall(i);
      if (!this.woke && ent.form & TF.sleep) this.game.cam.arena = { far: 2.4, lift: 0.4, wide: 2, solid: () => false };
    } else if (ent.mid === 'geobuk_leg') {
      this._see(); if (!this.T) return;
      const [lx, lz] = toLocal(this.T, ent.x, ent.z); let bd = 1e9;
      TITAN.legs.forEach((l, i) => { const d = hypot(l[0] - lx, l[1] - lz); if (d < bd) { bd = d; ent.leg = i; } });
      ent.model.onHit = (k) => this.ent?.model.impact?.(k, 0, 0, ent.leg);
    } else if (ent.mid === 'geobuk_nail') ent.model.onHit = (k) => { const m = this.ent?.model; if (m) m.jolt = min(1, (m.jolt || 0) + k * 0.7); };
  }
  _see() { const e = this.ent; if (!e) return; const T = (this.T ||= {}); T.x = e.x; T.z = e.z; T.r = e.r; T.low = !!((e.form || 0) & (TF.low | TF.sleep)); }
  get model() { const m = this.ent?.model; return m?.deckY ? m : null; }
  deckAt(x, z) {
    const T = this.T; if (!T) return null;
    const [lx, lz] = toLocal(T, x, z);
    if (hypot(lx / TITAN.a, lz / TITAN.b) >= 1) return null;
    return this.model ? this.model.deckY(lx, lz) : baseAt(T.x, T.z) + (T.low ? TITAN.low : TITAN.stand) + shellAt(lx, lz);
  }
  // 카메라가 파고들면 안 되는 거북의 몸속
  solid(x, y, z) {
    const T = this.T, m = this.model; if (!T || !m) return false;
    const [lx, lz] = toLocal(T, x, z), u = hypot(lx / TITAN.a, lz / TITAN.b);
    if (u >= 1) return false;
    const top = m.deckY(lx, lz);
    for (let i = tfOut(this.ent.form || 0); i < 3; i++) { const n = TITAN.nails[i]; if (y < top + 4.8 && hypot(lx - n[0], lz - n[1]) < 1.6) return true; }
    if (y > top + 0.5) return false;
    return m.low > 0.6 || y > top - shellAt(lx, lz) - 2.2 * (1 - u * u) - 0.3;
  }
  // 걸음: undefined 면 던전의 규칙을 따른다
  walk(x0, z0, x1, z1) {
    const T = this.T, up = !!this.game.ents.me?.deck; if (!T) return undefined;
    if (titanWalk(T, up, x1, z1) || !titanWalk(T, up, x0, z0)) return up ? true : undefined;
    return false;
  }
  push(out) { if (this.T) { const q = titanPush(this.T, !!this.game.ents.me?.deck, out[0], out[1], 0.3); out[0] = q[0]; out[1] = q[1]; } }
  // 층이 바뀌었다
  layer(ent, up) {
    if (!ent || !!ent.deck === up) return;
    ent.deck = up;
    if (!ent.isMe) return;
    const { player, fx } = this.game;
    setAloft(up); player.target = player.autoTarget = null; player.autoAnchor = null; player._itKey = null;
    for (const d of this.game.dangers) if (d.obj) d.obj.dead = true;
    if (this.ent?.atkFx) { this.ent.atkFx.dead = true; this.ent.atkFx = null; }
    this.game.dangers.length = 0; if (this.gripping) this.grip(false); if (this.woke) this._arena();
    this.btn.classList.toggle('hidden', !up); void fx;
  }
  // 서버가 자리를 바로잡았다(되살아남 따위)
  placed(ent, up) { const L = this.leaps.get(ent.id); if (L) { this.leaps.delete(ent.id); ent.leap = null; ent.leapY = undefined; } this.layer(ent, up); }

  // ---------------------------------------------------------- 서버의 소식
  on(m) {
    const { fx, sfx, cam, ents, hud } = this.game, me = ents.me, ent = this.ent, mdl = this.model, T = this.T;
    if (m.k === 'leap') { this._leap(m); return; }
    if (!ent || !T) return;
    const y = baseAt(T.x, T.z);
    if (m.k === 'wake') { this.woke = true; state.run.boss = 'geobuk'; this._wake(m.dur); }
    else if (m.k === 'sync') { this.woke = true; state.run.boss = 'geobuk'; this._arena(); if (m.st === 'ride' || m.st === 'down') this.hanging = true; }
    else if (m.k === 'leg') {
      cancelMonsterAttack(this.game, ent); mdl?.play('hurt', 1.1);
      const [x, z] = toWorld(T, ...TITAN.legs[m.i]);
      sfx.play('crash'); sfx.play('titanCry'); cam.addShake(0.5); cam.punch(4); this.game.slow(0.35, 0.35); buzz(60, true);
      this._dust(x, z, 5, 16); fx.shards(x, y + 2.4, z, { color: '#6f8f6a', color2: '#c9c08e', n: 18, speed: 9, size: 0.4, gravity: 16, life: 0.9 }); fx.ringBB(x, y + 2.4, z, { color: '#fff3c8', size: 9, life: 0.3 });
    } else if (m.k === 'fall') {
      cancelMonsterAttack(this.game, ent); mdl?.play('fall', m.dur); sfx.play('titanCry'); cam.addShake(0.3); this.rumble = m.dur;
    } else if (m.k === 'down') {
      mdl?.stop(); this.hanging = true; ents.later(0.24, () => { this._slam(17); this.game.slow(0.3, 0.4); });
    } else if (m.k === 'rise') { mdl?.stop(); sfx.play('quake'); this.rumble = m.dur; this._shed(m.dur); if (me?.deck) cam.addShake(0.3); }
    else if (m.k === 'loose') { sfx.play('ok'); sfx.play('crash'); cam.addShake(0.24); if (mdl) mdl.loose = true; const [x, z] = toWorld(T, ...TITAN.nails[m.i]), py = this.deckAt(x, z) ?? y; fx.ringBB(x, py + 1.6, z, { color: '#ffd76a', size: 6, life: 0.35 }); fx.puffs(x, py + 1, z, { ...ILL, n: 7, speed: 2.4, size: 1.7, life: 1.1, up: 1.2 }); void me; }
    else if (m.k === 'pull') this._pull(m);
    else if (m.k === 'shake' || m.k === 'buck') {
      const warn = m.k === 'shake' ? m.in : 0.25; this.quake = { t: 0, warn, end: warn + m.dur, buck: m.k === 'buck' };
      mdl?.play('shake', this.quake.end + 0.2); sfx.play('quake'); if (m.k === 'buck') sfx.play('titanCry');
      if (me?.deck && m.k === 'shake') { hud.center('꽉 잡으세요!', '거북이 등을 흔들어 털어내려 합니다', 'red'); buzz([40, 60, 40], true); }
    } else if (m.k === 'calm') this._calm();
    else if (m.k === 'free') this._free(m.dur);
  }
  _calm() { this.quake = null; const m = this.model; if (m) { m.quakeK = 0; if (m.action?.name === 'shake') m.stop(); } if (this.gripping && !this.game.input.held) this.grip(false); }
  _arena() { const up = !!this.game.ents.me?.deck; this.game.cam.arena = { far: up ? 2.6 : 5.2, lift: up ? 0.5 : 1.1, wide: up ? 3 : 5, solid: (x, y, z) => this.solid(x, y, z) }; }

  // ---------------------------------------------------------- 오르고 떨어지기
  _leap(m) {
    const e = this.game.ents.get(m.id); if (!e || !e.group) return;
    const { sfx, fx } = this.game, was = !!e.deck, T = this.T, y0 = this.game.ents.floorOf(e);
    const L = { e, t: 0, dur: max(0.05, m.dur), x0: e.x, z0: e.z, y0, x1: m.x, z1: m.z, r: m.r, r0: e.r, up: !!m.up, w: m.w, side: T && toLocal(T, m.x, m.z)[0] < 0 ? -1 : 1 };
    this.leaps.set(e.id, L); e.leap = true; e.leapY = y0; e.tx = m.x; e.tz = m.z; e.fvx = e.fvz = e.hy = e.hvy = 0;
    if (e.isMe) { this.gripping && this.grip(false); this.game.player.cancelChannel(); this.game.player.attackHeld = false; }
    if (!L.up) this.layer(e, false);
    e.model.stop?.();
    if (m.w === 'up') { L.tall = !T.low; e.model.play?.('climb', L.dur); if (e.isMe) sfx.play('chainUp'); }
    else if (m.w === 'off') { e.model.play?.('tumble', L.dur); if (e.isMe) { sfx.play('dodge'); this.game.cam.addShake(0.4); buzz(70, true); } }
    else if (m.w === 'slide') { e.model.play?.('slide', L.dur); if (e.isMe) sfx.play('dash'); }
    else { e.model.play?.('hop', L.dur); fx.dust(e.x, y0, e.z, { n: 5, size: 0.6, speed: 2 }); }
    void was;
  }
  // 오르는 길: 추까지 달려가 → 쇠사슬을 타고 → 테두리에 손을 짚고 넘어선다
  _climbAt(L, u) {
    const T = this.T, s = L.side, [wx, wz] = toWorld(T, TITAN.chains[0][0] * s, TITAN.chains[0][1]), [hx, hz] = toWorld(T, TITAN.hook[0] * s, TITAN.hook[1]);
    const gy = baseAt(wx, wz), hy = this.deckAt(hx, hz) ?? gy + 5, a = L.tall ? 0.16 : 0.3, b = L.tall ? 0.78 : 0.62;
    if (u < a) { const k = u / a; return [lerp(L.x0, wx, k), lerp(L.y0, gy + 1, k * k), lerp(L.z0, wz, k)]; }
    if (u < b) { const k = (u - a) / (b - a), y = lerp(gy + 1, hy - 0.5, ease(k)); return [lerp(wx, hx, ease(k)), y, lerp(wz, hz, ease(k))]; }
    const k = (u - b) / (1 - b), y1 = floorAt(L.x1, L.z1, true);
    return [lerp(hx, L.x1, ease(k)), lerp(hy - 0.5, y1, ease(min(1, k * 1.6))) + sin(k * PI) * 0.7, lerp(hz, L.z1, ease(k))];
  }
  _fly(dt) {
    const { ents, fx, sfx, cam, player } = this.game;
    for (const [id, L] of this.leaps) {
      const e = L.e; if (ents.get(id) !== e) { this.leaps.delete(id); continue; }
      L.t += dt; const u = min(1, L.t / L.dur); let p;
      if (L.w === 'up' && this.T) p = this._climbAt(L, u);
      else {
        const y1 = floorAt(L.x1, L.z1, L.up), x = lerp(L.x0, L.x1, L.w === 'slide' ? u * u * 0.6 + u * 0.4 : u), z = lerp(L.z0, L.z1, L.w === 'slide' ? u * u * 0.6 + u * 0.4 : u);
        let y = lerp(L.y0, y1, u);
        if (L.w === 'off') y = L.y0 + (y1 - L.y0) * u * u + sin(u * PI) * 3.4; else if (L.w === 'push') y += sin(u * PI) * 0.9; else { const d = this.deckAt(x, z); y = d !== null && y1 < d ? max(d, y) : L.y0 + (y1 - L.y0) * u * u; if (L.edge === undefined && d === null) L.edge = u; if (L.edge !== undefined) { const k = (u - L.edge) / max(0.01, 1 - L.edge); y = lerp(L.yE ?? L.y0, y1, k * k); } else L.yE = y; }
        p = [x, y, z];
        if (L.w === 'slide' && L.edge === undefined && Math.random() < dt * 30) fx.dust(x, y, z, { n: 1, size: 0.6, speed: 1.4 });
      }
      e.x = e.tx = p[0]; e.leapY = p[1]; e.z = e.tz = p[2];
      e.r = e.tr = e.r + angleDiff(L.w === 'up' ? L.r : L.w === 'slide' ? L.r : L.r0, e.r) * min(1, dt * 14);
      if (L.w === 'up' && e.isMe && L.tall && (L.tick = (L.tick || 0) + dt) > 0.24 && u < 0.78) { L.tick = 0; sfx.play('chain1'); }
      if (u < 1) continue;
      this.leaps.delete(id); e.leap = null; e.leapY = undefined; e.x = e.tx = L.x1; e.z = e.tz = L.z1; e.r = e.tr = L.r;
      this.layer(e, L.up); e.model.stop?.(); e.stepX = e.x; e.stepZ = e.z;
      const y = ents.floorOf(e), hard = L.w === 'off';
      fx.dust(e.x, y, e.z, { n: hard ? 14 : 7, size: hard ? 0.9 : 0.6, speed: hard ? 4 : 2.4, ring: 0.5 });
      if (hard) fx.ring(e.x, e.z, { rad: 3, color: '#ffe6b0', life: 0.35 });
      if (!e.isMe) continue;
      Object.assign(state.me, { x: e.x, z: e.z, r: e.r }); player.lastSent = { x: e.x, z: e.z, r: e.r, m: 0 };
      sfx.play(hard ? 'thud' : 'land'); cam.addShake(hard ? 0.4 : 0.12); if (hard) buzz(60, true);
      if (L.up) { cam.targetYaw = null; this.game.coachTip?.('grip'); }
    }
  }

  // ---------------------------------------------------------- 꽉 잡기
  grip(on) {
    const { ents, player, sfx } = this.game, me = ents.me;
    on = !!on && !!me && !!me.deck && !me.leap && !state.me.dead && !player.stunned();
    if (on === !!this.gripping) return;
    if (on) { player.cancelChannel(); player.action = player.dodge = player.buffer = null; player.vx = player.vz = 0; player.attackHeld = false; }
    this.gripping = player.gripping = on; this.btn.classList.toggle('on', on);
    this.hold(me, on); net.send({ t: 'grip', on: on ? 1 : 0 });
    if (on) { sfx.play('clench'); buzz(18, true); }
  }
  hold(ent, on) { if (!ent) return; ent.holding = on; if (on) ent.model.play?.('grip', 1, { loop: true }); else if (ent.model.action?.name === 'grip') ent.model.stop(); }

  // 자동사냥: 털어낼 때 붙잡고, 헐거워진 못을 뽑고, 땅에서는 쇠사슬을 찾아 오른다. 할 일을 정했으면 true
  auto(p, out) {
    const { ents } = this.game, me = ents.me, T = this.T; if (!T || !me) return false;
    if (me.leap || this.cine) return true;
    p.autoAnchor = { x: T.x, z: T.z };      // 거북을 가운데 두고 싸운다
    const go = (x, z) => { const dx = x - me.x, dz = z - me.z, d = hypot(dx, dz) || 1; out.move = [dx / d, dz / d]; return true; };
    const find = (type) => { let best = null, bd = 1e9; for (const e of ents.props) if (e.mid === type && e.usable && !e.deck === !me.deck) { const d = hypot(e.x - me.x, e.z - me.z); if (d < bd) { bd = d; best = e; } } return best; };
    const use = (e) => { if (p.interactTarget?.ent === e && !p.busy()) { if (this.t - (this.askT || 0) > 0.5) { this.askT = this.t; p.interact(); } return true; } const [x, z] = titanSteer(T, !!me.deck, me.x, me.z, e.x, e.z); return go(x, z); };
    if (me.deck) {
      const q = this.quake;
      if (q && !q.buck && q.t > q.warn - 0.5) { if (!this.gripping) this.grip(true); return true; }
      if (this.gripping) this.grip(false);
      if (p.dodgeDanger()) return true;
      const n = find('nail');
      return n && !(q && q.warn - q.t < 1.4) ? use(n) : false;
    }
    const c = find('chain');
    if (c) return p.dodgeDanger() || use(c);
    return !this.woke && p.dodgeDanger() ? true : !this.woke && go(T.x, T.z);
  }

  // ---------------------------------------------------------- 거북의 공격
  attack(ent, m) {
    const { fx, ents, sfx, cam, dangers } = this.game, a = MONSTERS.geobuk.attacks[m.a], me = ents.me, T = this.T, mdl = this.model, wind = a.windup;
    if (!T || !me) return;
    ent.windupUntil = ents.clock + wind; const seq = (ent.atkSeq = (ent.atkSeq || 0) + 1); ent.atkFx = null;
    mdl?.play('windup', wind, { attack: m.a });
    if (mdl) mdl.aim = m.a === 1 || m.a === 3 ? clamp(angleDiff(m.r, T.r) / 1.1, -0.8, 0.8) : null;
    let tg = { shape: a, x: m.x, z: m.z, r: m.r };
    if (m.a === 0) {
      tg = { shape: a, x: m.tx, z: m.tz, r: 0 };
      const [lx, lz] = toLocal(T, m.tx, m.tz); let k = 0, bd = 1e9;
      TITAN.legs.forEach((l, i) => { if (ent.form & (1 << i)) return; const d = hypot(l[0] - lx, l[1] - lz); if (d < bd) { bd = d; k = i; } });
      mdl?.stomp(k, lx * 0.1, lz * 0.1, wind); this.stompLeg = k;
    } else if (m.a === 5) tg = null;
    if (m.a === 4) tg.r = 0;
    if (tg && !me.deck) { ent.atkFx = fx.telegraph(a, tg.x, tg.z, tg.r, wind); dangers.push({ ...tg, id: ent.id, until: ents.clock + wind, obj: ent.atkFx }); }
    if (m.a === 3) { sfx.play('charge'); const p = mdl?.at('jaw', 0, 0, 1.6, _v); if (p) fx.charge(p.x, p.y, p.z, wind, { color: '#a8ecff', rad: 5, rate: 40 }); }
    if (m.a === 6) { sfx.play('tide'); this.wave = { t: 0, wind, hit: false }; this.sea.visible = true; this.sea.position.set(T.x, baseAt(T.x, T.z) - 0.3, T.z); hudLine(this.game, '너울이 밀려옵니다! 거북의 몸 밑으로 들어가세요!'); }
    if (m.a === 5) { sfx.play('quake'); if (me.deck) cam.addShake(0.2); }
    if (m.a === 4) sfx.play('titanCry');
    ents.schedule(ent, wind, () => { if (ent.atkSeq !== seq) { this.sea.visible = false; this.wave = null; return; } mdl?.play('strike', STRIKE[m.a], { attack: m.a }); this._blow(m.a, m, tg); });
  }
  // 그 자리의 흔들림. 등에 있으면 발밑에서 울린다
  _shake(x, z, k) { const { cam, ents } = this.game, me = ents.me; if (me) cam.addShake(me.deck ? k * 0.45 : k * max(0.12, 1 - hypot(x - me.x, z - me.z) / 46)); }
  _dust(x, z, rad, n, o = SAND) { const y = max(baseAt(x, z), 0), { fx } = this.game; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + rnd(-0.1, 0.1); fx.puffs(x + sin(a) * rad * 0.6, y + 0.3, z + cos(a) * rad * 0.6, { ...o, n: 1, speed: rad * 0.7, size: rnd(0.9, 1.7), life: rnd(0.6, 1.1), up: 0.8, rad: 0.4, alpha: 0.9 }); } }
  _blow(k, m, tg) {
    const { fx, ents, sfx, cam } = this.game, a = MONSTERS.geobuk.attacks[k], T = this.T, me = ents.me, y = baseAt(T.x, T.z), low = !me?.deck, fX = sin(m.r), fZ = cos(m.r);
    if (k === 0) {
      const x = tg.x, z = tg.z; sfx.play('titanStep'); this._shake(x, z, 0.62); this._dust(x, z, a.rad, 12);
      fx.shards(x, y + 0.3, z, { color: '#8f7d5a', color2: '#e0d0a4', n: 16, speed: 9, size: 0.34, gravity: 18, life: 0.9 });
      if (low) { fx.ring(x, z, { rad: a.rad, color: '#ff9a5a', life: 0.42 }); fx.crack(x, z, { rad: a.rad * 0.95, color: '#ffb060', dark: '#6a553a', life: 2.2 }); }
    } else if (k === 1) {
      const tipx = m.x + fX * (a.len - 3), tipz = m.z + fZ * (a.len - 3); sfx.play('crash'); this._shake(tipx, tipz, 0.6); this._dust(tipx, tipz, 5, 12);
      for (let d = 13; d < a.len; d += 4) fx.puffs(m.x + fX * d, y + 0.5, m.z + fZ * d, { ...SAND, n: 3, speed: 3, size: 1.2, life: 0.7, up: 1.1, rad: 2 });
      fx.shards(tipx, y + 0.4, tipz, { color: '#8f7d5a', color2: '#e0d0a4', n: 16, speed: 10, size: 0.36, gravity: 18, life: 0.9 }); if (low) fx.crack(tipx, tipz, { rad: 4.6, color: '#ffb060', dark: '#6a553a', life: 2 });
    } else if (k === 2) {
      sfx.play('swingBig'); sfx.play('gale'); this._shake(T.x - sin(T.r) * 18, T.z - cos(T.r) * 18, 0.4);
      for (let i = 0; i <= 14; i++) ents.later(0.1 + i * 0.016, () => { const q = m.r + (i / 14 - 0.5) * (a.angle * PI) / 180, d = rnd(17, 26), x = m.x + sin(q) * d, z = m.z + cos(q) * d; fx.puffs(x, y + 0.4, z, { ...SAND, n: 2, speed: 4, size: 1.3, life: 0.7, up: 0.9, rad: 1.6 }); fx.speedLines(x, y, z, cos(q), -sin(q), { n: 2, color: '#fff6dc', speed: 20, rad: 1.6, life: 0.24, height: 2.4 }); });
      if (low) fx.slash(m.x, y + 0.7, m.z, m.r, { range: 26, angle: a.angle, color: '#ffe0b0', core: '#ffffff', life: 0.34, width: 0.24, height: 0.6 });
    } else if (k === 3) { sfx.play('gale'); sfx.play('splash'); this._shake(m.x + fX * 18, m.z + fZ * 18, 0.45); this.jet = { t: 0, r: m.r, m, a }; this.spout.visible = true; }
    else if (k === 4) this._slam(15.5);
    else if (k === 5) { sfx.play('crash'); this._shake(T.x, T.z, 0.35); const p = this.model?.at('body', 0.6, 10, -6.4, _w); if (p) { fx.shards(p.x, p.y, p.z, { color: '#8a8e84', color2: '#d0d4c6', n: 26, speed: 15, size: 0.55, gravity: 14, life: 1.4, up: 1.6 }); fx.puffs(p.x, p.y, p.z, { ...SAND, n: 12, speed: 5, size: 1.8, life: 1, up: 1.4, rad: 2 }); } }
    else if (k === 6) { sfx.play('splash'); sfx.play('boom'); if (this.wave) this.wave.hit = true; cam.addShake(low ? 0.5 : 0.2); for (let i = 0; i < 26; i++) { const q = (i / 26) * TAU, d = rnd(a.inner + 1.5, 34), x = T.x + sin(q) * d, z = T.z + cos(q) * d; fx.puffs(x, y + 0.8, z, { ...SEA, n: 3, speed: 5, size: 1.5, life: 0.8, up: 1.8, rad: 1.4, alpha: 0.85 }); } }
  }
  // 온몸이 땅을 친다
  _slam(rad) {
    const { fx, sfx, ents } = this.game, T = this.T; if (!T) return;
    const y = baseAt(T.x, T.z), low = !ents.me?.deck; sfx.play('titanStep'); sfx.play('crash'); this._shake(T.x, T.z, 1); buzz(80, true);
    for (let i = 0; i < 30; i++) { const a = (i / 30) * TAU, x = T.x + sin(a) * rad * 0.92, z = T.z + cos(a) * rad * 0.92; fx.puffs(x, y + 0.4, z, { ...SAND, n: 2, speed: 5, size: rnd(1.4, 2.4), life: rnd(0.8, 1.3), up: 1, rad: 1 }); if (i % 3 === 0) fx.shards(x, y + 0.4, z, { color: '#8f7d5a', color2: '#e0d0a4', n: 6, speed: 9, size: 0.36, gravity: 18, life: 0.9 }); }
    if (low) for (let i = 0; i < 3; i++) ents.later(i * 0.1, () => fx.ring(T.x, T.z, { rad: rad + i * 5, color: '#ffe0b0', life: 0.6 }));
  }
  _footfall(i) {
    if (!this.T || this.cine && this.cine.i === 0) return; const [x, z] = toWorld(this.T, ...TITAN.legs[i]), me = this.game.ents.me, d = me ? hypot(x - me.x, z - me.z) : 99;
    this._dust(x, z, 2.6, 5); this._shake(x, z, 0.16); if (d < 40 && this.t - this.stepT > 0.12) { this.stepT = this.t; this.game.sfx.play('titanStep'); }
  }
  // 몸을 일으킬 때 흘러내리는 모래와 물
  _shed(dur) {
    const { ents, fx } = this.game;
    for (let t = 0; t < dur; t += 0.09) ents.later(t, () => { const T = this.T, m = this.model; if (!T || !m) return; const a = rnd(0, TAU), lx = sin(a) * TITAN.a * 0.98, lz = cos(a) * TITAN.b * 0.98, [x, z] = toWorld(T, lx, lz), y = m.deckY(lx, lz) - 0.6;
      fx.shards(x, y, z, { color: Math.random() < 0.5 ? '#cbb78c' : '#a8dce8', color2: '#ffffff', n: 3, speed: 1.6, size: 0.3, gravity: 12, life: 1 }); fx.puffs(x, baseAt(x, z) + 0.3, z, { ...SAND, n: 1, speed: 2, size: 1.6, life: 0.9, up: 0.7, rad: 1 }); });
  }

  // ---------------------------------------------------------- 쇠못이 뽑힌다
  _pull(m) {
    const { fx, sfx, cam, ents, hud } = this.game, mdl = this.model, T = this.T, me = ents.me, [x, z] = toWorld(T, ...TITAN.nails[m.i]), y = this.deckAt(x, z) ?? 6;
    this.quake = null; if (this.gripping) this.grip(false); if (mdl) { mdl.loose = false; mdl.quakeK = 0; }
    sfx.play('nailOut'); sfx.play('titanCry'); cam.addShake(0.6); cam.punch(6); this.game.slow(0.5, 0.25, true); buzz([60, 40, 90], true);
    fx.flash(x, y + 1.6, z, { color: '#fff3c8', size: 7, life: 0.24 }); fx.ringBB(x, y + 1.6, z, { color: '#c9b0ff', size: 12, life: 0.4 });
    for (let i = 0; i < 5; i++) ents.later(i * 0.12, () => fx.puffs(x, y + 1 + i * 0.7, z, { ...ILL, n: 4, speed: 2 + i * 0.7, size: 2.3, life: 1.3, up: 2.4, rad: 0.8 }));
    fx.shards(x, y + 1, z, { color: '#2a2832', color2: '#8a7ac8', n: 18, speed: 10, size: 0.34, gravity: 15, life: 1 });
    // 못은 하늘 높이 날아가 모래톱에 떨어져 부서진다
    const q = toWorld(T, TITAN.nails[m.i][0] < 0 ? -23 : 23, TITAN.nails[m.i][1] + 6), g = new THREE.Mesh(geos().nail, baseMaterial()); g.castShadow = true; this.group.add(g);
    if (this.nail) this.nail.g.removeFromParent(); this.nail = { g, t: 0, x0: x, y0: y + 1.2, z0: z, x1: q[0], z1: q[1] };
    mdl?.play('roar', 1.7); ents.later(1.7, () => { if (this.model === mdl) mdl?.play('shake', 1.4); this.rumble = 1.2; });
    const left = 3 - tfOut(this.ent.form || 0) - (tfOut(this.ent.form || 0) > m.i ? 0 : 1), who = ents.get(m.id);
    hud.center(left > 0 ? '쇠못을 뽑았습니다!' : '마지막 쇠못을 뽑았습니다!', left > 0 ? `남은 쇠못 ${left}개` : who?.isMe || !who ? '거북이 풀려납니다' : `${who.name}이 마지막 못을 뽑았습니다`, 'gold');
    void me;
  }

  // ---------------------------------------------------------- 장면: 깨어남과 풀려남
  _play(shots, done) {
    this._cineEnd(); const c = (this.cine = { shots, i: -1, t: 0, done });
    document.body.classList.add('pro-cine'); this.over.classList.remove('hidden'); this.game.input.reset(); this.game.player.halt(true); c.yaw = this.game.cam.yaw; c.pitch = this.game.cam.pitch; this._shot();
  }
  _shot() {
    const c = this.cine, S = c.shots[++c.i], cam = this.game.cam; c.t = 0;
    if (!S) { this._cineEnd(); return; }
    S.on?.(); const F = S.cam(0); Object.assign(cam, { yaw: F.yaw, pitch: F.pitch, dist: F.dist, tx: F.x, ty: F.y, tz: F.z }); cam.camera.fov = F.fov; cam.camera.updateProjectionMatrix(); cam._fovOn = true; cam.free = F;
  }
  _card(a, b = '') { const el = this.over.querySelector('.tt-card'); el.classList.toggle('on', !!a); if (a) { el.children[0].textContent = a; el.children[1].textContent = b; } }
  _cineEnd() {
    const c = this.cine; if (!c) return; this.cine = null; const cam = this.game.cam;
    cam.free = null; cam.initialized = false; cam.yaw = c.yaw; cam.pitch = c.pitch; cam.dist = cam.targetDist; this._card(''); this.over.classList.add('hidden'); document.body.classList.remove('pro-cine'); c.done?.();
  }
  _wake(dur) {
    const { ents, sfx, cam, fx, hud } = this.game, me = ents.me, T = this.T, y = baseAt(T.x, T.z); if (!me) return;
    const back = atan2(T.x - me.x, T.z - me.z), H = (o = 0) => { const [hx, hz] = toWorld(T, 0, 21 + o); return [hx, hz]; };
    const birds = () => { for (let i = 0; i < 14; i++) { const [x, z] = toWorld(T, rnd(-8, 8), rnd(-10, 8)); fx.shards(x, y + rnd(5, 11), z, { color: '#ffffff', color2: '#dfe8f0', n: 2, speed: 9, size: 0.36, gravity: -3, life: 1.8, up: 1.6 }); } };
    sfx.play('quake'); this.rumble = 4.2; this._shed(4);
    ents.later(0.5, birds); ents.later(1.5, () => { sfx.play('titanStep'); sfx.play('gate'); }); ents.later(2.4, () => sfx.play('quake')); ents.later(4.4, () => { this.model?.play('roar', 2.1); sfx.play('titanCry'); sfx.play('roar'); this.rumble = 1.4; cam.addShake(0.6); });
    const cut = (yaw, pitch, dist, x, yy, z, fov = 50) => ({ yaw, pitch, dist, x, y: yy, z, fov });
    this._play([
      // 등 뒤에서 섬을 바라본다. 섬이 떨기 시작한다
      { sec: 2.1, cam: (t) => cut(back + 0.12 + t * 0.03, 0.09, 27 - t * 1.6, lerp(me.x, T.x, 0.42), y + 3.4, lerp(me.z, T.z, 0.42), 52) },
      // 발치에서 올려다본다: 등딱지가 솟고 물이 쏟아진다
      { sec: 2.3, cam: (t) => { const [x, z] = toWorld(T, 3, 7); return cut(T.r + PI - 0.75 + t * 0.09, -0.14, 26, x, y + 4.6 + t * 1.3, z, 56); } },
      // 얼굴: 포효
      { sec: max(1.5, dur - 4.6), on: () => this._card('섬거북', '산을 등에 진 거북'), cam: (t) => { const [x, z] = H(-1.5); return cut(T.r + PI + 0.42 - t * 0.05, -0.1, 17.5 - t * 0.7, x, y + 6.2, z, 46); } },
    ], () => { this._arena(); this.game.cam.yaw = back; this.game.cam.pitch = min(this.game.cam.pitch, 0.24); hud.bossLine('거북의 다리를 쳐서 무너뜨리세요!'); });
  }
  _free(dur) {
    const { ents, sfx } = this.game, T = this.T, y = baseAt(T.x, T.z), m = this.model; this.wave = null; this.sea.visible = false;
    ents.later(0.2, () => sfx.play('titanSong')); ents.later(2.6, () => m?.play('breathe', 3)); ents.later(1.2, () => this._bloom()); ents.later(2.4, () => this._bloom());
    const cut = (yaw, pitch, dist, x, yy, z, fov = 48) => ({ yaw, pitch, dist, x, y: yy, z, fov });
    this._play([
      { sec: dur * 0.5, cam: (t) => cut(T.r + 2.3 + t * 0.14, 0.3 - t * 0.02, 44 - t * 2, T.x, y + 4.5, T.z, 50) },
      { sec: dur * 0.48, on: () => this._card('섬거북이 풀려났습니다', '바다가 다시 숨을 고릅니다'), cam: (t) => { const [x, z] = toWorld(T, 0, 20); return cut(T.r + PI - 0.5 + t * 0.05, 0.05, 18 - t * 0.6, x, y + 3.2, z, 46); } },
    ], () => { this.game.cam.arena = { far: 4, lift: 0.8, wide: 3, solid: (x, yy, z) => this.solid(x, yy, z) }; });
  }
  _bloom() { const T = this.T, { fx } = this.game; if (!T) return; for (let i = 0; i < 16; i++) { const a = rnd(0, TAU), k = Math.sqrt(Math.random()) * 0.85, [x, z] = toWorld(T, sin(a) * TITAN.a * k, cos(a) * TITAN.b * k); fx.glints(x, (this.deckAt(x, z) ?? 3) + 0.6, z, { color: i % 2 ? '#ffd0e4' : '#fff0b0', n: 3, rad: 1.4, life: 1.6, size: 0.42, rise: 1.8 }); } }

  // 작은 지도 위의 거북: 몸과 네 다리, 머리. 꺾인 다리는 어둡다
  map(ctx, R, k, me) {
    const T = this.T; if (!T) return; const P = (lx, lz) => { const [x, z] = toWorld(T, lx, lz); return [R + (x - me.x) * k, R + (z - me.z) * k]; };
    const dot = (lx, lz, r, c) => { const [x, y] = P(lx, lz); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r * k, 0, TAU); ctx.fill(); };
    if (!T.low) TITAN.legs.forEach((l, i) => dot(l[0], l[1], 2.6, this.ent.form & (1 << i) ? '#4b5a4c' : '#86a37c'));
    dot(0, 18.5, 3.2, '#86a37c'); const [cx, cy] = P(0, 0); ctx.save(); ctx.translate(cx, cy); ctx.rotate(-T.r); ctx.fillStyle = me.deck ? '#8fb36a' : '#5f7a52'; ctx.strokeStyle = '#dfe8c8'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(0, 0, TITAN.a * k, TITAN.b * k, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.restore();
    if (me.deck) dot(TITAN.peak.x, TITAN.peak.z, TITAN.peak.r * 0.9, '#a9a797');
  }

  // ---------------------------------------------------------- 매 프레임
  update(dt) {
    this.t += dt; this._see();
    const { ents, cam, fx, player } = this.game, me = ents.me, T = this.T, m = this.model; if (!T || !me) return;
    if (this.leaps.size) this._fly(dt);
    // 발에 밀리거나 몸에 깔린 자리에서 비켜난다
    if (!me.leap && !me.dead && !this.cine && !titanWalk(T, !!me.deck, me.x, me.z, -0.1)) { const q = titanPush(T, !!me.deck, me.x, me.z, 0.3), d = hypot(q[0] - me.x, q[1] - me.z), k = min(1, (dt * 14) / max(0.01, d)); me.x = me.tx = state.me.x = lerp(me.x, q[0], k); me.z = me.tz = state.me.z = lerp(me.z, q[1], k); }
    // 눈길: 땅에 있는 가까운 이를 좇는다
    if (m) {
      let want = 0; if (m.aim !== null && m.aim !== undefined && this.ent.windupUntil > ents.clock - 0.6) want = m.aim; else { m.aim = null; const t = me.deck ? null : me; if (t) want = clamp(angleDiff(atan2(t.x - T.x, t.z - T.z), T.r) / 1.6, -0.9, 0.9); }
      m.gaze += (want - m.gaze) * min(1, dt * 3.2); m.jolt = max(0, (m.jolt || 0) - dt * 5);
    }
    // 털어내기
    const Q = this.quake;
    if (Q) {
      Q.t += dt; const on = Q.t > Q.warn, k = on ? 1 : 0.18 + 0.4 * (Q.t / Q.warn); if (m) m.quakeK = k;
      if (me.deck) cam.addShake((on ? 2.6 : 0.7) * dt); else cam.addShake(0.4 * dt);
      const b = this.btn; b.classList.toggle('hot', me.deck && !this.gripping); b.style.setProperty('--p', on ? 1 : (Q.t / Q.warn).toFixed(3));
      if (on && Math.random() < dt * 24) { const a = rnd(0, TAU), [x, z] = toWorld(T, sin(a) * TITAN.a * 0.8, cos(a) * TITAN.b * 0.8); fx.shards(x, (this.deckAt(x, z) ?? 6) + 0.3, z, { color: '#7fae52', color2: '#cbb78c', n: 4, speed: 6, size: 0.26, gravity: 13, life: 0.8 }); }
      if (Q.t > Q.end + 0.3) this._calm();
    } else if (this.btn._hot !== false) this.btn.classList.remove('hot');
    if (this.rumble > 0) { this.rumble -= dt; cam.addShake(0.75 * dt); }
    if (this.gripping && (me.dead || !me.deck || player.stunned())) this.grip(false);
    // 물줄기
    const J = this.jet;
    if (J) {
      J.t += dt; const u = this.spout.material.uniforms, p = m?.at('jaw', 0, 0, 1.8, _v), len = J.a.range - 14, yb = baseAt(J.m.x, J.m.z); u.t.value += dt; u.reach.value = min(1.05, J.t / 0.26); u.a.value = J.t < 0.75 ? 1 : max(0, 1 - (J.t - 0.75) / 0.35);
      if (p) { const drop = atan2(p.y - yb - 0.6, len); this.spout.position.copy(p); this.spout.rotation.set(drop, J.r, 0, 'YXZ'); this.spout.scale.set(len * 0.44, 2.6, len); }
      if (J.t < 0.9 && (J.tick = (J.tick || 0) - dt) < 0) { J.tick = 0.03; for (let i = 0; i < 3; i++) { const q = J.r + rnd(-0.36, 0.36), d = rnd(18, 41), x = J.m.x + sin(q) * d, z = J.m.z + cos(q) * d; fx.puffs(x, yb + 0.5, z, { ...SEA, n: 2, speed: 4, size: 1.3, life: 0.6, up: 1.5, rad: 1, alpha: 0.85 }); if (i === 0) fx.shards(x, yb + 0.5, z, { color: '#bfeaff', color2: '#ffffff', n: 3, speed: 7, size: 0.22, gravity: 14, life: 0.6 }); } }
      if (J.t > 1.12) { this.jet = null; this.spout.visible = false; }
    }
    // 너울
    const V = this.wave;
    if (V) {
      V.t += dt; const u = this.sea.material.uniforms; u.t.value += dt; const k = min(1, V.t / V.wind);
      if (V.t < V.wind + 0.02) { u.a.value = min(1, V.t * 0.9); u.high.value = 1.4 + 3 * k; u.crest.value = lerp(50, 25, k * k * k); u.edge.value = u.crest.value - 2.6; this.sea.position.y = baseAt(T.x, T.z) - 0.35 + 0.8 * k; }
      else { const f = (V.t - V.wind) / 1.1; u.crest.value = lerp(25, 15, min(1, f * 3)); u.edge.value = max(0, u.crest.value - 2.6); u.high.value = 4.4 * max(0, 1 - f * 2.4); u.a.value = max(0, 1 - f); this.sea.position.y = baseAt(T.x, T.z) + 0.45 - f * 0.9; if (f >= 1) { this.wave = null; this.sea.visible = false; } }
    }
    // 날아간 쇠못
    const N = this.nail;
    if (N) {
      N.t += dt; const u = min(1, N.t / 1.9), gy = baseAt(N.x1, N.z1);
      if (u < 1) { N.g.position.set(lerp(N.x0, N.x1, u), lerp(N.y0, gy, u * u) + sin(u * PI) * 13, lerp(N.z0, N.z1, u)); N.g.rotation.set(N.t * 7, N.t * 2, 0); if ((N.tick = (N.tick || 0) - dt) < 0) { N.tick = 0.05; fx.puffs(N.g.position.x, N.g.position.y, N.g.position.z, { ...ILL, n: 1, speed: 0.6, size: 1, life: 0.8 }); } }
      else { this.game.sfx.play('crash'); this._dust(N.x1, N.z1, 3, 9); fx.shards(N.x1, gy + 0.5, N.z1, { color: '#2a2832', color2: '#8a7ac8', n: 24, speed: 9, size: 0.4, gravity: 16, life: 1.1 }); N.g.removeFromParent(); this.nail = null; }
    }
    this._chains(dt);
    // 장면
    const C = this.cine;
    if (C) { C.t += dt; const S = C.shots[C.i]; if (C.t >= S.sec || me.dead) { if (me.dead) this._cineEnd(); else this._shot(); } else cam.free = S.cam(C.t); }
  }
  // 등딱지에 박힌 사슬과 땅에 끌리는 추
  _chains() {
    const T = this.T, m = this.model, free = (this.ent.form || 0) & TF.free; this.ring.visible = this.ringL.visible = !free; let n = 0;
    for (const s of [1, -1]) {
      const w = this.weights[s > 0 ? 0 : 1]; w.visible = !free; if (free) continue;
      const [wx, wz] = toWorld(T, TITAN.chains[0][0] * s, TITAN.chains[0][1]), wy = baseAt(wx, wz) - 0.08, [hx, hz] = toWorld(T, TITAN.hook[0] * s, TITAN.hook[1]), hy = (this.deckAt(hx, hz) ?? wy) + 0.1;
      if (w.px !== undefined && hypot(wx - w.px, wz - w.pz) > 0.25) { if (this.t - (w.dt || 0) > 0.1) { w.dt = this.t; this.game.fx.puffs(wx, wy + 0.3, wz, { ...SAND, n: 1, speed: 1, size: 0.9, life: 0.6 }); } w.px = wx; w.pz = wz; } else if (w.px === undefined) { w.px = wx; w.pz = wz; }
      w.position.set(wx, wy, wz); w.rotation.y = T.r + s * 0.3;
      // 테두리까지는 등딱지에 붙어 눕고, 거기서 추까지 늘어진다
      const [ex, ez] = toWorld(T, 12.6 * s, 0.4), ey = (m ? m.deckY(12.3 * s, 0.4) : hy) + 0.1, span = hypot(wx - ex, wz - ez), sag = max(0.25, 2.2 - max(0, ey - wy - 1.4) * 0.42), P = [];
      const at = (u) => { if (u < 0.2) { const k = u / 0.2; return [lerp(hx, ex, k), lerp(hy, ey, k), lerp(hz, ez, k)]; } const k = (u - 0.2) / 0.8, x = lerp(ex, wx, k), z = lerp(ez, wz, k); return [x, max(baseAt(x, z) + 0.08, lerp(ey, wy + 1.42, k) - sin(k * PI) * sag), z]; }; void span;
      for (let i = 0; i <= LINKS; i++) P.push(at(i / LINKS));
      for (let i = 0; i < LINKS; i++) {
        const a = P[i], b = P[i + 1]; _v.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const d = _v.length() || 0.01; _v.divideScalar(d); _q.setFromUnitVectors(UP, _v); _q2.setFromAxisAngle(UP, i % 2 ? PI / 2 : 0); _q.multiply(_q2); _s.set(1, max(1, (d / 0.44) * 1.12), 1);
        _m.compose(_w.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), _q, _s); this.ring.setMatrixAt(n, _m); this.ringL.setMatrixAt(n, _m); n++;
      }
    }
    this.ring.count = this.ringL.count = n; this.ring.instanceMatrix.needsUpdate = this.ringL.instanceMatrix.needsUpdate = true;
  }
}
const hudLine = (game, t) => game.hud.bossLine(t);

// 끝없는 고개(shared/gogae.js, server/game/gogae.js)의 화면: 등불과 금줄로 두른 싸움터, 밤안개, 길을 막고 앉은 머릿수건 쓴 범, 값을 치르는 장면, 고개에서 고개로 넘어가는 어둠
// 승패와 값은 서버가 정한다. 여기서는 그린다
import * as THREE from 'three';
import { GOGAE, passName, VENUE_BY_ID, TIGER, TIGER_SAYS, TIGER_ATE, TIGER_TOOK, TTEOK, isTiger } from '@shared/gogae.js';
import { CURSES } from '@shared/curses.js';
import { MONSTERS } from '@shared/monsters.js';
import { createMonster } from './models/monster.js';
import { whenMonster, warmMonsters } from './models/bank.js';
import { createStructure } from './models/structures.js';
import { Builder, baseMaterial, glowMaterial } from './models/util.js';
import { groundAt } from './engine/terrain.js';
import { STAR_DAY } from './engine/titlescene.js';
import { BossStage, cut } from './bossstage.js';
import { GogaeHud } from './ui/gogaehud.js';
import { closePanels, openPanel } from './ui/panels.js';
import { state } from './state.js';
import { buzz } from './impact.js';

const { sin, cos, hypot, min, max, atan2, PI } = Math, TAU = PI * 2, rnd = (a, b) => a + Math.random() * (b - a), any = (l) => l[Math.floor(Math.random() * l.length)], ease = (t) => t * t * (3 - 2 * t);
// 땅마다의 안개 빛(아래, 위)과 날씨
const LOOK = [{ a: '#1c2a52', b: '#5a78b8', sky: { k: 'fog', v: 0.16 } }, { a: '#5a7aa8', b: '#d8ecff', sky: { k: 'snow', v: 0.5 } }, { a: '#5a1c3a', b: '#d8684a', sky: { k: 'clear', v: 0 } }, { a: '#2a1c5a', b: '#8a78e8', sky: { k: 'clear', v: 0 } }];
const POSTS = 12, GATE = PI;      // 등불 장대의 수, 다음 고개로 가는 쪽

// 싸움터 둘레를 도는 밤안개
export function fogWall(v, L = LOOK[v.land]) {
  const N = 72, g = new THREE.Group(), U = { t: { value: 0 }, k: { value: 0 }, a: { value: new THREE.Color(L.a) }, b: { value: new THREE.Color(L.b) } };
  for (const [R, H, i] of [[GOGAE.R + 2.4, 3.4, 0], [GOGAE.R + 5.4, 6, 1], [GOGAE.R + 10, 10, 2]]) {
    const P = [], Q = [], I = []; for (let j = 0; j <= N; j++) { const a = (j / N) * TAU, x = v.x + sin(a) * R, z = v.z + cos(a) * R, y = groundAt(x, z) - 0.6; P.push(x, y, z, x + sin(a) * H * 0.3, y + H, z + cos(a) * H * 0.3); Q.push(j / N, 0, j / N, 1); if (j < N) { const k = j * 2; I.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(Q, 2)); geo.setIndex(I);
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U, h: { value: i } }, vertexShader: 'varying vec2 q; void main(){ q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float t, k, h; uniform vec3 a, b; varying vec2 q; float H(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float W(vec2 p, float n){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); float x0 = mod(i.x, n), x1 = mod(i.x + 1.0, n); return mix(mix(H(vec2(x0, i.y)), H(vec2(x1, i.y)), f.x), mix(H(vec2(x0, i.y + 1.0)), H(vec2(x1, i.y + 1.0)), f.x), f.y); }
        void main(){ float d = (h - 1.0) * 0.6 + 0.5, n = W(vec2(q.x * 24.0 + t * 0.22 * d, q.y * 2.0 - t * 0.16), 24.0) * 0.6 + W(vec2(q.x * 60.0 - t * 0.4 * d, q.y * 4.6 - t * 0.3), 60.0) * 0.4;
        float s = (1.0 - q.y), e = smoothstep(0.0, 0.1, q.y) * smoothstep(0.24, 0.92, s * 1.05 + n * 0.62 - 0.28) ; gl_FragColor = vec4(mix(a, b, clamp(n * 1.5 - 0.35 + q.y * 0.25, 0.0, 1.0)), k * e * (0.42 + 0.2 * h)); }` }));
    m.frustumCulled = false; m.renderOrder = 6 - i; g.add(m);
  }
  g.U = U; return g;
}
// 등불 장대와 금줄: 장대마다 붉고 푸른 등이 하나씩, 사이는 흰 종이를 꽂은 새끼줄. 문이 되는 쪽은 비워 두고 장승 둘이 선다
export function ring(v, guard = true) {
  const g = new THREE.Group(), B = new Builder(), Lm = new Builder(), lamps = [], R = GOGAE.R + 0.9, at = (a, r = R) => { const x = sin(a) * r, z = cos(a) * r; return [x, groundAt(v.x + x, v.z + z), z]; }, ps = [];
  for (let i = 0; i < POSTS; i++) {
    const a = GATE + ((i + 0.5) / POSTS) * TAU, [x, y, z] = at(a), ix = -sin(a), iz = -cos(a), tilt = 0.04 * sin(i * 2.3); ps.push([x, y + 1.34, z]);
    B.cyl(0.055, 0.075, 2.7, 7, '#5a4032', { pos: [x, y + 1.25, z], rot: [tilt, 0, tilt], color2: '#8a6a4e' }); B.beam([x, y + 2.45, z], [x + ix * 0.62, y + 2.6, z + iz * 0.62], 0.06, 0.06, '#6a4c3a');
    const lx = x + ix * 0.58, lz = z + iz * 0.58, ly = y + 2.12; Lm.lathe([[0.001, 0.0], [0.13, 0.0], [0.17, 0.1], [0.17, 0.22]], 10, '#3f7ae0', { pos: [lx, ly - 0.22, lz], color2: '#6aa0ff' }); Lm.lathe([[0.17, 0], [0.17, 0.14], [0.12, 0.26], [0.001, 0.26]], 10, '#ff5a3c', { pos: [lx, ly, lz], color2: '#ff8a5a' });
    B.cyl(0.115, 0.115, 0.05, 10, '#2a2026', { pos: [lx, ly + 0.27, lz] }); B.cyl(0.115, 0.115, 0.04, 10, '#2a2026', { pos: [lx, ly - 0.23, lz] }); B.cyl(0.02, 0.012, 0.26, 5, '#ffcf5a', { pos: [lx, ly - 0.38, lz] }); lamps.push({ x: v.x + lx, y: ly, z: v.z + lz, s: 1, i: 0.5 });
  }
  for (let i = 0; i < POSTS - 1; i++) {
    const p = ps[i], q = ps[i + 1], n = 6; let last = p; for (let j = 1; j <= n; j++) { const t = j / n, w = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t - 0.42 * 4 * t * (1 - t) * 0.6, p[2] + (q[2] - p[2]) * t]; B.tube(last, w, 0.028, 0.028, 5, j % 2 ? '#d8b878' : '#c8a464'); last = w; if (j < n) { const a = atan2(q[0] - p[0], q[2] - p[2]); for (const s of [0, 1]) B.box(0.012, 0.17, 0.1, '#ffffff', { pos: [w[0] + sin(a) * (s ? 0.045 : -0.02), w[1] - 0.1 - s * 0.13, w[2] + cos(a) * (s ? 0.045 : -0.02)], rot: [s ? 0.25 : -0.2, a, 0], color2: '#dfe6f4' }); } }
  }
  const M = new THREE.Mesh(B.build(), baseMaterial()), G = new THREE.Mesh(Lm.build(), glowMaterial()); M.castShadow = true; M.receiveShadow = true; g.add(M, G);
  if (guard) for (const s of [1, -1]) { const j = createStructure('jangseung'), [x, y, z] = at(GATE + s * 0.2, R + 0.5); j.position.set(x, y - 0.05, z); j.rotation.y = -s * 0.24; j.scale.setScalar(1.15); g.add(j); const c = createStructure('cairn'), [cx, cy, cz] = at(GATE + s * 0.33, R + 1.6); c.position.set(cx, cy - 0.05, cz); c.scale.setScalar(1.1); g.add(c); }
  g.position.set(v.x, 0, v.z); g.lamps = lamps; g.own = [M, G]; return g;
}

export class Gogae extends BossStage {
  constructor(game) { super(game); this.v = null; this.set = null; this.tiger = null; this.mode = ''; this.t = 0; this.fly = []; this.hud = new GogaeHud(this); this.over.classList.add('gg-cine'); }
  get on_() { return !!state.run?.gg; }
  // 고개는 밤에만 이어진다. 해거름과 미리내는 제 하늘 그대로
  get day() { return this.on_ && this.v && this.v.land < 2 ? STAR_DAY : null; }
  get sky() { return this.on_ && this.v ? LOOK[this.v.land].sky : null; }

  on(m) { const f = this['_on_' + m.s]; if (f) f.call(this, m); this.hud.on(m); }
  _halt() { const g = this.game; g.dangers.length = 0; g.nav.stop(); g.input.reset(); g.player.attackHeld = false; g.player.vx = g.player.vz = 0; g.player.autoAnchor = null; }
  _on_in(m) {
    const g = this.game; this._halt(); closePanels(); g.hud.hideDeath(); g.hud.setInteract(null); state.area = null; g.areaAcc = 1; g.hud.setLeftTab(g.hud.leftTab); warmMonsters([TIGER], true);
    this.hud.dark(m.k, VENUE_BY_ID[m.v], true); this._stage(m.v, m.k); g.cam.yaw = PI; g.cam.pitch = 0.3; g.sfx.play('doze'); setTimeout(() => this.hud.light(), 1500);
  }
  _on_go(m) { this._cineEnd(); this.hud.toll(null); this._halt(); this.hud.dark(m.k, VENUE_BY_ID[m.v]); this.game.sfx.play('doze'); const job = (this.job = (this.job || 0) + 1); setTimeout(() => { if (job === this.job && this.on_) { this._stage(m.v, m.k); this.game.cam.yaw = PI; } }, 430); }
  _on_pass(m) {
    const g = this.game; this._cineEnd(); this.hud.toll(null); if (this.v?.id !== m.v) this._stage(m.v, m.k); setTimeout(() => this.hud.light(), 60); g.player.autoAnchor = null; this._sit(isTiger(m.k) ? 'gone' : 'watch');
    if (m.boss) { warmMonsters([m.boss], true); g.sfx.play('horn'); }
    g.hud.center(m.boss ? MONSTERS[m.boss].name : passName(m.k), m.boss ? `${passName(m.k)}를 지키는 우두머리` : VENUE_BY_ID[m.v].name, m.boss ? 'red' : '');
  }
  _on_left(m) { if (m.w > 1 && m.n && m.w !== this._w) this.game.sfx.play('drumLow'); this._w = m.w; }
  _on_clear(m) {
    const { fx, sfx, ents, hud } = this.game, me = ents.me; this._w = 0; sfx.play('clear'); hud.hideDeath(); this.game.dangers.length = 0;
    if (me) { fx.ring(me.x, me.z, { rad: 6, color: '#ffcf6a', life: 0.7 }); fx.glints(me.x, me.y + 1.2, me.z, { color: '#ffe2a0', n: 14, rad: 1.2, life: 1.1, rise: 2 }); }
    hud.center(`${passName(m.k)}를 넘었습니다`, m.cakes ? `떡 ${m.cakes}개를 얻었습니다${m.why === 'safe' ? ' · 한 번도 맞지 않음' : ''}` : m.why && m.tteok >= GOGAE.hold ? '떡은 다섯까지만 들 수 있습니다' : '', 'gold');
    if (m.cakes) setTimeout(() => sfx.play('ok'), 500);
  }
  _on_time() { this.game.hud.center('밤이 샜습니다', '고개를 넘지 못했습니다', 'red'); this.game.sfx.play('fail'); }
  _on_hurt() { this.hud.hurt(); }
  // 범이 길을 막고 앉아 앞발을 내민다
  _on_toll(m) {
    const me = this.game.ents.me; this._halt(); if (!me) return; this.game.hud.hideDeath();
    const v = this.v, a = atan2(v.x - me.x, v.z - me.z), far = hypot(v.x - me.x, v.z - me.z), r = far < 4 ? GATE : a, x = me.x + sin(r) * 4.6, z = me.z + cos(r) * 4.6; this._sit('beg', x, z, r + PI); this.game.sfx.play('growl', { gain: 0.8 }); this.say = isTiger(m.k) ? '다음 고개는 내가 직접 막겠다. 값은 먼저 내거라.' : m.k === 2 ? TIGER_SAYS[0] : any(TIGER_SAYS);
    const y = groundAt(x, z), y0 = me.y, side = 0.62, X = (x + me.x) / 2, Z = (z + me.z) / 2; ents_face(me, r);
    this._play([{ sec: 60, cam: (t) => { const k = ease(min(1, t / 1.6)); return cut(r + PI + side * (1.5 - 0.5 * k) - PI, 0.19 + 0.05 * (1 - k), 9.2 - 1.3 * k, X + (x - X) * 0.4 * k, (y + y0) / 2 + 0.45, Z + (z - Z) * 0.4 * k, 44); } }]);
    this.hud.toll(m, this.say);
  }
  _on_paid(m) {
    const g = this.game, { fx, sfx, ents, cam } = g, me = ents.me, T = this.tiger; this.hud.paid(m, m.id === TTEOK ? any(TIGER_ATE) : any(TIGER_TOOK)); if (!me || !T) return;
    if (m.id === TTEOK) { this._cake(me, T); setTimeout(() => { T.m?.play('eat', 1.5); sfx.play('ok'); }, 520); return; }
    T.m?.play('roar', 1.2); sfx.play('growl'); cam.addShake(0.25); buzz([30, 40, 60], true);
    fx.pillar(me.x, me.z, { color: '#7a2ad0', rad: 1.1, height: 7, life: 0.8 }); fx.ring(me.x, me.z, { rad: 3, color: '#b06aff', life: 0.6 }); fx.puffs(me.x, me.y + 0.9, me.z, { color: '#2a1050', color2: '#8a5ae0', n: 14, speed: 2.4, size: 1.1, life: 0.9 });
  }
  _on_end(m) {
    this._cineEnd(); this.hud.toll(null); this.job = (this.job || 0) + 1; const g = this.game; this._halt(); g.hud.hideDeath(); this.hud.dark(0, null, true); this._strike(); state.area = null; g.areaAcc = 1; g.hud.setLeftTab(g.hud.leftTab); g.hud.refreshEvents(); g.hud.refreshRide?.();
    setTimeout(() => { this.hud.light(); openPanel('gogaeEnd', m); }, 500);
  }

  // ---------------------------------------------------------------- 자리 꾸미기
  _stage(id) {
    const v = VENUE_BY_ID[id]; if (this.v === v && this.set) { this._sit('watch'); return; } this._strike(); this.v = v; const { world } = this.game;
    try { const g = (this.set = new THREE.Group()), R = ring(v), F = (this.fog = fogWall(v)); g.add(R, F); this.ring = R; world.scene.add(g); world.lights.setGroup('gogae', R.lamps); } catch (e) { console.error('고개를 꾸미지 못했습니다', e); }
    this._sit('watch'); this.game.player.autoAnchor = null;
  }
  _strike() {
    const { world } = this.game; if (this.set) { this.set.removeFromParent(); for (const m of [...(this.ring?.own || []), ...(this.fog?.children || [])]) { m.geometry.dispose(); if (m.material.isShaderMaterial) m.material.dispose(); } this.set = this.ring = this.fog = null; world.lights.setGroup('gogae', []); }
    this._shoo(); this.v = null; for (const f of this.fly) f.m.removeFromParent(); this.fly.length = 0;
  }
  _shoo() { const T = this.tiger; if (!T) return; this.tiger = null; T.m?.group.removeFromParent(); T.m?.dispose?.(); }
  // watch 문 앞에 앉아 구경한다 · beg 내 앞에 앉아 앞발을 내민다 · gone 없다
  _sit(mode, x, z, r = 0) {
    const v = this.v; if (!v || mode === 'gone') return this._shoo(); if (mode === 'watch') { x = v.x + sin(GATE) * (GOGAE.R + 2.6); z = v.z + cos(GATE) * (GOGAE.R + 2.6); r = GATE + PI; }
    const was = this.tiger, T = (this.tiger ||= { m: null }), moved = !was || hypot(T.x - x, T.z - z) > 0.5; Object.assign(T, { x, z, r, mode, y: groundAt(x, z) });
    const put = () => { const m = T.m; m.group.position.set(T.x, T.y, T.z); m.group.rotation.y = T.r; m.play(T.mode === 'beg' ? 'beg' : 'sit', 2, { loop: true }); if (T.mode === 'beg') this.game.fx.puffs(T.x, T.y + 0.8, T.z, { color: '#e8dcc8', color2: '#ffffff', n: 12, speed: 2.2, size: 1.4, life: 0.7 }); };
    if (T.m) { if (moved || was.mode !== mode) put(); return; }
    whenMonster(TIGER).then(() => { if (this.tiger !== T || T.m) return; T.m = createMonster(TIGER); T.m.inWorld = true; this.game.world.scene.add(T.m.group); put(); });
  }
  // 떡이 내 손에서 범의 입으로 날아간다
  _cake(me, T) {
    if (!this.cakeG) { const B = new Builder(); B.orb(0.13, '#ffffff', { scale: [1.15, 0.72, 1.15], color2: '#ffe9ee' }, 14, 9); B.orb(0.035, '#e8483f', { pos: [0, 0.085, 0], scale: [1, 0.5, 1] }, 8, 5); this.cakeG = B.build(); }
    const m = new THREE.Mesh(this.cakeG, baseMaterial()); this.game.world.scene.add(m); this.fly.push({ m, t: 0, a: [me.x, me.y + 1.1, me.z], b: [T.x + sin(T.r) * 1.5, T.y + 2.3, T.z + cos(T.r) * 1.5] }); this.game.sfx.play('volley', { gain: 0.5 });
  }

  clear() { this.job = (this.job || 0) + 1; this._cineEnd(); this._strike(); this.hud.clear(); }
  update(dt) {
    if (!this.on_ && !this.set) return; this.t += dt; const me = this.game.ents.me;
    if (this.fog) { this.fog.U.t.value += dt; const k = this.fog.U.k; k.value += (1 - k.value) * min(1, dt * 1.4); }
    const T = this.tiger?.m; if (T) { T.update(dt); if (this.tiger.mode === 'watch' && me && this.tiger.y !== undefined) { const b = T.bones, I = T.I, a = atan2(me.x - this.tiger.x, me.z - this.tiger.z) - this.tiger.r, w = max(-0.7, min(0.7, atan2(sin(a), cos(a)))); if (b?.[I.neck]) { b[I.neck].rotation.y += w * 0.5; b[I.head].rotation.y += w * 0.4; } } }
    this.fly = this.fly.filter((f) => { f.t += dt / 0.55; const u = min(1, f.t); f.m.position.set(f.a[0] + (f.b[0] - f.a[0]) * u, f.a[1] + (f.b[1] - f.a[1]) * u + 1.5 * 4 * u * (1 - u) * 0.5, f.a[2] + (f.b[2] - f.a[2]) * u); f.m.rotation.x = f.t * 9; if (u >= 1) f.m.removeFromParent(); return u < 1; });
    this._cineStep(dt); this.hud.tick();
  }
}
const ents_face = (e, r) => { e.r = e.tr = r; if (e.group) e.group.rotation.y = r; };
export const curseName = (id) => CURSES[id]?.name || '';

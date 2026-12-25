// 악몽 단계의 화면: 우두머리의 새 공격(shared/mare.js)을 그리고, 자동사냥이 피할 곳을 고르고, 들판의 검은 꽃과 악몽의 기운을 보여 준다.
// 맞았는지는 서버가 정한다. 여기서는 서버와 같은 셈으로 지금 어디까지 왔는지만 그린다
import * as THREE from 'three';
import { MOVES, refuge, dragOf, moveSec, ringAt, wallAt, sweepOn, beamAt } from '@shared/mare.js';
import { MONSTERS } from '@shared/monsters.js';
import { Field, FLOOR, SPOTS } from './engine/marefx.js';
import { groundAt } from './engine/terrain.js';
import { glowMaterial } from './models/util.js';
import { state, serverNow } from './state.js';
import { buzz } from './impact.js';

const { sin, cos, hypot, min, max, atan2, abs } = Math, TAU = Math.PI * 2, cl = (v, a = 0, b = 1) => max(a, min(b, v)), rnd = (a, b) => a + Math.random() * (b - a);
// 공격마다의 빛깔(c 몸, d 그늘, hot 밝은 끝)과 결(marefx.js 의 STYLE), 키, 소리
const SKIN = {
  bell: { c: '#e2b654', d: '#7a5420', hot: '#fff0c0', st: 4, H: 2.6, go: 'bell', hit: 'boon' }, quake: { c: '#c89a62', d: '#6a4a30', hot: '#f6e2ba', st: 5, H: 2.6, go: 'titanCry', hit: 'quake' }, drum: { c: '#f08a4a', d: '#8a3a22', hot: '#ffe2b0', st: 5, H: 2.2, go: 'drumLow', hit: 'drumLow' },
  halo: { c: '#ffb648', d: '#d8662a', hot: '#fff4cc', st: 6, H: 2.3, go: 'skSun', hit: 'skStep' }, cry: { c: '#c8c4f4', d: '#6a62a8', hot: '#ffffff', st: 4, H: 2.4, go: 'howl', hit: 'gust' },
  tide: { c: '#46b8e8', d: '#125a92', hot: '#eefcff', st: 0, H: 3, go: 'tide', hit: 'splash' }, ice: { c: '#8cd2f6', d: '#2f78b8', hot: '#f4fdff', st: 1, H: 3, go: 'freeze', hit: 'freeze' }, shade: { c: '#7a52e0', d: '#0e0a20', hot: '#e6d8ff', st: 2, H: 3, go: 'nmShade', hit: 'dive' }, pack: { c: '#6a48c8', d: '#0c0a16', hot: '#ffd23a', st: 3, H: 2.7, go: 'growl', hit: 'growl' },
  slag: { c: '#ff6a1e', d: '#a02408', hot: '#ffe58a', st: 7, H: 2, go: 'lava', hit: 'fire' }, fire: { c: '#ff6a24', d: '#9a1e0a', hot: '#ffe27a', st: 7, H: 2.2, go: 'fire', hit: 'fire' }, dawn: { c: '#ffc25a', d: '#e07830', hot: '#fffadc', st: 6, H: 2.3, go: 'skSun', hit: 'skStep' }, tail: { c: '#ff8a5a', d: '#b83a5a', hot: '#fff0dc', st: 7, H: 1.9, go: 'gale', hit: 'gust' }, frost: { c: '#a4dcf8', d: '#4a8ac8', hot: '#ffffff', st: 8, H: 2, go: 'gale', hit: 'gust' },
  blizz: { c: '#a8d4f2', d: '#3a6ea8', hot: '#ffffff', go: 'galeWarn', hit: 'freeze' }, moon: { c: '#3a3468', d: '#08081a', hot: '#eef0ff', go: 'skDark', hit: 'skDark' }, voice: { c: '#8a7a9a', d: '#1e1a2a', hot: '#ffe0a0', go: 'secret', hit: 'howl' },
  whirl: { c: '#3aa6d8', d: '#0e4a80', hot: '#eafcff', go: 'tide', hit: 'boom' }, bang: { c: '#4ac8f0', d: '#1a5aa0', hot: '#f0ffff', go: 'nmClub', hit: 'boom' },
  ink: { c: '#7a52e0', d: '#0c081c', hot: '#dccaff', go: 'nmShade', spot: 'ink' }, ember: { c: '#ff6a24', d: '#5a1408', hot: '#ffe27a', go: 'fire', spot: 'ember' }, sun: { c: '#ffab2e', d: '#c2560e', hot: '#fff6c4', go: 'skSun', spot: 'ember' },
  palm: { c: '#d8c08a', d: '#7a6848', hot: '#fff4d0', go: 'stamp' }, rock: { c: '#c8a878', d: '#6a5038', hot: '#ffe8c0', go: 'titanCry' }, fox: { c: '#ff8ac0', d: '#8a3a8a', hot: '#ffe8f6', go: 'orbs' }, iron: { c: '#ff8a4a', d: '#4a3a3a', hot: '#ffe0a0', go: 'clang' }, snow: { c: '#bfe4f8', d: '#6a9ac8', hot: '#ffffff', go: 'cold' },
};

let BEAM = null; const beamMat = (c) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color(c) }, k: { value: 0 }, t: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform vec3 c; uniform float k, t; varying vec2 v; void main(){ float a = pow(1.0 - v.y, 1.8) * (0.75 + 0.25 * sin(v.x * 44.0 + t) * sin(v.x * 19.0 - t * 0.7)); gl_FragColor = vec4(c * a * k * 0.32, 1.0); }' });

export class Mare {
  constructor(game) { this.game = game; this.on_ = []; this.t = 0; this.blooms = []; this.dark = 0; this.ban = null; this.seen = {}; }
  get active() { return this.on_.length > 0; }

  // ---------------------------------------------------------------- 소식
  on(m) {
    const g = this.game, { ents, fx, sfx, cam } = g;
    if (m.s === 'go') return this._go(m);
    if (m.s === 'bloom') { const y = groundAt(m.x, m.z), d = MONSTERS[m.m]; sfx.play('nmShade'); fx.puffs(m.x, y + 0.4, m.z, { color: '#1a1030', color2: '#6a4ad0', n: 14, speed: 2.4, size: 1.2, life: 1, up: 1.6, rad: 0.8 }); fx.ring(m.x, m.z, { rad: 4, color: '#8a5ae0', life: 0.8 }); if (state.me.lv >= m.lv - 2) g.hud.center('검은 꽃이 피었습니다', `손을 대면 악몽의 ${d.name}(레벨 ${m.lv})이 나타납니다`, 'red'); return; }
    if (m.s === 'rise') { const y = groundAt(m.x, m.z); sfx.play('boom'); sfx.play('nmRoar'); cam.addShake(0.6); buzz([60, 40, 90], true); fx.pillar(m.x, m.z, { color: '#7a3ae0', rad: 3, height: 14, life: 1.5 }); for (let i = 0; i < 4; i++) ents.later(i * 0.14, () => { fx.ring(m.x, m.z, { rad: 4 + i * 3, color: i % 2 ? '#ff4a5a' : '#8a5ae0', life: 0.8 }); fx.puffs(m.x, y + 1, m.z, { color: '#120a24', color2: '#5a3ac0', n: 10, speed: 4, size: 1.7, life: 1, up: 2, rad: 1.6 }); }); ents.later(0.3, () => ents.get(m.id)?.model.play?.('roar', 1.8)); g.hud.center(`악몽의 ${MONSTERS[m.m].name}`, '숨겨 둔 힘까지 모두 꺼내 듭니다', 'red'); return; }
    if (m.s === 'stop') { for (const v of this.on_) if (v.id === m.id) v.end = this.t + 0.25; return; }
    const ent = ents.get(m.id);
    if (m.s === 'eat') { const o = ents.get(m.o), S = SKIN[MOVES[m.k].skin]; if (o && ent) { fx.arcBolt(o.x, o.y + 1, o.z, ent.x, ent.y + ent.height * 0.5, ent.z, { color: S.c, width: 0.5, life: 0.4 }); fx.pillar(ent.x, ent.z, { color: S.c, rad: ent.radius + 0.6, height: 6, life: 0.7 }); } if (this.t - (this.ate ?? -9) > 3) { this.ate = this.t; sfx.play('nmGrunt'); sfx.play('heal'); g.hud.bossLine('우두머리가 구슬을 삼키고 기운을 되찾았습니다!'); } return; }     // 구슬 여럿이 잇달아 들어가도 알림은 한 번
    if (m.s === 'back') { if (ent) { fx.burst(ent.x, ent.y + ent.height * 0.4, ent.z, { rad: 2.6, color: '#4ac8f0' }); ent.model.impact?.(1); } g.hud.bossLine('불씨를 되돌려 받은 두억시니가 휘청입니다!'); sfx.play('chime'); return; }
    const v = [...this.on_].reverse().find((q) => q.id === m.id && q.k === m.k); if (!v) return;
    if (m.s === 'drop') { v.pts = m.pts; for (const [x, z] of m.pts) { fx.telegraph({ shape: 'circle', rad: v.M.rad }, x, z, 0, v.M.fuse, '#3ab8f0'); sfx.play('fuse'); } }
    else if (m.s === 'pool') { v.pts.push(m.p); const [x, z] = m.p, s = v.F.spot(v.S, x - v.x, z - v.z, v.M.rad, SPOTS[v.S.spot]); v.spots.push({ m: s, p: m.p, lit: false }); }
    else if (m.s === 'gone') { for (const i of m.i) { const p = v.pts[i]; if (!p) continue; p[2] = 1; const y = groundAt(p[0], p[1]); fx.puffs(p[0], y + 1.2, p[1], { color: '#2a2438', color2: '#6a6080', n: 9, speed: 1.6, size: 0.8, life: 0.8, up: 1.2 }); } sfx.play('snuff'); sfx.play('scared'); }
  }
  _go(m) {
    const g = this.game, { ents, sfx, cam } = g, M = MOVES[m.k], ent = ents.get(m.id); if (!M) return;
    const S = SKIN[M.skin], v = { ...m, M, S, ent, pts: m.pts ? m.pts.map((p) => [...p, 0]) : M.kind === 'pool' ? [] : null, a: m.a || [], F: null, spots: [], beams: [], hit: -1, last: 0, end: 0 };
    sfx.play(S.go); cam.addShake(0.16); if (ent && !ent.dead) ent.model.play?.('roar', max(1.1, min(2.2, M.hold || 1.2)));
    this._name(M, S); if (M.kind === 'chase') return; if (M.kind === 'orbs') { if (ent) g.fx.ring(ent.x, ent.z, { rad: M.d, color: S.c, life: 0.9, from: 0.9 }); return; }
    v.F = new Field(g.world.scene, v.x, v.z, M.kind === 'safe' ? min(M.R, 24) : M.R || 24); this['_mk_' + M.kind]?.(v, M, S); this.on_.push(v);
  }
  // 공격 이름과 피하는 법. 같은 것을 여러 번 보았으면 이름만
  _name(M, S) {
    if (!this.ban) { this.ban = document.createElement('div'); this.ban.className = 'mare-ban hidden'; this.game.hud.el.append(this.ban); }
    const n = this.seen[M.id] = (this.seen[M.id] || 0) + 1, el = this.ban; el.innerHTML = `<b></b>${n <= 4 ? '<span></span>' : ''}`; el.firstChild.textContent = M.name; if (n <= 4) el.lastChild.textContent = M.line;
    el.style.setProperty('--mc', S.c); el.classList.remove('hidden'); el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; clearTimeout(this._bt); this._bt = setTimeout(() => el.classList.add('hidden'), n <= 4 ? 4200 : 2200);
  }

  // ---------------------------------------------------------------- 짓기
  _mk_rings(v, M, S) { v.rings = Array.from({ length: M.n }, (_, i) => v.F.ring(S.st, S, { H: S.H, open: M.open, w: M.w, g: v.a[i] })); v.floor = v.F.disc(S, FLOOR.gaps, { g: { value: v.a[0] }, st: { value: TAU / M.open }, w: { value: M.w }, q: { value: 0 } }, min(M.R, 15)); }
  _mk_wall(v, M, S) { v.walls = Array.from({ length: M.n }, (_, i) => v.F.wall(S.st, S, { H: S.H, a: v.a[0], o: v.a[i + 1], w: M.w })); v.floor = v.F.disc(S, FLOOR.lane, { o: { value: v.a[1] }, w: { value: M.w }, q: { value: 0 }, sc: { value: new THREE.Vector2(sin(v.a[0]), cos(v.a[0])) } }); }
  _mk_sweep(v, M, S) { for (let k = 0; k < M.n; k++) v.beams.push(v.F.beam(S.st, S, { H: S.H, w: M.v, r0: M.r0 })); v.floor = v.F.disc(S, FLOOR.turn, { a0: { value: v.a[0] }, n: { value: M.n }, dir: { value: v.a[1] } }); }
  _mk_pull(v, M, S) { v.floor = v.F.disc(S, FLOOR.whirl, { q: { value: 0 }, rad: { value: M.rad } }); }
  _mk_safe(v, M, S) {
    const s = (i) => ({ value: v.pts[i] ? new THREE.Vector3(v.pts[i][0] - v.x, v.pts[i][1] - v.z, 0) : new THREE.Vector3(0, 0, 1) }); v.floor = v.F.disc(S, FLOOR.flood, { q: { value: 0 }, rad: { value: M.rad }, s0: s(0), s1: s(1), s2: s(2) });
    BEAM ||= new THREE.CylinderGeometry(1, 0.94, 1, 36, 1, true).translate(0, 0.5, 0); const warm = { blizz: '#ff9a4a', moon: '#c8d4ff', voice: '#ffb84a' }[M.skin];
    v.lamps = v.pts.map(([x, z]) => { const b = new THREE.Mesh(BEAM, beamMat(warm)), y = groundAt(x, z); b.position.set(x - v.x, y - v.F.y + 0.05, z - v.z); b.scale.set(M.rad, M.skin === 'moon' ? 14 : 5, M.rad); b.frustumCulled = false; b.renderOrder = 7; v.F.group.add(b); const o = this._lamp(M.skin); o.position.copy(b.position); v.F.group.add(o); return { b, o, x, y, z, k: 0 }; }); this.warm = warm;
  }
  // 안전한 곳에 놓이는 물건: 모닥불, 등불, 달빛 조각
  _lamp(skin) {
    const g = new THREE.Group(), lam = (c) => new THREE.MeshLambertMaterial({ color: c }), add = (geo, m, p, r) => { const q = new THREE.Mesh(geo, m); q.position.set(...p); if (r) q.rotation.set(...r); g.add(q); return q; };
    if (skin === 'blizz') { for (let i = 0; i < 5; i++) { const a = i * TAU / 5; add(new THREE.CylinderGeometry(0.07, 0.1, 1, 7), lam('#6a4630'), [sin(a) * 0.24, 0.28, cos(a) * 0.24], [cos(a) * -0.75, 0, sin(a) * 0.75]); } for (let i = 0; i < 9; i++) { const a = i * TAU / 9; add(new THREE.DodecahedronGeometry(0.17, 0), lam(i % 2 ? '#8a94a8' : '#6e788e'), [sin(a) * 0.66, 0.08, cos(a) * 0.66]); } }
    else if (skin === 'voice') { add(new THREE.CylinderGeometry(0.05, 0.07, 1.9, 7), lam('#4a3426'), [0, 0.95, 0]); add(new THREE.BoxGeometry(0.62, 0.05, 0.62), lam('#6a3a2a'), [0, 2.32, 0]); add(new THREE.ConeGeometry(0.56, 0.26, 4), lam('#7a2e26'), [0, 2.47, 0], [0, Math.PI / 4, 0]); const q = add(new THREE.BoxGeometry(0.42, 0.5, 0.42), glowMaterial('#ffb648'), [0, 2.05, 0]); g.lit = q; }
    return g;
  }

  // ---------------------------------------------------------------- 매 프레임
  update(dt) {
    this.t += dt; const g = this.game, { fx, sfx, cam, ents } = g, me = ents.me, now = serverNow(); let dark = 0, warm = null;
    for (const v of this.on_) {
      const t = (now - v.at) / 1000, M = v.M, S = v.S, fade = v.end ? cl((v.end - this.t) / 0.25) : cl(t / 0.3); v.F.tick(dt); const d = me ? hypot(me.x - v.x, me.z - v.z) : 0;
      if (M.kind === 'rings') {
        let next = -1; for (let i = 0; i < M.n; i++) { const r = ringAt(M, i, t), on = r > (M.r0 || 1) && r < M.R; v.rings[i].set(on ? r : 0, on ? fade * cl((M.R - r) / 3) : 0); if (on && v.hit < i) { v.hit = i; sfx.play(S.hit); cam.addShake(0.12); fx.dust(v.x, v.F.y, v.z, { n: 6, size: 0.8, speed: 5, ring: 1.6 }); } if (next < 0 && r < d + 0.2) next = i; }
        const U = v.floor.u; if (next >= 0) { if (v.nx !== next) { v.nx = next; v.q = 0; } v.q = min(1, (v.q || 0) + dt * 4); U.g.value = v.a[next]; U.q.value = v.q; } else U.q.value = max(0, U.q.value - dt * 4); v.floor.set(fade);
      } else if (M.kind === 'wall') {
        const s = sin(v.a[0]), c = cos(v.a[0]), u = me ? (me.x - v.x) * s + (me.z - v.z) * c : 0; let next = -1;
        for (let i = 0; i < M.n; i++) { const w = wallAt(M, i, t), on = w > -M.R && w < M.R; v.walls[i].set(w, on ? fade * cl((M.R - w) / 2.5) * cl((w + M.R) / 1.5) : 0); if (on && v.hit < i) { v.hit = i; sfx.play(S.hit); cam.addShake(0.14); } if (next < 0 && w < u + 0.2) next = i; if (on && !fx.low && Math.random() < dt * 22) { const l = rnd(-1, 1) * M.R * 0.9; if (abs(l - v.a[i + 1]) > M.w) this._spray(M.skin, v.x + s * w + c * l, v.z + c * w - s * l, S); } }
        const U = v.floor.u; if (next >= 0) { if (v.nx !== next) { v.nx = next; v.q = 0; } v.q = min(1, (v.q || 0) + dt * 4); U.o.value = v.a[next + 1]; U.q.value = v.q; } else U.q.value = max(0, U.q.value - dt * 4); v.floor.set(fade);
      } else if (M.kind === 'sweep') {
        const on = sweepOn(M, t), grow = on ? cl((t - M.warn) / 0.35) : 0, out = cl((M.warn + M.dur - t) / 0.3); if (on && v.hit < 0) { v.hit = 0; sfx.play(S.hit); cam.addShake(0.3); buzz(40, true); }
        v.beams.forEach((b, k) => { const a = beamAt(M, v, k, t); b.set(a, M.r0 + (M.R - M.r0) * (1 - (1 - grow) ** 2), on ? fade * out : 0); if (on && Math.random() < dt * 14) { const r = rnd(2, M.R * grow); this._spray(M.skin, v.x + sin(a) * r, v.z + cos(a) * r, S); } }); v.floor.set(on ? max(0, 1 - (t - M.warn) / 0.5) * 0.8 : fade); if (on && this.t - v.last > 0.42) { v.last = this.t; sfx.play(S.hit, { gain: 0.4 }); }
      } else if (M.kind === 'safe') {
        const q = cl(t / M.T); v.floor.u.q.value = q; v.floor.set(t < M.T ? fade : max(0, 1 - (t - M.T) / 0.35)); dark = max(dark, (M.skin === 'blizz' ? 0.18 : 0.62) * q * fade); warm = this.warm;
        v.pts.forEach((p, i) => { v.floor.u['s' + i].value.z = p[2] ? 1 : 0; }); for (const [i, L] of v.lamps.entries()) { const off = v.pts[i][2]; L.k += ((off ? 0 : 1) - L.k) * min(1, dt * (off ? 7 : 4)); L.b.material.uniforms.k.value = L.k * fade * (t < M.T ? 1 : max(0, 1 - (t - M.T) * 3)) * (M.fake && t > M.gone - 0.9 && t < M.gone ? 0.55 + 0.45 * sin(t * 40 + i) : 1); L.b.material.uniforms.t.value += dt; if (L.o.lit) L.o.lit.visible = !off; if (M.skin === 'blizz' && Math.random() < dt * 16) fx.flames(L.x, L.y + 0.3, L.z, { n: 1, rad: 0.26, size: 0.8, speed: 1.6, life: 0.5 }); }
        if (M.skin === 'blizz' && me && Math.random() < dt * 40 * q) { const a = rnd(0, TAU); fx.speedLines(me.x + sin(a) * 6, me.y + rnd(0.6, 3), me.z + cos(a) * 6, 1, 0.35, { n: 1, color: '#ffffff', speed: 22, life: 0.3, size: 0.07 }); }
        if (t >= M.T && v.hit < 0) { v.hit = 0; sfx.play('boom'); sfx.play(S.hit); cam.addShake(0.7); buzz([70, 30, 60], true); for (let i = 0; i < 3; i++) fx.ring(v.x, v.z, { rad: 10 + i * 6, color: i ? S.c : '#ffffff', life: 0.6 + i * 0.1 }); }
      } else if (M.kind === 'pull') {
        const q = cl((t - M.T + 1.6) / 1.6); v.floor.u.q.value = q; v.floor.set(t < M.T ? fade : max(0, 1 - (t - M.T) / 0.3)); if (t > M.warn && t < M.T && Math.random() < dt * 24) { const a = rnd(0, TAU), r = rnd(3, M.R * 0.8), x = v.x + sin(a) * r, z = v.z + cos(a) * r; fx.speedLines(x, groundAt(x, z) + 0.4, z, -sin(a + 0.7), -cos(a + 0.7), { n: 1, color: S.hot, speed: 9, life: 0.4, size: 0.08 }); }
        if (t >= M.T && v.hit < 0) { v.hit = 0; sfx.play('boom'); sfx.play('splash'); cam.addShake(0.7); buzz(90, true); fx.splash(v.x, v.z, { size: 3.4 }); fx.burst(v.x, v.F.y + 1, v.z, { rad: 4.6, color: S.c, smoke: false }); for (let i = 0; i < 12; i++) { const a = i * TAU / 12; fx.splash(v.x + sin(a) * M.rad * 0.7, v.z + cos(a) * M.rad * 0.7, { size: 1.5 }); } }
      } else if (M.kind === 'bomb') {
        if (t < M.T) { for (const id of v.who || []) { const p = ents.get(id); if (!p) continue; const y = p.y + p.height + 0.7; if (Math.random() < dt * 30) fx.flames(p.x, y, p.z, { n: 1, rad: 0.12, size: 0.55 + t * 0.12, speed: 0.9, life: 0.35, color: '#2a9af0', core: '#e0ffff' }); if (Math.floor(t * (t > M.T - 1.2 ? 4 : 2)) !== Math.floor((t - dt) * (t > M.T - 1.2 ? 4 : 2))) { fx.ringBB(p.x, y, p.z, { color: '#8ae8ff', size: 1.3, life: 0.3 }); if (p.isMe) sfx.play('chime', { rate: 0.9 + t * 0.2, gain: 0.7 }); } } }
        else if (v.pts && t < M.T + M.fuse) { for (const [x, z] of v.pts) if (Math.random() < dt * 30) fx.flames(x, groundAt(x, z) + 0.4, z, { n: 1, rad: 0.3, size: 1.1, speed: 1.6, life: 0.4, color: '#2a9af0', core: '#e0ffff' }); }
        else if (v.pts && v.hit < 0) { v.hit = 0; sfx.play('boom'); cam.addShake(0.4); for (const [x, z] of v.pts) { const y = groundAt(x, z); fx.burst(x, y + 0.6, z, { rad: 2.8, color: S.c }); fx.flames(x, y, z, { n: 14, rad: 2.2, size: 1.5, speed: 2.6, color: '#2a9af0', core: '#e0ffff' }); fx.ring(x, z, { rad: M.rad, color: S.c, life: 0.45 }); } }
      } else if (M.kind === 'pool') for (const s of v.spots) {
        const u = t - s.p[2], live = u > M.warn; if (live && !s.lit) { s.lit = true; const y = groundAt(s.p[0], s.p[1]); fx.burst(s.p[0], y + 0.3, s.p[1], { rad: 1.4, color: S.c, smoke: false }); sfx.play(M.skin === 'ink' ? 'dive' : 'fire', { gain: 0.7 }); } s.m.set(fade * (live ? cl((M.warn + M.dur - u) / 0.8) : cl(u / 0.2)), live ? 1 : 0);
        if (live && u < M.warn + M.dur && Math.random() < dt * 5) { const a = rnd(0, TAU), r = rnd(0, M.rad * 0.8), x = s.p[0] + sin(a) * r, z = s.p[1] + cos(a) * r, y = groundAt(x, z); if (M.skin === 'ink') fx.puffs(x, y + 0.2, z, { color: '#160e2c', color2: '#5a3ac0', n: 1, speed: 0.4, size: 0.7, life: 0.9, up: 1.2, rad: 0.1 }); else fx.flames(x, y, z, { n: 1, rad: 0.2, size: 0.9, speed: 1.4, color: S.c, core: S.hot }); }
      }
      if (t > moveSec(M) || (v.end && this.t >= v.end)) v.done = true;
      if (me && !me.dead) { const D = dragOf(v, me.x, me.z, t); if (D) this.game.player.moveBy(D[0] * dt, D[1] * dt); }
    }
    if (this.on_.some((v) => v.done)) { for (const v of this.on_) if (v.done) this._drop(v); this.on_ = this.on_.filter((v) => !v.done); }
    this._gloom(dark, warm, dt); this._aura(dt);
  }
  _drop(v) { v.F.dispose(); for (const L of v.lamps || []) { L.b.material.dispose(); L.o.traverse((q) => { if (q.isMesh) { q.geometry.dispose(); } }); } }
  _spray(skin, x, z, S) {
    const { fx } = this.game, y = groundAt(x, z);
    if (skin === 'tide') fx.plash(x, z, { size: 1.2, y: y + 0.6 }); else if (skin === 'ice') fx.shards(x, y + 1.2, z, { color: S.c, color2: '#ffffff', n: 2, speed: 3, size: 0.2 }); else if (skin === 'shade' || skin === 'pack') fx.puffs(x, y + 0.6, z, { color: '#120c22', color2: '#5a3ac0', n: 1, speed: 1, size: 1, life: 0.6, up: 1.4 });
    else if (skin === 'slag' || skin === 'fire' || skin === 'tail') fx.sparks(x, y + 0.6, z, { color: S.hot, n: 2, speed: 3.4, life: 0.4 }); else fx.glints(x, y + 0.8, z, { color: S.hot, n: 1, rad: 0.5, life: 0.5, rise: 1.4 });
  }
  // 온 자리가 어두워진다. 안전한 곳에만 빛이 남는다
  _gloom(to, warm, dt) {
    const w = this.game.world; if (!to && !this.dark) return; this.dark += (to - this.dark) * min(1, dt * 5); if (to === 0 && this.dark < 0.01) this.dark = 0;
    if (!this.game.dun.night) w.gloomK = this.dark; const v = this.on_.find((q) => q.lamps); w.lights.setGroup('mare', v ? v.lamps.filter((L) => L.k > 0.3).map((L) => ({ x: L.x, y: L.y + 1.6, z: L.z, s: 7, i: 0.8, bare: true })) : []);
  }
  // 악몽의 우두머리에게서는 검은 기운이 피어오른다
  _aura(dt) {
    this._at = (this._at || 0) - dt; if (this._at > 0) return; this._at = 0.13; const { ents, fx } = this.game;
    for (const e of ents.map.values()) if (e.mare && !e.dead && e.group.visible && ents.me && hypot(e.x - ents.me.x, e.z - ents.me.z) < 40) { const a = rnd(0, TAU), r = e.radius * rnd(0.6, 1.2), h = rnd(0.1, 0.8) * e.height; fx.puffs(e.x + sin(a) * r, e.y + h, e.z + cos(a) * r, { color: '#140a26', color2: '#6a2a8a', n: 1, speed: 0.3, size: rnd(0.5, 1), life: 0.8, up: 1.6, rad: 0.1, alpha: 0.7 }); if (Math.random() < 0.3) fx.glints(e.x + sin(a) * r, e.y + h, e.z + cos(a) * r, { color: '#ff5a6a', n: 1, rad: 0.1, life: 0.7, rise: 1.6, size: 0.26 }); }
  }
  clear() { this.orbs?.clear(); for (const v of this.on_) this._drop(v); this.on_.length = 0; this._gloom(0, null, 1); if (this.dark) { this.dark = 0; if (!this.game.dun.night) this.game.world.gloomK = 0; } this.ban?.classList.add('hidden'); }

  // ---------------------------------------------------------------- 자동사냥
  // 걸어서 피하고, 늦었을 때만 구른다. 했으면 true
  auto(player, out) {
    if (!this.on_.length || player.dodge || player.ent.horse) return false;
    const me = player.ent, now = serverNow(); let best = null;
    for (const v of this.on_) { if (v.end) continue; const q = refuge(v, me.x, me.z, (now - v.at) / 1000); if (q && (!best || q.left < best.left)) best = q; }
    if (!best) return false; if (best.stay) { player.buffer = null; return false; }
    const dx = best.x - me.x, dz = best.z - me.z, d = hypot(dx, dz); player.buffer = null;
    if (best.roll && best.left > 0.02 && best.left < 0.2 && d > 0.7 && player.t - (this.rollAt ?? -9) > 0.9) { player.moveYaw = best.r; player.inputMoving = true; if (player.tryDodge()) this.rollAt = player.t; player.inputMoving = false; return true; }
    if (d > 0.25) { out.move = [dx / d, dz / d]; return true; } return best.left < 0.5;
  }
  // 굴러오는 구슬이 있으면 그것부터. 우두머리에게 가까이 간 것일수록 급하다
  orb(me) {
    if (!this.orbs?.size) return null; let best = null, b = 1e9; for (const [id, boss] of this.orbs) { const e = this.game.ents.get(id); if (!e || e.dead) { this.orbs.delete(id); continue; } const o = this.game.ents.get(boss), s = hypot(e.x - me.x, e.z - me.z) + (o ? hypot(e.x - o.x, e.z - o.z) * 0.6 : 0); if (s < b && hypot(e.x - me.x, e.z - me.z) < 26) { b = s; best = e; } }
    return best;
  }
  // 고인 자리로 걸어 들어가지 않는다
  bars(x, z, dx, dz) { const now = serverNow(); for (const v of this.on_) if (v.M.kind === 'pool') { const t = (now - v.at) / 1000; for (const p of v.pts) if (t < p[2] + v.M.warn + v.M.dur && hypot(x - p[0], z - p[1]) > v.M.rad && hypot(x + dx - p[0], z + dz - p[1]) < v.M.rad + 0.3) return true; } else if (v.M.kind === 'safe') { const t = (now - v.at) / 1000; if (t < v.M.T && t > v.M.T - 2.4) return v.pts.some((p) => !p[2] && hypot(x - p[0], z - p[1]) < v.M.rad - 0.3 && hypot(x + dx - p[0], z + dz - p[1]) > v.M.rad - 0.4); } return false; }
}

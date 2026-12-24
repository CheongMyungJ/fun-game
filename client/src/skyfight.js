// 첫 범과의 싸움(하늘 마루)에서 보이는 것: 빛 바꾸기 단추, 범이 두른 빛, 물결과 갈라진 바닥과 빛 삼키기, 줄타기, 깨어남과 끝
// 판정은 모두 서버(server/game/skyfight.js)가 한다. 수와 규칙은 shared/skyfight.js 를 함께 쓴다
import * as THREE from 'three';
import { SKY, HUE_NAME, other, sectorHue } from '@shared/skyfight.js';
import { DUNGEONS, DUNGEON, roomPos, inRoom } from '@shared/dungeons.js';
import { angleDiff } from '@shared/noise.js';
import { groundAt } from './engine/terrain.js';
import { puffGeo } from './engine/dungeon.js';
import { fadeMaterial } from './engine/scatter.js';
import { baseMaterial } from './models/util.js';
import { createProp } from './models/props.js';
import { BossStage, cut } from './bossstage.js';
import { cancelMonsterAttack, clearHazards } from './combatfx.js';
import { HUE, token } from './hue.js';
import { buzz } from './impact.js';
import { mark } from './ui/marks.js';
import { state, serverNow } from './state.js';
import { net } from './net.js';

const TAU = Math.PI * 2, { sin, cos, hypot, min, max, atan2, abs, PI } = Math, C = SKY.climb;
const ease = (t) => t * t * (3 - 2 * t), lerp = (a, b, t) => a + (b - a) * t, rnd = (a, b) => a + Math.random() * (b - a), cl = (v, a = 0, b = 1) => max(a, min(b, v));
const DARK = { color: '#2b1c28', color2: '#7a4a5a', alpha: 0.7 }, UP = C.h + 4.2;      // UP: 줄에 매달린 범의 높이
const col = (h, k = 'main') => new THREE.Color(HUE[h][k]);

// ---------------------------------------------------------------- 그림
const flat = (frag, uniforms, vert = 'varying vec2 p; void main(){ p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }') => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms, vertexShader: vert, fragmentShader: frag });
// 범의 발밑에 도는 빛 고리. 앞(+z)은 a, 뒤는 b 의 빛. 해 쪽은 햇살, 달 쪽은 물결 무늬
function footRing() {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.62, 1, 72, 1).rotateX(-PI / 2), flat(`uniform vec3 a, b; uniform float ha, hb, t, k, warn; varying vec2 p;
    void main(){ float r = length(p), g = atan(p.x, p.y), f = step(0.0, p.y); vec3 c = mix(b, a, f); float h = mix(hb, ha, f), u = (r - 0.62) / 0.38;
      float ray = step(0.5, fract(g / 6.2832 * 28.0 + t * 0.25)) * smoothstep(0.35, 0.95, u), wav = smoothstep(0.12, 0.0, abs(u - 0.62 - 0.16 * sin(g * 14.0 - t * 2.0)));
      float base = smoothstep(0.06, 0.0, abs(u - 0.08)) + smoothstep(0.05, 0.0, abs(u - 0.26)) * 0.6, pat = mix(ray * (1.0 - u) * 1.8, wav, step(1.5, h));
      float seam = step(0.5, abs(a.r - b.r) * 9.0) * smoothstep(0.035, 0.0, abs(p.y)); float v = base + pat * 0.9 + 0.16 * (1.0 - u); vec3 q = mix(c, vec3(1.0), base * 0.45 + seam);
      gl_FragColor = vec4(q, (v + seam) * k * (0.9 + warn * 0.6 * sin(t * 26.0))); }`,
    { a: { value: col(1) }, b: { value: col(1) }, ha: { value: 1 }, hb: { value: 1 }, t: { value: 0 }, k: { value: 0 }, warn: { value: 0 } }));
  m.renderOrder = 4; m.frustumCulled = false; m.visible = false; return m;
}
// 싸움터를 덮는 둥근 판: 해와 달의 조각으로 갈라진다. 내가 든 빛의 자리는 잔잔하고, 다른 자리는 차오르며 끓는다
function floorDisc(R) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(R, 96).rotateX(-PI / 2), flat(`uniform vec3 s1, s2, m1, m2; uniform float a0, n, flip, prog, flash, k, t, mine, R; varying vec2 p;
    void main(){ float r = length(p), g = fract((atan(p.x, p.y) - a0) / 6.28318 + 4.0) * n, i = floor(g), e = min(fract(g), 1.0 - fract(g)) / n * 6.28318 * r + step(n, 1.5) * 9.0, h = mod(i + flip, 2.0) + 1.0, moon = step(1.5, h);
      vec3 c = mix(s1, m1, moon), w = mix(s2, m2, moon); float same = 1.0 - step(0.5, abs(h - mine));
      float ray = smoothstep(0.42, 0.5, abs(fract(g * 9.0 / max(1.0, n * 0.5) + 0.0) - 0.5)) * smoothstep(3.0, 9.0, r), wav = smoothstep(0.1, 0.0, abs(fract(r * 0.42 - t * 0.35 + 0.12 * sin(atan(p.x, p.y) * 9.0)) - 0.5));
      float fill = step(r / R, prog), front = smoothstep(1.6, 0.0, abs(r - prog * R)), edge = smoothstep(0.34, 0.1, e), rim = smoothstep(0.7, 0.0, abs(R - r - 0.4));
      float v = mix(0.3 + fill * 0.24, 0.17, same) + (mix(ray, wav, moon)) * mix(0.34, 0.2, same) + front * mix(0.5, 0.12, same) + edge * 0.9 + rim * 0.7;
      vec3 q = mix(c, w, clamp(edge + front * 0.6 * (1.0 - same) + flash, 0.0, 1.0)); gl_FragColor = vec4(q, min(1.0, v + flash * 0.7) * k); }`,
    { s1: { value: col(1) }, s2: { value: col(1, 'core') }, m1: { value: col(2) }, m2: { value: col(2, 'core') }, a0: { value: 0 }, n: { value: 2 }, flip: { value: 0 }, prog: { value: 0 }, flash: { value: 0 }, k: { value: 0 }, t: { value: 0 }, mine: { value: 1 }, R: { value: R } }));
  m.renderOrder = 3; m.frustumCulled = false; m.visible = false; return m;
}
// 퍼지는 물결: 바닥의 띠와 선 벽. x 각, y 단면(0..0.5 바닥, 0.5..1 벽)
function waveMesh(h) {
  const g = new THREE.PlaneGeometry(1, 1, 96, 8), m = new THREE.Mesh(g, flat(`uniform vec3 c, w; uniform float t, k, soft; varying vec2 q; varying float up;
    void main(){ float a = q.x * 6.28318; float v; if (q.y < 0.5) v = pow(q.y * 2.0, 1.6) * 0.85; else { float u = (q.y - 0.5) * 2.0; v = (1.0 - u) * (0.62 + 0.38 * sin(a * 22.0 + t * 5.0 + u * 3.0)); }
      float crest = smoothstep(0.1, 0.0, abs(q.y - 0.5)); gl_FragColor = vec4(mix(c, w, crest * 0.9), clamp(v + crest, 0.0, 1.0) * k * mix(1.0, 0.5, soft)); }`,
    { c: { value: col(h) }, w: { value: col(h, 'core') }, r: { value: 1 }, t: { value: 0 }, k: { value: 1 }, soft: { value: 0 }, th: { value: SKY.wave.thick } },
    `uniform float r, t, th; varying vec2 q; varying float up; void main(){ q = uv; float a = uv.x * 6.28318, w = max(0.0, uv.y - 0.5) * 2.0, d = uv.y < 0.5 ? max(0.0, r - th * 1.7 * (1.0 - uv.y * 2.0)) : r + w * 0.35;
      up = w; float y = 0.12 + w * (1.25 + 0.3 * sin(a * 11.0 - t * 7.0)) * min(1.0, r * 0.3); gl_Position = projectionMatrix * modelViewMatrix * vec4(sin(a) * d, y, cos(a) * d, 1.0); }`));
  m.frustumCulled = false; m.renderOrder = 6; return m;
}

export class SkyFight extends BossStage {
  constructor(game) {
    super(game);
    const d = DUNGEONS.sky, [cx, cz] = roomPos(d, 1); this.c = { x: cx, z: cz, y: groundAt(cx, cz) }; this.R = d.rooms[1][2];
    this.t = 0; this.st = ''; this.ent = null; this.hue = 0; this.split = false; this.lights = new Map(); this.orbs = new Map(); this.marks = []; this.waves = []; this.sect = null; this.ecl = null; this.ups = new Map(); this.fly = null; this.drops = []; this.swapAt = 0; this.dullN = 0; this.gauge = 0;
    const g = (this.group = new THREE.Group()); this.foot = footRing(); this.disc = floorDisc(this.R); this.disc.position.set(cx, this.c.y + 0.09, cz); g.add(this.foot, this.disc); game.world.scene.add(g);
    // 들머리를 막는 구름
    { const n = 9, b = (this.bank = new THREE.InstancedMesh(puffGeo(), fadeMaterial(baseMaterial()), n)), o = new THREE.Object3D(), w = DUNGEON.hall + 1.2; b.frustumCulled = false; b.visible = false; b.position.set(cx, this.c.y, cz + this.R + 3.4);
      for (let i = 0; i < n; i++) { const u = (i / (n - 1)) * 2 - 1, back = i % 2; o.position.set(u * w, -0.35 + back * 0.6, back * 1.3 - u * u * 0.8); o.rotation.y = i * 1.9; const s = 1.5 + (i % 3) * 0.28; o.scale.set(s, s * 0.86, s); o.updateMatrix(); b.setMatrixAt(i, o.matrix); } g.add(b); }
    // 빛 바꾸기 단추
    const b = (this.btn = document.createElement('button')); b.className = 'act light'; b.setAttribute('aria-label', '빛 바꾸기');
    b.innerHTML = `<i class="lt-cd"></i><span class="lt-s">${mark('sun')}</span><span class="lt-m">${mark('moon')}</span><em></em>`;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.swap(); }); document.querySelector('.hud-actions')?.append(b);
    // 우두머리 막대에 붙는 것: 두른 빛, 스며든 빛
    const h = (this.bar = document.createElement('div')); h.className = 'sk-bar'; h.innerHTML = `<div class="sk-hue"><i></i><i></i></div><div class="sk-soak"><u></u><em>스며든 빛</em></div>`; document.querySelector('.hud-boss')?.append(h);
    // 줄타기: 내려오는 빛의 차례
    const l = (this.lane = document.createElement('div')); l.className = 'sk-lane hidden'; l.innerHTML = '<div class="sk-road"><i class="sk-hit"></i></div><div class="sk-pips"></div><p>내려오는 빛에 맞춰 해와 달을 바꿔 드세요</p>'; game.hud.el.append(l);
    const v = (this.veil = document.createElement('div')); v.className = 'sk-veil'; v.innerHTML = '<div><i></i><b></b></div>'; game.hud.el.prepend(v);
    state.light = 1; this._btn(); this.bar.classList.add('hidden');
    for (const e of game.ents.map.values()) this.bind(e);
  }
  dispose() {
    for (const L of [...this.ups.values()]) this._drop(L, true); if (this.fly) this._settle();
    this.closeStage(); state.light = 0; this.game.cam.arena = null; document.body.classList.remove('sky-climb'); this._rope(false);
    for (const o of [this.btn, this.bar, this.lane, this.veil]) o.remove();
    this.group.removeFromParent(); this.bank.dispose(); this.bank.geometry.dispose(); for (const o of [this.foot, this.disc, ...this.waves.map((w) => w.o)]) { o.geometry.dispose(); o.material.dispose(); }
  }
  bind(ent) { if (ent.mid !== 'firsttiger') return; this.ent = ent; if (!this.awake) ent.model.play?.('sleep', 2, { loop: true }); if (this.fly?.mode === 'hang') ent.model.play?.('cling', 2, { loop: true }); if (this.hue) ent.model.setHue?.(this.hue, true, this.split); }
  // 싸우는 동안 들머리는 구름에 닫힌다. 들어올 수는 있다
  walk(x0, z0, x1, z1) { return this.shut && inRoom(DUNGEONS.sky, 1, x0, z0, 0.3) && !inRoom(DUNGEONS.sky, 1, x1, z1, 0.42) ? false : undefined; }
  get shut() { return this.awake && !this.won; }
  _bank(dt) {
    const k = (this.bankK = cl((this.bankK || 0) + (this.shut ? dt : -dt) * 0.9)), b = this.bank; b.visible = k > 0; if (!k) return;
    b.position.y = this.c.y - 4.4 * (1 - ease(k)) + sin(this.t * 0.6) * 0.1;
  }
  push() {}
  layer() {}

  // ---------------------------------------------------------- 빛 바꾸기
  get cd() { return this.ups.has(this.game.ents.me?.id) ? SKY.climbCd : SKY.swapCd; }
  swap() {
    const { ents, sfx, fx } = this.game, me = ents.me; if (!me || state.me.dead || this.cine || this.t - this.swapAt < this.cd) return false;
    this.swapAt = this.t; state.light = other(state.light); this._light(me.id, state.light); this._btn(); net.send({ t: 'light', v: state.light });
    sfx.play(state.light === 1 ? 'skSun' : 'skMoon'); buzz(14, true); this._burst(me, state.light); fx.ring(me.x, me.z, { rad: 2.2, color: HUE[state.light].main, core: '#ffffff', life: 0.34 }); return true;
  }
  _burst(e, h) { const { fx } = this.game; fx.flash(e.x, e.y + 1.1, e.z, { color: HUE[h].main, size: 2.4, life: 0.2 }); fx.glints(e.x, e.y + 1, e.z, { color: HUE[h].edge, n: 8, rad: 0.8, life: 0.6, rise: 1.6 }); }
  _btn() { const b = this.btn, h = state.light; b.classList.toggle('h1', h === 1); b.classList.toggle('h2', h === 2); b.lastChild.textContent = HUE_NAME[h]; }
  _light(id, h) {
    this.lights.set(id, h); const old = this.orbs.get(id); if (old) { if (old.hue === h) return; old.removeFromParent(); }
    const o = token(h, 0.17); this.group.add(o); this.orbs.set(id, o); o.pop = 1;
  }
  // 예고 장판: 내가 같은 빛을 들면 옅어진다
  mark(e, h) { if (e) this.marks.push({ e, h }); }
  drop(m, e) { this.mark(e, m.h); if (!this.fly) return; const o = token(m.h, 0.7); this.group.add(o); this.drops.push({ o, t: 0, dur: m.dur, x: m.x, z: m.z, x0: this.c.x + rnd(-1, 1), z0: this.c.z + rnd(-1, 1), y0: this.c.y + UP + 1 }); }
  // 내 칼이 닿았다. 1 깊이 베었다, 2 같은 빛이라 스며들었다
  cutBy(l, g) {
    const { fx, hud, sfx } = this.game;
    if (l === 1) { this.dullN = 0; return; }
    if (this.t - (this.dullFx || 0) > 0.16) { this.dullFx = this.t; fx.ringBB(g.x, g.y + g.height * 0.55, g.z, { color: HUE[this.hue || 1].edge, size: 2.6, life: 0.22 }); sfx.hit('stone', { gain: 0.35, rate: 1.7 }); }
    if (++this.dullN >= 6 && this.t - (this.dullAt || -9) > 7) { this.dullAt = this.t; this.dullN = 0; hud.toast(`같은 빛은 스며듭니다. ${HUE_NAME[other(state.light)]}의 빛으로 바꿔 베세요!`, 'warn'); this.btn.classList.remove('nudge'); void this.btn.offsetWidth; this.btn.classList.add('nudge'); }
  }

  // ---------------------------------------------------------- 서버의 소식
  on(m) {
    const { fx, sfx, cam, ents, hud } = this.game, me = ents.me, ent = this.ent, mdl = ent?.model, { x, y, z } = this.c;
    if (m.k === 'light') { if (m.id === me?.id) { if (m.no && state.light !== m.v) sfx.play('miss'); state.light = m.v; this._btn(); } const e = ents.get(m.id); if (e && !e.isMe && this.lights.get(m.id) !== m.v) this._burst(e, m.v); this._light(m.id, m.v); return; }
    if (m.k === 'sync') { for (const [id, h] of m.l) this._light(id, h || 1); if (m.st === 'sleep') return; this._begin(); this.won = m.st === 'end'; mdl?.stop?.(); if (m.h) this._coat(m.h, !!m.sp, true); this._gauge(m.n); if (m.st === 'climb') { this.fly = { mode: 'hang', t: 9, y: UP }; mdl?.play?.('cling', 2, { loop: true }); this._rope(true, true); } return; }
    if (!me) return;
    if (m.k === 'intro') { this._begin(); this._light(me.id, state.light); this._intro(m.dur); }
    else if (m.k === 'coat') this._coat(m.h, !!m.sp);
    else if (m.k === 'turn') { this.turnTo = m.h; mdl?.warnHue?.(m.in); this.warnT = m.in; sfx.play(m.h === 1 ? 'skSun' : 'skMoon', { gain: 0.6 }); this.bar.classList.add('turn'); }
    else if (m.k === 'soak') this._soak(ents.get(m.id), m.h);
    else if (m.k === 'gauge') this._gauge(m.n);
    else if (m.k === 'flood') { this._gauge(0); this._clearBig(); sfx.play('skFlood'); this.game.slow(0.4, 0.35); cam.addShake(0.4); cam.punch(4); buzz([40, 30, 80], true); if (ent) { fx.flash(ent.x, y + 3, ent.z, { color: '#ffffff', size: 12, life: 0.3 }); for (let i = 0; i < 4; i++) ents.later(i * 0.1, () => fx.ring(ent.x, ent.z, { rad: 5 + i * 3.5, color: HUE[(i % 2) + 1].main, core: '#ffffff', life: 0.7 })); fx.pillar(ent.x, ent.z, { color: '#fff0c0', rad: 2.6, height: 16, life: 1.2 }); } }
    else if (m.k === 'wave') { const o = waveMesh(m.h); o.position.set(m.x, y, m.z); o.visible = false; this.group.add(o); this.waves.push({ o, x: m.x, z: m.z, h: m.h, at: m.at }); if (this.waves.length === 1) { mdl?.play?.('roar', 1.2); sfx.play('roar'); } }
    else if (m.k === 'sector') { this.sect = { a: m.a, n: m.n, at: m.at, i: 0, t0: serverNow(), fl: 0 }; sfx.play('skSplit'); mdl?.play?.('roar', 1.6); cam.addShake(0.2); hud.center('바닥이 갈라집니다', '들고 있는 빛과 같은 자리로!', ''); }
    else if (m.k === 'eclipse') this._eclipse(m);
    else if (m.k === 'flee') this._flee(m);
    else if (m.k === 'up') this._up(m);
    else if (m.k === 'step') this._stepUp(m);
    else if (m.k === 'top') { const L = this.ups.get(m.id); if (L) { L.top = true; if (L.e.isMe) { sfx.play('clear'); this.lane.classList.add('hidden'); } } }
    else if (m.k === 'snap') this._snap(m);
    else if (m.k === 'down') { const L = this.ups.get(m.id); if (L) this._fall(L, m.x, m.z, m.w); }
    else if (m.k === 'cut') this._cutRope(m);
    else if (m.k === 'back') { this._rope(false); this.fly = { mode: 'fall', t: 0, y: this.fly?.y ?? UP, dur: 0.7, soft: true }; sfx.play('roar'); fx.pillar(x, z, { color: HUE[1].main, rad: 2.6, height: 14, life: 1 }); }
    else if (m.k === 'end') this._end(m);
  }
  _begin() { this.awake = true; state.run && (state.run.boss = 'firsttiger'); this.bar.classList.remove('hidden'); this.game.cam.arena = { far: 2.8, lift: 0.5, wide: 4, solid: () => false }; }
  _coat(h, sp, now) {
    const { fx, sfx } = this.game, e = this.ent, was = this.hue; this.hue = h; this.split = sp; this.warnT = 0; this.bar.classList.remove('turn');
    const [a, b] = this.bar.firstChild.children, k = sp ? other(h) : h; a.innerHTML = mark(h === 1 ? 'sun' : 'moon'); a.className = 'h' + h; b.innerHTML = mark(k === 1 ? 'sun' : 'moon'); b.className = 'h' + k; this.bar.classList.toggle('split', sp);
    e?.model.setHue?.(h, now, sp); const u = this.foot.material.uniforms; u.a.value.copy(col(h)); u.b.value.copy(col(k)); u.ha.value = h; u.hb.value = k;
    if (now || !e || was === h && !sp) return;
    sfx.play(h === 1 ? 'skSun' : 'skMoon'); fx.ring(e.x, e.z, { rad: 7, color: HUE[h].main, core: '#ffffff', life: 0.6 }); fx.flash(e.x, e.y + 2.4, e.z, { color: HUE[h].main, size: 7, life: 0.24 }); fx.glints(e.x, e.y + 2, e.z, { color: HUE[h].edge, n: 18, rad: 2.6, life: 0.9, rise: 2 });
    if (sp && !this.toldSplit) { this.toldSplit = true; this.game.hud.center('앞과 뒤의 빛이 다릅니다', '선 자리의 빛과 반대로 드세요', 'red'); }
  }
  _gauge(n) { this.gauge = n; const s = this.bar.lastChild; s.firstChild.style.transform = `scaleX(${n / SKY.full})`; s.classList.toggle('hot', n > 75); }
  _soak(e, h) {
    if (!e) return; const { fx, sfx, hud } = this.game, y = e.y + 1.1;
    fx.ringBB(e.x, y, e.z, { color: HUE[h].edge, size: 2.6, life: 0.24 }); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; fx.sparks(e.x + sin(a) * 1.5, y + rnd(-0.4, 0.6), e.z + cos(a) * 1.5, { color: HUE[h].main, n: 1, speed: 4, dir: [-sin(a), -cos(a)], life: 0.3, gravity: 0 }); }
    if (!e.isMe) return; sfx.play('skSoak'); buzz(12, true); hud.damage(e, 0, 'soak h' + h); this.btn.classList.remove('ate'); void this.btn.offsetWidth; this.btn.classList.add('ate');
  }
  _eclipse(m) {
    const { sfx, cam } = this.game, h = m.h, { x, y, z } = this.c; this._clearBig(); const big = token(h, 3), small = token(other(h), 3); this.group.add(big, small);
    this.ecl = { h, at: m.at, t0: serverNow(), big, small, y: y + 9.4, x, z }; this.veil.className = 'sk-veil on h' + h; this.veil.querySelector('i').innerHTML = mark(h === 1 ? 'sun' : 'moon'); this.veil.querySelector('b').textContent = `${HUE_NAME[h]}의 빛을 드세요!`;
    sfx.play('skDark'); cam.addShake(0.3); this.ent?.model.play?.('roar', 2); buzz([50, 50, 50], true);
  }
  _clearBig() { for (const w of this.waves) { w.o.removeFromParent(); w.o.geometry.dispose(); w.o.material.dispose(); } this.waves.length = 0; this.sect = null; this.disc.visible = false; if (this.ecl) { this.ecl.big.removeFromParent(); this.ecl.small.removeFromParent(); this.ecl = null; this.veil.className = 'sk-veil'; } }

  // ---------------------------------------------------------- 줄타기
  _rope(on, now) {
    if (this.rope) { this.rope.group.removeFromParent(); this.rope.dispose?.(); this.rope = null; }
    if (!on) return; const r = (this.rope = createProp('rope_ok')); r.group.position.set(this.c.x, this.c.y, this.c.z); r.setState?.('', now, this.game, { x: this.c.x, y: this.c.y, z: this.c.z }); this.group.add(r.group);
  }
  _flee(m) {
    const { sfx, ents, hud } = this.game, e = this.ent; this._clearBig(); this._gauge(0); if (e) { cancelMonsterAttack(this.game, e); clearHazards(this.game, e.id); }
    hud.center('첫 범이 달아납니다!', '내려오는 줄을 잘 보고 잡으세요', 'gold'); this._rope(true); sfx.play('roar'); this.fly = { mode: 'up', t: 0, y: 0, wait: 0.7, dur: 1.5 }; e?.model.play?.('windup', 0.7, { attack: 2 });
    this.game.cam.arena = { far: 3.4, lift: 1.6, wide: 8, solid: () => false }; this.foot.visible = false; void m; ents.later(0.7, () => sfx.play('swingBig'));
  }
  _up(m) {
    const { ents, sfx, cam } = this.game, e = ents.get(m.id); if (!e) return; const L = { e, id: m.id, x: m.x, z: m.z, r: m.r, seq: m.seq, at: m.at, i: 0, n: 0, h: 0, y0: this.c.y, t: 0, slip: 0, x0: e.x, z0: e.z, toks: [] };
    this.ups.set(m.id, L); e.leap = true; e.leapY = this.c.y; e.tx = m.x; e.tz = m.z; e.fvx = e.fvz = e.hy = e.hvy = 0; e.model.stop?.(); e.model.climbT = 0; e.model.play?.('climb', 1, { loop: true });
    // 줄을 따라 내려오는 빛
    m.seq.forEach((h, i) => { const o = token(h, 0.36); o.visible = false; this.group.add(o); L.toks.push(o); });
    if (!e.isMe) return;
    const p = this.game.player; p.cancelChannel(); p.attackHeld = false; p.target = null; sfx.play('clench'); buzz(24, true); L.cy = cam.yaw; document.body.classList.add('sky-climb');
    this.lane.classList.remove('hidden'); const road = this.lane.firstChild; for (const o of [...road.querySelectorAll('.sk-n')]) o.remove(); L.els = m.seq.map((h) => { const s = document.createElement('span'); s.className = 'sk-n h' + h; s.innerHTML = mark(h === 1 ? 'sun' : 'moon'); road.append(s); return s; });
    this.lane.children[1].innerHTML = '<i></i>'.repeat(C.need);
  }
  _stepUp(m) {
    const L = this.ups.get(m.id); if (!L) return; const { fx, sfx, cam } = this.game, e = L.e, h = L.seq[m.i]; L.i = m.i + 1; L.n = m.n; const o = L.toks[m.i]; if (o) o.visible = false;
    if (m.ok) { fx.ringBB(e.x, e.y + 2, e.z, { color: HUE[h].edge, size: 2.4, life: 0.26 }); fx.glints(e.x, e.y + 1.8, e.z, { color: HUE[h].main, n: 8, rad: 0.6, life: 0.6, rise: 2.4 }); } else { L.slip = 1; fx.sparks(e.x, e.y + 1.6, e.z, { color: '#ff6a4a', n: 8, speed: 4, life: 0.3 }); }
    if (!e.isMe) return; L.els[m.i]?.classList.add(m.ok ? 'ok' : 'no'); [...this.lane.children[1].children].forEach((p, i) => p.classList.toggle('on', i < m.n));
    const hit = this.lane.querySelector('.sk-hit'); hit.className = 'sk-hit'; void hit.offsetWidth; hit.classList.add(m.ok ? 'ok' : 'no'); if (m.ok) sfx.play('skStep', { rate: 1 + m.n * 0.09 }); else { sfx.play('skSlip'); cam.addShake(0.3); buzz(60, true); }
  }
  // 떨어진다. w: slip 놓쳤다, down 내려온다
  _fall(L, x, z, w) { if (L.fall) return; L.fall = { t: 0, y: L.e.leapY - this.c.y, x: L.e.x, z: L.e.z, x1: x, z1: z, dur: w === 'slip' ? 0.62 : 0.5 }; L.e.model.stop?.(); L.e.model.climbT = null; L.e.model.play?.(w === 'slip' ? 'tumble' : 'hop', L.fall.dur); for (const o of L.toks) o.removeFromParent(); L.toks = []; if (L.e.isMe) this.lane.classList.add('hidden'); }
  _drop(L, hard) {
    const e = L.e, { fx, sfx, cam } = this.game; this.ups.delete(L.id); for (const o of L.toks) o.removeFromParent(); e.leap = null; e.leapY = undefined; e.model.climbT = null; e.model.stop?.(); e.stepX = e.x; e.stepZ = e.z; e.tx = e.x; e.tz = e.z;
    if (!e.isMe) return; document.body.classList.remove('sky-climb'); this.lane.classList.add('hidden'); if (!this.cine) { cam.free = null; } cam.pitch = max(0.2, cam.pitch); if (hard) return;
    Object.assign(state.me, { x: e.x, z: e.z, r: e.r }); this.game.player.lastSent = { x: e.x, z: e.z, r: e.r, m: 0 }; fx.dust(e.x, e.y, e.z, { n: 10, size: 0.7, speed: 3, ring: 0.5 }); sfx.play('thud'); cam.addShake(0.3); buzz(40, true);
  }
  _snap(m) {
    const { ents, fx, sfx, cam } = this.game, e = ents.get(m.id), y = this.c.y; sfx.play('skSnap'); fx.shards(m.x, y + 3.4, m.z, { color: '#7a6240', color2: '#cbb48a', n: 26, speed: 5, size: 0.3, gravity: 12, life: 1.2 }); fx.puffs(m.x, y + 3, m.z, { ...DARK, n: 10, speed: 2.6, size: 1.2, life: 0.9, up: 0.6 });
    if (!e) return; this.ups.set(m.id, { e, id: m.id, x: e.x, z: e.z, r: e.r, seq: [], toks: [], n: 0, h: 0, t: 0, slip: 0, x0: e.x, z0: e.z, snap: true }); e.leap = true; e.leapY = y; e.model.play?.('climb', 1, { loop: true }); if (e.isMe) { cam.addShake(0.3); buzz([30, 40, 90], true); this.game.hud.center('썩은 줄이었습니다!', '금빛 보푸라기가 이는 줄을 찾으세요', 'red'); }
  }
  _cutRope(m) {
    const { ents, fx, sfx, cam } = this.game, L = this.ups.get(m.id), e = L?.e || ents.get(m.id), { x, y, z } = this.c; this.cutT = 0.34;
    if (L) L.leapTo = { t: 0, x: L.e.x, z: L.e.z, y: L.e.leapY - y };
    sfx.play('swingBig'); if (e) e.model.play?.('hop', 0.5);
    ents.later(0.34, () => { this._rope(false); sfx.play('skSnap'); sfx.play('titanCry'); cam.addShake(0.4); this.game.slow(0.3, 0.3); const yy = y + UP + 2.6; fx.slash(x, yy - 1, z, (e?.r || 0), { range: 5, angle: 170, color: '#ffffff', core: '#fff6d8', edge: HUE[state.light || 1].main, life: 0.3, width: 0.5, height: 1 }); fx.flash(x, yy, z, { color: '#ffffff', size: 8, life: 0.25 }); fx.shards(x, yy, z, { color: '#e0c078', color2: '#8a6a3c', n: 24, speed: 7, size: 0.32, gravity: 10, life: 1.4 });
      this.fly = { mode: 'fall', t: 0, y: this.fly?.y ?? UP, dur: max(0.3, m.in - 0.34) }; });
  }
  // 줄에 매달렸거나 떨어지는 범
  _tiger(dt) {
    const F = this.fly, e = this.ent; if (!F || !e) return; const { x, y, z } = this.c, { fx } = this.game; F.t += dt; e.leap = true;
    if (F.mode === 'up') {
      const u = cl((F.t - F.wait) / F.dur), k = ease(cl(F.t / 0.5)); e.x = e.tx = lerp(e.x, x, k); e.z = e.tz = lerp(e.z, z, k); e.r = e.tr = e.r + angleDiff(0, e.r) * k; if (u > 0) { if (!F.go) { F.go = 1; e.model.play?.('cling', 2, { loop: true }); fx.dust(x, y, z, { n: 18, size: 1.4, speed: 6, ring: 2 }); this.game.cam.addShake(0.3); } F.y = UP * (1 - (1 - u) ** 1.7); e.pitch = -PI / 2 * ease(cl(u * 3)); e.model.climbT = F.y * 1.5; }
      if (u >= 1) { F.mode = 'hang'; F.t = 0; }
    } else if (F.mode === 'hang') { F.y = UP + sin(this.t * 1.1) * 0.35; e.pitch = -PI / 2 + sin(this.t * 1.7) * 0.05; e.x = e.tx = x + sin(this.t * 0.9) * 0.3; e.z = e.tz = z; e.r = 0; e.model.climbT = undefined; }
    else { const u = cl(F.t / F.dur); F.y = lerp(F.y0 ??= F.y, 0, u * u); e.pitch = F.soft ? -PI / 2 * (1 - ease(u)) : lerp(-PI / 2, -PI * 1.02, ease(cl(u * 1.3))); e.model.climbT = F.soft ? undefined : this.t * 22; if (u >= 1) { this._settle(); this._crash(F.soft); return; } }
    e.leapY = y + F.y;
  }
  _settle() { const e = this.ent; this.fly = null; if (!e) return; e.leap = null; e.leapY = undefined; e.pitch = 0; e.model.climbT = undefined; e.model.stop?.(); e.stepX = e.x; e.stepZ = e.z; }
  _crash(soft) {
    const { fx, sfx, cam, ents } = this.game, { x, y, z } = this.c; sfx.play('crash'); cam.addShake(soft ? 0.4 : 0.8); buzz(soft ? 40 : [90, 30, 60], true); this.game.cam.arena = { far: 2.8, lift: 0.5, wide: 4, solid: () => false }; if (!soft) { cam.punch(6); this.game.slow(0.4, 0.3); sfx.play('titanStep'); }
    for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; fx.puffs(x + sin(a) * 2, y + 0.4, z + cos(a) * 2, { color: '#ffe6d0', color2: '#ffffff', n: 2, speed: 7, size: rnd(1.2, 2.2), life: rnd(0.7, 1.2), up: 1, rad: 0.8 }); } fx.crack(x, z, { rad: 7, color: '#ffb060', dark: '#5a3a3a', life: 3 }); for (let i = 0; i < 3; i++) ents.later(i * 0.1, () => fx.ring(x, z, { rad: 7 + i * 4, color: i % 2 ? HUE[2].main : HUE[1].main, life: 0.7 }));
    fx.shards(x, y + 0.5, z, { color: '#c8a88c', color2: '#fff0dc', n: 26, speed: 12, size: 0.42, gravity: 17, life: 1.1 });
  }
  _climbers(dt) {
    const now = serverNow(), { cam } = this.game, y0 = this.c.y;
    for (const L of [...this.ups.values()]) {
      const e = L.e; if (this.game.ents.get(L.id) !== e) { this.ups.delete(L.id); for (const o of L.toks) o.removeFromParent(); continue; }
      if (e.dead) { this._drop(L, true); continue; }
      L.t += dt;
      if (L.snap) { const u = L.t / 0.7; e.leapY = y0 + (u < 0.62 ? ease(u / 0.62) * 2.4 : 2.4 * (1 - ((u - 0.62) / 0.38) ** 2)); e.model.climbT = e.leapY * 5; if (u > 0.62 && !L.fell) { L.fell = 1; e.model.climbT = null; e.model.play?.('tumble', 0.4); } if (u >= 1) this._drop(L); continue; }
      const F = L.fall;
      if (F) { F.t += dt; const u = cl(F.t / F.dur); e.x = e.tx = lerp(F.x, F.x1, u); e.z = e.tz = lerp(F.z, F.z1, u); e.leapY = y0 + F.y * (1 - u * u); if (e.isMe) cam.free = this._cam(L, u); if (u >= 1) this._drop(L); continue; }
      const J = L.leapTo;
      if (J) { J.t += dt; const a = cl(J.t / 0.34), b = cl((J.t - 0.45) / 0.75), tx = this.c.x + sin(L.r + PI) * 2.6, tz = this.c.z + cos(L.r + PI) * 2.6, k = b > 0 ? 1 - ease(b) : ease(a); e.x = e.tx = lerp(J.x, tx, k); e.z = e.tz = lerp(J.z, tz, k); e.leapY = y0 + (b > 0 ? lerp(UP + 1, 0, b * b) : lerp(J.y, UP + 1, sin(a * PI / 2))); if (e.isMe) cam.free = this._cam(L, b); continue; }
      const want = 1 + (L.n / C.need) * (C.h - 1); L.slip = max(0, L.slip - dt * 1.7); L.h += (want - L.h) * min(1, dt * 4); const k = ease(cl(L.t / 0.3)), h = max(0.2, L.h - sin(L.slip * PI) * 0.7);
      e.x = e.tx = lerp(L.x0, L.x + sin(L.r) * 0.36, k); e.z = e.tz = lerp(L.z0, L.z + cos(L.r) * 0.36, k); e.r = e.tr = e.r + angleDiff(L.r, e.r) * min(1, dt * 12); e.leapY = y0 + h; e.model.climbT = h * 5.2 + sin(this.t * 1.5) * 0.12;
      const rx = L.x + sin(L.r) * 0.7, rz = L.z + cos(L.r) * 0.7, cm = this.game.world.camera;
      L.toks.forEach((o, i) => { if (i < L.i) { o.visible = false; return; } const s = (L.at + i * C.every * 1000 - now) / 1000; o.visible = !L.top && s < 2.6 && s > -0.25; if (!o.visible) return; o.position.set(rx, e.leapY + 2.05 + max(0, s) * 3.1, rz); o.face(cm, this.t); o.scale.setScalar(0.36 * (s < 0 ? 1 + s * -2 : 1)); });
      if (!e.isMe) continue;
      cam.free = this._cam(L, 0); const W = this.lane.firstChild.clientWidth || 300;
      L.els?.forEach((s, i) => { const q = (L.at + i * C.every * 1000 - now) / 1000; s.style.visibility = q < 2.9 && q > -0.5 && !L.top ? '' : 'hidden'; s.style.transform = `translate3d(${(max(-0.02, q) / 2.9 * (W - 50)).toFixed(1)}px,-50%,0)`; });
      // 자동사냥을 켜 두면 웬만큼은 알아서 맞춘다
      if (state.auto && !L.top && L.i < L.seq.length) { const q = (L.at + L.i * C.every * 1000 - now) / 1000; if (q < 0.45 && L.autoI !== L.i) { L.autoI = L.i; if (state.light !== L.seq[L.i] && Math.random() < 0.86) this.swap(); } }
    }
  }
  // 줄을 타는 나를 뒤에서 본다. 너머로 매달린 범이 보인다
  _cam(L, u) { const e = L.e, k = ease(cl(u)), y = e.leapY; return { yaw: L.r - 0.24 * (1 - k), pitch: lerp(-0.13, 0.26, k), dist: lerp(7.4, 9.5, k), x: e.x + sin(L.r) * 1.8 * (1 - k), y: y + lerp(2.5, 1.7, k), z: e.z + cos(L.r) * 1.8 * (1 - k), fov: 58 }; }

  // ---------------------------------------------------------- 장면
  _intro(dur) {
    const { ents, sfx, cam, fx, hud } = this.game, me = ents.me, e = this.ent; if (!e || !me) return; const y = this.c.y, bx = e.x, bz = e.z, er = e.r, back = atan2(bx - me.x, bz - me.z), F = (d) => [bx + sin(er) * d, bz + cos(er) * d];
    this.introEnd = serverNow() + dur * 1000;      // 느린 기기에서도 싸움이 시작되면 장면을 끝낸다
    e.model.play?.('sleep', 2, { loop: true }); sfx.play('skDark');
    ents.later(1.7, () => { e.model.play?.('windup', 1.6, { attack: 2 }); sfx.play('titanStep'); cam.addShake(0.2); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; fx.puffs(bx + sin(a) * 2.4, y + 0.4, bz + cos(a) * 2.4, { ...DARK, n: 2, speed: 3, size: 1.6, life: 1.1, up: 1.4 }); } });
    ents.later(3.2, () => { e.model.play?.('roar', 1.9); sfx.play('roar'); sfx.play('titanCry'); cam.addShake(0.6); buzz([80, 40, 120], true); for (let i = 0; i < 4; i++) ents.later(i * 0.16, () => fx.ring(bx, bz, { rad: 6 + i * 4, color: i % 2 ? HUE[2].main : HUE[1].main, life: 0.8 })); });
    this._play([
      { sec: 1.7, cam: (t) => cut(back + 0.1 - t * 0.03, 0.05, 11 - t * 0.6, lerp(me.x, bx, 0.45), y + 2.6, lerp(me.z, bz, 0.45), 50) },
      { sec: 1.5, cam: (t) => { const [x, z] = F(3.6); return cut(er + PI + 0.5 - t * 0.08, 0.04, 9.4 - t * 0.7, x, y + 2.3 + t * 0.3, z, 40); } },
      { sec: max(1.4, dur - 3.3), on: () => this._card('첫 범', '하늘에서 떨어진 자'), cam: (t) => { const [x, z] = F(1); return cut(er + PI - 0.4 + t * 0.06, -0.12, 11 - t * 0.5, x, y + 3.1, z, 48); } },
    ], () => { cam.yaw = back; cam.pitch = 0.34; hud.bossLine('첫 범이 두른 빛을 보고, 반대되는 빛으로 베세요!'); });
  }
  _end(m) {
    this.won = true;
    const { ents, sfx, cam, fx, hud } = this.game, y = this.c.y, x = m.x, z = m.z, me = ents.me, a = me ? atan2(x - me.x, z - me.z) : 0; this._clearBig(); if (this.fly) this._settle(); for (const L of [...this.ups.values()]) this._drop(L, true); this._rope(false); this.foot.visible = false; this.bar.classList.add('hidden'); this.btn.classList.add('hidden'); this.st = 'end';
    const sun = token(1, 0.1), moon = token(2, 0.1); this.group.add(sun, moon); this.rise = { sun, moon, t: 0, x, z, a };
    for (let i = 0; i < 16; i++) ents.later(0.5 + i * 0.16, () => fx.puffs(x + rnd(-2, 2), y + 0.8 + i * 0.1, z + rnd(-2, 2), { ...DARK, n: 2, speed: 1.2, size: 1.8, life: 1.7, up: 2.8, rad: 1 }));
    ents.later(1.2, () => { if (this.cine?.i === 0) this._card('“…배가, 고팠을 뿐인데.”', '첫 범'); else hud.bossLine('첫 범: “…배가, 고팠을 뿐인데.”'); }); ents.later(2.6, () => { sfx.play('titanSong'); fx.pillar(x, z, { color: '#fff0c8', rad: 2.4, height: 20, life: 2 }); });
    ents.later(4.4, () => { for (let i = 0; i < 26; i++) { const q = rnd(0, TAU), r = rnd(2, 20); fx.glints(x + sin(q) * r, y + rnd(0.5, 5), z + cos(q) * r, { color: i % 2 ? HUE[1].edge : HUE[2].edge, n: 2, rad: 1, life: 2, size: 0.4, rise: 1.4 }); } });
    this._play([
      { sec: m.dur * 0.36, cam: (t) => cut(a + 0.7 + t * 0.06, 0.2, 11 - t * 0.5, x, y + 1.3, z, 44) },
      { sec: m.dur * 0.6, on: () => this._card('해와 달이 제자리로 돌아갑니다', '하늘 마루의 어둠이 걷혔습니다'), cam: (t) => cut(a + 0.18 - t * 0.02, -0.16 - t * 0.02, 17 + t * 0.5, x, y + 4.2 + t * 1.1, z, 52) },
    ], () => { cam.pitch = 0.3; });
  }

  // ---------------------------------------------------------- 자동사냥: 빛을 알맞게 바꾸고, 줄이 내려오면 성한 줄을 찾아 오른다
  auto(p, out) {
    const { ents } = this.game, me = ents.me, e = this.ent; if (!me) return false; if (me.leap || this.cine) return true;
    const now = serverNow(); let want = 0;
    if (this.fly && this.fly.mode !== 'fall') {
      let best = null; for (const o of ents.props) if (o.mid === 'rope_ok' && o.usable) best = o;
      if (p.dodgeDanger()) return true;
      if (best) { if (p.interactTarget?.ent === best && !p.busy()) { if (this.t - (this.askT || 0) > 0.6) { this.askT = this.t; p.interact(); } return true; } const dx = best.x - me.x, dz = best.z - me.z, d = hypot(dx, dz) || 1; out.move = [dx / d, dz / d]; }
      return true;
    }
    for (const w of this.waves) { const s = (w.at - now) / 1000 + (hypot(me.x - w.x, me.z - w.z) - 0.8) / SKY.wave.speed; if (s > -0.12 && s < 0.5) want = w.h; }
    if (this.sect && this.sect.at[this.sect.i] - now < 700) want = sectorHue(this.sect.a, this.sect.n, me.x - this.c.x, me.z - this.c.z, this.sect.i);
    if (this.ecl && this.ecl.at - now < 900) want = this.ecl.h;
    if (!want && e && this.hue && !(e.brokenUntil > ents.clock)) { const behind = this.split && abs(angleDiff(atan2(me.x - e.x, me.z - e.z), e.r)) > PI / 2; want = other(behind ? other(this.hue) : this.hue); }
    if (want && want !== state.light) { if (this.want !== want) { this.want = want; this.wantAt = this.t; } if (this.t - this.wantAt > 0.24) this.swap(); }
    if (e) p.autoAnchor = { x: this.c.x, z: this.c.z };
    return false;
  }

  // ---------------------------------------------------------- 매 프레임
  update(dt) {
    this.t += dt; const { ents, fx, sfx, cam, world } = this.game, me = ents.me, e = this.ent, now = serverNow(), cm = world.camera, { x, y, z } = this.c; if (!me) return;
    if (this.introEnd && now > this.introEnd) { this.introEnd = 0; if (this.cine) this._cineEnd(); }
    this.btn.firstChild.style.setProperty('--p', cl(1 - (this.t - this.swapAt) / this.cd).toFixed(3));
    this._bank(dt); this._tiger(dt); if (this.ups.size) this._climbers(dt); this.rope?.update?.(dt);
    // 사람마다 곁에 뜬 빛
    for (const [id, o] of this.orbs) { const p = ents.get(id); if (!p || p.dead || p.kind !== 'p') { if (!p) { o.removeFromParent(); this.orbs.delete(id); this.lights.delete(id); } else o.visible = false; continue; } o.visible = !(this.cine && this.cine.i > 0); o.pop = max(0, o.pop - dt * 3); const a = this.t * 1.5 + id, r = 0.62; o.position.set(p.x + sin(a) * r, p.y + 1.75 + sin(this.t * 2.3 + id) * 0.08, p.z + cos(a) * r); o.scale.setScalar(0.17 * (1 + o.pop * 1.6)); o.face(cm, this.t); }
    // 범의 발밑
    const f = this.foot, on = e && !e.dead && this.hue && !this.fly && !this.cine && !(e.brokenUntil > ents.clock); f.visible = !!on; if (on) { const u = f.material.uniforms, s = e.radius + 2.1; f.position.set(e.x, y + 0.11, e.z); f.rotation.y = e.r; f.scale.set(s, 1, s); u.t.value += dt; u.k.value = min(0.92, u.k.value + dt * 3); u.warn.value = this.warnT > 0 ? 1 : 0; } else f.material.uniforms.k.value = 0;
    if (this.warnT > 0) this.warnT -= dt;
    // 내 빛에 맞춰 옅어지는 장판
    if (this.marks.length) { this.marks = this.marks.filter((m) => !m.e.dead && m.e.obj?.parent !== null); for (const m of this.marks) m.e.dim = m.h === state.light ? 0.42 : 1; }
    for (const d of [...this.drops]) { d.t += dt; const u = cl(d.t / d.dur); d.o.position.set(lerp(d.x0, d.x, u), lerp(d.y0, y + 0.6, u * u), lerp(d.z0, d.z, u)); d.o.face(cm, this.t * 6); if (u >= 1) { d.o.removeFromParent(); this.drops.splice(this.drops.indexOf(d), 1); } }
    // 물결
    for (const w of [...this.waves]) {
      const s = (now - w.at) / 1000, u = w.o.material.uniforms, r = s * SKY.wave.speed; u.t.value += dt; u.soft.value = w.h === state.light ? 1 : 0;
      if (s < 0) { w.o.visible = s > -0.5; u.r.value = 2.4 * (1 + s * 2) + 0.4; u.k.value = 0.7; continue; }
      if (!w.go) { w.go = 1; sfx.play('gale'); cam.addShake(0.16); fx.ring(w.x, w.z, { rad: 6, color: HUE[w.h].main, life: 0.4 }); }
      w.o.visible = true; u.r.value = r + SKY.wave.thick * 0.4; u.k.value = cl((SKY.wave.far - r) / 5); if (r > SKY.wave.far) { w.o.removeFromParent(); w.o.geometry.dispose(); w.o.material.dispose(); this.waves.splice(this.waves.indexOf(w), 1); }
    }
    // 갈라진 바닥, 빛 삼키기
    const S = this.sect, E = this.ecl, D = this.disc, U = D.material.uniforms; U.mine.value = state.light; U.t.value += dt; U.flash.value = max(0, U.flash.value - dt * 3.4);
    if (S) {
      D.visible = true; U.a0.value = S.a; U.n.value = S.n; if (S.i < S.at.length) { const from = S.i ? S.at[S.i - 1] + 220 : S.t0; U.flip.value = S.i && now < from ? S.i - 1 : S.i; U.prog.value = cl((now - from) / (S.at[S.i] - from)); U.k.value = min(0.86, (now - S.t0) / 300);
        if (now >= S.at[S.i]) { U.flash.value = 1; this._boom(S); S.i++; S.end = now + 320; } } else { U.k.value = cl((S.end - now) / 320); if (now > S.end) { this.sect = null; D.visible = false; } }
    } else if (E) {
      D.visible = true; const u = cl((now - E.t0) / (E.at - E.t0)); U.n.value = 1; U.flip.value = E.h - 1; U.a0.value = 0; U.prog.value = u; U.k.value = min(0.6, (now - E.t0) / 500) * (E.done ? cl(1 - (now - E.at) / 400) : 1);
      const g = 6.4 * (1 - ease(u)); E.big.position.set(x - cos(cam.yaw) * g, E.y, z + sin(cam.yaw) * g); E.small.position.set(x + cos(cam.yaw) * g, E.y, z - sin(cam.yaw) * g); E.big.scale.setScalar(3 + u * 1.5); E.small.scale.setScalar(max(0.01, 3 * (1 - ease(cl(u * 1.15 - 0.1))))); for (const o of [E.big, E.small]) o.face(cm, this.t); this.veil.style.setProperty('--p', u.toFixed(3)); this.veil.classList.toggle('good', state.light === E.h);
      if (!E.done && now >= E.at) { E.done = 1; U.flash.value = 1; sfx.play('boom'); sfx.play('skFlood'); cam.addShake(0.6); fx.ring(x, z, { rad: this.R, color: HUE[E.h].main, core: '#ffffff', life: 0.8 }); fx.pillar(x, z, { color: HUE[E.h].main, rad: 4, height: 20, life: 1 }); this.veil.classList.add('hit'); }
      if (now > E.at + 420) this._clearBig();
    }
    // 끝: 해와 달이 범의 몸을 떠나 하늘로 오른다
    const r = this.rise; if (r) { r.t += dt; const u = cl((r.t - 1.8) / 3.8), k = ease(u), w = 1.2 + 10 * k; for (const [o, s] of [[r.sun, 1], [r.moon, -1]]) { const q = r.a + PI / 2 + r.t * 0.9 * (1 - k); o.visible = u > 0 && r.t < 9; o.position.set(r.x + sin(q) * s * w, y + 1.5 + 17 * k, r.z + cos(q) * s * w); o.scale.setScalar(0.4 + 2.6 * k); o.face(cm, this.t); if (u > 0 && u < 1 && Math.random() < dt * 24) fx.glints(o.position.x, o.position.y, o.position.z, { color: HUE[o.hue].edge, n: 2, rad: 0.8, life: 1.1, rise: -0.6 }); } }
    this._cineStep(dt);
  }
  _boom(S) {
    const { fx, sfx, cam } = this.game, { x, y, z } = this.c; sfx.play('boom'); cam.addShake(0.42); for (let i = 0; i < S.n * 5; i++) { const a = S.a + ((i + 0.5) / (S.n * 5)) * TAU, h = sectorHue(S.a, S.n, sin(a), cos(a), S.i), r = rnd(8, 26); fx.puffs(x + sin(a) * r, y + 0.5, z + cos(a) * r, { color: HUE[h].main, color2: HUE[h].core, n: 4, speed: 3, size: 1.6, life: 0.6, up: 3, rad: 1.6 }); fx.sparks(x + sin(a) * r, y + 0.6, z + cos(a) * r, { color: HUE[h].edge, n: 6, speed: 8, life: 0.5 }); }
  }
  map() {}
}

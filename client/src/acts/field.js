// 들판에서 몸으로 푸는 놀이: 몰이, 이고 걷기, 숨바꼭질, 소리 찾기, 달리기 시합, 받기, 몸짓 극, 남의 기억 속 걷기.
//   나오는 사람과 짐승, 물건은 내 화면에만 있다(동료의 이야기 장면과 같다). 서버는 끝났을 때 걸린 시간과 선 자리만 본다
import * as THREE from 'three';
import { STAGES, RECALLS } from '@shared/acts.js';
import { EMOTE } from '@shared/emotes.js';
import { DODGE } from '@shared/constants.js';
import { angleDiff } from '@shared/noise.js';
import { josa } from '@shared/josa.js';
import { state } from '../state.js';
import { h } from '../ui/dom.js';
import { uiIcon } from '../ui/icons.js';
import { emotePic } from '../ui/portrait.js';
import { placeBubble } from '../ui/bubble.js';
import { createCharacter } from '../models/character.js';
import { tameBeast } from '../models/friendbeast.js';
import { createForm } from '../models/monster.js';
import { whenMonster } from '../models/bank.js';
import { createHen } from '../townlife.js';
import { Builder, baseMaterial, addOutline, strHash } from '../models/util.js';
import { groundAt } from '../engine/terrain.js';
import { buzz } from '../impact.js';

const PI = Math.PI, TAU = PI * 2, rand = (a, b) => a + Math.random() * (b - a), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), dist = (a, x, z) => Math.hypot(a.x - x, a.z - z);
const _v = new THREE.Vector3();
const cache = new Map();
function part(key, make) { let g = cache.get(key); if (!g) { const B = new Builder(); make(B); cache.set(key, (g = B.build())); } const m = new THREE.Mesh(g, baseMaterial()); m.castShadow = m.receiveShadow = true; addOutline(m); return m; }

// ---------------------------------------------------------------- 물건
const THINGS = {
  flag: (c = '#e2503a') => part('flag' + c, (B) => { B.tube([0, 0, 0], [0, 3.1, 0], 0.045, 0.035, 7, '#8a5a34'); B.prism([[0, 0], [1.05, -0.2], [0.72, -0.42], [1.05, -0.66], [0, -0.82]], 0.03, c, { pos: [0.03, 3.02, 0] }); B.orb(0.08, '#ffd76a', { pos: [0, 3.14, 0] }, 8, 6); }),
  jar: () => part('jar', (B) => { B.lathe([[0.13, 0], [0.26, 0.12], [0.3, 0.3], [0.24, 0.46], [0.16, 0.52], [0.19, 0.57]], 18, '#8a4a34'); B.lathe([[0, 0.5], [0.16, 0.5]], 14, '#6fc4e8'); B.cyl(0.17, 0.17, 0.06, 14, '#f0dcae', { pos: [0, -0.03, 0] }); }),
  onggi: () => part('onggi', (B) => { B.lathe([[0.34, 0], [0.62, 0.3], [0.72, 0.72], [0.6, 1.12], [0.44, 1.26], [0.48, 1.34]], 20, '#6d3b2c'); B.lathe([[0, 1.5], [0.2, 1.47], [0.52, 1.36], [0.52, 1.32]], 18, '#8a503a'); B.orb(0.08, '#8a503a', { pos: [0, 1.54, 0] }, 8, 6); }),
  hay: () => part('hay', (B) => { B.lathe([[1.0, 0], [1.02, 0.5], [0.86, 1.05], [0.5, 1.52], [0.1, 1.86]], 16, '#e2b95c'); B.cyl(0.98, 1.0, 0.1, 16, '#b58a3a', { pos: [0, 0.62, 0] }); B.tube([0, 1.7, 0], [0.05, 2.15, 0], 0.09, 0.02, 6, '#c99a44'); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; B.tube([Math.sin(a) * 1.0, 0.1, Math.cos(a) * 1.0], [Math.sin(a) * 1.2, 0.02, Math.cos(a) * 1.2], 0.03, 0.01, 4, '#f0cf7a'); } }),
  bush: () => part('bush', (B) => { for (const [x, y, z, r, c] of [[0, 0.55, 0, 0.72, '#4f9150'], [0.62, 0.4, 0.2, 0.5, '#5fa45a'], [-0.6, 0.42, -0.1, 0.54, '#478648'], [0.1, 0.5, -0.55, 0.52, '#5a9c56'], [-0.2, 0.42, 0.6, 0.48, '#6bb062']]) B.orb(r, c, { pos: [x, y, z], scale: [1, 0.86, 1] }, 12, 8); for (const [x, y, z] of [[0.5, 0.86, 0.36], [-0.44, 0.9, 0.3], [0.1, 1.18, 0.1], [-0.6, 0.66, 0.44]]) B.orb(0.07, '#ff8fa8', { pos: [x, y, z] }, 6, 5); }),
  crate: () => part('crate', (B) => { B.box(1.2, 0.9, 1.0, '#b98450', { pos: [0, 0.45, 0] }); for (const y of [0.12, 0.78]) B.box(1.28, 0.12, 1.08, '#8a5c34', { pos: [0, y, 0] }); for (const x of [-0.56, 0.56]) B.box(0.12, 0.9, 1.08, '#8a5c34', { pos: [x, 0.45, 0] }); B.box(0.9, 0.5, 0.8, '#d9a868', { pos: [0.1, 1.15, 0], rot: [0, 0.3, 0] }); }),
  post: () => part('post', (B) => { B.tube([0, 0, 0], [0, 0.92, 0], 0.07, 0.06, 7, '#a9713f'); B.orb(0.075, '#c98d54', { pos: [0, 0.93, 0] }, 8, 5); }),
  rail: () => part('rail', (B) => { for (const y of [0.38, 0.7]) B.tube([-0.5, y, 0], [0.5, y, 0], 0.035, 0.035, 6, '#c98d54'); }),
  mat: () => part('mat', (B) => { B.box(6.2, 0.05, 4.2, '#d9b26a', { pos: [0, 0.03, 0] }); for (let i = -5; i <= 5; i++) B.box(6.2, 0.012, 0.05, '#b98a44', { pos: [0, 0.062, i * 0.38] }); for (const z of [-2.1, 2.1]) B.box(6.3, 0.07, 0.14, '#a8443a', { pos: [0, 0.035, z] }); }),
  lamp: () => part('stagelamp', (B) => { B.tube([0, 0, 0], [0, 2.7, 0], 0.05, 0.04, 7, '#6a4630'); B.tube([0, 2.6, 0], [0.5, 2.6, 0], 0.03, 0.03, 6, '#6a4630'); B.lathe([[0.1, 0], [0.26, 0.14], [0.28, 0.34], [0.1, 0.5]], 14, '#f2604a', { pos: [0.5, 2.02, 0] }); B.cyl(0.11, 0.11, 0.05, 10, '#ffd76a', { pos: [0.5, 2.02, 0] }); B.cyl(0.11, 0.11, 0.05, 10, '#ffd76a', { pos: [0.5, 2.52, 0] }); }),
  gam: () => part('gam', (B) => { B.orb(0.24, '#f07a2a', { scale: [1.08, 0.86, 1.08], pos: [0, 0.2, 0] }, 14, 10); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; B.orb(0.09, '#5d8a3c', { scale: [1.3, 0.25, 0.8], pos: [Math.sin(a) * 0.08, 0.41, Math.cos(a) * 0.08], rot: [0, a, 0] }, 7, 5); } B.tube([0, 0.4, 0], [0.02, 0.52, 0], 0.02, 0.015, 5, '#7a5030'); }),
  star: () => part('fallstar', (B) => { const p = []; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + PI / 2, r = i % 2 ? 0.14 : 0.3; p.push([Math.cos(a) * r, Math.sin(a) * r]); } B.prism(p, 0.14, '#ffe27a', { pos: [0, 0.32, 0] }); }),
  tteok: () => part('tteok', (B) => { B.orb(0.2, '#fdf6ea', { scale: [1.2, 0.7, 1], pos: [0, 0.16, 0] }, 12, 8); B.orb(0.07, '#d9607a', { pos: [0, 0.29, 0], scale: [1, 0.5, 1] }, 8, 5); }),
  feather: () => part('feather', (B) => { B.tube([-0.42, 0.1, 0], [0.4, 0.16, 0], 0.022, 0.01, 5, '#f4ead4'); B.prism([[-0.24, 0], [-0.1, 0.13], [0.2, 0.14], [0.46, 0.02], [0.2, -0.1], [-0.1, -0.1]], 0.02, '#a9744a', { pos: [0, 0.14, 0], rot: [-PI / 2, 0, 0] }); B.prism([[0.16, 0.13], [0.22, 0.14], [0.46, 0.02], [0.22, -0.1], [0.16, -0.1]], 0.026, '#fff3da', { pos: [0, 0.14, 0], rot: [-PI / 2, 0, 0] }); }),
  bur: () => part('bur', (B) => { B.orb(0.22, '#7a8a3a', { pos: [0, 0.24, 0] }, 10, 8); for (let i = 0; i < 26; i++) { const y = 1 - (i + 0.5) / 13, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.4; B.cone(0.035, 0.22, 4, '#a8b04a', { pos: [Math.cos(a) * r * 0.28, 0.24 + y * 0.28, Math.sin(a) * r * 0.28], rot: [Math.acos(clamp(y, -1, 1)), -a + PI / 2, 0], order: 'YXZ' }); } }),
};
const put = (g, m, x, z, r = 0, s = 1, up = 0) => { m.position.set(x, groundAt(x, z) + up, z); m.rotation.y = r; m.scale.setScalar(s); g.game.world.scene.add(m); g.junk.push(m); return m; };

// ---------------------------------------------------------------- 함께 쓰는 틀
class Field {
  constructor(A, o, title, ...kids) { this.A = A; this.o = o; this.game = A.game; this.walk = true; this.junk = []; this.men = []; this.t = 0; A.frame(title, ...kids, this.arrow = h('div', { class: 'ac-arrow off' }, h('i', { html: uiIcon('walk') }), h('span'))); }
  get me() { return this.game.ents.me; }
  // 사람 또는 짐승. 모델이 아직이면 다 빚어진 뒤에 나타난다
  actor(look, x, z, r = 0, more = {}) {
    const a = { x, z, r, v: 0, ...more, group: null }; this.men.push(a);
    const add = (m) => { if (this.gone) { m.dispose?.(); return; } a.model = m; a.group = m.group; a.height = m.height || 1.7; if (m.inWorld !== undefined || m.setMove) m.inWorld = true; a.group.rotation.order = 'YXZ'; this.game.world.scene.add(a.group); this.place(a); };
    if (look.hen !== undefined) add(createHen(look.hen)); else if (look.mon) whenMonster(look.mon).then(() => add(tameBeast(look.mon, { red: false, scale: look.sc || 1 }))); else add(createCharacter({ classId: 'swordsman', npcLook: look.look, seed: strHash((look.name || look.look) + (more.seed || '')) }));
    return a;
  }
  place(a) { if (!a.group) return; a.group.position.set(a.x, groundAt(a.x, a.z) + (a.up || 0), a.z); a.group.rotation.y = a.r; a.group.visible = !a.off; }
  go(a, x, z, sp, dt) { const dx = x - a.x, dz = z - a.z, d = Math.hypot(dx, dz), s = Math.min(d, sp * dt); a.v = s / Math.max(dt, 1e-4); if (d > 0.02) { a.r += angleDiff(Math.atan2(dx, dz), a.r) * (1 - Math.exp(-dt * 11)); a.x += dx / d * s; a.z += dz / d * s; } return d - s; }
  say(a, text, sec = 2.4) { a.bub?.remove(); const e = (a.bub = h('div', { class: 'ac-bub' }, text)); this.A.el.append(e); a.bubT = sec; }
  step(dt) {
    this.t += dt; this.play(dt); if (this.gone) return; const cam = this.game.world.camera;
    for (const a of this.men) {
      this.place(a); if (a.model?.setMove) { a.model.setMove(a.v > 0.2 ? Math.min(1, a.v / 4.2) : 0); a.model.update(dt); if (!a.ol) { a.ol = 1; a.model.setOutline?.(true); } }
      if (a.bub) { if ((a.bubT -= dt) <= 0) { a.bub.remove(); a.bub = null; } else { _v.set(a.x, groundAt(a.x, a.z) + (a.height || 1.6) + 0.35, a.z).project(cam); placeBubble(a.bub, _v); } }
      a.v = 0;
    }
  }
  after(dt) { const keep = this.play; this.play = () => {}; this.step(dt); this.play = keep; }
  // 갈 곳을 화면에 가리킨다
  guide(p, name = '', near = 3) {
    const e = this.arrow, me = this.me; if (!p || !me) { e.classList.add('off'); return; } const d = Math.hypot(p[0] - me.x, p[1] - me.z); if (d < near) { e.classList.add('off'); return; }
    _v.set(p[0], groundAt(p[0], p[1]) + 2.6, p[1]).project(this.game.world.camera); let x = _v.x, y = _v.y; if (_v.z > 1) { x = -x; y = -1; } const k = Math.max(Math.abs(x) / 0.84, Math.abs(y) / 0.62, 1), out = k > 1 || _v.z > 1; x /= k; y /= k;
    e.classList.remove('off'); e.classList.toggle('in', !out); e.style.transform = `translate(${(x * 0.5 + 0.5) * innerWidth}px, ${(-y * 0.5 + 0.5) * innerHeight}px)`; e.firstChild.style.transform = out ? `rotate(${Math.atan2(-y, x) + PI / 2}rad)` : ''; e.classList.toggle('out', out); e.lastChild.textContent = `${name} ${Math.round(d)}m`;
  }
  mark(p, c = '#ffd76a') { if ((this.mk = (this.mk || 0) - 0.016) < 0) { this.mk = 0.9; this.game.fx.ring(p[0], p[1], { rad: 1.8, color: c, core: '#fff', life: 0.9 }); } }
  end() { this.gone = true; for (const m of this.junk) m.removeFromParent(); for (const a of this.men) { a.bub?.remove(); a.group?.removeFromParent(); try { a.model?.dispose?.(); } catch { /* 무시 */ } } this.men.length = 0; this.done?.(); }
}
const need = (n, of) => Array.from({ length: of }, (_, i) => h('i', { class: i < n ? 'on' : '' }));

// ---------------------------------------------------------------- 몰이
class Herd extends Field {
  constructor(A, o) {
    super(A, o, o.name || '몰이', A_pips()); this.pips = A.el.querySelector('.ac-pips'); this.R = 3.7; const [px, pz] = o.pen, n = o.count || 5, [x, z] = o.at; this.open = Math.atan2(x - px, z - pz);
    for (let i = 0; i < 16; i++) { const a = this.open + (i + 0.5) / 16 * TAU, off = Math.abs(angleDiff(a, this.open)); if (off < 0.8) continue; put(this, THINGS.post(), px + Math.sin(a) * this.R, pz + Math.cos(a) * this.R); const b = a + TAU / 32; if (Math.abs(angleDiff(b + TAU / 32, this.open)) >= 0.8) put(this, THINGS.rail(), px + Math.sin(b) * this.R * 0.985, pz + Math.cos(b) * this.R * 0.985, b, this.R * TAU / 16); }
    const B = o.beast; for (let i = 0; i < n; i++) { const a = rand(0, TAU), d = rand(3, 8); this.actor(B === 'hen' ? { hen: i } : { mon: B, sc: o.sc || 0.55 }, x + Math.sin(a) * d, z + Math.cos(a) * d, rand(-3, 3), { calm: rand(0, 2), hx: 0, hz: 0, ph: rand(0, 9) }); }
    this.show(); A.word('달아나는 쪽을 보고 몰아 보세요');
  }
  show() { const k = this.men.filter((a) => a.in).length; this.pips.replaceChildren(...need(k, this.men.length)); return k; }
  play(dt) {
    const { me, o, R } = this, [px, pz] = o.pen, [cx, cz] = o.at, fast = o.fast || 5.3;
    for (const a of this.men) {
      a.ph += dt; const dp = Math.hypot(a.x - px, a.z - pz);
      if (a.in) { if ((a.calm -= dt) < 0) { a.calm = rand(1.2, 3.4); const q = rand(0, TAU), d = rand(0, R - 1.3); a.tx = px + Math.sin(q) * d; a.tz = pz + Math.cos(q) * d; } this.go(a, a.tx, a.tz, 1.3, dt); this.hop(a); continue; }
      const dx = a.x - me.x, dz = a.z - me.z, d = Math.hypot(dx, dz); let vx = 0, vz = 0;
      if (d < 6.2) { const k = (6.2 - d) / 6.2; vx = dx / d * (0.5 + k) * fast; vz = dz / d * (0.5 + k) * fast; const w = Math.sin(a.ph * 2.3 + a.hx) * 0.55; [vx, vz] = [vx * Math.cos(w) - vz * Math.sin(w), vx * Math.sin(w) + vz * Math.cos(w)]; a.scare = 0.5; }
      else if ((a.calm -= dt) < 0) { a.calm = rand(1.5, 4); a.hx = rand(-1, 1) * 0.9; a.hz = rand(-1, 1) * 0.9; } else if (a.scare > 0) { a.scare -= dt; vx = Math.sin(a.r) * 2; vz = Math.cos(a.r) * 2; } else { vx = a.hx; vz = a.hz; }
      // 무리에 섞이려 하고, 울타리 문 앞에서는 안으로 끌린다
      for (const b of this.men) if (b !== a && !b.in) { const ex = a.x - b.x, ez = a.z - b.z, e = Math.hypot(ex, ez) || 1; if (e < 1) { vx += ex / e * 1.6; vz += ez / e * 1.6; } else if (e < 7 && d < 8) { vx -= ex / e * 0.35; vz -= ez / e * 0.35; } }
      const gate = Math.abs(angleDiff(Math.atan2(a.x - px, a.z - pz), this.open)) < 0.75; if (gate && dp < R + 3.6) { vx += (px - a.x) / dp * 2; vz += (pz - a.z) / dp * 2; }
      const far = Math.hypot(a.x - cx, a.z - cz); if (far > 24) { vx += (cx - a.x) / far * 5; vz += (cz - a.z) / far * 5; }
      const v = Math.hypot(vx, vz), cap = Math.min(v, fast); if (v > 0.05) { const nx = a.x + vx / v * cap * dt, nz = a.z + vz / v * cap * dt, nd = Math.hypot(nx - px, nz - pz); if (nd < R + 0.35 && !gate) { const q = Math.atan2(a.x - px, a.z - pz) + (Math.sin(a.ph) > 0 ? 1 : -1) * cap * dt / R; a.x = px + Math.sin(q) * (R + 0.36); a.z = pz + Math.cos(q) * (R + 0.36); } else if (groundAt(nx, nz) > 0.05) { a.x = nx; a.z = nz; } a.r += angleDiff(Math.atan2(vx, vz), a.r) * (1 - Math.exp(-dt * 9)); a.v = cap; }
      this.hop(a);
      if (Math.hypot(a.x - px, a.z - pz) < R - 0.7) { a.in = true; a.calm = 0; const n = this.show(); this.game.sfx.play(o.beast === 'hen' ? 'hen' : 'squeak'); buzz(14, true); this.game.fx.dust(a.x, groundAt(a.x, a.z), a.z, { n: 6, size: 0.4 }); if (n >= this.men.length) { this.A.win(o.win || '모두 울타리 안으로 돌아갔습니다.', { title: '다 몰았습니다', wait: 1 }); return; } this.A.word(`${this.men.length - n}마리 남았습니다`, 'gold'); }
    }
    this.guide(o.pen, '울타리', 7);
  }
  hop(a) { a.up = a.v > 0.6 ? Math.abs(Math.sin(a.ph * (a.head ? 13 : 9))) * (this.o.beast === 'hen' ? 0.06 : 0.09) : 0; }
}
function A_pips() { return h('div', { class: 'ac-pips' }); }

// ---------------------------------------------------------------- 이고 걷기
class Carry extends Field {
  constructor(A, o) {
    super(A, o, o.name || '물동이 이고 걷기'); this.a = 0; this.va = 0; this.water = 100; this.push = 0; this.pace = 0.72; this.lastR = this.me.r;
    const key = (d, t) => { const b = h('button', { class: 'cr-key', 'aria-label': t, html: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="${d < 0 ? 'M16 4.5v15a1 1 0 0 1-1.6.8L5 12.8a1 1 0 0 1 0-1.6l9.4-7.5a1 1 0 0 1 1.6.8z' : 'M8 4.5v15a1 1 0 0 0 1.6.8l9.4-7.5a1 1 0 0 0 0-1.6L9.6 3.7a1 1 0 0 0-1.6.8z'}"/></svg>` }), on = (v) => (e) => { e.preventDefault(); this.push = v; b.classList.toggle('on', !!v); }; b.addEventListener('pointerdown', on(d)); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(k, on(0)); return b; };
    A.el.append(h('div', { class: 'cr-bar' }, this.dial = h('div', { class: 'cr-dial' }, h('u'), this.pin = h('i')), h('div', { class: 'cr-water' }, this.fill = h('i'))), h('div', { class: 'cr-keys' }, key(-1, '왼쪽으로 기울이기'), key(1, '오른쪽으로 기울이기')));
    this.jar = o.thing === 'flowers' ? THINGS.bush() : THINGS.jar(); this.game.world.scene.add(this.jar); this.junk.push(this.jar); put(this, THINGS.flag('#4aa3d8'), o.to[0], o.to[1]); this.game.player.halt?.();
  }
  play(dt) {
    const { me, o } = this, g = this.game, sp = Math.min(1, Math.hypot(g.player.vx, g.player.vz) / 4.7), turn = angleDiff(me.r, this.lastR) / Math.max(dt, 1e-3); this.lastR = me.r;
    const T = this.t, wob = (Math.sin(T * 1.9) + 0.7 * Math.sin(T * 3.1 + 1)) * (0.16 + sp * 0.95); this.va += (this.a * 2.3 + wob - turn * 0.16 + this.push * 3.7) * dt; this.va *= Math.exp(-dt * 1.7); this.a = clamp(this.a + this.va * dt, -1.05, 1.05);
    const over = Math.max(0, Math.abs(this.a) - 0.5); if (over) { this.water -= over * 26 * dt; if ((this.drip = (this.drip || 0) - dt) < 0) { this.drip = 0.22; g.sfx.play('splash', { gain: 0.25, rate: 1.6 }); g.fx.shards(me.x + Math.cos(me.r) * this.a * 0.5, me.y + 2.1, me.z - Math.sin(me.r) * this.a * 0.5, { color: '#9fdcff', color2: '#fff', n: 5, speed: 1.6, size: 0.1, gravity: 9, life: 0.5 }); } }
    if (Math.abs(this.a) >= 1.04) { this.water -= 16; this.a = 0; this.va = 0; buzz(50); g.sfx.play('splash'); g.fx.plash(me.x, me.z, { size: 1.2, y: me.y }); this.A.word('철썩!', 'bad'); }
    const top = me.y + (me.height || 1.75) * 1.0; this.jar.position.set(me.x, top - 0.02, me.z); this.jar.rotation.set(0, 0, 0); this.jar.rotation.order = 'YXZ'; this.jar.rotation.y = me.r; this.jar.rotation.z = -this.a * 0.55;
    this.pin.style.left = 50 + this.a * 46 + '%'; this.dial.classList.toggle('hot', over > 0); this.fill.style.width = Math.max(0, this.water) + '%'; this.A.note.textContent = `남은 ${o.what || '물'} ${Math.max(0, Math.round(this.water))}`;
    this.guide(o.to, o.toName || '물독', 3); this.mark(o.to, '#8fd8ff');
    if (this.water <= 25) { this.A.lose('거의 다 쏟았습니다. 천천히 걷고, 기울면 반대쪽 단추를 짧게 눌러 보세요.'); return; }
    if (dist(me, o.to[0], o.to[1]) < 2.6) this.A.win(this.water > 85 ? '한 방울도 흘리지 않은 것 같습니다. 모두 입을 다물지 못합니다.' : o.win || '찰랑찰랑, 이만하면 넉넉합니다.', { title: '무사히 날랐습니다', wait: 0.6 });
  }
}

// ---------------------------------------------------------------- 숨바꼭질
const HIDE_SAY = ['키득키득', '쉿!', '…(바스락)', '못 찾겠지?', '엣취!'];
class Hide extends Field {
  constructor(A, o) {
    super(A, o, o.name || '숨바꼭질', A_pips()); this.pips = A.el.querySelector('.ac-pips'); this.spots = o.spots.map(([x, z, k = 'hay'], i) => ({ x, z, i, m: put(this, THINGS[k](), x, z, i * 1.7, k === 'bush' ? 1.15 : 1), cool: 0, shake: 0 }));
    const free = this.spots.map((s) => s).sort(() => Math.random() - 0.5); this.kids = o.kids.map((k, i) => { const s = free[i], a = this.actor(k, s.x, s.z, 0, { off: true, seed: i }); return Object.assign(a, { s, wait: rand(2, 5), move: rand(7, 12), name: k.name, line: k.say }); }); this.show(); A.word('꼭꼭 숨었습니다!');
  }
  show() { const n = this.kids.filter((k) => k.found).length; this.pips.replaceChildren(...need(n, this.kids.length)); return n; }
  play(dt) {
    const { me } = this, g = this.game;
    for (const s of this.spots) { s.cool = Math.max(0, s.cool - dt); s.shake = Math.max(0, s.shake - dt); s.m.rotation.z = s.shake ? Math.sin(this.t * 38) * 0.06 * Math.min(1, s.shake * 3) : 0; }
    for (const k of this.kids) {
      if (k.found) { k.r += angleDiff(Math.atan2(me.x - k.x, me.z - k.z), k.r) * (1 - Math.exp(-dt * 6)); if (dist(me, k.x, k.z) > 4) this.go(k, me.x + Math.sin(k.ph) * 2.2, me.z + Math.cos(k.ph) * 2.2, 4.6, dt); continue; }
      if (k.to) { if (this.go(k, k.to.x, k.to.z, 6.2, dt) < 0.4) { k.s = k.to; k.to = null; k.off = true; k.s.shake = 0.5; } else if (dist(me, k.x, k.z) < 1.5) { this.find(k); return; } continue; }
      const d = dist(me, k.s.x, k.s.z);
      if ((k.wait -= dt) < 0) { k.wait = rand(3, 6.5); k.s.shake = 0.7; g.sfx.play('rustle', { gain: clamp(1.1 - d / 26, 0.1, 1) }); if (d < 13 && Math.random() < 0.6) { k.off = true; k.x = k.s.x; k.z = k.s.z; this.say(k, HIDE_SAY[Math.floor(Math.random() * HIDE_SAY.length)], 1.4); } }
      const away = Math.abs(angleDiff(Math.atan2(k.s.x - me.x, k.s.z - me.z), me.r)) > 1.9; if ((k.move -= dt) < 0 && d > 8 && away) { k.move = rand(9, 15); const list = this.spots.filter((s) => s !== k.s && !s.cool && !this.kids.some((j) => !j.found && (j.s === s || j.to === s)) && dist(me, s.x, s.z) > 7); const s = list[Math.floor(Math.random() * list.length)]; if (s) { k.to = s; k.off = false; k.x = k.s.x; k.z = k.s.z; g.sfx.play('step'); } }
    }
    // 가까이 다가가면 들여다본다
    const s = this.spots.find((q) => !q.cool && dist(me, q.x, q.z) < 2.15); if (!s) { this.look = 0; return; } if ((this.look = (this.look || 0) + dt) < 0.28) return; this.look = 0; s.cool = 7; s.shake = 0.35; const k = this.kids.find((q) => !q.found && !q.to && q.s === s);
    if (k) this.find(k); else { g.sfx.play('rustle'); this.A.word('아무도 없습니다'); }
  }
  find(k) {
    const { me } = this, a = Math.atan2(me.x - (k.to ? k.x : k.s.x), me.z - (k.to ? k.z : k.s.z)); if (!k.to) { k.x = k.s.x + Math.sin(a) * 1.3; k.z = k.s.z + Math.cos(a) * 1.3; } k.to = null; k.off = false; k.found = true; k.r = a; k.ph = rand(0, TAU); this.game.sfx.play('nmPop'); buzz(26, true); this.game.fx.glints(k.x, groundAt(k.x, k.z) + 1, k.z, { n: 12, color: '#ffe27a' });
    k.model?.emote?.(['cry', 'laugh', 'wow', 'shrug'][this.kids.indexOf(k) % 4], performance.now() / 1000); this.say(k, k.line || '앗, 들켰다!', 3); const n = this.show(); if (n >= this.kids.length) this.A.win(this.o.win || '모두 찾았습니다.', { title: '못 찾겠다 꾀꼬리? 다 찾았다!', wait: 1.6 }); else this.A.word(`${josa(k.name, '을')} 찾았다!`, 'gold');
  }
}

// ---------------------------------------------------------------- 소리 찾기
class Listen extends Field {
  constructor(A, o) { super(A, o, o.name || '소리 찾기', A_pips(), h('div', { class: 'ls-wave' }, h('i'), h('i'), h('i'))); this.wave = A.el.querySelector('.ls-wave'); this.pips = A.el.querySelector('.ac-pips'); this.i = 0; this.next = 0.6; this.show(); A.word('눈보다 귀를 믿으세요'); }
  show() { this.pips.replaceChildren(...need(this.i, this.o.pts.length)); }
  play(dt) {
    const { me, o } = this, g = this.game, p = o.pts[this.i], d = dist(me, p[0], p[1]), k = clamp(1 - d / 46);
    if ((this.next -= dt) < 0) {
      this.next = 0.55 + (1 - k) * 1.6; if (o.sound === 'bell') g.sfx.bell([523, 587, 659, 784, 880][this.i % 5], 0.12 + k * 0.9); else g.sfx.play(o.sound || 'chime', { gain: 0.1 + k * 0.95, rate: 0.9 + k * 0.3 });
      const yaw = g.cam.yaw, a = angleDiff(Math.atan2(p[0] - me.x, p[1] - me.z), yaw), e = this.wave; e.style.setProperty('--a', `${(-a * 180 / PI).toFixed(0)}deg`); e.style.setProperty('--k', (0.35 + k * 0.65).toFixed(2)); e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); if (k > 0.75) buzz(8);
    }
    this.A.note.textContent = d < 7 ? '바로 곁입니다' : d < 16 ? '가깝습니다' : d < 32 ? '들립니다' : '희미합니다';
    if (d < 2.2) { const y = groundAt(p[0], p[1]); this.i++; this.show(); this.next = 2; g.sfx.play('secret'); buzz(30, true); g.fx.pillar(p[0], p[1], { color: o.color || '#ffe9a8', rad: 1.2, height: 6, life: 1.4 }); g.fx.glints(p[0], y + 0.8, p[1], { n: 16, color: o.color || '#ffe27a', rad: 1 }); if (this.i >= o.pts.length) this.A.win(o.say?.[this.i - 1] || '소리의 주인을 찾았습니다.', { title: o.end || '찾았습니다', wait: 1 }); else { this.A.word(o.say?.[this.i - 1] || '하나 찾았습니다', 'gold'); } }
  }
}

// ---------------------------------------------------------------- 달리기 시합
class Race extends Field {
  constructor(A, o) {
    super(A, o, o.name || '달리기 시합', h('div', { class: 'rc-bar' }, h('i', { class: 'me' }), h('i', { class: 'foe' })), h('button', { class: 'rc-roll', 'aria-label': '구르기' }, h('i', { html: uiIcon('gallop') }), h('span', null, '구르기'), h('u')));
    this.bar = A.el.querySelector('.rc-bar'); const roll = A.el.querySelector('.rc-roll'); this.sta = roll.lastChild; roll.addEventListener('pointerdown', (e) => { e.preventDefault(); if (this.go3 <= 0) this.game.player.tryDodge(); }); this.i = 1; const p = o.path; this.seg = [0]; for (let i = 1; i < p.length; i++) this.seg.push(this.seg[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); this.len = this.seg.at(-1);
    this.flags = p.map(([x, z], i) => (i ? put(this, THINGS.flag(i === p.length - 1 ? '#ffb74a' : '#e2503a'), x + 1.6, z) : null)); const r = Math.atan2(p[1][0] - p[0][0], p[1][1] - p[0][1]); this.foe = this.actor(o.foe, p[0][0] + Math.cos(r) * 1.7, p[0][1] - Math.sin(r) * 1.7, r); this.d = 0; this.go3 = 3.2; this.pace = 0; this.said = 0;
  }
  at(d) { const p = this.o.path; let i = 1; while (i < p.length - 1 && this.seg[i] < d) i++; const k = (d - this.seg[i - 1]) / (this.seg[i] - this.seg[i - 1]); return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * k, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * k]; }
  mine() { const p = this.o.path, me = this.me, i = this.i; return clamp((this.seg[i] - Math.hypot(p[i][0] - me.x, p[i][1] - me.z)) / this.len); }
  play(dt) {
    const { me, o, foe } = this, g = this.game;
    if (this.go3 > 0) { const was = Math.ceil(this.go3); this.go3 -= dt; const now = Math.ceil(this.go3); if (now !== was || !this.cnt) { this.cnt = 1; if (now > 0) { this.A.word(String(now), 'big'); g.sfx.play('drumLow'); } else { this.A.word('출발!', 'big gold'); g.sfx.play('fanfare'); this.pace = 1; } } if (now > 0) me.r = foe.r; return; }
    // 뒤처지면 조금 늦추고 앞서면 조금 힘을 낸다
    const lead = this.mine() - this.d / this.len, sp = (o.sp || 5.9) * clamp(1 + lead * 0.9, 0.9, 1.13); this.d = Math.min(this.len, this.d + sp * dt); const [x, z] = this.at(this.d), px = foe.x, pz = foe.z; foe.x += (x - foe.x) * (1 - Math.exp(-dt * 7)); foe.z += (z - foe.z) * (1 - Math.exp(-dt * 7)); foe.r += angleDiff(Math.atan2(foe.x - px, foe.z - pz), foe.r) * (1 - Math.exp(-dt * 9)); foe.v = 6;
    if (o.taunt && this.said < o.taunt.length && this.d > this.len * (this.said + 0.6) / (o.taunt.length + 0.4)) this.say(foe, o.taunt[this.said++], 2.6);
    this.bar.children[0].style.left = this.mine() * 100 + '%'; this.bar.children[1].style.left = this.d / this.len * 100 + '%'; this.sta.style.width = Math.min(100, state.me.sta) + '%'; this.sta.parentElement.classList.toggle('no', state.me.sta < DODGE.cost); this.A.note.textContent = this.mine() > this.d / this.len ? '앞서고 있습니다' : '뒤처졌습니다';
    const p = o.path[this.i]; this.guide(p, this.i === o.path.length - 1 ? '결승' : '깃발', 4); this.mark(p, '#ffb74a');
    if (dist(me, p[0], p[1]) < 3.6) { g.sfx.play('ok'); g.fx.glints(p[0], groundAt(...p) + 1, p[1], { n: 12 }); buzz(12, true); if (++this.i >= o.path.length) { this.i--; foe.model?.emote?.('cry', 0); this.A.win(o.win || '한 걸음 먼저 들어왔습니다!', { title: '이겼습니다', wait: 1.1 }); return; } this.flags[this.i - 1].visible = false; }
    if (this.d >= this.len) { foe.model?.emote?.('cheer', 0); this.say(foe, o.gloat || '내가 이겼다!', 3); this.A.lose('한발 늦었습니다. 곧은 길에서 구르면 거리를 벌 수 있습니다.', '졌습니다'); }
  }
}

// ---------------------------------------------------------------- 떨어지는 것 받기
class Catch extends Field {
  constructor(A, o) { super(A, o, o.name || `${o.word || '감'} 받기`, h('div', { class: 'ct-score' }, h('b', null, '0'), h('span', null, '/ ' + o.goal))); this.num = A.el.querySelector('.ct-score b'); this.left = o.sec; this.next = 0.8; this.n = 0; this.drops = []; this.run = 0; }
  play(dt) {
    const { me, o } = this, g = this.game; this.left -= dt; this.A.note.textContent = `${Math.max(0, Math.ceil(this.left))}초`; this.A.note.classList.toggle('low', this.left < 6);
    if ((this.next -= dt) < 0 && this.left > 1.5) { const k = 1 - this.left / o.sec; this.next = rand(0.62, 1.0) - k * 0.26; const bad = Math.random() < 0.24 + k * 0.08, a = rand(0, TAU), d = Math.sqrt(Math.random()) * (o.rad || 8), aim = Math.random() < 0.35; const x = clamp(aim ? me.x + rand(-3, 3) : o.at[0] + Math.sin(a) * d, o.at[0] - 10, o.at[0] + 10), z = clamp(aim ? me.z + rand(-3, 3) : o.at[1] + Math.cos(a) * d, o.at[1] - 10, o.at[1] + 10); const m = put(this, THINGS[bad ? 'bur' : o.what || 'gam'](), x, z, rand(0, 6), 1.5, 8.5), y = groundAt(x, z); const s = new THREE.Mesh(ringGeo(), new THREE.MeshBasicMaterial({ color: bad ? '#ff5a48' : '#ffd76a', transparent: true, opacity: 0.6, depthWrite: false })); s.rotation.x = -PI / 2; s.position.set(x, y + 0.07, z); g.world.scene.add(s); this.junk.push(s); this.drops.push({ m, s, x, z, y, bad, t: 0, T: rand(1.35, 1.7) }); }
    this.drops = this.drops.filter((e) => {
      e.t += dt; const u = e.t / e.T; e.m.position.y = e.y + 8.5 * (1 - u * u); e.m.rotation.y += dt * 4; e.m.rotation.x += dt * 2.2; e.s.scale.setScalar(0.5 + 0.75 * u); e.s.material.opacity = 0.25 + 0.55 * u; if (u < 1) { if (u < 0.84 || dist(me, e.x, e.z) > 1.35) return true; }
      e.m.removeFromParent(); e.s.removeFromParent(); e.s.material.dispose(); const hit = dist(me, e.x, e.z) < 1.4;
      if (hit && !e.bad) { this.n++; this.run++; g.sfx.play('pickup', { rate: 1 + Math.min(8, this.run) * 0.06 }); buzz(12, true); g.fx.glints(e.x, me.y + 1.6, e.z, { n: 8, color: '#ffd76a' }); this.A.word(this.run > 2 ? `${this.run}번 잇따라!` : '받았다!', 'gold'); if (this.run % 5 === 0) this.n++; }
      else if (hit) { this.n = Math.max(0, this.n - 2); this.run = 0; g.sfx.play('fail'); buzz(60); g.cam.addShake?.(0.2); this.A.word('아야!', 'bad'); } else if (!e.bad) { this.run = 0; g.sfx.play('pluck', { gain: 0.4 }); g.fx.shards(e.x, e.y + 0.2, e.z, { color: '#f07a2a', color2: '#ffd08a', n: 7, speed: 2.4, size: 0.14, life: 0.5 }); }
      this.num.textContent = this.n; return false;
    });
    this.guide(dist(me, ...o.at) > 13 ? o.at : null, '나무 밑');
    if (this.n >= o.goal) this.A.win(o.win || '바구니가 넘치도록 받았습니다.', { title: `${this.n}개를 받았습니다`, wait: 0.7 }); else if (this.left <= 0) this.A.lose(`${this.n}개를 받았습니다. ${o.goal}개가 있어야 합니다.`);
  }
}
let _ring = null; const ringGeo = () => (_ring ||= new THREE.RingGeometry(0.72, 0.95, 32));

// ---------------------------------------------------------------- 몸짓 극
class Stage extends Field {
  constructor(A, o) {
    const S = STAGES[o.id]; super(A, o, S.title, h('div', { class: 'st-line' }, h('p', null, '구경꾼이 모여듭니다. 이야기를 듣고 알맞은 몸짓을 하세요.'), h('u', null, h('i'))), h('div', { class: 'st-keys' }), h('div', { class: 'st-joy' }, h('i')));
    this.walk = false; this.S = S; this.line = A.el.querySelector('.st-line'); this.keys = A.el.querySelector('.st-keys'); this.joy = A.el.querySelector('.st-joy i'); this.i = -1; this.ok = 0; this.wait = 2.6; const g = this.game, me = this.me, r = o.r ?? 0, [x, z] = o.stage || o.at; this.home = [me.x, me.z];
    me.x = me.tx = x; me.z = me.tz = z; me.r = me.tr = r; put(this, THINGS.mat(), x, z, r); for (const k of [-1, 1]) put(this, THINGS.lamp(), x + Math.cos(r) * 3.4 * k - Math.sin(r) * 1.6, z - Math.sin(r) * 3.4 * k - Math.cos(r) * 1.6, r + (k < 0 ? 0 : PI));
    this.crowd = S.crowd.map((look, i) => { const n = S.crowd.length, a = r + (i - (n - 1) / 2) * 0.36, d = 5.4 + (i % 2) * 1.3; return this.actor({ look }, x + Math.sin(a) * d, z + Math.cos(a) * d, a + PI, { seed: i }); });
    // 구경꾼의 어깨 너머, 조금 옆에서 본다
    const side = 0.42; g.cam.talk({ x: x + Math.sin(r) * 0.7, y: groundAt(x, z) + 1.05, z: z + Math.cos(r) * 0.7, yaw: r + PI + side, pitch: 0.2, dist: 7.6, fov: 42 }); this.cam = true;
  }
  next() {
    const L = this.S.L; if (++this.i >= L.length) { this.keys.replaceChildren(); if (this.ok >= Math.ceil(L.length * 0.7)) { this.cheer(1); this.A.win(this.o.win || '박수가 그칠 줄을 모릅니다. 누군가는 울고, 누군가는 떡을 던집니다.', { title: `${L.length}마당 가운데 ${this.ok}마당`, wait: 1.8 }); } else this.A.lose('구경꾼들이 하품을 하며 흩어집니다. 이야기를 끝까지 듣고 골라 보세요.'); return; }
    const [t, k] = L[this.i], pool = Object.keys(EMOTE).filter((e) => e !== k && !['mask', 'spin', 'sit', 'doze', 'fold', 'stretch', 'angry'].includes(e) && !(k === 'bow' && e === 'deepbow') && !(k === 'deepbow' && e === 'bow')).sort(() => Math.random() - 0.5).slice(0, 3); this.k = k; this.T = this.left = Math.max(5, 8.5 - this.i * 0.4); this.line.firstChild.textContent = t; this.line.classList.remove('pop'); void this.line.offsetWidth; this.line.classList.add('pop');
    const me = state.me, look = this.me.look; this.keys.replaceChildren(...[k, ...pool].sort(() => Math.random() - 0.5).map((e) => h('button', { onclick: () => this.pick(e) }, emotePic(e, me.classId, look, me.name), h('span', null, EMOTE[e].name))));
  }
  cheer(k) { const g = this.game; g.sfx.play(k ? 'nmCheer' : 'nmGrunt', { gain: 0.7 }); for (const a of this.crowd) if (Math.random() < (k ? 0.8 : 0.4)) a.model?.emote?.(k ? ['clap', 'cheer', 'laugh'][Math.floor(rand(0, 3))] : 'shrug', performance.now() / 1000); }
  pick(e) {
    if (this.wait > 0 || this.A.play !== this || this.over) return; const ok = e === this.k, g = this.game; if (e) g.emotes.show(this.me, e); this.keys.replaceChildren(); this.wait = ok ? 2.7 : 2.2;
    if (ok) { this.ok++; g.sfx.play('clap'); buzz(16, true); this.A.word(['얼쑤!', '잘한다!', '좋다!'][this.ok % 3], 'gold'); } else { g.sfx.play('fail'); this.A.word(e ? `이 대목은 ‘${EMOTE[this.k].name}’!` : '때를 놓쳤습니다', 'bad'); } this.cheer(ok); this.joy.style.width = this.ok / this.S.L.length * 100 + '%';
  }
  play(dt) { if (this.wait > 0) { if ((this.wait -= dt) <= 0) { this.game.emotes.stop(this.me); this.next(); } return; } this.left -= dt; this.line.lastChild.firstChild.style.transform = `scaleX(${clamp(this.left / this.T)})`; if (this.left <= 0) this.pick(''); }
  done() { if (this.cam) this.game.cam.talk(null); this.game.emotes.stop(this.me); const me = this.me; if (me && this.home) { me.x = me.tx = this.home[0]; me.z = me.tz = this.home[1]; } }
}

// ---------------------------------------------------------------- 남의 기억 속 걷기: 그 사람의 모습이 되어, 빛바랜 빛깔 속을 걷는다
class Recall extends Field {
  constructor(A, o) {
    const R = RECALLS[o.id]; super(A, o, R.title, h('button', { class: 'rl-box off', onclick: () => this.next() }, h('b'), h('p'), h('small', null, '눌러서 계속'))); this.R = R; this.box = A.el.querySelector('.rl-box'); this.i = 0; this.n = 0; this.pace = 0.6; const g = this.game, me = this.me;
    document.body.classList.add('recall-' + R.tint); document.body.classList.add('recalling'); g.sfx.play('soulNear'); g.fx.smoke(me.x, me.y, me.z, { color: '#efe2c4', n: 14, life: 0.8, size: 1.1 });
    // 몸을 바꿔 입는다. 둔갑과 같은 자리를 쓴다
    const wear = (m) => { if (this.gone) return; this.human = me.model; this.hh = me.height; this.human.stop?.(); g.forms._swap(me, m); me.height = m.height || me.height; }; if (R.look.startsWith('f:')) whenMonster('form:' + R.look.slice(2)).then(() => { const m = createForm(R.look.slice(2)); m.group.scale.multiplyScalar(0.55); wear(m); }); else wear(createCharacter({ classId: 'swordsman', npcLook: R.look, seed: strHash(R.title) }));
    for (const [i, look, dx, dz, act] of R.cast || []) { const p = o.pts[i], q = i ? Math.atan2(o.pts[i - 1][0] - p[0], o.pts[i - 1][1] - p[1]) : Math.atan2(me.x - p[0], me.z - p[1]); const x = p[0] + Math.cos(q) * dx - Math.sin(q) * dz, z = p[1] - Math.sin(q) * dx - Math.cos(q) * dz; this.actor({ look }, x, z, q, { act, i }); }
  }
  play(dt) {
    const { me, o, R } = this; if (this.talk) { for (const a of this.men) a.r += angleDiff(Math.atan2(me.x - a.x, me.z - a.z), a.r) * (1 - Math.exp(-dt * 4)); return; } const p = o.pts[this.i]; this.guide(p, '', 2.4); this.mark(p, '#fff0c8'); this.A.note.textContent = `${this.i + 1}/${R.say.length}`;
    if (dist(me, p[0], p[1]) < 2.3) { this.talk = true; this.walk = false; this.A._body(); this.n = -1; this.box.classList.remove('off'); this.game.sfx.play('soul'); this.guide(null); const who = this.men.filter((a) => a.i === this.i); if (who[0]) me.r = Math.atan2(who[0].x - me.x, who[0].z - me.z); for (const a of who) a.model?.emote?.(a.act.replace('e_', ''), performance.now() / 1000); this.next(); }
  }
  next() {
    const S = this.R.say[this.i]; if (!S || !this.talk) return; if (++this.n < S.length) { const [w, t] = S[this.n]; this.box.children[0].textContent = w === '나' ? '' : w; this.box.children[1].textContent = t; this.box.classList.toggle('mine', w === '나'); this.box.classList.remove('pop'); void this.box.offsetWidth; this.box.classList.add('pop'); this.game.sfx.play('ui'); return; }
    this.box.classList.add('off'); this.talk = false; if (++this.i >= this.R.say.length) { this.i--; this.talk = true; this.A.win(this.o.win || '기억이 물빛처럼 흩어집니다. 뺨이 젖어 있습니다.', { title: '기억이 끝났습니다', wait: 0.4 }); return; } this.walk = true; this.A._body();
  }
  done() { const g = this.game, me = this.me; document.body.classList.remove('recall-' + this.R.tint, 'recalling'); if (this.human && me) { const was = me.model; g.forms._swap(me, this.human); me.height = this.hh; try { was.dispose?.(); } catch { /* 무시 */ } g.fx.smoke(me.x, me.y, me.z, { color: '#ffffff', n: 10, life: 0.6 }); } }
}

export const PLAYS = { herd: Herd, carry: Carry, hide: Hide, listen: Listen, race: Race, catch: Catch, stage: Stage, recall: Recall };

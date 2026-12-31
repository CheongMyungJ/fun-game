// 문파 큰줄다리기의 화면: 마당에 놓인 줄, 마주 당기는 두 편, 구령에 맞춰 누르는 두 단추. 규칙은 shared/tug.js, 서버는 server/game/tug.js
import * as THREE from 'three';
import './tug.css';
import { VIL } from '@shared/gvil.js';
import { TUG, ROPE, CALLS, tugBeatAt, tugCalls, tugJudge, villageOf, ropeAt } from '@shared/tug.js';
import { state, serverNow } from '../state.js';
import { net } from '../net.js';
import { groundAt } from '../engine/terrain.js';
import { createCharacter } from '../models/character.js';
import { tameBeast } from '../models/friendbeast.js';
import { whenMonster } from '../models/bank.js';
import { Builder, baseMaterial, strHash } from '../models/util.js';
import { h } from '../ui/dom.js';
import { buzz } from '../impact.js';

const { sin, min, max, abs, hypot, round } = Math, PI = Math.PI;
const JUDGE = [['어긋났다', 'no'], ['좋다!', 'ok'], ['얼씨구!', 'fine']];
// 지금 판세에서 줄 매듭의 자리(-1 ~ 1). 이웃 마을은 쉬지 않고 조금씩 당긴다
export function ropeNow(i = state.tug) { if (!i?.me || !i.foe) return 0; return ropeAt(i.me.f, foeForce(i)); }
export const foeForce = (i) => (i.foe.v ? i.foe.f + (i.foe.rate * max(0, min(serverNow(), i.end) - i.foe.at)) / 86400e3 : i.foe.f);
export const foeName = (i) => (!i?.foe ? '' : i.foe.v ? villageOf(i.foe.v).name : i.foe.n);
export function ropeBar(k, a, b, cls = '') {
  return h('div', { class: 'tgr ' + cls }, h('b', { class: 'a' }, a), h('div', { class: 'tgr-l' }, h('s'), h('i', { style: { left: 50 - k * 44 + '%' } })), h('b', { class: 'b' }, b));
}

export class TugField {
  constructor(vil, root) {
    this.v = vil; this.game = vil.game; this.root = root; this.men = []; this.group = null; this.off = 0; this.y = 0; this.n = -1; this.done = new Set(); this.sum = 0; this.live = 0;
    this.el = h('div', { class: 'gvb tgv hidden' }); root.append(this.el);
    this.el.addEventListener('pointerdown', (e) => { const b = e.target.closest('button'); if (!b) return; e.preventDefault(); e.stopPropagation(); this.tap(+b.dataset.k); });
    addEventListener('keydown', (e) => { if (!this.B || e.repeat) return; const k = ['ArrowLeft', 'KeyA'].includes(e.code) ? 0 : ['ArrowRight', 'KeyD'].includes(e.code) ? 1 : -1; if (k < 0) return; e.preventDefault(); e.stopPropagation(); this.tap(k); }, true);
  }
  get run() { return this.v.run; }
  get mine() { return !!this.run?.tug?.who.includes(state.me.id); }
  clear() { this._men([]); this.group?.removeFromParent(); this.group = null; this.el.classList.add('hidden'); this.root.classList.remove('in-gvbeat'); this.B = null; this.n = -1; this.off = this.y = 0; clearTimeout(this.T); }

  // ---------------------------------------------------------- 줄
  _rope() {
    if (this.group) return; const B = new Builder(), L = ROPE.half, n = 40;
    for (let i = 0; i < n; i++) { const a = -L + (i / n) * L * 2, b = -L + ((i + 1.12) / n) * L * 2; B.tube([a, sin(i * 1.7) * 0.012, 0], [b, sin((i + 1) * 1.7) * 0.012, 0], i % 2 ? 0.085 : 0.095, i % 2 ? 0.095 : 0.085, 8, i % 2 ? '#d8b878' : '#c29a58'); }
    for (const x of [-0.16, 0, 0.16]) B.orb(0.15 - abs(x) * 0.2, '#d2402c', { pos: [x, 0, 0] }, 10, 8); B.box(0.16, 0.5, 0.03, '#e2503a', { pos: [0, -0.3, 0.05] });
    for (const s of [-1, 1]) B.orb(0.17, '#a87c42', { pos: [s * L, 0, 0], scale: [1.3, 1, 1] }, 10, 8);
    const g = this.group = new THREE.Group(), r = new THREE.Mesh(B.build(), baseMaterial()); r.castShadow = true; g.add(r); g.r = r;
    const F = new Builder(); F.box(0.09, 0.03, 3.4, '#f4ead4', { pos: [0, 0.03, 0] }); for (const s of [-1, 1]) { F.box(0.07, 0.03, 2.6, s < 0 ? '#e2503a' : '#3f78c8', { pos: [s * 1.7, 0.03, 0] }); F.tube([s * 1.7, 0, -1.6], [s * 1.7, 1.5, -1.6], 0.04, 0.03, 6, '#8a5a34'); F.prism([[0, 0], [0.62, -0.16], [0, -0.4]], 0.03, s < 0 ? '#e2503a' : '#3f78c8', { pos: [s * 1.7, 1.46, -1.6] }); }
    const f = new THREE.Mesh(F.build(), baseMaterial()); f.receiveShadow = true; g.add(f); const x = VIL.x + ROPE.x, z = VIL.z + ROPE.z; g.position.set(x, groundAt(x, z), z); this.game.world.scene.add(g);
  }

  // ---------------------------------------------------------- 상대편
  _men(list) {
    for (const m of this.men) { m.gone = true; m.model?.dispose?.(); m.model?.group.removeFromParent(); } this.men = list;
    list.forEach((m, i) => {
      const add = (o) => { if (m.gone || this.men !== list) { o.dispose?.(); return; } m.model = o; o.inWorld = true; o.group.rotation.order = 'YXZ'; this.game.world.scene.add(o.group); const x = VIL.x + this._x(1, i), z = VIL.z + this._z(i); this.game.fx.puffs(x, VIL.h + 0.8, z, { color: '#e8dcc8', color2: '#fff', n: 5, size: 0.7 }); };
      if (m.mon) whenMonster(m.mon).then(() => { if (m.gone) return; const probe = tameBeast(m.mon, { red: false }), k = min(1.25, max(0.6, 1.75 / (probe.height || 1.7))); probe.dispose?.(); add(tameBeast(m.mon, { red: false, scale: k })); });
      else { const o = createCharacter({ classId: m.c, look: m.lk || '', seed: strHash(m.n) }); o._weaponHidden = true; for (const w of o.weaponMeshes || []) w.visible = false; add(o); }
    });
  }
  _x(side, i) { return ROPE.x + side * (2.5 + i * 1.12) + this.off; }
  _z(i) { return ROPE.z + (i % 2 ? 0.3 : -0.3); }
  _foes() {
    const f = state.tug?.foe, n = min(5, max(3, this.run.tug.who.length)); if (!f) return []; if (f.v) return Array.from({ length: n }, () => ({ mon: villageOf(f.v).mon }));
    const L = f.men.map(([name, , , c, lk]) => ({ n: name, c, lk })); while (L.length < n) L.push({ n: f.n + L.length, c: ['swordsman', 'archer', 'mage'][L.length % 3], lk: '' }); return L.slice(0, n);
  }

  // ---------------------------------------------------------- 서버에서 온 것
  on(m) {
    if (m.s === 'in' || m.s === 'out') return this.clear();
    if (m.s === 'tugGo') this._go(m); else if (m.s === 'tugEnd') this._end(m); else if (m.s === 'th') this._hit(m);
    else if (m.s === 'tug' && this.run?.tug && !this.men.length) this._men(this._foes());
  }
  _go(m) {
    const g = this.game, me = g.ents.me; this._rope(); if (this.seed !== m.seed) { this.seed = m.seed; this.calls = tugCalls(m.seed); this.n = -1; this.live = 0; this.base = ropeNow() * 1.3; g.sfx.play('horn', { gain: 0.6 }); this._men(this._foes()); }
    if (!m.who.includes(state.me.id)) { if (m.who.length === 1) g.hud.toast(`${m.by}님이 줄을 잡았습니다. 가까이 가서 함께 당기세요.`, 'info'); return; }
    if (!this.v.locked) { this.v._halt(); this.v.locked = true; g.riding.off(); me.model.stop(); g.cam.yaw = PI; g.cam.pitch = 0.2; }
    if (!this.B) this._show(); this.B.crew.textContent = m.who.length > 1 ? `${m.who.length}명이 함께 · 힘 +${round(min(TUG.syncMax, TUG.sync * (m.who.length - 1)) * 100)}%` : '문파 사람이 함께 잡으면 힘이 더 실립니다';
  }
  _show() {
    this.sum = 0; this.done.clear(); clearTimeout(this.T); const i = state.tug;
    this.el.innerHTML = `<div class="tgv-top"><p></p><small></small></div><div class="tgv-lane"><u></u>${this.calls.map((c, k) => `<i class="${c ? 'h' : 'p'}" data-i="${k}">${CALLS[c][0]}</i>`).join('')}</div><div class="gvb-j"></div><button class="tgv-b p" data-k="0"><b>당겨</b><small>영차!</small></button><button class="tgv-b h" data-k="1"><b>버텨</b><small>으랏차!</small></button>`;
    this.el.classList.remove('hidden'); this.root.classList.add('in-gvbeat'); const q = (c) => this.el.querySelector(c); q('.tgv-top').prepend(ropeBar(0, i?.me?.n || state.guild?.n || '우리', foeName(i) || '상대'));
    this.B = { say: q('.tgv-top p'), crew: q('.tgv-top small'), knot: q('.tgr i'), lane: q('.tgv-lane'), hitAt: q('.tgv-lane u'), tok: [...this.el.querySelectorAll('.tgv-lane i')], j: q('.gvb-j'), btn: [...this.el.querySelectorAll('.tgv-b')] };
  }
  tap(k) {
    const G = this.run?.tug, B = this.B; if (!G || !B) return; B.btn[k].classList.remove('tap'); void B.btn[k].offsetWidth; B.btn[k].classList.add('tap');
    const t = serverNow() - G.at, i = round((t - TUG.first) / TUG.gap); if (i < 0 || i >= TUG.n || this.done.has(i)) return; const o = round(t - tugBeatAt(i)); if (abs(o) > TUG.gap * 0.42) return;
    this.done.add(i); this._mark(i, tugJudge(this.calls[i], k, o), this.calls[i] !== k); net.send({ t: 'gv', a: 'th', i, k, o });
  }
  _mark(i, q, wrong = false) {
    const B = this.B, g = this.game; B.tok[i].classList.add('hit', JUDGE[q][1]); B.j.textContent = wrong ? `${CALLS[this.calls[i]][0]}!` : JUDGE[q][0]; B.j.className = 'gvb-j ' + JUDGE[q][1]; void B.j.offsetWidth; B.j.classList.add('show'); this.sum += q; this.live += (q - 1) * 0.11;
    g.sfx.play(q > 1 ? 'nmPerfect' : q ? 'ok' : 'miss', { gain: 0.7 }); if (q > 1) buzz(18);
  }
  _hit(m) { const e = this.game.ents.get(m.id); if (!e || !m.q) return; if (!e.isMe) this.live += (m.q - 1) * 0.05; this.game.fx.glints(e.x, e.y + 1.9, e.z, { color: m.q > 1 ? '#ffd76a' : '#bfe0ff', n: 4, rad: 0.3, life: 0.6, rise: 1 }); }
  _end(m) {
    const g = this.game, me = m.list.find((x) => x[0] === state.me.id); this.seed = 0; this.n = -1; for (const [id, , sc] of m.list) { const e = g.ents.get(id); e?.model?.stop?.(); if (sc > 0) e?.model?.play?.('cheer', 1.4); } this.v.locked = false; g.player._itKey = null;
    const L = this.men; setTimeout(() => { if (this.men === L && !this.run?.tug) this._men([]); }, 2600);
    if (!this.B) return; this.root.classList.remove('in-gvbeat'); this.B = null; if (!me) { this.el.classList.add('hidden'); return; }
    const full = TUG.n * 2, left = max(0, TUG.day - state.gv.t); g.sfx.play(me[2] >= full * 0.5 ? 'clear' : 'ok');
    this.el.replaceChildren(h('div', { class: 'gvb-end tgv-end' }, h('b', null, me[2] >= full * 0.9 ? '줄이 쑥 딸려 옵니다!' : me[2] >= full * 0.6 ? '한 뼘 더 끌어왔습니다' : me[2] > 0 ? '줄을 붙잡고 버텼습니다' : '구령을 놓쳤습니다'), ropeBar(m.to, state.tug?.me?.n || '우리', foeName(state.tug)), h('span', null, me[3] ? `문파의 힘 +${me[3]}${m.crew > 1 ? ` (${m.crew}명이 함께)` : ''}` : me[2] ? '오늘 실을 힘은 다 써서 연습으로 당겼습니다' : '힘을 싣지 못했습니다. 다시 당길 수 있습니다'), h('small', null, left ? `오늘 ${left}판 더 힘을 실을 수 있습니다` : '내일 다시 힘을 실을 수 있습니다')));
    this.T = setTimeout(() => this.el.classList.add('hidden'), 3800);
  }

  // ---------------------------------------------------------- 매 프레임
  _ui(t) {
    const B = this.B; if (!B) return; const n = max(0, min(TUG.n - 1, Math.ceil((t - TUG.first) / TUG.gap - 0.35)));
    B.say.textContent = t < 0 ? `줄을 꼭 잡으세요 ${Math.ceil(-t / 1000)}` : t > tugBeatAt(TUG.n - 1) + 400 ? '줄을 놓으세요!' : CALLS[this.calls[n]][1]; B.knot.style.left = 50 - max(-1, min(1, ropeNow() + this.live * 0.3)) * 44 + '%';
    B.tok.forEach((el, i) => { const u = (tugBeatAt(i) - t) / TUG.gap; el.style.transform = `translate(-50%, -50%) translateX(${u * 104}px)`; el.style.opacity = u > 4.6 || u < -0.9 ? 0 : u < 0 ? 1 + u : 1; if (!this.done.has(i) && u < -0.42) { this.done.add(i); this._mark(i, 0); } });
    const i = round((t - TUG.first) / TUG.gap), near = i >= 0 && i < TUG.n && !this.done.has(i) && abs(t - tugBeatAt(i)) < TUG.fine ? this.calls[i] : -1; B.btn.forEach((b, k) => b.classList.toggle('now', near === k)); B.hitAt.classList.toggle('now', near >= 0);
  }
  update(dt) {
    const r = this.run, g = this.game; if (!r) return; if (r.raid && !r.tug) { if (this.group) this.group.visible = false; return; } this._rope(); const G = this.group; G.visible = true;
    const on = r.tug, t = on ? serverNow() - on.at : -1, n = on ? Math.floor((t - TUG.first) / TUG.gap + 0.5) : -1, playing = on && t > 0, u = on ? ((t - TUG.first) / TUG.gap + 0.5) % 1 : 0, call = playing && n >= 0 && n < TUG.n ? this.calls[n] : -1;
    // 당길 때는 우리 쪽으로, 버틸 때는 상대 쪽으로 한 번씩 쏠린다
    const jerk = call < 0 ? 0 : max(0, sin(u * PI)) * (call ? 0.2 : -0.2), want = on ? -(this.base + this.live) * 1.1 + jerk : -ropeNow() * 1.3; this.off += (max(-1.9, min(1.9, want)) - this.off) * min(1, dt * (on ? 7 : 2)); this.y += ((on ? 1.02 : 0.1) - this.y) * min(1, dt * 5); G.r.position.set(this.off, this.y + (call >= 0 ? sin(t * 0.05) * 0.012 : 0), 0);
    if (playing && n !== this.n) { this.n = n; if (n >= 0 && n < TUG.n) { g.sfx.play('drumLow', { gain: 0.8 }); if (call) g.sfx.play('thud', { gain: 0.5 }); g.fx.dust(VIL.x + this.off + (call ? 3 : -3), VIL.h, VIL.z + ROPE.z, { n: 6, ring: 1.2, size: 0.6 }); } }
    this.men.forEach((m, i) => { const o = m.model; if (!o) return; const x = VIL.x + this._x(1, i), z = VIL.z + this._z(i); o.group.position.set(x, groundAt(x, z), z); o.group.rotation.y = -PI / 2; const pull = call === 1 ? sin(u * PI) : 0.35; if (m.mon) { o.group.rotation.x = playing ? -0.12 - pull * 0.22 : 0; o.setMove(playing ? 0.12 : 0); } else if (on && m.n0 !== n) { m.n0 = n; o.play(call === 1 ? 'gv_tug' : 'gv_hold', TUG.gap / 1000, { loop: false }); } o.update(dt); });
    if (on) on.who.forEach((id, i) => {
      const e = g.ents.get(id); if (!e?.model) return; const x = VIL.x + this._x(-1, i), z = VIL.z + this._z(i); if (!e.isMe) { e.tr = PI / 2; } else if (this.v.locked) { const dx = x - e.x, dz = z - e.z, d = hypot(dx, dz), k = min(d, max(3.4, d * 1.4) * dt); if (d > 0.02) { e.x += (dx / d) * k; e.z += (dz / d) * k; } e.r = PI / 2; }
      if (hypot(x - e.x, z - e.z) < 1.2 && e.tugN !== n) { e.tugN = n; e.model.play(call === 0 ? 'gv_tug' : 'gv_hold', TUG.gap / 1000, { loop: false }); }
    });
    if (on) this._ui(t);
  }
}

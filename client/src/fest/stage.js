// 잔치 놀이가 함께 쓰는 바탕: 시계, 누르고 떼기, 셈에 손놀림 넣기, 끝맺음. 셈은 shared/fest/ 가 하고 여기서는 화면만 맡는다
import * as THREE from 'three';
import { FEST } from '@shared/festival.js';
import { toWorld } from '@shared/nightmarket.js';
import { net } from '../net.js';
import { h } from '../ui/dom.js';
import { groundAt } from '../engine/terrain.js';
import { Stage } from '../nm/sheet.js';
import './fest.css';

const _v = new THREE.Vector3();
export const dot = (c, t) => `<b class="nd-dot" style="background:${c}">${t}</b>`;
export class FestStage extends Stage {
  constructor(nm, cls, sim) {
    super(nm, 'ft ' + cls); this.sim = sim; this.spot = FEST; this.me = this.game.ents.me; this.m = this.me.model; this.moves = []; this.p0 = 0; this.t = 0; this.vis = 0; this.over = false; this.held = false; this.wait = 1; this.late = 0; this.center = null;
    this.el.addEventListener('pointerdown', (e) => { if (e.target.closest('button') || this.box || this.card) return; e.preventDefault(); this.ptr = e.pointerId; this._press(e); }); this.move = (e) => { if (e.pointerId === this.ptr) this._drag?.(e); };
    this.up = (e) => { if (e.pointerId !== this.ptr) return; this.ptr = null; if (this.held) this._lift(e); }; this.el.addEventListener('pointermove', this.move); window.addEventListener('pointerup', this.up); window.addEventListener('pointercancel', this.up);
    this.keys = (e) => { if (e.code !== 'Space' || this.box || this.card) return; e.preventDefault(); if (e.type === 'keydown' && !e.repeat) this._press(e); else if (e.type === 'keyup' && this.held) this._lift(e); }; window.addEventListener('keydown', this.keys); window.addEventListener('keyup', this.keys);
  }
  begin() { this.p0 = performance.now(); }
  now() { return this.p0 ? Math.max(this.t, Math.floor(performance.now() - this.p0)) : 0; }
  // 손놀림 하나를 셈에 넣는다
  put(k) { if (!this.p0 || this.over) return; const t = this.t = this.now(); this.sim.input(t, k); this.moves.push([t, k]); this._drain(); }
  _press(e) { this.held = true; this.down?.(e); }
  _lift(e) { this.held = false; this.lift?.(e); }
  _drain() { for (const e of this.sim.ev.splice(0)) this.on(e); }
  step(dt) { if (!this.p0 || this.over) return; this.t = this.now(); this.sim.advance(this.t); this._drain(); this.tick?.(dt); if (this.sim.over && !this.over) this.finish(); }
  finish(wait = 1.4) { this.over = true; this.sent = true; this.held = false; net.send({ t: 'fest', a: 'done', m: this.moves }); this.wait = wait; this.x.classList.add('gone'); this.closing?.(); }
  end(m) { this.res = m; }
  after(dt) {
    this.vis += dt; this.body?.(dt); this.cam?.(dt); if (!this.over || this.done) return;
    if ((this.wait -= dt) > 0) return; if (this.res) { this.done = true; this.x.classList.remove('gone'); this.report(this.res); } else if ((this.late += dt) > 6) { this.done = true; this.game.hud.toast('판을 셈하지 못했습니다. 잠시 뒤에 다시 해 주세요.'); this.nm.quit(); }
  }
  close() { super.close(); window.removeEventListener('pointerup', this.up); window.removeEventListener('pointercancel', this.up); window.removeEventListener('keydown', this.keys); window.removeEventListener('keyup', this.keys); }
  // ---------------------------------------------------------- 자리
  at(x, z, y = 0) { const [wx, wz] = toWorld(this.spot, x, z); return [wx, groundAt(wx, wz) + y, wz]; }
  // 모형 안의 자리(x, y, z)를 세계 좌표로
  local(g, x, y, z) { return _v.set(x, y, z).applyMatrix4(g.matrixWorld).toArray(); }
  screen(x, y, z) { const w = this.game.world.camera; _v.set(x, y, z).project(w); return [(_v.x * 0.5 + 0.5) * innerWidth, (-_v.y * 0.5 + 0.5) * innerHeight, _v.z < 1]; }
  stand(p, r, act) { const G = this.me.group; G.position.set(...p); G.rotation.set(0, r, 0); if (act && this.act !== act) { this.act = act; this.m.play(act, 9999, { loop: true }); } }
  bar(...rows) { const el = h('div', { class: 'ft-bar' }, ...rows); this.el.prepend(el); return el; }
}
// 소리 시계로 굽는 큰 종. 살짝 어긋난 두 배음이 겹쳐 웅웅 울린다(맥놀이)
export function bakeBell(c, f = 108, len = 5.5, bright = 1) {
  const sr = c.sampleRate, n = Math.round(sr * len), b = c.createBuffer(1, n, sr), x = b.getChannelData(0); let peak = 0;
  for (const [m, a, tau, d] of [[1, 1, 2.6, 0.55], [1.99, 0.42 * bright, 1.5, 0.9], [2.74, 0.34 * bright, 1.0, 0.7], [3.72, 0.24 * bright, 0.62, 1.3], [5.1, 0.17 * bright, 0.36, 0], [6.9, 0.1 * bright, 0.2, 0]]) for (const q of d ? [-d / 2, d / 2] : [0]) { const w = (2 * Math.PI * (f * m + q)) / sr, g = d ? a / 2 : a; for (let i = 0; i < n; i++) x[i] += Math.sin(w * i) * g * Math.exp(-i / sr / tau) * (1 - Math.exp(-i / sr / 0.004)); }
  for (let i = 0; i < n; i++) { if (i < sr * 0.03) x[i] += (Math.random() * 2 - 1) * 0.22 * bright * (1 - i / (sr * 0.03)); peak = Math.max(peak, Math.abs(x[i])); } for (let i = 0; i < n; i++) x[i] = x[i] / peak * Math.min(1, (n - i) / (sr * 0.3)); return b;
}

// 화면 밖에서 오는 공격: 나를 노리는 예고된 공격의 임자가 화면에 보이지 않으면, 그쪽 가장자리에 붉은 초승달을 띄우고 그쪽 귀에 소리를 낸다
import * as THREE from 'three';
import { state } from './state.js';
import { angleDiff } from '@shared/noise.js';
import { inShape } from './shy.js';

const MAX = 4, V = new THREE.Vector3();
const SVG = '<svg viewBox="-60 -36 120 50"><path class="fk-b" d="M-54 12Q0 -30 54 12Q0 -4 -54 12Z"/><path class="fk-f" d="M-54 12Q0 -30 54 12Q0 -4 -54 12Z"/><path class="fk-a" d="M-13 -13L0 -34L13 -13Q0 -19 -13 -13Z"/></svg>';

export class Flank {
  constructor(game, root) {
    this.game = game; this.shots = []; this.hurts = new Map(); this.heard = new Map(); this.soundAt = 0;
    this.el = document.createElement('div'); this.el.className = 'flanks'; root.insertBefore(this.el, root.firstChild);
    this.pool = Array.from({ length: MAX }, () => { const e = document.createElement('i'); e.innerHTML = SVG; this.el.appendChild(e); return { e, on: false, f: e.querySelector('.fk-f') }; });
  }
  clear() { this.shots.length = 0; this.hurts.clear(); this.heard.clear(); for (const p of this.pool) this._off(p); }
  _off(p) { if (p.on) { p.on = false; p.e.className = ''; } }
  // 날려 보내는 공격은 바닥에 자국이 없으니 따로 적어 둔다
  shot(ent, atk, r, wind) {
    const me = this.game.ents.me; if (!me) return;
    const dx = me.x - ent.x, dz = me.z - ent.z, d = Math.hypot(dx, dz);
    if (d < (atk.range || 20) + 3 && Math.abs(angleDiff(Math.atan2(dx, dz), r)) < 0.16 + ((atk.spread || 0) * Math.PI) / 360) this.shots.push({ id: ent.id, at: this.game.ents.clock, until: this.game.ents.clock + wind + Math.min(1, d / (atk.speed || 20)), strong: ent.strong });
  }
  // 보이지 않는 곳에서 맞았다
  hurt(ent, k) { if (ent && !this.seen(ent)) this.hurts.set(ent.id, { ent, until: this.game.ents.clock + 0.7, k }); }
  seen(ent) {
    V.set(ent.x, ent.y + ent.height * 0.6, ent.z).project(this.game.world.camera);
    return V.z < 1 && Math.abs(V.x) < 0.97 && Math.abs(V.y) < 1.02;
  }
  // 화면에서 본 쪽(위가 앞, 오른쪽이 +)
  angle(ent) {
    const me = this.game.ents.me, yaw = this.game.cam.yaw, dx = ent.x - me.x, dz = ent.z - me.z;
    return Math.atan2(-dx * Math.cos(yaw) + dz * Math.sin(yaw), dx * Math.sin(yaw) + dz * Math.cos(yaw));
  }
  update(on) {
    const g = this.game, E = g.ents, me = E.me, now = E.clock, list = new Map();
    if (this.shots.length) this.shots = this.shots.filter((s) => s.until > now);
    for (const [id, h] of this.hurts) if (h.until < now) this.hurts.delete(id);
    if (on && me && state.me && !state.me.dead && state.settings.flank !== false) {
      const add = (id, from, until, strong, k) => { const ent = E.get(id); if (!ent || ent === me || ent.kind === 'n' || this.seen(ent)) return; const a = this.angle(ent), q = list.get(id); if (!q || q.until > until) list.set(id, { ent, a, until, strong, k: k ?? Math.max(0, Math.min(1, (now - from) / Math.max(0.1, until - from))) }); };
      for (const d of g.dangers) {
        if (typeof d.id !== 'number' || d.until < now || (d.h && d.h === state.light)) continue;
        d.from ??= now; if (inShape(d, me.x, me.z, 0.7)) add(d.id, d.from, d.until, d.strong);
      }
      for (const s of this.shots) add(s.id, s.at, s.until, s.strong);
      for (const [id, h] of this.hurts) add(id, 0, now + 0.01, true, 2);
    }
    // 가까운 쪽끼리는 하나로 묶고, 먼저 닿을 것부터 보인다
    const show = []; for (const q of [...list.values()].sort((a, b) => b.k - a.k)) if (show.length < MAX && !show.some((s) => Math.abs(angleDiff(s.a, q.a)) < 0.3)) show.push(q);
    for (let i = 0; i < MAX; i++) {
      const p = this.pool[i], q = show[i]; if (!q) { this._off(p); continue; }
      p.on = true; p.e.className = 'on' + (q.k > 1 ? ' hit' : q.strong ? ' big' : '');
      p.e.style.left = `calc(50% + ${(Math.sin(q.a) * 41).toFixed(1)}vh)`; p.e.style.top = `${(53 - Math.cos(q.a) * 33).toFixed(1)}%`; p.e.style.setProperty('--r', q.a.toFixed(3) + 'rad'); p.f.style.opacity = Math.min(1, 0.15 + q.k * 0.85);
      if (q.k <= 1 && !(this.heard.get(q.ent.id) > now) && (!state.auto || q.strong) && now - this.soundAt > 0.28) { this.heard.set(q.ent.id, now + 1.6); this.soundAt = now; g.sfx.flank(Math.sin(q.a), q.strong); }
    }
    if (this.heard.size > 40) this.heard.clear();
  }
}

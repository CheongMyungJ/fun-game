// 데굴데굴 — 캔버스 그리기와 움직임 연출.
// 규칙은 engine.js 가 정하고, 여기서는 그 기록(rec)을 받아 화면에 풀어 보여 준다.

import { DIRS, MARBLE } from './engine.js';

export const MARBLE_COLORS = [
  { base: '#ff6b6b', light: '#ffc9c2', dark: '#b22f3f' },
  { base: '#4cc3f5', light: '#cdf1ff', dark: '#1a79ad' },
  { base: '#ffd84d', light: '#fff5c4', dark: '#c08d0c' },
  { base: '#3ddc97', light: '#c9f8e1', dark: '#148a56' },
];
const PORTAL_COLORS = ['#cdbdff', '#ffb26b'];

const C = {
  rimTop: '#7d73dc', rimBottom: '#5a50b4',
  recess: '#1f1a43', tileA: '#2d2760', tileB: '#322c69',
  blockTop: '#8a80e6', blockBottom: '#6a60c8', blockSide: '#453d92',
  stoneTop: '#c3bdd8', stoneBottom: '#9f98bb', stoneSide: '#655f80', crack: '#4d4766',
  gum: '#f58fc5', gumLight: '#ffd0e8', gumDark: '#c85b99',
  pit: '#0b0919', pitEdge: '#1b1738',
  woodTop: '#dba56a', woodBottom: '#b97a45', woodSide: '#7c4c28', woodLine: '#8f5a30',
  gate: '#ece7ff', hint: '#ffcf5a',
};

const RIM = 0.3;          // 테두리 두께 (칸 크기 대비)
const R_MARBLE = 0.36;
const V0 = 9, ACC = 80, VMAX = 30; // 굴러가는 속도: 칸/초, 칸/초²

function ticksAt(ms) {
  const t = ms / 1000;
  const tAcc = (VMAX - V0) / ACC;
  if (t < tAcc) return V0 * t + (ACC * t * t) / 2;
  return V0 * tAcc + (ACC * tAcc * tAcc) / 2 + VMAX * (t - tAcc);
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) { ctx.roundRect(x, y, w, h, r); return; }
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// 색을 못 가려도 알아볼 수 있게 색마다 다른 무늬를 쓴다
function glyphPath(ctx, kind, s) {
  ctx.beginPath();
  if (kind === 0) ctx.arc(0, 0, s * 0.8, 0, Math.PI * 2);
  else if (kind === 1) {
    for (let k = 0; k < 3; k++) {
      const a = -Math.PI / 2 + (k * Math.PI * 2) / 3;
      ctx[k ? 'lineTo' : 'moveTo'](Math.cos(a) * s * 1.1, Math.sin(a) * s * 1.1);
    }
    ctx.closePath();
  } else if (kind === 2) ctx.rect(-s * 0.75, -s * 0.75, s * 1.5, s * 1.5);
  else {
    for (let k = 0; k < 8; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 4;
      const rad = k % 2 ? s * 0.45 : s * 1.15;
      ctx[k ? 'lineTo' : 'moveTo'](Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
  }
}

export class Renderer {
  constructor(canvas, { reducedMotion = false } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.bg = document.createElement('canvas');
    this.bgCtx = this.bg.getContext('2d');
    this.reducedMotion = reducedMotion;
    this.level = null;
    this.pos = [];
    this.rot = [];
    this.squash = [];
    this.view = { holes: 0, pits: 0, crumbles: 0 };
    this.anim = null;
    this.effects = [];
    this.particles = [];
    this.hint = null;
    this.shake = null;
    this.cell = 48;
    this.dpr = 1;
    this.dirty = true;
    this.bgDirty = true;
    this._last = 0;
    this._frame = this._frame.bind(this);
    requestAnimationFrame(this._frame);
  }

  setLevel(level, state) {
    this.level = level;
    this.rot = new Array(level.n).fill(0).map((_, i) => i * 1.7);
    this.squash = new Array(level.n).fill(null);
    this.particles = [];
    this.hint = null;
    this.setState(state);
  }

  // 되돌리기·처음부터처럼 연출 없이 바로 바꿀 때
  setState(state) {
    this.anim = null;
    this.effects = [];
    this.shake = null;
    this.pos = state.pos.slice();
    this.view = { holes: state.holes, pits: state.pits, crumbles: state.crumbles };
    this.bgDirty = true;
    this.dirty = true;
  }

  get busy() { return !!this.anim; }

  resize(availW, availH) {
    if (!this.level) return;
    const { w, h } = this.level;
    const cell = Math.max(20, Math.min(88, Math.floor(Math.min(availW / (w + 2 * RIM), availH / (h + 2 * RIM)))));
    const cssW = Math.round((w + 2 * RIM) * cell);
    const cssH = Math.round((h + 2 * RIM) * cell);
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    this.cell = cell; this.dpr = dpr;
    this.ox = RIM * cell; this.oy = RIM * cell;
    for (const c of [this.canvas, this.bg]) {
      c.width = Math.round(cssW * dpr);
      c.height = Math.round(cssH * dpr);
    }
    this.canvas.style.width = cssW + 'px';
    this.canvas.style.height = cssH + 'px';
    this.canvas.style.borderRadius = Math.round(cell * 0.34) + 'px';
    this.cssW = cssW; this.cssH = cssH;
    this.bgDirty = true;
    this.dirty = true;
  }

  cx(at) { return this.ox + ((at % this.level.w) + 0.5) * this.cell; }
  cy(at) { return this.oy + (((at / this.level.w) | 0) + 0.5) * this.cell; }

  /* ---------- 움직임 ---------- */

  playMove(rec, from, to, d, onEvent, onDone) {
    const events = [];
    const n = this.level.n;
    for (let i = 0; i < n; i++) {
      for (const seg of rec.tracks[i]) {
        if (seg.tele >= 0) events.push({ tau: seg.t + 0.5, type: 'tele', i, from: seg.to, to: seg.tele });
      }
      if (rec.ends[i]) events.push({ tau: rec.ends[i].t + 1, i, ...rec.ends[i] });
      if (rec.rests[i]) events.push({ tau: rec.rests[i].t, type: 'rest', i, at: rec.rests[i].at, why: rec.rests[i].why, run: rec.tracks[i].length });
    }
    for (const idx of rec.broken) events.push({ tau: rec.ticks, type: 'crumble', idx, at: this.level.crumbles[idx] });
    events.sort((a, b) => a.tau - b.tau);
    this.anim = {
      rec, from, to, d, events, next: 0, t0: performance.now(), onEvent, onDone,
      rot0: this.rot.slice(), speed: this.reducedMotion ? 1.8 : 1,
    };
    this.hint = null;
  }

  _fire(ev) {
    const a = this.anim;
    const lv = this.level;
    const now = performance.now();
    if (ev.type === 'hole') {
      this.view.holes |= 1 << ev.idx; this.bgDirty = true;
      const color = lv.colors[ev.i];
      this.effects.push({ type: 'drop', at: ev.at, color, rot: this.rot[ev.i], t0: now, dur: 220 });
      this.effects.push({ type: 'ring', at: ev.at, color: MARBLE_COLORS[color].base, t0: now, dur: 450 });
      this._sparkle(ev.at, MARBLE_COLORS[color].light, 10);
    } else if (ev.type === 'pit') {
      this.effects.push({ type: 'fall', at: ev.at, color: lv.colors[ev.i], rot: this.rot[ev.i], t0: now, dur: 420 });
      if (!this.reducedMotion) this.shake = { t0: now, dur: 320, amp: this.cell * 0.07 };
    } else if (ev.type === 'fill') {
      this.view.pits |= 1 << ev.idx; this.bgDirty = true;
      this.effects.push({ type: 'sink', at: ev.at, t0: now, dur: 200 });
      this._dust(ev.at, 0, 0, 8, '#cdb08a');
    } else if (ev.type === 'rest') {
      const { dx, dy } = DIRS[a.d];
      this.squash[ev.i] = { t0: now, dur: ev.why === 'sticky' ? 260 : 130, dx, dy, amt: ev.why === 'sticky' ? 0.22 : Math.min(0.2, 0.08 + ev.run * 0.02) };
      if (ev.why === 'sticky') this._dust(ev.at, 0, 0, 5, C.gumLight);
      else if (ev.run >= 2) this._dust(ev.at, dx, dy, 3, 'rgba(230,225,255,0.7)');
    } else if (ev.type === 'crumble') {
      this.view.crumbles |= 1 << ev.idx; this.bgDirty = true;
      this._shards(ev.at);
    } else if (ev.type === 'tele') {
      const color = PORTAL_COLORS[lv.portalId[ev.from]] || PORTAL_COLORS[0];
      this.effects.push({ type: 'ring', at: ev.from, color, t0: now, dur: 380 });
      this.effects.push({ type: 'ring', at: ev.to, color, t0: now, dur: 380 });
    }
    a.onEvent?.(ev);
  }

  _sparkle(at, color, count) {
    if (this.reducedMotion) return;
    const x = this.cx(at), y = this.cy(at);
    for (let k = 0; k < count; k++) {
      const ang = Math.random() * Math.PI * 2;
      const sp = this.cell * (1.5 + Math.random() * 2.5);
      this.particles.push({ x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, life: 0, max: 380 + Math.random() * 250, size: this.cell * (0.05 + Math.random() * 0.05), color, shape: 'star', drag: 3 });
    }
  }

  _dust(at, dx, dy, count, color) {
    if (this.reducedMotion) return;
    const x = this.cx(at) + dx * this.cell * 0.4, y = this.cy(at) + dy * this.cell * 0.4;
    for (let k = 0; k < count; k++) {
      const ang = Math.random() * Math.PI * 2;
      const sp = this.cell * (0.6 + Math.random() * 1.2);
      this.particles.push({ x, y, vx: Math.cos(ang) * sp - dx * sp * 0.6, vy: Math.sin(ang) * sp - dy * sp * 0.6, life: 0, max: 260 + Math.random() * 160, size: this.cell * (0.035 + Math.random() * 0.03), color, shape: 'dot', drag: 5 });
    }
  }

  _shards(at) {
    const x = this.cx(at), y = this.cy(at);
    const count = this.reducedMotion ? 0 : 12;
    for (let k = 0; k < count; k++) {
      const ang = Math.random() * Math.PI * 2;
      const sp = this.cell * (1.2 + Math.random() * 2.6);
      this.particles.push({
        x: x + (Math.random() - 0.5) * this.cell * 0.5, y: y + (Math.random() - 0.5) * this.cell * 0.5,
        vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - this.cell, g: this.cell * 9,
        life: 0, max: 420 + Math.random() * 260, size: this.cell * (0.07 + Math.random() * 0.08),
        color: Math.random() < 0.5 ? C.stoneTop : C.stoneBottom, shape: 'shard', rot: Math.random() * 6, vr: (Math.random() - 0.5) * 14, drag: 1.5,
      });
    }
  }

  // 클리어 축하
  celebrate() {
    if (this.reducedMotion) return;
    const colors = [...MARBLE_COLORS.map((c) => c.base), C.hint, '#ffffff'];
    for (let k = 0; k < 70; k++) {
      const ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
      const sp = this.cell * (4 + Math.random() * 7);
      this.particles.push({
        x: this.cssW / 2 + (Math.random() - 0.5) * this.cssW * 0.5, y: this.cssH * 0.62,
        vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, g: this.cell * 14,
        life: 0, max: 900 + Math.random() * 700, size: this.cell * (0.07 + Math.random() * 0.07),
        color: colors[k % colors.length], shape: k % 3 ? 'shard' : 'star', rot: Math.random() * 6, vr: (Math.random() - 0.5) * 16, drag: 0.9,
      });
    }
  }

  showHint(d) { this.hint = { d, t0: performance.now() }; }
  clearHint() { this.hint = null; this.dirty = true; }

  /* ---------- 매 프레임 ---------- */

  _frame(now) {
    requestAnimationFrame(this._frame);
    if (!this.level || !this.cssW) return;
    const dt = Math.min(50, now - (this._last || now));
    this._last = now;

    const a = this.anim;
    let tau = 0;
    if (a) {
      tau = ticksAt((now - a.t0) * a.speed);
      const done = tau >= a.rec.ticks;
      if (done) tau = a.rec.ticks;
      while (a.next < a.events.length && a.events[a.next].tau <= tau + 1e-6) this._fire(a.events[a.next++]);
      if (done) {
        this.pos = a.to.pos.slice();
        this.view = { holes: a.to.holes, pits: a.to.pits, crumbles: a.to.crumbles };
        this.bgDirty = true;
        this.anim = null;
        a.onDone?.();
      }
    }

    const animating = a || this.effects.length || this.particles.length || this.hint || this.shake
      || this.squash.some(Boolean) || this.level.portalTo.some((p) => p >= 0);
    if (!animating && !this.dirty && !this.bgDirty) return;
    this.dirty = false;

    if (this.bgDirty) { this._drawStatic(); this.bgDirty = false; }
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.drawImage(this.bg, 0, 0);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (this.shake) {
      const u = (now - this.shake.t0) / this.shake.dur;
      if (u >= 1) this.shake = null;
      else ctx.translate(Math.sin(u * 40) * this.shake.amp * (1 - u), Math.cos(u * 31) * this.shake.amp * (1 - u));
    }

    this._drawPortals(ctx, now);
    this._drawMovers(ctx, now, a && this.anim ? a : null, tau);
    this._drawEffects(ctx, now);
    this._drawParticles(ctx, dt);
    if (this.hint) this._drawHint(ctx, now);
  }

  _drawMovers(ctx, now, a, tau) {
    const lv = this.level;
    const cell = this.cell;
    for (let i = 0; i < lv.n; i++) {
      let at = this.pos[i];
      let x, y, scale = 1;
      if (a) {
        at = a.from.pos[i];
        if (at < 0) continue;
        x = this.cx(at); y = this.cy(at);
        let travelled = 0;
        let gone = false;
        for (const seg of a.rec.tracks[i]) {
          if (tau <= seg.t) break;
          const f = Math.min(1, tau - seg.t);
          const fx = this.cx(seg.from), fy = this.cy(seg.from), tx = this.cx(seg.to), ty = this.cy(seg.to);
          if (seg.tele >= 0) {
            if (f < 0.5) { x = fx + (tx - fx) * f * 2; y = fy + (ty - fy) * f * 2; scale = 1 - f * 1.7; }
            else { x = this.cx(seg.tele); y = this.cy(seg.tele); scale = 0.15 + (f - 0.5) * 1.7; }
          } else { x = fx + (tx - fx) * f; y = fy + (ty - fy) * f; scale = 1; }
          travelled += f;
        }
        const end = a.rec.ends[i];
        if (end && tau >= end.t + 1) gone = true;
        if (gone) continue;
        const { dx, dy } = DIRS[a.d];
        this.rot[i] = a.rot0[i] + (travelled / R_MARBLE) * (dx + dy);
      } else {
        if (at < 0) continue;
        x = this.cx(at); y = this.cy(at);
      }

      let sx = scale, sy = scale;
      const sq = this.squash[i];
      if (sq) {
        const u = (now - sq.t0) / sq.dur;
        if (u >= 1) this.squash[i] = null;
        else {
          const k = sq.amt * Math.sin(Math.PI * Math.min(1, u * 1.15)) * (1 - u * 0.4);
          if (sq.dx) { sx *= 1 - k; sy *= 1 + k * 0.5; x += sq.dx * k * cell * 0.3; }
          else { sy *= 1 - k; sx *= 1 + k * 0.5; y += sq.dy * k * cell * 0.3; }
        }
      }
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(sx, sy);
      if (lv.kinds[i] === MARBLE) this._marble(ctx, cell * R_MARBLE, lv.colors[i], this.rot[i]);
      else this._crate(ctx, cell);
      ctx.restore();
    }
  }

  _marble(ctx, r, color, rot, seated = false) {
    const c = MARBLE_COLORS[color];
    if (!seated) {
      ctx.fillStyle = 'rgba(8,6,24,0.38)';
      ctx.beginPath();
      ctx.ellipse(r * 0.1, r * 0.2, r * 1.02, r * 0.98, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.05);
    g.addColorStop(0, c.light);
    g.addColorStop(0.45, c.base);
    g.addColorStop(1, c.dark);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();

    ctx.save();
    ctx.rotate(rot);
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = c.dark;
    glyphPath(ctx, color, r * 0.42);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.ellipse(-r * 0.36, -r * 0.42, r * 0.26, r * 0.16, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = Math.max(1, r * 0.08);
    ctx.beginPath(); ctx.arc(0, 0, r * 0.86, 0.25, 1.35); ctx.stroke();
    if (seated) {
      ctx.fillStyle = 'rgba(10,8,30,0.28)';
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    }
  }

  _crate(ctx, cell, sunk = false) {
    const s = cell * 0.82, half = s / 2, rad = cell * 0.12;
    if (!sunk) {
      ctx.fillStyle = 'rgba(8,6,24,0.36)';
      rr(ctx, -half + cell * 0.03, -half + cell * 0.08, s, s, rad); ctx.fill();
      ctx.fillStyle = C.woodSide;
      rr(ctx, -half, -half + cell * 0.05, s, s, rad); ctx.fill();
    }
    const top = sunk ? s : s - cell * 0.03;
    const g = ctx.createLinearGradient(0, -half, 0, half);
    g.addColorStop(0, C.woodTop); g.addColorStop(1, C.woodBottom);
    ctx.fillStyle = g;
    rr(ctx, -half, -half, s, top, rad); ctx.fill();
    ctx.strokeStyle = C.woodLine;
    ctx.lineWidth = Math.max(1.5, cell * 0.045);
    ctx.lineJoin = 'round';
    const m = s * 0.2;
    rr(ctx, -half + m, -half + m, s - 2 * m, top - 2 * m, rad * 0.5); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-half + m, -half + m); ctx.lineTo(half - m, -half + top - m);
    ctx.moveTo(half - m, -half + m); ctx.lineTo(-half + m, -half + top - m);
    ctx.stroke();
    if (sunk) {
      ctx.fillStyle = 'rgba(10,8,30,0.4)';
      rr(ctx, -half, -half, s, s, rad); ctx.fill();
    }
  }

  _drawPortals(ctx, now) {
    const lv = this.level;
    const cell = this.cell;
    for (let at = 0; at < lv.size; at++) {
      if (lv.portalTo[at] < 0) continue;
      const color = PORTAL_COLORS[lv.portalId[at]];
      const x = this.cx(at), y = this.cy(at), r = cell * 0.37;
      const g = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
      g.addColorStop(0, '#0c0920'); g.addColorStop(0.7, '#1a1440'); g.addColorStop(1, color);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      const spin = this.reducedMotion ? 0 : now / 500;
      ctx.strokeStyle = color;
      ctx.lineCap = 'round';
      for (let k = 0; k < 3; k++) {
        const rad = r * (0.82 - k * 0.24);
        const a0 = spin * (1 + k * 0.5) * (k % 2 ? -1 : 1) + k * 2.1;
        ctx.globalAlpha = 0.9 - k * 0.22;
        ctx.lineWidth = Math.max(1.5, cell * (0.06 - k * 0.012));
        ctx.beginPath(); ctx.arc(x, y, rad, a0, a0 + 1.9); ctx.stroke();
        ctx.beginPath(); ctx.arc(x, y, rad, a0 + Math.PI, a0 + Math.PI + 1.9); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }

  _drawEffects(ctx, now) {
    const cell = this.cell;
    this.effects = this.effects.filter((e) => now - e.t0 < e.dur);
    for (const e of this.effects) {
      const u = (now - e.t0) / e.dur;
      const x = this.cx(e.at), y = this.cy(e.at);
      ctx.save();
      ctx.translate(x, y);
      if (e.type === 'drop') {
        const s = 1 - 0.26 * (1 - (1 - u) * (1 - u));
        ctx.scale(s, s);
        this._marble(ctx, cell * R_MARBLE, e.color, e.rot, u > 0.5);
      } else if (e.type === 'fall') {
        const s = Math.max(0.01, 1 - u);
        ctx.scale(s, s);
        ctx.globalAlpha = 1 - u * 0.6;
        this._marble(ctx, cell * R_MARBLE, e.color, e.rot + u * 7, true);
      } else if (e.type === 'sink') {
        const s = 1 - 0.1 * u;
        ctx.scale(s, s);
        this._crate(ctx, cell, u > 0.6);
      } else if (e.type === 'ring') {
        ctx.globalAlpha = 1 - u;
        ctx.strokeStyle = e.color;
        ctx.lineWidth = cell * 0.07 * (1 - u) + 1;
        ctx.beginPath(); ctx.arc(0, 0, cell * (0.3 + u * 0.45), 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }
  }

  _drawParticles(ctx, dt) {
    const s = dt / 1000;
    this.particles = this.particles.filter((p) => (p.life += dt) < p.max);
    for (const p of this.particles) {
      const damp = Math.max(0, 1 - (p.drag || 0) * s);
      p.vx *= damp; p.vy *= damp;
      if (p.g) p.vy += p.g * s;
      p.x += p.vx * s; p.y += p.vy * s;
      if (p.vr) p.rot += p.vr * s;
      const u = p.life / p.max;
      ctx.globalAlpha = u < 0.7 ? 1 : (1 - u) / 0.3;
      ctx.fillStyle = p.color;
      if (p.shape === 'dot') {
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1 - u * 0.5), 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot || 0);
        if (p.shape === 'star') { glyphPath(ctx, 3, p.size * (1 - u * 0.4)); ctx.fill(); }
        else ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
  }

  _drawHint(ctx, now) {
    const { dx, dy } = DIRS[this.hint.d];
    const cell = this.cell;
    const midX = this.cssW / 2, midY = this.cssH / 2;
    const t = this.reducedMotion ? 0.5 : ((now - this.hint.t0) / 900) % 1;
    const size = Math.min(this.cssW, this.cssH) * 0.11;
    ctx.save();
    ctx.translate(midX, midY);
    ctx.rotate(Math.atan2(dy, dx));
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let k = 0; k < 3; k++) {
      const phase = (t + k / 3) % 1;
      const off = (phase - 0.5) * cell * 2.2;
      const alpha = Math.sin(phase * Math.PI);
      for (const [color, width] of [['rgba(15,10,40,0.55)', size * 0.5], [C.hint, size * 0.26]]) {
        ctx.globalAlpha = alpha * 0.95;
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(off - size * 0.5, -size);
        ctx.lineTo(off + size * 0.5, 0);
        ctx.lineTo(off - size * 0.5, size);
        ctx.stroke();
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  /* ---------- 움직이지 않는 것들 ---------- */

  _drawStatic() {
    const ctx = this.bgCtx;
    const lv = this.level;
    const cell = this.cell;
    const { ox, oy, cssW, cssH } = this;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    // 테두리(쟁반)
    const rim = ctx.createLinearGradient(0, 0, 0, cssH);
    rim.addColorStop(0, C.rimTop); rim.addColorStop(1, C.rimBottom);
    ctx.fillStyle = rim;
    ctx.fillRect(0, 0, cssW, cssH);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    rr(ctx, 2, 2, cssW - 4, cssH - 4, cell * 0.3); ctx.stroke();

    // 움푹한 바닥
    const fw = lv.w * cell, fh = lv.h * cell;
    ctx.fillStyle = C.recess;
    rr(ctx, ox - 2, oy - 2, fw + 4, fh + 4, cell * 0.14); ctx.fill();
    const gap = Math.max(1, cell * 0.03);
    for (let y = 0; y < lv.h; y++) for (let x = 0; x < lv.w; x++) {
      ctx.fillStyle = (x + y) % 2 ? C.tileB : C.tileA;
      rr(ctx, ox + x * cell + gap, oy + y * cell + gap, cell - 2 * gap, cell - 2 * gap, cell * 0.12); ctx.fill();
    }

    for (let at = 0; at < lv.size; at++) {
      const x = ox + (at % lv.w) * cell, y = oy + ((at / lv.w) | 0) * cell;
      const mx = x + cell / 2, my = y + cell / 2;
      if (lv.stickyAt[at]) this._gum(ctx, mx, my);
      const gd = lv.gateAt[at];
      if (gd >= 0) this._gate(ctx, mx, my, gd);
      const pi = lv.pitAt[at];
      if (pi >= 0) this._pit(ctx, x, y, !!(this.view.pits & (1 << pi)));
      const hi = lv.holeAt[at];
      if (hi >= 0) this._hole(ctx, mx, my, lv.holes[hi].color, !!(this.view.holes & (1 << hi)));
    }

    // 테두리가 바닥에 드리우는 그늘
    const sh = ctx.createLinearGradient(0, oy, 0, oy + cell * 0.22);
    sh.addColorStop(0, 'rgba(6,4,20,0.42)'); sh.addColorStop(1, 'rgba(6,4,20,0)');
    ctx.fillStyle = sh; ctx.fillRect(ox, oy, fw, cell * 0.22);
    const sl = ctx.createLinearGradient(ox, 0, ox + cell * 0.14, 0);
    sl.addColorStop(0, 'rgba(6,4,20,0.26)'); sl.addColorStop(1, 'rgba(6,4,20,0)');
    ctx.fillStyle = sl; ctx.fillRect(ox, oy, cell * 0.14, fh);

    for (let at = 0; at < lv.size; at++) {
      const x = ox + (at % lv.w) * cell, y = oy + ((at / lv.w) | 0) * cell;
      if (lv.wallAt[at]) this._block(ctx, x, y, C.blockTop, C.blockBottom, C.blockSide);
      const ci = lv.crumbleAt[at];
      if (ci >= 0 && !(this.view.crumbles & (1 << ci))) {
        this._block(ctx, x, y, C.stoneTop, C.stoneBottom, C.stoneSide);
        this._cracks(ctx, x, y, at);
      }
    }
  }

  _block(ctx, x, y, top, bottom, side) {
    const cell = this.cell, pad = Math.max(1, cell * 0.03), rad = cell * 0.18, lift = cell * 0.1;
    ctx.fillStyle = 'rgba(6,4,20,0.35)';
    rr(ctx, x + pad, y + pad + lift * 0.9, cell - 2 * pad, cell - 2 * pad, rad); ctx.fill();
    ctx.fillStyle = side;
    rr(ctx, x + pad, y + pad, cell - 2 * pad, cell - 2 * pad, rad); ctx.fill();
    const g = ctx.createLinearGradient(0, y, 0, y + cell);
    g.addColorStop(0, top); g.addColorStop(1, bottom);
    ctx.fillStyle = g;
    rr(ctx, x + pad, y + pad - lift * 0.35, cell - 2 * pad, cell - 2 * pad - lift * 0.65, rad); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.lineWidth = Math.max(1, cell * 0.025);
    rr(ctx, x + pad + cell * 0.08, y + pad - lift * 0.35 + cell * 0.07, cell - 2 * pad - cell * 0.16, cell - 2 * pad - lift * 0.65 - cell * 0.14, rad * 0.6); ctx.stroke();
  }

  _cracks(ctx, x, y, seed) {
    const cell = this.cell;
    ctx.strokeStyle = C.crack;
    ctx.lineWidth = Math.max(1.2, cell * 0.035);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const flip = seed % 2 ? -1 : 1;
    const mx = x + cell / 2, my = y + cell * 0.45;
    const pts = [[-0.3, -0.34], [-0.1, -0.12], [-0.2, 0.04], [0.02, 0.14], [-0.04, 0.34]];
    ctx.beginPath();
    pts.forEach(([px, py], k) => ctx[k ? 'lineTo' : 'moveTo'](mx + px * cell * flip, my + py * cell));
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(mx - 0.1 * cell * flip, my - 0.12 * cell);
    ctx.lineTo(mx + 0.16 * cell * flip, my - 0.2 * cell);
    ctx.lineTo(mx + 0.3 * cell * flip, my - 0.06 * cell);
    ctx.stroke();
  }

  _gum(ctx, mx, my) {
    const cell = this.cell, r = cell * 0.4;
    ctx.fillStyle = C.gumDark;
    ctx.beginPath();
    for (let k = 0; k <= 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      const rad = r * (1 + 0.09 * Math.sin(a * 5 + 1) + 0.05 * Math.sin(a * 3));
      ctx[k ? 'lineTo' : 'moveTo'](mx + Math.cos(a) * rad, my + Math.sin(a) * rad + cell * 0.03);
    }
    ctx.closePath(); ctx.fill();
    const g = ctx.createRadialGradient(mx - r * 0.3, my - r * 0.35, r * 0.1, mx, my, r * 1.1);
    g.addColorStop(0, C.gumLight); g.addColorStop(0.55, C.gum); g.addColorStop(1, C.gumDark);
    ctx.fillStyle = g;
    ctx.beginPath();
    for (let k = 0; k <= 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      const rad = r * (0.94 + 0.09 * Math.sin(a * 5 + 1) + 0.05 * Math.sin(a * 3));
      ctx[k ? 'lineTo' : 'moveTo'](mx + Math.cos(a) * rad, my + Math.sin(a) * rad);
    }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.ellipse(mx - r * 0.35, my - r * 0.38, r * 0.2, r * 0.11, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(mx + r * 0.3, my + r * 0.25, r * 0.07, 0, Math.PI * 2); ctx.fill();
  }

  _gate(ctx, mx, my, d) {
    const cell = this.cell;
    const { dx, dy } = DIRS[d];
    ctx.fillStyle = 'rgba(236,231,255,0.1)';
    rr(ctx, mx - cell * 0.42, my - cell * 0.42, cell * 0.84, cell * 0.84, cell * 0.12); ctx.fill();
    ctx.strokeStyle = 'rgba(236,231,255,0.28)';
    ctx.lineWidth = Math.max(1, cell * 0.025);
    rr(ctx, mx - cell * 0.42, my - cell * 0.42, cell * 0.84, cell * 0.84, cell * 0.12); ctx.stroke();
    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(Math.atan2(dy, dx));
    ctx.strokeStyle = C.gate;
    ctx.lineWidth = Math.max(2, cell * 0.085);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const off of [-0.13, 0.13]) {
      ctx.globalAlpha = off < 0 ? 0.55 : 1;
      ctx.beginPath();
      ctx.moveTo(cell * (off - 0.1), -cell * 0.2);
      ctx.lineTo(cell * (off + 0.1), 0);
      ctx.lineTo(cell * (off - 0.1), cell * 0.2);
      ctx.stroke();
    }
    ctx.restore();
  }

  _pit(ctx, x, y, filled) {
    const cell = this.cell, pad = cell * 0.09;
    const g = ctx.createRadialGradient(x + cell / 2, y + cell * 0.58, cell * 0.05, x + cell / 2, y + cell / 2, cell * 0.6);
    g.addColorStop(0, '#000'); g.addColorStop(1, C.pitEdge);
    ctx.fillStyle = g;
    rr(ctx, x + pad, y + pad, cell - 2 * pad, cell - 2 * pad, cell * 0.14); ctx.fill();
    if (filled) {
      ctx.save();
      ctx.translate(x + cell / 2, y + cell / 2);
      ctx.scale(0.9, 0.9);
      this._crate(ctx, cell, true);
      ctx.restore();
      return;
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = Math.max(1.5, cell * 0.05);
    rr(ctx, x + pad, y + pad, cell - 2 * pad, cell - 2 * pad, cell * 0.14); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + pad + cell * 0.14, y + cell - pad - 0.5);
    ctx.lineTo(x + cell - pad - cell * 0.14, y + cell - pad - 0.5);
    ctx.stroke();
  }

  _hole(ctx, mx, my, color, filled) {
    const cell = this.cell;
    const c = MARBLE_COLORS[color];
    const g = ctx.createRadialGradient(mx, my + cell * 0.06, cell * 0.04, mx, my, cell * 0.34);
    g.addColorStop(0, '#07051a'); g.addColorStop(1, '#1d1840');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(mx, my, cell * 0.33, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = c.base;
    ctx.globalAlpha = filled ? 1 : 0.9;
    ctx.lineWidth = Math.max(2, cell * 0.075);
    ctx.beginPath(); ctx.arc(mx, my, cell * 0.36, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.translate(mx, my);
    if (filled) {
      ctx.scale(0.74, 0.74);
      this._marble(ctx, cell * R_MARBLE, color, 0.4, true);
    } else {
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = c.base;
      glyphPath(ctx, color, cell * 0.105);
      ctx.fill();
    }
    ctx.restore();
  }
}

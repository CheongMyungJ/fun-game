// 부적 그리기: 붓을 들면 둘레가 느려지고, 화면에 손가락으로 무늬를 긋는다. 무늬를 알아보는 셈은 shared/talisman.js, 도술의 연출은 talfx.js.
//   열기 { t:'tal', a:'open' } → 서버의 's:open' → 획을 보내 → 'talis'. 연습은 서버를 거치지 않는다
import { PATTERNS, PATTERN_IDS, GRADES, chainOf, guide, packStroke, readSpot, readStroke } from '@shared/talisman.js';
import { SECRET_BY_ID, TAL_REACH } from '@shared/forms.js';
import { josa } from '@shared/josa.js';
import { clamp } from '@shared/noise.js';
import { state, events, serverNow } from './state.js';
import { net } from './net.js';
import { h } from './ui/dom.js';
import { uiIcon } from './ui/icons.js';
import { skillArt } from './ui/skillart.js';
import { TalFx } from './talfx.js';
import { buzz } from './impact.js';
import './ui/brush.css';

// 지금 먹이 몇 장인지. 쓰지 않는 동안은 서버가 따로 알려 주지 않으므로 셈으로 채운다 { n, max, k 다음 장이 찬 정도, left 남은 초 }
export function inkNow() {
  const o = state.ink, step = o.sec * 1000, past = o.n >= o.max ? 0 : Math.max(0, serverNow() - o.at), n = Math.min(o.max, o.n + Math.floor(past / step));
  return { n, max: o.max, k: n >= o.max ? 1 : (past % step) / step, left: n >= o.max ? 0 : Math.ceil((step - (past % step)) / 1000) };
}
export const knownPats = () => PATTERN_IDS.filter((id) => (state.me?.lv || 1) >= PATTERNS[id].lv);
const TRIES = 'tal-tries', tries = () => { try { return +localStorage.getItem(TRIES) || 0; } catch { return 0; } }, tried = () => { try { localStorage.setItem(TRIES, tries() + 1); } catch { /* 무시 */ } };
const GRADE_COLOR = ['', '#c8d0dc', '#8ee6b0', '#8ac4ff', '#ffd45a'];

export class Brush {
  constructor(game) {
    this.game = game; this.fx = new TalFx(game);
    this.on = false; this.practice = false; this.at = null; this.k = 0; this.held = new Set();
    this.pts = []; this.pid = null; this.guide = ''; this.t = 0; this.left = 0; this.sec = 5; this.ready = false; this.sent = false; this.pend = null; this.res = null; this.sparks = [];
    net.on('tal', (m) => this._msg(m));
    net.on('talis', (m) => { const e = game.ents.get(m.id); if (e) this.fx.cast(e, m); });
    net.on('hold', (m) => this._hold(m));
    net.on('brush', (m) => { const e = game.ents.get(m.id); if (!e || e.isMe) return; e.brushing = !!m.on; if (m.on) e.model.play?.('e_brush', 16); else if (e.model.emoting === 'brush') e.model.stop(); });
  }
  clear() { this._close(); for (const e of this.held) e.holdK = undefined; this.held.clear(); this.k = 0; }

  // ---------------------------------------------------------- 열고 닫기
  open(spot = null) {
    const g = this.game, me = g.ents.me;
    if (this.on || !me || state.me.dead) return;
    if (!state.dos.tal) { events.emit('sys', { text: '아직 부적을 배우지 않았습니다. 범골 서쪽의 묘한 할미를 찾아가 보세요.', kind: 'info' }); return; }
    const ink = inkNow(), near = spot || this.nearSpot();
    if (!near && ink.n < 1) { g.sfx.play('fail'); g.hud.toast(`먹이 말랐습니다. ${ink.left}초 뒤에 한 장이 찹니다.`); return; }
    if (g.fishingOn || g.player.fishing || g.riding.tame || g.netting.on) return;
    this.practice = false; this.at = near; this.ready = false; this.sec = near ? 15 : 5;
    this.guide = near ? near.pat : tries() < 3 ? 'fire' : '';
    this._show(); net.send({ t: 'tal', a: 'open' });
  }
  // 도술 창에서: 시간을 재지 않고 마음껏 그려 본다
  train(id = 'fire') {
    if (this.on) return;
    this.practice = true; this.at = null; this.ready = true; this.guide = id; this.pre = '';
    this._show();
  }
  // 병풍 속에서: 서버를 거치지 않고, 알아본 무늬를 부른 쪽에 돌려준다. pat 이 있으면 그 무늬를 본보기로 보여 준다
  // o: { sec 초, title 제목, quit 그리지 않고 그만두었을 때 }.  cb(무늬, 읽은 것, 보낼 획)
  ask(pat, cb, o = {}) {
    if (this.on) return;
    this.practice = false; this.at = null; this.cb = cb; this.ask0 = o; this.ready = true; this.sec = o.sec || 14; this.pre = ''; this.guide = pat || ''; this.fix = pat || '';
    this._show();
  }
  nearSpot() {
    const me = this.game.ents.me; if (!me || state.run || state.room) return null;
    for (const s of Object.values(SECRET_BY_ID)) if (s.k === 'tal' && !state.dos.s.includes(s.id) && Math.hypot(s.x - me.x, s.z - me.z) < TAL_REACH - 0.6) return s;
    return null;
  }
  close() { if (!this.on) return; const quit = this.cb && this.ask0?.quit; if (!this.practice && !this.cb) net.send({ t: 'tal', a: 'close' }); this._close(); this.game.sfx.play('talClose'); quit?.(); }

  _show() {
    const g = this.game; this.on = true; this.t = 0; this.left = this.sec; this.pts = []; this.pid = null; this.sent = false; this.pend = null; this.res = null; this.sparks.length = 0;
    g.input.reset(); g.player.attackHeld = false; g.player.cancelChannel(); g.player.dodge = g.player.action = g.player.buffer = null; g.forms.release();
    g.player._itKey = null; g.hud.setInteract(null);
    this._build(); g.hud.el.classList.add('brushing');
    if (this.cb) { g.sfx.play('talOpen'); buzz(16, true); } else if (!this.practice) { g.sfx.play('talOpen'); buzz(16, true); g.ents.me.model.stop?.(); g.ents.me.model.play?.('e_brush', this.sec + 0.6); }
    this._chips(); this._say();
  }
  _close() {
    if (this.el) { const el = this.el; this.el = null; el.classList.add('out'); el.style.pointerEvents = 'none'; setTimeout(() => el.remove(), this.res ? 760 : 180); this._fade = this.res ? { el, cv: this.cv, g: this.g } : null; }
    if (!this.on) return;
    this.on = false; const me = this.game.ents.me, was = this.practice; this.practice = false; this.cb = null; this.fix = ''; this.at = null; this.pts = []; this.pid = null;
    this.game.hud?.el.classList.remove('brushing');
    if (me?.model.emoting === 'brush') me.model.stop();
    if (was) events.emit('practiced', {});
  }

  _build() {
    this.el?.remove();
    const cv = this.cv = h('canvas', { class: 'bs-pad' });
    this.el = h('div', { id: 'brush', class: this.practice ? 'practice' : '' },
      h('div', { class: 'bs-veil' }), cv,
      h('div', { class: 'bs-top' }, this.title = h('b'), this.sub = h('span'), this.bar = h('div', { class: 'bs-time' }, h('i'))),
      this.msg = h('div', { class: 'bs-msg' }),
      this.out = h('div', { class: 'bs-out hidden' }),
      this.row = h('div', { class: 'bs-row' }),
      h('button', { class: 'bs-x', 'aria-label': '그만두기', html: uiIcon('close'), onclick: () => { this.game.sfx.play('ui'); this.close(); } }));
    document.body.appendChild(this.el);
    const dpr = Math.min(2, window.devicePixelRatio || 1), W = innerWidth, H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr; this.g = cv.getContext('2d'); this.g.scale(dpr, dpr); this.W = W; this.H = H;
    cv.addEventListener('pointerdown', (e) => {
      if (this.pid !== null || this.sent || this.res && !this.practice) return;
      e.preventDefault(); this.pid = e.pointerId; try { cv.setPointerCapture(e.pointerId); } catch { /* 무시 */ }
      this.res = null; this.out.classList.add('hidden'); this.pts = [[e.clientX, e.clientY]]; this.inkAt = 0; this.msg.classList.remove('on');
    });
    cv.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.pid) return;
      for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) this._add(q.clientX, q.clientY);
    });
    const up = (e) => { if (e.pointerId !== this.pid) return; this.pid = null; this._done(); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  }
  _add(x, y) {
    const p = this.pts, l = p[p.length - 1], d = Math.hypot(x - l[0], y - l[1]);
    if (d < 3 || p.length > 700) return;
    p.push([x, y]); this.inkAt += d;
    if (this.inkAt > 34) { this.inkAt = 0; this.game.sfx.play('ink'); }
    if (this.sparks.length < 60) this.sparks.push({ x, y, vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.7) * 60, t: 0, s: 1.5 + Math.random() * 2.5 });
  }
  _chips() {
    const ids = knownPats(), known = this.at ? [this.at.pat] : this.fix ? [this.fix] : ids;
    this.row.replaceChildren(...known.map((id) => {
      const ch = this.pre && chainOf(this.pre, id);
      return h('button', { class: 'bs-chip' + (this.guide === id ? ' on' : '') + (ch ? ' link' : ''), style: { '--c': PATTERNS[id].color }, onclick: () => { this.guide = this.guide === id && !this.at && !this.fix ? '' : id; this.game.sfx.play('ui'); this._chips(); this._say(); } },
        ch ? h('em', null, ch.name) : null, h('i', { html: skillArt('t_' + id) }), h('span', null, PATTERNS[id].name));
    }));
  }
  _say(text) {
    const P = PATTERNS[this.guide];
    this.title.textContent = this.practice ? '부적 연습' : this.at ? this.at.name : this.cb && this.ask0?.title || '무늬를 그리세요';
    this.sub.textContent = text || (P ? P.how : this.practice ? '아래에서 무늬를 고르면 본보기가 나옵니다' : '무늬를 누르면 본보기가 나옵니다');
  }
  _note(text) { if (!this.el) return; this.msg.textContent = text; this.msg.classList.remove('on'); void this.msg.offsetWidth; this.msg.classList.add('on'); }
  _miss(text) { this._note(text); this.game.sfx.play('fail'); buzz(30, true); this.bad = { pts: this.pts, t: 0 }; this.pts = []; this.sent = false; }

  // 획을 다 그었다
  _done() {
    const p = this.pts; let len = 0;
    for (let i = 1; i < p.length; i++) len += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    if (len < 70) { this.pts = []; return; }
    const flat = packStroke(p), read = flat && (this.at || this.fix ? readSpot(flat, this.at?.pat || this.fix) : readStroke(flat, this.practice || this.cb ? PATTERN_IDS : knownPats()));
    if (!read) return this._miss(this.guide ? '무늬가 흐트러졌습니다. 점선을 따라 한 번에 그어 보세요.' : '알아볼 수 없는 무늬입니다. 한 번에 이어 그어 보세요.');
    if (this.practice) { this._result(read); this.game.sfx.play(read.grade === 4 ? 'seal4' : 'seal'); return; }
    if (this.at && read.id !== this.at.pat) return this._miss(`${josa(PATTERNS[read.id].name, '이', '가')} 아니라 ${PATTERNS[this.at.pat].name} 무늬가 어울리는 자리입니다.`);
    if (this.cb) {
      if (this.fix && read.id !== this.fix) return this._miss(`${josa(PATTERNS[read.id].name, '이', '가')} 아니라 ${PATTERNS[this.fix].name} 무늬가 어울리는 자리입니다.`);
      const cb = this.cb; this._result(read); this.game.sfx.play(read.grade === 4 ? 'seal4' : 'seal'); this._close(); cb(read.id, read, flat); return;
    }
    this.sent = true; this.read = read;
    if (this.ready) net.send({ t: 'tal', a: 'draw', p: flat }); else this.pend = flat;
  }
  _result(read, chain) {
    this.res = { ...read, t: 0, pts: this.pts.slice() }; this.pts = [];
    const G = GRADES[read.grade], P = PATTERNS[read.id];
    this.out.className = `bs-out g${read.grade}`; this.out.style.setProperty('--c', GRADE_COLOR[read.grade]);
    this.out.replaceChildren(h('b', null, G.name), h('span', null, chain ? `${P.name} · 겹부적 ${chain.name}` : this.practice ? `${P.name} ${read.score}점` : P.name));
  }

  // ---------------------------------------------------------- 서버의 답
  _msg(m) {
    if (m.ink) state.ink = m.ink;
    if (m.s === 'open') {
      if (!this.on) { net.send({ t: 'tal', a: 'close' }); return; }
      this.ready = true; this.sec = this.left = m.sec; this.pre = m.pre || ''; this.at = m.at ? SECRET_BY_ID[m.at] : null;
      if (this.at) this.guide = this.at.pat;
      if (this.pre && !this.at) { const c = knownPats().map((id) => [id, chainOf(this.pre, id)]).filter((x) => x[1]); if (c.length) this._note(`${PATTERNS[this.pre].name} 다음에 ${c.map((x) => PATTERNS[x[0]].name).join(', ')}: 겹부적`); }
      this._chips(); this._say();
      if (this.pend) { net.send({ t: 'tal', a: 'draw', p: this.pend }); this.pend = null; }
      return;
    }
    if (!this.on || this.practice) return;
    if (m.s === 'done') { if (this.read) this._result(this.read, this.pre ? chainOf(this.pre, this.read.id) : null); tried(); this._close(); return; }
    if (m.s === 'miss') this._miss('알아볼 수 없는 무늬입니다. 한 번에 이어 그어 보세요.');
    else if (m.s === 'wrong') this._miss(`${PATTERNS[this.at?.pat || 'fire'].name} 무늬가 어울리는 자리입니다.`);
    else if (m.s === 'night') { this._miss('밤이 되어야 빛이 듭니다. 해가 진 뒤에 다시 오세요.'); }
    else { if (m.s === 'late') this.game.hud.toast('붓이 말랐습니다.'); this._close(); this.game.sfx.play('talClose'); }
  }

  // ---------------------------------------------------------- 느려진 둘레
  _hold(m) {
    const E = this.game.ents, by = E.get(m.by);
    for (const [id, k] of m.g) {
      const e = E.get(id); if (!e) continue;
      if (k >= 1) { e.holdK = undefined; e.holdT = 0; this.held.delete(e); } else { e.holdK = k; e.holdT = m.dur; this.held.add(e); }
    }
    if (m.dur && by) { this.game.fx.ring(by.x, by.z, { rad: 15, color: '#bcd8ff', core: '#ffffff', life: 0.7, width: 0.6 }); this.game.fx.ring(by.x, by.z, { rad: 9, color: '#e6f2ff', life: 0.5, width: 0.4 }); if (!by.isMe) this.game.sfx.play('talOpen', { gain: 0.4 }); }
  }
  // 몬스터를 그리기 전에: 느려진 놈의 예고·동작·미뤄 둔 일을 함께 늦춘다
  before(dt) {
    if (!this.held.size) return;
    const g = this.game;
    for (const e of this.held) {
      if ((e.holdT -= dt) <= 0 || e.dead || g.ents.get(e.id) !== e) { e.holdK = undefined; this.held.delete(e); continue; }
      const lag = dt * (1 - e.holdK);
      if (e.atkFx) e.atkFx.by = e;
      if (e.windupUntil > g.ents.clock) e.windupUntil += lag;
      for (const j of e.timeline) j.at += lag;
      for (const d of g.dangers) if (d.id === e.id) d.until += lag;
    }
  }
  // 느려진 동안의 바람·물·풀
  air(dt) { return dt * (1 - 0.8 * this.k); }
  // 화면의 색: 둘레가 푸르스름하게 가라앉는다. world.setDay 뒤에 부른다
  grade(w) {
    if (this.k < 0.01) return;
    const u = w.post.u, k = this.k; u.uSat.value *= 1 - 0.55 * k; u.uVig.value += 0.5 * k; u.uLo.value.z += 0.1 * k; u.uHi.value.x -= 0.1 * k; u.uHi.value.z += 0.05 * k;
  }

  update(dt) {
    const want = this.on && !this.practice && !this.cb ? 1 : 0; this.k += (want - this.k) * (1 - Math.exp(-dt * (want ? 9 : 6))); if (this.k < 0.004 && !want) this.k = 0;
    for (const e of this.game.ents.map.values()) if (e.brushing && !e.dead) this.fx.tip(e, dt);
    if (this._fade) { if (this.res) { this.res.t += dt; this._draw(this._fade.g, dt); if (this.res.t > 0.75) { this.res = null; this._fade = null; } } else this._fade = null; }
    if (!this.on) return;
    this.t += dt;
    if (!this.practice) {
      if (!this.cb) this.game.cam.yaw += dt * 0.035;
      if (this.ready) this.left -= dt;
      this.bar.firstChild.style.transform = `scaleX(${clamp(this.left / this.sec, 0, 1)})`; this.bar.classList.toggle('hot', this.left < 1.6);
      if (this.left < -1.2 || (!this.ready && this.t > 6) || state.me.dead) { this._close(); return; }
    } else if (this.res) { this.res.t += dt; }
    this._draw(this.g, dt);
  }

  // ---------------------------------------------------------- 화면에 긋기
  _path(g, pts) { g.beginPath(); for (let i = 0; i < pts.length; i++) { const [x, y] = pts[i]; if (!i) g.moveTo(x, y); else if (i < pts.length - 1) { const n = pts[i + 1]; g.quadraticCurveTo(x, y, (x + n[0]) / 2, (y + n[1]) / 2); } else g.lineTo(x, y); } }
  _ink(g, pts, color, a = 1, w = 1) {
    if (pts.length < 2) return;
    g.lineCap = g.lineJoin = 'round'; g.globalAlpha = a; this._path(g, pts);
    for (const [lw, al, c] of [[30, 0.1, color], [19, 0.2, color], [11, 0.95, color], [4.5, 1, '#fffdf2']]) { g.strokeStyle = c; g.globalAlpha = a * al; g.lineWidth = lw * w; g.stroke(); }
    g.globalAlpha = 1;
  }
  _shape(id, box) { const [cx, cy, S] = box; return guide(id, 72).map(([x, y]) => [cx + (x - 0.5) * S, cy + (y - 0.5) * S]); }
  _draw(g, dt) {
    const { W, H } = this; g.clearRect(0, 0, W, H);
    const S = Math.min(H * 0.5, 240), box = [W / 2, H * 0.47, S];
    if (this.on && this.guide && !this.res) {      // 본보기: 점선과 그 위를 도는 빛
      const p = this._shape(this.guide, box), c = PATTERNS[this.guide].color, dim = this.pts.length ? 0.45 : 1;
      g.lineCap = 'round'; g.setLineDash([1, 13]); g.lineWidth = 6; g.strokeStyle = '#ffffff'; g.globalAlpha = 0.62 * dim; this._path(g, p); g.stroke(); g.setLineDash([]);
      const n = p.length - 1, k = (this.t * 0.62) % 1.25;
      if (k < 1 && dim === 1) for (let i = 0; i < 9; i++) { const u = k - i * 0.013; if (u < 0) break; const f = u * n, a = Math.floor(f), q = p[Math.min(n, a)], r = p[Math.min(n, a + 1)]; g.globalAlpha = 0.9 * (1 - i / 9); g.fillStyle = i ? c : '#ffffff'; g.beginPath(); g.arc(q[0] + (r[0] - q[0]) * (f - a), q[1] + (r[1] - q[1]) * (f - a), 9 - i * 0.7, 0, 6.3); g.fill(); }
      if (!this.pts.length) { g.globalAlpha = 1; g.fillStyle = c; g.beginPath(); g.arc(p[0][0], p[0][1], 8, 0, 6.3); g.fill(); g.strokeStyle = '#ffffff'; g.lineWidth = 2.5; g.stroke(); }      // 첫 자리
    }
    if (this.bad) { this.bad.t += dt; const k = this.bad.t / 0.4; if (k >= 1) this.bad = null; else { const dx = Math.sin(k * 34) * 9 * (1 - k); this._ink(g, this.bad.pts.map(([x, y]) => [x + dx, y]), '#ff6a5a', 1 - k); } }
    if (this.pts.length) this._ink(g, this.pts, this.sent ? PATTERNS[this.read.id].color : '#ffd27a', 1, this.sent ? 1.12 : 1);
    for (let i = this.sparks.length - 1; i >= 0; i--) { const s = this.sparks[i]; s.t += dt * 1.9; if (s.t >= 1) { this.sparks.splice(i, 1); continue; } g.globalAlpha = 1 - s.t; g.fillStyle = '#ffeab4'; g.beginPath(); g.arc(s.x + s.vx * s.t, s.y + s.vy * s.t, s.s * (1 - s.t * 0.5), 0, 6.3); g.fill(); }
    // 알아본 무늬: 내 획이 반듯한 무늬로 다듬어지며 빛난다
    if (this.res) {
      const r = this.res, P = PATTERNS[r.id]; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of r.pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      const k = clamp(r.t / 0.18, 0, 1), out = this.practice ? 1 : clamp(1 - (r.t - 0.35) / 0.4, 0, 1), size = Math.max(x1 - x0, y1 - y0) * (1 + r.t * (this.practice ? 0 : 0.25));
      if (k < 1) this._ink(g, r.pts, P.color, (1 - k) * out);
      this._ink(g, this._shape(r.id, [(x0 + x1) / 2, (y0 + y1) / 2, size]), P.color, k * out, 1 + 0.5 * Math.max(0, 1 - r.t / 0.3));
      if (this.practice && k === 1) { g.globalAlpha = 0.5; g.setLineDash([4, 7]); g.strokeStyle = '#ffffff'; g.lineWidth = 2.5; this._path(g, r.pts); g.stroke(); g.setLineDash([]); }
    }
    g.globalAlpha = 1;
  }
}

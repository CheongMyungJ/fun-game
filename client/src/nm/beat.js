// 도깨비 장단 한 가락: 내가 장구를 잡고, 도깨비들은 춤을 춘다. 쿵은 화면 왼쪽, 덕은 오른쪽, 덩은 양쪽을 함께.
//   소리 시계에 맞춰 반주를 미리 예약하고, 화면의 시계는 그 소리가 귀에 닿는 때로 맞춘다. 셈은 shared/nm/jangdan.js
import { Beat, SONGS, LEAD } from '@shared/nm/jangdan.js';
import { toWorld } from '@shared/nightmarket.js';
import { clamp } from '@shared/noise.js';
import { state } from '../state.js';
import { net } from '../net.js';
import { h } from '../ui/dom.js';
import { groundAt } from '../engine/terrain.js';
import { buzz } from '../impact.js';
import { Stage } from './sheet.js';
import { DECK_H } from './place.js';

const PI = Math.PI, RED = '#f0523c', BLUE = '#3f8cff', GOLD = '#ffd24a', WORD = ['쿵', '덕', '덩'];
// 가락: 넉 장단에 한 바퀴. [칸, 음(미디), 길이(칸)]
const TUNE = [
  [[[0, 74, 3], [3, 74, 2], [5, 77, 1], [6, 79, 3], [9, 77, 2], [11, 74, 1]], [[0, 72, 3], [3, 74, 3], [6, 69, 6]], [[0, 74, 3], [3, 77, 3], [6, 79, 2], [8, 81, 1], [9, 79, 3]], [[0, 77, 2], [2, 74, 1], [3, 72, 3], [6, 74, 6]]],
  [[[0, 74, 2], [2, 74, 1], [3, 77, 3], [6, 79, 2], [8, 79, 1], [9, 77, 3]], [[0, 74, 2], [2, 72, 1], [3, 69, 3], [6, 72, 3], [9, 74, 3]], [[0, 81, 3], [3, 79, 2], [5, 77, 1], [6, 79, 3], [9, 81, 3]], [[0, 79, 2], [2, 77, 1], [3, 74, 3], [6, 74, 6]]],
  [[[0, 74, 2], [2, 77, 1], [3, 79, 1], [4, 81, 2], [6, 79, 2]], [[0, 77, 2], [2, 74, 2], [4, 72, 2], [6, 74, 2]], [[0, 81, 2], [2, 81, 1], [3, 84, 1], [4, 81, 2], [6, 79, 2]], [[0, 77, 2], [2, 79, 1], [3, 77, 1], [4, 74, 4]]],
  // 강강술래: 메기고(두 장단) 받는다(두 장단)
  [[[0, 69, 3], [3, 74, 3], [6, 76, 2], [8, 74, 1], [9, 71, 3]], [[0, 74, 2], [2, 76, 1], [3, 78, 3], [6, 76, 3], [9, 74, 3]], [[0, 81, 3], [3, 78, 3], [6, 76, 3], [9, 74, 3]], [[0, 76, 2], [2, 74, 1], [3, 71, 3], [6, 74, 6]]],
];
const ROOT = [[50, 45, 50, 45], [50, 53, 55, 50], [50, 45, 53, 50], [50, 55, 54, 50]], KKW = ['x.xx.xx.xx.x', 'x.xx.xx.xx.x', 'x.xxx.xx', 'x..x.xx..x.x'];
// 쇠붙이 소리: 어긋난 배음을 쌓아 굽는다. 징은 낮고 길게, 꽹과리는 높고 짧게
function metal(c, f, len, parts, bend, bite) {
  const sr = c.sampleRate, n = Math.round(sr * len), b = c.createBuffer(1, n, sr), x = b.getChannelData(0); let peak = 0;
  for (const [m, a, tau, at] of parts) { let ph = 0; const w = (2 * PI * f * m) / sr; for (let i = 0; i < n; i++) { const t = i / sr; ph += w * (1 + bend * (1 - Math.exp(-t * 5))); x[i] += Math.sin(ph) * a * Math.exp(-t / tau) * (1 - Math.exp(-t / at)); } }
  for (let i = 0; i < n; i++) { if (i < sr * 0.02) x[i] += (Math.random() * 2 - 1) * bite * (1 - i / (sr * 0.02)); peak = Math.max(peak, Math.abs(x[i])); } for (let i = 0; i < n; i++) x[i] = x[i] / peak * Math.min(1, (n - i) / (sr * 0.05)); return b;
}

export class DrumGame extends Stage {
  constructor(nm, song, seed) {
    super(nm, 'beat'); const g = this.game, s = this.spot = nm.M.spot, S = this.song = SONGS[song]; this.n = song; this.b = new Beat(song, seed); this.moves = []; this.p0 = 0; this.t = 0; this.last = 0; this.vis = 0; this.fx = []; this.press = [0, 0]; this.qi = 0; this.count = [];
    this.words = WORD; this.heads2 = ['북편', '채편']; this.scene();
    this.cv = h('canvas', { class: 'nd-lane' }); this.c2 = this.cv.getContext('2d'); this.prog = h('i'); this.combo = h('div', { class: 'nd-combo' }); this.heads = ['l', 'r'].map((k, i) => h('div', { class: 'nd-head ' + k }, h('b', null, this.words[i]), h('span', null, this.heads2[i])));
    this.el.prepend(h('div', { class: 'nd-prog' }, this.prog, h('u', { style: { left: S.need * 100 + '%' } })), this.combo, ...this.heads, this.cv); this.score = h('div', { class: 'nd-score' }, h('b', null, S.name), h('span', null, '0점')); this.el.append(this.score);
    this.fit = () => { const r = this.cv.getBoundingClientRect(), q = Math.min(2, devicePixelRatio || 1); this.W = r.width; this.H = r.height; this.cv.width = Math.round(r.width * q); this.cv.height = Math.round(r.height * q); this.c2.setTransform(q, 0, 0, q, 0, 0); }; this.fit(); window.addEventListener('resize', this.fit);
    this.el.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; e.preventDefault(); this._in(e.clientX < innerWidth / 2 ? 0 : 1); }); this.keys = (e) => { const k = { KeyF: 0, KeyA: 0, ArrowLeft: 0, KeyJ: 1, KeyL: 1, ArrowRight: 1 }[e.code]; if (k !== undefined && !e.repeat) { e.preventDefault(); this._in(k); } }; window.addEventListener('keydown', this.keys);
    g.music.hush = true; this._cam(); const dot = (c, t) => `<b class="nd-dot" style="background:${c}">${t}</b>`;
    this.intro(...this.guide(dot, RED, BLUE), () => this._start());
  }
  // 장터의 장단 마당: 방울이 자리에 내가 앉는다
  scene() {
    const g = this.game, nm = this.nm, s = this.spot;
    this.center = toWorld(s, -9.7, 0.6); this.me = g.ents.me; this.y = groundAt(...toWorld(s, -10.1, 0.6)) + DECK_H + 0.04;
    this.seat = toWorld(s, -10.0, 0.6); this.me.model.play('n_drum', 9999, { loop: true }); this.me.model.dr = [0, 0]; this.me.model.groove = 1;
    // 방울이는 곁에서 어깨춤을, 꼬마와 김서방은 마당에서 덩실덩실
    this.crew = []; const put = (look, x, z, y, act, r = PI / 2) => { const f = nm.folk.find((q) => q.look === look && !q.over); if (!f) return; f.over = this; f.m.stop(); f.m.setSit?.(null); f.m.play(act, 9999, { loop: true }); f.m.setExpr?.('joy'); const [wx, wz] = toWorld(s, x, z); this.crew.push({ f, x: wx, z: wz, y: y ? this.y : groundAt(wx, wz), r: s.r + r, base: act }); };
    put('dk_bang', -9.5, 1.75, 1, 'e_dance'); put('dk_kko', -7.5, 2.7, 0, 'e_dance', PI * 0.8); put('dk_kko', -7.5, -1.5, 0, 'e_mask', PI * 0.2); put('dk_kim', -8.4, -2.6, 0, 'e_clap', PI * 0.35);
  }
  guide(dot, R, B) { return ['beat', '도깨비 장단', [[dot(R, '쿵'), '붉은 북은 화면 왼쪽', '왼손으로 톡'], [dot(B, '덕'), '푸른 북은 화면 오른쪽', '오른손으로 톡'], [dot(`linear-gradient(90deg,${R} 50%,${B} 50%)`, '덩'), '반반 북은 양쪽을 함께', '두 손으로 한꺼번에']]]; }
  send() { net.send({ t: 'nm', a: 'done', m: this.moves }); }
  _start() {
    const c = this.game.sfx.ctx, S = this.song, beat = S.beat * S.slot, live = c && c.state === 'running' && state.settings.sfx, lat = live ? Math.min(0.25, c.outputLatency || c.baseLatency || 0.02) : 0; this.live = live; this.a0 = live ? c.currentTime + 0.4 : 0; this.lat = lat; this.p0 = performance.now() + (live ? 400 + lat * 1000 : 200);
    const n = Math.min(4, Math.floor((LEAD - 200) / beat)), says = ['하나', '둘', '셋', '얼쑤!'].slice(4 - n); for (let i = 0; i < n; i++) this.count.push([LEAD - (n - i) * beat, says[i]]);
    if (live) { this.jing = metal(c, 116, 2.6, [[1, 1, 1.1, 0.05], [1.52, 0.6, 0.8, 0.03], [2.04, 0.5, 0.7, 0.02], [2.74, 0.36, 0.5, 0.01], [3.9, 0.2, 0.3, 0.004], [5.1, 0.12, 0.2, 0.002]], 0.022, 0.05); this.kkw = metal(c, 640, 0.42, [[1, 1, 0.09, 0.001], [1.48, 0.8, 0.07, 0.001], [2.13, 0.7, 0.06, 0.001], [2.93, 0.5, 0.05, 0.001], [4.2, 0.35, 0.03, 0.001]], 0.006, 0.3); this.q = this._band(); }
  }
  // 반주를 때 차례로 늘어놓는다 [ms, 악기, 크기, 음, 길이(초), 자리]
  _band() {
    const S = this.song, n = S.pats[0].length, sl = S.slot, q = [], T = TUNE[this.n], sec = sl / 1000; for (const [t] of this.count) q.push([t, 'rim', 0.5]);
    for (let b = 0; b < S.bars; b++) {
      const t0 = LEAD + b * n * sl, last = b === S.bars - 1; if (this.n < 2 || b % 2 === 0) q.push([t0, 'jing', 0.3, 0, 0, -0.3]);
      for (let i = 0; i < n; i++) if (KKW[this.n][i] === 'x') q.push([t0 + i * sl, 'kkw', (i % S.beat ? 0.05 : 0.085) * (b < 2 ? 0.7 : 1), 0, 0, 0.35]);
      const root = ROOT[this.n][b % 4]; for (let i = 0; i < n; i += S.beat) q.push([t0 + i * sl, i ? 'gaya' : 'bass', i ? 0.3 : 0.5, i ? root + [12, 19, 24, 19][(i / S.beat) % 4] : root - 12, sec * S.beat, i ? 0.25 : 0]);
      if (b > 0 || this.n === 0) for (const [i, m, l] of T[b % 4]) { q.push([t0 + i * sl, 'flute', 0.34, m, l * sec * 0.92, -0.1]); if (b >= S.bars / 2) q.push([t0 + i * sl, 'gaya', 0.26, m - 12, l * sec, 0.3]); }
      if (last) { const e = t0 + n * sl; q.push([e, 'jing', 0.42, 0, 0, -0.2], [e, 'buk', 0.5], [e, 'flute', 0.32, 74, 1.1, 0], [e, 'gaya', 0.4, 50, 1.4, 0.2], [e, 'gaya', 0.34, 62, 1.4, 0.2]); }
    }
    return q.sort((a, b) => a[0] - b[0]);
  }
  _play() {
    const c = this.game.sfx.ctx, M = this.game.music, until = c.currentTime + 0.35; while (this.qi < this.q.length) { const [t, i, v, m = 0, dur = 0, pan = 0] = this.q[this.qi], at = this.a0 + t / 1000; if (at > until) break; this.qi++; if (at < c.currentTime - 0.05) continue; const o = { at, m, dur, pan }; if (i === 'jing') o.buf = this.jing; else if (i === 'kkw') o.buf = this.kkw; const n = M.tap(i, v, o); if (n) { (this.src ||= new Set()).add(n); } }
  }
  now() {
    if (!this.p0) return 0; const g = this.game.sfx.ctx, p = performance.now(); if (this.live && g.state === 'running') { const off = (p - this.p0) - (g.currentTime - this.a0 - this.lat) * 1000; if (Math.abs(off) > 12 && Math.abs(off) < 600) this.p0 += clamp(off, -40, 40) * 0.02; }      // 소리 시계와 벌어지면 조금씩 당긴다
    return Math.max(this.t, Math.floor(p - this.p0));
  }
  _in(side) {
    this.press[side] = 1; const D = this.me.model.dr; if (D) D[side] = 1; this.game.music.tap(side ? 'deok' : 'kung', side ? 0.62 : 0.8, { pan: side ? 0.22 : -0.22 }) || this.game.sfx.play(side ? 'thok' : 'thud'); this.heads[side].classList.remove('on'); void this.heads[side].offsetWidth; this.heads[side].classList.add('on');
    if (!this.p0 || this.over) return; const t = this.t = this.now(); if (t < 0) return; this.b.hit(t, side); this.moves.push([t, side]); this._events();
  }
  step(dt) {
    this.press[0] = Math.max(0, this.press[0] - dt * 7); this.press[1] = Math.max(0, this.press[1] - dt * 7); if (this.p0 && !this.over) { this.t = this.now(); this.b.advance(this.t); this._events(); if (this.live) this._play(); while (this.count.length && this.t >= this.count[0][0]) { const w = this.count.shift()[1]; this.say(w, w.endsWith('!') ? 'gold big' : 'big'); } if (this.b.over) this._end(); }
    this._draw(dt);
  }
  _events() {
    const b = this.b; for (const e of b.ev.splice(0)) {
      if (e.e === 'hit') { this.fx.push({ k: e.n.k, g: e.g, t: 0 }); if (e.g === 2) buzz(12, true); this._combo(); if (b.combo === 20 || b.combo === 50 || b.combo === 100) { this.say(['얼쑤!', '지화자!', '좋다!'][[20, 50, 100].indexOf(b.combo)], 'gold big'); this.game.sfx.play('nmCheer'); for (const c of this.crew) this.game.fx.glints(c.x, c.y + 1.2, c.z, { color: '#ffe48a', n: 5, rad: 0.7, life: 1, rise: 1.6 }); } }
      else if (e.e === 'miss') { this.fx.push({ k: 3, t: 0 }); this._combo(); }
    }
    const v = Math.round(b.score() * 100); if (v !== this.sc) { this.sc = v; this.score.lastChild.textContent = v + '점'; this.prog.style.width = v + '%'; this.prog.classList.toggle('ok', v >= this.song.need * 100); }
  }
  _combo() { const n = this.b.combo; this.combo.textContent = n >= 5 ? n : ''; this.combo.classList.remove('on'); void this.combo.offsetWidth; this.combo.classList.add('on'); }
  _draw(dt) {
    const c = this.c2, W = this.W, H = this.H, y = H / 2, R = Math.min(H * 0.3, 34), jx = Math.max(76, W * 0.17), t = this.p0 ? performance.now() - this.p0 : -400, v = (W - jx) / [2300, 1900, 1650, 2100][this.n]; if (!W) return; c.clearRect(0, 0, W, H);
    const bg = c.createLinearGradient(0, 0, W, 0); bg.addColorStop(0, 'rgba(12,16,30,.86)'); bg.addColorStop(0.8, 'rgba(12,16,30,.7)'); bg.addColorStop(1, 'rgba(12,16,30,0)'); c.fillStyle = bg; c.beginPath(); c.roundRect(0, y - R * 1.36, W, R * 2.72, R * 1.36); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.14)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(jx + R * 1.2, y); c.lineTo(W, y); c.stroke();
    // 마디 금
    const bar = this.song.pats[0].length * this.song.slot; for (let b = 0; b <= this.song.bars; b++) { const x = jx + (LEAD + b * bar - t) * v; if (x > jx + R && x < W) { c.strokeStyle = 'rgba(255,255,255,.26)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - R * 1.0, y - R * 1.15); c.lineTo(x - R * 1.0, y + R * 1.15); c.stroke(); } }
    // 치는 자리
    const p = Math.max(...this.press); c.lineWidth = 4; c.strokeStyle = p > 0 ? `rgba(255,226,140,${0.55 + p * 0.45})` : 'rgba(255,255,255,.75)'; c.beginPath(); c.arc(jx, y, R * (1.12 + p * 0.08), 0, PI * 2); c.stroke(); c.fillStyle = `rgba(255,255,255,${0.07 + p * 0.16})`; c.fill();
    const head = (x, k, r, a = 1, half = 0) => {
      c.globalAlpha = a; c.shadowColor = 'rgba(4,8,18,.5)'; c.shadowBlur = 7; c.shadowOffsetY = 2; c.fillStyle = '#fff6df'; c.beginPath(); c.arc(x, y, r, 0, PI * 2); c.fill(); c.shadowColor = 'transparent'; const q = r * 0.84;
      if (k === 2) { c.fillStyle = half & 1 ? '#8b8f9c' : RED; c.beginPath(); c.arc(x, y, q, PI / 2, PI * 1.5); c.fill(); c.fillStyle = half & 2 ? '#8b8f9c' : BLUE; c.beginPath(); c.arc(x, y, q, -PI / 2, PI / 2); c.fill(); } else { c.fillStyle = k ? BLUE : RED; c.beginPath(); c.arc(x, y, q, 0, PI * 2); c.fill(); }
      c.fillStyle = 'rgba(255,255,255,.22)'; c.beginPath(); c.ellipse(x, y - q * 0.42, q * 0.62, q * 0.34, 0, 0, PI * 2); c.fill(); c.fillStyle = '#fff'; c.font = `800 ${Math.round(r * (this.words[k].length > 1 ? 0.62 : 0.92))}px 'Tiger Hill Sans', sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 3.4; c.lineJoin = 'round'; c.strokeStyle = 'rgba(20,16,34,.55)'; c.strokeText(this.words[k], x, y + 1); c.fillText(this.words[k], x, y + 1); c.globalAlpha = 1;
    };
    const ns = this.b.notes; for (let i = ns.length - 1; i >= 0; i--) { const n = ns[i], x = jx + (n.t - t) * v; if (n.s > 0 || x > W + R * 2 || x < -R * 2) continue; const miss = n.s < 0 || n.t - t < -125; head(x, n.k, R * (n.k === 2 ? 1.14 : 0.92), miss ? Math.max(0, 0.4 - (t - n.t) / 900) : clamp((W - x) / 60, 0, 1), n.half); }
    this.fx = this.fx.filter((f) => (f.t += dt) < 0.42); for (const f of this.fx) { const u = f.t / 0.42, e = 1 - (1 - u) ** 3; if (f.k === 3) { c.globalAlpha = 1 - u; c.fillStyle = '#c6cede'; c.font = `700 ${Math.round(R * 0.6)}px 'Tiger Hill Sans', sans-serif`; c.textAlign = 'center'; c.fillText('놓침', jx, y - R * 1.0 - e * 8); c.globalAlpha = 1; continue; } c.globalAlpha = 1 - u; c.lineWidth = 7 * (1 - u) + 1; c.strokeStyle = f.g === 2 ? GOLD : '#fff'; c.beginPath(); c.arc(jx, y, R * (1.1 + e * 0.95), 0, PI * 2); c.stroke(); for (let i = 0; i < 10; i++) { const a = i * 0.628 + f.k, r0 = R * (1.1 + e * 1.1); c.fillStyle = [RED, BLUE, GOLD][(i + f.k) % 3]; c.beginPath(); c.arc(jx + Math.cos(a) * r0, y + Math.sin(a) * r0 * 0.8, 3.4 * (1 - u) + 0.6, 0, PI * 2); c.fill(); } c.globalAlpha = 1; head(jx, f.k, R * (0.95 + e * 0.35), (1 - u) * 0.8); }
  }
  _end() {
    this.over = true; this.sent = true; this.send(); this.wait = 0.9; this.cv.classList.add('gone'); this.heads.forEach((e) => e.classList.add('gone')); this.x.classList.add('gone'); this.say(this.n === 3 ? '강강술래!' : '덩!', 'gold big');
  }
  end(m) { this.res = m; }
  close() { super.close(); window.removeEventListener('keydown', this.keys); window.removeEventListener('resize', this.fit); this.game.music.hush = false; for (const n of this.src || []) try { n.stop(); } catch { /* 이미 끝난 소리 */ } }

  // ---------------------------------------------------------- 몸과 카메라
  _cam() { const s = this.spot, c = toWorld(s, -9.4, this.done ? -0.9 : 0.72), a = this.game.world.camera.aspect; this.game.cam.talk({ x: c[0], y: this.y + 0.16, z: c[1], yaw: s.r - PI / 2 + 0.1 + Math.sin(this.vis * 0.2) * 0.09, pitch: 0.15, dist: a > 1.9 ? 4.9 : 5.3, fov: 40 }); }
  after(dt) {
    this.vis += dt; const m = this.me.model, G = this.me.group, s = this.spot, D = m.dr || (m.dr = [0, 0]), k = this.over ? 0 : 1; D[0] = Math.max(0, D[0] - dt * 6.5); D[1] = Math.max(0, D[1] - dt * 6.5); m.groove = k * (0.4 + Math.min(1, this.b.combo / 40) * 0.8);
    if (!this.cheer) { G.position.set(this.seat[0], this.y, this.seat[1]); G.rotation.set(0, s.r + PI / 2, 0); } else { G.position.set(this.seat[0], this.y, this.seat[1]); G.rotation.set(0, s.r + PI / 2, 0); }
    const hop = this.over ? 0 : Math.abs(Math.sin((this.t / (this.song.beat * this.song.slot)) * PI)) * 0.05 * (1 + Math.min(1.6, this.b.combo / 30)); this.crew.forEach((c, i) => { c.f.m.group.position.set(c.x, c.y + (i % 2 ? hop : 0.05 - Math.min(0.05, hop)), c.z); c.f.m.group.rotation.set(0, c.r, 0); c.f.gx = c.x; c.f.gz = c.z; c.f.gy = c.y; }); this._cam();
    if (this.over && !this.done && (this.wait -= dt) < 0 && this.res) {
      this.done = true; const r = this.res, ok = r.ok; this.x.classList.remove('gone'); m.play(ok ? 'e_cheer' : 'e_shrug', 2.4); m.setExpr?.(ok ? 'laugh' : 'smile'); for (const c of this.crew) c.f.m.play(ok ? 'e_cheer' : 'e_laugh', 3); if (ok) this.game.sfx.play('nmCheer');
      this.sheet(1, this.n, ok ? (r.score >= 95 ? '귀신같은 솜씨!' : '신명 났다!') : '흥이 모자라다', ok ? '도깨비들이 어깨춤을 멈추지 못합니다.' : `${Math.round(this.song.need * 100)}점을 넘으면 됩니다. 북이 하얀 고리에 겹칠 때 치세요.`, [['점수', `${r.score}점`], ['딱 맞힘', r.fine], ['놓침', r.miss], ['가장 길게', r.best]]);
    }
  }
}

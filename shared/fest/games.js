// 절기 잔치의 놀이 셈: 종 치기, 쥐불놀이, 그네, 송편. 씨앗과 손놀림([때 ms, 손])만으로 결과가 정해져서,
// 화면은 바로 보여 주고 서버는 손놀림만 받아 처음부터 다시 셈한다(밤장의 씨름·장단과 같은 방식). 때는 모두 밀리초 정수
import { mulberry32 } from '../noise.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
class Game {
  constructor(seed) { this.rnd = mulberry32(seed >>> 0); this.t = 0; this.over = false; this.ev = []; this.last = 0; }
  // 0..100
  pts() { return 0; }
}

// ---------------------------------------------------------------- 종 치기: 누르면 당목이 뒤로 물러나고, 떼면 종을 친다. 울림이 가운데로 모이는 순간에 맞춰야 맑다
export const BELL = { n: 12, fine: 70, good: 160, near: 290, pull: 620 };
export class Bell extends Game {
  constructor(seed) {
    super(seed); let t = 2600; this.beats = [];
    for (let i = 0; i < BELL.n; i++) { const w = Math.round(2500 - i * 62 + this.rnd() * 260); t += w; this.beats.push({ t, w, s: -1, off: 0, pull: 0 }); }
    this.i = 0; this.down = -1; this.end = t + 1500; this.sum = 0; this.clear = 0; this.run = 0;
  }
  advance(t) {
    while (this.i < BELL.n && this.beats[this.i].t + BELL.near < t) { const b = this.beats[this.i++]; if (b.s < 0) { b.s = 0; this.run = 0; this.ev.push({ e: 'miss', b, t }); } }
    if (t >= this.end) this.over = true; this.t = Math.max(this.t, t);
  }
  // k: 0 누름 1 뗌
  input(t, k) {
    this.advance(t); if (this.over) return;
    if (k === 0) { this.down = t; this.ev.push({ e: 'pull', t }); return; }
    if (this.down < 0) return; const pull = clamp((t - this.down) / BELL.pull, 0, 1); this.down = -1; const b = this.beats[this.i], off = b ? t - b.t : 9999, a = Math.abs(off);
    if (!b || a > BELL.near) { this.ev.push({ e: 'dull', t, pull }); return; }
    const g = a <= BELL.fine ? 1 : a <= BELL.good ? 0.72 : 0.4; b.s = g * (pull < 0.6 ? 0.5 : 1); b.off = off; b.pull = pull; this.sum += b.s; this.i++; if (b.s === 1) { this.clear++; this.run++; } else this.run = 0;
    this.ev.push({ e: 'ring', b, g: b.s, weak: pull < 0.6, off, t });
  }
  pts() { return Math.round(this.sum / BELL.n * 100); }
}

// ---------------------------------------------------------------- 쥐불놀이: 불깡통이 발치를 지날 때마다 톡 눌러 돌림을 키우고, 활활 타면 놓아 달집에 던진다. 세 번
export const JWI = { n: 3, dt: 10, w0: 0.72, hot: 1.75, max: 2.05, fine: 62, good: 130, at: 0.14, hitF: 26, hitG: 62, hitN: 110, limit: 66000 };
export class Jwibul extends Game {
  constructor(seed) { super(seed); this.k = 0; this.res = []; this.best = 0; this._new(1500); }
  _new(from) { this.u = 0.35 + this.rnd() * 0.3; this.w = JWI.w0; this.lap = -1; this.hot = false; this.air = 0; this.from = from; }
  advance(t) {
    t = Math.min(t, JWI.limit + 10);
    while (this.t + JWI.dt <= t && !this.over) {
      this.t += JWI.dt; if (this.t < this.from) continue;
      if (this.air) { if (this.t >= this.air) { this.air = 0; if (this.res.length >= JWI.n) { this.over = true; return; } this._new(this.t + 700); this.ev.push({ e: 'new', t: this.t }); } continue; }
      this.u += this.w * JWI.dt / 1000; this.w = Math.max(0.6, this.w - 0.035 * JWI.dt / 1000);
      const hot = this.w >= JWI.hot || (this.hot && this.w > JWI.hot - 0.3); if (hot !== this.hot) { this.hot = hot; this.ev.push({ e: hot ? 'hot' : 'cool', t: this.t }); }
      if (this.t >= JWI.limit) { this.over = true; this.ev.push({ e: 'time', t: this.t }); }
    }
  }
  // 발치(0)까지의 어긋남(ms). 앞서면 음수
  off(at = 0) { const f = this.u - at, d = f - Math.round(f); return d / this.w * 1000; }
  // k: 0 돌리기 1 던지기
  input(t, k) {
    this.advance(t); if (this.over || this.air || this.t < this.from) return;
    if (k === 0) {
      const lap = Math.round(this.u), o = Math.abs(this.off()); if (lap === this.lap) { this.w = Math.max(0.6, this.w - 0.1); this.ev.push({ e: 'slip', t }); return; }
      this.lap = lap; if (o <= JWI.fine) { this.w = Math.min(JWI.max, this.w + 0.2); this.ev.push({ e: 'push', g: 2, t }); } else if (o <= JWI.good) { this.w = Math.min(JWI.max, this.w + 0.12); this.ev.push({ e: 'push', g: 1, t }); } else { this.w = Math.max(0.6, this.w - 0.14); this.ev.push({ e: 'slip', t }); }
      return;
    }
    if (!this.hot) { this.ev.push({ e: 'cold', t }); return; }
    const o = this.off(JWI.at), a = Math.abs(o), s = a <= JWI.hitF ? 100 : a <= JWI.hitG ? 78 : a <= JWI.hitN ? 45 : 8; this.res.push(s); this.air = this.t + 1500; this.ev.push({ e: 'throw', s, o, u: this.u, t });
  }
  pts() { return Math.round(this.res.reduce((a, b) => a + b, 0) / JWI.n); }
}

// ---------------------------------------------------------------- 그네: 내려올 때 눌러 몸을 낮추고, 맨 아래에서 떼며 발을 구른다. 앞뒤로 스물여덟 번
export const GEUNE = { n: 28, a0: 13, max: 88, fine: 75, good: 155, near: 270, bells: [38, 56, 72] };
export class Geune extends Game {
  constructor(seed) { super(seed); this.i = 0; this.a = GEUNE.a0; this.top = this.a; this.down = -1; this.from = 1800; this.H = this._half(); this.used = false; this.rung = 0; this.side = 1; }
  _half() { return Math.round(1040 + this.a * 3.6); }
  // 이 반 바퀴의 맨 아래
  get low() { return this.from + Math.round(this.H / 2); }
  // 지금의 기울기(도). 앞이 +
  angle(t) { const u = clamp((t - this.from) / this.H, 0, 1); return -this.side * this.a * Math.cos(Math.PI * u); }
  advance(t) {
    while (!this.over && t >= this.from + this.H) {
      const at = this.from + this.H; if (!this.used) this.a = Math.max(8, this.a - 1.6); this.top = Math.max(this.top, this.a);
      if (this.side > 0) while (this.rung < 3 && this.a >= GEUNE.bells[this.rung]) { this.rung++; this.ev.push({ e: 'bell', n: this.rung, t: at }); }
      this.ev.push({ e: 'peak', a: this.a, side: this.side, t: at }); this.side = -this.side; this.i++; this.from = at; this.H = this._half(); this.used = false; this.down = -1;
      if (this.i >= GEUNE.n) { this.over = true; this.ev.push({ e: 'end', t: at }); }
    }
    this.t = Math.max(this.t, t);
  }
  input(t, k) {
    this.advance(t); if (this.over || t < this.from) return;
    if (k === 0) { if (this.used) return; this.down = t; this.ev.push({ e: 'sit', t }); return; }
    if (this.down < 0 || this.used) return; const off = t - this.low, a = Math.abs(off), held = t - this.down; this.down = -1; this.used = true;
    const g = a <= GEUNE.fine ? 2 : a <= GEUNE.good ? 1 : a <= GEUNE.near ? 0 : -1, up = (g === 2 ? 3.4 : g === 1 ? 2.1 : g === 0 ? 0.4 : -2.4) * (held < 160 && g >= 0 ? 0.4 : 1);
    this.a = clamp(this.a + up - this.a * 0.012, 8, GEUNE.max); this.ev.push({ e: 'kick', g, off, t });
  }
  pts() { return Math.round(clamp((this.top - GEUNE.a0) / (82 - GEUNE.a0), 0, 1) * 100); }
}

// ---------------------------------------------------------------- 송편: 반죽을 굴리고(눌렀다 떼기), 소를 넣고(때맞춰 톡), 반달로 오므린다(가장자리를 따라 문지르기). 다섯 개
export const SONG = { n: 5, roll: 1250, dots: 7, limit: 90000, fills: ['깨', '콩', '밤', '팥'] };
export class Songpyeon extends Game {
  constructor(seed) {
    super(seed); this.list = Array.from({ length: SONG.n }, (_, i) => ({ size: 0.58 + this.rnd() * 0.28, fill: Math.floor(this.rnd() * SONG.fills.length), p: Math.round(1500 - i * 130 + this.rnd() * 160), a: 0, b: 0, c: 0, s: -1 }));
    this.i = 0; this.st = 'roll'; this.down = -1; this.from = 1200; this.at = 0; this.dot = 0; this.slip = 0;
  }
  get cur() { return this.list[this.i]; }
  // 소가 담긴 정도: 0 → 1 → 0 으로 오르내린다. 과녁은 한가운데
  fill(t) { const u = ((t - this.at) / this.cur.p) % 1; return u < 0 ? 0 : u; }
  advance(t) { this.t = Math.max(this.t, t); if (t >= SONG.limit && !this.over) { this.over = true; this.ev.push({ e: 'time', t }); } }
  // k: 0 누름 1 뗌 2 톡 10~16 가장자리의 점 20 벗어남
  input(t, k) {
    this.advance(t); const c = this.cur; if (this.over || t < this.from) return;
    if (this.st === 'roll') {
      if (k === 0) { this.down = t; return; } if (k !== 1 || this.down < 0) return; const r = (t - this.down) / SONG.roll; this.down = -1; if (r < 0.12) return; const d = Math.abs(r - c.size);
      c.r = Math.min(1.15, r); c.a = d <= 0.05 ? 1 : d <= 0.12 ? 0.75 : d <= 0.24 ? 0.4 : 0.1; this.st = 'fill'; this.at = t + 500; this.ev.push({ e: 'roll', s: c.a, big: r > c.size, t });
    } else if (this.st === 'fill') {
      if (k !== 2 || t < this.at) return; const d = Math.abs(this.fill(t) - 0.5); c.b = d <= 0.055 ? 1 : d <= 0.13 ? 0.75 : d <= 0.25 ? 0.4 : 0.1; this.st = 'seal'; this.at = t + 450; this.dot = 0; this.slip = 0; this.ev.push({ e: 'fill', s: c.b, t });
    } else if (this.st === 'seal') {
      if (k === 20) { if (this.dot > 0) { this.slip++; this.ev.push({ e: 'slip', t }); } return; } if (k !== 10 + this.dot || t < this.at) return; if (!this.dot) this.t0 = t; this.dot++; this.ev.push({ e: 'dot', n: this.dot, t }); if (this.dot < SONG.dots) return;
      const d = t - this.t0, v = d >= 420 && d <= 1900 ? 1 : d < 420 ? 0.55 : d <= 3200 ? 0.8 : 0.55; c.c = Math.max(0.1, v - this.slip * 0.2); c.s = Math.round((c.a * 0.35 + c.b * 0.3 + c.c * 0.35) * 100);
      this.ev.push({ e: 'done', i: this.i, s: c.s, t }); if (++this.i >= SONG.n) { this.i = SONG.n - 1; this.over = true; return; } this.st = 'roll'; this.from = t + 900; this.down = -1;
    }
  }
  pts() { return Math.round(this.list.reduce((a, c) => a + Math.max(0, c.s), 0) / SONG.n); }
}
export const SIMS = { bell: Bell, jwi: Jwibul, geune: Geune, song: Songpyeon };
// 서버의 확인. { pts, t: 걸린 ms } 또는 null
export function replaySim(g, seed, moves) {
  const S = new SIMS[g](seed); let last = 0;
  for (const [t, k] of moves) { if (t < last) return null; last = t; if (S.over) break; S.input(t, k); }
  if (!S.over) S.advance(200000);
  return { pts: S.pts(), t: last, sim: S };
}

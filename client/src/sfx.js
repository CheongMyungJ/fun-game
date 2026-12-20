// 효과음: 외부 파일 없이 WebAudio 로 합성한다.
import { state } from './state.js';

export class Sfx {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noise = null;
    this.last = new Map();
    const unlock = () => this._init();
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }

  _init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.42;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, len, len);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    } catch { this.ctx = null; }
  }

  _tone(type, f0, f1, dur, gain, delay = 0) {
    const c = this.ctx, t = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  _noise(type, f0, f1, dur, gain, q = 1, delay = 0) {
    const c = this.ctx, t = c.currentTime + delay;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise;
    f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master);
    s.start(t, Math.random() * 0.5, dur + 0.05);
  }

  play(name) {
    if (!state.settings.sfx || !this.ctx || this.ctx.state !== 'running') return;
    const now = performance.now();
    if (now - (this.last.get(name) || 0) < 45) return;
    this.last.set(name, now);
    switch (name) {
      case 'swing': this._noise('bandpass', 900, 2600, 0.14, 0.32, 1.2); break;
      case 'bow': this._noise('bandpass', 2200, 700, 0.1, 0.28, 2); this._tone('triangle', 520, 180, 0.09, 0.14); break;
      case 'cast': this._tone('sine', 420, 880, 0.16, 0.16); this._noise('highpass', 3000, 6000, 0.14, 0.08); break;
      case 'hit': this._noise('lowpass', 1400, 300, 0.09, 0.5); this._tone('square', 160, 70, 0.07, 0.12); break;
      case 'crit': this._noise('lowpass', 2600, 300, 0.14, 0.6); this._tone('square', 240, 60, 0.12, 0.2); this._tone('triangle', 1400, 700, 0.1, 0.1); break;
      case 'hurt': this._tone('sawtooth', 190, 80, 0.16, 0.2); this._noise('lowpass', 900, 200, 0.12, 0.35); break;
      case 'thud': this._tone('sine', 120, 45, 0.18, 0.5); this._noise('lowpass', 500, 120, 0.14, 0.4); break;
      case 'boom': this._tone('sine', 110, 32, 0.4, 0.7); this._noise('lowpass', 900, 90, 0.38, 0.6); break;
      case 'thunder': this._noise('lowpass', 5000, 150, 0.45, 0.7); this._tone('sawtooth', 90, 35, 0.3, 0.3); break;
      case 'frost': this._noise('highpass', 5000, 1800, 0.3, 0.22); this._tone('sine', 1500, 2400, 0.25, 0.08); break;
      case 'roar': this._tone('sawtooth', 150, 70, 0.4, 0.3); this._noise('bandpass', 500, 250, 0.4, 0.3, 0.8); break;
      case 'dodge': this._noise('bandpass', 600, 1800, 0.16, 0.2, 0.8); break;
      case 'coin': this._tone('triangle', 1250, 1250, 0.07, 0.14); this._tone('triangle', 1700, 1700, 0.12, 0.14, 0.06); break;
      case 'pickup': this._tone('sine', 700, 1050, 0.1, 0.16); break;
      case 'levelup': [523, 659, 784, 1047].forEach((f, i) => this._tone('triangle', f, f, 0.26, 0.2, i * 0.1)); break;
      case 'quest': [659, 880, 1175].forEach((f, i) => this._tone('sine', f, f, 0.22, 0.18, i * 0.09)); break;
      case 'ui': this._tone('sine', 880, 660, 0.05, 0.1); break;
      case 'fail': this._tone('square', 220, 140, 0.2, 0.12); break;
      case 'ok': this._tone('triangle', 660, 990, 0.16, 0.18); break;
      case 'bite': this._tone('sine', 1300, 1300, 0.07, 0.25); this._tone('sine', 1300, 1300, 0.07, 0.25, 0.12); break;
      case 'splash': this._noise('bandpass', 1200, 500, 0.25, 0.3, 0.7); break;
      case 'chop': this._noise('lowpass', 1800, 400, 0.07, 0.4); this._tone('square', 300, 150, 0.05, 0.08); break;
      case 'die': this._tone('sawtooth', 300, 50, 0.6, 0.25); break;
      default: break;
    }
  }
}

// 데굴데굴 — 효과음. 음원 파일 없이 Web Audio 로 그때그때 만들어 낸다.

const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51]; // 도레미솔라 5음계

export class Sound {
  constructor(enabled = true) {
    this.enabled = enabled;
    this.ctx = null;
    this.master = null;
  }

  // 브라우저는 사용자가 한 번 누른 뒤에야 소리를 허락한다
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    } catch { this.ctx = null; }
  }

  _tone({ freq, to, dur = 0.15, type = 'sine', gain = 0.3, delay = 0, attack = 0.005 }) {
    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  _noise({ dur = 0.1, gain = 0.2, freq = 1000, q = 0.8, type = 'lowpass', delay = 0 }) {
    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.master);
    src.start(t);
  }

  play(name, n = 0) {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    switch (name) {
      case 'bump': { // n = 굴러온 칸 수
        const v = Math.min(0.34, 0.1 + n * 0.035);
        this._noise({ dur: 0.06, gain: v, freq: 700 });
        this._tone({ freq: 150, to: 70, dur: 0.09, gain: v * 0.9 });
        break;
      }
      case 'clack': // 구슬끼리 부딪힘
        this._tone({ freq: 1900, to: 1300, dur: 0.045, gain: 0.12, type: 'triangle' });
        this._noise({ dur: 0.03, gain: 0.08, freq: 3000, type: 'highpass' });
        break;
      case 'hole': { // n = 이번 판에서 몇 번째로 들어갔는지
        const f = SCALE[Math.min(n, SCALE.length - 1)];
        this._tone({ freq: f, dur: 0.5, gain: 0.3 });
        this._tone({ freq: f * 2, dur: 0.3, gain: 0.1, delay: 0.01 });
        this._tone({ freq: f * 1.5, dur: 0.35, gain: 0.08, delay: 0.06 });
        break;
      }
      case 'pit':
        this._tone({ freq: 420, to: 60, dur: 0.5, gain: 0.3, type: 'triangle' });
        this._noise({ dur: 0.25, gain: 0.12, freq: 300, delay: 0.3 });
        break;
      case 'fill':
        this._tone({ freq: 110, to: 55, dur: 0.2, gain: 0.4 });
        this._noise({ dur: 0.12, gain: 0.25, freq: 500 });
        break;
      case 'sticky':
        this._tone({ freq: 330, to: 120, dur: 0.12, gain: 0.22, type: 'sawtooth' });
        this._noise({ dur: 0.1, gain: 0.12, freq: 450 });
        break;
      case 'crumble':
        this._noise({ dur: 0.3, gain: 0.3, freq: 1400, type: 'bandpass', q: 0.6 });
        this._noise({ dur: 0.12, gain: 0.2, freq: 300, delay: 0.05 });
        this._tone({ freq: 90, to: 50, dur: 0.18, gain: 0.25 });
        break;
      case 'tele':
        this._tone({ freq: 320, to: 1300, dur: 0.16, gain: 0.16, type: 'triangle' });
        this._tone({ freq: 640, to: 1900, dur: 0.14, gain: 0.07, delay: 0.03 });
        break;
      case 'win':
        [0, 2, 3, 5].forEach((s, k) => this._tone({ freq: SCALE[s], dur: 0.32, gain: 0.24, delay: 0.25 + k * 0.09, type: 'triangle' }));
        this._tone({ freq: SCALE[5] * 2, dur: 0.6, gain: 0.08, delay: 0.55 });
        break;
      case 'star':
        this._tone({ freq: SCALE[2 + n * 2] * 2, dur: 0.28, gain: 0.16 });
        this._tone({ freq: SCALE[2 + n * 2] * 3, dur: 0.16, gain: 0.05, delay: 0.02 });
        break;
      case 'undo':
        this._tone({ freq: 520, to: 340, dur: 0.08, gain: 0.14, type: 'triangle' });
        break;
      case 'reset':
        this._tone({ freq: 440, to: 220, dur: 0.16, gain: 0.14, type: 'triangle' });
        break;
      case 'hint':
        this._tone({ freq: 880, dur: 0.12, gain: 0.14 });
        this._tone({ freq: 1174.66, dur: 0.2, gain: 0.14, delay: 0.09 });
        break;
      case 'nope':
        this._tone({ freq: 160, to: 120, dur: 0.08, gain: 0.12, type: 'square' });
        break;
      case 'tap':
        this._tone({ freq: 900, to: 700, dur: 0.035, gain: 0.08, type: 'triangle' });
        break;
    }
  }
}

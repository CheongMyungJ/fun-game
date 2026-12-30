// 효과음: 외부 파일 없이 WebAudio 로 합성한다. 타격음은 hitsound.js 에서 미리 구워 두고 겹쳐 튼다.
import { state } from './state.js';
import { bake, SOUNDS, VARIANTS } from './hitsound.js';
import { clamp } from '@shared/noise.js';

export class Sfx {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noise = null;
    this.last = new Map();
    const unlock = () => this._init();
    // 아이폰은 손을 뗄 때(pointerup/touchend)라야 소리를 켤 수 있다
    for (const ev of ['pointerdown', 'pointerup', 'touchend', 'keydown']) window.addEventListener(ev, unlock, { passive: true, capture: true });
  }

  _init() {
    if (this.ctx) { if (this.ctx.state !== 'running' && !this.hidden) this.ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
      // 모든 소리가 마지막에 지나는 길: 한꺼번에 겹쳐도 찢어지지 않게 0.7 위만 둥글게 누른다(입력을 반으로 줄여 ±2 까지 받는다)
      const out = this.ctx.createGain(), soft = this.ctx.createWaveShaper();
      out.gain.value = 0.5;
      soft.curve = Float32Array.from({ length: 1025 }, (_, i) => { const v = (i / 512 - 1) * 2, a = Math.abs(v); return a <= 0.7 ? v : Math.sign(v) * (0.7 + 0.28 * Math.tanh((a - 0.7) / 0.28)); });
      out.connect(soft); soft.connect(this.ctx.destination);
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.42;
      // 여러 소리가 겹쳐도 찢어지지 않게 눌러 준다
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 5; comp.attack.value = 0.003; comp.release.value = 0.12;
      this.master.connect(comp);
      comp.connect(out);
      // 타격음은 따로 낸다: 앞머리의 '딱' 하는 순간이 눌려 뭉개지지 않게 한계만 막는다
      this.hits = this.ctx.createGain();
      this.hits.gain.value = 0.34;
      const lim = this.ctx.createDynamicsCompressor();
      lim.threshold.value = -5; lim.knee.value = 3; lim.ratio.value = 14; lim.attack.value = 0.002; lim.release.value = 0.07;
      this.hits.connect(lim); lim.connect(out);
      // 배경 음악이 지나는 길: 센 타격 때 잠깐 눌러 타격음이 도드라지게 한다
      this.bus = this.ctx.createGain();
      this.bus.connect(out);
      this._bakeAll();
      const len = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, len, len);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    } catch { this.ctx = null; }
  }

  // 타격음을 한 벌씩, 화면이 끊기지 않게 틈틈이 굽는다. 자주 쓰는 것부터
  _bakeAll() {
    this.baked = {};
    const jobs = [];
    for (let v = 0; v < VARIANTS; v++) for (const k of Object.keys(SOUNDS)) jobs.push([k, v]);
    const next = () => {
      const j = jobs.shift();
      if (!j || !this.ctx) return;
      try {
        const [k, v] = j, a = bake(SOUNDS[k], this.ctx.sampleRate, Math.random, 1 + (v - 1) * 0.05), b = this.ctx.createBuffer(1, a.length, this.ctx.sampleRate);
        b.copyToChannel(a, 0);
        (this.baked[k] ||= []).push(b);
      } catch { return; }
      setTimeout(next, 24);
    };
    setTimeout(next, 60);
  }

  // 구워 둔 소리. gain: 크기, rate: 높낮이, pan: 왼쪽 -1 … 1 오른쪽, delay: 초
  hit(name, { gain = 1, rate = 1, pan = 0, delay = 0, gap = 32 } = {}) {
    if (!state.settings.sfx || !this.ctx || this.ctx.state !== 'running') return false;
    const set = this.baked?.[name];
    if (!set) return false;
    const now = performance.now();
    if (now - (this.last.get(name) || 0) < gap) return true;
    this.last.set(name, now);
    const c = this.ctx, src = c.createBufferSource(), g = c.createGain();
    // 같은 벌이 거듭 나오지 않게 돌아가며 쓴다
    const i = this.last.get('#' + name) || 0;
    this.last.set('#' + name, (i + 1) % set.length);
    src.buffer = set[i % set.length];
    src.playbackRate.value = rate * (0.95 + Math.random() * 0.1);
    g.gain.value = gain;
    src.connect(g);
    if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(pan, -0.8, 0.8); g.connect(p); p.connect(this.hits); } else g.connect(this.hits);
    src.start(c.currentTime + delay);
    return true;
  }
  // 보이지 않는 곳에서 다가오는 공격: 그쪽 귀에 '두둥' 하는 낮은 울림과 스치는 바람
  flank(pan, strong) {
    if (!state.settings.sfx || !this.ctx || this.ctx.state !== 'running') return;
    const c = this.ctx, bus = c.createGain(); bus.gain.value = strong ? 0.5 : 0.32;
    if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(pan * 0.95, -0.95, 0.95); bus.connect(p); p.connect(this.master); } else bus.connect(this.master);
    [0, 0.11].forEach((d, i) => { const t = c.currentTime + d, o = c.createOscillator(), g = c.createGain(), f = i ? 196 : 165; o.type = 'triangle'; o.frequency.setValueAtTime(f * 1.6, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.05); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.7, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2); o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.22); });
    const t = c.currentTime, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; fl.type = 'bandpass'; fl.Q.value = 1.6; fl.frequency.setValueAtTime(700, t); fl.frequency.exponentialRampToValueAtTime(2600, t + 0.26);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.34, t + 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34); s.connect(fl); fl.connect(g); g.connect(bus); s.start(t, Math.random() * 0.5, 0.4);
  }
  // 배경 음악을 잠깐 눌렀다 놓는다
  duck(k = 0.4, sec = 0.12) {
    if (!this.bus) return;
    const t = this.ctx.currentTime, g = this.bus.gain;
    g.cancelScheduledValues(t); g.setTargetAtTime(k, t, 0.012); g.setTargetAtTime(1, t + sec, 0.16);
  }

  // 말발굽: beats 번 '따가닥'. gap: 박자 사이(초)
  hoof(gain, beats, gap, pan = 0) {
    if (!state.settings.sfx || !this.ctx || this.ctx.state !== 'running' || gain < 0.03) return;
    const c = this.ctx, bus = c.createGain();
    bus.gain.value = gain;
    if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; bus.connect(p); p.connect(this.master); } else bus.connect(this.master);
    for (let i = 0; i < beats; i++) {
      const t = c.currentTime + i * gap, k = i === beats - 1 ? 1 : 0.72, f = (i % 2 ? 118 : 96) * (0.93 + Math.random() * 0.14);
      const o = c.createOscillator(), g = c.createGain();
      o.frequency.setValueAtTime(f * 1.9, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.045);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.62 * k, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
      o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.12);
      const s = c.createBufferSource(), fl = c.createBiquadFilter(), h = c.createGain();
      s.buffer = this.noise; fl.type = 'bandpass'; fl.Q.value = 1.4; fl.frequency.value = (i % 2 ? 1250 : 940) * (0.9 + Math.random() * 0.2);
      h.gain.setValueAtTime(0.0001, t); h.gain.exponentialRampToValueAtTime(0.4 * k, t + 0.003); h.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
      s.connect(fl); fl.connect(h); h.connect(bus); s.start(t, Math.random() * 0.9, 0.06);
    }
  }

  // 빗소리와 바람(0..1). 이어지는 소리라 크기만 서서히 바꾼다
  air(rain, wind) {
    if (!this.ctx || this.ctx.state !== 'running' || !this.bus) return;
    if (!state.settings.sfx) rain = wind = 0;
    const c = this.ctx, t = c.currentTime;
    if (!this.airs) {
      if (rain + wind < 0.02) return;
      const sr = 22050, len = sr * 5, lap = 4000, x = new Float32Array(len + lap), b = c.createBuffer(1, len, sr);
      // 고르게 깔리는 '쏴아' 위에 가까이 떨어지는 방울들
      let a = 0, d = 0;
      for (let i = 0; i < x.length; i++) { const w = Math.random() * 2 - 1; a += (w - a) * 0.55; d += (a - d) * 0.06; x[i] = (a - d) * 0.3 * (1 + 0.16 * Math.sin((i / len) * 12.566)); }
      for (let k = 0; k < 520; k++) { const o = Math.floor(Math.random() * (len - 700)), f = (900 + Math.random() * 2600) / sr * 6.283, g = 0.06 + Math.random() ** 3 * 0.34; for (let i = 0; i < 420; i++) x[o + i] += Math.sin(i * f * (1 + i * 0.0004)) * g * Math.exp(-i / 62); }
      for (let i = 0; i < lap; i++) { const k = i / lap; x[i] = x[i] * Math.sqrt(k) + x[len + i] * Math.sqrt(1 - k); }        // 고리의 이음매를 겹친다
      b.copyToChannel(x.subarray(0, len), 0);
      const loop = (buf, type, f, q) => { const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = buf; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(this.bus); s.start(); return { fl, g }; };
      this.airs = { rain: loop(b, 'highpass', 260, 0.3), wind: loop(this.noise, 'bandpass', 380, 0.7) };
    }
    this.airs.rain.g.gain.setTargetAtTime(rain * 0.23, t, 1.4);
    // 바람은 불었다 잦아들었다 한다
    this.airs.wind.g.gain.setTargetAtTime(wind * (0.05 + Math.random() * 0.07), t, 1.1);
    this.airs.wind.fl.frequency.setTargetAtTime(280 + Math.random() * 260, t, 1.3);
  }
  // 먼 천둥: 몇 번 겹쳐 우르릉거린다
  thunder(delay = 1) {
    if (!state.settings.sfx || !this.ctx || this.ctx.state !== 'running') return;
    const c = this.ctx, t = c.currentTime + delay, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; s.loop = true; f.type = 'lowpass'; f.Q.value = 0.6;
    f.frequency.setValueAtTime(420, t); f.frequency.exponentialRampToValueAtTime(70, t + 3);
    g.gain.setValueAtTime(0.0001, t);
    for (const [at, v] of [[0.08, 0.5], [0.4, 0.2], [0.65, 0.42], [1.2, 0.16], [1.5, 0.28], [3.2, 0.0001]]) g.gain.exponentialRampToValueAtTime(v, t + at);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random()); s.stop(t + 3.3);
  }

  // 화면이 꺼지거나 다른 앱으로 가면 소리를 멈춘다
  setHidden(hidden) {
    this.hidden = hidden;
    if (!this.ctx) return;
    (hidden ? this.ctx.suspend() : this.ctx.resume()).catch(() => {});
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

  // 종: 종의 배음은 정수로 떨어지지 않는다. 낮은 소리가 오래 남는다
  bell(hz, gain = 1) {
    if (!state.settings.sfx || !this.ctx || this.ctx.state !== 'running') return;
    for (const [r, g, d] of [[0.5, 0.1, 2.6], [1, 0.2, 2.1], [1.19, 0.05, 1.3], [2, 0.09, 1.1], [2.76, 0.055, 0.7], [5.4, 0.03, 0.3]]) this._tone('sine', hz * r, hz * r, d, g * gain, 0); this._noise('highpass', 5000, 3600, 0.03, 0.08 * gain, 0.8);
  }

  // 달이 부르는 놀이 노래. 글자 열 개를 sec 초에 나누어, 마지막이 가까울수록 바짝 다가선다
  sing(sec) {
    if (!state.settings.sfx || !this.ctx || this.ctx.state !== 'running') return; const F = [440, 440, 392, 0, 440, 440, 0, 330, 392, 440, 392, 330];
    F.forEach((f, i) => { if (!f) return; const at = (i / F.length) * sec * 0.95; this._tone('triangle', f, f, 0.26, 0.17, at); this._tone('sine', f * 2, f * 2, 0.18, 0.05, at); this._tone('sine', f / 2, f / 2, 0.3, 0.09, at); });
  }

  // 음높이를 조금씩 흔들어 같은 소리가 기계처럼 반복되지 않게 한다
  // rate 음높이, gain 크기
  play(name, { rate = 1, gain: loud = 1 } = {}) {
    if (!state.settings.sfx || !this.ctx || this.ctx.state !== 'running') return;
    const now = performance.now();
    if (now - (this.last.get(name) || 0) < 45) return;
    this.last.set(name, now);
    const v = (rate === 1 ? 0.94 + Math.random() * 0.12 : 1) * rate;
    const T = (type, f0, f1, dur, gain, delay) => this._tone(type, f0 * v, f1 * v, dur, gain * loud, delay);
    const N = (type, f0, f1, dur, gain, q, delay) => this._noise(type, f0 * v, f1 * v, dur, gain * loud, q, delay);
    switch (name) {
      // ---- 휘두름
      case 'swing': N('bandpass', 700, 3200, 0.15, 0.34, 1.1); N('highpass', 2500, 6000, 0.1, 0.07, 0.7, 0.03); break;
      case 'swingBig': N('bandpass', 380, 2400, 0.24, 0.42, 0.9); N('bandpass', 900, 4200, 0.16, 0.16, 1.4, 0.06); T('sine', 150, 70, 0.16, 0.12, 0.05); break;
      case 'stab': N('bandpass', 2200, 5600, 0.08, 0.3, 1.6); N('highpass', 5000, 8000, 0.05, 0.08, 0.7, 0.02); break;
      case 'thrust': N('bandpass', 1200, 4600, 0.09, 0.34, 1.3); N('highpass', 3600, 7600, 0.07, 0.1, 0.7, 0.02); T('sine', 240, 110, 0.07, 0.07); break;
      // ---- 무당: 방울, 북과 장구, 신들의 기척
      case 'mbell': for (let i = 0; i < 6; i++) { const f = 2350 + ((i * 617) % 1300), d = i * 0.026; T('triangle', f, f * 0.996, 0.2 - i * 0.016, 0.052, d); T('sine', f * 1.52, f * 1.51, 0.12, 0.022, d); N('highpass', 6200, 8200, 0.02, 0.05, 0.8, d); } break;
      case 'mbellRun': for (let i = 0; i < 14; i++) { const f = 2100 + ((i * 733) % 1700), d = i * 0.034; T('triangle', f, f * 0.996, 0.18, 0.044, d); T('sine', f * 1.52, f * 1.51, 0.1, 0.018, d); if (i % 2) N('highpass', 6000, 8400, 0.022, 0.05, 0.8, d); } break;
      case 'bigGod': [147, 220, 294, 440].forEach((f, i) => { T('sawtooth', f, f * 1.004, 0.9, 0.05, i * 0.03); T('sine', f, f, 1.2, 0.09, i * 0.03); }); T('sine', 96, 40, 0.6, 0.5); N('bandpass', 600, 2600, 0.5, 0.16, 0.8); break;
      case 'fullGod': [1175, 1568, 1760, 2349].forEach((f, i) => { T('sine', f, f, 0.7, 0.08, i * 0.06); T('triangle', f * 2.01, f * 2, 0.3, 0.02, i * 0.06); }); break;
      case 'godBlade': N('bandpass', 420, 3000, 0.26, 0.42, 0.9); N('highpass', 3200, 7000, 0.2, 0.12, 0.8, 0.05); T('triangle', 2480, 2300, 0.34, 0.05, 0.05); T('triangle', 3710, 3500, 0.24, 0.03, 0.05); T('sine', 130, 56, 0.24, 0.3, 0.04); break;
      case 'buk': T('sine', 118, 58, 0.42, 0.62); T('triangle', 190, 90, 0.12, 0.2); N('lowpass', 900, 160, 0.12, 0.34, 0.8); break;
      case 'bukTap': T('sine', 236, 168, 0.11, 0.26); N('bandpass', 1500, 900, 0.05, 0.26, 1.6); break;
      case 'janggu': [0, 0.13, 0.2, 0.33].forEach((d, i) => { if (i % 2) { T('sine', 330, 250, 0.09, 0.2, d); N('bandpass', 2300, 1500, 0.04, 0.24, 1.6, d); } else { T('sine', 124, 66, 0.3, 0.5, d); N('lowpass', 700, 180, 0.09, 0.22, 0.8, d); } }); break;
      case 'kids': for (let i = 0; i < 5; i++) { const f = 760 + ((i * 397) % 380), d = i * 0.085; T('triangle', f, f * 1.34, 0.07, 0.06, d); T('sine', f * 2.02, f * 2.6, 0.06, 0.02, d); N('bandpass', 2600, 3400, 0.05, 0.03, 2, d); } break;
      case 'dragon': T('sawtooth', 104, 62, 1.1, 0.16); T('sawtooth', 157, 92, 1.0, 0.09, 0.03); T('sine', 420, 230, 0.9, 0.06, 0.05); N('bandpass', 380, 900, 1.0, 0.3, 0.7); N('highpass', 1800, 3600, 0.8, 0.07, 0.6, 0.1); break;
      case 'wave': N('lowpass', 500, 1900, 0.3, 0.32, 0.7); N('highpass', 2200, 4600, 0.26, 0.08, 0.6, 0.05); break;
      case 'waveBig': N('lowpass', 1700, 260, 0.7, 0.6, 0.7); N('highpass', 1500, 4800, 0.6, 0.14, 0.6, 0.04); T('sine', 92, 38, 0.4, 0.42); break;
      case 'straw': N('highpass', 2600, 4600, 0.09, 0.2, 0.7); N('bandpass', 1300, 2400, 0.08, 0.2, 1.4, 0.05); N('highpass', 3200, 5200, 0.07, 0.13, 0.7, 0.12); break;
      case 'dollPop': N('bandpass', 900, 2600, 0.12, 0.42, 0.9); N('highpass', 3000, 6200, 0.24, 0.18, 0.7, 0.06); T('sine', 210, 70, 0.22, 0.4); for (let i = 0; i < 4; i++) T('triangle', 2900 + i * 330, 2500, 0.05, 0.04, 0.12 + i * 0.025); break;
      case 'silk': N('bandpass', 700, 2200, 0.2, 0.3, 0.8); N('highpass', 2800, 5400, 0.16, 0.1, 0.6, 0.05); N('bandpass', 1400, 900, 0.12, 0.12, 1.1, 0.14); break;
      case 'pole': T('sine', 176, 62, 0.2, 0.5); N('lowpass', 1500, 260, 0.12, 0.4, 0.8); N('bandpass', 900, 2100, 0.24, 0.16, 0.9, 0.06); break;
      case 'jakdu': T('triangle', 1860, 1780, 0.8, 0.07); T('triangle', 2790, 2700, 0.6, 0.045, 0.02); T('sine', 5120, 5000, 0.4, 0.02, 0.03); N('highpass', 3600, 7600, 0.4, 0.16, 0.8); N('bandpass', 600, 1400, 0.2, 0.2, 1); break;
      case 'draw': for (let i = 0; i < 5; i++) N('bandpass', 1500 + i * 200, 2600, 0.06, 0.2, 1.2, i * 0.045); [784, 1047, 1319, 1568].forEach((f, i) => T('sine', f, f, 0.6, 0.09, 0.36 + i * 0.05)); break;
      case 'gust': N('bandpass', 420, 1500, 0.26, 0.34, 0.7); N('highpass', 1800, 4200, 0.18, 0.07, 0.6, 0.04); break;
      case 'chain': for (let i = 0; i < 6; i++) { T('triangle', 3100 + ((i * 733) % 900), 2500, 0.035, 0.06, i * 0.045); N('highpass', 5200, 7600, 0.03, 0.09, 0.8, i * 0.045); } N('bandpass', 700, 2600, 0.24, 0.18, 1); break;
      case 'chainSwing': N('bandpass', 620, 2900, 0.16, 0.3, 1.1); for (let i = 0; i < 3; i++) { T('triangle', 3300 + i * 260, 2600, 0.03, 0.045, 0.02 + i * 0.05); N('highpass', 5600, 7800, 0.025, 0.06, 0.8, 0.02 + i * 0.05); } break;
      case 'chainHit': T('triangle', 1900, 900, 0.1, 0.13); T('square', 2700, 1800, 0.04, 0.05); for (let i = 0; i < 5; i++) N('highpass', 4800, 7400, 0.03, 0.09, 0.8, 0.04 + i * 0.035); break;
      case 'swapOn': T('triangle', 880, 1760, 0.12, 0.1); T('sine', 1320, 2640, 0.2, 0.09, 0.05); N('bandpass', 900, 4200, 0.18, 0.26, 1.1); break;
      case 'swapOff': T('triangle', 1760, 990, 0.12, 0.09); N('highpass', 3000, 7000, 0.14, 0.16, 0.8); break;
      case 'bloom': for (const [f, d] of [[784, 0], [988, 0.07], [1175, 0.14], [1568, 0.21]]) T('sine', f, f, 0.36, 0.09, d); N('bandpass', 700, 2400, 0.4, 0.14, 0.8); break;
      case 'dash': N('bandpass', 500, 2600, 0.12, 0.3, 0.8); N('bandpass', 2600, 700, 0.18, 0.22, 0.8, 0.1); break;
      case 'bow': N('bandpass', 2400, 700, 0.1, 0.3, 2); T('triangle', 560, 170, 0.1, 0.16); N('highpass', 4000, 7000, 0.07, 0.06, 0.7, 0.02); break;
      case 'bowBig': N('bandpass', 2000, 500, 0.16, 0.4, 1.6); T('triangle', 420, 110, 0.16, 0.22); T('sine', 130, 45, 0.22, 0.3); N('highpass', 3500, 8000, 0.14, 0.1, 0.7, 0.03); break;
      case 'cast': T('sine', 420, 920, 0.16, 0.16); T('triangle', 840, 1500, 0.12, 0.06, 0.04); N('highpass', 3000, 6500, 0.15, 0.08); break;
      case 'charge': T('sine', 180, 760, 0.6, 0.12); T('triangle', 360, 1500, 0.6, 0.05); N('bandpass', 800, 4200, 0.6, 0.07, 3); break;
      // 축지: 땅이 차곡차곡 접히는 소리, 다시 펴지며 내려서는 소리
      case 'chuk': N('bandpass', 420, 3400, 0.46, 0.34, 0.8); for (let i = 0; i < 6; i++) { N('lowpass', 1900 + i * 260, 420, 0.05, 0.3, 1, i * 0.062); T('triangle', 260 + i * 74, 210 + i * 70, 0.06, 0.09, i * 0.062); } T('sine', 196, 784, 0.44, 0.1); break;
      case 'chukIn': N('bandpass', 3200, 380, 0.34, 0.3, 0.8); T('sine', 150, 58, 0.18, 0.4, 0.05); N('lowpass', 900, 200, 0.12, 0.34, 0.8, 0.05); [784, 1175, 1568].forEach((f, i) => T('triangle', f, f, 0.36, 0.07, 0.08 + i * 0.06)); break;
      case 'blink': T('sine', 300, 1900, 0.11, 0.14); N('bandpass', 4200, 900, 0.16, 0.14, 1.2, 0.03); T('sine', 1900, 500, 0.12, 0.08, 0.1); break;
      case 'stealth': N('lowpass', 2600, 260, 0.36, 0.26); T('sine', 520, 180, 0.3, 0.07); break;
      // ---- 맞음
      case 'thok': N('lowpass', 2800, 520, 0.05, 0.42); T('triangle', 400, 150, 0.07, 0.2); break;
      case 'thud': this.hit('bodyfall', { gain: 0.7 }); T('sine', 125, 42, 0.2, 0.52); N('lowpass', 600, 110, 0.15, 0.42); break;
      case 'boom': this.hit('heavy', { gain: 0.9, rate: 0.78 }); T('sine', 118, 28, 0.46, 0.75); N('lowpass', 1300, 80, 0.44, 0.62); N('bandpass', 2600, 500, 0.12, 0.2, 0.8); N('highpass', 3200, 5200, 0.05, 0.1, 0.7, 0.05); break;
      case 'fire': T('sine', 140, 34, 0.38, 0.6); N('lowpass', 1800, 120, 0.4, 0.55); N('bandpass', 900, 2600, 0.3, 0.16, 0.7, 0.05); N('highpass', 4200, 2600, 0.2, 0.07, 0.7, 0.1); break;
      case 'thunder': N('highpass', 6000, 2600, 0.035, 0.5); N('lowpass', 5200, 130, 0.55, 0.72, 1, 0.02); T('sawtooth', 92, 30, 0.36, 0.3, 0.02); N('lowpass', 420, 70, 0.7, 0.3, 1, 0.2); break;
      case 'frost': N('highpass', 5200, 1900, 0.3, 0.22); T('sine', 1560, 2400, 0.22, 0.08); [1900, 2500, 3300].forEach((f, i) => T('triangle', f, f * 0.98, 0.2, 0.06, 0.04 + i * 0.05)); N('bandpass', 3000, 6000, 0.08, 0.18, 4, 0.02); break;
      case 'roar': T('sawtooth', 160, 66, 0.42, 0.3); T('sawtooth', 242, 96, 0.38, 0.14); N('bandpass', 520, 240, 0.42, 0.32, 0.8); T('sine', 90, 40, 0.3, 0.3, 0.02); break;
      // ---- 간파, 필살기, 자세 무너짐, 가호
      case 'evade': T('triangle', 1980, 2020, 0.34, 0.14); T('sine', 2960, 2980, 0.26, 0.08, 0.02); N('bandpass', 3600, 900, 0.2, 0.16, 1.4); T('sine', 240, 90, 0.2, 0.2, 0.03); break;
      case 'ult': T('sawtooth', 70, 210, 0.42, 0.22); T('sine', 98, 392, 0.45, 0.24); N('bandpass', 300, 5200, 0.46, 0.34, 0.8); T('triangle', 784, 1568, 0.4, 0.09, 0.08); N('highpass', 5000, 8000, 0.4, 0.07, 0.7, 0.2); break;
      case 'broke': T('square', 640, 90, 0.16, 0.16); T('sine', 160, 34, 0.42, 0.6); N('lowpass', 4200, 160, 0.3, 0.6); [2300, 3100, 1700].forEach((f, i) => T('triangle', f, f * 0.7, 0.24, 0.07, 0.03 + i * 0.05)); break;
      case 'guard': T('triangle', 1400, 1500, 0.12, 0.1); N('bandpass', 3000, 5200, 0.1, 0.12, 3); break;
      case 'parry': [2093, 3136, 4186].forEach((f, i) => T('triangle', f, f * 0.995, 0.5 - i * 0.1, 0.15 - i * 0.03, i * 0.008)); N('highpass', 5200, 3000, 0.06, 0.45); T('sine', 200, 60, 0.26, 0.5, 0.02); N('bandpass', 700, 3400, 0.22, 0.34, 0.9, 0.05); break;
      case 'cut': T('square', 980, 240, 0.1, 0.13); [1760, 2637].forEach((f, i) => T('triangle', f, f * 0.8, 0.3, 0.13, 0.02 + i * 0.05)); N('lowpass', 3600, 200, 0.2, 0.45); break;
      case 'trap': N('lowpass', 2400, 300, 0.09, 0.5); T('square', 420, 120, 0.09, 0.16); N('bandpass', 1800, 600, 0.16, 0.24, 2, 0.05); break;
      case 'plant': N('lowpass', 1200, 300, 0.12, 0.3); T('triangle', 300, 180, 0.08, 0.1, 0.05); break;
      case 'hawk': T('sine', 2600, 3300, 0.1, 0.12); T('sine', 3300, 1900, 0.34, 0.13, 0.1); N('bandpass', 1200, 2600, 0.3, 0.08, 1, 0.06); break;
      case 'peck': N('bandpass', 3200, 1200, 0.07, 0.3, 1.6); T('triangle', 900, 420, 0.06, 0.09); break;
      case 'orbs': [1047, 1319, 1568, 2093].forEach((f, i) => T('triangle', f, f * 1.01, 0.4, 0.09, i * 0.05)); N('highpass', 4200, 7600, 0.35, 0.1, 0.8); break;
      case 'ward': [196, 294, 392].forEach((f, i) => T('sine', f, f, 0.9, 0.15, i * 0.02)); T('triangle', 1175, 1175, 0.7, 0.06, 0.06); N('bandpass', 500, 2400, 0.4, 0.12, 1); break;
      case 'well': T('sine', 90, 260, 0.6, 0.26); N('bandpass', 300, 1500, 0.7, 0.2, 2); T('triangle', 440, 220, 0.5, 0.08, 0.1); break;
      case 'howl': T('sine', 300, 620, 0.35, 0.2); T('sine', 620, 480, 0.6, 0.2, 0.32); T('triangle', 610, 470, 0.6, 0.06, 0.34); break;
      case 'caw': for (let i = 0; i < 3; i++) { const d = i * 0.17 + Math.random() * 0.03; T('sawtooth', 760, 470, 0.13, 0.07, d); T('square', 1130, 720, 0.12, 0.025, d + 0.005); N('bandpass', 1500, 950, 0.13, 0.26, 2.4, d); } break;
      case 'rustle': N('highpass', 3400, 6800, 0.11, 0.2, 0.7); N('bandpass', 2200, 1300, 0.09, 0.16, 1.2, 0.015); break;
      // ---- 우리 집: 나무 대문, 고양이의 가르랑, 그네
      case 'door': for (let i = 0; i < 7; i++) T('sawtooth', 210 + i * 16 + Math.random() * 20, 190 + i * 18, 0.05, 0.045, i * 0.055 + Math.random() * 0.02); N('bandpass', 900, 500, 0.4, 0.1, 3); T('sine', 130, 60, 0.16, 0.36, 0.42); N('lowpass', 1500, 260, 0.1, 0.34, 1, 0.42); break;
      case 'purr': for (let i = 0; i < 26; i++) { N('lowpass', 300, 120, 0.034, 0.3 * Math.sin(((i + 1) / 28) * Math.PI), 1, i * 0.045); } T('sine', 620, 780, 0.16, 0.07); T('sine', 780, 540, 0.2, 0.06, 0.15); break;
      case 'swingAir': N('bandpass', 260, 620, 0.5, 0.13, 0.8); N('bandpass', 620, 240, 0.5, 0.1, 0.8, 0.42); T('triangle', 340, 300, 0.09, 0.03, 0.1); break;
      // ---- 둔갑과 부적
      case 'claw': for (let i = 0; i < 3; i++) { N('bandpass', 1500 + i * 500, 5200, 0.09, 0.2, 1.8, i * 0.018); } N('bandpass', 420, 1800, 0.13, 0.24, 0.9); T('sawtooth', 130, 74, 0.1, 0.06); break;
      case 'chomp': N('lowpass', 2600, 300, 0.06, 0.4, 1, 0.08); T('square', 320, 120, 0.05, 0.12, 0.08); N('bandpass', 600, 1700, 0.12, 0.24, 1); T('sawtooth', 120, 70, 0.16, 0.12); break;
      case 'flap': N('lowpass', 260, 900, 0.1, 0.5, 0.8); N('bandpass', 900, 320, 0.2, 0.32, 0.7, 0.08); T('sine', 110, 58, 0.16, 0.2, 0.06); break;
      case 'crane': T('triangle', 760, 1180, 0.1, 0.1); T('triangle', 1180, 900, 0.2, 0.11, 0.1); T('sawtooth', 1190, 910, 0.18, 0.025, 0.1); T('triangle', 820, 1240, 0.09, 0.08, 0.36); T('triangle', 1240, 940, 0.22, 0.09, 0.45); break;
      case 'otter': T('sine', 1500, 2300, 0.07, 0.12); T('sine', 2200, 1600, 0.09, 0.12, 0.08); T('sine', 1600, 2500, 0.08, 0.1, 0.2); break;
      case 'yip': T('triangle', 620, 1240, 0.07, 0.15); T('triangle', 1240, 640, 0.1, 0.13, 0.07); N('bandpass', 1600, 900, 0.12, 0.1, 1.6, 0.03); break;
      case 'dive': N('bandpass', 1300, 260, 0.4, 0.42, 0.8); N('lowpass', 700, 180, 0.6, 0.35, 1, 0.1); [360, 520, 700].forEach((f, i) => T('sine', f, f * 1.6, 0.12, 0.09, 0.2 + i * 0.09)); break;
      case 'dig': N('lowpass', 1300, 260, 0.12, 0.42); N('highpass', 2600, 4200, 0.09, 0.1, 0.7, 0.03); break;
      case 'talOpen': T('sine', 880, 220, 0.7, 0.16); T('triangle', 440, 110, 0.8, 0.12, 0.04); N('bandpass', 3000, 300, 0.7, 0.2, 0.9); [1568, 2093].forEach((f, i) => T('sine', f, f * 0.995, 0.9, 0.05, 0.2 + i * 0.12)); break;
      case 'talClose': T('sine', 220, 880, 0.22, 0.12); N('bandpass', 400, 2600, 0.2, 0.18, 0.9); break;
      case 'ink': N('bandpass', 1700 + Math.random() * 900, 2500, 0.07, 0.1, 1.4); break;
      case 'seal': T('sine', 190, 74, 0.2, 0.5); N('lowpass', 1800, 300, 0.08, 0.4); T('triangle', 1175, 1175, 0.4, 0.08, 0.05); break;
      case 'seal4': T('sine', 180, 60, 0.26, 0.6); N('lowpass', 2200, 260, 0.1, 0.45); [784, 1175, 1568, 2349, 3136].forEach((f, i) => T('triangle', f, f, 0.8 - i * 0.09, 0.12 / (1 + i * 0.25), 0.04 + i * 0.055)); N('highpass', 5200, 8600, 0.6, 0.07, 0.7, 0.1); break;
      case 'secret': [440, 587, 740, 880, 1175].forEach((f, i) => { T('sine', f, f, 1.6 - i * 0.16, 0.13 / (1 + i * 0.25), i * 0.13); T('triangle', f * 2, f * 2, 0.7, 0.02, i * 0.13); }); T('sine', 110, 110, 1.6, 0.16, 0.05); break;
      case 'scared': T('triangle', 700, 980, 0.12, 0.06); T('triangle', 980, 620, 0.22, 0.06, 0.12); break;
      // ---- 도깨비 밤장
      case 'nmOpen': [392, 466, 587, 698, 932].forEach((f, i) => { T('sine', f * 0.99, f * 1.01, 1.1 - i * 0.1, 0.1 / (1 + i * 0.2), i * 0.11); T('triangle', f * 2.02, f * 2, 0.4, 0.018, i * 0.11); }); N('bandpass', 500, 1700, 0.8, 0.1, 0.8); break;
      case 'nmPop': T('sine', 210, 640, 0.09, 0.2); T('sine', 640, 420, 0.08, 0.1, 0.08); N('bandpass', 900, 2600, 0.07, 0.16, 1.2, 0.02); break;
      case 'nmGrunt': T('sawtooth', 128, 92, 0.2, 0.1); T('square', 190, 138, 0.16, 0.035); N('bandpass', 520, 330, 0.18, 0.13, 2.4); break;
      case 'nmRoar': T('sawtooth', 150, 212, 0.24, 0.14); T('sawtooth', 212, 98, 0.62, 0.17, 0.22); T('sawtooth', 157, 104, 0.7, 0.1, 0.14); N('bandpass', 620, 380, 0.85, 0.24, 1.2, 0.06); break;
      case 'nmPerfect': T('triangle', 1175, 1180, 0.2, 0.14); T('triangle', 1760, 1770, 0.3, 0.1, 0.03); T('sine', 220, 78, 0.14, 0.36); N('lowpass', 1900, 260, 0.08, 0.34); break;
      case 'nmOpenLeg': [587, 784, 988].forEach((f, i) => T('triangle', f, f * 1.01, 0.18, 0.11, i * 0.055)); N('highpass', 3000, 7000, 0.24, 0.07, 0.7); break;
      // ---- 비무장: 큰북, 징, 구경꾼의 함성, 흥바람
      case 'bimuDrum': T('sine', 104, 44, 0.5, 0.85); T('triangle', 208, 80, 0.12, 0.22); N('lowpass', 900, 120, 0.12, 0.5); N('bandpass', 1900, 900, 0.03, 0.16, 1.2); break;
      case 'bimuJing': [[126, 0.34, 2.8], [189, 0.16, 2.2], [251, 0.13, 1.9], [338, 0.08, 1.5], [447, 0.05, 1.1]].forEach(([f, g, d], i) => T('sine', f, f * (1.03 - i * 0.004), d, g, 0.004)); N('bandpass', 620, 380, 0.7, 0.16, 0.8); N('lowpass', 300, 90, 0.12, 0.5); break;
      case 'bimuRoar': for (let i = 0; i < 6; i++) { const f = 190 + ((i * 113) % 230); T('sawtooth', f, f * 1.38, 0.34, 0.02, i * 0.035); T('sawtooth', f * 1.38, f, 0.6, 0.018, 0.32 + i * 0.04); } N('bandpass', 760, 1500, 0.5, 0.2, 0.7); N('bandpass', 1500, 700, 1.1, 0.18, 0.7, 0.36); break;
      case 'bimuHeung': [587, 698, 784, 880, 1047, 1175].forEach((f, i) => { T('triangle', f, f, 0.34, 0.11, i * 0.065); T('sine', f * 2, f * 2, 0.24, 0.04, i * 0.065); }); [0, 0.2, 0.33].forEach((d) => { T('sine', 120, 52, 0.3, 0.5, d); N('lowpass', 800, 140, 0.08, 0.3, 0.7, d); }); N('bandpass', 900, 5200, 0.6, 0.14, 0.8); break;
      case 'nmCheer': for (let i = 0; i < 7; i++) { const f = 240 + ((i * 97) % 260); T('sawtooth', f, f * 1.5, 0.28, 0.026, i * 0.03); T('sawtooth', f * 1.5, f * 1.1, 0.5, 0.022, 0.26 + i * 0.03); } N('bandpass', 1100, 1700, 0.9, 0.16, 0.9); for (let i = 0; i < 16; i++) N('bandpass', 1500, 2300, 0.024, 0.13, 1, 0.2 + i * 0.062 + (i % 3) * 0.013); break;
      case 'soul': [659, 784, 988, 1319].forEach((f, i) => { T('sine', f, f * 1.002, 1.7 - i * 0.2, 0.075, i * 0.16); T('sine', f * 2.756, f * 2.75, 0.7, 0.014, i * 0.16); }); N('bandpass', 700, 2400, 1.6, 0.05, 0.6); break;
      case 'soulNear': [392, 523].forEach((f, i) => T('sine', f, f * 0.996, 1.3, 0.045, i * 0.22)); N('bandpass', 420, 900, 1.2, 0.035, 0.7); break;
      case 'clap': [0, 0.17].forEach((d) => { T('triangle', 1250, 760, 0.05, 0.16, d); N('bandpass', 2300, 1300, 0.07, 0.2, 1.6, d); }); break;
      case 'nmShade': [523, 415, 330, 247, 196].forEach((f, i) => T('sine', f, f * 0.94, 0.7, 0.1, i * 0.12)); N('bandpass', 1500, 260, 1.1, 0.16, 0.7); break;
      case 'nmClub': T('square', 520, 130, 0.07, 0.16); T('sine', 180, 62, 0.16, 0.5); N('lowpass', 2600, 300, 0.08, 0.5); T('square', 560, 150, 0.07, 0.14, 0.2); T('sine', 190, 66, 0.16, 0.44, 0.2); [784, 988, 1319, 1568].forEach((f, i) => T('triangle', f, f, 0.4, 0.09, 0.42 + i * 0.06)); N('highpass', 5000, 8200, 0.6, 0.06, 0.7, 0.44); break;
      case 'rooster': for (const [d, a, b, l] of [[0, 520, 700, 0.13], [0.17, 700, 760, 0.12], [0.32, 760, 1080, 0.3], [0.62, 1080, 610, 0.62]]) { T('sawtooth', a, b, l, 0.075, d); T('triangle', a * 2, b * 2, l, 0.045, d); N('bandpass', a * 2, b * 2, l, 0.05, 4, d); } break;
      // ---- 병풍 속
      case 'unveil': N('bandpass', 340, 1500, 0.9, 0.3, 0.6); N('highpass', 2600, 5200, 0.7, 0.05, 0.6, 0.1); [294, 440, 587, 880].forEach((f, i) => T('sine', f, f * 1.002, 1.3 - i * 0.2, 0.09 / (1 + i * 0.4), 0.16 + i * 0.1)); break;
      case 'stamp': N('lowpass', 1500, 180, 0.09, 0.5); T('sine', 170, 62, 0.14, 0.42); T('triangle', 880, 860, 0.3, 0.05, 0.03); break;
      case 'foldHurt': N('bandpass', 900, 260, 0.32, 0.4, 0.8); T('triangle', 420, 130, 0.26, 0.16); T('sine', 120, 50, 0.24, 0.3); break;
      // 짐수레: 길 떠나기, 덜컹, 이랴, 영차, 소 울음, 풀 뜯기, 워낭, 바퀴 삐걱
      case 'vgo': [392, 440, 587, 784].forEach((f, i) => T('triangle', f, f, 0.34, 0.14, i * 0.11)); [1568, 2093].forEach((f, i) => T('sine', f, f * 0.998, 0.5, 0.06, 0.3 + i * 0.12)); N('bandpass', 500, 260, 0.5, 0.2, 1, 0.1); break;
      case 'vjolt': T('sine', 120, 52, 0.18, 0.4); N('lowpass', 700, 180, 0.16, 0.42); T('square', 210, 120, 0.06, 0.09); N('bandpass', 1700, 900, 0.09, 0.2, 2, 0.05); T('triangle', 330, 190, 0.09, 0.12, 0.09); break;
      case 'iryeo': N('bandpass', 900, 3800, 0.09, 0.3, 1.2); N('highpass', 3200, 6000, 0.05, 0.34, 0.8, 0.09); T('sawtooth', 210, 330, 0.16, 0.07, 0.02); T('sawtooth', 330, 250, 0.22, 0.06, 0.17); break;
      case 'heave': T('sawtooth', 150, 118, 0.22, 0.1); T('triangle', 300, 220, 0.2, 0.09); N('bandpass', 640, 420, 0.2, 0.16, 2); N('lowpass', 420, 160, 0.3, 0.3, 1, 0.08); break;
      case 'moo': T('sawtooth', 118, 150, 0.3, 0.1); T('sawtooth', 150, 96, 0.75, 0.12, 0.28); T('triangle', 236, 300, 0.3, 0.07); T('triangle', 300, 190, 0.75, 0.08, 0.28); N('bandpass', 420, 300, 0.9, 0.1, 3, 0.05); break;
      case 'munch': [0, 0.16, 0.33].forEach((d) => N('bandpass', 1500, 2700, 0.08, 0.2, 1.6, d)); break;
      case 'oxbell': { const f = 610 + Math.random() * 60; T('triangle', f, f * 0.995, 0.26, 0.045); T('sine', f * 2.42, f * 2.4, 0.18, 0.022); N('bandpass', 2400, 1800, 0.03, 0.05, 4); break; }
      case 'vcreak': { const f = 240 + Math.random() * 130; T('sawtooth', f, f * 1.32, 0.16, 0.018); N('bandpass', f * 5, f * 7, 0.18, 0.045, 9); break; }
      case 'hop': T('sine', 300, 560, 0.1, 0.09); N('bandpass', 700, 1500, 0.08, 0.08, 1); break;
      case 'land': N('lowpass', 900, 200, 0.08, 0.2); T('sine', 140, 70, 0.08, 0.14); break;
      case 'step': N('lowpass', 700, 260, 0.05, 0.09); break;
      case 'hen': for (const [d, f] of [[0, 640], [0.13, 700], [0.26, 660], [0.42, 940]]) { T('sawtooth', f, f * (d > 0.4 ? 1.5 : 0.8), d > 0.4 ? 0.3 : 0.07, 0.05, d); N('bandpass', f * 2, f * 2.4, 0.06, 0.09, 3, d); } break;
      case 'squeak': T('sine', 2300, 3300, 0.06, 0.07); T('sine', 3200, 2300, 0.08, 0.06, 0.07); break;
      case 'meow': T('sawtooth', 210, 460, 0.28, 0.07); T('sawtooth', 460, 170, 0.62, 0.09, 0.26); T('sine', 420, 920, 0.28, 0.1); T('sine', 920, 340, 0.6, 0.12, 0.26); N('bandpass', 800, 500, 0.8, 0.06, 2); break;
      case 'slamPaw': T('sine', 96, 26, 0.5, 0.8); N('lowpass', 700, 70, 0.4, 0.6); N('bandpass', 1800, 500, 0.12, 0.14, 0.8, 0.04); break;
      case 'growUp': [262, 330, 392, 523, 659, 784].forEach((f, i) => T('triangle', f, f * 1.04, 0.36, 0.1, i * 0.08)); N('bandpass', 260, 1900, 0.9, 0.2, 0.7); break;
      case 'brushCut': N('bandpass', 420, 2100, 0.17, 0.42, 0.7); N('lowpass', 1100, 240, 0.16, 0.2, 0.8, 0.05); break;
      case 'clink': T('triangle', 2900, 2500, 0.07, 0.09); N('highpass', 5600, 7600, 0.04, 0.08); break;
      case 'clang': T('triangle', 1500, 1380, 0.34, 0.13); T('square', 2350, 2200, 0.12, 0.04); N('highpass', 4200, 6400, 0.08, 0.16); break;
      case 'arrow': N('bandpass', 1900, 3400, 0.16, 0.16, 2); T('triangle', 300, 150, 0.07, 0.1); break;
      case 'inkKill': N('lowpass', 1700, 160, 0.34, 0.46); [520, 380, 270].forEach((f, i) => T('sine', f, f * 0.5, 0.12, 0.1, i * 0.05)); break;
      case 'drumLow': T('sine', 88, 38, 0.6, 0.8); N('lowpass', 420, 80, 0.2, 0.4); break;
      case 'horn': T('sawtooth', 147, 146, 1.1, 0.07); T('triangle', 147, 147, 1.2, 0.16); T('triangle', 220, 220, 1.0, 0.08, 0.05); break;
      case 'lampOn': T('sine', 660, 990, 0.3, 0.08); T('triangle', 1320, 1320, 0.4, 0.03, 0.05); N('bandpass', 700, 2200, 0.24, 0.12, 0.8); break;
      case 'cloth': N('bandpass', 500, 1300, 0.2, 0.24, 0.8); N('highpass', 2400, 1600, 0.14, 0.05); break;
      case 'growl': T('sawtooth', 74, 52, 0.9, 0.16); T('sawtooth', 79, 56, 0.9, 0.12); N('lowpass', 500, 120, 0.9, 0.3); break;
      // ---- 던전 장치
      case 'gate': N('lowpass', 900, 160, 1.1, 0.5); T('sawtooth', 62, 44, 1.0, 0.18); for (let i = 0; i < 6; i++) N('bandpass', 1400, 700, 0.05, 0.16, 4, i * 0.17); T('sine', 90, 34, 0.4, 0.5, 1.05); break;
      case 'ignite': N('bandpass', 600, 2600, 0.3, 0.36, 0.8); N('lowpass', 1800, 300, 0.5, 0.2, 1, 0.08); T('sine', 220, 440, 0.25, 0.08, 0.04); break;
      case 'snuff': N('highpass', 5200, 1800, 0.35, 0.18); T('sine', 420, 140, 0.25, 0.08); break;
      case 'chime': [1175, 1760, 2349, 3520].forEach((f, i) => T('sine', f, f * 0.998, 1.1 - i * 0.2, 0.15 / (1 + i * 0.6), i * 0.012)); break;
      case 'bubble': [420, 620, 880].forEach((f, i) => T('sine', f, f * 1.7, 0.13, 0.13, i * 0.07)); N('bandpass', 700, 1900, 0.3, 0.08, 2); break;
      case 'galeWarn': N('bandpass', 300, 1100, 2.4, 0.34, 1.4); N('bandpass', 700, 2200, 2.2, 0.12, 5, 0.3); T('sine', 74, 52, 2.2, 0.2); [392, 392].forEach((f, i) => T('triangle', f, f * 0.97, 0.22, 0.13, i * 0.3)); break;
      case 'gale': N('bandpass', 500, 2600, 0.5, 0.6, 0.7); N('lowpass', 1400, 180, 1.3, 0.6, 1, 0.12); N('highpass', 2600, 6200, 0.7, 0.14, 0.7, 0.05); T('sine', 92, 40, 0.9, 0.4); break;
      case 'freeze': N('highpass', 5200, 2600, 0.12, 0.2); [2637, 3136, 3951].forEach((f, i) => T('triangle', f, f * 0.94, 0.12, 0.05, i * 0.03)); T('sine', 180, 60, 0.18, 0.24); break;
      case 'cold': [1568, 1319, 1047].forEach((f, i) => T('triangle', f, f * 0.98, 0.3, 0.09, i * 0.07)); N('highpass', 4200, 8200, 0.4, 0.1, 0.8); T('sine', 240, 130, 0.35, 0.14); break;
      case 'fuse': N('highpass', 3800, 6200, 0.5, 0.2); N('bandpass', 1600, 3000, 0.45, 0.1, 2); break;
      case 'volley': for (let i = 0; i < 12; i++) { const d = i * 0.045 + Math.random() * 0.03; N('bandpass', 900 + i * 60, 3400, 0.2, 0.26, 1.1, d); N('highpass', 4200, 2400, 0.16, 0.06, 0.8, d); } T('sine', 130, 46, 0.5, 0.42); N('lowpass', 1600, 200, 0.7, 0.4, 1, 0.05); break;
      case 'sail': N('lowpass', 420, 1300, 1.6, 0.34); N('lowpass', 1300, 260, 1.6, 0.34, 1, 1.3); for (let i = 0; i < 5; i++) T('sawtooth', 150 + i * 12, 132 + i * 14, 0.09, 0.05, 0.5 + i * 0.16); T('triangle', 587, 587, 0.5, 0.06, 1.7); T('triangle', 880, 880, 0.8, 0.06, 1.95); break;
      case 'tide': N('lowpass', 300, 1500, 1.5, 0.45); N('lowpass', 1600, 240, 1.4, 0.55, 1, 1.4); T('sine', 60, 38, 1.8, 0.3, 0.6); break;
      case 'lava': N('lowpass', 700, 120, 0.5, 0.55); T('sine', 95, 38, 0.4, 0.45); N('bandpass', 1800, 500, 0.3, 0.14, 1, 0.05); break;
      // ---- 섬거북
      case 'titanStep': T('sine', 74, 24, 0.7, 0.9); N('lowpass', 520, 60, 0.6, 0.7); N('bandpass', 1400, 400, 0.16, 0.12, 0.8, 0.03); T('triangle', 48, 30, 0.9, 0.3, 0.05); break;
      case 'titanCry': T('sawtooth', 96, 58, 1.5, 0.2); T('sawtooth', 97.6, 57, 1.5, 0.16, 0.02); T('sine', 194, 104, 1.3, 0.26, 0.04); T('triangle', 292, 150, 0.9, 0.1, 0.1); N('bandpass', 420, 180, 1.4, 0.34, 1.4); T('sine', 52, 34, 1.7, 0.4); break;
      case 'titanSong': [98, 147, 196, 247, 294].forEach((f, i) => { T('sine', f * 0.94, f, 2.6 - i * 0.2, 0.2 / (1 + i * 0.35), i * 0.34); T('triangle', f * 2.005, f * 2, 1.9, 0.035, i * 0.34 + 0.05); }); N('lowpass', 300, 900, 3, 0.16); break;
      case 'quake': N('lowpass', 130, 420, 1.7, 0.6); N('lowpass', 420, 100, 1.6, 0.6, 1, 1.5); T('sine', 42, 54, 1.7, 0.36); T('sine', 54, 36, 1.5, 0.36, 1.6); for (let i = 0; i < 9; i++) N('bandpass', 500 + Math.random() * 900, 260, 0.07, 0.12, 2, 0.25 + i * 0.29 + Math.random() * 0.1); break;
      case 'nailOut': N('bandpass', 1800, 4200, 0.55, 0.3, 6); T('sawtooth', 520, 1240, 0.5, 0.1); this.hit('heavy', { gain: 1, rate: 0.6 }); T('sine', 130, 26, 0.9, 0.8, 0.42); N('lowpass', 2400, 90, 0.9, 0.6, 1, 0.42); [880, 1318, 1760].forEach((f, i) => T('sine', f, f * 0.995, 1.4, 0.07, 0.5 + i * 0.05)); break;
      case 'chainUp': for (let i = 0; i < 5; i++) { N('bandpass', 2600 + Math.random() * 1400, 1800, 0.05, 0.2, 5, i * 0.06); T('triangle', 900 + Math.random() * 500, 700, 0.07, 0.06, i * 0.06); } T('sine', 120, 60, 0.2, 0.3); break;
      case 'chain1': N('bandpass', 2400 + Math.random() * 1400, 1700, 0.06, 0.22, 5); T('triangle', 820 + Math.random() * 420, 640, 0.09, 0.07); break;
      case 'clench': N('bandpass', 900, 320, 0.12, 0.3, 1.2); T('sine', 170, 90, 0.12, 0.3); break;
      case 'crash': this.hit('heavy', { gain: 0.8, rate: 0.7 }); T('sine', 110, 28, 0.6, 0.75); N('lowpass', 2200, 90, 0.7, 0.75); for (let i = 0; i < 5; i++) N('bandpass', 900 + i * 260, 400, 0.08, 0.26, 2, 0.12 + i * 0.09); break;
      case 'fanfare': [523, 659, 784, 1047, 1319].forEach((f, i) => this._tone('triangle', f, f, 0.42, 0.17, i * 0.085)); [262, 392].forEach((f) => this._tone('sine', f, f, 0.9, 0.13, 0.34)); N('highpass', 5200, 8200, 0.8, 0.05, 0.7, 0.3); break;
      // ---- 하늘 마루: 해와 달
      case 'skSun': [659, 988, 1319].forEach((f, i) => T('triangle', f * 0.98, f, 0.34, 0.1 / (1 + i * 0.4), i * 0.035)); T('sine', 330, 494, 0.3, 0.1); break;
      case 'skMoon': [1109, 831, 554].forEach((f, i) => T('sine', f, f * 0.996, 0.55, 0.11 / (1 + i * 0.3), i * 0.05)); N('highpass', 6200, 9000, 0.35, 0.03, 0.7); break;
      case 'skSoak': T('sine', 740, 1480, 0.2, 0.13); T('triangle', 1480, 2220, 0.16, 0.05, 0.05); break;
      case 'skFlood': [262, 392, 523, 784, 1047, 1568].forEach((f, i) => T('triangle', f, f, 0.9 - i * 0.08, 0.13 / (1 + i * 0.2), i * 0.04)); T('sine', 120, 40, 0.7, 0.5); N('bandpass', 500, 4200, 0.6, 0.3, 0.8); break;
      case 'skSplit': N('lowpass', 900, 160, 0.8, 0.5, 0.8); T('sawtooth', 70, 46, 0.7, 0.16); T('sine', 196, 294, 0.7, 0.1, 0.1); break;
      case 'skDark': T('sine', 98, 55, 1.8, 0.4); T('sawtooth', 73, 49, 1.7, 0.1); T('sine', 311, 208, 1.5, 0.08, 0.1); N('lowpass', 420, 120, 1.6, 0.35, 0.8); break;
      case 'skStep': T('triangle', 784, 790, 0.24, 0.15); T('sine', 1568, 1568, 0.3, 0.06, 0.02); N('bandpass', 1500, 700, 0.07, 0.16, 1.2); break;
      case 'skSlip': N('bandpass', 1600, 420, 0.3, 0.32, 1.1); T('sawtooth', 210, 120, 0.22, 0.1); break;
      case 'skSnap': N('highpass', 1800, 5200, 0.07, 0.5, 0.8); N('bandpass', 900, 240, 0.3, 0.42, 1.2, 0.03); T('triangle', 260, 70, 0.28, 0.3); break;
      case 'bell': [146, 293, 441, 587].forEach((f, i) => T('sine', f, f * 0.995, 1.8 - i * 0.3, 0.22 / (i + 1))); N('bandpass', 900, 400, 0.08, 0.2, 2); break;
      case 'boon': [523, 698, 880, 1175].forEach((f, i) => T('sine', f, f, 0.4, 0.11, i * 0.06)); N('highpass', 5200, 8200, 0.5, 0.05, 0.7, 0.05); break;
      // ---- 꿈사냥
      case 'doze': [784, 659, 523, 392].forEach((f, i) => T('sine', f, f * 0.995, 0.9, 0.07, i * 0.09)); N('lowpass', 700, 140, 0.8, 0.09, 0.6); break;
      case 'moonEye': T('sawtooth', 130, 126, 0.7, 0.09); T('sawtooth', 138, 133, 0.7, 0.08); T('triangle', 988, 940, 0.5, 0.12); T('triangle', 1397, 1330, 0.5, 0.09); N('highpass', 4200, 2600, 0.35, 0.09, 0.8); break;
      case 'moonHit': T('sine', 210, 52, 0.4, 0.4); T('square', 420, 120, 0.22, 0.09); N('bandpass', 1800, 300, 0.32, 0.3, 0.9); break;
      case 'quilt': N('lowpass', 300, 1500, 0.5, 0.26, 0.7); N('bandpass', 500, 1800, 0.35, 0.16, 0.8, 0.08); [523, 784].forEach((f, i) => T('triangle', f, f, 0.3, 0.09, 0.1 + i * 0.1)); break;
      case 'dreamPoof': N('bandpass', 1200, 300, 0.4, 0.26, 0.8); [988, 1319, 1175].forEach((f, i) => T('sine', f, f * 1.03, 0.4, 0.06, i * 0.05)); break;
      case 'calfRun': for (let i = 0; i < 5; i++) { T('sine', 190, 90, 0.06, 0.22, i * 0.075); N('lowpass', 900, 300, 0.05, 0.12, 0.8, i * 0.075); } T('triangle', 330, 520, 0.24, 0.12, 0.02); break;
      case 'calfHit': T('sine', 160, 44, 0.34, 0.5); N('bandpass', 2400, 500, 0.2, 0.32, 0.9); [1568, 2093].forEach((f, i) => T('triangle', f, f * 0.99, 0.35, 0.07, 0.02 + i * 0.03)); break;
      case 'insight': [392, 523, 659, 880, 1047].forEach((f, i) => { T('sine', f, f, 1.2 - i * 0.12, 0.085, i * 0.11); T('sine', f * 2.01, f * 2, 0.6, 0.02, i * 0.11); }); break;
      case 'clear': [392, 523, 659, 784].forEach((f, i) => this._tone('triangle', f, f, 0.3, 0.17, i * 0.09)); this._tone('sine', 98, 98, 0.6, 0.24); N('lowpass', 900, 90, 0.4, 0.24); break;
      case 'chest': T('square', 180, 120, 0.09, 0.1); N('lowpass', 1200, 300, 0.12, 0.4); [880, 1109, 1319, 1760].forEach((f, i) => T('sine', f, f, 0.26, 0.11, 0.14 + i * 0.07)); break;
      case 'alarm': [440, 440, 587].forEach((f, i) => this._tone('triangle', f, f * 0.98, 0.2, 0.2, i * 0.16)); this._tone('sine', 110, 82, 0.6, 0.26); break;
      case 'dodge': N('bandpass', 600, 2000, 0.17, 0.22, 0.8); N('lowpass', 500, 160, 0.1, 0.12, 1, 0.1); break;
      case 'shutter': this._tone('square', 2600, 900, 0.03, 0.06); this._tone('square', 1500, 500, 0.04, 0.07, 0.07); N('highpass', 5200, 2400, 0.05, 0.16); N('bandpass', 2600, 1200, 0.07, 0.14, 2, 0.07); break;
      case 'pop': T('sine', 520, 110, 0.2, 0.16); N('lowpass', 1500, 300, 0.2, 0.2); T('triangle', 1320, 1900, 0.18, 0.05, 0.06); break;
      case 'heal': [660, 880, 1320].forEach((f, i) => T('sine', f, f * 1.02, 0.22, 0.1, i * 0.06)); N('highpass', 5000, 7000, 0.2, 0.04); break;
      // ---- 말
      case 'neigh': {        // 히히힝: 높이 치솟았다 떨리며 내려온다
        const c = this.ctx, t = c.currentTime, o = c.createOscillator(), o2 = c.createOscillator(), l = c.createOscillator(), lg = c.createGain(), f = c.createBiquadFilter(), g = c.createGain();
        o.type = 'sawtooth'; o2.type = 'triangle';
        for (const [x, m] of [[o, 1], [o2, 2.01]]) { x.frequency.setValueAtTime(620 * v * m, t); x.frequency.linearRampToValueAtTime(1120 * v * m, t + 0.13); x.frequency.exponentialRampToValueAtTime(430 * v * m, t + 0.95); }
        l.frequency.setValueAtTime(11, t); l.frequency.linearRampToValueAtTime(17, t + 0.9); lg.gain.setValueAtTime(20, t); lg.gain.linearRampToValueAtTime(120, t + 0.6);
        l.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency);
        f.type = 'bandpass'; f.Q.value = 1.1; f.frequency.setValueAtTime(1500, t); f.frequency.linearRampToValueAtTime(2300, t + 0.14); f.frequency.exponentialRampToValueAtTime(900, t + 0.95);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.17, t + 0.05); g.gain.setValueAtTime(0.17, t + 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + 1);
        o.connect(f); o2.connect(f); f.connect(g); g.connect(this.master);
        for (const x of [o, o2, l]) { x.start(t); x.stop(t + 1.02); }
        N('bandpass', 2400, 900, 0.8, 0.05, 1.4, 0.04); break;
      }
      case 'snort': N('bandpass', 420, 260, 0.13, 0.4, 1.6); N('bandpass', 1500, 700, 0.24, 0.24, 0.9, 0.09); T('sawtooth', 74, 52, 0.2, 0.09, 0.08); break;
      case 'whistle': T('sine', 1500, 2350, 0.13, 0.15); T('sine', 2350, 1750, 0.2, 0.15, 0.17); N('highpass', 5000, 6500, 0.3, 0.03); break;
      case 'gallop': N('bandpass', 420, 2100, 0.3, 0.34, 0.8); N('lowpass', 500, 90, 0.3, 0.4, 1, 0.02); T('sine', 130, 60, 0.18, 0.32); break;
      case 'rein': N('bandpass', 1900, 3600, 0.07, 0.3, 1.8); T('triangle', 260, 180, 0.09, 0.13); N('lowpass', 900, 300, 0.1, 0.2, 1, 0.02); break;
      // ---- 그 밖
      case 'coin': this._tone('triangle', 1250, 1250, 0.07, 0.14); this._tone('triangle', 1700, 1700, 0.12, 0.14, 0.06); break;
      case 'pickup': this._tone('sine', 700, 1050, 0.1, 0.16); break;
      case 'levelup': [523, 659, 784, 1047].forEach((f, i) => this._tone('triangle', f, f, 0.26, 0.2, i * 0.1)); this._noise('highpass', 4000, 8000, 0.5, 0.05, 0.7, 0.1); this._tone('sine', 131, 131, 0.5, 0.18); break;
      case 'found': [587, 880, 1175, 1760].forEach((f, i) => { this._tone('sine', f, f, 0.75 - i * 0.08, 0.13, i * 0.085); this._tone('triangle', f / 2, f / 2, 0.4, 0.05, i * 0.085); }); N('highpass', 5200, 9000, 0.5, 0.035, 0.7, 0.2); break;
      case 'sealbark': for (let i = 0; i < 3; i++) { this._tone('sawtooth', 300 + i * 24, 190, 0.17, 0.12, i * 0.26); this._noise('bandpass', 760, 420, 0.16, 0.2, 2.4, i * 0.26); } break;
      case 'sealclap': for (let i = 0; i < 6; i++) this._noise('bandpass', 1250, 700, 0.06, 0.34, 1.1, i * 0.17); break;
      case 'sandput': N('lowpass', 1600, 420, 0.13, 0.4, 0.7); N('highpass', 3600, 2400, 0.16, 0.07, 0.8, 0.02); T('sine', 190, 110, 0.1, 0.16); break;
      case 'sandfall': N('highpass', 2600, 1100, 0.6, 0.15, 0.7); N('bandpass', 900, 260, 0.5, 0.22, 0.8, 0.05); break;
      case 'lampup': [784, 988, 1175].forEach((f, i) => T('sine', f, f * 1.01, 0.8, 0.07, i * 0.16)); N('lowpass', 500, 1200, 0.5, 0.12, 0.7); break;
      case 'starmiss': T('sine', 1500, 420, 0.3, 0.1); N('highpass', 4200, 2000, 0.2, 0.09, 0.8); break;
      case 'windride': N('bandpass', 260, 1300, 1.6, 0.42, 0.8); N('bandpass', 700, 420, 5.5, 0.2, 0.6, 1.1); T('sine', 180, 420, 0.9, 0.07); break;
      case 'whalesong': [[0, 130, 196, 3], [2.7, 220, 147, 3.4], [5.8, 110, 165, 2.6], [8.2, 262, 131, 4]].forEach(([at, a, b, d]) => { this._tone('sine', a, b, d, 0.24, at); this._tone('sine', a * 2.01, b * 1.99, d * 0.9, 0.06, at + 0.05); this._tone('triangle', a * 3, b * 3, d * 0.6, 0.018, at + 0.25); this._tone('sine', a, b, d, 0.07, at + 0.5); }); break;
      case 'quest': [659, 880, 1175].forEach((f, i) => this._tone('sine', f, f, 0.22, 0.18, i * 0.09)); break;
      case 'ui': this._tone('sine', 880, 660, 0.05, 0.1); break;
      // 대장간: 맑은 망치, 헛친 망치, 심장, 깨지는 쇠, 삼키는 소리, 이루어진 쇠, 범이 깨어나는 소리
      case 'clang': [523, 1244, 2093, 3322, 4978].forEach((f, i) => T(i ? 'sine' : 'triangle', f, f * 0.996, 0.7 - i * 0.1, [0.13, 0.15, 0.1, 0.06, 0.035][i])); N('highpass', 5200, 2600, 0.05, 0.34); T('sine', 150, 60, 0.12, 0.4); break;
      case 'clank': T('triangle', 392, 370, 0.16, 0.16); T('square', 880, 700, 0.05, 0.05); N('bandpass', 1800, 900, 0.09, 0.26, 1.2); break;
      case 'heart': T('sine', 74, 38, 0.17, 0.75); T('sine', 62, 34, 0.2, 0.5, 0.15); break;
      case 'shatter': N('highpass', 2200, 5200, 0.09, 0.4, 0.8); T('square', 1500, 240, 0.09, 0.09); [2793, 3520, 2217, 4186].forEach((f, i) => T('triangle', f, f * 0.93, 0.16, 0.05, 0.03 + i * 0.045)); T('sine', 130, 40, 0.34, 0.4); N('lowpass', 900, 160, 0.5, 0.2, 0.7, 0.05); break;
      case 'clay': N('lowpass', 900, 260, 0.16, 0.2, 2.4); N('bandpass', 1500, 500, 0.1, 0.07, 4, 0.03); T('sine', 190, 90, 0.12, 0.09); break;
      case 'bellows': N('lowpass', 380, 1500, 0.26, 0.34, 0.8); N('bandpass', 700, 300, 0.3, 0.12, 0.7, 0.16); T('sine', 90, 60, 0.18, 0.2); break;
      case 'crack': N('highpass', 5200, 3000, 0.09, 0.3, 0.7); [2350, 3100, 1880, 2700].forEach((f, i) => T('triangle', f, f * 0.9, 0.12, 0.1, 0.05 + i * 0.045)); N('bandpass', 3800, 1600, 0.22, 0.16, 1.4, 0.07); break;
      case 'swell': T('sine', 70, 130, 0.9, 0.26); N('lowpass', 200, 900, 0.9, 0.24); break;
      case 'net': N('bandpass', 500, 2600, 0.2, 0.26, 1.1); T('sine', 300, 620, 0.14, 0.06); break;
      case 'stir': [0, 0.17, 0.34].forEach((d) => { N('lowpass', 700, 260, 0.14, 0.22, 2, d); T('sine', 220, 340, 0.09, 0.09, d + 0.05); }); break;
      case 'gulp': T('sine', 210, 420, 0.08, 0.26); T('sine', 420, 150, 0.12, 0.24, 0.08); N('lowpass', 700, 200, 0.09, 0.14, 1, 0.06); break;
      case 'forgeOk': [659, 988, 1319].forEach((f, i) => T('triangle', f, f, 0.5, 0.13, i * 0.05)); T('sine', 98, 52, 0.4, 0.5); N('highpass', 4200, 8200, 0.6, 0.09, 0.7); break;
      case 'forgeBig': [392, 587, 784, 1175, 1568].forEach((f, i) => { T('triangle', f, f, 0.95, 0.12, i * 0.055); T('sine', f * 2, f * 2, 0.6, 0.03, i * 0.055); }); T('sine', 84, 40, 0.7, 0.7); N('highpass', 3600, 8800, 1.1, 0.1, 0.7); break;
      case 'awake': [147, 220, 294, 440, 587, 880].forEach((f, i) => { T('triangle', f, f, 2.2 - i * 0.15, 0.1, i * 0.04); T('sine', f * 2, f * 2, 1.4, 0.035, 0.1 + i * 0.05); }); T('sine', 62, 30, 1.4, 0.85); N('lowpass', 3800, 180, 1.1, 0.4); N('highpass', 3000, 9000, 1.8, 0.1, 0.7, 0.1); break;
      case 'tigerRoar': T('sawtooth', 94, 142, 0.22, 0.2); T('sawtooth', 142, 58, 0.95, 0.34, 0.2); T('sawtooth', 213, 84, 0.85, 0.15, 0.22); T('square', 71, 36, 1, 0.12, 0.2); N('bandpass', 420, 780, 0.3, 0.3, 1.4); N('bandpass', 860, 240, 1, 0.5, 1.2, 0.2); N('lowpass', 1600, 220, 1.1, 0.24, 0.8, 0.24); break;
      case 'fail': this._tone('square', 220, 140, 0.2, 0.12); break;
      case 'ok': this._tone('triangle', 660, 990, 0.16, 0.18); break;
      case 'bite': this._tone('sine', 1300, 1300, 0.07, 0.25); this._tone('sine', 1300, 1300, 0.07, 0.25, 0.12); break;
      case 'castLine': N('bandpass', 700, 2600, 0.24, 0.2, 1.4); T('sine', 300, 620, 0.2, 0.05); break;
      case 'hooked': T('triangle', 260, 520, 0.12, 0.24); N('bandpass', 1500, 600, 0.2, 0.3, 1); T('sine', 90, 60, 0.18, 0.3); break;
      case 'reel': N('bandpass', 3200, 2600, 0.022, 0.13, 5); T('square', 1500, 1300, 0.012, 0.03); break;
      case 'tug': T('sine', 240, 170, 0.16, 0.16); break;
      case 'thrash': N('bandpass', 900, 340, 0.34, 0.34, 0.7); N('highpass', 3000, 5200, 0.22, 0.07, 0.7, 0.05); T('sine', 120, 70, 0.18, 0.2); break;
      case 'creak': T('sawtooth', 700, 940, 0.09, 0.045); N('bandpass', 2300, 3100, 0.07, 0.07, 8); break;
      case 'snap': N('highpass', 2600, 6000, 0.07, 0.4, 0.8); T('triangle', 900, 120, 0.22, 0.26); break;
      case 'pluck': case 'pluck2': N('lowpass', 900, 300, 0.12, 0.26); T('sine', 420, 760, 0.1, 0.14); if (name === 'pluck2') T('triangle', 1180, 1570, 0.2, 0.1, 0.05); break;
      case 'mine': case 'mine2': N('highpass', 3800, 2400, 0.05, 0.28, 0.8); T('triangle', 1900, 1750, 0.22, 0.12); T('sine', 150, 80, 0.12, 0.3); if (name === 'mine2') { T('triangle', 2850, 2800, 0.35, 0.08, 0.02); T('sine', 3800, 3780, 0.4, 0.035, 0.03); } break;
      case 'chop': case 'chop2': N('lowpass', 1500, 260, 0.1, 0.45); T('sine', 190, 95, 0.12, 0.34); T('triangle', 620, 300, 0.07, 0.16); if (name === 'chop2') T('triangle', 1240, 1180, 0.25, 0.07, 0.03); break;
      case 'miss': N('bandpass', 600, 300, 0.1, 0.12, 1); break;
      case 'splash': N('bandpass', 1200, 500, 0.25, 0.3, 0.7); break;
      case 'die': this._tone('sawtooth', 300, 50, 0.6, 0.25); this._noise('lowpass', 800, 100, 0.5, 0.2); break;
      default: break;
    }
  }
}

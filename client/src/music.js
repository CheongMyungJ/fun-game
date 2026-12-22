// 배경 음악: 소리 파일 없이 오음계 가락을 그때그때 지어 연주한다.
// 가야금처럼 뜯는 소리(가락) + 낮게 깔리는 지속음 + 가끔 장구 장단.
import { state } from './state.js';

// 음계는 으뜸음 기준 반음 간격. 평조(밝음) / 계면조(어두움)
const PYEONG = [0, 2, 5, 7, 9], GYEMYEON = [0, 3, 5, 7, 10];
const MOODS = {
  title: { root: 196.0, scale: GYEMYEON, beat: 0.62, density: 0.5, drum: 0.25 },
  town: { root: 220.0, scale: PYEONG, beat: 0.46, density: 0.62, drum: 0.5 },
  field: { root: 196.0, scale: PYEONG, beat: 0.5, density: 0.5, drum: 0.3 },
  wild: { root: 174.6, scale: GYEMYEON, beat: 0.52, density: 0.5, drum: 0.6 },
  night: { root: 164.8, scale: GYEMYEON, beat: 0.66, density: 0.34, drum: 0.1 },
  dun: { root: 155.6, scale: GYEMYEON, beat: 0.6, density: 0.42, drum: 0.45 },
  battle: { root: 164.8, scale: GYEMYEON, beat: 0.34, density: 0.78, drum: 1, drive: true },
};
// 반 마디(3박)를 채우는 리듬 꼴. 숫자는 박 길이
const CELLS = [[3], [2, 1], [1, 2], [1, 1, 1], [2, 1], [3]];
const LEVEL = 0.5;

export class Music {
  constructor(sfx) {
    this.sfx = sfx;            // AudioContext 를 함께 쓴다
    this.ctx = null;
    this.out = null;
    this.mood = 'title';
    this.cur = MOODS.title;
    this.nextT = 0;
    this.deg = 5;              // 현재 음(음계 두 옥타브 0~10)
    this.half = 0;             // 반 마디 번호
    this.on = false;
    this.timer = 0;
    this.droneA = null; this.droneB = null; this.droneG = null;
  }

  setMood(name) { if (MOODS[name]) this.mood = name; }

  start() {
    if (this.timer) return;
    this.timer = setInterval(() => this._tick(), 140);
  }
  stop() {
    clearInterval(this.timer); this.timer = 0;
    if (this.out) this.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.3);
    this.on = false;
  }

  _attach(ctx, dest) {
    this.ctx = ctx;
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    this.out.connect(dest);
    // 지속음: 으뜸음 한 옥타브 아래 + 5도
    this.droneG = ctx.createGain();
    this.droneG.gain.value = 0.05;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 420;
    this.droneG.connect(lp); lp.connect(this.out);
    this.droneA = ctx.createOscillator(); this.droneB = ctx.createOscillator();
    this.droneA.type = 'triangle'; this.droneB.type = 'sine';
    this.droneA.frequency.value = this.cur.root / 2;
    this.droneB.frequency.value = (this.cur.root / 2) * 1.4983;
    const gb = ctx.createGain(); gb.gain.value = 0.5;
    this.droneA.connect(this.droneG); this.droneB.connect(gb); gb.connect(this.droneG);
    // 느린 숨결
    const lfo = ctx.createOscillator(), lg = ctx.createGain();
    lfo.frequency.value = 0.11; lg.gain.value = 0.022;
    lfo.connect(lg); lg.connect(this.droneG.gain);
    this.droneA.start(); this.droneB.start(); lfo.start();
    this.nextT = ctx.currentTime + 0.3;
  }

  _tick() {
    const sctx = this.sfx.ctx;
    if (!sctx || sctx.state !== 'running') return;
    if (!this.ctx) this._attach(sctx, this.sfx.bus || sctx.destination);
    const want = state.settings.bgm !== false && !document.hidden;
    if (want !== this.on) {
      this.on = want;
      this.out.gain.setTargetAtTime(want ? LEVEL : 0, this.ctx.currentTime, want ? 1.2 : 0.25);
      if (want) this.nextT = Math.max(this.nextT, this.ctx.currentTime + 0.2);
    }
    if (!this.on) return;
    if (this.nextT < this.ctx.currentTime - 1) this.nextT = this.ctx.currentTime + 0.1;   // 탭이 쉬다 돌아옴
    this.schedule(this.ctx.currentTime + 0.6);
  }

  // until 시각까지의 음을 미리 예약한다
  schedule(until) {
    while (this.nextT < until) this._halfBar();
  }

  _halfBar() {
    // 마디가 시작될 때 분위기를 바꾼다
    if (this.half % 2 === 0 && this.cur !== MOODS[this.mood]) {
      this.cur = MOODS[this.mood];
      const t = this.nextT;
      this.droneA.frequency.setTargetAtTime(this.cur.root / 2, t, 0.8);
      this.droneB.frequency.setTargetAtTime((this.cur.root / 2) * 1.4983, t, 0.8);
    }
    const m = this.cur, t0 = this.nextT, bar = this.half % 8;
    const phraseEnd = bar === 7;
    // 장단
    if (this.half % 2 === 0 && Math.random() < m.drum) this._drum(t0, true);
    if (this.half % 2 === 1 && Math.random() < m.drum * 0.6) this._drum(t0 + m.beat * 2, false);
    // 싸움: 쉬지 않고 몰아치는 북
    if (m.drive) { this._drum(t0 + m.beat, false); this._drum(t0 + m.beat * 1.5, this.half % 2 === 1); this._drum(t0 + m.beat * 2.5, false); }
    // 가락
    if (phraseEnd) {
      // 악구 끝은 으뜸음(또는 5도)으로 길게 맺는다
      this.deg = Math.random() < 0.7 ? 5 : 8;
      this._pluck(t0, this.deg, m.beat * 3, 1);
    } else if (Math.random() < m.density || bar === 0) {
      const cell = CELLS[(Math.random() * CELLS.length) | 0];
      let t = t0;
      for (const len of cell) {
        if (len === 1 && Math.random() < 0.25) { t += m.beat; continue; }
        const r = Math.random();
        const step = r < 0.34 ? 1 : r < 0.68 ? -1 : r < 0.8 ? 2 : r < 0.92 ? -2 : 0;
        this.deg = Math.max(1, Math.min(10, this.deg + step));
        if (this.deg > 8 && Math.random() < 0.5) this.deg -= 2;    // 너무 높이 머물지 않게
        this._pluck(t, this.deg, m.beat * len, len === 3 ? 0.9 : 0.7);
        t += m.beat * len;
      }
    }
    this.half++;
    this.nextT = t0 + m.beat * 3;
  }

  _freq(deg) {
    const s = this.cur.scale;
    return this.cur.root * Math.pow(2, Math.floor(deg / 5) + s[deg % 5] / 12);
  }

  // 뜯는 줄 소리. 긴 음에는 농현(떨림)을 넣는다
  _pluck(t, deg, dur, vel) {
    const c = this.ctx, f = this._freq(deg);
    const o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), g2 = c.createGain(), lp = c.createBiquadFilter();
    o.type = 'triangle'; o2.type = 'sine';
    o.frequency.setValueAtTime(f * 1.012, t);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.05);
    o2.frequency.setValueAtTime(f * 2, t);
    const len = Math.max(0.9, dur * 1.6);
    lp.type = 'lowpass'; lp.Q.value = 0.7;
    lp.frequency.setValueAtTime(3200, t);
    lp.frequency.exponentialRampToValueAtTime(650, t + len * 0.7);
    const peak = 0.2 * vel;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.006);
    g.gain.exponentialRampToValueAtTime(peak * 0.35, t + 0.16);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    g2.gain.setValueAtTime(0.0001, t);
    g2.gain.exponentialRampToValueAtTime(peak * 0.3, t + 0.004);
    g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    if (dur > this.cur.beat * 1.5) {
      const v = c.createOscillator(), vg = c.createGain();
      v.frequency.value = 5.2;
      vg.gain.setValueAtTime(0, t);
      vg.gain.linearRampToValueAtTime(f * 0.011, t + 0.35);
      v.connect(vg); vg.connect(o.frequency);
      v.start(t + 0.12); v.stop(t + len + 0.05);
    }
    o.connect(lp); lp.connect(g); g.connect(this.out);
    o2.connect(g2); g2.connect(this.out);
    o.start(t); o2.start(t);
    o.stop(t + len + 0.05); o2.stop(t + 0.35);
  }

  // 장구: 덩(낮은 북편) / 덕(채편)
  _drum(t, low) {
    const c = this.ctx;
    if (low) {
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(110, t);
      o.frequency.exponentialRampToValueAtTime(52, t + 0.22);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.16, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
      o.connect(g); g.connect(this.out);
      o.start(t); o.stop(t + 0.4);
    } else if (this.sfx.noise) {
      const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      s.buffer = this.sfx.noise;
      f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 1.4;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.05, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
      s.connect(f); f.connect(g); g.connect(this.out);
      s.start(t, Math.random() * 0.5, 0.1);
    }
  }
}

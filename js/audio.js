/* 효과음: 파일 없이 Web Audio 로 합성. 심판 콜은 브라우저 음성 합성(지원 기기에서만). */
(function (root) {
  'use strict';
  const MG = root.MG;

  const A = {
    ctx: null, master: null, noiseBuf: null,
    enabled: true, voice: true, crowdGain: null,
    away: false, // 화면을 떠나 있는 동안(다른 앱·바탕화면·다른 창)에는 아무 소리도 내지 않는다
    ran: false,  // 오디오가 한 번이라도 돌기 시작했는가

    unlock() {
      if (this.ctx) { this.resume(); return; }
      try {
        const AC = root.AudioContext || root.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.ctx.onstatechange = () => { if (this.ctx.state === 'running') this.ran = true; };
        this.master = this.ctx.createGain();
        this.master.gain.value = this.level();
        this.master.connect(this.ctx.destination);
        const len = this.ctx.sampleRate * 1.5;
        this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        this.startCrowd();
        if (this.away) this.ctx.suspend().catch(() => {});
      } catch (e) { this.ctx = null; }
    },

    level() { return this.enabled && !this.away ? 0.9 : 0; },
    // 지금 소리를 낼 수 있는가. 멈춰 있는 동안 예약한 소리는 다시 켜질 때 한꺼번에 터지므로 아예 만들지 않는다
    // (처음 켜지는 순간만은 예외: 아직 돌기 전이어도 첫 효과음은 예약해 둔다)
    live() {
      const c = this.ctx;
      if (!c || !this.enabled || this.away) return false;
      if (c.state === 'running') { this.ran = true; return true; }
      return !this.ran;
    },
    setGain(v, ramp) {
      const c = this.ctx, g = this.master && this.master.gain;
      if (!g) return;
      g.cancelScheduledValues(c.currentTime);
      if (ramp) { g.setValueAtTime(0, c.currentTime); g.linearRampToValueAtTime(v, c.currentTime + ramp); }
      else g.value = v;
    },
    resume() {
      const c = this.ctx;
      if (c && !this.away && c.state !== 'running') c.resume().catch(() => {});
    },

    setEnabled(on) {
      this.enabled = on;
      this.setGain(this.level());
      if (!on) this.stopVoice();
    },

    // 화면이 가려지거나 창이 포커스를 잃으면 오디오를 통째로 멈추고, 돌아오면 다시 켠다.
    // (멈추지 않으면 반복되는 관중 소리가 게임 밖에서도 계속 들린다)
    setAway(away) {
      away = !!away;
      if (away === this.away) { if (!away) this.resume(); return; }
      this.away = away;
      const c = this.ctx;
      if (away) {
        this.stopVoice();
        if (c) { this.setGain(0); if (c.suspend) c.suspend().catch(() => {}); }
      } else if (c) {
        this.setGain(this.level(), 0.25);
        this.resume();
      }
    },

    tone(freq, dur, type, vol, slideTo, delay) {
      const c = this.ctx; if (!this.live()) return;
      const t0 = c.currentTime + (delay || 0);
      const o = c.createOscillator(), g = c.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t0);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol || 0.2, t0 + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(this.master);
      o.start(t0); o.stop(t0 + dur + 0.02);
    },

    noise(dur, vol, type, freq, q, delay, attack) {
      const c = this.ctx; if (!this.live()) return;
      const t0 = c.currentTime + (delay || 0);
      const s = c.createBufferSource(); s.buffer = this.noiseBuf;
      const f = c.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.value = freq || 1500; f.Q.value = q || 1;
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol || 0.2, t0 + (attack || 0.004));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      s.connect(f); f.connect(g); g.connect(this.master);
      s.start(t0, Math.random() * 0.5); s.stop(t0 + dur + 0.02);
    },

    startCrowd() {
      const c = this.ctx; if (!c) return;
      const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 0.5;
      const g = c.createGain(); g.gain.value = 0.012;
      s.connect(f); f.connect(g); g.connect(this.master);
      s.start();
      this.crowdGain = g;
    },

    hit(shot, power, smash) {
      const p = MG.clamp(power, 0, 1);
      if (smash) {
        this.noise(0.12, 0.5, 'bandpass', 1900, 0.8);
        this.tone(170, 0.16, 'sine', 0.5, 60);
        return;
      }
      switch (shot) {
        case 'slice': this.noise(0.09, 0.22, 'highpass', 2600, 0.7); this.tone(260, 0.06, 'sine', 0.16, 150); break;
        case 'drop': this.noise(0.05, 0.12, 'bandpass', 1800, 1); this.tone(300, 0.05, 'sine', 0.12, 200); break;
        case 'lob': this.noise(0.07, 0.2, 'bandpass', 1200, 1); this.tone(200, 0.1, 'sine', 0.25, 110); break;
        case 'topspin': this.noise(0.08, 0.26 + p * 0.14, 'bandpass', 1500, 0.9); this.tone(210, 0.09, 'sine', 0.3 + p * 0.15, 95); break;
        default: this.noise(0.06, 0.3 + p * 0.18, 'bandpass', 2100, 0.9); this.tone(230, 0.08, 'sine', 0.32 + p * 0.16, 90); break;
      }
    },
    bounce(speed, surfKey) {
      const v = MG.clamp(speed / 9, 0.15, 1);
      this.tone(surfKey === 'clay' ? 150 : 190, 0.07, 'sine', 0.3 * v, 80);
      this.noise(0.04, 0.1 * v, 'lowpass', surfKey === 'grass' ? 500 : 900, 0.7);
    },
    net() { this.noise(0.16, 0.3, 'lowpass', 380, 0.7); this.tone(110, 0.12, 'sine', 0.2, 60); },
    whiff() { this.noise(0.14, 0.12, 'bandpass', 900, 2, 0, 0.05); },
    toss() { this.noise(0.12, 0.05, 'bandpass', 600, 2, 0, 0.06); },
    click() { this.tone(660, 0.06, 'triangle', 0.12, 880); },
    select() { this.tone(520, 0.05, 'triangle', 0.1, 700); },
    chargeFull() { this.tone(1320, 0.09, 'triangle', 0.1); this.tone(1760, 0.12, 'triangle', 0.08, null, 0.05); },
    perfect() { this.tone(988, 0.08, 'triangle', 0.14); this.tone(1480, 0.14, 'triangle', 0.14, null, 0.06); },
    // 타이밍: 내 퍼펙트(딱 맞은 소리가 한 겹 더), 상대의 퍼펙트, 어긋난 타구(둔탁하게)
    sweet(run) { this.tone(130, 0.12, 'sine', 0.4, 70); this.tone(1175 + Math.min(run || 0, 5) * 110, 0.1, 'triangle', 0.13); this.tone(1760 + Math.min(run || 0, 5) * 165, 0.16, 'triangle', 0.12, null, 0.05); },
    sweetFar() { this.tone(880, 0.1, 'triangle', 0.06); },
    mistime() { this.tone(150, 0.1, 'square', 0.05, 95); },
    pant() { this.noise(0.22, 0.07, 'bandpass', 900, 1.5, 0, 0.08); this.noise(0.22, 0.06, 'bandpass', 800, 1.5, 0.3, 0.08); },
    heart() { for (let i = 0; i < 3; i++) { this.tone(62, 0.12, 'sine', 0.4, 44, i * 0.62); this.tone(55, 0.14, 'sine', 0.3, 40, i * 0.62 + 0.17); } },
    // 관중의 술렁임: 0(평소) ~ 1(긴 랠리), -1 은 큰 포인트 직전의 숨죽임
    crowdLevel(k) {
      const g = this.crowdGain, c = this.ctx;
      if (!g || !c) return;
      const v = k < 0 ? 0.004 : 0.012 + 0.05 * MG.clamp(k, 0, 1);
      try { g.gain.setTargetAtTime(v, c.currentTime, 0.35); } catch (e) { /* noop */ }
    },
    fault() { this.tone(300, 0.14, 'square', 0.07); this.tone(220, 0.2, 'square', 0.07, null, 0.14); },
    out() { this.tone(520, 0.1, 'square', 0.06, 380); },
    // 필살기: 게이지가 가득 찼을 때, 쓸 때(내 것은 밝게, 상대 것은 낮게), 필살기가 실린 타구
    award() { [659, 784, 988, 1319, 1568].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.11, null, i * 0.07)); },
    gaugeFull() { [784, 1047, 1319, 1568].forEach((f, i) => this.tone(f, 0.12, 'triangle', 0.1, null, i * 0.05)); },
    special(mine) {
      if (mine) { this.tone(392, 0.4, 'sawtooth', 0.07, 1568); this.tone(1568, 0.3, 'triangle', 0.12, null, 0.3); }
      else { this.tone(330, 0.45, 'sawtooth', 0.07, 110); this.tone(147, 0.3, 'square', 0.05, null, 0.3); }
      this.noise(0.4, 0.1, 'bandpass', 2400, 1.4, 0, 0.2);
    },
    spHit() { this.noise(0.2, 0.3, 'bandpass', 900, 0.7); this.tone(120, 0.28, 'sine', 0.45, 48); this.tone(1976, 0.2, 'triangle', 0.07, null, 0.02); },
    // 스토리: 레벨 업, 코인, 대화 글자 소리
    levelUp() { [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.14, null, i * 0.08)); this.tone(1568, 0.4, 'triangle', 0.12, null, 0.42); },
    coin() { this.tone(1319, 0.06, 'square', 0.05); this.tone(1760, 0.16, 'square', 0.05, null, 0.06); },
    // 미니게임: 풍선이 터지는 소리, 상자에 금이 가거나 부서지는 소리
    pop(gold) { this.noise(0.07, 0.34, 'highpass', 1800, 0.7); this.tone(gold ? 1568 : 880, 0.09, 'triangle', 0.12, gold ? 2093 : 1320); },
    crack(broke) { this.noise(broke ? 0.26 : 0.12, broke ? 0.36 : 0.24, 'lowpass', broke ? 900 : 1400, 0.8); this.tone(broke ? 140 : 210, 0.12, 'square', 0.08, 80); },
    talk(me) { this.tone(me ? 620 : 470, 0.03, 'triangle', 0.035); },
    cheer(big) {
      const v = big ? 0.3 : 0.17;
      this.noise(big ? 2.4 : 1.5, v, 'bandpass', 1100, 0.6, 0, 0.25);
      this.noise(big ? 2.0 : 1.2, v * 0.6, 'bandpass', 2400, 0.8, 0.05, 0.3);
      // 박수
      const n = big ? 26 : 12;
      for (let i = 0; i < n; i++) this.noise(0.025, 0.07, 'bandpass', 1700 + Math.random() * 1500, 2, 0.1 + Math.random() * (big ? 1.8 : 1.0));
    },
    ooh() { this.noise(0.9, 0.1, 'bandpass', 500, 1.2, 0, 0.2); },
    // 느린 화면이 시작될 때: 가라앉는 소리와 관중의 탄성
    slowIn() {
      this.tone(520, 0.55, 'sine', 0.14, 120);
      this.noise(0.75, 0.12, 'lowpass', 480, 0.8, 0, 0.14);
      this.ooh();
    },
    // 느린 화면 속에서 공이 코트에 꽂히는 소리
    impact() {
      this.tone(130, 0.34, 'sine', 0.5, 46);
      this.noise(0.2, 0.28, 'lowpass', 320, 0.7);
      this.tone(1568, 0.3, 'triangle', 0.07, null, 0.03);
    },
    // 비디오 판독: 시작 신호와 다가가는 소리, 그리고 결과
    review() {
      for (let i = 0; i < 3; i++) this.tone(988, 0.06, 'square', 0.045, null, i * 0.12);
      this.tone(260, 0.95, 'sine', 0.06, 820, 0.36);
    },
    verdict(inb) {
      if (inb) { this.tone(784, 0.12, 'triangle', 0.16); this.tone(1175, 0.32, 'triangle', 0.16, null, 0.1); }
      else { this.tone(349, 0.16, 'square', 0.07); this.tone(233, 0.34, 'square', 0.07, null, 0.15); }
    },
    jingle(kind) {
      const seq = {
        win: [523, 659, 784], lose: [392, 330], game: [523, 659, 784, 1047],
        set: [523, 659, 784, 1047, 1319], match: [523, 659, 784, 1047, 784, 1047, 1319, 1568],
        start: [659, 784, 1047], sad: [392, 349, 294, 262],
      }[kind] || [523];
      const step = kind === 'match' ? 0.13 : 0.09;
      seq.forEach((f, i) => this.tone(f, 0.2, 'triangle', 0.16, null, i * step));
    },

    // 심판 음성
    say(text, flush) {
      if (!this.enabled || !this.voice || this.away) return;
      try {
        const ss = root.speechSynthesis;
        if (!ss || !root.SpeechSynthesisUtterance) return;
        const u = new root.SpeechSynthesisUtterance(text);
        u.lang = 'ko-KR'; u.rate = 1.08; u.pitch = 1.05; u.volume = 0.9;
        if (flush) ss.cancel();
        ss.speak(u);
      } catch (e) { /* 지원하지 않는 환경 */ }
    },
    stopVoice() {
      try { if (root.speechSynthesis) root.speechSynthesis.cancel(); } catch (e) { /* noop */ }
    },
  };

  MG.Audio = A;
})(typeof window !== 'undefined' ? window : globalThis);

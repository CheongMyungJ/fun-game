/* 별빛 방어선 — 소리. 음원 파일 없이 Web Audio로 합성합니다. */
(function (TD) {
  'use strict';

  const A = {
    ctx: null, master: null, sfxGain: null, musicGain: null, noise: null,
    sfxOn: true, musicOn: true, last: {}, timer: null, nextBar: 0, bar: 0,
  };

  function ensure() {
    if (A.ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      A.ctx = new AC();
    } catch (e) {
      return false;
    }
    A.master = A.ctx.createGain();
    A.master.gain.value = 0.8;
    A.master.connect(A.ctx.destination);
    A.sfxGain = A.ctx.createGain();
    A.sfxGain.gain.value = A.sfxOn ? 0.55 : 0;
    A.sfxGain.connect(A.master);
    A.musicGain = A.ctx.createGain();
    A.musicGain.gain.value = A.musicOn ? 0.2 : 0;
    A.musicGain.connect(A.master);
    const len = A.ctx.sampleRate;
    A.noise = A.ctx.createBuffer(1, len, A.ctx.sampleRate);
    const d = A.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }

  // 사용자 조작 직후에 호출해야 브라우저가 소리를 허용합니다
  A.unlock = function () {
    if (!ensure()) return;
    if (A.ctx.state === 'suspended') A.ctx.resume().catch(function () {});
    if (A.musicOn) startMusic();
  };

  function tone(o) {
    const c = A.ctx, t0 = c.currentTime + (o.at || 0);
    const osc = c.createOscillator(), g = c.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f, t0);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t0 + o.dur);
    const vol = o.vol == null ? 0.3 : o.vol;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + (o.attack || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    osc.connect(g);
    g.connect(o.out || A.sfxGain);
    osc.start(t0);
    osc.stop(t0 + o.dur + 0.03);
  }

  function noise(o) {
    const c = A.ctx, t0 = c.currentTime + (o.at || 0);
    const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = A.noise;
    src.loop = true;
    f.type = o.filter || 'lowpass';
    f.frequency.setValueAtTime(o.f || 1200, t0);
    if (o.to) f.frequency.exponentialRampToValueAtTime(Math.max(30, o.to), t0 + o.dur);
    f.Q.value = o.q || 0.7;
    const vol = o.vol == null ? 0.3 : o.vol;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + (o.attack || 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    src.connect(f);
    f.connect(g);
    g.connect(A.sfxGain);
    src.start(t0, Math.random() * 0.5);
    src.stop(t0 + o.dur + 0.03);
  }

  const SFX = {
    arrow: [0.05, function () { noise({ filter: 'bandpass', f: 3200, to: 1400, dur: 0.07, vol: 0.12, q: 1.5 }); tone({ type: 'triangle', f: 880, to: 520, dur: 0.06, vol: 0.05 }); }],
    sniper: [0.08, function () { noise({ filter: 'highpass', f: 1800, dur: 0.16, vol: 0.3 }); tone({ type: 'square', f: 240, to: 60, dur: 0.14, vol: 0.14 }); }],
    cannon: [0.08, function () { tone({ type: 'sine', f: 170, to: 45, dur: 0.22, vol: 0.4 }); noise({ f: 900, to: 200, dur: 0.14, vol: 0.2 }); }],
    boom: [0.07, function () { noise({ f: 1400, to: 90, dur: 0.38, vol: 0.34 }); tone({ type: 'sine', f: 110, to: 36, dur: 0.32, vol: 0.34 }); }],
    frost: [0.09, function () { tone({ type: 'sine', f: 1500, to: 2300, dur: 0.11, vol: 0.07 }); tone({ type: 'triangle', f: 2100, to: 1300, dur: 0.14, vol: 0.05, at: 0.03 }); }],
    zap: [0.07, function () { tone({ type: 'sawtooth', f: 1400, to: 160, dur: 0.13, vol: 0.11 }); noise({ filter: 'highpass', f: 3500, dur: 0.09, vol: 0.1 }); }],
    glob: [0.1, function () { tone({ type: 'sine', f: 260, to: 520, dur: 0.09, vol: 0.12 }); tone({ type: 'sine', f: 420, to: 180, dur: 0.1, vol: 0.08, at: 0.05 }); }],
    pop: [0.045, function () { tone({ type: 'sine', f: 520 + Math.random() * 240, to: 220, dur: 0.08, vol: 0.12 }); }],
    coin: [0.06, function () { tone({ type: 'square', f: 1250, dur: 0.05, vol: 0.05 }); tone({ type: 'square', f: 1660, dur: 0.09, vol: 0.05, at: 0.05 }); }],
    build: [0, function () { tone({ type: 'sine', f: 150, to: 70, dur: 0.12, vol: 0.3 }); noise({ f: 800, dur: 0.07, vol: 0.14 }); tone({ type: 'triangle', f: 520, to: 780, dur: 0.1, vol: 0.12, at: 0.06 }); }],
    upgrade: [0, function () { [523, 659, 784].forEach(function (f, i) { tone({ type: 'triangle', f: f, dur: 0.12, vol: 0.14, at: i * 0.07 }); }); }],
    spec: [0, function () { [523, 659, 784, 1047, 1319].forEach(function (f, i) { tone({ type: 'triangle', f: f, dur: 0.18, vol: 0.14, at: i * 0.07 }); }); noise({ filter: 'highpass', f: 5000, dur: 0.5, vol: 0.05, at: 0.2 }); }],
    sell: [0, function () { tone({ type: 'square', f: 1320, dur: 0.06, vol: 0.06 }); tone({ type: 'square', f: 990, dur: 0.06, vol: 0.06, at: 0.06 }); tone({ type: 'square', f: 660, dur: 0.1, vol: 0.06, at: 0.12 }); }],
    deny: [0.15, function () { tone({ type: 'square', f: 150, dur: 0.09, vol: 0.09 }); tone({ type: 'square', f: 120, dur: 0.12, vol: 0.09, at: 0.1 }); }],
    click: [0.03, function () { tone({ type: 'triangle', f: 700, to: 900, dur: 0.04, vol: 0.09 }); }],
    wave: [0, function () { tone({ type: 'sawtooth', f: 196, dur: 0.3, vol: 0.1, attack: 0.03 }); tone({ type: 'sawtooth', f: 294, dur: 0.5, vol: 0.12, at: 0.22, attack: 0.03 }); }],
    boss: [0, function () { tone({ type: 'sawtooth', f: 98, dur: 0.6, vol: 0.2, attack: 0.05 }); tone({ type: 'sawtooth', f: 92, dur: 0.9, vol: 0.2, at: 0.45, attack: 0.05 }); noise({ f: 300, dur: 1.2, vol: 0.1, attack: 0.3 }); }],
    clear: [0, function () { [659, 784, 988].forEach(function (f, i) { tone({ type: 'triangle', f: f, dur: 0.2, vol: 0.13, at: i * 0.09 }); }); }],
    leak: [0.1, function () { tone({ type: 'sawtooth', f: 320, to: 80, dur: 0.35, vol: 0.2 }); noise({ f: 500, dur: 0.2, vol: 0.14 }); }],
    heal: [0.3, function () { tone({ type: 'sine', f: 660, to: 990, dur: 0.18, vol: 0.05 }); }],
    enhOk: [0, function () { [784, 988, 1175, 1568].forEach(function (f, i) { tone({ type: 'triangle', f: f, dur: 0.14, vol: 0.14, at: i * 0.055 }); }); }],
    enhGreat: [0, function () { [784, 988, 1175, 1568, 1976, 2349].forEach(function (f, i) { tone({ type: 'triangle', f: f, dur: 0.22, vol: 0.15, at: i * 0.06 }); }); noise({ filter: 'highpass', f: 5000, dur: 0.6, vol: 0.06, at: 0.2 }); }],
    enhFail: [0, function () { tone({ type: 'sine', f: 230, to: 120, dur: 0.22, vol: 0.2 }); noise({ f: 500, dur: 0.12, vol: 0.1 }); }],
    enhDrop: [0, function () { [392, 311, 233].forEach(function (f, i) { tone({ type: 'sawtooth', f: f, dur: 0.18, vol: 0.1, at: i * 0.09 }); }); noise({ f: 700, to: 120, dur: 0.3, vol: 0.14 }); }],
    spit: [0.12, function () { tone({ type: 'sine', f: 520, to: 260, dur: 0.09, vol: 0.1 }); noise({ filter: 'bandpass', f: 1800, dur: 0.06, vol: 0.06, q: 2 }); }],
    thunk: [0.09, function () { tone({ type: 'triangle', f: 180, to: 90, dur: 0.08, vol: 0.16 }); }],
    crash: [0.1, function () { noise({ f: 1800, to: 120, dur: 0.45, vol: 0.3 }); tone({ type: 'sawtooth', f: 140, to: 50, dur: 0.35, vol: 0.16 }); }],
    fix: [0.05, function () { tone({ type: 'square', f: 1100, dur: 0.05, vol: 0.06 }); tone({ type: 'square', f: 1480, dur: 0.05, vol: 0.06, at: 0.07 }); tone({ type: 'triangle', f: 1760, dur: 0.14, vol: 0.1, at: 0.14 }); }],
    stomp: [0.2, function () { tone({ type: 'sine', f: 90, to: 32, dur: 0.4, vol: 0.45 }); noise({ f: 400, to: 80, dur: 0.3, vol: 0.2 }); }],
    gust: [0.12, function () { noise({ filter: 'bandpass', f: 500, to: 1900, dur: 0.38, vol: 0.2, attack: 0.08, q: 1.2 }); }],
    shield: [0.06, function () { tone({ type: 'sine', f: 1900, to: 2500, dur: 0.06, vol: 0.06 }); }],
    shieldBreak: [0.1, function () { tone({ type: 'triangle', f: 2400, to: 700, dur: 0.2, vol: 0.1 }); noise({ filter: 'highpass', f: 4000, dur: 0.15, vol: 0.08 }); }],
    ice: [0.08, function () { tone({ type: 'sine', f: 2600, to: 1700, dur: 0.12, vol: 0.06 }); noise({ filter: 'highpass', f: 5500, dur: 0.1, vol: 0.06 }); }],
    discharge: [0.08, function () { tone({ type: 'square', f: 900, to: 220, dur: 0.1, vol: 0.07 }); }],
    relic: [0, function () { [392, 523, 659, 784, 1047].forEach(function (f, i) { tone({ type: 'sine', f: f, dur: 0.4, vol: 0.12, at: i * 0.06 }); }); }],
    meteor: [0, function () { noise({ filter: 'bandpass', f: 400, to: 2600, dur: 0.65, vol: 0.2, attack: 0.3, q: 2 }); }],
    freeze: [0, function () { [2093, 1568, 2637, 1976].forEach(function (f, i) { tone({ type: 'sine', f: f, dur: 0.5, vol: 0.07, at: i * 0.05 }); }); noise({ filter: 'highpass', f: 6000, dur: 0.6, vol: 0.08 }); }],
    victory: [0, function () { [523, 659, 784, 1047, 784, 1047, 1319].forEach(function (f, i) { tone({ type: 'triangle', f: f, dur: 0.3, vol: 0.16, at: i * 0.13 }); }); }],
    defeat: [0, function () { [392, 349, 311, 262, 196].forEach(function (f, i) { tone({ type: 'sawtooth', f: f, dur: 0.4, vol: 0.1, at: i * 0.2 }); }); }],
  };

  A.play = function (name) {
    if (!A.sfxOn || !A.ctx || A.ctx.state !== 'running') return;
    const s = SFX[name];
    if (!s) return;
    const now = A.ctx.currentTime;
    if (s[0] && A.last[name] && now - A.last[name] < s[0]) return;
    A.last[name] = now;
    try { s[1](); } catch (e) { /* 소리는 실패해도 게임에 지장 없음 */ }
  };

  /* ----- 배경 음악: 느린 화음 위에 5음계 가락 ----- */
  const CHORDS = [
    [146.83, 220.0, 261.63, 329.63], // Dm9
    [116.54, 174.61, 220.0, 293.66], // Bbmaj7
    [174.61, 261.63, 329.63, 392.0], // Fmaj7
    [130.81, 196.0, 246.94, 329.63], // Cmaj7
  ];
  const SCALE = [587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];
  const BAR = 4.8;

  function scheduleBar(t0, idx) {
    const c = A.ctx, chord = CHORDS[idx % CHORDS.length];
    chord.forEach(function (f, i) {
      const osc = c.createOscillator(), g = c.createGain();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.value = f;
      osc.detune.value = (i - 1.5) * 4;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(i === 0 ? 0.3 : 0.12, t0 + 1.2);
      g.gain.linearRampToValueAtTime(0.0001, t0 + BAR + 0.6);
      osc.connect(g);
      g.connect(A.musicGain);
      osc.start(t0);
      osc.stop(t0 + BAR + 0.7);
    });
    for (let k = 0; k < 8; k++) {
      if (Math.random() < 0.42) continue;
      const f = SCALE[Math.floor(Math.random() * SCALE.length)] * (Math.random() < 0.25 ? 0.5 : 1);
      tone({ type: 'sine', f: f, dur: 0.9, vol: 0.16, at: t0 - c.currentTime + k * (BAR / 8), attack: 0.01, out: A.musicGain });
    }
  }

  function startMusic() {
    if (A.timer || !A.ctx) return;
    A.nextBar = A.ctx.currentTime + 0.1;
    A.timer = setInterval(function () {
      if (!A.ctx || A.ctx.state !== 'running') return;
      if (A.nextBar < A.ctx.currentTime) A.nextBar = A.ctx.currentTime + 0.05;
      while (A.nextBar < A.ctx.currentTime + 1.0) {
        scheduleBar(A.nextBar, A.bar++);
        A.nextBar += BAR;
      }
    }, 400);
  }

  function stopMusic() {
    if (A.timer) { clearInterval(A.timer); A.timer = null; }
  }

  A.setSfx = function (on) {
    A.sfxOn = on;
    if (A.sfxGain) A.sfxGain.gain.value = on ? 0.55 : 0;
  };
  A.setMusic = function (on) {
    A.musicOn = on;
    if (A.musicGain) A.musicGain.gain.setTargetAtTime(on ? 0.2 : 0, A.ctx.currentTime, 0.2);
    if (on && A.ctx) startMusic(); else if (!on) stopMusic();
  };

  // 게임 이벤트를 효과음으로
  A.handleEvents = function (events) {
    if (!A.sfxOn || !A.ctx) return;
    for (let i = 0; i < events.length; i++) {
      const e = events[i];
      switch (e.type) {
        case 'shot':
          if (e.kind === 'bolt') A.play('arrow');
          else if (e.kind === 'beam') A.play('sniper');
          else if (e.kind === 'shell' || e.kind === 'mortar') A.play('cannon');
          else if (e.kind === 'frost') A.play('frost');
          else if (e.kind === 'chain') A.play('zap');
          else if (e.kind === 'glob') A.play('glob');
          else if (e.kind === 'gust' || e.kind === 'vortex') A.play('gust');
          break;
        case 'shieldHit': A.play(e.left ? 'shield' : 'shieldBreak'); break;
        case 'freeze': case 'shatter': A.play('ice'); break;
        case 'discharge': A.play('discharge'); break;
        case 'income': A.play('coin'); break;
        case 'spit': A.play('spit'); break;
        case 'towerHit': A.play('thunk'); break;
        case 'towerBreak': A.play('crash'); break;
        case 'repair': if (!e.free) A.play('fix'); break;
        case 'stomp': A.play('stomp'); break;
        case 'dud': A.play('ice'); break;
        case 'enhance': A.play(e.result === 'great' ? 'enhGreat' : e.result === 'success' ? 'enhOk' : e.result === 'drop' ? 'enhDrop' : 'enhFail'); break;
        case 'explode': A.play('boom'); break;
        case 'kill': A.play(e.boss ? 'boom' : 'pop'); if (e.boss) A.play('coin'); break;
        case 'leak': A.play('leak'); break;
        case 'heal': A.play('heal'); break;
        case 'build': A.play('build'); break;
        case 'upgrade': A.play('upgrade'); break;
        case 'spec': A.play('spec'); break;
        case 'sell': A.play('sell'); break;
        case 'waveStart': A.play(e.boss ? 'boss' : 'wave'); break;
        case 'waveRush': A.play('boss'); break;
        case 'waveClear': A.play('clear'); break;
        case 'relic': A.play('relic'); break;
        case 'meteorCast': A.play('meteor'); break;
        case 'meteorHit': A.play('boom'); break;
        case 'freezeCast': A.play('freeze'); break;
        case 'victory': A.play('victory'); break;
        case 'defeat': A.play('defeat'); break;
      }
    }
  };

  TD.audio = A;
})(globalThis.TD = globalThis.TD || {});

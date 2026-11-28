/* 룰렛 디펜스 — 효과음. 파일 없이 WebAudio로 그때그때 합성한다.
 * 전투 쪽(sim.js)은 소리 이름만 쌓아 두고, 화면 루프가 꺼내서 RD.sfx.play로 재생한다. */
(function (root) {
  'use strict';
  const RD = root.RD;
  const AC = root.AudioContext || root.webkitAudioContext;
  let ctx = null, master = null, noiseBuf = null;
  let on = true;
  try { if (root.localStorage.getItem('rd_sound') === '0') on = false; } catch (e) { /* 저장소를 못 쓰면 기본값 */ }

  function ensure() {
    if (!AC) return null;
    if (!ctx) {
      try { ctx = new AC(); } catch (e) { return null; }
      master = ctx.createGain(); master.gain.value = 0.3;
      const comp = ctx.createDynamicsCompressor();
      master.connect(comp); comp.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const ch = noiseBuf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  /* 한 음: f0에서 f1로 미끄러진다. at = 시작 지연(초) */
  function tone(type, f0, f1, dur, vol, at) {
    const t = ctx.currentTime + (at || 0);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.012, dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }
  /* 잡음: 필터 주파수가 f0에서 f1로 움직인다 */
  function noise(ftype, f0, f1, dur, vol, at, q) {
    const t = ctx.currentTime + (at || 0);
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf; src.loop = true;
    f.type = ftype; f.Q.value = q || 0.8;
    f.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.01, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02);
  }

  /* 이름 → [같은 소리 사이 최소 간격(ms), 합성 함수] */
  const DEF = {
    // 전투
    slash: [70, () => noise('highpass', 2200, 6000, 0.07, 0.16)],
    thrust: [70, () => { noise('bandpass', 1800, 3600, 0.06, 0.16); tone('triangle', 520, 300, 0.05, 0.05); }],
    bow: [60, () => { tone('triangle', 640, 280, 0.08, 0.1); noise('highpass', 3000, 5000, 0.03, 0.06); }],
    note: [140, () => tone('sine', 880, 990, 0.12, 0.07)],
    cast: [90, () => tone('sine', 380, 920, 0.15, 0.09)],
    burst: [90, () => { noise('lowpass', 1100, 220, 0.2, 0.22); tone('sine', 190, 70, 0.2, 0.16); }],
    boom: [110, () => { noise('lowpass', 700, 70, 0.5, 0.5); tone('sine', 130, 38, 0.45, 0.4); }],
    bite: [90, () => noise('bandpass', 700, 400, 0.05, 0.1, 0, 2)],
    smash: [150, () => { noise('lowpass', 520, 90, 0.2, 0.38); tone('sine', 95, 45, 0.2, 0.3); }],
    kill: [55, () => tone('square', 320, 130, 0.08, 0.045)],
    bossdown: [500, () => { noise('lowpass', 800, 60, 0.9, 0.5); [392, 330, 262, 196].forEach((f, i) => tone('sawtooth', f, f * 0.97, 0.3, 0.12, i * 0.14)); }],
    down: [200, () => tone('sawtooth', 300, 85, 0.32, 0.13)],
    heal: [130, () => { tone('sine', 660, 660, 0.12, 0.07); tone('sine', 990, 990, 0.16, 0.06, 0.07); }],
    leak: [250, () => { tone('square', 233, 233, 0.13, 0.12); tone('square', 175, 175, 0.2, 0.12, 0.14); noise('lowpass', 300, 80, 0.3, 0.3); }],
    crash: [200, () => { noise('lowpass', 1400, 200, 0.32, 0.36); noise('highpass', 2500, 1500, 0.1, 0.1); }],
    warn: [300, () => { tone('triangle', 880, 880, 0.07, 0.09); tone('triangle', 880, 880, 0.07, 0.09, 0.11); }],
    quake: [300, () => { noise('lowpass', 220, 45, 0.7, 0.6); tone('sine', 62, 30, 0.6, 0.45); }],
    roar: [600, () => { tone('sawtooth', 150, 62, 0.8, 0.22); tone('sawtooth', 156, 66, 0.8, 0.16); noise('bandpass', 400, 180, 0.7, 0.2); }],
    fire: [180, () => noise('bandpass', 500, 1700, 0.45, 0.18, 0, 0.5)],
    // 지휘관 스킬
    volley: [300, () => { for (let i = 0; i < 7; i++) noise('highpass', 2600, 5200, 0.05, 0.1, i * 0.07 + Math.random() * 0.03); }],
    thunder: [300, () => { noise('highpass', 3000, 800, 0.08, 0.5); noise('lowpass', 420, 50, 0.9, 0.55, 0.03); }],
    frost: [300, () => { tone('sine', 1900, 900, 0.35, 0.08); noise('highpass', 5000, 7000, 0.3, 0.07); }],
    horn: [400, () => { tone('sawtooth', 196, 200, 0.55, 0.14); tone('sawtooth', 294, 300, 0.5, 0.1, 0.06); }],
    stasis: [400, () => { tone('sine', 1300, 180, 0.55, 0.13); tone('sine', 1950, 270, 0.55, 0.06); }],
    // 화면
    click: [40, () => tone('sine', 900, 700, 0.03, 0.05)],
    coin: [80, () => { tone('sine', 1320, 1320, 0.06, 0.08); tone('sine', 1760, 1760, 0.12, 0.08, 0.06); }],
    up: [120, () => [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, 0.12, 0.09, i * 0.06))],
    place: [60, () => { tone('sine', 210, 120, 0.07, 0.14); noise('lowpass', 900, 300, 0.05, 0.08); }],
    deny: [150, () => tone('square', 165, 150, 0.13, 0.06)],
    tick: [25, () => noise('highpass', 3500, 3500, 0.015, 0.09)],
    land: [200, () => { tone('triangle', 660, 660, 0.1, 0.1); tone('triangle', 990, 990, 0.2, 0.1, 0.09); }],
    wave: [500, () => { tone('sawtooth', 147, 150, 0.5, 0.12); tone('sawtooth', 220, 224, 0.6, 0.12, 0.18); }],
    clear: [500, () => [523, 659, 784].forEach((f, i) => tone('triangle', f, f, 0.16, 0.1, i * 0.09))],
    win: [1000, () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone('triangle', f, f, i === 4 ? 0.6 : 0.18, 0.12, i * 0.13))],
    lose: [1000, () => [392, 349, 311, 233].forEach((f, i) => tone('sawtooth', f, f * 0.98, i === 3 ? 0.7 : 0.25, 0.1, i * 0.2))],
  };
  const last = {};
  let burst = 0, burstAt = 0;

  const sfx = {
    get on() { return on; },
    /* 첫 클릭 때 불러서 브라우저의 자동 재생 제한을 푼다 */
    unlock() { if (on) ensure(); },
    toggle() {
      on = !on;
      try { root.localStorage.setItem('rd_sound', on ? '1' : '0'); } catch (e) { /* 무시 */ }
      if (on) { ensure(); sfx.play('click'); }
      return on;
    },
    play(name) {
      const d = DEF[name];
      if (!on || !d || !ensure() || ctx.state !== 'running') return;
      const now = root.performance.now();
      if (now - (last[name] || 0) < d[0]) return;
      if (now - burstAt > 100) { burstAt = now; burst = 0; }
      if (++burst > 7) return; // 한꺼번에 너무 많이 울리지 않게
      last[name] = now;
      try { d[1](); } catch (e) { /* 소리 때문에 게임이 멈추면 안 된다 */ }
    },
    /* 점검용: 모든 소리를 한 번씩 합성해 보고, 실패한 이름을 돌려준다 */
    selfTest() {
      if (!ensure()) return ['AudioContext 없음'];
      return Object.keys(DEF).filter((name) => { try { DEF[name][1](); return false; } catch (e) { return true; } });
    },
    /* 룰렛이 도는 동안 점점 느려지는 딸깍 소리 */
    spin(dur) {
      let t = 0, gap = 45;
      while (t < dur * 1000) { root.setTimeout(() => sfx.play('tick'), t); t += gap; gap *= 1.09; }
    },
  };
  RD.sfx = sfx;
})(window);

/* ================= 소리 ================= */
/* 배경음과 효과음은 전부 WebAudio 합성이다. 가락은 이 게임을 위해 새로 지었다.
   낮은 굿거리장단(12/8) 위의 밝은 가락, 밤은 같은 음들을 느리고 낮게 쓴다. */
const Snd = (function () {
  const AC = window.AudioContext || window.webkitAudioContext;
  let ac = null, G = null, muted = false, mood = 'day', cur = 'day', idx = 0, next = 0;
  try { muted = localStorage.getItem('hmr-mute') === '1'; } catch (e) { muted = false; }
  const NOTE = {};
  ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'].forEach((n, i) => {
    for (let o = 1; o <= 6; o++) NOTE[n + o] = 440 * Math.pow(2, (i - 9 + (o - 4) * 12) / 12);
  });
  function parse(str) {
    const ev = []; let t = 0;
    str.split(/\s+/).forEach((tok) => {
      if (!tok || tok === '|') return;
      const q = tok.split(':'), dur = +q[1];
      if (q[0] !== '-') ev.push({ t: t, dur: dur, f: NOTE[q[0]] });
      t += dur;
    });
    return { ev: ev, len: t };
  }
  /* 가야금 자리: 마디마다 깔리는 뜯는 소리. [여덟째 박 위치, 음] */
  const PL = {
    A: [[0, 'Ab2'], [3, 'Eb3'], [6, 'Ab3'], [8, 'C4'], [9, 'Eb3'], [11, 'Ab3']],
    F: [[0, 'F2'], [3, 'C3'], [6, 'F3'], [8, 'Ab3'], [9, 'C3'], [11, 'F3']],
    E: [[0, 'Eb2'], [3, 'Bb2'], [6, 'Eb3'], [8, 'Bb3'], [9, 'Bb2'], [11, 'Eb3']],
    f: [[0, 'F2'], [6, 'C3'], [9, 'F3']],
    c: [[0, 'C3'], [6, 'Eb3'], [9, 'C3']],
    b: [[0, 'Bb2'], [6, 'F3'], [9, 'Bb2']]
  };
  const TUNES = {
    day: {
      step: 0.3, bars: 'AAFAAFEAEFEEAAFA', leadGain: 0.2, breath: 0.035, vib: 13,
      lead: parse(
        'Bb4:2 C5:1 Bb4:2 Ab4:1 F4:2 Ab4:1 Bb4:3 | C5:2 Eb5:1 C5:2 Bb4:1 Ab4:2 Bb4:1 Ab4:3 | ' +
        'F4:2 Ab4:1 Bb4:2 C5:1 Eb5:3 C5:2 Bb4:1 | Ab4:2 F4:1 Eb4:2 F4:1 Ab4:6 | ' +
        'Bb4:2 C5:1 Bb4:2 Ab4:1 F4:2 Ab4:1 Bb4:3 | C5:2 Eb5:1 F5:2 Eb5:1 C5:2 Bb4:1 C5:3 | ' +
        'Eb5:3 C5:2 Bb4:1 Ab4:2 Bb4:1 C5:2 Bb4:1 | Ab4:2 F4:1 Ab4:2 Bb4:1 Ab4:6 | ' +
        'Eb5:3 F5:2 Eb5:1 C5:3 Eb5:2 C5:1 | Bb4:3 C5:2 Bb4:1 Ab4:2 F4:1 Ab4:3 | ' +
        'Eb5:2 F5:1 Ab5:3 F5:2 Eb5:1 C5:3 | Bb4:2 C5:1 Eb5:2 C5:1 Bb4:6 | ' +
        'Bb4:2 C5:1 Bb4:2 Ab4:1 F4:2 Ab4:1 Bb4:3 | C5:2 Eb5:1 C5:2 Bb4:1 Ab4:2 F4:1 Eb4:3 | ' +
        'F4:2 Ab4:1 Bb4:2 Ab4:1 F4:2 Eb4:1 F4:3 | Ab4:2 Bb4:1 C5:2 Bb4:1 Ab4:6'),
      /* 굿거리: 덩 기덕 쿵 더러러러 쿵 기덕 쿵 더러러러 */
      drum: [[0, 'dung', 1], [2, 'deok', 0.8], [3, 'kung', 0.8], [4, 'tap', 0.5], [5, 'tap', 0.3], [6, 'kung', 0.9], [8, 'deok', 0.8], [9, 'kung', 0.8], [10, 'tap', 0.5], [11, 'tap', 0.3]]
    },
    night: {
      step: 0.42, bars: 'fffcfbff', leadGain: 0.17, breath: 0.07, vib: 26, crickets: true,
      lead: parse(
        'F4:6 Ab4:3 F4:3 | C5:4 Bb4:2 Ab4:6 | F4:3 Eb4:3 F4:6 | -:3 C4:3 Eb4:2 F4:4 | ' +
        'C5:6 Eb5:3 C5:3 | Bb4:2 C5:1 Bb4:3 Ab4:3 F4:3 | Ab4:3 Bb4:3 C5:3 Ab4:3 | F4:9 -:3'),
      drum: [[0, 'kung', 0.5], [6, 'tap', 0.25]]
    },
    /* 굴: 낮고 느린 퉁소 가락과 드문 북 */
    cave: {
      step: 0.5, bars: 'ffcfbfff', leadGain: 0.16, breath: 0.09, vib: 30,
      lead: parse('F3:6 -:6 | Ab3:4 F3:2 -:6 | C4:6 Bb3:3 Ab3:3 | F3:9 -:3 | Eb3:6 -:6 | F3:3 Ab3:3 Bb3:6 | Ab3:6 F3:6 | -:12'),
      drum: [[0, 'kung', 0.4]]
    },
    /* 누렁들: 자진모리처럼 빠르고 밝게 */
    field: {
      step: 0.24, bars: 'AAFAAEEA', leadGain: 0.19, breath: 0.03, vib: 11,
      lead: parse(
        'Eb5:2 C5:1 Eb5:2 F5:1 Eb5:3 C5:3 | Bb4:2 C5:1 Eb5:2 C5:1 Bb4:3 Ab4:3 | F4:2 Ab4:1 Bb4:2 C5:1 Bb4:2 Ab4:1 F4:3 | Ab4:3 Bb4:3 Ab4:6 | ' +
        'Eb5:2 C5:1 Eb5:2 F5:1 Eb5:3 C5:3 | Bb4:2 C5:1 Eb5:2 F5:1 Ab5:3 F5:3 | Eb5:2 C5:1 Bb4:2 C5:1 Eb5:3 C5:3 | Bb4:3 Ab4:3 Ab4:6'),
      drum: [[0, 'dung', 1], [2, 'deok', 0.8], [3, 'kung', 0.8], [4, 'tap', 0.5], [5, 'tap', 0.3], [6, 'kung', 0.9], [8, 'deok', 0.8], [9, 'kung', 0.8], [10, 'tap', 0.5], [11, 'tap', 0.3]]
    },
    /* 범바위골: 눈 덮인 산의 느리고 맑은 가락 */
    snow: {
      step: 0.34, bars: 'fcfbfcbf', leadGain: 0.18, breath: 0.06, vib: 20,
      lead: parse('C5:3 Ab4:3 F4:6 | Eb4:3 F4:3 Ab4:3 C5:3 | Bb4:2 Ab4:1 F4:3 Ab4:6 | F4:3 Eb4:3 Bb3:6 | C5:3 Eb5:3 F5:6 | Eb5:2 C5:1 Bb4:3 C5:3 Ab4:3 | Bb4:3 Ab4:3 F4:3 Eb4:3 | F4:9 -:3'),
      drum: [[0, 'kung', 0.6], [6, 'deok', 0.4], [9, 'tap', 0.3]]
    },
    /* 달맞이 언덕: 달빛 아래 느린 가락과 풀벌레 */
    moon: {
      step: 0.36, bars: 'fbfcfbcf', leadGain: 0.17, breath: 0.07, vib: 24, crickets: true,
      lead: parse('Ab4:6 C5:6 | Bb4:3 Ab4:3 F4:6 | Ab4:3 Bb4:3 C5:3 Eb5:3 | C5:9 -:3 | F5:6 Eb5:3 C5:3 | Bb4:3 C5:3 Ab4:6 | F4:3 Ab4:3 Bb4:3 Ab4:3 | F4:9 -:3'),
      drum: [[0, 'kung', 0.45], [6, 'tap', 0.25]]
    },
    /* 미르못: 빗방울처럼 흘러내리는 가락 */
    rain: {
      step: 0.3, bars: 'cfcbcfbf', leadGain: 0.17, breath: 0.05, vib: 16,
      lead: parse('Eb4:2 F4:1 Ab4:3 F4:3 Eb4:3 | C4:3 Eb4:3 F4:6 | Ab4:2 Bb4:1 C5:3 Bb4:3 Ab4:3 | F4:6 Eb4:6 | C5:3 Bb4:3 Ab4:3 F4:3 | Eb4:3 F4:3 Ab4:6 | Bb4:2 Ab4:1 F4:3 Eb4:3 C4:3 | F4:9 -:3'),
      drum: [[0, 'kung', 0.5], [3, 'tap', 0.2], [6, 'tap', 0.3], [9, 'tap', 0.2]]
    },
    /* 바람벌: 말달리듯 빠른 가락 */
    wind: {
      step: 0.22, bars: 'AFAEAFEA', leadGain: 0.19, breath: 0.03, vib: 10,
      lead: parse('C5:2 Eb5:1 F5:3 Eb5:2 C5:1 Bb4:3 | Ab4:2 Bb4:1 C5:3 Bb4:2 Ab4:1 F4:3 | Eb5:3 F5:2 Ab5:1 F5:3 Eb5:3 | C5:2 Bb4:1 Ab4:2 Bb4:1 C5:6 | F5:2 Eb5:1 C5:3 Eb5:2 C5:1 Bb4:3 | Ab4:3 F4:3 Ab4:2 Bb4:1 C5:3 | Eb5:2 C5:1 Bb4:2 Ab4:1 F4:3 Ab4:3 | Ab4:9 -:3'),
      drum: [[0, 'dung', 1], [2, 'deok', 0.8], [3, 'kung', 0.8], [4, 'tap', 0.5], [5, 'tap', 0.3], [6, 'kung', 0.9], [8, 'deok', 0.8], [9, 'kung', 0.8], [10, 'tap', 0.5], [11, 'tap', 0.3]]
    },
    /* 구렁늪: 낮게 깔리는 느린 가락 */
    swamp: {
      step: 0.46, bars: 'fbfcbfcf', leadGain: 0.16, breath: 0.09, vib: 28,
      lead: parse('F3:6 Ab3:6 | Bb3:4 Ab3:2 F3:6 | -:3 C4:3 Bb3:3 Ab3:3 | Eb3:9 -:3 | Bb3:6 C4:6 | Ab3:3 F3:3 Eb3:6 | C4:4 Bb3:2 Ab3:6 | F3:9 -:3'),
      drum: [[0, 'kung', 0.4], [9, 'tap', 0.2]]
    },
    /* 새벽재: 동틀 녘처럼 차츰 오르는 가락 */
    dawn: {
      step: 0.34, bars: 'fcbfcbcf', leadGain: 0.18, breath: 0.06, vib: 18,
      lead: parse('F4:3 Ab4:3 C5:6 | Eb5:3 C5:3 Bb4:6 | Ab4:2 Bb4:1 C5:3 Eb5:6 | F5:9 -:3 | Eb5:3 F5:3 Ab5:6 | F5:3 Eb5:3 C5:6 | Bb4:3 C5:3 Eb5:3 C5:3 | Ab4:9 -:3'),
      drum: [[0, 'kung', 0.5], [6, 'deok', 0.35], [9, 'tap', 0.25]]
    },
    /* 복고개: 장터처럼 떠들썩한 가락 */
    market: {
      step: 0.21, bars: 'AAFAEEFA', leadGain: 0.19, breath: 0.03, vib: 9,
      lead: parse('Ab4:1 C5:1 Eb5:1 C5:1 Eb5:1 F5:1 Eb5:3 C5:3 | Bb4:1 C5:1 Eb5:1 C5:1 Bb4:1 Ab4:1 F4:3 Ab4:3 | C5:2 Eb5:1 F5:2 Ab5:1 F5:3 Eb5:3 | C5:3 Bb4:3 Ab4:6 | Eb5:1 F5:1 Ab5:1 F5:1 Eb5:1 C5:1 Bb4:3 C5:3 | Eb5:2 C5:1 Bb4:2 Ab4:1 Bb4:3 C5:3 | F4:1 Ab4:1 Bb4:1 C5:1 Eb5:1 F5:1 Eb5:3 C5:3 | Ab4:9 -:3'),
      drum: [[0, 'dung', 1], [2, 'deok', 0.8], [3, 'kung', 0.8], [4, 'tap', 0.5], [5, 'tap', 0.3], [6, 'kung', 0.9], [8, 'deok', 0.8], [9, 'kung', 0.8], [10, 'tap', 0.5], [11, 'tap', 0.3]]
    },
    /* 지킴이와 겨룰 때: 몰아치는 북과 짧게 끊는 가락 */
    boss: {
      step: 0.2, bars: 'ffcf', leadGain: 0.18, breath: 0.03, vib: 8,
      lead: parse('F4:1 F4:1 Ab4:1 F4:1 C5:2 Bb4:1 Ab4:1 F4:1 Eb4:1 F4:2 | F4:1 F4:1 Ab4:1 F4:1 C5:2 Eb5:2 C5:1 Bb4:1 Ab4:2 | C5:1 C5:1 Eb5:1 C5:1 F5:2 Eb5:1 C5:1 Bb4:1 Ab4:1 Bb4:2 | F4:2 Ab4:1 Bb4:2 C5:1 Ab4:2 F4:4'),
      drum: [[0, 'dung', 1], [2, 'tap', 0.5], [3, 'kung', 0.8], [4, 'tap', 0.4], [6, 'dung', 1], [8, 'tap', 0.5], [9, 'kung', 0.8], [10, 'deok', 0.7], [11, 'tap', 0.5]]
    }
  };
  Object.keys(TUNES).forEach((k) => {
    const t = TUNES[k];
    if (t.lead.len !== t.bars.length * 12) console.warn('가락 길이 오류', k, t.lead.len);
    t.byStep = {}; t.lead.ev.forEach((e) => { t.byStep[e.t] = e; });
  });

  const nz = new WeakMap();
  function noiseBuf(c) {
    let b = nz.get(c);
    if (!b) { b = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; nz.set(c, b); }
    return b;
  }
  function graph(c) {
    const m = c.createGain(), comp = c.createDynamicsCompressor(), mus = c.createGain(), sfx = c.createGain(), rev = c.createConvolver(), rg = c.createGain();
    const len = Math.floor(c.sampleRate * 1.8), ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    rev.buffer = ir;
    mus.gain.value = 0.7; sfx.gain.value = 0.8; rg.gain.value = 0.28; m.gain.value = 0.95;
    mus.connect(m); sfx.connect(m); rev.connect(rg); rg.connect(m); m.connect(comp); comp.connect(c.destination);
    return { m: m, mus: mus, sfx: sfx, rev: rev };
  }
  function env(g, t, a, peak, dur, rel) {
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.setValueAtTime(peak, t + Math.max(a, dur - rel)); g.gain.linearRampToValueAtTime(0.0001, t + dur);
  }
  /* 대금 흉내: 아래에서 밀어 올리는 첫머리, 긴 음에서 깊어지는 떨림, 옅은 숨소리 */
  function flute(c, g0, t, f, dur, tune) {
    const o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), g2 = c.createGain();
    o.type = 'sine'; o2.type = 'triangle';
    const bend = dur > 0.5 ? 0.955 : 0.985;
    o.frequency.setValueAtTime(f * bend, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.07);
    o2.frequency.setValueAtTime(f * 2 * bend, t); o2.frequency.exponentialRampToValueAtTime(f * 2, t + 0.07);
    if (dur > 0.7) {
      const l = c.createOscillator(), lg = c.createGain();
      l.frequency.value = 5.3; lg.gain.setValueAtTime(0, t); lg.gain.setValueAtTime(0, t + 0.15); lg.gain.linearRampToValueAtTime(tune.vib, t + Math.min(dur, 0.75));
      l.connect(lg); lg.connect(o.detune); lg.connect(o2.detune); l.start(t); l.stop(t + dur + 0.1);
    }
    env(g, t, 0.05, tune.leadGain, dur * 0.96, 0.09);
    g2.gain.value = 0.12;
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(g0.mus); g.connect(g0.rev);
    const n = c.createBufferSource(), bp = c.createBiquadFilter(), ng = c.createGain();
    n.buffer = noiseBuf(c); n.loop = true; bp.type = 'bandpass'; bp.frequency.value = f * 2; bp.Q.value = 1.5;
    env(ng, t, 0.03, tune.breath, dur * 0.96, 0.1);
    n.connect(bp); bp.connect(ng); ng.connect(g0.mus);
    const end = t + dur + 0.05;
    o.start(t); o2.start(t); n.start(t); o.stop(end); o2.stop(end); n.stop(end);
  }
  function pluck(c, g0, t, f, vol) {
    const o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), g2 = c.createGain(), lp = c.createBiquadFilter();
    o.type = 'triangle'; o2.type = 'sawtooth';
    o.frequency.setValueAtTime(f * 1.012, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.05); o2.frequency.value = f;
    g2.gain.value = 0.25;
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(2600, t); lp.frequency.exponentialRampToValueAtTime(500, t + 0.5);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0008, t + 1.3);
    o.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(g); g.connect(g0.mus); g.connect(g0.rev);
    o.start(t); o2.start(t); o.stop(t + 1.35); o2.stop(t + 1.35);
  }
  function kung(c, out, t, vol) {
    const o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(118, t); o.frequency.exponentialRampToValueAtTime(58, t + 0.14);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.32);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.35);
  }
  function deok(c, out, t, vol) {
    const n = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain();
    n.buffer = noiseBuf(c); bp.type = 'bandpass'; bp.frequency.value = 1900; bp.Q.value = 1.4;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.07);
    n.connect(bp); bp.connect(g); g.connect(out); n.start(t, Math.random() * 0.5, 0.1);
    const o = c.createOscillator(), og = c.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(460, t); o.frequency.exponentialRampToValueAtTime(300, t + 0.05);
    og.gain.setValueAtTime(vol * 0.5, t); og.gain.exponentialRampToValueAtTime(0.0008, t + 0.06);
    o.connect(og); og.connect(out); o.start(t); o.stop(t + 0.08);
  }
  function chirp(c, out, t) {
    const o = c.createOscillator(), g = c.createGain();
    o.frequency.value = 4300;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.012, t + 0.01); g.gain.linearRampToValueAtTime(0.0001, t + 0.05);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.06);
  }
  function playStep(c, g0, tune, i, t) {
    const bar = Math.floor(i / 12), s = i % 12, e = tune.byStep[i];
    if (e) flute(c, g0, t, e.f, e.dur * tune.step, tune);
    PL[tune.bars[bar]].forEach((q) => { if (q[0] === s) pluck(c, g0, t, NOTE[q[1]], s === 0 ? 0.2 : 0.12); });
    tune.drum.forEach((d) => {
      if (d[0] !== s) return;
      const v = d[2] * 0.22;
      if (d[1] === 'dung') { kung(c, g0.mus, t, v); deok(c, g0.mus, t, v * 0.7); }
      else if (d[1] === 'kung') kung(c, g0.mus, t, v);
      else if (d[1] === 'deok') { if (t > 0.08) deok(c, g0.mus, t - 0.07, v * 0.4); deok(c, g0.mus, t, v); }
      else deok(c, g0.mus, t, v * 0.6);
    });
    if (tune.crickets && (s === 4 || s === 10) && (bar + s) % 3 !== 0) for (let k = 0; k < 3; k++) chirp(c, g0.mus, t + k * 0.09);
  }
  function ensure() { if (ac || !AC) return; ac = new AC(); G = graph(ac); G.m.gain.value = muted ? 0 : 0.95; }
  function resume() { ensure(); if (ac && ac.state !== 'running') ac.resume(); }
  function suspend() { if (ac && ac.state === 'running') ac.suspend(); }
  function tick() {
    if (!ac || muted || ac.state !== 'running') return;
    const now = ac.currentTime;
    if (next < now) next = now + 0.06;
    while (next < now + 0.3) {
      if (idx % 12 === 0 && cur !== mood) { cur = mood; idx = 0; }
      const tune = TUNES[cur];
      playStep(ac, G, tune, idx, next);
      next += tune.step; idx = (idx + 1) % tune.lead.len;
    }
  }
  function tone(type, f0, f1, dur, vol, delay) {
    const t = ac.currentTime + (delay || 0), o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(G.sfx); o.start(t); o.stop(t + dur + 0.02);
  }
  function hiss(f0, f1, dur, vol, q, delay) {
    const t = ac.currentTime + (delay || 0), n = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain();
    n.buffer = noiseBuf(ac); bp.type = 'bandpass'; bp.Q.value = q || 1;
    bp.frequency.setValueAtTime(f0, t); bp.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.3); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    n.connect(bp); bp.connect(g); g.connect(G.sfx); n.start(t, Math.random() * 0.4, dur + 0.02);
  }
  const FX = {
    swing: () => hiss(700, 3200, 0.13, 0.5, 0.9),
    hit: () => { hiss(1800, 500, 0.09, 0.7, 0.7); tone('sine', 190, 70, 0.11, 0.6); },
    crit: () => { hiss(2600, 600, 0.12, 0.8, 0.7); tone('sine', 220, 60, 0.14, 0.7); tone('triangle', 1568, 1568, 0.18, 0.18); },
    kill: () => { tone('triangle', 520, 150, 0.2, 0.3); hiss(900, 300, 0.2, 0.3, 0.6); },
    hurt: () => { tone('square', 150, 80, 0.16, 0.22); hiss(500, 200, 0.1, 0.4, 0.8); },
    coin: () => { tone('triangle', 1319, 1319, 0.08, 0.22); tone('triangle', 1760, 1760, 0.16, 0.22, 0.07); },
    herb: () => tone('sine', 660, 990, 0.12, 0.2),
    heal: () => { [523, 659, 784].forEach((f, i) => tone('sine', f, f, 0.2, 0.18, i * 0.08)); },
    level: () => { [415.3, 523.25, 622.25, 830.6, 1046.5].forEach((f, i) => tone('triangle', f, f, 0.35, 0.22, i * 0.09)); },
    talk: () => tone('sine', 880, 700, 0.045, 0.16),
    spin: () => { hiss(500, 2600, 0.22, 0.55, 0.8); hiss(2600, 700, 0.2, 0.4, 0.8, 0.16); },
    toss: () => hiss(1200, 2800, 0.1, 0.35, 1.2),
    thud: () => { tone('sine', 240, 90, 0.08, 0.5); hiss(1500, 600, 0.06, 0.5, 0.8); },
    gong: () => { [98, 147.5, 208, 311].forEach((f, i) => tone('sine', f * 1.02, f, 1.6 - i * 0.25, 0.3 - i * 0.05)); hiss(900, 300, 0.25, 0.25, 0.5); },
    die: () => tone('sawtooth', 300, 60, 0.6, 0.2),
    no: () => tone('square', 180, 150, 0.08, 0.12),
    drop: () => tone('triangle', 1175, 1568, 0.12, 0.2),
    loot: (g) => {
      [[659, 880], [784, 1047, 1319], [784, 1047, 1319, 1568, 2093], [784, 1047, 1319, 1568, 2093, 2637]][Math.min(3, g || 0)].forEach((f, i) => tone('triangle', f, f, 0.22, 0.2, i * 0.07));
      if (g >= 2) FX.gong();
    },
    equip: () => { hiss(900, 2200, 0.08, 0.3, 1.2); tone('triangle', 660, 880, 0.1, 0.15, 0.04); },
    forge: () => { tone('triangle', 1900, 1700, 0.25, 0.3); hiss(3000, 1500, 0.06, 0.4, 2); },
    fail: () => { tone('square', 200, 110, 0.25, 0.15); hiss(2000, 400, 0.15, 0.3, 0.8); },
    door: () => { tone('sine', 220, 110, 0.18, 0.3); hiss(600, 200, 0.2, 0.25, 0.6); },
    parry: () => { tone('triangle', 1760, 1320, 0.2, 0.35); hiss(4000, 1500, 0.08, 0.5, 2); },
    bolt: () => { tone('sine', 880, 1320, 0.1, 0.22); hiss(2000, 3500, 0.08, 0.2, 1.5); },
    hawk: () => { tone('sawtooth', 1800, 1200, 0.18, 0.12); tone('sawtooth', 1900, 1000, 0.25, 0.1, 0.2); }
  };
  function sfx(name, arg) { if (ac && !muted && ac.state === 'running' && FX[name]) FX[name](arg); }
  function setMuted(v) {
    muted = v;
    try { localStorage.setItem('hmr-mute', v ? '1' : '0'); } catch (e) { /* 저장 못 해도 이번 판에는 적용된다 */ }
    if (G) G.m.gain.value = v ? 0 : 0.95;
  }
  /* 점검용: 실제 스피커 없이 몇 초 분량을 그려 보고 소리 크기를 잰다 */
  function render(name, seconds) {
    const c = new OfflineAudioContext(2, 44100 * seconds, 44100), g0 = graph(c), tune = TUNES[name];
    let t = 0.05, i = 0;
    while (t < seconds - 2) { playStep(c, g0, tune, i, t); t += tune.step; i = (i + 1) % tune.lead.len; }
    return c.startRendering();
  }
  return { resume: resume, suspend: suspend, tick: tick, sfx: sfx, render: render, setMood: (m) => { mood = m; }, toggle: () => { setMuted(!muted); return muted; }, isMuted: () => muted, state: () => (ac ? ac.state : 'none') };
})();


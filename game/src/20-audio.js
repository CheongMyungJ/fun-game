/* ================= 소리 ================= */
/* 배경음과 효과음은 전부 WebAudio 합성이다. 악보는 21-tunes.js 에 있고, 여기서는 그것을 읽어
   주선율·대선율·뜯는 반주·저음·지속음·타악으로 펼쳐 0.3초 앞까지만 미리 예약한다.
   가락이 바뀌면 마디 경계에서 짧게 겹쳐 넘긴다. */
const Snd = (function () {
  const AC = window.AudioContext || window.webkitAudioContext;
  const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* 저장 못 해도 이번 판에는 적용된다 */ } };
  const MUS0 = 0.72, SFX0 = 0.8, vol = { mus: 1, sfx: 1 };
  ['mus', 'sfx'].forEach((k) => { const v = parseFloat(lsGet('hmr-vol-' + k)); if (v >= 0 && v <= 1) vol[k] = v; });
  let ac = null, G = null, muted = lsGet('hmr-mute') === '1';
  let want = 'solme', cur = null, idx = 0, next = 0, deck = null, heatWant = 0, heat = 0, duckUntil = 0;
  const dead = [], LINT = [], NOF = {}, SLAP = { slap: 1 };
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const hash = (i, k) => { const x = Math.sin(i * 12.9898 + (k || 0) * 78.233) * 43758.5453; return x - Math.floor(x); };

  /* ----- 악보 읽기 ----- */
  function parseLine(str, bar, tag) {
    const ev = []; let t = 0, bt = 0, bn = 1, last = null;
    const close = () => { if (bar && bt !== bar) LINT.push(tag + ' ' + bn + '째 마디 길이 ' + bt + '/' + bar); bt = 0; bn++; };
    str.split(/\s+/).forEach((tok) => {
      if (!tok) return;
      if (tok === '|') { close(); return; }
      const q = /^([,']*)([-=0-9])([+_]?)(\d+)([~^v\/\\.!]*)$/.exec(tok);
      if (!q) { LINT.push(tag + ' 모르는 음표 ' + tok); return; }
      const dur = +q[4];
      if (q[2] === '=') { if (last) last.dur += dur; }
      else if (q[2] === '-') last = null;
      else { let o = 0; for (let i = 0; i < q[1].length; i++) o += q[1][i] === ',' ? -1 : 1; last = { t: t, dur: dur, deg: +q[2], o: o, acc: q[3] === '+' ? 1 : q[3] === '_' ? -1 : 0, fl: q[5] }; ev.push(last); }
      t += dur; bt += dur;
    });
    close();
    return { ev: ev, len: t };
  }
  const pit = (T, deg, o, acc) => { const n = T.sc.length, i = deg - 1, k = Math.floor(i / n); return T.key + 12 * (k + o) + T.sc[i - k * n] + (acc || 0); };
  /* 밑음에서 셋째와 다섯째를 음계 안에서 고른다. 없으면 넷째나 여섯째로 비켜 간다 */
  function chordOf(T, r) {
    const n = T.sc.length, k = Math.floor(r / n), base = T.sc[r - k * n] + 12 * k, has = (s) => T.sc.indexOf((((base + s) % 12) + 12) % 12) >= 0;
    const third = [4, 3, 5, 2].find(has), fifth = [7, 8, 5, 9].find((s) => s !== third && has(s)) || 7;
    return [base, base + third, base + fifth, base + 12];
  }
  const HEAT = {
    6: [[0, 'B', 0.8, 0.3], [3, 'b', 0.4, 0.6], [5, 't', 0.3, 0.8]],
    8: [[0, 'B', 0.9, 0.3], [4, 'B', 0.7, 0.3], [2, 'b', 0.5, 0.6], [6, 'b', 0.5, 0.6], [7, 't', 0.4, 0.8]],
    9: [[0, 'B', 0.9, 0.3], [3, 'b', 0.5, 0.5], [6, 'B', 0.6, 0.5], [8, 't', 0.4, 0.8]],
    10: [[0, 'B', 0.9, 0.3], [5, 'B', 0.7, 0.3], [3, 'b', 0.5, 0.6], [8, 'b', 0.5, 0.6]],
    12: [[0, 'B', 0.9, 0.3], [6, 'B', 0.7, 0.3], [3, 'b', 0.5, 0.6], [9, 'b', 0.5, 0.6], [10, 't', 0.4, 0.8], [11, 't', 0.45, 0.8]],
    16: [[0, 'B', 0.9, 0.3], [8, 'B', 0.7, 0.3], [4, 'b', 0.5, 0.6], [12, 'b', 0.5, 0.6], [14, 't', 0.4, 0.8]]
  };
  const METAL = { J: 1, G: 1, g: 1 }, LEADG = { gy: 2.1, gm: 2.3, bl: 1.7, ch: 1.7 };          // 뜯고 치는 악기가 주선율을 맡으면 그만큼 앞으로 낸다
  function compile(name, S) {
    const T = { name: name, key: S.key, sc: SCALES[S.scale], scale: S.scale, bar: S.bar, step: S.step, vol: S.vol || 1, amb: S.amb || null, steps: [], intro: 0, ends: [], ins: {} };
    const sec = {}, tag = (k) => name + '.' + k;
    Object.keys(S.sec).forEach((k) => {
      const q = S.sec[k], m = parseLine(q.m, S.bar, tag(k)), r = q.r.trim().split(/\s+/).map((x) => +x - 1);
      if (m.len !== r.length * S.bar) LINT.push(tag(k) + ' 밑음 수와 마디 수가 다르다');
      sec[k] = { m: m, r: r, c: q.c ? parseLine(q.c, S.bar, tag(k) + '.c') : null, brk: q.brk || [] };
    });
    const riff = S.riff ? parseLine(S.riff, S.bar, tag('riff')) : null, drums = S.drums || {}, heatPat = S.noHeat ? null : HEAT[S.bar];
    const put = (st, e) => { (T.steps[st] || (T.steps[st] = [])).push(e); };
    const note = (st, ch, ins, m, d, v, f) => { T.ins[ins] = 1; put(st, { c: ch, i: ins, m: m, d: d, v: v, f: f || NOF }); };
    const drum = (st, h, v, lvl) => {
      const c = METAL[h] ? 'metal' : 'drum';
      if (h === 'r') { [1, 0.7, 0.55].forEach((k, j) => put(st, { c: c, h: 't', v: v * k, o: j * S.step * 0.33, heat: lvl })); return; }
      put(st, { c: c, h: h, v: v, heat: lvl });
    };
    let base = 0;
    (S.intro ? [S.intro] : []).concat(S.form).forEach((F, fi) => {
      const X = sec[F.s], bars = X.r.length, len = bars * S.bar, lv = F.vel || 1, lo = F.oct || 0;
      const lead = [];
      X.m.ev.forEach((e, i) => {
        const m = pit(T, e.deg, e.o + lo, e.acc), f = {}, prev = lead[i - 1], long = e.dur * S.step >= 0.75;
        let d = e.dur, v = lv * (e.t % S.bar === 0 ? 1.06 : 1) * (0.9 + 0.16 * Math.sin(Math.PI * e.t / len)) * (0.96 + 0.08 * hash(i, fi));
        if (e.fl.indexOf('~') >= 0 || (F.vib && long) || (F.orn && long && e.dur * S.step >= 1.4)) f.vib = 1;
        if (e.fl.indexOf('^') >= 0 || (F.orn && long && prev && prev.m > m && prev.m - m < 5 && (i * 7 + fi * 3) % 3 === 0)) f.gr = pit(T, e.deg + 1, e.o + lo, 0) - m;
        if (e.fl.indexOf('v') >= 0) f.gr = pit(T, e.deg - 1, e.o + lo, 0) - m;
        if (e.fl.indexOf('/') >= 0) f.sc = 0.9;
        if (e.fl.indexOf('\\') >= 0 || (F.orn && long && i === X.m.ev.length - 1)) f.fall = 1;
        if (e.fl.indexOf('.') >= 0) d = e.dur * 0.45;
        if (e.fl.indexOf('!') >= 0) v *= 1.25;
        if (prev && prev.t + prev.dur === e.t && prev.d === prev.dur && Math.abs(prev.m - m) <= 5) f.pm = prev.m - m;
        lead.push({ t: e.t, dur: e.dur, d: d, m: m, v: v, f: f, acc: e.acc });
      });
      if (F.lead) { const lg = LEADG[F.lead] || 1; lead.forEach((e) => note(base + e.t, 'lead', F.lead, e.m, e.d, e.v * lg, e.f)); }
      if (F.dbl) { const top = Math.max.apply(null, lead.map((e) => e.m)) + 12 * F.dbl[1], dn = top > 100 ? 12 : 0; lead.forEach((e) => note(base + e.t, 'dbl', F.dbl[0], e.m + 12 * F.dbl[1] - dn, e.d, e.v * F.dbl[2], e.f.gr || e.f.vib ? { vib: e.f.vib, gr: e.f.gr } : NOF)); }
      if (F.ctr) {
        const ci = F.ctr[0], co = F.ctr[2] || 0;
        if (F.ctr[1] === 'echo') lead.forEach((e) => { if (e.dur >= 2 && e.t + S.bar < len) note(base + e.t + S.bar, 'ctr', ci, e.m - 12 * lo + 12 * co, Math.min(e.d, S.bar), 0.5 * lv); });
        else if (F.ctr[1] === 'hold') X.r.forEach((r, b) => { let m = T.key + chordOf(T, r)[1]; while (m >= T.key + 9) m -= 12; while (m < T.key - 3) m += 12; note(base + b * S.bar, 'ctr', ci, m + 12 * co, S.bar - 0.5, 0.42 * lv); });
        else if (X.c) X.c.ev.forEach((e) => note(base + e.t, 'ctr', ci, pit(T, e.deg, e.o + co, e.acc), e.dur, 0.6 * lv));
      }
      const arp = F.arp === 0 ? null : ARPS[F.arp === 2 && S.arp2 ? S.arp2 : S.arp], dk = F.drum || 'main';
      for (let b = 0; b < bars; b++) {
        const r = X.r[b], ch = chordOf(T, r), b0 = base + b * S.bar;
        if (arp) arp.forEach((q) => note(b0 + q[0], 'arp', S.arpIns || 'gy', T.key + 12 * q[2] + ch[q[1]], S.arpDur || 3, q[3] * lv));
        if (S.bass && F.bass !== 0) S.bass.forEach((q) => note(b0 + q[0], 'bass', S.bassIns || 'gm', T.key + 12 * (S.bassOct || -2) + ch[q[1]] - (ch[q[1]] >= 12 ? 12 : 0), S.bassDur || 4, q[2] * lv, SLAP));
        if (riff && F.riff !== 0) riff.ev.forEach((e) => note(b0 + e.t, 'riff', S.riffIns || 'gm', pit(T, e.deg + r, e.o + (S.riffOct || -1), e.acc), e.fl.indexOf('.') >= 0 ? e.dur * 0.5 : (S.riffDur || e.dur), 0.9 * lv));
        if (F.pad) { note(b0, 'pad', 'pd', T.key - 12 + ch[0], S.bar, F.pad); note(b0, 'pad', 'pd', T.key - 12 + ch[2], S.bar, F.pad * 0.8); }
        if (F.drone && b % 2 === 0) { const dl = Math.min(2, bars - b) * S.bar, dc = chordOf(T, S.droneDeg || 0), d0 = T.key + 12 * (S.droneOct || -1) - (dc[0] > 6 ? 12 : 0); note(b0, 'drone', 'aj', d0 + dc[0], dl, F.drone); note(b0, 'drone', 'aj', d0 + dc[2], dl, F.drone * 0.6); }
        if (dk !== 'off') {
          const pn = X.brk.indexOf(b) >= 0 && drums.brk ? drums.brk : dk === 'main' && b % 4 === 3 && drums.fill ? drums.fill : drums[dk];
          if (pn) JANGDAN[pn].forEach((q) => drum(b0 + q[0], q[1], q[2]));
          if (S.jingEvery && dk === 'main' && b % S.jingEvery === 0) drum(b0, 'J', 0.6);
        }
        if (F.jing && b === 0) drum(b0, 'J', 0.8);
        if (heatPat) heatPat.forEach((q) => drum(b0 + q[0], q[1], q[2], q[3]));
      }
      if (lead.length) T.ends.push({ s: F.s, m: lead[lead.length - 1].m });
      base += len;
      if (S.intro && fi === 0) T.intro = base;
    });
    T.total = base;
    for (let i = 0; i < T.total; i++) if (!T.steps[i]) T.steps[i] = [];
    return T;
  }
  let TUNES = null, JING = null;
  function book() {
    if (TUNES) return TUNES;
    TUNES = {};
    Object.keys(TUNE_SRC).forEach((k) => { TUNES[k] = compile(k, TUNE_SRC[k]); });
    JING = {};
    Object.keys(JINGLE_SRC).forEach((k) => {
      const S = JINGLE_SRC[k], T = { key: S.key, sc: SCALES[S.scale] };
      JING[k] = { step: S.step, len: S.len, hits: S.hits, notes: [] };
      S.parts.forEach((q) => parseLine(q[1], 0, 'jingle.' + k).ev.forEach((e) => {
        const m = pit(T, e.deg, e.o + q[3], e.acc), f = {};
        if (e.fl.indexOf('~') >= 0) f.vib = 1;
        JING[k].notes.push({ i: q[0], t: e.t * S.step, m: m, d: e.dur * S.step, v: q[2], f: f });
      }));
    });
    if (LINT.length) console.warn('가락 악보 오류', LINT);
    return TUNES;
  }
  const tuneName = (n) => { const b = book(); return b[n] ? n : b[TUNE_ALIAS[n]] ? TUNE_ALIAS[n] : null; };

  /* ----- 소리 길 ----- */
  const nz = new WeakMap();
  function noiseBuf(c) {
    let b = nz.get(c);
    if (!b) { b = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; nz.set(c, b); }
    return b;
  }
  function graph(c) {
    const m = c.createGain(), comp = c.createDynamicsCompressor(), musV = c.createGain(), duck = c.createGain(), sfx = c.createGain(), rev = c.createConvolver(), rg = c.createGain(), jing = c.createGain();
    /* 잔향: 짧은 첫 반사 몇 개와, 갈수록 어두워지는 꼬리 */
    const sr = c.sampleRate, len = Math.floor(sr * 2.3), pre = Math.floor(sr * 0.016), ir = c.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch); let y = 0;
      for (let i = pre; i < len; i++) { const k = (i - pre) / (len - pre), a = 0.75 - 0.6 * k; y += (Math.random() * 2 - 1 - y) * a; d[i] = y * Math.pow(1 - k, 2.4) * (1 + 1.5 * k); }
      for (let j = 0; j < 6; j++) { const at = pre + Math.floor(sr * (0.007 + 0.013 * j + 0.004 * ((j * 7 + ch * 3) % 5))); d[at] += (j % 2 ? -1 : 1) * 0.5 * Math.pow(0.78, j); }
    }
    rev.buffer = ir;
    comp.threshold.value = -15; comp.knee.value = 12; comp.ratio.value = 3.5; comp.attack.value = 0.006; comp.release.value = 0.25;
    musV.gain.value = MUS0 * vol.mus; sfx.gain.value = SFX0 * vol.sfx; rg.gain.value = 0.3; m.gain.value = 0.95;
    duck.connect(musV); jing.connect(musV); rev.connect(rg); rg.connect(musV); musV.connect(m); sfx.connect(m); m.connect(comp); comp.connect(c.destination);
    return { m: m, musV: musV, duck: duck, sfx: sfx, rev: rev, jing: jing, jdeck: null };
  }
  /* 악기 자리: [크기, 좌우, 잔향으로 보내는 양] */
  const CH = { lead: [1.1, -0.12, 0.3], dbl: [1, 0.14, 0.34], ctr: [1, 0.32, 0.4], arp: [0.85, 0.26, 0.2], bass: [0.85, 0, 0.08], riff: [0.8, -0.22, 0.12], pad: [1, 0, 0.45], drone: [1, 0, 0.28],
    drum: [0.9, -0.05, 0.1], metal: [1, 0.3, 0.26], ambL: [1, -0.65, 0.6], ambR: [1, 0.65, 0.6] };
  function mkDeck(c, g0, out, t, level, fade) {
    const dry = c.createGain(), wet = c.createGain();
    dry.gain.setValueAtTime(fade ? 0.0001 : level, t); if (fade) dry.gain.linearRampToValueAtTime(level, t + fade);
    wet.gain.value = level; dry.connect(out); wet.connect(g0.rev);
    return { dry: dry, wet: wet, ch: {}, level: level };
  }
  function chan(c, D, name) {
    let n = D.ch[name];
    if (n) return n;
    const q = CH[name], g = c.createGain(), s = c.createGain();
    g.gain.value = q[0]; s.gain.value = q[2];
    if (c.createStereoPanner) { const pn = c.createStereoPanner(); pn.pan.value = q[1]; g.connect(pn); pn.connect(D.dry); } else g.connect(D.dry);
    g.connect(s); s.connect(D.wet);
    return (D.ch[name] = g);
  }
  function env(g, t, a, peak, dur, rel) {
    if (dur < a + rel) { const k = dur / (a + rel); a *= k; rel *= k; }
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.setValueAtTime(peak, t + dur - rel); g.gain.linearRampToValueAtTime(0.0001, t + dur);
  }
  function vibrato(c, t, dur, rate, cents, delay, oscs) {
    const l = c.createOscillator(), lg = c.createGain();
    l.frequency.value = rate; lg.gain.setValueAtTime(0, t); lg.gain.setValueAtTime(0, t + delay); lg.gain.linearRampToValueAtTime(cents, t + Math.min(dur, delay + 0.45));
    l.connect(lg); oscs.forEach((o) => lg.connect(o.detune)); l.start(t); l.stop(t + dur + 0.15);
  }
  /* 시김새: 꺾는음(위에서 떨어뜨림)·이어 붙임·밀어 올림·흘러내림 */
  function glide(o, t, f, dur, fl, bend) {
    const p = o.frequency;
    if (fl.gr) { const g = f * Math.pow(2, fl.gr / 12); p.setValueAtTime(g, t); p.setValueAtTime(g, t + 0.055); p.exponentialRampToValueAtTime(f, t + 0.1); }
    else if (fl.pm) { p.setValueAtTime(f * Math.pow(2, fl.pm / 12), t); p.exponentialRampToValueAtTime(f, t + 0.07); }
    else if (fl.sc) { p.setValueAtTime(f * fl.sc, t); p.exponentialRampToValueAtTime(f, t + 0.16); }
    else if (bend && bend !== 1) { p.setValueAtTime(f * bend, t); p.exponentialRampToValueAtTime(f, t + 0.07); }
    else p.setValueAtTime(f, t);
    if (fl.fall && dur > 0.4) { p.setValueAtTime(f, t + dur - 0.18); p.exponentialRampToValueAtTime(f * 0.9, t + dur); }
  }
  const INS = {};
  /* 대금·소금: 아래에서 밀어 올리는 첫머리, 긴 음에서 깊어지는 떨림, 옅은 숨소리 */
  function wind(P) {
    return function (c, out, t, f, dur, vel, fl) {
      const o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), g2 = c.createGain(), bend = dur > 0.5 ? P.bend : 1 - (1 - P.bend) * 0.35, end = t + dur + 0.05;
      o.type = 'sine'; o2.type = 'triangle';
      const F = fl.pm && Math.abs(fl.pm) > 3 ? { vib: fl.vib, fall: fl.fall, gr: fl.gr, sc: fl.sc } : fl;          // 넓은 도약은 혀로 끊는다
      glide(o, t, f, dur, F, bend); glide(o2, t, f * 2, dur, F, bend);
      if (dur > 0.55) vibrato(c, t, dur, P.vr, P.vd * (fl.vib ? 2.3 : 1), 0.16, [o, o2]);
      env(g, t, P.att, vel * P.g, dur * 0.97, 0.09);
      g2.gain.value = P.h2; o.connect(g); o2.connect(g2); g2.connect(g); g.connect(out);
      o.start(t); o2.start(t); o.stop(end); o2.stop(end);
      if (P.br && dur > 0.24) {
        const n = c.createBufferSource(), bp = c.createBiquadFilter(), ng = c.createGain();
        n.buffer = noiseBuf(c); n.loop = true; bp.type = 'bandpass'; bp.frequency.value = Math.min(f * 2, 5000); bp.Q.value = 1.5;
        env(ng, t, 0.03, vel * P.br, dur * 0.97, 0.1);
        n.connect(bp); bp.connect(ng); ng.connect(out); n.start(t, (t * 7.31) % 0.8); n.stop(end);
      }
    };
  }
  INS.dg = wind({ g: 0.2, h2: 0.13, br: 0.036, att: 0.05, bend: 0.955, vr: 5.2, vd: 13 });
  INS.sg = wind({ g: 0.13, h2: 0.07, br: 0.016, att: 0.03, bend: 0.98, vr: 6, vd: 9 });
  /* 피리·태평소: 콧소리 나는 겹서. 긴 음은 밑에서 밀어 올린다 */
  function reed(P) {
    return function (c, out, t, f, dur, vel, fl) {
      const o = c.createOscillator(), lp = c.createBiquadFilter(), pk = c.createBiquadFilter(), g = c.createGain(), end = t + dur + 0.05, two = dur > 0.2;
      const F = dur > 0.45 && !fl.gr && !fl.pm && !fl.sc ? { sc: 0.955, fall: fl.fall } : fl, oscs = [o];
      o.type = two ? 'square' : 'sawtooth'; glide(o, t, f, dur, F, 0.985);
      if (two) { const o2 = c.createOscillator(), g2 = c.createGain(); o2.type = 'sawtooth'; g2.gain.value = P.saw; glide(o2, t, f, dur, F, 0.985); o2.connect(g2); g2.connect(lp); o2.start(t); o2.stop(end); oscs.push(o2); }          // 짧은 음은 한 줄로만
      if (dur > 0.5) vibrato(c, t, dur, 5.6, P.vd * (fl.vib ? 2 : 1), 0.14, oscs);
      lp.type = 'lowpass'; lp.frequency.value = P.lp; pk.type = 'peaking'; pk.frequency.value = P.pk; pk.Q.value = 2.2; pk.gain.value = P.pg;
      env(g, t, 0.03, vel * P.g * (two ? 1 : 1.25), dur * 0.96, 0.07);
      o.connect(lp); lp.connect(pk); pk.connect(g); g.connect(out);
      o.start(t); o.stop(end);
    };
  }
  INS.pr = reed({ g: 0.072, saw: 0.5, lp: 2600, pk: 1450, pg: 8, vd: 16 });
  INS.tp = reed({ g: 0.06, saw: 1, lp: 4600, pk: 2300, pg: 10, vd: 12 });
  /* 해금: 가는 톱니 소리를 두 울림통으로 걸러, 넓게 떤다 */
  INS.hg = function (c, out, t, f, dur, vel, fl) {
    const o = c.createOscillator(), b1 = c.createBiquadFilter(), b2 = c.createBiquadFilter(), g2 = c.createGain(), g = c.createGain(), end = t + dur + 0.05;
    o.type = 'sawtooth'; glide(o, t, f, dur, fl, 0.97);
    if (dur > 0.3) vibrato(c, t, dur, 5.7, fl.vib ? 42 : 20, 0.09, [o]);
    b1.type = 'bandpass'; b1.frequency.value = 1100; b1.Q.value = 0.8; b2.type = 'bandpass'; b2.frequency.value = 2700; b2.Q.value = 1.4; g2.gain.value = 0.6;
    env(g, t, 0.07, vel * 0.3, dur * 0.98, 0.1);
    o.connect(b1); o.connect(b2); b2.connect(g2); b1.connect(g); g2.connect(g); g.connect(out);
    o.start(t); o.stop(end);
  };
  /* 가야금: 뜯는 순간 살짝 높았다가 내려앉고, 높은 배음부터 먼저 스러진다 */
  INS.gy = function (c, out, t, f, dur, vel, fl) {
    const o = c.createOscillator(), o2 = c.createOscillator(), g2 = c.createGain(), lp = c.createBiquadFilter(), g = c.createGain();
    const ring = Math.min(Math.max(1.5 * Math.pow(220 / f, 0.3), 0.5), 2.1), hold = Math.min(ring, Math.max(dur * 1.5 + 0.25, 0.5));
    o.type = 'triangle'; o2.type = 'sawtooth'; g2.gain.value = 0.22;
    glide(o, t, f, 0, fl.gr ? fl : NOF, 1.012); glide(o2, t, f, 0, fl.gr ? fl : NOF, 1.012);
    if (fl.vib && dur > 0.45) vibrato(c, t, hold, 5, 22, 0.12, [o, o2]);
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(Math.min(6500, f * 9), t); lp.frequency.exponentialRampToValueAtTime(Math.max(500, f * 1.6), t + 0.38);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vel * 0.24, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0008, t + hold);
    o.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(g); g.connect(out);
    o.start(t); o2.start(t); o.stop(t + hold + 0.03); o2.stop(t + hold + 0.03);
  };
  /* 거문고: 술대로 내리치는 낮고 어두운 줄 */
  INS.gm = function (c, out, t, f, dur, vel, fl) {
    const o = c.createOscillator(), o2 = c.createOscillator(), g2 = c.createGain(), lp = c.createBiquadFilter(), g = c.createGain(), hold = Math.min(1.3, Math.max(0.3, dur * 1.4 + 0.15));
    o.type = 'triangle'; o2.type = 'sawtooth'; g2.gain.value = 0.55;
    o.frequency.setValueAtTime(f * 1.02, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.05); o2.frequency.value = f;
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(1900, t); lp.frequency.exponentialRampToValueAtTime(Math.max(420, f * 3), t + 0.22);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vel * 0.3, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0008, t + hold);
    o.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(g); g.connect(out);
    o.start(t); o2.start(t); o.stop(t + hold + 0.03); o2.stop(t + hold + 0.03);
    if (!fl.slap) return;
    const n = c.createBufferSource(), bp = c.createBiquadFilter(), ng = c.createGain();
    n.buffer = noiseBuf(c); bp.type = 'bandpass'; bp.frequency.value = 850; bp.Q.value = 1;
    ng.gain.setValueAtTime(vel * 0.1, t); ng.gain.exponentialRampToValueAtTime(0.0008, t + 0.035);
    n.connect(bp); bp.connect(ng); ng.connect(out); n.start(t, (t * 3.7) % 0.9, 0.05);
  };
  /* 아쟁: 낮게 깔리는 활 소리 */
  INS.aj = function (c, out, t, f, dur, vel) {
    const o = c.createOscillator(), o2 = c.createOscillator(), lp = c.createBiquadFilter(), g = c.createGain(), d = dur + 0.3, end = t + d + 0.05;
    o.type = 'sawtooth'; o2.type = 'sawtooth'; o.frequency.value = f; o2.frequency.value = f * 1.004;
    lp.type = 'lowpass'; lp.frequency.value = 680; lp.Q.value = 0.8;
    env(g, t, 0.28, vel * 0.06, d, 0.4);
    o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(out);
    o.start(t); o2.start(t); o.stop(end); o2.stop(end);
  };
  /* 편종과 풍경: 배음이 어긋난 쇠 소리 */
  function bell(R, T0, gn) {
    return function (c, out, t, f, dur, vel) {
      R.forEach((q) => {
        const o = c.createOscillator(), g = c.createGain(), d = T0 * q[2];
        o.frequency.value = f * q[0];
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vel * gn * q[1], t + 0.004); g.gain.exponentialRampToValueAtTime(0.0006, t + d);
        o.connect(g); g.connect(out); o.start(t); o.stop(t + d + 0.03);
      });
    };
  }
  INS.bl = bell([[1, 1, 1], [2.76, 0.4, 0.5], [5.4, 0.16, 0.28]], 1.9, 0.14);
  INS.ch = bell([[1, 1, 1], [2.41, 0.5, 0.6], [3.88, 0.22, 0.35]], 1.1, 0.09);
  /* 생황 흉내: 숨처럼 부풀었다 꺼지는 지속음 */
  INS.pd = function (c, out, t, f, dur, vel) {
    const o = c.createOscillator(), o2 = c.createOscillator(), g2 = c.createGain(), lp = c.createBiquadFilter(), g = c.createGain(), d = dur + 0.45, end = t + d + 0.05;
    o.type = 'triangle'; o.frequency.value = f; o2.frequency.value = f * 2.006; g2.gain.value = 0.25;
    lp.type = 'lowpass'; lp.frequency.value = 1700;
    env(g, t, 0.45, vel * 0.055, d, 0.5);
    o.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(g); g.connect(out);
    o.start(t); o2.start(t); o.stop(end); o2.stop(end);
  };

  /* ----- 타악 ----- */
  function blip(c, out, t, type, f0, f1, dur, vol0) {
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.5);
    g.gain.setValueAtTime(vol0, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02);
  }
  function burst(c, out, t, type, freq, q, dur, vol0) {
    const n = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain();
    n.buffer = noiseBuf(c); bp.type = type; bp.frequency.value = freq; bp.Q.value = q;
    g.gain.setValueAtTime(vol0, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    n.connect(bp); bp.connect(g); g.connect(out); n.start(t, (t * 5.3 + freq) % 0.9, dur + 0.03);
  }
  function hit(c, out, k, t, v) {
    if (k === 'D') { hit(c, out, 'K', t, v); burst(c, out, t, 'bandpass', 1900, 1.2, 0.07, v * 0.4); }
    else if (k === 'K') { blip(c, out, t, 'sine', 124, 62, 0.28, v * 0.25); blip(c, out, t, 'triangle', 240, 125, 0.09, v * 0.2); }
    else if (k === 'd') { if (v >= 0.7 && t > 0.08) burst(c, out, t - 0.06, 'bandpass', 1900, 1.2, 0.05, v * 0.18); burst(c, out, t, 'bandpass', 1900, 1.2, 0.07, v * 0.5); blip(c, out, t, 'triangle', 460, 300, 0.06, v * 0.2); }
    else if (k === 't') burst(c, out, t, 'bandpass', 2100, 1.3, 0.05, v * 0.38);
    else if (k === 'B') { blip(c, out, t, 'triangle', 150, 62, 0.4, v * 0.34); burst(c, out, t, 'bandpass', 420, 0.8, 0.07, v * 0.5); }
    else if (k === 'b') burst(c, out, t, 'bandpass', 1300, 2, 0.05, v * 0.6);
    else if (k === 'J') {          // 징: 낮게 울리며 소리가 살짝 솟는다
      [[1, 1, 3], [1.5, 0.55, 2.2], [2.04, 0.4, 1.6], [2.71, 0.22, 1.1], [3.6, 0.1, 0.7]].forEach((q) => {
        const o = c.createOscillator(), g = c.createGain(), f = 236 * q[0];
        o.frequency.setValueAtTime(f * 0.985, t); o.frequency.linearRampToValueAtTime(f, t + 0.6);
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * 0.17 * q[1], t + 0.012); g.gain.exponentialRampToValueAtTime(0.0006, t + q[2]);
        o.connect(g); g.connect(out); o.start(t); o.stop(t + q[2] + 0.03);
      });
      burst(c, out, t, 'bandpass', 700, 0.6, 0.3, v * 0.07);
    } else if (k === 'G' || k === 'g') {          // 꽹과리: 열어 치면 갱, 막아 치면 갯
      const d = k === 'G' ? 0.3 : 0.07, o = c.createOscillator(), o2 = c.createOscillator(), bp = c.createBiquadFilter(), g = c.createGain();
      o.type = 'square'; o2.type = 'square'; o.frequency.value = 1480; o2.frequency.value = 2239; bp.type = 'bandpass'; bp.frequency.value = 3400; bp.Q.value = 1;
      g.gain.setValueAtTime(v * 0.075, t); g.gain.exponentialRampToValueAtTime(0.0006, t + d);
      o.connect(bp); o2.connect(bp); bp.connect(g); g.connect(out); o.start(t); o2.start(t); o.stop(t + d + 0.02); o2.stop(t + d + 0.02);
    } else if (k === 'w') { blip(c, out, t, 'sine', 860, 760, 0.07, v * 0.24); if (v >= 0.5) blip(c, out, t, 'triangle', 1720, 1720, 0.03, v * 0.06); }
    else if (k === 'x') burst(c, out, t, 'highpass', 4500, 0.7, 0.03, v * 0.2);
  }

  /* ----- 둘레 소리: 풀벌레, 물방울, 풍경, 물결, 바람, 도깨비 웃음 ----- */
  function ambient(c, D, T, i, t) {
    const s = i % T.bar, side = chan(c, D, hash(i, 3) < 0.5 ? 'ambL' : 'ambR'), k = T.amb, n = T.sc.length;
    if (k === 'crickets') {
      if ((s === Math.floor(T.bar / 3) || s === T.bar - 2) && hash(i, 1) > 0.3) for (let j = 0; j < 3; j++) { const o = c.createOscillator(), g = c.createGain(), tt = t + j * 0.09; o.frequency.value = 4300; g.gain.setValueAtTime(0.0001, tt); g.gain.linearRampToValueAtTime(0.012, tt + 0.01); g.gain.linearRampToValueAtTime(0.0001, tt + 0.05); o.connect(g); g.connect(side); o.start(tt); o.stop(tt + 0.06); }
    } else if (k === 'drops') {
      if (hash(i, 1) < 0.34 * T.step) { const f = mtof(T.key + 24 + T.sc[Math.floor(hash(i, 2) * n)] + (T.key < 56 ? 12 : 0)), tt = t + hash(i, 4) * T.step, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(f, tt); o.frequency.exponentialRampToValueAtTime(f * 1.45, tt + 0.05); g.gain.setValueAtTime(0.0001, tt); g.gain.linearRampToValueAtTime(0.05, tt + 0.004); g.gain.exponentialRampToValueAtTime(0.0006, tt + 0.16); o.connect(g); g.connect(side); o.start(tt); o.stop(tt + 0.18); }
    } else if (k === 'chime') {
      if (hash(i, 1) < 0.1 * T.step) INS.ch(c, side, t + hash(i, 4) * T.step, mtof(T.key + (T.key < 68 ? 24 : 12) + T.sc[Math.floor(hash(i, 2) * n)]), 1, 0.5, NOF);
    } else if (k === 'waves' || k === 'wind') {
      if (i % (2 * T.bar) === (k === 'wind' ? T.bar : 0)) {
        const nn = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), d = 3;
        nn.buffer = noiseBuf(c); nn.loop = true;
        if (k === 'wind') { f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(380, t); f.frequency.linearRampToValueAtTime(950, t + d * 0.5); f.frequency.linearRampToValueAtTime(420, t + d); }
        else { f.type = 'lowpass'; f.frequency.setValueAtTime(350, t); f.frequency.linearRampToValueAtTime(900, t + d * 0.4); f.frequency.linearRampToValueAtTime(300, t + d); }
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(k === 'wind' ? 0.05 : 0.04, t + d * 0.45); g.gain.linearRampToValueAtTime(0.0001, t + d);
        nn.connect(f); f.connect(g); g.connect(side); nn.start(t, hash(i, 5) * 0.5); nn.stop(t + d + 0.05);
      }
    } else if (k === 'giggle') {
      if (i % (4 * T.bar) === 3 * T.bar + Math.floor(T.bar / 2) && hash(i, 1) > 0.35) { const r = Math.floor(hash(i, 2) * 3); [0, 1, 3].forEach((q, j) => INS.sg(c, side, t + j * 0.075, mtof(pit(T, 1 + r + q, 3, 0)), 0.07, 0.3, NOF)); }
    }
  }
  function playStep(c, D, T, i, t, H) {
    const evs = T.steps[i];
    for (let k = 0; k < evs.length; k++) {
      const e = evs[k];
      if (e.h) {
        if (e.heat) { if (H < e.heat) continue; hit(c, chan(c, D, e.c), e.h, t + (e.o || 0), e.v * Math.min(1, H * 1.25)); }
        else hit(c, chan(c, D, e.c), e.h, t + (e.o || 0) + (Math.random() - 0.5) * 0.008, e.v * (0.92 + Math.random() * 0.16));
      } else INS[e.i](c, chan(c, D, e.c), t + (e.c === 'arp' ? Math.random() * 0.006 : 0), mtof(e.m), e.d * T.step, e.v, e.f);
    }
    if (T.amb) ambient(c, D, T, i, t);
  }

  /* ----- 진행 ----- */
  function ensure() { if (ac || !AC) return; ac = new AC(); G = graph(ac); G.m.gain.value = muted ? 0 : 0.95; }
  function resume() { ensure(); if (ac && ac.state !== 'running') ac.resume(); }
  function suspend() { if (ac && ac.state === 'running') ac.suspend(); }
  function retire(D, t, fade) {
    D.dry.gain.cancelScheduledValues(t); D.dry.gain.setValueAtTime(D.level, t); D.dry.gain.linearRampToValueAtTime(0.0001, t + fade);
    D.wet.gain.setValueAtTime(D.level, t); D.wet.gain.linearRampToValueAtTime(0.0001, t + fade);
    dead.push({ D: D, at: t + fade + 2.5 });
  }
  function tick() {
    if (!ac || muted || ac.state !== 'running') return;
    const now = ac.currentTime, B = book();
    while (dead.length && dead[0].at < now) { const D = dead.shift().D; D.dry.disconnect(); D.wet.disconnect(); }
    if (vol.mus <= 0) { if (deck) { retire(deck, now, 0.1); deck = null; cur = null; } return; }
    if (next < now) next = now + 0.06;
    while (next < now + 0.3) {
      let T = cur && B[cur];
      const s = T ? idx % T.bar : 0;
      if (!T || (cur !== want && (s === 0 || (T.bar - s) * T.step > 1))) {          // 마디 끝이 멀면 기다리지 않고 겹쳐 넘긴다
        if (deck) retire(deck, next, 0.9);
        cur = want; T = B[cur]; idx = 0;
        deck = mkDeck(ac, G, G.duck, next, T.vol, 0.3);
      }
      if (idx % Math.min(T.bar, Math.max(1, Math.round(1.6 / T.step))) === 0) heat += (heatWant - heat) * 0.5;          // 느린 가락에서도 두어 숨 안에 두터워진다
      playStep(ac, deck, T, idx, next, heat);
      next += T.step; idx++;
      if (idx >= T.total) idx = T.intro;
    }
  }
  function jingle(name) {
    if (!ac || muted || ac.state !== 'running' || vol.mus <= 0) return;
    book();
    const J = JING[name];
    if (!J) return;
    const t = ac.currentTime + 0.03;
    if (!G.jdeck) G.jdeck = mkDeck(ac, G, G.jing, t, 1, 0);
    const D = G.jdeck, dg = G.duck.gain;
    duckUntil = Math.max(duckUntil, t + J.len);
    dg.cancelScheduledValues(t); dg.setTargetAtTime(0.3, t, 0.04); dg.setTargetAtTime(1, duckUntil, 0.35);
    J.notes.forEach((n) => INS[n.i](ac, chan(ac, D, n.i === 'pd' ? 'pad' : n.i === 'bl' || n.i === 'ch' ? 'ctr' : n.i === 'gy' ? 'arp' : 'lead'), t + n.t, mtof(n.m), n.d, n.v, n.f));
    J.hits.forEach((h) => hit(ac, chan(ac, D, METAL[h[1]] ? 'metal' : 'drum'), h[1], t + h[0], h[2]));
  }

  /* ----- 효과음 ----- */
  function tone(type, f0, f1, dur, vol0, delay) {
    const t = ac.currentTime + (delay || 0), o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol0, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(G.sfx); o.start(t); o.stop(t + dur + 0.02);
  }
  function hiss(f0, f1, dur, vol0, q, delay) {
    const t = ac.currentTime + (delay || 0), n = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain();
    n.buffer = noiseBuf(ac); bp.type = 'bandpass'; bp.Q.value = q || 1;
    bp.frequency.setValueAtTime(f0, t); bp.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol0, t + dur * 0.3); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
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
    hawk: () => { tone('sawtooth', 1800, 1200, 0.18, 0.12); tone('sawtooth', 1900, 1000, 0.25, 0.1, 0.2); },
    splash: () => { hiss(900, 250, 0.28, 0.5, 0.7); tone('sine', 520, 180, 0.12, 0.3); tone('sine', 900, 1500, 0.06, 0.12, 0.09); },
    slide: () => { hiss(5200, 2600, 0.3, 0.22, 3); tone('sine', 1400, 2100, 0.22, 0.05); },
    bell: () => { tone('sine', 880, 880, 1.6, 0.22); tone('sine', 2429, 2429, 0.9, 0.09); tone('sine', 4752, 4752, 0.45, 0.04); },
    warp: () => { tone('sine', 300, 1800, 0.32, 0.2); tone('triangle', 450, 2700, 0.32, 0.08, 0.03); hiss(600, 4200, 0.3, 0.2, 1.5); },
    horn: () => { const t = ac.currentTime + 0.01; INS.tp(ac, G.sfx, t, 196, 0.42, 1.6, NOF); INS.tp(ac, G.sfx, t + 0.4, 293.7, 0.7, 1.8, NOF); },
    tick: () => { tone('sine', 1250, 1000, 0.035, 0.2); tone('triangle', 2500, 2500, 0.02, 0.08); },
    ok: () => { tone('triangle', 784, 784, 0.09, 0.2); tone('triangle', 1175, 1175, 0.16, 0.2, 0.08); },
    dodge: () => { hiss(500, 2600, 0.16, 0.4, 0.9); tone('sine', 260, 120, 0.08, 0.2, 0.1); }
  };
  function sfx(name, arg) { const f = FX[name]; if (f && ac && !muted && ac.state === 'running' && vol.sfx > 0) f(arg); }
  function setMuted(v) {
    muted = v; lsSet('hmr-mute', v ? '1' : '0');
    if (G) G.m.gain.value = v ? 0 : 0.95;
  }
  function setVol(k, v) {
    if (k !== 'mus' && k !== 'sfx') return;
    vol[k] = Math.max(0, Math.min(1, +v || 0)); lsSet('hmr-vol-' + k, String(vol[k]));
    if (G) { G.musV.gain.value = MUS0 * vol.mus; G.sfx.gain.value = SFX0 * vol.sfx; }
  }
  /* 점검용: 실제 스피커 없이 몇 초 분량을 그려 본다. 'j:win' 처럼 쓰면 짧은 가락을 그린다 */
  function render(name, seconds, H, from) {
    const c = new OfflineAudioContext(2, Math.floor(44100 * seconds), 44100), g0 = graph(c);
    g0.musV.gain.value = MUS0; book();
    if (name.slice(0, 2) === 'j:') {
      const J = JING[name.slice(2)], D = mkDeck(c, g0, g0.jing, 0, 1, 0);
      J.notes.forEach((n) => INS[n.i](c, chan(c, D, n.i === 'pd' ? 'pad' : n.i === 'bl' || n.i === 'ch' ? 'ctr' : n.i === 'gy' ? 'arp' : 'lead'), 0.05 + n.t, mtof(n.m), n.d, n.v, n.f));
      J.hits.forEach((h) => hit(c, chan(c, D, METAL[h[1]] ? 'metal' : 'drum'), h[1], 0.05 + h[0], h[2]));
      return c.startRendering();
    }
    const T = TUNES[tuneName(name) || 'solme'], D = mkDeck(c, g0, g0.duck, 0, T.vol, 0);
    let t = 0.05, i = from ? T.intro + Math.floor((T.total - T.intro) * from / T.bar) * T.bar : 0;          // from: 한 바퀴의 어디서부터 그릴지(0~1)
    while (t < seconds - 2) { playStep(c, D, T, i, t, H || 0); t += T.step; i++; if (i >= T.total) i = T.intro; }
    return c.startRendering();
  }
  return { resume: resume, suspend: suspend, tick: tick, sfx: sfx, render: render, jingle: jingle, setVol: setVol, vol: (k) => vol[k],
    setMood: (m) => { const n = tuneName(m); if (n) want = n; }, setHeat: (v) => { heatWant = Math.max(0, Math.min(1, +v || 0)); },
    tunes: () => Object.keys(book()), toggle: () => { setMuted(!muted); return muted; }, isMuted: () => muted, state: () => (ac ? ac.state : 'none'),
    debug: () => ({ lint: (book(), LINT), tunes: TUNES, now: cur, want: want, heat: heat,
      note: (ins, midi, dur, fl) => { const c = new OfflineAudioContext(2, Math.floor(44100 * (dur + 1.2)), 44100), g0 = graph(c), D = mkDeck(c, g0, g0.duck, 0, 1, 0); g0.musV.gain.value = MUS0; INS[ins](c, chan(c, D, 'lead'), 0.05, mtof(midi), dur, 1, fl || NOF); return c.startRendering(); },
      drum: (h) => { const c = new OfflineAudioContext(2, 44100 * 2, 44100), g0 = graph(c), D = mkDeck(c, g0, g0.duck, 0, 1, 0); g0.musV.gain.value = MUS0; hit(c, chan(c, D, METAL[h] ? 'metal' : 'drum'), h, 0.05, 1); return c.startRendering(); } }) };
})();

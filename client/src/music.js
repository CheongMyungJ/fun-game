// 배경 음악 연주기: 악보(music/score.js)를 읽어 미리 구운 악기 소리(music/instruments.js)로 그때그때 연주한다.
// 장소가 바뀌면 다음 곡으로 부드럽게 넘어가고, 한 바퀴 돌 때마다 편곡이 달라진다.
import { state } from './state.js';
import { BANK, SR, hz, room, drift } from './music/instruments.js';
import { PIECES, play, needs, hunts } from './music/score.js';
import { seeded } from './hitsound.js';

const LEVEL = 0.28, AHEAD = 1.1;
// 악기마다: 크기, 자리(왼쪽 -1 … 1 오른쪽), 울림으로 보내는 몫, 높은 소리 깎기(Hz)
const MIX = {
  piano: [1.05, -0.12, 0.3, 9000], gaya: [0.9, 0.24, 0.32, 9500], bass: [0.55, 0, 0.04, 2400], bell: [0.5, -0.4, 0.8, 0],
  str: [0.4, 0, 0.42, 8000], choir: [0.4, 0, 0.5, 6500], horn: [0.56, -0.18, 0.42, 5500], flute: [0.68, 0.06, 0.46, 9500],
  buk: [0.62, 0, 0.26, 0], tom: [0.6, 0.18, 0.28, 0], kung: [0.6, -0.1, 0.16, 0], deok: [0.75, 0.2, 0.2, 9000], rim: [1.2, -0.28, 0.35, 0], shake: [1.3, 0.34, 0.1, 0], swell: [0.4, 0, 0.4, 0],
};
// 곡마다 크기를 맞춘다
const TRIM = { title: 1, town: 1, field: 1.18, night: 1.15, wild: 1.04, snow: 1.15, dusk: 1.15, dun: 1.12, battle: 0.95, bimu: 1, geomungo: 1.25, tale: 1.1 };

// 한 곡이 쓰는 믹서. 곡이 바뀌면 통째로 줄이고 버린다
class Deck {
  constructor(c, out, wet, name) {
    this.c = c; this.name = name; this.ch = {}; this.live = new Set();
    this.dry = c.createGain(); this.wet = c.createGain();
    this.dry.connect(out); this.wet.connect(wet);
    this.dry.gain.value = this.wet.gain.value = TRIM[name];
  }
  // 싸움에 얹히는 층(1 북, 2 현과 호른): 크기를 따로 여닫는다
  layer(n) {
    if (!n) return this;
    const L = this.lays ||= {};
    if (!L[n]) { const o = L[n] = { dry: this.c.createGain(), wet: this.c.createGain() }; o.dry.connect(this.dry); o.wet.connect(this.wet); o.dry.gain.value = o.wet.gain.value = 0; }
    return L[n];
  }
  heat(n, v, sec) { const o = this.layer(n), t = this.c.currentTime; for (const g of [o.dry.gain, o.wet.gain]) { g.cancelScheduledValues(t); g.setTargetAtTime(v, t, sec); } }
  // 악기의 길. side: 넓게 벌리는 악기의 왼쪽(-1)·오른쪽(1), lay: 싸움에 얹히는 층
  to(i, side = 0, lay = 0) {
    const key = i + side + '/' + lay, L = this.layer(lay);
    if (this.ch[key]) return this.ch[key];
    const c = this.c, [g, pan, send, cut] = MIX[i], n = c.createGain(), s = c.createGain();
    n.gain.value = g; s.gain.value = send;
    let end = n;
    if (cut) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; f.Q.value = 0.5; end.connect(f); end = f; }
    const p = side ? side * 0.75 : pan;
    if (p && c.createStereoPanner) { const q = c.createStereoPanner(); q.pan.value = p; end.connect(q); end = q; }
    end.connect(L.dry); end.connect(s); s.connect(L.wet);
    return (this.ch[key] = n);
  }
  fade(sec, at) {
    for (const g of [this.dry.gain, this.wet.gain]) { g.setValueAtTime(TRIM[this.name], at); g.linearRampToValueAtTime(0, at + sec); }
    for (const s of this.live) try { s.stop(at + sec + 0.05); } catch { /* 이미 끝난 소리 */ }
    this.endAt = at + sec + 0.2;
  }
  drop() { this.dry.disconnect(); this.wet.disconnect(); }
}

export class Music {
  constructor(sfx) {
    this.sfx = sfx;            // AudioContext 를 함께 쓴다
    this.ctx = null; this.out = null;
    this.mood = 'title'; this.moodAt = -99;
    this.deck = null; this.old = [];
    this.queue = []; this.nextT = 0;
    this.pos = {};             // 곡마다 어디까지 연주했는지: 다시 돌아오면 이어서 한다
    this.raw = []; this.bank = {}; this.ready = new Set();
    this.on = false; this.timer = 0;
    this.fight = [0, 0, 0];    // 싸움에 얹히는 층마다 지금 크기
    this.rnd = seeded(77);
    this.hush = false;         // 장단을 치는 동안에는 배경 음악을 끈다
    this.play = '';            // 악기를 타는 동안에는 장소의 곡 대신 이 곡을 연주한다
  }

  setMood(name) { if (PIECES[name] && name !== this.mood) { this.mood = name; this.moodAt = performance.now() / 1000; } }

  // 거문고를 타는 동안. 배경 음악을 꺼 두었어도 들린다
  // place: 직접 타는 것이 아니라 그 자리에서 들려오는 곡(배경 음악을 끄면 함께 꺼진다)
  solo(on, place = false) { this.play = on ? 'geomungo' : ''; this.place = place; if (on) this.pos.geomungo = null; this._tick(); }
  get want() { return this.play || this.mood; }

  // 싸움의 뜨거움 0..1. 북이 먼저 들어오고 커지면 현과 호른이 붙는다. 싸움이 끝나면 천천히 잦아든다
  setHeat(h) {
    const ease = Math.max(0, Math.min(1, (h - 0.4) / 0.4)), want = [0, h > 0 ? 0.46 + 0.14 * h : 0, 1.35 * ease * ease * (3 - 2 * ease)];
    for (const n of [1, 2]) if (Math.abs(want[n] - this.fight[n]) > 0.04 || (!want[n] && this.fight[n])) { const up = want[n] > this.fight[n]; this.fight[n] = want[n]; this.deck?.heat(n, want[n], up ? 0.35 : 1.4); }
  }

  start() {
    if (this.timer) return;
    this.timer = setInterval(() => this._tick(), 160);
    if (state.settings.bgm !== false) this._bake();
  }
  stop() {
    clearInterval(this.timer); this.timer = 0;
    if (this.out) this.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.3);
    this.on = false;
  }

  // ---- 악기 굽기: 일꾼 스레드에 맡기고, 안 되는 기기에서는 틈틈이 직접 굽는다
  _bake() {
    if (this.baking) return;
    this.baking = true;
    const left = Object.keys(BANK), got = (r) => { this.raw.push(r); if (r.last) left.splice(left.indexOf(r.k), 1); };
    const self = () => {
      const jobs = left.flatMap((k) => { this.raw = this.raw.filter((r) => r.k !== k); delete this.bank[k]; return BANK[k].map((s, n) => [k, s, n === BANK[k].length - 1]); });
      const next = () => { const j = jobs.shift(); if (!j) return; const r = j[1].make(); got({ k: j[0], m: j[1].m, f: r.f, loop: !!r.loop, data: r.data, last: j[2] }); setTimeout(next, 60); };
      next();
    };
    try {
      const w = new Worker(new URL('./music/worker.js', import.meta.url), { type: 'module' });
      w.onmessage = ({ data }) => { if (data.ir) { this._echo(data.ir); this.worker = null; w.terminate(); } else got(data); };
      w.onerror = () => { w.terminate(); this.worker = null; if (this.ctx && !this.conv.buffer) this._echo(room(this.ctx.sampleRate)); if (left.length) self(); };
      w.postMessage([...left]);
      this.worker = w;
    } catch { self(); }
  }
  // 구운 소리를 소리판에 올린다
  _load() {
    for (const r of this.raw) {
      const b = this.ctx.createBuffer(1, r.data.length, SR);
      b.copyToChannel(r.data, 0);
      (this.bank[r.k] ||= []).push({ m: r.m, f: r.f, loop: r.loop, b });
      if (r.last) this.ready.add(r.k);
    }
    this.raw = [];
  }

  _attach(ctx, dest) {
    this.ctx = ctx;
    const out = this.out = ctx.createGain();
    out.gain.value = 0;
    // 바탕의 웅웅거림을 덜고 고르게 다진다
    const hp = ctx.createBiquadFilter(), glue = ctx.createDynamicsCompressor();
    hp.type = 'highpass'; hp.frequency.value = 52; hp.Q.value = 0.7;
    glue.threshold.value = -20; glue.knee.value = 14; glue.ratio.value = 2.2; glue.attack.value = 0.02; glue.release.value = 0.25;
    this.sum = ctx.createGain();
    this.sum.connect(hp); hp.connect(glue); glue.connect(out); out.connect(dest);
    // 울림
    this.wet = ctx.createGain();
    this.conv = ctx.createConvolver(); this.conv.normalize = false;
    this.wet.connect(this.conv); this.conv.connect(this.sum);
    if (this.worker) this.worker.postMessage({ room: ctx.sampleRate }); else this._echo(room(ctx.sampleRate));
    // 고르지 않은 흔들림: 대금의 음높이와 세기에 조금씩 섞는다
    const d = drift(), db = ctx.createBuffer(1, d.length, 8000);
    db.copyToChannel(d, 0);
    this.sway = ctx.createBufferSource(); this.sway.buffer = db; this.sway.loop = true; this.sway.start();
    this.nextT = ctx.currentTime + 0.3;
  }

  _echo(ir) {
    const b = this.ctx.createBuffer(2, ir[0].length, this.ctx.sampleRate);
    ir.forEach((x, i) => b.copyToChannel(x, i));
    this.conv.buffer = b;
  }

  // 장터에서 바로 울리는 소리: 구운 악기 하나를 at(소리 시계의 초)에 낸다. 배경 음악을 꺼 두었어도 들린다. 아직 굽는 중이면 false
  tap(i, v = 1, { at = 0, m = 0, dur = 0, pan = 0, buf = null } = {}) {
    const c = this.sfx.ctx; if (!state.settings.sfx || !c || c.state !== 'running') return false;
    this._bake(); if (!this.ctx) this._attach(c, this.sfx.bus || c.destination); if (this.raw.length) this._load();
    if (!buf && !this.ready.has(i)) return false;
    const s = buf ? { b: buf } : this._pick(i, m), n = c.createBufferSource(), g = c.createGain(), t = Math.max(c.currentTime, at), gain = v * (MIX[i]?.[0] ?? 1); n.buffer = s.b; n.loop = !!s.loop; if (s.f) n.playbackRate.value = hz(m) / s.f; else n.playbackRate.value = 0.985 + Math.random() * 0.03;
    if (s.loop) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.045); } else g.gain.setValueAtTime(gain, t);
    if (dur) { g.gain.setTargetAtTime(0, t + dur, s.loop ? 0.06 : 0.12); }
    n.connect(g); let end = g; if (pan && c.createStereoPanner) { end = c.createStereoPanner(); end.pan.value = pan; g.connect(end); } end.connect(this.sfx.hits || this.sfx.master || c.destination); n.start(t, s.loop ? Math.random() * s.b.duration : 0); if (dur) n.stop(t + dur + 0.6);
    n.onended = () => { n.disconnect(); g.disconnect(); if (end !== g) end.disconnect(); }; return n;
  }
  _tick() {
    const sctx = this.sfx.ctx;
    if (!sctx || sctx.state !== 'running') return;
    const want = !this.hush && (state.settings.bgm !== false || (this.play && !this.place && state.settings.sfx)) && !document.hidden;
    if (want) this._bake();
    if (!this.ctx) { if (!want) return; this._attach(sctx, this.sfx.bus || sctx.destination); }
    if (this.raw.length) this._load();
    const now = this.ctx.currentTime;
    if (want !== this.on) { this.on = want; this.out.gain.setTargetAtTime(want ? LEVEL : 0, now, want ? 0.6 : 0.25); }
    if (!this.on) return;
    this.old = this.old.filter((d) => { if (d.endAt > now) return true; d.drop(); return false; });
    // 곡 바꾸기: 경계에서 오락가락할 때 곡이 널뛰지 않게 조금 기다린다. 싸움은 바로
    const cur = this.deck?.name, mood = this.want, urgent = mood === 'battle' || mood === 'bimu' || cur === 'bimu' || cur === 'title' || mood === 'title' || this.play || cur === 'geomungo';
    if (cur !== mood && (!cur || urgent || performance.now() / 1000 - this.moodAt > 4)) this._switch(now);
    if (!this.deck) return;
    // 화면이 멎었다 풀리면 밀린 만큼 통째로 늦춘다
    const first = this.queue.length ? this.queue[0].at : this.nextT;
    if (first < now + 0.02) { const d = now + 0.08 - first; for (const q of this.queue) q.at += d; this.nextT += d; }
    this.schedule(now + AHEAD);
  }

  _switch(now) {
    if (!this.conv.buffer) return;
    const mood = this.want, quick = mood === 'battle' || mood === 'bimu' || mood === 'geomungo';
    for (const i of this._needs(mood)) if (!this.ready.has(i)) return;       // 아직 굽는 중
    if (this.deck) { const sec = quick ? 0.9 : 3; this.deck.fade(sec, now); this.old.push(this.deck); this.queue = []; this.nextT = now + sec * (quick ? 0.5 : 0.75); }
    else this.nextT = Math.max(this.nextT, now + 0.15);
    this.deck = new Deck(this.ctx, this.sum, this.wet, mood);
    for (const n of [1, 2]) if (this.fight[n]) this.deck.heat(n, this.fight[n], 0.3);
    if (mood === 'battle' || mood === 'bimu') this.pos[mood] = null;                           // 싸움은 늘 처음부터
  }
  _needs(name) { return (this._need ||= {})[name] ||= needs(name); }

  // until 시각까지의 음을 미리 예약한다
  schedule(until) {
    while (this.nextT < until + 1.5) this._section();
    while (this.queue.length && this.queue[0].at < until) { const { e, at } = this.queue.shift(); if (!e.lay || (this.fight[e.lay] > 0 && this.ready.has(e.i))) this._note(e, Math.max(at, 0)); }
  }

  // 다음 구절을 펼쳐 줄 세운다. 사람이 치듯 때와 세기를 아주 조금 흩뜨린다
  _section() {
    const name = this.deck.name, P = PIECES[name], p = this.pos[name] ||= { form: 0, i: 0 }, spb = 60 / P.bpm, f = P.forms[p.form % P.forms.length], [sec, parts] = f[p.i];
    const { evs, beats } = play(name, sec, parts), loose = name === 'battle' ? 0.004 : 0.011;
    if (hunts(name)) for (const n of [1, 2]) for (const e of play(name, sec, 'h' + n).evs) evs.push({ ...e, lay: n });
    for (const e of evs) {
      const at = this.nextT + e.t * spb - (e.back || 0) + (e.wide ? 0 : (this.rnd() - 0.4) * loose);
      this.queue.push({ at, e: { ...e, v: e.v * (0.93 + this.rnd() * 0.14), spb } });
    }
    this.queue.sort((a, b) => a.at - b.at);
    this.nextT += beats * spb;
    if (++p.i >= f.length) { p.i = 0; p.form++; }
  }

  // ---- 한 음
  _pick(i, m) { let best = null; for (const s of this.bank[i]) if (!best || Math.abs(s.m - m) < Math.abs(best.m - m)) best = s; return best; }
  _src(s, m, t, off = 0) {
    const n = this.ctx.createBufferSource();
    n.buffer = s.b; n.loop = s.loop;
    if (s.f) n.playbackRate.value = hz(m) / s.f;
    n.start(t, off);
    const live = this.deck.live;
    live.add(n); n.onended = () => { live.delete(n); n.disconnect(); };
    return n;
  }
  _note(e, t) {
    if (e.notes) return this._phrase(e, t);
    const c = this.ctx, s = this._pick(e.i, e.m), dur = (e.d || 0) * e.spb;
    if (!s.f || e.i === 'bell') { const g = c.createGain(), n = this._src(s, e.m, t); if (!s.f) n.playbackRate.value = 0.98 + this.rnd() * 0.04; g.gain.value = e.v; n.connect(g); g.connect(this.deck.to(e.i, 0, e.lay)); return; }
    if (s.loop) return this._bow(e, s, t, dur);
    // 뜯거나 두드리는 소리: 여리게 칠수록 어둡다
    const g = c.createGain(), lp = c.createBiquadFilter(), n = this._src(s, e.m, t), f = hz(e.m), end = t + dur, r = e.i === 'bass' ? 0.09 : e.i === 'gaya' ? 0.5 : 0.45;
    lp.type = 'lowpass'; lp.Q.value = 0.4; lp.frequency.value = Math.min(12000, 900 + f * 3 + 7500 * e.v * e.v);
    g.gain.setValueAtTime(e.v, t); g.gain.setValueAtTime(e.v, end); g.gain.setTargetAtTime(0, end, r / 3);
    n.connect(lp); lp.connect(g); g.connect(this.deck.to(e.i));
    n.stop(end + r * 2.2);
    if (e.i === 'gaya' && e.lead) this._bend(n.playbackRate, e, t, dur, hz(e.m) / s.f);
  }
  // 가야금 농현: 긴 음은 줄을 눌러 떨고, 가끔 아래에서 밀어 올린다
  _bend(p, e, t, dur, r) {
    if (e.grace) { p.setValueAtTime(r * 2 ** (-2 / 12), t); p.setValueAtTime(r * 2 ** (-2 / 12), t + 0.07); p.linearRampToValueAtTime(r, t + 0.12); }
    if (dur < 0.75) return;
    const f = 5.1, a = 0.0105, t0 = t + 0.3, n = Math.floor(Math.min(dur - 0.3, 1.6) * f * 2);
    p.setValueAtTime(r, t0);
    for (let k = 1; k <= n; k++) p.linearRampToValueAtTime(r * (1 + (k % 2 ? 1 : -0.35) * a * Math.min(1, k / 3) * (1 - k / (n + 1) * 0.6)), t0 + k / (f * 2));
    p.linearRampToValueAtTime(r, t0 + (n + 1) / (f * 2));
  }
  // 켜거나 부는 여럿: 서서히 차올랐다 빠진다. 넓은 소리는 같은 고리의 다른 자리 둘을 양쪽에 놓는다
  _bow(e, s, t, dur) {
    const c = this.ctx, end = Math.max(t + (e.a || 0.05), t + dur), a = Math.min(e.a || 0.05, Math.max(0.02, dur * 0.6)), r = e.r || 0.3, len = s.b.duration;
    for (const side of e.wide ? [-1, 1] : [0]) {
      const g = c.createGain(), v = e.wide ? e.v * 0.75 : e.v, n = this._src(s, e.m, t, this.rnd() * len * 0.98);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a);
      if (e.short) g.gain.setTargetAtTime(v * 0.35, t + a, 0.07);
      g.gain.setTargetAtTime(0, end, r / 3);
      n.connect(g); g.connect(this.deck.to(e.i, side, e.lay));
      n.stop(end + r * 2);
    }
  }
  // 대금 한 숨: 한 소리를 끊지 않고 음을 옮겨 가며, 긴 음은 뒤로 갈수록 떤다
  _phrase(e, t) {
    const c = this.ctx, B = e.spb, ns = e.notes, mid = ns.reduce((a, n) => a + n.m * n.d, 0) / ns.reduce((a, n) => a + n.d, 0), s = this._pick(e.i, mid), g = c.createGain(), n = this._src(s, ns[0].m, t, this.rnd() * s.b.duration * 0.9), p = n.playbackRate, to = this.deck.to(e.i), lp = c.createBiquadFilter();
    // 세게 불수록 밝다
    lp.type = 'lowpass'; lp.Q.value = 0.5; lp.frequency.setValueAtTime(1500, t);
    const b0 = this.bank.breath[0], puff = (at, m, v) => { const x = this._src(b0, m, at), y = c.createGain(); y.gain.value = v; x.connect(y); y.connect(to); };
    const lfo = c.createOscillator(), dep = c.createGain(), trem = c.createGain();
    lfo.frequency.value = 4.9 + this.rnd() * 0.5; lfo.connect(dep); dep.connect(p); lfo.connect(trem); trem.connect(g.gain);
    const sp = c.createGain(), sg = c.createGain(), sl = c.createGain();
    sp.gain.value = (hz(mid) / s.f) * 0.0032; sg.gain.value = e.v * 0.08; sl.gain.value = 0.7;
    this.sway.connect(sp); sp.connect(p); this.sway.connect(sg); sg.connect(g.gain); this.sway.connect(sl); sl.connect(lfo.frequency);
    dep.gain.setValueAtTime(0, t); trem.gain.setValueAtTime(0, t); g.gain.setValueAtTime(0, t);
    ns.forEach((q, k) => {
      const at = t + q.t * B, d = q.d * B, r = hz(q.m) / s.f, v = e.v * (q.d >= 1.5 ? 1 : 0.86);
      // 첫 음은 살짝 아래에서 밀어 올리고, 이어지는 음은 미끄러지듯 옮긴다
      if (!k) { p.setValueAtTime(r * 0.972, at); p.setTargetAtTime(r, at + 0.02, 0.035); g.gain.linearRampToValueAtTime(v * 0.9, at + 0.1); puff(at, q.m, v * 0.34); } else { p.setTargetAtTime(r, at - 0.015, 0.018); g.gain.setTargetAtTime(v * 0.72, at - 0.03, 0.018); g.gain.setTargetAtTime(v, at + 0.03, 0.05); if (q.d >= 1) puff(at - 0.01, q.m, v * 0.13); }
      lp.frequency.setTargetAtTime(2600 + 4200 * v, at + 0.02, 0.08); if (d > 0.7) lp.frequency.setTargetAtTime(2000 + 2200 * v, at + d * 0.55, d * 0.3);
      dep.gain.setTargetAtTime(0, at, 0.04); trem.gain.setTargetAtTime(0, at, 0.04);
      if (d > 0.7) { const w = at + Math.min(0.45, d * 0.35); dep.gain.setTargetAtTime(r * 0.0085, w, 0.3); trem.gain.setTargetAtTime(v * 0.07, w, 0.3); g.gain.setTargetAtTime(v * 1.12, at + 0.15, d * 0.3); g.gain.setTargetAtTime(v * 0.75, at + d * 0.62, d * 0.25); }
    });
    const l = ns[ns.length - 1], end = t + (l.t + l.d) * B;
    g.gain.setTargetAtTime(0, end - 0.05, 0.085);
    n.connect(lp); lp.connect(g); g.connect(to);
    lfo.start(t); lfo.stop(end + 0.7); n.stop(end + 0.7);
    lfo.onended = () => { this.sway.disconnect(sp); this.sway.disconnect(sg); this.sway.disconnect(sl); };
  }
}

// 배경 음악 연주기: 악보(music/score.js)를 읽어 악기 녹음(music/samples.js)과 계산해 구운 악기(music/instruments.js)로 그때그때 연주한다.
// 장소가 바뀌면 다음 곡으로 부드럽게 넘어가고, 한 바퀴 돌 때마다 편곡이 달라진다. 싸움이 커지면 같은 곡이 북과 금관을 앞세운 편곡으로 바뀐다.
import { state } from './state.js';
import { BANK, SR, hz, room, drift } from './music/instruments.js';
import { PACK_OF, fetchPack } from './music/samples.js';
import { PIECES, play, needs, hunts } from './music/score.js';
import { seeded } from './hitsound.js';

const LEVEL = 0.28, AHEAD = 1.1, PATIENCE = 9000;                       // PATIENCE: 녹음을 이만큼(ms) 기다려도 다 못 받으면 구운 악기로 먼저 시작한다
// 악기마다: 크기, 자리(왼쪽 -1 … 1 오른쪽), 울림으로 보내는 몫, 높은 소리 깎기(Hz)
const MIX = {
  vln: [1.9, -0.34, 0.42, 0], vla: [1.5, 0.16, 0.4, 0], vc: [1.4, 0.34, 0.36, 0], cb: [1.3, 0.22, 0.26, 0], spic: [1, 0.1, 0.32, 0], pizz: [1.15, 0.14, 0.34, 0],
  horn: [1.25, -0.22, 0.56, 0], tbn: [1.2, 0.3, 0.44, 0], tpt: [1.5, 0.12, 0.5, 0], flute: [1.45, 0.05, 0.46, 0], piri: [1.8, -0.08, 0.42, 0],
  piano: [1.2, -0.12, 0.3, 0], harp: [0.72, -0.42, 0.4, 0], glock: [2.4, -0.5, 0.6, 0], gaya: [1.4, 0.26, 0.32, 0],
  timp: [1.2, 0, 0.34, 0], roll: [1.2, 0, 0.36, 0], gran: [1, 0, 0.34, 0], crash: [0.7, 0.2, 0.3, 0], snare: [0.8, 0.14, 0.34, 0], tri: [1.8, 0.4, 0.4, 0], clave: [1.4, -0.36, 0.4, 0], wood: [1.9, 0.36, 0.36, 0],
  str: [0.4, 0, 0.42, 8000], choir: [0.4, 0, 0.5, 6500], bass: [0.55, 0, 0.04, 2400], bell: [0.5, -0.4, 0.8, 0], breath: [0.68, 0.05, 0.46, 9500],
  buk: [0.62, 0, 0.26, 0], tom: [0.6, 0.18, 0.28, 0], kung: [0.6, -0.1, 0.16, 0], deok: [0.75, 0.2, 0.2, 9000], rim: [1.2, -0.28, 0.35, 0], shake: [1.3, 0.34, 0.1, 0], swell: [0.4, 0, 0.4, 0],
};
// 녹음을 못 받았을 때 대신할 구운 악기와 크기
const PLAIN = { vln: ['str', 0.4], vla: ['str', 0.4], vc: ['str', 0.4], cb: ['str', 0.4], spic: ['str', 0.5], pizz: ['gaya', 0.6], horn: ['horn', 0.5], tbn: ['horn', 0.5], tpt: ['horn', 0.4], flute: ['flute', 0.7], piri: ['flute', 0.6], piano: ['piano', 0.8], harp: ['piano', 0.6], glock: ['bell', 0.4], gaya: ['gaya', 0.8], timp: ['buk', 0.5], roll: ['', 0], gran: ['buk', 0.7], crash: ['', 0], snare: ['deok', 0.5], tri: ['', 0], clave: ['rim', 0.6], wood: ['rim', 0.7] };
const SPARE = ['piano', 'gaya', 'str', 'horn', 'flute'], BAKED = Object.keys(BANK).filter((k) => !SPARE.includes(k));
// 곡마다 크기를 맞춘다
const TRIM = { title: 1, town: 1, field: 1, night: 1.1, wood: 1, maple: 1, wild: 0.93, snow: 1, dusk: 1, starry: 1, crow: 0.95, dun: 0.95, battle: 1, doom: 1, bimu: 0.95, win: 1, geomungo: 1.25, tale: 1.12 };
// 바로 넘어가야 하는 곡
const FIGHT = new Set(['battle', 'doom', 'bimu']), QUICK = new Set([...FIGHT, 'geomungo', 'win']);

// 한 곡이 쓰는 믹서. 곡이 바뀌면 통째로 줄이고 버린다
class Deck {
  constructor(c, out, wet, name) {
    this.c = c; this.name = name; this.ch = {}; this.live = new Set();
    this.dry = c.createGain(); this.wet = c.createGain();
    this.dry.connect(out); this.wet.connect(wet);
    this.dry.gain.value = this.wet.gain.value = TRIM[name];
  }
  // 층(1 북, 2 현과 금관: 싸움이 커지면 열린다. 3 평소의 가락: 싸움이 커지면 물러선다): 크기를 따로 여닫는다
  layer(n) {
    if (!n) return this;
    const L = this.lays ||= {};
    if (!L[n]) { const o = L[n] = { dry: this.c.createGain(), wet: this.c.createGain() }; o.dry.connect(this.dry); o.wet.connect(this.wet); o.dry.gain.value = o.wet.gain.value = n === 3 ? 1 : 0; }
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
    this.raw = []; this.bank = {}; this.ready = new Set(); this.real = {}; this.asked = {}; this.askAt = 0;     // bank: 구운 악기, real: 녹음한 악기
    this.on = false; this.timer = 0;
    this.fight = [0, 0, 0, 1]; // 층마다 지금 크기
    this.peak = false;         // 우두머리의 힘이 얼마 남지 않았다: 마지막 대목으로
    this.winAt = 0;
    this.rnd = seeded(Date.now() % 99991);
    this.hush = false;         // 장단을 치는 동안에는 배경 음악을 끈다
    this.play = '';            // 악기를 타는 동안에는 장소의 곡 대신 이 곡을 연주한다
  }

  setMood(name) { if (PIECES[name] && name !== this.mood) { this.mood = name; this.moodAt = performance.now() / 1000; } }

  // 거문고를 타는 동안. 배경 음악을 꺼 두었어도 들린다
  // place: 직접 타는 것이 아니라 그 자리에서 들려오는 곡(배경 음악을 끄면 함께 꺼진다)
  solo(on, place = false) { this.play = on ? 'geomungo' : ''; this.place = place; if (on) this.pos.geomungo = null; this._tick(); }
  // 우두머리를 쓰러뜨린 순간: 짧은 승리의 울림을 한 번 낸다
  win() { if (this.deck && FIGHT.has(this.deck.name)) { this.pos.win = null; this.winAt = this.ctx.currentTime + 9.5; this._tick(); } }
  get want() { return this.play || (this.winAt && this.ctx.currentTime < this.winAt ? 'win' : this.mood); }

  // 싸움의 뜨거움 0..1. 북이 먼저 들어오고 커지면 현과 호른이 붙는다. 싸움이 끝나면 천천히 잦아든다
  setHeat(h) {
    const ease = Math.max(0, Math.min(1, (h - 0.4) / 0.4)), e = ease * ease * (3 - 2 * ease), want = [0, h > 0 ? 0.5 + 0.3 * h : 0, e, 1 - 0.72 * e];
    for (const n of [1, 2, 3]) if (Math.abs(want[n] - this.fight[n]) > 0.04 || (!want[n] && this.fight[n]) || (want[n] === 1 && this.fight[n] < 1)) { const up = n === 3 ? want[n] < this.fight[n] : want[n] > this.fight[n]; this.fight[n] = want[n]; this.deck?.heat(n, want[n], up ? 0.35 : 1.4); }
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

  // ---- 악기 굽기: 일꾼 스레드에 맡기고, 안 되는 기기에서는 틈틈이 직접 굽는다. 북과 합창은 늘, 나머지는 녹음을 못 받았을 때만
  _bake(list = BAKED) {
    list = list.filter((k) => !(this.baking ||= new Set()).has(k)); if (!list.length) return;
    for (const k of list) this.baking.add(k);
    const left = [...list], got = (r) => { this.raw.push(r); if (r.last) left.splice(left.indexOf(r.k), 1); };
    const self = () => {
      const jobs = left.flatMap((k) => { this.raw = this.raw.filter((r) => r.k !== k); delete this.bank[k]; return BANK[k].map((s, n) => [k, s, n === BANK[k].length - 1]); });
      const next = () => { const j = jobs.shift(); if (!j) return; const r = j[1].make(); got({ k: j[0], m: j[1].m, f: r.f, loop: !!r.loop, data: r.data, last: j[2] }); setTimeout(next, 60); };
      next();
    };
    try {
      const w = new Worker(new URL('./music/worker.js', import.meta.url), { type: 'module' }), first = list === BAKED || list.includes('buk');
      w.onmessage = ({ data }) => { if (data.ir) { this._echo(data.ir); this.worker = null; w.terminate(); } else { got(data); if (!first && !left.length) w.terminate(); } };
      w.onerror = () => { w.terminate(); if (this.worker === w) this.worker = null; if (first && this.ctx && !this.conv.buffer) this._echo(room(this.ctx.sampleRate)); if (left.length) self(); };
      w.postMessage(left);
      if (first) this.worker = w;
    } catch { self(); }
  }
  // ---- 악기 녹음 받기: 지금 곡에 필요한 묶음부터 하나씩. 못 받으면 한참 뒤에 다시 청한다
  _ask(list) {
    if (navigator.connection?.saveData) return this._bake(SPARE);         // 자료를 아끼는 기기에서는 받지 않는다
    this.askAt ||= performance.now();
    for (const p of list) if (!this.asked[p]) { this.asked[p] = 1; (this.line ||= []).push(p); }
    const next = () => {
      const p = this.line.shift(); if (!p) { this.busy = false; return; }
      this.busy = true;
      fetchPack(p, this.ctx).then((l) => { Object.assign(this.real, l); }, () => { this._bake(SPARE); setTimeout(() => { this.asked[p] = 0; }, 60000); }).then(next);
    };
    if (!this.busy && this.line?.length) next();
  }
  // 이 악기를 낼 수 있는가: 녹음이 있으면 녹음을, 없으면 구운 것을 → [소리들, 크기]
  _find(i) { if (this.real[i]) return [this.real[i], 1]; const [k, g] = PLAIN[i] || [i, 1]; return k && this.ready.has(k) ? [this.bank[k], g] : null; }
  // 구운 소리를 소리판에 올린다
  _load() {
    for (const r of this.raw) {
      const b = this.ctx.createBuffer(1, r.data.length, SR);
      b.copyToChannel(r.data, 0);
      (this.bank[r.k] ||= []).push({ m: r.m, f: r.f, loop: r.loop, b, g: 1 });
      if (r.last) this.ready.add(r.k);
    }
    this.raw = [];
  }

  _attach(ctx, dest) {
    this.ctx = ctx;
    const out = this.out = ctx.createGain();
    out.gain.value = 0;
    // 바탕의 웅웅거림을 덜고 고르게 다진다
    const hp = ctx.createBiquadFilter(), sheen = ctx.createBiquadFilter(), glue = ctx.createDynamicsCompressor();
    hp.type = 'highpass'; hp.frequency.value = 52; hp.Q.value = 0.7; sheen.type = 'highshelf'; sheen.frequency.value = 2600; sheen.gain.value = 3.5;
    glue.threshold.value = -20; glue.knee.value = 14; glue.ratio.value = 2.4; glue.attack.value = 0.02; glue.release.value = 0.25;
    this.sum = ctx.createGain();
    this.sum.connect(hp); hp.connect(sheen); sheen.connect(glue); glue.connect(out); out.connect(dest);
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
    if (!buf && PACK_OF[i]) this._ask([PACK_OF[i]]);
    if (!buf && !this._find(i)) return false;
    const s = buf ? { b: buf, g: 1 } : this._pick(i, m, v), n = c.createBufferSource(), g = c.createGain(), t = Math.max(c.currentTime, at), gain = v * (MIX[i]?.[0] ?? 1) * s.g * (s.x ?? 1); n.buffer = s.b; n.loop = !!s.loop; if (s.le) { n.loopStart = s.ls; n.loopEnd = s.le; } if (s.f) n.playbackRate.value = hz(m) / s.f; else n.playbackRate.value = 0.985 + Math.random() * 0.03;
    if (s.loop) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.045); } else g.gain.setValueAtTime(gain, t);
    if (dur) { g.gain.setTargetAtTime(0, t + dur, s.loop ? 0.06 : 0.12); }
    n.connect(g); let end = g; if (pan && c.createStereoPanner) { end = c.createStereoPanner(); end.pan.value = pan; g.connect(end); } end.connect(this.sfx.hits || this.sfx.master || c.destination); n.start(t, s.loop && !s.le ? Math.random() * s.b.duration : 0); if (dur) n.stop(t + dur + 0.6);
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
    const cur = this.deck?.name, mood = this.want, urgent = QUICK.has(mood) || cur === 'bimu' || cur === 'win' || cur === 'title' || mood === 'title' || this.play || cur === 'geomungo';
    if (cur !== mood && (!cur || urgent || performance.now() / 1000 - this.moodAt > 4)) this._switch(now);
    if (!this.deck) return;
    // 화면이 멎었다 풀리면 밀린 만큼 통째로 늦춘다
    const first = this.queue.length ? this.queue[0].at : this.nextT;
    if (first < now + 0.02) { const d = now + 0.08 - first; for (const q of this.queue) q.at += d; this.nextT += d; }
    this.schedule(now + AHEAD);
  }

  _switch(now) {
    if (!this.conv.buffer) return;
    const mood = this.want, quick = QUICK.has(mood);
    // 싸움은 늘 처음부터, 지난번과 다른 편곡으로. 다른 곡은 멈춘 데서 잇고, 처음 듣는 곡은 아무 편곡에서나 시작한다
    if (this.going !== mood) {
      const p = this.pos[mood]; this.going = mood;
      if (FIGHT.has(mood)) this.pos[mood] = { form: p ? p.form + 1 : 0, i: 0 }; else if (!p) this.pos[mood] = { form: mood === 'title' || mood === 'win' ? 0 : Math.floor(this.rnd() * 3), i: 0 };
    }
    // 곡 전체에 드는 묶음을 나오는 차례대로 청하되, 처음 두 구절에 드는 악기만 모이면 시작한다
    const { form, i: from } = this.pos[mood], f = PIECES[mood].forms, need = new Set(f[form % f.length].slice(from, from + 2).flatMap(([s, parts, up]) => play(mood, s, parts, up).evs.map((e) => e.i)));
    this._ask([...need, ...this._needs(mood)].map((i) => PACK_OF[i]).filter(Boolean));
    let all = true; for (const i of need) if (PACK_OF[i] && !this.real[i]) all = false; else if (!PACK_OF[i] && !this.ready.has(i)) return;       // 북과 합창을 아직 굽는 중
    if (!all) {
      // 녹음을 받는 중: 조금 기다려 보고, 늦으면 구운 악기로 시작한다(받는 대로 한 음씩 녹음으로 바뀐다)
      if (!navigator.connection?.saveData && performance.now() - this.askAt < PATIENCE) return;
      this._bake(SPARE); for (const i of need) if (PACK_OF[i] && PLAIN[i][0] && !this._find(i)) return;
    }
    if (this.deck) { const sec = quick ? 0.9 : FIGHT.has(this.deck.name) ? 2 : 3; this.deck.fade(sec, now); this.old.push(this.deck); this.queue = []; this.nextT = now + sec * (quick ? 0.4 : 0.75); }
    else this.nextT = Math.max(this.nextT, now + 0.15);
    this.deck = new Deck(this.ctx, this.sum, this.wet, mood);
    if (hunts(mood)) for (const n of [1, 2, 3]) if (this.fight[n] !== (n === 3 ? 1 : 0)) this.deck.heat(n, this.fight[n], 0.3);
    if (FIGHT.has(mood)) this.peak = false;
    this.going = null;
    this._ask(Object.values(PACK_OF));                                     // 나머지 묶음도 뒤에서 마저 받아 둔다
  }
  _needs(name) { return (this._need ||= {})[name] ||= needs(name); }

  // until 시각까지의 음을 미리 예약한다
  schedule(until) {
    while (this.nextT < until + 1.5) this._section();
    while (this.queue.length && this.queue[0].at < until) { const { e, at } = this.queue.shift(); if (!e.lay || this.fight[e.lay] > 0) this._note(e, Math.max(at, 0)); }
  }

  // 다음 구절을 펼쳐 줄 세운다. 사람이 치듯 때와 세기를 아주 조금 흩뜨린다
  _section() {
    const name = this.deck.name, P = PIECES[name], p = this.pos[name] ||= { form: 0, i: 0 }, spb = 60 / P.bpm; if (P.once && p.form) { this.nextT += 1; return; }
    const peak = this.peak && P.peak, f = peak || P.forms[p.form % P.forms.length], [sec, parts, up = 0] = f[p.i = peak && !p.top ? 0 : p.i % f.length];
    p.top = !!peak; const got = play(name, sec, parts, up), beats = got.beats, evs = [...got.evs], loose = FIGHT.has(name) ? 0.005 : 0.011;
    if (hunts(name)) for (const n of [1, 2]) for (const e of play(name, sec, 'h' + n, up).evs) evs.push({ ...e, lay: n });
    for (const e of evs) {
      const at = this.nextT + e.t * spb - (e.back || 0) + (e.wide ? 0 : (this.rnd() - 0.4) * loose);
      this.queue.push({ at, e: { ...e, v: e.v * (0.93 + this.rnd() * 0.14), spb } });
    }
    this.queue.sort((a, b) => a.at - b.at);
    this.nextT += beats * spb;
    if (++p.i >= f.length) { p.i = 0; p.form++; }
  }

  // ---- 한 음
  // 녹음이 여럿이면: 세기에 맞는 층에서 가장 가까운 음을, 같은 음이 둘이면 번갈아
  _pick(i, m, v = 1, soft = false) {
    const [l, x] = this._find(i), lay = soft || v < 0.4 ? 0 : 1; let best = null, n = 0;
    for (const s of l) {
      const d = Math.abs(s.m - m) + (s.lay !== undefined && s.lay !== lay ? (lay ? 40 : 3.5) : 0);
      if (!best || d < best.d - 0.01) { best = { ...s, d, x }; n = 1; } else if (Math.abs(d - best.d) < 0.01 && this.rnd() < 1 / ++n) best = { ...s, d, x };
    }
    return best;
  }
  _src(s, m, t, off = 0, bend = 1) {
    const n = this.ctx.createBufferSource();
    n.buffer = s.b; n.loop = s.loop; if (s.le) { n.loopStart = s.ls; n.loopEnd = s.le; }
    n.playbackRate.value = (s.f && m ? hz(m) / s.f : 1) * bend;
    n.start(t, off);
    const live = this.deck.live;
    live.add(n); n.onended = () => { live.delete(n); n.disconnect(); };
    return n;
  }
  _note(e, t) {
    if (!this._find(e.i)) return;
    if (e.notes) return this._phrase(e, t);
    const c = this.ctx, s = this._pick(e.i, e.m, e.v, e.soft), dur = (e.d || 0) * e.spb, v = e.v * s.g * s.x, to = (side = 0) => this.deck.to(e.i, side, e.lay);
    // 북과 쇠, 풍경: 그대로 울리게 둔다. 칠 때마다 빠르기를 조금 달리한다
    if (!e.m || e.i === 'bell' || e.i === 'timp' || !s.f) { const g = c.createGain(), n = this._src(s, e.m, t, 0, e.m ? 1 : 0.98 + this.rnd() * 0.04); g.gain.value = v; n.connect(g); g.connect(to()); return; }
    if (s.loop) return this._bow(e, s, t, dur, v, to);
    // 짧게 켜거나 뜯거나 두드리는 소리. 여리게 칠수록 어둡다
    const g = c.createGain(), n = this._src(s, e.m, t), f = hz(e.m), short = e.i === 'spic' || e.i === 'pizz', end = t + Math.max(dur, short ? 0.12 : 0.2), r = short ? 0.2 : e.i === 'bass' ? 0.09 : 0.5;
    g.gain.setValueAtTime(v, t); g.gain.setValueAtTime(v, end); g.gain.setTargetAtTime(0, end, r / 3);
    if (e.i === 'spic') n.connect(g); else { const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.4; lp.frequency.value = Math.min(14000, 1500 + f * 4 + 9000 * e.v * e.v); n.connect(lp); lp.connect(g); }
    g.connect(to());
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
  // 켜거나 부는 여럿. 가락은 활이 닿는 첫머리를 살리고 이어지는 음은 겹쳐 넘기며, 긴 음은 부풀렸다 거둔다. 깔개는 서서히 차올랐다 빠진다
  _bow(e, s, t, dur, v, to) {
    const c = this.ctx, a0 = e.ab ? e.ab * e.spb : e.a || 0.05, end = Math.max(t + a0, t + dur), a = Math.min(a0, Math.max(0.015, dur * 0.7)), r = e.r || 0.3, real = s.le > 0;
    for (const side of e.wide ? [-1, 1] : [0]) {
      const g = c.createGain(), w = e.wide ? v * 0.75 : v, off = !real ? this.rnd() * s.b.duration * 0.98 : e.slur ? 0.07 : e.lead ? 0 : this.rnd() * 0.12, n = this._src(s, e.m, t, off, e.mid ? 1 + (this.rnd() - 0.5) * 0.004 : 1), up = e.lead && e.slur ? 0.055 : a;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(e.lead && dur > 0.9 ? w * 0.86 : w, t + up);
      if (e.lead && dur > 0.9) { g.gain.linearRampToValueAtTime(w * 1.08, t + dur * 0.45); g.gain.linearRampToValueAtTime(w * 0.82, end); }
      g.gain.setTargetAtTime(0, end, r / 3);
      n.connect(g); g.connect(to(side));
      n.stop(end + r * 2);
    }
  }
  // 대금과 피리 한 숨: 음마다 소리를 갈아타되 미끄러지듯 이어 붙이고, 긴 음은 뒤로 갈수록 떤다
  _phrase(e, t) {
    const c = this.ctx, B = e.spb, ns = e.notes, reed = e.i === 'piri', out = c.createGain(), lp = c.createBiquadFilter(), to = this.deck.to(e.i, 0, e.lay), l = ns[ns.length - 1], end = t + (l.t + l.d) * B;
    lp.type = 'lowpass'; lp.Q.value = 0.4; lp.frequency.setValueAtTime(reed ? 5200 : 4200, t); out.connect(lp); lp.connect(to);
    // 떨림(요성)과 고르지 않은 숨은 한 숨 동안 함께 쓴다
    const lfo = c.createOscillator(), dep = c.createGain(), trem = c.createGain(), sway = c.createGain(), mod = c.createGain(), sl = c.createGain();
    lfo.frequency.value = (reed ? 5.4 : 4.9) + this.rnd() * 0.5; sl.gain.value = 0.7; sway.gain.value = 0.0026; dep.gain.setValueAtTime(0, t); trem.gain.setValueAtTime(0, t);
    lfo.connect(dep); dep.connect(mod); this.sway.connect(sway); sway.connect(mod); lfo.connect(trem); trem.connect(out.gain); this.sway.connect(sl); sl.connect(lfo.frequency);
    const breath = this._find('breath')?.[0][0], puff = (at, m, v) => { if (!breath) return; const x = this._src(breath, m, at), y = c.createGain(); y.gain.value = v; x.connect(y); y.connect(this.deck.to('breath', 0, e.lay)); };
    ns.forEach((q, k) => {
      const at = t + q.t * B, d = q.d * B, s = this._pick(e.i, q.m), r = hz(q.m) / s.f, v = e.v * s.x * (q.d >= 1.5 ? 1 : 0.88), prev = k ? ns[k - 1].m - q.m : 0, last = k === ns.length - 1, real = s.le > 0;
      const g = c.createGain(), rel = c.createGain(), n = this._src(s, q.m, k ? at - 0.02 : at, real ? (k ? 0.11 : 0) : this.rnd() * s.b.duration * 0.9), p = n.playbackRate;
      rel.gain.value = r; mod.connect(rel); rel.connect(p); n.connect(g); g.connect(out);
      // 첫 음은 살짝 아래에서 밀어 올리고, 이어지는 음은 앞 음에서 미끄러져 온다. 긴 음은 가끔 위에서 꺾어 내린다
      if (!k) { p.setValueAtTime(r * 0.974, at); p.setTargetAtTime(r, at + 0.02, 0.035); }
      else if (d > 0.7 && k % 3 === 1 && Math.abs(prev) < 6) { const u = r * 2 ** (1.7 / 12); p.setValueAtTime(u, at - 0.02); p.setValueAtTime(u, at + 0.07); p.setTargetAtTime(r, at + 0.08, 0.028); }
      else { p.setValueAtTime(r * 2 ** ((Math.sign(prev) * Math.min(1.6, Math.abs(prev) * 0.6)) / 12), at - 0.02); p.setTargetAtTime(r, at, 0.02); }
      g.gain.setValueAtTime(0, k ? at - 0.02 : at); g.gain.linearRampToValueAtTime(v * (d > 0.7 ? 0.86 : 1), at + (k ? 0.03 : 0.07));
      if (d > 0.7) { g.gain.linearRampToValueAtTime(v * 1.1, at + d * 0.45); g.gain.linearRampToValueAtTime(v * 0.78, at + d); const w = at + Math.min(0.4, d * 0.32); dep.gain.setTargetAtTime(reed ? 0.0095 : 0.0068, w, 0.25); trem.gain.setTargetAtTime(0.06, w, 0.3); }
      if (k) { dep.gain.setTargetAtTime(0.0012, at, 0.04); trem.gain.setTargetAtTime(0, at, 0.04); }
      g.gain.setTargetAtTime(0, at + d - (last ? 0.04 : 0), last ? 0.08 : 0.016); n.stop(at + d + (last ? 0.6 : 0.12));
      if (!reed && (!k || q.d >= 1)) puff(at - 0.01, q.m, v * (k ? 0.1 : 0.26));
      lp.frequency.setTargetAtTime((reed ? 5200 : 3800) + 5200 * v, at, 0.08);
    });
    lfo.start(t); lfo.stop(end + 0.7);
    lfo.onended = () => { this.sway.disconnect(sway); this.sway.disconnect(sl); lp.disconnect(); };
  }
}

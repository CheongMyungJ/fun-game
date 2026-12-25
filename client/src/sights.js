// 볼거리와 놀이: 가까이 가면 단추가 뜨고, 놀이마다 화면과 셈을 맡는다. 규칙과 자리는 shared/sights.js, 서버는 server/game/sights.js, 그림은 engine/sightfx.js, 조작판은 ui/sighthud.js
import { PLAY, playNear, SIGHT_BY_ID, playedToday, KITE_SEC, KITE_MAX, CASTLE_TAPS, BELL_HZ, BELL_ROUNDS, STAR_LEAD, STAR_N, cleanSg } from '@shared/sights.js';
import { BELLS, DUNE, FLOE, KITE } from '@shared/world.js';
import { isNight } from '@shared/fishing.js';
import { state, events, serverNow } from './state.js';
import { net } from './net.js';
import { SightFx, WHALE_SEC } from './engine/sightfx.js';
import { groundAt } from './engine/terrain.js';
import { SightHud } from './ui/sighthud.js';
import { buzz } from './impact.js';

const PI = Math.PI, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), LOCK = new Set(['kite', 'castle', 'bells', 'fly', 'pick', 'whale']);
export class Sights {
  constructor(game) {
    this.game = game; this.play = null; this.hold = false; this.fx = new SightFx(game); this.hud = new SightHud(this, game); this.world = null;
    net.on('sight', (m) => this._msg(m)); events.on('welcome', (m) => { this.reset(); this._world(m.sights || {}, true); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.play && this.play.k !== 'fly') this.quit(); });
  }
  get lock() { return !!this.play && LOCK.has(this.play.k); }      // 놀이가 화면을 맡아 걷기와 싸움을 멈춘다
  reset() { this.stop(); for (const id of [...this.fx.kites.keys()]) this.fx.kiteOff(id, true); }
  _who(id) { return id === state.me?.id ? this.game.ents.me : this.game.ents.get(id); }
  _world(w, now) { const was = this.world || {}; this.world = { ...was, ...w }; if (w.castle !== undefined) this.fx.castle(w.castle, now); if (!now && w.lamp && w.lamp !== was.lamp) this.fx.lampOn(); }
  // 볼거리까지 걸어가기
  go(id) { const s = SIGHT_BY_ID[id]; return this.game.nav.go({ type: 'point', x: s.x, z: s.z, r: s.act ? Math.min(6, PLAY[s.act].reach - 2) : 5, label: s.name, area: '' }); }

  // ---------------------------------------------------------- 단추
  interact(ent) {
    if (!state.sg || state.run || state.room || state.me.dead || this.play || ent.beast || ent.jump) return null;
    const s = playNear(ent.x, ent.z); if (!s) return null; const k = s.act, w = this.world || {}, now = serverNow();
    if (k === 'lamp' && (!isNight(state.day) || w.lamp > now)) return null; if (k === 'pyre' && w.fire > now) return null;
    return { type: 'sight', key: k, label: PLAY[k].verb, icon: PLAY[k].icon };
  }
  act(it) {
    const g = this.game, k = it.key, send = (o) => net.send({ t: 'sight', a: k, ...o }); if (g.player.busy() || g.player.dodge) return; g.sfx.play('ui'); g.riding.off();
    if (k === 'wind') { this._begin('pick'); this.hud.wind((to) => { this.play = null; this._lock(); send({ to }); }); }
    else if (k === 'wish') { this._begin('pick'); this.hud.wish(this.world?.wish || [], (i) => { this.play = null; this._lock(); send({ i }); }); }
    else if (k === 'kite' || k === 'castle' || k === 'bells' || k === 'stars') { this._begin('pick'); this.hud.how(k, () => { this.play = null; this._lock(); send({ k: 'go' }); }); }
    else send({});
  }
  _begin(k, more) { this.play = { k, t: 0, ...more }; const g = this.game; g.input.reset(); g.player.attackHeld = false; g.player.vx = g.player.vz = 0; g.player._itKey = null; g.nav.stop?.(); if (state.auto) g.player.setAuto?.(false); this._lock(); }
  _lock() { document.body.classList.toggle('sight-on', this.lock); document.body.classList.toggle('sight-stars', this.play?.k === 'stars'); }
  // 스스로 그만둔다
  quit() { const p = this.play; if (!p || p.k === 'fly') return; if (p.k === 'kite' && !p.over) { this._kiteEnd(); return; } if (p.k === 'castle' && p.n > 0 && !p.over) { this._castleEnd(); return; } if (p.k !== 'pick') net.send({ t: 'sight', a: p.k, k: 'quit' }); this.stop(); }
  stop() {
    const p = this.play; this.play = null; this.hold = false; this.hud.close(); this._lock(); if (!p) return; const me = this.game.ents.me; if (p.k !== 'pick') { me?.model?.stop?.(); } if (p.cam) this.game.cam.talk(null); if (p.k === 'bells') this.game.music.hush = false; if (p.k === 'stars') this.fx.clearStars(); this.game.player._itKey = null;
  }

  // ---------------------------------------------------------- 서버의 말
  _msg(m) {
    const g = this.game, ent = m.id !== undefined ? this._who(m.id) : null, mine = ent && ent === g.ents.me;
    switch (m.s) {
      case 'w': { const { t, s, ...w } = m; void t; void s; if (w.tide) { g.sfx.play('splash'); if (this._near(DUNE.castle, 60)) g.hud.toast('밀물이 들어 모래성이 바다로 돌아갔습니다. 다시 쌓을 수 있습니다.'); } this._world(w); return; }
      case 'me': state.sg = cleanSg(m.sg); events.emit('sg', {}); g.player._itKey = null; return;
      case 'found': g.sfx.play('found'); this.hud.found(m.id); return;
      case 'on': if (mine) this._start(m.k); else if (ent) { if (m.k === 'kite') this.fx.kiteOn(ent, ent.id % 4); else ent.model?.play?.('k_sand', 9999, { loop: true }); } return;
      case 'off': if (mine) { if (this.play && !this.play.over && this.play.k === m.k) { this.stop(); if (m.why === 'far') g.hud.toast('놀이를 그만두었습니다.'); } } else if (ent && m.k === 'castle') ent.model?.stop?.(); if (ent && m.k === 'kite') this.fx.kiteOff(ent.id); return;
      case 'offer': if (ent) { this.fx.offer(ent); if (this._near([ent.x, ent.z], 40)) g.sfx.play('fire'); } return;
      case 'boon': if (!ent) return; if (m.k === 'whale') { if (this._near([ent.x, ent.z], 90)) this.fx.whale(); ent.model?.play?.('e_deepbow', 2.4); if (mine) { this._begin('whale', { cam: 1 }); this.hud.whale(); } } else { ent.model?.play?.('e_stretch', 2.6); g.fx.aura(ent.x, ent.y, ent.z, { color: '#ffcf70', dur: 2.4, rad: 1, height: 2.6 }); g.fx.pillar(ent.x, ent.z, { color: '#ffe0a0', rad: 1.3, height: 9, life: 1.8 }); if (mine) g.sfx.play('boon'); } return;
      case 'dial': g.sfx.play('chime'); this._begin('pick'); this.hud.dial(m.i, m.first); g.fx.sigil(g.ents.me.x, g.ents.me.z, { rad: 3.4, color: '#a8b8ff', life: 2.2 }); return;
      case 'wish': if (ent) { this.fx.launch(ent.x + Math.sin(ent.r) * 0.6, ent.y + 1.5, ent.z + Math.cos(ent.r) * 0.6, 0.6); ent.model?.play?.('e_heart', 2.2); if (this._near([ent.x, ent.z], 40)) g.sfx.play('lampup'); } return;
      case 'seal': if (ent) { ent.model?.play?.('e_wave', 1.6); ent.r = Math.atan2(FLOE.rock[0] - ent.x, FLOE.rock[1] - ent.z); this.fx.feed(ent, g.sfx); } return;
      case 'wind': if (ent) this._fly(ent, m); return;
      case 'kite': this._result(`${m.h}자`, m.top ? '지금까지 가장 높이 날렸습니다!' : m.h < 40 ? '조금만 더 높이 날려 보세요' : `가장 높이 ${m.best}자`, m.top || m.h >= 40); return;
      case 'bells': if (m.k === 'seq') this._bellSeq(m); else { const all = m.r >= BELL_ROUNDS; if (this.play?.k === 'bells') this.play.over = true; setTimeout(() => { if (this.play?.k === 'bells') this.stop(); this._result(all ? '다섯 가락을 모두 맞혔습니다!' : m.r ? `${m.r}가락을 맞혔습니다` : '첫 가락부터 어렵지요', m.top && m.r ? '지금까지 가장 많이 맞혔습니다' : `가장 많이 ${m.best}가락`, m.r > 0); }, all ? 1500 : 1000); } return;
      case 'chime': m.seq.forEach((i, n) => setTimeout(() => this.fx.chime(i), n * 520)); return;
      case 'stars': this._star(m); return;
    }
  }
  _near(p, d) { const me = this.game.ents.me; return me && Math.hypot(me.x - p[0], me.z - p[1]) < d; }
  _result(t, s, ok) { this.game.hud.center(t, s, ok ? 'gold' : ''); this.game.sfx.play(ok ? 'clear' : 'fail'); }

  _start(k) {
    const g = this.game, me = g.ents.me;
    if (k === 'kite') {
      const yaw = Math.atan2(KITE.x - me.x, KITE.z - me.z) || 0, w = this._open(me, yaw); me.r = w; me.model.play('k_kite', 9999, { loop: true });
      const e = 0.23, L = 14, back = 6.4, side = 2.7, f = Math.cos(e) * L - back; g.cam.talk({ x: me.x + Math.sin(w) * f - Math.cos(w) * side, y: me.y + 1.35 + Math.sin(e) * L, z: me.z + Math.cos(w) * f + Math.sin(w) * side, yaw: w, pitch: -e, dist: L });      // 사람은 왼쪽 아래, 연은 가운데 위
      this._begin('kite', { cam: 1, h: 6, T: 0.5, wind: 0.5, snap: 0, zone: 0, ph: Math.random() * 40 }); this.fx.kiteOn(me, me.id % 4); this.hud.kite(); g.sfx.play('gust'); this.hud.word('바람을 태워 보세요', 'gold');
    } else if (k === 'castle') {
      const [x, z] = DUNE.castle, w = Math.atan2(x - me.x, z - me.z); me.r = w; me.model.play('k_sand', 9999, { loop: true }); g.cam.talk({ x: x * 0.8 + me.x * 0.2, y: groundAt(x, z) + 0.9, z: z * 0.8 + me.z * 0.2, yaw: w + 0.62, pitch: 0.3, dist: 6.2 + 1.5 * (this.fx.tall || 0) });
      this._begin('castle', { cam: 1, i: 0, n: 0, x: 0, a: 0, c: 0.5, w: 0.12, wait: 0.5 }); this.hud.castle(); this._newZone();
    }
  }
  // 앞이 트인 쪽
  _open(me, yaw) { let b = yaw, s = Infinity; for (let i = 0; i < 12; i++) { const a = yaw + (i / 12) * PI * 2, q = [6, 14, 26].reduce((n, d) => Math.max(n, groundAt(me.x + Math.sin(a) * d, me.z + Math.cos(a) * d) - me.y), -9); if (q < s - 0.4) { s = q; b = a; } } return b; }

  // ---------------------------------------------------------- 연: 줄의 팽팽함 T 를 초록 칸에 두는 동안 오른다
  _kite(dt) {
    const p = this.play, g = this.game; if (p.over) return; p.t += dt; const t = p.t + p.ph; p.wind = clamp(0.5 + 0.34 * Math.sin(t * 0.83) + 0.24 * Math.sin(t * 1.71 + 1) + 0.12 * Math.sin(t * 3.7));
    p.T = clamp(p.T + ((this.hold ? 0.62 : -0.58) + (p.wind - 0.5) * 1.05) * dt); p.zone = p.T > 0.7 ? 1 : p.T < 0.34 ? -1 : 0;
    p.h = clamp(p.h + (p.zone === 0 ? 11 + p.wind * 9 : p.zone < 0 ? -13 : 3) * dt, 0, Math.min(KITE_MAX, 20 + p.t * 14)); p.snap = clamp(p.snap + (p.T > 0.9 ? dt / 1.5 : -dt / 1.2));
    const k = this.fx.kites.get(g.ents.me.id); if (k) { k.k.want = p.h; k.pull = p.T; } this.hud.kiteTick(p); if (g.ents.me.model) g.ents.me.model.pull = p.T;
    if ((p.tick = (p.tick || 0) - dt) < 0) { p.tick = this.hold ? 0.16 : 0.3; if (this.hold) g.sfx.play('reel', { rate: 0.8 + p.T * 0.6, gain: 0.5 }); else g.sfx.play('gust', { gain: 0.12 + p.wind * 0.2 }); }
    if (p.wind > 0.66 && !p.gusty) { p.gusty = true; buzz(14); } else if (p.wind < 0.5) p.gusty = false; if (p.snap >= 1) { this.hud.word('줄이 끊어졌습니다!', 'bad'); g.sfx.play('snap'); buzz(60); this.fx.kiteSnap(g.ents.me.id); this._kiteEnd(1.5); } else if (p.t >= KITE_SEC) this._kiteEnd(0.5);
  }
  _kiteEnd(wait = 0) { const p = this.play; if (!p || p.over) return; p.over = true; net.send({ t: 'sight', a: 'kite', k: 'end', h: Math.round(p.h) }); setTimeout(() => { if (this.play === p) this.stop(); }, wait * 1000); }

  // ---------------------------------------------------------- 모래성
  _newZone() { const p = this.play; p.c = 0.24 + Math.random() * 0.52; p.w = 0.105 - p.i * 0.007; }
  _castle(dt) { const p = this.play; if (p.over) return; p.wait = Math.max(0, p.wait - dt); p.a += dt * (1.75 + p.i * 0.24); p.x = 0.5 - 0.5 * Math.cos(p.a); this.hud.castleTick(p); }
  tap() {
    const p = this.play, g = this.game; if (p?.k !== 'castle' || p.over || p.wait > 0) return; const ok = Math.abs(p.x - p.c) <= p.w + 0.012, [x, z] = DUNE.castle, y = groundAt(x, z); this.hud.pip(p.i, ok); p.i++; p.wait = 0.42;
    if (ok) { p.n++; g.sfx.play('sandput'); buzz(16, true); this.hud.word(['한 줌!', '옳지!', '차곡차곡!'][p.n % 3], 'gold'); g.fx.dust(x, y + 0.9, z, { n: 7, size: 0.4, speed: 1.4, color: '#f0dca8', color2: '#fff6dc' }); this.fx.castle(Math.min(60, (this.world.castle || 0) + p.n)); } else { g.sfx.play('sandfall'); this.hud.word('와르르…', 'bad'); g.fx.dust(x, y + 0.3, z, { n: 12, size: 0.55, speed: 2.6, color: '#d8bd84', color2: '#f0dca8', ring: 0.5 }); }
    if (p.i >= CASTLE_TAPS) this._castleEnd(0.9); else this._newZone();
  }
  _castleEnd(wait = 0) { const p = this.play; if (!p || p.over) return; p.over = true; net.send({ t: 'sight', a: 'castle', k: 'end', n: p.n }); setTimeout(() => { if (this.play === p) this.stop(); this._result(p.n ? `모래 ${p.n}줌을 얹었습니다` : '모래가 다 흘러내렸습니다', p.n ? `모래성이 ${Math.round(Math.min(60, this.world.castle) / 60 * 100)}만큼 자랐습니다. 100이 되면 모두에게 기운이 깃듭니다` : '밝은 칸에 닿을 때 눌러 보세요', p.n > 0); }, wait * 1000); }

  // ---------------------------------------------------------- 별종
  _bellSeq(m) {
    const g = this.game, me = g.ents.me, [x, z] = BELLS.frame; if (this.play?.k !== 'bells') { me.r = Math.atan2(x - me.x, z - me.z); this._begin('bells', { cam: 1 }); g.music.hush = true; this.hud.bells(); g.cam.talk({ x, y: groundAt(x, z) + 2.35, z, yaw: PI, pitch: 0.05, dist: 11.5 }); }
    const p = this.play; Object.assign(p, { seq: m.seq, mine: false, ans: [], q: 0, gap: Math.max(0.42, 0.66 - m.r * 0.05), next: m.r ? 1.3 : 1.5 }); this.hud.bellRound(m.r, m.seq.length); this.hud.bellTurn(false);
  }
  _bells(dt) { const p = this.play; if (p.over || p.mine) return; if ((p.next -= dt) > 0) return; if (p.q < p.seq.length) { const i = p.seq[p.q++]; p.next = p.gap; this.fx.chime(i); this.hud.key(i); return; } p.mine = true; this.hud.bellTurn(true); }
  strike(i) {
    const p = this.play, g = this.game; if (p?.k !== 'bells' || !p.mine || p.over) return; const n = p.ans.length, ok = p.seq[n] === i; p.ans.push(i); this.fx.chime(i, ok); this.hud.key(i, ok ? 'on' : 'no'); this.hud.pip(n, ok); buzz(ok ? 12 : 40, ok); g.ents.me.model.play('e_point', 0.7);
    if (!ok) { p.mine = false; g.sfx.play('fail'); this.hud.word('아차!', 'bad'); while (p.ans.length < p.seq.length) p.ans.push(i); net.send({ t: 'sight', a: 'bells', k: 'ans', seq: p.ans }); } else if (p.ans.length === p.seq.length) { p.mine = false; this.hud.word('맞혔습니다!', 'gold'); setTimeout(() => net.send({ t: 'sight', a: 'bells', k: 'ans', seq: p.ans }), 420); }
  }

  // ---------------------------------------------------------- 별똥별
  _star(m) {
    const g = this.game;
    if (m.k === 'go') { this._begin('stars', { list: m.list }); this.hud.stars(); this.hud.word('하늘을 보세요!', 'gold'); const t0 = performance.now(); for (const [x, z, ms] of m.list) this.fx.star(x, z, t0 + ms, STAR_LEAD); return; }
    const p = this.play; if (p?.k !== 'stars') return;
    if (m.k === 'hit') { this.fx.starHit(m.i, m.ok, p.list); this.hud.pip(m.i, m.ok); if (m.ok) { g.sfx.bell(BELL_HZ[m.got % 5] * (m.got > 5 ? 2 : 1), 0.8); buzz(22, true); this.hud.word(['받았다!', '또 하나!', '반짝!'][m.i % 3], 'gold'); } else g.sfx.play('starmiss'); return; }
    p.over = true; setTimeout(() => { if (this.play === p) this.stop(); this._result(`별 ${m.got}개를 받았습니다`, m.got >= STAR_N ? '하나도 놓치지 않았습니다!' : m.top && m.got ? '지금까지 가장 많이 받았습니다' : m.got < 3 ? '세 개를 받으면 선물이 있습니다' : `가장 많이 ${m.best}개`, m.got >= 3); }, 900);
  }

  // ---------------------------------------------------------- 별고래: 어깨 너머로 하늘을 올려다본다
  _whale(dt) {
    const p = this.play, g = this.game, me = g.ents.me; if ((p.t += dt) > WHALE_SEC - 2.5) { this.stop(); return; } const [x, y, z] = this.fx.whaleAt(p.t / WHALE_SEC), dx = x - me.x, dz = z - me.z, yaw = Math.atan2(dx, dz); me.r = yaw;
    const cx = me.x - Math.sin(yaw) * 4.6 - Math.cos(yaw) * 1.1, cz = me.z - Math.cos(yaw) * 4.6 + Math.sin(yaw) * 1.1, cy = me.y + 1.5, k = 0.72, tx = cx + (x - cx) * k, ty = cy + (y - cy) * k, tz = cz + (z - cz) * k, d = Math.hypot(tx - cx, tz - cz); g.cam.talk({ x: tx, y: ty, z: tz, yaw: Math.atan2(tx - cx, tz - cz), pitch: -Math.atan2(ty - cy, d), dist: Math.hypot(d, ty - cy) });
  }

  // ---------------------------------------------------------- 바람 타기
  _fly(ent, m) {
    const g = this.game, me = ent === g.ents.me, y1 = Math.max(groundAt(m.x, m.z), 0); if (ent.horse) g.riding.unmount?.(ent); ent.r = ent.tr = Math.atan2(m.x - ent.x, m.z - ent.z); ent.jump = { t: 0, dur: m.dur, x0: ent.x, z0: ent.z, y0: ent.y, x1: m.x, z1: m.z, y1, h: m.h, wind: 1 }; ent.altY = ent.y; ent.model?.play?.('w_glide', m.dur + 0.1);
    g.fx.pillar(ent.x, ent.z, { color: '#cfeaff', rad: 1.8, height: 14, life: 1.2 }); g.fx.dust(ent.x, ent.y, ent.z, { n: 14, size: 0.8, speed: 4, ring: 0.8, color: '#e8f4ff', color2: '#ffffff' });
    if (me) { this._begin('fly'); this.hud.el.className = 'sg-fly'; g.sfx.play('windride'); buzz(40); g.cam.yaw = ent.r; g.cam.pitch = 0.3; }
  }
  _flying(dt) { const g = this.game, me = g.ents.me, J = me.jump; if (!J) { this.stop(); g.cam.far = 0; g.cam.wide = 0; return; } const u = J.t / J.dur, k = Math.sin(clamp(u) * PI); g.cam.far = 3.5 * k; g.cam.wide = 14 * k; if ((this.play.s = (this.play.s || 0) - dt) < 0) { this.play.s = 0.07; g.fx.speedLines(me.x + Math.sin(me.r) * 4, me.y + 1, me.z + Math.cos(me.r) * 4, -Math.sin(me.r), -Math.cos(me.r), { n: 3, color: '#ffffff', speed: 20, rad: 3.2, life: 0.3, size: 0.07 }); } }

  update(dt) {
    const me = this.game.ents.me; if (!me || !state.me) return; const now = serverNow(), w = this.world || {}, p = this.play;
    if (p) { if (p.k === 'kite') this._kite(dt); else if (p.k === 'castle') this._castle(dt); else if (p.k === 'bells') this._bells(dt); else if (p.k === 'whale') this._whale(dt); else if (p.k === 'fly') this._flying(dt); if (state.me.dead || state.run) this.stop(); }
    this.fx.update(dt, me, { lamp: w.lamp > now, fire: w.fire > now });
  }
  // 오늘 아직 안 한 놀이인가(지도와 길잡이)
  fresh(k) { return !!state.sg && !playedToday(state.sg, k, serverNow()); }
}

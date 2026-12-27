// 도깨비 씨름 한 판: 힘이 가는 쪽으로 밀어 흘리고, 틈이 나면 왼다리를 건다. 셈은 shared/nm/ssireum.js 가 하고 여기서는 몸짓과 화면만 맡는다
import * as THREE from 'three';
import { Bout, FOES } from '@shared/nm/ssireum.js';
import { toWorld } from '@shared/nightmarket.js';
import { clamp } from '@shared/noise.js';
import { state } from '../state.js';
import { net } from '../net.js';
import { h } from '../ui/dom.js';
import { groundAt } from '../engine/terrain.js';
import { buzz } from '../impact.js';
import { Stage, ARROW, SHOUT, LEG } from './sheet.js';
import { RING } from './place.js';

const LOOK = ['dk_kko', 'dk_teol', 'dk_kim', 'smith'], PI = Math.PI, CH = ['x', 'y', 'lean', 'knee', 'arm', 'head', 'air', 'leg', 'tw', 'up', 'roll'], ROT = [180, 0, -90, 90];
const SAY = ['확 밀어 주마!', '이리 당겨 오너라!', '번쩍 들어 주지!', '납작하게 눌러 주마!'], ROAR = ['으아아악!', '크허허헝!', '도깨비 살려어!'], HUM = ['으랏차차!', '이야아압!', '황소다아!'];
const WHY = { late: '늦었다!', early: '헛힘을 썼다!', wrong: '거꾸로 갔다!' }, smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
// 몸짓 하나를 이루는 값들. 저마다 용수철로 목표를 좇는다
class Body {
  constructor() { this.p = {}; this.v = {}; for (const c of CH) this.p[c] = this.v[c] = 0; }
  kick(o) { for (const c in o) this.v[c] += o[c]; }
  step(dt, to, K = 120, D = 15) { for (let q = dt; q > 1e-5; q -= 1 / 120) { const s = Math.min(q, 1 / 120); for (const c of CH) { this.v[c] += (((to[c] || 0) - this.p[c]) * K - this.v[c] * D) * s; this.p[c] += this.v[c] * s; } } }
}
const _q = new THREE.Quaternion(), _a = new THREE.Vector3(), _p = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);

export class Ring extends Stage {
  constructor(nm, rank, seed) {
    super(nm, 'ring'); const g = this.game, s = this.spot = nm.M.spot, d = this.d = FOES[rank]; this.rank = rank; this.b = new Bout(seed, rank); this.moves = []; this.p0 = 0; this.t = 0; this.touch = new Map(); this.vis = 0;
    this.center = toWorld(s, 0, RING.z + 0.2); this.y = groundAt(...this.center) + 0.1; this.axis = new THREE.Vector3(Math.sin(s.r), 0, Math.cos(s.r)); this.right = [Math.cos(s.r), -Math.sin(s.r)];
    const f = this.f = nm.one(LOOK[rank]); f.over = this; f.m.stop(); f.m.setSit?.(null); f.m.play('n_hold', 9999, { loop: true }); f.m.nmPh = 1.3; f.m.setExpr?.(''); this.me = g.ents.me; this.me.model.play('n_hold', 9999, { loop: true }); this.me.model.nmPh = 0;
    this.A = new Body(); this.F = new Body(); this.mid = 0; this.mv = 0; this.k = f.m.scale || 1; this.gap = 0.66 + this.k * 0.3 + (this.me.model.scale || 1) * 0.14; this.zoom = 0;
    const bar = (cls, name) => { const i = h('i'), u = h('u'); return [h('div', { class: 'nb-bar ' + cls }, h('b', null, name), h('p', null, u, i)), i, u]; };
    const [a, ai, au] = bar('l', state.me.name), [b, bi, bu] = bar('r', d.name); this.bars = [ai, bi]; this.back = [au, bu];
    this.pips = h('div', { class: 'nb-pips' }, [0, 1, 2, 3].map(() => h('i'))); this.dial = h('div', { class: 'nb-dial' }, this.rg = h('i', { class: 'rg' }), h('i', { class: 'mk' }), this.ar = h('span')); this.tip = h('p', { class: 'nb-tip' }, d.tip); this.red = h('div', { class: 'nb-red' });
    this.legs = h('div', { class: 'nb-legs' }); this.el.prepend(this.red, h('div', { class: 'nb-top' }, a, this.pips, b), this.dial, this.tip, this.legs);
    this._pointer(); this.keys = (e) => { const k = { ArrowLeft: 0, ArrowRight: 1, ArrowUp: 2, ArrowDown: 3, Space: 4 }[e.code]; if (k !== undefined && !e.repeat) { e.preventDefault(); this._in(k); } }; window.addEventListener('keydown', this.keys);
    this._cam(0); g.sfx.play('horn', { rate: 1.3 });
    const man = rank === 3, say = rank ? '때에 맞춰 화면을 밀어요' : '도깨비가 힘을 주는 쪽으로 밀어요';
    this.intro('ring' + (rank === 2 ? 2 : ''), rank === 2 ? '김서방과 씨름하기' : man ? '단오 씨름' : '도깨비 씨름', rank === 2 ? [['<b class="nb-q">?</b>', '화살표가 없습니다', '몸을 뒤로 젖히면 밀기, 앞으로 웅크리면 당기기, 주저앉으면 들기, 일어서면 누르기'], [SHOUT, '말은 믿지 마세요', '입으로 하는 말은 절반이 거짓말입니다']] : [[ARROW, say, '좁아지는 고리가 가운데 원에 닿는 순간!'], [SHOUT, '고함을 지르면 톡', '밀지 말고 아무 데나 한 번 누르면 버팁니다'], [LEG, '틈이 나면 왼다리', man ? '황소 장사도 왼다리가 약합니다' : '도깨비는 왼다리가 약합니다']], () => { this.p0 = performance.now(); this.say('샅바 잡고…', 'big'); setTimeout(() => { if (!this.over) this.say('시작!', 'big gold'); }, 1000); g.sfx.play('drumLow'); });
  }
  // ---------------------------------------------------------- 손
  _pointer() {
    const el = this.el; el.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; e.preventDefault(); this.touch.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (this.b.tell?.k === 4) { this._in(4); this.touch.delete(e.pointerId); } });
    el.addEventListener('pointermove', (e) => { const t = this.touch.get(e.pointerId); if (!t) return; const dx = e.clientX - t.x, dy = e.clientY - t.y; if (Math.hypot(dx, dy) < 26) return; this.touch.delete(e.pointerId); this._in(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 0 : 1) : dy < 0 ? 2 : 3); });
    for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, (e) => this.touch.delete(e.pointerId));
  }
  now() { return this.p0 ? Math.max(this.t, Math.floor(performance.now() - this.p0)) : 0; }
  _in(k) { if (!this.p0 || this.over) return; const t = this.t = this.now(); if (this.b.input(t, k) >= 0) this.moves.push([t, k]); this._events(); }
  // ---------------------------------------------------------- 셈
  step() { if (!this.p0 || this.over) return; this.t = this.now(); this.b.advance(this.t); this._events(); this._hud(); }
  _dust(n = 5, x = 0) { const g = this.game, [px, pz] = [this.center[0] + this.right[0] * (this.mid + x), this.center[1] + this.right[1] * (this.mid + x)]; g.fx.dust(px, this.y + 0.05, pz, { n, size: 0.42, speed: 2, color: '#e6cf9a', color2: '#fbf0cc', life: 0.55 }); }
  _events() {
    const b = this.b, g = this.game, A = this.A, F = this.F, S = g.sfx;
    for (const e of b.ev.splice(0)) {
      if (e.e === 'tell') { this._dial(e.k, 1); this.f.m.setExpr?.(e.k === 4 ? 'angry' : ''); if (e.k === 4) { this.nm.tell(this.f, (this.rank === 3 ? HUM : ROAR)[b.n % 3], 1.2); S.play('nmRoar', { rate: this.rank ? 0.8 : 1.35 }); } else { S.play('nmGrunt', { rate: [1.4, 0.8, 1, 0.9][this.rank] }); if (e.says >= 0) this.nm.tell(this.f, SAY[e.says], 1.5); else if (b.n % 5 === 3) this.nm.tell(this.f, this.d.brag[b.n % 2], 1.6); } }
      else if (e.e === 'feint') { this._dial(e.k, 2); F.kick({ tw: 5, x: 0.8 }); S.play('gust', { rate: 1.3 }); }
      else if (e.e === 'early') { this.say('너무 일러요', 'dim'); this.dial.classList.add('off'); }
      else if (e.e === 'hurt') {
        this.say(WHY[e.why], 'bad'); this.red.classList.remove('on'); void this.red.offsetWidth; this.red.classList.add('on'); this.nm.shake = 0.3; buzz(60, true); S.play('thud'); S.play('nmGrunt', { rate: 1.5 }); this._off(); this.me.model.setExpr?.('wow'); this.ex = 0.8; this._pips(0); this._dust(8, -this.gap / 2);
        const k = e.k; A.kick(k === 0 ? { x: -5, lean: -6 } : k === 1 ? { x: 4, lean: 7 } : k === 2 ? { y: 5, air: 9 } : k === 3 ? { knee: 12, lean: 5, y: -1 } : { x: -6, lean: -8, head: -5 }); F.kick(k === 1 ? { lean: -5 } : { lean: 4 }); this.mv += (k === 1 ? 1 : -1) * 2.4;
      } else if (e.e === 'par') {
        const fine = e.g === 2; this.say(fine ? '딱 맞았다!' : '좋아!', fine ? 'gold' : ''); S.play(fine ? 'nmPerfect' : 'thok'); S.play('stamp', { rate: 1.2 }); buzz(fine ? 26 : 14, true); this._dial(e.k, 0, fine); this._pips(e.run); this.f.m.setExpr?.('wow'); this.ex = 0.7; if (fine) this.nm.shake = 0.1; this._dust(fine ? 7 : 4, this.gap / 2);
        const k = e.k, q = fine ? 1.35 : 1; F.kick(k === 0 ? { x: -4 * q, lean: 8 * q, tw: 5 } : k === 1 ? { x: 5 * q, lean: -8 * q } : k === 2 ? { y: 3.4 * q, air: 8, knee: 6 } : k === 3 ? { lean: 9 * q, knee: 8, y: -0.6 } : { lean: -6 * q, head: 6 }); A.kick(k === 0 ? { lean: -4, tw: -5 } : k === 1 ? { lean: 7, x: 2 } : k === 2 ? { y: 1.2, knee: -4 } : k === 3 ? { knee: 9 } : { knee: 6, lean: 4 }); this.mv += k === 0 ? -1.4 : 2 * q;
      } else if (e.e === 'open') { this._off(); this._legs(e); this.zoom = 1; S.play('nmOpenLeg'); F.kick({ lean: -7, x: 3, roll: -3 }); this.f.m.setExpr?.('wow'); this.ex = 9; this.say(e.fin ? '마지막이다!' : '틈이 났다!', 'gold big'); }
      else if (e.e === 'leg' || e.e === 'slip') {
        this.legs.replaceChildren(); this.legs.classList.remove('on'); this.zoom = 0; this.ex = 0.6; this._pips(0);
        if (e.e === 'slip') this.say('틈이 닫혔다', 'dim'); else if (e.ok) { if (!e.fin) { this.say('왼다리!', 'gold big'); this.hook = 0.55; F.kick({ lean: -11, x: 7, roll: -6, knee: 6 }); this.mv += 3; this.nm.shake = 0.28; S.play('stamp', { rate: 0.8 }); S.play('nmPerfect'); buzz(70, true); this._dust(12, this.gap / 2); } }
        else { this.say('오른다리는 바위 같다!', 'bad'); this.hook = 0.45; S.play('thud'); A.kick({ lean: -5, x: -2 }); this.f.m.setExpr?.('laugh'); this.ex = 1.2; }
      } else if (e.e === 'end') this._end(e);
    }
  }
  _dial(k, how, fine) {
    const D = this.dial; if (!how) { D.classList.remove('on'); D.classList.remove('hit', 'fine'); void D.offsetWidth; D.classList.add('hit'); if (fine) D.classList.add('fine'); return; }
    const show = this.d.arrow || k === 4; D.classList.remove('off', 'hit', 'fine', 'turn', 'roar'); void D.offsetWidth; D.classList.add('on'); if (how === 2) D.classList.add('turn'); D.classList.toggle('roar', k === 4); D.classList.toggle('blind', !show); this.ar.innerHTML = k === 4 ? SHOUT : show ? ARROW : '?'; this.ar.style.transform = k === 4 || !show ? '' : `rotate(${ROT[k]}deg)`;
  }
  _off() { this.dial.classList.remove('on', 'hit'); }
  _pips(n) { [...this.pips.children].forEach((e, i) => e.classList.toggle('on', i < n)); }
  _legs({ sw, fin }) {
    const btn = (k, t) => { const b = h('button', { class: k === 5 ? 'a' : 'b' }, h('i', { html: LEG }), h('span', null, t)); b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this._in(k); }); return b; }, two = [btn(5, '왼다리'), btn(6, '오른다리')]; if (sw) two.reverse();
    this.time = h('u'); this.legs.replaceChildren(h('p', null, fin ? '다리를 걸어 메다꽂아라!' : '어느 다리를 걸까?'), h('div', null, two), h('em', null, this.time)); this.legs.classList.add('on'); this.tip.classList.add('gone');
  }
  _hud() {
    const b = this.b, T = b.tell, v = [b.me / 100, b.hp / this.d.hp]; v.forEach((q, i) => { const s = `scaleX(${Math.max(0, q).toFixed(3)})`; if (this.bars[i].style.transform !== s) { this.bars[i].style.transform = s; this.back[i].style.transform = s; this.bars[i].parentNode.classList.toggle('low', q < 0.31); } });
    if (b.st === 'tell' && T && !T.spent) { const L = T.at - this.t, s = L >= 0 ? 1 + 1.75 * L / Math.max(400, T.at - T.from) : Math.max(0.72, 1 + L / 700); this.rg.style.transform = `scale(${s.toFixed(3)})`; this.dial.classList.toggle('now', Math.abs(L) < 130); }
    if (b.st === 'open') this.time.style.transform = `scaleX(${clamp((b.open.until - this.t) / (b.open.until - b.open.from), 0, 1).toFixed(3)})`;
  }
  // ---------------------------------------------------------- 끝
  _end(e) {
    this.over = { win: e.win, why: e.why, t: 0 }; this.sent = true; net.send({ t: this.nm.T, a: 'done', m: this.moves }); this._off(); this.legs.classList.remove('on'); this.tip.classList.add('gone'); this._hud(); this.bars.forEach((q, i) => { const s = `scaleX(${[this.b.me / 100, this.b.hp / this.d.hp][i].toFixed(3)})`; q.style.transform = this.back[i].style.transform = s; });
    this.x.classList.add('gone'); if (e.why === 'time') { this.say('시간이 다 됐다', 'big'); this.over.t = 1.6; } else { this.say(e.win ? '메다꽂아라!' : '으악!', 'big ' + (e.win ? 'gold' : 'bad')); this.game.sfx.play('swingBig', { rate: 0.7 }); }
  }
  end(m) { this.res = m; }
  _finish() {
    const m = this.res, o = this.over; if (!m || this.done) return; this.done = true; this.x.classList.remove('gone'); const names = this.d.name, sum = this.b;
    this.sheet(0, this.rank, m.ok ? '이겼습니다!' : '졌습니다', m.ok ? [`${names}가 엉덩방아를 찧었습니다.`, `${names}가 큰대자로 뻗었습니다.`, '김서방이 삼백 년 만에 졌습니다!', '황소 장사가 모래를 털며 엄지를 세웁니다.'][this.rank] : o.why === 'time' ? `시간이 다 되어 ${names}가 이긴 것으로 쳤습니다.` : '힘이 가는 쪽을 보고, 고리가 원에 닿을 때 같이 밀어 보세요.', [['딱 맞힘', sum.fine], ['놓침', sum.miss], ['걸린 때', `${Math.round(sum.t / 1000)}초`]]);
  }
  close() { super.close(); window.removeEventListener('keydown', this.keys); }

  // ---------------------------------------------------------- 몸
  _cam(z) { const g = this.game, s = this.spot, wide = this.over && !this.over.slow ? 0.7 : 0, m = this.done ? this.mid + (this.over.win ? 0.55 : 2.6) : this.mid * 0.6; g.cam.talk({ x: this.center[0] + this.right[0] * m, y: this.y + 1.32 + 0.14 * (this.k - 1) - z * 0.2, z: this.center[1] + this.right[1] * m, yaw: s.r + PI + Math.sin(this.vis * 0.23) * 0.1 + z * 0.12, pitch: 0.1 - z * 0.03, dist: 5.1 + this.k * 0.5 - z * 1.1 + wide, fov: 36 }); }
  _to(t) {
    const b = this.b, T = b.tell, a = this.rank === 2 ? 1.3 : 1, M = {}, F = {}, breathe = Math.sin(this.vis * 2.1);
    if (this.over || !this.p0) return [M, F, 0];
    if (b.st === 'tell' && T) {
      const u = (t - T.from) / (T.at - T.from), w = smooth(u / 0.62) * a, go = t > T.at ? smooth((t - T.at) / 120) : 0, k = T.k;
      if (k === 0) { F.lean = -0.62 * w + 1.5 * go; F.knee = 0.3 * w; F.arm = -0.3 * w; F.head = 0.2 * w; F.x = 0.1 * w - 0.3 * go; M.lean = 0.2 * w - 0.7 * go; }
      else if (k === 1) { F.lean = 0.52 * w - 1.4 * go; F.knee = 0.36 * w; F.arm = 0.8 * w; F.head = -0.2 * w; F.x = -0.1 * w + 0.3 * go; M.lean = -0.2 * w + 0.8 * go; }
      else if (k === 2) { F.knee = 1.25 * w - 1.2 * go; F.lean = 0.28 * w - 0.5 * go; F.arm = 0.4 * w; M.air = 0.7 * go; M.y = 0.42 * go; }
      else if (k === 3) { F.y = 0.1 * w - 0.1 * go; F.knee = -0.55 * w + 0.9 * go; F.lean = -0.2 * w + 1.1 * go; F.arm = -1.1 * w; F.head = 0.42 * w; M.knee = 0.2 * w + 0.9 * go; }
      else { F.lean = -0.5 * w + 0.5 * go; F.head = -0.8 * w; F.knee = -0.3 * w; F.tw = Math.sin(t * 0.06) * 0.16 * u; M.lean = 0.3; M.knee = 0.35; }
      return [M, F, -0.06 * w * (k === 0 ? -1 : 1)];
    }
    if (b.st === 'open') { F.lean = -0.55 + 0.08 * Math.sin(t * 0.012); F.roll = -0.16; F.knee = 0.5; F.tw = 0.25 * Math.sin(t * 0.009); M.lean = 0.45; M.knee = 0.5; if (this.hook > 0) M.leg = 1; return [M, F, 0.1]; }
    if (this.hook > 0) { M.leg = 1; M.lean = 0.5; }
    M.knee = 0.12 + 0.1 * breathe; F.knee = 0.12 - 0.1 * breathe; F.lean = 0.06 * breathe; M.lean = -0.05 * breathe; return [M, F, 0.05 * Math.sin(this.vis * 1.3)];
  }
  _put(grp, x, y, r, roll, ph = 0) {
    // 허리께를 축으로 화면 안에서 돌린다
    _q.setFromAxisAngle(this.axis, roll); grp.quaternion.setFromAxisAngle(_up, r).premultiply(_q); _p.set(0, -ph, 0).applyQuaternion(_q); const c = this.center; grp.position.set(c[0] + this.right[0] * x + _p.x, this.y + y + ph + _p.y, c[1] + this.right[1] * x + _p.z);
  }
  after(dt) {
    const f = this.f, m = this.me.model, G = this.me.group, s = this.spot; this.vis += dt; this.hook = Math.max(0, (this.hook || 0) - dt); if (this.ex > 0 && (this.ex -= dt) <= 0 && !this.over) { f.m.setExpr?.(''); m.setExpr?.(''); }
    if (this.over && this.over.why !== 'time') { this._throw(dt); return; }
    const [M, F, mid] = this._to(this.t); this.A.step(dt, M); this.F.step(dt, F, 105, 13); this.mv += ((mid - this.mid) * 26 - this.mv * 7) * dt; this.mid = clamp(this.mid + this.mv * dt, -1.15, 1.15);
    const a = this.A.p, b = this.F.p, gp = this.gap / 2; m.nm = a; f.m.nm = b;
    this._put(G, this.mid - gp + a.x * 0.22, Math.max(0, a.y * 0.6), s.r + PI / 2, a.roll); this._put(f.m.group, this.mid + gp + b.x * 0.22, Math.max(0, b.y * 0.6), s.r - PI / 2, b.roll); this._ground(f, f.m.group);
    this._cam(this.zoom ? 1 : 0); const q = this.mid - gp - 0.42, V = _a.set(this.center[0] + this.right[0] * q, this.y + 1.62 * (m.scale || 1) + 0.5, this.center[1] + this.right[1] * q).project(this.game.world.camera); this.dial.style.left = (V.x * 0.5 + 0.5) * 100 + '%'; this.dial.style.top = clamp((-V.y * 0.5 + 0.5) * 100, 30, 48) + '%';      // 고리는 내 머리 위에: 도깨비의 얼굴과 몸짓을 가리지 않는다
    if (this.over && (this.over.t -= dt) < 0) { if (!this.over.sulk) { this.over.sulk = true; f.m.play('e_shrug', 2.2); m.play('e_shrug', 2.2); } this._finish(); }
  }
  _ground(f, grp) { f.gx = grp.position.x; f.gy = this.y; f.gz = grp.position.z; }
  // 메다꽂기: 번쩍 들어 머리 위로 넘겨 모래판에 눕힌다
  _throw(dt) {
    const o = this.over, g = this.game, f = this.f, me = this.me, s = this.spot, win = o.win, was = o.t; o.t += dt * (o.t > 0.42 && o.t < 0.8 ? 0.62 : 1); const t = o.t, dir = win ? -1 : 1, A = win ? this.A : this.F, up = win ? me : f, dn = win ? f : me, hu = win ? 1 : this.k, hd = win ? this.k : 1, um = win ? me.model : f.m, dm = win ? f.m : me.model, ug = win ? me.group : f.m.group, dg = win ? f.m.group : me.group;
    const L = smooth(t / 0.46), W = clamp((t - 0.46) / 0.5, 0, 1), W2 = W * W * (1.6 - 0.6 * W), gp = this.gap / 2, x0 = this.mid - dir * gp, xs = this.mid + dir * gp;
    if (t < 0.96) { A.step(dt, { lean: 0.35 * (1 - L) - 0.55 * L + 1.1 * W, knee: 0.9 * (1 - Math.abs(L - 0.4) * 1.4), up: L, arm: 0.2, head: -0.3 * L }, 220, 20); um.nm = A.p; this._put(ug, xs, 0, s.r - dir * PI / 2, 0); }
    // 넘어가는 이: 몸 한가운데가 그리는 길과 돌아간 각
    const H = 0.86 * hd, x = x0 + (xs + dir * 0.05 - x0) * L * 0.72 + W2 * dir * (1.85 + 0.2 * hd), top = 1.15 * hu + 0.62 * hd, land = 0.2 * hd, y = H + (top - H) * L - (top - land) * Math.max(0, W2 - 0.12 * Math.sin(W * PI)), ang = -dir * (0.5 * L + (PI * 1.5 - 0.5) * smooth(W * 0.96 + 0.04 * W)), b = t > 0.96 ? Math.max(0, Math.sin(clamp((t - 0.96) / 0.22, 0, 1) * PI)) * 0.16 : 0;
    if (!o.lay) { dm.nm = { lean: -0.4 * L, knee: 0.2, arm: -0.6 * W, head: 0, air: L, leg: 0, tw: 0, up: 0 }; }
    this._put(dg, x, y + b - H, s.r + dir * PI / 2, ang, H); f.air = win ? t < 0.96 : false; this._ground(f, f.m.group);
    if (was < 0.9 && t >= 0.9 && !o.lay) { o.lay = true; dm.play('n_lie', 9999, { loop: true }); }
    if (was < 0.96 && t >= 0.96) {
      const [px, pz] = [this.center[0] + this.right[0] * x, this.center[1] + this.right[1] * x]; this.nm.shake = win ? 0.75 : 0.55; buzz([120], true); const S = g.sfx; S.play('stamp', { rate: 0.6 }); S.play('thud', { rate: 0.7 }); S.play('drumLow'); g.fx.dust(px, this.y + 0.08, pz, { n: 26, size: 0.8, speed: 4.6, ring: 0.7, color: '#e6cf9a', color2: '#fbf0cc', life: 0.9 }); g.fx.ring(px, pz, { rad: 2.6, color: '#fff0c0', life: 0.4, y: this.y + 0.05 });
      this.say(win ? '쿵!' : '쿵…', 'big ' + (win ? 'gold' : 'bad')); dm.setExpr?.(win ? 'wow' : 'cry'); if (!win) this.red.classList.add('on');
    }
    if (was < 1.25 && t >= 1.25) { um.play(win ? 'e_cheer' : 'e_laugh', 9999); if (win) { g.sfx.play('nmCheer'); for (const q of this.nm.folk) if (q !== f && !q.over && q.job !== 'drum' && !q.m.sit) q.m.play('e_cheer', 2.4); g.fx.glints(ug.position.x, this.y + 1.4, ug.position.z, { color: '#ffe48a', n: 14, rad: 1, life: 1.2, rise: 1.6 }); } else g.sfx.play('nmGrunt', { rate: 0.7 }); }
    if (t > 1.25) { const k = smooth((t - 1.25) / 0.4); this._put(ug, xs, 0, s.r - dir * PI / 2 + dir * k * PI / 2 * 0.8, 0); if (t > 1.6) o.star = (o.star || 0) - dt; if (o.star < 0) { o.star = 0.3; g.fx.glints(dg.position.x - this.right[0] * dir * 0.6 * hd, this.y + 0.55, dg.position.z - this.right[1] * dir * 0.6 * hd, { color: '#ffe98a', n: 2, rad: 0.35, life: 0.8, rise: 0.5, size: 0.24 }); } }
    this.mid += (0 - this.mid) * Math.min(1, dt); this._cam(t < 0.5 ? 0.4 : 0); if (t > 2.35) this._finish(); void dn; void up; void was;
  }
}

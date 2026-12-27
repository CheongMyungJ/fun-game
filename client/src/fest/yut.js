// 윷놀이: 멍석 위의 진짜 윷판. 눈금이 가운데를 지날 때 던지고, 옮길 말을 눌러 고른다. 규칙과 상대의 생각은 shared/fest/yut.js
import * as THREE from 'three';
import { Yut, SPOT_XY, HOME, OUT, MALS } from '@shared/fest/yut.js';
import { FEST } from '@shared/festival.js';
import { clamp } from '@shared/noise.js';
import { h } from '../ui/dom.js';
import { buzz } from '../impact.js';
import { kit, Part, C } from '../models/structures.js';
import { FestStage, dot } from './stage.js';
import { YUT_R, own } from './place.js';

const PI = Math.PI, BX = -0.62, Y0 = 0.088, SWING = 1250, ZONE = 0.13, ease = (u) => u * u * (3 - 2 * u), wait = (d) => new Promise((r) => setTimeout(r, d));
const COL = [['#e2432e', '#ff9a7a'], ['#3a6ad0', '#8ab4ff']], CRY = { 도: '도!', 개: '개!', 걸: '걸!', 윷: '윷이야!', 모: '모다!', 뒷도: '뒷도…' };
const TALK = { cut: ['아이고, 내 말!', '이런 고약한…! 다시 가면 되지.'], mine: ['잡았다! 호호호!', '거기 서 있으면 쓰나.'], big: ['모 나와라 했더니 네가 내는구나!'], win: ['허허, 졌다 졌어. 복 가져가거라!'], lose: ['윷은 마음으로 던지는 거래도. 호호.'] };
// 윷가락: 배는 희고 평평하고, 등은 짙고 둥글며 가위표가 셋. 넷째 가락의 배에는 붉은 점
function stick(k) {
  const K = kit(), P = new Part(K), L = 0.52, r = 0.052; P.B.tube(P.p(0, 0, -L / 2), P.p(0, 0, L / 2), r, r, 12, '#7a4426'); P.box('#f2dcb0', r * 2.02, r * 1.1, L * 1.004, 0, r * 0.56, 0);
  for (const z of [-0.15, 0, 0.15]) for (const s of [1, -1]) P.K.D.box(0.012, 0.012, 0.09, '#ffe9b8', { ...P.o(0, -r * 0.985, z, [0, s * 0.6, 0]) }); if (k === 3) P.K.D.cyl(0.024, 0.024, 0.008, 12, '#e2432e', { pos: P.p(0, r * 1.12, 0) }); return own(K, 'ft_stick');
}
// 말: 고깔 쓴 꼬마
function mal(w) { const K = kit(), P = new Part(K), [a, b] = COL[w]; P.cyl(a, 0.05, 0.078, 0.11, 14, 0, 0.055, 0); P.K.D.cyl(0.081, 0.081, 0.018, 14, '#fff6e0', { pos: P.p(0, 0.018, 0) }); P.K.D.cyl(0.06, 0.063, 0.014, 14, C.gold, { pos: P.p(0, 0.088, 0) }); P.orb('#ffe2c4', 0.062, 0, 0.155, 0, [1, 0.95, 1], 14, 10); P.cone(b, 0.066, 0.12, 14, 0, 0.245, -0.004); P.K.D.orb(0.02, '#fff6e0', { pos: P.p(0, 0.312, -0.004) }, 8, 6); for (const s of [1, -1]) { P.K.D.orb(0.0095, '#2a2030', { pos: P.p(s * 0.024, 0.158, 0.057) }, 6, 5); P.K.D.orb(0.011, '#ff9a8a', { pos: P.p(s * 0.04, 0.141, 0.045), scale: [1, 0.7, 0.4] }, 6, 4); } return own(K, 'ft_mal'); }

export class YutGame extends FestStage {
  constructor(nm, seed, k) {
    super(nm, 'yut', new Yut(seed)); const g = this.game, G = this.G = nm.M.kinds.yut.g; this.A = FEST.r + G.userData.yaw; const c = this.local(G, 0, 0, 0); this.center = [c[0], c[2]]; this.seq = []; this.root = new THREE.Group(); G.add(this.root);
    this.sticks = [0, 1, 2, 3].map((i) => { const s = stick(i); s.position.set(1.0 + i * 0.16, 0.13, 0.9); s.rotation.set(0, 0.1 * i, i % 2 ? PI : 0); this.root.add(s); return s; });
    this.mals = [0, 1].map((w) => Array.from({ length: MALS }, (_, i) => { const m = mal(w); m.position.set(...this.seat(w, i, OUT)); this.root.add(m); return m; })); this.pos = [Array(MALS).fill(OUT), Array(MALS).fill(OUT)]; this.halo = this._halo();
    this.need = h('i', { class: 'nd' }); this.gauge = h('div', { class: 'ft-gauge' }, h('u', { style: { left: (50 - ZONE * 50) + '%', width: ZONE * 100 + '%' } }), this.need); this.tip = h('p', { class: 'nb-tip' }, '눈금이 가운데를 지날 때 톡!'); this.picks = h('div', { class: 'ft-picks' }); this.turnEl = h('div', { class: 'ft-turn' }); this.cry = h('div', { class: 'ft-cry' }); this.el.prepend(this.picks, this.gauge, this.tip, this.turnEl); this.el.append(this.cry);
    this.f = nm.who('yut'); if (this.f) { this.f.m.setExpr?.('smile'); this.f.m.lookYaw = -0.5; } this.st = ''; this.m.play('f_yut', 9999, { loop: true }); this.act = 'f_yut'; void k; void g;
    this.intro('fyut', '윷놀이', [[dot('#ffb84a', '톡'), '눈금이 가운데일 때 던지기', '맵시 있게 던지면 윷가락이 더 잘 엎어집니다'], [dot('#e2432e', '말'), '옮길 말을 고르기', '같은 자리에 서면 업고, 상대를 밟으면 잡습니다'], [dot('#5a8cff', '둘'), '말 두 동이 먼저 나면 이깁니다', '윷이나 모, 잡았을 때는 한 번 더']], () => { this.begin(); this.say('내가 먼저!', 'big gold'); this.run(); });
  }
  _halo() { const m = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.145, 28).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd24a', transparent: true, depthWrite: false })); m.visible = false; m.renderOrder = 3; this.root.add(m); return m; }
  // 자리의 그림 좌표
  seat(w, i, at) { if (at === OUT) return [BX - 0.34 + i * 0.26 + (w ? 0.42 : -0.42), 0.075, w ? -1.62 : 1.62]; if (at === HOME) return [BX + YUT_R + 0.34 + i * 0.2, 0.075, w ? -1.5 : 1.5]; const [x, z] = SPOT_XY[at]; return [BX + x * YUT_R, Y0, z * YUT_R]; }
  step() { /* 차례는 run 이 이끈다 */ }
  dead() { return this.closed || this.over; }
  // 판이 끝날 때까지 차례를 번갈아 이끈다
  async run() {
    const y = this.sim; await wait(700);
    while (!this.dead() && !y.over) {
      const mine = y.who === 0; this.turnEl.textContent = mine ? '내 차례' : '복례 할멈 차례'; this.turnEl.className = 'ft-turn on ' + (mine ? 'me' : 'foe');
      if (mine) {
        const fine = await this.aim(); if (this.dead()) return; const th = y.toss(fine); await this.toss(th, 0, fine); if (this.dead()) return;
        const L = y.moves(); let i = L.length ? L[0].i : -1; if (!L.length) { this.say('옮길 말이 없습니다', 'dim'); await wait(900); } else if (L.length > 1) i = await this.choose(L); if (this.dead()) return;
        this.moves.push([fine ? 1 : 0, L.length ? i : 9]); await this.go(y.move(i), th);
      } else { await wait(380); if (this.dead()) return; const r = y.foe(); this.f?.m.play('e_clap', 0.8); await this.toss(r.th, 1); if (this.dead()) return; await wait(160); if (!r.r.m) this.say('할멈은 옮길 말이 없습니다', 'dim'); await this.go(r.r, r.th); }
    }
    if (this.dead()) return; const win = y.over === 1; this.halo.visible = false; this.turnEl.className = 'ft-turn'; if (this.f) { this.nm.tell(this.f, win ? TALK.win[0] : TALK.lose[0], 4); this.f.m.play(win ? 'e_shrug' : 'e_laugh', 2.4); } this.game.sfx.play(win ? 'nmCheer' : 'chime'); this.say(win ? '두 동 났다!' : '할멈이 먼저 났습니다', win ? 'big gold' : 'big'); this.finish(1.8);
  }
  // ---- 던지기
  aim() { this.st = 'aim'; this.g0 = this.vis; this.gauge.classList.add('on'); if (this.moves.length < 2) this.tip.classList.remove('gone'); return new Promise((r) => { this.done1 = r; }); }
  down() { if (this.st !== 'aim' || this.vis - this.g0 < 0.12) return; this.st = ''; const fine = Math.abs(this.needle()) <= ZONE; this.gauge.classList.remove('on'); this.tip.classList.add('gone'); if (fine) { this.say('맵시 있다!', 'gold'); buzz(18, true); } this.done1(fine); }
  needle() { return Math.sin((this.vis - (this.g0 || 0)) * 1000 / SWING * PI * 2 * 0.62); }
  toss(th, w, fine) {
    const S = this.game.sfx, from = w ? [1.75, 0.55, -1.1] : [1.35, 0.6, 1.25], T = this.sticks.map((s, i) => { const a = Math.random() * PI * 2, d = 0.1 + Math.random() * 0.13; return { s, x: 1.36 + (i - 1.5) * 0.24 + Math.sin(a) * d, z: 0.05 + Math.cos(a) * d * 1.8, y: 0.12, r: (Math.random() - 0.5) * 1.5, up: th.s[i], n: 2 + Math.floor(Math.random() * 2), h: (fine ? 1.75 : 1.35) + Math.random() * 0.3, d: i * 0.03, x0: from[0] + (i - 1.5) * 0.07, ry: s.rotation.y }; });
    if (!w) this.toss1 = 1; S.play('gust', { rate: 1.3, gain: 0.5 }); let hit = 0;
    return this.play(1.05, (u) => { for (const q of T) { const v = clamp((u * 1.05 - q.d) / 0.78, 0, 1), end = q.up ? 0 : PI, b = v >= 1 ? Math.abs(Math.sin((u * 1.05 - q.d - 0.78) * 22)) * 0.05 * Math.max(0, 1 - (u * 1.05 - q.d - 0.78) * 5) : 0; q.s.position.set(q.x0 + (q.x - q.x0) * v, from[1] + (q.y - from[1]) * v + Math.sin(v * PI) * q.h + b, from[2] + (q.z - from[2]) * v); q.s.rotation.set((1 - v) * (3.4 + q.n), q.ry + (q.r - q.ry) * v, end + (1 - v) * q.n * PI * 2); if (v >= 1 && !q.hit) { q.hit = 1; hit++; S.play('thok', { rate: 1.25 + hit * 0.09, gain: 0.7 }); } } }).then(async () => {
      if (this.dead()) return; const big = !!th.more; this.cry.textContent = CRY[th.name]; this.cry.className = 'ft-cry' + (big ? ' big' : ''); void this.cry.offsetWidth; this.cry.classList.add('on'); S.play(big ? 'nmCheer' : 'thok'); if (big) { S.play('drumLow'); this.nm.shake = 0.14; buzz(40, true); const p = this.local(this.G, 1.36, 0.3, 0); this.game.fx.glints(...p, { color: '#ffe48a', n: 14, rad: 0.9, life: 1.1, rise: 1 }); if (!w && this.f && Math.random() < 0.6) this.nm.tell(this.f, TALK.big[0], 2.4); } await wait(big ? 900 : 640);
    });
  }
  // ---- 말 고르기: 갈 수 있는 말과 닿을 자리를 단추로 띄운다
  choose(L) {
    this.st = 'pick'; return new Promise((res) => { const end = (i) => { this.st = ''; this.opts = null; this.picks.replaceChildren(); this.halo.visible = false; res(i); }; this.done1 = () => end(L[0].i);
      this.opts = L.map((m) => { const w = 0, foe = this.pos[1].includes(m.to) && m.to !== HOME, ride = m.to !== HOME && this.pos[0].some((q, j) => j !== m.i && q === m.to), t = m.to === HOME ? '나기' : foe ? '잡기' : ride ? '업기' : m.at === OUT ? '새 말' : '가기', b = h('button', { class: 'ft-pick' + (foe ? ' hot' : '') }, h('b', null, t)), d = h('i', { class: 'ft-dest' }); b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.game.sfx.play('ui'); end(m.i); }); this.picks.append(d, b); void w; return { m, b, d, p: this.seat(0, m.i, m.at), q: this.seat(0, m.i, m.to) }; }); this.say('어느 말을 옮길까요?', ''); });
  }
  // ---- 말 옮기기
  async go(r, th) {
    const S = this.game.sfx, m = r.m, w = r.w; if (m) {
      const from = m.at, who = this.pos[w].map((q, j) => j).filter((j) => j === m.i || (from !== OUT && this.pos[w][j] === from)), path = m.path; let p0 = from; void th;
      for (const at of path) { const a = who.map((j) => this.mals[w][j].position.clone()), base = this.seat(w, m.i, at); await this.play(0.17, (u) => who.forEach((j, n) => { const e = ease(u), q = this.mals[w][j].position, t = at === HOME ? this.seat(w, j, HOME) : base; q.set(a[n].x + (t[0] - a[n].x) * e, a[n].y + (t[1] + (at === HOME ? 0 : n * 0.2) - a[n].y) * e + Math.sin(u * PI) * 0.17, a[n].z + (t[2] - a[n].z) * e); })); if (this.dead()) return; S.play('thok', { rate: 1.6 + path.indexOf(at) * 0.08, gain: 0.5 }); p0 = at; } void p0; for (const j of who) this.pos[w][j] = m.to;
      if (r.cut) { const v = this.pos[1 - w].map((q, j) => j).filter((j) => this.pos[1 - w][j] === m.to), a = v.map((j) => this.mals[1 - w][j].position.clone()), p = this.local(this.G, ...this.seat(w, 0, m.to)); S.play('hit'); S.play('nmCheer', { gain: 0.7 }); buzz(50, true); this.nm.shake = 0.18; this.game.fx.burst(p[0], p[1] + 0.2, p[2], { rad: 0.7, color: COL[w][1], life: 0.35, smoke: false }); this.say(w ? '잡혔습니다!' : '잡았다! 한 번 더!', w ? 'big' : 'big gold'); if (this.f) { this.nm.tell(this.f, TALK[w ? 'mine' : 'cut'][Math.random() * 2 | 0], 2.6); this.f.m.play(w ? 'e_laugh' : 'e_wow', 2); }
        await this.play(0.7, (u) => v.forEach((j, n) => { const t = this.seat(1 - w, j, OUT), q = this.mals[1 - w][j]; q.position.set(a[n].x + (t[0] - a[n].x) * u, a[n].y + (t[1] - a[n].y) * u + Math.sin(u * PI) * 0.9, a[n].z + (t[2] - a[n].z) * u); q.rotation.z = u * PI * 4; if (u >= 1) q.rotation.z = 0; })); for (const j of v) this.pos[1 - w][j] = OUT; }
      else if (m.to === HOME) { S.play('chime'); this.say(w ? '할멈 말이 났습니다' : `${who.length > 1 ? '두 동 한꺼번에' : '한 동'} 났다!`, w ? '' : 'big gold'); const p = this.local(this.G, ...this.seat(w, 0, HOME)); this.game.fx.glints(p[0], p[1] + 0.2, p[2], { color: COL[w][1], n: 10, rad: 0.5, life: 1, rise: 1 }); }
      else this._stack(w, m.to);
      await wait(r.cut ? 260 : 240);
    } if (r.more && !r.cut && !this.dead()) { this.say(w ? '할멈이 한 번 더' : '한 번 더!', w ? '' : 'gold'); await wait(320); }
  }
  _stack(w, at) { this.pos[w].map((q, j) => [q, j]).filter(([q]) => q === at).forEach(([, j], n) => { const t = this.seat(w, j, at); this.mals[w][j].position.set(t[0], t[1] + n * 0.2, t[2]); }); }
  // 화면에 맞춰 흐르는 짧은 움직임 하나
  play(d, f) { return new Promise((done) => this.seq.push({ t: 0, d, f, done })); }
  body(dt) {
    const q = this.seq[0]; if (q) { q.t += dt; const u = Math.min(1, q.t / q.d); q.f(u); if (u >= 1) { this.seq.shift(); q.done(); } } if (this.st === 'aim') this.need.style.left = 50 + this.needle() * 50 + '%';
    if (this.toss1 > 0) this.toss1 = Math.max(0, this.toss1 - dt * 1.6); this.m.toss = this.toss1 || 0; this.m.shake = this.st === 'aim' ? 1 : 0; this.stand(this.local(this.G, 1.5, 0.05, 1.95), this.A + PI + 0.12);
    if (this.st === 'aim') this.sticks.forEach((s, i) => { s.position.set(1.36 + (i - 1.5) * 0.055, 0.62 + Math.sin(this.vis * 24 + i) * 0.012, 1.5); s.rotation.set(0.2, PI / 2 + 0.1, i % 2 ? PI : 0); });
    if (this.opts) { const o = this.opts; o.forEach((e, i) => { const up = 0.42 + (e.m.with > 1 ? 0.2 : 0), [x, y] = this.screen(...this.local(this.G, e.p[0], up, e.p[2])), [a, b] = this.screen(...this.local(this.G, e.q[0], 0.1, e.q[2])); e.b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`; e.d.style.transform = `translate(${a.toFixed(1)}px,${b.toFixed(1)}px) translate(-50%,-50%)`; e.d.dataset.i = i; this.mals[0][e.m.i].position.y = this.seat(0, 0, e.m.at)[1] + Math.abs(Math.sin(this.vis * 5 + i)) * 0.05; }); }
  }
  cam() { const w = this.game.world.camera.aspect, end = this.done ? 1 : 0, p = this.local(this.G, 0.32 + end * 0.7, 0.12, 0.16); this.game.cam.talk({ x: p[0], y: p[1], z: p[2], yaw: this.A + PI + 0.05, pitch: 0.86, dist: w > 1.9 ? 4.7 : 5.2, fov: 42 }); }
  report() { const y = this.sim, win = y.over === 1, home = this.pos[1].filter((q) => q === HOME).length; this.nm.sheet(this, 0, 0, win ? (home ? '이겼습니다!' : '한 동도 안 내주고 이겼습니다!') : '아깝게 졌습니다', win ? '복례 할멈이 엉덩이를 털며 일어섭니다.' : '모와 방에 정확히 멈추면 지름길로 갑니다. 상대 말이 가까우면 잡아 보세요.', [['잡은 말', y.cuts[0]], ['잡힌 말', y.cuts[1]]]); }
  close() { this.closed = true; for (const q of this.seq.splice(0)) q.done(); this.done1?.(false); super.close(); this.root.removeFromParent(); for (const o of [...this.sticks, ...this.mals.flat()]) for (const e of o.userData.own) e?.dispose(); this.halo.geometry.dispose(); this.halo.material.dispose(); this.m.toss = this.m.shake = 0; if (this.f) this.f.m.lookYaw = 0; }
}

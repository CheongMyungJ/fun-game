// 그네뛰기: 내려올 때 누르고 있다가 맨 아래에서 놓으며 구른다. 앞으로 높이 오르면 방울 셋이 차례로 울린다
import * as THREE from 'three';
import { Geune, GEUNE } from '@shared/fest/games.js';
import { clamp } from '@shared/noise.js';
import { h } from '../ui/dom.js';
import { buzz } from '../impact.js';
import { FestStage, dot } from './stage.js';

const PI = Math.PI, _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
export class SwingGame extends FestStage {
  constructor(nm, seed) {
    super(nm, 'swing', new Geune(seed)); this.G = nm.M.move.geune; this.W = nm.M.move.swing; this.L = 5.62; this.a = -GEUNE.a0; this.sq = 0; this.kick = 0; const c = this.local(this.G, 0, 0, 0); this.center = [c[0], c[2]]; this.wind = 0;
    this.bells = [0, 1, 2].map(() => h('i')); this.hi = h('b', null, '0'); this.bar(h('div', { class: 'ft-bells' }, this.bells), h('div', { class: 'ft-high' }, this.hi, h('span', null, '도'))); this.dial = h('div', { class: 'ft-dial small' }, this.rg = h('i', { class: 'rg' }), h('i', { class: 'mk' })); this.cue = h('div', { class: 'ft-cue' }); this.tip = h('p', { class: 'nb-tip' }, '내려올 때 누르고, 맨 아래에서 놓으세요'); this.el.prepend(this.dial, this.cue, this.tip); this.left = h('div', { class: 'ft-left' }); this.el.append(this.left);
    this.m.play('f_swing', 9999, { loop: true }); this.act = 'f_swing';
    this.intro('fgeune', '그네뛰기', [[dot('#4f9a8a', '꾹'), '내려오기 시작하면 누르기', '몸을 낮추고 힘을 모읍니다'], [dot('#ffb84a', '탁'), '맨 아래에서 놓기', '발을 굴러 높이 올라갑니다'], [dot('#e2432e', '셋'), '앞쪽의 방울 셋', '높이 오를수록 차례로 울립니다']], () => { this.begin(); this.say('구른다!', 'big'); });
  }
  down() { this.put(0); }
  lift() { this.put(1); }
  on(e) {
    const g = this.game, S = g.sfx; if (e.e === 'kick') { this.kick = e.g >= 1 ? 1 : 0.3; const p = this.foot(); if (e.g >= 0) { S.play('gust', { rate: 0.8 + this.sim.a / 90, gain: 0.5 + e.g * 0.25 }); if (e.g) S.play('stamp', { rate: 1.2 }); buzz(e.g === 2 ? 22 : 10, true); } this.say(e.g === 2 ? '차올라라!' : e.g === 1 ? '좋아요' : e.off < 0 ? '조금 일러요' : '조금 늦었어요', e.g === 2 ? 'gold' : e.g < 1 ? 'dim' : ''); if (e.g === 2) { g.fx.glints(...p, { color: '#d8f8e0', n: 6, rad: 0.6, life: 0.8, rise: 0.6 }); this.dial.classList.remove('hit'); void this.dial.offsetWidth; this.dial.classList.add('hit'); } }
    else if (e.e === 'bell') { const i = e.n - 1, b = this.nm.M.move.bells[i], q = this.local(b, 0, -0.5, 0); this.bells[i].classList.add('on'); b.userData.hit = 1.4; [0, 0.12, 0.26].forEach((d, k) => setTimeout(() => S.play('chime', { rate: 0.9 + i * 0.18 + k * 0.06 }), d * 1000)); g.fx.glints(...q, { color: '#ffe48a', n: 18, rad: 0.8, life: 1.4, rise: 0.4 }); g.fx.flash(...q, { color: '#ffe9a8', size: 2, life: 0.25 }); this.say(['첫째 방울!', '둘째 방울!', '셋째 방울! 하늘에 닿았다!'][i], 'gold big'); buzz([20, 40, 60], true); for (const f of this.nm.folk) if (!f.sit && f.job !== 'pray') f.m.play(i > 1 ? 'e_cheer' : 'e_clap', 2.6); if (i > 1) S.play('nmCheer'); }
    else if (e.e === 'peak') { if (e.a > 30) S.play('gust', { rate: 0.6, gain: 0.25 }); }
  }
  // 발이 닿은 곳
  foot() { return this.local(this.W, 0, -this.L, 0); }
  tick() {
    const s = this.sim, low = s.low, u = clamp((low - this.t) / (s.H / 2), 0, 1), on = this.t >= s.from && this.t < low + GEUNE.good && !s.used; this.dial.classList.toggle('on', on); this.dial.classList.toggle('now', Math.abs(low - this.t) < GEUNE.fine + 25); this.rg.style.transform = `scale(${(1 + u * 1.9).toFixed(3)})`; const need = on && !this.held ? '꾹' : on ? '놓기!' : ''; if (need !== this.need) { this.need = need; this.cue.textContent = s.i < 10 ? need : ''; }
    this.hi.textContent = Math.round(s.top); this.left.textContent = `${Math.max(0, Math.ceil((GEUNE.n - s.i) / 2))}번 남음`; if (s.i > 6) this.tip.classList.add('gone');
  }
  closing() { this.dial.classList.remove('on'); this.cue.textContent = ''; this.wait = 2.2; this.say('내려옵니다', 'big'); }
  body(dt) {
    const s = this.sim, t = this.over ? this.t + (this.vis - (this.v0 ??= this.vis)) * 1000 : this.now(), was = this.a; this.a = this.over ? Math.sin((this.vis - this.v0) * 2.7) * s.a * Math.exp(-(this.vis - this.v0) * 0.8) : this.p0 && t >= s.from ? s.angle(t) : -GEUNE.a0 * (this.p0 ? 1 : 0.6 + 0.4 * Math.cos(this.vis * 1.4)); if (this.over && this.v0 === this.vis) this.a = was;
    this.sq += ((this.held && !this.over ? 1 : 0) - this.sq) * Math.min(1, dt * 9); this.kick = Math.max(0, this.kick - dt * 1.8); this.W.rotation.x = -this.a * PI / 180; this.W.updateMatrixWorld(true); const M = this.m, vel = (this.a - was) / Math.max(dt, 0.001); M.sq = this.sq; M.lean = clamp(vel / 160, -0.9, 0.9) - this.kick * 0.5;
    const G = this.me.group; this.W.matrixWorld.decompose(_p, _q, _s); G.quaternion.copy(_q); const f = this.foot(); G.position.set(f[0], f[1] + 0.02, f[2]); if (Math.abs(vel) > 120 && Math.random() < dt * 9) this.game.fx.glints(f[0], f[1] + 1, f[2], { color: '#e8fff0', n: 1, rad: 0.5, life: 0.6, rise: 0 });
    const q = this.local(this.G, 0, this.nm.M.move.swing.position.y - this.L, 0), [x, y] = this.screen(...q); this.dial.style.left = this.cue.style.left = x + 'px'; this.dial.style.top = y + 'px'; this.cue.style.top = y + 54 + 'px';
  }
  shadows(c) { const f = this.foot(), g = this.local(this.G, 0, 0, 0); c.add(f[0], g[1], f[2], 0.42); }
  cam(dt) {
    const s = this.sim, f = this.foot(), c = this.local(this.G, 0, 3.0, 0), k = this.ck = (this.ck || 0) + (clamp((s.a - 18) / 50, 0, 1) - (this.ck || 0)) * Math.min(1, dt), w = this.game.world.camera.aspect, m = this.done ? 0 : 0.34; this.game.cam.talk({ x: c[0] + (f[0] - c[0]) * m, y: c[1] - 0.7 + k * 0.6 + (f[1] - c[1] + 2) * 0.24, z: c[2] + (f[2] - c[2]) * m, yaw: this.G.rotation.y + PI + 0.4 + Math.sin(this.vis * 0.13) * 0.05, pitch: 0.03, dist: (w > 1.9 ? 8 : 8.8) + k * 2.6, fov: 46 });
  }
  report() { const n = this.sim.rung, t = Math.round(this.sim.top); this.nm.sheet(this, 0, 0, n === 3 ? '구름을 찼습니다!' : n === 2 ? '치맛자락이 하늘을 덮었습니다' : n === 1 ? '방울 소리가 울렸습니다' : '바람만 살짝 탔습니다', n === 3 ? '강 건너 산까지 다 보였다고 합니다.' : '맨 아래를 지나는 순간에 맞춰 발을 구르면 더 높이 오릅니다.', [['방울', n + ' / 3'], ['가장 높이', t + '도']]); }
  close() { super.close(); this.W.rotation.x = 0; this.me.group.quaternion.identity(); this.me.group.rotation.set(0, this.me.r, 0); this.m.sq = this.m.lean = 0; }
}

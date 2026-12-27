// 쥐불놀이: 불깡통이 발치를 지날 때마다 톡 눌러 키우고, 활활 타면 달집으로 던진다
import * as THREE from 'three';
import { Jwibul, JWI } from '@shared/fest/games.js';
import { clamp } from '@shared/noise.js';
import { h } from '../ui/dom.js';
import { groundAt } from '../engine/terrain.js';
import { Blaze } from '../engine/blaze.js';
import { buzz } from '../impact.js';
import { kit, Part, C } from '../models/structures.js';
import { FestStage, dot } from './stage.js';
import { HUT, own } from './place.js';

const PI = Math.PI, TAU = PI * 2, R = 1.22, SH = 1.34, _h = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3();
function can() { const K = kit(), P = new Part(K); for (const s of [1, -1]) P.B.tube(P.p(s * 0.09, 0.1, 0), P.p(0, 0.34, 0), 0.008, 0.008, 4, C.iron); P.cyl('#8a8f9c', 0.12, 0.11, 0.24, 12, 0, 0, 0); for (let k = 0; k < 9; k++) P.K.Lm.orb(0.02, '#ffb04a', { pos: P.p(Math.sin(k * 0.7) * 0.116, -0.03 + (k % 2) * 0.08, Math.cos(k * 0.7) * 0.116) }, 5, 4); P.K.Lm.orb(0.1, '#ff9a3a', { pos: P.p(0, 0.1, 0), color2: '#ffe08a' }, 9, 7); return own(K, 'ft_can'); }
export class FireGame extends FestStage {
  constructor(nm, seed) {
    super(nm, 'jwi', new Jwibul(seed)); const g = this.game, S = g.world.scene; this.can = can(); S.add(this.can); this.line = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3)), new THREE.LineBasicMaterial({ color: '#3a3430' })); this.line.frustumCulled = false; S.add(this.line);
    // 던지는 쪽은 달집. 사람은 마당 왼쪽 뒤에 선다
    this.pos = this.at(-7.6, -9.4); const T = this.hut = this.at(HUT.x, HUT.z); this.dir = Math.atan2(T[0] - this.pos[0], T[2] - this.pos[2]); this.far = Math.hypot(T[0] - this.pos[0], T[2] - this.pos[2]); this.center = [this.pos[0], this.pos[2]]; this.heat = 0;
    this.fire = new Blaze(S, [[0, 0.3, 1.5, 1.2], [-0.9, 0.2, 0.7, 0.9], [0.8, 0.2, 0.9, 0.9], [0, 1.5, 0.5, 1.7], [0.2, 2.6, 0, 1.5]].map(([x, y, z, s]) => ({ x: T[0] + x, y: T[1] + y, z: T[2] + z, s }))); for (const m of this.fire.list) m.scale.setScalar(0.001); this.size = [1.2, 0.9, 0.9, 1.7, 1.5]; this.trail = g.fx.takeTrail('#ff8a2a', '#fff0b0', '#ff4a1a', 0.46, 1.5);
    // 깡통에서 솟는 불꽃과 사람을 비추는 불빛
    this.lick = new Blaze(S, [{ x: this.pos[0], y: this.pos[1], z: this.pos[2], s: 0.3 }]); this.lamp = { x: this.pos[0], y: this.pos[1] + 1, z: this.pos[2], s: 1.5, bare: true }; g.world.lights.setGroup('jwi', [this.lamp]);
    this.shots = [0, 1, 2].map(() => h('i')); this.bar(h('div', { class: 'ft-heat' }, this.hb = h('i')), h('div', { class: 'ft-shots' }, this.shots)); this.go = h('button', { class: 'ft-go' }, '던지기'); this.go.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.put(1); }); this.mark = h('div', { class: 'ft-foot' }); this.tip = h('p', { class: 'nb-tip' }, '불깡통이 발치를 지날 때 톡!'); this.el.prepend(this.mark, this.tip, this.go);
    this.m.play('f_spin', 9999, { loop: true }); this.act = 'f_spin';
    this.intro('fjwi', '쥐불놀이', [[dot('#ff8a3a', '톡'), '발치를 지날 때 화면을 톡', '맞을수록 빠르게 돌고 불이 커집니다'], [dot('#ffd24a', '휙'), '활활 타면 던지기', '발치를 막 지난 순간에 던져야 달집에 닿습니다'], [dot('#5a8cff', '3'), '세 번 던집니다', '달집이 크게 타오를수록 좋습니다']], () => { this.begin(); this.say('돌려라!', 'big gold'); });
  }
  down() { this.put(0); this.held = false; }
  on(e) {
    const g = this.game, S = g.sfx, q = this.can.position; if (e.e === 'push') { S.play('gust', { rate: 0.9 + this.sim.w * 0.25, gain: 0.7 }); if (e.g) { buzz(e.g === 2 ? 16 : 8); g.fx.sparks(q.x, q.y, q.z, { n: e.g * 5, color: '#ffb04a', speed: 3, life: 0.5, gravity: 5 }); this.mark.classList.remove('hit'); void this.mark.offsetWidth; this.mark.classList.add('hit'); if (e.g === 2) this.say('휙!', 'gold'); } else this.say('헛손질', 'dim'); }
    else if (e.e === 'hot') { this.say('활활 탄다! 던져라!', 'big gold'); this.go.classList.add('on'); S.play('fire'); } else if (e.e === 'cool') { this.go.classList.remove('on'); this.say('불이 잦아들었다', 'dim'); }
    else if (e.e === 'cold') this.say('아직 덜 탔어요', 'dim');
    else if (e.e === 'throw') { this.go.classList.remove('on'); const n = this.sim.res.length - 1; this.fly = { t: 0, s: e.s, from: q.clone(), n }; this.m.play('f_throw', 1.1); this.act = null; S.play('swingBig', { rate: 1.2 }); buzz(30, true); }
    else if (e.e === 'new') { this.fly = null; this.m.play('f_spin', 9999, { loop: true }); this.act = 'f_spin'; }
  }
  _land() {
    const F = this.fly, g = this.game, ok = F.s >= 78, p = F.to; this.shots[F.n].classList.add(ok ? 'ok' : F.s >= 45 ? 'so' : 'no'); this.heat = Math.min(1, this.heat + F.s / 300); g.sfx.play('fire', { gain: 1 }); g.sfx.play('thud', { rate: 0.9 }); g.fx.burst(p.x, p.y, p.z, { rad: ok ? 2.6 : 1.2, color: '#ff8a3a', life: 0.4, smoke: true }); g.fx.sparks(p.x, p.y, p.z, { n: ok ? 26 : 10, color: '#ffb04a', speed: ok ? 7 : 4, life: 0.9, gravity: 4 });
    this.say(F.s === 100 ? '한가운데 꽂혔다!' : ok ? '달집에 불이 붙었다!' : F.s >= 45 ? '가장자리에 걸쳤다' : F.o < 0 ? '너무 낮게 날았다' : '너무 높이 날았다', ok ? 'gold big' : ''); if (ok) { this.nm.shake = 0.3; g.sfx.play('nmCheer'); for (const f of this.nm.folk) if (!f.sit && f.job === 'cheer') f.m.play('e_cheer', 2.4); }
  }
  tick() { this.hb.style.width = clamp((this.sim.w - 0.6) / (JWI.max - 0.6), 0, 1) * 100 + '%'; this.hb.parentNode.classList.toggle('hot', this.sim.hot); if (this.sim.res.length || this.sim.hot) this.tip.classList.add('gone'); }
  closing() { this.go.classList.remove('on'); this.wait = 3.4; }
  body(dt) {
    const s = this.sim, g = this.game, P = this.pos, a = s.u * TAU, fx = Math.sin(this.dir), fz = Math.cos(this.dir), sx = Math.cos(this.dir), sz = -Math.sin(this.dir), k = this.m.scale || 1; this.m.arc = a; this.m.w = s.w;
    if (!this.done) this.stand(P, this.dir); else this.stand(P, this.dir + PI / 2 * 0.8);
    const L = Math.sin(a) * R, Y = SH * k - Math.cos(a) * R, off = 0.36; const q = this.can.position, seen = !this.over || this.fly; this.can.visible = this.line.visible = !!seen;
    if (this.fly) {
      const F = this.fly; if (!F.to) { const ok = F.s >= 78, low = F.o < 0, d = ok ? this.far - 0.7 : F.s >= 45 ? this.far - 2.2 : low ? this.far * 0.5 : this.far + 4, x = P[0] + fx * d, z = P[2] + fz * d; F.to = new THREE.Vector3(x, ok ? this.hut[1] + (F.s === 100 ? 2.0 : 1.1) : groundAt(x, z) + 0.2, z); F.up = F.s >= 45 ? 3.2 : low ? 0.8 : 5.4; }
      const was = F.t; F.t += dt; const u = Math.min(1, F.t / 0.85); q.lerpVectors(F.from, F.to, u); q.y += Math.sin(u * PI) * F.up; this.can.rotation.set(F.t * 14, 0, F.t * 5); if (was < 0.85 && F.t >= 0.85) { this._land(); this.can.visible = false; } if (F.t >= 0.85) this.can.visible = false; this.line.visible = false; if (u < 1) { g.fx.sparks(q.x, q.y, q.z, { n: 2, color: '#ff9a3a', speed: 1, life: 0.5, gravity: 1 }); }
    } else if (seen) { q.set(P[0] + fx * L + sx * -off, P[1] + Math.max(0.16, Y), P[2] + fz * L + sz * -off); this.can.rotation.set(0, this.dir, 0); this.can.rotateX(a); const l = this.line.geometry.attributes.position; l.setXYZ(0, q.x, q.y + 0.1, q.z); const H = this.m.bones[this.m.I.handR].getWorldPosition(_h); l.setXYZ(1, H.x, H.y, H.z); l.needsUpdate = true; { const from = this.wasA ?? a, n = Math.min(6, Math.max(1, Math.ceil(Math.abs(a - from) / 0.16))); for (let i = 1; i <= n; i++) { const b = from + (a - from) * i / n, s0 = Math.sin(b), c0 = Math.cos(b), w = 0.05 + s.w * 0.075, X = (r) => [P[0] + fx * s0 * r - sx * off, Math.max(P[1] + 0.1, P[1] + SH * k - c0 * r), P[2] + fz * s0 * r - sz * off]; this.trail.push(_a.set(...X(R - w)), _b.set(...X(R + w * 0.8)), 1); } this.wasA = a; } if (Math.random() < dt * (6 + s.w * 14)) g.fx.sparks(q.x, q.y, q.z, { n: 1, color: s.hot ? '#ffd05a' : '#ff8a3a', speed: 1.2, life: 0.6, gravity: 3 }); }
    const [mx, my] = this.screen(P[0] + sx * -off, P[1] + 0.16, P[2] + sz * -off); this.mark.style.left = mx + 'px'; this.mark.style.top = my + 'px'; this.mark.classList.toggle('on', !this.fly && !this.over && !!this.p0); this.mark.classList.toggle('near', Math.abs(s.off()) < JWI.good);
    if (this.fly || !seen) this.wasA = undefined; { const f = this.lick.list[0], hot = s.hot ? 1 : 0; f.visible = this.can.visible; f.position.set(q.x, q.y + 0.04, q.z); f.scale.setScalar(0.16 + clamp(s.w, 0, 2.4) * 0.07 + hot * 0.07); this.lick.update(dt, this.me, 999); Object.assign(this.lamp, { x: this.can.visible ? q.x : this.hut[0], y: q.y, z: this.can.visible ? q.z : this.hut[2], s: this.can.visible ? 1.2 + s.w * 0.4 : 0.01 + this.heat * 3 }); }
    this.fire.update(dt, this.me, 999); this.glow = (this.glow || 0) + (this.heat - (this.glow || 0)) * Math.min(1, dt * 1.4); this.fire.list.forEach((m, i) => { m.visible = this.glow > 0.03 + i * 0.12; m.scale.setScalar(Math.max(0.001, this.size[i] * clamp((this.glow - i * 0.12) * 1.8, 0, 1.15))); }); if (this.glow > 0.2 && Math.random() < dt * 14 * this.glow) g.fx.sparks(this.hut[0] + (Math.random() - 0.5) * 2, this.hut[1] + 2 + Math.random() * 2, this.hut[2] + (Math.random() - 0.5) * 2, { n: 1, color: '#ffb04a', speed: 1.4, life: 1.4, gravity: -1.5 });
  }
  cam(dt) { const F = this.fly || this.over, k = this.ck = (this.ck || 0) + ((F ? 1 : 0) - (this.ck || 0)) * Math.min(1, dt * 2.4), d = 2.6 + k * 2.6, P = this.pos, w = this.game.world.camera.aspect; this.game.cam.talk({ x: P[0] + Math.sin(this.dir) * d, y: P[1] + 1.55 + k * 0.5, z: P[2] + Math.cos(this.dir) * d, yaw: this.dir + PI / 2 + 0.16, pitch: 0.05, dist: (w > 1.9 ? 5.6 : 6.2) + k * 4.2, fov: 44 }); }
  report() { const n = this.sim.res.filter((s) => s >= 78).length; this.nm.sheet(this, 0, 0, n === 3 ? '달집이 하늘까지 탑니다!' : n ? '달집에 불이 붙었습니다' : '불씨만 날렸습니다', n === 3 ? '올해는 풍년이 틀림없다고들 합니다.' : n ? '타닥타닥, 대나무 터지는 소리에 묵은 액이 달아납니다.' : '깡통이 발치를 지날 때 누르고, 막 지난 순간에 던져 보세요.', [['달집에 닿음', `${n} / ${JWI.n}`]]); }
  close() { super.close(); this.can.removeFromParent(); for (const o of this.can.userData.own) o?.dispose(); this.line.removeFromParent(); this.line.geometry.dispose(); this.line.material.dispose(); for (const m of this.fire.list) m.removeFromParent(); this.fire.mat.dispose(); this.fire.cool.dispose(); this.fire.list[0].geometry.dispose(); this.lick.list[0].removeFromParent(); this.lick.list[0].geometry.dispose(); this.lick.mat.dispose(); this.lick.cool.dispose(); this.game.world.lights.setGroup('jwi', []); this.game.fx.freeTrail(this.trail); this.m.arc = 0; }
}

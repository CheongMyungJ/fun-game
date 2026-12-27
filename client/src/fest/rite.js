// 하루 한 번의 풍속: 해돋이·달맞이 소원, 세배, 부럼 깨기, 창포물에 머리 감기. 서버가 받아 준 뒤에 나오는 짧은 장면이다
import { RITES, FEST } from '@shared/festival.js';
import { clamp } from '@shared/noise.js';
import { h, coin } from '../ui/dom.js';
import { mark } from '../ui/marks.js';
import { buzz } from '../impact.js';
import { Stage } from '../nm/sheet.js';
import * as THREE from 'three';

const PI = Math.PI, _v = new THREE.Vector3(), ease = (u) => u * u * (3 - 2 * u), SKY = Math.atan2(0.85, 0.42);      // 해와 달이 뜨는 쪽(world3d.js 의 해 방향)
const LEN = { sun: 9.5, moon: 9.5, sebae: 6.4, bureom: 4.6, changpo: 6.2 };
export class Rite extends Stage {
  constructor(nm, m) {
    super(nm, 'ft rite'); this.r = m.r; this.m0 = m; this.t = 0; this.sent = true; this.R = RITES[m.r]; this.me = this.game.ents.me; this.m = this.me.model; this.len = LEN[m.r]; this.cue = new Set(); this.sky = this.R.sky;
    const kind = this.sky ? 'hill' : m.r, G = this.G = nm.M.kinds[kind].g; this.A = FEST.r + G.userData.yaw; const c = this.at(0, 0, 0); this.center = [c[0], c[2]]; this.f = nm.who(m.r === 'sebae' ? 'sebae' : m.r); this.wish = h('p', { class: 'ft-wish' }, `“${this.R.opts[m.w]}”`); this.el.append(this.wish);
    this.el.addEventListener('pointerdown', (e) => { if (!e.target.closest('button') && this.t > 1.4 && !this.done) this.t = Math.max(this.t, this.len - 0.05); }); this.x.classList.add('gone'); const s = this[m.r]; this.go = s; if (this.sky) this.game.music.hush = false; this.m.setExpr?.(this.sky ? 'proud' : '');
    if (this.sky) this.m.play('f_wish', 9999, { loop: true }); else if (m.r === 'sebae') this.m.play('e_deepbow', 4.2); else if (m.r === 'bureom') this.m.play('f_bite', 9999, { loop: true }); else this.m.play('f_wash', 9999, { loop: true });
    if (this.sky) for (const f of nm.folk) if (f.job === 'pray') f.r = SKY - 0.12;
    if (this.sky && this.f) { const f = this.f, p = this.at(3.25, 0, -0.9); f.over = 1; f.m.group.position.set(p[0], f.y, p[2]); f.m.group.rotation.set(0, SKY - 0.2, 0); f.gx = p[0]; f.gz = p[2]; f.gy = f.y; f.m.play('f_wish', 9999, { loop: true }); }
  }
  at(x, y, z) { return _v.set(x, y, z).applyMatrix4(this.G.matrixWorld).toArray(); }
  step() {}
  once(k, t) { if (this.t < t || this.cue.has(k)) return false; this.cue.add(k); return true; }
  put(x, y, z, r) { this.me.group.position.set(...this.at(x, y, z)); this.me.group.rotation.set(0, r, 0); }
  after(dt) {
    if (!this.done) this.t += dt; else this.t += dt * 0.4; const g = this.game, u = clamp(this.t / this.len, 0, 1); this.wish.classList.toggle('on', this.t > 1.2 && this.t < this.len - 1); this[this.r](dt, u, g);
    if (!this.done && this.t >= this.len) { this.done = true; this.card(); }
  }
  // ---- 해와 달
  sun(dt, u) { this._rise(dt, u, 0); }
  moon(dt, u) { this._rise(dt, u, 1); }
  _rise(dt, u, moon) {
    const g = this.game, W = g.world, k = ease(clamp((this.t - 0.6) / (this.len - 2.4), 0, 1)); this.nm.day = moon ? 0.79 : 0.237 + 0.032 * k; W.rise = { el: 0.05 + k * (moon ? 0.23 : 0.24), big: 1, moon }; this.put(0.0, 0.34, 0.55, SKY);
    if (this.once('a', 1.6)) g.sfx.play(moon ? 'chime' : 'gust', { gain: 0.6 }); if (this.once('b', this.len * 0.55)) { g.sfx.play('nmOpen'); buzz(30, true); this.say(moon ? '달 떴다!' : '해 떴다!', 'gold big'); for (const f of this.nm.folk) if (f.job === 'cheer' || f.job === 'talk') f.m.play('e_cheer', 2.6); }
    if (k > 0.4 && Math.random() < dt * 8) { const p = this.at((Math.random() - 0.5) * 6, 0.4 + Math.random() * 2, -1 - Math.random() * 3); g.fx.glints(...p, { color: moon ? '#dfe8ff' : '#ffd9a0', n: 1, rad: 0.4, life: 1.8, rise: 0.5 }); }
    const p = this.me.group.position, s = Math.sin(SKY), c = Math.cos(SKY), a = W.camera.aspect; g.cam.talk({ x: p.x + s * 0.4 - c * 0.95, y: p.y + 1.72 + k * 0.25, z: p.z + c * 0.4 + s * 0.95, yaw: SKY - 0.13, pitch: -0.05 - k * 0.1, dist: (a > 1.9 ? 4.2 : 4.7) - k * 0.5, fov: 42 });
  }
  // ---- 세배
  sebae(dt, u, g) {
    this.put(0, 0.05, 1.62, this.A + PI); const f = this.f; if (this.once('t', 0.1)) f?.m.setExpr?.('smile'); if (this.once('a', 3.6)) { if (f) { this.nm.tell(f, this.R.done[this.m0.w], 5); f.m.play('e_laugh', 2.6); f.m.setExpr?.('laugh'); } g.sfx.play('nmCheer', { gain: 0.5 }); }
    if (this.once('b', 4.6)) { this.m.play('e_heart', 2.4); this.m.setExpr?.('joy'); g.sfx.play('clear'); const p = this.at(0, 1.1, 1.0); g.fx.glints(...p, { color: '#ffe28a', n: 14, rad: 0.7, life: 1.2, rise: 0.8 }); this.pouch = h('div', { class: 'ft-pouch' }, h('i', { html: mark('purse') }), h('b', null, '세뱃돈')); this.el.append(this.pouch); }
    const k = ease(u), p = this.at(0.12, 0.86, 0.45), a = g.world.camera.aspect; g.cam.talk({ x: p[0], y: p[1], z: p[2], yaw: this.A + PI + 0.78 - k * 0.22, pitch: 0.16, dist: (a > 1.9 ? 4.2 : 4.6) - k * 0.4, fov: 38 });
  }
  // ---- 부럼
  bureom(dt, u, g) {
    this.put(-0.25, 0.04, 1.32, this.A - 0.1); this.m.bite = clamp((this.t - 0.7) / 0.7, 0, 1) - clamp((this.t - 2.2) / 0.4, 0, 1);
    if (this.once('a', 1.75)) { g.sfx.play('crack'); g.sfx.play('thok', { rate: 0.8 }); setTimeout(() => g.sfx.play('crack', { rate: 1.2 }), 90); this.nm.shake = 0.16; buzz(60, true); this.say('와작!', 'gold big'); this.m.setExpr?.('proud'); const b = this.m.bones[this.m.I.head].getWorldPosition(_v), q = [b.x + Math.sin(this.A) * 0.2, b.y + 0.06, b.z + Math.cos(this.A) * 0.2]; g.fx.shards(...q, { n: 14, color: '#a8703a', color2: '#7a4a26', speed: 2.2, size: 0.05, life: 0.7 }); g.fx.puffs(...q, { n: 5, color: '#f0dcb4', size: 0.13, speed: 0.5, rad: 0.06, life: 0.45, up: 0.3 }); }
    if (this.once('b', 2.7)) { this.m.setExpr?.('laugh'); this.m.play('e_laugh', 2.2); if (this.f) { this.nm.tell(this.f, '와작 소리 좋다! 부스럼 썩 물러가라!', 3); this.f.m.play('e_clap', 2.4); } }
    const a = g.world.camera.aspect, p = this.at(0.1, 1.42, 1.3); g.cam.talk({ x: p[0], y: p[1] * 1, z: p[2], yaw: this.A + PI - 0.12 + ease(u) * 0.14, pitch: 0.02, dist: (a > 1.9 ? 2.0 : 2.25) - ease(u) * 0.15, fov: 34 });
  }
  // ---- 창포
  changpo(dt, u, g) {
    const w = clamp((this.t - 0.2) / 0.7, 0, 1) - clamp((this.t - 3.7) / 0.6, 0, 1); this.m.wash = ease(w); const turn = ease(clamp((this.t - 3.9) / 0.8, 0, 1)), k = this.t; this.put(0.12, 0.04, 1.36, this.A + PI + turn * (PI - 0.35));
    if (w > 0.9 && Math.random() < dt * 9) { const p = this.at(0.12 + (Math.random() - 0.5) * 0.4, 0.42, 0.62); g.fx.sparks(...p, { n: 4, color: '#a8e8d8', core: '#ffffff', speed: 1.6, size: 0.09, life: 0.45, gravity: 7 }); if (Math.random() < 0.5) g.sfx.play('splash', { rate: 1.3 + Math.random() * 0.4, gain: 0.35 }); }
    if (this.once('a', 4.5)) { this.m.play('e_wow', 2); this.m.setExpr?.('joy'); g.sfx.play('chime'); const b = this.m.bones[this.m.I.head].getWorldPosition(_v); g.fx.glints(b.x, b.y + 0.15, b.z, { color: '#d8ffe8', n: 18, rad: 0.5, life: 1.3, rise: 0.3 }); this.say('반들반들!', 'gold big'); if (this.f) this.nm.tell(this.f, '어머, 머릿결 좀 봐요!', 3); }
    const a = g.world.camera.aspect, e = ease(clamp((k - 3.4) / 1.4, 0, 1)), p = this.at(0.12, 0.95 + e * 0.42, 1.2); g.cam.talk({ x: p[0], y: p[1], z: p[2], yaw: this.A + PI * 0.5 + 0.35 + e * (PI * 0.5 - 0.5), pitch: 0.12 - e * 0.08, dist: (a > 1.9 ? 3.1 : 3.4) - e * 0.8, fov: 36 });
  }
  // ---- 받은 것
  card() {
    const m = this.m0, g = this.game; this.box = h('div', { class: 'nb-end win' }, h('div', { class: 'nb-in ft-in' }, h('small', null, this.R.name), h('b', null, m.r === 'sebae' ? '새해 복 많이 받으세요' : this.sky ? '소원을 빌었습니다' : this.R.done[m.w].split(/(?<=[!.]) /)[0]), h('p', null, this.sky ? this.R.done[Math.random() * this.R.done.length | 0] : m.r === 'sebae' ? this.R.done[m.w] : this.R.done[m.w].split(/(?<=[!.]) /).slice(1).join(' ')),
      h('div', { class: 'nb-nums' }, h('span', null, h('em', null, '+' + m.bok), '복'), h('span', null, h('em', null, m.buff), '한 시간 동안'), m.gold ? h('span', null, h('em', null, coin(m.gold)), '세뱃돈') : null), h('div', { class: 'nb-btns' }, h('button', { class: 'btn gold', onclick: () => this.nm.quit() }, '좋아요'))));
    this.box.addEventListener('pointerdown', (e) => e.stopPropagation()); this.pouch?.remove(); this.el.append(this.box); g.sfx.play('clear'); this.x.classList.remove('gone');
  }
  close() { super.close(); this.game.world.rise = null; this.nm.day = null; this.m.bite = this.m.wash = 0; this.m.setExpr?.(''); for (const f of this.nm.folk) if (f.job === 'pray') f.r = f.r0; }
}

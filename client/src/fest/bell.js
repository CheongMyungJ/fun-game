// 새해 종 치기: 누르면 당목을 뒤로 물리고, 울림이 종에 모이는 순간 놓는다. 열두 번이 열두 달
import { Bell, BELL } from '@shared/fest/games.js';
import { clamp } from '@shared/noise.js';
import { h } from '../ui/dom.js';
import { buzz } from '../impact.js';
import { FestStage, dot, bakeBell } from './stage.js';

const PI = Math.PI, MON = ['정월', '이월', '삼월', '사월', '오월', '유월', '칠월', '팔월', '구월', '시월', '동짓달', '섣달'];
export class BellGame extends FestStage {
  constructor(nm, seed) {
    super(nm, 'bell', new Bell(seed)); const g = this.game, B = this.B = nm.M.move.bell, L = this.log = nm.M.move.log; this.center = this.local(B, 0, 0, 0).filter((_, i) => i !== 1); this.z = 0; this.v = 0; this.ring = 0; this.months = MON.map((t) => h('i', null, t));
    this.bar(h('div', { class: 'ft-months' }, this.months)); this.dial = h('div', { class: 'ft-dial' }, this.rg = h('i', { class: 'rg' }), h('i', { class: 'mk' }), this.pw = h('i', { class: 'pw' })); this.tip = h('p', { class: 'nb-tip' }, '꾹 눌러 당목을 물리고, 고리가 모일 때 놓으세요'); this.el.prepend(this.dial, this.tip);
    const f = nm.who('bell'); if (f) f.m.setExpr?.('smile'); g.music.hush = true; const c = g.sfx.ctx; this.live = c?.state === 'running'; if (this.live) { this.snd = bakeBell(c, 104, 6); this.dull = bakeBell(c, 104, 1.4, 0.3); } void L;
    this.intro('fbell', '새해 종 치기', [[dot('#4f9a8a', '꾹'), '누르고 있으면 당목이 물러납니다', '한껏 물려야 소리가 큽니다'], [dot('#ffb84a', '탁'), '고리가 가운데로 모일 때 놓기', '울림이 종에 닿는 순간입니다'], [dot('#5a8cff', '12'), '열두 번이 열두 달', '맑게 울린 달은 한 해 내내 맑습니다']], () => { this.begin(); this.say('첫 종을 준비하세요', 'big'); });
  }
  down() { this.put(0); this.game.sfx.play('reel', { rate: 0.7, gain: 0.6 }); }
  lift() { this.put(1); }
  on(e) {
    const g = this.game, S = g.sfx; if (e.e === 'dull') { if (e.pull > 0.15) { this.hit = 0.6; this.v = -5; S.play('thok', { rate: 0.7 }); this.say('아직이에요', 'dim'); } return; }
    if (e.e === 'miss') { const i = this.sim.beats.indexOf(e.b); this.months[i].classList.add('no'); this.say('놓쳤습니다', 'dim'); return; }
    if (e.e !== 'ring') return; const i = this.sim.beats.indexOf(e.b), pure = e.g === 1, q = this.local(this.B, 0, 1.8, 0.8); this.months[i].classList.add(pure ? 'ok' : 'so'); this.hit = 1; this.v = -9; this.ring = 1; this.nm.shake = pure ? 0.26 : 0.12; buzz(pure ? 60 : 24, true);
    if (this.live) { const n = g.music.tap('bell', 1, { buf: pure || e.g > 0.5 ? this.snd : this.dull }); if (n) (this.src ||= new Set()).add(n); } else S.play('bell'); S.play('drumLow', { gain: 0.6 });
    this.say(e.weak ? '더 물려야 합니다' : pure ? `${MON[i]}, 맑음!` : e.off < 0 ? '조금 일러요' : e.g > 0.5 ? '좋아요' : '조금 늦었어요', pure ? 'gold big' : ''); g.fx.ring(q[0], q[2], { y: q[1] - 1.1, rad: pure ? 9 : 5, color: pure ? '#ffe08a' : '#dfe8f0', life: pure ? 1.1 : 0.7, width: 0.6 }); if (pure) { g.fx.glints(...q, { color: '#ffe9a8', n: 9, rad: 1.4, life: 1.3, rise: 1 }); this.dial.classList.remove('hit'); void this.dial.offsetWidth; this.dial.classList.add('hit'); }
  }
  tick() {
    const b = this.sim.beats[this.sim.i], D = this.dial; if (!b || this.sim.over) { D.classList.remove('on'); return; } const u = clamp((b.t - this.t) / b.w, 0, 1), near = Math.abs(b.t - this.t) < BELL.fine + 30; D.classList.toggle('on', this.t > b.t - b.w); D.classList.toggle('now', near); this.rg.style.transform = `scale(${(1 + u * 2.1).toFixed(3)})`; this.rg.style.opacity = clamp((1 - u) * 3, 0, 1);
    const pull = this.held && this.sim.down >= 0 ? clamp((this.t - this.sim.down) / BELL.pull, 0, 1) : 0; this.pw.style.transform = `scale(${pull.toFixed(3)})`; this.pw.classList.toggle('full', pull >= 1); if (this.sim.i > 2) this.tip.classList.add('gone');
  }
  closing() { this.dial.classList.remove('on'); this.say('열두 달이 모두 울렸습니다', 'gold big'); this.m.play('e_cheer', 2.6); this.act = null; const f = this.nm.who('bell'); f?.m.play('e_clap', 3); this.wait = 2.6; }
  body(dt) {
    const pull = this.held && this.sim.down >= 0 && !this.over ? clamp((this.now() - this.sim.down) / BELL.pull, 0, 1) : 0; const to = pull * 0.78; this.hit = Math.max(0, (this.hit || 0) - dt * 2.4); this.ring = Math.max(0, this.ring - dt * 0.5);
    this.v += ((to - this.z) * (pull ? 90 : 60) - this.v * (pull ? 14 : 7)) * dt; this.z = Math.max(-0.16, this.z + this.v * dt); if (this.z <= -0.16) this.v = Math.abs(this.v) * 0.3; const L = this.log; L.position.z = 1.72 + this.z; L.position.y = 1.78 + this.z * this.z * 0.16; L.rotation.x = -this.z * 0.05;
    const M = this.m; M.pull += (pull - (M.pull ||= 0)) * Math.min(1, dt * 9); M.hit = this.hit; const p = this.local(this.B, 0.38, 0.54, 2.02 + this.z * 0.28); if (!this.over) this.stand(p, this.spot.r + this.B.userData.yaw + PI, 'f_bell'); else this.me.group.position.set(...p);
    this.B.position.y = this.y0 ??= this.B.position.y; const [x, y] = this.screen(...this.local(this.B, 0, 1.8, 0.7)); this.dial.style.left = x + 'px'; this.dial.style.top = y + 'px';
  }
  cam() { const p = this.local(this.B, 0.1, 1.9, 1.15), w = this.game.world.camera.aspect, a = this.spot.r + this.B.userData.yaw; this.game.cam.talk({ x: p[0], y: p[1] - (this.done ? 0.1 : 0), z: p[2], yaw: a - PI / 2 + 0.46 + Math.sin(this.vis * 0.2) * 0.04, pitch: 0.06, dist: (w > 1.9 ? 5.8 : 6.3) - this.ring * 0.25, fov: 42 }); }
  report(m) { const c = this.sim.clear; this.nm.sheet(this, 0, 0, c === 12 ? '한 해가 모두 맑습니다!' : c >= 8 ? '온 마을이 맑게 깼습니다' : c >= 4 ? '새해가 밝았습니다' : '새해가 잠결에 왔습니다', c === 12 ? '종지기가 눈물을 훔칩니다.' : `열두 달 가운데 ${c}달이 맑게 울렸습니다.`, [['맑은 달', c + '달']]); void m; }
  close() { super.close(); this.game.music.hush = false; for (const n of this.src || []) try { n.stop(this.game.sfx.ctx.currentTime + 2.5); } catch { /* 이미 끝난 소리 */ } }
}

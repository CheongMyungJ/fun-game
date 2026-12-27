// 송편 빚기: 꾹 눌러 반죽을 굴리고, 소를 알맞게 담고, 가장자리를 손끝으로 따라가며 반달로 오므린다. 다섯 개
import * as THREE from 'three';
import { Songpyeon, SONG } from '@shared/fest/games.js';
import { FEST } from '@shared/festival.js';
import { clamp } from '@shared/noise.js';
import { h } from '../ui/dom.js';
import { buzz } from '../impact.js';
import { makeToon, shade } from '../models/util.js';
import { FestStage, dot } from './stage.js';

const PI = Math.PI, R = 0.185, TX = 0.12, TY = 0.335, TZ = 0.62, SKIN = ['#fff7ec', '#b9da8c', '#f3b6c4', '#fff0c0', '#d2b6e4'], FILL = { 깨: '#5a4a40', 콩: '#6fa04a', 밤: '#f0c050', 팥: '#8a3a44' }, ease = (u) => u * u * (3 - 2 * u);
const G0 = new THREE.SphereGeometry(1, 44, 30), toonMaterial = ({ color }) => makeToon({ vertexColors: false, color, rim: 0.42 }), inkMaterial = (c) => new THREE.MeshBasicMaterial({ color: shade(c, -0.42, 0.5), side: THREE.BackSide });
export class CakeGame extends FestStage {
  constructor(nm, seed) {
    super(nm, 'song', new Songpyeon(seed)); this.G = nm.M.kinds.song.g; this.A = FEST.r + this.G.userData.yaw; const c = this.local(this.G, 0, 0, 0); this.center = [c[0], c[2]]; this.root = new THREE.Group(); this.root.position.set(TX, TY, TZ); this.G.add(this.root); this.made = []; this.k = [1, 0, 0]; this.size = 0.12; this.ph = 0;
    this.mat = toonMaterial({ color: SKIN[0] }); this.dough = this._mesh(); this.stuff = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), toonMaterial({ color: '#5a4a40' })); this.stuff.visible = false; this.root.add(this.dough, this.stuff);
    this.ring = h('div', { class: 'ft-ring' }); this.need = h('i', { class: 'nd' }); this.gauge = h('div', { class: 'ft-gauge' }, h('u', { style: { left: '44.5%', width: '11%' } }), this.need); this.dots = Array.from({ length: SONG.dots }, (_, i) => h('i', { class: 'ft-dotp' }, i ? '' : h('b', null, '꾹'))); this.tray = h('div', { class: 'ft-tray' }, Array.from({ length: SONG.n }, () => h('i'))); this.tip = h('p', { class: 'nb-tip' }); this.el.prepend(this.ring, h('div', { class: 'ft-dots' }, this.dots), this.gauge, this.tip); this.el.append(this.tray);
    this.f = nm.who('song'); if (this.f) this.f.m.setExpr?.('smile'); this.fresh();
    this.intro('fsong', '송편 빚기', [[dot('#4f9a8a', '꾹'), '눌러서 굴리고, 테두리 크기에서 놓기', '오래 누를수록 반죽이 커집니다'], [dot('#ffb84a', '톡'), '소가 알맞게 담겼을 때 톡', '눈금이 가운데일 때입니다'], [dot('#ff7a9a', '슥'), '가장자리 점을 따라 손끝을 슥', '너무 빠르지도 느리지도 않게']], () => { this.begin(); this.say('송편 다섯 개!', 'big gold'); });
  }
  _mesh() { const m = new THREE.Mesh(G0.clone(), this.mat); m.castShadow = true; m.ink = new THREE.Mesh(m.geometry, inkMaterial(SKIN[0])); m.add(m.ink); return m; }
  fresh() { const i = this.sim.i, c = this.sim.cur; this.k = [1, 0, 0]; this.size = 0.1; this.mat = this.dough.material = toonMaterial({ color: SKIN[i % SKIN.length] }); this.dough.ink.material = inkMaterial(SKIN[i % SKIN.length]); this.stuff.material.color.set(FILL[SONG.fills[c.fill]]); this.stuff.visible = false; this.dough.position.set(0, 0, 0); this.dough.rotation.set(0, 0, 0); this.fly = null; this.hint('꾹 눌러 반죽을 굴리세요'); }
  hint(t) { this.tip.textContent = t; this.tip.classList.remove('gone'); }
  // ---- 손
  down(e) { const s = this.sim; if (s.st === 'roll') { if (this.t >= s.from) this.put(0); } else if (s.st === 'fill') this.put(2); else if (s.st === 'seal') this._drag(e); }
  lift() { if (this.sim.st === 'roll') this.put(1); }
  _drag(e) {
    const s = this.sim; if (!this.held || s.st !== 'seal' || this.over || e.clientX === undefined) return; const x = e.clientX, y = e.clientY; const d = this.pts2?.[s.dot]; if (!d) return; const U = Math.max(30, innerHeight * 0.085);
    if (Math.hypot(x - d[0], y - d[1]) < U) { this.put(10 + s.dot); this.off = false; } else if (s.dot > 0) { const near = Math.min(...this.pts2.map((p) => Math.hypot(x - p[0], y - p[1]))); if (near > U * 2.3 && !this.off) { this.off = true; this.put(20); } else if (near < U * 1.4) this.off = false; }
  }
  on(e) {
    const g = this.game, S = g.sfx, p = this.local(this.G, TX, TY + 0.1, TZ), good = (v, a, b, c) => this.say(v >= 1 ? a : v >= 0.7 ? '좋아요' : b, v >= 1 ? 'gold big' : v >= 0.7 ? 'gold' : c || 'dim');
    if (e.e === 'roll') { good(e.s, '딱 맞는 크기!', e.big ? '조금 커요' : '조금 작아요'); S.play(e.s >= 1 ? 'chime' : 'thok'); buzz(e.s >= 1 ? 18 : 6); this.hint(`${SONG.fills[this.sim.cur.fill]} 소를 담아요. 가운데에서 톡!`); this.stuff.visible = true; }
    else if (e.e === 'fill') { good(e.s, '알맞다!', '욕심냈나 봐요'); S.play(e.s >= 1 ? 'chime' : 'thok', { rate: 1.1 }); buzz(e.s >= 1 ? 18 : 6); this.fillAt = this.fv; this.hint('점을 따라 왼쪽에서 오른쪽으로 슥'); }
    else if (e.e === 'dot') { S.play('ui', { rate: 0.9 + e.n * 0.07 }); this.dots[e.n - 1].classList.add('on'); buzz(8); } else if (e.e === 'slip') { this.say('손이 벗어났어요', 'dim'); }
    else if (e.e === 'done') { const v = e.s; this.say(v >= 95 ? '예쁘다!' : v >= 75 ? '곱게 빚었어요' : v >= 45 ? '먹을 만해요' : '만두인가요?', v >= 75 ? 'gold big' : 'big'); S.play(v >= 75 ? 'clear' : 'chime', { gain: 0.7 }); this.tray.children[e.i].className = v >= 90 ? 'a' : v >= 65 ? 'b' : 'c'; this.tray.children[e.i].style.setProperty('--c', SKIN[e.i % SKIN.length]); if (v >= 75) g.fx.glints(...p, { color: '#ffe9a8', n: 10, rad: 0.24, life: 0.8, rise: 0.4 }); if (this.f && Math.random() < 0.5) this.nm.tell(this.f, v >= 90 ? '아이고 예뻐라!' : v >= 60 ? '손이 야무지네.' : '배 속에 들어가면 다 똑같아!', 2.2); this.fly = { t: 0, i: e.i, m: this.dough }; this.tip.classList.add('gone'); }
    else if (e.e === 'time') this.say('해가 저물었습니다', 'big');
  }
  tick() {
    const s = this.sim, t = this.t; if (s.st === 'roll') { this.roll = s.down >= 0 && this.held ? 1 : 0; if (s.down >= 0) this.size = clamp((t - s.down) / SONG.roll, 0.1, 1.15); else if (this.size > 0.1 && !this.fly) this.size = 0.1; } else { this.roll = 0; if (s.cur.r) this.size = s.cur.r; }
    if (s.st === 'fill') { this.fv = t < s.at ? 0 : s.fill(t); this.need.style.left = this.fv * 100 + '%'; } this.gauge.classList.toggle('on', s.st === 'fill' && t >= s.at); this.ring.classList.toggle('on', s.st === 'roll' && !this.fly && t >= s.from - 300); const seal = s.st === 'seal' && t >= s.at - 200; this.dots.forEach((d, i) => { d.classList.toggle('show', seal); d.classList.toggle('next', seal && i === s.dot); if (!seal) d.classList.remove('on'); });
  }
  closing() { this.gauge.classList.remove('on'); this.ring.classList.remove('on'); this.dots.forEach((d) => d.classList.remove('show')); this.wait = 1.8; }
  // 반죽의 모양: 공 → 소를 담을 오목한 접시 → 반달
  _shape(mesh, a, b, c, s, seal) {
    const p = mesh.geometry.attributes.position, q = G0.attributes.position, w = this.vis * 9; for (let i = 0; i < p.count; i++) {
      const x = q.getX(i), y = q.getY(i), z = q.getZ(i), r2 = x * x + z * z, r = Math.sqrt(r2), wob = 1 + this.wob * Math.sin(x * 1.7 + w) * Math.cos(z * 1.4 - w * 0.7) * 0.05, bx = x * wob, by = (y < 0 ? y * 0.9 : y) * wob + 0.9, bz = z * wob;
      const dx = x * 1.34, dz = z * 1.34, dy = y < 0 ? 0.42 + y * 0.42 : 0.42 + 0.3 * Math.pow(r, 6) * (1 - r2 * 0.55) - 0.2 * (1 - r2) + (r > 0.72 ? 0.16 * Math.sin((r - 0.72) / 0.28 * PI) : 0);
      const an = Math.atan2(x, z), arc = z > 0, sc = arc ? 1 + 0.045 * Math.cos(an * 12) * seal : 1, mx = x * 1.42 * (arc ? sc : 1), mz = arc ? z * 0.98 * sc : z * 0.34, th = Math.sqrt(Math.max(0, 1 - r2)) * (arc ? 0.62 - 0.3 * z : 0.62), my = 0.5 + (y < 0 ? -1 : 1) * th * 0.8 * (0.35 + 0.65 * Math.pow(1 - Math.abs(x) * 0.8, 0.6)) + (arc ? 0.1 * z * seal : 0);
      p.setXYZ(i, (bx * a + dx * b + mx * c) * s, (by * a + dy * b + my * c) * s, (bz * a + dz * b + mz * c) * s);
    } p.needsUpdate = true; mesh.geometry.computeVertexNormals();
  }
  body(dt) {
    const s = this.sim, st = this.fly ? 'fly' : s.st, to = st === 'roll' ? [1, 0, 0] : st === 'fill' ? [0, 1, 0] : [0, 0, 1], e = Math.min(1, dt * 11); this.k = this.k.map((v, i) => v + (to[i] - v) * e); this.wob = (this.wob || 0) + ((this.roll ? 1 : 0) - (this.wob || 0)) * e; const seal = st === 'seal' ? s.dot / SONG.dots : st === 'fly' ? 1 : 0, sz = R * this.size; this.sz = sz; if (!this.fly) { const o = 0.0036 / Math.max(0.03, sz * 1.1); this.dough.ink.scale.setScalar(1 + o); this.dough.ink.position.set(0, -sz * 0.5 * o, 0); }
    if (this.roll) { this.dough.position.x = Math.sin(this.vis * 13) * 0.02; this.dough.position.z = Math.cos(this.vis * 13) * 0.016; if (Math.random() < dt * 5) this.game.sfx.play('step', { rate: 1.6, gain: 0.25 }); } else if (!this.fly) this.dough.position.set(0, 0, 0); if (!this.fly || this.fly.t < 0.1) this._shape(this.dough, ...this.k, sz, seal);
    const F = this.stuff; if (F.visible) { const v = st === 'fill' ? this.fv || 0 : this.fillAt || 0.5, shut = 1 - clamp(this.k[2] * 1.3, 0, 1), q = sz * (0.3 + 0.55 * v) * shut; F.visible = st === 'fill' || st === 'seal'; F.scale.set(q, q * 0.78, q); F.position.set(0, sz * 0.42 + q * 0.3, 0); }
    // 점의 자리: 앞쪽 둥근 가장자리를 따라 왼쪽에서 오른쪽으로
    if (st === 'seal') { this.pts2 = this.dots.map((d, i) => { const a = (-1 + (i / (SONG.dots - 1)) * 2) * 1.32, q = this.screen(...this.local(this.G, TX + Math.sin(a) * sz * 1.5, TY + sz * 0.55, TZ + Math.cos(a) * sz * 1.08)); d.style.transform = `translate(${q[0].toFixed(1)}px,${q[1].toFixed(1)}px) translate(-50%,-50%)`; return q; }); }
    if (st === 'roll') { const a = this.screen(...this.local(this.G, TX, TY + R * s.cur.size * 0.9, TZ)), [ax, ay] = a, b = this.screen(...this.local(this.G, TX + R * s.cur.size, TY + R * s.cur.size * 0.9, TZ)), d = Math.hypot(b[0] - ax, b[1] - ay) * 2.04; Object.assign(this.ring.style, { left: ax + 'px', top: ay + 'px', width: d + 'px', height: d + 'px' }); this.ring.classList.toggle('now', Math.abs(this.size - s.cur.size) < 0.05); }
    if (this.fly) { const f = this.fly; f.t += dt; const u = ease(clamp((f.t - 0.42) / 0.45, 0, 1)), n = f.i; f.m.position.set((-1.07 + Math.sin(n * 2.5 + 1.2) * (n ? 0.13 : 0)) * u, (-0.165 + (n ? n * 0.012 : 0.05)) * u + Math.sin(u * PI) * 0.22, (-0.42 + Math.cos(n * 2.5 + 1.2) * (n ? 0.13 : 0)) * u); f.m.rotation.y = u * (0.4 - n * 0.3); f.m.scale.setScalar(1 - u * 0.6); if (u >= 1 && f.t > 0.9) { this.made.push(f.m); this.fly = null; if (!this.over && s.i > n) { this.dough = this._mesh(); this.root.add(this.dough); this.fresh(); this.game.sfx.play('hop', { gain: 0.5 }); } } }
    this.me.group.visible = false; const P = this.local(this.G, 0, 0, 1.9); this.me.group.position.set(...P); if (this.f && !this.f.m.action && Math.random() < dt * 0.1) this.f.m.gesture?.();
  }
  cam() { const w = this.game.world.camera.aspect, d = this.done, p = this.local(this.G, d ? 0.35 : 0.02, TY + (d ? 0.2 : 0.1), TZ - (d ? 0.2 : 0.02)); this.game.cam.talk({ x: p[0], y: p[1], z: p[2], yaw: this.A + PI, pitch: d ? 0.5 : 0.78, dist: (w > 1.9 ? 1.5 : 1.65) + (d ? 0.9 : 0), fov: 36 }); }
  report(m) { const n = this.sim.list.filter((c) => c.s >= 85).length; this.nm.sheet(this, 0, 0, m.pts >= 90 ? '보름달도 시샘할 솜씨!' : m.pts >= 65 ? '반달이 다섯 개 떴습니다' : m.pts >= 40 ? '속이 꽉 찼습니다' : '모양보다 맛이지요', m.pts >= 90 ? '송편 어멈이 제자로 들어오라고 합니다.' : '크기는 테두리에 맞추고, 소는 반만, 가장자리는 한 번에 이어 보세요.', [['곱게 빚은 것', `${n} / ${SONG.n}`]]); }
  close() { super.close(); this.root.removeFromParent(); this.root.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); this.me.group.visible = true; }
}

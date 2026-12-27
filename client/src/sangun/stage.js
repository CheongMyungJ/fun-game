// 산군의 하루, 무대: 범의 몸을 움직이고, 사람과 짐승을 움직이고, 보고 듣고 들키는 셈을 한다.
//   날마다의 이야기(days.js)는 위에서 아래로 읽히는 대본이다. S.until 로 기다리고, S.leg 로 묶은 토막은 들키거나 쓰러지면 그 토막 처음부터 다시 한다
import * as THREE from 'three';
import { insideSolid } from '@shared/collision.js';
import { inBounds } from '@shared/world.js';
import { DAYS } from '@shared/sangun.js';
import { groundAt } from '../engine/terrain.js';
import { resolveCollision, buildingHeightAt, crownsNear } from '../engine/scatter.js';
import { createForm, createTale, createMonster, createDog } from '../models/monster.js';
import { createCharacter } from '../models/character.js';
import { createOx } from '../models/ox.js';
import { buzz } from '../impact.js';
import { prop } from './props.js';

const { sin, cos, hypot, atan2, min, max, abs, PI, random } = Math, TAU = PI * 2;
export const wrap = (a) => atan2(sin(a), cos(a)), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, k) => a + (b - a) * k, rnd = (a, b) => a + random() * (b - a), pick = (l) => l[random() * l.length | 0];
const GONE = { gone: 1 }, AGAIN = { again: 1 }, out = [0, 0], V = new THREE.Vector3(), Q = new THREE.Quaternion();
export const isGone = (e) => e === GONE || e === AGAIN;
// 이 눈길에서 보려는 것이 지붕이나 둔덕에 얼마나 가리는가 (0 = 훤하다)
function veiled(F) {
  const cp = cos(F.pitch), D = F.dist, X = F.x - sin(F.yaw) * cp * D, Z = F.z - cos(F.yaw) * cp * D, Y = F.y + sin(F.pitch) * D; let bad = max(0, groundAt(X, Z) + 0.4 - Y) * 2;
  for (let t = 0; t < 0.8; t += 0.5 / D) { const x = lerp(X, F.x, t), y = lerp(Y, F.y, t), z = lerp(Z, F.z, t), h = buildingHeightAt(x, z); if (h && y < groundAt(x, z) + h || t > 0.1 && groundAt(x, z) > y) bad += 1; }
  return bad;
}
// 눈길을 가리는 나무들
function trees(F, to) { const cp = cos(F.pitch), D = F.dist, X = F.x - sin(F.yaw) * cp * D, Z = F.z - cos(F.yaw) * cp * D, Y = F.y + sin(F.pitch) * D; for (let t = 0; t < 0.6; t += 1 / D) to.push({ x: lerp(X, F.x, t), z: lerp(Z, F.z, t), r: 1.3 }); for (const c of crownsNear(F.x, F.z, D + 3)) for (let t = 0; t < 0.96; t += 0.5 / D) { const y = lerp(Y, F.y, t); if (y > c[3] - 1 && y < c[4] + 1 && hypot(lerp(X, F.x, t) - c[0], lerp(Z, F.z, t) - c[1]) < c[2] + min(2.4, 0.6 + (1 - t) * D * 0.18)) { to.push({ x: c[0], z: c[1], r: 0.4 }); break; } } }
const TURN = [0, 0.22, -0.22, 0.45, -0.45, 0.7, -0.7, 0.95, -0.95, 1.25, -1.25, 1.6, -1.6];
export const PACE = { creep: 2.7, walk: 5.6, run: 12.6 };
const NOISE = { creep: 1.8, walk: 6, run: 13, land: 9 }, EYE = [-0.15, 1.1];
const shy = (x, z) => groundAt(x, z) < -0.55 || !inBounds(x, z);
// 나무와 집, 그리고 이 이야기에만 있는 바위와 외양간에서 밀려난 자리를 out 에 담는다
function bump(S, x, z, rad) { resolveCollision(x, z, rad, out); for (const b of S.blocks) { const dx = out[0] - b[0], dz = out[1] - b[1], d = hypot(dx, dz), m = b[2] + rad; if (d < m && d > 0.001) { out[0] = b[0] + dx / d * m; out[1] = b[1] + dz / d * m; } } }

function make(k, o = {}) {
  if (k === 'you') { const m = createCharacter({ classId: o.classId, look: o.look, seed: o.seed }); m._stow?.(true); return m; }
  if (k.startsWith('ox')) return createOx(k.slice(3) || 'nureong'); if (k.startsWith('form:')) return createForm(k.slice(5)); if (k.startsWith('tale:')) return createTale(k.slice(5)); if (k.startsWith('dog:')) return createDog(k.slice(4)); if (k.startsWith('mon:')) return createMonster(k.slice(4));
  const m = createCharacter({ npcLook: k, seed: o.seed ?? 5 }); m._stow?.(true); return m;
}
// ---------------------------------------------------------------- 사람과 짐승
export class Actor {
  constructor(S, k, x, z, o = {}) {
    Object.assign(this, { S, k, x, z, r: o.r || 0, tr: o.r || 0, y: max(groundAt(x, z), -0.6), sp: 0, v: 0, path: [], loop: false, rad: o.rad ?? 0.45, man: !/:|^ox/.test(k), w: null, held: [], gone: false, hop: 0, ...o });
    const m = this.model = make(k, o); m.inWorld = true; m.setOutline?.(true); if (o.scale) m.group.scale.multiplyScalar(o.scale); this.h = (m.height || 1.6) * (o.scale || 1); this.eyeY = o.eyeY || this.h * 0.86; this.group = m.group; S.scene.add(m.group); this._put(0);
  }
  go(x, z, sp = 2.2) { this.path = [[x, z]]; this.sp = sp; this.loop = false; return this; }
  walk(pts, sp = 2.2, loop = false) { this.path = pts.map((p) => [...p]); this.sp = sp; this.loop = loop; return this; }
  halt() { this.path = []; this.v = 0; return this; }
  face(x, z) { this.tr = atan2(x - this.x, z - this.z); return this; }
  at(x, z, r = this.r) { this.x = x; this.z = z; this.r = this.tr = r; this.y = groundAt(x, z); this.path = []; this._put(0); return this; }
  play(n, d = 1, o) { this.model.play?.(n, d, o); return this; }
  stop() { this.model.stop?.(); return this; }
  dist(b) { return hypot(b.x - this.x, b.z - this.z); }
  // 손에 드는 것
  hold(k, hand = 'R', o = {}) { const p = typeof k === 'string' ? prop(k) : k, b = this.model.getAnchor?.('hand' + hand) || this.model.bones[this.model.rig.index['hand' + hand]]; if (b) { if (o.pos) p.position.set(...o.pos); if (o.rot) p.rotation.set(...o.rot); b.add(p); this.held.push(p); } return p; }
  free() { for (const p of this.held) p.parent?.remove(p); this.held = []; return this; }
  // 등불을 앞으로 들고 걷는다
  lamp(k = 'lantern') { this.hold(k, 'L', { rot: [0.5, 0, 0] }); this.play('f_lamp', 1.2, { loop: true }); return this; }
  step(dt) {
    let want = 0;
    if (this.path.length && !(this.stun > 0)) {
      const [gx, gz] = this.path[0], dx = gx - this.x, dz = gz - this.z, d = hypot(dx, dz);
      if (d < max(0.35, this.sp * dt * 1.2)) { const p = this.path.shift(); if (this.loop) this.path.push(p); if (!this.path.length) this.arrived = true; } else { this.tr = atan2(dx, dz); want = this.sp; this.arrived = false; }
    }
    if (this.stun > 0) this.stun -= dt;
    this.v += (want - this.v) * min(1, dt * (want > this.v ? 7 : 12)); if (this.v < 0.05) this.v = 0;
    const a = wrap(this.tr - this.r); this.r += clamp(a, -dt * (this.spin || 9), dt * (this.spin || 9));
    if (this.v) { const k = this.v * dt, w = this.path.length ? this.tr : this.r, nx = this.x + sin(w) * k, nz = this.z + cos(w) * k; if (this.ghost) { this.x = nx; this.z = nz; } else { bump(this.S, nx, nz, this.rad); this.x = out[0]; this.z = out[1]; } }
    if (this.push) { const p = this.push, k = min(1, dt * 9); bump(this.S, this.x + p[0] * k, this.z + p[1] * k, this.rad); this.x = out[0]; this.z = out[1]; p[0] *= 1 - k; p[1] *= 1 - k; if (abs(p[0]) + abs(p[1]) < 0.02) this.push = null; }
    this.act?.(dt); this._put(dt);
  }
  _put(dt) {
    const m = this.model, g = max(groundAt(this.x, this.z), -0.7) + (this.up || 0); this.y += (g - this.y) * (dt ? min(1, dt * 14) : 1);
    if (this.sit) { this.sit(m.group, this); } else { m.group.position.set(this.x, this.y, this.z); m.group.rotation.set(0, this.r, 0); }
    m.setMove(this.v > 0.12 ? min(1, this.v / (m.refSpeed || 6.5)) : 0); if (dt) { m.update(dt); m.tickFlash?.(dt); }
  }
  dispose() { this.gone = true; this.free(); this.model.dispose?.(); this.group.parent?.remove(this.group); }
}
// ---------------------------------------------------------------- 싸울 상대: 다가와 겨누고 덮친다
export class Foe extends Actor {
  constructor(S, k, x, z, o = {}) { super(S, k, x, z, { hp: 3, pow: 1, run: 6, reach: 2.4, wind: 0.75, rest: 1.5, rad: 0.6, st: 'run', cool: rnd(0.2, 1.2), side: rnd(-1, 1), atk: 0, ...o }); this.mhp = this.hp; this.foe = true; }
  aim() { return this.prey2 && !this.prey2.gone ? this.prey2 : this.S.me; }
  act(dt) {
    const S = this.S, T = this.aim(), d = hypot(T.x - this.x, T.z - this.z); if (this.dead) { if ((this.fade -= dt) < 0) { S.g.fx.smoke(this.x, this.y + 0.6, this.z, { color: this.ink || '#6a5a4a', n: 9, life: 0.7, size: 0.9 }); S.drop(this); } return; }
    if (this.stun > 0 || this.still) return; this.cool -= dt;
    if (this.st === 'wind') { this.halt(); if ((this.wt -= dt) <= 0) { this.st = 'run'; this.cool = this.rest * rnd(0.8, 1.3); this.play('strike', 0.7, { attack: this.atk }); S.boom(this); if (hypot(T.x - this.x, T.z - this.z) < this.reach + 0.7 && abs(wrap(atan2(T.x - this.x, T.z - this.z) - this.r)) < 1.1) { if (T === S.me) S.hurt(this.pow, this.x, this.z); else T.bit?.(this); } } return; }
    if (d < this.reach && this.cool <= 0) { this.st = 'wind'; this.wt = this.wind; this.halt(); this.face(T.x, T.z); this.r = this.tr; this.play('windup', this.wind, { attack: this.atk }); S.g.fx.telegraph({ shape: 'arc', range: this.reach + 0.5, angle: 110 }, this.x, this.z, this.r, this.wind, '#ff4a34', 0.8); if (this.voice) S.sound(this.voice, this, { rate: 1.1 }); return; }
    if (d > this.reach * 0.9) { const a = atan2(this.x - T.x, this.z - T.z) + this.side * (this.cool > 0.4 && d < 8 ? 0.7 : 0.15), k = this.cool > 0.6 && d < 7 ? 4.6 : this.reach * 0.7; this.go(T.x + sin(a) * k, T.z + cos(a) * k, this.run * (d > 12 ? 1.15 : 1)); } else { this.halt(); this.face(T.x, T.z); }
  }
  hit(n, x, z, kick = 1.6) {
    if (this.dead) return; const S = this.S, a = atan2(this.x - x, this.z - z); this.hp -= n; this.push = [sin(a) * kick * (this.heavy ? 0.4 : 1), cos(a) * kick * (this.heavy ? 0.4 : 1)]; this.model.flash?.(0xffffff, 0.8); this.model.impact?.(0.6, 0, -1);
    S.g.fx.hit(this.x, this.y + this.h * 0.5, this.z, { color: this.ink ? '#c8a0ff' : '#ffe2a8', heavy: n > 1, size: 1.2 }); S.g.sfx.hit('claw', { gain: 0.9 }); if (!this.heavy || n > 2) { this.play('hit', 0.4); this.stun = 0.35; if (this.st === 'wind') this.st = 'run'; }
    if (this.hp <= 0) { this.dead = true; this.fade = 1.5; this.halt(); this.model.setDead?.(true); this.onDie?.(this); }
  }
}
// ---------------------------------------------------------------- 산군의 몸
class Tiger {
  constructor(S) { Object.assign(this, { S, x: 0, z: 0, y: 0, r: 0, sp: 0, creep: false, jump: null, busy: 0, hid: false, noise: 0, thud: 0, grit: 5, safe: 0, side: 0, mouth: null, slow: 1, lame: 0 }); this.model = createForm('sangun'); this.model.inWorld = true; this.model.setOutline?.(true); this.group = this.model.group; this.h = this.model.height; S.scene.add(this.group); }
  at(x, z, r = this.r) { Object.assign(this, { x, z, r, y: groundAt(x, z), sp: 0, jump: null, busy: 0, thud: 0 }); this.model.stop(); this._put(0); return this; }
  play(n, d = 1, o) { this.model.play(n, d, o); this.busy = max(this.busy, d * 0.8); return this; }
  face(x, z) { this.r = atan2(x - this.x, z - this.z); return this; }
  dist(b) { return hypot(b.x - this.x, b.z - this.z); }
  // 입에 문다 / 내려놓는다
  take(o, pos = [0, -0.02, 0.24], rot = [0, PI / 2, 0], k = 1) { this.drop(); const b = this.model.bones[this.model.rig.index.head]; this.mouth = o; this.mk = o.scale.x; o.position.set(...pos); o.rotation.set(...rot); o.scale.setScalar(k / this.model.scale); b.add(o); return this; }
  drop() { const o = this.mouth; if (!o) return null; this.mouth = null; o.parent?.remove(o); o.scale.setScalar(this.mk); const x = this.x + sin(this.r) * 1.7, z = this.z + cos(this.r) * 1.7; o.position.set(x, groundAt(x, z) + 0.02, z); o.rotation.set(0, this.r, 0); this.S.scene.add(o); return o; }
  can(x, z, up = 2.3) { const d = hypot(x - this.x, z - this.z), g = groundAt(x, z); return !shy(x, z) && (d < 0.01 || (g - groundAt(this.x, this.z)) / d < up); }
  _slide(dx, dz) { const n = max(1, Math.ceil(hypot(dx, dz) / 0.3)); for (let i = 0; i < n; i++) for (const [a, b] of [[dx / n, dz / n], [dx / n, 0], [0, dz / n]]) { bump(this.S, this.x + a, this.z + b, 0.62); if (this.can(out[0], out[1])) { this.x = out[0]; this.z = out[1]; break; } } }
  // 뛰어들 자리: 덮칠 것이 앞에 있으면 거기로, 아니면 앞으로 훌쩍. 높은 바위에도 오른다
  leap() {
    const S = this.S; if (this.jump || this.busy > 0 || S.held) return false; const p = S.quarry(), y0 = groundAt(this.x, this.z); let best = null;
    if (p) { const d = this.dist(p), T = 0.34 + d * 0.03, x = p.x + sin(p.r) * p.v * T * 0.9, z = p.z + cos(p.r) * p.v * T * 0.9; best = { x, z, d: max(1, hypot(x - this.x, z - this.z)) }; this.face(x, z); }
    else for (const off of [0, 0.2, -0.2, 0.45, -0.45]) { for (let d = this.lame ? 4 : 9; d >= 2.4 && !best; d -= 0.7) { const x = this.x + sin(this.r + off) * d, z = this.z + cos(this.r + off) * d, g = groundAt(x, z); if (!shy(x, z) && g - y0 < 8.4 && !insideSolid(x, z, 0.3)) best = { x, z, d }; } if (best) break; }
    if (!best) return false; this.face(best.x, best.z); this.creep = false; const y1 = groundAt(best.x, best.z), dur = 0.34 + best.d * 0.03;
    this.jump = { t: 0, dur, x0: this.x, z0: this.z, y0: this.y, x1: best.x, z1: best.z, y1, h: 0.7 + best.d * 0.09 + max(0, y1 - y0) * 0.14 }; this.model.play('fmLeap', dur + 0.16);
    const s = sin(this.r), c = cos(this.r); S.g.fx.dust(this.x, this.y, this.z, { n: 8, size: 0.6, speed: 3, dir: [-s * 1.4, -c * 1.4] }); S.g.fx.speedLines(this.x + s, this.y, this.z + c, s, c, { n: 9, color: '#ffe6c4', speed: 15, rad: 1, life: 0.26 }); S.g.sfx.play('dash', { rate: 0.8 }); buzz(14); return true;
  }
  _fly(dt) {
    const J = this.jump, u = min(1, (J.t += dt) / J.dur); this.x = lerp(J.x0, J.x1, u); this.z = lerp(J.z0, J.z1, u); this.y = max(lerp(J.y0, J.y1, J.y1 > J.y0 ? 1 - (1 - u) ** 1.7 : u * u) + J.h * 4 * u * (1 - u), u > 0.7 ? groundAt(this.x, this.z) : -99);
    if (u < 1) return; this.jump = null; this.y = J.y1; this.thud = 0.4; bump(this.S, this.x, this.z, 0.62); this.x = out[0]; this.z = out[1];
    const { fx, sfx, cam } = this.S.g; fx.dust(this.x, this.y, this.z, { n: 10, size: 0.65, speed: 3.6, ring: 0.7 }); sfx.hit('bodyfall', { gain: 0.5, rate: 0.85 }); cam.addShake(0.1); buzz(20); this.S.landed(this);
  }
  claw() {
    const S = this.S; if (this.busy > 0 || this.jump) return; this.side = (this.side + 1) % 3; const n = ['fmClawR', 'fmClawL', 'fmBite'][this.side], big = this.side === 2, foe = S.near((a) => a.foe && !a.dead, 6); if (foe) this.face(foe.x, foe.z);
    this.model.play(n, big ? 0.52 : 0.42); this.busy = big ? 0.44 : 0.3; this.creep = false; S.g.sfx.play('swing', { rate: 0.8 }); const s = sin(this.r), c = cos(this.r); this._slide(s * 0.7, c * 0.7);
    S.later(0.15, () => { S.g.fx.slash(this.x, this.y + 0.9, this.z, this.r, { range: 3.2, angle: 130, color: '#ffd9a0', core: '#ffffff', flip: this.side === 1, life: 0.2, height: 0.5 }); let k = 0; for (const a of S.list) { if (a.dead || !(a.foe || a.onClaw)) continue; const d = this.dist(a); if (d < 3.5 + (a.rad || 0) && abs(wrap(atan2(a.x - this.x, a.z - this.z) - this.r)) < 1.25) { k++; if (a.foe) a.hit(big ? 2 : 1, this.x, this.z, big ? 2.6 : 1.4); else a.onClaw(a); } } if (k) { S.g.cam.addShake(0.07); buzz(16); } S.clawed?.(); });
  }
  step(dt, mx, my) {
    const S = this.S, cam = S.g.cam; this.busy = max(0, this.busy - dt); this.safe = max(0, this.safe - dt); this.thud = max(0, this.thud - dt); if (this.push) { const p = this.push, k = min(1, dt * 8); this._slide(p[0] * k, p[1] * k); p[0] *= 1 - k; p[1] *= 1 - k; if (abs(p[0]) + abs(p[1]) < 0.03) this.push = null; }
    let mag = min(1, hypot(mx, my)), want = 0; if (this.stun > 0) { this.stun -= dt; mag = 0; }
    if (this.jump) this._fly(dt);
    else {
      let to = this.r;
      if (S.ride) { const f = S.ride; mag = max(mag, 0.8); to = mag && (mx || my) ? cam.yaw + atan2(-mx, my) : this.r; want = PACE.run * (f.k || 0.9); }
      else if (mag > 0.08 && this.busy <= 0) { to = cam.yaw + atan2(-mx, my); want = this.creep ? PACE.creep * (0.4 + 0.6 * mag) : mag < 0.5 ? PACE.creep : lerp(PACE.walk, PACE.run, clamp((mag - 0.62) / 0.34, 0, 1)); }
      want *= this.slow * (this.mouth ? 0.8 : 1) * (this.lame ? 0.45 : 1); if (want) this.r += clamp(wrap(to - this.r), -dt * (S.ride ? 3.4 : 11), dt * (S.ride ? 3.4 : 11));
      this.sp += (want - this.sp) * min(1, dt * (want > this.sp ? 5 : 10)); if (this.sp < 0.05) this.sp = 0;
      if (this.sp) this._slide(sin(this.r) * this.sp * dt, cos(this.r) * this.sp * dt);
      const g = groundAt(this.x, this.z); this.y += (max(g, -0.6) - this.y) * min(1, dt * 16);
      if (g < -0.12 && this.sp > 2 && (this.wet = (this.wet || 0) - dt) < 0) { this.wet = 0.22; S.g.fx.plash(this.x, this.z, { size: 0.8 }); } if (this.sp > 9 && (this.dusty = (this.dusty || 0) - dt) < 0 && g > 0) { this.dusty = 0.16; S.g.fx.dust(this.x - sin(this.r), this.y, this.z - cos(this.r), { n: 2, size: 0.45, speed: 1.6 }); }
    }
    const v = this.sp; this.noise = this.thud > 0 ? NOISE.land : this.jump ? 3 : v > 8 ? NOISE.run : v > 3.2 ? NOISE.walk : v > 0.4 ? NOISE.creep : 0; if (S.sky.k === 'rain') this.noise *= 0.7;
    this.tall = S.cover(this.x, this.z); this.hid = !this.jump && this.tall && v < 3.3; this._put(dt);
    const e = this.creep || this.hid ? 1 : 0, k = 1 - Math.exp(-dt * 3); cam.bl += (EYE[0] - e * 0.35 - cam.bl) * k; cam.bf += (EYE[1] - e * 1.1 - cam.bf) * k; cam.bw += ((this.jump || v > 9 ? 5 : 0) - cam.bw) * k;
    // 달릴 때는 화면이 천천히 등 뒤로 돈다
    if (v > 4 && performance.now() - (cam.turnedAt || 0) > 1100) cam.yaw += wrap(this.r - cam.yaw) * min(1, dt * (S.ride ? 2.2 : 0.75)) * (abs(wrap(this.r - cam.yaw)) < 2.3 ? 1 : 0);
  }
  _put(dt) { const m = this.model; this.group.position.set(this.x, this.y - (this.creep || this.hid ? 0.1 : 0), this.z); this.group.rotation.set(0, this.r, 0); m.setMove(this.sp > 0.15 ? min(1, this.sp / (m.refSpeed || 7)) : 0); m.vy = this.jump ? (this.jump.t / this.jump.dur < 0.5 ? 5 : -5) : 0; if (dt) { m.update(dt); m.tickFlash?.(dt); } }
}
// ---------------------------------------------------------------- 보는 눈의 부채꼴(땅에 비친다)
const CA = 14, CR = 7;
class Cone {
  constructor(scene) {
    const n = (CA + 1) * (CR + 1), I = []; this.pos = new Float32Array(n * 3); this.v = new Float32Array(n * 2); for (let r = 0; r <= CR; r++) for (let a = 0; a <= CA; a++) { const i = r * (CA + 1) + a; this.v[i * 2] = r / CR; this.v[i * 2 + 1] = abs(a / CA * 2 - 1); if (r < CR && a < CA) I.push(i, i + CA + 1, i + 1, i + 1, i + CA + 1, i + CA + 2); }
    const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('aV', new THREE.BufferAttribute(this.v, 2)); g.setIndex(I);
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uK: { value: 0 }, uA: { value: 0 } }, vertexShader: 'attribute vec2 aV; varying vec2 v; void main(){ v = aV; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float uK, uA; varying vec2 v; void main(){ vec3 a = vec3(1.0, 0.86, 0.45), b = vec3(1.0, 0.24, 0.16); float in_ = step(v.x, uK); vec3 c = mix(a, b, max(in_, smoothstep(0.6, 1.0, uK))); float e = smoothstep(0.93, 0.985, v.x) * 0.5 + smoothstep(0.9, 1.0, v.y) * 0.35; float s = (0.3 * (1.0 - v.x * 0.55) + in_ * 0.22 + e) * uA; gl_FragColor = vec4(c, s); }' });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; this.scene = scene; scene.add(this.mesh);
  }
  set(a, w, me) {
    const d = hypot(me.x - a.x, me.z - a.z); this.mat.uniforms.uA.value = clamp((w.see + 26 - d) / 12, 0, 1); this.mesh.visible = this.mat.uniforms.uA.value > 0; if (!this.mesh.visible) return; this.mat.uniforms.uK.value = w.k; const P = this.pos;
    for (let r = 0; r <= CR; r++) for (let q = 0; q <= CA; q++) { const i = (r * (CA + 1) + q) * 3, t = a.r + (q / CA * 2 - 1) * w.half, R = 0.5 + (w.see - 0.5) * r / CR, x = a.x + sin(t) * R, z = a.z + cos(t) * R; P[i] = x; P[i + 1] = max(groundAt(x, z), 0) + 0.13; P[i + 2] = z; }
    this.geo.attributes.position.needsUpdate = true;
  }
  dispose() { this.scene.remove(this.mesh); this.geo.dispose(); this.mat.dispose(); }
}
// ---------------------------------------------------------------- 무대
export class Stage {
  constructor(game, hud, n, marks = []) {
    Object.assign(this, { g: game, hud, n, marks, scene: game.world.scene, t: 0, waits: [], timers: [], list: [], props: [], reeds: [], blocks: [], spots: [], scents: [], pins: [], keep: new Map(), cones: new Map(), lock: 0, nose: 0, noseCd: 0, roarCd: 0, retry: false, failing: false, dead: false, sky: { k: 'clear', v: 0 }, time: DAYS[n].time, mood: 'tale', heat: 0, ride: null, held: null, bound: null, grit: false });
    this.me = new Tiger(this);
  }
  // ---- 기다리기
  until(fn) { return new Promise((ok, no) => (this.dead ? no(GONE) : this.waits.push({ fn, ok, no }))); }
  sec(s) { const at = this.t + s; return this.until(() => this.t >= at); }
  later(s, fn) { const e = { at: this.t + s, fn }; this.timers.push(e); return e; }
  side(fn) { fn().catch((e) => { if (!isGone(e)) console.error(e); }); }
  _flush(why) { const w = this.waits; this.waits = []; for (const x of w) x.no(why); }
  // ---- 토막. 들키면 다 걷고 처음부터
  async leg(fn) { this.retry = false; for (;;) try { return await fn(); } catch (e) { if (e !== AGAIN) throw e; this.retry = true; } }
  fail(text) {
    if (this.failing || this.dead) return; this.failing = true; this.lock++; this.hud.cover(text); this.g.sfx.play('fail'); buzz(60, true);
    setTimeout(() => { if (this.dead) return; this.wipe(); this.g.cam.free = null; this.hud.bars(false); this.lock = 0; this.failing = false; this.me.grit = 5; this.me.creep = false; this.me.lame = 0; this.me.slow = 1; this._flush(AGAIN); setTimeout(() => !this.dead && this.hud.cover(''), 260); }, 1700);
  }
  wipe() {
    for (const a of this.list) a.dispose(); for (const p of this.props) { this.scene.remove(p); p.dispose?.(); } for (const c of this.cones.values()) c.dispose(); if (this.me.mouth) this.me.drop().parent?.remove(this.me.mouth);
    Object.assign(this, { list: [], props: [], reeds: [], blocks: [], spots: [], scents: [], pins: [], timers: [], want: '', heldLabel: '', bound: null, ride: null, held: null, grit: false, clawed: null, onRoar: null, tick: null }); this.keep.clear(); this.cones.clear(); this.hud.wipe();
  }
  // ---- 놓기
  one(key, fn) { let a = this.keep.get(key); if (!a || a.gone) this.keep.set(key, (a = fn())); return a; }
  man(k, x, z, o) { const a = new Actor(this, k, x, z, o); this.list.push(a); return a; }
  foe(k, x, z, o) { const a = new Foe(this, k, x, z, o); this.list.push(a); return a; }
  drop(a) { if (!a || a.gone) return; a.dispose(); this.list = this.list.filter((o) => o !== a); this.cones.get(a)?.dispose(); this.cones.delete(a); this.hud.forget(a); }
  prop(k, x, z, r = 0, o = {}) { const p = prop(k); p.position.set(x, groundAt(x, z) + (o.y || 0), z); p.rotation.y = r; if (o.s) p.scale.setScalar(o.s); this.scene.add(p); this.props.push(p); return p; }
  // 화면에 보이지 않는, 목소리만 나는 자리
  point(x, z, h = 2) { return { x, z, y: groundAt(x, z), h, r: 0, gone: false }; }
  rid(p) { p?.parent?.remove(p); this.props = this.props.filter((o) => o !== p); }
  reed(...pts) { for (const [x, z, s = 1] of pts) { this.prop('reeds', x, z, x * 1.7 + z, { s }); this.reeds.push([x, z, 2.5 * s]); } }
  cover(x, z) { return this.reeds.some((r) => hypot(x - r[0], z - r[1]) < r[2]); }
  from(x, z, r) { if (this.retry || this.me.dist({ x, z }) > 45) { this.me.at(x, z, r); this.view(r); } }
  view(yaw = this.me.r, pitch = 0.27) { const c = this.g.cam; c.free = null; c.initialized = false; c.yaw = yaw; c.pitch = pitch; c.dist = 6.4; c.targetDist = 7.6; }
  watch(a, o) { a.w = { see: 14, half: 0.62, k: 0, ...o }; return a; }
  near(ok, r, x = this.me.x, z = this.me.z) { let b = null, bd = r; for (const a of this.list) { if (!ok(a)) continue; const d = hypot(a.x - x, a.z - z); if (d < bd) { bd = d; b = a; } } return b; }
  // 덮칠 것: 앞쪽 열한 걸음 안
  quarry() { const me = this.me; let b = null, bs = 9e9; for (const a of this.list) { if (!(a.prey || a.foe) || a.dead || a.caught) continue; const d = me.dist(a), q = abs(wrap(atan2(a.x - me.x, a.z - me.z) - me.r)); if (d > 11.5 || d < 1.4 || q > 0.75) continue; const s = d + q * 6; if (s < bs) { bs = s; b = a; } } return b; }
  landed(me) { let k = 0; for (const a of [...this.list]) { if (a.dead || a.caught || me.dist(a) > 2.3 + a.rad) continue; if (a.prey) { a.caught = true; a.halt(); me.play('fmBite', 0.5); this.g.sfx.hit('bite', { gain: 1 }); a.onCatch?.(a); return; } if (a.foe) { a.hit(3, me.x, me.z, 3); k++; } } if (k) { this.g.cam.addShake(0.16); this.g.fx.ring(me.x, me.z, { rad: 2.6, color: '#fff0d8', life: 0.3, teeth: 12 }); } this.onLand?.(me); }
  // ---- 손 닿는 일. 단추를 누르면 풀린다
  spot(o) { const s = { r: 2.6, icon: 'paw', ...o }; this.spots.push(s); return s; }
  act(o) { return new Promise((ok, no) => { const s = this.spot({ ...o, do: () => { this.off(s); ok(s); } }); this.waits.push({ fn: () => false, ok: () => 0, no }); }); }
  off(s) { this.spots = this.spots.filter((x) => x !== s); }
  _spot() { const me = this.me; let b = null, bd = 9e9; for (const s of this.spots) { if (s.when && !s.when()) continue; const x = s.on ? s.on.x : s.x, z = s.on ? s.on.z : s.z, d = x === undefined ? 0 : hypot(x - me.x, z - me.z); if (d < s.r && d < bd) { bd = d; b = s; } } return b; }
  // ---- 이끄는 말과 길
  task(t) { this.hud.task(t); }
  goal(x, z, name = '', color = '#ffd27a') { this.pins = x === null || x === undefined ? [] : [typeof x === 'object' ? { on: x, name: z || '', color } : { x, z, name, color }]; }
  say(t, who = '', sec = 0) { this.hud.say(t, who); clearTimeout(this._sayT); if (sec) { const at = t; this.later(sec, () => this.hud.said === at && this.hud.say('')); } }
  bub(a, t, sec = 2.6) { this.hud.bub(a, t, sec); }
  note(t) { this.hud.note(t); }
  mark(n) { this.hud.mark(n); }
  end(c) { this.over = true; this.lock++; this.hud.finish(c); }
  sound(k, a, o = {}) { const d = this.me.dist(a), v = clamp(1.15 - d / 46, 0, 1) * (o.gain ?? 1); if (v > 0.03) this.g.sfx.play(k, { ...o, gain: v }); }
  boom(a) { if (this.me.dist(a) < 26) { this.g.fx.dust(a.x + sin(a.r) * 1.4, a.y, a.z + cos(a.r) * 1.4, { n: 4, size: 0.5, speed: 2.4 }); this.sound('swing', a, { rate: 0.9 }); } }
  // 한 장면의 눈길을 튼다: 가리는 나무는 치우고, 지붕이나 둔덕에 가리면 조금 돌려 본다
  open(s) {
    const A = s.cam(0), B = s.cam(1); let best = 0, low = 1e9; if (!s.fix) for (const d of TURN) { const v = veiled({ ...A, yaw: A.yaw + d }) + veiled({ ...B, yaw: B.yaw + d }) + abs(d) * 1.4; if (v < low) { low = v; best = d; } if (v < 0.5) break; }
    const off = []; for (const F of [A, B]) trees({ ...F, yaw: F.yaw + best }, off); this.g.scatter.setClear(off); return best;
  }
  // ---- 장면. shots: [{ sec, cut, on, cam(k) }]
  async cine(shots, o = {}) {
    this.lock++; this.hud.bars(true); this.g.input.reset(); this.me.sp = 0; this.me.creep = false; let turn = 0;
    for (const s of shots) { const t0 = this.t, c = this.g.cam; this.skip = false; if (s.cut) this.hud.hush(); s.on?.(); if (s.cam) { if (s.cut || !this.shot) { turn = this.open(s); this.shot = 1; } const F = c.free = { fov: 44, ...s.cam(0) }; F.yaw += turn; if (s.cut) Object.assign(c, { tx: F.x, ty: F.y, tz: F.z, yaw: F.yaw, pitch: F.pitch, dist: F.dist }); } await this.until(() => { const k = min(1, (this.t - t0) / (s.sec || 6)); if (s.cam) { const F = c.free = { fov: 44, ...s.cam(k) }; F.yaw += turn; } return s.till ? s.till() : k >= 1 || (this.skip && this.t - t0 > 0.45); }); }
    this.shot = 0; this.g.scatter.setClear(null); this.skip = false; this.lock = max(0, this.lock - 1); this.say(''); this.hud.bars(false); if (!o.hold) this.view(o.yaw ?? this.me.r);
  }
  // 겨누는 자리를 a 앞에 두는 카메라
  on(a, yaw, dist = 4, o = {}) { const h = o.h ?? (a.h || 1.4) * 0.62; return { x: a.x, y: a.y + h, z: a.z, yaw: (o.abs ? 0 : a.r) + PI + yaw, pitch: o.p ?? 0.08, dist, fov: o.fov ?? 40 }; }
  choose(list) { this.lock++; this.g.input.reset(); return new Promise((ok, no) => { const w = { fn: () => false, no: (e) => { this.hud.choice(null); no(e); } }; this.waits.push(w); this.hud.choice(list, (i) => { this.waits = this.waits.filter((x) => x !== w); this.lock = max(0, this.lock - 1); ok(i); }); }); }
  // ---- 다치기
  hurt(n, x, z) {
    const me = this.me; if (me.safe > 0 || me.jump || this.lock || this.failing) return false; me.safe = 0.9; me.grit -= n; const a = atan2(me.x - x, me.z - z); me.push = [sin(a) * 2, cos(a) * 2]; me.model.flash(0xff5a4a, 0.8); me.model.play('hit', 0.35); this.g.cam.addShake(0.22); this.g.cam.kick(sin(a), cos(a), 0.2); buzz(45, true); this.g.sfx.hit('bodyfall', { gain: 0.9 }); this.hud.hurt();
    if (me.grit <= 0) { me.model.play('fmLook', 1.5); this.fail('힘이 다했다…'); } return true;
  }
  // 화살: 날아올 길을 먼저 그어 보이고 쏜다
  shoot(a, tx, tz, { wind = 0.85, sp = 34, pow = 1, len = 0 } = {}) {
    const L = len || hypot(tx - a.x, tz - a.z) + 7, r = atan2(tx - a.x, tz - a.z), s = sin(r), c = cos(r); a.halt(); a.tr = r; a.play('shoot', wind / 0.46); this.g.fx.telegraph({ shape: 'rect', len: L, wid: 1.1 }, a.x, a.z, r, wind, '#ff4a34', 0.9);
    this.later(wind, () => { if (a.gone || a.stun > 0) return; this.sound('bow', a); const m = new THREE.Mesh(ARROW ||= new THREE.CylinderGeometry(0.03, 0.03, 1.3, 5).rotateX(PI / 2), ARMAT ||= new THREE.MeshBasicMaterial({ color: '#f6ead0' })); let d = 0.8; m.rotation.y = r; this.scene.add(m); this.props.push(m); const y0 = a.y + 1.35;
      const e = { at: 9e9, step: (dt) => { d += sp * dt; const x = a.x + s * d, z = a.z + c * d; m.position.set(x, max(lerp(y0, groundAt(x, z) + 0.5, d / L), groundAt(x, z) + 0.2), z); if (hypot(x - this.me.x, z - this.me.z) < 1.15 && this.hurt(pow, a.x, a.z) || d > L) { this.rid(m); this.timers = this.timers.filter((q) => q !== e); if (d > L) this.g.fx.dust(x, groundAt(x, z), z, { n: 3, size: 0.4 }); } } }; this.timers.push(e); });
  }
  // ---- 단추
  press(k, down = true) {
    if (!down || this.lock || this.failing || this.over) return; const me = this.me;
    if (this.held) { this.held(k); return; }
    if (k === 'act') { const s = this._spot(); if (s && !me.jump) { me.creep = me.creep && !!s.quiet; if (s.face !== false && (s.on || s.x !== undefined)) me.face(s.on ? s.on.x : s.x, s.on ? s.on.z : s.z); s.do(s); } else if (!me.mouth) me.claw(); }
    else if (k === 'leap') { if (this.ride) { me.leap(); this.ride.on?.(); } else me.leap(); }
    else if (k === 'creep') { me.creep = !me.creep; this.g.sfx.play('ui'); }
    else if (k === 'nose') this.sniff();
    else if (k === 'roar') this.roar();
  }
  sniff() { if (this.noseCd > 0) return; this.nose = 6; this.noseCd = 4; if (this.me.sp < 1 && !this.me.jump) this.me.play('fmSniff', 0.9); this.g.sfx.play('gust', { rate: 1.4, gain: 0.5 }); this.g.fx.ring(this.me.x, this.me.z, { rad: 9, color: '#ffe2a0', life: 0.7, width: 0.5 }); this.onSniff?.(); }
  roar(quiet) {
    if (this.roarCd > 0 && !quiet) return; const me = this.me, { fx, sfx, cam } = this.g; this.roarCd = 5; me.play('fmRoar', 1.5); me.creep = false; sfx.play('tigerRoar'); buzz(70, true);
    this.later(0.3, () => { cam.addShake(0.32); cam.punch(4); const s = sin(me.r), c = cos(me.r); for (let i = 0; i < 3; i++) this.later(i * 0.12, () => { fx.ringBB(me.x + s * 1.6, me.y + 1.5, me.z + c * 1.6, { color: '#ffe9c4', size: 3 + i * 2, life: 0.4 }); fx.ring(me.x, me.z, { rad: 6 + i * 4, color: '#ffdca0', life: 0.6 }); }); for (const a of this.list) { const d = me.dist(a); if (a.foe && !a.dead && d < 10) { a.stun = a.heavy ? 0.6 : 1.5; if (a.st === 'wind' && !a.heavy) a.st = 'run'; a.play('hit', 0.5); } a.onRoar?.(a, d); } this.onRoar?.(); });
  }
  // ---- 보고 듣기
  clear(a, b) { const d = hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / 1.4), y0 = a.y + a.eyeY, y1 = b.y + 1.1; for (let i = 1; i < n; i++) { const k = i / n, x = lerp(a.x, b.x, k), z = lerp(a.z, b.z, k), y = lerp(y0, y1, k), g = groundAt(x, z); if (g > y + 0.2) return false; const h = buildingHeightAt(x, z); if (h && g + h > y) return false; } return true; }
  _see(a, dt) {
    const w = a.w, me = this.me; if (w.off || a.stun > 0) { w.k = max(0, w.k - dt); return; } const dx = me.x - a.x, dz = me.z - a.z, d = hypot(dx, dz), q = abs(wrap(atan2(dx, dz) - a.r)), see = me.hid ? 2.4 : w.see * (me.creep ? 0.74 : me.sp > 8 ? 1.12 : 1); let up = 0;
    if (d < see && (q < w.half || d < 2.2) && this.clear(a, me)) up = 0.55 + 2.4 * (1 - d / see);
    const ear = me.noise * (w.ear ?? 1); if (d < ear) { up = max(up, 0.45 + 0.9 * (1 - d / ear)); }
    if (this.lock || this.failing) up = 0; w.up = up; w.k = clamp(w.k + (up ? up * dt * (w.fast || 1) : -dt * 0.32), 0, 1); if (up && w.k > 0.4 && w.turn !== false && !a.path.length) a.tr = atan2(dx, dz); if (up && w.k > 0.3 && !w.warn) { w.warn = true; this.g.sfx.play('scared', { gain: 0.45, rate: 1.2 }); w.what?.(a); } if (w.k < 0.1) w.warn = false;
    if (w.k >= 1 && !w.hot) { w.hot = true; w.on?.(a); }
  }
  // ---- 한 프레임
  step(dt, mx, my) {
    this.t += dt; const me = this.me, fr = this.lock || this.failing || this.over; this.nose = max(0, this.nose - dt); this.noseCd = max(0, this.noseCd - dt); this.roarCd = max(0, this.roarCd - dt);
    if (this.bound && !fr) { const b = this.bound, d = hypot(me.x - b.x, me.z - b.z); if (d > b.r) { const k = (d - b.r) / d; me.x -= (me.x - b.x) * k; me.z -= (me.z - b.z) * k; if (!((b.t = (b.t || 0) - dt) > 0)) { b.t = 6; this.note(b.say || '오늘 갈 곳은 그쪽이 아니다'); } } }
    me.step(dt, fr || this.held ? 0 : mx, fr || this.held ? 0 : my);
    for (const a of [...this.list]) if (!a.gone) a.step(dt);
    for (let i = 0; i < this.list.length; i++) for (let j = i + 1; j < this.list.length; j++) { const a = this.list[i], b = this.list[j]; if (!a.foe || !b.foe) continue; const dx = b.x - a.x, dz = b.z - a.z, d = hypot(dx, dz), m = a.rad + b.rad; if (d < m && d > 0.01) { const k = (m - d) / d / 2; a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k; } }
    let sus = 0; for (const a of this.list) if (a.w && !a.gone) { this._see(a, dt); sus = max(sus, a.w.k); if (a.w.off) { this.cones.get(a)?.dispose(); this.cones.delete(a); } else { let c = this.cones.get(a); if (!c) this.cones.set(a, (c = new Cone(this.scene))); c.set(a, a.w, me); } } this.sus = sus;
    this.tick?.(dt); for (const e of [...this.timers]) { if (e.step) e.step(dt); else if (this.t >= e.at) { this.timers = this.timers.filter((q) => q !== e); e.fn(); } }
    if (this.nose > 0) this._trail(dt);
    for (const w of [...this.waits]) if (this.waits.includes(w)) { const v = w.fn(); if (v) { this.waits = this.waits.filter((x) => x !== w); w.ok(v); } }
  }
  // 냄새의 자취: 걸어간 길을 따라 숨결이 흐른다
  _trail(dt) {
    if ((this.tr = (this.tr || 0) - dt) > 0) return; this.tr = 0.05; const me = this.me, { fx } = this.g; this.tk = ((this.tk || 0) + 0.031) % 1;
    for (const s of this.scents) { if (s.off) continue; const L = s.pts, n = L.length - 1; for (const o of [0, 0.5]) { const q = ((this.tk + o) % 1) * n, i = min(n - 1, q | 0), f = q - i, x = lerp(L[i][0], L[i + 1][0], f), z = lerp(L[i][1], L[i + 1][1], f); if (hypot(x - me.x, z - me.z) > 70) continue; const w = sin(q * 5 + this.t * 2) * 0.4; fx.puffs(x + w, max(groundAt(x, z), 0) + 0.55 + sin(q * 7) * 0.2, z - w, { color: s.color, color2: '#fff6e0', n: 1, speed: 0.3, size: 0.42, life: 1.7, rad: 0.12, up: 0.35, alpha: 0.85, grow: 1.7 }); } }
  }
  // 머리나 물건의 화면 자리
  toScreen(x, y, z) { return V.set(x, y, z).project(this.g.world.camera); }
  mouthAt(o = new THREE.Vector3()) { this.me.model.bones[this.me.model.rig.index.head].getWorldPosition(o); return o; }
  dispose() { this.dead = true; this._flush(GONE); this.wipe(); this.me.model.dispose(); this.scene.remove(this.me.group); }
}
let ARROW = null, ARMAT = null; void Q; void TAU;

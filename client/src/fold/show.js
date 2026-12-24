// 병풍 한 폭을 돌리는 틀: 셈(shared/fold) → 무대 그림(garden·ink·gold) → 카메라 → 화면 손질(paint). 게임과 떨어져 있어 개발용 화면에서도 그대로 돌린다
import * as THREE from 'three';
import { Garden } from '@shared/fold/garden.js';
import { InkWar } from '@shared/fold/inkwar.js';
import { GoldNight } from '@shared/fold/goldnight.js';
import { over } from '@shared/fold/body.js';
import { Paint } from './paint.js';
import { Hero, TALL } from './hero.js';
import { FoldFx } from './fx.js';
import { setStyle, skin, freeMats, freeTree } from './kit.js';

export const STAGES = [Garden, InkWar, GoldNight];
const FORMS = { garden: 1, ink: 1, gold: 1 }, cl = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)); void FORMS;

const STILL = { mx: 0, my: 0, ix: 0, iz: 0, jump: false, hold: false, act: false, tal: '' };
// 카메라: 가려는 쪽을 천천히 따라 돌고, 벽이 가리면 다가선다
class Rig {
  constructor() { this.cam = new THREE.PerspectiveCamera(52, 2, 0.15, 420); this.yaw = Math.PI; this.pitch = 0.14; this.dist = this.d = 6.6; this.free = 9; this.at = new THREE.Vector3(); this.k = 0; this.room = null; this.peek = null; this.zoom = 1; this.follow = 1; this.on = false; }
  shake(k) { this.k = Math.min(1, Math.max(this.k, k)); }
  turn(dx, dy) { this.yaw = wrap(this.yaw - dx * 0.0052); this.pitch = cl(this.pitch + dy * 0.0042, -0.28, 1.15); this.free = 0; }
  look(yaw, dur, pitch = 0.12, dist = 5, hold = 0) { this.peek = { yaw, pitch, dist, t: 0, dur, hold }; }      // hold: 그동안 몸이 멈춘다
  update(dt, st, inp) {
    const me = st.me, c = this.cam; this.free += dt;
    const want = this.pitch0 ?? 0.2;
    if (this.free > 0.9 && me.sp > 1 && !st.ride && this.follow) { const to = Math.atan2(me.vx, me.vz), d = wrap(to - this.yaw); this.yaw = wrap(this.yaw + Math.sin(d) * (Math.abs(d) > 2.3 ? 0.25 : 1) * Math.min(1, me.sp / 5) * dt * 1.5 * this.follow); this.pitch += (want - this.pitch) * Math.min(1, dt * 1.2); }
    let yaw = this.yaw, pitch = this.pitch, dist = this.dist * this.zoom; const P = this.peek; if (P) { P.t += dt; const k = cl(Math.min(P.t / 0.35, (P.dur - P.t) / 0.45), 0, 1), s = k * k * (3 - 2 * k); yaw += wrap(P.yaw - yaw) * s; pitch += (P.pitch - pitch) * s; dist += (P.dist - dist) * s; if (P.t >= P.dur) this.peek = null; }
    const h = (me.form ? TALL[me.form] : 1.45) * 0.92, tx = me.x, ty = me.y + h, tz = me.z; if (!this.on) { this.at.set(tx, ty, tz); this.on = true; } const f = Math.min(1, dt * 16); this.at.x += (tx - this.at.x) * f; this.at.z += (tz - this.at.z) * f; this.at.y += (ty - this.at.y) * Math.min(1, dt * (me.air && me.vy > 0 ? 6 : 10));
    if (Math.hypot(tx - this.at.x, tz - this.at.z) > 5) this.at.set(tx, ty, tz);
    const cp = Math.cos(pitch), dx = -Math.sin(yaw) * cp, dy = Math.sin(pitch), dz = -Math.cos(yaw) * cp, A = this.at; let L = dist;
    if (this.room) { const R = this.room, ox = A.x - R.x, oz = A.z - R.z, b = ox * dx + oz * dz, q = dx * dx + dz * dz, k = (-b + Math.sqrt(Math.max(0, b * b - q * (ox * ox + oz * oz - R.r * R.r)))) / Math.max(1e-4, q); L = Math.min(L, Math.max(1.6, k)); }
    for (let s = 0.7; s < L; s += 0.35) { const x = A.x + dx * s, y = A.y + dy * s, z = A.z + dz * s; if (st.solids.some((o) => o.on !== false && !o.plat && y < o.y1 + 0.15 && y > o.y0 && over(o, x, z, 0.25)) || y < st.ground(x, z) + 0.25 && st.ground(x, z) > -5) { L = Math.max(1.3, s - 0.3); break; } }
    this.d += (L - this.d) * Math.min(1, dt * (L < this.d ? 18 : 3)); this.k = Math.max(0, this.k - dt * 1.9); const q = this.k * this.k, r = () => (Math.random() - 0.5) * q;
    c.position.set(A.x + dx * this.d + r() * 0.7, A.y + dy * this.d + r() * 0.7, A.z + dz * this.d + r() * 0.7); c.lookAt(A.x - dx * 4, A.y - dy * 4 + (this.up || 0), A.z - dz * 4); this.shown = yaw; void inp;
  }
}

export class FoldShow {
  // hero: { classId, look, seed, two }   sfx: { play }
  constructor(renderer, n, View, { hero = {}, sfx = { play() {} }, seed = 1 } = {}) {
    this.renderer = renderer; this.n = n; setStyle(n); this.scene = new THREE.Scene(); this.sfx = sfx; this.t = 0; this.hurt = 0; this.hurtTo = 0;
    this.stage = new STAGES[n](seed); this.me = this.stage.me; this.paint = new Paint(renderer, n); this.rig = new Rig(); this.camera = this.rig.cam; this.fx = new FoldFx(this.scene, n);
    skin.uT.value = 0; skin.uAmb.value = n === 2 ? 0.34 : 1; for (const v of skin.uLit.value) v.set(0, 0, 0, 0); skin.uSun.value.set(...[[0.42, 0.78, 0.46], [-0.4, 0.8, 0.45], [0.2, 0.85, 0.5]][n]).normalize();
    const s = skin.uSun.value; this.hemi = new THREE.HemisphereLight(...[['#fff4dc', '#b09a84', 1.75], ['#ffffff', '#8a8a92', 1.5], ['#8fa4e0', '#3a4468', 0.9]][n]); this.sun = new THREE.DirectionalLight(...[['#fff0d0', 1.7], ['#ffffff', 1.9], ['#ffd9a0', 0.4]][n]); this.sun.position.copy(s).multiplyScalar(20); this.scene.add(this.hemi, this.sun, this.sun.target);
    this.hero = new Hero(this.scene, this.me, hero, n);
    this.view = new View({ scene: this.scene, stage: this.stage, me: this.me, fx: this.fx, sfx, cam: this.rig, hero: this.hero, paint: this.paint, lights: { hemi: this.hemi, sun: this.sun } });
    const F = [[46, 88], [30, 82], [34, 96]][n]; this.far = F[1]; this.paint.u.uFog.value.set(...F);
  }
  resize(w, h) { this.camera.aspect = w / h; this.camera.fov = w / h > 1.6 ? 50 : 58; this.camera.updateProjectionMatrix(); }
  wear(f) { if (this.me.form === f || this.stage.down > 0 || this.stage.ride) return false; this.me.form = f; this.me.tall = TALL[f]; this.hero.wear(f); this.fx.burst(this.me.x, this.me.y + 0.7, this.me.z, { n: 26, col: ['#fff4dc', '#3a3e48', '#f2c96a'][this.n], col2: ['#e8a05a', '#8a8e98', '#fff0c0'][this.n], sp: 3, up: 2.4, g: 1, life: 0.7, size: 0.2, rad: 0.5 }); return true; }
  // inp: { mx, my, jump, hold, act, tal } mx·my 는 화면의 오른쪽·앞
  step(dt, inp) {
    const st = this.stage, y = this.rig.yaw, sx = Math.sin(y), cx = Math.cos(y), m = Math.hypot(inp.mx, inp.my), k = m > 1 ? 1 / m : 1; const P = this.rig.peek; if (P && P.t < P.hold) inp = STILL;
    this.t += dt; skin.uT.value += dt;
    st.step(dt, { ix: inp.ix ?? (sx * inp.my - cx * inp.mx) * k, iz: inp.iz ?? (cx * inp.my + sx * inp.mx) * k, jump: inp.jump, hold: inp.hold, act: inp.act, tal: inp.tal, yaw: this.rig.shown ?? y });
    const ev = st.drain(); for (const e of ev) { this._on(e); this.view.on(e); }
    for (const p of this.view.root?.userData.parts || []) p.m.visible = Math.abs(p.z - this.me.z) - p.r < this.far; this.view.view?.(this.rig); this.view.update(dt); this.hero.floor = this.view.floor?.(); this.hero.update(dt, st); this.view.after?.(dt); this.fx.update(dt * (this.view.flow?.() ?? 1), dt); this.rig.update(dt, st, inp);
    this.hurt += cl(this.hurtTo - this.hurt, -dt * 1.6, dt * 1.9); this.paint.u.uHurt.value = this.hurt; this.paint.u.uGlint.value.set(this.rig.yaw * 0.7, this.rig.pitch * 0.7 + this.t * 0.004);
    return ev;
  }
  _on(e) {
    const { fx, me, n } = this, D = [['#c8a468', '#a8904c'], ['#3a3e48', '#8a8e98'], ['#d8a848', '#f8e0a0']][n];
    switch (e.e) {
      case 'jump': this.sfx.play('step', { rate: 1.3 }); fx.burst(e.x, e.y + 0.05, e.z, { n: 6, col: D[0], col2: D[1], sp: 1.6, up: 0.8, size: 0.09 }); break;
      case 'flap': this.model?.flap?.(); this.hero.model.flap?.(); this.sfx.play('flap'); break;
      case 'land': this.sfx.play('land'); if (e.y > -8) fx.burst(e.x, e.y + 0.05, e.z, { n: 12, col: D[0], col2: D[1], sp: 2.6, up: 1, size: 0.1 }); break;
      case 'hurt': this.hurtTo = 1; this.rig.shake(0.7); this.sfx.play('foldHurt'); fx.burst(me.x, me.y + 0.9, me.z, { n: 60, col: D[0], col2: ['#8f2a1c', '#14161c', '#f8e0a0'][n], sp: 4.4, up: 4, g: 6, size: 0.16, rad: 0.5, life: 1 }); break;
      case 'back': this.hurtTo = 0; this.rig.on = false; this.rig.yaw = Math.PI; this.rig.pitch = this.rig.pitch0 ?? 0.16; this.sfx.play('unveil'); break;
      case 'seal': fx.burst(e.x, e.y, e.z, { n: 40, col: '#d0342a', col2: '#fff0dc', sp: 3.4, up: 4, size: 0.12, life: 1.1 }); this.sfx.play('stamp'); this.rig.shake(0.2); break;
      default:
    }
  }
  render(dt) { this.paint.render(this.scene, this.camera, dt); }
  // 처음 그릴 때 멈칫하지 않게 셰이더를 미리 엮는다
  warm() { this.rig.update(0.016, this.stage, {}); const all = []; this.scene.traverse((o) => { if (o.isMesh && !o.visible) { o.visible = true; all.push(o); } }); this.renderer.compile(this.scene, this.camera); for (const o of all) o.visible = false; }
  dispose() { this.view.dispose?.(); this.hero.dispose(); freeTree(this.scene); this.paint.dispose(); freeMats(); }
}

// 낚시: 낚싯줄과 찌, 물속 그림자, 튀어 오르는 물고기, 줄다리기 조작
import * as THREE from 'three';
import { net } from './net.js';
import { events, state } from './state.js';
import { ITEMS } from '@shared/items.js';
import { FISH, PULL, newPull, stepPull, pulling } from '@shared/fishing.js';
import { ICE, isWater, iceAt, fishingSpotAt } from '@shared/world.js';
import { groundAt, heightAt } from './engine/terrain.js';
import { buildFish, bobberGeometry, shadowGeometry, fishGlow } from './models/fish.js';
import { baseMaterial, addOutline } from './models/util.js';
import { AngleHud } from './ui/anglehud.js';
import { buzz } from './impact.js';
import { playSparkle } from './combatfx.js';

const N = 16, _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _t = new THREE.Vector3(), _q = new THREE.Quaternion();
const lerp = (a, b, k) => a + (b - a) * k, ease = (t) => t * t * (3 - 2 * t);

export class Angler {
  constructor(game) {
    this.g = game; this.S = null; this.held = null; this.tip = new THREE.Vector3(); this.end = new THREE.Vector3();
    this.hud = new AngleHud(game.hud.el, this);
  }
  get on() { return !!this.S; }
  get fighting() { return this.S?.state === 'pull'; }

  // 찌를 던질 자리: 바라보는 쪽의 가까운 물
  _spot(ent) {
    if (fishingSpotAt(ent.x, ent.z) === 'ice') {       // 얼음못: 가운데 쪽 얼음에 구멍을 낸다
      const a = Math.atan2(ICE[0].x - ent.x, ICE[0].z - ent.z);
      for (let d = 2.2; d < 8; d += 0.6) { const x = ent.x + Math.sin(a) * d, z = ent.z + Math.cos(a) * d; if (iceAt(x, z)) return { x, z, ice: true }; }
    }
    for (const d of [5.2, 6.2, 4.2, 7.4, 3.4, 8.6]) for (const da of [0, 0.25, -0.25, 0.5, -0.5, 0.8, -0.8]) {
      const x = ent.x + Math.sin(ent.r + da) * d, z = ent.z + Math.cos(ent.r + da) * d;
      if (isWater(x, z) && heightAt(x, z) < -0.4) return { x, z };
    }
    return { x: ent.x + Math.sin(ent.r) * 4, z: ent.z + Math.cos(ent.r) * 4 };
  }
  _make() {
    if (this.kit) return this.kit;
    const root = new THREE.Group(), g = new THREE.BufferGeometry(), idx = [];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((N + 1) * 6), 3));
    for (let i = 0; i < N; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(idx);
    const line = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xf4f8fa, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false }));
    line.frustumCulled = false; line.renderOrder = 6;
    const bob = new THREE.Mesh(bobberGeometry(), baseMaterial()); addOutline(bob); bob.scale.setScalar(1.7);
    const shade = new THREE.Mesh(shadowGeometry(), new THREE.MeshBasicMaterial({ color: 0x0c2434, side: THREE.DoubleSide, transparent: true, opacity: 0, depthWrite: false, fog: true }));
    shade.renderOrder = 5;
    const hole = new THREE.Group();
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.09, 8, 22).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xf2f9ff })), pool = new THREE.Mesh(new THREE.CircleGeometry(0.46, 22).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x173a52 }));
    rim.scale.y = 0.6; pool.position.y = 0.025; hole.add(rim, pool);
    root.add(line, bob, shade, hole); root.visible = false;
    this.g.ents.scene.add(root);
    return (this.kit = { root, line, bob, shade, hole });
  }

  // ---------------------------------------------------------- 서버 소식
  onFish(m) {
    const g = this.g, p = g.player, ent = p.ent;
    if (m.s === 'cast') {
      this.clear();
      const at = this._spot(ent), K = this._make();
      ent.r = Math.atan2(at.x - ent.x, at.z - ent.z);
      this.S = { state: 'wait', t: 0, x: at.x, z: at.z, y: at.ice ? groundAt(at.x, at.z) + 0.03 : 0, ice: !!at.ice, side: 0, nib: 2 + Math.random(), dip: 0, wig: 0, air: 0 };
      p.fishing = this.S;
      K.root.visible = false; K.hole.visible = this.S.ice; K.hole.position.set(at.x, this.S.y, at.z); K.shade.material.opacity = 0;
      ent.model.play('fishCast', 0.6);
      g.sfx.play('castLine');
      g.ents.schedule(ent, 0.6, () => { if (this.S) ent.model.play('fishIdle', 600, { loop: true }); });
      events.emit('fishing', { state: 'wait' });
      return;
    }
    const S = this.S;
    if (!S) return;
    if (m.s === 'bite') {
      S.state = 'bite'; S.t = 0; S.dip = 1;
      g.sfx.play('bite'); g.sfx.play('splash'); g.fx.plash(S.x, S.z, { size: 1.1 }); buzz(80, true);
      events.emit('fishing', { state: 'bite', win: m.win });
      this.hud.bite(); this._refresh();
    } else if (m.s === 'hook') {
      S.state = 'pull'; S.t = 0; S.sz = m.sz; S.pow = m.pow; S.f = newPull(m); S.t0 = performance.now(); S.k = 0; S.sent = 0;
      S.far = Math.hypot(S.x - ent.x, S.z - ent.z); S.yaw = ent.r;
      g.sfx.play('hooked'); g.fx.plash(S.x, S.z, { size: 1.8 + m.sz * 0.5 }); buzz([30, 40, 60], true); g.cam.punch(-4);
      ent.model.play('fishFight', 600, { loop: true });
      events.emit('fishing', null); this.hud.open(m); this._refresh();
    } else if (m.s === 'catch') { this._land(m); } else {
      if (S.state === 'pull') { g.sfx.play(m.k === 'snap' ? 'snap' : 'fail'); if (m.k === 'snap') { g.cam.addShake(0.2); buzz(120, true); } g.fx.plash(S.x, S.z, { size: 1.6 }); }
      events.emit('fishing', { state: 'fail', why: m.why });
      this.clear(true);
    }
  }
  _refresh() { this.g.player._itKey = null; }

  // ---------------------------------------------------------- 손
  press(down) {
    const S = this.S;
    this.down = down;
    if (down && S?.state === 'bite' && !S.reel) { S.reel = true; net.send({ t: 'fishReel' }); }
  }
  quit() { net.send({ t: 'fishCancel' }); this.clear(true); }
  // 조이스틱: 싸우는 동안에는 걷지 않고 낚싯대를 기울인다. mx -1..1(화면 왼쪽·오른쪽)
  steer(mx) { const S = this.S; if (S) S.lean = Math.abs(mx) > (S.lean ? 0.25 : 0.4) ? Math.sign(mx) : 0; }

  _step() {
    const S = this.S, f = S.f, want = Math.floor((performance.now() - S.t0) / PULL.step);
    for (let n = 0; f.k < want && !f.end && n < 40; n++) {
      const h = this.down ? 1 : 0, d = S.lean || 0;
      if (h !== f.hold || d !== f.tilt) { net.send({ t: 'fishPull', k: f.k, h, d }); f.hold = h; f.tilt = d; }
      const was = pulling(f), run = f.run;
      stepPull(f);
      if (f.run && !run) { S.hint = 1; this.g.sfx.play('tug'); }
      if (!was && pulling(f)) this._dash();
    }
    if (f.end && !S.told) { S.told = true; net.send({ t: 'fishPull', k: f.k, h: f.hold, d: f.tilt }); }      // 서버도 여기까지 셈하게 한다
  }
  // 물고기가 옆으로 내달린다: 물보라와 진동, 힘센 놈은 물 위로 솟구친다
  _dash() {
    const S = this.S, g = this.g;
    buzz(40 + S.pow * 60, true); g.cam.addShake(0.05 + S.pow * 0.16); g.sfx.play('thrash');
    g.fx.plash(S.x, S.z, { size: 1.2 + S.pow * 1.4 });
    if (S.pow > 0.34 && !S.jump && Math.random() < 0.25 + S.pow * 0.55 && !S.ice) S.jump = { t: 0, dur: 0.75 + S.pow * 0.35, h: 0.8 + S.pow * 1.5, id: this._guess(), dir: S.f.dir };
  }
  // 솟구칠 때 비치는 모습: 아직 무엇인지 모르니 힘에 맞는 비슷한 물고기로 보인다
  _guess() { const S = this.S; if (S.guess) return S.guess; let best = 'carp', bd = 9; for (const id in FISH) { const d = Math.abs(FISH[id].pow - S.pow); if (d < bd) { bd = d; best = id; } } return (S.guess = best); }

  // ---------------------------------------------------------- 낚아 올렸다
  _land(m) {
    const g = this.g, ent = g.player.ent, S = this.S, len = Math.max(0.24, Math.min(1.7, m.cm / 100));
    this.hud.close(); this.hud.card(m); g.cam.look = null;
    g.sfx.play(m.rank === 2 ? 'levelup' : m.big || m.first || m.rec ? 'quest' : 'ok'); g.sfx.play('splash');
    g.fx.plash(S.x, S.z, { size: 1.6 + len * 1.4 }); buzz([20, 30, 40], true);
    const mesh = buildFish(m.item, len), grand = m.rank > 0 || m.big || m.first || m.rec;
    g.ents.scene.add(mesh);
    this.drop();
    this.held = { mesh, m, len, t: 0, dur: grand ? 2.9 : 1.5, x: S.x, y: S.y, z: S.z, grand, glow: fishGlow(m.item) };
    ent.model.holdLen = len;
    ent.model.play('fishHold', this.held.dur + 0.1);
    this._off();
    if (grand && !state.auto && !document.querySelector('.panel-root .panel')) {
      const y = Math.max(groundAt(ent.x, ent.z), 0);
      this.held.cam = true; g.cam.talk({ x: ent.x, y: y + 1.12, z: ent.z, yaw: ent.r + Math.PI + 0.32, pitch: 0.06, dist: 3.5 + len * 0.9, fov: 38 });
    }
    events.emit('fishing', null);
  }
  drop() { const H = this.held; if (!H) return; this.held = null; H.mesh.removeFromParent(); if (H.cam) this.g.cam.talk(null); }

  // 거두기: stop 이면 하던 동작도 멈춘다
  clear(stop = false) { const was = this.S; this._off(); if (was && stop) this.g.player.ent?.model.stop(); if (!stop) this.drop(); }
  _off() {
    if (this.S) { this.S = null; this.g.player.fishing = null; this.g.cam.look = null; this._refresh(); }
    this.down = false; this.hud.close();
    if (this.jumper) { this.jumper.removeFromParent(); this.jumper = null; }
    if (this.kit) this.kit.root.visible = false;
    const M = this.g.player.ent?.model; if (M?.bendRod) M.bendRod(0);
  }

  // ---------------------------------------------------------- 매 프레임(캐릭터가 자세를 잡은 뒤)
  update(dt) {
    if (this.held) this._hold(dt);
    const S = this.S, ent = this.g.player.ent;
    if (!S || !ent) return;
    S.t += dt; S.wig += dt;
    const K = this.kit, M = ent.model, g = this.g;
    if (S.state === 'wait') {
      if (S.t > 0.42 && !K.root.visible) { K.root.visible = true; if (S.fly == null) S.fly = 0; }
      // 가끔 톡톡 건드린다
      if ((S.nib -= dt) < 0) { S.nib = 1.1 + Math.random() * 2; S.dip = Math.max(S.dip, 0.35); }
    }
    if (S.fly != null && S.fly < 1) { S.fly = Math.min(1, S.fly + dt / 0.55); if (S.fly === 1) { g.sfx.play('splash'); g.fx.plash(S.x, S.z, { size: 0.8 }); } }
    if (S.state !== 'wait' && !K.root.visible) { K.root.visible = true; S.fly = 1; }
    if (S.state === 'pull') this._step();
    if (!this.S) return;
    S.dip = S.state === 'bite' ? 0.75 + 0.25 * Math.sin(S.t * 17) : Math.max(0, S.dip - dt * 1.8);

    // 줄 끝(찌 또는 물고기)의 자리
    let ten = 0.12;
    if (S.state === 'pull') {
      const f = S.f, run = pulling(f), want = run ? f.dir : f.run ? Math.sin(S.t * 22) * 0.12 : Math.sin(S.t * 1.7) * 0.25;
      S.side += (want - S.side) * Math.min(1, dt * (run ? 2.2 : 1.6));
      const near = 1.7 + (S.ice ? 0 : 1), far = S.ice ? 2.3 : Math.max(S.far, 4.5) + 3.2 * S.pow, d = lerp(near, far, Math.min(1, f.d / f.D)), a = S.yaw - S.side * (S.ice ? 0.06 : 0.42);
      const nx = ent.x + Math.sin(a) * d, nz = ent.z + Math.cos(a) * d;
      S.head = Math.atan2(nx - S.x, nz - S.z) || 0; S.x = nx; S.z = nz; ten = f.ten;
      if (S.ice) { S.x = K.hole.position.x + (S.x - K.hole.position.x) * 0.1; S.z = K.hole.position.z + (S.z - K.hole.position.z) * 0.1; }
      this.hud.update(f);
      if ((S.foam = (S.foam || 0) - dt) < 0 && (run || this.down)) { S.foam = run ? 0.16 : 0.42; g.fx.plash(S.x, S.z, { size: run ? 0.7 + S.pow * 0.7 : 0.5 }); }
      if ((S.click = (S.click || 0) - dt) < 0 && this.down && !f.end) { S.click = 0.1 + f.ten * 0.05; g.sfx.play('reel'); }
      if (f.ten >= PULL.hot && (S.creak = (S.creak || 0) - dt) < 0) { S.creak = 0.18; buzz(25, true); g.sfx.play('creak'); }
      // 카메라: 낚싯대 뒤에서 물고기를 함께 본다
      g.cam.look = { yaw: S.yaw + 0.52 - S.side * 0.1, pitch: 0.2, x: lerp(ent.x, S.x, 0.8), z: lerp(ent.z, S.z, 0.8), dist: 5.6 + S.pow * 1.6 };
      ent.r = S.yaw - S.side * 0.3;
      M.rodPull = lerp(M.rodPull || 0, this.down ? 1 : 0, Math.min(1, dt * 7)); M.rodLean = lerp(M.rodLean || 0, f.tilt, Math.min(1, dt * 7)); M.rodShake = run ? 0.4 + S.pow : 0.15;
    }
    M.group?.updateWorldMatrix(true, true);
    const y = S.y + (S.state === 'pull' ? -0.12 : -S.dip * 0.22 + Math.sin(S.wig * 2.1) * 0.025);
    this.end.set(S.x, y, S.z);
    M.getAnchor('rodTip').getWorldPosition(_t);
    if (S.fly < 1) { const k = S.fly; this.end.lerpVectors(_t, _a.set(S.x, y, S.z), k); this.end.y += Math.sin(k * Math.PI) * 1.4; }
    this._jump(dt);
    // 낚싯대가 줄 쪽으로 휜다
    M.bendRod?.(Math.min(1, S.state === 'pull' ? 0.25 + ten * 0.95 + (pulling(S.f) ? Math.sin(S.t * 31) * 0.05 : 0) : S.state === 'bite' ? 0.3 : 0.06), this.end);
    M.getAnchor('rodTip').getWorldPosition(this.tip);
    this._line(this.tip, this.end, S.state === 'pull' ? Math.max(0.02, 0.55 - ten * 0.9) : S.state === 'bite' ? 0.18 : 0.62);
    K.bob.visible = S.state !== 'pull'; K.bob.position.copy(this.end); K.bob.rotation.set(Math.sin(S.wig * 1.7) * 0.16 + S.dip * 0.5, 0, Math.cos(S.wig * 1.3) * 0.13);
    const sh = K.shade, len = S.state === 'pull' ? 0.55 + S.pow * 1.5 : 0.5;
    sh.visible = !S.ice; sh.material.opacity = lerp(sh.material.opacity, S.state === 'pull' ? (this.jumper ? 0 : 0.5) : S.state === 'bite' ? 0.42 : 0, Math.min(1, dt * 5));
    sh.position.set(S.x, 0.035, S.z); sh.scale.set(len * (1 + Math.sin(S.wig * 13) * 0.12), 1, len);
    sh.rotation.y = S.state === 'pull' ? S.yaw + Math.PI * 0 - S.side * 1.3 + Math.sin(S.wig * 11) * 0.16 : S.wig * 0.8;
  }
  _jump(dt) {
    const S = this.S, J = S.jump;
    if (!J) return;
    if (!this.jumper) { this.jumper = buildFish(J.id, 0.45 + S.pow * 1.1); this.g.ents.scene.add(this.jumper); this.g.sfx.play('splash'); }
    J.t += dt / J.dur;
    if (J.t >= 1) { this.g.fx.plash(S.x, S.z, { size: 1.6 + S.pow * 1.4 }); this.g.sfx.play('thrash'); this.jumper.removeFromParent(); this.jumper = null; S.jump = null; return; }
    const m = this.jumper, h = Math.sin(J.t * Math.PI) * J.h;
    m.position.set(S.x, S.y + h - 0.15, S.z);
    m.rotation.set(-Math.cos(J.t * Math.PI) * 1.15, S.yaw - J.dir * Math.PI / 2, Math.sin(J.t * 24) * 0.5, 'YXZ');
    this.end.set(S.x, S.y + h - 0.1, S.z);
  }
  _line(from, to, sag) {
    const pos = this.kit.line.geometry.attributes.position, cam = this.g.world.camera.position, L = from.distanceTo(to);
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      _a.lerpVectors(from, to, t); _a.y -= Math.sin(t * Math.PI) * sag * Math.min(1.4, L * 0.22);
      if (_a.y < to.y && t < 1) _a.y = Math.max(_a.y, to.y - 0.02);
      const w = Math.max(0.004, _a.distanceTo(cam) * 0.00085);
      _b.subVectors(to, from).cross(_c.subVectors(cam, _a)).normalize().multiplyScalar(w);
      pos.setXYZ(i * 2, _a.x + _b.x, _a.y + _b.y, _a.z + _b.z); pos.setXYZ(i * 2 + 1, _a.x - _b.x, _a.y - _b.y, _a.z - _b.z);
    }
    pos.needsUpdate = true;
  }
  // 물에서 날아와 두 손에 안긴다
  _hold(dt) {
    const H = this.held, ent = this.g.player.ent, mesh = H.mesh;
    H.t += dt;
    if (!ent || H.t > H.dur || (this.g.player.inputMoving && H.t > 0.5) || this.g.player.action || this.g.player.dodge) { if (ent && H.t <= H.dur) ent.model.stop(); this.drop(); return; }
    const M = ent.model;
    M.getAnchor('handL').getWorldPosition(_a); M.getAnchor('handR').getWorldPosition(_b);
    _a.add(_b).multiplyScalar(0.5); _a.y += 0.05 + H.len * 0.03; _a.x += Math.sin(ent.r) * 0.06; _a.z += Math.cos(ent.r) * 0.06;
    const k = ease(Math.min(1, H.t / 0.5)), flop = Math.exp(-Math.max(0, H.t - 0.5) * 1.6);
    mesh.position.set(lerp(H.x, _a.x, k), lerp(H.y, _a.y, k) + Math.sin(k * Math.PI) * 1.5, lerp(H.z, _a.z, k));
    mesh.rotation.set((1 - k) * -2.4, ent.r + Math.PI / 2 + Math.sin(H.t * 21) * 0.13 * flop, (mesh.userData.flat ? 1.15 : 0.14) + Math.sin(H.t * 17) * 0.12 * flop, 'YXZ');
    if (k >= 1 && !H.lit) { H.lit = true; playSparkle(this.g, _a.x, _a.y, _a.z, H.glow || '#d8f2ff'); if (H.m.rank === 2) this.g.fx.pillar(ent.x, ent.z, { color: H.glow || '#ffd76a', rad: 1.1, height: 7, life: 1.4 }); }
  }
  // 앱이 다른 곳(던전·집)으로 옮겨 갈 때
  reset() { this._off(); this.drop(); }
}
export const fishName = (id) => ITEMS[id]?.name;

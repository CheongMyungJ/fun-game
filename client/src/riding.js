// 말: 탄 사람과 말을 함께 세우기, 들말의 몸짓, 길들이기 진행, 내 말 부르기·질주, 말발굽 소리
import * as THREE from 'three';
import { josa } from '@shared/josa.js';
import { COATS, HORSE, WARY, TAME, tackOf, horseSpeed, tameAt } from '@shared/horses.js';
import { ITEMS } from '@shared/items.js';
import { insideSolid } from '@shared/collision.js';
import { state, events, serverNow, countItem } from './state.js';
import { net } from './net.js';
import { createHorse, seat } from './models/horse.js';
import { groundAt } from './engine/terrain.js';
import { setVeil } from './models/util.js';
import { buzz } from './impact.js';
import { openPanel, closePanels } from './ui/panels.js';
import { TameHud } from './ui/tamehud.js';
import { isVan } from '@shared/caravan.js';

export const myHorse = () => state.horses.list.find((h) => h.id === state.horses.on) || null;

const MOUNT = 0.42;           // 올라타는 데 걸리는 초
const LIFT = 1.02;            // 말에 앉은 만큼 높아지는 키
const WILD_MARK = 2.6;        // 들말이 쳐다볼 때 이름표를 붉게 두는 초
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _s = new THREE.Vector3();

export class Riding {
  constructor(game) {
    this.game = game;
    this.loose = [];          // 주인이 내린 뒤 뛰어가는 말
    this.tame = null;         // 길들이는 중 { id, c, g, zone, o, at, end, carrot, win, miss, held }
    this.dashUntil = 0; this.dashAt = 0;      // 내 질주(서버 시각)
    this.wait = 0;            // 말을 부르고 답을 기다리는 때
    this.near = null;         // 가까이 있는, 아직 놀라지 않은 들말
    this.tipAt = 0;
    this.rope = null;
    this.hud = new TameHud(game.hud.el, this);
    const E = game.ents;
    net.on('ride', (m) => this._onRide(m));
    net.on('dash', (m) => { const e = E.get(m.id); if (e) this._onDash(e, m); });
    net.on('hup', (m) => { const e = E.get(m.id); if (e) { game.fx.pillar(e.x, e.z, { color: '#a8e88a', rad: 1.5, height: 6, life: 0.9 }); game.fx.glints(e.x, e.y + 1.2, e.z, { color: '#c8f0a0', n: 10, rad: 1.1, life: 0.9, rise: 1.8 }); if (e.isMe) game.sfx.play('levelup'); } });
    net.on('hact', (m) => { const e = E.get(m.id); if (e?.kind === 'h') this._act(e, m); });
    net.on('tame', (m) => this._onTame(m));
    // 처음 부를 때 화면이 멈칫하지 않게 내 말의 모습을 미리 만들어 둔다
    const warm = () => { const h = myHorse(); if (h) setTimeout(() => { try { createHorse(h.c, tackOf(h.lv)).dispose(); } catch { /* 부를 때 다시 만든다 */ } }, 1500); };
    events.on('horses', warm); events.on('welcome', warm);
  }

  clear() {
    for (const l of this.loose) l.horse.dispose();
    this.loose = [];
    this._rope(null);
    this.tame = null; this.hud.close();
    this.dashUntil = this.dashAt = this.wait = 0; this.near = null;
  }

  // ---------------------------------------------------------- 태우기·내리기 (누구나)
  mount(ent, look, anim = true) {
    if (!ent || (ent.kind !== 'p' && !ent.mate) || !ent.model) return;
    if (isVan(look)) { this.game.caravan.mount(ent, look, anim); return; }
    const [coat, tack] = look.split('.'), was = ent.horse;
    let horse;
    try { horse = createHorse(COATS[coat] ? coat : 'jeolda', Number(tack) || 1); } catch (e) { console.error('말 만들기 실패', look, e); return; }
    horse.inWorld = true;
    horse.group.rotation.order = 'YXZ';
    horse.group.position.set(ent.x, ent.y, ent.z);
    horse.group.rotation.y = ent.r;
    horse.group.visible = ent.group.visible;
    if (was) { if (was.van) ent.model.setSit?.(null); else horse.takeOver(was); was.dispose(); }
    ent.horse = horse; ent.lift = LIFT; ent.slope ??= 0; ent.olOn = true;
    ent.mountK = anim && !was ? 0 : 1;
    ent.model.stop();
    this.game.ents.scene.add(horse.group);
    if (anim && !was) {
      const me = this.game.ents.me, d = me ? Math.hypot(ent.x - me.x, ent.z - me.z) : 99;
      if (d < 45) { this.game.fx.dust(ent.x, ent.y, ent.z, { n: 8, size: 0.55, speed: 2.2, ring: 0.9, life: 0.6 }); this.game.fx.glints(ent.x, ent.y + 0.9, ent.z, { color: '#ffe9b0', n: 7, rad: 1, life: 0.6, rise: 1.4 }); }
      if (d < 26) this.game.sfx.play('snort');
    }
  }

  unmount(ent, why = '') {
    const horse = ent?.horse;
    if (!horse) return;
    if (horse.van) { this.game.caravan.unmount(ent); return; }
    ent.horse = null; ent.lift = 0; ent.dashT = 0; ent.olOn = true;
    const m = ent.model, g = ent.group;
    m.setRide?.(null);
    if (ent.dead || !g) { horse.dispose(); return; }
    // 사람은 옆으로 뛰어내리고, 말은 제 갈 길로 달려가다 흐려진다
    ent.hy = Math.max(0.05, g.position.y - ent.y - 0.75); ent.hvy = why === 'fall' ? 3.2 : 1.4;
    g.rotation.set(0, ent.r, 0);
    if (why === 'fall') { m.play?.('hit', 0.5); this.game.sfx.play('neigh'); if (ent.isMe) { this.game.cam.addShake(0.3); events.emit('sys', { text: '말에서 떨어졌습니다!', kind: 'warn' }); } }
    this.loose.push({ horse, x: ent.x, z: ent.z, r: ent.r, turn: (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.5), sp: Math.max(5, horse.v || 0), t: 0 });
    if (ent.isMe) { this.dashUntil = 0; events.emit('ride', null); }
  }
  // 화면에서 사라지는 사람의 말
  drop(ent) { if (ent.horse) { if (ent.horse.van) ent.model?.setSit?.(null); ent.horse.dispose(); ent.horse = null; ent.lift = 0; } }

  _onRide(m) {
    const ent = this.game.ents.get(m.id);
    if (m.no) { this.wait = 0; return; }
    if (!ent) return;
    if (!m.h) { this.unmount(ent, m.why); return; }
    this.mount(ent, m.h, !m.up);
    if (ent.isMe) { this.wait = 0; this.game.player.rv = Math.hypot(this.game.player.vx, this.game.player.vz); events.emit('ride', m); }
  }

  // ---------------------------------------------------------- 매 프레임: 말과 탄 사람
  sit(ent, dt) {
    const h = ent.horse; if (h.van) { this.game.caravan.sit(ent, dt); return; }
    if (ent.mountK < 1) ent.mountK = Math.min(1, ent.mountK + dt / MOUNT);
    h.update(dt);
    if (ent.mountK < 1) _s.set(ent.x + Math.cos(ent.r) * 0.8, ent.y, ent.z - Math.sin(ent.r) * 0.8);
    seat(h, ent.model, dt, { dash: ent.dashT > this.game.ents.clock, up: ent.mountK, from: _s });
  }
  // 비탈에서는 말의 몸이 땅을 따라 눕는다
  slope(ent, dt) {
    if (ent.horse?.van) return 0;
    const s = Math.sin(ent.r) * 0.72, c = Math.cos(ent.r) * 0.72, rise = groundAt(ent.x + s, ent.z + c) - groundAt(ent.x - s, ent.z - c);
    const want = Math.abs(rise) > 1.6 ? 0 : -Math.atan(rise / 1.44) * 0.85;
    ent.slope = (ent.slope || 0) + (want - (ent.slope || 0)) * (1 - Math.exp(-dt * 9));
    return ent.slope;
  }
  // 발굽: 걸음은 두 박자, 질주는 '따가닥' 세 박자
  hoof(ent, half, v, dist) {
    if (dist > 32) return;
    const gain = (ent.isMe ? 0.62 : 0.5 * (1 - dist / 32)), gal = v > 6.2;
    if (gal && half) return;
    this.game.sfx.hoof(gain * (gal ? 1 : 0.6), gal ? 3 : 1, Math.max(0.07, 0.62 / Math.max(4, v)), ent.isMe ? 0 : this._pan(ent));
  }
  _pan(ent) { const me = this.game.ents.me, y = this.game.cam.yaw; return Math.max(-0.7, Math.min(0.7, ((ent.x - me.x) * -Math.cos(y) + (ent.z - me.z) * Math.sin(y)) / 14)); }

  _onDash(ent, m) {
    const E = this.game.ents, sec = Math.max(0, (m.until - serverNow()) / 1000);
    ent.dashT = E.clock + sec;
    if (ent.isMe) { this.dashUntil = m.until - 120; this.dashAt = m.at || 0; events.emit('ride', m); this.game.cam.punch(4); buzz(30); }
    const me = E.me, d = me ? Math.hypot(ent.x - me.x, ent.z - me.z) : 99;
    if (d < 40) { this.game.fx.dust(ent.x - Math.sin(ent.r), ent.y, ent.z - Math.cos(ent.r), { n: 9, size: 0.6, speed: 3, dir: [-Math.sin(ent.r) * 1.6, -Math.cos(ent.r) * 1.6], life: 0.6 }); this.game.sfx.play('gallop'); }
  }

  // ---------------------------------------------------------- 내 말
  get on() { return !!this.game.ents.me?.horse; }
  get dashing() { return serverNow() < this.dashUntil; }
  speed() { const h = myHorse(); return h ? horseSpeed(h) * (this.dashing ? HORSE.dash.mult : 1) : 6.5; }

  // 공격이나 구르기 중에 눌렀으면 그 동작이 끝나는 대로 부른다
  toggle() { this.wish = 0; if (this.on) { this.game.nav.onFoot = true; this.off(); } else if (!this.call() && state.horses.on && (this.game.player.busy() || this.game.player.dodge)) this.wish = performance.now() + 1500; }
  // quiet: 길 안내가 스스로 부를 때
  call(quiet = false) {
    const p = this.game.player, now = performance.now();
    if (this.on || this.tame || now - this.wait < 900 || state.me.dead) return false;
    if (this.game.ents.me?.beast) { if (!quiet) events.emit('sys', { text: '짐승의 몸으로는 말을 탈 수 없습니다. 사람으로 돌아온 뒤에 부르세요.', kind: 'info' }); return false; }
    if (!state.horses.on) {
      if (!quiet) { events.emit('sys', { text: state.me.lv < HORSE.need ? `말은 ${HORSE.need}레벨부터 길들일 수 있습니다.` : '아직 말이 없습니다. 들판에서 들말을 길들여 보세요.', kind: 'info' }); if (state.me.lv >= HORSE.need) openPanel('horse'); }
      return false;
    }
    if (p.busy() || p.dodge) return false;
    if (quiet && (state.run || state.duel || state.carry)) return false;      // 눌러서 부를 때는 서버가 까닭을 알려 준다
    this.wait = now;
    p.cancelChannel();
    net.send({ t: 'ride', on: 1 });
    this.game.sfx.play('whistle');
    return true;
  }
  off() { const me = this.game.ents.me; if (!me?.horse) return; net.send({ t: 'ride', on: 0 }); this.unmount(me); this.game.player.landed(); }
  dash() {
    if (this.game.caravan.on) return this.game.caravan.trot();
    const h = myHorse();
    if (!this.on || !h || serverNow() < this.dashAt) return false;
    if (h.full <= 0) { events.emit('sys', { text: `${josa(h.n, '이')} 배가 고파 달리지 못합니다. ${josa(ITEMS[HORSE.feed].name, '을')} 먹이세요.`, kind: 'warn' }); return false; }
    this.dashAt = serverNow() + 600;       // 답이 올 때까지 거듭 보내지 않는다
    net.send({ t: 'dash' });
    return true;
  }

  // ---------------------------------------------------------- 들말
  _act(ent, m) {
    const g = this.game, me = g.ents.me, d = me ? Math.hypot(ent.x - me.x, ent.z - me.z) : 99, M = ent.model;
    if (m.a === 'look') { M.stop(); ent.grazeT = 3; ent.alertUntil = g.ents.clock + WILD_MARK; if (d < 24) { g.sfx.play('snort'); if (!this.on) this._tip(); } }
    else if (m.a === 'bolt') { M.stop(); ent.heldBy = 0; ent.fleeing = true; ent.fleeMin = g.ents.clock + 0.8; ent.alertUntil = 0; if (d < 34) g.sfx.play('neigh'); g.fx.dust(ent.x, ent.y, ent.z, { n: 7, size: 0.5, speed: 2.4, life: 0.6 }); }
    else if (m.a === 'hold') { M.stop(); ent.heldBy = m.by; }
    else if (m.a === 'calm') { M.play('shake', 0.9); if (d < 24) g.sfx.play('snort'); }
    else if (m.a === 'rear') { M.play('rear', 1.15); if (d < 30) g.sfx.play('neigh'); g.fx.dust(ent.x, ent.y, ent.z, { n: 6, size: 0.5, speed: 1.8, life: 0.6 }); }
  }
  wild(ent, dt, dist) {
    const M = ent.model, moving = M.moveTarget > 0, clock = this.game.ents.clock;
    if (moving) { if (M.action) M.stop(); ent.grazeT = 0.8 + Math.random() * 2; }
    else {
      if (ent.fleeing && clock > ent.fleeMin) ent.fleeing = false;
      if (!ent.heldBy && (ent.grazeT -= dt) <= 0) { const s = 5 + Math.random() * 5; M.play('graze', s); ent.grazeT = s + 1 + Math.random() * 5; }
    }
    ent.plate?.classList.toggle('alert', ent.alertUntil > clock || ent.fleeing);
    if (dist < WARY.sight + 2 && !ent.fleeing && !ent.heldBy && dist < this._nd) { this._nd = dist; this._n = ent; }
  }
  _tip() {
    const now = performance.now();
    if (now < this.tipAt) return;
    this.tipAt = now + 26000;
    this.game.hud.tip('들말', '뛰어가면 놀라 달아납니다. 막대를 살짝만 밀어 살금살금 다가가세요.', 6000);
  }

  // ---------------------------------------------------------- 길들이기
  start(ent) { if (this.on) this.off(); net.send({ t: 'tame', id: ent.id }); }
  quit() { if (this.tame) net.send({ t: 'tameQuit' }); }
  // 지금 표시의 자리(-1~1). 아직 움직이기 전이면 왼쪽 끝
  mark() { const T = this.tame, t = serverNow() - T.at; return t < 0 ? -1 : tameAt(t / 1000, T.g, T.win); }
  pull() {
    const T = this.tame, t = T ? serverNow() - T.at : -1;
    if (!T || T.held || t < 40) return;
    T.held = true; T.stop = this.mark();        // 답이 올 때까지 표시를 그 자리에 세운다
    net.send({ t: 'tamePull', dt: Math.round(t) });
    this.game.ents.me.model.play('reinPull', 0.45);
    this.game.sfx.play('rein'); buzz(20);
  }
  _onTame(m) {
    const g = this.game, me = g.ents.me, p = g.player;
    if (m.s === 'start') {
      this.tame = { ...m, win: 0, miss: 0, held: false };
      closePanels(); g.nav.stop(); g.input.reset(); p.halt();
      const h = g.ents.get(m.id);
      if (h) { h.heldBy = me.id; h.model.stop(); me.r = Math.atan2(h.x - me.x, h.z - me.z); this._view(me, h); }
      me.model.play('rein', 60, { loop: true });
      g.sfx.play('ok'); this.hud.open(this.tame);
      if (m.carrot) events.emit('sys', { text: `${josa(ITEMS[HORSE.feed].name, '을')} 내밀어 마음을 조금 얻었습니다.`, kind: 'good' });
      return;
    }
    const T = this.tame;
    if (m.s === 'pull' && T) { this.hud.mark(m.ok, m.ok ? m.win : m.miss); Object.assign(T, { win: m.win, miss: m.miss, o: m.o, at: m.at, held: false }); g.sfx.play(m.ok ? 'chime' : 'fail'); if (!m.ok) g.cam.addShake(0.12); me?.model.play('rein', 60, { loop: true }); return; }
    if (m.s !== 'done' && m.s !== 'fail') return;
    this.tame = null; this._rope(null); this.hud.close();
    g.cam.look = null;
    me?.model.stop();
    if (m.s === 'fail') { if (m.why) events.emit('sys', { text: m.why, kind: 'warn' }); return; }
    g.sfx.play('fanfare'); buzz(60);
    if (me) { g.fx.pillar(me.x, me.z, { color: '#ffd76a', rad: 1.6, height: 8, life: 1 }); me.model.play('cheer', 1); }
    g.hud.center('길들였습니다!', `${COATS[m.h.c].name}이 새 식구가 되었습니다`, 'gold');
    setTimeout(() => { if (g.mode === 'play' && !state.me?.dead) openPanel('horseNew', m.h); }, 1300);
  }
  // 말과 사람이 옆에서 함께 보이도록 화면을 돌린다
  _view(me, h) {
    const side = Math.atan2(h.x - me.x, h.z - me.z) + Math.PI / 2, cam = this.game.cam;
    const mx = (me.x + h.x) / 2, mz = (me.z + h.z) / 2;
    // 나무나 바위가 덜 가리는 쪽, 비슷하면 덜 돌아가는 쪽
    const cost = (a) => { let n = Math.abs(Math.atan2(Math.sin(a - cam.yaw), Math.cos(a - cam.yaw))) * 0.4; for (let d = 1; d <= 7; d += 0.5) for (const o of [-0.9, 0, 0.9]) if (insideSolid(mx - Math.sin(a) * d + Math.cos(a) * o, mz - Math.cos(a) * d - Math.sin(a) * o, 0.35)) n += 1; return n; };
    const a = [side, side + Math.PI, side + 0.5, side - 0.5, side + Math.PI + 0.5, side + Math.PI - 0.5].map((v, i) => [cost(v) + (i > 1 ? 0.5 : 0), v]).sort((x, y) => x[0] - y[0])[0][1];
    cam.look = { yaw: a, pitch: 0.2, x: h.x, z: h.z, dist: 6.4 };
  }
  // 고삐 줄: 손에서 말의 입까지 살짝 처진 끈
  _rope(from, to) {
    if (!from) { if (this.rope) { this.rope.removeFromParent(); this.rope.geometry.dispose(); this.rope.material.dispose(); this.rope = null; } return; }
    const N = 12;
    if (!this.rope) {
      const g = new THREE.BufferGeometry(), idx = [];
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((N + 1) * 6), 3));
      for (let i = 0; i < N; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      g.setIndex(idx);
      this.rope = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x7a5434, side: THREE.DoubleSide }));
      this.rope.frustumCulled = false;
      this.game.ents.scene.add(this.rope);
    }
    const pos = this.rope.geometry.attributes.position, sag = this.tame?.held ? 0.03 : 0.16, cam = this.game.world.camera.position;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      _a.lerpVectors(from, to, t); _a.y -= Math.sin(t * Math.PI) * sag;
      _b.subVectors(to, from).cross(_c.subVectors(cam, _a)).normalize().multiplyScalar(0.014);
      pos.setXYZ(i * 2, _a.x + _b.x, _a.y + _b.y, _a.z + _b.z); pos.setXYZ(i * 2 + 1, _a.x - _b.x, _a.y - _b.y, _a.z - _b.z);
    }
    pos.needsUpdate = true;
  }

  // ---------------------------------------------------------- 매 프레임
  // 들말을 훑기 전에
  begin() { this._nd = 1e9; this._n = null; }
  update(dt) {
    const g = this.game, me = g.ents.me;
    if (this.wish) { if (this.on || performance.now() > this.wish || this.call()) this.wish = 0; }
    this.near = this._n || null;
    if (this.near && !this.on && !this.tame && g.player.inputMoving) this._tip();
    for (let i = this.loose.length - 1; i >= 0; i--) {
      const l = this.loose[i], h = l.horse;
      l.t += dt; l.sp += (9 - l.sp) * Math.min(1, dt * 2); l.r += l.turn * dt * Math.max(0, 1 - l.t);
      l.x += Math.sin(l.r) * l.sp * dt; l.z += Math.cos(l.r) * l.sp * dt;
      h.group.position.set(l.x, Math.max(groundAt(l.x, l.z), -0.9), l.z); h.group.rotation.set(0, l.r, 0);
      h.setMove(1);
      if (l.t > 0.7) { h.setStealth(true); for (const m of h._mats) setVeil(m, Math.max(0, 0.9 - (l.t - 0.7) / 0.6)); }
      h.update(dt);
      if (l.t > 1.25) { h.dispose(); this.loose.splice(i, 1); }
    }
    // 카메라: 말 위에서는 조금 높고 멀리, 질주하면 시야가 넓어진다
    const cam = g.cam, on = this.on, k = 1 - Math.exp(-dt * 4), van = !!me?.horse?.van, dash = on && !van && this.dashing && g.player.rv > 6;
    cam.lift += ((van ? 0.85 : on ? 0.72 : 0) - cam.lift) * k; cam.far += ((van ? 2.3 : on ? 1.7 : 0) - cam.far) * k; cam.wide += ((dash ? 9 : van ? (g.caravan.T?.trot ? 7 : 3) : on ? 2 : 0) - cam.wide) * k;
    if (dash && me && (this.windT = (this.windT || 0) - dt) <= 0) { this.windT = 0.16; g.fx.dust(me.x - Math.sin(me.r) * 1.2, me.y, me.z - Math.cos(me.r) * 1.2, { n: 2, size: 0.55, speed: 1.6, dir: [-Math.sin(me.r), -Math.cos(me.r)], life: 0.5 }); }
    if (this.tame && me) {
      const h = g.ents.get(this.tame.id);
      if (h) {
        me.model.getAnchor('handR').getWorldPosition(_s);
        const jaw = h.model.bones[h.model.I.jaw]; jaw.updateWorldMatrix(true, false); const at = jaw.getWorldPosition(new THREE.Vector3());
        this._rope(_s.clone(), at);
      }
      this.hud.update();
    }
  }
}
export { TAME };

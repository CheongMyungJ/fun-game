// 꿈사냥을 게임에 잇는다: 눈을 감고 뜨는 연출, 꿈속 무대 짓고 허물기, 규칙마다의 볼거리. 판정은 모두 서버(server/game/dreamhunt.js)가 한다.
//   무대는 scene.js, 위쪽 알림은 ui/hunthud.js, 쇠동이 앞의 창과 결과는 ui/p_hunt.js
import * as THREE from 'three';
import { DREAMS, RULES, CALF, growOf } from '@shared/dreamhunt.js';
import { MONSTERS } from '@shared/monsters.js';
import { ST_STUN, ST_BROKEN } from '@shared/protocol.js';
import { state, events, serverNow } from '../state.js';
import { groundAt } from '../engine/terrain.js';
import { closePanels, openPanel } from '../ui/panels.js';
import { h } from '../ui/dom.js';
import { warmMonsters } from '../models/bank.js';
import { createCalf } from '../models/calf.js';
import { uPaper } from '../models/util.js';
import { HuntHud } from '../ui/hunthud.js';
import { buzz } from '../impact.js';

const _v = new THREE.Vector3(), WORLD = new Set(['terrain', 'scatter', 'grass', 'home', 'wilds', 'title']), PAPER = 0.36;
const frame = () => new Promise((r) => requestAnimationFrame(() => r()));

export class Dream {
  constructor(game) {
    this.game = game; this.scene = null; this.job = 0; this.fakes = new Set(); this.hid = []; this.veiled = []; this.rushes = []; this.uTime = { value: 0 };
    this.hud = new HuntHud(this, game);
    events.on('hunt', (m) => this._msg(m));
    events.on('welcome', () => { this.clear(); this.ents.growCalf(true); });
  }
  get on() { return !!this.scene; }
  get has() { return this.scene?.has || null; }
  // 달이 눈을 뜬 동안 굳은 우두머리
  stiff(ent) { return !!this.has?.mugung && ent.kind === 'm' && !!(ent.st & ST_STUN) && !(ent.st & ST_BROKEN); }
  // 자동사냥은 달이 눈을 뜬 동안 멈춘다
  // 자동사냥이 숨죽일 때: 노래가 끝나기 조금 앞서 손을 멈춘다
  get hush() { const c = this.ents.clock; return c < (this.look || 0) || (c > (this.still || 1e9) && c < this.still + 1.1); }
  get ents() { return this.game.ents; }

  // ---------------------------------------------------------------- 눈꺼풀
  _shut() {
    this.lids?.remove(); const el = (this.lids = h('div', { class: 'dh-lids' }, h('i'), h('i'))); document.body.append(el); this.game.sfx.play('doze');
    [...el.children].forEach((e, i) => e.animate([{ transform: `translateY(${i ? 62 : -62}%)` }, { transform: 'none' }], { duration: 190, easing: 'ease-in' }));
  }
  _open(ms = 900) {
    const el = this.lids; this.lids = null; if (!el) return; el.style.pointerEvents = 'none';
    // 한 번 껌벅인 뒤 크게 뜬다
    [...el.children].forEach((e, i) => { const s = i ? 1 : -1; e.animate([{ transform: 'none' }, { transform: `translateY(${s * 26}%)`, offset: 0.3 }, { transform: `translateY(${s * 9}%)`, offset: 0.46 }, { transform: `translateY(${s * 110}%)` }], { duration: ms, easing: 'ease-in-out', fill: 'forwards' }); }); setTimeout(() => el.remove(), ms);
  }

  // ---------------------------------------------------------------- 서버의 말
  _msg(m) {
    const g = this.game, { fx, sfx, cam } = g, E = this.ents, me = E.me, S = this.scene, r = state.run?.hunt ? state.run : null;
    if (m.s === 'in') return void this._in(m);
    if (m.s === 'end') return this._out();
    if (m.s === 'made' || m.s === 'woke') { sfx.play(m.s === 'woke' ? 'fanfare' : 'levelup'); if (m.grew) { E.growCalf(); this.game.hud.toast('쇠동이가 꿈쇠를 먹고 훌쩍 자랐습니다!', 'good'); } else E.calf?.model.play?.('eat', 1.4); }
    if (!r || !me) return;
    if (m.s === 'go') {
      this.hud.until = serverNow();      const def = MONSTERS[DREAMS[r.n].m]; sfx.play('alarm'); cam.addShake(0.35); g.hud.center(def.name, r.has.twin ? '둘이 함께 나타났습니다' : DREAMS[r.n].name, 'red');
      E.later(0.2, () => { for (const id of m.ids) { const e = E.get(id); if (!e) continue; fx.ring(e.x, e.z, { rad: 8, color: DREAMS[r.n].sky[1], life: 0.8 }); fx.smoke(e.x, e.y + 0.6, e.z, { color: '#cfc4ff', n: 12, size: 1.6 }); e.model.play?.('roar', 1.4); } });
    } else if (m.s === 'sing') { this.still = E.clock + m.dur - 0.5; S?.moonFace(1); this.hud.sing(m.dur); sfx.sing(m.dur); }
    else if (m.s === 'look') {
      S?.moonFace(2); this.look = E.clock + m.dur; this.lookFrom = E.clock; this.hud.look(m.dur); sfx.play('moonEye'); cam.addShake(0.16); buzz(26, true);
      if (state.auto || g.nav.active) { g.player.vx = g.player.vz = 0; }
    } else if (m.s === 'caught') {
      const e = E.get(m.id); if (!e) return; fx.pillar(e.x, e.z, { color: '#ff5a6a', rad: 1.3, height: 16, life: 0.6 }); fx.ring(e.x, e.z, { rad: 3, color: '#ff8a7a', life: 0.5 }); sfx.play('moonHit'); if (e.isMe) { this.hud.caught(); cam.addShake(0.5); buzz(70, true); }
    } else if (m.s === 'blink') {
      S?.moonFace(0); this.look = 0; const ok = m.ok.includes(me.id); this.hud.blink(ok); if (ok) { sfx.play('ok'); fx.glints(me.x, me.y + 1.1, me.z, { color: '#ffe9a0', n: 8, rad: 0.7, life: 0.8, rise: 1.6 }); }
    } else if (m.s === 'ring') { S?.coil(m); if (m.r0 < RULES.ring.from - 0.5) { sfx.play('quilt'); this.hud.note('이불이 다시 펴집니다', 'good'); } }
    else if (m.s === 'sip') { fx.glints(me.x, me.y + 0.9, me.z, { color: '#8af0c0', n: 12, rad: 0.7, life: 0.9, rise: 2 }); fx.ring(me.x, me.z, { rad: 1.8, color: '#7fe8b8', life: 0.45 }); this.hud.note('목을 축였습니다', 'good'); }
    else if (m.s === 'fell') { this.fell = m; this.fellT = 0; this.hud.timer(m.until, '안에 나머지도 재우세요'); sfx.play('clear'); }
    else if (m.s === 'back') { this.fell = null; this.hud.timer(0); this.hud.note('다시 일어났습니다!', 'bad'); const e = E.get(m.id); if (e) { fx.pillar(e.x, e.z, { color: '#b89aff', rad: 2.2, height: 10, life: 0.9 }); fx.ring(e.x, e.z, { rad: 7, color: '#b89aff', life: 0.7 }); } sfx.play('alarm'); }
    else if (m.s === 'split') this._split(m);
    else if (m.s === 'fall') { if (m.id === me.id) g.hud.showDeath(); }
    else if (m.s === 'won') {
      this._calm(); g.slow(0.9, 0.3, true); sfx.play('fanfare'); this.hud.done(true); if (S) { S.ring = null; S.moonFace(0); } g.hud.hideDeath();
      const c = DREAMS[r.n].cloth; for (let i = 0; i < 5; i++) E.later(i * 0.16, () => { fx.ring(me.x, me.z, { rad: 5 + i * 4, color: c[i], life: 0.9 }); fx.glints(me.x, me.y + 1.4, me.z, { color: c[i], n: 12, rad: 3, life: 1.4, rise: 2.4 }); });
      const job = this.job; setTimeout(() => { if (job === this.job && state.run?.hunt) openPanel('huntEnd', m); }, 1900);
    } else if (m.s === 'lost') { this._calm(); sfx.play('fail'); this.hud.done(false); if (S) { S.ring = null; S.moonFace(0); } const job = this.job; setTimeout(() => { if (job === this.job && state.run?.hunt) { g.hud.hideDeath(); openPanel('huntEnd', m); } }, 1300); }
  }
  _calm() { this.fell = null; this.look = 0; this.fakes.clear(); this.hud.timer(0); this.game.dangers.length = 0; this.game.player.attackHeld = false; if (state.auto) this.game.player.setAuto(false); }

  // 허깨비가 갈라져 나온다: 있던 자리와 선 자리마다 꿈 연기
  _split(m) {
    const { fx, sfx, cam } = this.game, E = this.ents, b = E.get(m.id); sfx.play('dreamPoof'); this.hud.note('그림자가 있는 놈이 진짜입니다', '');
    if (b) { fx.smoke(b.x, b.y + 1, b.z, { color: '#b8d8ff', n: 16, size: 2 }); b.x = b.tx = m.x; b.z = b.tz = m.z; fx.smoke(m.x, b.y + 1, m.z, { color: '#b8d8ff', n: 16, size: 2 }); }
    for (const id of m.ids) { this.fakes.add(id); const e = E.get(id); if (e) { this._fake(e); fx.smoke(e.x, e.y + 1, e.z, { color: '#b8d8ff', n: 16, size: 2 }); } } cam.addShake(0.2);
  }
  _fake(e) { e.fake = true; e.group.traverse((o) => { if (o.isMesh) o.castShadow = false; }); }

  // ---------------------------------------------------------------- 들고 나기
  async _in(m) {
    const g = this.game, job = ++this.job; this._reset(); this._shut(); g.dangers.length = 0; g.nav.stop(); g.input.reset(); g.player.attackHeld = false; g.player.vx = g.player.vz = 0; state.area = null; g.areaAcc = 1; closePanels(); g.hud.hideDeath(); g.hud.setInteract(null);
    warmMonsters([DREAMS[m.n].m], true); g.hud.setLeftTab(g.hud.leftTab); g.hud.refreshRun(); g.hud.refreshRide(); this.hud.open(m);
    await new Promise((r) => setTimeout(r, 200)); if (job !== this.job) return;
    try {
      if (this.scene?.n !== m.n) { this._raze(); const { DreamScene } = await import('./scene.js'); if (job !== this.job) return; this.scene = new DreamScene(g.world, m.n); this._veil(); }
      this.scene.setRules(state.run?.has || {}); if (state.run?.ring) this.scene.coil(state.run.ring); g.world.setMood(this.scene.mood, true); g.cam.yaw = Math.PI; g.cam.pitch = 0.3; if (this.scene.has.mugung) this.scene.moonAz = Math.PI;
    } catch (e) { console.error('꿈속을 그리지 못했습니다', e); }
    await frame(); await frame(); if (job !== this.job) return; this._open(1100);
  }
  _out() {
    const g = this.game; this.job++; this._reset(); this._shut(); this.hud.close(); g.dangers.length = 0; g.nav.stop(); g.input.reset(); state.area = null; g.areaAcc = 1; closePanels(); g.hud.hideDeath(); this._raze(); g.world.setMood(null, true); g.hud.setLeftTab(g.hud.leftTab); g.hud.refreshRun(); g.hud.refreshRide(); g.hud.refreshEvents();
    const job = this.job; frame().then(frame).then(() => { if (job === this.job) this._open(800); });
  }
  _reset() { this.fell = null; this.look = 0; this.fakes.clear(); for (const r of this.rushes) r.m.group.removeFromParent(), r.m.dispose?.(); this.rushes.length = 0; this.hud.timer(0); }
  _raze() { if (!this.scene) return; this.scene.dispose(); this.scene = null; this.look = this.still = 0; this.down = this.wasAuto = false; uPaper.value = 0; this.hid.length = 0; for (const e of this.ents.map.values()) this._plump(e); }
  clear() { this.job++; this._reset(); this.lids?.remove(); this.lids = null; this.hud.close(); this._raze(); }

  // 바깥세상을 그리지 않는다: 하늘·땅·물·나무·풀. 그리기 직전에 감추고 그린 뒤 되돌린다
  _veil() { const g = this.game, w = g.world, S = w.scene; this.hid = S.children.filter((o) => o === w.sky || WORLD.has(o.name) || (o.material && o.material === w.waterMat) || o === g.ambient.points || o === g.scatter.smoke?.points); }
  before() { if (!this.scene) return; this.veiled.length = 0; for (const o of this.hid) if (o.visible) { o.visible = false; this.veiled.push(o); } }
  after() { for (const o of this.veiled) o.visible = true; this.veiled.length = 0; }

  // ---------------------------------------------------------------- 매 프레임
  _plump(e) { const s = e.group?.scale; if (e.paper && s) { s.z = e.paper; e.paper = 0; } }
  update(dt) {
    this.uTime.value += dt; if (this.rushes.length) this._rush(dt); const S = this.scene, me = this.ents.me; if (!S || !me) return;
    const g = this.game, { fx } = g, now = serverNow(); S.step(dt, g.world.camera, now);
    // 자동으로 싸우다 쓰러졌으면 일어나서도 자동으로 잇는다
    if (state.me.dead) this.down = true; else if (this.down) { this.down = false; if (this.wasAuto && state.run?.phase === 'fight') g.player.setAuto(true); } else this.wasAuto = state.auto;
    // 종이 몸: 앞뒤로 납작하고 오려 낸 테두리가 희다
    uPaper.value += ((S.has?.glass ? 1 : 0) - uPaper.value) * Math.min(1, dt * 3);
    if (S.has?.glass) for (const e of this.ents.map.values()) if ((e.kind === 'p' || e.kind === 'm') && e.group && !e.model.standIn) { if (!e.paper) e.paper = e.group.scale.z; e.group.scale.z = e.paper * PAPER; }
    const eyes = []; for (const e of this.ents.map.values()) if (e.kind === 'm' && !e.dead) { if (e.fake === undefined && this.fakes.has(e.id)) this._fake(e); if (S.dark > 0.3) eyes.push(e); if (this.stiff(e) && Math.random() < dt * 5) fx.glints(e.x, e.y + e.height * 0.6, e.z, { color: '#ffd0e0', n: 1, rad: e.radius + 0.4, life: 0.6, rise: 0.3 }); }
    this._eyes(eyes, S.dark);
    // 쓰러진 쌍둥이가 누웠던 자리
    if (this.fell && (this.fellT -= dt) <= 0) { const left = (this.fell.until - now) / 1000; this.fellT = left < 5 ? 0.35 : 0.8; fx.ring(this.fell.x, this.fell.z, { rad: 3.4, color: left < 5 ? '#ff7a8a' : '#b89aff', life: 0.7, from: 0.2 }); fx.glints(this.fell.x, groundAt(this.fell.x, this.fell.z) + 0.8, this.fell.z, { color: '#d8c8ff', n: 3, rad: 1.6, life: 1, rise: 1.4 }); }
    // 말린 이불 속: 숨이 막힌다
    if (S.ring && state.run?.phase === 'fight') { const over = Math.hypot(me.x - S.group.position.x, me.z - S.group.position.z) - S.radius(now); this.hud.choke(over > 0.2 && !me.dead); if (over > 0.2 && Math.random() < dt * 9) fx.smoke(me.x, me.y + 1, me.z, { color: '#4a2f78', n: 1, size: 1.1 }); } else this.hud.choke(false);
    if (S.has?.ice && !me.dead) { const v = Math.hypot(g.player.vx, g.player.vz); if (v > 3 && Math.random() < dt * v * 1.4) fx.glints(me.x, me.y + 0.08, me.z, { color: '#d8f6ff', n: 1, rad: 0.3, life: 0.5, rise: 0.4 }); }
    this.hud.tick(now);
  }
  // 캄캄한 꿈: 멀리 있는 우두머리는 두 눈만 보인다
  _eyes(list, dark) {
    const S = this.scene; if (!this.eyeP || this.eyeP.parent !== S.group) {
      if (!list.length) return; const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(24), 3)); geo.setAttribute('aA', new THREE.BufferAttribute(new Float32Array(8), 1));
      const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { uH: { value: 800 } }, vertexShader: 'attribute float aA; uniform float uH; varying float vA; void main(){ vA = aA; vec4 m = modelViewMatrix * vec4(position, 1.0); gl_PointSize = clamp(uH * 1.15 / -m.z, 10.0, 70.0); gl_Position = projectionMatrix * m; }', fragmentShader: 'varying float vA; void main(){ vec2 q = (gl_PointCoord - 0.5) * vec2(1.0, 1.9); float r = length(q); gl_FragColor = vec4(mix(vec3(1.0, 0.35, 0.12), vec3(1.0, 0.92, 0.6), smoothstep(0.2, 0.05, r)), vA * (smoothstep(0.24, 0.14, r) + 0.3 * smoothstep(0.5, 0.1, r))); }' });
      this.eyeP = new THREE.Points(geo, mat); this.eyeP.frustumCulled = false; this.eyeP.renderOrder = 902; S.group.add(this.eyeP); S.own.push(geo, mat);
    }
    const P = this.eyeP.geometry.attributes.position, A = this.eyeP.geometry.attributes.aA, c = this.game.world.camera.position, o = S.group.position; this.eyeP.material.uniforms.uH.value = innerHeight;
    for (let i = 0; i < 4; i++) { const e = list[i], d = e ? Math.hypot(e.x - c.x, e.z - c.z) : 0, v = e && (e.model.eyesI !== undefined && e.model.bones ? e.model.bones[e.model.eyesI].getWorldPosition(_v) : _v.set(e.x + Math.sin(e.r) * e.radius * 0.7, e.y + e.height * 0.8, e.z + Math.cos(e.r) * e.radius * 0.7)), a = e ? dark * Math.max(0, Math.min(1, (d - this.game.cam.curDist - 3.5) / 3)) * (Math.sin(S.t * 0.9 + i) > 0.985 ? 0 : 1) : 0, w = e ? 0.12 + e.radius * 0.13 : 0, fx = e ? Math.sin(e.r) : 0, fz = e ? Math.cos(e.r) : 0; for (const s of [0, 1]) { const q = i * 2 + s, k = s ? w : -w; if (e) P.setXYZ(q, v.x - o.x + fx * 0.25 + fz * k, v.y - o.y, v.z - o.z + fz * 0.25 - fx * k); A.setX(q, a); } }
    P.needsUpdate = A.needsUpdate = true;
  }
  grade() { this.scene?.grade(this.game.world, this.game.cam.curDist); }

  // ---------------------------------------------------------------- 쇠동이의 넋: 간파하면 달려들어 들이받는다(꿈쇠 장비 세 벌)
  rush(ent, m) {
    const to = this.ents.get(m.to), y = Math.max(groundAt(m.x, m.z), 0); if (!ent) return;
    // 넋이라도 조각보 색이 또렷한 채로 온다: 내가 먹인 만큼 자란 모습, 키는 늘 사람보다 크다
    const c = createCalf(ent.isMe ? growOf(state.hunt.fed) : 2), size = 2.7 / c.height, r = to ? Math.atan2(to.x - m.x, to.z - m.z) : ent.r, side = 1.5, x = m.x + Math.cos(r) * side - Math.sin(r) * 1.2, z = m.z - Math.sin(r) * side - Math.cos(r) * 1.2;
    c.group.position.set(x, y, z); c.group.rotation.y = r; c.group.scale.setScalar(0.01); this.game.world.scene.add(c.group); c.play('ram', 0.5);
    this.rushes.push({ m: c, size, to, x, z, tx: to?.x ?? m.x + Math.sin(r) * 6, tz: to?.z ?? m.z + Math.cos(r) * 6, t: 0, puff: 0, y }); this.game.sfx.play('calfRun');
    this.game.fx.smoke(x, y + 0.9, z, { color: '#d8ccff', n: 10, size: 1.3 }); this.game.fx.ring(x, z, { rad: 2.4, color: '#b8a0ff', life: 0.35 });
  }
  _rush(dt) {
    const { fx, sfx, cam } = this.game, RUN = 0.42, END = 0.92, C = ['#ff8a5a', '#ffd23a', '#7a5ae0', '#5ab8ff', '#ff8fb8'];
    this.rushes = this.rushes.filter((q) => {
      const was = q.t; q.t += dt; if (q.to && !q.to.dead) { q.tx = q.to.x; q.tz = q.to.z; }
      const k = Math.min(1, q.t / RUN), e = k * k * (1.6 - 0.6 * k), dx = q.tx - q.x, dz = q.tz - q.z, L = Math.hypot(dx, dz) || 1, stop = Math.max(0, L - (q.to?.radius || 0.6) - 1) / L, G = q.m.group.position, ux = dx / L, uz = dz / L, b = q.t - RUN;
      if (b < 0) {
        G.set(q.x + dx * e * stop, q.y + Math.abs(Math.sin(q.t * 22)) * 0.2, q.z + dz * e * stop); q.m.group.rotation.y = Math.atan2(dx, dz);
        if ((q.puff -= dt) <= 0) { q.puff = 0.05; fx.dust(G.x, q.y, G.z, { n: 3, size: 0.6, speed: 1.6 }); fx.glints(G.x - ux, G.y + 1.2, G.z - uz, { color: C[Math.floor(q.t * 20) % 5], n: 3, rad: 0.9, life: 0.6, rise: 0.8 }); }
      } else {
        if (was < RUN) { fx.speedLines(G.x, G.y + 0.6, G.z, ux, uz, { n: 10, color: '#e0d4ff', speed: 20, rad: 1.4 }); fx.burst(q.tx - ux * 0.6, q.y + 1.3, q.tz - uz * 0.6, { rad: CALF.rad * 0.6, color: '#c8b0ff' }); C.forEach((c, i) => fx.ring(q.tx, q.tz, { rad: CALF.rad * (0.5 + i * 0.16), color: c, life: 0.3 + i * 0.06 })); sfx.play('calfHit'); cam.addShake(0.26); }
        G.set(G.x - ux * dt * 4, q.y + Math.max(0, Math.sin(Math.min(1, b / 0.4) * Math.PI)) * 1.1, G.z - uz * dt * 4);
        if (was < END - 0.12 && q.t >= END - 0.12) fx.smoke(G.x, G.y + 0.9, G.z, { color: '#d8ccff', n: 12, size: 1.3 });
      }
      const pop = Math.min(1, q.t / 0.1), s = q.size * (1 + Math.sin(pop * Math.PI) * 0.25) * pop * Math.min(1, Math.max(0.01, (END - q.t) / 0.1)); q.m.group.scale.setScalar(Math.max(0.01, s)); q.m.update(dt);
      if (q.t < END) return true; q.m.group.removeFromParent(); q.m.dispose?.(); return false;
    });
  }
}

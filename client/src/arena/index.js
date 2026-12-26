// 비무 대회를 화면에 잇는다: 구경꾼, 소개하는 카메라, 심판의 외침과 추임새, 판과 판 사이의 연출. 승부는 모두 서버(server/game/bimu.js)가 가린다
//   위쪽 막대와 소개 글은 ui/bimuhud.js, 비무 창과 결과는 ui/p_bimu.js
import * as THREE from 'three';
import { BIMU, HEUNG, CHEERS, JUDGE } from '@shared/bimu.js';
import { RING, RING_GATE, standOf, ringDist } from '@shared/ring.js';
import { angleDiff } from '@shared/noise.js';
import { ST_STEALTH } from '@shared/protocol.js';
import { state, events, serverNow } from '../state.js';
import { closePanels, openPanel } from '../ui/panels.js';
import { h } from '../ui/dom.js';
import { mark } from '../ui/marks.js';
import { BimuHud } from '../ui/bimuhud.js';
import { buzz } from '../impact.js';
import { Crowd } from './crowd.js';

const PI = Math.PI, _v = new THREE.Vector3(), pick = (a) => a[Math.floor(Math.random() * a.length)];
const FIVE = ['#ff6a4a', '#ffd23a', '#ffffff', '#4ab8ff', '#5ad88a'];
const SEE = 130;           // 구경꾼을 그리는 거리

// 발밑의 고리: 누가 붉은 쪽이고 누가 푸른 쪽인지 싸우는 가운데에도 한눈에 보이게. 바라보는 쪽으로 뾰족하다
function foot(scene, color) {
  const s = new THREE.Shape(); s.absarc(0, 0, 0.74, 0, PI * 2); const hole = new THREE.Path(); hole.absarc(0, 0, 0.6, 0, PI * 2, true); s.holes.push(hole);
  const tip = new THREE.Shape([new THREE.Vector2(-0.2, -0.8), new THREE.Vector2(0.2, -0.8), new THREE.Vector2(0, -1.12)]);
  const g = new THREE.ShapeGeometry([s, tip], 28); g.rotateX(-PI / 2);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide })); m.visible = false; m.renderOrder = 2; scene.add(m); return m;
}

export class Arena {
  constructor(game) {
    this.game = game; this.crowd = new Crowd(game.world.scene); this.shouts = []; this.t = 0; this.shot = null; this.job = 0; this.focus = { x: RING.x, z: RING.z }; this.seen = null;
    this.hud = new BimuHud(game); this.feet = ['#ff4a34', '#2f8cff'].map((c) => foot(game.world.scene, c));
    events.on('bimu', (m) => this._msg(m));
    events.on('welcome', () => this.clear());
  }
  get run() { return state.run?.bimu ? state.run : null; }
  // 겨루어도 되는 때가 아니면 손발을 묶는다
  get locked() { const r = this.run; return !!r && r.phase !== 'fight'; }
  get foe() { const r = this.run; return r ? this.game.ents.get(r.ids[r.i ^ 1]) : null; }
  get judge() { return this.game.ents.get('npc:' + BIMU.npc); }
  _body(i) { const r = this.run; return r && this.game.ents.get(r.ids[i]); }

  // ---------------------------------------------------------------- 휘장: 붉은 천과 푸른 천이 맞닿았다가 갈라진다
  _shut(ms = 210) {
    this.cloth?.remove(); const el = (this.cloth = h('div', { class: 'bm-cloth' }, h('i'), h('i'), h('b', { html: mark('g_bimu') }))); document.body.append(el); this.game.sfx.play('bimuDrum');
    [...el.children].forEach((e, i) => e.animate(i < 2 ? [{ transform: `translateX(${i ? 104 : -104}%)` }, { transform: 'none' }] : [{ transform: 'translate(-50%,-50%) scale(1.7)', opacity: 0 }, { transform: 'translate(-50%,-50%)', opacity: 1 }], { duration: ms, easing: 'cubic-bezier(.3,.1,.2,1)', fill: 'backwards' }));
  }
  _part(ms = 520) {
    const el = this.cloth; this.cloth = null; if (!el) return;
    [...el.children].forEach((e, i) => e.animate(i < 2 ? [{ transform: 'none' }, { transform: `translateX(${i ? 104 : -104}%)` }] : [{ transform: 'translate(-50%,-50%)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(1.5)', opacity: 0 }], { duration: i < 2 ? ms : ms * 0.5, easing: 'cubic-bezier(.6,0,.4,1)', fill: 'forwards' }));
    setTimeout(() => el.remove(), ms + 40);
  }
  _calm() { const g = this.game; g.dangers.length = 0; g.nav.stop(); g.input.reset(); g.player.attackHeld = false; g.player.buffer = null; g.player.vx = g.player.vz = 0; if (state.auto) g.player.setAuto(false); state.area = null; g.areaAcc = 1; }

  // ---------------------------------------------------------------- 서버의 말
  _msg(m) {
    const g = this.game, { sfx, cam, fx } = g, E = g.ents, me = E.me;
    this.hud.on(m);
    if (m.s === 'in') return this._in(m);
    if (m.s === 'end') return this._out(m);
    const r = this.run; if (!r || !me) return;
    if (m.s === 'round') {
      this.job++; this.shot = null; this._stand(); g.brush.close(); const me2 = standOf(r.i); cam.free = null; cam.camera.fov = cam.fovBase; cam.camera.updateProjectionMatrix(); cam.initialized = false; cam.yaw = me2[2]; cam.pitch = 0.3; cam.dist = 5; me.r = me2[2];
      sfx.play('bimuJing'); this.crowd.roar(0.7, 1.4); sfx.play('bimuRoar', { gain: 0.6 }); this.drumAt = 1.5; this.vWas = 0; this.quiet = 0;
    } else if (m.s === 'go') {
      this.judge?.model.play?.('cheer', 0.9); sfx.play('bimuJing', { rate: 1.25 }); sfx.play('bimuDrum'); cam.punch(5); cam.addShake(0.12); buzz(24); this.crowd.roar(0.85, 1.2);
      for (const i of [0, 1]) { const e = this._body(i); if (e) fx.ring(e.x, e.z, { rad: 2.6, color: i ? '#6aa8ff' : '#ff7a5a', life: 0.45 }); }
    } else if (m.s === 'h') {
      const sum = m.v[0] + m.v[1]; if (sum < this.vWas - 0.5 && sum < 70 && r.phase === 'fight') { if ((this.quiet = (this.quiet || 0) + 1) === 5 || this.quiet % 22 === 0) this.shout('cold', 1); } else if (sum > this.vWas) this.quiet = 0; this.vWas = sum;
    } else if (m.s === 'cry') this._cry(m, r);
    else if (m.s === 'up') this._up(m, r);
  }

  async _in(m) {
    const g = this.game, job = ++this.job; this._calm(); closePanels(); g.riding.off?.(); this._shut(); this.crowd.fill = 1; this.warm = true; this.hud.open(m); this.introAt = m.at;
    g.hud.setLeftTab(g.hud.leftTab); g.hud.refreshRun(); g.hud.refreshRide(); g.hud.setInteract(null);
    this._intro(m); await new Promise((r) => setTimeout(r, 430)); if (job !== this.job) return this._part(); this._part(560); this.crowd.roar(0.6, 1.8); g.sfx.play('bimuRoar', { gain: 0.5 });
  }
  _out(m) {
    const g = this.game, job = ++this.job; this._calm(); if (!this.cloth) this._shut(170); this._stand(); this.shot = null; if (g.cam.free) g.cam.pitch = 0.3; g.cam.free = null; g.cam.camera.fov = g.cam.fovBase; g.cam.camera.updateProjectionMatrix(); g.cam.initialized = false;
    this.hud.close(); this.crowd.fill = 0.42; this.crowd.base = 0; this._hush(); g.hud.hideDeath(); g.hud.setLeftTab(g.hud.leftTab); g.hud.refreshAll?.(true); closePanels(); this.shutAt = this.liftAt = 0;
    setTimeout(() => { this._part(480); if (job === this.job && m.res) openPanel('bimuEnd', m); }, 260);
  }
  clear() { this.job++; this.shot = null; this.shutAt = this.liftAt = 0; this._hush(); this.cloth?.remove(); this.cloth = null; this.hud.close(); this.hud.queue(null); this.crowd.fill = 0.42; this.crowd.base = 0; if (this.game.cam.free && this.mine) this.game.cam.free = null; this.mine = false; }

  // 쓰러졌던 이를 일으켜 세운다
  _stand() { for (const e of this.downed || []) { e.model?.setDead?.(false); e.model?.stop?.(); } this.downed = []; for (const i of [0, 1]) { const e = this._body(i); if (e?.model?.emoting) e.model.stop(); } }

  // ---------------------------------------------------------------- 소개: 상대의 얼굴, 내 얼굴, 마주 선 두 사람
  _intro() {
    const r = this.run, g = this.game, t0 = 0.35;
    const face = (e, i, off, side, d) => { const s = standOf(i), x = e?.x ?? s[0], z = e?.z ?? s[1], y = (e?.y ?? RING.h) + (e?.height || 1.75) * 0.74, a = (e?.r ?? s[2]) + off; return { x: x + Math.cos(a) * side, y, z: z - Math.sin(a) * side, yaw: a + PI, pitch: 0.03, dist: d, fov: 34 }; };
    const k = Math.min(0.62, 0.3 * g.world.camera.aspect);
    this._film([
      [2.55 - t0, (u) => face(this.foe, r.i ^ 1, 0.5 - u * 0.24, k, 3.1 - u * 0.45), () => { this.foe?.model.emote?.('point'); if (r.foe.hi) this.speak(this.foe, r.foe.hi, 2.6); }],
      [1.35, (u) => face(g.ents.me, r.i, -0.5 + u * 0.24, -k, 3 - u * 0.4), () => g.ents.me?.model.emote?.('flex')],
      [9, (u) => ({ x: RING.x, y: RING.h + 1.5, z: RING.z, yaw: RING_GATE + PI + 0.34 - u * 1.6, pitch: 0.1, dist: 13.4 - u * 9, fov: 44 }), () => { g.sfx.play('bimuDrum'); g.cam.addShake(0.1); for (const e of [g.ents.me, this.foe]) if (e?.model?.emoting) e.model.stop(); }],
    ], t0);
  }
  // 컷을 이어 붙인다. [길이, (0..1) → 카메라, 시작할 때]
  _film(cuts, wait = 0) { this.shot = { cuts, i: -1, t: -wait }; this._roll(0); }
  _roll(dt) {
    const S = this.shot, cam = this.game.cam; if (!S) return; S.t += dt;
    if (S.i < 0 || (S.t >= S.cuts[S.i][0] && S.cuts[S.i + 1])) { if (S.i >= 0) S.t -= S.cuts[S.i][0]; S.i++; S.cuts[S.i][2]?.(); S.cut = true; }
    const [len, fn] = S.cuts[S.i], F = fn(Math.max(0, Math.min(1, S.t / len))); if (!F) return;
    cam.free = F; this.mine = true;
    if (S.cut) { S.cut = false; cam.yaw = F.yaw; cam.pitch = F.pitch; cam.dist = F.dist; cam.tx = F.x; cam.ty = F.y; cam.tz = F.z; if (F.fov) { cam.camera.fov = F.fov; cam.camera.updateProjectionMatrix(); cam._fovOn = true; } }
  }

  // ---------------------------------------------------------------- 싸움 도중
  _cry(m, r) {
    const g = this.game, { sfx, fx, cam } = g, e = g.ents.get(m.id), mine = m.id === state.me.id;
    if (m.k === 'low') { this.shout('low', 1); this.crowd.roar(0.6, 1.6); sfx.play('bimuRoar', { gain: 0.45 }); return; }
    if (m.k !== 'hot') { this.shout(m.k, m.k === 'ult' ? 2 : 1); this.crowd.roar(m.k === 'ult' ? 0.8 : 0.62, 1.1); sfx.play('bimuRoar', { gain: m.k === 'ult' ? 0.7 : 0.5 }); return; }
    r.hot = r.hot.slice(); r.hot[r.ids.indexOf(m.id)] = m.until; this.shout('hot', 3); this.crowd.roar(1, HEUNG.sec); sfx.play('bimuHeung'); if (mine) { cam.punch(4); buzz(40, true); }
    if (e) { FIVE.forEach((c, i) => g.ents.later(i * 0.07, () => fx.ring(e.x, e.z, { rad: 1.8 + i * 0.7, color: c, life: 0.55 }))); fx.glints(e.x, e.y + 1.2, e.z, { color: '#ffd23a', n: 18, rad: 1.2, life: 1, rise: 2.4 }); }
  }
  // 상대의 기술이 덮칠 자리를 바닥에 비춘다. 보고 피할 수 있게
  warn(ent, def, x, z, yaw, d) {
    if (!this.run || def.basic || def.swap !== undefined || !def.hits.length) return; const H = def.hits.filter((o) => o.t >= 0.24), big = H.reduce((a, b) => ((b.rad || b.range || 0) > (a?.rad || a?.range || 0) ? b : a), null); if (!big) return;
    const o = H[0], on = def.aim === 'ground' && d !== undefined, cx = on ? x + Math.sin(yaw) * d : x + (def.move && !def.move.blink ? Math.sin(yaw) * def.move.dist : 0), cz = on ? z + Math.cos(yaw) * d : z + (def.move && !def.move.blink ? Math.cos(yaw) * def.move.dist : 0);
    const s = o.shape === 'proj' ? { shape: 'rect', len: Math.min(o.range, 24), wid: o.rad * 2 } : big.shape === o.shape ? big : o; this.game.fx.telegraph(s, o.shape === 'circle' ? cx : x, o.shape === 'circle' ? cz : z, yaw, o.t, '#ff4a34', def.ult ? 0.95 : 0.6);
  }
  _up(m, r) {
    const g = this.game, { sfx, fx, cam } = g, won = m.win === state.me.id, w = g.ents.get(m.win), l = r.ids.filter((id) => id !== m.win).map((id) => g.ents.get(id))[0], job = ++this.job; this._calm();
    this.say(m.why === 'time' ? JUDGE.time : JUDGE.up, 2.2); sfx.play('bimuJing'); this.crowd.roar(1, m.over ? 4.4 : 2.4); sfx.play('bimuRoar', { gain: 1 }); this.shout('ko', 3); this.crowd.base = 0.3;
    if (m.why === 'ko' && l) { this.downed = [l]; l.model.setDead?.(true); fx.dust(l.x, l.y, l.z, { n: 10, size: 0.8, speed: 3 }); g.slow(0.6, 0.28, true); cam.punch(-5); cam.addShake(0.22); buzz(60, true); sfx.hit?.('crit', { gain: 0.8 }); }
    if (m.over) this.shutAt = serverNow() + (m.why === 'left' ? 1900 : BIMU.over * 1000 - 260);
    // 이긴 사람을 비춘다
    if (w) setTimeout(() => {
      if (job !== this.job || !this.run) return; const a0 = w.r, tall = w.height || 1.75; if (m.over) w.model.emote?.('cheer'); else w.model.play?.('p_hip', 2.4); if (m.line && this.foe) this.speak(this.foe, m.line, 3);
      // 쓰러진 이가 앞을 가리지 않고, 모래판 밖으로 나가지 않는 쪽에서 찍는다
      const D = 4.3, best = [0.5, -0.5, 0.95, -0.95, 1.4, -1.4].map((o) => { const a = a0 + PI + o, x = w.x - Math.sin(a) * D, z = w.z - Math.cos(a) * D, gap = l ? Math.abs(angleDiff(Math.atan2(l.x - w.x, l.z - w.z), a + PI)) : 9; return [o, (gap < 0.85 ? 4 : 0) + Math.max(0, ringDist(x, z) - 14) * 2 + Math.abs(o)]; }).sort((p, q) => p[1] - q[1])[0][0], turn = -Math.sign(best) * 0.3;
      this._film([[m.over ? 3.6 : 2.5, (u) => ({ x: w.x, y: w.y + tall * 0.64, z: w.z, yaw: a0 + PI + best + u * turn, pitch: 0.02 + u * 0.05, dist: D - 0.4 + u * 0.8, fov: 42 })]]);
      if (m.over) this._party(w, won);
    }, m.why === 'ko' ? 1050 : 750);
  }
  // 이긴 사람 위로 오색 종이가 쏟아진다
  _party(e, won) { const { fx, sfx } = this.game; if (won) sfx.play('fanfare'); for (let i = 0; i < 16; i++) this.game.ents.later(i * 0.16, () => fx.puffs(e.x + (Math.random() - 0.5) * 5, e.y + 5.2 + Math.random(), e.z + (Math.random() - 0.5) * 5, { color: FIVE[i % 5], color2: FIVE[(i + 2) % 5], n: 5, speed: 1.2, size: 0.13, life: 2.2, up: -2.4, rad: 1.3, opq: 1, alpha: 1, grow: 1, drag: 0.5 })); }

  // ---------------------------------------------------------------- 말풍선과 추임새
  say(text, sec = 2) { this.speak(this.judge, text, sec); }
  speak(ent, text, sec) { if (ent) this.game.ents.say(ent, text, sec); }
  shout(kind, n = 1) {
    const cam = this.game.world.camera.position, used = new Set(this.shouts.map((s) => s.seat)), lines = [...CHEERS[kind]];
    for (let i = 0; i < n && lines.length && this.shouts.length < 5; i++) {
      const seat = this.crowd.pick(cam, used); if (!seat) return; used.add(seat); const el = h('div', { class: 'bm-shout' + (kind === 'cold' ? ' cold' : kind === 'hot' || kind === 'ko' ? ' big' : ''), style: { '--sc': pick(['#ffe27a', '#ffffff', '#ffc4a8', '#bfe8ff']) } }, lines.splice(Math.floor(Math.random() * lines.length), 1)[0]);
      document.getElementById('plates').append(el); this.shouts.push({ el, seat, t: -i * 0.14, dur: kind === 'cold' ? 2.4 : 1.7, tilt: (Math.random() - 0.5) * 16 });
    }
  }
  _hush() { for (const s of this.shouts) s.el.remove(); this.shouts.length = 0; }
  _drawShouts(dt) {
    this.shouts = this.shouts.filter((s) => {
      s.t += dt; if (s.t >= s.dur) { s.el.remove(); return false; }
      _v.set(s.seat.x, s.seat.y + 1.7 + Math.max(0, s.t) * 0.35, s.seat.z).project(this.game.world.camera); const on = s.t >= 0 && _v.z < 1 && Math.abs(_v.x) < 1.02 && Math.abs(_v.y) < 1; s.el.style.display = on ? '' : 'none'; if (!on) return true;
      const pop = Math.min(1, s.t / 0.16), sc = 0.4 + 0.6 * pop + Math.sin(pop * PI) * 0.3, x = Math.max(56, Math.min(innerWidth - 56, (_v.x * 0.5 + 0.5) * innerWidth)), y = Math.max(74, (-_v.y * 0.5 + 0.5) * innerHeight);
      s.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%,-100%) rotate(${s.tilt.toFixed(1)}deg) scale(${sc.toFixed(3)})`; s.el.style.opacity = Math.min(1, (s.dur - s.t) / 0.3); return true;
    });
  }

  // ---------------------------------------------------------------- 매 프레임
  update(dt) {
    const g = this.game, me = g.ents.me; if (!me) return; const r = this.run, now = serverNow(), far = ringDist(me.x, me.z), near = far < SEE && !g.dream.on && !state.room;
    this.t += dt; this.feet.forEach((f, i) => { const e = r && r.phase !== 'intro' && !this.shot && this._body(i); f.visible = !!e && !(e.st & ST_STEALTH && e !== me); if (e) { f.position.set(e.x, RING.h + 0.06, e.z); f.rotation.y = e.r; f.scale.setScalar(r.hot[i] > now ? 1.12 + Math.sin(this.t * 14) * 0.08 : 1); } });
    // 눈길: 겨루는 두 사람의 가운데. 비무가 없으면 모래판에 올라온 사람
    const a = r && this._body(0), b = r && this._body(1), f = this.focus; if (a && b) { f.x = (a.x + b.x) / 2; f.z = (a.z + b.z) / 2; } else if (far < RING.r) { f.x = me.x; f.z = me.z; } else { f.x = RING.x; f.z = RING.z; }
    if (r?.phase === 'fight') this.crowd.base = Math.max(r.hot[0] > now || r.hot[1] > now ? 0.95 : 0, 0.05 + Math.max(...r.v) / 100 * 0.4); else if (r?.phase !== 'over' && r?.phase !== 'between') this.crowd.base = 0;
    this.crowd.update(dt, near, g.world.quality, f);
    if (this.shouts.length) this._drawShouts(dt);
    this.hud.tick(now);
    if (!r) return;
    if (this.shot) this._roll(dt);
    if (this.shutAt && now >= this.shutAt) { this.shutAt = 0; this._shut(230); this.liftAt = now + 7000; }
    if (this.liftAt && now >= this.liftAt) { this.liftAt = 0; if (this.cloth) this._part(); }   // 끝났다는 말이 오지 않아도 막은 걷힌다
    // 판을 여는 북: 점점 잦아진다
    if (r.phase === 'ready') { const left = (r.at - now) / 1000; if (left < this.drumAt && left > 0.05) { this.drumAt -= Math.max(0.12, left * 0.2); g.sfx.play('bimuDrum', { gain: 0.45 + 0.35 * (1 - left / 1.6), rate: 1.1 }); } }
    // 흥바람이 부는 이의 둘레
    for (const i of [0, 1]) { const e = this._body(i); if (e && r.hot[i] > now && Math.random() < dt * 14) { const c = pick(FIVE), q = this.t * 5 + i * PI; g.fx.glints(e.x + Math.sin(q) * 0.9, e.y + 0.3 + Math.random() * 1.4, e.z + Math.cos(q) * 0.9, { color: c, n: 2, rad: 0.25, life: 0.6, rise: 1.5 }); } }
    if (r.phase === 'fight') this._follow(dt);
  }
  // 손으로 돌리지 않는 동안에는 상대가 화면에서 벗어나지 않게 천천히 돌아본다
  _follow(dt) {
    const g = this.game, me = g.ents.me, e = this.foe, cam = g.cam; if (!e || cam.free || performance.now() - (cam.turnedAt || 0) < 900) return;
    const dx = e.x - me.x, dz = e.z - me.z, d = Math.hypot(dx, dz); if (d < 0.8) return; const off = angleDiff(Math.atan2(dx, dz), cam.yaw), ab = Math.abs(off), slack = 0.2; if (ab < slack) return;
    cam.yaw += Math.sign(off) * (ab - slack) * Math.min(1, dt * (d < 2.5 ? 1.2 : 2.8));
  }
}

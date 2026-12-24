// 남은 발자취를 세계에 그린다: 비치는 넋의 모습, 다가가면 뜨는 이름과 남긴 말, 달랜 뒤의 사연과 하늘로 오르는 나비.
//   글과 규칙은 shared/trace.js, 서버는 server/game/trace.js
import * as THREE from 'three';
import './ui/trace.css';
import { WANDERERS, WANDERER_BY_ID, WORDS, SOUL, wanderersFor } from '@shared/trace.js';
import { MONSTERS } from '@shared/monsters.js';
import { landNo } from '@shared/world.js';
import { dayKey } from '@shared/daily.js';
import { josa } from '@shared/josa.js';
import { state, events, serverNow } from './state.js';
import { net } from './net.js';
import { createCharacter } from './models/character.js';
import { strHash } from './models/util.js';
import { reskin } from './models/ghost.js';
import { groundAt } from './engine/terrain.js';
import { placeBubble } from './ui/bubble.js';
import { h } from './ui/dom.js';
import { Wisps } from './nm/wisps.js';
import { ShadowShow } from './ui/shadow.js';

const PI = Math.PI, SEE = SOUL.see, BODY = 34, LINE = 3.7, _v = new THREE.Vector3();
const COL = { real: ['#6fc8ff', '#eafcff'], wan: ['#8fb8ff', '#fff4d8'] };
const ago = (ms) => (ms < 90e3 ? '방금' : ms < 3600e3 ? `${Math.round(ms / 60e3)}분 전` : ms < 86400e3 ? `${Math.round(ms / 3600e3)}시간 전` : `${Math.floor(ms / 86400e3)}일 전`);

// 하늘로 오르는 나비
let wingTex = null;
function wing() {
  if (wingTex) return wingTex; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const P = new Path2D('M6 66C10 20 58 2 104 10c18 4 20 26 6 40C96 62 60 66 40 68c26 2 48 14 50 32 0 18-22 24-40 12C28 100 8 88 6 66z'), a = g.createRadialGradient(20, 66, 4, 60, 60, 80); a.addColorStop(0, '#ffffff'); a.addColorStop(0.4, '#d8f4ff'); a.addColorStop(0.8, '#6fc0ff'); a.addColorStop(1, '#3a6ad8');
  g.shadowColor = '#9fe0ff'; g.shadowBlur = 8; g.fillStyle = a; g.fill(P); g.shadowBlur = 0; g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.85)'; g.stroke(P); g.lineWidth = 1.6; g.strokeStyle = 'rgba(40,90,190,.55)';
  for (const [x, y] of [[100, 18], [108, 40], [84, 58], [82, 104], [56, 108]]) { g.beginPath(); g.moveTo(8, 66); g.quadraticCurveTo(46, (y + 66) / 2 - 6, x, y); g.stroke(); } g.fillStyle = '#ffffff'; for (const [x, y, r] of [[92, 26, 5], [99, 42, 3.5], [76, 98, 4]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  wingTex = new THREE.CanvasTexture(c); wingTex.colorSpace = THREE.SRGBColorSpace; return wingTex;
}
class Butterfly {
  constructor(scene, x, y, z, tint = '#ffffff', size = 0.34) {
    this.scene = scene; this.g = new THREE.Group(); this.t = 0; this.o = [x, y, z]; this.a = Math.random() * 6; this.w = [];
    const geo = new THREE.PlaneGeometry(size, size); geo.translate(size * 0.48, 0, 0); this.mat = new THREE.MeshBasicMaterial({ map: wing(), transparent: true, side: THREE.DoubleSide, depthWrite: false, color: tint, toneMapped: false });
    for (const s of [1, -1]) { const p = new THREE.Group(), m = new THREE.Mesh(geo, this.mat); m.rotation.x = -Math.PI / 2; m.renderOrder = 5; p.scale.x = s; p.add(m); this.w.push(p); this.g.add(p); } this.geo = geo; scene.add(this.g);
  }
  update(dt, fx) {
    this.t += dt; const t = this.t, k = Math.min(1, t / 6.5), r = 0.25 + t * 0.32, a = this.a + t * 1.5, y = this.o[1] + t * 0.42 + t * t * 0.13 + Math.sin(t * 5) * 0.06, px = this.g.position.x, pz = this.g.position.z;
    this.g.position.set(this.o[0] + Math.cos(a) * r, y, this.o[2] + Math.sin(a) * r); this.g.rotation.set(0.5, Math.atan2(this.g.position.x - px, this.g.position.z - pz), 0); const f = Math.sin(t * 17) * 0.85 + 0.25; this.w[0].rotation.z = f; this.w[1].rotation.z = -f;
    this.mat.opacity = Math.min(1, t * 2) * (1 - Math.max(0, k - 0.72) / 0.28); this.mote = (this.mote || 0) - dt; if (this.mote < 0 && k < 0.9) { this.mote = 0.11; fx.glints(this.g.position.x, y - 0.05, this.g.position.z, { color: '#cfefff', n: 1, rad: 0.1, life: 0.8, size: 0.2, rise: -0.3 }); }
    return k < 1;
  }
  dispose() { this.scene.remove(this.g); this.geo.dispose(); this.mat.dispose(); }
}

export class Trace {
  constructor(game) {
    this.game = game; this.near = new Map(); this.flies = []; this.uTime = { value: 0 }; this.scan = 0; this.tell = null; this.wisps = null; this.cap = null; this.t = 0;
    net.on('tr', (m) => this._msg(m)); net.on('gather', (m) => { if (m.s === 'cancel' && this.busy) { this.busy = null; this._cine(null); } });
  }
  // 지금 이 사람에게 보이는 넋들
  all() {
    const me = state.me; if (!me || state.run || state.room) return []; const day = dayKey(serverNow());
    if (this._k !== day + me.lv + state.tr.w.length + '|' + state.tr.d.length) { this._k = day + me.lv + state.tr.w.length + '|' + state.tr.d.length; this._wan = wanderersFor(state.tr, me.lv, day, state.charId); }
    return [...state.souls.values(), ...this._wan];
  }
  mine(s) { return s.n === state.me?.name; }
  // 가장 가까운 달랠 수 있는 넋(길 안내). 같은 뭍만
  goal() {
    const me = state.me, L = landNo(me.z); let best = null, bd = Infinity;
    for (const s of this.all()) { if (this.mine(s) || landNo(s.z) !== L || (this.near.get(s.id)?.gone)) continue; const d = Math.hypot(s.x - me.x, s.z - me.z) * (s.story && !state.tr.w.includes(s.id) ? 0.6 : 1); if (d < bd) { bd = d; best = s; } }
    return best && { type: 'point', x: best.x, z: best.z, r: 1.7, label: best.story ? '나그네의 넋' : `${best.n}님의 넋`, area: '' };
  }

  _msg(m) {
    const g = this.game;
    if (m.s === 'init') { state.tr = m.tr; state.souls = new Map(m.souls.map((s) => [s.id, s])); this._k = ''; }
    else if (m.s === 'add') { state.souls.set(m.soul.id, m.soul); if (m.me === state.me?.id) events.emit('mySoul', m.soul); }
    else if (m.s === 'words') { const s = state.souls.get(m.id); if (s) s.w = m.w; }
    else if (m.s === 'del') { const n = this.near.get(m.id); if (n && !n.gone && !this.tell) this._part(n); state.souls.delete(m.id); }
    else if (m.s === 'start') { const n = this.near.get(m.id); this.busy = m.id; if (n) { n.calm = 0.01; g.sfx.play('soulNear'); this._cine(n); } }
    else if (m.s === 'done') this._done(m);
    else if (m.s === 'fly') { const n = [...this.near.values()].find((q) => Math.hypot(q.s.x - m.x, q.s.z - m.z) < 0.6); if (m.real && !n) this._fly(m.x, m.z); }
    else if (m.s === 'eased') g.sfx.play('soul');
    else if (m.s === 'tale') (this.stage ||= new ShadowShow(g)).open(m.tale, m.gift);
    events.emit('tr', m);
  }
  get showing() { return !!this.stage?.on; }
  soothe(id) { const s = state.souls.get(id) || WANDERER_BY_ID[id], me = this.game.ents.me; if (!s) return; me.r = Math.atan2(s.x - me.x, s.z - me.z); net.send({ t: 'tr', a: 'soothe', id }); }
  interact(ent) {
    if (this.tell || state.run || state.room || ent.beast) return null; let best = null, bd = SOUL.r;
    for (const n of this.near.values()) { if (n.gone || this.mine(n.s)) continue; const d = Math.hypot(n.s.x - ent.x, n.s.z - ent.z); if (d < bd) { bd = d; best = n; } }
    return best && { type: 'soul', key: best.s.id, label: '달래기', icon: 'hand' };
  }

  // 곁에 앉은 두 사람을 옆에서 바라보는 장면. 그동안 화면의 단추들은 비켜선다
  _cine(n) {
    const g = this.game, me = g.ents.me; document.body.classList.toggle('soul-scene', !!n);
    if (!n) { if (this.cine) { this.cine = null; g.cam.talk(null); if (me?.model?.action?.name === 'e_sit') me.model.stop(); } return; }
    const s = n.s, a = Math.atan2(s.x - me.x, s.z - me.z), side = Math.sin(a + PI / 2 - g.cam.yaw) < 0 ? 1 : -1, yaw = a + (side * PI) / 2 + side * 0.28, D = 4.9, mx = (s.x + me.x) / 2, mz = (s.z + me.z) / 2, y = Math.max(n.y, g.ents.floorOf(me)) + 0.62;
    this.cine = { id: s.id, x: me.x, z: me.z, hp: me.hp }; g.cam.talk({ x: mx, y, z: mz, yaw, pitch: 0.1, dist: D, fov: 34 });
  }
  // 다 달랬다: 처음 듣는 사연이면 끝까지 듣고, 아니면 인사만 하고 떠난다
  _done(m) {
    const g = this.game, s = WANDERER_BY_ID[m.id] || state.souls.get(m.id), n = this.near.get(m.id); state.tr = m.tr; this.busy = null;
    g.hud.onLoot({ items: m.items, gold: m.gold, xp: m.xp }); g.sfx.play('soul');
    const lines = m.fresh ? [...s.story, s.bye] : [s?.bye || '고맙습니다. 이제 좀 쉬어야겠습니다.'];
    if (this.tell) this._finish(); if (this.cine) g.ents.me.model.play('e_sit', 99, { loop: true });
    this.tell = { n, lines, i: -1, t: LINE, who: s?.who || `${m.who}의 넋`, fresh: m.fresh, count: m.tr.w.length }; if (n) n.hold = true;
  }
  _next() {
    const T = this.tell; T.i++; T.t = 0; const last = T.i === T.lines.length - 1;
    if (T.i >= T.lines.length) return this._finish();
    if (last && T.n) this._part(T.n);
    if (!this.cap) { this.cap = h('div', { id: 'trace-cap', onclick: () => this.tell && this._next() }); this.game.uiRoot.appendChild(this.cap); }
    this.cap.replaceChildren(h('small', null, T.who), h('p', { class: last ? 'bye' : '' }, T.lines[T.i]), ...(T.lines.length > 1 ? [h('span', null, T.lines.map((_, i) => h('i', { class: i <= T.i ? 'on' : '' })))] : [])); this.cap.classList.remove('off');
  }
  _finish() {
    const T = this.tell; if (!T) return; this.tell = null; this._cine(null); if (T.n && !T.n.gone) this._part(T.n); const c = this.cap; this.cap = null; if (c) { c.classList.add('off'); setTimeout(() => c.remove(), 500); }
    if (T.fresh) this.game.hud.toast(`나그네의 사연 ${T.count} / ${WANDERERS.length}. 이야기꾼의 책에서 다시 볼 수 있습니다.`, 'good');
  }
  _part(n) { if (n.gone) return; n.gone = 0.001; n.hold = false; this._fly(n.s.x, n.s.z, n.y + 1.2); this.game.sfx.play('soul'); }
  _fly(x, z, y = groundAt(x, z) + 1.1) { this.flies.push(new Butterfly(this.game.world.scene, x, y, z, '#ffffff')); this.game.fx.pillar(x, z, { color: '#a8e4ff', rad: 0.7, height: 7, life: 1.5 }); this.game.fx.glints(x, y, z, { color: '#d8f4ff', n: 22, rad: 0.7, life: 1.6, size: 0.3, rise: 1.5 }); }

  _add(s) {
    const wan = !!s.story, y = groundAt(s.x, s.z), n = { s, y, m: null, a: 0, t: Math.random() * 9, gone: 0, el: null, calm: 0, r: wan ? strHash(s.id) % 628 / 100 : strHash(s.n) % 628 / 100 };
    this.near.set(s.id, n); return n;
  }
  _body(n) {
    const s = n.s, wan = !!s.story; let m; try { m = createCharacter(wan ? { npcLook: s.look, seed: strHash(s.id) } : { classId: s.c, seed: strHash(s.n) }); } catch (e) { console.error('넋 모습 실패', e); n.dud = true; return; }
    m.setOutline(false); n.mats = reskin(m, 'soul', this.uTime, ...(wan ? COL.wan : COL.real)); n.m = m; m.group.position.set(s.x, n.y + 0.14, s.z); m.group.rotation.y = n.r; for (const q of n.mats) { q.uniforms.uH.value = m.height; q.uniforms.uY.value = n.y; } m.setMove(0); if (!wan) m.play('e_sit', 1e6, { loop: true }); this.game.world.scene.add(m.group);
  }
  _drop(n) { if (n.m) { this.game.world.scene.remove(n.m.group); for (const q of n.mats) q.dispose(); n.m.dispose(); } n.el?.remove(); this.near.delete(n.s.id); }
  _label(n) {
    const s = n.s; if (s.story) return h('div', { class: 'soul-say wan' }, h('b', null, s.who), h('small', null, state.tr.w.includes(s.id) ? '사연을 들은 넋' : '할 말이 있는 듯합니다'));
    return h('div', { class: 'soul-say' }, h('q', null, WORDS[s.w]), h('b', null, `${s.n}`, h('i', null, `레벨 ${s.lv}`)), h('small', null, `${s.by ? josa(MONSTERS[s.by].name, '에게').replace(/에게에게$/, '에게') + ' ' : ''}쓰러짐 · ${ago(serverNow() - s.at)}`));
  }

  update(dt) {
    const g = this.game, me = g.ents.me; if (!me || !state.me) return; this.uTime.value = (this.uTime.value + dt) % 600; this.t += dt;
    this.scan -= dt;
    if (this.scan <= 0) {
      this.scan = 0.4; const list = this.all(), ids = new Set();
      for (const s of list) if (Math.hypot(s.x - me.x, s.z - me.z) < SEE) { ids.add(s.id); if (!this.near.has(s.id)) this._add(s); }
      for (const n of [...this.near.values()]) if (!n.gone && !n.hold && !ids.has(n.s.id)) this._drop(n); else if ((n.gone || n.hold) && Math.hypot(n.s.x - me.x, n.s.z - me.z) > SEE + 30) this._drop(n);
      if (this.cine && (Math.hypot(this.cine.x - me.x, this.cine.z - me.z) > 1.2 || me.hp < this.cine.hp - 1 || state.me.dead)) { if (this.tell) this._finish(); else this._cine(null); }
      if (this.tell?.n && Math.hypot(this.tell.n.s.x - me.x, this.tell.n.s.z - me.z) > 16) this._finish();
      // 몸은 가까운 넷까지만
      const want = [...this.near.values()].map((n) => [Math.hypot(n.s.x - me.x, n.s.z - me.z), n]).sort((a, b) => a[0] - b[0]);
      want.forEach(([d, n], i) => { if (d < BODY && i < 4) { if (!n.m && !n.dud && !n.gone) { this._body(n); } } else if (n.m && d > BODY + 6 && !n.hold && !n.gone) { g.world.scene.remove(n.m.group); for (const q of n.mats) q.dispose(); n.m.dispose(); n.m = null; } });
    }
    if (this.tell) { this.tell.t += dt; if (this.tell.t >= LINE + (this.tell.i >= 0 ? this.tell.lines[this.tell.i].length * 0.028 : 0)) this._next(); }
    this.flies = this.flies.filter((f) => f.update(dt, g.fx) || (f.dispose(), false));
    const cam = g.world.camera, W = this.near.size ? (this.wisps ||= new Wisps(g.world.scene)) : this.wisps; W?.begin(); const said = [];
    for (const n of this.near.values()) n.d = Math.hypot(n.s.x - me.x, n.s.z - me.z);
    for (const n of [...this.near.values()].sort((p, q) => p.d - q.d)) {
      n.t += dt; const d = n.d, day = 1 - Math.min(1, Math.max(0, (g.world.night ?? 0))), show = d < SEE - 6 ? 1 : 0;
      n.a += ((n.gone ? 1 : this.cine && this.cine.id !== n.s.id ? 0 : show) - n.a) * Math.min(1, dt * 1.6); if (n.gone) { n.gone += dt / 2.2; if (n.gone >= 1) { this._drop(n); continue; } }
      if (this.busy === n.s.id) n.calm = Math.min(1, n.calm + dt / 2.6); else if (!n.hold) n.calm = Math.max(0, n.calm - dt);
      if (n.m) {
        const m = n.m; m.group.position.y = n.y + 0.12 + Math.sin(n.t * 1.1) * 0.05 + n.gone * 0.5; if (d < 9 && !n.gone) { const want = Math.atan2(me.x - n.s.x, me.z - n.s.z); let q = want - m.group.rotation.y; q = Math.atan2(Math.sin(q), Math.cos(q)); m.group.rotation.y += q * Math.min(1, dt * 1.8); } m.update(dt);
        for (const u of n.mats) { u.uniforms.uA.value = n.a * (0.86 + n.calm * 0.14); u.uniforms.uTop.value = n.gone; u.uniforms.uB.value = 0.44 + day * 0.32; u.uniforms.uY.value = m.group.position.y - 0.12; }
      }
      const k = n.a * (1 - n.gone); if (W && d < SEE) { const wan = !!n.s.story, y = n.y + (n.m ? 2.05 : 1.2); for (let i = 0; i < (n.m ? 3 : 1); i++) { const a = n.t * (0.7 + i * 0.13) + i * 2.1, r = n.m ? 0.62 + 0.1 * Math.sin(n.t + i) : 0.15; W.add(n.s.x + Math.cos(a) * r, y - i * 0.45 + Math.sin(n.t * 1.7 + i) * 0.12, n.s.z + Math.sin(a) * r, i ? 0.8 : 1.5, k * (0.55 + (1 - day) * 0.35) * (i ? 0.6 : 1), wan ? 1 : 0, (n.r + i * 0.31) % 1); } }
      // 이름과 남긴 말
      const say = d < 11 && !n.gone && !said.some((q) => Math.hypot(q.x - n.s.x, q.z - n.s.z) < 4.5);      // 넋이 모여 있으면 가까운 하나만 말한다
      if (say) said.push(n.s);
      if (say && !state.me.dead && !g.photo.on && !g.tale.on && !g.nm.on) { if (!n.el) { n.el = this._label(n); n.w = n.s.w; g.ents.platesEl.appendChild(n.el); } if (n.w !== n.s.w) { n.el.remove(); n.el = null; } else { _v.set(n.s.x, n.y + (n.m ? (n.s.story ? n.m.height : 1.15) + 0.42 : 1.7), n.s.z).project(cam); placeBubble(n.el, _v); } } else if (n.el) { n.el.remove(); n.el = null; }
    }
    const r = g.world.renderer; W?.end(dt, r.domElement.height, cam.fov);
  }
  clear() { for (const n of [...this.near.values()]) this._drop(n); for (const f of this.flies) f.dispose(); this.flies = []; this.tell = null; this.busy = null; this._cine(null); this.cap?.remove(); this.cap = null; this.stage?.close(); if (this.wisps) { this.wisps.begin(); this.wisps.end(0, 1, 50); } state.souls = new Map(); this.scan = 0; }
}

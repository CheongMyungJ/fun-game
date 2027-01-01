// 귀문(shared/gwimun.js, server/game/gwimun.js)의 화면: 보랏빛 안개로 두른 싸움터, 저승 쪽으로 열린 검은 대문, 정예가 남기는 넋불, 왼쪽 위 상자
// 승패는 서버가 정한다. 여기서는 그린다
import * as THREE from 'three';
import './ui/gwimun.css';
import { GWI, gwiName, FLAMES, FLAME } from '@shared/gwimun.js';
import { VENUE_BY_ID } from '@shared/gogae.js';
import { CURSES } from '@shared/curses.js';
import { MONSTERS } from '@shared/monsters.js';
import { warmMonsters } from './models/bank.js';
import { createStructure } from './models/structures.js';
import { Builder, glowMaterial } from './models/util.js';
import { groundAt } from './engine/terrain.js';
import { STAR_DAY } from './engine/titlescene.js';
import { ring, fogWall } from './gogae.js';
import { josa } from '@shared/josa.js';
import { mark } from './ui/marks.js';
import { closePanels, openPanel } from './ui/panels.js';
import { state, serverNow } from './state.js';
import { buzz } from './impact.js';

const { sin, cos, min, max, PI } = Math, TAU = PI * 2, GATE = PI, FOG = { a: '#1c1038', b: '#8a5ae0' }, SKY = { k: 'clear', v: 0 };

// 문 안의 소용돌이
function swirl() {
  const U = { t: { value: 0 }, k: { value: 0 }, hot: { value: 0 } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(6.1, 4.5), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: U, vertexShader: 'varying vec2 q; void main(){ q = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float t, k, hot; varying vec2 q; void main(){ vec2 p = q * vec2(1.25, 1.0); float r = length(p), a = atan(p.y, p.x), s = sin(a * 3.0 + r * 9.0 - t * 2.6) * 0.5 + 0.5, w = sin(a * 5.0 - r * 14.0 + t * 3.8) * 0.5 + 0.5;
      vec3 deep = vec3(0.07, 0.02, 0.16), mid = mix(vec3(0.44, 0.2, 0.86), vec3(0.9, 0.2, 0.3), hot), hi = mix(vec3(0.86, 0.72, 1.0), vec3(1.0, 0.8, 0.6), hot);
      float b = smoothstep(0.5, 0.95, s) * smoothstep(0.08, 0.5, r), c = smoothstep(0.34, 0.0, r + 0.05 * sin(t * 3.0)); vec3 col = mix(deep, mid, b * 0.8 + w * 0.22); col = mix(col, hi, smoothstep(0.88, 1.0, s) * 0.7 * smoothstep(0.1, 0.6, r)); col = mix(col, vec3(0.02, 0.0, 0.05), c); float e = smoothstep(1.0, 0.9, abs(q.x)) * smoothstep(1.0, 0.92, abs(q.y)); gl_FragColor = vec4(col, k * e); }` }));
  m.U = U; return m;
}
// 넋불: 떠다니는 불꽃 하나와 닿을 자리
const F = [[0.001, -0.5], [0.24, -0.4], [0.38, -0.14], [0.39, 0.1], [0.3, 0.36], [0.16, 0.66], [0.05, 0.96], [0.001, 1.08]];
function flameMesh(k) {
  const D = FLAMES[k], g = new THREE.Group(), G = new Builder(), R = new Builder(); G.lathe(F, 16, D.c, { color2: D.c2 }); G.lathe(F.map(([r, y]) => [r * 0.55, y * 0.58 - 0.08]), 12, '#ffffff', { pos: [0, 0, 0.17], color2: D.c2 });
  for (const s of [1, -1]) G.orb(0.05, '#1c1430', { pos: [s * 0.12, -0.02, 0.4], scale: [1, 1.5, 0.6] }, 8, 6);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; R.box(0.1, 0.03, 0.44, D.c, { pos: [sin(a) * FLAME.rad * 0.9, 0.06, cos(a) * FLAME.rad * 0.9], rot: [0, a + PI / 2, 0], color2: D.c2 }); }
  const mat = glowMaterial(), body = new THREE.Mesh(G.build(), mat), rim = new THREE.Mesh(R.build(), mat); g.add(body, rim); g.body = body; g.rim = rim; return g;
}

export class Gwimun {
  constructor(game) { this.game = game; this.v = null; this.set = null; this.flames = new Map(); this.job = 0; this.t = 0; }
  get on_() { return !!state.run?.gwi; }
  get day() { return this.on_ && this.v && this.v.land < 2 ? STAR_DAY : null; }
  get sky() { return this.on_ && this.v ? SKY : null; }

  on(m) { const f = this['_on_' + m.s]; if (f) f.call(this, m); }
  _halt() { const g = this.game; g.dangers.length = 0; g.nav.stop(); g.input.reset(); g.player.attackHeld = false; g.player.vx = g.player.vz = 0; g.player.autoAnchor = null; }
  _on_in(m) {
    const g = this.game; this.job++; this._halt(); closePanels(); state.area = null; g.areaAcc = 1; warmMonsters([m.lord, ...m.kinds], true); this._dropFlames(); this._stage(m.v); g.cam.yaw = PI; g.cam.pitch = 0.3; g.cam.initialized = false;
    g.sfx.play('bimuJing'); const cu = Object.keys(m.cu || {}); g.hud.center(`귀문 ${gwiName(m.k)}`, cu.length ? `이번 주의 저주: ${cu.map((id) => CURSES[id].name).join(', ')}` : '문이 열리면 요괴를 쓰러뜨려 넋을 모으세요', '');
  }
  _on_soul(m) { if (!this._poured) { this._poured = true; this.game.sfx.play('drumLow'); this._gust(); } }
  _on_wake(m) {
    const g = this.game, p = this.gate?.at; g.dangers.length = 0; this._hot = 1; g.sfx.play('horn'); g.cam.addShake(0.35); buzz([40, 50, 80], true); g.hud.center(MONSTERS[m.lord].name, '넋이 가득 찼습니다. 문지기가 깨어납니다', 'red');
    if (p) { g.fx.pillar(p.x, p.z + 1, { color: '#b06aff', rad: 2.6, height: 10, life: 1.4 }); g.fx.puffs(p.x, p.y + 1.5, p.z + 1, { color: '#2a1050', color2: '#8a5ae0', n: 22, speed: 5, size: 1.8, life: 1.1 }); }
  }
  _on_lord() { this.game.sfx.play('roar'); const c = this.v; if (c) this.game.fx.ring(c.x, c.z - 8, { rad: 6, color: '#b06aff', life: 0.7 }); }
  _on_flame(m) {
    if (this.flames.has(m.no) || !this.set) return; const f = flameMesh(m.k); f.position.set(m.x, groundAt(m.x, m.z), m.z); f.until = m.until; f.k = m.k; this.game.world.scene.add(f); this.flames.set(m.no, f);
    this.game.fx.glints(m.x, f.position.y + 1, m.z, { color: FLAMES[m.k].c2, n: 8, rad: 0.7 }); this.game.sfx.play('soulNear');
    if (!this._told) { this._told = true; this.game.hud.tip('넋불', '정예가 쓰러진 자리에 넋불이 남습니다. 닿으면 함께 싸우는 모두가 잠시 강해집니다.', 7000); }
  }
  _on_gone(m) {
    const f = this.flames.get(m.no), D = FLAMES[m.k], g = this.game; if (f) { this._drop(f); this.flames.delete(m.no); } if (!m.by) return;
    const e = g.ents.get(m.by) || g.ents.me; if (e) { g.fx.pillar(e.x, e.z, { color: D.c, rad: 1.2, height: 6, life: 0.8 }); g.fx.glints(e.x, e.y + 1.1, e.z, { color: D.c2, n: 14, rad: 1, life: 0.9, rise: 2 }); } g.sfx.play('boon'); g.hud.toast(`${D.name}: ${D.line}`, 'good');
  }
  _on_fall(m) { if (m.id !== state.me.id) this.game.hud.toast(`${this.game.ents.get(m.id)?.name || '동료'} 님이 쓰러졌습니다. 남은 시간 ${m.cut}초 줄어듦`, 'warn'); }
  _done(m, wait) { const job = this.job; this._dropFlames(); this.game.dangers.length = 0; this.game.hud.hideDeath(); if (state.auto) this.game.player.setAuto(false); setTimeout(() => { if (job === this.job && state.run?.gwi && state.run.phase === 'over') { this.game.input.reset(); openPanel('gwimunEnd', m); } }, wait); }
  _on_won(m) {
    const g = this.game, me = g.ents.me; this._hot = 0; this._shut = 1; g.sfx.play('fanfare'); g.hud.center(`${josa(gwiName(m.k), '을')} 닫았습니다`, `${Math.floor(m.sec / 60)}분 ${Math.floor(m.sec % 60)}초 · ${m.jump}단 위까지 열렸습니다`, 'gold');
    if (me) { g.fx.ring(me.x, me.z, { rad: 8, color: '#ffcf6a', life: 0.8 }); g.fx.glints(me.x, me.y + 1.2, me.z, { color: '#ffe2a0', n: 18, rad: 1.4, life: 1.2, rise: 2 }); } this._done(m, 2100);
  }
  _on_lost(m) { this.game.sfx.play('fail'); this.game.hud.center('문을 닫지 못했습니다', m.hp ? `문지기의 체력이 ${m.hp}% 남았습니다` : `넋을 ${m.soul}% 모았습니다`, 'red'); this._done(m, 1700); }
  _on_end() { const g = this.game; this.job++; this._halt(); this._strike(); state.area = null; g.areaAcc = 1; }
  _gust() { const p = this.gate?.at; if (p) this.game.fx.puffs(p.x, p.y + 1.4, p.z + 1.4, { color: '#2a1050', color2: '#8a5ae0', n: 16, speed: 3.4, size: 1.5, life: 0.9 }); }

  // ---------------------------------------------------------------- 자리 꾸미기
  _stage(id) {
    const v = VENUE_BY_ID[id]; this._poured = false; this._hot = this._shut = 0; if (this.v === v && this.set) return; this._strike(); this.v = v; const { world } = this.game;
    try {
      const g = (this.set = new THREE.Group()), R = (this.ring = ring(v, false)), W = (this.fog = fogWall(v, FOG)), x = v.x + sin(GATE) * (GWI.R + 3), z = v.z + cos(GATE) * (GWI.R + 3), y = groundAt(x, z), D = createStructure('gwimun'), P = swirl();
      D.position.set(x, y - 0.1, z); P.position.set(0, 2.72, -0.05); P.renderOrder = 3; D.add(P); g.add(R, W, D); this.gate = { D, P, at: { x, y, z } }; world.scene.add(g);
      world.lights.setGroup('gwimun', [...R.lamps, ...[1, -1].map((s) => ({ x: x + s * 3.95, y: y + 4, z: z + 0.75, s: 1.3, i: 0.7 }))]);
    } catch (e) { console.error('귀문을 꾸미지 못했습니다', e); }
  }
  _drop(f) { f.removeFromParent(); f.body.geometry.dispose(); f.rim.geometry.dispose(); }
  _dropFlames() { for (const f of this.flames.values()) this._drop(f); this.flames.clear(); }
  _strike() {
    this._dropFlames(); this.v = null; if (!this.set) return; this.set.removeFromParent();
    for (const m of [...(this.ring?.own || []), ...(this.fog?.children || []), ...(this.gate ? [this.gate.P] : [])]) { m.geometry.dispose(); if (m.material.isShaderMaterial) m.material.dispose(); } this.set = this.ring = this.fog = this.gate = null; this.game.world.lights.setGroup('gwimun', []);
  }
  clear() { this.job++; this._strike(); }

  // ---------------------------------------------------------------- 왼쪽 위 상자
  draw(r, box) {
    if (box.dataset.k !== 'gwi') { box.dataset.k = 'gwi'; box.style.removeProperty('--rc'); box.innerHTML = '<div class="run-top"><b></b><span class="run-time"></span><button class="run-quit">나가기</button></div><div class="run-what"></div><div class="gwm-soul"><i></i><em></em></div><div class="gwm-cu"></div>'; }
    const [top, what, bar, cu] = box.children, boss = r.step !== 'soul'; top.children[0].textContent = `귀문 ${gwiName(r.k)}`;
    what.textContent = r.phase === 'ready' ? '곧 문이 열립니다' : r.phase === 'over' ? (r.won ? '문을 닫았습니다' : '문을 닫지 못했습니다') : boss ? `문지기 ${josa(MONSTERS[r.lord].name, '을')} 쓰러뜨리세요` : '요괴를 쓰러뜨려 넋을 모으세요';
    bar.classList.toggle('hidden', r.phase === 'over' || boss); bar.children[0].style.width = r.soul + '%'; bar.children[1].textContent = `넋 ${Math.floor(r.soul)}%`;
    cu.innerHTML = Object.keys(r.cu).map((id) => `<span>${mark('cu_' + id)}${CURSES[id].name}</span>`).join('') + (r.falls ? `<u>쓰러짐 ${r.falls}</u>` : '');
  }
  update(dt) {
    if (!this.set) return; this.t += dt; if (this.fog) { this.fog.U.t.value += dt; const k = this.fog.U.k; k.value += (1 - k.value) * min(1, dt * 1.4); }
    if (this.gate) { const U = this.gate.P.U; U.t.value += dt * (1 + (this._hot || 0) * 1.6); U.k.value += ((this._shut ? 0 : 1) - U.k.value) * min(1, dt * 1.8); U.hot.value += ((this._hot || 0) - U.hot.value) * min(1, dt * 2); }
    const now = serverNow(); for (const f of this.flames.values()) { const left = (f.until - now) / 1000; f.body.position.y = 1.15 + sin(this.t * 2.6 + f.position.x) * 0.16; f.body.rotation.y = this.game.cam.yaw + PI + sin(this.t * 1.7) * 0.3; f.rim.rotation.y += dt * 0.7; f.scale.setScalar(left < 5 ? max(0.55, 0.8 + 0.2 * sin(now / 90)) : 1); }
  }
}

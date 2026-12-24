// 부적의 연출: 그은 무늬가 종이 부적이 되어 날아가고, 무늬마다 다른 도술이 일어난다. 붓을 든 이의 손끝과 여우의 홀리기도 여기서 그린다.
import * as THREE from 'three';
import { PATTERNS, CHAINS, guide } from '@shared/talisman.js';
import { SECRET_BY_ID } from '@shared/forms.js';
import { groundAt } from './engine/terrain.js';
import { SH, fxColor as C } from './engine/fx.js';
import { TAL_PAL } from './combatfx.js';
import { buzz } from './impact.js';

const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a), WHITE = new THREE.Color('#ffffff');
const land = (x, z) => Math.max(groundAt(x, z), 0);
const CHAIN = Object.fromEntries(Object.values(CHAINS).map((c) => [c.id, c]));
const SIZE = [0, 0.85, 1, 1.18, 1.4];      // 잘 그릴수록 크게 보인다

// ---------------------------------------------------------------- 종이 부적
// 노란 종이에 붉은 물감으로 무늬를 찍는다. 화면(그리는 창)과 하늘을 나는 부적이 같은 그림을 쓴다
const sheets = new Map();
export function paperCanvas(id) {
  if (sheets.has(id)) return sheets.get(id);
  const W = 128, H = 224, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d'), bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#ffe9a6'); bg.addColorStop(0.55, '#f8d271'); bg.addColorStop(1, '#eebd52');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(${i % 2 ? '255,248,214' : '170,112,30'},0.13)`; g.lineWidth = rnd(0.5, 1.4); g.beginPath(); const x = rnd(0, W), y = rnd(0, H); g.moveTo(x, y); g.lineTo(x + rnd(-22, 22), y + rnd(-6, 6)); g.stroke(); }      // 한지의 결
  g.strokeStyle = '#d23a22'; g.lineWidth = 4; g.strokeRect(8, 8, W - 16, H - 16); g.lineWidth = 1.6; g.strokeRect(14, 14, W - 28, H - 28);
  g.fillStyle = '#d23a22'; g.lineCap = g.lineJoin = 'round';
  // 위: 구름 머리, 아래: 물결 두 줄
  g.lineWidth = 4; g.beginPath(); g.moveTo(38, 46); g.bezierCurveTo(30, 28, 54, 24, 56, 38); g.bezierCurveTo(58, 24, 74, 24, 73, 38); g.bezierCurveTo(76, 24, 98, 28, 90, 46); g.stroke();
  for (const y of [182, 196]) { g.beginPath(); for (let i = 0; i <= 24; i++) { const x = 28 + i * 3; g[i ? 'lineTo' : 'moveTo'](x, y + Math.sin(i * 0.78) * 4); } g.stroke(); }
  const pts = guide(id, 80), S = 78, ox = (W - S) / 2, oy = 72;
  const line = (w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](ox + x * S, oy + y * S)); g.stroke(); };
  line(15, 'rgba(255,120,70,0.25)'); line(10, '#c92a16'); line(3, 'rgba(255,150,110,0.55)');
  sheets.set(id, cv);
  return cv;
}
const sheetTex = new Map();
export function paperMesh(id) {
  let t = sheetTex.get(id);
  if (!t) { t = new THREE.CanvasTexture(paperCanvas(id)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; sheetTex.set(id, t); }
  const m = new THREE.Mesh(paperMesh.geo ||= new THREE.PlaneGeometry(0.56, 0.98), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide, fog: false, transparent: true }));
  m.renderOrder = 7; return m;
}

// 몸을 감싸는 달빛
function moonShell() {
  return new THREE.Mesh(moonShell.geo ||= new THREE.SphereGeometry(1, 24, 16), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uA: { value: 1 } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vP = position; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform float uT; uniform float uA; varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){ float f = 1.0 - abs(dot(normalize(vN), normalize(vV))); float rim = smoothstep(0.55, 0.98, f); float band = smoothstep(0.86, 1.0, sin(vP.y * 9.0 - uT * 2.4 + sin(vP.x * 4.0 + uT) * 0.8));
        float a = (rim * 0.75 + band * 0.12 + 0.03) * uA; gl_FragColor = vec4(mix(vec3(1.0, 0.86, 0.46), vec3(1.0, 0.99, 0.9), rim), a); }`,
  }));
}
// 둥글게 밀려 나가는 물마루
function tideRing() {
  const g = tideRing.geo ||= (() => {
    const N = 128, H = 6, pos = [], uv = [], idx = [];
    for (let i = 0; i <= N; i++) for (let j = 0; j <= H; j++) { const a = i / N * TAU; pos.push(Math.sin(a), j / H, Math.cos(a)); uv.push(i / N, j / H); }
    for (let i = 0; i < N; i++) for (let j = 0; j < H; j++) { const a = i * (H + 1) + j, b = a + H + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.setIndex(idx); return q;
  })();
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uR: { value: 1 }, uH: { value: 1 }, uA: { value: 1 }, uT: { value: 0 }, uLo: { value: new THREE.Color() }, uHi: { value: new THREE.Color() } },
    vertexShader: `uniform float uR; uniform float uH; uniform float uT; varying vec2 vUv; varying float vW;
      void main(){ float a = uv.x * 6.28318, w = 0.82 + 0.13 * sin(a * 5.0 + uT * 4.0) + 0.06 * sin(a * 11.0 - uT * 6.0); vW = w; vUv = uv; float y = uv.y; float r = uR + 0.62 * uH * (0.9 * sin(y * 2.4) * y - y * 0.25);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x * r, y * uH * w, position.z * r, 1.0); }`,
    fragmentShader: `uniform float uA; uniform float uT; uniform vec3 uLo; uniform vec3 uHi; varying vec2 vUv; varying float vW;
      void main(){ float a = vUv.x * 6.28318; float s = smoothstep(0.35, 0.6, sin(a * 24.0 + vUv.y * 5.0 + uT * 6.0) * 0.5 + 0.5); float lace = 0.09 * sin(a * 31.0 + uT * 7.0) + 0.06 * sin(a * 53.0 - uT * 9.0); float foam = smoothstep(0.74, 0.8, vUv.y + lace); float hole = foam * smoothstep(0.25, 0.7, sin(a * 40.0 + vUv.y * 26.0 - uT * 5.0) * sin(a * 23.0 - vUv.y * 17.0));
        vec3 c = mix(uLo, uHi, smoothstep(0.1, 0.75, vUv.y) * 0.8 + s * 0.16); c = mix(c, vec3(0.95, 1.0, 1.0), foam * (1.0 - hole * 0.8)); float tip = 1.0 - smoothstep(0.9, 1.0, vUv.y + lace * 0.9); gl_FragColor = vec4(c, uA * (0.4 + 0.45 * vUv.y + foam * 0.15) * tip); }`,
  }));
  m.frustumCulled = false; m.renderOrder = 5; return m;
}

// 돌개바람의 깔때기: 아래가 좁고 위로 갈수록 벌어지는 통에 비스듬히 감긴 바람결
function funnelMesh() {
  const g = funnelMesh.geo ||= new THREE.CylinderGeometry(1, 1, 1, 44, 18, true).translate(0, 0.5, 0);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uA: { value: 1 }, uR: { value: 1 }, uH: { value: 1 }, uK: { value: 1 }, uLo: { value: new THREE.Color() }, uHi: { value: new THREE.Color() }, uTop: { value: new THREE.Color() } },
    vertexShader: `uniform float uT; uniform float uR; uniform float uH; uniform float uK; varying vec2 vUv; varying float vF;
      void main(){ float y = uv.y, r = uR * uK * (0.13 + 0.3 * y + 0.62 * y * y * y); r *= 1.0 + 0.07 * sin(y * 17.0 - uT * 11.0); vec2 sway = vec2(sin(uT * 3.1 + y * 3.4), cos(uT * 2.6 + y * 2.9)) * 0.13 * uR * y;
        vec4 mv = modelViewMatrix * vec4(position.x * r + sway.x, y * uH, position.z * r + sway.y, 1.0); vUv = uv; vF = abs(dot(normalize(normalMatrix * normal), normalize(-mv.xyz))); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uT; uniform float uA; uniform vec3 uLo; uniform vec3 uHi; uniform vec3 uTop; varying vec2 vUv; varying float vF;
      void main(){ float a = vUv.x * 6.28318, y = vUv.y; float n = sin(a * 2.0 + y * 13.0 - uT * 15.0) + 0.6 * sin(a * 3.0 + y * 23.0 - uT * 21.0 + 1.3) + 0.45 * sin(a * 5.0 - y * 9.0 - uT * 12.0);
        float s = smoothstep(0.35, 0.55, n), w = smoothstep(1.05, 1.2, n); vec3 c = mix(mix(uLo, uTop, y * 0.6), uHi, s); c = mix(c, vec3(1.0), w * 0.85);
        float edge = smoothstep(0.0, 0.08, y) * (1.0 - smoothstep(0.78, 1.0, y + 0.07 * n)); float body = 0.2 + 0.24 * (1.0 - vF) + 0.44 * s + 0.24 * w; gl_FragColor = vec4(c, uA * edge * body); }`,
  }));
  m.frustumCulled = false; m.renderOrder = 5; return m;
}
// 떠오르는 보름달. 방아 찧는 토끼가 비친다
function moonFace() {
  let t = moonFace.map;
  if (!t) {
    const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'), G = g.createRadialGradient(S / 2, S / 2, S * 0.3, S / 2, S / 2, S * 0.5);
    G.addColorStop(0, 'rgba(255,236,160,0.75)'); G.addColorStop(1, 'rgba(255,226,130,0)'); g.fillStyle = G; g.fillRect(0, 0, S, S);
    const m = g.createLinearGradient(0, 50, 0, 206); m.addColorStop(0, '#fffdf0'); m.addColorStop(1, '#ffe9a8'); g.fillStyle = m; g.beginPath(); g.arc(128, 128, 80, 0, TAU); g.fill();
    g.fillStyle = '#d9b068'; const E = (x, y, a, b, r = 0) => { g.beginPath(); g.ellipse(x, y, a, b, r, 0, TAU); g.fill(); };
    E(103, 150, 21, 25, 0.25); E(116, 117, 14, 12.5, 0.3); E(104, 89, 5.6, 19, -0.28); E(118, 86, 5.6, 19, 0.06); E(82, 167, 7, 7); E(121, 139, 15, 5.5, -0.6);      // 토끼
    g.lineWidth = 6; g.lineCap = 'round'; g.strokeStyle = '#d9b068'; g.beginPath(); g.moveTo(126, 118); g.lineTo(159, 146); g.stroke(); g.lineWidth = 12; g.beginPath(); g.moveTo(154, 139); g.lineTo(162, 152); g.stroke();      // 절굿공이
    g.beginPath(); g.moveTo(146, 158); g.lineTo(184, 158); g.quadraticCurveTo(180, 172, 170, 175); g.lineTo(176, 186); g.lineTo(154, 186); g.lineTo(160, 175); g.quadraticCurveTo(150, 172, 146, 158); g.fill();      // 절구
    t = moonFace.map = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false, color: '#ece2cc' })); s.renderOrder = 6; return s;
}

export class TalFx {
  constructor(game) { this.game = game; }
  _far(x, z) { const me = this.game.ents.me; return me ? Math.hypot(x - me.x, z - me.z) : 0; }
  _play(name, x, z, o) { const d = this._far(x, z); if (d < 40) this.game.sfx.play(name, { ...o, gain: (o?.gain ?? 1) * (d < 10 ? 1 : 1 - (d - 10) / 34) }); }
  _shake(x, z, v) { const d = this._far(x, z); if (d < 26) this.game.cam.addShake(v * (1 - d / 30)); }

  // 부적 한 장: 손에서 떠올라 휘돌다가 → 자리로 날아가 붙는다. to 는 [x,y,z] 또는 () => [x,y,z]
  paper(id, from, to, { dur = 0.4, rise = 0.42, size = 1, spin = 1, arc = 1.1, onEnd } = {}) {
    const { fx, cam } = this.game, m = fx._take('paper:' + id, () => paperMesh(id)), at = typeof to === 'function' ? to : () => to, col = PATTERNS[id].col2;
    let trail = 0; m.material.opacity = 1;
    return fx._add(m, dur, (k, dt) => {
      const T = at(), u = k < rise ? 0 : (k - rise) / (1 - rise), e = u * u * (3 - 2 * u), up = Math.min(1, k / rise);
      const y0 = from[1] + arc * (1 - (1 - up) ** 2);
      m.position.set(from[0] + (T[0] - from[0]) * e, y0 + (T[1] - y0) * e, from[2] + (T[2] - from[2]) * e);
      m.scale.setScalar(size * (0.25 + 0.95 * Math.min(1, k * 4)) * (1 - 0.25 * u));
      m.lookAt(cam.camera.position); m.rotateY((1 - up) * 3.4 * spin); m.rotateZ(Math.sin(k * 9) * 0.14 * spin + u * 0.5 * spin);
      if ((trail -= dt) <= 0) { trail = 0.03; fx.parts.spawn(SH.glint, m.position.x + rnd(-0.2, 0.2), m.position.y + rnd(-0.3, 0.3), m.position.z + rnd(-0.2, 0.2), 0, 0.4, 0, 0.35, 0.36, 0.1, C(col), WHITE, 0, 0, 0, 0.3, rnd(0, 1.5)); }
    }, (e, cut) => { if (!cut) onEnd?.(); });
  }
  // 부적이 타 스러진다
  burn(x, y, z, color, core = '#ffffff') { const { fx } = this.game; fx.flames(x, y - 0.3, z, { n: 5, rad: 0.2, size: 0.5, speed: 1.6, life: 0.35, color, core }); fx.flash(x, y, z, { color, size: 1.8, life: 0.16 }); }

  cast(ent, m) {
    const { fx, ents } = this.game, P = PATTERNS[m.k], ch = CHAIN[m.c], mine = ent.isMe, col = ch?.color || P.color, g = m.g, s = SIZE[g];
    if (mine) { TAL_PAL.main = col; TAL_PAL.core = P.col2; TAL_PAL.edge = P.color; }
    if (this._far(ent.x, ent.z) > 70) return;
    if (!ent.beast) { ent.model.play?.('e_talis', 0.62); }
    const fX = Math.sin(ent.r), fZ = Math.cos(ent.r), hand = [ent.x + fX * 0.55, ent.y + 1.45, ent.z + fZ * 0.55];
    this._play(g === 4 ? 'seal4' : 'seal', ent.x, ent.z);
    fx.ringBB(hand[0], hand[1] + 0.5, hand[2], { color: col, size: 2.6 * s, life: 0.3 }); fx.glints(hand[0], hand[1] + 0.6, hand[2], { color: P.col2, n: 5 + g * 3, rad: 0.6, life: 0.6, rise: 1.6 });
    if (g === 4) { fx.pillar(ent.x, ent.z, { color: P.col2, rad: 0.8, height: 6, life: 0.6 }); if (mine) { this.game.cam.punch(3.5); this.game.slow(0.16, 0.35); buzz([18, 30, 34], true); } } else if (mine) buzz(20, true);
    if (m.at) { this._solve(ent, m, hand, s); return; }
    this[m.k](ent, m, hand, s, ch);
    if (ch && mine) ents.later(0.2, () => this.game.sfx.play('boon'));
  }
  _solve(ent, m, hand, s) {
    const { wilds } = this.game, t = SECRET_BY_ID[m.at], y = land(t.x, t.z), at = wilds.sealAt(t.id) || [t.x, y + 1.5, t.z];
    this.paper(m.k, hand, at, { dur: 0.72, size: 1.15 * s, arc: 1.6, onEnd: () => { this.burn(...at, PATTERNS[m.k].color, PATTERNS[m.k].col2); if (ent.isMe) wilds.solve(t.id); } });
  }

  // ------------------------------------------------------------ 불꽃
  fire(ent, m, hand, s, ch) {
    const { fx, ents } = this.game, { tx, tz, rad } = m, y = land(tx, tz);
    fx.sigil(tx, tz, { rad, color: '#ff5a1e', core: '#ffb866', life: ch ? 3.4 : 2.7 });
    for (let i = 0; i < (m.g >= 3 ? 3 : 1); i++) this.paper('fire', hand, [tx + Math.sin(i * 2.1) * (i ? 1 : 0), y + 1 + i * 0.3, tz + Math.cos(i * 2.1) * (i ? 1 : 0)], { dur: 0.4 + i * 0.03, size: s, spin: i % 2 ? -1 : 1 });
    if (ch) { this.twister(tx, tz, { rad: rad * 0.8, dur: 2.9, delay: 0.38, fire: true, h: 8 * s }); return; }
    ents.later(0.42, () => {
      fx.burst(tx, y + 1, tz, { rad: rad * 0.55 * s, color: '#ff8a3c' }); fx.flames(tx, y + 0.2, tz, { n: 26, rad: rad * 0.72, size: 1.15 * s, speed: 3.2, life: 0.8, color: '#d4300a', core: '#ff7a1e' });
      ents.later(0.07, () => fx.flames(tx, y + 0.5, tz, { n: 14, rad: rad * 0.34, size: 1.3 * s, speed: 4.6, life: 0.6, color: '#f0500e', core: '#ffb03a' }));
      fx.crack(tx, tz, { rad: rad * 0.95, color: '#ff8a3c', life: 2.6 }); fx.ring(tx, tz, { rad: rad * 1.15, color: '#ff9a4a', core: '#fff0c0', life: 0.45 });
      fx.sparks(tx, y + 0.8, tz, { color: '#ffb45a', n: 20, speed: 11, life: 0.6 }); this._play('fire', tx, tz); this._shake(tx, tz, 0.34 * s);
    });
    this._burnField(tx, tz, rad * 0.85, 0.5, 2.1, s);
  }
  // 바닥에 남아 타는 불
  _burnField(x, z, rad, delay, dur, s = 1) {
    const { fx, ents } = this.game;
    ents.later(delay, () => { let acc = 0; fx._add(null, dur, (k, dt) => { acc += dt * 26 * (1 - k * 0.7) * fx.density; while (acc > 1) { acc--; const a = rnd(0, TAU), r = Math.sqrt(Math.random()) * rad, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r; fx.flames(px, land(px, pz) + 0.1, pz, { n: 1, rad: 0.1, size: rnd(0.45, 0.85) * s, speed: 2.2, life: 0.5, color: '#dc3a0c', core: '#ff8c26' }); } }); });
  }
  // 돌개바람. fire: 불바람
  twister(x, z, { rad = 4, dur = 1.5, delay = 0, h = 7, fire = false, color = '#a8f0b8', color2 = '#f0fff4', follow = null }) {
    const { fx, ents } = this.game, cA = C(fire ? '#ff7a2a' : color), cB = C(fire ? '#ffe47a' : color2);
    ents.later(delay, () => {
      const y0 = land(x, z); let t = 0, acc = 0, ring = 0;
      this._play(fire ? 'fire' : 'gale', x, z);
      for (const [q, w] of [[1, 1], [0.62, 1.5]]) {      // 겉바람과 속바람
        const f = fx._take('funnel', funnelMesh), u = f.material.uniforms; u.uLo.value.copy(C(fire ? '#ff4e14' : '#5fbf8c')); u.uHi.value.copy(C(fire ? '#ffd24a' : '#d2ffe0')); u.uTop.value.copy(C(fire ? '#e23a16' : '#a6dcd2')); u.uR.value = rad * q; u.uH.value = h * (q < 1 ? 0.86 : 1);
        fx._add(f, dur, (k, dt) => { u.uT.value += dt * w; const o = Math.min(1, k * 5) * Math.min(1, (1 - k) * 3.4); u.uK.value = 0.25 + 0.75 * o; u.uA.value = Math.min(1, o * 1.3); f.position.set(follow ? follow.x : x, y0 - 0.05, follow ? follow.z : z); });
      }
      fx._add(null, dur, (k, dt) => {
        t += dt; acc += dt * (fire ? 60 : 38) * fx.density; const open = Math.min(1, k * 6) * Math.min(1, (1 - k) * 5);
        const px = follow ? follow.x : x, pz = follow ? follow.z : z;
        while (acc > 1) {
          acc--;
          const u = Math.random(), a = t * 9 + u * 7 + rnd(-0.6, 0.6) + (Math.random() < 0.5 ? Math.PI : 0), r = rad * (0.16 + 0.62 * u ** 1.3) * open + 0.2, v = 7 + 5 * u, sx = Math.sin(a), cz = Math.cos(a);
          fx.parts.spawn(fire ? SH.flame : SH.puff, px + sx * r, y0 + u * h, pz + cz * r, cz * v - sx * 1.4, rnd(1.6, 3.4), -sx * v - cz * 1.4, rnd(0.28, 0.46), fire ? 1.5 : 0.7, fire ? 0.7 : 1.3, cA, cB, 0, 1.6, 0, fire ? 0.7 : 0.55, rnd(-0.5, 0.5), 0, 0, fire ? 0.9 : 0.5);
          if (!fire && Math.random() < 0.35) fx.parts.spawn(SH.shard, px + sx * r * 1.4, y0 + u * h * 0.6 + 0.3, pz + cz * r * 1.4, cz * v * 1.2, 3, -sx * v * 1.2, 0.7, 0.2, 0.12, C('#6fc46a'), C('#d8f59a'), 0, 1.4, 0, 1, rnd(0, 6), rnd(-9, 9));
        }
        if ((ring -= dt) <= 0) { ring = 0.17; const u = Math.random(); fx.spin(px, y0 + u * h * 0.7, pz, { rad: rad * (0.35 + 0.7 * u), color: fire ? '#ff9a3a' : color, core: fire ? '#fff0b0' : '#ffffff', edge: fire ? '#e8401a' : '#4ab87a', life: 0.36, yaw: rnd(0, 6), width: 0.34, height: 0.4, tilt: rnd(-0.12, 0.12) }); }
      });
    });
  }

  // ------------------------------------------------------------ 벼락
  bolt(ent, m, hand, s, ch) {
    const { fx, ents } = this.game, list = m.m.map((id) => ents.get(id)).filter(Boolean), col = ch?.color || '#8ab4ff', first = list[0];
    const top = [ent.x, ent.y + 4.4, ent.z];
    this.paper('bolt', hand, top, { dur: 0.3, size: s, rise: 0.3, onEnd: () => this.burn(...top, col) });
    if (!first) { const x = ent.x + Math.sin(ent.r) * 6, z = ent.z + Math.cos(ent.r) * 6; ents.later(0.3, () => { fx.lightning(x, z, { color: col, rad: 2.6 * s }); this._play('thunder', x, z); }); return; }
    list.forEach((g, i) => ents.later(0.3 + i * 0.09, () => {
      if (!ents.get(g.id)) return;
      const y = g.y + g.height * 0.55, p = i ? list[i - 1] : null;
      if (!p) { fx.lightning(g.x, g.z, { color: col, rad: 3.4 * s, height: 20 }); this._play('thunder', g.x, g.z); this._shake(g.x, g.z, 0.32 * s); if (m.g === 4) fx.crack(g.x, g.z, { rad: 3.2, color: col, life: 1.4 }); }
      else { for (let c = 0; c < (ch ? 3 : 2); c++) fx.arcBolt(p.x, p.y + p.height * 0.55, p.z, g.x, y, g.z, { color: col, width: 0.26 * s, jitter: 0.6 + c * 0.4, life: 0.28 }); fx.flash(g.x, y, g.z, { color: col, size: 2 * s, life: 0.18 }); fx.sparks(g.x, y, g.z, { color: col, n: 8, speed: 7, life: 0.35 }); this._play('cut', g.x, g.z, { gain: 0.5, rate: 1.4 }); }
      if (ch?.id === 'wetbolt') { fx.plash(g.x, g.z, { size: 1.1, y: g.y }); fx.shards(g.x, y, g.z, { color: '#bfeefa', color2: '#ffffff', n: 8, speed: 5, size: 0.15, gravity: 11, life: 0.6 }); }
    }));
    if (ch?.id === 'stormeye') this._eye(first.x, first.z);
  }
  _eye(x, z) {
    const { fx } = this.game, y = land(x, z) + 9; let acc = 0, t = 0;
    fx._add(null, 2.7, (k, dt) => { t += dt; acc += dt * 46 * fx.density; while (acc > 1) { acc--; const a = rnd(0, TAU), r = rnd(1.6, 5.5); fx.parts.spawn(SH.puff, x + Math.sin(a) * r, y + rnd(-0.6, 0.6), z + Math.cos(a) * r, Math.cos(a) * 5, 0, -Math.sin(a) * 5, 0.6, 1.4, 2.3, C('#5a6a90'), C('#c8dcff'), 0, 0.8, 0, 1, rnd(0, 6), rnd(-1, 1), 0, 0.62 * Math.min(1, (1 - k) * 4)); } });
  }
  strike(m) { const { fx } = this.game; fx.lightning(m.x, m.z, { color: '#a8e0ff', rad: m.rad, height: 14 }); fx.crack(m.x, m.z, { rad: m.rad * 0.6, color: '#a8e0ff', life: 0.9 }); this._play('thunder', m.x, m.z, { gain: 0.8 }); this._shake(m.x, m.z, 0.24); }

  // ------------------------------------------------------------ 보름달
  moon(ent, m, hand, s) {
    const { fx, ents } = this.game, x = ent.x, z = ent.z, y = ent.y;
    this.paper('moon', hand, [x, y + 3.4, z], { dur: 0.3, size: s, onEnd: () => this.burn(x, y + 3.4, z, '#ffe9a0') });
    ents.later(0.26, () => {
      const f = fx._take('moonface', moonFace); fx._add(f, 1.9, (k) => { const o = Math.min(1, k * 7), q = 1 - (1 - o) ** 3; f.position.set(x, y + 3.1 + 0.9 * q + k * 0.4, z); f.scale.setScalar(3.7 * s * (0.3 + 0.7 * q)); f.material.opacity = Math.min(1, k * 14) * Math.min(1, (1 - k) * 4); });
      fx.ringBB(x, y + 3.9, z, { color: '#ffe9a0', size: 3.6 * s, life: 0.6 }); fx.glints(x, y + 3.6, z, { color: '#fff3c0', n: 12, rad: 1.5 * s, life: 1, rise: 1 });
      fx.sigil(x, z, { rad: 4.5 * s, color: '#ffe08a', core: '#fffbe6', life: 1.4 }); fx.ring(x, z, { rad: 9, color: '#ffe9a0', life: 0.7, width: 0.6 }); this._play('ward', x, z);
      for (const id of m.m) { const e = ents.get(id); if (e) this.shell(e, m.d, s); }
    });
  }
  shell(e, sec, s = 1) {
    const { fx, ents } = this.game; if (e.shell) e.shell.dead = true;
    const m = fx._take('moonshell', moonShell), u = m.material.uniforms, R = Math.max(0.95, e.height * 0.62) * (0.96 + s * 0.06);
    e.shell = fx._add(m, sec, (k, dt, q) => { if (ents.get(e.id) !== e || e.dead) return false; u.uT.value += dt; m.position.set(e.x, e.y + e.height * 0.5, e.z); const o = Math.min(1, q.t / 0.25); m.scale.setScalar(R * (0.6 + 0.4 * o)); u.uA.value = Math.min(1, (sec - q.t) / 0.5) * o * (e.isMe ? 0.75 : 1); return true; }, () => { if (!e.dead && this._far(e.x, e.z) < 30) fx.glints(e.x, e.y + 1, e.z, { color: '#ffe9a0', n: 6, rad: 0.8, life: 0.5 }); });
    fx.glints(e.x, e.y + 1, e.z, { color: '#fff0b0', n: 9, rad: 0.8, life: 0.8, rise: 1.6 });
  }

  // ------------------------------------------------------------ 물결
  wave(ent, m, hand, s, ch) {
    const { fx, ents } = this.game, x = ent.x, z = ent.z, y = ent.y;
    this.paper('wave', hand, [x, y + 0.3, z], { dur: 0.32, size: s, rise: 0.5 });
    ents.later(0.3, () => {
      const steam = !!ch, q = fx._take('tide', tideRing), u = q.material.uniforms;
      u.uLo.value.copy(C(steam ? '#9ab4c0' : '#1e7fb4')); u.uHi.value.copy(C(steam ? '#e6f2f6' : '#7be0ec'));
      q.position.set(x, y - 0.15, z);
      fx._add(q, 0.95, (k, dt) => { u.uT.value += dt; const o = 1 - (1 - k) ** 2.2; u.uR.value = 0.6 + (m.rad - 0.6) * o; u.uH.value = (1.9 * s) * Math.sin(Math.min(1, k * 1.15 + 0.12) * Math.PI) ** 0.7 + 0.05; u.uA.value = Math.min(1, (1 - k) * 2.6); });
      this._play('tide', x, z, { rate: 1.5, gain: 0.7 }); this._play('splash', x, z);
      fx.shards(x, y + 0.6, z, { color: '#bfeefa', color2: '#ffffff', n: 22, speed: 8, size: 0.17, gravity: 12, life: 0.8 }); fx.plash(x, z, { size: 2.2, y });
      for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; ents.later(0.1 + 0.3 * Math.random(), () => fx.shards(x + Math.sin(a) * m.rad * 0.6, y + 0.8, z + Math.cos(a) * m.rad * 0.6, { color: '#d6f8ff', color2: '#ffffff', n: 3, speed: 3.6, size: 0.14, gravity: 11, life: 0.6 })); }
      if (steam) { let acc = 0; fx._add(null, 4.2, (k, dt) => { acc += dt * 26 * fx.density; while (acc > 1) { acc--; const a = rnd(0, TAU), r = Math.sqrt(Math.random()) * m.rad, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r; fx.puffs(px, land(px, pz) + 0.3, pz, { color: '#dfe9ee', color2: '#ffffff', n: 1, speed: 0.5, size: 1.5, life: 1.3, up: 1, rad: 0.3, alpha: 0.4 * (1 - k), opq: 0.8 }); } }); this._play('snuff', x, z); }
    });
    for (const id of m.m) ents.later(0.42, () => { const e = ents.get(id); if (!e) return; fx.aura(e.x, e.y, e.z, { color: '#7ce4f0', dur: 0.9, rate: 34 }); fx.ring(e.x, e.z, { rad: 1.7, color: '#9ff0f8', life: 0.6, width: 0.6 }); });
    ents.later(0.45, () => this._play('heal', x, z));
  }

  // ------------------------------------------------------------ 소용돌이
  whirl(ent, m, hand, s) {
    const { fx, ents } = this.game, { tx, tz, rad } = m, y = land(tx, tz);
    this.paper('whirl', hand, [tx, y + 1.6, tz], { dur: 0.3, size: s, onEnd: () => this.burn(tx, y + 1.6, tz, '#9af0b0') });
    this.twister(tx, tz, { rad: 4.2 * s, dur: 1.5, delay: 0.24, h: 7.5 * s });
    // 둘레에서 빨려드는 바람결
    ents.later(0.24, () => { let acc = 0; fx._add(null, 1.1, (k, dt) => { acc += dt * 60 * fx.density; while (acc > 1) { acc--; const a = rnd(0, TAU), r = rnd(rad * 0.6, rad), sx = Math.sin(a), cz = Math.cos(a); fx.parts.spawn(SH.streak, tx + sx * r, y + rnd(0.3, 2.4), tz + cz * r, -sx * 15 + cz * 6, 0, -cz * 15 - sx * 6, 0.42, 0.13, 0.05, C('#b8f8c8'), WHITE, 0, 0.6, 0.12, 0.35); } }); fx.dust(tx, y, tz, { n: 12, size: 0.8, speed: 4, ring: 2 }); });
  }

  // ------------------------------------------------------------ 별
  star(ent, m, hand, s, ch) {
    const { fx, ents } = this.game, x = ent.x, z = ent.z, y = ent.y, A = '#c9a6ff', B = '#fff4c8';
    this.paper('star', hand, [x, y + 5, z], { dur: 0.36, size: s, rise: 0.35, onEnd: () => { this.burn(x, y + 5, z, A); fx.ringBB(x, y + 5, z, { color: B, size: 5 * s, life: 0.5 }); } });
    this._play('charge', x, z, { gain: 0.6 });
    if (ch) {      // 하늘에 은하수가 걸린다
      const yaw = this.game.cam.yaw, rx = Math.cos(yaw), rz = -Math.sin(yaw); let acc = 0;
      fx._add(null, 2.4, (k, dt) => { acc += dt * 120 * fx.density; while (acc > 1) { acc--; const u = rnd(-1, 1), w = rnd(-1, 1) * (1 - u * u * 0.5), q = 13 * u; fx.parts.spawn(SH.glint, x + rx * q - Math.sin(yaw) * 9, y + 10 + 3 * (1 - u * u) + w * 1.4, z + rz * q - Math.cos(yaw) * 9, rx * 0.8, 0, rz * 0.8, rnd(0.7, 1.4), rnd(0.2, 0.75), 0.1, C(Math.random() < 0.5 ? '#b8a0ff' : '#a0d8ff'), WHITE, 0, 0, 0, 0.3, rnd(0, 1.5), 0, 0, Math.min(1, (1 - k) * 3)); } });
    }
    m.pts.forEach(([px, pz], i) => ents.later(Math.max(0, 0.55 + i * 0.13 - 0.3), () => {
      const py = land(px, pz), T = 0.3, H = 13, ox = 4.5, oz = -2.5;
      fx.parts.spawn(SH.streak, px + ox, py + H, pz + oz, -ox / T, -H / T, -oz / T, T, 0.5 * s, 0.5 * s, C(A), C(B), 0, 0, -9, 0.6); fx.parts.spawn(SH.star, px + ox, py + H, pz + oz, -ox / T, -H / T, -oz / T, T, 1.3 * s, 1.5 * s, C(B), WHITE, 0, 0, 0, 0.8, 0, 9);
      ents.later(T, () => {
        fx.flash(px, py + 0.5, pz, { color: i % 2 ? A : B, size: 3 * s, life: 0.2 }); fx.ring(px, pz, { rad: 2.6, color: A, core: B, life: 0.32 }); fx.glints(px, py + 0.5, pz, { color: B, n: 6, rad: 0.9, life: 0.6, rise: 2 }); fx.shards(px, py + 0.3, pz, { color: B, color2: A, n: 6, speed: 6, size: 0.18, gravity: 12, life: 0.5, opq: 0.8 });
        this._play(i % 3 ? 'peck' : 'thok', px, pz); this._play('orbs', px, pz, { gain: 0.35, rate: 1 + (i % 5) * 0.12 }); this._shake(px, pz, 0.13 * s);
        if (ch && i % 2 === 0) fx.glints(x, y + 1.2, z, { color: '#d8c8ff', n: 5, rad: 0.7, life: 0.7, rise: 1.4 });
      });
    }));
  }

  // ------------------------------------------------------------ 여우의 홀리기
  charm(ent, m) {
    const { fx, ents } = this.game, y = land(m.x, m.z);
    fx.ring(m.x, m.z, { rad: m.rad, color: '#ff9ad0', core: '#ffe6f4', life: 0.6 }); fx.ring(m.x, m.z, { rad: m.rad * 0.6, color: '#ffc4e6', life: 0.8, teeth: 9 }); fx.sigil(m.x, m.z, { rad: m.rad * 0.8, color: '#ff9ad0', core: '#ffe6f4', life: 1.6 });
    fx.shards(m.x, y + 1.2, m.z, { color: '#ffb0dc', color2: '#ffe6f4', n: 26, speed: 6, size: 0.24, gravity: 1.6, life: 1.6, drag: 1.4 }); fx.puffs(m.x, y + 0.8, m.z, { color: '#ff9ad0', color2: '#ffe0f0', n: 12, speed: 5, size: 0.9, life: 0.8, rad: 1, alpha: 0.6 });
    this._play('bloom', m.x, m.z); this._play('yip', m.x, m.z); if (ent?.isMe) { this.game.cam.punch(2.5); buzz(24, true); }
    for (const g of ents.map.values()) if (g.kind === 'm' && !g.dead && !g.boss && Math.hypot(g.x - m.x, g.z - m.z) < m.rad + g.radius) for (let i = 0; i < 5; i++) ents.later(0.2 + i * 0.42, () => { if (!g.dead) fx.glints(g.x, g.y + g.height + 0.2, g.z, { color: '#ff9ad0', n: 3, rad: 0.5, life: 0.7, rise: 0.8 }); });
  }

  // ------------------------------------------------------------ 붓을 든 이의 손끝(내 것은 화면에 직접 긋는다)
  tip(ent, dt) {
    if ((ent.brushT = (ent.brushT || 0) - dt) > 0) return;
    ent.brushT = 0.04; const { fx } = this.game, t = (ent.brushA = (ent.brushA || 0) + 0.32), r = 0.55, X = Math.cos(ent.r), Z = -Math.sin(ent.r), u = Math.sin(t) * r, w = Math.sin(t * 1.7) * r * 0.8;
    fx.parts.spawn(SH.disc, ent.x + Math.sin(ent.r) * 0.9 + X * u, ent.y + 1.55 + w, ent.z + Math.cos(ent.r) * 0.9 + Z * u, 0, 0, 0, 0.7, 0.2, 0.05, C('#ffd27a'), C('#fff6dc'), 0, 0, 0, 0.55);
  }
}

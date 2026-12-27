// 이야기꾼의 그림자극: 등불을 켠 종이막 뒤에서 오린 인형이 논다. 인형은 게임의 모델을 그대로 오려 쓴다(models/ghost.js 의 cut).
//   open(tale, gift)  tale = shared/trace.js 의 buildTale 이 만든 { title, who, c, foe, prop, lines }
import * as THREE from 'three';
import './shadow.css';
import { CHRON } from '@shared/trace.js';
import { MONSTERS } from '@shared/monsters.js';
import { net } from '../net.js';
import { createCharacter } from '../models/character.js';
import { createMonster, createDog } from '../models/monster.js';
import { createHorse } from '../models/horse.js';
import { strHash } from '../models/util.js';
import { reskin } from '../models/ghost.js';
import { makeRenderer } from './studio.js';
import { typing } from './typing.js';
import { h } from './dom.js';

const PI = Math.PI, rand = (a, b) => a + Math.random() * (b - a), cl = (v, a, b) => Math.max(a, Math.min(b, v));
// 막에 비치는 빛 [가운데, 둘레, 가장자리, 먼 산, 가까운 산]
const MOOD = {
  hill: ['#fff0c4', '#ff9d5c', '#7a2338', '#d9704e', '#8a3340'], water: ['#f0ffe8', '#5fc8c0', '#123c62', '#3a94a8', '#1c5478'], forge: ['#fff2b8', '#ff7a3c', '#5c1424', '#d8502e', '#80202a'], altar: ['#f6ffd8', '#8cc87a', '#1c4a4c', '#569a72', '#28605a'],
  market: ['#fff2d8', '#ff8a8a', '#4a1c58', '#c85a80', '#6c2c68'], paper: ['#ffffff', '#e8d8c0', '#4c4a5c', '#a8a0a0', '#5c5868'], mist: ['#fffaf0', '#f0a8a0', '#4a3a6c', '#b87a98', '#644a7c'], night: ['#f0f8ff', '#7ca0f0', '#1c2258', '#4c68c0', '#28388c'], dream: ['#fff0fc', '#c08af0', '#2c1458', '#7e50c0', '#442484'],
};
const SCENE = { sword: 'forge', anvil: 'forge', altar: 'altar', ssireum: 'market', fold: 'paper', horse: 'mist', wisp: 'night', turtle: 'water', dog: 'mist', tteok: 'hill' };
const ATK = { swordsman: [['slashR', 0.6], ['slashL', 0.6], ['leapSmash', 0.95]], archer: [['shoot', 0.6], ['shoot2', 0.8], ['shoot', 0.6]], mage: [['castFwd', 0.65], ['castUp', 0.8], ['castFwd', 0.65]], mudang: [['mBell', 0.6], ['mFan', 0.6], ['mTurn', 0.8]], assassin: [['stabR', 0.45], ['stabL', 0.45], ['crossSlash', 0.8]] };
const INK = '#2a1024';

// ---------------------------------------------------------------- 막에 비친 풍경
function ridge(g, w, hh, y, amp, seed, col, step = 6) {
  g.fillStyle = col; g.beginPath(); g.moveTo(0, hh);
  for (let x = 0; x <= w + step; x += step) { const t = x / w; g.lineTo(x, y - amp * (Math.abs(Math.sin(t * 5.2 + seed)) * 0.62 + Math.abs(Math.sin(t * 11.7 + seed * 2.3)) * 0.26 + Math.sin(t * 31 + seed * 5) * 0.05)); }
  g.lineTo(w, hh); g.fill();
}
function pine(g, x, y, s, col, lean = 0.2) {
  g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = g.fillStyle = col; g.lineCap = 'round';
  g.lineWidth = 9; g.beginPath(); g.moveTo(0, 4); g.bezierCurveTo(-8, -40, 22 + lean * 40, -60, 6 + lean * 90, -118); g.stroke(); g.lineWidth = 5; g.beginPath(); g.moveTo(14, -58); g.quadraticCurveTo(44, -66, 60, -84); g.moveTo(8, -40); g.quadraticCurveTo(-22, -52, -34, -70); g.stroke();
  for (const [cx, cy, r] of [[6 + lean * 90, -126, 38], [62, -92, 27], [-36, -78, 24], [30 + lean * 50, -106, 26]]) { g.beginPath(); for (let i = 0; i <= 22; i++) { const a = PI + (i / 22) * PI, rr = r * (i % 2 ? 1 : 0.8); g.lineTo(cx + Math.cos(a) * rr * 1.35, cy + Math.sin(a) * rr * 0.62); } g.quadraticCurveTo(cx, cy + r * 0.24, cx - r * 1.3, cy); g.fill(); }
  g.restore();
}
function reeds(g, w, y, n, col) { g.strokeStyle = g.fillStyle = col; for (let i = 0; i < n; i++) { const x = (i / n) * w + Math.sin(i * 7.3) * 14, H = 26 + Math.abs(Math.sin(i * 3.1)) * 46, b = Math.sin(i * 1.7) * 12; g.lineWidth = 1.8; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x, y - H * 0.6, x + b, y - H); g.stroke(); g.beginPath(); g.ellipse(x + b, y - H - 6, 2.4, 9, b * 0.03, 0, 7); g.fill(); } }
function roof(g, x, y, s, col) { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = col; g.beginPath(); g.moveTo(-112, -62); g.quadraticCurveTo(-60, -76, -46, -112); g.lineTo(46, -112); g.quadraticCurveTo(60, -76, 112, -62); g.quadraticCurveTo(70, -58, 60, -54); g.lineTo(-60, -54); g.quadraticCurveTo(-70, -58, -112, -62); g.fill(); g.fillRect(-52, -120, 104, 10); for (const k of [-70, -24, 24, 70]) g.fillRect(k - 4, -58, 8, 62); g.fillRect(-78, -12, 156, 7); g.restore(); }
function backdrop(kind, w, hh, base) {
  const c = document.createElement('canvas'); c.width = w; c.height = hh; const g = c.getContext('2d'), M = MOOD[kind], u = hh / 390, far = M[3], near = M[4];
  g.globalAlpha = 0.5;
  if (kind === 'paper') { g.strokeStyle = near; g.lineWidth = 2 * u; for (let i = 1; i < 8; i++) { g.beginPath(); g.moveTo((i / 8) * w, 0); g.lineTo((i / 8) * w, base); g.stroke(); } ridge(g, w, base, base - 60 * u, 90 * u, 1.3, far); }
  else if (kind === 'dream') { g.globalAlpha = 0.34; for (let i = 0; i < 15; i++) { const x = Math.sin(i * 4.7) * w * 0.5 + w / 2, y = base * (0.15 + 0.8 * Math.abs(Math.sin(i * 2.9))), r = (34 + 30 * Math.abs(Math.sin(i * 1.3))) * u; g.strokeStyle = i % 2 ? far : near; g.lineWidth = 7 * u; g.lineCap = 'round'; g.beginPath(); for (let a = 0; a < 15; a += 0.3) g.lineTo(x + Math.cos(a) * r * (1 - a / 16) * 1.5, y + Math.sin(a) * r * (1 - a / 16) * 0.8); g.stroke(); } }
  else ridge(g, w, base + 4, base - 26 * u, 158 * u, strHash(kind) % 9, far);
  g.globalAlpha = 0.72; if (!['paper', 'dream', 'water'].includes(kind)) ridge(g, w, base + 4, base - 4 * u, 78 * u, strHash(kind) % 7 + 2, near);
  g.globalAlpha = 0.9;
  if (kind === 'water') { g.strokeStyle = near; g.lineWidth = 2.2 * u; for (let r = 0; r < 4; r++) for (let x = -20; x < w; x += 46 * u) { const y = base - 8 * u - r * 17 * u, q = x + (r % 2) * 23 * u; g.globalAlpha = 0.85 - r * 0.18; g.beginPath(); for (const k of [22, 15, 8]) { g.moveTo(q + 23 * u - k * u, y); g.arc(q + 23 * u, y, k * u, PI, 0); } g.stroke(); } g.globalAlpha = 0.95; reeds(g, w * 0.16, base + 4, 12, INK); g.save(); g.translate(w * 0.86, 0); reeds(g, w * 0.15, base + 4, 11, INK); g.restore(); }
  if (kind === 'hill' || kind === 'altar' || kind === 'mist') { pine(g, w * 0.075, base + 4, 1.35 * u, INK, 0.25); pine(g, w * 0.94, base + 4, 1.05 * u, INK, -0.42); }
  if (kind === 'night') { pine(g, w * 0.93, base + 4, 1.3 * u, INK, -0.4); reeds(g, w * 0.14, base + 4, 9, INK); }
  if (kind === 'forge') { roof(g, w * 0.11, base + 2, 1.4 * u, INK); }
  if (kind === 'market') { roof(g, w * 0.08, base + 2, 1.15 * u, INK); roof(g, w * 0.95, base + 2, 1.05 * u, INK); g.strokeStyle = g.fillStyle = INK; g.lineWidth = 1.6 * u; g.beginPath(); g.moveTo(w * 0.08, base * 0.36); g.quadraticCurveTo(w * 0.5, base * 0.66, w * 0.95, base * 0.34); g.stroke(); for (let i = 1; i < 8; i++) { const t = i / 8, x = w * (0.08 + 0.87 * t), y = base * ((1 - t) ** 2 * 0.36 + 2 * t * (1 - t) * 0.66 + t * t * 0.34); g.beginPath(); g.ellipse(x, y + 13 * u, 8 * u, 10 * u, 0, 0, 7); g.fill(); g.fillStyle = M[0]; g.globalAlpha = 0.7; g.beginPath(); g.ellipse(x, y + 13 * u, 4.6 * u, 6.6 * u, 0, 0, 7); g.fill(); g.fillStyle = INK; g.globalAlpha = 0.9; } }
  // 땅
  g.globalAlpha = 1; g.fillStyle = INK; g.beginPath(); g.moveTo(0, base + 5 * u); for (let x = 0; x <= w; x += 9) g.lineTo(x, base + Math.sin(x * 0.021) * 2.4 * u + Math.sin(x * 0.13) * 0.9 * u); g.lineTo(w, hh); g.lineTo(0, hh); g.fill();
  return c;
}
// ---------------------------------------------------------------- 오려 만든 소품. [너비, 높이, 그림(100 × 100 칸)]. hole 은 빛이 새는 구멍
const PROP = {
  fish: [2.7, 1.5, 'M2 50C14 22 44 14 72 34L98 12C92 34 92 62 98 88L72 64C44 86 14 78 2 50z', 'M17 42a4 4 0 1 0 .1 0zM30 30q9 20 0 40l4 0q9-20 0-40zM44 30l7 7-7 6zM44 47l7 7-7 6zM56 38l7 7-7 6zM56 55l7 5-7 6z'],
  sword: [0.95, 2.7, 'M50 0a13 5.5 0 1 0 .1 0zM43 11H57V26H43zM18 25C36 28 64 28 82 25V32H18zM36 32H64L63 78L50 100L37 78z', 'M50 3a7 2.6 0 1 0 .1 0zM48.5 36h3v42h-3zM43 14h14v1h-14zM43 18h14v1h-14zM43 22h14v1h-14z'],
  turtle: [3.3, 2.2, 'M2 62C-1 52 4 44 12 47C17 49 19 54 20 60C24 40 38 32 50 32C68 32 84 42 90 64C95 65 98 68 100 73C95 74 91 73 88 71L90 88C90 92 78 92 77 87L74 76H36L34 87C33 92 21 92 22 87L25 74C14 74 5 70 2 62zM52 34C50 24 54 18 51 8L55 8C56 16 55 24 57 34zM38 12C40 2 50 -2 56 3C64 -1 74 6 71 13C66 19 44 19 38 12z', 'M9 54a2 3 0 1 0 .1 0zM34 48l8-7 9 7-2 11h-13zM56 47l9-5 8 8-3 9h-12zM30 63h48v2h-48z'],
  anvil: [1.7, 1.1, 'M2 18H98L92 34C76 40 66 46 64 58L80 92V100H20V92L36 58C34 46 20 38 2 32z', 'M38 72h24v5H38z'],
  // 홍살문: 두 기둥에 나무 둘을 가로지르고, 그 사이에 살을 촘촘히 세운다
  altar: [3, 3.1, 'M13 8L16 3L19 8V100H13zM81 8L84 3L87 8V100H81zM6 26H94V30H6zM6 44H94V48H6z' + [22, 28, 34, 40, 46, 52, 58, 64, 70, 76].map((x) => `M${x} 48V${x > 43 && x < 58 ? 12 : 17}L${x + 1.1} ${x > 43 && x < 58 ? 8 : 13}L${x + 2.2} ${x > 43 && x < 58 ? 12 : 17}V48z`).join('') + 'M50 26a8.5 8.5 0 1 0 .1 0z', 'M50 29a5.5 5.5 0 0 1 0 5.5a2.75 2.75 0 0 0 0 5.5a5.5 5.5 0 0 1 0-11z'],
  fold: [3.4, 2.1, 'M0 8L16 2V94L0 100zM17 2L33 8V100L17 94zM34 8L50 2V94L34 100zM51 2L67 8V100L51 94zM68 8L84 2V94L68 100zM85 2L100 8V100L85 94z', 'M3 16L13 12V84L3 89zM20 12L30 16V89L20 84zM37 16L47 12V84L37 89zM54 12L64 16V89L54 84zM71 16L81 12V84L71 89zM88 12L97 16V89L88 84z'],
};
function propTex(id) {
  const [w, hh, d, hole] = PROP[id], c = document.createElement('canvas'); c.width = Math.round(w * 150); c.height = Math.round(hh * 150); const g = c.getContext('2d'); g.scale(c.width / 100, c.height / 100);
  g.fillStyle = INK; g.fill(new Path2D(d)); if (hole) { g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 0.92; g.fill(new Path2D(hole)); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// 인형 하나. x 는 서 있는 자리, to 로 천천히 옮겨 간다. 아래에서 받치는 대가 함께 움직인다
class Puppet {
  constructor(m, x, face, scale = 1, mats = [], tall = 1.75) {
    this.m = m; this.g = new THREE.Group(); this.x = this.to = x; this.face = face; this.t = rand(0, 9); this.hop = 0; this.tilt = 0; this.fall = 0; this.mats = mats; this.tall = tall; this.y = 0; this.spd = 2.4; this.push = 0; this.yaw = 0.24;
    this.body = new THREE.Group(); this.body.add(m.group || m); this.body.scale.setScalar(scale); this.g.add(this.body);
    this.rodM = new THREE.MeshBasicMaterial({ color: INK }); this.rodG = new THREE.BoxGeometry(0.022, 3, 0.02);
    for (const [dx, a] of [[0, 0], [0.34 * scale, 0.16]]) { const r = new THREE.Mesh(this.rodG, this.rodM); r.position.set(dx * face, -1.5 + tall * (a ? 0.52 : 0.42), -3); r.rotation.z = a * face; this.g.add(r); }
  }
  go(x, spd = 2.4) { this.to = x; this.spd = spd; return this; }
  play(name, dur, o) { this.m.play?.(name, dur, o); return this; }
  step(dt) {
    this.t += dt; const dx = this.to - this.x, mv = Math.abs(dx) > 0.03; if (mv) this.x += Math.sign(dx) * Math.min(Math.abs(dx), this.spd * dt); this.m.setMove?.(mv ? Math.min(1, this.spd / 5) : 0);
    this.hop = Math.max(0, this.hop - dt * 2.2); this.push *= Math.exp(-dt * 7); if (this.dead) this.fall = Math.min(1, this.fall + dt * 1.5);
    const bob = mv ? Math.abs(Math.sin(this.t * 9)) * 0.06 : Math.sin(this.t * 1.5) * 0.012, dir = mv && this.turn !== false ? Math.sign(dx) : this.face;
    this.g.position.set(this.x + this.push, this.y + bob + Math.sin(this.hop * PI) * 0.7, 0); this.g.rotation.z = Math.sin(this.t * 1.15) * 0.014 + (mv ? Math.sin(this.t * 9) * 0.03 : 0) + this.tilt - this.fall * this.fall * 0.8 * this.face; if (this.fall) { this.gone = (this.gone || 0) + dt; this.g.position.y -= Math.max(0, this.gone - 0.5) ** 2 * 3.4; }
    if (this.m.group) this.m.group.rotation.y = dir * (PI / 2 - this.yaw); this.m.update?.(dt);
  }
  dispose() { for (const q of this.mats) q.dispose(); this.m.dispose?.(); this.rodM.dispose(); this.rodG.dispose(); }
}

export class ShadowShow {
  constructor(game) { this.game = game; this.on = false; this.uTime = { value: 0 }; }

  open(tale, gift) {
    if (this.on) this.close(true);
    this.on = true; this.tale = tale; this.gift = gift; this.i = -1; this.t = 0; this.stay = 0; this.cues = []; this.shakeK = 0; this.game.input.reset(); this.game.player.attackHeld = false;
    this.kind = tale.foe ? (tale.lines.some((l) => l.includes('꿈')) && tale.real && MONSTERS[tale.foe] && tale.title.startsWith('꿈속') ? 'dream' : 'hill') : SCENE[tale.prop] || (tale.prop ? 'water' : 'mist');
    const M = MOOD[this.kind], T = this.T = typing('sh-text');
    this.canvas = h('canvas', { class: 'sh-puppets' }); this.back = h('div', { class: 'sh-back' }); this.glow = h('div', { class: 'sh-wisp' }); this.flash = h('div', { class: 'sh-flash' });
    this.card = h('div', { class: 'sh-title' }, h('small', null, tale.real ? '요즘 떠도는 이야기' : '옛이야기'), h('b', null, tale.title)); this.acts = h('div', { class: 'sh-acts' });
    const heads = [0.05, 0.16, 0.255, 0.4, 0.52, 0.66, 0.76, 0.87, 0.96].map((x, i) => h('i', { class: 'k' + [0, 3, 1, 2, 0, 1, 3, 2, 0][i], style: `left:${x * 100}%;animation-delay:${-i * 0.73}s` }));
    this.heads = h('div', { class: 'sh-heads' }, heads); this.skip = h('button', { class: 'sh-skip', onclick: (e) => { e.stopPropagation(); this.close(); } }, '그만 듣기');
    this.el = h('div', { id: 'shadow', onclick: () => this.next(), style: `--a:${M[0]};--b:${M[1]};--c:${M[2]}` }, h('div', { class: 'sh-lamp' }), this.back, this.glow, this.canvas, this.flash, h('div', { class: 'sh-grain' }), this.card, this.heads, h('div', { class: 'sh-box' }, T.el, T.more), this.acts, this.skip);
    this.game.uiRoot.appendChild(this.el); this.renderer ||= makeRenderer(); const r = this.renderer; this.canvas.replaceWith(r.domElement); r.domElement.className = 'sh-puppets'; this.canvas = r.domElement;
    this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 60); this.cam.position.z = 25; this._cast(M); this._size();
    this.sfx('clap'); this.wait = 1.7;
  }
  sfx(k, v) { this.game.sfx.play(k, v); }
  _size() {
    const W = innerWidth, H = innerHeight; if (this.w === W + 'x' + H && this.back.firstChild) return; this.w = W + 'x' + H; const low = this.game.world.quality === 'low';
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, low ? 1.25 : 2)); this.renderer.setSize(W, H, false);
    // 땅의 높이는 아래에서 128px, 위로 3.7m 가 보인다
    const base = H - Math.min(132, H * 0.335), px = base / 3.7; this.px = px; this.base = base; const c = this.cam; c.left = -W / 2 / px; c.right = W / 2 / px; c.top = 3.7; c.bottom = -(H - base) / px; c.updateProjectionMatrix(); this.half = W / 2 / px;
    this.back.replaceChildren(backdrop(this.kind, W, H, base));
  }
  _human(cls, seed, look) { const m = createCharacter(look ? { npcLook: look, seed } : { classId: cls, seed }), mats = reskin(m, 'cut', this.uTime, INK, MOOD[this.kind][1]); m.setExpr?.(''); return [m, mats]; }
  _cast(M) {
    const T = this.tale; this.all = []; this.hero = this.foe = this.prop = null; const add = (p) => { this.all.push(p); this.scene.add(p.g); return p; };
    if (T.c) { const [m, mats] = this._human(T.c, strHash(T.who)); this.hero = add(new Puppet(m, -9, 1, 1, mats)); }
    const foe = (m, mats, tall, scale, yaw) => { const p = this.foe = add(new Puppet(m, 9, -1, scale, mats, tall)); p.turn = false; if (yaw !== undefined) p.yaw = yaw; return p; };
    if (T.foe === 'shade') { const [m, mats] = this._human(T.c, strHash(T.who)); foe(m, mats, 1.75, 1); }
    else if (T.foe) {
      const m = createMonster(T.foe), box = new THREE.Box3().setFromObject(m.group), s = box.getSize(new THREE.Vector3()), tall = Math.max(m.height || 0, 0.6) || s.y, long = Math.max(s.x, s.z), k = Math.min(3 / tall, 4.9 / long, 2.4); foe(m, reskin(m, 'cut', this.uTime, INK, M[1]), tall * k, k, 0.34);
    } else if (T.prop === 'ssireum') { const [m, mats] = this._human('', 5, 'dk_teol'); foe(m, mats, m.height * 1.25, 1.25); for (const w of this.hero.m.weaponMeshes || []) w.visible = false; for (const w of m.weaponMeshes || []) w.visible = false; }
    else if (T.prop === 'horse' || T.prop === 'dog') { const dog = T.prop === 'dog', m = dog ? createDog() : createHorse('jeolda', 0), k = dog ? 2.3 : 1.1; this.prop = add(new Puppet(m, 9, -1, k, reskin(m, 'cut', this.uTime, INK, M[1]), dog ? 1.1 : 1.8)); this.prop.turn = false; }
    else if (T.prop === 'tteok') { const m = createMonster('gogae_beom'), k = 2.5 / m.height; this.prop = add(new Puppet(m, 9, -1, k, reskin(m, 'cut', this.uTime, INK, M[1]), 2.5)); this.prop.yaw = 0.34; this.prop.turn = false; }
    else if (T.prop === 'wisp') this.wisp = { x: 1.5, y: 1.15, a: 0 };
    else if (T.prop) { const id = PROP[T.prop] ? T.prop : 'fish', [w, hh] = PROP[id], tex = propTex(id), mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true }), o = new THREE.Mesh(new THREE.PlaneGeometry(w, hh), mat); o.position.y = hh / 2; const p = this.prop = add(new Puppet(o, id === 'fish' ? 2.2 : 9, -1, 1, [mat, tex, o.geometry], hh)); p.id = id; p.turn = false; if (id === 'fish') p.y = -2.6; }
    if (T.prop !== 'wisp') this.wisp = null;
    // 처음에는 모두 막 바깥에 있다
    for (const p of this.all) if (p.x > 5) p.x = p.to = 12; if (this.hero) this.hero.x = this.hero.to = -12;
  }

  // ------------------------------------------------------------ 이야기에 맞춘 놀림
  at(t, fn) { this.cues.push([this.t + t, fn]); }
  hit(k = 1, x = 0) { this.shakeK = k; this.flash.style.left = `${50 + (x / this.half) * 50}%`; this.flash.classList.remove('go'); void this.flash.offsetWidth; this.flash.classList.add('go'); this.sfx('drumLow'); }
  _act(i, n) {
    const { hero: H, foe: F, prop: P, tale: T } = this, edge = Math.min(3, this.half * 0.42), last = i === n - 1;
    if (H && i === 0) { H.x = -this.half - 1.5; H.go(-edge, 2.6); return; }
    if (!H) {
      const A = F || P; if (!A) return;
      if (i === 1) { A.x = this.half + 2.4; A.go(0.4, 2.2); this.at(0.5, () => this.sfx('drumLow')); } else if (i === 2) { F?.play('windup', 0.9, { attack: 0 }); this.at(0.9, () => { F?.play('strike', 0.5); A.hop = 1; this.shakeK = 0.5; }); } else if (i === 3) { A.go(-1.6, 1.2); this.at(1.6, () => { A.turn = true; A.go(1, 1); }); } else if (last) { A.hop = 1; A.go(0, 1); }
      return;
    }
    if (F) {
      const near = edge * 0.52, atk = ATK[T.c], ss = T.prop === 'ssireum';
      if (i === 1) { F.x = this.half + 2.4; F.go(edge * 0.94, 2.1); this.at(0.25, () => this.sfx('drumLow')); this.at(1.1, () => { F.play(ss ? 'e_laugh' : 'windup', ss ? 2 : 0.8, { attack: 0 }); if (!ss) this.at(0.8, () => F.play('strike', 0.5)); this.shakeK = 0.35; }); }
      else if (i === 2) {
        if (ss) { H.go(-0.62, 2.2); F.go(0.62, 2); for (let k = 0; k < 5; k++) this.at(1.2 + k * 0.6, () => { const d = k % 2 ? 0.55 : -0.5; H.push = F.push = d; this.shakeK = 0.25; H.play('e_flex', 0.8); F.play('e_flex', 0.8); }); return; }
        H.go(-near, 3.4); F.go(near * 1.12, 2.4);
        atk.forEach(([a, d], k) => { const t0 = 0.75 + k * 1.05; this.at(t0, () => H.play(a, d)); this.at(t0 + d * 0.45, () => { this.hit(0.6 + k * 0.25, near * 0.7); F.push = 0.3; F.play('hit', 0.3); }); if (k < 2) { this.at(t0 + 0.42, () => F.play(ss ? 'e_flex' : 'windup', 0.42, { attack: k % 2 })); this.at(t0 + 0.86, () => { if (!ss) F.play('strike', 0.4); H.push = -0.35; H.hop = 0.55; }); } });
      } else if (i === 3) {
        H.go(ss ? -0.5 : -near * 0.8, 3); this.at(0.5, () => { H.play(...(ss ? ['e_cheer', 0.9] : atk[2])); H.hop = 0.9; }); this.at(0.95, () => { this.hit(1.2, near * 0.8); if (T.foe === 'shade') { F.go(-near * 0.8, 4); F.fade = 1; } else { F.dead = true; F.push = 0.7; } }); this.at(1.15, () => this.sfx('drumLow'));
        this.at(2, () => H.play('e_cheer', 2.4));
      } else if (last) { H.go(-0.6, 1.6); this.at(1, () => H.play('e_bow', 1.9)); }
      return;
    }
    if (this.wisp) {
      if (i === 1) { this.wisp.a = 1; H.go(-1.2, 1.3); } else if (i === 2) { H.go(0.35, 1.2); this.at(1.4, () => H.play('e_sit', 7, { loop: true })); } else if (i === 3) { this.at(0.8, () => { this.wisp.up = 0.01; this.sfx('soul'); }); } else if (last) { H.m.stop?.(); this.at(0.4, () => H.play('e_wave', 2.2)); }
      return;
    }
    if (P?.id === 'fish') { if (i === 1) { H.go(-1.9, 1.4); this.at(1.1, () => H.play('e_point', 1.5)); } else if (i === 2) { this.at(0.6, () => { P.y = -0.4; P.leap = 0.001; this.sfx('splash'); this.hit(0.7, 2); }); this.at(1, () => H.play('gather', 1.8)); } else if (i === 3) { this.at(0.3, () => { P.leap = 0.001; this.hit(1, 2); }); this.at(1.2, () => { P.held = 1; H.play('e_cheer', 3); }); } else if (last) this.at(0.6, () => H.play('e_bow', 1.9)); return; }
    if (P) {
      if (i === 1) { P.x = this.half + 2.4; P.go(P.id ? 1.7 : 1.9, 2.4); H.go(-1.9, 1.8); this.at(0.8, () => this.sfx('drumLow')); }
      else if (i === 2) {
        H.go(P.id === 'anvil' ? 0.55 : 0.1, 1.3); if (P.id === 'anvil') for (let k = 0; k < 4; k++) this.at(1.7 + k * 0.72, () => { H.play('slashDown', 0.55); this.at(0.26, () => { this.hit(0.45, 1.6); this.sfx('mine'); }); });
        else if (P.id === 'altar') this.at(1.6, () => { H.go(1.7, 0.9); H.hop = 1; }); else if (P.id === 'fold') this.at(1.7, () => { H.go(1.7, 1); H.fade = 1; }); else if (P.id === 'sword') this.at(1.5, () => H.play('gather', 1.4)); else { this.at(1.4, () => H.play('e_point', 1.4)); this.at(2.2, () => { P.hop = 0.6; }); }
      } else if (i === 3) {
        if (P.id === 'fold') { this.at(0.7, () => { H.fade = -1; H.face = -1; H.go(-1.2, 1.4); this.hit(0.6, 1.7); }); this.at(2.2, () => { H.face = 1; H.play('e_stretch', 2); }); }
        else if (P.id === 'sword') this.at(0.4, () => { this.hit(1, 1.7); P.hop = 1; H.play('e_cheer', 2.4); }); else if (P.id === 'anvil') this.at(0.5, () => { this.hit(1.2, 1.6); H.play('e_cheer', 2.6); }); else { this.at(0.6, () => { P.hop = 1; }); this.at(1.2, () => H.play('e_cheer', 2.4)); }
      } else if (last) { H.go(-1.6, 1.4); this.at(1.2, () => H.play('e_bow', 1.9)); }
    }
  }

  next() {
    if (!this.on || this.ended) return; if (this.i >= 0 && !this.T.done) { this.T.finish(); return; } if (this.i < 0 && this.t < 0.5) return;
    const L = this.tale.lines; this.i++; this.stay = 0;
    if (this.i >= L.length) return this._end();
    this.card.classList.add('off'); this.el.classList.add('told'); for (const c of this.cues) if (c[0] > this.t + 0.05) c[1] = c[1]; this.cues = []; this.T.say(L[this.i]); this._act(this.i, L.length);
  }
  _end() {
    this.ended = true; this.el.classList.add('fin'); this.sfx('clap'); const b = CHRON.buff, bf = Object.entries(b.buff).map(([k, v]) => ({ xp: '경험치', gold: '엽전', atk: '공격력', drop: '물건 줍는 운', regen: '체력 회복' }[k] || k) + ` +${v < 1 ? Math.round(v * 100) + '%' : v}`).join(', ');
    this.acts.replaceChildren(h('b', null, '이야기는 여기까지'), h('small', null, this.gift ? `${b.name}: ${b.min}분 동안 ${bf}` : this.tale.real ? `${this.tale.who}님에게 이야기값을 전했습니다` : '듣고 나니 마음이 따뜻합니다'), h('div', null, h('button', { class: 'btn', onclick: (e) => { e.stopPropagation(); this.close(); } }, '일어나기'), h('button', { class: 'btn primary', onclick: (e) => { e.stopPropagation(); this.close(); net.send({ t: 'tr', a: 'tell' }); } }, '하나 더 듣기')));
  }
  key(a) { if (a === 'close') this.close(); else if (a === 'attack' || a === 'interact') this.next(); }

  step(dt) {
    this.t += dt; this.uTime.value = (this.uTime.value + dt) % 600; this._size();
    if (this.i < 0 && this.t > this.wait) this.next();
    if (this.i >= 0 && !this.ended && this.T.done) { this.stay += dt; if (this.stay > 3.4) this.next(); }
    const due = this.cues.filter((c) => c[0] <= this.t); if (due.length) { this.cues = this.cues.filter((c) => c[0] > this.t); for (const c of due) c[1](); }
    for (const p of this.all) {
      if (p.id === 'fish') {          // 물에서 솟구쳤다 떨어진다. 낚인 뒤에는 어깨 높이에 걸린다
        if (p.held) { p.x += (0.1 - p.x) * dt * 3; p.to = p.x; p.y += (1.75 - p.y) * dt * 3; p.tilt += (-0.5 - p.tilt) * dt * 3; }
        else if (p.leap) { p.leap += dt / 1.5; const k = Math.min(1, p.leap); p.y = -2.4 + Math.sin(k * PI) * 3.7; p.tilt = 0.9 - k * 1.9; p.x = p.to = 2.2 - k * 0.9; if (k >= 1) p.leap = 0; }
      }
      if (p.fade) { p.fk = cl((p.fk || 0) + Math.sign(p.fade) * dt * 0.8, 0, 1); p.body.scale.setScalar(Math.max(0.001, 1 - p.fk)); p.body.position.y = p.fk * 0.9; }
      p.step(dt);
    }
    if (this.wisp) { const w = this.wisp; if (w.up) w.up += dt; w.o = (w.o || 0) + ((w.up > 4.5 ? 0 : w.a) - (w.o || 0)) * dt * 2; const y = w.y + Math.sin(this.t * 1.6) * 0.1 + (w.up ? w.up * w.up * 0.22 : 0), x = w.x + Math.sin(this.t * 1.1) * 0.12 + (w.up ? Math.sin(w.up * 2.2) * 0.5 : 0); this.glow.classList.toggle('fly', !!w.up); this.glow.style.opacity = w.o; this.glow.style.transform = `translate(${innerWidth / 2 + x * this.px}px, ${this.base - y * this.px}px)`; }
    this.shakeK *= Math.exp(-dt * 5); const s = this.shakeK * 0.05; this.cam.position.x = Math.sin(this.t * 61) * s; this.cam.position.y = Math.cos(this.t * 47) * s; this.back.style.transform = `translate(${(Math.sin(this.t * 0.31) * 5 + Math.sin(this.t * 61) * s * 60).toFixed(1)}px, ${(Math.cos(this.t * 47) * s * 40).toFixed(1)}px) scale(1.02)`;
    this.renderer.render(this.scene, this.cam);
  }
  close(quick) {
    if (!this.on) return; this.on = false; this.ended = false; this.T.stop(); const el = this.el; for (const p of this.all) p.dispose(); this.all = []; this.scene = null; this.w = '';
    if (quick) el.remove(); else { el.classList.add('out'); setTimeout(() => el.remove(), 450); }
    // 막을 걷으면 그리는 이도 쉰다
    setTimeout(() => { if (!this.on && this.renderer) { this.renderer.dispose(); this.renderer.forceContextLoss(); this.renderer = null; } }, quick ? 20000 : 6000);
  }
}

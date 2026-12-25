// 바람벌의 회오리매(날개)와 탑게(여섯 다리). 두 발·네 발 뼈대와 다르게 생겨서 뼈대와 움직임을 따로 갖춘다
// 둘 다 setDown(on): 매는 땅에 처박혀 퍼덕이고, 게는 돌탑 무게에 뒤로 나자빠져 배를 드러낸다
import * as THREE from 'three';
import { Builder, RigModel, makeRig, makePose, mix } from './util.js';
import { shade, attackKind, windupDef, strikeDef, spinStrikeDef, resolveMonsterAction, blinkEyes, SIDES } from './monster.js';
import { Flesh, eye, lock, stroke, sm as sst } from './flesh.js';
import { horned } from './beasts.js';

const TAU = Math.PI * 2, PI = Math.PI, lerp = (a, b, t) => a + (b - a) * t, cl = (v, a, b) => (v < a ? a : v > b ? b : v), mixL = (a, b, t) => [a, b, cl(t, 0, 1)];
const ease = (t) => t * t * (3 - 2 * t);

// 넘어짐과 일어남: k 가 0(멀쩡함)..1(나자빠짐). 넘어질 때는 빠르게, 일어날 때는 천천히
class Fallen extends RigModel {
  constructor(p) {
    super({ rig: p.rig, geometry: p.geometry, glowGeometry: p.glowGeometry, scale: p.scale, height: p.height, bound: p.bound, toon: p.toon });
    this.proto = p; this.I = p.rig.index; this.stance = p.stance; this.deadPose = p.deadPose; this.eyesI = this.I.eyes; this._blink = 0.5 + Math.random() * 4; this.down = false; this.low = 0; this.ph = Math.random() * TAU;
    for (const d of p.dangles || []) this.addDangle(d.name, d);
  }
  setDown(on, now) { this.down = on; if (now) this.low = on ? 1 : 0; if (on && this.action) this.stop(); }
  sink(dt) { const on = this.down && !this.dead; this.low = cl(this.low + dt * (on ? 4.2 : -2.4), 0, 1); return on ? 1 - (1 - this.low) ** 2 : ease(this.low); }
  afterUpdate(dt) { blinkEyes(this, dt); }
  resolveAction(name, opts) { return resolveMonsterAction(this, name, opts); }
}
const proto = (o, Model, def) => ({ compiled: new Map(), kinds: (def.attacks || []).map((a) => (a.shape === 'haz' || a.shape === 'hop' ? a.shape : attackKind(a))), create() { return new Model(this); }, ...o });

// ================================================================== 회오리매
const FLY = 1.3;                                          // 몸이 떠 있는 높이(모델 기준)
// 눈먼 삼족오의 빛깔: 매의 갈색을 밤빛과 잉걸빛으로 바꾼다
const SUN = { '#6a4630': '#1a1830', '#c79a62': '#3a3a62', '#c79f70': '#6a3a4a', '#e6cfa2': '#3a3050', '#8a5e3a': '#2a2848', '#a87a4a': '#2e2c50', '#dcc090': '#3a3a62', '#b98a5a': '#5a5488', '#d9b987': '#7a4a5a', '#3a5a6e': '#c8481e', '#e9d7b0': '#ff9a3a', '#cdb084': '#8a3a2a', '#8d6646': '#242244', '#d8b684': '#5a5a98', '#e6d2a8': '#e8622a', '#6a6478': '#fff0b0' };
// 까마귀 부리: 굵고 길며 위가 둥글게 휜다. 두 눈은 길게 베인 흉터로 감겼고 흉터에서 잉걸빛이 샌다
function crowBill(B, G, F, H) {
  const c = '#2c2838', c2 = '#5a5270'; B.sweep([[0.08, 0.045, 0.058, 0.05, '#14121e'], [0.15, 0.05, 0.05, 0.05, c], [0.24, 0.045, 0.038, 0.044, c], [0.33, 0.022, 0.024, 0.03, c], [0.39, -0.015, 0.012, 0.016, c2], [0.405, -0.04, 0.003, 0.004, c2]].map(([z, y, rx, rz, col]) => ({ p: [0, y, z], rx, rz, col })), { seg: 11, bone: 'head', ref: [0, 1, 0], capStart: 'flat', capEnd: 'round' });
  B.sweep([[0.0, 0.0, 0.042], [0.1, -0.002, 0.034], [0.2, -0.008, 0.02], [0.27, -0.02, 0.004]].map(([z, y, r], i) => ({ p: [0, y, z], rx: r, rz: r * 0.55, col: i > 1 ? c2 : c })), { seg: 9, bone: 'jaw', ref: [0, 1, 0], capEnd: 'round' }); G.sweep([[0.02, 0.026], [0.1, 0.02], [0.17, 0.008]].map(([z, r]) => ({ p: [0, 0.018, z], rx: r, rz: 0.006, col: '#ff7a2a' })), { seg: 6, bone: 'jaw', ref: [0, 1, 0], capEnd: 'round' });
  if (Builder.replay) return;
  for (const s of [1, -1]) { const ray = (a, y) => [[0, H.y + 0.04, H.z + 0.02], [s, y, a]]; stroke(B, F, [ray(1.35, 0.16), ray(0.8, 0.1), ray(0.35, 0.13)], 0.012, '#08060f', { fat: 1, n: 9 }); stroke(G, F, [ray(1.15, 0.95), ray(0.85, 0.35), ray(0.72, -0.1), ray(0.5, -0.6)], 0.0085, '#ff8a3a', { fat: 1, n: 12, lift: 0.006 }); stroke(G, F, [ray(0.62, 0.55), ray(0.55, 0.1), ray(0.5, -0.25)], 0.005, '#ffcf6a', { fat: 1, n: 8, lift: 0.006 });
    for (let i = 0; i < 5; i++) lock(B, F, F.hit([0, H.y + 0.04, H.z + 0.05], [s * 0.7, 0.35 - i * 0.16, 0.75]), [s * 0.15, 0.05 - i * 0.05, 1], { len: 0.075, w: 0.012, up: 0.2, col: '#100e1c', tip: '#4a4a78', bone: 'head', line: false }); }
  for (let i = 0; i < 9; i++) { const u = (i % 3) - 1; lock(B, F, F.hit([0, H.y - 0.02, H.z - 0.02 - Math.floor(i / 3) * 0.05], [u * 0.5, -1, 0.35]), [u * 0.2, -1, 0.15], { len: 0.17, w: 0.03, up: 0.35, col: '#1a1830', tip: i % 2 ? '#c8481e' : '#4a4a78', bone: 'beard', line: false }); }
}
// 등 뒤의 깨진 해: 둘로 갈라진 고리와 꺼져 가는 빛살
function sunRing(B, G, look) {
  const R = 0.5; for (const [a0, a1] of [[0.5, 2.5], [2.75, 4.35], [4.6, 6.5]]) { const n = 12, P = (r, k) => Array.from({ length: n + 1 }, (_, i) => { const a = lerp(a0, a1, i / n); return { p: [Math.cos(a) * r, Math.sin(a) * r, 0], rx: k * Math.min(1, Math.min(i, n - i) * 0.6 + 0.25), rz: k * 0.5, col: '#4a2a34' }; }); B.sweep(P(R, 0.034), { seg: 7, bone: 'halo', ref: [0, 0, 1], capStart: 'round', capEnd: 'round' }); G.sweep(P(R - 0.03, 0.012).map((q) => ({ ...q, col: '#ffb04a' })), { seg: 5, bone: 'halo', ref: [0, 0, 1], capStart: 'round', capEnd: 'round' }); G.sweep(P(R + 0.034, 0.008).map((q) => ({ ...q, col: look.glow })), { seg: 5, bone: 'halo', ref: [0, 0, 1], capStart: 'round', capEnd: 'round' }); }
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU + 0.2, l = i % 2 ? 0.1 : 0.2; if (i % 7 === 3) continue; G.sweep([[0, 0.022], [0.4, 0.026], [1, 0.002]].map(([t, w]) => ({ p: [Math.cos(a + t * 0.18) * (R + 0.06 + l * t), Math.sin(a + t * 0.18) * (R + 0.06 + l * t), 0], rx: w, rz: 0.006, col: t > 0.5 ? '#e8481e' : '#ffb04a' })), { seg: 5, bone: 'halo', ref: [0, 0, 1], capStart: 'flat', capEnd: 'flat' }); }
}
export function buildHawk(def, look) {
  const sun = look.legs === 3, T = (c) => (sun && SUN[c]) || c, br = look.body, bD = sun ? '#100e1c' : '#4a3222', bL = sun ? '#4a4a78' : '#b08a5c', cream = look.belly, wind = sun ? look.glow : '#7fd4e8', beak = sun ? '#3a3448' : '#f0b23a', tal = sun ? '#e8b04a' : '#2a2430', LEG = sun ? [...SIDES, ['C', 0]] : SIDES;
  const E1 = 0.32, E2 = 0.36, rigDef = [['root', null, 0, 0, 0], ['body', 'root', 0, FLY, 0], ['chest', 'body', 0, 0.02, 0.16], ['neck', 'chest', 0, 0.06, 0.16], ['head', 'neck', 0, 0.09, 0.1], ['jaw', 'head', 0, -0.035, 0.1], ['eyes', 'head', 0, 0.045, 0.09], ['tail', 'body', 0, 0.02, -0.27], ['crest', 'head', 0, 0.1, -0.05]];
  for (const [n, s] of SIDES) rigDef.push(['wing' + n, 'chest', s * 0.13, 0.1, -0.02], ['fold' + n, 'wing' + n, s * E1, 0, -0.05], ['tip' + n, 'fold' + n, s * E2, 0, 0.08], ['leg' + n, 'body', s * 0.085, -0.13, -0.06], ['foot' + n, 'leg' + n, 0, -0.19, 0.0]);
  if (sun) rigDef.push(['legC', 'body', 0, -0.14, -0.13], ['footC', 'legC', 0, -0.19, 0], ['halo', 'chest', 0, 0.1, -0.24], ['beard', 'neck', 0, -0.05, 0.05]);
  const rig = makeRig(rigDef), B = new Builder(rig), G = new Builder(rig), W = (b) => rig.world[rig.index[b]], at = (b, p) => { const w = W(b); return [p[0] - w.x, p[1] - w.y, p[2] - w.z]; };
  // 몸: 어깨가 넓고 꼬리로 가늘어진다. 머리는 눈썹뼈가 튀어나와 매섭다
  const F = new Flesh(rig, { sym: true, k: 0.05, ao: 0.4 }), Y = FLY, C = W('chest'), H = W('head'), b = { bone: 'head' };
  F.ball([0, Y, -0.04], [0.15, 0.145, 0.27], { bone: 'body' }); F.ball([0, C.y + 0.0, C.z], [0.185, 0.175, 0.22], { bone: 'chest', k: 0.07 }); F.ball([0.1, C.y + 0.07, C.z], [0.1, 0.08, 0.14], { bone: 'chest', both: 1, k: 0.05 }); F.limb([0, Y, -0.2], [0, Y + 0.02, -0.4], 0.11, 0.05, { bone: 'tail', k: 0.05 });
  F.limb([0, C.y + 0.04, C.z + 0.12], [0, H.y - 0.01, H.z - 0.04], 0.125, 0.1, { bone: 'neck', k: 0.06 });
  F.ball([0, H.y + 0.03, H.z + 0.01], [0.098, 0.092, 0.125], { ...b, k: 0.03 }); F.ball([0, H.y + 0.012, H.z + 0.115], [0.056, 0.055, 0.07], { ...b, k: 0.035 }); F.limb([0.03, H.y + 0.082, H.z + 0.125], [0.088, H.y + 0.09, H.z + 0.02], 0.02, 0.022, { ...b, both: 1, k: 0.012 }); F.ball([0.07, H.y + 0.045, H.z + 0.1], [0.03, 0.026, 0.034], { ...b, both: 1, k: 0.015, cut: 1 });
  for (const s of [1]) { F.limb([s * 0.085, Y - 0.09, -0.05], [s * 0.088, Y - 0.29, -0.055], 0.085, 0.04, { bone: 'legL', both: 1, k: 0.04 }); } if (sun) { F.limb([0, Y - 0.1, -0.12], [0, Y - 0.3, -0.125], 0.085, 0.04, { bone: 'legC', k: 0.04 }); F.ball([0, H.y + 0.0, H.z + 0.02], [0.105, 0.1, 0.13], { ...b, k: 0.04 }); }
  // 가슴과 다리의 비늘무늬 깃: 반달 꼴로 엇갈리게
  const scal = (u, v) => { const r = Math.floor(v), x = u + (r % 2) * 0.5, fx = x - Math.floor(x) - 0.5, fy = v - r; return Math.hypot(fx * 1.25, (fy - 0.1) * 0.9) > 0.62 ? 1 : 0; };
  F.paint((x, y, z, nx, ny, nz) => {
    const inHead = z > H.z - 0.09 && y > H.y - 0.06;
    if (inHead) { const e = Math.hypot((Math.abs(x) - 0.075) / 0.05, (y - H.y - 0.03) / 0.035, 0); return y < H.y + 0.01 - (z - H.z) * 0.1 ? mixL(cream, T('#e6cfa2'), 0.4) : mixL(y > H.y + 0.06 ? T('#6a4630') : T('#c79a62'), bD, 0.75 * sst(1.4, 0.7, e)); }
    const under = sst(0.15, -0.35, ny - 0.35 * sst(0.1, 0.35, z)), k = scal(Math.atan2(x, 0.14) * 9, (y * 0.6 - z) * 15) * 0.55;
    return under > 0.5 ? mixL(cream, T('#c79f70'), 0.5 * k) : mixL(br, k ? bD : bL, k ? 0.4 : 0.22);
  });
  F.mesh(B, { cell: 0.03, fine: [{ box: [[-0.13, H.y - 0.1, H.z - 0.12], [0.13, H.y + 0.14, H.z + 0.2]], cell: 0.0135 }] });
  // 부리: 노란 뿌리에서 검게 휜 갈고리
  if (sun) crowBill(B, G, F, H); else B.sweep([[0.13, 0.03, 0.04, 0.036, beak], [0.165, 0.032, 0.036, 0.036, beak], [0.2, 0.022, 0.026, 0.033, T('#8a7a5a')], [0.232, 0.0, 0.018, 0.024, T('#3a3440')], [0.245, -0.03, 0.01, 0.014, '#2a2430'], [0.24, -0.055, 0.003, 0.004, '#2a2430']].map(([z, y, rx, rz, col]) => ({ p: [0, H.y + y - H.y, H.z + z - H.z], rx, rz, col })), { seg: 10, bone: 'head', ref: [0, 1, 0], capStart: 'flat', capEnd: 'round' });
  if (!sun) B.sweep([[0.03, 0.012, 0.028], [0.07, 0.008, 0.022], [0.115, 0.0, 0.006]].map(([z, y, r], i) => ({ p: [0, y, z], rx: r, rz: r * 0.55, col: i > 1 ? T('#5a5248') : T('#d89a30') })), { seg: 8, bone: 'jaw', ref: [0, 1, 0], capEnd: 'round' });
  if (!sun) for (const s of [1, -1]) eye(B, G, [s * 0.082, H.y + 0.046, H.z + 0.098], [s * 0.86, 0.06, 0.6], s, { w: 0.033, up: 0.024, lo: 0.021, bulge: 1.7, lw: 0.008, tilt: 0.22, frown: 0.9, line: '#1c1216', col: look.eyes, iris: '#ffae1e', irisR: 0.02, pupil: 'round', pc: '#120c10' });
  // 뒤로 뻗친 머리깃: 끝이 바람빛이다
  for (const [x, y, l, c] of [[0, 0.02, 0.3, wind], [0.03, 0.01, 0.24, T('#8a5e3a')], [-0.03, 0.01, 0.24, T('#8a5e3a')], [0.055, -0.015, 0.19, bD], [-0.055, -0.015, 0.19, bD]]) B.sweep([[0, 0, 0.012], [0.35, 0.05, 0.026], [0.75, 0.045, 0.018], [1, 0.01, 0.003]].map(([t, u, r], i) => ({ p: [x * (1 + t * 0.9), y + u, -l * t], rx: r, rz: 0.006, col: i > 1 ? c : T('#6a4630') })), { seg: 6, bone: 'crest', ref: [0, 1, 0], capEnd: 'round' });
  // 목덜미 깃털
  for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) { const a = -0.35 + ((i + (r % 2) * 0.5) / 8.5) * (PI + 0.7), dir = [Math.cos(a), Math.sin(a), 0], q = F.hit([0, C.y + 0.055, C.z + 0.17 - r * 0.075], dir); lock(B, F, q, [dir[0] * 0.2, dir[1] * 0.1 - 0.1, -1], { len: 0.12, w: 0.036, up: 0.28, col: r === 0 ? T('#c79a62') : r === 1 ? T('#a87a4a') : br, tip: r === 0 ? cream : bL, bone: r ? 'chest' : 'neck', line: r === 1 }); }
  // 가슴과 등에 겹겹이 덮인 작은 깃
  for (let r = 0; r < 7; r++) for (let i = 0; i < 7; i++) { const u = ((i + (r % 2) * 0.5) - 3.25) / 3.25, bk = r > 4, z = bk ? C.z - 0.02 - (r - 5) * 0.15 : C.z + 0.13 - r * 0.085, q = F.hit([0, bk ? Y : C.y, z], [u * (bk ? 0.8 : 1), bk ? 1 : -1, bk ? 0 : 0.5]); lock(B, F, q, bk ? [0, 0, -1] : [u * 0.2, -0.75, -1], { len: 0.1, w: 0.034, up: 0.16, col: bk ? br : cream, tip: bk ? bL : (i + r) % 2 ? T('#b98a5a') : T('#d9b987'), line: false }); }
  // 깃 하나: p 에서 d 쪽으로 l 만큼. up 은 두께 방향
  const quill = (bone, p, d, l, w, c0, c1, c2, o = {}) => { const n = Math.hypot(...d), u = d.map((v) => v / n), cv = o.curve || 0, q = (t) => [p[0] + u[0] * l * t, p[1] + u[1] * l * t + cv * t * t * l, p[2] + u[2] * l * t]; B.sweep([[0, 0.35, c0], [0.18, 0.92, c0], [0.55, 1, c1], [0.82, 0.82, c2], [0.95, 0.45, c2], [1, 0.08, c2]].map(([t, k, col]) => ({ p: at(bone, q(t)), rx: w * k, rz: (o.th || 0.007) * (1 - t * 0.5), col })), { seg: 6, bone, ref: o.ref || [0, 1, 0], capStart: 'flat', capEnd: 'flat' }); };
  if (sun) sunRing(B, G, look);
  for (const [n, s] of SIDES) {
    const a = W('wing' + n), e = W('fold' + n), t = W('tip' + n), P = (q, y = 0) => [q.x, q.y + y, q.z];
    // 앞날개 뼈대살
    B.sweep([[a, 0.055, 'wing', -0.05], [a, 0.06, 'wing', 0.06], [e, 0.042, 'fold', 0], [t, 0.032, 'tip', 0]].map(([q, r, bn, o]) => ({ p: [q.x + s * o, q.y, q.z], rx: r * 0.95, rz: r * 0.72, col: br, w: { [bn + n]: 1 } })), { seg: 9, ref: [0, 1, 0], capStart: 'round' });
    B.sweep([[t, 0.032, 0], [t, 0.024, 0.12], [t, 0.008, 0.22]].map(([q, r, o]) => ({ p: [q.x + s * o, q.y, q.z - o * 0.12], rx: r, rz: r * 0.7, col: br, w: { ['tip' + n]: 1 } })), { seg: 8, ref: [0, 1, 0], capEnd: 'round' });
    // 첫째 날개깃 9장: 끝이 손가락처럼 갈라지고 바람빛으로 물든다
    for (let i = 0; i < 9; i++) { const k = i / 8, ang = lerp(0.06, 1.32, Math.pow(k, 0.9)), p = [t.x + s * lerp(0.2, -0.02, k), t.y - 0.004 - i * 0.003, t.z - 0.02 - k * 0.02], l = lerp(0.62, 0.46, k) * (i === 0 ? 0.84 : 1); quill('tip' + n, p, [s * Math.cos(ang), 0.03, -Math.sin(ang)], l, 0.046, bD, br, i < 6 ? (i % 2 ? T('#3a5a6e') : wind) : bD, { curve: 0.12 }); if (i < 6) B.sweep([0.3, 0.5, 0.7].map((v) => ({ p: at('tip' + n, [p[0] + s * Math.cos(ang) * l * v, p[1] + 0.012 + (0.03 + 0.12 * v) * v * l, p[2] - Math.sin(ang) * l * v]), rx: 0.004, rz: 0.003, col: T('#e6d2a8') })), { seg: 4, bone: 'tip' + n, ref: [0, 1, 0] }); }
    // 둘째 날개깃 8장과 어깨 깃 5장
    for (let i = 0; i < 8; i++) { const k = i / 7, p = [lerp(t.x, e.x, k), lerp(t.y, e.y, k) - 0.028, lerp(t.z, e.z, k) - 0.02]; quill('fold' + n, p, [s * lerp(0.2, -0.06, k), -0.02, -1], lerp(0.45, 0.4, k), 0.045, bD, br, i % 2 ? T('#e9d7b0') : T('#cdb084'), { curve: 0.04 }); }
    for (let i = 0; i < 6; i++) { const k = i / 5, p = [lerp(e.x, a.x, k), a.y - 0.03, lerp(e.z, a.z, k) - 0.02]; quill('wing' + n, p, [s * lerp(-0.02, -0.2, k), -0.03, -1], lerp(0.4, 0.33, k), 0.05, bD, br, i % 2 ? T('#e9d7b0') : T('#cdb084'), { curve: 0.02 }); }
    // 덮깃 두 겹
    for (const [N, l, dy, c0, c1] of [[15, 0.26, 0.014, br, bL], [16, 0.15, 0.03, T('#8d6646'), T('#d8b684')]]) for (let i = 0; i < N; i++) { const k = i / (N - 1), f = k * 3, [q0, q1, bn, fr] = f < 1 ? [{ x: t.x + s * 0.17, y: t.y, z: t.z - 0.02 }, t, 'tip', f] : f < 2 ? [t, e, 'fold', f - 1] : [e, a, 'wing', f - 2], p = [lerp(q0.x, q1.x, fr), lerp(q0.y, q1.y, fr) + dy, lerp(q0.z, q1.z, fr) + 0.015], sw = f < 1 ? lerp(1.0, 0.32, fr) : f < 2 ? lerp(0.32, 0, fr) : -0.12; quill(bn + n, p, [s * sw, -0.06, -1], l, 0.036, c0, c0, i % 3 ? c1 : mix(c1, cream, 0.5), { th: 0.009 }); }
  }
  for (const [n, s] of LEG) {
    // 발: 노란 발가락 넷과 검은 발톱
    const ft = W('foot' + n), Q = (x, y, z) => at('foot' + n, [ft.x + x, ft.y + y, ft.z + z]); B.sweep([[0.04, 0.026], [-0.04, 0.02], [-0.085, 0.024]].map(([y, r]) => ({ p: Q(0, y, 0.0), r, col: beak })), { seg: 8, bone: 'foot' + n, capEnd: 'round' });
    for (const [ax, l] of [[0, 0.1], [0.75, 0.085], [-0.75, 0.085], [PI, 0.075]]) { const dx = Math.sin(ax), dz = Math.cos(ax); B.sweep([[0, -0.085, 0.017], [0.55, -0.075, 0.016], [1, -0.1, 0.015]].map(([u, y, r]) => ({ p: Q(dx * l * u, y, dz * l * u), r, col: beak })), { seg: 7, bone: 'foot' + n, ref: [0, 1, 0], capEnd: 'round' }); horned(B, 'foot' + n, [[l, -0.098], [l + 0.04, -0.105], [l + 0.055, -0.16]].map(([r, y]) => [ft.x + dx * r, ft.y + y, ft.z + dz * r]), 0.014, tal, { n: 3, seg: 6, tip: T('#6a6478') }); }
    // 허벅지 깃
    for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) { const an = (i + (r % 2) * 0.5) / 6 * TAU, q = [s * 0.087 + Math.cos(an) * (0.08 - r * 0.016), Y - 0.13 - r * 0.055, (s ? -0.052 : -0.122) + Math.sin(an) * (0.082 - r * 0.016)]; lock(B, F, { p: q, n: [Math.cos(an), 0.1, Math.sin(an)] }, [0, -1, 0], { len: 0.09, w: 0.03, up: 0.2, col: r ? cream : T('#dcc090'), tip: i % 2 ? cream : T('#b98a5a'), bone: 'leg' + n, line: false }); }
  }
  // 꼬리깃 9장: 띠무늬 부채
  for (let i = 0; i < 9; i++) { const u = (i - 4) / 4, an = u * 0.52, l = 0.54 - Math.abs(u) * 0.08, p = [u * 0.05, Y + 0.03 - Math.abs(u) * 0.012, -0.36], d = [Math.sin(an), -0.03, -Math.cos(an)]; for (const [v0, v1, c] of [[0, 0.4, br], [0.36, 0.52, T('#e6d2a8')], [0.5, 0.68, bD], [0.66, 0.8, T('#e6d2a8')], [0.78, 1, i % 2 ? T('#3a5a6e') : wind]]) B.sweep([v0, (v0 + v1) / 2, v1].map((v) => ({ p: at('tail', [p[0] + d[0] * l * v, p[1] + d[1] * l * v + v0 * 0.004 + (i % 2) * 0.006, p[2] + d[2] * l * v]), rx: 0.042 * (v < 0.1 ? 0.5 : v > 0.97 ? 0.55 : 0.82 + 0.25 * v), rz: 0.006, col: c })), { seg: 6, bone: 'tail', ref: [0, 1, 0], capStart: 'flat', capEnd: 'flat' }); }
  const geometry = B.build(), glowGeometry = G.build(), I = rig.index;
  // ---- 자세. 날개: wing z(+왼 = 위로), y(+왼 = 뒤로 젖힘은 반대부호) → 양쪽을 한꺼번에 적는다
  const X = (o) => { const r = {}; for (const k in o) { const v = o[k]; if (['wing', 'fold', 'tip'].includes(k)) { r[k + 'L'] = v; r[k + 'R'] = [v[0], -v[1], -v[2]]; } else if (k === 'leg' || k === 'foot') { r[k + 'L'] = v; r[k + 'R'] = [v[0], -(v[1] || 0), -(v[2] || 0)]; if (sun) r[k + 'C'] = [v[0] + (k === 'leg' ? 0.12 : 0), 0, 0]; } else r[k] = v; } return r; };
  const stance = makePose(rig, null, X({ body: [-0.5, 0, 0], neck: [0.28, 0, 0], head: [0.26, 0, 0], tail: [0.45, 0, 0], leg: [0.55, 0, 0.06], foot: [0.2, 0, 0], wing: [0, 0, 0.1], fold: [0, 0, 0], tip: [0, 0, 0], jaw: [0.05, 0, 0] }));
  const deadPose = makePose(rig, null, { ...X({ body: [-0.12, 0.2, 0.42], neck: [0.3, 0.5, 0.3], head: [0.25, 0.3, 0.2], tail: [0.1, 0, 0], leg: [0.9, 0, 0.2], jaw: [0.3, 0, 0] }), wingL: [0, 0.35, -0.42], foldL: [0, -0.2, 0.1], tipL: [0, -0.3, 0.04], wingR: [0, 0.1, -0.12], foldR: [0, 0.3, -0.1], tipR: [0, 0.2, -0.3], root: [0, -(FLY - 0.17), 0] });
  const S = {
    clawW: X({ root: [0, 0.22, -0.18], body: [-1.0, 0, 0], neck: [0.55, 0, 0], head: [0.4, 0, 0], jaw: [0.5, 0, 0], tail: [0.8, 0, 0], leg: [0.5, 0, 0.1], foot: [0.5, 0, 0], wing: [0, -0.25, 0.85], fold: [0, 0, 0.25], tip: [0, 0, 0.15] }),
    clawS: X({ root: [0, -0.35, 0.35], body: [-1.15, 0, 0], neck: [0.75, 0, 0], head: [0.35, 0, 0], jaw: [0.8, 0, 0], tail: [0.2, 0, 0], leg: [-0.75, 0, 0.14], foot: [-0.6, 0, 0], wing: [0, 0.5, -0.45], fold: [0, 0.35, -0.2], tip: [0, 0.3, -0.2] }),
    diveW: X({ root: [0, 1.0, -0.4], body: [0.35, 0, 0], neck: [-0.1, 0, 0], head: [0, 0, 0], jaw: [0.35, 0, 0], tail: [0.3, 0, 0], leg: [1.0, 0, 0], foot: [0.8, 0, 0], wing: [0, -0.45, 0.7], fold: [0, 0.5, 0.3], tip: [0, -0.7, 0.1] }),
    diveS: X({ root: [0, -0.55, 0.3], body: [0.05, 0, 0], neck: [-0.05, 0, 0], head: [0.05, 0, 0], jaw: [0.9, 0, 0], tail: [-0.1, 0, 0], leg: [-0.7, 0, 0.06], foot: [-0.7, 0, 0], wing: [0, -0.62, 0.22], fold: [0, 0.35, -0.05], tip: [0, -1.0, 0] }),
    fanW: X({ root: [0, 0.35, -0.25], body: [-0.95, 0, 0], neck: [0.5, 0, 0], head: [0.4, 0, 0], jaw: [0.4, 0, 0], tail: [0.6, 0, 0], leg: [0.7, 0, 0], wing: [0, -0.75, 0.7], fold: [0, -0.3, 0.2], tip: [0, -0.2, 0.2] }),
    fanS: X({ root: [0, 0.0, 0.15], body: [-0.8, 0, 0], neck: [0.45, 0, 0], head: [0.3, 0, 0], jaw: [0.8, 0, 0], tail: [0.9, 0, 0], leg: [0.2, 0, 0], wing: [0, 0.95, -0.15], fold: [0, 0.55, -0.1], tip: [0, 0.35, 0] }),
    hopW: X({ root: [0, -0.25, 0], body: [-0.6, 0, 0], neck: [0.4, 0, 0], head: [0.2, 0, 0], wing: [0, -0.1, 0.95], fold: [0, 0, 0.35], tip: [0, 0, 0.3] }), hopS: X({ root: [0, 0.6, -0.1], body: [-0.95, 0, 0], neck: [0.5, 0, 0], leg: [0.2, 0, 0], wing: [0, 0.2, -0.6], fold: [0, 0, -0.3], tip: [0, 0, -0.3] }),
    hit: X({ root: [0, 0.05, -0.12], body: [-0.85, 0.2, 0.15], neck: [-0.1, 0.3, 0], head: [-0.3, 0.2, 0.2], jaw: [0.7, 0, 0], wing: [0, -0.2, 0.5], leg: [0.2, 0, 0.2] }),
  };
  const beat = (A, f) => ({ fn(Q, u, t) { const w = Math.sin(t * f) * A; Q[I.wingL * 3 + 2] += w; Q[I.wingR * 3 + 2] -= w; const v = Math.sin(t * f - 0.9) * A * 0.8; Q[I.foldL * 3 + 2] += v; Q[I.foldR * 3 + 2] -= v; Q[I.tipL * 3 + 2] += v; Q[I.tipR * 3 + 2] -= v; Q[rig.PY] -= w * 0.12; } });
  const defs = {
    'windup:arc': windupDef(S.clawW, beat(0.18, 20)), 'strike:arc': strikeDef(S.clawW, S.clawS), 'windup:charge': windupDef(S.diveW, beat(0.12, 24)), 'strike:charge': strikeDef(S.diveW, S.diveS), 'windup:haz': windupDef(S.fanW, beat(0.12, 22)), 'strike:haz': { keys: [[0, S.fanW], [0.3, S.fanS, 'in'], [0.6, S.fanW, 'out'], [0.88, S.fanS, 'in']] },
    'windup:hop': windupDef(S.hopW), 'strike:hop': strikeDef(S.hopW, S.hopS), hit: { keys: [[0.3, S.hit, 'snap']] },
    ...(sun ? { 'windup:leap': windupDef(S.hopW), 'strike:leap': strikeDef(S.hopW, S.clawS), 'windup:proj': windupDef(S.fanW, beat(0.12, 22)), 'strike:proj': strikeDef(S.fanW, S.fanS), 'windup:circle': windupDef(S.clawW, beat(0.2, 26)), 'strike:circle': strikeDef(S.clawW, S.fanS) } : null),
  };
  return proto({ rig, geometry, glowGeometry, height: FLY + 0.42, scale: look.scale || 1, stance, deadPose, bound: new THREE.Sphere(new THREE.Vector3(0, 1.1, 0), 2.6), toon: sun ? { rim: 0.95, detail: { s: 2.2, a: 0.2, w: 0.3, fur: true }, spec: { k: 0.06, p: 26 } } : { rim: 0.7, detail: { s: 2.6, a: 0.2, w: 0.3, fur: true } }, dangles: [{ name: 'crest', rest: [0, 0.35, -1], grav: 0.12, hold: 1.2, drag: 0.06, k: 80, damp: 6, max: 0.7 }, ...(sun ? [{ name: 'beard', rest: [0, -1, 0.3], grav: 0.6, hold: 0.8, drag: 0.08, k: 60, damp: 5, max: 0.8 }] : [])], defs, shake: [I.neck, I.head] }, HawkModel, def);
}

class HawkModel extends Fallen {
  locomotion(P, t, m, dt) {
    const I = this.I, rig = this.rig, L = this.sink(dt), f = 1 - L; P.set(this.stance);
    // 날갯짓: 떠 있을 때는 크고 느리게, 나아갈 때는 몇 번 치고 미끄러진다
    this.ph += dt * lerp(8.6, 10.5, m) * (0.55 + 0.45 * f); const ph = this.ph, gl = m * sst(0.35, 0.75, 0.5 + 0.5 * Math.sin(ph * 0.21)), A = 0.62 * (1 - gl * 0.85) * f, w = Math.sin(ph), v = Math.sin(ph - 0.75), q = Math.sin(ph - 1.35);
    const set = (n, k, a) => { P[I[n + 'L'] * 3 + k] += a; P[I[n + 'R'] * 3 + k] -= a; };
    set('wing', 2, A * w + 0.06 * gl); set('fold', 2, A * 0.75 * v); set('tip', 2, A * 0.7 * q); P[I.wingL * 3] += A * 0.3 * Math.cos(ph); P[I.wingR * 3] += A * 0.3 * Math.cos(ph); set('wing', 1, -0.12 * m); set('tip', 1, -0.35 * m * f);
    P[rig.PY] += (-0.075 * w * (1 - gl) + 0.05 * Math.sin(t * 1.3 + this.seed)) * f; P[rig.PX] += 0.06 * Math.sin(t * 0.9 + this.seed) * (1 - m) * f;
    P[I.body * 3] += 0.42 * m + 0.04 * w; P[I.neck * 3] -= 0.18 * m; P[I.head * 3] -= 0.22 * m; P[I.tail * 3] += -0.35 * m + 0.08 * Math.sin(ph - 1); P[I.legL * 3] += 0.5 * m; P[I.legR * 3] += 0.5 * m; if (I.legC) { P[I.legC * 3] += 0.5 * m + 0.08 * Math.sin(t * 1.9); P[I.halo * 3] += 0.5; P[I.halo * 3 + 2] += t * 0.12; } P[I.body * 3 + 2] += -this.turn * 0.35 * f;
    P[I.head * 3 + 1] += 0.35 * Math.sin(t * 0.7 + this.seed) * (1 - m) * f;
    if (L > 0) { // 땅에 처박혔다: 날개를 늘어뜨리고 버둥댄다
      const s = Math.sin(t * 9), g = Math.max(0, Math.sin(t * 2.6)); P[rig.PY] = lerp(P[rig.PY], -(FLY - 0.2) + 0.04 * g, L); P[I.body * 3] = lerp(P[I.body * 3], -0.12, L); P[I.body * 3 + 2] = lerp(P[I.body * 3 + 2], 0.16 + 0.05 * s * g, L); P[I.neck * 3] = lerp(P[I.neck * 3], -0.1, L); P[I.head * 3 + 1] = lerp(P[I.head * 3 + 1], 0.5 * Math.sin(t * 5), L); P[I.head * 3 + 2] = 0.25 * L * Math.sin(t * 3.4); P[I.jaw * 3] = lerp(P[I.jaw * 3], 0.35, L); P[I.tail * 3] = lerp(P[I.tail * 3], 0.12, L); P[I.legL * 3] = P[I.legR * 3] = lerp(P[I.legL * 3], 1.1, L);
      for (const [n, k] of [['L', 1], ['R', -1]]) { P[I['wing' + n] * 3 + 2] += k * L * (-0.02 + 0.32 * g * Math.max(0, s)); P[I['wing' + n] * 3 + 1] += k * L * (n === 'L' ? 0.1 : -0.35); P[I['fold' + n] * 3 + 2] += k * L * (0.05 + 0.2 * g * s); P[I['tip' + n] * 3 + 2] -= k * L * 0.12; }
    }
  }
}

// ================================================================== 소라게가 쓴 옹기 항아리: 뒤로 비스듬히 누운 독. 손가락으로 훑은 물결무늬와 금줄, 이 빠진 전
const POT = [[0, 0.3], [0.015, 0.335], [0.05, 0.345], [0.08, 0.32], [0.1, 0.285], [0.15, 0.31], [0.24, 0.4], [0.36, 0.46], [0.5, 0.475], [0.64, 0.445], [0.78, 0.375], [0.9, 0.295], [0.95, 0.265], [0.96, 0.2], [0.955, 0]];
const PU = [0, 0.56, -0.83], PM = [0, -0.02, 0.24];
function potShell(B, G, F, at, look) {
  const l = Math.hypot(...PU), u = PU.map((v) => v / l), side = [1, 0, 0], up = [0, -u[2], u[1]], rad = (t) => { for (let i = 1; i < POT.length; i++) if (t <= POT[i][0]) return lerp(POT[i - 1][1], POT[i][1], (t - POT[i - 1][0]) / (POT[i][0] - POT[i - 1][0] || 1)); return 0; };
  const P = (t, a, k = 1) => { const r = rad(t) * k; return [PM[0] + u[0] * t + (side[0] * Math.cos(a) + up[0] * Math.sin(a)) * r, PM[1] + u[1] * t + (side[1] * Math.cos(a) + up[1] * Math.sin(a)) * r, PM[2] + u[2] * t + (side[2] * Math.cos(a) + up[2] * Math.sin(a)) * r]; }, C = (t) => PM.map((v, i) => v + u[i] * t), b = { bone: 'tw1' };
  const gl = ['#5a3020', '#6e3c26', '#824a2c', '#6a3a24'], ringOf = (t, i) => ({ p: C(t), r: rad(t), col: t < 0.09 ? '#8a5232' : t > 0.88 ? '#4a2a1e' : mix(gl[i % 4], '#a8663a', 0.35 * Math.sin(t * 5)) });
  B.sweep(POT.slice(1).map(([t], i) => ringOf(t, i)), { seg: 24, ...b, ref: up }); B.sweep([[0.02, 0.33, '#8a5232'], [0.03, 0.3, '#5a3020'], [0.1, 0.262, '#2a1610'], [0.3, 0.3, '#160c0a'], [0.32, 0.01, '#160c0a']].map(([t, r, col]) => ({ p: C(t), r, col })), { seg: 22, ...b, ref: up });
  const loop = (Bd, f, r, col, n = 60) => Bd.sweep(Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * TAU, [t, k] = f(a); return { p: P(t, a, k), r, col }; }), { seg: 5, ...b, ref: u });
  for (const [t0, am, w] of [[0.33, 0.03, 9], [0.375, 0.03, 9], [0.64, 0.022, 7]]) loop(B, (a) => [t0 + am * Math.sin(a * w), 1.004], 0.0085, '#c08a54'); loop(B, () => [0.24, 1.006], 0.007, '#a06a3e'); loop(B, () => [0.77, 1.006], 0.007, '#a06a3e');
  // 금줄: 왼새끼에 붉은 고추와 숯, 흰 종이
  for (const o of [0, PI]) loop(B, (a) => [0.175 + 0.02 * Math.cos(a * 24 + o), 1.05 + 0.05 * Math.sin(a * 24 + o)], 0.021, o ? '#d8b26a' : '#b48c48', 110);
  [[1.1, 0], [1.55, 1], [2.0, 0], [0.62, 2], [2.5, 2], [0.15, 0], [3.0, 1]].forEach(([a, k]) => { const p = P(0.2, a, 1.08), d = [0, -0.16, 0.02], n = [p[0] * 0.25, 0.02, 0.0]; if (k === 0) B.sweep([[0, 0.012, '#4a7a34'], [0.12, 0.026, '#d8321e'], [0.5, 0.024, '#e8442a'], [1, 0.004, '#b81e14']].map(([t, r, col]) => ({ p: [p[0] + n[0] * t, p[1] + d[1] * t, p[2] + 0.05 + d[2] * t], r, col })), { seg: 7, ...b, capStart: 'round', capEnd: 'round' }); else if (k === 1) B.tube([p[0], p[1], p[2] + 0.05], [p[0] + n[0], p[1] - 0.13, p[2] + 0.06], 0.022, 0.02, 6, '#2a2624', b); else B.box(0.07, 0.15, 0.006, '#fbf6e8', { ...b, pos: [p[0] + n[0] * 0.5, p[1] - 0.08, p[2] + 0.06], rot: [0.1, p[0] * 0.8, 0.1] }); });
  // 금 간 자리와 이 빠진 전, 붙어 사는 따개비
  const crack = (pts) => { for (let i = 1; i < pts.length; i++) { const [a, c] = [P(...pts[i - 1], 1.004), P(...pts[i], 1.004)]; B.tube(a, c, 0.009 * (1 - i / pts.length) + 0.003, 0.008 * (1 - i / pts.length) + 0.002, 4, '#1e100c', b); } }; crack([[0.06, 1.25], [0.2, 1.32], [0.27, 1.18], [0.4, 1.36], [0.5, 1.22], [0.6, 1.3]]); crack([[0.4, 1.36], [0.46, 1.58], [0.55, 1.62]]); crack([[0.62, 2.4], [0.7, 2.2], [0.82, 2.3]]);
  B.add(new THREE.TetrahedronGeometry(0.06), '#2a1610', { ...b, pos: P(0.02, 1.25), flat: true });
  for (const [t, a, r] of [[0.52, 0.5, 0.05], [0.6, 0.62, 0.036], [0.45, 0.3, 0.03], [0.7, 2.7, 0.045], [0.62, 2.95, 0.03]]) { const p0 = P(t, a), p1 = P(t, a, 1 + (r * 1.1) / rad(t)); B.sweep([[0, 1], [0.6, 0.76], [1, 0.48], [0.8, 0.3]].map(([y, k], i) => ({ p: p0.map((v, j) => lerp(v, p1[j], y)), r: r * k, col: i > 2 ? '#3a4a50' : i === 2 ? '#fbf4e6' : '#d6cdbc' })), { seg: 7, ...b, capStart: 'flat', capEnd: 'flat' }); }
  // 항아리 속에 감춘 말랑한 꽁무니: 깨지면 드러난다
  const T = new Flesh(B.rig, { sym: false, k: 0.05, ao: 0.35 }), y0 = CY + 0.2; T.ball([0, y0 - 0.06, -0.2], [0.2, 0.17, 0.2], { bone: 'body' }); T.tube([[0, y0 + 0.02, -0.32], [0.02, y0 + 0.12, -0.46], [0.06, y0 + 0.27, -0.47], [0.08, y0 + 0.32, -0.36], [0.06, y0 + 0.27, -0.28]], [0.17, 0.145, 0.115, 0.075, 0.03], { bone: 'body', k: 0.03 });
  T.paint((x, y, z, nx, ny) => [mix('#ffc4b0', '#ffe4d4', 0.5 + 0.5 * ny), '#f08a78', 0.55 * Math.pow(Math.abs(Math.sin(z * 15 + y * 9)), 5)]); T.mesh(B, { cell: 0.042 });
}
// ================================================================== 탑게
const CY = 0.42, LA = 0.42, LB = 0.56;                    // 몸 높이, 다리 두 마디
const LEGS = [[0.42, 0.13, 0.62, 0.42], [0.47, -0.05, 0.78, -0.06], [0.42, -0.23, 0.66, -0.5]];          // 엉덩이 x z, 발 디디는 자리 x z
export function buildCrab(def, look) {
  const red = look.skin, dk = shade(red, -0.2), lt = '#f0925c', cream = look.belly, st = look.stone || '#9a8a78', stD = shade(st, -0.22), stL = shade(st, 0.14), moss = '#7d9a52', tipc = '#2c2028';
  const rigDef = [['root', null, 0, 0, 0], ['body', 'root', 0, CY, 0], ['tw1', 'body', 0, 0.24, -0.08], ['tw2', 'tw1', 0, 0.36, 0], ['tw3', 'tw2', 0, 0.28, 0], ['mouth', 'body', 0, 0.0, 0.44]];
  for (const [n, s] of SIDES) {
    LEGS.forEach(([x, z], i) => rigDef.push([`hp${n}${i}`, 'body', s * x, -0.03, z], [`kn${n}${i}`, `hp${n}${i}`, s * LA, 0, 0]));
    const k = s > 0 ? 1 : 0.72; rigDef.push(['stalk' + n, 'body', s * 0.15, 0.11, 0.4], ['arm' + n, 'body', s * 0.44, 0.0, 0.3], ['fore' + n, 'arm' + n, s * 0.2, 0.02, 0.1], ['hand' + n, 'fore' + n, 0, 0, 0.24 * k], ['fing' + n, 'hand' + n, s * 0.05 * k, 0.12 * k, 0.2 * k]);
  }
  rigDef.push(['eyes', 'body', 0, 0.28, 0.42]);
  const rig = makeRig(rigDef), B = new Builder(rig), G = new Builder(rig), W = (b) => rig.world[rig.index[b]], at = (b, p) => { const w = W(b); return [p[0] - w.x, p[1] - w.y, p[2] - w.z]; };
  // 등딱지: 옆으로 넓고 앞 가장자리에 톱니가 선다
  const F = new Flesh(rig, { sym: true, k: 0.05, ao: 0.55 }), b = { bone: 'body' };
  F.ball([0, CY + 0.03, -0.04], [0.62, 0.17, 0.46], b); F.ball([0, CY + 0.12, -0.08], [0.46, 0.16, 0.36], { ...b, k: 0.08 }); F.ball([0.26, CY + 0.13, 0.12], [0.17, 0.1, 0.15], { ...b, both: 1, k: 0.05 }); F.ball([0, CY - 0.08, -0.02], [0.46, 0.13, 0.38], { ...b, k: 0.05 }); F.ball([0, CY + 0.06, 0.36], [0.24, 0.1, 0.12], { ...b, k: 0.05 });
  for (let i = 0; i < 6; i++) { const a = -0.05 + i * 0.2, x = Math.cos(a) * 0.6, z = Math.sin(a) * 0.44 - 0.03; F.limb([x * 0.92, CY + 0.05, z * 0.92], [x * 1.14, CY + 0.075, z * 1.14 + 0.03], 0.05, 0.012, { ...b, both: 1, k: 0.02 }); }
  F.ball([0.5, CY - 0.03, 0.3], [0.1, 0.09, 0.09], { ...b, both: 1, k: 0.03, cut: 1 });
  const bl = (x, y, z) => 0.5 + 0.5 * Math.sin(x * 17 + z * 11) * Math.sin(z * 19 - x * 7 + y * 5);
  F.paint((x, y, z, nx, ny) => (ny < -0.12 && y < CY + 0.02 ? mixL(cream, '#d8a878', 0.5 * sst(0.3, 0.55, Math.abs(x)) + (Math.abs(Math.sin(z * 26)) < 0.16 ? 0.5 : 0)) : mixL(bl(x, y, z) > 0.72 ? lt : red, dk, 0.55 * sst(0.55, 0.15, bl(x * 0.7, y, z * 0.7)) + 0.4 * sst(0.1, -0.1, ny))));
  // 배딱지(꼬리 마디): 세모꼴 선
  F.mark((x, y, z) => (y > CY - 0.1 ? 1 : Math.abs(Math.abs(x) - (0.2 - (z + 0.3) * 0.28)) - 0.007 + (z > 0.3 || z < -0.32 ? 1 : 0)), '#a87048');
  F.mesh(B, { cell: 0.044, fine: [{ box: [[-0.36, CY - 0.1, 0.2], [0.36, CY + 0.26, 0.56]], cell: 0.026 }] });
  // 눈: 자루 끝에 새까만 구슬눈. 입: 거품과 턱다리
  for (const [n, s] of SIDES) {
    const o = W('stalk' + n), bn = 'stalk' + n; B.sweep([[0, 0.052, dk], [0.07, 0.038, red], [0.15, 0.042, red], [0.175, 0.05, lt]].map(([y, r, col]) => ({ p: [s * y * 0.25, y, y * 0.18], r, col })), { seg: 10, bone: bn }); void o;
    B.orb(0.07, look.eyes, { bone: bn, pos: [s * 0.055, 0.225, 0.045] }, 16, 12); G.orb(0.021, '#fff', { bone: bn, pos: [s * 0.055 + 0.022, 0.258, 0.099] }, 8, 6); G.orb(0.01, look.glow, { bone: bn, pos: [s * 0.055 - 0.02, 0.2, 0.108] }, 6, 5);
    B.sweep(Array.from({ length: 9 }, (_, i) => { const a = -0.3 + (i / 8) * (PI + 0.6); return { p: [s * 0.055 + Math.cos(a) * 0.066, 0.225 + Math.sin(a) * 0.066 + 0.006, 0.035], r: 0.017, col: dk }; }), { seg: 6, bone: bn, ref: [0, 0, 1], capStart: 'round', capEnd: 'round' });
    for (const [x, l] of [[0.045, 0.15], [0.12, 0.13]]) B.sweep([[0, 0, 0.034], [0.3, 0.045, 0.036], [0.75, 0.05, 0.026], [1, 0.02, 0.008]].map(([t, z, r]) => ({ p: [s * (x + t * 0.012), 0.06 - l * t, z], r, col: t < 0.5 ? lt : cream })), { seg: 7, bone: 'mouth', capStart: 'round', capEnd: 'round' });
    B.sweep([[0, 0, 0, 0.012], [0.05, 0.05, 0.1, 0.008], [0.14, 0.08, 0.17, 0.003]].map(([x, y, z, r]) => ({ p: [s * (0.06 + x), 0.1 + y, z], r, col: lt })), { seg: 5, bone: 'mouth', capEnd: 'round' });
  }
  for (const [x, y, r] of [[0.17, 0.02, 0.028], [0.2, -0.03, 0.02], [-0.18, 0.0, 0.03], [-0.15, -0.05, 0.017], [0.13, -0.06, 0.015]]) B.orb(r, '#eef8ff', { bone: 'mouth', pos: [x, y, 0.045] }, 9, 7);
  // 걷는 다리: 넓적한 넓적다리와 뾰족한 끝마디(곧게 뻗은 꼴로 빚고 IK 로 굽힌다)
  for (const [n, s] of SIDES) for (let i = 0; i < 3; i++) {
    const k = i === 1 ? 1.06 : 1, A = `hp${n}${i}`, K = `kn${n}${i}`, w0 = { [A]: 1 }, w1 = { [K]: 1 }, wm = { [A]: 0.5, [K]: 0.5 }, h = W(A), p = (x, y = 0) => [h.x + s * x, h.y + y, h.z];
    B.sweep([[-0.05, 0.05, 0.05, dk, w0], [0.06, 0.068, 0.085, red, w0], [0.2, 0.07, 0.092, bl(i, s, 0.3) > 0.5 ? lt : red, w0], [0.34, 0.056, 0.07, red, w0], [LA - 0.015, 0.048, 0.056, lt, wm]].map(([x, rx, rz, col, w]) => ({ p: p(x, x > 0 && x < 0.3 ? 0.01 : 0), rx: rx * k, rz: rz * k, col, w })), { seg: 9, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' });
    B.sweep([[LA - 0.02, 0.046, 0.05, lt, wm], [LA + 0.08, 0.05, 0.058, red, w1], [LA + 0.2, 0.042, 0.046, red, w1], [LA + 0.24, 0.033, 0.036, dk, w1], [LA + 0.3, 0.036, 0.04, dk, w1], [LA + 0.44, 0.022, 0.024, tipc, w1], [LA + LB, 0.004, 0.004, tipc, w1]].map(([x, rx, rz, col, w]) => ({ p: p(x, x > LA + 0.3 ? -0.05 * Math.pow((x - LA - 0.3) / 0.26, 2) : 0), rx: rx * k, rz: rz * k, col, w })), { seg: 9, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' });
    for (const x of [0.1, 0.2, 0.3]) B.cone(0.018, 0.06, 5, lt, { bone: A, pos: [s * x, 0.08, 0.0], rot: [0, 0, -s * 0.5] });
  }
  // 집게: 왼쪽은 방패만 하고 오른쪽은 날렵하다
  for (const [n, s] of SIDES) {
    const k = s > 0 ? 1 : 0.72, a = W('arm' + n), f = W('fore' + n), h = W('hand' + n), g = W('fing' + n), A = new Flesh(rig, { k: 0.03, ao: 0.5 }), P = (q, x = 0, y = 0, z = 0) => [q.x + s * x * k, q.y + y * k, q.z + z * k], hd = { bone: 'hand' + n }, fd = { bone: 'fing' + n };
    A.limb(P(a, -0.05), P(f), 0.085 * k + 0.01, 0.08 * k, { bone: 'arm' + n }); A.ball(P(f), 0.09 * k, { bone: 'fore' + n, k: 0.02 }); A.limb(P(f), P(h, 0, 0, -0.03), 0.082 * k, 0.095 * k, { bone: 'fore' + n, k: 0.02 }); A.limb(P(f, 0.05, 0.06, 0.05), P(f, 0.09, 0.13, 0.07), 0.03 * k, 0.008, { bone: 'fore' + n, k: 0.015 });
    A.ball(P(h, 0.0, 0.02, 0.13), [0.15 * k, 0.215 * k, 0.21 * k], { ...hd, k: 0.03 }); A.ball(P(h, 0.05, 0.05, 0.1), [0.13 * k, 0.17 * k, 0.16 * k], { ...hd, k: 0.04 }); A.tube([P(h, 0, -0.09, 0.22), P(h, -0.01, -0.14, 0.4), P(h, -0.03, -0.1, 0.55), P(h, -0.05, 0.0, 0.64)], [0.115 * k, 0.088 * k, 0.056 * k, 0.012 * k], { ...hd, k: 0.03 });
    A.tube([P(g, -0.03, -0.01, -0.02), P(g, -0.03, 0.08, 0.14), P(g, -0.05, 0.05, 0.32), P(g, -0.08, -0.06, 0.44)], [0.1 * k, 0.086 * k, 0.054 * k, 0.012 * k], { ...fd, k: 0.02 });
    for (const [y, z] of [[-0.05, 0.34], [-0.045, 0.42], [-0.02, 0.5]]) A.ball(P(h, -0.02, y, z), 0.032 * k, { ...hd, k: 0.008 }); for (const [y, z] of [[-0.02, 0.12], [-0.02, 0.21], [-0.035, 0.3]]) A.ball(P(g, -0.04, y, z), 0.028 * k, { ...fd, k: 0.008 });
    for (const [x, y, z] of [[0.13, 0.12, 0.02], [0.17, 0.02, 0.06], [0.13, -0.09, 0.1], [0.05, 0.2, 0.0]]) A.limb(P(h, x * 0.75, y * 0.85, z), P(h, x * 1.25, y * 1.35, z - 0.02), 0.042 * k, 0.01 * k, { ...hd, k: 0.012 });
    A.paint((x, y, z, nx, ny) => { const t = (z - h.z) / k; return t > 0.36 ? mixL(lt, cream, sst(0.36, 0.56, t)) : t > -0.02 ? mixL(bl(x * 1.6, y, z * 1.6) > 0.7 ? lt : red, s * nx < -0.4 ? cream : dk, s * nx < -0.4 ? 0.65 : 0.4 * sst(0, -0.8, ny)) : mixL(red, dk, 0.45 * (0.5 + 0.5 * Math.sin(z * 50))); });
    A.mesh(B, { cell: 0.03 });
  }
  if (look.pot) potShell(B, G, F, at, look);
  else {
  // 등에 붙은 바위와 따개비, 해초
  const chunk = (x, y, z, rx, ry, rz, c, r = 0) => B.add(new THREE.DodecahedronGeometry(1, 0).scale(rx, ry, rz), c, { bone: 'body', pos: at('body', [x, y, z]), rot: [r, r * 2, 0], color2: mix(c, moss, 0.55) });
  chunk(0, CY + 0.2, -0.08, 0.33, 0.12, 0.27, stD, 0.2); chunk(0.25, CY + 0.17, -0.2, 0.15, 0.09, 0.13, st, 0.8); chunk(-0.27, CY + 0.17, 0.0, 0.13, 0.08, 0.12, st, 1.6); chunk(-0.18, CY + 0.18, -0.27, 0.14, 0.09, 0.11, stD, 2.3);
  for (const [x, z, r] of [[0.42, 0.1, 0.045], [0.36, 0.16, 0.032], [-0.43, -0.12, 0.05], [-0.36, -0.2, 0.035], [0.47, -0.16, 0.036], [-0.38, 0.17, 0.03], [0.3, 0.24, 0.026]]) { const q = F.hit([x * 0.6, CY, z * 0.6], [x * 0.7, 1, z * 0.7]); B.sweep([[0, 1], [0.6, 0.78], [1, 0.5], [0.95, 0.34], [0.5, 0.28]].map(([y, k], i) => ({ p: at('body', q.p.map((e, j) => e + q.n[j] * r * y)), r: r * k, col: i > 2 ? '#3a4a50' : i === 2 ? '#fbf4e6' : '#d6cdbc' })), { seg: 8, bone: 'body', capStart: 'flat', capEnd: 'flat' }); }
  for (let i = 0; i < 9; i++) { const a = 2.5 + i * 0.5, u = [Math.cos(a), 0, Math.sin(a)], w = 0.024 + (i % 2) * 0.008, R = [[0.95, 0], [0.55, 0.01], [0.2, 0.014], [-0.06, 0.02]].map(([y, o]) => { const q = F.hit([0, CY + 0.04, -0.05], [u[0], y, u[2]]); return q.p.map((e, j) => e + q.n[j] * (0.012 + o)); }), e = R[3]; R.push([e[0] + u[0] * 0.05, e[1] - 0.1 - (i % 3) * 0.05, e[2] + u[2] * 0.05]); B.sweep(R.map((p, k) => ({ p: at('body', p), rx: w * [0.6, 1, 1.15, 1, 0.3][k], rz: 0.008, col: (i + k) % 2 ? '#4a7044' : moss })), { seg: 5, bone: 'body', ref: [u[0], 0.6, u[2]], capStart: 'flat', capEnd: 'flat' }); }
  // 돌탑 삼층: 층마다 몸돌에 등잔불이 비치고 지붕돌 귀가 들린다
  const roof = (bn, y, w, h) => { // 네모 지붕돌: 처마가 바깥으로 갈수록 살짝 들린다
    const N = 28, R = [[0, w * 0.72], [0.0, w], [h * 0.38, w * 0.985], [h * 0.62, w * 0.66], [h, w * 0.46], [h, 0.001]], pos = [], idx = [], col = [], c = new THREE.Color(); R.forEach(([yy, r], j) => { for (let i = 0; i < N; i++) { const a = (i / N) * TAU + PI / 4, q = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))), k = Math.pow(q, 0.92), cr = Math.pow((q - 1) / 0.414, 2) * (j === 1 || j === 2 ? 0.055 * w * 2 : 0); pos.push(Math.cos(a) * r * k, y + yy + cr, Math.sin(a) * r * k); c.set(j < 2 ? stD : j === 2 ? stL : j === 3 ? st : mix(st, moss, 0.4)); if (j === 3 && Math.sin(i * 2.4 + y * 9) > 0.35) c.set(moss); col.push(c.r, c.g, c.b); } });
    for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < N; i++) { const p = j * N + i, r = j * N + ((i + 1) % N); idx.push(p, p + N, r, r, p + N, r + N); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); const f = g.toNonIndexed(); f.computeVertexNormals(); B.add(f, null, { bone: bn }); };
  const pan = (bn, y0, w, h, lamp) => { B.box(w * 2, h, w * 2, st, { bone: bn, pos: [0, y0 + h / 2, 0], color2: stL }); for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) B.box(w * 0.34, h, w * 0.34, stL, { bone: bn, pos: [x * w * 0.9, y0 + h / 2, z * w * 0.9] }); for (let i = 0; i < 4; i++) { const a = (i * PI) / 2, c = Math.cos(a), s = Math.sin(a); (lamp ? G : B).box(w * 0.86, h * 0.62, 0.012, lamp ? look.glow : stD, { bone: bn, pos: [s * (w + 0.006), y0 + h * 0.5, c * (w + 0.006)], rot: [0, a, 0] }); if (lamp) for (const e of [-0.22, 0.22]) B.box(w * 0.09, h * 0.62, 0.016, stD, { bone: bn, pos: [s * (w + 0.01) + c * w * e, y0 + h * 0.5, c * (w + 0.01) - s * w * e], rot: [0, a, 0] }); } };
  B.box(0.58, 0.07, 0.52, stD, { bone: 'tw1', pos: [0, 0.015, 0], color2: st }); B.box(0.46, 0.05, 0.42, st, { bone: 'tw1', pos: [0, 0.07, 0], color2: stL });
  pan('tw1', 0.09, 0.15, 0.17, 1); roof('tw1', 0.255, 0.31, 0.11); pan('tw2', 0.0, 0.115, 0.14, 1); roof('tw2', 0.135, 0.245, 0.1); pan('tw3', -0.045, 0.085, 0.11, 1); roof('tw3', 0.06, 0.185, 0.085);
  B.lathe([[0.001, 0.13], [0.05, 0.135], [0.055, 0.16], [0.028, 0.175], [0.045, 0.2], [0.05, 0.225], [0.03, 0.25], [0.02, 0.27], [0.034, 0.295], [0.02, 0.325], [0.001, 0.35]], 10, stL, { bone: 'tw3', color2: st });
  // 처마 끝의 작은 종
  for (const [bn, y, w] of [['tw1', 0.27, 0.31], ['tw2', 0.15, 0.245]]) for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { B.tube([x * w * 0.97, y, z * w * 0.97], [x * w * 0.97, y - 0.05, z * w * 0.97], 0.004, 0.004, 4, '#6a5a3a', { bone: bn }); B.cone(0.02, 0.04, 6, '#c8a04a', { bone: bn, pos: [x * w * 0.97, y - 0.065, z * w * 0.97] }); }
  }
  const geometry = B.build(), glowGeometry = G.build(), I = rig.index;
  const base = { armL: [0, 0.12, 0.02], foreL: [0, -0.5, 0], handL: [0.1, -0.25, 0], fingL: [-0.18, 0, 0], armR: [0, -0.1, -0.02], foreR: [0, 0.5, 0], handR: [0.1, 0.25, 0], fingR: [-0.18, 0, 0] };
  const stance = makePose(rig, null, base);
  const curl = {}; for (const [n, s] of SIDES) for (let i = 0; i < 3; i++) { curl[`hp${n}${i}`] = [0, s * (0.15 - i * 0.15), s * 0.3]; curl[`kn${n}${i}`] = [0, 0, -s * 2.45]; }
  // 죽으면 옆으로 기울어 나자빠진 채 다리를 오므린다
  const deadPose = makePose(rig, null, { ...base, ...curl, body: [-1.82, 0, 0.2], root: [0, 0.02, 0.35], armL: [0.2, 0.3, -0.3], foreL: [0, -0.9, 0], handL: [0.4, 0, 0], armR: [0.2, -0.3, 0.3], foreR: [0, 0.9, 0], handR: [0.4, 0, 0], tw1: [0.06, 0, 0.05], tw2: [0.1, 0, 0.08], tw3: [0.14, 0, 0.1], stalkL: [-0.6, 0, -0.5], stalkR: [-0.6, 0, 0.5] });
  const S = {
    snipW: { root: [0, 0.03, -0.12], body: [-0.12, 0.35, 0.06], armL: [0, 0.75, 0.35], foreL: [0, 0.3, 0], handL: [-0.2, 0.15, 0], fingL: [-0.75, 0, 0], armR: [0, 0.3, 0], foreR: [0, 0.8, 0] },
    snipS: { root: [0, -0.05, 0.28], body: [0.08, -0.45, -0.06], armL: [0, -0.7, 0], foreL: [0, -0.35, 0], handL: [0.1, -0.5, 0], fingL: [0.12, 0, 0], armR: [0, -0.4, 0], foreR: [0, 0.3, 0] },
    ramW: { root: [0, -0.07, -0.2], body: [0.0, 0, -0.16], armL: [0, -0.4, 0.3], foreL: [0, -0.9, 0], handL: [0, -0.4, 0], fingL: [0.1, 0, 0], armR: [0, 0.5, -0.2], foreR: [0, 0.9, 0], handR: [0, 0.3, 0], spin: -1.45 },
    ramS: { root: [0, 0.03, 0.2], body: [0.0, 0, 0.2], armL: [0, 0.35, 0.1], foreL: [0, -0.7, 0], handL: [0, -0.4, 0], fingL: [0.12, 0, 0], armR: [0, 0.6, -0.1], foreR: [0, 0.8, 0], spin: -1.45 },
    pressW: { root: [0, 0.2, 0], body: [-0.22, 0, 0], armL: [-0.2, 0.3, 0.95], foreL: [-0.5, -0.2, 0], handL: [-0.4, 0, 0], fingL: [-0.6, 0, 0], armR: [-0.2, -0.3, -0.95], foreR: [-0.5, 0.2, 0], handR: [-0.4, 0, 0], fingR: [-0.6, 0, 0] },
    pressS: { root: [0, -0.2, 0.05], body: [0.08, 0, 0], armL: [0, 0.35, -0.25], foreL: [0.1, -0.1, 0], handL: [0.15, 0, 0], fingL: [0.12, 0, 0], armR: [0, -0.35, 0.25], foreR: [0.1, 0.1, 0], handR: [0.15, 0, 0], fingR: [0.12, 0, 0] },
    tossW: { root: [0, -0.17, 0], body: [0.24, 0, 0], armL: [0, -0.35, 0], foreL: [0, -0.8, 0], armR: [0, 0.35, 0], foreR: [0, 0.8, 0], tw1: [0.1, 0, 0], tw2: [0.12, 0, 0], tw3: [0.14, 0, 0] },
    tossS: { root: [0, 0.16, -0.05], body: [-0.3, 0, 0], armL: [0, 0.3, 0.3], armR: [0, -0.3, -0.3], tw1: [-0.16, 0, 0], tw2: [-0.2, 0, 0], tw3: [-0.24, 0, 0] },
    hit: { root: [0, -0.05, -0.1], body: [-0.14, 0.1, 0.08], armL: [0, -0.35, 0.1], armR: [0, 0.35, -0.1], stalkL: [-0.5, 0, 0], stalkR: [-0.5, 0, 0], tw2: [0.1, 0, 0.05], tw3: [0.14, 0, 0.08] },
  };
  const rattle = (k, clack) => ({ fn(Q, u, t) { for (const [n, a] of [['tw1', 0.25], ['tw2', 0.6], ['tw3', 1]]) Q[I[n] * 3 + 2] += Math.sin(t * 40 + a * 3) * 0.05 * k * a; if (clack) { const c = 0.4 * Math.max(0, Math.sin(t * 17)); Q[I.fingL * 3] -= c; Q[I.fingR * 3] -= c; } } });
  const defs = {
    'windup:arc': windupDef(S.snipW, rattle(0.3, true)), 'strike:arc': { keys: [[0, S.snipW], [0.4, { ...S.snipS, fingL: [-0.7, 0, 0] }, 'in'], [0.52, S.snipS, 'snap'], [0.8, S.snipS]] }, 'windup:charge': windupDef(S.ramW, rattle(0.5)), 'strike:charge': strikeDef(S.ramW, S.ramS),
    'windup:circle': windupDef(S.pressW, rattle(0.5, true)), 'strike:circle': strikeDef(S.pressW, S.pressS), 'windup:haz': windupDef(S.tossW, rattle(1.4)), 'strike:haz': strikeDef(S.tossW, S.tossS), hit: { upper: true, keys: [[0.3, S.hit, 'snap']] }, 'strike:spin': spinStrikeDef(S.snipW, S.snipS),
  };
  return proto({ rig, geometry, glowGeometry, height: geometry.boundingBox.max.y, scale: look.scale || 1, stance, deadPose, bound: new THREE.Sphere(new THREE.Vector3(0, 0.7, 0), 1.7), toon: { rim: 0.6, detail: { s: 0.9, a: 0.4, w: 0.42 }, spec: { k: 0.06, p: 24 } }, dangles: [], defs, shake: [I.tw2, I.tw3] }, look.pot ? PotCrab : CrabModel, def);
}

const _m = new THREE.Matrix4(), _i = new THREE.Matrix4(), _e = new THREE.Euler(), _q = new THREE.Vector3(), _one = new THREE.Vector3(1, 1, 1), _qt = new THREE.Quaternion(), _p = new THREE.Vector3();
class CrabModel extends Fallen {
  constructor(p) { super(p); this.sway = [0, 0]; this.legs = SIDES.flatMap(([n, s]) => LEGS.map(([hx, hz, fx, fz], i) => ({ s, i, A: this.I[`hp${n}${i}`], K: this.I[`kn${n}${i}`], hx: s * hx, hz, fx: s * fx, fz, ph: ((i + (s > 0 ? 0 : 1)) % 2) * 0.5 + i * 0.06 }))); }
  locomotion(P, t, m, dt) {
    const I = this.I, rig = this.rig, L = this.sink(dt); P.set(this.stance); this.stepK = m * (1 - L);
    this.cyc = (this.cyc + (this.dist || 0) * 0.95 + dt * Math.min(1, Math.abs(this.turn || 0) * 2) * 0.8) % 1; const b2 = Math.sin(this.cyc * TAU * 2), b1 = Math.sin(this.cyc * TAU), br = Math.sin(t * 1.7 + this.seed);
    // 옆걸음: 가는 쪽으로 옆구리를 돌리고, 눈과 집게는 상대를 향한다
    const yaw = -0.95 * m * (1 - L); P[1] += yaw; P[rig.PY] += (0.012 * br + 0.02 * b2 * m) * (1 - L); P[I.body * 3 + 2] += 0.045 * b1 * m; P[I.body * 3] += 0.02 * br;
    for (const [n, s] of SIDES) { P[I['stalk' + n] * 3 + 1] -= yaw * 0.6; P[I['stalk' + n] * 3 + 2] += 0.1 * Math.sin(t * 1.1 + s * 1.4 + this.seed); P[I['arm' + n] * 3 + 2] += s * (0.04 * br + 0.08 * m); P[I['fing' + n] * 3] -= 0.22 * Math.max(0, Math.sin(t * 2.3 + s + this.seed) - 0.6) / 0.4; }
    P[I.mouth * 3] += 0.12 * Math.sin(t * 5.2);
    if (L > 0) { // 뒤로 나자빠졌다: 돌탑을 바닥에 괴고 다리를 버둥댄다
      const s = Math.sin(t * 7); P[I.body * 3] = lerp(P[I.body * 3], -1.86 + 0.04 * s, L); P[I.body * 3 + 2] = lerp(P[I.body * 3 + 2], 0.07 * Math.sin(t * 3.5), L); P[rig.PY] += 0.03 * L; P[rig.PZ] += 0.3 * L;
      for (const [n, k] of SIDES) { P[I['arm' + n] * 3 + 1] += k * L * (0.5 + 0.35 * Math.sin(t * 6 + k)); P[I['arm' + n] * 3 + 2] += k * L * 0.35; P[I['fing' + n] * 3] -= L * 0.4 * Math.max(0, Math.sin(t * 11 + k)); P[I['stalk' + n] * 3 + 2] += 0.35 * L * Math.sin(t * 8 + k); }
    }
    this.fallK = L;
  }
  applyPose(P, gw) {
    super.applyPose(P, gw);
    // 돌탑이 몸의 움직임에 뒤늦게 흔들린다
    const I = this.I, b = this.bones, g = this.group.rotation.y, d = Math.atan2(Math.sin(g - (this._g ?? g)), Math.cos(g - (this._g ?? g))); this._g = g; const S = this.sway, dt = 1 / 60; S[1] += (-S[0] * 90 - S[1] * 7) * dt - d * 3 - (this.dist || 0) * Math.sin(this.cyc * TAU) * 1.2; S[1] = cl(S[1], -4, 4); S[0] = cl(S[0] + S[1] * dt, -0.2, 0.2); b[I.tw1].rotation.z += S[0] * 0.2; b[I.tw2].rotation.z += S[0] * 0.5; b[I.tw3].rotation.z += S[0] * 0.8;
    // 다리: 발은 땅에 딛고 몸이 어떻게 기울든 그 자리를 짚는다
    const body = b[I.body], root = b[0], air = Math.max(this.fallK || 0, 0), dk = this.deadW; _qt.setFromEuler(_e.copy(body.rotation)); _m.compose(body.position, _qt, _one); _i.copy(_m).invert(); const yaw = root.rotation.y, mx = -Math.sin(yaw), mz = Math.cos(yaw), stride = 0.36 * this.stepK * (this.dir || 1);
    for (const l of this.legs) {
      const f = (this.cyc + l.ph) % 1, sw = f < 0.55 ? 1 - (2 * f) / 0.55 : -1 + 2 * ease((f - 0.55) / 0.45), up = f < 0.55 ? 0 : Math.sin(((f - 0.55) / 0.45) * PI) * 0.17 * this.stepK;
      _q.set(l.fx + mx * sw * stride * 0.5, up - root.position.y, l.fz + mz * sw * stride * 0.5).applyMatrix4(_i); const dx = (_q.x - l.hx) * l.s, dy = _q.y + 0.03, dz = _q.z - l.hz, h = Math.hypot(dx, dz), D = cl(Math.hypot(h, dy), 0.2, LA + LB - 0.02), a = Math.atan2(dy, h) + Math.acos(cl((LA * LA + D * D - LB * LB) / (2 * LA * D), -1, 1)), k = PI - Math.acos(cl((LA * LA + LB * LB - D * D) / (2 * LA * LB), -1, 1));
      let ay = -Math.atan2(dz, dx) * l.s, az = a * l.s, kz = -k * l.s; const T = this.time;
      if (air > 0) { const w = Math.sin(T * 9 + l.i * 1.7 + l.s); ay = lerp(ay, l.s * (0.2 - l.i * 0.2) + 0.2 * w, air); az = lerp(az, l.s * (0.25 + 0.3 * w), air); kz = lerp(kz, -l.s * (1.1 + 0.6 * Math.sin(T * 9 + l.i * 1.7 + 1)), air); }
      if (dk > 0) { const p = this.deadPose; ay = lerp(ay, p[l.A * 3 + 1], dk); az = lerp(az, p[l.A * 3 + 2], dk); kz = lerp(kz, p[l.K * 3 + 2], dk); }
      b[l.A].rotation.set(0, ay, az); b[l.K].rotation.set(0, 0, kz);
    }
  }
}
// 항아리가 깨지면 본을 접어 감춘다
class PotCrab extends CrabModel {
  constructor(p) { super(p); this._k = 1; this._want = 1; }
  setForm(f, now) { this._want = f ? 1 : 0; if (now) this._k = this._want; }
  afterUpdate(dt) { super.afterUpdate(dt); this._k += Math.sign(this._want - this._k) * Math.min(Math.abs(this._want - this._k), dt * (this._want ? 1.5 : 14)); this.bones[this.I.tw1].scale.setScalar(Math.max(0.001, this._k)); }
}

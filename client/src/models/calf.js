// 쇠동이: 쇠를 먹고 자라는 아기 불가사리. 코끼리 코, 곰의 몸, 소 꼬리, 등에는 쇠 가시 갈기.
//   createCalf(단계 0..4) → 모델. 먹인 꿈쇠에 따라 몸집과 가시와 엄니가 자란다(shared/dreamhunt.js growOf)
//     m.gesture()  코를 들고 폴짝       m.nap = true  엎드려 잔다       m.lookYaw  고개를 돌려 볼 각도
import * as THREE from 'three';
import { Builder, RigModel, makeRig, makePose, compileAction, makeMask } from './util.js';
import { blinkEyes } from './monster.js';
import { Flesh, eye, lock, sm } from './flesh.js';
import { ear, horned } from './beasts.js';
import { PATCH } from './weaponkit.js';

const PI = Math.PI, TAU = PI * 2, SIDES = [['L', 1], ['R', -1]], lerp = (a, b, t) => a + (b - a) * t, cl = (v, a, b) => (v < a ? a : v > b ? b : v), ez = (t) => t * t * (3 - 2 * t);
export const CALF_SIZE = [0.92, 1.1, 1.36, 1.78, 2.5];
const SPINE = [0.075, 0.095, 0.12, 0.145, 0.165], TUSK = [0.05, 0.075, 0.11, 0.15, 0.19];
const C = { back: '#626da6', body: '#95a3d6', belly: '#eceefb', paw: '#525c92', steel: '#46507e', tip: '#eef0ff', ivory: '#fff4dc', pink: '#f39ab0', blush: '#ef9fb8' };

function build(stage) {
  const def = [['root', null, 0, 0, 0], ['body', 'root', 0, 0.43, -0.1], ['chest', 'body', 0, 0.02, 0.22], ['head', 'chest', 0, 0.16, 0.16], ['jaw', 'head', 0, -0.09, 0.12], ['tr1', 'head', 0, -0.04, 0.2], ['tr2', 'tr1', 0, -0.1, 0.075], ['tr3', 'tr2', 0, -0.08, 0.03], ['eyes', 'head', 0, 0.05, 0.15], ['tail1', 'body', 0, 0.06, -0.3], ['tail2', 'tail1', 0, -0.03, -0.12]];
  for (const [n, s] of SIDES) def.push(['ear' + n, 'head', s * 0.17, 0.15, 0.0], ['legF' + n, 'chest', s * 0.135, -0.13, 0.06], ['pawF' + n, 'legF' + n, 0, -0.2, 0], ['legB' + n, 'body', s * 0.145, -0.1, -0.15], ['pawB' + n, 'legB' + n, 0, -0.21, 0]);
  const rig = makeRig(def), B = new Builder(rig), G = new Builder(rig), W = (b) => rig.world[rig.index[b]], H = W('head');
  const F = new Flesh(rig, { sym: true, k: 0.07, ao: 0.4 });
  F.ball([0, 0.44, -0.1], [0.255, 0.235, 0.31], { bone: 'body' }); F.ball([0, 0.45, 0.13], [0.23, 0.215, 0.2], { bone: 'chest', k: 0.1 });
  F.ball([0, H.y + 0.03, H.z + 0.02], [0.245, 0.225, 0.215], { bone: 'head', k: 0.07 }); F.ball([0, H.y + 0.13, H.z - 0.01], [0.17, 0.12, 0.16], { bone: 'head', k: 0.1 });
  F.ball([0.115, H.y - 0.055, H.z + 0.11], [0.115, 0.095, 0.1], { bone: 'head', both: 1, k: 0.06 });
  // 코: 앞으로 나와 아래로 처졌다가 끝이 말려 올라간다
  const T1 = W('tr1'), T2 = W('tr2'), T3 = W('tr3');
  F.tube([[0, T1.y + 0.02, T1.z - 0.03], [0, T2.y + 0.01, T2.z], [0, T3.y, T3.z], [0, T3.y - 0.02, T3.z + 0.07]], [0.098, 0.066, 0.052, 0.054], { bone: ['tr1', 'tr2', 'tr3'], k: 0.055 });
  F.ball([0, H.y - 0.115, H.z + 0.12], [0.085, 0.045, 0.085], { bone: 'jaw', k: 0.025 });
  for (const [f, z] of [['F', 0], ['B', 1]]) { const a = W('leg' + f + 'L'), p = W('paw' + f + 'L'); F.limb([a.x, a.y, a.z], [p.x, p.y, p.z], z ? 0.112 : 0.098, 0.084, { bone: 'leg' + f + 'L', both: 1, k: 0.07 }); F.ball([p.x + 0.004, 0.055, p.z + 0.018], [0.096, 0.058, 0.108], { bone: 'paw' + f + 'L', both: 1, k: 0.04 }); }
  F.limb([0, 0.49, -0.37], [0, 0.46, -0.52], 0.05, 0.024, { bone: 'tail1', k: 0.05 }); F.limb([0, 0.46, -0.52], [0, 0.42, -0.6], 0.024, 0.02, { bone: 'tail2', k: 0.03 });
  F.paint((x, y, z, nx, ny) => { const t = cl(0.5 + ny * 0.45 + (y - 0.45) * 0.9, 0, 1); return [C.body, C.back, sm(0.62, 1.05, t)]; });
  // 배와 턱, 코 아래는 밝다
  F.mark((x, y, z, nx, ny) => Math.max(Math.hypot(x / 0.15, (y - 0.27) / 0.12, (z + 0.0) / 0.36) - 1, z < 0.2 ? ny + 0.45 : 0.25 - y, Math.abs(nx) - 0.8), C.belly);
  F.mark((x, y, z) => (z > H.z + 0.02 && y < H.y + 0.05 ? Math.hypot(x / 0.13, (y - H.y + 0.135) / 0.075, (z - H.z - 0.13) / 0.12) - 1 : 1), C.belly);
  F.mark((x, y, z) => (y < 0.13 ? y - 0.062 + Math.sin(Math.atan2(z, x) * 9) * 0.006 : 1), C.paw);
  // 코끝
  F.mark((x, y, z) => Math.hypot(x, y - T3.y + 0.022, z - T3.z - 0.115) - 0.062, C.pink);
  F.mesh(B, { cell: 0.032, fine: [{ box: [[-0.28, H.y - 0.24, H.z - 0.06], [0.28, H.y + 0.27, H.z + 0.42]], cell: 0.0185 }] });
  // 코 주름
  for (let i = 0; i < 4; i++) { const t = i / 3.4, a = t < 0.55 ? [T1, T2, t / 0.55, 'tr1'] : [T2, T3, (t - 0.55) / 0.45, 'tr2'], y = lerp(a[0].y, a[1].y, a[2]), z = lerp(a[0].z, a[1].z, a[2]); for (const s of [1, -1]) { const h = F.hit([0, y, z], [s * 0.75, 0.35, 1]), g = F.hit([0, y, z], [s * 0.2, 0.55, 1]); B.sweep([g, h].map((q, j) => ({ p: q.p.map((v, k) => v + q.n[k] * 0.002 - (rig.world[rig.index[a[3]]][['x', 'y', 'z'][k]])), r: j ? 0.002 : 0.0045, col: C.back })), { seg: 4, bone: a[3], ref: [0, 0, 1], capStart: 'round', capEnd: 'round' }); } }
  // 눈: 크고 새까만 눈에 별이 두 개
  for (const s of [1, -1]) {
    const h = F.hit([s * 0.1, H.y + 0.04, H.z + 0.05], [s * 0.36, 0.05, 1]);
    eye(B, G, h.p.map((v, i) => v + h.n[i] * 0.013), h.n, s, { w: 0.062, up: 0.068, lo: 0.058, bulge: 2.1, lw: 0.011, tilt: 0.04, line: '#252a48', col: '#fffdf6', iris: '#3b3f7a', iris2: '#7f7ce0', irisR: 0.053, pupil: 'round', pc: '#141630', look: [-0.05, 0] });
    const b = F.hit([s * 0.12, H.y - 0.05, H.z + 0.08], [s * 0.75, -0.02, 1]); B.orb(0.036, C.blush, { bone: 'head', pos: b.p.map((v, i) => v - b.n[i] * 0.03 - [H.x, H.y, H.z][i]), scale: [1.05, 0.72, 1] }, 10, 7);
    // 눈썹 자리의 쇠못 두 알
    const e = F.hit([s * 0.1, H.y + 0.1, H.z], [s * 0.36, 0.62, 1]); B.orb(0.014, '#cfd6f2', { bone: 'head', pos: e.p.map((v, i) => v - [H.x, H.y, H.z][i]) }, 8, 6);
    ear(B, [s * 0.19, H.y + 0.15, H.z - 0.02], [s * 0.86, 0.72, -0.12], [s * 0.5, -0.1, 1], { bone: s > 0 ? 'earL' : 'earR', w: 0.105, h: 0.18, round: true, col: C.body, tip: C.back, inn: C.pink, cup: 0.5, lean: 0.1 });
    // 엄니
    const L = TUSK[stage], q = F.hit([s * 0.075, H.y - 0.09, H.z + 0.1], [s * 0.22, -0.25, 1]).p;
    horned(B, 'head', [[q[0], q[1] + 0.012, q[2] - 0.02], [q[0] + s * L * 0.28, q[1] - L * 0.08, q[2] + L * 0.62], [q[0] + s * L * 0.34, q[1] + L * 0.42, q[2] + L * 1.02]], 0.017 + stage * 0.0035, C.ivory, { tip: '#ffffff', seg: 7, n: 5 });
  }
  // 발톱
  for (const f of ['F', 'B']) for (const [n, s] of SIDES) { const p = W('paw' + f + n); for (const x of [-0.044, 0, 0.044]) B.orb(0.0185, C.ivory, { bone: 'paw' + f + n, pos: [s * 0.004 + x, 0.034 - p.y, 0.118 - Math.abs(x) * 0.42], scale: [0.95, 0.85, 0.7] }, 8, 6); }
  // 등의 쇠 가시 갈기: 이마에서 꼬리까지 세 줄, 뒤로 눕는다
  const L = SPINE[stage], thorn = (p, d, l, r, bone) => { const h = F.hit(p, d), n = h.n, a = h.p; horned(B, bone, [[a[0] - n[0] * 0.02, a[1] - n[1] * 0.02, a[2] - n[2] * 0.02], [a[0] + n[0] * l * 0.55, a[1] + n[1] * l * 0.55, a[2] + n[2] * l * 0.55 - l * 0.12], [a[0] + n[0] * l * 0.95, a[1] + n[1] * l * 0.95, a[2] + n[2] * l * 0.95 - l * 0.42]], r, C.steel, { tip: C.tip, seg: 5, n: 3, pow: 1 }); };
  for (let i = 0; i < 4; i++) { const a = 0.35 + i * 0.42; thorn([0, H.y + 0.02, H.z], [0, Math.cos(a - 0.6), -Math.sin(a - 0.6)], L * (0.75 + i * 0.12), 0.024, 'head'); if (i) for (const s of [1, -1]) thorn([0, H.y + 0.02, H.z], [s * 0.34, Math.cos(a - 0.72), -Math.sin(a - 0.72)], L * (0.6 + i * 0.1), 0.02, 'head'); }
  for (let i = 0; i < 7; i++) { const z = 0.13 - i * 0.075, k = Math.sin((i + 1.4) / 8.2 * PI) * 0.55 + 0.6, b = z > 0.03 ? 'chest' : 'body'; thorn([0, 0.45, z], [0, 1, 0], L * k * 1.12, 0.025, b); for (const s of [1, -1]) { thorn([0, 0.45, z - 0.036], [s * 0.46, 1, 0], L * k * 0.92, 0.022, b); if (stage || i % 2) thorn([0, 0.45, z], [s * 1.05, 1, 0], L * k * 0.7, 0.019, b); } }
  // 꼬리 끝의 술: 쇠실 한 줌
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; lock(B, F, { p: [Math.cos(a) * 0.014, 0.425 + Math.sin(a) * 0.014, -0.6], n: [Math.cos(a), Math.sin(a), 0] }, [Math.cos(a) * 0.3, -0.7 + Math.sin(a) * 0.3, -1], { len: 0.13, w: 0.026, up: 0.1, col: C.steel, tip: C.tip, bone: 'tail2', line: false }); }
  // 목에 두른 조각보 턱받이
  { const N = 18, p0 = [0, 0.545, 0.235], w = W('chest'), rx = 0.225, rz = 0.2, tilt = -0.42, at = (a, k, dy = 0) => { const x = Math.sin(a) * rx * k, z = Math.cos(a) * rz * k; return [p0[0] + x - w.x, p0[1] + z * Math.sin(tilt) + dy - w.y, p0[2] + z * Math.cos(tilt) - w.z]; };
    for (let i = 0; i < N; i++) { const a0 = (i / N) * TAU, a1 = ((i + 1) / N) * TAU; B.sweep([a0, (a0 + a1) / 2, a1].map((a) => ({ p: at(a, 1), rx: 0.022, rz: 0.03, col: PATCH[(i * 5) % PATCH.length] })), { seg: 7, bone: 'chest', ref: [0, 1, 0], capStart: 'flat', capEnd: 'flat' }); }
    // 앞자락: 세모로 접힌 천 조각들
    for (let r = 0; r < 3; r++) for (let i = 0; i < 5 - r * 2; i++) { const x = (i - (4 - r * 2) / 2) * 0.072, y = 0.44 - r * 0.062, h = F.hit([x * 0.8, y, 0.1], [x * 1.2, -0.12, 1]); B.box(0.07, 0.062, 0.016, PATCH[(r * 2 + i * 3 + 1) % PATCH.length], { bone: 'chest', rot: [0.32 + r * 0.12, x * 3.4, 0], order: 'YXZ', pos: [h.p[0] - w.x, h.p[1] - w.y, h.p[2] + 0.01 - w.z] }); }
  }
  const X = (o) => { const r = {}; for (const k in o) { const v = o[k]; if (['legF', 'legB', 'pawF', 'pawB', 'ear'].includes(k)) { r[k + 'L'] = v; r[k + 'R'] = [v[0], -(v[1] || 0), -(v[2] || 0)]; } else r[k] = v; } return r; };
  const stance = makePose(rig, null, X({}));
  const nap = makePose(rig, null, X({ root: [0, -0.2, 0], body: [0.04, 0, 0.05], head: [0.34, 0.16, 0.12], tr1: [-0.5, 0.2, 0], tr2: [-0.35, 0, 0], legF: [-1.35, 0, 0.32], pawF: [0.4, 0, 0], legB: [-1.15, 0, 0.42], pawB: [0.5, 0, 0], ear: [0.25, 0, -0.35], tail1: [0.5, 0.5, 0] }));
  const acts = {
    hop: { keys: [[0.16, X({ root: [0, -0.05, 0], body: [0.06, 0, 0], head: [0.2, 0, 0], tr1: [0.3, 0, 0], legF: [-0.25, 0, 0], legB: [-0.25, 0, 0] }), 'out'], [0.34, X({ root: [0, 0.2, 0.02], body: [-0.3, 0, 0], head: [-0.3, 0, 0.08], jaw: [0.6, 0, 0], tr1: [-1.5, 0, 0], tr2: [-0.7, 0, 0], tr3: [-0.5, 0, 0], legF: [-0.8, 0, 0.1], legB: [0.45, 0, 0], ear: [0, 0, 0.5], tail1: [-0.7, 0, 0] }), 'out'], [0.52, X({ root: [0, -0.03, 0.02], head: [-0.2, 0, -0.06], jaw: [0.5, 0, 0], tr1: [-1.6, 0, 0], tr2: [-0.8, 0, 0], tr3: [-0.4, 0, 0], ear: [0, 0, 0.3] }), 'in'], [0.78, X({ head: [-0.14, 0, 0.1], jaw: [0.35, 0, 0], tr1: [-1.3, 0, 0], tr2: [-0.6, 0, 0] })]] },
    eat: { keys: [[0.2, X({ head: [0.35, 0, 0], tr1: [0.4, 0, 0], tr2: [0.4, 0, 0] }), 'out'], [0.36, X({ head: [0.1, 0, 0], jaw: [0.5, 0, 0], tr1: [0.7, 0, 0], tr2: [1.5, 0, 0], tr3: [1.0, 0, 0] })], [0.5, X({ head: [-0.08, 0, 0], jaw: [0.05, 0, 0], tr1: [0.2, 0, 0] })], [0.6, X({ head: [0.04, 0, 0.05], jaw: [0.32, 0, 0] })], [0.7, X({ jaw: [0.05, 0, 0] })], [0.8, X({ head: [0.04, 0, -0.05], jaw: [0.32, 0, 0] })]] },
    yawn: { keys: [[0.3, X({ head: [-0.35, 0, 0.05], jaw: [0.75, 0, 0], tr1: [-0.7, 0, 0], tr2: [-0.5, 0, 0], ear: [0.2, 0, -0.3], legF: [-0.2, 0, 0] }), 'out'], [0.62, X({ head: [-0.38, 0, -0.05], jaw: [0.85, 0, 0], tr1: [-0.8, 0, 0], tr2: [-0.5, 0, 0], ear: [0.2, 0, -0.35] })]] },
    ram: { loop: true, keys: [[0, X({ body: [0.12, 0, 0], head: [0.34, 0, 0], tr1: [0.15, 0, 0], tr2: [0.9, 0, 0], ear: [0.6, 0, -0.4], tail1: [-0.8, 0, 0] })], [1, X({ body: [0.12, 0, 0], head: [0.34, 0, 0], tr1: [0.15, 0, 0], tr2: [0.9, 0, 0], ear: [0.6, 0, -0.4], tail1: [-0.8, 0, 0] })]] },
  };
  return { rig, geometry: B.build(), glowGeometry: G.build(), stance, nap, acts, compiled: new Map(), scale: CALF_SIZE[stage], stage, toon: { rim: 0.75, detail: { s: 2.2, a: 0.1, w: 0.2 } }, legMask: makeMask(rig, ['legFL', 'legFR', 'legBL', 'legBR']) };
}

class CalfModel extends RigModel {
  constructor(p) {
    super({ rig: p.rig, geometry: p.geometry, glowGeometry: p.glowGeometry, scale: p.scale, height: 1.02, bound: new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 1.3), toon: p.toon, outlineThick: 0.0075 });
    this.proto = p; this.I = p.rig.index; this.stance = p.stance; this.deadPose = p.nap; this.legMask = p.legMask; this.eyesI = this.I.eyes; this._blink = 1 + Math.random() * 3; this.legK = 0.4; this.calf = p.stage;
    this.nap = false; this._nap = 0; this.lookYaw = 0; this._ly = 0; this.idle = 4 + Math.random() * 6;
  }
  resolveAction(name) { const p = this.proto; let a = p.compiled.get(name); if (a === undefined) { const d = p.acts[name]; p.compiled.set(name, (a = d ? compileAction(this.rig, this.stance, d) : null)); } return a; }
  gesture() { if (!this.action) { this.nap = false; this.play('hop', 1.15); } }
  locomotion(P, t, g, dt) {
    P.set(this.stance); const X = (n) => this.I[n] * 3, w0 = 1 - g, s = this.seed, br = Math.sin(t * 2.1 + s);
    this._nap = cl(this._nap + dt * (this.nap && g < 0.05 ? 0.8 : -2), 0, 1); const k = ez(this._nap);
    // 서 있기: 숨쉬고, 코를 흔들고, 귀를 턴다
    P[X('body')] += 0.012 * br; P[X('head')] += 0.03 * br * w0; P[X('head') + 2] += 0.09 * Math.sin(t * 0.55 + s) * w0; P[X('head') + 1] += 0.16 * Math.tanh(2 * Math.sin(t * 0.37 + s)) * w0 * (this.lookYaw ? 0.2 : 1);
    this._ly += (cl(this.lookYaw || 0, -1.1, 1.1) * (1 - k) - this._ly) * Math.min(1, dt * 5); P[X('head') + 1] += this._ly * 0.7; P[X('chest') + 1] += this._ly * 0.2;
    const sw = Math.sin(t * 1.35 + s); P[X('tr1') + 2] += 0.12 * sw; P[X('tr2') + 2] += 0.16 * Math.sin(t * 1.35 + s - 0.7); P[X('tr2')] += 0.1 * Math.sin(t * 0.9 + s); P[X('tr3')] += -0.25 + 0.28 * Math.sin(t * 1.1 + s);
    const fl = Math.pow(Math.max(0, Math.sin(t * 0.8 + s * 2)), 24) * Math.sin(t * 22); P[X('earL') + 2] += 0.3 * fl + 0.03 * br; P[X('earR') + 2] -= 0.3 * Math.pow(Math.max(0, Math.sin(t * 0.8 + s * 2 + 1.1)), 24) * Math.sin(t * 22) + 0.03 * br;
    P[X('tail1') + 1] += 0.42 * Math.sin(t * 3.4) * (0.35 + 0.65 * Math.max(0, Math.sin(t * 0.5 + s))); P[X('tail2') + 1] += 0.4 * Math.sin(t * 3.4 - 0.8); P[X('tail1')] += 0.25;
    // 걸음: 짧은 다리로 통통
    const v = this.v, S = 0.42 + 0.2 * v; this.cyc = (this.cyc + (this.dist / S) * this.dir + this.shuffle * dt * 1.4 + 1) % 1; const c = this.cyc * TAU, run = sm(1.6, 3.4, v), A = (0.5 + 0.35 * run) * Math.max(g, this.shuffle * 0.3);
    for (const [n, o] of [['legFL', 0], ['legBR', run * 0.9], ['legFR', PI * (1 - run * 0.75)], ['legBL', PI * (1 - run * 0.75) + run * 0.9]]) { const a = c + o, back = n[3] === 'B' ? PI * run : 0; P[X(n)] += -A * Math.sin(a + back); P[X(n.replace('leg', 'paw'))] += A * 0.7 * Math.max(0, Math.cos(a + back)); }
    P[this.rig.PY] += (0.02 + 0.055 * run) * Math.abs(Math.sin(c)) * g; P[X('body') + 2] += 0.07 * Math.sin(c) * g * (1 - run); P[X('body')] += 0.1 * Math.sin(c + 0.6) * run * g; P[X('head')] += (0.05 * Math.sin(c * 2) - 0.05) * g; P[X('body') + 2] += this.leanZ * 0.5; P[X('head') + 1] += this.turn * 0.4;
    // 엎드려 자기
    if (k > 0) for (let i = 0; i < P.length; i++) P[i] = lerp(P[i], this.proto.nap[i], k);
    if (k > 0) { P[X('body')] += 0.02 * Math.sin(t * 1.2) * k; P[X('tr3')] += 0.12 * Math.sin(t * 1.2) * k; }
    if (!this.nap && g < 0.05 && !this.action && (this.idle -= dt) < 0) { this.idle = 9 + Math.random() * 9; this.play('yawn', 2.2); }
  }
  afterUpdate(dt) { if (this._nap > 0.6 && this.eyesI !== undefined) this.bones[this.eyesI].scale.set(1, 0.06, 1); else blinkEyes(this, dt); }
}
const protos = [];
export const createCalf = (stage = 0) => { const s = cl(stage | 0, 0, CALF_SIZE.length - 1); return new CalfModel(protos[s] ||= build(s)); };

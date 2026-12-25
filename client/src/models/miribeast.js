// 미리내의 별난 몸: 별자리 소(네 발), 별해파리(떠다니는 갓과 촉수), 은실거미(여덟 다리)
// 소는 monster.js 의 네 발 뼈대를 쓰고, 해파리와 거미는 뼈대와 움직임을 따로 갖춘다
import * as THREE from 'three';
import { Builder, RigModel, makeRig, makePose, mix, bindSkinned } from './util.js';
import { attackKind, windupDef, strikeDef, resolveMonsterAction, blinkEyes, SIDES } from './monster.js';
import { Flesh, eye, lock, stroke, sm as sst } from './flesh.js';
import { horned, ear, tails, legs } from './beasts.js';
import { starShape } from './miri.js';

const TAU = Math.PI * 2, PI = Math.PI, lerp = (a, b, t) => a + (b - a) * t, cl = (v, a, b) => (v < a ? a : v > b ? b : v), mixL = (a, b, t) => [a, b, cl(t, 0, 1)];
const ease = (t) => t * t * (3 - 2 * t), fl = (x) => x - Math.floor(x), rnd = (i, s = 1) => fl(Math.sin(i * 127.1 + s * 311.7) * 43758.5453);
const face = (n) => ({ rot: [-Math.asin(cl(n[1], -1, 1)), Math.atan2(n[0], n[2]), 0], order: 'YXZ' });

// ================================================================== 별자리 소
export const OX = {
  legU: 0.33, legD: 0.31, sw: 0.23, zF: 0.44, zB: -0.48, legR: [0.135, 0.092, 0.072], paw: [0.09, 0.075, 0.13], pawH: 0.066, haunch: 0.21, shoulder: 0.19,
  body: [[-0.7, 0.04, 0.16, 0.18], [-0.4, 0.02, 0.28, 0.3], [0, 0.02, 0.29, 0.31]],
  neckAt: [0.13, 0.52], headAt: [0.05, 0.32], jawAt: [-0.13, 0.1], eyesAt: [0.06, 0.12], headK: 1.3,
  tailAt: [0.16, -0.7], tailSway: 0.3, tailF: 1.5, tail: [[[0, -0.45, -1], [0, -1, -0.35], [0, -1, -0.05]], [0.16, 0.26, 0.24]],
  stance: { neck: [0.12, 0, 0], head: [-0.04, 0, 0], legF: [0.05, 0, 0], shinF: [-0.08, 0, 0], legB: [-0.2, 0, 0], shinB: [0.35, 0, 0] },
};
export const OX_PAL = { body: '#33469a', back: '#1f2a68', belly: '#7a6ad0', leg: '#24317a', sock: '#8ab4ff', paw: '#ffd86a', muzzle: '#8f9ae0', earIn: '#c08ae0', nose: '#1a1c44', lid: '#141a44', glow: '#a8d0ff' };
export function oxen(c) {
  const { B, G, rig, H, s, P, K } = c, D = c.det, F = new Flesh(rig, { k: 0.1, ao: 0.42 }), hd = rig.world[rig.index.head], h = (x, y, z) => [hd.x + x * K, hd.y + y * K, hd.z + z * K], bz = s.zB, fz = s.zF, at = (b, p) => { const w = rig.world[rig.index[b]]; return [p[0] - w.x, p[1] - w.y, p[2] - w.z]; };
  F.ball([0, H + 0.03, bz + 0.02], [0.28, 0.3, 0.28], { bone: 'body' }); F.ball([0.12, H + 0.17, bz - 0.02], [0.1, 0.1, 0.16], { bone: 'body', both: 1, k: 0.1 }); F.limb([0, H + 0.02, bz + 0.12], [0, H - 0.01, 0.08], 0.29, 0.31, { bone: 'body', k: 0.14, sq: [1, 1.03, 1] });
  F.ball([0, H + 0.05, fz * 0.72], [0.32, 0.39, 0.36], { bone: 'chest', k: 0.15 }); F.ball([0, H + 0.33, fz * 0.62], [0.15, 0.18, 0.27], { bone: 'chest', k: 0.14 }); F.ball([0, H - 0.17, fz + 0.12], [0.09, 0.2, 0.17], { bone: 'chest', k: 0.1 });
  legs(c, F, { hoof: 1, hock: 0.06 });
  F.limb([0, H + 0.15, fz + 0.1], [0, hd.y + 0.03, hd.z - 0.07], 0.27, 0.185, { bone: 'neck', k: 0.12, sq: [0.92, 1.12, 1] }); F.ball([0, H + 0.02, fz + 0.27], [0.055, 0.2, 0.14], { bone: 'neck', k: 0.09 });
  // 머리: 넓은 이마, 네모진 주둥이
  F.ball(h(0, 0.07, -0.01), [0.145 * K, 0.135 * K, 0.155 * K], { bone: 'head', k: 0.07 }); F.ball(h(0.085, -0.03, 0.03), [0.075 * K, 0.095 * K, 0.1 * K], { bone: 'head', both: 1, k: 0.06 }); F.limb(h(0, 0.02, 0.1), h(0, -0.075, 0.29), 0.112 * K, 0.082 * K, { bone: 'head', k: 0.06, sq: [1.02, 1.05, 1] }); F.slab(h(0, -0.085, 0.325), [0.088 * K, 0.066 * K, 0.045 * K], 0.05 * K, { bone: 'head', k: 0.03 });
  F.ball(h(0.09, 0.115, 0.1), [0.045 * K, 0.022 * K, 0.05 * K], { bone: 'head', both: 1, k: 0.03, rot: [0.4, 0.4, 0.2] }); F.ball(h(0.125, 0.06, 0.12), 0.032 * K, { bone: 'head', both: 1, k: 0.045, cut: 1 }); F.ball(h(0.045, -0.07, 0.372), [0.02 * K, 0.016 * K, 0.02 * K], { bone: 'head', both: 1, k: 0.012, cut: 1 }); F.ball(h(0, 0.17, -0.02), [0.1 * K, 0.055 * K, 0.07 * K], { bone: 'head', k: 0.05 });
  // 밤하늘빛 가죽: 등은 짙은 남빛, 옆구리로 은하가 비스듬히 흐르고 발목은 별빛
  F.paint((x, y, z, nx, ny) => {
    if (z > hd.z - 0.02 * K && y > hd.y - 0.3 * K) { const w = (z - hd.z) / K; return mixL(mix(P.body, P.back, 0.5 * sst(0.2, 0.9, ny)), P.muzzle, sst(0.17, 0.29, w)); }
    const lo = sst(H - 0.3, H - 0.52, y); if (lo > 0) return mixL(P.leg, P.sock, lo * 0.75); const band = Math.exp(-Math.pow((y - H - 0.02 - z * 0.34 - 0.06 * Math.sin(z * 9)) * 7.5, 2)), w = 0.5 + 0.5 * Math.sin(z * 17 + y * 9) * Math.sin(y * 21 - z * 6);
    return [[P.body, P.back, sst(0.25, 0.95, ny) * 0.85 + 0.35 * sst(0, -0.8, ny)], '#a88af0', cl(band * (0.45 + 0.4 * w), 0, 0.85)];
  });
  F.mark((x, y, z) => y - s.paw[1] * 1.02, P.paw); F.mark((x, y, z) => { const w = (z - hd.z) / K, u = (y - hd.y) / K; return w < 0.33 ? 1 : Math.hypot((Math.abs(x) / K - 0.045) / 0.02, (u + 0.07) / 0.017) - 1; }, P.nose); F.mark((x, y, z) => { const w = (z - hd.z) / K, u = (y - hd.y) / K; return w < 0.2 || Math.abs(x) / K > 0.075 ? 1 : Math.abs(u + 0.128 + 0.012 * Math.cos(x / K * 40)) - 0.006; }, P.nose);
  F.mesh(B, { cell: 0.05 * D, fine: [{ box: [[-0.2, -0.17, 0.0], [0.2, 0.22, 0.42]].map((v) => h(...v)), cell: 0.022 * D }, { box: [[-0.6, -0.02, -1], [0.6, 0.16, 1]], cell: 0.026 * D }] });
  const J = new Flesh(rig, { k: 0.04 }); J.limb(h(0, -0.125, 0.08), h(0, -0.15, 0.29), 0.07 * K, 0.05 * K, { bone: 'jaw', sq: [1.1, 0.8, 1] }); J.paint(() => P.muzzle); J.mark((x, y, z, nx, ny) => 0.6 - ny, '#6a3a78'); J.mesh(B, { cell: 0.03 * D });
  for (const sx of [1, -1]) {
    // 초승달처럼 굽은 뿔: 끝으로 갈수록 별빛이 돈다
    const HN = [h(sx * 0.085, 0.165, -0.02), h(sx * 0.23, 0.2, 0.0), h(sx * 0.345, 0.28, 0.06), h(sx * 0.36, 0.42, 0.12), h(sx * 0.29, 0.54, 0.14)]; horned(B, 'head', HN, 0.052 * K, '#c8b8f0', { n: 11, seg: 9, tip: '#fff4c0', pow: 0.65 }); G.add(starShape(0.055, 0.5), '#ffe58a', { bone: 'head', pos: at('head', h(sx * 0.283, 0.575, 0.142)) });
    B.sweep([0, 1].map((t) => ({ p: at('head', h(sx * (0.1 + t * 0.035), 0.17 + t * 0.006, -0.018)), r: 0.066 * K, col: '#e0a83a' })), { seg: 10, bone: 'head', ref: [0, 1, 0], capStart: 'flat', capEnd: 'flat' });
    const q = F.hit(h(sx * 0.02, 0.062, 0.1), [sx * 0.86, 0.02, 0.5]); eye(B, G, q.p.map((v, i) => v + q.n[i] * 0.008), [q.n[0] + sx * 0.1, q.n[1] * 0.4 + 0.1, q.n[2] + 0.3], sx, { bulge: 1.8, w: 0.062, up: 0.046, lo: 0.034, lw: 0.013, tilt: 0.2, frown: 0.7, col: c.look.eyes, iris: '#ffb84a', irisR: 0.036, pupil: 'round', pc: '#141230', line: '#0c0f2c' });
    ear(B, h(sx * 0.14, 0.12, -0.05), [sx, 0.12, -0.25], [sx * 0.2, -0.5, 0.85], { h: 0.26, w: 0.085, col: P.body, inn: P.earIn, tip: P.back, lean: 0.15 });
  }
  // 이마의 별, 코뚜레, 목의 워낭
  if (!Builder.replay) { const q = F.hit(h(0, 0.12, 0), [0, 0.35, 1]); G.add(starShape(0.075, 0.3), '#ffe58a', { bone: 'head', pos: at('head', q.p.map((v, i) => v + q.n[i] * 0.012)), ...face(q.n) }); }
  B.add(new THREE.TorusGeometry(0.05, 0.012, 7, 18), '#f0c24a', { bone: 'head', pos: at('head', h(0, -0.135, 0.36)), rot: [0.25, 0, 0] });
  { const N = 26, z0 = lerp(fz + 0.1, hd.z - 0.07, 0.42), y0 = lerp(H + 0.15, hd.y + 0.03, 0.42), R = Array.from({ length: N + 1 }, (_, i) => { const a = (i / N) * TAU, q = F.hit([0, y0, z0], [Math.sin(a), Math.cos(a), -Math.cos(a) * 0.55]); return { p: at('neck', q.p.map((v, k) => v + q.n[k] * 0.012)), rx: 0.03, rz: 0.014, col: i % 4 < 2 ? '#d8485a' : '#a8304a' }; }); B.sweep(R, { seg: 6, bone: 'neck', ref: [0, 0.5, 1] });
    const q = F.hit([0, y0, z0], [0, -1, 0.55]), b = at('neck', q.p); B.sweep([[0.02, 0.012], [-0.02, 0.035], [-0.05, 0.05], [-0.12, 0.066], [-0.13, 0.05]].map(([y, r]) => ({ p: [b[0], b[1] + y, b[2] + 0.02], r, col: y < -0.1 ? '#fff0b0' : '#f0c24a' })), { seg: 12, bone: 'neck', ref: [0, 0, 1], capEnd: 'flat' }); G.orb(0.022, '#fff6c8', { bone: 'neck', pos: [b[0], b[1] - 0.135, b[2] + 0.02] }, 8, 6); }
  // 옆구리의 별자리: 점을 잇는 가는 빛줄
  if (!Builder.replay) {
    const ST = [[-0.62, 0.12], [-0.4, 0.24], [-0.14, 0.13], [0.1, 0.24], [0.36, 0.36], [0.46, 0.1], [0.26, -0.06], [-0.02, -0.12], [-0.44, -0.04]], LN = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 2], [2, 7], [1, 8]];
    for (const sx of [1, -1]) { const ray = ([z, y]) => [[0, H + y * 0.6, z], [sx, y * 1.1, 0]]; for (const [a, b] of LN) stroke(G, F, [ray(ST[a]), ray(ST[b])], 0.0075, '#8fb8ff', { fat: 1, n: 9 }); ST.forEach((v, i) => { const q = F.hit(...ray(v)), r = i % 3 ? 0.05 : 0.075, b = v[0] > 0.2 ? 'chest' : 'body'; G.add(starShape(r, 0.3), i % 3 ? '#ffffff' : '#ffe58a', { bone: b, pos: at(b, q.p.map((e, k) => e + q.n[k] * 0.012)), ...face(q.n) }); }); }
    for (let i = 0; i < 46; i++) { const z = -0.7 + rnd(i) * 1.25, a = rnd(i, 2) * PI * 1.3 - PI * 0.65, q = F.hit([0, H + 0.03, z], [Math.sin(a), Math.cos(a), 0]), b = z > 0.2 ? 'chest' : 'body'; G.orb(0.006 + rnd(i, 3) * 0.008, i % 3 ? '#dfe8ff' : '#ffe9a8', { bone: b, pos: at(b, q.p) }, 6, 4); }
  }
  // 갈기와 앞머리, 목 밑 털, 꼬리 끝의 별 털뭉치
  const L = (p, d, dir, o) => { const q = F.hit(p, d); lock(B, F, q, dir, o); };
  for (let i = 0; i < 15; i++) { const t = i / 14, z = lerp(hd.z - 0.06, 0.05, t), y = z > fz ? lerp(H + 0.1, hd.y, (z - fz) / (hd.z - fz)) : H + 0.1; for (const x of i % 2 ? [-0.16, 0.16] : [0]) L([0, y, z], [x, 1, 0], [x * 1.2, 0.2, -1], { len: 0.2 * (1 - 0.35 * t), w: 0.045, th: 0.025, up: 0.8, bend: [0, -0.35, -0.1], col: P.back, tip: i % 3 ? '#6a7ae0' : '#a8c8ff' }); }
  for (let i = 0; i < 9; i++) { const u = (i % 3) - 1; L(h(0, 0.12, -0.02 + Math.floor(i / 3) * 0.025), [u * 0.35, 1, 0.1], [u * 0.45, -0.25, 1], { len: 0.17 * K * 0.8, w: 0.036, up: 0.6, bend: [0, -0.7, 0], col: P.back, tip: i % 2 ? '#8fa8ff' : '#5a6ad0', bone: 'head' }); }
  for (let i = 0; i < 8; i++) L([0, H - 0.02, fz + 0.02 + i * 0.045], [(i % 2 ? 1 : -1) * 0.14, -1, 0.35], [0, -1, -0.15], { len: 0.13, w: 0.036, up: 0.3, col: P.back, tip: '#7a8af0' });
  tails(c, (t) => 0.032 * (1 - 0.45 * t), { r: 0.05, cell: 0.026, n: 7, paint: (u) => mixL(P.body, P.back, u), lockCol: (u) => (u > 0.95 ? '#d8e8ff' : '#7a9aff'), locks: [0, 1, 2, 3, 4, 5].map((i) => [0.86 + (i % 2) * 0.07, i * 1.05, 3.6, 0.6, 0]) });
  c.F = F; c.h = h;
}
// 별로 흩어졌다가 모이는 몸: scatter(true) 면 몸이 사라지고 빛가루만 남는다(빛가루는 combatfx 가 뿌린다)
export function oxForm(m) { const up = m.afterUpdate; let k = 1, want = 1; m.scatter = (on) => { want = on ? 0 : 1; }; m.afterUpdate = (dt) => { up.call(m, dt); if (m.dead) want = 1; if (k === want) return; k += Math.sign(want - k) * Math.min(Math.abs(want - k), dt * (want ? 7 : 4)); m.inner.visible = k > 0.02; m.inner.scale.set(m.scale * (0.35 + 0.65 * k), m.scale * (1.5 - 0.5 * k), m.scale * (0.35 + 0.65 * k)); }; }

// ------------------------------------------------------------------ 해파리와 거미가 함께 쓰는 바탕
export class Odd extends RigModel {
  constructor(p) {
    super({ rig: p.rig, geometry: p.geometry, glowGeometry: p.glowGeometry, scale: p.scale, height: p.height, bound: p.bound, toon: p.toon });
    this.proto = p; this.I = p.rig.index; this.stance = p.stance; this.deadPose = p.deadPose; this.eyesI = this.I.eyes; this._blink = 0.5 + Math.random() * 4; this.ph = Math.random() * TAU;
    for (const d of p.dangles || []) this.addDangle(d.name, d);
  }
  afterUpdate(dt) { blinkEyes(this, dt); }
  resolveAction(name, opts) { return resolveMonsterAction(this, name, opts); }
}
export const proto = (o, Model, def) => ({ compiled: new Map(), kinds: (def.attacks || []).map((a) => (a.shape === 'haz' || a.shape === 'hop' ? a.shape : attackKind(a))), create() { return new Model(this); }, ...o });

// ================================================================== 별해파리: 비치는 갓 속에 별을 품은 얼굴이 있다
const JY = 1.5, NT = 8, NA = 4;
let _bell = null;
export function bellMaterial() {
  if (_bell) return _bell;
  _bell = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  _bell.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBn, vBv;').replace('#include <project_vertex>', '#include <project_vertex>\n\tvBn = transformedNormal; vBv = -mvPosition.xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBn, vBv;').replace('#include <color_fragment>', '#include <color_fragment>\n\tfloat bf = pow( 1.0 - abs( dot( normalize( vBn ), normalize( vBv ) ) ), 1.5 );\n\tdiffuseColor.a = mix( 0.2, 0.92, bf ); diffuseColor.rgb = mix( diffuseColor.rgb * 0.8, vec3( 0.92, 0.96, 1.0 ), bf * bf * 0.55 );');
  };
  _bell.customProgramCacheKey = () => 'bell';
  return _bell;
}
export function buildJelly(def, look) {
  const body = look.body, pink = look.belly, glow = look.glow, white = '#f4ecff';
  const rigDef = [['root', null, 0, 0, 0], ['body', 'root', 0, JY, 0], ['bell', 'body', 0, 0.02, 0], ['core', 'body', 0, 0.05, 0], ['eyes', 'core', 0, 0.02, 0.27]], tw = [];
  for (let i = 0; i < NT; i++) { const a = (i / NT) * TAU + 0.2; for (let j = 0; j < 4; j++) rigDef.push([`t${i}${j}`, j ? `t${i}${j - 1}` : 'body', j ? 0 : Math.sin(a) * 0.46, j ? -0.24 : -0.1, j ? 0 : Math.cos(a) * 0.46]); }
  for (let i = 0; i < NA; i++) { const a = (i / NA) * TAU + PI / 4; for (let j = 0; j < 3; j++) rigDef.push([`a${i}${j}`, j ? `a${i}${j - 1}` : 'body', j ? 0 : Math.sin(a) * 0.15, j ? -0.27 : -0.12, j ? 0 : Math.cos(a) * 0.15]); } void tw;
  const rig = makeRig(rigDef), B = new Builder(rig), G = new Builder(rig), T = new Builder(rig), Y = JY;
  // 속몸: 젤리 같은 둥근 머리. 큰 눈과 작은 입
  const F = new Flesh(rig, { sym: true, k: 0.06, ao: 0.25 }); F.ball([0, Y + 0.07, 0], [0.31, 0.27, 0.29], { bone: 'core' }); F.ball([0, Y - 0.07, 0], [0.22, 0.14, 0.21], { bone: 'core', k: 0.09 }); F.ball([0.13, Y + 0.09, 0.28], [0.07, 0.08, 0.04], { bone: 'core', both: 1, k: 0.03, cut: 1 });
  F.paint((x, y, z, nx, ny) => [[white, '#c8b8ff', sst(0.4, -0.8, ny)], pink, 0.75 * Math.exp(-(Math.pow((Math.abs(x) - 0.2) / 0.05, 2) + Math.pow((y - Y + 0.0) / 0.035, 2))) * sst(0, 0.1, z)]); F.mark((x, y, z) => (z < 0.1 ? 1 : Math.max(Math.abs(x) - 0.045, Math.abs(y - (Y - 0.02 + 9 * x * x)) - 0.008)), '#5a3a8a'); F.mesh(B, { cell: 0.034, fine: [{ box: [[-0.26, Y - 0.08, 0.1], [0.26, Y + 0.22, 0.36]], cell: 0.017 }] });
  for (const s of [1, -1]) { const q = F.hit([s * 0.1, Y + 0.08, 0.05], [s * 0.18, 0.02, 1]); eye(B, G, q.p.map((v, i) => v + q.n[i] * 0.012), [q.n[0] * 0.6 + s * 0.08, 0.06, 1], s, { w: 0.062, up: 0.066, lo: 0.056, bulge: 1.5, tilt: 0.06, frown: 0.25, col: '#ffffff', iris: '#4a3ab0', iris2: '#8a7af0', irisR: 0.045, pupil: 'round', pc: '#1a1240', line: '#2a1a5a', lw: 0.01 }); }
  // 갓 위쪽에 뜬 별 넷(해파리의 네잎 무늬)
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + PI / 4; G.add(starShape(0.085, 0.35), i % 2 ? '#ffe58a' : glow, { bone: 'bell', pos: [Math.sin(a) * 0.19, 0.34, Math.cos(a) * 0.19], rot: [-PI / 2 + 0.5, a, 0], order: 'YXZ' }); }
  // 비치는 갓: 바깥 껍질과 가장자리의 물결 레이스
  { const N = 40, R = [[0.02, 0.5], [0.2, 0.485], [0.36, 0.43], [0.5, 0.32], [0.585, 0.17], [0.615, 0.02], [0.6, -0.1], [0.575, -0.17], [0.6, -0.25]], pos = [], col = [], idx = [], k = new THREE.Color(); R.forEach(([r, y], j) => { for (let i = 0; i <= N; i++) { const a = (i / N) * TAU, w = j > 5 ? (j - 5) / 3 : 0, l = 1 + 0.05 * w * Math.sin(a * NT * 2), rib = 0.5 + 0.5 * Math.cos(a * NT); pos.push(Math.sin(a) * r * l, y - w * 0.05 * Math.abs(Math.sin(a * NT)), Math.cos(a) * r * l); k.set(mix(mix(body, glow, 0.35 * rib), pink, sst(2.5, 7.5, j) * 0.9)); col.push(k.r, k.g, k.b); } });
    for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < N; i++) { const p = j * (N + 1) + i, q = p + N + 1; idx.push(p, q, q + 1, p, q + 1, p + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); T.add(g, null, { bone: 'bell' }); }
  for (let i = 0; i < NT; i++) { const a = ((i + 0.5) / NT) * TAU; G.sweep([[0.1, 0.497], [0.3, 0.46], [0.47, 0.355], [0.575, 0.2], [0.613, 0.03], [0.59, -0.13]].map(([r, y], j) => ({ p: [Math.sin(a) * r, y, Math.cos(a) * r], r: 0.0045 + j * 0.0007, col: mix('#cfe4ff', pink, j / 6) })), { seg: 5, bone: 'bell', ref: [Math.cos(a), 0, -Math.sin(a)] }); G.orb(0.024, i % 2 ? '#ffd8f4' : '#fff0b0', { bone: 'bell', pos: [Math.sin(a) * 0.6, -0.19, Math.cos(a) * 0.6] }, 8, 6); }
  // 촉수: 빛구슬이 꿰인 긴 줄
  for (let i = 0; i < NT; i++) for (let j = 0; j < 4; j++) { const L = 0.24, c0 = mix(glow, pink, j / 4), c1 = mix(glow, pink, (j + 1) / 4), r = 0.02 - j * 0.0042; B.sweep([0, 0.5, 1].map((t) => ({ p: [0, -L * t, 0], r: r - 0.004 * t, col: mix(c0, c1, t) })), { seg: 6, bone: `t${i}${j}`, ref: [0, 0, 1], capStart: 'round', capEnd: 'round' }); if ((i + j) % 2) G.orb(0.022 - j * 0.003, j % 2 ? '#ffe9b0' : '#e8f4ff', { bone: `t${i}${j}`, pos: [0, -L * 0.5, 0] }, 7, 5); }
  // 속촉수: 레이스처럼 너울거리는 넓은 띠
  for (let i = 0; i < NA; i++) for (let j = 0; j < 3; j++) for (const u of [0, PI / 2]) B.sweep([0, 0.25, 0.5, 0.75, 1].map((t) => { const q = j + t; return { p: [0.022 * Math.sin(q * 7 + i + u), -0.27 * t, 0.022 * Math.cos(q * 6 + i)], rx: Math.max(0.006, (0.088 - q * 0.02) * (0.75 + 0.35 * Math.sin(q * 9 + i))), rz: 0.007, col: mix(mix(pink, '#ffffff', 0.35), body, q / 3) }; }), { seg: 6, bone: `a${i}${j}`, ref: [Math.cos(u + i), 0, Math.sin(u + i)], capStart: 'round', capEnd: 'round' });
  const geometry = B.build(), glowGeometry = G.build(), shell = T.build(), stance = makePose(rig, null, {}), deadPose = makePose(rig, null, { root: [0, -(JY - 0.2), 0], body: [0.25, 0, 0.5] });
  const S = { zapW: { root: [0, 0.14, 0], body: [0, 0, 0] }, zapS: { root: [0, -0.22, 0], body: [0, 0, 0] }, spitW: { root: [0, 0.1, -0.22], body: [-0.42, 0, 0] }, spitS: { root: [0, -0.02, 0.22], body: [0.34, 0, 0] }, hit: { root: [0, 0.03, -0.14], body: [-0.32, 0.2, 0.18] } };
  const defs = { 'windup:arc': windupDef(S.zapW), 'strike:arc': strikeDef(S.zapW, S.zapS), 'windup:proj': windupDef(S.spitW), 'strike:proj': strikeDef(S.spitW, S.spitS), 'windup:haz': windupDef(S.zapW), 'strike:haz': strikeDef(S.zapW, S.zapS), hit: { keys: [[0.3, S.hit, 'snap']] } };
  return proto({ rig, geometry, glowGeometry, shell, height: JY + 0.62, scale: look.scale || 1, stance, deadPose, bound: new THREE.Sphere(new THREE.Vector3(0, 1.2, 0), 1.7), toon: { rim: 0.9, detail: { s: 1.2, a: 0.08, w: 0.2 }, emissive: '#ffffff', emissiveIntensity: 0.3, emissiveByColor: true }, defs, shake: [rig.index.body] }, JellyModel, def);
}
class JellyModel extends Odd {
  constructor(p) { super(p); this.shell = bindSkinned(p.shell, bellMaterial(), this.skeleton, p.bound); this.shell.renderOrder = 3; this.inner.add(this.shell); this.puff = 0; this.onStealth = (on) => { this.shell.visible = !on; }; }
  locomotion(P, t, m, dt) {
    const I = this.I, rig = this.rig, w = this.action?.name === 'windup' ? 1 : 0; this.puff += (w - this.puff) * Math.min(1, dt * 7); P.set(this.stance);
    this.ph += dt * (2.3 + m * 2.2 + this.puff * 9); const ph = this.ph, s = Math.sin(ph); P[rig.PY] += 0.1 * Math.sin(ph - 0.9) + 0.05 * Math.sin(t * 0.8 + this.seed); P[rig.PX] += 0.07 * Math.sin(t * 0.7 + this.seed) * (1 - m); P[I.body * 3] += 0.4 * m + 0.05 * s; P[I.body * 3 + 2] += 0.07 * Math.sin(t * 0.9 + this.seed) - this.turn * 0.3; P[I.core * 3] -= 0.3 * m; void s;
    // 촉수: 물결이 뿌리에서 끝으로 내려간다. 나아가면 뒤로 끌리고, 힘을 모으면 활짝 벌어진다
    for (let i = 0; i < NT; i++) { const a = (i / NT) * TAU + 0.2, sa = Math.sin(a), ca = Math.cos(a); for (let j = 0; j < 4; j++) { const q = 0.17 * (0.5 + j * 0.35) * Math.sin(ph - j * 0.85 - i * 1.3), o = (j ? -0.02 : 0.16) + this.puff * (j ? 0.26 : 0.5) + 0.07 * Math.sin(ph - 1.2 - j * 0.5), k = I[`t${i}${j}`] * 3; P[k] += -ca * o + ca * q * 0.6 + m * (j ? 0.12 : 0.1); P[k + 2] += sa * o + q * 0.8 * (1 - Math.abs(ca) * 0.4); } }
    for (let i = 0; i < NA; i++) for (let j = 0; j < 3; j++) { const k = I[`a${i}${j}`] * 3, q = 0.16 * (0.5 + j * 0.4) * Math.sin(ph * 0.8 - j * 1.1 + i * 1.57); P[k] += q + 0.14 * m; P[k + 2] += 0.13 * (0.5 + j * 0.4) * Math.cos(ph * 0.8 - j * 1.1 + i * 2.1); }
  }
  afterUpdate(dt) { super.afterUpdate(dt); const e = Math.pow(0.5 + 0.5 * Math.sin(this.ph), 2), k = this.dead ? 0.8 - 0.3 * this.deadW : 1, b = this.bones[this.I.bell], x = 1 + 0.09 * e - 0.05 + this.puff * 0.14; b.scale.set(x, (1.06 - 0.13 * e - this.puff * 0.1) * k, x); }
}

// ================================================================== 은실거미: 배에 은실을 실패처럼 감고 다닌다
const SY = 0.66, SA = 0.62, SB = 0.94;                    // 몸 높이, 다리 두 마디
const SLEG = [[0.2, 0.26, 0.74, 1.18], [0.23, 0.1, 1.16, 0.52], [0.22, -0.06, 1.18, -0.36], [0.17, -0.2, 0.82, -1.12]];      // 뿌리 x, z → 발 x, z
export function buildSpider(def, look) {
  const sil = look.body, lil = look.belly, dk = '#3c3f70', dk2 = '#2a2c54', pink = look.eyes, silk = '#eef2ff', gold = '#e8c05a';
  const rigDef = [['root', null, 0, 0, 0], ['body', 'root', 0, SY, 0], ['abd', 'body', 0, 0.06, -0.22], ['spin', 'abd', 0, 0.12, -0.98], ['eyes', 'body', 0, 0.09, 0.42]];
  for (const [n, s] of SIDES) { rigDef.push(['fang' + n, 'body', s * 0.075, -0.02, 0.4], ['palp' + n, 'body', s * 0.15, -0.04, 0.36], ['palq' + n, 'palp' + n, 0, 0.06, 0.2]); SLEG.forEach(([x, z], i) => rigDef.push([`hp${n}${i}`, 'body', s * x, 0.0, z], [`kn${n}${i}`, `hp${n}${i}`, s * SA, 0, 0])); }
  const rig = makeRig(rigDef), B = new Builder(rig), G = new Builder(rig), W = (b) => rig.world[rig.index[b]], at = (b, p) => { const w = W(b); return [p[0] - w.x, p[1] - w.y, p[2] - w.z]; }, F = new Flesh(rig, { sym: true, k: 0.05, ao: 0.42 }), b = { bone: 'body' };
  // 머리가슴
  F.ball([0, SY + 0.02, 0.0], [0.26, 0.17, 0.3], b); F.ball([0, SY + 0.07, 0.26], [0.19, 0.16, 0.17], { ...b, k: 0.07 }); F.ball([0, SY + 0.13, 0.06], [0.13, 0.08, 0.16], { ...b, k: 0.06 }); F.ball([0, SY - 0.09, 0.02], [0.2, 0.1, 0.24], { ...b, k: 0.05 }); F.limb([0, SY + 0.03, -0.2], [0, SY + 0.05, -0.32], 0.09, 0.075, { bone: 'abd', k: 0.05 }); F.ball([0.085, SY + 0.09, 0.42], [0.065, 0.065, 0.05], { ...b, both: 1, k: 0.03, cut: 1 });
  F.paint((x, y, z, nx, ny) => { const a = Math.atan2(x, z + 0.1), ray = Math.pow(Math.abs(Math.cos(a * 4)), 6); return [[sil, '#ffffff', 0.4 * Math.max(0, ny)], dk, cl(0.6 * ray * sst(0.02, 0.2, Math.hypot(x, z)) * sst(-0.1, 0.4, ny) + 0.7 * sst(0, -0.6, ny), 0, 0.85)]; }); F.mesh(B, { cell: 0.036, fine: [{ box: [[-0.22, SY - 0.08, 0.2], [0.22, SY + 0.26, 0.46]], cell: 0.019 }] });
  // 배: 앞뒤에 옻칠한 테를 두른 실패. 그 사이에 은실이 겹겹이 감겼다
  const A = new Flesh(rig, { sym: true, k: 0.06, ao: 0.4 }), ay = SY + 0.2, az = -0.76, ab = { bone: 'abd' }; A.ball([0, ay, az], [0.4, 0.38, 0.5], ab); A.ball([0, ay + 0.06, az - 0.1], [0.36, 0.36, 0.36], { ...ab, k: 0.1 }); A.limb([0, ay - 0.06, az - 0.42], [0, ay - 0.08, az - 0.62], 0.13, 0.03, { bone: 'spin', k: 0.05 });
  A.paint((x, y, z, nx, ny) => { const w = Math.sin(z * 62 + 0.5 * Math.sin(Math.atan2(x, y - ay) * 3)), mid = sst(0.4, 0.3, Math.abs(z - az + 0.02)); return mid > 0.5 ? mixL(mix(sil, silk, 0.5 + 0.5 * Math.max(0, ny)), lil, w > 0.35 ? 0.62 : 0.1 + 0.25 * sst(0, -0.7, ny)) : mixL(dk, dk2, 0.5 - ny * 0.4); }); A.mesh(B, { cell: 0.042 });
  if (!Builder.replay) {
    const hoop = (z, r, col, k = 1.02, P = B, tilt = 0) => P.sweep(Array.from({ length: 33 }, (_, i) => { const a = (i / 32) * TAU, q = A.hit([0, ay, z], [Math.sin(a), Math.cos(a), tilt * Math.sin(a)]); return { p: at('abd', [q.p[0] * k, ay + (q.p[1] - ay) * k, q.p[2]]), r, col }; }), { seg: 6, bone: 'abd', ref: [0, 0, 1] });
    for (const z of [0.33, -0.36]) { hoop(az + z, 0.032, dk2, 1.04); hoop(az + z + 0.03, 0.012, gold, 1.07); hoop(az + z - 0.03, 0.012, gold, 1.07); } for (let i = 0; i < 6; i++) hoop(az + 0.24 - i * 0.095, 0.0085, silk, 1.012, i % 2 ? G : B, (i % 2 ? 1 : -1) * 0.12);
    // 등의 초승달과 별
    const pt = (u, v) => A.hit([0, ay, az - 0.02 - v], [u, 1, 0]); G.sweep(Array.from({ length: 13 }, (_, i) => { const t = i / 12, a = -2.2 + t * 4.4, q = pt(Math.sin(a) * 0.44, -Math.cos(a) * 0.15); return { p: at('abd', q.p.map((e, k) => e + q.n[k] * 0.012)), rx: 0.05 * Math.sin(PI * cl(t, 0.02, 0.98)), rz: 0.007, col: '#ffe9a8' }; }), { seg: 6, bone: 'abd', ref: [0, 1, 0] }); const c = pt(0, 0.05); G.add(starShape(0.06, 0.3), '#ff8ab8', { bone: 'abd', pos: at('abd', c.p.map((e, k) => e + c.n[k] * 0.014)), ...face(c.n) });
    // 어깨와 배 끝의 솜털
    for (let r = 0; r < 3; r++) for (let i = 0; i < 13; i++) { const a = ((i + (r % 2) * 0.5) / 13) * TAU, q = F.hit([0, SY + 0.02, -0.02 - r * 0.02], [Math.sin(a), 0.55 + r * 0.28, Math.cos(a) * 1.1]); if (q.p[2] > 0.22) continue; lock(B, F, q, [Math.sin(a), 0.35, Math.cos(a) - 0.6], { len: 0.15, w: 0.034, up: 0.75, bend: [0, -0.3, -0.2], col: r % 2 ? lil : sil, tip: (i + r) % 3 ? silk : '#ff9ac0', bone: 'body', line: r === 0 ? undefined : false }); }
    for (let r = 0; r < 2; r++) for (let i = 0; i < 12; i++) { const a = ((i + r * 0.5) / 12) * TAU, q = A.hit([0, ay, az - 0.4 - r * 0.06], [Math.sin(a), Math.cos(a), -0.3]); lock(B, A, q, [Math.sin(a) * 0.3, Math.cos(a) * 0.3, -1], { len: 0.17, w: 0.04, up: 0.45, col: dk, tip: r ? '#ff9ac0' : lil, bone: r ? 'spin' : 'abd', line: false }); }
  }
  // 눈 여섯: 앞의 큰 눈 둘과 이마의 작은 눈 넷
  for (const s of [1, -1]) { const q = F.hit([s * 0.05, SY + 0.09, 0.2], [s * 0.24, 0.02, 1]); eye(B, G, q.p.map((v, i) => v + q.n[i] * 0.018), [q.n[0] * 0.6 + s * 0.12, 0.08, 1], s, { w: 0.066, up: 0.064, lo: 0.052, bulge: 1.6, tilt: 0.3, frown: 0.7, col: '#ffd8e6', iris: pink, iris2: '#ffb0d0', irisR: 0.05, pupil: 'round', pc: '#2a0c30', line: '#1a1638', lw: 0.011 }); if (!Builder.replay) for (const [x, y, r] of [[0.32, 0.42, 0.024], [0.62, 0.3, 0.019]]) { const e = F.hit([0, SY + 0.09, 0.2], [s * x, y, 0.8]); B.orb(r * 1.35, dk2, { bone: 'eyes', pos: at('eyes', e.p) }, 9, 7); G.orb(r, pink, { bone: 'eyes', pos: at('eyes', e.p.map((v, i) => v + e.n[i] * r * 0.7)) }, 9, 7); G.orb(r * 0.35, '#ffffff', { bone: 'eyes', pos: at('eyes', e.p.map((v, i) => v + e.n[i] * r * 1.5 + (i === 1 ? r * 0.4 : 0))) }, 6, 4); } }
  // 엄니와 더듬이다리
  for (const [n, s] of SIDES) { const w = W('fang' + n), P = (x, y, z) => [w.x + s * x, w.y + y, w.z + z]; B.sweep([[0, 0.02, -0.02, 0.055, sil], [0, -0.05, 0.02, 0.058, lil], [0, -0.13, 0.03, 0.046, dk]].map(([x, y, z, r, col]) => ({ p: [s * x, y, z], r, col })), { seg: 9, bone: 'fang' + n, capStart: 'round', capEnd: 'round' }); horned(B, 'fang' + n, [P(0, -0.13, 0.04), P(0.012, -0.21, 0.055), P(-0.02, -0.29, 0.01)], 0.028, dk2, { n: 5, seg: 7, tip: '#ff6a9a' });
    B.sweep([[0, 0, 0, 0.034, lil], [0, 0.05, 0.1, 0.036, sil], [0, 0.06, 0.2, 0.03, dk]].map(([x, y, z, r, col]) => ({ p: [x, y, z], r, col })), { seg: 7, bone: 'palp' + n, capStart: 'round', capEnd: 'round' }); B.sweep([[0, 0, 0, 0.03, dk], [0, -0.09, 0.08, 0.034, sil], [0, -0.2, 0.1, 0.022, '#ff9ac0']].map(([x, y, z, r, col]) => ({ p: [x, y, z], r, col })), { seg: 7, bone: 'palq' + n, capStart: 'round', capEnd: 'round' });
    // 다리: 곧게 뻗은 꼴로 빚고 발 자리에 맞춰 굽힌다. 마디마다 고리 무늬와 솜털, 끝은 바늘
    for (let i = 0; i < 4; i++) { const A0 = `hp${n}${i}`, K0 = `kn${n}${i}`, w0 = { [A0]: 1 }, w1 = { [K0]: 1 }, wm = { [A0]: 0.5, [K0]: 0.5 }, h = W(A0), p = (x, y = 0) => [h.x + s * x, h.y + y, h.z]; B.sweep([[-0.04, 0.045, dk, w0], [0.08, 0.062, sil, w0], [0.2, 0.068, silk, w0], [0.34, 0.058, sil, w0], [0.36, 0.057, dk, w0], [0.44, 0.052, dk, w0], [0.46, 0.05, sil, w0], [SA - 0.02, 0.048, lil, wm]].map(([x, r, col, w]) => ({ p: p(x, x > 0.05 && x < 0.4 ? 0.012 : 0), r, col, w })), { seg: 8, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' });
      B.sweep([[SA - 0.02, 0.048, lil, wm], [SA + 0.1, 0.05, silk, w1], [SA + 0.26, 0.04, sil, w1], [SA + 0.28, 0.038, dk, w1], [SA + 0.38, 0.034, dk, w1], [SA + 0.4, 0.031, sil, w1], [SA + 0.6, 0.023, lil, w1], [SA + 0.62, 0.022, dk2, w1], [SA + SB, 0.004, gold, w1]].map(([x, r, col, w]) => ({ p: p(x, x > SA + 0.4 ? -0.05 * Math.pow((x - SA - 0.4) / 0.54, 2) : 0), r, col, w })), { seg: 8, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' });
      G.orb(0.021, '#ff8ab8', { bone: K0, pos: [0, 0.04, 0] }, 7, 5); for (let j = 0; j < 5; j++) { const x = 0.12 + j * 0.095; lock(B, F, { p: p(x, 0.055), n: [0, 1, 0] }, [s * 0.8, 0.4, (j % 2 ? 1 : -1) * 0.5], { len: 0.09, w: 0.018, up: 0.8, col: sil, tip: silk, bone: A0, line: false }); }
    }
  }
  const geometry = B.build(), glowGeometry = G.build(), stance = makePose(rig, null, { abd: [-0.12, 0, 0], palpL: [0, 0.15, 0], palpR: [0, -0.15, 0] });
  const curl = {}; for (const [n, s] of SIDES) for (let i = 0; i < 4; i++) { curl[`hp${n}${i}`] = [0, s * (0.6 - i * 0.4), s * 0.75]; curl[`kn${n}${i}`] = [0, 0, -s * 2.5]; } const deadPose = makePose(rig, null, { ...curl, root: [0, -0.02, 0], body: [0, 0, PI * 0.93], abd: [0.1, 0, 0] });
  const up = (o) => { const r = {}; for (const k in o) { const m = /^(hp|kn|palp|fang)(\d?)$/.exec(k); if (!m) { r[k] = o[k]; continue; } const [a, y, z] = o[k]; r[m[1] + 'L' + m[2]] = [a, y, z]; r[m[1] + 'R' + m[2]] = [a, -y, -z]; } return r; };
  const S = {
    biteW: up({ root: [0, 0.1, -0.24], body: [-0.42, 0, 0], abd: [0.32, 0, 0], hp0: [0, -0.2, 0.85], kn0: [0, 0, 0.7], hp1: [0, -0.1, 0.25], fang: [-0.6, 0, 0.25], palp: [-0.5, 0.3, 0] }), biteS: up({ root: [0, -0.1, 0.36], body: [0.3, 0, 0], abd: [-0.15, 0, 0], hp0: [0, -0.3, -0.2], kn0: [0, 0, 0.35], fang: [0.55, 0, -0.1], palp: [0.4, 0, 0] }),
    silkW: up({ root: [0, 0.2, 0], body: [0.42, 0, 0], abd: [1.05, 0, 0], hp0: [0, 0, 0.15] }), silkS: up({ root: [0, 0.24, -0.16], body: [0.5, 0, 0], abd: [1.6, 0, 0] }),
    hopW: up({ root: [0, -0.26, 0], body: [-0.1, 0, 0], abd: [0.2, 0, 0] }), hopS: up({ root: [0, 0.5, 0.1], body: [-0.35, 0, 0], abd: [-0.3, 0, 0], hp0: [0, 0, 0.6], hp1: [0, 0, 0.5], hp2: [0, 0, 0.5], hp3: [0, 0, 0.6] }),
    sprayW: up({ root: [0, 0.05, 0.1], body: [0.3, 0, 0], abd: [-0.9, 0, 0] }), sprayS: up({ root: [0, -0.1, 0], body: [0.12, 0, 0], abd: [-1.25, 0, 0] }), hit: up({ root: [0, -0.05, -0.12], body: [-0.2, 0.12, 0.1], abd: [0.25, 0, 0.1], fang: [-0.4, 0, 0.2] }),
  };
  const I = rig.index, chat = { fn(Q, u, t) { const c = 0.25 * Math.sin(t * 34); Q[I.fangL * 3] += c; Q[I.fangR * 3] -= c; Q[I.abd * 3 + 2] += 0.04 * Math.sin(t * 40); } };
  const defs = { 'windup:arc': windupDef(S.biteW, chat), 'strike:arc': strikeDef(S.biteW, S.biteS), 'windup:thrust': windupDef(S.silkW, chat), 'strike:thrust': strikeDef(S.silkW, S.silkS), 'windup:circle': windupDef(S.biteW, chat), 'strike:circle': strikeDef(S.biteW, S.biteS), 'windup:haz': windupDef(S.sprayW, chat), 'strike:haz': strikeDef(S.sprayW, S.sprayS), 'windup:hop': windupDef(S.hopW), 'strike:hop': strikeDef(S.hopW, S.hopS), hit: { upper: true, keys: [[0.3, S.hit, 'snap']] } };
  return proto({ rig, geometry, glowGeometry, height: 1.35, scale: look.scale || 1, stance, deadPose, bound: new THREE.Sphere(new THREE.Vector3(0, 0.7, -0.1), 2.0), toon: { rim: 0.8, detail: { s: 1.8, a: 0.2, w: 0.3 }, spec: { k: 0.12, p: 30 } }, defs, shake: [I.abd] }, SpiderModel, def);
}
const _m = new THREE.Matrix4(), _i = new THREE.Matrix4(), _q = new THREE.Vector3(), _one = new THREE.Vector3(1, 1, 1), _qt = new THREE.Quaternion();
class SpiderModel extends Odd {
  constructor(p) { super(p); this.legs = SIDES.flatMap(([n, s]) => SLEG.map(([hx, hz, fx, fz], i) => ({ s, i, A: this.I[`hp${n}${i}`], K: this.I[`kn${n}${i}`], hx: s * hx, hz, fx: s * fx, fz, ph: ((i + (s > 0 ? 0 : 1)) % 2) * 0.5 + i * 0.07 }))); }
  locomotion(P, t, m, dt) {
    const I = this.I, rig = this.rig; P.set(this.stance); this.stepK = m; this.cyc = (this.cyc + (this.dist || 0) * 0.72 + dt * Math.min(1, Math.abs(this.turn || 0) * 2) * 0.9) % 1; const b2 = Math.sin(this.cyc * TAU * 2), br = Math.sin(t * 1.9 + this.seed);
    P[rig.PY] += 0.018 * br + 0.025 * b2 * m; P[I.body * 3] += 0.03 * Math.sin(this.cyc * TAU * 2 + 1) * m; P[I.body * 3 + 2] += 0.03 * Math.sin(this.cyc * TAU) * m; P[I.abd * 3] += 0.05 * br + 0.06 * b2 * m; P[I.abd * 3 + 1] += 0.12 * Math.sin(this.cyc * TAU) * m + 0.05 * Math.sin(t * 0.8); P[I.spin * 3] += 0.15 * Math.sin(t * 3.1);
    for (const [n, s] of SIDES) { P[I['palp' + n] * 3] += 0.2 * Math.max(0, Math.sin(t * 3.4 + s * 1.2)); P[I['palq' + n] * 3] += 0.25 * Math.sin(t * 3.4 + s * 1.2 - 0.6); P[I['fang' + n] * 3] += 0.08 * Math.sin(t * 2.2 + s); }
  }
  applyPose(P, gw) {
    super.applyPose(P, gw);
    // 발은 땅을 짚고, 동작이 다리에 얹은 각은 그 위에 더한다
    const I = this.I, b = this.bones, body = b[I.body], root = b[0], dk = this.deadW, T = this.time; _qt.setFromEuler(body.rotation); _m.compose(body.position, _qt, _one); _i.copy(_m).invert(); const yaw = root.rotation.y, mx = Math.sin(yaw) * -1, mz = Math.cos(yaw), stride = 0.62 * this.stepK * (this.dir || 1), hi = cl(root.position.y - 0.22, 0, 1);
    for (const l of this.legs) {
      const f = (this.cyc + l.ph) % 1, sw = f < 0.55 ? 1 - (2 * f) / 0.55 : -1 + 2 * ease((f - 0.55) / 0.45), lift = f < 0.55 ? 0 : Math.sin(((f - 0.55) / 0.45) * PI) * 0.24 * this.stepK, tap = this.stepK < 0.1 && l.i === 0 ? 0.05 * Math.max(0, Math.sin(T * 1.6 + l.s * 1.5 + this.seed) - 0.8) * 5 : 0;
      _q.set(l.fx + mx * sw * stride * 0.5, lift + tap + hi * 0.8 - root.position.y, l.fz + mz * sw * stride * 0.5).applyMatrix4(_i); const dx = (_q.x - l.hx) * l.s, dy = _q.y, dz = _q.z - l.hz, h = Math.hypot(dx, dz), D = cl(Math.hypot(h, dy), 0.35, SA + SB - 0.02), a = Math.atan2(dy, h) + Math.acos(cl((SA * SA + D * D - SB * SB) / (2 * SA * D), -1, 1)), k = PI - Math.acos(cl((SA * SA + SB * SB - D * D) / (2 * SA * SB), -1, 1)), e = 1 - dk;
      let ay = -Math.atan2(dz, dx) * l.s + P[l.A * 3 + 1] * e, az2 = a * l.s + P[l.A * 3 + 2] * e, kz = -k * l.s + P[l.K * 3 + 2] * e; if (dk > 0) { const p = this.deadPose, w = 0.12 * Math.sin(T * 14 + l.i * 2 + l.s) * (1 - Math.min(1, this.deadT * 0.6)); ay = lerp(ay, p[l.A * 3 + 1], dk); az2 = lerp(az2, p[l.A * 3 + 2] + w, dk); kz = lerp(kz, p[l.K * 3 + 2] + w, dk); }
      b[l.A].rotation.set(0, ay, az2); b[l.K].rotation.set(0, 0, kz);
    }
  }
}

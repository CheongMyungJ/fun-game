// 사람 몸(플레이어·NPC): 6~7등신의 매끈한 몸, 그려 넣은 얼굴, 머리카락, 한복풍 옷, 흔들리는 옷자락.
//   buildBody(spec) → { rig, dims, geometry, glowGeometry, height, dangles, face }
//   Figure: 걷기·달리기·숨쉬기·눈 깜빡임을 가진 모델(RigModel)
//
// 회전 규약(본 오일러 순서 YXZ, 모델은 +Z 를 보고 +X 가 왼쪽):
//   아래로 늘어진 팔다리: rx < 0 앞으로, rx > 0 뒤로.   위로 선 몸통/머리: rx > 0 앞으로 숙임.
//   ry > 0 왼쪽으로 돌기.   왼팔 rz > 0 / 오른팔 rz < 0 이 바깥으로 벌리기.
//   손에 든 무기의 긴 축은 손 본의 +Z (팔을 늘어뜨리면 앞, 팔을 앞으로 뻗으면 위).
//   'spine' 에 준 회전은 허리(spine)와 가슴(chest)에 나뉘어 들어가 등이 부드럽게 휜다.
import { dyeParts } from './dye.js';
import * as THREE from 'three';
import { Builder, bindSkinned, makeRig, RigModel, makeMask, makePose, compileAction, shade, mix } from './util.js';
import { bipedLegs, restFeet, bipedGait, bipedGround, footAngle, plantFeet } from './gait.js';
import { faceTextures, clothUV, PLAIN_UV } from './face.js';
import { D2R, skullOf, headGeometry, addEars, addMask } from './skull.js';
import { headReady } from './realhead.js';
import { RealHead, RealFace } from './realbody.js';
import { addHair, combFlow, addKin, tailRig, tailLen } from './hair.js';
import { underHat, addHat, fitHat, lock, realBeard } from './hats.js';

const PI = Math.PI;
const SIDES = [['L', 1], ['R', -1]];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const sup = (n) => (a) => Math.pow(Math.pow(Math.abs(Math.cos(a)), n) + Math.pow(Math.abs(Math.sin(a)), n), -1 / n);

function bodyRigDef(d, extra = []) {
  return [
    ['root', null, 0, 0, 0],
    ['hips', 'root', 0, d.hipY, 0],
    ['spine', 'hips', 0, d.spineY, 0],
    ['chest', 'spine', 0, d.chestY, 0],
    ['head', 'chest', 0, d.neckY, 0],
    ['armL', 'chest', d.shoulderW, d.shoulderY, 0],
    ['foreL', 'armL', 0, -d.upperArm, 0],
    ['handL', 'foreL', 0, -d.foreArm, 0],
    ['armR', 'chest', -d.shoulderW, d.shoulderY, 0],
    ['foreR', 'armR', 0, -d.upperArm, 0],
    ['handR', 'foreR', 0, -d.foreArm, 0],
    ['legL', 'hips', d.hipW, -d.legDrop, 0],
    ['shinL', 'legL', 0, -d.thigh, 0],
    ['footL', 'shinL', 0, -(d.shin - d.ankle), 0],
    ['legR', 'hips', -d.hipW, -d.legDrop, 0],
    ['shinR', 'legR', 0, -d.thigh, 0],
    ['footR', 'shinR', 0, -(d.shin - d.ankle), 0],
    ...extra,
  ];
}

// 아래 → 위로 이어지는 본 사슬의 가중치(관절 높이 ys 에서 ±hs 만큼 섞는다)
function chainW(names, ys, hs) {
  return (y) => {
    for (let i = 0; i < ys.length; i++) {
      const lo = ys[i] - hs[i], hi = ys[i] + hs[i];
      if (y < lo) return { [names[i]]: 1 };
      if (y <= hi) { const t = (y - lo) / (hi - lo); return { [names[i]]: 1 - t, [names[i + 1]]: t }; }
    }
    return { [names[names.length - 1]]: 1 };
  };
}
// [y, rx, rz, 색?] 목록 → 스윕 고리(같은 높이에 색이 다른 고리를 겹쳐 두면 색 경계가 또렷해진다)
function col(B, x, z, pts, wAt, o = {}) {
  return B.sweep(pts.map((q) => ({ p: [x + (q[4] || 0), q[0], z + (q[5] || 0)], rx: q[1], rz: q[2], col: q[3], w: wAt(q[0]) })), o);
}

// ------------------------------------------------------------------ 손
// 손등·손바닥 한 덩이에 손가락 넷과 엄지를 붙인다. 팔을 늘어뜨리면 엄지가 앞(+Z), 손바닥이 몸 쪽을 본다.
//   grip: 손 본의 +Z 로 뻗은 자루(y = -0.045)를 감아쥔 손,  open: 힘을 빼고 살짝 오므린 손
function addHand(B, bone, sx, col, kind, lk) {
  const k = 0.55 + 0.5 * lk, grip = kind === 'grip', dark = shade(col, -0.035);
  const P = (x, y, z) => [sx * x * k, y * k, z * k];
  const o = grip ? 0.013 : 0;
  B.sweep([
    { p: P(0, 0.016, 0), rx: 0.021 * k, rz: 0.026 * k, col },
    { p: P(o * 0.5, -0.012, 0.001), rx: 0.02 * k, rz: 0.03 * k },
    { p: P(o, -0.036, 0.002), rx: 0.0185 * k, rz: 0.038 * k },
    { p: P(o * 1.25, -0.062, 0.001), rx: 0.016 * k, rz: 0.0385 * k },
    { p: P(o * 1.1, -0.074, 0), rx: 0.0125 * k, rz: 0.035 * k },
  ], { seg: 10, bone, capEnd: 'round', capLen: 0.006 });
  const LEN = [0.92, 1, 0.94, 0.76];
  for (let i = 0; i < 4; i++) {
    const z = 0.0285 - i * 0.0188, r = (i === 3 ? 0.0092 : 0.0104) * k, l = LEN[i];
    const pts = grip
      ? [[0.014, -0.066, z], [0.007, -0.083, z], [-0.013, -0.087, z], [-0.0275, -0.071, z], [-0.026, -0.051, z]]
      : [[0, -0.066, z], [-0.001, -0.066 - 0.026 * l, z * 1.04], [-0.008, -0.066 - 0.048 * l, z * 1.03], [-0.021, -0.066 - 0.064 * l, z]];
    B.sweep(pts.map((q, j) => ({ p: P(...q), rx: r * (1 - 0.07 * j), rz: r * (1 - 0.07 * j), col: i % 2 ? dark : col })), { seg: 6, bone, ref: [0, 0, 1], capEnd: 'round', capLen: r * 0.8 });
  }
  const th = grip ? [[0.006, -0.014, 0.022], [-0.006, -0.026, 0.04], [-0.024, -0.041, 0.04], [-0.034, -0.057, 0.028]] : [[0, -0.012, 0.02], [-0.005, -0.032, 0.041], [-0.01, -0.054, 0.05], [-0.015, -0.073, 0.05]];
  B.sweep(th.map((q, j) => ({ p: P(...q), rx: (0.0135 - j * 0.0012) * k, rz: (0.0135 - j * 0.0012) * k, col })), { seg: 6, bone, ref: [1, 0, 0], capEnd: 'round', capLen: 0.009 * k });
}

// ------------------------------------------------------------------ 흔들리는 본 계획
// 차림새에 따라 필요한 추가 본과 흔들림 설정을 정한다
function planExtras(s, d, L) {
  const bones = [], dangles = [], chains = {};
  const R = d.headR, hc = L.hc;
  const lowPony = s.cover === 'helm';          // 투구를 쓰면 목덜미에서 묶는다
  const chain = (key, prefix, parent, o, dir, seg, n, opt) => {
    const l = Math.hypot(dir[0], dir[1], dir[2]);
    dir = [dir[0] / l, dir[1] / l, dir[2] / l];
    for (let i = 0; i < n; i++) {
      const name = prefix + (n > 1 || opt.letter ? 'ABC'[i] : '');
      bones.push([name, i === 0 ? parent : prefix + 'ABC'[i - 1], i === 0 ? o[0] : dir[0] * seg, i === 0 ? o[1] : dir[1] * seg, i === 0 ? o[2] : dir[2] * seg]);
      dangles.push({ name, rest: dir, ...opt, ...(i > 0 ? opt.next : null) });
    }
    chains[key] = { o, dir, seg, n };
  };
  const hs = s.hairdo.back, hl = tailLen(s.hairdo);
  if (hs === 'pony' && s.hairdo.aside) {
    // 옆으로 묶어 어깨 앞으로 늘어뜨린 머리
    chain('hair', 'hair', 'head', [hc[0] + R * 0.78, hc[1] - R * 0.72, hc[2] - R * 0.3], [0.2, -0.9, 0.7], 0.17 * hl, 2, { letter: true, grav: 0.6, hold: 1.6, drag: 0.08, k: 60, damp: 7, max: 0.7, next: { hold: 0.7, max: 0.7 }, limit: (v) => { if (v.z < 0.42) v.z = 0.42; if (v.x < 0.03) v.x = 0.03; } });
  } else if (hs === 'pony') {
    const y = lowPony || s.hairdo.low ? -0.4 : underHat(s) ? 0.08 : 0.62;
    chain('hair', 'hair', 'head', [hc[0], hc[1] + R * y, hc[2] - R * (y > 0.5 ? 0.98 : 1.04)], y > 0.5 ? [0, -0.72, -0.7] : [0, -0.9, -0.44], 0.2 * hl, 2, { letter: true, grav: 1, hold: 0.85, drag: 0.13, k: 60, damp: 6, max: 1.5, next: { hold: 0.35, max: 1.1 }, limit: (v) => { if (v.z > -0.12) v.z = -0.12; } });
  } else if (hs === 'long') {
    chain('hair', 'hair', 'head', [hc[0], hc[1] - R * 0.25, hc[2] - R * 0.86], [0, -1, -0.1], 0.19 * hl, 3, { letter: true, grav: 1, hold: 0.5, drag: 0.1, k: 55, damp: 6.5, max: 1.2, next: { hold: 0.25, max: 0.9 }, limit: (v) => { if (v.z > 0.02) v.z = 0.02; } });
  } else if (hs === 'braid') {
    chain('hair', 'hair', 'head', [hc[0], hc[1] - R * 0.55, hc[2] - R * 0.92], [0, -1, -0.16], 0.17 * hl, 3, { letter: true, grav: 1, hold: 0.4, drag: 0.1, k: 60, damp: 6, max: 1.2, next: { hold: 0.2, max: 0.9 }, limit: (v) => { if (v.z > 0.0) v.z = 0.0; } });
  }
  if (hs === 'twin') {
    const y = lowPony ? -0.5 : underHat(s) || s.cover ? -0.34 : 0.4;
    for (const [Ln, x] of SIDES) chain('twin' + Ln, 'twin' + Ln, 'head', [hc[0] + x * R * (y > 0 ? 0.98 : 0.94), hc[1] + R * y, hc[2] - R * (y > 0 ? 0.46 : 0.36)], [x * 0.24, -1, -0.12], 0.165 * hl, 2, { letter: true, grav: 1, hold: 0.6, drag: 0.12, k: 56, damp: 5.5, max: 1.3, next: { hold: 0.3, max: 1 }, limit: (v) => { if (v.x * x < 0.1) v.x = x * 0.1; } });
  }
  if (s.hat === 'headband') {
    const o = [hc[0], hc[1] + R * 0.6, hc[2] - R * 1.08];
    bones.push(['bandA', 'head', o[0] + 0.012, o[1], o[2]], ['bandB', 'head', o[0] - 0.012, o[1], o[2]]);
    dangles.push({ name: 'bandA', rest: [0.25, -0.75, -0.6], grav: 1, hold: 0.5, drag: 0.16, k: 55, damp: 4.5, max: 1.7, sway: 0.08, limit: (v) => { if (v.z > -0.1) v.z = -0.1; } });
    dangles.push({ name: 'bandB', rest: [-0.3, -0.8, -0.5], grav: 1, hold: 0.5, drag: 0.2, k: 45, damp: 4, max: 1.7, sway: 0.1, limit: (v) => { if (v.z > -0.1) v.z = -0.1; } });
  }
  if (s.hat === 'jeonrip' || s.hat === 'helmet') {
    const q = R / 0.128, y = s.hat === 'helmet' ? R * 0.05 + 0.22 * q : R * 0.6 + 0.125 * q;
    bones.push(['plume', 'head', hc[0], hc[1] + y, hc[2] - 0.012]);
    dangles.push({ name: 'plume', rest: [0, 0.5, -0.86], grav: 0.25, hold: 1.2, drag: 0.07, k: 90, damp: 6, max: 0.9, sway: 0.05 });
  }
  if (s.sash && s.sashTails !== 0) {
    bones.push(['sash', 'hips', 0.066, d.spineY - 0.035, 0.09]);
    dangles.push({ name: 'sash', rest: [0.08, -1, 0.1], grav: 1, hold: 0.3, drag: 0.09, k: 60, damp: 6, max: 1.2, limit: (v) => { if (v.z < 0.04) v.z = 0.04; } });
  }
  if (s.sleeve === 'wide') {
    for (const [Ln] of SIDES) {
      bones.push(['sleeve' + Ln, 'fore' + Ln, 0, -d.foreArm * 0.5, 0]);
      dangles.push({ name: 'sleeve' + Ln, rest: [0, -0.35, -0.94], grav: 1, hold: 0.12, drag: 0.06, k: 70, damp: 8, max: 2.4 });
    }
  }
  if (s.cape) {
    const len = s.cape.len || 0.7;
    chain('cape', 'cape', 'chest', [0, d.shoulderY - 0.005, -0.085], [0, -1, s.coatLen ? -0.3 : -0.18], len / 2, 2, { letter: true, grav: 1, hold: 0.45, drag: 0.12, k: 50, damp: 6, max: 1.25, next: { hold: 0.2, max: 0.8 }, limit: (v) => { const z = s.coatLen ? -0.24 : -0.1; if (v.z > z) v.z = z; } });
  }
  if (s.scarf) {
    const len = s.scarf.len || 0.55;
    chain('scarf', 'scarf', 'chest', [0.03, d.neckY - 0.015, -0.07], [0.12, -0.6, -0.8], len / 2, 2, { letter: true, grav: 1, hold: 0.5, drag: 0.2, k: 42, damp: 3.6, max: 1.8, sway: 0.1, next: { hold: 0.2, max: 1.3 }, limit: (v) => { if (v.z > -0.1) v.z = -0.1; } });
  }
  if (s.beard === 'long') {
    bones.push(['beard', 'head', hc[0], hc[1] - R * 0.98, hc[2] + R * 0.6]);
    dangles.push({ name: 'beard', rest: [0, -1, 0.12], grav: 1, hold: 0.8, drag: 0.05, k: 80, damp: 8, max: 0.6 });
  }
  // 두 가지 손 모양(펴기·쥐기)을 함께 지니고 하나만 보인다(character.js 의 _handsFor)
  for (const [Ln] of SIDES) if (s.hands?.[Ln] === 'both') bones.push(['handO' + Ln, 'hand' + Ln, 0, 0, 0], ['handG' + Ln, 'hand' + Ln, 0, 0, 0]);
  // 옷과 장식이 쓰는 본: (d, L, s) → { bones, dangles }
  for (const fn of s.rigs || []) { const x = fn(d, L, s); bones.push(...x.bones); dangles.push(...x.dangles); }
  return { bones, dangles, chains };
}

// ------------------------------------------------------------------ 몸 만들기
const DEFAULTS = {
  build: 'm', skin: '#ffe4d0', hair: '#22202a', eye: '#5a3b2a', coat: '#8a8a8a', trim: '#f4f1e8', sash: null, pants: '#ebe5d4', boots: '#2a2420',
  sleeve: 'narrow', coatLen: 0, coatFlare: 0.24, collar: true, frame: 'slim', imp: 'B', hairdo: {},
};

// 체격: 늘씬한(slim) · 탄탄한(hero). d 뼈대, k 굵기, nk 목, tr 어깨선(승모근), len·fl 짧은 겉옷의 길이와 퍼짐, thigh 허벅지, foot 발
const FRAME = {
  slim: {
    m: { d: { thigh: 0.5, shin: 0.525, ankle: 0.074, hipW: 0.078, legDrop: 0.04, spineY: 0.112, chestY: 0.165, shoulderY: 0.136, shoulderW: 0.178, neckY: 0.196, upperArm: 0.272, foreArm: 0.242, headR: 0.118, headY: 0.164 }, k: { sh: 1.04, waist: 0.9, hip: 0.93, limb: 0.94, belly: 0, bust: 0.35 }, nk: 1.02, tr: 0.8, fl: 0.184, len: 0.37, thigh: 0.95, foot: 0.94 },
    f: { d: { thigh: 0.5, shin: 0.522, ankle: 0.072, hipW: 0.077, legDrop: 0.04, spineY: 0.106, chestY: 0.154, shoulderY: 0.126, shoulderW: 0.146, neckY: 0.186, upperArm: 0.256, foreArm: 0.228, headR: 0.117, headY: 0.161 }, k: { sh: 1.02, waist: 0.74, hip: 0.95, limb: 0.8, belly: 0, bust: 1.1 }, nk: 0.84, tr: 0.7, fl: 0.184, len: 0.33, thigh: 1.06, foot: 0.86 },
  },
  hero: {
    m: { d: { thigh: 0.485, shin: 0.505, ankle: 0.078, hipW: 0.086, legDrop: 0.04, spineY: 0.116, chestY: 0.178, shoulderY: 0.146, shoulderW: 0.212, neckY: 0.204, upperArm: 0.278, foreArm: 0.246, headR: 0.119, headY: 0.166 }, k: { sh: 1.05, waist: 1.03, hip: 1.0, limb: 1.16, belly: 0, bust: 1.1 }, nk: 1.24, tr: 0.9, fl: 0.204, len: 0.36, thigh: 0.96, foot: 1 },
    f: { d: { thigh: 0.49, shin: 0.51, ankle: 0.074, hipW: 0.083, legDrop: 0.04, spineY: 0.108, chestY: 0.16, shoulderY: 0.132, shoulderW: 0.164, neckY: 0.19, upperArm: 0.26, foreArm: 0.232, headR: 0.118, headY: 0.163 }, k: { sh: 1.04, waist: 0.84, hip: 1.04, limb: 0.96, belly: 0, bust: 1.2 }, nk: 0.94, tr: 0.82, fl: 0.204, len: 0.32, thigh: 1.04, foot: 0.9 },
  },
};

// 얼굴 그림에 넘길 설정
const facePaint = (s, sk, fem) => ({ sk, imp: s.imp, fem, skin: s.skin, eye: s.eye, brow: s.brow || shade(s.hair, 0.04), lash: s.lash || (new THREE.Color(s.hair).getHSL({}).l > 0.55 ? '#5a4c52' : shade(s.hair, -0.1, 0.4)), hair: s.hair, hair2: s.hair2 || shade(s.hair, 0.1), hairHi: s.hairHi, ...(s.beard ? { beard: s.beard === 'long' ? 'mus' : 'full', beardCol: s.beard[0] === '#' ? s.beard : s.beardColor || s.hair } : {}), hairTip: s.hairdo.tip, ...(s.hairdo.hrG ? { gloss: s.hairdo.hrG } : {}), ...(s.fine ? { res: 4 } : {}), ...s.face, ...(s.real && headReady() ? { blank: 'real', res: 1 } : {}) });
// 꾸미기: 얼굴만 달라졌을 때 머리통과 얼굴 그림만 그 자리에서 다시 빚는다(혼자 쓰는 몸에만: spec.solo)
export function refaceBody(body, spec, live) {
  const s = { ...DEFAULTS, ...spec }, fem = s.build === 'f', sk = skullOf(s.imp, fem, s.skull); if (!body.real !== !(s.real && headReady())) return false;
  if (body.real) { body.real.set({ fem, w: s.real.w, look: s.real.look }, live); sk.map = body.real.map; body.sk = sk; return true; }
  const g = body.geometry, at = g.userData.mark, h = headGeometry(body.dims.headR, sk, s.fine), n = h.attributes.position.count, o = body.levels, line = g.userData.outline;
  h.translate(o.hc[0], o.hc[1] + o.yN, o.hc[2]);
  for (const q of ['position', 'normal', 'uv', 'color']) { const A = g.attributes[q], w = A.itemSize; A.array.set(h.attributes[q].array, at * w); A.clearUpdateRanges(); A.addUpdateRange(at * w, n * w); A.needsUpdate = true; }
  if (line) { const A = line.attributes.normal; A.array.set(h.attributes.normal.array, at * 3); A.clearUpdateRanges(); A.addUpdateRange(at * 3, n * 3); A.needsUpdate = true; }
  h.dispose(); body.sk = sk; body.face.redraw(facePaint(s, sk, fem)); return true;
}

export function buildBody(spec) {
  const s = { ...DEFAULTS, ...spec };
  const fem = s.build === 'f', F = (FRAME[s.frame] || FRAME.slim)[fem ? 'f' : 'm'], d = { ...F.d }, K = { ...F.k };
  // bodyK: 체격의 굵기에 곱하는 값(belly·bust 는 더하는 값), dimK: 뼈대에 곱하는 값
  for (const q in s.bodyK) K[q] = q === 'belly' || q === 'bust' ? K[q] + s.bodyK[q] : clamp(K[q] * s.bodyK[q], 0.56, q === 'waist' ? 1.5 : 1.6);
  K.belly = Math.min(1.3, K.belly);
  for (const q in s.dimK) d[q] *= s.dimK[q];
  d.hipY = d.thigh + d.shin + d.legDrop;
  // 부위 하나만의 굵기(손으로 빚은 값): arm·thigh·calf·hand·foot·neck 은 곱하고 slope·chest 는 -1 ~ 1
  const PT = { arm: 1, thigh: 1, calf: 1, hand: 1, foot: 1, neck: 1, slope: 0, chest: 0, ...s.part };
  d.shoulderY += (PT.slope > 0 ? 0.005 : 0.011) * PT.slope;
  // 짧은 겉옷은 체격에 맞춰 길이와 퍼짐을 정한다
  if (s.coatLen > 0 && s.coatLen < 0.5) { s.coatLen = F.len + (s.coatLen - 0.38) * 0.4; s.coatFlare = F.fl * Math.max(1, 0.4 + 0.6 * K.limb * Math.max(1, PT.thigh) / F.k.limb); }
  if (tailRig(s.kin)) s.rigs = [...(s.rigs || []), tailRig(s.kin)];
  const yH = d.hipY, yW = yH + d.spineY, yC = yW + d.chestY, ySh = yC + d.shoulderY, yN = yC + d.neckY;
  const R = d.headR;
  const hc = [0, d.headY, 0.012];
  const L = { yH, yW, yC, ySh, yN, hc }, sk = skullOf(s.imp, fem, s.skull);
  const real = s.real && headReady() ? new RealHead({ fem, w: s.real.w, look: s.real.look }, { hc, yN, neck: 0.047 * F.nk * (s.part?.neck || 1), k: s.dimK?.headR || 1 }, R, s.fine) : null; if (real) sk.map = real.map;
  const X = planExtras(s, d, L);
  const rig = makeRig(bodyRigDef(d, X.bones));
  const B = new Builder(rig, { uv: true, plain: PLAIN_UV });
  const headW = [0, yN, 0];
  const ctx = { s, rig, d, L, K, sk, hc, chains: X.chains, headW, fem, legs: {}, arms: {}, rests: Object.fromEntries(X.dangles.map((q) => [q.name, q.rest])) };
  const skin = s.skin, skinD = shade(skin, -0.07);
  // 물들일 때 쓸 표시: 여기서부터 지은 조각은 어느 부위의 것인가
  let cut = 0, now = 'body';
  const part = (p) => { if (s.dye) for (; cut < B.geos.length; cut++) B.geos[cut].userData.part = now; now = p; };
  const top = s.coat, top2 = s.coat2 || shade(top, -0.05, 0.6);
  const bone = (n) => rig.world[rig.index[n]];

  // ---- 몸통(골반 ~ 목)
  const hipR = 0.123 * K.hip, waistR = Math.min(d.shoulderW * 0.84, 0.099 * K.waist * (1 + K.belly * 0.36)), chestR = (d.shoulderW - 0.018) * K.sh;
  const bz = K.belly * 0.05, bust = K.bust * 0.012;
  const lower = s.skirt || s.pants, neckD = real ? skin : mix(skin, '#b0604e', 0.4);
  const tw = chainW(['hips', 'spine', 'chest', 'head'], [yW, yC, yN + 0.05], [0.05, 0.05, 0.035]);
  // 옆에서 보면 엉덩이는 뒤로, 허리는 앞으로, 가슴은 앞으로 휜 S 자가 된다. 어깨는 목에서 비스듬히 흘러내린다
  const n = F.nk * PT.neck, tr = F.tr * (1 + 0.14 * PT.slope), cz = 0.094 * (fem ? 0.9 : 1) * (0.7 + 0.3 * K.sh) * (1 + 0.15 * PT.chest);
  const torsoPts = [
    [yH - 0.09, 0.056, 0.06, lower],
    [yH - 0.05, hipR * 0.96, 0.09, , 0, -0.01], [yH + 0.012, hipR * 1.01, 0.093 + bz * 0.6, , 0, bz * 0.3 - 0.011], [yW - 0.04, lerp(hipR, waistR, 0.66), 0.08 + bz, , 0, bz * 0.6 - 0.005], [yW - 0.04, lerp(hipR, waistR, 0.66), 0.08 + bz, top2, 0, bz * 0.6 - 0.005],
    [yW + 0.004, waistR, 0.069 + bz * 1.2, , 0, bz * 0.7 + 0.004], [yW + 0.07, lerp(waistR, chestR, 0.4), 0.077 + bz, , 0, bz * 0.5 + 0.007], [yC, lerp(waistR, chestR, 0.78), cz + bust * 0.7, top, 0, bust * 0.6 + 0.007], [yC + 0.07, chestR * 0.985, cz + 0.007 + bust * 1.1, , 0, bust + 0.006],
    [ySh - 0.022, chestR * 1.01, cz * 0.93, , 0, -0.002], [ySh + 0.012, lerp(0.052, chestR, tr * 1.02), 0.071, , 0, -0.011], [ySh + 0.036, lerp(0.05, chestR, tr * 0.56), 0.06, , 0, -0.014], [yN - 0.012, 0.052 * n + 0.002, 0.0515 * n, , 0, -0.013],
    ...(real ? [[yN - 0.004, 0.038 * n, 0.038 * n, skin, 0, -0.013], [yN + 0.004, 0.02 * n, 0.02 * n, skin, 0, -0.013]] : [[yN - 0.005, 0.0495 * n, 0.0495 * n, skin, 0, -0.013], [yN + 0.03, 0.0455 * n, 0.0475 * n, skin, 0, -0.009], [yN + 0.066, 0.045 * n, 0.048 * n, neckD, 0, -0.004], [yN + 0.11, 0.046 * n, 0.05 * n, neckD]]),
  ];
  const iWaist = 5, iChest = 7, iBust = 8, iSh = 9, iNeck = 12;
  const torso = col(B, 0, 0, torsoPts, tw, { seg: 24, shape: sup(2.25), capStart: 'round', uv: (u, v) => clothUV(u, v * 0.42), uvFlip: true });
  ctx.torso = torso;

  // 깃(동정): 왼쪽이 위로 오게 여민다
  const dark = (c) => shade(c, -0.24, 0.42);
  if (s.collar === 'round') {
    // 단령: 둥근 깃과 옆으로 여민 섶
    B.band(torso, Array.from({ length: 13 }, (_, i) => [(i / 12) * PI * 2, iNeck - 0.12]), 0.032, s.trim, { lift: 0.006, sub: 3, line: false, edge: dark(s.trim) });
    B.band(torso, [[58 * D2R, iNeck - 0.4], [46 * D2R, iSh], [40 * D2R, iBust], [38 * D2R, iChest], [40 * D2R, iWaist + 0.6]], 0.014, s.trim, { lift: 0.006, sub: 4, line: false, edge: dark(s.trim) });
  } else if (s.collar && s.trim) {
    // 몸통 앞면에서 좌우 거리 x, 높이 y 인 곳 → [각도, 고리 번호]
    const _q = new THREE.Vector3();
    const on = (x, y) => { const f = torso.atY(y); let lo = 0, hi = PI / 2; for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (torso.point(m, f, _q).x > Math.abs(x)) lo = m; else hi = m; } return [x < 0 ? PI - hi : hi, f]; };
    const short = s.collar === 'short', x0 = 0.05, yTop = yN - 0.005, yX = short ? ySh - 0.012 : ySh - (fem ? 0.036 : 0.05), wd = short ? 0.024 : 0.031, dj = s.dongjeong === undefined ? '#fbfaf5' : s.dongjeong;
    const back = (sx, n) => Array.from({ length: n }, (_, i) => { const t = i / n; return [sx > 0 ? lerp(-PI / 2 - 0.02, 0.5, t) : lerp(PI * 1.5 + 0.02, PI - 0.5, t), iNeck - 0.05 + 0.12 * (1 - t * t)]; });
    // 모난 곳을 둥글린다
    const ease = (q) => { for (let k = 0; k < 3; k++) q = q.map((p, i) => (i && i < q.length - 1 ? [(q[i - 1][0] + p[0] * 2 + q[i + 1][0]) / 4, (q[i - 1][1] + p[1] * 2 + q[i + 1][1]) / 4] : p)); return q; };
    // 목선: 살짝 안으로 휘며 여밈까지 내려온다
    const side = (sx, x1, y1, n) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, k = Math.pow(t, 1.12); return on(sx * lerp(x0, x1, k), lerp(yTop, y1, t)); });
    // 깃 사이로 보이는 목 아래 살결
    const nk = 7, neck = (sx) => { const q = side(sx, 0, yX, nk); return [on(sx * 0.0485, yN + 0.004), q[0], on(sx * 0.0498, yN - 0.0125), on(sx * 0.0494, lerp(yN - 0.0125, ySh + 0.036, 0.5)), ...q.slice(1)]; }, L0 = neck(1), R0 = neck(-1);
    B.gore(torso, L0, R0, short ? s.trim : (t) => mix(real ? mix(skin, '#a8654c', 0.22) : neckD, skin, clamp((real ? 0 : 0.35) + t * 1.2, 0, 1)), { lift: 0.0028 + 0.012 * Math.max(0, PT.neck - 1) + 0.0015 * Math.max(0, PT.slope), nu: 12 });
    const under = ease([...back(-1, 6), ...side(-1, 0.004, yX + 0.002, 8)]), over = ease([...back(1, 6), ...side(1, 0, yX, 8)]);
    if (!short) { const xe = fem ? 0.05 : 0.056; for (let i = 1; i <= 9; i++) { const t = i / 9; over.push(on(-xe * Math.pow(t, 0.8), lerp(yX, yW + 0.035, t))); } }
    B.band(torso, under, wd, shade(s.trim, -0.045), { lift: 0.0078, sub: 2, line: false, stand: 0.3, smooth: 10, tip: [-0.013, ySh - 0.03, ySh + 0.012], inside: dark(s.trim), edge: dark(s.trim) });
    B.band(torso, over, wd, s.trim, { lift: 0.0115, sub: 2, line: false, stand: 0.3, smooth: 10, tip: [0.013, ySh - 0.03, ySh + 0.012], inside: dark(s.trim), edge: dark(s.trim) });
    // 동정: 깃의 안쪽 가장자리를 두른 흰 띠. 깃과 같은 길을 따라가므로 서로 엇갈리지 않는다
    if (dj && !short) {
      B.band(torso, under.slice(0, 13), wd, dj, { lift: 0.0094, sub: 2, line: false, stand: 0.3, smooth: 10, tip: [-0.013, ySh - 0.03, ySh + 0.012], span: [0.36, 1] });
      B.band(torso, over.slice(0, 15), wd, dj, { lift: 0.0133, sub: 2, line: false, stand: 0.3, smooth: 10, tip: [0.013, ySh - 0.03, ySh + 0.012], span: [-1, -0.36] });
    }
  }
  // 고름(여성 저고리의 긴 리본)
  if (s.ribbon) {
    const p0 = torso.point(104 * D2R, iBust - 0.2).toArray();
    const rb = (dx, len, c) => B.sweep([
      { p: [p0[0], p0[1], p0[2] + 0.008], rx: 0.014, rz: 0.004, col: c, w: { chest: 1 } },
      { p: [p0[0] + dx * 0.5, p0[1] - len * 0.5, p0[2] + 0.02], rx: 0.016, rz: 0.004, w: { chest: 0.6, spine: 0.4 } },
      { p: [p0[0] + dx, p0[1] - len, p0[2] + 0.014], rx: 0.013, rz: 0.003, w: { spine: 1 } },
    ], { seg: 6, capEnd: 'flat' });
    rb(-0.03, 0.26, s.ribbon); rb(0.035, 0.2, shade(s.ribbon, -0.06));
    B.orb(0.015, s.ribbon, { bone: 'chest', pos: [p0[0], p0[1] - yC, p0[2] + 0.008], scale: [1.3, 1, 0.7] }, 8, 6);
  }

  // ---- 다리
  part('leg');
  const yKnee = yH - d.legDrop - d.thigh, yA = d.ankle;
  const lk = K.limb, lt = lk > 1 ? 1 + (lk - 1) * 0.55 : lk;       // lt: 옷자락 속 허벅지 맨 위. 굵은 다리도 옷 밖으로 불거지지 않게
  const hidden = !!s.skirt && (s.skirtLen ?? 0.9) > 0.6;      // 긴 치마 속 다리는 단순하게
  for (const [Ln, sx] of SIDES) {
    const lw0 = chainW(['shin' + Ln, 'leg' + Ln], [yKnee], [0.07]);
    // 허벅지 맨 위는 골반을 조금 따라가 크게 굽혀도 옷 밖으로 삐져나오지 않는다
    const lw = (y) => { const h = 0.6 * clamp((y - yH + 0.17) / 0.15, 0, 1); return h > 0 ? { ['leg' + Ln]: 1 - h, hips: h } : lw0(y); };
    const x = sx * d.hipW;
    // 긴 옷에 덮인 허벅지는 옷감과 같은 빛깔로: 크게 뛸 때 무릎이 닿아 옷이 불거져 보인다
    const pc = s.pants, tc = s.coatLen > 0.5 ? shade(s.coatSkirt || top2, -0.03) : pc, wrap = s.legWrap, boot = s.boots, hi = s.bootTop ? yA + s.bootTop : 0;
    let pts, tied = 0;                  // tied: 바지를 조인 고리(거기까지 주름이 모인다)
    if (wrap || hi) {
      // 허벅지에서 무릎으로 가늘어졌다가 종아리가 뒤로 부풀고 발목에서 모이는 다리
      const wc = hi ? boot : wrap, y1 = hi ? clamp(hi, yA + d.shin * 0.4, yKnee - 0.07) : yA + d.shin * 0.62, cuff = hi ? s.bootTrim || shade(boot, 0.09) : wrap, q = (t) => lerp(yA, yKnee, t), kn = yKnee, th = (t) => lerp(kn, yH, t);
      pts = [
        [yH - 0.02, 0.074 * lt * F.thigh, 0.084 * lt, tc, 0, -0.004], [th(0.66), 0.076 * lk * F.thigh, 0.087 * lk * F.thigh, , -sx * 0.002, 0.004], [th(0.36), 0.066 * lk * F.thigh, 0.076 * lk * F.thigh, , 0, 0.009], [th(0.12), 0.0555 * lk, 0.062 * lk, , 0, 0.009], [kn, 0.05 * lk, 0.055 * lk, , 0, 0.009],
        [kn - 0.035, 0.0495 * lk, 0.054 * lk, , 0, 0.004], ...(tc !== pc ? [[kn - 0.035, 0.0495 * lk, 0.054 * lk, pc, 0, 0.004]] : []), [y1 + 0.028, 0.056 * lk, 0.062 * lk, , 0, -0.004], [y1 + 0.004, 0.0525 * lk, 0.058 * lk, , 0, -0.007],
        [y1 + 0.004, 0.0565 * lk, 0.0625 * lk, cuff, 0, -0.008], [y1 - 0.018, 0.0565 * lk, 0.063 * lk, , 0, -0.01], [y1 - 0.018, 0.054 * lk, 0.0605 * lk, wc, 0, -0.01],
        [lerp(yA, y1, 0.72), 0.054 * lk, 0.0625 * lk, , 0, -0.016], [lerp(yA, y1, 0.48), 0.0455 * lk, 0.053 * lk, , 0, -0.013], [lerp(yA, y1, 0.26), 0.036 * lk, 0.042 * lk, , 0, -0.007], [lerp(yA, y1, 0.12), 0.032 * lk, 0.038 * lk, , 0, -0.004], [yA + 0.004, 0.034 * lk, 0.042 * lk, boot],
      ];
    } else if (hidden) {
      pts = [[yH - 0.02, 0.07, 0.072, s.under || '#f4f0e6'], [yKnee, 0.058, 0.06], [yA + 0.07, 0.04, 0.042], [yA + 0.01, 0.036, 0.04, boot]];
    } else {
      // 바지(대님으로 발목을 묶음)
      pts = [
        [yH - 0.02, 0.083 * lt, 0.088 * lt, tc, 0, -0.003], [yH - 0.16, 0.083 * lk, 0.088 * lk, , 0, 0.003], [yKnee + 0.06, 0.071 * lk, 0.076 * lk, , 0, 0.006], [yKnee, 0.066 * lk, 0.071 * lk, , 0, 0.006],
        [yKnee - 0.05, 0.069 * lk, 0.074 * lk], ...(tc !== pc ? [[yKnee - 0.05, 0.069 * lk, 0.074 * lk, pc]] : []), [yA + 0.2, 0.067 * lk, 0.07 * lk], [yA + 0.1, 0.06 * lk, 0.062 * lk], [yA + 0.065, 0.044, 0.047],
        [yA + 0.065, 0.045, 0.048, s.ankleTie || shade(pc, -0.12)], [yA + 0.045, 0.043, 0.046], [yA + 0.04, 0.038, 0.042, boot], [yA + 0.01, 0.036, 0.042],
      ];
    }
    if (PT.thigh !== 1 || PT.calf !== 1) for (const q of pts) { const y = q[0], f = 1 + (lerp(PT.calf, PT.thigh, smooth((y - yKnee + 0.07) / 0.14)) - 1) * (y > yKnee ? 1 - 0.55 * smooth((y - yH + 0.14) / 0.12) : smooth((y - yA + 0.03) / 0.12) * 0.75 + 0.25); q[1] *= f; q[2] *= f; }
    tied = pts.findIndex((q) => q[3] && q[3] !== tc && q[3] !== pc);
    if (tied < 0) tied = pts.length;
    ctx.legs[Ln] = col(B, x, 0, pts, lw, { seg: 16, capStart: 'round', uv: (u, t) => { const i = Math.round(t * (pts.length - 1)); return clothUV(u * 0.5 + (sx > 0 ? 0 : 0.5), i < tied ? 0.2 + 0.55 * (i / (tied - 1)) : 0); },
      shape: (a, i) => (i > 1 && i < tied && !hidden ? 1 + 0.028 * Math.sin(a * 5 + 1) * (i / tied) : 1) });
    // 발: 발등이 높고 코가 살짝 들린 신, 밝은 밑창
    const ft = 'foot' + Ln, a = -d.ankle, fk = F.foot * PT.foot, sole = s.sole || mix(boot, '#cbb894', 0.45);
    B.sweep([[-0.064, 0.036, 0.021, 0.026], [-0.048, 0.04, 0.031, 0.034], [-0.012, 0.047, 0.036, 0.041], [0.032, 0.04, 0.04, 0.033], [0.072, 0.031, 0.0425, 0.024], [0.108, 0.027, 0.038, 0.019], [0.137, 0.03, 0.026, 0.0155], [0.156, 0.04, 0.011, 0.01]]
      .map(([z, y, rx, rz]) => ({ p: [0, a + y, z * fk], rx: rx * fk, rz, col: boot })), { seg: 12, bone: ft, ref: [0, 1, 0], capStart: 'round', capEnd: 'round', capSeg: 2 });
    B.sweep([[-0.066, 0.012, 0.022], [-0.045, 0.008, 0.034], [0, 0.007, 0.036], [0.05, 0.007, 0.0435], [0.095, 0.007, 0.043], [0.132, 0.011, 0.031], [0.153, 0.024, 0.013]]
      .map(([z, y, rx]) => ({ p: [0, a + y, z * fk], rx: rx * fk, rz: 0.0075, col: sole })), { seg: 8, bone: ft, ref: [0, 1, 0], capStart: 'round', capEnd: 'round', capSeg: 2, capLen: 0.008 });
  }

  // ---- 자락(도포·쾌자) 또는 치마
  part('body');
  const skirtSkin = (topY, len, follow) => (p) => {
    const t = clamp((topY - p.y) / len, 0, 1);
    // 앞자락은 들어 올린 허벅지를 바로 따라가야 다리가 옷을 뚫지 않는다
    const front = len > 0.5 ? clamp(p.z / 0.06, 0, 1) : 0;
    const k = lerp(follow, 0.9, front) * smooth(t * lerp(1.15, 1.9, front)) * (p.z < 0 && len < 0.5 ? 0.8 : 1);
    if (k < 0.01) return { hips: 1 };
    const sL = clamp(0.5 + p.x / 0.15, 0, 1);
    return { hips: 1 - k, legL: k * sL, legR: k * (1 - sL) };
  };
  if (s.skirt) {
    // 치마: 가슴 아래에서 시작해 넓게 퍼진다(주름)
    const topY = yC - 0.01, len = Math.min(s.skirtLen ?? 0.95, topY - 0.06), fl = s.skirtFlare ?? 0.32;
    const c = s.skirt, c2 = shade(c, -0.07, 0.6);
    const n = 7, rings = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, y = topY - len * t;
      const r = lerp(lerp(waistR, chestR, 0.78) + 0.008, fl, Math.pow(t, 0.62));
      rings.push({ p: [0, y, 0.006], rx: r + (i ? 0 : 0.004), rz: lerp(0.103 + bust, fl * 0.92, Math.pow(t, 0.62)), col: i === 0 ? (s.skirtBand || c) : mix(c, c2, t) });
      if (i === 0) rings.push({ p: [0, y - 0.03, 0.006], rx: r + 0.007, rz: 0.105 + bust, col: s.skirtBand || c }, { p: [0, y - 0.03, 0.006], rx: r + 0.004, rz: 0.102 + bust, col: c });
    }
    rings.reverse();
    const m = rings.length;
    const fold = (a, i) => 1 + 0.05 * Math.sin(a * 11 + 0.6 * Math.sin(a * 3)) * clamp((m - 1 - i) / 5, 0, 1);
    ctx.skirt = B.sweep(rings, { seg: 40, skin: skirtSkin(yH + 0.02, len - (topY - yH), 0.62), shape: fold, uv: clothUV, uvFlip: true });
    if (s.hem) B.sweep([{ p: [0, topY - len, 0.006], rx: fl + 0.003, rz: fl * 0.92 + 0.003, col: s.hem }, { p: [0, topY - len + 0.035, 0.006], rx: lerp(fl, waistR, 0.035 / len) + 0.004, rz: lerp(fl * 0.92, 0.1, 0.035 / len) + 0.004 }], { seg: 40, skin: skirtSkin(yH + 0.02, len - (topY - yH), 0.62), shape: (a) => fold(a, 0) });
    if (s.apron) {
      const ap = (a, t) => { const y = topY - 0.03 - (len * 0.62) * t; const r = lerp(waistR + 0.02, fl * 0.74, Math.pow(t, 0.7)); return [Math.cos(a) * r, y, Math.sin(a) * r * 0.95 + 0.012]; };
      const g = new THREE.PlaneGeometry(1, 1, 6, 5), pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) { const q = ap(lerp(55, 125, pos.getX(i) + 0.5) * D2R, 0.5 - pos.getY(i)); pos.setXYZ(i, -q[0], q[1] - yH, q[2]); }
      g.computeVertexNormals();
      B.add(g, s.apron, { bone: 'hips' });
    }
  } else if (s.coatLen > 0) {
    const topY = yW - 0.03, len = s.coatLen, fl = Math.max(s.coatFlare, (waistR + bz) * 1.12), wide = len > 0.5 ? Math.max(0, lk * PT.thigh - 1) * 0.1 : 0, fp = (t) => (len > 0.5 ? Math.pow(t, 0.55) : 1 - Math.pow(1 - t, 2.8));
    const c = s.coatSkirt || top2, c2 = shade(c, -0.06, 0.6);
    const n = s.coatPattern ? 14 : 6, rings = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, y = topY - len * t;
      const more = wide * Math.min(1, t * 5), r = lerp(lerp(hipR, waistR, 0.8) + 0.007, fl, fp(t)) + more, rz = lerp(0.087 + bz, fl * 0.86, fp(t)) + more;
      const hem = s.hem && i === n;
      if (hem) rings.push({ p: [0, y + 0.035, 0], rx: r - 0.002, rz: rz - 0.002, col: mix(c, c2, t) }, { p: [0, y + 0.035, 0], rx: r - 0.001, rz: rz - 0.001, col: s.hem });
      rings.push({ p: [0, y, bz * 0.5 * (1 - t)], rx: r, rz, col: hem ? s.hem : mix(c, c2, t) });
    }
    rings.reverse();
    const m = rings.length;
    const sk = skirtSkin(topY, len, len > 0.5 ? 0.72 : 0.78);
    const coat = B.sweep(rings, { seg: s.pleats ? 84 : s.coatPattern ? 56 : 44, skin: sk, shape: s.pleats ? (a, i) => 1 + 0.035 * Math.sin(a * 28) * clamp((m - 1 - i) / 2, 0, 1) : (a, i) => 1 + (len > 0.5 ? 0.05 : 0.04) * (Math.sin(a * 7 + 0.5 + 0.7 * Math.sin(a * 2)) + 0.35 * Math.sin(a * 13 + 1)) * Math.pow(clamp((topY - rings[i].p[1]) / len, 0, 1), 1.3), colorFn: s.coatPattern ? (a, i) => s.coatPattern(a, i / (m - 1)) : null, uv: clothUV, uvFlip: true });
    ctx.coat = coat;
    // 앞섶: 허리에서 갈라져 아랫단으로 갈수록 벌어진다. 사이로 짙은 안감이 비친다
    if (s.trim) {
      const up = s.lining ? 0.006 : 0, w1 = s.open ?? (len > 0.5 ? 9 : 15), a0 = 80, tc = s.hem || s.trim, path = (sx) => Array.from({ length: 10 }, (_, i) => { const t = i / 9; return [(a0 + sx * (0.8 + w1 * Math.pow(t, 0.9))) * D2R, (m - 1) * (1 - t)]; });
      const lf = path(-1), rt = path(1);
      B.gore(coat, lf, rt, s.lining || shade(c, -0.17, 0.42), { lift: 0.0025 + up, nu: 4 });
      B.band(coat, lf, 0.012, shade(tc, -0.04), { lift: 0.0055 + up, sub: 1, skin: (v) => sk(v), line: false, edge: dark(tc) });
      B.band(coat, rt, 0.014, tc, { lift: 0.0075 + up, sub: 1, skin: (v) => sk(v), line: false, edge: dark(tc) });
    }
  }

  // ---- 허리띠
  if (s.sash) {
    const sc = s.sash, hi = shade(sc, 0.05), lo = shade(sc, -0.06, 0.6), w = { hips: 0.5, spine: 0.5 }, at = (dy) => lerp(lerp(hipR, waistR, 0.3), waistR, clamp(1 + dy / 0.05, 0, 1)) * (dy > 0 ? lerp(1, lerp(waistR, chestR, 0.6) / waistR, dy * 3) : 1);
    const belt = B.sweep([[-0.052, 0.005, lo], [-0.048, 0.013, lo], [-0.012, 0.014, sc], [0.024, 0.013, hi], [0.034, 0.011, hi], [0.037, 0.003, hi]].map(([dy, t, c]) => ({
      p: [0, yW + dy, bz * 0.7 + 0.001], rx: at(dy) + t, rz: 0.077 + bz * 1.15 + t + (dy < 0 ? -dy * 0.12 : 0), col: c, w: dy < -0.03 ? { hips: 0.8, spine: 0.2 } : dy < 0.01 ? w : { hips: 0.2, spine: 0.8 },
    })), { seg: 28, shape: sup(2.25) });
    // 띠 가운데를 감은 끈
    const cord = s.sashCord === undefined ? s.hem || s.trim : s.sashCord;
    if (cord) { const f = 2.2; B.band(belt, Array.from({ length: 25 }, (_, i) => [(i / 24) * PI * 2, f]), 0.0085, cord, { lift: 0.003, sub: 1, line: false, edge: dark(cord) }); }
    if (s.sashTails !== 0) {
      // 매듭과 늘어진 끈
      const o = bone('sash');
      B.orb(0.024, sc, { bone: 'hips', pos: [o.x, o.y - yH + 0.012, o.z - 0.004], scale: [1.25, 0.95, 0.75] }, 8, 6);
      const tl = s.sashLen || 0.3;
      for (const [dx, k, cc] of [[0.012, 1, sc], [-0.02, 0.8, shade(sc, -0.06, 0.6)]]) {
        B.sweep([
          { p: [dx, 0, 0.004], rx: 0.016, rz: 0.005, col: cc },
          { p: [dx * 2.2, -tl * k * 0.5, 0.01], rx: 0.02, rz: 0.005 },
          { p: [dx * 3.2, -tl * k, 0.008], rx: 0.024, rz: 0.004 },
        ], { seg: 6, bone: 'sash', capEnd: 'flat' });
      }
    }
  }

  // ---- 팔
  const yEl = ySh - d.upperArm, yWr = yEl - d.foreArm;
  const armW = s.armW ?? 1;
  for (const [Ln, sx] of SIDES) {
    part('body');
    const aw0 = chainW(['fore' + Ln, 'arm' + Ln], [yEl], [0.055]);
    // 어깨 끝은 몸통을 따라가다가 아래로 갈수록 팔만 따라가 매끈하게 이어진다
    const aw = (y) => { const c = 0.62 * smooth((y - ySh + 0.06) / 0.07); return c > 0.01 ? { chest: c, ['arm' + Ln]: 1 - c } : aw0(y); };
    const x = sx * d.shoulderW;
    const kind = (typeof s.sleeve === 'object' ? s.sleeve[Ln] : s.sleeve) || 'narrow';
    const k = lk * armW * PT.arm;
    // 둥근 어깨(세모근): 몸통 쪽에서 시작해 바깥으로 부풀었다가 팔로 흘러내린다
    const cap = (r, c) => [[ySh + 0.002, r * 0.5, r * 0.74, c, -sx * 0.044], [ySh - 0.012, r * 0.8, r * 0.94, , -sx * 0.026], [ySh - 0.036, r * 1.0, r * 1.06, , -sx * 0.01], [ySh - 0.078, r * 1.05, r * 1.08]];
    let pts;
    if (kind === 'bare') {
      pts = [...cap(0.047 * k, top), [ySh - 0.072, 0.045 * k, 0.047 * k, skin], [ySh - 0.13, 0.044 * k, 0.047 * k],
        [yEl + 0.05, 0.039 * k, 0.041 * k], [yEl + 0.02, 0.036 * k, 0.038 * k, , 0, -0.002], [yEl - 0.015, 0.036 * k, 0.038 * k, , 0, -0.002], [yEl - 0.06, 0.039 * k, 0.041 * k], [yWr + 0.075, 0.032 * k, 0.033 * k], [yWr + 0.075, 0.034 * k, 0.035 * k, s.bracer || skin], [yWr + 0.01, 0.027 * k, 0.03 * k]];
    } else if (kind === 'striped') {
      // 색동 소매: 빛깔을 층층이 이어 붙인 통소매
      const cols = s.stripes, n = cols.length, y0 = ySh - 0.1, y1 = yWr + 0.004;
      pts = [...cap(0.05, top), [y0, 0.051, 0.055]];
      for (let i = 0; i < n; i++) { const r = (t) => 0.051 + t * 0.011; pts.push([lerp(y0, y1, i / n), r(i / n), r(i / n) * 1.16, cols[i]], [lerp(y0, y1, (i + 1) / n), r((i + 1) / n), r((i + 1) / n) * 1.16]); }
      pts.push([y1 - 0.001, 0.052, 0.062, shade(top, -0.22, 0.45)]);
    } else if (kind === 'wide') {
      // 넓은 소매(도포·저고리): 손목으로 갈수록 넓어진다
      const cf = s.cuff || s.trim || top;
      pts = [...cap(0.051, top), [ySh - 0.14, 0.052, 0.057], [yEl + 0.045, 0.053, 0.06], [yEl, 0.052, 0.061], ...(s.stripes ? [[yEl - 0.034, 0.053, 0.066]] : [[yEl - 0.055, 0.058, 0.071]]),
        ...(s.stripes && kind === 'wide' ? s.stripes.flatMap((c, i, A) => { const y = (t) => lerp(yEl - 0.034, yWr + 0.034, t), r = (t) => lerp(0.053, 0.063, t); return [[y(i / A.length), r(i / A.length), r(i / A.length) * 1.24 + 0.014 * (i / A.length), c], [y((i + 1) / A.length), r((i + 1) / A.length), r((i + 1) / A.length) * 1.24 + 0.014 * ((i + 1) / A.length)]]; }) : [[yWr + 0.06, 0.063, 0.088, top2]]), [yWr + 0.03, 0.063, 0.092], [yWr + 0.03, 0.064, 0.093, cf], [yWr + 0.004, 0.063, 0.092], [yWr + 0.003, 0.055, 0.084, shade(top, -0.22, 0.45)]];
    } else {
      // 좁은 소매 + 토시: 세모근이 몸통에서 이어져 나오고, 팔꿈치에서 가늘어졌다가 아래팔이 살짝 부푼다
      const br = s.bracer || top2, u = (t) => lerp(ySh, yEl, t), f = (t) => lerp(yEl, yWr, t);
      pts = [[ySh + 0.004, 0.026 * k, 0.04 * k, top, -sx * 0.05], [ySh - 0.008, 0.042 * k, 0.05 * k, , -sx * 0.032], [ySh - 0.032, 0.0525 * k, 0.056 * k, , -sx * 0.016], [ySh - 0.07, 0.0535 * k, 0.058 * k, , -sx * 0.006], [u(0.46), 0.0485 * k, 0.054 * k, , 0, 0.002], [u(0.74), 0.0415 * k, 0.046 * k, , 0, 0.001], [yEl + 0.008, 0.038 * k, 0.0425 * k, , 0, -0.003],
        [f(0.12), 0.0405 * k, 0.045 * k, , sx * 0.002, 0], [f(0.27), 0.041 * k, 0.0455 * k, , sx * 0.002], [f(0.27), 0.0385 * k, 0.043 * k, br, sx * 0.002], [f(0.5), 0.035 * k, 0.041 * k, , sx * 0.001], [f(0.8), 0.0275 * k, 0.034 * k], [yWr + 0.012, 0.0265 * k, 0.0325 * k], [yWr + 0.012, 0.0295 * k, 0.0355 * k, s.bracerTrim || shade(br, 0.12)], [yWr - 0.004, 0.0285 * k, 0.0345 * k]];
    }
    if (PT.arm !== 1 && (kind === 'wide' || kind === 'striped')) for (const q of pts) { const f = 1 + (PT.arm - 1) * 0.5; q[1] *= f; q[2] *= f; }
    ctx.arms[Ln] = col(B, x, 0, pts, aw, { seg: 16, capStart: 'round', capLen: 0.008, capEnd: 'flat', uv: kind === 'wide' ? clothUV : null, uvFlip: false });
    if (kind === 'wide') {
      // 소매 배래: 팔 아래로 늘어지는 주머니(중력에 따라 흔들린다)
      const c = shade(top2, -0.03, 0.6);
      B.sweep([
        { p: [0, 0.075, -0.01], rx: 0.04, rz: 0.02, col: top2 },
        { p: [0, 0.02, -0.07], rx: 0.058, rz: 0.03 },
        { p: [0, -0.04, -0.13], rx: 0.062, rz: 0.034, col: c },
        { p: [0, -0.09, -0.19], rx: 0.05, rz: 0.03 },
        { p: [0, -0.11, -0.235], rx: 0.024, rz: 0.016, col: s.cuff || c },
      ], { seg: 10, bone: 'sleeve' + Ln, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
    }
    const hz = ((0.55 + 0.5 * lk) * PT.hand - 0.55) / 0.5, hk = (s.hands && s.hands[Ln]) || 'open'; part(s.gloves ? 'body' : null);
    if (hk === 'both') { addHand(B, 'handO' + Ln, sx, s.gloves || skin, 'open', hz); addHand(B, 'handG' + Ln, sx, s.gloves || skin, 'grip', hz); }
    else addHand(B, 'hand' + Ln, sx, s.gloves || skin, hk, hz);
  }

  // ---- 망토
  part('back');
  if (s.cape) {
    const cp = s.cape, c = cp.color, c2 = cp.color2 || shade(c, -0.08, 0.6), ch = X.chains.cape;
    const o = bone('capeA');
    const total = ch.seg * 2, w0 = cp.w0 ?? chestR * 0.92, w1 = cp.w1 ?? chestR * 1.25;
    const prof = [[0, 0.5], [0.06, 0.95], [0.3, 1], [0.55, 1], [0.8, 1], [1, 0.96]];
    if (cp.hem) prof.splice(-1, 0, [0.952, 0.97], [0.953, 0.97]);
    const rings = prof.map(([t, kk], i) => {
      const y = t * total, wgt = t < 0.42 ? { capeA: 1 } : t < 0.58 ? { capeA: 1 - (t - 0.42) / 0.16, capeB: (t - 0.42) / 0.16 } : { capeB: 1 };
      return { p: [o.x + ch.dir[0] * y, o.y + ch.dir[1] * y, o.z + ch.dir[2] * y], rx: lerp(w0, w1, t) * kk, rz: 0.012 + 0.006 * Math.sin(t * PI), col: i >= prof.length - 2 && cp.hem ? cp.hem : mix(c, c2, t), w: i === 0 ? { chest: 0.7, capeA: 0.3 } : wgt };
    });
    ctx.cape = B.sweep(rings, { seg: 14, ref: [0, 0.18, -1], capStart: 'round', capEnd: 'flat', shape: (a, i) => 1 + 0.05 * Math.sin(a * 6) * i / (rings.length - 1) });
    if (cp.clasp) B.orb(0.018, cp.clasp, { bone: 'chest', pos: [0.09, d.shoulderY - 0.01, 0.075] }, 8, 6);
  }
  // ---- 목도리(두 가닥이 뒤로 날린다)
  if (s.scarf) {
    const sf = s.scarf, c = sf.color, c2 = sf.color2 || shade(c, 0.07), ch = X.chains.scarf;
    B.sweep([
      { p: [0, yN - 0.03, 0.004], rx: 0.07, rz: 0.066, col: shade(c, -0.05, 0.6), w: { chest: 1 } },
      { p: [0, yN + 0.012, 0.008], rx: 0.066, rz: 0.064, col: c, w: { chest: 0.8, head: 0.2 } },
      { p: [0, yN + 0.05, 0.012], rx: 0.055, rz: 0.056, col: c2, w: { chest: 0.6, head: 0.4 } },
    ], { seg: 14, capEnd: 'flat', capStart: 'flat' });
    const o = bone('scarfA');
    const total = ch.seg * 2;
    // 두 가닥: 길이가 다르고 끝으로 갈수록 벌어지며 뾰족해진다
    for (const [dx, spread, kk, cc] of [[0.03, 0.05, 1, c], [-0.035, -0.07, 0.74, c2]]) {
      const rings = [0, 0.2, 0.45, 0.7, 0.9, 1].map((t) => {
        const y = t * total * kk;
        const wdt = t < 0.7 ? lerp(0.022, 0.038, t / 0.7) : lerp(0.038, 0.006, (t - 0.7) / 0.3);
        return { p: [o.x + dx + spread * t * t + ch.dir[0] * y, o.y + ch.dir[1] * y, o.z + ch.dir[2] * y - Math.sin(t * PI) * 0.02], rx: wdt, rz: 0.005, col: mix(cc, shade(cc, 0.1), t), w: t < 0.4 ? { scarfA: 1 } : t < 0.6 ? { scarfA: 0.5, scarfB: 0.5 } : { scarfB: 1 } };
      });
      B.sweep(rings, { seg: 6, ref: [0, 0.3, -1], capStart: 'round', capEnd: 'round' });
    }
  }

  if (real) real.bones(rig);
  // ---- 머리
  part(null);
  if (!real) {
    const hg = headGeometry(R, sk, s.fine); hg.userData.mark = 1;
    B.add(hg, null, { bone: 'head', pos: hc, keepUV: true }); addEars(B, R, hc, skin, sk, s.fine);
  }
  addHair(B, s, d, hc, ctx, sk);
  if (s.kin) addKin(B, s, d, hc, ctx);
  const n0 = B.geos.length; part('head');
  addHat(B, s, d, hc, ctx);
  if (['jeonrip', 'helmet'].includes(s.hat)) fitHat(B, n0, ctx);
  part(null); if (s.mask) addMask(B, s, d, hc, sk); part('head');
  if (s.hat === 'headband') {
    // 머리띠 끈(뒤로 날린다)
    const c = s.hatColor || '#c0392b';
    for (const [bn, len, cc] of [['bandA', 0.3, c], ['bandB', 0.24, shade(c, -0.07, 0.6)]]) {
      const dn = X.dangles.find((q) => q.name === bn).rest, l = Math.hypot(...dn);
      B.sweep([0, 0.5, 1].map((t) => ({ p: [dn[0] / l * len * t, dn[1] / l * len * t, dn[2] / l * len * t], rx: lerp(0.014, 0.02, t), rz: 0.004, col: cc })), { seg: 6, bone: bn, ref: [0, 0.4, -1], capEnd: 'flat' });
    }
  }
  if (s.hat === 'jeonrip') {
    // 공작 깃
    B.sweep([{ p: [0, 0, 0], rx: 0.006, rz: 0.004, col: s.feather || '#2e8b57' }, { p: [0, 0.07, -0.1], rx: 0.02, rz: 0.004 }, { p: [0, 0.11, -0.2], rx: 0.026, rz: 0.004, col: '#3fb0a0' }, { p: [0, 0.12, -0.27], rx: 0.012, rz: 0.003, col: '#e8c35a' }], { seg: 6, bone: 'plume', ref: [0, 1, 0], capEnd: 'round' });
  } else if (s.hat === 'helmet') {
    // 상모(붉은 술)
    B.sweep([{ p: [0, 0, 0], rx: 0.012, rz: 0.012, col: s.plume || '#c0392b' }, { p: [0, 0.05, -0.08], rx: 0.03, rz: 0.026 }, { p: [0, 0.04, -0.2], rx: 0.026, rz: 0.02 }, { p: [0, -0.02, -0.3], rx: 0.008, rz: 0.008 }], { seg: 8, bone: 'plume', ref: [0, 1, 0], capEnd: 'round' });
  }
  // 수염
  part(null);
  if (s.beard) {
    const bc = typeof s.beard === 'string' && s.beard[0] === '#' ? s.beard : (s.beardColor || s.hair);
    const long = s.beard === 'long';
    if (real) realBeard(B, ctx, bc, long, long && [hc[0], hc[1] - R * 0.98, hc[2] + R * 0.6]);
    else if (long) {
      B.sweep([{ p: [0, 0.03, -0.012], rx: 0.04, rz: 0.02, col: bc }, { p: [0, -0.05, 0.0], rx: 0.036, rz: 0.018 }, { p: [0, -0.13, 0.004], rx: 0.024, rz: 0.012 }, { p: [0, -0.2, 0.0], rx: 0.006, rz: 0.004, col: shade(bc, -0.05) }], { seg: 8, bone: 'beard', capStart: 'round', capEnd: 'round' });
    } else {
      // 짧은 수염은 얼굴에 그려 넣고(face.js), 턱 끝에만 몇 가닥을 붙인다
      for (const [x, l, w] of [[0, 0.3, 0.12], [0.15, 0.24, 0.11], [-0.15, 0.25, 0.11], [0.3, 0.16, 0.1], [-0.3, 0.17, 0.1]]) {
        const z = 0.78 - Math.abs(x) * 0.35, y = 0.14 - sk.H + Math.abs(x) * 0.32;
        lock(B, hc, [x * R, y * R, z * R], [x * 1.02 * R, (y - l * 0.55) * R, (z + 0.05) * R], [x * 0.8 * R, (y - l) * R, (z - 0.02) * R], w * R, 0.055 * R, bc, shade(bc, 0.06), { ref: [0, 0, 1], seg: 6 });
      }
    }
  }

  for (const fn of [].concat(s.extras || [])) { part(s.partOf?.get(fn) || null); fn(B, ctx, s); }
  part(null); if (s.dye) dyeParts(B.geos, s.dye, s, [skin, skinD, neckD, ...[0.2, 0.4, 0.6, 0.8].map((t) => '#' + new THREE.Color(mix(neckD, skin, t)).getHexString())]);
  let glowGeometry = null;
  if (s.glow) {
    const G = new Builder(rig);
    for (const fn of [].concat(s.glow)) fn(G, ctx, s);
    glowGeometry = G.build();
  }
  const geometry = B.build(); if (real) combFlow(geometry);
  const face = faceTextures(facePaint(s, sk, fem), s.solo);
  return { rig, dims: d, geometry, glowGeometry, height: geometry.boundingBox.max.y, dangles: X.dangles, face, real, gloss: s.hairdo?.hrG, levels: L, sk, long: s.coatLen > 0.5 || !!s.skirt };
}

const _hp = new THREE.Vector3();

// ------------------------------------------------------------------ 모델
const LEG_BONES = ['legL', 'shinL', 'footL', 'legR', 'shinR', 'footR', 'hips'];

export const BODY_DEAD = {
  hips: [-1.45, 0, 0.08], spine: [-0.08, 0.1, 0], head: [-0.2, 0.5, 0],
  armL: [0.15, 0, 1.15], foreL: [-0.35, 0, 0], handL: [1.35, 0, 0], armR: [0.2, 0, -0.85], foreR: [-0.55, 0, 0], handR: [1.75, 0, 0],
  legL: [-0.12, 0, 0.24], shinL: [0.3, 0, 0], legR: [-0.3, -0.2, -0.16], shinR: [0.75, 0, 0],
};
// 쓰러지기: 비틀 → 무릎이 풀려 주저앉고 → 뒤로 넘어가 → 살짝 튄 뒤 늘어진다
const bodyFall = (dead) => ({
  dur: 0.95, hold: true,
  keys: [
    [0.16, { spine: [-0.22, 0.25, 0.08], head: [-0.4, 0.2, 0.15], armL: [-0.5, 0, 0.5], foreL: [-0.7, 0, 0], armR: [-0.35, 0, -0.5], foreR: [-0.8, 0, 0], handR: [0.8, 0, 0], legL: [-0.3, 0, 0.1], shinL: [0.6, 0, 0], legR: [0.2, 0, -0.1], shinR: [0.5, 0, 0] }, 'out'],
    [0.46, { hips: [-0.35, 0.1, 0.06], spine: [0.42, 0.2, 0.1], head: [0.45, 0.1, 0.1], armL: [0.1, 0, 0.35], foreL: [-0.4, 0, 0], armR: [0.15, 0, -0.35], foreR: [-0.4, 0, 0], handR: [1.1, 0, 0], legL: [-1.3, 0, 0.16], shinL: [2.05, 0, 0], legR: [-0.95, 0, -0.14], shinR: [2.0, 0, 0], root: [0, 0, -0.06] }, 'in'],
    [0.72, dead, 'in'],
    [0.82, { ...dead, hips: [-1.33, 0, 0.08], spine: [0.08, 0.1, 0], head: [0.15, 0.4, 0], legL: [-0.3, 0, 0.24], root: [0, dead.root[1] + 0.02, dead.root[2]] }, 'out'],
    [1, dead, 'in'],
  ],
});

// 말에 탄 자세: 허벅지로 말 옆구리를 감싸고 두 손으로 고삐를 쥔다
const RIDE = {
  hips: [0.04, 0, 0], spine: [0.02, 0, 0], legL: [-1.12, 0.3, 0.42], legR: [-1.12, -0.3, -0.42], shinL: [1.1, 0, 0], shinR: [1.1, 0, 0], footL: [-0.16, 0, 0], footR: [-0.16, 0, 0],
  armL: [-0.62, -0.12, 0.16], armR: [-0.62, 0.12, -0.16], foreL: [-0.86, -0.26, 0], foreR: [-0.86, 0.26, 0], handL: [0.1, 0, 0], handR: [0.1, 0, 0],
};

// 앉은 자세. 낮은 자리에서는 책상다리로, 걸터앉는 자리에서는 두 발을 내린다
const SIT_LOW = {
  hips: [-0.06, 0, 0], spine: [0.1, 0, 0], head: [-0.04, 0, 0], legL: [-1.42, 0.62, 0.3], legR: [-1.42, -0.62, -0.3], shinL: [2.15, 0.5, 0.35], shinR: [2.15, -0.5, -0.35], footL: [0.5, 0, 0], footR: [0.5, 0, 0],
  armL: [-0.42, 0, 0.2], armR: [-0.42, 0, -0.2], foreL: [-0.8, -0.5, 0], foreR: [-0.8, 0.5, 0], handL: [0.2, 0, 0], handR: [0.2, 0, 0],
};
// 맨땅에 편히 앉기: 한쪽 무릎을 세워 팔을 얹고, 다른 다리는 접어 바닥에 붙인다
const SIT_EASY = {
  hips: [-0.16, 0, 0], spine: [0.2, 0.06, 0], head: [-0.02, 0, 0], legR: [-2.21, 0.04, -0.1], shinR: [2.11, 0, 0], legL: [-2.88, 0.77, 1.55], shinL: [2.06, 0, 0], footL: [0.5, 0, 0],
  armR: [-1.28, 0.06, -0.12], foreR: [-0.5, 0.35, 0], handR: [0.5, 0, 0], armL: [0.12, 0, 0.3], foreL: [-0.12, 0, 0], handL: [-0.3, 0, 0],
};
// 긴 옷을 입었으면 무릎을 꿇고 단정히 앉는다
const SIT_FORMAL = {
  spine: [0.03, 0, 0], head: [0, 0, 0], legL: [-1.42, 0.12, 0.1], shinL: [2.96, 0, 0], legR: [-1.42, -0.12, -0.1], shinR: [2.96, 0, 0],
  armL: [-0.46, -0.1, 0.08], armR: [-0.46, 0.1, -0.08], foreL: [-0.72, -0.42, 0], foreR: [-0.72, 0.42, 0], handL: [0.1, 0, 0], handR: [0.1, 0, 0],
};
const SIT_HIGH = {
  hips: [0.02, 0, 0], spine: [0.04, 0, 0], legL: [-1.5, 0.12, 0.1], legR: [-1.5, -0.12, -0.1], shinL: [1.42, 0, 0], shinR: [1.42, 0, 0],
  armL: [-0.5, 0, 0.14], armR: [-0.5, 0, -0.14], foreL: [-0.72, -0.3, 0], foreR: [-0.72, 0.3, 0], handL: [0.2, 0, 0], handR: [0.2, 0, 0],
};

export class Figure extends RigModel {
  // body: buildBody 결과(공유 캐시)
  // cfg: { scale, stance(싸움 자세), calm(편히 선 자세), gait, runOver(달릴 때 덧씌우는 자세), deadOver }
  // gait: stride 보폭, width 발 사이 너비, kick 발을 차올리는 정도, arm/armL/armR 팔 흔들기, lean 앞으로 기울기,
  //       hip 골반 흔들림, twist 몸통 비틀기, bounce 위아래 출렁임, idle 서 있을 때 무게 옮기기, look 둘러보기
  constructor(body, cfg = {}) {
    super({ rig: body.rig, geometry: body.geometry, glowGeometry: body.glowGeometry || null, scale: cfg.scale || 1, height: body.height, map: body.face.open, outlineThick: body.real ? 0.0018 : 0.0062, toon: { rim: body.real ? 0.35 : 0.6, soft: body.real ? { gloss: 1 + (body.gloss || 0) * 0.8 } : false, skin: !body.real, detail: { s: 1.5, a: 0.34, w: 0.42, y: 0.1, cloth: true } } });
    const rig = this.rig, d = this.dims = body.dims;
    this.face = body.face;
    if (body.real) { this.real = new RealFace(body.real, this.skeleton, (g, m, sk) => bindSkinned(g, m, sk, this.mesh.boundingSphere)); this.inner.add(this.real.mesh); this._mats.push(this.real.mat); this.addDisposable(() => this.real.dispose()); }
    this.long = !!body.long;          // 긴 옷자락
    this.I = rig.index;
    this.stature = (d.hipY + d.spineY + d.chestY + d.neckY + d.headY + d.headR * 1.15) * this.scale;   // 모자를 뺀 키
    this.S = new Float32Array(rig.size);
    this._kitOf(cfg);
    bipedLegs(this, d, 0.105, 0.06);
    this.legMask = makeMask(rig, LEG_BONES);
    this.rollBone = rig.index.hips;
    this.squash = 0.4;
    this.waddle = 0;
    this.soft = 1;
    this.alertT = 0;                 // 남은 싸움 자세 시간
    this.calmW = 1;                  // 1 = 편히 선 자세, 0 = 싸움 자세
    this.lookYaw = 0; this.lookPitch = 0;            // 바라볼 곳(몸 기준 각도). 게임 쪽에서 정한다
    this._ly = 0; this._lp = 0;
    this._feetOf(cfg);
    this.rest = { feet: this._restA.feet.map((f) => ({ ...f })), H: 0 };
    this.ground = null;              // (x, z) → 땅 높이. 주면 울퉁불퉁한 땅에 발을 맞춘다
    this._dy = (j, x, z) => {
      const gp = this.group.position, r = this.group.rotation.y, c = Math.cos(r), sn = Math.sin(r), sc = this.scale;
      return (this.ground(gp.x + (x * c + z * sn) * sc, gp.z + (z * c - x * sn) * sc) - gp.y) / sc;
    };
    for (const dg of body.dangles) this.addDangle(dg.name, dg);
    this._blink = 1.5 + Math.random() * 3;
  }

  // 서고 달리는 자세 한 벌(둘째 무기를 쥐면 통째로 갈아 끼운다)
  _kitOf(cfg) {
    const rig = this.rig;
    const g = this.gait = { stride: 1, width: 1, kick: 1, arm: 0.8, armL: 1, armR: 1, lean: 0.2, hip: 1, twist: 1, bounce: 1, idle: 1, look: 1, ...cfg.gait };
    this.stance = makePose(rig, null, cfg.stance || {});
    this.calm = makePose(rig, null, cfg.calm || cfg.stance || {});
    this.runPose = makePose(rig, null, {
      spine: [g.lean, 0, 0], head: [-g.lean - 0.04, 0, 0],
      foreL: [-1.45, 0, 0], foreR: [-1.45, 0, 0], armL: [0.12, 0, 0.13], armR: [0.12, 0, -0.13],
      ...(cfg.runOver || {}),
    });
  }
  _feetOf(cfg) {
    const d = this.dims, dead = { ...BODY_DEAD, root: [0, -(d.hipY - 0.12), -0.25], ...(cfg.deadOver || {}) }, fall = bodyFall(dead);
    this.deadAct = { ...compileAction(this.rig, this.stance, fall), dur: fall.dur, fall: [0.42, 0.7] };
    this._restA = restFeet(this, this.stance);
    this._restB = restFeet(this, this.calm);
  }
  // 자세를 바꾼다. 관절마다 달린 용수철이 새 자세까지 부드럽게 이어 준다
  setKit(cfg) {
    const keep = ['gait', 'stance', 'calm', 'runPose', 'deadAct', '_restA', '_restB'];
    if (!cfg._made) { this._kitOf(cfg); this._feetOf(cfg); cfg._made = Object.fromEntries(keep.map((k) => [k, this[k]])); } else Object.assign(this, cfg._made);
    this._bridge = true;
  }

  // 말에 탄 자세. ride: { cyc 말의 걸음 위상, gal 질주하는 정도, go 달리는 정도, nod 고삐가 끌리는 정도 } | null
  setRide(ride) {
    if (ride) this.ridePose ||= makePose(this.rig, null, RIDE);
    if (!!ride !== !!this.ride) for (const n of ['L', 'R']) {
      // 벌린 허벅지가 옷자락 밖으로 비치지 않게 살짝 줄인다
      const k = ride ? 0.74 : 1;
      this.bones[this.I['leg' + n]].scale.set(k, 1, k); this.bones[this.I['shin' + n]].scale.set(1 / k, 1, 1 / k);
    }
    this.ride = ride;
  }

  // 앉기. sit: { h 앉는 높이(m), low 책상다리, play 줄을 뜯는 중, sway 그네에서 발을 구르는 정도 -1~1 } | null
  setSit(sit) {
    if (sit?.easy) this.sitEasy ||= makePose(this.rig, null, this.long ? SIT_FORMAL : SIT_EASY);
    if (sit) { this.sitLow ||= makePose(this.rig, null, SIT_LOW); this.sitHigh ||= makePose(this.rig, null, SIT_HIGH); }
    if (!!sit !== !!this.sit) for (const n of ['L', 'R']) { const k = sit ? 0.8 : 1; this.bones[this.I['leg' + n]].scale.set(k, 1, k); this.bones[this.I['shin' + n]].scale.set(1 / k, 1, 1 / k); }
    this.sit = sit;
  }
  _sitMotion(P, t) {
    const I = this.I, s = this.sit, br = Math.sin(t * 1.5 + this.seed), w = s.sway || 0;
    P.set(s.easy ? this.sitEasy : s.low ? this.sitLow : this.sitHigh);
    P[I.spine * 3] += 0.018 * br - w * 0.22; P[I.head * 3] -= 0.012 * br - w * 0.12; P[I.spine * 3 + 1] += 0.03 * Math.sin(t * 0.37 + this.seed);
    if (w) for (const n of ['L', 'R']) { P[I['shin' + n] * 3] -= w * 0.75; P[I['arm' + n] * 3] -= 0.55; P[I['fore' + n] * 3] -= 0.55; }
    if (s.eat) {         // 상 앞에서: 이따금 오른손으로 잔을 들어 마시고, 말할 때는 손짓을 한다
      const c = (t * 0.11 + s.eat * 0.37) % 1, up = smooth(clamp(c / 0.07, 0, 1)) * (1 - smooth(clamp((c - 0.17) / 0.08, 0, 1))), g = c > 0.45 && c < 0.75 ? Math.sin(((c - 0.45) / 0.3) * Math.PI) : 0, w = Math.sin(t * 5.2 + s.eat) * g;
      P[I.armR * 3] -= 0.42 * up + 0.2 * g; P[I.foreR * 3] -= 1.15 * up + 0.42 * g + 0.16 * w; P[I.armR * 3 + 1] += 0.3 * up; P[I.head * 3] -= 0.2 * smooth(clamp((c - 0.06) / 0.05, 0, 1)) * up; P[I.head * 3 + 2] += 0.05 * w;
    }
    if (s.work) {        // 그물 손질: 두 손을 앞에 모아 꿰고 당긴다
      const a = Math.sin(t * 4.1 + s.work), b = Math.sin(t * 2.05 + s.work), pull = Math.max(0, Math.sin(t * 1.02 + s.work)) ** 3;
      P[I.armR * 3] += -0.5 - pull * 0.3; P[I.armR * 3 + 1] += 0.2 + b * 0.12; P[I.foreR * 3] += -0.5 + a * 0.16; P[I.handR * 3] += a * 0.3;
      P[I.armL * 3] += -0.55; P[I.armL * 3 + 1] += -0.2; P[I.foreL * 3] += -0.45 - a * 0.08; P[I.head * 3] += 0.12 - pull * 0.1; P[I.spine * 3] += 0.1 - pull * 0.08;
    }
    if (s.play) {        // 거문고: 오른손은 줄을 튕기고 왼손은 짚는다
      const a = Math.sin(t * 6.2), b = Math.sin(t * 3.1 + 1);
      P[I.armR * 3] += -0.22 + a * 0.1; P[I.armR * 3 + 1] += 0.25; P[I.foreR * 3] += -0.12 - a * 0.22; P[I.handR * 3] += a * 0.35;
      P[I.armL * 3] += -0.2; P[I.armL * 3 + 1] += -0.35 + b * 0.18; P[I.foreL * 3] += 0.12 * b; P[I.head * 3] += 0.16; P[I.spine * 3] += 0.08;
    }
  }

  _rideMotion(P, t) {
    const I = this.I, r = this.ride, c = r.cyc * PI * 2, g = r.go, k = r.gal;
    P.set(this.ridePose);
    const beat = Math.cos(c - 0.6) * k + Math.cos(2 * c) * (1 - k) * 0.5, br = Math.sin(t * 1.7 + this.seed);
    const lean = 0.05 + 0.26 * k * g + (r.dash || 0) * 0.3, sit = 0.06 * beat * g, turn = clamp(this.turn * 1.3, -0.3, 0.3);
    P[I.hips * 3] += 0.05 * k * g + sit; P[I.hips * 3 + 2] += 0.03 * Math.cos(c) * (1 - k) * g;
    P[I.spine * 3] += lean - sit * 1.5 + 0.012 * br * (1 - g); P[I.spine * 3 + 1] += turn * 0.5; P[I.spine * 3 + 2] -= 0.02 * Math.cos(c) * (1 - k) * g;
    P[I.head * 3] -= lean * 0.75 - sit * 0.5; P[I.head * 3 + 1] += turn * 0.7;
    for (const [n, sx] of [['L', 1], ['R', -1]]) {
      P[I['arm' + n] * 3] += -lean * 0.7 + 0.1 * beat * g - r.nod * 0.3; P[I['fore' + n] * 3] += 0.16 * beat * g + lean * 0.3;
      P[I['leg' + n] * 3] += -0.16 * k * g + sit; P[I['shin' + n] * 3] += 0.3 * k * g; P[I['leg' + n] * 3 + 2] += sx * 0.03 * k * g;
    }
    P[this.rig.PY] += (0.03 + 0.035 * beat) * k * g + (r.dash || 0) * 0.05;        // 질주할 때는 엉덩이를 살짝 든다
  }

  locomotion(P, t, m, dt) {
    if (this.ride) { this._rideMotion(P, t); return; }
    if (this.sit) { this._sitMotion(P, t); return; }
    // 싸움이 끝나면 천천히 자세를 푼다
    if (this.alertT > 0) this.alertT -= dt;
    const cw = this.alertT > 0 ? 0 : 1;
    this.calmW += (cw - this.calmW) * (1 - Math.exp(-dt * (cw ? 3 : 14)));
    const S = this.S, A = this.stance, B = this.calm, k = smooth(this.calmW);
    for (let i = 0; i < S.length; i++) S[i] = A[i] + (B[i] - A[i]) * k;
    const r = this.rest, ra = this._restA, rb = this._restB;
    r.H = lerp(ra.H, rb.H, k);
    for (let j = 0; j < 2; j++) for (const q of ['x', 'z', 'psi']) r.feet[j][q] = lerp(ra.feet[j][q], rb.feet[j][q], k);
    P.set(S);
    bipedGait(this, P, t, m, dt);
  }

  groundOffset(P) { return this.ride ? 0.055 - this.hipY : this.sit ? this.sit.h / this.scale + 0.085 - this.hipY : bipedGround(this, P); }     // 말 위에서는 엉덩이가 안장에 놓인다

  // 머리 가운데의 자리(얼굴을 화면에 맞춰 잡을 때 쓴다)
  headCenter(out = new THREE.Vector3()) {
    this.group.updateWorldMatrix(true, true);
    return this.bones[this.I.head].localToWorld(out.set(0, this.dims.headY, 0.012));
  }

  applyPose(P, groundW) {
    // 바라보기: 눈길은 머리가 먼저, 몸통이 조금 따라간다
    const I = this.I, b = this.bones, kl = this.dead ? 0 : 1;
    this._ly += (clamp(this.lookYaw, -1.15, 1.15) * kl - this._ly) * this._lk;
    this._lp += (clamp(this.lookPitch, -0.5, 0.5) * kl - this._lp) * this._lk;
    P[I.head * 3 + 1] += this._ly * 0.72; P[I.head * 3] += this._lp; P[I.spine * 3 + 1] += this._ly * 0.24;
    super.applyPose(P, groundW);
    // 허리 회전을 허리와 가슴에 나눈다
    const sp = b[I.spine].rotation, ch = b[I.chest].rotation;
    ch.set(ch.x + sp.x * 0.42, ch.y + sp.y * 0.45, ch.z + sp.z * 0.42);
    sp.set(sp.x * 0.58, sp.y * 0.55, sp.z * 0.58);
    // 발바닥을 땅과 나란하게
    const hx = P[I.hips * 3], hz = P[I.hips * 3 + 2], dw = 1 - this.deadW;
    for (const g of this.legs) {
      const f = b[g.fi / 3].rotation;
      f.x = lerp(0.45, footAngle(P, g, hx), dw); f.z = clamp(-(hz + P[g.li + 2]) * 0.9, -0.4, 0.4) * dw * groundW;
    }
    // 울퉁불퉁한 땅
    if (this.ground && !this.dead && !this.ride && !this.sit && groundW > 0.5) {
      const root = b[0].position, h = _hp.set(root.x, root.y + this.hipY, root.z);
      const drop = plantFeet(this, P, b, h, this._dy, groundW * 2 - 1);
      root.y += drop;
    }
  }

  update(dt) {
    this._lk = 1 - Math.exp(-Math.min(0.1, dt || 0) * 7);
    super.update(dt);
  }

  // 표정(models/face.js 의 EXPR 이름). 빈 값이면 본디 얼굴
  setExpr(name) { name ||= ''; if (name === (this.expr || '')) return; this.expr = name; if (this.real) this.real.setExpr(name); else this._look(false); }
  _look(shut) { this._shut = shut; if (this.real) return; this.material.map = this.expr ? this.face.expr(this.expr, shut) : shut ? this.face.closed : this.face.open; }

  afterUpdate(dt) {
    // 눈 깜빡임
    if (this.real) this.real.update(dt, this._shut || this.dead ? 1 : 0, (this.lookYaw - this._ly) * 0.8, 0);
    if (this.face.closed === this.face.open && !this.expr) return;
    this._blink -= dt;
    if (this._blink < 0) {
      if (!this._shut && !this.dead) { this._look(true); this._blink = 0.11; }
      else if (!this.dead) { this._look(false); this._blink = 1.8 + Math.random() * 3.6; }
    }
    if (this.dead && !this.real && this.material.map !== this.face.closed) this.material.map = this.face.closed;
  }
}

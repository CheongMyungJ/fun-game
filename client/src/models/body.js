// 사람 몸(플레이어·NPC): 6~7등신의 매끈한 몸, 그려 넣은 얼굴, 머리카락, 한복풍 옷, 흔들리는 옷자락.
//   buildBody(spec) → { rig, dims, geometry, glowGeometry, height, dangles, face }
//   Figure: 걷기·달리기·숨쉬기·눈 깜빡임을 가진 모델(RigModel)
//
// 회전 규약(본 오일러 순서 YXZ, 모델은 +Z 를 보고 +X 가 왼쪽):
//   아래로 늘어진 팔다리: rx < 0 앞으로, rx > 0 뒤로.   위로 선 몸통/머리: rx > 0 앞으로 숙임.
//   ry > 0 왼쪽으로 돌기.   왼팔 rz > 0 / 오른팔 rz < 0 이 바깥으로 벌리기.
//   손에 든 무기의 긴 축은 손 본의 +Z (팔을 늘어뜨리면 앞, 팔을 앞으로 뻗으면 위).
//   'spine' 에 준 회전은 허리(spine)와 가슴(chest)에 나뉘어 들어가 등이 부드럽게 휜다.
import * as THREE from 'three';
import { Builder, makeRig, RigModel, makeMask, makePose, compileAction, shade, mix, spotKey } from './util.js';
import { bipedLegs, restFeet, bipedGait, bipedGround, footAngle, plantFeet } from './gait.js';
import { faceTextures, faceUV, hairUV, clothUV, SKIN_UV } from './face.js';

const PI = Math.PI;
const SIDES = [['L', 1], ['R', -1]];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const sup = (n) => (a) => Math.pow(Math.pow(Math.abs(Math.cos(a)), n) + Math.pow(Math.abs(Math.sin(a)), n), -1 / n);

export function bodyDims(p = {}) {
  const d = {
    thigh: 0.445, shin: 0.475, ankle: 0.075, hipW: 0.078, legDrop: 0.04, spineY: 0.11, chestY: 0.165, shoulderY: 0.134, shoulderW: 0.164,
    neckY: 0.204, upperArm: 0.255, foreArm: 0.225, headR: 0.143, headY: 0.139, ...p,
  };
  d.hipY = d.thigh + d.shin + d.legDrop;
  return d;
}
const FEM_DIMS = { thigh: 0.43, shin: 0.455, hipW: 0.074, spineY: 0.1, chestY: 0.155, shoulderY: 0.126, shoulderW: 0.138, neckY: 0.194, upperArm: 0.24, foreArm: 0.213, headR: 0.142, headY: 0.138 };

export function bodyRigDef(d, extra = []) {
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

// ------------------------------------------------------------------ 머리 모양
// 단위 구의 점을 얼굴형으로 바꾼다(넓은 이마, 갸름한 턱)
export function headShape(x, y, z, out) {
  const t = y < 0 ? -y : 0;
  const sx = 0.965 * (1 - 0.47 * Math.pow(t, 1.55));
  const sz = z > 0 ? 0.94 * (1 - 0.15 * t * t) : 1 - 0.36 * Math.pow(t, 1.5);
  out[0] = x * sx; out[1] = y * (y < 0 ? 1.1 : 1.0); out[2] = z * sz + 0.13 * t * t;
  return out;
}
const _h = [0, 0, 0];
// 방위각 az(0 = 앞, + = 왼쪽), 고도 el 방향의 머리 표면 점 × k (머리 중심 기준)
export function headPt(R, az, el, k = 1) {
  const ce = Math.cos(el);
  headShape(Math.sin(az) * ce, Math.sin(el), Math.cos(az) * ce, _h);
  return [_h[0] * R * k, _h[1] * R * k, _h[2] * R * k];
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

export function weldNormals(g) {
  const pos = g.attributes.position, nor = g.attributes.normal, acc = new Map(), keys = [];
  for (let i = 0; i < pos.count; i++) {
    const k = spotKey(pos.getX(i), pos.getY(i), pos.getZ(i), 4000);
    keys.push(k);
    let a = acc.get(k);
    if (!a) { a = [0, 0, 0]; acc.set(k, a); }
    a[0] += nor.getX(i); a[1] += nor.getY(i); a[2] += nor.getZ(i);
  }
  for (let i = 0; i < pos.count; i++) {
    const a = acc.get(keys[i]), l = Math.hypot(a[0], a[1], a[2]) || 1;
    nor.setXYZ(i, a[0] / l, a[1] / l, a[2] / l);
  }
}

// 얼굴 텍스처 좌표가 들어간 머리(앞 반구 = 얼굴, 뒤 반구 = 살색 칸)
function headGeometry(R) {
  const g0 = new THREE.SphereGeometry(1, 28, 20);
  const pos = g0.attributes.position;
  const side = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    side[i] = z;
    headShape(x, y, z, _h);
    pos.setXYZ(i, _h[0] * R, _h[1] * R, _h[2] * R);
  }
  g0.setAttribute('side', new THREE.BufferAttribute(side, 1));
  g0.computeVertexNormals();
  weldNormals(g0);
  // 얼굴 앞면은 법선을 앞·위쪽으로 모아 얼굴 한가운데에 그늘 경계가 생기지 않게 한다
  const nor = g0.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    const w = smooth((side[i] + 0.25) / 0.6) * 0.86;
    const nx = nor.getX(i) * (1 - w), ny = nor.getY(i) * (1 - w) + 0.3 * w, nz = nor.getZ(i) * (1 - w) + 0.95 * w;
    const l = Math.hypot(nx, ny, nz) || 1;
    nor.setXYZ(i, nx / l, ny / l, nz / l);
  }
  const g = g0.toNonIndexed();
  g0.dispose();
  const p = g.attributes.position, sd = g.attributes.side, uv = g.attributes.uv, n = p.count;
  const colr = new Float32Array(n * 3).fill(1);
  const t = [0, 0];
  for (let i = 0; i < n; i += 3) {
    const front = sd.getX(i) + sd.getX(i + 1) + sd.getX(i + 2) > 0;
    for (let k = i; k < i + 3; k++) {
      if (front) { faceUV(p.getX(k), p.getY(k), t); uv.setXY(k, t[0], t[1]); } else uv.setXY(k, SKIN_UV[0], SKIN_UV[1]);
    }
  }
  g.deleteAttribute('side');
  g.setAttribute('color', new THREE.BufferAttribute(colr, 3));
  return g;
}

// 머리카락 덮개: 머리보다 살짝 큰 껍질을 이마선(cut)에서 잘라 낸다
//   cut(az) → 그 방위에서 머리카락이 끝나는 높이(단위 구의 y)
export function hairCap(B, R, hc, color, color2, cut, k = 1.075, off = [0, 0.006, -0.008], hi = null) {
  const g = new THREE.SphereGeometry(1, 26, 18);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const az = Math.atan2(x, z);
    const yc = cut(az);
    let kk = k;
    if (y < yc) {
      // 이마선 아래: 이마선 위로 모은다(바로 아래 한 줄은 두께 가장자리, 그 밑은 머리 속으로)
      const deep = yc - y > 0.2;
      const r = Math.sqrt(Math.max(0, 1 - yc * yc)), r0 = Math.hypot(x, z) || 1;
      x = (x / r0) * r; z = (z / r0) * r; y = yc;
      kk = deep ? 0.9 : k;
    }
    headShape(x, y, z, _h);
    pos.setXYZ(i, _h[0] * R * kk + off[0], _h[1] * R * kk + off[1], _h[2] * R * kk + off[2]);
  }
  g.computeVertexNormals();
  weldNormals(g);
  // hi === true: 머리결 무늬(가닥과 윤기 띠)를 입힌다. 정수리 → 이마선이 뿌리 → 끝
  if (hi) {
    const uv = g.attributes.uv, arr = new Float32Array(pos.count * 3).fill(1);
    for (let i = 0; i < pos.count; i++) {
      const y = (pos.getY(i) - off[1]) / (R * k), az = Math.atan2(pos.getX(i), pos.getZ(i));
      const q = hairUV(Math.abs(az) / PI, clamp((1 - y) * 0.62 + 0.05 * Math.sin(az * 3), 0, 1));
      uv.setXY(i, q[0], q[1]);
    }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    B.add(g, null, { bone: 'head', pos: hc, keepUV: true });
  } else B.add(g, color2 || color, { bone: 'head', pos: hc, color2: color2 ? color : null });
}

// 머리카락 가닥: 세 점을 지나는 굽은 띠(끝이 뾰족하다). 좌표는 머리 중심 기준
export function lock(B, hc, p0, p1, p2, w, th, c0, c1, o = {}) {
  const N = o.n ?? 6;
  const prof = o.prof || [0.6, 0.95, 1, 0.82, 0.5, 0.1];
  const rings = [];
  const ref = o.ref || [(p0[0] + p2[0]) / 2, (p0[1] + p2[1]) / 2 + 0.02, (p0[2] + p2[2]) / 2];   // 머리 바깥쪽이 얇은 쪽
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1), a = (1 - t) * (1 - t), b = 2 * t * (1 - t), c = t * t;
    const k = prof[Math.min(prof.length - 1, Math.round(t * (prof.length - 1)))];
    rings.push({
      p: [hc[0] + p0[0] * a + p1[0] * b + p2[0] * c, hc[1] + p0[1] * a + p1[1] * b + p2[1] * c, hc[2] + p0[2] * a + p1[2] * b + p2[2] * c],
      rx: w * k, rz: th * (0.5 + 0.5 * k), col: o.plain ? mix(c0, c1 || c0, t) : '#ffffff',
    });
  }
  B.sweep(rings, { seg: o.seg ?? 6, bone: o.bone || 'head', ref, capStart: 'round', capEnd: 'round', uv: o.plain ? null : hairUV });
}

// ------------------------------------------------------------------ 머리 모양새(머리카락)
export const D2R = PI / 180;
function addHair(B, s, d, hc, ctx) {
  const R = d.headR;
  const hs = s.hairStyle;
  if (hs === 'bald') return;
  const c0 = s.hair, c1 = s.hair2 || shade(s.hair, 0.1), dk = shade(s.hair, -0.06, 0.6);
  const fem = s.build === 'f';
  // 이마선: 앞은 높고, 옆은 귀 위, 뒤는 목덜미까지
  const front = s.hairline ?? 0.5, sideY = hs === 'long' || hs === 'bob' ? -0.45 : -0.12, back = hs === 'bob' ? -0.72 : -0.62;
  const cut = (az) => {
    const a = Math.abs(az);
    if (a < 1.5) return lerp(front, sideY, smooth((a - 0.75) / 0.6));
    return lerp(sideY, back, smooth((a - 1.5) / 0.75));
  };
  hairCap(B, R, hc, c0, dk, cut, 1.115, [0, 0.011, -0.012], true);
  // cover: 'helm' 투구가 머리통을 덮어 앞머리 끝만 보인다 | 'cap' 얕은 모자. 상투와 뻗친 머리를 누른다
  const helm = s.cover === 'helm', cap = !!s.cover;

  const hp = (az, el, k) => headPt(R, az * D2R, el * D2R, k);
  // 앞머리: 큰 가닥이 이마 위로 겹쳐 내려온다. 머리띠를 두르면 띠 위로 넘쳐흐른다
  const bangs = helm ? 'none' : s.bangs ?? (fem ? 'f' : 'm'), over = s.hat === 'headband' ? 0.1 : 0;
  if (bangs !== 'none') {
    const list = bangs === 'f'
      ? [[-66, -16, 0.044], [-47, -1, 0.05], [-27, -5, 0.05], [-8, 1, 0.046], [12, -6, 0.05], [31, 0, 0.05], [50, -4, 0.048], [68, -18, 0.042]]
      : bangs === 'part'
        ? [[-68, -12, 0.046], [-50, 0, 0.05], [-31, 12, 0.046], [-14, 24, 0.036], [16, 20, 0.04], [35, 6, 0.05], [54, -4, 0.05], [70, -16, 0.042]]
        : [[-66, -8, 0.044], [-46, 3, 0.05], [-26, -3, 0.05], [-7, 6, 0.046], [11, -4, 0.05], [30, 4, 0.05], [49, -2, 0.048], [67, -10, 0.042]];
    list.forEach(([az, el, w], i) => {
      const lean = bangs === 'part' ? (az < 0 ? -9 : 11) : az * 0.1 + 7;
      lock(B, hc, hp(az * 0.45, 68, 1.1), hp(az * 0.86 + lean * 0.2, 36, 1.25 + over + (i % 2) * 0.03), hp(az + lean, el, 1.15 + over * 0.5 + (i % 2) * 0.02), w, 0.018, c0, c1, { n: 7, prof: [0.55, 0.9, 1, 0.95, 0.74, 0.42, 0.05] });
    });
  }
  if (helm && s.bangs !== 'none') {
    [[-52, 0, 0.034], [-30, 8, 0.036], [-9, 3, 0.036], [13, 9, 0.036], [34, 2, 0.036], [54, -4, 0.034]].forEach(([az, el, w], i) =>
      lock(B, hc, hp(az * 0.9, 34, 1.08), hp(az, 20, 1.15), hp(az + 5, el, 1.12 + (i % 2) * 0.02), w, 0.013, c0, c1, { n: 5, prof: [0.8, 1, 0.9, 0.5, 0.06] }));
  }
  // 옆머리(귀 앞)
  const sideLen = s.sideLock ?? (fem ? -62 : -36);
  if (sideLen) for (const sx of [1, -1]) {
    lock(B, hc, hp(sx * 70, 40, 1.12), hp(sx * 84, -5, 1.24), hp(sx * 74, sideLen, fem ? 1.36 : 1.2), fem ? 0.036 : 0.032, 0.016, c0, c1, { n: 7, prof: [0.5, 0.9, 1, 0.95, 0.78, 0.45, 0.05] });
    lock(B, hc, hp(sx * 92, 34, 1.1), hp(sx * 104, -8, 1.22), hp(sx * 100, sideLen + 14, 1.22), 0.034, 0.016, c0, c1, { n: 6 });
  }

  if (hs === 'short' || hs === 'spiky' || hs === 'topknot' || hs === 'pony' || hs === 'bun') {
    // 뒤통수의 삐죽한 가닥
    const spikes = hs === 'spiky'
      ? [[180, 30, 1.46], [150, 12, 1.42], [-150, 14, 1.42], [118, -8, 1.34], [-120, -6, 1.34], [180, -22, 1.4], [150, -38, 1.32], [-150, -40, 1.32], [165, 54, 1.44], [-140, 46, 1.4], [120, 38, 1.34], [-105, 40, 1.3], [95, 58, 1.3], [-60, 66, 1.28]]
      : [[180, -40, 1.2], [150, -44, 1.18], [-150, -44, 1.18], [118, -34, 1.16], [-118, -34, 1.16], [180, 6, 1.18], [140, 10, 1.17], [-140, 10, 1.17]];
    for (const [az, el, k] of spikes) {
      if (cap && el > (helm ? -12 : 20)) continue;
      lock(B, hc, hp(az * 0.92, el + 34, 1.06), hp(az, el + 14, 1.2), hp(az, el - 4, k), 0.04, 0.018, c0, c1, { prof: [0.55, 0.95, 1, 0.8, 0.46, 0.05] });
    }
  }
  if (hs === 'topknot' && !cap) {
    // 상투
    B.orb(0.042, c0, { bone: 'head', pos: [hc[0], hc[1] + R * 1.24, hc[2] - 0.012], scale: [1, 1.25, 1] }, 10, 8);
    B.cyl(0.022, 0.026, 0.03, 10, s.pin || '#d7c9a8', { bone: 'head', pos: [hc[0], hc[1] + R * 1.02, hc[2] - 0.012] });
  }
  if (hs === 'bun') {
    // 쪽 찐 머리 + 비녀
    B.orb(0.062, c0, { bone: 'head', pos: [hc[0], hc[1] - R * 0.35, hc[2] - R * 1.02], scale: [1.15, 0.9, 0.9] }, 14, 10);
    B.rod(0.006, 0.006, -0.085, 0.085, 6, s.pin || '#e2b84a', { bone: 'head', rot: [0, PI / 2, 0], pos: [hc[0], hc[1] - R * 0.33, hc[2] - R * 1.08] });
    B.orb(0.011, '#d6455a', { bone: 'head', pos: [hc[0] + 0.09, hc[1] - R * 0.33, hc[2] - R * 1.08] }, 8, 6);
  }
  // 흔들리는 뒷머리(본 사슬)
  const ch = ctx.chains.hair;
  if (ch) {
    const { o, dir, seg, n } = ch;
    const hw = ctx.headW;
    const P = (t) => [hw[0] + o[0] + dir[0] * t, hw[1] + o[1] + dir[1] * t, hw[2] + o[2] + dir[2] * t];
    const total = seg * n;
    const wAt = (t) => {
      const f = t / seg;                         // 0..n
      const i = Math.min(n - 1, Math.floor(f)), r = f - i;
      const cur = 'hair' + 'ABC'[i];
      if (i === 0 && r < 0.2) return { head: 1 - r / 0.2 * 0.8, [cur]: r / 0.2 * 0.8 + 0.0001 };
      if (r > 0.75 && i < n - 1) { const k = (r - 0.75) / 0.5; return { [cur]: 1 - k, ['hair' + 'ABC'[i + 1]]: k }; }
      if (r < 0.25 && i > 0) { const k = 0.5 + r / 0.5; return { ['hair' + 'ABC'[i - 1]]: 1 - k, [cur]: k }; }
      return { [cur]: 1 };
    };
    if (hs === 'pony') {
      B.orb(0.03, s.tie || '#c0392b', { bone: 'head', pos: [o[0], o[1], o[2]], scale: [1.1, 0.8, 1.1] }, 10, 8);
      const prof = [[0, 0.036], [0.12, 0.058], [0.3, 0.064], [0.5, 0.06], [0.72, 0.046], [0.9, 0.025], [1, 0.005]];
      B.sweep(prof.map(([t, r]) => ({ p: P(t * total), rx: r, rz: r * 0.72, col: '#ffffff', w: wAt(t * total) })), { seg: 10, ref: [0, 0.3, -1], capEnd: 'round', uv: hairUV, shape: (a, i) => 1 + (i > 0 ? 0.08 * Math.sin(a * 4 + i * 0.7) : 0) });
    } else if (hs === 'long') {
      const prof = [[0, 0.085, 0.03], [0.15, 0.1, 0.034], [0.5, 0.098, 0.03], [0.8, 0.08, 0.024], [0.95, 0.05, 0.016], [1, 0.012, 0.006]];
      B.sweep(prof.map(([t, rx, rz]) => ({ p: P(t * total), rx: rx * 1.12, rz: rz * 1.15, col: '#ffffff', w: wAt(t * total) })), {
        uv: hairUV,
        seg: 16, ref: [0, 0.2, -1], capStart: 'round', capEnd: 'round', shape: (a, i) => 1 + (i > 0 ? 0.09 * Math.sin(a * 6 + i) : 0),
      });
    } else if (hs === 'braid') {
      // 땋은 머리 + 댕기
      const m = 9;
      for (let i = 0; i < m; i++) {
        const t = (i + 0.5) / m, r = lerp(0.034, 0.02, t);
        const q = P(t * total * 0.9), w = wAt(t * total * 0.9);
        const bn = Object.entries(w).sort((a, b) => b[1] - a[1])[0][0];
        const bw = ctx.rig.world[ctx.rig.index[bn]];
        B.orb(r, i % 2 ? c0 : c1, { bone: bn, pos: [q[0] - bw.x + (i % 2 ? 0.006 : -0.006), q[1] - bw.y, q[2] - bw.z], scale: [1.15, 1.3, 0.9] }, 8, 6);
      }
      const e = P(total * 0.93), bw = ctx.rig.world[ctx.rig.index['hair' + 'ABC'[n - 1]]];
      const tie = s.tie || '#d6304a';
      B.box(0.05, 0.11, 0.008, tie, { bone: 'hair' + 'ABC'[n - 1], pos: [e[0] - bw.x, e[1] - bw.y - 0.05, e[2] - bw.z], rot: [0.1, 0, 0.08] });
      B.box(0.06, 0.03, 0.014, tie, { bone: 'hair' + 'ABC'[n - 1], pos: [e[0] - bw.x, e[1] - bw.y, e[2] - bw.z] });
    }
  }
}

// ------------------------------------------------------------------ 모자·쓰개
function addMask(B, s, d, hc) {
  const R = d.headR, bone = 'head';
  {
    // 복면: 코 아래를 덮는 천
    const g = new THREE.SphereGeometry(1, 20, 12, 0, PI * 2, PI * 0.63, PI * 0.37);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      headShape(pos.getX(i), pos.getY(i), pos.getZ(i), _h);
      pos.setXYZ(i, _h[0] * R * 1.045, _h[1] * R * 1.04, _h[2] * R * 1.05 + 0.002);
    }
    g.computeVertexNormals();
    weldNormals(g);
    B.add(g, s.mask, { bone, pos: hc, color2: shade(s.mask, 0.06) });
  }
}

function addHat(B, s, d, hc, ctx) {
  const R = d.headR, hat = s.hat, bone = 'head';
  if (!hat) return;
  const cx = hc[0], cy = hc[1], cz = hc[2] - 0.01;
  const q = R / 0.128;            // 머리 크기에 맞춘 배율
  const at = (y, wide = 1) => ({ bone, pos: [cx, cy + y, cz], scale: [q * wide, q, q * wide] });
  if (hat === 'gat' || hat === 'paeraengi') {
    const straw = hat === 'paeraengi';
    const c = s.hatColor || (straw ? '#d9c486' : '#1d1c24'), c2 = shade(c, straw ? -0.08 : 0.1, 0.5);
    const br = straw ? 0.21 : 0.29, y0 = R * (straw ? 0.7 : 0.84);
    // 양태(챙): 살짝 아래로 휜 얇은 원반
    B.lathe([[0.07, 0.012], [br * 0.6, 0.004], [br, -0.016], [br + 0.004, -0.02], [br, -0.024], [br * 0.6, -0.006], [0.07, 0.0]], 28, c2, at(y0));
    // 대우(모자 몸통)
    const cr = straw ? 0.082 : 0.078, ch = straw ? 0.085 : 0.12;
    B.lathe([[cr + 0.01, 0], [cr + 0.006, 0.012], [cr * (straw ? 0.9 : 0.86), ch], [cr * 0.6, ch + (straw ? 0.02 : 0.006)], [0, ch + (straw ? 0.024 : 0.008)]], 18, c, at(y0 + 0.008));
    B.lathe([[cr + 0.012, 0], [cr + 0.012, 0.018], [cr + 0.008, 0.018]], 18, s.hatAccent || (straw ? '#8a6a3a' : '#33313c'), at(y0 + 0.008));
    if (straw) {
      for (const sx of [1, -1]) B.orb(0.03, '#f8f5ec', { bone, pos: [cx + sx * 0.085 * q, cy + y0 + 0.07 * q, cz] }, 8, 6);
    } else {
      // 갓끈: 턱 아래로 늘어진 구슬 줄
      for (const sx of [1, -1]) {
        B.tube([cx + sx * 0.082 * q, cy + y0, cz + 0.02], [cx + sx * R * 0.8, cy - R * 0.55, cz + R * 0.62], 0.0018, 0.0018, 4, '#26242c', { bone });
        B.tube([cx + sx * R * 0.8, cy - R * 0.55, cz + R * 0.62], [cx + sx * 0.012, cy - R * 1.36, cz + R * 0.78], 0.0018, 0.0018, 4, '#26242c', { bone });
      }
      for (const [dy, c3] of [[0, '#e8c35a'], [-0.022, '#58b8f0'], [-0.042, '#e8c35a']]) B.orb(0.008, c3, { bone, pos: [cx, cy - R * 1.38 + dy, cz + R * 0.78] }, 6, 5);
    }
  } else if (hat === 'jeonrip') {
    const c = s.hatColor || '#2a2228';
    const y0 = R * 0.6;
    B.lathe([[0.1, 0.01], [0.19, 0.0], [0.2, -0.008], [0.19, -0.014], [0.1, -0.004]], 24, shade(c, 0.07, 0.5), at(y0, 1.12));
    B.lathe([[0.112, 0], [0.108, 0.04], [0.085, 0.085], [0.045, 0.108], [0, 0.114]], 18, c, at(y0 + 0.004, 1.17));
    B.lathe([[0.116, 0], [0.116, 0.022], [0.11, 0.022]], 18, s.hatAccent || '#c0392b', at(y0 + 0.004, 1.17));
    B.orb(0.02, s.hatAccent || '#c0392b', at(y0 + 0.128 * q), 8, 6);
    // 턱끈
    for (const sx of [1, -1]) {
      B.tube([cx + sx * 0.126 * q, cy + y0, cz + 0.02], [cx + sx * R * 0.82, cy - R * 0.5, cz + R * 0.6], 0.0022, 0.0022, 4, '#d6455a', { bone });
      B.tube([cx + sx * R * 0.82, cy - R * 0.5, cz + R * 0.6], [cx, cy - R * 1.2, cz + R * 0.8], 0.0022, 0.0022, 4, '#d6455a', { bone });
    }
    B.orb(0.009, '#e8c35a', { bone, pos: [cx, cy - R * 1.22, cz + R * 0.8] }, 6, 5);
  } else if (hat === 'headband') {
    const c = s.hatColor || '#c0392b';
    const g = new THREE.TorusGeometry(R * 1.12, 0.017, 6, 30);
    g.rotateX(PI / 2);
    g.scale(0.97, 1.5, 1.03);
    B.add(g, c, { bone, rot: [0.16, 0, 0], pos: [cx, cy + R * 0.42, cz - 0.004] });
    B.orb(0.022, shade(c, -0.06), { bone, pos: [cx, cy + R * 0.2, cz - R * 1.1], scale: [1.2, 0.9, 0.7] }, 8, 6);
  } else if (hat === 'straw') {
    const c = s.hatColor || '#d8bd72';
    B.lathe([[0, 0.15], [0.07, 0.11], [0.2, 0.035], [0.31, -0.02], [0.315, -0.028], [0.3, -0.03], [0.19, 0.02], [0.06, 0.09]], 26, c, { ...at(R * 0.5), color2: shade(c, 0.08) });
  } else if (hat === 'helmet') {
    const c = s.hatColor || '#5b606c', gold = s.hatAccent || '#d0a842';
    B.lathe([[R * 1.13, -0.01], [R * 1.14, 0.03], [R * 1.02, 0.09], [R * 0.6, 0.14], [0.02, 0.155], [0, 0.156]], 20, c, at(R * 0.05));
    B.lathe([[R * 1.2, -0.016], [R * 1.22, 0.0], [R * 1.16, 0.012], [R * 1.13, 0.0]], 20, gold, at(R * 0.08));
    B.lathe([[0.012, 0], [0.016, 0.03], [0.006, 0.07], [0, 0.074]], 8, gold, at(R * 0.05 + 0.154 * q));
    // 목가리개(드림)
    for (const [az, w] of [[180, 0.1], [125, 0.07], [-125, 0.07]]) {
      const a = az * D2R;
      B.box(w * 2, 0.12, 0.012, shade(c, -0.05, 0.5), { bone, pos: [cx + Math.sin(a) * R * 1.12, cy - R * 0.45, cz + Math.cos(a) * R * 1.12], rot: [0, a, 0] });
      B.box(w * 2, 0.014, 0.014, gold, { bone, pos: [cx + Math.sin(a) * R * 1.13, cy - R * 0.9, cz + Math.cos(a) * R * 1.13], rot: [0, a, 0] });
    }
  } else if (hat === 'hood') {
    const c = s.hatColor || '#2c2838';
    const cut = (az) => { const a = Math.abs(az); return a < 1.25 ? lerp(0.36, -0.55, smooth((a - 0.5) / 0.75)) : -0.86; };
    hairCap(B, R, hc, c, shade(c, -0.05, 0.6), cut, 1.2, [0, 0.008, -0.012]);
    // 두건 끝자락
    lock(B, hc, headPt(R, PI, 0.5, 1.12), headPt(R, PI, 0.1, 1.3), headPt(R, PI, -0.45, 1.34), 0.05, 0.02, c, shade(c, -0.05, 0.6), { prof: [0.8, 1, 0.9, 0.6, 0.2], plain: true });
  }
  void ctx;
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
  const hs = s.hairStyle;
  if (hs === 'pony') {
    chain('hair', 'hair', 'head', lowPony ? [hc[0], hc[1] - R * 0.4, hc[2] - R * 1.0] : [hc[0], hc[1] + R * 0.62, hc[2] - R * 0.98], lowPony ? [0, -0.9, -0.44] : [0, -0.72, -0.7], 0.2, 2, { letter: true, grav: 1, hold: 0.85, drag: 0.13, k: 60, damp: 6, max: 1.5, next: { hold: 0.35, max: 1.1 }, limit: (v) => { if (v.z > -0.12) v.z = -0.12; } });
  } else if (hs === 'long') {
    chain('hair', 'hair', 'head', [hc[0], hc[1] - R * 0.25, hc[2] - R * 0.86], [0, -1, -0.1], 0.19, 3, { letter: true, grav: 1, hold: 0.5, drag: 0.1, k: 55, damp: 6.5, max: 1.2, next: { hold: 0.25, max: 0.9 }, limit: (v) => { if (v.z > 0.02) v.z = 0.02; } });
  } else if (hs === 'braid') {
    chain('hair', 'hair', 'head', [hc[0], hc[1] - R * 0.55, hc[2] - R * 0.92], [0, -1, -0.16], 0.17, 3, { letter: true, grav: 1, hold: 0.4, drag: 0.1, k: 60, damp: 6, max: 1.2, next: { hold: 0.2, max: 0.9 }, limit: (v) => { if (v.z > 0.0) v.z = 0.0; } });
  }
  if (s.hat === 'headband') {
    const o = [hc[0], hc[1] + R * 0.2, hc[2] - R * 1.12];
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
  // 옷과 장식이 쓰는 본: (d, L, s) → { bones, dangles }
  for (const fn of s.rigs || []) { const x = fn(d, L, s); bones.push(...x.bones); dangles.push(...x.dangles); }
  return { bones, dangles, chains };
}

// ------------------------------------------------------------------ 몸 만들기
const DEFAULTS = {
  build: 'm', skin: '#ffe4d0', hair: '#22202a', eye: '#5a3b2a', coat: '#8a8a8a', trim: '#f4f1e8', sash: null, pants: '#ebe5d4', boots: '#2a2420',
  sleeve: 'narrow', coatLen: 0, coatFlare: 0.24, hairStyle: 'short', collar: true,
};

export function buildBody(spec) {
  const s = { ...DEFAULTS, ...spec };
  if (s.sleeve === 'bracer') s.sleeve = 'narrow';
  const fem = s.build === 'f';
  const d = bodyDims({ ...(fem ? FEM_DIMS : null), ...s.dims });
  const K = { sh: 1, waist: 1, hip: 1, limb: 1, belly: 0, bust: 0, ...(fem ? { waist: 0.87, hip: 0.97, limb: 0.86, bust: 1 } : null), ...s.bodyK };
  const yH = d.hipY, yW = yH + d.spineY, yC = yW + d.chestY, ySh = yC + d.shoulderY, yN = yC + d.neckY;
  const R = d.headR;
  const hc = [0, d.headY, 0.012];
  const L = { yH, yW, yC, ySh, yN, hc };
  const X = planExtras(s, d, L);
  const rig = makeRig(bodyRigDef(d, X.bones));
  const B = new Builder(rig, { uv: true });
  const headW = [0, yN, 0];
  const ctx = { s, rig, d, L, K, chains: X.chains, headW, fem, legs: {}, arms: {}, rests: Object.fromEntries(X.dangles.map((q) => [q.name, q.rest])) };
  const skin = s.skin, skinD = shade(skin, -0.07);
  const top = s.coat, top2 = s.coat2 || shade(top, -0.05, 0.6);
  const bone = (n) => rig.world[rig.index[n]];

  // ---- 몸통(골반 ~ 목)
  const hipR = 0.122 * K.hip, waistR = 0.101 * K.waist * (1 + K.belly * 0.36), chestR = (d.shoulderW - 0.018) * K.sh;
  const bz = K.belly * 0.05, bust = K.bust * 0.012;
  const lower = s.skirt || s.pants;
  const tw = chainW(['hips', 'spine', 'chest', 'head'], [yW, yC, yN + 0.045], [0.05, 0.05, 0.03]);
  const torsoPts = [
    [yH - 0.09, 0.055, 0.058, lower],
    [yH - 0.045, hipR * 0.95, 0.09],
    [yH + 0.02, hipR, 0.092 + bz * 0.6, , 0, bz * 0.3],
    [yW - 0.035, lerp(hipR, waistR, 0.8), 0.08 + bz, , 0, bz * 0.6],
    [yW - 0.035, lerp(hipR, waistR, 0.8), 0.08 + bz, top2, 0, bz * 0.6],
    [yW, waistR, 0.074 + bz * 1.2, , 0, bz * 0.7 + 0.004],
    [yW + 0.08, lerp(waistR, chestR, 0.46), 0.081 + bz, , 0, bz * 0.5 + 0.004],
    [yC, lerp(waistR, chestR, 0.88), 0.09 + bust, top, 0, bust * 0.6 + 0.002],
    [yC + 0.085, chestR + 0.004, 0.096 + bust * 1.2, , 0, bust],
    [ySh - 0.012, chestR + 0.002, 0.083, , 0, -0.004],
    [ySh + 0.027, chestR * 0.78, 0.07, , 0, -0.008],
    [yN - 0.004, 0.056, 0.053, , 0, -0.003],
    [yN - 0.004, 0.047, 0.046, skin],
    [yN + 0.045, 0.041, 0.043],
    [yN + 0.09, 0.038, 0.04, skinD],
  ];
  ctx.hc = hc;
  const iWaist = 5, iChest = 7, iBust = 8, iSh = 9, iSlope = 10, iNeck = 11;
  const torso = col(B, 0, 0, torsoPts, tw, { seg: 20, shape: sup(2.3), capStart: 'round', uv: clothUV, uvFlip: true });
  ctx.torso = torso;

  // 깃(동정): 왼쪽이 위로 오게 여민다
  if (s.collar === 'round') {
    // 단령: 둥근 깃과 옆으로 여민 섶
    B.band(torso, Array.from({ length: 13 }, (_, i) => [(i / 12) * PI * 2, iNeck - 0.12]), 0.032, s.trim, { lift: 0.006, sub: 3 });
    B.band(torso, [[58 * D2R, iNeck - 0.4], [46 * D2R, iSh], [40 * D2R, iBust], [38 * D2R, iChest], [40 * D2R, iWaist + 0.6]], 0.014, s.trim, { lift: 0.006, sub: 4 });
  } else if (s.collar && s.trim) {
    const a = (deg) => deg * D2R;
    const wd = 0.034, dj = s.dongjeong === undefined ? '#fbfaf5' : s.dongjeong;
    const short = s.collar === 'short';      // 갑옷 위로는 목둘레만 보인다
    const cut = (path) => (short ? path.slice(0, 5) : path);
    B.band(torso, cut([[a(250), iNeck], [a(170), iNeck], [a(140), iSlope + 0.3], [a(118), iSh - 0.2], [a(98), iBust - 0.5]]), wd, shade(s.trim, -0.04), { lift: 0.004, sub: 5 });
    B.band(torso, cut([[a(290), iNeck], [a(370), iNeck], [a(400), iSlope + 0.3], [a(424), iSh - 0.2], [a(452), iBust - 0.15], [a(470), iChest - 0.3], [a(480), iWaist + 0.6]]), wd, s.trim, { lift: 0.0075, sub: 5 });
    // 동정: 목에 닿는 깃 위의 흰 띠
    if (dj) {
      B.band(torso, [[a(250), iNeck + 0.02], [a(170), iNeck + 0.02], [a(143), iSlope + 0.42], [a(122), iSh - 0.02]], 0.013, dj, { lift: 0.007, sub: 5 });
      B.band(torso, [[a(290), iNeck + 0.02], [a(370), iNeck + 0.02], [a(397), iSlope + 0.42], [a(420), iSh - 0.02], ...(short ? [] : [[a(442), iBust + 0.05]])], 0.013, dj, { lift: 0.0105, sub: 5 });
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
  const yKnee = yH - d.legDrop - d.thigh, yA = d.ankle;
  const lk = K.limb;
  const hidden = !!s.skirt && (s.skirtLen ?? 0.9) > 0.6;      // 긴 치마 속 다리는 단순하게
  for (const [Ln, sx] of SIDES) {
    const lw0 = chainW(['shin' + Ln, 'leg' + Ln], [yKnee], [0.07]);
    // 허벅지 맨 위는 골반을 조금 따라가 크게 굽혀도 옷 밖으로 삐져나오지 않는다
    const lw = (y) => { const h = 0.6 * clamp((y - yH + 0.17) / 0.15, 0, 1); return h > 0 ? { ['leg' + Ln]: 1 - h, hips: h } : lw0(y); };
    const x = sx * d.hipW;
    // 긴 옷에 덮인 허벅지는 옷감과 같은 빛깔로: 크게 뛸 때 무릎이 닿아 옷이 불거져 보인다
    const pc = s.pants, tc = s.coatLen > 0.5 ? shade(s.coatSkirt || top2, -0.03) : pc, wrap = s.legWrap, boot = s.boots, hi = s.bootTop ? yA + s.bootTop : 0;
    let pts;
    if (wrap || hi) {
      // 통 넓은 바지를 정강이에서 행전/장화로 조였다
      const wc = hi ? boot : wrap, y1 = hi ? Math.max(hi, yA + 0.2) : yA + 0.3;
      pts = [
        [yH - 0.02, 0.077 * lk, 0.082 * lk, tc], [yH - 0.14, 0.081 * lk, 0.087 * lk, , 0, 0.003], [yKnee + 0.12, 0.071 * lk, 0.076 * lk, , 0, 0.004], [yKnee + 0.045, 0.065 * lk, 0.07 * lk, , 0, 0.005], [yKnee, 0.063 * lk, 0.068 * lk, , 0, 0.005],
        [yKnee - 0.045, 0.064 * lk, 0.069 * lk], ...(tc !== pc ? [[yKnee - 0.046, 0.0645 * lk, 0.0695 * lk, pc]] : []), [y1 + 0.03, 0.065 * lk, 0.07 * lk, , 0, -0.005], [y1, 0.053 * lk, 0.058 * lk, , 0, -0.007], [y1, 0.049 * lk, 0.055 * lk, wc, 0, -0.008],
        [y1 - 0.07, 0.049 * lk, 0.056 * lk, , 0, -0.009], [y1 - 0.15, 0.043 * lk, 0.048 * lk, , 0, -0.006], [yA + 0.06, 0.036 * lk, 0.041 * lk, , 0, -0.003], [yA + 0.01, 0.035 * lk, 0.042 * lk, boot],
      ];
    } else if (hidden) {
      pts = [[yH - 0.02, 0.07, 0.072, s.under || '#f4f0e6'], [yKnee, 0.058, 0.06], [yA + 0.07, 0.04, 0.042], [yA + 0.01, 0.036, 0.04, boot]];
    } else {
      // 바지(대님으로 발목을 묶음)
      pts = [
        [yH - 0.02, 0.077 * lk, 0.082 * lk, tc], [yH - 0.16, 0.081 * lk, 0.086 * lk], [yKnee + 0.06, 0.073 * lk, 0.077 * lk, , 0, 0.003], [yKnee, 0.068 * lk, 0.073 * lk, , 0, 0.004],
        [yKnee - 0.05, 0.069 * lk, 0.074 * lk], ...(tc !== pc ? [[yKnee - 0.051, 0.0695 * lk, 0.0745 * lk, pc]] : []), [yA + 0.2, 0.067 * lk, 0.07 * lk], [yA + 0.1, 0.06 * lk, 0.062 * lk], [yA + 0.065, 0.044, 0.047],
        [yA + 0.065, 0.045, 0.048, s.ankleTie || shade(pc, -0.12)], [yA + 0.045, 0.043, 0.046], [yA + 0.04, 0.038, 0.042, boot], [yA + 0.01, 0.036, 0.042],
      ];
    }
    ctx.legs[Ln] = col(B, x, 0, pts, lw, { seg: 12, capStart: 'round' });
    // 발(코가 살짝 들린 신)
    const ft = 'foot' + Ln, a = -d.ankle;
    B.sweep([
      { p: [0, a + 0.036, -0.062], rx: 0.03, rz: 0.032, col: boot },
      { p: [0, a + 0.04, -0.02], rx: 0.04, rz: 0.04 },
      { p: [0, a + 0.033, 0.05], rx: 0.045, rz: 0.033 },
      { p: [0, a + 0.026, 0.115], rx: 0.044, rz: 0.026, col: s.sole || shade(boot, 0.06) },
      { p: [0, a + 0.03, 0.16], rx: 0.03, rz: 0.02 },
      { p: [0, a + 0.042, 0.182], rx: 0.014, rz: 0.012 },
    ], { seg: 10, bone: ft, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' });
  }

  // ---- 자락(도포·쾌자) 또는 치마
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
      rings.push({ p: [0, y, 0.006], rx: r, rz: lerp(0.097 + bust, fl * 0.92, Math.pow(t, 0.62)), col: i === 0 ? (s.skirtBand || c) : mix(c, c2, t) });
      if (i === 0) rings.push({ p: [0, y - 0.03, 0.006], rx: r + 0.004, rz: 0.1 + bust, col: s.skirtBand || c }, { p: [0, y - 0.03, 0.006], rx: r + 0.004, rz: 0.1 + bust, col: c });
    }
    rings.reverse();
    const m = rings.length;
    const fold = (a, i) => 1 + 0.05 * Math.sin(a * 11 + 0.6 * Math.sin(a * 3)) * clamp((m - 1 - i) / 5, 0, 1);
    B.sweep(rings, { seg: 40, skin: skirtSkin(yH + 0.02, len - (topY - yH), 0.62), shape: fold, uv: clothUV, uvFlip: true });
    if (s.hem) B.sweep([{ p: [0, topY - len, 0.006], rx: fl + 0.003, rz: fl * 0.92 + 0.003, col: s.hem }, { p: [0, topY - len + 0.035, 0.006], rx: lerp(fl, waistR, 0.035 / len) + 0.004, rz: lerp(fl * 0.92, 0.1, 0.035 / len) + 0.004 }], { seg: 40, skin: skirtSkin(yH + 0.02, len - (topY - yH), 0.62), shape: (a) => fold(a, 0) });
    if (s.apron) {
      const ap = (a, t) => { const y = topY - 0.03 - (len * 0.62) * t; const r = lerp(waistR + 0.02, fl * 0.74, Math.pow(t, 0.7)); return [Math.cos(a) * r, y, Math.sin(a) * r * 0.95 + 0.012]; };
      const g = new THREE.PlaneGeometry(1, 1, 6, 5), pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) { const q = ap(lerp(55, 125, pos.getX(i) + 0.5) * D2R, 0.5 - pos.getY(i)); pos.setXYZ(i, -q[0], q[1] - yH, q[2]); }
      g.computeVertexNormals();
      B.add(g, s.apron, { bone: 'hips' });
    }
  } else if (s.coatLen > 0) {
    const topY = yW - 0.03, len = s.coatLen, fl = s.coatFlare;
    const c = s.coatSkirt || top2, c2 = shade(c, -0.06, 0.6);
    const n = s.coatPattern ? 14 : 6, rings = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, y = topY - len * t;
      const r = lerp(lerp(hipR, waistR, 0.8) + 0.007, fl, Math.pow(t, 0.55));
      const hem = s.hem && i === n;
      if (hem) rings.push({ p: [0, y + 0.035, 0], rx: lerp(r, fl, 0) - 0.002, rz: (lerp(0.087 + bz, fl * 0.86, Math.pow(t, 0.55))) - 0.002, col: mix(c, c2, t) }, { p: [0, y + 0.035, 0], rx: r - 0.001, rz: lerp(0.087 + bz, fl * 0.86, Math.pow(t, 0.55)) - 0.001, col: s.hem });
      rings.push({ p: [0, y, bz * 0.5 * (1 - t)], rx: r, rz: lerp(0.087 + bz, fl * 0.86, Math.pow(t, 0.55)), col: hem ? s.hem : mix(c, c2, t) });
    }
    rings.reverse();
    const m = rings.length;
    const sk = skirtSkin(topY, len, len > 0.5 ? 0.72 : 0.78);
    const coat = B.sweep(rings, { seg: s.pleats ? 84 : s.coatPattern ? 56 : 32, skin: sk, shape: s.pleats ? (a, i) => 1 + 0.035 * Math.sin(a * 28) * clamp((m - 1 - i) / 2, 0, 1) : (a, i) => 1 + (len > 0.5 ? 0.045 : 0.032) * Math.sin(a * 9 + 0.5 + 0.5 * Math.sin(a * 2)) * clamp((m - 1 - i) / 3, 0, 1), colorFn: s.coatPattern ? (a, i) => s.coatPattern(a, i / (m - 1)) : null, uv: clothUV, uvFlip: true });
    ctx.coat = coat;
    // 앞섶: 허리에서 아랫단까지 내려오는 여밈 선
    if (s.trim) B.band(coat, [[78 * D2R, m - 1], [74 * D2R, m * 0.5], [70 * D2R, 0]], 0.02, s.hem || s.trim, { lift: 0.006, sub: 6, skin: (v) => sk(v) });
  }

  // ---- 허리띠
  if (s.sash) {
    const sc = s.sash, w = { hips: 0.5, spine: 0.5 };
    B.sweep([
      { p: [0, yW - 0.05, bz * 0.6], rx: lerp(hipR, waistR, 0.7) + 0.008, rz: 0.083 + bz + 0.008, col: shade(sc, -0.05, 0.6), w: { hips: 0.8, spine: 0.2 } },
      { p: [0, yW - 0.01, bz * 0.7], rx: waistR + 0.012, rz: 0.078 + bz * 1.2 + 0.011, col: sc, w },
      { p: [0, yW + 0.03, bz * 0.7], rx: lerp(waistR, chestR, 0.16) + 0.008, rz: 0.078 + bz * 1.1 + 0.008, col: shade(sc, 0.04), w: { hips: 0.2, spine: 0.8 } },
    ], { seg: 18, shape: sup(2.35) });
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
    const aw0 = chainW(['fore' + Ln, 'arm' + Ln], [yEl], [0.055]);
    // 어깨 끝은 몸통을 따라가다가 아래로 갈수록 팔만 따라가 매끈하게 이어진다
    const aw = (y) => { const c = 0.62 * smooth((y - ySh + 0.06) / 0.07); return c > 0.01 ? { chest: c, ['arm' + Ln]: 1 - c } : aw0(y); };
    const x = sx * d.shoulderW;
    const kind = (typeof s.sleeve === 'object' ? s.sleeve[Ln] : s.sleeve) || 'narrow';
    const k = lk * armW;
    // 둥근 어깨(세모근): 몸통 쪽에서 시작해 바깥으로 부풀었다가 팔로 흘러내린다
    const cap = (r, c) => [[ySh + 0.012, r * 0.62, r * 0.78, c, -sx * 0.034], [ySh - 0.006, r * 0.9, r * 0.98, , -sx * 0.017], [ySh - 0.034, r * 1.04, r * 1.08, , -sx * 0.005], [ySh - 0.072, r * 1.04, r * 1.07]];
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
      pts = [...cap(0.051, top), [ySh - 0.14, 0.052, 0.057], [yEl + 0.045, 0.053, 0.06], [yEl, 0.052, 0.061], [yEl - 0.055, 0.058, 0.071],
        [yWr + 0.06, 0.063, 0.088, top2], [yWr + 0.03, 0.063, 0.092], [yWr + 0.03, 0.064, 0.093, cf], [yWr + 0.004, 0.063, 0.092], [yWr + 0.003, 0.055, 0.084, shade(top, -0.22, 0.45)]];
    } else {
      // 좁은 소매 + 토시
      const br = s.bracer || top2;
      pts = [...cap(0.05 * k, top), [ySh - 0.13, 0.049 * k, 0.053 * k], [yEl + 0.055, 0.044 * k, 0.047 * k], [yEl + 0.022, 0.0415 * k, 0.045 * k, , 0, -0.002], [yEl - 0.012, 0.042 * k, 0.045 * k, , 0, -0.002], [yEl - 0.05, 0.0435 * k, 0.046 * k],
        [yEl - 0.075, 0.041 * k, 0.044 * k], [yEl - 0.075, 0.039 * k, 0.042 * k, br], [yEl - 0.12, 0.036 * k, 0.04 * k], [yWr + 0.045, 0.029 * k, 0.034 * k], [yWr + 0.012, 0.027 * k, 0.032 * k], [yWr + 0.012, 0.03 * k, 0.035 * k, s.bracerTrim || shade(br, 0.12)], [yWr - 0.004, 0.029 * k, 0.034 * k]];
    }
    ctx.arms[Ln] = col(B, x, 0, pts, aw, { seg: 14, capStart: 'round', capLen: 0.012, capEnd: 'flat', uv: kind === 'wide' ? clothUV : null, uvFlip: false });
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
    addHand(B, 'hand' + Ln, sx, s.gloves || skin, (s.hands && s.hands[Ln]) || 'open', lk);
  }

  // ---- 망토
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

  // ---- 머리
  const hg = headGeometry(R);
  B.add(hg, null, { bone: 'head', pos: hc, keepUV: true });
  for (const sx of [1, -1]) B.orb(0.03, skin, { bone: 'head', pos: [hc[0] + sx * R * 0.93, hc[1] - R * 0.16, hc[2] - 0.006], scale: [0.4, 1, 0.66], rot: [0, sx * 0.3, 0] }, 8, 6);
  addHair(B, s, d, hc, ctx);
  addHat(B, s, d, hc, ctx);
  if (s.mask) addMask(B, s, d, hc);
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
  if (s.beard) {
    const bc = typeof s.beard === 'string' && s.beard[0] === '#' ? s.beard : (s.beardColor || s.hair);
    const long = s.beard === 'long';
    for (const sx of [1, -1]) lock(B, hc, [sx * 0.008, -R * 0.56, R * 0.98], [sx * 0.03, -R * 0.6, R * 0.97], [sx * (long ? 0.05 : 0.04), -R * (long ? 0.95 : 0.74), R * 0.8], 0.012, 0.007, bc, bc, { ref: [0, 0, 1], seg: 5, plain: true });
    if (long) {
      B.sweep([{ p: [0, 0.03, -0.012], rx: 0.04, rz: 0.02, col: bc }, { p: [0, -0.05, 0.0], rx: 0.036, rz: 0.018 }, { p: [0, -0.13, 0.004], rx: 0.024, rz: 0.012 }, { p: [0, -0.2, 0.0], rx: 0.006, rz: 0.004, col: shade(bc, -0.05) }], { seg: 8, bone: 'beard', capStart: 'round', capEnd: 'round' });
    } else {
      // 짧은 수염: 입 아래 턱과 턱선만 덮는다
      const g = new THREE.SphereGeometry(1, 16, 6, 0, PI * 2, PI * 0.745, PI * 0.255), pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) { headShape(pos.getX(i), pos.getY(i), pos.getZ(i), _h); pos.setXYZ(i, _h[0] * R * 1.04, _h[1] * R * 1.06, (_h[2] > 0 ? _h[2] : _h[2] * 0.2) * R * 1.05 + 0.002); }
      g.computeVertexNormals(); weldNormals(g);
      B.add(g, bc, { bone: 'head', pos: hc });
    }
  }

  for (const fn of [].concat(s.extras || [])) fn(B, ctx, s);
  let glowGeometry = null;
  if (s.glow) {
    const G = new Builder(rig);
    for (const fn of [].concat(s.glow)) fn(G, ctx, s);
    glowGeometry = G.build();
  }
  const geometry = B.build();
  const face = faceTextures({ style: fem ? 'f' : 'm', skin, eye: s.eye, brow: s.brow || shade(s.hair, 0.04), lash: s.lash || (new THREE.Color(s.hair).getHSL({}).l > 0.55 ? '#5a4c52' : shade(s.hair, -0.1, 0.4)), hair: s.hair, hair2: s.hair2 || shade(s.hair, 0.1), hairHi: s.hairHi, ...(s.face || {}) });
  return { rig, dims: d, geometry, glowGeometry, height: geometry.boundingBox.max.y, dangles: X.dangles, face, levels: L };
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

export class Figure extends RigModel {
  // body: buildBody 결과(공유 캐시)
  // cfg: { scale, stance(싸움 자세), calm(편히 선 자세), gait, runOver(달릴 때 덧씌우는 자세), deadOver }
  // gait: stride 보폭, width 발 사이 너비, kick 발을 차올리는 정도, arm/armL/armR 팔 흔들기, lean 앞으로 기울기,
  //       hip 골반 흔들림, twist 몸통 비틀기, bounce 위아래 출렁임, idle 서 있을 때 무게 옮기기, look 둘러보기
  constructor(body, cfg = {}) {
    super({ rig: body.rig, geometry: body.geometry, glowGeometry: body.glowGeometry || null, scale: cfg.scale || 1, height: body.height, map: body.face.open, toon: { rim: 0.6 } });
    const rig = this.rig, d = this.dims = body.dims;
    this.face = body.face;
    this.I = rig.index;
    this.gait = { stride: 1, width: 1, kick: 1, arm: 0.8, armL: 1, armR: 1, lean: 0.2, hip: 1, twist: 1, bounce: 1, idle: 1, look: 1, ...cfg.gait };
    this.stance = makePose(rig, null, cfg.stance || {});
    this.calm = makePose(rig, null, cfg.calm || cfg.stance || {});
    this.S = new Float32Array(rig.size);
    const g = this.gait;
    this.runPose = makePose(rig, null, {
      spine: [g.lean, 0, 0], head: [-g.lean - 0.04, 0, 0],
      foreL: [-1.45, 0, 0], foreR: [-1.45, 0, 0], armL: [0.12, 0, 0.13], armR: [0.12, 0, -0.13],
      ...(cfg.runOver || {}),
    });
    bipedLegs(this, d, 0.105, 0.06);
    this.legMask = makeMask(rig, LEG_BONES);
    this.rollBone = rig.index.hips;
    this.squash = 0.4;
    this.waddle = 0;
    this.soft = 1;
    const dead = { ...BODY_DEAD, root: [0, -(d.hipY - 0.12), -0.25], ...(cfg.deadOver || {}) }, fall = bodyFall(dead);
    this.deadAct = { ...compileAction(rig, this.stance, fall), dur: fall.dur, fall: [0.42, 0.7] };
    this.alertT = 0;                 // 남은 싸움 자세 시간
    this.calmW = 1;                  // 1 = 편히 선 자세, 0 = 싸움 자세
    this.lookYaw = 0; this.lookPitch = 0;            // 바라볼 곳(몸 기준 각도). 게임 쪽에서 정한다
    this._ly = 0; this._lp = 0;
    this._restA = restFeet(this, this.stance);
    this._restB = restFeet(this, this.calm);
    this.rest = { feet: this._restA.feet.map((f) => ({ ...f })), H: 0 };
    this.ground = null;              // (x, z) → 땅 높이. 주면 울퉁불퉁한 땅에 발을 맞춘다
    this._dy = (j, x, z) => {
      const gp = this.group.position, r = this.group.rotation.y, c = Math.cos(r), sn = Math.sin(r), sc = this.scale;
      return (this.ground(gp.x + (x * c + z * sn) * sc, gp.z + (z * c - x * sn) * sc) - gp.y) / sc;
    };
    for (const dg of body.dangles) this.addDangle(dg.name, dg);
    this._blink = 1.5 + Math.random() * 3;
  }

  locomotion(P, t, m, dt) {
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

  groundOffset(P) { return bipedGround(this, P); }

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
    if (this.ground && !this.dead && groundW > 0.5) {
      const root = b[0].position, h = _hp.set(root.x, root.y + this.hipY, root.z);
      const drop = plantFeet(this, P, b, h, this._dy, groundW * 2 - 1);
      root.y += drop;
    }
  }

  update(dt) {
    this._lk = 1 - Math.exp(-Math.min(0.1, dt || 0) * 7);
    super.update(dt);
  }

  afterUpdate(dt) {
    // 눈 깜빡임
    if (this.face.closed === this.face.open) return;
    this._blink -= dt;
    if (this._blink < 0) {
      if (this.material.map === this.face.open && !this.dead) { this.material.map = this.face.closed; this._blink = 0.11; }
      else if (!this.dead) { this.material.map = this.face.open; this._blink = 1.8 + Math.random() * 3.6; }
    }
    if (this.dead && this.material.map !== this.face.closed) this.material.map = this.face.closed;
  }
}

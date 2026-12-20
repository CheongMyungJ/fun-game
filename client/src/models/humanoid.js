// 두 발 인간형 공용: 리그, 옷 입은 몸 만들기, 걷기/달리기, 사망 포즈.
// 캐릭터(플레이어·NPC)와 두 발 몬스터(도깨비, 장승귀, 석상 병사)가 함께 쓴다.
//
// 회전 규약(본 오일러 순서 YXZ, 모델은 +Z 를 보고 +X 가 왼쪽):
//   아래로 늘어진 팔다리: rx < 0 앞으로, rx > 0 뒤로.   위로 선 몸통/머리: rx > 0 앞으로 숙임.
//   ry > 0 왼쪽으로 돌기.   왼팔 rz > 0 / 오른팔 rz < 0 이 바깥으로 벌리기.
//   손에 든 무기의 긴 축은 손 본의 +Z (팔을 늘어뜨리면 앞, 팔을 앞으로 뻗으면 위).
import * as THREE from 'three';
import { Builder, makeRig, RigModel, makeMask, makePose, shade } from './util.js';

export function humanDims(p = {}) {
  const d = { thigh: 0.38, shin: 0.42, hipW: 0.095, spineY: 0.10, torso: 0.34, neck: 0.10, shoulderW: 0.215, upperArm: 0.25, foreArm: 0.23, headR: 0.2, ...p };
  d.hipY = d.thigh + d.shin + 0.04;
  return d;
}

export function humanRigDef(d) {
  return [
    ['root', null, 0, 0, 0],
    ['hips', 'root', 0, d.hipY, 0],
    ['spine', 'hips', 0, d.spineY, 0],
    ['head', 'spine', 0, d.torso + d.neck, 0],
    ['armL', 'spine', d.shoulderW, d.torso, 0],
    ['foreL', 'armL', 0, -d.upperArm, 0],
    ['handL', 'foreL', 0, -d.foreArm, 0],
    ['armR', 'spine', -d.shoulderW, d.torso, 0],
    ['foreR', 'armR', 0, -d.upperArm, 0],
    ['handR', 'foreR', 0, -d.foreArm, 0],
    ['legL', 'hips', d.hipW, -0.04, 0],
    ['shinL', 'legL', 0, -d.thigh, 0],
    ['legR', 'hips', -d.hipW, -0.04, 0],
    ['shinR', 'legR', 0, -d.thigh, 0],
  ];
}

const PI = Math.PI;
const SIDES = [['L', 1], ['R', -1]];

// ------------------------------------------------------------------ 옷 입은 사람 몸
// spec: 색과 차림새. 반환 { rig, dims, geometry, height }
export function buildHumanBody(spec) {
  const d = humanDims(spec.dims);
  const rig = makeRig(humanRigDef(d));
  const B = new Builder(rig);
  const s = {
    skin: '#f0c8a0', hair: '#1c1a1a', eyes: '#1a1410', coat: '#8a8a8a', trim: '#f2efe6', sash: '#444444',
    pants: '#e8e2d0', boots: '#2a2420', sleeve: 'bracer', bracer: '#3a2a22', coatLen: 0.5, coatFlare: 0.25,
    hairStyle: 'topknot', ...spec,
  };
  const hr = d.headR;
  const tw = s.torsoW ?? 1;
  const tTop = 0.2 * tw, tBot = 0.165 * tw * (s.belly ? 1.18 : 1);
  const th = d.torso + 0.03;

  // 다리
  for (const [L] of SIDES) {
    B.limb(0.1, 0.085, d.thigh + 0.02, 6, s.pants, { bone: 'leg' + L });
    B.limb(0.085, 0.066, d.shin - 0.07, 6, s.legWrap || s.pants, { bone: 'shin' + L });
    B.box(0.115, 0.09, 0.25, s.boots, { bone: 'shin' + L, pos: [0, -(d.shin - 0.045), 0.05] });
  }
  // 골반
  B.cyl(tBot, tBot * 0.92, 0.16, 8, s.skirt || s.pants, { bone: 'hips', rot: [0, PI / 8, 0], pos: [0, 0.03, 0], scale: [1, 1, 0.76] });

  // 치마 또는 도포 자락
  if (s.skirt) {
    const top = 0.22, bottom = -(d.hipY - 0.09), h = top - bottom;
    const fl = s.skirtFlare ?? 0.36;
    B.cyl(tBot * 1.08, fl, h, 10, shade(s.skirt, -0.05), { bone: 'hips', pos: [0, (top + bottom) / 2, 0], scale: [1, 1, 0.9], color2: shade(s.skirt, 0.05) });
    if (s.apron) B.box(0.27, h * 0.62, 0.02, s.apron, { bone: 'hips', rot: [-0.2, 0, 0], pos: [0, top - h * 0.42, (tBot + (fl - tBot) * 0.42) * 0.9 + 0.012] });
  } else if (s.coatLen > 0) {
    const top = d.spineY + 0.03;
    B.cyl(tBot * 1.05, s.coatFlare, s.coatLen, 8, shade(s.coat, -0.04), { bone: 'hips', rot: [0, PI / 8, 0], pos: [0, top - s.coatLen / 2, 0], scale: [1, 1, 0.82] });
    if (s.hem) {
      const hh = 0.055;
      const rT = s.coatFlare - (s.coatFlare - tBot * 1.05) * (hh / s.coatLen);
      B.cyl(rT * 1.02, s.coatFlare * 1.02, hh, 8, s.hem, { bone: 'hips', rot: [0, PI / 8, 0], pos: [0, top - s.coatLen + hh / 2, 0], scale: [1, 1, 0.82] });
    }
    if (s.apron) B.box(0.26, s.coatLen * 0.9, 0.02, s.apron, { bone: 'hips', rot: [-0.14, 0, 0], pos: [0, top - s.coatLen * 0.5, (tBot + s.coatFlare) * 0.5 * 0.78 + 0.012] });
  }

  // 몸통
  B.cyl(tTop, tBot, th, 8, s.coat, { bone: 'spine', rot: [0, PI / 8, 0], pos: [0, th / 2 - 0.01, 0], scale: [1, 1, s.belly ? 0.86 : 0.72], color2: s.coat2 ?? null });
  if (s.belly) B.ball(tBot * 0.95, s.coat, { bone: 'spine', pos: [0, 0.1, 0.05], scale: [1, 0.9, 0.95] }, 1);
  const chestZ = (tTop * 0.92 * 0.72) * (s.belly ? 1.15 : 1);
  if (s.trim) {
    // 깃(동정): 가슴에서 겹치는 V
    B.box(0.042, 0.27, 0.02, s.trim, { bone: 'spine', rot: [0, 0, 0.52], pos: [0.05, th * 0.64, chestZ + 0.004] });
    B.box(0.042, 0.25, 0.02, s.trim, { bone: 'spine', rot: [0, 0, -0.52], pos: [-0.045, th * 0.66, chestZ + 0.008] });
    if (s.ribbon) B.box(0.035, 0.17, 0.016, s.ribbon, { bone: 'spine', rot: [0, 0, 0.12], pos: [-0.07, th * 0.36, chestZ + 0.014] });
  }
  if (s.sash) {
    B.cyl(tBot * 1.07, tBot * 1.07, 0.075, 8, s.sash, { bone: 'spine', rot: [0, PI / 8, 0], pos: [0, 0.02, 0], scale: [1, 1, s.belly ? 0.9 : 0.76] });
    if (s.sashKnot !== false) B.box(0.05, 0.17, 0.02, s.sash, { bone: 'hips', rot: [-0.1, 0, 0.1], pos: [0.07, 0.03, tBot * 0.8 + 0.02] });
  }

  // 팔
  for (const [L] of SIDES) {
    const kind = (typeof s.sleeve === 'object' ? s.sleeve[L] : s.sleeve) || 'bracer';
    const armW = s.armW ?? 1;
    if (kind === 'bare') {
      B.ball(0.086 * armW, s.skin, { bone: 'arm' + L, pos: [0, -0.01, 0] }, 0);
      B.limb(0.075 * armW, 0.065 * armW, d.upperArm, 6, s.skin, { bone: 'arm' + L });
      B.limb(0.066 * armW, 0.052 * armW, d.foreArm, 6, s.skin, { bone: 'fore' + L });
      B.cyl(0.058 * armW, 0.056 * armW, 0.06, 6, s.bracer, { bone: 'fore' + L, pos: [0, -d.foreArm + 0.04, 0] });
    } else if (kind === 'wide') {
      B.ball(0.09, s.coat, { bone: 'arm' + L, pos: [0, -0.01, 0] }, 0);
      B.limb(0.08, 0.088, d.upperArm, 6, s.coat, { bone: 'arm' + L });
      B.limb(0.088, 0.12, d.foreArm * 0.88, 6, s.coat, { bone: 'fore' + L });
      B.cyl(0.123, 0.126, 0.035, 6, s.cuff || s.trim || s.coat, { bone: 'fore' + L, pos: [0, -d.foreArm * 0.88, 0] });
    } else {
      B.ball(0.088 * armW, s.coat, { bone: 'arm' + L, pos: [0, -0.01, 0] }, 0);
      B.limb(0.077 * armW, 0.066 * armW, d.upperArm, 6, s.coat, { bone: 'arm' + L });
      B.limb(0.064 * armW, 0.053 * armW, d.foreArm, 6, s.bracer, { bone: 'fore' + L });
    }
    B.box(0.075, 0.1, 0.085, s.gloves || s.skin, { bone: 'hand' + L, pos: [0, -0.045, 0] });
  }

  // 목, 머리, 얼굴
  B.cyl(0.062, 0.07, 0.12, 6, s.skin, { bone: 'head', pos: [0, -0.04, 0] });
  addHead(B, hr, s);

  if (s.extras) s.extras(B, d, s);
  let glowGeometry = null;
  if (s.glow) {
    const G = new Builder(rig);
    s.glow(G, d, s);
    glowGeometry = G.build();
  }

  const geometry = B.build();
  return { rig, dims: d, geometry, glowGeometry, height: geometry.boundingBox.max.y };
}

// 머리(얼굴, 머리카락, 모자, 수염, 복면). head 본 로컬.
export function addHead(B, hr, s) {
  const bone = 'head';
  B.ball(hr, shade(s.skin, 0.1), { bone, pos: [0, hr * 0.9, 0.012], scale: [1, 1.03, 0.97], color2: s.skin }, 1);
  const eyeZ = hr * 0.93;
  for (const sx of [1, -1]) {
    B.box(hr * 0.2, hr * 0.3, 0.03, s.eyes, { bone, pos: [sx * hr * 0.4, hr * 0.9, eyeZ] });
    if (s.brow) B.box(hr * 0.32, hr * 0.08, 0.03, s.brow, { bone, rot: [0, 0, -sx * 0.25], pos: [sx * hr * 0.4, hr * 1.2, eyeZ - 0.005] });
  }
  const hs = s.hairStyle;
  if (hs !== 'bald') {
    B.ball(hr * 1.03, s.hair, { bone, pos: [0, hr * 1.04, -hr * 0.15], scale: [1.03, 1, 1.03] }, 1);
    if (hs === 'topknot') {
      B.ball(hr * 0.3, s.hair, { bone, pos: [0, hr * 2.2, -hr * 0.12] }, 0);
      B.cyl(hr * 0.16, hr * 0.2, hr * 0.2, 5, s.hair, { bone, pos: [0, hr * 2.02, -hr * 0.12] });
    } else if (hs === 'pony') {
      B.ball(hr * 0.28, s.hair, { bone, pos: [0, hr * 1.95, -hr * 0.55] }, 0);
      B.limb(0.055, 0.02, hr * 2.0, 5, s.hair, { bone, rot: [0.55, 0, 0], pos: [0, hr * 1.95, -hr * 0.7] });
    } else if (hs === 'bun') {
      B.ball(hr * 0.42, s.hair, { bone, pos: [0, hr * 0.75, -hr * 1.05] }, 0);
      B.box(hr * 1.5, 0.018, 0.018, s.pin || '#d9b24a', { bone, pos: [0, hr * 0.78, -hr * 1.12] });
    } else if (hs === 'braid') {
      B.limb(0.05, 0.032, hr * 2.6, 5, s.hair, { bone, rot: [0.12, 0, 0], pos: [0, hr * 0.7, -hr * 0.98] });
      B.box(0.09, 0.07, 0.03, s.pin || '#c0392b', { bone, pos: [0, hr * 0.7 - hr * 2.5, -hr * 1.3] });
    }
  }
  if (s.beard) {
    B.cone(hr * 0.42, hr * 1.5, 5, s.beard, { bone, rot: [PI + 0.18, 0, 0], pos: [0, -hr * 0.05, hr * 0.7] });
    B.box(hr * 0.75, hr * 0.14, 0.04, s.beard, { bone, pos: [0, hr * 0.48, hr * 0.94] });
  }
  if (s.mask) B.ball(hr * 0.98, s.mask, { bone, pos: [0, hr * 0.45, hr * 0.1], scale: [1.02, 0.7, 1] }, 1);

  const hat = s.hat, hc = s.hatColor;
  const topY = hr * 1.93;
  if (hat === 'gat') {
    const c = hc || '#17171b';
    B.cyl(hr * 1.85, hr * 1.85, 0.014, 12, c, { bone, pos: [0, topY - hr * 0.1, -hr * 0.1] });
    B.cyl(hr * 0.56, hr * 0.7, hr * 0.85, 8, c, { bone, pos: [0, topY + hr * 0.3, -hr * 0.1] });
    B.cyl(hr * 0.72, hr * 0.72, 0.02, 8, s.hatAccent || '#3a3a44', { bone, pos: [0, topY - hr * 0.06, -hr * 0.1] });
  } else if (hat === 'jeonrip') {
    const c = hc || '#2b2320';
    B.cyl(hr * 1.5, hr * 1.55, 0.02, 10, c, { bone, pos: [0, topY - hr * 0.2, -hr * 0.08] });
    B.ball(hr * 0.8, c, { bone, pos: [0, topY - hr * 0.2, -hr * 0.08], scale: [1, 0.85, 1] }, 1);
    B.ball(hr * 0.17, s.hatAccent || '#c0392b', { bone, pos: [0, topY + hr * 0.52, -hr * 0.08] }, 0);
    B.box(0.02, hr * 0.95, 0.07, s.feather || '#2e8b57', { bone, rot: [-0.5, 0, 0], pos: [0, topY + hr * 0.5, -hr * 0.45] });
    B.cyl(hr * 0.82, hr * 0.82, 0.03, 8, s.hatAccent || '#c0392b', { bone, pos: [0, topY - hr * 0.16, -hr * 0.08] });
  } else if (hat === 'headband') {
    const c = hc || '#c0392b';
    B.cyl(hr * 1.12, hr * 1.12, hr * 0.24, 8, c, { bone, rot: [0.12, 0, 0], pos: [0, hr * 1.3, -hr * 0.07] });
    B.box(0.04, hr * 1.2, 0.012, c, { bone, rot: [0.5, 0, 0.12], pos: [0.035, hr * 0.78, -hr * 1.28] });
    B.box(0.04, hr * 0.95, 0.012, c, { bone, rot: [0.7, 0, -0.14], pos: [-0.03, hr * 0.88, -hr * 1.3] });
  } else if (hat === 'straw') {
    B.cone(hr * 1.95, hr * 1.1, 10, hc || '#d2b46a', { bone, pos: [0, topY + hr * 0.2, -hr * 0.05], color2: shade(hc || '#d2b46a', 0.08) });
  } else if (hat === 'paeraengi') {
    const c = hc || '#d8c184';
    B.cyl(hr * 1.6, hr * 1.65, 0.018, 10, c, { bone, pos: [0, topY - hr * 0.12, -hr * 0.08] });
    B.cyl(hr * 0.6, hr * 0.74, hr * 0.6, 8, c, { bone, pos: [0, topY + hr * 0.18, -hr * 0.08] });
    B.ball(hr * 0.2, '#f6f3ea', { bone, pos: [hr * 0.62, topY + hr * 0.5, -hr * 0.08] }, 0);
    B.ball(hr * 0.2, '#f6f3ea', { bone, pos: [-hr * 0.62, topY + hr * 0.5, -hr * 0.08] }, 0);
  } else if (hat === 'helmet') {
    const c = hc || '#5a5f6a';
    B.ball(hr * 1.1, c, { bone, pos: [0, hr * 1.15, -hr * 0.05], scale: [1.02, 0.92, 1.05] }, 1);
    B.cyl(hr * 1.2, hr * 1.25, hr * 0.14, 8, s.hatAccent || '#c9a23f', { bone, pos: [0, hr * 1.25, -hr * 0.02] });
    B.cone(hr * 0.16, hr * 0.5, 5, s.hatAccent || '#c9a23f', { bone, pos: [0, hr * 2.4, -hr * 0.05] });
    B.limb(0.05, 0.015, hr * 1.4, 4, s.plume || '#c0392b', { bone, rot: [0.9, 0, 0], pos: [0, hr * 2.6, -hr * 0.05] });
    B.box(hr * 2.1, hr * 0.9, 0.03, shade(c, -0.08), { bone, rot: [0.25, 0, 0], pos: [0, hr * 0.55, -hr * 0.98] });
  } else if (hat === 'hood') {
    const c = hc || '#22202a';
    B.ball(hr * 1.1, c, { bone, pos: [0, hr * 1.02, -hr * 0.2], scale: [1.04, 1.04, 1.02] }, 1);
    B.cone(hr * 0.5, hr * 0.7, 5, c, { bone, rot: [-1.9, 0, 0], pos: [0, hr * 1.6, -hr * 1.1] });
  }
}

// ------------------------------------------------------------------ 인간형 모델
const LEG_BONES = ['legL', 'shinL', 'legR', 'shinR', 'hips'];

export const HUMAN_DEAD = {
  hips: [-1.45, 0, 0.08], spine: [-0.08, 0.1, 0], head: [-0.25, 0.4, 0],
  armL: [0.2, 0, 1.2], foreL: [-0.4, 0, 0], armR: [0.3, 0, -1.0], foreR: [-0.7, 0, 0],
  legL: [-0.1, 0, 0.22], shinL: [0.25, 0, 0], legR: [0.05, 0, -0.14], shinR: [0.1, 0, 0],
};

export class Humanoid extends RigModel {
  // body: buildHumanBody 결과(공유 캐시), cfg: { scale, stance(overrides), gait, runOver(overrides), deadOver, glowGeometry }
  constructor(body, cfg = {}) {
    super({ rig: body.rig, geometry: body.geometry, glowGeometry: cfg.glowGeometry || body.glowGeometry || null, scale: cfg.scale || 1, height: body.height });
    const rig = this.rig;
    this.dims = body.dims;
    this.I = rig.index;
    this.gait = { f0: 7.5, f1: 15, leg: 0.8, knee: 1.25, arm: 0.75, armL: 1, armR: 1, lean: 0.2, look: 1, ...cfg.gait };
    this.stance = makePose(rig, null, cfg.stance || {});
    this.runPose = makePose(rig, null, {
      spine: [this.gait.lean, 0, 0], head: [-this.gait.lean * 0.5, 0, 0],
      foreL: [-1.05, 0, 0], foreR: [-1.05, 0, 0], armL: [0, 0, 0.1], armR: [0, 0, -0.1],
      ...(cfg.runOver || {}),
    });
    this.legMask = makeMask(rig, LEG_BONES);
    this.rollBone = rig.index.hips;
    const hipY = this.dims.hipY;
    this.deadPose = makePose(rig, null, { ...HUMAN_DEAD, root: [0, -(hipY - 0.15), -0.25], ...(cfg.deadOver || {}) });
    this.L1 = this.dims.thigh;
    this.L2 = this.dims.shin;
  }

  locomotion(P, t, m, dt) {
    const I = this.I, g = this.gait, S = this.stance;
    P.set(S);
    const br = Math.sin(t * 1.7);
    const iw = 1 - m;
    P[I.spine * 3] += 0.022 * br * iw;
    P[I.head * 3] -= 0.015 * br * iw;
    P[I.head * 3 + 1] += 0.14 * Math.sin(t * 0.43 + this.phase) * iw * g.look;
    P[I.armL * 3 + 2] += 0.025 * br * iw;
    P[I.armR * 3 + 2] -= 0.025 * br * iw;
    P[I.foreL * 3] -= 0.03 * br * iw;
    P[I.foreR * 3] -= 0.03 * br * iw;
    if (m < 0.005) return;

    this.phase += dt * (g.f0 + (g.f1 - g.f0) * m);
    const ph = this.phase, s = Math.sin(ph), c = Math.cos(ph);
    const R = this.runPose;
    const n3 = this.rig.count * 3;
    for (let i = 0; i < n3; i++) P[i] += (R[i] - P[i]) * m;
    const A = g.leg * m, K = g.knee * m, Bm = g.arm * m;
    P[I.legL * 3] += -A * s - 0.1 * m;
    P[I.shinL * 3] += 0.22 * m + K * Math.max(0, c);
    P[I.legR * 3] += A * s - 0.1 * m;
    P[I.shinR * 3] += 0.22 * m + K * Math.max(0, -c);
    P[I.armL * 3] += Bm * s * g.armL;
    P[I.armR * 3] += -Bm * s * g.armR;
    P[I.spine * 3 + 1] += 0.13 * s * m;
    P[I.hips * 3 + 1] += -0.09 * s * m;
    P[I.hips * 3 + 2] += 0.035 * c * m;
    P[this.rig.PY] += 0.035 * Math.abs(c) * m;
  }

  groundOffset(P) {
    const I = this.I, L1 = this.L1, L2 = this.L2;
    const a1 = P[I.legL * 3], b1 = P[I.shinL * 3], a2 = P[I.legR * 3], b2 = P[I.shinR * 3];
    const e1 = L1 * Math.cos(a1) * Math.cos(P[I.legL * 3 + 2]) + L2 * Math.cos(a1 + b1);
    const e2 = L1 * Math.cos(a2) * Math.cos(P[I.legR * 3 + 2]) + L2 * Math.cos(a2 + b2);
    return Math.max(e1, e2) - (L1 + L2);
  }
}

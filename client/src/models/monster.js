// 몬스터 모델. createMonster(monsterId) → Model (util.js RigModel 인터페이스)
//   동작: 'windup'(예고 자세로 들어가 strike 까지 유지) → 'strike'(내려치기/물기/돌진) · 'hit'
//   play(name, dur, { attack: 공격 번호 }) — 공격 모양(arc/circle/rect/proj)에 따라 자세가 달라진다.
//   look.arch: 'biped'(도깨비·장승귀·석상 병사) | 'quad'(멧돼지·늑대·여우·호랑이) | 'serpent'(이무기)
import * as THREE from 'three';
import { MONSTERS } from '@shared/monsters.js';
import { Builder, makeRig, RigModel, makeMask, makePose, compileAction, shade as shadeRaw, mix, TAU } from './util.js';
import { humanDims, humanRigDef, buildHumanBody, Humanoid } from './humanoid.js';

const PI = Math.PI;
const SIDES = [['L', 1], ['R', -1]];
const IVORY = '#f1ead6';
// 어두운 몸 색이 새까맣게 뭉개지지 않도록 바닥을 둔 shade
const shade = (c, k) => shadeRaw(c, k, 0.5);

// ------------------------------------------------------------------ 지오메트리 도우미
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3();
const _q = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0);
const _c0 = new THREE.Color(), _c1 = new THREE.Color();

function tubeGeo(p0, p1, r0, r1, seg = 6, open = false) {
  _a.set(p0[0], p0[1], p0[2]); _b.set(p1[0], p1[1], p1[2]);
  const len = _a.distanceTo(_b);
  const g = new THREE.CylinderGeometry(r1, r0, len, seg, 1, open);
  _q.setFromUnitVectors(_up, _d.copy(_b).sub(_a).normalize());
  g.applyQuaternion(_q);
  g.translate((_a.x + _b.x) / 2, (_a.y + _b.y) / 2, (_a.z + _b.z) / 2);
  return g;
}
// dir 방향으로 솟은 뿔/가시(밑면 중심이 base)
function spikeGeo(r, h, seg, dir, base) {
  const g = new THREE.ConeGeometry(r, h, seg);
  g.translate(0, h / 2, 0);
  _q.setFromUnitVectors(_up, _d.set(dir[0], dir[1], dir[2]).normalize());
  g.applyQuaternion(_q);
  g.translate(base[0], base[1], base[2]);
  return g;
}
// p0 → p1 방향으로 c0 → c1 그라데이션
function gradAlong(geo, p0, p1, c0, c1) {
  const pos = geo.attributes.position, n = pos.count;
  const arr = new Float32Array(n * 3);
  _a.set(p0[0], p0[1], p0[2]); _d.set(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]);
  const l2 = _d.lengthSq() || 1;
  _c0.set(c0); _c1.set(c1);
  for (let i = 0; i < n; i++) {
    _b.fromBufferAttribute(pos, i).sub(_a);
    let t = _b.dot(_d) / l2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    arr[i * 3] = _c0.r + (_c1.r - _c0.r) * t; arr[i * 3 + 1] = _c0.g + (_c1.g - _c0.g) * t; arr[i * 3 + 2] = _c0.b + (_c1.b - _c0.b) * t;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}
// 축 p0→p1 둘레에서 nrm 쪽(배)은 cBelly, 반대쪽(등)은 cBack
function bellyPaint(geo, p0, p1, nrm, cBelly, cBack) {
  const pos = geo.attributes.position, n = pos.count;
  const arr = new Float32Array(n * 3);
  _a.set(p0[0], p0[1], p0[2]); _d.set(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]).normalize();
  const nx = nrm[0], ny = nrm[1], nz = nrm[2];
  _c0.set(cBelly); _c1.set(cBack);
  for (let i = 0; i < n; i++) {
    _b.fromBufferAttribute(pos, i).sub(_a);
    const k = _b.dot(_d);
    _b.addScaledVector(_d, -k);
    const len = _b.length() || 1;
    const t = (_b.x * nx + _b.y * ny + _b.z * nz) / len;
    const c = t > 0.45 ? _c0 : _c1;
    arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

// Z 축을 따라 고리(ring)를 이어 만든 몸통/머리. rings: [{ z, rx, ry, y, top, bottom }]
// 단면은 위·아래가 평평한 seg 각형. 아래쪽 정점은 bottom(배) 색, 나머지는 top 색.
function ringXY(r, j, seg, k, out) {
  const th = ((j + 0.5) / seg) * TAU;
  out[0] = Math.sin(th) * r.rx * k;
  out[1] = (r.y || 0) - Math.cos(th) * r.ry * k;
  return out;
}
function zLathe(rings, o) {
  const seg = o.seg || 8;
  const pos = [], col = [], idx = [];
  const p = [0, 0];
  for (const r of rings) {
    _c0.set(r.top || o.top); _c1.set(r.bottom || o.bottom || r.top || o.top);
    for (let j = 0; j < seg; j++) {
      ringXY(r, j, seg, 1, p);
      pos.push(p[0], p[1], r.z);
      const c = Math.cos(((j + 0.5) / seg) * TAU) > 0.6 ? _c1 : _c0;
      col.push(c.r, c.g, c.b);
    }
  }
  const n = rings.length;
  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < seg; j++) {
      const a = i * seg + j, b = i * seg + ((j + 1) % seg), c = (i + 1) * seg + j, d = (i + 1) * seg + ((j + 1) % seg);
      idx.push(a, b, c, b, d, c);
    }
  }
  if (o.capA !== false) {
    const r = rings[0], ci = pos.length / 3;
    _c0.set(r.cap || r.top || o.top);
    pos.push(0, r.y || 0, r.z); col.push(_c0.r, _c0.g, _c0.b);
    for (let j = 0; j < seg; j++) idx.push(ci, (j + 1) % seg, j);
  }
  if (o.capB !== false) {
    const r = rings[n - 1], ci = pos.length / 3, base = (n - 1) * seg;
    _c0.set(r.cap || r.top || o.top);
    pos.push(0, r.y || 0, r.z); col.push(_c0.r, _c0.g, _c0.b);
    for (let j = 0; j < seg; j++) idx.push(ci, base + j, base + ((j + 1) % seg));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
function profileAt(rings, z) {
  let i = 0;
  while (i < rings.length - 2 && rings[i + 1].z < z) i++;
  const a = rings[i], b = rings[i + 1];
  let t = (z - a.z) / (b.z - a.z || 1);
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return { z, rx: a.rx + (b.rx - a.rx) * t, ry: a.ry + (b.ry - a.ry) * t, y: (a.y || 0) + ((b.y || 0) - (a.y || 0)) * t };
}
// 몸통을 감싸는 줄무늬(등 쪽 j0..j1 정점 사이). 양 끝은 뾰족하게 모은다.
function stripeGeo(rings, z, w, j0, j1, color, seg = 8, k = 1.045) {
  const A = profileAt(rings, z - w / 2), Bq = profileAt(rings, z + w / 2), M = profileAt(rings, z);
  const pos = [], idx = [];
  const p = [0, 0];
  for (let j = j0; j <= j1; j++) {
    const tip = j === j0 || j === j1;
    for (const r of [A, Bq]) {
      const rr = tip ? M : r;
      ringXY(rr, j, seg, k, p);
      pos.push(p[0], p[1], rr.z);
    }
  }
  for (let m = 0; m < j1 - j0; m++) {
    const a = m * 2, c = m * 2 + 1, b = m * 2 + 2, d = m * 2 + 3;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  _c0.set(color);
  const col = new Float32Array((pos.length / 3) * 3);
  for (let i = 0; i < col.length; i += 3) { col[i] = _c0.r; col[i + 1] = _c0.g; col[i + 2] = _c0.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

// ------------------------------------------------------------------ 공격 동작 공통
function attackKind(a) {
  if (!a) return 'arc';
  if (a.shape === 'circle') return a.leap ? 'leap' : 'circle';
  if (a.shape === 'rect') return a.charge ? 'charge' : 'thrust';
  if (a.shape === 'proj') return 'proj';
  return 'arc';
}
// 예고 자세: 0.5 지점까지 들어가서 유지(떨림 추가)
function windupDef(W, extra) {
  return { hold: true, keys: [[0.5, W, 'out'], [1, W]], fn: shakeFn, ...extra };
}
function strikeDef(W, S1, S2, extra) {
  return { keys: [[0, W], [0.38, S1, 'in'], [0.8, S2 || S1, 'out']], ...extra };
}
// 제자리 한 바퀴 휘두르기
function spinStrikeDef(W, S) {
  return { keys: [[0, { ...W, spin: 0 }], [0.8, { ...S, spin: TAU }, 'io'], [1, { spin: TAU }]] };
}
function shakeFn(Q, u, t, m) {
  const list = m.proto.shake;
  if (!list) return;
  const k = Math.sin(t * 42) * 0.022 * Math.min(1, u * 1.6);
  for (let i = 0; i < list.length; i++) Q[list[i] * 3 + 2] += (i & 1 ? -k : k);
}

function resolveMonsterAction(model, name, opts) {
  const p = model.proto;
  let key = name;
  if (name === 'windup' || name === 'strike') {
    let kind = model._atkKind || p.kinds[0] || 'arc';
    const ai = opts ? opts.attack : null;
    if (ai != null && p.kinds[ai]) kind = p.kinds[ai];
    else if (name === 'windup') kind = p.kinds[0] || 'arc';
    model._atkKind = kind;
    key = name + ':' + kind;
  }
  let a = p.compiled.get(key);
  if (a === undefined) {
    const D = p.defs;
    const base = key.split(':')[0];
    const def = D[key] || D[base + ':arc'] || D[base] || D['strike:arc'];
    a = def ? compileAction(model.rig, model.stance, def) : null;
    p.compiled.set(key, a);
  }
  return a;
}

// ================================================================== 두 발: 도깨비
const GOBLIN_VARIANTS = {
  imp: {
    dims: { thigh: 0.24, shin: 0.26, hipW: 0.11, spineY: 0.08, torso: 0.32, neck: 0.02, shoulderW: 0.22, upperArm: 0.25, foreArm: 0.25, headR: 0.27 },
    torsoTop: 0.2, torsoBot: 0.19, leg: 0.9, arm: 0.9, hornH: 0.95, belt: '#4a3220',
    club: { len: 0.62, r0: 0.03, r1: 0.075 },
    stance: {
      spine: [0.28, 0, 0], head: [-0.22, 0, 0], legL: [-0.42, 0, 0.12], shinL: [0.8, 0, 0], legR: [-0.42, 0, -0.12], shinR: [0.8, 0, 0],
      armL: [-0.15, 0, 0.28], foreL: [-0.55, 0, 0], armR: [-0.35, 0, -0.22], foreR: [-1.0, 0, 0], handR: [0.25, 0, 0],
    },
    gait: { f0: 9, f1: 15, leg: 0.8, knee: 1.2, arm: 0.6, armR: 0.25, lean: 0.3 },
    runOver: { armR: [-0.3, 0, -0.25], foreR: [-1.3, 0, 0], foreL: [-0.9, 0, 0] },
  },
  dokkaebi: {
    dims: { thigh: 0.3, shin: 0.32, hipW: 0.14, spineY: 0.1, torso: 0.42, neck: 0.02, shoulderW: 0.33, upperArm: 0.31, foreArm: 0.31, headR: 0.27 },
    torsoTop: 0.31, torsoBot: 0.25, leg: 1.15, arm: 1.25, hornH: 0.85, belt: '#2a2018', bracelet: '#d9b24a', hair: '#2a1e1a',
    club: { len: 0.95, r0: 0.04, r1: 0.105, spikes: true },
    stance: {
      spine: [0.2, 0, 0], head: [-0.15, 0, 0], legL: [-0.3, 0, 0.14], shinL: [0.58, 0, 0], legR: [-0.3, 0, -0.14], shinR: [0.58, 0, 0],
      armL: [-0.1, 0, 0.32], foreL: [-0.45, 0, 0], armR: [-0.5, 0, -0.32], foreR: [-1.9, 0, 0],
    },
    gait: { f0: 7, f1: 12, leg: 0.7, knee: 1.1, arm: 0.55, armR: 0.12, lean: 0.24 },
    runOver: { armR: [-0.5, 0, -0.32], foreR: [-1.9, 0, 0], foreL: [-0.8, 0, 0] },
  },
};
GOBLIN_VARIANTS.boss = {
  ...GOBLIN_VARIANTS.dokkaebi,
  torsoTop: 0.34, hornH: 1.2, belt: '#d9b24a', necklace: '#d9b24a',
  club: { len: 1.15, r0: 0.045, r1: 0.13, spikes: true, bands: '#d9b24a' },
};

function addClub(B, c, wood) {
  const o = { bone: 'handR', pos: [0, -0.045, 0] };
  B.rod(c.r0, c.r1, -0.14, c.len, 6, wood, { ...o, color2: shade(wood, 0.06), axis: 2 });
  B.ball(c.r1 * 1.02, shade(wood, 0.04), { bone: 'handR', pos: [0, -0.045, c.len], scale: [1, 1, 0.6] }, 0);
  B.rod(c.r0 * 1.35, c.r0 * 1.35, -0.17, -0.13, 6, shade(wood, -0.1), o);
  if (c.spikes) {
    const iron = c.bands || '#6f757d';
    for (const f of [0.5, 0.82]) {
      const z = c.len * f, r = c.r0 + (c.r1 - c.r0) * ((z + 0.14) / (c.len + 0.14));
      B.rod(r * 1.06, r * 1.06, z - 0.03, z + 0.03, 6, iron, o);
      for (let k = 0; k < 4; k++) {
        const g = new THREE.ConeGeometry(r * 0.42, r * 0.95, 4);
        g.translate(0, r * 1.0 + r * 0.4, 0);
        B.add(g, '#c9ccd2', { bone: 'handR', rot: [0, 0, (k * PI) / 2 + (f > 0.6 ? PI / 4 : 0)], pos: [0, -0.045, z] });
      }
    }
  }
}

function buildGoblin(look, v) {
  const d = humanDims(v.dims);
  const rig = makeRig(humanRigDef(d));
  const B = new Builder(rig), G = new Builder(rig);
  const skin = look.skin, dark = shade(skin, -0.1), lite = shade(skin, 0.08), cloth = look.cloth;
  const hr = d.headR, tb = v.torsoBot, tt = v.torsoTop;
  const hornC = '#efe2c0', hornTip = '#b89a62';

  // 다리와 발
  for (const [L] of SIDES) {
    B.limb(0.115 * v.leg, 0.095 * v.leg, d.thigh + 0.02, 6, skin, { bone: 'leg' + L });
    B.limb(0.092 * v.leg, 0.075 * v.leg, d.shin - 0.05, 6, skin, { bone: 'shin' + L });
    B.box(0.15 * v.leg, 0.085, 0.27 * v.leg, dark, { bone: 'shin' + L, pos: [0, -(d.shin - 0.043), 0.06] });
  }
  // 허리 가리개(범 가죽 느낌의 앞자락)와 허리띠
  B.cyl(tb * 1.04, tb * 0.9, 0.16, 8, cloth, { bone: 'hips', rot: [0, PI / 8, 0], pos: [0, 0.02, 0], scale: [1, 1, 0.86] });
  B.cyl(tb * 1.1, tb * 1.36, 0.3, 8, shade(cloth, -0.05), { bone: 'hips', rot: [0, PI / 8, 0], pos: [0, -0.1, 0], scale: [1, 1, 0.9], color2: cloth });
  B.box(tb * 1.0, 0.3, 0.03, '#d9a441', { bone: 'hips', rot: [-0.14, 0, 0], pos: [0, -0.1, tb * 1.1] });
  for (const [y, w, r] of [[-0.02, 0.7, 0.2], [-0.1, 0.8, -0.25], [-0.19, 0.6, 0.2]]) {
    B.box(tb * w, 0.03, 0.012, '#2a1a12', { bone: 'hips', rot: [-0.14, 0, r], pos: [0, y, tb * 1.1 + 0.022 + (-y - 0.1) * 0.14] });
  }
  B.cyl(tb * 1.12, tb * 1.12, 0.065, 8, v.belt, { bone: 'spine', rot: [0, PI / 8, 0], pos: [0, 0.0, 0], scale: [1, 1, 0.9] });

  // 몸통과 배
  const th = d.torso + 0.04;
  B.cyl(tt, tb, th, 8, dark, { bone: 'spine', rot: [0, PI / 8, 0], pos: [0, th / 2 - 0.01, 0], scale: [1, 1, 0.8], color2: skin });
  B.ball(tb * 0.98, lite, { bone: 'spine', pos: [0, 0.11, 0.07], scale: [1, 0.92, 0.9] }, 1);
  if (v.necklace) B.cyl(tt * 0.7, tt * 0.86, 0.05, 8, v.necklace, { bone: 'spine', pos: [0, th - 0.05, 0.02], rot: [0.25, PI / 8, 0], scale: [1, 1, 0.85], open: true });

  // 팔과 주먹
  for (const [L] of SIDES) {
    const aw = v.arm;
    B.ball(0.105 * aw, skin, { bone: 'arm' + L, pos: [0, -0.01, 0] }, 0);
    B.limb(0.085 * aw, 0.075 * aw, d.upperArm, 6, skin, { bone: 'arm' + L });
    B.limb(0.075 * aw, 0.092 * aw, d.foreArm, 6, skin, { bone: 'fore' + L });
    if (v.bracelet) B.cyl(0.1 * aw, 0.1 * aw, 0.05, 6, v.bracelet, { bone: 'fore' + L, pos: [0, -d.foreArm + 0.07, 0] });
    B.box(0.125 * aw, 0.13 * aw, 0.13 * aw, dark, { bone: 'hand' + L, pos: [0, -0.045, 0] });
  }

  // 머리: 큰 머리통, 넓은 턱, 송곳니, 뾰족 귀, 뿔
  const bone = 'head';
  B.ball(hr, skin, { bone, pos: [0, hr * 0.88, 0], scale: [1.08, 0.95, 1] }, 1);
  B.box(hr * 1.5, hr * 0.62, hr * 1.25, skin, { bone, pos: [0, hr * 0.3, hr * 0.2] });
  B.box(hr * 1.1, hr * 0.17, 0.04, '#3a1414', { bone, pos: [0, hr * 0.4, hr * 0.815] });
  for (const sx of [1, -1]) {
    B.cone(hr * 0.1, hr * 0.42, 4, IVORY, { bone, pos: [sx * hr * 0.4, hr * 0.56, hr * 0.86] });
    B.cone(hr * 0.2, hr * 0.8, 4, skin, { bone, rot: [0, 0, -sx * 1.15], pos: [sx * hr * 1.28, hr * 1.0, 0], color2: dark, axis: 0 });
    B.box(hr * 0.56, hr * 0.15, hr * 0.2, shade(skin, -0.22), { bone, rot: [0, 0, sx * 0.36], pos: [sx * hr * 0.42, hr * 1.25, hr * 0.84] });
    G.box(hr * 0.34, hr * 0.27, 0.03, look.eyes, { bone, pos: [sx * hr * 0.42, hr * 1.02, hr * 0.935] });
    G.box(hr * 0.1, hr * 0.2, 0.012, '#1a0f08', { bone, pos: [sx * hr * 0.37, hr * 1.02, hr * 0.935 + 0.02] });
  }
  B.ball(hr * 0.23, dark, { bone, pos: [0, hr * 0.8, hr * 1.0] }, 0);
  if (look.horns === 1) {
    B.cone(hr * 0.22, hr * v.hornH, 5, hornC, { bone, rot: [0.22, 0, 0], pos: [0, hr * 1.78 + hr * v.hornH * 0.45, hr * 0.32], color2: hornTip });
    B.ball(hr * 0.36, '#3a2a1e', { bone, pos: [0, hr * 1.62, -hr * 0.45], scale: [1.3, 0.7, 1] }, 0);
  } else if (look.horns >= 2) {
    for (const sx of [1, -1]) {
      B.cone(hr * 0.2, hr * v.hornH, 5, hornC, { bone, rot: [0.15, 0, -sx * 0.38], pos: [sx * (hr * 0.52 + hr * v.hornH * 0.17), hr * 1.6 + hr * v.hornH * 0.45, hr * 0.25], color2: hornTip });
    }
  }
  const hair = look.mane || v.hair;
  if (hair) {
    B.ball(hr * 0.85, hair, { bone, pos: [0, hr * 1.42, -hr * 0.38], scale: [1.2, 0.75, 1.1] }, 0);
    const n = look.mane ? 7 : 4;
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n - 0.5) * (look.mane ? 3.6 : 2.4);
      const dir = [Math.sin(a) * 0.9, look.mane ? -0.35 : 0.1, -Math.cos(a) * 0.9 - 0.2];
      B.add(spikeGeo(hr * 0.3, hr * (look.mane ? 1.25 : 0.8), 4, dir, [Math.sin(a) * hr * 0.75, hr * 1.2, -Math.cos(a) * hr * 0.6 - hr * 0.2]), hair, { bone });
    }
    if (look.mane) {
      // 등 갈기
      for (let i = 0; i < 3; i++) B.add(spikeGeo(0.12, 0.32, 4, [0, -0.2, -1], [0, th * (0.9 - i * 0.25), -tt * 0.6]), hair, { bone: 'spine' });
      for (const sx of [1, -1]) B.ball(0.15, hair, { bone: 'spine', pos: [sx * tt * 0.92, th - 0.02, -0.03], scale: [1.1, 0.7, 1.1] }, 0);
    }
  }

  if (look.weapon) addClub(B, v.club, '#7a5230');

  const geometry = B.build();
  return { rig, dims: d, geometry, glowGeometry: G.build(), height: geometry.boundingBox.max.y };
}

// ================================================================== 두 발: 장승귀(걸어 다니는 장승)
function buildTotem(look) {
  const d = humanDims({ thigh: 0.17, shin: 0.19, hipW: 0.13, spineY: 0.06, torso: 0.84, neck: 0.02, shoulderW: 0.31, upperArm: 0.3, foreArm: 0.3, headR: 0.27 });
  const rig = makeRig(humanRigDef(d));
  const B = new Builder(rig), G = new Builder(rig);
  const wood = look.skin, dark = look.cloth, paper = '#e8dfc8', ink = '#1c1814';

  // 뿌리 같은 짧은 다리
  for (const [L] of SIDES) {
    B.limb(0.115, 0.1, d.thigh + 0.02, 6, dark, { bone: 'leg' + L });
    B.limb(0.1, 0.125, d.shin - 0.03, 6, dark, { bone: 'shin' + L });
    B.box(0.21, 0.075, 0.3, shade(dark, -0.05), { bone: 'shin' + L, pos: [0, -(d.shin - 0.038), 0.05] });
  }
  B.cyl(0.275, 0.25, 0.2, 8, shade(wood, -0.07), { bone: 'hips', pos: [0, 0.02, 0] });

  // 기둥 몸통: 앞면에 글씨 판
  const th = d.torso + 0.06;
  B.cyl(0.255, 0.275, th, 8, shade(wood, -0.04), { bone: 'spine', rot: [0, PI / 8, 0], pos: [0, th / 2 - 0.03, 0], color2: shade(wood, 0.05) });
  B.box(0.19, 0.56, 0.02, paper, { bone: 'spine', pos: [0, 0.36, 0.25] });
  const glyph = [[0.12, 0.03, 0, 0.58], [0.03, 0.1, 0, 0.52], [0.13, 0.025, 0, 0.44], [0.1, 0.07, 0, 0.36], [0.03, 0.1, -0.04, 0.26], [0.03, 0.1, 0.04, 0.26], [0.13, 0.03, 0, 0.18], [0.08, 0.05, 0, 0.12]];
  for (const [w, h, x, y] of glyph) B.box(w, h, 0.012, ink, { bone: 'spine', pos: [x, y, 0.262] });
  // 금줄(새끼줄)과 붉은·흰 천
  B.cyl(0.275, 0.275, 0.05, 8, '#c8a85a', { bone: 'spine', rot: [0.06, PI / 8, 0], pos: [0, 0.72, 0] });
  for (const [x, c, h] of [[-0.16, '#c0392b', 0.2], [0.17, paper, 0.16], [-0.06, paper, 0.12], [0.09, '#c0392b', 0.14]]) {
    const z = Math.sqrt(Math.max(0.01, 0.275 * 0.275 - x * x)) * 0.93;
    B.box(0.04, h, 0.012, c, { bone: 'spine', pos: [x, 0.7 - h / 2, z + 0.012] });
  }

  // 얼굴 기둥: 퉁방울눈, 긴 코, 이빨 드러낸 입, 관모
  const bone = 'head';
  B.cyl(0.3, 0.265, 0.62, 8, wood, { bone, rot: [0, PI / 8, 0], pos: [0, 0.29, 0], color2: shade(wood, 0.06) });
  B.box(0.54, 0.08, 0.14, dark, { bone, rot: [0.3, 0, 0], pos: [0, 0.455, 0.23] });
  for (const sx of [1, -1]) {
    B.cyl(0.09, 0.09, 0.06, 6, paper, { bone, rot: [PI / 2, 0, 0], pos: [sx * 0.125, 0.34, 0.262] });
    G.box(0.075, 0.075, 0.03, look.eyes, { bone, pos: [sx * 0.125, 0.335, 0.295] });
    G.box(0.03, 0.05, 0.012, ink, { bone, pos: [sx * 0.115, 0.335, 0.312] });
  }
  B.box(0.085, 0.22, 0.11, shade(wood, 0.07), { bone, rot: [-0.16, 0, 0], pos: [0, 0.235, 0.285] });
  B.box(0.36, 0.11, 0.04, '#2a1612', { bone, pos: [0, 0.075, 0.262] });
  for (let i = 0; i < 5; i++) B.box(0.05, 0.055, 0.03, IVORY, { bone, pos: [(i - 2) * 0.068, i % 2 ? 0.055 : 0.1, 0.278] });
  B.box(0.72, 0.05, 0.5, dark, { bone, pos: [0, 0.625, 0] });
  B.cyl(0.2, 0.25, 0.2, 6, shade(dark, -0.05), { bone, pos: [0, 0.75, 0] });
  for (const sx of [1, -1]) B.box(0.26, 0.04, 0.16, dark, { bone, rot: [0, 0, sx * 0.5], pos: [sx * 0.43, 0.7, -0.1] });

  // 나뭇가지 팔
  for (const [L, sx] of SIDES) {
    B.ball(0.11, dark, { bone: 'arm' + L }, 0);
    B.limb(0.08, 0.068, d.upperArm, 6, wood, { bone: 'arm' + L });
    B.limb(0.07, 0.09, d.foreArm, 6, wood, { bone: 'fore' + L });
    B.box(0.16, 0.16, 0.16, dark, { bone: 'hand' + L, pos: [0, -0.05, 0] });
    for (const k of [-1, 0, 1]) B.add(spikeGeo(0.025, 0.14, 4, [k * 0.4, -1, 0.25], [k * 0.05, -0.12, 0.03]), wood, { bone: 'hand' + L });
    B.add(spikeGeo(0.028, 0.2, 4, [sx * 0.8, 0.5, -0.2], [sx * 0.05, -0.12, 0]), wood, { bone: 'arm' + L });
  }

  const geometry = B.build();
  return { rig, dims: d, geometry, glowGeometry: G.build(), height: geometry.boundingBox.max.y };
}

// ================================================================== 두 발: 석상 병사
function buildStatue(look) {
  const stone = look.skin, cloth = look.cloth, moss = '#5f8a4e';
  return buildHumanBody({
    dims: { shoulderW: 0.235 },
    skin: stone, hair: stone, eyes: '#1d2422', coat: cloth, coat2: shade(cloth, 0.07), coatLen: 0.46, coatFlare: 0.31, hem: shade(cloth, -0.1),
    trim: shade(stone, 0.1), sash: shade(cloth, -0.14), sashKnot: false, pants: shade(stone, -0.06), legWrap: cloth, boots: shade(cloth, -0.16),
    sleeve: 'bracer', bracer: shade(cloth, -0.1), gloves: stone, torsoW: 1.18, armW: 1.22, hairStyle: 'bald',
    hat: 'helmet', hatColor: shade(cloth, -0.04), hatAccent: shade(stone, 0.12), plume: '#4f8a7c', brow: shade(cloth, -0.2),
    extras(B, d) {
      const th = d.torso + 0.03;
      // 견갑, 흉갑, 허리 갑옷 조각
      for (const [L, sx] of SIDES) {
        B.ball(0.14, shade(cloth, -0.06), { bone: 'arm' + L, pos: [sx * 0.02, 0.03, 0], scale: [1.1, 0.7, 1.15] }, 0);
        B.box(0.13, 0.2, 0.03, shade(cloth, -0.08), { bone: 'hips', rot: [-0.2, 0, 0], pos: [sx * 0.1, -0.1, 0.2] });
      }
      B.box(0.3, 0.24, 0.04, shade(stone, 0.05), { bone: 'spine', pos: [0, th * 0.55, 0.165] });
      B.box(0.1, 0.1, 0.02, shade(cloth, -0.15), { bone: 'spine', rot: [0, 0, PI / 4], pos: [0, th * 0.57, 0.19] });
      // 이끼
      B.ball(0.09, moss, { bone: 'armL', pos: [0.04, 0.09, -0.02], scale: [1.2, 0.5, 1.1] }, 0);
      B.ball(0.08, moss, { bone: 'head', pos: [-0.1, 0.4, -0.06], scale: [1.2, 0.5, 1.1] }, 0);
      B.ball(0.07, moss, { bone: 'hips', pos: [-0.17, -0.2, 0.12], scale: [1, 0.6, 1] }, 0);
      // 창
      const o = { bone: 'handR', pos: [0, -0.045, 0] };
      const iron = shade(stone, -0.12);
      B.rod(0.027, 0.027, -0.95, 1.3, 5, iron, o);
      B.rod(0.05, 0.05, 1.26, 1.32, 6, shade(stone, 0.1), o);
      const blade = new THREE.ConeGeometry(0.085, 0.46, 4);
      blade.scale(1, 1, 0.32);
      B.add(blade, shade(stone, 0.16), { bone: 'handR', rot: [PI / 2, 0, 0], pos: [0, -0.045, 1.54] });
      B.rod(0.04, 0.02, -1.02, -0.94, 5, shade(stone, 0.1), o);
    },
    glow(G, d) {
      const hr = d.headR;
      for (const sx of [1, -1]) G.box(hr * 0.24, hr * 0.2, 0.02, look.eyes, { bone: 'head', pos: [sx * hr * 0.4, hr * 0.9, hr * 0.93 + 0.012] });
      G.box(0.05, 0.05, 0.012, look.eyes, { bone: 'spine', rot: [0, 0, PI / 4], pos: [0, (d.torso + 0.03) * 0.57, 0.202] });
      G.rod(0.032, 0.032, 1.16, 1.2, 5, look.eyes, { bone: 'handR', pos: [0, -0.045, 0] });
    },
  });
}

// ------------------------------------------------------------------ 두 발 몬스터 동작
const HP = {
  swingW: { spine: [0.05, -0.8, 0], head: [0, 0.55, 0], armR: [-1.35, -1.3, 0], foreR: [-0.9, 0, 0], handR: [1.2, 0, 0], armL: [-0.6, 0.2, 0.25], foreL: [-1.0, 0, 0], legL: [-0.35, 0, 0.1], shinL: [0.45, 0, 0], legR: [0.25, 0, -0.12], shinR: [0.4, 0, 0] },
  swingS1: { spine: [0.2, 0.6, 0], head: [0, -0.35, 0], armR: [-1.4, 0.75, 0], foreR: [-0.12, 0, 0], handR: [1.35, 0, 0], armL: [0.3, 0, 0.4], foreL: [-0.7, 0, 0], legL: [-0.5, 0, 0.1], shinL: [0.6, 0, 0], legR: [0.35, 0, -0.12], shinR: [0.25, 0, 0] },
  overW: { spine: [-0.3, 0, 0], head: [0.15, 0, 0], armR: [-2.9, 0, -0.15], foreR: [-0.9, 0, 0], handR: [0.9, 0, 0], armL: [-2.75, 0, 0.15], foreL: [-1.0, 0, 0], legL: [-0.2, 0, 0.1], shinL: [0.35, 0, 0], legR: [0.2, 0, -0.1], shinR: [0.4, 0, 0] },
  overS: { spine: [0.6, 0, 0], head: [-0.35, 0, 0], armR: [-0.85, 0.1, 0], foreR: [-0.1, 0, 0], handR: [1.45, 0, 0], armL: [-0.75, -0.1, 0.1], foreL: [-0.5, 0, 0], legL: [-0.8, 0, 0.1], shinL: [0.95, 0, 0], legR: [0.45, 0, -0.1], shinR: [0.4, 0, 0] },
  leapW: { spine: [0.6, 0, 0], head: [-0.4, 0, 0], armR: [0.4, 0, -0.25], foreR: [-0.6, 0, 0], handR: [0.9, 0, 0], armL: [0.4, 0, 0.25], foreL: [-0.5, 0, 0], legL: [-0.95, 0, 0.14], shinL: [1.7, 0, 0], legR: [-0.95, 0, -0.14], shinR: [1.7, 0, 0] },
  leapS: { spine: [0.78, 0, 0], head: [-0.5, 0, 0], armR: [-0.75, 0.1, 0], foreR: [-0.05, 0, 0], handR: [1.5, 0, 0], armL: [-0.7, -0.1, 0.05], foreL: [-0.3, 0, 0], legL: [-1.15, 0, 0.12], shinL: [1.75, 0, 0], legR: [0.2, 0, -0.12], shinR: [1.3, 0, 0] },
  thrustW: { spine: [0.1, -0.7, 0], head: [0, 0.6, 0], armR: [0.7, 0.6, -0.25], foreR: [-1.0, 0, 0], handR: [0.3, 0, 0], armL: [-1.2, 0.5, 0], foreL: [-0.4, 0, 0], legL: [-0.35, 0, 0.1], shinL: [0.5, 0, 0], legR: [0.3, 0, -0.1], shinR: [0.45, 0, 0], root: [0, 0, -0.12] },
  thrustS: { spine: [0.3, 0.45, 0], head: [-0.15, -0.4, 0], armR: [-1.45, -0.3, 0], foreR: [-0.08, 0, 0], handR: [1.5, 0, 0], armL: [0.5, 0, 0.3], foreL: [-0.6, 0, 0], legL: [-0.8, 0, 0.08], shinL: [0.95, 0, 0], legR: [0.5, 0, -0.08], shinR: [0.3, 0, 0], root: [0, 0, 0.3] },
  spinW: { spine: [0.15, -0.95, 0], head: [0, 0.6, 0], armL: [-0.3, 0, 1.2], foreL: [-0.3, 0, 0], armR: [0.3, 0, -1.2], foreR: [-0.3, 0, 0], legL: [-0.3, 0, 0.15], shinL: [0.6, 0, 0], legR: [-0.3, 0, -0.15], shinR: [0.6, 0, 0] },
  spinS: { spine: [0.1, 0.3, 0], armL: [0, 0, 1.45], foreL: [-0.1, 0, 0], armR: [0, 0, -1.45], foreR: [-0.1, 0, 0], legL: [-0.15, 0, 0.2], shinL: [0.3, 0, 0], legR: [-0.15, 0, -0.2], shinR: [0.3, 0, 0] },
  hit: { spine: [-0.3, 0.15, 0], head: [-0.35, 0, 0], armL: [-0.3, 0, 0.5], armR: [-0.3, 0, -0.5], root: [0, 0, -0.08] },
};
HP.swingS2 = { ...HP.swingS1, spine: [0.22, 0.9, 0], head: [0, -0.5, 0], armR: [-1.15, 1.15, 0], foreR: [-0.6, 0, 0] };

function bipedDefs(opt = {}) {
  const D = {
    'windup:arc': windupDef(HP.swingW),
    'strike:arc': strikeDef(HP.swingW, HP.swingS1, HP.swingS2),
    'windup:circle': windupDef(HP.overW),
    'strike:circle': strikeDef(HP.overW, HP.overS),
    'windup:leap': windupDef(HP.leapW),
    'strike:leap': strikeDef(HP.leapW, HP.leapS),
    'windup:thrust': windupDef(HP.thrustW),
    'strike:thrust': strikeDef(HP.thrustW, HP.thrustS),
    hit: { upper: true, keys: [[0.3, HP.hit, 'snap']] },
  };
  D['windup:charge'] = D['windup:thrust'];
  D['strike:charge'] = D['strike:thrust'];
  if (opt.spinCircle) {
    D['windup:circle'] = windupDef(HP.spinW);
    D['strike:circle'] = spinStrikeDef(HP.spinW, HP.spinS);
  }
  return D;
}

class BipedMonster extends Humanoid {
  constructor(proto) {
    super(proto.body, proto.cfg);
    this.proto = proto;
    this.waddle = proto.cfg.waddle || 0;
  }
  locomotion(P, t, m, dt) {
    super.locomotion(P, t, m, dt);
    if (this.waddle && m > 0.005) {
      const s = Math.sin(this.phase);
      P[this.I.hips * 3 + 2] += this.waddle * s * m;
      P[this.I.spine * 3 + 2] += this.waddle * 0.4 * s * m;
    }
  }
  resolveAction(name, opts) { return resolveMonsterAction(this, name, opts); }
}

function bipedProto(def, look) {
  let body, cfg, defs;
  const scale = look.scale || 1;
  if (look.totem) {
    body = buildTotem(look);
    cfg = {
      scale, waddle: 0.13,
      stance: { armL: [0.05, 0, 0.3], foreL: [-0.35, 0, 0], armR: [0.05, 0, -0.3], foreR: [-0.35, 0, 0], legL: [0, 0, 0.1], legR: [0, 0, -0.1] },
      gait: { f0: 5.5, f1: 9, leg: 0.5, knee: 0.6, arm: 0.3, lean: 0.06, look: 0.4 },
      runOver: { foreL: [-0.5, 0, 0], foreR: [-0.5, 0, 0] },
      deadOver: { root: [0, -(body.dims.hipY - 0.29), -0.2], legL: [0.2, 0, 0.2], legR: [0.2, 0, -0.2] },
    };
    defs = bipedDefs({ spinCircle: true });
  } else if (look.stone) {
    body = buildStatue(look);
    cfg = {
      scale, waddle: 0.04,
      stance: { armR: [-0.35, 0, -0.12], foreR: [-1.0, 0, 0], handR: [-0.22, 0, 0], armL: [0.03, 0, 0.1], foreL: [-0.2, 0, 0], legL: [0, 0, 0.05], legR: [0, 0, -0.05] },
      gait: { f0: 5.5, f1: 9.5, leg: 0.5, knee: 0.75, arm: 0.3, armR: 0, lean: 0.05, look: 0.2 },
      runOver: { armR: [-0.35, 0, -0.12], foreR: [-1.0, 0, 0], handR: [-0.22, 0, 0], foreL: [-0.4, 0, 0] },
    };
    defs = bipedDefs();
  } else {
    const v = def.boss || look.mane ? GOBLIN_VARIANTS.boss : look.bulky ? GOBLIN_VARIANTS.dokkaebi : GOBLIN_VARIANTS.imp;
    body = buildGoblin(look, v);
    cfg = { scale, stance: v.stance, gait: v.gait, runOver: v.runOver, waddle: look.bulky ? 0.06 : 0.03 };
    defs = bipedDefs();
  }
  const I = body.rig.index;
  return {
    body, cfg, defs, compiled: new Map(), kinds: (def.attacks || []).map(attackKind), shake: [I.spine, I.head],
    create() { return new BipedMonster(this); },
  };
}

// ================================================================== 네 발 짐승
const QUAD = {
  boar: {
    legU: 0.24, legD: 0.2, sw: 0.17, zF: 0.34, zB: -0.36, legR: [0.095, 0.07, 0.055], paw: [0.11, 0.07, 0.13], pawColor: '#241a14',
    rear: [{ z: -0.6, rx: 0.15, ry: 0.17, y: 0.04 }, { z: -0.47, rx: 0.3, ry: 0.32, y: 0.02 }, { z: -0.18, rx: 0.34, ry: 0.36 }, { z: 0.04, rx: 0.34, ry: 0.37 }],
    front: [{ z: -0.04, rx: 0.34, ry: 0.37 }, { z: 0.25, rx: 0.35, ry: 0.41, y: 0.03 }, { z: 0.48, rx: 0.3, ry: 0.35, y: 0.02 }, { z: 0.6, rx: 0.2, ry: 0.24 }],
    neckAt: [0.0, 0.55], headAt: [-0.02, 0.1], jawAt: [-0.13, 0.05], neckR: [0.26, 0.22],
    tailAt: [0.12, -0.58], f0: 7, f1: 13, swing: 0.5, knee: 0.9, tailSway: 0.35, tailF: 5,
    stance: { neck: [0.1, 0, 0] },
  },
  wolf: {
    legU: 0.34, legD: 0.34, sw: 0.12, zF: 0.36, zB: -0.38, legR: [0.085, 0.056, 0.044], paw: [0.095, 0.055, 0.14], haunch: 0.14, shoulder: 0.11,
    rear: [{ z: -0.6, rx: 0.09, ry: 0.11, y: 0.05 }, { z: -0.5, rx: 0.19, ry: 0.21, y: 0.02 }, { z: -0.2, rx: 0.2, ry: 0.21, y: 0.02 }, { z: 0.04, rx: 0.2, ry: 0.22 }],
    front: [{ z: -0.04, rx: 0.2, ry: 0.22 }, { z: 0.26, rx: 0.23, ry: 0.28, y: -0.02 }, { z: 0.5, rx: 0.2, ry: 0.25, y: 0.0 }, { z: 0.6, rx: 0.12, ry: 0.16, y: 0.05 }],
    neckAt: [0.12, 0.5], headAt: [0.2, 0.2], jawAt: [-0.095, 0.1], neckR: [0.17, 0.12],
    tailAt: [0.1, -0.58], f0: 7.5, f1: 13, swing: 0.55, knee: 1.0, tailSway: 0.22, tailF: 1.6,
    stance: { neck: [0.06, 0, 0], legF: [0.1, 0, 0], shinF: [-0.16, 0, 0], legB: [-0.28, 0, 0], shinB: [0.5, 0, 0] },
  },
  tiger: {
    legU: 0.38, legD: 0.34, sw: 0.17, zF: 0.46, zB: -0.5, legR: [0.105, 0.075, 0.062], paw: [0.15, 0.075, 0.2], haunch: 0.17, shoulder: 0.14,
    rear: [{ z: -0.78, rx: 0.13, ry: 0.15, y: 0.04 }, { z: -0.64, rx: 0.26, ry: 0.28 }, { z: -0.26, rx: 0.27, ry: 0.28, y: 0.01 }, { z: 0.04, rx: 0.26, ry: 0.28 }],
    front: [{ z: -0.04, rx: 0.26, ry: 0.28 }, { z: 0.32, rx: 0.3, ry: 0.34, y: -0.01 }, { z: 0.64, rx: 0.27, ry: 0.31, y: 0.01 }, { z: 0.78, rx: 0.17, ry: 0.21, y: 0.05 }],
    neckAt: [0.1, 0.68], headAt: [0.12, 0.2], jawAt: [-0.115, 0.06], neckR: [0.24, 0.19],
    tailAt: [0.08, -0.75], f0: 6.5, f1: 11.5, swing: 0.55, knee: 0.95, tailSway: 0.3, tailF: 1.4,
    stance: { neck: [0.08, 0, 0], legF: [0.08, 0, 0], shinF: [-0.12, 0, 0], legB: [-0.24, 0, 0], shinB: [0.42, 0, 0] },
  },
};
QUAD.fox = {
  ...QUAD.wolf,
  legU: 0.29, legD: 0.29, sw: 0.105, zF: 0.31, zB: -0.33, legR: [0.066, 0.045, 0.036], paw: [0.075, 0.05, 0.115], haunch: 0.115, shoulder: 0.09,
  rear: [{ z: -0.52, rx: 0.08, ry: 0.1, y: 0.04 }, { z: -0.43, rx: 0.16, ry: 0.18, y: 0.02 }, { z: -0.18, rx: 0.165, ry: 0.18, y: 0.02 }, { z: 0.04, rx: 0.165, ry: 0.185 }],
  front: [{ z: -0.04, rx: 0.165, ry: 0.185 }, { z: 0.22, rx: 0.19, ry: 0.23, y: -0.015 }, { z: 0.43, rx: 0.165, ry: 0.21 }, { z: 0.52, rx: 0.1, ry: 0.13, y: 0.04 }],
  neckAt: [0.1, 0.43], headAt: [0.19, 0.17], neckR: [0.14, 0.1], tailAt: [0.08, -0.5], tailSway: 0.16, tailF: 1.3,
  stance: { neck: [0.02, 0, 0], legF: [0.1, 0, 0], shinF: [-0.16, 0, 0], legB: [-0.28, 0, 0], shinB: [0.5, 0, 0] },
};

function headCanine(B, G, L, o) {
  const k = o.k || 1, body = L.body, belly = L.belly, dark = shade(body, -0.2), bone = 'head';
  const muzzle = o.muzzle || body;
  B.add(zLathe([
    { z: -0.14 * k, rx: 0.085 * k, ry: 0.095 * k },
    { z: -0.04 * k, rx: 0.15 * k, ry: 0.15 * k },
    { z: 0.08 * k, rx: 0.14 * k, ry: 0.135 * k, y: -0.005 * k },
    { z: 0.15 * k, rx: 0.075 * k, ry: 0.07 * k, y: -0.035 * k, top: muzzle },
    { z: 0.37 * k, rx: 0.05 * k, ry: 0.045 * k, y: -0.045 * k, top: muzzle },
  ], { top: body, bottom: belly }), null, { bone });
  B.box(0.052 * k, 0.04 * k, 0.04 * k, '#1a1414', { bone, pos: [0, -0.02 * k, 0.375 * k] });
  for (const sx of [1, -1]) {
    B.cone(0.06 * k * (o.earR || 1), o.earH * k, 4, body, { bone, rot: [-0.12, 0, -sx * 0.22], pos: [sx * 0.098 * k, (0.12 + o.earH / 2) * k, -0.04 * k], color2: o.earTip || dark });
    B.add(spikeGeo(0.055 * k, (o.cheek || 0.14) * k, 4, [sx, -0.55, -0.35], [sx * 0.1 * k, -0.03 * k, -0.02 * k]), belly, { bone });
    B.box(0.075 * k, 0.022 * k, 0.085 * k, dark, { bone, rot: [0, 0, sx * 0.42], pos: [sx * 0.108 * k, 0.1 * k, 0.085 * k] });
    G.box(0.04 * k, 0.042 * k, 0.055 * k, L.eyes, { bone, pos: [sx * 0.114 * k, 0.055 * k, 0.088 * k] });
    B.cone(0.014 * k, 0.055 * k, 4, IVORY, { bone, rot: [PI, 0, 0], pos: [sx * 0.035 * k, -0.11 * k, 0.31 * k] });
    B.cone(0.012 * k, 0.04 * k, 4, IVORY, { bone: 'jaw', pos: [sx * 0.03 * k, 0.02 * k, 0.2 * k] });
  }
  if (o.mark) B.box(0.03 * k, 0.012, 0.1 * k, o.mark, { bone, rot: [-0.1, 0, 0], pos: [0, 0.148 * k, 0.03 * k] });
  B.box(0.078 * k, 0.03 * k, 0.24 * k, belly, { bone: 'jaw', pos: [0, -0.012 * k, 0.12 * k] });
  B.box(0.06 * k, 0.01, 0.2 * k, '#8a2f3a', { bone: 'jaw', pos: [0, 0.005 * k, 0.12 * k] });
}

function headBoar(B, G, L) {
  const body = L.body, belly = L.belly, dark = shade(body, -0.14), bone = 'head';
  B.add(zLathe([
    { z: -0.14, rx: 0.17, ry: 0.19 },
    { z: 0.02, rx: 0.22, ry: 0.23 },
    { z: 0.2, rx: 0.16, ry: 0.165, y: -0.03 },
    { z: 0.46, rx: 0.095, ry: 0.09, y: -0.075, cap: '#a06a5c' },
  ], { top: body, bottom: belly }), null, { bone });
  B.cyl(0.1, 0.1, 0.035, 8, '#a06a5c', { bone, rot: [PI / 2, PI / 8, 0], pos: [0, -0.075, 0.465] });
  for (const sx of [1, -1]) {
    B.box(0.025, 0.035, 0.01, '#3a1e1a', { bone, pos: [sx * 0.035, -0.07, 0.485] });
    B.add(spikeGeo(0.032, 0.19, 5, [sx * 0.55, 1, 0.35], [sx * 0.085, -0.13, 0.3]), IVORY, { bone });
    B.add(spikeGeo(0.065, 0.15, 4, [sx * 0.8, 0.7, -0.3], [sx * 0.15, 0.14, -0.04]), dark, { bone });
    B.box(0.08, 0.025, 0.08, dark, { bone, rot: [0, 0.3 * sx, sx * 0.4], pos: [sx * 0.17, 0.115, 0.1] });
    G.box(0.035, 0.035, 0.04, L.eyes, { bone, pos: [sx * 0.185, 0.07, 0.1] });
  }
  B.prism([[-0.05, 0], [0.05, 0], [0, 0.11]], 0.26, dark, { bone, pos: [0, 0.2, -0.02] });
  B.box(0.14, 0.05, 0.3, belly, { bone: 'jaw', pos: [0, -0.02, 0.15] });
  B.box(0.11, 0.01, 0.26, '#8a2f3a', { bone: 'jaw', pos: [0, 0.008, 0.15] });
}

function headCat(B, G, L, o) {
  const body = L.body, belly = L.belly, dark = shade(body, -0.08), bone = 'head';
  const stripe = o.stripeColor;
  const SB = o.glowStripes ? G : B;
  B.add(zLathe([
    { z: -0.17, rx: 0.11, ry: 0.11 },
    { z: -0.07, rx: 0.2, ry: 0.19 },
    { z: 0.07, rx: 0.215, ry: 0.19 },
    { z: 0.15, rx: 0.135, ry: 0.115, y: -0.045, top: belly },
    { z: 0.29, rx: 0.105, ry: 0.085, y: -0.055, top: belly },
  ], { top: body, bottom: belly }), null, { bone });
  B.box(0.075, 0.045, 0.03, '#5a3a44', { bone, pos: [0, -0.015, 0.295] });
  for (const sx of [1, -1]) {
    B.cyl(0.068, 0.068, 0.035, 6, body, { bone, rot: [PI / 2, 0, 0], pos: [sx * 0.15, 0.2, -0.04] });
    B.cyl(0.04, 0.04, 0.01, 6, belly, { bone, rot: [PI / 2, 0, 0], pos: [sx * 0.15, 0.2, -0.02] });
    B.add(spikeGeo(0.075, 0.19, 4, [sx, -0.6, -0.25], [sx * 0.15, -0.05, 0.0]), belly, { bone });
    B.add(spikeGeo(0.06, 0.14, 4, [sx, -0.1, -0.4], [sx * 0.17, 0.03, -0.02]), body, { bone });
    B.box(0.1, 0.028, 0.08, dark, { bone, rot: [0, 0, sx * 0.45], pos: [sx * 0.105, 0.115, 0.13] });
    G.box(0.062, 0.045, 0.06, L.eyes, { bone, pos: [sx * 0.1, 0.06, 0.135] });
    G.box(0.015, 0.045, 0.012, '#0c0c10', { bone, pos: [sx * 0.095, 0.06, 0.17] });
    B.cone(0.022, o.fang, 4, IVORY, { bone, rot: [PI, 0, 0], pos: [sx * 0.062, -0.13 - o.fang / 2 + 0.01, 0.25] });
    B.cone(0.016, 0.05, 4, IVORY, { bone: 'jaw', pos: [sx * 0.045, 0.03, 0.19] });
    if (stripe) SB.box(0.02, 0.09, 0.03, stripe, { bone, rot: [0.3, 0, -sx * 0.5], pos: [sx * 0.19, 0.06, 0.0] });
  }
  if (stripe) {
    SB.box(0.15, 0.02, 0.03, stripe, { bone, pos: [0, 0.185, -0.05] });
    SB.box(0.2, 0.02, 0.03, stripe, { bone, pos: [0, 0.188, 0.0] });
    SB.box(0.13, 0.02, 0.03, stripe, { bone, pos: [0, 0.183, 0.05] });
    if (o.king) SB.box(0.03, 0.022, 0.13, stripe, { bone, pos: [0, 0.19, 0.0] });
  }
  B.box(0.16, 0.05, 0.22, belly, { bone: 'jaw', pos: [0, -0.015, 0.11] });
  B.box(0.12, 0.01, 0.18, '#8a2f3a', { bone: 'jaw', pos: [0, 0.012, 0.11] });
}

function norm3(v) { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }

function buildQuad(def, look) {
  const kind = look.tusks ? 'boar' : (look.stripes || look.tiger) ? 'tiger' : look.tails ? 'fox' : 'wolf';
  const s = QUAD[kind];
  const body = look.body, belly = look.belly || shade(body, 0.1);
  const nTails = look.tails || 1;
  const chains = nTails > 1 ? ['A', 'B', 'C'] : ['A'];
  const H = s.legU + s.legD + 0.04;
  const boss = !!def.boss;

  // 꼬리 정의: { chain, d1, l1, d2, l2, r:[밑,중간,끝] }
  const tails = [];
  if (kind === 'fox') {
    const spread = nTails > 3 ? 1.35 : 0.62, len = nTails > 3 ? 0.5 : 0.4;
    for (let i = 0; i < nTails; i++) {
      const f = nTails === 1 ? 0 : (i / (nTails - 1)) * 2 - 1;      // -1..1
      const phi = f * spread;
      const up = nTails > 3 ? 0.95 : 0.55, back = nTails > 3 ? 0.5 : 0.85;
      const d1 = norm3([Math.sin(phi) * up, Math.cos(phi) * up, -back]);
      const d2 = norm3([Math.sin(phi) * up * 1.15, Math.cos(phi) * up * 1.25 + 0.15, -back * 0.55]);
      const chain = nTails === 1 ? 'A' : f > 0.34 ? 'B' : f < -0.34 ? 'C' : 'A';
      const lk = 1 - Math.abs(f) * 0.12;
      tails.push({ chain, d1, l1: len * lk, d2, l2: len * 1.05 * lk, r: [0.045, 0.1, 0.02] });
    }
  } else if (kind === 'wolf') {
    tails.push({ chain: 'A', d1: norm3([0, -0.45, -1]), l1: 0.3, d2: norm3([0, -0.3, -1]), l2: 0.34, r: [0.05, 0.1, 0.02] });
  } else if (kind === 'tiger') {
    tails.push({ chain: 'A', d1: norm3([0, -0.6, -1]), l1: 0.5, d2: norm3([0, 0.3, -1]), l2: 0.5, r: [0.055, 0.045, 0.035] });
  } else {
    tails.push({ chain: 'A', d1: norm3([0, 0.1, -1]), l1: 0.1, d2: norm3([0, -0.6, -1]), l2: 0.14, r: [0.025, 0.02, 0.015] });
  }
  const mids = {};
  for (const c of chains) {
    const list = tails.filter((t) => t.chain === c);
    const m = [0, 0, 0];
    for (const t of list) for (let k = 0; k < 3; k++) m[k] += (t.d1[k] * t.l1) / list.length;
    mids[c] = m;
  }

  const rigDef = [
    ['root', null, 0, 0, 0],
    ['body', 'root', 0, H, 0],
    ['chest', 'body', 0, 0, 0],
    ['neck', 'chest', 0, s.neckAt[0], s.neckAt[1]],
    ['head', 'neck', 0, s.headAt[0], s.headAt[1]],
    ['jaw', 'head', 0, s.jawAt[0], s.jawAt[1]],
  ];
  const LEGS = [['FL', 'chest', 1, s.zF], ['FR', 'chest', -1, s.zF], ['BL', 'body', 1, s.zB], ['BR', 'body', -1, s.zB]];
  for (const [n, par, sx, z] of LEGS) {
    rigDef.push(['leg' + n, par, sx * s.sw, -0.04, z]);
    rigDef.push(['shin' + n, 'leg' + n, 0, -s.legU, 0]);
  }
  for (const c of chains) {
    rigDef.push(['tail' + c + '1', 'body', 0, s.tailAt[0], s.tailAt[1]]);
    rigDef.push(['tail' + c + '2', 'tail' + c + '1', mids[c][0], mids[c][1], mids[c][2]]);
  }
  const rig = makeRig(rigDef);
  const B = new Builder(rig), G = new Builder(rig);
  const stripeC = look.stripes || null;
  const glowStripes = !!look.tiger;
  const SB = glowStripes ? G : B;
  const sc = glowStripes ? mix(look.stripes, look.glow || look.stripes, 0.45) : stripeC;

  // 몸통(뒤: body 본, 앞: chest 본)
  const chestBelly = kind === 'fox' || kind === 'wolf' ? belly : null;
  B.add(zLathe(s.rear, { top: body, bottom: belly }), null, { bone: 'body' });
  B.add(zLathe(s.front.map((r, i) => (i >= 2 && chestBelly ? { ...r, cap: chestBelly } : r)), { top: body, bottom: belly }), null, { bone: 'chest' });
  if (kind === 'boar') {
    B.prism([[-0.07, 0], [0.07, 0], [0, 0.13]], 0.62, shade(body, -0.16), { bone: 'chest', pos: [0, 0.36, 0.22] });
    B.prism([[-0.06, 0], [0.06, 0], [0, 0.09]], 0.4, shade(body, -0.16), { bone: 'body', pos: [0, 0.33, -0.25] });
  }
  if (kind === 'wolf') {
    // 목덜미 갈기
    for (const [z, h] of [[0.5, 0.16], [0.36, 0.13], [0.2, 0.1]]) B.add(spikeGeo(0.09, h, 4, [0, 1, -0.9], [0, 0.2, z]), shade(body, -0.1), { bone: 'chest' });
  }
  if (stripeC) {
    const zr = [[-0.56, 2, 5], [-0.42, 1, 6], [-0.27, 2, 5], [-0.12, 1, 6]];
    const zf = [[0.08, 2, 5], [0.24, 1, 6], [0.4, 2, 5], [0.56, 1, 6]];
    for (const [z, j0, j1] of zr) SB.add(stripeGeo(s.rear, z, 0.07, j0, j1, sc), null, { bone: 'body' });
    for (const [z, j0, j1] of zf) SB.add(stripeGeo(s.front, z, 0.07, j0, j1, sc), null, { bone: 'chest' });
  }

  // 목
  B.add(tubeGeo([0, -0.06, -0.1], [0, s.headAt[0], s.headAt[1]], s.neckR[0], s.neckR[1], 6), body, { bone: 'neck' });

  // 머리
  if (kind === 'boar') headBoar(B, G, look);
  else if (kind === 'tiger') headCat(B, G, look, { stripeColor: sc, glowStripes, king: glowStripes, fang: glowStripes ? 0.15 : 0.1 });
  else if (kind === 'fox') headCanine(B, G, look, { k: 0.92, earH: 0.24, earR: 1.15, earTip: boss ? '#d8425a' : '#2a1a14', cheek: boss ? 0.2 : 0.15, mark: boss ? '#d8425a' : null, muzzle: boss ? body : belly });
  else headCanine(B, G, look, { k: 1.05, earH: 0.17, cheek: 0.17 });

  // 다리
  const sock = kind === 'fox' && !boss ? '#3a241a' : null;
  for (const [n, , sx] of LEGS) {
    const back = n[0] === 'B';
    const [r0, r1, r2] = s.legR;
    if (back && s.haunch) B.ball(s.haunch, body, { bone: 'leg' + n, pos: [-sx * 0.02, -0.02, 0.03], scale: [0.75, 1.3, 1.3] }, 0);
    if (!back && s.shoulder) B.ball(s.shoulder, body, { bone: 'leg' + n, pos: [-sx * 0.02, 0.0, 0.0], scale: [0.75, 1.3, 1.1] }, 0);
    B.limb(r0 * (back ? 1.08 : 1), r1, s.legU + 0.02, 6, body, { bone: 'leg' + n });
    B.limb(r1, r2, s.legD - s.paw[1] * 0.6, 6, sock || body, { bone: 'shin' + n });
    B.box(s.paw[0], s.paw[1], s.paw[2], s.pawColor || sock || shade(body, -0.06), { bone: 'shin' + n, pos: [0, -(s.legD - s.paw[1] / 2), s.paw[2] * 0.22] });
    if (stripeC) {
      SB.cyl(r0 * 1.08, r0 * 1.02, 0.035, 6, sc, { bone: 'leg' + n, pos: [0, -s.legU * 0.45, 0], open: true });
      SB.cyl(r1 * 1.12, r1 * 1.1, 0.03, 6, sc, { bone: 'shin' + n, pos: [0, -s.legD * 0.3, 0], open: true });
    }
    if (glowStripes) {
      // 발톱
      for (const cx of [-1, 0, 1]) G.add(spikeGeo(0.014, 0.05, 3, [0, -0.5, 1], [cx * s.paw[0] * 0.3, -(s.legD - 0.03), s.paw[2] * 0.7]), look.glow, { bone: 'shin' + n });
    }
  }

  // 꼬리
  const tipC = kind === 'fox' ? '#ffffff' : kind === 'wolf' ? belly : kind === 'tiger' ? shade(body, -0.05) : shade(body, -0.15);
  for (const t of tails) {
    const b1 = 'tail' + t.chain + '1', b2 = 'tail' + t.chain + '2';
    const p1 = [t.d1[0] * t.l1, t.d1[1] * t.l1, t.d1[2] * t.l1];
    const m = mids[t.chain];
    const q0 = [p1[0] - m[0], p1[1] - m[1], p1[2] - m[2]];
    const q1 = [q0[0] + t.d2[0] * t.l2, q0[1] + t.d2[1] * t.l2, q0[2] + t.d2[2] * t.l2];
    B.add(tubeGeo([0, 0, 0], p1, t.r[0], t.r[1], 6, true), body, { bone: b1 });
    B.add(gradAlong(tubeGeo(q0, q1, t.r[1], t.r[2], 6), q0, q1, body, tipC), null, { bone: b2 });
    if (kind === 'boar') B.ball(0.035, shade(body, -0.2), { bone: b2, pos: q1 }, 0);
    if (kind === 'tiger') {
      B.ball(t.r[1] * 1.15, body, { bone: b2, pos: q0 }, 0);
      B.ball(t.r[2] * 1.5, shade(body, -0.05), { bone: b2, pos: q1 }, 0);
      for (const f of [0.3, 0.6, 0.88]) {
        const c = [q0[0] + (q1[0] - q0[0]) * f, q0[1] + (q1[1] - q0[1]) * f, q0[2] + (q1[2] - q0[2]) * f];
        const e = [c[0] + t.d2[0] * 0.04, c[1] + t.d2[1] * 0.04, c[2] + t.d2[2] * 0.04];
        SB.add(tubeGeo(c, e, t.r[1] * 1.2, t.r[1] * 1.15, 6, true), sc, { bone: b2 });
      }
      for (const f of [0.35, 0.7]) {
        const c = [p1[0] * f, p1[1] * f, p1[2] * f], e = [c[0] + t.d1[0] * 0.04, c[1] + t.d1[1] * 0.04, c[2] + t.d1[2] * 0.04];
        SB.add(tubeGeo(c, e, t.r[0] * 1.2, t.r[0] * 1.15, 6, true), sc, { bone: b1 });
      }
    }
    if (kind === 'fox' && look.glow) G.add(spikeGeo(0.045, 0.16, 4, t.d2, [q1[0] - t.d2[0] * 0.03, q1[1] - t.d2[1] * 0.03, q1[2] - t.d2[2] * 0.03]), look.glow, { bone: b2 });
  }

  const geometry = B.build();
  const glowGeometry = G.build();
  const height = geometry.boundingBox.max.y;
  const I = rig.index;
  const bb = geometry.boundingBox;
  const rad = Math.max(bb.max.z, -bb.min.z, height) * 1.25 + 0.5;

  // 자세·죽음 포즈
  const stance = makePose(rig, null, qx(s.stance || {}, chains));
  const bw = s.rear[2].rx;
  const deadPose = makePose(rig, stance, qx({
    root: [0, -(H - bw * 0.92), 0], body: [0, 0, 1.45], chest: [0, 0.12, 0.05], neck: [0.25, 0, 0.15], head: [0.1, 0, 0.25], jaw: [0.35, 0, 0],
    legFL: [-0.35, 0, 0.1], shinFL: [0.5, 0, 0], legFR: [0.2, 0, 0], shinFR: [0.3, 0, 0], legBL: [0.3, 0, 0.1], shinBL: [0.3, 0, 0], legBR: [-0.2, 0, 0], shinBR: [0.5, 0, 0],
    tail1: [-0.3, 0, 0], tail2: [-0.2, 0, 0],
  }, chains));

  return {
    kind, rig, geometry, glowGeometry, height, scale: look.scale || 1, stance, deadPose,
    bound: new THREE.Sphere(new THREE.Vector3(0, height * 0.5, 0), rad),
    q: { ...s, H, chains, tailBones: chains.map((c) => [I['tail' + c + '1'], I['tail' + c + '2']]) },
    legMask: makeMask(rig, ['legFL', 'shinFL', 'legFR', 'shinFR', 'legBL', 'shinBL', 'legBR', 'shinBR']),
    defs: quadDefs(kind, chains), compiled: new Map(), kinds: (def.attacks || []).map(attackKind), shake: [I.head, I.chest],
    create() { return new QuadModel(this); },
  };
}

// 포즈 줄임말: legF/shinF/legB/shinB → 좌우, tail1/tail2 → 모든 꼬리 사슬(넷째 값은 여러 꼬리를 부채꼴로 벌리는 정도)
function qx(o, chains) {
  const r = {};
  for (const k in o) {
    const v = o[k];
    if (k === 'legF') { r.legFL = v; r.legFR = v; }
    else if (k === 'shinF') { r.shinFL = v; r.shinFR = v; }
    else if (k === 'legB') { r.legBL = v; r.legBR = v; }
    else if (k === 'shinB') { r.shinBL = v; r.shinBR = v; }
    else if (k === 'tail1' || k === 'tail2') {
      const n = k.slice(4);
      for (const c of chains) {
        const fan = c === 'B' ? -1 : c === 'C' ? 1 : 0;
        r['tail' + c + n] = [v[0], (v[1] || 0) + fan * (v[3] || 0), v[2] || 0];
      }
    } else r[k] = v;
  }
  return r;
}

function quadDefs(kind, chains) {
  const X = (o) => qx(o, chains);
  const cat = kind === 'tiger', fox = kind === 'fox';
  // 물기(웅크렸다가 덤벼듦)
  const biteW = X({ root: [0, 0, -0.16], body: [0.14, 0, 0], chest: [0.1, 0, 0], neck: [-0.45, 0, 0], head: [0.1, 0, 0], jaw: [0.5, 0, 0], legF: [-0.45, 0, 0], shinF: [0.95, 0, 0], legB: [-0.3, 0, 0], shinB: [0.5, 0, 0], tail1: [0.5, 0, 0, 0.2], tail2: [0.3, 0, 0] });
  const biteS0 = X({ root: [0, 0, 0.3], body: [-0.08, 0, 0], chest: [-0.12, 0, 0], neck: [0.15, 0, 0], head: [0, 0, 0], jaw: [1.0, 0, 0], legF: [-0.8, 0, 0], shinF: [0.15, 0, 0], legB: [0.5, 0, 0], shinB: [0.15, 0, 0], tail1: [-0.15, 0, 0] });
  const biteS = { ...biteS0, root: [0, 0, 0.42], neck: [0.3, 0, 0], head: [0.1, 0, 0], jaw: [0.03, 0, 0] };
  // 앞발 할퀴기(호랑이)
  const swipeW = X({ body: [-0.42, 0, 0], chest: [-0.25, -0.3, 0], neck: [0.5, 0.25, 0], jaw: [0.6, 0, 0], legB: [-0.1, 0, 0], shinB: [1.0, 0, 0], legFL: [0.2, 0, 0.1], shinFL: [0.9, 0, 0], legFR: [-2.0, 0, -0.55], shinFR: [0.9, 0, 0], tail1: [0.7, 0, 0], tail2: [0.4, 0, 0] });
  const swipeS = X({ root: [0, 0, 0.3], body: [0.1, 0, 0], chest: [0.14, 0.45, 0], neck: [0.05, -0.35, 0], head: [0, 0, 0.15], jaw: [0.8, 0, 0], legFR: [-0.3, 0, 0.55], shinFR: [0.1, 0, 0], legFL: [-0.25, 0, 0.1], shinFL: [0.35, 0, 0], legB: [0.4, 0, 0], shinB: [0.2, 0, 0], tail1: [0.2, 0.4, 0] });
  // 돌진: 머리를 낮추고 땅을 긁다가 몸을 쭉 뻗어 달려든다
  const chargeW = X({ root: [0, 0, -0.22], body: [0.16, 0, 0], chest: [0.12, 0, 0], neck: [0.35, 0, 0], head: [-0.2, 0, 0], jaw: [0.15, 0, 0], legF: [-0.5, 0, 0], shinF: [0.8, 0, 0], legB: [0.15, 0, 0], shinB: [0.35, 0, 0], tail1: [0.75, 0, 0, 0.15], tail2: [0.4, 0, 0] });
  const chargeS = X({ root: [0, 0, 0.35], body: [-0.05, 0, 0], chest: [-0.08, 0, 0], neck: [0.3, 0, 0], head: [-0.2, 0, 0], jaw: [0.5, 0, 0], legF: [-1.05, 0, 0], shinF: [0.25, 0, 0], legB: [0.95, 0, 0], shinB: [0.2, 0, 0], tail1: [-0.1, 0, 0] });
  // 앞발 들고 일어섰다가 내려찍기
  const rearW = X({ body: [-0.7, 0, 0], chest: [-0.2, 0, 0], neck: [0.55, 0, 0], head: [0.1, 0, 0], jaw: [0.7, 0, 0], legF: [-0.5, 0, 0], shinF: [1.5, 0, 0], legB: [0.2, 0, 0], shinB: [0.75, 0, 0], tail1: [0.35, 0, 0, 0.3], tail2: [0.2, 0, 0] });
  const slamS = X({ root: [0, 0, 0.15], body: [0.18, 0, 0], chest: [0.16, 0, 0], neck: [-0.15, 0, 0], head: [0.1, 0, 0], jaw: [0.9, 0, 0], legFL: [-0.5, 0, 0.3], legFR: [-0.5, 0, -0.3], shinF: [0.1, 0, 0], legB: [0.1, 0, 0], shinB: [0.45, 0, 0], tail1: [0.6, 0, 0, 0.35], tail2: [0.3, 0, 0] });
  // 꼬리 휘둘러 한 바퀴(여우)
  const spinW = X({ body: [0.05, -0.5, 0], chest: [0, -0.5, 0], neck: [0, -0.4, 0], jaw: [0.3, 0, 0], legF: [-0.3, 0, 0], shinF: [0.7, 0, 0], legB: [-0.3, 0, 0], shinB: [0.7, 0, 0], tail1: [0.5, 0.5, 0, 0.25], tail2: [0.3, 0.3, 0] });
  const spinS = X({ body: [0, 0.3, 0], chest: [0, 0.25, 0], jaw: [0.6, 0, 0], legF: [-0.2, 0, 0], shinF: [0.45, 0, 0], legB: [-0.2, 0, 0], shinB: [0.45, 0, 0], tail1: [-0.2, -0.5, 0, 0.5], tail2: [-0.1, -0.4, 0] });
  // 도약 준비(깊게 웅크림)
  const leapW = X({ root: [0, 0, -0.2], body: [-0.12, 0, 0], chest: [0.2, 0, 0], neck: [-0.3, 0, 0], jaw: [0.35, 0, 0], legF: [-0.6, 0, 0], shinF: [1.35, 0, 0], legB: [-0.85, 0, 0], shinB: [1.6, 0, 0], tail1: [0.9, 0, 0, 0.2], tail2: [0.4, 0, 0] });
  // 울부짖기 / 여우불 뱉기
  const howlW = X({ root: [0, 0, -0.1], body: [-0.3, 0, 0], chest: [-0.12, 0, 0], neck: [-0.35, 0, 0], head: [-0.45, 0, 0], jaw: [0.55, 0, 0], legF: [0.42, 0, 0], shinF: [0, 0, 0], legB: [-0.35, 0, 0], shinB: [1.2, 0, 0], tail1: [0.8, 0, 0, 0.4], tail2: [0.35, 0, 0] });
  const spitS = X({ root: [0, 0, 0.18], body: [0.06, 0, 0], chest: [0.05, 0, 0], neck: [0.3, 0, 0], head: [0, 0, 0], jaw: [1.05, 0, 0], legF: [-0.3, 0, 0], shinF: [0.2, 0, 0], legB: [0.3, 0, 0], shinB: [0.2, 0, 0], tail1: [1.0, 0, 0, 0.5], tail2: [0.5, 0, 0] });
  const hit = X({ root: [0, 0, -0.1], body: [0, 0, 0.1], chest: [-0.12, 0.2, 0], neck: [-0.25, 0.3, 0], head: [0, 0, 0.3], jaw: [0.45, 0, 0] });

  const D = {
    'windup:arc': cat ? windupDef(swipeW) : windupDef(biteW),
    'strike:arc': cat ? strikeDef(swipeW, swipeS) : { keys: [[0, biteW], [0.3, biteS0, 'in'], [0.48, biteS, 'snap'], [0.8, biteS]] },
    'windup:charge': windupDef(chargeW, {
      fn(Q, u, t, m) {
        shakeFn(Q, u, t, m);
        const I = m.I, k = Math.sin(t * 13);
        Q[I.legFL * 3] += 0.4 * k; Q[I.shinFL * 3] += 0.5 * Math.max(0, Math.cos(t * 13));
      },
    }),
    'strike:charge': strikeDef(chargeW, chargeS),
    'windup:circle': fox ? windupDef(spinW) : windupDef(rearW),
    'strike:circle': fox ? spinStrikeDef(spinW, spinS) : strikeDef(rearW, slamS),
    'windup:leap': windupDef(leapW),
    'strike:leap': strikeDef(leapW, slamS),
    'windup:proj': windupDef(howlW),
    'strike:proj': strikeDef(howlW, spitS),
    hit: { upper: true, keys: [[0.3, hit, 'snap']] },
  };
  D['windup:thrust'] = D['windup:charge'];
  D['strike:thrust'] = D['strike:charge'];
  return D;
}

const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

class QuadModel extends RigModel {
  constructor(proto) {
    super({ rig: proto.rig, geometry: proto.geometry, glowGeometry: proto.glowGeometry, scale: proto.scale, height: proto.height, bound: proto.bound });
    this.proto = proto;
    this.I = proto.rig.index;
    this.q = proto.q;
    this.stance = proto.stance;
    this.deadPose = proto.deadPose;
    this.legMask = proto.legMask;
    const I = this.I;
    this.legI = [I.legFL, I.legFR, I.legBL, I.legBR];
    this.shinI = [I.shinFL, I.shinFR, I.shinBL, I.shinBR];
    this.seed = Math.random() * 6.28;
  }

  locomotion(P, t, m, dt) {
    const I = this.I, q = this.q;
    P.set(this.stance);
    const iw = 1 - m;
    const br = Math.sin(t * 1.9 + this.seed);
    P[I.chest * 3] += 0.018 * br * iw;
    P[I.neck * 3] += 0.03 * br * iw;
    P[I.head * 3 + 1] += 0.2 * Math.sin(t * 0.47 + this.seed * 2) * iw;
    P[I.neck * 3 + 1] += 0.1 * Math.sin(t * 0.47 + this.seed * 2) * iw;
    const tb = q.tailBones;
    for (let c = 0; c < tb.length; c++) {
      const a = t * q.tailF + c * 1.7 + this.seed;
      const s1 = Math.sin(a), s2 = Math.sin(a - 0.9);
      P[tb[c][0] * 3 + 1] += q.tailSway * s1;
      P[tb[c][1] * 3 + 1] += q.tailSway * 1.4 * s2;
      P[tb[c][0] * 3] += 0.06 * s2 - 0.18 * m;
      P[tb[c][1] * 3] += 0.08 * Math.sin(a - 1.6);
    }
    if (m < 0.005) return;

    const g = smooth((m - 0.55) / 0.4);            // 0 속보 → 1 질주
    this.phase += dt * (q.f0 + (q.f1 - q.f0) * m);
    const ph = this.phase;
    const A = (q.swing + 0.28 * g) * m, K = q.knee * m;
    const off = [0, PI + (0.7 - PI) * g, PI, (PI + 0.7) * g];
    for (let k = 0; k < 4; k++) {
      const a = ph + off[k];
      P[this.legI[k] * 3] += -A * Math.sin(a) - 0.06 * m;
      P[this.shinI[k] * 3] += 0.12 * m + K * Math.max(0, Math.cos(a));
    }
    const rock = Math.sin(ph + 0.9);
    P[I.body * 3] += 0.09 * rock * g * m;
    P[I.chest * 3] += -0.15 * rock * g * m;
    P[I.neck * 3] += (0.1 + 0.08 * g) * m + 0.08 * rock * g * m;
    P[I.head * 3] += -0.06 * m;
    const sway = Math.sin(ph) * (1 - g) * m;
    P[I.body * 3 + 1] += 0.05 * sway;
    P[I.chest * 3 + 1] += -0.09 * sway;
    P[I.body * 3 + 2] += 0.03 * Math.cos(ph) * (1 - g) * m;
    P[this.rig.PY] += (0.02 + 0.07 * g) * Math.abs(Math.sin(ph + 0.4)) * m;
  }

  // 네 발 중 가장 낮은 발이 땅에 닿도록(몸통·가슴의 앞뒤 기울기와 다리 굽힘만 고려한 2D 계산)
  groundOffset(P) {
    const I = this.I, s = this.q;
    const ab = P[I.body * 3], ac = ab + P[I.chest * 3];
    let min = Infinity;
    for (let k = 0; k < 4; k++) {
      const a = k < 2 ? ac : ab, z = k < 2 ? s.zF : s.zB;
      const li = this.legI[k], si = this.shinI[k];
      const al = a + P[li * 3], ak = al + P[si * 3];
      const y = s.H - 0.04 * Math.cos(a) - z * Math.sin(a) - s.legU * Math.cos(al) * Math.cos(P[li * 3 + 2]) - s.legD * Math.cos(ak);
      if (y < min) min = y;
    }
    return -min;
  }

  resolveAction(name, opts) { return resolveMonsterAction(this, name, opts); }
}

// ================================================================== 이무기(뱀)
function buildSerpent(def, look) {
  const body = look.body, belly = look.belly, dark = shade(body, -0.1), glow = look.glow || look.eyes;
  // 관절 위치(모델 좌표)
  const NJ = [[0, 0.2, 0.35], [0, 0.6, 0.6], [0, 1.0, 0.5], [0, 1.32, 0.62]];           // n1, n2, n3, head
  const TJ = [[0, 0.2, -0.2], [0.2, 0.2, -0.62], [-0.2, 0.18, -1.05], [0.17, 0.15, -1.5], [-0.1, 0.11, -1.92], [0.02, 0.06, -2.35]]; // t1..t5, 끝
  const NR = [0.21, 0.19, 0.17, 0.15], TR = [0.2, 0.19, 0.165, 0.13, 0.09, 0.02];
  const base = [0, 0.2, 0.1];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const rigDef = [['root', null, 0, 0, 0], ['base', 'root', ...base]];
  ['n1', 'n2', 'n3', 'head'].forEach((n, i) => rigDef.push([n, i ? ['n1', 'n2', 'n3'][i - 1] : 'base', ...sub(NJ[i], i ? NJ[i - 1] : base)]));
  rigDef.push(['jaw', 'head', 0, -0.05, -0.02]);
  ['t1', 't2', 't3', 't4', 't5'].forEach((n, i) => rigDef.push([n, i ? 't' + i : 'base', ...sub(TJ[i], i ? TJ[i - 1] : base)]));
  const rig = makeRig(rigDef);
  const B = new Builder(rig), G = new Builder(rig);

  // 땅에 닿는 밑동
  {
    const p0 = sub(NJ[0], base), p1 = sub(TJ[0], base);
    B.add(bellyPaint(tubeGeo(p0, p1, NR[0], TR[0], 8), p0, p1, [0, -1, 0], belly, body), null, { bone: 'base' });
  }
  // 세운 목
  const NB = ['n1', 'n2', 'n3'];
  for (let i = 0; i < 3; i++) {
    const p1 = sub(NJ[i + 1], NJ[i]);
    const h = norm3(p1);
    const back = [0, h[2], -h[1]];
    B.add(bellyPaint(tubeGeo([0, 0, 0], p1, NR[i], NR[i + 1], 8), [0, 0, 0], p1, [0, -back[1], -back[2]], belly, body), null, { bone: NB[i] });
    B.add(bellyPaint(new THREE.IcosahedronGeometry(NR[i] * 1.03, 0), [0, 0, 0], p1, [0, -back[1], -back[2]], belly, i ? dark : body), null, { bone: NB[i] });
    // 등지느러미 가시
    for (const f of [0.3, 0.75]) {
      const r = NR[i] + (NR[i + 1] - NR[i]) * f;
      B.add(spikeGeo(0.045, 0.14, 4, [0, back[1] + h[1] * 0.4, back[2] + h[2] * 0.4], [0, p1[1] * f + back[1] * r * 0.85, p1[2] * f + back[2] * r * 0.85]), shade(body, 0.12), { bone: NB[i] });
    }
  }
  // 꼬리
  for (let i = 0; i < 5; i++) {
    const p1 = sub(TJ[i + 1], TJ[i]);
    const bone = 't' + (i + 1);
    B.add(bellyPaint(tubeGeo([0, 0, 0], p1, TR[i], TR[i + 1], i < 3 ? 8 : 6), [0, 0, 0], p1, [0, -1, 0], belly, body), null, { bone });
    B.add(bellyPaint(new THREE.IcosahedronGeometry(TR[i] * 1.04, 0), [0, 0, 0], p1, [0, -1, 0], belly, i % 2 ? body : dark), null, { bone });
    if (i < 3) B.add(spikeGeo(0.04, 0.12 - i * 0.02, 4, [0, 1, -0.5], [p1[0] * 0.5, TR[i] * 0.85, p1[2] * 0.5]), shade(body, 0.12), { bone });
  }
  B.add(spikeGeo(0.05, 0.2, 4, [0, 0.5, -1], sub(TJ[5], TJ[4])), glow, { bone: 't5' });

  // 머리
  const bone = 'head';
  B.ball(NR[3] * 1.05, body, { bone }, 0);
  B.add(zLathe([
    { z: -0.13, rx: 0.12, ry: 0.09, y: 0.03 },
    { z: 0, rx: 0.175, ry: 0.1, y: 0.05 },
    { z: 0.17, rx: 0.165, ry: 0.09, y: 0.05 },
    { z: 0.36, rx: 0.105, ry: 0.055, y: 0.03 },
    { z: 0.5, rx: 0.065, ry: 0.035, y: 0.015 },
  ], { top: body, bottom: shade(belly, -0.1) }), null, { bone });
  B.add(zLathe([
    { z: 0, rx: 0.15, ry: 0.045, y: -0.04 },
    { z: 0.2, rx: 0.155, ry: 0.045, y: -0.04 },
    { z: 0.4, rx: 0.1, ry: 0.035, y: -0.03 },
    { z: 0.5, rx: 0.06, ry: 0.025, y: -0.02 },
  ], { top: belly, bottom: belly }), null, { bone: 'jaw' });
  B.box(0.2, 0.012, 0.36, '#8a2f3a', { bone: 'jaw', pos: [0, 0.004, 0.2] });
  B.box(0.03, 0.01, 0.2, '#d04a5a', { bone: 'jaw', pos: [0, 0.012, 0.46] });
  for (const sx of [1, -1]) {
    B.box(0.09, 0.03, 0.15, dark, { bone, rot: [0, 0, sx * 0.3], pos: [sx * 0.125, 0.135, 0.13] });
    G.box(0.045, 0.05, 0.075, look.eyes, { bone, pos: [sx * 0.152, 0.085, 0.14] });
    G.box(0.012, 0.05, 0.03, '#141008', { bone, pos: [sx * 0.172, 0.085, 0.15] });
    B.cone(0.018, 0.1, 4, IVORY, { bone, rot: [PI, 0, 0], pos: [sx * 0.065, -0.06, 0.4] });
    B.cone(0.014, 0.05, 4, IVORY, { bone: 'jaw', pos: [sx * 0.05, 0.03, 0.38] });
    // 볏(귀 지느러미)과 수염
    B.add(gradAlong(spikeGeo(0.06, 0.26, 4, [sx * 0.7, 0.35, -1], [sx * 0.13, 0.07, -0.08]), [sx * 0.13, 0.07, -0.08], [sx * 0.28, 0.15, -0.3], belly, glow), null, { bone });
    G.add(tubeGeo([sx * 0.07, 0.02, 0.44], [sx * 0.3, -0.08, 0.3], 0.012, 0.004, 4), glow, { bone });
  }
  if (look.horns) B.add(gradAlong(spikeGeo(0.045, 0.34, 5, [0, 0.55, -0.85], [0, 0.13, 0.02]), [0, 0.13, 0.02], [0, 0.32, -0.27], IVORY, '#b89a62'), null, { bone });
  // 이마 구슬
  G.ball(0.04, glow, { bone, pos: [0, 0.145, 0.14] }, 0);

  const geometry = B.build();
  const glowGeometry = G.build();
  const height = geometry.boundingBox.max.y;
  const I = rig.index;
  const stance = makePose(rig, null, {});
  const deadPose = makePose(rig, null, {
    base: [0, 0.2, 0.25], n1: [0.91, 0, 0], n2: [0.86, 0, 0], n3: [-0.55, 0, 0], head: [-1.22, 0, 0.5], jaw: [0.4, 0, 0],
    t1: [0, 0.3, 0], t2: [0, -0.5, 0], t3: [0, 0.4, 0], t4: [0, -0.3, 0],
  });

  const S = {
    biteW: { n1: [-0.5, 0, 0], n2: [0.1, 0, 0], n3: [0.45, 0, 0], head: [0.3, 0, 0], jaw: [0.75, 0, 0], t1: [0, 0.25, 0], t2: [0, -0.2, 0] },
    biteS0: { root: [0, 0, 0.2], n1: [0.6, 0, 0], n2: [0.3, 0, 0], n3: [-0.15, 0, 0], head: [-0.3, 0, 0], jaw: [1.05, 0, 0] },
    biteS: { root: [0, 0, 0.28], n1: [0.78, 0, 0], n2: [0.35, 0, 0], n3: [-0.2, 0, 0], head: [-0.25, 0, 0], jaw: [0.03, 0, 0] },
    coilW: { base: [0, -0.9, 0], n1: [-0.25, 0.3, 0], head: [0.1, 0.5, 0], jaw: [0.5, 0, 0], t1: [0, 0.55, 0], t2: [0, 0.55, 0], t3: [0, 0.5, 0], t4: [0, 0.4, 0] },
    coilS: { base: [0, 0.35, 0], n1: [0.2, 0, 0], jaw: [0.8, 0, 0], t1: [0, -0.3, 0], t2: [0, -0.3, 0], t3: [0, -0.2, 0], t4: [0, -0.2, 0] },
    spitW: { root: [0, 0, -0.08], n1: [-0.35, 0, 0], n2: [-0.2, 0, 0], n3: [-0.15, 0, 0], head: [-0.45, 0, 0], jaw: [0.25, 0, 0] },
    spitS: { root: [0, 0, 0.1], n1: [0.32, 0, 0], n2: [0.2, 0, 0], n3: [0.1, 0, 0], head: [0.1, 0, 0], jaw: [1.1, 0, 0] },
    hit: { n1: [-0.3, 0, 0.15], n2: [0, 0, -0.2], head: [-0.3, 0.3, 0], jaw: [0.5, 0, 0] },
  };
  const defs = {
    'windup:arc': windupDef(S.biteW),
    'strike:arc': { keys: [[0, S.biteW], [0.3, S.biteS0, 'in'], [0.48, S.biteS, 'snap'], [0.8, S.biteS]] },
    'windup:circle': windupDef(S.coilW),
    'strike:circle': spinStrikeDef(S.coilW, S.coilS),
    'windup:proj': windupDef(S.spitW),
    'strike:proj': strikeDef(S.spitW, S.spitS),
    hit: { keys: [[0.3, S.hit, 'snap']] },
  };

  return {
    rig, geometry, glowGeometry, height, scale: look.scale || 1, stance, deadPose,
    bound: new THREE.Sphere(new THREE.Vector3(0, 0.7, -0.7), 2.9),
    defs, compiled: new Map(), kinds: (def.attacks || []).map(attackKind), shake: [I.head, I.n2],
    create() { return new SerpentModel(this); },
  };
}

class SerpentModel extends RigModel {
  constructor(proto) {
    super({ rig: proto.rig, geometry: proto.geometry, glowGeometry: proto.glowGeometry, scale: proto.scale, height: proto.height, bound: proto.bound });
    this.proto = proto;
    this.I = proto.rig.index;
    this.stance = proto.stance;
    this.deadPose = proto.deadPose;
    const I = this.I;
    this.tailI = [I.t1, I.t2, I.t3, I.t4, I.t5];
  }

  locomotion(P, t, m, dt) {
    const I = this.I;
    P.set(this.stance);
    this.phase += dt * (1.7 + 6.5 * m);
    const ph = this.phase;
    const A = 0.2 + 0.22 * m;
    for (let i = 0; i < 5; i++) P[this.tailI[i] * 3 + 1] += A * (0.7 + 0.14 * i) * Math.sin(ph - i * 1.05);
    P[I.base * 3 + 1] += -0.12 * A * Math.sin(ph + 0.6);
    const sw = Math.sin(ph * 0.5), sw2 = Math.sin(ph * 0.5 - 0.8);
    const k = 1 + m;
    P[I.n1 * 3 + 2] += 0.07 * sw * k;
    P[I.n2 * 3 + 2] += -0.1 * sw2 * k;
    P[I.n3 * 3 + 2] += 0.05 * sw2 * k;
    P[I.head * 3 + 2] += -0.03 * sw * k;
    P[I.head * 3 + 1] += 0.16 * Math.sin(t * 0.6 + 1) * (1 - m);
    const br = Math.sin(t * 1.6);
    P[I.n1 * 3] += 0.03 * br + 0.28 * m;
    P[I.n2 * 3] += 0.02 * br + 0.14 * m;
    P[I.head * 3] += -0.03 * br - 0.36 * m;
    P[I.jaw * 3] += 0.04 + 0.04 * br;
  }

  resolveAction(name, opts) { return resolveMonsterAction(this, name, opts); }
}

// ================================================================== 만들기
const protos = new Map();

export const MONSTER_ANIMS = ['windup', 'strike', 'hit'];

export function createMonster(monsterId) {
  const def = MONSTERS[monsterId] || MONSTERS.imp;
  let p = protos.get(def.id);
  if (!p) {
    const look = def.look || {};
    p = look.arch === 'quad' ? buildQuad(def, look) : look.arch === 'serpent' ? buildSerpent(def, look) : bipedProto(def, look);
    protos.set(def.id, p);
  }
  const m = p.create();
  m.monsterId = def.id;
  return m;
}

// 몬스터 모델. createMonster(monsterId) → Model (util.js RigModel 인터페이스)
//   동작: 'windup'(예고 자세로 들어가 strike 까지 유지) → 'strike'(내려치기/물기/돌진) · 'hit'
//   play(name, dur, { attack: 공격 번호 }) — 공격 모양(arc/circle/rect/proj)에 따라 자세가 달라진다.
//   look.arch: 'biped'(도깨비·장승귀·석상 병사) | 'quad'(멧돼지·늑대·여우·호랑이) | 'serpent'(이무기)
//   몸은 모두 Builder.sweep 으로 빚은 매끈한 스킨 메시 하나(+ 외곽선 + 눈·무늬 발광 메시)이고,
//   귀·꼬리·갈기·천 조각 같은 곁가지는 addDangle 로 흔들린다. 눈은 'eyes' 본의 크기로 깜빡인다.
import { DummyModel } from './dummy.js';
import * as THREE from 'three';
import { hangul } from './hangul.js';
import { MONSTERS } from '@shared/monsters.js';
import { simplify, coarse } from './simplify.js';
import { Builder, outlineGeometry, makeRig, RigModel, makeMask, makePose, compileAction, shade as shadeRaw, mix, TAU } from './util.js';
import { dunBiped, IRON, ironForm, mireukForm } from './dunmon.js';
import { northBiped, NORTH_QUAD, NORTH_PAL } from './northmon.js';
import { reedBiped } from './reedmon.js';
import { buildHawk, buildCrab } from './reedbeast.js';
import { lateBiped } from './latemon.js';
import { LATE_QUAD, LATE_PAL } from './latebeast.js';
import { buildDragonfly, buildFowl, buildBonefish } from './lateodd.js';
import { designForm } from './formbeast.js';
import { buildTitan, PartModel } from './titan.js';
import { OrbModel } from './orb.js';
import { createJine } from './jine.js';
import { sculpt } from './beasts.js';
import { serpentSkin } from './serpent.js';
import { miriBiped } from './mirimon.js';
import { OX, OX_PAL, oxForm, buildJelly, buildSpider } from './miribeast.js';
import { duskBiped, ropeSkin, firstTiger, firstForm, FIRST_PAL } from './duskmon.js';
import { carveTotem, carveStatue, buildShade } from './spirits.js';
import { buildFolk, FOLK } from './folk.js';
import { makeLeg, bipedLegs, restFeet, bipedGait, bipedGround, footAngle, quadRest, quadGait, quadGround } from './gait.js';

const PI = Math.PI;
const D2R = PI / 180;
const SIDES = [['L', 1], ['R', -1]];
// 어두운 몸 색이 새까맣게 뭉개지지 않도록 바닥을 둔 shade
const shade = (c, k) => shadeRaw(c, k, 0.5);

// ------------------------------------------------------------------ 임시 값
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3();
const _c0 = new THREE.Color();

// ------------------------------------------------------------------ 매끈한 몸 도우미(스윕·눈·털)
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const norm3 = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const add3 = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

// 방금 추가한 지오메트리의 면을 다시 칠해 색 경계를 또렷하게 한다(셀 애니풍 배색).
//   fn(x, y, z) → 색 | null.  (x, y, z): 면이 속한 사각형의 중심(org 기준 좌표)
function facePaint(B, org, fn) {
  const g0 = B.geos.pop();
  const g = g0.toNonIndexed();
  g0.dispose();
  const pos = g.attributes.position, col = g.attributes.color, n = pos.count;
  const ox = org ? org.x : 0, oy = org ? org.y : 0, oz = org ? org.z : 0;
  for (let i = 0; i < n; i += 3) {
    // 가장 긴 변(= 사각형의 대각선)의 중점: 사각형을 나눈 두 삼각형이 같은 색을 얻는다
    let best = -1, mx = 0, my = 0, mz = 0;
    for (let e = 0; e < 3; e++) {
      const a = i + e, b = i + ((e + 1) % 3);
      const dx = pos.getX(a) - pos.getX(b), dy = pos.getY(a) - pos.getY(b), dz = pos.getZ(a) - pos.getZ(b);
      const l = dx * dx + dy * dy + dz * dz;
      if (l > best + 1e-10) { best = l; mx = (pos.getX(a) + pos.getX(b)) / 2; my = (pos.getY(a) + pos.getY(b)) / 2; mz = (pos.getZ(a) + pos.getZ(b)) / 2; }
    }
    const c = fn(mx - ox, my - oy, mz - oz);
    if (c) { _c0.set(c); for (let e = 0; e < 3; e++) col.setXYZ(i + e, _c0.r, _c0.g, _c0.b); }
  }
  const idx = new Array(n);
  for (let i = 0; i < n; i++) idx[i] = i;
  g.setIndex(idx);
  B.geos.push(g);
}

// 털·갈기 가닥: p0(밑) → p1(끝)로 뻗는 납작한 불꽃 모양. w 너비(반), th 두께(반), o.bend 가운데를 미는 벡터.
// o.ref = 두께 방향. o.bone(본 좌표) 또는 o.w(바인드 좌표 + 가중치)
function tuft(B, p0, p1, w, th, col, o = {}) {
  const b = o.bend || [0, 0, 0];
  const m = [(p0[0] + p1[0]) / 2 + b[0], (p0[1] + p1[1]) / 2 + b[1], (p0[2] + p1[2]) / 2 + b[2]];
  B.sweep([
    { p: p0, rx: w, rz: th, col, w: o.w },
    { p: m, rx: w * (o.mid ?? 0.8), rz: th * 0.85, col: o.col2 || col, w: o.w1 || o.w },
    { p: p1, rx: w * 0.1, rz: th * 0.2, col: o.tip || o.col2 || col, w: o.w2 || o.w1 || o.w },
  ], { seg: o.seg || 6, bone: o.bone, ref: o.ref || [0, 0, 1], capStart: o.cap === false ? null : 'round', capEnd: 'round', capLen: w * 0.22, capSeg: o.capSeg ?? 1 });
}

// 휘어진 뿔·엄니·발톱: pts 세 점(2차 베지어)을 따라 가늘어지는 관
function horn(B, pts, r0, col, o = {}) {
  const n = o.n || 5, rings = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = (1 - t) * (1 - t), b = 2 * t * (1 - t), c = t * t;
    const p = [a * pts[0][0] + b * pts[1][0] + c * pts[2][0], a * pts[0][1] + b * pts[1][1] + c * pts[2][1], a * pts[0][2] + b * pts[1][2] + c * pts[2][2]];
    const r = r0 * (1 - Math.pow(t, o.pow ?? 1) * (o.taper ?? 0.9));
    rings.push({ p, rx: r * (o.flat ?? 1), rz: r, col: o.colAt ? o.colAt(t) : (o.col2 ? mix(col, o.col2, t) : col), w: o.w });
  }
  return B.sweep(rings, { seg: o.seg || 6, bone: o.bone, ref: o.ref || [0, 0, 1], capStart: o.capStart || null, capEnd: 'round', capLen: r0 * (1 - (o.taper ?? 0.9)) * 1.2, capSeg: 1 });
}

function domeGeo(w, h, d, ws = 10, hs = 2) {
  const g = new THREE.SphereGeometry(1, ws, hs, 0, TAU, 0, PI / 2);
  g.rotateX(PI / 2);
  g.scale(w, h, d);
  return g;
}
// 눈: 납작한 돔을 겹쳐 그린 만화 눈. p 중심, n 바라보는 방향, sx: +1 왼눈 / -1 오른눈
//   o: { w, h, d, col, rim, rimW, iris: { col, k }, pupil: 'slit' | 'round' | null, pupilCol, pupilK, look: [dx, dy], hi(반짝임 크기 배율, 0 = 없음),
//        roll(바깥 꼬리가 올라가는 각), lid: { col, y, h, tilt, w } | null, bone, org(본 원점) }
//   B: 빛 받는 부분(테두리·눈꺼풀), G: 스스로 밝은 부분(눈알)
function addEye(B, G, p, n, sx, o) {
  const l = Math.hypot(n[0], n[1], n[2]) || 1, nx = n[0] / l, ny = n[1] / l, nz = n[2] / l;
  const rot = [-Math.asin(ny), Math.atan2(nx, nz), 0];
  const org = o.org || [0, 0, 0];
  const pos = [p[0] - org[0], p[1] - org[1], p[2] - org[2]];
  const w = o.w, h = o.h ?? w, d = o.d ?? Math.min(w, h) * 0.4, roll = (o.roll || 0) * sx;
  const put = (Bd, g, col, ox = 0, oy = 0, rl = roll) => {
    if (ox || oy) g.translate(ox, oy, 0);
    if (rl) g.rotateZ(rl);
    Bd.add(g, col, { rot, order: 'YXZ', pos, bone: o.bone });
  };
  const rw = o.rimW ?? w * 0.16;
  if (o.rim) put(B, domeGeo(w + rw, h + rw, d * 0.5), o.rim);
  put(G, domeGeo(w, h, d * 0.8), o.col);
  const lk = o.look || [0, 0];
  const px = lk[0] * w * sx, py = lk[1] * h;
  if (o.iris) { const r = Math.min(w, h) * 0.52 * (o.iris.k ?? 1.3); put(G, domeGeo(r, r, d * 0.9), o.iris.col, px, py); }
  if (o.pupil === 'slit') put(G, domeGeo(w * 0.17 * (o.pupilK ?? 1), h * 0.82, d), o.pupilCol || '#15101a', px, py);
  else if (o.pupil === 'round') { const r = Math.min(w, h) * 0.52 * (o.pupilK ?? 1); put(G, domeGeo(r, r, d), o.pupilCol || '#15101a', px, py); }
  const hk = o.hi ?? 1;
  if (hk > 0) { const r = Math.min(w, h) * 0.2 * hk; put(G, domeGeo(r, r, d * 1.15), '#ffffff', w * 0.36 + px * 0.3, h * 0.38 + py * 0.3, 0); }
  if (o.lid) {
    const ld = o.lid, lw = (w + rw) * (ld.w ?? 1.12), lh = h * (ld.h ?? 0.85);
    put(B, domeGeo(lw, lh, d * 1.3), ld.col, 0, h * (ld.y ?? 1.0), roll + (ld.tilt || 0) * sx);
  }
}

// 스윕 표면 위의 점과 법선. a: 각도, f: 고리 번호(소수), lift: 표면에서 띄우는 거리, fwd: 법선을 +Z 쪽으로 돌리는 정도
function onSurf(surf, a, f, lift = 0, fwd = 0) {
  const p = surf.point(a, f), n = surf.normal(a, f);
  if (fwd) { n.z += fwd; n.normalize(); }
  return { p: [p.x + n.x * lift, p.y + n.y * lift, p.z + n.z * lift], n: [n.x, n.y, n.z] };
}
// 표면에 붙는 납작한 무늬(점, 반점, 볼 터치)
function patch(B, q, w, h, col, o = {}) {
  const g = domeGeo(w, h, o.d ?? Math.min(w, h) * 0.22);
  if (o.roll) g.rotateZ(o.roll);
  B.add(g, col, { rot: [-Math.asin(clamp(q.n[1], -1, 1)), Math.atan2(q.n[0], q.n[2]), 0], order: 'YXZ', pos: q.p, bone: o.bone });
}

// 스윕 표면에 달라붙는 타원 무늬(밝은 배, 가슴털, 얼굴 무늬). (a0, f0) 중심, da(각도)·df(고리 수) 반지름.
// 표면을 그대로 따라가므로 넓어도 뜨지 않는다. o: { lift, rings, seg, shape(th) → 반지름 배율, col2(가장자리 색) }
function surfPatch(B, surf, a0, f0, da, df, col, o = {}) {
  if (!surf) return;
  const lift = o.lift ?? 0.004, nr = o.rings ?? 3, seg = o.seg ?? 14, rig = B.rig, fmax = surf.n - 1;
  const pos = [], nor = [], cl = [], si = [], sw = [], idx = [];
  const put = (a, f, k) => {
    f = clamp(f, 0, fmax);
    const p = surf.point(a, f), n = surf.normal(a, f);
    p.addScaledVector(n, lift);
    if (surf.off) p.add(surf.off);
    pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z);
    _c0.set(o.col2 && k >= 1 ? o.col2 : col);
    cl.push(_c0.r, _c0.g, _c0.b);
    if (rig) {
      const e = Object.entries(surf.weights(f)).filter((x) => x[1] > 0.001).sort((x, y) => y[1] - x[1]).slice(0, 4);
      let sum = 0;
      for (const x of e) sum += x[1];
      for (let i = 0; i < 4; i++) { si.push(e[i] ? rig.index[e[i][0]] : 0); sw.push(e[i] ? e[i][1] / sum : 0); }
    }
  };
  put(a0, f0, 0);
  for (let k = 1; k <= nr; k++) {
    for (let j = 0; j < seg; j++) {
      const th = (j / seg) * TAU, s = (o.shape ? o.shape(th) : 1) * (k / nr);
      put(a0 + da * Math.cos(th) * s, f0 + df * Math.sin(th) * s, k / nr);
    }
  }
  for (let j = 0; j < seg; j++) idx.push(0, 1 + j, 1 + ((j + 1) % seg));
  for (let k = 1; k < nr; k++) {
    const r0 = 1 + (k - 1) * seg, r1 = 1 + k * seg;
    for (let j = 0; j < seg; j++) { const j1 = (j + 1) % seg; idx.push(r0 + j, r1 + j, r0 + j1, r0 + j1, r1 + j, r1 + j1); }
  }
  // 감는 방향을 표면 법선에 맞춘다
  _a.set(pos[3] - pos[0], pos[4] - pos[1], pos[5] - pos[2]);
  _b.set(pos[6] - pos[0], pos[7] - pos[1], pos[8] - pos[2]);
  _d.crossVectors(_a, _b);
  if (_d.x * nor[0] + _d.y * nor[1] + _d.z * nor[2] < 0) for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3));
  if (rig) {
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  }
  g.setIndex(idx);
  return B.add(g, null, {});
}

// 눈 깜빡임(눈 본의 세로 크기를 줄인다). 죽으면 감는다
function blinkEyes(m, dt) {
  const b = m.bones[m.eyesI];
  if (!b) return;
  let sy = 1, sx = 1;
  if (m.dead) sy = 0.12;
  else if (m.action?.name === 'sleep') sy = 0.08;
  else {
    m._blink -= dt;
    if (m._blink < 0) { if (m._blink < -0.11) m._blink = 1.6 + Math.random() * 4.2; else sy = 0.12; }
    else if (m.action && m.action.name === 'windup') { sy = 1.14; sx = 1.06; }
  }
  b.scale.set(sx, sy, 1);
}

// ------------------------------------------------------------------ 공격 동작 공통
function attackKind(a) {
  if (!a) return 'arc';
  if (a.shape === 'circle') return a.leap ? 'leap' : 'circle';
  if (a.shape === 'rect') return a.charge ? 'charge' : 'thrust';
  if (a.shape === 'proj') return 'proj';
  if (a.shape === 'ring') return 'circle';
  if (a.shape === 'haz') return a.pat === 'line' ? 'thrust' : 'circle';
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

// ================================================================== 두 발 몬스터 공통
function bipedDims(p = {}) {
  const d = { thigh: 0.3, shin: 0.3, ankle: 0.06, hipW: 0.12, legDrop: 0.04, spineY: 0.12, chestY: 0.2, shoulderY: 0.12, shoulderW: 0.26, neckY: 0.2, upperArm: 0.28, foreArm: 0.28, headR: 0.24, ...p };
  d.hipY = d.thigh + d.shin + d.legDrop;
  return d;
}
function bipedRigDef(d, extra = []) {
  return [
    ['root', null, 0, 0, 0], ['hips', 'root', 0, d.hipY, 0], ['spine', 'hips', 0, d.spineY, 0], ['chest', 'spine', 0, d.chestY, 0], ['head', 'chest', 0, d.neckY, 0],
    ['armL', 'chest', d.shoulderW, d.shoulderY, 0], ['foreL', 'armL', 0, -d.upperArm, 0], ['handL', 'foreL', 0, -d.foreArm, 0],
    ['armR', 'chest', -d.shoulderW, d.shoulderY, 0], ['foreR', 'armR', 0, -d.upperArm, 0], ['handR', 'foreR', 0, -d.foreArm, 0],
    ['legL', 'hips', d.hipW, -d.legDrop, 0], ['shinL', 'legL', 0, -d.thigh, 0], ['footL', 'shinL', 0, -(d.shin - d.ankle), 0],
    ['legR', 'hips', -d.hipW, -d.legDrop, 0], ['shinR', 'legR', 0, -d.thigh, 0], ['footR', 'shinR', 0, -(d.shin - d.ankle), 0],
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
// [y, rx, rz, 색?, x 밀기, z 밀기] 목록 → 세로 스윕
function column(B, x, z, pts, wAt, o = {}) {
  return B.sweep(pts.map((q) => ({ p: [x + (q[4] || 0), q[0], z + (q[5] || 0)], rx: q[1], rz: q[2], col: q[3] || undefined, w: wAt(q[0]) })), o);
}
const sup = (n) => (a) => Math.pow(Math.pow(Math.abs(Math.cos(a)), n) + Math.pow(Math.abs(Math.sin(a)), n), -1 / n);

// ================================================================== 도깨비(새끼 도깨비 · 도깨비 · 두억시니)
const GOBLIN = {
  imp: {
    dims: { thigh: 0.19, shin: 0.2, ankle: 0.05, hipW: 0.085, legDrop: 0.03, spineY: 0.1, chestY: 0.15, shoulderY: 0.085, shoulderW: 0.165, neckY: 0.15, upperArm: 0.2, foreArm: 0.19, headR: 0.25 },
    hip: [0.15, 0.135], belly: [0.19, 0.185, 0.04], chest: [0.165, 0.14], neck: 0.07, arm: [0.05, 0.043, 0.04, 0.048, 0.042], fist: 0.058, leg: [0.078, 0.066, 0.055, 0.06, 0.05], foot: [0.068, 0.04, 0.17],
    head: { w: 1.06, jaw: 0.9, hy: 0.86 }, eye: { w: 0.33, h: 0.35, a: 28, f: 3.25, roll: 0.12, pupil: 'round', pupilK: 0.95, hi: 1.25, lid: { y: 1.25, h: 0.7, tilt: 0.3 } },
    mouth: { w: 46, f: 1.7, h: 0.2, teeth: 1 }, nose: 0.1, ear: [0.32, 0.17], hornH: 0.36, hornR: 0.07, belt: '#d9c08a', skirt: 0.5,
    club: { len: 0.6, r0: 0.03, r1: 0.085 },
    stance: {
      spine: [0.2, 0, 0], head: [-0.16, 0, 0], legL: [-0.42, 0, 0.12], shinL: [0.8, 0, 0], legR: [-0.42, 0, -0.12], shinR: [0.8, 0, 0],
      armL: [-0.15, 0, 0.3], foreL: [-0.55, 0, 0], armR: [-0.35, 0, -0.26], foreR: [-1.0, 0, 0], handR: [0.25, 0, 0],
    },
    gait: { arm: 0.6, bounce: 1.3, armR: 0.25, lean: 0.3 },
    runOver: { armR: [-0.3, 0, -0.25], foreR: [-1.3, 0, 0], foreL: [-0.9, 0, 0] },
  },
  dokkaebi: {
    dims: { thigh: 0.29, shin: 0.3, ankle: 0.06, hipW: 0.14, legDrop: 0.04, spineY: 0.14, chestY: 0.24, shoulderY: 0.13, shoulderW: 0.33, neckY: 0.21, upperArm: 0.3, foreArm: 0.3, headR: 0.245 },
    hip: [0.24, 0.21], belly: [0.31, 0.3, 0.075], chest: [0.325, 0.235], neck: 0.11, arm: [0.11, 0.1, 0.08, 0.108, 0.085], fist: 0.105, leg: [0.135, 0.118, 0.092, 0.105, 0.082], foot: [0.105, 0.055, 0.26],
    head: { w: 1.1, jaw: 1.06, hy: 0.8 }, eye: { w: 0.34, h: 0.27, a: 29, f: 3.3, roll: 0.3, pupil: 'round', pupilK: 0.62, hi: 0.8, lid: { y: 0.98, h: 0.85, tilt: 0.34 } },
    mouth: { w: 56, f: 1.62, h: 0.26, teeth: 2 }, nose: 0.17, ear: [0.3, 0.15], hornH: 0.42, hornR: 0.075, belt: '#d9c08a', skirt: 0.55, hair: '#2a2028', bracelet: '#f0c03c',
    club: { len: 0.95, r0: 0.04, r1: 0.115, spikes: true },
    stance: {
      spine: [0.2, 0, 0], head: [-0.15, 0, 0], legL: [-0.3, 0, 0.14], shinL: [0.58, 0, 0], legR: [-0.3, 0, -0.14], shinR: [0.58, 0, 0],
      armL: [-0.1, 0, 0.36], foreL: [-0.45, 0, 0], armR: [-0.5, 0, -0.36], foreR: [-1.9, 0, 0],
    },
    gait: { arm: 0.55, hip: 1.6, armR: 0.12, lean: 0.24 },
    runOver: { armR: [-0.5, 0, -0.36], foreR: [-1.9, 0, 0], foreL: [-0.8, 0, 0], armL: [0, 0, 0.3] },
  },
};
GOBLIN.boss = {
  ...GOBLIN.dokkaebi,
  dims: { ...GOBLIN.dokkaebi.dims, shoulderW: 0.37, chestY: 0.26, headR: 0.25 },
  chest: [0.375, 0.26], belly: [0.33, 0.31, 0.07], arm: [0.13, 0.118, 0.092, 0.125, 0.098], fist: 0.12,
  eye: { ...GOBLIN.dokkaebi.eye, w: 0.4, h: 0.3, pupil: 'slit', pupilK: 1.3, hi: 0.7, lid: { y: 1.05, h: 0.8, tilt: 0.36 } }, hornH: 0.62, hornR: 0.09, belt: '#f0c03c', necklace: true, bracelet: '#f0c03c',
  club: { len: 1.15, r0: 0.046, r1: 0.14, spikes: true, bands: '#f0c03c' },
};

// ================================================================== 장승(걷는 나무 기둥)
// 몸통에 내려쓴 글씨
const TOTEM_TEXT = hangul('언덕지기');
function buildTotem(look) {
  const d = bipedDims({ thigh: 0.17, shin: 0.19, ankle: 0.05, hipW: 0.125, legDrop: 0.02, spineY: 0.3, chestY: 0.4, shoulderY: 0.1, shoulderW: 0.31, neckY: 0.26, upperArm: 0.3, foreArm: 0.3, headR: 0.29 });
  const yH = d.hipY, yW = yH + d.spineY, yC = yW + d.chestY, ySh = yC + d.shoulderY, yN = yC + d.neckY, R = d.headR, HH = 0.62;
  const L = { yH, yW, yC, ySh, yN };
  const ink = '#281d20', red = '#dd4630', paper = '#f6eed8';
  const ropeY = yN - 0.075, ropeR = 0.3;
  const strips = [[55, red, 0.3], [125, paper, 0.27], [15, paper, 0.21], [165, '#4577d6', 0.23], [235, red, 0.25], [305, paper, 0.22]];
  const eyeY = HH * 0.6, eyeZ = R * 0.95;
  const extra = [['eyes', 'head', 0, eyeY, eyeZ], ['wingL', 'head', R * 0.62, HH + 0.15, -R * 0.42], ['wingR', 'head', -R * 0.62, HH + 0.15, -R * 0.42], ['beard', 'head', 0, 0.03, R * 0.99]];
  const dangles = [
    { name: 'wingL', rest: [1, 0.12, -0.15], grav: 0.25, hold: 1.5, drag: 0.05, k: 120, damp: 5, max: 0.5 },
    { name: 'wingR', rest: [-1, 0.12, -0.15], grav: 0.25, hold: 1.5, drag: 0.05, k: 120, damp: 5, max: 0.5 },
    { name: 'beard', rest: [0, -1, 0.2], grav: 1, hold: 0.9, drag: 0.07, k: 70, damp: 6, max: 0.8, limit: (q) => { if (q.z < 0.08) q.z = 0.08; } },
  ];
  strips.forEach(([deg], i) => {
    const a = deg * D2R, ca = Math.cos(a), sa = Math.sin(a);
    extra.push(['strip' + i, 'chest', ca * (ropeR + 0.028), ropeY - yC - 0.02, sa * (ropeR + 0.028)]);
    dangles.push({ name: 'strip' + i, rest: [ca * 0.1, -1, sa * 0.1], grav: 1, hold: 0.4, drag: 0.09, k: 60, damp: 5, max: 1.2, limit: (q) => { const o = q.x * ca + q.z * sa; if (o < 0.05) { q.x += ca * (0.05 - o); q.z += sa * (0.05 - o); } } });
  });
  const rig = makeRig(bipedRigDef(d, extra));
  const B = new Builder(rig), G = new Builder(rig);

  const tw = chainW(['hips', 'spine', 'chest', 'head'], [yW, yC, yN], [0.1, 0.1, 0.04]), y0 = yH + 0.04, r0 = 0.262;
  carveTotem({ rig, B, G, d, L, look, HH, dangleStrips: { ropeY, ropeR, strips } });
  // 글씨 판: 붉은 테두리 + 흰 종이 + 먹 글씨(기둥과 같은 굵기의 보이지 않는 관 위에 붙인다)
  const body = column(new Builder(rig), 0, 0, [[yH - 0.14, r0, r0], [yH - 0.07, r0, r0], [yH - 0.02, r0, r0], [y0, r0, r0], [y0 + 0.2, r0, r0], [y0 + 0.4, r0, r0], [y0 + 0.6, r0, r0], [y0 + 0.8, r0, r0], [yN, r0, r0]], tw, { seg: 14 }), rect = sup(7);
  surfPatch(B, body, 90 * D2R, 5.05, 25 * D2R, 1.8, red, { seg: 16, rings: 2, lift: 0.006, shape: rect });
  surfPatch(B, body, 90 * D2R, 5.05, 21.5 * D2R, 1.65, paper, { seg: 16, rings: 2, lift: 0.012, shape: rect });
  TOTEM_TEXT.forEach((gl, i) => {
    const fc = 6.16 - i * 0.74;
    for (const [u0, v0, u1, v1] of gl) B.band(body, [[(90 - u0 * 14) * D2R, fc + v0 * 0.3], [(90 - u1 * 14) * D2R, fc + v1 * 0.3]], 0.02, ink, { lift: 0.017, sub: 1 });
  });

  const geometry = B.build();
  return { rig, dims: d, geometry, glowGeometry: G.build(), height: geometry.boundingBox.max.y, dangles };
}

// ================================================================== 석상 병사(무인석)
function buildStatue(look) {
  const d = bipedDims({ thigh: 0.27, shin: 0.29, ankle: 0.07, hipW: 0.14, legDrop: 0.04, spineY: 0.16, chestY: 0.26, shoulderY: 0.13, shoulderW: 0.335, neckY: 0.2, upperArm: 0.29, foreArm: 0.27, headR: 0.26 });
  const yH = d.hipY, yW = yH + d.spineY, yC = yW + d.chestY, ySh = yC + d.shoulderY, yN = yC + d.neckY, R = d.headR;
  const L = { yH, yW, yC, ySh, yN };
  const stone = '#a9b5b6', stoneD = '#6f7c86', stoneL = '#d3dcd8', armor = '#6b7b8b', dark = '#3b4650', moss = '#86c25c', red = '#d8402f', redL = '#f08a5a', glow = look.eyes;
  const hc = [0, R * 0.82, 0.01];
  const FA = (deg, sx) => (90 - sx * deg) * D2R;
  const SP = -0.085;                                      // 창 자루가 지나는 손 안 높이
  const hy = hc[1] + R * 0.3;                             // 투구 챙 높이
  const extra = [['tassel', 'head', 0, hy + R * 1.3, hc[2] - 0.02], ['spt', 'handR', 0, SP, 1.08]];
  const dangles = [
    { name: 'tassel', rest: [0, -0.35, -1], grav: 0.9, hold: 0.9, drag: 0.08, k: 60, damp: 6, max: 1.0 },
    { name: 'spt', rest: [0, -0.3, -1], grav: 1, hold: 0.25, drag: 0.08, k: 60, damp: 6, max: 1.6 },
  ];
  const rig = makeRig(bipedRigDef(d, extra));
  const B = new Builder(rig), G = new Builder(rig);
  carveStatue({ rig, B, G, d, L, look });
  { const dir = norm3([0, -0.35, -1]); for (const [x, k] of [[0, 1], [0.02, 0.8], [-0.02, 0.85]]) tuft(B, [x, 0, 0], [x * 2 + dir[0] * 0.34 * k, dir[1] * 0.34 * k, dir[2] * 0.34 * k], R * 0.14, R * 0.12, red, { bone: 'tassel', ref: [1, 0, 0], tip: redL, bend: [0, 0.06, 0], seg: 7, capSeg: 2 }); }
  // ---- 돌창(손 +Z 방향)
  if (look.weapon) {
    const sp = (z) => [0, SP, z];
    B.sweep([[-0.76, 0.02], [-0.71, 0.038], [-0.64, 0.027], [1.1, 0.027]].map(([z, r]) => ({ p: sp(z), r, col: dark })), { seg: 6, bone: 'handR', ref: [0, 1, 0], capStart: 'round', capSeg: 1 });
    B.sweep([[1.06, 0.03], [1.09, 0.055], [1.15, 0.055], [1.18, 0.03]].map(([z, r]) => ({ p: sp(z), r, col: stoneL })), { seg: 6, bone: 'handR', ref: [0, 1, 0] });
    B.sweep([[1.16, 0.03, 0.02], [1.28, 0.095, 0.026], [1.44, 0.07, 0.022], [1.62, 0.012, 0.008]].map(([z, rx, rz]) => ({ p: sp(z), rx, rz, col: stoneL })), { seg: 6, bone: 'handR', ref: [0, 1, 0], capEnd: 'round', capSeg: 1, capLen: 0.03 });
    G.sweep([[1.2, 0.02, 0.031], [1.34, 0.02, 0.031], [1.54, 0.006, 0.014]].map(([z, rx, rz]) => ({ p: sp(z), rx, rz, col: glow })), { seg: 4, bone: 'handR', ref: [0, 1, 0] });
    tuft(B, [0, 0, 0], [0, -0.07, -0.22], 0.05, 0.035, red, { bone: 'spt', ref: [1, 0, 0], tip: redL, seg: 5 });
  }

  const geometry = B.build();
  return { rig, dims: d, geometry, glowGeometry: G.build(), height: geometry.boundingBox.max.y, dangles };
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

// ------------------------------------------------------------------ 두 발 몬스터 모델
const BIPED_LEGS = ['legL', 'shinL', 'footL', 'legR', 'shinR', 'footR', 'hips'];
const BIPED_DEAD = {
  hips: [-1.45, 0, 0.08], spine: [-0.08, 0.1, 0], head: [-0.25, 0.4, 0],
  armL: [0.2, 0, 1.2], foreL: [-0.4, 0, 0], armR: [0.3, 0, -1.0], foreR: [-0.7, 0, 0], handR: [1.9, 0, 0],
  legL: [-0.1, 0, 0.22], shinL: [0.25, 0, 0], legR: [0.05, 0, -0.14], shinR: [0.1, 0, 0],
};

// 살갗·나무·돌·털·비늘: 붓자국 결과 윤기를 달리한 재질
const SKIN = { rim: 0.62, detail: { s: 1.5, a: 0.3, w: 0.36 }, spec: { k: 0.035, p: 18 } };
const WOOD = { rim: 0.5, detail: { s: 0.8, a: 0.6, w: 0.45, y: 0.16 } };
const STONE = { rim: 0.5, detail: { s: 0.62, a: 0.5, w: 0.5 } };
const FUR = { rim: 0.75, detail: { s: 3.4, a: 0.2, w: 0.32, fur: true } };
const SLIME = { rim: 0.6, detail: { s: 1.4, a: 0.3, w: 0.4 }, spec: { k: 0.1, p: 26 } };
const SCALE = { rim: 0.7, detail: { s: 1.4, a: 0.16, w: 0.2 }, spec: { k: 0.1, p: 30 } };
class BipedMonster extends RigModel {
  constructor(proto) {
    const body = proto.body, cfg = proto.cfg;
    super({ rig: body.rig, geometry: body.geometry, glowGeometry: body.glowGeometry || null, scale: cfg.scale || 1, height: body.height, toon: cfg.toon || SKIN });
    const rig = this.rig;
    this.proto = proto;
    this.dims = body.dims;
    this.I = rig.index;
    this.gait = { stride: 1, width: 1, kick: 1, arm: 0.6, armL: 1, armR: 1, lean: 0.2, hip: 1.2, twist: 1, bounce: 1, idle: 1, look: 1, ...cfg.gait };
    this.stance = makePose(rig, null, cfg.stance || {});
    this.runPose = makePose(rig, null, {
      spine: [this.gait.lean, 0, 0], head: [-this.gait.lean * 0.5, 0, 0],
      foreL: [-1.05, 0, 0], foreR: [-1.05, 0, 0], armL: [0, 0, 0.1], armR: [0, 0, -0.1],
      ...(cfg.runOver || {}),
    });
    this.legMask = makeMask(rig, BIPED_LEGS);
    this.rollBone = rig.index.hips;
    this.deadPose = makePose(rig, null, { ...BIPED_DEAD, root: [0, -(this.dims.hipY - (cfg.lie ?? 0.2)), -0.25], ...(cfg.deadOver || {}) });
    this.waddle = cfg.waddle || 0;               // 뒤뚱거림
    this.soft = 1 - (cfg.stiff || 0);            // 0 이면 몸통이 휘지 않는다(나무·돌)
    this.calmW = 0.6;
    this.S = this.stance;
    const fl = cfg.foot || 0.12;
    bipedLegs(this, this.dims, fl, fl * 0.55);
    this.rest = restFeet(this, this.stance);
    this.eyesI = rig.index.eyes;
    this._blink = 0.5 + Math.random() * 4;
    for (const dg of body.dangles || []) this.addDangle(dg.name, dg);
  }

  locomotion(P, t, m, dt) {
    P.set(this.stance);
    bipedGait(this, P, t, m, dt);
  }

  groundOffset(P) { return bipedGround(this, P); }

  applyPose(P, groundW) {
    super.applyPose(P, groundW);
    const I = this.I, b = this.bones;
    // 허리 회전을 허리와 가슴에 나눈다(등이 부드럽게 휜다)
    const sp = b[I.spine].rotation, ch = b[I.chest].rotation;
    ch.set(ch.x + sp.x * 0.42, ch.y + sp.y * 0.45, ch.z + sp.z * 0.42);
    sp.set(sp.x * 0.58, sp.y * 0.55, sp.z * 0.58);
    // 발바닥은 되도록 땅과 나란하게
    const k = 1 - this.deadW, hx = P[I.hips * 3];
    for (const g of this.legs) b[g.fi / 3].rotation.x = footAngle(P, g, hx) * k;
  }

  afterUpdate(dt) { blinkEyes(this, dt); }

  resolveAction(name, opts) { return resolveMonsterAction(this, name, opts); }
}

// 발 없이 떠다닌다
const floating = (m) => { const up = m.afterUpdate; let t = Math.random() * 9; m.afterUpdate = (dt) => { up.call(m, dt); t += dt; if (!m.dead) m.bones[0].position.y += 0.1 + Math.sin(t * 1.9) * 0.05; }; };
function bipedProto(def, look) {
  let body, cfg, defs, init = null;
  const scale = look.scale || 1;
  if (look.snow && look.snow !== 'imp') {
    const q = northBiped(look, bipedDefs);
    body = q.body; cfg = { scale, ...q.cfg }; init = q.form ? mireukForm : q.init; defs = q.defs;
  } else if (look.reed) {
    const q = reedBiped(look, bipedDefs);
    body = q.body; cfg = { scale, ...q.cfg }; init = q.init; defs = q.defs;
  } else if (look.miri || look.arch === 'golem') {
    const q = miriBiped(look, bipedDefs);
    body = q.body; cfg = { scale, ...q.cfg }; init = q.init; defs = q.defs;
  } else if (look.late) {
    const q = lateBiped(look, bipedDefs);
    body = q.body; cfg = { scale, ...q.cfg }; init = q.init; defs = q.defs;
  } else if (look.dusk) {
    const q = duskBiped(look, bipedDefs);
    body = q.body; cfg = { scale, ...q.cfg }; init = q.init; defs = q.defs;
  } else if (look.sea || look.buddha) {
    const q = dunBiped(look);
    body = q.body; cfg = { scale, ...q.cfg }; init = q.init; defs = bipedDefs({ spinCircle: look.sea === 'crab' });
  } else if (def.id === 'geuseundae') {
    body = buildShade(look); init = floating;
    cfg = {
      scale, toon: { rim: 0.9, detail: { s: 0.8, a: 0.2, w: 0.3 } }, lie: 0.16,
      stance: { spine: [0.2, 0, 0], head: [-0.06, 0, 0], armL: [-0.5, 0, 0.24], foreL: [-0.6, 0, 0], handL: [0.3, 0, 0], armR: [-0.4, 0, -0.24], foreR: [-0.65, 0, 0], handR: [0.3, 0, 0] },
      gait: { arm: 0.2, bounce: 0.35, lean: 0.35, kick: 0.2, hip: 0.4, twist: 0.4 },
      runOver: { armL: [-0.9, 0, 0.3], armR: [-0.8, 0, -0.3], foreL: [-0.4, 0, 0], foreR: [-0.4, 0, 0] },
    };
    defs = bipedDefs({ spinCircle: true });
  } else if (look.totem) {
    body = buildTotem(look);
    cfg = {
      scale, toon: WOOD, waddle: 0.13, stiff: 1, lie: 0.29,
      stance: { armL: [0.05, 0, 0.3], foreL: [-0.35, 0, 0], armR: [0.05, 0, -0.3], foreR: [-0.35, 0, 0], legL: [0, 0, 0.1], legR: [0, 0, -0.1] },
      gait: { kick: 0.5, arm: 0.3, lean: 0.06, look: 0.4, bounce: 1.6 },
      runOver: { foreL: [-0.5, 0, 0], foreR: [-0.5, 0, 0] },
      deadOver: { legL: [0.2, 0, 0.2], legR: [0.2, 0, -0.2] },
    };
    defs = bipedDefs({ spinCircle: true });
  } else if (look.stone) {
    body = buildStatue(look);
    cfg = {
      scale, toon: STONE, waddle: 0.04, stiff: 0.8, lie: 0.24,
      stance: { armR: [-0.35, 0, -0.12], foreR: [-1.0, 0, 0], handR: [-0.22, 0, 0], armL: [0.03, 0, 0.1], foreL: [-0.2, 0, 0], legL: [0, 0, 0.05], legR: [0, 0, -0.05] },
      gait: { kick: 0.6, arm: 0.3, armR: 0, lean: 0.05, look: 0.2 },
      runOver: { armR: [-0.35, 0, -0.12], foreR: [-1.0, 0, 0], handR: [-0.22, 0, 0], foreL: [-0.4, 0, 0] },
    };
    defs = bipedDefs();
  } else {
    body = buildFolk(look, look.snow === 'imp' ? 'nundo' : def.boss ? 'boss' : def.id in FOLK ? def.id : look.bulky ? 'dokkaebi' : 'imp');
    cfg = { scale, ...body.cfg };
    defs = bipedDefs();
  }
  const I = body.rig.index;
  return {
    body, cfg, defs, compiled: new Map(), kinds: (def.attacks || []).map(attackKind), shake: [I.spine, I.head],
    create() { const m = new BipedMonster(this); init?.(m, body); return m; },
  };
}

// ================================================================== 네 발 짐승
// 몸통은 꼬리 쪽(-Z) → 가슴(+Z)으로 이어지는 매끈한 관 하나. body 고리: [z, y(H 기준), 반폭, 반높이]
const QUAD = {
  otter: {
    legU: 0.13, legD: 0.14, sw: 0.105, zF: 0.27, zB: -0.29, legR: [0.066, 0.05, 0.043], paw: [0.06, 0.03, 0.105], pawH: 0.036, haunch: 0.105, shoulder: 0.085,
    body: [[-0.4, 0.02, 0.1, 0.1], [-0.3, 0.02, 0.14, 0.14], [0, 0.02, 0.145, 0.145]],
    neckAt: [0.07, 0.34], headAt: [0.11, 0.17], jawAt: [-0.05, 0.05], eyesAt: [0.05, 0.1], headK: 1.16,
    tailAt: [0.02, -0.42], tailSway: 0.2, tailF: 1.5,
    stance: { body: [-0.05, 0, 0], neck: [-0.1, 0, 0], head: [0.13, 0, 0], legF: [0.1, 0, 0], shinF: [-0.16, 0, 0], legB: [-0.32, 0, 0], shinB: [0.55, 0, 0] },
  },
  boar: {
    legU: 0.24, legD: 0.2, sw: 0.2, zF: 0.34, zB: -0.36, legR: [0.115, 0.085, 0.066], paw: [0.072, 0.048, 0.1], pawH: 0.058, haunch: 0.16, shoulder: 0.14,
    body: [[-0.62, 0.04, 0.13, 0.15], [-0.5, 0.01, 0.28, 0.3], [-0.24, 0, 0.33, 0.35], [0.04, 0.02, 0.35, 0.38], [0.28, 0.05, 0.355, 0.41], [0.48, 0.04, 0.31, 0.37], [0.6, 0.02, 0.24, 0.3]],
    neck: [[0.04, 0.44, 0.3, 0.35], [0.01, 0.56, 0.27, 0.31], [-0.01, 0.66, 0.24, 0.26]],
    neckAt: [0.0, 0.55], headAt: [-0.02, 0.1], jawAt: [-0.13, 0.1], eyesAt: [0.075, 0.14], headK: 1,
    tailAt: [0.14, -0.6], tailSway: 0.35, tailF: 5,
    stance: { neck: [0.1, 0, 0] },
  },
  wolf: {
    legU: 0.3, legD: 0.3, sw: 0.14, zF: 0.32, zB: -0.34, legR: [0.1, 0.07, 0.055], paw: [0.072, 0.046, 0.15], pawH: 0.056, haunch: 0.15, shoulder: 0.12,
    body: [[-0.54, 0.05, 0.1, 0.11], [-0.44, 0.04, 0.195, 0.2], [-0.25, 0.04, 0.205, 0.2], [-0.05, 0.03, 0.205, 0.205], [0.15, 0, 0.24, 0.265], [0.33, -0.01, 0.25, 0.29], [0.47, 0.02, 0.2, 0.25], [0.55, 0.04, 0.13, 0.17]],
    neck: [[0.03, 0.36, 0.2, 0.23], [0.13, 0.45, 0.18, 0.2], [0.24, 0.54, 0.16, 0.17], [0.32, 0.62, 0.14, 0.145]],
    neckAt: [0.13, 0.45], headAt: [0.21, 0.2], jawAt: [-0.085, 0.08], eyesAt: [0.05, 0.13], headK: 1.28,
    tailAt: [0.1, -0.52], tailSway: 0.22, tailF: 1.6,
    stance: { neck: [0.06, 0, 0], legF: [0.1, 0, 0], shinF: [-0.16, 0, 0], legB: [-0.28, 0, 0], shinB: [0.5, 0, 0] },
  },
  fox: {
    legU: 0.26, legD: 0.26, sw: 0.115, zF: 0.28, zB: -0.3, legR: [0.078, 0.054, 0.042], paw: [0.054, 0.036, 0.115], pawH: 0.044, haunch: 0.12, shoulder: 0.095,
    body: [[-0.46, 0.035, 0.08, 0.09], [-0.38, 0.03, 0.16, 0.165], [-0.2, 0.03, 0.165, 0.165], [-0.02, 0.025, 0.165, 0.17], [0.15, 0, 0.19, 0.21], [0.3, 0, 0.195, 0.225], [0.42, 0.02, 0.16, 0.195], [0.49, 0.035, 0.105, 0.135]],
    neck: [[0.02, 0.3, 0.155, 0.18], [0.1, 0.39, 0.135, 0.155], [0.2, 0.47, 0.115, 0.13], [0.27, 0.535, 0.105, 0.115]],
    neckAt: [0.1, 0.39], headAt: [0.19, 0.16], jawAt: [-0.085, 0.08], eyesAt: [0.05, 0.13], headK: 1.18,
    tailAt: [0.08, -0.44], tailSway: 0.16, tailF: 1.3,
    stance: { neck: [0.02, 0, 0], legF: [0.1, 0, 0], shinF: [-0.16, 0, 0], legB: [-0.28, 0, 0], shinB: [0.5, 0, 0] },
  },
  tiger: {
    legU: 0.36, legD: 0.32, sw: 0.19, zF: 0.44, zB: -0.48, legR: [0.13, 0.095, 0.08], paw: [0.105, 0.06, 0.19], pawH: 0.07, haunch: 0.2, shoulder: 0.17,
    body: [[-0.76, 0.04, 0.14, 0.16], [-0.62, 0.02, 0.265, 0.28], [-0.32, 0.02, 0.275, 0.275], [-0.04, 0.02, 0.27, 0.275], [0.24, 0.01, 0.31, 0.335], [0.5, 0.03, 0.32, 0.36], [0.68, 0.05, 0.26, 0.31], [0.78, 0.07, 0.17, 0.21]],
    neck: [[0.06, 0.52, 0.27, 0.31], [0.14, 0.64, 0.25, 0.27], [0.22, 0.74, 0.23, 0.24], [0.27, 0.82, 0.21, 0.215]],
    neckAt: [0.14, 0.64], headAt: [0.14, 0.22], jawAt: [-0.105, 0.09], eyesAt: [0.06, 0.15], headK: 1.22,
    tailAt: [0.1, -0.73], tailSway: 0.3, tailF: 1.4,
    stance: { neck: [0.08, 0, 0], legF: [0.08, 0, 0], shinF: [-0.12, 0, 0], legB: [-0.24, 0, 0], shinB: [0.42, 0, 0] },
  },
};

function quadPalette(kind, look, boss) {
  const eyes = look.eyes;
  if (look.iron) return { eyes, ...IRON.pal };
  if (look.pal) return { eyes, ...look.pal };
  if (look.miri) return { eyes, ...OX_PAL };
  if (look.first) return { eyes, ...FIRST_PAL };
  if (look.late) return LATE_PAL[look.late](look);
  { const p = NORTH_PAL[look.snow || (look.toad ? 'toad' : look.deer ? 'deer' : '')]; if (p) return p(look); }
  if (kind === 'boar') return { body: '#84552f', back: '#5e3a22', belly: '#6b4428', leg: '#4a2f20', paw: '#2a1c16', muzzle: '#a3704a', snout: '#e0a090', crest: '#3a2318', earIn: '#b07a62', nose: '#5a2e2a', eyes, lid: '#5e3a22' };
  if (kind === 'wolf' && look.glow) return { body: '#7a2418', back: '#3c1412', belly: '#ff9a48', leg: '#5a1a14', sock: '#34110f', paw: '#2a0e0e', toe: '#ff8a3a', earIn: '#ff8a3a', nose: '#140a0a', eyes, lid: '#2c0f0e', tip: '#ffb04a', tailBase: '#3c1412', glow: look.glow };      // 불개
  if (kind === 'wolf') return { body: '#8b96b0', back: '#59637f', belly: '#f0f3f8', leg: '#8b96b0', sock: '#aab3c8', paw: '#c9d0de', toe: '#e9edf4', earIn: '#e3aab4', nose: '#1f1c26', eyes, lid: '#454d66', tip: '#f0f3f8', tailBase: '#59637f' };
  if (kind === 'fox') {
    if (boss) return { body: '#f7f4ee', back: '#e6e1ec', belly: '#ffffff', leg: '#f7f4ee', sock: null, paw: '#f7f4ee', earIn: '#f0a0b0', earTip: '#e0445e', nose: '#3a2630', eyes, lid: '#e0445e', mark: '#e0445e', tip: '#cfeaff', glow: look.glow };
    return { body: '#f2812a', back: '#d9641c', belly: '#fff3de', leg: '#f2812a', sock: '#4a2a22', paw: '#3a201a', earIn: '#ffd9c0', earTip: '#3a201a', nose: '#2a1a1a', eyes, lid: '#b84d14', tip: '#fff3de', glow: look.glow };
  }
  if (look.tiger) return { body: '#23222e', back: '#191822', belly: '#403e55', leg: '#23222e', paw: '#191822', muzzle: '#4e4b66', earIn: '#5a2030', nose: '#6a2a2a', eyes, lid: '#101016', stripe: mix(look.stripes, look.glow, 0.6), glowStripes: true, glow: look.glow, ruff: '#34323f' };
  return { body: '#33313f', back: '#262431', belly: '#5b5876', leg: '#33313f', paw: '#262431', muzzle: '#6a6788', earIn: '#8f74e6', nose: '#4a3a66', eyes, lid: '#1b1a24', stripe: '#9478ee', glow: look.glow, ruff: '#454257' };
}

// ---- 꼬리 사슬 계획: tails: [{ chain, base:[x,y,z](body 본 기준), pts: [[x,y,z]...] (base 에서 이어지는 마디 끝점들) }]
function planTails(kind, look, s, boss) {
  const tails = [];
  const mk = (chain, base, dirs, lens) => {
    const pts = [];
    let p = base;
    dirs.forEach((d, i) => { p = add3(p, norm3(d), lens[i]); pts.push(p); });
    tails.push({ chain, base, pts });
  };
  const b0 = [0, s.tailAt[0], s.tailAt[1]];
  if (kind === 'fox') {
    const n = look.tails || 1, wide = n > 3;
    const spread = wide ? 1.32 : 0.6, len = wide ? 0.36 : 0.27;
    for (let i = 0; i < n; i++) {
      const f = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
      const phi = f * spread, sn = Math.sin(phi), cs = Math.cos(phi);
      const chain = n === 1 ? 'A' : f > 0.34 ? 'B' : f < -0.34 ? 'C' : 'A';
      const lk = 1 - Math.abs(f) * (wide ? 0.16 : 0.1) + (wide && i % 2 ? 0.07 : 0);
      const up = wide ? 1 : 0.6, bk = wide ? 0.7 : 0.9;
      const d3 = wide ? [sn * up * 1.25, cs * up * 1.3 + 0.35, 0.12] : [sn * up * 1.3, cs * up * 0.75 + 0.25, -0.75];
      mk(chain, add3(b0, [sn * 0.05, (cs - 1) * 0.03, 0]), [[sn * up * 0.7, cs * up * 0.75, -bk], [sn * up * 1.1, cs * up * 1.25 + 0.2, -bk * 0.5], d3], [len * lk, len * 1.05 * lk, len * 1.0 * lk]);
    }
  } else if (kind === 'wolf') mk('A', b0, [[0, -0.3, -1], [0, -0.6, -1], [0, -0.5, -1]], [0.2, 0.22, 0.22]);
  else if (kind === 'otter') mk('A', b0, [[0, -0.35, -1], [0, -0.3, -1], [0, 0.05, -1]], [0.24, 0.23, 0.2]);
  else if (kind === 'tiger') mk('A', b0, [[0, -0.55, -1], [0, -0.75, -0.8], [0, 0.1, -1], [0, 0.9, -0.6]], [0.34, 0.34, 0.32, 0.26]);
  else if (s.tail) mk('A', b0, ...s.tail);
  else mk('A', b0, [[0, 0.5, -1], [0, -0.5, -1]], [0.09, 0.13]);
  return tails;
}

function buildQuad(def, look) {
  const kind = look.late || (look.miri ? 'ox' : look.otter ? 'otter' : look.toad ? 'toad' : look.deer ? 'deer' : look.tusks ? 'boar' : (look.stripes || look.tiger) ? 'tiger' : look.tails ? 'fox' : 'wolf');
  const s = kind === 'ox' ? OX : QUAD[kind] || NORTH_QUAD[kind] || LATE_QUAD[kind];
  const boss = !!def.boss;
  const P = quadPalette(kind, look, boss);
  const H = s.legU + s.legD + 0.04;
  const hk = s.headK || 1;

  // ---- 뼈대
  const tails = planTails(kind, look, s, boss);
  const chains = [...new Set(tails.map((t) => t.chain))].sort();
  const nSeg = tails[0].pts.length;
  const joints = {};
  for (const c of chains) {
    const list = tails.filter((t) => t.chain === c);
    const js = [];
    for (let k = -1; k < nSeg - 1; k++) {
      const m = [0, 0, 0];
      for (const t of list) { const p = k < 0 ? t.base : t.pts[k]; m[0] += p[0] / list.length; m[1] += p[1] / list.length; m[2] += p[2] / list.length; }
      js.push(m);
    }
    joints[c] = js;
  }
  const rigDef = [
    ['root', null, 0, 0, 0], ['body', 'root', 0, H, 0], ['chest', 'body', 0, 0, 0],
    ['neck', 'chest', 0, s.neckAt[0], s.neckAt[1]], ['head', 'neck', 0, s.headAt[0], s.headAt[1]],
    ['jaw', 'head', 0, s.jawAt[0] * hk, s.jawAt[1] * hk], ['eyes', 'head', 0, s.eyesAt[0] * hk, s.eyesAt[1] * hk],
  ];
  const LEGS = [['FL', 'chest', 1, s.zF], ['FR', 'chest', -1, s.zF], ['BL', 'body', 1, s.zB], ['BR', 'body', -1, s.zB]];
  for (const [n, par, sx, z] of LEGS) {
    rigDef.push(['leg' + n, par, sx * s.sw, -0.04, z], ['shin' + n, 'leg' + n, 0, -s.legU, 0], ['paw' + n, 'shin' + n, 0, -(s.legD - s.pawH), 0]);
  }
  const dangles = look.iron ? [...IRON.dangles] : [];
  if (look.iron) rigDef.push(...IRON.bones);
  for (const c of chains) {
    const js = joints[c];
    js.forEach((j, k) => {
      const prev = k ? js[k - 1] : [0, 0, 0];
      rigDef.push(['tail' + c + (k + 1), k ? 'tail' + c + k : 'body', j[0] - prev[0], j[1] - prev[1], j[2] - prev[2]]);
      if (k > 0) {
        const list = tails.filter((t) => t.chain === c);
        const d = [0, 0, 0];
        for (const t of list) { const a = t.pts[k - 1], b = t.pts[k]; d[0] += b[0] - a[0]; d[1] += b[1] - a[1]; d[2] += b[2] - a[2]; }
        dangles.push({ name: 'tail' + c + (k + 1), rest: norm3(d), ...(kind === 'tiger' ? { grav: 0.12, hold: 1.3, drag: 0.09, k: 50, damp: 5, max: 0.9, sway: 0.07 } : kind === 'boar' ? { grav: 0.5, hold: 0.8, drag: 0.1, k: 80, damp: 5, max: 1.2, sway: 0.1 } : { grav: 0.16, hold: 1, drag: 0.07, k: 55, damp: 5.5, max: 0.75, sway: 0.05 }) });
      }
    });
  }
  const rig = makeRig(rigDef);
  const B = new Builder(rig), G = new Builder(rig);
  const SB = P.glowStripes ? G : B, lift = P.glowStripes ? 0.008 : 0.005;
  const D = D2R;

  { const c = { id: def.id, B, G, rig, H, s, P, K: hk, kind, look, boss, tails, nSeg }; sculpt(c); if (look.first) firstTiger(c); }
  const geometry = B.build();
  const glowGeometry = G.build();
  const height = geometry.boundingBox.max.y;
  const I = rig.index;
  const bb = geometry.boundingBox;
  const rad = Math.max(bb.max.z, -bb.min.z, height) * 1.25 + 0.5;

  // 자세·죽음 포즈
  const stance = makePose(rig, null, qx(s.stance || {}, chains));
  const bw = s.body[2][2];
  const deadPose = makePose(rig, stance, qx({
    root: [0, -(H - bw * 0.92), 0], body: [0, 0, 1.45], chest: [0, 0.12, 0.05], neck: [0.25, 0, 0.15], head: [0.1, 0, 0.25], jaw: [0.35, 0, 0],
    legFL: [-0.35, 0, 0.1], shinFL: [0.5, 0, 0], legFR: [0.2, 0, 0], shinFR: [0.3, 0, 0], legBL: [0.3, 0, 0.1], shinBL: [0.3, 0, 0], legBR: [-0.2, 0, 0], shinBR: [0.5, 0, 0],
    tail1: [-0.3, 0, 0],
  }, chains));

  return {
    kind, toon: kind === 'toad' ? SLIME : look.first ? { ...FUR, hue: true } : look.otter ? { ...FUR, rim: 0.24 } : null, rig, geometry, glowGeometry, height, scale: look.scale || 1, stance, deadPose, dangles,
    bound: new THREE.Sphere(new THREE.Vector3(0, height * 0.5, 0), rad),
    q: { kick: 1, ...s, H, chains, tailBones: chains.map((c) => I['tail' + c + '1']) },
    legMask: makeMask(rig, LEGS.flatMap(([n]) => ['leg' + n, 'shin' + n, 'paw' + n])),
    defs: quadDefs(kind, chains), compiled: new Map(), kinds: (def.attacks || []).map(attackKind), shake: [I.head, I.chest],
    create() { const m = new QuadModel(this); if (look.iron) ironForm(m); if (look.first) firstForm(m); if (look.miri) oxForm(m); return m; },
  };
}

// 포즈 줄임말: legF/shinF/legB/shinB → 좌우, tail1 → 모든 꼬리 사슬(넷째 값은 여러 꼬리를 부채꼴로 벌리는 정도)
function qx(o, chains) {
  const r = {};
  for (const k in o) {
    const v = o[k];
    if (k === 'legF') { r.legFL = v; r.legFR = v; }
    else if (k === 'shinF') { r.shinFL = v; r.shinFR = v; }
    else if (k === 'legB') { r.legBL = v; r.legBR = v; }
    else if (k === 'shinB') { r.shinBL = v; r.shinBR = v; }
    else if (k === 'tail1') {
      for (const c of chains) {
        const fan = c === 'B' ? -1 : c === 'C' ? 1 : 0;
        r['tail' + c + '1'] = [v[0], (v[1] || 0) + fan * (v[3] || 0), v[2] || 0];
      }
    } else if (k === 'tail2') { /* 꼬리 뒷마디는 관성으로 따라온다 */ } else r[k] = v;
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
  const ROAR = X({ root: [0, 0, 0.12], body: [0.06, 0, 0], chest: [-0.16, 0, 0], neck: [0.16, 0, 0], head: [-0.4, 0, 0], jaw: [1.15, 0, 0], legFL: [-0.42, 0, 0.2], legFR: [-0.42, 0, -0.2], shinF: [0.12, 0, 0], legB: [0.12, 0, 0], shinB: [0.5, 0, 0], tail1: [0.95, 0, 0, 0.35], tail2: [0.45, 0, 0] });
  const SLEEP = X({ root: [0, -0.34, 0], body: [0.02, 0, 0], chest: [0.1, 0.1, 0], neck: [0.52, 0.3, 0], head: [-0.1, 0.1, 0.12], jaw: [0.02, 0, 0], legF: [-1.35, 0, 0], shinF: [0.5, 0, 0], legB: [-1.25, 0, 0], shinB: [1.9, 0, 0], tail1: [-0.3, 0.8, 0], tail2: [0, 0.8, 0] });
  // 고개지기 범: 엉덩이를 깔고 앉는다 | 앞발 하나를 내민다 | 받아먹는다
  const SIT = { root: [0, -0.3, -0.16], body: [-0.72, 0, 0], chest: [-0.08, 0, 0], neck: [0.42, 0, 0], head: [0.22, 0, 0], jaw: [0.04, 0, 0], legF: [0.74, 0, 0], shinF: [0.02, 0, 0], legB: [-0.92, 0, 0.0], shinB: [1.5, 0, 0], tail1: [1.0, 0.9, 0], tail2: [0.1, 0.9, 0] };
  const SITQ = X(SIT), BEG = X({ ...SIT, chest: [-0.08, 0.1, 0], neck: [0.36, -0.05, 0], head: [0.2, 0, 0.16], jaw: [0.22, 0, 0], legF: undefined, shinF: undefined, legFL: [0.74, 0, 0], shinFL: [0.02, 0, 0], legFR: [-0.95, 0, -0.1], shinFR: [0.5, 0, 0] }), EAT = X({ ...SIT, neck: [0.2, 0, 0], head: [-0.2, 0, 0], jaw: [0.7, 0, 0] });
  const CLING = X({ body: [0, 0, 0], chest: [0.12, 0, 0], neck: [-0.5, 0, 0], head: [-0.15, 0, 0], jaw: [0.45, 0, 0], legFL: [-1.0, 0, -0.12], legFR: [-1.0, 0, 0.12], shinF: [0.8, 0, 0], legBL: [-0.5, 0, -0.1], legBR: [-0.5, 0, 0.1], shinB: [0.9, 0, 0], tail1: [-0.7, 0, 0], tail2: [-0.3, 0, 0] });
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
    // 앞발을 버티고 목을 뽑아 울부짖는다 | 네 다리를 접고 엎드려 잔다 | 줄을 끌어안고 기어오른다(m.climbT 에 맞춰 다리를 번갈아 뻗는다)
    roar: { keys: [[0.2, X({ root: [0, 0, -0.12], body: [0.1, 0, 0], chest: [0.12, 0, 0], neck: [-0.1, 0, 0], jaw: [0.1, 0, 0], legF: [-0.35, 0, 0], shinF: [0.8, 0, 0], legB: [-0.3, 0, 0], shinB: [0.6, 0, 0], tail1: [0.4, 0, 0, 0.2] }), 'out'], [0.36, ROAR, 'snap'], [0.86, ROAR], [1, {}, 'io']], fn(Q, u, t, m) { if (u < 0.3 || u > 0.9) return; const I = m.I, k = Math.sin(t * 38) * 0.03; Q[I.neck * 3 + 1] += k * 2 + 0.16 * Math.sin(t * 3.4); Q[I.head * 3 + 2] += k; Q[I.jaw * 3] += k * 1.5; } },
    sleep: { loop: true, keys: [[0, SLEEP], [1, SLEEP]], fn(Q, u, t, m) { Q[m.I.chest * 3] += 0.035 * Math.sin(t * 1.5); } },
    sit: { loop: true, keys: [[0, SITQ], [1, SITQ]], fn(Q, u, t, m) { const I = m.I; Q[I.chest * 3] += 0.02 * Math.sin(t * 1.7); Q[I.head * 3 + 2] += 0.08 * Math.sin(t * 0.7); Q[I.neck * 3 + 1] += 0.1 * Math.sin(t * 0.43); } },
    beg: { loop: true, keys: [[0, BEG], [1, BEG]], fn(Q, u, t, m) { const I = m.I; Q[I.chest * 3] += 0.02 * Math.sin(t * 1.7); Q[I.legFR * 3] += 0.1 * Math.max(0, Math.sin(t * 3.2)); Q[I.shinFR * 3] += 0.22 * Math.max(0, Math.sin(t * 3.2 + 0.5)); Q[I.head * 3 + 2] += 0.06 * Math.sin(t * 1.1); } },
    eat: { keys: [[0.16, EAT, 'snap'], [0.3, SITQ, 'in'], [0.85, SITQ], [1, SITQ]], fn(Q, u, t, m) { if (u > 0.26 && u < 0.86) { Q[m.I.jaw * 3] += 0.3 * Math.max(0, Math.sin(t * 15)); Q[m.I.head * 3] += 0.05 * Math.sin(t * 15); } } },
    cling: { loop: true, keys: [[0, CLING], [1, CLING]], fn(Q, u, t, m) { const I = m.I, s = Math.sin(m.climbT ?? t * 0.8), g = m.climbT == null ? 0.25 : 1; Q[I.legFL * 3] += 0.55 * s * g; Q[I.legFR * 3] -= 0.55 * s * g; Q[I.shinFL * 3] -= 0.4 * s * g; Q[I.shinFR * 3] += 0.4 * s * g; Q[I.legBL * 3] -= 0.5 * s * g; Q[I.legBR * 3] += 0.5 * s * g; Q[I.shinBL * 3] += 0.4 * s * g; Q[I.shinBR * 3] -= 0.4 * s * g; Q[I.body * 3 + 1] += 0.12 * s * g; } },
  };
  D['windup:thrust'] = D['windup:charge'];
  D['strike:thrust'] = D['strike:charge'];
  return D;
}

class QuadModel extends RigModel {
  constructor(proto) {
    super({ rig: proto.rig, geometry: proto.geometry, glowGeometry: proto.glowGeometry, scale: proto.scale, height: proto.height, bound: proto.bound, toon: proto.toon || FUR });
    this.proto = proto;
    this.I = proto.rig.index;
    this.q = proto.q;
    this.stance = proto.stance;
    this.deadPose = proto.deadPose;
    this.legMask = proto.legMask;
    const I = this.I;
    const q = this.q, L2 = q.legD - q.pawH;
    this.legs = [['FL', 1, q.zF], ['FR', -1, q.zF], ['BL', 1, q.zB], ['BR', -1, q.zB]].map(([n, sx, z]) => makeLeg(I, ['leg' + n, 'shin' + n, 'paw' + n], sx, [sx * q.sw, -0.04, z], q.legU, L2, q.pawH, q.paw[2] * 0.5, q.paw[2] * 0.35));
    this.legK = (q.legU + L2) / 0.6;
    this.hipY = q.H;
    this.rest = quadRest(this, this.stance);
    this.eyesI = I.eyes;
    this._blink = 0.5 + Math.random() * 4;
    for (const d of proto.dangles) this.addDangle(d.name, d);
  }

  locomotion(P, t, m, dt) {
    P.set(this.stance);
    quadGait(this, P, t, m, dt);
  }

  groundOffset(P) { return quadGround(this, P); }

  applyPose(P, groundW) {
    super.applyPose(P, groundW);
    // 발바닥은 되도록 땅과 나란하게
    const I = this.I, b = this.bones, k = 1 - this.deadW, ab = P[I.body * 3], ac = ab + P[I.chest * 3];
    this.legs.forEach((g, n) => { b[g.fi / 3].rotation.x = footAngle(P, g, n < 2 ? ac : ab) * k; });
  }

  afterUpdate(dt) { blinkEyes(this, dt); }

  resolveAction(name, opts) { return resolveMonsterAction(this, name, opts); }
}

// ================================================================== 이무기(뱀)
function buildSerpent(def, look) {
  const glow = look.glow || look.eyes;
  // 관절 위치(모델 좌표)
  const NJ = [[0, 0.2, 0.35], [0, 0.6, 0.6], [0, 1.0, 0.5], [0, 1.32, 0.62]];           // n1, n2, n3, head
  const TJ = [[0, 0.2, -0.2], [0.2, 0.2, -0.62], [-0.2, 0.18, -1.05], [0.17, 0.15, -1.5], [-0.1, 0.11, -1.92], [0.02, 0.06, -2.35]]; // t1..t5, 끝
  const base = [0, 0.2, 0.1];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const rigDef = [['root', null, 0, 0, 0], ['base', 'root', ...base]];
  ['n1', 'n2', 'n3', 'head'].forEach((n, i) => rigDef.push([n, i ? ['n1', 'n2', 'n3'][i - 1] : 'base', ...sub(NJ[i], i ? NJ[i - 1] : base)]));
  rigDef.push(['jaw', 'head', 0, -0.05, -0.02]);
  ['t1', 't2', 't3', 't4', 't5'].forEach((n, i) => rigDef.push([n, i ? 't' + i : 'base', ...sub(TJ[i], i ? TJ[i - 1] : base)]));
  // 눈(깜빡임), 귀 지느러미와 수염(관성으로 흔들린다)
  const E = [0, 0.12, 0.13];
  rigDef.push(['eyes', 'head', ...E]);
  const dangles = [];
  for (const [Ln, sx] of SIDES) {
    rigDef.push(['fin' + Ln, 'head', sx * 0.2, 0.09, -0.1], ['wh' + Ln + '1', 'head', sx * 0.135, 0.005, 0.52], ['wh' + Ln + '2', 'wh' + Ln + '1', sx * 0.14, -0.05, -0.1]);
    dangles.push(
      { name: 'fin' + Ln, rest: [sx * 0.75, 0.3, -0.62], grav: 0.15, hold: 1.3, drag: 0.06, k: 90, damp: 6, max: 0.6 },
      { name: 'wh' + Ln + '1', rest: [sx * 0.14, -0.05, -0.1], grav: 0.12, hold: 1.6, drag: 0.1, k: 60, damp: 5, max: 0.8 },
      { name: 'wh' + Ln + '2', rest: [sx * 0.13, -0.09, -0.22], grav: 0.2, hold: 1.1, drag: 0.14, k: 50, damp: 5, max: 1.0 },
    );
  }
  const rig = makeRig(rigDef);
  const B = new Builder(rig), G = new Builder(rig);

  // ---- 몸: 꼬리 끝 → 밑동 → 목으로 이어지는 한 줄기 스윕(관절마다 가중치를 섞어 매끈하게 휜다)
  const RJ = [0.018, 0.09, 0.135, 0.175, 0.205, 0.222, 0.23, 0.212, 0.182, 0.15, 0.135];
  const ctrl = [TJ[5], TJ[4], TJ[3], TJ[2], TJ[1], TJ[0], NJ[0], NJ[1], NJ[2], NJ[3], add3(NJ[3], [0, 0.05, 0.03])];
  const curve = new THREE.CatmullRomCurve3(ctrl.map((p, k) => new THREE.Vector3(p[0], k <= 6 ? Math.max(RJ[k], 0.02) : p[1], p[2])), false, 'centripetal');
  const BN = ['t5', 't4', 't3', 't2', 't1', 'base', 'n1', 'n2', 'n3', 'head'];
  const wAt = (u) => {
    const k = clamp(Math.floor(u), 0, 9), fr = u - k, h = 0.38;
    if (fr < h && k > 0) { const w = 0.5 * (1 - fr / h); return { [BN[k]]: 1 - w, [BN[k - 1]]: w }; }
    if (fr > 1 - h && k < 9) { const w = 0.5 * (1 - (1 - fr) / h); return { [BN[k]]: 1 - w, [BN[k + 1]]: w }; }
    return { [BN[k]]: 1 };
  };
  const rAt = (u) => { const k = clamp(Math.floor(u), 0, 9); return lerp(RJ[k], RJ[k + 1], u - k); };
  (look.rope ? ropeSkin : serpentSkin)({ look, rig, B, G, curve, rAt, wAt, hp: NJ[3], K: 1.32 });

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
    rig, geometry, glowGeometry, height, scale: look.scale || 1, stance, deadPose, dangles,
    bound: new THREE.Sphere(new THREE.Vector3(0, 0.7, -0.7), 2.9),
    defs, compiled: new Map(), kinds: (def.attacks || []).map(attackKind), shake: [I.head, I.n2],
    create() { return new SerpentModel(this); },
  };
}

class SerpentModel extends RigModel {
  constructor(proto) {
    super({ rig: proto.rig, geometry: proto.geometry, glowGeometry: proto.glowGeometry, scale: proto.scale, height: proto.height, bound: proto.bound, toon: SCALE });
    this.proto = proto;
    this.I = proto.rig.index;
    this.stance = proto.stance;
    this.deadPose = proto.deadPose;
    const I = this.I;
    this.phase = Math.random() * 6.28;
    this.tailI = [I.t1, I.t2, I.t3, I.t4, I.t5];
    this.eyesI = I.eyes;
    this._blink = 0.5 + Math.random() * 4;
    for (const dg of proto.dangles || []) this.addDangle(dg.name, dg);
  }

  locomotion(P, t, m, dt) {
    const I = this.I;
    P.set(this.stance);
    this.phase += dt * 1.7 * (1 - m) + this.dist * 2.6;      // 나아간 만큼 물결친다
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

  afterUpdate(dt) { blinkEyes(this, dt); }

  resolveAction(name, opts) { return resolveMonsterAction(this, name, opts); }
}

// ================================================================== 만들기
const protos = new Map();

export const MONSTER_ANIMS = ['windup', 'strike', 'hit'];

// 마을 개(누렁이·흰둥이). 늑대와 같은 뼈대를 작고 순하게 쓴다
const DOGS = {
  yellow: { body: '#e6a55c', back: '#cf8a42', belly: '#fff1da', leg: '#e6a55c', sock: '#f2c88c', paw: '#fff1da', toe: '#ffffff', earIn: '#f0b8a8', nose: '#2a1c18', lid: '#b87434', tip: '#fff1da', tailBase: '#cf8a42' },
  white: { body: '#f6f2ea', back: '#e6dfd2', belly: '#ffffff', leg: '#f6f2ea', sock: '#ffffff', paw: '#ffffff', toe: '#ffffff', earIn: '#f2bcb0', nose: '#2a2020', lid: '#d8cfc0', tip: '#ffffff', tailBase: '#e6dfd2' },
};
// 산군의 이레에 나오는 짐승(sangun/): 어미 사슴과 새끼, 늙은 수사슴, 범의 새끼. 누런 사슴은 여름 털에 흰 점이 있다
const DEER = { back: '#9a5f34', belly: '#fbeeda', leg: '#b9793f', sock: '#8a5a34', paw: '#3a2a22', earIn: '#f4cdb4', nose: '#2c1e1a', lid: '#7a4a2a', tip: '#fff6e8', body: '#c98a4c' };
const TALE = {
  doe: { arch: 'quad', deer: true, plain: 1, eyes: '#3a2218', scale: 1.02, pal: DEER },
  fawn: { arch: 'quad', deer: true, plain: 1, eyes: '#3a2218', scale: 0.56, pal: { ...DEER, body: '#d99c5c', back: '#b87440' } },
  stag: { arch: 'quad', deer: true, plain: 1, horn: ['#8a6a48', '#e8d6b4'], eyes: '#3a2218', scale: 1.34, pal: { ...DEER, body: '#a8744a', back: '#74492e', belly: '#e8d8c0', leg: '#8f623e', lid: '#5a3622' } },
  cub: { arch: 'quad', stripes: '#3a221c', eyes: '#ffc62e', scale: 0.48, pal: { body: '#f8aa54', back: '#e0823a', belly: '#fff8ec', leg: '#f6a650', paw: '#fff6e6', muzzle: '#fffaf2', earIn: '#f7bfae', nose: '#d4685c', lid: '#6a3a20', stripe: '#3a221c', ruff: '#fff2dd' } },
};
const TIGER = {
  body: '#f0963a', back: '#d8702a', belly: '#fff4e2', leg: '#ee9038', paw: '#fff0dc', muzzle: '#fff6ea', earIn: '#f4b9a8', nose: '#c4584e', lid: '#a4521e', stripe: '#2c1b1a', ruff: '#fdeed6',
};
// 만들 수 있는 몸의 이름: 몬스터 id · 'dog:색' · 'form:짐승'(둔갑한 몸) · 'sangun'(시작 화면의 큰 범. 검은 기운에 물들기 전의 산군)
function design(key) {
  if (key.startsWith('form:')) return designForm(key, buildQuad, qx);
  if (key.startsWith('tale:')) return buildQuad({ id: key }, TALE[key.slice(5)]);
  if (key.startsWith('dog:')) return buildQuad({ id: key }, { arch: 'quad', eyes: '#3a2418', scale: 0.5, pal: DOGS[key.slice(4)] });
  if (key === 'sangun') return buildQuad({ id: key }, { arch: 'quad', stripes: '#2c1b1a', eyes: '#ffd35a', scale: 1.9, pal: TIGER });
  if (MONSTERS[key].look.scarf) return buildQuad({ id: key }, { ...MONSTERS[key].look, pal: TIGER });      // 머릿수건 쓴 고개지기 범
  if (MONSTERS[key].look.taint === 'sangun') return buildQuad({ id: 'sangun' }, { ...MONSTERS[key].look, pal: TIGER });      // 같은 몸에 검은 기운이 번진다
  const def = MONSTERS[key], look = def.look || {};
  return look.arch === 'quad' ? buildQuad(def, look) : look.arch === 'serpent' ? buildSerpent(def, look) : look.arch === 'bird' ? buildHawk(def, look) : look.arch === 'crab' ? buildCrab(def, look) : look.arch === 'jelly' ? buildJelly(def, look) : look.arch === 'spider' ? buildSpider(def, look) : look.arch === 'dragonfly' ? buildDragonfly(def, look) : look.arch === 'fowl' ? buildFowl(def, look) : look.arch === 'bonefish' ? buildBonefish(def, look) : look.arch === 'titan' ? buildTitan(def, look) : bipedProto(def, look);
}

// 빚은 모양 손질: 폰에서도 여럿이 나올 수 있게 삼각형을 줄이고, 멀리서 볼 성긴 모양을 함께 만든다
const DENSE = { 'form:beom': 15000, 'form:sangun': 17000, 'form:geum': 15000, 'form:hin': 15000, 'form:meok': 15000, 'form:yeo': 12000, 'form:su': 11000, 'form:du': 13000, sangun: 16000, sangun_dark: 16000, firsttiger: 20000, gogae_beom: 18000, ropesnake: 13000, geobuk: 46000, eoduksini: 20000, samjogo: 18000, starox: 11000, geumdak: 21000 };
// 검은 기운: 꼬리와 엉덩이에서 앞으로 번지며 털빛을 삼킨다. 번지는 가장자리는 보랏빛으로 탄다
const TAINT = ['#1b1828', '#3a2a62', '#7a3df0'].map((c) => new THREE.Color(c));
function taint(g, dim = 1) {
  const P = g.attributes.position, C = g.attributes.color, b = g.boundingBox || (g.computeBoundingBox(), g.boundingBox), L = b.max.z - b.min.z, H = b.max.y, k = 6.5 / H;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), f = (z - b.min.z) / L;
    const n = Math.sin(x * k * 1.9 + z * k * 1.1 + 1) * 0.5 + Math.sin(y * k * 2.3 - z * k * 0.9 + x * k) * 0.35 + Math.sin((x + y) * k * 4.1 + z * k * 3.3) * 0.18;
    const v = 0.67 - f + n * 0.11 + (x > 0 ? 0.13 : -0.05) * smooth((f - 0.45) * 3) + (y < H * 0.3 ? 0.14 : 0);      // 왼쪽 어깨와 얼굴 반쪽, 다리 쪽으로 더 번졌다
    if (v < -0.03) continue;
    _c0.setRGB(C.getX(i), C.getY(i), C.getZ(i));
    const lum = _c0.r * 0.3 + _c0.g * 0.55 + _c0.b * 0.15;
    if (v < 0.012) _c0.lerp(TAINT[2], 0.75); else _c0.copy(lum < 0.03 ? TAINT[1] : TAINT[0]).multiplyScalar(lum < 0.03 ? 1 : (0.75 + lum * 0.7) * dim);      // 줄무늬는 보랏빛으로 남는다
    C.setXYZ(i, _c0.r, _c0.g, _c0.b);
  }
}
function trim(g, key) {
  if (!g || !g.index || g.index.count < 900) return g;
  if (MONSTERS[key]?.look.taint) taint(g, key === 'sangun_dark' ? 1 : 1.55);      // 줄무늬가 없는 몸은 조금 밝혀 덩어리가 보이게
  const big = MONSTERS[key]?.boss, n = simplify(g, { err: key === 'geobuk' ? 0.0022 : DENSE[key] ? 0.003 : 0.008, target: DENSE[key] || (key.startsWith('dog:') || key === 'tale:fawn' || key === 'tale:cub' ? 4500 : big ? 12500 : 9000), passes: 24 });
  g.dispose();
  if (n.index.count > 9000) n.userData.far = coarse(n, n.boundingBox.max.y * (big ? 0.056 : 0.066));
  return n;
}

const baked = new Map();                                // 이름 → 일꾼(forge.js)이 빚어 보낸 모양들
function proto(key) {
  let p = protos.get(key);
  if (p) return p;
  const got = baked.get(key); baked.delete(key);
  Builder.replay = got || null; Builder.finish = (g) => trim(g, key);
  try { p = design(key); } finally { Builder.replay = null; Builder.finish = null; }
  protos.set(key, p);
  return p;
}
// 바로 세울 수 있는가(모양이 다 빚어졌는가)
export const hasMonster = (key) => protos.has(key) || baked.has(key) || ['part', 'orb', 'jine', 'dummy'].includes(MONSTERS[key]?.look.arch);
export const putMonster = (key, geos) => { if (!protos.has(key)) baked.set(key, geos); };
// 일꾼 쪽: 모양만 빚어 build() 가 불린 차례대로 돌려준다
export function forgeMonster(key) {
  const out = [];
  Builder.finish = (g) => { const n = trim(g, key); if (n) { outlineGeometry(n); if (n.userData.far) outlineGeometry(n.userData.far); } out.push(n); return n; };
  try { design(key); } finally { Builder.finish = null; }
  return out;
}

export const createTale = (id) => proto('tale:' + id).create();
export const createDog = (color = 'yellow') => proto('dog:' + color).create();
export const createForm = (id) => proto('form:' + id).create();
export const createMountainTiger = () => proto('sangun').create();
export function createMonster(monsterId) {
  const def = MONSTERS[monsterId] || MONSTERS.imp;
  if (def.look.arch === 'part') { const m = new PartModel(def); m.monsterId = def.id; return m; }
  if (def.look.arch === 'orb') { const m = new OrbModel(def); m.monsterId = def.id; return m; }
  if (def.look.arch === 'jine') return createJine(def);
  if (def.look.arch === 'dummy') { const m = new DummyModel(def); m.monsterId = def.id; return m; }
  const m = proto(def.id).create();
  m.monsterId = def.id;
  m.refSpeed = def.speed;
  return m;
}

// 던전 몬스터(dunmon.js)가 함께 쓰는 도우미
export { QuadModel, attackKind, windupDef, strikeDef, spinStrikeDef, resolveMonsterAction, blinkEyes, facePaint, shade, bipedDims, bipedRigDef, chainW, column, sup, addEye, onSurf, surfPatch, patch, tuft, horn, domeGeo, add3, norm3, D2R, lerp, clamp, smooth, SIDES };

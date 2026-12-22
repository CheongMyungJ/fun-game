// 몬스터 모델. createMonster(monsterId) → Model (util.js RigModel 인터페이스)
//   동작: 'windup'(예고 자세로 들어가 strike 까지 유지) → 'strike'(내려치기/물기/돌진) · 'hit'
//   play(name, dur, { attack: 공격 번호 }) — 공격 모양(arc/circle/rect/proj)에 따라 자세가 달라진다.
//   look.arch: 'biped'(도깨비·장승귀·석상 병사) | 'quad'(멧돼지·늑대·여우·호랑이) | 'serpent'(이무기)
//   몸은 모두 Builder.sweep 으로 빚은 매끈한 스킨 메시 하나(+ 외곽선 + 눈·무늬 발광 메시)이고,
//   귀·꼬리·갈기·천 조각 같은 곁가지는 addDangle 로 흔들린다. 눈은 'eyes' 본의 크기로 깜빡인다.
import * as THREE from 'three';
import { MONSTERS } from '@shared/monsters.js';
import { Builder, makeRig, RigModel, makeMask, makePose, compileAction, shade as shadeRaw, mix, TAU } from './util.js';

const PI = Math.PI;
const D2R = PI / 180;
const SIDES = [['L', 1], ['R', -1]];
const IVORY = '#f1ead6';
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
const _hsl = { h: 0, s: 0, l: 0 };
// 채도(ds)·밝기(dl)를 옮긴 색
function tone(c, ds = 0, dl = 0) {
  _c0.set(c).getHSL(_hsl);
  _c0.setHSL(_hsl.h, clamp(_hsl.s + ds, 0, 1), clamp(_hsl.l + dl, 0, 1));
  return '#' + _c0.getHexString();
}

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

// 방금 추가한 스윕의 사각형마다 한 가지 색으로 칠한다(colorFn 무늬가 번지지 않고 칸칸이 또렷해진다).
// 스윕의 사각형은 (a0+j, b0+j, a0+j1) (a0+j1, b0+j, b0+j1) 로 나뉘므로 두 삼각형 모두 둘째 정점이 b0+j 이다.
function flatQuads(B) {
  const g0 = B.geos.pop();
  const g = g0.toNonIndexed();
  g0.dispose();
  const col = g.attributes.color, n = col.count;
  for (let i = 0; i < n; i += 3) {
    const r = col.getX(i + 1), gr = col.getY(i + 1), b = col.getZ(i + 1);
    col.setXYZ(i, r, gr, b); col.setXYZ(i + 2, r, gr, b);
  }
  const idx = new Array(n);
  for (let i = 0; i < n; i++) idx[i] = i;
  g.setIndex(idx);
  B.geos.push(g);
}

// 눈 깜빡임(눈 본의 세로 크기를 줄인다). 죽으면 감는다
function blinkEyes(m, dt) {
  const b = m.bones[m.eyesI];
  if (!b) return;
  let sy = 1, sx = 1;
  if (m.dead) sy = 0.12;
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

// 팔(어깨 → 손목). R: [어깨, 위팔, 팔꿈치, 아래팔, 손목] 반지름, cols: [위, 아래(옵션)]
function bipedArm(B, d, L, Ln, sx, R, col, o = {}) {
  const ySh = L.ySh, yEl = ySh - d.upperArm, yWr = yEl - d.foreArm;
  const aw = chainW(['fore' + Ln, 'arm' + Ln], [yEl], [0.05]);
  const c2 = o.col2 || col;
  const pts = [
    [ySh + R[0] * 0.25, R[0] * 0.8, R[0] * 0.8, col], [ySh - R[0] * 0.5, R[0] * 1.06, R[0] * 1.06], [ySh - d.upperArm * 0.52, R[1], R[1] * 1.04],
    [yEl + 0.035, R[2], R[2]], [yEl - 0.04, R[2] * 1.02, R[2] * 1.02], [yEl - d.foreArm * 0.42, R[3], R[3] * 1.04, c2], [yWr + 0.03, R[4], R[4]], [yWr - 0.005, R[4] * 0.96, R[4] * 0.96],
  ];
  return column(B, sx * d.shoulderW, 0, pts, aw, { seg: o.seg || 8, capStart: 'round', capSeg: 2, shape: o.shape });
}
// 주먹
function bipedFist(B, Ln, sx, r, col) {
  const hd = 'hand' + Ln;
  B.sweep([
    { p: [0, r * 0.25, 0], rx: r * 0.72, rz: r * 0.8, col }, { p: [0, -r * 0.45, 0.002], rx: r * 0.95, rz: r * 1.1 },
    { p: [0, -r * 1.05, 0.004], rx: r, rz: r * 1.18 }, { p: [0, -r * 1.55, 0.004], rx: r * 0.8, rz: r * 0.95 },
  ], { seg: 8, bone: hd, capEnd: 'round', capLen: r * 0.4, capSeg: 2 });
  B.orb(r * 0.36, col, { bone: hd, pos: [-sx * r * 0.3, -r * 0.8, r * 1.05], scale: [1, 1.5, 1] }, 5, 3);
}
// 다리(골반 → 발목). R: [허벅지 위, 허벅지, 무릎, 종아리, 발목]
function bipedLeg(B, d, L, Ln, sx, R, col, o = {}) {
  const yH = L.yH, yK = yH - d.legDrop - d.thigh, yA = d.ankle;
  const lw = chainW(['foot' + Ln, 'shin' + Ln, 'leg' + Ln], [yA + 0.01, yK], [0.025, 0.05]);
  const c2 = o.col2 || col;
  const pts = [
    [yH + 0.02, R[0] * 0.9, R[0] * 0.9, col], [yH - d.legDrop - 0.03, R[0], R[0] * 1.04], [yH - d.legDrop - d.thigh * 0.5, R[1], R[1] * 1.04],
    [yK + 0.04, R[2], R[2]], [yK - 0.04, R[2] * 1.0, R[2] * 1.02], [yK - (d.shin - d.ankle) * 0.4, R[3], R[3] * 1.08, c2, 0, -0.008], [yA + 0.04, R[4], R[4]], [yA - 0.01, R[4] * 1.02, R[4] * 1.04],
  ];
  return column(B, sx * d.hipW, 0, pts, lw, { seg: o.seg || 8, capStart: 'round', capSeg: 2, shape: o.shape });
}
// 발가락 셋 달린 큰 발. F: [반폭, 반높이, 길이]
function bipedFoot(B, d, Ln, F, col, o = {}) {
  const ft = 'foot' + Ln, g = -d.ankle, [fw, fh, fl] = F;
  B.sweep([
    { p: [0, g + fh * 0.9, -fl * 0.36], rx: fw * 0.7, rz: fh * 0.9, col }, { p: [0, g + fh * 1.1, -fl * 0.05], rx: fw * 0.92, rz: fh * 1.1 },
    { p: [0, g + fh * 0.9, fl * 0.38], rx: fw * 1.08, rz: fh * 0.9 }, { p: [0, g + fh * 0.66, fl * 0.66], rx: fw * 0.98, rz: fh * 0.66 },
  ], { seg: 8, bone: ft, ref: [0, 1, 0], capStart: 'round', capEnd: 'round', capLen: fl * 0.1, capSeg: 2 });
  if (o.toes !== false) {
    for (const tx of [-1, 0, 1]) {
      B.orb(fw * 0.4, col, { bone: ft, pos: [tx * fw * 0.66, g + fh * 0.55, fl * (tx ? 0.72 : 0.8)], scale: [1, 0.95, 1.3] }, 6, 3);
      if (o.nail) B.orb(fw * 0.2, o.nail, { bone: ft, pos: [tx * fw * 0.68, g + fh * 0.62, fl * (tx ? 0.72 : 0.8) + fw * 0.42], scale: [1, 0.8, 0.9] }, 4, 2);
    }
  }
}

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
    gait: { f0: 9, f1: 15, leg: 0.8, knee: 1.2, arm: 0.6, armR: 0.25, lean: 0.3 },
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
    gait: { f0: 7, f1: 12, leg: 0.7, knee: 1.1, arm: 0.55, armR: 0.12, lean: 0.24 },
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

function addClub(B, c, wood, hand = 'handR', py = -0.09) {
  const dk = shade(wood, -0.09), lt = shade(wood, 0.07);
  const rAt = (z) => lerp(c.r0, c.r1, smooth((z + 0.1) / (c.len + 0.1)));
  const zs = [-0.17, -0.14, -0.14, 0.02, c.len * 0.35, c.len * 0.65, c.len * 0.9, c.len];
  B.sweep(zs.map((z, i) => ({ p: [0, py, z], r: i < 2 ? c.r0 * 1.45 : i === zs.length - 1 ? rAt(z) * 0.86 : rAt(z), col: i < 2 ? dk : i < 4 ? wood : i < 6 ? wood : lt })), { seg: 8, bone: hand, ref: [0, 1, 0], capStart: 'round', capEnd: 'round', capLen: c.r1 * 0.45, capSeg: 2 });
  if (c.spikes) {
    const iron = c.bands || '#7c8490', stud = c.bands ? '#fff0b0' : '#d8dde6';
    [0.5, 0.8].forEach((f, n) => {
      const z = c.len * f, r = rAt(z);
      B.sweep([{ p: [0, py, z - 0.035], r: r * 1.0, col: iron }, { p: [0, py, z - 0.02], r: r * 1.09 }, { p: [0, py, z + 0.02], r: r * 1.1 }, { p: [0, py, z + 0.035], r: r * 1.02 }], { seg: 8, bone: hand, ref: [0, 1, 0] });
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * TAU + n * 0.78;
        const g = new THREE.ConeGeometry(r * 0.3, r * 0.75, 5, 1, true);
        g.translate(0, r * 1.05 + r * 0.3, 0);
        B.add(g, stud, { bone: hand, rot: [0, 0, a], pos: [0, py, z] });
      }
    });
  } else {
    // 옹이 둘
    B.orb(c.r1 * 0.42, dk, { bone: hand, pos: [c.r1 * 0.7, py + c.r1 * 0.2, c.len * 0.62], scale: [0.6, 1, 1] }, 5, 3);
    B.orb(c.r1 * 0.36, dk, { bone: hand, pos: [-c.r1 * 0.6, py - c.r1 * 0.4, c.len * 0.82], scale: [0.6, 1, 1] }, 5, 3);
  }
}

function buildGoblin(look, v, kind) {
  const d = bipedDims(v.dims), R = d.headR, boss = kind === 'boss', imp = kind === 'imp';
  const yH = d.hipY, yW = yH + d.spineY, yC = yW + d.chestY, ySh = yC + d.shoulderY, yN = yC + d.neckY;
  const L = { yH, yW, yC, ySh, yN };
  const hc = [0, R * v.head.hy, 0.02];                     // 머리 중심(head 본 기준)
  const skin = boss ? '#a8323a' : imp ? '#a4d84e' : '#d9574a';
  const skinD = shade(skin, -0.08), skinL = boss ? '#c95a52' : imp ? '#e2f4a0' : '#f08a6c';
  const hairC = look.mane ? '#1d1a26' : v.hair || (imp ? '#3a2c22' : null);
  const cloth = imp ? '#9a6a34' : boss ? '#34344a' : '#3f6690';
  const hornC = '#f3e6c4', hornTip = boss ? '#8a2a2a' : '#c2a064';
  const eyeY = hc[1] + R * 0.1, eyeZ = hc[2] + R * 0.8;
  // ---- 뼈대(귀·앞자락·갈기는 관성으로 흔들린다)
  const earAt = (sx) => [sx * R * v.head.w * 0.96, hc[1] + R * 0.12, hc[2] - R * 0.05];
  const extra = [['eyes', 'head', 0, eyeY, eyeZ], ['earL', 'head', ...earAt(1)], ['earR', 'head', ...earAt(-1)], ['flap', 'hips', 0, d.spineY - 0.05, v.belly[1] * 0.92 + v.belly[2]], ['flapB', 'hips', 0, d.spineY - 0.05, -v.hip[1] * 0.95]];
  const dangles = [
    { name: 'earL', rest: [1, 0.35, -0.25], grav: 0.25, hold: 1.2, drag: 0.05, k: 90, damp: 7, max: 0.5 },
    { name: 'earR', rest: [-1, 0.35, -0.25], grav: 0.25, hold: 1.2, drag: 0.05, k: 90, damp: 7, max: 0.5 },
    { name: 'flap', rest: [0, -1, 0.12], grav: 1, hold: 0.5, drag: 0.08, k: 60, damp: 6, max: 1.1, limit: (q) => { if (q.z < 0.05) q.z = 0.05; } },
    { name: 'flapB', rest: [0, -1, -0.12], grav: 1, hold: 0.5, drag: 0.08, k: 60, damp: 6, max: 1.1, limit: (q) => { if (q.z > -0.05) q.z = -0.05; } },
  ];
  if (hairC) {
    const o = [0, hc[1] + R * (look.mane ? 0.2 : 0.78), hc[2] - R * (look.mane ? 0.86 : 0.5)];
    if (look.mane) {
      extra.push(['maneA', 'head', ...o], ['maneB', 'maneA', 0, -0.26, -0.07], ['maneC', 'maneB', 0, -0.26, -0.03]);
      for (const n of ['maneA', 'maneB', 'maneC']) dangles.push({ name: n, rest: n === 'maneA' ? [0, -1, -0.27] : [0, -1, -0.1], grav: 1, hold: n === 'maneA' ? 0.7 : 0.3, drag: 0.1, k: 50, damp: 6, max: n === 'maneA' ? 1.0 : 0.8, limit: (q) => { if (q.z > -0.02) q.z = -0.02; } });
    } else {
      extra.push(['tuft', 'head', ...o]);
      dangles.push({ name: 'tuft', rest: imp ? [0, -0.47, -0.88] : [0, 0.75, -0.66], grav: imp ? 0.5 : 0.3, hold: 1.0, drag: 0.07, k: 80, damp: 6, max: 0.8 });
    }
  }
  const rig = makeRig(bipedRigDef(d, extra));
  const B = new Builder(rig), G = new Builder(rig);

  // ---- 몸통(배불뚝이)
  const [hx, hz] = v.hip, [bx, bz, bo] = v.belly, [cx, cz] = v.chest, nr = v.neck;
  const tw = chainW(['hips', 'spine', 'chest', 'head'], [yW, yC, yN + 0.02], [0.05, 0.05, 0.03]);
  const torso = column(B, 0, 0, [
    [yH - 0.08, hx * 0.55, hz * 0.6, skin], [yH - 0.02, hx, hz], [yH + d.spineY * 0.5, lerp(hx, bx, 0.7), lerp(hz, bz, 0.7), , 0, bo * 0.6],
    [yW, bx, bz, , 0, bo], [yW + d.chestY * 0.4, lerp(bx, cx, 0.45), lerp(bz, cz, 0.3), , 0, bo * 0.75], [yC - 0.02, lerp(bx, cx, 0.85), lerp(bz, cz, 0.8), , 0, bo * 0.3],
    [yC + d.shoulderY * 0.55, cx, cz, , 0, 0.01], [ySh, cx * 0.97, cz * 0.94], [ySh + (yN - ySh) * 0.55, cx * 0.6, cz * 0.8], [yN - 0.01, nr * 1.15, nr * 1.1], [yN + R * 0.3, nr, nr],
  ], tw, { seg: 16, capStart: 'round', capSeg: 2, shape: sup(2.2) });
  // 밝은 배와 배꼽
  surfPatch(B, torso, 90 * D2R, 3.25, 50 * D2R, 2.1, skinL, { seg: 16, rings: 4, lift: bx * 0.04, shape: (th) => 1 - 0.1 * Math.max(0, Math.sin(th)) });
  { const q = onSurf(torso, 90 * D2R, 2.6, bx * 0.045); patch(B, q, 0.016 * (bx / 0.2), 0.02 * (bx / 0.2), skinD, { d: 0.004 }); }

  // ---- 팔·다리
  for (const [Ln, sx] of SIDES) {
    bipedArm(B, d, L, Ln, sx, v.arm, skin);
    bipedFist(B, Ln, sx, v.fist, skinD);
    bipedLeg(B, d, L, Ln, sx, v.leg, skin);
    bipedFoot(B, d, Ln, v.foot, skinD, { nail: hornC });
    if (v.bracelet) {
      const yWr = ySh - d.upperArm - d.foreArm, r = v.arm[4];
      B.sweep([{ p: [sx * d.shoulderW, yWr + 0.085, 0], r: r * 1.12, col: v.bracelet, w: { ['fore' + Ln]: 1 } }, { p: [sx * d.shoulderW, yWr + 0.07, 0], r: r * 1.26 }, { p: [sx * d.shoulderW, yWr + 0.04, 0], r: r * 1.26 }, { p: [sx * d.shoulderW, yWr + 0.025, 0], r: r * 1.08 }], { seg: 8 });
      const ra = v.leg[4];
      B.sweep([{ p: [sx * d.hipW, d.ankle + 0.1, 0], r: ra * 1.1, col: v.bracelet, w: { ['shin' + Ln]: 1 } }, { p: [sx * d.hipW, d.ankle + 0.088, 0], r: ra * 1.24 }, { p: [sx * d.hipW, d.ankle + 0.06, 0], r: ra * 1.24 }, { p: [sx * d.hipW, d.ankle + 0.048, 0], r: ra * 1.08 }], { seg: 8 });
    }
  }

  // ---- 허리 가리개: 짧은 치마 + 너덜너덜한 끝 + 앞뒤 범 가죽 자락, 새끼줄 허리띠
  {
    const top = yH + d.spineY * 0.35, len = d.thigh * v.skirt + d.spineY * 0.35 + d.legDrop, c2 = shade(cloth, -0.07);
    const skirtSkin = (p) => {
      const t = clamp((top - p.y) / len, 0, 1), k = 0.6 * smooth(t * 1.2);
      if (k < 0.01) return { hips: 1 };
      const sL = clamp(0.5 + p.x / (d.hipW * 2), 0, 1);
      return { hips: 1 - k, legL: k * sL, legR: k * (1 - sL) };
    };
    const rx0 = lerp(hx, bx, 0.5) + 0.012, rz0 = lerp(hz, bz, 0.5) + 0.012, rx1 = hx * 1.28, rz1 = hz * 1.3;
    const rings = [0, 0.3, 0.65, 1].map((t) => ({ p: [0, top - len * t, bo * 0.4 * (1 - t)], rx: lerp(rx0, rx1, Math.pow(t, 0.7)), rz: lerp(rz0, rz1, Math.pow(t, 0.7)), col: t > 0.5 ? c2 : cloth }));
    rings.reverse();
    B.sweep(rings, { seg: 16, skin: skirtSkin, shape: sup(2.2) });
    const n = 10;
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n) * TAU, ca = Math.cos(a), sa = Math.sin(a);
      const p0 = [ca * rx1 * 0.97, top - len + 0.02, sa * rz1 * 0.97], h = (0.07 + (i % 3) * 0.025) * (R / 0.25);
      const w = skirtSkin(new THREE.Vector3(p0[0], p0[1] - h * 0.5, p0[2]));
      tuft(B, p0, [ca * rx1 * 1.04, p0[1] - h, sa * rz1 * 1.04], rx1 * 0.3, 0.012, i % 2 ? cloth : c2, { w, ref: [ca, 0, sa], cap: false, mid: 0.9, seg: 4 });
    }
    // 범 가죽 자락
    const fur = imp ? '#c59a4a' : '#f2b233', ink = '#2a1c1c', fl = d.thigh * (imp ? 0.62 : 0.8);
    for (const [bn, sz] of [['flap', 1], ['flapB', -1]]) {
      const fw = (bn === 'flap' ? bx : hx) * 0.52;
      const fs = B.sweep([0, 0.3, 0.62, 0.86, 1].map((t) => ({ p: [0, -fl * t, sz * (0.004 + 0.02 * Math.sin(t * PI))], rx: fw * (t < 0.7 ? lerp(0.86, 1, t / 0.7) : lerp(1, 0.2, (t - 0.7) / 0.3)), rz: 0.014, col: fur })), { seg: 6, bone: bn, ref: [0, 0, sz], capEnd: 'round', capLen: 0.01, capSeg: 1 });
      if (!imp) for (const [t, sg] of [[0.9, 1], [1.7, -1], [2.5, 1]]) B.band(fs, [[(90 - 60) * D2R, t + sg * 0.12, 0], [90 * D2R, t - sg * 0.1, fw * 0.3], [(90 + 60) * D2R, t + sg * 0.12, 0]], 0.03, ink, { lift: 0.003, sub: 3 });
    }
    // 허리띠와 매듭
    const by = top - 0.012, bw = { hips: 0.6, spine: 0.4 };
    B.sweep([{ p: [0, by - 0.03, bo * 0.4], rx: rx0 - 0.004, rz: rz0 - 0.004, col: shade(v.belt, -0.1), w: bw }, { p: [0, by - 0.018, bo * 0.42], rx: rx0 + 0.014, rz: rz0 + 0.014, col: v.belt, w: bw }, { p: [0, by + 0.018, bo * 0.46], rx: rx0 + 0.012, rz: rz0 + 0.012, w: bw }, { p: [0, by + 0.03, bo * 0.48], rx: rx0 - 0.006, rz: rz0 - 0.006, col: shade(v.belt, 0.06), w: bw }], { seg: 16, shape: sup(2.2) });
    B.orb(0.034 * (bx / 0.25) + 0.008, v.belt, { bone: 'hips', pos: [0, by - yH, rz0 + bo * 0.45 + 0.012], scale: [1.3, 1, 0.8] }, 7, 4);
  }
  if (v.necklace) {
    // 염주 목걸이
    const n = 11, co = rig.world[rig.index.chest];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), r = 0.034 + (i === 5 ? 0.016 : 0);
      const q = onSurf(torso, (90 + (t - 0.5) * 170) * D2R, 7.5 - 1.9 * Math.sin(t * PI), r * 0.55);
      B.orb(r, i === 5 ? '#e0445e' : i % 2 ? '#f0c03c' : '#e9e2d0', { bone: 'chest', pos: [q.p[0] - co.x, q.p[1] - co.y, q.p[2] - co.z] }, 6, 4);
    }
  }

  // ---- 머리: 넓적한 얼굴, 큰 귀, 뿔
  const hw = v.head.w, jw = v.head.jaw;
  const HR = [[-0.96, 0.3 * jw, 0.3, 0.06], [-0.74, 0.74 * jw, 0.7, 0.05], [-0.42, 0.98 * jw, 0.9, 0.03], [0, 1.0 * hw, 0.97, 0], [0.42, 0.95 * hw, 0.93, -0.01], [0.78, 0.68 * hw, 0.67, -0.02], [0.96, 0.3 * hw, 0.3, -0.02]];
  const head = B.sweep(HR.map(([y, rx, rz, zo]) => ({ p: [hc[0], hc[1] + y * R, hc[2] + zo * R], rx: rx * R, rz: rz * R, col: skin })), { seg: 16, bone: 'head', capStart: 'round', capEnd: 'round', capLen: R * 0.08, capSeg: 2 });
  const FA = (deg, sx) => (90 - sx * deg) * D2R;          // 얼굴 정면에서 좌우(sx: +1 왼쪽)로 deg 만큼 돌아간 각
  // 입: 초승달 모양 + 이빨
  {
    const m = v.mouth, mc = '#4a1522';
    B.band(head, [[FA(m.w, -1), m.f + 0.42, 0], [FA(m.w * 0.55, -1), m.f + 0.08, m.h * R * 0.8], [FA(0, 1), m.f, m.h * R], [FA(m.w * 0.55, 1), m.f + 0.08, m.h * R * 0.8], [FA(m.w, 1), m.f + 0.42, 0]], 0.05, mc, { lift: 0.004, sub: 5 });
    if (m.teeth === 2) {
      // 윗니 줄과 아래 송곳니
      B.band(head, [[FA(m.w * 0.6, -1), m.f + 0.21, 0.012], [FA(0, 1), m.f + 0.1, 0.03], [FA(m.w * 0.6, 1), m.f + 0.21, 0.012]].map((q) => [q[0], q[1], q[2] * (R / 0.245) * 1.4]), 0.03, '#fff6e0', { lift: 0.0075, sub: 5 });
      for (const sx of [1, -1]) {
        const q = onSurf(head, FA(m.w * 0.46, sx), m.f - 0.1, 0.004);
        horn(B, [q.p, add3(q.p, [sx * 0.01, R * 0.2, R * 0.08]), add3(q.p, [sx * 0.015, R * 0.44, R * 0.03])], R * 0.105, IVORY, { bone: 'head', seg: 6, n: 3 });
      }
    } else {
      const q = onSurf(head, FA(m.w * 0.42, 1), m.f + 0.2, 0.002);
      horn(B, [q.p, add3(q.p, [0, -R * 0.08, R * 0.05]), add3(q.p, [0, -R * 0.2, R * 0.03])], R * 0.07, IVORY, { bone: 'head', seg: 6, n: 3 });
      B.band(head, [[FA(m.w * 0.36, -1), m.f + 0.2, 0], [FA(0, 1), m.f - 0.12, m.h * R * 0.5], [FA(m.w * 0.36, 1), m.f + 0.2, 0]], 0.03, '#e86a7a', { lift: 0.007, sub: 4 });
    }
  }
  // 코
  {
    const q = onSurf(head, FA(0, 1), imp ? 2.72 : 2.62, 0);
    B.orb(R * v.nose, imp ? skinD : shade(skin, -0.1), { bone: 'head', pos: add3(q.p, [0, 0, -R * v.nose * 0.3]), scale: [1.25, 0.9, 1] }, 8, 5);
  }
  const E = [0, eyeY, eyeZ];
  for (const sx of [1, -1]) {
    // 눈과 눈썹
    const ev = v.eye, q = onSurf(head, FA(ev.a, sx), ev.f, 0.003, 0.5);
    addEye(B, G, q.p, q.n, sx, {
      w: ev.w * R * 0.5, h: ev.h * R * 0.5, col: look.eyes, pupil: ev.pupil, pupilK: ev.pupilK, rim: '#201018', roll: ev.roll, hi: ev.hi, look: [-0.12, -0.05],
      lid: { col: imp ? skinD : shade(skin, -0.16), ...ev.lid }, bone: 'eyes', org: E,
    });
    const b0 = onSurf(head, FA(ev.a - 16, sx), ev.f + (imp ? 0.46 : 0.56), 0.004), b1 = onSurf(head, FA(ev.a + 18, sx), ev.f + (imp ? 0.8 : 1.0), 0.004);
    tuft(B, b0.p, add3(b1.p, [sx * R * 0.08, R * 0.04, 0]), R * (imp ? 0.05 : 0.058), R * 0.05, hairC || shade(skin, -0.3), { bone: 'head', ref: [0, 0.3, 1], cap: true, mid: 1.0 });
    // 귀(본 earL/R 기준)
    const [el, ew] = v.ear, en = 'ear' + (sx > 0 ? 'L' : 'R');
    const tip = [sx * el * R * 2.2, el * R * 0.9, -el * R * 0.6];
    tuft(B, [-sx * R * 0.1, 0, 0], tip, ew * R * 1.5, R * 0.06, skin, { bone: en, ref: [0, 0.2, 1], bend: [0, -R * 0.06, 0], tip: skinD, mid: 0.86 });
    tuft(B, [-sx * R * 0.02, 0, R * 0.035], [tip[0] * 0.74, tip[1] * 0.74, tip[2] * 0.74 + R * 0.03], ew * R * 0.86, R * 0.03, shade(skin, -0.2), { bone: en, ref: [0, 0.2, 1], bend: [0, -R * 0.05, 0], cap: false });
    // 볼 터치(새끼 도깨비)
    if (imp) patch(B, onSurf(head, FA(52, sx), 2.6, 0.002), R * 0.13, R * 0.085, '#f0a08a', { bone: 'head' });
  }
  // 뿔
  const hh = v.hornH * R * 2, hr = v.hornR * (R / 0.25);
  const stripe = (t) => (boss ? (t > 0.72 ? hornTip : (t > 0.3 && t < 0.42) ? '#d9b24a' : hornC) : t > 0.7 ? hornTip : hornC);
  if (look.horns === 1) {
    const q = onSurf(head, FA(0, 1), 4.9, -R * 0.06);
    horn(B, [q.p, add3(q.p, [0, hh * 0.6, hh * 0.05]), add3(q.p, [0, hh, hh * 0.34])], hr, hornC, { bone: 'head', n: 5, colAt: stripe });
  } else {
    for (const sx of [1, -1]) {
      const q = onSurf(head, FA(40, sx), 4.85, -R * 0.06);
      const pts = boss ? [q.p, add3(q.p, [sx * hh * 0.55, hh * 0.35, -hh * 0.1]), add3(q.p, [sx * hh * 0.42, hh * 1.05, hh * 0.22])] : [q.p, add3(q.p, [sx * hh * 0.4, hh * 0.5, 0]), add3(q.p, [sx * hh * 0.2, hh, hh * 0.2])];
      horn(B, pts, hr, hornC, { bone: 'head', n: boss ? 8 : 6, seg: boss ? 8 : 6, colAt: stripe });
    }
    if (boss) { const q = onSurf(head, FA(0, 1), 4.6, -R * 0.05); horn(B, [q.p, add3(q.p, [0, R * 0.3, R * 0.16]), add3(q.p, [0, R * 0.52, R * 0.42])], hr * 0.62, hornC, { bone: 'head', n: 4, colAt: (t) => (t > 0.6 ? hornTip : hornC) }); }
  }
  // 머리털
  if (hairC) {
    const hl = shade(hairC, 0.1);
    if (look.mane) {
      // 사자 갈기처럼 덥수룩한 머리 + 등으로 흘러내리는 갈기
      const n = 9;
      for (let i = 0; i < n; i++) {
        const a = PI + ((i / (n - 1)) - 0.5) * 3.9, ca = Math.cos(a), sa = Math.sin(a);
        const up = 0.25 + 0.5 * Math.abs(Math.sin(i * 1.7));
        tuft(B, [hc[0] + ca * R * 0.7, hc[1] + R * 0.45, hc[2] + sa * R * 0.6], [hc[0] + ca * R * 1.5, hc[1] + R * (up - 0.3), hc[2] + sa * R * 1.35 - R * 0.1], R * 0.3, R * 0.12, hairC, { bone: 'head', ref: [ca, 0.3, sa], bend: [0, R * 0.25, 0], tip: hl });
      }
      B.orb(R * 0.8, hairC, { bone: 'head', pos: [hc[0], hc[1] + R * 0.34, hc[2] - R * 0.4], scale: [1.16, 0.9, 1.0] }, 10, 6);
      // 등으로 흘러내리는 갈기 다섯 가닥(maneA → B → C 로 이어져 출렁인다)
      const mo = rig.world[rig.index.maneA];
      for (const [ox, len, w, c] of [[0, 0.8, 0.62, hairC], [0.42, 0.66, 0.46, hl], [-0.42, 0.66, 0.46, hl], [0.78, 0.46, 0.36, hairC], [-0.78, 0.46, 0.36, hairC]]) {
        const x = mo.x + ox * R, k = len / 0.8;
        const wm = k > 0.7 ? { maneB: 1 } : { maneA: 0.5, maneB: 0.5 }, wt = k > 0.7 ? { maneC: 1 } : { maneB: 1 };
        tuft(B, [x * 0.8, mo.y + 0.03, mo.z + 0.03 + Math.abs(ox) * 0.05], [x * 1.12, mo.y - len, mo.z - 0.13 + Math.abs(ox) * 0.04], R * w, R * 0.2, c, { w: { maneA: 1 }, w1: wm, w2: wt, ref: [0, 0.12, -1], bend: [0, 0.03, -0.09], tip: ox ? hairC : hl, mid: 0.86, seg: 6, capSeg: 2 });
      }
    } else if (imp) {
      // 정수리의 꽁지머리
      tuft(B, [0, -0.02, 0.02], [0, -R * 0.5, -R * 0.9], R * 0.2, R * 0.15, hairC, { bone: 'tuft', ref: [1, 0, 0], bend: [0, R * 0.2, -R * 0.12], tip: hl, seg: 8, capSeg: 2 });
      B.orb(R * 0.14, '#d94a3a', { bone: 'tuft', pos: [0, 0.0, 0.0], scale: [1.2, 0.6, 1.2] }, 6, 3);
    } else {
      // 덥수룩한 뒷머리와 상투
      const n = 7;
      for (let i = 0; i < n; i++) {
        const a = PI + ((i / (n - 1)) - 0.5) * 3.3, ca = Math.cos(a), sa = Math.sin(a);
        tuft(B, [hc[0] + ca * R * 0.7, hc[1] + R * 0.4, hc[2] + sa * R * 0.6], [hc[0] + ca * R * 1.36, hc[1] + R * (0.05 + 0.3 * (i % 2)), hc[2] + sa * R * 1.2 - R * 0.1], R * 0.27, R * 0.11, hairC, { bone: 'head', ref: [ca, 0.3, sa], bend: [0, R * 0.22, 0], tip: hl });
      }
      B.orb(R * 0.74, hairC, { bone: 'head', pos: [hc[0], hc[1] + R * 0.36, hc[2] - R * 0.4], scale: [1.12, 0.86, 1.0] }, 10, 6);
      tuft(B, [0, -0.03, 0.02], [0, R * 0.7, -R * 0.5], R * 0.22, R * 0.15, hairC, { bone: 'tuft', ref: [1, 0, 0], bend: [0, R * 0.14, R * 0.12], tip: hl });
      B.orb(R * 0.17, '#d94a3a', { bone: 'tuft', pos: [0, 0.0, 0.0], scale: [1.2, 0.6, 1.2] }, 6, 3);
    }
  }

  if (look.weapon) addClub(B, v.club, imp ? '#9a6a3c' : '#8a5a34', 'handR', -v.fist * 0.95);

  const geometry = B.build();
  return { rig, dims: d, geometry, glowGeometry: G.build(), height: geometry.boundingBox.max.y, dangles };
}

// ================================================================== 장승(걷는 나무 기둥)
// 몸통 글씨: 붓글씨 느낌의 획 묶음(칸 안 좌표 -1..1)
const TOTEM_GLYPHS = [
  [[-0.9, 0.8, 0.9, 0.8], [-0.7, 0.2, 0.7, 0.2], [0, 0.8, 0, 0.15], [0, 0.2, -0.9, -0.9], [0, 0.2, 0.9, -0.9]],
  [[-0.9, 0.8, 0.9, 0.8], [0, 0.8, 0, -0.9], [0.15, 0.3, 0.75, -0.25]],
  [[-0.9, 0.3, 0.9, 0.3], [0, 0.9, 0, 0.25], [0, 0.3, -0.9, -0.9], [0, 0.3, 0.9, -0.9]],
  [[-0.8, 0.85, 0.8, 0.85], [-0.8, 0.3, 0.8, 0.3], [-0.8, -0.3, 0.8, -0.3], [0, 0.85, 0, -0.95], [-0.8, 0.85, -0.8, 0.3], [0.8, 0.85, 0.8, 0.3]],
];
function buildTotem(look) {
  const d = bipedDims({ thigh: 0.17, shin: 0.19, ankle: 0.05, hipW: 0.125, legDrop: 0.02, spineY: 0.3, chestY: 0.4, shoulderY: 0.1, shoulderW: 0.31, neckY: 0.26, upperArm: 0.3, foreArm: 0.3, headR: 0.29 });
  const yH = d.hipY, yW = yH + d.spineY, yC = yW + d.chestY, ySh = yC + d.shoulderY, yN = yC + d.neckY, R = d.headR, HH = 0.62;
  const L = { yH, yW, yC, ySh, yN };
  const wood = '#a8713f', woodD = '#75492b', woodL = '#cf9a5e', paint = '#f3dcab', ink = '#281d20', red = '#dd4630', paper = '#f6eed8';
  const straw = '#f0d27a', strawD = '#b48a36', hatC = '#30283c', moss = '#86c25c';
  const FA = (deg, sx) => (90 - sx * deg) * D2R;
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

  // ---- 기둥 몸통(손으로 깎은 듯 살짝 울퉁불퉁)
  const carve = (a) => 1 + 0.03 * Math.cos(a * 3 + 0.8) + 0.016 * Math.cos(a * 5);
  const tw = chainW(['hips', 'spine', 'chest', 'head'], [yW, yC, yN], [0.1, 0.1, 0.04]);
  const y0 = yH + 0.04;                                   // 글씨 판 구간은 고리 간격을 0.2 로 고르게 둔다
  const body = column(B, 0, 0, [
    [yH - 0.14, 0.2, 0.2, woodD], [yH - 0.07, 0.29, 0.29], [yH - 0.02, 0.275, 0.275, woodD], [y0, 0.262, 0.262, wood], [y0 + 0.2, 0.255, 0.255], [y0 + 0.4, 0.252, 0.252],
    [y0 + 0.6, 0.255, 0.255], [y0 + 0.8, 0.262, 0.262], [yN - 0.03, 0.27, 0.27], [yN + 0.03, 0.25, 0.25, woodD],
  ], tw, { seg: 14, capStart: 'round', capSeg: 2, shape: carve });
  // 글씨 판: 붉은 테두리 + 흰 종이 + 먹 글씨
  const rect = sup(7);
  surfPatch(B, body, 90 * D2R, 5.05, 25 * D2R, 1.8, red, { seg: 16, rings: 2, lift: 0.004, shape: rect });
  surfPatch(B, body, 90 * D2R, 5.05, 21.5 * D2R, 1.65, paper, { seg: 16, rings: 2, lift: 0.008, shape: rect });
  TOTEM_GLYPHS.forEach((gl, i) => {
    const fc = 6.16 - i * 0.74;
    for (const [u0, v0, u1, v1] of gl) B.band(body, [[(90 - u0 * 14) * D2R, fc + v0 * 0.3], [(90 - u1 * 14) * D2R, fc + v1 * 0.3]], 0.02, ink, { lift: 0.012, sub: 1 });
  });
  // 이끼
  const blob = (th) => 1 + 0.22 * Math.cos(th * 3 + 1) + 0.12 * Math.cos(th * 5);
  surfPatch(B, body, 245 * D2R, 3.9, 24 * D2R, 0.6, moss, { seg: 12, rings: 2, lift: 0.006, shape: blob });
  surfPatch(B, body, 10 * D2R, 6.4, 17 * D2R, 0.45, moss, { seg: 10, rings: 2, lift: 0.006, shape: blob });
  // 나뭇결과 옹이
  for (const [a, f0, f1] of [[200, 3.3, 7.2], [292, 4.6, 8.2], [330, 3.2, 6.0], [158, 3.4, 5.6]]) B.band(body, [[a * D2R, f0, 0], [(a + 3) * D2R, lerp(f0, f1, 0.4), 0.016], [(a - 2) * D2R, lerp(f0, f1, 0.75), 0.012], [(a + 1) * D2R, f1, 0]], 0.014, woodD, { lift: 0.004, sub: 2 });
  surfPatch(B, body, 300 * D2R, 6.3, 9 * D2R, 0.3, woodD, { seg: 8, rings: 1, lift: 0.005 });
  surfPatch(B, body, 300 * D2R, 6.3, 4.5 * D2R, 0.15, woodL, { seg: 6, rings: 1, lift: 0.008 });

  // ---- 금줄(새끼줄)과 오색 천
  {
    const n = 16, rings = [];
    for (let i = 0; i <= n; i++) {
      const a = -PI / 2 + (i / n) * TAU;
      rings.push({ p: [Math.cos(a) * ropeR, ropeY + 0.014 * Math.sin(a * 2), Math.sin(a) * ropeR], r: i % 2 ? 0.05 : 0.04, col: i % 2 ? straw : strawD, w: { chest: 1 } });
    }
    B.sweep(rings, { seg: 5, ref: [0, 1, 0] });
  }
  strips.forEach(([deg, c, len], i) => {
    const a = deg * D2R, ca = Math.cos(a), sa = Math.sin(a);
    tuft(B, [0, 0.01, 0], [ca * 0.03, -len, sa * 0.03], 0.036, 0.006, c, { bone: 'strip' + i, ref: [ca, 0, sa], cap: false, mid: 1.05, bend: [ca * 0.02, 0, sa * 0.02], seg: 4 });
  });

  // ---- 얼굴 기둥: 흰 칠 바탕, 퉁방울눈, 불꽃 눈썹, 긴 코, 이를 드러낸 입
  const head = B.sweep([
    { p: [0, -0.035, 0], rx: R * 0.88, rz: R * 0.88, col: wood }, { p: [0, 0.04, 0], rx: R, rz: R }, { p: [0, HH * 0.35, 0], rx: R * 1.04, rz: R * 1.04 },
    { p: [0, HH * 0.7, 0], rx: R * 1.04, rz: R * 1.04 }, { p: [0, HH * 0.94, 0], rx: R, rz: R }, { p: [0, HH + 0.03, 0], rx: R * 0.9, rz: R * 0.9 },
  ], { seg: 14, bone: 'head', capEnd: 'flat', shape: carve });
  facePaint(B, rig.world[rig.index.head], (x, y, z) => (z > 0 && Math.abs(Math.atan2(x, z)) < 66 * D2R && y > 0.04 && y < HH * 0.94 ? paint : null));
  const E = [0, eyeY, eyeZ];
  for (const sx of [1, -1]) {
    const q = onSurf(head, FA(27, sx), 2.8, 0.004, 0.45);
    addEye(B, G, q.p, q.n, sx, {
      w: R * 0.3, h: R * 0.3, d: R * 0.15, col: '#fff8ea', iris: { col: look.eyes, k: 1.25 }, pupil: 'round', pupilK: 0.5, rim: ink, rimW: R * 0.07, hi: 0.9, look: [-0.1, -0.08], roll: 0.1,
      lid: { col: ink, y: 1.02, h: 0.55, tilt: 0.42, w: 1.15 }, bone: 'eyes', org: E,
    });
    const b0 = onSurf(head, FA(8, sx), 3.3, 0.006), b1 = onSurf(head, FA(52, sx), 3.95, 0.006);
    tuft(B, b0.p, add3(b1.p, [sx * 0.03, 0.05, 0]), 0.045, 0.02, ink, { bone: 'head', ref: [0, 0.2, 1], bend: [0, 0.035, 0.03], mid: 1.1 });
    patch(B, onSurf(head, FA(50, sx), 2.05, 0.004), 0.05, 0.05, red, { bone: 'head' });
  }
  B.sweep([
    { p: [0, HH * 0.7, R * 0.98], rx: 0.03, rz: 0.03, col: woodL }, { p: [0, HH * 0.55, R * 1.06], rx: 0.036, rz: 0.04 }, { p: [0, HH * 0.4, R * 1.13], rx: 0.05, rz: 0.055 },
    { p: [0, HH * 0.33, R * 1.15], rx: 0.062, rz: 0.062, col: '#e58a62' },
  ], { seg: 8, bone: 'head', capStart: 'round', capEnd: 'round', capSeg: 2 });
  {
    const mf = (deg) => 1.3 + 0.5 * (deg / 54) * (deg / 54);
    B.band(head, [-54, -34, -12, 12, 34, 54].map((dg, i) => [FA(dg, 1), mf(dg), i === 0 || i === 5 ? 0 : 0.105]), 0.1, '#3a1418', { lift: 0.005, sub: 2 });
    for (let i = -3; i <= 3; i++) {
      const dg = i * 13.5, up = (i + 3) % 2 === 0;
      const q = onSurf(head, FA(dg, 1), mf(dg) + (up ? 0.13 : -0.13), 0.012);
      B.box(0.052, 0.058, 0.03, IVORY, { bone: 'head', pos: q.p, rot: [0, Math.atan2(q.n[0], q.n[2]), 0] });
    }
  }
  tuft(B, [0, 0, 0], [0, -0.26, 0.06], 0.075, 0.03, ink, { bone: 'beard', ref: [0, 0.2, 1], mid: 0.9, bend: [0, 0, 0.025], seg: 6, capSeg: 2 });

  // ---- 사모(관모): 낮은 앞단 + 높은 뒷단 + 흔들리는 양 날개
  B.sweep([
    { p: [0, HH - 0.02, 0], rx: R * 1.1, rz: R * 1.1, col: hatC }, { p: [0, HH + 0.05, 0], rx: R * 1.12, rz: R * 1.12 }, { p: [0, HH + 0.14, 0], rx: R, rz: R }, { p: [0, HH + 0.19, -0.01], rx: R * 0.8, rz: R * 0.8 },
  ], { seg: 12, bone: 'head', capEnd: 'round', capLen: 0.04, capSeg: 2 });
  B.sweep([
    { p: [0, HH + 0.1, -R * 0.38], rx: R * 0.72, rz: R * 0.52, col: hatC }, { p: [0, HH + 0.28, -R * 0.42], rx: R * 0.7, rz: R * 0.5 }, { p: [0, HH + 0.35, -R * 0.42], rx: R * 0.55, rz: R * 0.4, col: tone(hatC, 0, 0.07) },
  ], { seg: 10, bone: 'head', capEnd: 'round', capLen: 0.04, capSeg: 2 });
  B.sweep([{ p: [0, HH, 0], rx: R * 1.135, rz: R * 1.135, col: '#e2b84a' }, { p: [0, HH + 0.035, 0], rx: R * 1.14, rz: R * 1.14 }], { seg: 12, bone: 'head' });
  for (const sx of [1, -1]) {
    const dir = norm3([sx, 0.12, -0.15]);
    tuft(B, [0, 0, 0], [dir[0] * 0.4, dir[1] * 0.4, dir[2] * 0.4], 0.085, 0.012, hatC, { bone: sx > 0 ? 'wingL' : 'wingR', ref: [0, 1, 0.5], mid: 1.25, seg: 6, capSeg: 2 });
  }

  // ---- 나뭇가지 팔, 뿌리 다리
  for (const [Ln, sx] of SIDES) {
    bipedArm(B, d, L, Ln, sx, [0.078, 0.066, 0.074, 0.06, 0.058], woodD, { seg: 7 });
    B.orb(0.1, woodD, { bone: 'arm' + Ln, pos: [-sx * 0.02, 0, 0], scale: [1.1, 1, 1] }, 7, 5);
    const hd = 'hand' + Ln;
    B.orb(0.07, woodD, { bone: hd, pos: [0, -0.02, 0], scale: [1, 1.1, 1.05] }, 7, 5);
    for (const k of [-1, 0, 1]) horn(B, [[k * 0.03, -0.05, 0.015], [k * 0.075, -0.15 - (k ? 0 : 0.03), 0.07], [k * 0.1, -0.24 - (k ? 0 : 0.05), 0.03]], 0.028, wood, { bone: hd, seg: 5, n: 3 });
    bipedLeg(B, d, L, Ln, sx, [0.11, 0.1, 0.092, 0.098, 0.105], woodD, { seg: 7 });
    const ft = 'foot' + Ln, g = -d.ankle;
    B.sweep([{ p: [0, g + 0.05, -0.1], rx: 0.08, rz: 0.05, col: woodD }, { p: [0, g + 0.065, 0], rx: 0.11, rz: 0.065 }, { p: [0, g + 0.045, 0.1], rx: 0.1, rz: 0.045 }], { seg: 8, bone: ft, ref: [0, 1, 0], capStart: 'round', capEnd: 'round', capSeg: 2 });
    for (const k of [-1, 0, 1]) horn(B, [[k * 0.05, g + 0.045, 0.08], [k * 0.11, g + 0.06, 0.18], [k * 0.17, g + 0.014, 0.27 - Math.abs(k) * 0.03]], 0.036, woodD, { bone: ft, seg: 5, n: 3, col2: wood, ref: [0, 1, 0] });
  }
  // 왼 어깨의 잔가지와 잎, 오른 어깨의 이끼
  horn(B, [[0.02, 0.06, -0.02], [0.13, 0.2, -0.06], [0.1, 0.36, -0.02]], 0.03, woodD, { bone: 'armL', seg: 5, n: 4, taper: 0.7 });
  tuft(B, [0.1, 0.35, -0.02], [0.3, 0.44, 0.03], 0.07, 0.008, moss, { bone: 'armL', ref: [0, 1, -0.4], tip: '#b4e074', seg: 4, mid: 1.1 });
  tuft(B, [0.1, 0.35, -0.02], [-0.02, 0.54, 0.02], 0.065, 0.008, '#9ad466', { bone: 'armL', ref: [1, 0.2, -0.5], seg: 4, mid: 1.1 });
  B.orb(0.085, moss, { bone: 'armR', pos: [-0.01, 0.055, 0], scale: [1.1, 0.55, 1.1] }, 7, 4);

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
  const rel = (p, bone) => { const o = rig.world[rig.index[bone]]; return [p[0] - o.x, p[1] - o.y, p[2] - o.z]; };
  const faceRot = (n) => [-Math.asin(clamp(n[1], -1, 1)), Math.atan2(n[0], n[2]), 0];

  // ---- 몸통: 모서리를 굴린 돌덩이
  const blocky = sup(3.2);
  const tw = chainW(['hips', 'spine', 'chest', 'head'], [yW, yC, yN + 0.02], [0.05, 0.05, 0.03]);
  const torso = column(B, 0, 0, [
    [yH - 0.1, 0.16, 0.14, stoneD], [yH - 0.02, 0.25, 0.2], [yW - 0.03, 0.262, 0.205], [yW + 0.03, 0.27, 0.21, armor], [yW + d.chestY * 0.5, 0.3, 0.225], [yC + 0.04, 0.335, 0.24],
    [ySh - 0.01, 0.335, 0.235], [ySh + 0.04, 0.22, 0.18, stone], [yN, 0.125, 0.125], [yN + 0.06, 0.115, 0.115],
  ], tw, { seg: 16, capStart: 'round', capSeg: 2, shape: blocky });
  // 흉갑과 빛나는 문양, 갈라진 틈
  surfPatch(B, torso, 90 * D2R, 4.8, 38 * D2R, 1.1, stoneL, { seg: 16, rings: 3, lift: 0.007, shape: sup(4) });
  {
    const q = onSurf(torso, 90 * D2R, 4.9, 0.012);
    B.add(domeGeo(0.085, 0.105, 0.012, 4, 1), dark, { rot: faceRot(q.n), order: 'YXZ', pos: rel(q.p, 'chest'), bone: 'chest' });
    G.add(domeGeo(0.055, 0.072, 0.024, 4, 1), glow, { rot: faceRot(q.n), order: 'YXZ', pos: rel(q.p, 'chest'), bone: 'chest' });
    G.band(torso, [[84 * D2R, 5.35, 0.006], [70 * D2R, 5.7, 0.022], [75 * D2R, 6.0, 0.016], [58 * D2R, 6.35, 0.024], [52 * D2R, 6.8, 0]], 0.02, glow, { lift: 0.011, sub: 1 });
    G.band(torso, [[97 * D2R, 4.4, 0.006], [106 * D2R, 4.0, 0.022], [99 * D2R, 3.6, 0.016], [112 * D2R, 3.15, 0]], 0.02, glow, { lift: 0.011, sub: 1 });
  }
  // ---- 갑옷 치마(세 단)와 허리띠
  {
    const top = yW - 0.01, len = d.spineY + d.legDrop + d.thigh * 0.62;
    const skirtSkin = (p) => {
      const t = clamp((top - p.y) / len, 0, 1), k = 0.62 * smooth(t * 1.15);
      if (k < 0.01) return { hips: 1 };
      const sL = clamp(0.5 + p.x / (d.hipW * 2), 0, 1);
      return { hips: 1 - k, legL: k * sL, legR: k * (1 - sL) };
    };
    const sk = [[0, 0.275, 0.215, armor], [0.3, 0.3, 0.245, armor], [0.3, 0.31, 0.255, stoneD], [0.62, 0.33, 0.275, stoneD], [0.62, 0.34, 0.285, armor], [0.94, 0.355, 0.3, armor], [1, 0.345, 0.29, stoneL]];
    B.sweep(sk.map(([t, rx, rz, col]) => ({ p: [0, top - len * t, 0], rx, rz, col })).reverse(), { seg: 16, skin: skirtSkin, shape: blocky, capStart: 'flat' });
    const bw = { hips: 0.5, spine: 0.5 };
    B.sweep([[yW - 0.045, 0.268, 0.21, stoneD], [yW - 0.03, 0.288, 0.23, stoneL], [yW + 0.03, 0.292, 0.234, stoneL], [yW + 0.045, 0.275, 0.215, stoneD]].map(([y, rx, rz, col]) => ({ p: [0, y, 0], rx, rz, col, w: bw })), { seg: 16, shape: blocky });
    B.orb(0.062, dark, { bone: 'hips', pos: [0, d.spineY, 0.236], scale: [1, 1, 0.5] }, 8, 5);
  }
  // ---- 팔다리
  for (const [Ln, sx] of SIDES) {
    bipedArm(B, d, L, Ln, sx, [0.105, 0.092, 0.086, 0.1, 0.09], stone, { col2: armor, seg: 8, shape: sup(2.6) });
    bipedFist(B, Ln, sx, 0.095, stoneD);
    B.orb(0.155, armor, { bone: 'arm' + Ln, pos: [sx * 0.015, 0.035, 0], scale: [1.12, 0.78, 1.18] }, 9, 6);
    B.orb(0.16, stoneD, { bone: 'arm' + Ln, pos: [sx * 0.015, -0.015, 0], scale: [1.16, 0.3, 1.22] }, 9, 4);
    bipedLeg(B, d, L, Ln, sx, [0.13, 0.118, 0.104, 0.118, 0.1], stone, { col2: armor, seg: 8, shape: sup(2.6) });
    bipedFoot(B, d, Ln, [0.1, 0.062, 0.27], stoneD, { toes: false });
  }
  // ---- 머리: 무뚝뚝한 돌 얼굴, 챙 아래로 빛나는 눈
  const HR = [[-0.95, 0.36, 0.34, 0.04], [-0.72, 0.76, 0.72, 0.03], [-0.38, 0.93, 0.9, 0.02], [0, 0.97, 0.96, 0], [0.4, 0.95, 0.93, 0], [0.75, 0.7, 0.7, 0], [0.95, 0.3, 0.3, 0]];
  const head = B.sweep(HR.map(([y, rx, rz, zo]) => ({ p: [hc[0], hc[1] + y * R, hc[2] + zo * R], rx: rx * R, rz: rz * R, col: stone })), { seg: 14, bone: 'head', capStart: 'round', capEnd: 'round', capLen: R * 0.08, capSeg: 2, shape: sup(2.5) });
  for (const sx of [1, -1]) {
    const q = onSurf(head, FA(30, sx), 3.15, 0.004, 0.5);
    addEye(B, G, q.p, q.n, sx, { w: R * 0.28, h: R * 0.15, d: R * 0.06, col: glow, pupil: null, hi: 0, rim: dark, rimW: R * 0.06, roll: 0.14, lid: { col: stoneD, y: 1.0, h: 1.1, tilt: 0.3, w: 1.2 }, bone: 'head' });
    // 콧수염
    const m0 = onSurf(head, FA(6, sx), 2.05, 0.006), m1 = onSurf(head, FA(40, sx), 1.3, 0.012);
    tuft(B, m0.p, m1.p, R * 0.075, R * 0.05, stoneL, { bone: 'head', ref: [0, 0.2, 1], bend: [0, R * 0.05, R * 0.05], mid: 1.0 });
  }
  {
    const q = onSurf(head, FA(0, 1), 3.2, 0), q1 = onSurf(head, FA(0, 1), 2.25, 0);
    B.sweep([{ p: add3(q.p, [0, 0, -R * 0.02]), rx: R * 0.06, rz: R * 0.05, col: stone }, { p: add3(q1.p, [0, R * 0.12, R * 0.1]), rx: R * 0.1, rz: R * 0.1 }, { p: add3(q1.p, [0, 0, R * 0.1]), rx: R * 0.14, rz: R * 0.1, col: stoneD }], { seg: 6, bone: 'head', capEnd: 'round', capSeg: 1 });
    B.band(head, [[FA(30, -1), 1.5, 0], [FA(14, -1), 1.66, 0.02], [FA(0, 1), 1.7, 0.024], [FA(14, 1), 1.66, 0.02], [FA(30, 1), 1.5, 0]], 0.02, dark, { lift: 0.005, sub: 2 });
    const c = onSurf(head, FA(0, 1), 0.9, 0);
    tuft(B, c.p, add3(c.p, [0, -R * 0.42, R * 0.06]), R * 0.17, R * 0.1, stoneL, { bone: 'head', ref: [0, 0.2, 1], mid: 0.9, seg: 6, capSeg: 2 });
  }
  // 투구: 챙, 둥근 몸, 꼭지와 붉은 술, 목 가리개
  B.sweep([
    { p: [0, hy - R * 0.06, hc[2]], rx: R * 1.2, rz: R * 1.2, col: dark }, { p: [0, hy + R * 0.02, hc[2]], rx: R * 1.2, rz: R * 1.2, col: armor }, { p: [0, hy + R * 0.1, hc[2]], rx: R * 1.07, rz: R * 1.07 },
    { p: [0, hy + R * 0.45, hc[2]], rx: R * 1.02, rz: R * 1.02 }, { p: [0, hy + R * 0.78, hc[2]], rx: R * 0.74, rz: R * 0.74 }, { p: [0, hy + R * 0.98, hc[2]], rx: R * 0.36, rz: R * 0.36, col: stoneL },
    { p: [0, hy + R * 1.06, hc[2]], rx: R * 0.14, rz: R * 0.14 }, { p: [0, hy + R * 1.22, hc[2]], rx: R * 0.1, rz: R * 0.1 },
  ], { seg: 14, bone: 'head', capStart: 'flat', capEnd: 'flat' });
  B.orb(R * 0.19, stoneL, { bone: 'head', pos: [0, hy + R * 1.3, hc[2]] }, 8, 5);
  B.add(domeGeo(R * 0.24, R * 0.3, R * 0.07, 4, 1), stoneL, { bone: 'head', pos: [0, hy + R * 0.42, hc[2] + R * 1.01] });
  G.add(domeGeo(R * 0.12, R * 0.16, R * 0.11, 4, 1), glow, { bone: 'head', pos: [0, hy + R * 0.42, hc[2] + R * 1.01] });
  for (const [ax, az] of [[1, -0.15], [-1, -0.15], [0, -1]]) {
    const n = norm3([ax, 0, az]);
    tuft(B, [n[0] * R, hy + R * 0.02, hc[2] + n[2] * R], [n[0] * R * 1.14, hy - R * 0.95, hc[2] + n[2] * R * 1.14], R * (ax ? 0.5 : 0.72), R * 0.07, armor, { bone: 'head', ref: n, mid: 1.05, tip: stoneD, cap: false, seg: 6 });
  }
  {
    const dir = norm3([0, -0.35, -1]);
    tuft(B, [0, 0, 0], [dir[0] * 0.34, dir[1] * 0.34, dir[2] * 0.34], R * 0.2, R * 0.13, red, { bone: 'tassel', ref: [1, 0, 0], tip: redL, bend: [0, 0.06, 0], seg: 6, capSeg: 2 });
  }
  // 이끼
  B.orb(0.1, moss, { bone: 'armL', pos: [0.03, 0.125, -0.02], scale: [1.2, 0.45, 1.15] }, 7, 4);
  B.orb(R * 0.42, moss, { bone: 'head', pos: [-R * 0.5, hy + R * 0.74, hc[2] - R * 0.36], scale: [1.2, 0.5, 1.1] }, 7, 4);
  surfPatch(B, torso, 215 * D2R, 4.6, 30 * D2R, 0.8, moss, { seg: 10, rings: 2, lift: 0.007 });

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
  armL: [0.2, 0, 1.2], foreL: [-0.4, 0, 0], armR: [0.3, 0, -1.0], foreR: [-0.7, 0, 0],
  legL: [-0.1, 0, 0.22], shinL: [0.25, 0, 0], legR: [0.05, 0, -0.14], shinR: [0.1, 0, 0],
};

// 살갗·나무·돌·털·비늘: 붓자국 결과 윤기를 달리한 재질
const SKIN = { rim: 0.65, detail: { s: 0.9, a: 0.26, w: 0.32 }, spec: { k: 0.12, p: 14 } };
const WOOD = { rim: 0.5, detail: { s: 0.8, a: 0.6, w: 0.45, y: 0.16 } };
const STONE = { rim: 0.5, detail: { s: 0.62, a: 0.5, w: 0.5 } };
const FUR = { rim: 0.75, detail: { s: 1.3, a: 0.62, w: 0.7, fur: true } };
const SCALE = { rim: 0.7, detail: { s: 1.1, a: 0.3, w: 0.25 }, spec: { k: 0.3, p: 22 } };
class BipedMonster extends RigModel {
  constructor(proto) {
    const body = proto.body, cfg = proto.cfg;
    super({ rig: body.rig, geometry: body.geometry, glowGeometry: body.glowGeometry || null, scale: cfg.scale || 1, height: body.height, toon: cfg.toon || SKIN });
    const rig = this.rig;
    this.proto = proto;
    this.dims = body.dims;
    this.I = rig.index;
    this.gait = { f0: 7, f1: 12, leg: 0.75, knee: 1.2, arm: 0.6, armL: 1, armR: 1, lean: 0.2, look: 1, bounce: 1, ...cfg.gait };
    this.stance = makePose(rig, null, cfg.stance || {});
    this.runPose = makePose(rig, null, {
      spine: [this.gait.lean, 0, 0], head: [-this.gait.lean * 0.5, 0, 0],
      foreL: [-1.05, 0, 0], foreR: [-1.05, 0, 0], armL: [0, 0, 0.1], armR: [0, 0, -0.1],
      ...(cfg.runOver || {}),
    });
    this.legMask = makeMask(rig, BIPED_LEGS);
    this.rollBone = rig.index.hips;
    this.deadPose = makePose(rig, null, { ...BIPED_DEAD, root: [0, -(this.dims.hipY - (cfg.lie ?? 0.2)), -0.25], ...(cfg.deadOver || {}) });
    this.L1 = this.dims.thigh;
    this.L2 = this.dims.shin;
    this.waddle = cfg.waddle || 0;
    this.stiff = cfg.stiff || 0;                 // 1 이면 몸통이 휘지 않는다(나무·돌)
    this.eyesI = rig.index.eyes;
    this._blink = 0.5 + Math.random() * 4;
    this._sway = Math.random() * 6.28;
    for (const dg of body.dangles || []) this.addDangle(dg.name, dg);
  }

  locomotion(P, t, m, dt) {
    const I = this.I, g = this.gait, S = this.stance;
    P.set(S);
    // 서 있을 때: 숨쉬기, 무게 중심 옮기기, 두리번거리기
    const br = Math.sin(t * 1.8 + this._sway), iw = 1 - m, soft = 1 - this.stiff;
    const sw = Math.sin(t * 0.6 + this._sway);
    P[I.chest * 3] -= 0.03 * br * iw * soft;
    P[I.spine * 3] += 0.02 * br * iw * soft;
    P[I.head * 3] += 0.015 * br * iw;
    P[I.head * 3 + 1] += 0.18 * Math.sin(t * 0.41 + this.phase) * iw * g.look;
    P[I.head * 3 + 2] += 0.05 * Math.sin(t * 0.29 + this._sway) * iw * g.look;
    P[I.hips * 3 + 2] += 0.025 * sw * iw * soft;
    P[I.spine * 3 + 2] -= 0.035 * sw * iw * soft;
    P[I.legL * 3 + 2] -= 0.025 * sw * iw * soft;
    P[I.legR * 3 + 2] -= 0.025 * sw * iw * soft;
    P[I.armL * 3 + 2] += 0.035 * br * iw;
    P[I.armR * 3 + 2] -= 0.035 * br * iw;
    P[I.foreL * 3] -= 0.04 * br * iw;
    P[I.foreR * 3] -= 0.04 * br * iw;
    if (m < 0.005) return;

    this.phase += dt * (g.f0 + (g.f1 - g.f0) * m);
    const ph = this.phase, s = Math.sin(ph), c = Math.cos(ph);
    const R = this.runPose;
    const n3 = this.rig.count * 3;
    for (let i = 0; i < n3; i++) P[i] += (R[i] - P[i]) * m;
    const A = g.leg * (0.55 + 0.45 * m) * Math.min(1, m * 2.2), K = g.knee * m, Bm = g.arm * m;
    const kL = Math.max(0, c), kR = Math.max(0, -c);
    P[I.legL * 3] += -A * s - 0.14 * m;
    P[I.shinL * 3] += 0.2 * m + K * kL * kL * (0.6 + 0.4 * kL);
    P[I.legR * 3] += A * s - 0.14 * m;
    P[I.shinR * 3] += 0.2 * m + K * kR * kR * (0.6 + 0.4 * kR);
    P[I.armL * 3] += Bm * s * g.armL;
    P[I.armR * 3] += -Bm * s * g.armR;
    P[I.foreL * 3] += 0.3 * Bm * s * g.armL;
    P[I.spine * 3 + 1] += 0.16 * s * m * soft;
    P[I.hips * 3 + 1] += -0.11 * s * m;
    P[I.hips * 3 + 2] += (0.04 + this.waddle) * c * m;
    P[I.spine * 3 + 2] += -(0.04 + this.waddle * 0.6) * c * m * (0.4 + 0.6 * soft);
    P[I.head * 3 + 1] += -0.06 * s * m;
    P[I.head * 3 + 2] += 0.03 * c * m;
    P[this.rig.PY] += (0.045 * Math.cos(ph * 2 + 0.5) - 0.02) * m * g.bounce;
  }

  groundOffset(P) {
    const I = this.I, L1 = this.L1, L2 = this.L2;
    const a1 = P[I.legL * 3], b1 = P[I.shinL * 3], a2 = P[I.legR * 3], b2 = P[I.shinR * 3];
    const e1 = L1 * Math.cos(a1) * Math.cos(P[I.legL * 3 + 2]) + L2 * Math.cos(a1 + b1);
    const e2 = L1 * Math.cos(a2) * Math.cos(P[I.legR * 3 + 2]) + L2 * Math.cos(a2 + b2);
    return Math.max(e1, e2) - (L1 + L2);
  }

  applyPose(P, groundW) {
    super.applyPose(P, groundW);
    const I = this.I, b = this.bones;
    // 허리 회전을 허리와 가슴에 나눈다(등이 부드럽게 휜다)
    const sp = b[I.spine].rotation, ch = b[I.chest].rotation;
    ch.set(ch.x + sp.x * 0.42, ch.y + sp.y * 0.45, ch.z + sp.z * 0.42);
    sp.set(sp.x * 0.58, sp.y * 0.55, sp.z * 0.58);
    // 발바닥은 되도록 땅과 나란하게
    const k = 1 - this.deadW;
    for (const Ln of ['L', 'R']) {
      const a = P[I['leg' + Ln] * 3] + P[I['shin' + Ln] * 3];
      b[I['foot' + Ln]].rotation.x += clamp(-a * 0.85, -0.5, 0.75) * k;
    }
  }

  afterUpdate(dt) { blinkEyes(this, dt); }

  resolveAction(name, opts) { return resolveMonsterAction(this, name, opts); }
}

function bipedProto(def, look) {
  let body, cfg, defs;
  const scale = look.scale || 1;
  if (look.totem) {
    body = buildTotem(look);
    cfg = {
      scale, toon: WOOD, waddle: 0.13, stiff: 1, lie: 0.29,
      stance: { armL: [0.05, 0, 0.3], foreL: [-0.35, 0, 0], armR: [0.05, 0, -0.3], foreR: [-0.35, 0, 0], legL: [0, 0, 0.1], legR: [0, 0, -0.1] },
      gait: { f0: 5.5, f1: 9, leg: 0.5, knee: 0.6, arm: 0.3, lean: 0.06, look: 0.4, bounce: 1.6 },
      runOver: { foreL: [-0.5, 0, 0], foreR: [-0.5, 0, 0] },
      deadOver: { legL: [0.2, 0, 0.2], legR: [0.2, 0, -0.2] },
    };
    defs = bipedDefs({ spinCircle: true });
  } else if (look.stone) {
    body = buildStatue(look);
    cfg = {
      scale, toon: STONE, waddle: 0.04, stiff: 0.8, lie: 0.24,
      stance: { armR: [-0.35, 0, -0.12], foreR: [-1.0, 0, 0], handR: [-0.22, 0, 0], armL: [0.03, 0, 0.1], foreL: [-0.2, 0, 0], legL: [0, 0, 0.05], legR: [0, 0, -0.05] },
      gait: { f0: 5.5, f1: 9.5, leg: 0.5, knee: 0.75, arm: 0.3, armR: 0, lean: 0.05, look: 0.2 },
      runOver: { armR: [-0.35, 0, -0.12], foreR: [-1.0, 0, 0], handR: [-0.22, 0, 0], foreL: [-0.4, 0, 0] },
    };
    defs = bipedDefs();
  } else {
    const kind = def.boss || look.mane ? 'boss' : look.bulky ? 'dokkaebi' : 'imp';
    const v = GOBLIN[kind];
    body = buildGoblin(look, v, kind);
    cfg = { scale, stance: v.stance, gait: v.gait, runOver: v.runOver, waddle: look.bulky ? 0.06 : 0.03, lie: v.hip[1] * 0.95 };
    defs = bipedDefs();
  }
  const I = body.rig.index;
  return {
    body, cfg, defs, compiled: new Map(), kinds: (def.attacks || []).map(attackKind), shake: [I.spine, I.head],
    create() { return new BipedMonster(this); },
  };
}

// ================================================================== 네 발 짐승
// 몸통은 꼬리 쪽(-Z) → 가슴(+Z)으로 이어지는 매끈한 관 하나. body 고리: [z, y(H 기준), 반폭, 반높이]
const QUAD = {
  boar: {
    legU: 0.24, legD: 0.2, sw: 0.2, zF: 0.34, zB: -0.36, legR: [0.115, 0.085, 0.066], paw: [0.072, 0.048, 0.1], pawH: 0.058, haunch: 0.16, shoulder: 0.14,
    body: [[-0.62, 0.04, 0.13, 0.15], [-0.5, 0.01, 0.28, 0.3], [-0.24, 0, 0.33, 0.35], [0.04, 0.02, 0.35, 0.38], [0.28, 0.05, 0.355, 0.41], [0.48, 0.04, 0.31, 0.37], [0.6, 0.02, 0.24, 0.3]],
    neck: [[0.04, 0.44, 0.3, 0.35], [0.01, 0.56, 0.27, 0.31], [-0.01, 0.66, 0.24, 0.26]],
    neckAt: [0.0, 0.55], headAt: [-0.02, 0.1], jawAt: [-0.13, 0.1], eyesAt: [0.075, 0.14], headK: 1,
    tailAt: [0.14, -0.6], f0: 7, f1: 13, swing: 0.5, knee: 0.9, tailSway: 0.35, tailF: 5,
    stance: { neck: [0.1, 0, 0] },
  },
  wolf: {
    legU: 0.3, legD: 0.3, sw: 0.14, zF: 0.32, zB: -0.34, legR: [0.1, 0.07, 0.055], paw: [0.072, 0.046, 0.15], pawH: 0.056, haunch: 0.15, shoulder: 0.12,
    body: [[-0.54, 0.05, 0.1, 0.11], [-0.44, 0.04, 0.195, 0.2], [-0.25, 0.04, 0.205, 0.2], [-0.05, 0.03, 0.205, 0.205], [0.15, 0, 0.24, 0.265], [0.33, -0.01, 0.25, 0.29], [0.47, 0.02, 0.2, 0.25], [0.55, 0.04, 0.13, 0.17]],
    neck: [[0.03, 0.36, 0.2, 0.23], [0.13, 0.45, 0.18, 0.2], [0.24, 0.54, 0.16, 0.17], [0.32, 0.62, 0.14, 0.145]],
    neckAt: [0.13, 0.45], headAt: [0.21, 0.2], jawAt: [-0.085, 0.08], eyesAt: [0.05, 0.13], headK: 1.28,
    tailAt: [0.1, -0.52], f0: 7.5, f1: 13, swing: 0.55, knee: 1.0, tailSway: 0.22, tailF: 1.6,
    stance: { neck: [0.06, 0, 0], legF: [0.1, 0, 0], shinF: [-0.16, 0, 0], legB: [-0.28, 0, 0], shinB: [0.5, 0, 0] },
  },
  fox: {
    legU: 0.26, legD: 0.26, sw: 0.115, zF: 0.28, zB: -0.3, legR: [0.078, 0.054, 0.042], paw: [0.054, 0.036, 0.115], pawH: 0.044, haunch: 0.12, shoulder: 0.095,
    body: [[-0.46, 0.035, 0.08, 0.09], [-0.38, 0.03, 0.16, 0.165], [-0.2, 0.03, 0.165, 0.165], [-0.02, 0.025, 0.165, 0.17], [0.15, 0, 0.19, 0.21], [0.3, 0, 0.195, 0.225], [0.42, 0.02, 0.16, 0.195], [0.49, 0.035, 0.105, 0.135]],
    neck: [[0.02, 0.3, 0.155, 0.18], [0.1, 0.39, 0.135, 0.155], [0.2, 0.47, 0.115, 0.13], [0.27, 0.535, 0.105, 0.115]],
    neckAt: [0.1, 0.39], headAt: [0.19, 0.16], jawAt: [-0.085, 0.08], eyesAt: [0.05, 0.13], headK: 1.18,
    tailAt: [0.08, -0.44], f0: 7.5, f1: 13, swing: 0.55, knee: 1.0, tailSway: 0.16, tailF: 1.3,
    stance: { neck: [0.02, 0, 0], legF: [0.1, 0, 0], shinF: [-0.16, 0, 0], legB: [-0.28, 0, 0], shinB: [0.5, 0, 0] },
  },
  tiger: {
    legU: 0.36, legD: 0.32, sw: 0.19, zF: 0.44, zB: -0.48, legR: [0.13, 0.095, 0.08], paw: [0.105, 0.06, 0.19], pawH: 0.07, haunch: 0.2, shoulder: 0.17,
    body: [[-0.76, 0.04, 0.14, 0.16], [-0.62, 0.02, 0.265, 0.28], [-0.32, 0.02, 0.275, 0.275], [-0.04, 0.02, 0.27, 0.275], [0.24, 0.01, 0.31, 0.335], [0.5, 0.03, 0.32, 0.36], [0.68, 0.05, 0.26, 0.31], [0.78, 0.07, 0.17, 0.21]],
    neck: [[0.06, 0.52, 0.27, 0.31], [0.14, 0.64, 0.25, 0.27], [0.22, 0.74, 0.23, 0.24], [0.27, 0.82, 0.21, 0.215]],
    neckAt: [0.14, 0.64], headAt: [0.14, 0.22], jawAt: [-0.105, 0.09], eyesAt: [0.06, 0.15], headK: 1.22,
    tailAt: [0.1, -0.73], f0: 6.5, f1: 11.5, swing: 0.55, knee: 0.95, tailSway: 0.3, tailF: 1.4,
    stance: { neck: [0.08, 0, 0], legF: [0.08, 0, 0], shinF: [-0.12, 0, 0], legB: [-0.24, 0, 0], shinB: [0.42, 0, 0] },
  },
};

function quadPalette(kind, look, boss) {
  const eyes = look.eyes;
  if (look.pal) return { eyes, ...look.pal };
  if (kind === 'boar') return { body: '#84552f', back: '#5e3a22', belly: '#6b4428', leg: '#4a2f20', paw: '#2a1c16', muzzle: '#a3704a', snout: '#e0a090', crest: '#3a2318', earIn: '#b07a62', nose: '#5a2e2a', eyes, lid: '#5e3a22' };
  if (kind === 'wolf') return { body: '#8b96b0', back: '#59637f', belly: '#f0f3f8', leg: '#8b96b0', sock: '#aab3c8', paw: '#c9d0de', toe: '#e9edf4', earIn: '#e3aab4', nose: '#1f1c26', eyes, lid: '#454d66', tip: '#f0f3f8', tailBase: '#59637f' };
  if (kind === 'fox') {
    if (boss) return { body: '#f7f4ee', back: '#e6e1ec', belly: '#ffffff', leg: '#f7f4ee', sock: null, paw: '#f7f4ee', earIn: '#f0a0b0', earTip: '#e0445e', nose: '#3a2630', eyes, lid: '#e0445e', mark: '#e0445e', tip: '#cfeaff', glow: look.glow };
    return { body: '#f2812a', back: '#d9641c', belly: '#fff3de', leg: '#f2812a', sock: '#4a2a22', paw: '#3a201a', earIn: '#ffd9c0', earTip: '#3a201a', nose: '#2a1a1a', eyes, lid: '#b84d14', tip: '#fff3de', glow: look.glow };
  }
  if (look.tiger) return { body: '#23222e', back: '#191822', belly: '#403e55', leg: '#23222e', paw: '#191822', muzzle: '#4e4b66', earIn: '#5a2030', nose: '#6a2a2a', eyes, lid: '#101016', stripe: mix(look.stripes, look.glow, 0.6), glowStripes: true, glow: look.glow, ruff: '#34323f' };
  return { body: '#33313f', back: '#262431', belly: '#5b5876', leg: '#33313f', paw: '#262431', muzzle: '#6a6788', earIn: '#8f74e6', nose: '#4a3a66', eyes, lid: '#1b1a24', stripe: '#9478ee', glow: look.glow, ruff: '#454257' };
}

// ---- 머리(본 'head' 좌표, +Z 가 코끝)
function jawGeo(B, R, k, col, tongue) {
  B.sweep(R.map(([z, y, rx, ry]) => ({ p: [0, y * k, z * k], rx: rx * k, rz: ry * k, col })), { seg: 10, bone: 'jaw', ref: [0, 1, 0], capStart: 'round', capEnd: 'round', capLen: 0.015 * k });
  if (tongue) {
    const a = R[1], b = R[R.length - 1];
    B.orb(1, tongue, { bone: 'jaw', pos: [0, (a[1] + a[3] * 0.72) * k, (a[0] + b[0]) * 0.52 * k], scale: [a[2] * 0.74 * k, 0.006 * k + 0.003, (b[0] - a[0]) * 0.5 * k] }, 8, 4);
  }
}

function canineHead(B, G, rig, P, s, o) {
  const k = s.headK || 1, fox = !!o.fox, mz = fox ? 0.84 : 1;
  const hw = rig.world[rig.index.head], E = [0, s.eyesAt[0] * k, s.eyesAt[1] * k];
  const R = [[-0.15, 0, 0.07, 0.075], [-0.07, 0.012, 0.14, 0.13], [0.03, 0.014, 0.158, 0.138], [0.1, 0, 0.146, 0.122], [0.165, -0.03, 0.09 * mz, 0.078], [0.25, -0.044, 0.07 * mz, 0.06], [0.33, -0.05, 0.054 * mz, 0.046]];
  const surf = B.sweep(R.map(([z, y, rx, ry]) => ({ p: [0, y * k, z * k], rx: rx * k, rz: ry * k, col: P.body })), { seg: 14, bone: 'head', ref: [0, 1, 0], capStart: 'round', capEnd: 'round', capLen: 0.022 * k });
  facePaint(B, hw, (x, y, z) => {
    if (z > 0.13 * k) return y < -0.04 * k ? P.belly : null;
    if (z > -0.03 * k && y < -0.04 * k) return P.belly;
    return null;
  });
  // 코, 입 안, 아래턱
  B.orb(0.032 * k, P.nose, { bone: 'head', pos: [0, -0.03 * k, 0.345 * k], scale: [1.2 * mz, 0.85, 0.85] }, 8, 6);
  B.orb(1, '#7a2634', { bone: 'head', pos: [0, -0.1 * k, 0.21 * k], scale: [0.05 * mz * k, 0.012 * k, 0.1 * k] }, 8, 4);
  jawGeo(B, [[-0.02, -0.02, 0.05, 0.028], [0.07, -0.025, 0.056 * mz, 0.03], [0.16, -0.022, 0.046 * mz, 0.027], [0.225, -0.016, 0.03 * mz, 0.02]], k, P.belly, '#e0667a');
  for (const sx of [1, -1]) {
    const A = (deg) => (sx > 0 ? 180 - deg : deg) * D2R;
    // 귀(겉·속)
    const eh = o.earH, ew = 0.062 * (o.earR || 1);
    const e0 = [sx * 0.084 * k, 0.09 * k, -0.045 * k], e1 = [sx * (0.084 + eh * 0.22) * k, (0.09 + eh) * k, -0.075 * k];
    tuft(B, e0, e1, ew * k, 0.024 * k, P.body, { bone: 'head', bend: [sx * 0.022 * k, 0, 0.01 * k], tip: P.earTip || P.back, col2: P.earTip ? P.body : P.back, mid: 0.84 });
    tuft(B, add3(e0, [0, 0.022 * k, 0.016 * k]), add3(e1, [-sx * 0.014 * k, -eh * 0.26 * k, 0.014 * k]), ew * 0.6 * k, 0.012 * k, P.earIn, { bone: 'head', bend: [sx * 0.018 * k, 0, 0.012 * k], cap: false });
    // 볼 털
    const ck = (o.cheek || 1) * k;
    tuft(B, [sx * 0.11 * k, -0.025 * k, 0.03 * k], [sx * (0.11 * k + 0.12 * ck), -0.09 * ck - 0.01 * k, -0.045 * k], 0.052 * ck, 0.024 * k, P.belly, { bone: 'head', ref: [sx, 0.3, 0.4], bend: [0, -0.02 * ck, 0] });
    tuft(B, [sx * 0.118 * k, 0.03 * k, 0.0], [sx * (0.118 * k + 0.1 * ck), -0.015 * ck, -0.09 * k], 0.046 * ck, 0.022 * k, o.cheekTop || P.belly, { bone: 'head', ref: [sx, 0.3, 0.4], bend: [0, -0.012 * ck, 0] });
    // 눈
    const q = onSurf(surf, A(36), 3.42, 0.002 * k, 0.35);
    addEye(B, G, q.p, q.n, sx, {
      w: 0.05 * k * (o.eyeK || 1), h: 0.038 * k * (o.eyeK || 1), col: P.eyes, pupil: 'slit', pupilK: 1.2, rim: '#16121c', roll: 0.34, hi: 0.9,
      lid: { col: P.lid, y: 1.02, h: 0.8, tilt: 0.24 }, bone: 'eyes', org: E,
    });
    // 송곳니
    horn(B, [[sx * 0.05 * mz * k, -0.09 * k, 0.27 * k], [sx * 0.052 * mz * k, -0.115 * k, 0.272 * k], [sx * 0.05 * mz * k, -0.138 * k, 0.266 * k]], 0.012 * k, IVORY, { bone: 'head', seg: 6, n: 3 });
    horn(B, [[sx * 0.027 * mz * k, 0.0, 0.2 * k], [sx * 0.027 * mz * k, 0.02 * k, 0.202 * k], [sx * 0.026 * mz * k, 0.036 * k, 0.198 * k]], 0.008 * k, IVORY, { bone: 'jaw', seg: 6, n: 3 });
  }
  if (P.mark) {
    // 이마·눈가의 붉은 무늬(구미호)
    patch(B, onSurf(surf, 90 * D2R, 2.0, 0.001), 0.013 * k, 0.05 * k, P.mark, { bone: 'head' });
    for (const sx of [1, -1]) {
      const A = (deg) => (sx > 0 ? 180 - deg : deg) * D2R;
      patch(B, onSurf(surf, A(72), 2.1, 0.001), 0.011 * k, 0.034 * k, P.mark, { bone: 'head', roll: sx * 0.5 });
      patch(B, onSurf(surf, A(12), 2.75, 0.001), 0.014 * k, 0.04 * k, P.mark, { bone: 'head', roll: sx * 1.2 });
    }
  }
}

function catHead(B, G, rig, P, s, o) {
  const k = s.headK || 1;
  const hw = rig.world[rig.index.head], E = [0, s.eyesAt[0] * k, s.eyesAt[1] * k];
  const SB = P.glowStripes ? G : B, lift = P.glowStripes ? 0.007 : 0.005;
  const R = [[-0.18, 0, 0.09, 0.09], [-0.09, 0.01, 0.19, 0.172], [0.02, 0.012, 0.218, 0.19], [0.1, 0, 0.208, 0.174], [0.165, -0.036, 0.148, 0.114], [0.235, -0.05, 0.132, 0.1], [0.29, -0.055, 0.104, 0.078]];
  const surf = B.sweep(R.map(([z, y, rx, ry]) => ({ p: [0, y * k, z * k], rx: rx * k, rz: ry * k, col: P.body })), { seg: 16, bone: 'head', ref: [0, 1, 0], capStart: 'round', capEnd: 'round', capLen: 0.03 * k });
  facePaint(B, hw, (x, y, z) => {
    if (z > 0.15 * k) return y < 0.0 ? P.muzzle : null;
    if (z > -0.02 * k && y < -0.075 * k) return P.muzzle;
    return null;
  });
  B.orb(0.036 * k, P.nose, { bone: 'head', pos: [0, -0.014 * k, 0.312 * k], scale: [1.3, 0.8, 0.8] }, 8, 6);
  B.orb(1, '#7a2634', { bone: 'head', pos: [0, -0.13 * k, 0.2 * k], scale: [0.09 * k, 0.014 * k, 0.09 * k] }, 8, 4);
  jawGeo(B, [[-0.02, -0.026, 0.09, 0.042], [0.06, -0.03, 0.112, 0.046], [0.14, -0.028, 0.1, 0.042], [0.19, -0.022, 0.07, 0.032]], k, P.muzzle, '#e0667a');
  // 이마 줄무늬
  for (const [f, a0, a1, w] of [[1.5, 60, 120, 0.032], [2.05, 56, 124, 0.036], [2.6, 64, 116, 0.03]]) SB.band(surf, [[a0 * D2R, f + 0.14, 0], [90 * D2R, f, w * k], [a1 * D2R, f + 0.14, 0]], w, P.stripe, { lift });
  if (o.king) SB.band(surf, [[90 * D2R, 1.35, 0.014 * k], [90 * D2R, 2.85, 0.03 * k]], 0.02, P.stripe, { lift: lift + 0.003 });
  for (const sx of [1, -1]) {
    const A = (deg) => (sx > 0 ? 180 - deg : deg) * D2R;
    SB.band(surf, [[A(40), 1.5, 0], [A(18), 1.62, 0.034 * k], [A(-8), 1.8, 0]], 0.03, P.stripe, { lift });
    SB.band(surf, [[A(34), 2.25, 0], [A(10), 2.35, 0.032 * k], [A(-14), 2.5, 0]], 0.03, P.stripe, { lift });
    // 둥근 귀
    B.orb(0.074 * k, P.body, { bone: 'head', pos: [sx * 0.158 * k, 0.19 * k, -0.05 * k], rot: [0, sx * 0.25, 0], scale: [1, 1, 0.42] }, 10, 8);
    B.orb(0.046 * k, P.earIn, { bone: 'head', pos: [sx * 0.156 * k, 0.186 * k, -0.027 * k], rot: [0, sx * 0.25, 0], scale: [1, 1, 0.3] }, 8, 6);
    // 볼 갈기
    const rf = P.ruff || P.belly;
    tuft(B, [sx * 0.17 * k, -0.02 * k, 0.04 * k], [sx * 0.36 * k, -0.1 * k, -0.05 * k], 0.08 * k, 0.032 * k, rf, { bone: 'head', ref: [sx, 0.2, 0.3], bend: [0, -0.03 * k, 0], tip: P.belly });
    tuft(B, [sx * 0.18 * k, 0.05 * k, 0.0], [sx * 0.35 * k, 0.03 * k, -0.12 * k], 0.068 * k, 0.03 * k, P.body, { bone: 'head', ref: [sx, 0.2, 0.3], bend: [0, -0.015 * k, 0] });
    tuft(B, [sx * 0.135 * k, -0.085 * k, 0.04 * k], [sx * 0.25 * k, -0.21 * k, -0.02 * k], 0.064 * k, 0.03 * k, rf, { bone: 'head', ref: [sx, 0.2, 0.3], bend: [0, -0.02 * k, 0], tip: P.belly });
    // 눈과 눈썹 점
    const q = onSurf(surf, A(38), 3.5, 0.003 * k, 0.25);
    addEye(B, G, q.p, q.n, sx, {
      w: 0.06 * k, h: 0.044 * k, col: P.eyes, pupil: 'slit', pupilK: 1.15, rim: '#0c0a10', roll: 0.3, hi: 0.85,
      lid: { col: P.lid, y: 1.0, h: 0.84, tilt: 0.3 }, bone: 'eyes', org: E,
    });
    patch(B, onSurf(surf, A(58), 2.95, 0.002), 0.03 * k, 0.018 * k, P.muzzle, { bone: 'head', roll: sx * 0.5 });
    // 송곳니
    const fg = o.fang * k;
    horn(B, [[sx * 0.07 * k, -0.105 * k, 0.25 * k], [sx * 0.075 * k, -0.105 * k - fg * 0.5, 0.262 * k], [sx * 0.068 * k, -0.105 * k - fg, 0.25 * k]], 0.022 * k, IVORY, { bone: 'head', seg: 6, n: 4 });
    horn(B, [[sx * 0.05 * k, 0.0, 0.15 * k], [sx * 0.05 * k, 0.028 * k, 0.153 * k], [sx * 0.048 * k, 0.05 * k, 0.147 * k]], 0.013 * k, IVORY, { bone: 'jaw', seg: 6, n: 3 });
  }
}

function boarHead(B, G, rig, P, s) {
  const hw = rig.world[rig.index.head], E = [0, s.eyesAt[0], s.eyesAt[1]];
  const R = [[-0.16, 0.02, 0.15, 0.17], [-0.04, 0.03, 0.228, 0.238], [0.1, 0.012, 0.218, 0.212], [0.24, -0.03, 0.158, 0.152], [0.38, -0.066, 0.118, 0.108], [0.49, -0.086, 0.104, 0.094]];
  const rings = R.map(([z, y, rx, ry]) => ({ p: [0, y, z], rx, rz: ry, col: P.body }));
  rings.push({ p: [0, -0.086, 0.49], rx: 0.108, rz: 0.098, col: P.snout }, { p: [0, -0.09, 0.515], rx: 0.1, rz: 0.09, col: P.snout });
  const surf = B.sweep(rings, { seg: 14, bone: 'head', ref: [0, 1, 0], capStart: 'round', capEnd: 'flat' });
  facePaint(B, hw, (x, y, z) => (z > 0.5 ? null : z > 0.2 && y < -0.03 ? P.muzzle : z > -0.02 && y < -0.1 ? P.muzzle : y > 0.19 && z < 0.2 ? P.back : null));
  jawGeo(B, [[-0.03, -0.02, 0.1, 0.045], [0.08, -0.03, 0.125, 0.05], [0.22, -0.035, 0.1, 0.045], [0.33, -0.03, 0.075, 0.035]], 1, P.muzzle, '#d0566a');
  for (const sx of [1, -1]) {
    const A = (deg) => (sx > 0 ? 180 - deg : deg) * D2R;
    // 콧구멍, 엄니, 귀, 눈
    B.orb(1, P.nose, { bone: 'head', pos: [sx * 0.036, -0.088, 0.516], scale: [0.017, 0.026, 0.008] }, 8, 4);
    horn(B, [[sx * 0.1, -0.15, 0.3], [sx * 0.2, -0.13, 0.36], [sx * 0.17, 0.06, 0.4]], 0.036, IVORY, { bone: 'head', n: 5, col2: '#fff8e6' });
    tuft(B, [sx * 0.165, 0.17, -0.05], [sx * 0.31, 0.25, -0.12], 0.07, 0.024, P.back, { bone: 'head', ref: [0.2 * sx, 0.2, 1], bend: [sx * 0.02, 0.03, 0] });
    tuft(B, [sx * 0.175, 0.17, -0.036], [sx * 0.28, 0.225, -0.09], 0.04, 0.012, P.earIn, { bone: 'head', ref: [0.2 * sx, 0.2, 1], bend: [sx * 0.02, 0.03, 0.006], cap: false });
    const q = onSurf(surf, A(30), 2.45, 0.003, 0.3);
    addEye(B, G, q.p, q.n, sx, {
      w: 0.06, h: 0.05, col: P.eyes, pupil: 'round', pupilK: 0.8, rim: '#1c120e', roll: 0.3, hi: 0.9,
      lid: { col: P.lid, y: 0.95, h: 0.9, tilt: 0.42 }, bone: 'eyes', org: E,
    });
  }
  // 머리 위 억센 털
  for (const [z, h] of [[0.12, 0.1], [0.02, 0.14], [-0.09, 0.15]]) tuft(B, [0, 0.21, z], [0, 0.23 + h, z - 0.1], 0.07, 0.03, P.crest, { bone: 'head', ref: [1, 0, 0], bend: [0, 0.02, 0.03] });
}

// ---- 다리와 발(바인드 좌표)
function quadLeg(B, rig, n, s, P, o = {}) {
  const back = n[0] === 'B', Ln = 'leg' + n, Sn = 'shin' + n, Pn = 'paw' + n, par = back ? 'body' : 'chest';
  const J = rig.world[rig.index[Ln]], K = rig.world[rig.index[Sn]], F = rig.world[rig.index[Pn]];
  const [r0, r1, r2] = s.legR;
  const sx = Math.sign(J.x);
  const c = P.leg, low = P.sock || c;
  const rings = [];
  const add = (y, z, rx, rz, col, w, dx = 0) => rings.push({ p: [J.x + dx * sx, y, J.z + z], rx, rz, col, w });
  if (back) {
    const hz = s.haunch;
    add(J.y + hz * 1.0, -0.01, r0 * 0.7, hz * 0.6, c, { [Ln]: 0.6, [par]: 0.4 }, -0.03);
    add(J.y + hz * 0.3, 0.01, r0 * 1.05, hz * 0.98, c, { [Ln]: 0.85, [par]: 0.15 }, -0.01);
    add(lerp(J.y, K.y, 0.45), 0.03, r0 * 1.0, hz * 0.86, c, { [Ln]: 1 });
    add(K.y + 0.04, 0.035, r1 * 1.1, r1 * 1.35, c, { [Ln]: 0.65, [Sn]: 0.35 });
    add(K.y - 0.05, 0.01, r1 * 0.98, r1 * 1.1, c, { [Ln]: 0.2, [Sn]: 0.8 });
    add(lerp(K.y, F.y, 0.5), -0.028, r2 * 1.06, r2 * 1.3, c, { [Sn]: 1 });
    add(lerp(K.y, F.y, 0.62), -0.03, r2 * 1.04, r2 * 1.25, low, { [Sn]: 1 });
    add(F.y + 0.035, -0.012, r2, r2 * 1.05, low, { [Sn]: 1 });
    add(F.y - 0.012, 0.0, r2 * 1.04, r2 * 1.08, low, { [Sn]: 0.4, [Pn]: 0.6 });
  } else {
    const sh = s.shoulder;
    add(J.y + sh * 1.25, -0.01, r0 * 0.65, sh * 0.6, c, { [Ln]: 0.6, [par]: 0.4 }, -0.025);
    add(J.y + sh * 0.35, 0.0, r0 * 1.0, sh * 0.98, c, { [Ln]: 0.85, [par]: 0.15 }, -0.01);
    add(lerp(J.y, K.y, 0.5), 0.0, r0 * 0.92, r0 * 1.08, c, { [Ln]: 1 });
    add(K.y + 0.04, -0.008, r1 * 1.04, r1 * 1.12, c, { [Ln]: 0.65, [Sn]: 0.35 });
    add(K.y - 0.05, -0.004, r1 * 0.95, r1 * 1.0, c, { [Ln]: 0.2, [Sn]: 0.8 });
    add(lerp(K.y, F.y, 0.55), 0.0, r2 * 1.04, r2 * 1.08, c, { [Sn]: 1 });
    add(lerp(K.y, F.y, 0.62), 0.0, r2 * 1.03, r2 * 1.07, low, { [Sn]: 1 });
    add(F.y + 0.03, 0.0, r2, r2 * 1.02, low, { [Sn]: 1 });
    add(F.y - 0.012, 0.004, r2 * 1.04, r2 * 1.08, low, { [Sn]: 0.4, [Pn]: 0.6 });
  }
  const surf = B.sweep(rings, { seg: 8, capStart: 'round', capSeg: 2 });
  // 발
  const [pw, ph, pl] = s.paw, gy = -s.pawH, pc = P.paw || low;
  B.sweep([
    { p: [0, gy + ph * 0.8, -pl * 0.34], rx: pw * 0.72, rz: ph * 0.8, col: pc },
    { p: [0, gy + ph, 0.0], rx: pw * 0.96, rz: ph },
    { p: [0, gy + ph * 0.8, pl * 0.5], rx: pw * 1.06, rz: ph * 0.8 },
    { p: [0, gy + ph * 0.56, pl * 0.8], rx: pw * 0.9, rz: ph * 0.56 },
  ], { seg: 8, bone: Pn, ref: [0, 1, 0], capStart: 'round', capEnd: 'round', capLen: pl * 0.12, capSeg: 2 });
  if (o.toes) {
    const tc = o.toeCol || pc;
    for (const tx of [-1, 0, 1]) B.orb(pw * 0.4, tc, { bone: Pn, pos: [tx * pw * 0.62, gy + ph * 0.5, pl * (tx ? 0.82 : 0.92)], scale: [1, 0.95, 1.3] }, 5, 3);
  }
  return surf;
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
  else if (kind === 'tiger') mk('A', b0, [[0, -0.55, -1], [0, -0.75, -0.8], [0, 0.1, -1], [0, 0.9, -0.6]], [0.34, 0.34, 0.32, 0.26]);
  else mk('A', b0, [[0, 0.5, -1], [0, -0.5, -1]], [0.09, 0.13]);
  return tails;
}

const TAIL_PROFILE = {
  bushy: [[0, 0.32], [0.15, 0.66], [0.4, 0.96], [0.62, 1], [0.82, 0.84], [0.94, 0.56], [1, 0.3]],
  long: [[0, 1], [0.3, 0.86], [0.7, 0.74], [0.92, 0.78], [1, 0.5]],
  short: [[0, 1], [0.5, 0.7], [0.8, 0.5], [1, 0.9]],
};
function profAt(pr, t) {
  for (let i = 0; i < pr.length - 1; i++) if (t <= pr[i + 1][0]) return lerp(pr[i][1], pr[i + 1][1], (t - pr[i][0]) / (pr[i + 1][0] - pr[i][0]));
  return pr[pr.length - 1][1];
}

function buildQuad(def, look) {
  const kind = look.tusks ? 'boar' : (look.stripes || look.tiger) ? 'tiger' : look.tails ? 'fox' : 'wolf';
  const s = QUAD[kind];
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
  const dangles = [];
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

  // ---- 몸통
  const wBody = (z) => { const t = smooth((z + 0.14) / 0.28); return t <= 0 ? { body: 1 } : t >= 1 ? { chest: 1 } : { body: 1 - t, chest: t }; };
  const prof = (z) => {
    const R = s.body;
    let i = 0;
    while (i < R.length - 2 && R[i + 1][0] < z) i++;
    const t = clamp((z - R[i][0]) / (R[i + 1][0] - R[i][0]), 0, 1);
    return { y: lerp(R[i][1], R[i + 1][1], t), ry: lerp(R[i][3], R[i + 1][3], t) };
  };
  const surf = B.sweep(s.body.map(([z, y, rx, ry]) => ({ p: [0, H + y, z], rx, rz: ry, col: P.body, w: wBody(z) })), { seg: 16, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' });
  const bellyAt = kind === 'boar' ? -0.62 : -0.4, backAt = kind === 'fox' && boss ? 2 : 0.7;
  facePaint(B, null, (x, y, z) => { const pr = prof(z); const v = (y - H - pr.y) / pr.ry; return v < bellyAt ? P.belly : v > backAt ? P.back : null; });

  // ---- 목
  const nk = s.neck, nl = nk.length - 1;
  B.sweep(nk.map(([y, z, rx, ry], i) => ({
    p: [0, H + y, z], rx, rz: ry, col: P.body,
    w: i === 0 ? { chest: 1 } : i === nl ? { neck: 0.35, head: 0.65 } : i === 1 && nl > 2 ? { chest: 0.5, neck: 0.5 } : { neck: 1 },
  })), { seg: 14, ref: [0, 1, 0], capEnd: 'round' });
  {
    // 목 아래쪽은 배 색
    const n0 = nk[0], n1 = nk[nl];
    const slope = (n1[0] - n0[0]) / (n1[1] - n0[1]);
    if (kind !== 'boar') facePaint(B, null, (x, y, z) => { const cy = H + n0[0] + (z - n0[1]) * slope; const ry = lerp(n0[3], n1[3], clamp((z - n0[1]) / (n1[1] - n0[1]), 0, 1)); return (y - cy) / ry < -0.3 ? P.belly : (y - cy) / ry > 0.72 ? P.back : null; });
  }

  // ---- 머리
  if (kind === 'boar') boarHead(B, G, rig, P, s);
  else if (kind === 'tiger') catHead(B, G, rig, P, s, { king: !!look.tiger, fang: look.tiger ? 0.17 : 0.11 });
  else if (kind === 'fox') canineHead(B, G, rig, P, s, { fox: true, boss, earH: boss ? 0.27 : 0.25, earR: 1.12, cheek: boss ? 1.35 : 1.1, eyeK: 1.08 });
  else canineHead(B, G, rig, P, s, { earH: 0.17, cheek: 1.2, cheekTop: P.body });

  // ---- 털 장식
  const ch = (p) => [p[0], p[1] - H, p[2]];       // 바인드 → body/chest 본 좌표
  if (kind === 'boar') {
    // 등줄기의 억센 갈기
    for (const [z, h, bone] of [[0.52, 0.13, 'chest'], [0.38, 0.16, 'chest'], [0.22, 0.17, 'chest'], [0.06, 0.15, 'chest'], [-0.1, 0.12, 'body'], [-0.26, 0.1, 'body'], [-0.42, 0.07, 'body']]) {
      const pr = prof(z);
      tuft(B, [0, pr.y + pr.ry - 0.03, z], [0, pr.y + pr.ry + h, z - 0.13], 0.1, 0.035, P.crest, { bone, ref: [1, 0, 0], bend: [0, 0.03, 0.04] });
    }
  } else if (kind === 'wolf' || kind === 'fox') {
    // 가슴·목덜미 털
    const k = kind === 'wolf' ? 1 : boss ? 1.05 : 0.8;
    const n0 = nk[0], n1 = nk[1];
    for (const [sx, dy, w] of [[0, 0, 0.085], [1, 0.05, 0.07], [-1, 0.05, 0.07]]) {
      tuft(B, [sx * n0[2] * 0.55, n0[0] - n0[3] * 0.55 + dy, n0[1] + 0.09], [sx * n0[2] * 0.75, n0[0] - n0[3] * 1.0 - 0.1 * k + dy, n0[1] + 0.13], w * k, 0.04 * k, P.belly, { bone: 'chest', ref: [sx * 0.5, 0.2, 1], bend: [0, 0, 0.05 * k] });
    }
    if (kind === 'wolf' || boss) {
      for (const [t, h] of [[0.15, 0.13], [0.55, 0.11], [0.95, 0.09]]) {
        const y = lerp(n1[0] + n1[3], nk[nl][0] + nk[nl][3], t), z = lerp(n1[1], nk[nl][1], t);
        tuft(B, [0, y - 0.03 - s.neckAt[0], z - s.neckAt[1]], [0, y + h * 0.5 - s.neckAt[0], z - 0.15 * k - s.neckAt[1]], 0.07 * k, 0.03, P.back, { bone: 'neck', ref: [1, 0, 0], bend: [0, 0.04, 0] });
      }
    }
  }
  if (kind === 'tiger') {
    // 몸 줄무늬: 등줄기에서 양옆으로 내려오며 가늘어진다
    const fs = [0.95, 1.45, 1.95, 2.45, 2.95, 3.5, 4.05, 4.6, 5.15, 5.7];
    fs.forEach((f, i) => {
      const long = i % 2 === 0, w = 0.055 + (i % 3) * 0.008;
      for (const sx of [1, -1]) {
        const A = (deg) => (sx > 0 ? 180 - deg : deg) * D;
        SB.band(surf, [[A(92), f, w * 0.8], [A(48), f - 0.1, w], [A(long ? -18 : 8), f - 0.26, 0]], w, P.stripe, { lift, sub: 4 });
      }
    });
    // 어깨·엉덩이 갈기
    const rf = P.ruff;
    for (const sx of [1, -1]) tuft(B, [sx * 0.2, 0.05, 0.62], [sx * 0.3, -0.16, 0.52], 0.08, 0.035, rf, { bone: 'chest', ref: [sx, 0, 0.3], bend: [sx * 0.03, 0, 0] });
    tuft(B, [0, -0.12, 0.7], [0, -0.36, 0.66], 0.1, 0.04, rf, { bone: 'chest', ref: [0, 0, 1], bend: [0, 0, 0.05], tip: P.belly });
    if (look.tiger) {
      // 우두머리: 등줄기 갈기
      for (const [z, h, bone] of [[0.6, 0.2, 'chest'], [0.42, 0.18, 'chest'], [0.24, 0.15, 'chest'], [0.06, 0.12, 'chest']]) {
        const pr = prof(z);
        tuft(B, [0, pr.y + pr.ry - 0.03, z], [0, pr.y + pr.ry + h, z - 0.2], 0.1, 0.04, P.back, { bone, ref: [1, 0, 0], bend: [0, 0.05, 0.04], tip: P.ruff });
      }
    }
  }

  // ---- 다리
  for (const [n] of LEGS) {
    const ls = quadLeg(B, rig, n, s, P, { toes: kind !== 'boar', toeCol: P.toe });
    if (kind === 'tiger') {
      const ac = n[1] === 'L' ? PI : 0;                   // 다리 바깥쪽 각도
      for (const f of [2.3, 3.4, 4.5, 5.4]) SB.band(ls, [[ac - 80 * D, f, 0], [ac, f + 0.08, 0.034], [ac + 80 * D, f, 0]], 0.03, P.stripe, { lift: lift * 0.8, sub: 3 });
      if (look.tiger) {
        const [pw, ph, pl] = s.paw;
        for (const tx of [-1, 0, 1]) horn(G, [[tx * pw * 0.62, -s.pawH + ph * 0.7, pl * 0.95], [tx * pw * 0.66, -s.pawH + ph * 0.8, pl * 1.2], [tx * pw * 0.66, -s.pawH + 0.004, pl * 1.32]], 0.016, P.glow, { bone: 'paw' + n, seg: 5, n: 3 });
      }
    }
  }

  // ---- 꼬리
  for (const t of tails) {
    const c = t.chain, pts = [t.base, ...t.pts].map((p) => new THREE.Vector3(p[0], p[1] + H, p[2]));
    const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5);
    const total = nSeg;
    const wAt = (u) => {                                    // u: 0..nSeg (마디 번호 단위)
      const k = Math.min(nSeg - 1, Math.floor(u)), f = u - k;
      const a = 'tail' + c + (k + 1);
      if (f > 0.7 && k < nSeg - 1) { const b = 'tail' + c + (k + 2), w = (f - 0.7) / 0.6; return { [a]: 1 - w, [b]: w }; }
      if (f < 0.3 && k > 0) { const b = 'tail' + c + k, w = 0.5 - f / 0.6; return { [a]: 1 - w, [b]: w }; }
      return { [a]: 1 };
    };
    const rings = [];
    let ts, rmax, pr, colAt;
    if (kind === 'fox') {
      ts = [0, 0.1, 0.24, 0.4, 0.56, 0.7, 0.7, 0.82, 0.92, 1]; rmax = boss ? 0.15 : 0.15; pr = TAIL_PROFILE.bushy;
      colAt = (i) => (i >= 6 ? P.tip : i >= 4 ? P.body : P.body);
    } else if (kind === 'wolf') {
      ts = [0, 0.12, 0.28, 0.46, 0.64, 0.76, 0.76, 0.88, 1]; rmax = 0.125; pr = TAIL_PROFILE.bushy;
      colAt = (i) => (i >= 6 ? P.tip : i < 3 ? P.back : P.body);
    } else if (kind === 'tiger') {
      ts = [0, 0.1, 0.2, 0.2, 0.27, 0.27, 0.4, 0.4, 0.47, 0.47, 0.6, 0.6, 0.67, 0.67, 0.8, 0.8, 0.9, 1]; rmax = 0.058; pr = TAIL_PROFILE.long;
      colAt = (i) => (i >= 15 ? (P.glowStripes ? P.back : P.stripe) : (i >= 3 && i < 5) || (i >= 7 && i < 9) || (i >= 11 && i < 13) ? (P.glowStripes ? P.back : P.stripe) : P.body);
    } else {
      ts = [0, 0.4, 0.75, 0.75, 1]; rmax = 0.03; pr = TAIL_PROFILE.short;
      colAt = (i) => (i >= 3 ? P.crest : P.body);
    }
    ts.forEach((t0, i) => {
      const tt = i && ts[i - 1] === t0 ? t0 + 0.008 : t0;   // 색 경계의 겹친 고리는 살짝 띄운다(외곽선이 터지지 않게)
      const p = curve.getPoint(tt), r = rmax * profAt(pr, tt);
      rings.push({ p: [p.x, p.y, p.z], rx: r, rz: r * (kind === 'fox' || kind === 'wolf' ? 0.92 : 1), col: colAt(i), w: tt < 0.04 ? { body: 0.5, ['tail' + c + 1]: 0.5 } : wAt(tt * total) });
    });
    B.sweep(rings, { seg: 8, ref: [1, 0, 0], capStart: 'round', capEnd: 'round', capLen: rmax * (kind === 'fox' || kind === 'wolf' ? 0.3 : 0.5), capSeg: 2 });
    const end = curve.getPoint(1), tan = curve.getTangent(1);
    const lastB = 'tail' + c + nSeg, jw = rig.world[rig.index[lastB]];
    const loc = (v, k = 0) => [v.x + tan.x * k - jw.x, v.y + tan.y * k - jw.y, v.z + tan.z * k - jw.z];
    if (kind === 'fox' && P.glow) {
      // 꼬리 끝 여우불
      tuft(G, loc(end, -0.02), loc(end, boss ? 0.2 : 0.15), boss ? 0.045 : 0.04, boss ? 0.04 : 0.036, P.glow, { bone: lastB, ref: [1, 0, 0], tip: '#ffffff', bend: [0, 0.02, 0], seg: 6 });
    } else if (kind === 'tiger' && P.glowStripes) {
      tuft(G, loc(end, -0.03), loc(end, 0.2), 0.05, 0.045, P.glow, { bone: lastB, ref: [1, 0, 0], tip: '#ffd9a0', bend: [0, 0.03, 0], seg: 6 });
      const c2 = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5);
      for (const [u0, u1] of [[0.2, 0.27], [0.4, 0.47], [0.6, 0.67]]) {
        const a = c2.getPoint(u0), b = c2.getPoint(u1), u = (u0 + u1) / 2, r = rmax * profAt(pr, u) * 1.06;
        G.sweep([{ p: [a.x, a.y, a.z], r, col: P.stripe, w: wAt(u * total) }, { p: [b.x, b.y, b.z], r, w: wAt(u * total) }], { seg: 8, ref: [1, 0, 0] });
      }
    }
  }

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
    kind, rig, geometry, glowGeometry, height, scale: look.scale || 1, stance, deadPose, dangles,
    bound: new THREE.Sphere(new THREE.Vector3(0, height * 0.5, 0), rad),
    q: { ...s, H, chains, tailBones: chains.map((c) => I['tail' + c + '1']) },
    legMask: makeMask(rig, LEGS.flatMap(([n]) => ['leg' + n, 'shin' + n, 'paw' + n])),
    defs: quadDefs(kind, chains), compiled: new Map(), kinds: (def.attacks || []).map(attackKind), shake: [I.head, I.chest],
    create() { return new QuadModel(this); },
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


class QuadModel extends RigModel {
  constructor(proto) {
    super({ rig: proto.rig, geometry: proto.geometry, glowGeometry: proto.glowGeometry, scale: proto.scale, height: proto.height, bound: proto.bound, toon: FUR });
    this.proto = proto;
    this.I = proto.rig.index;
    this.q = proto.q;
    this.stance = proto.stance;
    this.deadPose = proto.deadPose;
    this.legMask = proto.legMask;
    const I = this.I;
    this.legI = [I.legFL, I.legFR, I.legBL, I.legBR];
    this.shinI = [I.shinFL, I.shinFR, I.shinBL, I.shinBR];
    this.pawI = [I.pawFL, I.pawFR, I.pawBL, I.pawBR];
    this.eyesI = I.eyes;
    this.seed = Math.random() * 6.28;
    this._blink = 0.5 + Math.random() * 4;
    for (const d of proto.dangles) this.addDangle(d.name, d);
  }

  locomotion(P, t, m, dt) {
    const I = this.I, q = this.q;
    P.set(this.stance);
    const iw = 1 - m;
    const br = Math.sin(t * 1.9 + this.seed);
    P[I.chest * 3] += 0.02 * br * iw;
    P[I.neck * 3] += 0.035 * br * iw;
    P[I.head * 3] += -0.02 * br * iw;
    P[I.head * 3 + 1] += 0.22 * Math.sin(t * 0.47 + this.seed * 2) * iw;
    P[I.neck * 3 + 1] += 0.1 * Math.sin(t * 0.47 + this.seed * 2) * iw;
    P[I.head * 3 + 2] += 0.07 * Math.sin(t * 0.31 + this.seed) * iw;
    const tb = q.tailBones;
    for (let c = 0; c < tb.length; c++) {
      const a = t * q.tailF + c * 1.7 + this.seed;
      P[tb[c] * 3 + 1] += q.tailSway * Math.sin(a) * (1 + 0.5 * m);
      P[tb[c] * 3] += 0.07 * Math.sin(a - 0.9) - 0.2 * m;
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

  applyPose(P, groundW) {
    super.applyPose(P, groundW);
    // 발바닥은 되도록 땅과 나란하게
    const I = this.I, b = this.bones, k = 1 - this.deadW;
    const ab = P[I.body * 3], ac = ab + P[I.chest * 3];
    for (let n = 0; n < 4; n++) {
      const a = (n < 2 ? ac : ab) + P[this.legI[n] * 3] + P[this.shinI[n] * 3];
      b[this.pawI[n]].rotation.x += clamp(-a * 0.9, -0.7, 1.0) * k;
    }
  }

  afterUpdate(dt) { blinkEyes(this, dt); }

  resolveAction(name, opts) { return resolveMonsterAction(this, name, opts); }
}


// ================================================================== 이무기(뱀)
function buildSerpent(def, look) {
  const glow = look.glow || look.eyes;
  const body = '#2c9a84', dark = '#1c5c66', lite = '#66d2aa', belly = '#f0f5c0', belly2 = '#cfe09a', fin = '#8fe6c6', mouth = '#8a2f3a';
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
  const RJ = [0.015, 0.085, 0.125, 0.16, 0.185, 0.2, 0.21, 0.195, 0.17, 0.14, 0.125];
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
  const N = 30, seg = 12, rings = [];
  for (let i = 0; i <= N; i++) {
    const u = (i / N) * 10, p = curve.getPoint(u / 10), r = rAt(u), hood = Math.exp(-Math.pow((u - 7.7) / 0.9, 2));
    rings.push({ p: [p.x, p.y, p.z], rx: r, rz: r * (1 + 0.14 * hood), w: wAt(u) });
  }
  // 칸마다 색: 등 한가운데 어두운 마름모 무늬, 옆구리 밝은 줄, 마디진 배
  const colorFn = (a, i) => {
    const j = Math.round((a / TAU) * seg) % seg;          // 0: 등, 3: 왼쪽, 6: 배, 9: 오른쪽
    if (j >= 4 && j <= 7) return i % 2 ? belly : belly2;
    if (j === 3 || j === 8) return lite;
    if ((j === 11 || j === 0) && i % 4 < 2) return dark;
    if ((j === 10 || j === 1) && i % 4 === 0) return dark;
    return body;
  };
  const bodySurf = B.sweep(rings, { seg, ref: [1, 0, 0], capStart: 'round', capEnd: 'round', capSeg: 2, colorFn });
  flatQuads(B);
  // 등지느러미
  for (let u = 1.5; u <= 9.35; u += 0.56) {
    const f = (u / 10) * N, q = onSurf(bodySurf, 0, f, -0.012), t = curve.getTangent(u / 10);
    const h = 0.07 + 0.12 * Math.sin(clamp((u - 1) / 8.6, 0, 1) * PI), tv = [t.x, t.y, t.z];
    tuft(B, add3(q.p, tv, h * 0.25), add3(add3(q.p, q.n, h), tv, -h * 0.75), h * 0.62, 0.012, fin, { w: bodySurf.weights(f), ref: [1, 0, 0], tip: glow, mid: 0.7, cap: false, seg: 4 });
  }
  // 빛나는 꼬리 끝
  {
    const tp = curve.getPoint(0);
    tuft(G, [tp.x, tp.y + 0.01, tp.z + 0.08], [tp.x + 0.03, tp.y + 0.12, tp.z - 0.3], 0.075, 0.03, glow, { w: { t5: 1 }, ref: [1, 0, 0], mid: 1.15, seg: 5 });
  }

  // ---- 머리: 넓적한 용 머리(아직 용이 못 된 큰 뱀). K: 머리 크기 배율
  const K = 1.32, kv = (v) => [v[0] * K, v[1] * K, v[2] * K];
  const A = (deg, sx) => (sx > 0 ? 180 - deg : deg) * D2R;
  const HR = [[-0.2, 0, 0.1, 0.09], [-0.1, 0.022, 0.17, 0.135], [0.03, 0.04, 0.19, 0.145], [0.17, 0.034, 0.168, 0.118], [0.31, 0.02, 0.135, 0.09], [0.43, 0.01, 0.11, 0.07], [0.5, 0.006, 0.085, 0.054]];
  const headSurf = B.sweep(HR.map(([z, y, rx, ry]) => ({ p: kv([0, y, z]), rx: rx * K, rz: ry * K, col: body })), {
    seg: 14, bone: 'head', ref: [0, 1, 0], capStart: 'round', capEnd: 'round', capSeg: 2, capLen: 0.04 * K, shape: (a) => 1 - 0.5 * Math.pow(Math.max(0, -Math.sin(a)), 1.5),
  });
  facePaint(B, rig.world[rig.index.head], (x, y, z) => (y < 0 ? belly : Math.abs(x) < 0.07 * K && y > 0.09 * K && z < 0.3 * K ? dark : null));
  B.sweep([[0, 0.1], [0.2, 0.125], [0.44, 0.07]].map(([z, rx]) => ({ p: kv([0, -0.03, z]), rx: rx * K, rz: 0.006, col: mouth })), { seg: 8, bone: 'head', ref: [0, 1, 0] });
  for (const sx of [1, -1]) {
    const q = onSurf(headSurf, A(34, sx), 2.35, 0.003, 0.45);
    addEye(B, G, q.p, q.n, sx, { w: 0.088 * K, h: 0.072 * K, d: 0.034 * K, col: look.eyes, pupil: 'slit', pupilK: 1.2, rim: '#12262a', rimW: 0.016 * K, hi: 0.8, roll: 0.25, lid: { col: dark, y: 0.98, h: 0.8, tilt: 0.32, w: 1.15 }, bone: 'eyes', org: E });
    // 눈 위에서 뒤로 뻗는 볏
    tuft(B, kv([sx * 0.1, 0.15, 0.1]), kv([sx * 0.2, 0.25, -0.26]), 0.03 * K, 0.016 * K, dark, { bone: 'head', ref: [sx, 0.35, 0], bend: kv([sx * 0.02, 0.015, 0]), tip: lite, mid: 0.8 });
    patch(B, onSurf(headSurf, A(62, sx), 5.3, 0.003), 0.012 * K, 0.016 * K, '#12262a', { bone: 'head' });
    // 윗송곳니
    horn(B, [kv([sx * 0.108, -0.01, 0.36]), kv([sx * 0.118, -0.08, 0.37]), kv([sx * 0.112, -0.15, 0.33])], 0.02 * K, IVORY, { bone: 'head', seg: 5, n: 3 });
    // 귀 지느러미(부채꼴 세 가닥)
    const Ln = sx > 0 ? 'L' : 'R';
    for (const k of [-1, 0, 1]) {
      const dr = norm3([sx * 0.75, 0.3 + k * 0.45, -0.62]), len = (0.3 - Math.abs(k) * 0.06) * K;
      tuft(B, [0, 0, 0], [dr[0] * len, dr[1] * len, dr[2] * len], 0.055 * K, 0.01, k ? lite : fin, { bone: 'fin' + Ln, ref: [0.62, 0, 0.75 * sx], tip: glow, mid: 0.95, cap: false, seg: 4 });
    }
    // 빛나는 수염
    horn(G, [[0, 0, 0], [sx * 0.09, -0.01, -0.03], [sx * 0.14, -0.05, -0.1]], 0.017, glow, { bone: 'wh' + Ln + '1', seg: 4, n: 2, taper: 0.3 });
    horn(G, [[0, 0, 0], [sx * 0.08, -0.03, -0.1], [sx * 0.13, -0.09, -0.22]], 0.012, glow, { bone: 'wh' + Ln + '2', seg: 4, n: 3, taper: 0.85 });
  }
  if (look.horns) horn(B, [kv([0, 0.15, -0.03]), kv([0, 0.36, -0.08]), kv([0, 0.42, -0.34])], 0.045 * K, IVORY, { bone: 'head', n: 5, seg: 6, colAt: (t) => (t > 0.62 ? '#d8b25a' : IVORY) });
  // 이마 구슬
  B.orb(0.052 * K, dark, { bone: 'head', pos: kv([0, 0.165, 0.13]), scale: [1, 0.6, 1] }, 8, 4);
  G.orb(0.04 * K, glow, { bone: 'head', pos: kv([0, 0.178, 0.13]) }, 8, 5);

  // ---- 아래턱, 갈라진 혀
  B.sweep([[-0.02, 0, 0.13, 0.05], [0.16, -0.002, 0.15, 0.052], [0.33, 0.002, 0.118, 0.042], [0.44, 0.008, 0.09, 0.03], [0.49, 0.012, 0.065, 0.022]].map(([z, y, rx, ry]) => ({ p: kv([0, y, z]), rx: rx * K, rz: ry * K, col: belly })), {
    seg: 12, bone: 'jaw', ref: [0, 1, 0], capStart: 'round', capEnd: 'round', capSeg: 2, capLen: 0.03 * K, shape: (a) => 1 - 0.6 * Math.pow(Math.max(0, Math.sin(a)), 1.5),
  });
  B.sweep([[0.02, 0.09], [0.2, 0.115], [0.42, 0.065]].map(([z, rx]) => ({ p: kv([0, 0.023, z]), rx: rx * K, rz: 0.005, col: mouth })), { seg: 8, bone: 'jaw', ref: [0, 1, 0] });
  for (const sx of [1, -1]) {
    horn(B, [kv([sx * 0.008, 0.03, 0.28]), kv([sx * 0.01, 0.034, 0.46]), kv([sx * 0.04, 0.03, 0.6])], 0.014 * K, '#ff6a8a', { bone: 'jaw', seg: 4, n: 3, taper: 0.7, ref: [0, 1, 0] });
    horn(B, [kv([sx * 0.05, 0.02, 0.44]), kv([sx * 0.05, 0.05, 0.45]), kv([sx * 0.05, 0.078, 0.44])], 0.012 * K, IVORY, { bone: 'jaw', seg: 4, n: 2 });
  }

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
    this.tailI = [I.t1, I.t2, I.t3, I.t4, I.t5];
    this.eyesI = I.eyes;
    this._blink = 0.5 + Math.random() * 4;
    for (const dg of proto.dangles || []) this.addDangle(dg.name, dg);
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
export function createDog(color = 'yellow') {
  const id = 'dog:' + color;
  if (!protos.has(id)) protos.set(id, buildQuad({ id }, { arch: 'quad', eyes: '#3a2418', scale: 0.5, pal: DOGS[color] }));
  return protos.get(id).create();
}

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

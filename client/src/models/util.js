// 절차적 모델 공용 도구: 색칠, 지오메트리 병합 빌더, 본(뼈대) 리그, 포즈/키프레임 엔진, 모델 기반 클래스.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const _c1 = new THREE.Color();
const _c2 = new THREE.Color();
const _mat = new THREE.Matrix4();
const _eul = new THREE.Euler();

// ------------------------------------------------------------------ 재질(공유)
let _lambert = null;
let _glow = null;
let _lambertDouble = null;
export function baseMaterial() {
  if (!_lambert) _lambert = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  return _lambert;
}
export function doubleMaterial() {
  if (!_lambertDouble) _lambertDouble = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
  return _lambertDouble;
}
// 빛을 받지 않고 스스로 밝은 부분(눈, 등불, 기운)
export function glowMaterial() {
  if (!_glow) _glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  return _glow;
}

// ------------------------------------------------------------------ 난수
export function rng(seed) {
  let a = (seed >>> 0) || 1;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ------------------------------------------------------------------ 색칠
// color 만 주면 단색, color2 를 주면 axis(0 x, 1 y, 2 z) 방향으로 color → color2 그라데이션
export function paint(geo, color, color2 = null, axis = 1) {
  const pos = geo.attributes.position;
  const n = pos.count;
  const arr = new Float32Array(n * 3);
  _c1.set(color);
  if (color2 != null) {
    _c2.set(color2);
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < n; i++) {
      const v = pos.getComponent(i, axis);
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    const span = hi - lo || 1;
    for (let i = 0; i < n; i++) {
      const t = (pos.getComponent(i, axis) - lo) / span;
      arr[i * 3] = _c1.r + (_c2.r - _c1.r) * t;
      arr[i * 3 + 1] = _c1.g + (_c2.g - _c1.g) * t;
      arr[i * 3 + 2] = _c1.b + (_c2.b - _c1.b) * t;
    }
  } else {
    for (let i = 0; i < n; i++) {
      arr[i * 3] = _c1.r; arr[i * 3 + 1] = _c1.g; arr[i * 3 + 2] = _c1.b;
    }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

// 색을 밝게/어둡게 (k > 0 밝게, k < 0 어둡게), '#rrggbb' 반환
// k 만큼 밝게(+)/어둡게(-). floor > 0 이면 어둡게 할 때 원래 밝기의 floor 배 밑으로는 내려가지 않는다
// (어두운 색에서 빼기를 하면 새까맣게 뭉개지는 것을 막는다).
export function shade(color, k, floor = 0) {
  _c1.set(color);
  const hsl = { h: 0, s: 0, l: 0 };
  _c1.getHSL(hsl);
  _c1.setHSL(hsl.h, hsl.s, Math.min(1, Math.max(hsl.l * floor, hsl.l + k)));
  return '#' + _c1.getHexString();
}
export function mix(a, b, t) {
  _c1.set(a); _c2.set(b);
  _c1.lerp(_c2, t);
  return '#' + _c1.getHexString();
}

// ------------------------------------------------------------------ 지오메트리 빌더
// 부품을 모아 정점 색이 들어간 하나의 BufferGeometry 로 합친다.
// rig 를 주면 부품마다 bone 을 지정해(본 로컬 좌표) 스키닝 속성까지 만든다.
export class Builder {
  constructor(rig = null) {
    this.rig = rig;
    this.geos = [];
  }

  // o: { pos:[x,y,z], rot:[x,y,z], scale: n | [x,y,z], bone, color2, axis }  (적용 순서: scale → rot → pos)
  add(geo, color, o = {}) {
    if (geo.attributes.uv) geo.deleteAttribute('uv');
    if (o.scale != null) {
      const s = o.scale;
      if (typeof s === 'number') geo.scale(s, s, s);
      else geo.scale(s[0], s[1], s[2]);
    }
    if (o.rot) {
      _eul.set(o.rot[0], o.rot[1], o.rot[2], o.order || 'XYZ');
      geo.applyMatrix4(_mat.makeRotationFromEuler(_eul));
    }
    if (o.pos) geo.translate(o.pos[0], o.pos[1], o.pos[2]);
    if (color != null) paint(geo, color, o.color2 ?? null, o.axis ?? 1);
    const n = geo.attributes.position.count;
    if (this.rig) {
      const bi = this.rig.index[o.bone ?? this.rig.names[0]];
      if (bi === undefined) throw new Error('unknown bone ' + o.bone);
      const w = this.rig.world[bi];
      geo.translate(w.x, w.y, w.z);
      const si = new Uint16Array(n * 4);
      const sw = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) { si[i * 4] = bi; sw[i * 4] = 1; }
      geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
      geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    }
    if (!geo.index) {
      const idx = new Array(n);
      for (let i = 0; i < n; i++) idx[i] = i;
      geo.setIndex(idx);
    }
    if (!geo.attributes.normal) geo.computeVertexNormals();
    this.geos.push(geo);
    return this;
  }

  box(w, h, d, color, o) { return this.add(new THREE.BoxGeometry(w, h, d), color, o); }
  // 중심이 원점인 원기둥
  cyl(rt, rb, h, seg, color, o = {}) { return this.add(new THREE.CylinderGeometry(rt, rb, h, seg, 1, !!o.open), color, o); }
  // 위쪽 끝이 원점이고 -Y 로 뻗는 팔다리
  limb(rt, rb, len, seg, color, o = {}) {
    const g = new THREE.CylinderGeometry(rt, rb, len, seg, 1, !!o.open);
    g.translate(0, -len / 2, 0);
    return this.add(g, color, o);
  }
  // +Z 로 뻗는 막대(z0..z1)
  rod(r0, r1, z0, z1, seg, color, o = {}) {
    const g = new THREE.CylinderGeometry(r1, r0, z1 - z0, seg, 1, !!o.open);
    g.rotateX(Math.PI / 2);
    g.translate(0, 0, (z0 + z1) / 2);
    return this.add(g, color, o);
  }
  ball(r, color, o = {}, detail = 1) { return this.add(new THREE.IcosahedronGeometry(r, detail), color, o); }
  cone(r, h, seg, color, o = {}) { return this.add(new THREE.ConeGeometry(r, h, seg, 1, !!o.open), color, o); }
  // 두 점을 잇는 각목
  beam(p0, p1, w, d, color, o = {}) {
    const a = new THREE.Vector3(...p0), b = new THREE.Vector3(...p1);
    const len = a.distanceTo(b);
    const g = new THREE.BoxGeometry(w, len, d);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    g.applyQuaternion(q);
    g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    return this.add(g, color, o);
  }
  // 두 점을 잇는 원뿔대(p0 쪽 반지름 r0, p1 쪽 r1)
  tube(p0, p1, r0, r1, seg, color, o = {}) {
    const a = new THREE.Vector3(...p0), b = new THREE.Vector3(...p1);
    const len = a.distanceTo(b);
    const g = new THREE.CylinderGeometry(r1, r0, len, seg, 1, !!o.open);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    g.applyQuaternion(q);
    g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    return this.add(g, color, o);
  }
  // XY 평면의 다각형(pts: [[x,y],...])을 Z 로 depth 만큼 밀어낸 기둥. 중심이 z=0.
  prism(pts, depth, color, o = {}) {
    const shape = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1])));
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, steps: 1 });
    g.translate(0, 0, -depth / 2);
    return this.add(g, color, o);
  }

  get empty() { return this.geos.length === 0; }

  build() {
    if (!this.geos.length) return null;
    const merged = mergeGeometries(this.geos, false);
    if (!merged) throw new Error('mergeGeometries failed');
    for (const g of this.geos) g.dispose();
    this.geos = [];
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    return merged;
  }
}

export function triCount(geo) {
  if (!geo) return 0;
  return (geo.index ? geo.index.count : geo.attributes.position.count) / 3;
}

// ------------------------------------------------------------------ 리그
// def: [[이름, 부모 이름|null, x, y, z], ...]  (부모가 먼저 나와야 한다)
export function makeRig(def) {
  const names = [], index = {}, parent = [], local = [], world = [];
  for (const [name, par, x, y, z] of def) {
    const i = names.length;
    names.push(name);
    index[name] = i;
    const pi = par == null ? -1 : index[par];
    parent.push(pi);
    const l = new THREE.Vector3(x, y, z);
    local.push(l);
    world.push(pi < 0 ? l.clone() : world[pi].clone().add(l));
  }
  const n = names.length;
  // 포즈 배열: 본마다 rx, ry, rz + 꼬리에 [px, py, pz, spin, roll]
  return { names, index, parent, local, world, count: n, size: n * 3 + 5, PX: n * 3, PY: n * 3 + 1, PZ: n * 3 + 2, SPIN: n * 3 + 3, ROLL: n * 3 + 4 };
}

export function createSkeleton(rig) {
  const bones = rig.names.map((name, i) => {
    const b = new THREE.Bone();
    b.name = name;
    b.position.copy(rig.local[i]);
    b.rotation.order = 'YXZ';
    return b;
  });
  rig.parent.forEach((p, i) => { if (p >= 0) bones[p].add(bones[i]); });
  const inverses = rig.world.map((w) => new THREE.Matrix4().makeTranslation(-w.x, -w.y, -w.z));
  const skeleton = new THREE.Skeleton(bones, inverses);
  return { bones, skeleton, root: bones[0] };
}

const _ident = new THREE.Matrix4();
export function bindSkinned(geometry, material, skeleton, bound) {
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.bind(skeleton, _ident);
  mesh.boundingSphere = bound.clone();
  mesh.boundingBox = new THREE.Box3().setFromCenterAndSize(bound.center, new THREE.Vector3(bound.radius * 2, bound.radius * 2, bound.radius * 2));
  return mesh;
}

// ------------------------------------------------------------------ 포즈
// overrides: { 본이름: [rx, ry, rz] | rx, root: [px, py, pz], spin, roll }
export function makePose(rig, base, overrides) {
  const p = new Float32Array(rig.size);
  if (base) p.set(base);
  if (overrides) applyOverrides(rig, p, overrides);
  return p;
}
export function applyOverrides(rig, p, o) {
  for (const k in o) {
    const v = o[k];
    if (k === 'root') { p[rig.PX] = v[0]; p[rig.PY] = v[1]; p[rig.PZ] = v[2]; continue; }
    if (k === 'spin') { p[rig.SPIN] = v; continue; }
    if (k === 'roll') { p[rig.ROLL] = v; continue; }
    const i = rig.index[k];
    if (i === undefined) continue;
    if (typeof v === 'number') p[i * 3] = v;
    else { p[i * 3] = v[0]; p[i * 3 + 1] = v[1] || 0; p[i * 3 + 2] = v[2] || 0; }
  }
  return p;
}

const EASE = {
  io: (t) => t * t * (3 - 2 * t),
  in: (t) => t * t,
  out: (t) => 1 - (1 - t) * (1 - t),
  lin: (t) => t,
  snap: (t) => 1 - Math.pow(1 - t, 4),
};

// def: { keys: [[u, overrides, ease?], ...], upper, hold, loop, noGround, hideWeapon, showRod, fn(P, u, t, model) }
// 첫 키(u=0)와 끝 키(u=1)가 없으면 자세(stance)로 채운다. hold/loop 동작은 끝 키를 채우지 않는다.
export function compileAction(rig, stance, def) {
  const keys = def.keys.map(([u, o, e]) => ({ u, pose: makePose(rig, stance, o), ease: EASE[e || 'io'] }));
  if (!keys.length || keys[0].u > 0) keys.unshift({ u: 0, pose: makePose(rig, stance), ease: EASE.io });
  if (keys[keys.length - 1].u < 1 && !def.hold && !def.loop) keys.push({ u: 1, pose: makePose(rig, stance), ease: EASE.io });
  return { ...def, keys };
}

export function sampleAction(action, u, out) {
  const keys = action.keys;
  if (u <= keys[0].u) { out.set(keys[0].pose); return out; }
  const last = keys[keys.length - 1];
  if (u >= last.u) { out.set(last.pose); return out; }
  let i = 1;
  while (keys[i].u < u) i++;
  const a = keys[i - 1], b = keys[i];
  const t = b.ease((u - a.u) / (b.u - a.u));
  const pa = a.pose, pb = b.pose;
  for (let k = 0; k < out.length; k++) out[k] = pa[k] + (pb[k] - pa[k]) * t;
  return out;
}

// ------------------------------------------------------------------ 모델 기반 클래스
// 리그 하나 + 스킨 메시(본체) + 선택적 발광 메시. 하위 클래스가 locomotion()을 구현한다.
export class RigModel {
  constructor({ rig, geometry, glowGeometry = null, scale = 1, height = 1.8, bound = null }) {
    this.group = new THREE.Group();
    this.rig = rig;
    this.scale = scale;
    this.height = height * scale;
    this.inner = new THREE.Group();     // 크기 조절용
    this.inner.scale.setScalar(scale);
    this.group.add(this.inner);

    const sk = createSkeleton(rig);
    this.bones = sk.bones;
    this.skeleton = sk.skeleton;
    this.rootBone = sk.root;
    this.inner.add(this.rootBone);

    this.material = baseMaterial().clone();
    this._mats = [this.material];
    const b = bound || new THREE.Sphere(new THREE.Vector3(0, height * 0.5, 0), height * 1.25);
    this.mesh = bindSkinned(geometry, this.material, this.skeleton, b);
    this.mesh.castShadow = true;
    this.inner.add(this.mesh);
    this.glowMesh = null;
    if (glowGeometry) {
      this.glowMesh = bindSkinned(glowGeometry, glowMaterial(), this.skeleton, b);
      this.inner.add(this.glowMesh);
    }

    this.time = Math.random() * 10;
    this.phase = Math.random() * 6.28;
    this.move = 0;
    this.moveTarget = 0;
    this.P = new Float32Array(rig.size);     // 계산 중인 포즈
    this.Q = new Float32Array(rig.size);     // 동작 포즈
    this.cur = new Float32Array(rig.size);   // 마지막으로 적용한 포즈
    this.snap = new Float32Array(rig.size);  // 동작 전환 시 이어 붙이기용
    this.xfade = 0;
    this.action = null;                      // { def, t, dur, loop }
    this.actions = {};                       // 이름 → 컴파일된 동작
    this.fallback = null;
    this.dead = false;
    this.deadW = 0;
    this.deadPose = null;
    this._flashT = 0;
    this._stealth = false;
    this._extraDispose = [];
  }

  // 하위 클래스 구현: 걷기/대기 포즈를 P 에 채운다
  locomotion(P, t, move, dt) { P.fill(0); }
  // 하위 클래스 선택 구현: 발이 땅에 닿도록 하는 루트 높이 보정값
  groundOffset(P) { return 0; }
  onAction(def) {}
  onActionEnd() {}

  setMove(v) { this.moveTarget = Math.max(0, Math.min(1, v || 0)); }

  play(name, dur = 0.5, opts = {}) {
    if (this.dead) return;
    const def = this.resolveAction(name, opts) || this.fallback;
    if (!def) return;
    this.snap.set(this.cur);
    this.snap[this.rig.SPIN] = 0; this.snap[this.rig.ROLL] = 0;
    this.xfade = 1;
    this.action = { def, t: 0, dur: Math.max(0.05, dur), loop: !!(opts.loop || def.loop), hold: !!def.hold, opts, name };
    this.onAction(def, opts);
  }
  resolveAction(name) { return this.actions[name]; }

  stop() {
    if (!this.action) return;
    this.snap.set(this.cur);
    this.snap[this.rig.SPIN] = 0; this.snap[this.rig.ROLL] = 0;
    this.xfade = 1;
    this.action = null;
    this.onActionEnd();
  }

  setDead(on) {
    on = !!on;
    if (on === this.dead) return;
    this.dead = on;
    if (on && this.action) { this.action = null; this.onActionEnd(); }
    if (!on) this.deadW = 0;
  }

  flash(hex = 0xffffff) {
    this._flashT = 0.12;
    for (const m of this._mats) if (m.emissive) m.emissive.set(hex).multiplyScalar(0.7);
  }

  setStealth(on) {
    on = !!on;
    if (on === this._stealth) return;
    this._stealth = on;
    for (const m of this._mats) {
      m.transparent = on;
      m.opacity = on ? 0.32 : 1;
      m.depthWrite = !on;
      m.needsUpdate = true;
    }
    if (this.glowMesh) this.glowMesh.visible = !on;
    this.mesh.castShadow = !on;
    this.onStealth?.(on);
  }

  update(dt) {
    if (!(dt > 0)) dt = 0;
    if (dt > 0.1) dt = 0.1;
    const rig = this.rig, P = this.P, Q = this.Q;
    this.time += dt;
    this.move += (this.moveTarget - this.move) * Math.min(1, dt * 10);
    if (this._flashT > 0) {
      this._flashT -= dt;
      if (this._flashT <= 0) for (const m of this._mats) if (m.emissive) m.emissive.setRGB(0, 0, 0);
    }

    this.locomotion(P, this.time, this.dead ? 0 : this.move, dt);
    let groundW = 1;

    const a = this.action;
    if (a) {
      a.t += dt;
      let u = a.t / a.dur;
      let w = 1;
      const tin = Math.min(0.07, a.dur * 0.25);
      if (a.t < tin) w = a.t / tin;
      if (a.loop) {
        const hu = a.def.holdU ?? 1;
        if (u > hu) u = hu;
      } else if (a.hold) {
        if (u > 1) u = 1;
        if (a.t > a.dur + 4) { this.action = null; this.onActionEnd(); }
      } else {
        const tout = Math.min(0.14, a.dur * 0.3);
        if (a.t > a.dur - tout) w = Math.min(w, Math.max(0, (a.dur - a.t) / tout));
        if (a.t >= a.dur) { this.action = null; this.onActionEnd(); w = 0; u = 1; }
      }
      if (w > 0) {
        sampleAction(a.def, u, Q);
        if (a.def.fn) a.def.fn(Q, u, a.t, this);
        const wl = a.def.upper ? w * (1 - this.move) : w;   // 다리는 이동 중이면 걷기 유지
        const legs = this.legMask;
        const n3 = rig.count * 3;
        for (let i = 0; i < n3; i++) {
          const ww = legs && legs[i] ? wl : w;
          P[i] += (Q[i] - P[i]) * ww;
        }
        P[rig.PX] += (Q[rig.PX] - P[rig.PX]) * w;
        P[rig.PY] += (Q[rig.PY] - P[rig.PY]) * w;
        P[rig.PZ] += (Q[rig.PZ] - P[rig.PZ]) * w;
        P[rig.SPIN] = Q[rig.SPIN];
        P[rig.ROLL] = Q[rig.ROLL];
        if (a.def.noGround) groundW = 1 - w;
      }
    }

    // 동작 사이를 부드럽게 잇기
    if (this.xfade > 0) {
      const s = this.xfade * this.xfade * (3 - 2 * this.xfade);
      const n3 = rig.count * 3 + 3;
      for (let i = 0; i < n3; i++) P[i] += (this.snap[i] - P[i]) * s;
      this.xfade -= dt / 0.08;
    }

    // 사망 포즈
    if (this.dead || this.deadW > 0) {
      this.deadW = this.dead ? Math.min(1, this.deadW + dt / 0.55) : 0;
      if (this.deadPose && this.deadW > 0) {
        const s = EASE.in(this.deadW);
        const n3 = rig.count * 3 + 3;
        for (let i = 0; i < n3; i++) P[i] += (this.deadPose[i] - P[i]) * s;
        P[rig.SPIN] = 0; P[rig.ROLL] = 0;
        groundW *= 1 - s;
      }
    }

    this.applyPose(P, groundW);
    this.cur.set(P);
    this.afterUpdate?.(dt);
  }

  applyPose(P, groundW) {
    const rig = this.rig, bones = this.bones;
    for (let i = 1; i < rig.count; i++) {
      const b = bones[i];
      b.rotation.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
    }
    const root = bones[0];
    root.rotation.set(P[0], P[1] + P[rig.SPIN], P[2]);
    const l = rig.local[0];
    root.position.set(l.x + P[rig.PX], l.y + P[rig.PY] + (groundW > 0 ? this.groundOffset(P) * groundW : 0), l.z + P[rig.PZ]);
    if (this.rollBone >= 0) bones[this.rollBone].rotation.x += P[rig.ROLL];
  }

  addDisposable(fn) { this._extraDispose.push(fn); }

  dispose() {
    this.group.removeFromParent();
    for (const m of this._mats) m.dispose();
    this.skeleton.dispose();
    for (const fn of this._extraDispose) fn();
    this._extraDispose = [];
  }
}
RigModel.prototype.rollBone = -1;
RigModel.prototype.legMask = null;

// 본 이름 목록으로 다리 마스크(포즈 배열 인덱스별 0/1)를 만든다
export function makeMask(rig, boneNames) {
  const m = new Uint8Array(rig.count * 3);
  for (const n of boneNames) {
    const i = rig.index[n];
    if (i === undefined) continue;
    m[i * 3] = m[i * 3 + 1] = m[i * 3 + 2] = 1;
  }
  return m;
}

export const TAU = Math.PI * 2;
export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

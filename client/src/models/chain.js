// 사슬낫의 사슬과 추. 낫 자루 끝 → 왼손 → 추로 이어지는 고리를 매 장면 놓는다
//   동작에 chain: [[u, 거리, 각도(왼쪽으로), 높이(가슴에서)]…] 가 있으면 추가 그 길로 날아가고, 없으면 왼손 아래에 늘어진다
import * as THREE from 'three';
import { Builder, addOutline, outlineMaterial, glowMaterial, shade } from './util.js';
import { GRIP_Y, TIER } from './weaponkit.js';
import { buildWeight } from './weapons2.js';

const N = 52, LINK = 0.052;       // 고리 수, 고리 하나의 길이
const V = () => new THREE.Vector3();
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Qt = new THREE.Quaternion(), S3 = V(), a = V(), b = V(), c = V(), d = V(), p = V(), q = V(), Z = new THREE.Vector3(0, 0, 1), DOWN = new THREE.Vector3(0, -1, 0);
const D = Math.PI / 180;

let linkGeo = null;
const linkGeos = new Map(), weights = new Map();
function linkOf(code) {
  code = String(code).replace(/(\d)s$/, '$1');
  const id = TIER[code] ? code : 'fine';
  if (!linkGeos.has(id)) { const B = new Builder(null, { uv: true }); B.add(new THREE.TorusGeometry(0.0145, 0.0052, 4, 8), shade(TIER[id].metal, -0.04), { scale: [0.8, 1, 1.55], rot: [0, Math.PI / 2, 0] }); linkGeos.set(id, B.build()); }
  linkGeo = linkGeos.get(id);
  return linkGeo;
}
function weightOf(code) {
  code = String(code).replace(/(\d)s$/, '$1');
  const id = TIER[code] ? code : 'fine';
  if (!weights.has(id)) { const B = new Builder(null, { uv: true }), G = new Builder(); buildWeight(B, G, id); weights.set(id, { geometry: B.build(), glow: G.empty ? null : G.build() }); }
  return weights.get(id);
}
const at = (keys, u, out) => {
  let i = 0;
  while (i < keys.length - 2 && keys[i + 1][0] <= u) i++;
  const k = keys[i], n = keys[i + 1], t = Math.min(1, Math.max(0, (u - k[0]) / (n[0] - k[0]))), e = t * t * (3 - 2 * t);
  for (let j = 0; j < 3; j++) out[j] = k[j + 1] + (n[j + 1] - k[j + 1]) * e;
  return out;
};
const way = [0, 0, 0];

export class Chain {
  constructor(model) {
    this.m = model;
    this.tip = V(); this.vel = V(); this.lag = V(); this.k = 0; this.first = true;
    this.links = null; this.weight = null; this.on = true;
  }

  setWeapon(code) {
    this.drop();
    const mat = this.m.weaponMat, root = this.m.rootBone, w = weightOf(code);
    this.links = new THREE.InstancedMesh(linkOf(code), mat, N); this.links.frustumCulled = false; this.links.castShadow = false;
    this.weight = new THREE.Mesh(w.geometry, mat); this.weight.castShadow = true;
    addOutline(this.weight, outlineMaterial()).visible = !this.m._stealth && this.m._outlineOn !== false;
    if (w.glow) this.weight.add(new THREE.Mesh(w.glow, glowMaterial()));
    root.add(this.links, this.weight);
    this.show(this.on);
  }
  setOutline(on) { for (const o of this.weight?.children || []) if (o.userData.outline) o.visible = on; }
  show(on) { this.on = on; if (this.links) this.links.visible = this.weight.visible = on; }
  drop() { this.links?.removeFromParent(); this.links?.dispose(); this.weight?.removeFromParent(); this.links = this.weight = null; }
  dispose() { this.drop(); }

  // 뼈의 한 점을 몸(뿌리 뼈) 기준으로
  _pt(bone, x, y, z, out) {
    out.set(x, y, z);
    for (let o = bone; o && o !== this.m.rootBone; o = o.parent) { o.updateMatrix(); out.applyMatrix4(o.matrix); }
    return out;
  }

  update(dt, act) {
    if (!this.on || !this.links) return;
    const m = this.m, I = m.I, B = m.bones;
    this._pt(B[I.handR], 0, GRIP_Y, -0.165, a);
    this._pt(B[I.handL], 0, GRIP_Y, 0, b);
    // 늘어진 추: 용수철로 뒤따라 흔들린다
    c.copy(b).y -= 0.3;
    if (this.first) { this.tip.copy(c); this.lag.copy(c); this.first = false; }
    const keys = act?.def.chain, u = act ? act.t / act.dur : 0, want = keys && u < keys.at(-1)[0] ? 1 : 0;
    this.k += (want - this.k) * (1 - Math.exp(-dt * (want ? 40 : 16)));
    const n = Math.max(1, Math.ceil(dt * 60));
    for (let i = 0; i < n; i++) { const h = dt / n; d.subVectors(c, this.tip).multiplyScalar(130 * h); this.vel.add(d).multiplyScalar(Math.exp(-9 * h)); this.tip.addScaledVector(this.vel, h); }
    // 줄 길이를 넘지 않게
    d.subVectors(this.tip, b); const len0 = d.length();
    if (len0 > 0.34) this.tip.copy(b).addScaledVector(d, 0.34 / len0);
    q.copy(this.tip);
    if (keys && this.k > 0.01) {
      at(keys, Math.min(u, keys.at(-1)[0]), way);
      const y = m.dims.spineY + m.dims.chestY + m.dims.shoulderY * 0.6 + way[2], r = way[0], g = way[1] * D;
      p.set(Math.sin(g) * r, y, Math.cos(g) * r);
      q.lerp(p, this.k);
      this.tip.copy(q); this.vel.set(0, 0, 0);
      if (this.tip.distanceTo(b) > 0.34) { d.subVectors(this.tip, b).setLength(0.34); this.tip.copy(b).add(d); }
    }
    // 채찍처럼 휘는 줄: 가운데가 한 박자 늦게 따라온다
    this.lag.lerp(q, 1 - Math.exp(-dt * 20));
    const far = q.distanceTo(b);
    d.subVectors(q, b);
    p.subVectors(this.lag, b); const pl = p.length() || 1; p.multiplyScalar(Math.min(1, far / pl) * 0.55).lerp(d.clone().multiplyScalar(0.55), 0.35).add(b);
    p.y -= far < 0.5 ? 0 : Math.min(0.35, far * 0.05);
    // 고리 놓기: 낫 자루 끝 → 왼손(늘어진 줄) → 추
    const slack = Math.max(0.05, 0.62 - a.distanceTo(b)) * 0.55, l1 = Math.max(a.distanceTo(b) * 1.08, 0.3), n1 = Math.min(18, Math.round(l1 / LINK)), n2 = N - n1, l2 = Math.max(0.12, far), used = Math.min(n2, Math.ceil(l2 / LINK));
    let j = 0;
    const put = (x, y, step) => {
      Q.setFromUnitVectors(Z, d.subVectors(y, x).normalize());
      if (j & 1) Q.multiply(Qt.setFromAxisAngle(Z, Math.PI / 2));
      const st = Math.max(1, step / LINK * 1.02); const fat = 1 + Math.min(0.9, (st - 1) * 0.45); S3.set(fat, fat, st);
      M.compose(x.lerp(y, 0.5), Q, S3); this.links.setMatrixAt(j++, M);
    };
    const e = V(), f = V(), arc = (t, o) => { o.copy(a).lerp(b, t); o.y -= Math.sin(t * Math.PI) * slack; return o; };
    for (let i = 0; i < n1; i++) { arc(i / n1, e); arc((i + 1) / n1, f); put(e, f, e.distanceTo(f)); }
    const bez = (t, o) => { const s = 1 - t; return o.set(s * s * b.x + 2 * s * t * p.x + t * t * q.x, s * s * b.y + 2 * s * t * p.y + t * t * q.y, s * s * b.z + 2 * s * t * p.z + t * t * q.z); };
    for (let i = 0; i < used; i++) { bez(i / used, e); bez((i + 1) / used, f); const st = e.distanceTo(f); if (i === used - 1) d.subVectors(f, e); put(e, f, st); }
    this.links.count = j; this.links.instanceMatrix.needsUpdate = true;
    // 추: 줄 끝의 방향으로 매달린다
    bez(0.86, e); d.subVectors(q, e).normalize();
    this.weight.position.copy(q); this.weight.quaternion.setFromUnitVectors(DOWN, d);
  }
}

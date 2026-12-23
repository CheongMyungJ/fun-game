// 팔 맞추기(역운동학): 무기를 쥘 자리와 방향을 정하면 어깨·팔꿈치·손목 각도를 풀어 준다.
//   긴 무기를 두 손으로 다루는 동작은 '손의 각도'가 아니라 '무기가 어디서 어디를 가리키나'로 적는 편이 훨씬 쉽다.
//   wR·wL: [x, y, z, yaw, pitch, roll]  쥔 자리(가슴 기준. x 왼쪽, y 어깨 높이에서 위, z 앞)와 무기의 방향(도)
//     yaw: 왼쪽으로 돌린 각, pitch: 위로 든 각, roll: 날의 방향(0 아래, 90 왼쪽, -90 오른쪽, 180 위)
import * as THREE from 'three';
import { GRIP_Y } from './weaponkit.js';

const D = Math.PI / 180;
const V = () => new THREE.Vector3();
const m4 = new THREE.Matrix4(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), eul = new THREE.Euler();
const UP = new THREE.Vector3(0, 1, 0);

// 무기의 방향과 날의 방향 → 손의 회전(가슴 기준)
const _d = V(), _e = V(), _f = V(), _x = V(), _y = V();
export function handTurn(yaw, pitch, roll, out) {
  const cp = Math.cos(pitch * D);
  _d.set(Math.sin(yaw * D) * cp, Math.sin(pitch * D), Math.cos(yaw * D) * cp);
  const ref = Math.abs(_d.y) > 0.96 ? _f.set(-Math.sin(yaw * D), 0, -Math.cos(yaw * D)).multiplyScalar(Math.sign(_d.y)) : _f.copy(UP);
  _e.copy(ref).addScaledVector(_d, -ref.dot(_d)).normalize().negate();
  _x.crossVectors(_d, _e);
  _e.multiplyScalar(Math.cos(roll * D)).addScaledVector(_x, Math.sin(roll * D));      // 날이 향하는 쪽
  _y.copy(_e).negate(); _x.crossVectors(_y, _d);
  return out.setFromRotationMatrix(m4.makeBasis(_x, _y, _d));
}

// 두 마디 팔: 어깨 S 에서 손목 W 까지. pole: 팔꿈치가 향하는 쪽 → 위팔의 회전과 팔꿈치 각도
const _w = V(), _p = V(), _E = V(), _z = V(), _ax = V(), _ay = V();
export function armIK(S, W, a, b, pole, armQ) {
  _w.subVectors(W, S);
  let d = _w.length() || 1e-6;
  const reach = d / (a + b);
  _w.multiplyScalar(1 / d);
  d = Math.min((a + b) * 0.998, Math.max(Math.abs(a - b) * 1.05 + 0.02, d));
  const ca = Math.min(1, Math.max(-1, (a * a + d * d - b * b) / (2 * a * d))), sa = Math.sqrt(1 - ca * ca);
  _p.copy(pole).addScaledVector(_w, -pole.dot(_w)).normalize();
  _E.copy(_w).multiplyScalar(a * ca).addScaledVector(_p, a * sa);             // 팔꿈치(어깨 기준)
  _ay.copy(_E).multiplyScalar(-1 / a);
  _z.copy(_w).multiplyScalar(d).sub(_E);                                     // 아래팔
  const cos = Math.min(1, Math.max(-1, -_z.dot(_ay) / b));
  _z.addScaledVector(_ay, -_z.dot(_ay));
  if (_z.lengthSq() < 1e-8) _z.copy(_p).negate();
  _z.normalize(); _ax.crossVectors(_ay, _z);
  armQ.setFromRotationMatrix(m4.makeBasis(_ax, _ay, _z));
  return { bend: -Math.acos(cos), reach };
}

const POLE = { R: new THREE.Vector3(-0.6, -1, -0.45), L: new THREE.Vector3(0.6, -1, -0.45) };
const S0 = V(), W0 = V();
const shoulder = (dims, side, out) => out.set((side === 'L' ? 1 : -1) * dims.shoulderW, dims.shoulderY, 0);
// 한 팔의 각도를 푼다. w 가 null 이면 손이 갈 자리만 있는 것(turn: 손의 회전)
//   lean: 윗몸이 앞으로 숙은 각. 무기의 높낮이는 숙인 몸이 아니라 땅을 기준으로 적는다
export function solveArm(dims, side, w, lean = 0) {
  handTurn(w[3], w[4], w[5] || 0, q1).premultiply(q3.setFromAxisAngle(_x.set(1, 0, 0), -lean));
  shoulder(dims, side, S0);
  W0.set(w[0], dims.shoulderY + w[1], w[2]).sub(_y.set(0, GRIP_Y, 0).applyQuaternion(q1));
  const { bend } = armIK(S0, W0, dims.upperArm, dims.foreArm, POLE[side], q2);
  eul.setFromQuaternion(q2, 'YXZ');
  const arm = [eul.x, eul.y, eul.z];
  q3.setFromAxisAngle(_x.set(1, 0, 0), bend).premultiply(q2).invert().multiply(q1);
  eul.setFromQuaternion(q3, 'YXZ');
  return { arm, fore: [bend, 0, 0], hand: [eul.x, eul.y, eul.z] };
}
// 긴 무기의 왼손 자리: 오른손에서 at 만큼 떨어진 자루
const leftOn = (w, at, lean) => { const cp = Math.cos(w[4] * D); _f.set(Math.sin(w[3] * D) * cp, Math.sin(w[4] * D), Math.cos(w[3] * D) * cp).applyAxisAngle(_x.set(1, 0, 0), -lean); return [w[0] + _f.x * at, w[1] + _f.y * at, w[2] + _f.z * at, w[3], w[4], (w[5] || 0) + 180]; };

// { spine…, wR, wL, hold } → 뼈마다의 각도. hold: 긴 무기에서 왼손이 짚는 자리(오른손에서의 거리)
export function poseArms(o, dims, hold) {
  if (!o.wR && !o.wL) return o;
  const { wR, wL, hold: at = hold, ...out } = o, lean = (o.hips?.[0] || 0) + (o.spine?.[0] || 0);
  const L = wL || (wR && at != null && !o.armL ? leftOn(wR, at, lean) : null);
  for (const [side, w] of [['R', wR], ['L', L]]) if (w) {
    const r = solveArm(dims, side, w, lean);
    out['arm' + side] = r.arm; out['fore' + side] = r.fore; out['hand' + side] = r.hand;
  }
  return out;
}
// 동작 하나의 모든 자세를 푼다
//   grip: 왼손이 자루의 어디를 짚는지 [[u, 자리 | null]…]
export function armsOf(def, dims, hold) {
  if (!def.keys.some(([, o]) => o.wR || o.wL)) return def;
  const free = hold == null || def.one || def.calm, grip = free ? null : [];
  const keys = def.keys.map(([u, o, e]) => { if (grip && o.wR) grip.push([u, o.armL ? null : o.hold ?? hold]); return [u, poseArms(o, dims, free ? null : hold), e]; });
  return { ...def, keys, grip };
}
// 지금 왼손이 짚을 자리. 짚지 않는 동작이면 null
export function gripAt(track, u) {
  let i = 0;
  while (i < track.length - 1 && track[i + 1][0] <= u) i++;
  const a = track[i], b = track[Math.min(track.length - 1, i + 1)];
  if (a[1] == null || b[1] == null) return (u < (a[0] + b[0]) / 2 ? a : b)[1];
  return a[1] + (b[1] - a[1]) * Math.min(1, Math.max(0, (u - a[0]) / (b[0] - a[0] || 1)));
}

// ------------------------------------------------------------------ 팔은 사원수로 잇는다
// 무기를 크게 돌리는 동작은 각도(오일러)로 이으면 팔이 엉뚱한 쪽으로 감긴다. 팔 여섯 마디만 따로 가장 가까운 길로 돌린다
const ARM_BONES = ['armL', 'foreL', 'handL', 'armR', 'foreR', 'handR'];
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion(), ev = V(), ov = V();
const eulQ = (P, i, q) => q.setFromEuler(eul.set(P[i], P[i + 1], P[i + 2], 'YXZ'));
export function armTrack(act, I) {
  if (act) for (const k of act.keys) k.aq = ARM_BONES.map((n) => eulQ(k.pose, I[n] * 3, new THREE.Quaternion()));
  return act;
}
export class ArmSpring {
  constructor(model) {
    this.m = model;
    this.i = ARM_BONES.map((n) => model.I[n]);
    this.q = this.i.map((i) => model.bones[i].quaternion.clone());
    this.v = this.i.map(() => V());
    this.on = true;
  }
  // P: 걸음 자세(동작을 얹기 전), act·u: 하는 동작과 때, w: 동작을 얹는 정도, C·map: 용수철 계수(util.js lagCoefs)
  step(P, D3, act, u, w, C, map) {
    let k0 = null, k1 = null, t = 0;
    if (act && w > 0) {
      const K = act.keys;
      let i = 1;
      while (i < K.length - 1 && K[i].u < u) i++;
      k0 = K[i - 1]; k1 = K[i];
      const r = Math.min(1, Math.max(0, (u - k0.u) / (k1.u - k0.u || 1)));
      t = k1.io ? (r * r * r - 2 * r * r + r) * (k0.tan ? 1 : 0) + r * r * (3 - 2 * r) + (r * r * r - r * r) * (k1.tan ? 1 : 0) : k1.ease(r);
    }
    this.i.forEach((bi, n) => {
      const o = bi * 3, q = this.q[n], v = this.v[n], c = map[o];
      qa.setFromEuler(eul.set(P[o] - D3[o], P[o + 1] - D3[o + 1], P[o + 2] - D3[o + 2], 'YXZ'));
      if (k0) { qb.copy(k0.aq[n]).slerp(k1.aq[n], t); qa.slerp(qb, w); }
      // 목표에서 벗어난 만큼을 회전 벡터로 재서 같은 용수철로 줄인다
      qc.copy(qa).invert().premultiply(q); if (qc.w < 0) qc.set(-qc.x, -qc.y, -qc.z, -qc.w);
      const s = Math.hypot(qc.x, qc.y, qc.z), an = 2 * Math.atan2(s, qc.w);
      ev.set(qc.x, qc.y, qc.z).multiplyScalar(s > 1e-6 ? an / s : 2);
      ov.copy(ev).multiplyScalar(C[c]).addScaledVector(v, C[c + 1]);
      v.multiplyScalar(C[c + 3]).addScaledVector(ev, C[c + 2]);
      const l = ov.length();
      if (l > 1e-6) q.setFromAxisAngle(ev.copy(ov).multiplyScalar(1 / l), l).multiply(qa).normalize(); else q.copy(qa);
      this.m.bones[bi].quaternion.copy(q);
    });
  }
}

// ------------------------------------------------------------------ 달리는 동안 왼손을 자루에 붙인다
const Mh = new THREE.Matrix4(), Mt = new THREE.Matrix4(), P0 = V(), Dv = V(), Sl = V(), Tg = V(), Wr = V(), Pl = V(), Hy = V(), Hx = V(), el = V();
const Qa = new THREE.Quaternion(), Qf = new THREE.Quaternion(), Qh = new THREE.Quaternion(), Q0 = new THREE.Quaternion(), X1 = new THREE.Vector3(1, 0, 0);
// bones: { armL, foreL, handL, armR, foreR, handR }, w: 0~1, z: 지금 짚은 자리 → 다음에 짚을 자리
export function gripLeft(b, w, z, want, zMin, zMax, dt) {
  for (const n of ['armR', 'foreR', 'handR', 'armL']) b[n].updateMatrix();
  Mh.multiplyMatrices(b.armR.matrix, b.foreR.matrix).multiply(b.handR.matrix);      // 가슴 기준 오른손
  P0.set(0, GRIP_Y, 0).applyMatrix4(Mh); Dv.set(0, 0, 1).transformDirection(Mh);
  Sl.copy(b.armL.position);
  const a = b.foreL.position.length(), f = b.handL.position.length();
  // 왼쪽 어깨에서 편히 닿는 곳 가운데 want 에 가까운 자리
  const along = Tg.copy(Sl).sub(P0).dot(Dv), off = Math.sqrt(Math.max(0, Tg.lengthSq() - along * along)), R = (a + f) * 0.95;
  let to = want, ok = 1;
  if (off < R) { const h = Math.sqrt(R * R - off * off); to = Math.min(along + h, Math.max(along - h, want)); } else { to = along; ok = Math.max(0, 1 - (off - R) / 0.16); }
  if (Math.abs(to) < 0.13) to = to < 0 ? -0.13 : 0.13;          // 오른손과 겹치지 않게
  to = Math.min(zMax, Math.max(zMin, to));
  z += (to - z) * (1 - Math.exp(-dt * 26));
  Tg.copy(P0).addScaledVector(Dv, z);
  if (Tg.distanceTo(Sl) > (a + f) * 1.12) ok = 0;
  const k = w * ok;
  if (k <= 0.001) return z;
  // 손목은 자루에서 팔꿈치 쪽으로 조금 물러난 자리
  Pl.copy(POLE.L);
  el.copy(Sl).addScaledVector(Pl, 0.2).sub(Tg); el.addScaledVector(Dv, -el.dot(Dv)).normalize();
  Wr.copy(Tg).addScaledVector(el, -GRIP_Y);
  const { bend } = armIK(Sl, Wr, a, f, Pl, Qa);
  Qf.setFromAxisAngle(X1, bend);
  // 손: 자루를 따라 +Z(또는 -Z) 를 놓고, 손등이 팔 쪽을 본다
  Hy.copy(el); const s = 1; Hx.crossVectors(Hy, Tg.copy(Dv).multiplyScalar(s));
  Qh.setFromRotationMatrix(Mt.makeBasis(Hx, Hy, Tg)); Qh.premultiply(Q0.copy(Qa).multiply(Qf).invert());
  b.armL.quaternion.slerp(Qa, k); b.foreL.quaternion.slerp(Qf, k); b.handL.quaternion.slerp(Qh, k);
  return z;
}

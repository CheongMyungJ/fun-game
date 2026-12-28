// 비단 자락: 오방기의 다섯 폭과 신방울·무당부채에 매단 오색 끈. 점들을 줄로 이어 매 장면 흔들리게 한다
//   점은 세상 좌표로 움직여서 뛰고 돌면 뒤로 흐르고, 그릴 때만 뿌리 뼈의 좌표로 옮겨 적는다
import * as THREE from 'three';
import { makeToon, shade, setVeil } from './util.js';
import { GRIP_Y, PATCH, PEARL } from './weaponkit.js';
import { OBANG, SILK_Z } from './mudangarms.js';

const STEP = 1 / 60;
const V = () => new THREE.Vector3();
const inv = new THREE.Matrix4(), a = V(), b = V(), t = V(), w = V(), n = V(), d = V(), hold = V(), ax = V(), C = new THREE.Color();


// 단계마다의 다섯 빛깔. 처음 두 단계는 바랜 베, 그 뒤로 비단
const faded = OBANG.map((c) => shade(c, 0.04, 0.55));
const TONE = { 1: faded, 2: OBANG.map((c) => shade(c, 0, 0.8)), 7: ['#7ab4ee', '#ffffff', '#cfe8ff', '#4f8fe0', '#a8ecff'], 8: ['#ff86ac', '#fffdf4', '#ffd84a', '#9fdc6a', '#5cb85a'], 9: PATCH, 10: [PEARL[0], '#8fd8ff', '#ffe08c', '#6f8cf0', '#b9a4ff'], dok: ['#58ccff', '#e8f8ff', '#f2b93c', '#4c5ad0', '#7a5ac0'], gang: ['#ff3a1c', '#ffe9b0', '#ffc83a', '#ff8a2a', '#c8281c'], tig: ['#f0962e', '#fff6e4', '#ffc83a', '#2a1c14', '#c8302a'], eod: ['#4450c4', '#fff4cc', '#93a4ff', '#1c1844', '#6a5ac8'], fine: ['#ff8ab4', '#ffffff', '#ffd76a', '#b89af0', '#7ccf8a'], lotus: ['#ff8ab4', '#ffffff', '#ffd76a', '#b89af0', '#7ccf8a'] };
const HEM = { 1: '#b8a888', 2: '#d8d0c0', 10: '#bfe6ff', dok: '#58ccff', eod: '#93a4ff' };
export const silkTones = (code) => TONE[String(code).replace(/(\d)s$/, '$1')] || OBANG;

// 매단 곳: kind → { hand, rows: 자락의 수, pts, len, wide, at(i) → 손뼈 기준 자리, side(i): 폭이 놓이는 손뼈 축, axis: 깃대의 축(옆으로 흐를 때는 폭이 깃대를 따라 선다) }
const N5 = [0, 1, 2, 3, 4];
const RIG = {
  flag: { hand: 'handR', rows: 5, pts: 13, len: 1.36, wide: 0.15, at: (i) => { const t = (i - 2) * 1.1; return [Math.sin(t) * 0.022, GRIP_Y + Math.cos(t) * 0.022, SILK_Z[1] - i * 0.13]; }, side: (i) => { const t = (i - 2) * 1.1; return [Math.cos(t), -Math.sin(t), 0]; }, axis: [0, 0, 1], tail: 1, drag: 0.955 },
  bell: { hand: 'handR', rows: 5, pts: 9, len: 0.52, wide: 0.024, at: (i) => [(i - 2) * 0.007, GRIP_Y, -0.158], side: () => [1, 0, 0], tail: 0.4, drag: 0.94 },
  bellfan: { hand: 'handL', rows: 3, pts: 8, len: 0.4, wide: 0.022, at: (i) => [(i - 1) * 0.008, GRIP_Y - 0.01, -0.06], side: () => [1, 0, 0], tail: 0.4, drag: 0.94 },
};
// 한 폭의 가로 다섯 줄: 두 가장자리는 금빛 단
const COLS = [-1, -0.8, 0, 0.8, 1];

export class Silk {
  constructor(model, kind) { this.m = model; this.kind = kind; this.R = RIG[kind]; this.mesh = null; this.on = true; this.left = 0; this.first = true; }
  setWeapon(code) {
    const R = this.R, tone = silkTones(code), id = String(code).replace(/(\d)s$/, '$1'), nV = R.rows * R.pts * 5;
    if (!this.mesh) {
      const g = new THREE.BufferGeometry(), idx = [];
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nV * 3), 3).setUsage(THREE.DynamicDrawUsage));
      g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nV * 3), 3).setUsage(THREE.DynamicDrawUsage));
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(nV * 3), 3));
      for (let s = 0; s < R.rows; s++) for (let i = 0; i < R.pts - 1; i++) for (let c = 0; c < 4; c++) { const k = (s * R.pts + i) * 5 + c; idx.push(k, k + 5, k + 1, k + 1, k + 5, k + 6); }
      g.setIndex(idx);
      this.mat = makeToon({ wx: false, rim: 0.42, trans: 0.55, side: THREE.DoubleSide }); if (this.m._stealth) setVeil(this.mat, this.m.material.opacity); this.m._mats.push(this.mat);      // 번쩍임과 은신은 몸과 함께 바뀐다
      this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.castShadow = this.kind === 'flag';
      this.m.rootBone.add(this.mesh);
      this.p = new Float64Array(R.rows * R.pts * 3); this.q = new Float64Array(R.rows * R.pts * 3); this.w = R.rows;
    }
    const col = this.mesh.geometry.attributes.color, hem = new THREE.Color(HEM[id] || '#ffe08a');
    for (let s = 0; s < R.rows; s++) for (let i = 0; i < R.pts; i++) for (let c = 0; c < 5; c++) {
      const u = i / (R.pts - 1); C.set(shade(tone[s % tone.length], -0.05 + u * 0.09));
      if (c === 0 || c === 4 || i === R.pts - 1) C.lerp(hem, 0.85);
      col.setXYZ((s * R.pts + i) * 5 + c, C.r, C.g, C.b);
    }
    col.needsUpdate = true; this.show(this.on);
  }
  show(on) { this.on = on; if (this.mesh) this.mesh.visible = on; if (!on) this.first = true; }
  setOutline() { /* 비단에는 먹선을 두르지 않는다 */ }
  dispose() { this.mesh?.removeFromParent(); this.mesh?.geometry.dispose(); this.mat?.dispose(); const i = this.m._mats.indexOf(this.mat); if (i >= 0) this.m._mats.splice(i, 1); this.mesh = null; }

  // 매단 자리를 세상 좌표로
  _pin(bone, v, out) {
    out.set(v[0], v[1], v[2]);
    for (let o = bone; o && o !== this.m.rootBone; o = o.parent) { o.updateMatrix(); out.applyMatrix4(o.matrix); }
    return out.applyMatrix4(this.m.rootBone.matrixWorld);
  }

  update(dt) {
    if (!this.on || !this.mesh) return;
    const { R, p, q } = this, m = this.m, hand = m.bones[m.I[R.hand]], seg = R.len / (R.pts - 1), S = R.pts * 3;
    m.group.updateWorldMatrix(true, false); m.rootBone.updateWorldMatrix(true, false);
    const root = m.rootBone.matrixWorld, size = Math.hypot(root.elements[4], root.elements[5], root.elements[6]) || 1, ln = seg * size;
    m.group.getWorldPosition(hold); const floor = hold.y + 0.03, bodyR = 0.2 * size;
    const T = (this._t = (this._t || Math.random() * 9) + dt);
    // 멀리 옮겨졌으면(순간이동, 처음) 자리를 새로 잡는다
    this._pin(hand, R.at(0), a);
    if (this.first || Math.hypot(a.x - p[0], a.y - p[1], a.z - p[2]) > 3) {
      this.first = false; const back = m.group.rotation.y;
      for (let s = 0; s < R.rows; s++) { this._pin(hand, R.at(s), a); for (let i = 0; i < R.pts; i++) { const k = s * S + i * 3; p[k] = q[k] = a.x - Math.sin(back) * i * ln * 0.4; p[k + 1] = q[k + 1] = Math.max(floor, a.y - i * ln * 0.85); p[k + 2] = q[k + 2] = a.z - Math.cos(back) * i * ln * 0.4; } }
    }
    this.left = Math.min(0.1, this.left + dt); const n0 = Math.min(5, Math.floor(this.left / STEP)); this.left -= n0 * STEP;
    for (let s = 0; s < R.rows; s++) {
      this._pin(hand, R.at(s), a); const o = s * S, x0 = p[o], y0 = p[o + 1], z0 = p[o + 2];
      for (let it = 1; it <= n0; it++) {
        const u = it / n0; p[o] = q[o] = x0 + (a.x - x0) * u; p[o + 1] = q[o + 1] = y0 + (a.y - y0) * u; p[o + 2] = q[o + 2] = z0 + (a.z - z0) * u;
        for (let i = 1; i < R.pts; i++) {
          const k = o + i * 3, vx = (p[k] - q[k]) * R.drag, vy = (p[k + 1] - q[k + 1]) * R.drag, vz = (p[k + 2] - q[k + 2]) * R.drag, f = i / R.pts;
          q[k] = p[k]; q[k + 1] = p[k + 1]; q[k + 2] = p[k + 2];
          // 빠르게 흐를수록 펄럭인다
          const sp = Math.min(1, Math.hypot(vx, vy, vz) * 9), wv = Math.sin(T * (7 + sp * 9) - i * 0.95 + s * 1.9) * (0.35 + sp * 2.6) * f, br = Math.sin(T * 1.1 + s * 0.8) * 0.5 + 0.6;
          p[k] += vx + (wv * 0.9 + br * 0.9) * STEP * STEP; p[k + 1] += vy - (7.2 - sp * 3) * STEP * STEP; p[k + 2] += vz + (Math.cos(T * 6.1 - i * 0.8 + s) * (0.3 + sp * 2) * f + br * 0.5) * STEP * STEP;
        }
        for (let j = 0; j < 3; j++) for (let i = 1; i < R.pts; i++) {
          const k = o + i * 3, dx = p[k] - p[k - 3], dy = p[k + 1] - p[k - 2], dz = p[k + 2] - p[k - 1], L = Math.hypot(dx, dy, dz) || 1e-6, e = (L - ln) / L;
          if (i === 1) { p[k] -= dx * e; p[k + 1] -= dy * e; p[k + 2] -= dz * e; } else { const h = e * 0.5; p[k] -= dx * h; p[k + 1] -= dy * h; p[k + 2] -= dz * h; p[k - 3] += dx * h; p[k - 2] += dy * h; p[k - 1] += dz * h; }
        }
        // 몸통과 땅은 뚫지 않는다
        for (let i = 1; i < R.pts; i++) {
          const k = o + i * 3; if (p[k + 1] < floor) p[k + 1] = floor;
          const dx = p[k] - hold.x, dz = p[k + 2] - hold.z, D = Math.hypot(dx, dz); if (D < bodyR && D > 1e-4 && p[k + 1] < hold.y + 1.5 * size && p[k + 1] > hold.y + 0.55 * size) { p[k] = hold.x + (dx / D) * bodyR; p[k + 2] = hold.z + (dz / D) * bodyR; }
        }
      }
    }
    // 그림으로 옮긴다. 폭의 방향은 매단 곳의 축에서 시작해 자락을 따라 비틀림 없이 옮겨 간다
    inv.copy(root).invert(); const P = this.mesh.geometry.attributes.position, NN = this.mesh.geometry.attributes.normal;
    this._pin(hand, [0, 0, 0], b); if (R.axis) this._pin(hand, R.axis, ax).sub(b).normalize();
    for (let s = 0; s < R.rows; s++) {
      this._pin(hand, R.side(s), w).sub(b).normalize();
      if (R.axis) {      // 늘어질 때는 옆축, 옆으로 흐를 때는 깃대 축으로 폭을 눕힌다
        const k0 = s * S, k1 = k0 + 6; t.set(p[k1] - p[k0], p[k1 + 1] - p[k0 + 1], p[k1 + 2] - p[k0 + 2]).normalize();
        const c = ax.dot(t), e = 1 - c * c; d.copy(ax).addScaledVector(t, -c); w.addScaledVector(t, -w.dot(t)).multiplyScalar(1 - e * 0.9); if (w.dot(d) < 0) d.negate(); w.addScaledVector(d, e * 1.4).normalize();
      }
      for (let i = 0; i < R.pts; i++) {
        const k = s * S + i * 3, i0 = Math.max(0, i - 1), i1 = Math.min(R.pts - 1, i + 1), k0 = s * S + i0 * 3, k1 = s * S + i1 * 3, u = i / (R.pts - 1);
        t.set(p[k1] - p[k0], p[k1 + 1] - p[k0 + 1], p[k1 + 2] - p[k0 + 2]).normalize();
        d.copy(w).addScaledVector(t, -w.dot(t)); if (d.lengthSq() < 0.02) d.set(t.z, 0, -t.x); w.copy(d.normalize()); n.crossVectors(w, t).normalize();
        const half = R.wide * 0.5 * size * (this.kind === 'flag' ? 1.04 - u * 0.12 : 1), cup = Math.sin(u * 7 + T * 3 + s) * 0.18 * half;
        for (let c = 0; c < 5; c++) {
          const x = COLS[c], v = (s * R.pts + i) * 5 + c;
          // 끝은 제비꼬리로 갈라진다
          const cutBack = i === R.pts - 1 ? (1 - Math.abs(x)) * R.tail * half * 1.15 : 0;
          a.set(p[k], p[k + 1], p[k + 2]).addScaledVector(w, x * half).addScaledVector(n, (x * x - 0.4) * cup + Math.sin(u * 6.5 - T * 2.2 + s * 1.7) * u * half * 0.3).addScaledVector(t, -cutBack).applyMatrix4(inv);
          P.setXYZ(v, a.x, a.y, a.z);
          d.copy(n).addScaledVector(w, -x * 0.25); d.y += 0.75; d.transformDirection(inv);      // 얇은 비단은 빛이 비쳐 그늘진 쪽도 환하다
          NN.setXYZ(v, d.x, d.y, d.z);
        }
      }
    }
    P.needsUpdate = NN.needsUpdate = true;
  }
}
export const SILK_KINDS = { flag: ['flag'], bell: ['bell', 'bellfan'] };

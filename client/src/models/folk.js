// 두 발 몬스터의 겉모습: 도깨비 무리(새끼 도깨비·금도깨비·눈도깨비·도깨비·두억시니·야차)와 그슨대·장승.
// 몸은 이어진 살갗(flesh.js)으로 빚고 옷자락(drape)과 장신구를 더한다. 뼈대와 동작은 monster.js 가 맡는다.
import * as THREE from 'three';
import { Builder, makeRig } from './util.js';
import { Flesh, lock, eye, stroke, sm, rgb } from './flesh.js';
import { ear, horned } from './beasts.js';

const TAU = Math.PI * 2, PI = Math.PI, lerp = (a, b, t) => a + (b - a) * t, cl = (v, a, b) => (v < a ? a : v > b ? b : v), mixc = (a, b, t) => [a, b, cl(t, 0, 1)];
const V3 = (p) => new THREE.Vector3(...p);
export const IV = '#f6eeda';

// ---------------------------------------------------------------- 옷자락: 위에서 아래로 벌어지는 천. 주름(pleat)과 너덜너덜한 끝(hem)을 가진다
//   o: { top, len, r0, r1 [rx, rz], z0, z1 앞뒤 밀기, n, m, pow, pleat:[수, 세기], hem(a) 더 내려오는 길이, col(t, a), skin(x, y, z) → {본:무게}, from, to 도는 각 }
export function drape(B, o) {
  const n = o.n || 40, m = o.m || 5, a0 = o.from ?? 0, a1 = o.to ?? TAU, shut = o.from === undefined, [pc, pa] = o.pleat || [0, 0], sq = o.sq || 2.2;
  const P = (a, t) => {
    const c = Math.cos(a), s = Math.sin(a), k = Math.pow(Math.pow(Math.abs(c), sq) + Math.pow(Math.abs(s), sq), -1 / sq), e = Math.pow(t, o.pow ?? 0.8), w = 1 + pa * e * (Math.sin(a * pc) * 0.7 + Math.sin(a * pc * 0.5 + 1.3) * 0.5), y = o.top - (o.len + (o.hem ? o.hem(a) : 0)) * t;
    return [(o.x0 || 0) + c * k * lerp(o.r0[0], o.r1[0], e) * w, y, lerp(o.z0 || 0, o.z1 || 0, t) + s * k * lerp(o.r0[1], o.r1[1], e) * w];
  };
  const mk = (inn) => {
    const pos = [], nor = [], col = [], si = [], sw = [], idx = [], N = shut ? n : n + 1, u = new THREE.Vector3(), v = new THREE.Vector3(), q = new THREE.Vector3();
    for (let jj = 0; jj < (o.crisp ? m * 2 : m + 1); jj++) for (let i = 0; i < N; i++) {
      const a = a0 + ((a1 - a0) * i) / n, j = o.crisp ? (jj + 1) >> 1 : jj, tc = o.crisp ? ((jj >> 1) + 0.5) / m : jj / m, t = j / m, p = P(a, t), e = 0.02, pa1 = P(a + e, t), pa0 = P(a - e, t), pt1 = P(a, Math.min(1, t + e)), pt0 = P(a, Math.max(0, t - e));
      u.set(pa1[0] - pa0[0], pa1[1] - pa0[1], pa1[2] - pa0[2]); v.set(pt1[0] - pt0[0], pt1[1] - pt0[1], pt1[2] - pt0[2]); q.crossVectors(u, v).normalize(); if (q.x * Math.cos(a) + q.z * Math.sin(a) < 0) q.negate(); const g = inn ? -1 : 1, th = inn ? 0.008 : 0;
      pos.push(p[0] - q.x * th, p[1] - q.y * th, p[2] - q.z * th); nor.push(q.x * g, q.y * g, q.z * g); const c = rgb(o.col(tc, a)), d = inn ? 0.5 : 1; col.push(c[0] * d, c[1] * d, c[2] * d);
      const W = Object.entries(o.skin(p[0], p[1], p[2])).filter((x) => x[1] > 0.004).sort((x, y) => y[1] - x[1]).slice(0, 4), s = W.reduce((z, x) => z + x[1], 0); for (let k = 0; k < 4; k++) { si.push(W[k] ? B.rig.index[W[k][0]] : 0); sw.push(W[k] ? W[k][1] / s : 0); }
    }
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const J = o.crisp ? j * 2 : j, p = J * N + i, r = J * N + ((i + 1) % N), a = p + N, b = r + N; if (inn) idx.push(p, a, b, p, b, r); else idx.push(p, b, a, p, r, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); g.setIndex(idx); B.add(g, null, inn ? { line: false } : {});
  };
  mk(false); if (o.inner !== false) mk(true);
}
export const ragged = (n, l, seed = 0) => (a) => { const v = (a / TAU) * n, i = Math.floor(v), f = v - i, h = (k) => 0.45 + 0.55 * Math.abs(Math.sin((((k % n) + n) % n) * 12.9 + seed)); return -l * (Math.abs(f - 0.5) * 2) * h(i) + l * 0.4 * h(i); };
// 다리를 따라 움직이는 치마 가중치
export const skirtSkin = (d, top, len, k0 = 0.88) => (x, y) => { const t = cl((top - y) / len, 0, 1), k = k0 * sm(0, 0.62, t); if (k < 0.01) return { hips: 1 }; const s = sm(-1, 1, x / d.hipW); return { hips: 1 - k, legL: k * s, legR: k * (1 - s) }; };
// 앞뒤로 늘어진 자락(흔들리는 본에 붙는다)
export function flap(B, bone, w, len, sz, col, o = {}) {
  const at = B.rig.world[B.rig.index[bone]], M = 6, N = 7, mk = (inn) => {
    const pos = [], nor = [], cs = [], si = [], sw = [], idx = [];
    for (let j = 0; j <= N; j++) for (let i = 0; i <= M; i++) { const t = j / N, u = (i / M) * 2 - 1, wd = w * (o.round ? Math.sqrt(1 - Math.pow(t, 5) * 0.96) : 1 + 0.12 * t), y = -len * t - (o.zig ? len * 0.13 * (i % 2) * t : 0) - (o.vee ? len * 0.2 * (1 - Math.abs(u)) * t : 0), z = sz * (0.012 - 0.1 * w * u * u + (o.wave ? 0.014 * Math.sin(u * 5) * t : 0) - (inn ? 0.008 : 0)); pos.push(at.x + u * wd, at.y + y, at.z + z); const g = inn ? -1 : 1; nor.push(u * 0.35 * g, 0.1, sz * g); const c = rgb(col(u, t)), d = inn ? 0.55 : 1; cs.push(c[0] * d, c[1] * d, c[2] * d); si.push(B.rig.index[bone], 0, 0, 0); sw.push(1, 0, 0, 0); }
    for (let j = 0; j < N; j++) for (let i = 0; i < M; i++) { const p = j * (M + 1) + i, q = p + M + 1, f = (sz > 0) !== inn; if (f) idx.push(p, q, q + 1, p, q + 1, p + 1); else idx.push(p, q + 1, q, p, p + 1, q + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.normalizeNormals(); g.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); g.setIndex(idx); B.add(g, null, inn ? { line: false } : {});
  }; mk(false); mk(true);
}
export const tigerHide = (u, t) => (Math.abs(((t * 4.2 + Math.abs(u) * 0.55 + 0.15) % 1) - 0.5) < 0.17 * (1 - Math.abs(Math.abs(u) - 0.6) * 0.5) && Math.abs(u) > 0.12 ? '#33211c' : Math.abs(u) < 0.2 ? '#ffe2a8' : '#f0a83a');
// 고리(팔찌·허리띠): 가운데 c, 축 ax, 반지름 [rx, rz]
export function ring(B, c, rx, rz, h, th, col, w, o = {}) {
  const f = (y, k) => ({ p: [c[0], c[1] + y, c[2]], rx: rx + k, rz: rz + k, col, w }); B.sweep([f(-h, 0), f(-h * 0.7, th), f(h * 0.7, th), f(h, 0)], { seg: o.seg || 18, shape: o.shape });
}

// ---------------------------------------------------------------- 사람 꼴 몸: v 는 치수표(hip·belly·chest·neck·arm·fist·leg·foot), o: { mus 근육, hands:['fist'|'claw'|0, …](왼, 오), feet:'toes'|'boot'|0 }
export function man(F, c, v, o = {}) {
  { const { d, L } = c; F.spread(['armL', 'foreL', 'handL'], [d.shoulderW, L.ySh], o.raise ?? 1.25); if (o.legs !== false) F.spread(['legL', 'shinL', 'footL'], [d.hipW, L.yH - d.legDrop], o.part ?? 0.24); }
  const { d, L } = c, { yH, yW, yC, ySh, yN } = L, m = o.mus ?? 0.5, [hx, hz] = v.hip, [bx, bz, bo] = v.belly, [cx, cz] = v.chest, sw = d.shoulderW, yE = ySh - d.upperArm, yR = yE - d.foreArm, [a0, a1, a2, a3, a4] = v.arm, [l0, l1, l2, l3, l4] = v.leg, kk = o.k ?? 0.07;
  F.ball([0, yH + d.spineY * 0.25, 0], [hx * 0.98, d.spineY * 0.7 + 0.08, hz], { bone: 'hips', k: kk });
  F.ball([0, yW + d.chestY * 0.12, bo * 0.9], [bx * 0.97, (d.spineY + d.chestY) * 0.56, bz], { bone: 'spine', k: kk * 1.3 });
  F.ball([0, yC + d.shoulderY * 0.3, -0.01], [cx * 0.95, (d.chestY + d.shoulderY) * 0.56, cz], { bone: 'chest', k: kk * 1.3 });
  if (m > 0.3) { F.ball([cx * 0.42, yC + d.shoulderY * 0.45, cz * 0.62], [cx * 0.5, d.shoulderY * 0.85, cz * 0.5], { bone: 'chest', both: 1, k: 0.02 + 0.03 * (1 - m), rot: [0, 0.25, 0] }); F.ball([cx * 0.72, yC - d.chestY * 0.1, -cz * 0.25], [cx * 0.36, d.chestY * 0.75, cz * 0.6], { bone: 'chest', both: 1, k: 0.07 }); }
  F.limb([0, yC + d.shoulderY * 0.6, -0.01], [0, yN + d.headR * 0.35, 0.01], v.neck * 1.25, v.neck, { bone: 'head', k: 0.05 }); F.limb([v.neck * 0.6, ySh + (yN - ySh) * 0.55, -0.02], [sw * 0.86, ySh + a0 * 0.35, -0.01], v.neck * 0.7, a0 * 0.62, { bone: 'chest', both: 1, k: 0.06 });
  // 팔
  F.ball([sw, ySh - a0 * 0.05, 0], [a0 * 1.12, a0 * 1.28, a0 * 1.12], { bone: 'armL', both: 1, k: 0.05 });
  F.limb([sw, ySh - a0 * 0.4, 0], [sw, yE, 0], a1 * 0.98, a2, { bone: 'armL', both: 1, k: 0.03 }); if (m > 0.3) F.ball([sw, ySh - d.upperArm * 0.55, a1 * 0.3], [a1 * 0.88, d.upperArm * 0.3, a1 * 0.92], { bone: 'armL', both: 1, k: 0.02 });
  F.limb([sw, yE, 0], [sw, yR + 0.01, 0], a2 * 0.98, a4 * 0.92, { bone: 'foreL', both: 1, k: 0.025 }); F.ball([sw, yE - d.foreArm * 0.32, 0], [a3 * 1.02, d.foreArm * 0.36, a3 * 1.06], { bone: 'foreL', both: 1, k: 0.035 });
  // 다리
  const yL = yH - d.legDrop, yK = yL - d.thigh, yA = d.ankle;
  if (o.legs !== false) {
    F.limb([d.hipW, yL, 0], [d.hipW, yK, 0.005], l0, l2, { bone: 'legL', both: 1, k: 0.05 }); F.ball([d.hipW * 1.04, yL - d.thigh * 0.42, 0.01], [l1 * 1.04, d.thigh * 0.42, l1 * 1.08], { bone: 'legL', both: 1, k: 0.04 });
    F.limb([d.hipW, yK, 0.005], [d.hipW, yA, -0.005], l2 * 0.96, l4 * 0.92, { bone: 'shinL', both: 1, k: 0.025 }); F.ball([d.hipW, yK - d.shin * 0.3, -l3 * 0.22], [l3 * 0.98, d.shin * 0.3, l3 * 1.0], { bone: 'shinL', both: 1, k: 0.03 }); F.ball([d.hipW, yK + 0.005, l2 * 0.55], l2 * 0.62, { bone: 'legL', both: 1, k: 0.02 });
    const [fw, fh, fl] = v.foot; F.ball([d.hipW, fh * 0.92, -fl * 0.18], [fw * 0.82, fh * 0.95, fl * 0.3], { bone: 'footL', both: 1, k: 0.03 }); F.limb([d.hipW, yA + 0.01, -0.005], [d.hipW, fh * 0.75, fl * 0.42], l4 * 0.9, fh * 0.78, { bone: 'footL', both: 1, k: 0.03, sq: [0.85, 1, 1] }); F.ball([d.hipW, fh * 0.66, fl * 0.4], [fw * 1.04, fh * 0.68, fl * 0.32], { bone: 'footL', both: 1, k: 0.03 });
    if (o.feet !== 'boot') for (const [x, z, r] of [[-0.62, 0.74, 0.44], [0.06, 0.78, 0.38], [0.66, 0.68, 0.34]]) F.ball([d.hipW + x * fw, fh * 0.55, fl * z], [fw * r, fh * 0.6, fw * r * 1.1], { bone: 'footL', both: 1, k: 0.01 });
  }
  (o.hands || ['claw', 'fist']).forEach((h, i) => hand(F, c, i ? -1 : 1, v.fist, h));
}
export function hand(F, c, sx, r, kind) {
  if (!kind) return; const { d, L } = c, x = sx * d.shoulderW, y = L.ySh - d.upperArm - d.foreArm, bone = 'hand' + (sx > 0 ? 'L' : 'R');
  if (kind === 'fist') { // +Z 로 뻗은 자루를 감아쥔 손
    F.ball([x + sx * r * 0.16, y - r * 0.8, 0], [r * 0.62, r * 0.92, r * 0.95], { bone, k: 0.03 }); F.limb([x, y + 0.02, 0], [x, y - r * 0.5, 0], r * 0.72, r * 0.7, { bone, k: 0.03 });
    for (let i = 0; i < 4; i++) { const z = (1.5 - i) * r * 0.46; F.tube([[x + sx * r * 0.42, y - r * 1.2, z], [x + sx * r * 0.05, y - r * 1.68, z], [x - sx * r * 0.52, y - r * 1.42, z]], [r * 0.29, r * 0.29, r * 0.25], { bone, k: 0.008, kj: 0.02 }); }
    F.tube([[x - sx * r * 0.1, y - r * 0.4, r * 0.72], [x - sx * r * 0.55, y - r * 0.8, r * 0.98], [x - sx * r * 0.42, y - r * 1.22, r * 0.95]], [r * 0.32, r * 0.29, r * 0.24], { bone, k: 0.012, kj: 0.02 });
  } else { // 펼친 손
    const long = kind === 'long' ? 1.7 : 1; F.ball([x, y - r * 0.72, 0], [r * 0.46, r * 0.82, r * 0.86], { bone, k: 0.03 }); F.limb([x, y + 0.02, 0], [x, y - r * 0.5, 0], r * 0.66, r * 0.56, { bone, k: 0.03 });
    for (let i = 0; i < 4; i++) { const z = (1.5 - i) * r * 0.42; F.tube([[x + sx * r * 0.06, y - r * 1.25, z], [x + sx * r * 0.12, y - r * (1.25 + 0.55 * long), z * 1.12 + r * 0.06], [x - sx * r * 0.18, y - r * (1.25 + 1.0 * long), z * 1.16 + r * 0.16]], [r * 0.25, r * 0.22, r * 0.17], { bone, k: 0.01, kj: 0.02 }); }
    F.tube([[x - sx * r * 0.1, y - r * 0.35, r * 0.6], [x - sx * r * 0.32, y - r * 0.85, r * 1.12], [x - sx * r * 0.3, y - r * 1.35, r * 1.25]], [r * 0.3, r * 0.26, r * 0.18], { bone, k: 0.015, kj: 0.02 });
  }
}
export function handClaws(B, c, sx, r, col, len, long = 1) { const { d, L } = c, x = sx * d.shoulderW, y = L.ySh - d.upperArm - d.foreArm, bone = 'hand' + (sx > 0 ? 'L' : 'R'); for (let i = 0; i < 4; i++) { const z = (1.5 - i) * r * 0.42 * 1.16 + r * 0.16, y0 = y - r * (1.25 + 1.0 * long); horned(B, bone, [[x - sx * r * 0.18, y0 + 0.01, z], [x - sx * r * 0.3, y0 - len * 0.5, z + 0.01], [x - sx * r * 0.62, y0 - len, z + 0.02]], r * 0.16, col, { n: 3, seg: 5 }); } horned(B, bone, [[x - sx * r * 0.3, y - r * 1.32, r * 1.25], [x - sx * r * 0.4, y - r * 1.4 - len * 0.4, r * 1.32], [x - sx * r * 0.6, y - r * 1.4 - len * 0.8, r * 1.34]], r * 0.15, col, { n: 3, seg: 5 }); }
export function toeNails(B, c, v, col) { const [fw, fh, fl] = v.foot; for (const sx of [1, -1]) for (const [x, z, r] of [[-0.62, 0.74, 0.44], [0.06, 0.78, 0.38], [0.66, 0.68, 0.34]]) { const X = sx * (c.d.hipW + x * fw), Z = fl * z + fw * r * 0.75; horned(B, 'foot' + (sx > 0 ? 'L' : 'R'), [[X, fh * 0.75, Z - 0.01], [X, fh * 0.62, Z + fw * r * 0.45], [X, fh * 0.3, Z + fw * r * 0.8]], fw * r * 0.42, col, { n: 2, seg: 5 }); } }
export const manFine = (F, c, v, cell, o = {}) => {
  const { d, L } = c, R = d.headR, y = L.ySh - d.upperArm - d.foreArm, r = v.fist, out = [{ box: [[-R * 1.35, L.yN - R * 0.35, -R * 1.3], [R * 1.35, L.yN + R * 2.4, R * 1.8]], cell: cell.head }], sides = o.asym ? ['L', 'R'] : ['L'];
  for (const n of sides) { const s = n === 'L' ? 1 : -1;
    if (o.hands !== false) { const q = F.toPose('hand' + n, [s * d.shoulderW, y - r * (o.long ? 1.85 : 1.3), r * 0.2]), k = r * (o.long ? 2.1 : 1.65); out.push({ box: [[q[0] - k, q[1] - k, q[2] - k], [q[0] + k, q[1] + k, q[2] + k]], cell: cell.hand }); }
    if (o.feet !== false) { const [fw, fh, fl] = v.foot, q = F.toPose('foot' + n, [s * d.hipW, fh, fl * 0.2]); out.push({ box: [[q[0] - fw * 1.75, q[1] - fh * 1.7, -fl], [q[0] + fw * 1.75, q[1] + fh * 1.5, fl * 1.4]], cell: cell.foot }); } }
  return out;
};

// ---------------------------------------------------------------- 방망이: 손(handR)에서 +Z 로 뻗는다
export function club(B, o) {
  const y = o.y ?? -0.09, L = o.len, F = new Flesh(B.rig, { sym: false, k: 0.03, ao: 0.2 }), w = B.rig.world[B.rig.index.handR], P = (x, yy, z) => [w.x + x, w.y + y + yy, w.z + z], rAt = (t) => lerp(o.r0, o.r1, sm(0.05, 0.95, t));
  F.limb(P(0, 0, -0.18), P(0, 0, L * 0.35), o.r0 * 1.05, rAt(0.35), { bone: 'handR' }); F.limb(P(0, 0, L * 0.35), P(0, 0, L * 0.92), rAt(0.35), o.r1, { bone: 'handR' }); F.ball(P(0, 0, L * 0.92), [o.r1, o.r1, o.r1 * 0.85], { bone: 'handR' }); F.ball(P(0, 0, -0.18), o.r0 * 1.5, { bone: 'handR', k: 0.02 });
  if (!o.spikes) for (const [a, t, r] of [[0.6, 0.55, 0.45], [2.7, 0.72, 0.4], [4.4, 0.85, 0.5], [5.6, 0.45, 0.32]]) F.ball(P(Math.cos(a) * rAt(t) * 0.82, Math.sin(a) * rAt(t) * 0.82, L * t), rAt(t) * r, { bone: 'handR', k: 0.02 });
  F.paint((x, yy, z) => { const t = (z - w.z) / L, g = Math.sin((Math.atan2(yy - w.y - y, x - w.x) * 5 + z * 9 + Math.sin(z * 14) * 0.8)); return mixc(t > 0.9 ? o.end || o.col : o.col, o.dark, g > 0.72 ? 0.6 : 0); });
  if (o.bands) for (const t of o.bandAt || [0.5, 0.82]) F.mark((x, yy, z) => Math.abs((z - w.z) / L - t) - 0.035, o.bands);
  F.mark((x, yy, z) => Math.abs(z - w.z + 0.02) - 0.075, o.wrap || '#5a3a2a');
  F.mesh(B, { cell: o.cell || o.r1 * 0.32 });
  if (o.spikes) for (const [t, n, ph] of [[0.5, 5, 0], [0.66, 6, 0.5], [0.82, 6, 0]]) for (let i = 0; i < n; i++) { const a = ((i + ph) / n) * TAU, r = rAt(t), c = Math.cos(a), s = Math.sin(a), h = r * (o.spikeH || 0.75); horned(B, 'handR', [P(c * r * 0.9, s * r * 0.9, L * t), P(c * (r + h * 0.5), s * (r + h * 0.5), L * t), P(c * (r + h), s * (r + h), L * t + h * 0.1)], r * 0.3, o.stud || '#d8dde6', { n: 2, seg: 6, tip: '#ffffff', ref: [0, 0, 1] }); }
}

// ================================================================== 도깨비 무리
export const base = (p) => { const d = { thigh: 0.3, shin: 0.3, ankle: 0.06, hipW: 0.12, legDrop: 0.04, spineY: 0.12, chestY: 0.2, shoulderY: 0.12, shoulderW: 0.26, neckY: 0.2, upperArm: 0.28, foreArm: 0.28, headR: 0.24, ...p }; d.hipY = d.thigh + d.shin + d.legDrop; return d; };
const IMP = { thigh: 0.19, shin: 0.2, ankle: 0.05, hipW: 0.09, legDrop: 0.03, spineY: 0.1, chestY: 0.14, shoulderY: 0.085, shoulderW: 0.19, neckY: 0.14, upperArm: 0.19, foreArm: 0.19, headR: 0.265 };
const OGRE = { thigh: 0.29, shin: 0.3, ankle: 0.06, hipW: 0.15, legDrop: 0.04, spineY: 0.14, chestY: 0.25, shoulderY: 0.14, shoulderW: 0.37, neckY: 0.19, upperArm: 0.31, foreArm: 0.31, headR: 0.25 };
const crouch = (k, a) => ({ spine: [0.2, 0, 0], head: [-0.16, 0, 0], legL: [-0.42 * k, 0, 0.12], shinL: [0.8 * k, 0, 0], legR: [-0.42 * k, 0, -0.12], shinR: [0.8 * k, 0, 0], ...a });
const IMPV = { hip: [0.145, 0.13], belly: [0.18, 0.175, 0.045], chest: [0.16, 0.13], neck: 0.065, arm: [0.055, 0.046, 0.041, 0.052, 0.04], fist: 0.056, leg: [0.08, 0.072, 0.054, 0.062, 0.046], foot: [0.07, 0.045, 0.19] };
const OGV = { hip: [0.23, 0.2], belly: [0.29, 0.27, 0.06], chest: [0.33, 0.235], neck: 0.12, arm: [0.13, 0.112, 0.085, 0.118, 0.082], fist: 0.1, leg: [0.145, 0.135, 0.096, 0.118, 0.08], foot: [0.11, 0.062, 0.29] };
const impCfg = { stance: crouch(1, { armL: [-0.15, 0, 0.3], foreL: [-0.55, 0, 0], armR: [-0.35, 0, -0.26], foreR: [-1.0, 0, 0], handR: [0.25, 0, 0] }), gait: { arm: 0.6, bounce: 1.3, armR: 0.25, lean: 0.3 }, runOver: { armR: [-0.3, 0, -0.25], foreR: [-1.3, 0, 0], foreL: [-0.9, 0, 0] }, waddle: 0.03, lie: 0.13 };
const ogreCfg = { stance: crouch(0.72, { armL: [-0.1, 0, 0.32], foreL: [-0.45, 0, 0], armR: [-0.42, 0, -0.34], foreR: [-1.75, 0, 0] }), gait: { arm: 0.55, hip: 1.6, armR: 0.12, lean: 0.24 }, runOver: { armR: [-0.5, 0, -0.36], foreR: [-1.9, 0, 0], foreL: [-0.8, 0, 0], armL: [0, 0, 0.3] }, waddle: 0.06, lie: 0.2 };

export const FOLK = {
  imp: { dims: IMP, v: IMPV, cfg: impCfg, skin: '#8fcf4e', dark: '#5a9a36', light: '#dcf0a0', cloth: '#8a5a34', cloth2: '#6b7f2e', horn: 1, mus: 0, ears: [0.36, 0.13], mood: 'grin', hair: '#4a3526', tuft: 1, ribbon: '#e0503a', club: { len: 0.6, r0: 0.03, r1: 0.082, col: '#a8713e', dark: '#7a4c28' } },
  goldimp: { dims: { ...IMP, shoulderW: 0.205, hipW: 0.1 }, v: { ...IMPV, belly: [0.225, 0.215, 0.055], hip: [0.17, 0.155], chest: [0.175, 0.145] }, cfg: impCfg, skin: '#f0b93a', dark: '#c4842a', light: '#fff0b8', cloth: '#b8322a', cloth2: '#7a1f24', horn: 2, short: 1, mus: 0, ears: [0.32, 0.12], mood: 'laugh', hair: '#5a2a1a', tuft: 1, ribbon: '#3a9a6a', coins: 1, sack: 1, club: { len: 0.56, r0: 0.03, r1: 0.085, col: '#ffcf4a', dark: '#d8952a', bands: '#c8402f', bandAt: [0.42, 0.7], wrap: '#b8322a', spikes: 1, stud: '#fff0b0', spikeH: 0.45 } },
  nundo: { dims: IMP, v: IMPV, cfg: impCfg, skin: '#a4cbee', dark: '#6b9acb', light: '#eaf5ff', cloth: '#e8f0fa', cloth2: '#b9cce2', horn: 1, ice: 1, mus: 0, ears: [0.34, 0.13], mood: 'grin', hair: '#ffffff', tuft: 1, ribbon: '#4a8ad0', fluff: 1 },
  dokkaebi: { dims: OGRE, v: OGV, cfg: ogreCfg, skin: '#d4503e', dark: '#98302c', light: '#f0906a', cloth: '#3d5f8c', cloth2: '#2a426a', horn: 2, mus: 0.9, ears: [0.3, 0.11], mood: 'under', hair: '#2c2230', topknot: 1, beard: 1, hide: 1, cuffs: '#6f7886', club: { len: 0.95, r0: 0.042, r1: 0.118, col: '#8a5a34', dark: '#5f3a20', spikes: 1, bands: '#6f7886' } },
  boss: { dims: { ...OGRE, shoulderW: 0.44, chestY: 0.28, shoulderY: 0.15, neckY: 0.15, upperArm: 0.35, foreArm: 0.36, headR: 0.245, thigh: 0.27, shin: 0.28, hipW: 0.17 }, v: { ...OGV, chest: [0.41, 0.28], belly: [0.31, 0.27, 0.05], arm: [0.17, 0.142, 0.1, 0.155, 0.105], fist: 0.125, neck: 0.15, leg: [0.16, 0.15, 0.105, 0.13, 0.09], foot: [0.125, 0.07, 0.32] }, cfg: { ...ogreCfg, stance: { ...ogreCfg.stance, spine: [0.32, 0, 0], head: [-0.34, 0, 0] } }, skin: '#7e2430', dark: '#451521', light: '#b8504a', cloth: '#2a2a3c', cloth2: '#1a1a28', horn: 3, mus: 1, ears: [0.34, 0.12], mood: 'roar', hair: '#17141f', mane: 1, hide: 1, cuffs: '#d8a83c', skulls: 1, warpaint: '#f0b84a', pelt: 1, club: { len: 1.15, r0: 0.05, r1: 0.155, col: '#4a3028', dark: '#2c1b1a', spikes: 1, bands: '#d8a83c', stud: '#f4ead0', spikeH: 0.9 } },
  yacha: { dims: { ...OGRE, thigh: 0.34, shin: 0.35, chestY: 0.24, shoulderW: 0.335, hipW: 0.125, headR: 0.225, neckY: 0.2, upperArm: 0.33, foreArm: 0.33 }, v: { ...OGV, hip: [0.18, 0.155], belly: [0.2, 0.165, 0.015], chest: [0.29, 0.195], neck: 0.095, arm: [0.108, 0.09, 0.066, 0.092, 0.062], fist: 0.085, leg: [0.12, 0.112, 0.078, 0.096, 0.064], foot: [0.092, 0.055, 0.26] }, cfg: { ...ogreCfg, stance: crouch(0.62, { spine: [0.24, 0, 0], armL: [-0.2, 0, 0.4], foreL: [-0.7, 0, 0], armR: [-0.42, 0, -0.38], foreR: [-1.7, 0, 0] }), waddle: 0.02 }, skin: '#3f62b8', dark: '#263a80', light: '#7f9ee0', cloth: '#a82c3a', cloth2: '#6a1826', horn: 2, back: 1, mus: 1, ears: [0.42, 0.1], mood: 'fang', hair: '#ff5a2a', flame: 1, third: 1, cuffs: '#f0c040', scarf: '#ffc85a', club: { len: 0.98, r0: 0.036, r1: 0.1, col: '#5a4a6a', dark: '#382c4a', spikes: 1, bands: '#f0c040', stud: '#ffe9a0', spikeH: 0.8 } },
};

export function buildFolk(look, kind) {
  const T = FOLK[kind], v = T.v, d = base(T.dims), R = d.headR, yH = d.hipY, yW = yH + d.spineY, yC = yW + d.chestY, ySh = yC + d.shoulderY, yN = yC + d.neckY, L = { yH, yW, yC, ySh, yN }, big = T.mus > 0.5, hy = yN + R * 0.82, hz = 0.03, h = (x, y, z) => [x * R, hy + y * R, hz + z * R];
  const at = (n, p) => p, rel = (p) => [p[0], p[1] - yN, p[2]];                                    // head 본 기준
  const earP = (sx) => rel(h(sx * 0.93, 0.08, -0.08)), extra = [['eyes', 'head', ...rel(h(0, 0.08, 0.8))], ['earL', 'head', ...earP(1)], ['earR', 'head', ...earP(-1)], ['flap', 'hips', 0, d.spineY - 0.03, v.belly[1] * 0.95 + v.belly[2] + 0.012], ['flapB', 'hips', 0, d.spineY - 0.03, -v.hip[1] * 1.05]]; void at;
  const swing = (name, rest, max = 1, o = {}) => ({ name, rest, grav: 1, hold: 0.5, drag: 0.08, k: 60, damp: 6, max, ...o });
  const dangles = [swing('earL', [1, 0.35, -0.25], 0.5, { grav: 0.25, hold: 1.2, drag: 0.05, k: 90, damp: 7 }), swing('earR', [-1, 0.35, -0.25], 0.5, { grav: 0.25, hold: 1.2, drag: 0.05, k: 90, damp: 7 }), swing('flap', [0, -1, 0.12], 1.1, { limit: (q) => { if (q.z < 0.05) q.z = 0.05; } }), swing('flapB', [0, -1, -0.12], 1.1, { limit: (q) => { if (q.z > -0.05) q.z = -0.05; } })];
  if (T.mane) { extra.push(['maneA', 'head', ...rel(h(0, 0.25, -0.85))], ['maneB', 'maneA', 0, -0.27, -0.09], ['maneC', 'maneB', 0, -0.27, -0.03]); for (const n of ['maneA', 'maneB', 'maneC']) dangles.push(swing(n, n === 'maneA' ? [0, -1, -0.3] : [0, -1, -0.1], n === 'maneA' ? 1 : 0.8, { hold: n === 'maneA' ? 0.7 : 0.3, drag: 0.1, k: 50, limit: (q) => { if (q.z > -0.02) q.z = -0.02; } })); }
  if (T.tuft || T.topknot || T.flame) { extra.push(['tuft', 'head', ...rel(h(0, 0.92, -0.32))]); dangles.push(swing('tuft', T.tuft ? [0, 0.5, -0.86] : [0, 0.9, -0.4], 0.7, { grav: 0.3, hold: 1.1, drag: 0.07, k: 80 })); }
  if (T.scarf) { for (const s of ['L', 'R']) { const k = s === 'L' ? 1 : -1; extra.push(['scarf' + s + '1', 'chest', k * 0.3, 0.12, -0.2], ['scarf' + s + '2', 'scarf' + s + '1', k * 0.1, -0.26, -0.12]); dangles.push(swing('scarf' + s + '1', [k * 0.3, -0.75, -0.6], 1, { drag: 0.12, k: 40 }), swing('scarf' + s + '2', [k * 0.1, -0.8, -0.6], 1, { drag: 0.14, k: 36 })); } }
  const rig = makeRig(rigDef(d, extra)), B = new Builder(rig), G = new Builder(rig), c = { d, L, rig };
  const F = new Flesh(rig, { sym: false, k: 0.05, ao: 0.42, aoR: big ? 0.08 : 0.05 }), hands = T.fluff ? ['claw', 'claw'] : [big ? 'claw' : 'claw', 'fist'];
  man(F, c, v, { mus: T.mus, hands, k: big ? 0.09 : 0.06 });
  // ---- 머리
  const jw = T.mood === 'roar' ? 1.12 : big ? 1.0 : 0.9, un = T.mood === 'under' || T.mood === 'roar';
  F.ball(h(0, 0.12, -0.08), [R * 0.98, R * 0.94, R * 0.96], { bone: 'head', k: 0.04 });
  F.ball(h(0, -0.42, 0.16), [R * 0.72 * jw, R * 0.5, R * 0.68], { bone: 'head', k: 0.06 }); F.ball(h(0.5, -0.2, 0.42), [R * 0.36, R * 0.32, R * 0.36], { bone: 'head', both: 1, k: 0.05 });
  if (un) { F.ball(h(0, -0.68, 0.36), [R * 0.56 * jw, R * 0.26, R * 0.5], { bone: 'head', k: 0.04 }); }
  F.limb(h(0.1, 0.27, 0.78), h(0.6, 0.38, 0.52), R * (big ? 0.17 : 0.11), R * (big ? 0.14 : 0.1), { bone: 'head', both: 1, k: 0.03 });
  F.limb(h(0, 0.2, 0.84), h(0, -0.06, 0.98), R * 0.09, R * (big ? 0.17 : 0.13), { bone: 'head', k: 0.03 }); F.ball(h(big ? 0.17 : 0.12, -0.1, 0.92), R * (big ? 0.12 : 0.08), { bone: 'head', both: 1, k: 0.015 });
  const MW = { grin: [0.5, 0.14, -0.42], laugh: [0.52, 0.24, -0.46], under: [0.46, 0.1, -0.46], roar: [0.6, 0.24, -0.48], fang: [0.46, 0.13, -0.46] }[T.mood], mz = un ? 0.98 : 0.84;
  const smile = T.mood === 'under' || T.mood === 'roar' ? -0.16 : 0.3, mouth = (x, y, z) => { const a = x / R, u = (y - hy) / R, w = (z - hz) / R; return w < 0.3 ? 1 : Math.max(Math.abs(a) / MW[0] - 1, 0) * 0.6 + Math.hypot(a / MW[0], (u - MW[2] - smile * a * a * 1.6) / MW[1]) - 1; };
  for (const [x, t] of [[0, 0], [0.5, 0.25], [-0.5, 0.25]]) F.ball(h(x * MW[0], MW[2] + smile * t * MW[0] * MW[0] * 1.6, mz - 0.1 * t), [R * MW[0] * 0.62, R * MW[1] * 0.85, R * 0.2], { bone: 'head', k: 0.012, cut: 1 });
  F.ball(h(0.31, 0.1, 0.94), [R * 0.2, R * 0.15, R * 0.16], { bone: 'head', both: 1, k: 0.05, cut: 1 });
  // ---- 색
  F.paint((x, y, z, nx, ny, nz) => { const u = y > yN + 0.02; if (u) { const w = (z - hz) / R; return mixc(T.skin, T.light, 0.32 * sm(0.35, 0.8, w) * sm(0.1, -0.3, (y - hy) / R)); } const e = Math.abs(x) > d.shoulderW * 0.72 && y < ySh ? sm(ySh - d.upperArm, ySh - d.upperArm - d.foreArm, y) : y < yH - d.legDrop ? sm(yH - d.thigh * 0.8, d.ankle, y) : 0; return mixc(T.skin, T.dark, e * (big ? 0.7 : 0.45) + (nz < -0.2 && y > yW ? 0.25 : 0)); });
  if (!big) F.mark((x, y, z, nx, ny, nz) => (y > ySh || y < yH - 0.05 || nz < 0 ? 1 : Math.hypot(x / (v.belly[0] * 0.66), (y - yW - d.chestY * 0.2) / (d.chestY * 1.05 + d.spineY * 0.5)) - 1), T.light);
  else F.mark((x, y, z, nx, ny, nz) => (y > yC + 0.02 || y < yH || nz < 0.1 ? 1 : Math.hypot(x / (v.belly[0] * 0.6), (y - yW) / (d.chestY * 0.9)) - 1), mixc(T.skin, T.light, 0.6));
  if (big) F.mark((x, y, z) => { const u = (y - hy) / R, w = (z - hz) / R; return y < yN + R * 0.2 ? 1 : 0.5 + 0.86 * w - u + 0.05 * Math.sin(x / R * 14); }, T.flame ? '#d8401e' : T.hair);
  F.mark((x, y, z) => mouth(x, y, z), '#4a1220');
  F.mesh(B, { cell: big ? 0.044 : 0.03, fine: manFine(F, c, v, { head: R * 0.082, hand: v.fist * 0.27, foot: v.foot[0] * 0.3 }, { asym: 1 }) });
  const HF = F.part((n) => n === 'head'), TF = F.part((n) => n !== 'head' && !/^(arm|fore|hand)/.test(n)), X = (p, dd) => HF.hit(p, dd), nail = T.ice ? '#d8f0ff' : big ? '#3a2a2c' : '#5a4630';
  toeNails(B, c, v, nail); if (big) { handClaws(B, c, 1, v.fist, nail, v.fist * 0.6); }
  // ---- 이빨
  const tooth = (x, y, l, r, up, col = IV) => { const y0 = MW[2] + smile * x * x * 1.6 + y, z0 = mz - 0.06 - 0.3 * x * x; horned(B, 'head', [h(x, y0, z0), h(x * 1.02, y0 + (up ? l : -l) * 0.55, z0 + 0.04), h(x * 1.04, y0 + (up ? l : -l), z0 + 0.01)], R * r, col, { n: 3, seg: 6 }); };
  if (T.mood === 'grin') { tooth(0.24, 0.1, 0.2, 0.065, 0); tooth(-0.3, 0.1, 0.15, 0.055, 0); tooth(-0.12, -0.12, 0.13, 0.05, 1); }
  if (T.mood === 'laugh') { for (const x of [-0.33, -0.11, 0.11]) tooth(x, 0.2, 0.15, 0.085, 0); tooth(0.33, 0.2, 0.17, 0.08, 0, '#ffd24a'); }
  if (T.mood === 'under') { for (const s of [1, -1]) { tooth(s * 0.36, -0.1, 0.42, 0.095, 1); for (const x of [0.08, 0.22]) tooth(s * x, 0.09, 0.12, 0.062, 0); } }
  if (T.mood === 'roar') { for (const s of [1, -1]) { tooth(s * 0.45, -0.18, 0.6, 0.115, 1); tooth(s * 0.34, 0.2, 0.26, 0.075, 0); for (const x of [0.08, 0.21]) { tooth(s * x, 0.22, 0.17, 0.06, 0); tooth(s * x * 1.1, -0.2, 0.15, 0.055, 1); } } }
  if (T.mood === 'fang') { for (const s of [1, -1]) { tooth(s * 0.33, 0.11, 0.44, 0.075, 0); tooth(s * 0.2, -0.11, 0.2, 0.05, 1); tooth(s * 0.1, 0.12, 0.11, 0.05, 0); } }
  // ---- 눈·눈썹·귀
  for (const s of [1, -1]) {
    const q = X(h(s * 0.26, 0.1, 0.3), [s * 0.12, 0.0, 1]), w = R * (big ? 0.19 : 0.23);
    eye(B, G, q.p.map((a, i) => a + q.n[i] * R * 0.03), [q.n[0] * 0.6 + s * 0.12, 0.06, 1], s, { bulge: big ? 1.7 : 1.35, w, up: w * (big ? 0.66 : 0.92), lo: w * (big ? 0.48 : 0.72), lw: R * 0.042, tilt: big ? 0.3 : 0.16, frown: big ? 1.0 : T.mood === 'laugh' ? 0.1 : 0.45, col: big ? '#fff2b8' : '#fffdf2', iris: look.eyes === '#ffffff' ? '#c8501e' : big ? look.eyes : T.ice ? '#ffb82a' : '#f0a31e', iris2: big ? 0 : '#ffd95a', irisR: w * (big ? 0.5 : 0.6), pupil: big ? 'slit' : 'round', line: big ? '#1c0f16' : '#2a2018' });
    const o = h(0, 0.3, 0.1); stroke(B, HF, big ? [[o, [s * 0.16, 0.12, 1]], [o, [s * 0.5, 0.26, 1]], [o, [s * 0.95, 0.52, 1]]] : [[o, [s * 0.2, 0.2, 1]], [o, [s * 0.48, 0.36, 1]], [o, [s * 0.8, 0.34, 1]]], R * (big ? 0.1 : 0.06), T.flame ? '#ff7a3a' : T.hair, { fat: 1, lift: 0.008, n: 6 });
    if (big) for (let i = 0; i < 3; i++) { const b = X(o, [s * (0.45 + i * 0.2), 0.3 + i * 0.1, 1]); lock(B, F, b, [s, 0.75, 0.1], { len: R * (0.3 + i * 0.06), w: R * 0.08, up: 0.5, col: T.flame ? '#ff7a3a' : T.hair, bone: 'head', sink: 0 }); }
    const [el, ew] = T.ears, eb = h(s * 0.9, 0.08, -0.06); ear(B, eb, [s, 0.42, -0.42], [s * 0.35, -0.1, 1], { h: el * R * 2.3, w: ew * R * 2.1, col: T.skin, tip: T.dark, tipAt: 0.55, inn: T.ice ? '#d6e8fa' : mixHex(T.skin, '#ffb0a0', 0.45), bone: 'ear' + (s > 0 ? 'L' : 'R'), lean: 0.1, cup: 0.7 });
    if (!big) { const b = X(h(0, -0.18, 0.2), [s * 0.78, -0.06, 1]); void b; stroke(B, HF, [[h(0, -0.18, 0.2), [s * 0.62, -0.04, 1]], [h(0, -0.18, 0.2), [s * 0.95, -0.04, 1]]], R * 0.07, T.ice ? '#7fb4ea' : '#f09a78', { fat: 1, n: 4, lift: 0.003 }); }
  }
  if (T.third) { const q = X(h(0, 0.45, 0.2), [0, 0.32, 1]); eye(B, G, q.p.map((a, i) => a + q.n[i] * 0.004), q.n, 1, { w: R * 0.13, up: R * 0.1, lo: R * 0.1, lw: R * 0.03, tilt: PI / 2 - 0.001, col: '#ffe9a0', iris: '#ff8a2a', irisR: R * 0.065, pupil: 'round', line: '#1c0f16', bulge: 2 }); }
  // ---- 뿔
  const hc = T.ice ? '#8fd4f4' : '#efe0ba', ht = T.ice ? '#f4fcff' : T.mood === 'roar' ? '#3a1a1c' : '#a8763e', hl = R * (T.short ? 0.5 : 1);
  const hornAt = (dir, pts, r, n = 7) => { const q = X(h(0, 0.2, 0), dir); horned(B, 'head', [q.p.map((a, i) => a - q.n[i] * R * 0.08), ...pts.map((p) => q.p.map((a, i) => a + p[i] * hl))], R * r, hc, { n, seg: 9, tip: ht, from: 0.35, pow: 0.62 }); ringAt(B, q, R * r * 1.12, T.cuffs && T.mood === 'roar' ? T.cuffs : T.dark); };
  if (T.horn === 1) hornAt([0.1, 0.9, 0.42], [[0.0, 0.42, 0.06], [0.05, 0.85, 0.3], [0.08, 0.95, 0.5]], 0.17);
  else for (const s of [1, -1]) hornAt([s * 0.62, 0.86, T.back ? 0.35 : 0.3], T.mood === 'roar' ? [[s * 0.62, 0.22, -0.02], [s * 0.92, 0.85, 0.1], [s * 0.6, 1.5, 0.42]] : T.back ? [[s * 0.22, 0.42, -0.25], [s * 0.42, 0.75, -0.8], [s * 0.42, 1.2, -1.2]] : [[s * 0.34, 0.4, 0], [s * 0.42, 0.85, 0.12], [s * 0.2, 1.2, 0.3]], T.mood === 'roar' ? 0.21 : 0.165, 9);
  if (T.horn === 3) hornAt([0, 0.7, 0.75], [[0, 0.22, 0.2], [0, 0.42, 0.52], [0, 0.72, 0.66]], 0.12);
  // ---- 머리카락
  const lk = (p, dd, dir, o) => { const q = X(p, dd); lock(B, F, q, dir, { bone: 'head', col: T.hair, tip: o.tip || mixHex(T.hair, '#ffffff', 0.12), ...o }); };
  if (T.tuft) { const q = h(0, 0.95, -0.3); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU, n = [Math.cos(a), Math.sin(a) * 0.6, Math.sin(a) * 0.4]; lock(B, F, { p: q.map((b, j) => b + n[j] * R * 0.05), n }, [n[0] * 0.25, 0.55 + n[1] * 0.2, -0.86], { len: R * (0.95 - (i % 2) * 0.25), w: R * 0.17, th: R * 0.1, up: 0.1, bend: [0, -0.55, 0.1], col: T.hair, tip: mixHex(T.hair, '#ffffff', 0.25), bone: 'tuft', sink: 0 }); } B.orb(R * 0.16, T.ribbon, { bone: 'tuft', pos: [0, 0.0, 0], scale: [1.15, 0.7, 1.15] }, 12, 8); for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2.6; lk(h(0, 0.35, -0.1), [Math.sin(a), 0.85, -Math.cos(a) * 0.55 + 0.1], [-Math.sin(a) * 0.8, 0.7, -0.4], { len: R * 0.42, w: R * 0.12, up: 0.12, bend: [0, 0, 0] }); } }
  if (T.topknot) { for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * (3.6 - r * 0.5), y = 0.15 + r * 0.32; lk(h(0, y - 0.1, -0.1), [Math.sin(a), 0.1 + r * 0.45, -Math.cos(a)], [-Math.sin(a) * 0.5, 0.95, 0.25], { len: R * 0.72, w: R * 0.24, up: 0.16, bend: [0, 0, 0] }); } const q = h(0, 0.95, -0.3); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, n = [Math.cos(a), 0.1, Math.sin(a)]; lock(B, F, { p: q.map((b, j) => b + n[j] * R * 0.07), n }, [n[0] * 0.3, 1, n[2] * 0.3 - 0.25], { len: R * 0.62, w: R * 0.17, th: R * 0.1, up: 0.05, bend: [n[0] * 0.5, -0.3, n[2] * 0.5 - 0.3], col: T.hair, bone: 'tuft', sink: 0 }); } B.orb(R * 0.17, '#e0503a', { bone: 'tuft', pos: [0, 0.01, 0], scale: [1.2, 0.6, 1.2] }, 12, 8); }
  if (T.beard) for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2.7; lk(h(0, -0.55 + r * 0.05, 0.05), [Math.sin(a), -0.45 + r * 0.45 * Math.abs(Math.sin(a)), Math.cos(a)], [Math.sin(a) * 0.5, -1, 0.12], { len: R * (0.42 - Math.abs(a) * 0.08), w: R * 0.13, up: 0.25, bend: [0, 0, 0.1] }); }
  if (T.flame) { const cs = [['#ff4a22', '#ff9a3a'], ['#ff6a2a', '#ffd25a'], ['#e03a24', '#ff7a2a']]; for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * (3.9 - r * 0.5), e = 0.05 + r * 0.42, k = 1.0 + 0.3 * Math.sin(i * 2.3 + r), cc = cs[(i + r) % 3]; const q = X(h(0, 0.12, -0.1), [Math.sin(a), e, -Math.cos(a) * (r > 2 ? 0.45 : 1)]); lock(B, F, q, [Math.sin(a) * 0.75, 1.1, -Math.cos(a) * 0.45 - 0.12], { len: R * 1.15 * k, w: R * 0.24, th: R * 0.12, up: 0.5, bend: [-Math.sin(a) * 0.45, 0.35, 0], curl: 0.25 * Math.sin(i * 1.7), col: cc[0], tip: cc[1], bone: 'head', bone2: r > 1 ? 'tuft' : 'head' }); } }
  if (T.mane) {
    for (let r = 0; r < 4; r++) for (let i = 0; i < 11; i++) { const a = (i / 10 - 0.5) * (4.3 - r * 0.55), y = -0.25 + r * 0.32; lk(h(0, y * 0.7, -0.05), [Math.sin(a), y + 0.1, -Math.cos(a)], [Math.sin(a) * 0.95, -0.15 - 0.3 * Math.abs(Math.sin(i)), -Math.cos(a) * 0.8 - 0.15], { len: R * (0.95 + 0.25 * Math.sin(i * 1.9 + r)), w: R * 0.26, th: R * 0.12, up: 0.65, bend: [0, -0.75, 0], tip: '#3d3452' }); }
    const m = rig.world[rig.index.maneA]; for (let r = 0; r < 2; r++) for (let i = 0; i < 7; i++) { const x = (i - 3) / 3, len = 0.85 - Math.abs(x) * 0.28 - r * 0.1; B.sweep([0, 0.25, 0.5, 0.75, 1].map((t) => ({ p: [m.x + x * R * (0.72 + t * 0.5), m.y + 0.02 - len * t, m.z - 0.02 - r * 0.05 - 0.14 * Math.sin(t * 2.2) + 0.05 * x * x], rx: R * 0.24 * (t < 1 ? 1 - 0.55 * t * t : 0.05), rz: R * 0.11 * (1 - 0.7 * t), col: r ? '#17141f' : '#272235', w: t < 0.3 ? { maneA: 1 } : t < 0.65 ? { maneB: 1 } : { maneC: 1 } })), { seg: 7, ref: [0, 0.1, -1], capEnd: 'round' }); }
  }
  // ---- 허리 옷과 범 가죽
  { const top = yH + d.spineY * 0.62, len = d.thigh * (big ? 0.62 : 0.72) + d.spineY * 0.6 + d.legDrop, r0 = [lerp(v.hip[0], v.belly[0], 0.6) + 0.014, lerp(v.hip[1], v.belly[1], 0.6) + 0.016], r1 = [d.hipW + v.leg[0] + 0.05, Math.max(v.hip[1] * 1.2, v.leg[0] * 1.35) + 0.03];
    drape(B, { top, len, r0, r1, z0: v.belly[2] * 0.6, z1: 0, n: 48, m: 5, pleat: [T.fluff ? 0 : 12, 0.045], hem: ragged(big ? 13 : 11, len * (T.fluff ? 0.12 : 0.34), 3), col: (t, a) => (T.fluff ? (t > 0.72 ? '#ffffff' : T.cloth) : mixc(T.cloth, T.cloth2, sm(0.3, 1, t) * 0.8 + 0.2 * (Math.sin(a * 12) > 0.4 ? 1 : 0))), skin: skirtSkin(d, top, len) });
    if (T.cloth2 && kind === 'imp') for (let i = 0; i < 13; i++) { const a = (i / 13) * TAU; lock(B, F, { p: [Math.cos(a) * r0[0], top - 0.02, Math.sin(a) * r0[1] + v.belly[2] * 0.6], n: [Math.cos(a), 0, Math.sin(a)] }, [Math.cos(a) * 0.25, -1, Math.sin(a) * 0.25], { len: 0.15 + 0.03 * (i % 3), w: 0.045, th: 0.008, up: 0.12, col: i % 2 ? '#7fa03a' : '#5f8030', tip: '#a8c04a', bone: 'hips', sink: 0 }); }
    if (T.hide) { flap(B, 'flap', v.belly[0] * 0.56, d.thigh * 0.95, 1, tigerHide, { round: 1 }); flap(B, 'flapB', v.hip[0] * 0.7, d.thigh * 0.95, -1, tigerHide, { round: 1 }); } else if (T.flame) { for (const [n, s] of [['flap', 1], ['flapB', -1]]) flap(B, n, v.hip[0] * 0.55, d.thigh * 1.25, s, (u, t) => (Math.abs(u) > 0.72 || t > 0.9 ? '#f0c040' : t > 0.7 && t < 0.76 ? '#f0c040' : '#7a1c2c'), { wave: 1, vee: 1 }); } else for (const [n, s] of [['flap', 1], ['flapB', -1]]) flap(B, n, v.hip[0] * 0.5, d.thigh * 0.8, s, (u, t) => (t > 0.8 ? T.ribbon : mixHex(T.cloth, '#ffffff', 0.1)), { wave: 1, zig: 1 });
    // 새끼줄 허리띠
    const bc = T.flame || T.coins ? '#f0c040' : T.fluff ? '#4a8ad0' : '#dcc088', n = 26; for (let i = 0; i < n; i++) { const a = (i / n) * TAU, rr = big ? 0.026 : 0.019; B.orb(rr, bc, { bone: 'hips', pos: [Math.cos(a) * (r0[0] + 0.012), top - yH - 0.012, Math.sin(a) * (r0[1] + 0.012) + v.belly[2] * 0.6], rot: [0, -a, 0.5], scale: [0.85, 0.75, 1.75] }, 7, 5); }
    B.orb(big ? 0.052 : 0.036, bc, { bone: 'hips', pos: [0, top - yH - 0.01, r0[1] + v.belly[2] * 0.6 + 0.03], scale: [1.3, 0.9, 0.8] }, 12, 8); }
  if (T.cuffs) for (const s of [1, -1]) { const n = s > 0 ? 'L' : 'R', x = s * d.shoulderW, yw = ySh - d.upperArm - d.foreArm; ring(B, [x, yw + 0.075, 0], v.arm[4] * 1.02, v.arm[4] * 1.02, 0.045, 0.016, T.cuffs, { ['fore' + n]: 1 }); ring(B, [s * d.hipW, d.ankle + 0.075, -0.004], v.leg[4] * 1.04, v.leg[4] * 1.04, 0.032, 0.015, T.cuffs, { ['shin' + n]: 1 }); if (T.flame) ring(B, [x, ySh - d.upperArm * 0.42, 0], v.arm[1] * 1.02, v.arm[1] * 1.04, 0.022, 0.014, T.cuffs, { ['arm' + n]: 1 }); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; if (T.mood === 'roar') horned(B, 'fore' + n, [[x + Math.cos(a) * v.arm[4] * 1.05, yw + 0.075, Math.sin(a) * v.arm[4] * 1.05], [x + Math.cos(a) * v.arm[4] * 1.35, yw + 0.08, Math.sin(a) * v.arm[4] * 1.35], [x + Math.cos(a) * v.arm[4] * 1.62, yw + 0.09, Math.sin(a) * v.arm[4] * 1.62]], 0.02, '#f4ead0', { n: 2, seg: 5, ref: [0, 1, 0] }); } }
  const neck = (n, y0, drop, rr, f) => { for (let i = 0; i < n; i++) { const t = i / (n - 1) - 0.5, a = t * 3.0, q = TF.hit([0, y0 - drop * Math.cos(a * 0.95), 0], [Math.sin(a), 0, Math.cos(a)]); f(q, i, rr); } }, chest = rig.world[rig.index.chest], loc = (p) => [p[0] - chest.x, p[1] - chest.y, p[2] - chest.z];
  if (T.coins) neck(13, ySh + 0.005, 0.07, 0.024, (q, i, r) => { B.orb(r, i % 2 ? '#ffd24a' : '#e8a82a', { bone: 'chest', pos: loc(q.p.map((a, j) => a + q.n[j] * 0.012)), scale: [1.1, 1.1, 0.5], rot: [0, Math.atan2(q.n[0], q.n[2]), 0] }, 12, 6); B.orb(r * 0.35, '#6a3a1a', { bone: 'chest', pos: loc(q.p.map((a, j) => a + q.n[j] * 0.022)), scale: [1, 1, 0.5], line: false }, 4, 3); });
  if (T.skulls) neck(11, yC + d.shoulderY * 0.8, 0.14, 0.05, (q, i, r) => { const k = i % 2 ? 0.62 : 1, p = q.p.map((a, j) => a + q.n[j] * r * 0.6 * k), yaw = Math.atan2(q.n[0], q.n[2]); B.orb(r * k, k < 1 ? '#c03a3a' : IV, { bone: 'chest', pos: loc(p), scale: [0.95, 1.05, 0.95] }, 12, 9); if (k === 1) { for (const s of [1, -1]) B.orb(r * 0.27, '#1c1218', { bone: 'chest', pos: loc([p[0] + Math.cos(yaw) * s * r * 0.38 + Math.sin(yaw) * r * 0.78, p[1] + r * 0.02, p[2] - Math.sin(yaw) * s * r * 0.38 + Math.cos(yaw) * r * 0.78]), line: false }, 7, 5); B.orb(r * 0.58, IV, { bone: 'chest', pos: loc([p[0] + Math.sin(yaw) * r * 0.25, p[1] - r * 0.75, p[2] + Math.cos(yaw) * r * 0.25]), scale: [1, 0.6, 0.9] }, 9, 6); } });
  if (T.pelt) for (const s of [1, -1]) { const x = s * d.shoulderW; for (let r = 0; r < 3; r++) for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + r * 0.4, y = ySh + v.arm[0] * (0.95 - r * 0.42), q = F.part((k) => k === (s > 0 ? 'armL' : 'armR')).hitOn(s > 0 ? 'armL' : 'armR', [x, ySh - 0.02, 0], [Math.cos(a) * (0.3 + r * 0.5), 1 - r * 0.42, Math.sin(a) * (0.3 + r * 0.5)]); void y; lock(B, F, q, F._dir(rig.index[s > 0 ? 'armL' : 'armR'], [Math.cos(a) + s * 0.4, -0.7, Math.sin(a)]), { len: 0.2, w: 0.075, up: 0.3, bend: [0, -0.35, 0], col: i % 3 === 1 ? '#33211c' : '#e09a34', tip: i % 3 === 1 ? '#33211c' : '#ffdf9a', bone: s > 0 ? 'armL' : 'armR' }); } }
  if (T.warpaint) for (const s of [1, -1]) { for (const [y, l] of [[-0.02, 0.9], [-0.14, 0.72]]) stroke(B, HF, [[h(0, y, 0), [s * 0.45, -0.08, 1]], [h(0, y - 0.02, 0), [s * 1, 0.02, 1.0 - l * 0.4]], [h(0, y, 0), [s, 0.12, 0.2]]], R * 0.06, T.warpaint, { n: 6 }); stroke(B, F, [[[s * d.shoulderW, ySh - d.upperArm * 0.5, 0], [s * 0.4, 0, 1]], [[s * d.shoulderW, ySh - d.upperArm * 0.6, 0], [s, 0, 0.5]], [[s * d.shoulderW, ySh - d.upperArm * 0.5, 0], [s, 0, -0.5]]], 0.024, T.warpaint, { n: 6, on: s > 0 ? 'armL' : 'armR' }); }
  if (T.scarf) { const S = '#ffd98a'; for (const s of [1, -1]) { const n = s > 0 ? 'L' : 'R', a = rig.world[rig.index['scarf' + n + '1']], b = rig.world[rig.index['scarf' + n + '2']]; const pts = [[s * v.neck * 1.2, ySh + 0.1, 0.07, 'chest'], [s * v.neck * 2.1, ySh + 0.12, -0.08, 'chest'], [a.x, a.y, a.z, 'scarf' + n + '1'], [lerp(a.x, b.x, 0.5), lerp(a.y, b.y, 0.5), lerp(a.z, b.z, 0.5) - 0.02, 'scarf' + n + '1'], [b.x, b.y, b.z, 'scarf' + n + '2'], [b.x + s * 0.02, b.y - 0.22, b.z - 0.16, 'scarf' + n + '2'], [b.x + s * 0.1, b.y - 0.42, b.z - 0.22, 'scarf' + n + '2']]; B.sweep(pts.map((p, i) => ({ p: p.slice(0, 3), rx: [0.05, 0.06, 0.08, 0.09, 0.095, 0.085, 0.02][i], rz: 0.012, col: i > 4 ? '#ff9a4a' : i % 2 ? S : T.scarf, w: { [p[3]]: 1 } })), { seg: 8, ref: [s * 0.6, 0.5, -1], capEnd: 'round', capStart: 'round' }); } ring(B, [0, ySh + 0.075, 0.0], v.neck * 1.35, v.neck * 1.35, 0.035, 0.03, T.scarf, { chest: 1 }); }
  if (T.sack) { const y = ySh - 0.12, z = -v.chest[1] - 0.12, S = new Flesh(rig, { sym: false, k: 0.05 }); S.ball([0.02, y, z], [0.19, 0.2, 0.16], { bone: 'chest' }); S.ball([0.06, y + 0.2, z + 0.03], [0.05, 0.05, 0.05], { bone: 'chest', k: 0.06 }); S.ball([0.07, y + 0.28, z + 0.03], [0.085, 0.035, 0.075], { bone: 'chest', k: 0.02 }); S.paint((x, yy) => mixc('#c8a878', '#9a7a50', sm(y + 0.05, y - 0.2, yy))); S.mark((x, yy) => Math.abs(yy - y - 0.215) - 0.018, '#b8322a'); S.mark((x, yy, zz) => Math.max(Math.abs(x + 0.06) - 0.05, Math.abs(yy - y + 0.03) - 0.05, zz - z), '#7a9a5a'); S.mesh(B, { cell: 0.03 }); for (const [x, a] of [[0.05, 0.3], [0.1, -0.4], [0.0, 0.8]]) B.orb(0.035, '#ffd24a', { bone: 'chest', pos: loc([x, y + 0.31, z + 0.03 + x * 0.3]), scale: [1, 1, 0.35], rot: [a, a, 0] }, 12, 6); B.sweep([[0.09, ySh + 0.08, z + 0.04], [0.13, ySh + 0.06, -0.03], [0.08, ySh - 0.05, v.chest[1] * 0.98], [-0.08, yC - 0.03, v.chest[1] * 1.12], [-0.17, yC - 0.08, 0.02]].map((p) => ({ p, rx: 0.02, rz: 0.01, col: '#8a5a34' })), { seg: 6, bone: null, ref: [0, 0, 1], skin: () => ({ chest: 1 }) }); }
  if (T.fluff) { for (let r = 0; r < 2; r++) for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU + r * 0.2, q = TF.hit([0, ySh - 0.01 - r * 0.045, 0], [Math.cos(a), 0.3 - r * 0.3, Math.sin(a)]); lock(B, F, q, [Math.cos(a), -0.35, Math.sin(a)], { len: 0.105, w: 0.045, up: 0.7, bend: [0, -0.5, 0], col: '#ffffff', tip: '#d4e4f6', bone: 'chest' }); } for (const s of [1, -1]) { const n = s > 0 ? 'L' : 'R', x = s * d.shoulderW, y = ySh - d.upperArm - d.foreArm + 0.05; for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; const fb = rig.index['fore' + n]; lock(B, F, { p: F._to(fb, [x + Math.cos(a) * v.arm[4], y, Math.sin(a) * v.arm[4]]), n: F._dir(fb, [Math.cos(a), 0, Math.sin(a)]) }, F._dir(fb, [Math.cos(a) * 0.5, -1, Math.sin(a) * 0.5]), { len: 0.07, w: 0.03, up: 0.7, col: '#ffffff', tip: '#d4e4f6', bone: 'fore' + n }); } B.orb(0.088, '#ffffff', { bone: 'hand' + n, pos: [-s * 0.03, -v.fist * 1.9, v.fist * 0.7] }, 16, 12); } }
  if (T.club && look.weapon) club(B, { ...T.club, y: -v.fist * 1.15 });
  const geometry = B.build(); return { rig, dims: d, geometry, glowGeometry: G.build(), height: h(0, 1.05, 0)[1], dangles, cfg: T.cfg };
}

// ---------------------------------------------------------------- 사람 얼굴(병사·귀신·거인·석상): h(x, y, z) 는 머리 반지름 R 을 1 로 하는 좌표
export function face(F, h, R, o = {}) {
  const b = { bone: 'head' }, j = o.jaw ?? 1, g = o.gaunt ?? 0, n = o.nose ?? 1, br = o.brow ?? 1, m = [0, 0, 0]; void m;
  F.ball(h(0, 0.12, -0.08), [R * 0.93, R * 0.96, R * 0.98], { ...b, k: 0.05 }); F.ball(h(0, -0.42, 0.14), [R * 0.64 * j, R * 0.5, R * 0.64], { ...b, k: 0.06 }); F.ball(h(0, -0.78, 0.4), [R * 0.3 * j, R * 0.2, R * 0.28], { ...b, k: 0.05 });
  F.ball(h(0.48, -0.12, 0.5), [R * 0.27, R * 0.2, R * 0.3], { ...b, both: 1, k: 0.05 }); if (g) F.ball(h(0.66, -0.5, 0.62), R * 0.26 * g, { ...b, both: 1, k: 0.06, cut: 1 });
  F.limb(h(0.1, 0.26, 0.84), h(0.58, 0.32, 0.58), R * 0.1 * br, R * 0.09 * br, { ...b, both: 1, k: 0.03 }); F.limb(h(0, 0.2, 0.88), h(0, -0.16, 1.02), R * 0.065 * n, R * 0.115 * n, { ...b, k: 0.025 }); F.ball(h(0.1 * n, -0.2, 0.93), R * 0.07 * n, { ...b, both: 1, k: 0.012 });
  F.ball(h(0.32, 0.06, 1.0), [R * 0.21, R * 0.14, R * 0.17], { ...b, both: 1, k: 0.045, cut: 1 });
  if (o.mouth !== false) { F.ball(h(0, -0.5, 0.84), [R * 0.27, R * 0.12, R * 0.12], { ...b, k: 0.03 }); F.ball(h(0, -0.49, 0.97), [R * (o.mw ?? 0.26), R * (o.mh ?? 0.035), R * 0.14], { ...b, k: 0.012, cut: 1 }); }
}
export function eyesOn(B, G, HF, h, R, o) { for (const s of [1, -1]) { const q = HF.hit(h(s * (o.x ?? 0.29), o.y ?? 0.07, 0.25), [s * 0.14, 0, 1]), w = R * (o.w ?? 0.19); eye(B, G, q.p.map((a, i) => a + q.n[i] * R * 0.028), [q.n[0] * 0.6 + s * 0.1, o.ny ?? 0.04, 1], s, { bulge: 1.8, up: w * 0.6, lo: w * 0.45, lw: R * 0.04, tilt: 0.25, frown: 0.7, line: '#141a2c', bone: 'eyes' in HF.rig.index ? 'eyes' : 'head', ...o, irisR: (o.irisR ?? 0.62) * w, w }); } }
// 뼈대 한 벌: 치수 → 리그·빌더·머리 좌표
export function kit(dims, extra, dangles, hk = 0.86, hz = 0.01) {
  const d = base(dims), R = d.headR, yH = d.hipY, yW = yH + d.spineY, yC = yW + d.chestY, ySh = yC + d.shoulderY, yN = yC + d.neckY, L = { yH, yW, yC, ySh, yN }, hy = yN + R * hk;
  const h = (x, y, z) => [x * R, hy + y * R, hz + z * R], rel = (p) => [p[0], p[1] - yN, p[2]], ex = typeof extra === 'function' ? extra({ d, L, R, h, rel }) : extra || [];
  const rig = makeRig(rigDef(d, ex)), B = new Builder(rig), G = new Builder(rig), at = (bone, p) => { const w = rig.world[rig.index[bone]]; return [p[0] - w.x, p[1] - w.y, p[2] - w.z]; };
  return { d, R, L, h, rel, rig, B, G, at, hy, c: { d, L, rig }, dangles: typeof dangles === 'function' ? dangles({ d, R }) : dangles || [] };
}
export const isHead = (n) => n === 'head', isTrunk = (n) => n !== 'head' && !/^(arm|fore|hand|leg|shin|foot)/.test(n);
// 목둘레 털: 둥근 바탕 위에 짧은 털 뭉치를 촘촘히 겹친다
export function ruff(B, F, o) {
  const { y, rx, rz, z = 0, r, col, tip = col, bone = 'chest', from = 0, to = TAU } = o, n = o.n || 22, rows = o.rows || 3, len = o.len || r * 1.5, w0 = B.rig.world[B.rig.index[bone]], M = 28, full = to - from > 6.2;
  B.sweep(Array.from({ length: M + 1 }, (_, i) => { const a = from + ((to - from) * i) / M, dip = (o.dip || 0) * Math.max(0, Math.sin(a)); return { p: [Math.cos(a) * rx, y - dip, z + Math.sin(a) * rz], r: r * (full ? 1 : Math.pow(Math.max(0.02, Math.sin((i / M) * Math.PI)), 0.3)), col, w: { [bone]: 1 } }; }), { seg: 9, ref: [0, 1, 0] }); void w0;
  for (let k = 0; k < rows; k++) for (let i = 0; i < n; i++) { const a = from + ((to - from) * (i + (k % 2) * 0.5 + 0.25)) / n, e = 0.75 - k * (1.5 / Math.max(1, rows - 1 || 1)) * 0.8, c = Math.cos(a), s = Math.sin(a), nn = [c * Math.cos(e), Math.sin(e), s * Math.cos(e)], dip = (o.dip || 0) * Math.max(0, s), jit = 0.85 + 0.3 * Math.abs(Math.sin(i * 7.3 + k * 2.1));
    lock(B, F, { p: [c * (rx + r * 0.75 * Math.cos(e)), y - dip + r * 0.75 * Math.sin(e), z + s * (rz + r * 0.75 * Math.cos(e))], n: nn }, [c * 0.5, -1, s * 0.5], { len: len * jit, w: o.w || r * 0.62, up: 0.55, bend: [0, -0.35, 0], col, tip, bone, line: false }); }
}
function ringAt(B, q, r, col) { const n = V3(q.n), u = new THREE.Vector3(Math.abs(n.y) > 0.8 ? 1 : 0, Math.abs(n.y) > 0.8 ? 0 : 1, 0).cross(n).normalize(), w = n.clone().cross(u); const pts = []; for (let i = 0; i <= 14; i++) { const a = (i / 14) * TAU; pts.push({ p: [q.p[0] + (u.x * Math.cos(a) + w.x * Math.sin(a)) * r, q.p[1] + (u.y * Math.cos(a) + w.y * Math.sin(a)) * r, q.p[2] + (u.z * Math.cos(a) + w.z * Math.sin(a)) * r], r: r * 0.24, col, w: { head: 1 } }); } B.sweep(pts, { seg: 5, ref: q.n }); }
export function mixHex(a, b, t) { return '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString(); }
export function rigDef(d, extra = []) {
  return [
    ['root', null, 0, 0, 0], ['hips', 'root', 0, d.hipY, 0], ['spine', 'hips', 0, d.spineY, 0], ['chest', 'spine', 0, d.chestY, 0], ['head', 'chest', 0, d.neckY, 0],
    ...[['L', 1], ['R', -1]].flatMap(([n, s]) => [['arm' + n, 'chest', s * d.shoulderW, d.shoulderY, 0], ['fore' + n, 'arm' + n, 0, -d.upperArm, 0], ['hand' + n, 'fore' + n, 0, -d.foreArm, 0]]),
    ...[['L', 1], ['R', -1]].flatMap(([n, s]) => [['leg' + n, 'hips', s * d.hipW, -d.legDrop, 0], ['shin' + n, 'leg' + n, 0, -d.thigh, 0], ['foot' + n, 'shin' + n, 0, -(d.shin - d.ankle), 0]]), ...extra,
  ];
}

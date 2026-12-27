// 네발짐승의 겉모습: 몸통·목·다리·꼬리를 하나로 이어진 살갗으로 빚고, 머리와 아래턱, 귀, 눈, 털을 더한다.
//   sculpt(c)  c: { B, G, rig, H, s(치수), P(배색), K(머리 크기), kind, look, boss, tails, nSeg }
// 뼈대와 동작은 monster.js 가 맡는다. 좌표는 모두 바인드 자세의 모델 좌표다.
import * as THREE from 'three';
import { Flesh, lock, eye, stroke, sm, rgb } from './flesh.js';
import { oxen } from './miribeast.js';
import { LATE_SCULPT } from './latebeast.js';

const cl = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;
const mixc = (a, b, t) => [a, b, cl(t, 0, 1)];

// 귀: 앞으로 오목한 잎 모양. base 밑동 가운데, up 끝 쪽, o: { h, w, open 벌어진 쪽, col, inn, tip, cup, bone }
export function ear(B, base, up, open, o) {
  const U = new THREE.Vector3(...up).normalize(), F = new THREE.Vector3(...open).addScaledVector(U, -U.dot(new THREE.Vector3(...open))).normalize(), S = new THREE.Vector3().crossVectors(U, F), bi = B.rig.index[o.bone || 'head'], N = 5, M = 6;
  const shell = (inn) => {
    const pos = [], nor = [], col = [], si = [], sw = [], idx = [], a = rgb(inn ? o.inn : o.col), b = rgb(inn ? o.inn2 || o.inn : o.tip || o.col), t0 = o.tipAt ?? 0.62;
    for (let i = 0; i <= N; i++) {
      const v = i / N, wide = o.w * (o.round ? Math.sqrt(Math.max(0, 1 - Math.pow(v * 0.98, 2.6))) : Math.pow(1 - v, 0.72) * (1 + 0.55 * v)) * (inn ? 0.84 : 1) + 0.0015, k = cl((v - t0) / 0.12, 0, 1);
      for (let j = 0; j <= M; j++) {
        const u = (j / M) * 2 - 1, cup = (o.cup ?? 0.55) * o.w * (1 - v * 0.6), d = cup * (u * u) - cup * 0.5 + (inn ? o.w * 0.1 : 0) + (o.lean || 0) * v * v * o.h, y = v * o.h * (inn ? 0.93 : 1) + (inn ? 0.004 : 0);
        pos.push(base[0] + S.x * u * wide + U.x * y + F.x * d, base[1] + S.y * u * wide + U.y * y + F.y * d, base[2] + S.z * u * wide + U.z * y + F.z * d);
        const g = inn ? 1 : -1, nx = -u * 0.9 * (inn ? 1 : -1); nor.push((F.x + S.x * nx * g) * g, (F.y + S.y * nx * g) * g, (F.z + S.z * nx * g) * g);
        col.push(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k); si.push(bi, 0, 0, 0); sw.push(1, 0, 0, 0);
      }
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const p = i * (M + 1) + j, q = p + M + 1; if (inn) idx.push(p, p + 1, q + 1, p, q + 1, q); else idx.push(p, q + 1, p + 1, p, q, q + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); g.setIndex(idx); g.normalizeNormals(); B.add(g, null, inn ? { line: false } : {});
  };
  shell(false); shell(true);
}

// 이빨·발톱·뿔: 점들을 따라 휘는 뾰족한 뿔
export function spike(B, pts, r, col, o = {}) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n = o.n || 4, R = [];
  for (let i = 0; i <= n; i++) { const t = i / n, p = c.getPoint(t); R.push({ p: [p.x, p.y, p.z], rx: Math.max(r * (o.flat ?? 1) * Math.pow(1 - t, o.pow ?? 0.8), 0.0015), rz: Math.max(r * Math.pow(1 - t, o.pow ?? 0.8), 0.0015), col: o.tip ? '#' + new THREE.Color(col).lerp(new THREE.Color(o.tip), sm(o.from ?? 0.3, 1, t)).getHexString() : col, w: o.w }); }
  B.sweep(R, { seg: o.seg || 6, bone: o.bone && null, ref: o.ref || [0, 0, 1], capStart: null, capEnd: 'round', capLen: r * 0.1, capSeg: 1 });
}

const mv = (rig, bone, p) => { const w = rig.world[rig.index[bone]]; return [p[0] - w.x, p[1] - w.y, p[2] - w.z]; };
// 모델 좌표로 준 점을 본 하나에 붙여 뿔을 단다
export const horned = (B, bone, pts, r, col, o = {}) => spike(B, pts, r, col, { ...o, w: { [bone]: 1 } });

// ---------------------------------------------------------------- 네 다리와 꼬리(모든 짐승이 함께 쓴다)
export function legs(c, F, o) {
  const { rig, s } = c, W = (n) => { const w = rig.world[rig.index[n]]; return [w.x, w.y, w.z]; }, [r0, r1, r2] = s.legR;
  { // 앞다리
    const J = W('legFL'), K = W('shinFL'), A = W('pawFL');
    F.ball([J[0] * 0.92, J[1] + s.shoulder * 0.35, J[2] - 0.01], [s.shoulder * 0.62, s.shoulder * 1.5, s.shoulder * 0.98], { bone: 'legFL', both: 1, k: 0.09, rot: [0.18, 0, 0.1] });
    F.limb([J[0], J[1] - 0.02, J[2]], [K[0], K[1] + 0.01, K[2] - 0.008], r0, r1, { bone: 'legFL', both: 1, k: 0.06, sq: [1.12, 1, 0.9] });
    F.limb([K[0], K[1], K[2] - 0.008], [A[0], A[1] + 0.03, A[2]], r1 * 0.96, r2 * 0.94, { bone: 'shinFL', both: 1, k: 0.03 });
    F.ball([K[0], K[1] + 0.035, K[2] - r1 * 0.75], r1 * 0.55, { bone: 'legFL', both: 1, k: 0.04 });
    F.ball([A[0], A[1] + 0.045, A[2] + 0.004], r2 * 1.12, { bone: 'shinFL', both: 1, k: 0.02 });
  }
  { // 뒷다리: 무릎은 앞으로, 뒤꿈치는 뒤로
    const J = W('legBL'), K = W('shinBL'), A = W('pawBL'), L = K[1] - A[1], hk = o.hock ?? 0.075;
    F.ball([J[0] * 0.86, J[1] + s.haunch * 0.05, J[2] + 0.015], [s.haunch * 0.66, s.haunch * 1.35, s.haunch * 1.08], { bone: 'legBL', both: 1, k: 0.09, rot: [-0.3, 0, 0.08] });
    F.limb([J[0], J[1] - 0.05, J[2] + 0.02], [K[0], K[1] + 0.01, K[2] + 0.035], r0 * 1.18, r1 * 1.05, { bone: 'legBL', both: 1, k: 0.07, sq: [1.15, 1, 0.85] });
    F.limb([K[0], K[1], K[2] + 0.034], [K[0], A[1] + L * 0.46, K[2] - hk * 0.8], r1 * 1.02, r2 * 0.92, { bone: 'shinBL', both: 1, k: 0.035 });
    F.limb([K[0], A[1] + L * 0.46, K[2] - hk * 0.8], [A[0], A[1] + 0.03, A[2] - 0.012], r2 * 0.92, r2 * 0.92, { bone: 'shinBL', both: 1, k: 0.02 });
    F.ball([K[0], A[1] + L * 0.5, K[2] - hk], r2 * 0.62, { bone: 'shinBL', both: 1, k: 0.02 });
  }
  const [pw, ph, pl] = s.paw;
  for (const e of ['F', 'B']) {
    const A = W('paw' + e + 'L'), g = A[1] - s.pawH, bone = 'paw' + e + 'L';
    if (o.hoof) { F.limb([A[0], A[1] + 0.02, A[2]], [A[0], g + ph * 0.7, A[2] + pl * 0.2], r2, pw, { bone, both: 1, k: 0.015 }); F.slab([A[0], g + ph * 0.42, A[2] + pl * 0.28], [pw * 1.02, ph * 0.42, pl * 0.62], ph * 0.2, { bone, both: 1, k: 0.012 }); continue; }
    F.ball([A[0], g + ph * 0.95, A[2] + pl * 0.1], [pw * 0.92, ph * 1.05, pl * 0.62], { bone, both: 1, k: 0.03 });
    F.limb([A[0], A[1] + 0.02, A[2]], [A[0], g + ph, A[2] + pl * 0.05], r2 * 0.98, pw * 0.72, { bone, both: 1, k: 0.03 });
    for (const [tx, tz] of [[-0.74, 0.5], [-0.26, 0.68], [0.26, 0.68], [0.74, 0.5]]) F.ball([A[0] + tx * pw, g + ph * 0.62, A[2] + pl * tz], [pw * 0.3, ph * 0.64, pl * 0.26], { bone, both: 1, k: 0.012 });
  }
}
// 발톱(모델 좌표의 발마다)
function claws(c, col, len, r, Bd = c.B) {
  const { rig, s } = c, [pw, ph, pl] = s.paw;
  for (const n of ['FL', 'FR', 'BL', 'BR']) { const A = rig.world[rig.index['paw' + n]], g = A.y - s.pawH; for (const [tx, tz] of [[-0.74, 0.7], [-0.26, 0.88], [0.26, 0.88], [0.74, 0.7]]) horned(Bd, 'paw' + n, [[A.x + tx * pw, g + ph * 0.72, A.z + pl * tz], [A.x + tx * pw * 1.03, g + ph * 0.66, A.z + pl * tz + len * 0.6], [A.x + tx * pw * 1.05, g + 0.006, A.z + pl * tz + len]], r, col, { n: 3, seg: 5 }); }
}
// 꼬리: 하나씩 따로 빚어 서로 붙지 않게 한다. rAt(t) 굵기, 끝은 뾰족하게 모인다
export function tails(c, rAt, o = {}) {
  const { B, rig, H, P } = c, N = c.nSeg;
  c.tails.forEach((t, ti) => {
    const F = new Flesh(rig, { sym: false, ao: 0.2, k: 0.03, soft: 0.05 }), pts = [t.base, ...t.pts].map((p) => new THREE.Vector3(p[0], p[1] + H, p[2])), cv = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5), n = o.n || 9, at = (u) => { const p = cv.getPoint(u); return [p.x, p.y, p.z]; };
    for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; F.limb(at(a), at(b), rAt(a), rAt(b), { bone: 'tail' + t.chain + (Math.min(N - 1, Math.floor(((a + b) / 2) * N)) + 1), k: 0.025 }); }
    const near = (x, y, z) => { let lo = 1e9, u = 0; for (let i = 0; i <= 24; i++) { const p = cv.getPoint(i / 24), d = (p.x - x) ** 2 + (p.y - y) ** 2 + (p.z - z) ** 2; if (d < lo) { lo = d; u = i / 24; } } return u; };
    F.paint((x, y, z, nx, ny, nz) => o.paint(near(x, y, z), nx, ny, nz, ti)); for (const m of o.marks || []) F.mark((x, y, z) => m[0](near(x, y, z), x, y, z, ti), m[1]);
    F.mesh(B, { cell: o.cell || 0.04 });
    const tan = new THREE.Vector3(), sd = new THREE.Vector3(), up = new THREE.Vector3(), tr = o.r;
    (o.locks || []).forEach(([u, a, len, w, lift]) => {
      cv.getTangent(Math.min(u, 0.999), tan); sd.crossVectors(tan, up.set(0.3, 1, 0.1)).normalize(); up.crossVectors(sd, tan).normalize(); const nn = sd.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)), p = cv.getPoint(u), rr = rAt(u) * 0.86, k = Math.min(N, Math.floor(u * N) + 1);
      lock(B, F, { p: [p.x + nn.x * rr, p.y + nn.y * rr, p.z + nn.z * rr], n: [nn.x, nn.y, nn.z] }, [tan.x, tan.y, tan.z], { len: len * tr, w: w * tr, th: w * tr * 0.5, up: lift ?? 0.1, bend: [-nn.x * 0.3, -nn.y * 0.3, -nn.z * 0.3], col: o.lockCol(u, ti), tip: o.lockCol(Math.min(1, u + 0.12), ti), bone: 'tail' + t.chain + k, sink: 0.01 });
    });
  });
}

// ---------------------------------------------------------------- 개과: 늑대·여우·불개·서리늑대·마을 개
function canine(c) {
  const { B, G, rig, H, s, P, K, look, boss, kind } = c, fox = kind === 'fox', D = c.det;
  const F = new Flesh(rig, { k: 0.07 }), hd = rig.world[rig.index.head], h = (x, y, z) => [hd.x + x * K, hd.y + y * K, hd.z + z * K], m = s.mass ?? 1, bz = s.zB, fz = s.zF, bw = s.sw / 0.14;
  // 몸통: 깊은 가슴, 잘록한 허리, 둥근 엉덩이
  F.ball([0, H + 0.03, bz + 0.0], [0.135 * bw, 0.165 * bw, 0.2 * bw], { bone: 'body' });
  F.limb([0, H + 0.045, bz + 0.08], [0, H + 0.035, 0.02], 0.142 * bw, 0.146 * bw, { bone: 'body', k: 0.09, sq: [1.12, 0.96, 1] });
  F.ball([0, H - 0.015, fz * 0.58], [0.168 * bw * m, 0.232 * bw * m, 0.285 * bw], { bone: 'chest', k: 0.1 });
  F.ball([0, H - 0.045, fz + 0.08], [0.115 * bw * m, 0.175 * bw * m, 0.13 * bw], { bone: 'chest', k: 0.08 });
  F.ball([0, H + 0.15 * bw, fz * 0.85], [0.075 * bw, 0.085 * bw, 0.2 * bw], { bone: 'chest', k: 0.09 });
  legs(c, F, { hock: fox ? 0.07 : 0.08 });
  const nr = (fox ? 0.098 : 0.128) * m;
  F.limb([0, H + 0.045, fz + 0.03], [0, hd.y - 0.03, hd.z - 0.1], nr * 1.32, nr, { bone: 'neck', k: 0.1, sq: [1.1, 1, 1] });
  // 머리
  F.ball(h(0, 0.045, 0.02), [0.108 * K, 0.098 * K, 0.125 * K], { bone: 'head', k: 0.05 });
  F.ball(h(0.062, 0.0, 0.035), [0.058 * K, 0.066 * K, 0.075 * K], { bone: 'head', both: 1, k: 0.05 });
  const ml = fox ? 0.3 : 0.29, mw = fox ? 0.052 : 0.066;
  F.limb(h(0, 0.022, 0.1), h(0, -0.004, ml), mw * K, (fox ? 0.026 : 0.04) * K, { bone: 'head', k: 0.055 * K, sq: [1, 1.12, 1] });
  F.ball(h(0, 0.052, 0.115), [0.04 * K, 0.032 * K, 0.07 * K], { bone: 'head', k: 0.05 });
  F.ball(h(0.05, 0.09, 0.1), [0.036 * K, 0.016 * K, 0.04 * K], { bone: 'head', both: 1, k: 0.02, rot: [0.3, 0.4, 0.34] });
  F.ball(h(0.075, 0.042, 0.15), 0.028 * K, { bone: 'head', both: 1, k: 0.05, cut: 1 });
  F.ball(h(0.031, -0.004, ml - 0.05), [0.023 * K, 0.026 * K, 0.05 * K], { bone: 'head', both: 1, k: 0.02 });
  F.ball(h(0, 0.01, ml + 0.028), [0.023 * K, 0.019 * K, 0.017 * K], { bone: 'head', k: 0.012 });
  // 배색
  const base = P.body, back = P.back, belly = P.belly;
  const top = (z) => H + 0.16 * bw + (z > fz ? (z - fz) * 1.05 : 0);
  F.paint((x, y, z, nx, ny) => {
    if (z > hd.z - 0.02 * K && y > hd.y - 0.2 * K) { const u = (y - hd.y) / K, w = (z - hd.z) / K; return mixc(base, back, sm(0.045, 0.11, u) * (1 - sm(0.1, 0.2, w)) * 0.85); }
    const legK = sm(H - 0.2, H - 0.42, y); if (legK > 0 && P.sock) return mixc(base, P.sock, legK);
    return mixc(base, back, sm(0.25, 0.85, ny) * sm(H - 0.02, H + 0.1, y) * 0.9);
  });
  // 주둥이 옆·뺨·목 앞·배는 밝게
  const bell = fox ? 0.02 : 0;
  F.mark((x, y, z) => {
    if (z > hd.z - 0.1 * K && y > hd.y - 0.24 * K) { const u = (y - hd.y) / K, w = (z - hd.z) / K, ax = Math.abs(x) / K; return Math.min(u - (0.018 - bell + 0.03 * sm(0.05, 0.12, ax) + (fox ? -0.02 : 0.012) * sm(0.12, 0.3, w) + 0.006 * Math.sin(w * 90)), 9) + (ax < 0.012 && w > 0.1 && !fox ? 0.03 : 0); }
    if (z > fz - 0.02 && y > H - 0.3 * bw) { const t = (z - fz) / (hd.z - fz), cy = lerp(H - 0.02, hd.y - 0.07, cl(t, 0, 1)); return y - cy + 0.02 * Math.sin(x * 60) + Math.abs(x) * 0.25 - (z - fz) * 0.2 + (Math.abs(x) > s.sw * 0.5 ? sm(H - 0.08, H - 0.2, y) * 0.3 : 0); }
    return y - (H - 0.135 * bw) + 0.012 * Math.sin(z * 55 + x * 20) + (Math.abs(x) > s.sw * 0.75 ? 0.2 : 0);
  }, belly);
  if (P.mark) F.mark((x, y, z) => { const u = (y - hd.y) / K, w = (z - hd.z) / K; return w < 0 || u < 0.03 ? 1 : Math.hypot(x / K / 0.016, (u - 0.112) / 0.036) - 1; }, P.mark);
  if (fox && P.sock) F.mark((x, y, z) => (y - (H - 0.36) + 0.012 * Math.sin(Math.atan2(x - Math.sign(x) * s.sw, z) * 5)), P.sock);
  F.mark((x, y, z) => { const w = (z - hd.z) / K; return w < ml ? 1 : Math.hypot(x / K / 0.03, ((y - hd.y) / K - 0.013) / 0.024, (w - ml - 0.028) / 0.03) - 1; }, P.nose);
  F.mark((x, y, z, nx, ny) => { const w = (z - hd.z) / K, u = (y - hd.y) / K; return w > 0.1 && ny < -0.62 && u < 0 ? (Math.abs(x) / K < (fox ? 0.034 : 0.044) ? -1 : 1) : 1; }, '#7a2f38');
  const fine = [[-0.2, -0.13, -0.05], [0.2, 0.17, 0.4]].map((v) => h(...v));
  F.mesh(B, { cell: 0.034 * D, fine: [{ box: fine, cell: 0.0155 * K * D }, { box: [[-0.6, -0.02, -1], [0.6, s.pawH * 1.9, 1]], cell: s.paw[0] * 0.27 * D }] });
  // 아래턱
  const J = new Flesh(rig, { k: 0.03 }); J.limb(h(0, -0.052, 0.07), h(0, -0.046, ml - 0.03), 0.046 * K, (fox ? 0.02 : 0.03) * K, { bone: 'jaw', sq: [1, 1.5, 1] });
  J.paint(() => belly); J.mark((x, y, z, nx, ny) => 0.45 - ny, '#8e3a44'); J.mesh(B, { cell: 0.019 * K * D });
  // 이빨
  for (const sx of [1, -1]) {
    const bone = 'head', iv = '#f7f0e0', t = fox ? 0.8 : 1; if (!look.form) horned(B, bone, [h(sx * 0.032, -0.022, ml - 0.03), h(sx * 0.034, -0.045 * t, ml - 0.022), h(sx * 0.032, -0.075 * t, ml - 0.03)], 0.0095 * K, iv, { n: 3 });
    if (!look.form) horned(B, 'jaw', [h(sx * 0.024, -0.035, ml - 0.05), h(sx * 0.027, -0.015, ml - 0.045), h(sx * 0.027, 0.008, ml - 0.05)], 0.007 * K, iv, { n: 2 });
    // 눈
    const q = F.hit(h(sx * 0.02, 0.055, 0.05), [sx * 0.62, 0.02, 0.78]);
    eye(B, G, q.p.map((v, i) => v + q.n[i] * 0.007 * K), [q.n[0] * 0.75 + sx * 0.12, q.n[1] * 0.5 + 0.1, q.n[2] * 0.8 + 0.3], sx, { bulge: 1.9, w: (fox ? 0.045 : 0.041) * K, up: 0.028 * K, lo: 0.018 * K, lw: 0.0085 * K, tilt: look.form ? 0.3 : fox ? 0.4 : 0.32, frown: look.form ? 0 : boss || !fox ? 0.6 : 0.3, col: P.eyeW || '#fff3cf', iris: P.eyes, irisR: 0.0235 * K, pupil: 'slit', line: P.line || P.lid });
    // 귀
    const eh = (s.earH ?? (look.form ? 0.175 : fox ? 0.21 : 0.155)) * K, ew = (fox ? 0.062 : 0.054) * K, eb = h(sx * 0.066, 0.1, -0.02); if (s.flop) ear(B, eb, [sx * 0.8, 0.45, 0.3], [sx * 0.3, -0.6, 0.6], { h: eh * 0.8, w: ew, col: P.back, inn: P.earIn, lean: 0.5 }); else ear(B, eb, [sx * (fox ? 0.34 : 0.3), 1, -0.12], [sx * 0.42, 0, 1], { h: eh, w: ew, col: P.back, tip: P.earTip || P.back, inn: P.earIn, tipAt: 0.6 });
  }
  // 불개의 불꽃 갈기, 서리늑대의 얼음 가시
  if (P.glow && !fox) for (let i = 0; i < 15; i++) {
    const t = i / 14, n = t < 0.42, z = n ? lerp(hd.z - 0.02, fz + 0.02, t / 0.42) : lerp(fz + 0.02, bz - 0.08, (t - 0.42) / 0.58), y = n ? lerp(hd.y, H + 0.05, t / 0.42) : H, k = 1 - Math.abs(t - 0.3) * 0.7;
    for (const x of [-0.42, 0, 0.42]) { const q = F.hit([0, y, z], [x, 1, n ? -0.25 : 0]); lock(G, F, q, [x * 0.4, 0.5, -1], { len: (0.3 + 0.07 * ((i * 5 + (x > 0 ? 2 : 0)) % 4)) * k * (x ? 0.8 : 1.1), w: 0.062 * k, th: 0.03, up: 1.3, bend: [0, 0.35, -0.2], curl: x * 0.5, col: P.glow, tip: '#ffe58a', bone: F.skin(...q.p)[0] && rig.names[F.skin(...q.p)[0][0]] }); }
  }
  if (look.snow) for (let i = 0; i < 9; i++) { const t = i / 8, z = lerp(fz + 0.08, bz - 0.04, t), l = (0.26 - Math.abs(t - 0.25) * 0.2) * (i % 2 ? 0.78 : 1), x = i % 2 ? 0.22 : -0.06, q = F.hit([0, H, z], [x, 1, 0]), b = z > 0 ? 'chest' : 'body', e = q.p; horned(B, b, [[e[0], e[1] - 0.03, e[2]], [e[0] + x * l * 0.3, e[1] + l * 0.6, e[2] - l * 0.35], [e[0] + x * l * 0.5, e[1] + l, e[2] - l * 0.8]], 0.03, '#8fd2f2', { tip: '#f2fbff', n: 3, seg: 5, pow: 0.7, from: 0 }); }
  // ---- 털
  const L = (p, d, dir, o) => { const q = F.hit(p, d); lock(B, F, q, dir, o); }, col = P.back, tip = P.tuft || P.body, big = s.fur ?? 1;
  // 뺨 털
  for (const sx of [1, -1]) for (let i = 0; i < 4; i++) { const t = i / 3; L(h(0, 0.02 - t * 0.05, 0.0), [sx, 0.35 - t * 1.2, -0.05 + t * 0.12], [sx * 0.7, -0.35 - t * 0.5, -0.8], { len: (0.12 + 0.03 * Math.sin(t * 3)) * K * big, w: 0.034 * K, up: 0.3, col: i === 0 ? base : belly, tip: belly, bone: 'head' }); }
  // 목 갈기: 고리 셋, 뒤로 눕는다
  if (!s.sleek) for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) {
    const t = r / 2.4, a = (i / 8) * Math.PI * 1.7 - Math.PI * 0.85, zz = lerp(hd.z - 0.13, fz + 0.05, t), yy = lerp(hd.y - 0.05, H + 0.06, t), lo = Math.abs(a) > 1.75, off = r % 2 ? 0.09 : 0;
    L([0, yy, zz], [Math.sin(a + off), Math.cos(a + off), -0.05], [Math.sin(a) * 0.25, lo ? -0.75 : -0.12, -1], { len: (0.17 + 0.03 * ((i * 7 + r * 3) % 4)) * big * m, w: 0.05 * m, up: 0.34, bend: [0, -0.22, 0], col: lo ? belly : Math.abs(a) < 0.7 ? col : base, tip: lo ? belly : Math.abs(a) < 0.7 ? tip : P.tuft || mixc(base, belly, 0.35) });
  }
  // 가슴 털
  for (let r = 0; r < 2; r++) for (const x of [-0.5, 0, 0.5]) L([0, H - 0.03 - r * 0.07, fz], [x, -0.2, 1], [x * 0.3, -1, 0.05], { len: 0.17 * big * bw, w: 0.055 * bw, up: 0.32, bend: [0, -0.1, -0.12], col: belly });
  // 등줄기·엉덩이·다리 뒤 깃털
  if (!s.sleek) for (let i = 0; i < 6; i++) { const z = lerp(fz * 0.7, bz - 0.02, i / 5); L([0, H, z], [0, 1, 0], [(i % 2 ? 0.1 : -0.1), 0, -1], { len: 0.13 * big * bw, w: 0.045 * bw, up: 0.25, col, tip }); }
  for (const sx of [1, -1]) { for (const [y, l] of [[-0.12, 0.13], [-0.19, 0.11]]) L([sx * s.sw, H + y, bz], [sx * 0.15, 0, -1], [0, -0.8, -0.6], { len: l * bw * big, w: 0.036 * bw, up: 0.3, col: base, tip: belly }); L([sx * s.sw, H - s.legU * 0.85, fz], [0, 0, -1], [0, -0.75, -0.7], { len: 0.09 * bw, w: 0.026 * bw, up: 0.3, col: base, tip: belly }); }
  // 꼬리
  const many = c.tails.length > 3, tr = fox ? (boss ? 0.088 : 0.094) : 0.088, tc = P.tailBase || base;
  tails(c, (t) => tr * (0.3 + 0.78 * Math.pow(Math.sin(Math.PI * cl(t * 0.8 + 0.08, 0, 1)), 0.8)) * (t > 0.8 ? 1 - (t - 0.8) * 3.4 : 1), {
    r: tr, cell: (many ? 0.048 : 0.036) * D, n: many ? 7 : 9, paint: (u) => mixc(tc, base, sm(0.1, 0.45, u)),
    marks: [[(u, x, y, z) => 0.66 - u + 0.03 * Math.sin((x * 1.3 + y + z) * 60), P.tip || base]], lockCol: (u) => (u > 0.64 ? P.tip || base : u > 0.4 ? base : tc),
    locks: [...[0, 1, 2, 3].map((i) => [0.84, i * 1.57 + 0.4, 2.1, 0.5, 0]), ...(many ? [[0.55, 0.6, 1.9, 0.42, 0.2], [0.55, 2.7, 1.9, 0.42, 0.2]] : [[0.3, 4.4, 1.7, 0.45, 0.3], [0.42, 5.2, 1.8, 0.45, 0.3], [0.5, 3.9, 1.8, 0.45, 0.3], [0.62, 4.7, 1.9, 0.45, 0.25], [0.66, 0.6, 1.8, 0.42, 0.2], [0.6, 2.5, 1.8, 0.42, 0.2], [0.45, 1.6, 1.7, 0.42, 0.25]])],
  });
  c.F = F; c.h = h;
}

// ---------------------------------------------------------------- 고양이과: 먹범·흑호·산군·장산범
// 고개지기 범의 머릿수건: 정수리에서 뺨을 감싸 턱 밑에 묶은 흰 천. 귀는 천을 뚫고 나온다
function kerchief(c, F, h) {
  const { B, K } = c, N = 30, M = 9, o = [0, 0.012, -0.005], P = [], C = [], I = [], white = new THREE.Color('#fffaf0'), low = new THREE.Color('#d9d3e6'), red = new THREE.Color('#d8443c'), col = new THREE.Color();
  for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) {
    const v = j / M, u = (i / N) * 2 - 1, a = u * 2.52, side = Math.min(1, Math.abs(a) / 1.7), z0 = 0.092 - 0.05 * side, z1 = -0.16 - 0.05 * Math.cos(a), z = z0 + (z1 - z0) * v, q = F.hit(h(o[0], o[1], z * 0.6), [Math.sin(a), Math.cos(a), (z - z * 0.6) * 4]);
    const fold = 0.5 + 0.5 * Math.sin(u * 23 + v * 5), lift = (0.012 + 0.009 * fold * (0.4 + v) + 0.05 * v * v * (0.6 + 0.4 * Math.cos(a)) + (j === 0 ? -0.004 : 0)) * K;
    P.push(q.p[0] + q.n[0] * lift, q.p[1] + q.n[1] * lift, q.p[2] + q.n[2] * lift);
    col.copy(low).lerp(white, 0.35 + 0.65 * fold); if (j === 1 || j === M - 1) col.lerp(red, 0.85); C.push(col.r, col.g, col.b);
    if (i < N && j < M) { const k = j * (N + 1) + i; I.push(k, k + 1, k + N + 1, k + 1, k + N + 2, k + N + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex([...I, ...I.reduce((r, _, k) => (k % 3 ? r : (r.push(I[k], I[k + 2], I[k + 1]), r)), [])]);
  const back = B.rig.world[B.rig.index.head]; g.translate(-back.x, -back.y, -back.z); const flat = g.toNonIndexed(); flat.computeVertexNormals(); B.add(flat, null, { bone: 'head' });
  // 턱 밑의 매듭과 늘어진 두 자락
  const kt = [0, -0.118, 0.035]; B.orb(0.03 * K, '#fffaf0', { bone: 'head', pos: kt.map((v) => v * K), scale: [1.25, 0.95, 0.9], color2: '#d9d3e6' }, 12, 8);
  for (const sx of [1, -1]) for (const [len, dx, wz] of [[0.15, 0.052, 0.012], [0.07, 0.085, -0.02]]) {
    const n = 6, pp = [], cc = [], ix = [], up = len < 0.1; for (let i = 0; i <= n; i++) { const t = i / n, w = (0.012 + 0.034 * Math.sin(Math.min(1, t * 1.25) * 1.9)) * K, x = sx * dx * (up ? t * 1.1 : t) * K, y = (up ? 0.03 * Math.sin(t * 3.1) : -len * t) * K, z = (wz * t * 2 + 0.012 * Math.sin(t * 5)) * K; for (const s of [-1, 1]) { pp.push(x + (up ? 0 : s * w), y + (up ? s * w : 0), z + s * 0.004 * K); col.copy(low).lerp(white, 0.5 + 0.5 * Math.sin(t * 4 + s)); if (i === n) col.copy(red); cc.push(col.r, col.g, col.b); } if (i < n) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k, k + 2, k + 1, k + 1, k + 2, k + 3); } }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3)); q.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3)); q.setIndex(ix); const f = q.toNonIndexed(); f.computeVertexNormals(); B.add(f, null, { bone: 'head', pos: kt.map((v) => v * K) });
  }
}
function feline(c) {
  const { B, G, rig, H, s, P, K, look } = c, D = c.det, king = !!look.tiger || c.id === 'sangun' || !!look.form, silk = look.snow === 'jangsan';
  const F = new Flesh(rig, { k: 0.09 }), hd = rig.world[rig.index.head], h = (x, y, z) => [hd.x + x * K, hd.y + y * K, hd.z + z * K], bz = s.zB, fz = s.zF, m = king ? 1.08 : 1;
  F.ball([0, H + 0.02, bz - 0.02], [0.2, 0.235, 0.27], { bone: 'body' });
  F.limb([0, H + 0.03, bz + 0.1], [0, H + 0.02, 0.0], 0.205, 0.205, { bone: 'body', k: 0.12, sq: [1.06, 0.98, 1] });
  F.ball([0, H - 0.01, fz * 0.55], [0.235 * m, 0.29 * m, 0.36], { bone: 'chest', k: 0.14 });
  F.ball([0, H - 0.03, fz + 0.12], [0.18 * m, 0.235 * m, 0.17], { bone: 'chest', k: 0.1 });
  F.ball([0.075, H + 0.2 * m, fz * 0.9], [0.075, 0.12, 0.17], { bone: 'chest', both: 1, k: 0.1 });          // 어깨뼈
  legs(c, F, { hock: 0.1 });
  F.limb([0, H + 0.08, fz + 0.1], [0, hd.y - 0.02, hd.z - 0.08], 0.225 * m, 0.17 * m, { bone: 'neck', k: 0.12 });
  // 머리: 둥근 이마, 넓은 광대, 짧고 묵직한 주둥이
  F.ball(h(0, 0.045, 0.0), [0.122 * K, 0.108 * K, 0.125 * K], { bone: 'head', k: 0.06 });
  F.ball(h(0.074, 0.0, 0.045), [0.062 * K, 0.066 * K, 0.066 * K], { bone: 'head', both: 1, k: 0.05 });
  F.limb(h(0, 0.052, 0.07), h(0, 0.018, 0.185), 0.05 * K, 0.034 * K, { bone: 'head', k: 0.045, sq: [0.85, 1, 1] });
  F.ball(h(0.031, -0.018, 0.168), [0.04 * K, 0.037 * K, 0.05 * K], { bone: 'head', both: 1, k: 0.02 });
  F.ball(h(0.056, 0.088, 0.085), [0.048 * K, 0.02 * K, 0.042 * K], { bone: 'head', both: 1, k: 0.022, rot: [0.35, 0.35, 0.3] });
  F.ball(h(0.07, 0.04, 0.142), 0.03 * K, { bone: 'head', both: 1, k: 0.05, cut: 1 });
  F.ball(h(0, 0.022, 0.212), [0.027 * K, 0.016 * K, 0.014 * K], { bone: 'head', k: 0.012 });
  const base = P.body, back = P.back, belly = P.belly, HL = (x, y, z) => [x / K, (y - hd.y) / K, (z - hd.z) / K], inHead = (y, z) => z > hd.z - 0.11 * K && y > hd.y - 0.17 * K;
  F.paint((x, y, z, nx, ny) => (inHead(y, z) ? mixc(base, back, sm(0.06, 0.15, (y - hd.y) / K) * 0.8) : mixc(base, back, sm(0.2, 0.9, ny) * sm(H, H + 0.15, y) * 0.9)));
  // 밝은 데: 주둥이, 눈 위, 턱 밑, 가슴과 배
  F.mark((x, y, z) => {
    const [a, u, w] = HL(Math.abs(x), y, z);
    if (inHead(y, z)) return Math.min(Math.hypot((a - 0.0) / 0.078, (u + 0.03) / 0.055, (w - 0.19) / 0.075) - 1, Math.hypot((a - 0.062) / 0.03, (u - 0.098) / 0.016, (w - 0.1) / 0.08) - 1, u + 0.045 + 0.01 * Math.sin(w * 70));
    if (y < H - 0.36) return 1; const t = cl((z - fz) / (hd.z - fz), 0, 1.2), cy = z > fz ? lerp(H - 0.08, hd.y - 0.12, t) : H - 0.175; return y - cy + 0.018 * Math.sin(z * 42 + x * 18) + (z > fz ? Math.abs(x) * 0.3 : 0) + (Math.abs(x) > s.sw * 0.86 && z < fz ? 0.2 : 0);
  }, P.muzzle && !look.stripes ? P.muzzle : belly);
  if (look.stripes || P.stripe) {
    const st = P.stripe, wob = (v) => Math.sin(v * 17) * 0.13 + Math.sin(v * 41 + 1) * 0.05;
    // 몸통 줄: 등에서 굵고 배로 내려오며 가늘어진다. 가끔 두 갈래로 갈라진다
    F.mark((x, y, z) => {
      const a = Math.abs(x); if (inHead(y, z) || z > hd.z - 0.12 * K) return 1;
      if (y < H - 0.27 - 0.03 * Math.sin(z * 9)) { // 다리
        const v = y * 9.5 + Math.sin(z * 20) * 0.12, d = Math.abs(v - Math.floor(v) - 0.5), out = x * Math.sign(x) - s.sw; return y < 0.12 ? 1 : d - 0.17 * sm(-0.07, 0.05, out + 0.03 + 0.02 * Math.sin(z * 31));
      }
      const u = (y - H) / 0.3, v = z * 7.2 + wob(y) + (u < 0.1 ? 0.12 * Math.sign(Math.sin(Math.floor(z * 7.2) * 2.4)) * (0.1 - u) * 4 : 0), d = Math.abs(v - Math.floor(v) - 0.5), n = Math.floor(v), w = 0.19 * sm(-0.62 - 0.22 * Math.sin(n * 2.3), 0.55, u) + (u > 0.75 ? 0.05 : 0);
      return d - w;
    }, st);
  }
  F.mark((x, y, z) => { const [a, u, w] = HL(Math.abs(x), y, z); return Math.hypot(a / 0.031, (u - 0.024) / 0.02, (w - 0.216) / 0.03) - 1; }, P.nose);
  F.mark((x, y, z, nx, ny) => { const [a, u, w] = HL(Math.abs(x), y, z); return w > 0.09 && u < 0 && ny < -0.6 && a < 0.055 ? -1 : 1; }, '#7a2f38');
  F.mesh(B, { cell: 0.046 * D, fine: [{ box: [[-0.2, -0.13, -0.05], [0.2, 0.18, 0.3]].map((v) => h(...v)), cell: 0.0165 * K * D }, { box: [[-0.8, -0.02, -1.4], [0.8, s.pawH * 1.9, 1.4]], cell: s.paw[0] * 0.27 * D }] });
  const J = new Flesh(rig, { k: 0.03 }); J.limb(h(0, -0.066, 0.05), h(0, -0.066, 0.162), 0.05 * K, 0.034 * K, { bone: 'jaw', sq: [0.9, 1.5, 1] }); J.ball(h(0, -0.074, 0.175), [0.032 * K, 0.026 * K, 0.026 * K], { bone: 'jaw' });
  J.paint(() => belly); J.mark((x, y, z, nx, ny) => 0.5 - ny, '#8e3a44'); J.mesh(B, { cell: 0.02 * K * D });
  for (const sx of [1, -1]) {
    const f = look.form ? 0.95 : king ? 1.55 : 1.15; horned(B, 'head', [h(sx * 0.034, -0.035, 0.185), h(sx * 0.037, -0.035 - 0.035 * f, 0.195), h(sx * 0.034, -0.035 - 0.07 * f, 0.182)], 0.0125 * K, '#f7f0e0', { n: 4 });
    horned(B, 'jaw', [h(sx * 0.024, -0.05, 0.165), h(sx * 0.027, -0.03, 0.17), h(sx * 0.027, -0.008, 0.164)], 0.0085 * K, '#f7f0e0', { n: 3 });
    const q = F.hit(h(sx * 0.02, 0.05, 0.02), [sx * 0.52, 0.0, 0.85]);
    eye(B, G, q.p.map((v, i) => v + q.n[i] * 0.007 * K), [q.n[0] * 0.7 + sx * 0.06, q.n[1] * 0.4 + 0.12, q.n[2] + 0.35], sx, { bulge: 1.9, w: 0.037 * K, up: 0.024 * K, lo: 0.017 * K, lw: 0.0085 * K, tilt: 0.36, frown: look.form ? 0.35 : 0.7, col: P.eyeW || '#fff0c0', iris: P.eyes, irisR: 0.0215 * K, pupil: 'slit', line: P.lid });
    ear(B, h(sx * 0.088, 0.105, -0.02), [sx * 0.62, 1, -0.15], [sx * 0.3, 0, 1], { h: 0.08 * K, w: 0.046 * K, round: 1, col: P.back, tip: P.back, inn: P.earIn });
    if (!silk) for (let i = 0; i < 3; i++) lock(B, F, { p: h(sx * 0.052, -0.012 - i * 0.012, 0.19), n: [sx * 0.7, 0, 0.7] }, [sx, 0.12 - i * 0.16, 0.05], { len: 0.13 * K, w: 0.0022 * K, th: 0.0022 * K, up: 0.2, bend: [0, -0.3, -0.35], col: '#ffffff', bone: 'head', row: 3, sink: 0 });
  }
  if (P.stripe) { // 얼굴 줄무늬: 이마의 겹친 활꼴과 가운데 줄, 눈꼬리와 뺨
    const o = h(0, 0.03, 0.01), S = (pts, w, k) => stroke(B, F, pts.map((d) => [o, d]), w * K, P.stripe, k);
    S([[0, 0.62, 0.92], [0, 1, 0.55], [0, 1, 0.05]], 0.0095, { fat: 1, n: 5 });
    for (const sx of [1, -1]) {
      for (const [y, z, w, d] of [[0.86, 0.8, 0.0085, 0.42], [1, 0.5, 0.0105, 0.6], [1, 0.16, 0.0115, 0.78]]) S([[sx * 0.09, y, z], [sx * d * 0.6, y * 0.98, z + 0.02], [sx * d * 1.25, y * 0.8, z - 0.1]], w, { n: 5 });
      for (const [y, z, w, l] of [[0.34, 0.3, 0.0085, 0.28], [0.02, 0.22, 0.0105, 0.36], [-0.34, 0.2, 0.0115, 0.36]]) S([[sx, y, z - 0.42], [sx, y - 0.06, z - 0.42 + l * 0.6], [sx, y + 0.02, z - 0.4 + l * 1.3]], w, { n: 5 });
      S([[sx * 0.86, 0.44, 0.5], [sx, 0.52, 0.2], [sx, 0.5, -0.1]], 0.0075, { n: 5 });
    }
  }
  if (king) claws(c, P.glowStripes ? '#ff8a6a' : '#f2ead6', 0.06, 0.014);
  const L = (p, d, dir, o) => { const q = F.hit(p, d); lock(B, F, q, dir, o); }, rf = P.ruff || belly;
  // 뺨과 목의 갈기
  const N = king || silk ? 3 : 1;
  if (!look.scarf) for (const sx of [1, -1]) for (let i = 0; i < 6; i++) { const t = i / 5; L(h(0, 0.03 - t * 0.075, 0.0), [sx, 0.55 - t * 1.6, 0.02], [sx * 0.62, 0.12 - t * 0.95, -0.72], { len: (0.12 + 0.035 * Math.sin(i * 2.1)) * K * (king ? 1.25 : 0.95), w: 0.034 * K, up: 0.42, col: t < 0.3 ? base : rf, tip: i % 2 && P.stripe && !P.glowStripes ? P.stripe : rf, bone: 'head' }); }
  for (let q = 0; q < N; q++) for (let i = 0; i < 11; i++) { const t = q / 2.5, a = (i / 10) * Math.PI * 1.8 - Math.PI * 0.9, zz = lerp(hd.z - 0.12, fz + 0.12, t), yy = lerp(hd.y - 0.04, H + 0.1, t), lo = Math.abs(a) > 1.6; L([0, yy, zz], [Math.sin(a + q * 0.12), Math.cos(a + q * 0.12), 0], [Math.sin(a) * 0.3, lo ? -0.8 : -0.1, -1], { len: (0.23 + 0.04 * ((i * 5 + q) % 4)) * m, w: 0.075, up: 0.36, bend: [0, -0.22, 0], col: lo ? rf : back, tip: lo ? belly : P.glowStripes ? P.stripe : rf }); }
  for (const x of [-0.6, 0, 0.6]) L([0, H - 0.05, fz + 0.05], [x, -0.35, 1], [x * 0.2, -1, 0], { len: 0.24, w: 0.08, up: 0.3, col: rf, tip: belly });
  for (let i = 0; i < 4; i++) L([0, H, lerp(fz * 0.4, bz, i / 3)], [i % 2 ? 0.3 : -0.3, -1, 0], [0, -0.7, -0.8], { len: 0.12, w: 0.05, up: 0.3, col: belly });
  if (silk) { // 장산범: 온몸을 덮은 긴 흰 털
    const cs = ['#ffffff', '#eef2fa', '#f8fafd', '#e2e9f4'];
    for (let r = 0; r < 4; r++) for (let i = 0; i < 12; i++) for (const sx of [1, -1]) { const z = lerp(fz + 0.16, bz - 0.12, (i + (r % 2) * 0.5) / 11.5), a = [0.35, 0.85, 1.35, 1.8][r], q = F.hit([0, H, z], [sx * Math.sin(a), Math.cos(a), 0]); lock(B, F, q, [sx * 0.25, -1, -0.28], { len: [0.42, 0.46, 0.44, 0.34][r] + 0.05 * ((i * 7 + r) % 3), w: 0.075, th: 0.03, up: 0.3, bend: [0, -0.4, -0.1], col: cs[(i + r) % 4], tip: '#b9c8de', row: 4, pow: 0.55, line: (i + r) % 3 === 0 ? undefined : false }); }
    for (let i = 0; i < 10; i++) { const z = lerp(hd.z - 0.05, bz, i / 9), y = z > fz ? lerp(H, hd.y, (z - fz) / (hd.z - fz)) : H; for (const x of [-0.25, 0.25]) L([0, y, z], [x, 1, 0], [x * 3, 0.1, -1], { len: 0.34, w: 0.075, up: 0.55, bend: [0, -0.35, 0], col: '#ffffff', tip: '#c3d0e4' }); }
    for (const sx of [1, -1]) for (let i = 0; i < 5; i++) L(h(0, 0.06 - i * 0.03, -0.02), [sx, 0.6 - i * 0.35, -0.1], [sx * 0.5, -0.8, -0.35], { len: 0.3 * K, w: 0.04 * K, up: 0.3, col: cs[i % 4], tip: '#c3d0e4', bone: 'head' });
  }
  if (king && P.glowStripes) for (let i = 0; i < 12; i++) { // 흑호: 등줄기에서 피어오르는 불기운
    const t = i / 11, z = lerp(fz + 0.22, bz, t), q = F.hit([0, H + (z > fz ? 0.1 : 0), z], [i % 2 ? 0.16 : -0.16, 1, 0]); lock(B, F, q, [0, 0.4, -1], { len: 0.34 - Math.abs(t - 0.25) * 0.24, w: 0.085, up: 0.95, bend: [0, 0.15, -0.1], col: back, tip: P.stripe });
  }
  if (look.scarf) kerchief(c, F, h);
  const rings = !!P.stripe;
  tails(c, (t) => (silk ? 0.07 : 0.062) * (1 - 0.32 * t) * (t > 0.93 ? 0.8 : 1), { r: 0.062, cell: 0.036 * D, n: 11, paint: (u) => base, marks: rings ? [[(u) => (u > 0.86 ? -1 : u < 0.18 ? 1 : Math.abs((u * 7) % 1 - 0.5) - 0.2), P.stripe]] : [], lockCol: (u) => (rings ? P.stripe : belly), locks: [0, 1, 2, 3, 4].map((i) => [0.95, i * 1.26, silk ? 5 : king ? 3.6 : 2.4, 0.62, 0]) });
  c.F = F; c.h = h;
}

// ---------------------------------------------------------------- 멧돼지
function boar(c) {
  const { B, G, rig, H, s, P, K } = c, D = c.det, F = new Flesh(rig, { k: 0.1 }), hd = rig.world[rig.index.head], h = (x, y, z) => [hd.x + x * K, hd.y + y * K, hd.z + z * K], bz = s.zB, fz = s.zF;
  F.ball([0, H + 0.01, bz], [0.235, 0.26, 0.25], { bone: 'body' }); F.limb([0, H + 0.035, bz + 0.1], [0, H + 0.05, 0.05], 0.255, 0.285, { bone: 'body', k: 0.14 });
  F.ball([0, H + 0.075, fz * 0.75], [0.285, 0.36, 0.34], { bone: 'chest', k: 0.16 }); F.ball([0, H + 0.24, fz * 0.7], [0.13, 0.19, 0.27], { bone: 'chest', k: 0.14 });   // 솟은 어깨 등
  legs(c, F, { hoof: 1, hock: 0.05 });
  F.limb([0, H + 0.08, fz + 0.12], [0, hd.y + 0.03, hd.z - 0.03], 0.27, 0.19, { bone: 'neck', k: 0.12 });
  // 머리: 쐐기꼴로 길게 뻗은 주둥이
  F.ball(h(0, 0.055, 0.0), [0.15 * K, 0.155 * K, 0.17 * K], { bone: 'head', k: 0.08 }); F.ball(h(0.1, -0.02, 0.04), [0.07, 0.09, 0.1], { bone: 'head', both: 1, k: 0.07 });
  F.limb(h(0, 0.03, 0.12), h(0, -0.025, 0.36), 0.108 * K, 0.062 * K, { bone: 'head', k: 0.08, sq: [1, 1.05, 1] }); F.ball(h(0, -0.026, 0.385), [0.072 * K, 0.062 * K, 0.026 * K], { bone: 'head', k: 0.02 });
  F.ball(h(0.075, 0.125, 0.115), [0.05, 0.022, 0.06], { bone: 'head', both: 1, k: 0.03, rot: [0.5, 0.4, 0.3] }); F.ball(h(0.062, -0.035, 0.25), [0.034, 0.036, 0.06], { bone: 'head', both: 1, k: 0.03 }); F.ball(h(0.12, 0.075, 0.16), 0.03, { bone: 'head', both: 1, k: 0.05, cut: 1 });
  F.ball(h(0.026, -0.022, 0.415), [0.013, 0.018, 0.02], { bone: 'head', both: 1, k: 0.008, cut: 1 });
  const base = P.body; F.paint((x, y, z, nx, ny) => { const w = (z - hd.z) / K; if (w > 0.02) return mixc(base, P.muzzle, sm(0.12, 0.34, w)); const leg = sm(H - 0.16, H - 0.3, y); if (leg > 0) return mixc(base, P.leg, leg); return mixc(mixc(P.belly, base, 1), P.back, sm(0.3, 0.95, ny) * sm(H + 0.1, H + 0.3, y)); });
  F.mark((x, y, z) => (z > fz ? y - (H - 0.2 + (z - fz) * 0.35) : y - (H - 0.17)) + 0.016 * Math.sin(z * 40 + x * 22) + (Math.abs(x) > s.sw * 0.72 && y < H - 0.1 ? 0.3 : 0), P.belly);
  F.mark((x, y, z) => y - s.paw[1] * 1.0, P.paw); F.mark((x, y, z) => 0.364 - (z - hd.z) / K, P.snout);
  F.mark((x, y, z) => { const w = (z - hd.z) / K; return w < 0.38 ? 1 : Math.hypot((Math.abs(x) / K - 0.026) / 0.0125, ((y - hd.y) / K + 0.022) / 0.018) - 1; }, P.nose);
  F.mesh(B, { cell: 0.05 * D, fine: [{ box: [[-0.24, -0.14, 0.02], [0.24, 0.22, 0.45]].map((v) => h(...v)), cell: 0.021 * D }, { box: [[-0.6, -0.02, -1], [0.6, 0.16, 1]], cell: 0.024 * D }] });
  const J = new Flesh(rig, { k: 0.04 }); J.limb(h(0, -0.1, 0.08), h(0, -0.088, 0.32), 0.075, 0.04, { bone: 'jaw', sq: [1, 1.3, 1] }); J.paint(() => P.muzzle); J.mark((x, y, z, nx, ny) => 0.6 - ny, '#7e3038'); J.mesh(B, { cell: 0.028 * D });
  for (const sx of [1, -1]) {
    horned(B, 'jaw', [h(sx * 0.05, -0.075, 0.28), h(sx * 0.115, -0.065, 0.32), h(sx * 0.145, 0.03, 0.335), h(sx * 0.118, 0.12, 0.3)], 0.025, '#efe3c6', { n: 6, seg: 7, tip: '#fffaf0', pow: 0.6 }); horned(B, 'head', [h(sx * 0.062, -0.05, 0.22), h(sx * 0.11, -0.04, 0.24), h(sx * 0.12, 0.01, 0.235)], 0.016, '#efe3c6', { n: 4, seg: 6 });
    const q = F.hit(h(sx * 0.02, 0.075, 0.1), [sx * 0.86, 0.02, 0.5]); eye(B, G, q.p.map((v, i) => v + q.n[i] * 0.006), [q.n[0] + sx * 0.1, q.n[1] * 0.4 + 0.1, q.n[2] + 0.35], sx, { bulge: 1.8, w: 0.05, up: 0.034, lo: 0.021, lw: 0.013, tilt: 0.42, frown: 1.15, col: P.eyeW || '#ffe9c4', iris: P.eyes, irisR: 0.028, pupil: 'round', line: '#1d120d' });
    ear(B, h(sx * 0.115, 0.155, -0.035), [sx * 0.75, 0.9, -0.2], [sx * 0.4, 0, 1], { h: 0.24, w: 0.085, col: P.back, inn: P.earIn, tip: P.crest, lean: 0.12 });
  }
  const L = (p, d, dir, o) => { const q = F.hit(p, d); lock(B, F, q, dir, o); };
  // 이마에서 엉덩이까지 곤두선 갈기
  for (let i = 0; i < 17; i++) { const t = i / 16, z = lerp(hd.z + 0.02, bz - 0.1, t), y = z > fz ? lerp(H + 0.1, hd.y + 0.03, (z - fz) / (hd.z - fz)) : H, k = 0.6 + 0.75 * Math.sin(Math.PI * cl(t * 1.15 + 0.06, 0, 1)); for (const x of i % 2 ? [-0.14, 0.14] : [0]) L([0, y, z], [x, 1, 0], [x * 0.5, 0.35, -1], { len: 0.24 * k, w: 0.05, th: 0.03, up: 1.05, bend: [0, -0.1, -0.35], col: P.crest, tip: '#7a5436' }); }
  // 옆구리·어깨·턱의 억센 털
  for (const sx of [1, -1]) { for (let r = 0; r < 3; r++) for (let i = 0; i < 7; i++) { const z = lerp(fz + 0.16, bz - 0.1, (i + (r % 2) * 0.5) / 6.5), a = 0.75 + r * 0.42; L([0, H + 0.05, z], [sx * Math.sin(a), Math.cos(a), 0], [0, -0.55, -1], { len: 0.17, w: 0.05, th: 0.014, up: 0.12, soft: 0.95, line: false, col: r ? base : P.back, tip: ['#b98552', '#a06c40', P.belly][r] }); }
    for (let i = 0; i < 4; i++) L(h(0, 0.02 - i * 0.03, 0.02), [sx, 0.2 - i * 0.4, 0.1], [sx * 0.35, -0.6, -0.8], { len: 0.14, w: 0.036, up: 0.35, col: P.back, tip: base, bone: 'head' }); }
  tails(c, (t) => 0.026 * (1 - 0.4 * t), { r: 0.05, cell: 0.024, n: 5, paint: () => base, lockCol: () => P.crest, locks: [0, 1, 2, 3].map((i) => [0.9, i * 1.57, 2.2, 0.35, 0]) });
  c.F = F; c.h = h;
}

// ---------------------------------------------------------------- 불가사리: 쇠를 먹는 짐승. 곰의 몸에 코끼리의 코, 등에는 쇠 비늘과 바늘 털
function ironBeast(c) {
  const { B, G, rig, H, s, P, K, look } = c, D = c.det, F = new Flesh(rig, { k: 0.09, ao: 0.75 }), hd = rig.world[rig.index.head], h = (x, y, z) => [hd.x + x * K, hd.y + y * K, hd.z + z * K], bz = s.zB, fz = s.zF, glow = look.glow, iron = '#8d98aa', ironL = '#d5dde8', ironD = '#4a5364', dk = '#262c38';
  F.ball([0, H + 0.02, bz + 0.01], [0.28, 0.29, 0.28], { bone: 'body' }); F.limb([0, H + 0.04, bz + 0.1], [0, H + 0.05, 0.05], 0.3, 0.32, { bone: 'body', k: 0.14 }); F.ball([0, H + 0.075, fz * 0.75], [0.33, 0.36, 0.34], { bone: 'chest', k: 0.15 }); F.ball([0, H - 0.09, 0], [0.27, 0.24, 0.34], { bone: 'body', k: 0.12 });
  legs(c, F, { hock: 0.045 });
  F.limb([0, H + 0.08, fz + 0.12], [0, hd.y + 0.02, hd.z - 0.02], 0.28, 0.22, { bone: 'neck', k: 0.12 });
  // 머리: 넓은 이마, 처진 뺨, 코로 이어지는 굵은 콧대
  F.ball(h(0, 0.06, 0.0), [0.2, 0.185, 0.2], { bone: 'head', k: 0.08 }); F.ball(h(0.1, -0.04, 0.08), [0.1, 0.11, 0.13], { bone: 'head', both: 1, k: 0.06 }); F.limb(h(0, 0.045, 0.14), h(0, -0.03, 0.33), 0.13, 0.105, { bone: 'head', k: 0.07 });
  F.limb(h(0.05, 0.13, 0.17), h(0.17, 0.115, 0.075), 0.036, 0.034, { bone: 'head', both: 1, k: 0.03 }); F.ball(h(0.17, 0.055, 0.15), 0.03, { bone: 'head', both: 1, k: 0.05, cut: 1 }); F.limb(h(0.1, -0.07, 0.2), h(0.135, -0.085, 0.29), 0.052, 0.045, { bone: 'head', both: 1, k: 0.03 });
  F.paint((x, y, z, nx, ny) => { const w = (z - hd.z) / K; if (w > 0.05) return mixc(P.body, P.muzzle, sm(0.1, 0.32, w)); const leg = sm(H - 0.16, H - 0.34, y); return leg > 0 ? mixc(P.body, P.leg, leg) : mixc(P.body, P.back, sm(0.1, 0.8, ny)); });
  { const pl = (x, y, z) => { const w = (z - hd.z) / K, u = (y - hd.y) / K; return u < 0.05 ? 1 : Math.abs(x) / 0.105 + Math.abs(w - 0.1) / 0.2 - 1; }; F.mark((x, y, z) => pl(x, y, z) - 0.24, dk); F.mark(pl, ironL); F.mark((x, y, z) => pl(x, y, z) + 0.3, iron); }
  F.mark((x, y, z) => (z > fz + 0.12 ? 1 : y - (H - 0.15) + 0.012 * Math.sin(z * 30) + (Math.abs(x) > s.sw * 0.78 && y < H - 0.12 ? 0.3 : 0)), P.belly); F.mark((x, y) => y - s.paw[1] * 1.15, P.paw);
  F.mesh(B, { cell: 0.055 * D, fine: [{ box: [h(-0.28, -0.18, -0.02), h(0.28, 0.26, 0.45)], cell: 0.025 * D }, { box: [[-0.6, -0.02, -1], [0.6, 0.17, 1]], cell: 0.03 * D }] }); claws(c, '#e8edf4', 0.09, 0.022);
  const J = new Flesh(rig, { k: 0.04 }); J.limb(h(0, -0.14, 0.06), h(0, -0.15, 0.24), 0.085, 0.055, { bone: 'jaw', sq: [1.1, 0.8, 1] }); J.paint(() => P.muzzle); J.mark((x, y, z, nx, ny) => 0.6 - ny, '#7e3038'); J.mesh(B, { cell: 0.032 * D });
  // 코: 마디 셋이 이어지고 끝에서 쇳물 빛이 샌다
  { const T = new Flesh(rig, { sym: false, k: 0.02, soft: 0.07, ao: 0.4 }), w = [1, 2, 3].map((i) => rig.world[rig.index['trunk' + i]]), a = h(0, -0.01, 0.3), e = [0, w[2].y - 0.05, w[2].z + 0.16], pts = [a, [0, w[0].y + 0.02, w[0].z + 0.0], [0, w[0].y - 0.075, w[0].z + 0.055], [0, w[1].y, w[1].z], [0, w[1].y - 0.07, w[1].z + 0.015], [0, w[2].y, w[2].z], [0, w[2].y - 0.075, w[2].z + 0.055], e], r = [0.115, 0.112, 0.1, 0.088, 0.08, 0.072, 0.062, 0.058], bn = ['trunk1', 'trunk1', 'trunk1', 'trunk2', 'trunk2', 'trunk3', 'trunk3'];
    const cv = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n = 21; for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, p = cv.getPoint(t0), q = cv.getPoint(t1), k = Math.min(6, Math.floor(t0 * 7)), R = (t) => { const u = Math.min(6.999, t * 7), j = Math.floor(u); return lerp(r[j], r[j + 1], u - j); }; T.limb([p.x, p.y, p.z], [q.x, q.y, q.z], R(t0), R(t1), { bone: bn[k], k: 0.02 }); if (i > 1 && i % 2 === 0) T.ball([p.x, p.y, p.z], R(t0) * 1.09, { bone: bn[k], k: 0.012 }); }
    T.ball([0, e[1] - 0.012, e[2] + 0.055], 0.036, { bone: 'trunk3', k: 0.012, cut: 1 }); T.paint((x, y, z, nx, ny, nz) => mixc(P.muzzle, P.leg, 0.25 + 0.55 * Math.max(0, -nz) + 0.2 * Math.sin(y * 70))); T.mesh(B, { cell: 0.03 * D }); const wt = w[2]; G.orb(0.034, glow, { bone: 'trunk3', pos: [0, e[1] - wt.y - 0.012, e[2] - wt.z + 0.042] }, 12, 8); }
  const HF = F.part((n) => n === 'head'), L = (p, d, dir, o) => lock(B, F, F.hit(p, d), dir, o);
  for (const sx of [1, -1]) {
    horned(B, 'head', [h(sx * 0.105, -0.08, 0.24), h(sx * 0.16, -0.13, 0.36), h(sx * 0.19, -0.08, 0.5), h(sx * 0.17, 0.05, 0.6)], 0.04, '#dfe6f0', { n: 8, seg: 9, tip: '#ffffff', pow: 0.6 }); B.sweep([[0, 0.052], [0.018, 0.056], [0.036, 0.05]].map(([t, r]) => ({ p: [h(sx * 0.112, -0.086, 0.255)].map((q) => [q[0] - hd.x + sx * t * 0.5, q[1] - hd.y - t * 0.4, q[2] - hd.z + t])[0], r, col: ironD })), { seg: 12, bone: 'head' });
    const q = HF.hit(h(sx * 0.03, 0.055, 0.1), [sx * 0.8, 0.04, 0.62]); eye(B, G, q.p.map((v, i) => v + q.n[i] * 0.014), [q.n[0] + sx * 0.1, 0.05, q.n[2] + 0.3], sx, { bulge: 1.7, w: 0.05, up: 0.032, lo: 0.022, lw: 0.012, tilt: 0.36, frown: 1.1, col: look.eyes, iris: '#fff2c8', irisR: 0.018, pupil: 'slit', line: '#14100e' });
    ear(B, h(sx * 0.17, 0.12, -0.05), [sx * 0.95, 0.35, -0.25], [sx * 0.2, 0, 1], { h: 0.2, w: 0.1, round: 1, col: P.body, tip: P.back, inn: P.earIn, lean: 0.1 });
    for (let i = 0; i < 4; i++) lock(B, F, HF.hit(h(0, -0.02, 0.02), [sx, 0.35 - i * 0.3, -0.05 + i * 0.12]), [sx * 0.4, -0.5, -0.8], { len: 0.15, w: 0.055, th: 0.02, up: 0.2, col: i % 2 ? ironD : iron, tip: ironL, bone: 'head' });
  }
  // 이마의 쇠판과 외뿔
  { const q = HF.hit(h(0, 0.08, 0.05), [0, 0.75, 0.75]); horned(B, 'head', [q.p.map((v, i) => v - q.n[i] * 0.03), [q.p[0], q.p[1] + 0.13, q.p[2] + 0.1], [q.p[0], q.p[1] + 0.31, q.p[2] + 0.06]], 0.052, '#9aa5b6', { n: 8, seg: 10, tip: '#ffffff', pow: 0.65 }); }
  // 쇠 비늘: 목덜미에서 엉덩이까지 기왓장처럼 겹친다
  const cols = [iron, '#79859a', '#9da8b9'], rows = 8; for (let r = rows - 1; r >= 0; r--) { const z = lerp(fz + 0.17, bz - 0.16, r / (rows - 1)), n = 5, bone = z > 0.06 ? 'chest' : 'body'; for (let j = -n; j <= n; j++) { const a = (j + (r % 2) * 0.5) * 0.3; if (Math.abs(a) > 1.5) continue; const q = F.hit([0, H + 0.03, z], [Math.sin(a), Math.cos(a), 0]); lock(B, F, q, [Math.sin(a) * 0.12, -0.18 * Math.abs(Math.sin(a)), -1], { len: 0.225, w: 0.088, th: 0.024, up: 0.16, pow: 2.2, sink: 0.0, col: cols[(j * 7 + r * 3 + 30) % 3], tip: ironL, bone }); } }
  // 등줄기의 바늘 털
  for (let i = 0; i < 11; i++) { const t = i / 10, z = lerp(fz + 0.16, bz - 0.08, t), k = 0.55 + 0.75 * Math.sin(Math.PI * cl(t * 1.05 + 0.1, 0, 1)); for (const x of i % 2 ? [-0.22, 0.22] : [0]) { const q = F.hit([0, H, z], [x, 1, 0]), l = 0.26 * k; horned(B, z > 0.06 ? 'chest' : 'body', [q.p.map((v, j) => v - q.n[j] * 0.02), [q.p[0] + q.n[0] * l * 0.6, q.p[1] + l * 0.65, q.p[2] - l * 0.12], [q.p[0] + q.n[0] * l, q.p[1] + l * 1.12, q.p[2] - l * 0.62]], 0.034, dk, { n: 5, seg: 7, tip: ironL, from: 0.45 }); } }
  // 비늘 틈으로 비치는 쇳물, 무릎의 쇠 마디
  for (const sx of [1, -1]) { for (const [z, y] of [[0.3, -0.13], [0.06, -0.17], [-0.2, -0.13]]) { const T = F.part((n) => n === 'body' || n === 'chest'); stroke(G, T, [[[0, H + y + 0.09, z + 0.02], [sx, 0, 0]], [[0, H + y + 0.02, z - 0.02], [sx, 0, 0]], [[0, H + y - 0.02, z + 0.03], [sx, 0, 0]], [[0, H + y - 0.09, z], [sx, 0, 0]]], 0.014, glow, { fat: 1, n: 12, lift: 0.006 }); } for (const [n, dz] of [['shinFL', 0.075], ['shinBL', 0.11]]) { const nm = n.slice(0, -1) + (sx > 0 ? 'L' : 'R'), w = rig.world[rig.index[nm]]; for (const [y, l, wd] of [[0.045, 0.14, 0.07], [-0.03, 0.12, 0.06]]) lock(B, F, F.part((m) => m === nm || m === 'leg' + nm.slice(4)).hit([w.x, w.y + y, w.z], [0, 0.1, 1]), [0, -1, 0.1], { len: l, w: wd, th: 0.022, up: 0.12, pow: 2, col: y > 0 ? iron : ironD, tip: ironL, bone: nm }); void dz; } }
  tails(c, (t) => 0.036 * (1 - 0.35 * t), { r: 0.055, cell: 0.028, n: 5, paint: () => P.body, lockCol: () => dk, locks: [0, 1, 2, 3, 4].map((i) => [0.88, i * 1.26, 2.8, 0.45, 0.05]) });
  c.F = F; c.h = h;
}

// ---------------------------------------------------------------- 얼음뿔 사슴
function deer(c) {
  const { B, G, rig, H, s, P, look } = c, D = c.det, F = new Flesh(rig, { k: 0.08 }), hd = rig.world[rig.index.head], h = (x, y, z) => [hd.x + x, hd.y + y, hd.z + z], bz = s.zB, fz = s.zF, glow = look.glow;
  F.ball([0, H + 0.035, bz], [0.15, 0.175, 0.2], { bone: 'body' }); F.limb([0, H + 0.03, bz + 0.1], [0, H + 0.02, 0.02], 0.155, 0.16, { bone: 'body', k: 0.1 }); F.ball([0, H - 0.005, fz * 0.6], [0.165, 0.225, 0.25], { bone: 'chest', k: 0.12 }); F.ball([0, H + 0.02, fz + 0.08], [0.115, 0.17, 0.12], { bone: 'chest', k: 0.08 });
  legs(c, F, { hoof: 1, hock: 0.085 });
  F.tube([[0, H + 0.09, fz + 0.06], [0, H + 0.3, fz + 0.18], [0, hd.y - 0.02, hd.z - 0.04]], [0.145, 0.1, 0.08], { bone: 'neck', k: 0.09 });
  F.ball(h(0, 0.02, 0.01), [0.078, 0.078, 0.098], { bone: 'head', k: 0.04 }); F.limb(h(0, 0.005, 0.07), h(0, -0.045, 0.235), 0.058, 0.035, { bone: 'head', k: 0.045, sq: [1.05, 1, 1] }); F.ball(h(0, -0.045, 0.26), [0.034, 0.03, 0.026], { bone: 'head', k: 0.02 }); F.ball(h(0.05, 0.05, 0.05), [0.026, 0.014, 0.034], { bone: 'head', both: 1, k: 0.02 });
  F.paint((x, y, z, nx, ny) => { if (y < H - 0.28) return mixc(P.leg, P.sock, sm(H - 0.28, 0.12, y)); if (z > hd.z - 0.05 && y > hd.y - 0.12) return mixc(P.body, P.back, sm(0.02, 0.09, y - hd.y) * 0.6); return mixc(P.body, P.back, sm(0.2, 0.9, ny) * sm(H, H + 0.12, y)); });
  F.mark((x, y, z) => { if (y > hd.y - 0.1 && z > hd.z - 0.04) return y - hd.y + 0.03 - (z - hd.z > 0.17 ? 0.05 : 0); if (y < H - 0.28) return 1; const t = (z - fz) / (hd.z - fz); return z > fz ? y - lerp(H - 0.02, hd.y - 0.14, cl(t, 0, 1)) + Math.abs(x) * 0.4 + 0.01 * Math.sin(y * 60) : y - (H - 0.12) + 0.01 * Math.sin(z * 50) + (Math.abs(x) > 0.1 && Math.abs(z - fz) < 0.12 ? 0.2 : 0); }, P.belly);
  F.mark((x, y, z) => { if (z > fz + 0.05 || y < H) return 1; const u = Math.atan2(Math.abs(x), y - H), a = z * 11 + (Math.floor(u * 4) % 2) * 0.5, b = u * 4; return Math.hypot((a - Math.floor(a) - 0.5) / 1.1, b - Math.floor(b) - 0.5) - 0.17; }, '#ffffff');
  F.mark((x, y) => y - 0.075, P.paw); F.mark((x, y, z) => Math.hypot(x / 0.034, (y - hd.y + 0.035) / 0.024, (z - hd.z - 0.275) / 0.03) - 1, P.nose);
  F.mesh(B, { cell: 0.036 * D, fine: [{ box: [h(-0.12, -0.1, -0.04), h(0.12, 0.12, 0.32)], cell: 0.0165 * D }, { box: [[-0.4, -0.02, -0.8], [0.4, H * 0.62, 0.8]], cell: 0.0225 * D }] });
  const J = new Flesh(rig, { k: 0.02 }); J.limb(h(0, -0.05, 0.06), h(0, -0.075, 0.22), 0.032, 0.02, { bone: 'jaw' }); J.paint(() => P.belly); J.mesh(B, { cell: 0.02 * D });
  const plain = look.plain, [HORN, ICE] = plain ? look.horn || ['', ''] : ['#6db4dc', '#eefaff'];      // plain: 여느 사슴(뿔은 horn 이 있을 때만)
  for (const sx of [1, -1]) {
    const q = F.hit(h(0, 0.025, 0.05), [sx * 0.86, 0.06, 0.45]); eye(B, G, q.p.map((v, i) => v + q.n[i] * 0.005), [q.n[0] + sx * 0.05, 0.12, q.n[2] + 0.25], sx, { bulge: 1.8, w: 0.031, up: 0.024, lo: 0.018, lw: 0.007, tilt: 0.22, frown: plain ? 0 : 0.1, ...(plain ? { col: '#4a2c1c', iris: P.eyes, iris2: '#7a4a2c', irisR: 0.027, line: '#24140e' } : { col: '#dff4ff', iris: P.eyes, iris2: '#bfeeff', irisR: 0.022, line: '#1c2b44' }), pupil: 'round' });
    ear(B, h(sx * 0.062, 0.06, -0.035), [sx, 0.35, -0.35], [sx * 0.1, -0.2, 1], { h: 0.17, w: 0.042, col: P.body, tip: P.back, inn: P.earIn });
    // 가지 뿔: 굵은 줄기에서 갈라지며 끝이 투명하게 언다
    if (look.plain && !look.horn) continue;
    const b0 = h(sx * 0.038, 0.085, -0.03), P1 = h(sx * 0.2, 0.34, -0.26), P2 = h(sx * 0.4, 0.78, -0.12), cv = new THREE.CatmullRomCurve3([b0, h(sx * 0.13, 0.22, -0.17), h(sx * 0.29, 0.48, -0.22), P2].map((v) => new THREE.Vector3(...v))); void P1;
    horned(B, 'head', cv.getPoints(6).map((v) => [v.x, v.y, v.z]), 0.033, HORN, { n: 9, seg: 7, tip: ICE, pow: 0.55 });
    for (const [t, d, l] of [[0.14, [sx * 0.2, 0.55, 1], 0.24], [0.4, [sx * 0.05, 0.8, 0.8], 0.27], [0.58, [sx, 0.5, 0.05], 0.24], [0.74, [-sx * 0.3, 1, 0.35], 0.22], [0.88, [sx * 0.8, 0.9, -0.2], 0.16]]) { const p = cv.getPoint(t), n = new THREE.Vector3(...d).normalize(), a = p.clone().addScaledVector(n, l * 0.5), e = p.clone().addScaledVector(n, l); horned(B, 'head', [[p.x, p.y, p.z], [a.x, a.y - 0.015, a.z], [e.x, e.y + 0.05, e.z]], 0.021 * (1 - t * 0.3), plain ? HORN : '#7cc0e4', { n: 4, seg: 6, tip: ICE }); if (!plain) G.orb(0.011, glow, { bone: 'head', pos: mv(rig, 'head', [e.x, e.y + 0.05, e.z]) }, 6, 4); }
    if (!plain) G.orb(0.014, glow, { bone: 'head', pos: mv(rig, 'head', P2) }, 6, 4);
  }
  if (!plain) G.orb(0.013, glow, { bone: 'head', pos: [0, 0.078, 0.075], scale: [0.8, 1.6, 0.5] }, 8, 6);
  const L = (p, d, dir, o) => { const q = F.hit(p, d); lock(B, F, q, dir, o); };
  if (!plain || look.horn) for (let r = 0; r < 4; r++) for (const x of [-0.7, -0.25, 0.25, 0.7]) { const t = r / 3; L([0, lerp(H + 0.36, H - 0.02, t), lerp(fz + 0.17, fz + 0.04, t)], [x, -0.25, 1], [x * 0.3, -1, 0.1], { len: 0.2 + r * 0.02, w: 0.05, up: 0.26, col: plain ? P.belly : '#ffffff', tip: plain ? P.body : '#cfe0f0' }); }
  for (let i = 0; i < 6; i++) { const t = i / 5; L([0, lerp(hd.y - 0.06, H + 0.1, t), lerp(hd.z - 0.06, fz, t)], [i % 2 ? 0.2 : -0.2, 0.6, -1], [0, -0.7, -0.7], { len: 0.13, w: 0.034, up: 0.4, col: P.back, tip: '#ffffff' }); }
  tails(c, (t) => 0.04 * (1 - 0.5 * t), { r: 0.05, cell: 0.026, n: 4, paint: () => P.body, lockCol: () => '#ffffff', locks: [0, 1, 2, 3, 4].map((i) => [0.55, i * 1.26, 2.6, 0.55, 0.1]) });
  c.F = F; c.h = h;
}

// ---------------------------------------------------------------- 끓는 두꺼비
function toad(c) {
  const { B, G, rig, H, s, P, look } = c, D = c.det, F = new Flesh(rig, { k: 0.12 }), hd = rig.world[rig.index.head], h = (x, y, z) => [hd.x + x, hd.y + y, hd.z + z], bz = s.zB, fz = s.zF, glow = look.glow;
  F.ball([0, H + 0.03, bz * 0.9], [0.32, 0.25, 0.3], { bone: 'body' }); F.ball([0, H + 0.09, 0.05], [0.46, 0.33, 0.4], { bone: 'chest', k: 0.2 }); F.ball([0, H - 0.04, 0.2], [0.42, 0.22, 0.32], { bone: 'chest', k: 0.14 });
  legs(c, F, { hock: 0.03 });
  F.ball(h(0, 0.03, 0.02), [0.36, 0.17, 0.26], { bone: 'head', k: 0.12 }); F.ball(h(0, -0.01, 0.2), [0.24, 0.11, 0.13], { bone: 'head', k: 0.1 }); F.ball(h(0.2, 0.19, 0.09), [0.115, 0.115, 0.115], { bone: 'head', both: 1, k: 0.05 }); F.ball(h(0.045, 0.045, 0.315), 0.02, { bone: 'head', both: 1, k: 0.02 });
  // 등의 혹
const W = []; let wi = 0; for (const [z, n] of [[-0.44, 4], [-0.3, 6], [-0.14, 7], [0.02, 7], [0.17, 6]]) for (let i = 0; i < n; i++) { const a = (n > 1 ? (i / (n - 1)) * 2 - 1 : 0) * 1.35 + 0.1 * Math.sin(wi * 2.7), r = 0.042 + ((wi * 7) % 5) * 0.0105; wi++; W.push([F.hit([0, H + 0.05, z + 0.03 * Math.sin(wi * 1.9)], [Math.sin(a), Math.cos(a), 0]), r, z]); }
  for (const [q, r, z] of W) F.ball(q.p, r, { bone: z > 0 ? 'chest' : 'body', k: 0.03 });
  F.sym = false;
  F.paint((x, y, z, nx, ny) => mixc(P.body, P.back, sm(0.1, 0.8, ny) * 0.8 + 0.25 * Math.sin(x * 21) * Math.sin(z * 17)));
  F.mark((x, y, z) => { if (z > hd.z - 0.05 && y > hd.y - 0.2) return y - (hd.y - 0.035 + 0.05 * sm(0.1, 0.34, Math.abs(x)) - 0.0 * z); return y - (H - 0.02 - (0.2 - z) * 0.18) + 0.012 * Math.sin(x * 30 + z * 22) + 0.5 * sm(0.2, 0.42, Math.abs(x)); }, P.belly);
  for (const [q, r] of W) F.mark((x, y, z) => Math.hypot(x - q.p[0], y - q.p[1], z - q.p[2]) - r * 1.12, mixc('#d79a62', '#8a5230', (r * 97) % 1));
  F.mark((x, y, z, nx, ny) => { const a = Math.abs(x), yy = hd.y - 0.04 + 0.055 * sm(0.08, 0.36, a); return z > hd.z - 0.02 ? Math.abs(y - yy) - 0.0085 : 1; }, '#3a1c14');
  F.mesh(B, { cell: 0.043 * D, fine: [{ box: [h(-0.45, -0.14, 0.02), h(0.45, 0.34, 0.45)], cell: 0.0285 * D }, { box: [[-0.8, -0.02, -0.9], [0.8, 0.1, 0.9]], cell: 0.03 * D }] });
  const J = new Flesh(rig, { k: 0.05 }); J.ball(h(0, -0.075, 0.07), [0.31, 0.075, 0.23], { bone: 'jaw' }); J.ball(h(0.17, -0.09, 0.02), [0.12, 0.09, 0.12], { bone: 'jaw', both: 1 }); J.paint(() => P.belly); J.mark((x, y, z, nx, ny) => 0.6 - ny, '#c8505c'); J.mesh(B, { cell: 0.044 * D });
  for (const [q, r] of W) if (r > 0.05) { const p = q.p.map((v, i) => v + q.n[i] * r * 0.82); G.orb(r * 0.62, glow, { bone: p[2] > 0 ? 'chest' : 'body', pos: mv(rig, p[2] > 0 ? 'chest' : 'body', p), scale: [1, 0.8, 1] }, 8, 5); }
  for (const sx of [1, -1]) { const n = [sx * 0.55, 0.12, 0.83], p = h(sx * 0.2 + n[0] * 0.118, 0.19 + n[1] * 0.118, 0.09 + n[2] * 0.118); eye(B, G, p, n, sx, { bulge: 1.15, w: 0.076, up: 0.056, lo: 0.046, lw: 0.014, tilt: 0.12, frown: 0.55, col: P.eyes, iris: '#ff9a2a', irisR: 0.05, pupil: 'slit', line: '#2a1610' }); G.orb(0.0, glow, { bone: 'head' }, 3, 2); }
  c.F = F; c.h = h;
}

// ---------------------------------------------------------------- 수달: 긴 허리, 짧은 다리, 넓적한 머리와 굵은 꼬리
function otter(c) {
  const { B, G, rig, H, s, P, K } = c, D = c.det, F = new Flesh(rig, { k: 0.08 }), hd = rig.world[rig.index.head], h = (x, y, z) => [hd.x + x * K, hd.y + y * K, hd.z + z * K], bz = s.zB, fz = s.zF, base = P.body, back = P.back, belly = P.belly;
  F.ball([0, H + 0.01, bz], [0.145, 0.15, 0.19], { bone: 'body' });
  F.limb([0, H + 0.03, bz + 0.1], [0, H + 0.025, 0.04], 0.142, 0.138, { bone: 'body', k: 0.1, sq: [1, 1.04, 1] });
  F.ball([0, H + 0.005, fz * 0.62], [0.142, 0.152, 0.23], { bone: 'chest', k: 0.12 });
  legs(c, F, { hock: 0.03 });
  F.limb([0, H + 0.045, fz + 0.02], [0, hd.y - 0.02, hd.z - 0.05], 0.132, 0.112, { bone: 'neck', k: 0.12, sq: [0.98, 1, 1] });
  // 머리: 납작한 정수리, 통통한 뺨, 짧고 뭉툭한 주둥이
  F.ball(h(0, 0.035, 0.0), [0.112 * K, 0.08 * K, 0.122 * K], { bone: 'head', k: 0.05 });
  F.ball(h(0.056, 0.0, 0.05), [0.06 * K, 0.056 * K, 0.066 * K], { bone: 'head', both: 1, k: 0.05 });
  F.ball(h(0, 0.012, 0.115), [0.054 * K, 0.042 * K, 0.06 * K], { bone: 'head', k: 0.05 });
  F.ball(h(0.03, -0.006, 0.142), [0.036 * K, 0.031 * K, 0.034 * K], { bone: 'head', both: 1, k: 0.02 });
  F.ball(h(0, 0.026, 0.168), [0.03 * K, 0.02 * K, 0.016 * K], { bone: 'head', k: 0.012 });
  F.ball(h(0.096, 0.07, -0.052), [0.023 * K, 0.027 * K, 0.014 * K], { bone: 'head', both: 1, k: 0.016 });
  const inHead = (y, z) => z > hd.z - 0.09 * K && y > hd.y - 0.15 * K;
  F.paint((x, y, z, nx, ny) => (inHead(y, z) ? mixc(base, back, sm(0.03, 0.1, (y - hd.y) / K) * 0.7) : mixc(base, back, sm(0.1, 0.85, ny) * sm(H - 0.03, H + 0.1, y) * 0.9)));
  // 뺨과 목, 가슴은 크림빛. 배로 가며 옅어진다
  F.mark((x, y, z) => {
    if (inHead(y, z)) { const a = Math.abs(x) / K, u = (y - hd.y) / K, w = (z - hd.z) / K; return u - (0.006 + 0.022 * sm(0.03, 0.09, a) - 0.018 * sm(0.09, 0.13, w)) + 0.004 * Math.sin(w * 80); }
    if (z > fz - 0.06) { const t = cl((z - fz) / (hd.z - fz), 0, 1); return y - lerp(H - 0.04, hd.y - 0.04, t) + 0.01 * Math.sin(x * 60 + z * 20) + Math.abs(x) * 0.35; }
    return y - (H - 0.098) + 0.008 * Math.sin(z * 50) + (Math.abs(x) > s.sw * 0.8 ? 0.2 : 0);
  }, belly);
  F.mark((x, y, z) => { const w = (z - hd.z) / K; return Math.hypot(x / K / 0.033, ((y - hd.y) / K - 0.03) / 0.02, (w - 0.172) / 0.022) - 1; }, P.nose);
  F.mark((x, y, z) => { const a = Math.abs(x) / K, w = (z - hd.z) / K, u = (y - hd.y) / K; return w < 0.11 || u > 0.014 || u < -0.034 ? 1 : Math.min(u > -0.022 ? a - 0.0026 : 1, Math.abs(u + 0.024 - a * 0.22) - 0.0026 + (a > 0.042 ? 1 : 0)); }, '#4a2c22');
  F.mark((x, y, z) => { const a = Math.abs(x) / K; return Math.hypot((a - 0.1) / 0.013, ((y - hd.y) / K - 0.071) / 0.017, ((z - hd.z) / K + 0.034) / 0.013) - 1; }, P.earIn);
  F.mesh(B, { cell: 0.031 * D, fine: [{ box: [[-0.16, -0.12, -0.08], [0.16, 0.13, 0.21]].map((v) => h(...v)), cell: 0.0145 * K * D }, { box: [[-0.07, -0.06, 0.1], [0.07, 0.055, 0.2]].map((v) => h(...v)), cell: 0.0075 * K * D }, { box: [[-0.5, -0.02, -0.8], [0.5, s.pawH * 2, 0.8]], cell: s.paw[0] * 0.26 * D }] });
  const J = new Flesh(rig, { k: 0.03 }); J.limb(h(0, -0.036, 0.04), h(0, -0.032, 0.125), 0.044 * K, 0.026 * K, { bone: 'jaw', sq: [0.9, 1.5, 1] }); J.paint(() => belly); J.mark((x, y, z, nx, ny) => 0.55 - ny, '#a8505a'); J.mesh(B, { cell: 0.018 * K * D });
  for (const sx of [1, -1]) {
    const q = F.hit(h(sx * 0.02, 0.043, 0.03), [sx * 0.5, 0.05, 0.86]);
    eye(B, G, q.p.map((v, i) => v + q.n[i] * 0.005 * K), [q.n[0] * 0.7 + sx * 0.1, q.n[1] * 0.4 + 0.1, q.n[2] * 0.8 + 0.4], sx, { bulge: 1.6, w: 0.0262 * K, up: 0.0245 * K, lo: 0.021 * K, lw: 0.0075 * K, tilt: 0.1, frown: 0, col: '#fff3df', iris: P.eyes, irisR: 0.0225 * K, pupil: 'round', pc: '#160e0a', line: P.lid });
    for (let i = 0; i < 4; i++) lock(B, F, { p: h(sx * 0.052, 0.002 - i * 0.009, 0.15), n: [sx * 0.7, 0, 0.7] }, [sx, 0.16 - i * 0.16, 0.1], { len: 0.115 * K, w: 0.0021 * K, th: 0.0021 * K, up: 0.2, bend: [0, -0.3, -0.35], col: '#ffffff', bone: 'head', row: 3, sink: 0 });
  }
  // 물에 젖어 뭉친 털: 목덜미와 등줄기, 엉덩이에만 조금
  const L = (p, d, dir, o) => lock(B, F, F.hit(p, d), dir, o);
  for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) { const t = r / 3 + 0.1, a = (i / 5) * 2.6 - 1.3, z = lerp(hd.z - 0.08, fz - 0.02, t), y = lerp(hd.y, H + 0.03, t); L([0, y, z], [Math.sin(a), Math.cos(a), -0.1], [Math.sin(a) * 0.25, -0.1, -1], { len: 0.085, w: 0.032, up: 0.12, bend: [0, -0.15, 0], col: Math.abs(a) < 0.8 ? back : base, tip: P.tuft }); }
  for (let i = 0; i < 7; i++) L([0, H, lerp(fz * 0.6, bz - 0.06, i / 6)], [i % 2 ? 0.16 : -0.16, 1, 0], [i % 2 ? 0.1 : -0.1, 0, -1], { len: 0.09, w: 0.03, up: 0.12, col: back, tip: P.tuft });
  for (const sx of [1, -1]) for (let i = 0; i < 3; i++) L(h(0, 0.01 - i * 0.022, 0.0), [sx, 0.1 - i * 0.4, 0.1], [sx * 0.6, -0.4, -0.7], { len: 0.07 * K, w: 0.024 * K, up: 0.22, col: belly, bone: 'head' });
  tails(c, (t) => 0.082 * (1 - 0.68 * Math.pow(t, 0.9)) * (t > 0.92 ? 0.7 : 1), { r: 0.06, cell: 0.032 * D, n: 11, paint: (u, nx, ny) => mixc(mixc(base, back, sm(0, 0.8, ny)), belly, sm(-0.3, -0.8, ny) * (1 - u) * 0.6), lockCol: () => back, locks: [0, 1, 2].map((i) => [0.93, i * 2.09, 1.3, 0.34, 0]) });
  c.F = F; c.h = h;
}

export function sculpt(c) {
  c.det = c.det || 1;
  const fn = c.look.iron ? ironBeast : { wolf: canine, fox: canine, tiger: feline, boar, deer, toad, otter, ox: oxen }[c.kind] || LATE_SCULPT[c.kind]; if (!fn) return false;
  fn(c);
  return true;
}

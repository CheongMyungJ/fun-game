// 새로 드러난 땅의 네발짐승: 엄니 바다코끼리, 큰뿔 산양, 유리 고슴도치. monster.js 의 네 발 뼈대를 쓴다(LATE_QUAD, LATE_PAL, LATE_SCULPT)
import { Builder, mix } from './util.js';
import { Flesh, eye, lock, stroke, sm as sst } from './flesh.js';
import { horned, ear, tails, legs } from './beasts.js';

const TAU = Math.PI * 2, PI = Math.PI, lerp = (a, b, t) => a + (b - a) * t, cl = (v, a, b) => (v < a ? a : v > b ? b : v), mixL = (a, b, t) => [a, b, cl(t, 0, 1)];
const fl = (x) => x - Math.floor(x), rnd = (i, s = 1) => fl(Math.sin(i * 127.1 + s * 311.7) * 43758.5453);
const hoofS = { legF: [0.05, 0, 0], shinF: [-0.08, 0, 0], legB: [-0.2, 0, 0], shinB: [0.35, 0, 0] };

export const LATE_QUAD = {
  walrus: {
    legU: 0.15, legD: 0.13, sw: 0.27, zF: 0.36, zB: -0.42, legR: [0.13, 0.085, 0.07], paw: [0.13, 0.04, 0.22], pawH: 0.04, haunch: 0.15, shoulder: 0.15,
    body: [[-0.6, 0.02, 0.16, 0.16], [-0.3, 0.05, 0.34, 0.32], [0, 0.1, 0.39, 0.37]],
    neckAt: [0.22, 0.42], headAt: [0.13, 0.2], jawAt: [-0.12, 0.1], eyesAt: [0.07, 0.14], headK: 1.15,
    tailAt: [-0.02, -0.74], tailSway: 0.12, tailF: 1.2, tail: [[[0, -0.25, -1], [0, -0.1, -1]], [0.16, 0.16]],
    stance: { body: [-0.1, 0, 0], neck: [-0.05, 0, 0], head: [0.12, 0, 0], legF: [-0.1, 0, 0], shinF: [0.2, 0, 0], legB: [0.7, 0, 0], shinB: [0.5, 0, 0] },
  },
  ram: {
    legU: 0.32, legD: 0.3, sw: 0.16, zF: 0.32, zB: -0.36, legR: [0.1, 0.064, 0.05], paw: [0.058, 0.055, 0.09], pawH: 0.05, haunch: 0.16, shoulder: 0.14,
    body: [[-0.55, 0.05, 0.14, 0.15], [-0.3, 0.03, 0.23, 0.24], [0, 0.03, 0.24, 0.25]],
    neckAt: [0.15, 0.38], headAt: [0.25, 0.22], jawAt: [-0.1, 0.09], eyesAt: [0.05, 0.1], headK: 1.15,
    tailAt: [0.12, -0.54], tailSway: 0.3, tailF: 4, tail: [[[0, -0.3, -1], [0, -1, -0.6]], [0.07, 0.09]], stance: { neck: [0.05, 0, 0], ...hoofS },
  },
  hog: {
    legU: 0.12, legD: 0.11, sw: 0.17, zF: 0.26, zB: -0.26, legR: [0.075, 0.056, 0.046], paw: [0.066, 0.034, 0.12], pawH: 0.036, haunch: 0.11, shoulder: 0.09,
    body: [[-0.4, 0.03, 0.14, 0.14], [-0.2, 0.1, 0.3, 0.29], [0, 0.12, 0.32, 0.31]],
    neckAt: [0.05, 0.3], headAt: [0.02, 0.16], jawAt: [-0.055, 0.1], eyesAt: [0.05, 0.12], headK: 1.2,
    tailAt: [0.0, -0.42], tailSway: 0.2, tailF: 4, stance: { neck: [0.02, 0, 0], legF: [0.05, 0, 0], shinF: [-0.08, 0, 0], legB: [-0.2, 0, 0], shinB: [0.36, 0, 0] },
  },
};
export const LATE_PAL = {
  walrus: (l) => ({ body: l.body, back: '#5e4640', belly: l.belly, leg: '#6e524a', paw: '#4a3632', muzzle: '#d8b49c', earIn: '#a06a5a', nose: '#33211f', eyes: l.eyes, lid: '#3a2622' }),
  ram: (l) => ({ body: l.body, back: '#cdbfa6', belly: l.belly, leg: '#6a5444', paw: '#2c2320', muzzle: '#5a4638', earIn: '#d8a090', nose: '#1f1716', eyes: l.eyes, lid: '#2c2320' }),
  hog: (l) => ({ body: l.body, back: '#38386a', belly: l.belly, leg: '#8a8cc0', paw: '#4a4a80', muzzle: '#e8eaff', earIn: '#ffb8d0', nose: '#2a2a50', eyes: l.eyes, lid: '#2a2a50', glow: l.glow }),
};
const put = (c) => { const { B, G, rig, H, s, P, K } = c, hd = rig.world[rig.index.head]; return { B, G, rig, H, s, P, K, D: c.det || 1, hd, h: (x, y, z) => [hd.x + x * K, hd.y + y * K, hd.z + z * K], bz: s.zB, fz: s.zF, at: (b, p) => { const w = rig.world[rig.index[b]]; return [p[0] - w.x, p[1] - w.y, p[2] - w.z]; } }; };

// ================================================================== 엄니 바다코끼리: 주름진 큰 몸, 솔 같은 수염, 얼음을 찍는 긴 엄니
function walrus(c) {
  const { B, G, rig, H, s, P, K, D, hd, h, bz, fz } = put(c), F = new Flesh(rig, { k: 0.12, ao: 0.42 }), W = (n) => { const w = rig.world[rig.index[n]]; return [w.x, w.y, w.z]; };
  F.ball([0, H + 0.1, 0.12], [0.4, 0.37, 0.42], { bone: 'body' }); F.ball([0, H + 0.02, bz + 0.05], [0.31, 0.27, 0.36], { bone: 'body', k: 0.15 }); F.limb([0, H - 0.02, bz - 0.15], [0, H - 0.08, bz - 0.42], 0.19, 0.1, { bone: 'body', k: 0.12 }); F.ball([0, H + 0.16, fz], [0.36, 0.38, 0.3], { bone: 'chest', k: 0.14 }); F.ball([0, H - 0.02, fz + 0.12], [0.3, 0.2, 0.2], { bone: 'chest', k: 0.12 });
  F.limb([0, H + 0.24, fz + 0.12], [0, hd.y - 0.01, hd.z - 0.06], 0.31, 0.23, { bone: 'neck', k: 0.13 });
  for (let i = 0; i < 3; i++) F.tube(Array.from({ length: 7 }, (_, j) => { const a = PI * (0.12 + 0.76 * (j / 6)) + PI, r = 0.3 - i * 0.012; return [Math.cos(a) * r, H + 0.24 + i * 0.05 + Math.sin(a) * r * 0.9, fz + 0.16 + i * 0.055]; }), Array(7).fill(0.042), { bone: 'neck', k: 0.035 });
  // 지느러미발
  { const J = W('legFL'), A = W('pawFL'); F.limb([J[0], J[1] + 0.05, J[2]], [A[0] + 0.04, A[1] + 0.03, A[2] + 0.02], 0.12, 0.075, { bone: 'legFL', both: 1, k: 0.09 }); F.ball([A[0] + 0.09, 0.04, A[2] + 0.1], [0.15, 0.038, 0.17], { bone: 'pawFL', both: 1, k: 0.05, rot: [0, 0.5, 0.08] }); for (let i = 0; i < 4; i++) F.limb([A[0] + 0.05 + i * 0.045, 0.045, A[2] + 0.12], [A[0] + 0.1 + i * 0.075, 0.03, A[2] + 0.28 - i * 0.045], 0.036, 0.022, { bone: 'pawFL', both: 1, k: 0.02 }); }
  { const J = W('legBL'), A = W('pawBL'); F.limb([J[0] * 0.8, J[1] - 0.02, J[2] - 0.05], [A[0] * 0.85, A[1] + 0.05, A[2] - 0.12], 0.12, 0.07, { bone: 'legBL', both: 1, k: 0.1 }); F.ball([A[0] * 0.95, 0.05, A[2] - 0.24], [0.11, 0.035, 0.19], { bone: 'pawBL', both: 1, k: 0.05, rot: [0, -0.35, 0] }); for (let i = 0; i < 4; i++) F.limb([A[0] * 0.8 + i * 0.035, 0.05, A[2] - 0.28], [A[0] * 0.78 + i * 0.072, 0.03, A[2] - 0.46 + Math.abs(i - 1.5) * 0.03], 0.034, 0.018, { bone: 'pawBL', both: 1, k: 0.02 }); }
  // 머리: 둥근 정수리, 두 덩이로 부푼 수염판
  F.ball(h(0, 0.08, 0.02), [0.155 * K, 0.145 * K, 0.17 * K], { bone: 'head', k: 0.08 }); F.ball(h(0.075, -0.035, 0.17), [0.095 * K, 0.088 * K, 0.085 * K], { bone: 'head', both: 1, k: 0.025 }); F.ball(h(0, 0.035, 0.2), [0.055 * K, 0.04 * K, 0.045 * K], { bone: 'head', k: 0.03 }); F.ball(h(0.1, 0.13, 0.1), [0.05 * K, 0.024 * K, 0.05 * K], { bone: 'head', both: 1, k: 0.03, rot: [0.3, 0.4, 0.2] }); F.ball(h(0.11, 0.085, 0.145), 0.03 * K, { bone: 'head', both: 1, k: 0.04, cut: 1 });
  F.paint((x, y, z, nx, ny, nz) => {
    if (z > hd.z - 0.05 * K && y > hd.y - 0.22 * K) { const u = (y - hd.y) / K, w = (z - hd.z) / K, m = sst(0.09, 0.16, w) * sst(0.075, 0.03, u); return mixL([P.body, P.back, 0.4 * sst(0.3, 0.9, ny)], P.muzzle, m); }
    const wr = Math.pow(Math.abs(Math.sin(z * 26 + Math.sin(x * 9) * 1.2 + y * 6)), 10) * sst(-0.3, 0.4, ny), sp = Math.sin(x * 21 + z * 13) * Math.sin(z * 17 - y * 11) > 0.62 ? 0.35 : 0; return mixL(mixL(P.body, P.belly, sst(0.1, -0.65, ny) * 0.85 + sp * 0.5), P.back, 0.75 * sst(0.35, 0.95, ny) * 0.6 + 0.4 * wr + 0.5 * sst(0.12, 0.03, y));
  });
  F.mark((x, y, z) => { const w = (z - hd.z) / K, u = (y - hd.y) / K; return w < 0.2 ? 1 : Math.hypot((Math.abs(x) / K - 0.024) / 0.014, (u - 0.045) / 0.017) - 1; }, P.nose);
  F.mesh(B, { cell: 0.056 * D, fine: [{ box: [[-0.24, -0.2, -0.1], [0.24, 0.26, 0.32]].map((v) => h(...v)), cell: 0.024 * D }, { box: [[-0.75, -0.02, -1.05], [0.75, 0.11, 0.8]], cell: 0.03 * D }] });
  const J = new Flesh(rig, { k: 0.04 }); J.limb(h(0, -0.115, 0.03), h(0, -0.13, 0.17), 0.075 * K, 0.055 * K, { bone: 'jaw' }); J.paint(() => P.belly); J.mark((x, y, z, nx, ny) => 0.55 - ny, '#8a3a48'); J.mesh(B, { cell: 0.032 * D });
  for (const sx of [1, -1]) {
    const T = [h(sx * 0.07, -0.07, 0.185), h(sx * 0.088, -0.2, 0.225), h(sx * 0.1, -0.34, 0.235), h(sx * 0.098, -0.47, 0.215), h(sx * 0.085, -0.56, 0.18)]; horned(B, 'head', T, 0.034 * K, '#f4ead2', { n: 10, seg: 9, tip: '#fffdf4', pow: 0.55 });
    B.sweep([0, 1].map((t) => ({ p: put(c).at('head', h(sx * (0.082 + t * 0.004), -0.15 - t * 0.035, 0.212)), r: 0.036 * K, col: '#7ac8e8' })), { seg: 9, bone: 'head', capStart: 'flat', capEnd: 'flat' });      // 엄니에 낀 얼음 고리
    const q = F.hit(h(sx * 0.03, 0.085, 0.05), [sx * 0.62, 0.05, 0.8]); eye(B, G, q.p.map((v, i) => v + q.n[i] * 0.006), [q.n[0] * 0.9, 0.08, q.n[2] + 0.2], sx, { bulge: 1.5, w: 0.036 * K, up: 0.032 * K, lo: 0.024 * K, lw: 0.008 * K, tilt: 0.1, frown: 0.85, col: '#fff4e8', iris: '#5a3a2a', irisR: 0.026 * K, pupil: 'round', pc: P.eyes, line: '#1c1214' });
    if (!Builder.replay) for (let i = 0; i < 22; i++) { const a = i * 2.4, r = Math.sqrt(i / 22), e = F.hit(h(sx * 0.075, -0.035, 0.12), [Math.cos(a) * r * 0.8 + sx * 0.12, Math.sin(a) * r * 0.75 - 0.12, 1]); lock(B, F, e, [sx * (0.35 + 0.3 * Math.abs(Math.cos(a))), -0.8, 0.5], { len: 0.12 * K * (0.8 + 0.5 * rnd(i)), w: 0.0062 * K, th: 0.0062 * K, up: 1.1, bend: [0, -0.55, 0], col: '#f6e8cc', tip: '#fffaf0', bone: 'head', line: false }); }
  }
  // 등의 흉터와 얼어붙은 눈, 목에 걸린 끊어진 닻줄
  if (!Builder.replay) { for (const [z, x0, x1] of [[0.18, 0.1, 0.3], [0.08, 0.14, 0.32], [-0.02, 0.1, 0.26]]) stroke(B, F, [[[0, H + 0.1, z], [x0, 1, 0]], [[0, H + 0.1, z - 0.05], [x1 * 2.6, 0.8, 0]]], 0.012, '#d8a894', { fat: 1, n: 8 });
    for (let i = 0; i < 9; i++) { const q = F.hit([0, H + 0.15, 0.3 - i * 0.1], [(rnd(i) - 0.5) * 0.7, 1, 0]); B.orb(0.07 + rnd(i, 2) * 0.05, '#f4faff', { bone: i < 2 ? 'chest' : 'body', pos: put(c).at(i < 2 ? 'chest' : 'body', q.p), scale: [1.3, 0.3, 1.1], color2: '#cfe4f6' }, 9, 6); }
    for (const o of [0, PI]) B.sweep(Array.from({ length: 41 }, (_, i) => { const a = (i / 40) * TAU, b = a * 10 + o, q = F.hit([0, H + 0.2, fz + 0.1], [Math.cos(a), Math.sin(a), -Math.sin(a) * 0.3]), e = 0.024 + Math.cos(b) * 0.014; return { p: put(c).at('neck', [q.p[0] + q.n[0] * e, q.p[1] + q.n[1] * e, q.p[2] + q.n[2] * e + Math.sin(b) * 0.016]), r: 0.02, col: o ? '#c8a468' : '#8a6a3c' }; }), { seg: 5, bone: 'neck', ref: [0, 0, 1] }); }
  tails(c, (t) => 0.06 * (1 - 0.8 * t), { r: 0.05, cell: 0.036, n: 4, paint: (u) => mixL(P.body, P.back, u), lockCol: () => P.back, locks: [] }); c.F = F; c.h = h;
}

// ================================================================== 큰뿔 산양: 구름 같은 털, 한 바퀴 돌아 감긴 뿔, 벼랑을 딛는 굽
function ram(c) {
  const { B, G, rig, H, s, P, K, D, hd, h, bz, fz, at } = put(c), F = new Flesh(rig, { k: 0.08, ao: 0.42 });
  F.ball([0, H + 0.04, bz + 0.02], [0.21, 0.23, 0.22], { bone: 'body' }); F.limb([0, H + 0.03, bz + 0.12], [0, H + 0.02, 0.08], 0.22, 0.235, { bone: 'body', k: 0.12 }); F.ball([0, H + 0.03, fz * 0.75], [0.235, 0.27, 0.25], { bone: 'chest', k: 0.12 }); legs(c, F, { hoof: 1, hock: 0.07 }); F.limb([0, H + 0.12, fz + 0.06], [0, hd.y - 0.02, hd.z - 0.07], 0.2, 0.13, { bone: 'neck', k: 0.1 });
  // 뭉게뭉게한 털: 몸통과 목에 작은 덩이를 촘촘히 붙인다
  for (let i = 0; i < 46; i++) { const t = (i + 0.5) / 46, z = lerp(bz - 0.12, fz + 0.12, fl(i * 0.618)), a = -PI * 0.68 + t * PI * 1.36, r = 0.24, b = z > 0.16 ? 'chest' : 'body', x = Math.sin(a) * r * (1 - 0.3 * Math.pow(Math.abs(z / 0.55), 3)), y = H + 0.03 + Math.cos(a) * r * 1.04; if (x > 0.02) F.ball([x, y, z], 0.07 + 0.022 * rnd(i), { bone: b, both: 1, k: 0.022 }); else if (Math.abs(x) <= 0.02) F.ball([0, y, z], 0.08, { bone: b, k: 0.022 }); }
  for (let i = 0; i < 14; i++) { const t = i / 13, a = 0.3 + (i % 4) * 0.8, y = lerp(H + 0.1, hd.y - 0.03, t), z = lerp(fz + 0.08, hd.z - 0.09, t), r = lerp(0.17, 0.105, t); F.ball([Math.sin(a) * r, y + Math.cos(a) * r * 0.9, z], 0.062, { bone: 'neck', both: 1, k: 0.02 }); }
  // 머리: 긴 콧등의 짙은 얼굴
  F.ball(h(0, 0.045, 0.0), [0.1 * K, 0.1 * K, 0.115 * K], { bone: 'head', k: 0.05 }); F.limb(h(0, 0.03, 0.06), h(0, -0.06, 0.23), 0.078 * K, 0.052 * K, { bone: 'head', k: 0.05, sq: [0.94, 1.15, 1] }); F.ball(h(0, -0.075, 0.245), [0.05 * K, 0.04 * K, 0.036 * K], { bone: 'head', k: 0.025 }); F.ball(h(0.066, 0.055, 0.075), [0.035 * K, 0.018 * K, 0.04 * K], { bone: 'head', both: 1, k: 0.025, rot: [0.5, 0.5, 0.2] }); F.ball(h(0.075, 0.025, 0.1), 0.024 * K, { bone: 'head', both: 1, k: 0.035, cut: 1 }); F.ball(h(0.026, -0.058, 0.278), [0.012 * K, 0.009 * K, 0.014 * K], { bone: 'head', both: 1, k: 0.008, cut: 1 });
  for (let i = 0; i < 7; i++) { const a = -1.2 + i * 0.4; F.ball(h(Math.sin(a) * 0.075, 0.125 + Math.cos(a) * 0.02, -0.005 + 0.02 * Math.cos(a * 2)), 0.042 * K, { bone: 'head', k: 0.012 }); }
  F.paint((x, y, z, nx, ny) => {
    if (z > hd.z - 0.06 * K && y > hd.y - 0.2 * K) { const w = (z - hd.z) / K, u = (y - hd.y) / K; return u > 0.085 && w < 0.05 ? mixL(P.body, '#ffffff', 0.5 * ny) : mixL(mixL(P.muzzle, '#8a7262', 0.6 * Math.exp(-Math.pow(x / K / 0.022, 2)) * sst(0.05, 0.12, w)), '#e8dcc8', sst(0.215, 0.26, w) * 0.85); }
    const leg = sst(H - 0.24, H - 0.31, y); if (leg > 0) return mixL(P.body, P.leg, leg); return mixL(mixL(P.body, P.belly, 0.6 * sst(0.2, 0.9, ny)), P.back, 0.75 * sst(0.05, -0.75, ny) + 0.25 * Math.max(0, Math.sin(x * 30 + z * 26)));
  });
  F.mark((x, y) => y - s.paw[1] * 1.05, P.paw); F.mark((x, y, z) => { const w = (z - hd.z) / K, u = (y - hd.y) / K; return w < 0.245 ? 1 : Math.hypot((Math.abs(x) / K - 0.024) / 0.013, (u + 0.055) / 0.013) - 1; }, P.nose); F.mark((x, y, z) => { const w = (z - hd.z) / K, u = (y - hd.y) / K; return w < 0.17 || Math.abs(x) / K > 0.045 ? 1 : Math.abs(u + 0.098 + 6 * (x / K) * (x / K)) - 0.004; }, P.nose);
  F.mesh(B, { cell: 0.042 * D, fine: [{ box: [[-0.16, -0.15, -0.09], [0.16, 0.2, 0.31]].map((v) => h(...v)), cell: 0.02 * D }, { box: [[-0.5, -0.02, -0.7], [0.5, 0.13, 0.7]], cell: 0.025 * D }] });
  const J = new Flesh(rig, { k: 0.03 }); J.limb(h(0, -0.085, 0.05), h(0, -0.115, 0.2), 0.045 * K, 0.034 * K, { bone: 'jaw', sq: [1, 0.8, 1] }); J.paint(() => '#c8b8a0'); J.mark((x, y, z, nx, ny) => 0.6 - ny, '#8a3a48'); J.mesh(B, { cell: 0.026 * D });
  for (const sx of [1, -1]) {
    // 뿔: 이마에서 뒤로 넘어가 귀를 감고 앞으로 한 바퀴. 마디 주름이 있다
    const N = 34, C = h(sx * 0.17, 0.045, -0.045), R = Array.from({ length: N + 1 }, (_, i) => { const t = i / N, a = PI * 0.62 + t * TAU * 1.12, rr = lerp(0.165, 0.07, Math.pow(t, 0.8)) * K, x = C[0] + sx * (-0.085 + 0.3 * Math.pow(t, 1.25)) * K * 0.72, w = lerp(0.075, 0.012, Math.pow(t, 0.85)) * K * (1 + 0.085 * (i % 2)); return { p: at('head', [x, C[1] + Math.sin(a) * rr, C[2] - Math.cos(a) * -rr]), rx: w * 0.86, rz: w, col: mix(i % 2 ? '#c8a878' : '#8a6a48', '#4a3626', Math.pow(t, 2) * 0.8) }; }); B.sweep(R, { seg: 10, bone: 'head', ref: [sx, 0, 0], capStart: 'round', capEnd: 'round' });
    const q = F.hit(h(sx * 0.02, 0.03, 0.06), [sx * 0.85, 0.05, 0.55]); eye(B, G, q.p.map((v, i) => v + q.n[i] * 0.006), [q.n[0] + sx * 0.05, 0.08, q.n[2] + 0.35], sx, { bulge: 1.7, w: 0.036 * K, up: 0.028 * K, lo: 0.02 * K, lw: 0.0085 * K, tilt: 0.22, frown: 0.95, col: P.eyes, iris: '#fff0b0', irisR: 0.024 * K, pupil: 'slit', pc: '#1c1210', line: '#120c0c' });
    ear(B, h(sx * 0.085, 0.035, -0.035), [sx, -0.25, 0.15], [0, -0.3, 1], { h: 0.15, w: 0.042, col: P.muzzle, inn: P.earIn, tip: '#3a2c24' });
  }
  const L = (p, d, dir, o) => lock(B, F, F.hit(p, d), dir, { line: false, ...o });
  for (let i = 0; i < 9; i++) lock(B, J, J.hit(h(0, -0.11, 0.17 - i * 0.008), [((i % 3) - 1) * 0.5, -1, 0.3]), [((i % 3) - 1) * 0.12, -1, -0.1], { len: 0.19 * (0.8 + 0.3 * rnd(i)), w: 0.024, up: 0.2, bend: [0, -0.2, -0.12], col: '#efe8da', tip: '#ffffff', bone: 'jaw', line: false });
  for (let i = 0; i < 16; i++) L([0, H, lerp(fz + 0.14, bz - 0.05, i / 15)], [(i % 2 ? 1 : -1) * 0.75, -0.75, 0], [(i % 2 ? 0.1 : -0.1), -1, -0.1], { len: 0.12, w: 0.034, up: 0.2, col: P.back, tip: P.body });
  tails(c, (t) => 0.05 * (1 - 0.3 * t), { r: 0.05, cell: 0.03, n: 5, paint: () => P.body, lockCol: () => P.belly, locks: [0, 1, 2, 3, 4].map((i) => [0.8, i * 1.26, 1.8, 0.7, 0.1]) }); c.F = F; c.h = h;
}

// ================================================================== 유리 고슴도치: 등에 별유리 가시가 촘촘하다. 가시마다 다른 빛이 돈다
function hog(c) {
  const { B, G, rig, H, s, P, K, D, hd, h, bz, fz, at } = put(c), F = new Flesh(rig, { k: 0.09, ao: 0.4 });
  F.ball([0, H + 0.11, -0.05], [0.31, 0.28, 0.37], { bone: 'body' }); F.ball([0, H + 0.05, bz], [0.24, 0.2, 0.2], { bone: 'body', k: 0.1 }); F.ball([0, H + 0.07, fz * 0.7], [0.27, 0.24, 0.23], { bone: 'chest', k: 0.12 }); legs(c, F, { hock: 0.03 }); F.limb([0, H + 0.05, fz + 0.04], [0, hd.y, hd.z - 0.05], 0.2, 0.15, { bone: 'neck', k: 0.09 });
  F.ball(h(0, 0.025, 0.0), [0.13 * K, 0.115 * K, 0.13 * K], { bone: 'head', k: 0.06 }); F.ball(h(0.065, -0.02, 0.05), [0.07 * K, 0.06 * K, 0.07 * K], { bone: 'head', both: 1, k: 0.05 }); F.limb(h(0, 0.0, 0.09), h(0, -0.005, 0.245), 0.062 * K, 0.026 * K, { bone: 'head', k: 0.05 }); F.ball(h(0, 0.008, 0.268), [0.026 * K, 0.022 * K, 0.02 * K], { bone: 'head', k: 0.008 }); F.ball(h(0.07, 0.045, 0.115), 0.026 * K, { bone: 'head', both: 1, k: 0.035, cut: 1 });
  F.paint((x, y, z, nx, ny, nz) => { if (z > hd.z - 0.04 * K) { const u = (y - hd.y) / K, w = (z - hd.z) / K; return mixL(mixL(P.belly, P.muzzle, sst(0.08, 0.2, w)), P.body, sst(0.03, 0.085, u + 0.02 * Math.cos(x / K * 30)) * sst(0.17, 0.08, w)); } const up = sst(-0.25, 0.1, ny + 0.12 * Math.sin(z * 14)); return up > 0.5 ? mixL(P.body, P.back, 0.6 * ny) : mixL(P.belly, P.leg, sst(H - 0.05, 0.03, y) * 0.7); });
  F.mark((x, y, z) => ((z - hd.z) / K > 0.25 ? -1 : 1), P.nose); F.mark((x, y, z) => { const w = (z - hd.z) / K, u = (y - hd.y) / K; return w < 0.1 || w > 0.22 ? 1 : Math.abs(u + 0.034 - (0.2 - w) * 0.12) - 0.0045; }, '#7a5a8a'); F.mark((x, y, z) => { const w = (z - hd.z) / K, u = (y - hd.y) / K; return Math.hypot((Math.abs(x) / K - 0.1) / 0.026, (u + 0.012) / 0.02, (w - 0.09) / 0.05) - 1; }, '#ffb8d8');
  F.mesh(B, { cell: 0.045 * D, fine: [{ box: [[-0.17, -0.11, -0.05], [0.17, 0.17, 0.31]].map((v) => h(...v)), cell: 0.02 * D }, { box: [[-0.5, -0.02, -0.6], [0.5, 0.09, 0.6]], cell: 0.024 * D }] });
  const J = new Flesh(rig, { k: 0.03 }); J.limb(h(0, -0.045, 0.06), h(0, -0.032, 0.19), 0.042 * K, 0.018 * K, { bone: 'jaw', sq: [1, 0.8, 1] }); J.paint(() => P.belly); J.mark((x, y, z, nx, ny) => 0.6 - ny, '#a84a78'); J.mesh(B, { cell: 0.022 * D });
  for (const sx of [1, -1]) {
    const q = F.hit(h(sx * 0.02, 0.045, 0.06), [sx * 0.62, 0.05, 0.8]); eye(B, G, q.p.map((v, i) => v + q.n[i] * 0.006), [q.n[0] * 0.85, 0.08, q.n[2] + 0.2], sx, { bulge: 1.4, w: 0.034 * K, up: 0.036 * K, lo: 0.026 * K, lw: 0.008 * K, tilt: 0.16, frown: 0.6, col: '#ffffff', iris: '#5a3ab8', iris2: '#a07af0', irisR: 0.027 * K, pupil: 'round', pc: '#1a1240', line: '#1c1a40' });
    ear(B, h(sx * 0.085, 0.085, 0.0), [sx * 0.8, 0.75, -0.1], [sx * 0.2, 0, 1], { h: 0.085 * K, w: 0.045 * K, round: 1, col: P.leg, inn: P.earIn });
  }
  // 가시: 여섯모 유리 기둥. 뒤로 누웠고, 셋에 하나는 속에서 빛난다
  if (!Builder.replay) { const CT = [['#9fe8ff', '#e8fbff'], ['#b8a0ff', '#f0e8ff'], ['#7ab4ff', '#e0f0ff'], ['#8ff0d0', '#e8fff6'], ['#ffb0e8', '#fff0fa']]; let i = 0; for (let r = 0; r < 9; r++) { const v = r / 8, n = Math.round(9 + 6 * Math.sin(PI * (0.12 + 0.76 * v))); for (let j = 0; j < n; j++, i++) { const a = ((j + (r % 2) * 0.5) / (n - 0.5) - 0.5) * PI * 1.12, z = lerp(fz + 0.15, bz - 0.16, v), q = F.hit([0, H + 0.08, z], [Math.sin(a), Math.cos(a), v > 0.85 ? -0.6 : v < 0.1 ? 0.25 : 0]); if (q.p[1] < H - 0.02) continue; const l = (0.24 + 0.2 * Math.sin(PI * (0.15 + 0.7 * v))) * (0.8 + 0.35 * rnd(i)), d = [q.n[0] * 0.9, q.n[1] * 0.85 + 0.1, q.n[2] * 0.5 - 0.62 + (1 - v) * 0.15], m = Math.hypot(...d), u = d.map((e) => e / m), [c0, c1] = CT[(i * 7) % 5], b = z > 0.12 ? 'chest' : 'body', P0 = (t) => at(b, q.p.map((e, k) => e + u[k] * l * t - q.n[k] * 0.02)), w = 0.03 + 0.012 * rnd(i, 3); (i % 3 ? B : G).sweep([[0, 0.8, mix(c0, P.back, 0.45)], [0.2, 1, c0], [0.72, 0.82, mix(c0, c1, 0.5)], [1, 0.05, c1]].map(([t, k, col]) => ({ p: P0(t), r: w * k, col })), { seg: 5, bone: b, capStart: null, capEnd: 'flat' }); } } }
  tails(c, (t) => 0.03 * (1 - 0.6 * t), { r: 0.03, cell: 0.024, n: 4, paint: () => P.belly, lockCol: () => P.belly, locks: [] }); c.F = F; c.h = h;
}
export const LATE_SCULPT = { walrus, ram, hog };

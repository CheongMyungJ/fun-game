// 섬거북: 등에 산을 진 거북. 1/10 크기로 빚어 10배로 세운다(1 = 10m)
//   등딱지 윗면은 shared/titan.js 의 shellAt 을 그대로 써서, 사람이 딛는 높이와 보이는 땅이 꼭 맞는다
//   setForm(f) 로 다리 꺾임·주저앉음·잠·풀려남·뽑힌 쇠못을 한꺼번에 받는다. deckY(x, z) 등 위의 높이, at(본, ...) 본의 자리
import * as THREE from 'three';
import { Builder, RigModel, makeRig, makePose, compileAction, mix, rng } from './util.js';
import { shade, blinkEyes, SIDES } from './monster.js';
import { Flesh, eye, lock, sm as sst } from './flesh.js';
import { rockBlob } from './propkit.js';
import { TITAN, TF, tfOut, tfHot, shellAt } from '@shared/titan.js';

const TAU = Math.PI * 2, PI = Math.PI, { sin, cos, abs, hypot, min, max, atan2, acos, sqrt } = Math;
const cl = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, mixL = (a, b, t) => [a, b, cl(t, 0, 1)], ease = (t) => t * t * (3 - 2 * t);
const K = 0.1, A = TITAN.a * K, L = TITAN.b * K, CY = TITAN.stand * K, SINK = (TITAN.stand - TITAN.low) * K, LA = 0.34, LB = 0.35;
const skin = (x, z) => shellAt(x / K, z / K, true) * K, top = (x, z) => CY + skin(x, z);
const FEET = TITAN.legs.map(([x, z]) => [x * K, z * K]), HIPS = FEET.map(([x, z]) => [x * 0.69, CY - 0.13, z * 0.72]);
const noise = (x, z, s = 0) => 0.5 + 0.25 * sin(x * 5.1 + z * 3.3 + s) + 0.25 * sin(z * 7.7 - x * 4.2 + s * 2.1);
const fine = (x, z, s = 0) => 0.5 + 0.3 * sin(x * 23 + z * 9 + s) * sin(z * 19 - x * 7) + 0.2 * sin(x * 41 - z * 37 + s);

// 등딱지의 골: 가운데 줄 다섯 장과 양옆 네 장씩
const VZ = [-1.18, -0.66, -0.1, 0.46, 1.02];
function groove(x, z) {
  const ax = abs(x), u = hypot(x / A, z / L), w = 0.36 + 0.05 * cos(z * 11);
  let d = u < 0.92 ? abs(ax - w) : 9;
  for (const v of VZ) { if (ax < w + 0.02) d = min(d, abs(z - v - 0.05 * cos(ax * 9))); else d = min(d, abs(z - v * 1.02 - 0.28 - (ax - w) * (v + 0.28) * 0.24)); }
  return min(d, abs(u - 0.9) * 1.2);
}
// 등의 땅: 이끼와 흙, 테두리로 갈수록 드러나는 등딱지
function shellTop() {
  const N = 50, S = 152, pos = [], col = [], idx = [], c = new THREE.Color(), d = new THREE.Color(), put = (h, k, h2) => { c.set(h); if (h2) c.lerp(d.set(h2), cl(k, 0, 1)); };
  for (let i = 0; i <= N; i++) for (let j = 0; j < S; j++) {
    const k = Math.pow(i / N, 0.86), a = (j / S) * TAU, x = sin(a) * A * k, z = cos(a) * L * k, g = groove(x, z), dent = sst(0.042, 0.006, g);
    pos.push(x, skin(x, z) - 0.026 * dent * sst(0.45, 0.8, k) * sst(1, 0.95, k), z);
    const n = noise(x * 1.6, z * 1.6), f = fine(x, z), P = TITAN.peak, pk = hypot(x / K - P.x, z / K - P.z) / P.r, moss = sst(0.86, 0.6, k + (n - 0.5) * 0.4);
    put('#a08250', f, '#bd9f62'); const ring = 0.5 + 0.5 * sin(g * 110); c.lerp(d.set('#6f5636'), 0.5 * ring * (1 - moss)); c.lerp(d.set('#33281f'), dent * 0.95);
    const gr = new THREE.Color(mix('#5f8f45', '#9cc05c', cl(n * 0.75 + f * 0.35, 0, 1))); if (n < 0.33) gr.lerp(d.set('#b3a068'), sst(0.33, 0.2, n) * 0.75); c.lerp(gr, moss * (1 - dent * 0.35));
    if (pk < 1.35) c.lerp(d.set(mix('#7c8078', '#a4a596', f)), sst(1.35, 0.95, pk));
    for (const q of TITAN.nails) { const r = hypot(x / K - q[0], z / K - q[1]); if (r < 2.6) { c.lerp(d.set('#cfe6f2'), sst(2.6, 1.9, r + f * 0.5) * 0.7); c.lerp(d.set('#33303e'), sst(1.7, 0.8, r + f * 0.4)); } }
    col.push(c.r, c.g, c.b);
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < S; j++) { const p = i * S + j, q = i * S + ((j + 1) % S); idx.push(p, p + S, q, q, p + S, q + S); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); o.setIndex(idx); o.computeVertexNormals(); return o;
}
// 다리 위에서 등딱지가 들린 만큼
const arch = (a) => { let k = 0; for (const [x, z] of FEET) { const d = atan2(sin(a - atan2(x / A, z / L)), cos(a - atan2(x / A, z / L))); k += Math.exp(-((d / 0.24) ** 2)); } return k * 0.075; };
// 테두리: 스물네 장의 가장자리 딱지가 바깥으로 살짝 들리고, 아래로 말려 배딱지로 이어진다
function shellRim() {
  const S = 144, R = [[1, 0, 0], [1.045, -0.012, 1], [1.075, -0.05, 1], [1.04, -0.1, 0.6], [0.95, -0.135, 0], [0.84, -0.17, 0], [0.5, -0.225, 0], [0, -0.235, 0]], pos = [], col = [], idx = [], c = new THREE.Color(), d = new THREE.Color();
  R.forEach(([k, y, w], i) => { for (let j = 0; j < S; j++) {
    const a = (j / S) * TAU, t = (a * 24) / TAU, e = abs(t - Math.floor(t) - 0.5) * 2, lift = 0.022 * (1 - e * e) * w, cut = sst(0.84, 1, e), r = k + (0.03 * (1 - e * e) - 0.012 * cut) * w, x = sin(a) * A * r, z = cos(a) * L * r, bite = sst(0.7, 1, cos(a)) * 0.05 * (i < 5 ? 1 : 0.4);
    pos.push(x, y + lift + bite + (i === 0 ? skin(x, z) : 0) + arch(a) * (i > 1 && i < 6 ? 1 : i === 1 ? 0.6 : 0), z);
    if (i < 4) { c.set(mix('#9a8050', '#c2a868', cl(1 - e, 0, 1))); c.lerp(d.set('#46382a'), cut * 0.85); if (i === 3) c.multiplyScalar(0.72); } else { const seam = min(abs(abs(x) - 0.02), abs(((z + 2) % 0.5) - 0.25)); c.set(mix('#d9c890', '#bfa866', fine(x, z))); if (seam < 0.02) c.set('#8a744a'); if (i === 4) c.multiplyScalar(0.7); }
    col.push(c.r, c.g, c.b);
  } });
  for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < S; j++) { const p = i * S + j, q = i * S + ((j + 1) % S); idx.push(p, p + S, q, q, p + S, q + S); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); o.setIndex(idx); o.computeVertexNormals(); return o;
}

const CROWN = [];
function pine(M, x, z, h, lean, seed, y = top(x, z) - CY) {
  const R = rng(seed), a = R() * TAU, dx = cos(a) * lean, dz = sin(a) * lean, at = (t) => [x + dx * (t * t * 1.4 - t * 0.4) * h, y - 0.012 + h * t, z + dz * (t * t * 1.4 - t * 0.4) * h];
  M.sweep([0, 0.2, 0.45, 0.72, 0.95].map((t, i) => ({ p: at(t), r: h * [0.062, 0.043, 0.036, 0.026, 0.01][i], col: ['#5a4238', '#7a5442', '#96684a', '#a8764e', '#a8764e'][i] })), { seg: 7 });
  const lay = [[0.52, 0.34, 0.9], [0.66, 0.3, -1.2], [0.8, 0.33, 2.4], [0.97, 0.26, 0.2]];
  for (const [t, r, b] of lay) { const p = at(t), o = t > 0.9 ? 0 : h * 0.17; rockBlob(M, { p: [p[0] + cos(a + b) * o, p[1], p[2] + sin(a + b) * o], r: h * r, s: [1, 0.36, 0.86], detail: 2, seed: (CROWN.push([p[0] + cos(a + b) * o, p[1] + h * r * 0.1, p[2] + sin(a + b) * o, h * r]), seed + t * 50), cuts: 5, rough: 0.16, rot: R() * 6, c0: '#2f5a3c', c1: '#79ab52' }); }
}
// 등에 진 산: 바위 봉우리 셋, 소나무, 무너진 암자와 돌탑, 가느다란 폭포
function mountain(M) {
  const P = TITAN.peak, px = P.x * K, pz = P.z * K, rock = (x, z, y, r, s, seed, o = {}) => rockBlob(M, { p: [px + x, y, pz + z], r, s, detail: 3, seed, cuts: 15, rough: 0.07, c0: '#6d7480', c1: '#b9b8a8', moss: '#7fa650', mossAmt: 0.32, ...o });
  // 바위 기둥 여럿이 어깨를 겯고 솟는다: [x, z, 꼭대기 높이, 굵기, 씨]
  for (const [x, z, h, w, sd] of [[0.0, -0.02, 1.22, 0.17, 11], [0.13, -0.09, 1.02, 0.14, 23], [-0.13, 0.04, 0.98, 0.15, 37], [0.17, 0.1, 0.78, 0.13, 41], [-0.05, 0.16, 0.8, 0.13, 53], [-0.24, -0.09, 0.74, 0.13, 61], [0.03, -0.2, 0.86, 0.14, 67], [0.29, -0.03, 0.6, 0.12, 71], [-0.17, 0.2, 0.6, 0.11, 83], [0.07, 0.27, 0.54, 0.11, 97], [-0.12, -0.26, 0.6, 0.13, 101], [0.22, -0.23, 0.58, 0.12, 103], [-0.34, 0.05, 0.5, 0.1, 107], [0.27, 0.19, 0.46, 0.1, 109]]) { const y0 = 0.22, m = (y0 + h) / 2; rock(x, z, m, w * 1.32, [1, (h - y0) / 2 / (w * 1.32) * 1.12, 1], sd, { rot: sd, cuts: 13, rough: 0.05, c0: '#5c6672', c1: sd % 3 ? '#b9b8a8' : '#c8c2ac' }); }
  for (let i = 0; i < 11; i++) { const a = i * 0.571, d = 0.37 + 0.03 * sin(i * 5); rock(sin(a) * d, cos(a) * d, 0.36, 0.1 + 0.03 * sin(i * 3), [1.2, 0.8, 1], 120 + i, { detail: 2, rot: i, mossAmt: 0.6 }); }
  const T = TITAN.posts[1]; rockBlob(M, { p: [T[0] * K, top(T[0] * K, T[1] * K) - CY + 0.02, T[1] * K], r: 0.1, s: [1.05, 0.55, 0.95], detail: 2, seed: 5, cuts: 9, c0: '#6d7480', c1: '#b9b8a8', moss: '#7fa650', mossAmt: 0.6 });
  // 봉우리의 소나무
  for (const [x, z, y, h, l, sd] of [[0.0, -0.02, 1.2, 0.25, 0.7, 3], [0.14, -0.1, 1.0, 0.19, 0.8, 8], [-0.14, 0.04, 0.96, 0.22, 0.8, 14], [0.18, 0.11, 0.76, 0.17, 0.7, 19], [-0.25, -0.1, 0.72, 0.2, 0.6, 25], [0.3, -0.03, 0.58, 0.18, 0.7, 29], [-0.17, 0.21, 0.58, 0.15, 0.6, 33], [-0.35, 0.05, 0.48, 0.17, 0.6, 35], [0.22, -0.24, 0.56, 0.2, 0.5, 37]]) pine(M, px + x, pz + z, h, l, sd, y);
  { const t = TITAN.posts[0]; pine(M, t[0] * K, t[1] * K, 0.46, 0.42, 31); }
  // 테두리의 어린 소나무와 덤불(걷는 자리 바깥)
  for (const [a, k, h] of [[0.75, 0.93, 0.17], [2.35, 0.92, 0.2], [2.62, 0.93, 0.15], [3.5, 0.92, 0.22], [3.75, 0.94, 0.16], [4.35, 0.93, 0.18], [5.6, 0.94, 0.14]]) pine(M, sin(a) * A * k, cos(a) * L * k, h, 0.5, 40 + a * 10);
  const R = rng(5); for (let i = 0; i < 30; i++) { const a = (i / 30) * TAU + R() * 0.15, k = 0.89 + R() * 0.07; if (abs(a - PI / 2) < 0.16 || abs(a - PI * 1.5) < 0.16) continue; const x = sin(a) * A * k, z = cos(a) * L * k; rockBlob(M, { p: [x, top(x, z) - CY + 0.005, z], r: 0.035 + R() * 0.035, s: [1.1, 0.72, 1], detail: 1, seed: i + 70, cuts: 4, rough: 0.14, ...(i % 4 ? { c0: '#46703e', c1: '#93b85a' } : { c0: '#7c8078', c1: '#bdbcae', moss: '#7fa650', mossAmt: 0.5 }) }); }
  // 암자: 산기슭 너럭바위 위의 작은 기와집. 벽 한쪽이 헐렸다
  const hx = px - 0.1, hz = pz + 0.36, hy = 0.5; rockBlob(M, { p: [hx, hy - 0.06, hz - 0.03], r: 0.17, s: [1.1, 0.45, 0.8], detail: 2, seed: 77, cuts: 9, c0: '#6d7480', c1: '#b9b8a8', moss: '#7fa650', mossAmt: 0.5 });
  M.box(0.15, 0.075, 0.1, '#e6dcc2', { pos: [hx, hy + 0.045, hz], color2: '#cbbd9a' }); for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) M.box(0.014, 0.085, 0.014, '#8a4a34', { pos: [hx + x * 0.075, hy + 0.045, hz + z * 0.05] }); M.box(0.045, 0.055, 0.012, '#4a3a30', { pos: [hx + 0.01, hy + 0.036, hz + 0.048] });
  const roof = [], ri = [], U = 13; for (let j = 0; j <= 6; j++) for (let i = 0; i < U; i++) { const u = (i / (U - 1)) * 2 - 1, v = (j / 6) * 2 - 1, y = 0.062 * (1 - Math.pow(abs(v), 0.8)) + 0.018 * u * u * abs(v) + 0.008 * u * u; roof.push(hx + u * (0.105 + 0.012 * abs(v)), hy + 0.085 + y, hz + v * 0.082); } for (let j = 0; j < 6; j++) for (let i = 0; i < U - 1; i++) { const p = j * U + i; ri.push(p, p + U, p + 1, p + 1, p + U, p + U + 1); }
  { const n = ri.length, g = new THREE.BufferGeometry(); for (let i = 0; i < n; i += 3) ri.push(ri[i] + roof.length / 3, ri[i + 2] + roof.length / 3, ri[i + 1] + roof.length / 3); const lo = roof.map((v, i) => (i % 3 === 1 ? v - 0.012 : v)); g.setAttribute('position', new THREE.Float32BufferAttribute([...roof, ...lo], 3)); g.setIndex(ri); g.computeVertexNormals(); M.add(g, '#4d5a66', { color2: '#7a8894' }); }
  // 등의 풀숲
  { const q = rng(8); for (let i = 0, n = 0; i < 900 && n < 150; i++) { const a = q() * TAU, k = 0.12 + 0.7 * sqrt(q()), x = sin(a) * A * k, z = cos(a) * L * k; if (noise(x * 1.6, z * 1.6) < 0.4 || hypot(x / K - P.x, z / K - P.z) < P.r || TITAN.nails.some((e) => hypot(x / K - e[0], z / K - e[1]) < 2.4)) continue; n++; for (let j = 0; j < 4; j++) { const b = q() * TAU; const g = new THREE.ConeGeometry(0.009, 0.05 + q() * 0.045, 3, 1, true); g.translate(0, 0.03, 0); M.add(g, '#5f8f45', { color2: '#b9d56e', pos: [x + sin(b) * 0.018, skin(x, z) - 0.006, z + cos(b) * 0.018], rot: [cos(b) * 0.45, 0, -sin(b) * 0.45], line: false }); } } }
  // 돌탑(탑게들이 여럿 지고 갔다)과 산기슭의 폭포
  { const [x, z] = [T[0] * K, T[1] * K], y = top(x, z) - CY + 0.06; [[0.06, 0.034], [0.05, 0.03], [0.038, 0.026]].reduce((yy, [w, h]) => { M.box(w * 1.1, h, w * 1.1, '#c9c6b4', { pos: [x, yy + h / 2, z], color2: '#a7a594' }); M.box(w * 2, 0.012, w * 2, '#8d8c7e', { pos: [x, yy + h + 0.004, z], color2: '#b5b3a0' }); return yy + h + 0.012; }, y); }
  M.sweep([[0.8, 0.022, 0.17], [0.76, 0.028, 0.25], [0.6, 0.03, 0.29], [0.44, 0.038, 0.35], [0.36, 0.06, 0.4]].map(([y, r, z], i) => ({ p: [px + 0.09 + 0.006 * i, y - 0.02, pz + z], rx: r, rz: 0.018, col: ['#e6f6fb', '#d2eef8', '#bfe6f4', '#dff4fb', '#ffffff'][i] })), { seg: 8 });
}

export function buildTitan(def, look) {
  const sk = look.skin, dk = shade(sk, -0.34), lt = shade(sk, 0.16), belly = look.belly, horn = '#d9caa0', beak = '#b3a068';
  const NK = [[0, -0.05, 1.3], [0, 0.05, 0.25], [0, 0.09, 0.23], [0, 0.07, 0.19]], rigDef = [['root', null, 0, 0, 0], ['body', 'root', 0, CY, 0], ['neck1', 'body', ...NK[0]], ['neck2', 'neck1', ...NK[1]], ['neck3', 'neck2', ...NK[2]], ['head', 'neck3', ...NK[3]], ['jaw', 'head', 0, -0.055, 0.06], ['eyes', 'head', 0, 0.045, 0.2],
    ['tail1', 'body', 0, -0.1, -1.4], ['tail2', 'tail1', 0, -0.03, -0.32], ['tail3', 'tail2', 0, -0.02, -0.34], ['tail4', 'tail3', 0, 0, -0.32]];
  HIPS.forEach((h, i) => rigDef.push(['hip' + i, 'body', h[0], h[1] - CY, h[2]], ['knee' + i, 'hip' + i, 0, -LA, 0], ['foot' + i, 'knee' + i, 0, -LB, 0]));
  TITAN.nails.forEach(([x, z], i) => rigDef.push(['nail' + i, 'body', x * K, top(x * K, z * K) - CY, z * K], ['fl' + i, 'body', x * K, top(x * K, z * K) - CY, z * K])); rigDef.push(['flA', 'body', 0, 0, 0]);
  const rig = makeRig(rigDef), B = new Builder(rig), G = new Builder(rig), W = (b) => rig.world[rig.index[b]];
  // ---- 등딱지와 산
  B.add(shellTop(), null, { bone: 'body' }); B.add(shellRim(), null, { bone: 'body' });
  { const M = new Builder(); if (!Builder.replay) mountain(M); B.add(M._merge(), null, { bone: 'body' }); }
  // ---- 목: 겹겹이 주름진 살
  const N = ['neck1', 'neck2', 'neck3', 'head'].map(W), path = [[0, CY - 0.05, 1.12], ...N.map((v) => [v.x, v.y, v.z])], rings = [], H = N[3];
  for (let i = 0; i <= 22; i++) { const t = (i / 22) * 4, k = min(3, Math.floor(t)), f = t - k, p = path[k].map((v, j) => lerp(v, path[k + 1][j], f)), bn = ['body', 'neck1', 'neck2', 'neck3', 'head'], fold = i % 2 ? 0.93 : 1.03, r = lerp(0.215, 0.135, i / 22) * fold, a = max(0, f - 0.5); rings.push({ p, rx: r, rz: r * 0.92, w: k === 0 ? { body: 1 - f, neck1: f } : { [bn[k]]: 1 - a, [bn[k + 1]]: a }, f: fold }); }
  B.sweep(rings, { seg: 18, ref: [0, 1, 0], colorFn: (a, i) => { const under = sst(-0.1, -0.75, sin(a)); return mix(mix(i % 2 ? dk : sk, belly, under * 0.85), dk, i % 2 ? 0.25 : 0.05 * (1 + cos(a * 9))); } });
  // ---- 머리: 거북 부리에 용의 눈썹뼈를 지닌 늙고 슬기로운 얼굴
  const h = (x, y, z) => [H.x + x, H.y + y, H.z + z], hd = { bone: 'head' }, F = new Flesh(rig, { sym: true, k: 0.05, ao: 0.5 });
  F.ball(h(0, 0.035, 0.08), [0.15, 0.122, 0.165], hd); F.ball(h(0, 0.012, 0.225), [0.112, 0.082, 0.125], { ...hd, k: 0.06 }); F.ball(h(0, -0.012, 0.325), [0.056, 0.056, 0.045], { ...hd, k: 0.045 }); F.ball(h(0, -0.052, 0.352), [0.022, 0.036, 0.018], { ...hd, k: 0.022 });
  F.limb(h(0.045, 0.108, 0.235), h(0.135, 0.098, 0.07), 0.026, 0.034, { ...hd, both: 1, k: 0.03 }); F.ball(h(0.1, -0.018, 0.08), [0.075, 0.08, 0.1], { ...hd, both: 1, k: 0.04 }); F.ball(h(0.115, 0.045, 0.165), [0.03, 0.034, 0.045], { ...hd, both: 1, k: 0.02, cut: 1 });
  F.ball(h(0.026, 0.045, 0.345), [0.012, 0.01, 0.016], { ...hd, both: 1, k: 0.01, cut: 1 }); F.limb(h(0, 0.12, 0.2), h(0, 0.155, -0.04), 0.024, 0.036, { ...hd, k: 0.04 });
  F.limb(h(0.1, 0.12, -0.02), h(0.15, 0.17, -0.13), 0.036, 0.008, { ...hd, both: 1, k: 0.02 }); F.limb(h(0.14, 0.07, 0.0), h(0.21, 0.09, -0.09), 0.03, 0.006, { ...hd, both: 1, k: 0.02 }); F.limb(h(0.145, 0.0, 0.01), h(0.205, -0.005, -0.06), 0.024, 0.005, { ...hd, both: 1, k: 0.018 });
  const cell = (x, y, z) => { const u = x * 17, v = z * 17 + y * 9, r = Math.floor(v), s = u + (r % 2) * 0.5, fx = s - Math.floor(s) - 0.5, fy = v - r - 0.5; return max(abs(fx) + 0.25 * abs(fy), abs(fy)); };
  F.paint((x, y, z, nx, ny) => { const lx = abs(x), ly = y - H.y, lz = z - H.z; if (lz > 0.27 && ly < 0.05 || lz > 0.2 && ly < -0.028) return mixL(beak, '#8a7444', sst(0.0, -0.06, ly)); if (hypot(lx - 0.115, ly - 0.06, lz + 0.09) < 0.06 || lx > 0.17) return horn; const c = cell(x, y, z), up = sst(0.02, 0.09, ly); return c > 0.44 && ly > 0 ? mixL(sk, dk, 0.55 + up * 0.35) : mixL(mix(sk, belly, sst(0.0, -0.05, ly) * 0.8), lt, up * 0.6 * (0.5 + 0.5 * ny)); });
  F.mesh(B, { cell: 0.026 });
  // 아래턱
  const J = new Flesh(rig, { sym: true, k: 0.04, ao: 0.45 }), jb = { bone: 'jaw' }; J.ball(h(0, -0.075, 0.1), [0.1, 0.045, 0.13], jb); J.ball(h(0, -0.072, 0.23), [0.078, 0.032, 0.1], { ...jb, k: 0.05 }); J.ball(h(0, -0.064, 0.305), [0.04, 0.026, 0.035], { ...jb, k: 0.03 });
  J.paint((x, y, z, nx, ny) => (z - H.z > 0.2 && ny > -0.2 ? beak : ny > 0.4 ? '#8a3c3a' : mixL(belly, sk, 0.35))); J.mesh(B, { cell: 0.028 });
  // 눈
  for (const [, s] of SIDES) { const q = F.hit(h(s * 0.03, 0.05, 0.14), [s * 0.9, 0.06, 0.42]), o = { bulge: 1.9, w: 0.05, up: 0.036, lo: 0.025, lw: 0.011, tilt: 0.16, frown: 0.45, col: '#fff0cc', iris: look.eyes, iris2: '#ffd98a', irisR: 0.031, pupil: 'round', line: '#1f2a22', bone: 'eyes' }; eye(B, G, q.p.map((v, i) => v + q.n[i] * 0.008), [q.n[0] + s * 0.12, 0.05, q.n[2] + 0.35], s, o); }
  // 턱수염처럼 늘어진 물풀, 눈썹과 정수리의 이끼
  const R = rng(9); for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1, t = (i >> 1) / 12, x = s * (0.012 + 0.078 * t + R() * 0.012), z = 0.285 - 0.25 * t - R() * 0.03, l = (0.07 + 0.1 * sin(t * PI) + R() * 0.09) * (R() < 0.25 ? 1.45 : 1), w = 0.008 + R() * 0.009, b = (R() - 0.5) * 0.05, e = R() * 0.035; B.sweep([0, 0.25, 0.5, 0.75, 1].map((k) => ({ p: h(x + s * 0.012 * k + b * sin(k * 3.6), -0.092 - l * k, z - e * k * k - 0.012 * sin(k * 5 + i)), rx: w * [0.9, 1.1, 1, 0.7, 0.12][k * 4], rz: w * 0.5, col: mix(i % 5 ? '#456f43' : '#6d7f3a', i % 3 ? '#8fb554' : '#b7c96a', k), w: { jaw: 1 } })), { seg: 5, capEnd: 'round' }); }
  for (const [x, y, z, r] of [[0.0, 0.158, 0.0, 0.05], [0.05, 0.145, 0.06, 0.04], [-0.055, 0.14, 0.03, 0.045], [0.02, 0.15, -0.08, 0.05], [0.1, 0.12, 0.14, 0.026], [-0.105, 0.117, 0.12, 0.028]]) rockBlob({ add: (g, c, o) => B.add(g, c, { ...o, bone: 'head', pos: [x, y, z] }) }, { r, s: [1.2, 0.5, 1.1], detail: 1, seed: 90 + x * 99, cuts: 4, rough: 0.16, c0: '#4d7a45', c1: '#9cc05c' });
  // ---- 다리: 비늘 덮인 기둥. 발목에는 서리 앉은 쇠고랑
  for (let i = 0; i < 4; i++) {
    const q = HIPS[i], s = q[0] > 0 ? 1 : -1, fr = i < 2 ? 1 : -1, F2 = new Flesh(rig, { k: 0.07, ao: 0.5, soft: 0.06, sym: false }), hp = { bone: 'hip' + i }, kn = { bone: 'knee' + i }, ft = { bone: 'foot' + i }, y1 = q[1] - LA, y2 = y1 - LB, p = (x, y, z) => [q[0] + s * x, y, q[2] + fr * z];
    F2.ball(p(0, q[1] - 0.02, 0), [0.23, 0.19, 0.23], hp); F2.limb(p(0, q[1] - 0.03, 0), p(0, y1 + 0.03, 0), 0.215, 0.185, hp); F2.limb(p(0, y1 - 0.02, 0), p(0, y2 + 0.08, 0), 0.18, 0.165, kn); F2.ball(p(0.01, y2 + 0.05, 0.015), [0.205, 0.075, 0.21], ft);
    const claws = [-0.75, -0.25, 0.25, 0.75].map((a) => a + (fr > 0 ? 0 : 0)); for (const a of claws) { const dx = sin(a + s * 0.25 * fr) * 0.2, dz = cos(a + s * 0.25 * fr) * 0.2; F2.ball([q[0] + dx * 0.94, y2 + 0.04, q[2] + fr * dz * 0.94], [0.055, 0.05, 0.055], { ...ft, k: 0.03 }); }
    F2.paint((x, y, z, nx, ny) => { const a = atan2(x - q[0], z - q[2]), v = (y - y2) * 15, r = Math.floor(v), u = a * 2.7 + (r % 2) * 0.5, fx = abs(u - Math.floor(u) - 0.5), fy = abs(v - r - 0.5), g = max(fx + 0.2 * fy, fy); return y < y2 + 0.09 ? mixL(shade(sk, -0.12), dk, 0.4) : g > 0.42 ? mixL(sk, dk, 0.85) : mixL(sk, lt, 0.5 * (0.5 - g) + 0.35 * fine(x, y)); });
    F2.mesh(B, { cell: 0.043 });
    for (const a of claws) { const b = a + s * 0.25 * fr, dx = sin(b), dz = cos(b) * fr; B.sweep([[0.21, 0.042, 0.032], [0.255, 0.032, 0.026], [0.3, 0.006, 0.006]].map(([d, y, r], j) => ({ p: [q[0] + dx * d, y2 + y, q[2] + dz * d], r, col: ['#6d5f45', horn, '#fff4d8'][j], w: { ['foot' + i]: 1 } })), { seg: 7, capEnd: 'round' }); }
    // 쇠고랑
    const cy = y2 + 0.155; B.sweep(Array.from({ length: 21 }, (_, j) => { const a = (j / 20) * TAU; return { p: [q[0] + sin(a) * 0.188, cy, q[2] + cos(a) * 0.188], rx: 0.022, rz: 0.038, col: j % 5 ? '#34333f' : '#565566', w: { ['knee' + i]: 1 } }; }), { seg: 6, ref: [0, 1, 0] });
    for (let j = 0; j < 7; j++) { const a = j * 0.9 + i, l = 0.05 + (j % 3) * 0.02; B.cone(0.016, l, 5, '#d6efff', { bone: 'knee' + i, pos: [sin(a) * 0.205, -LB + 0.155 + (j % 2 ? 0.03 : -0.03), cos(a) * 0.205], rot: [cos(a) * 1.2, 0, -sin(a) * 1.2], color2: '#8ac4e8' }); }
  }
  // ---- 꼬리
  { const T = ['tail1', 'tail2', 'tail3', 'tail4'].map(W), P = [[0, CY - 0.09, -1.22], ...T.map((v) => [v.x, v.y, v.z]), [0, T[3].y - 0.01, T[3].z - 0.36]], bn = ['body', 'tail1', 'tail2', 'tail3', 'tail4', 'tail4'], rr = [0.2, 0.17, 0.135, 0.1, 0.062, 0.006], out = []; for (let i = 0; i <= 21; i++) { const t = (i / 21) * 5, k = min(4, Math.floor(t)), f = t - k; out.push({ p: P[k].map((v, j) => lerp(v, P[k + 1][j], f)), r: lerp(rr[k], rr[k + 1], f) * (i % 2 ? 0.95 : 1.04), w: k === 4 ? { tail4: 1 } : { [bn[k]]: 1 - f, [bn[k + 1]]: f } }); } B.sweep(out, { seg: 12, ref: [0, 1, 0], colorFn: (a, i) => mix(i % 2 ? dk : sk, belly, sst(0, -0.8, sin(a)) * 0.6), capEnd: 'round' });
    for (let i = 0; i < 8; i++) { const t = 0.7 + i * 0.52, k = min(4, Math.floor(t)), f = t - k, p = P[k].map((v, j) => lerp(v, P[k + 1][j], f)), r = lerp(rr[k], rr[k + 1], f), l = 0.09 * (1 - i * 0.07); B.sweep([{ p: [p[0], p[1] + r * 0.8, p[2] + 0.02], rx: 0.016, rz: 0.04, col: dk, w: { [bn[k + (f > 0.5 ? 1 : 0)]]: 1 } }, { p: [p[0], p[1] + r + l, p[2] - 0.045], r: 0.003, col: horn }], { seg: 6 }); } }
  // ---- 쇠못 셋: 네모진 몸, 두드려 편 대가리, 서리와 푸른 글줄
  TITAN.nails.forEach(([x, z], i) => {
    const bn = 'nail' + i, big = i === 2 ? 1.28 : 1, tx = sin(i * 2.3 + 1) * 0.16, tz = cos(i * 2.3 + 1) * 0.12, at = (y, o = 0) => [tx * y + o, y * big, tz * y];
    B.sweep([[-0.06, 0.052, '#24232c'], [0.04, 0.056, '#2e2d38'], [0.2, 0.062, '#3a3946'], [0.265, 0.066, '#47465a']].map(([y, r, col]) => ({ p: at(y), r: r * big, col })), { seg: 4, bone: bn });
    B.sweep([[0.262, 0.07, '#2e2d38'], [0.272, 0.115, '#4a495c'], [0.3, 0.12, '#5d5c72'], [0.325, 0.08, '#6e6d86'], [0.33, 0.001, '#6e6d86']].map(([y, r, col]) => ({ p: at(y), r: r * big, col })), { seg: 8, bone: bn });
    for (let j = 0; j < 9; j++) { const a = j * 0.7 + i, l = 0.05 + ((j * 7) % 4) * 0.02; B.cone(0.018, l, 5, '#e2f5ff', { bone: bn, pos: [sin(a) * 0.085, 0.012, cos(a) * 0.085], rot: [cos(a) * 0.8, 0, -sin(a) * 0.8], color2: '#8ac4e8' }); }
    for (let j = 0; j < 4; j++) { const a = (j * PI) / 2 + PI / 4; for (const [y, w, hh] of [[0.07, 0.03, 0.009], [0.1, 0.012, 0.026], [0.135, 0.03, 0.009], [0.165, 0.009, 0.03], [0.2, 0.026, 0.009]]) G.box(w * big, hh * big, 0.004, look.glow, { bone: bn, pos: [tx * y + sin(a) * 0.044 * big, y * big, tz * y + cos(a) * 0.044 * big], rot: [0, a, 0] }); }
  });
  // ---- 못이 빠진 자리와 풀려난 산에 피는 꽃
  const X = new Builder(rig), petal = ['#f58ab4', '#ffc4d8', '#ffffff', '#f9a8c8', '#ffe07a'];
  const bush = (bn, x, z, r, sd) => { const w = W(bn), y = top(x, z), p = [x - w.x, y - w.y, z - w.z], q = rng(sd); for (let i = 0; i < 5; i++) { const a = i * 1.3 + q(), d = r * (0.4 + q() * 0.7); X.add(new THREE.OctahedronGeometry(0.017 + q() * 0.012, 0).scale(1.2, 0.7, 1.2), petal[Math.floor(q() * 5)], { bone: bn, pos: [p[0] + sin(a) * d, p[1] + 0.012 + q() * 0.018, p[2] + cos(a) * d], rot: [q(), q() * 6, 0] }); } X.add(new THREE.IcosahedronGeometry(r * 0.8, 0).scale(1, 0.4, 1), '#6fa04a', { bone: bn, pos: p }); };
  TITAN.nails.forEach(([x, z], i) => { for (let j = 0; j < 11; j++) { const a = j * 2.4, d = 0.03 + 0.045 * sqrt(j); bush('fl' + i, x * K + sin(a) * d * 1.3, z * K + cos(a) * d * 1.3, 0.036, i * 20 + j); } });
  { const q = rng(77); for (let j = 0, n = 0; j < 400 && n < 62; j++) { const a = q() * TAU, k = 0.22 + 0.66 * sqrt(q()), x = sin(a) * A * k, z = cos(a) * L * k; if (hypot(x / K - TITAN.peak.x, z / K - TITAN.peak.z) < TITAN.peak.r * 1.02 || noise(x * 1.6, z * 1.6, 3) < 0.48) continue; bush('flA', x, z, 0.034 + q() * 0.02, 200 + j); n++; } }
  // 봉우리에 피는 벚나무
  CROWN.forEach(([x, y, z, r], i) => rockBlob({ add: (g, c, o) => X.add(g, c, { ...o, bone: 'flA', pos: [x, y, z] }) }, { r: r * 1.12, s: [1.02, 0.42, 0.92], detail: 2, seed: 300 + i, cuts: 5, rough: 0.2, c0: '#e87aa8', c1: i % 3 ? '#ffd3e2' : '#fff0f4' })); CROWN.length = 0;
  const geometry = B.build(), glowGeometry = G.build(), flowers = X.build();
  // ---- 자세와 몸짓. 목은 앞으로 뻗었다가 고개를 든다
  const base = { neck1: [-0.22, 0, 0], neck2: [-0.1, 0, 0], neck3: [0.16, 0, 0], head: [0.22, 0, 0], tail1: [-0.12, 0, 0], tail2: [-0.06, 0, 0], tail3: [0.08, 0, 0], tail4: [0.12, 0, 0] }, stance = makePose(rig, null, base);
  const tuck = { neck1: [0.5, 0, 0], neck2: [0.55, 0, 0], neck3: [0.3, 0, 0], head: [-0.6, 0, 0], jaw: [0, 0, 0] }, rear = { neck1: [-0.75, 0, 0], neck2: [-0.4, 0, 0], neck3: [0.35, 0, 0], head: [0.55, 0, 0] }, roar = { neck1: [-0.42, 0, 0], neck2: [-0.12, 0, 0], neck3: [0.14, 0, 0], head: [0.1, 0, 0], jaw: [0.66, 0, 0] };
  const down = { neck1: [0.62, 0, 0], neck2: [0.2, 0, 0], neck3: [-0.3, 0, 0], head: [-0.42, 0, 0] }, trem = (k) => ({ fn(Q, u, t) { Q[I.body * 3 + 2] += sin(t * 31) * 0.006 * k; Q[I.head * 3 + 1] += sin(t * 27) * 0.03 * k; } }), I = rig.index, Z = (o, r) => ({ ...o, root: r });
  const defs = {
    w0: { hold: true, keys: [[0.55, { ...Z(rear, [0, 0.03, -0.05]), body: [-0.05, 0, 0], neck1: [-0.4, 0, 0] }, 'out'], [1, { ...rear, body: [-0.055, 0, 0], neck1: [-0.42, 0, 0] }]], ...trem(0.5) },
    s0: { keys: [[0, { ...rear, body: [-0.055, 0, 0], neck1: [-0.42, 0, 0] }], [0.16, { neck1: [0.1, 0, 0], neck2: [0, 0, 0], head: [0.1, 0, 0], body: [0.045, 0, 0], root: [0, -0.05, 0.03] }, 'in'], [0.45, { ...base, body: [0.02, 0, 0] }]] },
    w1: { hold: true, keys: [[0.6, { ...Z(rear, [0, 0.02, -0.12]), jaw: [0.35, 0, 0] }, 'out'], [1, { ...Z(rear, [0, 0.02, -0.14]), neck1: [-0.85, 0, 0], jaw: [0.5, 0, 0] }]], ...trem(0.6) },
    s1: { keys: [[0, { ...Z(rear, [0, 0.02, -0.14]), neck1: [-0.85, 0, 0], jaw: [0.5, 0, 0] }], [0.2, { neck1: [0.85, 0, 0], neck2: [0.16, 0, 0], neck3: [-0.55, 0, 0], head: [-0.3, 0, 0], jaw: [0.45, 0, 0], body: [0.06, 0, 0], root: [0, -0.04, 0.16] }, 'in'], [0.28, { neck1: [0.86, 0, 0], neck2: [0.16, 0, 0], neck3: [-0.55, 0, 0], head: [-0.28, 0, 0], jaw: [0, 0, 0], body: [0.06, 0, 0], root: [0, -0.04, 0.16] }], [0.62, { ...down, neck1: [0.6, 0, 0], jaw: [0.05, 0, 0], body: [0.04, 0, 0], root: [0, -0.02, 0.1] }]] },
    w2: { hold: true, keys: [[0.6, { ...base, tail1: [0.1, 0.55, 0], tail2: [0.05, 0.5, 0], tail3: [0.05, 0.45, 0], tail4: [0, 0.4, 0], body: [0.02, 0, 0.02], neck1: [-0.2, -0.35, 0], neck2: [-0.1, -0.35, 0], head: [0.2, -0.4, 0] }, 'out'], [1, { ...base, tail1: [0.12, 0.68, 0], tail2: [0.05, 0.6, 0], tail3: [0.05, 0.5, 0], tail4: [0, 0.4, 0], neck1: [-0.2, -0.4, 0], neck2: [-0.1, -0.4, 0], head: [0.2, -0.45, 0] }]], ...trem(0.3) },
    s2: { keys: [[0, { ...base, tail1: [0.12, 0.68, 0], tail2: [0.05, 0.6, 0], tail3: [0.05, 0.5, 0], tail4: [0, 0.4, 0] }], [0.28, { ...base, tail1: [-0.06, -0.8, 0], tail2: [0, -0.5, 0], tail3: [0, -0.3, 0], tail4: [0, -0.1, 0], body: [0, 0.06, -0.02] }, 'in'], [0.45, { ...base, tail1: [-0.06, -0.95, 0], tail2: [0, -0.7, 0], tail3: [0, -0.6, 0], tail4: [0, -0.6, 0] }, 'out']] },
    w3: { hold: true, keys: [[0.7, { ...Z(rear, [0, 0.03, -0.08]), neck1: [-0.65, 0, 0], head: [0.3, 0, 0], jaw: [0.12, 0, 0], body: [-0.03, 0, 0] }, 'out'], [1, { ...Z(rear, [0, 0.03, -0.1]), neck1: [-0.7, 0, 0], head: [0.2, 0, 0], jaw: [0.2, 0, 0], body: [-0.035, 0, 0] }]], ...trem(1.2) },
    s3: { keys: [[0, { ...Z(rear, [0, 0.03, -0.1]), neck1: [-0.7, 0, 0], head: [0.2, 0, 0] }], [0.1, { neck1: [0.12, 0.3, 0], neck2: [0.05, 0.12, 0], neck3: [-0.02, 0, 0], head: [0.05, 0, 0], jaw: [0.62, 0, 0], body: [0.03, 0, 0], root: [0, -0.02, 0.06] }, 'in'], [0.66, { neck1: [0.12, -0.3, 0], neck2: [0.05, -0.12, 0], neck3: [-0.02, 0, 0], head: [0.05, 0, 0], jaw: [0.6, 0, 0], body: [0.03, 0, 0], root: [0, -0.02, 0.06] }], [0.8, { ...base, jaw: [0.1, 0, 0] }]] },
    w4: { hold: true, keys: [[0.6, { ...roar, root: [0, 0.12, 0], jaw: [0.2, 0, 0], neck1: [-0.4, 0, 0] }, 'out'], [1, { ...roar, root: [0, 0.14, 0], jaw: [0.3, 0, 0], neck1: [-0.45, 0, 0] }]], ...trem(1.4) },
    s4: { keys: [[0, { ...roar, root: [0, 0.14, 0], jaw: [0.3, 0, 0], neck1: [-0.45, 0, 0] }], [0.12, { neck1: [0.25, 0, 0], neck2: [0.1, 0, 0], neck3: [0, 0, 0], head: [-0.1, 0, 0], root: [0, -0.3, 0] }, 'in'], [0.4, { neck1: [0.1, 0, 0], neck2: [0.05, 0, 0], neck3: [0.1, 0, 0], head: [0.05, 0, 0], root: [0, -0.28, 0] }]] },
    w5: { hold: true, keys: [[0.5, { ...base, body: [0, 0, 0.05], neck1: [-0.35, 0, 0] }, 'out'], [1, { ...base, body: [0, 0, 0.055], neck1: [-0.4, 0, 0] }]], fn(Q, u, t) { Q[I.body * 3 + 2] = 0.055 * sin(t * 13) * min(1, t * 3); Q[I.body * 3] = 0.03 * sin(t * 9); } },
    s5: { keys: [[0, base], [0.3, { ...roar, body: [-0.05, 0, 0] }], [0.7, base]] },
    w6: { hold: true, keys: [[0.6, { ...Z(rear, [0, 0.07, -0.05]), body: [-0.13, 0, 0], neck1: [-0.5, 0, 0], jaw: [0.2, 0, 0] }, 'out'], [1, { ...Z(rear, [0, 0.08, -0.06]), body: [-0.15, 0, 0], neck1: [-0.55, 0, 0], jaw: [0.3, 0, 0] }]], ...trem(1) },
    s6: { keys: [[0, { ...Z(rear, [0, 0.08, -0.06]), body: [-0.15, 0, 0], neck1: [-0.55, 0, 0] }], [0.14, { ...roar, body: [0.07, 0, 0], root: [0, -0.07, 0.03], neck1: [-0.1, 0, 0] }, 'in'], [0.6, { ...roar, body: [0.03, 0, 0] }]] },
    roar: { keys: [[0.22, { ...rear, jaw: [0.1, 0, 0] }], [0.4, roar, 'snap'], [0.8, { ...roar, jaw: [0.7, 0, 0] }]], fn(Q, u, t) { const k = u > 0.35 && u < 0.85 ? 1 : 0; Q[I.head * 3 + 1] += sin(t * 34) * 0.05 * k; Q[I.jaw * 3] += sin(t * 41) * 0.06 * k; } },
    hurt: { keys: [[0.18, { ...roar, body: [-0.03, 0, 0.03] }, 'snap'], [0.5, { ...roar, neck1: [-0.3, 0.3, 0], body: [0.02, 0, -0.03] }]] },
    fall: { hold: true, keys: [[0.28, { ...roar, neck1: [-0.7, 0, 0], body: [-0.03, 0, 0] }, 'snap'], [0.6, { ...roar, body: [0.05, 0, 0.03], root: [0, -0.06, 0] }, 'io'], [1, { neck1: [0.4, 0, 0], neck2: [0.25, 0, 0], neck3: [0, 0, 0], head: [-0.2, 0, 0], jaw: [0.3, 0, 0], root: [0, -SINK * 0.6, 0] }, 'in']] },
    shake: { hold: true, keys: [[0.12, base], [1, base]], fn(Q, u, t, m) { const k = min(1, t * 1.4) * (m.quakeK || 0.3); Q[I.body * 3 + 2] += 0.12 * k * sin(t * 8.5); Q[I.body * 3] += 0.06 * k * sin(t * 6.1 + 1); Q[I.body * 3 + 1] += 0.05 * k * sin(t * 7.2); Q[I.neck1 * 3 + 1] += 0.4 * k * sin(t * 8.5 - 0.8); Q[I.neck2 * 3 + 1] += 0.3 * k * sin(t * 8.5 - 1.4); Q[I.jaw * 3] += 0.3 * k; } },
    breathe: { keys: [[0.3, { neck1: [-0.4, 0, 0], neck2: [-0.2, 0, 0], neck3: [0.2, 0, 0], head: [0.1, 0, 0], jaw: [0.16, 0, 0] }], [0.6, { neck1: [0.1, 0, 0], neck2: [0.05, 0, 0], neck3: [0.05, 0, 0], head: [0.12, 0, 0] }]] },
  };
  return { rig, geometry, glowGeometry, flowers, stance, tuck: makePose(rig, null, tuck), rest: makePose(rig, null, { neck1: [0.34, 0, 0], neck2: [0.2, 0, 0], neck3: [-0.12, 0, 0], head: [-0.22, 0, 0], tail1: [0.12, 0.3, 0], tail2: [0, 0.35, 0], tail3: [0, 0.4, 0], tail4: [0, 0.4, 0] }), defs, compiled: new Map(), scale: look.scale || 10, height: 1.5, create() { return new TitanModel(this); } };
}

const _m = new THREE.Matrix4(), _i = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _one = new THREE.Vector3(1, 1, 1), _t = new THREE.Vector3(), _k = new THREE.Vector3(), _o = new THREE.Vector3(), _d = new THREE.Vector3(), _dn = new THREE.Vector3(0, -1, 0), _v = new THREE.Vector3();
class TitanModel extends RigModel {
  constructor(p) {
    super({ rig: p.rig, geometry: p.geometry, glowGeometry: p.glowGeometry, scale: p.scale, height: p.height, bound: new THREE.Sphere(new THREE.Vector3(0, 0.6, 0.2), 3.4), outlineThick: 0.0065, toon: { rim: 0.45, detail: { s: 3.4, a: 0.3, w: 0.4 } } });
    this.proto = p; this.I = p.rig.index; this.stance = p.stance; this.eyesI = this.I.eyes; this._blink = 2; this.squash = 0;
    this.sleep = 0; this.low = 0; this.free = 0; this.form = 0; this.fold = [0, 0, 0, 0]; this.lift = null; this.tiltX = this.tiltZ = 0; this.nailK = [1, 1, 1]; this.flK = [0, 0, 0, 0]; this.hitK = [0, 0, 0, 0]; this.quakeK = 0; this.gaze = 0; this.steps = [0, 0, 0, 0]; this.planted = null;
    this.flowers = new THREE.SkinnedMesh(p.flowers, this.material); this.flowers.bind(this.skeleton, new THREE.Matrix4()); this.flowers.boundingSphere = this.mesh.boundingSphere; this.inner.add(this.flowers); this.flowers.castShadow = false; this.flowers.visible = false;
  }
  setForm(f, now = false) { this.form = f; if (now) { this.low = f & (TF.low | TF.sleep) ? 1 : 0; this.sleep = f & TF.sleep ? 1 : 0; this.free = f & TF.free ? 1 : 0; for (let i = 0; i < 4; i++) this.fold[i] = f & (1 << i) ? 1 : 0; for (let i = 0; i < 3; i++) { this.nailK[i] = i < tfOut(f) ? 0 : 1; this.flK[i] = 1 - this.nailK[i]; } } }
  get hot() { return tfHot(this.form); }
  flash() {}                                                       // 산만 한 몸이 통째로 번쩍이지는 않는다
  impact(k = 0.5, lx = 0, lz = 0, leg = -1) { if (leg >= 0) this.hitK[leg] = min(1, this.hitK[leg] + k * 0.6); }
  resolveAction(name, o) {
    const p = this.proto; let key = name;
    if (name === 'windup') key = 'w' + (this._atk = o?.attack ?? 0); else if (name === 'strike') key = 's' + (o?.attack ?? this._atk ?? 0);
    if (!p.compiled.has(key)) p.compiled.set(key, p.defs[key] ? compileAction(this.rig, this.stance, p.defs[key]) : null);
    return p.compiled.get(key);
  }
  // 발 구르기: 다리 i 를 들어 (x,z)(모델 좌표)에 내려찍는다. t0 드는 시간, 그 뒤 곧바로 내려찍고 제자리로 돌아온다
  stomp(i, x, z, dur) { this.lift = { i, x, z, t: 0, dur }; }
  locomotion(P, t, m, dt) {
    const I = this.I, f = this.form, go = (v, to, up, dn) => (to > v ? min(to, v + dt * up) : max(to, v - dt * dn));
    this.sleep = go(this.sleep, f & TF.sleep ? 1 : 0, 0.5, 0.42); this.low = go(this.low, f & (TF.low | TF.sleep) ? 1 : 0, 2.6, f & TF.free ? 0.3 : 0.4); this.free = go(this.free, f & TF.free ? 1 : 0, 0.35, 1);
    for (let i = 0; i < 4; i++) { this.fold[i] = go(this.fold[i], f & (1 << i) ? 1 : 0, 3.2, 0.7); this.hitK[i] = max(0, this.hitK[i] - dt * 4); }
    for (let i = 0; i < 3; i++) { const out = i < tfOut(f); this.nailK[i] = go(this.nailK[i], out ? 0 : 1, 9, 9); this.flK[i] = go(this.flK[i], out ? 1 : 0, 0.55, 9); } this.flK[3] = go(this.flK[3], f & TF.free ? 1 : 0, 0.3, 9);
    const s = ease(this.sleep), r = this.free, br = sin(t * (0.9 - r * 0.35)), S = this.stance, T = this.proto.tuck, Q = this.proto.rest, low = this.lowE = this.low >= 1 ? 1 : 1 - (1 - this.low) ** 3;
    for (let i = 0; i < P.length; i++) P[i] = S[i] + (T[i] - S[i]) * s + (Q[i] - S[i]) * max(ease(r), low * (1 - s) * 0.55);
    // 숨, 두리번거림, 꼬리
    this.dropY = -SINK * low + 0.008 * br * (1 - low * 0.6); this._turn = this.gaze * (1 - s) * (1 - r); P[I.head * 3 + 1] += 0.03 * sin(t * 0.7); P[I.neck1 * 3] += 0.035 * br * (1 - s); P[I.neck3 * 3] -= 0.03 * br * (1 - s);
    for (let i = 1; i <= 4; i++) P[I['tail' + i] * 3 + 1] += 0.09 * sin(t * 0.9 - i * 0.7) * (1 - s) + 0.5 * s;
    // 꺾인 다리 쪽으로 몸이 기운다. 엎드려서도 숨 쉴 때마다 들썩인다
    let tx = 0, tz = 0; for (let i = 0; i < 4; i++) { const k = this.fold[i] * (1 - low) + this.hitK[i] * 0.12; tx += k * (i < 2 ? 0.075 : -0.075); tz -= k * (i % 2 ? -0.08 : 0.08); } this.tiltX = tx + 0.004 * br; this.tiltZ = tz; this.dropY -= (abs(tx) + abs(tz)) * 0.35;
  }
  applyPose(P, gw) {
    super.applyPose(P, gw);
    const I = this.I, b = this.bones, body = b[I.body], root = b[0];
    b[I.head].scale.setScalar(1.2); root.position.y += this.dropY; body.rotation.x += this.tiltX; body.rotation.z += this.tiltZ; { const g = this._turn || 0; b[I.neck1].rotation.y += g * 0.45; b[I.neck2].rotation.y += g * 0.35; b[I.head].rotation.y += g * 0.3; }      // 주저앉음과 기울기는 어떤 몸짓을 하든 그대로다
    for (let i = 0; i < 3; i++) { const k = max(0.001, this.nailK[i]), n = b[I['nail' + i]], f = b[I['fl' + i]], hot = this.hot === i ? 1 : 0; n.scale.setScalar(k); { const j = (hot && this.loose ? 0.05 : 0) + (i === tfOut(this.form) ? (this.jolt || 0) * 0.09 : 0); n.rotation.set(sin(this.time * 19) * j, 0, cos(this.time * 16) * j); } f.scale.setScalar(max(0.001, ease(this.flK[i]))); } b[I.flA].scale.setScalar(1); b[I.flA].scale.y = 1; const A3 = ease(this.flK[3]); b[I.flA].scale.set(1, 1, 1); if (A3 < 0.999) { b[I.flA].scale.set(0.9 + 0.1 * A3, max(0.001, A3), 0.9 + 0.1 * A3); b[I.flA].position.y = -0.09 * (1 - A3); } else b[I.flA].position.y = 0;
    this.flowers.visible = this.flK[0] + this.flK[1] + this.flK[2] + this.flK[3] > 0;
    // 다리: 발은 땅에 박혀 있고, 몸이 돌면 한 발씩 떼어 옮긴다
    _q.setFromEuler(_e.set(root.rotation.x, root.rotation.y, root.rotation.z, 'YXZ')); _m.compose(root.position, _q, _one); _qb.setFromEuler(_e.set(body.rotation.x, body.rotation.y, body.rotation.z, 'YXZ')); _i.compose(body.position, _qb, _one); _m.multiply(_i); this.bodyM = (this.bodyM || new THREE.Matrix4()).copy(_m); _i.copy(_m).invert(); _q.multiply(_qb).invert();
    const dt = this._dt || 0.016, yaw = this.group.rotation.y, S = this.planted ||= FEET.map(([x, z]) => ({ x, z, k: 1, fx: x, fz: z, yaw })), low = this.lowE || 0, calm = this.sleep;
    for (let i = 0; i < 4; i++) {
      const s = S[i], [hx, hz] = FEET[i], d = atan2(sin(s.yaw - yaw), cos(s.yaw - yaw)), c = cos(d), n = sin(d); let x = hx * c + hz * n, z = -hx * n + hz * c, y = 0;
      if (s.k >= 1) { const other = S[i ^ 3], far = abs(d); if (far > 0.13 && other.k >= 1 | far > 0.3 && S.every((e) => e === s || e.k >= 1 || e === other)) { s.k = 0; s.from = s.yaw; } if (far > 0.8) s.yaw = yaw; } else { s.k = min(1, s.k + dt * 2.1); const e = ease(s.k), dd = atan2(sin(yaw - s.from), cos(yaw - s.from)); s.yaw = s.from + dd * e; y = 0.13 * sin(PI * s.k); if (s.k >= 1) this.onStep?.(i, hx, hz); }
      const u = this.lift; if (u && u.i === i) { const t = u.t / u.dur; if (t < 1) { const e = ease(min(1, t / 0.7)); y = 0.3 * e + 0.01 * sin(u.t * 40) * e; x = lerp(x, lerp(hx, u.x, 0.55), e); z = lerp(z, lerp(hz, u.z, 0.55), e); } else { const w = u.t - u.dur; if (w < 0.09) { const e = (w / 0.09) ** 2; y = 0.3 * (1 - e); x = lerp(lerp(hx, u.x, 0.55), u.x, e); z = lerp(lerp(hz, u.z, 0.55), u.z, e); } else if (w < 0.75) { x = u.x; z = u.z; } else { const e = ease(min(1, (w - 0.75) / 0.5)); x = lerp(u.x, hx, e); z = lerp(u.z, hz, e); y = 0.1 * sin(PI * e); if (e >= 1) this.lift = null; } } }
      // 주저앉으면 발이 바깥으로 미끄러지고, 꺾인 다리는 안으로 접힌다
      const L0 = hypot(hx, hz), ox = hx / L0, oz = hz / L0, fd = this.fold[i] * (1 - low), sp = low * ((1 - calm) * 0.42 - calm * 0.5); x += ox * sp - ox * fd * 0.1; z += oz * sp * 0.7 + (i < 2 ? -1 : 1) * fd * 0.16; y += this.hitK[i] * 0.01 * sin(this.time * 60);
      _t.set(x, y, z).applyMatrix4(_i); const hp = HIPS[i]; _o.set(hp[0], hp[1] - CY, hp[2]); _d.subVectors(_t, _o); let D = _d.length(); const mx = LA + LB - 0.012; if (D > mx) { _d.multiplyScalar(mx / D); D = mx; } if (D < 0.12) { _d.setLength(0.12); D = 0.12; }
      // 무릎은 바깥쪽 위로 굽는다
      const a = (LA * LA + D * D - LB * LB) / (2 * D), hgt = sqrt(max(0, LA * LA - a * a)); _v.set(ox * 0.9 - calm * 2 * oz, 0.35 + low * (0.7 - calm * 1.4), oz * 0.5 + (i < 2 ? 0.25 : -0.25) + calm * 2 * ox); _k.copy(_d).normalize(); _v.addScaledVector(_k, -_v.dot(_k)).normalize(); _k.multiplyScalar(a).addScaledVector(_v, hgt);
      const H = b[I['hip' + i]], N = b[I['knee' + i]], F = b[I['foot' + i]]; _q2.setFromUnitVectors(_dn, _v.copy(_k).normalize()); H.quaternion.copy(_q2); _d.sub(_k).normalize(); _q2.invert(); _d.applyQuaternion(_q2); N.quaternion.setFromUnitVectors(_dn, _d);
      F.quaternion.copy(N.quaternion).invert().multiply(_q2).multiply(_q); if (fd > 0.01) F.rotateX((i < 2 ? 1 : -1) * fd * 0.7);
    }
  }
  update(dt) { this._dt = dt; if (this.lift) this.lift.t += dt; super.update(dt); }
  afterUpdate(dt) {
    if (this.sleep > 0.4) { this.bones[this.eyesI].scale.set(1, 0.08, 1); return; }
    blinkEyes(this, dt); if (this.glowMesh) this.glowMesh.visible = true;
  }
  // 등 위 (lx, lz)(거북 기준, m)의 세계 높이
  deckY(lx, lz) { if (!this.bodyM) return this.group.position.y + TITAN.stand + shellAt(lx, lz); _v.set(lx * K, shellAt(lx, lz) * K, lz * K).applyMatrix4(this.bodyM); return this.group.position.y + _v.y * this.scale; }
  // 본에 붙은 점의 세계 자리
  at(bone, x = 0, y = 0, z = 0, out = new THREE.Vector3()) { const q = this.bones[this.I[bone]]; q.updateWorldMatrix(true, false); return out.set(x * K, y * K, z * K).applyMatrix4(q.matrixWorld); }
}

// 다리와 쇠못의 몸: 보이지 않고 이름표와 맞는 자리만 있다. 때리면 거북의 그 자리가 반응한다
export class PartModel {
  constructor(def) { this.group = new THREE.Group(); this.height = def.look.h; this.part = def.look.part; this.refSpeed = 1; this.scale = 1; this.bones = []; this.squash = 0; }
  update() {} play() {} stop() {} setMove() {} setDead() {} setForm() {} setStealth() {} setOutline() {} setFar() {} flash() {} tickFlash() {} dispose() { this.group.removeFromParent(); }
  impact(k) { this.onHit?.(k); }
  getAnchor() { return null; }
}

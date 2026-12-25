// 천 마디 지네의 몸. 머리 하나와 마디 열둘이 저마다 하나의 모델이고, 이어서 놓으면 한 몸이 된다(놓는 일은 client/src/jine.js).
//   마디는 등딱지가 좌우로 갈라져 있어, 끊기면 벌어지며 속살이 드러난다. 끝 마디에는 긴 꼬리다리가 달린다.
import * as THREE from 'three';
import { Builder, RigModel, makeRig, makePose, compileAction, mix } from './util.js';
import { eye, rgb } from './flesh.js';
import { JF } from '@shared/jine.js';

const { sin, cos, max, min, abs, PI, pow, atan2, hypot, sqrt } = Math, TAU = PI * 2, lerp = (a, b, t) => a + (b - a) * t, cl = (x, a, b) => (x < a ? a : x > b ? b : x), sm = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const C = { deep: '#141a38', shell: '#232c5e', lite: '#3d4c94', red: '#c8283a', edge: '#ff6a4a', soft: '#3a1424', flesh: '#f08a78', belly: '#8e3040', leg: '#ffb338', leg2: '#e8662c', tip: '#3a1220', glow: '#ff7a2c', hot: '#ffd86a' };

// f(u 0~1, v 0~1) → [x,y,z] 로 두께 있는 판을 빚는다. col(u,v) 는 윗면의 색, under 는 아랫면 색
function slab(B, f, nu, nv, th, col, under, o = {}) {
  if (Builder.replay) return;
  const P = [], K = [], I = [], W = nv + 1, a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3(), flip = o.flip ? -1 : 1, top = [], bot = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const u = i / nu, v = j / nv, e = 1e-3, p = f(u, v), q = f(u < 0.5 ? u + e : u - e, v), r = f(u, v < 0.5 ? v + e : v - e);
    a.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]).multiplyScalar(u < 0.5 ? 1 : -1); b.set(r[0] - p[0], r[1] - p[1], r[2] - p[2]).multiplyScalar(v < 0.5 ? 1 : -1); n.crossVectors(a, b).multiplyScalar(flip).normalize();
    const t = th * (o.thin ? o.thin(u, v) : 1); top.push(p); bot.push([p[0] - n.x * t, p[1] - n.y * t, p[2] - n.z * t]); K.push(rgb(col(u, v)));
  }
  const pos = [], c = [], un = rgb(under), quad = (A, B2, C2, D, ca, cb, cc, cd) => { const s = pos.length / 3; pos.push(...A, ...B2, ...C2, ...D); c.push(...ca, ...cb, ...cc, ...cd); if (o.flip) I.push(s, s + 2, s + 1, s, s + 3, s + 2); else I.push(s, s + 1, s + 2, s, s + 2, s + 3); };
  // 윗면은 이어진 면(부드러운 음영), 아랫면과 테두리는 따로
  for (const p of top) P.push(...p); const Ct = K.flat(), It = [];
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const s = i * W + j, q = [s, s + W, s + W + 1, s, s + W + 1, s + 1]; It.push(...(o.flip ? [q[0], q[2], q[1], q[3], q[5], q[4]] : q)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Ct, 3)); g.setIndex(It); g.computeVertexNormals(); B.add(g, null, o);
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const s = i * W + j; quad(bot[s], bot[s + 1], bot[s + W + 1], bot[s + W], un, un, un, un); }
  const rim = (s, e) => { const k = o.rim ? rgb(o.rim) : null, ks = k || K[s], ke = k || K[e]; quad(top[s], top[e], bot[e], bot[s], ks, ke, ke, ks); };
  for (let i = 0; i < nu; i++) { rim((i + 1) * W, i * W); rim(i * W + nv, (i + 1) * W + nv); }
  for (let j = 0; j < nv; j++) { rim(j, j + 1); rim(nu * W + j + 1, nu * W + j); }
  const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); h.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); h.setIndex(I); h.computeVertexNormals(); B.add(h, null, { ...o, line: false });
}
// 휘어 가는 뿔·다리·집게: pts [[x,y,z,r,색],...] 를 부드럽게 잇는다
const horn = (B, pts, o = {}) => { if (Builder.replay) return; const cv = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]))), n = o.n ?? 9, rings = []; for (let i = 0; i <= n; i++) { const t = i / n, p = cv.getPoint(t), f = t * (pts.length - 1), k = min(pts.length - 2, f | 0), w = f - k, a = pts[k], b = pts[k + 1], r = max(0.004, lerp(a[3], b[3], w)); rings.push({ p: p.toArray(), rx: r, rz: r * (o.flat ?? 1), col: mix(a[4], b[4], w) }); } B.sweep(rings, { seg: o.seg ?? 9, capStart: 'round', capEnd: 'point', capSeg: 2, ref: o.ref || [0, 1, 0], bone: o.bone, ...(o.line === false ? { line: false } : null) }); };

// 등딱지 반쪽(왼쪽 sd=1). w 반너비, h 솟은 높이, y 옆 가장자리 높이, z0 앞 ~ z1 뒤. 뒤로 갈수록 넓어지고 뒤 가장자리가 들려 다음 판을 덮는다
function plate(B, { sd, w, h, y, z0, z1, bone, o, rib = 1, molt }) {
  const f = (u, v) => { const back = pow(u, 3), W = w * (0.86 + 0.14 * sin(min(1, u * 1.15) * PI * 0.6)) * (1 + 0.04 * back), x = W * sin(v * 1.42) / sin(1.42), q = x / W; return [sd * x - (o ? o[0] : 0), y + h * pow(max(0, 1 - pow(q, 2.6)), 0.62) + 0.13 * sm(0.86, 1, v) + 0.1 * back * (1 - v * 0.4) - 0.12 * pow(1 - u, 4) - (o ? o[1] : 0), lerp(z0, z1, u) - 0.16 * v * v + 0.05 * back - (o ? o[2] : 0)]; };
  const col = (u, v) => { const e = max(sm(0.8, 0.93, v), sm(0.84, 0.93, u)), g = 0.5 + 0.5 * sin(v * 9 + 1.2), ridge = rib * max(0, 1 - abs(v - 0.5) * 9) * 0.6; let c = mix(C.deep, C.shell, sm(0, 0.6, u) * 0.8 + 0.2 * g); c = mix(c, C.lite, ridge * sm(0.1, 0.5, u)); return mix(c, v > 0.97 || u > 0.98 ? C.edge : C.red, e); };
  if (molt) slab(B, f, 7, 9, 0.06, (u, v) => mix(mix(mix('#7d6250', '#d9c39a', sm(0, 0.5, u)), '#f0e4c4', max(0, 1 - abs(v - 0.42) * 6) * 0.7), '#b8624a', max(sm(0.86, 0.94, v), sm(0.78, 0.88, u)) * 0.85), '#6a4c40', { flip: sd > 0, rim: '#e8b48a' });
  else slab(B, f, 9, 12, 0.075, col, '#511826', { bone, flip: sd > 0, rim: C.edge });
}
// 다리 한 짝: 엉덩이에서 무릎으로 솟았다가 발끝으로 내려꽂힌다
const HIP = [0.92, 0.74], KNEE = [0.86, 0.72], FOOT = [0.62, -0.78], TIP = [0.26, -0.66];
const legDef = (k, sd, z, s = 1, par = 'body', y = 0) => [['hip' + k, par, sd * HIP[0] * s, HIP[1] + y, z], ['knee' + k, 'hip' + k, sd * KNEE[0] * s, KNEE[1] * s, 0], ['foot' + k, 'knee' + k, sd * FOOT[0] * s, FOOT[1] * s, 0]];
function leg(B, k, sd, s = 1) {
  horn(B, [[-sd * 0.1, -0.05, 0, 0.2 * s, C.leg2], [sd * KNEE[0] * 0.45 * s, KNEE[1] * 0.62 * s, 0, 0.17 * s, C.leg2], [sd * KNEE[0] * 1.02 * s, KNEE[1] * 1.03 * s, 0, 0.125 * s, C.leg]], { bone: 'hip' + k, n: 6, seg: 8 }); B.orb(0.155 * s, C.leg2, { bone: 'knee' + k }, 10, 7);
  horn(B, [[0, 0, 0, 0.13 * s, C.leg], [sd * FOOT[0] * 0.55 * s, FOOT[1] * 0.4 * s, 0, 0.12 * s, C.leg], [sd * FOOT[0] * 1.01 * s, FOOT[1] * 1.02 * s, 0, 0.085 * s, C.leg2]], { bone: 'knee' + k, n: 5, seg: 8 }); B.orb(0.1 * s, C.leg, { bone: 'foot' + k }, 8, 6);
  horn(B, [[0, 0, 0, 0.09 * s, C.leg2], [sd * TIP[0] * 0.75 * s, TIP[1] * 0.5 * s, 0, 0.065 * s, C.tip], [sd * TIP[0] * s, TIP[1] * s, 0, 0.012, '#1c0a14']], { bone: 'foot' + k, n: 4, seg: 7 });
}
// 살: 등딱지 밑의 몸통. rs [[z, y, rx, ry, 색], ...]
const trunk = (B, rs, o = {}) => B.sweep(rs.map(([z, y, rx, ry, col]) => ({ p: [0, y, z], rx, rz: ry, col })), { seg: 14, ref: [0, 1, 0], capStart: 'round', capEnd: 'round', capSeg: 2, bone: 'body', ...o });

const CROSS = 0.98, SPLIT = [0.06, 1.62];      // 등줄기(반쪽 등딱지가 벌어지는 축은 옆 가장자리)
function buildSeg(tail) {
  const def = [['root', null, 0, 0, 0], ['body', 'root', 0, 0, 0], ['shL', 'body', 1.1, 1.0, 0], ['shR', 'body', -1.1, 1.0, 0], ['core', 'body', 0, 1.18, 0]], legs = tail ? [[1, 0.62], [-1, 0.62]] : [[1, 0.62], [-1, 0.62], [1, -0.6], [-1, -0.6]];
  legs.forEach(([sd, z], k) => def.push(...legDef(k, sd, z))); if (tail) for (const sd of [1, -1]) { const s = sd > 0 ? 'L' : 'R'; def.push(['t1' + s, 'body', sd * 0.55, 0.95, -1.0], ['t2' + s, 't1' + s, sd * 0.75, 0.72, -1.15], ['t3' + s, 't2' + s, sd * 0.42, 0.1, -1.35], ['t4' + s, 't3' + s, sd * 0.1, -0.2, -1.25]); }
  const rig = makeRig(def), B = new Builder(rig), G = new Builder(rig);
  // 몸통과 배
  trunk(B, tail ? [[1.5, 0.98, 0.74, 0.42, C.soft], [0.5, 0.96, 0.92, 0.46, C.belly], [-0.6, 0.94, 0.8, 0.42, C.belly], [-1.35, 0.95, 0.42, 0.28, C.soft]] : [[1.55, 0.98, 0.72, 0.42, C.soft], [0.8, 0.96, 0.92, 0.47, C.belly], [0, 0.97, 0.8, 0.43, C.soft], [-0.8, 0.96, 0.92, 0.47, C.belly], [-1.55, 0.98, 0.72, 0.42, C.soft]]);
  // 앞뒤의 둥근 관절: 몸이 크게 꺾여도 속이 비어 보이지 않는다
  for (const z of tail ? [1.02] : [1.02, -1.04]) { B.orb(0.62, '#8c2438', { bone: 'body', pos: [0, 1.0, z], scale: [1.5, 0.92, 0.92] }, 18, 12); const e = z > 0 ? 1 : -1; for (const [r, y, c] of [[0.8, 0.86, '#c8424a'], [0.55, 0.62, '#e0705c']]) B.sweep(Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * PI, k = r; return { p: [cos(a) * 0.93 * k, 1.0 + sin(a) * 0.57 * k, z + e * 0.57 * sqrt(max(0, 1 - k * k)) + e * 0.02], rx: 0.045, rz: 0.045, col: c }; }), { seg: 6, ref: [0, 0, 1], bone: 'body' }); }
  for (const z of tail ? [0.5] : [0.72, -0.62]) slab(B, (u, v) => { const x = (v * 2 - 1) * 0.72; return [x, 0.52 + 0.1 * pow(abs(v * 2 - 1), 2.5), z + 0.42 - u * 0.9]; }, 3, 8, 0.05, (u) => mix('#e07a5c', '#a83a44', u), '#6a2030', { bone: 'body' });
  // 속살: 등딱지가 벌어지면 드러나는 붉게 달아오른 심지
  G.sweep([[1.1, 1.3, 0.05], [0.7, 1.4, 0.46], [0, 1.42, 0.5], [-0.7, 1.4, 0.46], [-1.1, 1.3, 0.05]].map(([z, y, r]) => ({ p: [0, y - 1.18, z], rx: r, rz: 0.12, col: r > 0.3 ? C.glow : '#c8283a' })), { seg: 12, ref: [0, 1, 0], bone: 'core', capStart: 'round', capEnd: 'round', capSeg: 2 });
  for (let i = -2; i <= 2; i++) G.orb(0.13, C.hot, { bone: 'core', pos: [0, 0.31, i * 0.36], scale: [1.5, 0.55, 1] }, 10, 6);
  // 등딱지: 큰 판 둘이 앞에서 뒤로 겹친다
  for (const sd of [1, -1]) {
    const bone = sd > 0 ? 'shL' : 'shR', o = [sd * 1.1, 1.0, 0];
    if (tail) { plate(B, { sd, w: 1.22, h: 0.66, y: 1.0, z0: 1.35, z1: -0.25, bone, o }); plate(B, { sd, w: 0.98, h: 0.5, y: 0.98, z0: 0.05, z1: -1.5, bone, o }); } else { plate(B, { sd, w: 1.26, h: 0.68, y: 1.0, z0: 1.4, z1: -0.12, bone, o }); plate(B, { sd, w: 1.2, h: 0.62, y: 0.98, z0: 0.08, z1: -1.42, bone, o }); }
    // 등딱지 옆구리의 가시
    for (const z of tail ? [-0.1] : [-0.02, -1.3]) horn(B, [[sd * 0.02, 0.03, z, 0.12, C.red], [sd * 0.22, 0.1, z - 0.16, 0.09, C.red], [sd * 0.4, 0.26, z - 0.42, 0.01, C.hot]], { bone, n: 5, seg: 7 });
  }
  // 등줄기의 볏: 왼쪽 판에 붙어 이음새를 가린다
  for (const [z, s] of tail ? [[0.55, 1], [-0.55, 0.8]] : [[0.62, 1], [-0.7, 0.9]]) { horn(B, [[-1.1, 0.6, z + 0.35, 0.05, C.deep], [-1.1, 0.72, z, 0.15 * s, C.lite], [-1.1, 0.82, z - 0.42, 0.11 * s, C.red], [-1.1, 1.02 + 0.1 * s, z - 0.86, 0.01, C.edge]], { bone: 'shL', n: 8, seg: 8, flat: 0.8 }); }
  legs.forEach(([sd], k) => leg(B, k, sd, tail ? 0.9 : 1));
  // 꼬리다리: 뒤로 길게 뻗은 두 갈래의 갈고리
  if (tail) for (const sd of [1, -1]) { const s = sd > 0 ? 'L' : 'R'; horn(B, [[0, 0, 0.1, 0.24, C.red], [sd * 0.36, 0.42, -0.5, 0.26, C.leg2], [sd * 0.75, 0.72, -1.15, 0.2, C.leg2]], { bone: 't1' + s, n: 7 }); horn(B, [[0, 0, 0, 0.21, C.leg2], [sd * 0.26, 0.14, -0.7, 0.2, C.leg], [sd * 0.42, 0.1, -1.35, 0.15, C.leg]], { bone: 't2' + s, n: 6 }); horn(B, [[0, 0, 0, 0.16, C.leg2], [sd * 0.08, -0.04, -0.6, 0.14, C.leg2], [sd * 0.1, -0.2, -1.25, 0.1, C.red]], { bone: 't3' + s, n: 6 }); horn(B, [[0, 0, 0, 0.11, C.red], [-sd * 0.05, -0.08, -0.4, 0.08, C.tip], [-sd * 0.22, 0.06, -0.85, 0.008, '#1c0a14']], { bone: 't4' + s, n: 6 }); for (const q of [0.35, 0.8]) horn(B, [[sd * 0.3 * q, 0.1, -1.3 * q, 0.09, C.red], [sd * (0.3 * q + 0.2), 0.3, -1.3 * q - 0.14, 0.006, C.hot]], { bone: 't2' + s, n: 3, seg: 6 }); }
  return { rig, geometry: B.build(), glowGeometry: G.build(), legs, height: 1.75, bound: new THREE.Sphere(new THREE.Vector3(0, 0.9, tail ? -1.4 : 0), tail ? 4.4 : 3) };
}

const HY = 1.5, HZ = 0.35;                    // 머리의 가운데
function buildHead() {
  const def = [['root', null, 0, 0, 0], ['body', 'root', 0, 0, 0], ['head', 'body', 0, HY, HZ - 0.9], ['eyes', 'head', 0, 0.28, 1.2], ['jawL', 'head', 0.92, -0.42, 0.5], ['jawR', 'head', -0.92, -0.42, 0.5], ['mawL', 'head', 0.26, -0.5, 1.45], ['mawR', 'head', -0.26, -0.5, 1.45]];
  for (const sd of [1, -1]) { const s = sd > 0 ? 'L' : 'R'; def.push(['a1' + s, 'head', sd * 0.46, 0.5, 1.5], ['a2' + s, 'a1' + s, sd * 0.5, 0.75, 0.55], ['a3' + s, 'a2' + s, sd * 0.62, 0.42, 0.25], ['a4' + s, 'a3' + s, sd * 0.66, -0.02, -0.1], ['a5' + s, 'a4' + s, sd * 0.56, -0.34, -0.3]); }
  const legs = [[1, -0.75], [-1, -0.75], [1, -1.95], [-1, -1.95]]; legs.forEach(([sd, z], k) => def.push(...legDef(k, sd, z, 1, 'body', k < 2 ? 0.12 : 0))); def.push(['shL', 'body', 1.1, 1.0, -1.7], ['shR', 'body', -1.1, 1.0, -1.7]);
  const rig = makeRig(def), B = new Builder(rig), G = new Builder(rig), hb = { bone: 'head' };
  trunk(B, [[0.1, 1.35, 0.7, 0.5, C.soft], [-0.8, 1.16, 0.86, 0.5, C.belly], [-1.9, 1.0, 0.9, 0.47, C.belly], [-2.9, 0.98, 0.72, 0.42, C.soft]]);
  for (const sd of [1, -1]) { const bone = sd > 0 ? 'shL' : 'shR', o = [sd * 1.1, 1.0, -1.7]; plate(B, { sd, w: 1.18, h: 0.66, y: 1.14, z0: 0.1, z1: -1.4, bone, o }); plate(B, { sd, w: 1.24, h: 0.66, y: 1.0, z0: -1.15, z1: -2.75, bone, o }); horn(B, [[sd * 0.02, 0.03, -0.95, 0.12, C.red], [sd * 0.22, 0.1, -1.1, 0.09, C.red], [sd * 0.4, 0.26, -1.36, 0.01, C.hot]], { bone, n: 5, seg: 7 }); }
  // ---- 얼굴: 옻칠한 투구 같은 머리판. 앞은 좁고 둥글며 뒤로 갈수록 넓게 벌어진다
  const L = 2.15, wAt = (u) => 0.5 + 0.88 * sm(0, 0.72, u) + 0.1 * sin(u * PI) , top = (u) => 0.14 + 0.56 * pow(sin(min(1, u * 0.95 + 0.14) * PI * 0.62), 0.8) + 0.1 * pow(u, 3);
  for (const sd of [1, -1]) {
    const f = (u, v) => { const W = wAt(u), x = W * sin(v * 1.45) / sin(1.45), q = x / W; return [sd * x, 0.1 + top(u) * pow(max(0, 1 - pow(q, 2.3)), 0.6) + 0.1 * sm(0.88, 1, v) - 0.1 * v * v * (1 - u), lerp(1.72, 1.72 - L, u) - 0.5 * pow(q, 2) * (1 - u) * 1.1 - 0.34 * sm(0.4, 1, v) * u]; };
    slab(B, f, 14, 14, 0.1, (u, v) => { const e = max(sm(0.82, 0.95, v), sm(0.9, 0.98, u), 1 - sm(0.0, 0.1, u)), mask = sm(0.05, 0.3, u) * (1 - sm(0.55, 0.9, u)), band = max(0, 1 - abs(v - 0.42 - 0.24 * u) * 11) * mask; let c = mix('#7e1526', '#d42a38', sm(0.9, 0.1, u) * 0.55 + 0.45 * sm(0.0, 0.7, 1 - v)); c = mix(c, C.deep, sm(0.55, 0.95, u) * 0.75); c = mix(c, '#ffb04a', band * 0.9); return mix(c, C.edge, e * 0.85); }, '#3a0f1c', { ...hb, flip: sd > 0, rim: C.hot });
    // 투구 뒤로 뻗은 뿔 셋
    for (const [x, y, z, l, r] of [[0.32, 0.72, -0.12, 1.05, 0.17], [0.78, 0.5, -0.12, 0.9, 0.15], [1.18, 0.22, -0.1, 0.72, 0.13]]) horn(B, [[sd * x * 0.92, y - 0.1, z + 0.4, r * 0.8, '#7e1526'], [sd * x, y, z, r, C.red], [sd * (x + 0.12 * l), y + 0.26 * l, z - 0.5 * l, r * 0.7, C.leg2], [sd * (x + 0.2 * l), y + 0.64 * l, z - 0.92 * l, 0.012, C.hot]], { ...hb, n: 9, seg: 9 });
    // 눈두덩: 성난 눈썹처럼 앞으로 쏠린 능선
    horn(B, [[sd * 0.16, 0.4, 1.56, 0.05, C.deep], [sd * 0.42, 0.56, 1.36, 0.12, C.shell], [sd * 0.78, 0.66, 1.0, 0.13, C.shell], [sd * 1.12, 0.74, 0.5, 0.02, C.lite]], { ...hb, n: 9, seg: 9 });
    eye(B, G, [sd * 0.72, HY + 0.28 + 0.07, HZ + 0.3 + 0.31], [sd * 0.5, 0.2, 0.9], sd, { bone: 'eyes', w: 0.34, up: 0.22, lo: 0.14, frown: 0.7, tilt: 0.42, col: '#ffe27a', iris: '#ff8a2a', iris2: '#ffb648', pupil: 'slit', line: '#1a0a16', lw: 0.07, lift: 0.05, bulge: 1.5 });
    B.orb(0.33, '#2a0d1c', { ...hb, pos: [sd * 0.56, 0.31, 1.2], scale: [1.05, 0.72, 0.9] }, 14, 10); for (let i = 0; i < 2; i++) G.orb(0.055 - i * 0.012, '#ff9a3a', { bone: 'eyes', pos: [sd * (0.98 + i * 0.12), 0.16 + i * 0.05, -0.18 - i * 0.2] }, 8, 6);
    // 독니: 뺨에서 바깥으로 크게 벌어졌다가 앞에서 맞물린다
    const j = sd > 0 ? 'jawL' : 'jawR'; horn(B, [[-sd * 0.12, 0.05, -0.35, 0.3, '#7e1526'], [sd * 0.2, 0, 0.2, 0.36, C.red], [sd * 0.3, -0.05, 0.85, 0.29, C.leg2], [-sd * 0.02, -0.12, 1.5, 0.19, C.leg], [-sd * 0.52, -0.16, 1.92, 0.015, C.tip]], { bone: j, n: 14, seg: 12, flat: 0.78 });
    horn(B, [[sd * 0.2, -0.05, 0.55, 0.11, C.leg2], [-sd * 0.06, -0.08, 0.78, 0.08, C.leg], [-sd * 0.24, -0.08, 0.86, 0.01, C.tip]], { bone: j, n: 5, seg: 7 }); G.orb(0.075, '#b8ff5a', { bone: j, pos: [-sd * 0.5, -0.17, 1.9], scale: [1, 1, 1.3] }, 8, 6);
    // 입가의 작은 다리
    const m = sd > 0 ? 'mawL' : 'mawR'; horn(B, [[0, 0.05, -0.2, 0.12, C.belly], [sd * 0.14, -0.1, 0.14, 0.1, C.flesh], [sd * 0.02, -0.28, 0.4, 0.015, C.tip]], { bone: m, n: 6, seg: 8 });
    // 더듬이: 마디마다 굵어졌다 가늘어진다
    const s = sd > 0 ? 'L' : 'R', AN = [[0.5, 0.75, 0.55, 0.12, 0.1], [0.62, 0.42, 0.25, 0.098, 0.084], [0.66, -0.02, -0.1, 0.082, 0.066], [0.56, -0.34, -0.3, 0.064, 0.046], [0.4, -0.5, -0.36, 0.044, 0.006]]; AN.forEach(([x, y, z, r0, r1], i) => { const bone = 'a' + (i + 1) + s, n = 3; for (let q = 0; q < n; q++) { const a = q / n, b = (q + 1) / n, ra = lerp(r0, r1, a), rb = lerp(r0, r1, b), cc = mix('#c8283a', '#ffb648', (i * n + q) / 14); B.sweep([{ p: [sd * x * a, y * a, z * a], rx: ra * 0.72, rz: ra * 0.72, col: C.tip }, { p: [sd * x * lerp(a, b, 0.25), y * lerp(a, b, 0.25), z * lerp(a, b, 0.25)], rx: ra, rz: ra, col: cc }, { p: [sd * x * lerp(a, b, 0.85), y * lerp(a, b, 0.85), z * lerp(a, b, 0.85)], rx: rb * 1.12, rz: rb * 1.12, col: cc }, { p: [sd * x * b, y * b, z * b], rx: rb * 0.7, rz: rb * 0.7, col: C.tip }], { seg: 7, bone, capStart: 'round', capEnd: 'round', capSeg: 2 }); } });
  }
  // 턱과 입 속
  B.orb(0.72, '#5a1626', { ...hb, pos: [0, -0.2, 0.75], scale: [1.35, 0.62, 1.15] }, 18, 12); B.orb(0.4, '#1c0810', { ...hb, pos: [0, -0.3, 1.42], scale: [0.95, 0.72, 0.6] }, 14, 10); G.orb(0.2, '#ff5a2a', { ...hb, pos: [0, -0.32, 1.52], scale: [1.1, 0.6, 0.6] }, 12, 8);
  // 이마의 구슬: 천 년 묵은 기운이 맺힌 자리
  G.orb(0.15, '#8affc8', { ...hb, pos: [0, 0.68, 1.02], scale: [0.85, 0.6, 1.35] }, 14, 10); B.add(new THREE.TorusGeometry(0.165, 0.045, 8, 18), C.leg, { ...hb, pos: [0, 0.65, 1.02], rot: [-PI / 2 + 0.32, 0, 0], scale: [1, 1.45, 1] });
  legs.forEach(([sd], k) => leg(B, k, sd));
  return { rig, geometry: B.build(), glowGeometry: G.build(), legs, height: 2.4, bound: new THREE.Sphere(new THREE.Vector3(0, 1.3, 0), 4.6) };
}

// ---------------------------------------------------------------- 움직임
const HEAD_ACTS = (() => {
  const base = { head: [0.1, 0, 0] }, open = { jawL: [0, 0.62, 0], jawR: [0, -0.62, 0] }, shut = { jawL: [0, -0.22, 0], jawR: [0, 0.22, 0] };
  return {
    bite: { hold: true, keys: [[0.5, { head: [-0.42, 0, 0], ...open, root: [0, 0.35, -0.5] }, 'out'], [1, { head: [-0.5, 0, 0], jawL: [0, 0.75, 0], jawR: [0, -0.75, 0], root: [0, 0.4, -0.7] }]], tremble: 1 },
    snap: { keys: [[0, { head: [0.1, 0, 0], jawL: [0, 0.75, 0], jawR: [0, -0.75, 0] }], [0.12, { head: [0.16, 0, 0], jawL: [0, -0.42, 0], jawR: [0, 0.42, 0], root: [0, -0.1, 0.5] }, 'in'], [0.6, { ...base, ...shut }]] },
    spit: { hold: true, keys: [[0.5, { head: [-0.62, 0, 0], ...open, root: [0, 0.55, -0.4], mawL: [0, 0.4, 0], mawR: [0, -0.4, 0] }, 'out'], [1, { head: [-0.72, 0, 0], jawL: [0, 0.7, 0], jawR: [0, -0.7, 0], root: [0, 0.6, -0.45] }]], tremble: 0.6 },
    spat: { keys: [[0, { head: [-0.72, 0, 0], ...open }], [0.16, { head: [0.24, 0, 0], jawL: [0, 0.4, 0], jawR: [0, -0.4, 0], root: [0, 0.1, 0.5] }, 'in'], [0.6, base]] },
    roar: { keys: [[0.2, { head: [0.25, 0, 0], ...shut }], [0.4, { head: [-0.75, 0, 0], jawL: [0, 0.95, 0], jawR: [0, -0.95, 0], root: [0, 0.8, -0.3] }, 'snap'], [0.85, { head: [-0.7, 0, 0], jawL: [0, 0.9, 0], jawR: [0, -0.9, 0], root: [0, 0.75, -0.3] }]], tremble: 2 },
    puff: { hold: true, keys: [[0.4, { head: [0.2, 0, 0], ...shut, root: [0, -0.05, -0.2] }, 'out'], [1, { head: [-0.35, 0, 0], ...open, root: [0, 0.4, 0] }]], tremble: 1 },
    hurt: { keys: [[0.15, { head: [-0.3, 0.3, 0.25], ...open }, 'snap'], [0.5, { head: [0.1, -0.25, -0.15], jawL: [0, 0.3, 0], jawR: [0, -0.3, 0] }]] },
  };
})();
class JineModel extends RigModel {
  constructor(p, kind) {
    super({ rig: p.rig, geometry: p.geometry, glowGeometry: p.glowGeometry, scale: 1, height: p.height, bound: p.bound, outlineThick: 0.02, toon: { rim: 0.5, spec: { k: 0.55, p: 34 } } });
    this.proto = p; this.kind = kind; this.I = p.rig.index; this.head = kind === 'head'; this.form = 0; this.br = 0; this.gn = 0; this.phase = 0; this.wave = 0; this.stampK = 0; this.lim = 0; this.hitA = 0; this.air = 0; this.stance = p.stance; this.glowK = 1; this.fury = 0; this.gazeY = this.gazeP = 0; this.death = 0; this.neck = 0;
  }
  setForm(f, now) { this.form = f | 0; if (now) { this.br = f & JF.broken ? 1 : 0; this.gn = f & JF.gone ? 1 : 0; this.lim = this.br; } }
  impact(k = 0.5) { this.hitA = min(1, this.hitA + k * 0.7); }
  stamp() { this.stampK = 1; }
  resolveAction(name) { const p = this.proto, d = this.head && (HEAD_ACTS[name] || (name === 'strike' ? HEAD_ACTS.snap : name === 'windup' ? HEAD_ACTS.bite : null)); if (!d) return null; if (!p.compiled.has(name)) { const e = { ...d }; if (d.tremble) { const H = this.I.head * 3, k = d.tremble; e.fn = (Q, u, t) => { Q[H + 1] += sin(t * 37) * 0.025 * k; Q[H + 2] += sin(t * 29) * 0.02 * k; }; } p.compiled.set(name, compileAction(this.rig, this.stance, e)); } return p.compiled.get(name); }
  locomotion(P, t, m, dt) {
    const I = this.I, go = (v, to, a, b) => (to > v ? min(to, v + dt * a) : max(to, v - dt * b)), dead = this.dead, open = this.head && this.form & JF.open; P.fill(0);
    const brk = this.form & JF.broken || dead; this.br = go(this.br, brk ? 1 : 0, 5, 1.6); this.gn = go(this.gn, this.form & JF.gone || dead ? 1 : 0, 1.2, 2); this.lim = go(this.lim, brk || open ? 1 : 0, 3.4, 1.8); this.hitA = max(0, this.hitA - dt * 4.5); this.stampK = max(0, this.stampK - dt * 3.4); this.fury = go(this.fury, this.furyTo || 0, 1, 1);
    // 걸음: 움직인 만큼 다리가 물결친다(뒤로 갈수록 늦게)
    const g = this.group.position, mv = this._was ? min(1.2, hypot(g.x - this._was.x, g.z - this._was.z)) : 0; (this._was ||= { x: 0, z: 0 }).x = g.x; this._was.z = g.z; const sp = this.inWorld ? mv / max(0.004, dt) : m * 5; this.sp = lerp(this.sp || 0, sp, 1 - Math.exp(-dt * 8)); this.phase += (this.inWorld ? mv : sp * dt) * 1.35;
    const walk = min(1, this.sp / 2.2), lim = this.lim * this.lim * (3 - 2 * this.lim), air = this.air, n = this.proto.legs.length;
    for (let k = 0; k < n; k++) {
      const [sd, z] = this.proto.legs[k], ph = this.phase - this.wave * 1.9 - (z < 0 ? 0.95 : 0) + (sd > 0 ? 0 : PI), h = I['hip' + k] * 3, kn = I['knee' + k] * 3, ft = I['foot' + k] * 3, up = max(0, cos(ph)) * walk, tw = sin(t * 5.3 + k * 2.1 + this.wave) * 0.03;
      const st = this.stampK > 0 ? (this.stampK > 0.55 ? (1 - this.stampK) / 0.45 : 0) : 0, wr = air * sin(t * 17 + k * 2 + this.wave) * 0.4;
      P[h + 1] = sd * -sin(ph) * 0.42 * walk + (k < 2 ? -1 : 1) * sd * 0.16 * (n > 2 ? 1 : 0) + sd * lim * (k < 2 ? -0.34 : 0.3);
      P[h + 2] = sd * (up * 0.34 + st * 0.7 + tw * (1 - walk) + wr - lim * 0.62 + air * 0.3); P[kn + 2] = sd * (-up * 0.2 + st * 0.2 - air * 0.5 + lim * 0.72 + tw); P[ft + 2] = sd * (lim * 0.7 - air * 0.4 + st * 0.2);
    }
    // 등딱지: 끊기면 벌어지고, 숨 쉴 때 조금 들썩인다
    const e = this.br * this.br * (3 - 2 * this.br), pulse = 0.012 * sin(t * 2.6 + this.wave) + this.hitA * 0.12 * abs(sin(t * 40)); if (!this.head) { P[I.shL * 3 + 2] = -e * 0.85 - pulse; P[I.shR * 3 + 2] = e * 0.85 + pulse; P[I.shL * 3 + 1] = e * 0.12; P[I.shR * 3 + 1] = -e * 0.18; } else { P[I.shL * 3 + 2] = -pulse; P[I.shR * 3 + 2] = pulse; }
    P[this.rig.PY] = -0.34 * lim + 0.03 * sin(t * 2.6 + this.wave) * (1 - lim) + 0.05 * walk * abs(sin(this.phase - this.wave)) + this.hitA * 0.03 * sin(t * 50); P[I.body * 3 + 2] = (0.05 * sin(this.phase - this.wave * 1.9) * walk + this.hitA * 0.05 * sin(t * 43)) * (1 - lim) + lim * 0.06 * sin(this.seed);
    if (this.head) {
      P[I.body * 3 + 1] += this.neck;      // 목은 뒤따르는 마디 쪽으로 휘고, 머리만 노리는 쪽을 본다
      const wv = (i) => sin(t * 1.7 + i * 0.8) * 0.12 + sin(t * 3.9 + i * 1.3) * 0.05; P[I.head * 3] = 0.1 + 0.04 * sin(t * 1.4) - 0.1 * this.fury + this.gazeP + lim * 0.42; P[I.head * 3 + 1] = -this.neck + this.gazeY * (1 - lim) + 0.05 * sin(t * 0.9) + lim * 0.12 * sin(t * 2.1); P[I.head * 3 + 2] = lim * 0.16;
      const chew = 0.1 * sin(t * 2.2) + 0.06 * sin(t * 6.1) * this.fury + lim * 0.35; P[I.jawL * 3 + 1] = 0.12 + chew; P[I.jawR * 3 + 1] = -0.12 - chew; P[I.mawL * 3 + 1] = 0.25 * sin(t * 7); P[I.mawR * 3 + 1] = 0.25 * sin(t * 7 + 1);
      for (const [q, sd] of [['L', 1], ['R', -1]]) for (let i = 1; i <= 5; i++) { const b = I['a' + i + q] * 3; P[b] = wv(i + (sd > 0 ? 0 : 2)) * (1 - lim * 0.7) + (i < 3 ? -0.1 * walk : 0) + lim * (i === 1 ? 0.6 : 0.16); P[b + 1] = sd * wv(i + 3 + (sd > 0 ? 0 : 1.4)) * 0.8 - sd * walk * 0.14; P[b + 2] = -sd * lim * 0.22; }
    } else if (I.t1L !== undefined) for (const [q, sd] of [['L', 1], ['R', -1]]) for (let i = 1; i <= 4; i++) { const b = I['t' + i + q] * 3; P[b] = 0.07 * sin(t * 1.5 - i * 0.7 + sd) * (1 - lim) - lim * (i === 1 ? 0.5 : 0.1); P[b + 1] = sd * (0.12 * sin(t * 1.1 - i * 0.6) + 0.1 * sin(this.phase * 0.5 - i * 0.5) * walk); }
  }
  // 속살의 빛: 살아 있으면 등딱지 틈으로 은은하고, 끊기면 타오르다가 식는다
  afterUpdate(dt) { if (!this.head) { const c = this.bones[this.I.core], k = 1 - this.gn; c.scale.set(0.55 + 0.75 * this.br, max(0.01, (0.4 + 0.75 * this.br + 0.14 * this.br * sin(this.time * 9)) * k), 1); c.visible = k > 0.02; } else { const c = this.bones[this.I.eyes]; this._bl = (this._bl ?? 3) - dt; if (this._bl < 0) this._bl = 2.5 + (this.seed * 7 + this.time) % 3; } }
  // 본에 붙은 점의 세계 자리
  at(bone, x = 0, y = 0, z = 0, out = new THREE.Vector3()) { const q = this.bones[this.I[bone]]; q.updateWorldMatrix(true, false); return out.set(x, y, z).applyMatrix4(q.matrixWorld); }
  tint(k) { this.material.color.setRGB(1 - 0.5 * k, 1 - 0.52 * k, 1 - 0.46 * k); }
}
const protos = {};
export function createJine(def, kind = def.look.part) {
  const p = protos[kind] ||= (() => { const q = kind === 'head' ? buildHead() : buildSeg(kind === 'tail'); q.compiled = new Map(); q.stance = makePose(q.rig, null, {}); return q; })(), m = new JineModel(p, kind); m.monsterId = def.id; return m;
}
export const jineProtos = protos;
// 지네가 벗어 놓은 허물 한 마디(지네골의 둔덕에 묻혀 있다). 리그 없는 Builder 에 붙인다
export function moltShell(B, { pos, rot, scale }) {
  const K = new Builder(); for (const sd of [1, -1]) for (let i = 0; i < 4; i++) { const k = 1 - Math.abs(i - 1) * 0.09, z = 1.9 - i * 0.98, y = 0.98 - i * 0.05; plate(K, { sd, w: 1.24 * k, h: 0.72 * k, y, z0: z, z1: z - 1.16, molt: true }); const L = (a, b, c) => [sd * (1.12 * k + a), y + b, z - 0.5 + c]; horn(K, [[...L(-0.1, 0, 0), 0.17, '#a8623f'], [...L(0.5, 0.42, 0.05 + i * 0.05), 0.14, '#c98a58'], [...L(0.86, 0.5 - (i % 2) * 0.2, 0.1), 0.1, '#e0b07a'], [...L(1.18, -0.1, 0.2 - i * 0.1), 0.075, '#c98a58'], [...L(1.24, -0.72, 0.3 - i * 0.14), 0.012, '#8a5438']], { n: 9, seg: 6 }); }
  const q = new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot, 'YXZ')), new THREE.Vector3(scale, scale, scale)); for (const g of K.geos) { g.applyMatrix4(q); B.geos.push(g); }
}

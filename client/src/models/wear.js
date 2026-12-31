// 옷: 옷감을 실제로 걸쳐 주름을 잡은 옷(자료는 tools/forge/wear 가 굽는다)을 저마다의 뼈대와 체형에 맞춰 입힌다.
//   loadWear() → 자료와 그림 두 장,  new Fit(...) → 기준 몸에서 이 몸으로 옮기는 셈,  fit.put(B, 조각, {...}) → 짓는 이(Builder)에 조각을 넣는다
// 무늬 자리: 옷 조각의 uv 는 가로에 2 를 더해 얼굴·머리 그림과 가린다. aTrim = 둘째 빛깔(rgb)과 재질(0.2 천 · 0.4 비단 · 0.6 가죽 · 0.8 옻칠 · 1 쇠)
import * as THREE from 'three';
import { colRGB, wearTex } from './util.js';

let D = null, wait = null;
export const wearReady = () => !!D;
export function parseWear(buf) {
  const n = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), o = 4 + n, at = (T, q) => q && new T(buf, o + q[0], q[1]);
  const body = (p) => ({ n: p.n, pm: at(Int16Array, p.pm), pf: at(Int16Array, p.pf), wi: at(Uint8Array, p.wi), ww: at(Uint8Array, p.ww) }), d = { bones: h.bones, na: h.na, j: h.j, hand: h.hand, parts: {}, surf: {} };
  for (const k in h.parts) { const p = h.parts[k]; d.parts[k] = { ...body(p), nm: at(Int8Array, p.nm), nf: at(Int8Array, p.nf), uv: at(Uint16Array, p.uv), idx: at(Uint16Array, p.idx), far: at(Uint16Array, p.far), x: at(Uint8Array, p.x) }; }
  for (const k in h.surf) d.surf[k] = body(h.surf[k]);
  return d;
}
const FILE = new URL('./wear/wear.bin', import.meta.url).href, PIC = { uWearN: [new URL('./wear/wearN.avif', import.meta.url).href, new URL('./wear/wearN.jpg', import.meta.url).href], uWearT: [new URL('./wear/wearT.avif', import.meta.url).href, new URL('./wear/wearT.jpg', import.meta.url).href] };      // avif 가 절반 크기다. 읽지 못하는 옛 브라우저만 jpg 를 받는다
export const loadWear = (url = FILE) => (wait ||= fetch(url).then((r) => { if (!r.ok) throw new Error('wear ' + r.status); return r.arrayBuffer(); }).then((b) => (D = parseWear(b))).catch((e) => { wait = null; throw e; }));
export function loadWearTex() {
  return Promise.all(Object.keys(PIC).map((k) => new THREE.TextureLoader().loadAsync(PIC[k][0]).catch(() => new THREE.TextureLoader().loadAsync(PIC[k][1])).then((t) => { t.colorSpace = THREE.NoColorSpace; t.flipY = true; t.anisotropy = 4; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; wearTex[k].value = t; })));
}

const smooth = (t) => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const DOWN = new THREE.Vector3(0, -1, 0), _p = new THREE.Vector3(), _q = new THREE.Vector3(), _n = new THREE.Vector3(), _m = new THREE.Vector3(), _u = new THREE.Vector3(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Vector3();
const knots = (xs, ys) => (x) => { if (x <= xs[0]) return ys[0]; for (let i = 1; i < xs.length; i++) if (x <= xs[i]) { const t = (x - xs[i - 1]) / (xs[i] - xs[i - 1]); return lerp(ys[i - 1], ys[i], t); } return ys[ys.length - 1]; };
const soft = (xs, ys) => { const f = knots(xs, ys), w = 0.035; return (x) => (f(x - w) + 2 * f(x) + f(x + w)) / 4; };
const LIMB = { armL: ['armL', 'foreL', 'upperArm'], foreL: ['foreL', 'handL', 'foreArm'], legL: ['legL', 'shinL', 'thigh'], shinL: ['shinL', 'footL', 'shin'] };

// 조각을 어떤 값(vals)이 at 의 문턱을 지나는 곳에서 반듯하게 잘라 띠로 나눈다. 새 점은 [i, j, t](두 점 사이)로 적고, 세모꼴마다 몇째 띠인지 함께 준다
function slice(idx, vals, at, n) {
  let tri = [], add = [], edge = new Map(), V = Array.from({ length: n }, (_, i) => vals(i)); for (let k = 0; k < idx.length; k++) tri.push(idx[k]);
  for (const c of at) {
    const out = [], mid = (a, b) => { const k = a < b ? a * 1e6 + b : b * 1e6 + a; let m = edge.get(k); if (m === undefined) { const [p, q] = a < b ? [a, b] : [b, a], t = (c - V[p]) / (V[q] - V[p]); m = n + add.length; add.push([p, q, t]); V.push(c); edge.set(k, m); } return m; }; edge = new Map();
    for (let k = 0; k < tri.length; k += 3) {
      const q = [tri[k], tri[k + 1], tri[k + 2]], s = q.map((i) => V[i] - c), up = s.filter((v) => v > 1e-6).length, dn = s.filter((v) => v < -1e-6).length; if (!up || !dn) { out.push(...q); continue; }
      let r = 0; for (let i = 0; i < 3; i++) { const e = Math.sign(Math.abs(s[i]) < 1e-6 ? 0 : s[i]); if ((up === 1 && e > 0) || (up === 2 && e < 0) || (up === 1 && dn === 1 && !e)) { r = i; if (up !== 1 || dn !== 1 || !e) break; } }
      const a = q[r], b = q[(r + 1) % 3], d = q[(r + 2) % 3], x = (i, j) => (V[i] - c) * (V[j] - c) < 0 && Math.abs(V[i] - c) > 1e-6 && Math.abs(V[j] - c) > 1e-6;
      const ab = x(a, b), bd = x(b, d), da = x(d, a); if (ab && da) { const m = mid(a, b), w = mid(d, a); out.push(a, m, w, m, b, d, m, d, w); } else if (ab) { const m = mid(a, b); out.push(a, m, d, m, b, d); } else if (bd) { const m = mid(b, d); out.push(a, b, m, a, m, d); } else if (da) { const m = mid(d, a); out.push(a, b, m, b, d, m); } else out.push(...q);
    }
    tri = out;
  }
  const band = new Uint8Array(tri.length / 3); for (let k = 0; k < tri.length; k += 3) { const m = (V[tri[k]] + V[tri[k + 1]] + V[tri[k + 2]]) / 3; let b = 0; while (b < at.length && m > at[b]) b++; band[k / 3] = b; }
  return { tri, add, band };
}

export class Fit {
  // d 뼈대 치수, L 높이들, K 굵기(kr: 그 체격의 본디 굵기), PT 부위 막대, hero 탄탄한 체격
  constructor({ fem, d, L, K, kr, PT, hero, rig }) {
    const J = this.J = D.j[fem ? 'f' : 'm'], q = fem ? 'f' : 'm'; this.q = q; this.rig = rig; this.fem = fem;
    const yk = J.neck[1] / 1.62, big = hero ? 1.08 : 1, lk = K.limb / kr.limb, bz = K.belly * 0.05, wst = (K.waist / kr.waist) * (1 + K.belly * 0.36), hipX = 0.845 * big * (K.hip / kr.hip), shX = (d.shoulderW / J.armL[0]) * (0.75 + 0.25 * (K.sh / kr.sh));
    const Y = [J.legL[1], 1.098 * yk, J.armL[1], J.neck[1]], G = [L.yH - d.legDrop, L.yW - 0.012, L.ySh, L.yN]; this.belt = [Y[1], G[1]];
    const legK = d.thigh / Math.hypot(J.shinL[0] - J.legL[0], J.shinL[1] - J.legL[1], J.shinL[2] - J.legL[2]);
    const mapY = (y) => { if (y < Y[0]) return G[0] + (y - Y[0]) * legK; let i = 0; while (i < 2 && y > Y[i + 1]) i++; return G[i] + ((y - Y[i]) * (G[i + 1] - G[i])) / (Y[i + 1] - Y[i]); };
    this.mapY = mapY; const xs = [0.95, 1.05, 1.18, 1.33, 1.45, 1.52, 1.6].map((v) => v * yk), wx = (fem ? 0.80 : 0.79) * big;
    const fx = soft(xs, [hipX, hipX * 0.98, wx * wst, lerp(wx * wst, shX, 0.75), shX, lerp(shX, 0.86, 0.6), 0.88 * (0.6 + 0.4 * PT.neck)]), fz = soft(xs, [0.86 * big * (0.5 + 0.5 * K.hip / kr.hip), 0.84 * big, (fem ? 0.80 : 0.78) * big * (0.6 + 0.4 * wst), 0.82 * big * (0.7 + 0.3 * K.sh / kr.sh) * (1 + 0.15 * PT.chest), 0.82 * big, 0.84, 0.88 * (0.6 + 0.4 * PT.neck)]);
    const zc = soft([J.legL[1], 1.2 * yk, J.armL[1], J.neck[1]], [J.legL[2], J.legL[2] * 0.4 + J.armL[2] * 0.6, J.armL[2], J.neck[2] + 0.016]), z0 = soft([1.47 * yk, 1.56 * yk, J.neck[1] - 0.01], [0, -0.014, -0.032]);
    const front = soft(xs, [bz * 0.3, bz * 0.9, bz * 1.3, bz * 0.6, 0, 0, 0]), bust = (K.bust - kr.bust) * 0.012, cb = 1.36 * yk;
    this.torso = (x, y, z, o) => { const f = fx(y), g = fz(y), b = Math.exp(-(((y - cb) / 0.07) ** 2)), k = clamp(z / 0.06, 0, 1); return o.set(x * f, mapY(y), (z - zc(y)) * g + front(y) * (0.4 + 0.6 * k) + bust * b * k + z0(y)); };
    this.torsoN = (x, y, z, n, o) => { const sy = (mapY(y + 0.01) - mapY(y - 0.01)) / 0.02; return o.set(n.x / fx(y), n.y / sy, n.z / fz(y)).normalize(); };
    const fy = 0.86;
    // 팔다리: 기준 몸의 뼈 방향을 곧게 아래로 돌리고 길이와 굵기를 맞춘다
    const thick = { armL: 0.79 * big * lk * PT.arm, foreL: 0.82 * big * lk * PT.arm, legL: 0.87 * big * lerp(1, lk, 0.9) * PT.thigh, shinL: 0.87 * big * lk * PT.calf }, V = (a) => new THREE.Vector3(...a); this.M = {}; this.thick = thick;
    for (const b in LIMB) {
      const [a, e, len] = LIMB[b], u = V(J[e]).sub(V(J[a])), l = u.length(), R = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(u.normalize(), DOWN)), to = rig.world[rig.index[b]], ax = (b === 'shinL' ? d.shin - d.ankle : d[len]) / l;
      this._bone(b, V(J[a]), to, R, thick[b], ax);
      if (b === 'armL') { const Q = new THREE.Quaternion().setFromUnitVectors(u, DOWN); this.bend = { u: u.clone(), at: V(J[a]), M: Array.from({ length: 17 }, (_, i) => { const q = new THREE.Quaternion().slerp(Q, i / 16), S = new THREE.Matrix4().makeScale(thick[b], lerp(fy, ax, i / 16), thick[b]).multiply(new THREE.Matrix4().makeRotationFromQuaternion(q)); return new THREE.Matrix3().setFromMatrix4(S); }) }; }
    }
    { const u = V(J.toeL).sub(V(J.footL)), R = new THREE.Matrix4().makeRotationY(-Math.atan2(u.x, u.z)), k = 0.93 * big * PT.foot; this._bone('footL', V(J.footL), rig.world[rig.index.footL], R, k, k * (d.ankle / (J.footL[1] * k))); }
    { const [a, b] = D.hand[q].map(V), y = a.clone().normalize().negate(), z = b.clone().addScaledVector(y, -b.dot(y)).normalize(), x = new THREE.Vector3().crossVectors(y, z), R = new THREE.Matrix4().makeBasis(x, y, z).transpose(), k = 0.90 * big * PT.hand * (0.8 + 0.2 * lk); this._bone('handL', V(J.handL), rig.world[rig.index.handL], R, k, k); }
    this.bones = D.bones.map((n) => this.M[n] || null);
  }
  _bone(b, from, to, R, r, ax) {
    const S = new THREE.Matrix4().makeScale(r, ax, r), A = S.multiply(R), mk = (A, R, f, t) => ({ A: new THREE.Matrix3().setFromMatrix4(A), R: new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeScale(1 / r, 1 / ax, 1 / r).multiply(R)), f, t });
    this.M[b] = mk(A, R, from, new THREE.Vector3(to.x, to.y, to.z));
    // 오른쪽은 왼쪽을 되비춘다
    const F = new THREE.Matrix4().makeScale(-1, 1, 1), m = (X) => F.clone().multiply(X).multiply(F); this.M[b.replace(/L$/, 'R')] = mk(m(A), m(R), new THREE.Vector3(-from.x, from.y, from.z), new THREE.Vector3(-to.x, to.y, to.z));
  }
  // 위팔: 어깨 언저리는 덜 돌고 팔 아래로 갈수록 다 돌아, 팔을 내린 어깨가 둥글게 흘러내린다
  _shoulder(x, y, z, s, out) {
    const b = this.bend, m = this.M.armL; out.set(x * s - b.at.x, y - b.at.y, z - b.at.z); const t = out.dot(b.u), k = clamp((t + 0.075) / 0.19, 0, 1), i = Math.min(15.999, k * k * (3 - 2 * k) * 16), j = Math.floor(i);
    _s.copy(out).applyMatrix3(b.M[j + 1]); out.applyMatrix3(b.M[j]).lerp(_s, i - j).add(m.t); out.x *= s; return out;
  }
  // 기준 몸의 점 → 이 몸의 점. bi, bw: 뼈 넷과 무게(0~255)
  point(x, y, z, bi, bw, at, out) {
    out.set(0, 0, 0);
    for (let k = 0; k < 4; k++) { const w = bw[at + k] / 255; if (!w) continue; const m = this.bones[bi[at + k]]; if (m === this.M.armL || m === this.M.armR) this._shoulder(x, y, z, m === this.M.armR ? -1 : 1, _q); else if (m) { _q.set(x, y, z).sub(m.f).applyMatrix3(m.A).add(m.t); } else this.torso(x, y, z, _q); out.addScaledVector(_q, w); }
    return out;
  }
  normal(x, y, z, n, bi, bw, at, out) {
    out.set(0, 0, 0);
    for (let k = 0; k < 4; k++) { const w = bw[at + k] / 255; if (!w) continue; const m = this.bones[bi[at + k]]; if (m) _q.copy(n).applyMatrix3(m.R).normalize(); else this.torsoN(x, y, z, n, _q); out.addScaledVector(_q, w); }
    return out.normalize();
  }
  // 옷자락이 다리에 파묻히지 않게 밖으로 밀어내는 일. 다리 겉면의 표로 잰다
  clear(leg, gap, hull) {
    const N = 24, H = 40, y0 = leg.point(0, 0).y, y1 = leg.point(0, leg.n - 1).y, cx = this.rig.world[this.rig.index.legL].x, R = new Float32Array(N * H), F = new Float32Array(H), Bk = new Float32Array(H), q = new THREE.Vector3();
    for (let j = 0; j < H; j++) { const f = leg.atY(lerp(y1, y0, j / (H - 1))); for (let i = 0; i < 48; i++) { leg.point((i / 48) * Math.PI * 2, f, q); const x = q.x - cx, k = Math.floor(((Math.atan2(q.z, x) / (Math.PI * 2) + 1) % 1) * N) % N; R[j * N + k] = Math.max(R[j * N + k], Math.hypot(x, q.z)); F[j] = Math.max(F[j], q.z); Bk[j] = Math.max(Bk[j], -q.z); } }
    return (p) => {
      if (p.y >= y0 || p.y <= y1) return; const j = Math.round(((p.y - y1) / (y0 - y1)) * (H - 1)), w = smooth((y0 - p.y) / 0.07);
      for (const s of [1, -1]) { const x = p.x * s - cx, d = Math.hypot(x, p.z), a = ((Math.atan2(p.z, x) / (Math.PI * 2) + 1) % 1) * N - 0.5, k = (Math.floor(a) + N) % N, t = a - Math.floor(a), r = lerp(R[j * N + k], R[j * N + ((k + 1) % N)], t) + gap; if (d < r && d > 1e-4 && (x > -0.02 || Math.abs(p.z) > 0.03)) { const g = 1 + (r / d - 1) * w; p.x = (cx + x * g) * s; p.z *= g; } }
      if (hull) { const m = clamp((cx * 1.2 - Math.abs(p.x)) / (cx * 0.5), 0, 1) * w, zf = F[j] * 0.92 + gap, zb = Bk[j] * 0.92 + gap; if (p.z >= 0 && p.z < zf) p.z = lerp(p.z, zf, m); else if (p.z < 0 && -p.z < zb) p.z = -lerp(-p.z, zb, m); }      // 두 다리 사이로 옷이 꺼지지 않게
    };
  }
  // 한 조각을 넣는다. o: { col, trim, mat, mirror, side(왼쪽 조각을 오른쪽에), bands: { at: [문턱…], col: [빛깔 | true 본디 | null 버림 …], y 높이로 나눔 }, skin(p, x) → {뼈: 무게}, bone 한 뼈에만, map(p, x) 자리 손질, far 가벼운 모양, line, plain 옷 그림을 쓰지 않는 살 }
  put(B, name, o) {
    const P = D.parts[name], n = P.n, src = this.fem ? P.pf : P.pm, nr = this.fem ? P.nf : P.nm, s = o.mirror ? -1 : 1, rig = this.rig, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), uv = new Float32Array(n * 2), tr = new Float32Array(n * 4), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    const c = colRGB(o.col), t = o.trim ? colRGB(o.trim) : c, mat = (o.plain ? 0 : o.mat ?? 0.2) + (o.layer || 0) * 0.02, names = o.mirror ? D.bones.map((b) => b.replace(/L$/, 'R')) : D.bones, ids = names.map((b) => rig.index[b]), one = o.bone ? rig.index[o.bone] : -1, lift = o.lift || 0;
    for (let i = 0; i < n; i++) {
      let x = src[i * 3] / 16000, y = src[i * 3 + 1] / 16000, z = src[i * 3 + 2] / 16000; const a = i * 4; if (o.src) { o.src(_c.set(x, y, z)); ({ x, y, z } = _c); } _n.set(nr[i * 3], nr[i * 3 + 1], nr[i * 3 + 2]).divideScalar(127); const e = P.x ? P.x[i] / 255 : 0;
      if (o.warp) { o.warp(x, y, z, e, _p); const h = 0.004; o.warp(x + h, y, z, e, _u); o.warp(x, y + h, z, e, _v); o.warp(x, y, z + h, e, _w); _u.sub(_p); _v.sub(_p); _w.sub(_p); _m.crossVectors(_v, _w).multiplyScalar(_n.x).add(_q.crossVectors(_w, _u).multiplyScalar(_n.y)).add(_q.crossVectors(_u, _v).multiplyScalar(_n.z)).normalize(); } else { this.point(x, y, z, P.wi, P.ww, a, _p); this.normal(x, y, z, _n, P.wi, P.ww, a, _m); }
      if (o.map) o.map(_p, e, _m); if (o.off) o.off(_p); if (lift) _p.addScaledVector(_m, lift); _p.x *= s; _m.x *= s;
      pos[i * 3] = _p.x; pos[i * 3 + 1] = _p.y; pos[i * 3 + 2] = _p.z; nor[i * 3] = _m.x; nor[i * 3 + 1] = _m.y; nor[i * 3 + 2] = _m.z; const cc = o.colAt ? o.colAt(_p, e, i, y) || c : c; col[i * 3] = cc[0]; col[i * 3 + 1] = cc[1]; col[i * 3 + 2] = cc[2]; tr[a] = t[0]; tr[a + 1] = t[1]; tr[a + 2] = t[2]; tr[a + 3] = mat;
      if (o.plain) { uv[i * 2] = B.plain[0]; uv[i * 2 + 1] = B.plain[1]; } else { uv[i * 2] = P.uv[i * 2] / 65535 + 2; uv[i * 2 + 1] = P.uv[i * 2 + 1] / 65535; }
      if (one >= 0) { si[a] = one; sw[a] = 1; continue; }
      const w = o.skin && o.skin(_p, e, P, i);
      if (w) { const l = Object.entries(w).filter((q) => q[1] > 0.004).sort((q, r) => r[1] - q[1]).slice(0, 4); let sum = 0; for (const q of l) sum += q[1]; l.forEach((q, k) => { si[a + k] = rig.index[q[0]]; sw[a + k] = q[1] / sum; }); } else for (let k = 0; k < 4; k++) { si[a + k] = ids[P.wi[a + k]]; sw[a + k] = P.ww[a + k] / 255; }
    }
    // 띠로 나눠 띠마다 빛깔을 달리하거나(null 이면 버린다), 쓰는 점만 남기고, 되비춘 조각은 감는 방향을 뒤집는다
    const src2 = o.far ? P.far : P.idx, idx = [], order = [], key = new Map(); let tri = src2, band = null, add = [], m = 0;
    if (o.bands) ({ tri, add, band } = slice(src2, o.bands.val ? (i) => o.bands.val(src[i * 3] / 16000, src[i * 3 + 1] / 16000, src[i * 3 + 2] / 16000, P.x[i] / 255) : o.bands.y ? (i) => src[i * 3 + 1] / 16000 : o.bands.arm ? (i) => { const x = src[i * 3] / 16000, y = src[i * 3 + 1] / 16000, z = src[i * 3 + 2] / 16000; if (P.x[i]) return 0.002 + this.along(x, y, z); let v = 0.4; if (o.bands.from) v = Math.min(v, y - o.bands.from); if (o.bands.neck && y > this.J.neck[1] - 0.085) v = Math.min(v, Math.hypot(x, z) - o.bands.neck); return v * 0.2; } : (i) => P.x[i] / 255, o.bands.at, n));
    const tone = o.bands && o.bands.col.map((q) => (q ? (q === true ? true : colRGB(q)) : null)), shadeOf = [];
    for (let k = 0; k < tri.length; k += 3) { const q = [tri[k], tri[k + 1], tri[k + 2]], b = band ? band[k / 3] : 0; if (tone && !tone[b]) continue; if (o.half && (src[(tri[k] < n ? tri[k] : add[tri[k] - n][0]) * 3] || 0) * o.half < 0) continue; if (o.mirror) { const r = q[1]; q[1] = q[2]; q[2] = r; } for (const i of q) { const e = i * 16 + b; let w = key.get(e); if (w === undefined) { key.set(e, w = m++); order.push(i); if (tone) shadeOf.push(tone[b]); } idx.push(w); } }
    const pick = (A, k, T) => { const R = new T(m * k); for (let i = 0; i < m; i++) { const e = order[i], q = e < n ? null : add[e - n]; for (let j = 0; j < k; j++) R[i * k + j] = q ? at2(A, q, k, j) : A[e * k + j]; } return R; }, at2 = (A, [p, q, u], k, j) => { const g = (e) => (e < n ? A[e * k + j] : at2(A, add[e - n], k, j)); return lerp(g(p), g(q), u); }, g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pick(pos, 3, Float32Array), 3)); g.setAttribute('normal', new THREE.BufferAttribute(pick(nor, 3, Float32Array), 3)); const kc = pick(col, 3, Float32Array); if (tone) shadeOf.forEach((q, i) => { if (q !== true) for (let j = 0; j < 3; j++) kc[i * 3 + j] = q[j]; }); g.setAttribute('color', new THREE.BufferAttribute(kc, 3)); g.setAttribute('uv', new THREE.BufferAttribute(pick(uv, 2, Float32Array), 2)); g.setAttribute('aTrim', new THREE.BufferAttribute(pick(tr, 4, Float32Array), 4));
    const [K, H] = this._joins(order, add, n, si, sw); g.setAttribute('skinIndex', new THREE.BufferAttribute(K, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(H, 4)); g.setIndex(idx); return B.add(g, null, { keepUV: true, line: o.line });
  }
  // 기준 몸의 팔을 따라 잰 자리: 0 어깨, 0.5 팔꿈치, 1 손목
  along(x, y, z) {
    const J = this.J, f = (a, b) => { let d = 0, l = 0; const p = [Math.abs(x), y, z]; for (let i = 0; i < 3; i++) { d += (p[i] - a[i]) * (b[i] - a[i]); l += (b[i] - a[i]) ** 2; } return d / l; }, u = f(J.armL, J.foreL);
    return u < 1 ? Math.max(0, u * 0.5) : 0.5 + clamp(f(J.foreL, J.handL), 0, 1) * 0.5;
  }
  // 저고리 소매의 겉면을 팔을 따라 잰 반지름의 표
  _sleeve() {
    if (this.arm) return this.arm; const { at, u } = this.bend, NA = 24, NT = 24, T1 = 0.5;
    {
      const S = D.surf.arm, src = this.fem ? S.pf : S.pm, e1 = new THREE.Vector3().crossVectors(u, new THREE.Vector3(0, 0, 1)).normalize(), e2 = new THREE.Vector3().crossVectors(u, e1), R = new Float32Array(NA * NT), C = new Float32Array(NA * NT);
      for (let i = 0; i < S.n * D.na; i++) { const x = src[i * 3] / 16000, y = src[i * 3 + 1] / 16000, z = src[i * 3 + 2] / 16000, t = this.along(x, y, z); if (t > T1) continue; _s.set(x, y, z).sub(at); const h = _s.dot(u); _s.addScaledVector(u, -h); const a = (Math.atan2(_s.dot(e2), _s.dot(e1)) / (Math.PI * 2) + 1) % 1, k = Math.min(NT - 1, Math.round((t / T1) * (NT - 1))) * NA + (Math.floor(a * NA) % NA); R[k] += _s.length(); C[k]++; }
      const G = Float32Array.from(R, (r, k) => (C[k] ? r / C[k] : 0)); for (let q = 0; q < 6; q++) for (let j = 0; j < NT; j++) for (let i = 0; i < NA; i++) if (!G[j * NA + i]) { let s = 0, c = 0; for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) if (b >= 0 && b < NT) { const g = G[b * NA + ((a + NA) % NA)]; if (g) { s += g; c++; } } if (c) G[j * NA + i] = s / c; }
      this.arm = { G, e1, e2, at, u, NA, NT, T1 };
    }
    return this.arm;
  }
  // 소매 겉면 위의 점을 주는 일. at: 소매를 따라 잰 자리. (바퀴 0~1, 배율, 팔을 따라 옮길 길이, 담을 곳) → 왼팔의 점
  sleeveAt(t) {
    const { G, e1, e2, at, u, NA, NT, T1 } = this._sleeve(), len = new THREE.Vector3(...this.J.foreL).distanceTo(new THREE.Vector3(...this.J.armL)), b = clamp((t / T1) * (NT - 1), 0, NT - 1.001), j = Math.floor(b), g = b - j;
    const row = Array.from({ length: NA }, (_, i) => lerp(G[j * NA + i], G[(j + 1) * NA + i], g)), R = row.map((r, i) => Math.max(r, (row[(i + 1) % NA] + r + row[(i + NA - 1) % NA]) / 3));
    return (w, k, dv, out) => { const a = w * NA - 0.5, i = (Math.floor(a) + NA) % NA, f = a - Math.floor(a), r = lerp(R[i], R[(i + 1) % NA], f) * k, q = w * Math.PI * 2; _u.copy(at).addScaledVector(u, t * 2 * len + dv).addScaledVector(e1, Math.cos(q) * r).addScaledVector(e2, Math.sin(q) * r); return this._shoulder(_u.x, _u.y, _u.z, 1, out); };
  }
  // 이 몸의 높이 → 기준 몸의 높이
  refY(y) { let a = 0.5, b = 1.8; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (this.mapY(m) < y) a = m; else b = m; } return (a + b) / 2; }
  // 소매 자락의 윗동을 저고리 소매 속으로 들인다. cut: 저고리 소매가 끝나는 자리
  join(v, cut, end) {
    const t = this.along(v.x, v.y, v.z); if (t > end) return; const { G, e1, e2, at, u, NA, NT, T1 } = this._sleeve(); _s.copy(v).sub(at); const h = _s.dot(u); _s.addScaledVector(u, -h); const r = _s.length() || 1, a = ((Math.atan2(_s.dot(e2), _s.dot(e1)) / (Math.PI * 2) + 1) % 1) * NA - 0.5, i = (Math.floor(a) + NA) % NA, f = a - Math.floor(a), b = clamp((t / T1) * (NT - 1), 0, NT - 1.001), j = Math.floor(b), g = b - j, q = (m) => lerp(G[m * NA + i], G[m * NA + ((i + 1) % NA)], f), R = lerp(q(j), q(j + 1), g);
    const k = lerp(R * 0.88, r, smooth((t - cut - 0.02) / (end - cut))); _s.multiplyScalar(k / r); v.copy(at).addScaledVector(u, h).add(_s);
  }
  // 겉면 안으로 밀어 넣는 일(치마허리가 저고리 속에 들게). y0 위는 다, 아래로 len 만큼은 차츰
  within(S, y0, len, gap) {
    const N = 36, H = 24, ya = y0 - len, yb = y0 + 0.12, R = new Float32Array(N * H).fill(9), q = new THREE.Vector3();
    for (let j = 0; j < H; j++) { const f = S.atY(lerp(ya, yb, j / (H - 1))); for (let i = 0; i < 72; i++) { S.point((i / 72) * Math.PI * 2, f, q); const k = Math.floor(((Math.atan2(q.z, q.x) / (Math.PI * 2) + 1) % 1) * N) % N; R[j * N + k] = Math.min(R[j * N + k], Math.hypot(q.x, q.z)); } }
    return (p) => { if (p.y < ya) return; const j = Math.round(clamp((p.y - ya) / (yb - ya), 0, 1) * (H - 1)), a = ((Math.atan2(p.z, p.x) / (Math.PI * 2) + 1) % 1) * N - 0.5, k = (Math.floor(a) + N) % N, t = a - Math.floor(a), r = lerp(R[j * N + k], R[j * N + ((k + 1) % N)], t) - gap, d = Math.hypot(p.x, p.z); if (d > r) { const g = lerp(1, r / d, smooth((p.y - ya) / len)); p.x *= g; p.z *= g; } };
  }
  // 새로 생긴 점의 뼈와 무게: 두 점의 것을 합쳐 큰 것 넷만 남긴다
  _joins(order, add, n, si, sw) {
    const K = new Uint16Array(order.length * 4), H = new Float32Array(order.length * 4), memo = new Map();
    const of = (e) => { if (e < n) { const r = []; for (let k = 0; k < 4; k++) if (sw[e * 4 + k] > 0) r.push([si[e * 4 + k], sw[e * 4 + k]]); return r; } let r = memo.get(e); if (r) return r; const [p, q, t] = add[e - n], M = new Map(); for (const [i, w] of of(p)) M.set(i, w * (1 - t)); for (const [i, w] of of(q)) M.set(i, (M.get(i) || 0) + w * t); r = [...M].sort((a, b) => b[1] - a[1]).slice(0, 4); const s = r.reduce((a, b) => a + b[1], 0); r = r.map(([i, w]) => [i, w / s]); memo.set(e, r); return r; };
    order.forEach((e, i) => of(e).forEach(([b, w], k) => { K[i * 4 + k] = b; H[i * 4 + k] = w; })); return [K, H];
  }
  // 장식을 얹을 겉면(Builder.sweep 이 돌려주는 것과 같은 꼴). names: 이어 붙일 표들, o.map 자리 손질, o.skin 무게
  surf(names, o = {}) {
    const na = D.na, rows = [], W = [];
    for (const name of [].concat(names)) { const P = D.surf[name], src = this.fem ? P.pf : P.pm; for (let r = 0; r < P.n; r++) { const row = [], w = {}; for (let k = 0; k < na; k++) { const i = (r * na + k), v = new THREE.Vector3(); if (o.warp) o.warp(src[i * 3] / 16000, src[i * 3 + 1] / 16000, src[i * 3 + 2] / 16000, 0, v); else this.point(src[i * 3] / 16000, src[i * 3 + 1] / 16000, src[i * 3 + 2] / 16000, P.wi, P.ww, i * 4, v); if (o.off) o.off(v); if (o.mirror) v.x *= -1; row.push(v); } if (o.mirror) { const q = row.slice(); for (let k = 0; k < na; k++) row[k] = q[(na / 2 - k + na) % na]; } for (let k = 0; k < 4; k++) { const e = P.ww[r * na * 4 + k]; if (e) { const b = D.bones[P.wi[r * na * 4 + k]]; w[o.mirror ? b.replace(/L$/, 'R') : b] = e / 255; } } if (!o.crop || o.crop(row[0].y)) { rows.push(row); W.push(w); } } }
    const n = rows.length, C = rows.map((r) => r.reduce((q, v) => q.add(v), new THREE.Vector3()).divideScalar(na)), v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), TAU = Math.PI * 2;
    const S = {
      n, seg: na, off: null, skin: o.skin || null,
      atY(y) { for (let i = 1; i < n; i++) { const p = C[i - 1].y, q = C[i].y; if (p !== q && (y - p) * (y - q) <= 0) return i - 1 + (y - p) / (q - p); } return Math.abs(y - C[0].y) < Math.abs(y - C[n - 1].y) ? 0 : n - 1; },
      point(a, f, out = new THREE.Vector3()) { let u = ((a / TAU) % 1) * na; if (u < 0) u += na; const k0 = Math.floor(u) % na, k1 = (k0 + 1) % na, s = u - Math.floor(u), i0 = clamp(Math.floor(f), 0, n - 1), i1 = Math.min(n - 1, i0 + 1), t = clamp(f - i0, 0, 1); v0.copy(rows[i0][k0]).lerp(rows[i0][k1], s); v1.copy(rows[i1][k0]).lerp(rows[i1][k1], s); return out.copy(v0).lerp(v1, t); },
      normal(a, f, out = new THREE.Vector3()) { const e = 0.09, p0 = S.point(a - e, f, new THREE.Vector3()), p1 = S.point(a + e, f, new THREE.Vector3()), p2 = S.point(a, Math.max(0, f - 0.8), new THREE.Vector3()), p3 = S.point(a, Math.min(n - 1, f + 0.8), new THREE.Vector3()); return out.crossVectors(p3.sub(p2), p1.sub(p0)).normalize(); },
      weights(f) { const i0 = clamp(Math.floor(f), 0, n - 1), i1 = Math.min(n - 1, i0 + 1), t = clamp(f - i0, 0, 1), w = {}; for (const k in W[i0]) w[k] = (w[k] || 0) + W[i0][k] * (1 - t); for (const k in W[i1]) w[k] = (w[k] || 0) + W[i1][k] * t; return w; },
    };
    return S;
  }
}

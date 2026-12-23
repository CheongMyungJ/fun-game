// 살 빚기: 덩어리(공·막대·상자)를 부드럽게 녹여 붙여 한 장으로 이어진 살갗을 뽑아낸다.
//   F = new Flesh(rig)
//   F.ball(p, r|[rx,ry,rz], o) · F.limb(a, b, ra, rb, o) · F.tube(pts, rs, o) · F.slab(p, half, round, o)
//     p 는 모델 좌표(바인드 자세). o: { bone 따라 움직일 본, k 녹아드는 폭, sq:[x,y,z] 눌린 정도, rot:[x,y,z], cut 파내기, both 좌우 한 쌍(본 이름은 L ↔ R) }
//   F.paint(fn)            바탕색. fn(x, y, z, nx, ny, nz) → '#rrggbb' 또는 [색, 색, 섞는 정도]
//   F.mark(fn, col)        fn < 0 인 곳을 다른 색으로. 경계를 따라 면을 잘라 또렷하게 한다
//   F.mesh(B, { cell, fine: [{ box: [[x0,y0,z0],[x1,y1,z1]], cell }] })   B(Builder)에 살갗을 더한다
//   F.hit(p, d) → { p, n }  p(몸속)에서 d 쪽으로 나가며 만나는 살갗.   F.skin(p) → 본 가중치
//   lock(B, F, …) 털 한 다발,  eye(…) 눈
import * as THREE from 'three';
import { Builder } from './util.js';

const C0 = new THREE.Color(), C1 = new THREE.Color(), E0 = new THREE.Euler(), M0 = new THREE.Matrix4(), M1 = new THREE.Matrix4();
const cl = (v, a, b) => (v < a ? a : v > b ? b : v);
export const sm = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const cache = new Map();
export const rgb = (h) => { if (Array.isArray(h)) { if (h.length === 3 && typeof h[0] === 'number') return h; const a = rgb(h[0]), b = rgb(h[1]), t = h[2]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; } let c = cache.get(h); if (!c) { C0.set(h); cache.set(h, c = [C0.r, C0.g, C0.b]); } return c; };
const flip = (b) => (typeof b !== 'string' ? b : /^tail[BC]/.test(b) ? b.replace(/^tail([BC])/, (_, c) => 'tail' + (c === 'B' ? 'C' : 'B')) : /L\d*$/.test(b) ? b.replace(/L(\d*)$/, 'R$1') : /R\d*$/.test(b) ? b.replace(/R(\d*)$/, 'L$1') : b);

// 다 빚은 모양을 되쓰는 중이면(Builder.replay) 살도 빚지 않는다. 맞은 자리를 묻는 곳에는 아무 자리나 돌려준다
const blank = (rig) => { const o = Object.create(Flesh.prototype), me = () => o, at = () => ({ p: [0, 0, 0], n: [0, 0, 1] }); return Object.assign(o, { rig, P: [], marks: [], part: me, ball: me, limb: me, tube: me, slab: me, paint: me, mark: me, mesh: me, spread: me, hit: at, hitOn: at, colorAt: () => [0, 0, 0] }); };
export class Flesh {
  constructor(rig, o = {}) { if (Builder.replay) return blank(rig); this.rig = rig; this.P = []; this.marks = []; this.base = () => '#888888'; this.soft = o.soft ?? 0.035; this.k = o.k ?? 0.05; this.ao = o.ao ?? 0.34; this.aoR = o.aoR ?? 0.07; this.sym = o.sym ?? true; }

  // 팔다리를 벌린 자세로 빚는다: bones(왼쪽 이름)를 pivot 둘레로 z 축 ang 만큼 돌려 두고, 살갗을 뽑은 뒤 본 가중치로 되돌린다.
  // 덩어리·점은 모두 원래(바인드) 좌표로 주면 된다
  spread(bones, pivot, ang) { this.G ||= new Map(); for (const s of [1, -1]) for (const b of bones) this.G.set(this.rig.index[s > 0 ? b : flip(b)], { x: pivot[0] * s, y: pivot[1], c: Math.cos(ang), s: Math.sin(ang) * s }); return this; }
  _to(b, p) { const g = this.G && this.G.get(b); if (!g) return p; const x = p[0] - g.x, y = p[1] - g.y; return [g.x + x * g.c - y * g.s, g.y + x * g.s + y * g.c, p[2]]; }
  _dir(b, d) { const g = this.G && this.G.get(b); return g ? [d[0] * g.c - d[1] * g.s, d[0] * g.s + d[1] * g.c, d[2]] : d; }
  toPose(bone, p) { return this._to(this.rig.index[bone], p); }
  // 가중치 w 를 가진 점을 원래 자세로: 섞인 행렬 [a -b; b a]·p + t 를 거꾸로 푼다
  _back(w, p, n) {
    if (!this.G) return; let a = 0, b = 0, tx = 0, ty = 0, any = false;
    for (const [bi, k] of w) { const g = this.G.get(bi); if (!g) { a += k; continue; } any = true; a += k * g.c; b += k * g.s; tx += k * (g.x - g.x * g.c + g.y * g.s); ty += k * (g.y - g.x * g.s - g.y * g.c); }
    if (!any) return; const D = a * a + b * b || 1e-6, x = p[0] - tx, y = p[1] - ty; p[0] = (a * x + b * y) / D; p[1] = (a * y - b * x) / D; if (n) { const l = Math.sqrt(D), u = n[0], v = n[1]; n[0] = (a * u + b * v) / l; n[1] = (a * v - b * u) / l; }
  }
  _fix(pos, nor, si, sw) { if (!this.G) return; for (let i = 0; i < pos.length / 3; i++) { const w = [0, 1, 2, 3].map((k) => [si[i * 4 + k], sw[i * 4 + k]]).filter((e) => e[1] > 0), p = pos.slice(i * 3, i * 3 + 3), n = nor.slice(i * 3, i * 3 + 3); this._back(w, p, n); for (let k = 0; k < 3; k++) { pos[i * 3 + k] = p[k]; nor[i * 3 + k] = n[k]; } } }
  // 어떤 본의 살만 골라 hit 할 때 쓰는 사본
  part(fn) { const o = Object.create(this); o.P = this.P.filter((q) => fn(this.rig.names[q.b])); return o; }

  _add(q, o) {
    q.k = o.k ?? this.k; q.cut = !!o.cut; q.w = o.w ?? 1;
    const bone = o.bone ?? this.rig.names[0]; q.b = this.rig.index[bone];
    if (q.b === undefined) throw new Error('unknown bone ' + bone);
    if (o.sq) q.sq = o.sq;
    const g = this.G && this.G.get(q.b);
    if (o.rot || (g && q.t !== 1)) { M0.makeRotationFromEuler(E0.set(...(o.rot || [0, 0, 0]), 'YXZ')); if (g) M0.premultiply(M1.makeRotationZ(Math.atan2(g.s, g.c))); M0.invert(); q.m = M0.elements.slice(); }
    if (g) { q.c = this._to(q.b, q.c); if (q.e) q.e = this._dir(q.b, q.e); }
    this.P.push(q);
    if (o.both) {
      const r = { ...q, c: [-q.c[0], q.c[1], q.c[2]], b: this.rig.index[flip(bone)] };
      if (q.e) r.e = [-q.e[0], q.e[1], q.e[2]];
      if (q.m) { r.m = q.m.slice(); for (const i of [1, 2, 4, 8]) r.m[i] = -r.m[i]; }
      this.P.push(r);
    }
    return this;
  }

  // 본을 기준으로 한 좌표를 모델 좌표로
  on(bone, x = 0, y = 0, z = 0) { const w = this.rig.world[this.rig.index[bone]]; return [w.x + x, w.y + y, w.z + z]; }
  ball(p, r, o = {}) { const R = typeof r === 'number' ? [r, r, r] : r; return this._add({ t: 0, c: p, r: R, R: Math.max(...R) }, o); }
  limb(a, b, ra, rb, o = {}) { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; return this._add({ t: 1, c: a, e: d, l2: d[0] * d[0] + d[1] * d[1] + d[2] * d[2] || 1e-9, ra, rb, R: Math.max(ra, rb) }, o); }
  tube(pts, rs, o = {}) { for (let i = 1; i < pts.length; i++) this.limb(pts[i - 1], pts[i], rs[i - 1], rs[i], { ...o, bone: Array.isArray(o.bone) ? o.bone[i - 1] : o.bone, k: i > 1 && o.kj ? o.kj : o.k }); return this; }
  slab(p, half, round, o = {}) { return this._add({ t: 2, c: p, r: [half[0] - round, half[1] - round, half[2] - round], ra: round, R: Math.hypot(...half) }, o); }
  paint(fn) { this.base = fn; return this; }
  mark(fn, col) { this.marks.push({ fn, col }); return this; }

  dist(q, x, y, z) {
    let dx = x - q.c[0], dy = y - q.c[1], dz = z - q.c[2];
    if (q.t === 1) {
      const e = q.e; let t = (dx * e[0] + dy * e[1] + dz * e[2]) / q.l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
      dx -= e[0] * t; dy -= e[1] * t; dz -= e[2] * t;
      const r = q.ra + (q.rb - q.ra) * t, s = q.sq;
      return (s ? Math.sqrt(dx * dx * s[0] * s[0] + dy * dy * s[1] * s[1] + dz * dz * s[2] * s[2]) : Math.sqrt(dx * dx + dy * dy + dz * dz)) - r;
    }
    if (q.m) { const m = q.m, a = m[0] * dx + m[4] * dy + m[8] * dz, b = m[1] * dx + m[5] * dy + m[9] * dz; dz = m[2] * dx + m[6] * dy + m[10] * dz; dx = a; dy = b; }
    const r = q.r;
    if (q.t === 0) {
      const a = dx / r[0], b = dy / r[1], c = dz / r[2], k0 = Math.sqrt(a * a + b * b + c * c);
      if (k0 < 1e-6) return -Math.min(r[0], r[1], r[2]);
      const a1 = a / r[0], b1 = b / r[1], c1 = c / r[2];
      return k0 * (k0 - 1) / Math.sqrt(a1 * a1 + b1 * b1 + c1 * c1);
    }
    const a = Math.abs(dx) - r[0], b = Math.abs(dy) - r[1], c = Math.abs(dz) - r[2], a0 = a > 0 ? a : 0, b0 = b > 0 ? b : 0, c0 = c > 0 ? c : 0;
    return Math.sqrt(a0 * a0 + b0 * b0 + c0 * c0) + Math.min(Math.max(a, b, c), 0) - q.ra;
  }

  f(x, y, z, L = this.P) {
    let v = 1e3;
    for (let i = 0; i < L.length; i++) {
      const q = L[i], d = this.dist(q, x, y, z), k = q.k;
      if (q.cut) { const h = k - Math.abs(v + d); v = Math.max(v, -d) + (h > 0 ? h * h / (4 * k) : 0); }
      else { const h = k - Math.abs(v - d); v = (v < d ? v : d) - (h > 0 ? h * h / (4 * k) : 0); }
    }
    return v;
  }

  grad(x, y, z, L, o) {
    const e = 0.0035, a = this.f(x + e, y - e, z - e, L), b = this.f(x - e, y - e, z + e, L), c = this.f(x - e, y + e, z - e, L), d = this.f(x + e, y + e, z + e, L);
    const nx = a - b - c + d, ny = -a - b + c + d, nz = -a + b - c + d, l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    o[0] = nx / l; o[1] = ny / l; o[2] = nz / l; return o;
  }

  skin(x, y, z, L = this.P) {
    const W = new Map(); let lo = 1e9; const D = [];
    for (const q of L) { if (q.cut) continue; const d = this.dist(q, x, y, z); D.push([q, d]); if (d < lo) lo = d; }
    for (const [q, d] of D) { const w = q.w * Math.exp(-(d - lo) / this.soft); if (w > 0.02) W.set(q.b, (W.get(q.b) || 0) + w); }
    const e = [...W].sort((a, b) => b[1] - a[1]).slice(0, 4); let s = 0; for (const a of e) s += a[1]; for (const a of e) a[1] /= s; return e;
  }

  hitOn(bone, p, d) { const b = this.rig.index[bone]; return this.hit(this._to(b, p), this._dir(b, d)); }
  hit(p, d, far = 2) {
    const l = Math.hypot(...d) || 1, q = [d[0] / l, d[1] / l, d[2] / l]; let t = 0, x, y, z;
    for (let i = 0; i < 60; i++) { x = p[0] + q[0] * t; y = p[1] + q[1] * t; z = p[2] + q[2] * t; const v = this.f(x, y, z); if (v > -0.0008 || t > far) break; t += Math.max(-v * 0.8, 0.002); }
    return { p: [x, y, z], n: this.grad(x, y, z, this.P, [0, 0, 0]) };
  }
  // 살갗의 색(무늬까지)
  colorAt(p, n) { let c = this.base(...p, ...n); for (const m of this.marks) if (m.fn(...p, ...n) < 0) c = typeof m.col === 'function' ? m.col(...p, ...n) : m.col; return rgb(c); }

  bounds() {
    const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9];
    for (const q of this.P) { if (q.cut) continue; const R = q.R / (q.sq ? Math.min(...q.sq) : 1) + 0.02; for (let i = 0; i < 3; i++) { const u = q.c[i], v = q.e ? u + q.e[i] : u; a[i] = Math.min(a[i], u - R, v - R); b[i] = Math.max(b[i], u + R, v + R); } }
    return [a, b];
  }

  mesh(B, o = {}) {
    const pad = (o.cell || 0.04) * 1.2, all = this.bounds().map((b, i) => b.map((v) => v + (i ? pad : -pad))), fine = o.fine || [], out = { mp: [], pos: [], nor: [], col: [], idx: [], si: [], sw: [] };
    const inner = (X, y, z, m) => fine.some((g) => { const x = this.sym && g.box[0][0] > 0 ? Math.abs(X) : X; return x > g.box[0][0] + m && x < g.box[1][0] - m && y > g.box[0][1] + m && y < g.box[1][1] - m && z > g.box[0][2] + m && z < g.box[1][2] - m; });
    this._net(all, o.cell || 0.04, out, (x, y, z) => !inner(x, y, z, (o.cell || 0.04) * 0.9));
    for (const g of fine) this._net([g.box[0].map((v, i) => Math.max(v, all[0][i])), g.box[1].map((v, i) => Math.min(v, all[1][i]))], g.cell, out, null);
    this._marks(out);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(out.nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(out.col, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(out.si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(out.sw, 4)); g.setIndex(out.idx);
    B.add(g, null, {});
    return this;
  }

  // 표면 그물: 칸마다 한 점, 부호가 바뀌는 모서리마다 네모 하나
  _net(bb, h, out, keep) {
    const half = this.sym, pair = half && bb[0][0] > 0, cen = half && !pair, ox = cen ? 0 : bb[0][0], nx = cen ? Math.ceil(Math.max(-bb[0][0], bb[1][0]) / h) + 2 : Math.ceil((bb[1][0] - bb[0][0]) / h) + 2;
    const x0 = cen ? -h * 0.5 : ox, y0 = bb[0][1], z0 = bb[0][2], ny = Math.ceil((bb[1][1] - y0) / h) + 2, nz = Math.ceil((bb[1][2] - z0) / h) + 2;
    // 좌우가 같은 몸은 x ≥ 0 쪽만 셈하고 뒤집어 붙인다(첫 칸이 x = 0 을 걸친다)
    const V = new Float32Array(nx * ny * nz).fill(9), at = (i, j, k) => (k * ny + j) * nx + i, S = 4, lists = new Map(), bx = Math.ceil(nx / S), by = Math.ceil(ny / S);
    for (let bk = 0; bk * S < nz; bk++) for (let bj = 0; bj * S < ny; bj++) for (let bi = 0; bi * S < nx; bi++) {
      const cx = x0 + (bi * S + S / 2) * h, cy = y0 + (bj * S + S / 2) * h, cz = z0 + (bk * S + S / 2) * h, R = h * S * 0.93, L = [];
      let lo = 1e9; const D = this.P.map((q) => { const d = this.dist(q, cx, cy, cz); if (!q.cut && d < lo) lo = d; return d; });
      if (lo > R * 1.5 + 0.03) continue;
      this.P.forEach((q, i) => { if (q.cut ? D[i] < R * 1.5 + q.k : D[i] < lo + R * 2.6 + q.k) L.push(q); });
      lists.set((bk * by + bj) * bx + bi, L);
      for (let k = bk * S; k < Math.min(nz, bk * S + S); k++) for (let j = bj * S; j < Math.min(ny, bj * S + S); j++) for (let i = bi * S; i < Math.min(nx, bi * S + S); i++) V[at(i, j, k)] = this.f(x0 + i * h, y0 + j * h, z0 + k * h, L);
    }
    const id = new Int32Array(nx * ny * nz).fill(-1), n = [0, 0, 0], mir = half ? [] : null, first = out.pos.length / 3;
    const push = (x, y, z, nr, c, w, sx, mx, my) => {
      out.mp.push(mx * sx, my, z);
      out.pos.push(x * sx, y, z); out.nor.push(nr[0] * sx, nr[1], nr[2]); out.col.push(c[0], c[1], c[2]);
      for (let a = 0; a < 4; a++) { const e = w[a]; out.si.push(e ? (sx < 0 ? this._flip(e[0]) : e[0]) : 0); out.sw.push(e ? e[1] : 0); }
      return out.pos.length / 3 - 1;
    };
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      let mask = 0, c = 0, sx = 0, sy = 0, sz = 0; const v = [];
      for (let a = 0; a < 8; a++) { const t = V[at(i + (a & 1), j + ((a >> 1) & 1), k + (a >> 2))]; v.push(t); if (t < 0) mask |= 1 << a; }
      if (!mask || mask === 255) continue;
      for (let a = 0; a < 8; a++) for (let ax = 0; ax < 3; ax++) { const b = a | (1 << ax); if (b === a) continue; if ((v[a] < 0) === (v[b] < 0)) continue; const t = v[a] / (v[a] - v[b]); sx += (a & 1) + (ax === 0 ? t : 0); sy += ((a >> 1) & 1) + (ax === 1 ? t : 0); sz += (a >> 2) + (ax === 2 ? t : 0); c++; }
      let x = x0 + (i + sx / c) * h, y = y0 + (j + sy / c) * h, z = z0 + (k + sz / c) * h;
      const L = lists.get((Math.floor(k / S) * by + Math.floor(j / S)) * bx + Math.floor(i / S)) || this.P;
      if (cen && i === 0) x = 0;
      for (let r = 0; r < 2; r++) { this.grad(x, y, z, L, n); const d = this.f(x, y, z, L), m = cl(d, -h * 0.5, h * 0.5); x -= n[0] * m; y -= n[1] * m; z -= n[2] * m; if (cen && i === 0) x = 0; }
      this.grad(x, y, z, L, n);
      if (cen && i === 0) { n[0] = 0; const l = Math.hypot(n[1], n[2]) || 1; n[1] /= l; n[2] /= l; }
      // 움푹한 곳은 짙게
      const q = this.aoR, ao = 1 - this.ao * (1 - cl(this.f(x + n[0] * q, y + n[1] * q, z + n[2] * q, L) / q, 0, 1));
      const W = this.skin(x, y, z, L), p = [x, y, z], m = [n[0], n[1], n[2]]; this._back(W, p, m);
      const b = rgb(this.base(p[0], p[1], p[2], m[0], m[1], m[2])), col = [b[0] * ao, b[1] * ao * (0.94 + ao * 0.06), b[2] * ao], w = W, v0 = id[at(i, j, k)] = push(p[0], p[1], p[2], m, col, w, 1, x, y);
      if (half) mir[v0 - first] = cen && i === 0 ? v0 : -1;
      if (half && (pair || i > 0)) { const v1 = push(p[0], p[1], p[2], m, col, w, -1, x, y); mir[v0 - first] = v1; mir[v1 - first] = v0; }
    }
    const quad = (a, b, c, d) => {
      if (a < 0 || b < 0 || c < 0 || d < 0) return;
      const P = out.mp; if (keep && !keep((P[a * 3] + P[c * 3]) / 2, (P[a * 3 + 1] + P[c * 3 + 1]) / 2, (P[a * 3 + 2] + P[c * 3 + 2]) / 2)) return;
      // 짧은 대각선으로 나눈다
      const dl = (u, w) => (P[u * 3] - P[w * 3]) ** 2 + (P[u * 3 + 1] - P[w * 3 + 1]) ** 2 + (P[u * 3 + 2] - P[w * 3 + 2]) ** 2, T = dl(a, c) <= dl(b, d) ? [a, b, c, a, c, d] : [b, c, d, b, d, a];
      out.idx.push(...T); if (half) { const m = (u) => mir[u - first]; out.idx.push(m(T[0]), m(T[2]), m(T[1]), m(T[3]), m(T[5]), m(T[4])); }
    };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const s = V[at(i, j, k)] < 0;
      if (i < nx - 1 && (!cen || i > 0) && s !== V[at(i + 1, j, k)] < 0) { const a = id[at(i, j - 1, k - 1)], b = id[at(i, j, k - 1)], c = id[at(i, j, k)], d = id[at(i, j - 1, k)]; s ? quad(a, b, c, d) : quad(a, d, c, b); }
      if (i > 0 && s !== V[at(i, j + 1, k)] < 0) { const a = id[at(i - 1, j, k - 1)], b = id[at(i - 1, j, k)], c = id[at(i, j, k)], d = id[at(i, j, k - 1)]; s ? quad(a, b, c, d) : quad(a, d, c, b); }
      if (i > 0 && s !== V[at(i, j, k + 1)] < 0) { const a = id[at(i - 1, j - 1, k)], b = id[at(i, j - 1, k)], c = id[at(i, j, k)], d = id[at(i - 1, j, k)]; s ? quad(a, b, c, d) : quad(a, d, c, b); }
    }
  }
  _flip(b) { if (!this._fl) { const N = this.rig.names; this._fl = N.map((n, i) => this.rig.index[flip(n)] ?? i); } return this._fl[b]; }

  // 무늬: 경계선을 따라 세모를 잘라 안쪽만 다시 칠한다
  _marks(o) {
    for (const M of this.marks) {
      const n = o.pos.length / 3, val = new Float64Array(n), cut = new Map(), idx = [];
      for (let i = 0; i < n; i++) val[i] = M.fn(o.pos[i * 3], o.pos[i * 3 + 1], o.pos[i * 3 + 2], o.nor[i * 3], o.nor[i * 3 + 1], o.nor[i * 3 + 2]) || 1e-6;
      const c = (i, base) => { const p = [o.pos[i * 3], o.pos[i * 3 + 1], o.pos[i * 3 + 2]], nn = [o.nor[i * 3], o.nor[i * 3 + 1], o.nor[i * 3 + 2]], k = rgb(typeof M.col === 'function' ? M.col(...p, ...nn) : M.col), b = rgb(this.base(...p, ...nn)), l = base ?? cl((o.col[i * 3] + o.col[i * 3 + 1] + o.col[i * 3 + 2]) / (b[0] + b[1] + b[2] + 1e-6), 0.5, 1); return [k[0] * l, k[1] * l, k[2] * l]; };
      const mid = (a, b) => {
        const key = a < b ? a * 4e6 + b : b * 4e6 + a; let m = cut.get(key);
        if (!m) {
          const t = val[a] / (val[a] - val[b]), mk = (arr, k) => { for (let i = 0; i < k; i++) arr.push(arr[a * k + i] + (arr[b * k + i] - arr[a * k + i]) * t); };
          const add = () => { mk(o.pos, 3); mk(o.nor, 3); mk(o.col, 3); const near = t < 0.5 ? a : b; for (let i = 0; i < 4; i++) { o.si.push(o.si[near * 4 + i]); o.sw.push(o.sw[near * 4 + i]); } return o.pos.length / 3 - 1; };
          m = [add(), add()]; const k = c(m[1]); o.col[m[1] * 3] = k[0]; o.col[m[1] * 3 + 1] = k[1]; o.col[m[1] * 3 + 2] = k[2]; cut.set(key, m);
        }
        return m;
      };
      for (let i = 0; i < o.idx.length; i += 3) {
        const t = [o.idx[i], o.idx[i + 1], o.idx[i + 2]], s = t.map((v) => val[v] < 0), q = s[0] + s[1] + s[2];
        if (q === 0 || q === 3) { idx.push(...t); continue; }
        const lone = q === 1 ? s.indexOf(true) : s.indexOf(false), a = t[lone], b = t[(lone + 1) % 3], d = t[(lone + 2) % 3], ab = mid(a, b), ad = mid(a, d), u = q === 1 ? 1 : 0, v = 1 - u;
        idx.push(a, ab[u], ad[u], ab[v], b, d, ab[v], d, ad[v]);
      }
      for (let i = 0; i < n; i++) if (val[i] < 0) { const k = c(i); o.col[i * 3] = k[0]; o.col[i * 3 + 1] = k[1]; o.col[i * 3 + 2] = k[2]; }
      o.idx = idx;
    }
  }
}

// ---------------------------------------------------------------- 털 한 다발: 뿌리 p 에서 d 쪽으로 눕고 끝이 뾰족하다
//   o: { len, w 폭, th 두께, up 살갗에서 뜨는 정도, bend 끝이 처지는 방향, col, tip, bone 또는 F 의 가중치, row 마디 수, soft 몸의 음영을 따르는 정도 }
const v3 = () => new THREE.Vector3(), _p = v3(), _t = v3(), _n = v3(), _s = v3(), _u = v3(), _q = v3();
export function lock(B, F, h, d, o) {
  if (Builder.replay) return;
  const N = o.row ?? 4, len = o.len, w = o.w, th = o.th ?? w * 0.42, soft = o.soft ?? 0.62, si = [], sw = [], pos = [], nor = [], col = [], idx = [], rig = B.rig;
  const nr = _n.fromArray(h.n), dir = _t.fromArray(d).addScaledVector(nr, -_t.dot(nr)).normalize().addScaledVector(nr, o.up ?? 0.35).normalize();
  const side = _s.crossVectors(dir, nr).normalize(), out = _u.crossVectors(side, dir).normalize(), P = _p.fromArray(h.p).addScaledVector(nr, -(o.sink ?? th * 0.9)), bd = o.bend || [0, -0.25, 0];
  const W = o.bone ? [[rig.index[o.bone], 1]] : F.skin(...h.p), a = rgb(o.col ?? F.colorAt(h.p, h.n)), b = rgb(o.tip ?? o.col ?? F.colorAt(h.p, h.n)), W2 = o.bone2 ? [[rig.index[o.bone2], 1]] : W;
  const S = 4, ring = [[1, 0], [0, 1], [-1, 0], [0, -0.7]];
  for (let i = 0; i <= N; i++) {
    const t = i / N, r = i === N ? 0 : Math.pow(1 - t, o.pow ?? 0.8) * (0.72 + 0.9 * t * (1 - t) * 2) , cv = (o.curl || 0) * t * t, x = P.x + (dir.x + bd[0] * t + side.x * cv) * len * t, y = P.y + (dir.y + bd[1] * t + side.y * cv) * len * t, z = P.z + (dir.z + bd[2] * t + side.z * cv) * len * t, e = i === N ? b : t < 0.4 ? a : [a[0] + (b[0] - a[0]) * (t - 0.4) / 0.6, a[1] + (b[1] - a[1]) * (t - 0.4) / 0.6, a[2] + (b[2] - a[2]) * (t - 0.4) / 0.6];
    for (let j = 0; j < (i === N ? 1 : S); j++) {
      const [c, s] = i === N ? [0, 0] : ring[j]; _q.copy(side).multiplyScalar(c).addScaledVector(out, s);
      pos.push(x + side.x * c * w * r + out.x * s * th * r, y + side.y * c * w * r + out.y * s * th * r, z + side.z * c * w * r + out.z * s * th * r);
      if (i === N) _q.copy(dir); _q.multiplyScalar(1 - soft).addScaledVector(nr, soft).normalize(); nor.push(_q.x, _q.y, _q.z); col.push(e[0], e[1], e[2]);
      const wt = t > 0.5 ? W2 : W; for (let k = 0; k < 4; k++) { si.push(wt[k] ? wt[k][0] : 0); sw.push(wt[k] ? wt[k][1] : 0); }
    }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < S; j++) { const j1 = (j + 1) % S, p = i * S; if (i === N - 1) idx.push(p + j, p + j1, N * S); else idx.push(p + j, p + j1, p + S + j1, p + j, p + S + j1, p + S + j); }
  // 감는 방향을 바깥으로
  { const g = (i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], A = g(0), E = g(1), D = g(S + 1), u = [E[0] - A[0], E[1] - A[1], E[2] - A[2]], v = [D[0] - A[0], D[1] - A[1], D[2] - A[2]], c = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], m = [side.x + out.x, side.y + out.y, side.z + out.z]; if (c[0] * m[0] + c[1] * m[1] + c[2] * m[2] < 0) for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } }
  F._fix(pos, nor, si, sw);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); g.setIndex(idx); B.add(g, null, o.line === false ? { line: false } : {});
}

// ---------------------------------------------------------------- 붓 자국: 살갗 위에 바짝 붙는 끝이 뾰족한 띠. pts 는 [몸속의 점, 바깥 방향] 의 줄
export function stroke(B, F, pts, w, col, o = {}) {
  if (Builder.replay) return;
  const n = o.n || (pts.length - 1) * 3, hit = (p, d) => (o.on ? F.hitOn(o.on, p, d) : F.hit(p, d)), at = (t) => { const f = t * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), k = f - i, a = pts[i], b = pts[i + 1]; return hit(a[0].map((v, j) => v + (b[0][j] - v) * k), a[1].map((v, j) => v + (b[1][j] - v) * k)); };
  const H = []; for (let i = 0; i <= n; i++) H.push(at(i / n));
  const pos = [], nor = [], cs = [], si = [], sw = [], idx = [], c = rgb(col), lift = o.lift ?? 0.004;
  for (let i = 0; i <= n; i++) {
    const h = H[i], a = H[Math.max(0, i - 1)].p, b = H[Math.min(n, i + 1)].p, t = i / n, r = w * (o.fat ? Math.pow(Math.sin(Math.PI * cl(t * 0.94 + 0.03, 0, 1)), 0.6) : Math.pow(1 - t, 0.75) * Math.min(1, 0.45 + t * 5));
    _t.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); _n.fromArray(h.n); _s.crossVectors(_t, _n).normalize(); const W = F.skin(...h.p);
    for (const s of [-1, 0, 1]) { pos.push(h.p[0] + _s.x * r * s + _n.x * lift * (s ? 0.7 : 1), h.p[1] + _s.y * r * s + _n.y * lift * (s ? 0.7 : 1), h.p[2] + _s.z * r * s + _n.z * lift * (s ? 0.7 : 1)); nor.push(_n.x, _n.y, _n.z); cs.push(c[0], c[1], c[2]); for (let k = 0; k < 4; k++) { si.push(W[k] ? W[k][0] : 0); sw.push(W[k] ? W[k][1] : 0); } }
    if (i) for (const k of [0, 1]) { const p = (i - 1) * 3 + k, q = i * 3 + k; idx.push(p, p + 1, q + 1, p, q + 1, q); }
  }
  // 앞면이 바깥을 보게
  { const e = [pos[3] - pos[0], pos[4] - pos[1], pos[5] - pos[2]], g = [pos[12] - pos[0], pos[13] - pos[1], pos[14] - pos[2]], x = (e[1] * g[2] - e[2] * g[1]) * nor[0] + (e[2] * g[0] - e[0] * g[2]) * nor[1] + (e[0] * g[1] - e[1] * g[0]) * nor[2]; if (x < 0) for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } }
  F._fix(pos, nor, si, sw);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); g.setIndex(idx); B.add(g, null, { line: false });
}

// ---------------------------------------------------------------- 눈: 위아래 눈꺼풀 곡선 안에 그린 흰자·눈동자·빛, 그 위의 짙은 눈꺼풀 선
//   p 눈 가운데, n 바라보는 쪽(모델 좌표), sx 왼쪽 +1 / 오른쪽 -1
//   o: { w 반폭, up 위 높이, lo 아래 높이, tilt 눈꼬리가 올라간 각, col 흰자, iris, irisR, pupil 'slit'|'round'|0, pc 눈동자색, line 눈꺼풀 선 색, lw 선 굵기, bulge 볼록한 정도, frown 눈썹 쪽이 내려오는 정도, bone }
export function eye(B, G, p, n, sx, o) {
  if (Builder.replay) return;
  const rig = B.rig, bi = rig.index[o.bone || 'eyes'], w = o.w, up = o.up ?? w * 0.62, lo = o.lo ?? w * 0.42, R = w * (o.bulge ?? 2.2), fr = o.frown ?? 0;
  const nz = v3().fromArray(n).normalize(), ux = v3().crossVectors(new THREE.Vector3(0, 1, 0), nz).normalize().multiplyScalar(sx), uy = v3().crossVectors(nz, ux).multiplyScalar(sx).normalize(), ct = Math.cos(o.tilt || 0), st = Math.sin(o.tilt || 0);
  const top = (x) => { const t = x / w; return up * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 2.2)), 0.75) * (1 - fr * 0.55 * (0.5 - t * 0.5)) ; }, bot = (x) => -lo * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x / w), 2.4)), 0.8);
  const put = (Bd, pts, tri, col, lift) => {
    const pos = [], nor = [], cs = [], si = [], sw = [], c = rgb(col);
    for (const [x, y] of pts) {
      const a = x * ct - y * st, b = x * st + y * ct, d = (a * a + b * b) / (2 * R), k = lift - d;
      pos.push(p[0] + ux.x * a + uy.x * b + nz.x * k, p[1] + ux.y * a + uy.y * b + nz.y * k, p[2] + ux.z * a + uy.z * b + nz.z * k);
      _q.copy(nz).multiplyScalar(R).addScaledVector(ux, a).addScaledVector(uy, b).normalize(); nor.push(_q.x, _q.y, _q.z); cs.push(c[0], c[1], c[2]); si.push(bi, 0, 0, 0); sw.push(1, 0, 0, 0);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    g.setIndex(sx > 0 ? tri : tri.flatMap((_, i) => (i % 3 ? [] : [tri[i], tri[i + 2], tri[i + 1]]))); Bd.add(g, null, { line: false });
  };
  const M = 10, lens = (Bd, col, lift, gw = 0, gu = 0, gl = 0) => { const pts = [], tri = []; for (let i = 0; i <= M; i++) { const x = -w - gw + (2 * (w + gw) * i) / M, q = cl(x / (1 + gw / w), -w, w); pts.push([x, top(q) + gu], [x, bot(q) - gl]); if (i) { const a = i * 2; tri.push(a - 2, a - 1, a + 1, a - 2, a + 1, a); } } put(Bd, pts, tri, col, lift); };
  const disc = (Bd, cx, cy, rx, ry, col, lift, clip = true, seg = 14) => { const pts = [[cx, clip ? cl(cy, bot(cx), top(cx)) : cy]], tri = []; for (let i = 0; i < seg; i++) { const a = (i / seg) * Math.PI * 2, x = cl(cx + Math.cos(a) * rx, -w, w), y = cy + Math.sin(a) * ry; pts.push([x, clip ? cl(y, bot(x), top(x)) : y]); tri.push(0, 1 + i, 1 + ((i + 1) % seg)); } put(Bd, pts, tri, col, lift); };
  const L = o.lift ?? w * 0.05, line = o.line || '#17121a', lw = o.lw ?? w * 0.24, cx = (o.look || [0, 0])[0] * w, cy = (o.look || [0, 0])[1] * w, ir = o.irisR ?? w * 0.62;
  if (o.rim !== 0) lens(B, line, 0, lw * 0.75, lw * 0.5, lw * 0.35);
  lens(G, o.col || '#fff6dc', L);
  if (o.iris) { disc(G, cx, cy, ir, ir, o.iris, L * 1.5); if (o.iris2) disc(G, cx, cy - ir * 0.18, ir * 0.72, ir * 0.66, o.iris2, L * 1.8); }
  if (o.pupil !== 0) disc(G, cx, cy, o.pupil === 'round' ? ir * 0.5 : ir * 0.24, o.pupil === 'round' ? ir * 0.5 : ir * 0.92, o.pc || '#120e16', L * 2.1);
  if (o.shine !== 0) disc(G, cx + ir * 0.34, cy + ir * 0.36, w * 0.14, w * 0.14, '#ffffff', L * 2.7, true, 8);
  // 위 눈꺼풀: 안쪽은 가늘고 눈꼬리로 갈수록 굵다
  { const pts = [], tri = []; for (let i = 0; i <= M; i++) { const x = -w * 1.06 + (w * 2.3 * i) / M, q = cl(x, -w, w), t = i / M, y = top(q) + (x > w ? (x - w) * 0.55 : 0), k = lw * (0.55 + 0.6 * t) * (i === M ? 0.12 : 1); pts.push([x, y + k], [x, y - k * 0.28]); if (i) { const a = i * 2; tri.push(a - 2, a - 1, a + 1, a - 2, a + 1, a); } } put(B, pts, tri, line, L * 3.2); }
}

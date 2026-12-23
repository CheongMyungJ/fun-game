// 이무기와 강철이의 몸: 한 장씩 겹친 비늘, 마디진 배, 물결치는 등지느러미, 이어진 살갗으로 빚은 용 머리
import * as THREE from 'three';
import { Flesh, lock, eye, stroke, sm, rgb } from './flesh.js';
import { horned } from './beasts.js';
import { isHead } from './folk.js';

const TAU = Math.PI * 2, lerp = (a, b, t) => a + (b - a) * t, cl = (x, a, b) => (x < a ? a : x > b ? b : x), IV = '#fbf0d6';
export const SERPENT = {
  water: { a: ['#2fae96', '#239480', '#1c7f78'], back: '#145a63', side: '#8ce6bc', belly: ['#fbf4cf', '#e6e6a8'], under: '#0c3a44', fin: '#3fc9ae', head: '#2ba48e', top: '#145f66', lite: '#a4ecc4', mane: ['#e8fff4', '#5fd8c0'], horn: ['#f6e6c0', '#c98f3c'] },
  fire: { a: ['#8e2a22', '#6f1f1f', '#5a191d'], back: '#2a1016', side: '#d0502a', belly: ['#f4b25c', '#d9823c'], under: '#ff7a22', fin: '#ff8a30', head: '#7c2320', top: '#2c1118', lite: '#d85a2c', mane: ['#ffd86a', '#f0501e'], horn: ['#4a3036', '#1c1216'], ember: 1 },
};
// 겹친 삼각형들을 뼈 가중치와 함께 붙인다
class Soup {
  constructor(rig) { Object.assign(this, { rig, p: [], n: [], c: [], si: [], sw: [] }); }
  v(p, n, c, w) { this.p.push(...p); const l = Math.hypot(...n) || 1; this.n.push(n[0] / l, n[1] / l, n[2] / l); this.c.push(...c); const W = Object.entries(w).filter((x) => x[1] > 0.004).slice(0, 4), s = W.reduce((z, x) => z + x[1], 0); for (let k = 0; k < 4; k++) { this.si.push(W[k] ? this.rig.index[W[k][0]] : 0); this.sw.push(W[k] ? W[k][1] / s : 0); } }
  // 바깥(out)을 보게 감는다
  tri(a, b, c, col, out) { const u = [0, 1, 2].map((i) => b.p[i] - a.p[i]), v = [0, 1, 2].map((i) => c.p[i] - a.p[i]), f = (u[1] * v[2] - u[2] * v[1]) * out[0] + (u[2] * v[0] - u[0] * v[2]) * out[1] + (u[0] * v[1] - u[1] * v[0]) * out[2]; for (const q of f < 0 ? [a, c, b] : [a, b, c]) this.v(q.p, q.n, q.c || col, q.w); }
  both(a, b, c, col, out) { this.tri(a, b, c, col, out); const f = (q) => ({ ...q, n: q.n.map((x) => -x) }); this.tri(f(a), f(b), f(c), col, out.map((x) => -x)); }
  add(B, o) { const g = new THREE.BufferGeometry(), f = (a, k, T = THREE.Float32BufferAttribute) => new T(a, k); g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('color', f(this.c, 3)); g.setAttribute('skinIndex', f(this.si, 4, THREE.Uint16BufferAttribute)); g.setAttribute('skinWeight', f(this.sw, 4)); g.setIndex(Array.from({ length: this.p.length / 3 }, (_, i) => i)); B.add(g, null, o); }
}
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

export function serpentSkin({ look, rig, B, G, curve, rAt, wAt, hp, K }) {
  const fire = look.horns === 2, C = SERPENT[fire ? 'fire' : 'water'], glow = look.glow || look.eyes, T = new THREE.Vector3(), Pt = new THREE.Vector3(), S = new THREE.Vector3(), U = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0);
  const memo = new Map(), frame = (u) => { const k = Math.round(u * 1e4); let f = memo.get(k); if (!f) { const t = cl(u / 10, 0, 1); curve.getPoint(t, Pt); curve.getTangent(t, T).normalize(); S.copy(X).addScaledVector(T, -T.x).normalize(); U.crossVectors(T, S); f = { p: Pt.toArray(), t: T.toArray(), s: S.toArray(), u: U.toArray(), r: rAt(u), w: wAt(u) }; memo.set(k, f); } return f; };
  const at = (u, a, up = 0) => { const f = frame(u), c = Math.cos(a), s = Math.sin(a), n = [0, 1, 2].map((i) => f.u[i] * c + f.s[i] * s), r = f.r * (1 + 0.05 * Math.max(0, c) - 0.06 * Math.max(0, -c) + 0.12 * Math.exp(-Math.pow((u - 7.7) / 0.9, 2)) * s * s) + up; return { p: add(f.p, n, r), n, w: f.w }; };
  // 밑살: 비늘 사이로 보이는 어두운 틈(강철이는 불씨가 비친다)
  const N = 44, rings = Array.from({ length: N + 1 }, (_, i) => { const u = (i / N) * 10, f = frame(u); return { p: f.p, rx: f.r + 0.002, rz: f.r + 0.002, col: fire ? C.under : C.under, w: f.w }; });
  B.sweep(rings, { seg: 16, ref: [1, 0, 0], capStart: 'round', capEnd: 'round', capSeg: 2 });
  if (fire) G.sweep(rings.slice(1, N).map((r) => ({ ...r, rx: r.rx + 0.0035, rz: r.rz + 0.0035, col: glow })), { seg: 16, ref: [1, 0, 0] });
  // 비늘
  const M = 84, Q = 20, D = TAU / Q, uu = (i) => lerp(0.12, 9.75, i / M), sc = new Soup(rig), cA = C.a.map(rgb), cB = rgb(C.back), cS = rgb(C.side);
  for (let i = 1; i < M; i++) for (let j = 0; j < Q; j++) {
    const a = (j + (i % 2) * 0.5) * D, m = a > Math.PI ? TAU - a : a; if (m > 2.12) continue;
    const r = frame(uu(i)).r, up = 0.006 + r * 0.075, g = fire ? 0.88 : 0.96, h = at(uu(i + 1), a, -0.004), l = at(uu(i), a - (D / 2) * g, 0.003), q = at(uu(i), a + (D / 2) * g, 0.003), t = at(lerp(uu(i), uu(i - 1), g), a, up), c = at(uu(i), a, up * 0.95), f = frame(uu(i));
    const saddle = Math.sin(i * 0.52) > 0.1 ? 0.95 : 0.5, k = Math.abs(Math.sin(i * 12.9 + j * 7.7)), col = m < saddle ? cB : m > 1.78 ? cS : cA[k < 0.42 ? 0 : k < 0.78 ? 1 : 2], hi = col.map((x) => Math.min(1, x * 1.22 + 0.012)), lo = col.map((x) => x * 0.72);
    const nn = (n, z) => add(n, f.t, z), H = { ...h, n: nn(h.n, 0.55), c: lo }, L = { ...l, c: col }, R = { ...q, c: col }, TT = { ...t, n: nn(t.n, -0.5), c: hi }, CC = { ...c, c: col };
    sc.tri(H, L, CC, col, c.n); sc.tri(H, CC, R, col, c.n); sc.tri(L, TT, CC, col, c.n); sc.tri(CC, TT, R, col, c.n);
  }
  // 배: 넓은 판이 한 장씩 겹친다
  const cb = C.belly.map(rgb), bw = 12;
  for (let i = 0; i < M - 1; i += 2) for (let j = 0; j < bw; j++) { const a0 = lerp(1.98, TAU - 1.98, j / bw), a1 = lerp(1.98, TAU - 1.98, (j + 1) / bw), u0 = uu(i) - 0.02, u1 = uu(i + 2) + 0.03, up = 0.012 + frame(u0).r * 0.06, e0 = Math.abs(j / bw - 0.5) * 2, e1 = Math.abs((j + 1) / bw - 0.5) * 2, f = frame(u0), p0 = at(u0, a0, up * (1 - e0 * e0 * 0.4)), p1 = at(u0, a1, up * (1 - e1 * e1 * 0.4)), q0 = at(u1, a0, 0.007), q1 = at(u1, a1, 0.007), hi = cb[0], lo = cb[1]; for (const [x, z, c] of [[p0, -0.45, hi], [p1, -0.45, hi], [q0, 0.45, lo], [q1, 0.45, lo]]) { x.n = add(x.n, f.t, z); x.c = c; } sc.tri(p0, p1, q0, hi, p0.n); sc.tri(p1, q1, q0, hi, p1.n); }
  sc.add(B, { line: false });
  // 등지느러미: 살 사이에 막이 걸린 돛(강철이는 타오르는 갈기)
  const sail = (Bd, u0, u1, n, hAt, cBase, cTip, lean, o) => { const s = new Soup(rig), A = rgb(cBase), Z = rgb(cTip), base = (u) => { const q = at(u, 0, -0.01); return { ...q, n: frame(u).s, c: A }; }; for (let i = 0; i < n; i++) { const ua = lerp(u0, u1, i / n), ub = lerp(u0, u1, (i + 1) / n), f = frame(ua), h = hAt(ua) * (0.82 + 0.18 * Math.abs(Math.sin(i * 2.3))), t = { p: add(add(at(ua, 0).p, f.u, h), f.t, -h * lean), n: f.s, w: f.w, c: Z }, m = { p: add(add(at(ub, 0).p, frame(ub).u, hAt(ub) * 0.42), frame(ub).t, -h * lean * 0.3), n: f.s, w: frame(ub).w, c: A.map((x, k) => lerp(x, Z[k], 0.4)) }, m0 = { p: add(add(at(ua, 0).p, f.u, hAt(ua) * 0.42), f.t, -h * lean * 0.3), n: f.s, w: f.w, c: m.c }, a = base(ua), b = base(ub); s.both(a, b, m0, A, f.s); s.both(b, m, m0, A, f.s); s.both(m0, m, t, Z, f.s); } s.add(Bd, o); };
  const hgt = (u) => (0.05 + 0.17 * Math.sin(cl((u - 0.4) / 9.4, 0, 1) * Math.PI) * (0.8 + 0.2 * Math.sin(u * 2))) * (look.horns ? 1.1 : 1);
  if (fire) { sail(B, 0.5, 9.5, 34, (u) => hgt(u) * 1.05, C.back, '#e0461c', 1.15, {}); sail(G, 0.8, 9.4, 27, (u) => hgt(u) * 1.5, '#ffb03a', '#ff5a1c', 1.3, {}); } else sail(B, 0.5, 9.5, 30, hgt, C.fin, '#d8fff0', 1.0, {});
  // 꼬리 끝: 부채 지느러미 또는 불꽃
  { const f = frame(0), s = new Soup(rig), Z = rgb(fire ? '#ffd06a' : '#dcfff2'), A = rgb(fire ? '#ff6a1c' : C.fin), Bd = fire ? G : B, w = f.w, O = { p: add(f.p, f.t, 0.09), n: f.s, w, c: A }, ray = (a, l) => { const d = add(f.t.map((x) => -x * Math.cos(a)), f.u, Math.sin(a)); return { p: add(f.p, d, l), n: f.s, w, c: Z }; };
    const rs = [[1.15, 0.24], [0.85, 0.2], [0.55, 0.42], [0.28, 0.32], [0, 0.5], [-0.28, 0.32], [-0.55, 0.38], [-0.85, 0.18], [-1.15, 0.2]]; for (let i = 0; i < rs.length - 1; i++) s.both(O, ray(...rs[i]), ray(...rs[i + 1]), A, f.s); s.add(Bd, {}); }

  // ---- 머리
  const h = (x, y, z) => [x * K, hp[1] + y * K, hp[2] + z * K], hb = (p) => [p[0] - hp[0], p[1] - hp[1], p[2] - hp[2]], H = { bone: 'head' }, F = new Flesh(rig, { sym: true, k: 0.05, ao: 0.6 });
  F.limb(h(0, -0.2, -0.05), h(0, 0.0, -0.05), 0.142, 0.165, { bone: 'head', k: 0.06 }); F.ball(h(0, 0.045, -0.02), [0.165 * K, 0.12 * K, 0.17 * K], H); F.limb(h(0, 0.045, 0.1), h(0, 0.018, 0.44), 0.098 * K, 0.066 * K, { ...H, k: 0.07 });
  F.ball(h(0, 0.02, 0.47), [0.088 * K, 0.052 * K, 0.07 * K], { ...H, k: 0.05 }); F.ball(h(0.045, 0.066, 0.475), [0.034 * K, 0.028 * K, 0.044 * K], { ...H, both: 1, k: 0.025 }); F.ball(h(0.056, 0.076, 0.515), 0.0165 * K, { ...H, both: 1, k: 0.01, cut: 1 });
  F.limb(h(0.058, 0.115, 0.24), h(0.142, 0.15, 0.06), 0.022 * K, 0.034 * K, { ...H, both: 1, k: 0.03 }); F.limb(h(0.142, 0.15, 0.06), h(0.18, 0.165, -0.14), 0.034 * K, 0.014 * K, { ...H, both: 1, k: 0.03 }); F.limb(h(0, 0.12, 0.12), h(0, 0.075, 0.42), 0.024 * K, 0.016 * K, { ...H, k: 0.035 });
  F.ball(h(0.14, -0.005, -0.03), [0.072 * K, 0.085 * K, 0.13 * K], { ...H, both: 1, k: 0.06 }); F.limb(h(0.128, -0.012, 0.06), h(0.072, -0.018, 0.45), 0.034 * K, 0.028 * K, { ...H, both: 1, k: 0.035 }); F.ball(h(0.155, 0.088, 0.135), [0.05 * K, 0.044 * K, 0.075 * K], { ...H, both: 1, k: 0.03, cut: 1 });
  F.slab(h(0, -0.155, 0.32), [0.3 * K, 0.1 * K, 0.34 * K], 0.01, { ...H, cut: 1, k: 0.015 });
  const cH = rgb(C.head), cT = rgb(C.top), cL = rgb(C.lite); void cL;
  F.paint((x, y, z, nx, ny, nz) => { const q = hb([x, y, z]).map((v) => v / K), ax = Math.abs(q[0]); if (ny < -0.6 && q[1] < -0.035 && q[2] > 0.04) return '#8a2f3a'; const top = sm(0.09, 0.02, ax) * sm(0.05, 0.09, q[1]); return [top > 0.5 ? cT : cH, top > 0.5 ? cH : q[1] < 0.03 ? C.lite : cT, top > 0.5 ? (1 - top) : q[1] < 0.03 ? sm(0.04, -0.03, q[1]) * 0.9 : sm(0.1, 0.17, q[1]) * 0.7]; });
  F.mark((x, y, z) => { const q = hb([x, y, z]).map((v) => v / K); return q[2] < 0.05 ? 1 : q[1] + 0.022 + 0.012 * Math.sin(q[2] * 42); }, fire ? '#f0a04c' : '#eef6c8');
  F.mesh(B, { cell: 0.04, fine: [{ box: [h(-0.26, -0.12, -0.2), h(0.26, 0.24, 0.62)], cell: 0.0175 * K }] });
  const HF = F.part(isHead);
  for (const s of [1, -1]) {
    const q = HF.hit(h(s * 0.04, 0.088, 0.13), [s, 0.05, 0.32]), Ln = s > 0 ? 'L' : 'R'; eye(B, G, add(q.p, q.n, 0.024 * K), unit([s * 1.0, 0.14, 0.62]), s, { w: 0.066 * K, up: 0.046 * K, lo: 0.034 * K, tilt: 0.34, frown: 1.1, col: look.eyes, iris: fire ? '#ff5a1a' : '#f0a020', irisR: 0.05 * K, pupil: 'slit', line: fire ? '#180a0c' : '#0a2a30', lw: 0.014 * K, bulge: 1.7 });
    // 볼과 눈썹 뒤로 젖혀진 비늘
    for (const [y, z, l, w, up] of [[0.13, -0.02, 0.15, 0.03, 0.45], [0.09, -0.08, 0.17, 0.034, 0.5], [0.03, -0.09, 0.19, 0.038, 0.55], [-0.03, -0.08, 0.16, 0.034, 0.5], [0.06, 0.02, 0.1, 0.026, 0.35], [-0.0, 0.02, 0.1, 0.026, 0.35]]) lock(B, F, HF.hit(h(0, y, z), [s, 0.1, 0]), [s * 0.35, 0.18, -1], { len: l * K, w: w * K, th: 0.012 * K, up, col: y > 0.1 ? C.top : C.head, tip: C.lite, bone: 'head' });
    for (const [z, l, m] of [[0.44, 0.105, 0.017], [0.36, 0.05, 0.011], [0.29, 0.06, 0.012], [0.22, 0.045, 0.01], [0.16, 0.05, 0.011]]) { const x = lerp(0.12, 0.066, (z - 0.1) / 0.36); horned(B, 'head', [h(s * x, -0.022, z), h(s * (x + 0.006), -0.022 - l * 0.55, z + 0.006), h(s * (x - 0.002), -0.022 - l, z - 0.012)], m * K, IV, { n: 4, seg: 7, tip: '#ffffff' }); }
    // 부채 귀: 살 다섯에 막
    { const fb = 'fin' + Ln, o = rig.world[rig.index[fb]], w = { [fb]: 1 }, sp = new Soup(rig), rays = [[1.0, 0.2], [0.72, 0.25], [0.42, 0.3], [0.08, 0.3], [-0.3, 0.26], [-0.66, 0.2]].map(([e, l]) => ({ d: unit([s * 0.62 * Math.cos(e), Math.sin(e) * 0.95, -0.72 * Math.cos(e)]), l: l * K })), nn = unit([s * 0.75, 0, 0.62]), O = { p: [o.x - s * 0.02, o.y, o.z + 0.02], n: nn, w, c: rgb(C.top) }, ca = rgb(fire ? '#b8381c' : C.fin), cz = rgb(fire ? '#ffb850' : '#dcfff2');
      rays.forEach((r, i) => { const p = { p: add(O.p, r.d, r.l), n: nn, w, c: cz }; if (i) { const b = rays[i - 1], m = { p: add(O.p, unit(add(r.d, b.d)), Math.min(r.l, b.l) * 0.8), n: nn, w, c: ca }; sp.both(O, { p: add(O.p, b.d, b.l), n: nn, w, c: cz }, m, ca, nn); sp.both(O, m, p, ca, nn); } horned(B, fb, [O.p, add(O.p, r.d, r.l * 0.55), add(O.p, r.d, r.l * 1.12)], 0.016 * K, C.top, { n: 3, seg: 5, tip: cz }); }); sp.add(B, {}); }
    // 수염: 길게 물결친다
    const w1 = rig.world[rig.index['wh' + Ln + '1']], w2 = rig.world[rig.index['wh' + Ln + '2']], wc = fire ? glow : '#c8fff0'; G.sweep([[w1.x - s * 0.02, w1.y, w1.z, 0.015], [w1.x + s * 0.09, w1.y - 0.015, w1.z - 0.01, 0.014], [w2.x, w2.y, w2.z, 0.012]].map(([x, y, z, r]) => ({ p: [x - w1.x, y - w1.y, z - w1.z], r, col: wc })), { seg: 6, bone: 'wh' + Ln + '1', capStart: 'round' }); G.sweep([[0, 0, 0, 0.012], [0.09, -0.05, -0.1, 0.01], [0.13, -0.05, -0.24, 0.007], [0.2, 0.0, -0.36, 0.002]].map(([x, y, z, r]) => ({ p: [s * x, y, z], r, col: wc })), { seg: 6, bone: 'wh' + Ln + '2', capEnd: 'round' });
    if (fire) { horned(B, 'head', [h(s * 0.085, 0.13, -0.04), h(s * 0.16, 0.27, -0.12), h(s * 0.2, 0.34, -0.34), h(s * 0.15, 0.48, -0.56)], 0.052 * K, C.horn[0], { n: 11, seg: 9, tip: C.horn[1], pow: 0.6 }); horned(B, 'head', [h(s * 0.15, 0.24, -0.1), h(s * 0.24, 0.3, -0.12), h(s * 0.27, 0.42, -0.18)], 0.026 * K, C.horn[0], { n: 5, seg: 7, tip: C.horn[1] }); } else for (const x of [0.045]) horned(B, 'head', [h(s * x * 1.6, 0.13, 0.0), h(s * x * 2.0, 0.19, -0.05), h(s * x * 2.2, 0.21, -0.14)], 0.028 * K, C.horn[0], { n: 5, seg: 7, tip: C.horn[1] });
  }
  if (look.horns === 1) horned(B, 'head', [h(0, 0.12, 0.0), h(0, 0.26, 0.02), h(0, 0.36, -0.06), h(0, 0.4, -0.2)], 0.044 * K, C.horn[0], { n: 8, seg: 9, tip: C.horn[1], pow: 0.6 });
  // 이마 구슬과 목덜미 갈기
  { const q = HF.hit(h(0, 0.05, 0.1), [0, 1, 0.32]); B.sweep(Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * TAU; return { p: hb(add(q.p, [Math.cos(a) * 0.036 * K, -Math.sin(a) * 0.012 * K, Math.sin(a) * 0.042 * K])), r: 0.009 * K, col: C.horn[1] }; }), { seg: 6, bone: 'head', ref: [0, 1, 0] }); G.orb(0.032 * K, glow, { bone: 'head', pos: hb(q.p), scale: [1, 0.75, 1.15] }, 14, 10); }
  for (let r = 0; r < 4; r++) for (let i = -3; i <= 3; i++) { const u = 9.75 - r * 0.42, a = (i + (r % 2) * 0.5) * 0.36, q = at(u, a, -0.01), f = frame(u), len = (0.34 - r * 0.045 - Math.abs(i) * 0.02) * K; lock(fire && r % 2 ? G : B, F, q, add(f.t.map((x) => -x), f.u, 0.35), { len, w: 0.042 * K, th: 0.02 * K, up: 0.5, bend: add([0, 0.18, 0], f.t, -0.25), curl: i * 0.05, row: 5, col: C.mane[1], tip: C.mane[0], bone: u > 9 ? 'n3' : 'n2', line: Math.abs(i) > 1 ? undefined : false }); }

  // ---- 아래턱
  const J = new Flesh(rig, { sym: true, k: 0.035, ao: 0.5 }), jb = { bone: 'jaw' }; J.limb(h(0.115, -0.066, 0.0), h(0.055, -0.072, 0.4), 0.033 * K, 0.026 * K, { ...jb, both: 1 }); J.ball(h(0, -0.075, 0.415), [0.072 * K, 0.03 * K, 0.055 * K], { ...jb, k: 0.03 }); J.slab(h(0, -0.088, 0.2), [0.07 * K, 0.004 * K, 0.18 * K], 0.022 * K, { ...jb, k: 0.03 }); J.ball(h(0, -0.1, 0.4), [0.03 * K, 0.03 * K, 0.04 * K], { ...jb, k: 0.03 }); J.slab(h(0, 0.02, 0.2), [0.3 * K, 0.055 * K, 0.4 * K], 0.01, { ...jb, cut: 1, k: 0.012 });
  J.paint((x, y, z, nx, ny) => (ny > 0.6 && Math.abs(x) < 0.085 * K ? '#8a2f3a' : ny < 0.1 ? [C.belly[0], C.belly[1], 0.3] : [C.lite, C.head, 0.35])); J.mesh(B, { cell: 0.021 * K });
  { const jw = rig.world[rig.index.jaw], jl = (p) => [p[0] - jw.x, p[1] - jw.y, p[2] - jw.z]; for (const s of [1, -1]) for (const [z, l, m] of [[0.43, 0.07, 0.013], [0.35, 0.035, 0.009], [0.27, 0.045, 0.01], [0.19, 0.035, 0.009]]) { const x = lerp(0.1, 0.05, z / 0.43); horned(B, 'jaw', [h(s * x, -0.05, z), h(s * (x + 0.004), -0.05 + l * 0.6, z + 0.004), h(s * x, -0.05 + l, z - 0.008)], m * K, IV, { n: 3, seg: 6, tip: '#ffffff' }); }
    for (const s of [1, -1]) B.sweep([[0.004, -0.046, 0.12, 0.022], [0.006, -0.03, 0.3, 0.02], [0.008, -0.024, 0.46, 0.012], [0.03, -0.03, 0.56, 0.008], [0.05, -0.018, 0.63, 0.002]].map(([x, y, z, r]) => ({ p: jl(h(s * x, y, z)), rx: r * K, rz: r * 0.5 * K, col: '#ff6a8a' })), { seg: 6, bone: 'jaw', ref: [0, 1, 0], capEnd: 'round' });
    // 턱 밑 수염
    for (const [x, l] of [[0, 0.14], [0.035, 0.11], [-0.035, 0.11], [0.06, 0.08], [-0.06, 0.08]]) lock(B, J, J.hit(h(x, -0.09, 0.36), [x, -1, 0.1]), [x, -1, -0.5], { len: l * K, w: 0.026 * K, th: 0.016 * K, up: 0.5, bend: [0, 0, -0.3], col: C.mane[1], tip: C.mane[0], bone: 'jaw' }); }
  void stroke;
}

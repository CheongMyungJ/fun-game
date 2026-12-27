// 마을마다 다른 집과 살림. structures.js 의 도구로 짓고 BUILD 에 보탠다(마을 배치는 shared/town.js).
//   범골: 볏짚 지붕과 흙벽, 밭과 원두막, 연자방아            해오름 나루: 그물 맨 지붕과 검은 돌담, 덕장·창고·등대
//   구름재 산채: 통나무집과 너와 지붕, 망루·목책·숯가마·광산  흰여울: 두꺼운 돌벽에 깊은 지붕, 통나무 굴뚝, 움과 발구
import * as THREE from 'three';
import { hangul } from './hangul.js';
import { Builder, shade as shadeRaw, mix } from './util.js';
import { rockBlob, hash3 } from './propkit.js';
import { C, BAND, BUILD, Part, kit, addRoof, door, hanokBody, paperLamp, planks, podium, plaque, writeSyl, cloth, bandV, roofRing } from './structures.js';

const PI = Math.PI, shade = (c, k) => shadeRaw(c, k, 0.5), rnd = (i, s = 1) => hash3(i, s, 7, 19);
const DYE = ['#33539e', '#e8788e', '#f4c04a', '#f7f0de', '#3f9a78', '#a04a78'];
export const PAL = {
  sea: { stone: '#7b8089', stoneL: '#a5aab0', lime: '#f4f1e6', wood: '#7d7668', woodD: '#575249', blue: '#3f7f9e', blueD: '#2c5d78', thatch: '#e2d2a4', thatchD: '#b7a274', tile: '#3d7c7c', tileL: '#72b0a6', plank: '#a9a08c' },
  mt: { log: '#94633c', logD: '#6c452b', logL: '#b98150', chink: '#d8c296', shingle: '#837b70', shingleL: '#c0b7a4', red: '#b83a2c', stone: '#8f8d86' },
  snow: { stone: '#9aa3ae', stoneL: '#c6ccd2', lime: '#efe6d4', wood: '#74503a', woodD: '#51382b', thatch: '#dcc089', thatchD: '#a88a56', tile: '#5a6f92', tileL: '#93abca' },
};

// ------------------------------------------------------------------ 도구
// 매개변수 면: f(u, v) → [x, y, z]. 색과 무늬 좌표도 함수로 준다
function sheet(B, f, nu, nv, col, uv, flip = false) {
  const pos = [], c = [], t = [], idx = [], k = new THREE.Color(), m = nu + 1;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv; pos.push(...f(u, v)); k.set(typeof col === 'function' ? col(u, v) : col); c.push(k.r, k.g, k.b); t.push(...uv(u, v)); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * m + i, b = a + 1, d = a + m, e = d + 1; if (flip) idx.push(a, e, b, a, d, e); else idx.push(a, b, e, a, e, d); }
  const g = new THREE.BufferGeometry();
  for (const [n, a, w] of [['position', pos, 3], ['color', c, 3], ['uv', t, 2]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, w));
  g.setIndex(idx); g.computeVertexNormals();
  B.add(g, null, { keepUV: true });
}
// 맞배지붕. a: 마루 방향(x) 반길이, b: 처마 반깊이(z), hw·hd: 박공벽의 반너비 자리와 반깊이
export function gable(K, o) {
  o = { x: 0, z: 0, tex: 'shingle', thick: 0.16, sag: 0.16, row: 1.15, per: 2.6, ...o };
  const B = K.B, band = BAND[o.tex], sl = Math.hypot(o.b, o.rise), n = Math.max(1, Math.round(sl / o.row)), c0 = new THREE.Color(o.color), c1 = new THREE.Color(o.color2 || o.color), cc = new THREE.Color();
  const Y = (v) => o.y0 + o.rise * v - o.sag * 4 * v * (1 - v) * 0.6;
  for (const s of [1, -1]) {
    for (let r = 0; r < n; r++) sheet(B, (u, v) => { const q = (r + v) / n; return [o.x + (u * 2 - 1) * o.a, Y(q) + (o.bow ? o.bow * (u * 2 - 1) ** 2 * q : 0) + (1 - v) * 0.045, o.z + s * o.b * (1 - q)]; }, 4, 2,
      (u, v) => cc.copy(c0).lerp(c1, (r + v) / n), (u, v) => [(u * o.a * 2 + r * 0.7) / o.per, bandV(band, v)], s < 0);
    sheet(B, (u, v) => [o.x + (u * 2 - 1) * o.a, Y(v) - o.thick, o.z + s * o.b * (1 - v)], 2, 3, o.under || C.woodL, (u) => [(u * o.a * 2) / 3.4, bandV(BAND.rafter, 0.5)], s > 0);
    // 처마 끝과 박공 옆의 널
    B.box(o.a * 2, o.thick + 0.06, 0.07, o.edge || shade(o.color, -0.16), { pos: [o.x, o.y0 - o.thick / 2, o.z + s * o.b] });
    for (const e of [1, -1]) for (let k = 0; k < 3; k++) B.beam([o.x + e * o.a, Y(k / 3) - o.thick * 0.4 + (o.bow || 0) * (k / 3), o.z + s * o.b * (1 - k / 3)], [o.x + e * o.a, Y((k + 1) / 3) - o.thick * 0.4 + (o.bow || 0) * ((k + 1) / 3), o.z + s * o.b * (1 - (k + 1) / 3)], 0.09, 0.24, o.rake || shade(o.color, -0.2));
  }
  // 박공벽
  if (o.wall) for (const e of [1, -1]) {
    const y = Y(1) - o.thick - 0.02, hd = o.hd, yb = o.y0 + o.rise * (1 - hd / o.b) - o.thick - 0.1;
    B.prism([[-hd, o.yw ?? yb], [hd, o.yw ?? yb], [hd, yb], [0, y], [-hd, yb]], 0.12, o.wall, { pos: [o.x + e * (o.hw - 0.04), 0, o.z], rot: [0, PI / 2, 0] });
  }
  const yt = Y(1);
  if (o.ridge === 'log') { B.tube([o.x - o.a - 0.12, yt + 0.08, o.z], [o.x + o.a + 0.12, yt + 0.08, o.z], 0.13, 0.12, 7, shade(o.color, -0.1)); for (const s of [1, -1]) B.box(o.a * 2, 0.05, 0.34, shade(o.color2 || o.color, 0.02), { pos: [o.x, yt + 0.01, o.z + s * 0.17], rot: [s * Math.atan2(o.rise, o.b), 0, 0] }); }
  else if (o.ridge) B.sweep([[-1, 0.26, 0.6], [-0.9, 0.08, 0.95], [-0.4, 0, 1], [0.4, 0, 1], [0.9, 0.08, 0.95], [1, 0.26, 0.6]].map(([k, d, w]) => ({ p: [o.x + k * (o.a + 0.1), yt + 0.08 + d, o.z], rx: 0.19 * w, rz: 0.13 * w, col: o.ridge })), { seg: 7, ref: [0, 0, 1] });
  return { Y: (z) => Y(1 - Math.abs(z - o.z) / o.b) };
}
// 지붕에 두껍게 쌓인 눈(봄이 오면 사라진다): 처마 끝은 들쭉날쭉하고 모서리는 둥글다
function snowOn(K, o, t0 = 0.07, h = 0.2) {
  const I = (K.Ic ||= new Builder()), n = 2 * (o.sx + o.sz), cx = o.x || 0, cz = o.z || 0, q = { ...o, x: cx, z: cz }, ts = [0, 0.02, 0.1, 0.34, 0.66, 1], hs = [-0.02, 0.62, 1, 1, 1, 1.1];
  const rings = ts.map((k, j) => { const a = roofRing(q, t0 + (1 - t0) * k, h * hs[j]), b = roofRing(q, t0 + 0.13, h * hs[j]), w = j < 3 ? 1 - j * 0.3 : 0; return a.map((p, i) => { const m = w * rnd(i, 61) * rnd(i >> 1, 62); return p.map((v, c) => v + (b[i][c] - v) * m); }); });
  const pos = [], col = [], idx = [], c0 = new THREE.Color('#c4d6ec'), c1 = new THREE.Color('#eef4fc'), c = new THREE.Color();
  rings.forEach((r, j) => r.forEach((p) => { pos.push(...p); c.copy(c0).lerp(c1, Math.min(1, j / 2)); col.push(c.r, c.g, c.b); }));
  for (let j = 0; j < ts.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + ((i + 1) % n), d = a + n, e = b + n; idx.push(a, b, e, a, e, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  I.add(g, null);
  // 용마루의 눈
  const m = Math.abs(o.a - o.b), y = o.y0 + o.rise + h * 0.9, ax = o.a >= o.b; if (m > 0.05) I.orb(0.24, '#eef4fc', { pos: [cx, y + 0.06, cz], scale: ax ? [(m + 0.4) / 0.24, 0.9, 1.4] : [1.4, 0.9, (m + 0.4) / 0.24] }, 14, 7);
}
// 지붕을 누르는 통나무와 돌(너와 지붕)
function weigh(P, g, o, rows = [0.28, 0.62], c = PAL.mt.logD) {
  rows.forEach((q, j) => { for (const s of [1, -1]) { const z = s * o.b * (1 - q), y = g.Y((o.z || 0) + z) + 0.14; P.log(c, 0.085, o.a * 1.94, o.x || 0, y, (o.z || 0) + z, 0, 6); for (let i = 0; i < 4; i++) P.rock(0.17 + rnd(i, j + 3) * 0.06, (o.x || 0) + ((i + 0.5) / 4 * 2 - 1) * o.a * 0.86 + (rnd(i, j) - 0.5) * 0.5, y + 0.02, (o.z || 0) + z - s * 0.17, [1.2, 0.8, 1], 31 + i + j * 7, '#77787c', '#b7b6ae', 0); } });
}
// 우진각 지붕 겉의 높이: 지붕 위에 올려놓을 것의 자리
function roofY(o, x, z) {
  const m = Math.min(o.a, o.b), rn = o.round || 40, X = Math.abs(x - (o.x || 0)), Z = Math.abs(z - (o.z || 0));
  let lo = 0, hi = 1;
  for (let i = 0; i < 14; i++) { const t = (lo + hi) / 2; if (Math.pow(X / Math.max(1e-3, o.a - t * m), rn) + Math.pow(Z / Math.max(1e-3, o.b - t * m), rn) < 1) lo = t; else hi = t; }
  return o.y0 + o.rise * Math.pow(lo, o.prof || 0.62);
}
// 초가를 바람에서 지키는 새끼줄 그물과 처마에 매단 돌
function netRoof(P, o, c = '#a08a5c') {
  const B = P.B, pt = (ang, t) => {        // 지붕 겉의 점(roofRing 과 같은 식)
    const m = Math.min(o.a, o.b), ax = o.a - t * m, bz = o.b - t * m, ux = Math.sin(ang), uz = Math.cos(ang), q = Math.max(Math.abs(ux), Math.abs(uz)), x = ux / q, z = uz / q;
    const pull = Math.pow(Math.pow(Math.abs(x), o.round) + Math.pow(Math.abs(z), o.round), -1 / o.round);
    return [(o.x || 0) + x * ax * pull, o.y0 + o.rise * Math.pow(t, 0.62) + 0.035, (o.z || 0) + z * bz * pull];
  };
  for (const t of [0.1, 0.36, 0.66]) for (let i = 0; i < 22; i++) B.tube(pt((i / 22) * 2 * PI, t), pt(((i + 1) / 22) * 2 * PI, t), 0.032, 0.032, 4, c, { open: true });
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * 2 * PI + 0.09, ts = [0, 0.1, 0.36, 0.66, 0.96];
    for (let k = 0; k < 4; k++) B.tube(pt(a, ts[k]), pt(a, ts[k + 1]), 0.032, 0.032, 4, c, { open: true });
    const [x, y, z] = pt(a, 0), l = 0.42 + rnd(i, 5) * 0.2;
    P.K.D.box(0.03, l, 0.03, c, { pos: [x, y - l / 2, z] });
    rockBlob(B, { p: [x, y - l - 0.06, z], r: 0.12 + rnd(i, 2) * 0.05, s: [1, 1.15, 1], detail: 0, seed: 300 + i, cuts: 4, c0: '#5d626c', c1: '#a1a6ac', moss: null });
  }
}
// 물건 하나를 따로 지어 기울이고 줄여 놓는다
function put(K, fn, pos, rot = [0, 0, 0], scale = 1) {
  const k = kit(); fn(k);
  for (const [s, d] of [[k.B, K.B], [k.D, K.D], [k.Lm, K.Lm], [k.Wn, K.Wn]]) if (!s.empty) d.add(s.build(), null, { pos, rot, scale: Array.isArray(scale) ? scale : [scale, scale, scale], order: 'YXZ', keepUV: s === k.B || s === k.D });
}
// 쌓은 장작: w 너비, h 높이. 끝면이 +z 를 본다
function firewood(P, w, h, d, x, y, z, seed = 1, r = 0.115) {
  const nx = Math.floor(w / (r * 2)), ny = Math.floor(h / (r * 1.78));
  P.box('#5a3d2a', w - 0.1, ny * r * 1.78 - 0.05, d - 0.14, x, y + (ny * r * 1.78) / 2, z);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx - (j % 2); i++) {
    const k = rnd(i + j * 31, seed), rr = r * (0.86 + k * 0.22), px = x - w / 2 + r + i * r * 2 + (j % 2) * r, py = y + r + j * r * 1.78, c = ['#9a6a42', '#83583a', '#b0794a'][Math.floor(k * 3)];
    P.det(c, rr * 1.7, rr * 1.7, d, px, py, z, [0, 0, k * 2]).K.D.cyl(rr * 0.8, rr * 0.8, 0.02, 6, k > 0.5 ? '#ecc793' : '#d8a970', P.o(px, py, z + d / 2 + 0.012, [PI / 2, 0, 0]));
  }
}
// 처마 밑에 꿰어 매단 것들
function strung(P, x, y, z, n, dx, cols, w = 0.1, h = 0.24) { P.det(C.rope, n * dx + 0.1, 0.025, 0.025, x + ((n - 1) * dx) / 2, y + h / 2 + 0.03, z); for (let i = 0; i < n; i++) P.K.D.orb(w * 0.62, cols[i % cols.length], { pos: P.p(x + i * dx, y - (i % 2) * 0.03, z), scale: [1, h / w * 0.8, 1] }, 6, 4); }
function fish(P, x, y, z, k = 1, c = '#8fa3b4', yaw = 0) { P.K.D.orb(0.085 * k, c, { pos: P.p(x, y, z), scale: [0.55, 2.5, 1], rot: [0, P.yaw + yaw, 0], color2: '#e6e8e2' }, 6, 5); P.det(shade(c, -0.1), 0.02, 0.12 * k, 0.17 * k, x, y - 0.25 * k, z, [0, yaw, 0]); }
// 원통 돌벽
function drum(P, c, r0, r1, h, y0, seg = 18, per = 2.6) {
  const n = Math.max(1, Math.round(h / 0.62)), t = Math.max(1, Math.round((2 * PI * r0) / per));
  for (let i = 0; i < n; i++) sheet(P.B, (u, v) => { const q = (i + v) / n, r = r0 + (r1 - r0) * q, a = u * 2 * PI; return P.p(Math.sin(a) * r, y0 + h * q, Math.cos(a) * r); }, seg, 1, shade(c, (rnd(i, 8) - 0.5) * 0.1), (u, v) => [u * t + i * 0.37, bandV(BAND.stone, v)]);
}
const chimneySmoke = (P, x, y, z) => { (P.K.smoke ||= []).push(P.p(x, y, z)); };

// ------------------------------------------------------------------ 범골: 흙벽 초가
function houseThatch(K, v = 0) {
  const P = new Part(K), wall = ['#ecd3a2', '#e2c08c', '#f0ddb6', '#dcae84'][v % 4];
  podium(P, 6.6, 0.3, 5.6, 0, 0, C.stoneD, '#cbb68e');
  const y0 = 0.3, h = 2.5, zc = -0.4, W = 5.4, D = 3.6, zf = zc + D / 2;
  hanokBody(P, { W, D, zc, y0, h, wall, wainscot: C.clayD, wainTex: true, wainscotH: 0.55, post: C.wood, posts: [-2.7, 0.2, 2.7], postW: 0.2 });
  planks(P, C.woodL, 2.9, 0.12, 1.0, -1.2, y0 + 0.28, zf + 0.5, 3); P.box(C.wood, 2.9, 0.22, 0.08, -1.2, y0 + 0.15, zf + 0.96);
  door(P, -1.75, y0 + 1.16, zf + 0.02, 0.86, 1.55, 2, 4, C.wood); door(P, -0.7, y0 + 1.16, zf + 0.02, 0.86, 1.55, 2, 4, C.wood);
  door(P, 1.5, y0 + 1.4, zf + 0.02, 1.05, 0.8, 3, 2, C.wood);
  const R = new Part(K, W / 2, 0, zc, PI / 2), L = new Part(K, -W / 2, 0, zc, -PI / 2);
  door(R, 0, y0 + 1.4, 0.02, 0.9, 0.7, 2, 1, C.wood); door(L, 0.4, y0 + 1.4, 0.02, 0.8, 0.6, 2, 1, C.wood);
  // 앞 기둥
  for (const x of [-2.62, 0.22, 2.62]) { P.cyl(C.wood, 0.09, 0.1, h, 7, x, y0 + h / 2, zf + 1.02).cyl(C.stoneD, 0.16, 0.2, 0.12, 7, x, y0 + 0.05, zf + 1.02); }
  P.box(C.wood, 5.5, 0.15, 0.15, 0, y0 + h - 0.08, zf + 1.02);
  // 돌과 흙을 켜켜이 쌓은 굴뚝
  P.wall('#c9a878', 2.2, 0.62, 2.1, 0.62, -3.12, 0, zc - 0.9); P.box('#a78256', 0.76, 0.12, 0.76, -3.12, 2.14, zc - 0.9); P.cyl(C.clayD, 0.17, 0.2, 0.5, 8, -3.12, 2.4, zc - 0.9).cyl(C.ink, 0.13, 0.13, 0.03, 8, -3.12, 2.66, zc - 0.9);
  chimneySmoke(P, -3.12, 2.8, zc - 0.9);
  const roof = { tex: 'thatch', a: 3.6, b: 3.05, z: 0.02, y0: y0 + h - 0.02, rise: 1.8, round: 3.4, sx: 9, sz: 8, thick: 0.36, color: C.thatchD, color2: C.thatch, edge: shade(C.thatchD, -0.04), under: C.woodL };
  addRoof(K, roof);
  if (v !== 3) strung(P, 0.62, y0 + h - 0.36, zf + 1.02, 7, 0.27, v === 1 ? ['#f4c23a', '#f7d86a'] : ['#f08a2a', '#e8742a'], 0.14, 0.26);
  if (v === 0) {        // 지붕을 타고 오른 박 덩굴
    for (const [x, z, r] of [[1.75, 1.3, 0.29], [2.4, 0.5, 0.23], [0.9, 1.75, 0.21]]) P.orb('#e6ecc4', r, x, roofY(roof, x, z) + r * 0.6, z, [1, 0.86, 1], 9, 7, { color2: '#fffef2' });
    for (let i = 0; i < 26; i++) { const a = i * 2.4, q = 0.25 + (i % 9) * 0.17, x = 1.7 + Math.sin(a) * q * 1.05, z = 1.35 + Math.cos(a) * q * 0.8; P.K.D.orb(0.2 + rnd(i) * 0.08, ['#5f9e48', '#79b856', '#4c8a3e'][i % 3], { pos: P.p(x, roofY(roof, x, z) + 0.05, z), scale: [1, 0.3, 1], rot: [0.3, a, 0] }, 6, 4); }
    P.tube('#5a8a3e', [2.78, 0.3, 2.5], [2.6, y0 + h - 0.1, 2.75], 0.035, 0.03, 5); for (let i = 0; i < 8; i++) P.K.D.orb(0.13, i % 2 ? '#5f9e48' : '#79b856', { pos: P.p(2.76 + (i % 2 ? 0.08 : -0.08), 0.5 + i * 0.27, 2.56 + i * 0.02), scale: [1, 0.8, 0.4] }, 5, 4);
  } else if (v === 1) { // 벽에 건 멍석과 키, 지게
    P.cyl('#d8b06a', 0.28, 0.28, 1.5, 9, 2.35, 1.1, zf + 0.35, [0.14, 0, 0]).cyl(C.rope, 0.29, 0.29, 0.05, 9, 2.35, 1.4, zf + 0.31, [0.14, 0, 0]);
    P.orb('#caa05c', 0.34, 0.75, y0 + 1.55, zf + 0.08, [1, 1.1, 0.16], 9, 6);
    for (const s of [1, -1]) P.tube(C.woodL, [1.5 + s * 0.16, 0.3, 2.5], [1.5 + s * 0.09, 1.9, 2.16], 0.035, 0.03, 5); for (const y of [0.8, 1.3]) P.det(C.wood, 0.34, 0.05, 0.05, 1.5, y, 2.4);
  } else if (v === 2) { // 메주와 짚신, 화로
    for (let i = 0; i < 4; i++) { P.det(C.rope, 0.03, 0.4, 0.03, 0.7 + i * 0.36, y0 + h - 0.36, zf + 0.5); P.box('#a8743e', 0.24, 0.2, 0.2, 0.7 + i * 0.36, y0 + h - 0.62, zf + 0.5, [0, i, 0]); }
    P.cyl('#6a4a3a', 0.3, 0.22, 0.3, 9, 2.0, 0.47, zf + 0.62).cyl('#3a2c28', 0.25, 0.25, 0.03, 9, 2.0, 0.63, zf + 0.62);
  }
  // 토방에 벗어 둔 신발과 요강단지
  for (const s of [1, -1]) P.det('#d9b878', 0.12, 0.07, 0.27, -1.2 + s * 0.09, 0.36, zf + 1.22, [0, s * 0.12, 0]);
  P.jar('#6a4030', 0.26, 2.75, 0.3, 1.5).jar('#7f5038', 0.2, 2.3, 0.3, 1.72);
}

// ------------------------------------------------------------------ 해오름 나루: 검은 돌담에 흰 회벽, 그물 맨 지붕
function houseSea(K, v = 0) {
  const S = PAL.sea, P = new Part(K), y0 = 0.5, h = 2.5, zc = -0.45, W = 6.4, D = 3.8, zf = zc + D / 2, dr = v ? '#c4663e' : S.blue;
  podium(P, 7.6, 0.46, 5.8, 0, 0, S.stone, '#b4b4aa');
  P.box('#9fa2a0', 1.6, 0.2, 0.5, -1.4, 0.1, 3.1);
  hanokBody(P, { W, D, zc, y0, h, wall: S.lime, wainscot: S.stone, wainTex: true, wainscotH: 1.0, post: S.woodD, posts: [-3.2, -0.1, 3.2], postW: 0.2 });
  planks(P, S.plank, 3.4, 0.12, 1.0, -1.6, y0 + 0.26, zf + 0.5, 3); P.box(S.wood, 3.4, 0.2, 0.08, -1.6, y0 + 0.14, zf + 0.96);
  door(P, -2.1, y0 + 1.2, zf + 0.02, 0.9, 1.6, 2, 4, dr); door(P, -1.05, y0 + 1.2, zf + 0.02, 0.9, 1.6, 2, 4, dr);
  door(P, 1.55, y0 + 1.5, zf + 0.02, 1.2, 0.72, 3, 1, dr);
  for (const s of [1, -1]) P.tbox(dr, BAND.board, 2.2, 0.5, 0.86, 0.05, 1.55 + s * 0.98, y0 + 1.5, zf + 0.09, [0, s * 0.22, 0], { faces: 'all' });      // 덧문
  const R = new Part(K, W / 2, 0, zc, PI / 2); door(R, 0, y0 + 1.5, 0.02, 1.0, 0.66, 2, 1, dr);
  for (const x of [-3.12, 0.12, 3.12]) P.cyl(S.wood, 0.1, 0.11, h, 7, x, y0 + h / 2, zf + 1.02);
  P.box(S.wood, 6.5, 0.16, 0.16, 0, y0 + h - 0.08, zf + 1.02);
  // 돌 굴뚝
  drum(new Part(K, -3.75, 0, zc - 1.7), S.stone, 0.42, 0.32, 3.4, 0, 9, 1.4); P.cyl('#9a9a96', 0.4, 0.38, 0.14, 9, -3.75, 3.45, zc - 1.7); chimneySmoke(P, -3.75, 3.7, zc - 1.7);
  const roof = { tex: 'thatch', a: 4.15, b: 3.2, z: 0.02, y0: y0 + h - 0.02, rise: 1.55, round: 3.8, sx: 10, sz: 8, thick: 0.34, color: S.thatchD, color2: S.thatch, edge: shade(S.thatchD, -0.05), under: S.plank };
  addRoof(K, roof); netRoof(P, roof);
  // 처마에 널어 말리는 생선과 유리 부표
  for (let i = 0; i < 6; i++) fish(P, 0.5 + i * 0.3, y0 + h - 0.42, zf + 1.02, 0.95, i % 2 ? '#8fa3b4' : '#b08a78', 0.5);
  for (const [x, y, z, r, c] of [[3.3, 1.5, zf + 0.75, 0.2, '#58b7a6'], [3.36, 1.16, zf + 0.9, 0.17, '#5aa0cf'], [3.22, 1.2, zf + 0.6, 0.15, '#d8703a']]) { P.orb(c, r, x, y, z, null, 9, 7, { color2: '#e2fbf2' }); P.det(C.rope, 0.02, 0.4, 0.02, x, y + r + 0.18, z); }
  // 기대 세운 노와 통발
  P.tube(S.plank, [2.55, 0.46, zf + 1.15], [2.3, 2.5, zf + 0.2], 0.04, 0.035, 6).box(S.plank, 0.2, 0.75, 0.05, 2.33, 2.3, zf + 0.29, [-0.42, 0, 0.12]);
  if (v) { P.cyl('#a07c4e', 0.3, 0.34, 0.5, 9, 2.4, 0.71, 2.3).cyl('#7a5c38', 0.35, 0.35, 0.05, 9, 2.4, 0.62, 2.3).cyl('#7a5c38', 0.32, 0.32, 0.05, 9, 2.4, 0.9, 2.3); }
  else { P.cyl(C.rope, 0.34, 0.36, 0.12, 12, 2.4, 0.52, 2.25).cyl(C.rope, 0.28, 0.3, 0.12, 12, 2.44, 0.63, 2.22).cyl('#8a7444', 0.12, 0.12, 0.13, 8, 2.44, 0.63, 2.22); }
  for (const s of [1, -1]) P.det('#cfd6da', 0.12, 0.07, 0.27, -1.6 + s * 0.09, y0 + 0.06, zf + 1.2, [0, s * 0.12, 0]);
}
// 포구의 긴 창고
function warehouse(K) {
  const S = PAL.sea, P = new Part(K), W = 11, D = 5.4, h = 2.9, y0 = 0.35, zf = D / 2;
  podium(P, 11.7, 0.32, 6.1, 0, 0, S.stone, '#b4b4aa');
  // 널벽: 앞은 큰 문이 열려 있다
  const wall = (Q, x0, x1, y1 = h) => { Q.tbox('#a29a88', BAND.board, 4.4, x1 - x0, y1, 0.14, (x0 + x1) / 2, y0 + y1 / 2, 0, null, { faces: 'all', u0: x0 * 0.13 }); };
  const F = new Part(K, 0, 0, zf), Bk = new Part(K, 0, 0, -zf, PI), L = new Part(K, -W / 2, 0, 0, -PI / 2), R = new Part(K, W / 2, 0, 0, PI / 2);
  wall(F, -W / 2, -1.6); wall(F, 1.6, W / 2); wall(Bk, -W / 2, W / 2); wall(L, -D / 2, D / 2); wall(R, -D / 2, D / 2);
  F.tbox('#a29a88', BAND.board, 4.4, 3.2, 0.5, 0.14, 0, y0 + h - 0.25, 0, null, { faces: 'all' });
  for (const Q of [F, Bk]) for (const x of [-5.5, -3.6, -1.65, 1.65, 3.6, 5.5]) Q.box(S.woodD, 0.24, h, 0.26, x, y0 + h / 2, 0.02);
  for (const Q of [F, Bk]) { Q.box(S.woodD, 3.9, 0.14, 0.2, -3.6, y0 + 1.35, 0.03).box(S.woodD, 3.9, 0.14, 0.2, 3.6, y0 + 1.35, 0.03).box(S.woodD, W + 0.3, 0.24, 0.3, 0, y0 + h - 0.1, 0); }
  // 옆으로 밀어 둔 문짝과 안에 쌓인 짐
  F.tbox('#7f9aa2', BAND.board, 3.2, 1.6, 2.3, 0.1, 2.5, y0 + 1.16, 0.2, null, { faces: 'all' }); F.box(S.woodD, 1.6, 0.12, 0.05, 2.5, y0 + 1.7, 0.27).box(S.woodD, 1.6, 0.12, 0.05, 2.5, y0 + 0.6, 0.27).box(S.woodD, 2.2, 0.1, 0.05, 2.5, y0 + 1.15, 0.27, [0, 0, 0.62]);
  P.box('#2e2f34', 3.3, h - 0.2, 0.05, 0, y0 + h / 2, -0.9).box('#6d665a', 3.4, 0.05, 3.6, 0, y0 + 0.02, 0.9);
  for (const [x, y, z, s] of [[-0.95, 0.42, 0.1, 0.84], [0.0, 0.42, -0.2, 0.84], [0.95, 0.38, 0.2, 0.76], [-0.5, 1.22, -0.1, 0.74], [0.5, 1.16, -0.1, 0.68]]) { P.tbox('#b58e5c', BAND.wood, 1.6, s, s, s, x, y0 + y, z, [0, x * 0.3, 0], { faces: 'all' }); P.det('#7c5a38', s + 0.03, 0.08, s + 0.03, x, y0 + y + s * 0.3, z, [0, x * 0.3, 0]).det('#7c5a38', s + 0.03, 0.08, s + 0.03, x, y0 + y - s * 0.3, z, [0, x * 0.3, 0]); }
  plaque(F, '나루곳간', -3.6, y0 + 1.95, 0.2, 2.5, 0.62, '#22415a', '#f0e6c8', 0.02);
  // 지붕 밑 창과 두레박틀
  gable(K, { a: 6.1, b: 3.7, y0: y0 + h - 0.12, rise: 2.0, tex: 'tile', row: 4, per: 2.7, sag: 0.3, thick: 0.18, color: S.tile, color2: S.tileL, under: S.plank, edge: S.tileL, rake: S.woodD, ridge: '#dfe3dc', wall: '#a29a88', hw: W / 2, hd: D / 2, yw: y0 + h - 0.2 });
  for (const Q of [L, R]) { Q.box(S.woodD, 1.3, 1.0, 0.1, 0, y0 + h + 0.42, 0.06).box('#2e2f34', 1.05, 0.76, 0.1, 0, y0 + h + 0.42, 0.09); for (const s of [-0.25, 0, 0.25]) Q.det(S.woodD, 0.06, 0.8, 0.05, s, y0 + h + 0.42, 0.16); }
  paperLamp(F, -1.62, y0 + h - 0.72, 0.36, '#bfe6ff', '#ffd27a', 0.15);
  for (const [x, z, r] of [[-3.0, zf + 0.42, 0.34], [-3.75, zf + 0.4, 0.3], [-3.35, zf + 0.42, 0.28]]) P.orb('#d8c8a0', r, x, y0 + (x === -3.35 ? 0.68 : 0.22), z, [1, 0.8, 0.8], 9, 6, { color2: '#efe3c2' });
  P.jar('#4e4a4a', 0.36, 4.4, y0, zf + 0.45).jar('#62504a', 0.28, 5.05, y0, zf + 0.4);
}
// 등대: 둥근 돌탑 위의 불집
function lighthouse(K) {
  const S = PAL.sea, P = new Part(K);
  drum(P, '#8b9098', 2.1, 1.95, 0.9, 0, 18, 3); P.cyl('#c2c4bf', 2.05, 2.05, 0.1, 18, 0, 0.92, 0);
  drum(P, '#f1ede0', 1.6, 1.12, 6.2, 0.95, 16, 3);
  for (const y of [3.0, 5.0]) P.cyl('#c8503c', 1.6 - (y - 0.95) * 0.077 + 0.03, 1.6 - (y - 1.45) * 0.077 + 0.03, 0.55, 16, 0, y, 0, null, { open: true });
  const F = new Part(K, 0, 0, 1.55); F.box(S.woodD, 1.1, 1.95, 0.2, 0, 1.9, -0.02).tbox(S.blue, BAND.board, 2, 0.86, 1.7, 0.1, 0, 1.82, 0.08, null, { faces: 'all' }).det(C.gold, 0.08, 0.08, 0.06, 0.28, 1.8, 0.15);
  F.box('#9fa2a0', 1.5, 0.3, 0.6, 0, 0.8, 0.5).box('#9fa2a0', 1.5, 0.3, 0.6, 0, 0.5, 0.95).box('#9fa2a0', 1.6, 0.3, 0.6, 0, 0.16, 1.35);
  for (const [a, y] of [[0.5, 3.9], [2.7, 4.6], [4.4, 3.4]]) { const Q = new Part(K, Math.sin(a) * 1.36, y, Math.cos(a) * 1.36, a); Q.box(S.woodD, 0.5, 0.7, 0.14, 0, 0, 0.02); K.Wn.box(0.34, 0.52, 0.04, C.paper, Q.o(0, 0, 0.09)); }
  // 둘레 마루와 난간
  P.cyl('#c2c4bf', 1.75, 1.3, 0.34, 16, 0, 7.25, 0).cyl(S.plank, 1.82, 1.82, 0.1, 16, 0, 7.46, 0);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * 2 * PI, b = ((i + 1) / 12) * 2 * PI, r = 1.68; P.tube('#c8503c', [Math.sin(a) * r, 7.5, Math.cos(a) * r], [Math.sin(a) * r, 8.2, Math.cos(a) * r], 0.045, 0.045, 5); for (const y of [7.85, 8.2]) P.tube('#c8503c', [Math.sin(a) * r, y, Math.cos(a) * r], [Math.sin(b) * r, y, Math.cos(b) * r], 0.035, 0.035, 4); }
  // 불집
  K.Lm.lathe([[0.001, 7.6], [0.5, 7.62], [0.62, 8.2], [0.5, 8.85], [0.001, 8.95]], 10, '#ffc45a', { pos: [0, 0, 0], color2: '#fff0b8' });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * PI; P.tube(S.woodD, [Math.sin(a) * 0.95, 7.5, Math.cos(a) * 0.95], [Math.sin(a) * 0.95, 9.15, Math.cos(a) * 0.95], 0.07, 0.07, 6); }
  addRoof(K, { a: 1.65, b: 1.65, y0: 9.15, rise: 1.25, lift: 0.42, sx: 6, sz: 6, thick: 0.14, color: S.tile, color2: S.tileL, edge: S.tileL, under: C.soffit, ridge: '#dfe3dc', hipR: 0.07, finial: 0.15 });
}
// 생선 덕장
function fishrack(P, v = 0) {
  const c = PAL.sea.wood;
  for (const x of [-2.3, 0, 2.3]) { for (const s of [1, -1]) P.tube(c, [x, 0, s * 0.75], [x, 2.35, s * 0.12], 0.07, 0.055, 6); P.box(c, 0.07, 0.07, 1.0, x, 1.15, 0); }
  const cols = v ? ['#c98a6e', '#d8a488', '#b87a62'] : ['#8fa3b4', '#a8b4b8', '#7f94a6'];
  for (const [y, z] of [[2.3, 0], [1.72, 0.36], [1.72, -0.36]]) {
    P.tube(PAL.sea.plank, [-2.5, y, z], [2.5, y, z], 0.045, 0.045, 5);
    for (let i = 0; i < 12; i++) if (rnd(i, y * 10 + z * 7) > 0.12) fish(P, -2.2 + i * 0.4, y - 0.3, z, 1.05 + rnd(i, 3) * 0.25, cols[i % 3], rnd(i, 9) * 0.8);
  }
}
// 그물 말리는 틀
function netrack(P) {
  const c = PAL.sea.wood;
  for (const x of [-2, 2]) { P.tube(c, [x, 0, 0], [x, 2.5, 0], 0.075, 0.06, 6); P.tube(c, [x, 1.2, 0], [x + Math.sign(x) * 0.5, 0, 0], 0.05, 0.05, 5); }
  P.tube(c, [-2.2, 2.42, 0], [2.2, 2.42, 0], 0.05, 0.05, 5);
  const col = '#6a8f8a', at = (u, v) => [-1.95 + u * 3.9, 2.38 - v * (1.75 + 0.35 * Math.sin(u * PI)) - 0.1 * Math.sin(u * 9), Math.sin(u * 5 + v * 2) * 0.13 * v];
  for (let i = -8; i <= 12; i++) for (const s of [1, -1]) {
    let q = null; for (let k = 0; k <= 5; k++) { const v = k / 5, u = (i + (s > 0 ? k * 1.55 : 8 - k * 1.55) - 1) / 12; if (u < 0 || u > 1) { q = null; continue; } const a = at(u, v); if (q) { const A = P.p(...q), Q = P.p(...a); P.K.D.beam(A, Q, 0.022, 0.022, col); } q = a; }
  }
  for (let i = 0; i < 8; i++) { const [x, y, z] = at((i + 0.5) / 8, 1); P.orb(i % 2 ? '#d8703a' : '#e8c060', 0.09, x, y - 0.04, z, [1.3, 1, 1], 7, 5); }
}
// 뭍에 끌어 올린 배
function dryboat(P, v = 0) {
  if (v) { put(P.K, (k) => BUILD.boat(k), P.p(0, 0.98, 0), [0, P.yaw, PI + 0.12], [1, 0.95, 0.95]); P.tube(PAL.sea.wood, [1.35, 0, 0.8], [0.7, 0.75, 0.8], 0.06, 0.05, 5); return; }
  put(P.K, (k) => BUILD.boat(k), P.p(0, 0.34, 0), [0, P.yaw, 0.2], 1);
  for (const z of [-1.5, 1.3]) P.log(PAL.sea.woodD, 0.13, 2.1, 0, 0.13, z);
}
// 통발·나무통·밧줄 더미
function crabpot(P) {
  for (const [x, y, z, r] of [[-0.62, 0, 0.1, 0.34], [0.12, 0, 0.32, 0.34], [-0.26, 0.5, 0.2, 0.32]]) { P.cyl('#b08c58', r * 0.72, r, 0.48, 9, x, y + 0.24, z); for (const q of [0.1, 0.26, 0.42]) P.cyl('#7c5c36', r * (1.03 - q * 0.5), r * (1.05 - q * 0.5), 0.045, 9, x, y + q, z); P.cyl('#3a3026', r * 0.4, r * 0.4, 0.02, 8, x, y + 0.485, z); }
  P.cyl('#8c6a48', 0.36, 0.32, 0.8, 10, 0.78, 0.4, -0.2).cyl(C.iron, 0.36, 0.35, 0.06, 10, 0.78, 0.22, -0.2).cyl(C.iron, 0.375, 0.37, 0.06, 10, 0.78, 0.6, -0.2).cyl('#5a92ac', 0.31, 0.31, 0.03, 10, 0.78, 0.79, -0.2);
  P.cyl(C.rope, 0.32, 0.34, 0.12, 11, 0.42, 0.06, 0.78 - 1.4).cyl(C.rope, 0.27, 0.29, 0.11, 11, 0.42, 0.17, -0.62);
}
// 부두의 거중기: 기둥과 긴 팔, 도르래에 매달린 짐
function crane(K) {
  const S = PAL.sea, P = new Part(K);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) P.tube(S.wood, [x, 0, z], [x * 0.16, 4.3, z * 0.16], 0.13, 0.1, 7);
  for (const y of [1.0, 2.3]) { const k = 1 - y * 0.195; for (const s of [1, -1]) { P.box(S.woodD, 2 * k, 0.12, 0.12, 0, y, s * k).box(S.woodD, 0.12, 0.12, 2 * k, s * k, y, 0); } }
  P.cyl(C.iron, 0.24, 0.24, 0.3, 10, 0, 4.4, 0);
  P.tube(S.plank, [0, 4.15, -1.9], [0, 5.5, 3.2], 0.12, 0.08, 7); P.rock(0.5, 0, 3.9, -1.8, [1, 1, 1], 5, '#6e737c', '#a5aab0', 0);
  for (const s of [1, -1]) P.cyl('#a07c4e', 0.2, 0.2, 0.06, 10, s * 0.09, 5.4, 3.1, [0, 0, PI / 2]);
  P.det(C.rope, 0.04, 2.9, 0.04, 0, 3.95, 3.2).tbox('#b58e5c', BAND.wood, 1.6, 0.8, 0.7, 0.8, 0, 2.15, 3.2, [0, 0.4, 0], { faces: 'all' }); P.det(C.rope, 0.84, 0.05, 0.05, 0, 2.52, 3.2, [0, 0.4, 0]).det(C.rope, 0.05, 0.05, 0.84, 0, 2.52, 3.2, [0, 0.4, 0]);
  P.cyl(S.wood, 0.22, 0.22, 1.3, 9, 0, 0.95, 0.9, [0, 0, PI / 2]); for (let i = 0; i < 4; i++) P.det(S.woodD, 0.06, 1.1, 0.06, 0.78, 0.95, 0.9, [i * PI / 4, 0, 0]);
}

// ------------------------------------------------------------------ 구름재 산채: 통나무집
function cabin(K, v = 0, big = false) {
  const S = PAL.mt, P = new Part(K), W = big ? 8.4 : 6.4, D = big ? 5 : 4.2, h = big ? 3.2 : 2.7, y0 = big ? 0.6 : 0.35, zc = big ? -0.5 : -0.4, zf = zc + D / 2, r = 0.17;
  podium(P, W + 1.2, y0, D + (big ? 2 : 1.7), 0, 0, S.stone, '#a89a80');
  if (big) for (const [y, z] of [[0.15, 3.85], [0.38, 3.6]]) P.box('#a5a49c', 2.8, 0.24, 0.5, 0, y, z);
  // 귀틀벽: 통나무를 눕혀 쌓고 귀퉁이를 엇물렸다
  P.box(S.chink, W - 0.1, h, D - 0.1, 0, y0 + h / 2, zc);
  const n = Math.round(h / (r * 1.86)), st = h / n, gap = big ? 1.3 : 0.62, dx = big ? 0 : -1.3;
  for (let i = 0; i < n; i++) {
    const y = y0 + st * (i + 0.5), c = [S.log, S.logD, S.logL][Math.floor(rnd(i, v + 2) * 3)], hole = y - y0 < (big ? 2.1 : 1.75);
    for (const s of [1, -1]) {
      if (s > 0 && hole) { const l0 = W / 2 + 0.3 + dx - gap, l1 = W / 2 + 0.3 - dx - gap; P.log(c, r, l0, -W / 2 - 0.3 + l0 / 2, y, zc + D / 2).log(c, r, l1, W / 2 + 0.3 - l1 / 2, y, zc + D / 2); }
      else P.log(c, r, W + 0.6, 0, y, zc + s * D / 2);
      P.log(c, r, D + 0.6, s * W / 2, y + st * 0.5, zc, PI / 2);
    }
  }
  // 널문과 창
  const dh = big ? 2.1 : 1.75, F = new Part(K, dx, y0, zf);
  F.box(S.logD, gap * 2 + 0.24, 0.2, 0.44, 0, dh + 0.08, 0).box(S.logD, 0.2, dh, 0.44, -gap, dh / 2, 0).box(S.logD, 0.2, dh, 0.44, gap, dh / 2, 0);
  for (const s of big ? [1, -1] : [0]) { const w = big ? gap - 0.12 : gap * 2 - 0.2, x = s * (gap / 2 - 0.02); F.tbox('#a97747', BAND.board, 1.9, w, dh - 0.04, 0.12, x, dh / 2, 0, null, { faces: 'all' }); for (const y of [0.4, 1.35]) F.box(C.iron, w * 0.9, 0.09, 0.05, x, y, 0.08); F.cyl(C.iron, 0.09, 0.09, 0.04, 9, x - (s || 1) * w * 0.32, dh * 0.5, 0.1, [PI / 2, 0, 0]); }
  for (const x of big ? [-2.95, 2.95] : [1.75]) { P.box(S.logD, 1.5, 1.05, 0.36, x, y0 + 1.42, zf + 0.04); K.Wn.box(1.2, 0.76, 0.04, C.paper, P.o(x, y0 + 1.42, zf + 0.23)); for (const q of [-0.3, 0, 0.3]) P.det(S.logD, 0.05, 0.76, 0.03, x + q, y0 + 1.42, zf + 0.26); P.det(S.logD, 1.2, 0.05, 0.03, x, y0 + 1.42, zf + 0.26); }
  // 너와 지붕을 통나무와 돌로 눌렀다
  const o = { a: W / 2 + 1.0, b: D / 2 + (big ? 1.95 : 1.65), z: zc + (big ? 0.35 : 0.3), y0: y0 + h - 0.32, rise: big ? 2.7 : 2.15, color: S.shingle, color2: S.shingleL, under: S.logL, edge: S.logD, rake: S.logD, ridge: 'log', wall: S.logL, hw: W / 2, hd: D / 2 + 0.1, yw: y0 + h - 0.1, bow: 0.16 };
  weigh(P, gable(K, o), o, big ? [0.2, 0.48, 0.76] : [0.3, 0.68]);
  const zp = o.z + o.b - 0.4;
  for (const x of big ? [-4.4, -1.6, 1.6, 4.4] : [-3.3, 0, 3.3]) { P.tube(S.logD, [x, y0 - 0.1, zp], [x, y0 + h - 0.26, zp], 0.13, 0.11, 7); P.cyl('#8f8d86', 0.22, 0.26, 0.16, 8, x, y0 + 0.02, zp); }
  P.log(S.logD, 0.12, W + 1.6, 0, y0 + h - 0.22, zp);
  // 돌 굴뚝
  const cx = -W / 2 - 0.42; P.wall('#8a857c', 2.2, 0.8, h + 1.7, 0.86, cx, 0, zc - 0.5); P.box('#a5a49c', 1.0, 0.16, 1.06, cx, h + 1.76, zc - 0.5).box(C.ink, 0.5, 0.05, 0.5, cx, h + 1.86, zc - 0.5); chimneySmoke(P, cx, h + 2.1, zc - 0.5);
  if (big) {      // 두령의 집: 붉은 깃발, 북, 큰 뿔
    plaque(P, '구름재', 0, y0 + h - 0.78, zp + 0.24, 2.2, 0.66, '#4a2a20', C.gold, 0.1);
    for (const s of [1, -1]) { cloth(P, [s * 3 - 0.42, y0 + h - 0.36, zp + 0.06], [s * 3 + 0.42, y0 + h - 0.36, zp + 0.06], 1.7, S.red, 0.14, { cut: 0.3, cols: [S.red, S.red, '#d8a83a', S.red, S.red] }); P.tube('#e8dcc0', [s * 0.12, y0 + h - 0.24, zp + 0.52], [s * 0.72, y0 + h + 0.02, zp + 0.56], 0.09, 0.07, 6).tube('#f4ecd8', [s * 0.72, y0 + h + 0.02, zp + 0.56], [s * 1.0, y0 + h + 0.5, zp + 0.58], 0.07, 0.015, 6); }
    const Q = new Part(K, 3.5, y0, zp - 0.75, -0.3); Q.cyl('#a83e2c', 0.5, 0.5, 0.62, 14, 0, 0.95, 0, [PI / 2, 0, 0]).cyl('#f2e4c4', 0.44, 0.44, 0.66, 14, 0, 0.95, 0, [PI / 2, 0, 0]); for (const s of [1, -1]) Q.box(S.logD, 0.1, 1.5, 0.1, s * 0.6, 0.75, 0); Q.box(S.logD, 1.4, 0.1, 0.12, 0, 1.5, 0);
    for (const s of [1, -1]) paperLamp(P, s * 1.6, y0 + h - 1.0, zp + 0.26, '#ff8a5a', '#ffb45a', 0.15);
  } else {
    firewood(P, 1.7, 1.05, 0.55, 1.9, y0, zf + 0.52, v + 3);
    if (v) { P.orb('#8a5a3a', 0.5, -W / 2 + 0.3, y0 + 1.3, zf + 0.24, [0.9, 1.2, 0.14], 9, 6); for (const [x, c] of [[0.05, '#c9ccd2'], [0.42, '#8d929c']]) P.tube(S.logL, [x, y0 + 0.05, zf + 0.75], [x - 0.05, y0 + 1.15, zf + 0.3], 0.03, 0.03, 5).box(c, 0.24, 0.16, 0.05, x - 0.02, y0 + 1.1, zf + 0.33, [-0.35, 0, 0]); }
    else { strung(P, -3.0, y0 + h - 0.62, zp, 5, 0.3, ['#c0462e', '#d85a34'], 0.13, 0.3); P.cyl('#7d5634', 0.36, 0.38, 0.5, 10, -2.7, y0 + 0.25, zf + 0.95).cyl('#dcb47c', 0.33, 0.33, 0.02, 10, -2.7, y0 + 0.51, zf + 0.95).tube(S.logL, [-2.55, y0 + 0.55, zf + 0.95], [-2.2, y0 + 1.2, zf + 0.95], 0.03, 0.03, 5).box('#c9ccd2', 0.08, 0.2, 0.28, -2.6, y0 + 0.58, zf + 0.95, [0, 0, 0.5]); }
    paperLamp(P, dx + gap + 0.36, y0 + 1.7, zf + 0.42, '#ffd27a', '#ffb45a', 0.12);
  }
}
// 망루
function tower(K) {
  const S = PAL.mt, P = new Part(K), T = 5.4;
  for (const x of [1, -1]) for (const z of [1, -1]) { P.tube(S.logD, [x * 1.65, 0, z * 1.65], [x * 1.25, T + 2.6, z * 1.25], 0.19, 0.14, 8); P.rock(0.36, x * 1.68, 0.05, z * 1.68, [1, 0.6, 1], 9 + x + z * 2, '#77787c', '#b7b6ae', 0); }
  for (let f = 0; f < 4; f++) { const Q = new Part(K, 0, 0, 0, (f * PI) / 2); for (const [y0, y1] of [[0.5, 2.7], [2.9, 5.0]]) { const k = (y) => 1.65 - (y / 8) * 0.4; for (const s of [1, -1]) Q.tube(S.log, [-s * k(y0), y0, k(y0)], [s * k(y1), y1, k(y1)], 0.075, 0.075, 6); } Q.log(S.log, 0.1, 3.3, 0, 2.8, 1.5).log(S.logL, 0.12, 4.3, 0, T - 0.14, 1.75); }
  planks(P, S.logL, 4.2, 0.12, 4.2, 0, T, 0, 9);
  for (let f = 0; f < 4; f++) { const Q = new Part(K, 0, T, 0, (f * PI) / 2); for (const y of [0.55, 1.0]) Q.log(S.log, 0.07, 4.1, 0, y, 1.98, 0, 6); for (const x of [-1.9, -0.95, 0, 0.95]) Q.tube(S.logD, [x, 0, 1.98], [x, 1.08, 1.98], 0.075, 0.07, 6); if (f % 2 === 0) Q.tbox('#a97747', BAND.board, 1.9, 1.9, 0.86, 0.06, 0, 0.58, 1.9, null, { faces: 'all' }); }
  const o = { a: 2.6, b: 2.6, y0: T + 2.5, rise: 1.5, color: S.shingle, color2: S.shingleL, under: S.logL, edge: S.logD, rake: S.logD, ridge: 'log', wall: S.logL, hw: 1.4, hd: 1.4 };
  weigh(P, gable(K, o), o, [0.42]);
  // 사다리, 북, 화로, 깃발
  for (const x of [-0.26, 0.26]) P.tube(S.logL, [x, 0, 2.75], [x, T + 0.7, 1.9], 0.05, 0.045, 5); for (let i = 0; i < 11; i++) P.det(S.logL, 0.52, 0.06, 0.06, 0, 0.4 + i * 0.5, 2.7 - i * 0.07);
  P.cyl('#a83e2c', 0.4, 0.4, 0.5, 12, 0.7, T + 1.35, -0.6, [PI / 2, 0, 0.4]).cyl('#f2e4c4', 0.35, 0.35, 0.54, 12, 0.7, T + 1.35, -0.6, [PI / 2, 0, 0.4]);
  P.cyl(C.iron, 0.34, 0.2, 0.3, 9, -0.9, T + 0.75, 0.9).tube(C.iron, [-0.9, T, 0.9], [-0.9, T + 0.65, 0.9], 0.06, 0.05, 6); K.Lm.orb(0.28, '#ff8a2a', { pos: [-0.9, T + 1.0, 0.9], scale: [0.9, 1.2, 0.9], color2: '#ffe27a' }, 8, 6);
  P.tube(S.logD, [-1.9, T, -1.9], [-1.9, T + 5.6, -1.9], 0.06, 0.04, 6); cloth(P, [-1.9, T + 5.5, -1.9], [0.3, T + 5.3, -1.9], 1.15, S.red, 0.34, { side: 1, nx: 7, cols: [S.red, '#d8a83a', S.red] });
}
// 목책(길이를 받는다)
function palisade(P, seed, L = 5) {
  const S = PAL.mt, n = Math.max(2, Math.round(L / 0.36));
  for (let i = 0; i < n; i++) { const x = -L / 2 + (i + 0.5) * (L / n), k = rnd(i, seed + 11), h = 2.25 + k * 0.5, c = [S.log, S.logD, S.logL][Math.floor(k * 2.99)], r = 0.155 + k * 0.025; P.cyl(c, r * 0.95, r, h, 6, x, h / 2, (k - 0.5) * 0.08, null, { open: true }).cone('#dcae78', r * 0.97, 0.42, 6, x, h + 0.21, (k - 0.5) * 0.08); }
  for (const y of [0.75, 1.75]) P.log(S.logD, 0.09, L, 0, y, -0.2, 0, 5);
}
// 산채 문: 통나무 문루
function loggate(K) {
  const S = PAL.mt, P = new Part(K);
  for (const s of [1, -1]) {
    for (const z of [0.85, -0.85]) { P.tube(S.logD, [s * 3.4, 0, z], [s * 3.3, 5.2, z * 0.86], 0.25, 0.2, 8); P.rock(0.42, s * 3.4, 0.08, z, [1.1, 0.7, 1.1], 60 + s + z, '#77787c', '#b7b6ae', 0); }
    for (const [y0, y1] of [[0.6, 2.4], [2.6, 4.2]]) for (const q of [1, -1]) P.tube(S.log, [s * 3.38, y0, q * 0.85], [s * 3.34, y1, -q * 0.8], 0.08, 0.08, 6);
    for (let i = 0; i < 4; i++) { const x = s * (4.05 + i * 0.36), h = 2.9 - i * 0.12; P.cyl(i % 2 ? S.log : S.logL, 0.16, 0.17, h, 7, x, h / 2, 0, null, { open: true }).cone('#dcae78', 0.165, 0.45, 7, x, h + 0.22, 0); }
    P.log(S.logD, 0.1, 1.7, s * 4.5, 1.0, -0.22, 0, 6).log(S.logD, 0.1, 1.7, s * 4.5, 2.1, -0.22, 0, 6);
    cloth(P, [s * 2.3 - 0.46, 3.66, 0.98], [s * 2.3 + 0.46, 3.66, 0.98], 2.0, S.red, 0.18, { cut: 0.32, cols: ['#d8a83a', S.red, S.red, S.red, '#8f2d25'] });
    paperLamp(P, s * 1.25, 3.05, 1.0, '#ff8a5a', '#ffb45a', 0.17);
  }
  for (const [y, z] of [[3.75, 0.95], [3.75, -0.95], [5.15, 0.75], [5.15, -0.75]]) P.log(S.logL, 0.17, 7.9, 0, y, z);
  planks(P, S.logL, 6.6, 0.12, 2.2, 0, 3.96, 0, 5);
  for (const s of [1, -1]) { for (let i = 0; i < 8; i++) P.tube(S.log, [-2.8 + i * 0.8, 4, s * 0.95], [-2.8 + i * 0.8, 4.75, s * 0.95], 0.06, 0.06, 5); P.log(S.log, 0.075, 6.6, 0, 4.78, s * 0.95, 0, 6); }
  const o = { a: 4.5, b: 2.0, y0: 5.3, rise: 1.45, color: S.shingle, color2: S.shingleL, under: S.logL, edge: S.logD, rake: S.logD, ridge: 'log', bow: 0.24 };
  weigh(P, gable(K, o), o, [0.42]);
  for (const s of [1, -1]) plaque(new Part(K, 0, 0, 0, s > 0 ? 0 : PI), '구름재산채', 0, 4.42, 1.12, 3.2, 0.74, '#4a2a20', C.gold, 0.08);
}
// 숯가마
function kiln(K) {
  const S = PAL.mt, P = new Part(K);
  K.B.lathe([[0.001, 0], [2.1, 0], [2.12, 0.7], [1.86, 1.5], [1.25, 2.15], [0.45, 2.45], [0.001, 2.48]], 16, '#a5764c', { color2: '#d3a673' });
  for (let i = 0; i < 16; i++) { const a = (i / 16) * 2 * PI; if (Math.abs(Math.sin(a / 2)) < 0.3) continue; P.rock(0.36 + rnd(i) * 0.1, Math.sin(a) * 2.1, 0.18, Math.cos(a) * 2.1, [1.1, 0.8, 0.8], 70 + i, '#6f6d6a', '#aeaaa0', 0); }
  const F = new Part(K, 0, 0, 1.78); F.wall('#8a857c', 1.9, 1.9, 1.7, 0.6, 0, 0, 0); F.box('#a5a49c', 2.1, 0.2, 0.74, 0, 1.76, 0).box(C.ink, 0.96, 1.16, 0.2, 0, 0.62, 0.24); K.Lm.box(0.76, 0.66, 0.08, '#ff5a1a', { pos: [0, 0.42, 2.12], color2: '#ffd24a' });
  P.cyl('#8a6040', 0.24, 0.3, 1.0, 9, -0.2, 2.8, -0.7).cyl(C.ink, 0.2, 0.2, 0.03, 9, -0.2, 3.31, -0.7); chimneySmoke(P, -0.2, 3.4, -0.7);
  P.cyl('#c49a5c', 0.42, 0.32, 0.5, 10, 1.6, 0.25, 2.1); for (let i = 0; i < 7; i++) P.rock(0.13, 1.6 + (rnd(i) - 0.5) * 0.5, 0.55, 2.1 + (rnd(i, 4) - 0.5) * 0.5, [1, 0.8, 1], 90 + i, '#1d1d22', '#42434c', 0);
  P.tube(S.logL, [-1.5, 0, 2.5], [-1.15, 1.7, 1.75], 0.035, 0.035, 5).box(C.iron, 0.3, 0.34, 0.06, -1.5, 0.12, 2.52, [-0.4, 0, 0]);
}
// 광산 어귀: 바위 더미에 뚫린 굴과 궤도
function mine(K) {
  const S = PAL.mt, P = new Part(K);
  for (const [x, y, z, r, s, d] of [[0, 1.6, -1.6, 2.9, [1.25, 1.05, 0.62], 1.4], [-2.9, 1.0, -0.8, 1.9, [1, 1.05, 0.9], 1.2], [2.9, 1.1, -0.9, 2.0, [1, 1.1, 0.85], 1.2], [-1.4, 3.6, -1.6, 1.6, [1.1, 0.8, 0.8], 1], [1.7, 3.5, -1.9, 1.5, [1, 0.8, 0.8], 1], [-3.8, 0.3, 1.2, 0.8, [1, 0.8, 1], 0.8], [3.8, 0.3, 1.1, 0.9, [1, 0.8, 1], 0.8]]) rockBlob(K.B, { p: [x, y, z], r, s, detail: d, seed: 40 + x * 3, cuts: 7, c0: '#5f646e', c1: '#b6b5ac', moss: '#5f9a58', mossAmt: 0.4 });
  P.box('#17161b', 2.9, 2.8, 1.8, 0, 1.4, 0.35);
  for (const z of [1.35, 0.6]) { for (const s of [1, -1]) P.tube(S.logD, [s * 1.62, 0, z], [s * 1.4, 2.8, z], 0.2, 0.18, 8); P.log(S.logD, 0.21, 3.7, 0, 2.95, z); }
  for (const s of [1, -1]) P.tube(S.log, [s * 1.5, 2.0, 1.4], [s * 0.85, 2.85, 1.4], 0.1, 0.1, 6);
  P.box('#a97747', 1.9, 0.5, 0.08, 0, 3.4, 1.5); plaque(P, '옥돌굴', 0, 3.42, 1.54, 1.7, 0.46, '#5a3a26', '#f4e2b0', 0.04);
  for (const s of [1, -1]) P.box('#7c828c', 0.08, 0.09, 4.4, s * 0.45, 0.13, 1.9); for (let i = 0; i < 8; i++) P.box(S.logD, 1.4, 0.09, 0.2, 0, 0.05, -0.1 + i * 0.56);
  paperLamp(P, -1.05, 2.2, 1.6, '#ffd27a', '#ffb45a', 0.14);
  for (let i = 0; i < 9; i++) P.rock(0.24 + rnd(i, 6) * 0.16, 2.3 + (rnd(i, 1) - 0.5) * 1.3, 0.14 + (i > 5 ? 0.26 : 0), 2.2 + (rnd(i, 2) - 0.5) * 1.0, [1, 0.8, 1], 20 + i, i % 3 ? '#6a7078' : '#3f9a7c', i % 3 ? '#a8adb2' : '#b0f0d0', 0);
  P.tube(S.logL, [-2.3, 0, 2.3], [-2.0, 1.25, 1.6], 0.035, 0.035, 5).box(C.iron, 0.62, 0.09, 0.07, -2.0, 1.22, 1.6, [0, 0, 0.2]);
}
function minecart(P) {
  for (const s of [1, -1]) { P.box('#7c828c', 0.08, 0.08, 3, s * 0.45, 0.12, 0); for (const z of [0.42, -0.42]) P.cyl(C.iron, 0.2, 0.2, 0.09, 10, s * 0.45, 0.34, z, [0, 0, PI / 2]); }
  for (let i = 0; i < 5; i++) P.box(PAL.mt.logD, 1.3, 0.08, 0.18, 0, 0.05, -1.2 + i * 0.6);
  P.tbox('#8a6040', BAND.board, 2, 1.1, 0.72, 1.4, 0, 0.82, 0, null, { faces: 'all' }); P.box(C.iron, 1.16, 0.09, 1.46, 0, 0.5, 0).box(C.iron, 1.16, 0.09, 1.46, 0, 1.14, 0);
  for (let i = 0; i < 9; i++) P.rock(0.25, (rnd(i) - 0.5) * 0.8, 1.22 + (i > 6 ? 0.2 : 0), (rnd(i, 3) - 0.5) * 1.0, [1, 0.85, 1], 30 + i, i % 3 ? '#6a7078' : '#3f9a7c', i % 3 ? '#a8adb2' : '#b0f0d0', 0);
}
function logpile(P, seed) {
  const S = PAL.mt;
  [[0, 5], [1, 4], [2, 3]].forEach(([r, n]) => { for (let i = 0; i < n; i++) P.log([S.log, S.logL, S.logD][(i + r + seed) % 3], 0.2, 3.3 + rnd(i, r) * 0.3, (rnd(i, r + 5) - 0.5) * 0.3, 0.2 + r * 0.34, (i - (n - 1) / 2) * 0.41, 0, 8); });
  for (const s of [1, -1]) for (const z of [1.12, -1.12]) P.box(S.logD, 0.1, 0.8, 0.1, s * 1.2, 0.4, z);
}
function sawhorse(P) {
  const S = PAL.mt;
  for (const x of [-0.7, 0.7]) for (const s of [1, -1]) P.tube(S.logD, [x, 0, s * 0.5], [x, 1.05, -s * 0.22], 0.05, 0.05, 6);
  P.log(S.logL, 0.19, 2.4, 0, 0.98, 0); P.box('#c9ccd2', 1.1, 0.16, 0.02, 0.2, 1.3, 0, [0, PI / 2, 0.12]).box(S.logD, 0.07, 0.34, 0.07, 0.2, 1.38, 0.55).box(S.logD, 0.07, 0.34, 0.07, 0.2, 1.38, -0.55).det(S.logD, 0.05, 0.05, 1.1, 0.2, 1.55, 0);
  P.orb('#e8c890', 0.5, 0.2, 0, 0.3, [1, 0.2, 0.8], 9, 4); P.cyl('#7d5634', 0.34, 0.36, 0.42, 9, 1.5, 0.21, 0.5).cyl('#dcb47c', 0.31, 0.31, 0.02, 9, 1.5, 0.43, 0.5).box('#c9ccd2', 0.07, 0.2, 0.26, 1.5, 0.5, 0.5, [0, 0, 0.3]).tube(S.logL, [1.52, 0.55, 0.5], [1.95, 1.05, 0.5], 0.03, 0.03, 5);
}

// ------------------------------------------------------------------ 흰여울: 두꺼운 돌벽에 깊은 지붕
function houseSnow(K, v = 0) {
  const S = PAL.snow, P = new Part(K), y0 = 0.4, h = 2.55, zc = -0.4, W = 7.2, D = 4.4, zf = zc + D / 2;
  podium(P, 8.4, 0.38, 6.2, 0, 0, S.stone, '#c3c8cc');
  P.wall(S.stone, 3, W + 0.5, 1.25, D + 0.5, 0, y0, zc);
  P.box(S.lime, W + 0.1, h - 1.1, D + 0.1, 0, y0 + 1.1 + (h - 1.1) / 2, zc).box(S.wood, W + 0.4, 0.14, D + 0.4, 0, y0 + 1.28, zc);
  for (const x of [-3.6, -0.9, 1.4, 3.6]) for (const s of [1, -1]) P.box(S.woodD, 0.24, h - 1.2, 0.24, x, y0 + 1.2 + (h - 1.2) / 2, zc + (s * D) / 2 + s * 0.02);
  P.box(S.woodD, W + 0.5, 0.24, D + 0.5, 0, y0 + h - 0.12, zc);
  // 바람을 막는 덧문간
  const Q = new Part(K, -1.9, y0, zf + 0.72); for (const s of [1, -1]) Q.wall(S.stone, 2, 0.32, 1.9, 1.1, s * 0.92, 0, -0.1); Q.box(S.woodD, 2.2, 0.2, 0.24, 0, 1.95, 0.42).tbox('#8a6248', BAND.board, 2.2, 1.44, 1.82, 0.1, 0, 0.92, 0.3, null, { faces: 'all' }); for (const y of [0.45, 1.4]) Q.box(C.iron, 1.3, 0.08, 0.04, 0, y, 0.37); Q.cyl(C.iron, 0.09, 0.09, 0.04, 9, 0.45, 0.95, 0.38, [PI / 2, 0, 0]);
  cloth(Q, [-0.72, 1.86, 0.4], [0.72, 1.86, 0.4], 0.62, v ? '#a8503c' : '#4a6a9c', 0.05, { cols: v ? ['#a8503c', '#e8d8b0'] : ['#4a6a9c', '#dfe8f2'] });
  gable(K, { x: -1.9, z: zf + 0.55, a: 1.55, b: 1.25, y0: y0 + 1.98, rise: 0.8, tex: 'thatch', row: 2, per: 3.2, color: S.thatchD, color2: S.thatch, thick: 0.2, sag: 0, under: S.wood, rake: shade(S.thatchD, -0.1), edge: shade(S.thatchD, -0.08) });
  for (const x of [0.5, 2.5]) { P.box(S.woodD, 1.34, 0.84, 0.3, x, y0 + 1.62, zf + 0.12); K.Wn.box(1.1, 0.6, 0.04, C.paper, P.o(x, y0 + 1.62, zf + 0.28)); for (const q of [-0.28, 0, 0.28]) P.det(S.woodD, 0.045, 0.6, 0.03, x + q, y0 + 1.62, zf + 0.31); P.box('#d8dce0', 1.44, 0.09, 0.42, x, y0 + 1.16, zf + 0.16); }
  const R = new Part(K, W / 2 + 0.05, 0, zc, PI / 2); R.box(S.woodD, 1.2, 0.8, 0.2, 0, y0 + 1.62, 0.06); K.Wn.box(0.96, 0.56, 0.04, C.paper, R.o(0, y0 + 1.62, 0.18));
  // 처마가 깊고 가파른 지붕
  const roof = { tex: 'thatch', a: 4.6, b: 3.5, z: zc + 0.1, y0: y0 + h - 0.02, rise: 2.9, round: 4.6, prof: 0.84, sx: 10, sz: 8, thick: 0.46, color: S.thatchD, color2: S.thatch, edge: shade(S.thatchD, -0.05), under: S.wood };
  addRoof(K, roof); snowOn(K, roof, 0.1);
  // 통나무 속을 파낸 굴뚝
  P.tube('#7a5a44', [3.95, 0, zc - 1.2], [3.95, 4.8, zc - 1.2], 0.36, 0.28, 9); for (const y of [1.0, 2.6, 4.0]) P.cyl(C.rope, 0.33 - y * 0.012, 0.34 - y * 0.012, 0.12, 9, 3.95, y, zc - 1.2); P.cyl(C.ink, 0.2, 0.2, 0.03, 9, 3.95, 4.82, zc - 1.2); for (const s of [1, -1]) P.box(S.woodD, 0.05, 0.4, 0.05, 3.95 + s * 0.2, 5.0, zc - 1.2); P.box(S.woodD, 0.7, 0.07, 0.7, 3.95, 5.24, zc - 1.2); chimneySmoke(P, 3.95, 5.35, zc - 1.2);
  firewood(P, 3.0, 0.95, 0.5, 1.5, y0, zf + 0.6, v + 9);
  strung(P, 0.1, y0 + h - 0.34, zf + 1.05, 6, 0.3, ['#c0462e', '#f4c23a'], 0.13, 0.28);
  // 고드름
  const I = (K.Ic ||= new Builder());
  for (let i = 0; i < 26; i++) { const k = rnd(i, v + 20), s = i % 2 ? 1 : -1, x = -4.1 + (Math.floor(i / 2) / 12) * 8.2, z = roof.z + s * (3.4 - Math.max(0, Math.abs(x) - 3.2) * 0.5), l = 0.22 + k * 0.55; I.cone(0.05 + k * 0.03, l, 5, '#cfeaff', { pos: [x, y0 + h - 0.44 - l / 2, z], rot: [PI, 0, 0], color2: '#ffffff' }); }
}
// 움: 땅을 파고 짚을 이은 저장고
function cellar(K) {
  const S = PAL.snow, P = new Part(K);
  K.B.lathe([[2.15, 0], [2.0, 0.35], [1.3, 1.25], [0.55, 2.0], [0.12, 2.35], [0.001, 2.4]], 14, S.thatchD, { color2: S.thatch });
  for (let i = 0; i < 26; i++) { const a = (i / 26) * 2 * PI; for (const [r0, y0, r1, y1] of [[2.12, 0.16, 1.42, 1.2], [1.4, 1.2, 0.5, 2.1]]) P.det(i % 3 ? '#cdae74' : '#9c7f4c', 0.07, Math.hypot(r0 - r1, y1 - y0), 0.05, Math.sin(a) * ((r0 + r1) / 2 + 0.05), (y0 + y1) / 2, Math.cos(a) * ((r0 + r1) / 2 + 0.05), [-Math.atan2(r0 - r1, y1 - y0) , a, 0]); }
  for (const [y, r] of [[0.75, 1.72], [1.55, 0.98]]) P.cyl(C.rope, r, r + 0.03, 0.08, 14, 0, y, 0);
  const F = new Part(K, 0, 0, 1.75); for (const s of [1, -1]) F.wall(S.stone, 2, 0.36, 1.35, 0.9, s * 0.7, 0, 0); F.box(S.woodD, 1.8, 0.2, 1.0, 0, 1.42, 0).tbox('#8a6248', BAND.board, 1.8, 1.06, 1.3, 0.1, 0, 0.66, 0.24, null, { faces: 'all' }).cyl(C.iron, 0.08, 0.08, 0.04, 8, 0.3, 0.7, 0.32, [PI / 2, 0, 0]);
  P.jar('#5c4a44', 0.32, 1.7, 0, 1.5).jar('#6f564a', 0.25, 2.1, 0, 1.0);
}
function sled(P) {
  const S = PAL.snow;
  for (const s of [1, -1]) { P.tube(S.woodD, [s * 0.5, 0.1, -1.4], [s * 0.5, 0.1, 1.0], 0.07, 0.07, 6).tube(S.woodD, [s * 0.5, 0.1, 1.0], [s * 0.42, 0.6, 1.6], 0.07, 0.05, 6); for (const z of [-1.0, 0, 0.8]) P.box(S.wood, 0.08, 0.32, 0.08, s * 0.5, 0.26, z); }
  planks(P, '#a07c5c', 1.2, 0.08, 2.4, 0, 0.44, -0.2, 6); P.tube(S.wood, [-0.42, 0.6, 1.6], [0.42, 0.6, 1.6], 0.05, 0.05, 6);
  for (const [x, y, z, r, c] of [[-0.25, 0.72, -0.8, 0.32, '#d8c094'], [0.3, 0.7, -0.6, 0.29, '#c4a878'], [0, 0.72, 0.2, 0.34, '#8f6a4c']]) P.orb(c, r, x, y, z, [1, 0.8, 1.15], 9, 6, { color2: shade(c, 0.1) }); P.det(C.rope, 1.24, 0.05, 0.05, 0, 0.98, -0.7).det(C.rope, 1.24, 0.05, 0.05, 0, 0.98, 0.2);
}
// 털가죽 말리는 틀
function furrack(P) {
  const S = PAL.snow;
  for (const x of [-1.45, 0, 1.45]) P.tube(S.wood, [x, 0, 0], [x, 2.3, 0], 0.06, 0.05, 6); P.tube(S.wood, [-1.6, 2.24, 0], [1.6, 2.24, 0], 0.05, 0.05, 6);
  for (const [x, c, c2] of [[-0.74, '#8a6a4e', '#d8c4a4'], [0.74, '#c9ced6', '#f2f4f6']]) { cloth(P, [x - 0.52, 2.14, 0.05], [x + 0.52, 2.14, 0.05], 1.55, c, 0.1, { cut: 0.3, cols: [c, c, c2, c] }); for (const s of [1, -1]) cloth(P, [x + s * 0.36 - 0.13, 0.86, 0.05], [x + s * 0.36 + 0.13, 0.86, 0.05], 0.42, c, 0.16); }
}
function woodshed(P, seed) {
  const S = PAL.snow;
  for (const x of [-1.75, 1.75]) for (const z of [0.5, -0.5]) P.box(S.woodD, 0.12, 1.9 - (z < 0 ? 0.25 : 0), 0.12, x, 0.92, z);
  P.box('#b99a68', 4.0, 0.14, 1.6, 0, 1.98, 0, [0.16, 0, 0]).box('#96794c', 4.06, 0.06, 1.66, 0, 1.88, 0, [0.16, 0, 0]);
  firewood(P, 3.3, 1.55, 0.8, 0, 0.06, 0, seed + 2, 0.13);
}
function snowman(P) {
  const I = (P.K.Ic ||= new Builder()), o = (r, y, x = 0, z = 0) => I.orb(r, '#dfeaf6', { pos: P.p(x, y, z), scale: [1, 0.92, 1], color2: '#ffffff' }, 12, 8);
  o(0.56, 0.46); o(0.4, 1.2);
  for (const s of [1, -1]) { I.orb(0.05, '#2a2a30', { pos: P.p(s * 0.14, 1.3, 0.36) }, 6, 5); I.tube(P.p(s * 0.45, 0.75, 0), P.p(s * 0.95, 1.05, 0.1), 0.03, 0.02, 5, '#6e4e38'); }
  I.cone(0.05, 0.3, 6, '#e8842e', { pos: P.p(0, 1.2, 0.5), rot: [PI / 2, P.yaw, 0], order: 'YXZ' }); I.cyl(0.36, 0.36, 0.1, 10, '#c4483c', { pos: P.p(0, 0.88, 0) }); I.box(0.14, 0.42, 0.06, '#c4483c', P.o(0.2, 0.7, 0.42, [0.2, 0, 0.1]));
  I.cyl(0.42, 0.42, 0.04, 12, '#3a3438', { pos: P.p(0, 1.52, 0) }); I.cyl(0.2, 0.23, 0.3, 10, '#3a3438', { pos: P.p(0, 1.68, 0) });
}

// ------------------------------------------------------------------ 어느 마을에나: 담, 밭, 알림판
// 싸리 울타리
function fence(P, seed, L = 4) {
  const n = Math.max(3, Math.round(L / 0.2)), cs = ['#a87c4e', '#8e663e', '#bf9462'];
  for (let i = 0; i < n; i++) { const k = rnd(i, seed + 3), x = -L / 2 + (i + 0.5) * (L / n), h = 1.05 + k * 0.32; P[i % 3 ? 'det' : 'box'](cs[Math.floor(k * 2.99)], 0.075, h, 0.06, x, h / 2, (i % 2 ? 1 : -1) * 0.035, [0, 0, (k - 0.5) * 0.14]); }
  for (const y of [0.35, 0.85]) P.box('#7c5838', L, 0.07, 0.13, 0, y, 0);
  for (let i = 0, m = Math.max(1, Math.round(L / 2.2)); i <= m; i++) P.cyl('#7c5838', 0.07, 0.08, 1.4, 6, -L / 2 + (L * i) / m, 0.7, 0);
}
// 담: 흙돌담에 이엉(thatch), 기와(tile), 검은 돌(sea), 눈 덮인 돌(snow)
function stonewall(P, seed, L = 5, st = 'thatch') {
  const S = { thatch: [C.stone, 0.95], tile: ['#cbbf9f', 1.0], sea: [PAL.sea.stone, 1.05], snow: [PAL.snow.stone, 1.05] }[st] || [C.stone, 0.95], h = S[1];
  P.wall(S[0], 3.4, L, h, 0.5, 0, -0.1, 0);
  if (st === 'sea' || st === 'snow') { for (let i = 0, n = Math.round(L / 0.46); i < n; i++) P.rock(0.27 + rnd(i, seed) * 0.05, -L / 2 + (i + 0.5) * (L / n), h - 0.08, (rnd(i, seed + 1) - 0.5) * 0.1, [1.1, 0.62, 0.95], 120 + i + seed, st === 'sea' ? '#6d727c' : '#9aa3ae', st === 'sea' ? '#a5aab0' : '#dde2e6', 0); return; }
  const tile = st === 'tile';
  if (tile) { P.box('#f1e4c6', L, 0.3, 0.42, 0, h + 0.02, 0); h; }
  const y = tile ? h + 0.2 : h - 0.06, c = tile ? C.tile : C.thatchD;
  for (const s of [1, -1]) P.tbox(tile ? c : shade(c, 0.05), tile ? BAND.tile : BAND.thatch, tile ? 2.7 : 3.2, L + 0.1, 0.5, 0.09, 0, y + 0.05, s * 0.2, [s * -0.98, 0, 0], { vt: [0, 0.4] });
  if (tile) P.cyl(C.ridge, 0.08, 0.08, L + 0.1, 6, 0, y + 0.25, 0, [0, 0, PI / 2]); else P.cyl(shade(C.thatch, -0.02), 0.13, 0.13, L + 0.1, 7, 0, y + 0.2, 0, [0, 0, PI / 2]);
}
// 밭: 이랑 넷에 심은 것(배추, 무, 고추, 옥수수, 참외)
function field(P, seed, v = 0) {
  for (const z of [-1.5, -0.5, 0.5, 1.5]) P.K.B.orb(0.5, '#7a5a3c', { pos: P.p(0, 0, z), scale: [6.0, 0.4, 0.78], rot: [0, P.yaw, 0], color2: '#a37d54' }, 10, 4);
  const step = [0.62, 0.5, 0.62, 0.62, 0.95][v], n = Math.floor(5.4 / step);
  for (let r = 0; r < 4; r++) for (let i = 0; i < n; i++) {
    const k = rnd(i + r * 17, seed + 5), x = -2.7 + (i + 0.5) * step + (k - 0.5) * 0.1, z = -1.5 + r, D = P.K.D, a = k * 6;
    if (k < 0.05) continue;
    if (v === 0) { for (let q = 0; q < 5; q++) D.orb(0.17, q % 2 ? '#6fb04e' : '#8cc763', { pos: P.p(x + Math.sin(a + q * 1.26) * 0.12, 0.27, z + Math.cos(a + q * 1.26) * 0.12), scale: [0.95, 1, 0.45], rot: [0.45, P.yaw + a + q * 1.26, 0], order: 'YXZ', color2: '#cfe79a' }, 5, 3); D.orb(0.13, '#e4f0b4', { pos: P.p(x, 0.32, z), scale: [1, 1.05, 1] }, 5, 4); }
    else if (v === 1) { D.orb(0.085, '#f7f4ea', { pos: P.p(x, 0.21, z), scale: [1, 0.9, 1] }, 5, 4); for (let q = 0; q < 4; q++) P.det(q % 2 ? '#5f9e48' : '#7cba58', 0.07, 0.34, 0.02, x + Math.sin(a + q * 1.6) * 0.09, 0.4, z + Math.cos(a + q * 1.6) * 0.09, [0.4, a + q * 1.6, 0]); }
    else if (v === 2) { P.det('#4f8a3c', 0.035, 0.6, 0.035, x, 0.46, z); for (let q = 0; q < 4; q++) { const y = 0.45 + q * 0.12, b = a + q * 1.9; D.orb(0.11, q % 2 ? '#4f9a44' : '#6cb452', { pos: P.p(x + Math.sin(b) * 0.1, y, z + Math.cos(b) * 0.1), scale: [1, 0.5, 1] }, 5, 4); P.det(k > 0.35 ? '#e0382a' : '#7fb648', 0.035, 0.15, 0.035, x + Math.sin(b + 1) * 0.15, y - 0.06, z + Math.cos(b + 1) * 0.15); } }
    else if (v === 3) { P.det('#7fae4c', 0.05, 1.7, 0.05, x, 0.95, z); for (let q = 0; q < 5; q++) { const b = a + q * 2.5; P.det(q % 2 ? '#6fae48' : '#8cc65a', 0.08, 0.72, 0.02, x + Math.sin(b) * 0.2, 0.7 + q * 0.24, z + Math.cos(b) * 0.2, [0.9, b, 0]); } D.orb(0.07, '#f4cf4a', { pos: P.p(x + 0.09, 1.0, z), scale: [1, 2, 1] }, 5, 4); P.det('#e6c884', 0.03, 0.3, 0.03, x, 1.9, z); }
    else { for (let q = 0; q < 4; q++) D.orb(0.2, q % 2 ? '#5f9e48' : '#7cba58', { pos: P.p(x + Math.sin(a + q * 1.6) * 0.3, 0.2, z + Math.cos(a + q * 1.6) * 0.26), scale: [1, 0.25, 1] }, 5, 3); D.orb(0.15, '#f6cf3c', { pos: P.p(x, 0.24, z), scale: [1, 0.9, 1.3], color2: '#fff0a0' }, 8, 6); }
  }
}
// 멍석에 널어 말리는 고추(0)·콩깍지(1)·해초(2)
function mat(P, seed, v = 0) {
  P.box('#d9b56e', 2.4, 0.05, 1.6, 0, 0.05, 0); for (const s of [1, -1]) P.det('#b98f4c', 2.44, 0.07, 0.07, 0, 0.055, s * 0.8).det('#b98f4c', 0.07, 0.07, 1.64, s * 1.2, 0.055, 0);
  for (let i = 0; i < 70; i++) { const a = rnd(i, seed) * 6, x = (rnd(i, seed + 1) - 0.5) * 2.1, z = (rnd(i, seed + 2) - 0.5) * 1.35; P.det(v === 2 ? ['#3f6a4a', '#5a7f4c', '#2f5a4a'][i % 3] : v ? ['#d8c04a', '#b89a3a', '#e8d880'][i % 3] : ['#e0382a', '#c42a22', '#f0603a'][i % 3], 0.05, 0.045, v === 2 ? 0.3 : 0.19, x, 0.1 + (i % 4) * 0.015, z, [0, a, 0]); }
}
function woodstack(P, seed) { firewood(P, 2.3, 1.1, 0.7, 0, 0.02, 0, seed); for (const s of [1, -1]) P.box('#6c452b', 0.1, 1.35, 0.1, s * 1.2, 0.67, 0); }
// 알림판
function board(P) {
  for (const s of [1, -1]) P.box(C.woodD, 0.14, 2.3, 0.14, s * 1.05, 1.15, 0);
  P.tbox(C.woodL, BAND.board, 3, 2.1, 1.15, 0.08, 0, 1.35, 0, null, { faces: 'all' });
  for (const [x, y, w, h, r, c] of [[-0.62, 1.45, 0.52, 0.68, 0.04, '#fbf4de'], [0.02, 1.36, 0.46, 0.6, -0.05, '#f4e6c0'], [0.62, 1.5, 0.48, 0.5, 0.03, '#fbf4de'], [0.6, 1.0, 0.5, 0.3, -0.03, '#f0d8d0']]) { P.det(c, w, h, 0.02, x, y, 0.055, [0, 0, r]); for (let i = 0; i < 3; i++) P.det('#5c5048', w * (0.7 - i * 0.12), 0.03, 0.012, x, y + h * 0.26 - i * h * 0.22, 0.07, [0, 0, r]); }
  P.K.D.orb(0.05, '#d8402e', { pos: P.p(-0.44, 1.2, 0.07), scale: [1, 1, 0.3] }, 6, 4);
  P.box('#8f7457', 2.7, 0.07, 0.62, 0, 2.42, 0.22, [0.5, 0, 0]).box('#7c6248', 2.7, 0.07, 0.62, 0, 2.42, -0.22, [-0.5, 0, 0]);
}
// 연자방아
function mill(K) {
  const P = new Part(K);
  drum(P, C.stone, 1.75, 1.7, 0.62, 0, 16, 2.6); P.cyl('#d6d2c4', 1.72, 1.72, 0.1, 18, 0, 0.64, 0).cyl('#e8c670', 1.5, 1.5, 0.03, 18, 0, 0.705, 0);
  P.cyl(C.wood, 0.13, 0.15, 1.9, 8, 0, 1.4, 0); P.cyl('#a9a69a', 0.72, 0.72, 0.5, 16, 0.85, 1.4, 0, [0, 0, PI / 2]).cyl('#d2d0c4', 0.52, 0.52, 0.54, 16, 0.85, 1.4, 0, [0, 0, PI / 2]);
  P.tube(C.woodL, [-0.3, 1.4, 0], [2.6, 1.4, 0], 0.07, 0.06, 7).tube(C.woodL, [2.5, 1.4, -0.7], [2.5, 1.4, 0.7], 0.05, 0.05, 6).tube(C.woodL, [0, 2.2, 0], [1.9, 1.42, 0], 0.045, 0.045, 5);
  for (const [x, z, r] of [[-1.9, 1.3, 0.34], [-1.4, 1.75, 0.3]]) P.orb('#d8c094', r, x, r * 0.8, z, [1, 0.95, 1], 9, 6, { color2: '#efe0ba' }); P.cyl('#caa05c', 0.42, 0.3, 0.16, 10, 1.5, 0.08, 1.75).cyl('#f4e6b0', 0.36, 0.36, 0.03, 10, 1.5, 0.16, 1.75);
}
// 산신당: 길가의 작고 오래된 당집. 앞이 트여 안벽의 범 그림이 보인다(그림은 sangun/shrine.js 가 따로 붙인다)
function sansindang(K) {
  const P = new Part(K), Lm = K.Lm, W = 2.6, D = 1.7, y0 = 0.42, h = 1.95, zc = -0.3, zf = zc + D / 2, zb = zc - D / 2, red = '#a8463a', teal = '#3f7d78';
  P.tbox('#8d8a7e', BAND.stone, 3.2, 3.6, 0.22, 2.7, 0, 0.11, -0.05, null, { vt: [0, 0.5] }).tbox('#a8a496', BAND.stone, 3.2, 3.1, 0.22, 2.2, 0, 0.31, zc, null, { vt: [0.5, 1] });
  P.rock(0.42, 0.45, 0.06, 1.42, [1.2, 0.42, 0.7], 3, '#8d8a7e', '#b4b0a2', 0).rock(0.36, -0.4, 0.05, 1.5, [1.2, 0.4, 0.7], 5, '#97948a', '#b9b5a6', 0);
  planks(P, C.woodL, W - 0.06, 0.07, D - 0.06, 0, y0 + 0.03, zc, 5);
  // 뒷벽과 옆벽: 흙벽 아래 널을 둘렀다
  P.wall('#e6d6b4', 2.4, W - 0.1, h, 0.12, 0, y0, zb); planks(P, C.wood, W - 0.1, 0.06, 0.5, 0, y0 + 0.26, zb + 0.05, 1);
  for (const s of [1, -1]) { P.wall('#dcc9a4', 2.4, 0.1, h, D - 0.1, s * (W / 2 - 0.02), y0, zc); P.box(C.woodD, 0.13, 0.42, D - 0.06, s * (W / 2 - 0.02), y0 + 0.21, zc); for (const z of [zf, zb]) { P.cyl(red, 0.1, 0.115, h, 9, s * (W / 2), y0 + h / 2, z); P.cyl('#8d8a7e', 0.17, 0.2, 0.12, 9, s * (W / 2), y0 + 0.04, z); } P.box(teal, 0.16, 0.18, D + 0.3, s * (W / 2), y0 + h, zc); }
  for (const z of [zf, zb]) { P.box(red, W + 0.36, 0.17, 0.16, 0, y0 + h - 0.05, z); P.det('#e3a24a', W + 0.38, 0.04, 0.17, 0, y0 + h - 0.05, z); }
  for (let i = 0; i < 5; i++) P.det(['#d9695a', '#e3a24a', '#4f8a86', '#e3a24a', '#d9695a'][i], 0.3, 0.1, 0.18, (i - 2) * 0.52, y0 + h - 0.05, zf + 0.01);
  plaque(P, '산신당', 0, y0 + h - 0.01, zf + 0.16, 0.86, 0.3, '#3a2c28', '#f2e2ba', 0.12);
  // 그림의 틀
  P.box('#5a3a2c', 1.36, 1.46, 0.05, 0, y0 + 1.12, zb + 0.09); for (const s of [1, -1]) P.det('#c99a4e', 1.4, 0.05, 0.07, 0, y0 + 1.12 + s * 0.72, zb + 0.1);
  // 제단: 떡과 과일, 향로와 촛불, 정화수
  planks(P, '#8a4a38', 1.5, 0.07, 0.42, 0, y0 + 0.42, zb + 0.42, 2); for (const s of [1, -1]) P.box('#6e3a2e', 0.08, 0.38, 0.34, s * 0.62, y0 + 0.22, zb + 0.42);
  P.cyl('#e8ecea', 0.1, 0.06, 0.08, 10, -0.12, y0 + 0.5, zb + 0.48).cyl('#a8d4e0', 0.085, 0.085, 0.012, 10, -0.12, y0 + 0.535, zb + 0.48).cyl('#a08e58', 0.08, 0.055, 0.1, 9, 0.12, y0 + 0.51, zb + 0.46);
  for (const [x, c] of [[-0.42, '#f4efe2'], [0.42, '#e8662a']]) { P.cyl('#7a4a34', 0.14, 0.1, 0.07, 10, x, y0 + 0.49, zb + 0.44); for (let i = 0; i < 4; i++) K.D.orb(0.055, c, { pos: P.p(x + (i < 3 ? Math.sin(i * 2.1) * 0.062 : 0), y0 + (i < 3 ? 0.56 : 0.64), zb + 0.44 + (i < 3 ? Math.cos(i * 2.1) * 0.062 : 0)) }, 8, 6); }
  for (const s of [1, -1]) { P.cyl('#fbf6ea', 0.028, 0.032, 0.2, 7, s * 0.64, y0 + 0.55, zb + 0.44); Lm.cone(0.032, 0.1, 6, '#ffb23a', { pos: [s * 0.64, y0 + 0.7, zb + 0.44], color2: '#fff0a0' }); }
  // 처마 밑의 오색 천
  P.tube('#d8c79a', [-W / 2 - 0.1, y0 + h - 0.2, zf + 0.12], [W / 2 + 0.1, y0 + h - 0.2, zf + 0.12], 0.02, 0.02, 5);
  for (const [i, x] of [-1.14, -0.98, -0.82, 0.82, 0.98, 1.14].entries()) cloth(P, [x - 0.05, y0 + h - 0.2, zf + 0.13], [x + 0.05, y0 + h - 0.2, zf + 0.13], 0.5 + (i % 3) * 0.1, ['#d2473a', '#f4c04a', '#3a6ad0', '#f7f0de', '#3f9a78', '#d2473a'][i], 0.03, { nx: 2, ny: 4 });
  addRoof(K, { a: 2.0, b: 1.55, y0: y0 + h + 0.16, rise: 0.82, lift: 0.24, sx: 7, sz: 6, z: zc, color: C.tile, color2: C.tileL, edge: C.tileL, under: C.woodL, ridge: C.ridge });
  // 곁에 쌓인 돌무더기와 이끼
  for (let i = 0; i < 9; i++) P.rock(0.24 - (i > 5 ? 0.06 : 0), 2.1 + Math.sin(i * 2.4) * (i > 5 ? 0.12 : 0.34), 0.14 + (i > 5 ? 0.24 : 0) + (i > 7 ? 0.18 : 0), 0.5 + Math.cos(i * 2.4) * (i > 5 ? 0.12 : 0.32), [1.1, 0.72, 1], 20 + i, '#87857a', '#b3b0a2', i);
}
// 원두막
function hut(K) {
  const P = new Part(K);
  for (const x of [1.25, -1.25]) for (const z of [1.1, -1.1]) P.tube(C.wood, [x, 0, z], [x, 3.5, z], 0.09, 0.075, 7);
  planks(P, C.woodL, 2.9, 0.1, 2.6, 0, 1.5, 0, 6); for (const s of [1, -1]) P.log(C.wood, 0.08, 3.0, 0, 1.4, s * 1.1, 0, 6);
  for (const [a, b] of [[[-1.25, 2.0, -1.1], [1.25, 2.0, -1.1]], [[-1.25, 2.0, -1.1], [-1.25, 2.0, 1.1]], [[1.25, 2.0, -1.1], [1.25, 2.0, 1.1]]]) P.tube(C.woodL, a, b, 0.045, 0.045, 5);
  addRoof(K, { tex: 'thatch', a: 2.0, b: 1.8, y0: 3.35, rise: 1.1, round: 3.2, sx: 7, sz: 7, thick: 0.3, color: C.thatchD, color2: C.thatch, edge: shade(C.thatchD, -0.04), under: C.woodL });
  for (const x of [-0.24, 0.24]) P.tube(C.woodL, [x, 0, 2.0], [x, 1.75, 1.25], 0.045, 0.045, 5); for (let i = 0; i < 4; i++) P.det(C.wood, 0.5, 0.06, 0.06, 0, 0.3 + i * 0.36, 1.88 - i * 0.155);
  P.orb('#3f8a48', 0.24, 0.7, 1.78, 0.3, null, 10, 8, { color2: '#7cc060' }).orb('#f6cf3c', 0.15, 0.25, 1.7, 0.6, [1, 0.9, 1.3], 8, 6); P.orb('#e0b86a', 0.3, -0.7, 1.62, 0.2, [1, 0.25, 0.8], 9, 5);
  for (let i = 0; i < 5; i++) P.K.D.orb(0.2, i % 2 ? '#3f8a48' : '#f6cf3c', { pos: P.p(-0.9 + i * 0.42, 0.16, 0.2 + (i % 2) * 0.4), scale: [1, 0.86, 1] }, 8, 6);
}
// 마을마다 다른 좌판: field 푸성귀, sea 어물, mt 약초와 옥돌, snow 털옷과 화로. cloth: 네모 천막 대신 드리운 천
export const GOODS = {
  field: { c: ['#6a9a4a', '#f4ecd2'], f: '#8a5a34' }, silk: { c: ['#8e4a86', '#f6e6c8'], f: '#33539e' }, trade: { c: ['#c8483c', '#f6ecd8'], f: '#5a4632' },
  sea: { c: ['#3f7f9e', '#f1f3ee'], f: '#6e7a80' }, mt: { c: ['#8a5a3a', '#d8b07a'], f: '#5a3a26' }, snow: { c: ['#a8503c', '#f0e2c6'], f: '#4a4a62' },
};
export const WARES = {};        // 늦은 마을의 좌판(latetown.js)
function stand(K, st = 'field') {
  const P = new Part(K), S = GOODS[st] || GOODS.field, w = st === 'mt' ? PAL.mt.logD : st === 'sea' ? PAL.sea.wood : C.wood, B = K.B, D = K.D;
  for (const x of [-2.3, 2.3]) { P.tube(w, [x, 0, 1.25], [x, 2.25, 1.25], 0.075, 0.06, 7).tube(w, [x, 0, -1.25], [x, 3.0, -1.25], 0.075, 0.06, 7).tube(w, [x, 2.98, -1.25], [x, 2.24, 1.25], 0.055, 0.055, 6); }
  P.tube(w, [-2.4, 2.25, 1.25], [2.4, 2.25, 1.25], 0.055, 0.055, 6).tube(w, [-2.4, 2.98, -1.25], [2.4, 2.98, -1.25], 0.055, 0.055, 6);
  // 줄무늬 천막: 살짝 처진 천과 앞에 드리운 자락
  const n = 7;
  for (let i = 0; i < n; i++) {
    const x0 = -2.5 + (i * 5) / n, x1 = x0 + 5 / n, c = S.c[i % 2];
    for (const f of [0, 1]) sheet(B, (u, v) => { const x = x0 + (x1 - x0) * u, z = -1.38 + v * 2.95; return [x, 3.07 - v * 0.86 - Math.sin(v * PI) * 0.16 - Math.sin(((x + 2.5) / 5) * PI) * 0.05 - f * 0.05, z]; }, 1, 5, f ? shade(c, -0.18) : (u, v) => mix(c, shade(c, -0.08), Math.sin(v * PI)), () => [0.5, 0.12], !f);
    cloth(P, [x0, 2.21, 1.57], [x1, 2.21, 1.57], 0.36, c, 0.05, { cut: 0.14, nx: 2, ny: 2 });
  }
  planks(P, C.woodL, 4.2, 0.09, 1.3, 0, 0.92, 0.35, 4); for (const x of [-2, 2]) for (const z of [-0.2, 0.9]) P.box(w, 0.1, 0.9, 0.1, x, 0.45, z);
  cloth(P, [-2.05, 0.9, 1.02], [2.05, 0.9, 1.02], 0.62, S.f, 0.03, { nx: 8, cols: [S.f, S.f, S.f, S.c[1]] });
  planks(P, C.woodL, 4.4, 0.07, 0.45, 0, 1.6, -1.05, 1); P.tbox(w, BAND.board, 3, 4.5, 1.1, 0.07, 0, 0.62, -1.25, null, { faces: 'all' });
  paperLamp(P, 2.0, 1.78, 1.12, '#ffd27a', '#ffb24a', 0.12);
  const basket = (x, z, c, n = 6, r = 0.13, y = 0.97) => { P.cyl('#d2a662', 0.36, 0.27, 0.2, 10, x, y + 0.1, z).cyl('#a87c40', 0.37, 0.37, 0.05, 10, x, y + 0.19, z); for (let i = 0; i < n; i++) { const a = i * 2.4, q = i ? 0.19 : 0; D.orb(r, Array.isArray(c) ? c[i % c.length] : c, { pos: P.p(x + Math.sin(a) * q, y + 0.24 + (i % 3) * 0.04, z + Math.cos(a) * q) }, 7, 5); } };
  const x4 = [-1.62, -0.66, 0.3, 1.24];
  if (WARES[st]) WARES[st](P);
  else if (st === 'field') {
    basket(x4[0], 0.4, ['#8cc763', '#a8d878'], 5, 0.16); basket(x4[1], 0.42, '#e8503a'); basket(x4[2], 0.4, '#f6ac36');
    for (let i = 0; i < 5; i++) { D.orb(0.09, '#f7f4ea', { pos: P.p(1.0 + i * 0.17, 1.04, 0.35), scale: [1, 1, 3], rot: [0, 0.1, 0] }, 7, 5); P.det('#5f9e48', 0.12, 0.05, 0.34, 1.0 + i * 0.17, 1.06, -0.05); }
    strung(P, -1.7, 1.95, -1.05, 8, 0.24, ['#f3efe2', '#e4d8c0'], 0.13, 0.17); for (const [x, c] of [[0.9, '#d8c094'], [1.5, '#c9ae7e']]) P.orb(c, 0.25, x, 1.84, -1.05, [1, 0.9, 0.8], 8, 6);
    P.orb('#e8862e', 0.36, -2.0, 0.3, 1.7, [1, 0.76, 1], 10, 7, { color2: '#f6b04a' }).orb('#e8862e', 0.28, -1.4, 0.23, 1.78, [1, 0.76, 1], 10, 7).cyl('#5f7a34', 0.04, 0.05, 0.14, 6, -2.0, 0.62, 1.7);
  } else if (st === 'silk') {
    for (const [i, c] of ['#8e48a0', '#2f9a7c', '#e0b440', '#d2473a', '#3a6ad0', '#f2a8b8', '#f7f0de'].entries()) P.cyl(c, 0.11, 0.11, 0.95, 8, -1.8 + i * 0.27, 1.08 + (i % 2) * 0.02, 0.35, [PI / 2, 0.1, 0]);
    for (const [i, c] of ['#e8788e', '#33539e', '#f4c04a', '#3f9a78'].entries()) cloth(P, [-1.9 + i * 0.98, 2.62, -1.12], [-1.15 + i * 0.98, 2.62, -1.12], 0.95, c, 0.03, { nx: 3 });
    P.cyl('#d2a662', 0.3, 0.26, 0.14, 10, 0.6, 1.04, 0.5); for (let i = 0; i < 6; i++) D.cyl(0.05, 0.05, 0.12, 6, DYE[i], { pos: P.p(0.6 + Math.sin(i) * 0.16, 1.14, 0.5 + Math.cos(i) * 0.16) });
    P.orb('#d8483c', 0.16, 1.2, 1.1, 0.4, [1, 0.7, 1], 9, 6).box(C.woodD, 0.5, 0.3, 0.36, 1.75, 1.12, 0.3).det(C.gold, 0.46, 0.04, 0.38, 1.75, 1.18, 0.3);
  } else if (st === 'trade') {
    for (const [x, y, z, s] of [[-1.7, 1.2, 0.3, 0.46], [-1.1, 1.17, 0.4, 0.4], [-1.45, 1.6, 0.3, 0.34]]) P.tbox('#b58e5c', BAND.wood, 1.6, s, s, s, x, y, z, [0, x, 0], { faces: 'all' });
    basket(-0.3, 0.4, ['#7a4a30', '#94603c'], 6, 0.12); basket(0.55, 0.42, ['#f6f2e6'], 6, 0.11); for (const [x, c] of [[1.2, '#e8ecea'], [1.5, '#9ac4c0'], [1.8, '#e8ecea']]) P.cyl(c, 0.1, 0.07, 0.1, 9, x, 1.02, 0.4).orb(c, 0.12, x, 1.72, -1.05, [1, 1.3, 1], 8, 6);
    P.orb('#d8c094', 0.4, -1.9, 0.32, 1.75, [1, 0.8, 0.9], 9, 6, { color2: '#efe0ba' }).orb('#c9ae7e', 0.36, -1.15, 0.3, 1.75, [1, 0.8, 0.9], 9, 6);
    for (const x of [-1.4, -0.7, 0]) P.jar('#6a4432', 0.16, x, 1.64, -1.05); P.tube(C.woodD, [0.1, 1.0, 0.7], [0.1, 1.7, 0.7], 0.03, 0.025, 5).det(C.woodD, 0.7, 0.03, 0.03, 0.1, 1.68, 0.7); for (const s of [1, -1]) P.cyl(C.gold, 0.14, 0.08, 0.05, 9, 0.1 + s * 0.32, 1.42, 0.7);
  } else if (st === 'sea') {
    for (let r = 0; r < 2; r++) for (let i = 0; i < 8; i++) { const c = ['#8fb0c8', '#d87a6a', '#9fb4a8'][Math.floor(i / 3)]; D.orb(0.1, c, { pos: P.p(-1.8 + i * 0.3, 1.02, 0.12 + r * 0.46), scale: [0.8, 0.5, 2.1], rot: [0, 0.15, 0], color2: '#f0f2ee' }, 7, 5); P.det(shade(c, -0.1), 0.15, 0.02, 0.12, -1.8 + i * 0.3 + 0.035, 1.02, -0.13 + r * 0.46); }
    basket(0.9, 0.4, ['#e8e0d0', '#c9b8a4'], 7, 0.1); basket(1.7, 0.4, ['#c4523a', '#d8683e'], 6, 0.13); for (let i = 0; i < 9; i++) fish(P, -1.9 + i * 0.32, 2.5, -1.1, 0.95, i % 2 ? '#c98a6e' : '#8fa3b4', 0.3);
    for (const x of [-1.6, -0.8]) P.cyl('#7f6448', 0.36, 0.3, 0.42, 10, x, 0.21, 1.75).cyl('#6fb2c8', 0.32, 0.32, 0.03, 10, x, 0.4, 1.75); D.orb(0.1, '#e07a5a', { pos: P.p(-1.6, 0.44, 1.75), scale: [1, 0.5, 2] }, 7, 5);
  } else if (st === 'mt') {
    basket(x4[0], 0.4, ['#8a5a3a', '#a87248'], 6, 0.12); basket(x4[1], 0.4, ['#7a9a4a', '#5f8a3c'], 6, 0.13);
    for (let i = 0; i < 8; i++) P.rock(0.14 + rnd(i) * 0.05, 0.1 + (i % 4) * 0.27, 1.05, 0.2 + Math.floor(i / 4) * 0.4, [1, 0.8, 1], 10 + i, i % 2 ? '#2f8a6c' : '#5a6a9c', i % 2 ? '#b8f4d8' : '#c8d4ff', 0);
    for (let i = 0; i < 5; i++) { D.orb(0.055, '#e8c890', { pos: P.p(1.35 + i * 0.16, 1.02, 0.35), scale: [1, 1, 2.6] }, 6, 5); P.det('#d8b47c', 0.02, 0.02, 0.3, 1.35 + i * 0.16, 1.0, 0.68, [0, 0.3 * (i - 2), 0]); }
    strung(P, -1.9, 2.36, -1.1, 6, 0.3, ['#7a9a4a', '#a8a45a'], 0.2, 0.42); for (const x of [0.6, 1.4]) P.orb('#8a6a4e', 0.42, x, 2.3, -1.16, [0.9, 1.1, 0.14], 9, 6, { color2: '#c4a684' });
  } else {
    basket(x4[0], 0.4, ['#e8a86a', '#f0c088'], 6, 0.13); for (const [i, c] of ['#8a6a4e', '#d8d2c6', '#5c4a42'].entries()) { P.orb(c, 0.28, -0.6 + i * 0.6, 1.12, 0.35, [1, 0.62, 0.9], 9, 6, { color2: shade(c, 0.14) }); }
    for (const [i, c] of ['#a8503c', '#4a6a9c', '#d8b04a', '#f0e8dc'].entries()) cloth(P, [-1.9 + i * 0.98, 2.6, -1.12], [-1.1 + i * 0.98, 2.6, -1.12], 0.9, c, 0.02, { nx: 3 });
    P.cyl('#5a4a44', 0.32, 0.22, 0.32, 10, 1.55, 1.12, 0.35); K.Lm.orb(0.2, '#ff7a2a', { pos: P.p(1.55, 1.27, 0.35), scale: [1.1, 0.5, 1.1], color2: '#ffd24a' }, 8, 5);
    P.cyl('#5a4a44', 0.42, 0.3, 0.44, 10, -1.7, 0.22, 1.75); K.Lm.orb(0.28, '#ff7a2a', { pos: P.p(-1.7, 0.44, 1.75), scale: [1.1, 0.5, 1.1], color2: '#ffd24a' }, 8, 5);
  }
}

Object.assign(BUILD, {
  house_thatch: houseThatch, house_sea: houseSea, warehouse, lighthouse, crane, cabin: (K, v) => cabin(K, v), lodge: (K) => cabin(K, 0, true), tower, loggate, kiln, mine,
  house_snow: houseSnow, cellar, mill, hut, stand, sansindang,
});
// decorkit 에 보탤 것: (조각, 씨앗, 변형, 길이)
// 기와집과 대장간도 고을을 따라간다: 나루는 청록 기와와 검은 돌, 흰여울은 쪽빛 기와에 쌓인 눈, 산채는 너와 지붕
const tile0 = BUILD.house_tile, forge0 = BUILD.forge;
export const TILE = {
  sea: { tile: PAL.sea.tile, tileL: PAL.sea.tileL, ridge: '#eef0e6', wall: PAL.sea.lime, low: PAL.sea.stone, lowH: 1.0, post: PAL.sea.woodD, more: (P, zf, y) => { for (let i = 0; i < 9; i++) fish(P, 1.9 + i * 0.24, y - 0.5, zf + 1.06, 0.9, i % 2 ? '#8fa3b4' : '#b08a78', 0.3); } },
  snow: { tile: PAL.snow.tile, tileL: PAL.snow.tileL, ridge: '#f2f4f2', wall: PAL.snow.lime, low: PAL.snow.stone, lowH: 1.15, post: PAL.snow.woodD, more: (P, zf, y) => { snowOn(P.K, { a: 5.25, b: 3.75, y0: y + 0.02, rise: 2.3, prof: 1.35, lift: 0.62, sx: 10, sz: 6 }); firewood(P, 2.2, 1.2, 0.5, 2.7, 0.54, zf + 0.5, 12); } },
};
BUILD.house_tile = (K, v) => tile0(K, v, TILE[v]);
export const FROOF = {
  sea: (K, y0) => { const o = { tex: 'thatch', a: 4.3, b: 3.3, y0, rise: 1.7, round: 3.6, sx: 8, sz: 7, color: PAL.sea.thatchD, color2: PAL.sea.thatch, edge: shade(PAL.sea.thatchD, -0.05), under: C.woodL }; addRoof(K, o); netRoof(new Part(K), o); },
  mt: (K, y0) => { const S = PAL.mt, o = { a: 4.3, b: 3.3, y0: y0 - 0.1, rise: 2.1, color: S.shingle, color2: S.shingleL, under: S.logL, edge: S.logD, rake: S.logD, ridge: 'log', wall: S.logL, hw: 3.3, hd: 2.3, yw: y0 - 0.1 }; weigh(new Part(K), gable(K, o), o, [0.3, 0.66]); },
  snow: (K, y0) => { const o = { a: 4.25, b: 3.25, y0, rise: 2.1, prof: 1.2, lift: 0.3, sx: 8, sz: 6, color: PAL.snow.tile, color2: PAL.snow.tileL, edge: PAL.snow.tileL, under: C.wood, ridge: '#f2f4f2' }; addRoof(K, o); snowOn(K, o); },
};
BUILD.forge = (K, v) => forge0(K, v, FROOF[v]);

export const YARD = {
  fishrack: (P, s, v) => fishrack(P, v), netrack: (P) => netrack(P), dryboat: (P, s, v) => dryboat(P, v), crabpot: (P) => crabpot(P),
  palisade: (P, s, v, L) => palisade(P, s, L), minecart: (P) => minecart(P), logpile: (P, s) => logpile(P, s), sawhorse: (P) => sawhorse(P),
  sled: (P) => sled(P), furrack: (P) => furrack(P), woodshed: (P, s) => woodshed(P, s), snowman: (P) => snowman(P),
  fence: (P, s, v, L) => fence(P, s, L), stonewall: (P, s, v, L) => stonewall(P, s, L, v || 'thatch'), field: (P, s, v) => field(P, s, v || 0), mat: (P, s, v) => mat(P, s, v || 0), woodstack: (P, s) => woodstack(P, s), board: (P) => board(P),
};
export { snowOn, firewood, strung, fish, netRoof, weigh, put, drum, chimneySmoke, sheet };

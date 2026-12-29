// 모자와 쓰개: 갓·패랭이·전립·머리띠·삿갓·투구·두건, 그리고 머리에 두르는 천과 띠를 만드는 도구.
//   좌표는 머리 중심(hc) 기준, 길이는 머리 반지름 R 의 배수로 다룬다.
import * as THREE from 'three';
import { shade, mix } from './util.js';
import { shapeAt, weldNormals, D2R } from './skull.js';

const PI = Math.PI;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const _h = [0, 0, 0];

// 방위각 az(0 = 앞, + = 왼쪽), 고도 el 방향의 머리 표면 점 × k (머리 중심 기준)
export function headPt(ctx, az, el, k = 1) {
  const R = ctx.d.headR, ce = Math.cos(el);
  shapeAt(ctx.sk, Math.sin(az) * ce, Math.sin(el), Math.cos(az) * ce, _h);
  return [_h[0] * R * k, _h[1] * R * k, _h[2] * R * k];
}

// 덮개: 머리보다 살짝 큰 껍질을 이마선(cut)에서 잘라 낸다
//   cut(az) → 그 방위에서 머리카락이 끝나는 높이(단위 구의 y)
export function headCap(B, ctx, color, color2, cut, k = 1.075, off = [0, 0.006, -0.008]) {
  const R = ctx.d.headR;
  const g = new THREE.SphereGeometry(1, 26, 18);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const az = Math.atan2(x, z);
    const yc = cut(az);
    let kk = k;
    if (y < yc) {
      // 이마선 아래: 이마선 위로 모은다(바로 아래 한 줄은 두께 가장자리, 그 밑은 머리 속으로)
      const deep = yc - y > 0.2;
      const r = Math.sqrt(Math.max(0, 1 - yc * yc)), r0 = Math.hypot(x, z) || 1;
      x = (x / r0) * r; z = (z / r0) * r; y = yc;
      kk = deep ? 0.9 : k;
    }
    shapeAt(ctx.sk, x, y, z, _h);
    pos.setXYZ(i, _h[0] * R * kk + off[0], _h[1] * R * kk + off[1], _h[2] * R * kk + off[2]);
  }
  g.computeVertexNormals();
  weldNormals(g);
  B.add(g, color2 || color, { bone: 'head', pos: ctx.hc, color2: color2 ? color : null });
}

// 머릿수건: 이마에서 뒤통수까지 덮고 뒤에서 묶는다. low: 이마에 걸치는 높이
export function kerchief(B, ctx, color, low = 0.36, knot = true) {
  const R = ctx.d.headR, [x, y, z] = ctx.hc;
  headCap(B, ctx, shade(color, -0.04, 0.8), color, (az) => { const a = Math.abs(az) / PI; return lerp(low, -0.34, smooth((a - 0.22) / 0.5)); }, 1.17, [0, 0.006, -0.012]);
  if (!knot) return;
  B.orb(R * 0.17, color, { bone: 'head', pos: [x, y - R * 0.28, z - R * 1.12], scale: [1.3, 0.85, 0.75] }, 12, 8);
  for (const s of [1, -1]) B.sweep([{ p: [x + s * R * 0.1, y - R * 0.3, z - R * 1.14], rx: R * 0.06, rz: R * 0.03, col: color }, { p: [x + s * R * 0.3, y - R * 0.62, z - R * 1.22], rx: R * 0.13, rz: R * 0.025 }, { p: [x + s * R * 0.4, y - R * 1.0, z - R * 1.14], rx: R * 0.1, rz: R * 0.02 }], { seg: 8, bone: 'head', ref: [0, 0, -1], capEnd: 'flat' });
}
// 닮게 빚은 얼굴의 수염: 턱 밑에서 가는 가닥이 겹겹이 흘러내린다. at: 흔들리는 수염 본의 자리(긴 수염만)
// cut: 수염의 가지(없으면 온 턱을 덮은 것), k: 길이
const TUFTS = { goat: [[-60, 5, 7, 0.24, 0.028], [-66, 5, 8, 0.32, 0.03], [-72, 4, 7, 0.26, 0.028]], ring: [[-62, 7, 12, 0.18, 0.026], [-69, 7, 13, 0.2, 0.026]], bushy: [[-54, 12, 36, 0.3, 0.042], [-61, 13, 35, 0.46, 0.046], [-68, 11, 30, 0.44, 0.046], [-74, 7, 20, 0.36, 0.044]], long: [[-57, 9, 26, 0.75, 0.06], [-63, 10, 28, 1.15, 0.068], [-69, 8, 26, 1.05, 0.068]], sage: [[-61, 5, 6, 0.95, 0.03], [-66, 5, 7, 1.25, 0.032], [-71, 4, 6, 1.0, 0.03]] };
export function realBeard(B, ctx, bc, long, at, cut, k = 1) {
  const R = ctx.d.headR, hc = ctx.hc, r = ((n) => () => ((n = (n * 16807) % 2147483647) / 2147483647))(long ? 811 : 377), o = at ? hc.map((v, i) => v - at[i]) : hc;
  const rows = TUFTS[cut] || (long ? [[-50, 7, 26, 1.05, 0.085], [-57, 8, 34, 1.25, 0.085], [-64, 7, 34, 1.1, 0.08]] : [[-60, 9, 20, 0.2, 0.026], [-66, 11, 27, 0.26, 0.026], [-72, 9, 26, 0.24, 0.026]]);
  for (const [el, n, span, len, w] of rows) for (let i = 0; i < n; i++) {
    const u = (i / (n - 1)) * 2 - 1, a = (u * span + (r() - 0.5) * 5) * D2R, p = headPt(ctx, a, (el + (r() - 0.5) * 3) * D2R, 0.985), l = R * len * k * (1 - 0.42 * u * u) * (0.85 + r() * 0.3), x = p[0] * (long ? 0.62 : 0.8) + (r() - 0.5) * R * 0.05, c = mix(bc, r() < 0.5 ? shade(bc, 0.1) : shade(bc, -0.05), 0.6);
    lock(B, o, p, [p[0] * 1.06, p[1] - l * 0.5, p[2] + R * (long ? 0.12 : 0.04)], [x, p[1] - l, p[2] - R * (long ? 0.02 + 0.1 * r() : 0.02)], R * w, R * (long ? 0.034 : 0.016), c, mix(c, shade(bc, 0.12), 0.5), { line: false, n: long ? 7 : 4, prof: [0.45, 0.95, 1, 0.8, 0.5, 0.06], seg: long ? 6 : 4, bone: at ? 'beard' : 'head', ref: [p[0] * 0.4, 0.05 * R, R] });
  }
  // 선비 수염: 입꼬리에서 가늘게 흘러내리는 콧수염
  if (cut === 'sage') for (const s of [1, -1]) for (let i = 0; i < 3; i++) { const p = headPt(ctx, s * (12 + i * 1.4) * D2R, (-44 - i * 0.8) * D2R, 1.0), l = R * k * (0.62 - i * 0.12); lock(B, hc, p, [p[0] + s * R * 0.09, p[1] - l * 0.3, p[2] + R * 0.05], [p[0] + s * R * 0.06, p[1] - l, p[2] - R * 0.02], R * 0.022, R * 0.014, bc, shade(bc, 0.06), { line: false, n: 6, seg: 5, prof: [0.5, 1, 0.95, 0.7, 0.35, 0.05], ref: [s * 0.3 * R, 0, R] }); }
  else if (long && !cut) for (const s of [1, -1]) for (let i = 0; i < 5; i++) {
    const k = i / 4, p = headPt(ctx, s * lerp(3, 15, k) * D2R, lerp(-40, -43, k) * D2R, 1.0), l = R * lerp(0.42, 0.72, k);
    lock(B, hc, p, [p[0] + s * R * 0.12, p[1] - l * 0.28, p[2] + R * 0.07], [p[0] + s * R * lerp(0.1, 0.2, k), p[1] - l, p[2] - R * 0.03], R * 0.05, R * 0.026, mix(bc, shade(bc, 0.1), r()), shade(bc, 0.06), { line: false, n: 6, seg: 6, prof: [0.5, 1, 0.95, 0.7, 0.35, 0.05], ref: [s * 0.3 * R, 0, R] });
  }
}

// 단색 가닥(수염·두건 자락): 세 점을 지나는 굽은 띠. 좌표는 머리 중심 기준
export function lock(B, hc, p0, p1, p2, w, th, c0, c1, o = {}) {
  const N = o.n ?? 6, prof = o.prof || [0.6, 0.95, 1, 0.82, 0.5, 0.1], rings = [];
  const ref = o.ref || [(p0[0] + p2[0]) / 2, (p0[1] + p2[1]) / 2 + 0.02, (p0[2] + p2[2]) / 2];
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1), a = (1 - t) * (1 - t), b = 2 * t * (1 - t), c = t * t, k = prof[Math.min(prof.length - 1, Math.round(t * (prof.length - 1)))];
    rings.push({ p: [hc[0] + p0[0] * a + p1[0] * b + p2[0] * c, hc[1] + p0[1] * a + p1[1] * b + p2[1] * c, hc[2] + p0[2] * a + p1[2] * b + p2[2] * c], rx: w * k, rz: th * (0.5 + 0.5 * k), col: mix(c0, c1 || c0, t) });
  }
  B.sweep(rings, { seg: o.seg ?? 6, bone: o.bone || 'head', ref, capStart: 'round', capEnd: 'round', line: o.line });
}

const cr = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
// 점들을 지나는 매끄러운 곡선 위의 점(t: 0..1)
export function through(pts, t) {
  const f = clamp(t, 0, 1) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), u = f - i, a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)];
  return [0, 1, 2].map((k) => cr(a[k], b[k], c[k], d[k], u));
}
// 챙이 있거나 정수리를 덮는 모자를 썼는가
export const underHat = (s) => ['jeonrip', 'gat', 'paeraengi', 'straw', 'helmet', 'gokkal', 'kerchief'].includes(s.hat);

// 머리를 빙 두르는 띠. 두상의 굴곡을 따라간다. e: 옆에서의 고도(도), de: 앞은 낮고 뒤는 높게 기우는 정도, h: 폭의 절반(도), q: 두상에서의 배율
// 머리띠가 지나는 높이 [가운데, 앞뒤로 기운 만큼](도). 만화 얼굴은 이마가 높아 띠도 이마선 가까이 올라간다
export const bandAt = (sk) => (sk.map ? [29, 4] : [24, 9]);
export function headRing(B, ctx, e, de, h, q, color) {
  const n = B.hi ? 72 : 40, prof = [[-1, 0.965], [-0.82, 1], [0.82, 1], [1, 0.965]], pos = [], idx = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2, c = e - de * Math.cos(a), out = ctx.sk.map ? 1 + 0.05 * Math.sin(a) ** 2 : 1; for (const [v, k] of prof) pos.push(...headPt(ctx, a, (c + v * h) * D2R, q * k * out)); }          // 옆은 긴 옆머리가 지나가므로 조금 넉넉히
  for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const a = i * 4 + j, b = ((i + 1) % n) * 4 + j; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  B.add(g, color, { bone: 'head', pos: ctx.hc });
}

// 옛 두상에 맞춰 지은 모자를 지금 두상의 너비에 맞게 좁힌다. from: 모자를 만들기 전의 B.geos 길이
export function fitHat(B, from, ctx, wide = 1) {
  const kx = ctx.sk.W[0] * 1.075 * wide, kz = 0.985, z0 = ctx.headW[2] + ctx.hc[2], ix = B.rig.index, y0 = ctx.headW[1] + ctx.hc[1], R = ctx.d.headR;
  // 뒤통수: 두상이 뒤로 나온 만큼 모자 뒤도 물린다
  let far = 0; for (const e of [0, 12, 24, 36]) { const q = headPt(ctx, Math.PI, e * D2R, 1); far = Math.max(far, -q[2] / Math.cos(e * D2R) / R); } const kb = ctx.sk.map ? Math.max(kz, (far + 0.12) / 1.13) : kz;
  for (const g of B.geos.slice(from)) {
    const b = g.attributes.skinIndex.getX(0);
    if (b !== ix.head && b !== ix.veil) continue;
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { p.setX(i, p.getX(i) * kx); const z = p.getZ(i) - z0; p.setZ(i, z0 + z * (z < 0 ? kz + (kb - kz) * Math.min(1, -z / (0.6 * R)) : kz)); }
  }
}

// ------------------------------------------------------------------ 모자·쓰개
export function addHat(B, s, d, hc, ctx) {
  const R = d.headR, hat = s.hat, bone = 'head';
  if (!hat) return;
  if (hat === 'kerchief') return kerchief(B, ctx, s.hatColor || '#fdf9ee', 0.4, !s.hatFlat);
  const cx = hc[0], cy = hc[1], cz = hc[2] - 0.01;
  const q = R / 0.128;            // 머리 크기에 맞춘 배율
  const at = (y, wide = 1) => ({ bone, pos: [cx, cy + y, cz], scale: [q * wide, q, q * wide] });
  // 끈: 귀 옆에서 볼을 따라 턱 밑으로
  const strap = (y0, x0, c, drop) => {
    for (const sx of [1, -1]) {
      const pts = [[sx * x0, y0, 0.12], [sx * 1.0, -0.12, 0.2], [sx * 0.8, -0.66, 0.42], [sx * 0.42, -1.04, 0.66], [0, -1.2, 0.74], ...(drop ? [[0, -1.2 - drop, 0.8]] : [])];
      B.sweep(Array.from({ length: 13 }, (_, i) => { const p = through(pts, i / 12); return { p: [cx + p[0] * R, cy + p[1] * R, cz + p[2] * R], r: 0.0021, col: c }; }), { seg: 5, bone, ref: [0, 0, 1] });
    }
  };
  if (hat === 'gat' || hat === 'paeraengi') {
    const straw = hat === 'paeraengi';
    const c = s.hatColor || (straw ? '#d9c486' : '#1d1c24'), c2 = shade(c, straw ? -0.08 : 0.1, 0.5);
    const br = straw ? 0.215 : 0.265, y0 = R * (straw ? 0.62 : 0.7), cr = straw ? 0.1 : 0.094, ch = straw ? 0.085 : 0.125;
    // 양태(챙): 살짝 아래로 휜 얇은 원반
    B.lathe([[0.07, 0.014], [br * 0.6, 0.006], [br * 0.86, -0.006], [br, -0.017], [br + 0.003, -0.02], [br, -0.023], [br * 0.6, -0.002], [0.07, 0.004]], 40, c2, { ...at(y0), smooth: 1 });
    // 대우(모자 몸통)
    B.lathe([[cr + 0.004, 0], [cr, 0.012], [cr * (straw ? 0.88 : 0.86), ch], [cr * 0.82, ch + 0.005], [cr * 0.6, ch + (straw ? 0.02 : 0.009)], [0, ch + (straw ? 0.024 : 0.011)]], 28, c, at(y0 + 0.006));
    B.lathe([[cr + 0.006, 0], [cr + 0.006, 0.016], [cr + 0.002, 0.018]], 28, s.hatAccent || (straw ? '#8a6a3a' : '#3a3846'), at(y0 + 0.006));
    if (straw) {
      for (const sx of [1, -1]) B.orb(0.03, '#f8f5ec', { bone, pos: [cx + sx * 0.1 * q, cy + y0 + 0.06 * q, cz] }, 8, 6);
      strap(0.6, 0.86, '#8a6a3a', 0);
    } else {
      // 갓끈: 턱 아래로 늘어진 구슬 줄
      strap(0.68, 0.8, '#26242c', 0.5);
      for (const [dy, c3, r] of [[-1.3, '#e8c35a', 0.0065], [-1.4, '#58b8f0', 0.0075], [-1.51, '#e8c35a', 0.0065], [-1.61, '#58b8f0', 0.0075], [-1.72, '#e8c35a', 0.006]]) B.orb(r, c3, { bone, pos: [cx, cy + R * dy, cz + R * 0.8] }, 7, 6);
    }
  } else if (hat === 'jeonrip') {
    const c = s.hatColor || '#2a2228', y0 = R * 0.56;
    B.lathe([[0.1, 0.012], [0.17, 0.004], [0.205, -0.004], [0.21, -0.009], [0.204, -0.013], [0.1, -0.002]], 36, shade(c, 0.07, 0.5), { ...at(y0, 1.06), smooth: 1 });
    B.lathe([[0.112, 0], [0.1115, 0.03], [0.103, 0.066], [0.08, 0.095], [0.044, 0.111], [0, 0.116]], 28, c, { ...at(y0 + 0.004, 1.06), smooth: 1 });
    B.lathe([[0.1145, 0], [0.1145, 0.02], [0.111, 0.022]], 28, s.hatAccent || '#c0392b', at(y0 + 0.004, 1.06));
    B.orb(0.017, s.hatAccent || '#c0392b', at(y0 + 0.126 * q), 10, 8);
    strap(0.54, 0.95, '#d6455a', 0);
    B.orb(0.008, '#e8c35a', { bone, pos: [cx, cy - R * 1.22, cz + R * 0.76] }, 7, 6);
  } else if (hat === 'headband') {
    const c = s.hatColor || '#c0392b';
    headRing(B, ctx, ...bandAt(ctx.sk), 5.6, s.hairdo?.back === 'mop' ? 1.27 : (ctx.sk.map ? 1.125 : 1.2) + 0.03 * Math.max(0, s.hairdo?.hrV || 0), c);       // 부푼 머리에는 가닥이 비집고 나오지 않게 조금 넉넉히 두른다
    B.orb(0.02, shade(c, -0.06), { bone, pos: [cx, cy + R * 0.62, cz - R * 1.0], scale: [1.25, 0.9, 0.7] }, 9, 7);
  } else if (hat === 'straw') {
    const c = s.hatColor || '#d8bd72';
    B.lathe([[0, 0.15], [0.07, 0.11], [0.2, 0.035], [0.31, -0.02], [0.315, -0.028], [0.3, -0.03], [0.19, 0.02], [0.06, 0.09]].reverse(), 34, c, { smooth: 1, ...at(R * 0.52), color2: shade(c, 0.08) });
  } else if (hat === 'helmet') {
    const c = s.hatColor || '#5b606c', gold = s.hatAccent || '#d0a842';
    B.lathe([[R * 1.13, -0.01], [R * 1.14, 0.03], [R * 1.02, 0.09], [R * 0.6, 0.14], [0.02, 0.155], [0, 0.156]], 28, c, { ...at(R * 0.05), smooth: 1 });
    B.lathe([[R * 1.2, -0.016], [R * 1.22, 0.0], [R * 1.16, 0.012], [R * 1.13, 0.0]].reverse(), 28, gold, at(R * 0.08));
    B.lathe([[0.012, 0], [0.016, 0.03], [0.006, 0.07], [0, 0.074]], 10, gold, at(R * 0.05 + 0.154 * q));
    // 목가리개(드림)
    const flap = (pts, col, a0 = 98, a1 = 262) => B.add(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r * R, y * R)), 22, a0 * D2R, (a1 - a0) * D2R), col, at(0));
    flap([[1.2, -0.98], [1.24, -0.96], [1.27, -0.5], [1.19, 0.14], [1.16, 0.14], [1.23, -0.5], [1.2, -0.98]], shade(c, -0.05, 0.5));
    for (const y of [-0.92, -0.5]) flap([[1.24, y - 0.05], [1.285, y - 0.04], [1.285, y + 0.04], [1.24, y + 0.05]], gold, 97, 263);
    for (let i = 0; i < 7; i++) { const a = (110 + i * 23.3) * D2R; B.orb(0.0075, gold, { bone, pos: [cx + Math.sin(a) * R * 1.265 * q, cy - R * 0.17, cz + Math.cos(a) * R * 1.265 * q] }, 6, 5); }
  } else if (hat === 'gokkal') {
    // 고깔: 빳빳한 흰 천을 접어 높이 세운 뾰족모자. 위로 갈수록 앞뒤로 납작하고 살짝 뒤로 눕는다. 양옆에 커다란 종이꽃을 단다
    const c = s.hatColor || '#fffaf2', a = s.hatAccent || '#ef4f86', c2 = shade(c, -0.06, 0.7), O = (x, y, z) => [cx + x * R, cy + y * R, cz + z * R];
    const P = [[1.2, 0.3, 1], [1.17, 0.5, 1], [1.08, 0.82, 0.97], [0.93, 1.2, 0.88], [0.72, 1.62, 0.72], [0.46, 2.04, 0.5], [0.2, 2.38, 0.34], [0.05, 2.52, 0.3]], back = (y) => -0.02 - Math.pow(Math.max(0, y - 0.5), 1.4) * 0.16, occ = (t, y) => (s.real ? 0.17 * Math.pow(Math.max(0, -Math.sin(t)), 1.3) * smooth((1.75 - y) / 1.2) : 0);          // occ: 뒤통수만큼 뒤를 넉넉히
    B.sweep(P.map(([r, y, f], i) => ({ p: O(0, y, back(y)), rx: r * R, rz: r * f * R, col: i < 1 ? c2 : c })), { seg: 32, bone, ref: [0, 0, 1], capEnd: 'round', shape: (t, i) => 1 + (i > 1 ? 0.07 * Math.pow(Math.abs(Math.cos(t)), 10) : 0) + occ(t, P[i]?.[1] ?? 9) });
    B.sweep([[0.27, 0], [0.285, 0.035], [0.35, 0.035], [0.37, 0]].map(([y, w]) => ({ p: O(0, y, -0.02), rx: (1.19 + w) * R, rz: (1.19 + w) * R, col: a })), { seg: 32, bone, ref: [0, 0, 1], shape: (t) => 1 + occ(t, 0.3) });
    // 접은 자리: 앞에서 만나 꼭대기로 오른다
    for (const sx of [1, -1]) B.tube(O(sx * 0.4, 0.3, 1.02), O(sx * 0.03, 2.3, back(2.3) + 0.1), 0.0022, 0.0014, 4, shade(c, -0.16, 0.8), { bone });
    // 종이꽃: 겹꽃잎 두 줄과 노란 꽃술
    const flower = (x, y, z, r, col, az) => {
      const ux = Math.cos(az), uz = -Math.sin(az), nx = Math.sin(az), nz = Math.cos(az), at2 = (u, v, n) => [cx + x * R + ux * u + nx * n, cy + y * R + v, cz + z * R + uz * u + nz * n];
      const big = r > 0.05 * q, N = big ? 7 : 6;      // 작은 꽃은 멀리서만 보이니 성기게
      for (const [k0, q2, rr, n, cc] of [[0, 0.66, 0.46, 0, col], [0.5, 0.36, 0.36, r * 0.24, shade(col, 0.1)]].slice(0, big ? 2 : 1)) for (let k = 0; k < N; k++) { const t = ((k + k0) / N) * PI * 2; B.orb(r * rr * (big ? 1 : 1.12), cc, { bone, pos: at2(Math.cos(t) * r * q2, Math.sin(t) * r * q2, n), rot: [0, az, 0], scale: [1, 1, 0.5] }, big ? 8 : 7, big ? 5 : 4); }
      B.orb(r * (big ? 0.26 : 0.34), '#ffd84a', { bone, pos: at2(0, 0, r * (big ? 0.42 : 0.2)) }, 7, 5);
    };
    for (const sx of [1, -1]) { flower(sx * 1.06, 0.82, 0.42, 0.056 * q, a, sx * 1.15); flower(sx * 1.17, 0.36, 0.2, 0.036 * q, '#ffffff', sx * 1.35); flower(sx * 0.9, 1.26, 0.3, 0.036 * q, '#ffc93e', sx * 1.05); }
    // 양옆에 늘어뜨린 끈과 술
    for (const sx of [1, -1]) { B.tube(O(sx * 1.24, 0.24, 0.1), O(sx * 1.18, -0.85, 0.16), 0.0032, 0.0032, 5, a, { bone }); B.orb(0.0095 * q, '#ffd23e', { bone, pos: O(sx * 1.18, -0.86, 0.16) }, 7, 5); B.cone(0.013, 0.06, 7, a, { bone, pos: O(sx * 1.18, -1.18, 0.16) }); }
  } else if (hat === 'hood') {
    const c = s.hatColor || '#2c2838';
    const cut = (az) => { const a = Math.abs(az); return a < 1.25 ? lerp(0.36, -0.55, smooth((a - 0.5) / 0.75)) : -0.86; };
    headCap(B, ctx, c, shade(c, -0.05, 0.6), cut, 1.2, [0, 0.008, -0.012]);
    // 두건 끝자락
    lock(B, hc, headPt(ctx, PI, 0.5, 1.12), headPt(ctx, PI, 0.1, 1.3), headPt(ctx, PI, -0.45, 1.34), 0.05, 0.02, c, shade(c, -0.05, 0.6), { prof: [0.8, 1, 0.9, 0.6, 0.2] });
  }
}

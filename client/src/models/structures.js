// 건물·구조물과 다리/선착장.
//   createStructure(kind) → THREE.Group   (shared/world.js STRUCTURES 의 모든 kind)
//     원점 = 바닥 중심, 정면 = +Z, 바닥 크기 = w(x) × d(z). 본체 메시 1개(+ 불빛 메시 'lamp' 1개).
//     불빛 메시는 name === 'lamp', userData.lamp === true. 재질은 emissive 를 가진 공유 Lambert 하나이며
//     emissiveIntensity 로 밝기를 조절한다(엔진이 밤에 올린다). 발광색은 정점 색을 따른다.
//   createDeck(deck) → THREE.Group        (DECKS 항목: 'bridge' | 'pier')
//     원점 = 상판 중심, 길이 deck.len 은 +Z, 폭 deck.wid 는 X, 걷는 면이 y = 0, 기둥은 약 7m 아래까지.
// 지오메트리는 kind 별로 한 번만 만들어 공유한다.
import * as THREE from 'three';
import { Builder, baseMaterial, shade as shadeRaw, mix } from './util.js';

// 어두운 기와·목재 색이 새까맣게 뭉개지지 않도록 바닥을 둔 shade
const shade = (c, k) => shadeRaw(c, k, 0.5);

const PI = Math.PI;
const C = {
  stone: '#a09f96', stoneD: '#7e7d75', stoneL: '#bdbcb2', plaster: '#ece4d0', clay: '#d6c198', clayD: '#b59c70',
  wood: '#6e4a32', woodD: '#4a3022', woodL: '#a47a50', plank: '#9a7048',
  tile: '#414b58', tileL: '#5f6b78', tileD: '#2c333d', ridge: '#d9d5c8',
  thatch: '#dcbc6c', thatchD: '#a98842', paper: '#f0e7cd', ink: '#1e1a17', gold: '#e0b84a',
  red: '#a2332a', redD: '#7c2720', green: '#2f7d6a', blue: '#2f4f8a', rope: '#d8c07a', iron: '#3a3d44', water: '#2a4f66',
};

let _lampMat = null;
function lampMaterial() {
  if (!_lampMat) {
    _lampMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0xffe6c4, emissiveIntensity: 1 });
    _lampMat.name = 'lamp';
    // 발광에 정점 색을 곱한다(등마다 다른 색으로 빛나도록). 셰이더 조각이 없으면 균일한 발광색으로 남는다.
    _lampMat.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\t#ifdef USE_COLOR\n\ttotalEmissiveRadiance *= vColor.rgb;\n\t#endif');
    };
    _lampMat.customProgramCacheKey = () => 'hillLamp';
  }
  return _lampMat;
}

// ------------------------------------------------------------------ 도우미
// 로컬 원점(x, y, z)과 방향(yaw)을 가진 상자 쌓기 도우미
class Part {
  constructor(B, x = 0, y = 0, z = 0, yaw = 0) { this.B = B; this.x = x; this.y = y; this.z = z; this.yaw = yaw; this.c = Math.cos(yaw); this.s = Math.sin(yaw); }
  p(x, y, z) { return [this.x + x * this.c + z * this.s, this.y + y, this.z - x * this.s + z * this.c]; }
  o(x, y, z, rot, extra) { return { pos: this.p(x, y, z), rot: [rot ? rot[0] : 0, this.yaw + (rot ? rot[1] : 0), rot ? rot[2] : 0], order: 'YXZ', ...extra }; }
  box(c, w, h, d, x, y, z, rot, extra) { this.B.box(w, h, d, c, this.o(x, y, z, rot, extra)); return this; }
  cyl(c, rt, rb, h, seg, x, y, z, rot, extra) { this.B.cyl(rt, rb, h, seg, c, this.o(x, y, z, rot, extra)); return this; }
  cone(c, r, h, seg, x, y, z, rot, extra) { this.B.cone(r, h, seg, c, this.o(x, y, z, rot, extra)); return this; }
  ball(c, r, x, y, z, scale, detail = 0) { this.B.ball(r, c, { pos: this.p(x, y, z), scale }, detail); return this; }
}

function hash3(x, y, z, seed) {
  let h = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791) ^ Math.imul(seed + 1, 2654435761);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  h ^= h >>> 13;
  return ((h >>> 0) % 100003) / 100003;
}
function rock(B, r, c0, c1, pos, scale, seed, detail = 0, amt = 0.18) {
  const g = new THREE.IcosahedronGeometry(r, detail);
  const pa = g.attributes.position;
  for (let i = 0; i < pa.count; i++) {
    const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i);
    const k = 1 + (hash3(Math.round(x * 997), Math.round(y * 997), Math.round(z * 997), seed) - 0.5) * 2 * amt;
    pa.setXYZ(i, x * k, y * k, z * k);
  }
  B.add(g, c0, { pos, scale, color2: c1 });
}

// 삼각형마다 바라보는 방향을 맞춘다. mode: 'up' | 'down' | 'out'(중심축 cx,cz 에서 바깥) | 'in'
const _v0 = new THREE.Vector3(), _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _n = new THREE.Vector3();
function orientTris(geo, mode, cx = 0, cz = 0, cy = null) {
  const idx = geo.index.array, pos = geo.attributes.position;
  for (let i = 0; i < idx.length; i += 3) {
    _v0.fromBufferAttribute(pos, idx[i]); _v1.fromBufferAttribute(pos, idx[i + 1]); _v2.fromBufferAttribute(pos, idx[i + 2]);
    _n.subVectors(_v1, _v0).cross(_v2.sub(_v0));
    _v1.add(_v0).add(_v2.add(_v0)).multiplyScalar(1 / 3);       // 삼각형 중심
    let s;
    if (mode === 'up') s = _n.y;
    else if (mode === 'down') s = -_n.y;
    else {
      s = _n.x * (_v1.x - cx) + _n.z * (_v1.z - cz) + (cy == null ? 0 : _n.y * (_v1.y - cy));
      if (mode === 'in') s = -s;
    }
    if (s < 0) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
  }
  geo.index.needsUpdate = true;
  return geo;
}
// 점 고리들을 차례로 이어 면을 만든다. rings: [[ [x,y,z], ... ], ...], colors: 고리별 색(또는 정점별 함수)
const _col = new THREE.Color();
function loft(rings, colorOf, closed = true) {
  const n = rings[0].length;
  const pos = [], col = [], idx = [];
  rings.forEach((ring, i) => ring.forEach((p, j) => {
    pos.push(p[0], p[1], p[2]);
    _col.set(colorOf(i, j, p));
    col.push(_col.r, _col.g, _col.b);
  }));
  const m = closed ? n : n - 1;
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < m; j++) {
      const a = i * n + j, b = i * n + ((j + 1) % n), c = (i + 1) * n + j, d = (i + 1) * n + ((j + 1) % n);
      idx.push(a, b, d, a, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}
function addLoft(B, rings, colorOf, mode, closed, cx, cz, cy) {
  const g = orientTris(loft(rings, colorOf, closed), mode, cx, cz, cy);
  g.computeVertexNormals();
  B.add(g, null);
}

// ------------------------------------------------------------------ 지붕
// 우진각 지붕(네 면이 기운 지붕). o: { a, b (처마 반폭 x, z), y0 (처마 높이), rise, x, z (중심),
//   prof (>1 오목한 기와 곡선, <1 볼록한 초가), lift (추녀 들림), round (모서리 둥글림), sx, sz (변 분할),
//   color, color2, stripe, thick, edge, under, ridge (용마루 색|null), hips (추녀마루), finial }
function roofRing(o, t, yoff = 0) {
  const m = Math.min(o.a, o.b);
  const ax = o.a - t * m, bz = o.b - t * m;
  const pts = [];
  const sides = [[-1, 1, 1, 0, o.sx], [1, 1, 0, -1, o.sz], [1, -1, -1, 0, o.sx], [-1, -1, 0, 1, o.sz]];
  for (const [x0, z0, dx, dz, n] of sides) {
    for (let k = 0; k < n; k++) {
      const f = (k / n) * 2, cu = Math.abs(f - 1);
      const pull = 1 - (o.round || 0) * Math.pow(cu, 4) * (1 - t * 0.6);
      const x = (x0 + dx * f) * ax * pull, z = (z0 + dz * f) * bz * pull;
      const y = o.y0 + o.rise * Math.pow(t, o.prof || 1) + (o.lift || 0) * (1 - t) * (1 - t) * Math.pow(cu, 3) + yoff;
      pts.push([(o.x || 0) + x, y, (o.z || 0) + z]);
    }
  }
  return pts;
}
function addRoof(B, o) {
  o = { sx: 4, sz: 3, prof: 1.35, lift: 0.5, round: 0, thick: 0.16, stripe: 0.05, rings: [0, 0.3, 0.66, 1], ...o };
  const cx = o.x || 0, cz = o.z || 0;
  const ts = o.rings;
  const top = ts.map((t) => roofRing(o, t));
  const c0 = new THREE.Color(o.color), c1 = new THREE.Color(o.color2 || o.color), cc = new THREE.Color();
  const colorOf = (i, j) => {
    cc.copy(c0).lerp(c1, ts[i]);
    const k = 1 + (j % 2 ? o.stripe : -o.stripe);
    cc.multiplyScalar(k);
    return cc;
  };
  addLoft(B, top, colorOf, 'up', true);
  // 처마 두께와 밑면
  const low = ts.map((t) => roofRing(o, t, -o.thick));
  addLoft(B, [top[0], low[0]], () => o.edge || shade(o.color, -0.08), 'out', true, cx, cz);
  addLoft(B, low, () => o.under || C.woodD, 'down', true);
  // 추녀마루(모서리 능선)
  const corners = [0, o.sx, o.sx + o.sz, o.sx * 2 + o.sz];
  const rc = o.ridge;
  if (rc && o.hips !== false) {
    for (const ci of corners) {
      for (let i = 0; i < ts.length - 1; i++) {
        const p = top[i][ci], q = top[i + 1][ci];
        const w = o.hipW || 0.2;
        B.beam([p[0], p[1] + w * 0.25, p[2]], [q[0], q[1] + w * 0.25, q[2]], w, w, rc);
      }
      const e = top[0][ci];
      B.box((o.hipW || 0.2) * 1.5, (o.hipW || 0.2) * 1.5, (o.hipW || 0.2) * 1.5, shade(rc, -0.1), { pos: [e[0], e[1] + 0.08, e[2]], rot: [0, PI / 4, 0] });
    }
  }
  // 용마루 또는 꼭대기 장식
  const yTop = o.y0 + o.rise;
  const half = Math.abs(o.a - o.b);
  if (rc && half > 0.05) {
    const w = o.ridgeW || 0.3;
    if (o.a >= o.b) {
      B.box(half * 2 + w * 1.6, w, w, rc, { pos: [cx, yTop + w * 0.3, cz] });
      for (const s of [1, -1]) B.box(w * 0.9, w * 1.5, w * 1.15, shade(rc, -0.12), { pos: [cx + s * (half + w * 0.8), yTop + w * 0.5, cz], rot: [0, 0, -s * 0.25] });
    } else {
      B.box(w, w, half * 2 + w * 1.6, rc, { pos: [cx, yTop + w * 0.3, cz] });
      for (const s of [1, -1]) B.box(w * 1.15, w * 1.5, w * 0.9, shade(rc, -0.12), { pos: [cx, yTop + w * 0.5, cz + s * (half + w * 0.8)], rot: [s * 0.25, 0, 0] });
    }
  }
  if (o.finial) {
    const f = o.finial;
    B.cyl(f * 0.6, f, f * 0.8, 6, o.finialColor || C.ridge, { pos: [cx, yTop + f * 0.3, cz] });
    B.ball(f * 0.62, o.finialColor || C.ridge, { pos: [cx, yTop + f * 1.1, cz] }, 0);
    B.cone(f * 0.3, f * 0.9, 5, o.finialColor || C.ridge, { pos: [cx, yTop + f * 1.9, cz] });
  }
}

// 창호지 문/창: 틀 + 종이 + 살
function door(P, x, y, z, w, h, nv = 2, nh = 3, frame = C.woodD) {
  P.box(frame, w + 0.14, h + 0.14, 0.06, x, y, z);
  P.box(C.paper, w, h, 0.05, x, y, z + 0.025);
  for (let i = 1; i <= nv; i++) P.box(frame, 0.035, h, 0.02, x - w / 2 + (w * i) / (nv + 1), y, z + 0.055);
  for (let i = 1; i <= nh; i++) P.box(frame, w, 0.035, 0.02, x, y - h / 2 + (h * i) / (nh + 1), z + 0.055);
}
// 현판·글씨 흉내(어두운 판 위의 금색 획)
function plaque(P, x, y, z, w, h, board = C.ink, glyph = C.gold, tilt = 0.12, n = 3) {
  P.box(shade(board, 0.1), w + 0.1, h + 0.1, 0.05, x, y, z, [tilt, 0, 0]);
  P.box(board, w, h, 0.05, x, y, z + 0.012, [tilt, 0, 0]);
  const cw = w / n;
  for (let i = 0; i < n; i++) {
    const gx = x - w / 2 + cw * (i + 0.5);
    P.box(glyph, cw * 0.55, h * 0.1, 0.02, gx, y + h * 0.22, z + 0.045, [tilt, 0, 0]);
    P.box(glyph, cw * 0.12, h * 0.5, 0.02, gx, y - h * 0.02, z + 0.045, [tilt, 0, 0]);
    P.box(glyph, cw * 0.6, h * 0.1, 0.02, gx, y - h * 0.26, z + 0.045, [tilt, 0, 0]);
  }
}
// 한옥 몸체: 기단 위의 벽, 기둥, 창방(윗보)
function hanokBody(P, o) {
  const { W, D, zc = 0, y0, h } = o;
  P.box(o.wall, W, h, D, 0, y0 + h / 2, zc);
  if (o.wainscot) P.box(o.wainscot, W + 0.06, o.wainscotH || 0.6, D + 0.06, 0, y0 + (o.wainscotH || 0.6) / 2, zc);
  const pw = o.postW || 0.26;
  for (const x of o.posts) for (const s of [1, -1]) P.box(o.post, pw, h, pw, x, y0 + h / 2, zc + (s * D) / 2);
  P.box(o.beam || o.post, W + pw + 0.06, 0.24, D + pw + 0.06, 0, y0 + h - 0.12, zc);
  if (o.rail) P.box(o.post, W + 0.1, 0.09, D + 0.1, 0, y0 + o.rail, zc);
}

// ------------------------------------------------------------------ 구조물
const BUILD = {
  // 기와집 10 x 7
  house_tile(B) {
    const P = new Part(B);
    P.box(C.stone, 9.4, 0.5, 6.4, 0, 0.25, 0);
    P.box(C.stoneL, 9.5, 0.08, 6.5, 0, 0.5, 0);
    P.box(C.stoneD, 2.4, 0.26, 0.7, 0, 0.13, 3.5);
    const y0 = 0.54, h = 2.6, zc = -0.45, W = 8.0, D = 4.5;
    hanokBody(P, { W, D, zc, y0, h, wall: C.plaster, wainscot: C.clayD, wainscotH: 0.7, post: C.woodD, posts: [-4.0, -1.45, 1.45, 4.0], rail: 0.72 });
    // 툇마루와 앞 기둥
    const zf = zc + D / 2;
    P.box(C.woodL, W + 0.2, 0.16, 1.15, 0, y0 + 0.3, zf + 0.58);
    P.box(C.wood, W + 0.2, 0.3, 0.1, 0, y0 + 0.15, zf + 1.1);
    for (const x of [-4.0, -1.45, 1.45, 4.0]) {
      P.box(C.woodD, 0.22, h, 0.22, x, y0 + h / 2, zf + 1.05);
      P.box(C.stoneD, 0.36, 0.14, 0.36, x, y0 + 0.07, zf + 1.05);
    }
    P.box(C.woodD, W + 0.4, 0.2, 0.2, 0, y0 + h - 0.1, zf + 1.05);
    // 문과 창
    door(P, -0.56, y0 + 0.38 + 0.95, zf + 0.02, 1.0, 1.9);
    door(P, 0.56, y0 + 0.38 + 0.95, zf + 0.02, 1.0, 1.9);
    door(P, -2.75, y0 + 1.55, zf + 0.02, 1.6, 1.1, 3, 2);
    door(P, 2.75, y0 + 1.55, zf + 0.02, 1.6, 1.1, 3, 2);
    const L = new Part(B, -W / 2, 0, zc, -PI / 2), R = new Part(B, W / 2, 0, zc, PI / 2), K = new Part(B, 0, 0, zc - D / 2, PI);
    door(L, 0, y0 + 1.6, 0.02, 1.2, 0.9, 2, 2);
    door(R, 0, y0 + 1.6, 0.02, 1.2, 0.9, 2, 2);
    door(K, -2.2, y0 + 1.7, 0.02, 1.1, 0.8, 2, 2);
    door(K, 2.2, y0 + 1.7, 0.02, 1.1, 0.8, 2, 2);
    addRoof(B, { a: 5.15, b: 3.65, y0: y0 + h + 0.02, rise: 2.25, lift: 0.6, sx: 5, sz: 3, color: C.tile, color2: C.tileL, edge: C.tileD, ridge: C.ridge });
  },

  // 초가집 7 x 6
  house_thatch(B) {
    const P = new Part(B);
    P.box(C.stoneD, 6.4, 0.25, 5.4, 0, 0.125, 0);
    const y0 = 0.25, h = 2.05, zc = -0.4, W = 5.2, D = 3.5, zf = zc + D / 2;
    hanokBody(P, { W, D, zc, y0, h, wall: C.clay, wainscot: C.clayD, wainscotH: 0.5, post: C.wood, posts: [-2.6, 0.2, 2.6], postW: 0.2 });
    P.box(C.woodL, 2.6, 0.14, 0.9, -1.1, y0 + 0.25, zf + 0.46);
    for (const x of [-2.3, 0.1]) P.box(C.wood, 0.14, 0.2, 0.14, x, y0 + 0.1, zf + 0.82);
    door(P, -1.1, y0 + 0.32 + 0.8, zf + 0.02, 0.95, 1.6, 2, 3, C.wood);
    door(P, 1.45, y0 + 1.35, zf + 0.02, 1.0, 0.8, 2, 2, C.wood);
    const R = new Part(B, W / 2, 0, zc, PI / 2);
    door(R, 0, y0 + 1.35, 0.02, 0.9, 0.7, 2, 1, C.wood);
    // 굴뚝
    P.box(C.clayD, 0.5, 2.5, 0.5, -2.95, 1.25, zc - 0.9);
    P.box(C.ink, 0.6, 0.12, 0.6, -2.95, 2.55, zc - 0.9);
    // 장독대
    P.box(C.stone, 1.7, 0.16, 1.3, 2.2, 0.33, 2.0);
    for (const [x, z, r] of [[1.75, 1.85, 0.34], [2.5, 2.2, 0.28], [2.45, 1.6, 0.22]]) {
      P.ball('#4c3026', r, x, 0.41 + r * 1.0, z, [1, 1.15, 1]);
      P.cyl('#3a241c', r * 0.62, r * 0.7, 0.07, 6, x, 0.41 + r * 2.1, z);
    }
    addRoof(B, { a: 3.6, b: 3.1, y0: y0 + h + 0.02, rise: 1.5, prof: 0.62, lift: 0, round: 0.2, sx: 4, sz: 4, thick: 0.3, stripe: 0.035, color: C.thatchD, color2: C.thatch, edge: shade(C.thatchD, -0.08), under: C.woodD, rings: [0, 0.22, 0.6, 1] });
    B.cyl(0.17, 0.17, 1.9, 6, shade(C.thatchD, -0.04), { rot: [0, 0, PI / 2], pos: [0, y0 + h + 1.55, 0] });
  },

  // 주막 10 x 7: 뒤쪽 방 + 앞쪽 평상, 청사초롱과 깃발
  tavern(B, Lm) {
    const P = new Part(B);
    P.box(C.stoneD, 9.4, 0.3, 6.4, 0, 0.15, 0);
    const y0 = 0.3, h = 2.15, zc = -1.45, W = 8.4, D = 3.2, zf = zc + D / 2;
    hanokBody(P, { W, D, zc, y0, h, wall: C.clay, wainscot: C.clayD, wainscotH: 0.5, post: C.wood, posts: [-4.2, -1.4, 1.4, 4.2], postW: 0.22 });
    door(P, -2.8, y0 + 0.3 + 0.8, zf + 0.02, 1.0, 1.6, 2, 3, C.wood);
    door(P, 0, y0 + 0.3 + 0.8, zf + 0.02, 1.0, 1.6, 2, 3, C.wood);
    // 평상(마루)과 앞 기둥
    P.box(C.woodL, 6.3, 0.14, 2.5, -1.05, y0 + 0.36, zf + 1.27);
    P.box(C.wood, 6.3, 0.3, 0.1, -1.05, y0 + 0.2, zf + 2.47);
    for (const x of [-4.1, -1.3, 1.5, 4.1]) {
      P.box(C.wood, 0.2, h, 0.2, x, y0 + h / 2, zf + 2.55);
      P.box(C.stone, 0.34, 0.12, 0.34, x, y0 + 0.06, zf + 2.55);
    }
    P.box(C.wood, 8.6, 0.18, 0.18, 0, y0 + h - 0.09, zf + 2.55);
    for (const x of [-4.1, 4.1]) P.box(C.wood, 0.18, 0.18, 2.6, x, y0 + h - 0.09, zf + 1.3);
    // 소반과 그릇, 방석
    for (const [x, z] of [[-2.7, 1.2], [-0.3, 1.5]]) {
      P.box('#5a2f22', 0.8, 0.06, 0.55, x, y0 + 0.43 + 0.27, zf + z);
      for (const [dx, dz] of [[-0.33, -0.2], [0.33, -0.2], [-0.33, 0.2], [0.33, 0.2]]) P.box('#5a2f22', 0.05, 0.25, 0.05, x + dx, y0 + 0.43 + 0.125, zf + z + dz);
      P.cyl('#e9e2d0', 0.1, 0.07, 0.07, 6, x - 0.18, y0 + 0.77, zf + z);
      P.cyl('#c9b28a', 0.07, 0.09, 0.14, 6, x + 0.18, y0 + 0.8, zf + z + 0.05);
      P.box('#8a3a4a', 0.5, 0.06, 0.5, x - 0.9, y0 + 0.46, zf + z, [0, 0.3, 0]);
      P.box('#3a5a7a', 0.5, 0.06, 0.5, x + 0.9, y0 + 0.46, zf + z, [0, -0.2, 0]);
    }
    // 부뚜막과 가마솥
    P.box(C.clayD, 1.7, 0.7, 1.5, 3.25, y0 + 0.35, zf + 1.0);
    P.ball(C.iron, 0.5, 3.25, y0 + 0.72, zf + 1.0, [1, 0.6, 1], 1);
    P.cyl('#2a2c32', 0.42, 0.52, 0.1, 8, 3.25, y0 + 0.98, zf + 1.0);
    P.cyl('#2a2c32', 0.07, 0.07, 0.1, 5, 3.25, y0 + 1.08, zf + 1.0);
    P.box(C.ink, 0.6, 0.36, 0.1, 3.25, y0 + 0.26, zf + 1.72);
    Lm.box(0.44, 0.2, 0.06, '#ff8a2a', { pos: [3.25, y0 + 0.2, zf + 1.75], color2: '#ffd86a' });
    // 술 항아리
    for (const [x, z, r] of [[2.4, 2.25, 0.3], [2.95, 2.4, 0.24]]) {
      P.ball('#5a3a2a', r, x, y0 + r, zf + z, [1, 1.2, 1]);
      P.cyl('#3a241c', r * 0.55, r * 0.6, 0.06, 6, x, y0 + r * 2.15, zf + z);
    }
    // 깃대와 주(酒) 깃발
    P.cyl(C.woodD, 0.05, 0.07, 4.0, 5, -4.55, 2.0, 3.05);
    P.box(C.woodD, 0.9, 0.06, 0.06, -4.15, 3.85, 3.05);
    P.box('#f4efe2', 0.7, 1.5, 0.03, -4.1, 3.05, 3.05);
    P.box('#a2332a', 0.7, 0.12, 0.035, -4.1, 3.74, 3.05);
    for (const s of [1, -1]) {
      P.box(C.ink, 0.36, 0.07, 0.02, -4.1, 3.4, 3.05 + s * 0.022);
      P.box(C.ink, 0.07, 0.5, 0.02, -4.2, 3.05, 3.05 + s * 0.022);
      P.box(C.ink, 0.07, 0.5, 0.02, -4.0, 3.05, 3.05 + s * 0.022);
      P.box(C.ink, 0.4, 0.07, 0.02, -4.1, 2.75, 3.05 + s * 0.022);
    }
    // 청사초롱
    for (const x of [-2.7, 0.2]) {
      const ly = y0 + h - 0.62, lz = zf + 2.7;
      P.box(C.ink, 0.02, 0.3, 0.02, x, ly + 0.36, lz);
      P.cyl(C.woodD, 0.1, 0.13, 0.05, 6, x, ly + 0.2, lz);
      P.cyl(C.woodD, 0.13, 0.1, 0.05, 6, x, ly - 0.2, lz);
      Lm.cyl(0.14, 0.16, 0.19, 6, '#ff5a40', { pos: [x, ly + 0.085, lz], color2: '#ff8a5a' });
      Lm.cyl(0.16, 0.14, 0.19, 6, '#4a7aff', { pos: [x, ly - 0.085, lz], color2: '#8ab0ff' });
    }
    addRoof(B, { a: 5.15, b: 3.65, y0: y0 + h + 0.02, rise: 1.75, prof: 0.62, lift: 0, round: 0.17, sx: 5, sz: 4, thick: 0.3, stripe: 0.035, color: C.thatchD, color2: C.thatch, edge: shade(C.thatchD, -0.08), under: C.woodD, rings: [0, 0.22, 0.6, 1] });
    B.cyl(0.18, 0.18, 3.6, 6, shade(C.thatchD, -0.04), { rot: [0, 0, PI / 2], pos: [0, y0 + h + 1.8, 0] });
  },

  // 대장간 8 x 6: 앞이 트인 작업장, 화덕과 모루
  forge(B, Lm) {
    const P = new Part(B);
    P.box('#6e665c', 7.5, 0.2, 5.5, 0, 0.1, 0);
    const y0 = 0.2, h = 2.5;
    P.box(C.stoneD, 6.8, h, 0.4, 0, y0 + h / 2, -2.3);
    P.box(C.stone, 6.9, 0.9, 0.46, 0, y0 + 0.45, -2.3);
    for (const s of [1, -1]) {
      P.box(C.stoneD, 0.4, h, 2.6, s * 3.2, y0 + h / 2, -1.0);
      P.box(C.stone, 0.46, 0.9, 2.66, s * 3.2, y0 + 0.45, -1.0);
      P.box(C.woodD, 0.3, h, 0.3, s * 3.2, y0 + h / 2, 2.0);
      P.box(C.stoneD, 0.46, 0.18, 0.46, s * 3.2, y0 + 0.09, 2.0);
      P.box(C.woodD, 0.24, 0.24, 4.6, s * 3.2, y0 + h - 0.12, -0.1);
    }
    P.box(C.woodD, 6.9, 0.26, 0.26, 0, y0 + h - 0.13, 2.0);
    P.box(C.woodD, 6.9, 0.24, 0.3, 0, y0 + h - 0.12, -2.3);
    // 화덕과 굴뚝
    P.box('#8a4a3a', 1.7, 1.15, 1.4, -1.7, y0 + 0.575, -1.35);
    P.box('#70392d', 1.8, 0.12, 1.5, -1.7, y0 + 1.2, -1.35);
    P.box(C.ink, 0.8, 0.5, 0.12, -1.7, y0 + 0.6, -0.68);
    Lm.box(0.64, 0.3, 0.08, '#ff5a1a', { pos: [-1.7, y0 + 0.54, -0.65], color2: '#ffd24a' });
    Lm.box(0.9, 0.06, 0.7, '#ff7a2a', { pos: [-1.7, y0 + 1.27, -1.3] });
    P.box('#70392d', 0.7, 3.4, 0.7, -1.7, y0 + 1.2 + 1.7, -1.75);
    P.box(C.ink, 0.84, 0.16, 0.84, -1.7, y0 + 4.65, -1.75);
    for (const [x, z, r] of [[-0.55, -1.7, 0.22], [-0.3, -1.4, 0.16], [-0.6, -1.25, 0.14]]) P.ball('#1c1c20', r, x, y0 + r * 0.6, z, [1, 0.7, 1]);
    // 모루
    P.cyl(C.wood, 0.32, 0.36, 0.55, 7, 0.7, y0 + 0.275, 0.3);
    P.box(C.iron, 0.3, 0.14, 0.26, 0.7, y0 + 0.62, 0.3);
    P.box('#4a4e58', 0.72, 0.16, 0.3, 0.7, y0 + 0.76, 0.3);
    P.cone('#4a4e58', 0.11, 0.34, 5, 1.2, y0 + 0.76, 0.3, [0, 0, -PI / 2]);
    P.box(C.wood, 0.05, 0.05, 0.5, 0.6, y0 + 0.9, 0.42, [0.1, 0.5, 0]);
    P.box(C.iron, 0.16, 0.12, 0.12, 0.72, y0 + 0.9, 0.2, [0.1, 0.5, 0]);
    // 담금질 통, 연장, 칼
    P.box(C.wood, 1.1, 0.55, 0.7, 2.2, y0 + 0.275, 0.9);
    P.box(C.water, 0.94, 0.04, 0.54, 2.2, y0 + 0.54, 0.9);
    P.box(C.woodD, 2.6, 0.08, 0.1, 1.2, y0 + 1.75, -2.05);
    for (const [x, hh, c] of [[0.3, 0.6, C.iron], [0.75, 0.7, '#8a8f9a'], [1.2, 0.5, C.iron], [1.65, 0.8, '#8a8f9a'], [2.1, 0.55, C.wood]]) P.box(c, 0.07, hh, 0.04, x, y0 + 1.72 - hh / 2, -2.02);
    for (const [x, r] of [[2.6, 0.12], [2.75, -0.05], [2.9, 0.2]]) P.box('#b8bec8', 0.07, 1.3, 0.02, x, y0 + 0.7, -1.95, [-0.18, 0, r * 0.4]);
    addRoof(B, { a: 4.15, b: 3.15, y0: y0 + h + 0.02, rise: 1.6, lift: 0.4, sx: 4, sz: 3, color: '#34363c', color2: '#4d5058', edge: '#25272c', ridge: '#8a8a84' });
  },

  // 좌판 5 x 3: 줄무늬 차양과 물건 놓인 판매대
  stall(B, Lm) {
    const P = new Part(B);
    for (const [x, z, h] of [[-2.25, -1.25, 2.8], [2.25, -1.25, 2.8], [-2.25, 1.25, 2.25], [2.25, 1.25, 2.25]]) P.box(C.wood, 0.13, h, 0.13, x, h / 2, z);
    P.box(C.wood, 4.7, 0.1, 0.1, 0, 2.72, -1.25);
    P.box(C.wood, 4.7, 0.1, 0.1, 0, 2.2, 1.25);
    const slope = Math.atan2(0.62, 3.1);
    const cols = ['#b8372c', '#f1e9d6', '#b8372c', '#f1e9d6', '#b8372c'];
    cols.forEach((c, i) => {
      const x = (i - 2) * 0.98;
      P.box(c, 0.98, 0.05, 3.25, x, 2.52, 0.08, [slope, 0, 0]);
      P.box(c, 0.98, 0.26, 0.04, x, 2.07, 1.68);
    });
    // 판매대
    P.box(C.woodL, 4.3, 0.1, 1.5, 0, 0.9, 0.25);
    P.box(C.blue, 4.3, 0.72, 0.05, 0, 0.5, 1.0);
    P.box('#e8dfc8', 4.3, 0.1, 0.055, 0, 0.8, 1.0);
    for (const [x, z] of [[-2.05, -0.4], [2.05, -0.4], [-2.05, 0.9], [2.05, 0.9]]) P.box(C.wood, 0.1, 0.85, 0.1, x, 0.425, z);
    P.box(C.wood, 4.3, 1.5, 0.08, 0, 1.0, -1.2);
    P.box(C.woodL, 4.2, 0.06, 0.4, 0, 1.55, -1.0);
    // 물건: 바구니와 과일, 항아리, 비단 두루마리
    for (const [x, c] of [[-1.6, '#d8412f'], [-0.75, '#f0a030']]) {
      P.cyl('#c9a064', 0.34, 0.26, 0.22, 7, x, 1.06, 0.4);
      for (const [dx, dz, dy] of [[-0.13, -0.08, 0], [0.13, -0.05, 0], [0, 0.13, 0], [0, 0, 0.13]]) P.ball(c, 0.12, x + dx, 1.2 + dy, 0.4 + dz);
    }
    for (const [i, c] of ['#7a3a8a', '#2f7d6a', '#c8a03a', '#b8372c'].entries()) P.cyl(c, 0.09, 0.09, 0.7, 6, 0.4 + i * 0.2, 1.04 + (i % 2) * 0.03, 0.35, [PI / 2, 0.15, 0]);
    for (const [x, r] of [[1.6, 0.2], [2.0, 0.15]]) {
      P.ball('#5a3a2a', r, x, 0.95 + r, 0.2, [1, 1.15, 1]);
      P.cyl('#e9e2d0', r * 0.5, r * 0.55, 0.05, 6, x, 0.95 + r * 2.1, 0.2);
    }
    for (const [x, c] of [[-1.4, '#e9e2d0'], [-0.6, '#7a9ad8'], [0.3, '#e9e2d0'], [1.2, '#8a5a3a']]) P.cyl(c, 0.13, 0.1, 0.2, 6, x, 1.68, -1.0);
    // 매달린 등과 말린 생선
    P.box(C.ink, 0.02, 0.25, 0.02, -1.9, 2.07, 1.25);
    Lm.cyl(0.11, 0.11, 0.26, 6, '#ffb24a', { pos: [-1.9, 1.82, 1.25], color2: '#ffe08a' });
    P.cyl(C.woodD, 0.13, 0.13, 0.04, 6, -1.9, 1.96, 1.25);
    P.cyl(C.woodD, 0.13, 0.13, 0.04, 6, -1.9, 1.68, 1.25);
    for (const x of [1.3, 1.6, 1.9]) P.box('#b89a78', 0.1, 0.4, 0.03, x, 1.95, 1.25, [0, 0.4, 0.1]);
  },

  // 정자 6 x 6 (지나다닐 수 있음)
  pavilion(B) {
    const P = new Part(B);
    P.box(C.stone, 5.7, 0.1, 5.7, 0, 0.05, 0);
    P.box(C.woodL, 5.0, 0.06, 5.0, 0, 0.13, 0);
    for (const sx of [1, -1]) {
      for (const sz of [1, -1]) {
        P.cyl(C.stoneD, 0.26, 0.3, 0.2, 8, sx * 2.25, 0.2, sz * 2.25);
        P.cyl(C.red, 0.17, 0.19, 2.75, 8, sx * 2.25, 0.3 + 1.375, sz * 2.25);
        P.box(C.gold, 0.5, 0.14, 0.5, sx * 2.25, 2.86, sz * 2.25);
      }
    }
    // 창방(단청)
    for (const s of [1, -1]) {
      P.box(C.green, 4.9, 0.28, 0.2, 0, 2.72, s * 2.25);
      P.box(C.green, 0.2, 0.28, 4.9, s * 2.25, 2.72, 0);
      P.box(C.red, 4.9, 0.08, 0.24, 0, 2.9, s * 2.25);
      P.box(C.red, 0.24, 0.08, 4.9, s * 2.25, 2.9, 0);
      for (const x of [-1.5, -0.5, 0.5, 1.5]) {
        P.box(x * s > 0 ? C.blue : C.gold, 0.3, 0.16, 0.22, x, 2.72, s * 2.25);
        P.box(x * s > 0 ? C.gold : C.blue, 0.22, 0.16, 0.3, s * 2.25, 2.72, x);
      }
    }
    // 낮은 난간(뒤·양옆)
    const rails = [[0, -2.25, 0], [2.25, 0, PI / 2], [-2.25, 0, PI / 2]];
    for (const [x, z, yaw] of rails) {
      const R = new Part(B, x, 0.16, z, yaw);
      R.box(C.redD, 4.3, 0.08, 0.1, 0, 0.55, 0);
      R.box(C.redD, 4.3, 0.06, 0.08, 0, 0.2, 0);
      for (const dx of [-1.6, -0.8, 0, 0.8, 1.6]) R.box(C.redD, 0.08, 0.5, 0.08, dx, 0.28, 0);
    }
    plaque(P, 0, 2.7, 2.42, 1.5, 0.5, C.ink, C.gold, 0.15);
    addRoof(B, { a: 3.4, b: 3.4, y0: 3.0, rise: 1.9, lift: 0.75, sx: 4, sz: 4, color: C.tile, color2: C.tileL, edge: C.tileD, under: '#3a5a50', ridge: C.ridge, finial: 0.22 });
  },

  // 일주문 9 x 2 (지나다닐 수 있음)
  gate(B) {
    const P = new Part(B);
    for (const s of [1, -1]) {
      P.cyl(C.stone, 0.42, 0.5, 0.4, 8, s * 3.3, 0.2, 0);
      P.cyl(C.red, 0.3, 0.34, 4.0, 8, s * 3.3, 0.4 + 2.0, 0);
      P.box(C.gold, 0.8, 0.16, 0.8, s * 3.3, 4.45, 0);
      // 버팀 기둥
      for (const k of [1, -1]) P.cyl(C.redD, 0.1, 0.12, 3.3, 6, s * 3.3, 1.6, k * 0.75, [-k * 0.2, 0, 0]);
    }
    P.box(C.green, 7.6, 0.4, 0.3, 0, 4.15, 0);
    P.box(C.red, 7.8, 0.12, 0.36, 0, 4.4, 0);
    P.box(C.green, 7.2, 0.3, 0.24, 0, 3.55, 0);
    for (let i = 0; i < 9; i++) {
      const x = (i - 4) * 0.8;
      P.box(i % 2 ? C.blue : C.gold, 0.36, 0.2, 0.34, x, 4.15, 0);
      P.box(i % 2 ? C.red : C.blue, 0.3, 0.22, 0.5, x, 4.56, 0);
    }
    for (const s of [1, -1]) plaque(new Part(B, 0, 0, 0, s > 0 ? 0 : PI), 0, 3.86, 0.2, 2.0, 0.62, '#1f2f4a', C.gold, 0.14);
    addRoof(B, { a: 5.05, b: 1.95, y0: 4.7, rise: 1.45, lift: 0.8, sx: 6, sz: 2, color: C.tile, color2: C.tileL, edge: C.tileD, under: '#3a5a50', ridge: C.ridge });
  },

  // 우물
  well(B) {
    const P = new Part(B);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * PI * 2;
      B.box(0.78, 0.8, 0.26, i % 2 ? C.stone : C.stoneD, { pos: [Math.sin(a) * 0.86, 0.4, Math.cos(a) * 0.86], rot: [0, a, 0] });
      B.box(0.84, 0.1, 0.34, C.stoneL, { pos: [Math.sin(a) * 0.86, 0.84, Math.cos(a) * 0.86], rot: [0, a, 0] });
    }
    B.cyl(0.78, 0.78, 0.04, 8, C.water, { pos: [0, 0.5, 0], rot: [0, PI / 8, 0] });
    for (const s of [1, -1]) P.box(C.wood, 0.15, 2.5, 0.15, s * 1.08, 1.25, 0);
    P.box(C.wood, 2.5, 0.14, 0.14, 0, 2.3, 0);
    P.cyl(C.woodD, 0.14, 0.14, 0.3, 6, 0, 2.18, 0, [0, 0, PI / 2]);
    for (const s of [1, -1]) {
      P.box(C.thatchD, 2.9, 0.1, 1.0, 0, 2.72, s * 0.4, [s * 0.6, 0, 0], { color2: C.thatch });
    }
    P.box(shade(C.thatchD, -0.06), 3.0, 0.12, 0.2, 0, 3.0, 0);
    P.box(C.rope, 0.03, 1.05, 0.03, 0.15, 1.62, 0);
    P.cyl(C.woodL, 0.2, 0.15, 0.3, 7, 0.15, 1.0, 0);
    P.cyl(C.iron, 0.205, 0.205, 0.04, 7, 0.15, 1.08, 0);
  },

  // 당산나무: 굵은 줄기, 금줄과 오색 천, 돌 제단
  bigtree(B) {
    const bark = '#5d4433', barkL = '#7a5c44';
    B.tube([0, 0, 0], [0.1, 2.3, 0], 1.1, 0.78, 8, shade(bark, -0.06), { open: true, color2: barkL });
    B.tube([0.1, 2.3, 0], [-0.15, 4.4, 0.1], 0.78, 0.56, 8, barkL, { open: true });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * PI * 2 + 0.4;
      B.tube([Math.cos(a) * 0.6, 0.75, Math.sin(a) * 0.6], [Math.cos(a) * 1.9, -0.1, Math.sin(a) * 1.9], 0.36, 0.1, 5, bark);
    }
    const br = [[1, 0.2, 3.4, 2.6, 6.0, 0.5], [-0.9, 0.5, 3.2, -2.6, 5.7, 1.6], [0.2, -1, 3.7, 0.6, 6.2, -2.7], [-0.4, 0.9, 3.9, -0.9, 6.6, 2.6], [0, 0, 4.3, 0.2, 7.0, 0]];
    for (const [dx, dz, y0, x1, y1, z1] of br) B.tube([dx * 0.4 - 0.05, y0, dz * 0.4], [x1, y1, z1], 0.34, 0.14, 5, barkL, { open: true });
    const l0 = '#2c6532', l1 = '#7fbe55';
    rock(B, 3.3, l0, l1, [0, 8.0, 0], [1.15, 0.72, 1.1], 5, 1, 0.14);
    rock(B, 2.4, l0, l1, [3.1, 6.6, 0.6], [1.1, 0.7, 1.0], 6, 1, 0.14);
    rock(B, 2.3, l0, l1, [-3.0, 6.4, 1.8], [1.1, 0.7, 1.0], 7, 1, 0.14);
    rock(B, 2.4, l0, l1, [0.6, 6.7, -3.1], [1.0, 0.7, 1.1], 8, 1, 0.14);
    rock(B, 2.0, l0, l1, [-1.2, 7.0, 3.0], [1.0, 0.7, 1.0], 9, 0, 0.14);
    rock(B, 2.2, l0, l1, [0.3, 9.9, -0.2], [1.0, 0.7, 1.0], 10, 0, 0.14);
    // 금줄과 오색 천
    B.cyl(0.99, 1.02, 0.12, 8, C.rope, { pos: [0.05, 1.45, 0], rot: [0.03, PI / 8, 0.04] });
    const cloth = ['#d8412f', '#2f5fb8', '#f0c83a', '#f4efe2', '#2f8a5a'];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * PI * 2 + 0.2, hh = 0.5 + (i % 3) * 0.16;
      B.box(0.14, hh, 0.02, cloth[i % 5], { pos: [0.05 + Math.sin(a) * 1.03, 1.42 - hh / 2, Math.cos(a) * 1.03], rot: [0, a, 0] });
    }
    // 돌 제단과 작은 돌탑
    B.box(1.3, 0.22, 0.8, C.stone, { pos: [0, 0.11, 1.75], rot: [0, 0.06, 0] });
    B.box(1.0, 0.12, 0.6, C.stoneL, { pos: [0, 0.28, 1.75], rot: [0, -0.04, 0] });
    B.cyl(0.14, 0.1, 0.12, 6, '#e9e2d0', { pos: [-0.2, 0.4, 1.75] });
    rock(B, 0.2, C.stoneD, C.stone, [0.9, 0.12, 1.5], [1, 0.7, 1], 21);
    rock(B, 0.14, C.stoneD, C.stone, [0.9, 0.32, 1.5], [1, 0.7, 1], 22);
    rock(B, 0.09, C.stoneD, C.stone, [0.9, 0.46, 1.5], [1, 0.8, 1], 23);
  },

  // 석등
  lantern(B, Lm) {
    B.cyl(0.36, 0.4, 0.16, 6, C.stoneD, { pos: [0, 0.08, 0] });
    B.cyl(0.26, 0.34, 0.14, 6, C.stone, { pos: [0, 0.23, 0] });
    B.cyl(0.115, 0.14, 0.86, 6, C.stone, { pos: [0, 0.73, 0], color2: C.stoneL });
    B.cyl(0.32, 0.15, 0.16, 6, C.stone, { pos: [0, 1.24, 0] });
    B.cyl(0.34, 0.34, 0.06, 6, C.stoneL, { pos: [0, 1.35, 0] });
    B.cyl(0.235, 0.235, 0.38, 6, C.stoneD, { pos: [0, 1.57, 0] });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * PI * 2 + PI / 6;
      Lm.box(0.16, 0.24, 0.02, '#ffcf6a', { pos: [Math.sin(a) * 0.207, 1.57, Math.cos(a) * 0.207], rot: [0, a, 0], color2: '#fff0b0' });
    }
    // 지붕돌: 모서리가 살짝 들린 육각 지붕
    addLoft(B, [
      Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * PI * 2; return [Math.sin(a) * 0.5, 1.8, Math.cos(a) * 0.5]; }),
      Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * PI * 2; return [Math.sin(a) * 0.5, 1.72, Math.cos(a) * 0.5]; }),
      Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * PI * 2; return [Math.sin(a) * 0.2, 1.74, Math.cos(a) * 0.2]; }),
    ], (i) => (i === 0 ? C.stone : C.stoneD), 'out', true, 0, 0, 1.9);
    addLoft(B, [
      Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * PI * 2; return [Math.sin(a) * 0.5, 1.8, Math.cos(a) * 0.5]; }),
      Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * PI * 2; return [Math.sin(a) * 0.24, 1.9, Math.cos(a) * 0.24]; }),
      Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * PI * 2; return [Math.sin(a) * 0.06, 2.08, Math.cos(a) * 0.06]; }),
    ], (i) => (i === 0 ? C.stone : C.stoneL), 'up', true);
    B.ball(0.085, C.stoneL, { pos: [0, 2.13, 0] }, 0);
    B.cone(0.04, 0.12, 5, C.stoneL, { pos: [0, 2.26, 0] });
  },

  // 장승
  jangseung(B) {
    const P = new Part(B);
    const wood = '#7c5c3e', dark = '#4c3828';
    rock(B, 0.3, C.stoneD, C.stone, [0.22, 0.1, 0.1], [1, 0.6, 1], 31);
    rock(B, 0.26, C.stoneD, C.stone, [-0.24, 0.09, 0.0], [1, 0.6, 1], 32);
    rock(B, 0.24, C.stoneD, C.stone, [0.0, 0.08, -0.25], [1, 0.6, 1], 33);
    B.cyl(0.21, 0.25, 1.6, 8, shade(wood, -0.06), { pos: [0, 0.8, 0], rot: [0, PI / 8, 0], color2: wood });
    B.cyl(0.27, 0.22, 0.85, 8, wood, { pos: [0, 2.0, 0], rot: [0, PI / 8, 0], color2: shade(wood, 0.05) });
    P.box(C.paper, 0.17, 0.9, 0.02, 0, 0.95, 0.225);
    for (const [w, h, y] of [[0.11, 0.03, 1.3], [0.03, 0.12, 1.2], [0.12, 0.03, 1.08], [0.09, 0.08, 0.96], [0.03, 0.12, 0.82], [0.12, 0.03, 0.7], [0.08, 0.06, 0.6]]) P.box(C.ink, w, h, 0.012, 0, y, 0.238);
    P.box(dark, 0.5, 0.07, 0.12, 0, 2.2, 0.22, [0.3, 0, 0]);
    for (const s of [1, -1]) {
      P.cyl(C.paper, 0.08, 0.08, 0.05, 6, s * 0.115, 2.08, 0.235, [PI / 2, 0, 0]);
      P.box(C.ink, 0.05, 0.06, 0.02, s * 0.105, 2.08, 0.265);
    }
    P.box(shade(wood, 0.08), 0.08, 0.22, 0.1, 0, 1.97, 0.26, [-0.15, 0, 0]);
    P.box('#2a1612', 0.32, 0.1, 0.03, 0, 1.76, 0.235);
    for (let i = 0; i < 5; i++) P.box('#efe6cf', 0.045, 0.05, 0.02, (i - 2) * 0.06, i % 2 ? 1.74 : 1.78, 0.25);
    P.box(dark, 0.62, 0.05, 0.42, 0, 2.45, 0);
    P.cyl(dark, 0.17, 0.21, 0.18, 6, 0, 2.56, 0);
    P.box(C.rope, 0.5, 0.05, 0.5, 0, 1.55, 0, [0, PI / 4, 0]);
    P.box('#c0392b', 0.04, 0.2, 0.012, -0.12, 1.44, 0.24);
    P.box('#f4efe2', 0.04, 0.16, 0.012, 0.13, 1.46, 0.24);
  },

  // 돌탑
  cairn(B) {
    const layers = [[6, 0.34, 0.5, 0.2], [5, 0.3, 0.36, 0.6], [4, 0.26, 0.25, 0.96], [3, 0.22, 0.13, 1.28], [1, 0.22, 0, 1.58], [1, 0.13, 0, 1.84]];
    let seed = 40;
    for (const [n, r, rad, y] of layers) {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * PI * 2 + y * 2.1;
        const g = 0.5 + hash3(i, n, 7, seed) * 0.5;
        rock(B, r, mix(C.stoneD, '#6a6a66', g * 0.6), mix(C.stone, C.stoneL, g), [Math.cos(a) * rad, y, Math.sin(a) * rad], [1.15, 0.72, 1.0], seed++, 0, 0.2);
      }
    }
  },

  // 짐 상자
  crate(B) {
    const P = new Part(B);
    const crate = (Q, s, h) => {
      Q.box(C.woodL, s, h, s, 0, h / 2, 0);
      for (const sx of [1, -1]) for (const sz of [1, -1]) Q.box(C.wood, 0.09, h + 0.02, 0.09, sx * (s / 2 - 0.03), h / 2, sz * (s / 2 - 0.03));
      for (const sx of [1, -1]) {
        Q.box(C.wood, 0.08, 0.08, s + 0.03, sx * (s / 2 - 0.03), h - 0.03, 0);
        Q.box(C.wood, s + 0.03, 0.08, 0.08, 0, h - 0.03, sx * (s / 2 - 0.03));
        Q.box(C.wood, s * 1.25, 0.07, 0.03, 0, h / 2, sx * (s / 2 + 0.005), [0, 0, 0.62]);
      }
    };
    crate(new Part(B, -0.12, 0, -0.1, 0.12), 0.95, 0.8);
    crate(new Part(B, -0.2, 0.8, -0.12, 0.6), 0.55, 0.45);
    P.ball('#cdb88a', 0.34, 0.42, 0.3, 0.38, [1, 1.05, 0.9], 1);
    P.cyl('#b8a070', 0.06, 0.12, 0.14, 5, 0.42, 0.66, 0.38);
    P.box(C.rope, 0.26, 0.04, 0.26, 0.42, 0.6, 0.38, [0, 0.5, 0]);
  },

  // 나룻배 2.2 x 6 (용골 바닥이 y = -0.12)
  boat(B) {
    const P = new Part(B);
    const secs = [[-3.0, 0.35, 0.34, 0.62], [-2.4, 0.78, 0.06, 0.5], [-1.0, 1.05, -0.1, 0.46], [0.8, 1.05, -0.1, 0.46], [2.2, 0.72, 0.04, 0.52], [3.0, 0.2, 0.4, 0.72]];   // z, 반폭, 바닥 y, 뱃전 y
    const outer = secs.map(([z, w, yb, yt]) => [[-w, yt, z], [-w * 0.78, yb, z], [0, yb - 0.04, z], [w * 0.78, yb, z], [w, yt, z]]);
    const inner = secs.map(([z, w, yb, yt]) => [[-w + 0.09, yt, z], [-w * 0.78 + 0.09, yb + 0.1, z], [0, yb + 0.07, z], [w * 0.78 - 0.09, yb + 0.1, z], [w - 0.09, yt, z]]);
    addLoft(B, outer, (i, j) => (j === 2 ? '#5a3c28' : '#7a5236'), 'out', false, 0, 0, 0.9);
    addLoft(B, inner, () => '#9a7048', 'in', false, 0, 0, 0.9);
    // 뱃전(위 테두리), 앞뒤 막음
    for (const side of [0, 4]) addLoft(B, [outer.map((r) => r[side]), inner.map((r) => r[side])], () => '#5a3c28', 'up', false);
    for (const e of [0, secs.length - 1]) addLoft(B, [outer[e], inner[e]], () => '#5a3c28', 'out', false);
    P.box('#5a3c28', 0.5, 0.5, 0.12, 0, 0.52, 3.0, [-0.35, 0, 0]);
    P.box('#5a3c28', 0.8, 0.36, 0.1, 0, 0.5, -3.0, [0.3, 0, 0]);
    // 가로 널(앉는 자리), 바닥 널
    for (const [z, w] of [[-1.5, 1.9], [0.4, 2.0], [1.8, 1.55]]) P.box(C.woodL, w, 0.06, 0.32, 0, 0.34, z);
    P.box('#8a6440', 1.5, 0.04, 3.6, 0, 0.02, -0.2);
    // 노와 삿대, 밧줄
    B.tube([0.6, 0.44, -2.4], [0.9, 0.55, 1.2], 0.035, 0.03, 5, C.wood);
    B.box(0.16, 0.03, 0.62, C.woodL, { pos: [0.575, 0.43, -2.66], rot: [0.03, -0.085, 0] });
    B.tube([-0.7, 0.42, -1.6], [-0.5, 0.72, 2.9], 0.03, 0.02, 4, '#8a7a4a');
    P.cyl(C.rope, 0.2, 0.2, 0.09, 7, -0.35, 0.1, 2.2);
    P.cyl(C.wood, 0.06, 0.07, 0.5, 5, 0, 0.75, 2.75);
  },

  // 산신각 5 x 4: 붉은 기둥과 단청, 안쪽의 호랑이 그림과 촛불
  tigershrine(B, Lm) {
    const P = new Part(B);
    P.box(C.stoneD, 4.7, 0.2, 3.7, 0, 0.1, 0);
    P.box(C.stone, 4.2, 0.24, 3.2, 0, 0.32, -0.1);
    P.box(C.stone, 1.6, 0.14, 0.5, 0, 0.27, 1.72);
    P.box(C.stoneL, 1.6, 0.12, 0.4, 0, 0.14, 2.0);
    const y0 = 0.44, h = 2.1, zc = -0.35, W = 3.2, D = 2.2, zf = zc + D / 2;
    // 벽(뒤·옆), 앞은 트임
    P.box(C.plaster, W, h, 0.14, 0, y0 + h / 2, zc - D / 2);
    for (const s of [1, -1]) {
      P.box(C.plaster, 0.14, h, D, s * (W / 2), y0 + h / 2, zc);
      P.box(C.redD, 0.16, 0.6, D + 0.02, s * (W / 2), y0 + 0.3, zc);
      for (const k of [1, -1]) P.cyl(C.red, 0.13, 0.15, h, 8, s * (W / 2), y0 + h / 2, zc + (k * D) / 2);
      P.box(C.green, 0.22, 0.26, D + 0.3, s * (W / 2), y0 + h - 0.13, zc);
      P.box(C.redD, 0.9, 0.55, 0.1, s * (W / 2 - 0.5), y0 + 0.28, zf);
    }
    P.box(C.redD, W + 0.02, 0.6, 0.16, 0, y0 + 0.3, zc - D / 2);
    P.box(C.woodL, W - 0.1, 0.06, D - 0.1, 0, y0 + 0.03, zc);
    for (const z of [zf, zc - D / 2]) {
      P.box(C.green, W + 0.3, 0.26, 0.22, 0, y0 + h - 0.13, z);
      P.box(C.red, W + 0.4, 0.08, 0.26, 0, y0 + h + 0.04, z);
    }
    for (let i = 0; i < 7; i++) P.box([C.gold, C.blue, C.red][i % 3], 0.26, 0.15, 0.25, (i - 3) * 0.46, y0 + h - 0.13, zf);
    plaque(P, 0, y0 + h + 0.36, zf + 0.2, 1.3, 0.42, C.ink, C.gold, 0.2);
    // 호랑이 그림(산신도)
    const zb = zc - D / 2 + 0.09;
    P.box(C.gold, 1.86, 1.36, 0.03, 0, y0 + 1.25, zb);
    P.box('#f3ead2', 1.74, 1.24, 0.03, 0, y0 + 1.25, zb + 0.012);
    P.ball('#e8892a', 0.36, 0.15, y0 + 1.05, zb + 0.03, [1.5, 0.95, 0.12], 1);
    P.ball('#e8892a', 0.24, -0.42, y0 + 1.38, zb + 0.04, [1.05, 1, 0.14], 1);
    for (const s of [1, -1]) P.box('#e8892a', 0.1, 0.12, 0.03, -0.42 + s * 0.17, y0 + 1.62, zb + 0.04);
    for (const [x, r] of [[-0.1, 0.25], [0.15, -0.2], [0.4, 0.25]]) P.box(C.ink, 0.05, 0.4, 0.02, x, y0 + 1.1, zb + 0.08, [0, 0, r]);
    for (const s of [1, -1]) P.box(C.ink, 0.045, 0.05, 0.02, -0.42 + s * 0.09, y0 + 1.42, zb + 0.08);
    P.box('#f3ead2', 0.14, 0.07, 0.02, -0.42, y0 + 1.28, zb + 0.08);
    P.box('#e8892a', 0.5, 0.07, 0.03, 0.78, y0 + 1.2, zb + 0.04, [0, 0, 0.9]);
    P.box('#3f7a4a', 0.5, 0.3, 0.02, 0.6, y0 + 1.72, zb + 0.04, [0, 0, 0.2]);
    // 제단, 향로, 촛불
    P.box(C.red, 1.6, 0.5, 0.55, 0, y0 + 0.31, zc - 0.45);
    P.box(C.gold, 1.66, 0.05, 0.6, 0, y0 + 0.58, zc - 0.45);
    P.cyl('#8a7a4a', 0.12, 0.08, 0.14, 6, 0, y0 + 0.68, zc - 0.42);
    for (const s of [1, -1]) {
      P.cyl('#f4efe2', 0.035, 0.04, 0.22, 5, s * 0.55, y0 + 0.72, zc - 0.42);
      Lm.cone(0.04, 0.12, 5, '#ffb23a', { pos: [s * 0.55, y0 + 0.89, zc - 0.42], color2: '#fff0a0' });
    }
    // 앞마당의 작은 돌 등잔
    for (const s of [1, -1]) {
      P.cyl(C.stoneD, 0.12, 0.16, 0.5, 6, s * 1.9, 0.45, 1.4);
      P.cyl(C.stone, 0.2, 0.14, 0.08, 6, s * 1.9, 0.74, 1.4);
      Lm.cyl(0.11, 0.11, 0.14, 6, '#ffc45a', { pos: [s * 1.9, 0.85, 1.4], color2: '#fff0b0' });
      P.cone(C.stoneD, 0.24, 0.16, 6, s * 1.9, 1.0, 1.4);
    }
    addRoof(B, { a: 2.75, b: 2.25, y0: y0 + h + 0.08, rise: 1.45, lift: 0.7, sx: 4, sz: 3, color: C.tile, color2: C.tileL, edge: C.tileD, under: '#3a5a50', ridge: C.ridge, z: -0.1 });
  },
};

// ------------------------------------------------------------------ 다리·선착장
function buildDeck(deck, B) {
  const L = deck.len, W = deck.wid, pier = deck.kind === 'pier';
  const P = new Part(B);
  const n = Math.max(4, Math.round(L / 0.92)), pl = L / n;
  for (let i = 0; i < n; i++) {
    const k = hash3(i, 3, 11, 5);
    P.box(shade(C.plank, (k - 0.5) * 0.09), W, 0.14, pl - 0.035, 0, -0.07, -L / 2 + pl * (i + 0.5));
  }
  for (const x of [-(W / 2 - 0.45), 0, W / 2 - 0.45]) P.box(C.woodD, 0.24, 0.3, L, x, -0.29, 0);
  const span = pier ? 4.5 : 6.6;
  const np = Math.max(2, Math.round((L - 2) / span) + 1);
  for (let i = 0; i < np; i++) {
    const z = -L / 2 + 1 + ((L - 2) * i) / (np - 1);
    const px = W / 2 - (pier ? 0.05 : 0.4);
    for (const s of [1, -1]) {
      const tall = pier && (i + (s > 0 ? 0 : 1)) % 2 === 0;
      const top = pier ? (tall ? 1.0 : 0.12) : -0.3;
      P.cyl(C.woodD, 0.19, 0.22, top + 7.4, 6, s * px, (top - 7.4) / 2, z, null, { open: !pier, color2: C.wood });
      if (pier && tall) {
        P.cyl(C.rope, 0.215, 0.215, 0.16, 6, s * px, 0.62, z);
        P.cyl(C.wood, 0.14, 0.2, 0.08, 6, s * px, 1.04, z);
      }
    }
    P.box(C.woodD, W + (pier ? 0.5 : 0.1), 0.28, 0.3, 0, -0.58, z);
    P.box(C.wood, 0.12, 0.12, Math.hypot(2 * px, 3.2), 0, -2.4, z, [Math.atan2(3.2, 2 * px), PI / 2, 0]);
    P.box(C.wood, 0.12, 0.12, Math.hypot(2 * px, 3.2), 0, -2.4, z + 0.13, [-Math.atan2(3.2, 2 * px), PI / 2, 0]);
  }
  if (pier) {
    for (const s of [1, -1]) P.box(C.wood, 0.14, 0.12, L, s * (W / 2 - 0.2), 0.06, 0);
  } else {
    // 난간
    const rx = W / 2 - 0.12;
    const nr = Math.max(2, Math.round(L / 2.3));
    for (const s of [1, -1]) {
      for (let i = 0; i <= nr; i++) {
        const z = -L / 2 + 0.15 + ((L - 0.3) * i) / nr;
        const end = i === 0 || i === nr;
        const hh = end ? 1.4 : 1.08;
        P.box(C.redD, end ? 0.24 : 0.15, hh, end ? 0.24 : 0.15, s * rx, hh / 2, z);
        P.box(end ? C.gold : C.red, end ? 0.3 : 0.2, 0.07, end ? 0.3 : 0.2, s * rx, hh + 0.03, z);
        if (end) P.cone(C.redD, 0.17, 0.2, 4, s * rx, hh + 0.16, z, [0, PI / 4, 0]);
      }
      P.box(C.red, 0.11, 0.1, L - 0.3, s * rx, 0.95, 0);
      P.box(C.redD, 0.08, 0.08, L - 0.3, s * rx, 0.5, 0);
      P.box(C.wood, 0.1, 0.12, L, s * rx, 0.06, 0);
    }
  }
}

// ------------------------------------------------------------------ 만들기
const cache = new Map();

function makeGroup(entry, name) {
  const g = new THREE.Group();
  g.name = name;
  const main = new THREE.Mesh(entry.main, baseMaterial());
  main.name = 'body';
  main.castShadow = true;
  main.receiveShadow = true;
  g.add(main);
  if (entry.lamp) {
    const lamp = new THREE.Mesh(entry.lamp, lampMaterial());
    lamp.name = 'lamp';
    lamp.userData.lamp = true;
    g.add(lamp);
  }
  return g;
}

export function createStructure(kind) {
  let e = cache.get('s:' + kind);
  if (!e) {
    const fn = BUILD[kind] || BUILD.crate;
    const B = new Builder(), Lm = new Builder();
    fn(B, Lm);
    e = { main: B.build(), lamp: Lm.build() };
    cache.set('s:' + kind, e);
  }
  const g = makeGroup(e, kind);
  g.userData.kind = kind;
  return g;
}

export function createDeck(deck) {
  const key = 'd:' + deck.kind + ':' + deck.len + ':' + deck.wid;
  let e = cache.get(key);
  if (!e) {
    const B = new Builder();
    buildDeck(deck, B);
    e = { main: B.build(), lamp: null };
    cache.set(key, e);
  }
  const g = makeGroup(e, deck.id || deck.kind);
  g.userData.deck = deck.id || deck.kind;
  return g;
}

export const STRUCTURE_KINDS = Object.keys(BUILD);

// 캐시한 지오메트리를 모두 해제(게임 종료·핫 리로드용)
export function disposeStructures() {
  for (const e of cache.values()) { e.main.dispose(); if (e.lamp) e.lamp.dispose(); }
  cache.clear();
}

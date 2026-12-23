// 배경 소품(나무·바위·건물) 공용 도구: 잎 뭉치, 바위 덩어리, 줄기, 소품용 외곽선 재질.
//   nature.js / structures.js / engine/scatter.js 가 함께 쓴다.
import * as THREE from 'three';
import { mergeVertices, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { wind, makeToon, rng, WHITE_UV } from './util.js';

// ------------------------------------------------------------------ 엔진이 갱신하는 유니폼
// 카메라 가까이의 소품을 점점이 지우는 거리(scatter.setFade), 가까운 소품(고해상도) 구역(scatter.update)
export const fadeU = { uFadeNear: { value: 0 }, uFadeFar: { value: 0.001 }, uFadeHole: { value: new THREE.Vector4(0, 0, 1, 0) } };
// 지우기 셰이더 조각. depth: 조각의 카메라 거리 식.
//   ① 카메라 코앞의 것  ② 화면에서 캐릭터 둘레(uFadeHole.xy, 반지름 z)에 있고 캐릭터(거리 w)보다 앞에 있는 것
export const FADE_PARS = 'uniform float uFadeNear;\nuniform float uFadeFar;\nuniform vec4 uFadeHole;';
export const fadeGLSL = (depth) => `
	{
		float fdD = ${depth};
		float nf = smoothstep( uFadeNear, uFadeFar, fdD );
		if ( fdD < uFadeHole.w ) {
			float fdH = 1.0 - smoothstep( 0.5, 1.0, distance( gl_FragCoord.xy, uFadeHole.xy ) / uFadeHole.z );
			nf = min( nf, 1.0 - fdH * ( 1.0 - smoothstep( uFadeHole.w - 1.6, uFadeHole.w - 0.5, fdD ) ) * 0.88 );
		}
		if ( nf < 1.0 ) {
			float dn = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
			if ( dn > nf ) discard;
		}
	}`;
export const lodU = { uLodC: { value: new THREE.Vector3() }, uLodR: { value: 1e6 }, uLineR: { value: 1e6 } };   // uLineR: 외곽선을 그리는 반지름

// util.js 의 foliageMaterial() 과 같은 흔들림 값(외곽선이 잎과 똑같이 흔들려야 한다)
export const SWAY_TREE = { k: 0.014, y0: 1.4 };
export const SWAY_SOFT = { k: 0.03, y0: 1.6 };     // 버드나무
export const SWAY_BUSH = { k: 0.035, y0: 0.15 };   // 덤불

// util.js 의 SWAY 와 같은 식이어야 한다
const swayGLSL = (s) => `
	{
		#ifdef USE_INSTANCING
			vec3 swO = instanceMatrix[3].xyz;
		#else
			vec3 swO = modelMatrix[3].xyz;
		#endif
		float swH = max( 0.0, position.y - ${s.y0.toFixed(3)} );
		float swP = uTime * 1.25 + swO.x * 0.21 + swO.z * 0.17;
		float swA = swH * ${s.k.toFixed(4)};
		transformed.x += ( sin( swP + position.y * 0.6 ) + 0.4 * sin( swP * 2.3 + position.z * 1.7 ) ) * swA;
		transformed.z += ( cos( swP * 0.8 + position.x * 0.9 ) * 0.7 ) * swA;
	}`;

const _toons = new Map();
// 흔들림 값별 공유 셀 셰이딩 재질
export function swayMaterial(s) {
  const key = s.k + ':' + s.y0;
  let m = _toons.get(key);
  if (!m) { m = makeToon({ rim: 0.35, sway: { k: s.k, y0: s.y0 } }); _toons.set(key, m); }
  return m;
}

// 소품용 외곽선(뒤집힌 껍질). 인스턴싱·바람 흔들림·카메라 근처 지우기를 모두 따라간다.
//   thick: 두께(m, 10m 거리 기준), sway: 흔들림 값|null, fadeT: 물체 두께(m) — 앞면이 지워질 때 껍질 안쪽이 비치지 않게
//   lod: 가까운 구역 가장자리에서 선을 가늘게(멀리 있는 저해상도 모델과 자연스럽게 이어지도록)
const _outlines = new Map();
export function propOutline({ thick = 0.022, sway = null, fadeT = 3, lod = false, color = 0x3d3038 } = {}) {
  const key = [thick, sway ? sway.k + '/' + sway.y0 : '-', fadeT, lod, color].join(':');
  let m = _outlines.get(key);
  if (m) return m;
  m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, color });
  m.name = 'outline';
  const uThick = { value: thick };
  m.userData.thick = uThick;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uThick = uThick;
    sh.uniforms.uFadeNear = fadeU.uFadeNear;
    sh.uniforms.uFadeFar = fadeU.uFadeFar;
    sh.uniforms.uFadeHole = fadeU.uFadeHole;
    if (sway) sh.uniforms.uTime = wind.uTime;
    if (lod) { sh.uniforms.uLodC = lodU.uLodC; sh.uniforms.uLineR = lodU.uLineR; }
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uThick;${sway ? '\nuniform float uTime;' : ''}${lod ? '\nuniform vec3 uLodC;\nuniform float uLineR;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>${sway ? swayGLSL(sway) : ''}
	{
		vec4 olP = vec4( transformed, 1.0 );
		float olS = 1.0;
		#ifdef USE_INSTANCING
			olP = instanceMatrix * olP;
			olS = length( instanceMatrix[0].xyz );
		#endif
		float olD = -( modelViewMatrix * olP ).z;
		float olT = uThick * clamp( olD * 0.11, 0.6, 3.0 ) / olS;
		${lod ? `#ifdef USE_INSTANCING
			olT *= 1.0 - smoothstep( uLineR * 0.66, uLineR * 0.97, distance( instanceMatrix[3].xz, uLodC.xz ) );
		#endif` : ''}
		transformed += normalize( normal ) * olT;
	}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FADE_PARS)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>' + fadeGLSL(`1.0 / gl_FragCoord.w - ${fadeT.toFixed(2)}`));
  };
  m.customProgramCacheKey = () => 'propol:' + (sway ? sway.k + '/' + sway.y0 : '-') + ':' + fadeT + ':' + lod;
  _outlines.set(key, m);
  return m;
}

// ------------------------------------------------------------------ 잡음
export function hash3(x, y, z, seed) {
  let h = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791) ^ Math.imul(seed + 1, 2654435761);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  h ^= h >>> 13;
  return ((h >>> 0) % 100003) / 100003;
}
// 부드러운 3차원 값 잡음(0..1)
export function vnoise3(x, y, z, seed = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let u = x - xi, v = y - yi, w = z - zi;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const h = (a, b, c) => hash3(xi + a, yi + b, zi + c, seed);
  const x00 = h(0, 0, 0) + (h(1, 0, 0) - h(0, 0, 0)) * u, x10 = h(0, 1, 0) + (h(1, 1, 0) - h(0, 1, 0)) * u;
  const x01 = h(0, 0, 1) + (h(1, 0, 1) - h(0, 0, 1)) * u, x11 = h(0, 1, 1) + (h(1, 1, 1) - h(0, 1, 1)) * u;
  const y0 = x00 + (x10 - x00) * v, y1 = x01 + (x11 - x01) * v;
  return y0 + (y1 - y0) * w;
}
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ------------------------------------------------------------------ 단위 구(정점을 공유하는 정이십면체 분할)
// detail: 0 (20면) · 0.5 (32면) · 1 (80면) · 1.5 (128면) · 2 (320면)
const _ico = new Map();
function icoTemplate(detail) {
  let t = _ico.get(detail);
  if (!t) {
    const g = Number.isInteger(detail) ? new THREE.IcosahedronGeometry(1, detail) : new THREE.OctahedronGeometry(1, Math.floor(detail) + 1);
    g.deleteAttribute('normal');
    g.deleteAttribute('uv');
    const m = mergeVertices(g, 1e-4);
    g.dispose();
    t = { pos: Float32Array.from(m.attributes.position.array), idx: Array.from(m.index.array) };
    // 정점이 정확히 단위 구 위에 놓이도록
    for (let i = 0; i < t.pos.length; i += 3) {
      const l = Math.hypot(t.pos[i], t.pos[i + 1], t.pos[i + 2]) || 1;
      t.pos[i] /= l; t.pos[i + 1] /= l; t.pos[i + 2] /= l;
    }
    m.dispose();
    _ico.set(detail, t);
  }
  return t;
}
function rgb(c) { const k = new THREE.Color(c); return [k.r, k.g, k.b]; }
function finish(B, pos, nor, col, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(idx);
  B.add(g, null, {});
}

// ------------------------------------------------------------------ 잎 뭉치(수관)
// 겹친 타원체 여러 개의 '합집합 겉면'을 하나의 매끈한 곡면으로 만든다(중심에서 각 방향으로 가장 먼 겉면까지).
// 덩어리마다 법선을 따로 휘어 빛/그늘 경계가 뭉게뭉게한 조각 모양이 되고, 골짜기는 어둡게·위쪽은 밝게 칠한다.
//   blobs: [[x, y, z, r, sy = 1, sxz = 1], ...]   첫 덩어리가 중심(나머지는 이것과 겹쳐야 한다)
//   o: { c0 (아래/그늘 쪽), c1 (위), hi (밝은 잎 무더기|null), dark (골짜기·깊은 곳|null), center:[x,y,z]|null (법선을 휘는 중심),
//        bend 0..1, lump (울퉁불퉁), flat (밑면을 평평하게 0..1), detail (정이십면체 분할), lodDetail, seed, lod }
const _nv = new THREE.Vector3();
// 합집합 겉면의 정점 배열을 만든다. shrink < 1 이면 중심 쪽으로 줄인다(잎 카드 안쪽의 속 덩어리용).
function unionSurface(blobs, o, detail, shrink = 1) {
  const { hi = null, dark = null, bend = 0.5, lump = 0.1, flat = 0.2, seed = 1, hiAmt = 0.75, freq = 0.5 } = o;
  const c0 = rgb(o.c0), c1 = rgb(o.c1), ch = hi ? rgb(hi) : null, cd = dark ? rgb(dark) : null;
  let y0 = Infinity, y1 = -Infinity;
  for (const b of blobs) { const ry = b[3] * (b[4] ?? 1); y0 = Math.min(y0, b[1] - ry); y1 = Math.max(y1, b[1] + ry); }
  const O = o.origin || [blobs[0][0], blobs[0][1], blobs[0][2]];
  const C = o.center || [O[0], O[1] - (y1 - y0) * 0.2, O[2]];
  const yb = y0 + (y1 - y0) * flat;
  const t = icoTemplate(detail);
  const n = t.pos.length / 3;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  const te = new Float32Array(blobs.length);
  for (let i = 0; i < n; i++) {
    const dx = t.pos[i * 3], dy = t.pos[i * 3 + 1], dz = t.pos[i * 3 + 2];
    let best = 0, second = 0, bi = 0;
    for (let k = 0; k < blobs.length; k++) {
      const b = blobs[k], ax = b[3] * (b[5] ?? 1), ay = b[3] * (b[4] ?? 1);
      const ox = (O[0] - b[0]) / ax, oy = (O[1] - b[1]) / ay, oz = (O[2] - b[2]) / ax;
      const ex = dx / ax, ey = dy / ay, ez = dz / ax;
      const A = ex * ex + ey * ey + ez * ez, Bq = 2 * (ox * ex + oy * ey + oz * ez), Cq = ox * ox + oy * oy + oz * oz - 1;
      const disc = Bq * Bq - 4 * A * Cq;
      te[k] = disc < 0 ? -1 : (-Bq + Math.sqrt(disc)) / (2 * A);
      if (te[k] > best) { second = best; best = te[k]; bi = k; } else if (te[k] > second) second = te[k];
    }
    if (best <= 0) { best = blobs[0][3] * 0.3; te[0] = best; }
    const k = (1 + lump * (vnoise3(dx * 2.6 + 7.31, dy * 2.6 + 3.1, dz * 2.6 - 2.7, seed) - 0.5) * 2) * shrink;
    const px = O[0] + dx * best * k, pz = O[2] + dz * best * k;
    let py = O[1] + dy * best * k;
    if (py < yb) py = yb + (py - yb) * 0.3;
    pos[i * 3] = px; pos[i * 3 + 1] = py; pos[i * 3 + 2] = pz;
    const crease = 1 - sstep(0, 0.22, (best - second) / blobs[bi][3]);
    // 법선: 가까운 덩어리들의 바깥 방향을 부드럽게 섞고(골짜기에서 끊기지 않게), 수관 전체의 바깥 방향으로 휜다
    let nx = 0, ny = 0, nz = 0, hL = 0, ws = 0;
    const sig = 0.16 * blobs[bi][3];
    for (let q = 0; q < blobs.length; q++) {
      if (te[q] <= 0) continue;
      const w = Math.exp(-(best - te[q]) / sig);
      if (w < 0.01) continue;
      const b = blobs[q], ax = b[3] * (b[5] ?? 1), ay = b[3] * (b[4] ?? 1);
      _nv.set((px - b[0]) / (ax * ax), (py - b[1]) / (ay * ay), (pz - b[2]) / (ax * ax)).normalize();
      nx += _nv.x * w; ny += _nv.y * w; nz += _nv.z * w;
      hL += Math.min(1, Math.max(0, 0.5 + 0.5 * (py - b[1]) / ay)) * w; ws += w;
    }
    hL /= ws || 1;
    let l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    _nv.set(px - C[0], py - C[1], pz - C[2]).normalize();
    nx += (_nv.x - nx) * bend; ny += (_nv.y - ny) * bend; nz += (_nv.z - nz) * bend;
    l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    nor[i * 3] = nx; nor[i * 3 + 1] = ny; nor[i * 3 + 2] = nz;
    // 색: 위를 볼수록·높을수록 밝게, 골짜기와 아래쪽은 어둡게
    const hN = (py - y0) / Math.max(0.001, y1 - y0);
    const tt = sstep(0.2, 0.88, 0.4 * (0.5 + 0.5 * ny) + 0.28 * hN + 0.32 * hL);
    let cr = c0[0] + (c1[0] - c0[0]) * tt, cg = c0[1] + (c1[1] - c0[1]) * tt, cb = c0[2] + (c1[2] - c0[2]) * tt;
    const nz1 = vnoise3(px * freq + 11.3, py * freq * 1.3 + 4.7, pz * freq - 7.9, seed + 3);
    if (cd) {
      const kd = Math.min(1, crease * 0.6 + sstep(0.45, 0.85, 1 - nz1) * (1 - tt) * 0.55);
      cr += (cd[0] - cr) * kd; cg += (cd[1] - cg) * kd; cb += (cd[2] - cb) * kd;
    }
    if (ch) {
      const kh = sstep(0.46, 0.76, nz1) * sstep(0.45, 0.85, tt) * (1 - crease) * hiAmt;
      cr += (ch[0] - cr) * kh; cg += (ch[1] - cg) * kh; cb += (ch[2] - cb) * kh;
    }
    col[i * 3] = cr; col[i * 3 + 1] = cg; col[i * 3 + 2] = cb;
  }
  return { pos, nor, col, idx: t.idx, n, dirs: t.pos, O };
}

// 매끈한 한 덩어리 수관(멀리서 쓰는 저해상도 나무, 이끼 등)
export function canopy(B, blobs, o = {}) {
  const u = unionSurface(blobs, o, o.lod ? (o.lodDetail ?? 1) : (o.detail ?? 3));
  finish(B, u.pos, u.nor, u.col, u.idx);
}

// 잎이 달린 수관: 어두운 속 덩어리(B) + 겉면에 흩뿌린 잎 카드(K: Cards). 카드는 늘 카메라를 보며 잎 무더기 그림을 붙인다.
//   o: canopy 의 옵션 + { cards (카드 배치 분할, 2 → 92장·3 → 162장), size (카드 크기 m), cells (그림 칸 목록), inner (속 덩어리 분할),
//        core (속 덩어리 색|null → dark), out (겉면에서 띄우는 거리), skipBelow (-1..1, 이보다 아래를 보는 곳엔 카드 없음), jitter }
export function leafCanopy(B, K, blobs, o = {}) {
  const coreCol = o.core || o.dark || o.c0;
  const inner = unionSurface(blobs, { ...o, c0: coreCol, c1: mixRGB(coreCol, o.c0, 0.6), hi: null, dark: null }, o.inner ?? 1, o.shrink ?? 0.8);
  finish(B, inner.pos, inner.nor, inner.col, inner.idx);
  const u = unionSurface(blobs, o, o.cards ?? 2);
  const R = rng((o.seed ?? 1) * 7919 + 13);
  const size = o.size ?? 1.1, cells = o.cells || LEAF.round, out = o.out ?? 0.08, skip = o.skipBelow ?? -0.6, jit = o.jitter ?? 0.22;
  for (let i = 0; i < u.n; i++) {
    if (u.dirs[i * 3 + 1] < skip) { R(); R(); R(); R(); R(); continue; }
    const nx = u.nor[i * 3], ny = u.nor[i * 3 + 1], nz = u.nor[i * 3 + 2];
    const sz = size * (0.82 + 0.4 * R());
    const jx = (R() - 0.5) * jit, jy = (R() - 0.5) * jit, jz = (R() - 0.5) * jit;
    // 빛/그늘 경계가 잎 모양으로 들쭉날쭉하도록 법선을 조금 흩뜨린다
    _nv.set(nx + jx * 1.4, ny + jy * 1.4, nz + jz * 1.4).normalize();
    K.add([u.pos[i * 3] + nx * out + jx, u.pos[i * 3 + 1] + ny * out + jy, u.pos[i * 3 + 2] + nz * out + jz],
      [_nv.x, _nv.y, _nv.z], sz, cells[Math.floor(R() * cells.length) % cells.length], [u.col[i * 3], u.col[i * 3 + 1], u.col[i * 3 + 2]], (R() - 0.5) * (o.roll ?? 0.9));
  }
}
function mixRGB(a, b, t) { const x = new THREE.Color(a), y = new THREE.Color(b); return '#' + x.lerp(y, t).getHexString(); }

// ------------------------------------------------------------------ 잎 그림(코드로 그린 아틀라스)
// 가로 4칸 × 세로 2칸(각 256px) + 아래쪽 흰 띠(무늬 없는 정점용, WHITE_UV). 흰 잎 + 어두운 테두리 → 정점 색이 곱해진다.
export const LEAF = {
  round: [[0, 0], [1, 0]], pine: [[2, 0], [3, 0]], blossom: [[0, 1], [1, 1]], maple: [[2, 1]], small: [[3, 1]],
};
const AT_W = 1024, AT_H = 640, CELL = 256;
const RIM = '#5e5a78';
function leafPath(ctx, bx, by, ang, len, wid, at = 0.45, oval = 0) {
  const cs = Math.cos(ang), sn = Math.sin(ang);
  const tx = bx + cs * len, ty = by + sn * len;
  ctx.beginPath();
  if (oval > 0) {
    // 끝이 둥근 잎(몽실한 무더기): 밑동에서 벌어져 둥글게 돌아 끝만 살짝 뾰족하다
    const px = -sn * wid, py = cs * wid;
    const a1 = at * 0.55, a2 = 0.55 + 0.4 * oval;
    ctx.moveTo(bx, by);
    ctx.bezierCurveTo(bx + cs * len * a1 + px * 1.25, by + sn * len * a1 + py * 1.25, bx + cs * len * a2 + px * 1.2, by + sn * len * a2 + py * 1.2, tx, ty);
    ctx.bezierCurveTo(bx + cs * len * a2 - px * 1.2, by + sn * len * a2 - py * 1.2, bx + cs * len * a1 - px * 1.25, by + sn * len * a1 - py * 1.25, bx, by);
  } else {
    const mx = bx + cs * len * at, my = by + sn * len * at;
    const px = -sn * wid, py = cs * wid;
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(mx + px, my + py, tx, ty);
    ctx.quadraticCurveTo(mx - px, my - py, bx, by);
  }
  ctx.closePath();
}
const grey = (v) => { const k = Math.round(Math.min(1, Math.max(0, v)) * 255); return `rgb(${k},${k},${k})`; };
// 잎 무더기: 가운데에서 바깥으로 뻗은 잎들. 아래쪽 잎은 조금 어둡게(덩어리감)
function drawClump(ctx, ox, oy, R, o) {
  const cx = ox + 128, cy = oy + 130, maxR = 112;
  const leaves = [];
  for (let i = 0; i < o.n; i++) {
    const a = (i / o.n) * Math.PI * 2 + (R() - 0.5) * 0.6;
    const d = o.rIn * (0.25 + 0.75 * R()), dir = a + (R() - 0.5) * (o.spread ?? 0.7);
    let L = o.len * (0.78 + 0.44 * R());
    const bx = cx + Math.cos(a) * d, by = cy + Math.sin(a) * d * 0.92;
    // 칸 밖으로 나가지 않게
    for (let q = 0; q < 6; q++) { const tx = bx + Math.cos(dir) * L - cx, ty = by + Math.sin(dir) * L - cy; if (Math.hypot(tx, ty) <= maxR) break; L *= 0.9; }
    leaves.push({ bx, by, dir, L, W: o.wid * (0.8 + 0.4 * R()), ty: by + Math.sin(dir) * L });
  }
  ctx.lineJoin = 'round';
  ctx.fillStyle = ctx.strokeStyle = RIM;
  ctx.lineWidth = o.rim * 2;
  ctx.beginPath(); ctx.arc(cx, cy, o.rIn * 0.85, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  for (const l of leaves) { leafPath(ctx, l.bx, l.by, l.dir, l.L, l.W, o.at, o.oval); ctx.fill(); ctx.stroke(); }
  ctx.fillStyle = grey(0.84);
  ctx.beginPath(); ctx.arc(cx, cy, o.rIn * 0.85, 0, Math.PI * 2); ctx.fill();
  leaves.sort((a, b) => b.ty - a.ty);
  for (const l of leaves) {
    const v = 0.8 + 0.2 * Math.min(1, Math.max(0, (cy + 90 - l.ty) / 180));
    ctx.fillStyle = grey(v);
    leafPath(ctx, l.bx, l.by, l.dir, l.L, l.W, o.at, o.oval);
    ctx.fill();
    ctx.strokeStyle = `rgba(60,56,84,${o.ink ?? 0.2})`; ctx.lineWidth = 2; ctx.stroke();
  }
}
// 솔잎 무더기: 짧은 바늘잎이 부챗살로 뻗은 작은 다발 여러 개를 뒤에서 앞으로 겹쳐 쌓는다
function drawPine(ctx, ox, oy, R, n) {
  const cx = ox + 128, cy = oy + 134, tufts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + R() * 0.6, d = i % 3 === 0 ? 16 + 20 * R() : 46 + 22 * R();
    tufts.push({ x: cx + Math.cos(a) * d * 1.05, y: cy + Math.sin(a) * d * 0.72, r: 44 + 12 * R(), t: (R() - 0.5) * 0.5 });
  }
  tufts.sort((a, b) => a.y - b.y);
  const needles = (f, w, col) => {
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let k = 0; k < 12; k++) {
      const a = -Math.PI / 2 + f.t + (k / 11 - 0.5) * 3.5, l = f.r * (0.72 + 0.28 * Math.sin((k * 2.7 + f.x) * 1.3) * 0.5 + 0.14);
      ctx.moveTo(f.x, f.y); ctx.lineTo(f.x + Math.cos(a) * l, f.y + Math.sin(a) * l * 0.92);
    }
    ctx.stroke();
  };
  ctx.fillStyle = RIM; ctx.beginPath(); ctx.ellipse(cx, cy, 66, 46, 0, 0, 7); ctx.fill();
  for (const f of tufts) needles(f, 11.5, RIM);
  ctx.fillStyle = grey(0.76); ctx.beginPath(); ctx.ellipse(cx, cy, 64, 44, 0, 0, 7); ctx.fill();
  tufts.forEach((f, i) => {
    const v = 0.74 + 0.26 * (1 - i / tufts.length);
    needles(f, 9, grey(v * 0.84));
    needles({ ...f, y: f.y - 1 }, 4.5, grey(v));
  });
}
// 꽃 무더기(벚꽃): 다섯 장 꽃잎의 작은 꽃 여러 송이
function drawBlossom(ctx, ox, oy, R, n) {
  const cx = ox + 128, cy = oy + 128;
  const fl = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + R() * 0.8, d = i === 0 ? 0 : 38 + 40 * R();
    fl.push({ x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d * 0.9, r: 15 + 6 * R(), a0: R() * 6.28 });
  }
  const petals = (f, grow) => { for (let k = 0; k < 5; k++) { const a = f.a0 + (k / 5) * Math.PI * 2; ctx.beginPath(); ctx.arc(f.x + Math.cos(a) * f.r * 0.82, f.y + Math.sin(a) * f.r * 0.82, f.r * 0.78 + grow, 0, Math.PI * 2); ctx.fill(); } };
  ctx.fillStyle = RIM;
  ctx.beginPath(); ctx.arc(cx, cy, 52, 0, Math.PI * 2); ctx.fill();
  for (const f of fl) petals(f, 5);
  ctx.fillStyle = grey(0.86);
  ctx.beginPath(); ctx.arc(cx, cy, 50, 0, Math.PI * 2); ctx.fill();
  fl.sort((a, b) => b.y - a.y);
  for (const f of fl) {
    ctx.fillStyle = grey(0.9 + 0.1 * Math.min(1, Math.max(0, (cy + 70 - f.y) / 140)));
    petals(f, 0);
    ctx.fillStyle = 'rgba(190,120,150,0.55)';
    ctx.beginPath(); ctx.arc(f.x, f.y, f.r * 0.3, 0, Math.PI * 2); ctx.fill();
  }
}
// 단풍잎 무더기: 뾰족한 별 모양 잎
function drawMaple(ctx, ox, oy, R, n) {
  const cx = ox + 128, cy = oy + 128;
  const lv = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + R() * 0.7, d = i === 0 ? 0 : 36 + 34 * R();
    lv.push({ x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d * 0.9, r: 34 + 10 * R(), a0: R() * 6.28 });
  }
  const star = (f, grow) => {
    ctx.beginPath();
    for (let k = 0; k < 14; k++) {
      const a = f.a0 + (k / 14) * Math.PI * 2, r = (k % 2 ? f.r * 0.42 : f.r * (0.85 + 0.15 * ((k / 2) % 2))) + grow;
      const x = f.x + Math.cos(a) * r, y = f.y + Math.sin(a) * r;
      if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    }
    ctx.closePath(); ctx.fill();
  };
  ctx.fillStyle = RIM;
  ctx.beginPath(); ctx.arc(cx, cy, 50, 0, Math.PI * 2); ctx.fill();
  for (const f of lv) star(f, 5);
  ctx.fillStyle = grey(0.84);
  ctx.beginPath(); ctx.arc(cx, cy, 48, 0, Math.PI * 2); ctx.fill();
  lv.sort((a, b) => b.y - a.y);
  for (const f of lv) { ctx.fillStyle = grey(0.82 + 0.18 * Math.min(1, Math.max(0, (cy + 70 - f.y) / 140))); star(f, 0); }
}
let _atlas = null;
export function leafAtlas() {
  if (_atlas) return _atlas;
  const cv = document.createElement('canvas');
  cv.width = AT_W; cv.height = AT_H;
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, AT_W, AT_H);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, CELL * 2, AT_W, AT_H - CELL * 2);
  const R = rng(20241);
  // 둥근 잎 무더기 2종
  drawClump(ctx, 0, 0, R, { n: 12, rIn: 56, len: 58, wid: 27, rim: 3.5, spread: 0.5, oval: 1, ink: 0.16 });
  drawClump(ctx, CELL, 0, R, { n: 10, rIn: 52, len: 62, wid: 30, rim: 3.5, spread: 0.6, oval: 1, ink: 0.16 });
  // 솔잎 무더기 2종
  drawPine(ctx, CELL * 2, 0, R, 11);
  drawPine(ctx, CELL * 3, 0, R, 9);
  // 꽃 2종, 단풍, 작은 잎
  drawBlossom(ctx, 0, CELL, R, 8);
  drawBlossom(ctx, CELL, CELL, R, 7);
  drawMaple(ctx, CELL * 2, CELL, R, 8);
  drawClump(ctx, CELL * 3, CELL, R, { n: 9, rIn: 50, len: 60, wid: 26, rim: 4, spread: 0.6, oval: 0.6 });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  _atlas = tex;
  return tex;
}

// 잎 카드 재질: 셀 셰이딩 + 잎 그림(알파 테스트) + 카드가 늘 카메라를 보도록 펼치기 + 잎 떨림
const _leafMats = new Map();
// 같은 나무라도 서 있는 자리에 따라 빛깔이 다르다: 볕바른 노란 기 ↔ 그늘진 푸른 기
export const TREE_TINT = `
	#ifdef USE_INSTANCING
	{
		vec2 tnP = instanceMatrix[3].xz;
		float tnA = fract( sin( dot( floor( tnP * 4.0 ), vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ), tnB = 0.5 + 0.5 * sin( tnP.x * 0.043 + sin( tnP.y * 0.031 ) * 2.0 );
		float tnK = tnA * 0.6 + tnB * 0.4;
		vColor.rgb *= mix( vec3( 0.8, 0.93, 1.1 ), vec3( 1.2, 1.05, 0.8 ), tnK ) * ( 0.9 + 0.2 * fract( tnA * 7.3 ) );
	}
	#endif`;
export function leafMaterial(s = SWAY_TREE) {
  const key = s.k + ':' + s.y0;
  let m = _leafMats.get(key);
  if (m) return m;
  m = makeToon({ rim: 0.25, sway: { k: s.k, y0: s.y0 }, map: leafAtlas(), alphaTest: 0.42, detail: { s: 0.5, a: 0.34, w: 0.28, y: 0.3 }, trans: 0.55 });
  m.name = 'leaf';
  const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey;
  m.onBeforeCompile = (sh, r) => {
    prev.call(m, sh, r);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aCard;')
      .replace('#include <color_vertex>', '#include <color_vertex>' + TREE_TINT)
      .replace('#include <project_vertex>', `#include <project_vertex>
	{
		float cdS = 1.0;
		#ifdef USE_INSTANCING
			cdS = length( instanceMatrix[0].xyz );
		#endif
		float cdA = sin( uTime * 2.1 + position.x * 3.1 + position.z * 2.7 + position.y * 1.3 ) * 0.07;
		vec2 cdO = vec2( aCard.x * cos( cdA ) - aCard.y * sin( cdA ), aCard.x * sin( cdA ) + aCard.y * cos( cdA ) );
		mvPosition.xy += cdO * cdS;
		gl_Position = projectionMatrix * mvPosition;
	}`);
  };
  m.customProgramCacheKey = () => 'leaf:' + prevKey.call(m);
  _leafMats.set(key, m);
  return m;
}

// 잎 카드 모음. add(중심, 법선, 크기, 그림 칸 [열, 행], 색 [r,g,b], 기울기) → build() 로 지오메트리
export class Cards {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.uv = []; this.card = []; this.idx = []; this.count = 0; }
  add(p, n, size, cell, c, roll = 0) {
    const h = size / 2, cr = Math.cos(roll), sr = Math.sin(roll);
    const pad = 0.006;
    const u0 = cell[0] * CELL / AT_W + pad, u1 = (cell[0] + 1) * CELL / AT_W - pad;
    const v1 = 1 - cell[1] * CELL / AT_H - pad, v0 = 1 - (cell[1] + 1) * CELL / AT_H + pad;
    const corners = [[-h, -h, u0, v0], [h, -h, u1, v0], [h, h, u1, v1], [-h, h, u0, v1]];
    const base = this.count * 4;
    for (const [x, y, u, v] of corners) {
      this.pos.push(p[0], p[1], p[2]);
      this.nor.push(n[0], n[1], n[2]);
      this.col.push(c[0], c[1], c[2]);
      this.uv.push(u, v);
      this.card.push(x * cr - y * sr, x * sr + y * cr);
    }
    this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    this.count++;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aCard', new THREE.Float32BufferAttribute(this.card, 2));
    g.setIndex(this.idx);
    return g;
  }
}
// 줄기·속 덩어리(uv 없는 지오메트리들)와 잎 카드를 한 지오메트리로 합친다. reach: 카드가 펼쳐지는 만큼 경계를 넓힌다
export function joinLeaves(solids, cards, reach = 1) {
  const list = [];
  for (const g of solids) {
    if (!g) continue;
    const n = g.attributes.position.count;
    const uv = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { uv[i * 2] = WHITE_UV[0]; uv[i * 2 + 1] = WHITE_UV[1]; }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('aCard', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    list.push(g);
  }
  if (cards && cards.count) list.push(cards.build());
  const m = mergeGeometries(list, false);
  for (const g of list) g.dispose();
  m.computeBoundingBox();
  m.boundingBox.expandByScalar(reach);
  m.computeBoundingSphere();
  m.boundingSphere.radius += reach;
  return m;
}

// ------------------------------------------------------------------ 바위
// 구를 여러 평면으로 깎아 넓적한 면이 있는 바위를 만든다(면은 평평하고 모서리는 둥글게 이어진다).
//   o: { p:[x,y,z], r, s:[x,y,z], detail, seed, cuts, c0 (아래), c1 (위), moss|null, mossAmt, rough, rot (y 회전) }
export function rockBlob(B, o = {}) {
  const { p = [0, 0, 0], r = 1, s = [1, 1, 1], detail = 1, seed = 1, cuts = 7, moss = null, mossAmt = 0.45, rough = 0.05, rot = 0 } = o;
  const c0 = rgb(o.c0 || '#7d8088'), c1 = rgb(o.c1 || '#c4c6be'), cm = moss ? rgb(moss) : null;
  const t = icoTemplate(detail);
  const n = t.pos.length / 3;
  const planes = [];
  for (let k = 0; k < cuts; k++) {
    const a = hash3(k, 1, 7, seed) * Math.PI * 2, e = (hash3(k, 2, 7, seed) * 1.5 - 0.45);      // 고도: 아래쪽은 덜 깎는다
    const ce = Math.cos(e);
    planes.push([Math.cos(a) * ce, Math.sin(e), Math.sin(a) * ce, 0.6 + 0.32 * hash3(k, 3, 7, seed)]);
  }
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  const cr0 = Math.cos(rot), sr0 = Math.sin(rot);
  for (let i = 0; i < n; i++) {
    const dx = t.pos[i * 3], dy = t.pos[i * 3 + 1], dz = t.pos[i * 3 + 2];
    let rad = 1;
    for (const pl of planes) {
      const dn = dx * pl[0] + dy * pl[1] + dz * pl[2];
      if (dn > 0.05) rad = Math.min(rad, pl[3] / dn);
    }
    rad *= 1 + rough * (vnoise3(dx * 2.3 + 5.1, dy * 2.3, dz * 2.3 - 3.3, seed) - 0.5) * 2;
    const x = dx * rad * r * s[0], y = dy * rad * r * s[1], z = dz * rad * r * s[2];
    pos[i * 3] = p[0] + x * cr0 + z * sr0; pos[i * 3 + 1] = p[1] + y; pos[i * 3 + 2] = p[2] - x * sr0 + z * cr0;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(t.idx);
  g.computeVertexNormals();
  const nor = g.attributes.normal.array;
  const ry = r * s[1];
  for (let i = 0; i < n; i++) {
    const px = pos[i * 3], py = pos[i * 3 + 1], pz = pos[i * 3 + 2], ny = nor[i * 3 + 1];
    const hN = (py - (p[1] - ry)) / (2 * ry);
    const tt = sstep(0.2, 0.9, 0.55 * (0.5 + 0.5 * ny) + 0.45 * hN + (vnoise3(px * 1.7, py * 1.7, pz * 1.7, seed + 9) - 0.5) * 0.25);
    let cr = c0[0] + (c1[0] - c0[0]) * tt, cg = c0[1] + (c1[1] - c0[1]) * tt, cb = c0[2] + (c1[2] - c0[2]) * tt;
    if (cm) {
      const km = sstep(0.35, 0.75, ny) * sstep(1 - mossAmt - 0.12, 1 - mossAmt + 0.12, vnoise3(px * 1.1 + 2.2, py * 0.6, pz * 1.1 - 6.1, seed + 5));
      cr += (cm[0] - cr) * km; cg += (cm[1] - cg) * km; cb += (cm[2] - cb) * km;
    }
    col[i * 3] = cr; col[i * 3 + 1] = cg; col[i * 3 + 2] = cb;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  B.add(g, null, {});
}

// ------------------------------------------------------------------ 줄기·가지
// 굽은 줄기를 매끈한 관으로. pts: [[x, y, z, r], ...] (아래 → 위)
//   o: { seg, c0 (밑), c1 (끝), streak (세로 결 색|null), cap ('round'|'flat'|null), ref }
const _ca = new THREE.Color(), _cb = new THREE.Color();
export function limb(B, pts, o = {}) {
  const n = pts.length;
  const cols = pts.map((_, i) => { _ca.set(o.c0 || '#6b4a35'); _cb.set(o.c1 || o.c0 || '#6b4a35'); return '#' + _ca.lerp(_cb, n > 1 ? i / (n - 1) : 0).getHexString(); });
  const dark = o.streak ? cols.map((c) => { _ca.set(c); _cb.set(o.streak); return '#' + _ca.lerp(_cb, 0.55).getHexString(); }) : null;
  const seg = o.seg ?? 6;
  const rings = pts.map((p, i) => ({ p: [p[0], p[1], p[2]], r: p[3], col: cols[i] }));
  const sd = o.seed ?? 1;
  return B.sweep(rings, {
    seg, ref: o.ref, capEnd: o.cap === undefined ? 'round' : o.cap, capStart: o.capStart ?? null, capSeg: 2,
    colorFn: dark ? (a, i) => (hash3(Math.round((a / (Math.PI * 2)) * seg), i, 3, sd) > 0.62 ? dark[i] : null) : null,
  });
}

// 길쭉한 잎(양 끝이 뾰족한 납작한 방추). base 에서 dir 쪽으로 len 만큼. bow > 0 이면 끝이 아래로 처진다.
const _q = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0), _d = new THREE.Vector3();
export function blade(B, base, dir, len, wid, c0, c1, o = {}) {
  const thin = o.thin ?? 0.22, bow = o.bow ?? 0, at = o.at ?? 0.38;
  const g = new THREE.BufferGeometry();
  const w = wid, tk = wid * thin;
  // 밑(0), 허리 고리 4점, 끝
  const P = [0, 0, 0, w, len * at, 0, 0, len * at, tk, -w, len * at, 0, 0, len * at, -tk, 0, len, 0];
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1, 5, 2, 1, 5, 3, 2, 5, 4, 3, 5, 1, 4]);
  _d.set(dir[0], dir[1], dir[2]).normalize();
  _q.setFromUnitVectors(_up, _d);
  g.applyQuaternion(_q);
  if (bow) {
    const pa = g.attributes.position;
    for (let i = 0; i < pa.count; i++) {
      const tt = (i === 0 ? 0 : i === 5 ? 1 : at);
      pa.setY(i, pa.getY(i) - bow * len * tt * tt);
    }
  }
  g.translate(base[0], base[1], base[2]);
  g.computeVertexNormals();
  // 잎은 얇아서 위/아래 면의 법선이 거의 반대다. 위쪽으로 휘어 양면이 비슷하게 밝도록 한다.
  const nor = g.attributes.normal;
  for (let i = 0; i < nor.count; i++) {
    _nv.set(nor.getX(i), nor.getY(i) + (o.up ?? 0.9), nor.getZ(i)).normalize();
    nor.setXYZ(i, _nv.x, _nv.y, _nv.z);
  }
  const a = rgb(c0), b = rgb(c1 || c0);
  const col = new Float32Array(18);
  for (let i = 0; i < 6; i++) {
    const tt = i === 0 ? 0 : i === 5 ? 1 : 0.55;
    col[i * 3] = a[0] + (b[0] - a[0]) * tt; col[i * 3 + 1] = a[1] + (b[1] - a[1]) * tt; col[i * 3 + 2] = a[2] + (b[2] - a[2]) * tt;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  B.add(g, null, {});
}

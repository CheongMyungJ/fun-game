// 만화 얼굴을 인물에 단다: 머리뼈를 따라 움직이는 그물 하나(살·눈·눈매·눈썹·입·목·테두리 선), 깜빡임과 표정, 눈길.
import * as THREE from 'three';
import { toonData } from './toondata.js';
import { HEAD_K, MIDT, PLANE, TOON_EXPR, fromTouch, mapAt, pose, toonMap, warper } from './toonface.js';
import { CELL, toonTexture, toonUV } from './toonskin.js';
import { makeToon } from './util.js';

const PI = Math.PI, clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
const LIVE = 1024, SHARP = 2048, PLAIN = 512, DEAR = 1024, CLOSE = 4, close = [];           // 그림의 크기: 빚는 동안, 꾸미기 거울, 들판, 가까이 마주 볼 때(가장 요즘 본 몇 사람만)
// 머리뼈에서 본 두 눈 사이의 자리(남, 여)
const EYE = [[0, 0.1616, 0.04], [0, 0.1557, 0.0346]];
// 머리의 가운데(머리뼈 기준). 머리카락·모자·귀·사슬이 모두 여기를 기준으로 삼는다
export const toonCenter = (fem) => { const e = EYE[fem ? 1 : 0], k = HEAD_K[fem ? 1 : 0]; return [0, e[1] + MIDT[1] * k, e[2] + MIDT[2] * k]; };

// ---- 나눠 쓰는 자료: 점마다의 그림 자리와 갈래, 세 단계 면
const NS = 18, NR = 9, frames = {};          // 목: 한 바퀴의 점, 고리 수
const NAPE = [12, -6, -24, -38, -50, -60, -72, -90], NC = 14;          // 귀 뒤와 목덜미의 살: 높이마다의 각도, 귀에서 귀까지의 칸 수(머리카락 밑으로 얼굴 속이 비치지 않게 막는다)
function frame(fem) {
  const q = fem ? 'f' : 'm'; if (frames[q]) return frames[q]; const F = toonData().faces[q], n = F.n, skin = []; for (let i = 0; i < n; i++) if (!F.kind[i]) skin.push(i);
  const neck0 = n, line0 = n + (NS + 1) * NR, cap0 = line0 + skin.length + (NS + 1) * NR, N = cap0 + NAPE.length * (NC + 1), uv = new Float32Array(N * 2), face = new Float32Array(N * 3), o = [0, 0], lay = [0, 0, 0, 1, 2, 3, 4, 3], back = new Int32Array(n).fill(-1);
  // aFace: x 갈래(0 살, 1 눈·눈썹·입속, 2 테두리 선, 3 목), y 눈길을 따라가는 정도, z 앞으로 나와 보이는 겹
  for (let i = 0; i < n; i++) { const k = F.kind[i]; toonUV(k, F.uv[i * 2], F.uv[i * 2 + 1], o); uv.set(o, i * 2); face.set([k ? 1 : 0, k === 3 || k === 4 ? 1 : 0, lay[k]], i * 3); }
  const flat = [CELL.flat[0] + CELL.flat[2] / 2, CELL.flat[1] + CELL.flat[3] / 2]; for (let i = neck0; i < line0; i++) { uv.set(flat, i * 2); face[i * 3] = 3; }
  skin.forEach((v, i) => { back[v] = line0 + i; uv.set(uv.subarray(v * 2, v * 2 + 2), (line0 + i) * 2); face[(line0 + i) * 3] = 2; }); const nl = line0 + skin.length; for (let i = nl; i < N; i++) { uv.set(flat, i * 2); face[i * 3] = i < cap0 ? 2 : 0; } const capI = []; for (let r = 0; r < NAPE.length - 1; r++) for (let c = 0; c < NC; c++) { const a = cap0 + r * (NC + 1) + c, b = a + NC + 1; capI.push(a, b, a + 1, a + 1, b, b + 1); }
  // 앞얼굴의 가운데(코·입술)에는 선을 두르지 않는다
  const P = F.pos, bare = (v) => P[v * 3 + 2] > -0.005 && Math.abs(P[v * 3]) < 0.046 && P[v * 3 + 1] > -0.082, tube = (at) => { const out = []; for (let r = 0; r < NR - 1; r++) for (let s = 0; s < NS; s++) { const a = at + r * (NS + 1) + s, b = a + NS + 1; out.push(a, a + 1, b, a + 1, b + 1, b); } return out; };
  const levels = F.lv.map((L, l) => { const out = [...tube(neck0), ...capI], line = []; for (let i = 0; i < L.length; i += 3) { const t = [L[i], L[i + 1], L[i + 2]]; if (!F.kind[t[0]] && l < 2 && !t.some(bare)) line.push(...t.map((v) => back[v])); } if (l < 2) out.push(...line, ...tube(nl)); out.push(...L); return new THREE.BufferAttribute(new Uint16Array(out), 1); });
  // 그림자에는 테두리와 눈이 들지 않는다
  const L2 = F.lv[2], cast = [...tube(neck0), ...capI]; for (let i = 0; i < L2.length; i += 3) if (!F.kind[L2[i]]) cast.push(L2[i], L2[i + 1], L2[i + 2]);
  const front = []; for (let i = 0; i < F.lv[0].length; i += 3) { const t = [F.lv[0][i], F.lv[0][i + 1], F.lv[0][i + 2]]; if (!F.kind[t[0]] && !F.ear[t[0]] && t.every((v) => P[v * 3 + 2] > -0.06)) front.push(t); }
  return (frames[q] = { q, F, n, N, skin, neck0, line0, nl, cap0, uvA: new THREE.BufferAttribute(uv, 2), faceA: new THREE.BufferAttribute(face, 3), levels, cast: new THREE.BufferAttribute(new Uint16Array(cast), 1), front, tris: F.lv[0] });
}

// real: { w: 막대의 세기, look: 그림 설정, base: 바탕 표정, fem }, place: { hc 머리 가운데(머리뼈 기준), yN 목뼈 높이, neck 목 굵기, k 머리 크기 }
export class ToonHead {
  constructor(real, place, R, fine) {
    this.at = place; this.R = R; this.fine = fine; this.sheets = {}; const F = (this.F = frame(real.fem)), g = this.geometry = new THREE.BufferGeometry(); this.N = F.N; this.fem = real.fem;
    for (const [k, n] of [['position', 3], ['normal', 3], ['aBlink', 3], ['skinWeight', 4]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(F.N * n), n)); g.setAttribute('uv', F.uvA); g.setAttribute('aFace', F.faceA); g.setIndex(F.levels[0]); this.set(real);
  }
  bones(rig) { const N = this.N, si = new Uint16Array(N * 4); for (let i = 0; i < N; i++) { si[i * 4] = rig.index.head; si[i * 4 + 1] = rig.index.chest; } this.geometry.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); }
  // 모양과 그림을 (다시) 짓는다. live: 막대를 끄는 중(작은 판에 얼른 그린다)
  set(real, live) {
    const look = JSON.stringify([real.look, real.fem]), size = live ? LIVE : this.fine ? SHARP : this.near ? DEAR : PLAIN; this.real = real;
    if (look !== this.lookKey || (!live && this.sheet?.S !== size)) { this.lookKey = look; const t = (this.sheets[size] ||= Object.assign(toonTexture(size), { S: size })); if (t.key !== look) { t.key = look; t.paint({ ...real.look, fem: real.fem }); } this.sheet = t; }
    const shape = JSON.stringify([real.w, real.base, real.fem]); if (shape === this.shapeKey) return; this.shapeKey = shape; const g = this.geometry, N = this.N, F = this.F, K = this.K = HEAD_K[real.fem ? 1 : 0] * (this.at.k || 1);
    this.warp = warper(real.w || {}, real.fem); this.map = toonMap(real.fem, this.warp, K / this.R); this.exprs = new Map(); this.base = this._fill(pose(F.F, real.base || {})); g.attributes.position.array.set(this.base);
    this._normals(this.base, g.attributes.normal.array); const W = g.attributes.skinWeight.array, y0 = this.at.yN; for (let i = 0; i < N; i++) { const nk = (i >= F.neck0 && i < F.line0) || (i >= F.nl && i < F.cap0), k = nk ? ss(y0 - 0.005, y0 + 0.06, this.base[i * 3 + 1]) : 1; W[i * 4] = k; W[i * 4 + 1] = 1 - k; }
    g.attributes.aBlink.array.set(this.delta({ m: { EYE_Close: 1 } })); for (const k of ['position', 'normal', 'aBlink', 'skinWeight']) g.attributes[k].needsUpdate = true; g.computeBoundingSphere();
  }
  // 얼굴이 화면에 크게 잡히면 촘촘한 그림으로 바꾸고, 오래전에 본 사람은 성긴 그림으로 되돌린다
  closer() { if (this.fine) return; const i = close.indexOf(this); if (i >= 0) close.splice(i, 1); close.push(this); if (!this.near) { this.near = true; this.set(this.real); } while (close.length > CLOSE) { const h = close.shift(); h.near = false; h.set(h.real); h.drop(DEAR); } }
  drop(size) { const t = this.sheets[size]; if (t && t !== this.sheet) { t.tex.dispose(); t.cv.width = t.cv.height = 1; delete this.sheets[size]; } }
  // 자료 좌표 → 게임 좌표(m, 발끝이 0)
  put(x, y, z, k, ear, out) { const { hc, yN } = this.at, K = this.K; this.warp(x, y, z, k, ear, out); out[0] *= K; out[1] = yN + hc[1] + (out[1] - MIDT[1]) * K; out[2] = hc[2] + (out[2] - MIDT[2]) * K; return out; }
  _fill(P) {
    const { F, n, N, neck0, line0, nl, skin } = this.F, out = new Float32Array(N * 3), o = [0, 0, 0]; for (let i = 0; i < n; i++) { this.put(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], F.kind[i], F.ear[i], o); out.set(o, i * 3); }
    // 목: 옷깃 속에서 시작해 턱 밑으로 들어간다. 아래는 가슴 앞쪽으로 완만하게 퍼진다
    const { yN, neck, hc } = this.at, jaw = this.put(0, -0.085, -0.02, 0, 0, o)[1], y0 = yN - 0.05, y1 = jaw + 0.07, w = neck * 0.92, top = hc[2] + 0.03 * this.K;
    for (let r = 0; r < NR; r++) { const t = r / (NR - 1), y = lerp(y0, y1, t), low = 1 - ss(0, 0.4, t), rx = w * (lerp(1, 0.7, ss(0.05, 0.6, t)) + 0.4 * ss(0.45, 0.9, t)), cz = lerp(-0.036, top, t); for (let s = 0; s <= NS; s++) { const a = (s / NS) * PI * 2, sx = Math.sin(a), sz = Math.cos(a), f = Math.max(0, sz), i = (neck0 + r * (NS + 1) + s) * 3; out[i] = sx * rx * (1 + 0.12 * low * low); out[i + 1] = y; out[i + 2] = cz + sz * rx * (sz < 0 ? 1.04 + 0.95 * ss(0.12, 0.7, t) : 1.02 - 0.3 * ss(0.5, 1, t)) + f * 0.016 * low; } }
    NAPE.forEach((el, r) => { for (let c = 0; c <= NC; c++) { const a = PI * (0.462 + (1.076 * c) / NC), e = (el * PI) / 180, i = (this.F.cap0 + r * (NC + 1) + c) * 3; mapAt(this.map, Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e), o); const fit = 0.97 * (1 - (el < -30 ? ss(-36, -80, el) * 0.3 * ss(0.54, 0.8, Math.min(a, PI * 2 - a) / PI) : 0)) - (c && c < NC ? 0 : 0.02); for (let k = 0; k < 3; k++) out[i + k] = o[k] * this.R * fit + hc[k] + (k === 1 ? yN : 0); } });
    skin.forEach((v, i) => { out.copyWithin((line0 + i) * 3, v * 3, v * 3 + 3); }); out.copyWithin(nl * 3, neck0 * 3, line0 * 3); return out;
  }
  // 빛을 받는 방향: 얼굴은 눈·코의 잔굴곡을 지우고 매끈한 공처럼, 귀와 목은 본디 모양대로. 테두리 선은 본디 모양을 따라 부푼다
  _normals(P, out) {
    const { F, n, neck0, line0, nl, skin, tris } = this.F, raw = new Float32Array(n * 3), [hx, hy, hz] = [0, this.at.yN + this.at.hc[1], this.at.hc[2]], K = this.K; void hx;
    for (let i = 0; i < tris.length; i += 3) { const a = tris[i] * 3, b = tris[i + 1] * 3, c = tris[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const q of [a, b, c]) { raw[q] += x; raw[q + 1] += y; raw[q + 2] += z; } }
    this.weld ||= seams(F); for (const L of this.weld) { let x = 0, y = 0, z = 0; for (const v of L) { x += raw[v * 3]; y += raw[v * 3 + 1]; z += raw[v * 3 + 2]; } for (const v of L) { raw[v * 3] = x; raw[v * 3 + 1] = y; raw[v * 3 + 2] = z; } }
    for (let i = 0; i < n; i++) { let l = Math.hypot(raw[i * 3], raw[i * 3 + 1], raw[i * 3 + 2]) || 1, x = raw[i * 3] / l, y = raw[i * 3 + 1] / l, z = raw[i * 3 + 2] / l; raw[i * 3] = x; raw[i * 3 + 1] = y; raw[i * 3 + 2] = z; if (F.kind[i]) { x = 0; y = 0; z = 1; } else if (!F.ear[i]) { const sx = P[i * 3], sy = (P[i * 3 + 1] - hy + 0.06 * K) * 0.45, sz = P[i * 3 + 2] - hz + 0.005 * K, h = Math.hypot(sx, sy, sz) || 1; x = lerp(x, sx / h, 0.85); y = lerp(y, sy / h, 0.85); z = lerp(z, sz / h, 0.85); l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; } out[i * 3] = x; out[i * 3 + 1] = y; out[i * 3 + 2] = z; }
    for (let r = 0; r < NR; r++) for (let s = 0; s <= NS; s++) { const a = (s / NS) * PI * 2, i = (neck0 + r * (NS + 1) + s) * 3, up = 0.5 * (1 - ss(0, 0.45, r / (NR - 1))) * Math.max(0, Math.cos(a)), l = Math.hypot(1, up); out[i] = Math.sin(a) / l; out[i + 1] = up / l; out[i + 2] = Math.cos(a) / l; }
    for (let i = this.F.cap0; i < this.F.N; i++) { const x = P[i * 3], y = (P[i * 3 + 1] - hy + 0.06 * K) * 0.45, z = P[i * 3 + 2] - hz + 0.005 * K, l = Math.hypot(x, y, z) || 1; out[i * 3] = x / l; out[i * 3 + 1] = y / l; out[i * 3 + 2] = z / l; }
    skin.forEach((v, i) => { for (let c = 0; c < 3; c++) out[(line0 + i) * 3 + c] = raw[v * 3 + c]; }); out.copyWithin(nl * 3, neck0 * 3, line0 * 3);
  }
  // 표정 하나가 정점을 얼마나 옮기는가
  delta(x) { const P = this._fill(pose(this.F.F, this.real.base || {}, x)); for (let i = 0; i < P.length; i++) P[i] -= this.base[i]; return P; }
  expr(name) { if (!TOON_EXPR[name]) return null; if (!this.exprs.has(name)) this.exprs.set(name, this.delta(TOON_EXPR[name])); return this.exprs.get(name); }

  // ---- 꾸미기 화면이 묻는 자리. 모두 머리뼈 기준(m)
  // 손끝으로 빚는 점(shared/face.js 의 TOUCH 자리)이 지금 어디에 있는가
  spot(x, y, out) { const [X, Y] = fromTouch(x, y); return this._over(X, Y, out); }
  // 두 눈동자 바로 앞(왼쪽, 오른쪽)
  eyes() { const { F } = this.F, B = this.base, s = [[0, 0, -9, 0], [0, 0, -9, 0]]; for (let i = 0; i < F.n; i++) if (F.kind[i] === 3) { const e = s[F.pos[i * 3] > 0 ? 0 : 1]; e[0] += B[i * 3]; e[1] += B[i * 3 + 1]; e[2] = Math.max(e[2], B[i * 3 + 2]); e[3]++; } return s.map((e) => [e[0] / e[3], e[1] / e[3] - this.at.yN, e[2]]); }
  // 귀의 자리. s: 왼쪽 1 오른쪽 -1, h: 귀 가운데에서의 높이(-0.5 귓불 ~ 0.5 귀 끝)
  earSpot(s, h, out) { const { F } = this.F, B = this.base, b = [9, -9, 0, 0]; for (let i = 0; i < F.n; i++) if (F.ear[i] && F.pos[i * 3] * s > 0) { const y = B[i * 3 + 1]; b[0] = Math.min(b[0], y); b[1] = Math.max(b[1], y); b[2] = Math.max(b[2], B[i * 3] * s); b[3] += B[i * 3 + 2]; b[4] = (b[4] || 0) + 1; } return out.set(b[2] * s, (b[0] + b[1]) / 2 + h * (b[1] - b[0]) - this.at.yN, b[3] / (b[4] || 1)); }
  // 사진을 겹칠 때: 사진 속 얼굴의 1dm 가 여기서 몇 m 인가, 그 얼굴 바탕의 가운데가 놓일 자리. 두 눈과 턱 끝이 함께 맞는다
  photo() { const K = 0.0955 * this.K, [a, b] = this.eyes(); return { K, at: [0, (a[1] + b[1]) / 2 - 0.2 * K, a[2] - 0.56 * K] }; }
  // 옛 얼굴판의 자리(찍는 무늬가 쓰는 자리)가 지금 어디에 있는가
  plane(x, y, out) { return this._over(x * PLANE.k, (y + PLANE.y) * PLANE.k, out); }
  _over(X, Y, out) {
    const { F, front } = this.F, P = F.pos, B = this.base; let best = null, near = null;
    for (const [a, b, c] of front) { const x0 = P[a * 3], y0 = P[a * 3 + 1], ux = P[b * 3] - x0, uy = P[b * 3 + 1] - y0, vx = P[c * 3] - x0, vy = P[c * 3 + 1] - y0, d = ux * vy - uy * vx, e = (x0 - X) ** 2 + (y0 - Y) ** 2; if (!near || e < near[0]) near = [e, a]; if (Math.abs(d) < 1e-12) continue; const s = ((X - x0) * vy - (Y - y0) * vx) / d, t = (ux * (Y - y0) - uy * (X - x0)) / d; if (s < -1e-4 || t < -1e-4 || s + t > 1.0001) continue; const z = P[a * 3 + 2]; if (!best || z > best.z) best = { a, b, c, s, t, z }; }
    const yN = this.at.yN; if (!best) { const v = near[1] * 3; return out.set(B[v], B[v + 1] - yN, B[v + 2]); } const { a, b, c, s, t } = best, r = 1 - s - t, q = (m) => B[a * 3 + m] * r + B[b * 3 + m] * s + B[c * 3 + m] * t; return out.set(q(0), q(1) - yN, q(2));
  }
  // 빛살(o 에서 d 쪽)이 닿은 살의 옛 얼굴판 자리. 얼굴 앞면이 아니면 null
  pick(o, d) {
    const { F, front } = this.F, B = this.base, P = F.pos, yN = this.at.yN; let near = 1e9, hit = null;
    for (const f of front) { const [a, b, c] = f.map((v) => [B[v * 3], B[v * 3 + 1] - yN, B[v * 3 + 2]]), e = b.map((v, i) => v - a[i]), g = c.map((v, i) => v - a[i]), h = [d.y * g[2] - d.z * g[1], d.z * g[0] - d.x * g[2], d.x * g[1] - d.y * g[0]], det = e[0] * h[0] + e[1] * h[1] + e[2] * h[2]; if (Math.abs(det) < 1e-12) continue; const s = [o.x - a[0], o.y - a[1], o.z - a[2]], u = (s[0] * h[0] + s[1] * h[1] + s[2] * h[2]) / det; if (u < 0 || u > 1) continue; const q = [s[1] * e[2] - s[2] * e[1], s[2] * e[0] - s[0] * e[2], s[0] * e[1] - s[1] * e[0]], v = (d.x * q[0] + d.y * q[1] + d.z * q[2]) / det; if (v < 0 || u + v > 1) continue; const t = (g[0] * q[0] + g[1] * q[1] + g[2] * q[2]) / det; if (t > 0 && t < near) { near = t; hit = [f, u, v]; } }
    if (!hit) return null; const [[a, b, c], u, v] = hit, at = (m) => P[a * 3 + m] * (1 - u - v) + P[b * 3 + m] * u + P[c * 3 + m] * v; return [at(0) / PLANE.k, at(1) / PLANE.k - PLANE.y];
  }
  dispose() { const i = close.indexOf(this); if (i >= 0) close.splice(i, 1); this.geometry.dispose(); for (const k in this.sheets) this.sheets[k].tex.dispose(); }
}
// 그림이 갈라지는 자리에 겹쳐 있는 점들
function seams(F) { const m = new Map(); for (let i = 0; i < F.n; i++) if (!F.kind[i]) { const k = [0, 1, 2].map((c) => Math.round(F.pos[i * 3 + c] * 20000)).join() + F.ear[i]; if (m.has(k)) m.get(k).push(i); else m.set(k, [i]); } return [...m.values()].filter((l) => l.length > 1); }

export const toonMaterial = (map) => { const m = makeToon({ anime: 'face', wx: false, vertexColors: false, map, side: THREE.DoubleSide, shadowSide: THREE.BackSide, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor }); return m; };
// 인물 하나에 달리는 몫: 그물과 재질, 지금의 깜빡임과 표정(모양 자료는 같은 생김새끼리 나눠 쓴다)
const _c = new THREE.Vector3(), _m = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
export class ToonFace {
  constructor(head, skeleton, bind) {
    this.head = head; const g = this.geo = new THREE.BufferGeometry(), F = head.F; for (const k in head.geometry.attributes) g.setAttribute(k, head.geometry.attributes[k]); g.setIndex(F.levels[0]); g.boundingSphere = head.geometry.boundingSphere;
    this.ex = new THREE.BufferAttribute(new Float32Array(head.N * 3), 3); g.setAttribute('aExpr', this.ex); this.mat = toonMaterial(head.sheet.tex); this.mesh = bind(g, this.mat, skeleton); this.mesh.castShadow = true; this.mesh.renderOrder = 1; { const { hc, yN } = head.at; this.mat.userData.eye.value.set(0, yN + hc[1] - MIDT[1] * head.K, hc[2] - MIDT[2] * head.K, head.K); } this.name = ''; this.k = 0; this.to = 0; this.shut = 0; this.gaze = [0, 0, 0, 0]; this.tg = 1;
    // 화면에 작게 보이면 성긴 면으로 그린다
    this.mesh.onBeforeRender = (r, sc, cam) => { this.mesh.matrixWorld.decompose(_m, _q, _s); const top = 1 / (cam.projectionMatrix.elements[5] || 1), px = cam.isPerspectiveCamera ? (0.13 * _s.y) / (Math.max(0.05, _c.setFromMatrixPosition(cam.matrixWorld).distanceTo(_m) - 1) * top) : 1; if (px > 0.17) this.wish = true; g.setIndex(F.levels[px > 0.1 ? 0 : px > 0.03 ? 1 : 2]); };
    this.mesh.onBeforeShadow = () => { g.setIndex(F.cast); };
  }
  // 이름 없는 표정을 바로 짓는다: { m: 표정 조각의 세기, shut }
  act(e) { this.ex.array.set(this.head.delta(e)); this.ex.needsUpdate = true; this.full = e.shut || 0; this.name = '*'; this.to = this.k = 1; }
  setExpr(name) { if (name === this.name) return; const d = this.head.expr(name); if (d) { this.ex.array.set(d); this.ex.needsUpdate = true; this.full = TOON_EXPR[name].shut; } this.name = name; this.to = d ? 1 : 0; }
  refresh() { this.mat.map = this.head.sheet.tex; const d = this.name && this.head.expr(this.name); if (d) { this.ex.array.set(d); this.ex.needsUpdate = true; } }
  update(dt, shut, yaw, pitch) {
    if (this.wish) { this.wish = false; const h = this.head; if (close.at(-1) !== h) h.closer(); } if (this.mat.map !== this.head.sheet.tex) this.mat.map = this.head.sheet.tex;
    const u = this.mat.userData, k = 1 - Math.exp(-dt * 14), b = this.shut; this.k += (this.to - this.k) * k; this.shut += (shut - b) * (1 - Math.exp(-dt * 34)); u.pose.value.set(this.shut * (1 - this.k * (this.full || 0)), this.k);
    // 눈길: 이따금 딴 곳을 스치듯 본다
    this.tg -= dt; if (this.tg < 0) { this.tg = 0.7 + Math.random() * 2.6; const still = this.fixed || Math.random() < 0.55; this.gaze[2] = still ? 0 : (Math.random() - 0.5) * 0.5; this.gaze[3] = still ? 0 : (Math.random() - 0.5) * 0.2; } const q = 1 - Math.exp(-dt * 26); this.gaze[0] += (clamp(this.gaze[2] + yaw, -0.6, 0.6) - this.gaze[0]) * q; this.gaze[1] += (clamp(this.gaze[3] + pitch, -0.3, 0.3) - this.gaze[1]) * q; u.look.value.x = this.gaze[0] * 0.0085; u.look.value.y = -this.gaze[1] * 0.008;
  }
  // 나눠 쓰는 정점 자료는 놓아 두고 제 몫만 버린다
  dispose() { for (const k of Object.keys(this.geo.attributes)) if (k !== 'aExpr') delete this.geo.attributes[k]; this.geo.index = null; this.geo.dispose(); this.mat.dispose(); }
}

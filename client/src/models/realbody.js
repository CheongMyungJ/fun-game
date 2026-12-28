// 닮게 빚는 얼굴을 인물에 단다: 머리뼈를 따라 움직이는 그물 하나, 깜빡임과 표정, 눈길.
import * as THREE from 'three';
import { shapeHead, addMorph, headData, morphOf } from './realhead.js';
import { realTexture, OLD } from './realskin.js';
import { DM, MID, REAL_EXPR, closeLids, faceFrame, fineFrame, grow, growSkin, fillFace, fleshMaterial, mouthScale, seal, shadeColors, skullMap } from './realface.js';

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
const LIVE = 512, SHARP = 1536, PLAIN = 512, DEAR = 1024, CLOSE = 4, close = [];           // 살결 그림의 크기: 빚는 동안, 꾸미기 거울, 들판, 가까이 마주 볼 때(가장 요즘 본 몇 사람만)
// real: { w: 변형 세기, look: 살결 설정, fem }, place: { hc, yN, neck, k 머리 크기 }(m, 게임의 머리 중심과 목)
export class RealHead {
  constructor(real, place, R, fine) {
    this.at = place; this.R = R; this.fine = fine; this.sheets = {}; const F = (this.F = fine ? fineFrame() : faceFrame()), g = this.geometry = new THREE.BufferGeometry(), N = (this.N = F.N);          // N: 쪼갠 점까지, faceFrame().N: 본디 점
    for (const [k, n] of [['position', 3], ['normal', 3], ['color', 3], ['aBlink', 3], ['skinWeight', 4]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(N * n), n));
    g.setAttribute('uv', F.uvA); g.setAttribute('aFace', F.faceA); g.setIndex(F.levels[0]); this.set(real);
  }
  bones(rig) { const N = this.N, si = new Uint16Array(N * 4); for (let i = 0; i < N; i++) { si[i * 4] = rig.index.head; si[i * 4 + 1] = rig.index.chest; } this.geometry.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); }
  // 모양과 살결을 (다시) 짓는다. live: 막대를 끄는 중(살결은 작은 판에 얼른 그린다)
  set(real, live) {
    const look = JSON.stringify([real.look, real.fem]), size = live ? LIVE : this.fine ? SHARP : this.near ? DEAR : PLAIN; this.real = real;
    if (look !== this.lookKey || (!live && this.sheet?.S !== size)) { this.lookKey = look; const t = (this.sheets[size] ||= Object.assign(realTexture(size), { S: size })); if (t.key !== look) { t.key = look; t.paint({ ...real.look, fem: real.fem }); } this.sheet = t; }
    const shape = JSON.stringify([real.w, real.fem, real.look.lash, real.look.deep, real.look.bag]); if (shape === this.shapeKey) return; this.shapeKey = shape;
    const g = this.geometry, F = faceFrame(), { P, eye } = shapeHead(real.fem, real.w); seal(P); this.P = P; this.eye = eye; this.map = skullMap(P, this.R / (this.at.k || 1)); this.exprs = new Map();
    this.base = new Float32Array(this.N * 3); const nor = g.attributes.normal.array; this._fill(P, eye, this.base, nor); g.attributes.position.array.set(this.base); { const c = shadeColors(real.fem, real.look.deep), A = g.attributes.color.array, yN = this.at.yN; for (let i = 0; i < F.n; i++) { const t = ss(yN + 0.05, yN + 0.004, this.base[i * 3 + 1]); if (t) for (let j = 0; j < 3; j++) c[i * 3 + j] = lerp(c[i * 3 + j], 1, t); } if (this.fine) grow(A, c, 3); else A.set(c); }
    const W = g.attributes.skinWeight.array, y0 = this.at.yN; for (let i = 0; i < F.N; i++) { const k = i < F.n ? ss(y0 - 0.005, y0 + 0.075, this.base[i * 3 + 1]) : 1; W[i * 4] = k; W[i * 4 + 1] = 1 - k; } if (this.fine) grow(W, null, 4);
    g.attributes.aBlink.array.set(this.delta({ w: {}, shut: [1, 1] }));
    for (const k of ['position', 'normal', 'color', 'aBlink', 'skinWeight']) g.attributes[k].needsUpdate = true; g.computeBoundingSphere();
  }
  // 얼굴이 화면에 크게 잡히면 촘촘한 그림으로 바꾸고, 오래전에 본 사람은 성긴 그림으로 되돌린다
  closer() {
    if (this.fine) return; const i = close.indexOf(this); if (i >= 0) close.splice(i, 1); close.push(this);
    if (!this.near) { this.near = true; this.set(this.real); }
    while (close.length > CLOSE) { const h = close.shift(); h.near = false; h.set(h.real); h.drop(DEAR); }
  }
  drop(size) { const t = this.sheets[size]; if (t && t !== this.sheet) { t.tex.dispose(); t.cv.width = t.cv.height = 1; delete this.sheets[size]; } }
  // 자료 좌표 → 게임 좌표(m). 목 아래쪽은 옷깃 속으로 모은다
  _fill(P, eye, pos, nor, open) {
    const { hc, yN, neck, k: hk = 1 } = this.at, F = faceFrame(), K = DM * hk; fillFace(P, eye, { lash: this.real.look.lash, calm: clamp(1.15 - (this.real.look.bag ?? 0.12) * 1.25), open }, pos, nor);
    for (let i = 0; i < F.N; i++) { const o = i * 3; pos[o] = (pos[o] - MID[0]) * K; pos[o + 1] = hc[1] + yN + (pos[o + 1] - MID[1]) * K; pos[o + 2] = hc[2] + (pos[o + 2] - MID[2]) * K; if (i < F.n) { const bk = clamp((hc[2] - 0.03 - pos[o + 2]) / 0.03) * 0.035, t = ss(yN + 0.012 + bk, yN - 0.02 + bk, pos[o + 1]); if (t > 0) { const cz = hc[2] - 0.055, x = pos[o], z = pos[o + 2] - cz, l = Math.hypot(x, z) || 1; pos[o] = lerp(x, (x / l) * neck, t); pos[o + 2] = cz + lerp(z, (z / l) * neck * 1.02, t); pos[o + 1] = Math.max(pos[o + 1], yN - 0.045); }
      // 목 앞쪽은 가슴으로 완만하게 퍼지고, 빛을 받는 방향도 가슴과 맞춘다(만나는 자리에 선이 생기지 않는다)
      const z = pos[o + 2] - (hc[2] - 0.055), x = pos[o], l = Math.hypot(x, z) || 1, f = clamp(z / l) ** 1.5, g = f * ss(yN + 0.05, yN - 0.012, pos[o + 1]); if (g > 0) { const w = 0.011 * f * ss(yN + 0.022, yN - 0.02, pos[o + 1]); pos[o] += (x / l) * w; pos[o + 2] += (z / l) * w; const nx = lerp(nor[o], (x / l) * 0.35, g), ny = lerp(nor[o + 1], 0.32, g), nz = lerp(nor[o + 2], 0.9, g), h = Math.hypot(nx, ny, nz) || 1; nor[o] = nx / h; nor[o + 1] = ny / h; nor[o + 2] = nz / h; } } }
    if (this.fine) growSkin(pos, nor);
  }
  // 표정 하나가 정점을 얼마나 옮기는가
  delta(x) { const P = this.P.slice(), eye = this.eye.slice(); const m = mouthScale(P, this.real.fem); for (const k in x.w) addMorph(P, null, morphOf(k), x.w[k] * (/^x(Beam|Warm|Smile|Retr|Grin|Sad)$/.test(k) ? m : 1)); closeLids(P, this.eye, x.shut); const out = new Float32Array(this.N * 3); this._fill(P, eye, out, new Float32Array(this.N * 3), true); for (let i = 0; i < out.length; i++) out[i] -= this.base[i]; return out; }
  expr(name) { if (!REAL_EXPR[name]) return null; if (!this.exprs.has(name)) this.exprs.set(name, this.delta(REAL_EXPR[name])); return this.exprs.get(name); }

  // ---- 꾸미기 화면이 묻는 자리. 모두 머리뼈 기준(m)
  // 바탕 얼굴의 (x, y)(데시미터) 앞면에 있던 살이 지금 어디에 있는가
  spot(x, y, out) { const v = nearVertex(x, y) * 3, B = this.base; return out.set(B[v], B[v + 1] - this.at.yN, B[v + 2]); }
  // 두 눈동자 바로 앞(왼쪽, 오른쪽)
  eyes() { const { hc, k = 1 } = this.at, K = DM * k, e = this.eye; return [0, 4].map((i) => [(e[i] - MID[0]) * K, hc[1] + (e[i + 1] - MID[1]) * K, hc[2] + (e[i + 2] + e[i + 3] - MID[2]) * K]); }
  // 옛 얼굴판의 자리(찍는 무늬가 쓰는 자리)가 지금 어디에 있는가
  plane(x, y, out) {
    const X = x * OLD.kx, Y = y * OLD.ky + OLD.y0, P = headData().ref.f, B = this.base; let best = null;
    for (const [a, b, c] of frontFaces()) { const x0 = P[a * 3], y0 = P[a * 3 + 1], ux = P[b * 3] - x0, uy = P[b * 3 + 1] - y0, vx = P[c * 3] - x0, vy = P[c * 3 + 1] - y0, d = ux * vy - uy * vx; if (Math.abs(d) < 1e-9) continue; const s = ((X - x0) * vy - (Y - y0) * vx) / d, t = (ux * (Y - y0) - uy * (X - x0)) / d; if (s < -1e-4 || t < -1e-4 || s + t > 1.0001) continue; const z = P[a * 3 + 2]; if (!best || z > best.z) best = { a, b, c, s, t, z }; }
    if (!best) return this.spot(X, Y, out); const { a, b, c, s, t } = best, r = 1 - s - t, q = (m) => B[a * 3 + m] * r + B[b * 3 + m] * s + B[c * 3 + m] * t; return out.set(q(0), q(1) - this.at.yN, q(2));
  }
  // 빛살(o 에서 d 쪽)이 닿은 살의 옛 얼굴판 자리. 얼굴 앞면이 아니면 null
  pick(o, d) {
    const B = this.base, P = headData().ref.f, yN = this.at.yN; let near = 1e9, hit = null;
    for (const f of frontFaces()) { const [a, b, c] = f.map((v) => [B[v * 3], B[v * 3 + 1] - yN, B[v * 3 + 2]]), e = b.map((v, i) => v - a[i]), g = c.map((v, i) => v - a[i]), h = [d.y * g[2] - d.z * g[1], d.z * g[0] - d.x * g[2], d.x * g[1] - d.y * g[0]], det = e[0] * h[0] + e[1] * h[1] + e[2] * h[2]; if (det < 1e-12) continue; const s = [o.x - a[0], o.y - a[1], o.z - a[2]], u = (s[0] * h[0] + s[1] * h[1] + s[2] * h[2]) / det; if (u < 0 || u > 1) continue; const q = [s[1] * e[2] - s[2] * e[1], s[2] * e[0] - s[0] * e[2], s[0] * e[1] - s[1] * e[0]], v = (d.x * q[0] + d.y * q[1] + d.z * q[2]) / det; if (v < 0 || u + v > 1) continue; const t = (g[0] * q[0] + g[1] * q[1] + g[2] * q[2]) / det; if (t > 0 && t < near) { near = t; hit = [f, u, v]; } }
    if (!hit) return null; const [[a, b, c], u, v] = hit, at = (m) => P[a * 3 + m] * (1 - u - v) + P[b * 3 + m] * u + P[c * 3 + m] * v; return [at(0) / OLD.kx, (at(1) - OLD.y0) / OLD.ky];
  }
  dispose() { const i = close.indexOf(this); if (i >= 0) close.splice(i, 1); this.geometry.dispose(); for (const k in this.sheets) this.sheets[k].tex.dispose(); }
}
let FRONT = null; const NEAR = new Map();
const frontFaces = () => { if (FRONT) return FRONT; const D = headData(), P = D.ref.f, q = D.idx, out = []; for (let i = 0; i < D.quads[0] * 4; i += 4) if (P[q[i] * 3 + 2] > -0.3) out.push([q[i], q[i + 1], q[i + 2]], [q[i], q[i + 2], q[i + 3]]); return (FRONT = out); };
function nearVertex(x, y) { const key = x + ',' + y; if (NEAR.has(key)) return NEAR.get(key); const P = headData().ref.f, seen = new Set(frontFaces().flat()); let b = 9, at = 0; for (const v of seen) { const d = (P[v * 3] - x) ** 2 + (P[v * 3 + 1] - y) ** 2 - P[v * 3 + 2] * 0.004; if (d < b) { b = d; at = v; } } NEAR.set(key, at); return at; }

// 인물 하나에 달리는 몫: 그물과 재질, 지금의 깜빡임과 표정(모양 자료는 같은 생김새끼리 나눠 쓴다)
const _c = new THREE.Vector3(), _m = new THREE.Vector3();
export class RealFace {
  constructor(head, skeleton, bind) {
    this.head = head; const g = this.geo = new THREE.BufferGeometry(), F = head.F; for (const k in head.geometry.attributes) g.setAttribute(k, head.geometry.attributes[k]); g.setIndex(F.levels[0]); g.boundingSphere = head.geometry.boundingSphere;
    this.ex = new THREE.BufferAttribute(new Float32Array(head.geometry.attributes.position.count * 3), 3); g.setAttribute('aExpr', this.ex); this.mat = fleshMaterial(head.sheet.tex); this.mesh = bind(g, this.mat, skeleton); this.mesh.castShadow = true; this.name = ''; this.k = 0; this.to = 0; this.shut = 0; this.gaze = [0, 0, 0, 0]; this.tg = 1; this.refresh();
    // 화면에 작게 보이면 성긴 면으로 그린다
    this.mesh.onBeforeRender = (r, sc, cam) => { this.mesh.matrixWorld.decompose(_m, _q, _s); const top = 1 / (cam.projectionMatrix.elements[5] || 1), px = cam.isPerspectiveCamera ? (0.13 * _s.y) / (Math.max(0.05, _c.setFromMatrixPosition(cam.matrixWorld).distanceTo(_m) - 1) * top) : 1; if (px > 0.17) this.wish = true; g.setIndex(F.levels[px > 0.1 ? 0 : px > 0.03 ? 1 : 2]); };
    this.mesh.onBeforeShadow = () => { g.setIndex(F.levels[2]); };
  }
  // 이름 없는 표정을 바로 짓는다(사진에 맞출 때): { w: 변형의 세기, shut }
  act(e) { this.ex.array.set(this.head.delta(e)); this.ex.needsUpdate = true; this.full = e.shut; this.name = '*'; this.to = this.k = 1; }
  setExpr(name) { if (name === this.name) return; const d = this.head.expr(name); if (d) { this.ex.array.set(d); this.ex.needsUpdate = true; this.full = REAL_EXPR[name].shut; } this.name = name; this.to = d ? 1 : 0; }
  refresh() { const o = this.head.real.look; this.mat.map = this.head.sheet.tex; this.mat.userData.look.value.z = o.gloss || 0; this.mat.userData.look.value.w = o.spark ?? 1; this.mat.userData.lid.value.set(o.skin || '#f0c8ae').multiplyScalar(0.94); if (this.name && this.head.expr(this.name)) { this.ex.array.set(this.head.expr(this.name)); this.ex.needsUpdate = true; } }
  update(dt, shut, yaw, pitch) {
    if (this.wish) { this.wish = false; const h = this.head; if (close.at(-1) !== h) h.closer(); } if (this.mat.map !== this.head.sheet.tex) this.mat.map = this.head.sheet.tex;
    const u = this.mat.userData, k = 1 - Math.exp(-dt * 14), b = this.shut; this.k += (this.to - this.k) * k; this.shut += (shut - b) * (1 - Math.exp(-dt * 34)); const f = this.k * (this.full ? Math.max(...this.full) : 0); u.pose.value.set(this.shut * (1 - f), this.k);
    // 눈길: 이따금 딴 곳을 스치듯 본다
    this.tg -= dt; if (this.tg < 0) { this.tg = 0.7 + Math.random() * 2.6; const still = this.fixed || Math.random() < 0.55; this.gaze[2] = still ? 0 : (Math.random() - 0.5) * 0.5; this.gaze[3] = still ? 0 : (Math.random() - 0.5) * 0.2; } const q = 1 - Math.exp(-dt * 26); this.gaze[0] += (clamp(this.gaze[2] + yaw, -0.6, 0.6) - this.gaze[0]) * q; this.gaze[1] += (clamp(this.gaze[3] + pitch, -0.3, 0.3) - this.gaze[1]) * q; u.look.value.x = -this.gaze[0] * 0.1; u.look.value.y = this.gaze[1] * 0.1;
  }
  // 나눠 쓰는 정점 자료는 놓아 두고 제 몫만 버린다
  dispose() { for (const k of Object.keys(this.geo.attributes)) if (k !== 'aExpr') delete this.geo.attributes[k]; this.geo.index = null; this.geo.dispose(); this.mat.dispose(); }
}
const _q = new THREE.Quaternion(), _s = new THREE.Vector3();

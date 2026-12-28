// 닮게 빚는 얼굴을 인물에 단다: 머리뼈를 따라 움직이는 그물 하나, 깜빡임과 표정, 눈길.
import * as THREE from 'three';
import { shapeHead, addMorph, headData } from './realhead.js';
import { realTexture } from './realskin.js';
import { DM, MID, REAL_EXPR, closeLids, faceFrame, fillFace, fleshMaterial, seal, shadeColors, skullMap } from './realface.js';

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
// real: { w: 변형 세기, look: 살결 설정, fem }, place: { hc, yN, neck, z }(m, 게임의 머리 중심과 목)
export class RealHead {
  constructor(real, place, R, fine) {
    this.at = place; this.R = R; this.fine = fine; this.tex = realTexture(fine ? 1536 : 768); const F = faceFrame(), g = this.geometry = new THREE.BufferGeometry(), N = F.N;
    for (const [k, n] of [['position', 3], ['normal', 3], ['color', 3], ['aBlink', 3], ['skinWeight', 4]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(N * n), n));
    g.setAttribute('uv', new THREE.BufferAttribute(F.uv, 2)); g.setAttribute('aFace', new THREE.BufferAttribute(F.face, 3)); g.setIndex(new THREE.BufferAttribute(F.idx, 1));
    this.set(real);
  }
  bones(rig) { const N = faceFrame().N, si = new Uint16Array(N * 4); for (let i = 0; i < N; i++) { si[i * 4] = rig.index.head; si[i * 4 + 1] = rig.index.chest; } this.geometry.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); }
  // 모양과 살결을 (다시) 짓는다
  set(real) {
    this.real = real; const g = this.geometry, F = faceFrame(), { P, eye } = shapeHead(real.fem, real.w); seal(P); this.P = P; this.eye = eye; this.map = skullMap(P, this.R); this.exprs = new Map();
    this.base = new Float32Array(F.N * 3); const nor = g.attributes.normal.array; this._fill(P, eye, this.base, nor); g.attributes.position.array.set(this.base); g.attributes.color.array.set(shadeColors(real.fem, real.look.deep));
    const W = g.attributes.skinWeight.array, y0 = this.at.yN; for (let i = 0; i < F.N; i++) { const k = i < F.n ? ss(y0 - 0.005, y0 + 0.075, this.base[i * 3 + 1]) : 1; W[i * 4] = k; W[i * 4 + 1] = 1 - k; }
    g.attributes.aBlink.array.set(this.delta({ w: {}, shut: [1, 1] }));
    for (const k of ['position', 'normal', 'color', 'aBlink', 'skinWeight']) g.attributes[k].needsUpdate = true; g.computeBoundingSphere(); this.tex.paint({ ...real.look, fem: real.fem }); this.rev = (this.rev || 0) + 1;
  }
  // 자료 좌표 → 게임 좌표(m). 목 아래쪽은 옷깃 속으로 모은다
  _fill(P, eye, pos, nor) {
    const { hc, yN, neck } = this.at, F = faceFrame(); fillFace(P, eye, { lash: this.real.look.lash }, pos, nor);
    for (let i = 0; i < F.N; i++) { const o = i * 3; pos[o] = (pos[o] - MID[0]) * DM; pos[o + 1] = hc[1] + yN + (pos[o + 1] - MID[1]) * DM; pos[o + 2] = hc[2] + (pos[o + 2] - MID[2]) * DM; if (i < F.n) { const t = ss(yN + 0.045, yN - 0.012, pos[o + 1]); if (t > 0) { const cz = -0.012, x = pos[o], z = pos[o + 2] - cz, l = Math.hypot(x, z) || 1; pos[o] = lerp(x, (x / l) * neck, t); pos[o + 2] = cz + lerp(z, (z / l) * neck * 1.02, t); pos[o + 1] = Math.max(pos[o + 1], yN - 0.03); } } }
  }
  // 표정 하나가 정점을 얼마나 옮기는가
  delta(x) { const P = this.P.slice(), eye = this.eye.slice(), M = headData().morphs; for (const k in x.w) addMorph(P, null, M[k], x.w[k]); closeLids(P, this.eye, x.shut); const F = faceFrame(), out = new Float32Array(F.N * 3); this._fill(P, eye, out, new Float32Array(F.N * 3)); for (let i = 0; i < out.length; i++) out[i] -= this.base[i]; return out; }
  expr(name) { if (!REAL_EXPR[name]) return null; if (!this.exprs.has(name)) this.exprs.set(name, this.delta(REAL_EXPR[name])); return this.exprs.get(name); }
  dispose() { this.geometry.dispose(); this.tex.tex.dispose(); }
}
// 인물 하나에 달리는 몫: 그물과 재질, 지금의 깜빡임과 표정(모양 자료는 같은 생김새끼리 나눠 쓴다)
export class RealFace {
  constructor(head, skeleton, bind) {
    this.head = head; const g = this.geo = new THREE.BufferGeometry(); for (const k in head.geometry.attributes) g.setAttribute(k, head.geometry.attributes[k]); g.setIndex(head.geometry.index); g.boundingSphere = head.geometry.boundingSphere;
    this.ex = new THREE.BufferAttribute(new Float32Array(head.geometry.attributes.position.count * 3), 3); g.setAttribute('aExpr', this.ex); this.mat = fleshMaterial(head.tex.tex); this.mesh = bind(g, this.mat, skeleton); this.mesh.castShadow = true; this.name = ''; this.k = 0; this.to = 0; this.shut = 0; this.gaze = [0, 0, 0, 0]; this.tg = 1; this.refresh();
  }
  setExpr(name) { if (name === this.name) return; const d = this.head.expr(name); if (d) { this.ex.array.set(d); this.ex.needsUpdate = true; this.full = REAL_EXPR[name].shut; } this.name = name; this.to = d ? 1 : 0; }
  refresh() { const o = this.head.real.look; this.mat.userData.look.value.z = o.gloss || 0; this.mat.userData.look.value.w = o.spark ?? 1; if (this.name && this.head.expr(this.name)) { this.ex.array.set(this.head.expr(this.name)); this.ex.needsUpdate = true; } }
  update(dt, shut, yaw, pitch) {
    const u = this.mat.userData, k = 1 - Math.exp(-dt * 14), b = this.shut; this.k += (this.to - this.k) * k; this.shut += (shut - b) * (1 - Math.exp(-dt * 34)); const f = this.k * (this.full ? Math.max(...this.full) : 0); u.pose.value.set(this.shut * (1 - f), this.k);
    // 눈길: 이따금 딴 곳을 스치듯 본다
    this.tg -= dt; if (this.tg < 0) { this.tg = 0.7 + Math.random() * 2.6; const still = Math.random() < 0.55; this.gaze[2] = still ? 0 : (Math.random() - 0.5) * 0.5; this.gaze[3] = still ? 0 : (Math.random() - 0.5) * 0.2; } const q = 1 - Math.exp(-dt * 26); this.gaze[0] += (clamp(this.gaze[2] + yaw, -0.6, 0.6) - this.gaze[0]) * q; this.gaze[1] += (clamp(this.gaze[3] + pitch, -0.3, 0.3) - this.gaze[1]) * q; u.look.value.x = -this.gaze[0] * 0.1; u.look.value.y = this.gaze[1] * 0.1;
  }
  dispose() { this.geo.dispose(); this.mat.dispose(); }
}

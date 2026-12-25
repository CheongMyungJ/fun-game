// 악몽 공격의 그림: 땅의 높낮이를 따라 흐르는 고리·벽·줄기·바닥. 언제 어디까지 왔는지는 shared/mare.js 의 셈을 그대로 읽는다.
//   Field(scene, 한가운데, 반지름) 이 땅의 높이를 한 번 재어 그림판에 담고, 그 위에 ring()·wall()·beam()·disc() 를 올린다
import * as THREE from 'three';
import { groundAt } from './terrain.js';

const TAU = Math.PI * 2, N = 44;
const HEAD = /* glsl */`
  uniform sampler2D hm; uniform float HR, t; uniform vec3 c, d, hot;
  float gy(vec2 p){ return texture2D(hm, clamp(p / (2.0 * HR) + 0.5, 0.012, 0.988)).r; }`;
const NOISE = /* glsl */`
  float h1(vec2 q){ return fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453); }
  float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
  float fb(vec2 p){ return ns(p) * 0.6 + ns(p * 2.1 + 7.3) * 0.28 + ns(p * 4.3 + 1.7) * 0.12; }`;

// (한 방향으로 도는 각도 n 칸) × 세로 줄. kind 0 은 바닥에 깔린 자락, 1 은 선 몸
function strip(n, rows) {
  const pos = [], idx = [], band = (kind, m) => {
    const base = pos.length / 3; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) pos.push(i / n, j / m, kind);
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = base + i * (m + 1) + j, b = a + m + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  };
  band(0, 3); band(1, rows);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4); return g;
}
function polar(n, m) {
  const pos = [], idx = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const r = j / m, a = (i / n) * TAU; pos.push(Math.sin(a) * r, 0, Math.cos(a) * r); }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4); return g;
}
let RING, WALL, BEAM, DISC, SPOT;

// ---- 몸의 결. 0 물결, 1 얼음·바위 창, 2 그림자, 3 그림자 떼(눈빛), 4 소리, 5 흙먼지, 6 빛, 7 불, 8 바람
const BODY = /* glsl */`
  vec4 body(float s, float v, float up){      // s: 옆으로 흐르는 자리(m), v: 0 발치 → 1 꼭대기
    #if STYLE == 0
      float top = 0.8 + 0.2 * fb(vec2(s * 0.8 + t * 0.5, t * 0.9)), e = top - v; if (e < 0.0) return vec4(0.0);
      float w = fb(vec2(s * 0.7, v * 2.4 + t * 1.5)), cr = smoothstep(0.3, 0.02, e + (fb(vec2(s * 1.6, v * 3.0 - t * 1.2)) - 0.5) * 0.34), lines = smoothstep(0.06, 0.0, abs(fract(v * 3.2 + sin(s * 0.7 + t) * 0.25 + w * 0.7 + t * 0.7) - 0.5) - 0.02), foot = smoothstep(0.16, 0.02, v + (w - 0.5) * 0.16);
      vec3 q = mix(d, c, smoothstep(0.0, 0.8, v + (w - 0.5) * 0.4)); q = mix(q, hot, lines * 0.4 * smoothstep(0.9, 0.3, v)); return vec4(mix(q, hot, clamp(step(0.45, cr) + foot, 0.0, 1.0)), 0.92);
    #elif STYLE == 1
      float cell = floor(s * 0.95), f = fract(s * 0.95) - 0.5, tip = 0.55 + 0.45 * h1(vec2(cell, 3.0)), e = tip * (1.0 - abs(f) * 1.7) - v; if (e < 0.0) return vec4(0.0); vec3 q = mix(d, c, step(0.0, f + 0.08) * 0.55 + v * 0.45); q = mix(q, hot, smoothstep(0.09, 0.0, e) + smoothstep(0.05, 0.0, abs(f)) * 0.5); return vec4(q, 0.95);
    #elif STYLE == 2 || STYLE == 3
      float w = fb(vec2(s * 1.1, v * 2.2 - t * 2.1)), top = 0.62 + 0.38 * fb(vec2(s * 0.55 + 4.0, t * 0.9)), e = top - v + (w - 0.5) * 0.5; if (e < 0.0) return vec4(0.0); float rim = smoothstep(0.2, 0.0, e); vec3 q = mix(d, c, rim);
      #if STYLE == 3
        float cell = floor(s * 0.6), f = (fract(s * 0.6) - 0.5) / 0.6, bob = 0.5 + 0.06 * sin(t * 9.0 + cell * 2.4) + 0.08 * h1(vec2(cell, 1.0)); vec2 g = vec2(abs(f) - 0.2, (v - bob) * up); float eye = smoothstep(0.17, 0.09, length(g * vec2(1.0, 2.1) + vec2(0.0, -g.x * 0.5))) ; q = mix(q, hot, eye); rim = max(rim, eye);
      #endif
      return vec4(q, mix(0.9, 0.98, rim) * smoothstep(0.0, 0.06, e));
    #elif STYLE == 4
      float x = v * 4.0 - t * 1.6, b = abs(fract(x) - 0.5) * 2.0, wob = 0.06 * sin(s * 1.7 + t * 5.0), band = smoothstep(0.42, 0.56, b + wob); return vec4(mix(mix(d, c, 0.35 + v * 0.65), hot, band), (0.5 + 0.42 * band) * smoothstep(1.0, 0.7, v));
    #elif STYLE == 5
      vec4 o = vec4(0.0); for (int i = 0; i < 3; i++) { float f = float(i), x = s * (1.15 + f * 0.22) + f * 1.9 + t * (0.5 - f * 0.35), e = (0.98 - f * 0.29) * (0.55 + 0.45 * sqrt(abs(sin(x))) * (0.75 + 0.25 * sin(x * 0.37 + f))) - v; if (e > 0.0) o = vec4(mix(mix(d, c, 0.25 + f * 0.24 + 0.45 * smoothstep(0.5, 0.0, e)), hot, step(e, 0.055) * 0.85), 0.95 - f * 0.04); }
      return o;
    #elif STYLE == 6
      float x = s * 0.9 + t * 0.8, tip = 0.45 + 0.55 * pow(abs(cos(x)), 1.6) * (0.8 + 0.2 * sin(x * 0.63)), e = tip - v; if (e < 0.0) return vec4(0.0); vec3 q = mix(d, c, smoothstep(0.0, 0.3, e)); q = mix(q, hot, smoothstep(0.3, 0.42, e)); return vec4(q, 0.94);
    #elif STYLE == 7
      float w = fb(vec2(s * 1.3, v * 2.6 - t * 3.2)), e = 1.0 - v * 1.05 + (w - 0.62) * 1.25; if (e < 0.0) return vec4(0.0); vec3 q = mix(d, c, smoothstep(0.0, 0.3, e)); q = mix(q, hot, smoothstep(0.6, 0.72, e + (w - 0.5) * 0.4) * 0.92); return vec4(q, smoothstep(0.0, 0.1, e) * 0.96);
    #else
      float w = fb(vec2(s * 0.7 - t * 3.0, v * 5.0)), k = smoothstep(0.42, 0.7, w), a = sin(3.1416 * min(1.0, v + 0.12)); return vec4(mix(c, hot, k), a * (0.22 + 0.66 * k));
    #endif
  }`;

const mat = (o) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, ...o });

export class Field {
  constructor(scene, x, z, R) {
    this.x = x; this.z = z; this.R = R; this.y = groundAt(x, z); this.HR = R + 2.5; this.all = [];
    const data = new Uint16Array(N * N * 4); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const px = x + ((i + 0.5) / N * 2 - 1) * this.HR, pz = z + ((j + 0.5) / N * 2 - 1) * this.HR, h = Math.max(-1.2, Math.min(5, groundAt(px, pz) - this.y)); data[(j * N + i) * 4] = THREE.DataUtils.toHalfFloat(h); data[(j * N + i) * 4 + 3] = 15360; }
    this.hm = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.HalfFloatType); this.hm.magFilter = this.hm.minFilter = THREE.LinearFilter; this.hm.needsUpdate = true;
    this.group = new THREE.Group(); this.group.position.set(x, this.y, z); scene.add(this.group);
  }
  _add(geo, style, col, uniforms, vert, frag, order = 6) {
    const m = new THREE.Mesh(geo, mat({ defines: { STYLE: style }, uniforms: { hm: { value: this.hm }, HR: { value: this.HR }, t: { value: Math.random() * 20 }, c: { value: new THREE.Color(col.c) }, d: { value: new THREE.Color(col.d) }, hot: { value: new THREE.Color(col.hot) }, ...uniforms }, vertexShader: HEAD + vert, fragmentShader: HEAD.replace('uniform sampler2D hm; ', '').replace(/float gy[^}]*}/, '') + NOISE + frag }));
    m.frustumCulled = false; m.renderOrder = order; this.group.add(m); this.all.push(m); return m;
  }
  // 끊긴 틈이 있는 고리
  ring(style, col, { H = 1.9, open = 2, w = 0.5, g = 0 }) {
    RING ||= strip(132, 5);
    const m = this._add(RING, style, col, { r: { value: 0 }, H: { value: H }, g: { value: g }, st: { value: TAU / open }, w: { value: w }, k: { value: 1 } }, `
      uniform float r, H; varying float A, V, K;
      void main(){ float a = position.x * ${TAU.toFixed(5)}, v = position.y; A = a; V = v; K = position.z; float rr = K < 0.5 ? max(0.0, r - 3.2 * (1.0 - v)) : r + 0.55 * v * v; vec2 p = vec2(sin(a), cos(a)) * rr; gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x, gy(p) + 0.12 + (K > 0.5 ? v * H : 0.0), p.y, 1.0); }`, BODY + `
      uniform float r, H, g, st, w, k; varying float A, V, K;
      void main(){ float q = abs(mod(A - g + st * 0.5, st) - st * 0.5) - w, e = q * max(r, 1.0); if (e < 0.0) discard; vec4 o = K > 0.5 ? body(A * r, V, H) : vec4(mix(c, hot, V * V), V * V * 0.55); o.rgb = mix(o.rgb, hot, smoothstep(0.5, 0.0, e) * 0.9); o.a = max(o.a, smoothstep(0.35, 0.0, e) * (1.0 - V * 0.5)) * k; if (o.a < 0.01) discard; gl_FragColor = vec4(o.rgb, o.a);
 #include <colorspace_fragment>
}`);
    m.set = (r, k) => { m.visible = r > 0 && k > 0; m.material.uniforms.r.value = r; m.material.uniforms.k.value = k; }; m.set(0, 0); return m;
  }
  // 한쪽에서 밀려오는 벽. 낮은 곳 o 는 옆으로의 자리
  wall(style, col, { H = 2.4, a = 0, o = 0, w = 2.5 }) {
    WALL ||= strip(96, 6);
    const m = this._add(WALL, style, col, { u: { value: 0 }, H: { value: H }, sc: { value: new THREE.Vector2(Math.sin(a), Math.cos(a)) }, o: { value: o }, w: { value: w }, k: { value: 1 }, R: { value: this.R } }, `
      uniform float u, H, R; uniform vec2 sc; varying float L, V, K; varying vec2 P;
      void main(){ float l = (position.x * 2.0 - 1.0) * R, v = position.y; L = l; V = v; K = position.z; float f = K < 0.5 ? u - 4.2 * (1.0 - v) : u + 1.15 * v * v * v; P = vec2(sc.y, -sc.x) * l + sc * f; gl_Position = projectionMatrix * modelViewMatrix * vec4(P.x, gy(P) + 0.12 + (K > 0.5 ? v * H : 0.0), P.y, 1.0); }`, BODY + `
      uniform float o, w, k, H, R; varying float L, V, K; varying vec2 P;
      void main(){ float e = abs(L - o) - w, end = smoothstep(R + 0.6, R - 1.2, length(P)); vec4 q; if (e < 0.0) { if (K > 0.5) discard; q = vec4(hot, V * V * 0.16); } else { q = K > 0.5 ? body(L, V, H) : vec4(mix(d, c, V), V * V * 0.7); float s = smoothstep(0.45, 0.0, e); q.rgb = mix(q.rgb, hot, s * 0.85); } q.a *= k * end; if (q.a < 0.01) discard; gl_FragColor = q;
 #include <colorspace_fragment>
 }`);
    m.set = (u, k) => { m.visible = k > 0; m.material.uniforms.u.value = u; m.material.uniforms.k.value = k; }; m.set(0, 0); return m;
  }
  // 한가운데서 뻗은 줄기
  beam(style, col, { H = 1.6, w = 1.6, r0 = 1 }) {
    if (!BEAM) { const g = strip(36, 4), n = g.attributes.position.count, p = g.attributes.position.array, all = new Float32Array(n * 2 * 3), idx = [...g.index.array]; all.set(p); for (let i = 0; i < n; i++) { all[(n + i) * 3] = p[i * 3]; all[(n + i) * 3 + 1] = p[i * 3 + 1]; all[(n + i) * 3 + 2] = p[i * 3 + 2] ? 2 : 3; } g.setAttribute('position', new THREE.BufferAttribute(all, 3)); g.setIndex([...idx, ...g.index.array].map((v, i) => (i < idx.length ? v : v + n))); BEAM = g; }
    const m = this._add(BEAM, style, col, { a: { value: 0 }, len: { value: this.R }, H: { value: H }, w: { value: w }, r0: { value: r0 }, k: { value: 1 } }, `
      uniform float a, len, H, w, r0; varying float S, V, K;
      void main(){ float s = r0 + position.x * (len - r0), v = position.y; S = s; V = v; K = position.z; vec2 f = vec2(sin(a), cos(a)), n = vec2(f.y, -f.x); float side = K < 0.5 ? (v - 0.5) * w * 1.3 : K < 1.5 ? (0.36 - 0.3 * v) * w : K < 2.5 ? (0.3 * v - 0.36) * w : 0.0; vec2 p = f * s + n * side; gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x, gy(p) + 0.12 + (K > 0.5 && K < 2.5 ? v * H * min(1.0, 0.45 + s * 0.09) : 0.0), p.y, 1.0); }`, BODY + `
      uniform float len, w, k, H; varying float S, V, K;
      void main(){ if (K > 2.5) discard; float end = smoothstep(len, len - 2.5, S); vec4 q = K > 0.5 ? body(S - t * 6.0, V, H) : vec4(mix(c, hot, 1.0 - abs(V - 0.5) * 2.0), smoothstep(0.5, 0.2, abs(V - 0.5)) * 0.8); q.a *= k * end; if (q.a < 0.01) discard; gl_FragColor = q;
 #include <colorspace_fragment>
 }`);
    m.set = (a, len, k) => { m.visible = k > 0; const U = m.material.uniforms; U.a.value = a; U.len.value = len; U.k.value = k; }; m.set(0, 1, 0); return m;
  }
  // 바닥 전체에 까는 알림. code: vec4 floor_(vec2 p, float r) (p 는 한가운데 기준 m)
  disc(col, code, uniforms = {}, R = this.R, order = 4) {
    DISC ||= polar(72, 18);
    const m = this._add(DISC, 0, col, { R: { value: R }, k: { value: 1 }, ...uniforms }, `
      uniform float R; varying vec2 P; void main(){ P = position.xz * R; gl_Position = projectionMatrix * modelViewMatrix * vec4(P.x, gy(P) + 0.1, P.y, 1.0); }`, `
      uniform float R, k; varying vec2 P; ${code} void main(){ vec4 q = floor_(P, length(P)); q.a *= k; if (q.a < 0.006) discard; gl_FragColor = q;
 #include <colorspace_fragment>
 }`, order);
    m.u = m.material.uniforms; m.set = (k) => { m.visible = k > 0; m.u.k.value = k; }; return m;
  }
  // 작은 자리 하나(고인 어둠, 불붙은 자리, 떨어진 햇살)
  spot(col, dx, dz, rad, code) {
    SPOT ||= polar(36, 6);
    const m = this._add(SPOT, 0, col, { R: { value: rad }, O: { value: new THREE.Vector2(dx, dz) }, k: { value: 0 }, w: { value: 0 } }, `
      uniform float R; uniform vec2 O; varying vec2 P; void main(){ P = position.xz * R; vec2 q = P + O; gl_Position = projectionMatrix * modelViewMatrix * vec4(q.x, gy(q) + 0.14, q.y, 1.0); }`, `
      uniform float R, k, w; varying vec2 P; ${code} void main(){ vec4 q = floor_(P / R, length(P) / R); q.a *= k; if (q.a < 0.006) discard; gl_FragColor = q;
 #include <colorspace_fragment>
 }`, 5);
    m.set = (k, w = 0) => { m.visible = k > 0; m.material.uniforms.k.value = k; m.material.uniforms.w.value = w; }; return m;
  }
  tick(dt) { for (const m of this.all) m.material.uniforms.t.value += dt; }
  dispose() { this.group.removeFromParent(); for (const m of this.all) m.material.dispose(); this.all.length = 0; this.hm.dispose(); }
}

// ---------------------------------------------------------------- 바닥 알림의 결
export const FLOOR = {
  // 다음 고리의 틈(부채꼴)을 비춘다
  gaps: `uniform float g, st, w, q; vec4 floor_(vec2 p, float r){ float a = atan(p.x, p.y), e = abs(mod(a - g + st * 0.5, st) - st * 0.5) - w; float in_ = smoothstep(0.05, -0.05, e), edge = smoothstep(0.28, 0.0, abs(e) * max(r, 1.0)); float fade = smoothstep(R, R * 0.55, r) * smoothstep(0.8, 2.4, r), run = 0.55 + 0.45 * sin(r * 1.7 + t * 5.0); return vec4(mix(hot, vec3(0.75, 1.0, 0.92), 0.6), fade * q * (in_ * (0.16 + 0.12 * run) + edge * 0.6)); }`,
  // 벽의 낮은 곳으로 난 길
  lane: `uniform float o, w, q; uniform vec2 sc; vec4 floor_(vec2 p, float r){ float l = p.x * sc.y - p.y * sc.x, u = dot(p, sc), e = abs(l - o) - w; float in_ = smoothstep(0.15, -0.35, e), edge = smoothstep(0.22, 0.0, abs(e)), run = smoothstep(0.35, 0.0, abs(fract(-u * 0.22 - t * 0.7 + abs(l - o) * 0.16) - 0.5)); float fade = smoothstep(R + 0.4, R - 3.0, r); return vec4(vec3(0.72, 1.0, 0.9), fade * q * (in_ * (0.12 + 0.2 * run) + edge * 0.55)); }`,
  // 줄기가 도는 쪽을 알리는 부채
  turn: `uniform float a0, n, dir; vec4 floor_(vec2 p, float r){ float st = 6.28318 / n, a = mod((atan(p.x, p.y) - a0) * dir, st), v = 1.0 - a / st, line = smoothstep(0.5, 0.0, a * r) + smoothstep(0.5, 0.0, (st - a) * r); float run = smoothstep(0.3, 0.0, abs(fract(a * 1.9 - t * 1.3) - 0.5)) * smoothstep(0.4, 0.0, abs(r - R * 0.36) - 0.5); return vec4(mix(c, hot, line * 0.7), smoothstep(R, R - 2.0, r) * (v * v * 0.2 + line * 0.7 + run * v * 0.5)); }`,
  // 온 자리가 휩쓸린다: 바깥에서 안으로 차오르고, 안전한 곳만 남는다
  flood: `uniform float q, rad; uniform vec3 s0, s1, s2; float hole(vec2 p, vec3 s){ return s.z > 0.5 ? 1e3 : length(p - s.xy) - rad; } vec4 floor_(vec2 p, float r){ float e = min(hole(p, s0), min(hole(p, s1), hole(p, s2))); float w = fb(p * 0.35 + vec2(t * 0.35, -t * 0.22)), v = smoothstep(1.0 - q * 1.15, 1.12 - q * 1.15, r / R + (w - 0.5) * 0.25); if (e < 0.0) { float rim = smoothstep(-0.55, 0.0, e); return vec4(mix(vec3(0.75, 1.0, 0.9), hot, 0.45), 0.1 + rim * 0.7 + 0.08 * sin(t * 5.0 + r)); } vec3 k2 = mix(d, c, smoothstep(0.4, 0.75, w)); return vec4(mix(k2, hot, smoothstep(0.35, 0.0, e) * 0.8), v * (0.5 + 0.28 * w) + smoothstep(0.35, 0.0, e) * 0.5); }`,
  // 소용돌이
  whirl: `uniform float q, rad; vec4 floor_(vec2 p, float r){ float a = atan(p.x, p.y), s = sin(a * 3.0 + log(max(r, 0.4)) * 6.5 + t * 6.0), s2 = sin(a * 5.0 - log(max(r, 0.4)) * -9.0 + t * 8.0), in_ = smoothstep(rad, rad - 0.6, r), rim = smoothstep(0.35, 0.0, abs(r - rad)); float foam = smoothstep(0.45, 0.95, s * 0.7 + s2 * 0.4); vec3 k2 = mix(d, c, 0.4 + 0.4 * s); k2 = mix(k2, hot, foam * 0.8); k2 = mix(k2, vec3(1.0, 0.45, 0.35), in_ * q * 0.55); return vec4(k2, smoothstep(R, R * 0.7, r) * (0.34 + 0.3 * foam + in_ * 0.2) + rim * (0.3 + 0.6 * q)); }`,
};
export const SPOTS = {
  ink: `vec4 floor_(vec2 p, float r){ float n = fb(p * 2.4 + vec2(t * 0.3, -t * 0.2)), e = 1.0 - r + (n - 0.5) * 0.22; if (e < 0.0) return vec4(0.0); float rim = smoothstep(0.16, 0.0, e), b = smoothstep(0.74, 0.8, fb(p * 5.0 + t * 0.5)); if (w < 0.5) return vec4(mix(c, hot, rim), 0.16 + rim * 0.7); return vec4(mix(d, c, rim + b * 0.6), 0.9); }`,
  ember: `vec4 floor_(vec2 p, float r){ float n = fb(p * 3.0 + vec2(0.0, -t * 0.7)), e = 1.0 - r + (n - 0.5) * 0.3; if (e < 0.0) return vec4(0.0); float rim = smoothstep(0.18, 0.0, e); if (w < 0.5) return vec4(mix(c, hot, rim), 0.16 + rim * 0.7); float f = smoothstep(0.42, 0.75, fb(p * 4.0 + vec2(t * 0.4, -t * 1.6))); return vec4(mix(mix(d, c, f), hot, smoothstep(0.62, 0.82, n) * 0.9 + rim * 0.35), 0.88); }`,
};

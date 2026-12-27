// 시각 효과(셀 애니메이션풍): 초승달 베기, 찌르기 섬광, 타격 별빛, 충격 고리, 먼지, 번개, 투사체, 예고 장판, 무기 궤적.
//
// · 작은 조각(불꽃·별빛·먼지·연기 …)은 전부 GPU 입자 한 묶음(그리기 1회)으로 그린다. CPU 는 태어날 때만 값을 쓴다.
// · 큰 모양(베기·고리·기둥 …)은 종류별로 메시를 재사용한다(풀).
// · 모든 재질은 "미리 곱한 알파" 혼합: 불투명도 0 이면 더하기(빛), 1 이면 덮어 그리기 → 밝은 배경에서도 또렷하다.
import * as THREE from 'three';
import { groundAt } from './terrain.js';

// ------------------------------------------------------------------ 색 (셰이더에는 화면에 보일 sRGB 값을 그대로 넘긴다)
const colorCache = new Map();
function C(c) {
  if (c && c.isColor) return c;
  let v = colorCache.get(c);
  if (!v) { v = new THREE.Color(c).convertLinearToSRGB(); colorCache.set(c, v); }
  return v;
}
const _hsl = { h: 0, s: 0, l: 0 };
function derive(c, tag, fn) {
  const src = C(c);
  const key = tag + (c && c.isColor ? ((c.r * 255) | 0) + ',' + ((c.g * 255) | 0) + ',' + ((c.b * 255) | 0) : c);
  let v = colorCache.get(key);
  if (!v) { src.getHSL(_hsl); v = new THREE.Color(); fn(v, _hsl); colorCache.set(key, v); }
  return v;
}
// 짙고 선명한 가장자리 색 / 흰빛에 가까운 심 색
const deep = (c) => derive(c, 'deep:', (v, h) => v.setHSL(h.h, Math.min(1, h.s * 1.25 + 0.15), Math.max(0.2, h.l * 0.62)));
const lite = (c) => derive(c, 'lite:', (v, h) => v.setHSL(h.h, h.s * 0.7, Math.min(0.97, h.l + (1 - h.l) * 0.68)));
const WHITE = C('#ffffff');

const PM = {
  transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
  blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
};

const _up = new THREE.Vector3(0, 1, 0), _n = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _hp = new THREE.Vector3();
const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const waterY = (x, z) => Math.max(groundAt(x, z), 0);

// ------------------------------------------------------------------ 조각 모양 (입자·투사체 머리 공용)
// uv: -1..1, k: 수명 0..1, cA: 바깥 색, cB: 심 색.  반환: rgb, 덮는 정도
const SHAPES = /* glsl */`
float hash1(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
vec4 fxShape(float shape, vec2 uv, float k, float seed, vec3 cA, vec3 cB) {
  float r = length(uv);
  float cover = 0.0, core = 0.0;
  if (shape < 0.5) {                 // 0 원반: 심이 밝은 동그라미, 끝에 줄어든다
    float R = 0.96 * (1.0 - smoothstep(0.45, 1.0, k));
    float ad = fwidth(r) + 0.002;
    cover = 1.0 - smoothstep(R - ad, R + ad, r);
    core = 1.0 - smoothstep(R * 0.58 - ad, R * 0.58 + ad, r);
  } else if (shape < 1.5) {          // 1 반짝임: 네 갈래 별
    float d = pow(abs(uv.x), 0.5) + pow(abs(uv.y), 0.5);
    float R = 0.98 * (k < 0.22 ? k / 0.22 : 1.0 - (k - 0.22) / 0.78);
    float ad = fwidth(d) + 0.002;
    cover = 1.0 - smoothstep(R - ad, R + ad, d);
    core = 1.0 - smoothstep(R * 0.74 - ad, R * 0.74 + ad, d);
  } else if (shape < 2.5) {          // 2 타격 섬광: 길이가 제각각인 가시 별
    float a = atan(uv.y, uv.x);
    float n = 6.0 + floor(seed * 4.0);
    float ph = a * n * 0.5 + seed * 6.2832;
    float idx = floor(ph / 3.14159 + 0.5);
    float len = 0.45 + 0.55 * hash1(idx + seed * 37.0);
    float sp = pow(abs(cos(ph)), mix(7.0, 22.0, k));
    float grow = 0.6 + 0.4 * min(1.0, k / 0.16);
    float R = max(0.3 * (1.0 - k), sp * len * grow * (1.0 - 0.35 * k));
    float d = r - R;
    float ad = fwidth(d) + 0.002;
    cover = 1.0 - smoothstep(-ad, ad, d);
    core = 1.0 - smoothstep(-ad, ad, r - R * 0.55);
  } else if (shape < 3.5) {          // 3 고리: 퍼지며 가늘어진다
    float w = 0.012 + 0.075 * (1.0 - k) * (1.0 - k);
    float d = abs(r - (0.97 - w)) - w;
    float ad = fwidth(r) + 0.002;
    cover = 1.0 - smoothstep(-ad, ad, d);
    core = cover * step(0.97 - w, r);
  } else if (shape < 4.5) {          // 4 뭉게: 울퉁불퉁한 덩이(먼지·연기), 위쪽이 밝다
    // 크고 작은 덩이 다섯이 겹친 구름. 덩이마다 위쪽이 밝고, 스러질 때는 가운데부터 구멍이 난다
    float d = 9.0, top = -9.0, ad = fwidth(r) + 0.002;
    for (int i = 0; i < 5; i++) {
      float fi = float(i), a = fi * 1.2566 + seed * 6.2832, rr = i == 0 ? 0.52 : 0.3 + 0.14 * hash1(fi + seed * 17.0);
      vec2 c = i == 0 ? vec2(0.0) : vec2(cos(a), sin(a)) * (0.42 + 0.1 * hash1(fi + seed * 31.0));
      float e = length(uv - c) - rr * (1.0 - 0.55 * k * k);
      d = min(d, e);
      if (e < 0.0) top = max(top, dot(uv - c, vec2(-0.45, 0.89)) / rr + 0.12 * c.y);
    }
    cover = 1.0 - smoothstep(-ad, ad, d);
    float ha = seed * 6.2832;
    float hole = length(uv - vec2(cos(ha), sin(ha)) * 0.62) - 1.75 * smoothstep(0.42, 1.0, k);
    cover *= smoothstep(-ad, ad, hole);
    core = 0.62 * smoothstep(-0.02, 0.02, top) + 0.38 * smoothstep(0.42, 0.46, top);
  } else if (shape < 5.5) {          // 5 줄 불꽃: 진행 방향(+y)으로 뾰족한 창날, 꼬리부터 줄어든다
    float y0 = -1.0 + 1.5 * k;
    float w = clamp((uv.y - y0) / (1.8 - 1.5 * k), 0.0, 1.0) * clamp((1.0 - uv.y) / 0.2, 0.0, 1.0) * (1.0 - 0.35 * k);
    float d = abs(uv.x) - w * 0.95;
    float ad = fwidth(uv.x) + 0.002;
    cover = (1.0 - smoothstep(-ad, ad, d)) * step(y0, uv.y);
    core = 1.0 - smoothstep(-ad, ad, abs(uv.x) - w * 0.42);
  } else if (shape < 6.5) {          // 6 조각: 마름모(얼음·돌·꽃잎), 한쪽 면이 밝다
    float R = 0.95 * (1.0 - smoothstep(0.55, 1.0, k));
    float d = abs(uv.x) * 1.7 + abs(uv.y) - R;
    float ad = fwidth(d) + 0.002;
    cover = 1.0 - smoothstep(-ad, ad, d);
    core = cover * step(0.0, uv.x * 0.8 + uv.y * 0.35);
  } else if (shape > 7.5) {          // 8 칼자국: 한쪽 끝에서 다른 끝으로 순식간에 그어지고, 양 끝이 뾰족한 채 가늘어진다
    float y1 = -1.0 + 2.0 * min(1.0, k / 0.16 + 0.35);
    float w = (1.0 - uv.y * uv.y) * (1.0 - smoothstep(0.28, 1.0, k)) * smoothstep(0.0, 0.12, y1 - uv.y);
    float d = abs(uv.x) - w * 0.95;
    float ad = fwidth(uv.x) + 0.002;
    cover = 1.0 - smoothstep(-ad, ad, d);
    core = 1.0 - smoothstep(-ad, ad, abs(uv.x) - w * 0.55);
  } else {                           // 7 불꽃: 위로 뾰족한 물방울
    float t = uv.y * 0.5 + 0.5;
    float sway = sin(t * 5.0 + seed * 20.0 + k * 9.0) * 0.14 * t;
    float w = sqrt(max(t, 0.0)) * (1.0 - t) * 2.4 * (1.0 - smoothstep(0.25, 1.0, k));
    float d = abs(uv.x - sway) - w;
    float ad = fwidth(uv.x) + 0.002;
    cover = (1.0 - smoothstep(-ad, ad, d)) * step(0.0, t);
    core = 1.0 - smoothstep(-ad, ad, abs(uv.x - sway * 0.6) - w * 0.5 + 0.12 * (1.0 - t));
    core *= step(t, 0.72);
  }
  return vec4(mix(cA, cB, core), cover);
}`;

// ------------------------------------------------------------------ GPU 입자
const PCAP = 768, PS = 24;
const SH = { disc: 0, glint: 1, star: 2, ring: 3, puff: 4, streak: 5, shard: 6, flame: 7, cut: 8 };

class Particles {
  constructor(scene, uTime) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const data = this.data = new Float32Array(PCAP * PS);
    for (let i = 0; i < PCAP; i++) { data[i * PS + 6] = -1e6; data[i * PS + 7] = 1; }
    const ib = this.buf = new THREE.InstancedInterleavedBuffer(data, PS, 1);
    ib.setUsage(THREE.DynamicDrawUsage);
    const at = (name, n, off) => g.setAttribute(name, new THREE.InterleavedBufferAttribute(ib, n, off));
    at('iPos', 3, 0); at('iVel', 3, 3); at('iA', 4, 6); at('iB', 4, 10); at('iC', 4, 14); at('iD', 4, 18); at('iE', 2, 22);
    g.instanceCount = PCAP;
    this.mat = new THREE.ShaderMaterial({
      ...PM,
      uniforms: { uTime },
      vertexShader: /* glsl */`
        uniform float uTime;
        attribute vec3 iPos; attribute vec3 iVel; attribute vec4 iA; attribute vec4 iB; attribute vec4 iC; attribute vec4 iD; attribute vec2 iE;
        varying vec2 vUv; varying vec3 vCa; varying vec3 vCb; varying float vK; varying float vShape; varying float vSeed; varying vec2 vE;
        void main(){
          float age = uTime - iA.x;
          float k = age / iA.y;
          if (k < 0.0 || k >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          float drag = iC.w;
          float f = drag > 0.001 ? (1.0 - exp(-drag * age)) / drag : age;
          vec3 p = iPos + iVel * f;
          p.y -= 0.5 * iB.w * age * age;
          vec3 vel = iVel * exp(-drag * age);
          vel.y -= iB.w * age;
          float size = mix(iA.z, iA.w, 1.0 - (1.0 - k) * (1.0 - k));
          vec4 mv = viewMatrix * vec4(p, 1.0);
          vec2 off;
          if (iD.w != 0.0) {
            vec3 vv = (viewMatrix * vec4(vel, 0.0)).xyz;
            float sp = length(vv.xy);
            vec2 dir = sp > 1e-4 ? vv.xy / sp : vec2(0.0, 1.0);
            float len = iD.w > 0.0 ? size * (1.0 + iD.w * length(vel)) : size * -iD.w;
            off = dir * position.y * len + vec2(-dir.y, dir.x) * position.x * size;
          } else {
            float a = iB.y + iB.z * age;
            float c = cos(a), s = sin(a);
            off = vec2(position.x * c - position.y * s, position.x * s + position.y * c) * size;
          }
          mv.xy += off;
          gl_Position = projectionMatrix * mv;
          vUv = position.xy * 2.0;
          vCa = iC.rgb; vCb = iD.rgb; vK = k; vShape = iB.x; vE = iE;
          vSeed = fract(iA.x * 13.37 + iPos.x * 7.13 + iPos.z * 3.31 + iB.y);
        }`,
      fragmentShader: /* glsl */`
        varying vec2 vUv; varying vec3 vCa; varying vec3 vCb; varying float vK; varying float vShape; varying float vSeed; varying vec2 vE;
        ${SHAPES}
        void main(){
          vec4 s = fxShape(vShape, vUv, vK, vSeed, vCa, vCb);
          float cover = s.a * vE.y;
          if (cover < 0.01) discard;
          gl_FragColor = vec4(s.rgb * cover, cover * vE.x);
        }`,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    scene.add(this.mesh);
    this.next = 0;
    this.dirty = false;
    this.uTime = uTime;
  }

  // 모양, 위치, 속도, 수명, 크기(처음→끝), 색(바깥·심), 중력, 저항, 늘어남(>0 속도 비례, <0 고정 비율), 불투명(0 빛 … 1 덮기), 회전, 회전 속도, 지연, 알파
  spawn(shape, x, y, z, vx, vy, vz, life, s0, s1, cA, cB, grav = 0, drag = 0, stretch = 0, opq = 0, rot = 0, rotSp = 0, delay = 0, alpha = 1) {
    const d = this.data, o = this.next * PS;
    this.next = (this.next + 1) % PCAP;
    d[o] = x; d[o + 1] = y; d[o + 2] = z;
    d[o + 3] = vx; d[o + 4] = vy; d[o + 5] = vz;
    d[o + 6] = this.uTime.value + delay; d[o + 7] = life; d[o + 8] = s0; d[o + 9] = s1;
    d[o + 10] = shape; d[o + 11] = rot; d[o + 12] = rotSp; d[o + 13] = grav;
    d[o + 14] = cA.r; d[o + 15] = cA.g; d[o + 16] = cA.b; d[o + 17] = drag;
    d[o + 18] = cB.r; d[o + 19] = cB.g; d[o + 20] = cB.b; d[o + 21] = stretch;
    d[o + 22] = opq; d[o + 23] = alpha;
    this.dirty = true;
  }

  flush() { if (this.dirty) { this.buf.needsUpdate = true; this.dirty = false; } }
}

// ------------------------------------------------------------------ 큰 모양 재질들
// 붓결: 큰 모양들이 함께 쓰는 부드러운 잡음
const BRUSH = /* glsl */`float bh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float bnoise(vec2 p){ vec2 i = floor(p), f = p - i; f *= f * (3.0 - 2.0 * f); return mix(mix(bh(i), bh(i + vec2(1.0, 0.0)), f.x), mix(bh(i + vec2(0.0, 1.0)), bh(i + 1.0), f.x), f.y); }`;
// 초승달 베기: 한 바퀴 띠 위에서 "머리"가 먼저 달리고 "꼬리"가 뒤따라오며 닦아낸다
const ARC_V1 = (1 - 0.3) / (1.06 - 0.3);
function makeArcMesh() {
  const g = makeArcMesh.geo || (makeArcMesh.geo = (() => {
    const seg = 72, pos = [], uv = [], idx = [];
    for (let i = 0; i <= seg; i++) {
      const u = i / seg, th = (u - 0.5) * Math.PI * 2, s = Math.sin(th), c = Math.cos(th);
      pos.push(s * 0.3, 0, c * 0.3, s * 1.06, 0, c * 1.06);
      uv.push(u, 0, u, 1);
    }
    for (let i = 0; i < seg; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    gg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    gg.setIndex(idx);
    return gg;
  })());
  const mat = new THREE.ShaderMaterial({
    ...PM,
    uniforms: {
      uP: { value: 0 }, uSpan: { value: 2 }, uFlip: { value: 0 }, uSeed: { value: 0 }, uWidth: { value: 0.5 },
      uCore: { value: new THREE.Color() }, uMain: { value: new THREE.Color() }, uEdge: { value: new THREE.Color() },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform float uP; uniform float uSpan; uniform float uFlip; uniform float uSeed; uniform float uWidth;
      uniform vec3 uCore; uniform vec3 uMain; uniform vec3 uEdge;
      varying vec2 vUv;
      ${BRUSH}
      void main(){
        float th = (vUv.x - 0.5) * 6.2831853;
        float s = th / uSpan + 0.5;
        if (uFlip > 0.5) s = 1.0 - s;
        float head = 1.0 - pow(1.0 - min(1.0, uP / 0.4), 2.4);
        float tl = smoothstep(0.1, 1.0, uP); tl *= tl;
        float q = (s - tl) / max(0.001, head - tl);
        if (s < 0.0 || s > 1.0 || q <= 0.0 || q >= 1.0) discard;
        float prof = pow(sin(3.14159 * pow(q, 0.75)), 0.65);
        prof *= 1.0 - 0.28 * (0.5 + 0.5 * sin(q * 17.0 + uSeed * 6.2832)) * (1.0 - q);
        float w = ${ARC_V1.toFixed(4)} * uWidth * prof * (1.0 - smoothstep(0.5, 1.0, uP));
        float lo = ${ARC_V1.toFixed(4)} - w;
        float ad = fwidth(vUv.y) + 0.0015;
        float cover = smoothstep(lo - ad, lo + ad, vUv.y) * (1.0 - smoothstep(${ARC_V1.toFixed(4)} - ad, ${ARC_V1.toFixed(4)} + ad, vUv.y));
        if (cover < 0.01) discard;
        float e = (vUv.y - lo) / max(w, 0.0005);
        // 마른 붓: 획의 뒤쪽일수록 결을 따라 갈라지고, 날 끝은 하얗게 빛난다. 안쪽은 빛이 번지며 옅어진다
        float g1 = bnoise(vec2(vUv.y * 46.0 + uSeed * 9.0, s * 5.0 + uSeed * 31.0)), g2 = bnoise(vec2(vUv.y * 120.0 - uSeed * 5.0, s * 9.0));
        float dry = smoothstep(0.0, 0.16, g1 * 0.65 + g2 * 0.35 - 0.62 * (1.0 - smoothstep(0.0, 0.72, q)) - 0.3 * smoothstep(0.35, 1.0, uP) + 0.22 * e);
        float m1 = smoothstep(0.02, 0.38, e), m2 = smoothstep(0.66, 0.86, e + (g1 - 0.5) * 0.34), m3 = smoothstep(0.86, 0.95, e);
        vec3 col = mix(mix(uEdge, uMain, m1), uCore, m2 * 0.82 + m3 * 0.18);
        cover *= dry;
        float body = smoothstep(0.0, 0.5, e);
        gl_FragColor = vec4(col * cover * mix(0.42, 1.0 + m3 * 0.25, body), cover * mix(0.12, 0.9, body * (0.55 + 0.45 * m2)));
      }`,
  });
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  m.renderOrder = 5;
  return m;
}

// 찌르기·돌진 섬광: 앞으로 뻗는 창날 (십자로 겹친 두 면)
function makeLanceMesh() {
  const g = makeLanceMesh.geo || (makeLanceMesh.geo = (() => {
    const gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 0, 1, -0.5, 0, 1, 0, -0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1], 3));
    gg.setAttribute('uv', new THREE.Float32BufferAttribute([-1, 0, 1, 0, 1, 1, -1, 1, -1, 0, 1, 0, 1, 1, -1, 1], 2));
    gg.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
    return gg;
  })());
  const mat = new THREE.ShaderMaterial({
    ...PM,
    uniforms: { uP: { value: 0 }, uCore: { value: new THREE.Color() }, uMain: { value: new THREE.Color() }, uEdge: { value: new THREE.Color() } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform float uP; uniform vec3 uCore; uniform vec3 uMain; uniform vec3 uEdge; varying vec2 vUv;
      ${BRUSH}
      void main(){
        float head = 1.0 - pow(1.0 - min(1.0, uP / 0.32), 2.2);
        float tl = smoothstep(0.18, 1.0, uP);
        float q = (vUv.y - tl) / max(0.001, head - tl);
        if (q <= 0.0 || q >= 1.0) discard;
        float prof = pow(q, 0.55) * (1.0 - pow(q, 6.0)) * 1.25;
        float w = min(1.0, prof) * (1.0 - smoothstep(0.45, 1.0, uP)) * 0.96;
        float ad = fwidth(vUv.x) + 0.002;
        float cover = 1.0 - smoothstep(w - ad, w + ad, abs(vUv.x));
        if (cover < 0.01) discard;
        // 바람을 가른 결: 꼬리로 갈수록 가닥가닥 갈라지고, 심은 머리 쪽에만 하얗게 남는다
        float e = abs(vUv.x) / max(w, 0.001);
        float g = bnoise(vec2(vUv.x * 13.0 + 7.0, vUv.y * 2.2 - uP * 3.0)) * 0.7 + bnoise(vec2(vUv.x * 34.0, vUv.y * 4.0)) * 0.3;
        cover *= smoothstep(0.0, 0.2, g - 0.66 * (1.0 - smoothstep(0.0, 0.62, q)) - 0.3 * smoothstep(0.4, 1.0, uP) + 0.12);
        float core = (1.0 - smoothstep(0.1, 0.42, e)) * smoothstep(0.25, 0.8, q);
        float mid = 1.0 - smoothstep(0.35, 1.0, e);
        vec3 col = mix(mix(uEdge, uMain, mid), uCore, core);
        gl_FragColor = vec4(col * cover * mix(0.4, 1.0, max(mid, core)), cover * mix(mix(0.1, 0.55, mid), 0.95, core));
      }`,
  });
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  m.renderOrder = 5;
  return m;
}

// 지면 충격 고리: 바깥 테는 흰 선, 안쪽으로 가시가 끌린다
const RING_V1 = (1 - 0.45) / (1.04 - 0.45);
// 땅의 높낮이를 따라 눕는 무늬: 자리를 일곱 칸씩 나눠 잰 높이(alignToGround 가 적는다)로 꼭짓점을 들어 올린다. uK: 지금 크기 ÷ 잰 크기
const LAY = /* glsl */`
  uniform float uG[49]; uniform float uK;
  vec3 lay(vec3 p){
    vec2 q = clamp((p.xz * uK * 0.5 + 0.5) * 6.0, 0.0, 5.999); int k = int(q.y) * 7 + int(q.x); vec2 f = fract(q);
    p.y += mix(mix(uG[k], uG[k + 1], f.x), mix(uG[k + 7], uG[k + 8], f.x), f.y) / uK; return p;
  }`;
const layU = () => ({ uG: { value: new Float32Array(49) }, uK: { value: 1 } });
function makeRingMesh() {
  const g = makeRingMesh.geo || (makeRingMesh.geo = (() => {
    const seg = 64, pos = [], uv = [], idx = [];
    for (let i = 0; i <= seg; i++) {
      const u = i / seg, th = u * Math.PI * 2, s = Math.sin(th), c = Math.cos(th);
      pos.push(s * 0.45, 0, c * 0.45, s * 1.04, 0, c * 1.04);
      uv.push(u, 0, u, 1);
    }
    for (let i = 0; i < seg; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    gg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    gg.setIndex(idx);
    return gg;
  })());
  const mat = new THREE.ShaderMaterial({
    ...PM, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    uniforms: { ...layU(), uP: { value: 0 }, uSeed: { value: 0 }, uTeeth: { value: 22 }, uWidth: { value: 1 }, uCore: { value: new THREE.Color() }, uMain: { value: new THREE.Color() } },
    vertexShader: `${LAY} varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(lay(position), 1.0); }`,
    fragmentShader: /* glsl */`
      uniform float uP; uniform float uSeed; uniform float uTeeth; uniform float uWidth; uniform vec3 uCore; uniform vec3 uMain; varying vec2 vUv;
      float hash1(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
      ${BRUSH}
      void main(){
        // 먼지를 밀어내는 바람결: 가는 가닥이 안쪽으로 길게 끌린다(잡음이 이음매에서 끊기지 않게 원 위의 점으로 읽는다)
        float th = vUv.x * 6.2831853;
        vec2 rp = vec2(cos(th), sin(th)) * uTeeth * 0.42;
        float cell = floor(vUv.x * uTeeth);
        float tooth = pow(bnoise(rp + uSeed * 37.0), 1.6) * 0.8 + pow(bnoise(rp * 3.1 + uSeed * 11.0), 2.0) * 0.55;
        float fade = (1.0 - uP) * sqrt(1.0 - uP);
        // 끝나갈 때는 테가 토막토막 끊기며 사라진다(가는 원이 남지 않게)
        float gone = step(hash1(cell * 1.31 + uSeed * 7.0), (uP - 0.45) * 2.2);
        float rim = 0.11 * (1.0 - uP) * uWidth * (1.0 - gone);
        float w = rim + 0.62 * tooth * fade * uWidth * (1.0 - gone);
        float lo = ${RING_V1.toFixed(4)} - w;
        float ad = fwidth(vUv.y) + 0.002;
        float cover = smoothstep(lo - ad, lo + ad, vUv.y) * (1.0 - smoothstep(${RING_V1.toFixed(4)} - ad, ${RING_V1.toFixed(4)} + ad, vUv.y));
        if (cover < 0.01) discard;
        float core = smoothstep(${RING_V1.toFixed(4)} - rim - ad, ${RING_V1.toFixed(4)} - rim + ad, vUv.y);
        float in1 = (vUv.y - lo) / max(w, 0.001);
        gl_FragColor = vec4(mix(uMain, uCore, core * 0.8) * cover * mix(0.15 + 0.7 * in1 * in1, 1.0, core), cover * mix(0.5 * in1 * in1, 0.9, core));
      }`,
  });
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  m.renderOrder = 4;
  return m;
}

// 바닥 무늬(갈라진 땅, 진법 원) 공용 판
function groundQuad() {
  return groundQuad.geo || (groundQuad.geo = (() => { const g = new THREE.PlaneGeometry(2, 2, 12, 12); g.rotateX(-Math.PI / 2); return g; })());
}
const DECAL = { ...PM, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 };

function makeCrackMesh() {
  const mat = new THREE.ShaderMaterial({
    ...DECAL,
    uniforms: { uP: { value: 0 }, uSeed: { value: 0 }, uGlow: { value: new THREE.Color() }, uDark: { value: new THREE.Color() }, ...layU() },
    vertexShader: `${LAY} varying vec2 vUv; void main(){ vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(lay(position), 1.0); }`,
    fragmentShader: /* glsl */`
      uniform float uP; uniform float uSeed; uniform vec3 uGlow; uniform vec3 uDark; varying vec2 vUv;
      float hash1(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
      float tri(float x){ return abs(fract(x) - 0.5) * 2.0 - 0.5; }
      // 꺾이며 뻗는 금 한 벌: n 갈래, r0 부터 시작, 굵기 w
      float cracks(vec2 p, float r, float n, float seed, float r0, float lenK, float w){
        float a = atan(p.y, p.x) + tri(r * 2.7 + seed * 7.0) * 0.2 + tri(r * 6.1 + seed * 3.0) * 0.09;
        float t = a / 6.2831853 * n + seed * 5.0;
        float cell = floor(t), f = fract(t) - 0.5;
        float h = hash1(cell + seed * 17.0), h2 = hash1(cell * 1.7 + seed * 3.0);
        f -= (h - 0.5) * 0.5;
        float len = (0.45 + 0.55 * h2) * lenK;
        float d = abs(f) * (6.2831853 / n) * r;
        float lw = w * (1.0 - r / max(len, 0.001)) + 0.002;
        float ad = fwidth(d) + 0.0015;
        return (1.0 - smoothstep(lw - ad, lw + ad, d)) * step(r, len) * step(r0, r);
      }
      void main(){
        float r = length(vUv);
        if (r > 1.0) discard;
        float grow = 1.0 - pow(1.0 - min(1.0, uP / 0.06), 2.0);
        float l1 = cracks(vUv, r, 7.0, uSeed, 0.0, grow, 0.03);
        float l2 = cracks(vUv, r, 11.0, uSeed + 0.37, 0.2, grow * 0.6, 0.016);
        float a0 = atan(vUv.y, vUv.x);
        // 가운데 패인 자국(모난 별꼴)
        float pit = 1.0 - smoothstep(0.075, 0.09, r * (1.0 + 0.5 * tri(a0 * 0.8 + uSeed * 3.0)));
        float cover = max(max(l1, l2), pit) * (1.0 - smoothstep(0.55, 1.0, uP));
        if (cover < 0.01) discard;
        float hot = 1.0 - smoothstep(0.05, 0.38, uP);
        // 달아오른 금 → 식어서 어두운 금. 굵은 금의 속은 한동안 밝다
        float inner = cracks(vUv, r, 7.0, uSeed, 0.0, grow, 0.012) * (1.0 - smoothstep(0.2, 0.6, uP));
        vec3 col = mix(uDark, uGlow, max(hot, inner));
        gl_FragColor = vec4(col * cover, cover * mix(0.8, 0.3, max(hot, inner)));
      }`,
  });
  const m = new THREE.Mesh(groundQuad(), mat);
  m.frustumCulled = false;
  m.renderOrder = 2;
  return m;
}

// 진법 원: 두 겹 테 + 팔괘 눈금 + 엇갈린 네모 둘
function makeSigilMesh() {
  const mat = new THREE.ShaderMaterial({
    ...DECAL,
    uniforms: { uP: { value: 0 }, uT: { value: 0 }, uSeed: { value: 0 }, uCore: { value: new THREE.Color() }, uMain: { value: new THREE.Color() }, ...layU() },
    vertexShader: `${LAY} varying vec2 vUv; void main(){ vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(lay(position), 1.0); }`,
    fragmentShader: /* glsl */`
      uniform float uP; uniform float uT; uniform float uSeed; uniform vec3 uCore; uniform vec3 uMain; varying vec2 vUv;
      float hash1(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
      float band(float x, float c, float w, float ad){ return 1.0 - smoothstep(w - ad, w + ad, abs(x - c)); }
      ${BRUSH}
      float sq(vec2 p, float rot){ float c = cos(rot), s = sin(rot); vec2 q = abs(vec2(p.x * c - p.y * s, p.x * s + p.y * c)); return max(q.x, q.y); }
      void main(){
        float r = length(vUv);
        float grow = 1.0 - pow(1.0 - min(1.0, uP / 0.14), 2.0);
        if (r > grow) discard;
        float ad = fwidth(r) + 0.003;
        float a = atan(vUv.y, vUv.x);
        float ink = bnoise(vUv * 9.0 + uSeed * 13.0);      // 먹이 고르지 않게 묻은 선
        float lines = band(r, 0.95, 0.007 + 0.013 * ink, ad) + band(r, 0.84, 0.007, ad);
        // 팔괘: 여덟 칸마다 세 줄, 일부는 가운데가 끊긴다
        float seg = (a + uT * 0.5) / 6.2831853 * 8.0;
        float ci = floor(seg), cf = fract(seg);
        float row = (r - 0.56) / 0.24 * 3.0;
        float ri = floor(row), rf = fract(row);
        float inRow = step(0.0, row) * step(row, 3.0) * step(0.34, rf) * step(rf, 0.68);
        float broken = step(0.5, hash1(ci * 3.0 + ri + 1.0 + floor(uSeed * 8.0))) * step(0.42, cf) * step(cf, 0.58);
        lines += inRow * step(0.16, cf) * step(cf, 0.84) * (1.0 - broken);
        // 안쪽: 서로 반대로 도는 네모 둘
        lines += band(sq(vUv, uT * 0.8), 0.36, 0.011, ad) + band(sq(vUv, 0.7854 - uT * 0.8), 0.36, 0.011, ad);
        lines += band(r, 0.2, 0.012, ad);
        lines = min(1.0, lines);
        float glow = step(r, 0.95) * (0.1 + 0.34 * pow(r / 0.95, 6.0) + 0.16 * exp(-r * r * 26.0));      // 테 안쪽으로 번지는 빛
        float cover = max(lines * (0.62 + 0.38 * ink), glow) * smoothstep(0.0, 0.22, bnoise(vUv * 5.0 + uSeed * 29.0) + 0.24 - 1.24 * smoothstep(0.6, 1.0, uP));
        if (cover < 0.01) discard;
        vec3 col = mix(uMain, uCore, lines * 0.42);
        gl_FragColor = vec4(col * cover, cover * mix(0.25, 0.7, lines));
      }`,
  });
  const m = new THREE.Mesh(groundQuad(), mat);
  m.frustumCulled = false;
  m.renderOrder = 3;
  return m;
}

// 빛기둥: 위로 흐르는 빛줄기
function makePillarMesh() {
  const g = makePillarMesh.geo || (makePillarMesh.geo = (() => { const gg = new THREE.CylinderGeometry(1, 1, 1, 28, 1, true); gg.translate(0, 0.5, 0); return gg; })());
  const mat = new THREE.ShaderMaterial({
    ...PM,
    uniforms: { uP: { value: 0 }, uT: { value: 0 }, uSeed: { value: 0 }, uCore: { value: new THREE.Color() }, uMain: { value: new THREE.Color() } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform float uP; uniform float uT; uniform float uSeed; uniform vec3 uCore; uniform vec3 uMain; varying vec2 vUv;
      float hash1(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
      void main(){
        float n = 14.0;
        float cell = floor(vUv.x * n), f = fract(vUv.x * n);
        float h = hash1(cell + uSeed * 31.0);
        float y = fract(vUv.y * (0.5 + h * 0.6) - uT * (1.2 + h * 1.8) + h);
        float dash = step(y, 0.5);
        float wide = (0.08 + 0.2 * h) * (0.3 + 0.7 * y / 0.5);       // 위쪽(머리)이 굵고 꼬리가 가늘다
        float bx = abs(f - 0.5) / wide;
        float bar = (1.0 - smoothstep(0.25, 1.0, bx)) * dash * smoothstep(0.0, 0.1, y) * (1.0 - smoothstep(0.42, 0.5, y));
        float top = 1.0 - smoothstep(0.4, 1.0, vUv.y);
        float base = pow(1.0 - min(1.0, vUv.y / (0.1 + 0.12 * h)), 2.0) * 0.55;
        float cover = max(bar * top, base) * (1.0 - smoothstep(0.6, 1.0, uP));
        if (cover < 0.02) discard;
        float core = (1.0 - smoothstep(0.1, 0.45, bx)) * bar;
        gl_FragColor = vec4(mix(uMain, uCore, core) * cover, cover * mix(0.6, 0.25, core));
      }`,
  });
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  m.renderOrder = 5;
  return m;
}

// 번개: 꺾은선을 따라가는 십자 띠 (지오메트리는 메시마다 따로, 위치만 고쳐 쓴다)
const BOLT_N = 22;
function makeBoltMesh() {
  const g = new THREE.BufferGeometry();
  const n = (BOLT_N + 1) * 4;
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
  const uv = new Float32Array(n * 2), idx = [];
  for (let i = 0; i <= BOLT_N; i++) for (let s = 0; s < 4; s++) { uv[(i * 4 + s) * 2] = s % 2 ? 1 : -1; uv[(i * 4 + s) * 2 + 1] = i / BOLT_N; }
  for (let i = 0; i < BOLT_N; i++) for (const o of [0, 2]) { const a = i * 4 + o, b = a + 4; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    ...PM,
    uniforms: { uA: { value: 1 }, uCore: { value: new THREE.Color() }, uMain: { value: new THREE.Color() } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform float uA; uniform vec3 uCore; uniform vec3 uMain; varying vec2 vUv;
      void main(){
        // 가는 흰 심, 색 띠, 그 둘레로 번지는 빛
        float x = abs(vUv.x), ad = fwidth(vUv.x) + 0.002;
        float w = 0.34 * uA;
        float core = 1.0 - smoothstep(w * 0.5 - ad, w * 0.5 + ad, x);
        float band = 1.0 - smoothstep(w - ad, w + ad, x);
        float halo = pow(1.0 - x, 2.6) * 0.42 * uA;
        gl_FragColor = vec4(mix(uMain, uCore, core) * band + uMain * halo * (1.0 - band), band * mix(0.55, 1.0, core));
      }`,
  });
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  m.renderOrder = 6;
  return m;
}
function setBolt(mesh, x0, y0, z0, x1, y1, z1, jitter, width) {
  const p = mesh.geometry.attributes.position.array;
  let ax = 0, az = 0, bx = 0, bz = 0;
  for (let i = 0; i <= BOLT_N; i++) {
    // 크게 꺾이는 마디(네 칸마다) 위에 잔 떨림을 얹는다
    if (i % 4 === 0) { ax = bx; az = bz; const e = i + 4 >= BOLT_N ? 0 : jitter * 1.1; bx = (Math.random() - 0.5) * 2 * e; bz = (Math.random() - 0.5) * 2 * e; }
    const t = i / BOLT_N, f = (i % 4) / 4, j = i === 0 || i === BOLT_N ? 0 : jitter * 0.22;
    const x = x0 + (x1 - x0) * t + (i ? ax + (bx - ax) * f : 0) + (Math.random() - 0.5) * 2 * j, y = y0 + (y1 - y0) * t, z = z0 + (z1 - z0) * t + (i ? az + (bz - az) * f : 0) + (Math.random() - 0.5) * 2 * j;
    const w = width * 1.35 * (1 - 0.4 * t);
    const o = i * 12;
    p[o] = x - w; p[o + 1] = y; p[o + 2] = z; p[o + 3] = x + w; p[o + 4] = y; p[o + 5] = z;
    p[o + 6] = x; p[o + 7] = y; p[o + 8] = z - w; p[o + 9] = x; p[o + 10] = y; p[o + 11] = z + w;
  }
  mesh.geometry.attributes.position.needsUpdate = true;
}

// 얼음 가시 다발 (한 메시)
function makeSpikesMesh() {
  const g = makeSpikesMesh.geo || (makeSpikesMesh.geo = (() => {
    const pos = [], col = [];
    const light = C('#f2fdff'), mid = C('#9fe4ff'), dark = C('#3f9fe6');
    const N = 16;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2 + rnd(-0.15, 0.15), rr = i % 3 === 0 ? rnd(0.4, 0.55) : rnd(0.68, 0.98);
      const bx = Math.sin(a) * rr, bz = Math.cos(a) * rr, h = (i % 3 === 0 ? rnd(0.55, 0.8) : rnd(0.25, 0.55)), w = h * rnd(0.13, 0.19);
      const lean = 0.35 * h;
      const tx = bx + Math.sin(a) * lean, tz = bz + Math.cos(a) * lean;
      const rot = rnd(0, Math.PI);
      for (let k = 0; k < 4; k++) {
        const a0 = rot + (k / 4) * Math.PI * 2, a1 = rot + ((k + 1) / 4) * Math.PI * 2;
        pos.push(bx + Math.cos(a0) * w, 0, bz + Math.sin(a0) * w, bx + Math.cos(a1) * w, 0, bz + Math.sin(a1) * w, tx, h, tz);
        const c = k === 0 ? light : k === 1 || k === 3 ? mid : dark;
        const cb = k === 0 ? mid : dark, ct = c.clone().lerp(light, 0.6);      // 끝으로 갈수록 투명하게 비치는 얼음
        col.push(cb.r, cb.g, cb.b, cb.r, cb.g, cb.b, ct.r, ct.g, ct.b);
      }
    }
    const gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    gg.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3));
    return gg;
  })());
  const mat = new THREE.ShaderMaterial({
    transparent: true, fog: false, side: THREE.DoubleSide,
    uniforms: { uA: { value: 1 }, uTint: { value: new THREE.Color(1, 1, 1) } },
    vertexShader: `attribute vec3 aCol; varying vec3 vC; void main(){ vC = aCol; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uA; uniform vec3 uTint; varying vec3 vC; void main(){ gl_FragColor = vec4(vC * uTint, uA); }`,
  });
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  return m;
}

// 무기 궤적 띠
const TRAIL_N = 26;
class Trail {
  constructor(fx) {
    this.fx = fx;
    const n = TRAIL_N * 2;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(n * 3); this.aT = new Float32Array(n).fill(-1e6); this.aS = new Float32Array(n);
    const aV = new Float32Array(n), idx = [];
    for (let i = 0; i < TRAIL_N; i++) aV[i * 2 + 1] = 1;
    for (let i = 0; i < TRAIL_N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aT', new THREE.BufferAttribute(this.aT, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aS', new THREE.BufferAttribute(this.aS, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aV', new THREE.BufferAttribute(aV, 1));
    g.setIndex(idx);
    this.mat = new THREE.ShaderMaterial({
      ...PM,
      uniforms: { uTime: fx.uTime, uLife: { value: 0.16 }, uWidth: { value: 0.8 }, uCore: { value: new THREE.Color() }, uMain: { value: new THREE.Color() }, uEdge: { value: new THREE.Color() } },
      vertexShader: /* glsl */`
        uniform float uTime; uniform float uLife; attribute float aT; attribute float aS; attribute float aV;
        varying float vAge; varying float vV; varying float vS;
        void main(){ vAge = (uTime - aT) / uLife; vV = aV; vS = aS; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */`
        uniform float uWidth; uniform vec3 uCore; uniform vec3 uMain; uniform vec3 uEdge;
        varying float vAge; varying float vV; varying float vS;
        void main(){
          if (vAge >= 1.0 || vAge < 0.0) discard;
          float w = uWidth * vS * (1.0 - vAge);
          float lo = 1.0 - w;
          float ad = fwidth(vV) + 0.002;
          float cover = smoothstep(lo - ad, lo + ad, vV);
          if (cover < 0.01 || w < 0.01) discard;
          float e = (vV - lo) / max(w, 0.001), ae = ad / max(w, 0.001);
          float m1 = smoothstep(0.25 - ae, 0.25 + ae, e), m2 = smoothstep(0.6 - ae, 0.6 + ae, e) * step(vAge, 0.6);
          vec3 col = mix(mix(uEdge, uMain, m1), uCore, m2);
          gl_FragColor = vec4(col * cover, cover * mix(mix(0.6, 0.4, m1), 0.9, m2));
        }`,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    this.has = false;
    this.lb = new THREE.Vector3(); this.ld = new THREE.Vector3(); this.ll = 0; this.lt = 0;
  }

  tint(color, core, edge) {
    const u = this.mat.uniforms;
    u.uMain.value.copy(C(color)); u.uCore.value.copy(C(core || lite(color))); u.uEdge.value.copy(C(edge || deep(color)));
  }

  reset(color, core, edge, life = 0.16, width = 0.8) {
    const u = this.mat.uniforms;
    this.tint(color, core, edge);
    u.uLife.value = life; u.uWidth.value = width;
    this.aT.fill(-1e6);
    this.has = false;
    this.mesh.geometry.attributes.aT.needsUpdate = true;
  }

  _raw(bx, by, bz, tx, ty, tz, t, s) {
    const p = this.pos, aT = this.aT, aS = this.aS;
    p.copyWithin(6, 0, p.length - 6); aT.copyWithin(2, 0, aT.length - 2); aS.copyWithin(2, 0, aS.length - 2);
    p[0] = bx; p[1] = by; p[2] = bz; p[3] = tx; p[4] = ty; p[5] = tz;
    aT[0] = aT[1] = t; aS[0] = aS[1] = s;
  }

  // 손잡이 쪽(base)·칼끝(tip) 월드 좌표를 매 프레임 넣는다. s: 세기 0..1
  push(base, tip, s) {
    const now = this.fx.uTime.value;
    _a.subVectors(tip, base);
    const len = _a.length() || 0.001;
    _a.multiplyScalar(1 / len);
    if (this.has) {
      // 빠른 휘두름은 사이를 호로 메워 각지지 않게 한다
      const ang = Math.acos(Math.max(-1, Math.min(1, _a.dot(this.ld))));
      const n = Math.min(5, Math.max(1, Math.ceil(ang / 0.24)));
      for (let i = 1; i <= n; i++) {
        const t = i / n;
        _b.copy(this.lb).lerp(base, t);
        _c.copy(this.ld).lerp(_a, t).normalize();
        const l = this.ll + (len - this.ll) * t;
        this._raw(_b.x, _b.y, _b.z, _b.x + _c.x * l, _b.y + _c.y * l, _b.z + _c.z * l, this.lt + (now - this.lt) * t, s);
      }
    } else this._raw(base.x, base.y, base.z, tip.x, tip.y, tip.z, now, s);
    this.has = true;
    this.lb.copy(base); this.ld.copy(_a); this.ll = len; this.lt = now;
    const at = this.mesh.geometry.attributes;
    at.position.needsUpdate = true; at.aT.needsUpdate = true; at.aS.needsUpdate = true;
  }
}

// 투사체 머리(카메라를 보는 판)
function makeSpriteMesh() {
  const g = makeSpriteMesh.geo || (makeSpriteMesh.geo = new THREE.PlaneGeometry(1, 1));
  const mat = new THREE.ShaderMaterial({
    ...PM,
    uniforms: { uShape: { value: 0 }, uK: { value: 0 }, uSeed: { value: 0 }, uSize: { value: 1 }, uRot: { value: 0 }, uOpq: { value: 0.6 }, uCa: { value: new THREE.Color() }, uCb: { value: new THREE.Color() } },
    vertexShader: /* glsl */`
      uniform float uSize; uniform float uRot; varying vec2 vUv;
      void main(){
        vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float c = cos(uRot), s = sin(uRot);
        mv.xy += vec2(position.x * c - position.y * s, position.x * s + position.y * c) * uSize;
        gl_Position = projectionMatrix * mv;
        vUv = position.xy * 2.0;
      }`,
    fragmentShader: /* glsl */`
      uniform float uShape; uniform float uK; uniform float uSeed; uniform float uOpq; uniform vec3 uCa; uniform vec3 uCb; varying vec2 vUv;
      ${SHAPES}
      void main(){
        vec4 s = fxShape(uShape, vUv, uK, uSeed, uCa, uCb);
        if (s.a < 0.01) discard;
        gl_FragColor = vec4(s.rgb * s.a, s.a * uOpq);
      }`,
  });
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  m.renderOrder = 6;
  return m;
}

// ------------------------------------------------------------------ 예고 장판 (지형을 따라 눕는다)
// map(u,v) → [로컬 x(오른쪽), 로컬 z(전방), 채움 매개변수, 테두리 매개변수]
function decalGeometry(nu, nv, map, x0, z0, yaw) {
  const pos = new Float32Array((nu + 1) * (nv + 1) * 3);
  const aT = new Float32Array((nu + 1) * (nv + 1)), aE = new Float32Array((nu + 1) * (nv + 1));
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  let p = 0;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const [lx, lz, t, e] = map(i / nu, j / nv);
    // 로컬 +z 가 전방(sin,cos), 로컬 +x 가 오른쪽(cos,-sin)
    const wx = x0 + lz * sin + lx * cos, wz = z0 + lz * cos - lx * sin;
    pos[p * 3] = wx; pos[p * 3 + 1] = Math.max(groundAt(wx, wz), 0) + 0.14; pos[p * 3 + 2] = wz;
    aT[p] = t; aE[p] = e; p++;
  }
  const idx = [];
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aT', new THREE.BufferAttribute(aT, 1));
  g.setAttribute('aE', new THREE.BufferAttribute(aE, 1));
  g.setIndex(idx);
  return g;
}

function decalMaterial(color, uTime) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    uniforms: { uColor: { value: C(color).clone() }, uProgress: { value: 0 }, uAlpha: { value: 1 }, uFlash: { value: 0 }, uTime },
    vertexShader: `attribute float aT; attribute float aE; varying float vT; varying float vE; varying vec3 vW;
      void main(){ vT = aT; vE = aE; vW = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`uniform vec3 uColor; uniform float uProgress; uniform float uAlpha; uniform float uFlash; uniform float uTime;
      varying float vT; varying float vE; varying vec3 vW;
      void main(){
        float ad = fwidth(vT) + 0.004;
        float fill = 1.0 - smoothstep(uProgress - ad, uProgress + ad, vT);
        float ae = fwidth(vE) + 0.004;
        float edge = smoothstep(0.93 - ae, 0.93 + ae, vE);
        float front = fill * smoothstep(uProgress - 0.07 - ad, uProgress - 0.07 + ad, vT);
        float hatch = step(0.55, fract((vW.x + vW.z) * 0.85 - uTime * 0.7));
        float a = 0.1 + 0.1 * hatch * (1.0 - fill) + 0.3 * fill + 0.62 * edge + 0.4 * front;
        vec3 col = uColor + vec3(0.5) * edge + vec3(0.42) * front;
        col = mix(col, vec3(1.0), uFlash);
        gl_FragColor = vec4(col, min(1.0, a * uAlpha + uFlash * 0.5 * (fill + edge)));
      }`,
  });
}

// ====================================================================================================== FX
export class FX {
  constructor(scene) {
    this.scene = scene;
    this.list = [];
    this.findHit = null;      // (x, z, rad, againstPlayers, skip:Set) → 엔티티 | null   (game 이 연결)
    this.onImpact = null;     // (x, y, z, big) → 소리 등
    this.camera = null;       // 섬광을 카메라 쪽으로 당겨 그릴 때 쓴다
    this.density = 1;         // 입자 수 배율(낮은 품질에서 줄인다)
    this.uTime = { value: 0 };
    this.pools = new Map();
    this.parts = new Particles(scene, this.uTime);
    this.trailPool = [];
    this.holdT = 0;           // 타격 정지 동안 베기 궤적도 함께 멎는다
  }

  hold(sec) { this.holdT = Math.max(this.holdT, sec); }

  // ---------------------------------------------------------- 내부
  _take(key, make) {
    let pool = this.pools.get(key);
    if (!pool) { pool = []; this.pools.set(key, pool); }
    const m = pool.pop() || make();
    m.userData.pool = pool;
    m.visible = true;
    return m;
  }

  _add(obj, life, update, onEnd) {
    if (obj) this.scene.add(obj);
    const e = { obj, t: 0, life, update, onEnd, dead: false };
    this.list.push(e);
    return e;
  }

  later(delay, fn) { return this._add(null, Math.max(0.001, delay), null, fn); }

  _n(n) { return Math.max(1, Math.round(n * this.density)); }

  update(dt) {
    this.uTime.value += dt;
    const real = dt, still = this.holdT > 0;
    if (still) this.holdT -= dt;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const e = this.list[i];
      dt = (still && e.arc ? real * 0.1 : real) * (e.by ? e.by.holdK ?? 1 : e.rate ?? 1);      // by: 붓 앞에서 느려진 놈의 것은 함께 느려진다
      e.t += dt;
      const k = e.life > 0 ? Math.min(1, e.t / e.life) : 0;
      if (e.update && e.update(k, dt, e) === false) e.dead = true;
      if (e.dead || (e.life > 0 && e.t >= e.life)) {
        const cancelled = e.dead;
        this.list.splice(i, 1);
        if (e.obj) {
          this.scene.remove(e.obj);
          if (e.obj.userData.pool) e.obj.userData.pool.push(e.obj); else disposeObj(e.obj);
        }
        if (e.onEnd) e.onEnd(e, cancelled);
      }
    }
    this.parts.flush();
  }

  // ---------------------------------------------------------- 입자 묶음
  // 타격 불꽃: 튀는 줄 불꽃. dir(선택): 치우칠 방향 [x, z]
  sparks(x, y, z, { color = '#ffe9a8', core = null, n = 8, speed = 5, life = 0.3, size = 0.15, gravity = 9, dir = null, up = 0.75, drag = 2.2 } = {}) {
    const cA = C(color), cB = core ? C(core) : WHITE, P = this.parts;
    n = this._n(n);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, u = rnd(0.35, 1);
      let vx = Math.cos(a) * speed * u, vz = Math.sin(a) * speed * u;
      if (dir) { vx = vx * 0.55 + dir[0] * speed * u * 0.9; vz = vz * 0.55 + dir[1] * speed * u * 0.9; }
      P.spawn(SH.streak, x, y, z, vx, rnd(-0.15, 1) * speed * up, vz, life * rnd(0.6, 1.15), size, size * 0.6, cA, cB, gravity, drag, 0.42, 0.25);
    }
  }

  // 반짝이는 네 갈래 별들 (획득·회복·강화)
  glints(x, y, z, { color = '#fff3b0', n = 6, rad = 0.7, life = 0.6, size = 0.34, rise = 1.2, spread = 0.5 } = {}) {
    const cA = C(color), P = this.parts;
    n = this._n(n);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * rad;
      P.spawn(SH.glint, x + Math.cos(a) * r, y + rnd(-0.3, 0.6) * rad, z + Math.sin(a) * r, Math.cos(a) * spread, rise * rnd(0.4, 1), Math.sin(a) * spread,
        life * rnd(0.6, 1.1), size * rnd(0.5, 1), size * rnd(0.5, 1), cA, WHITE, 0, 1, 0, 0.3, rnd(0, 1.5), rnd(-2, 2), rnd(0, life * 0.5));
    }
  }

  // 타격 섬광 별 하나 (+ 흰 심)
  flash(x, y, z, { color = '#ffd76a', size = 1.6, life = 0.16, rot = null } = {}) {
    const P = this.parts, cA = C(color);
    P.spawn(SH.star, x, y, z, 0, 0, 0, life, size * 0.7, size, cA, WHITE, 0, 0, 0, 0.75, rot ?? rnd(0, 6.28));
    P.spawn(SH.disc, x, y, z, 0, 0, 0, life * 0.6, size * 0.4, size * 0.2, lite(color), WHITE, 0, 0, 0, 0.5);
  }

  // 카메라를 보는 고리 하나
  ringBB(x, y, z, { color = '#ffffff', size = 2, life = 0.26, delay = 0 } = {}) {
    this.parts.spawn(SH.ring, x, y, z, 0, 0, 0, life, size * 0.3, size, C(color), WHITE, 0, 0, 0, 0.35, 0, 0, delay);
  }

  // 길고 가는 빛줄 (X 자 번쩍임, 난무의 칼금). ang: 화면에서의 기울기
  line(x, y, z, { color = '#ffffff', len = 2.4, width = 0.12, life = 0.16, ang = 0, delay = 0 } = {}) {
    // 속도 방향으로 눕는 줄 불꽃을 아주 느리게 움직여 고정된 선처럼 쓴다
    const cam = this.camera;
    let vx = Math.cos(ang) * 0.02, vy = Math.sin(ang) * 0.02, vz = 0;
    if (cam) {
      _a.setFromMatrixColumn(cam.matrixWorld, 0); _b.setFromMatrixColumn(cam.matrixWorld, 1);
      vx = (_a.x * Math.cos(ang) + _b.x * Math.sin(ang)) * 0.02; vy = (_a.y * Math.cos(ang) + _b.y * Math.sin(ang)) * 0.02; vz = (_a.z * Math.cos(ang) + _b.z * Math.sin(ang)) * 0.02;
    }
    this.parts.spawn(SH.streak, x, y, z, vx, vy, vz, life, width, width * 0.5, C(color), WHITE, 0, 0, -len / width, 0.5, 0, 0, delay);
  }

  // 한 방 맞은 자리: 섬광 + 방향 불꽃 (+ 치명타면 고리·십자 빛줄)
  hit(x, y, z, { color = '#ffe9a8', dir = null, crit = false, heavy = false, size = 1 } = {}) {
    const cam = this.camera;
    if (cam) {      // 몸에 묻히지 않게 카메라 쪽으로 조금 당긴다
      _a.set(cam.position.x - x, cam.position.y - y, cam.position.z - z).normalize();
      x += _a.x * 0.45; y += _a.y * 0.45; z += _a.z * 0.45;
    }
    const s = size * (crit ? 1.55 : heavy ? 1.3 : 1);
    this.flash(x, y, z, { color, size: 2 * s, life: crit ? 0.22 : 0.16 });
    this.sparks(x, y, z, { color, n: crit ? 12 : heavy ? 9 : 6, speed: (crit ? 9 : 6.5) * Math.sqrt(size), dir, size: 0.15 * s, life: 0.3 });
    if (crit || heavy) {
      this.ringBB(x, y, z, { color, size: 2.1 * s, life: 0.2 });
      const a = rnd(0.3, 1.2);
      this.line(x, y, z, { color, len: 3.4 * s, width: 0.13 * s, ang: a, life: 0.18 });
      if (crit) this.line(x, y, z, { color, len: 2.6 * s, width: 0.1 * s, ang: a + 1.75, life: 0.2, delay: 0.03 });
    }
  }

  // 몸에 묻히지 않게 카메라 쪽으로 조금 당긴 자리
  _front(x, y, z, k = 0.45) {
    const cam = this.camera;
    if (!cam) return _hp.set(x, y, z);
    _hp.set(cam.position.x - x, cam.position.y - y, cam.position.z - z).normalize().multiplyScalar(k);
    _hp.x += x; _hp.y += y; _hp.z += z;
    return _hp;
  }

  // 세계 방향 v 로 그어진 칼자국: 몸을 가로지르는 가늘고 긴 빛줄
  cutLine(x, y, z, v, { color = '#ffffff', core = '#ffffff', len = 2.6, width = 0.16, life = 0.15, delay = 0 } = {}) {
    this.parts.spawn(SH.cut, x, y, z, v[0] * 0.8, v[1] * 0.8, v[2] * 0.8, life, width, width, C(color), C(core), 0, 0, -len / width, 0.85, 0, 0, delay);
  }

  // 무기가 몸에 닿은 자리. p: 세기 0..1, cuts: 칼이 지나간 방향들(세계), mat: 맞은 몸의 재질, tint: 그 몸의 색
  strike(x, y, z, { color = '#ffe9a8', core = '#ffffff', p = 0.4, dir = null, cuts = null, size = 1, mat = 'flesh', tint = '#c0a080', tint2 = '#ffffff' } = {}) {
    const f = this._front(x, y, z), P = this.parts, cA = C(color), s = size * (0.78 + 0.62 * p);
    x = f.x; y = f.y; z = f.z;
    // 닿는 순간의 섬광: 아주 짧고 밝게
    P.spawn(SH.disc, x, y, z, 0, 0, 0, 0.06, (cuts ? 0.7 : 0.95) * s, 0.45 * s, lite(color), WHITE, 0, 0, 0, 0.75);
    if (cuts) for (let i = 0; i < cuts.length; i++) {
      // 칼: 몸을 가로지르는 긴 칼자국. 무기가 지나간 방향 그대로라 '베었다'가 한눈에 읽힌다
      const v = cuts[i];
      this.cutLine(x, y, z, v, { color, core, len: (2.7 + 1.9 * p) * size, width: (0.3 + 0.26 * p) * size, life: 0.17 + 0.1 * p, delay: i * 0.03 });
      // 칼이 빠져나간 쪽으로 불꽃이 쏠린다
      for (let k = this._n(6 + 9 * p); k > 0; k--) {
        const u = rnd(5, 14) * (0.7 + 0.6 * p);
        P.spawn(SH.streak, x + v[0] * 0.35, y + v[1] * 0.35, z + v[2] * 0.35, v[0] * u + rnd(-1.8, 1.8), v[1] * u * 0.7 + rnd(-0.4, 3.2), v[2] * u + rnd(-1.8, 1.8), rnd(0.16, 0.34), 0.15 * s, 0.05 * s, cA, WHITE, 12, 3, 0.34, 0.45);
      }
    } else {
      P.spawn(SH.star, x, y, z, 0, 0, 0, 0.12 + 0.08 * p, 1.1 * s, (1.7 + 0.7 * p) * s, cA, WHITE, 0, 0, 0, 0.7, rnd(0, 6.28));
      this.sparks(x, y, z, { color, n: 5 + 6 * p, speed: (6 + 4 * p) * Math.sqrt(size), dir, size: 0.14 * s, life: 0.28 });
    }
    if (p > 0.45) this.ringBB(x, y, z, { color, size: 2.3 * s, life: 0.16 + 0.06 * p });
    this.debris(x, y, z, { p, dir, size, mat, tint, tint2 });
  }

  // 맞은 몸에서 튀는 것: 털·나뭇조각·돌조각·비늘
  debris(x, y, z, { p = 0.4, dir = null, size = 1, mat = 'flesh', tint = '#c0a080', tint2 = '#ffffff' } = {}) {
    const P = this.parts, a = C(tint), b = C(tint2), dx = dir ? dir[0] : 0, dz = dir ? dir[1] : 0;
    const n = this._n((mat === 'stone' || mat === 'wood' ? 5 : mat === 'straw' ? 8 : 4) + 7 * p), out = (mat === 'fur' ? 3 : 4.6) * (0.7 + 0.7 * p);
    for (let i = 0; i < n; i++) {
      const vx = dx * out * rnd(0.3, 1.3) + rnd(-2, 2), vz = dz * out * rnd(0.3, 1.3) + rnd(-2, 2), vy = rnd(0.6, 3.6) * (0.7 + 0.5 * p), c = i % 3 ? a : b;
      if (mat === 'fur') P.spawn(SH.streak, x + vx * 0.07, y + vy * 0.09, z + vz * 0.07, vx * 1.5, vy * 1.4, vz * 1.5, rnd(0.3, 0.6), 0.075 * size, 0.05 * size, a, lite(tint), 9, 2.4, -rnd(2, 3.6), 1);      // 털 뭉치
      else if (mat === 'straw') P.spawn(SH.streak, x + vx * 0.05, y + vy * 0.06, z + vz * 0.05, vx * 0.9, vy * 1.1, vz * 0.9, rnd(0.5, 1.0), 0.09 * size, 0.07 * size, c, lite(tint2), 5, 2.2, 0.32, 1);      // 지푸라기
      else if (mat === 'stone' || mat === 'wood') P.spawn(SH.shard, x, y, z, vx, vy * 1.3, vz, rnd(0.4, 0.75), rnd(0.12, 0.3) * size, rnd(0.08, 0.2) * size, c, lite(tint), 17, 0.5, 0, 1, rnd(0, 6.28), rnd(-14, 14));
      else P.spawn(SH.shard, x, y, z, vx, vy, vz, rnd(0.25, 0.5), rnd(0.09, 0.2) * size, 0.05 * size, c, mat === 'scale' ? WHITE : lite(tint), 13, 1.2, 0, 1, rnd(0, 6.28), rnd(-12, 12));
    }
    if (mat === 'snow') this.puffs(x, y, z, { color: '#f0f7ff', color2: '#ffffff', n: 5, speed: 2.4, size: 0.42 * size, life: 0.45, up: 0.9, rad: 0.25, alpha: 0.85 });
    if (mat === 'stone') this.puffs(x, y, z, { color: '#b8b4aa', color2: '#e8e4da', n: 3, speed: 1.4, size: 0.4 * size, life: 0.4, up: 0.6, rad: 0.2, alpha: 0.7 });
  }

  // 치명타: 금빛 큰 별 + 엇갈린 빛줄 + 퍼지는 고리
  critBurst(x, y, z, { dir = null, size = 1 } = {}) {
    const f = this._front(x, y, z, 0.55), P = this.parts, gold = C('#ffc21e');
    x = f.x; y = f.y; z = f.z;
    P.spawn(SH.star, x, y, z, 0, 0, 0, 0.22, 1.8 * size, 3.2 * size, gold, WHITE, 0, 0, 0, 0.8, rnd(0, 6.28));
    P.spawn(SH.disc, x, y, z, 0, 0, 0, 0.09, 1.5 * size, 0.8 * size, C('#fff0b0'), WHITE, 0, 0, 0, 0.8);
    this.ringBB(x, y, z, { color: '#ffd23a', size: 3 * size, life: 0.22 });
    const a = rnd(0.35, 1.1);
    this.line(x, y, z, { color: '#ffd23a', len: 5.2 * size, width: 0.17 * size, ang: a, life: 0.18 });
    this.line(x, y, z, { color: '#ffd23a', len: 4 * size, width: 0.13 * size, ang: a + 1.7, life: 0.2, delay: 0.025 });
    this.sparks(x, y, z, { color: '#ffd23a', n: 13, speed: 11 * Math.sqrt(size), dir, size: 0.17 * size, life: 0.36 });
  }

  // 뭉게 덩이들 (연기·폭발 연기)
  puffs(x, y, z, { color = '#8a7aa8', color2 = null, n = 8, speed = 1.6, size = 0.8, life = 0.6, up = 1, rad = 0.5, opq = 1, alpha = 0.92, grow = 1.5, drag = 2.5 } = {}) {
    const cA = C(color), cB = color2 ? C(color2) : lite(color), P = this.parts;
    n = this._n(n);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * rad, v = speed * rnd(0.4, 1);
      const s = size * rnd(0.6, 1.1);
      P.spawn(SH.puff, x + Math.cos(a) * r, y + rnd(-0.2, 0.4) * rad, z + Math.sin(a) * r, Math.cos(a) * v, up * rnd(0.3, 1), Math.sin(a) * v,
        life * rnd(0.7, 1.2), s * 0.55, s * grow, cA, cB, 0, drag, 0, opq, rnd(0, 6.28), rnd(-1, 1), rnd(0, 0.05), alpha);
    }
  }

  // 발밑 먼지: 바닥에서 옆으로 퍼지는 낮은 뭉게. dir(선택): 흩날릴 방향 [x, z]
  dust(x, y, z, { n = 4, size = 0.5, speed = 1.6, dir = null, color = '#d9ccb0', color2 = '#f6efdf', life = 0.5, ring = 0 } = {}) {
    const cA = C(color), cB = C(color2), P = this.parts;
    n = this._n(n);
    for (let i = 0; i < n; i++) {
      const a = ring ? (i / n) * Math.PI * 2 + rnd(-0.2, 0.2) : Math.random() * Math.PI * 2, v = speed * rnd(0.5, 1);
      let vx = Math.cos(a) * v, vz = Math.sin(a) * v;
      if (dir) { vx = vx * 0.4 + dir[0] * v; vz = vz * 0.4 + dir[1] * v; }
      const s = size * rnd(0.6, 1.15);
      P.spawn(SH.puff, x + Math.cos(a) * ring, y + 0.12 + rnd(0, 0.12), z + Math.sin(a) * ring, vx, rnd(0.25, 0.8), vz, life * rnd(0.7, 1.2), s * 0.5, s * 1.5, cA, cB, 0, 3, 0, 1, rnd(0, 6.28), rnd(-1, 1), 0, 0.8);
    }
  }

  // 물 위 발자국: 퍼지는 고리 + 물방울
  splash(x, z, { size = 1 } = {}) {
    const P = this.parts, cA = C('#e8f7ff');
    P.spawn(SH.ring, x, 0.08, z, 0, 0, 0, 0.5, 0.3 * size, 1.5 * size, cA, WHITE, 0, 0, 0, 0.5);
    for (let i = 0; i < this._n(3); i++) { const a = rnd(0, 6.28); P.spawn(SH.disc, x, 0.1, z, Math.cos(a) * 1.2, rnd(2, 3.4), Math.sin(a) * 1.2, 0.4, 0.09 * size, 0.06 * size, cA, WHITE, 11, 0, 0, 0.6); }
  }

  // 물보라: 물 위에 누운 물결 고리와 솟는 물기둥
  plash(x, z, { size = 1, y = 0 } = {}) {
    const P = this.parts, c = C('#f2fbff'), c2 = C('#bfe6f8');
    this.ring(x, z, { rad: 0.5 * size, from: 0.25, color: '#a9dcf2', core: '#e6f8ff', life: 0.6, width: 0.06, y: y - 0.1 });
    const n = this._n(6 + Math.round(size * 5));
    for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), r = rnd(0, 0.16) * size, v = rnd(0.4, 1.15) * Math.sqrt(size); P.spawn(SH.disc, x + Math.cos(a) * r, y + 0.08, z + Math.sin(a) * r, Math.cos(a) * v, rnd(1.8, 4) * Math.sqrt(size), Math.sin(a) * v, rnd(0.4, 0.75), 0.062 * size ** 0.5, 0.02, c, c2, 11, 0, 0, 0.8); }
    for (let i = 0; i < this._n(3); i++) { const a = rnd(0, 6.28); P.spawn(SH.puff, x, y + 0.1, z, Math.cos(a) * 0.6, rnd(0.6, 1.4), Math.sin(a) * 0.6, 0.4, 0.14 * size, 0.42 * size, c, c, 1, 2, 0, 0.26, rnd(0, 6.28), 0); }
  }

  // 튀는 조각 (돌·얼음·꽃잎)
  shards(x, y, z, { color = '#9fe8ff', color2 = null, n = 10, speed = 6, size = 0.22, gravity = 14, life = 0.7, up = 1, opq = 1, drag = 0.6 } = {}) {
    const cA = C(color), cB = color2 ? C(color2) : lite(color), P = this.parts;
    n = this._n(n);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * rnd(0.35, 1);
      P.spawn(SH.shard, x, y, z, Math.cos(a) * v, rnd(0.4, 1.1) * speed * 0.8 * up, Math.sin(a) * v, life * rnd(0.6, 1.1), size * rnd(0.5, 1.1), size * rnd(0.4, 0.9), cA, cB, gravity, drag, 0, opq, rnd(0, 6.28), rnd(-9, 9));
    }
  }

  // 속도선: 달려 나가는 방향 반대로 스치는 빛줄들
  speedLines(x, y, z, dx, dz, { n = 8, color = '#ffffff', speed = 16, rad = 1.1, life = 0.2, size = 0.09, height = 1.7, spread = 0 } = {}) {
    const cA = C(color), P = this.parts;
    n = this._n(n);
    for (let i = 0; i < n; i++) {
      const ox = rnd(-1, 1) * rad, oy = rnd(0.2, height), oz = rnd(-1, 1) * rad, v = speed * rnd(0.6, 1.1);
      P.spawn(SH.streak, x + ox, y + oy, z + oz, -dx * v + rnd(-1, 1) * spread, 0, -dz * v + rnd(-1, 1) * spread, life * rnd(0.6, 1.1), size, size * 0.6, cA, WHITE, 0, 1.5, 0.9, 0.3, 0, 0, rnd(0, 0.08));
    }
  }

  // 기 모으기: 둘레에서 한 점으로 빨려드는 빛줄 (dur 동안)
  charge(x, y, z, dur, { color = '#fff7a8', rad = 2.2, rate = 50 } = {}) {
    const cA = C(color), cD = deep(color), P = this.parts;
    let acc = 0;
    this._add(null, dur, (k, dt) => {
      acc += dt * rate * this.density;
      while (acc >= 1) {
        acc -= 1;
        const a = rnd(0, 6.28), e = rnd(-0.6, 0.9), r = rad * rnd(0.7, 1.1), life = rnd(0.16, 0.26);
        const ox = Math.cos(a) * Math.cos(e) * r, oy = Math.sin(e) * r, oz = Math.sin(a) * Math.cos(e) * r;
        P.spawn(SH.streak, x + ox, y + oy, z + oz, -ox / life, -oy / life, -oz / life, life, 0.12, 0.08, cD, cA, 0, 0, 0.55, 0.6);
      }
    });
    P.spawn(SH.disc, x, y, z, 0, 0, 0, dur * 1.05, 0.15, 0.75, cA, WHITE, 0, 0, 0, 0.6);
    P.spawn(SH.glint, x, y, z, 0, 0, 0, dur * 1.15, 0.8, 1.9, cA, WHITE, 0, 0, 0, 0.5, 0.4, 2.5);
  }

  // 몸을 감싸며 오르는 기운 (강화·회복). 따라다니지 않고 그 자리에서 솟는다
  aura(x, y, z, { color = '#ffcf70', dur = 0.9, rad = 0.75, height = 2, rate = 26, glint = true } = {}) {
    const cA = C(color), P = this.parts;
    let acc = 0;
    this._add(null, dur, (k, dt) => {
      acc += dt * rate * this.density;
      while (acc >= 1) {
        acc -= 1;
        const a = rnd(0, 6.28), r = rad * rnd(0.7, 1.1);
        P.spawn(SH.streak, x + Math.cos(a) * r, y + rnd(0, 0.5), z + Math.sin(a) * r, 0, rnd(2.6, 4.6), 0, rnd(0.3, 0.5), 0.09, 0.05, cA, WHITE, 0, 0.8, 2.2, 0.35);
        if (glint && Math.random() < 0.3) P.spawn(SH.glint, x + Math.cos(a) * r * 1.2, y + rnd(0.3, height), z + Math.sin(a) * r * 1.2, 0, 0.8, 0, 0.45, 0.22, 0.3, cA, WHITE, 0, 0, 0, 0.3, rnd(0, 1.5));
      }
    });
  }

  // 불 뭉치: 노란 심 → 주황 → 검붉은 연기
  flames(x, y, z, { n = 8, rad = 0.6, size = 0.9, speed = 1.2, life = 0.45, color = '#ff7a1a', core = '#ffe46a' } = {}) {
    const cA = C(color), cB = C(core), P = this.parts;
    n = this._n(n);
    for (let i = 0; i < n; i++) {
      const a = rnd(0, 6.28), r = Math.sqrt(Math.random()) * rad;
      P.spawn(SH.flame, x + Math.cos(a) * r, y + rnd(-0.2, 0.3), z + Math.sin(a) * r, Math.cos(a) * speed * 0.4, rnd(1.5, 3.5) * speed, Math.sin(a) * speed * 0.4, life * rnd(0.6, 1.1), size * rnd(0.5, 1), size * rnd(0.7, 1.3), cA, cB, 0, 1.5, 0, 0.45, rnd(-0.3, 0.3));
    }
  }

  // ---------------------------------------------------------- 베기
  // 초승달 베기. flip=false: 오른쪽→왼쪽.  tilt: 좌우 기울기, pitch: 앞쪽 들림(음수)
  slash(x, y, z, yaw, { range = 3, angle = 130, color = '#8fd0ff', core = '#ffffff', edge = null, tilt = 0, pitch = -0.16, life = 0.24, flip = false, width = 0.5, height = 1.05, grow = 0.14 } = {}) {
    const m = this._take('arc', makeArcMesh);
    const u = m.material.uniforms;
    u.uP.value = 0; u.uSpan.value = Math.min(Math.PI * 2, (angle * Math.PI) / 180); u.uFlip.value = flip ? 1 : 0; u.uSeed.value = Math.random(); u.uWidth.value = width;
    u.uCore.value.copy(C(core)); u.uMain.value.copy(C(color)); u.uEdge.value.copy(edge ? C(edge) : deep(color));
    m.position.set(x, y + height, z);
    m.rotation.set(pitch, yaw, tilt, 'YXZ');
    m.scale.setScalar(range);
    const e = this._add(m, life, (k) => { u.uP.value = k; m.scale.setScalar(range * (1 - grow * 0.5 + grow * k)); });
    e.arc = true;
    return e;
  }

  // 전방위 회전 베기 (한 바퀴 닦아내는 초승달)
  spin(x, y, z, { rad = 3.8, color = '#8fd0ff', core = '#ffffff', edge = null, life = 0.3, tilt = 0, flip = false, yaw = 0, width = 0.42, height = 1.0, follow = null } = {}) {
    const e = this.slash(x, y, z, yaw, { range: rad, angle: 360, color, core, edge, tilt, pitch: 0, life, flip, width, height, grow: 0.1 });
    if (follow) {
      const m = e.obj, up = e.update;
      e.update = (k) => { m.position.set(follow.x, follow.y + height, follow.z); up(k); };
    }
    return e;
  }

  // 찌르기·돌진 섬광 (yaw 방향으로 뻗는 창날)
  thrust(x, y, z, yaw, { len = 3, width = 0.5, color = '#d9b8ff', core = '#ffffff', edge = null, life = 0.2, pitch = 0 } = {}) {
    const m = this._take('lance', makeLanceMesh);
    const u = m.material.uniforms;
    u.uP.value = 0; u.uCore.value.copy(C(core)); u.uMain.value.copy(C(color)); u.uEdge.value.copy(edge ? C(edge) : deep(color));
    m.position.set(x, y, z);
    m.rotation.set(pitch, yaw, 0, 'YXZ');
    m.scale.set(width, width, len);
    return this._add(m, life, (k) => { u.uP.value = k; });
  }

  // 지면 충격 고리
  ring(x, z, { rad = 4, color = '#ffffff', core = '#ffffff', life = 0.42, y = null, width = 1, teeth = 22, from = 0.2 } = {}) {
    const m = this._take('ring', makeRingMesh);
    const u = m.material.uniforms;
    u.uP.value = 0; u.uSeed.value = Math.random(); u.uTeeth.value = teeth; u.uWidth.value = width;
    u.uCore.value.copy(C(core)); u.uMain.value.copy(C(color));
    alignToGround(m, x, z, 0.16, Math.min(1.5, rad * 0.4), y === null ? rad : 0);
    if (y !== null) m.position.y = y + 0.16;
    m.scale.setScalar(Math.max(0.01, rad * from)); u.uK.value = from;
    return this._add(m, life, (k) => { const s = from + (1 - from) * (1 - (1 - k) * (1 - k) * (1 - k)); u.uP.value = k; u.uK.value = s; m.scale.setScalar(Math.max(0.01, rad * s)); });
  }

  // 공중의 충격 고리: (yaw) 방향을 바라보는 고리가 퍼진다 (큰 화살·돌진)
  ringDir(x, y, z, yaw, { rad = 1.4, color = '#ffffff', core = '#ffffff', life = 0.26, teeth = 14, width = 0.7, from = 0.3 } = {}) {
    const m = this._take('ring', makeRingMesh);
    const u = m.material.uniforms;
    u.uP.value = 0; u.uSeed.value = Math.random(); u.uTeeth.value = teeth; u.uWidth.value = width;
    u.uCore.value.copy(C(core)); u.uMain.value.copy(C(color)); u.uG.value.fill(0);
    _n.set(Math.sin(yaw), 0, Math.cos(yaw));
    m.quaternion.setFromUnitVectors(_up, _n);
    m.position.set(x, y, z);
    m.scale.setScalar(Math.max(0.01, rad * from));
    return this._add(m, life, (k) => { u.uP.value = k; m.scale.setScalar(Math.max(0.01, rad * (from + (1 - from) * (1 - (1 - k) * (1 - k) * (1 - k))))); });
  }

  // 갈라진 땅 (강타 자국)
  crack(x, z, { rad = 3, color = '#ffb060', dark = '#2a211c', life = 1.6 } = {}) {
    const m = this._take('crack', makeCrackMesh);
    const u = m.material.uniforms;
    u.uP.value = 0; u.uSeed.value = Math.random(); u.uGlow.value.copy(C(color)); u.uDark.value.copy(C(dark));
    alignToGround(m, x, z, 0.1, Math.min(1.5, rad * 0.4), rad);
    m.scale.setScalar(rad);
    return this._add(m, life, (k) => { u.uP.value = k; });
  }

  // 진법 원 (도술의 바닥 무늬)
  sigil(x, z, { rad = 3, color = '#9fe8ff', core = '#ffffff', life = 1 } = {}) {
    const m = this._take('sigil', makeSigilMesh);
    const u = m.material.uniforms;
    u.uP.value = 0; u.uT.value = 0; u.uSeed.value = Math.random(); u.uCore.value.copy(C(core)); u.uMain.value.copy(C(color));
    alignToGround(m, x, z, 0.12, Math.min(1.5, rad * 0.4), rad);
    m.scale.setScalar(rad);
    return this._add(m, life, (k, dt) => { u.uP.value = k; u.uT.value += dt; });
  }

  // 얼음 가시가 솟았다 스러진다
  spikes(x, z, { rad = 4, height = 4, life = 1.3 } = {}) {
    const m = this._take('spikes', makeSpikesMesh);
    const u = m.material.uniforms;
    alignToGround(m, x, z, -0.05, Math.min(1.5, rad * 0.4));
    m.rotateY(rnd(0, 6.28));
    return this._add(m, life, (k, dt, e) => {
      const up = Math.min(1, e.t / 0.1), out = Math.max(0, 1 - (life - e.t) / 0.3);
      const s = (1 - (1 - up) * (1 - up)) * (1 + 0.18 * Math.max(0, 1 - e.t / 0.2));
      m.scale.set(rad, Math.max(0.001, height * s * (1 - out * out)), rad);
      u.uA.value = 1 - out * 0.6;
    });
  }

  // 둥근 폭발: 섬광 별 + 불꽃 뭉치 + 연기
  burst(x, y, z, { rad = 2, color = '#ffb060', life = 0.3, smoke = true } = {}) {
    this.flash(x, y, z, { color, size: rad * 2.2, life: Math.max(0.16, life * 0.6) });
    this.parts.spawn(SH.disc, x, y, z, 0, 0, 0, life * 0.8, rad * 0.8, rad * 1.7, C(color), lite(color), 0, 0, 0, 0.5);
    this.puffs(x, y, z, { color, color2: lite(color), n: 6, speed: rad * 2.2, size: rad * 0.6, life: life * 1.5, rad: rad * 0.25, opq: 0.6, up: rad * 0.6 });
    if (smoke) this.puffs(x, y + 0.2, z, { color: '#4a4048', color2: '#7a6c72', n: 5, speed: rad * 1.4, size: rad * 0.55, life: life * 2.6, rad: rad * 0.3, up: 1.6, alpha: 0.75 });
  }

  // 위로 솟는 빛기둥 (레벨 업, 부활)
  pillar(x, z, { color = '#ffd86a', rad = 1.2, height = 7, life = 1.2 } = {}) {
    const m = this._take('pillar', makePillarMesh);
    const u = m.material.uniforms;
    u.uP.value = 0; u.uT.value = 0; u.uSeed.value = Math.random(); u.uCore.value.copy(WHITE); u.uMain.value.copy(C(color));
    const y = waterY(x, z);
    m.position.set(x, y, z);
    m.rotation.set(0, 0, 0);
    this._add(m, life, (k, dt) => {
      u.uP.value = k; u.uT.value += dt;
      const r = rad * (1 - 0.45 * k);
      m.scale.set(r, height * (1 - Math.pow(1 - Math.min(1, k * 4), 3)), r);
    });
    this.ring(x, z, { rad: rad * 3.4, color, life: 0.6 });
    this.ring(x, z, { rad: rad * 2, color: lite(color), life: 0.8, teeth: 12 });
    this.flash(x, y + 1.1, z, { color, size: 3.2, life: 0.3 });
    this.glints(x, y + 1, z, { color, n: 14, rad: rad * 1.3, life: 1.1, size: 0.42, rise: 3.2 });
    this.sparks(x, y + 0.4, z, { color, n: 12, speed: 5, life: 0.7, gravity: -3, up: 1.2 });
  }

  // 번개: 두 번 번쩍이는 꺾은선 + 바닥 섬광
  lightning(x, z, { color = '#ffe94a', rad = 4.5, height = 24 } = {}) {
    const y0 = waterY(x, z);
    const m = this._take('bolt', makeBoltMesh);
    const u = m.material.uniforms;
    u.uCore.value.copy(WHITE); u.uMain.value.copy(C(color)); u.uA.value = 1;
    m.position.set(0, 0, 0);
    const sx = x + rnd(-4, 4), sz = z + rnd(-4, 4);
    setBolt(m, sx, y0 + height, sz, x, y0, z, 1.5, 0.62);
    let re = false;
    this._add(m, 0.26, (k, dt, e) => {
      if (!re && e.t > 0.09) { re = true; setBolt(m, sx + rnd(-1, 1), y0 + height, sz + rnd(-1, 1), x, y0, z, 1.9, 0.42); }
      u.uA.value = e.t < 0.05 ? 1 : e.t < 0.09 ? 0.25 : Math.max(0.05, 1 - (e.t - 0.09) / 0.17);
    });
    // 곁가지 하나
    const m2 = this._take('bolt', makeBoltMesh);
    const u2 = m2.material.uniforms;
    u2.uCore.value.copy(WHITE); u2.uMain.value.copy(C(color)); u2.uA.value = 1;
    m2.position.set(0, 0, 0);
    const ba = rnd(0, 6.28), bt = rnd(0.35, 0.5);
    setBolt(m2, sx + (x - sx) * bt, y0 + height * (1 - bt), sz + (z - sz) * bt, x + Math.cos(ba) * rad * 0.7, y0, z + Math.sin(ba) * rad * 0.7, 1.1, 0.26);
    this._add(m2, 0.14, (k, dt, e) => { u2.uA.value = e.t < 0.05 ? 1 : Math.max(0.05, 1 - (e.t - 0.05) / 0.09); });
    this.flash(x, y0 + 0.6, z, { color, size: Math.min(4.2, rad * 0.95), life: 0.2 });
    this.ring(x, z, { rad, color, life: 0.36 });
    this.sparks(x, y0 + 0.3, z, { color, n: 12, speed: 9, life: 0.4, gravity: 12, up: 1.1 });
    for (let i = 0; i < this._n(3); i++) {      // 바닥을 기는 잔 번개
      const a = rnd(0, 6.28);
      this.line(x + Math.cos(a) * rad * 0.4, y0 + 0.4, z + Math.sin(a) * rad * 0.4, { color, len: rad * 0.7, width: 0.09, ang: rnd(0, 3.14), life: 0.16, delay: 0.06 + i * 0.04 });
    }
  }

  // 두 점을 잇는 번개
  arcBolt(x0, y0, z0, x1, y1, z1, { color = '#ffe94a', width = 0.34, jitter = 0.7, life = 0.24 } = {}) {
    const m = this._take('bolt', makeBoltMesh), u = m.material.uniforms;
    u.uCore.value.copy(WHITE); u.uMain.value.copy(C(color)); u.uA.value = 1;
    m.position.set(0, 0, 0); setBolt(m, x0, y0, z0, x1, y1, z1, jitter, width);
    let n = 0;
    return this._add(m, life, (k, dt, e) => { if (e.t > (n + 1) * 0.055) { n++; setBolt(m, x0, y0, z0, x1, y1, z1, jitter, width * (1 - 0.2 * n)); } u.uA.value = k < 0.3 ? 1 : 1 - (k - 0.3) / 0.7; });
  }

  // 화살비: 원 안에 화살이 떨어진다
  rain(x, z, rad, dur, color = '#c8ff9a') {
    const cA = C(color), cD = deep(color), cT = C('#fffbe0'), P = this.parts;
    let acc = 0;
    this._add(null, dur, (k, dt) => {
      acc += dt;
      while (acc > 0.021) {
        acc -= 0.021;
        if (this.density < 1 && Math.random() > this.density) continue;
        const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * rad;
        const ax = x + Math.cos(a) * r, az = z + Math.sin(a) * r, gy = waterY(ax, az);
        const T = 0.24, H = 11, sx = 1.8;
        P.spawn(SH.streak, ax + sx, gy + H, az, -sx / T, -H / T, 0, T, 0.25, 0.25, cD, cT, 0, 0, -16, 0.8);
        if (Math.random() < 0.6) {
          P.spawn(SH.star, ax, gy + 0.3, az, 0, 0, 0, 0.16, 0.7, 1.3, cA, WHITE, 0, 0, 0, 0.6, rnd(0, 6.28), 0, T);
          P.spawn(SH.puff, ax, gy + 0.15, az, rnd(-0.6, 0.6), 0.7, rnd(-0.6, 0.6), 0.35, 0.25, 0.6, C('#d9ccb0'), C('#f6efdf'), 0, 2, 0, 1, rnd(0, 6.28), 0, T, 0.75);
        }
      }
    });
  }

  // 연기 (은신, 축지)
  smoke(x, y, z, { color = '#8a7aa8', n = 10, life = 0.6, size = 0.85 } = {}) {
    this.puffs(x, y + 0.9, z, { color: deep(color), color2: color, n, speed: 2.2, size, life, rad: 0.5, up: 1.4, alpha: 0.9 });
    this.puffs(x, y + 0.3, z, { color, color2: lite(color), n: Math.ceil(n * 0.5), speed: 2.8, size: size * 0.7, life: life * 0.8, rad: 0.4, up: 0.4, alpha: 0.85 });
  }

  // 몬스터가 쓰러질 때: 흩어지는 넋
  poof(x, y, z, { color = '#d8d0ff', size = 1 } = {}) {
    this.puffs(x, y + 0.5 * size, z, { color: '#bdb6d8', color2: '#f2efff', n: 7, speed: 2.2 * size, size: 0.75 * size, life: 0.55, rad: 0.4 * size, up: 1.2, alpha: 0.85 });
    this.glints(x, y + 0.6 * size, z, { color, n: 7, rad: 0.6 * size, life: 0.9, size: 0.36, rise: 2.4 });
  }

  // ---------------------------------------------------------- 무기 궤적
  takeTrail(color, core, edge, life, width) {
    const t = this.trailPool.pop() || new Trail(this);
    t.reset(color, core, edge, life, width);
    this.scene.add(t.mesh);
    return t;
  }
  freeTrail(t) {
    this.scene.remove(t.mesh);
    this.trailPool.push(t);
  }

  // ---------------------------------------------------------- 투사체
  // kind: 'arrow' | 'fireball' | 'bolt' | 'orb' | 'crescent'.  hostile: 몬스터가 쏜 것(플레이어에게 맞는다)
  // onStrike(엔티티|null, x, z, dirX, dirZ): 내가 쏜 것이 닿았을 때. 맞은 자리의 연출은 그쪽에서 맡는다
  projectile({ x, y, z, yaw, speed, range, rad = 0.6, kind = 'bolt', color = '#ffffff', core = '#ffffff', edge = null, pierce = false, explode = 0, hostile = false, big = false, by = null, onStrike = null }) {
    const self = this, P = this.parts;
    const dirX = Math.sin(yaw), dirZ = Math.cos(yaw);
    const cA = C(color), cL = lite(color), cD = deep(color);
    const g = this._take('proj:' + kind, () => {
      const grp = new THREE.Group();
      if (kind === 'crow') { const c = this.makeCrow(); grp.add(c); grp.userData.crow = c; }
      else if (kind === 'arrow') {
        const shaft = new THREE.Mesh(arrowGeo(), new THREE.MeshBasicMaterial({ color: '#fff6dc', fog: false }));
        const lance = makeLanceMesh();
        grp.add(shaft, lance);
        grp.userData.shaft = shaft; grp.userData.lance = lance;
      } else if (kind === 'crescent') {
        const arc = makeArcMesh(), lance = makeLanceMesh();
        grp.add(arc, lance); grp.userData.arc = arc; grp.userData.lance = lance;
      } else {
        const head = makeSpriteMesh();
        grp.add(head);
        grp.userData.head = head;
        const lance = makeLanceMesh(); grp.add(lance); grp.userData.lance = lance;
      }
      return grp;
    });
    const ud = g.userData;
    let s = 0.3;
    if (kind === 'crow') { ud.crow.rotation.set(0.12, 0, 0); ud.crow.scale.setScalar(1.25); }
    else if (kind === 'arrow') {
      const k = big ? 1.7 : 1;
      ud.shaft.scale.set(k, k, big ? 1.35 : 1);
      const lu = ud.lance.material.uniforms;
      lu.uP.value = 0.38; lu.uCore.value.copy(C(core)); lu.uMain.value.copy(cA); lu.uEdge.value.copy(edge ? C(edge) : cD);
      const len = big ? 7.5 : 4.4, w = big ? 0.95 : 0.46;
      ud.lance.scale.set(w, w, len);
      ud.lance.position.set(0, 0, -len + 0.9);
    } else if (kind === 'crescent') {      // 바람과 칼기운: 초승달이 그대로 날아간다
      const u = ud.arc.material.uniforms, R = Math.max(1.1, rad * 1.7);
      u.uP.value = 0.36; u.uSpan.value = 2.5; u.uFlip.value = Math.random() < 0.5 ? 1 : 0; u.uSeed.value = Math.random(); u.uWidth.value = 0.62;
      u.uCore.value.copy(C(core)); u.uMain.value.copy(cA); u.uEdge.value.copy(edge ? C(edge) : cD);
      ud.arc.scale.setScalar(R); ud.arc.position.set(0, 0, -R * 0.8); ud.arc.rotation.set(-0.12, 0, rnd(-0.3, 0.3));
      const lu = ud.lance.material.uniforms;
      lu.uP.value = 0.38; lu.uCore.value.copy(cL); lu.uMain.value.copy(cA); lu.uEdge.value.copy(cD);
      ud.lance.scale.set(0.5, 0.5, 2.6); ud.lance.position.set(0, 0, -2.6);
    } else {
      s = kind === 'fireball' ? 1.25 : kind === 'orb' ? Math.max(0.8, rad * 1.5) : 0.95;
      const hu = ud.head.material.uniforms;
      hu.uShape.value = kind === 'bolt' ? SH.glint : SH.disc;
      hu.uK.value = kind === 'bolt' ? 0.22 : 0; hu.uSize.value = kind === 'bolt' ? s * 1.6 : s; hu.uRot.value = 0; hu.uOpq.value = 0.7;
      hu.uCa.value.copy(cA); hu.uCb.value.copy(kind === 'orb' ? cL : kind === 'fireball' ? C(core) : WHITE);
      const lu = ud.lance.material.uniforms;
      lu.uP.value = 0.38; lu.uCore.value.copy(kind === 'fireball' ? C(core) : cL); lu.uMain.value.copy(cA); lu.uEdge.value.copy(edge ? C(edge) : cD);
      const len = kind === 'orb' ? 2.4 : kind === 'fireball' ? 3.6 : 3, w = s * (kind === 'fireball' ? 0.95 : 0.6);
      ud.lance.scale.set(w, w, len);
      ud.lance.position.set(0, 0, -len + (kind === 'fireball' ? 0.75 : 0.3));
    }
    g.position.set(x, y, z);
    g.rotation.set(0, yaw, 0);
    let traveled = 0, emit = 0, ringAt = 2;
    const hitSet = new Set();
    const impact = (px, py, pz, ent = null) => {
      if (onStrike) onStrike(ent, px, pz, dirX, dirZ);
      if (explode > 0) {
        self.burst(px, py, pz, { rad: explode * 0.75, color, life: 0.34 });
        self.ring(px, pz, { rad: explode, color, life: 0.4 });
        if (kind === 'fireball') { self.flames(px, py, pz, { n: 9, rad: explode * 0.45, size: explode * 0.4 }); self.crack(px, pz, { rad: explode * 0.8, color: '#ff9a3c', life: 1.3 }); }
        self.sparks(px, py, pz, { color, n: 14, speed: 9, life: 0.42 });
      } else {
        if (!onStrike) self.hit(px, py, pz, { color: kind === 'arrow' ? cL : color, dir: [dirX, dirZ], heavy: big, size: big ? 1.2 : 0.85 });
        if (kind === 'arrow' && !pierce) self.shards(px, py, pz, { color: '#fff6dc', n: 2, speed: 3.5, size: 0.16, life: 0.4, opq: 0.8 });
      }
      if (self.onImpact && !(onStrike && explode <= 0)) self.onImpact(px, py, pz, explode > 0, kind);
    };
    // 쏘는 순간의 번쩍임
    P.spawn(SH.glint, x, y, z, 0, 0, 0, 0.16, big ? 1.5 : 1, big ? 2.4 : 1.6, cA, WHITE, 0, 0, 0, 0.6, rnd(0, 1.5));
    const entry = this._add(g, 0, (k, dt) => {
      const step = speed * dt;
      traveled += step;
      g.position.x += dirX * step; g.position.z += dirZ * step;
      const gy = waterY(g.position.x, g.position.z) + 1.15;
      g.position.y += (gy - g.position.y) * Math.min(1, dt * 10);
      const px = g.position.x, py = g.position.y, pz = g.position.z;
      // 꼬리 입자
      emit += dt;
      if (kind === 'fireball') {
        ud.head.material.uniforms.uSize.value = s * (1 + Math.sin(traveled * 2.2) * 0.12);
        while (emit > 0.02) {
          emit -= 0.02;
          P.spawn(SH.flame, px + rnd(-0.25, 0.25), py + rnd(-0.3, 0.1), pz + rnd(-0.25, 0.25), dirX * speed * 0.3, rnd(0.8, 2.6), dirZ * speed * 0.3, rnd(0.22, 0.38), s * 1.1, s * 0.6, cA, C(core), 0, 2, 0, 0.7, rnd(-0.5, 0.5));
          if (Math.random() < 0.4) P.spawn(SH.puff, px, py + 0.1, pz, rnd(-0.4, 0.4), rnd(0.4, 1.2), rnd(-0.4, 0.4), 0.5, 0.3, 0.7, C('#4a4048'), C('#7a6c72'), 0, 1, 0, 1, rnd(0, 6.28), 0, 0.05, 0.6);
        }
      } else if (kind === 'crow') {
        ud.crow.userData.flap(traveled / speed); ud.crow.rotation.z = Math.sin(traveled * 0.9) * 0.3;
        while (emit > 0.09) { emit -= 0.09; P.spawn(SH.shard, px, py, pz, rnd(-0.8, 0.8), rnd(-0.6, 0.4), rnd(-0.8, 0.8), rnd(0.4, 0.8), 0.12, 0.05, C('#2a3044'), C('#4a5474'), 2, 1.4, 0, 1, rnd(0, 6), rnd(-6, 6)); }
      } else if (kind === 'crescent') {
        while (emit > 0.05) { emit -= 0.05; P.spawn(SH.glint, px + rnd(-rad, rad), py + rnd(-0.4, 0.4), pz + rnd(-rad, rad), 0, 0.4, 0, 0.3, 0.34, 0.12, cA, WHITE, 0, 0, 0, 0.3, rnd(0, 1.5)); }
      } else if (kind === 'bolt') {
        ud.head.material.uniforms.uRot.value += dt * 9;
        while (emit > 0.03) { emit -= 0.03; P.spawn(SH.glint, px + rnd(-0.2, 0.2), py + rnd(-0.2, 0.2), pz + rnd(-0.2, 0.2), 0, 0, 0, 0.26, 0.42, 0.2, cA, WHITE, 0, 0, 0, 0.3, rnd(0, 1.5), 3); }
      } else if (kind === 'orb') {
        while (emit > 0.035) { emit -= 0.035; P.spawn(SH.disc, px + rnd(-0.1, 0.1), py + rnd(-0.1, 0.1), pz + rnd(-0.1, 0.1), 0, 0, 0, 0.3, s * 0.7, s * 0.25, cD, cA, 0, 0, 0, 0.5); }
      } else if (big) {
        while (emit > 0.03) { emit -= 0.03; P.spawn(SH.glint, px + rnd(-0.3, 0.3), py + rnd(-0.3, 0.3), pz + rnd(-0.3, 0.3), 0, 0, 0, 0.3, 0.4, 0.2, cA, WHITE, 0, 0, 0, 0.3, rnd(0, 1.5)); }
        if (traveled > ringAt) { ringAt += 5; self.ringDir(px, py, pz, yaw, { color, rad: 1.25, life: 0.24 }); }
      }
      if (self.findHit) {
        const ent = self.findHit(px, pz, rad, hostile, hitSet);
        if (ent) {
          hitSet.add(ent);
          impact(px, py, pz, ent.ward ? null : ent);
          if (!pierce) return false;
        }
      }
      if (traveled >= range) { if (explode > 0) impact(px, py, pz); return false; }
      return true;
    });
    entry.by = by;
    return entry;
  }

  // ---------------------------------------------------------- 예고 장판
  // shape: { shape:'arc'|'circle'|'rect', ... }  (x,z): 원점, yaw: 방향. dur: 차오르는 시간
  telegraph(shape, x, z, yaw, dur, color = '#ff3b30', strength = 1) {
    let geo;
    if (shape.shape === 'circle') {
      const r = shape.rad;
      geo = decalGeometry(28, 5, (u, v) => { const a = u * Math.PI * 2; return [Math.sin(a) * r * v, Math.cos(a) * r * v, v, v]; }, x, z, yaw);
    } else if (shape.shape === 'ring') {
      // 고리: 안쪽은 안전하다. 안쪽과 바깥쪽 테두리를 모두 밝게 그린다
      const r0 = shape.inner, r1 = shape.rad;
      geo = decalGeometry(36, 6, (u, v) => { const a = u * Math.PI * 2, r = r0 + (r1 - r0) * v; return [Math.sin(a) * r, Math.cos(a) * r, v, Math.abs(v * 2 - 1)]; }, x, z, yaw);
    } else if (shape.shape === 'arc') {
      const r = shape.range, half = ((shape.angle || 90) * Math.PI) / 360;
      geo = decalGeometry(16, 5, (u, v) => { const a = (u * 2 - 1) * half; return [Math.sin(a) * r * v, Math.cos(a) * r * v, v, Math.max(v, Math.abs(u * 2 - 1) * (v > 0.05 ? 1 : 0))]; }, x, z, yaw);
    } else {
      const len = shape.len, back = shape.back || 0, w = shape.wid / 2;
      geo = decalGeometry(3, 12, (u, v) => [(u * 2 - 1) * w, -back + v * (len + back), v, Math.max(Math.abs(u * 2 - 1), Math.abs(v * 2 - 1))], x, z, yaw);
    }
    const mat = decalMaterial(color, this.uTime);
    const m = new THREE.Mesh(geo, mat);
    m.userData.ownGeo = true;
    m.renderOrder = 3;
    m.frustumCulled = false;
    const total = dur + 0.2;
    // 터지는 번쩍임. 넓은 장판은 화면이 하얗게 덮이지 않도록 옅게
    const wide = shape.rad || (shape.range ? shape.range * 0.6 : Math.sqrt((shape.len || 4) * (shape.wid || 2)) * 0.6), glare = strength * Math.max(0.22, Math.min(1, 2.6 / wide));
    return this._add(m, total, (k, dt, e) => {
      const t = e.t;
      mat.uniforms.uProgress.value = Math.min(1, t / Math.max(0.05, dur));
      mat.uniforms.uAlpha.value = (t < dur ? Math.min(1, t / 0.1) : Math.max(0, 1 - (t - dur) / 0.2)) * strength * (e.dim ?? 1);      // dim: 내게는 해롭지 않은 장판을 옅게
      mat.uniforms.uFlash.value = t < dur ? 0 : Math.max(0, 1 - (t - dur) / 0.12) * glare;
    });
  }
}

export { SH, C as fxColor };
function arrowGeo() {
  return arrowGeo.geo || (arrowGeo.geo = (() => { const s = new THREE.CylinderGeometry(0.028, 0.028, 1.3, 5); s.rotateX(Math.PI / 2); return s; })());
}

// 바닥 기울기에 맞춰 눕힌다 (y 축이 지면 법선)
function alignToGround(obj, x, z, lift = 0.12, span = 0.8, lay = -1) {
  const y = waterY(x, z);
  _n.set(waterY(x - span, z) - waterY(x + span, z), 2 * span, waterY(x, z - span) - waterY(x, z + span)).normalize();
  obj.quaternion.setFromUnitVectors(_up, _n);
  obj.position.set(x, y + lift, z);
  if (lay < 0) return;
  const g = obj.material.uniforms.uG.value; obj.material.uniforms.uK.value = 1;
  if (lay < 1.6) { g.fill(0); return; }      // 작은 무늬는 기울이기만 해도 땅에 붙는다
  for (let i = 0; i < 49; i++) { _d.set((((i % 7) / 3) - 1) * lay, 0, (Math.floor(i / 7) / 3 - 1) * lay).applyQuaternion(obj.quaternion); g[i] = Math.max(-2, Math.min(2, waterY(x + _d.x, z + _d.z) - y - _d.y)) / lay; }
}

function disposeObj(obj) {
  obj.traverse((o) => {
    if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const m of ms) m.dispose(); }
    if (o.geometry && o.userData.ownGeo) o.geometry.dispose();
  });
}
void _d;

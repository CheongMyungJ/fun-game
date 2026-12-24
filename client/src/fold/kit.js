// 병풍 속 물건을 빚는 도구: 돌가루 물감 재질, 물건마다 번호를 매기는 펜(번호가 다르면 사이에 붓 선이 생긴다), 풀과 잎과 꽃의 모양.
import * as THREE from 'three';
import { Builder, mix, shade } from '../models/util.js';
import { seeded } from '@shared/fold/body.js';
import { paperNoise } from './paint.js';

export { mix, shade };
export const TAU = Math.PI * 2, PI = Math.PI;
export const LIGHTS = 5;
// 한 장면의 재질이 함께 쓰는 값
export const skin = {
  uT: { value: 0 }, uSun: { value: new THREE.Vector3(0.45, 0.8, 0.4).normalize() }, uAmb: { value: 1 },
  uLit: { value: Array.from({ length: LIGHTS }, () => new THREE.Vector4(0, 0, 0, 0)) }, uLitK: { value: new Float32Array(LIGHTS) },
};
const VERT = `
  attribute float aid; varying vec3 vC; varying vec3 vN; varying vec3 vW; varying float vA; uniform float uT; uniform float uId; uniform vec3 uTint;
  #ifdef SWAY
    uniform vec2 uSway;
  #endif
  void main() {
    mat4 M = modelMatrix;
    #ifdef USE_INSTANCING
      M = modelMatrix * instanceMatrix;
    #endif
    vec4 w = M * vec4( position, 1.0 ); vC = color * uTint; vA = aid;
    #ifdef USE_INSTANCING_COLOR
      vC *= instanceColor;
    #endif
    #ifdef USE_INSTANCING
      if ( aid > 0.045 ) vA = 0.08 + 0.88 * fract( aid + sin( M[3].x * 12.9 + M[3].z * 7.3 ) * 43.7 );
    #endif
    if ( uId > 0.0 && aid > 0.045 ) vA = 0.08 + 0.88 * fract( aid + uId );
    #ifdef SWAY
      float h = max( 0.0, w.y - M[3].y ) * uSway.x; w.xz += vec2( sin( uT * 1.5 + w.x * 0.32 + w.z * 0.21 ), cos( uT * 1.13 + w.z * 0.3 ) ) * h * h * uSway.y;
    #endif
    vN = mat3( M ) * normal; vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const FRAG = `
  varying vec3 vC; varying vec3 vN; varying vec3 vW; varying float vA; uniform vec3 uSun; uniform float uAmb; uniform float uFade; uniform sampler2D tN; uniform vec4 uLit[ ${LIGHTS} ]; uniform float uLitK[ ${LIGHTS} ];
  void main() {
    vec3 n = normalize( vN ); if ( ! gl_FrontFacing ) n = -n; float d = dot( n, uSun ) * 0.5 + 0.5; vec3 c = vC;
    vec2 g = vW.xz * 0.045 + vW.y * vec2( 0.031, 0.043 ); vec4 q = texture2D( tN, g ), q2 = texture2D( tN, g * 4.3 + 0.21 );      // 세상에 붙은 물감 얼룩
    float mist = 0.0;
    #if STYLE == 0
      // 바림: 한쪽은 맑고 다른 쪽은 짙다
      float k = mix( smoothstep( 0.12, 0.85, d ), floor( smoothstep( 0.12, 0.85, d ) * 3.0 + 0.5 ) / 3.0, 0.4 ); c *= mix( vec3( 0.60, 0.56, 0.60 ), vec3( 1.10, 1.08, 1.02 ), k ); c *= 0.86 + 0.15 * q.r + 0.13 * q2.g;
    #elif STYLE == 1
      c *= mix( 0.34, 1.12, smoothstep( 0.1, 0.86, d ) ) * ( 0.8 + 0.22 * q.r + 0.18 * q2.g );
      mist = smoothstep( -1.5, -13.0, vW.y + ( q.r - 0.5 ) * 5.0 ); c = mix( c, vec3( 1.0 ), mist );      // 골짜기 밑은 안개에 잠긴다
    #else
      float L = 0.0; for ( int i = 0; i < ${LIGHTS}; i ++ ) { float r = uLit[ i ].w; if ( r > 0.0 ) { vec3 o = vW - uLit[ i ].xyz; L = max( L, uLitK[ i ] * ( 1.0 - smoothstep( r * 0.5, r * 1.04, length( o * vec3( 1.0, 0.55, 1.0 ) ) ) ) ); } }
      c *= ( uAmb + L ) * mix( 0.55, 1.12, smoothstep( 0.1, 0.85, d ) ) * mix( vec3( 1.0 ), vec3( 1.12, 0.98, 0.78 ), L );
    #endif
    #ifdef FADE
      // 붓이 덜 지나간 듯 성기게
      if ( uFade < 0.995 && fract( sin( dot( floor( gl_FragCoord.xy * 0.5 ), vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) > uFade ) discard;
    #endif
    gl_FragColor = vec4( c, mist > 0.96 ? 0.0 : mist > 0.5 ? 0.03 : clamp( vA, 0.03, 0.965 ) );
    #ifdef WASH
      gl_FragColor.a = uFade * ( 1.0 - mist );
    #endif
    #include <colorspace_fragment>
  }`;
const OVER = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
let STYLE = 0, mats = [];
export const setStyle = (s) => { STYLE = s; };
// sway: [높이에 따라 흔들리는 정도, 폭]   side: 양면   fade: 성기게 사라질 수 있다
//   wash: 밑그림 위에 옅게 덧칠한다(선도 깊이도 남기지 않는다). 0..1 짙기
export function pigment({ sway = null, side = THREE.FrontSide, fade = false, id = 0, tint = '#ffffff', wash = 0 } = {}) {
  const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, vertexColors: true, side, defines: { STYLE, ...(sway ? { SWAY: 1 } : {}), ...(fade ? { FADE: 1 } : {}), ...(wash ? { WASH: 1 } : {}) }, ...(wash ? OVER : {}),
    uniforms: { tN: { value: paperNoise() }, uT: skin.uT, uSun: skin.uSun, uAmb: skin.uAmb, uLit: skin.uLit, uLitK: skin.uLitK, uId: { value: id }, uFade: { value: wash || 1 }, uTint: { value: new THREE.Color(tint) }, uSway: { value: new THREE.Vector2(...(sway || [0, 0])) } } });
  mats.push(m); return m;
}
// 빛나는 것(등불, 별): 물감의 그늘을 받지 않는다
export function glow({ id = 0.5, add = false, side = THREE.DoubleSide } = {}) {
  const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: `varying vec3 vC; uniform float uFade; void main() { gl_FragColor = vec4( vC * uFade, ${add ? '0.0' : id.toFixed(3)} );\n #include <colorspace_fragment>\n }`, vertexColors: true, side, defines: { STYLE },
    uniforms: { uT: skin.uT, uId: { value: 0 }, uFade: { value: 1 }, uTint: { value: new THREE.Color('#ffffff') } }, ...(add ? { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } : {}) });
  mats.push(m); return m;
}
export const freeMats = () => { for (const m of mats) m.dispose(); mats = []; };

export const SOFT = 0.03;      // 선을 긋지 않는 번호
let serial = 0;
// 빚을 때마다 번호가 붙는 펜. p.id() 를 부르면 다음 물건으로 넘어간다
export class Pen extends Builder {
  constructor(id) { super(); this.cur = id ?? this._next(); }
  _next() { serial = (serial + 1) % 997; return 0.08 + (serial * 0.381966) % 0.88; }
  id(v) { this.cur = v ?? this._next(); return this; }
  add(g, c, o) { super.add(g, c, o); const q = this.geos[this.geos.length - 1], n = q.attributes.position.count; if (!q.attributes.aid) q.setAttribute('aid', new THREE.BufferAttribute(new Float32Array(n).fill(this.cur), 1)); return this; }
  // 색칠한 모양을 그대로 넣는다(col: (x, y, z, i) → 색)
  free(g, col, o = {}) { const p = g.attributes.position, a = new Float32Array(p.count * 3), c = new THREE.Color(); for (let i = 0; i < p.count; i++) { c.set(col(p.getX(i), p.getY(i), p.getZ(i), i)); a.set([c.r, c.g, c.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return this.add(g, null, o); }
  mesh(mat, parent) { const g = this._merge(); if (!g) return null; const m = new THREE.Mesh(g, mat); parent?.add(m); return m; }
  geo() { return this._merge(); }
}
// 같은 모양을 여러 곳에: list = [{ x, y, z, s | [sx, sy, sz], r, rx, rz, c }]
export function many(geo, mat, list, parent) {
  const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(), c = new THREE.Color(); o.rotation.order = 'YXZ';
  list.forEach((q, i) => { o.position.set(q.x, q.y || 0, q.z); o.rotation.set(q.rx || 0, q.r || 0, q.rz || 0); if (Array.isArray(q.s)) o.scale.set(...q.s); else o.scale.setScalar(q.s ?? 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (q.c) m.setColorAt(i, c.set(q.c)); else if (m.instanceColor) m.setColorAt(i, c.set('#ffffff')); });
  m.computeBoundingSphere(); parent?.add(m); return m;
}
// 길을 따라 길게 늘어놓을 때: 토막토막 나눠 두고 멀어진 토막은 그리지 않는다(show.js 가 끈다)
export function along(geo, mat, list, parent, len = 40) {
  const by = new Map(); for (const q of list) { const k = Math.round(q.z / len); if (!by.has(k)) by.set(k, []); by.get(k).push(q); }
  return [...by].map(([k, L]) => { const m = many(geo, mat, L, parent); (parent.userData.parts ||= []).push({ m, z: k * len, r: len / 2 + 6 }); return m; });
}
export const rnd = seeded;
export const between = (R, a, b) => a + (b - a) * R();

// ---------------------------------------------------------------- 풀과 잎
// 휘어지는 풀잎: 밑동이 원점, 높이 h, 앞(+z)으로 bend 만큼 눕는다
export function blade(p, h, w, bend, c0, c1, { x = 0, z = 0, r = 0, n = 7, fold = 0.25 } = {}) {
  const pos = [], idx = [], col = [], a = new THREE.Color(c0), b = new THREE.Color(c1), c = new THREE.Color(), cs = Math.cos(r), sn = Math.sin(r);
  for (let i = 0; i <= n; i++) { const t = i / n, y = h * (t - 0.22 * bend / h * t * t), q = bend * t * t, ww = w * Math.sin(Math.PI * Math.min(1, 0.22 + t * 0.78)) * (1 - t * 0.12) + 0.004; c.lerpColors(a, b, t); for (const [u, f] of [[-0.5, 1], [0, 0], [0.5, 1]]) { const lx = u * ww, lz = q - (f ? 0 : fold * ww); pos.push(x + lx * cs + lz * sn, y, z - lx * sn + lz * cs); const k = f ? 1 : 1.28; col.push(Math.min(1, c.r * k), Math.min(1, c.g * k), Math.min(1, c.b * k)); } if (i < n) for (const s of [0, 1]) { const o = i * 3 + s; idx.push(o, o + 1, o + 3, o + 1, o + 4, o + 3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); p.add(g, null); return p;
}
// 평평한 잎이나 꽃잎: outline(t 0..1) → 반너비. +z 로 뻗고 위로 lift 만큼 솟았다가 처진다
export function petal(p, len, wid, c0, c1, { lift = 0.2, droop = 0.2, cup = 0.15, n = 8, m = 4, shape = (t) => Math.sin(Math.PI * Math.pow(t, 0.8)), vein = null, ragged = 0, ...o } = {}) {
  const pos = [], idx = [], col = [], a = new THREE.Color(c0), b = new THREE.Color(c1), c = new THREE.Color(), v = vein && new THREE.Color(vein);
  for (let i = 0; i <= n; i++) for (let j = -m; j <= m; j++) { const t = i / n, u = j / m, w = wid * Math.max(0.02, shape(t)), rg = ragged ? (i === n ? (Math.abs(j) % 2 ? -ragged : 0) : 0) : 0; pos.push(u * w, len * (lift * Math.sin(t * 2.2) - droop * t * t) + cup * w * u * u, len * (t + rg)); c.lerpColors(a, b, t); if (v && (j === 0 || (Math.abs(u) > 0.2 && i % 3 === 2 && false))) c.lerp(v, 0.7); col.push(c.r, c.g, c.b); }
  const N = m * 2 + 1; for (let i = 0; i < n; i++) for (let j = 0; j < N - 1; j++) { const q = i * N + j; idx.push(q, q + N, q + 1, q + 1, q + N, q + N + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); p.add(g, null, o); return p;
}
// 점들을 잇는 줄기(굵기가 변한다)
export const stem = (p, pts, r0, r1, c0, c1 = c0, seg = 8, o = {}) => p.sweep(pts.map((q, i) => { const t = i / (pts.length - 1); return { p: q, r: r0 + (r1 - r0) * t, col: mix(c0, c1, t) }; }), { seg, ref: [0, 0, 1], capStart: 'round', capEnd: 'round', ...o });
// 물결치는 돌
export function stone(p, r, c0, c1, R, { sy = 0.8, sx = 1, sz = 1, rough = 0.2, x = 0, y = 0, z = 0, moss = null } = {}) {
  const g = new THREE.IcosahedronGeometry(r, 3), q = g.attributes.position, f = Array.from({ length: 6 }, () => [between(R, -2.4, 2.4), between(R, -2.4, 2.4), between(R, -2.4, 2.4), between(R, 0, 6)]);
  for (let i = 0; i < q.count; i++) { const a = q.getX(i) / r, b = q.getY(i) / r, c = q.getZ(i) / r; let k = 1; for (const [u, v, w, h] of f) k += Math.sin(a * u + b * v + c * w + h) * rough * 0.32; q.setXYZ(i, a * r * k * sx, b * r * k * sy, c * r * k * sz); }
  const a = new THREE.Color(c0), b = new THREE.Color(c1), m = moss && new THREE.Color(moss), c = new THREE.Color(); g.computeVertexNormals(); const nn = g.attributes.normal;
  return p.free(g, (X, Y, Z, i) => { c.lerpColors(b, a, Math.max(0, Math.min(1, Y / (r * sy) * 0.5 + 0.5))); if (m && nn.getY(i) > 0.45 && Y > 0) c.lerp(m, Math.min(1, (nn.getY(i) - 0.45) * 2.4)); return c; }, { pos: [x, y, z] });
}
// 붉은 낙관 하나(숨은 낙관, 도장)
export function sealStamp() {
  const p = new Pen(); p.box(0.62, 0.7, 0.12, '#d0342a'); p.id(); const w = '#fff0dc', B = (x, y, a, b) => { for (const z of [0.066, -0.066]) p.box(a, b, 0.012, w, { pos: [z > 0 ? x : -x, y, z] }); };
  B(-0.1, 0.2, 0.26, 0.055); B(0.01, 0.12, 0.055, 0.2); B(-0.1, 0.05, 0.26, 0.055); B(0.17, 0.12, 0.055, 0.3); B(0.225, 0.12, 0.08, 0.05); B(0.02, -0.14, 0.4, 0.055); B(0.2, -0.2, 0.055, 0.16);
  return p.mesh(pigment());
}

// ---------------------------------------------------------------- 바탕(먼 그림)과 알림
// 둘레를 감싼 두루마리. 알파 0 이라 손질을 거치지 않고 그대로 보인다
export function scroll(canvas, R0, h, y) {
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.NoColorSpace; tex.wrapS = THREE.RepeatWrapping; tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
  const m = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main() { vUv = vec2( uv.x * 2.0 + 0.5, ( position.y - Y0 ) / H0 ); vec4 p = projectionMatrix * viewMatrix * vec4( position + cameraPosition * vec3( 1.0, 0.0, 1.0 ), 1.0 ); gl_Position = p.xyww * vec4( 1.0, 1.0, 0.99998, 1.0 ); }', fragmentShader: 'uniform sampler2D t; varying vec2 vUv; void main() { gl_FragColor = vec4( texture2D( t, vUv ).rgb, 0.0 ); }', uniforms: { t: { value: tex } }, side: THREE.BackSide, depthWrite: false, defines: { Y0: y.toFixed(1), H0: h.toFixed(1) } });
  const g = new THREE.Mesh(new THREE.CylinderGeometry(R0, R0, 2200, 48, 1, true), m); g.frustumCulled = false; g.renderOrder = -10; g.userData.tex = tex; return g;
}
// 바닥에 놓이는 붓 자국: 동그라미(aim)와 부채꼴·줄기
export function mark(shape, col) {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: { uC: { value: new THREE.Color(col) }, uK: { value: 0 }, uA: { value: 1 }, uW: { value: 1 }, uS: { value: Math.random() * 9 } }, defines: { SHAPE: shape },
    vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: `varying vec2 vP; uniform vec3 uC; uniform float uK; uniform float uA; uniform float uW; uniform float uS;
      float n( vec2 p ) { return sin( p.x * 7.0 + uS ) * sin( p.y * 9.0 + uS * 2.0 ) * 0.5 + sin( p.x * 23.0 - p.y * 17.0 ) * 0.25; }
      void main() { float r = length( vP ), a = atan( vP.x, vP.y ), k = 0.0;
        #if SHAPE == 0
          float w = 0.04 + 0.03 * sin( a * 2.0 + uS ); k = smoothstep( w + 0.02, w, abs( r - 0.95 + n( vP ) * 0.02 ) ); k = max( k, ( 1.0 - smoothstep( uK * 0.95 - 0.05, uK * 0.95, r ) ) * ( 0.42 + 0.2 * n( vP * 1.7 ) ) );
        #elif SHAPE == 1
          float in1 = step( abs( a ), uW ) * step( r, 1.0 ); k = in1 * ( step( r, uK ) * ( 0.4 + 0.16 * n( vP * 2.0 ) ) + 0.12 ); k = max( k, in1 * smoothstep( 0.05, 0.03, abs( r - 0.965 ) ) ); k = max( k, step( r, 1.0 ) * smoothstep( 0.03, 0.02, abs( abs( a ) - uW ) * r ) );
        #else
          float x = abs( vP.x ); k = step( x, uW ) * step( 0.0, vP.y ) * step( vP.y, 1.0 ); k *= step( vP.y, uK ) * ( 0.42 + 0.16 * n( vP * 3.0 ) ) + 0.14 + 0.6 * smoothstep( uW * 0.72, uW * 0.8, x );
        #endif
        if ( k < 0.01 ) discard; gl_FragColor = vec4( uC, clamp( k, 0.0, 1.0 ) * uA );
        #include <colorspace_fragment>
      }` });
  mats.push(m); const g = new THREE.PlaneGeometry(2.1, 2.1); g.rotateX(-PI / 2); const q = new THREE.Mesh(g, m); q.renderOrder = 4; return q;
}
// 발밑의 그늘(높이 가늠). 먹 한 방울 같은 동그라미
export function blob(col = '#2a1a14', k = 0.42) {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: { uC: { value: new THREE.Color(col) }, uA: { value: k } }, vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: 'varying vec2 vP; uniform vec3 uC; uniform float uA; void main() { float r = length( vP ); gl_FragColor = vec4( uC, uA * ( 1.0 - smoothstep( 0.55, 1.0, r ) ) );\n #include <colorspace_fragment>\n }' });
  mats.push(m); const g = new THREE.PlaneGeometry(2, 2); g.rotateX(-PI / 2); const q = new THREE.Mesh(g, m); q.renderOrder = 3; return q;
}
export function freeTree(root) { root.traverse((o) => { if (o.userData.keep) return; if (o.isInstancedMesh) o.dispose(); if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose(); o.userData.tex?.dispose(); if (o.userData.tex) o.material.dispose(); }); }
// 들쥐가 훔쳐 간 붓, 먹 병사와 싸우는 붓: +y 끝이 붓털
export function bigBrush(s = 1) { const g = new THREE.Group(), p = new Pen(); p.cyl(0.07, 0.08, 1.9, 12, '#a83828', { pos: [0, 0, 0] }); p.id(); for (const y of [-0.92, 0.3, 0.9]) p.cyl(0.095, 0.095, 0.07, 12, '#f0c655', { pos: [0, y, 0] }); p.id(); p.sweep([[0.94, 0.1], [1.05, 0.15], [1.16, 0.15]].map(([y, r]) => ({ p: [0, y, 0], r, col: '#2f3a5a' })), { seg: 12, ref: [0, 0, 1], capStart: 'round', capEnd: 'flat' }); p.id(); p.sweep([[1.16, 0.13, '#fbf4e4'], [1.35, 0.19, '#f3e8d2'], [1.6, 0.17, '#c8beac'], [1.82, 0.09, '#3a3a42'], [1.98, 0.02, '#17171f']].map(([y, r, col]) => ({ p: [0, y, 0], r, col })), { seg: 14, ref: [0, 0, 1], capEnd: 'round' }); p.mesh(pigment(), g); g.scale.setScalar(s); return g; }
// 기와지붕: 네 귀가 들리고 골이 진다. 처마 밑이 원점, 폭 2hw × 2hd, 높이 h
export function roof(p, hw, hd, h, { col = '#2b2f38', line = '#14161c', under = '#4a4038', lift = 0.5, ridge = 0.5, gap = 0.5, y = 0, z = 0, x = 0, th = 0.16 } = {}) {
  const rx = hw * ridge, H = (u, v) => { const t = Math.max(Math.abs(v), (Math.abs(u) * hw - rx) / (hw - rx), 0); return h * Math.pow(1 - Math.min(1, t), 1.32) + lift * Math.pow(Math.abs(u), 5) * Math.pow(Math.abs(v), 3) + lift * 0.18 * Math.pow(Math.abs(u), 6); };
  const grid = (dy, flip, c) => { const N = 24, M = 14, pos = [], idx = [], g = new THREE.BufferGeometry(); for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const u = i / N * 2 - 1, v = j / M * 2 - 1; pos.push(x + u * hw, y + H(u, v) + dy, z + v * hd); } for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const q = j * (N + 1) + i; if (flip) idx.push(q, q + 1, q + N + 1, q + 1, q + N + 2, q + N + 1); else idx.push(q, q + N + 1, q + 1, q + 1, q + N + 1, q + N + 2); } g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); p.add(g, c); };
  p.id(); grid(th, false, col); p.id(); grid(0, true, under);
  const run = (pts, r, c) => { p.sweep(pts.map((q) => ({ p: q, r, col: c })), { seg: 5, ref: [0.1, 1, 0], capStart: 'flat', capEnd: 'flat' }); }, at = (u, v, d = 0) => [x + u * hw, y + H(u, v) + th + d, z + v * hd];
  p.id(); for (let X = -hw + gap * 0.5; X < hw; X += gap) for (const s of [-1, 1]) { const u = X / hw, t0 = Math.max(0.02, (Math.abs(X) - rx) / (hw - rx)), L = []; for (let k = 0; k <= 5; k++) L.push(at(u, s * (t0 + (1 - t0) * k / 5), 0.02)); run(L, gap * 0.13, line); }
  p.id(); run([at(-ridge, 0, 0.12), at(0, 0, 0.1), at(ridge, 0, 0.12)], gap * 0.34, line); for (const a of [-1, 1]) for (const b of [-1, 1]) { const L = []; for (let k = 0; k <= 7; k++) { const t = k / 7; L.push(at(a * (ridge + (1 - ridge) * t), b * t, 0.07)); } run(L, gap * 0.24, line); }
  p.id(); for (const b of [-1, 1]) { const L = []; for (let k = 0; k <= 12; k++) L.push(at(k / 6 - 1, b, -th * 0.4)); run(L, gap * 0.16, line); } for (const a of [-1, 1]) { const L = []; for (let k = 0; k <= 8; k++) L.push(at(a, k / 4 - 1, -th * 0.4)); run(L, gap * 0.16, line); }
  return p;
}

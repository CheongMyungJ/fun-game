// 병풍 속 화면을 그림으로 바꾸는 마지막 손질. 장면을 버퍼에 그린 뒤 깊이와 색에서 붓 선과 물감 결을 뽑아 종이 위에 다시 그린다.
//   0 민화: 바랜 종이에 돌가루 물감, 갈색 먹선   1 수묵: 농담과 번짐, 붉은색만 남는다   2 금니: 남빛 종이에 금빛 선, 등불이 닿은 곳만 색이 돈다
// 장면이 쓰는 알파: 0 은 이미 그려 둔 배경(그대로 보인다), 나머지는 물건마다 다른 번호라 서로 맞닿은 곳에도 선이 생긴다.
import * as THREE from 'three';
import { seeded } from '@shared/fold/body.js';
import { panelArt, ART_W, ART_H } from './art.js';

const VERT = 'varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4( position.xy, 0.0, 1.0 ); }';
const FRAG = `
  precision highp float;
  uniform sampler2D tSrc; uniform highp sampler2D tDepth; uniform sampler2D tN; uniform sampler2D tArt;
  uniform vec2 uPx; uniform vec2 uRes; uniform vec2 uNF; uniform vec2 uFog; uniform float uT; uniform float uFlow; uniform float uHurt; uniform float uLine; uniform vec2 uGlint;
  uniform float uArt; uniform vec2 uArtUv; uniform vec2 uHeart;
  varying vec2 vUv;
  #define SOFT( a ) ( step( 0.02, a ) * step( a, 0.045 ) )
  float zAt( float d ) { return uNF.x * uNF.y / ( uNF.y - d * ( uNF.y - uNF.x ) ); }
  void main() {
    vec2 sc = uRes / 420.0;                              // 세로 420 을 기준으로 한 크기(기기마다 붓 굵기가 같아 보이게)
    vec2 q = vUv * vec2( uRes.x / uRes.y, 1.0 );
    vec4 n1 = texture2D( tN, q * 0.9 ), n2 = texture2D( tN, vec2( q.y - q.x * 0.22, q.x + q.y * 0.22 ) * 2.3 + 0.37 ), n3 = texture2D( tN, vUv * uRes / 256.0 );
    // 손으로 그은 듯 흔들리는 자리에서 색과 깊이를 읽는다
    vec2 wob = ( vec2( n2.r, n2.g ) - 0.5 ) * uPx * sc.y * WOB;
    vec2 p = vUv + wob;
    vec4 src = texture2D( tSrc, p );
    float d0 = texture2D( tDepth, p ).x, z = zAt( d0 ), back = 1.0 - smoothstep( 0.004, 0.02, src.a );
    float far = back > 0.5 ? 0.0 : smoothstep( uFog.x, uFog.y, z );
    // 선: 깊이가 꺾이거나 물건이 바뀌는 곳
    float th = sc.y * uLine * ( 0.5 + 0.8 * n1.g ) * mix( 1.0, 0.62, smoothstep( 9.0, 34.0, z ) ), e = 0.0, wide = 0.0, quiet = SOFT( src.a );
    float kz = z * ( uNF.y - uNF.x ) / ( uNF.x * uNF.y );
    for ( int i = 0; i < 4; i ++ ) {
      vec2 o = ( i == 0 ? vec2( 1.0, 0.0 ) : i == 1 ? vec2( 0.0, 1.0 ) : i == 2 ? vec2( 0.707, 0.707 ) : vec2( 0.707, -0.707 ) ) * uPx * th;
      float da = texture2D( tDepth, p + o ).x, db = texture2D( tDepth, p - o ).x;
      e = max( e, smoothstep( 0.03, 0.12, abs( da + db - 2.0 * d0 ) * kz ) );
      float ia = texture2D( tSrc, p + o ).a, ib = texture2D( tSrc, p - o ).a;      // 0.045 밑의 번호는 선 없이 물감만(이끼 점, 발자국)
      e = max( e, smoothstep( 0.008, 0.02, abs( ia - ib ) ) * step( 0.004, src.a ) * 0.9 ); quiet = max( quiet, max( SOFT( ia ), SOFT( ib ) ) );
      vec2 w = o * 4.0; wide = max( wide, smoothstep( 0.05, 0.3, abs( texture2D( tDepth, p + w ).x + texture2D( tDepth, p - w ).x - 2.0 * d0 ) * kz ) );
    }
    e *= ( 1.0 - far * 0.8 ) * ( 1.0 - quiet ); wide *= 1.0 - far; if ( back > 0.5 ) { e *= 0.0; }
    vec3 c = src.rgb; float g = dot( c, vec3( 0.3, 0.59, 0.11 ) ), mx = max( c.r, max( c.g, c.b ) ), mn = min( c.r, min( c.g, c.b ) );
    #if STYLE == 0
      vec3 paper = vec3( 0.925, 0.862, 0.722 ) * ( 0.93 + 0.12 * n1.r );
      // 돌가루 물감: 얼룩덜룩하게 고이고, 가장자리에 짙게 모인다
      vec3 pig = c * ( 0.91 + 0.18 * n2.r ) * ( 1.0 - 0.16 * wide );
      pig = mix( pig, pig * vec3( 1.03, 0.98, 0.9 ), 0.8 );
      float dry = smoothstep( 0.2, 0.62, n1.a * 0.5 + n2.g * 0.5 );
      pig = mix( mix( pig, paper, 0.1 ), pig, dry );
      vec3 o = mix( pig, paper, far * 0.94 ); if ( back > 0.5 ) o = c * ( 0.96 + 0.08 * n1.r );
      vec3 ln = mix( c * 0.34, vec3( 0.20, 0.115, 0.075 ), 0.62 );
      o = mix( o, ln, e * ( 0.66 + 0.3 * n2.g ) );
      o *= 0.955 + 0.09 * n3.b;
      vec2 v = abs( vUv - 0.5 ) * 2.0; float m = smoothstep( 0.78, 1.12, max( v.x, v.y * 0.96 ) + ( n1.r - 0.5 ) * 0.34 );
      o = mix( o, paper * vec3( 0.93, 0.88, 0.8 ), m * 0.82 );
      const vec3 HURT = vec3( 0.55, 0.12, 0.08 );
    #elif STYLE == 1
      vec3 paper = vec3( 0.945, 0.935, 0.898 ) * ( 0.955 + 0.075 * n1.r );
      float t = g + ( n2.r - 0.5 ) * 0.17 + ( n1.g - 0.5 ) * 0.1;
      float ink = 1.0 - smoothstep( 0.04, 0.86, t ), st = floor( ink * 4.0 + 0.5 ) / 4.0;
      ink = mix( ink, st, 0.55 );
      // 갈필: 마른 붓이 지나간 결
      float mid = smoothstep( 0.2, 0.45, ink ) * ( 1.0 - smoothstep( 0.62, 0.95, ink ) );
      ink *= 1.0 - mid * 0.62 * smoothstep( 0.42, 0.68, n2.a );
      ink += wide * 0.13;
      ink *= 1.0 - far * 0.93; if ( back > 0.5 ) ink = ( 1.0 - g ) * 1.02;
      ink = max( ink, e * ( 0.7 + 0.3 * n2.a ) );
      // 때가 멎으면 먹이 옅어지고 종이가 드러난다. 흐르면 짙어진다
      ink *= mix( 0.84, 1.06, uFlow );
      vec3 o = mix( paper, vec3( 0.075, 0.082, 0.105 ), clamp( ink, 0.0, 1.0 ) * 0.97 );
      float red = smoothstep( 0.2, 0.42, c.r - max( c.g, c.b ) );
      o = mix( o, vec3( 0.76, 0.16, 0.12 ) * ( 0.86 + 0.28 * n2.r ), red * ( 1.0 - e * 0.5 ) * ( 1.0 - far * 0.5 ) );
      o *= 0.96 + 0.08 * n3.b;
      vec2 v = ( vUv - 0.5 ) * 2.0; float m = smoothstep( 0.72, 1.35, length( v * vec2( 0.86, 0.98 ) ) + ( n1.r - 0.5 ) * 0.5 );
      o = mix( o, mix( paper, vec3( 0.12, 0.13, 0.16 ), 0.55 ), m * mix( 0.12, 0.62, uFlow ) );
      const vec3 HURT = vec3( 0.06, 0.06, 0.08 );
    #else
      vec3 paper = vec3( 0.055, 0.092, 0.205 ) * ( 0.82 + 0.4 * n1.r ) * ( 0.94 + 0.12 * n3.b );
      float lit = smoothstep( 0.05, 0.34, mx );
      vec3 o = mix( paper, c * ( 0.9 + 0.22 * n2.r ), lit * ( 1.0 - far * 0.9 ) ); if ( back > 0.5 ) o = c * ( 0.95 + 0.1 * n1.r );
      // 금가루: 보는 쪽이 바뀌면 다른 자리가 반짝인다
      float sp = pow( texture2D( tN, vUv * uRes / 210.0 + uGlint ).b, 5.0 ) * smoothstep( 0.3, 0.7, n2.g );
      vec3 gold = mix( vec3( 0.70, 0.49, 0.19 ), vec3( 1.0, 0.87, 0.52 ), clamp( n2.r * 0.8 + lit * 0.45 + sp * 1.8, 0.0, 1.0 ) );
      o = mix( o, gold, e * mix( 0.5, 0.96, lit ) * ( 0.7 + 0.3 * n2.a ) );
      o += gold * sp * 0.22 * lit;
      o *= 0.95 + 0.1 * n3.b;
      vec2 v = ( vUv - 0.5 ) * 2.0; o *= 1.0 - 0.45 * smoothstep( 0.6, 1.5, length( v * vec2( 0.9, 1.0 ) ) );
      const vec3 HURT = vec3( 0.02, 0.02, 0.05 );
    #endif
    // 지워짐: 가운데로 먹이 몰려든다
    if ( uHurt > 0.001 ) { float r = length( ( vUv - 0.5 ) * vec2( uRes.x / uRes.y, 1.0 ) ) + ( n1.r - 0.5 ) * 0.55 + ( n2.r - 0.5 ) * 0.16, m = smoothstep( -0.05, 0.07, r - ( 1.0 - uHurt ) * 1.35 ); o = mix( o, HURT * ( 0.9 + 0.2 * n3.b ), m ); }
    // 들고 날 때: 병풍의 그림 한가운데에서 물감이 번지며 안쪽이 드러난다
    if ( uArt > 0.001 ) {
      vec3 art = texture2D( tArt, ( vUv - 0.5 ) * uArtUv + vec2( 0.5, ART_Y ) ).rgb;
      float r = length( ( vUv - uHeart ) * vec2( uRes.x / uRes.y, 1.0 ) ) + ( n1.r - 0.5 ) * 0.62 + ( n2.r - 0.5 ) * 0.2, f = ( 1.0 - uArt ) * 1.75 - 0.2, m = smoothstep( f - 0.015, f + 0.03, r );
      vec3 rim = STYLE == 2 ? vec3( 1.0, 0.84, 0.46 ) : vec3( 0.1, 0.08, 0.08 );
      o = mix( o, art, m ); o = mix( o, rim, 0.75 * smoothstep( 0.075, 0.0, abs( r - f ) ) * step( 0.001, uArt ) * ( 1.0 - step( 0.999, uArt ) ) );
    }
    gl_FragColor = vec4( o, 1.0 );
  }`;

// 얼룩(R), 중간 얼룩(G), 고운 알갱이(B), 붓결(A). 이어 붙여도 이음매가 없다
let noiseTex = null;
function noise() {
  if (noiseTex) return noiseTex;
  const N = 256, D = new Uint8Array(N * N * 4), R = seeded(97);
  const field = (cx, cy) => { const g = new Float32Array(cx * cy).map(() => R()); return (x, y) => { const u = x / N * cx, v = y / N * cy, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), at = (p, q) => g[((q % cy + cy) % cy) * cx + ((p % cx + cx) % cx)]; return (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t; }; };
  const A = [4, 9, 19, 41].map((n) => field(n, n)), B = [11, 23, 47, 90].map((n) => field(n, n)), S = [[6, 60], [13, 128], [30, 200]].map(([a, b]) => field(a, b));
  const mix4 = (F, x, y) => F[0](x, y) * 0.48 + F[1](x, y) * 0.27 + F[2](x, y) * 0.16 + F[3](x, y) * 0.09, wide = (v) => Math.max(0, Math.min(1, (v - 0.5) * 1.7 + 0.5));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4; D[i] = wide(mix4(A, x, y)) * 255; D[i + 1] = wide(mix4(B, x, y)) * 255; D[i + 2] = R() * 255; D[i + 3] = wide(S[0](x, y) * 0.4 + S[1](x, y) * 0.35 + S[2](x, y) * 0.25) * 255; }
  noiseTex = new THREE.DataTexture(D, N, N, THREE.RGBAFormat); noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping; noiseTex.magFilter = THREE.LinearFilter; noiseTex.minFilter = THREE.LinearMipmapLinearFilter; noiseTex.generateMipmaps = true; noiseTex.needsUpdate = true;
  return noiseTex;
}
export const paperNoise = noise;

const ART_Y = 0.46;
export class Paint {
  constructor(renderer, style) {
    this.renderer = renderer; this.style = style; this.scene = new THREE.Scene(); this.cam = new THREE.Camera();
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.art = new THREE.CanvasTexture(panelArt(style)); this.art.colorSpace = THREE.NoColorSpace; this.art.minFilter = THREE.LinearFilter; this.art.generateMipmaps = false;
    const V = (x = 0, y = 0) => ({ value: new THREE.Vector2(x, y) }), F = (v = 0) => ({ value: v });
    this.u = { tSrc: F(null), tDepth: F(null), tN: F(noise()), tArt: F(this.art), uPx: V(), uRes: V(1, 1), uNF: V(0.1, 100), uFog: V(40, 80), uT: F(), uFlow: F(1), uHurt: F(), uLine: F(1.25), uGlint: V(), uArt: F(), uArtUv: V(1, 1), uHeart: V(0.5, 0.5) };
    this.mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.u, defines: { STYLE: style, WOB: ['2.6', '3.4', '1.8'][style], ART_Y: ART_Y.toFixed(3) }, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending });
    this.quad = new THREE.Mesh(g, this.mat); this.quad.frustumCulled = false; this.scene.add(this.quad); this.w = this.h = 0; this._sz = new THREE.Vector2();
  }
  setSize(w, h) {
    if (this.rt && this.w === w && this.h === h) return;
    this.rt?.depthTexture?.dispose(); this.rt?.dispose(); this.w = w; this.h = h;
    const t = this.rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: true, stencilBuffer: false, samples: 4, generateMipmaps: false, format: THREE.RGBAFormat, type: THREE.UnsignedByteType, internalFormat: 'RGBA8', minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, colorSpace: THREE.SRGBColorSpace });
    t.isXRRenderTarget = true;      // 화면에 그릴 때와 똑같이 sRGB 로 담는다(engine/post.js)
    t.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    const u = this.u; u.tSrc.value = t.texture; u.tDepth.value = t.depthTexture; u.uPx.value.set(1 / w, 1 / h); u.uRes.value.set(w, h);
    // 그림을 화면에 꽉 차게(세로로 긴 그림의 가운데 토막이 보인다)
    const a = w / h, b = ART_W / ART_H; u.uArtUv.value.set(a > b ? 1 : a / b, a > b ? b / a : 1);
  }
  render(scene, camera, dt = 0) {
    const r = this.renderer, s = r.getDrawingBufferSize(this._sz); this.setSize(s.x, s.y); this.u.uT.value += dt; this.u.uNF.value.set(camera.near, camera.far);
    r.setRenderTarget(this.rt); r.render(scene, camera);
    const auto = r.autoClear, sh = r.shadowMap.autoUpdate, i = r.info.render, keep = [i.calls, i.triangles]; r.autoClear = false; r.shadowMap.autoUpdate = false;
    r.setRenderTarget(null); r.render(this.scene, this.cam); r.autoClear = auto; r.shadowMap.autoUpdate = sh; i.calls = keep[0]; i.triangles = keep[1];
  }
  forget() { this.rt = null; this.w = this.h = 0; }
  dispose() { this.rt?.depthTexture?.dispose(); this.rt?.dispose(); this.rt = null; this.mat.dispose(); this.quad.geometry.dispose(); this.art.dispose(); }
}
// 화면 전체에 띄운 그림(들어가기 전의 덧그림)이 셰이더와 같은 자리에 놓이게 하는 CSS
export const ART_POS = `50% ${((1 - ART_Y) * 100).toFixed(1)}%`;

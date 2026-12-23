// 후처리: 빛 번짐(블룸), 빛줄기, 색 보정, 비네트.
//
// 장면을 화면 대신 다중표본(MSAA) 버퍼에 그린 뒤 화면으로 옮기며 색을 다듬는다. 휴대폰을 생각해 모든 버퍼는 8비트이고,
// 번짐은 1/4 크기부터 시작한다. 하늘 셰이더가 알파 0 을 써 두므로 알파로 "하늘이 보이는 곳"을 알아내 빛줄기를 만든다.
// 버퍼에는 화면과 똑같은 sRGB 값이 담긴다(재질 프로그램을 품질마다 다시 만들지 않아도 되고, 겹쳐 그리기 결과도 화면과 같다).
import * as THREE from 'three';

const VERT = 'varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4( position.xy, 0.0, 1.0 ); }';

// 밝은 곳만 남기고 1/4 로 줄인다. 알파에는 하늘 밝기(빛줄기의 재료)
const BRIGHT = `
  uniform sampler2D tSrc; uniform vec2 uPx; uniform vec2 uCut; varying vec2 vUv;
  vec4 tap( vec2 o ) {
    vec4 c = texture2D( tSrc, vUv + o * uPx );
    float l = max( c.r, max( c.g, c.b ) );
    float k = smoothstep( uCut.x, uCut.y, l );
    // 하늘은 거의 번지지 않게(화면 위쪽이 뿌옇게 뜨지 않도록)
    return vec4( c.rgb * k * mix( 0.22, 1.0, c.a ), ( 1.0 - c.a ) * l );
  }
  void main() {
    gl_FragColor = ( tap( vec2( -1.0, -1.0 ) ) + tap( vec2( 1.0, -1.0 ) ) + tap( vec2( -1.0, 1.0 ) ) + tap( vec2( 1.0, 1.0 ) ) ) * 0.25;
  }`;
const DOWN = `
  uniform sampler2D tSrc; uniform vec2 uPx; varying vec2 vUv;
  void main() {
    vec4 c = texture2D( tSrc, vUv ) * 4.0;
    c += texture2D( tSrc, vUv + uPx * vec2( -1.0, -1.0 ) ) + texture2D( tSrc, vUv + uPx * vec2( 1.0, -1.0 ) );
    c += texture2D( tSrc, vUv + uPx * vec2( -1.0, 1.0 ) ) + texture2D( tSrc, vUv + uPx * vec2( 1.0, 1.0 ) );
    gl_FragColor = c * 0.125;
  }`;
// 작은 단계(tLow)를 부드럽게 키워 한 단계 위(tSrc)와 섞는다
const UP = `
  uniform sampler2D tSrc; uniform sampler2D tLow; uniform vec2 uPx; uniform float uMix; varying vec2 vUv;
  void main() {
    vec4 b = texture2D( tLow, vUv + uPx * vec2( -2.0, 0.0 ) ) + texture2D( tLow, vUv + uPx * vec2( 2.0, 0.0 ) )
      + texture2D( tLow, vUv + uPx * vec2( 0.0, -2.0 ) ) + texture2D( tLow, vUv + uPx * vec2( 0.0, 2.0 ) );
    b += 2.0 * ( texture2D( tLow, vUv + uPx * vec2( -1.0, 1.0 ) ) + texture2D( tLow, vUv + uPx * vec2( 1.0, 1.0 ) )
      + texture2D( tLow, vUv + uPx * vec2( 1.0, -1.0 ) ) + texture2D( tLow, vUv + uPx * vec2( -1.0, -1.0 ) ) );
    gl_FragColor = mix( texture2D( tSrc, vUv ), b / 12.0, uMix );
  }`;
// 해가 있는 쪽으로 하늘 가림막을 끌어모은다
const SHAFT = `
  uniform sampler2D tSrc; uniform vec2 uSun; uniform float uStep; varying vec2 vUv;
  void main() {
    vec2 d = ( uSun - vUv ) * uStep;
    float s = 0.0, w = 0.0, k = 1.0;
    vec2 p = vUv + d * fract( sin( dot( gl_FragCoord.xy, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
    for ( int i = 0; i < 14; i ++ ) {
      vec2 q = clamp( p, 0.002, 0.998 );
      s += texture2D( tSrc, q ).a * k; w += k;
      p += d; k *= 0.93;
    }
    gl_FragColor = vec4( vec3( s / w ), 1.0 );
  }`;
const FINAL = `
  uniform sampler2D tSrc; uniform sampler2D tBloom; uniform sampler2D tShaft;
  uniform float uBloom; uniform vec3 uShaftCol; uniform vec2 uSun; uniform float uAspect;
  uniform vec3 uLo; uniform vec3 uHi; uniform float uSat; uniform float uCon; uniform float uVig; uniform vec3 uVigCol; uniform float uSeed;
  varying vec2 vUv;
  #ifdef PHOTO
    uniform vec2 uPx; uniform vec4 uTone; uniform vec3 uTint;      // uTone: 옛 사진, 먹그림, 부드러운 빛, 밝기
    float lum( vec2 o ) { return dot( texture2D( tSrc, vUv + o * uPx ).rgb, vec3( 0.3, 0.59, 0.11 ) ); }
  #endif
  void main() {
    vec3 c = texture2D( tSrc, vUv ).rgb;
    #ifdef BLOOM
      vec3 b = texture2D( tBloom, vUv ).rgb * uBloom;
      vec2 sd = ( vUv - uSun ) * vec2( uAspect, 1.0 );
      b += uShaftCol * texture2D( tShaft, vUv ).r * exp( -dot( sd, sd ) * 1.1 );
      c = 1.0 - ( 1.0 - c ) * ( 1.0 - clamp( b, 0.0, 1.0 ) );
    #endif
    // 색 보정: 채도 → 어두운 곳·밝은 곳 색 나누기 → 부드러운 대비
    float l = dot( c, vec3( 0.299, 0.587, 0.114 ) );
    c = mix( vec3( l ), c, uSat );
    c *= mix( uLo, uHi, smoothstep( 0.08, 0.72, l ) );
    c = clamp( c, 0.0, 1.0 );
    c = mix( c, c * c * ( 3.0 - 2.0 * c ), uCon );
    #ifdef PHOTO
      c = pow( c, vec3( 1.0 / uTone.w ) ) * uTint;
      #ifdef BLOOM
        c = 1.0 - ( 1.0 - c ) * ( 1.0 - texture2D( tBloom, vUv ).rgb * uTone.z );
      #endif
      float g = dot( c, vec3( 0.3, 0.59, 0.11 ) );
      c = mix( c, mix( vec3( 0.2, 0.13, 0.1 ), vec3( 1.0, 0.93, 0.79 ), smoothstep( 0.02, 0.96, g ) ), uTone.x );
      if ( uTone.y > 0.0 ) {
        // 먹그림: 농담을 몇 겹으로 나누고, 밝기가 갈리는 곳에 붓 자국 같은 선을 긋는다
        vec2 n = vec2( sin( vUv.y * 61.0 + sin( vUv.x * 23.0 ) * 2.0 ), cos( vUv.x * 57.0 + sin( vUv.y * 31.0 ) * 2.0 ) ) * 0.6;
        float e = abs( lum( vec2( -1.6, 0.0 ) + n ) - lum( vec2( 1.6, 0.0 ) + n ) ) + abs( lum( vec2( 0.0, -1.6 ) + n ) - lum( vec2( 0.0, 1.6 ) + n ) );
        float gr = fract( sin( dot( floor( gl_FragCoord.xy ), vec2( 41.3, 289.1 ) ) ) * 23758.5 );
        float t = g + ( gr - 0.5 ) * 0.028, w0 = floor( t * 5.0 + 0.5 ) / 5.0;
        float ink = mix( t, w0, 0.4 ); ink = mix( 0.13, 1.0, smoothstep( 0.0, 0.78, ink ) );
        ink *= 1.0 - 0.75 * smoothstep( 0.1, 0.42, e );
        vec3 keep = mix( vec3( 1.0 ), c / max( 0.12, g ), 0.24 * smoothstep( 0.16, 0.5, max( c.r, max( c.g, c.b ) ) - min( c.r, min( c.g, c.b ) ) ) );      // 짙은 색만 옅은 물감처럼 남긴다
        c = mix( c, clamp( ink * vec3( 0.965, 0.95, 0.91 ) * keep, 0.0, 1.0 ), uTone.y );
      }
    #endif
    vec2 v = ( vUv - 0.5 ) * vec2( 1.12, 1.0 );
    c = mix( c, c * uVigCol, uVig * smoothstep( 0.16, 0.62, dot( v, v ) * 1.35 ) );
    c += ( fract( sin( dot( gl_FragCoord.xy + uSeed, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) - 0.5 ) / 255.0;
    gl_FragColor = vec4( c, 1.0 );
  }`;

// 배경 흐림(사진 찍기): 초점에서 먼 곳일수록 넓게 번진다. 또렷한 곳의 색은 흐린 곳으로 새지 않게 한다
const DOF = `
  uniform sampler2D tSrc; uniform highp sampler2D tDepth; uniform vec2 uPx; uniform vec2 uNF; uniform vec4 uF; varying vec2 vUv;
  float coc( vec2 p ) {
    float z = uNF.x * uNF.y / ( uNF.y - texture2D( tDepth, p ).x * ( uNF.y - uNF.x ) );
    float d = z - uF.x;
    return clamp( ( abs( d ) - uF.y ) / ( d > 0.0 ? uF.z : uF.x ), 0.0, 1.0 );
  }
  void main() {
    vec4 c0 = texture2D( tSrc, vUv );
    float k = coc( vUv ), w = 0.35 + ( 1.0 - k ) * 4.0, a = fract( sin( dot( gl_FragCoord.xy, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) * 1.2;
    vec3 c = c0.rgb * w;
    if ( k > 0.01 ) for ( int i = 1; i <= 40; i ++ ) {
      float f = float( i ), r = sqrt( f / 40.0 ), t = f * 2.39996 + a;
      vec2 q = vUv + vec2( cos( t ), sin( t ) ) * r * k * uF.w * uPx;
      vec3 s = texture2D( tSrc, q ).rgb; float g = smoothstep( 0.0, 0.45, coc( q ) ) * ( 1.0 + 2.2 * smoothstep( 0.72, 1.0, max( s.r, max( s.g, s.b ) ) ) );
      c += s * g; w += g;
    }
    gl_FragColor = vec4( c / w, c0.a );
  }`;

const mat = (fragmentShader, uniforms, defines = {}) => new THREE.ShaderMaterial({
  vertexShader: VERT, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending,
});
const V2 = () => ({ value: new THREE.Vector2() });

export class Post {
  constructor(renderer) {
    this.renderer = renderer;
    this.scene = new THREE.Scene();
    this.cam = new THREE.Camera();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.quad = new THREE.Mesh(g, null);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    this.bright = mat(BRIGHT, { tSrc: { value: null }, uPx: V2(), uCut: { value: new THREE.Vector2(0.8, 1.02) } });
    this.down = mat(DOWN, { tSrc: { value: null }, uPx: V2() });
    this.up = mat(UP, { tSrc: { value: null }, tLow: { value: null }, uPx: V2(), uMix: { value: 0.62 } });
    this.shaft = mat(SHAFT, { tSrc: { value: null }, uSun: V2(), uStep: { value: 0 } });
    // 바깥에서 고치는 값들(world3d 가 시간대에 맞춘다)
    this.u = {
      tSrc: { value: null }, tBloom: { value: null }, tShaft: { value: null },
      uBloom: { value: 0.6 }, uShaftCol: { value: new THREE.Color(0, 0, 0) }, uSun: V2(), uAspect: { value: 1.8 },
      uLo: { value: new THREE.Vector3(1, 1, 1) }, uHi: { value: new THREE.Vector3(1, 1, 1) }, uSat: { value: 1.08 }, uCon: { value: 0.18 },
      uVig: { value: 0.4 }, uVigCol: { value: new THREE.Vector3(0.62, 0.58, 0.72) }, uSeed: { value: 0 },
    };
    Object.assign(this.u, { uPx: V2(), uTone: { value: new THREE.Vector4(0, 0, 0, 1) }, uTint: { value: new THREE.Vector3(1, 1, 1) } });
    this.dof = mat(DOF, { tSrc: { value: null }, tDepth: { value: null }, uPx: V2(), uNF: V2(), uF: { value: new THREE.Vector4(4, 0.7, 9, 12) } });
    this.photo = false; this.blur = 0; this.focus = 4;      // 사진 찍기: 배경 흐림의 세기와 초점까지의 거리
    this.final = mat(FINAL, this.u);
    this.levels = 0;
    this.samples = 4;
    this.w = this.h = 0;
  }

  // levels: 번짐 단계 수(0 이면 색 보정만), samples: 다중표본 수
  configure({ levels, samples, photo }) {
    if (levels === this.levels && samples === this.samples && !!photo === this.photo && this.rt) return;
    this.levels = levels; this.samples = samples; this.photo = !!photo;
    this.final.defines = { ...(levels ? { BLOOM: 1 } : {}), ...(photo ? { PHOTO: 1 } : {}) };
    this.final.needsUpdate = true;
    this.dispose();
  }
  _target(w, h, depth, samples) {
    const t = new THREE.WebGLRenderTarget(w, h, {
      depthBuffer: depth, stencilBuffer: false, samples, generateMipmaps: false, format: THREE.RGBAFormat, type: THREE.UnsignedByteType,
      internalFormat: 'RGBA8', minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, colorSpace: depth ? THREE.SRGBColorSpace : THREE.NoColorSpace,
    });
    // 이 표시가 있으면 three 가 화면에 그릴 때와 똑같이 sRGB 로 바꿔 쓴다(위 설명 참고)
    if (depth) t.isXRRenderTarget = true;
    return t;
  }
  setSize(w, h) {
    if (this.rt && this.w === w && this.h === h) return;
    this.dispose();
    this.w = w; this.h = h;
    this.rt = this._target(w, h, true, this.samples);
    if (this.photo) { this.rt.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); this.soft = this._target(w, h, false, 0); }
    this.dn = []; this.upT = [];
    let k = 4;
    for (let i = 0; i < this.levels; i++, k *= 2) {
      const tw = Math.max(2, Math.round(w / k)), th = Math.max(2, Math.round(h / k));
      this.dn.push(this._target(tw, th, false, 0));
      if (i < this.levels - 1) this.upT.push(this._target(tw, th, false, 0));
    }
    if (this.levels) { const s = this.dn[1] || this.dn[0]; this.sh = this._target(s.width, s.height, false, 0); }
  }
  dispose() {
    this.rt?.depthTexture?.dispose(); this.rt?.dispose(); this.sh?.dispose(); this.soft?.dispose();
    for (const t of [...(this.dn || []), ...(this.upT || [])]) t.dispose();
    this.rt = this.sh = this.soft = null; this.dn = []; this.upT = [];
    this.w = this.h = 0;
  }

  // 그래픽을 잃었다 되찾으면 옛 버퍼는 이미 없다. 지우려 들지 말고 잊어버린다(다음 그리기에서 새로 만든다)
  forget() { this.rt = this.sh = this.soft = null; this.dn = []; this.upT = []; this.w = this.h = 0; }

  _pass(material, target) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.scene, this.cam);
  }

  // sun: { x, y, k } 해의 화면 위치(0..1)와 빛줄기 세기
  render(scene, camera, sun) {
    const r = this.renderer, size = r.getDrawingBufferSize(this._sz || (this._sz = new THREE.Vector2()));
    this.setSize(size.x, size.y);
    r.setRenderTarget(this.rt);
    r.render(scene, camera);
    const info = r.info, keep = { calls: info.render.calls, triangles: info.render.triangles };
    const auto = r.autoClear, sh = r.shadowMap.autoUpdate;
    r.autoClear = false; r.shadowMap.autoUpdate = false;
    const u = this.u;
    let src = this.rt.texture;
    if (this.photo) {
      u.uPx.value.set(1 / size.x, 1 / size.y);
      if (this.blur > 0) {
        const d = this.dof.uniforms;
        d.tSrc.value = src; d.tDepth.value = this.rt.depthTexture; d.uPx.value.copy(u.uPx.value); d.uNF.value.set(camera.near, camera.far);
        d.uF.value.set(this.focus, 0.75 + this.focus * 0.06, 3 + this.focus * 1.4, this.blur * size.y);
        this._pass(this.dof, this.soft); src = this.soft.texture;
      }
    }
    u.tSrc.value = src;
    u.uAspect.value = size.x / Math.max(1, size.y);
    u.uSeed.value = (u.uSeed.value + 7.13) % 97;
    if (this.levels) {
      const b = this.bright.uniforms;
      b.tSrc.value = src; b.uPx.value.set(1 / size.x, 1 / size.y);
      this._pass(this.bright, this.dn[0]);
      for (let i = 1; i < this.levels; i++) {
        const s = this.dn[i - 1], d = this.down.uniforms;
        d.tSrc.value = s.texture; d.uPx.value.set(1 / s.width, 1 / s.height);
        this._pass(this.down, this.dn[i]);
      }
      let low = this.dn[this.levels - 1];
      for (let i = this.levels - 2; i >= 0; i--) {
        const p = this.up.uniforms;
        p.tSrc.value = this.dn[i].texture; p.tLow.value = low.texture; p.uPx.value.set(0.5 / low.width, 0.5 / low.height);
        this._pass(this.up, this.upT[i]);
        low = this.upT[i];
      }
      u.tBloom.value = low.texture;
      const s = this.shaft.uniforms;
      if (sun && sun.k > 0.004) {
        s.tSrc.value = (this.dn[1] || this.dn[0]).texture; s.uSun.value.set(sun.x, sun.y); s.uStep.value = 0.86 / 14;
        this._pass(this.shaft, this.sh);
        u.uSun.value.set(sun.x, sun.y);
        u.uShaftCol.value.copy(sun.col).multiplyScalar(sun.k);
      } else u.uShaftCol.value.setRGB(0, 0, 0);
      u.tShaft.value = this.sh.texture;
    }
    this._pass(this.final, null);
    r.autoClear = auto; r.shadowMap.autoUpdate = sh;
    this.stats = keep;
  }
}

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
    vec2 v = ( vUv - 0.5 ) * vec2( 1.12, 1.0 );
    c = mix( c, c * uVigCol, uVig * smoothstep( 0.16, 0.62, dot( v, v ) * 1.35 ) );
    c += ( fract( sin( dot( gl_FragCoord.xy + uSeed, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) - 0.5 ) / 255.0;
    gl_FragColor = vec4( c, 1.0 );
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
    this.final = mat(FINAL, this.u);
    this.levels = 0;
    this.samples = 4;
    this.w = this.h = 0;
  }

  // levels: 번짐 단계 수(0 이면 색 보정만), samples: 다중표본 수
  configure({ levels, samples }) {
    if (levels === this.levels && samples === this.samples && this.rt) return;
    this.levels = levels; this.samples = samples;
    this.final.defines = levels ? { BLOOM: 1 } : {};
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
    this.rt?.dispose(); this.sh?.dispose();
    for (const t of [...(this.dn || []), ...(this.upT || [])]) t.dispose();
    this.rt = this.sh = null; this.dn = []; this.upT = [];
    this.w = this.h = 0;
  }

  // 그래픽을 잃었다 되찾으면 옛 버퍼는 이미 없다. 지우려 들지 말고 잊어버린다(다음 그리기에서 새로 만든다)
  forget() { this.rt = this.sh = null; this.dn = []; this.upT = []; this.w = this.h = 0; }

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
    u.tSrc.value = this.rt.texture;
    u.uAspect.value = size.x / Math.max(1, size.y);
    u.uSeed.value = (u.uSeed.value + 7.13) % 97;
    if (this.levels) {
      const b = this.bright.uniforms;
      b.tSrc.value = this.rt.texture; b.uPx.value.set(1 / size.x, 1 / size.y);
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

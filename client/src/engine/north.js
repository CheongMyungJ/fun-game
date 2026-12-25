// 흰뫼에만 있는 그림: 얼어붙은 못의 얼음판과 더운샘에서 오르는 김.
import * as THREE from 'three';
import { ICE, SPRINGS, STRUCTURE_LIST } from '@shared/world.js';
import { noiseTexture } from './noisetex.js';
import { groundAt } from './terrain.js';
import { rng, env, AIR_PARS, airGLSL } from '../models/util.js';
import { Blaze } from './blaze.js';

// 금 간 자리(R)와 갇힌 물방울(G)
function crackTexture(seed) {
  const S = 1024, cv = document.createElement('canvas'), R = rng(seed);
  cv.width = cv.height = S;
  const c = cv.getContext('2d');
  c.fillStyle = '#000'; c.fillRect(0, 0, S, S);
  c.lineCap = 'round'; c.globalCompositeOperation = 'lighter';
  const crack = (x, y, a, len, w) => {
    const n = Math.max(3, Math.round(len / 26));
    for (let i = 0; i < n && w > 0.25; i++) {
      const s = 14 + R() * 24, nx = x + Math.cos(a) * s, ny = y + Math.sin(a) * s;
      c.strokeStyle = `rgba(255,0,0,${0.35 + 0.55 * Math.min(1, w / 3)})`; c.lineWidth = w;
      c.beginPath(); c.moveTo(x, y); c.lineTo(nx, ny); c.stroke();
      c.strokeStyle = 'rgba(70,0,0,0.5)'; c.lineWidth = w * 6; c.beginPath(); c.moveTo(x, y); c.lineTo(nx, ny); c.stroke();
      if (R() < 0.26 && w > 0.9) crack(nx, ny, a + (R() < 0.5 ? 1 : -1) * (0.5 + R() * 0.8), len * 0.45, w * 0.6);
      x = nx; y = ny; a += (R() - 0.5) * 0.6; w *= 0.975;
    }
  };
  for (let i = 0; i < 15; i++) { const a = R() * 6.283, d = Math.sqrt(R()) * S * 0.44; crack(S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d, R() * 6.283, 260 + R() * 520, 1.4 + R() * 2.4); }
  for (let i = 0; i < 420; i++) { const k = 0.8 + R() * R() * 4; c.fillStyle = `rgba(0,${90 + R() * 150 | 0},0,0.8)`; c.beginPath(); c.arc(R() * S, R() * S, k, 0, 7); c.fill(); }
  const t = new THREE.CanvasTexture(cv);
  t.anisotropy = 4;
  return t;
}

export class NorthScene {
  // world: World3D, water: 물 재질(하늘빛과 밝기를 함께 쓴다)
  constructor(world, water, fx) {
    this.world = world; this.fx = fx; this.time = 0; this.puff = 0;
    this.fires = STRUCTURE_LIST.filter((s) => s.kind === 'bonfire');
    this.blaze = new Blaze(world.scene, this.fires.map((s) => ({ x: s.x, y: groundAt(s.x, s.z) + 0.12, z: s.z, cool: s.v === 'star' })));
    const W = water.uniforms, scene = world.scene;
    this.ice = ICE.map((p, i) => {
      const mat = new THREE.ShaderMaterial({
        transparent: true, fog: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
        uniforms: {
          ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uSky: W.uSky, uTop: W.uTop, uSunCol: W.uSunCol, uSunDir: W.uSunDir, uLight: W.uLight,
          uCrack: { value: crackTexture(31 + i * 7) }, uNoise: { value: noiseTexture() }, uR: { value: p.r }, uCover: { value: 0 }, uHoly: { value: i },
        },
        vertexShader: `varying vec3 vW; varying vec2 vQ; uniform float uR;
          #include <fog_pars_vertex>
          void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vQ = position.xz / uR; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
            #include <fog_vertex>
          }`,
        fragmentShader: `uniform vec3 uSky; uniform vec3 uTop; uniform vec3 uSunCol; uniform vec3 uSunDir; uniform float uLight; uniform sampler2D uCrack; uniform sampler2D uNoise; uniform float uCover; uniform float uHoly; varying vec3 vW; varying vec2 vQ;
          #include <fog_pars_fragment>${AIR_PARS}
          void main() {
            float r = length(vQ);
            vec2 uv = vQ * 0.5 + 0.5;
            vec3 V = normalize(cameraPosition - vW);
            // 깊이: 겉의 금보다 살짝 어긋난 아래층의 금이 어둡게 비쳐 두께가 느껴진다
            vec2 low = uv - V.xz / max(0.25, V.y) * 0.012;
            float n = texture2D(uNoise, vW.xz * 0.021).r * 0.6 + texture2D(uNoise, vW.xz * 0.09).g * 0.4;
            vec3 deep = mix(vec3(0.16, 0.42, 0.56), vec3(0.1, 0.3, 0.5), uHoly), thin = mix(vec3(0.52, 0.8, 0.88), vec3(0.42, 0.68, 0.9), uHoly);
            vec3 col = mix(deep, thin, smoothstep(0.3, 0.7, n) * 0.6 + smoothstep(0.55, 1.0, r) * 0.45);
            float c0 = texture2D(uCrack, uv).r, c1 = texture2D(uCrack, low).r;
            col = mix(col, thin * 0.9, c1 * 0.4);
            col = mix(col, vec3(0.93, 0.98, 1.0), smoothstep(0.2, 0.75, c0) * 0.85);
            col += texture2D(uCrack, low).g * 0.35;
            // 하늘을 비춘다
            float f = pow(1.0 - max(V.y, 0.0), 3.0);
            vec3 nn = normalize(vec3((texture2D(uNoise, vW.xz * 0.13).g - 0.5) * 0.12, 1.0, (texture2D(uNoise, vW.zx * 0.13 + 0.4).g - 0.5) * 0.12)), R = reflect(-V, nn);
            col = mix(col * (0.55 + 0.45 * uLight), mix(uSky, uTop, smoothstep(0.05, 0.7, R.y)), 0.16 + 0.55 * f);
            col += uSunCol * pow(max(dot(R, normalize(uSunDir)), 0.0), 220.0) * 0.8 * uLight;
            // 바람에 쓸려 온 눈: 가장자리에 두텁고 안쪽은 결 따라 옅게
            float drift = texture2D(uNoise, vec2(vW.x * 0.034 + vW.z * 0.012, vW.z * 0.09)).r * 0.65 + texture2D(uNoise, vW.xz * 0.24).g * 0.35;
            float s = smoothstep(0.52, 0.66, drift + smoothstep(0.7, 1.02, r) * 0.5 - 0.09) * smoothstep(0.1, 0.6, uCover);
            col = mix(col, mix(vec3(0.62, 0.74, 0.92), vec3(0.93, 0.96, 1.0), smoothstep(0.5, 0.72, drift)) * (0.32 + 0.68 * uLight), s * 0.92);
            gl_FragColor = vec4(col, smoothstep(1.0, 0.93, r + (drift - 0.5) * 0.12));
            #include <colorspace_fragment>
            ${airGLSL('cameraPosition - vW', 'vW.y')}
          }`,
      });
      for (const k of ['uAirSun', 'uAirDir', 'uAirMist']) mat.uniforms[k] = env[k];
      const geo = new THREE.CircleGeometry(p.r, 48).rotateX(-Math.PI / 2), m = new THREE.Mesh(geo, mat), g = new THREE.Group();
      const sh = new THREE.Mesh(geo, new THREE.ShadowMaterial({ opacity: 0.26, color: 0x10284a, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
      sh.receiveShadow = true; sh.position.y = 0.01; m.renderOrder = 1; sh.renderOrder = 2;
      g.add(m, sh); g.position.set(p.x, p.h + 0.05, p.z); g.visible = false;
      scene.add(g);
      return { g, mat, p };
    });

    // 김: 웅덩이마다 천천히 부풀며 오르는 뭉치(늘 카메라를 본다)
    const n = 84, at = new Float32Array(n * 4), sd = new Float32Array(n * 4), R = rng(77), sum = SPRINGS.reduce((a, p) => a + p[2], 0);
    let i = 0;
    SPRINGS.forEach((p, k) => {
      const m = k === SPRINGS.length - 1 ? n - i : Math.round((p[2] / sum) * n);
      for (let j = 0; j < m; j++, i++) {
        const a = R() * 6.283, d = Math.sqrt(R()) * p[2] * 0.85;
        at.set([p[0] + Math.sin(a) * d, 0.05, p[1] + Math.cos(a) * d, 1.3 + p[2] * 0.12], i * 4);
        sd.set([R(), R(), R(), R()], i * 4);
      }
    });
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]);
    g.setAttribute('aAt', new THREE.InstancedBufferAttribute(at, 4)); g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(sd, 4));
    g.instanceCount = n;
    this.steamMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uTime: { value: 0 }, uCol: { value: new THREE.Color(1, 1, 1) }, uNoise: { value: noiseTexture() }, uK: { value: 1 } },
      vertexShader: `attribute vec4 aAt; attribute vec4 aSeed; uniform float uTime; varying vec2 vQ; varying vec3 vK;
        void main() {
          float t = fract(uTime * (0.055 + aSeed.x * 0.05) + aSeed.y), s = aAt.w * (0.5 + t * 1.5);
          vec3 p = aAt.xyz + vec3(sin(t * 4.0 + aSeed.z * 6.0) * 0.6 + t * 1.6, t * (3.2 + aSeed.w * 2.6), cos(t * 3.0 + aSeed.w * 6.0) * 0.6);
          vec4 mv = viewMatrix * vec4(p, 1.0);
          vQ = position.xy; vK = vec3(smoothstep(0.0, 0.18, t) * (1.0 - smoothstep(0.35, 1.0, t)) * smoothstep(1.5, 6.0, -mv.z), aSeed.z, t);
          mv.xy += position.xy * s * vec2(1.0, 0.85);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `uniform vec3 uCol; uniform sampler2D uNoise; uniform float uK; varying vec2 vQ; varying vec3 vK;
        void main() {
          float n = texture2D(uNoise, vQ * 0.09 + vK.y * 3.0 + vec2(0.0, -vK.z * 0.12)).r, a = smoothstep(1.0, 0.1, length(vQ) + (n - 0.5) * 1.1) * vK.x * 0.42 * uK;
          if (a < 0.01) discard;
          gl_FragColor = vec4(uCol, a);
          #include <colorspace_fragment>
        }`,
    });
    this.steam = new THREE.Mesh(g, this.steamMat);
    Object.assign(this.steam, { frustumCulled: false, visible: false, renderOrder: 3 });
    scene.add(this.steam);
  }

  update(dt, me, viewDist) {
    this.time += dt;
    const near = (x, z, r) => Math.hypot(me.x - x, me.z - z) < viewDist + r;
    for (const i of this.ice) { i.g.visible = near(i.p.x, i.p.z, i.p.r); i.mat.uniforms.uCover.value = this.world.wx.cover; }
    // 화톳불
    this.blaze.update(dt, me, Math.min(viewDist, 110));
    if ((this.puff -= dt) < 0) {
      this.puff = 0.11;
      for (const s of this.fires) if (Math.hypot(me.x - s.x, me.z - s.z) < 42) {
        const y = groundAt(s.x, s.z);
        if (Math.random() < 0.45) this.fx.sparks(s.x, y + 1.4, s.z, { color: '#ffb84a', n: 1, speed: 1.6, life: 1.2, size: 0.09, gravity: -1.2 });
      }
    }
    this.steam.visible = near(258, -962, 45);
    if (this.steam.visible) { this.steamMat.uniforms.uTime.value = this.time; this.steamMat.uniforms.uCol.value.copy(this.world.scene.fog.color).lerp(WHITE, 0.45); }
  }
}
const WHITE = new THREE.Color(1, 1, 1);

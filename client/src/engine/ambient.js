// 분위기 입자: 낮에는 바람에 흩날리는 꽃잎·나뭇잎, 밤에는 반딧불. 카메라 둘레 상자 안을 맴돈다(점 스프라이트 한 번에 그림).
import * as THREE from 'three';
import { biomeAt } from '@shared/world.js';

const COUNT = { low: 36, mid: 90, high: 150 };
// 생태별 입자 색 두 가지
const BIOME = {
  plains: ['#ffd9ea', '#ffffff'], pine: ['#eaf6d8', '#cfe8a8'], bamboo: ['#b9e58a', '#e4f7c0'], pass: ['#f2e2a6', '#fff4d0'],
  maple: ['#ff8a45', '#ffc24d'], marsh: ['#d7ecd8', '#b6d6c4'], ruins: ['#e6dcff', '#ffffff'], hill: ['#b6a2e8', '#8f86b8'],
  reed: ['#fffaf0', '#ffe9b8'],
  nether: ['#ff8a4a', '#a89a9c'], altar: ['#ffe9a0', '#ffffff'],
  north: ['#ffffff', '#dcecff'], snowfield: ['#ffffff', '#dcecff'], birch: ['#ffe08a', '#ffffff'], spring: ['#ffb070', '#ffffff'], cliff: ['#e4f2ff', '#bfe0ff'], peak: ['#ffffff', '#cfe4ff'], fortress: ['#ffffff', '#cfe0f4'],
  dusk: ['#ffd08a', '#ff9a6a'], passes: ['#ffd08a', '#ffb070'], mill: ['#fff6d0', '#dcd8ff'], ropewood: ['#c8a878', '#8f7f98'], sorghum: ['#ff7a5a', '#ffb27a'], sky: ['#ffe9b0', '#cfe0ff'],
  miri: ['#fff2c0', '#cfe0ff'], starfield: ['#ffe49a', '#ffffff'], fords: ['#b4fff0', '#cfe0ff'], dolmens: ['#e0d0ff', '#ffffff'], loom: ['#ffc4ec', '#fff0fa'], crows: ['#8a94d8', '#c4ccff'], nightend: ['#7a64d0', '#4a3a90'], night: ['#8f78e8', '#c8b8ff'],
  strand: ['#ffffff', '#e8f4ff'], salt: ['#ffffff', '#f4f0e4'], kite: ['#ffd9ea', '#ffffff'], goat: ['#ffffff', '#e4f2ff'], floe: ['#ffffff', '#bfe0ff'],
  gamgol: ['#ff9a4a', '#ffc86a'], sunhill: ['#ffe07a', '#fff2b0'], longshade: ['#ffb27a', '#d8a8c0'], isle: ['#fff0a8', '#ffc45a'],
  whale: ['#e8ecff', '#bcd0ff'], bells: ['#e8d8ff', '#ffe9b0'], glassy: ['#b8fff4', '#ffffff'], wish: ['#ffd9b0', '#ffd0ec'], dials: ['#ffe9a8', '#cfe0ff'],
  bloom: ['#ffc4dc', '#fff0f6'],        // 봄이 돌아온 흰뫼
  shoal: ['#ffffff', '#d8f0f4'], temple: ['#ffd9ea', '#fff4d8'], palace: ['#c8f6ff', '#8ae0ff'], forge: ['#ff9a3a', '#ffd06a'],
};

export class Ambient {
  constructor(scene, quality = 'mid') {
    this.scene = scene;
    this.colA = new THREE.Color(BIOME.plains[0]); this.colB = new THREE.Color(BIOME.plains[1]);
    this.tA = this.colA.clone(); this.tB = this.colB.clone();
    this.acc = 1;
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: {
        uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uScale: { value: 400 },
        uColA: { value: this.colA }, uColB: { value: this.colB }, uNight: { value: 0 }, uLight: { value: 1 }, uGone: { value: 0 },
      },
      vertexShader: `
        attribute vec4 aSeed;
        uniform float uTime; uniform vec3 uCam; uniform float uScale; uniform float uNight;
        varying vec4 vSeed; varying float vFade; varying float vFly;
        const vec3 BOX = vec3(46.0, 13.0, 46.0);
        void main() {
          vSeed = aSeed;
          // 밤에는 일부만 반딧불이 된다
          vFly = uNight * step(aSeed.w, 0.45);
          float fall = mix(0.55 + aSeed.w * 0.5, 0.0, uNight);
          vec3 vel = vec3(1.5 + aSeed.x * 0.9, -fall, 0.55 + aSeed.z * 0.5) * mix(1.0, 0.12, uNight);
          vec3 p = aSeed.xyz * BOX + vel * uTime;
          p.x += sin(uTime * (0.7 + aSeed.w) + aSeed.y * 40.0) * 0.9;
          p.y += sin(uTime * (0.9 + aSeed.x) + aSeed.z * 30.0) * mix(0.35, 0.8, uNight);
          p.z += cos(uTime * (0.6 + aSeed.z) + aSeed.x * 50.0) * 0.9;
          vec3 c = uCam + vec3(0.0, -1.5, 0.0);
          p = mod(p - c + BOX * 0.5, BOX) - BOX * 0.5;
          vec3 e = abs(p) / (BOX * 0.5);
          vFade = (1.0 - smoothstep(0.75, 1.0, max(e.x, e.z))) * (1.0 - smoothstep(0.7, 1.0, e.y));
          vFade *= mix(1.0, vFly, uNight);
          vec4 mv = viewMatrix * vec4(p + c, 1.0);
          gl_Position = projectionMatrix * mv;
          float size = mix(0.13 + aSeed.w * 0.09, 0.2, uNight);
          gl_PointSize = clamp(size * uScale / max(0.5, -mv.z), 1.0, 40.0);
        }`,
      fragmentShader: `
        uniform float uTime; uniform vec3 uColA; uniform vec3 uColB; uniform float uLight; uniform float uGone;
        varying vec4 vSeed; varying float vFade; varying float vFly;
        void main() {
          vec2 q = gl_PointCoord - 0.5;
          vec3 col; float a;
          if (vFly > 0.5) {
            // 반딧불: 깜박이는 둥근 빛
            float d = length(q) * 2.0;
            float blink = 0.35 + 0.65 * smoothstep(-0.2, 0.6, sin(uTime * (1.2 + vSeed.x * 1.6) + vSeed.z * 20.0));
            a = (smoothstep(1.0, 0.0, d) * 0.55 + smoothstep(0.38, 0.2, d)) * blink;
            col = vec3(0.92, 1.0, 0.5);
          } else {
            // 꽃잎: 빙글 돌며 납작해졌다 펴지는 타원
            float r = uTime * (1.5 + vSeed.x * 2.0) + vSeed.y * 30.0;
            float cs = cos(r), sn = sin(r);
            vec2 p = vec2(q.x * cs - q.y * sn, q.x * sn + q.y * cs);
            float flip = 0.3 + 0.7 * abs(sin(uTime * (2.0 + vSeed.z * 2.5) + vSeed.w * 20.0));
            float d = length(vec2(p.x / 0.46, p.y / (0.26 * flip)));
            a = 1.0 - smoothstep(0.82, 1.0, d);
            col = mix(uColA, uColB, step(0.5, vSeed.y)) * (0.86 + 0.14 * flip) * uLight;
          }
          a *= vFade * (1.0 - uGone);
          if (a < 0.02) discard;
          gl_FragColor = vec4(col, a);
          #include <colorspace_fragment>
        }`,
    });
    this.setQuality(quality);
  }
  setQuality(q) {
    const n = COUNT[q] || COUNT.mid;
    if (this.n === n) return;
    this.n = n;
    if (this.points) { this.scene.remove(this.points); this.points.geometry.dispose(); }
    const seed = new Float32Array(n * 4), pos = new Float32Array(n * 3);
    for (let i = 0; i < n * 4; i++) seed[i] = Math.random();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 3;
    this.scene.add(this.points);
  }
  // night: 0 낮 … 1 밤, gone: 비·눈·안개에 가려지는 정도
  update(dt, camera, night, viewH, gone = 0) {
    this.mat.uniforms.uGone.value = gone;
    this.points.visible = gone < 0.98;
    const u = this.mat.uniforms;
    u.uTime.value += dt;
    u.uCam.value.copy(camera.position);
    u.uNight.value = night > 0.55 ? Math.min(1, (night - 0.55) * 4) : 0;
    u.uLight.value = 1 - night * 0.45;
    u.uScale.value = viewH / (2 * Math.tan((camera.fov * Math.PI) / 360));
    this.acc += dt;
    if (this.acc > 0.6) {
      this.acc = 0;
      const at = biomeAt(camera.position.x, camera.position.z).biome, b = this.bloom && at !== 'fortress' ? BIOME.bloom : BIOME[at] || BIOME.plains;
      this.tA.set(b[0]); this.tB.set(b[1]);
    }
    const k = Math.min(1, dt * 0.8);
    this.colA.lerp(this.tA, k); this.colB.lerp(this.tB, k);
  }
}

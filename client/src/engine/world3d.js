// 렌더러, 하늘, 조명, 낮밤 주기, 품질 설정.
import * as THREE from 'three';
import { shading, wind, env, AIR_PARS } from '../models/util.js';
import { noiseTexture } from './noisetex.js';
import { Post } from './post.js';
import { Lamps } from './lamps.js';
import { aimTown } from './terrain.js';
import { STARS } from '@shared/stars.js';

// post: 빛 번짐 단계(0 이면 후처리 없이 바로 그린다), cloud: 땅에 드리우는 구름 그림자
const QUALITY = {
  low: { dpr: 1, shadows: false, shadowSize: 0, fogFar: 135, post: 0, cloud: 0 },
  mid: { dpr: 1.5, shadows: true, shadowSize: 1024, fogFar: 185, post: 3, cloud: 0.4 },
  high: { dpr: 2, shadows: true, shadowSize: 2048, fogFar: 250, post: 4, cloud: 0.4 },
};
// 설정 값('auto' 포함) → 실제 품질 이름
export function pickQuality(q) {
  if (QUALITY[q]) return q;
  const small = Math.min(window.innerWidth, window.innerHeight) < 500;
  return (navigator.hardwareConcurrency || 4) <= 4 && small ? 'low' : 'mid';
}

// 하루 색 변화 (t: 0 자정, 0.5 정오)
const KEYS = [
  { t: 0.0, top: '#0c1a4a', hor: '#3f5da6', sun: '#a9c2ff', sunI: 1.05, hemi: 1.12, hemiSky: '#8ba2f2', hemiGnd: '#333e70', cl: '#5a74b8', cs: '#22356f' },
  { t: 0.2, top: '#14245a', hor: '#5069b0', sun: '#a9c2ff', sunI: 1.0, hemi: 1.12, hemiSky: '#8aa2ff', hemiGnd: '#323e78', cl: '#6880c0', cs: '#2a3c78' },
  { t: 0.26, top: '#5d8fe0', hor: '#ffc7a0', sun: '#ffb27c', sunI: 1.45, hemi: 1.15, hemiSky: '#ffd6cc', hemiGnd: '#7a6684', cl: '#fff0de', cs: '#e0a8b4' },
  { t: 0.34, top: '#3f93ea', hor: '#d2ecff', sun: '#fff0d4', sunI: 1.95, hemi: 1.4, hemiSky: '#dfe8ff', hemiGnd: '#9c94a0', cl: '#ffffff', cs: '#c2d6f6' },
  { t: 0.5, top: '#2b80e4', hor: '#c8e8ff', sun: '#fff4de', sunI: 2.1, hemi: 1.45, hemiSky: '#dbe6ff', hemiGnd: '#9c9498', cl: '#ffffff', cs: '#bcd2f6' },
  { t: 0.66, top: '#3a8ae2', hor: '#dcecf6', sun: '#ffeccc', sunI: 1.95, hemi: 1.4, hemiSky: '#e0e8ff', hemiGnd: '#9c929a', cl: '#fffaf0', cs: '#c6d2ec' },
  { t: 0.74, top: '#5a64c0', hor: '#ffae78', sun: '#ffb084', sunI: 1.42, hemi: 1.2, hemiSky: '#dcc0de', hemiGnd: '#6e5a80', cl: '#ffdcae', cs: '#c884a4' },
  { t: 0.8, top: '#25307a', hor: '#8064a8', sun: '#a8b4ff', sunI: 0.95, hemi: 1.1, hemiSky: '#9a9cf4', hemiGnd: '#38386e', cl: '#9a80c0', cs: '#46407e' },
  { t: 1.0, top: '#0c1a4a', hor: '#3f5da6', sun: '#a9c2ff', sunI: 1.05, hemi: 1.12, hemiSky: '#8ba2f2', hemiGnd: '#333e70', cl: '#5a74b8', cs: '#22356f' },
];
// 땅의 기운에 따라 덧입히는 하늘빛. 저승 어귀는 재 낀 노을, 산군의 제단은 보랏빛 황혼
const MOODS = {
  nether: { top: '#54405e', hor: '#d08e78', sun: '#ffb692', cl: '#e0ab9a', cs: '#7e5c76', k: 0.78 },
  altar: { top: '#40398a', hor: '#f2aaae', sun: '#ffdcc4', cl: '#ffd3c6', cs: '#a07eb4', k: 0.72 },
  // 바람벌: 높고 맑은 하늘에 금빛이 번진다
  reed: { top: '#4f8bd2', hor: '#f4dcb2', sun: '#ffe4b0', cl: '#fff6e4', cs: '#d6bdb8', k: 0.6 },
  // 흰뫼: 차고 맑은 하늘. 벼랑과 꼭대기는 더 짙고, 더운샘 골은 조금 따스하다
  north: { top: '#5f96d2', hor: '#dbe8f4', sun: '#fff1dc', cl: '#ffffff', cs: '#b9c8de', k: 0.62 },
  spring: { top: '#7d9ec8', hor: '#f0e2d6', sun: '#ffe6c0', cl: '#fff6ec', cs: '#c4b8c8', k: 0.6 },
  cliff: { top: '#3f6fb4', hor: '#bcd4ec', sun: '#eef4ff', cl: '#eef6ff', cs: '#8fa6c8', k: 0.7 },
  peak: { top: '#2f5ca8', hor: '#c4d8f0', sun: '#f4f6ff', cl: '#f4f8ff', cs: '#93a8cc', k: 0.72 },
  // 던전: 시각이 멈춰 있고(day) 안개와 물빛도 따로다. water: [얕은 곳, 중간, 깊은 곳], fog: [시작, 끝]
  temple: { top: '#5f86b4', hor: '#e6e2cc', sun: '#ffe2b0', cl: '#ffffff', cs: '#c4ccd8', k: 0.9, day: 0.31, fog: [34, 118], water: ['#f4f2e6', '#e2e6e2', '#cdd6da'] },
  palace: { top: '#0a3f78', hor: '#2f9fb8', sun: '#c4f6ff', cl: '#5ac0d0', cs: '#1f6a90', k: 1, day: 0.45, fog: [20, 92], water: ['#4ad0c8', '#1f86a8', '#0e4a7c'], hemi: '#a8e8ff' },
  fortress: { top: '#3c5478', hor: '#b4c8dc', sun: '#dfeaff', cl: '#c4d2e4', cs: '#66788f', k: 0.94, day: 0.34, fog: [26, 104], water: ['#dcecf6', '#a9c4da', '#7f9dba'], hemi: '#cfe0f4' },
  // 모래톱: 먼바다의 흐린 아침. 산만 한 거북이 끝까지 보이도록 안개는 멀리서 시작한다
  shoal: { top: '#4f86ae', hor: '#dfe6dc', sun: '#ffe9c8', cl: '#f6f8f4', cs: '#a9bcc8', k: 0.88, day: 0.33, fog: [62, 210], water: ['#8fd6cc', '#3f9fb0', '#1f6486'], hemi: '#d8ecf0' },
  forge: { top: '#1c1220', hor: '#a03c1e', sun: '#ffb47a', cl: '#b05030', cs: '#3a1c24', k: 1, day: 0.38, fog: [30, 112], water: ['#fff0a0', '#ff8a24', '#e0400e'], hemi: '#ffc0a0', lava: 1 },
  // 해거름: 해가 저물다 말고 멈췄다. 골마다 노을의 빛깔이 다르다
  dusk: { top: '#5560b8', hor: '#ffab78', sun: '#ffb27c', cl: '#ffd6a8', cs: '#c07c9c', k: 0.7 },
  passes: { top: '#4c56a8', hor: '#ff9a66', sun: '#ffa870', cl: '#ffc894', cs: '#ae6a8c', k: 0.75 },
  mill: { top: '#39438e', hor: '#c99ab8', sun: '#e6c8e0', cl: '#d8bcd6', cs: '#7a6a9c', k: 0.8, hemi: '#b4b4ea' },
  ropewood: { top: '#40375f', hor: '#b4705e', sun: '#e89a78', cl: '#b8868a', cs: '#5c4664', k: 0.85 },
  sorghum: { top: '#57306c', hor: '#ff6a44', sun: '#ff8c5c', cl: '#ff9a78', cs: '#96405c', k: 0.85 },
  // 하늘 마루: 해와 달이 함께 뜬 구름 위
  sky: { top: '#2c3a86', hor: '#ffb488', sun: '#ffc89a', cl: '#ffdcbc', cs: '#b47ea4', k: 0.95, day: 0.742, fog: [58, 190], water: ['#fff0e0', '#f2cdc4', '#c8a4c4'], hemi: '#e4cfe8', twin: 1 },
  // 미리내: 해가 뜨지 않는 별빛의 땅. 하늘을 가로지르는 은하와 구멍은 하늘 셰이더(uStar)가 그린다
  miri: { top: '#1b1c66', hor: '#7468d0', sun: '#d4d8ff', cl: '#8a84dc', cs: '#3a3488', k: 0.9, hemi: '#b4b0ff', star: 1 },
  starfield: { top: '#1a2070', hor: '#8c78dc', sun: '#ffeed0', cl: '#a694e6', cs: '#423c96', k: 0.92, hemi: '#c0b8ff', star: 1 },
  fords: { top: '#142a6c', hor: '#4c98d4', sun: '#cfeaff', cl: '#74a8e0', cs: '#2a4a94', k: 0.92, hemi: '#a8ccff', star: 1 },
  dolmens: { top: '#221a62', hor: '#9a76d0', sun: '#e6dcff', cl: '#a48ad8', cs: '#46367e', k: 0.92, hemi: '#c0acf4', star: 1 },
  loom: { top: '#2e1c66', hor: '#c884c8', sun: '#ffe0f0', cl: '#e0a0d4', cs: '#6a4090', k: 0.92, hemi: '#dcb8f0', star: 1 },
  crows: { top: '#141640', hor: '#5c5ea0', sun: '#b8c4ec', cl: '#5a5c98', cs: '#24244e', k: 0.95, hemi: '#8c94d0', star: 1 },
  nightend: { top: '#08061c', hor: '#3c2c66', sun: '#a096dc', cl: '#2c2450', cs: '#100c26', k: 0.97, fog: [30, 124], hemi: '#7c70b8', star: 1 },
  // 밤의 뱃속: 별빛이 닿지 않는다
  night: { top: '#05030c', hor: '#1c1430', sun: '#f2e6ea', cl: '#1c1430', cs: '#0a0714', k: 1, day: 0.08, fog: [20, 92], water: ['#3a2a58', '#1c1336', '#0c081a'], hemi: '#a89cb4', star: 1, dim: 1 },
  // 해와 달이 다시 도는 해거름
  dawned: { top: '#4a8ad8', hor: '#ffe6c4', sun: '#fff0cc', cl: '#ffffff', cs: '#d8c8d8', k: 0.55 },
};
const HEARTH = new THREE.Color('#ffca8e'), STAR_GND = new THREE.Color('#6a62a8');
// 북두칠성이 걸리는 자리: 북쪽 하늘의 한 점에 접하는 판에 모양을 펼친다
const DIP_C = new THREE.Vector3(-0.4199, 0.4099, -0.8098).normalize(), DIP_R = new THREE.Vector3().crossVectors(DIP_C, new THREE.Vector3(0, 1, 0)).normalize(), DIP_U = new THREE.Vector3().crossVectors(DIP_R, DIP_C);
const DIP = STARS.map((s) => { const v = DIP_C.clone().addScaledVector(DIP_R, (s.at[0] - 0.15) * 0.2).addScaledVector(DIP_U, (s.at[1] - 0.34) * 0.2).normalize(); return new THREE.Vector4(v.x, v.y, v.z, 0); });
MOODS.snowfield = MOODS.birch = MOODS.north;
for (const m of new Set(Object.values(MOODS))) { for (const f of ['top', 'hor', 'sun', 'cl', 'cs', 'hemi']) if (m[f]) m[f] = new THREE.Color(m[f]); if (m.water) m.water = m.water.map((c) => new THREE.Color(c)); }
for (const k of KEYS) for (const f of ['top', 'hor', 'sun', 'hemiSky', 'hemiGnd', 'cl', 'cs']) k[f] = new THREE.Color(k[f]);

const smooth = (v) => { const t = Math.max(0, Math.min(1, (v - 0.4) / 0.6)); return t * t * (3 - 2 * t); };

export class World3D {
  // quality: 처음 품질. 후처리를 쓰는 품질이면 장면을 다중표본 버퍼에 그리므로 화면 쪽 계단 줄이기는 끈다
  constructor(canvas, quality = 'mid') {
    this.canvas = canvas;
    this.canvasAA = quality === 'low';
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: this.canvasAA, powerPreference: 'high-performance', alpha: false, stencil: false });
    this.post = new Post(this.renderer);
    this.scale = 1;            // 해상도 배율(자동 품질이 먼저 낮춰 보는 값)
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.3, 900);
    this.scene.fog = new THREE.Fog(0xc9e6fb, 60, 185);
    this.quality = 'mid';
    this.q = QUALITY.mid;
    this.time = 0;
    this.night = 0;            // 0 낮 … 1 밤
    this.cozy = 0;             // 0 바깥 … 1 방 안
    this.twin = 0;             // 해와 달이 함께 떠 있는 정도(해거름)
    this.aurora = 0;           // 북녘빛의 세기(북쪽 땅에서만)
    this.star = 0;             // 미리내의 별하늘
    this.gloomK = 0;           // 불이 모두 꺼진 어둠(nightfight.js)
    this.hole = 0;             // 하늘에 난 구멍
    this.dip = new Array(7).fill(0);      // 되찾은 별(북두칠성)이 켜진 정도
    this.lamps = [];           // 밤에 밝아지는 재질들
    this.lights = new Lamps(this.scene);
    this.waterMat = null;
    this.wx = { rain: 0, snow: 0, fog: 0, wet: 0, cover: 0, flash: 0 };      // 날씨(engine/weather.js 가 매 프레임 갱신)

    this.hemi = new THREE.HemisphereLight(0xe4ecff, 0xa69a92, 1.55);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff3e0, 1.9);
    this.sun.castShadow = true;
    const sc = this.sun.shadow.camera;
    sc.left = -34; sc.right = 34; sc.top = 34; sc.bottom = -34; sc.near = 1; sc.far = 160;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.06;
    this.scene.add(this.sun, this.sun.target);
    this.sunDir = new THREE.Vector3(0.4, 0.8, 0.3).normalize();

    this._buildSky();
    this.setQuality(quality);
    this.resize();
  }

  _buildSky() {
    const geo = new THREE.SphereGeometry(700, 32, 16);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uFog: { value: this.scene.fog.color },
        uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uNight: { value: 0 },
        uCloudLit: { value: new THREE.Color() }, uCloudShade: { value: new THREE.Color() },
        uTime: { value: 0 }, uNoise: { value: noiseTexture() }, uOver: { value: 0 }, uAur: { value: 0 }, uMoon: { value: new THREE.Vector4(0.62, 0.36, -0.7, 0).normalize() }, uStar: { value: 0 }, uBig: { value: 0 }, uHole: { value: 0 }, uDip: { value: DIP.map((v) => v.clone()) }, uDipR: { value: DIP_R }, uDipU: { value: DIP_U }, uAirSun: env.uAirSun, uAirDir: env.uAirDir, uAirMist: env.uAirMist,
      },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform vec3 uTop; uniform vec3 uHor; uniform vec3 uFog; uniform vec3 uSunDir; uniform vec3 uSunCol; uniform float uNight;
        uniform vec3 uCloudLit; uniform vec3 uCloudShade; uniform float uTime; uniform sampler2D uNoise; uniform float uOver; uniform float uAur; uniform vec4 uMoon; uniform float uStar; uniform float uBig; uniform float uHole; uniform vec4 uDip[7]; uniform vec3 uDipR; uniform vec3 uDipU;${AIR_PARS}
        varying vec3 vDir;
        float hash(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
        // 별: 하늘을 칸으로 나눠 몇 칸에만 하나씩, 칸마다 크기·색·깜박임이 다르다
        float stars(vec3 d, float n, float rare, out vec3 tint) {
          vec3 q = d * n, g = floor(q), o = vec3(hash(g + 1.7), hash(g + 5.1), hash(g + 9.3)) * 0.6 + 0.2;
          float on = step(rare, hash(g)), r = length(q - g - o), tw = 0.6 + 0.4 * sin(uTime * (1.2 + 3.0 * hash(g + 7.0)) + hash(g + 3.0) * 6.28);
          tint = mix(vec3(0.72, 0.84, 1.0), vec3(1.0, 0.9, 0.74), step(0.7, hash(g + 2.2)));
          return on * tw * (smoothstep(0.24, 0.04, r) + 0.22 * smoothstep(0.5, 0.0, r));
        }
        // 미리내의 하늘: 북쪽을 가로지르는 은하, 별이 새어 나가는 구멍, 되찾은 북두칠성, 별똥
        float seg(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, e = b - a; return length(q - e * clamp(dot(q, e) / dot(e, e), 0.0, 1.0)); }
        vec3 miri(vec3 col, vec3 d) {
          float h = d.y, up = smoothstep(0.0, 0.2, h);
          vec3 gn = vec3(0.0800, 0.7998, 0.5949), gt = vec3(0.9911, 0.0000, -0.1333);
          // along 은 한 바퀴를 1 로 센 자리. 무늬가 한 바퀴에 꼭 맞게 되풀이되어 이은 자국이 없고, 끊기는 곳도 은하가 없는 땅 아래쪽이다
          float gd = dot(d, gn), along = atan(dot(d, gt), -dot(d, cross(gt, gn))) / 6.2831853 - 0.25;
          float n1 = texture2D(uNoise, vec2(along * 3.0, gd * 0.72) + 0.13).r, n2 = texture2D(uNoise, vec2(along * 8.0, gd * 2.07) + 0.4).g;
          #ifdef LITE
          float n3 = n2, lane = 0.0;
          #else
          float n3 = texture2D(uNoise, vec2(along * 19.0, gd * 5.04) + 0.7).a, lane = smoothstep(0.46, 0.62, texture2D(uNoise, vec2(along * 6.0 + 0.3, gd * 2.4 + 0.2)).r) * exp(-pow((gd + 0.02) * 8.0, 2.0));
          #endif
          float cl = n1 * 0.5 + n2 * 0.32 + n3 * 0.18, w = exp(-pow(gd * 2.7, 2.0)), core = exp(-pow(gd * 7.0, 2.0));
          vec3 g = vec3(0.10, 0.14, 0.62) * w * smoothstep(0.2, 0.72, cl) + vec3(0.52, 0.2, 0.62) * w * w * smoothstep(0.42, 0.74, cl) * 0.9 + vec3(1.0, 0.8, 0.66) * core * smoothstep(0.36, 0.78, cl) * 0.95;
          col += g * (1.0 - lane * 0.75) * up * 0.85;
          vec3 t1, t2; float a1 = stars(d, 118.0, 1.0 - 0.02 - 0.12 * w, t1), a2 = stars(d, 52.0, 0.972, t2);
          col += (t1 * a1 * 0.8 + t2 * a2 * 1.5) * up;
          // 별똥: 차례로 하나씩 하늘을 긋는다
          for (int i = 0; i < 2; i++) {
            float k = uTime * 0.31 + float(i) * 0.5, id = floor(k) + float(i) * 17.0, f = fract(k) * 3.2; if (f > 1.0) continue;
            vec3 s0 = normalize(vec3(fract(id * 0.754) * 2.2 - 1.1, 0.45 + 0.4 * fract(id * 0.311), fract(id * 0.547) * 1.6 - 1.2)), sv = normalize(vec3(fract(id * 0.913) - 0.5, -0.55, 0.2));
            vec3 hd = normalize(s0 + sv * f * 0.62), tl = normalize(s0 + sv * max(0.0, f - 0.28) * 0.62), e = hd - tl; float q = clamp(dot(d - tl, e) / max(dot(e, e), 1e-5), 0.0, 1.0), r = length(d - tl - e * q);
            col += vec3(0.86, 0.92, 1.0) * smoothstep(0.0042, 0.0, r) * q * q * sin(f * 3.14) * 1.8;
          }
          // 하늘에 난 구멍: 별빛이 가장자리로 흘러 아래로 쏟아진다
          vec3 H = vec3(0.3609, 0.4211, -0.8321);
          if (uHole > 0.01 && dot(d, H) > 0.6) {
            vec3 rt = vec3(0.9174, 0.0000, 0.3979), u2 = cross(rt, H); vec2 q = vec2(dot(d, rt), dot(d, u2)) / 0.135; float r = length(q);
            float n = texture2D(uNoise, q * 0.21 + vec2(uTime * 0.006, uTime * 0.004)).r - 0.5, rr = r + n * 0.7;
            float fall = smoothstep(0.42, 0.8, texture2D(uNoise, vec2(q.x * 0.42 + n * 0.12, q.y * 0.045 + uTime * 0.035)).g) * smoothstep(0.95 + max(0.0, -q.y) * 0.1, 0.0, abs(q.x)) * smoothstep(-0.5, -1.0, q.y);
            col += vec3(1.0, 0.86, 0.6) * fall * 0.62 * uHole * smoothstep(-0.02, 0.1, h);
            col = mix(col, vec3(0.0015, 0.0008, 0.008), smoothstep(1.08, 0.92, rr) * uHole);
            col += (vec3(1.0, 0.8, 0.5) * exp(-abs(rr - 1.0) * 16.0) * 1.1 + vec3(0.6, 0.34, 0.95) * exp(-max(rr - 1.0, 0.0) * 3.2) * step(1.0, rr) * 0.34) * uHole;
          }
          // 북두칠성: 되찾은 별은 금빛으로 켜지고, 아직 못 찾은 자리는 희미한 테두리뿐이다
          if (dot(d, vec3(-0.4199, 0.4099, -0.8098)) > 0.9) {
            vec2 q = vec2(dot(d, uDipR), dot(d, uDipU));
            for (int i = 0; i < 7; i++) {
              vec4 s = uDip[i]; vec2 at = vec2(dot(s.xyz, uDipR), dot(s.xyz, uDipU)), e = q - at; float r = length(e), tw = 0.86 + 0.14 * sin(uTime * 2.1 + float(i) * 1.9);
              vec4 nx = uDip[i == 6 ? 3 : i + 1]; if (i == 6) nx = uDip[0]; vec4 s2 = i == 6 ? uDip[3] : s;
              vec2 b = vec2(dot(nx.xyz, uDipR), dot(nx.xyz, uDipU)), a = vec2(dot(s2.xyz, uDipR), dot(s2.xyz, uDipU));
              float ln = smoothstep(0.0016, 0.0004, seg(q, a, b)) * smoothstep(0.012, 0.02, length(q - a)) * smoothstep(0.012, 0.02, length(q - b));
              col += mix(vec3(0.3, 0.36, 0.7) * 0.35, vec3(0.85, 0.82, 1.0) * 0.6, s2.w * nx.w) * ln;
              col += vec3(0.5, 0.6, 1.0) * smoothstep(0.0022, 0.0, abs(r - 0.0085)) * 0.45 * (1.0 - s.w);
              col += vec3(1.0, 0.9, 0.62) * s.w * tw * (smoothstep(0.0075, 0.003, r) * 1.6 + exp(-r * 95.0) * 0.7 + (exp(-abs(e.x) * 1100.0) * exp(-abs(e.y) * 70.0) + exp(-abs(e.y) * 1100.0) * exp(-abs(e.x) * 70.0)) * 0.9);
            }
          }
          return col;
        }
        void main(){
          vec3 d = normalize(vDir);
          float h = d.y;
          vec3 sd = normalize(uSunDir);
          float s = max(dot(d, sd), 0.0);
          // 지평선은 밝고 뿌옇게, 위로 갈수록 짙게
          vec3 col = mix(uHor, uTop, pow(smoothstep(-0.03, 0.62, h), 0.72));
          col = mix(col, col * vec3(0.8, 0.86, 0.96), smoothstep(0.5, 1.0, h));
          // 해 둘레의 온기: 지평선을 따라 넓게 퍼진다
          float low = 1.0 - smoothstep(0.1, 0.55, sd.y);
          col += uSunCol * (pow(s, 22.0) * 0.26 + pow(s, 4.0) * 0.1 + pow(s, 2.0) * low * exp(-abs(h) * 5.0) * 0.32);
          // 새해 해돋이(잔치): 붉고 큰 해. 둘레의 하늘을 물들이고 구름이 비켜 준다
          float sb = uBig * (1.0 - uMoon.w), aside = max(sb * smoothstep(0.9, 0.985, s), uBig * uMoon.w * smoothstep(0.9, 0.98, dot(d, uMoon.xyz)));
          col = mix(col, mix(vec3(1.0, 0.5, 0.26), vec3(1.0, 0.74, 0.46), smoothstep(0.0, 0.3, h)), sb * pow(s, 5.0) * (1.0 - smoothstep(0.1, 0.6, h)) * 0.72);
          float open = 1.0;             // 구름·산에 가려지지 않은 하늘(빛줄기의 재료)
          // 별과 은하수
          if (uNight > 0.02 && h > 0.0 && uOver < 0.9 && uStar < 0.99) {
            vec3 t1, t2; float up = smoothstep(0.02, 0.3, h) * uNight * (1.0 - uOver) * (1.0 - uStar);
            float a1 = stars(d, 74.0, 0.955, t1), a2 = stars(d, 40.0, 0.984, t2);
            vec3 ax = normalize(vec3(0.55, 0.42, -0.72));
            float mw = exp(-pow(dot(d, ax) * 3.4, 2.0));
            float dust = texture2D(uNoise, d.xz * 0.9 + d.y * 0.4).r * 0.6 + texture2D(uNoise, d.zx * 2.3 - d.y).a * 0.4;
            col += (vec3(0.26, 0.34, 0.72) * mw * smoothstep(0.28, 0.8, dust) * 0.34 + vec3(0.5, 0.3, 0.6) * mw * smoothstep(0.55, 0.9, dust) * 0.16) * up;
            col += (t1 * a1 * (0.55 + mw * 0.6) + t2 * a2 * 1.3) * up;
          }
          if (uStar > 0.01) col = mix(col, miri(col, d), uStar * (1.0 - uOver));
          // 북녘빛: 북쪽 하늘에 드리워 일렁이는 빛의 휘장 세 폭. 아래는 또렷하고 위로 옅어진다
          if (uAur > 0.01 && h > 0.03) {
            vec2 q = d.xz / (h + 0.3);
            for (int i = 0; i < 3; i++) {
              float fi = float(i), wv = texture2D(uNoise, vec2(q.x * 0.07 + fi * 0.37 + uTime * 0.0012, fi * 0.23 + uTime * 0.0008)).r;
              float y = q.y + 1.0 + fi * 0.7 - (wv - 0.5) * 4.2;
              float ray = 0.35 + 0.95 * texture2D(uNoise, vec2(q.x * 0.7 + wv * 3.0 + uTime * 0.003, fi * 0.41 + 0.2)).g;
              float b = smoothstep(-0.04, 0.07, y) * exp(-max(y, 0.0) * 2.3) * ray * smoothstep(0.03, 0.16, h);
              col += mix(vec3(0.16, 0.95, 0.55), vec3(0.5, 0.3, 1.0), smoothstep(0.05, 0.75, y)) * b * uAur * (0.78 - fi * 0.16);
            }
          }
          // 해(낮) · 달(밤): 또렷한 원반 + 빛무리
          float rad = mix(mix(0.9992, 0.9962, max(uMoon.w, uBig)), 0.9976, uNight);
          float disc = smoothstep(rad, rad + 0.00026, s);
          vec3 discCol = mix(vec3(1.0, 0.97, 0.86) + uSunCol * 0.4, vec3(0.93, 0.96, 1.0), uNight);
          discCol *= 1.0 - uNight * 0.2 * smoothstep(0.42, 0.62, texture2D(uNoise, d.xy * 5.0).r);
          discCol = mix(discCol, mix(vec3(1.0, 0.26, 0.08), vec3(1.0, 0.5, 0.16), smoothstep(-0.07, 0.08, d.y - sd.y)), sb);
          float halo = smoothstep(rad - mix(0.02, 0.05, uNight), rad, s);
          col += uSunCol * (halo * halo * mix(0.45, 0.5, uNight) + pow(s, 90.0) * 0.3) * (1.0 - disc) * (1.0 - uOver * 0.85);
          col = mix(col, discCol, disc * (1.0 - smoothstep(0.3, 0.8, uOver)));
          // 해거름의 달: 저무는 해의 맞은편에 함께 떠 있다. 가까이 보면 떡방아를 찧는 토끼
          if (uMoon.w > 0.01) {
            float m = dot(d, uMoon.xyz), mr = 0.9957;
            col += vec3(0.62, 0.7, 1.0) * (pow(max(m, 0.0), 40.0) * 0.16 + smoothstep(mr - 0.03, mr, m) * (1.0 - step(mr, m)) * 0.3) * uMoon.w * (1.0 - uOver * 0.85);
            if (m > mr) {
              vec3 rt = normalize(cross(uMoon.xyz, vec3(0.0, 1.0, 0.0))), up2 = cross(rt, uMoon.xyz);
              vec2 q = vec2(dot(d, rt), dot(d, up2)) / 0.0927;
              #define ELL(c, r) length((q - c) / r)
              float rb = min(min(min(ELL(vec2(0.2, -0.2), vec2(0.27, 0.32)), ELL(vec2(0.02, 0.2), vec2(0.19, 0.17))), min(ELL(vec2(0.1, 0.47), vec2(0.07, 0.24)), ELL(vec2(-0.08, 0.46), vec2(0.07, 0.22)))), min(ELL(vec2(-0.5, -0.42), vec2(0.2, 0.17)), ELL(vec2(-0.27, 0.0), vec2(0.27, 0.055))));
              rb = min(rb, ELL(vec2(-0.5, -0.08), vec2(0.06, 0.24)));
              vec3 mc = mix(vec3(1.0, 0.97, 0.86), vec3(0.78, 0.8, 0.92), 1.0 - smoothstep(0.9, 1.06, rb));
              mc *= 0.92 + 0.08 * smoothstep(0.3, 0.7, texture2D(uNoise, q * 0.3).r);
              col = mix(col, mc, smoothstep(mr, mr + 0.0003, m) * uMoon.w * (1.0 - smoothstep(0.3, 0.8, uOver)));
            }
          }

          float az = atan(d.x, d.z) / 6.2831853 + 0.5;
          // 높이 뜬 구름(납작한 판에 투영): 큰 덩이를 잔 덩이로 깎고, 해를 향한 가장자리는 밝게
          if (h > 0.035) {      // 그 아래는 구름이 0 이다
            vec2 uv = d.xz / (h + 0.24);
            vec2 w = vec2(uTime * 0.0035, uTime * 0.0012);
            vec2 ls = normalize(sd.xz + vec2(0.0001)) * 0.06;
            float big = texture2D(uNoise, uv * 0.075 + w).r;
            float dn = big * 0.62 + texture2D(uNoise, uv * 0.24 + w * 1.8).g * 0.26 + texture2D(uNoise, uv * 0.7 + w * 2.6).g * 0.14;
            #ifdef LITE
            float dc = dn;
            #else
            float dc = texture2D(uNoise, (uv - ls) * 0.075 + w).r * 0.62 + texture2D(uNoise, (uv - ls) * 0.24 + w * 1.8).g * 0.26 + 0.07;
            #endif
            float cover = mix(0.6 + 0.1 * uAur + 0.12 * uStar, 0.3, uOver);          // 궂은 날은 하늘을 덮고, 북녘빛이 드리운 밤에는 걷힌다
            float a = smoothstep(cover, cover + mix(0.045, 0.2, uOver), dn) * smoothstep(0.04, 0.24, h) * (1.0 - aside);
            float shade = smoothstep(cover + 0.03, cover + mix(0.15, 0.34, uOver), dc);
            vec3 cc = mix(uCloudLit, uCloudShade, shade * 0.8);
            float rimC = a * (1.0 - smoothstep(cover + 0.05, cover + 0.1, dn));
            cc += uSunCol * (pow(s, 6.0) * 0.3 + rimC * (0.12 + pow(s, 3.0) * 0.4)) * (1.0 - uOver * 0.8);
            // 깃털구름: 더 높은 곳에 얇게
            #ifndef LITE
            float ci = smoothstep(0.5, 0.95, texture2D(uNoise, uv * vec2(0.05, 0.2) + w * 0.5 + 0.31).a) * smoothstep(0.12, 0.4, h) * (1.0 - aside);
            col = mix(col, mix(uCloudLit, col, 0.35), ci * 0.4);
            #endif
            col = mix(col, cc, a * 0.95);
            open *= 1.0 - a * 0.7;
          }
          // 지평선의 뭉게구름(낮은 띠에만 있으니 그 밖에서는 건너뛴다)
          if (h > -0.02 && h < 0.23) {
            float present = (1.0 - uOver * 0.7) * smoothstep(0.38, 0.62, texture2D(uNoise, vec2(az * 2.0 + uTime * 0.0004, 0.41)).a);
            vec2 q = vec2(az * 4.0 + uTime * 0.0006, h * 1.5 + 0.2);
            float n = texture2D(uNoise, q).g * 0.62 + texture2D(uNoise, q * vec2(3.0, 2.6) + 0.37).g * 0.38;
            float dn = n * (0.4 + 0.6 * present) + present * 0.26 - h * 3.3 - 0.06;
            float a = smoothstep(0.5, 0.518, dn) * smoothstep(-0.02, 0.02, h) * (1.0 - aside);
            vec2 q2 = q + vec2(0.0, 0.035);
            float n2 = texture2D(uNoise, q2).g * 0.62 + texture2D(uNoise, q2 * vec2(3.0, 2.6) + 0.37).g * 0.38;
            float dn2 = n2 * (0.4 + 0.6 * present) + present * 0.26 - (h + 0.023) * 3.3 - 0.06;
            float shade = smoothstep(0.5, 0.56, dn2) * smoothstep(0.28, 0.0, h);
            vec3 cc = mix(uCloudLit, uCloudShade, shade * 0.75);
            cc += uSunCol * pow(s, 5.0) * (1.0 - shade) * 0.3;
            cc = mix(cc, uHor, smoothstep(0.09, -0.01, h) * 0.8);
            col = mix(col, cc, a);
            open *= 1.0 - a * 0.8;
          }
          // 먼 산줄기 세 겹: 뾰족한 바위 봉우리 → 이어진 산등 → 낮은 언덕. 해를 받는 비탈과 그늘진 비탈이 나뉘고 발치는 안개에 잠긴다
          if (h < 0.2) {
            vec2 tg = vec2(d.z, -d.x);
            float side = -dot(normalize(sd.xz + vec2(0.0001)), normalize(tg + vec2(0.0001))), da = dFdx(az);
            da = abs(da) < 1e-6 ? 1e-6 : da;
            // 앞 능선부터 겹쳐 그려, 이미 가려진 곳에서는 멈춘다
            vec3 acc = vec3(0.0); float thru = 1.0;
            for (int i = 2; i >= 0 && thru > 0.01; i--) {
              float fi = float(i);
              vec3 pr = i == 0 ? vec3(3.0, 0.13, 0.27) : i == 1 ? vec3(2.0, 0.83, 0.17) : vec3(4.0, 0.27, 0.07);      // 봉우리 촘촘함, 줄, 높이
              float c0 = texture2D(uNoise, vec2(az * pr.x + fi * 0.21, pr.y), 1.0).r, c1 = 1.0 - abs(texture2D(uNoise, vec2(az * pr.x * 2.0, pr.y + 0.37), 1.0).a * 2.0 - 1.0);
              float cr = c0 * 0.7 + c1 * 0.3, r = 0.006 + pow(cr, 1.9 - fi * 0.3) * pr.z;
              float k = smoothstep(r + 0.0014, r, h);
              if (k <= 0.0) continue;
              vec3 far = mix(uHor, uTop * mix(vec3(0.94, 0.98, 1.0), vec3(0.6, 0.92, 0.8), fi * 0.5), 0.36 + fi * 0.15) * (0.95 - fi * 0.05);
              #ifdef LITE
              float lit = 0.4;
              #else
              // 산등에서 갈라져 비스듬히 흘러내리는 골: 볕 든 비탈과 그늘진 비탈이 번갈아 선다
              float dp = r - h, sg = side < 0.0 ? -1.0 : 1.0;
              float g0 = texture2D(uNoise, vec2(az * 9.0 + dp * 1.1 + fi * 0.3, dp * 1.3 + pr.y)).r, g1 = texture2D(uNoise, vec2(az * 23.0 - dp * 2.4 * sg, dp * 3.2 + 0.4)).g;
              float lit = smoothstep(0.42, 0.62, g0 * 0.62 + g1 * 0.38 + side * dFdx(r) / da * 0.045 * exp(-dp * 40.0));
              #endif
              vec3 mc = mix(far, mix(far, uHor, 0.34) + uSunCol * 0.05, lit * (0.95 - fi * 0.2));
              mc = mix(mc, uHor, smoothstep(min(r * 0.9, 0.06), 0.0, h) * 0.75);
              acc += mc * (k * thru);
              thru *= 1.0 - k;
            }
            col = col * thru + acc;
            open *= thru;
          }
          float hz = smoothstep(0.035, -0.004, h);
          col = mix(col, uFog, hz);
          gl_FragColor = vec4(max(col, 0.0), 1.0 - open);
          #include <colorspace_fragment>
          #ifndef LITE
          if (h < 0.09) gl_FragColor.rgb += uAirSun * (pow(max(dot(d, uAirDir), 0.0), 5.0) * smoothstep(0.09, 0.0, h));
          #endif
        }`,
    });
    this.sky = new THREE.Mesh(geo, this.skyMat);
    this.sky.frustumCulled = false;
    this.sky.renderOrder = 900;      // 불투명한 것들 다음에 그린다: 땅과 나무에 가려진 하늘은 계산하지 않는다
    this.scene.add(this.sky);
  }

  setQuality(name) {
    if (!QUALITY[name]) name = 'mid';
    this.quality = name;
    this.q = QUALITY[name];
    this._post();
    this.applyShadows();
    this.scene.fog.near = this.q.fogFar * 0.34;
    this.scene.fog.far = this.q.fogFar;
    this.resize();
  }

  // 후처리를 켤지: 낮은 품질은 곧바로 그린다. 다만 화면 쪽 계단 줄이기가 없으면 다중표본 버퍼를 거친다
  _post() {
    this.usePost = this.q.post > 0 || !this.canvasAA || this.photo;
    if (this.usePost) this.post.configure({ levels: this.photo ? Math.max(3, this.q.post) : this.q.post, samples: 4, photo: this.photo }); else this.post.dispose();
    env.uCloud.value.z = this.q.cloud;
    const lite = shading.lite = this.quality === 'low';      // 셀 재질은 이어지는 applyShadows 가 모두 다시 준비한다
    for (const m of [this.skyMat, this.waterMat]) if (m && !!m.defines.LITE !== lite) { if (lite) m.defines.LITE = 1; else delete m.defines.LITE; m.needsUpdate = true; }
  }
  // 사진 찍기: 낮은 품질에서도 후처리를 거쳐 색감과 배경 흐림을 쓴다
  setPhoto(on) { if (!!this.photo === on) return; this.photo = on; this._post(); if (!on) { const u = this.post.u; u.uTone.value.set(0, 0, 0, 1); u.uTint.value.set(1, 1, 1); this.post.blur = 0; } }
  // 해상도 배율(자동 품질)
  setScale(k) { if (k !== this.scale) { this.scale = k; this.resize(); } }

  applyShadows(enabled = this._shadowsWanted ?? true) {
    this._shadowsWanted = enabled;
    const on = this.q.shadows && enabled;
    this.renderer.shadowMap.enabled = on;
    this.sun.castShadow = on;
    if (on && this.sun.shadow.mapSize.x !== this.q.shadowSize) {
      this.sun.shadow.mapSize.set(this.q.shadowSize, this.q.shadowSize);
      if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
    }
    this.scene.traverse((o) => { if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const m of ms) m.needsUpdate = true; } });
  }

  // 짙은 안개 속에서는 어차피 안 보이는 먼 것을 그리지 않는다
  get viewDist() { return Math.min(this.q.fogFar, this.scene.fog.far + 6); }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.q.dpr) * this.scale);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
  }

  // 땅의 기운(지역 이름 또는 꿈속 무대가 준 빛). snap: 순간이동처럼 곧바로 바꾼다
  setMood(name, snap) { this.moodTo = (typeof name === 'object' ? name : MOODS[name]) || null; if (snap) { this.mood = this.moodTo; this.moodK = this.mood ? 1 : 0; } }
  _mood() {
    if (this.mood !== this.moodTo && !(this.moodK > 0)) this.mood = this.moodTo;
    const now = performance.now(), dt = Math.min(0.2, (now - (this._moodAt || now)) / 1000);
    this._moodAt = now;
    this.moodK = Math.max(0, Math.min(1, (this.moodK || 0) + dt * (this.mood && this.mood === this.moodTo ? 0.45 : -0.7)));
    return this.mood ? this.moodK * this.mood.k * (1 - (this.night || 0) * (this.mood.star ? 0 : 0.75)) : 0;
  }

  // 낮밤 갱신. day: 0..1
  setDay(day) {
    if (this.mood?.day && this.moodK > 0.5) day = this.mood.day;
    let a = KEYS[0], b = KEYS[KEYS.length - 1];
    for (let i = 0; i < KEYS.length - 1; i++) if (day >= KEYS[i].t && day <= KEYS[i + 1].t) { a = KEYS[i]; b = KEYS[i + 1]; break; }
    const k = b.t > a.t ? (day - a.t) / (b.t - a.t) : 0;
    const u = this.skyMat.uniforms;
    u.uTop.value.copy(a.top).lerp(b.top, k);
    u.uHor.value.copy(a.hor).lerp(b.hor, k);
    u.uCloudLit.value.copy(a.cl).lerp(b.cl, k);
    u.uCloudShade.value.copy(a.cs).lerp(b.cs, k);
    const mk = this._mood(), md = this.mood;
    if (mk > 0) { u.uTop.value.lerp(md.top, mk); u.uHor.value.lerp(md.hor, mk); u.uCloudLit.value.lerp(md.cl, mk); u.uCloudShade.value.lerp(md.cs, mk); }
    const W = this.wx, over = Math.min(1, W.rain + W.snow * 0.92 + W.fog * 0.8);
    if (over > 0.004) this._overcast(u, W, over);
    u.uOver.value = over;
    u.uMoon.value.w = Math.max(this.twin, (md?.twin || 0) * (this.moodK || 0));
    // 밤에는 안개를 먼 산 빛으로 눌러, 멀리 있는 숲이 하늘보다 밝게 뜨지 않게 한다
    const dusk = 1 - Math.min(1, Math.max(0, Math.min(day - 0.22, 0.8 - day) / 0.05));
    this.scene.fog.color.copy(u.uHor.value).lerp(u.uTop.value, 0.17 + 0.16 * dusk);
    this.sun.color.copy(a.sun).lerp(b.sun, k);
    if (mk > 0) this.sun.color.lerp(md.sun, mk);
    this.sun.color.lerp(this._grayOf(this.sun.color), over * 0.7);
    this.sun.intensity = (a.sunI + (b.sunI - a.sunI) * k) * (1 - 0.62 * W.rain - 0.42 * W.snow - 0.5 * W.fog);
    this.hemi.intensity = (a.hemi + (b.hemi - a.hemi) * k) * (1 - 0.1 * W.rain + 0.03 * W.snow + 0.06 * W.fog) + W.flash * 1.5;
    this.hemi.color.copy(a.hemiSky).lerp(b.hemiSky, k);
    this.hemi.groundColor.copy(a.hemiGnd).lerp(b.hemiGnd, k);

    if (md?.hemi && mk > 0) this.hemi.color.lerp(md.hemi, mk * 0.8);
    if (this.star > 0.003) { this.sun.intensity *= 1 + 0.5 * this.star; this.hemi.intensity *= 1 + 0.4 * this.star; this.hemi.groundColor.lerp(STAR_GND, this.star * (md?.dim ? 0.15 : 0.6)); if (md?.dim) { this.sun.intensity *= 0.8; this.hemi.intensity *= 0.72; } }      // 미리내: 달 대신 은하가 땅을 밝힌다
    if (this.gloomK > 0.003) { const g = this.gloomK; this.sun.intensity *= 1 - 0.94 * g; this.hemi.intensity *= 1 - 0.8 * g; this.scene.fog.color.multiplyScalar(1 - 0.85 * g); }      // 어둑시니가 불을 모두 껐다
    if (this.cozy * this.night > 0.003) { const n = this.cozy * this.night; this.hemi.color.lerp(HEARTH, n * 0.8); this.hemi.groundColor.lerp(HEARTH, n * 0.45); this.hemi.intensity += n * 0.3; }      // 밤의 방 안: 등잔불 빛
    // 흰뫼의 밤: 흰 눈이 보랏빛으로 물들지 않게 달빛에서 색을 덜고 푸른 은빛으로 당긴다
    { const n = this.aurora * this.night; if (n > 0.01) for (const [c, k] of [[this.sun.color, 0.62], [this.hemi.color, 0.66], [this.hemi.groundColor, 0.5], [this.scene.fog.color, 0.45], [u.uHor.value, 0.4]]) { const y = this._grayOf(c).r; c.lerp(this._gc.setRGB(y * 0.86, y * 1.06, y * 1.3), k * n); } }
    { const f = md?.fog, F = this.q.fogFar; this.scene.fog.near = f ? F * 0.34 + (f[0] - F * 0.34) * mk : F * 0.34; this.scene.fog.far = f ? F + (Math.min(F, f[1]) - F) * mk : F; }
    if (over > 0.004) {
      const f = this.scene.fog, F = f.far, L = (v, to, n) => v + (to - v) * n;
      f.near = L(L(L(f.near, F * 0.14, W.rain), F * 0.08, W.snow), 1, W.fog);
      f.far = L(L(L(F, F * 0.74, W.rain), F * 0.62, W.snow), Math.min(F, 58), W.fog);
    }
    // 해(낮)·달(밤)의 방향
    const ang = (day - 0.25) * Math.PI * 2;      // 0.25 일출, 0.5 남중
    const isDay = day > 0.235 && day < 0.775;
    const R = this.rise, el = R ? R.el : isDay ? Math.sin(ang) : Math.sin(ang + Math.PI);      // rise: 잔치의 해돋이·달맞이 장면(fest/rite.js)
    const az = isDay ? Math.cos(ang) : Math.cos(ang + Math.PI);
    this.sunDir.set(az * 0.85, Math.max(0.28, el), 0.42).normalize();
    u.uSunDir.value.set(R ? 0.85 : az * 0.85, el, 0.42).normalize(); u.uBig.value = R ? R.big : 0; if (R?.moon) { const M = u.uMoon.value; if (!this.moon0) this.moon0 = [M.x, M.y, M.z]; M.set(u.uSunDir.value.x, u.uSunDir.value.y, u.uSunDir.value.z, 1); } else if (this.moon0) { const M = u.uMoon.value; M.set(...this.moon0, M.w); this.moon0 = null; }
    u.uSunCol.value.copy(this.sun.color).multiplyScalar(isDay ? 1 : 0.5);
    const night = isDay ? 0 : 1;
    const edge = Math.min(Math.abs(day - 0.235), Math.abs(day - 0.775));
    this.night = isDay ? Math.max(0, 1 - edge / 0.04) * 0.5 : Math.min(1, 0.5 + edge / 0.04 * 0.5);
    u.uNight.value = this.night;
    u.uAur.value = this.aurora * smooth(this.night) * (1 - over * 0.9);
    u.uStar.value = this.star; u.uHole.value = this.hole; this.dip.forEach((v, i) => { u.uDip.value[i].w = v; });
    for (const m of this.lamps) m.emissiveIntensity = 0.25 + Math.max(this.night, over * 0.5, day > 0.7 && day < 0.8 ? (day - 0.7) / 0.05 * 0.6 : 0) * 1.9;         // 궂은 날에도 등불이 켜진다
    env.uWx.value.set(W.wet, W.cover, W.rain, this.time % 1000);
    // 먼 공기: 노을 때는 해 쪽이 금빛으로 물들고, 새벽과 밤에는 낮은 땅에 물안개가 깔린다. 멈춘 던전 안에는 두지 않는다
    {
      const dn = isDay ? Math.max(0, 1 - Math.abs(day - 0.27) / 0.075) : 0, ds = isDay ? Math.max(0, 1 - Math.abs(day - 0.745) / 0.06) : 0, still = md?.day && mk > 0.5;
      env.uAirDir.value.set(u.uSunDir.value.x, 0, u.uSunDir.value.z).normalize();
      env.uAirSun.value.copy(u.uSunCol.value).convertLinearToSRGB().multiplyScalar((0.075 + 0.2 * Math.max(dn, ds) - 0.03 * this.night) * (1 - over * 0.9) * (still ? 0.4 : 1));
      env.uAirMist.value.set(still ? 0 : Math.min(0.7, 0.05 + dn * 0.42 + ds * 0.2 + this.night * 0.16 + W.wet * 0.12 * (1 - this.night)), 2, 15, 0);
    }
    this._grade(isDay ? Math.max(0, 1 - Math.min(Math.abs(day - 0.255), Math.abs(day - 0.75)) / 0.075) : 0, mk);
    if (this.waterMat) {
      const w = this.waterMat.uniforms;
      w.uSky.value.copy(u.uHor.value); w.uTop.value.copy(u.uTop.value); w.uSunCol.value.copy(u.uSunCol.value); w.uSunDir.value.copy(this.sunDir);
      if (w.uStar) w.uStar.value = this.star;
      w.uLight.value = (1 - 0.68 * this.night) * (1 - 0.3 * W.rain - 0.12 * W.fog);
      const tint = md?.water && mk > 0.5 ? md : null;
      if (this._wt !== tint) { this._wt = tint; this._wb ||= [w.uShallow.value.clone(), w.uMid.value.clone(), w.uDeep.value.clone()]; const c = tint ? tint.water : this._wb; w.uShallow.value.copy(c[0]); w.uMid.value.copy(c[1]); w.uDeep.value.copy(c[2]); }
      if (tint) { w.uSky.value.copy(tint.water[0]); w.uTop.value.copy(tint.lava ? tint.water[1] : tint.water[0]); w.uLight.value = tint.lava ? 1.5 : 1; }
    }
    void night;
  }

  // 궂은 하늘: 그 시각의 밝기는 그대로 두고 색을 눌러 낮과 밤에 모두 어울리게 한다
  _grayOf(c) { return (this._gc ||= new THREE.Color()).setScalar(c.r * 0.3 + c.g * 0.55 + c.b * 0.15); }
  _overcast(u, W, over) {
    const s = Math.max(1e-4, W.rain + W.snow + W.fog), w = (r, n, f) => (r * W.rain + n * W.snow + f * W.fog) / s;
    const to = (c, r, g, b, k) => { const y = this._grayOf(c).r; c.r += (y * r - c.r) * k; c.g += (y * g - c.g) * k; c.b += (y * b - c.b) * k; };
    const hy = this._grayOf(u.uHor.value).r, ty = this._grayOf(u.uTop.value).r;
    // 하늘 꼭대기도 지평선만큼 밝아져 납작한 잿빛 지붕이 된다
    const lift = (ty + (hy - ty) * w(0.42, 0.7, 0.85)) / Math.max(ty, 1e-4), v = w(0.78, 0.96, 0.97);
    // 비 오는 날은 푸르스름하게, 눈과 안개는 희게
    const cr = w(0.8, 0.93, 0.96), cg = w(0.97, 0.98, 0.99), cb = w(1.24, 1.08, 1.04);
    to(u.uTop.value, lift * v * cr, lift * v * cg, lift * v * cb, over * 0.96);
    to(u.uHor.value, v * cr, v * cg, v * cb, over * 0.94);
    to(u.uCloudLit.value, v * w(0.86, 0.96, 0.97) * cr, v * w(0.86, 0.96, 0.97) * cg, v * w(0.86, 0.96, 0.97) * cb, over * 0.95);
    to(u.uCloudShade.value, v * w(0.62, 0.98, 1.02) * cr, v * w(0.62, 0.98, 1.02) * cg, v * w(0.62, 0.98, 1.02) * cb, over * 0.95);
    if (W.flash > 0) for (const c of [u.uTop.value, u.uHor.value, u.uCloudLit.value, u.uCloudShade.value]) c.addScalar(W.flash * 0.35);
  }

  // 시간대에 맞춘 색 보정. dusk: 노을 정도(0..1), mk: 땅의 기운 정도
  _grade(dusk, mk) {
    const u = this.post.u, n = this.night, L = (a, b, c) => a + (b - a) * dusk + (c - a) * n;
    u.uLo.value.set(L(0.97, 1.0, 0.84), L(0.98, 0.92, 0.93), L(1.06, 1.1, 1.2));
    u.uHi.value.set(L(1.025, 1.07, 1.0), L(1.01, 1.0, 1.02), L(0.97, 0.9, 1.06));
    if (mk > 0) { u.uLo.value.x += 0.05 * mk; u.uLo.value.y -= 0.05 * mk; }
    u.uSat.value = L(1.1, 0.98, 1.0);
    u.uCon.value = L(0.2, 0.22, 0.26);
    u.uBloom.value = L(0.42, 0.62, 0.95);
    u.uVig.value = L(0.3, 0.42, 0.55);
    this.post.bright.uniforms.uCut.value.set(L(0.86, 0.76, 0.6), L(1.05, 1.0, 0.92));
    const W = this.wx, g = Math.min(1, W.rain + W.snow * 0.7 + W.fog);
    u.uSat.value *= 1 - 0.16 * g; u.uCon.value *= 1 - 0.35 * (W.fog + W.snow * 0.4);
    this.shaftK = L(0.3, 0.62, 0.3) * (1 - Math.min(1, g * 1.3)) * (this.rise ? 0.35 : 1);
  }

  // 매 프레임: 하늘·그림자를 플레이어 주변으로
  update(dt, focus) {
    this.time += dt;
    wind.uTime.value = this.time;
    this.skyMat.uniforms.uTime.value = this.time;
    this.sky.position.copy(this.camera.position);
    if (this.waterMat) this.waterMat.uniforms.uTime.value = this.time;
    env.uCloud.value.x = this.time * 0.0021; env.uCloud.value.y = this.time * 0.0009;
    if (focus) {
      aimTown(focus.x, focus.z);
      // 그림자 떨림을 줄이려고 텍셀 단위로 맞춘다
      const texel = 68 / (this.q.shadowSize || 1024);
      const fx = Math.round(focus.x / texel) * texel, fz = Math.round(focus.z / texel) * texel;
      this.sun.target.position.set(fx, focus.y, fz);
      this.sun.position.set(fx + this.sunDir.x * 80, focus.y + this.sunDir.y * 80, fz + this.sunDir.z * 80);
    }
  }

  // 해가 화면 어디쯤 있나(빛줄기용). 등 뒤에 있으면 k = 0
  _sun() {
    const o = this._so || (this._so = { x: 0, y: 0, k: 0, col: new THREE.Color(), v: new THREE.Vector3(), f: new THREE.Vector3() });
    const dir = this.skyMat.uniforms.uSunDir.value;
    this.camera.getWorldDirection(o.f);
    const facing = o.f.dot(dir);
    o.k = 0;
    if (facing < 0.05) return o;
    o.v.copy(dir).multiplyScalar(100).add(this.camera.position).project(this.camera);
    o.x = o.v.x * 0.5 + 0.5; o.y = o.v.y * 0.5 + 0.5;
    const off = Math.max(0, Math.abs(o.v.x) - 1, Math.abs(o.v.y) - 1);
    o.k = (this.shaftK || 0) * Math.min(1, (facing - 0.05) * 3) * Math.max(0, 1 - off / 1.1);
    o.col.copy(this.skyMat.uniforms.uSunCol.value);
    // 화면(sRGB) 값으로 섞으므로 색도 그쪽으로 옮긴다
    o.col.convertLinearToSRGB();
    return o;
  }

  render() {
    if (this.usePost) this.post.render(this.scene, this.camera, this.q.post || this.photo ? this._sun() : null);
    else this.renderer.render(this.scene, this.camera);
  }
}

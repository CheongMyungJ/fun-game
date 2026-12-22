// 렌더러, 하늘, 조명, 낮밤 주기, 품질 설정.
import * as THREE from 'three';
import { wind } from '../models/util.js';
import { noiseTexture } from './noisetex.js';

const QUALITY = {
  low: { dpr: 1, shadows: false, shadowSize: 0, fogFar: 135, aa: false },
  mid: { dpr: 1.5, shadows: true, shadowSize: 1024, fogFar: 185, aa: false },
  high: { dpr: 2, shadows: true, shadowSize: 2048, fogFar: 250, aa: true },
};

// 하루 색 변화 (t: 0 자정, 0.5 정오)
const KEYS = [
  { t: 0.0, top: '#0d1433', hor: '#27356a', sun: '#9ab0ff', sunI: 0.8, hemi: 1.0, hemiSky: '#9fb2f0', hemiGnd: '#3d4468', cl: '#2e3c72', cs: '#182248' },
  { t: 0.2, top: '#121d44', hor: '#34447a', sun: '#9ab0ff', sunI: 0.8, hemi: 1.0, hemiSky: '#a3b4f0', hemiGnd: '#40466a', cl: '#34437a', cs: '#1b264e' },
  { t: 0.26, top: '#4a78c4', hor: '#ffb48a', sun: '#ffb886', sunI: 1.25, hemi: 1.15, hemiSky: '#ffd9c8', hemiGnd: '#7d6a72', cl: '#ffe0c8', cs: '#b990ae' },
  { t: 0.34, top: '#3f93ea', hor: '#cdeaff', sun: '#fff0d8', sunI: 1.75, hemi: 1.45, hemiSky: '#e8eeff', hemiGnd: '#a69a92', cl: '#ffffff', cs: '#b9cdf0' },
  { t: 0.5, top: '#2f86ea', hor: '#c4e8ff', sun: '#fff3e0', sunI: 1.9, hemi: 1.55, hemiSky: '#e4ecff', hemiGnd: '#a69a92', cl: '#ffffff', cs: '#b2c9f2' },
  { t: 0.66, top: '#3a8ae2', hor: '#d2e8f6', sun: '#fff0d8', sunI: 1.75, hemi: 1.45, hemiSky: '#e8eeff', hemiGnd: '#a69a92', cl: '#fffaf0', cs: '#b9c8e8' },
  { t: 0.74, top: '#5566b8', hor: '#ffa06c', sun: '#ff9c62', sunI: 1.3, hemi: 1.15, hemiSky: '#ffc9b4', hemiGnd: '#7a6068', cl: '#ffd2a6', cs: '#a877a4' },
  { t: 0.8, top: '#222c66', hor: '#5c4a84', sun: '#a2b0ff', sunI: 0.8, hemi: 1.0, hemiSky: '#a8a8e8', hemiGnd: '#423e60', cl: '#6a62a4', cs: '#2e2c62' },
  { t: 1.0, top: '#0d1433', hor: '#27356a', sun: '#9ab0ff', sunI: 0.8, hemi: 1.0, hemiSky: '#9fb2f0', hemiGnd: '#3d4468', cl: '#2e3c72', cs: '#182248' },
];
// 땅의 기운에 따라 덧입히는 하늘빛. 저승 어귀는 재 낀 노을, 산군의 제단은 보랏빛 황혼
const MOODS = {
  nether: { top: '#54405e', hor: '#d08e78', sun: '#ffb692', cl: '#e0ab9a', cs: '#7e5c76', k: 0.78 },
  altar: { top: '#40398a', hor: '#f2aaae', sun: '#ffdcc4', cl: '#ffd3c6', cs: '#a07eb4', k: 0.72 },
};
for (const m of Object.values(MOODS)) for (const f of ['top', 'hor', 'sun', 'cl', 'cs']) m[f] = new THREE.Color(m[f]);
for (const k of KEYS) for (const f of ['top', 'hor', 'sun', 'hemiSky', 'hemiGnd', 'cl', 'cs']) k[f] = new THREE.Color(k[f]);

export class World3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false });
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.3, 900);
    this.scene.fog = new THREE.Fog(0xc9e6fb, 60, 185);
    this.quality = 'mid';
    this.q = QUALITY.mid;
    this.time = 0;
    this.night = 0;            // 0 낮 … 1 밤
    this.lamps = [];           // 밤에 밝아지는 재질들
    this.waterMat = null;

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
    this.setQuality('mid');
    this.resize();
  }

  _buildSky() {
    const geo = new THREE.SphereGeometry(700, 32, 16);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() },
        uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uNight: { value: 0 },
        uCloudLit: { value: new THREE.Color() }, uCloudShade: { value: new THREE.Color() },
        uTime: { value: 0 }, uNoise: { value: noiseTexture() },
      },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform vec3 uTop; uniform vec3 uHor; uniform vec3 uSunDir; uniform vec3 uSunCol; uniform float uNight;
        uniform vec3 uCloudLit; uniform vec3 uCloudShade; uniform float uTime; uniform sampler2D uNoise;
        varying vec3 vDir;
        float hash(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
        void main(){
          vec3 d = normalize(vDir);
          float h = d.y;
          vec3 sd = normalize(uSunDir);
          float s = max(dot(d, sd), 0.0);
          vec3 col = mix(uHor, uTop, pow(smoothstep(-0.02, 0.72, h), 0.58));
          col += uSunCol * (pow(s, 14.0) * 0.2 + pow(s, 3.0) * 0.07);
          // 별
          vec3 g = floor(d * 170.0);
          float st = step(0.9965, hash(g)) * smoothstep(0.05, 0.4, h) * uNight;
          col += vec3(st) * (0.55 + 0.45 * sin(uTime * (1.5 + 3.0 * hash(g + 7.0)) + hash(g + 3.0) * 6.28));
          // 해(낮) · 달(밤): 또렷한 원반
          float rad = mix(0.99925, 0.9982, uNight);
          float disc = smoothstep(rad, rad + 0.00022, s);
          vec3 discCol = mix(vec3(1.0, 0.98, 0.9) + uSunCol * 0.25, vec3(0.95, 0.97, 1.0), uNight);
          // 달의 얼룩
          discCol *= 1.0 - uNight * 0.16 * smoothstep(0.45, 0.6, texture2D(uNoise, d.xy * 6.0).r);
          col = mix(col, discCol, disc);
          col += uSunCol * smoothstep(rad - mix(0.012, 0.03, uNight), rad, s) * mix(0.22, 0.4, uNight) * (1.0 - disc);

          float az = atan(d.x, d.z) / 6.2831853 + 0.5;
          // 높이 뜬 구름(납작한 판에 투영)
          if (h > 0.0) {
            vec2 uv = d.xz / (h + 0.24);
            vec2 w = vec2(uTime * 0.0035, uTime * 0.0012);
            vec2 ls = normalize(sd.xz + vec2(0.0001)) * 0.05;
            float dn = texture2D(uNoise, uv * 0.09 + w).r * 0.7 + texture2D(uNoise, uv * 0.27 + w * 1.8).g * 0.3;
            float dc = texture2D(uNoise, (uv - ls) * 0.09 + w).r * 0.7 + texture2D(uNoise, (uv - ls) * 0.27 + w * 1.8).g * 0.3;
            float cover = 0.63;
            float a = smoothstep(cover, cover + 0.03, dn) * smoothstep(0.03, 0.2, h);
            float shade = smoothstep(cover + 0.07, cover + 0.1, dc);
            vec3 cc = mix(uCloudLit, uCloudShade, shade * 0.85);
            cc += uSunCol * pow(s, 6.0) * 0.25;
            col = mix(col, cc, a * 0.96);
          }
          // 지평선의 뭉게구름
          {
            float present = smoothstep(0.38, 0.62, texture2D(uNoise, vec2(az * 2.0 + uTime * 0.0004, 0.41)).a);
            vec2 q = vec2(az * 4.0 + uTime * 0.0006, h * 1.5 + 0.2);
            float n = texture2D(uNoise, q).g * 0.62 + texture2D(uNoise, q * vec2(3.0, 2.6) + 0.37).g * 0.38;
            float dn = n + present * 0.34 - h * 3.3 - 0.1;
            float a = smoothstep(0.5, 0.515, dn) * smoothstep(-0.02, 0.02, h);
            vec2 q2 = q + vec2(0.0, 0.035);
            float n2 = texture2D(uNoise, q2).g * 0.62 + texture2D(uNoise, q2 * vec2(3.0, 2.6) + 0.37).g * 0.38;
            float dn2 = n2 + present * 0.34 - (h + 0.023) * 3.3 - 0.1;
            float shade = smoothstep(0.52, 0.55, dn2) * smoothstep(0.26, 0.0, h);
            vec3 cc = mix(uCloudLit, uCloudShade, shade * 0.8);
            cc = mix(cc, uHor, smoothstep(0.06, -0.01, h) * 0.75);
            col = mix(col, cc, a);
          }
          // 먼 산줄기 두 겹(안개에 잠긴 실루엣)
          {
            float r1 = 0.012 + texture2D(uNoise, vec2(az * 3.0, 0.83)).a * 0.085;
            float r2 = 0.004 + texture2D(uNoise, vec2(az * 5.0 + 0.3, 0.27)).r * 0.05;
            vec3 far = mix(uHor, uTop, 0.34) * 0.96;
            vec3 near = mix(uHor, uTop * vec3(0.72, 0.9, 0.86), 0.52) * 0.9;
            far = mix(far, uHor, smoothstep(r1, 0.0, h) * 0.6);
            near = mix(near, uHor, smoothstep(r2, 0.0, h) * 0.7);
            col = mix(col, far, smoothstep(r1 + 0.0015, r1, h));
            col = mix(col, near, smoothstep(r2 + 0.0015, r2, h));
          }
          col = mix(col, uHor, smoothstep(0.004, -0.004, h));
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    this.sky = new THREE.Mesh(geo, this.skyMat);
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -10;
    this.scene.add(this.sky);
  }

  setQuality(name) {
    if (!QUALITY[name]) name = 'mid';
    this.quality = name;
    this.q = QUALITY[name];
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.q.dpr));
    this.applyShadows();
    this.scene.fog.near = this.q.fogFar * 0.34;
    this.scene.fog.far = this.q.fogFar;
    this.resize();
  }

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

  get viewDist() { return this.q.fogFar; }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
  }

  // 땅의 기운(지역 이름). snap: 순간이동처럼 곧바로 바꾼다
  setMood(name, snap) { this.moodTo = MOODS[name] || null; if (snap) { this.mood = this.moodTo; this.moodK = this.mood ? 1 : 0; } }
  _mood() {
    if (this.mood !== this.moodTo && !(this.moodK > 0)) this.mood = this.moodTo;
    const now = performance.now(), dt = Math.min(0.2, (now - (this._moodAt || now)) / 1000);
    this._moodAt = now;
    this.moodK = Math.max(0, Math.min(1, (this.moodK || 0) + dt * (this.mood && this.mood === this.moodTo ? 0.45 : -0.7)));
    return this.mood ? this.moodK * this.mood.k * (1 - (this.night || 0) * 0.75) : 0;
  }

  // 낮밤 갱신. day: 0..1
  setDay(day) {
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
    // 밤에는 안개를 먼 산 빛으로 눌러, 멀리 있는 숲이 하늘보다 밝게 뜨지 않게 한다
    const dusk = 1 - Math.min(1, Math.max(0, Math.min(day - 0.22, 0.8 - day) / 0.05));
    this.scene.fog.color.copy(u.uHor.value).lerp(u.uTop.value, 0.42 * dusk);
    this.sun.color.copy(a.sun).lerp(b.sun, k);
    if (mk > 0) this.sun.color.lerp(md.sun, mk);
    this.sun.intensity = a.sunI + (b.sunI - a.sunI) * k;
    this.hemi.intensity = a.hemi + (b.hemi - a.hemi) * k;
    this.hemi.color.copy(a.hemiSky).lerp(b.hemiSky, k);
    this.hemi.groundColor.copy(a.hemiGnd).lerp(b.hemiGnd, k);

    // 해(낮)·달(밤)의 방향
    const ang = (day - 0.25) * Math.PI * 2;      // 0.25 일출, 0.5 남중
    const isDay = day > 0.235 && day < 0.775;
    const el = isDay ? Math.sin(ang) : Math.sin(ang + Math.PI);
    const az = isDay ? Math.cos(ang) : Math.cos(ang + Math.PI);
    this.sunDir.set(az * 0.85, Math.max(0.28, el), 0.42).normalize();
    u.uSunDir.value.set(az * 0.85, el, 0.42).normalize();
    u.uSunCol.value.copy(this.sun.color).multiplyScalar(isDay ? 1 : 0.5);
    const night = isDay ? 0 : 1;
    const edge = Math.min(Math.abs(day - 0.235), Math.abs(day - 0.775));
    this.night = isDay ? Math.max(0, 1 - edge / 0.04) * 0.5 : Math.min(1, 0.5 + edge / 0.04 * 0.5);
    u.uNight.value = this.night;
    for (const m of this.lamps) m.emissiveIntensity = 0.25 + this.night * 1.6;
    if (this.waterMat) {
      this.waterMat.uniforms.uSky.value.copy(u.uHor.value);
      this.waterMat.uniforms.uLight.value = 0.45 + 0.55 * (1 - this.night);
    }
    void night;
  }

  // 매 프레임: 하늘·그림자를 플레이어 주변으로
  update(dt, focus) {
    this.time += dt;
    wind.uTime.value = this.time;
    this.skyMat.uniforms.uTime.value = this.time;
    this.sky.position.copy(this.camera.position);
    if (this.waterMat) this.waterMat.uniforms.uTime.value = this.time;
    if (focus) {
      // 그림자 떨림을 줄이려고 텍셀 단위로 맞춘다
      const texel = 68 / (this.q.shadowSize || 1024);
      const fx = Math.round(focus.x / texel) * texel, fz = Math.round(focus.z / texel) * texel;
      this.sun.target.position.set(fx, focus.y, fz);
      this.sun.position.set(fx + this.sunDir.x * 80, focus.y + this.sunDir.y * 80, fz + this.sunDir.z * 80);
    }
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}

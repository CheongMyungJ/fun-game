// 렌더러, 하늘, 조명, 낮밤 주기, 품질 설정.
import * as THREE from 'three';

const QUALITY = {
  low: { dpr: 1, shadows: false, shadowSize: 0, fogFar: 135, aa: false },
  mid: { dpr: 1.5, shadows: true, shadowSize: 1024, fogFar: 185, aa: false },
  high: { dpr: 2, shadows: true, shadowSize: 2048, fogFar: 250, aa: true },
};

// 하루 색 변화 (t: 0 자정, 0.5 정오)
const KEYS = [
  { t: 0.0, top: '#0b1026', hor: '#1c2748', sun: '#9ab0ff', sunI: 0.85, hemi: 0.9, hemiSky: '#9fb2f0', hemiGnd: '#3d4468' },
  { t: 0.2, top: '#101a3a', hor: '#2d3a66', sun: '#9ab0ff', sunI: 0.85, hemi: 0.9, hemiSky: '#a3b4f0', hemiGnd: '#40466a' },
  { t: 0.26, top: '#3f6fb0', hor: '#f4a77a', sun: '#ffb382', sunI: 1.3, hemi: 0.85, hemiSky: '#ffd9c0', hemiGnd: '#6b5a50' },
  { t: 0.34, top: '#4f9be0', hor: '#cfe6f7', sun: '#fff0d8', sunI: 2.1, hemi: 1.05, hemiSky: '#ffffff', hemiGnd: '#8a7a66' },
  { t: 0.5, top: '#3f8fe0', hor: '#c9e6fb', sun: '#fff6e6', sunI: 2.35, hemi: 1.12, hemiSky: '#ffffff', hemiGnd: '#8a7a66' },
  { t: 0.66, top: '#4a90d8', hor: '#d4e4ee', sun: '#fff0d8', sunI: 2.1, hemi: 1.05, hemiSky: '#ffffff', hemiGnd: '#8a7a66' },
  { t: 0.74, top: '#4a5fa8', hor: '#ff9a62', sun: '#ff9a5a', sunI: 1.35, hemi: 0.85, hemiSky: '#ffc9a8', hemiGnd: '#6b5548' },
  { t: 0.8, top: '#1d2658', hor: '#6a4a78', sun: '#a2b0ff', sunI: 0.85, hemi: 0.9, hemiSky: '#a8a8e8', hemiGnd: '#423e60' },
  { t: 1.0, top: '#0b1026', hor: '#1c2748', sun: '#9ab0ff', sunI: 0.85, hemi: 0.9, hemiSky: '#9fb2f0', hemiGnd: '#3d4468' },
];
for (const k of KEYS) for (const f of ['top', 'hor', 'sun', 'hemiSky', 'hemiGnd']) k[f] = new THREE.Color(k[f]);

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

    this.hemi = new THREE.HemisphereLight(0xffffff, 0x8a7a66, 1.1);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff2dd, 2.2);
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
    const geo = new THREE.SphereGeometry(700, 24, 12);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() },
        uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uNight: { value: 0 },
      },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform vec3 uTop; uniform vec3 uHor; uniform vec3 uSunDir; uniform vec3 uSunCol; uniform float uNight;
        varying vec3 vDir;
        float hash(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
        void main(){
          vec3 d = normalize(vDir);
          float h = clamp(d.y, -0.15, 1.0);
          vec3 col = mix(uHor, uTop, pow(smoothstep(-0.02, 0.75, h), 0.62));
          float s = max(dot(d, normalize(uSunDir)), 0.0);
          col += uSunCol * (pow(s, 380.0) * 2.0 + pow(s, 14.0) * 0.28 + pow(s, 3.0) * 0.08);
          // 별
          vec3 g = floor(d * 170.0);
          float st = step(0.9965, hash(g)) * smoothstep(0.05, 0.4, d.y) * uNight;
          col += vec3(st) * (0.6 + 0.4 * hash(g + 3.0));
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

  // 낮밤 갱신. day: 0..1
  setDay(day) {
    let a = KEYS[0], b = KEYS[KEYS.length - 1];
    for (let i = 0; i < KEYS.length - 1; i++) if (day >= KEYS[i].t && day <= KEYS[i + 1].t) { a = KEYS[i]; b = KEYS[i + 1]; break; }
    const k = b.t > a.t ? (day - a.t) / (b.t - a.t) : 0;
    const u = this.skyMat.uniforms;
    u.uTop.value.copy(a.top).lerp(b.top, k);
    u.uHor.value.copy(a.hor).lerp(b.hor, k);
    this.scene.fog.color.copy(u.uHor.value);
    this.sun.color.copy(a.sun).lerp(b.sun, k);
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

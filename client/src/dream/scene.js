// 꿈속: 별이 뜬 하늘에 뜬 커다란 조각보 이불, 둘레의 집채만 한 살림, 노래하는 달. 들어갈 때 짓고 나올 때 허문다.
//   이불 가운데가 원점이고 바닥이 y = 0. 판정은 모두 서버가 한다
import * as THREE from 'three';
import { HUNT, DREAMS } from '@shared/dreamhunt.js';
import { ALTAR } from '@shared/world.js';
import { Builder, makeToon, glowMaterial, rng } from '../models/util.js';
import { noiseTexture } from '../engine/noisetex.js';
import { propOutline } from '../models/propkit.js';
import { quiltTexture, medalTexture, moonTexture, mix } from './cloth.js';
import { common, SET, hangStar } from './props.js';

const TAU = Math.PI * 2, EDGE = HUNT.r + 0.4, RB = 9, PATCH = 36, ROWS = PATCH * 3;       // ROWS: 말린 이불의 고리 수(조각마다 셋, 이음매는 겹친다)
const smooth = (k) => k * k * (3 - 2 * k), ease = (a, b, r, dt) => a + (b - a) * Math.min(1, r * dt);

// 꿈 하늘: 위는 깊고 아래는 그 꿈의 빛. 별은 굵고, 구름은 물에 푼 물감처럼 천천히 돈다. 발밑도 구름바다다
function skyMesh(top, hor) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uTop: { value: new THREE.Color(top) }, uHor: { value: new THREE.Color(hor) }, uTime: { value: 0 }, uDark: { value: 0 }, uNoise: { value: noiseTexture() } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uTop, uHor; uniform float uTime, uDark; uniform sampler2D uNoise; varying vec3 vDir;
      float hash(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      vec3 stars(vec3 d, float n, float rare, float big){
        vec3 q = d * n, g = floor(q), o = vec3(hash(g + 1.7), hash(g + 5.1), hash(g + 9.3)) * 0.5 + 0.25, r = q - g - o; float on = step(rare, hash(g)), l = length(r);
        vec3 rt = normalize(cross(d, vec3(0.0, 1.0, 0.0))), up = cross(rt, d); vec2 p = abs(vec2(dot(r, rt), dot(r, up)));
        float tw = 0.55 + 0.45 * sin(uTime * (0.8 + 2.0 * hash(g + 7.0)) + hash(g + 3.0) * 6.28), cr = exp(-min(p.x, p.y) * 60.0) * smoothstep(0.42 * big, 0.0, l);
        return mix(vec3(0.8, 0.86, 1.0), vec3(1.0, 0.88, 0.66), step(0.5, hash(g + 2.2))) * on * tw * (smoothstep(0.12, 0.03, l) + cr * big + 0.2 * smoothstep(0.45, 0.0, l)); }
      void main(){
        vec3 d = normalize(vDir); float h = d.y;
        vec3 col = mix(uHor, uTop, smoothstep(-0.08, 0.62, h)); col = mix(col, uHor * vec3(0.52, 0.42, 0.66) + uTop * 0.4, smoothstep(0.0, -0.5, h));
        vec2 uv = d.xz / (abs(h) + 0.32); float t = uTime * 0.006, a0 = texture2D(uNoise, uv * 0.05 + t).r; vec2 w = uv + vec2(cos(a0 * 9.0), sin(a0 * 9.0)) * 0.55;
        float c1 = texture2D(uNoise, w * 0.09 - t * 0.7).g, c2 = texture2D(uNoise, w * 0.21 + t).a, cl = smoothstep(0.46, 0.7, c1 * 0.68 + c2 * 0.32);
        col = mix(col, mix(uHor, vec3(1.0, 0.92, 0.96), 0.3), cl * (0.24 + 0.36 * smoothstep(0.5, -0.1, h)));
        col += mix(uHor, vec3(1.0), 0.3) * smoothstep(0.05, 0.0, abs(c1 * 0.68 + c2 * 0.32 - 0.5)) * 0.1;
        float up = smoothstep(-0.02, 0.22, h) * (1.0 - cl * 0.75); col += (stars(d, 34.0, 0.962, 0.8) + stars(d, 15.0, 0.955, 1.5) * 1.25) * up;
        col = mix(col, vec3(0.004, 0.003, 0.014) + stars(d, 34.0, 0.985, 0.6) * 0.16 * up, uDark);
        gl_FragColor = vec4(max(col, 0.0), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const o = new THREE.Mesh(new THREE.SphereGeometry(640, 32, 18), m); o.frustumCulled = false; o.renderOrder = 900; return o;
}

// 이불 천: 말려 들어온 바깥은 지우고(uR), 얼면 푸르게 덮는다(uIce)
function quiltMat(map, u) {
  const m = makeToon({ map, vertexColors: false, wx: false, rim: 0 }), base = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = (sh, r) => {
    base(sh, r); Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvQ = position.xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;\nuniform float uR, uIce, uQT; uniform vec3 uDeep;').replace('#include <map_fragment>', `
      float qR = length( vQ ); if ( qR > uR ) discard;
      #include <map_fragment>
      // 밤에 깐 이불: 바탕은 가라앉히고 가운데만 등불을 켠 듯 밝힌다. 그래야 위에 선 사람이 도드라진다
      { float qL = dot( diffuseColor.rgb, vec3( 0.3, 0.55, 0.15 ) ), far = smoothstep( 3.0, 19.0, qR ); diffuseColor.rgb = mix( vec3( qL ), diffuseColor.rgb, 0.84 ) * ( 0.8 - 0.2 * far ); diffuseColor.rgb = mix( diffuseColor.rgb, uDeep * ( 0.35 + qL ), 0.2 + 0.36 * far ); }
      diffuseColor.rgb *= 1.0 - 0.42 * smoothstep( uR - 1.7, uR, qR );
      if ( uIce > 0.0 ) {
        vec2 iq = vQ * 0.11; float n1 = texture2D( uNoise, iq ).r, n2 = texture2D( uNoise, iq * 2.7 + 0.3 ).g, cr = abs( n1 - n2 ), v = 1.0 - normalize( vViewPosition ).z;
        vec3 ice = mix( diffuseColor.rgb * vec3( 0.62, 0.86, 1.06 ), vec3( 0.55, 0.86, 1.0 ), 0.42 + 0.2 * n1 );
        ice += vec3( 0.75, 0.95, 1.0 ) * ( smoothstep( 0.022, 0.0, cr ) * 0.5 + smoothstep( 0.12, 0.0, abs( fract( ( vQ.x + vQ.y * 0.4 ) * 0.085 + n1 * 0.2 + vViewPosition.x * 0.012 ) - 0.5 ) ) * 0.2 );
        diffuseColor.rgb = mix( diffuseColor.rgb, ice, uIce );
      }`);
  };
  m.customProgramCacheKey = () => key() + ':quilt'; return m;
}

export class DreamScene {
  constructor(world, n) {
    const D = DREAMS[n], R = rng(31 + n), C = D.cloth, g = (this.group = new THREE.Group()); this.world = world; this.D = D; this.n = n; this.t = 0; this.own = [];
    g.name = 'dream'; g.position.set(ALTAR.x, ALTAR.h, ALTAR.z); this.C = C;
    this.look = { top: new THREE.Color(D.sky[0]), hor: new THREE.Color(D.sky[1]) };
    const own = (...o) => (this.own.push(...o), o[0]);
    // 하늘
    this.sky = own(skyMesh(D.sky[0], D.sky[1])); g.add(this.sky);
    // 이불
    this.u = { uR: { value: EDGE }, uIce: { value: 0 }, uQT: { value: 0 }, uDeep: { value: new THREE.Color(D.sky[0]).lerp(new THREE.Color(D.sky[1]), 0.22).multiplyScalar(1.5) } }; this.r = EDGE; this.ice = 0; this.dark = 0;
    const lowq = world.quality === 'low', qt = own(quiltTexture(C, lowq ? 512 : 1024)); qt.repeat.set(1, 1);
    { const geo = own(new THREE.CircleGeometry(EDGE, 64)); geo.rotateX(-Math.PI / 2); const p = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 13 + 0.5, p.getZ(i) / 13 + 0.5); const m = (this.quilt = new THREE.Mesh(geo, own(quiltMat(qt, this.u)))); m.receiveShadow = true; g.add(m); }
    { const mt = own(medalTexture(C, lowq ? 512 : 1024)), mat = own(makeToon({ map: mt, vertexColors: false, wx: false, rim: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })), geo = own(new THREE.CircleGeometry(5.2, 48)); geo.rotateX(-Math.PI / 2); const m = (this.medal = new THREE.Mesh(geo, mat)); m.position.y = 0.012; m.receiveShadow = true; m.renderOrder = 1; g.add(m); }
    // 요: 이불 밑의 어두운 천과, 가장자리로 늘어진 색동 자락
    { const B = new Builder(), sheet = '#231a44'; B.cyl(EDGE, EDGE, 0.05, 64, sheet, { pos: [0, -0.1, 0] });
      const N = 160, V = [], I = [], K = [], col = new THREE.Color(), rows = 6; for (let i = 0; i <= N; i++) { const a = (i / N) * TAU, wv = Math.sin(a * 23) * 0.55 + Math.sin(a * 9 + 1) * 0.5; for (let j = 0; j <= rows; j++) { const t = j / rows, q = smooth(Math.min(1, t * 1.4)); V.push(Math.sin(a) * (EDGE + q * 0.9 + wv * t * 0.8), 0.02 - Math.pow(t, 1.35) * (4.6 + Math.sin(a * 7) * 0.8), Math.cos(a) * (EDGE + q * 0.9 + wv * t * 0.8)); const st = t < 0.1 ? '#f6ecd6' : C[Math.floor((i / N) * 80) % C.length]; col.set(t < 0.1 ? st : mix(st, '#241446', t * 0.62)); K.push(col.r, col.g, col.b); } }
      for (let i = 0; i < N; i++) for (let j = 0; j < rows; j++) { const p = i * (rows + 1) + j, q = p + rows + 1; I.push(p, p + 1, q, q, p + 1, q + 1); } const geo = own(new THREE.BufferGeometry()); geo.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); geo.setIndex(I); geo.computeVertexNormals(); this.drape = new THREE.Mesh(geo, own(makeToon({ side: THREE.DoubleSide, wx: false, rim: 0.2 }))); g.add(this.drape);
      // 이불깃: 흰 테두리와 시침실
      const H = new Builder(); H.add(new THREE.TorusGeometry(EDGE, 0.2, 6, 96), '#f8efdc', { rot: [Math.PI / 2, 0, 0], scale: [1, 0.62, 1] }); this.hem = new THREE.Mesh(own(H.build()), own(makeToon({ wx: false, rim: 0.3 }))); g.add(this.hem);
      this.sheet = new THREE.Mesh(own(B.build()), this.hem.material); this.sheet.receiveShadow = true; g.add(this.sheet); }
    // 말려 드는 이불 뭉치
    { const geo = own(new THREE.BufferGeometry()), v = ROWS * (RB + 1), K = new Float32Array(v * 3), I = [], c = new THREE.Color(); for (let i = 0; i < ROWS; i++) for (let j = 0; j <= RB; j++) { c.set(C[Math.floor(i / 3) % C.length]).multiplyScalar(0.8).toArray(K, (i * (RB + 1) + j) * 3); if (i % 3 < 2 && j < RB) { const p = i * (RB + 1) + j, q = p + RB + 1; I.push(p, q, p + 1, q, q + 1, p + 1); } }
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v * 3), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(v * 3), 3)); geo.setAttribute('color', new THREE.BufferAttribute(K, 3)); geo.setIndex(I); this.rollG = geo; this.roll = new THREE.Group(); const m = new THREE.Mesh(geo, own(makeToon({ wx: false, rim: 0.35, side: THREE.DoubleSide }))), l = new THREE.Mesh(geo, propOutline({ thick: 0.03 })); m.castShadow = m.receiveShadow = true; m.frustumCulled = l.frustumCulled = false; this.roll.add(m, l); this.roll.visible = false; g.add(this.roll); }
    // 집채만 한 살림들
    { const B = new Builder(), G = new Builder(); common(B, G, C, R); SET[D.m]?.(B, G, C, R); const b = B.build(), l = G.build(), mat = own(makeToon({ wx: false, rim: 0.6 })); this.big = new THREE.Group(); if (b) { own(b); this.big.add(new THREE.Mesh(b, mat), new THREE.Mesh(b, propOutline({ thick: 0.05 }))); } if (l) { own(l); this.big.add(new THREE.Mesh(l, glowMaterial())); } g.add(this.big); }
    // 구름바다
    { const B = new Builder(), lo = mix(D.sky[1], D.sky[0], 0.55), hi = mix(D.sky[1], '#ffffff', 0.5); for (const [x, y, z, r] of [[0, 0, 0, 1], [0.95, -0.12, 0.2, 0.74], [-0.9, -0.1, 0.1, 0.8], [0.3, 0.34, -0.2, 0.62], [-1.45, -0.22, 0, 0.5]]) B.orb(r, lo, { pos: [x, y, z], scale: [1.1, 0.62, 1], color2: hi }, lowq ? 8 : 10, lowq ? 5 : 6);
      const N = lowq ? 46 : 74, o = (this.clouds = new THREE.InstancedMesh(own(B.build()), own(makeToon({ wx: false, rim: 0.5 })), N)), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0); this.puffs = []; for (let i = 0; i < N; i++) { const a = R() * TAU, r = 25 + Math.pow(R(), 0.8) * 62, s = 3 + R() * 5 + r * 0.05; this.puffs.push([a, r, -6.5 - R() * 5 - s * 0.3, s, 0.002 + R() * 0.004]); o.setMatrixAt(i, m.compose(new THREE.Vector3(Math.sin(a) * r, -8, Math.cos(a) * r), q.setFromAxisAngle(up, a), new THREE.Vector3(s, s, s))); } o.frustumCulled = false; g.add(o); }
    // 실에 매단 별
    { const N = 30, kinds = [0, 1, 2, 3], per = Math.ceil(N / 4), line = []; this.hang = []; this.stars = kinds.map((k) => { const B = new Builder(); hangStar(B, k, C); const o = new THREE.InstancedMesh(own(B.build()), glowMaterial(), per); o.frustumCulled = false; g.add(o); return o; });
      for (let i = 0; i < per * 4; i++) { const a = R() * TAU, r = 9 + R() * 26, y = 9 + R() * 13 + r * 0.1, s = 0.55 + R() * 0.75; this.hang.push({ k: i % 4, j: i >> 2, x: Math.sin(a) * r, y, z: Math.cos(a) * r, s, p: R() * TAU, w: 0.3 + R() * 0.5 }); line.push(Math.sin(a) * r, y + s * 0.5, Math.cos(a) * r, Math.sin(a) * r, 70, Math.cos(a) * r); }
      const lg = own(new THREE.BufferGeometry()); lg.setAttribute('position', new THREE.Float32BufferAttribute(line, 3)); this.lines = new THREE.LineSegments(lg, own(new THREE.LineBasicMaterial({ color: '#fff4d8', transparent: true, opacity: 0.28, fog: false, depthWrite: false }))); this.lines.frustumCulled = false; g.add(this.lines); }
    // 떠다니는 티끌
    { const N = lowq ? 70 : 150, P = new Float32Array(N * 3), A = new Float32Array(N); for (let i = 0; i < N; i++) { P[i * 3] = (R() - 0.5) * 52; P[i * 3 + 1] = R() * 16; P[i * 3 + 2] = (R() - 0.5) * 52; A[i] = R() * TAU; } const geo = own(new THREE.BufferGeometry()); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('aP', new THREE.BufferAttribute(A, 1)); const v = { gangcheori: 3.4, frostgiant: -1.1, dongjang: -0.9 }[D.m] || 0.35;
      this.motes = new THREE.Points(geo, own(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 }, uH: { value: 800 }, uC: { value: new THREE.Color(mix(D.sky[1], '#ffffff', 0.55)) }, uV: { value: v }, uK: { value: 1 } }, vertexShader: 'attribute float aP; uniform float uT, uH, uV; varying float vA; void main(){ vec3 p = position; p.y = mod(p.y + uT * uV * (0.7 + 0.5 * fract(aP * 3.7)), 16.0); p.x += sin(uT * 0.4 + aP) * 0.9; p.z += cos(uT * 0.33 + aP * 2.0) * 0.9; vA = (0.5 + 0.5 * sin(uT * 1.6 + aP * 5.0)) * smoothstep(0.0, 1.5, p.y) * smoothstep(16.0, 12.0, p.y); vec4 m = modelViewMatrix * vec4(p, 1.0); gl_PointSize = clamp(uH * 0.1 / -m.z, 1.5, 14.0); gl_Position = projectionMatrix * m; }', fragmentShader: 'uniform vec3 uC; uniform float uK; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5); gl_FragColor = vec4(uC, vA * uK * (smoothstep(0.5, 0.0, r) * 0.55 + smoothstep(0.16, 0.05, r))); \n#include <colorspace_fragment>\n}' }))); this.motes.frustumCulled = false; g.add(this.motes); }
    // 달
    this.moonTex = [0, 1, 2].map((k) => own(moonTexture(k, lowq ? 256 : 512))); this.moon = new THREE.Mesh(own(new THREE.PlaneGeometry(1, 1)), own(new THREE.MeshBasicMaterial({ map: this.moonTex[0], transparent: true, depthWrite: false, fog: false }))); this.moon.frustumCulled = false; this.moon.renderOrder = 901; this.moonMode = 0; this.moonPop = 1; this.moonK = 0; this.moonAz = 2.6; this.moonEl = 0.5; g.add(this.moon);
    this.step(0, world.camera); world.scene.add(g);
  }

  setRules(has) { this.has = has; this.iceTo = has.ice ? 1 : 0; this.darkTo = has.dark ? 1 : 0; this.ring = null; this.rTo = EDGE; this.moonFace(0); }
  // 말려 드는 이불: 서버가 준 흐름을 따라간다. now: 서버 시각
  coil(m) { this.ring = m; }
  radius(now) { const g = this.ring; return g ? g.r0 + (g.r1 - g.r0) * Math.max(0, Math.min(1, (now - g.t0) / (g.t1 - g.t0))) : EDGE; }
  moonFace(k) { if (k === this.moonMode) return; this.moonMode = k; this.moon.material.map = this.moonTex[k]; this.moonPop = 0; }

  _roll(r, t) {
    const P = this.rollG.attributes.position, N = this.rollG.attributes.normal, turn = -r / t; let q = 0;
    for (let i = 0; i < ROWS; i++) { const a = ((Math.floor(i / 3) + (i % 3) / 2) / PATCH) * TAU, s = Math.sin(a), c = Math.cos(a), lump = 1 + Math.sin(a * 17) * 0.05 + Math.sin(a * 7 + 2) * 0.05; for (let j = 0; j <= RB; j++, q++) { const b = (j / RB) * TAU + turn, cb = Math.cos(b), sb = Math.sin(b), R = r + t * 0.6 + cb * t * lump; P.setXYZ(q, s * R, (t * 0.96 + sb * t * lump) * 0.66, c * R); N.setXYZ(q, s * cb, sb, c * cb); } }
    P.needsUpdate = N.needsUpdate = true;
  }

  // now: 서버 시각(ms)
  step(dt, cam, now = 0) {
    const t = (this.t += dt), g = this.group.position; this.sky.position.set(cam.position.x - g.x, cam.position.y - g.y, cam.position.z - g.z);
    this.dark = ease(this.dark, this.darkTo || 0, 1.6, dt); this.ice = ease(this.ice, this.iceTo || 0, 1.4, dt); this.u.uIce.value = this.ice; this.u.uQT.value = t;
    const su = this.sky.material.uniforms; su.uTime.value = t; su.uDark.value = this.dark;
    // 이불
    const r = Math.min(EDGE, this.radius(now)); this.r += (r - this.r) * Math.min(1, dt * 5); const on = this.r < EDGE - 0.12, th = 0.35 + (EDGE - this.r) * 0.062;
    this.u.uR.value = on ? this.r + th * 0.6 : EDGE; this.roll.visible = on; this.hem.visible = !on; if (on && Math.abs(this.r - (this._rr || 0)) > 0.012) { this._rr = this.r; this._roll(this.r, th); }
    // 구름과 별
    if ((this._ct = (this._ct || 0) - dt) <= 0 || !dt) { this._ct = 0.05; const m = this._m ||= new THREE.Matrix4(), q = this._q ||= new THREE.Quaternion(), p = this._p ||= new THREE.Vector3(), s = this._s ||= new THREE.Vector3(), e = this._e ||= new THREE.Euler(); this.puffs.forEach(([a, R, y, k, w], i) => { const b = a + t * w; this.clouds.setMatrixAt(i, m.compose(p.set(Math.sin(b) * R, y + Math.sin(t * 0.3 + i) * 0.5, Math.cos(b) * R), q.setFromEuler(e.set(0, b, 0)), s.setScalar(k * (1 + Math.sin(t * 0.4 + i * 1.7) * 0.03)))); }); this.clouds.instanceMatrix.needsUpdate = true;
      for (const x of this.hang) this.stars[x.k].setMatrixAt(x.j, m.compose(p.set(x.x, x.y + Math.sin(t * x.w + x.p) * 0.35, x.z), q.setFromEuler(e.set(0, t * x.w + x.p, Math.sin(t * 0.7 + x.p) * 0.14)), s.setScalar(x.s))); for (const o of this.stars) o.instanceMatrix.needsUpdate = true; }
    this.big.position.y = Math.sin(t * 0.35) * 0.35; const mu = this.motes.material.uniforms; mu.uT.value = t; mu.uH.value = innerHeight; mu.uK.value = 1 - this.dark * 0.85; this.lines.material.opacity = 0.28 * (1 - this.dark); for (const o of this.stars) o.visible = this.dark < 0.7; this.clouds.visible = this.big.visible = this.dark < 0.97;
    // 달: 노래할 때는 보는 쪽 이불 너머에서 얼굴을 내민다. 그 밖에는 하늘 한쪽에서 잔다
    this.moonPop = Math.min(1, this.moonPop + dt * 3.4); this.moonK = ease(this.moonK, this.has?.mugung ? 1 : 0, 1.2, dt); const f = this._f ||= new THREE.Vector3(); cam.getWorldDirection(f); const az = Math.atan2(f.x, f.z) + 0.34, k = this.moonK, wake = this.moonMode ? 1 : 0; this.moonUp = ease(this.moonUp ?? 0, wake, 5, dt);
    let da = ((az - this.moonAz + Math.PI * 3) % TAU) - Math.PI; this.moonAz += da * Math.min(1, dt * (wake ? 7 : 2.2)) * k; if (k < 0.01) this.moonAz = 2.6; const pitch = Math.asin(f.y), el = 0.42 * (1 - k) + (pitch + 0.2 + this.moonUp * 0.055) * k, d = 150, pop = 1 + Math.sin(this.moonPop * Math.PI) * 0.16 * (1 - this.moonPop) * 2, size = (52 * (1 - k) + (48 + this.moonUp * 26) * k) * pop, mo = this.moon; mo.position.set(cam.position.x - g.x + Math.sin(this.moonAz) * Math.cos(el) * d, cam.position.y - g.y + Math.sin(el) * d, cam.position.z - g.z + Math.cos(this.moonAz) * Math.cos(el) * d); mo.quaternion.copy(cam.quaternion); mo.rotateZ(Math.sin(t * (this.moonMode === 1 ? 4.6 : 0.6)) * (this.moonMode === 1 ? 0.12 : 0.05)); mo.scale.set(size, size * (1 + (this.moonMode === 1 ? Math.sin(t * 9.2) * 0.035 : 0)), 1); mo.material.opacity = 1 - this.dark * 0.35;
  }

  // 세계의 빛을 꿈의 빛으로. 어두운 꿈에서는 카메라에서 먼 것이 모두 잠긴다. dist: 카메라와 나 사이
  grade(w, dist) {
    const u = w.scene.fog, k = this.dark; if (k < 0.004) return; const c = this._dc ||= new THREE.Color('#080616'); u.color.lerp(c, k); u.near += (dist + 1.2 - u.near) * k; u.far += (dist + 9.5 - u.far) * k; w.sun.intensity *= 1 - 0.5 * k; w.hemi.intensity *= 1 - 0.34 * k;
  }
  get mood() { const L = this.look; return (this._mood ||= { top: L.top, hor: L.hor, sun: new THREE.Color('#fff0e4'), cl: L.hor, cs: L.top, k: 1, day: 0.36, fog: [64, 230], hemi: L.hor.clone().lerp(new THREE.Color('#ffffff'), 0.62) }); }

  dispose() { this.group.removeFromParent(); this.clouds.dispose(); for (const o of this.stars) o.dispose(); for (const o of this.own) { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } else o.dispose?.(); } }
}

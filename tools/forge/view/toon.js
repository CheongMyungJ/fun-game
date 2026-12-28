// 만화풍 인물: 같은 옷을 두 단 그늘로, 얼굴과 앞머리는 VRoid 표본(CC0), 묶은 머리와 머리띠는 새로
import * as THREE from 'three'; import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'; import { mergeVertices, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'; import { loadPack, tex } from './real.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
// 두 단 그늘 재질. shade: 그늘 빛깔(곱), rim: 가장자리 빛
export function cel(o, u = {}) {
  const m = new THREE.MeshLambertMaterial(o); m.userData.u = { shadeC: { value: new THREE.Color(u.shade ?? 0x8f8fc4) }, edge: { value: u.edge ?? 0.06 }, soft: { value: u.soft ?? 0.035 }, rimK: { value: u.rim ?? 0.35 }, metalK: { value: u.metal ?? 0 }, flatN: { value: u.flat ?? 0 }, hairK: { value: u.hair ?? 0 }, eyeK: { value: u.eye ?? 0 } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, m.userData.u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp; varying vec3 vWn; ${u.ao ? 'attribute float ao; varying float vAo2;' : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvWp = (modelMatrix * vec4(position, 1.0)).xyz; vWn = normalize(mat3(modelMatrix) * normal); ${u.ao ? 'vAo2 = ao;' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform vec3 shadeC; uniform float edge, soft, rimK, metalK, flatN, hairK, eyeK; varying vec3 vWp; varying vec3 vWn; ${u.ao ? 'varying float vAo2;' : ''} float cel_l; float cel_s; ${u.orm ? 'uniform sampler2D ormT;' : ''}
      vec3 RGB2HSV(vec3 c){vec4 K=vec4(0.,-1./3.,2./3.,-1.);vec4 p=mix(vec4(c.bg,K.wz),vec4(c.gb,K.xy),step(c.b,c.g));vec4 q=mix(vec4(p.xyw,c.r),vec4(c.r,p.yzx),step(p.x,c.r));float d=q.x-min(q.w,q.y);return vec3(abs(q.z+(q.w-q.y)/(6.*d+1e-6)),d/(q.x+1e-6),q.x);} vec3 HSV2RGB(vec3 c){vec3 p=abs(fract(c.xxx+vec3(1.,2./3.,1./3.))*6.-3.);return c.z*mix(vec3(1.),clamp(p-1.,0.,1.),c.y);}`)
      .replace('#include <lights_lambert_pars_fragment>', `varying vec3 vViewPosition; struct LambertMaterial { vec3 diffuseColor; float specularStrength; };
        void RE_Direct_Cel(const in IncidentLight L, const in vec3 P, const in vec3 N, const in vec3 V_, const in vec3 cN, const in LambertMaterial M, inout ReflectedLight R) { cel_l = max(cel_l, dot(N, L.direction)); cel_s = max(cel_s, max(L.color.r, L.color.g)); }
        void RE_IndirectDiffuse_Cel(const in vec3 i, const in vec3 P, const in vec3 N, const in vec3 V_, const in vec3 cN, const in LambertMaterial M, inout ReflectedLight R) {}
        #define RE_Direct RE_Direct_Cel
        #define RE_IndirectDiffuse RE_IndirectDiffuse_Cel`)
      .replace('#include <lights_fragment_begin>', 'cel_l = -1.0; cel_s = 0.0;\n#include <lights_fragment_begin>')
      .replace('#include <opaque_fragment>', `
        vec3 base = diffuseColor.rgb; vec3 v = normalize(vViewPosition); float sh = smoothstep(0.15, 0.75, cel_s / ${(u.sun ?? 3).toFixed(2)});
        float ao1 = 1.0; ${u.orm ? 'vec3 om = texture2D(ormT, vMapUv).rgb; ao1 = om.r;' : ''} ${u.ao ? 'ao1 = vAo2;' : ''}
        float l = cel_l + (ao1 - 0.62) * 0.55 * ${u.orm || u.ao ? '1.0' : '0.0'}; float lit = min(smoothstep(edge - soft, edge + soft, l), sh); float deep = smoothstep(-0.42, -0.34, l + (sh - 1.0) * 0.12);
        vec3 c = base * mix(shadeC * mix(0.72, 1.0, deep), vec3(1.0), lit);
        ${u.orm ? 'float mt = om.b * metalK; if (mt > 0.05) { float r = dot(reflect(-v, normal), normalize(vec3(-0.35, 0.8, 0.5))); vec3 mc = base * (0.42 + 0.75 * smoothstep(0.15, 0.22, r) + 1.3 * smoothstep(0.80, 0.84, r)); c = mix(c, mc * mix(0.62, 1.0, lit), mt); } float gl = smoothstep(0.93, 0.95, dot(reflect(-v, normal), normalize(vec3(-0.45, 0.75, 0.45)))) * (1.0 - smoothstep(0.3, 0.6, om.g)); c += gl * 0.30 * lit;' : ''}
        ${u.hair ? '' : '#if 0'}
        if (hairK > 0.0) { vec3 up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz); float d = dot(normalize(normal + up * 0.0), up) + dot(v, up) * 0.6; float w = 0.030 * sin(vMapUv.x * 90.0) + 0.018 * sin(vMapUv.x * 210.0); float ring = smoothstep(0.030, 0.0, abs(d - 0.46 + w) - 0.018) * smoothstep(-0.1, 0.5, dot(normal, v)); c += ring * vec3(0.20, 0.25, 0.42) * hairK * mix(0.35, 1.0, lit); }
        ${u.hair ? '' : '#endif'}
        float fr = pow(1.0 - saturate(dot(normal, v)), 3.0); c += smoothstep(0.45, 0.60, fr) * rimK * mix(vec3(0.35, 0.45, 0.8) * 0.5, vec3(1.0, 0.92, 0.78), lit) * (0.25 + base);
        gl_FragColor = vec4(c, diffuseColor.a);`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (flatN > 0.0) normal = normalize(mix(normal, normalize(vNormal), flatN));');
    if (u.eye) s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nvec3 hs = RGB2HSV(diffuseColor.rgb); hs.x = 0.075; hs.y *= 0.95; hs.z = pow(hs.z, 1.25); diffuseColor.rgb = HSV2RGB(hs);');
    if (u.orm) s.uniforms.ormT = { value: u.orm };
  }; m.customProgramCacheKey = () => JSON.stringify([Object.keys(u).filter((k) => u[k]), u.sun]); return m;
}
// 외곽선: 겉을 조금 부풀린 뒷면. 같은 자리 점은 방향을 고르게
export function outline(g, w, color, C, H) {
  const p = g.attributes.position, n = g.attributes.normal, K = new Map(), o = new Float32Array(p.count * 3); const key = (i) => `${Math.round(p.getX(i) * 5e3)},${Math.round(p.getY(i) * 5e3)},${Math.round(p.getZ(i) * 5e3)}`; for (let i = 0; i < p.count; i++) { const k = key(i), a = K.get(k) || V(0, 0, 0); a.add(V(n.getX(i), n.getY(i), n.getZ(i))); K.set(k, a); } for (let i = 0; i < p.count; i++) { const a = K.get(key(i)).clone().normalize(); o.set([a.x, a.y, a.z], i * 3); }
  const h = g.clone(); h.setAttribute('on', new THREE.BufferAttribute(o, 3)); return new THREE.Mesh(h, new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { w: { value: w }, c: { value: new THREE.Color(color) }, t: { value: g.userData.map || null }, k: { value: g.userData.map ? 1 : 0 } }, vertexShader: 'attribute vec3 on; uniform float w; varying vec2 u; void main(){u=uv; vec4 p=modelViewMatrix*vec4(position,1.); vec3 n=normalize(normalMatrix*on); float s=clamp(-p.z,.6,9.)*projectionMatrix[1][1]; p.xyz+=n*w*(-p.z)/projectionMatrix[1][1]*clamp(3.2/(-p.z),.55,1.6); gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform vec3 c; uniform sampler2D t; uniform float k; varying vec2 u; void main(){vec3 b=k>.5?texture2D(t,u).rgb*.22+c*.4:c; gl_FragColor=vec4(b,1.);}' }));
}
function lock(pts, w, th, seg = 18) {
  const c = new THREE.CatmullRomCurve3(pts), ps = [], ix = [], uv = [], R = 8; let N = null; for (let i = 0; i <= seg; i++) { const t = i / seg, q = c.getPoint(t), T = c.getTangent(t); if (!N) N = V(0, 0, -1).addScaledVector(T, T.z).normalize(); else N.addScaledVector(T, -N.dot(T)).normalize(); const B = T.clone().cross(N), k = Math.pow(Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.84)), 0.75) * (1 - 0.15 * t); for (let j = 0; j <= R; j++) { const a = j / R * Math.PI * 2, x = Math.cos(a) * w * k, y = Math.sin(a) * th * k; ps.push(q.x + B.x * x + N.x * y, q.y + B.y * x + N.y * y, q.z + B.z * x + N.z * y); uv.push(j / R * 0.4, t); } }
  for (let i = 0; i < seg; i++) for (let j = 0; j < R; j++) { const a = i * (R + 1) + j; ix.push(a, a + R + 1, a + 1, a + 1, a + R + 1, a + R + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(ps, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
export async function toonChar({ C, sun, Q, base = Q.get('pack') || '/pack' }) {
  const { J, G } = await loadPack(base, 'real'), g = new THREE.Group(), sI = sun.intensity, H = innerHeight; const add = (geo, m, o = {}) => { const a = new THREE.Mesh(geo, m); a.castShadow = a.receiveShadow = true; Object.assign(a, o); g.add(a); return a; }; const LW = 0.0021;
  const cut = (geo, R, drop) => { const I = geo.index.array, L = []; for (const k in R) if (!drop.includes(k)) L.push(I.slice(R[k][0], R[k][0] + R[k][1])); const o = new Uint32Array(L.reduce((a, b) => a + b.length, 0)); let q = 0; for (const a of L) { o.set(a, q); q += a.length; } geo.setIndex(new THREE.BufferAttribute(o, 1)); return geo; };
  if (J.parts.cloth.ranges) cut(G.cloth, J.parts.cloth.ranges, ['band']);
  for (const w of ['cloth', 'hard']) { const [b, n, r] = await Promise.all([tex(`${base}/${w}_${Q.get('flat') || 'flat'}.jpg`, 1), tex(`${base}/${w}_normal.jpg`), tex(`${base}/${w}_orm.jpg`)]); const m = cel({ map: b, normalMap: n, normalScale: new THREE.Vector2(w === 'cloth' ? 0.75 : 0.5, w === 'cloth' ? 0.75 : 0.5), side: w === 'cloth' ? THREE.DoubleSide : THREE.FrontSide }, { orm: r, sun: sI, metal: w === 'hard' ? 1 : 0, shade: 0x8683bd, rim: 0.4, edge: 0.10, soft: 0.05 }); add(G[w], m); G[w].userData.map = b; g.add(outline(G[w], LW, 0x120c18, C, H)); }
  // 손: 만화 살빛
  { const s = G.skin, p = s.attributes.position, I = s.index.array, L = []; for (let i = 0; i < I.length; i += 3) if (p.getY(I[i]) < 1.2 || (p.getY(I[i]) < 1.57 && Math.abs(p.getX(I[i])) < 0.11 && p.getZ(I[i]) > 0)) L.push(I[i], I[i + 1], I[i + 2]); s.setIndex(L); add(s, cel({ color: 0xf6d6c2 }, { sun: sI, shade: 0xe4adae, rim: 0.25, ao: 1, edge: 0.02 })); g.add(outline(s, LW * 0.8, 0x5a2a2a, C, H)); }
  // 머리
  const gl = await new GLTFLoader().loadAsync('/HairSample_Male.glb'); gl.scene.updateMatrixWorld(true); const eyes = []; const L = []; gl.scene.traverse((o) => { if (o.isMesh) L.push(o); }); const K = 1.17, W = new THREE.Matrix4();
  { const b = new THREE.Box3(); for (const o of L) if (/EyeIris/.test(o.material.name)) b.expandByObject(o); const c = b.getCenter(V(0, 0, 0)); W.makeTranslation(-c.x, -c.y, -c.z).premultiply(new THREE.Matrix4().makeRotationY(Math.PI)).premultiply(new THREE.Matrix4().makeScale(K, K, K)).premultiply(new THREE.Matrix4().makeRotationY(0.13)).premultiply(new THREE.Matrix4().makeTranslation(J.O[0], J.O[1] - 0.012, J.O[2] + 0.012)); }
  const hairT = L.find((o) => /HAIR/.test(o.material.name)).material.map; const HL = [];
  for (const o of L) {
    const nm = o.material.name; if (/CLOTH|EyeExtra/.test(nm)) continue; let geo = o.geometry.clone(); const mi = o.morphTargetDictionary || {}, inf = {}; for (const k in mi) { if (/BRW_Angry$/.test(k)) inf[mi[k]] = 0.45; if (/EYE_Angry$/.test(k)) inf[mi[k]] = 0.35; if (/MTH_Close|MTH_Small$/.test(k)) inf[mi[k]] = 0.0; }
    if (geo.morphAttributes.position) { const p = geo.attributes.position; for (const k in inf) { const d = geo.morphAttributes.position[k]; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + d.getX(i) * inf[k], p.getY(i) + d.getY(i) * inf[k], p.getZ(i) + d.getZ(i) * inf[k]); } geo.morphAttributes = {}; }
    geo.applyMatrix4(o.matrixWorld); geo.applyMatrix4(W); const p = geo.attributes.position;
    if (/Body/.test(nm)) { const I = geo.index.array, q = []; for (let i = 0; i < I.length; i += 3) { const ok = [0, 1, 2].every((j) => { const x = p.getX(I[i + j]), y = p.getY(I[i + j]); return y > 1.50 && Math.abs(x) < Math.min(0.08, 0.03 + (y - 1.50) * 0.8); }); if (ok) q.push(I[i], I[i + 1], I[i + 2]); } if (!q.length) continue; geo.setIndex(q); }
    // 쓰이는 점만 남긴다(여러 재질이 점을 함께 쓴다)
    { const I = geo.index.array, M = new Map(), q = []; const at = {}; for (const k of ['position', 'normal', 'uv']) at[k] = []; for (const i of I) { if (!M.has(i)) { M.set(i, M.size); for (const k in at) { const a = geo.attributes[k]; for (let j = 0; j < a.itemSize; j++) at[k].push(a.getComponent(i, j)); } } q.push(M.get(i)); } geo = new THREE.BufferGeometry(); for (const k in at) geo.setAttribute(k, new THREE.Float32BufferAttribute(at[k], k === 'uv' ? 2 : 3)); geo.setIndex(q); }
    const map = o.material.map; const tint = /Brow|Eyelash|Eyeline/.test(nm) ? 0x3a2a34 : 0xffffff; const skin = /SKIN/.test(nm), hair = /HAIR/.test(nm), T = { map, side: THREE.DoubleSide, alphaTest: skin || hair ? 0.5 : 0, transparent: !(skin || hair), depthWrite: skin || hair, color: tint };
    if (hair) HL.push(geo);
    else if (skin) { // 얼굴 그늘을 깨끗하게: 법선을 둥근 공 쪽으로 눕힌다
      const n = geo.attributes.normal, pp = geo.attributes.position, c = V(J.O[0], J.O[1] - 0.02, J.O[2] - 0.10); if (/Face/.test(nm)) for (let i = 0; i < n.count; i++) { const s = V(pp.getX(i), pp.getY(i), pp.getZ(i)).sub(c); s.y *= 0.45; s.normalize(); const a = V(n.getX(i), n.getY(i), n.getZ(i)).lerp(s, 0.80).normalize(); n.setXYZ(i, a.x, a.y, a.z); }
      add(geo, cel(T, { sun: sI, shade: 0xecb9bb, rim: 0.12, edge: -0.05, soft: 0.03 })); if (/Body/.test(nm) || /Face_00_SKIN/.test(nm)) g.add(outline(geo, LW * 0.75, 0x5a2a2a, C, H)); }
    else { const iris = /EyeIris/.test(nm), m = /EyeWhite|EyeIris|Highlight|Mouth/.test(nm) ? cel(T, { sun: sI, shade: 0xc4c0dc, rim: 0, eye: iris ? 1 : 0, edge: -0.6 }) : new THREE.MeshBasicMaterial(T); const ord = /Mouth/.test(nm) ? 1 : /White/.test(nm) ? 2 : iris ? 3 : /Highlight/.test(nm) ? 5 : /Eyelash|Eyeline/.test(nm) ? 4 : 6; m.polygonOffset = true; m.polygonOffsetFactor = -ord * 0.5; add(geo, m, { castShadow: false, receiveShadow: false, renderOrder: ord }); }
  }
  { const geo = mergeGeometries(HL); add(geo, cel({ map: hairT, side: THREE.DoubleSide, alphaTest: 0.5, color: 0xc8c6de }, { sun: sI, shade: 0x6d6a9c, rim: 0.3, hair: 1, edge: 0.12 })); g.add(outline(geo, LW * 0.8, 0x07060c, C, H)); }
  // 묶은 머리와 머리띠
  const LK = [];
  const at = V(J.O[0] - 0.015, J.O[1] + 0.088, J.O[2] - 0.215), hm = cel({ map: hairT, color: 0xc8c6de, side: THREE.DoubleSide }, { sun: sI, shade: 0x6d6a9c, rim: 0.3, hair: 0.8, edge: 0.12 }), R = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  for (let k = 0; k < 17; k++) { const a = (k / 17) * 6.283, x = Math.cos(a), y = Math.sin(a), sp = 0.55 + R() * 0.6, len = 0.44 + R() * 0.2; const geo = lock([at.clone().add(V(x * 0.012, y * 0.012, 0.01)), at.clone().add(V(x * 0.04, 0.045 + y * 0.028, -0.065)), at.clone().add(V(x * 0.075 * sp, -0.05 + y * 0.03, -0.12 - 0.02 * y)), at.clone().add(V(x * 0.085 * sp + 0.02, -len * 0.55, -0.13 + 0.03 * Math.sin(k))), at.clone().add(V(x * 0.06 * sp + 0.05 + R() * 0.03, -len, -0.10 - R() * 0.05))], 0.024 + R() * 0.012, 0.012); LK.push(geo); }
  for (const s of [-1, 1]) for (let k = 0; k < 2; k++) { const o = V(J.O[0] + s * (0.088 - k * 0.006), J.O[1] + 0.05, J.O[2] - 0.045 - k * 0.03), geo = lock([o, o.clone().add(V(s * 0.018, -0.06, 0.012)), o.clone().add(V(s * 0.02, -0.15, 0.014)), o.clone().add(V(s * (0.006 - k * 0.01), -0.25 - k * 0.04, 0.022))], 0.012, 0.007, 14); LK.push(geo); }
  { const geo = mergeGeometries(LK); add(geo, hm); g.add(outline(geo, LW * 0.8, 0x07060c, C, H)); }
  const red = cel({ color: 0xc92a2a, side: THREE.DoubleSide }, { sun: sI, shade: 0x8a5a86, rim: 0.3 });
  { const geo = new THREE.TorusGeometry(0.021, 0.010, 8, 18); geo.translate(at.x, at.y + 0.004, at.z - 0.004); add(geo, red); g.add(outline(geo, LW * 0.8, 0x3a0810, C, H)); for (const s of [-1, 1]) { const c = new THREE.CatmullRomCurve3([at.clone(), at.clone().add(V(s * 0.05, 0.0, -0.05)), at.clone().add(V(s * 0.07, -0.16, -0.09)), at.clone().add(V(s * 0.045 + 0.02, -0.34, -0.12)), at.clone().add(V(s * 0.08 + 0.03, -0.5, -0.09))]), n = 26, ps = [], ix = [], uv = []; for (let i = 0; i <= n; i++) { const t = i / n, q = c.getPoint(t), a = 0.6 * Math.sin(t * 6 + s), w = 0.014 * (0.5 + 0.7 * t); for (const e of [-1, 1]) { ps.push(q.x + Math.cos(a) * w * e, q.y, q.z + Math.sin(a) * w * e); uv.push(e, t); } } for (let i = 0; i < n; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(ps, 3)); gg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); gg.setIndex(ix); gg.computeVertexNormals(); add(gg, red); } }
  return g;
}

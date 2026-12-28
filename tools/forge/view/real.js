// 실사풍 인물: 구운 그림 세 장 + 살갗(빛이 스미는 가장자리) + 머리카락(결을 따라 도는 윤기)
import * as THREE from 'three';
const TL = new THREE.TextureLoader();
export const tex = async (u, srgb, o = {}) => { const t = await TL.loadAsync(u); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; Object.assign(t, o); return t; };
const K = { float32: Float32Array, uint32: Uint32Array };
export function geo(P, bin) {
  const g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(P)) { if (!Array.isArray(a)) continue; const arr = new K[a[2]](bin, a[0], a[1]); if (k === 'index') g.setIndex(new THREE.BufferAttribute(arr, 1)); else g.setAttribute(k, new THREE.BufferAttribute(arr, a[3])); } return g;
}
export async function loadPack(base, name) { const J = await (await fetch(`${base}/${name}.json`)).json(), bin = await (await fetch(`${base}/${name}.bin`)).arrayBuffer(); const G = {}; for (const k in J.parts) G[k] = geo(J.parts[k], bin); return { J, G }; }
export async function realChar(base = '/pack', face = false) {
  const { J, G } = await loadPack(base, 'real'); const g = new THREE.Group(); g.userData = J;
  const pbr = async (w, o = {}) => { const [b, n, r] = await Promise.all([tex(`${base}/${w}_base.jpg`, 1), tex(`${base}/${w}_normal.jpg`), tex(`${base}/${w}_orm.jpg`)]); r.channel = 0; const m = new THREE.MeshPhysicalMaterial({ map: b, normalMap: n, aoMap: r, roughnessMap: r, metalnessMap: r, metalness: 1, roughness: 1, aoMapIntensity: 1, side: THREE.DoubleSide, ...o }); return m; };
  const add = (k, m, o = {}) => { const a = new THREE.Mesh(G[k], m); a.castShadow = a.receiveShadow = true; Object.assign(a, o); g.add(a); return a; };
  if (!face) { const cm = await pbr('cloth', { sheen: 0.35, sheenRoughness: 0.55, sheenColor: new THREE.Color(0.25, 0.3, 0.42) }); weave(cm); add('cloth', cm); add('hard', await pbr('hard', { side: THREE.FrontSide })); }
  // 살갗
  const sm = new THREE.MeshPhysicalMaterial({ map: await tex(`${base}/skin.jpg`, 1), normalMap: await tex(`${base}/skin_normal.jpg`), normalScale: new THREE.Vector2(0.34, 0.34), roughness: 0.52, metalness: 0, specularIntensity: 0.75, color: new THREE.Color(1.06, 0.97, 0.93) });
  sm.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float ao; attribute float scalp; varying float vAo2; varying float vScalp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAo2 = ao; vScalp = scalp;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAo2; varying float vScalp;')
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.035,0.026,0.022), vScalp * 0.92);')
      .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
        void RE_Direct_Skin(const in IncidentLight L, const in vec3 P, const in vec3 N, const in vec3 V, const in vec3 cN, const in PhysicalMaterial M, inout ReflectedLight R) {
          float d = dot(N, L.direction); vec3 w = vec3(0.40, 0.17, 0.10); vec3 wrap = clamp((vec3(d) + w) / (1.0 + w), 0.0, 1.0); wrap = mix(wrap, wrap * wrap, 0.35);
          R.directDiffuse += wrap * L.color * BRDF_Lambert(M.diffuseColor);
          vec3 irr = saturate(d) * L.color; R.directSpecular += irr * (0.75 * BRDF_GGX(L.direction, V, N, M) + 0.25 * (M.specularF90 * 0.0 + BRDF_GGX(L.direction, V, N, M)));
        }
        #undef RE_Direct
        #define RE_Direct RE_Direct_Skin`)
      .replace('#include <aomap_fragment>', 'vec3 aoc = pow(vec3(vAo2), vec3(0.82, 1.02, 1.08)); reflectedLight.indirectDiffuse *= aoc; reflectedLight.indirectSpecular *= vAo2 * vAo2; reflectedLight.directDiffuse *= mix(vec3(1.0), aoc, 0.35);');
  };
  add('skin', sm);
  const em = new THREE.MeshPhysicalMaterial({ map: await tex(`${base}/eye.png`, 1), transparent: false, alphaTest: 0.5, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03, color: new THREE.Color(0.8, 0.78, 0.76) }); em.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vE;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvE = position;'); s.uniforms.eyeC = { value: new THREE.Vector4(J.O[1], J.O[2], 0, 0) }; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vE; uniform vec4 eyeC;').replace('#include <map_fragment>', '#include <map_fragment>\nfloat ey = (vE.y - eyeC.x) / 0.012; float ea = (1.0 - 0.72 * smoothstep(-0.12, 0.62, ey)) * (1.0 - 0.35 * smoothstep(-0.2, -0.7, ey)); diffuseColor.rgb = pow(diffuseColor.rgb, vec3(1.15)) * ea;').replace('#include <aomap_fragment>', 'reflectedLight.indirectSpecular *= 0.35 * ea; clearcoatSpecularIndirect *= 0.35 * ea; reflectedLight.indirectDiffuse *= 0.8;'); };
  add('eye', em, { castShadow: false });
  for (const [k, c] of [['lash', 0x120c0a], ['brow', 0x2a1d16]]) add(k, new THREE.MeshStandardMaterial({ map: await tex(`${base}/${k}.png`, 1), color: 0x2a2220, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 }), { castShadow: false, renderOrder: 2 });
  // 머리카락
  const st = await tex(`${base}/strands.png`, 0); st.generateMipmaps = true;
  const hm = new THREE.MeshPhysicalMaterial({ map: st, color: 0xffffff, side: THREE.DoubleSide, roughness: 0.5, alphaTest: 0.0, alphaToCoverage: true });
  hm.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 strand; attribute float shade; varying vec3 vT; varying float vShade;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvT = normalize(normalMatrix * strand); vShade = shade;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vT; varying float vShade; float hh; float hv;')
      .replace('#include <map_fragment>', 'vec4 q = texture2D(map, vMapUv); hv = q.r; hh = q.g; float dw = fwidth(q.a); diffuseColor.a = clamp((q.a - 0.34) / max(dw, 0.001) + 0.5, 0.0, 1.0); if (diffuseColor.a < 0.02) discard; float root = smoothstep(1.0, 0.8, vMapUv.y); diffuseColor.rgb = mix(vec3(0.0035,0.0030,0.0032), vec3(0.026,0.019,0.016), hv * hv) * vShade * (0.55 + 0.45 * root) * (0.55 + 0.45 * hh);')
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal; float faceDirection = 1.0; if (dot(normal, normalize(vViewPosition)) < 0.0) normal = normalize(normal - 1.6 * dot(normal, normalize(vViewPosition)) * normalize(vViewPosition));')
      .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
        float lobe(vec3 T, vec3 N, vec3 H, float sh, float e) { vec3 t = normalize(T + N * sh); float d = dot(t, H); return smoothstep(-1.0, 0.0, d) * pow(max(0.0, 1.0 - d * d), e * 0.5); }
        void RE_Direct_Hair(const in IncidentLight L, const in vec3 P, const in vec3 N, const in vec3 V, const in vec3 cN, const in PhysicalMaterial M, inout ReflectedLight R) {
          float d = saturate(dot(N, L.direction) * 0.7 + 0.3); vec3 H = normalize(L.direction + V); float s = (hv - 0.5) * 0.28;
          R.directDiffuse += d * L.color * BRDF_Lambert(M.diffuseColor) * 1.2;
          float at = saturate(dot(N, L.direction) * 1.4 + 0.25);
          R.directSpecular += at * L.color * (0.030 * lobe(vT, N, H, s - 0.09, 190.0) * vec3(0.9, 0.95, 1.0) + 0.024 * (0.2 + 0.8 * hv * hh) * lobe(vT, N, H, s + 0.11, 60.0) * vec3(0.8, 0.55, 0.42));
          float bk = pow(saturate(dot(-L.direction, V)), 6.0) * saturate(1.0 - abs(dot(N, L.direction))); R.directSpecular += bk * L.color * 0.10 * vec3(1.0, 0.55, 0.3) * hv;
        }
        #undef RE_Direct
        #define RE_Direct RE_Direct_Hair`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectSpecular *= 0.10 * hh; reflectedLight.indirectDiffuse *= 0.7;');
  };
  add('hair', hm); return g;
}
// 옷감의 올: 가까이서만 보이는 잔무늬를 굴곡과 색에 더한다
function weave(m) {
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      vec2 wv = vMapUv * 1500.0; float fw = max(fwidth(wv.x), fwidth(wv.y)); float wk = 1.0 - smoothstep(0.25, 0.9, fw); float wt = sin((wv.x + wv.y) * 3.14159) * sin((wv.x - wv.y) * 3.14159); diffuseColor.rgb *= 1.0 + wt * 0.16 * wk; roughnessFactor = clamp(roughnessFactor + wt * 0.08 * wk, 0.05, 1.0);`);
  };
}

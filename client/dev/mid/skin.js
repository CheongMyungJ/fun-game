// 새 살갗 재질: 만화처럼 고운 두 단 그늘에 살빛이 스미는 경계, 콧대와 입술의 윤기, 또렷한 눈빛
import * as THREE from 'three';
export function skinMat(map, u = {}) {
  const m = new THREE.MeshLambertMaterial({ map, vertexColors: true, alphaTest: 0.32 });
  m.userData.u = { uC: { value: new THREE.Vector3(0, 0.02, -0.02) }, uSm: { value: u.smooth ?? 0.35 }, uGl: { value: u.gloss ?? 1 } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, m.userData.u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aFace; varying vec3 vFace; varying vec3 vRnd; uniform vec3 uC;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFace = aFace; vec3 q = position - uC; q.y *= 0.55; vRnd = normalMatrix * normalize(q);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFace; varying vec3 vRnd; uniform float uSm, uGl; float kL; float kS; vec3 kC; vec3 kD;')
      .replace('#include <lights_lambert_pars_fragment>', `varying vec3 vViewPosition; struct LambertMaterial { vec3 diffuseColor; float specularStrength; };
        void RE_Direct_K(const in IncidentLight L, const in vec3 P, const in vec3 N, const in vec3 V_, const in vec3 cN, const in LambertMaterial M, inout ReflectedLight R) { kL = dot(N, L.direction); kD = L.direction; kC = L.color; }
        void RE_IndirectDiffuse_K(const in vec3 i, const in vec3 P, const in vec3 N, const in vec3 V_, const in vec3 cN, const in LambertMaterial M, inout ReflectedLight R) { R.indirectDiffuse += i * RECIPROCAL_PI; }
        #define RE_Direct RE_Direct_K
        #define RE_IndirectDiffuse RE_IndirectDiffuse_K`)
      .replace('#include <color_fragment>', 'float kAo = vColor.r;')
      .replace('#include <normal_fragment_maps>', 'vec3 nD = normal; float isE = step(0.5, vFace.y); normal = normalize(mix(normal, normalize(vRnd), uSm * (1.0 - isE) * smoothstep(-0.2, 0.3, normal.z)));')
      .replace('#include <opaque_fragment>', `
        vec3 alb = diffuseColor.rgb; vec3 v = normalize(vViewPosition); float d = kL + (kAo - 0.8) * 0.35;
        float lit = smoothstep(-0.12, 0.42, d); lit = mix(lit, smoothstep(0.02, 0.24, d), 0.45); if (isE > 0.5) lit = smoothstep(-0.5, 0.3, d);
        float sh = max(max(kC.r, kC.g), 1e-4); vec3 sun = kC * RECIPROCAL_PI;
        vec3 shade = mix(vec3(0.94, 0.70, 0.66), vec3(0.96, 0.94, 0.96), isE);
        vec3 amb = reflectedLight.indirectDiffuse * mix(shade, vec3(1.0), 0.35) * mix(vec3(0.62, 0.42, 0.40), vec3(1.0), smoothstep(0.1, 0.95, kAo));
        vec3 c = alb * (amb + sun * lit);
        float band = smoothstep(0.0, 0.35, lit) * smoothstep(1.0, 0.45, lit) * (1.0 - isE); c += alb * sun * band * vec3(0.30, 0.05, 0.02);
        vec3 h = normalize(kD + v); float nh = saturate(dot(normalize(mix(nD, normal, 0.4)), h)), fr = pow(1.0 - saturate(dot(nD, v)), 3.0);
        c += sun * lit * (1.0 - isE) * uGl * (pow(nh, 12.0) * 0.05 + pow(nh, 60.0) * (0.05 + 0.75 * vFace.x)) ;
        c += (sun * 0.35 + reflectedLight.indirectDiffuse * 0.5) * fr * (1.0 - isE) * vec3(0.55, 0.50, 0.55) * 0.5;
        if (isE > 0.5) { float a = dot(nD, normalize(vec3(-0.26, 0.24, 0.94))), b = dot(nD, normalize(vec3(0.24, -0.22, 0.94))); c += (sun * 0.7 + 0.5) * (1.5 * smoothstep(0.984, 0.988, a) + 0.22 * smoothstep(0.990, 0.997, b)) * kAo; }
        gl_FragColor = vec4(c, diffuseColor.a);`);
  }; return m;
}

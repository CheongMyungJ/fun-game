// 이미 만든 모델의 겉만 갈아입힌다: 비치는 넋(trace.js), 그림자극의 오린 인형(ui/shadow.js)
import * as THREE from 'three';

const DEPTH = new THREE.MeshBasicMaterial({ colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 4 }); DEPTH.transparent = true;
// 뼈를 따르는 꼭짓점 셈. vY 는 발에서 잰 높이
const VERT = `#include <common>
  #include <skinning_pars_vertex>
  uniform float uTime, uY, uWave; varying vec3 vN, vV, vC; varying float vY; varying vec2 vU;
  void main() {
    #include <skinbase_vertex>
    #include <beginnormal_vertex>
    #include <skinnormal_vertex>
    #include <begin_vertex>
    #include <skinning_vertex>
    vec4 w = modelMatrix * vec4( transformed, 1.0 ); vY = w.y - uY; w.x += sin( vY * 5.0 - uTime * 1.6 ) * uWave * ( 1.0 - smoothstep( 0.0, 0.9, vY ) );
    vec4 mv = viewMatrix * w; vN = normalize( mat3( viewMatrix ) * mat3( modelMatrix ) * objectNormal ); vV = isOrthographic ? vec3( 0.0, 0.0, 1.0 ) : normalize( -mv.xyz );
    #ifdef USE_COLOR
      vC = color;
    #else
      vC = vec3( 0.8 );
    #endif
    vU = uv; gl_Position = projectionMatrix * mv;
  }`;
const HEAD = `uniform float uTime, uA, uTop, uH, uB; uniform vec3 uC, uHi; uniform sampler2D uMap; varying vec3 vN, vV, vC; varying float vY; varying vec2 vU;
  void main() {
    float f = 1.0 - abs( dot( normalize( vN ), normalize( vV ) ) ); vec3 base = vC;
    #ifdef FACE
      if ( vU.x < 1.5 ) base *= texture2D( uMap, vU ).rgb;          // 1.5 를 넘는 자리는 구운 옷(wear.js)이라 빛깔이 정점에 있다
    #endif
    float lum = dot( base, vec3( 0.32, 0.52, 0.16 ) );`;
// 넋: 테두리는 밝고 속은 옅다. 발치는 안개처럼 풀어지고, 떠날 때(uTop 0→1)는 발부터 빛이 되어 풀린다
const SOUL = HEAD + `
    float rim = pow( f, 1.9 ), up = clamp( vY / uH, 0.0, 1.2 ), flow = 0.5 + 0.5 * sin( vY * 9.0 - uTime * 1.9 + sin( vY * 3.0 + uTime * 0.7 ) * 1.6 );
    vec3 c = uC * ( 0.34 + lum * 1.05 ) + base * ( 0.16 + ( uB - 0.42 ) * 0.5 ) + uHi * ( rim * 1.15 + flow * 0.06 );
    float a = min( 1.0, uB + rim * 0.55 ) * smoothstep( 0.02, 0.5, vY ) * uA, edge = up - uTop * 1.35;
    a *= smoothstep( -0.03, 0.12, edge ); c += uHi * smoothstep( 0.2, 0.0, abs( edge - 0.05 ) ) * step( 0.001, uTop ) * 1.4;
    gl_FragColor = vec4( c, a );
    #include <colorspace_fragment>
  }`;
// 내려온 신: 제 빛깔로 물든 또렷한 몸. 밝은 쪽과 그늘이 두 겹으로 나뉘고 테두리가 타오른다(gods/godfx.js)
const GOD = HEAD + `
    vec3 n = normalize( vN ); float lit = smoothstep( 0.0, 0.34, n.y * 0.62 + n.z * 0.3 + n.x * 0.24 ), rim = pow( f, 2.4 ), up = clamp( vY / uH, 0.0, 1.2 ), flow = 0.5 + 0.5 * sin( vY * 5.0 - uTime * 7.0 + sin( vN.x * 3.0 + uTime * 2.0 ) );
    vec3 body = mix( uC, uHi, smoothstep( 0.32, 0.78, lum ) * 0.72 ); vec3 c = body * mix( 0.26, 0.92, lit ) * ( 0.36 + smoothstep( 0.0, 0.5, lum ) * 0.74 ) + uHi * ( rim * 0.9 + flow * 0.05 );
    float a = min( 1.0, uB + rim * 0.4 ) * smoothstep( 0.0, 0.55, vY ) * uA; gl_FragColor = vec4( c, a );
    #include <colorspace_fragment>
  }`;
const FRAGS = { soul: SOUL, god: GOD };
// 오린 인형: 등불이 뒤에서 비쳐, 겹친 자리마다 가는 빛이 샌다
const CUT = HEAD + `
    float rim = smoothstep( 0.62, 0.98, f ); vec3 c = mix( uC * ( 0.55 + lum * 0.9 ) + base * 0.05, uHi, rim * 0.62 ); gl_FragColor = vec4( c, uA );
    #include <colorspace_fragment>
  }`;
export function ghostMat(kind, map, colored, uTime, col, hi) {
  const see = kind !== 'cut';
  return new THREE.ShaderMaterial({
    transparent: see, depthWrite: !see, vertexColors: colored, defines: map ? { FACE: 1 } : {}, vertexShader: VERT, fragmentShader: FRAGS[kind] || CUT,
    uniforms: { uTime, uA: { value: see ? 0 : 1 }, uTop: { value: 0 }, uB: { value: 0.42 }, uH: { value: 1.7 }, uY: { value: 0 }, uWave: { value: kind === 'soul' ? 0.022 : 0 }, uC: { value: new THREE.Color(col) }, uHi: { value: new THREE.Color(hi) }, uMap: { value: map || null } },
  });
}
// 모델의 모든 겉을 갈아입히고 새 재질들을 돌려준다. soul 은 깊이만 먼저 그려 속이 겹쳐 비치지 않게 한다
export function reskin(m, kind, uTime, col, hi) {
  const mats = [], list = []; (m.group || m).traverse((o) => { if (o.isMesh) list.push(o); });
  for (const o of list) {
    o.castShadow = o.receiveShadow = false;
    if (o === m.outline || o === m.glowMesh || o.userData.outline || [].concat(o.material).some((q) => q.blending === THREE.AdditiveBlending)) { o.visible = false; o.scale.setScalar(0); continue; }
    const mat = ghostMat(kind, [].concat(o.material)[0].map, !!o.geometry.attributes.color, uTime, col, hi); mats.push(mat); o.material = mat;
    if (kind === 'cut') continue;
    const pre = o.isSkinnedMesh ? new THREE.SkinnedMesh(o.geometry, DEPTH) : new THREE.Mesh(o.geometry, DEPTH);
    if (o.isSkinnedMesh) { pre.bind(o.skeleton, o.bindMatrix); pre.boundingSphere = o.boundingSphere; }
    pre.position.copy(o.position); pre.quaternion.copy(o.quaternion); pre.scale.copy(o.scale); pre.renderOrder = 3; o.renderOrder = 3.1; o.parent.add(pre);
  }
  return mats;
}

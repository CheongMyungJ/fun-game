// 절차적 모델 공용 도구: 색칠, 지오메트리 병합 빌더, 본(뼈대) 리그, 포즈/키프레임 엔진, 모델 기반 클래스.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { noiseTexture } from '../engine/noisetex.js';

const _c1 = new THREE.Color();
const _c2 = new THREE.Color();
const _mat = new THREE.Matrix4();
const _eul = new THREE.Euler();

// ------------------------------------------------------------------ 재질(공유)
// 그림체: 셀 셰이딩(밝은 면/그늘 두 단계 + 가장 밝은 띠) + 가장자리 빛(림) + 뒤집힌 껍질 외곽선.
export const wind = { uTime: { value: 0 } };      // 엔진이 매 프레임 갱신(잎·풀 흔들림)
export const WHITE_UV = [0.5, 0.12];              // 얼굴 텍스처의 흰 칸(무늬 없는 정점용)

const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
let _ramp = null;
// 밝은 면과 그늘의 경계를 붉은 채널부터 넘겨, 경계에 살빛 같은 따뜻한 띠가 살짝 비치게 한다
export function toonRamp() {
  if (_ramp) return _ramp;
  const W = 256, data = new Uint8Array(W * 4);
  const f = (n, lo, hi) => Math.round((sstep(lo, hi, n) * 0.87 + sstep(0.6, 0.72, n) * 0.13) * 255);
  for (let i = 0; i < W; i++) {
    const n = ((i + 0.5) / W) * 2 - 1;                 // N·L
    data[i * 4] = f(n, -0.085, 0.03); data[i * 4 + 1] = f(n, -0.04, 0.035); data[i * 4 + 2] = f(n, -0.03, 0.045);
    data[i * 4 + 3] = 255;
  }
  _ramp = new THREE.DataTexture(data, W, 1, THREE.RGBAFormat);
  _ramp.minFilter = _ramp.magFilter = THREE.LinearFilter;
  _ramp.generateMipmaps = false;
  _ramp.needsUpdate = true;
  return _ramp;
}

// 모든 셀 재질이 함께 쓰는 주변 환경(엔진이 매 프레임 갱신): 밤의 등불 빛, 땅 위를 흘러가는 구름 그림자
export const LAMP_MAX = 8;
export const env = {
  uLamps: { value: Array.from({ length: LAMP_MAX }, () => new THREE.Vector4(0, 0, 0, 1)) },     // 카메라 공간 위치 + 1 / 반지름²
  uLampI: { value: new Float32Array(LAMP_MAX) },                                             // 등불마다 밝기
  uLampCol: { value: new THREE.Color('#ffb45a') },
  uLampK: { value: 0 },                                                                     // 0 이면 끔(낮, 낮은 품질)
  uCloud: { value: new THREE.Vector4(0, 0, 0, 0) },                                          // 흐른 거리 xy, 세기, -
  uNoise: { value: null },
};

// 낮은 품질: 결·등불·구름 그림자를 뺀 가벼운 셰이더로 만든다(바꾼 뒤에는 재질마다 needsUpdate 가 필요하다)
export const shading = { lite: false };

const TOON_OUT = 'vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;';
const TOON_PARS = `
uniform vec4 uLamps[ ${LAMP_MAX} ];
uniform float uLampI[ ${LAMP_MAX} ];
uniform vec3 uLampCol;
uniform float uLampK;
uniform vec4 uCloud;
uniform sampler2D uNoise;
float gWob = 0.0;`;
// 셀 경계를 붓으로 그은 듯 살짝 흔들고(gWob), 경계 색 띠를 살린다
const TOON_GRAD = `
uniform sampler2D gradientMap;
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection ) + gWob;
	return texture2D( gradientMap, vec2( dotNL * 0.5 + 0.5, 0.0 ) ).rgb;
}`;
const TOON_RIM = `
	#ifndef LITE
	if ( uCloud.z > 0.0 ) {
		vec3 clP = cameraPosition - vViewPosition * mat3( viewMatrix );
		reflectedLight.directDiffuse *= 1.0 - uCloud.z * smoothstep( 0.5, 0.62, texture2D( uNoise, clP.xz * 0.0052 + uCloud.xy ).r );
	}
	#endif
	float rimD = 1.0 - saturate( dot( normalize( vViewPosition ), normal ) );
	float rimE = smoothstep( 0.6, 0.76, rimD ) * RIM_K;
	vec3 rimC = reflectedLight.indirectDiffuse * rimE;
	#if NUM_DIR_LIGHTS > 0
		float rimS = saturate( dot( normal, directionalLights[ 0 ].direction ) * 0.9 + 0.3 );
		rimC = rimC * ( 0.5 + 1.2 * rimS ) + directionalLights[ 0 ].color * ( rimE * rimS * 0.03 );
		SPEC_K
		TRANS_K
	#endif
	#ifndef LITE
	if ( uLampK > 0.0 ) {
		vec3 lpS = vec3( 0.0 );
		for ( int i = 0; i < ${LAMP_MAX}; i ++ ) {
			vec3 lpV = uLamps[ i ].xyz + vViewPosition;
			float lpD = dot( lpV, lpV );
			float lpA = saturate( 1.0 - lpD * uLamps[ i ].w );
			lpS += uLampI[ i ] * lpA * lpA * ( 0.35 + 0.65 * smoothstep( -0.25, 0.35, dot( normal, lpV * inversesqrt( lpD + 0.01 ) ) ) );
		}
		rimC += diffuseColor.rgb * uLampCol * ( lpS * uLampK );
	}
	#endif
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + rimC + totalEmissiveRadiance;`;
// 쇠붙이·윤기: 끊어지는 하이라이트
const TOON_SPEC = (k, p) => `vec3 spH = normalize( directionalLights[ 0 ].direction + normalize( vViewPosition ) );
		float spD = pow( saturate( dot( normal, spH ) ), ${p.toFixed(1)} );
		rimC += ( directionalLights[ 0 ].color * 0.5 + diffuseColor.rgb ) * ( ( smoothstep( 0.35, 0.5, spD ) * 0.7 + spD * 0.3 ) * ${k.toFixed(3)} );`;
// 잎: 해를 마주 보면 빛이 잎을 뚫고 들어와 밝게 비친다
const TOON_TRANS = (k) => `float trD = saturate( dot( -normalize( vViewPosition ), directionalLights[ 0 ].direction ) * 0.75 + 0.25 );
		rimC += diffuseColor.rgb * vec3( 1.1, 1.0, 0.5 ) * directionalLights[ 0 ].color * ( trD * trD * ${k.toFixed(3)} * 0.3 );`;
// 붓자국 결: 모델 좌표에 붙은 잡음으로 색과 셀 경계를 조금씩 흔든다
const TOON_DETAIL = (d) => `#include <color_fragment>
	{
		${d.fur ? `vec2 dtP = vec2( vObj.y * 1.15 + abs( vObj.x ) * 0.8, vObj.z * 0.26 - vObj.y * 0.2 );`
    : 'vec2 dtP = vec2( vObj.x + vObj.z * 0.73, vObj.y * 0.9 - vObj.z * 0.41 );'}
		vec4 dtN = texture2D( uNoise, dtP * ${d.s.toFixed(4)} * vec2( 1.0, ${(d.y ?? 1).toFixed(3)} ) );
		float dtB = ( dtN.b * ${d.fur ? '0.75 + dtN.r * 0.25' : '0.45 + dtN.r * 0.55'} ) - 0.5;
		diffuseColor.rgb *= 1.0 + dtB * ${d.a.toFixed(3)} + ( smoothstep( 0.02, 0.05, dtB ) - 0.5 ) * ${(d.a * 0.22).toFixed(4)};
		gWob = dtB * ${(d.w ?? 0.3).toFixed(3)};
	}`;
const SWAY = `#include <begin_vertex>
	{
		#ifdef USE_INSTANCING
			vec3 swO = instanceMatrix[3].xyz;
		#else
			vec3 swO = modelMatrix[3].xyz;
		#endif
		float swH = max( 0.0, position.y - SWAY_Y0 );
		float swP = uTime * 1.25 + swO.x * 0.21 + swO.z * 0.17;
		float swA = swH * SWAY_K;
		transformed.x += ( sin( swP + position.y * 0.6 ) + 0.4 * sin( swP * 2.3 + position.z * 1.7 ) ) * swA;
		transformed.z += ( cos( swP * 0.8 + position.x * 0.9 ) * 0.7 ) * swA;
	}`;

// 셀 셰이딩 재질을 새로 만든다. opts: MeshToonMaterial 인자 + { rim, sway:{k, y0}, detail:{ s 결 크기, a 색 세기, w 경계 흔들림, y 세로 늘임, fur 몸을 따라 누운 털결 }, spec:{ k, p } 윤기, trans 잎에 비치는 역광 }
// (onBeforeCompile 은 clone() 으로 복사되지 않으므로 복제 대신 이 함수를 다시 부른다)
export function makeToon(opts = {}) {
  const { rim = 0.5, sway = null, emissiveByColor = false, detail = null, spec = null, trans = 0, ...rest } = opts;
  if (!env.uNoise.value) env.uNoise.value = noiseTexture();
  const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp(), ...rest });
  m.onBeforeCompile = (sh) => {
    const lite = shading.lite, dt = !lite && detail;
    for (const k in env) sh.uniforms[k] = env[k];
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>' + (lite ? '\n#define LITE' : '') + TOON_PARS + (dt ? '\nvarying vec3 vObj;' : ''))
      .replace('#include <gradientmap_pars_fragment>', TOON_GRAD)
      .replace(TOON_OUT, TOON_RIM.replace('RIM_K', rim.toFixed(3)).replace('SPEC_K', spec ? TOON_SPEC(spec.k, spec.p ?? 40) : '').replace('TRANS_K', trans ? TOON_TRANS(trans) : ''));
    if (dt) {
      sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', TOON_DETAIL(detail));
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vObj;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvObj = position;');
    }
    // 등불: 발광색이 정점 색을 따른다(emissiveIntensity 로 밝기 조절)
    if (emissiveByColor) sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\t#ifdef USE_COLOR\n\ttotalEmissiveRadiance *= vColor.rgb;\n\t#endif');
    if (sway) {
      sh.uniforms.uTime = wind.uTime;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace('#include <begin_vertex>', SWAY.replace('SWAY_K', (sway.k ?? 0.012).toFixed(4)).replace('SWAY_Y0', (sway.y0 ?? 1.2).toFixed(3)));
    }
  };
  const key = 'toon:' + rim.toFixed(3) + (emissiveByColor ? ':ec' : '') + (sway ? ':sw' + (sway.k ?? 0.012) + ':' + (sway.y0 ?? 1.2) : '')
    + (detail ? ':dt' + [detail.s, detail.a, detail.w, detail.y, detail.fur ? 1 : 0].join('/') : '') + (spec ? ':sp' + spec.k + '/' + spec.p : '') + (trans ? ':tr' + trans : '');
  m.customProgramCacheKey = () => (shading.lite ? key + ':lite' : key);
  return m;
}

let _toon = null;
let _toonDouble = null;
let _foliage = null;
let _glow = null;
// 공유 재질(정점 색, 매끈한 음영). 건물·바위·채집물·무기 등
export function baseMaterial() {
  if (!_toon) _toon = makeToon({ detail: { s: 0.55, a: 0.16, w: 0.2 } });
  return _toon;
}
export function doubleMaterial() {
  if (!_toonDouble) _toonDouble = makeToon({ side: THREE.DoubleSide });
  return _toonDouble;
}
// 바람에 흔들리는 잎·나무(밑동에서 y0 위쪽만 흔들린다)
export function foliageMaterial() {
  if (!_foliage) _foliage = makeToon({ rim: 0.35, sway: { k: 0.014, y0: 1.4 } });
  return _foliage;
}
// 빛을 받지 않고 스스로 밝은 부분(눈, 등불, 기운)
export function glowMaterial() {
  if (!_glow) _glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  return _glow;
}

// 외곽선(뒤집힌 껍질): 뒷면만 그리고 법선 쪽으로 살짝 부풀린다. 선 색 = 정점 색을 어둡게.
export function makeOutline(thick = 0.011) {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, color: 0x3d3038 });
  const u = { value: thick };
  m.userData.thick = u;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uThick = u;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uThick;')
      .replace('#include <skinning_vertex>', `#include <skinning_vertex>
	{
		#ifdef USE_SKINNING
			vec3 olN = normalize( objectNormal );
		#else
			vec3 olN = normalize( normal );
		#endif
		float olD = -( modelViewMatrix * vec4( transformed, 1.0 ) ).z;
		transformed += olN * ( uThick * clamp( olD * 0.11, 0.55, 3.2 ) );
	}`);
  };
  m.customProgramCacheKey = () => 'outline';
  return m;
}
let _outline = null;
export function outlineMaterial() {
  if (!_outline) _outline = makeOutline();
  return _outline;
}

// 같은 자리의 정점 법선을 평균 낸 외곽선용 지오메트리(모서리에서 껍질이 벌어지지 않게). 속성은 원본과 공유한다.
export function outlineGeometry(geo) {
  if (geo.userData.outline) return geo.userData.outline;
  const pos = geo.attributes.position, nor = geo.attributes.normal;
  const n = pos.count;
  const acc = new Map();
  const keys = new Array(n);
  for (let i = 0; i < n; i++) {
    const k = Math.round(pos.getX(i) * 2500) + ',' + Math.round(pos.getY(i) * 2500) + ',' + Math.round(pos.getZ(i) * 2500);
    keys[i] = k;
    let a = acc.get(k);
    if (!a) { a = [0, 0, 0]; acc.set(k, a); }
    a[0] += nor.getX(i); a[1] += nor.getY(i); a[2] += nor.getZ(i);
  }
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = acc.get(keys[i]);
    let l = Math.hypot(a[0], a[1], a[2]);
    if (l < 1e-6) { out[i * 3] = nor.getX(i); out[i * 3 + 1] = nor.getY(i); out[i * 3 + 2] = nor.getZ(i); continue; }
    out[i * 3] = a[0] / l; out[i * 3 + 1] = a[1] / l; out[i * 3 + 2] = a[2] / l;
  }
  const g = new THREE.BufferGeometry();
  for (const name in geo.attributes) if (name !== 'normal' && name !== 'uv') g.setAttribute(name, geo.attributes[name]);
  g.setAttribute('normal', new THREE.BufferAttribute(out, 3));
  g.setIndex(geo.index);
  g.boundingBox = geo.boundingBox; g.boundingSphere = geo.boundingSphere;
  geo.userData.outline = g;
  return g;
}

// 고정 메시(건물 소품, 채집물, 무기)에 외곽선 짝을 붙인다. 반환: 외곽선 메시
export function addOutline(mesh, material = outlineMaterial()) {
  const o = new THREE.Mesh(outlineGeometry(mesh.geometry), material);
  o.name = 'outline';
  o.userData.outline = true;
  o.matrixAutoUpdate = false;
  mesh.add(o);
  return o;
}

// ------------------------------------------------------------------ 난수
export function rng(seed) {
  let a = (seed >>> 0) || 1;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ------------------------------------------------------------------ 색칠
// color 만 주면 단색, color2 를 주면 axis(0 x, 1 y, 2 z) 방향으로 color → color2 그라데이션
export function paint(geo, color, color2 = null, axis = 1) {
  const pos = geo.attributes.position;
  const n = pos.count;
  const arr = new Float32Array(n * 3);
  _c1.set(color);
  if (color2 != null) {
    _c2.set(color2);
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < n; i++) {
      const v = pos.getComponent(i, axis);
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    const span = hi - lo || 1;
    for (let i = 0; i < n; i++) {
      const t = (pos.getComponent(i, axis) - lo) / span;
      arr[i * 3] = _c1.r + (_c2.r - _c1.r) * t;
      arr[i * 3 + 1] = _c1.g + (_c2.g - _c1.g) * t;
      arr[i * 3 + 2] = _c1.b + (_c2.b - _c1.b) * t;
    }
  } else {
    for (let i = 0; i < n; i++) {
      arr[i * 3] = _c1.r; arr[i * 3 + 1] = _c1.g; arr[i * 3 + 2] = _c1.b;
    }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

// 색을 밝게/어둡게 (k > 0 밝게, k < 0 어둡게), '#rrggbb' 반환
// k 만큼 밝게(+)/어둡게(-). floor > 0 이면 어둡게 할 때 원래 밝기의 floor 배 밑으로는 내려가지 않는다
// (어두운 색에서 빼기를 하면 새까맣게 뭉개지는 것을 막는다).
export function shade(color, k, floor = 0) {
  _c1.set(color);
  const hsl = { h: 0, s: 0, l: 0 };
  _c1.getHSL(hsl);
  _c1.setHSL(hsl.h, hsl.s, Math.min(1, Math.max(hsl.l * floor, hsl.l + k)));
  return '#' + _c1.getHexString();
}
export function mix(a, b, t) {
  _c1.set(a); _c2.set(b);
  _c1.lerp(_c2, t);
  return '#' + _c1.getHexString();
}

// ------------------------------------------------------------------ 지오메트리 빌더
// 부품을 모아 정점 색이 들어간 하나의 BufferGeometry 로 합친다.
// rig 를 주면 부품마다 bone 을 지정해(본 로컬 좌표) 스키닝 속성까지 만든다.
// 음영은 지오메트리의 법선을 그대로 쓴다(둥근 것은 매끈, 상자는 각짐). o.flat 을 주면 면마다 각진 음영.
const _colCache = new Map();
function colRGB(c) {
  let v = _colCache.get(c);
  if (!v) { _c1.set(c); v = [_c1.r, _c1.g, _c1.b]; _colCache.set(c, v); }
  return v;
}
const _va = new THREE.Vector3(), _vb = new THREE.Vector3(), _vc = new THREE.Vector3(), _vd = new THREE.Vector3();

export class Builder {
  // opts.uv: 얼굴 텍스처를 쓰는 모델(캐릭터)용. 모든 정점에 uv 를 넣는다(기본은 흰 칸).
  constructor(rig = null, opts = {}) {
    this.rig = rig;
    this.uv = !!opts.uv;
    this.geos = [];
  }

  // o: { pos:[x,y,z], rot:[x,y,z], scale: n | [x,y,z], bone, color2, axis, flat, keepUV }  (적용 순서: scale → rot → pos)
  add(geo, color, o = {}) {
    if (o.flat) {
      if (geo.index) { const g2 = geo.toNonIndexed(); geo.dispose(); geo = g2; }
      geo.computeVertexNormals();
    }
    if (o.scale != null) {
      const s = o.scale;
      if (typeof s === 'number') geo.scale(s, s, s);
      else geo.scale(s[0], s[1], s[2]);
    }
    if (o.rot) {
      _eul.set(o.rot[0], o.rot[1], o.rot[2], o.order || 'XYZ');
      geo.applyMatrix4(_mat.makeRotationFromEuler(_eul));
    }
    if (o.pos) geo.translate(o.pos[0], o.pos[1], o.pos[2]);
    if (color != null) paint(geo, color, o.color2 ?? null, o.axis ?? 1);
    const n = geo.attributes.position.count;
    if (this.rig && !geo.attributes.skinIndex) {
      const bi = this.rig.index[o.bone ?? this.rig.names[0]];
      if (bi === undefined) throw new Error('unknown bone ' + o.bone);
      const w = this.rig.world[bi];
      geo.translate(w.x, w.y, w.z);
      const si = new Uint16Array(n * 4);
      const sw = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) { si[i * 4] = bi; sw[i * 4] = 1; }
      geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
      geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    }
    if (this.uv) {
      if (!(o.keepUV && geo.attributes.uv)) {
        const uv = new Float32Array(n * 2);
        for (let i = 0; i < n; i++) { uv[i * 2] = WHITE_UV[0]; uv[i * 2 + 1] = WHITE_UV[1]; }
        geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      }
    } else if (geo.attributes.uv) geo.deleteAttribute('uv');
    if (!geo.index) {
      const idx = new Array(n);
      for (let i = 0; i < n; i++) idx[i] = i;
      geo.setIndex(idx);
    }
    if (!geo.attributes.normal) geo.computeVertexNormals();
    this.geos.push(geo);
    return this;
  }

  box(w, h, d, color, o) { return this.add(new THREE.BoxGeometry(w, h, d), color, o); }
  // 중심이 원점인 원기둥
  cyl(rt, rb, h, seg, color, o = {}) { return this.add(new THREE.CylinderGeometry(rt, rb, h, seg, 1, !!o.open), color, o); }
  // 위쪽 끝이 원점이고 -Y 로 뻗는 팔다리
  limb(rt, rb, len, seg, color, o = {}) {
    const g = new THREE.CylinderGeometry(rt, rb, len, seg, 1, !!o.open);
    g.translate(0, -len / 2, 0);
    return this.add(g, color, o);
  }
  // +Z 로 뻗는 막대(z0..z1)
  rod(r0, r1, z0, z1, seg, color, o = {}) {
    const g = new THREE.CylinderGeometry(r1, r0, z1 - z0, seg, 1, !!o.open);
    g.rotateX(Math.PI / 2);
    g.translate(0, 0, (z0 + z1) / 2);
    return this.add(g, color, o);
  }
  ball(r, color, o = {}, detail = 1) { return this.add(new THREE.IcosahedronGeometry(r, detail), color, o); }
  // 매끈한 공/타원체(위도·경도 분할). scale 로 타원체를 만든다
  orb(r, color, o = {}, ws = 14, hs = 10) { return this.add(new THREE.SphereGeometry(r, ws, hs), color, o); }
  // 세로(Y)로 선 캡슐: 반지름 r, 원통부 길이 len
  capsule(r, len, color, o = {}, seg = 10, cap = 4) { return this.add(new THREE.CapsuleGeometry(r, len, cap, seg), color, o); }
  // Y 축 둘레로 돌린 회전체. pts: [[반지름, 높이], ...] (아래 → 위)
  lathe(pts, seg, color, o = {}) {
    return this.add(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(Math.max(0, p[0]), p[1])), seg), color, o);
  }
  cone(r, h, seg, color, o = {}) { return this.add(new THREE.ConeGeometry(r, h, seg, 1, !!o.open), color, o); }
  // 두 점을 잇는 각목
  beam(p0, p1, w, d, color, o = {}) {
    const a = new THREE.Vector3(...p0), b = new THREE.Vector3(...p1);
    const len = a.distanceTo(b);
    const g = new THREE.BoxGeometry(w, len, d);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    g.applyQuaternion(q);
    g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    return this.add(g, color, o);
  }
  // 두 점을 잇는 원뿔대(p0 쪽 반지름 r0, p1 쪽 r1)
  tube(p0, p1, r0, r1, seg, color, o = {}) {
    const a = new THREE.Vector3(...p0), b = new THREE.Vector3(...p1);
    const len = a.distanceTo(b);
    const g = new THREE.CylinderGeometry(r1, r0, len, seg, 1, !!o.open);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    g.applyQuaternion(q);
    g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    return this.add(g, color, o);
  }
  // XY 평면의 다각형(pts: [[x,y],...])을 Z 로 depth 만큼 밀어낸 기둥. 중심이 z=0.
  prism(pts, depth, color, o = {}) {
    const shape = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1])));
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, steps: 1 });
    g.translate(0, 0, -depth / 2);
    return this.add(g, color, o);
  }

  // ---------------------------------------------------------------- 매끈한 관(스윕)
  // 경로를 따라 타원 단면을 이어 붙인다. 팔다리·몸통·옷자락·머리카락 가닥·꼬리 등 거의 모든 둥근 형태의 기본.
  //   rings: [{ p:[x,y,z], r | rx, rz, col, w:{본:가중치} | bone }]
  //     r: 반지름(원), rx/rz: 타원(rz 가 o.ref 방향. 세로로 선 경로면 rx = 좌우, rz = 앞뒤)
  //     col: 색(없으면 앞 고리의 색). w/bone: 스키닝(없으면 o.bone)
  //   o: { seg=12, ref=[0,0,1], capStart, capEnd: 'round' | 'flat' | null, capLen, bone,
  //        shape:(a, i) => 반지름 배율,  colorFn:(a, i) => 색 | null,  skin:(pos:Vector3, i, a) => {본:가중치} | null }
  //     각도 a: 0 = 경로 진행 방향 × ref 쪽(위로 가는 경로면 +X), PI/2 = ref 쪽(앞).
  //   좌표: 고리에 w/bone 이 있거나 o.skin 이 있으면 바인드(모델) 좌표, o.bone 만 있으면 그 본의 로컬 좌표.
  // 반환: 표면 조회 객체(band 에 쓴다)
  sweep(rings, o = {}) {
    const seg = o.seg ?? 12;
    const n = rings.length;
    const rig = this.rig;
    const perRing = !!o.skin || rings.some((r) => r.w || r.bone);
    const C = [], T = [], U = [], V = [], RX = [], RZ = [], COL = [], W = [];
    let lastCol = o.color || '#ffffff', lastW = o.bone ? { [o.bone]: 1 } : (rig ? { [rig.names[0]]: 1 } : null);
    for (let i = 0; i < n; i++) {
      const r = rings[i];
      C.push(new THREE.Vector3(r.p[0], r.p[1], r.p[2]));
      RX.push(r.rx ?? r.r ?? 0); RZ.push(r.rz ?? r.r ?? 0);
      if (r.col) lastCol = r.col;
      COL.push(lastCol);
      if (r.w) lastW = r.w; else if (r.bone) lastW = { [r.bone]: 1 };
      W.push(lastW);
    }
    const ref = new THREE.Vector3(...(o.ref || [0, 0, 1]));
    let prevV = null;
    for (let i = 0; i < n; i++) {
      const t = new THREE.Vector3().subVectors(C[Math.min(n - 1, i + 1)], C[Math.max(0, i - 1)]);
      if (t.lengthSq() < 1e-12) t.copy(T[i - 1] || _va.set(0, 1, 0));
      t.normalize();
      const v = (prevV || ref).clone();
      v.addScaledVector(t, -v.dot(t));
      if (v.lengthSq() < 1e-8) { v.set(1, 0, 0).addScaledVector(t, -t.x); if (v.lengthSq() < 1e-8) v.set(0, 1, 0).addScaledVector(t, -t.y); }
      v.normalize();
      T.push(t); V.push(v); U.push(new THREE.Vector3().crossVectors(t, v));
      prevV = v;
    }

    // 가상 고리 목록(둥근 마개의 줄어드는 고리 포함)
    const VR = [];
    const capN = o.capSeg ?? 3;
    const mkCap = (i, dir, kind) => {
      const list = [];
      if (kind === 'round') {
        const len = o.capLen ?? Math.min(RX[i], RZ[i]);
        for (let s = 1; s < capN; s++) {
          const th = (s / capN) * Math.PI / 2;
          list.push({ i, c: C[i].clone().addScaledVector(T[i], dir * len * Math.sin(th)), k: Math.cos(th) });
        }
        return { list, pole: C[i].clone().addScaledVector(T[i], dir * len) };
      }
      if (kind === 'flat') return { list: [{ i, c: C[i].clone(), k: 1 }], pole: C[i].clone() };
      return null;
    };
    const cs = mkCap(0, -1, o.capStart), ce = mkCap(n - 1, 1, o.capEnd);
    if (cs) for (let s = cs.list.length - 1; s >= 0; s--) VR.push(cs.list[s]);
    const first = VR.length;
    for (let i = 0; i < n; i++) VR.push({ i, c: C[i], k: 1 });
    if (ce) for (const r of ce.list) VR.push(r);

    const pos = [], col = [], si = [], sw = [], idx = [], uvs = [];
    // 무늬 칸이 있으면: 가로는 앞뒤로 접어(0→1→0) 이음새가 없게, 세로는 고리 순서대로
    const uvAt = o.uv ? (i, a) => { const t = n > 1 ? i / (n - 1) : 0, q = o.uv(Math.abs(a / Math.PI - 1), o.uvFlip ? 1 - t : t); uvs.push(q[0], q[1]); } : null;
    const p = new THREE.Vector3();
    const skinOf = (w) => {
      const e = Object.entries(w).filter((x) => x[1] > 0.001).sort((a, b) => b[1] - a[1]).slice(0, 4);
      let sum = 0;
      for (const x of e) sum += x[1];
      const out = [0, 0, 0, 0, 0, 0, 0, 0];
      e.forEach((x, k) => {
        const bi = rig.index[x[0]];
        if (bi === undefined) throw new Error('unknown bone ' + x[0]);
        out[k] = bi; out[4 + k] = x[1] / sum;
      });
      if (!e.length) out[4] = 1;
      return out;
    };
    const ringSkin = rig ? W.map(skinOf) : null;
    const boneOff = rig && !perRing ? rig.world[rig.index[o.bone ?? rig.names[0]]] : null;
    if (rig && !perRing && boneOff === undefined) throw new Error('unknown bone ' + o.bone);
    const pushV = (pt, c, i, a) => {
      let sk = ringSkin ? ringSkin[i] : null;
      if (o.skin && rig) { const w = o.skin(pt, i, a); if (w) sk = skinOf(w); }
      if (boneOff) pos.push(pt.x + boneOff.x, pt.y + boneOff.y, pt.z + boneOff.z); else pos.push(pt.x, pt.y, pt.z);
      const rgb = colRGB(c);
      col.push(rgb[0], rgb[1], rgb[2]);
      if (sk) { si.push(sk[0], sk[1], sk[2], sk[3]); sw.push(sk[4], sk[5], sk[6], sk[7]); }
      if (uvAt) uvAt(i, a);
    };
    for (const r of VR) {
      const i = r.i;
      for (let j = 0; j < seg; j++) {
        const a = (j / seg) * Math.PI * 2;
        const k = r.k * (o.shape ? o.shape(a, i) : 1);
        p.copy(r.c).addScaledVector(U[i], RX[i] * Math.cos(a) * k).addScaledVector(V[i], RZ[i] * Math.sin(a) * k);
        pushV(p, (o.colorFn && o.colorFn(a, i)) || COL[i], i, a);
      }
    }
    for (let r = 0; r < VR.length - 1; r++) {
      const a0 = r * seg, b0 = (r + 1) * seg;
      for (let j = 0; j < seg; j++) {
        const j1 = (j + 1) % seg;
        idx.push(a0 + j, b0 + j, a0 + j1, a0 + j1, b0 + j, b0 + j1);
      }
    }
    if (cs) {
      const pi = pos.length / 3;
      pushV(cs.pole, COL[0], 0, 0);
      for (let j = 0; j < seg; j++) idx.push(pi, j, (j + 1) % seg);
    }
    if (ce) {
      const pi = pos.length / 3, l0 = (VR.length - 1) * seg;
      pushV(ce.pole, COL[n - 1], n - 1, 0);
      for (let j = 0; j < seg; j++) idx.push(l0 + j, pi, l0 + (j + 1) % seg);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    if (rig) {
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
      g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    }
    if (uvAt) g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    this.add(g, null, { keepUV: !!uvAt });

    // 표면 조회(f: 고리 번호(소수 가능), a: 각도)
    const lerpN = (arr, f) => { const i0 = Math.max(0, Math.min(n - 1, Math.floor(f))), i1 = Math.min(n - 1, i0 + 1); return arr[i0] + (arr[i1] - arr[i0]) * (f - i0); };
    const surf = {
      n, seg, off: boneOff,
      point(a, f, out = new THREE.Vector3()) {
        const i0 = Math.max(0, Math.min(n - 1, Math.floor(f))), i1 = Math.min(n - 1, i0 + 1), t = f - i0;
        const k = o.shape ? o.shape(a, i0) * (1 - t) + o.shape(a, i1) * t : 1;
        _va.copy(C[i0]).lerp(C[i1], t);
        _vb.copy(U[i0]).lerp(U[i1], t).normalize();
        _vc.copy(V[i0]).lerp(V[i1], t).normalize();
        out.copy(_va).addScaledVector(_vb, lerpN(RX, f) * Math.cos(a) * k).addScaledVector(_vc, lerpN(RZ, f) * Math.sin(a) * k);
        return out;
      },
      normal(a, f, out = new THREE.Vector3()) {
        const e = 0.02, p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), p2 = new THREE.Vector3(), p3 = new THREE.Vector3();
        surf.point(a - e, f, p0); surf.point(a + e, f, p1);
        surf.point(a, Math.max(0, f - e * 4), p2); surf.point(a, Math.min(n - 1, f + e * 4), p3);
        out.crossVectors(p3.sub(p2), p1.sub(p0)).normalize();
        return out;
      },
      weights(f) {
        if (!rig) return null;
        const i0 = Math.max(0, Math.min(n - 1, Math.floor(f))), i1 = Math.min(n - 1, i0 + 1), t = f - i0;
        const w = {};
        for (const k in W[i0]) w[k] = (w[k] || 0) + W[i0][k] * (1 - t);
        for (const k in W[i1]) w[k] = (w[k] || 0) + W[i1][k] * t;
        return w;
      },
    };
    return surf;
  }

  // 스윕 표면 위에 얹는 띠(깃, 고름, 허리띠 무늬 등). path: [[a, f, 폭?], ...]  (a 라디안, f 고리 번호)
  // o: { lift=0.004, sub=4, skin:(pos, f, a) => 가중치 }
  band(surf, path, width, color, o = {}) {
    const lift = o.lift ?? 0.004, sub = o.sub ?? 4;
    const pts = [];
    for (let i = 0; i < path.length - 1; i++) {
      const A = path[i], B = path[i + 1];
      for (let s = 0; s < sub; s++) {
        const t = s / sub;
        pts.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, (A[2] ?? width) + ((B[2] ?? width) - (A[2] ?? width)) * t]);
      }
    }
    const L = path[path.length - 1];
    pts.push([L[0], L[1], L[2] ?? width]);
    const m = pts.length;
    const P = pts.map((q) => surf.point(q[0], q[1])), N = pts.map((q) => surf.normal(q[0], q[1]));
    const pos = [], nor = [], col = [], si = [], sw = [], idx = [];
    const rgb = colRGB(color);
    const rig = this.rig;
    const side = new THREE.Vector3(), tan = new THREE.Vector3(), v = new THREE.Vector3();
    for (let i = 0; i < m; i++) {
      tan.subVectors(P[Math.min(m - 1, i + 1)], P[Math.max(0, i - 1)]).normalize();
      side.crossVectors(N[i], tan).normalize();
      const hw = pts[i][2] / 2;
      for (const sgn of [-1, 1]) {
        v.copy(P[i]).addScaledVector(N[i], lift).addScaledVector(side, sgn * hw);
        if (surf.off) v.add(surf.off);
        pos.push(v.x, v.y, v.z); nor.push(N[i].x, N[i].y, N[i].z); col.push(rgb[0], rgb[1], rgb[2]);
        if (rig) {
          const w = (o.skin && o.skin(v, pts[i][1], pts[i][0])) || surf.weights(pts[i][1]);
          const e = Object.entries(w).filter((x) => x[1] > 0.001).sort((a, b) => b[1] - a[1]).slice(0, 4);
          let sum = 0;
          for (const x of e) sum += x[1];
          for (let k = 0; k < 4; k++) { si.push(e[k] ? rig.index[e[k][0]] : 0); sw.push(e[k] ? e[k][1] / sum : 0); }
        }
      }
      if (i < m - 1) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    if (rig) {
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
      g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    }
    g.setIndex(idx);
    return this.add(g, null, {});
  }

  get empty() { return this.geos.length === 0; }

  build() {
    if (!this.geos.length) return null;
    const merged = mergeGeometries(this.geos, false);
    if (!merged) throw new Error('mergeGeometries failed');
    for (const g of this.geos) g.dispose();
    this.geos = [];
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    return merged;
  }
}

export function triCount(geo) {
  if (!geo) return 0;
  return (geo.index ? geo.index.count : geo.attributes.position.count) / 3;
}

// ------------------------------------------------------------------ 리그
// def: [[이름, 부모 이름|null, x, y, z], ...]  (부모가 먼저 나와야 한다)
export function makeRig(def) {
  const names = [], index = {}, parent = [], local = [], world = [];
  for (const [name, par, x, y, z] of def) {
    const i = names.length;
    names.push(name);
    index[name] = i;
    const pi = par == null ? -1 : index[par];
    parent.push(pi);
    const l = new THREE.Vector3(x, y, z);
    local.push(l);
    world.push(pi < 0 ? l.clone() : world[pi].clone().add(l));
  }
  const n = names.length;
  // 포즈 배열: 본마다 rx, ry, rz + 꼬리에 [px, py, pz, spin, roll]
  return { names, index, parent, local, world, count: n, size: n * 3 + 5, PX: n * 3, PY: n * 3 + 1, PZ: n * 3 + 2, SPIN: n * 3 + 3, ROLL: n * 3 + 4 };
}

export function createSkeleton(rig) {
  const bones = rig.names.map((name, i) => {
    const b = new THREE.Bone();
    b.name = name;
    b.position.copy(rig.local[i]);
    b.rotation.order = 'YXZ';
    return b;
  });
  rig.parent.forEach((p, i) => { if (p >= 0) bones[p].add(bones[i]); });
  const inverses = rig.world.map((w) => new THREE.Matrix4().makeTranslation(-w.x, -w.y, -w.z));
  const skeleton = new THREE.Skeleton(bones, inverses);
  return { bones, skeleton, root: bones[0] };
}

const _ident = new THREE.Matrix4();
export function bindSkinned(geometry, material, skeleton, bound) {
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.bind(skeleton, _ident);
  mesh.boundingSphere = bound.clone();
  mesh.boundingBox = new THREE.Box3().setFromCenterAndSize(bound.center, new THREE.Vector3(bound.radius * 2, bound.radius * 2, bound.radius * 2));
  return mesh;
}

// ------------------------------------------------------------------ 포즈
// overrides: { 본이름: [rx, ry, rz] | rx, root: [px, py, pz], spin, roll }
export function makePose(rig, base, overrides) {
  const p = new Float32Array(rig.size);
  if (base) p.set(base);
  if (overrides) applyOverrides(rig, p, overrides);
  return p;
}
export function applyOverrides(rig, p, o) {
  for (const k in o) {
    const v = o[k];
    if (k === 'root') { p[rig.PX] = v[0]; p[rig.PY] = v[1]; p[rig.PZ] = v[2]; continue; }
    if (k === 'spin') { p[rig.SPIN] = v; continue; }
    if (k === 'roll') { p[rig.ROLL] = v; continue; }
    const i = rig.index[k];
    if (i === undefined) continue;
    if (typeof v === 'number') p[i * 3] = v;
    else { p[i * 3] = v[0]; p[i * 3 + 1] = v[1] || 0; p[i * 3 + 2] = v[2] || 0; }
  }
  return p;
}

const EASE = {
  io: (t) => t * t * (3 - 2 * t),
  in: (t) => t * t,
  out: (t) => 1 - (1 - t) * (1 - t),
  lin: (t) => t,
  snap: (t) => 1 - Math.pow(1 - t, 4),
};

// def: { keys: [[u, overrides, ease?], ...], upper, hold, loop, noGround, hideWeapon, showRod, fn(P, u, t, model) }
// 첫 키(u=0)와 끝 키(u=1)가 없으면 자세(stance)로 채운다. hold/loop 동작은 끝 키를 채우지 않는다.
export function compileAction(rig, stance, def) {
  const keys = def.keys.map(([u, o, e]) => ({ u, pose: makePose(rig, stance, o), ease: EASE[e || 'io'] }));
  if (!keys.length || keys[0].u > 0) keys.unshift({ u: 0, pose: makePose(rig, stance), ease: EASE.io });
  if (keys[keys.length - 1].u < 1 && !def.hold && !def.loop) keys.push({ u: 1, pose: makePose(rig, stance), ease: EASE.io });
  return { ...def, keys };
}

export function sampleAction(action, u, out) {
  const keys = action.keys;
  if (u <= keys[0].u) { out.set(keys[0].pose); return out; }
  const last = keys[keys.length - 1];
  if (u >= last.u) { out.set(last.pose); return out; }
  let i = 1;
  while (keys[i].u < u) i++;
  const a = keys[i - 1], b = keys[i];
  const t = b.ease((u - a.u) / (b.u - a.u));
  const pa = a.pose, pb = b.pose;
  for (let k = 0; k < out.length; k++) out[k] = pa[k] + (pb[k] - pa[k]) * t;
  return out;
}

// ------------------------------------------------------------------ 모델 기반 클래스
// 리그 하나 + 스킨 메시(본체) + 선택적 발광 메시. 하위 클래스가 locomotion()을 구현한다.
export class RigModel {
  // opts: { rig, geometry, glowGeometry, scale, height, bound, map(얼굴 텍스처), outline(기본 true), outlineThick, toon(재질 옵션: makeToon) }
  constructor({ rig, geometry, glowGeometry = null, scale = 1, height = 1.8, bound = null, map = null, outline = true, outlineThick = 0.011, toon = null }) {
    this.group = new THREE.Group();
    this.rig = rig;
    this.scale = scale;
    this.height = height * scale;
    this.inner = new THREE.Group();     // 크기 조절용
    this.inner.scale.setScalar(scale);
    this.group.add(this.inner);

    const sk = createSkeleton(rig);
    this.bones = sk.bones;
    this.skeleton = sk.skeleton;
    this.rootBone = sk.root;
    this.inner.add(this.rootBone);

    this.material = makeToon({ ...(map ? { map } : null), ...toon });
    this._mats = [this.material];
    const b = bound || new THREE.Sphere(new THREE.Vector3(0, height * 0.5, 0), height * 1.25);
    this.mesh = bindSkinned(geometry, this.material, this.skeleton, b);
    this.mesh.castShadow = true;
    this.inner.add(this.mesh);
    this.outlineMat = null;
    this.outline = null;
    if (outline) {
      this.outlineMat = makeOutline(outlineThick / Math.sqrt(scale));
      this.outline = bindSkinned(outlineGeometry(geometry), this.outlineMat, this.skeleton, b);
      this.outline.userData.outline = true;
      this.inner.add(this.outline);
    }
    this.glowMesh = null;
    if (glowGeometry) {
      this.glowMesh = bindSkinned(glowGeometry, glowMaterial(), this.skeleton, b);
      this.inner.add(this.glowMesh);
    }

    this.time = Math.random() * 10;
    this.phase = Math.random() * 6.28;
    this.move = 0;
    this.moveTarget = 0;
    this.P = new Float32Array(rig.size);     // 계산 중인 포즈
    this.Q = new Float32Array(rig.size);     // 동작 포즈
    this.cur = new Float32Array(rig.size);   // 마지막으로 적용한 포즈
    this.snap = new Float32Array(rig.size);  // 동작 전환 시 이어 붙이기용
    this.xfade = 0;
    this.action = null;                      // { def, t, dur, loop }
    this.actions = {};                       // 이름 → 컴파일된 동작
    this.fallback = null;
    this.dead = false;
    this.deadW = 0;
    this.deadPose = null;
    this._flashT = 0;
    this._stealth = false;
    this._extraDispose = [];
    this.dangles = [];                       // 중력·관성으로 흔들리는 본(머리카락, 옷자락, 꼬리)
    this._punch = 0;                         // 맞았을 때 움찔(찌그러짐) 세기
    this._punchT = 0;
  }

  // 하위 클래스 구현: 걷기/대기 포즈를 P 에 채운다
  locomotion(P, t, move, dt) { P.fill(0); }
  // 하위 클래스 선택 구현: 발이 땅에 닿도록 하는 루트 높이 보정값
  groundOffset(P) { return 0; }
  onAction(def) {}
  onActionEnd() {}

  setMove(v) { this.moveTarget = Math.max(0, Math.min(1, v || 0)); }

  play(name, dur = 0.5, opts = {}) {
    if (this.dead) return;
    const def = this.resolveAction(name, opts) || this.fallback;
    if (!def) return;
    this.snap.set(this.cur);
    this.snap[this.rig.SPIN] = 0; this.snap[this.rig.ROLL] = 0;
    this.xfade = 1;
    this.action = { def, t: 0, dur: Math.max(0.05, dur), loop: !!(opts.loop || def.loop), hold: !!def.hold, opts, name };
    this.onAction(def, opts);
  }
  resolveAction(name) { return this.actions[name]; }

  stop() {
    if (!this.action) return;
    this.snap.set(this.cur);
    this.snap[this.rig.SPIN] = 0; this.snap[this.rig.ROLL] = 0;
    this.xfade = 1;
    this.action = null;
    this.onActionEnd();
  }

  setDead(on) {
    on = !!on;
    if (on === this.dead) return;
    this.dead = on;
    if (on && this.action) { this.action = null; this.onActionEnd(); }
    if (!on) this.deadW = 0;
  }

  flash(hex = 0xffffff) {
    this._flashT = 0.12;
    for (const m of this._mats) if (m.emissive) m.emissive.set(hex).multiplyScalar(0.7);
  }

  // 맞았을 때 몸이 순간 찌그러졌다 돌아오는 반동. k: 0..1
  impact(k = 0.6) {
    this._punch = Math.max(this._punch, Math.min(1, k));
    this._punchT = 0;
  }

  setStealth(on) {
    on = !!on;
    if (on === this._stealth) return;
    this._stealth = on;
    for (const m of this._mats) {
      m.transparent = on;
      m.opacity = on ? 0.32 : 1;
      m.depthWrite = !on;
      m.needsUpdate = true;
    }
    if (this.glowMesh) this.glowMesh.visible = !on;
    if (this.outline) this.outline.visible = !on && this._outlineOn !== false;
    this.mesh.castShadow = !on;
    this.onStealth?.(on);
  }

  // 멀리 있을 때 외곽선을 꺼 그리는 양을 줄인다
  setOutline(on) {
    this._outlineOn = !!on;
    if (this.outline) this.outline.visible = this._outlineOn && !this._stealth;
    this.onOutline?.(this._outlineOn && !this._stealth);
  }

  // 흔들리는 본을 등록한다. 리그에 같은 이름의 본이 있어야 한다(부모 → 자식 순으로 등록).
  //   rest: 부모 본 기준 쉬는 방향,  grav: 중력에 끌리는 정도,  hold: 쉬는 방향을 지키려는 정도,
  //   drag: 움직임에 뒤처지는 정도,  k/damp: 용수철 세기·감쇠,  max: 쉬는 방향에서 벗어날 수 있는 최대 각,
  //   limit(dir): 부모 기준 방향을 고쳐 몸을 뚫지 않게 한다
  addDangle(name, o = {}) {
    const i = this.rig.index[name];
    if (i === undefined) return null;
    const rest = new THREE.Vector3(...(o.rest || [0, -1, 0])).normalize();
    const parentBone = this.bones[i].parent;
    const d = {
      i, rest, grav: o.grav ?? 1, hold: o.hold ?? 0.4, drag: o.drag ?? 0.1, k: o.k ?? 70, damp: o.damp ?? 7, max: o.max ?? 1.4,
      limit: o.limit || null, sway: o.sway ?? 0.03, phase: Math.random() * 6.28,
      dir: new THREE.Vector3(), vel: new THREE.Vector3(), last: new THREE.Vector3(), sv: new THREE.Vector3(), wq: new THREE.Quaternion(),
      init: false, parent: this.dangles.find((x) => this.bones[x.i] === parentBone) || null,
    };
    this.dangles.push(d);
    return d;
  }

  _updateDangles(dt) {
    this.group.updateMatrixWorld(true);
    const t = this.time;
    for (const d of this.dangles) {
      const bone = this.bones[d.i];
      if (d.parent) _dq.copy(d.parent.wq);
      else { bone.parent.matrixWorld.decompose(_dp, _dq, _ds); }
      _dp.setFromMatrixPosition(bone.matrixWorld);
      _dr.copy(d.rest).applyQuaternion(_dq);                       // 쉬는 방향(월드)
      if (!d.init || !(dt > 0)) {
        d.init = true;
        d.last.copy(_dp); d.sv.set(0, 0, 0); d.vel.set(0, 0, 0);
        d.dir.copy(_dr).multiplyScalar(d.hold).add(_dv.set(0, -d.grav, 0)).normalize();
      } else {
        _dv.subVectors(_dp, d.last).divideScalar(dt);
        d.last.copy(_dp);
        const sp = _dv.length();
        if (sp > 16) _dv.multiplyScalar(16 / sp);
        d.sv.lerp(_dv, Math.min(1, dt * 14));
        // 목표 방향: 쉬는 방향 + 중력 − 속도(뒤처짐) + 산들바람
        _dt.copy(_dr).multiplyScalar(d.hold);
        _dt.y -= d.grav;
        _dt.addScaledVector(d.sv, -d.drag);
        _dt.x += Math.sin(t * 1.7 + d.phase) * d.sway;
        _dt.z += Math.cos(t * 1.3 + d.phase) * d.sway;
        if (_dt.lengthSq() < 1e-6) _dt.copy(_dr);
        _dt.normalize();
        d.vel.addScaledVector(_dt.sub(d.dir), d.k * dt);
        d.vel.multiplyScalar(Math.exp(-d.damp * dt));
        d.dir.addScaledVector(d.vel, dt).normalize();
      }
      // 부모 기준으로 옮겨 제한을 건 뒤 본 회전으로
      _dqi.copy(_dq).invert();
      _dl.copy(d.dir).applyQuaternion(_dqi);
      let hitLimit = false;
      if (d.limit) { _dv.copy(_dl); d.limit(_dl); _dl.normalize(); hitLimit = _dv.distanceToSquared(_dl) > 1e-6; }
      const ang = d.rest.angleTo(_dl);
      _dqq.setFromUnitVectors(d.rest, _dl);
      if (ang > d.max) { _dqq.slerpQuaternions(_dident, _dqq, d.max / ang); hitLimit = true; }
      bone.quaternion.copy(_dqq);
      d.wq.copy(_dq).multiply(_dqq);
      if (hitLimit) {
        // 제한에 걸렸으면 그쪽으로 가던 속도를 죽이고 방향을 제한선으로 되돌린다
        _dl.copy(d.rest).applyQuaternion(d.wq);
        d.vel.multiplyScalar(0.5);
        d.dir.lerp(_dl, 0.7).normalize();
      }
    }
  }

  update(dt) {
    if (!(dt > 0)) dt = 0;
    if (dt > 0.1) dt = 0.1;
    const rig = this.rig, P = this.P, Q = this.Q;
    this.time += dt;
    this.move += (this.moveTarget - this.move) * Math.min(1, dt * 10);
    if (this._flashT > 0) {
      this._flashT -= dt;
      if (this._flashT <= 0) for (const m of this._mats) if (m.emissive) m.emissive.setRGB(0, 0, 0);
    }

    this.locomotion(P, this.time, this.dead ? 0 : this.move, dt);
    let groundW = 1;

    const a = this.action;
    if (a) {
      a.t += dt;
      let u = a.t / a.dur;
      let w = 1;
      const tin = Math.min(0.07, a.dur * 0.25);
      if (a.t < tin) w = a.t / tin;
      if (a.loop) {
        const hu = a.def.holdU ?? 1;
        if (u > hu) u = hu;
      } else if (a.hold) {
        if (u > 1) u = 1;
        if (a.t > a.dur + 4) { this.action = null; this.onActionEnd(); }
      } else {
        const tout = Math.min(0.14, a.dur * 0.3);
        if (a.t > a.dur - tout) w = Math.min(w, Math.max(0, (a.dur - a.t) / tout));
        if (a.t >= a.dur) { this.action = null; this.onActionEnd(); w = 0; u = 1; }
      }
      if (w > 0) {
        sampleAction(a.def, u, Q);
        if (a.def.fn) a.def.fn(Q, u, a.t, this);
        const wl = a.def.upper ? w * (1 - this.move) : w;   // 다리는 이동 중이면 걷기 유지
        const legs = this.legMask;
        const n3 = rig.count * 3;
        for (let i = 0; i < n3; i++) {
          const ww = legs && legs[i] ? wl : w;
          P[i] += (Q[i] - P[i]) * ww;
        }
        P[rig.PX] += (Q[rig.PX] - P[rig.PX]) * w;
        P[rig.PY] += (Q[rig.PY] - P[rig.PY]) * w;
        P[rig.PZ] += (Q[rig.PZ] - P[rig.PZ]) * w;
        P[rig.SPIN] = Q[rig.SPIN];
        P[rig.ROLL] = Q[rig.ROLL];
        if (a.def.noGround) groundW = 1 - w;
      }
    }

    // 동작 사이를 부드럽게 잇기
    if (this.xfade > 0) {
      const s = this.xfade * this.xfade * (3 - 2 * this.xfade);
      const n3 = rig.count * 3 + 3;
      for (let i = 0; i < n3; i++) P[i] += (this.snap[i] - P[i]) * s;
      this.xfade -= dt / 0.08;
    }

    // 사망 포즈
    if (this.dead || this.deadW > 0) {
      this.deadW = this.dead ? Math.min(1, this.deadW + dt / 0.55) : 0;
      if (this.deadPose && this.deadW > 0) {
        const s = EASE.in(this.deadW);
        const n3 = rig.count * 3 + 3;
        for (let i = 0; i < n3; i++) P[i] += (this.deadPose[i] - P[i]) * s;
        P[rig.SPIN] = 0; P[rig.ROLL] = 0;
        groundW *= 1 - s;
      }
    }

    this.applyPose(P, groundW);
    this.cur.set(P);
    if (this._punch > 0) {
      // 감쇠하는 출렁임: 위아래로 눌렸다가 되돌아온다
      this._punchT += dt;
      const e = this._punch * Math.exp(-this._punchT * 11) * Math.cos(this._punchT * 34);
      const sc = this.scale;
      this.inner.scale.set(sc * (1 + e * 0.09), sc * (1 - e * 0.13), sc * (1 + e * 0.09));
      if (this._punchT > 0.45) { this._punch = 0; this.inner.scale.setScalar(sc); }
    }
    if (this.dangles.length) this._updateDangles(dt);
    this.afterUpdate?.(dt);
  }

  applyPose(P, groundW) {
    const rig = this.rig, bones = this.bones;
    for (let i = 1; i < rig.count; i++) {
      const b = bones[i];
      b.rotation.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
    }
    const root = bones[0];
    root.rotation.set(P[0], P[1] + P[rig.SPIN], P[2]);
    const l = rig.local[0];
    root.position.set(l.x + P[rig.PX], l.y + P[rig.PY] + (groundW > 0 ? this.groundOffset(P) * groundW : 0), l.z + P[rig.PZ]);
    if (this.rollBone >= 0) bones[this.rollBone].rotation.x += P[rig.ROLL];
  }

  addDisposable(fn) { this._extraDispose.push(fn); }

  dispose() {
    this.group.removeFromParent();
    for (const m of this._mats) m.dispose();
    if (this.outlineMat) this.outlineMat.dispose();
    this.skeleton.dispose();
    for (const fn of this._extraDispose) fn();
    this._extraDispose = [];
  }
}
const _dp = new THREE.Vector3(), _ds = new THREE.Vector3(), _dr = new THREE.Vector3(), _dv = new THREE.Vector3(), _dt = new THREE.Vector3(), _dl = new THREE.Vector3();
const _dq = new THREE.Quaternion(), _dqi = new THREE.Quaternion(), _dqq = new THREE.Quaternion(), _dident = new THREE.Quaternion();
RigModel.prototype.rollBone = -1;
RigModel.prototype.legMask = null;

// 본 이름 목록으로 다리 마스크(포즈 배열 인덱스별 0/1)를 만든다
export function makeMask(rig, boneNames) {
  const m = new Uint8Array(rig.count * 3);
  for (const n of boneNames) {
    const i = rig.index[n];
    if (i === undefined) continue;
    m[i * 3] = m[i * 3 + 1] = m[i * 3 + 2] = 1;
  }
  return m;
}

export const TAU = Math.PI * 2;
export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

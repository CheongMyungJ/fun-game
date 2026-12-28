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
  uRoofA: { value: new THREE.Vector4(0, 0, 1, 0) }, uRoofB: { value: new THREE.Vector3(0, 0, 0) },      // 비와 눈을 가려 주는 가장 가까운 방: 가운데 x·z, cos, sin / 반너비, 반깊이, 처마 높이
  uWx: { value: new THREE.Vector4(0, 0, 0, 0) },                                             // 날씨: 젖음, 쌓인 눈, 지금 내리는 비, 시각
  uAirSun: { value: new THREE.Color(0, 0, 0) },                                              // 해가 있는 쪽 먼 공기에 더하는 빛(화면 색)
  uAirDir: { value: new THREE.Vector3(0, 0, 1) },                                            // 해가 있는 쪽(수평)
  uAirMist: { value: new THREE.Vector4(0, 0, 14, 0) },                                       // 물안개: 짙기, 바닥 높이, 두께, -
};
// 먼 공기: 가까운 쪽은 푸르스름하게, 멀수록 지평선 빛으로 잠기고 해가 있는 쪽은 따스하다. 낮은 땅에는 물안개가 깔린다.
// 물·물결처럼 셀 재질이 아닌 것도 같은 식을 쓴다(airGLSL)
export const AIR_PARS = '\nuniform vec3 uAirSun;\nuniform vec3 uAirDir;\nuniform vec4 uAirMist;';
export const airGLSL = (toEye, worldY) => `
	#ifdef USE_FOG
	#ifdef LITE
	{
		float arF = smoothstep( fogNear, fogFar, vFogDepth );
		gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor * mix( vec3( 0.8, 0.93, 1.1 ), vec3( 1.0 ), arF ), arF );
	}
	#else
	// 가까운 곳은 공기가 끼지 않으니 통째로 건너뛴다(화면의 절반쯤이 여기에 든다)
	if ( vFogDepth > min( fogNear, 15.0 ) ) {
		vec3 arV = ${toEye};
		float arD = length( arV ), arF = smoothstep( fogNear, fogFar, vFogDepth );
		float arS = max( - dot( arV, uAirDir ) / arD, 0.0 ), arS2 = arS * arS;
		float arM = uAirMist.x * clamp( ( arD - 22.0 ) * 0.0155, 0.0, 1.0 ) * clamp( ( uAirMist.y + uAirMist.z - ( ${worldY} ) ) / uAirMist.z, 0.0, 1.0 );
		vec3 arC = mix( fogColor * vec3( 0.8, 0.93, 1.1 ), fogColor, min( arF * 1.3 + arM, 1.0 ) ) + uAirSun * ( arS2 * arS2 * arS );
		gl_FragColor.rgb = mix( gl_FragColor.rgb, arC, 1.0 - ( 1.0 - arF ) * ( 1.0 - arM ) );
	}
	#endif
	#endif`;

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
uniform vec4 uWx;
uniform vec4 uRoofA;
uniform vec3 uRoofB;${AIR_PARS}
float gWob = 0.0, gCool = 0.0;
float gSnow = 1.0;
float gPud = 0.0;`;
// 비에 젖어 짙어지고, 눈은 위를 보는 곳에만 쌓인다. gSnow: 눈이 덜 쌓이는 길, gPud: 물이 고이는 자리(땅 재질이 정한다)
const TOON_WX = `
	if ( uWx.x + uWx.y > 0.0 ) {
		vec4 wx = uWx;
		float wxU = dot( normal, viewMatrix[ 1 ].xyz );
		vec3 wxP = cameraPosition - vViewPosition * mat3( viewMatrix );
		vec2 wxQ = wxP.xz - uRoofA.xy; wxQ = vec2( wxQ.x * uRoofA.z - wxQ.y * uRoofA.w, wxQ.x * uRoofA.w + wxQ.y * uRoofA.z );
		if ( abs( wxQ.x ) < uRoofB.x && abs( wxQ.y ) < uRoofB.y && wxP.y < uRoofB.z ) wx = vec4( 0.0 );
		diffuseColor.rgb *= 1.0 - wx.x * 0.34 * smoothstep( -0.3, 0.6, wxU );
		float wxW = gPud * smoothstep( 0.35, 0.9, wx.x ) * smoothstep( 0.93, 0.985, wxU ) * ( 1.0 - wx.y );
		if ( wxW > 0.01 ) {
			// 고인 물: 하늘을 비추고 빗방울이 동그라미를 그린다
			float wxR = 0.0;
			#ifndef LITE
			for ( int i = 0; i < 2; i ++ ) {
				vec2 rp = wxP.xz * 1.7 + float( i ) * 3.37, rc = floor( rp );
				float rh = fract( sin( dot( rc, vec2( 12.99, 78.23 ) ) ) * 4375.85 ), rt = fract( wx.w * ( 0.7 + rh * 0.5 ) + rh * 7.0 );
				float rd = length( rp - rc - 0.5 - ( rh - 0.5 ) * 0.3 );
				wxR += ( 1.0 - smoothstep( 0.0, 0.07, abs( rd - rt * 0.42 ) ) ) * ( 1.0 - rt );
			}
			#endif
			float wxF = 0.35 + 0.65 * pow( 1.0 - saturate( dot( normalize( vViewPosition ), normal ) ), 2.0 );
			diffuseColor.rgb *= 1.0 - wxW * 0.6;
			#ifdef USE_FOG
			totalEmissiveRadiance += fogColor * wxW * ( wxF * 0.5 + wxR * wx.z * 0.45 );
			#endif
		}
		if ( wx.y > 0.0 ) {
			#ifdef LITE
			float wxN = 0.5;
			#else
			float wxN = texture2D( uNoise, wxP.xz * 0.11 + wxP.y * 0.07 ).r * 0.55 + texture2D( uNoise, wxP.xz * 0.47 - wxP.y * 0.1 ).g * 0.45;
			#endif
			float wxS = smoothstep( 0.4, 0.56, wxU * 1.1 + ( wxN - 0.5 ) * 0.9 - ( 1.0 - wx.y * gSnow ) * 1.3 );
			// 눈밭: 두둑한 곳은 희고 골은 푸른 그늘이 진다. 가까이서는 알갱이가 반짝인다
			float wxD = texture2D( uNoise, vec2( wxP.x * 0.018 + wxP.z * 0.006, wxP.z * 0.05 ) ).r;
			#ifndef LITE
			wxD = wxD * 0.7 + wxN * 0.3;
			#endif
			vec3 wxC = mix( vec3( 0.5, 0.63, 0.86 ), vec3( 0.86, 0.89, 0.94 ), smoothstep( 0.42, 0.6, wxD ) * 0.8 + 0.2 );
			#ifndef LITE
			wxC += step( 0.985, fract( sin( dot( floor( wxP.xz * 26.0 ), vec2( 12.99, 78.23 ) ) ) * 4375.85 ) ) * 0.35 * smoothstep( 9.0, 3.0, length( vViewPosition ) );
			#endif
			diffuseColor.rgb = mix( diffuseColor.rgb, wxC, wxS * 0.95 );
		}
	}
	#include <lights_toon_fragment>`;
// 셀 경계를 붓으로 그은 듯 살짝 흔들고(gWob), 경계 색 띠를 살린다
const TOON_GRAD = `
uniform sampler2D gradientMap;
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection ) + gWob;
	vec3 grd = texture2D( gradientMap, vec2( dotNL * 0.5 + 0.5, 0.0 ) ).rgb;
	grd.r = mix( grd.r, grd.g, gCool );                       // 흰 천에서는 그늘 경계의 붉은 기가 얼룩처럼 보인다
	return grd;
}`;
// 살결의 그늘은 잿빛으로 죽지 않게 붉은 기를 보탠다
const TOON_SKIN = 'reflectedLight.indirectDiffuse *= vec3( 1.0 ) + vec3( 0.2, 0.0, -0.03 ) * ( smoothstep( 0.12, 0.3, diffuseColor.r - diffuseColor.b ) * smoothstep( 0.4, 0.75, diffuseColor.r ) );';
const TOON_RIM = `
	SKIN_K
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
		BODY_K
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
// 살아 움직이는 몸의 테두리 빛: 해가 비치는 쪽 가장자리가 밝게 도드라진다. 어두운 옷일수록 하늘빛을 더 받아 배경에 묻히지 않고, 노을 때는 해를 등진 쪽이 금빛으로 물든다
const TOON_BODY = `float bdK = 1.0 - smoothstep( 0.015, 0.22, dot( diffuseColor.rgb, vec3( 0.3, 0.55, 0.15 ) ) );
		if ( rimE > 0.0 ) {
		rimC += directionalLights[ 0 ].color * ( rimE * rimS * ( 0.035 + 0.075 * bdK ) ) + vec3( 0.13, 0.17, 0.26 ) * ( rimE * bdK * ( 0.35 + 0.65 * saturate( dot( normal, viewMatrix[ 1 ].xyz ) * 0.6 + 0.5 ) ) );
		rimC += uAirSun * ( rimE * 1.5 * saturate( dot( normal, ( viewMatrix * vec4( uAirDir, 0.0 ) ).xyz ) * 0.8 + 0.45 ) );
		}`;
// 잎: 해를 마주 보면 빛이 잎을 뚫고 들어와 밝게 비친다
const TOON_TRANS = (k) => `float trD = saturate( dot( -normalize( vViewPosition ), directionalLights[ 0 ].direction ) * 0.75 + 0.25 );
		rimC += diffuseColor.rgb * vec3( 1.1, 1.0, 0.5 ) * directionalLights[ 0 ].color * ( trD * trD * ${k.toFixed(3)} * 0.3 );`;
// 붓자국 결: 모델 좌표에 붙은 잡음으로 색과 셀 경계를 조금씩 흔든다
const TOON_DETAIL = (d) => `#include <color_fragment>
	{
		${d.fur ? `vec2 dtP = vec2( vObj.y * 1.15 + abs( vObj.x ) * 0.8, vObj.z * 0.26 - vObj.y * 0.2 );`
    : 'vec2 dtP = vec2( vObj.x + vObj.z * 0.73, vObj.y * 0.9 - vObj.z * 0.41 );'}
		vec4 dtN = texture2D( uNoise, dtP * ${d.s.toFixed(4)} * vec2( 1.0, ${(d.y ?? 1).toFixed(3)} ) );
		float dtB = ( dtN.b * ${d.fur ? '0.75 + dtN.r * 0.25' : '0.45 + dtN.r * 0.55'} ) - 0.5;${d.wear ? ' dtB *= 1.0 - 0.7 * wrIn;' : ''}${d.cloth ? `
		float dtS = smoothstep( 0.12, 0.3, diffuseColor.r - diffuseColor.b ) * smoothstep( 0.4, 0.75, diffuseColor.r );
		dtB *= 1.0 - dtS; gCool = ( 1.0 - dtS ) * ( 0.35 + 0.55 * smoothstep( 0.25, 0.7, min( diffuseColor.r, diffuseColor.b ) ) );` : ''}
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

// 비치게 그리기: 겹쳐 섞지 않고 화면의 점을 솎아 낸다. 어느 겹이든 같은 점이 비므로 옷 속이 들여다보이지 않는다. k: 보이는 정도(1 이면 본디대로)
const VEIL = '#include <clipping_planes_fragment>\n#ifdef VEIL\n\tif ( fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) >= opacity ) discard;\n#endif';
export function setVeil(m, k) {
  const on = k < 1; m.opacity = k; if (on === !!m.defines.VEIL) return;
  if (on) m.defines.VEIL = 1; else delete m.defines.VEIL;
  m.needsUpdate = true;
}

// 붉은빛과 푸른빛을 맞바꾸는 정도(u.x 앞몸, u.y 뒷몸)를 재질에 끼운다. 몸의 앞뒤는 본디 자세의 z 로 가른다
export function hueSwap(sh, u) {
  sh.uniforms.uHue = u;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHz;').replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvHz = position.z;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec2 uHue;\nvarying float vHz;')
    .replace('#include <color_fragment>', '#include <color_fragment>\n\tdiffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.bgr * vec3( 1.05, 1.02, 1.0 ) + vec3( 0.015, 0.03, 0.05 ) * diffuseColor.r, mix( uHue.y, uHue.x, smoothstep( -0.14, 0.1, vHz ) ) );');
}

// 셀 셰이딩 재질을 새로 만든다. opts: MeshToonMaterial 인자 + { wx 비에 젖고 눈이 쌓이는가(살아 움직이는 몸은 아니다), rim, sway:{k, y0}, detail:{ s 결 크기, a 색 세기, w 경계 흔들림, y 세로 늘임, fur 몸을 따라 누운 털결 }, spec:{ k, p } 윤기, trans 잎에 비치는 역광 }
// 살결(닮게 빚는 얼굴): 셀 경계 대신 빛이 살 속으로 번지는 부드러운 그늘. 붉은빛이 가장 멀리 번진다. aFace: x 윤기, y 눈알(1), z 감으면 펴지는 윗눈꺼풀(그려 둔 그늘이 늘어나지 않게 살빛으로 덮는다)
const FLESH_GRAD = `
uniform sampler2D gradientMap;
varying vec3 vFace;
uniform vec3 uLid;
uniform vec4 uLook;
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float d = dot( normal, lightDirection );
	vec3 w = mix( vec3( 0.42, 0.26, 0.2 ), vec3( 0.6 ), vFace.y ), s = saturate( ( d + w ) / ( 1.0 + w ) );
	return s * ( 1.35 - 0.35 * s );
}`;
// 사람의 옷과 머리카락: 만화의 두 단 그늘을 바탕에 두고, 경계는 천천히 넘어간다
const SOFT_GRAD = `
uniform sampler2D gradientMap;
uniform float uHair;
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float d = dot( normal, lightDirection ) + gWob * 0.15, s = mix( smoothstep( -0.22, 0.75, d ), smoothstep( 0.04, 0.28, d ), 0.5 );
	return vec3( s ) * mix( vec3( 1.1, 0.98, 0.94 ), vec3( 1.0 ), smoothstep( 0.1, 0.8, s ) );
}`;
// 구운 옷(wear.js): uv 의 가로가 2 를 넘는 곳. 그림 하나는 결(법선)과 그늘, 하나는 둘째 빛깔 자리·무늬·닳은 모서리. aTrim: 둘째 빛깔과 재질
export const wearTex = { uWearN: { value: null }, uWearT: { value: null } };
const WEAR_PARS = '\nvarying vec4 vTrim;\nuniform sampler2D uWearN, uWearT;\nfloat wrIn = 0.0, wrK = 1.0; vec4 wrN = vec4( 0.5, 0.5, 0.8, 1.0 ), wrT = vec4( 0.0 );';
// 비스듬히 꺾인 주름에서 그림이 너무 뭉개지면 옆 조각의 빛깔이 번지므로, 뭉개는 정도(wrG)를 묶어 둔다
const WEAR_MAP = `
	wrIn = step( 1.5, vMapUv.x );
	{ vec2 wrU = vec2( vMapUv.x - 2.0, vMapUv.y ), wrX = dFdx( wrU ), wrY = dFdy( wrU ); float wrG = min( 1.0, 0.003 / max( 1e-6, max( length( wrX ), length( wrY ) ) ) ); vec4 wrA = textureGrad( uWearN, wrU, wrX * wrG, wrY * wrG ), wrB = textureGrad( uWearT, wrU, wrX * wrG, wrY * wrG ), wrM = texture2D( map, vMapUv );
	if ( wrIn > 0.5 ) { wrN = wrA; wrT = wrB; } else diffuseColor *= wrM; }`;
const WEAR_COL = `
	if ( wrIn > 0.5 ) {
		float wrC = floor( vTrim.a * 5.0 + 0.001 ) * 0.2, wrS = step( 0.3, wrC ) * step( wrC, 0.5 ), wrH = step( 0.5, wrC ) * step( wrC, 0.7 ), wrL = step( 0.7, wrC ); wrK = wrN.b * 1.25;
		vec3 wrB = mix( diffuseColor.rgb, vTrim.rgb, wrT.r );
		wrB *= 1.0 + wrT.g * ( 0.05 + 0.2 * wrS );
		wrB = mix( wrB, wrB * 1.35 + 0.05, wrT.b * ( 0.3 * wrH + 0.55 * wrL ) );
		wrB *= mix( vec3( 0.36, 0.3, 0.4 ), vec3( 1.0 ), smoothstep( 0.0, 1.0, wrK ) ) * ( 1.0 + 0.5 * max( 0.0, wrK - 1.0 ) );
		diffuseColor.rgb = wrB * ( gl_FrontFacing ? 1.0 : 0.55 );
	}`;
const WEAR_NOR = `
	if ( wrIn > 0.5 ) {
		vec3 wrP = - vViewPosition, wq0 = dFdx( wrP ), wq1 = dFdy( wrP ), wa = cross( wq1, normal ), wb = cross( normal, wq0 ); vec2 ws0 = dFdx( vMapUv ), ws1 = dFdy( vMapUv );
		vec3 wT = wa * ws0.x + wb * ws1.x, wB = wa * ws0.y + wb * ws1.y; float wD = max( dot( wT, wT ), dot( wB, wB ) ), wF = wD == 0.0 ? 0.0 : inversesqrt( wD );
		vec2 wN = ( wrN.xy * 255.0 - 128.0 ) / 127.0; normal = normalize( normal * sqrt( max( 0.04, 1.0 - dot( wN, wN ) ) ) + ( wT * wN.x + wB * wN.y ) * wF );
	}`;
// 비단은 결을 따라 부드럽게, 가죽은 낮게, 옻칠은 또렷하게, 쇠는 하늘과 땅을 비추듯 끊어지게 빛난다
const WEAR_SPEC = `if ( wrIn > 0.5 || vTrim.a > 0.15 ) {
			vec3 wV = normalize( vViewPosition ), wL = directionalLights[ 0 ].direction; float wC = floor( vTrim.a * 5.0 + 0.001 ) * 0.2, wH = saturate( dot( normal, normalize( wL + wV ) ) ), wD = smoothstep( 0.0, 0.4, dot( normal, wL ) ), wE = pow( 1.0 - saturate( dot( normal, wV ) ), 3.0 ); vec3 wS = directionalLights[ 0 ].color;
			if ( wC < 0.3 ) rimC += diffuseColor.rgb * wS * wE * 0.16;
			else if ( wC < 0.5 ) rimC += wS * ( wD * ( pow( wH, 9.0 ) * 0.05 + pow( wH, 42.0 ) * 0.06 ) * ( 0.6 + 1.8 * wrT.g ) * ( 0.25 + diffuseColor.rgb ) + diffuseColor.rgb * wE * 0.2 );
			else if ( wC < 0.7 ) rimC += wS * wD * ( pow( wH, 14.0 ) * 0.045 + pow( wH, 60.0 ) * 0.06 ) * ( 0.35 + diffuseColor.rgb ) * wrK;
			else { float wR = dot( reflect( - wV, normal ), viewMatrix[ 1 ].xyz ), wG = step( 0.9, wC ), wQ = pow( wH, 48.0 );
				rimC += wS * wD * ( smoothstep( 0.28, 0.5, wQ ) * 0.16 + wQ * 0.1 ) * mix( vec3( 1.0 ), diffuseColor.rgb * 1.6 + 0.15, wG ) * wrK;
				rimC += ( diffuseColor.rgb * ( 0.5 + 1.1 * wG ) + 0.02 ) * reflectedLight.indirectDiffuse / max( vec3( 0.05 ), diffuseColor.rgb ) * smoothstep( 0.1, 0.62, wR ) * ( 0.25 + 0.3 * wG ) * wrK; }
		}`;
// 사실체 머리카락: 무늬 그림의 머리칸(HAIR_V)에 든 곳에만 가는 올을 새기고, 올을 따라 흐르는 윤기를 얹고, 끝은 올마다 다른 길이로 솎는다
export const HAIR_V = [1 - 328 / 384, 1 - 272 / 384];
const HAIR_COL = `
	float hrIn = step( vMapUv.x, 1.5 ) * step( ${HAIR_V[0].toFixed(5)}, vMapUv.y ) * step( vMapUv.y, ${HAIR_V[1].toFixed(5)} ), hrT = ( ${HAIR_V[1].toFixed(5)} - vMapUv.y ) / ${(HAIR_V[1] - HAIR_V[0]).toFixed(5)}, hrA = 0.5, hrB = 0.5;
	if ( hrIn > 0.5 ) {
		float hrU = vMapUv.x * 420.0, hrF = saturate( 1.0 - fwidth( hrU ) * 0.8 ), hrG = saturate( 1.0 - fwidth( hrU ) * 0.28 );
		float hrI = floor( hrU ), hrW = smoothstep( 0.0, 1.0, fract( hrU ) );
		hrA = mix( 0.5, mix( fract( sin( hrI * 91.7 ) * 4375.85 ), fract( sin( ( hrI + 1.0 ) * 91.7 ) * 4375.85 ), hrW ), hrF );
		float hrC = vMapUv.x * 130.0 + sin( hrT * 5.0 ) * 0.3; float hrJ = floor( hrC );
		hrB = mix( 0.5, mix( fract( sin( hrJ * 57.3 ) * 1375.85 ), fract( sin( ( hrJ + 1.0 ) * 57.3 ) * 1375.85 ), smoothstep( 0.0, 1.0, fract( hrC ) ) ), hrG );
		float hrE = 0.72 + 0.34 * fract( sin( hrJ * 57.3 ) * 1375.85 ), hrQ = abs( fract( hrC ) - 0.5 ) * 2.0;
		float hrO = saturate( ( hrE - hrT ) * 5.0 ) + 0.02; if ( hrT > 0.55 && hrG > 0.66 && hrQ > hrO && 1.0 - hrO > fwidth( vMapUv.x * 130.0 ) * 2.6 ) discard;          // 한 점보다 좁은 틈은 자글거리는 구멍으로만 보인다
		if ( hrT < 0.055 && hrG > 0.4 && hrT < 0.05 * fract( sin( hrJ * 23.1 ) * 1375.85 ) * ( 0.3 + 0.7 * hrQ ) ) discard;          // 이마선에서 난 머리(up): 뿌리가 올마다 다른 자리에서 시작한다
		diffuseColor.rgb *= ( 0.7 + 0.34 * hrB + 0.26 * hrA ) * mix( 0.8, 1.0, smoothstep( 0.0, 0.25, hrT ) ) * ( gl_FrontFacing ? 1.0 : 0.84 );
	}`;
// 올의 방향은 꼭짓점에 심어 둔 것(hair.js 의 combFlow)을 쓴다: 면마다 셈하면 윤기가 조각조각 끊긴다
const HAIR_SPEC = `if ( hrIn > 0.5 ) {
			vec3 hrD = vHair - normal * dot( vHair, normal ); hrD = normalize( hrD + vec3( 0.0, 1e-4, 0.0 ) );
			vec3 hrL = directionalLights[ 0 ].direction, hrH = normalize( hrL + normalize( vViewPosition ) ); float hrK = smoothstep( -0.15, 0.5, dot( normal, hrL ) ) * smoothstep( 0.02, 0.2, hrT ) * ( 1.0 - 0.85 * smoothstep( 5.0, 13.0, fwidth( vMapUv.x * 420.0 ) ) );          // 가마처럼 올이 한 점에 모이는 곳은 윤기가 자글거린다
			
			float hr1 = dot( normalize( hrD + normal * ( 0.1 + 0.32 * ( hrB - 0.5 ) ) ), hrH ), hr2 = dot( normalize( hrD + normal * ( -0.12 + 0.4 * ( hrA - 0.5 ) ) ), hrH );
			float hrS1 = pow( max( 0.0, 1.0 - hr1 * hr1 ), 48.0 ), hrS2 = pow( max( 0.0, 1.0 - hr2 * hr2 ), 9.0 );
			rimC += directionalLights[ 0 ].color * hrK * uHair * ( hrS1 * ( 0.055 + diffuseColor.rgb * 0.7 ) * ( 0.25 + 1.3 * hrA ) + hrS2 * ( 0.008 + diffuseColor.rgb * 0.62 ) * ( 0.15 + 1.4 * hrB ) );
		}`;
const FLESH_SPEC = `vec3 flV = normalize( vViewPosition ), flL = directionalLights[ 0 ].direction, flH = normalize( flL + flV );
		float flN = saturate( dot( normal, flH ) ), flD = smoothstep( -0.05, 0.45, dot( normal, flL ) ), flF = 0.35 + 0.65 * pow( 1.0 - saturate( dot( normal, flV ) ), 3.0 );
		rimC += directionalLights[ 0 ].color * flD * ( 1.0 - vFace.y ) * ( pow( flN, 9.0 ) * 0.045 * flF * ( 1.0 + uLook.z ) + pow( flN, 34.0 ) * ( 0.035 + 0.22 * vFace.x ) * max( 0.0, 1.0 + 1.6 * uLook.z ) * flF );
		if ( vFace.y > 0.5 ) {
			float flA = dot( normal, normalize( vec3( -0.2, 0.13, 0.96 ) ) ), flB = dot( normal, normalize( vec3( 0.2, -0.17, 0.96 ) ) );
			rimC += ( directionalLights[ 0 ].color * 0.35 + 0.35 ) * ( smoothstep( 0.993, 0.9965, flA ) + 0.05 * smoothstep( 0.985, 0.9995, flB ) ) * uLook.w;
		}`;
// (onBeforeCompile 은 clone() 으로 복사되지 않으므로 복제 대신 이 함수를 다시 부른다)
const centroid = (src, kind) => ['uv', 'color', 'normal'].reduce((q, k) => q.replace(`#include <${k}_pars_${kind}>`, THREE.ShaderChunk[`${k}_pars_${kind}`]), src).replace(/^(\s*)varying (vec\d) (vMapUv|vColor|vNormal|vTrim|vHair|vFace);/gm, '$1centroid varying $2 $3;');
export function makeToon(opts = {}) {
  const { rim = 0.5, skin = false, sway = null, emissiveByColor = false, wx = true, detail = null, spec = null, trans = 0, hue = false, flesh = false, soft = false, wear = false, ...rest } = opts;
  if (!env.uNoise.value) env.uNoise.value = noiseTexture();
  const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp(), ...rest });
  if (flesh) { m.userData.look = { value: new THREE.Vector4(0, 0, 0, 1) }; m.userData.pose = { value: new THREE.Vector2() }; m.userData.lid = { value: new THREE.Color(1, 0.8, 0.7) }; }          // 눈길과 윤기·눈빛, 깜빡임·표정의 정도
  if (soft) m.userData.hair = { value: soft.gloss ?? 1 };
  if (hue) m.userData.hue = { value: new THREE.Vector2() };                 // 앞몸·뒷몸: 0 본디 빛 → 1 붉은빛과 푸른빛을 맞바꾼 빛(첫 범)
  m.onBeforeCompile = (sh) => {
    const lite = shading.lite, dt = !lite && detail;
    for (const k in env) sh.uniforms[k] = env[k];
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>' + (lite ? '\n#define LITE' : '') + TOON_PARS + (dt ? '\nvarying vec3 vObj;' : ''))
      .replace('#include <clipping_planes_fragment>', VEIL)
      .replace('#include <gradientmap_pars_fragment>', flesh ? FLESH_GRAD : soft ? SOFT_GRAD : TOON_GRAD)
      .replace(TOON_OUT, TOON_RIM.replace('RIM_K', rim.toFixed(3) + (soft && rest.map ? ' * ( 1.0 - 0.88 * hrIn )' : '')).replace('SPEC_K', flesh ? FLESH_SPEC : soft && rest.map ? HAIR_SPEC + (wear ? WEAR_SPEC : '') : spec ? TOON_SPEC(spec.k, spec.p ?? 40) : '').replace('TRANS_K', trans ? TOON_TRANS(trans) : '').replace('BODY_K', wx ? '' : TOON_BODY).replace('SKIN_K', skin ? TOON_SKIN : flesh ? 'reflectedLight.indirectDiffuse *= mix( vec3( 1.16, 0.96, 0.88 ), vec3( 1.0 ), vFace.y );' : ''));
    sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', airGLSL('vViewPosition * mat3( viewMatrix )', 'cameraPosition.y - arV.y'));
    if (hue) hueSwap(sh, m.userData.hue);
    if (flesh) { sh.uniforms.uLook = m.userData.look; sh.uniforms.uPose = m.userData.pose; sh.uniforms.uLid = m.userData.lid; sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n\tdiffuseColor.rgb = mix( diffuseColor.rgb, uLid, vFace.z );'); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aFace, aBlink, aExpr;\nvarying vec3 vFace;\nuniform vec4 uLook;\nuniform vec2 uPose;').replace('#include <uv_vertex>', '#include <uv_vertex>\n\tvFace = aFace; vMapUv += uLook.xy * aFace.y;').replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvec3 fcD = aBlink * uPose.x + aExpr * uPose.y; transformed += fcD; ');
      // 감긴 눈꺼풀: 접혀 있던 살이 펴지므로 접힌 자리의 그늘(정점 색)과 안쪽을 보던 법선도 함께 편다
      sh.vertexShader = sh.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n\tvFace.z *= smoothstep( 0.35, 0.95, dot( aBlink * uPose.x + aExpr * uPose.y, aBlink ) / max( dot( aBlink, aBlink ), 1e-9 ) );\n\tvColor.rgb = mix( vColor.rgb, vec3( 1.0 ), vFace.z );').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n\tobjectNormal = normalize( mix( objectNormal, vec3( objectNormal.x * 0.4, 0.12, 1.0 ), vFace.z * 0.85 ) );'); }
    if (wx) sh.fragmentShader = sh.fragmentShader.replace('#include <lights_toon_fragment>', TOON_WX);
    if (dt) {
      sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', TOON_DETAIL(detail));
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vObj;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvObj = position;');
    }
    if (soft) {
      sh.uniforms.uHair = m.userData.hair;
      if (rest.map) { sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHair;').replace('#include <map_fragment>', '#include <map_fragment>' + HAIR_COL); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aHair;\nvarying vec3 vHair;').replace('#include <skinnormal_vertex>', '#include <skinnormal_vertex>\n\tvHair = aHair;\n\t#ifdef USE_SKINNING\n\tvHair = ( skinMatrix * vec4( vHair, 0.0 ) ).xyz;\n\t#endif\n\tvHair = normalMatrix * vHair;'); }
    }
    if (wear) {
      Object.assign(sh.uniforms, wearTex);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aTrim;\nvarying vec4 vTrim;').replace('#include <uv_vertex>', '#include <uv_vertex>\n\tvTrim = aTrim;').replace('#include <project_vertex>', '#include <project_vertex>\n\t{ float lyr = fract( aTrim.a * 5.0 + 0.001 ) * 10.0; if ( lyr > 0.05 ) gl_Position = projectionMatrix * ( mvPosition * vec4( vec3( 1.0 - lyr * 0.0025 / length( mvPosition.xyz ) ), 1.0 ) ); }');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + WEAR_PARS).replace('#include <map_fragment>', WEAR_MAP).replace('#include <alphamap_fragment>', WEAR_COL + '\n#include <alphamap_fragment>').replace('#include <normal_fragment_maps>', WEAR_NOR + (soft && rest.map ? '\n\tif ( hrIn > 0.5 ) normal *= faceDirection;' : ''));          // 가닥 사이로 비치는 안쪽 면도 겉처럼 밝게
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
  // 인물: 멀어서 실낱처럼 가늘어진 면은 화소 가운데가 면 밖으로 벗어나 법선·빛깔이 엉뚱하게 늘어난다(점처럼 튄다). 덮인 자리의 가운데에서 재게 한다
  if (wear || flesh) { const was = m.onBeforeCompile; m.onBeforeCompile = (sh) => { was(sh); sh.vertexShader = centroid(sh.vertexShader, 'vertex'); sh.fragmentShader = centroid(sh.fragmentShader, 'fragment'); }; }
  const key = 'toon:' + rim.toFixed(3) + (skin ? ':sk' : '') + (emissiveByColor ? ':ec' : '') + (wx ? '' : ':nw') + (sway ? ':sw' + (sway.k ?? 0.012) + ':' + (sway.y0 ?? 1.2) : '')
    + (detail ? ':dt' + [detail.s, detail.a, detail.w, detail.y, detail.fur ? 1 : detail.cloth ? 2 : 0, detail.wear ? 1 : 0].join('/') : '') + (spec ? ':sp' + spec.k + '/' + spec.p : '') + (trans ? ':tr' + trans : '') + (hue ? ':hu' : '') + (flesh ? ':fl' : '') + (soft ? ':so' + (rest.map ? 1 : 0) : '') + (wear ? ':wr' : '');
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
// map: 무늬 칸에 색이 들어 있는 모델(살결·머리카락)은 선도 그 색을 따라가게 한다
// uPaper: 꿈사냥의 '종이 몸'. 오려 낸 종이 인형처럼 희고 굵은 테두리가 생긴다
export const uPaper = { value: 0 };
export function makeOutline(thick = 0.008, map = null, bare = false, wear = false) {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, map });
  const u = { value: thick };
  m.userData.thick = u;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uThick = u; sh.uniforms.uPaper = uPaper;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uThick, uPaper;')
      .replace('#include <skinning_vertex>', `#include <skinning_vertex>
	{
		#ifdef USE_SKINNING
			vec3 olN = normalize( objectNormal );
		#else
			vec3 olN = normalize( normal );
		#endif
		float olD = -( modelViewMatrix * vec4( transformed, 1.0 ) ).z;
		transformed += olN * ( uThick * clamp( olD * 0.11, 0.4, 3.2 ) * ( 1.0 + 2.4 * uPaper ) );
	}`);
    // 선은 바탕색을 짙게 한 색: 밝은 곳은 또렷하게, 이미 어두운 곳(검은 머리)은 은은하게
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uPaper;').replace('#include <color_fragment>', `#include <color_fragment>
	diffuseColor.rgb *= mix( vec3( 0.5, 0.44, 0.5 ), vec3( 0.13, 0.07, 0.085 ), smoothstep( 0.0, 0.14, dot( diffuseColor.rgb, vec3( 0.3, 0.55, 0.15 ) ) ) );
	diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.93, 0.88, 0.76 ), uPaper );`);
  };
  if (bare) { const was = m.onBeforeCompile; m.onBeforeCompile = (sh) => { was(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n\tif ( vMapUv.x < 1.5 && vMapUv.y > ${HAIR_V[0].toFixed(5)} && vMapUv.y < ${HAIR_V[1].toFixed(5)} ) discard;`); }; }       // 사실체 머리카락에는 선을 두르지 않는다
  // 구운 옷: 껍질을 눈에서 조금 물려, 옷 주름 사이로 선이 비집고 나오지 않고 겉테두리에만 남게 한다
  if (wear) { const was = m.onBeforeCompile; m.onBeforeCompile = (sh) => { was(sh); sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n\tgl_Position = projectionMatrix * vec4( mvPosition.xyz * ( 1.0 + 0.012 / length( mvPosition.xyz ) ), 1.0 );'); sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '\tif ( vMapUv.x < 1.5 ) diffuseColor *= texture2D( map, vMapUv );'); }; }
  m.customProgramCacheKey = () => 'outline' + (bare ? ':b' : '') + (wear ? ':w' : '');
  return m;
}
let _outline = null;
export function outlineMaterial() {
  if (!_outline) _outline = makeOutline();
  return _outline;
}

// 같은 자리의 정점 법선을 평균 낸 외곽선용 지오메트리(모서리에서 껍질이 벌어지지 않게). 속성은 원본과 공유한다.
// 같은 자리인지 가리는 열쇠. 글자 대신 수 하나로 만들어 빠르다(±26m, 0.4mm 간격)
export const spotKey = (x, y, z, k = 2500) => ((Math.round(x * k) + 65536) * 131072 + Math.round(y * k) + 65536) * 131072 + Math.round(z * k) + 65536;
export function outlineGeometry(geo) {
  if (geo.userData.outline) return geo.userData.outline;
  const pos = geo.attributes.position, nor = geo.attributes.normal;
  const n = geo.userData.lineVerts || pos.count;      // 외곽선을 그리지 않는 정점은 셈하지 않는다
  const acc = new Map();
  const keys = new Array(n);
  for (let i = 0; i < n; i++) {
    const k = spotKey(pos.getX(i), pos.getY(i), pos.getZ(i));
    keys[i] = k;
    let a = acc.get(k);
    if (!a) { a = [0, 0, 0]; acc.set(k, a); }
    a[0] += nor.getX(i); a[1] += nor.getY(i); a[2] += nor.getZ(i);
  }
  const out = new Float32Array(pos.count * 3);
  for (let i = 0; i < n; i++) {
    const a = acc.get(keys[i]);
    let l = Math.hypot(a[0], a[1], a[2]);
    if (l < 1e-6) { out[i * 3] = nor.getX(i); out[i * 3 + 1] = nor.getY(i); out[i * 3 + 2] = nor.getZ(i); continue; }
    out[i * 3] = a[0] / l; out[i * 3 + 1] = a[1] / l; out[i * 3 + 2] = a[2] / l;
  }
  const g = new THREE.BufferGeometry();
  for (const name in geo.attributes) if (name !== 'normal') g.setAttribute(name, geo.attributes[name]);
  g.setAttribute('normal', new THREE.BufferAttribute(out, 3));
  g.setIndex(geo.index);
  if (geo.userData.lineCount) g.setDrawRange(0, geo.userData.lineCount);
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

// 이름에서 뽑은 씨앗: 같은 사람은 어디서나 같은 살갗·머리 빛깔이다
export function strHash(s) { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }

// ------------------------------------------------------------------ 색칠
// color 만 주면 단색, color2 를 주면 axis(0 x, 1 y, 2 z) 방향으로 color → color2 그라데이션
// 놋쇠·금 빛깔인가(선형 rgb). 장식의 쇠붙이는 따로 적지 않아도 쇠처럼 빛난다
const brassy = (r, g, b) => r > 0.4 && g > r * 0.42 && g < r * 0.86 && b < r * 0.34;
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
export function colRGB(c) {
  let v = _colCache.get(c);
  if (!v) { _c1.set(c); v = [_c1.r, _c1.g, _c1.b]; _colCache.set(c, v); }
  return v;
}
const _va = new THREE.Vector3(), _vb = new THREE.Vector3(), _vc = new THREE.Vector3(), _vd = new THREE.Vector3();

// 판의 테두리(u, v 는 -1..1. v = -1 이 아래)
const PLATE = {
  rect: [[-1, -1], [0, -1], [1, -1], [1, 1], [0, 1], [-1, 1]],
  scale: [[-1, 0.1], [-0.72, -0.6], [0, -1], [0.72, -0.6], [1, 0.1], [0.9, 1], [-0.9, 1]],
  round: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [Math.cos((i / 8) * Math.PI * 2), Math.sin((i / 8) * Math.PI * 2)]),
  disc: Array.from({ length: 18 }, (_, i) => [Math.cos((i / 18) * Math.PI * 2), Math.sin((i / 18) * Math.PI * 2)]),
  hex: [[0, -1], [0.87, -0.5], [0.87, 0.5], [0, 1], [-0.87, 0.5], [-0.87, -0.5]],
  leaf: [[0, -1], [0.7, -0.4], [0.85, 0.2], [0, 1], [-0.85, 0.2], [-0.7, -0.4]],
  star: Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + (i / 10) * Math.PI * 2, r = i % 2 ? 0.46 : 1; return [Math.cos(a) * r, Math.sin(a) * r]; }),
  spark: Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2, r = i % 2 ? 0.3 : 1; return [Math.cos(a) * r, Math.sin(a) * r]; }),
};

// 면을 따라 위아래로 움직이는 함수를 만든다: (거리 m) → 고리 번호.
// 겹친 고리(색 경계)가 있어도 늘어나지 않게, 고리마다의 길이를 재어 센다
export function slider(S, a, f) {
  const P = new THREE.Vector3(), Q = new THREE.Vector3(), n = S.n;
  if (n > 60) {
    const f0 = Math.max(0, f - 0.3), f1 = Math.min(n - 1, f + 0.3), k = S.point(a, f1, P).distanceTo(S.point(a, f0, Q)) / (f1 - f0);
    return (y) => Math.max(0, Math.min(n - 1, f + y / k));
  }
  // 같은 각도에서 잰 길이는 기억해 둔다(미늘은 같은 각도에 여러 줄로 붙는다)
  const memo = (S.lens ||= new Map()), key = Math.round(a * 60);
  let len = memo.get(key);
  if (!len) {
    len = [0];
    S.point(a, 0, P);
    for (let i = 1; i < n; i++) { len.push(len[i - 1] + S.point(a, i, Q).distanceTo(P)); P.copy(Q); }
    memo.set(key, len);
  }
  const i0 = Math.min(n - 2, Math.floor(f)), L0 = len[i0] + (len[i0 + 1] - len[i0]) * (f - i0);
  return (y) => {
    const L = L0 + y;
    if (L <= 0) return 0;
    for (let i = 1; i < n; i++) if (len[i] >= L) { const d = len[i] - len[i - 1]; return d > 0 ? i - 1 + (L - len[i - 1]) / d : i; }
    return n - 1;
  };
}

// 회전체의 옆모습을 지나는 매끄러운 곡선으로 바꾼다(꺾임이 큰 모서리는 남긴다)
function roundProfile(pts) {
  const out = [], n = pts.length, turn = (i) => { if (i <= 0 || i >= n - 1) return 1; const a = [pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]], b = [pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]], d = (a[0] * b[0] + a[1] * b[1]) / ((Math.hypot(...a) || 1) * (Math.hypot(...b) || 1)); return d < 0.5 ? 1 : 0; }, tan = (i, k) => (turn(i) ? null : (pts[i + 1][k] - pts[i - 1][k]) / 2);
  for (let i = 0; i < n - 1; i++) for (let s = 0; s < 4; s++) { const u = s / 4, u2 = u * u, u3 = u2 * u; out.push([0, 1].map((k) => { const p = pts[i][k], q = pts[i + 1][k], a = tan(i, k) ?? q - p, b = tan(i + 1, k) ?? q - p; return (2 * u3 - 3 * u2 + 1) * p + (u3 - 2 * u2 + u) * a + (3 * u2 - 2 * u3) * q + (u3 - u2) * b; })); }
  out.push(pts[n - 1]); return out;
}
// 성긴 고리 사이에 고리를 끼워 매끄럽게 잇는다. 넘치지 않게 기울기를 눌러 둔다
function roundRings(R) {
  const n = R.length, val = (r) => [r.p[0], r.p[1], r.p[2], r.rx ?? r.r ?? 0, r.rz ?? r.r ?? 0], V = R.map(val), L = [0]; for (let i = 1; i < n; i++) L.push(L[i - 1] + Math.max(1e-5, Math.hypot(V[i][0] - V[i - 1][0], V[i][1] - V[i - 1][1], V[i][2] - V[i - 1][2])));
  const D = Array.from({ length: n - 1 }, (_, i) => V[i].map((v, k) => (V[i + 1][k] - v) / (L[i + 1] - L[i]))), M = V.map((_, i) => V[0].map((_, k) => { if (i === 0) return D[0][k]; if (i === n - 1) return D[n - 2][k]; const a = D[i - 1][k], b = D[i][k]; if (a * b <= 0) return 0; const h0 = L[i] - L[i - 1], h1 = L[i + 1] - L[i], w1 = 2 * h1 + h0, w2 = h1 + 2 * h0; return (w1 + w2) / (w1 / a + w2 / b); }));
  const out = []; let col = R[0].col, w = R[0].w, bone = R[0].bone;
  for (let i = 0; i < n - 1; i++) {
    const h = L[i + 1] - L[i], c1 = R[i + 1].col || col, wa = R[i].w || w, wb = R[i + 1].w || wa, N = h < 0.012 ? 1 : h < 0.03 ? 2 : 3; if (R[i].bone) bone = R[i].bone;
    for (let s = 0; s < N; s++) { const u = s / N, u2 = u * u, u3 = u2 * u, q = V[i].map((v, k) => (2 * u3 - 3 * u2 + 1) * v + (u3 - 2 * u2 + u) * h * M[i][k] + (3 * u2 - 2 * u3) * V[i + 1][k] + (u3 - u2) * h * M[i + 1][k]); const r = { p: q.slice(0, 3), rx: Math.max(0, q[3]), rz: Math.max(0, q[4]), col: col && c1 && c1 !== col ? mix(col, c1, u) : col }; if (wa) { if (!s || wa === wb) r.w = wa; else { r.w = {}; for (const k in wa) r.w[k] = wa[k] * (1 - u); for (const k in wb) r.w[k] = (r.w[k] || 0) + wb[k] * u; } } else if (bone) r.bone = bone; out.push(r); }
    col = c1; w = wb;
  }
  const e = R[n - 1]; out.push({ ...e, col: col, w: e.w || w }); if (!out[out.length - 1].w) { delete out[out.length - 1].w; if (bone && !e.bone) out[out.length - 1].bone = bone; } return out;
}
export class Builder {
  // opts.uv: 얼굴 텍스처를 쓰는 모델(캐릭터)용. 모든 정점에 uv 를 넣는다(기본은 흰 칸).
  constructor(rig = null, opts = {}) {
    this.rig = rig;
    this.uv = !!opts.uv; this.trim = !!opts.trim;         // trim: 구운 옷(wear.js)을 함께 담는 모델
    this.plain = opts.plain || WHITE_UV;       // 무늬 없는 정점이 가리킬 흰 칸
    this.geos = [];
    if (Builder.replay) for (const k of MUTED) this[k] = mute;
  }
  // 모양은 이미 다른 일꾼이 다 빚어 놓았을 때: 빚는 일은 모두 건너뛰고 build() 가 그 모양을 차례로 내준다(뼈대와 자세만 새로 셈한다)
  static replay = null;
  // build() 가 끝난 모양을 한 번 더 손질하는 일(몬스터: 삼각형 줄이기)
  static finish = null;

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
        for (let i = 0; i < n; i++) { uv[i * 2] = this.plain[0]; uv[i * 2 + 1] = this.plain[1]; }
        geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      }
    } else if (geo.attributes.uv) geo.deleteAttribute('uv');
    if (!geo.index) {
      const idx = new Array(n);
      for (let i = 0; i < n; i++) idx[i] = i;
      geo.setIndex(idx);
    }
    if (!geo.attributes.normal) geo.computeVertexNormals();
    if (this.trim && !geo.attributes.aTrim) { const a = new Float32Array(n * 4); const m = (this.mat || 0) + (this.layer || 0) * 0.02, c = this.brass && !o.keepUV && geo.attributes.color ? geo.attributes.color.array : null; if (m || c) for (let i = 0; i < n; i++) a[i * 4 + 3] = c && brassy(c[i * 3], c[i * 3 + 1], c[i * 3 + 2]) ? 1 + (this.layer || 0) * 0.02 : m; geo.setAttribute('aTrim', new THREE.BufferAttribute(a, 4)); }
    if (o.line === false) geo.userData.plain = true;
    this.geos.push(geo);
    return this;
  }

  // 사람을 가까이서 볼 때(this.hi) 둥근 것을 더 잘게 나눈다. 굵을수록 많이, 이미 고우면 그대로
  seg(n, r) { return !this.hi || n < 6 ? n : Math.max(n, Math.min(48, Math.round(8 + Math.abs(r) * 260))); }
  box(w, h, d, color, o) { return this.add(new THREE.BoxGeometry(w, h, d), color, o); }
  // 중심이 원점인 원기둥
  cyl(rt, rb, h, seg, color, o = {}) { return this.add(new THREE.CylinderGeometry(rt, rb, h, this.seg(seg, Math.max(rt, rb)), 1, !!o.open), color, o); }
  // 위쪽 끝이 원점이고 -Y 로 뻗는 팔다리
  limb(rt, rb, len, seg, color, o = {}) {
    const g = new THREE.CylinderGeometry(rt, rb, len, this.seg(seg, Math.max(rt, rb)), 1, !!o.open);
    g.translate(0, -len / 2, 0);
    return this.add(g, color, o);
  }
  // +Z 로 뻗는 막대(z0..z1)
  rod(r0, r1, z0, z1, seg, color, o = {}) {
    const g = new THREE.CylinderGeometry(r1, r0, z1 - z0, this.seg(seg, Math.max(r0, r1)), 1, !!o.open);
    g.rotateX(Math.PI / 2);
    g.translate(0, 0, (z0 + z1) / 2);
    return this.add(g, color, o);
  }
  ball(r, color, o = {}, detail = 1) { return this.add(new THREE.IcosahedronGeometry(r, detail), color, o); }
  // 매끈한 공/타원체(위도·경도 분할). scale 로 타원체를 만든다
  orb(r, color, o = {}, ws = 14, hs = 10) { const e = r * (o.scale == null ? 1 : typeof o.scale === 'number' ? o.scale : Math.max(...o.scale)); return this.add(new THREE.SphereGeometry(r, this.seg(ws, e), Math.max(hs, this.seg(hs, e * 0.6))), color, o); }
  // 세로(Y)로 선 캡슐: 반지름 r, 원통부 길이 len
  capsule(r, len, color, o = {}, seg = 10, cap = 4) { return this.add(new THREE.CapsuleGeometry(r, len, this.hi ? Math.max(cap, 5) : cap, this.seg(seg, r)), color, o); }
  // Y 축 둘레로 돌린 회전체. pts: [[반지름, 높이], ...] (아래 → 위)
  lathe(pts, seg, color, o = {}) {
    if (o.smooth && this.hi) pts = roundProfile(pts); return this.add(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(Math.max(0, p[0]), p[1])), this.seg(seg, Math.max(...pts.map((p) => p[0])) * (Array.isArray(o.scale) ? o.scale[0] : o.scale ?? 1))), color, o);
  }
  cone(r, h, seg, color, o = {}) { return this.add(new THREE.ConeGeometry(r, h, this.seg(seg, r), 1, !!o.open), color, o); }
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
    const g = new THREE.CylinderGeometry(r1, r0, len, this.seg(seg, Math.max(r0, r1)), 1, !!o.open);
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
    if (this.hi && rings.length > 2 && rings.length < 9 && !o.shape && !o.colorFn && !o.uv && o.even !== false) rings = roundRings(rings);
    const seg = this.hi && !o.shape && !o.uv ? this.seg(o.seg ?? 12, Math.max(...rings.map((r) => Math.max(r.rx ?? r.r ?? 0, r.rz ?? r.r ?? 0))) * 0.8) : o.seg ?? 12;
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
        const a = ((j + (o.phase || 0)) / seg) * Math.PI * 2;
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
    // 덩어리 전체가 하나로 음영지게 법선을 중심(o.soft.c)에서 뻗는 쪽으로 모은다(머리카락 다발)
    if (o.soft) {
      const nr = g.attributes.normal, c = o.soft.c, k0 = o.soft.k, body = VR.length * seg;
      for (let i = 0; i < nr.count; i++) {
        const k = o.soft.under && i < body && Math.sin((((i % seg) + (o.phase || 0)) / seg) * Math.PI * 2) < -0.1 ? 0.92 : k0;          // 두상 쪽 면도 겉과 같은 빛을 받게 한다. 그러지 않으면 가닥의 가장자리마다 검은 실선이 비친다
        const x = pos[i * 3] - c[0], y = pos[i * 3 + 1] - c[1], z = pos[i * 3 + 2] - c[2], l = Math.hypot(x, y, z) || 1;
        _va.set(nr.getX(i) * (1 - k) + (x / l) * k, nr.getY(i) * (1 - k) + (y / l) * k, nr.getZ(i) * (1 - k) + (z / l) * k).normalize();
        nr.setXYZ(i, _va.x, _va.y, _va.z);
      }
    }
    this.add(g, null, { keepUV: !!uvAt });

    // 표면 조회(f: 고리 번호(소수 가능), a: 각도)
    const lerpN = (arr, f) => { const i0 = Math.max(0, Math.min(n - 1, Math.floor(f))), i1 = Math.min(n - 1, i0 + 1); return arr[i0] + (arr[i1] - arr[i0]) * (f - i0); };
    const surf = {
      n, seg, off: boneOff, skin: o.skin || null,
      // 높이 y 에 있는 고리 번호
      atY(y) {
        for (let i = 1; i < n; i++) { const p = C[i - 1].y, q = C[i].y; if (p !== q && (y - p) * (y - q) <= 0) return i - 1 + (y - p) / (q - p); }
        return Math.abs(y - C[0].y) < Math.abs(y - C[n - 1].y) ? 0 : n - 1;
      },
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
  // o: { lift=0.004, sub=4, skin:(pos, f, a) => 가중치, span: 띠 너비 가운데 칠할 구간(-1~1). 같은 길에 겹쳐 놓을 때 쓴다 }
  band(surf, path, width, color, o = {}) {
    const lift = o.lift ?? 0.004, sub = o.sub ?? 4;
    // 가장자리 선: 살짝 넓은 짙은 띠를 밑에 깐다(껍질 외곽선은 얇은 띠에서 들쭉날쭉하다)
    if (o.edge) this.band(surf, path.map((q) => (q[2] == null ? q : [q[0], q[1], q[2] + 0.005])), width + 0.005, o.edge, { ...o, edge: null, lift: lift - 0.0012 });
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
    const P = pts.map((q) => surf.point(q[0], q[1])), N = pts.map((q) => { const v = surf.normal(q[0], q[1]); if (o.stand) { v.y *= o.stand; v.normalize(); } return v; });     // stand: 띠를 곧추세운다(목을 두른 깃)
    // smooth: 굽이가 급한 곳(목과 어깨 사이)에서 띠가 찢어져 보이지 않게 길과 방향을 고른다
    for (let k = 0; k < (o.smooth || 0); k++) for (const A of k < 3 ? [P, N] : [N]) { const c = A.map((q) => q.clone()); for (let i = 1; i < m - 1; i++) { A[i].copy(c[i]).multiplyScalar(2).add(c[i - 1]).add(c[i + 1]).multiplyScalar(0.25); if (A === N) A[i].normalize(); } }
    const pos = [], nor = [], col = [], si = [], sw = [], idx = [];
    const rgb = colRGB(color);
    const rig = this.rig;
    const side = new THREE.Vector3(), tan = new THREE.Vector3(), v = new THREE.Vector3();
    for (let i = 0; i < m; i++) {
      tan.subVectors(P[Math.min(m - 1, i + 1)], P[Math.max(0, i - 1)]).normalize();
      side.crossVectors(N[i], tan).normalize();
      const hw = pts[i][2] / 2;
      for (const sgn of o.span || [-1, 1]) {
        v.copy(P[i]).addScaledVector(N[i], lift).addScaledVector(side, sgn * hw);
        // tip: [한쪽 가장자리를 더 띄우는 만큼(부호가 쪽), 아래 y, 위 y]. 어깨로 꺾이는 자리에서 깃 아랫단이 옷 속으로 스며들지 않게
        if (o.tip) v.addScaledVector(N[i], Math.abs(o.tip[0]) * (1 + Math.sign(o.tip[0]) * sgn) * 0.5 * THREE.MathUtils.smoothstep(P[i].y, o.tip[1], o.tip[2]));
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
    // 뒤에서도 보이는 띠(목을 두른 깃의 안쪽)
    if (o.inside) { const c = colRGB(o.inside), n = pos.length / 3, k = idx.length; for (let i = 0; i < n; i++) { pos.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); nor.push(-nor[i * 3], -nor[i * 3 + 1], -nor[i * 3 + 2]); col.push(...c); if (rig) for (let q = 0; q < 4; q++) { si.push(si[i * 4 + q]); sw.push(sw[i * 4 + q]); } } for (let i = 0; i < k; i += 3) idx.push(idx[i] + n, idx[i + 2] + n, idx[i + 1] + n); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    if (rig) {
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
      g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    }
    g.setIndex(idx);
    return this.add(g, null, { line: o.line });
  }

  // 스윕 표면에서 두 선 사이를 메우는 천(깃 사이의 속살, 덧댄 앞판). left, right: 짝이 맞는 [a, f] 목록, color: 색 | (t) => 색 | (t, s) => 색(s: 왼쪽에서 오른쪽으로)
  gore(surf, left, right, color, o = {}) {
    const nu = o.nu ?? 6, m = left.length, pos = [], nor = [], col = [], si = [], sw = [], idx = [], P = new THREE.Vector3(), N = new THREE.Vector3(), lift = o.lift ?? 0.003;
    for (let j = 0; j < m; j++) {
      const each = typeof color === 'function' && color.length > 1; let rgb = each ? null : colRGB(typeof color === 'function' ? color(j / (m - 1)) : color);
      for (let i = 0; i <= nu; i++) {
        if (each) rgb = colRGB(color(j / (m - 1), i / nu));
        const t = i / nu, a = left[j][0] + (right[j][0] - left[j][0]) * t, f = left[j][1] + (right[j][1] - left[j][1]) * t;
        surf.point(a, f, P); surf.normal(a, f, N); if (surf.off) P.add(surf.off);
        pos.push(P.x + N.x * lift, P.y + N.y * lift, P.z + N.z * lift); nor.push(N.x, N.y, N.z); col.push(rgb[0], rgb[1], rgb[2]);      // 뼈의 무게는 띄우기 전 자리로 재야 밑의 천과 똑같이 휜다
        const e = this.rig ? Object.entries((surf.skin && surf.skin(P, f, a)) || surf.weights(f)).filter((x) => x[1] > 0.001).sort((A, B) => B[1] - A[1]).slice(0, 4) : null, sum = e ? e.reduce((q, x) => q + x[1], 0) : 1;
        if (e) for (let k = 0; k < 4; k++) { si.push(e[k] ? this.rig.index[e[k][0]] : 0); sw.push(e[k] ? e[k][1] / sum : 0); }
        if (j < m - 1 && i < nu) { const a0 = j * (nu + 1) + i, b0 = a0 + nu + 1; idx.push(a0, a0 + 1, b0, a0 + 1, b0 + 1, b0); }
      }
    }
    // 감는 방향을 바깥으로 맞춘다
    const v = (i) => new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]), A = v(0);
    if (v(1).sub(A).cross(v(nu + 1).sub(A)).dot(N.set(nor[0], nor[1], nor[2])) < 0) for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    if (this.rig) { g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); }
    g.setIndex(idx);
    return this.add(g, null, { line: false });
  }

  // 스윕 표면에 붙이는 작은 판들(갑옷 미늘, 비늘, 징, 꽃잎). 판마다 어두운 테두리와 살짝 솟은 속으로 되어 있다.
  //   list: [{ a, f, w, h, col, edge?, shape?: 'rect'|'scale'|'round'|'disc'|'leaf', lift?, tilt?, inset?, rot? }]   w/h: 너비·높이(m)
  //   o: { lift=0.004, tilt=0.005(아래 끝이 들리는 정도), bulge=0.003, inset=0.76 }
  plates(surf, list, o = {}) {
    const pos = [], nor = [], col = [], si = [], sw = [], idx = [];
    const P = new THREE.Vector3(), N = new THREE.Vector3(), q = new THREE.Vector3(), nn = new THREE.Vector3(), up = new THREE.Vector3(), sd = new THREE.Vector3();
    const bulge = o.bulge ?? 0.003;
    for (const it of list) {
      const tilt = it.tilt ?? o.tilt ?? 0.005, inset = it.inset ?? o.inset ?? 0.76;
      const lift = it.lift ?? o.lift ?? 0.004, f = Math.max(0.02, Math.min(surf.n - 1.02, it.f));
      surf.point(it.a, f, P); surf.normal(it.a, f, N);
      const da = 0.05, ka = surf.point(it.a + da, f, q).distanceTo(P) / da, up1 = slider(surf, it.a, f);
      const out = PLATE[it.shape || 'rect'], m = out.length, base = pos.length / 3;
      const c = Math.cos(it.rot || 0), s = Math.sin(it.rot || 0);
      const e0 = colRGB(it.edge || shade(it.col, -0.2, 0.45)), e1 = colRGB(it.col);
      const put = (u, v, h, rgb) => {
        const x = (u * c * it.w - v * s * it.h) / 2, y = (u * s * it.w + v * c * it.h) / 2;
        const a = it.a + x / ka, ff = up1(y);
        surf.point(a, ff, q); surf.normal(a, ff, nn);
        q.addScaledVector(nn, lift + tilt * (0.5 - v * 0.5) + h);
        surf.point(a, Math.min(surf.n - 1, ff + 0.1), up).sub(surf.point(a, Math.max(0, ff - 0.1), sd)).normalize();
        sd.crossVectors(up, nn);
        nn.addScaledVector(sd, -u * 0.35 * c).addScaledVector(up, v * 0.3).normalize();
        if (surf.off) q.add(surf.off);
        pos.push(q.x, q.y, q.z); nor.push(nn.x, nn.y, nn.z); col.push(rgb[0], rgb[1], rgb[2]);
        if (this.rig) {
          const w = (surf.skin && surf.skin(q, ff, a)) || surf.weights(ff);
          const ent = Object.entries(w).filter((z) => z[1] > 0.001).sort((A, B) => B[1] - A[1]).slice(0, 4);
          let sum = 0;
          for (const z of ent) sum += z[1];
          for (let k = 0; k < 4; k++) { si.push(ent[k] ? this.rig.index[ent[k][0]] : 0); sw.push(ent[k] ? ent[k][1] / sum : 0); }
        }
      };
      for (const [u, v] of out) put(u, v, 0, e0);
      for (const [u, v] of out) put(u * inset, v * inset, bulge * 0.6, e1);
      put(0, 0, bulge, e1);
      const at = (i) => q.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
      // 바깥을 보게 감는 방향을 맞춘다
      const A = at(base).clone(), B1 = at(base + 1).clone(), O = at(base + m * 2).clone();
      const flip = B1.sub(A).cross(O.sub(A)).dot(N) < 0;
      const tri = (x, y, z) => { if (flip) idx.push(x, z, y); else idx.push(x, y, z); };
      for (let i = 0; i < m; i++) {
        const j = (i + 1) % m, a0 = base + i, a1 = base + j, b0 = base + m + i, b1 = base + m + j;
        tri(a0, a1, b0); tri(a1, b1, b0); tri(b0, b1, base + m * 2);
      }
    }
    if (!pos.length) return this;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    if (this.rig) {
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
      g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    }
    g.setIndex(idx);
    return this.add(g, null, { line: !!o.line });
  }

  get empty() { return this.geos.length === 0; }

  // o.line === false 로 넣은 부품(갑옷 미늘, 무늬)은 뒤로 모아 외곽선을 그리지 않는다
  build() {
    if (Builder.replay) return Builder.replay.shift() || null;
    const g = this._merge();
    return Builder.finish ? Builder.finish(g) : g;
  }
  _merge() {
    if (!this.geos.length) return null;
    const lined = this.geos.filter((g) => !g.userData.plain), plain = this.geos.filter((g) => g.userData.plain);
    this.geos = [...lined, ...plain];
    const lineCount = plain.length && lined.length ? lined.reduce((n, g) => n + g.index.count, 0) : 0;
    const lineVerts = lineCount ? lined.reduce((n, g) => n + g.attributes.position.count, 0) : 0;
    let mark = -1, at = 0; for (const g of this.geos) { if (g.userData.mark) mark = at; at += g.attributes.position.count; }        // 나중에 그 자리에서 고쳐 쓸 조각(얼굴)의 첫 정점
    const merged = mergeGeometries(this.geos, false);
    if (!merged) throw new Error('mergeGeometries failed');
    for (const g of this.geos) g.dispose();
    this.geos = [];
    merged.userData = lineCount ? { lineCount, lineVerts } : {}; if (mark >= 0) merged.userData.mark = mark;
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    return merged;
  }
}

const mute = () => null, MUTED = Object.getOwnPropertyNames(Builder.prototype).filter((k) => k !== 'constructor' && k !== 'build' && k !== 'empty');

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

const FALL = [0, 0.55];      // 쓰러질 때 발이 땅을 떠나는 구간(0~1)
// noGround: true 면 내내, 0~1 이면 그때까지 발을 땅에 맞추지 않는다
// def: { keys: [[u, overrides, ease?], ...], upper(달리며 할 수 있음), top(윗몸만), hold, loop, noGround, hideWeapon, showRod, fn(P, u, t, model) }
// 첫 키(u=0)와 끝 키(u=1)가 없으면 자세(stance)로 채운다. hold/loop 동작은 끝 키를 채우지 않는다.
// 이웃한 두 구간이 모두 'io' 인 키는 멈추지 않고 지나가도록 기울기를 준다(넘치지 않는 단조 3차 보간).
export function compileAction(rig, stance, def) {
  // add: 키의 값을 자세에 더한다(누구에게나 쓰는 몸짓)
  const pose = (o) => { if (!def.add) return makePose(rig, stance, o); const p = makePose(rig, null, o); for (let i = 0; i < p.length; i++) p[i] += stance[i]; return p; };
  const keys = def.keys.map(([u, o, e]) => ({ u, pose: pose(o), io: !e || e === 'io', ease: EASE[e || 'io'], tan: null }));
  if (!keys.length || keys[0].u > 0) keys.unshift({ u: 0, pose: makePose(rig, stance), io: true, ease: EASE.io, tan: null });
  if (keys[keys.length - 1].u < 1 && !def.hold && !def.loop) keys.push({ u: 1, pose: makePose(rig, stance), io: true, ease: EASE.io, tan: null });
  for (let i = 1; i < keys.length - 1; i++) {
    const a = keys[i - 1], k = keys[i], b = keys[i + 1];
    if (!k.io || !b.io) continue;
    const h0 = k.u - a.u, h1 = b.u - k.u;
    k.tan = new Float32Array(rig.size);
    for (let j = 0; j < rig.size; j++) {
      const d0 = (k.pose[j] - a.pose[j]) / h0, d1 = (b.pose[j] - k.pose[j]) / h1;
      if (d0 * d1 > 0) k.tan[j] = (3 * (h0 + h1)) / ((2 * h1 + h0) / d0 + (h1 + 2 * h0) / d1);
    }
  }
  return { ...def, keys };
}

export function sampleAction(action, u, out) {
  const keys = action.keys;
  if (u <= keys[0].u) { out.set(keys[0].pose); return out; }
  const last = keys[keys.length - 1];
  if (u >= last.u) { out.set(last.pose); return out; }
  let i = 1;
  while (keys[i].u < u) i++;
  const a = keys[i - 1], b = keys[i], h = b.u - a.u, r = (u - a.u) / h, t = b.ease(r);
  const pa = a.pose, pb = b.pose;
  for (let k = 0; k < out.length; k++) out[k] = pa[k] + (pb[k] - pa[k]) * t;
  if (a.tan) { const c = h * r * (1 - r) * (1 - r); for (let k = 0; k < out.length; k++) out[k] += c * a.tan[k]; }
  if (b.tan) { const c = h * r * r * (r - 1); for (let k = 0; k < out.length; k++) out[k] += c * b.tan[k]; }
  return out;
}

// ------------------------------------------------------------------ 용수철로 따라가기
// 동작 포즈를 그대로 쓰지 않고 관절마다 용수철로 뒤쫓게 한다. 골반 → 몸통 → 팔 → 손 순으로 늦어져
// 힘이 몸통에서 손끝으로 흘러가고, 동작이 바뀌어도 끊기지 않으며, 손끝은 살짝 지나쳤다가 돌아온다.
const LAG = {     // [빠르기(rad/s), 감쇠비]
  hips: [58, 1], torso: [52, 1], arm: [50, 0.92], fore: [44, 0.82], hand: [36, 0.72], head: [30, 0.9], leg: [54, 1], tail: [26, 0.7], root: [48, 1],
};
const LAG_KEYS = Object.keys(LAG), LAG_N = LAG_KEYS.length;
export const LEAD = 0.034;                 // 뒤쫓는 만큼 미리 읽어 두어 맞는 순간이 늦어지지 않게 한다
const _lag = new Float64Array(LAG_N * 4);
let _lagDt = -1;
export function lagCoefs(dt) {
  if (dt === _lagDt) return _lag;
  _lagDt = dt;
  LAG_KEYS.forEach((k, i) => {
    const [w, z] = LAG[k], e = Math.exp(-z * w * dt), o = i * 4;
    if (z >= 1) { _lag[o] = e * (1 + w * dt); _lag[o + 1] = e * dt; _lag[o + 2] = -e * w * w * dt; _lag[o + 3] = e * (1 - w * dt); return; }
    const wd = w * Math.sqrt(1 - z * z), c = Math.cos(wd * dt), s = Math.sin(wd * dt), q = (z * w) / wd;
    _lag[o] = e * (c + q * s); _lag[o + 1] = (e * s) / wd; _lag[o + 2] = (-e * w * w * s) / wd; _lag[o + 3] = e * (c - q * s);
  });
  return _lag;
}
function lagGroup(name) {
  if (/^(root|hips|body|base)$/.test(name)) return 'hips';
  if (/^(spine|chest)$/.test(name)) return 'torso';
  if (/^(head|neck|jaw|eyes|n\d)/.test(name)) return 'head';
  if (/^hand/.test(name)) return 'hand';
  if (/^fore/.test(name)) return 'fore';
  if (/^arm/.test(name)) return 'arm';
  if (/^(leg|shin|foot|paw)/.test(name)) return 'leg';
  return 'tail';
}
const lagMaps = new WeakMap();      // 리그 → 채널별 [묶음 번호 × 4]
function lagMap(rig) {
  let m = lagMaps.get(rig);
  if (!m) {
    m = new Uint8Array(rig.count * 3 + 3).fill(LAG_KEYS.indexOf('root') * 4);
    rig.names.forEach((n, i) => { m[i * 3] = m[i * 3 + 1] = m[i * 3 + 2] = LAG_KEYS.indexOf(lagGroup(n)) * 4; });
    lagMaps.set(rig, m);
  }
  return m;
}
// 감쇠 용수철 하나(몸 기울기·맞은 반동). s: [값, 속도]
function spring(s, target, w, z, dt) {
  const n = Math.max(1, Math.ceil(dt * w * 2)), h = dt / n;
  for (let i = 0; i < n; i++) { s[1] += (w * w * (target - s[0]) - 2 * z * w * s[1]) * h; s[0] += s[1] * h; }
}
const wrapPi = (a) => { a = (a + Math.PI) % (Math.PI * 2); return a < 0 ? a + Math.PI : a - Math.PI; };

// ------------------------------------------------------------------ 모델 기반 클래스
// 리그 하나 + 스킨 메시(본체) + 선택적 발광 메시. 하위 클래스가 locomotion()을 구현한다.
const WHITE = new THREE.Color(1, 1, 1);
export class RigModel {
  // opts: { rig, geometry, glowGeometry, scale, height, bound, map(얼굴 텍스처), outline(기본 true), outlineThick, toon(재질 옵션: makeToon) }
  constructor({ rig, geometry, glowGeometry = null, scale = 1, height = 1.8, bound = null, map = null, outline = true, outlineThick = 0.008, toon = null }) {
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

    this.material = makeToon({ wx: false, ...(map ? { map } : null), ...(toon?.wear ? { side: THREE.DoubleSide, shadowSide: THREE.BackSide } : null), ...toon }); this._ember = !!toon?.emissiveByColor;
    this._mats = [this.material];
    const b = bound || new THREE.Sphere(new THREE.Vector3(0, height * 0.5, 0), height * 1.25);
    this.mesh = bindSkinned(geometry, this.material, this.skeleton, b);
    this.mesh.castShadow = true;
    this.inner.add(this.mesh);
    this.outlineMat = null;
    this.outline = null;
    if (outline) {
      this.outlineMat = makeOutline(outlineThick / Math.sqrt(scale), map, !!toon?.soft, !!toon?.wear);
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
    this.seed = Math.random() * 6.28;
    // 이동: 그룹이 실제로 움직인 거리에서 속력·방향·회전을 읽는다(inWorld). 뷰어처럼 제자리면 refSpeed 로 흉내 낸다
    this.inWorld = false;
    this.refSpeed = 6.5;                     // setMove(1) 이 뜻하는 빠르기(m/s)
    this.moveTarget = 0;
    this.move = 0;                           // 걸음 비중 0(서 있음)..1
    this.v = 0;                              // 부드럽게 한 속력(모델 단위/초)
    this.dist = 0;                           // 이번 프레임에 간 거리(모델 단위)
    this.dir = 1;                            // 뒷걸음이면 -1
    this.cyc = Math.random();                // 걸음 위상 0..1
    this.shuffle = 0;                        // 제자리에서 돌 때 발을 옮겨 딛는 정도
    this.legK = 1;                           // 다리 길이 비율(보폭의 기준)
    this._at = { x: 0, z: 0, r: 0, on: false, vf: 0, w: 0 };
    this._lx = [0, 0]; this._lz = [0, 0]; this._tn = [0, 0];      // 가속·회전에 따른 몸 기울기
    this._jx = [0, 0]; this._jz = [0, 0]; this._jy = [0, 0];      // 맞은 반동
    this.leanX = this.leanZ = this.turn = 0;
    this.P = new Float32Array(rig.size);     // 계산 중인 포즈
    this.Q = new Float32Array(rig.size);     // 동작 포즈
    this.D = new Float32Array(rig.count * 3 + 3);    // 걸음 자세에서 동작 쪽으로 벗어난 정도(용수철)
    this.Dv = new Float32Array(rig.count * 3 + 3);
    this._dOn = false;
    this._lagMap = lagMap(rig);
    this._gw = 1;                            // 발을 땅에 맞추는 정도
    this._spin = 0; this._roll = 0;          // 돌다가 끊긴 동작의 남은 각도
    this.action = null;                      // { def, t, dur, loop }
    this.actions = {};                       // 이름 → 컴파일된 동작
    this.fallback = null;
    this.dead = false;
    this.deadW = 0;
    this.deadT = 0;
    this.deadPose = null;
    this.deadAct = null;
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
    this._keepTurn();
    this.action = { def, t: 0, dur: Math.max(0.05, dur), loop: !!(opts.loop || def.loop), hold: !!def.hold, opts, name };
    this.onAction(def, opts);
  }
  resolveAction(name) { return this.actions[name]; }

  stop() {
    if (!this.action) return;
    this._keepTurn();
    this.action = null;
    this.onActionEnd();
  }
  // 빙글 도는 동작이 중간에 끊기면 남은 각도를 가까운 쪽으로 마저 돈다
  _keepTurn() {
    if (!this.action) return;
    this._spin = wrapPi(this.P[this.rig.SPIN]); this._roll = wrapPi(this.P[this.rig.ROLL]);
  }

  // now: 쓰러지는 과정 없이 이미 누운 모습으로
  setDead(on, now = false) {
    on = !!on;
    if (on === this.dead) return;
    this.dead = on;
    if (on && this.action) { this.action = null; this.onActionEnd(); }
    this.deadT = now ? 9 : 0;
    if (!on) { this.deadW = 0; this.D.fill(0); this.Dv.fill(0); this._gw = 1; }
  }

  // 옷을 갈아입어 몸이 바뀔 때: 걷던 걸음과 하던 동작을 그대로 이어받는다
  takeOver(o) {
    for (const k of CARRY) this[k] = o[k];
    Object.assign(this._at, o._at);
    const n = Math.min(this.rig.count, o.rig.count, 17) * 3;
    for (let i = 0; i < n; i++) { this.P[i] = o.P[i]; this.D[i] = o.D[i]; this.Dv[i] = o.Dv[i]; }
    if (o.action) { const a = o.action; this.play(a.name, a.dur, a.opts); if (this.action) this.action.t = a.t; }
    if (o._outlineOn === false) this.setOutline(false);
  }

  // 맞은 순간의 번쩍임: 두어 프레임 환했다가 빠르게 사그라든다. k: 밝기
  flash(hex = 0xffffff, k = 0.7) {
    if (this._flashT > FLASH - 0.03) return;      // 잇달아 맞아도 하얗게 머물러 있지 않게
    this._flashT = FLASH; this._flashHex = hex; this._flashK = k;
    for (const m of this._mats) if (m.emissive) m.emissive.set(hex).multiplyScalar(k);
  }
  tickFlash(dt) {
    if (!(this._flashT > 0)) return;
    this._flashT -= dt;
    const e = this._flashT <= 0 ? 0 : Math.min(1, this._flashT / (FLASH - 0.035));
    for (const m of this._mats) if (m.emissive) { m.emissive.set(this._flashHex).multiplyScalar(this._flashK * e * e); if (this._ember && m === this.material) m.emissive.lerp(WHITE, 1 - e); }
  }

  // 맞았을 때 움찔하는 반동. k: 0..1, (lx, lz): 힘이 향하는 쪽(모델 기준, +z 앞 / +x 왼쪽)
  impact(k = 0.6, lx = 0, lz = -1) {
    this._punch = Math.max(this._punch, Math.min(1, k) * this.squash);
    this._punchT = 0;
    this._jx[1] += lz * k * 5.5; this._jz[1] -= lx * k * 5.5; this._jy[1] += (lx * 3 + (Math.random() - 0.5) * 4) * k;
  }

  setStealth(on) {
    on = !!on;
    if (on === this._stealth) return;
    this._stealth = on;
    for (const m of this._mats) setVeil(m, on ? 0.38 : 1);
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
  // 멀리 있을 때 성긴 모양으로 바꾼다(성긴 모양을 가진 몸만)
  setFar(on) {
    const near = (this._near ||= this.mesh.geometry), far = near.userData.far;
    if (!far || !!this._far === on) return;
    this._far = on;
    this.mesh.geometry = on ? far : near;
    if (this.outline) this.outline.geometry = outlineGeometry(on ? far : near);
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

  // 그룹이 움직인 만큼에서 걸음에 쓸 속력·방향·회전 속도를 읽고, 가속과 회전에 따른 몸 기울기를 구한다
  _track(dt) {
    const at = this._at, p = this.group.position, ry = this.group.rotation.y, sc = this.scale;
    if (!(dt > 0)) { this.dist = 0; return; }
    const want = this.moveTarget > 0 && !this.dead;
    let v = 0, w = 0, dist = 0;
    if (this.inWorld) {
      const dx = p.x - at.x, dz = p.z - at.z;
      let d = Math.hypot(dx, dz);
      if (!at.on || d > 2.5) d = 0; else w = wrapPi(ry - at.r) / dt;
      at.on = true; at.x = p.x; at.z = p.z; at.r = ry;
      if (want) {
        v = Math.min(d / dt, this.refSpeed * 1.8);
        if (d > 1e-4) this.dir = (dx * Math.sin(ry) + dz * Math.cos(ry)) < -0.35 * d ? -1 : 1;
        // 벽에 막혔으면 제자리걸음을 작게
        if (v < this.refSpeed * 0.12) v = this.refSpeed * 0.12;
        dist = v * dt;
      }
    } else if (want) { v = this.moveTarget * this.refSpeed; dist = v * dt; this.dir = 1; }
    v /= sc; this.dist = dist / sc;
    const v0 = this.v;
    this.v += (v - this.v) * (1 - Math.exp(-dt * (v > this.v ? 16 : 11)));
    const full = 0.95 * Math.sqrt(this.legK), mt = want ? Math.min(1, v / full) : 0;
    this.move += (mt - this.move) * (1 - Math.exp(-dt * (mt > this.move ? 14 : 9)));
    if (this.move < 0.004 && !want) this.move = 0;
    // 회전 속도(부드럽게)
    at.w += (Math.max(-9, Math.min(9, w)) - at.w) * (1 - Math.exp(-dt * 12));
    const turning = this.action ? 0 : Math.min(1, Math.max(0, Math.abs(at.w) - 0.5) / 2.2) * (1 - this.move);
    this.shuffle += (turning - this.shuffle) * (1 - Math.exp(-dt * 9));
    if (this.shuffle < 0.01) this.shuffle = 0;
    // 몸 기울기: 박차고 나갈 때 앞으로, 멈출 때 뒤로, 돌 때 안쪽으로
    const kv = 1 / Math.sqrt(this.legK), acc = ((this.v - v0) / dt) * this.dir;
    const cl = (x, m) => (x < -m ? -m : x > m ? m : x);
    spring(this._lx, cl(acc * 0.013 * kv, 0.26), 13, 0.62, dt);
    spring(this._lz, cl(-this.v * at.w * 0.011 * kv, 0.2), 10, 0.75, dt);
    spring(this._tn, cl(at.w * 0.075, 0.42), 12, 0.8, dt);
    this.leanX = this._lx[0]; this.leanZ = this._lz[0]; this.turn = this._tn[0];
  }

  update(dt) {
    if (!(dt > 0)) dt = 0;
    if (dt > 0.1) dt = 0.1;
    const rig = this.rig, P = this.P, Q = this.Q, D = this.D, Dv = this.Dv, n3 = rig.count * 3;
    this.time += dt;
    this._track(dt);
    if (!this.inWorld) this.tickFlash(dt);

    if (this._bridge === true) this._bridge = P.slice();      // 자세 한 벌이 통째로 바뀌었다: 방금 모습에서 이어 간다
    this.locomotion(P, this.time, this.move, dt);
    if (this._bridge) { for (let i = 0; i < n3 + 3; i++) D[i] = this._bridge[i] - P[i]; this._dOn = true; this._bridge = null; }

    // ---- 동작: 걸음 자세에서 벗어날 목표를 정한다
    let w = 0, wl = 0, wr = 0, gw = 1;
    const a = this.action;
    if (this.dead && (this.deadAct || this.deadPose)) {
      if (!this.deadAct) this.deadAct = this._fallKeys();
      this.deadT += dt * (this.deadRate || 1);
      this.deadW = Math.min(1, this.deadT / 0.6);
      sampleAction(this.deadAct, Math.min(1, this.deadT / this.deadAct.dur), Q);
      w = wl = wr = 1; { const f = this.deadAct.fall || FALL; gw = 1 - EASE.io(Math.min(1, Math.max(0, (this.deadT / this.deadAct.dur - f[0]) / (f[1] - f[0])))); }
      P[rig.SPIN] = 0; P[rig.ROLL] = 0;
    } else if (a) {
      a.t += dt; if (this.holdAt !== undefined && a.t > this.holdAt) a.t = this.holdAt;      // 사진을 찍는 동안 한 순간에 멈춰 선다
      const ts = a.t + LEAD;
      let u = ts / a.dur;
      w = 1;
      if (a.loop) {
        const hu = a.def.holdU ?? 1;
        if (u > hu) u = hu;
      } else if (a.hold) {
        if (u > 1) u = 1;
        if (a.t > a.dur + 4) { this.action = null; this.onActionEnd(); w = 0; }
      } else {
        const tout = Math.min(0.16, a.dur * 0.3);
        if (ts > a.dur - tout) w = EASE.io(Math.max(0, (a.dur - ts) / tout));
        if (u > 1) u = 1;
        if (a.t >= a.dur) { this.action = null; this.onActionEnd(); w = 0; }
      }
      if (w > 0) {
        sampleAction(a.def, u, Q);
        if (a.def.fn) a.def.fn(Q, u, a.t, this);
        P[rig.SPIN] = Q[rig.SPIN]; P[rig.ROLL] = Q[rig.ROLL];
        wl = a.def.top ? 0 : a.def.upper ? w * (1 - this.move) : w;     // 다리: top 은 늘 그대로, upper 는 이동 중이면 걷기 유지
        wr = a.def.top ? 0 : w;
        if (a.def.noGround) gw = 1 - w * (a.def.noGround < 1 ? 1 - EASE.io(Math.min(1, Math.max(0, (u - a.def.noGround) / 0.12))) : 1);
      } else { P[rig.SPIN] = 0; P[rig.ROLL] = 0; }
    } else { P[rig.SPIN] = 0; P[rig.ROLL] = 0; }
    if (this._spin !== 0 || this._roll !== 0) {
      const e = Math.exp(-dt * 13);
      this._spin *= e; this._roll *= e;
      if (Math.abs(this._spin) + Math.abs(this._roll) < 0.004) this._spin = this._roll = 0;
      P[rig.SPIN] += this._spin; P[rig.ROLL] += this._roll;
    }

    this._aw = w;
    // ---- 용수철로 뒤쫓기
    if (w > 0 || this._dOn) {
      const C = lagCoefs(dt), map = this._lagMap, legs = this.legMask;
      let most = 0;
      for (let i = 0; i < n3 + 3; i++) {
        const ww = i >= n3 ? wr : legs && legs[i] ? wl : w, g = ww > 0 ? (Q[i] - P[i]) * ww : 0, o = map[i];
        const x = D[i] - g, v = Dv[i];
        const nx = C[o] * x + C[o + 1] * v, nv = C[o + 2] * x + C[o + 3] * v;
        D[i] = g + nx; Dv[i] = nv;
        P[i] += D[i];
        const m = Math.abs(D[i]) + Math.abs(nv) * 0.02;
        if (m > most) most = m;
      }
      this._dOn = w > 0 || most > 0.0015;
      if (!this._dOn) { D.fill(0); Dv.fill(0); }
    }
    this._gw += (gw - this._gw) * (1 - Math.exp(-dt * 34));
    if (gw === 1 && this._gw > 0.995) this._gw = 1;

    // ---- 맞은 반동
    const jx = this._jx, jz = this._jz, jy = this._jy;
    if (jx[0] || jx[1] || jz[0] || jz[1] || jy[0] || jy[1]) {
      spring(jx, 0, 17, 0.42, dt); spring(jz, 0, 17, 0.42, dt); spring(jy, 0, 15, 0.45, dt);
      if (Math.abs(jx[0]) + Math.abs(jz[0]) + Math.abs(jy[0]) < 0.002 && Math.abs(jx[1]) + Math.abs(jz[1]) + Math.abs(jy[1]) < 0.03) jx[0] = jx[1] = jz[0] = jz[1] = jy[0] = jy[1] = 0;
      else if (!this.dead) this.flinch(P, jx[0], jz[0], jy[0]);
    }

    this.applyPose(P, this._gw);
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

  // 맞은 쪽으로 몸통이 젖혀지고 머리가 뒤따라 흔들린다
  flinch(P, x, z, y) {
    const I = this.I, up = I.chest ?? I.n2, hd = I.head, lo = I.spine ?? I.neck ?? I.n1;
    if (lo !== undefined) { P[lo * 3] += x * 0.7; P[lo * 3 + 1] += y * 0.6; P[lo * 3 + 2] += z * 0.7; }
    if (up !== undefined && I.spine !== undefined) P[up * 3] += x * 0.35;
    if (hd !== undefined) { P[hd * 3] += x * 0.55; P[hd * 3 + 1] += y * 0.5; P[hd * 3 + 2] += z * 0.55; }
    for (const n of ['armL', 'armR']) if (I[n] !== undefined) { P[I[n] * 3] -= x * 0.6; P[I[n] * 3 + 2] += (n === 'armL' ? 1 : -1) * Math.abs(x) * 0.5; }
  }

  // 쓰러지는 동작: 무릎이 꺾이고 → 넘어가고 → 바닥에 닿아 살짝 튄 뒤 늘어진다
  _fallKeys() {
    const rig = this.rig, base = this.stance || makePose(rig), end = this.deadPose, mix = (k) => {
      const p = new Float32Array(rig.size);
      for (let i = 0; i < p.length; i++) p[i] = base[i] + (end[i] - base[i]) * k;
      return p;
    };
    const py = rig.PY, k = (u, pose, e) => ({ u, pose, io: !e, ease: EASE[e || 'io'], tan: null });
    const b1 = mix(0.22), b2 = mix(1), b3 = mix(0.93);
    b1[py] = base[py] + (end[py] - base[py]) * 0.34;
    b3[py] = end[py] * 0.95;
    return { dur: 0.85, keys: [k(0, mix(0)), k(0.3, b1, 'out'), k(0.66, b2, 'in'), k(0.8, b3, 'out'), k(1, b2, 'in')] };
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
const CARRY = ['time', 'seed', 'moveTarget', 'move', 'v', 'dist', 'dir', 'cyc', 'shuffle', 'alertT', 'calmW', 'leanX', 'leanZ', 'turn'];
const FLASH = 0.13;                       // 맞은 번쩍임이 남는 시간(초)
RigModel.prototype.squash = 1;            // 맞았을 때 찌그러지는 정도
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

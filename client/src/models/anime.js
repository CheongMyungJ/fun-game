// 사람의 재질: 맑은 두 단 그늘과 또렷한 경계, 머리 위의 윤기 띠, 가는 자줏빛 선. util.js 의 makeToon 이 anime 를 받으면 여기의 식으로 바꿔 끼운다.
import * as THREE from 'three';

const V = (h) => { const c = new THREE.Color(h); return `vec3( ${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)} )`; };
// 해(첫째 빛)가 닿는 정도는 따로 담아 두고, 나머지 빛은 부드럽게 더한다
export const ANIME_LIGHT = (face) => `
varying vec3 vViewPosition;
float gSun = 0.0, gNth = 0.0, gCast = 1.0; vec3 gFill = vec3( 0.0 );
struct ToonMaterial { vec3 diffuseColor; };
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	float d = dot( geometryNormal, directLight.direction );
	#if NUM_DIR_LIGHTS > 0
	if ( gNth < 0.5 ) gSun = smoothstep( -0.15, 0.5, d + ${face ? '0.17' : 'gWob * 0.1'} ) * ${face ? '1.0' : 'saturate( directLight.color.g / max( 1e-4, directionalLights[ 0 ].color.g ) )'}, gCast = saturate( directLight.color.g / max( 1e-4, directionalLights[ 0 ].color.g ) );
	else
	#endif
	gFill += directLight.color * ( RECIPROCAL_PI * smoothstep( -0.4, 0.9, d ) );
	gNth += 1.0;
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) { reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor ); }
#define RE_Direct RE_Direct_Toon
#define RE_IndirectDiffuse RE_IndirectDiffuse_Toon
`;
// 머리카락: 가닥을 따라 가는 줄만 옅게 긋는다. hrT: 뿌리(0) → 끝(1)
export const ANIME_HAIR = (v0, v1) => `
	float hrIn = step( vMapUv.x, 1.5 ) * step( ${v0}, vMapUv.y ) * step( vMapUv.y, ${v1} ), hrT = ( ${v1} - vMapUv.y ) / ( ${v1} - ${v0} );
	if ( hrIn > 0.5 ) {
		float hrU = vMapUv.x * 74.0 + sin( hrT * 3.0 ) * 0.25, hrF = saturate( 1.2 - fwidth( hrU ) * 1.6 ), hrI = floor( hrU ), hrH = fract( sin( hrI * 57.3 ) * 1375.85 );
		diffuseColor.rgb *= 1.0 - hrF * ( 0.2 * smoothstep( 0.34, 0.47, abs( fract( hrU ) - 0.5 ) ) * step( 0.35, hrH ) + 0.1 * hrH ) * smoothstep( 0.02, 0.3, hrT );
		diffuseColor.rgb *= mix( 0.86, 1.0, smoothstep( 0.0, 0.3, hrT ) ) * ( gl_FrontFacing ? 1.0 : 0.8 );
	}`;
const LAMPS = (n) => `
	#ifndef LITE
	if ( uLampK > 0.0 ) {
		vec3 lpS = vec3( 0.0 );
		for ( int i = 0; i < ${n}; i ++ ) {
			vec3 lpV = uLamps[ i ].xyz + vViewPosition; float lpD = dot( lpV, lpV ), lpA = saturate( 1.0 - lpD * uLamps[ i ].w );
			lpS += uLampI[ i ] * lpA * lpA * ( 0.45 + 0.55 * smoothstep( 0.0, 0.12, dot( normal, lpV * inversesqrt( lpD + 0.01 ) ) ) );
		}
		// 등불이 가까워도 살빛이 하얗게 날아가지 않게, 밝은 쪽은 천천히 오른다
		vec3 lpC = cc + bs * uLampCol * ( lpS * uLampK ); float lpT = max( lpC.r, max( lpC.g, lpC.b ) ), lpL = max( 0.6, max( cc.r, max( cc.g, cc.b ) ) );
		cc = lpC * ( min( lpT, lpL + max( 0.0, lpT - lpL ) * 0.15 ) / max( lpT, 1e-3 ) );
	}
	#endif`;
const HEAD = `
	vec3 bs = diffuseColor.rgb, anV = normalize( vViewPosition ), sunC = vec3( 0.0 ), sunD = vec3( 0.0, 1.0, 0.0 );
	#if NUM_DIR_LIGHTS > 0
	sunC = directionalLights[ 0 ].color * RECIPROCAL_PI; sunD = directionalLights[ 0 ].direction;
	#endif
	float nv = saturate( dot( normal, anV ) ), kk = gSun;
	#ifndef LITE
	if ( uCloud.z > 0.0 ) { vec3 clP = cameraPosition - vViewPosition * mat3( viewMatrix ); kk *= 1.0 - uCloud.z * smoothstep( 0.5, 0.62, texture2D( uNoise, clP.xz * 0.0052 + uCloud.xy ).r ); }
	#endif
	vec3 b2 = max( vec3( 0.0 ), mix( vec3( dot( bs, vec3( 0.3, 0.55, 0.15 ) ) ), bs, SAT ) ), amb = reflectedLight.indirectDiffuse / max( bs, vec3( 0.002 ) ) + gFill, full = b2 * ( amb + sunC );`;
const RIM = (k) => `
	cc += ( full * 0.6 + 0.04 * ( amb + sunC ) ) * ( smoothstep( 0.55, 0.72, 1.0 - nv ) * mix( 0.25, 1.0, li ) * ${k} );
	if ( gl_FrontFacing ) cc += uAirSun * ( smoothstep( 0.6, 0.76, 1.0 - nv ) * mix( 0.2, 1.0, gCast ) * RIMS * saturate( dot( normal, ( viewMatrix * vec4( uAirDir, 0.0 ) ).xyz ) * 0.8 + 0.45 ) );`;
export const ANIME_BODY = (lamps, wear, hair) => `${HEAD.replace('SAT', '1.14')}
	float anW = fwidth( kk ) * 0.6, li = smoothstep( 0.44 - anW, 0.5 + anW, kk );
	// 맨살은 붉은 그늘, 옷은 연보랏빛 그늘, 머리는 짙은 남보랏빛 그늘
	float skM = max( bs.r, max( bs.g, bs.b ) ), skS = max( uSkin.r, max( uSkin.g, uSkin.b ) ), skK = ${wear ? '( 1.0 - wrIn ) * ' : ''}${hair ? '( 1.0 - hrIn ) * ' : ''}( 1.0 - smoothstep( 0.05, 0.1, distance( bs / max( skM, 0.01 ), uSkin / max( skS, 0.01 ) ) ) ) * smoothstep( 0.45, 0.6, skM / max( skS, 0.01 ) );
	vec3 shT = mix( ${V('#b9b4e2')}, ${V('#f0b9b4')}, skK );${hair ? `
	shT = mix( shT, mix( ${V('#8d8ac8')}, ${V('#c4c4e6')}, smoothstep( 0.25, 0.75, skM ) ), hrIn );` : ''}
	vec3 cc = full * mix( shT, vec3( 1.0 ), li );
	cc += full * ${V('#280804')} * ( skK * li * ( 1.0 - li ) * 4.0 );${hair ? `
	if ( hrIn > 0.5 ) {
		vec3 up = normalize( viewMatrix[ 1 ].xyz ); float an = atan( vAnP.x, vAnP.z ), rd = mix( dot( normal, up ), normalize( vAnP ).y, 0.72 ) + dot( anV, up ) * 0.6, rw = 0.035 * sin( an * 9.0 ) + 0.03 * sin( an * 20.7 + 1.3 );
		float rt = 0.062 * ( 0.35 + 1.1 * ( 0.5 + 0.5 * sin( an * 7.2 + 2.0 ) * sin( an * 3.1 ) ) ), rA = fwidth( rd ) * 0.7, ring = smoothstep( rt + 0.02 + rA, rt - 0.012 - rA, abs( rd - 0.47 + rw ) ) * smoothstep( 0.15, 0.55, nv ) * smoothstep( -0.045, -0.01, vAnP.y );
		float hm = max( b2.r, max( b2.g, b2.b ) ); vec3 rc = mix( ${V('#8fa6e8')}, b2 / max( hm, 0.02 ) * 0.62 + 0.12, smoothstep( 0.03, 0.2, hm ) );
		cc = mix( cc, max( cc, full * 1.1 ) + rc * mix( 0.3, 1.0, li ) * min( vec3( 1.0 ), amb + sunC ), ring * min( 1.0, 0.62 * uHair ) );
	}` : ''}${wear ? `
	if ( wrIn > 0.5 || vTrim.a > 0.15 ) {
		float wC = floor( vTrim.a * 5.0 + 0.001 ) * 0.2, wH = dot( normal, normalize( sunD + anV ) ), wA = fwidth( wH );
		if ( wC > 0.3 && wC < 0.5 ) cc += ( full * 0.5 + 0.05 * sunC ) * ( smoothstep( 0.9 - wA, 0.93 + wA, wH ) * li * 0.35 );                                          // 비단
		else if ( wC > 0.5 && wC < 0.7 ) cc += ( full * 0.6 + 0.04 * sunC ) * ( smoothstep( 0.94 - wA, 0.965 + wA, wH ) * li * 0.4 );                                   // 가죽
		else if ( wC > 0.7 ) {                                                                                                                                   // 옻칠과 쇠: 하늘을 비추는 넓은 띠와 또렷한 반짝임
			float wG = step( 0.9, wC ), wR = dot( reflect( - anV, normal ), viewMatrix[ 1 ].xyz ), wB = fwidth( wR );
			cc = mix( cc, cc * 0.72, ( 1.0 - smoothstep( -0.25 - wB, -0.15 + wB, wR ) ) * 0.8 );
			cc += ( full * ( 0.55 + 0.35 * wG ) + 0.05 * ( amb + sunC ) ) * smoothstep( 0.3 - wB, 0.36 + wB, wR ) * ( 1.0 - 0.6 * smoothstep( 0.62 - wB, 0.68 + wB, wR ) );
			cc += mix( vec3( 1.0 ), b2 / max( 0.02, max( b2.r, max( b2.g, b2.b ) ) ), wG * 0.6 ) * sunC * ( smoothstep( 0.965 - wA, 0.98 + wA, wH ) * li * 0.9 );
		}
	}` : ''}${RIM('0.22').replace('RIMS', hair ? '( 1.5 - hrIn )' : '1.5')}${LAMPS(lamps)}
	vec3 outgoingLight = cc + totalEmissiveRadiance;`;
// 얼굴: 눈·눈썹은 그늘을 받지 않는다
export const ANIME_FACE = (lamps) => `${HEAD.replace('SAT', '1.14')}
	float eye = step( abs( vFace.x - 1.0 ), 0.5 ), ln = step( abs( vFace.x - 2.0 ), 0.5 );
	if ( ln > 0.5 && gl_FrontFacing || eye > 0.5 && ! gl_FrontFacing ) discard;
	vec3 anQ = ( vAnP - uEye.xyz ) / uEye.w;
	float anW = fwidth( kk ) * 0.6, li = smoothstep( 0.4 - anW, 0.46 + anW, kk ), sd = gCast;
	li = mix( li, 1.0, eye ) * mix( mix( 0.0, 0.45, eye ), 1.0, sd );
	vec3 cc = full * mix( mix( ${V('#f3bdba')}, ${V('#d8cfe6')}, eye ), vec3( 1.0 ), li ); cc += full * ${V('#280804')} * ( ( 1.0 - eye ) * li * ( 1.0 - li ) * 4.0 * sd );
	if ( vFace.x < 0.5 ) { ${RIM('0.05').replace('RIMS', '0.8')} }${LAMPS(lamps)}
	if ( ln > 0.5 ) cc = mix( cc * vec3( 0.3, 0.2, 0.22 ), ${V('#3a2030')}, 0.35 );
	vec3 outgoingLight = cc + totalEmissiveRadiance;`;

// 얼굴의 꼭짓점: 깜빡임·표정·눈길을 더하고, 테두리 껍질을 부풀리고, 눈과 눈썹을 살갗보다 조금 앞에 놓는다
const FACE_PARS = '\nattribute vec3 aFace, aBlink, aExpr;\nvarying vec3 vFace, vAnP;\nuniform vec4 uLook, uEye;\nuniform vec2 uPose;\nuniform float uLine;';
export function animeFace(sh, m) {
  const u = m.userData; sh.uniforms.uLook = u.look; sh.uniforms.uPose = u.pose; sh.uniforms.uEye = u.eye; sh.uniforms.uLine = u.line;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + FACE_PARS)
    .replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvFace = aFace; transformed += aBlink * uPose.x + aExpr * uPose.y; transformed.xy += uLook.xy * aFace.y; vAnP = transformed;')
    .replace('#include <project_vertex>', `
	if ( aFace.x > 1.5 && aFace.x < 2.5 ) { float olD = - ( modelViewMatrix * vec4( transformed, 1.0 ) ).z; transformed += normalize( objectNormal ) * ( uLine * clamp( olD * 0.16, 0.5, 4.0 ) ); }
	#include <project_vertex>
	if ( aFace.z > 0.5 ) { float anD = length( mvPosition.xyz ); gl_Position = projectionMatrix * vec4( mvPosition.xyz * ( 1.0 - aFace.z * ( 0.0004 + 0.0007 * anD ) / anD ), 1.0 ); }`)
    // 얼굴 전체가 한 그늘에 든다: 머리 한가운데에서 해 쪽으로 조금 나간 한 자리만 그림자 그림에 견준다(머리카락이 제 얼굴에 톱니 그늘을 드리우지 않는다)
    .replace('#include <shadowmap_vertex>', `#include <shadowmap_vertex>
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	{
		vec4 hdP = vec4( uEye.xyz + vec3( 0.0, 0.05, -0.05 ), 1.0 );
		#ifdef USE_SKINNING
		hdP = bindMatrixInverse * ( boneMatX * ( bindMatrix * hdP ) );
		#endif
		#ifdef USE_INSTANCING
		hdP = instanceMatrix * hdP;
		#endif
		hdP = modelMatrix * hdP; vec3 toL = - normalize( vec3( directionalShadowMatrix[ 0 ][ 0 ][ 2 ], directionalShadowMatrix[ 0 ][ 1 ][ 2 ], directionalShadowMatrix[ 0 ][ 2 ][ 2 ] ) );
		vDirectionalShadowCoord[ 0 ] = directionalShadowMatrix[ 0 ] * vec4( hdP.xyz + toL * 0.55, 1.0 );
	}
	#endif`);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFace, vAnP;\nuniform vec4 uEye;')
    // 그림은 알파를 미리 곱해 올렸다. 눈과 눈썹의 가장자리가 검게 죽지 않게 되돌린다
    .replace('#include <map_fragment>', '\tvec4 anT = texture2D( map, vMapUv ); if ( vFace.x > 0.5 && vFace.x < 1.5 ) { if ( anT.a < 0.02 ) discard; anT.rgb = min( vec3( 1.0 ), anT.rgb / pow( anT.a, 2.2 ) ); } else anT.a = 1.0;\n\tdiffuseColor.rgb *= anT.rgb; diffuseColor.a = anT.a;');
}
export const ANIME_LINE = `outgoingLight = mix( outgoingLight, ${V('#3a2030')}, 0.35 );\n#include <opaque_fragment>`;

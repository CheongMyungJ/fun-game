// 만화풍 시안: 게임 인물(몸·옷·동작)에 만화 얼굴과 머리카락을 얹고 재질·선·비율을 그림체마다 바꾼다. 얼굴·머리 바탕은 CC0 표본
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeToon, makeOutline, outlineGeometry } from '../../src/models/util.js';
import { layout } from '../../src/models/realskin.js';
import { headData } from '../../src/models/realhead.js';
import { MID, DM } from '../../src/models/realface.js';
import { paint } from './paint.js';
const V3 = THREE.Vector3, ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
const G = {}, wait = {};
const KIND = [[/Face_00_SKIN/, 'skin'], [/EyeWhite/, 'white'], [/EyeIris/, 'iris'], [/EyeHighlight/, 'hi'], [/FaceEyeline/, 'line'], [/FaceEyelash/, 'lash'], [/FaceBrow/, 'brow'], [/FaceMouth/, 'mouth'], [/HAIR/i, 'hair']];
// 자료 하나를 읽어 얼굴 조각과 머리카락으로 나눈다. 두 눈동자의 가운데를 원점, 앞을 +Z 로 놓는다
export function loadHead(name) {
  return (wait[name] ||= (async () => {
    const gl = await new GLTFLoader().loadAsync(new URL('./' + name + '.glb', import.meta.url).href), L = []; gl.scene.updateMatrixWorld(true); gl.scene.traverse((o) => { if (o.isMesh) L.push(o); });
    const box = new THREE.Box3(), M = new THREE.Matrix4(); for (const o of L) if (/EyeIris/.test(o.material.name)) box.expandByObject(o); const c = box.getCenter(new V3()); M.makeRotationY(Math.PI).multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z));
    const MORPH = (gl.parser.json.meshes.flatMap((m) => m.primitives).find((q) => q.extras?.targetNames)?.extras.targetNames || []).map((n) => n.replace(/^.*Fcl_/, '')); const out = { parts: [], hair: [], map: {} };
    for (const o of L) {
      const nm = o.material.name, k = KIND.find(([r]) => r.test(nm))?.[1]; if (!k) continue; const src = o.geometry, W = M.clone().multiply(o.matrixWorld), I = src.index.array, map = new Map(), idx = [], P = src.attributes.position, U = src.attributes.uv, N = src.attributes.normal, pos = [], uv = [], nor = [], from = [];
      const st = src.drawRange?.start || 0, ct = Number.isFinite(src.drawRange?.count) ? src.drawRange.count : I.length, v = new V3(), nm3 = new THREE.Matrix3().getNormalMatrix(W);
      for (let i = st; i < st + ct; i++) { const q = I[i]; if (!map.has(q)) { map.set(q, map.size); from.push(q); v.fromBufferAttribute(P, q).applyMatrix4(W); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(N, q).applyMatrix3(nm3).normalize(); nor.push(v.x, v.y, v.z); uv.push(U.getX(q), U.getY(q)); } idx.push(map.get(q)); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
      const mo = {}; if (o.morphTargetDictionary && src.morphAttributes.position) for (const q in o.morphTargetDictionary) { const d = src.morphAttributes.position[o.morphTargetDictionary[q]], a = new Float32Array(from.length * 3); let any = 0; const R = new THREE.Matrix3().setFromMatrix4(W); from.forEach((f, i) => { v.fromBufferAttribute(d, f).applyMatrix3(R); a[i * 3] = v.x; a[i * 3 + 1] = v.y; a[i * 3 + 2] = v.z; any ||= Math.abs(v.x) + Math.abs(v.y) + Math.abs(v.z) > 1e-6; }); if (any) mo[/^\d+$/.test(q) ? MORPH[+q] || q : q.replace(/^.*Fcl_/, '')] = a; }
      const img = o.material.map?.image; if (k === 'hair') out.hair.push({ g, img, name: nm }); else { out.parts.push({ k, g, mo }); out.map[k] ||= img; }
    }
    return (G[name] = out);
  })());
}
export const heads = G;
// ---------------------------------------------------------------- 재질
// 이미 있는 셀 재질의 마지막 색만 그림체의 셈으로 바꾼다. 그림자·안개·등불은 게임 것을 그대로 받는다
const NOISE = `
float tnH(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float tnN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(tnH(i), tnH(i + vec2(1, 0)), f.x), mix(tnH(i + vec2(0, 1)), tnH(i + 1.0), f.x), f.y); }
float tnF(vec2 p){ return tnN(p) * 0.55 + tnN(p * 2.1 + 7.0) * 0.3 + tnN(p * 4.3 + 3.0) * 0.15; }`;
const F = (v) => (+v).toFixed(4), C3 = (h) => { const c = new THREE.Color(h); return `vec3(${F(c.r)},${F(c.g)},${F(c.b)})`; };
export function styled(m, S, kind) {
  const was = m.onBeforeCompile, K = { ...S.mat, ...(S.mat[kind === 'neck' ? 'face' : kind] || {}) };
  m.onBeforeCompile = (sh) => {
    was(sh);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTn = position;');
    const code = `
    {
      vec3 bs = diffuseColor.rgb; float dg = max(0.0005, bs.g * directionalLights[0].color.g * RECIPROCAL_PI);
      float kk = ${kind === 'eye' ? '1.0' : 'clamp(reflectedLight.directDiffuse.g / dg, 0.0, 1.2)'};
      vec3 tnV = normalize(vViewPosition); float nv = saturate(dot(normal, tnV));
      float gr = dot(bs, vec3(0.3, 0.55, 0.15)); vec3 b2 = max(vec3(0.0), mix(vec3(gr), bs, ${F(K.sat ?? 1)})); b2 = pow(b2, vec3(${F(K.gam ?? 1)})) * ${F(K.val ?? 1)};
      vec3 amb = reflectedLight.indirectDiffuse / max(bs, vec3(0.002)); vec3 full = b2 * (amb * ${F(K.amb ?? 1)} + directionalLights[0].color * RECIPROCAL_PI * ${F(K.dir ?? 1)});
      ${kind === 'face' && K.bang ? `{ float bx = vTn.x * 1000.0; kk = min(kk, 1.2 * smoothstep(0.0, ${F(K.bangS ?? 0.003)}, ${F(K.bang)} + 0.004 * sin(bx * 0.11 + 1.0) + 0.0022 * sin(bx * 0.29) + vTn.x * 0.06 - vTn.y)); }` : ''}
      ${K.wob ? `kk += (tnF(vTn.xy * ${F(K.wobS ?? 26)} + vTn.z * 9.0) - 0.5) * ${F(K.wob)};` : ''}
      float li = smoothstep(${F(K.e0)}, ${F(K.e1)}, kk); vec3 shT = ${C3(K.shade)}; ${K.shade2 ? `shT = mix(${C3(K.shade2)}, shT, smoothstep(${F(K.d0 ?? 0.02)}, ${F(K.d1 ?? 0.1)}, kk));` : ''}
      vec3 cc = full * mix(shT, vec3(1.0), li);
      ${K.warm ? `cc += full * ${C3(K.warm)} * (li * (1.0 - li) * 4.0);` : ''}
      ${K.dots ? `{ float mp = length(fwidth(vTn)) * ${F(globalThis.devicePixelRatio || 1)}; float farK = smoothstep(0.0016, 0.0028, mp); vec2 dp = mat2(0.7071, -0.7071, 0.7071, 0.7071) * gl_FragCoord.xy / (${F(globalThis.devicePixelRatio || 1)} * clamp(${F(K.dots)} * 0.0024 / mp, 2.4, ${F(K.dots)})); float dd = length(fract(dp) - 0.5); float nl = dot(normal, directionalLights[0].direction); float sh = 1.0 - smoothstep(0.35, 0.5, kk); float dr = max(${F(K.dotM ?? 0.40)} * (1.0 - smoothstep(${F(K.t0 ?? 0.0)}, ${F(K.t1 ?? 0.75)}, nl)), sh * ${F(K.dotS ?? 0.36)}); vec3 ba = mix(full, full * ${C3(K.ink0 || '#ffffff')}, sh); cc = mix(ba, full * ${C3(K.ink)}, (1.0 - smoothstep(dr - 0.07, dr + 0.07, dd)) * smoothstep(0.05, 0.1, dr) * ${kind === 'face' ? '(1.0 - farK)' : '1.0'}); cc = mix(cc, full * ${C3(K.ink2 || K.ink)}, (1.0 - smoothstep(${F(K.b0 ?? -0.35)}, ${F(K.b1 ?? -0.3)}, nl)) * sh); }` : ''}
      ${K.hatch ? `{ float hh = abs(fract((gl_FragCoord.x + gl_FragCoord.y) / ${F(K.hatch)}) - 0.5); cc = mix(cc, cc * ${C3(K.ink)}, smoothstep(0.30, 0.38, hh) * smoothstep(${F(K.h1 ?? 0.45)}, ${F(K.h0 ?? 0.1)}, kk)); }` : ''}
      ${kind === 'hair' && K.ring ? `{ vec3 up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz); float d = dot(normal, up) + dot(tnV, up) * 0.6; float an = atan(vTn.x, vTn.z + 0.07); float w = ${F(K.ringW ?? 0.05)} * (0.6 * sin(an * ${F(K.ringF ?? 17)}) + 0.4 * sin(an * ${F((K.ringF ?? 17) * 2.3)} + 1.3)); float th = ${F(K.ringT ?? 0.05)} * (0.35 + 1.1 * tnN(vec2(an * ${F((K.ringF ?? 17) * 0.8)}, 3.0))); float ring = smoothstep(th + 0.02, th - 0.012, abs(d - ${F(K.ringY ?? 0.42)} + w)) * smoothstep(0.15, 0.55, nv) * smoothstep(0.0, 0.03, vTn.y); cc = mix(cc, max(cc, full * 1.1) + ${C3(K.ring)} * mix(0.3, 1.0, li), ring * ${F(K.ringK ?? 0.8)}); }` : ''}
      ${K.gloss ? `{ float gg = dot(normalize(directionalLights[0].direction + tnV), normal); cc += full * smoothstep(${F(K.g0 ?? 0.93)}, ${F(K.g1 ?? 0.96)}, gg) * li * ${F(K.gloss)}; }` : ''}
      ${K.rim ? `cc += (full * 0.6 + 0.04) * smoothstep(${F(K.r0 ?? 0.55)}, ${F(K.r1 ?? 0.72)}, 1.0 - nv) * mix(0.25, 1.0, li) * ${F(K.rim)};` : ''}
      ${K.wash ? `{ float pg = tnF(gl_FragCoord.xy / ${F(K.washS ?? 95)}); float gg = tnN(gl_FragCoord.xy * 0.8) * 0.6 + tnN(gl_FragCoord.xy * 0.33) * 0.4; float ed = smoothstep(0.42, 0.95, 1.0 - nv); cc *= 1.0 + (pg - 0.5) * ${F(K.wash)} - (gg - 0.5) * ${F(K.grain ?? 0.16)}; cc = mix(cc, cc * vec3(0.62, 0.6, 0.68), ed * ${F(K.edge ?? 0.6)}); cc = mix(cc, vec3(${F(K.paper ?? 0.8)}) * vec3(1.0, 0.965, 0.89) * (amb + directionalLights[0].color * RECIPROCAL_PI), ${F(K.pale ?? 0.1)} * (0.5 + pg)); }` : ''}
      outgoingLight = cc + totalEmissiveRadiance;
    }
    #include <opaque_fragment>`;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTn;' + NOISE).replace('#include <opaque_fragment>', code);
  };
  const k0 = m.customProgramCacheKey.bind(m); m.customProgramCacheKey = () => k0() + ':tn' + S.id + kind; m.needsUpdate = true; return m;
}
// 선: 굵기·빛깔·붓의 굵고 가늚
export function inked(m, S, w) {
  const was = m.onBeforeCompile, L = S.line; m.userData.thick.value = L.w * w;
  m.onBeforeCompile = (sh) => {
    was(sh); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + NOISE).replace('uThick * clamp( olD * 0.11, 0.4, 3.2 )', `uThick * clamp( olD * ${F(L.far ?? 0.16)}, 0.5, 4.0 )${L.vary ? ` * mix(1.0, 0.15 + 1.7 * tnN(position.xy * ${F(L.varyS ?? 16)} + position.z * 11.0), ${F(L.vary)})` : ''}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `outgoingLight = mix(outgoingLight * ${F(L.tint ?? 1)}, ${C3(L.c)}, ${F(L.mix ?? 0)});\n#include <opaque_fragment>`);
  };
  const k0 = m.customProgramCacheKey.bind(m); m.customProgramCacheKey = () => k0() + ':tn' + S.id; m.needsUpdate = true; return m;
}
// ---------------------------------------------------------------- 얼굴
const E = [0.0, 0.0]; // 눈동자 자리(왼·오른쪽 x), 자료마다 잰다
function build(face, S, sex, o) {
  const src = G[face], W = S.face[sex] || S.face, T = paint(S, sex, src.map, o), grp = new THREE.Group(); let ex = 0, n = 0;
  for (const p of src.parts) if (p.k === 'iris') { const P = p.g.attributes.position; for (let i = 0; i < P.count; i++) { ex += Math.abs(P.getX(i)); n++; } } ex /= n;
  const expr = { ...(W.expr || {}), ...(o.expr || {}) }, q = new V3();
  const warp = (x, y, z, k) => {
    // 눈: 눈동자 가운데를 붙박고 가로세로를 늘린다. 멀어질수록 덜
    const s = x < 0 ? -1 : 1, cx = s * ex, dx = x - cx, w = Math.exp(-((dx / 0.026) ** 2 + (y / 0.026) ** 2) * 0.42), f = z > 0 || k !== 'skin' ? w : w * ss(-0.03, 0, z);
    const kx = lerp(1, W.eyeW ?? 1, f), ky = lerp(1, W.eyeH ?? 1, f); let X = cx + dx * kx, Y = y * ky; const tilt = (W.tilt || 0) * f; Y += (Math.abs(x) - ex) * tilt; X += s * (W.apart || 0) * Math.exp(-((y / 0.045) ** 2)); if (k === 'brow') { Y += (W.browY || 0); }
    Y += (W.eyeY || 0) * Math.exp(-((y / 0.05) ** 2)) * ss(-0.05, 0.02, z);
    const d = ss(-0.018, -0.085, y); X *= 1 + (W.jaw || 0) * d + (W.cheek || 0) * Math.exp(-(((y + 0.04) / 0.028) ** 2)); Y += (W.chin || 0) * ss(-0.035, -0.09, y); X = lerp(X, X * (W.mouthK ?? 1), Math.exp(-(((y + 0.066) / 0.02) ** 4)) * Math.exp(-((x / 0.034) ** 4)) * ss(-0.02, 0.0, z)); X *= 1 + (W.round || 0) * ss(-0.055, -0.1, y) * ss(0.0, 0.03, z); if (k === 'iris' || k === 'hi') { const ik = W.irisK ?? 1; X = lerp(cx, X, ik); Y = (Y - (W.eyeY || 0)) * ik + (W.eyeY || 0) + (W.irisY || 0); } X *= W.wide || 1; const Z = z * (W.deep || 1) + (W.nose || 0) * Math.exp(-(((x) / 0.009) ** 2 + ((y + 0.03) / 0.012) ** 2)); return [X, Y, Z];
  };
  const skinG = [];
  for (const p of src.parts) {
    if (p.k === 'lash' && S.noLash) continue; if (p.k === 'hi' && T.noHi) continue; const g = p.g.clone(), P = g.attributes.position, a = P.array; for (const m in expr) { const d = p.mo[m]; if (d) for (let i = 0; i < a.length; i++) a[i] += d[i] * expr[m]; }
    for (let i = 0; i < P.count; i++) { const r = warp(a[i * 3], a[i * 3 + 1], a[i * 3 + 2], p.k); a[i * 3] = r[0]; a[i * 3 + 1] = r[1]; a[i * 3 + 2] = r[2]; }
    if (p.k === 'skin') { const N = g.attributes.normal, fl = S.flatN ?? 0.8, isEar = p.g.index.count < 1200; if (!isEar) for (let i = 0; i < N.count; i++) { q.set(a[i * 3], (a[i * 3 + 1] + 0.02) * 0.45, a[i * 3 + 2] + 0.085).normalize(); const x = lerp(N.getX(i), q.x, fl), y = lerp(N.getY(i), q.y, fl), z = lerp(N.getZ(i), q.z, fl), l = Math.hypot(x, y, z); N.setXYZ(i, x / l, y / l, z / l); } skinG.push(g); continue; }
    const ord = { mouth: 1, white: 2, iris: 3, hi: 4, line: 5, lash: 6, brow: 7 }[p.k], m = styled(makeToon({ wx: false, vertexColors: false, map: T[p.k], side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -ord }), S, 'eye'); const me = new THREE.Mesh(g, m); me.renderOrder = ord + (p.k === 'brow' || p.k === 'line' || p.k === 'lash' ? 0 : 0); me.receiveShadow = false; grp.add(me);
  }
  for (const g of skinG) { const m = styled(makeToon({ wx: false, vertexColors: false, map: T.skin, side: THREE.DoubleSide }), S, 'face'), me = new THREE.Mesh(g, m); me.castShadow = true; me.receiveShadow = false; grp.add(me); const lg = g.clone(), li = g.index.array, lp = g.attributes.position, keep = []; for (let i = 0; i < li.length; i += 3) { const x = Math.abs(lp.getX(li[i])), y = lp.getY(li[i]), z = lp.getZ(li[i]); if (z > -0.005 && x < 0.046 && y > -0.082) continue; keep.push(li[i], li[i + 1], li[i + 2]); } lg.setIndex(keep); line(lg, S, S.line?.face ?? 0.7, T.skin, grp); }
  return { grp, T, ex };
}
function line(g, S, w, map, grp) { if (!S.line) return; g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); const m = inked(makeOutline(0.002, map), S, w), me = new THREE.Mesh(outlineGeometry(g), m); me.frustumCulled = false; grp.add(me); }
// 머리카락: 조각을 한 덩이로 잇고, 그림은 결만 남겨 고른 빛깔로 물들인다
function hairOf(name, S, sex, o, T) {
  const src = G[name], by = new Map(); for (const h of src.hair) { if (o.drop?.(h)) continue; const k = h.img; k.tie = o.tieOf?.test(h.name); if (!by.has(k)) by.set(k, []); by.get(k).push(h.g.clone()); } const grp = new THREE.Group(), W = S.hair[sex] || S.hair;
  for (const [img, L] of by) {
    const g = L.length > 1 ? mergeGeometries(L) : L[0], P = g.attributes.position; if (o.keep) { const I = g.index.array, q = []; for (let i = 0; i < I.length; i += 3) if (o.keep([I[i], I[i + 1], I[i + 2]].map((v) => [P.getX(v), P.getY(v), P.getZ(v)]))) q.push(I[i], I[i + 1], I[i + 2]); g.setIndex(q); }
    for (let i = 0; i < P.count; i++) { const v = [P.getX(i), P.getY(i), P.getZ(i)]; let r = o.shape ? o.shape(...v) : v; const c = (S.face[sex] || S.face); r = [r[0] * (c.wide || 1) * (W.puff ?? 1), (r[1] - 0.03) * (W.puffY ?? W.puff ?? 1) + 0.03, (r[2] + 0.07) * (W.puff ?? 1) - 0.07]; P.setXYZ(i, ...r); }
    if (S.hairN) { const N = g.attributes.normal, q = new V3(); for (let i = 0; i < N.count; i++) { q.set(P.getX(i), (P.getY(i) - 0.02) * 0.8, P.getZ(i) + 0.075).normalize(); const x = lerp(N.getX(i), q.x, S.hairN), y = lerp(N.getY(i), q.y, S.hairN), z = lerp(N.getZ(i), q.z, S.hairN), l = Math.hypot(x, y, z) || 1; N.setXYZ(i, x / l, y / l, z / l); } }
    const map = img.tie ? T.tint(img, S.tie || '#c8322c') : T.hairMap(img), m = styled(makeToon({ wx: false, vertexColors: false, map, side: THREE.DoubleSide, alphaTest: 0.5 }), S, 'hair'), me = new THREE.Mesh(g, m); me.castShadow = true; me.receiveShadow = S.hairShadow !== false; grp.add(me); line(g, S, S.line?.hair ?? 0.8, map, grp);
  }
  return grp;
}
// ---------------------------------------------------------------- 몸에 얹기
export function dress(model, S, o) {
  const body = model.body, rig = body.rig, sex = body.real?.fem ?? /f$/.test(body.stance) ? 'f' : 'm';
  // 머리 본과 거기 딸린 본
  const hb = model.bones[rig.index.head], set = new Set(); hb.traverse((b) => { const i = model.bones.indexOf(b); if (i >= 0) set.add(i); });
  const g0 = model.mesh.geometry, g = g0.clone(), SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, I = g.index.array, cut = g0.userData.lineCount || I.length, A = [], B = []; const top = (i) => { let b = 0, w = -1; for (let j = 0; j < 4; j++) if (SW.getComponent(i, j) > w) { w = SW.getComponent(i, j); b = SI.getComponent(i, j); } return b; };
  for (let i = 0; i < I.length; i += 3) { if (!o.keepHat && set.has(top(I[i])) && set.has(top(I[i + 1])) && set.has(top(I[i + 2]))) continue; (i < cut ? A : B).push(I[i], I[i + 1], I[i + 2]); }
  // 살빛
  const col = g.attributes.color.clone(), sk = new THREE.Color(body.spec?.skin || o.bodySkin || '#f0c8ae'), nk = new THREE.Color(S.skin[sex]), c = new THREE.Color(); for (let i = 0; i < col.count; i++) { c.fromBufferAttribute(col, i); const b = rig.names[top(i)]; if (/^hand|^fore/.test(b)) { const d = Math.abs(c.r / Math.max(0.01, c.b) - sk.r / sk.b), l = c.r / sk.r; if (d < 0.35 && l > 0.45 && l < 1.3) col.setXYZ(i, nk.r * Math.min(1, l), nk.g * Math.min(1, l), nk.b * Math.min(1, l)); } } g.setAttribute('color', col);
  g.userData = { lineCount: A.length }; g.setIndex([...A, ...B]); model.mesh.geometry = g; model.mesh.receiveShadow = true;
  styled(model.material, S, 'body'); if (S.line) { model.outline.geometry = outlineGeometry(g); inked(model.outlineMat, S, S.line.body ?? 1); } else model.outline.visible = false;
  // 목: 지금 얼굴 그물에서 머리 아래만 남긴다
  const rm = model.real.mesh, fg = rm.geometry.clone(), D = headData(), LT = layout(), FI = fg.index.array, q = []; for (let i = 0; i < FI.length; i += 3) if ([0, 1, 2].every((j) => FI[i + j] < D.n && !D.kind[FI[i + j]] && (!LT.inHead[FI[i + j]] || (D.ref.f[FI[i + j] * 3 + 2] < 0.0 && D.ref.f[FI[i + j] * 3 + 1] < -0.55)))) q.push(FI[i], FI[i + 1], FI[i + 2]); fg.setIndex(q);
  { const cc = new Float32Array(fg.attributes.position.count * 3); for (let i = 0; i < cc.length; i += 3) { cc[i] = nk.r; cc[i + 1] = nk.g; cc[i + 2] = nk.b; } fg.setAttribute('color', new THREE.BufferAttribute(cc, 3)); }
  { const P = fg.attributes.position = fg.attributes.position.clone(), e = body.real.eyes()[0], at = body.real.at, y0 = e[1] + at.yN - 0.1, W = S.neckK ?? 0.94; for (let i = 0; i < P.count; i++) { const t = ss(y0 - 0.02, y0 + 0.05, P.getY(i)); const cz = at.hc[2] - 0.045, k = lerp(W, 0.62, t); P.setX(i, P.getX(i) * k); P.setZ(i, cz + (P.getZ(i) - cz) * lerp(1, 0.75, t)); } fg.attributes.position.needsUpdate = true; }
  const nm = styled(makeToon({ wx: false, side: THREE.DoubleSide }), S, 'neck'); rm.geometry = fg; rm.material = nm; rm.receiveShadow = true;
  // 얼굴과 머리카락
  const f = build(o.face, S, sex, o), hairs = hairOf(o.hair, S, sex, o, f.T), H = new THREE.Group(); H.add(f.grp, hairs); if (o.extra) H.add(o.extra(THREE, S, sex, { styled, makeToon, line, T: f.T }));
  const k = (o.headK ?? 1) * (S.headK?.[sex] ?? S.headK ?? 1.14), e = body.real.eyes()[0], [, , ez] = e; H.scale.setScalar(k); H.position.set(0, e[1] + (S.headY?.[sex] ?? S.headY ?? 0), ez + (S.headZ ?? -0.03)); hb.add(H); model.toonHead = H; if (S.headBone) hb.scale.setScalar(S.headBone);
  model.mesh.frustumCulled = false; return model;
}

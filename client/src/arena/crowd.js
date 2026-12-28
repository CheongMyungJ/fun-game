// 비무장의 구경꾼. 마을 사람의 몸을 앉은 모습과 두 팔을 치켜든 모습으로 한 번씩 굳힌 뒤 삼각형을 줄여(일꾼이 뒤에서 한다) 여럿을 한꺼번에 그린다.
//   흥(cheer 0~1)이 오를수록 더 많은 사람이 팔을 들고 들썩이고, 모두가 겨루는 쪽(focus)을 눈으로 좇는다. 카메라 앞을 가리는 사람은 흐려진다
import * as THREE from 'three';
import { RING, RING_GATE, SEAT, ringAt } from '@shared/ring.js';
import { hash2 } from '@shared/noise.js';
import { createCharacter } from '../models/character.js';
import { makeToon, makeOutline, outlineGeometry } from '../models/util.js';
import { PLAIN_UV } from '../models/face.js';
import { toonMaterial } from '../models/toonbody.js';
import { thin } from '../models/bank.js';
import { coarse } from '../models/simplify.js';

const PI = Math.PI, N = 15;
// 품질마다 부르는 생김새의 수, 자리의 수, 한 사람의 삼각형, 외곽선
const Q = { low: [6, 42, 640, 0], mid: [9, 66, 900, 0], high: [12, 84, 1500, 1] };
const CAST = [['villager_f', 1], ['farmer', 2], ['lady', 0], ['peasant2', 4], ['child', 3], ['granny', 1], ['merchant', 2], ['tailor', 5], ['villager_f', 6], ['ropeman', 1], ['tteok', 2], ['peasant3', 0]];
const HEAD = `attribute vec3 aUp, aUpN; attribute vec2 aWho; uniform float uT, uCheer, uFill; uniform vec3 uFocus; varying float vFd;
float cwK; mat2 cwR;
void crowd( float y ) {
	float ph = aWho.x, on = smoothstep( ph * 0.62, ph * 0.62 + 0.3, uCheer ), w = 0.5 + 0.5 * sin( uT * ( 8.0 + ph * 4.0 ) + ph * 41.0 );
	cwK = on * ( 0.66 + 0.34 * w );
	vec3 ip = instanceMatrix[ 3 ].xyz, f = normalize( vec3( instanceMatrix[ 2 ].x, 0.0, instanceMatrix[ 2 ].z ) ), d = normalize( vec3( uFocus.x - ip.x, 0.0, uFocus.z - ip.z ) );
	float a = clamp( atan( f.z * d.x - f.x * d.z, dot( f, d ) ), - 0.9, 0.9 ) * smoothstep( 0.15, 0.7, y ), c = cos( a ), s = sin( a );
	cwR = mat2( c, - s, s, c );
}`;
const BODY = `crowd( position.y );
	vec3 transformed = mix( position, aUp, cwK );
	transformed.xz = cwR * transformed.xz;
	float cwP = aWho.x, cwS = smoothstep( aWho.y - 0.04, aWho.y, uFill );
	transformed.x += sin( uT * ( 1.1 + cwP ) + cwP * 37.0 ) * 0.035 * max( 0.0, position.y - 0.2 );
	transformed.y += cwK * abs( sin( uT * ( 6.0 + cwP * 2.4 ) + cwP * 23.0 ) ) * 0.2;
	transformed *= cwS;
	{ vec3 e = cameraPosition - instanceMatrix[ 3 ].xyz; vFd = cwS < 0.01 ? 0.0 : smoothstep( 2.6, 5.4, length( e ) ); }`;
const FADE = 'void main() {\n\tif ( vFd < 0.99 && fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) >= vFd ) discard;';
function dress(m, u, tag) {
  const base = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (sh, r) => {
    base(sh, r); Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <beginnormal_vertex>', 'crowd( position.y );\n\tvec3 objectNormal = mix( normal, aUpN, cwK ); objectNormal.xz = cwR * objectNormal.xz;').replace('#include <begin_vertex>', BODY)
      .replace('vAnP = transformed;', 'vAnP = position;').replace('vec3 olN = normalize( normal );', 'vec3 olN = normalize( mix( normal, aUpN, cwK ) ); olN.xz = cwR * olN.xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFd;').replace('void main() {', FADE);
  };
  m.customProgramCacheKey = () => key + tag; return m;
}

// 지금 자세 그대로의 점과 법선(크기까지 곱한 값)
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _m = new THREE.Matrix4(), _b = new THREE.Matrix4();
function freeze(mesh, skeleton) {
  mesh.updateWorldMatrix(true, false); skeleton.bones[0].updateWorldMatrix(true, true); skeleton.update();
  const g = mesh.geometry, P = g.attributes.position, No = g.attributes.normal, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, n = P.count, p = new Float32Array(n * 3), o = new Float32Array(n * 3), B = skeleton.boneMatrices, bind = mesh.bindMatrix;
  for (let i = 0; i < n; i++) {
    const e = _m.elements; e.fill(0); for (let k = 0; k < 4; k++) { const w = SW.getComponent(i, k); if (!w) continue; const j = SI.getComponent(i, k) * 16; for (let q = 0; q < 16; q++) e[q] += w * B[j + q]; }
    _b.multiplyMatrices(_m, bind); _v.fromBufferAttribute(P, i).applyMatrix4(_b); _n.fromBufferAttribute(No, i).transformDirection(_b); _v.toArray(p, i * 3); _n.toArray(o, i * 3);
  }
  return [p, o];
}

// 앉은 사람 하나: 앉은 모습(position)과 두 팔을 치켜든 모습(aUp)을 함께 지닌 모양
export function sit(npc, seed) {
  const m = createCharacter({ npcLook: npc, seed }), src = m.mesh.geometry, I = m.I;
  m._stow?.(true); m.setSit({ h: 0.02, low: true, easy: true }); for (let i = 0; i < 5; i++) m.update(0.05);
  const g = new THREE.BufferGeometry(), [p, n] = freeze(m.mesh, m.skeleton), h1 = m.real && freeze(m.real.mesh, m.skeleton);
  // 앉은 자세에서 두 눈 사이와 머리 한가운데가 놓이는 자리(그늘과 윤기 띠의 잣대)
  const at = m.real && ['eye', 'center'].map((k) => { const v = (k === 'eye' ? m.real.mat : m.material).userData[k].value; return new THREE.Vector3(v.x, v.y, v.z).applyMatrix4(_b.fromArray(m.skeleton.boneMatrices, I.head * 16).multiply(m.mesh.bindMatrix)); });
  for (const [s, k] of [[1, 'L'], [-1, 'R']]) { m.bones[I['arm' + k]].rotation.set(-0.35, 0, s * 2.62); m.bones[I['fore' + k]].rotation.set(-0.35, 0, s * -0.12); m.bones[I['hand' + k]].rotation.set(0, 0, 0); } m.bones[I.head].rotation.x -= 0.14; m.bones[I.spine].rotation.x -= 0.05;
  const [p2, n2] = freeze(m.mesh, m.skeleton), h2 = m.real && freeze(m.real.mesh, m.skeleton);
  for (const [k, a] of [['position', p], ['normal', n], ['aUp', p2], ['aUpN', n2]]) g.setAttribute(k, new THREE.BufferAttribute(a, 3));
  for (const k of ['color', 'uv']) if (src.attributes[k]) g.setAttribute(k, new THREE.BufferAttribute(src.attributes[k].array.slice(), src.attributes[k].itemSize, src.attributes[k].normalized));
  g.setIndex(new THREE.BufferAttribute(src.index.array.slice(), 1));
  // 구운 옷은 먼 데서 결이 보이지 않으니 빛깔만 남긴다
  { const u = g.attributes.uv; if (u) for (let i = 0; i < u.count; i++) if (u.getX(i) > 1.5) u.setXY(i, ...PLAIN_UV); }
  return { m, g, head: h1 && face(m.real, h1, h2), at };
}
// 얼굴: 가장 성긴 면에 쓰는 점만 추려, 앉은 모습과 치켜든 모습을 함께 담는다
function face(real, [p, n], [p2, n2]) {
  const src = real.geo, idx = real.head.F.levels[2], map = new Map(), order = [], ix = []; for (let i = 0; i < idx.count; i++) { const e = idx.getX(i); let k = map.get(e); if (k === undefined) { map.set(e, k = order.length); order.push(e); } ix.push(k); }
  const g = new THREE.BufferGeometry(), pick = (a, size, norm) => { const out = new a.constructor(order.length * size); order.forEach((e, i) => { for (let k = 0; k < size; k++) out[i * size + k] = a[e * size + k]; }); return new THREE.BufferAttribute(out, size, norm); };
  for (const [k, a] of [['position', p], ['normal', n], ['aUp', p2], ['aUpN', n2]]) g.setAttribute(k, pick(a, 3)); for (const k of ['uv', 'color', 'aFace']) { const a = src.attributes[k]; if (a) g.setAttribute(k, pick(a.array, a.itemSize, a.normalized)); }
  for (const k of ['aBlink', 'aExpr']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(order.length * 3), 3)); g.setIndex(ix); return g;
}
// 멀리서 볼 만큼만 남기기: 얼굴·살·머리·옷감 그림의 경계(face.js 의 그림판)는 지키고, 작은 부스러기는 버린다
export const THIN = { weld: true, err: 0.05, col: 0.03, passes: 30, crumb: 0.12, uv: [0.334, 0.2918, 0.146, 0.021] };
export class Crowd {
  constructor(scene) {
    this.scene = scene; this.group = new THREE.Group(); this.group.name = 'crowd'; this.group.visible = false; scene.add(this.group);
    this.u = { uT: { value: 0 }, uCheer: { value: 0 }, uFill: { value: 0.4 }, uFocus: { value: new THREE.Vector3(RING.x, RING.h, RING.z) } };
    this.cheer = 0; this.base = 0; this.fill = 0.4; this.queue = []; this.own = []; this.quality = null; this.wait = new Set(); this.seats = [];
  }
  // 층계 자리마다 누가 앉는가
  _plan(quality) {
    this.clear(); this.quality = quality; const [looks, count] = Q[quality] || Q.mid, all = [];
    for (const s of [-1, 1]) for (let r = 0; r < SEAT.rows; r++) for (let i = 0; i < N; i++) all.push({ s, r, i, k: hash2(i * 7 + r, s + 3, 91) + (r ? 0 : 0.12) });
    all.sort((a, b) => a.k - b.k); const who = Array.from({ length: looks }, () => []);
    this.seats = all.slice(0, count).map((q, j) => {
      const a = RING_GATE + q.s * (PI / 2) + ((q.i + 0.5) / N * 2 - 1) * SEAT.span, [x, z] = ringAt(a, SEAT.from + SEAT.step * (q.r + 0.5) + 0.06), e = { x, z, y: RING.h + SEAT.rise * (q.r + 1) + 0.02, a: a + PI + (hash2(j, 5, 7) - 0.5) * 0.3, ph: hash2(j, 1, 17), ord: (j + 0.5) / count };
      who[j % looks].push(e); return e;
    });
    this.queue = who.map((list, i) => ({ look: CAST[i], list }));
  }
  clear() { for (const o of this.own) { o.geometry.userData.outline?.dispose(); o.geometry.dispose(); o.material.dispose(); o.removeFromParent(); o.dispose?.(); } this.own.length = 0; this.queue.length = 0; this.wait.clear(); for (const m of this.keep || []) m.dispose?.(); this.keep = []; }
  _thin(geo, target, done) {
    const id = (this.n = (this.n || 0) + 1); this.wait.add(id); thin(geo, { ...THIN, target }).then((g) => { this.wait.delete(id); done(g || coarse(geo, 0.055)); });
  }
  _make({ look: [npc, seed], list }) {
    const quality = this.quality, [, , tris, line] = Q[quality] || Q.mid, u = this.u, { m, g, head, at } = sit(npc, seed); this.keep.push(m);       // 얼굴 그림을 붙들어 둔다
    this._thin(g, tris, (t) => {
      if (quality !== this.quality) return;
      const who = new Float32Array(list.length * 2); list.forEach((e, i) => { who[i * 2] = e.ph; who[i * 2 + 1] = e.ord; }); t.setAttribute('aWho', new THREE.InstancedBufferAttribute(who, 2));
      const put = (geo, mat) => {
        const o = new THREE.InstancedMesh(geo, mat, list.length), q = new THREE.Object3D(); list.forEach((e, i) => { q.position.set(e.x, e.y, e.z); q.rotation.y = e.a; q.scale.setScalar(0.94 + e.ph * 0.1); q.updateMatrix(); o.setMatrixAt(i, q.matrix); });
        o.instanceMatrix.needsUpdate = true; o.boundingSphere = new THREE.Sphere(new THREE.Vector3(RING.x, RING.h + 1, RING.z), 24); this.group.add(o); this.own.push(o); return o;
      };
      const map = m.material.map, cloth = makeToon({ wx: false, ...(at ? { anime: 'body', soft: { gloss: 1 } } : null), ...(map ? { map } : null) }), body = put(t, dress(cloth, u, ':cw')); if (at) { cloth.userData.skin.value.copy(m.material.userData.skin.value); cloth.userData.center.value.copy(at[1]); } body.receiveShadow = true; body.castShadow = quality === 'high';
      if (head) { head.setAttribute('aWho', t.attributes.aWho); const f = toonMaterial(m.real.head.sheet.tex), q = m.real.mat.userData, w = f.userData; w.eye.value.set(at[0].x, at[0].y, at[0].z, q.eye.value.w); put(head, dress(f, u, ':cw')).receiveShadow = true; }
      if (line) { const ol = outlineGeometry(t); for (const k of ['aUp', 'aUpN', 'aWho']) ol.setAttribute(k, t.attributes[k]); put(ol, dress(makeOutline(0.011, map), u, ':cw')).userData.outline = true; }
    });
  }
  // 흥을 돋운다: k 세기, t 초 동안
  roar(k, t = 1.4) { if (k >= this.cheer) { this.cheer = k; this.hold = t; } }
  update(dt, near, quality, focus) {
    this.group.visible = near; if (!near) return;
    if (quality !== this.quality) this._plan(quality);
    if (this.queue.length && this.wait.size < 2) { try { this._make(this.queue.shift()); } catch (e) { console.error('구경꾼 만들기 실패', e); } }
    this.u.uT.value += dt; this.hold = (this.hold || 0) - dt; if (this.hold <= 0) this.cheer = Math.max(0, this.cheer - dt * 0.7);
    const c = this.u.uCheer, want = Math.min(1, Math.max(this.base, this.cheer)); c.value += (want - c.value) * Math.min(1, dt * (want > c.value ? 9 : 2.2));
    this.u.uFill.value += (this.fill - this.u.uFill.value) * Math.min(1, dt * 2);
    const f = this.u.uFocus.value; if (focus) { const k = Math.min(1, dt * 2.6); f.x += (focus.x - f.x) * k; f.z += (focus.z - f.z) * k; }
  }
  // 말풍선을 띄울 자리: 카메라에서 너무 가깝거나 먼 이는 빼고 고른다
  pick(cam, not) {
    const ok = this.seats.filter((e) => e.ord < this.u.uFill.value - 0.05 && !not?.has(e)).map((e) => [e, Math.hypot(e.x - cam.x, e.z - cam.z)]).filter(([, d]) => d > 8 && d < 34); return ok.length ? ok[Math.floor(Math.random() * ok.length)][0] : null;
  }
  dispose() { this.clear(); this.group.removeFromParent(); }
}

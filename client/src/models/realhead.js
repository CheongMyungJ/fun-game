// 닮게 빚는 얼굴의 바탕: 눈꺼풀·콧방울·입술·귀까지 실제로 입체인 머리(자료는 tools/headbake.mjs 가 굽는다).
//   단위는 자료 그대로 데시미터. 머리 정점의 평균이 원점, 위가 +y, 앞이 +z, 캐릭터의 왼쪽이 +x.
import * as THREE from 'three';

let D = null, wait = null;
export const headReady = () => !!D;
export const headData = () => D;
export function parseHead(buf) {
  const n = new DataView(buf).getUint32(0, true), m = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), o = 4 + n, at = (T, [p, c]) => new T(buf, o + p, c);
  const d = { n: m.n, quads: m.quads, loops: m.loops, uv: at(Uint16Array, m.uv), kind: at(Uint8Array, m.kind), idx: at(Uint16Array, m.idx), weld: at(Uint16Array, m.weld), base: {}, eye: m.eye, ao: { f: at(Uint8Array, m.ao.f), m: at(Uint8Array, m.ao.m) }, morphs: {} };
  for (const q in m.base) d.base[q] = Float32Array.from(at(Int16Array, m.base[q]), (v) => v / m.ps);
  for (const k in m.morphs) { const x = m.morphs[k]; d.morphs[k] = { i: at(Uint16Array, x.i), d: at(Int8Array, x.d), s: x.s, e: x.e }; }
  return d;
}
export const loadHead = (url = './head.bin') => (wait ||= fetch(url).then((r) => { if (!r.ok) throw new Error('head ' + r.status); return r.arrayBuffer(); }).then((b) => (D = parseHead(b))).catch((e) => { wait = null; throw e; }));

// 바탕에 변형을 더한 정점 자리와 눈알 [왼쪽 x y z r, 오른쪽 x y z r]. w: { 변형 이름: 세기 }
export function shapeHead(fem, w) {
  const q = fem ? 'f' : 'm', P = D.base[q].slice(), eye = D.eye[q].slice();
  for (const k in w) addMorph(P, eye, D.morphs[k] || D.morphs[k + q], w[k]);
  return { P, eye };
}
export function addMorph(P, eye, m, k) {
  if (!m || !k) return;
  const { i, d } = m, s = m.s * k;
  for (let a = 0, b = 0; a < i.length; a++, b += 3) { const v = i[a] * 3; P[v] += d[b] * s; P[v + 1] += d[b + 1] * s; P[v + 2] += d[b + 2] * s; }
  if (m.e && eye) for (let a = 0; a < 8; a++) eye[a] += m.e[a] * k;
}
// 면 번호(세모)와 부드러운 법선
let TRI = null;
export function headIndex() {
  if (TRI) return TRI;
  const q = D.idx, t = []; for (let i = 0; i < q.length; i += 4) t.push(q[i], q[i + 1], q[i + 2], q[i], q[i + 2], q[i + 3]);
  return (TRI = Uint16Array.from(t));
}
export function headNormals(P, out = new Float32Array(P.length)) {
  const q = D.idx, W = D.weld; out.fill(0);
  for (let i = 0; i < q.length; i += 4) {
    const a = q[i] * 3, b = q[i + 1] * 3, c = q[i + 2] * 3, d = q[i + 3] * 3, ux = P[c] - P[a], uy = P[c + 1] - P[a + 1], uz = P[c + 2] - P[a + 2], vx = P[d] - P[b], vy = P[d + 1] - P[b + 1], vz = P[d + 2] - P[b + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (let k = 0; k < 4; k++) { const v = W[q[i + k]] * 3; out[v] += x; out[v + 1] += y; out[v + 2] += z; }
  }
  for (let i = 0; i < W.length; i++) { const v = W[i] * 3, l = Math.hypot(out[v], out[v + 1], out[v + 2]) || 1; if (W[i] === i) { out[v] /= l; out[v + 1] /= l; out[v + 2] /= l; } else { out[i * 3] = out[v]; out[i * 3 + 1] = out[v + 1]; out[i * 3 + 2] = out[v + 2]; } }
  return out;
}
export function plainGeometry(P) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(headNormals(P), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(D.uv, 2, true)); g.setIndex(new THREE.BufferAttribute(headIndex(), 1)); const Q = D.quads; g.addGroup(0, Q[1] * 6, 0); g.addGroup(Q[1] * 6, (Q[2] - Q[1]) * 6, 1); g.addGroup(Q[2] * 6, (Q[3] - Q[2]) * 6, 2);
  return g;
}

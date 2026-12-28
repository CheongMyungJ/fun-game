// 시안에 나오는 두 사람(그림체마다 같은 사람)
import { dress, loadHead } from './kit.js';
import { STYLES } from './styles.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three';
const V = (...a) => new THREE.Vector3(...a);
// 머리카락 한 가닥: 굵기가 끝으로 가늘어지는 납작한 대롱
function lock(pts, w, th, seg = 18) {
  const c = new THREE.CatmullRomCurve3(pts), ps = [], ix = [], uv = [], R = 8; let N = null;
  for (let i = 0; i <= seg; i++) { const t = i / seg, q = c.getPoint(t), T = c.getTangent(t); if (!N) N = V(0, 0, -1).addScaledVector(T, T.z).normalize(); else N.addScaledVector(T, -N.dot(T)).normalize(); const B = T.clone().cross(N), k = Math.pow(Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.84)), 0.75) * (1 - 0.15 * t); for (let j = 0; j <= R; j++) { const a = (j / R) * Math.PI * 2, x = Math.cos(a) * w * k, y = Math.sin(a) * th * k; ps.push(q.x + B.x * x + N.x * y, q.y + B.y * x + N.y * y, q.z + B.z * x + N.z * y); uv.push((j / R) * 0.4, t); } }
  for (let i = 0; i < seg; i++) for (let j = 0; j < R; j++) { const a = i * (R + 1) + j; ix.push(a, a + R + 1, a + 1, a + 1, a + R + 1, a + R + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(ps, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const flat = (c) => { const k = document.createElement('canvas'); k.width = k.height = 4; const g = k.getContext('2d'); g.fillStyle = c; g.fillRect(0, 0, 4, 4); const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; return t; };
function put(grp, geo, S, kind, color, H, w = 0.8) { const map = flat(color), m = H.styled(H.makeToon({ wx: false, vertexColors: false, map, side: THREE.DoubleSide }), S, kind), me = new THREE.Mesh(geo, m); me.castShadow = me.receiveShadow = true; grp.add(me); H.line(geo, S, w, map, grp); }
// 높이 묶은 머리와 붉은 끈
const tail = (o) => (_, S, sex, H) => {
  const g = new THREE.Group(), at = V(0, 0.105, -0.155), hc = o.hairC || S.hairTex[sex]?.c || S.hairTex.c; let s = 7; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647), L = [], len = S.tailLen ?? 0.42, fat = S.tailFat ?? 1;
  for (let k = 0; k < 15; k++) { const a = (k / 15) * 6.283, x = Math.cos(a), y = Math.sin(a), sp = (0.55 + R() * 0.6) * fat, l = len * (0.85 + R() * 0.4); L.push(lock([at.clone().add(V(x * 0.01, y * 0.01, 0.015)), at.clone().add(V(x * 0.036, 0.035 + y * 0.026, -0.05)), at.clone().add(V(x * 0.066 * sp, -0.04 + y * 0.028, -0.1 - 0.02 * y)), at.clone().add(V(x * 0.075 * sp + 0.015, -l * 0.55, -0.11 + 0.025 * Math.sin(k))), at.clone().add(V(x * 0.05 * sp + 0.04 + R() * 0.03, -l, -0.08 - R() * 0.05))], (0.022 + R() * 0.011) * fat, 0.011 * fat)); }
  put(g, mergeGeometries(L), S, 'hair', hc, H, S.line?.hair ?? 0.8);
  const T = [new THREE.TorusGeometry(0.021, 0.0095, 8, 20).rotateX(0.5).translate(at.x, at.y + 0.008, at.z - 0.004)]; for (const q of [-1, 1]) T.push(lock([at.clone().add(V(q * 0.018, 0.01, 0)), at.clone().add(V(q * 0.055, 0.012, -0.03)), at.clone().add(V(q * 0.085, -0.07, -0.06)), at.clone().add(V(q * 0.1, -0.2, -0.05))], 0.011, 0.0022)); put(g, mergeGeometries(T.map((t) => t.toNonIndexed())), S, 'body', '#c8322c', H, 0.6); return g;
};
export const CAST = {
  swordsman: { face: 'HairSample_Male', hair: 'HairSample_Male', extra: 1 },
  mudang: { face: 'Sendagaya_Shino', hair: 'Sendagaya_Shino', tieOf: /_02$/ },
  archer: { face: 'HairSample_Female', hair: 'HairSample_Female', hairC: '#6a3f2c', eye: '#4f7f4a', drop: (h) => false },
};
export const need = () => Promise.all([...new Set(Object.values(CAST).flatMap((c) => [c.face, c.hair]))].map(loadHead));
export function install(id) { const S = STYLES[id]; globalThis.__toon = { id, S, spec(spec) { S.spec?.(spec); }, dress(model, npc, cid) { const o = { ...(CAST[npc || cid] || CAST[model.body.real?.real.fem ? 'mudang' : 'swordsman']), ...(S.cast?.[cid] || {}) }; if (o.extra === 1) o.extra = tail(o); dress(model, S, o); } }; return S; }

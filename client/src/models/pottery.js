// 가마터: 비탈처럼 이어 오르는 오름가마, 물레를 놓은 헛간, 그릇을 말리는 선반. 고을마다 지붕과 그릇 빛이 다르다
//   그릇 모양(potGeo)은 우리 집에 놓는 내 작품과 물레 화면의 결과에도 쓴다
import * as THREE from 'three';
import { GLAZES, POTS } from '@shared/clay.js';
import { mix, shade } from './util.js';
import { BUILD, C, Part } from './structures.js';
import { smooth } from './potpaint.js';
import { chimneySmoke, firewood, gable } from './village.js';

// 옆모습 열두 마디로 돌려 만든 그릇. 아가리는 안쪽까지 접어 넣어 속이 비어 보인다
export function potGeo(B, kind, prof, glaze, o = {}) {
  const fine = o.fine || 1; if (fine > 1) prof = smooth(prof, fine);
  const P = POTS[kind], G = GLAZES[glaze] || GLAZES.ash, s = o.scale || 1, H = P.h * s, R = P.w * s, n = prof.length - 1, pos = o.pos || [0, 0, 0], open = P.open;
  const pts = [[0.001, 0], [prof[0] * R * 0.94, 0]]; prof.forEach((v, i) => pts.push([v * R, 0.008 * s + (i / n) * H]));
  const rt = prof[n] * R; pts.push([rt * 0.9, H + 0.012 * s]); if (open) for (let i = n - fine; i > fine; i -= 2 * fine) pts.push([prof[i] * R * 0.9, (i / n) * H + 0.03 * s]); else pts.push([rt * 0.78, H * 0.93]); pts.push([0.001, open ? H * 0.16 : H * 0.86]);
  const g = new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), o.seg || 22), a = g.attributes.position, col = new Float32Array(a.count * 3), base = new THREE.Color(G.c), low = new THREE.Color(G.d), hi = new THREE.Color(G.l), cc = new THREE.Color(), rows = pts.length, inner = prof.length + 2;
  for (let i = 0; i < a.count; i++) {
    const j = i % rows, t = Math.min(1, a.getY(i) / H), ang = Math.floor(i / rows) / (o.seg || 22);
    if (j > inner) cc.copy(low).lerp(base, 0.25); else { cc.copy(base).lerp(low, Math.max(0, 0.34 - t) * 1.1).lerp(hi, Math.max(0, t - 0.55) * 0.55); if (glaze === 'ash' || glaze === 'bun') cc.lerp(low, 0.14 * Math.max(0, Math.sin(ang * 31 + t * 9))); if (o.pat === 'line' && (Math.abs((j - 2) / fine - 4) < 0.35 || Math.abs((j - 2) / fine - 8) < 0.35)) cc.copy(glaze === 'black' || glaze === 'red' ? hi : low); }
    col[i * 3] = cc.r; col[i * 3 + 1] = cc.g; col[i * 3 + 2] = cc.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); B.add(g, null, { pos, rot: o.rot });
  if (!open) B.cyl(rt * 0.8, rt * 0.8, 0.012 * s, 16, '#241c1a', { pos: [pos[0], pos[1] + H * 0.94, pos[2]] });
  return H;
}
// 지붕 한쪽에 얹힌 눈: 처마 쪽은 들쭉날쭉 녹아 있다
function snowSlab(K, o, s) {
  const g = new THREE.BufferGeometry(), nu = 18, nv = 5, pos = [], col = [], idx = [], lo = new THREE.Color('#bfd2ea'), hi = new THREE.Color('#f6faff'), c = new THREE.Color(), Y = (v) => o.y0 + o.rise * v - o.sag * 2.4 * v * (1 - v);
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, k = j / nv, e = 0.26 + 0.09 * Math.sin(i * 1.9 + s) + 0.06 * Math.sin(i * 4.3), v = e + (1.02 - e) * k, side = Math.min(1, Math.min(u, 1 - u) * 9), h = j ? (0.06 + 0.1 * Math.sin(Math.min(1, k * 2.4) * 1.57)) * (0.4 + 0.6 * side) : 0.02;
    pos.push(o.x + (u * 2 - 1) * (o.a - 0.03), Y(v) + h, o.z + s * o.b * (1 - v)); c.copy(lo).lerp(hi, Math.min(1, k * 3)); col.push(c.r, c.g, c.b);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, d = a + nu + 1, e = d + 1; if (s > 0) idx.push(a, b, e, a, e, d); else idx.push(a, e, b, a, d, e); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); K.B.add(g, null);
}
const LOOK = {
  clay: { roof: 'thatch', c: C.thatch, c2: '#c8a050', brick: '#b8764c', brickD: '#8a5234', wood: C.wood || '#8a5a34', glaze: ['ash', 'ash', 'bun', 'black'] },
  white: { roof: 'shingle', c: '#7c8794', c2: '#b0bcc8', brick: '#b7aca0', brickD: '#8b8078', wood: '#74503a', glaze: ['white', 'white', 'celadon', 'white'], snow: 1 },
  red: { roof: 'thatch', c: '#d99a4a', c2: '#a86a30', brick: '#c0603c', brickD: '#8f3f28', wood: '#7a4a2c', glaze: ['red', 'ash', 'black', 'red'] },
  star: { roof: 'shingle', c: '#4a55a8', c2: '#8a94e4', brick: '#6f73b8', brickD: '#4a4d8c', wood: '#5a4a86', glaze: ['celadon', 'white', 'black', 'celadon'], fire: '#b8a8ff' },
};
Object.assign(BUILD, {
  pottery(K, v) {
    const S = LOOK[v] || LOOK.clay, P = new Part(K), fire = S.fire || '#ff9a3c', B = K.B;
    P.box('#b59a74', 7.5, 0.12, 5.3, 0, 0.04, 0);
    // 오름가마: 비탈을 따라 이어진 세 칸. 왼쪽 아래가 아궁이, 오른쪽 위가 굴뚝
    P.box(S.brickD, 5.9, 0.26, 2.1, -0.4, 0.14, -1.35); P.box(S.brickD, 4.1, 0.34, 2.0, 0.5, 0.42, -1.35); P.box(S.brickD, 2.2, 0.36, 1.9, 1.45, 0.74, -1.35);
    for (const [x, y, r] of [[-2.05, 0.24, 1.12], [-0.45, 0.55, 1.08], [1.15, 0.88, 1.02]]) {
      P.orb(S.brick, r, x, y, -1.35, [0.98, 1.02, 0.92], 16, 10, { color2: mix(S.brick, '#fff2dc', 0.22) }); for (let i = 0; i < 3; i++) P.orb(shade(S.brick, i % 2 ? -0.1 : 0.08), r * 0.17, x - 0.5 + i * 0.42, y + r * 0.86 - Math.abs(i - 1) * 0.12, -1.35 + 0.34, [1.3, 0.35, 0.9], 7, 5);
      // 그릇을 넣고 막은 옆문과 불구멍
      P.box(S.brickD, 0.62, 0.72, 0.14, x + 0.1, y + 0.36, -1.35 + r * 0.9); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) P.det(mix(S.brick, '#fff2dc', 0.12 + 0.1 * ((i + j) % 2)), 0.25, 0.18, 0.05, x - 0.04 + j * 0.28, y + 0.16 + i * 0.22, -1.35 + r * 0.9 + 0.08); P.glow(fire, 0.16, 0.1, 0.05, x + 0.1, y + 0.82, -1.35 + r * 0.76);
    }
    // 아궁이
    P.box(S.brickD, 0.7, 0.95, 1.2, -3.0, 0.5, -1.35).box(mix(S.brick, '#fff2dc', 0.15), 0.8, 0.16, 1.34, -3.0, 1.0, -1.35); P.glow(fire, 0.06, 0.5, 0.6, -3.37, 0.42, -1.35); P.box(C.ink, 0.1, 0.62, 0.74, -3.33, 0.44, -1.35); P.glow('#ffe08a', 0.05, 0.24, 0.32, -3.4, 0.32, -1.35);
    // 굴뚝
    P.cyl(S.brick, 0.3, 0.42, 2.0, 10, 2.45, 1.7, -1.5).cyl(S.brickD, 0.36, 0.36, 0.18, 10, 2.45, 2.72, -1.5).cyl(C.ink, 0.22, 0.22, 0.04, 10, 2.45, 2.83, -1.5); chimneySmoke(P, 2.45, 3.0, -1.5);
    firewood(P, 1.25, 0.7, 0.6, -2.95, 0.1, 0.35, 3);
    // 물레 헛간
    const hx = 2.0, hz = 0.95, o = { a: 1.85, b: 1.55, y0: 2.05, rise: 0.95, x: hx, z: hz, tex: S.roof, color: S.c, color2: S.c2, edge: shade(S.c, -0.18), rake: S.wood, ridge: 'log', sag: 0.12, thick: 0.14 };
    for (const x of [-1.4, 1.4]) for (const z of [-1.1, 1.1]) { P.cyl(S.wood, 0.09, 0.11, 2.1, 8, hx + x, 1.12, hz + z); P.rock(0.16, hx + x, 0.1, hz + z, [1.1, 0.6, 1.1], 5 + x + z); } for (const z of [-1.1, 1.1]) P.log(shade(S.wood, -0.08), 0.08, 3.2, hx, 2.1, hz + z); for (const x of [-1.4, 1.4]) P.box(S.wood, 0.12, 0.14, 2.4, hx + x, 2.1, hz);
    gable(K, o); if (S.snow) for (const s of [1, -1]) snowSlab(K, o, s);
    // 물레: 발로 차는 아랫바퀴와 흙을 올린 윗바퀴
    P.cyl('#6a4a30', 0.52, 0.52, 0.1, 18, hx - 0.1, 0.3, hz + 0.1).cyl('#8a6440', 0.06, 0.06, 0.6, 8, hx - 0.1, 0.58, hz + 0.1).cyl('#a57a4c', 0.36, 0.36, 0.08, 18, hx - 0.1, 0.88, hz + 0.1).cyl('#c89a68', 0.2, 0.2, 0.03, 14, hx - 0.1, 0.93, hz + 0.1);
    potGeo(B, 'danji', POTS.danji.prof, 'ash', { pos: P.p(hx - 0.1, 0.94, hz + 0.1), scale: 0.78, seg: 16 });
    P.cyl('#8a6440', 0.24, 0.28, 0.42, 10, hx - 0.1, 0.3, hz - 0.72); P.orb('#a8765a', 0.38, hx + 0.95, 0.24, hz + 0.3, [1.15, 0.85, 1], 11, 7); P.orb('#bd8a6a', 0.22, hx + 0.82, 0.52, hz + 0.36, [1, 0.8, 1], 9, 6); P.cyl('#7a5636', 0.2, 0.16, 0.26, 10, hx + 1.0, 0.24, hz - 0.5).cyl('#8fb8c8', 0.17, 0.17, 0.02, 10, hx + 1.0, 0.36, hz - 0.5);
    // 말리는 선반
    for (const x of [-1.72, 0.3]) for (const z of [0.95, 1.5]) P.box(S.wood, 0.09, 1.5, 0.09, x, 0.82, z); for (const y of [0.5, 1.02, 1.52]) P.box(shade(S.wood, 0.1), 2.2, 0.06, 0.66, -0.71, y, 1.22);
    const row = [['sabal', 0.55], ['danji', 0.62], ['byeong', 0.5], ['sabal', 0.55], ['kkot', 0.46], ['ttuk', 0.55], ['maebyeong', 0.42], ['dal', 0.5], ['byeong', 0.46]];
    row.forEach(([k, s], i) => potGeo(B, k, POTS[k].prof, S.glaze[(i * 3 + (i >> 1)) % 4], { pos: P.p(-1.4 + (i % 3) * 0.68, [0.53, 1.05, 1.55][Math.floor(i / 3)], 1.22), scale: s, seg: 14 }));
    // 바닥에 늘어선 큰 독
    [[-1.95, 2.15, 0.78], [-1.2, 2.3, 0.66], [-2.7, 1.55, 0.9]].forEach(([x, z, s]) => potGeo(B, 'onggi', POTS.onggi.prof, v === 'white' ? 'white' : v === 'star' ? 'black' : 'ash', { pos: P.p(x, 0.1, z), scale: s, seg: 16 })); potGeo(B, 'dal', POTS.dal.prof, S.glaze[3], { pos: P.p(0.55, 0.1, 2.25), scale: 0.95, seg: 18 });
    // 깨 버린 사금파리
    for (let i = 0; i < 6; i++) P.box(GLAZES[S.glaze[i % 4]].c, 0.16, 0.03, 0.12, 3.35 - (i % 3) * 0.2, 0.13, -0.35 - Math.floor(i / 3) * 0.24, [0.2 * i, i * 1.1, 0.15]);
  },
});

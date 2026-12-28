// 문파 마을의 공로로 얻는 꾸미개와 가구, 그리고 함께 마을을 지키는 수련생 셋의 차림
//   큰기와 깃대의 천에는 문파의 문장이 올라간다: 천은 몸에 붙은 뼈('gflag')에 따로 매단 결 있는 면이다(문장이 바뀌면 결만 바꾼다)
import * as THREE from 'three';
import { mix, makeToon } from './util.js';
import { markFrom, markOf } from '@shared/gvil.js';
import { encodeFace } from '@shared/face.js';
import { flagTexture } from '../gv/emblem.js';

const PI = Math.PI, TAU = PI * 2, GOLD = '#f0c655', RED = '#d83a2c';
const cb = { bone: 'chest' }, hb = { bone: 'head' };
const FLAG = { w: 0.47, h: 0.62, y: 0.86, z: -0.262 };

export function vilWear(h) {
  const { headAt } = h, head = {}, back = {};
  // 큰기: 등자리 가죽에 꽂은 장대. 가로대에 문장을 그린 천이 걸려 등 뒤로 드리운다
  back.munpa = (s) => {
    s.rigs.push(() => ({ bones: [['gflag', 'chest', 0, FLAG.y, FLAG.z]], dangles: [{ name: 'gflag', rest: [0, -1, -0.05], grav: 0.5, hold: 0.8, drag: 0.1, k: 20, damp: 1.8, max: 0.62, sway: 0.09, limit: (v) => { if (v.z > 0.05) v.z = 0.05; } }] }));
    s.extras.push((B) => {
      const W = '#5c3a2a', W2 = '#8a5a3c', z = -0.2;
      B.box(0.19, 0.24, 0.05, '#7a3a2c', { ...cb, pos: [0, 0.03, -0.152], rot: [0.06, 0, 0] }); B.box(0.15, 0.2, 0.02, '#a8503a', { ...cb, pos: [0, 0.03, -0.183], rot: [0.06, 0, 0] }); for (const [x, y] of [[-0.06, 0.11], [0.06, 0.11], [-0.06, -0.05], [0.06, -0.05]]) B.orb(0.011, GOLD, { ...cb, pos: [x, y, -0.195] }, 8, 6);
      for (const y of [0.1, -0.05]) B.tube([-0.036, y, z - 0.004], [0.036, y, z - 0.004], 0.025, 0.025, 9, GOLD, cb);
      B.tube([0, -0.16, z], [0, 0.98, z - 0.03], 0.0155, 0.0125, 9, W, { ...cb, color2: W2 });
      for (const y of [0.3, 0.52, 0.74]) B.tube([0, y, z - 0.016], [0, y + 0.03, z - 0.017], 0.0175, 0.0175, 9, GOLD, cb);
      // 가로대와 양 끝의 술, 꼭대기의 연봉과 꿩깃
      const y = FLAG.y + 0.012; B.tube([-0.265, y, FLAG.z + 0.012], [0.265, y, FLAG.z + 0.012], 0.0115, 0.0115, 8, W2, cb); B.tube([0, y, z - 0.02], [0, y, FLAG.z + 0.012], 0.012, 0.012, 7, GOLD, cb);
      for (const q of [1, -1]) { B.orb(0.021, GOLD, { ...cb, pos: [q * 0.27, y, FLAG.z + 0.012] }, 10, 8); B.sweep([[0, 0.006], [0.05, 0.015], [0.16, 0.013], [0.22, 0.021]].map(([d, r], i) => ({ p: [q * (0.272 + d * 0.06), y - 0.018 - d, FLAG.z + 0.012], r, col: mix(RED, '#ff8a5a', i / 3) })), { ...cb, seg: 8, capStart: 'round', capEnd: 'round' }); }
      B.lathe([[0.001, 0], [0.022, 0.003], [0.033, 0.026], [0.024, 0.056], [0.008, 0.086], [0.001, 0.1]], 14, GOLD, { ...cb, pos: [0, 0.965, z - 0.03], color2: '#fff0b0' });
      for (const [a, l, c] of [[0.5, 0.2, '#7a4a2a'], [-0.5, 0.2, '#7a4a2a'], [0.17, 0.27, '#a8642e'], [-0.17, 0.27, '#a8642e']]) B.sweep([0, 0.3, 0.7, 1].map((t) => ({ p: [Math.sin(a) * l * t, 1.0 + Math.cos(a) * l * t - t * t * 0.03, z - 0.035 - t * t * 0.08], rx: 0.017 * Math.sin(0.35 + t * 2.5), rz: 0.004, col: mix(c, '#f6e2b0', t) })), { ...cb, seg: 6, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
    });
  };
  // 야경꾼 머리띠: 머리칼을 눌러 질끈 묶은 무명 띠(hats.js 의 띠)에, 이마 한가운데 작은 등을 달았다
  head.munpa = (s) => {
    s.hat = 'headband'; s.hatColor = '#f1e8d6';
    s.extras.push((B, ctx) => {
      const R = ctx.d.headR;
      // 등의 테: 위아래 놋쇠 갓과 고리
      const p = headAt(ctx, 0, 0.4, 1.17); B.lathe([[0.001, 0.075], [0.03, 0.07], [0.092, 0.028], [0.1, 0.012], [0.07, 0.006]].map(([a, b]) => [a * R * 1.5, b * R * 2.2]), 16, GOLD, { ...hb, pos: [p[0], p[1] + 0.115 * R, p[2]] }); B.lathe([[0.001, 0], [0.095, 0], [0.105, 0.035], [0.08, 0.05]].map(([a, b]) => [a * R * 1.4, b * R]), 16, GOLD, { ...hb, pos: [p[0], p[1] - 0.18 * R, p[2]] });
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; B.tube([p[0] + Math.sin(a) * 0.132 * R, p[1] - 0.15 * R, p[2] + Math.cos(a) * 0.132 * R], [p[0] + Math.sin(a) * 0.132 * R, p[1] + 0.14 * R, p[2] + Math.cos(a) * 0.132 * R], 0.011 * R, 0.011 * R, 5, '#a87a2c', hb); }
    });
    s.glow.push((G, ctx) => { const R = ctx.d.headR; G.orb(0.125 * R, '#ffd873', { ...hb, pos: headAt(ctx, 0, 0.395, 1.17), scale: [1, 1.12, 1] }, 14, 10); G.orb(0.07 * R, '#fff6cf', { ...hb, pos: headAt(ctx, 0, 0.39, 1.215), scale: [1, 1.3, 1] }, 10, 8); });
  };
  return { head, back };
}

// 천: 가로대에서 드리워 살짝 부풀었다. 앞뒤에서 문장이 바로 보이도록 두 면을 겹친다
let cloth = null;
function clothGeo() {
  if (cloth) return cloth; const one = (dir) => { const g = new THREE.PlaneGeometry(FLAG.w, FLAG.h, 6, 8), P = g.attributes.position; if (dir < 0) g.rotateY(PI); g.translate(0, -FLAG.h / 2, 0); for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), k = -y / FLAG.h; P.setZ(i, dir * 0.0015 - Math.sin(k * PI) * 0.03 - Math.sin(x * 14 + k * 4) * 0.012 * k); } g.computeVertexNormals(); return g; };
  return (cloth = { back: one(-1), front: one(1) });
}
// 큰기의 천을 매단다(Character.setFlag). bone 은 'gflag' 뼈
export function hangFlag(bone, mat) {
  const g = clothGeo(), a = [new THREE.Mesh(g.back, mat), new THREE.Mesh(g.front, mat)]; for (const m of a) { m.castShadow = true; bone.add(m); } return a;
}
export const flagMaterial = (em) => makeToon({ vertexColors: false, wx: false, rim: 0.2, map: flagTexture(em, 'back') });
export const plainFlag = () => markOf('');

// ---------------------------------------------------------------- 가구
const homeFlag = { em: null, mats: new Set() };
// 집 주인의 문파 문장(없으면 처음 무늬). 이미 걸린 깃발도 함께 바꾼다
export function setHomeFlag(code) { homeFlag.em = markFrom(code) || plainFlag(); for (const m of homeFlag.mats) m.map = flagTexture(homeFlag.em, 'long'); }
let longGeo = null;
export function furnFlag() {
  if (!longGeo) { longGeo = new THREE.PlaneGeometry(0.62, 1.24, 6, 12); longGeo.translate(0, -0.62, 0); }
  const m = makeToon({ vertexColors: false, rim: 0.2, side: THREE.DoubleSide, map: flagTexture(homeFlag.em || plainFlag(), 'long') }); homeFlag.mats.add(m);
  const g = new THREE.Group(), f = new THREE.Mesh(longGeo.clone(), m); f.castShadow = true; f.userData.own = true; g.add(f); g.position.set(0, 2.16, 0.045); g.userData.wave = f; return g;
}
// 천 자락이 물결친다. t 초
export function waveFlag(g, t) { const f = g.userData.wave; if (!f) return; const P = f.geometry.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), k = -P.getY(i) / 1.24; P.setZ(i, Math.sin(k * 5 - t * 2.2 + x * 2) * 0.035 * k + Math.sin(x * 7 + t * 1.3) * 0.012 * k); } P.needsUpdate = true; }

export const vilFurn = ({ lat }) => ({
  // 문파 깃대: 돌 받침에 세운 장대와 가로대. 천은 furnFlag 가 단다
  munpagi(P) {
    const w = '#6f4d34', wl = '#94683f'; lat(P, '#8f9098', [[0.001, 0], [0.3, 0], [0.32, 0.03], [0.32, 0.12], [0.27, 0.16], [0.24, 0.17], [0.22, 0.26], [0.17, 0.29], [0.001, 0.29]], 0, 0, 0, 8, { color2: '#b9bac2' });
    P.B.tube(P.p(0, 0.26, 0), P.p(0, 2.5, 0), 0.036, 0.028, 9, w, { color2: wl }); for (const y of [0.5, 1.2, 1.9]) P.B.tube(P.p(0, y, 0), P.p(0, y + 0.05, 0), 0.04, 0.04, 9, GOLD);
    P.B.tube(P.p(-0.37, 2.18, 0.03), P.p(0.37, 2.18, 0.03), 0.02, 0.02, 7, wl); for (const s of [1, -1]) { P.B.orb(0.036, GOLD, { pos: P.p(s * 0.375, 2.18, 0.03) }, 9, 7); P.B.sweep([[0, 0.01], [0.09, 0.026], [0.28, 0.022], [0.36, 0.034]].map(([d, r], i) => ({ p: P.p(s * 0.378, 2.14 - d, 0.03), r, col: mix(RED, '#ff8a5a', i / 3) })), { seg: 8, capStart: 'round', capEnd: 'round' }); }
    P.B.lathe([[0.001, 0], [0.04, 0.005], [0.06, 0.05], [0.042, 0.11], [0.014, 0.165], [0.001, 0.19]], 14, GOLD, { pos: P.p(0, 2.48, 0), color2: '#fff0b0' });
  },
  // 큰북: 붉은 틀에 올린 북. 가죽에 소용돌이 세 갈래, 틀에 건 북채
  buk(P) {
    const w = '#8a3a2c', wl = '#b0523c', R = 0.46, Y = 0.92; for (const s of [1, -1]) {
      for (const z of [0.3, -0.3]) { P.B.tube(P.p(s * 0.56, 0.05, z), P.p(s * 0.54, 1.02, z * 0.3), 0.04, 0.034, 8, w, { color2: wl }); P.B.orb(0.05, '#6a2a20', { pos: P.p(s * 0.56, 0.05, z) }, 9, 7); }
      P.B.tube(P.p(s * 0.56, 0.26, -0.27), P.p(s * 0.56, 0.26, 0.27), 0.028, 0.028, 7, wl); P.B.orb(0.052, GOLD, { pos: P.p(s * 0.535, 1.07, 0) }, 10, 8); P.B.tube(P.p(s * 0.54, Y, 0), P.p(s * 0.42, Y, 0), 0.03, 0.03, 8, GOLD);
    }
    P.B.tube(P.p(-0.56, 0.2, 0), P.p(0.56, 0.2, 0), 0.032, 0.032, 8, w);
    // 북통: 배가 부른 붉은 통에 구름 띠와 놋못
    const L = [[0.4, -0.29], [0.44, -0.25], [R, -0.12], [R + 0.008, 0], [R, 0.12], [0.44, 0.25], [0.4, 0.29]], o = { pos: P.p(0, Y, 0), rot: [PI / 2, 0, 0] }; P.B.lathe(L, 34, '#c23a2a', { ...o, color2: '#e05a3c' });
    for (const s of [1, -1]) { P.B.add(new THREE.TorusGeometry(0.42, 0.026, 8, 40), '#f3e6c6', { pos: P.p(0, Y, s * 0.27) }); for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; P.K.D.orb(0.0145, GOLD, { pos: P.p(Math.sin(a) * 0.452, Y + Math.cos(a) * 0.452, s * 0.225) }, 7, 5); }
      P.B.add(new THREE.CylinderGeometry(0.41, 0.41, 0.012, 36), '#f8ecd0', { pos: P.p(0, Y, s * 0.29), rot: [PI / 2, 0, 0] });
      for (const [k, c] of [[0, '#d8402e'], [1, '#2f62b8'], [2, '#f0b83a']]) P.K.D.sweep(Array.from({ length: 9 }, (_, i) => { const t = i / 8, a = (k / 3) * TAU + t * 2.3, r = 0.03 + t * 0.2; return { p: P.p(Math.sin(a) * r, Y + Math.cos(a) * r, s * 0.299), rx: 0.052 * Math.sin(0.5 + t * 2.4), rz: 0.004, col: c }; }), { seg: 6, ref: [0, 0, 1], capStart: 'round', capEnd: 'round' });
      P.K.D.add(new THREE.TorusGeometry(0.29, 0.009, 5, 44), '#b8342c', { pos: P.p(0, Y, s * 0.298) }); }
    for (const s of [1, -1]) { P.B.tube(P.p(0.5 + s * 0.02, 0.42, 0.33), P.p(0.42 + s * 0.05, 0.74, 0.35), 0.013, 0.013, 7, '#c79a66'); P.B.orb(0.042, '#f3e6c6', { pos: P.p(0.415 + s * 0.052, 0.76, 0.352), scale: [1, 1.2, 1] }, 10, 8); }
  },
});

// ---------------------------------------------------------------- 수련생 셋: 머리띠를 두른 문파의 막내들(직업의 몸으로 싸운다)
const wear = (o, f, dye) => ['weapon', 'head', 'face', 'body', 'back', 'feet', 'acc'].map((k) => o[k] || '').join('.') + '.' + encodeFace({ real: 1, ...f }) + '.' + dye;
export const PUPIL_LOOK = {
  pupil1: wear({ weapon: '2', head: 'munpa', body: '1', feet: 'jipsin' }, { sex: 0, tall: 0, shape: 0, skin: 1, head: 4, brow: 5, mouth: 1, mark: 4, eye: 1, eyeC: 4, hair: 3, bang: 1, hairC: 6, eyeS: 4, cheek: 4 }, '00460000'),
  pupil2: wear({ weapon: '2', head: 'munpa', body: '1', feet: 'jipsin' }, { sex: 0, tall: 6, shape: 3, skin: 3, head: 2, brow: 2, mouth: 0, beard: 3, eye: 3, eyeC: 5, hair: 7, bang: 3, hairC: 4, imp: 2, sho: 4, fat: 3 }, '00360000'),
  pupil3: wear({ weapon: '2', head: 'munpa', body: '1', feet: 'jipsin' }, { sex: 1, tall: 3, shape: 1, skin: 0, head: 0, brow: 0, mouth: 1, eye: 7, eyeC: 1, hair: 5, bang: 2, hairC: 5 }, '00960000'),
};

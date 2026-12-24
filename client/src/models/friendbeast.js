// 사람을 따르는 짐승: 몬스터의 몸에 붉은 끈을 매어 준다(동료 솔이의 이야기에 나오는 늑대)
import * as THREE from 'three';
import { createMonster } from './monster.js';
import { baseMaterial, Builder, shade } from './util.js';

const bands = new Map();
export function ribbon(color = '#d8322c', bow = true) {
  let band = bands.get(color + bow);
  if (!band) {
    const B = new Builder();
    const dk = shade(color, -0.1), lt = shade(color, 0.08);
    B.add(new THREE.TorusGeometry(1, 0.17, 8, 26), color, { pos: [0, 0, 0] });
    if (bow) B.orb(0.26, dk, { pos: [0, 1.04, 0.12] }, 10, 8);
    if (bow) for (const s of [1, -1]) { B.tube([0, 1.04, 0.12], [s * 0.5, 1.4, 0.16], 0.13, 0.24, 7, lt); B.tube([0, 1.0, 0.14], [s * 0.34, 0.62, 0.42], 0.1, 0.13, 7, dk); }
    bands.set(color + bow, (band = B.build()));
  }
  const m = new THREE.Mesh(band, baseMaterial()); m.castShadow = true; return m;
}
// small: 새끼. 몸을 줄이고 끈은 매지 않는다
export function tameBeast(id = 'wolf', { red = true, scale = 1 } = {}) {
  const m = createMonster(id), I = m.rig.index;
  if (red && I.neck !== undefined) {
    const r = ribbon(), bone = m.bones[I.neck], k = 0.158;
    r.scale.set(k, k * 1.2, k * 1.2); r.position.set(0, 0.075, 0.075); r.rotation.x = -0.5; bone.add(r); m.ribbon = r;
  }
  if (scale < 0.7) for (const [n, k] of [['head', 1.42], ['neck', 0.92]]) if (I[n] !== undefined) m.bones[I[n]].scale.setScalar(k);      // 새끼는 머리가 크다
  if (scale !== 1) { m.group.scale.multiplyScalar(scale); m.height *= scale; }
  return m;
}

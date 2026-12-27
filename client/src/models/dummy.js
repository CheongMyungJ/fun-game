// 연무장의 허수아비(몬스터 'dummy')
import * as THREE from 'three';
import { Builder, baseMaterial, outlineGeometry } from './util.js';
import { propOutline } from './propkit.js';

const PI = Math.PI;
// 연무장의 허수아비: 짚을 감은 나무 기둥. 맞으면 휘청인다(몬스터 'dummy')
let made = null;
export class DummyModel {
  constructor(def) {
    this.group = new THREE.Group(); this.height = def.look.h; this.refSpeed = 1; this.scale = 1; this.bones = []; this.t = Math.random() * 9; this.x = [0, 0]; this.z = [0, 0]; this.sq = 0;
    if (!made) { const B = (made = new Builder());
      B.cyl(0.5, 0.56, 0.16, 14, '#8e8a80', { pos: [0, 0.08, 0], color2: '#b4b0a4' }); B.cyl(0.17, 0.2, 2.0, 11, '#8a5e3c', { pos: [0, 1.06, 0], color2: '#a5744a' }); for (const [y, h, c] of [[1.45, 0.62, '#e0c068'], [0.72, 0.34, '#d8b45a']]) { B.cyl(0.27, 0.27, h, 13, c, { pos: [0, y, 0], color2: '#f0d684' }); for (let i = 0; i < Math.round(h / 0.1); i++) B.cyl(0.282, 0.282, 0.022, 13, '#b98f46', { pos: [0, y - h / 2 + 0.06 + i * 0.1, 0] }); }
      B.cyl(0.29, 0.29, 0.09, 13, '#b8342c', { pos: [0, 1.8, 0] }); B.cyl(0.29, 0.29, 0.09, 13, '#24457f', { pos: [0, 1.1, 0] }); for (const [y, a, l] of [[1.62, 0.5, 0.72], [1.62, -0.62, 0.72], [1.22, 0.05, 0.62]]) B.tube([0, y, 0.12], [Math.sin(a) * l, y + 0.05, Math.cos(a) * l], 0.055, 0.045, 7, '#a5744a'); B.tube([0, 0.62, 0.1], [0.1, 0.42, 0.62], 0.06, 0.05, 7, '#a5744a'); B.cone(0.2, 0.18, 11, '#7a5236', { pos: [0, 2.14, 0] });
      made = { b: B.build() }; made.l = outlineGeometry(made.b);
    }
    this.o = new THREE.Group(); const m = new THREE.Mesh(made.b, baseMaterial()), l = new THREE.Mesh(made.l, propOutline({ thick: 0.022 })); m.castShadow = m.receiveShadow = true; l.userData.outline = true; this.o.add(m, l); this.group.add(this.o);
  }
  update(dt) { this.t += dt; for (const s of [this.x, this.z]) { s[1] += (-s[0] * 190 - s[1] * 9) * dt; s[0] += s[1] * dt; } this.sq = Math.max(0, this.sq - dt * 6); this.o.rotation.set(this.x[0], 0, this.z[0]); const k = 1 - Math.sin(this.sq * PI) * 0.05; this.o.scale.set(2 - k, k, 2 - k); }
  play() {} stop() {} setMove() {} setStealth() {} setOutline() {} setFar() {} tickFlash() {} setForm() {} setExpr() {} tint() {}
  flash() { this.sq = 1; const a = Math.random() * 6.28; this.x[1] += Math.sin(a) * 1.7; this.z[1] += Math.cos(a) * 1.7; }
  impact() { this.flash(); }
  setDead() {}
  getAnchor() { return null; }
  dispose() { this.group.removeFromParent(); }
}

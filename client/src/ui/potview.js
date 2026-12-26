// 도자기 화면에서 천천히 도는 그릇(입체)
import * as THREE from 'three';
import { POTS } from '@shared/clay.js';
import { createFurniture, dropFurn } from '../models/furniture.js';
import { Studio, makeRenderer } from './studio.js';

export class PotView {
  constructor(host) { this.host = host; this.r = makeRenderer(); this.S = new Studio(24); this.hold = new THREE.Group(); this.S.scene.add(this.hold); host.append(this.r.domElement); this.a = 0; this.t = 1; this.size(); }
  size() { const w = this.host.clientWidth, h = this.host.clientHeight; if (!w) return; this.r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); this.r.setSize(w, h, false); this.asp = w / h; if (this.o) this._aim(); }
  // w: 그릇 자료. quiet: 고르는 중이면 튀어 오르지 않는다
  set(w, quiet) { const key = 'pot:' + JSON.stringify(w); if (key !== this.key) { if (this.o) { this.hold.remove(this.o); dropFurn(this.key); } this.key = key; this.o = createFurniture(key); this.hold.add(this.o); } this.w = w; this.t = quiet ? 1 : 0; this.on = true; this.host.classList.add('on'); this.size(); }
  _aim() { const P = POTS[this.w.k], s = Math.min(0.3 / P.w, 0.78 / P.h, 1), H = P.h * s + 0.16, span = Math.max(H * 1.24, (P.w * s * 2 * 1.5) / this.asp, 0.72); this.S.aim(H * 0.5, span, this.asp, span * 0.62); }
  hide() { this.on = false; this.host.classList.remove('on'); }
  tick(dt) { if (!this.on || !this.o) return; this.a += dt * 0.7; this.t = Math.min(1, this.t + dt * 1.5); const e = this.t, k = e >= 1 ? 1 : 1 + 2.4 * (e - 1) ** 3 + 1.4 * (e - 1) ** 2; this.hold.rotation.y = this.a; this.hold.scale.setScalar(Math.max(0.01, k)); this.S.render(this.r); }
  dispose() { if (this.key) dropFurn(this.key); this.r.dispose(); this.r.forceContextLoss?.(); this.r.domElement.remove(); }
}

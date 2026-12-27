// 잔치 동안의 마을: 마당 둘레에 절기 장대를 세우고 장대 사이로 등과 천을 늘어뜨린다. 가까운 마을에만 짓는다
import * as THREE from 'three';
import { TOWNS, NPCS } from '@shared/world.js';
import { FEST } from '@shared/festival.js';
import { resolveCollision } from '../engine/scatter.js';
import { groundAt } from '../engine/terrain.js';
import { buildMast, buildLine } from './place.js';

const TAU = Math.PI * 2, SEE = 100, DROP = 135, out = [0, 0];
// 장대를 세울 자리: 마을 가운데를 도는 고리에서 벽·나무·사람을 비켜 난 곳
function spots(t) {
  const N = 9, L = []; for (let i = 0; i < N; i++) { const a = (i / N) * TAU + 0.35; for (const k of [0.36, 0.42, 0.3, 0.5, 0.24]) { const r = t.r * k, x = t.x + Math.sin(a) * r, z = t.z + Math.cos(a) * r; resolveCollision(x, z, 1.1, out); if (Math.hypot(out[0] - x, out[1] - z) > 0.05 || Math.hypot(x - FEST.x, z - FEST.z) < 20 || Math.abs(groundAt(x, z) - groundAt(t.x, t.z)) > 1.6) continue; if (NPCS.some((n) => Math.hypot(n.x - x, n.z - z) < 2.4) || L.some((q) => Math.hypot(q[0] - x, q[1] - z) < 6)) continue; L.push([x, z, a]); break; } } return L;
}
export class Decor {
  constructor(game) { this.game = game; this.f = null; this.M = null; this.acc = 0; }
  set(f) { if (f === this.f) return; this._drop(); this.f = f; }
  _drop() { if (!this.M) return; this.M.root.removeFromParent(); for (const g of this.M.own) for (const e of g.userData.own || []) e?.dispose(); this.game.world.lights.setGroup('festtown', []); this.M = null; }
  update(dt, me, away) {
    if ((this.acc -= dt) > 0) return; this.acc = 0.7; if (this.M && (away || !this.f || Math.hypot(me.x - this.M.t.x, me.z - this.M.t.z) > DROP || this.M.q !== this.game.world.quality)) this._drop(); if (this.M || away || !this.f) return;
    const t = TOWNS.find((q) => Math.hypot(me.x - q.x, me.z - q.z) < SEE); if (!t) return; try { this._build(t); } catch (e) { console.error('잔치 장대를 세우지 못했습니다', e); this.acc = 1e9; }
  }
  _build(t) {
    const g = this.game, q = g.world.quality, L = spots(t).filter((_, i) => q !== 'low' || i % 2 === 0), root = new THREE.Group(), own = [], lamps = []; root.name = 'festtown';
    L.forEach(([x, z, a]) => { const m = buildMast(this.f), y = groundAt(x, z); m.position.set(x, y, z); m.rotation.y = a + Math.PI; root.add(m); lamps.push({ x: x - Math.sin(a) * 0.5, y: y + 3.1, z: z - Math.cos(a) * 0.5, s: 0.62 }); });
    if (q !== 'low') L.forEach(([x, z], i) => { const b = L[(i + 1) % L.length], d = Math.hypot(b[0] - x, b[1] - z); if (L.length < 3 || d > 19 || d < 4) return; const m = buildLine([x, groundAt(x, z) + 4.1, z], [b[0], groundAt(b[0], b[1]) + 4.1, b[1]], Math.round(d / 2.4), this.f, i); root.add(m); own.push(m); });
    g.world.scene.add(root); g.world.lights.setGroup('festtown', lamps.slice(0, q === 'high' ? 6 : 3)); this.M = { t, root, own, q };
  }
}

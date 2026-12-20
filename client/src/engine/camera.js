// 3인칭 추적 카메라. 화면 드래그로 회전, 두 손가락/휠로 거리 조절.
import { groundAt } from './terrain.js';
import { buildingHeightAt } from './scatter.js';
import { clamp } from '@shared/noise.js';

export class FollowCamera {
  constructor(camera) {
    this.camera = camera;
    this.yaw = Math.PI;          // 카메라가 바라보는 방향(전방 = (sin, cos))
    this.pitch = 0.42;
    this.dist = 9.5;
    this.targetDist = 9.5;
    this.tx = 0; this.ty = 0; this.tz = 0;
    this.shake = 0;
    this.clip = 99;             // 건물에 가려 줄어든 거리
    this.curDist = 9.5;         // 이번 프레임의 실제 카메라 거리
    this.initialized = false;
  }

  rotate(dx, dy, sens = 1) {
    this.yaw -= dx * 0.0052 * sens;
    this.pitch = clamp(this.pitch + dy * 0.004 * sens, 0.08, 1.2);
  }
  zoom(delta) { this.targetDist = clamp(this.targetDist + delta, 5, 16); }
  addShake(v) { this.shake = Math.min(0.9, this.shake + v); }

  update(dt, px, py, pz) {
    if (!this.initialized) { this.tx = px; this.ty = py; this.tz = pz; this.initialized = true; }
    const k = Math.min(1, dt * 14);
    this.tx += (px - this.tx) * k; this.tz += (pz - this.tz) * k;
    this.ty += (py - this.ty) * Math.min(1, dt * 8);
    this.dist += (this.targetDist - this.dist) * Math.min(1, dt * 8);

    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    const lookY = this.ty + 1.55;
    let d = this.dist;
    // 지형에 파묻히지 않게 거리를 줄인다
    let cx, cy, cz;
    for (let i = 0; i < 6; i++) {
      cx = this.tx - fx * cp * d; cz = this.tz - fz * cp * d; cy = lookY + sp * d;
      const g = Math.max(groundAt(cx, cz), 0) + 0.7;
      if (cy >= g) break;
      d *= 0.82;
    }
    // 건물 뒤로 들어가면 캐릭터가 가려지므로 건물 앞까지만 물러난다
    let hit = d;
    const baseY = Math.max(this.ty, 0);
    for (let t = 1.2; t < d; t += 0.5) {
      const h = buildingHeightAt(this.tx - fx * cp * t, this.tz - fz * cp * t);
      if (h && lookY + sp * t < baseY + h) { hit = Math.max(1.6, t - 0.5); break; }
    }
    this.clip = hit < this.clip ? hit : Math.min(hit, this.clip + dt * 10);
    if (this.clip < d) {
      d = this.clip;
      cx = this.tx - fx * cp * d; cz = this.tz - fz * cp * d; cy = lookY + sp * d;
    }
    cy = Math.max(cy, Math.max(groundAt(cx, cz), 0) + 0.7);
    if (this.shake > 0.001) {
      const s = this.shake;
      cx += (Math.random() - 0.5) * s; cy += (Math.random() - 0.5) * s; cz += (Math.random() - 0.5) * s;
      this.shake *= Math.pow(0.0015, dt);
    }
    this.curDist = d;
    this.camera.position.set(cx, cy, cz);
    this.camera.lookAt(this.tx, lookY, this.tz);
  }
}

// 3인칭 추적 카메라. 화면 드래그로 회전, 두 손가락/휠로 거리 조절.
import { groundAt } from './terrain.js';
import { buildingHeightAt } from './scatter.js';
import { clamp } from '@shared/noise.js';

// 화면 따라 돌기. wait: 손으로 돌린 뒤 쉬는 ms, 나머지: 가장 빠르게 도는 빠르기(라디안/초)
export const FOLLOW = { wait: 2200, hand: 1.15, walk: 1.7, fight: 1.1 };
// 막대는 화면을 기준으로 밀기 때문에 옆으로 밀면 계속 돈다: 옆이 가장 빠르고, 곧장 앞이나 뒤로 달릴 때는 돌지 않는다
export function followHand(a) {
  const d = Math.abs(a) - 0.24; if (d <= 0) return 0;
  return Math.sign(a) * FOLLOW.hand * Math.sin(Math.min(1, d / (Math.PI - 0.24)) * Math.PI);
}

export class FollowCamera {
  constructor(camera) {
    this.camera = camera;
    this.yaw = Math.PI;          // 카메라가 바라보는 방향(전방 = (sin, cos))
    this.pitch = 0.38;
    this.dist = 8.6;
    this.targetDist = 8.6;
    this.tx = 0; this.ty = 0; this.tz = 0;
    this.shake = 0;             // 흔들림 세기(대략 미터)
    this.shakeT = Math.random() * 100;
    this.kx = 0; this.ky = 0; this.kz = 0;       // 타격 방향으로 밀린 정도(용수철로 돌아온다)
    this.kvx = 0; this.kvy = 0; this.kvz = 0;
    this.rl = 0; this.rv = 0;   // 타격으로 화면이 기운 정도(라디안, 용수철)
    this.k = 1;                 // 흔들림 설정 배율
    this.fovBase = camera.fov;
    this.fovKick = 0;           // 시야각 펀치(도). 음수: 확 당겨짐, 양수: 밀려남
    this._fovOn = false;
    this.clip = 99;             // 건물에 가려 줄어든 거리
    this.curDist = 8.6;         // 이번 프레임의 실제 카메라 거리
    this.initialized = false;
    this.lift = 0; this.far = 0; this.wide = 0;      // 말을 탔을 때 더 높고 멀리, 넓게 본다
    this.bl = this.bf = this.bw = 0; this.sub = 0;   // 둔갑한 몸에 맞춘 높이·거리·넓이, 물속으로 들어간 정도(0..1)
    this.free = null;           // 캐릭터를 떠나 자유롭게 본다 { x, y, z, yaw, pitch, dist } (집 꾸미기)
    this.arena = null;          // 산만 한 상대와 싸울 때 { far, lift, wide, solid(x, y, z) 몸속인가 }
    this.af = this.al = this.aw = 0;
    this.fv = this.fx = this.fz = 0;      // 따라 도는 빠르기, 싸우며 바라본 쪽의 어림
    this.look = null;           // 잠깐 정해 둔 곳을 본다 { yaw, pitch, x, z, dist, up 바라보는 높이를 더하거나 뺀 만큼 } (들말을 길들일 때, 길에서 만난 일)
  }

  rotate(dx, dy, sens = 1) {
    this.turnedAt = performance.now(); if (!this.look) this.eye = undefined;
    this.yaw -= dx * 0.0052 * sens;
    this.pitch = clamp(this.pitch + dy * 0.004 * sens, 0.08, 1.2);
  }
  // 화면 따라 돌기: 캐릭터가 바라보는 쪽(to)으로 천천히 돈다. update 바로 앞에서 부른다
  // how: 'hand' 막대로 달리는 중 | 'walk' 저절로 걷는 중 | 'fight' 싸우는 중 | '' 가만히.  held: 손가락으로 화면을 쥐고 있다
  follow(dt, how, to, held = false) {
    const now = performance.now(); if (held) this.turnedAt = now;
    let want = 0;
    if (how !== 'fight') this.fx = this.fz = 0;
    if (how && !this.look && !this.free && now - (this.turnedAt || -1e9) > FOLLOW.wait) {
      let a = Math.atan2(Math.sin(to - this.yaw), Math.cos(to - this.yaw));
      if (how === 'hand') want = followHand(a);
      else if (how === 'walk') want = clamp(a * 1.7, -FOLLOW.walk, FOLLOW.walk);
      else {      // 둘러싸여 이리저리 휘두를 때 화면이 휘둘리지 않게, 요 얼마 동안 바라본 쪽을 어림해 따른다
        const e = 1 - Math.exp(-dt * 2.2); this.fx += (Math.sin(to) - this.fx) * e; this.fz += (Math.cos(to) - this.fz) * e;
        if (Math.hypot(this.fx, this.fz) > 0.5) { const m = Math.atan2(this.fx, this.fz); a = Math.atan2(Math.sin(m - this.yaw), Math.cos(m - this.yaw)); want = Math.sign(a) * clamp((Math.abs(a) - 0.5) * 1.3, 0, FOLLOW.fight); }
      }
    }
    this.fv += (want - this.fv) * (1 - Math.exp(-dt * (want ? 3.5 : 9)));
    if (Math.abs(this.fv) > 0.002) this.yaw += this.fv * dt; else this.fv = 0;
  }
  zoom(delta) { this.targetDist = clamp(this.targetDist + delta, 5, 16); }
  addShake(v) { this.shake = Math.min(0.9, this.shake + v * this.k); }
  // 한 방향으로 툭 밀렸다 돌아오는 반동. (dx, dz): 밀리는 방향, amt: 세기(미터 가량)
  kick(dx, dz, amt = 0.15, up = 0) { const k = 26 * this.k; this.kvx += dx * amt * k; this.kvz += dz * amt * k; this.kvy += up * k; }
  // 화면이 한쪽으로 살짝 기울었다 돌아온다(도). 양수: 왼쪽으로
  tilt(deg) { this.rv = Math.max(-0.7, Math.min(0.7, this.rv + deg * 0.42 * this.k)); }
  // 시야각이 순간 좁아졌다(음수)/넓어졌다(양수) 돌아온다
  punch(deg) { this.fovKick = Math.max(-7, Math.min(8, this.fovKick + deg * (0.4 + 0.6 * this.k))); }

  // 위에서 내려다보기. 보던 자리에서 부드럽게 옮겨 간다
  _free(dt) {
    const F = this.free, e = 1 - Math.exp(-dt * 9), a = F.yaw - this.yaw;
    this.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * e; this.pitch += (F.pitch - this.pitch) * e; this.dist += (F.dist - this.dist) * e;
    this.tx += (F.x - this.tx) * e; this.ty += (F.y - this.ty) * e; this.tz += (F.z - this.tz) * e;
    const cp = Math.cos(this.pitch);
    this.camera.position.set(this.tx - Math.sin(this.yaw) * cp * this.dist, this.ty + Math.sin(this.pitch) * this.dist, this.tz - Math.cos(this.yaw) * cp * this.dist);
    this.camera.lookAt(this.tx, this.ty, this.tz);
    this.curDist = 2; this.clip = 99;
    const fov = F.fov ? this.camera.fov + (F.fov - this.camera.fov) * e : this.fovBase;
    if (this.camera.fov !== fov) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); this._fovOn = true; }
  }
  // 대화 장면: 보던 눈길을 기억해 두었다가 끝나면 그 자리로 돌아온다
  talk(F) {
    if (F) { this.kept ||= { yaw: this.yaw, pitch: this.pitch, dist: this.targetDist }; this.free = F; return; }
    if (!this.kept) return;
    this.free = null; this.yaw = this.kept.yaw; this.pitch = this.kept.pitch; this.dist = Math.max(3.5, this.kept.dist * 0.6); this.kept = null; this.initialized = false;
  }

  update(dt, px, py, pz) {
    if (this.free) { this.flown = true; return this._free(dt); }
    if (this.flown) { this.flown = false; if (this.pitch < 0.08) this.pitch = 0.3; }      // 올려다보던 장면의 높이가 남지 않게
    if (!this.initialized) { this.tx = px; this.ty = py; this.tz = pz; this.initialized = true; }
    const k = Math.min(1, dt * 14);
    this.tx += (px - this.tx) * k; this.tz += (pz - this.tz) * k;
    this.ty += (py - this.ty) * Math.min(1, dt * 8);
    this.dist += ((this.look ? this.look.dist : this.targetDist) - this.dist) * Math.min(1, dt * (this.look ? 4 : 8));
    if (!this.look && this.eye !== undefined) { this.pitch += (this.eye - this.pitch) * Math.min(1, dt * 4); if (Math.abs(this.eye - this.pitch) < 0.01) this.eye = undefined; }      // 다 보았으면 보던 높이로
    if (this.look) {
      this.eye ??= this.pitch;
      const L = this.look, e = Math.min(1, dt * 4), a = L.yaw - this.yaw;
      this.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * e; this.pitch += (L.pitch - this.pitch) * e;
      this.tx += ((px + L.x) / 2 - this.tx) * k; this.tz += ((pz + L.z) / 2 - this.tz) * k;
    }

    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    const A = this.arena, ak = Math.min(1, dt * 1.6);
    this.af += ((A?.far || 0) - this.af) * ak; this.al += ((A?.lift || 0) - this.al) * ak; this.aw += ((A?.wide || 0) - this.aw) * ak;
    this.lk = (this.lk || 0) + ((this.look?.up || 0) - (this.lk || 0)) * Math.min(1, dt * 4);
    const lookY = this.ty + 1.55 + this.lift + this.al + this.bl + this.lk;
    let d = Math.max(3.2, this.dist + this.far + this.af + this.bf);
    const sea = this.sub > 0.5 ? -99 : 0;      // 물속에서는 물낯 아래로 내려갈 수 있다
    // 지형에 파묻히지 않게 거리를 줄인다
    let cx, cy, cz;
    for (let i = 0; i < 6; i++) {
      cx = this.tx - fx * cp * d; cz = this.tz - fz * cp * d; cy = lookY + sp * d;
      const g = Math.max(groundAt(cx, cz), sea) + 0.7;
      if (cy >= g || this.look?.up) break;      // 낮게 깔린 장면은 다가가지 않고 아래에서 눈높이를 올린다
      d *= 0.82;
    }
    // 건물 뒤로 들어가면 캐릭터가 가려지므로 건물 앞까지만 물러난다
    let hit = d;
    const baseY = Math.max(this.ty, 0);
    for (let t = 1.2; t < d; t += 0.5) {
      const h = buildingHeightAt(this.tx - fx * cp * t, this.tz - fz * cp * t);
      if (h && lookY + sp * t < baseY + h) { hit = Math.max(1.6, t - 0.5); break; }
    }
    if (A) for (let t = 1.6; t < hit; t += 0.5) if (A.solid(this.tx - fx * cp * t, lookY + sp * t, this.tz - fz * cp * t)) { hit = Math.max(2.6, t - 0.6); break; }
    this.clip = hit < this.clip ? hit : Math.min(hit, this.clip + dt * 10);
    if (this.clip < d) {
      d = this.clip;
      cx = this.tx - fx * cp * d; cz = this.tz - fz * cp * d; cy = lookY + sp * d;
    }
    const rise = Math.max(0, Math.max(groundAt(cx, cz), sea) + 0.7 - cy), aimY = lookY + (this.look?.up ? rise * 0.85 : 0); cy += rise;
    if (this.sub > 0) cy += (Math.min(cy, Math.max(-0.75, groundAt(cx, cz) + 0.6)) - cy) * this.sub;
    // 반동(용수철)
    if (this.kx || this.kz || this.ky || this.kvx || this.kvz || this.kvy) {
      const K = 190, D = 20;
      // 프레임이 느려도 터지지 않게 잘게 나눠 적분한다
      for (let h = dt; h > 1e-5; h -= 1 / 120) {
        const st = Math.min(h, 1 / 120);
        this.kvx += (-K * this.kx - D * this.kvx) * st; this.kvy += (-K * this.ky - D * this.kvy) * st; this.kvz += (-K * this.kz - D * this.kvz) * st;
        this.kx += this.kvx * st; this.ky += this.kvy * st; this.kz += this.kvz * st;
      }
      if (Math.abs(this.kx) + Math.abs(this.ky) + Math.abs(this.kz) < 0.0015 && Math.abs(this.kvx) + Math.abs(this.kvy) + Math.abs(this.kvz) < 0.02) {
        this.kx = this.ky = this.kz = this.kvx = this.kvy = this.kvz = 0;
      }
      cx += this.kx; cy += this.ky; cz += this.kz;
    }
    // 흔들림: 프레임마다 튀는 난수 대신 부드러운 떨림(주파수가 다른 사인 합)
    let roll = 0;
    if (this.shake > 0.001) {
      const s = this.shake, t = (this.shakeT += dt);
      const rx = fz, rz = -fx;      // 화면 오른쪽
      const n1 = Math.sin(t * 97) * 0.6 + Math.sin(t * 61 + 1.3) * 0.4;
      const n2 = Math.sin(t * 83 + 2.1) * 0.6 + Math.sin(t * 53 + 0.4) * 0.4;
      cx += rx * n1 * s * 0.55; cz += rz * n1 * s * 0.55; cy += n2 * s * 0.5;
      roll = Math.sin(t * 71 + 0.7) * s * 0.035;
      this.shake *= Math.pow(0.002, dt);
    }
    if (this.rl || this.rv) {
      for (let h = dt; h > 1e-5; h -= 1 / 120) { const st = Math.min(h, 1 / 120); this.rv += (-260 * this.rl - 21 * this.rv) * st; this.rl += this.rv * st; }
      if (Math.abs(this.rl) < 0.0002 && Math.abs(this.rv) < 0.004) this.rl = this.rv = 0;
      roll += this.rl;
    }
    this.curDist = d;
    this.camera.position.set(cx, cy, cz);
    this.camera.lookAt(this.tx + this.kx * 0.5, aimY + this.ky * 0.5, this.tz + this.kz * 0.5);
    if (roll) this.camera.rotateZ(roll);
    // 시야각 펀치
    if (Math.abs(this.fovKick) > 0.03 || this.wide + this.aw + this.bw > 0.05) {
      this.fovKick *= Math.pow(0.0006, dt);
      this.camera.fov = this.fovBase + this.fovKick + this.wide + this.aw + this.bw;
      this.camera.updateProjectionMatrix();
      this._fovOn = true;
    } else if (this._fovOn) {
      this._fovOn = false; this.fovKick = 0;
      this.camera.fov = this.fovBase;
      this.camera.updateProjectionMatrix();
    }
  }
}

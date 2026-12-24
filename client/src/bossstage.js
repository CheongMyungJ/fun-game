// 우두머리 싸움의 장면(깨어남, 쓰러짐)을 이끄는 밑틀. 섬거북(titanfight.js)과 첫 범(skyfight.js)이 이어받는다
//   play([{ sec, cam(t) → { yaw, pitch, dist, x, y, z, fov }, on() }], done)   한 컷씩 차례로 보여 준다
export const cut = (yaw, pitch, dist, x, y, z, fov = 50) => ({ yaw, pitch, dist, x, y, z, fov });

export class BossStage {
  constructor(game) {
    this.game = game; this.cine = null;
    const o = (this.over = document.createElement('div'));
    o.className = 'tt-over hidden'; o.innerHTML = '<i></i><i></i><div class="tt-card"><b></b><span></span></div><button class="tt-skip">건너뛰기</button>';
    o.querySelector('.tt-skip').addEventListener('pointerdown', (e) => { e.stopPropagation(); this._cineEnd(); });
    document.body.append(o);
  }
  closeStage() { this._cineEnd(); this.over.remove(); }
  _play(shots, done) {
    this._cineEnd(); const c = (this.cine = { shots, i: -1, t: 0, done });
    document.body.classList.add('pro-cine'); this.over.classList.remove('hidden'); this.game.input.reset(); this.game.player.halt(true); c.yaw = this.game.cam.yaw; c.pitch = this.game.cam.pitch; this._shot();
  }
  _shot() {
    const c = this.cine, S = c.shots[++c.i], cam = this.game.cam; c.t = 0;
    if (!S) { this._cineEnd(); return; }
    S.on?.(); const F = S.cam(0); Object.assign(cam, { yaw: F.yaw, pitch: F.pitch, dist: F.dist, tx: F.x, ty: F.y, tz: F.z }); cam.camera.fov = F.fov; cam.camera.updateProjectionMatrix(); cam._fovOn = true; cam.free = F;
  }
  _card(a, b = '') { const el = this.over.querySelector('.tt-card'); el.classList.toggle('on', !!a); if (a) { el.children[0].textContent = a; el.children[1].textContent = b; } }
  _cineEnd() {
    const c = this.cine; if (!c) return; this.cine = null; const cam = this.game.cam;
    cam.free = null; cam.initialized = false; cam.yaw = c.yaw; cam.pitch = c.pitch; cam.dist = cam.targetDist; this._card(''); this.over.classList.add('hidden'); document.body.classList.remove('pro-cine'); c.done?.();
  }
  _cineStep(dt) {
    const C = this.cine; if (!C) return;
    C.t += dt; const S = C.shots[C.i];
    if (this.game.ents.me?.dead) this._cineEnd(); else if (C.t >= S.sec) this._shot(); else this.game.cam.free = S.cam(C.t);
  }
}

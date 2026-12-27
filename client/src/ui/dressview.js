// 옷장·침선장에서 쓰는 3D 거울: 내 캐릭터가 그 차림으로 서 있는 모습. 손가락으로 돌려 볼 수 있다.
//   const v = new DressView(classId, seed); 상자.appendChild(v.el); v.show(모습 글, 부위); … v.destroy()
import { createCharacter, sameBody } from '../models/character.js';
import { parseLook } from '@shared/looks.js';
import { Studio, makeRenderer } from './studio.js';
import { h } from './dom.js';
import { state } from '../state.js';
import { Vector3 } from 'three';

// 부위마다 어디를 얼마나 가까이서, 어느 쪽에서 볼지: [바라보는 높이, 담는 높이, 몸을 돌리는 각도]. 높이는 키(모자 빼고)를 1로 본다
const VIEW = {
  two: [0.42, 1.34, 0.3], twoLong: [0.64, 1.86, 0.75],   // 각성 창: 둘째 무기까지 담는다(긴 무기는 더 물러서서)
  all: [0.53, 1.2, 0.35], weapon: [0.5, 1.25, 0.7], head: [0.92, 0.4, 0.35], face: [0.91, 0.32, 0.15],
  body: [0.56, 0.95, 0.3], back: [0.6, 1.2, Math.PI - 0.35], feet: [0.14, 0.5, 0.55], acc: [0.5, 0.5, -0.35],
  fe_pick: [0.915, 0.44, 0.2], fe_kin: [0.945, 0.5, 0.35], fe_face: [0.905, 0.29, 0.05], fe_eye: [0.91, 0.215, 0], fe_hair: [0.86, 0.46, 0.75], fe_body: [0.5, 1.24, 0.3],       // 생김새 고르기(facedit.js)
};
const _c = new Vector3();
const FRAME_MS = 32;          // 초당 서른 번이면 충분하다

export class DressView {
  constructor(classId, seed) {
    this.classId = classId; this.seed = seed;
    this.el = h('div', { class: 'dv' });
    this.model = null; this.two = 0; this.raf = 0; this.last = 0; this.dead = false;
    this.spin = 0; this.pan = 0; this.view = [...VIEW.all]; this.goal = VIEW.all;
    try { this.r = makeRenderer(); } catch { this.r = null; this.el.appendChild(h('p', { class: 'muted small' }, '이 기기에서는 미리보기를 띄울 수 없습니다.')); return; }
    this.el.appendChild(this.r.domElement);
    this.studio = new Studio(24);
    let id = null, x = 0;
    this.el.addEventListener('pointerdown', (e) => { id = e.pointerId; x = e.clientX; this.el.setPointerCapture?.(id); });
    this.el.addEventListener('pointermove', (e) => { if (e.pointerId === id) { this.spin += (e.clientX - x) * 0.012; x = e.clientX; } });
    const up = (e) => { if (e.pointerId === id) id = null; };
    this.el.addEventListener('pointerup', up); this.el.addEventListener('pointercancel', up);
    this.frame = this.frame.bind(this);
    this.raf = requestAnimationFrame(this.frame);
  }

  show(look, slot = 'all') {
    if (!this.r || this.dead) return;
    const goal = VIEW[slot] || VIEW.all;
    if (goal !== this.goal) { this.goal = goal; this.spin = Math.atan2(Math.sin(this.spin), Math.cos(this.spin)) * 0.2; }
    if (look === this.look) return;
    this.look = look;
    if (this.model && sameBody(this.model, look, this.seed)) { const L = parseLook(look); this.model.setWeapon(L.weapon || '1'); this.model.setGlow(L.glow); return; }
    let m;
    try { m = createCharacter({ classId: this.classId, look, seed: this.seed, two: this.two || 0 }); } catch (e) { console.error('옷장 미리보기 실패', look, e); return; }
    if (this.model) { m.takeOver(this.model); this.model.dispose(); }
    this.model = m; m.setFlag?.(state.guild?.vil?.em);
    this.studio.scene.add(m.group);
  }

  frame(now) {
    if (this.dead) return;
    this.raf = requestAnimationFrame(this.frame);
    if (now - this.last < FRAME_MS - 4 || !this.model || !this.el.isConnected) return;
    const dt = Math.min(0.06, (now - this.last) / 1000), dpr = Math.min(2, window.devicePixelRatio || 1);
    this.last = now;
    const w = this.el.clientWidth, hh = this.el.clientHeight;
    if (w < 8 || hh < 8) return;
    if (this.w !== w || this.hh !== hh) { this.w = w; this.hh = hh; this.r.setPixelRatio(dpr); this.r.setSize(w, hh, false); }
    const k = 1 - Math.exp(-dt * 9);
    for (let i = 0; i < 3; i++) this.view[i] += (this.goal[i] - this.view[i]) * k;
    const m = this.model, [y, span, turn] = this.view, aspect = w / hh;
    let H = m.stature;
    m.update(dt);
    m.group.rotation.y = turn + this.spin;
    // 좁은 칸에서는 어깨너비까지 들어오게 물러선다
    // 키를 고를 때는 화면을 고정해 크고 작음이 보이게 한다
    if (this.goal === VIEW.fe_body) H = 1.78;
    // 얼굴을 고를 때는 고개가 움직여도 얼굴이 가운데에 오고, 이쪽을 바라본다
    const near = this.goal === VIEW.fe_face || this.goal === VIEW.fe_eye || this.goal === VIEW.fe_pick || this.goal === VIEW.fe_kin;
    this.pan += ((near ? 1 : 0) - this.pan) * k;
    const away = Math.atan2(Math.sin(turn + this.spin), Math.cos(turn + this.spin));
    m.lookYaw = near && Math.abs(away) < 1.2 ? -away : 0;
    const c = this.pan > 0.01 ? m.headCenter(_c) : null, px = c ? c.x * this.pan : 0, py = c ? (c.y - H * span * 0.1 - H * y) * this.pan : 0;
    this.studio.aim(H * y + py, Math.max(H * span, (H * Math.min(0.62, span * 0.7)) / aspect), aspect, 0.12 * (1 - this.pan * 0.8), px);
    this.studio.render(this.r);
  }

  destroy() {
    if (this.dead) return;
    this.dead = true;
    cancelAnimationFrame(this.raf);
    this.model?.dispose(); this.model = null;
    if (this.r) { this.r.dispose(); this.r.forceContextLoss?.(); this.r = null; }
    this.el.remove();
  }
}

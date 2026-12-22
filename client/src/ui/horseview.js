// 말 미리보기: 메뉴 안에 말을 띄워 둔다. 옆으로 밀면 돌려 볼 수 있다
//   const v = new HorseView(); 상자.appendChild(v.el); v.show(털빛, 마구); v.act('shake', 1); … v.destroy()
import { createHorse } from '../models/horse.js';
import { Studio, makeRenderer } from './studio.js';
import { h } from './dom.js';

const FRAME_MS = 32;

export class HorseView {
  constructor() {
    this.el = h('div', { class: 'dv hv' });
    this.model = null; this.last = 0; this.dead = false; this.spin = 0; this.key = ''; this.idle = 3;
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

  show(coat, tack) {
    const key = coat + '.' + tack;
    if (!this.r || this.dead || key === this.key) return;
    this.key = key;
    this.model?.dispose();
    this.model = createHorse(coat, tack);
    this.studio.scene.add(this.model.group);
    this.idle = 2;
  }
  act(name, sec) { this.model?.play(name, sec); this.idle = sec + 4; }

  frame(now) {
    if (this.dead) return;
    this.raf = requestAnimationFrame(this.frame);
    if (now - this.last < FRAME_MS - 4 || !this.model || !this.el.isConnected) return;
    const dt = Math.min(0.06, (now - this.last) / 1000), w = this.el.clientWidth, hh = this.el.clientHeight;
    this.last = now;
    if (w < 8 || hh < 8) return;
    if (this.w !== w || this.hh !== hh) { this.w = w; this.hh = hh; this.r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); this.r.setSize(w, hh, false); }
    if ((this.idle -= dt) <= 0) { this.idle = 7 + Math.random() * 6; this.model.play('shake', 0.9); }
    this.model.update(dt);
    this.model.group.rotation.y = 0.85 + this.spin;
    this.studio.aim(1.02, Math.max(2.5, 2.75 / (w / hh)), w / hh, 0.5);
    this.studio.render(this.r);
  }

  destroy() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    this.model?.dispose(); this.model = null;
    if (this.r) { this.r.dispose(); this.r.forceContextLoss?.(); this.r = null; }
    this.el.remove();
  }
}

// 옷장·침선장에서 쓰는 3D 거울: 내 캐릭터가 그 차림으로 서 있는 모습. 손가락으로 돌려 볼 수 있다.
//   const v = new DressView(classId, seed); 상자.appendChild(v.el); v.show(모습 글, 부위); … v.destroy()
import * as THREE from 'three';
import { createCharacter, sameBody } from '../models/character.js';
import { parseLook } from '@shared/looks.js';
import { env } from '../models/util.js';
import { h } from './dom.js';

// 부위마다 어디를 얼마나 가까이서, 어느 쪽에서 볼지: [바라보는 높이, 담는 높이, 몸을 돌리는 각도]
const VIEW = {
  all: [0.53, 1.2, 0.35], weapon: [0.5, 1.25, 0.7], head: [0.88, 0.5, 0.35], face: [0.86, 0.42, 0.15],
  body: [0.56, 0.95, 0.3], back: [0.6, 1.2, Math.PI - 0.35], feet: [0.14, 0.5, 0.55], acc: [0.5, 0.5, -0.35],
};
const FRAME_MS = 32;          // 초당 서른 번이면 충분하다

export class DressView {
  constructor(classId, seed) {
    this.classId = classId; this.seed = seed;
    this.el = h('div', { class: 'dv' });
    this.model = null; this.raf = 0; this.last = 0; this.dead = false;
    this.spin = 0; this.view = [...VIEW.all]; this.goal = VIEW.all;
    try { this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' }); } catch { this.r = null; this.el.appendChild(h('p', { class: 'muted small' }, '이 기기에서는 미리보기를 띄울 수 없습니다.')); return; }
    this.r.setClearColor(0x000000, 0);
    this.el.appendChild(this.r.domElement);
    this.scene = new THREE.Scene();
    this.scene.add(new THREE.HemisphereLight(0xe4ecff, 0xa69a92, 1.55));
    const key = new THREE.DirectionalLight(0xfff3e0, 1.9);
    key.position.set(2.5, 4, 3.5);
    this.scene.add(key);
    this.cam = new THREE.PerspectiveCamera(24, 1, 0.1, 30);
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
    if (this.model && sameBody(this.model, look, this.seed)) { this.model.setWeapon(parseLook(look).weapon || '1'); return; }
    let m;
    try { m = createCharacter({ classId: this.classId, look, seed: this.seed }); } catch (e) { console.error('옷장 미리보기 실패', look, e); return; }
    if (this.model) { m.takeOver(this.model); this.model.dispose(); }
    this.model = m;
    this.scene.add(m.group);
  }

  frame(now) {
    if (this.dead) return;
    this.raf = requestAnimationFrame(this.frame);
    if (now - this.last < FRAME_MS - 4 || !this.model || !this.el.isConnected) return;
    const dt = Math.min(0.06, (now - this.last) / 1000), dpr = Math.min(2, window.devicePixelRatio || 1);
    this.last = now;
    const w = this.el.clientWidth, hh = this.el.clientHeight;
    if (w < 8 || hh < 8) return;
    if (this.w !== w || this.hh !== hh) { this.w = w; this.hh = hh; this.r.setPixelRatio(dpr); this.r.setSize(w, hh, false); this.cam.aspect = w / hh; }
    const k = 1 - Math.exp(-dt * 9);
    for (let i = 0; i < 3; i++) this.view[i] += (this.goal[i] - this.view[i]) * k;
    const m = this.model, H = m.height || 1.8, [y, span, turn] = this.view;
    m.update(dt);
    m.group.rotation.y = turn + this.spin;
    // 좁은 칸에서는 어깨너비까지 들어오게 물러선다
    const s = Math.max(H * span, (H * Math.min(0.62, span * 0.7)) / this.cam.aspect);
    this.cam.position.set(0, H * y + 0.12, s / (2 * Math.tan((this.cam.fov * Math.PI) / 360)));
    this.cam.lookAt(0, H * y, 0);
    this.cam.updateProjectionMatrix();
    // 등불 빛·구름 그림자는 게임 세계의 것이므로 여기서는 잠깐 끈다
    const lampK = env.uLampK.value, cloudK = env.uCloud.value.z;
    env.uLampK.value = 0; env.uCloud.value.z = 0;
    this.r.render(this.scene, this.cam);
    env.uLampK.value = lampK; env.uCloud.value.z = cloudK;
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

// 풀벌레 잡기 화면: 벌레 둘레의 고리가 좁혀 들다 금빛이 되는 순간(날개를 접은 틈) 휘두른다
import './life.css';
import { BUGS } from '@shared/bugs.js';
import { itemIcon, uiIcon } from './icons.js';

const LEAD = 650;
export class BugHud {
  constructor(host, N) {
    this.host = host;
    const el = this.el = document.createElement('div'); el.className = 'hud-tame hud-bug hidden';
    el.innerHTML = `<div class="bn-eye"><i class="bn-ring"></i><i class="bn-core"></i><b></b></div>
      <div class="tm-box bn-box"><i class="bn-pic"></i><div><div class="tm-top"><b></b><small></small></div><p>날개를 접고 가만히 있는 순간, 채를 휘두르세요</p></div><span class="bn-dots"></span></div>
      <button class="tm-pull bn-go">${uiIcon('net')}<b>휘두르기</b></button><button class="tm-quit">물러나기</button>`;
    host.appendChild(el);
    const q = (s) => el.querySelector(s); this.eye = q('.bn-eye'); this.ring = q('.bn-ring'); this.word = q('.bn-eye b'); this.name = q('.tm-top b'); this.sub = q('.tm-top small'); this.pic = q('.bn-pic'); this.dots = q('.bn-dots'); this.go = q('.bn-go');
    const press = (b, fn) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); b.classList.add('down'); setTimeout(() => b.classList.remove('down'), 140); fn(); });
    press(this.go, () => N.swing()); press(q('.tm-quit'), () => N.quit());
  }
  open(k) { this.el.classList.remove('hidden'); this.host.classList.add('taming'); this.name.textContent = BUGS[k].name; this.sub.textContent = ['', '귀한 풀벌레', '전설의 풀벌레'][BUGS[k].rank]; this.pic.innerHTML = itemIcon('bug_' + k); this._n = -1; this._hot = null; this.eye.className = 'bn-eye'; }
  close() { this.el.classList.add('hidden'); this.host.classList.remove('taming'); }
  swung(ok) { this.eye.classList.add(ok ? 'ok' : 'no'); }
  update(t, wins, p) {
    const w = this.host.clientWidth, h = this.host.clientHeight; this.eye.style.transform = `translate(${((p.x * 0.5 + 0.5) * w).toFixed(1)}px, ${((-p.y * 0.5 + 0.5) * h).toFixed(1)}px)`;
    const i = wins.findIndex((x) => t <= x[1]), W = wins[i], hot = !!W && t >= W[0], k = !W ? 1 : hot ? 0 : Math.min(1, (W[0] - t) / LEAD);
    this.ring.style.transform = `translate(-50%, -50%) scale(${(1 + k * 1.6).toFixed(3)})`; this.ring.style.opacity = k >= 1 ? 0.22 : 1 - k * 0.5;
    if (hot !== this._hot) { this._hot = hot; this.eye.classList.toggle('hot', hot); this.go.classList.toggle('hot', hot); this.word.textContent = hot ? '지금!' : ''; }
    const n = i < 0 ? wins.length : i; if (n !== this._n) { this._n = n; this.dots.innerHTML = wins.map((_, j) => `<i class="${j < n ? '' : 'on'}"></i>`).join(''); }
  }
}

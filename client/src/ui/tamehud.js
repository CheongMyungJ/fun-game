// 들말 길들이기 화면: 오가는 표시가 풀빛 칸에 들었을 때 고삐를 당긴다
import { COATS, HORSE_GRADES, TAME } from '@shared/horses.js';
import { serverNow } from '../state.js';
import { uiIcon } from './icons.js';

export class TameHud {
  constructor(host, riding) {
    this.r = riding; this.host = host;
    const el = this.el = document.createElement('div');
    el.className = 'hud-tame hidden';
    el.innerHTML = `
      <div class="tm-box">
        <div class="tm-top"><b></b><small></small><span></span></div>
        <div class="tm-bar"><i class="tm-zone"></i><i class="tm-mark"></i></div>
        <div class="tm-foot"><span class="tm-win"></span><p>표시가 풀빛 칸에 들 때 고삐를 당기세요</p><span class="tm-miss"></span></div>
      </div>
      <button class="tm-pull">${uiIcon('rein')}<b>당기기</b></button>
      <button class="tm-quit">놓아주기</button>`;
    host.appendChild(el);
    const q = (s) => el.querySelector(s);
    this.name = q('.tm-top b'); this.grade = q('.tm-top small'); this.time = q('.tm-top span');
    this.zone = q('.tm-zone'); this.markEl = q('.tm-mark'); this.bar = q('.tm-bar'); this.win = q('.tm-win'); this.miss = q('.tm-miss');
    const press = (b, fn) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); b.classList.add('down'); setTimeout(() => b.classList.remove('down'), 140); fn(); });
    press(q('.tm-pull'), () => this.r.pull());
    press(q('.tm-quit'), () => this.r.quit());
  }
  open(T) {
    this.el.classList.remove('hidden'); this.host.classList.add('taming');
    this.name.textContent = COATS[T.c].name; this.grade.textContent = HORSE_GRADES[T.g];
    this.draw();
  }
  close() { this.el.classList.add('hidden'); this.host.classList.remove('taming'); }
  draw() {
    const T = this.r.tame;
    if (!T) return;
    const a = Math.max(-1, T.o - T.zone), b = Math.min(1, T.o + T.zone);
    this.zone.style.left = (a + 1) * 50 + '%'; this.zone.style.width = (b - a) * 50 + '%';
    this.win.innerHTML = Array.from({ length: TAME.win }, (_, i) => `<i class="${i < T.win ? 'on' : ''}"></i>`).join('');
    this.miss.innerHTML = Array.from({ length: TAME.lose }, (_, i) => `<i class="${i < T.miss ? 'on' : ''}"></i>`).join('');
  }
  // 당긴 결과를 번쩍 보여 준다
  mark(ok) { this.bar.classList.remove('ok', 'no'); void this.bar.offsetWidth; this.bar.classList.add(ok ? 'ok' : 'no'); }
  update() {
    const T = this.r.tame;
    if (T.o !== this._o || T.win !== this._w || T.miss !== this._m) { this._o = T.o; this._w = T.win; this._m = T.miss; this.draw(); }
    this.markEl.style.left = ((T.held ? T.stop : this.r.mark()) + 1) * 50 + '%';
    const left = Math.max(0, Math.ceil((T.end - serverNow()) / 1000));
    if (left !== this._left) { this._left = left; this.time.textContent = left + '초'; this.time.classList.toggle('hurry', left <= 8); }
  }
}

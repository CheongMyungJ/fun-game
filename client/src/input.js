// 입력: 가상 조이스틱(왼쪽), 카메라 드래그(빈 화면), 키보드(PC 테스트용).
// 버튼류는 HUD 가 직접 처리하고 여기에는 조이스틱·카메라·키보드만 둔다.
export class Input {
  constructor(root) {
    this.root = root;                 // 터치를 받는 전체 화면 레이어
    this.moveX = 0; this.moveY = 0;   // 조이스틱 (-1..1). y+ 가 화면 위쪽(전진)
    this.enabled = true;
    this.onCamRotate = null;          // (dx, dy)
    this.onCamZoom = null;            // (delta)
    this.onKey = null;                // (action, down)
    this.joyId = null; this.joyOx = 0; this.joyOy = 0;
    this.camTouches = new Map();
    this.pinch = 0;
    this.keys = new Set();
    this.joyEl = document.createElement('div');
    this.joyEl.className = 'joy hidden';
    this.joyEl.innerHTML = '<div class="joy-knob"></div>';
    this.knob = this.joyEl.firstChild;
    root.appendChild(this.joyEl);
    this.hint = document.createElement('div');
    this.hint.className = 'joy-hint';
    root.appendChild(this.hint);
    this._bind();
  }

  _bind() {
    const r = this.root;
    const R = 56;
    r.addEventListener('pointerdown', (e) => {
      if (!this.enabled || e.target !== r) return;
      const left = e.clientX < window.innerWidth * 0.42;
      if (left && this.joyId === null) {
        this.joyId = e.pointerId; this.joyOx = e.clientX; this.joyOy = e.clientY;
        this.joyEl.classList.remove('hidden');
        this.joyEl.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
        this.knob.style.transform = 'translate(-50%, -50%)';
        this.hint.classList.add('hidden');
      } else {
        this.camTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
        this.pinch = 0;
      }
      try { r.setPointerCapture(e.pointerId); } catch { /* 일부 브라우저 미지원 */ }
      e.preventDefault();
    });
    r.addEventListener('pointermove', (e) => {
      if (e.pointerId === this.joyId) {
        let dx = e.clientX - this.joyOx, dy = e.clientY - this.joyOy;
        const d = Math.hypot(dx, dy);
        if (d > R) { dx *= R / d; dy *= R / d; }
        this.knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
        const dead = 0.16;
        const mx = dx / R, my = -dy / R, m = Math.hypot(mx, my);
        if (m < dead) { this.moveX = 0; this.moveY = 0; } else { this.moveX = mx; this.moveY = my; }
      } else if (this.camTouches.has(e.pointerId)) {
        const t = this.camTouches.get(e.pointerId);
        const dx = e.clientX - t.x, dy = e.clientY - t.y;
        t.x = e.clientX; t.y = e.clientY;
        if (this.camTouches.size >= 2) {
          const [a, b] = [...this.camTouches.values()];
          const dist = Math.hypot(a.x - b.x, a.y - b.y);
          if (this.pinch > 0 && this.onCamZoom) this.onCamZoom((this.pinch - dist) * 0.03);
          this.pinch = dist;
        } else if (this.onCamRotate) this.onCamRotate(dx, dy);
      }
    });
    const end = (e) => {
      if (e.pointerId === this.joyId) {
        this.joyId = null; this.moveX = 0; this.moveY = 0;
        this.joyEl.classList.add('hidden');
      }
      this.camTouches.delete(e.pointerId);
      this.pinch = 0;
    };
    r.addEventListener('pointerup', end);
    r.addEventListener('pointercancel', end);
    r.addEventListener('wheel', (e) => { if (this.onCamZoom) this.onCamZoom(e.deltaY * 0.01); }, { passive: true });
    r.addEventListener('contextmenu', (e) => e.preventDefault());

    const KEYMAP = {
      KeyJ: 'attack', Space: 'attack', Digit1: 's0', Digit2: 's1', Digit3: 's2', Digit4: 's3', Digit5: 's4', Digit6: 's5', Digit7: 'ult', KeyG: 'ult',
      ShiftLeft: 'dodge', KeyK: 'dodge', KeyF: 'interact', KeyX: 'swap', KeyV: 'light', Tab: 'swap', KeyH: 'ride', KeyE: 'interact', KeyR: 'auto', KeyQ: 'potHp', KeyZ: 'potMp',
      KeyB: 'brush', KeyT: 'form', KeyI: 'inventory', KeyC: 'character', KeyM: 'map', KeyL: 'quests', Escape: 'close', Enter: 'chat',
    };
    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.repeat) return;
      this.keys.add(e.code);
      const a = KEYMAP[e.code];
      if (a && this.onKey) { this.onKey(a, true); if (e.code === 'Space' || e.code === 'Tab') e.preventDefault(); }
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      const a = KEYMAP[e.code];
      if (a && this.onKey) this.onKey(a, false);
    });
    window.addEventListener('blur', () => { this.keys.clear(); this.moveX = 0; this.moveY = 0; this.onKey?.('attack', false); });
  }

  // 조이스틱 + 키보드 합친 이동 입력. out = [x, y] (y+ 전진)
  getMove(out) {
    let x = this.moveX, y = this.moveY;
    if (this.enabled && this.keys.size) {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y -= 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    }
    if (!this.enabled) { x = 0; y = 0; }
    const m = Math.hypot(x, y);
    if (m > 1) { x /= m; y /= m; }
    out[0] = x; out[1] = y;
    return out;
  }

  reset() {
    this.joyId = null; this.moveX = 0; this.moveY = 0; this.camTouches.clear(); this.keys.clear();
    this.joyEl.classList.add('hidden');
  }
}

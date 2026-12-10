/* 입력: 키보드(방향키/WASD + ZXCVB 또는 JKLIO)와 터치(조이스틱 + 샷 버튼 5개) */
(function (root) {
  'use strict';
  const MG = root.MG;

  const KEY_SHOT = {
    KeyZ: 'topspin', KeyJ: 'topspin', Space: 'topspin',
    KeyX: 'flat', KeyK: 'flat',
    KeyC: 'slice', KeyL: 'slice',
    KeyV: 'lob', KeyI: 'lob',
    KeyB: 'drop', KeyO: 'drop',
  };
  const KEY_MOVE = {
    ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r',
    ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd',
  };

  const I = {
    state: { mx: 0, my: 0, ax: 0, ay: 0, held: {}, edges: [] },
    keys: { l: 0, r: 0, u: 0, d: 0 },
    keyHeld: {},      // code -> true
    shotCount: {},    // type -> 누르고 있는 입력 수
    stick: { id: null, bx: 0, by: 0, x: 0, y: 0 },
    active: false,    // 경기 중일 때만 입력을 받는다
    touchSeen: false,
    onTouchSeen: null,
    onAnyKey: null,

    init(els) {
      this.els = els;
      root.addEventListener('keydown', e => this.onKey(e, true));
      root.addEventListener('keyup', e => this.onKey(e, false));
      root.addEventListener('blur', () => this.releaseAll());
      document.addEventListener('visibilitychange', () => { if (document.hidden) this.releaseAll(); });
      root.addEventListener('touchstart', () => {
        if (!this.touchSeen) { this.touchSeen = true; if (this.onTouchSeen) this.onTouchSeen(); }
      }, { passive: true });

      const zone = els.stickZone;
      zone.addEventListener('pointerdown', e => {
        if (this.stick.id !== null) return;
        e.preventDefault();
        const r = zone.getBoundingClientRect();
        this.stick.id = e.pointerId;
        this.stick.bx = e.clientX; this.stick.by = e.clientY;
        this.stick.x = 0; this.stick.y = 0;
        try { zone.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
        els.stickBase.style.left = (e.clientX - r.left) + 'px';
        els.stickBase.style.top = (e.clientY - r.top) + 'px';
        els.stickBase.classList.add('on');
        this.updateKnob();
      });
      const move = e => {
        if (e.pointerId !== this.stick.id) return;
        e.preventDefault();
        const R = 46;
        let dx = e.clientX - this.stick.bx, dy = e.clientY - this.stick.by;
        const d = Math.hypot(dx, dy);
        if (d > R) {
          // 엄지를 멀리 끌면 조이스틱 중심이 따라온다
          const over = d - R;
          this.stick.bx += dx / d * over; this.stick.by += dy / d * over;
          dx = dx / d * R; dy = dy / d * R;
          const r = zone.getBoundingClientRect();
          els.stickBase.style.left = (this.stick.bx - r.left) + 'px';
          els.stickBase.style.top = (this.stick.by - r.top) + 'px';
        }
        this.stick.x = dx / R; this.stick.y = dy / R;
        this.updateKnob();
      };
      const end = e => {
        if (e.pointerId !== this.stick.id) return;
        this.stick.id = null; this.stick.x = 0; this.stick.y = 0;
        els.stickBase.classList.remove('on');
        this.updateKnob();
      };
      zone.addEventListener('pointermove', move);
      zone.addEventListener('pointerup', end);
      zone.addEventListener('pointercancel', end);

      els.shotBtns.forEach(btn => {
        const type = btn.dataset.shot;
        let pid = null;
        btn.addEventListener('pointerdown', e => {
          e.preventDefault();
          if (pid !== null) return;
          pid = e.pointerId;
          try { btn.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
          btn.classList.add('on');
          this.shotDown(type);
        });
        const up = e => {
          if (e.pointerId !== pid) return;
          pid = null;
          btn.classList.remove('on');
          this.shotUp(type);
        };
        btn.addEventListener('pointerup', up);
        btn.addEventListener('pointercancel', up);
        btn.addEventListener('contextmenu', e => e.preventDefault());
      });
    },

    updateKnob() {
      const k = this.els.stickKnob;
      k.style.transform = `translate(${this.stick.x * 46}px, ${this.stick.y * 46}px)`;
    },

    onKey(e, down) {
      const tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (down && this.onAnyKey) this.onAnyKey(e);
      if (!this.active) return;
      const mv = KEY_MOVE[e.code];
      const shot = KEY_SHOT[e.code];
      if (!mv && !shot) return;
      e.preventDefault();
      if (down && e.repeat) return;
      if (down === !!this.keyHeld[e.code]) return;
      this.keyHeld[e.code] = down;
      if (mv) this.keys[mv] += down ? 1 : -1;
      if (shot) { if (down) this.shotDown(shot); else this.shotUp(shot); }
    },

    shotDown(type) {
      const n = (this.shotCount[type] || 0) + 1;
      this.shotCount[type] = n;
      if (n === 1) { this.state.held[type] = true; if (this.active) this.state.edges.push({ type, down: true }); }
    },

    shotUp(type) {
      const n = Math.max(0, (this.shotCount[type] || 0) - 1);
      this.shotCount[type] = n;
      if (n === 0 && this.state.held[type]) { this.state.held[type] = false; if (this.active) this.state.edges.push({ type, down: false }); }
    },

    releaseAll() {
      this.keys.l = this.keys.r = this.keys.u = this.keys.d = 0;
      this.keyHeld = {};
      for (const t in this.shotCount) {
        if (this.state.held[t]) { this.state.held[t] = false; this.state.edges.push({ type: t, down: false }); }
        this.shotCount[t] = 0;
      }
    },

    setActive(on) {
      this.active = on;
      if (!on) { this.releaseAll(); this.state.edges.length = 0; }
    },

    // 매 프레임 호출: 이동 방향(mx,my)과 조준 방향(ax,ay) 갱신
    poll() {
      const k = this.keys;
      let mx = (k.r > 0 ? 1 : 0) - (k.l > 0 ? 1 : 0);
      let my = (k.u > 0 ? 1 : 0) - (k.d > 0 ? 1 : 0);
      // 조준은 축마다 따로: 대각선으로 눌러도 코너 끝·베이스라인 끝까지 겨냥한다
      let ax = mx, ay = my;
      if (mx && my) { mx *= 0.7071; my *= 0.7071; }
      if (this.stick.id !== null) {
        let sx = this.stick.x, sy = -this.stick.y;
        const d = Math.hypot(sx, sy);
        if (d < 0.18) { sx = 0; sy = 0; }
        else { const g = Math.min(1, (d - 0.18) / 0.62) / d; sx *= g; sy *= g; }
        if (sx || sy) {
          mx = sx; my = sy;
          ax = Math.max(-1, Math.min(1, sx * 1.4)); ay = Math.max(-1, Math.min(1, sy * 1.4));
        }
      }
      this.state.mx = mx; this.state.my = my;
      this.state.ax = ax; this.state.ay = ay;
      return this.state;
    },

    clearEdges() { this.state.edges.length = 0; },
  };

  MG.Input = I;
})(typeof window !== 'undefined' ? window : globalThis);

/* 입력: 이동은 키보드(방향키/WASD)나 터치 조이스틱으로 한다.
   샷은 샷 버튼(터치)이나 마우스를 누른 채 위아래로 민 거리로 고른다(밀어서 치기).
   PC에서는 ZXCVB·JKLIO 키로도 칠 수 있다. */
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
  const KEY_SPECIAL = { KeyF: 1, ShiftLeft: 1, ShiftRight: 1 }; // 필살기
  const KEY_MOVE = {
    ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r',
    ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd',
  };

  // 밀어서 치기: 누른 자리에서 위로 밀수록 탑스핀 → 로브, 아래로 밀수록 슬라이스 → 드롭, 그대로면 플랫
  const SWIPE = ['lob', 'topspin', 'flat', 'slice', 'drop'];
  const SW_EDGE = [-72, -24, 24, 72]; // 구간의 경계(px, 아래쪽이 +). 안내 띠의 칸 높이(48px)와 맞춘다
  const SW_STICK = 6;                 // 경계에서 오락가락하지 않게 두는 여유

  const I = {
    sw: { id: null, el: null, y0: 0, idx: 2 },
    lastShot: '',     // 마지막으로 샷을 친 입력: 'key' | 'mouse' | 'touch' (안내 문구를 고르는 데 쓴다)
    serving: false,   // 서브할 차례에는 로브·드롭 칸이 없다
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

      // 밀어서 치기: 터치는 오른쪽 아래 샷 구역에서, 마우스는 코트 화면 어디서든 누른 채 민다
      const bind = (el, ok) => {
        if (!el) return;
        el.addEventListener('pointerdown', e => {
          if (!this.active || this.sw.id !== null || !ok(e)) return;
          e.preventDefault();
          try { el.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
          this.swipeStart(e, el);
        });
        el.addEventListener('pointermove', e => { if (e.pointerId === this.sw.id) this.swipeMove(e.clientY); });
        // 떼는 자리까지 반영한 뒤에 친다(빠르게 튕기듯 밀면 이동 이벤트가 따로 오지 않을 수 있다)
        const up = e => { if (e.pointerId === this.sw.id) { if (e.type === 'pointerup') this.swipeMove(e.clientY); this.swipeEnd(); } };
        el.addEventListener('pointerup', up);
        el.addEventListener('pointercancel', up);
        el.addEventListener('contextmenu', e => { if (this.active) e.preventDefault(); });
      };
      bind(els.oneZone, () => true);
      bind(els.canvas, e => e.pointerType !== 'touch' && e.button === 0);

      // 필살기: 터치는 전용 버튼, 마우스는 오른쪽 버튼
      if (els.spBtn) els.spBtn.addEventListener('pointerdown', e => { e.preventDefault(); this.special(); });
      // 왼쪽 버튼을 누른 채 오른쪽 버튼을 누르면 pointerdown 이 아니라 pointermove(button 2)로 온다
      const rc = e => { if (e.pointerType !== 'touch' && e.button === 2 && (e.type === 'pointerdown' || (e.buttons & 2))) this.special(); };
      els.canvas.addEventListener('pointerdown', rc);
      els.canvas.addEventListener('pointermove', rc);
    },

    special() {
      if (this.active) this.state.edges.push({ type: 'special', down: true });
    },

    setServing(on) {
      if (on === this.serving) return;
      this.serving = on;
      if (this.els && this.els.rail) this.els.rail.classList.toggle('serve', on);
    },

    swipeStart(e, el) {
      const s = this.sw, els = this.els;
      s.id = e.pointerId; s.el = el; s.y0 = e.clientY; s.idx = 2;
      this.lastShot = e.pointerType === 'touch' ? 'touch' : 'mouse';
      this.shotDown('flat', true, false);
      if (els.oneZone) els.oneZone.classList.add('on');
      const rail = els.rail;
      if (rail) {
        // 안내 띠: 누른 자리 높이에 가운데(플랫) 칸이 온다. 터치는 손가락에 가리지 않게 왼쪽 옆에,
        // 마우스는 코트를 덜 가리게 화면 바깥쪽 옆에 흐리게 둔다
        rail.hidden = false;
        const r = (rail.offsetParent || document.body).getBoundingClientRect();
        const touch = e.pointerType === 'touch';
        let x = e.clientX - r.left;
        x += touch ? -104 : (x > r.width / 2 ? 78 : -78);
        x = Math.max(54, Math.min(r.width - 54, x));
        rail.classList.toggle('mouse', !touch);
        if (touch && els.spBtn) els.spBtn.dataset.dim = '1'; // 띠가 필살기 버튼 위에 겹쳐 뜨는 동안 버튼을 흐리게
        rail.style.left = x + 'px';
        // 화면 밖으로 삐져나가지 않게 한다(삐져나가면 그만큼 화면이 밀려 올라갈 수 있다)
        rail.style.top = Math.max(128, Math.min(r.height - 128, e.clientY - r.top)) + 'px';
      }
      this.swipeShow();
    },

    // 민 거리로 구간을 고른다. 한번 들어간 구간은 경계를 조금 넘어야 바뀐다
    swipeMove(y) {
      const s = this.sw;
      if (s.id === null) return;
      const dy = y - s.y0;
      let idx = s.idx;
      while (idx < 4 && dy > SW_EDGE[idx] + SW_STICK) idx++;
      while (idx > 0 && dy < SW_EDGE[idx - 1] - SW_STICK) idx--;
      if (this.serving) idx = Math.max(1, Math.min(3, idx));
      if (idx === s.idx) return;
      const old = SWIPE[s.idx];
      s.idx = idx;
      // 새 샷을 먼저 누르고 옛 샷은 소리 없이 뗀다: 모으던 힘은 그대로, 샷 종류만 바뀐다
      this.shotDown(SWIPE[idx], true, true);
      this.shotUp(old, true, true);
      this.swipeShow();
    },

    swipeEnd() {
      const s = this.sw, els = this.els;
      if (s.id === null) return;
      try { s.el.releasePointerCapture(s.id); } catch (err) { /* noop */ }
      s.id = null;
      this.shotUp(SWIPE[s.idx], true, false);
      s.idx = 2;
      if (els.oneZone) els.oneZone.classList.remove('on');
      if (els.rail) els.rail.hidden = true;
      if (els.spBtn) delete els.spBtn.dataset.dim;
      this.swipeShow();
    },

    swipeShow() {
      const els = this.els, type = SWIPE[this.sw.idx];
      if (els.oneZone) els.oneZone.dataset.shot = this.sw.id === null ? '' : type;
      if (els.oneName) els.oneName.textContent = this.sw.id === null ? '샷' : (MG.SHOTS[type] ? MG.SHOTS[type].name.replace('드롭샷', '드롭') : type);
      if (els.rail) for (const c of els.rail.children) c.classList.toggle('on', c.dataset.shot === type);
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
      if (KEY_SPECIAL[e.code]) {
        e.preventDefault();
        if (down && !e.repeat) this.special();
        return;
      }
      if (!mv && !shot) return;
      e.preventDefault();
      if (down && e.repeat) return;
      if (down === !!this.keyHeld[e.code]) return;
      this.keyHeld[e.code] = down;
      if (mv) this.keys[mv] += down ? 1 : -1;
      if (shot) { if (down) { this.lastShot = 'key'; this.shotDown(shot); } else this.shotUp(shot); }
    },

    // sw: 밀어서 치기에서 온 입력, chg: 누른 채 샷 종류만 바꾼 것, quiet: 경기에 알리지 않고 뗀다
    shotDown(type, sw, chg) {
      const n = (this.shotCount[type] || 0) + 1;
      this.shotCount[type] = n;
      if (n === 1) {
        this.state.held[type] = true;
        if (this.active) this.state.edges.push(sw ? { type, down: true, sw: true, chg: !!chg } : { type, down: true });
      }
    },

    shotUp(type, sw, quiet) {
      const n = Math.max(0, (this.shotCount[type] || 0) - 1);
      this.shotCount[type] = n;
      if (n === 0 && this.state.held[type]) {
        this.state.held[type] = false;
        if (this.active && !quiet) this.state.edges.push(sw ? { type, down: false, sw: true } : { type, down: false });
      }
    },

    releaseAll() {
      this.swipeEnd();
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

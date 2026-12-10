/* 비디오 판독: 라인 근처에 아슬아슬하게 떨어진 공을, 위에서 내려다본 화면으로 다가가며 다시 보여 준다.
   선과 공 자국은 판정과 똑같은 치수로 그린다(자국이 선에 닿으면 인). */
(function (root) {
  'use strict';
  const MG = root.MG;
  const C = MG.C;
  const INK = MG.INK;
  const PI = Math.PI;
  const $ = id => document.getElementById(id);
  const c01 = u => Math.max(0, Math.min(1, u));
  const ease = u => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
  const IN_COL = '#7CFF9B', OUT_COL = '#FF6B8B';

  const Hawk = {
    on: false, hk: null, m: null, t0: 0, raf: 0, timers: [], shown: false,

    /* hk: 경기에서 넘어온 자국 { x, y, dx, dy, nx, ny, in, mm }, o: { sub(결과 아래에 적을 말), cls } */
    show(hk, match, o) {
      this.hide();
      const box = $('hawk');
      if (!box) return;
      this.cv = $('hawk-cv'); this.ctx = this.cv.getContext('2d');
      this.on = true; this.hk = hk; this.m = match; this.o = o || {};
      this.shown = false;
      this.t0 = performance.now();
      box.className = '';
      box.hidden = false;
      $('hawk-wait').hidden = false;
      $('hawk-result').hidden = true;
      const T = C.HAWK_T * 1000;
      this.timers.push(setTimeout(() => this.reveal(), T));
      this.timers.push(setTimeout(() => this.hide(), T + 1150));
      const loop = now => {
        if (!this.on) return;
        this.draw((now - this.t0) / 1000);
        this.raf = requestAnimationFrame(loop);
      };
      this.raf = requestAnimationFrame(loop);
      this.draw(0);
    },

    reveal() {
      if (!this.on || this.shown) return;
      this.shown = true;
      const k = this.hk;
      $('hawk').className = (k.in ? 'in' : 'out') + (this.o.cls ? ' ' + this.o.cls : '');
      $('hawk-call').textContent = k.in ? 'IN' : 'OUT';
      $('hawk-mm').textContent = k.in ? `라인에 ${k.mm}mm 걸쳤어요` : `라인에서 ${k.mm}mm 벗어났어요`;
      $('hawk-sub').textContent = this.o.sub || '';
      $('hawk-wait').hidden = true;
      $('hawk-result').hidden = false;
    },

    hide() {
      this.timers.forEach(clearTimeout); this.timers.length = 0;
      cancelAnimationFrame(this.raf);
      this.on = false;
      const box = $('hawk');
      if (box) box.hidden = true;
    },

    draw(t) {
      const cv = this.cv, ctx = this.ctx;
      const W = cv.clientWidth, H = cv.clientHeight;
      if (!W || !H) return;
      const dpr = Math.min(root.devicePixelRatio || 1, 2);
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const k = this.hk, m = this.m, surf = m.surf, hw = m.halfW;
      const r = C.MARK_R, g = k.mm / 1000;
      const col = k.in ? IN_COL : OUT_COL;
      // 자국 중심에서 선의 바깥 가장자리까지(경계의 바깥 방향 n 으로 잰 거리): 아웃이면 자국보다 안쪽에 있다
      const a = k.in ? g - r : -g - r;

      // 공은 자국에서 날아온 쪽으로 back 만큼 떨어진 곳에 있다가, land 에 바닥에 닿는다
      const land = 0.86;
      const u = c01((t - 0.1) / (land - 0.1));
      const back = 5.6 * (1 - u);
      // 카메라: 날아오는 공을 따라가며 다가가고, 공이 떨어지면 자국과 선 사이를 가운데에 둔다
      const z = ease(c01((t - 0.04) / 1.02));
      const w0 = 7, w1 = 0.6;
      const s = W / (w0 * Math.pow(w1 / w0, z));
      const kf = ease(c01((t - 0.4) / 0.6));
      const fx = k.x - k.dx * back * (1 - kf) + k.nx * a * 0.5 * kf;
      const fy = k.y - k.dy * back * (1 - kf) + k.ny * a * 0.5 * kf;
      const X = x => W / 2 + (x - fx) * s, Y = y => H / 2 - (y - fy) * s;
      const rect = (x0, y0, x1, y1, fill) => { ctx.fillStyle = fill; ctx.fillRect(X(x0), Y(y1), (x1 - x0) * s, (y1 - y0) * s); };

      // 바닥과 선
      ctx.fillStyle = surf.out; ctx.fillRect(0, 0, W, H);
      rect(-hw, -C.HALF_L, hw, C.HALF_L, surf.court);
      if (surf.key === 'hard') rect(-C.HALF_W, -C.SERVICE, C.HALF_W, C.SERVICE, surf.court2);
      if (k.bx) {
        // 서브: 넣어야 하는 서비스 박스를 밝게 칠해 어느 쪽이 안인지 보여 준다
        const sy = k.y < 0 ? -1 : 1;
        ctx.globalAlpha = 0.26;
        rect(Math.min(0, k.bx * C.HALF_W), Math.min(0, sy * C.SERVICE), Math.max(0, k.bx * C.HALF_W), Math.max(0, sy * C.SERVICE), '#FFFFFF');
        ctx.globalAlpha = 1;
      }
      const L = MG.courtLines(hw);
      for (let i = 0; i < L.length; i++) rect(L[i][0], L[i][1], L[i][2], L[i][3], '#FFFFFF');
      // 네트
      const nw = surf.netHalfW || C.NET_HALF_W;
      ctx.strokeStyle = INK; ctx.lineWidth = Math.max(3, 0.09 * s); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(X(-nw), Y(0)); ctx.lineTo(X(nw), Y(0)); ctx.stroke();

      const mx = X(k.x), my = Y(k.y), mr = r * s;
      // 자국
      if (t >= land) {
        const u = c01((t - land) / 0.32);
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = '#2B1E3A';
        ctx.beginPath(); ctx.arc(mx, my, mr, 0, PI * 2); ctx.fill();
        if (u < 1) {
          ctx.globalAlpha = 1 - u;
          ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(mx, my, mr * (1 + u * 1.6), 0, PI * 2); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      // 선과 자국 사이를 재는 눈금
      if (t >= 1.02) {
        const q = c01((t - 1.02) / 0.28);
        const p0x = k.x - k.nx * r, p0y = k.y - k.ny * r;                 // 자국의 안쪽 끝
        const p1x = p0x + k.nx * (a + r) * q, p1y = p0y + k.ny * (a + r) * q; // 선의 바깥 가장자리
        const tx = -k.ny, ty = k.nx;                                       // 선과 나란한 방향
        const tick = Math.max(9, mr * 0.75) / s;
        ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.lineCap = 'round';
        for (let pass = 0; pass < 2; pass++) {
          ctx.beginPath();
          ctx.moveTo(X(p0x), Y(p0y)); ctx.lineTo(X(p1x), Y(p1y));
          ctx.moveTo(X(p0x - tx * tick), Y(p0y - ty * tick)); ctx.lineTo(X(p0x + tx * tick), Y(p0y + ty * tick));
          ctx.moveTo(X(p1x - tx * tick), Y(p1y - ty * tick)); ctx.lineTo(X(p1x + tx * tick), Y(p1y + ty * tick));
          ctx.stroke();
          ctx.strokeStyle = col; ctx.lineWidth = 3.5;
        }
        if (q >= 1) {
          // 치수 글자: 눈금 옆, 화면 안쪽으로
          const cx = X((p0x + p1x) / 2), cy = Y((p0y + p1y) / 2);
          const off = Math.max(34, mr * 1.5 + 26);
          let lx = cx + tx * off, ly = cy - ty * off;
          if (lx < 44 || lx > W - 44 || ly < 16 || ly > H - 16) { lx = cx - tx * off; ly = cy + ty * off; }
          ctx.font = '17px "Jua", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.lineJoin = 'round';
          ctx.strokeText(`${k.mm}mm`, lx, ly);
          ctx.fillStyle = '#FFFFFF'; ctx.fillText(`${k.mm}mm`, lx, ly);
        }
      }

      // 결과가 나오면 자국 둘레가 판정 색으로 빛난다
      if (this.shown) {
        const pulse = 0.5 + 0.5 * Math.sin(t * 9);
        ctx.strokeStyle = col; ctx.lineWidth = 4 + pulse * 2;
        ctx.globalAlpha = 0.9;
        ctx.beginPath(); ctx.arc(mx, my, mr + 5 + pulse * 3, 0, PI * 2); ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // 날아오는 공: 높이 떠 있을수록 크게 보이고, 바닥에 닿은 뒤에는 튀어 올라 화면 밖으로 나간다
      if (t < land + 0.3) {
        const v = t < land ? 0 : (t - land) / 0.3;
        const off = t < land ? back : -0.9 * v;
        const h = t < land ? (1 - u) : v * 0.8;
        const bx = X(k.x - k.dx * off), by = Y(k.y - k.dy * off);
        const br = Math.max(4.5, 0.034 * s) * (1 + 1.5 * h);
        if (t < land) {
          // 지나온 길
          const tl = 1.8 * s;
          const gx = bx - k.dx * tl, gy = by + k.dy * tl;
          const gr = ctx.createLinearGradient(bx, by, gx, gy);
          gr.addColorStop(0, 'rgba(230,255,77,0.85)'); gr.addColorStop(1, 'rgba(230,255,77,0)');
          ctx.strokeStyle = gr; ctx.lineWidth = Math.max(3, br * 0.9); ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(gx, gy); ctx.stroke();
        }
        ctx.globalAlpha = t < land ? 1 : 1 - v;
        ctx.fillStyle = '#E6FF4D'; ctx.strokeStyle = INK; ctx.lineWidth = Math.max(2, br * 0.2);
        ctx.beginPath(); ctx.arc(bx, by, br, 0, PI * 2); ctx.fill(); ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // 카메라 화면 느낌의 모서리 표시
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3; ctx.lineCap = 'square';
      const e = 16, p = 9;
      ctx.beginPath();
      ctx.moveTo(p, p + e); ctx.lineTo(p, p); ctx.lineTo(p + e, p);
      ctx.moveTo(W - p - e, p); ctx.lineTo(W - p, p); ctx.lineTo(W - p, p + e);
      ctx.moveTo(W - p, H - p - e); ctx.lineTo(W - p, H - p); ctx.lineTo(W - p - e, H - p);
      ctx.moveTo(p + e, H - p); ctx.lineTo(p, H - p); ctx.lineTo(p, H - p - e);
      ctx.stroke();
    },
  };

  MG.Hawk = Hawk;
})(window);

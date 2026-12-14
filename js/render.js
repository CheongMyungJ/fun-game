/* 뒤에서 내려다보는 유사 3D 화면: 경기장, 코트, 네트, 선수, 공, 효과 */
(function (root) {
  'use strict';
  const MG = root.MG;
  const C = MG.C;
  const INK = MG.INK;
  const PI = Math.PI;
  const CROWD_COLORS = ['#FFD9E3', '#FFE9A8', '#BFE8FF', '#C9F2D0', '#E3D2FF', '#FFFFFF', '#FFC7A6'];
  const WALL_H = 1.3;

  function rnd(seed) {
    let s = seed;
    return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  }

  class Renderer {
    constructor(canvas) {
      this.cv = canvas;
      this.ctx = canvas.getContext('2d');
      this.W = 0; this.H = 0; this.dpr = 1;
      this.cam = { x: 0, y: -30, z: 12, cos: 1, sin: 0, f: 500, cx: 0, cy: 0 };
      this.t = 0;
      this.trail = [];
      this.deco = []; this.decoK = 0; this.decoAt = null; this.decoFade = 0; // 꾸미기의 공 효과가 지나간 자리(trail.js 가 그린다)
      this.parts = [];
      this.labels = [];              // 선수 머리 위에 잠깐 뜨는 글자(타이밍 판정)
      this.staA = [0, 0, 0, 0];      // 체력 막대가 보이는 정도
      this.punch = 0;                // 잘 맞은 타구에 화면이 살짝 다가왔다 돌아온다
      this.buzz = 0;                 // 랠리가 길어질수록 술렁이는 관중
      this.tense = 0;                // 큰 포인트의 긴장(가장자리가 어두워진다)
      this.fdt = 0;
      this.cheer = 0;
      this.netShake = 0;
      this.shake = 0;
      this.zoom = 0;                 // 느린 화면에서 공이 떨어질 곳으로 다가가는 정도(0~1)
      this.focus = { x: 0, y: 0 };
      this.flash = 0;
      this.calm = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); // 움직임 줄이기 설정
      this.botPad = 24;
      this.topPad = 86;
      this.landing = null; this.landingId = -1;
      this.courtHW = C.HALF_W; // 지금 그리는 코트의 반폭(복식이면 더 넓다)
      this.crowd = this.makeCrowd();
      this.resize();
    }

    makeCrowd() {
      const r = rnd(20241);
      const list = [];
      // 뒤쪽 관중석
      for (let k = 0; k < 9; k++) {
        for (let x = -17; x <= 17; x += 0.95) {
          if (r() < 0.12) continue;
          list.push({ x: x + (r() - 0.5) * 0.3, y: C.BOUND_Y + 0.9 + k * 1.15, z: WALL_H + 0.45 + k * 0.85, c: Math.floor(r() * CROWD_COLORS.length), ph: r() * 6.28 });
        }
      }
      // 양옆 관중석
      for (let side = -1; side <= 1; side += 2) {
        for (let k = 0; k < 6; k++) {
          for (let y = -12; y <= C.BOUND_Y; y += 1.05) {
            if (r() < 0.15) continue;
            list.push({ x: side * (C.BOUND_X + 0.9 + k * 1.15), y: y + (r() - 0.5) * 0.3, z: WALL_H + 0.45 + k * 0.85, c: Math.floor(r() * CROWD_COLORS.length), ph: r() * 6.28 });
          }
        }
      }
      list.sort((a, b) => b.y - a.y);
      return list;
    }

    resize() {
      const cv = this.cv;
      const W = cv.clientWidth || 800, H = cv.clientHeight || 600;
      const dpr = Math.min(root.devicePixelRatio || 1, 2);
      if (W === this.W && H === this.H && dpr === this.dpr) return;
      this.W = W; this.H = H; this.dpr = dpr;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      this.fitCamera();
    }

    setPads(top, bot) {
      if (top === this.topPad && bot === this.botPad) return;
      this.topPad = top; this.botPad = bot;
      this.fitCamera();
    }

    // 화면 비율에 맞춰 카메라 높이(앙각)와 배율을 고른다: 가로 화면은 낮게, 세로 화면은 높게.
    fitCamera() {
      const W = this.W, H = this.H;
      const R = 40, ly = -0.5;
      const cands = [];
      for (let deg = 23; deg <= 58; deg += 1) {
        const e = deg * PI / 180;
        const cos = Math.cos(e), sin = Math.sin(e);
        const cy = ly - R * cos, cz = R * sin;
        const pr = (x, y, z) => {
          const dy = y - cy, dz = z - cz;
          const zc = dy * cos - dz * sin, yc = dy * sin + dz * cos;
          return { x: x / zc, y: -yc / zc };
        };
        const n = pr(this.courtHW + 2.3, -(C.HALF_L + 1.5), 0);
        const bot = pr(0, -(C.HALF_L + 4.7), 0);
        const top = pr(0, C.BOUND_Y, WALL_H + 1.4);
        const fh = (W * 0.5 * 0.985) / n.x;
        const fv = (H - this.topPad - this.botPad) / (bot.y - top.y);
        cands.push({ f: Math.min(fh, fv), cos, sin, cy, cz, botY: bot.y });
      }
      // 배율이 거의 최대인 후보 중 가장 높은 각도: 건너편 코트가 덜 납작해 보인다
      let fmax = 0;
      for (const c of cands) fmax = Math.max(fmax, c.f);
      let best = cands[0];
      for (const c of cands) if (c.f >= fmax * 0.97) best = c;
      const cam = this.cam;
      cam.f = best.f; cam.cos = best.cos; cam.sin = best.sin;
      cam.y = best.cy; cam.z = best.cz;
      cam.cx = W / 2;
      cam.cy = (H - this.botPad) - best.f * best.botY;
    }

    P(x, y, z) {
      const c = this.cam;
      const dx = x - c.x, dy = y - c.y, dz = z - c.z;
      const zc = dy * c.cos - dz * c.sin;
      const yc = dy * c.sin + dz * c.cos;
      const s = c.f / zc;
      return { x: c.cx + dx * s, y: c.cy - yc * s, s };
    }

    quad(pts, fill) {
      const ctx = this.ctx;
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const p = this.P(pts[i][0], pts[i][1], pts[i][2]);
        if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
      }
      ctx.closePath();
      ctx.fillStyle = fill; ctx.fill();
    }

    groundRect(x0, y0, x1, y1, fill) {
      this.quad([[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]], fill);
    }

    // ───────── 효과 ─────────
    addRing(x, y, color, size) {
      this.parts.push({ k: 'ring', x, y, t: 0, life: 0.45, color, size: size || 0.6 });
    }

    addBurst(x, y, z, color, n, speed) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * PI * 2, v = (0.4 + Math.random() * 0.6) * (speed || 3);
        this.parts.push({ k: 'dot', x, y, z, vx: Math.cos(a) * v, vy: (Math.random() - 0.5) * v, vz: Math.sin(a) * v * 0.8 + 1, t: 0, life: 0.35 + Math.random() * 0.2, color, size: 0.07 + Math.random() * 0.06 });
      }
    }

    addStar(x, y, z, color, size) {
      this.parts.push({ k: 'star', x, y, z, t: 0, life: 0.26, color, size: size || 0.5 });
    }

    addLabel(p, text, color, size) {
      for (let i = this.labels.length - 1; i >= 0; i--) if (this.labels[i].p === p) this.labels.splice(i, 1);
      this.labels.push({ p, text, color, size: size || 1, t: 0, life: 0.75 });
    }

    onEvent(e, match) {
      const surf = match.surf;
      switch (e.type) {
        case 'bounce':
          if (e.n <= 2) {
            this.addRing(e.x, e.y, '#FFFFFF', 0.55);
            const col = surf.key === 'clay' ? '#FFD2A8' : surf.key === 'grass' ? '#C9F5B0' : '#FFFFFF';
            this.addBurst(e.x, e.y, 0.05, col, surf.key === 'clay' ? 7 : 4, 1.6);
          }
          if (e.n === 1) {
            // 라인을 스친 공은 하얀 가루가 튄다
            if (MG.onLine(e.x, e.y, match.halfW)) { this.addBurst(e.x, e.y, 0.05, '#FFFFFF', 9, 2.4); this.addRing(e.x, e.y, '#FFFFFF', 0.8); }
            // 받을 수 없는 위너가 코트에 꽂히는 순간
            const c = match.clean;
            if (c && match.state === 'rally' && Math.abs(match.time - c.t) < 0.1) {
              const hot = (MG.SHOTS[e.shot] || MG.SHOTS.flat).color;
              this.addRing(e.x, e.y, '#FFE45C', 1.5);
              this.addRing(e.x, e.y, hot, 1.0);
              this.addStar(e.x, e.y, 0.1, '#FFE45C', 0.75);
              this.addBurst(e.x, e.y, 0.05, '#FFE45C', 12, 3.4);
              this.flash = 1; this.shake = Math.max(this.shake, 0.1);
            }
          }
          break;
        case 'hit': {
          const sp = e.sp ? MG.SPECIALS[e.sp] : null;
          const col = sp ? sp.color : (MG.SHOTS[e.shot] || MG.SHOTS.flat).color;
          // 타이밍 판정: 퍼펙트는 누구의 것이든 금빛으로 터지고, 글자는 이 기기에서 치는 사람에게만 보인다
          const hp = match.players[e.p];
          if (!e.serve && hp) {
            const mine = hp.ctrl === 'human';
            if (e.tq === 1) {
              this.addStar(e.x, e.y, e.z, '#FFE45C', 0.95);
              this.addRing(hp.x, hp.y, '#FFE45C', 1.25);
              this.addBurst(e.x, e.y, e.z, '#FFF6B0', 9, 4.5);
              this.punch = 1;
              if (mine) this.addLabel(hp, e.run >= 2 ? '퍼펙트 ×' + e.run : '퍼펙트!', '#FFE45C', 1.25);
            } else if (mine) {
              if (e.tq === 2) this.addLabel(hp, '빠름', '#9FE8FF', 1);
              else if (e.tq === 3) this.addLabel(hp, '늦음', '#FF9DB4', 1);
              else this.addLabel(hp, '좋아요', '#FFFFFF', 0.8);
            }
            if (e.smash) this.punch = 1;
          }
          if (sp) {
            // 필살기가 실린 타구: 큰 별과 불꽃, 발밑의 고리
            this.addStar(e.x, e.y, e.z, '#FFFFFF', 1.25);
            this.addStar(e.x, e.y, e.z, col, 0.85);
            this.addBurst(e.x, e.y, e.z, col, 16, 5.5);
            this.addRing(e.x, e.y, col, 1.3);
            this.shake = Math.max(this.shake, 0.22);
            break;
          }
          this.addStar(e.x, e.y, e.z, e.smash ? '#FFFFFF' : col, e.smash ? 0.9 : 0.45 + 0.35 * e.charge);
          this.addBurst(e.x, e.y, e.z, col, e.smash ? 10 : 5, e.smash ? 5 : 3);
          if (e.smash || (e.serve && e.q > 0.85)) this.shake = 0.18;
          break;
        }
        case 'special': {
          // 필살기를 쓰는 순간: 선수 둘레에 고리와 불꽃
          const p = match.players[e.p], sp = MG.SPECIALS[e.id];
          if (!p || !sp) break;
          this.addRing(p.x, p.y, sp.color, 1.6);
          this.addRing(p.x, p.y, '#FFFFFF', 1.0);
          this.addBurst(p.x, p.y, 1.0, sp.color, 14, 4);
          this.addStar(p.x, p.y, 1.5, sp.color, 0.7);
          break;
        }
        case 'net': case 'cord': this.netShake = 1; break;
        case 'point': this.cheer = 1; break;
      }
    }

    // ───────── 그리기 ─────────
    draw(match, dt, view) {
      const ctx = this.ctx;
      this.resize();
      this.t += dt;
      const W = this.W, H = this.H;
      const cam = this.cam;
      if (match.halfW !== this.courtHW) { this.courtHW = match.halfW; this.fitCamera(); }
      // 카메라는 주인공을 따라 좌우로 조금 움직인다(관전 중에는 공을 따라간다)
      const tx = view.spectate ? MG.clamp(match.ball.x * 0.25, -2.2, 2.2) : MG.clamp(match.players[0].x * 0.45, -3.4, 3.4);
      cam.x += (tx - cam.x) * Math.min(1, dt * (view.spectate ? 2.5 : 5));
      this.cheer = Math.max(0, this.cheer - dt * 0.45);
      this.netShake = Math.max(0, this.netShake - dt * 3);
      this.shake = Math.max(0, this.shake - dt);
      this.flash = Math.max(0, this.flash - dt * 3.5);
      this.punch = Math.max(0, this.punch - dt * 7);
      const live = match.state === 'rally' || match.state === 'serve' || match.state === 'toss';
      this.buzz += ((match.state === 'rally' ? MG.clamp((match.rally - 4) / 10, 0, 1) : 0) - this.buzz) * Math.min(1, dt * 3);
      this.tense += ((live ? view.tense || 0 : 0) - this.tense) * Math.min(1, dt * 3);
      // 느린 화면: 효과도 경기 시간에 맞춰 느려지고, 화면은 공이 떨어질 곳으로 조금 다가간다
      const slow = match.slowAmt();
      const fdt = dt * match.timeScale();
      this.slow = slow; this.fdt = fdt;
      if (match.clean) { this.focus.x = match.clean.x; this.focus.y = match.clean.y; }
      this.zoom += ((this.calm ? 0 : slow) - this.zoom) * Math.min(1, dt * 9);
      if (this.zoom < 0.002) this.zoom = 0;
      if (this.calm) this.flash = 0;

      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      if (this.shake > 0) ctx.translate((Math.random() - 0.5) * this.shake * 40, (Math.random() - 0.5) * this.shake * 40);
      if (this.punch > 0 && !this.calm) {
        const s = 1 + 0.02 * this.punch;
        ctx.translate(W / 2, H * 0.58); ctx.scale(s, s); ctx.translate(-W / 2, -H * 0.58);
      }
      let fx = W / 2, fy = H / 2;
      if (this.zoom > 0) {
        const f = this.P(this.focus.x, this.focus.y, 0.4);
        fx = MG.clamp(f.x, W * 0.12, W * 0.88); fy = MG.clamp(f.y, H * 0.18, H * 0.86);
        const sc = 1 + (this.focus.y > 0 ? 0.5 : 0.24) * this.zoom; // 건너편에 떨어지는 공은 멀어서 더 다가간다
        ctx.translate(fx, fy); ctx.scale(sc, sc); ctx.translate(-fx, -fy);
      }

      this.drawBackdrop(match);
      this.drawCourt(match, view);
      this.drawDecals(match, view, fdt);
      this.drawEntities(match, view, fdt);

      // 안개: 화면 전체에 옅은 막을 씌운다
      if (match.surf.veil) {
        ctx.save();
        ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        ctx.globalAlpha = match.surf.veil[1]; ctx.fillStyle = match.surf.veil[0];
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }

      if (this.tense > 0.01 && this.zoom <= 0) {
        // 세트·매치 포인트: 가장자리를 살짝 눌러 숨죽인 분위기를 만든다
        ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        const R = Math.hypot(W, H) / 2;
        const g = ctx.createRadialGradient(W / 2, H / 2, R * 0.45, W / 2, H / 2, R);
        g.addColorStop(0, 'rgba(43,30,58,0)'); g.addColorStop(1, `rgba(43,30,58,${(0.34 * this.tense).toFixed(3)})`);
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      }
      if (this.zoom > 0 || this.flash > 0) {
        ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        if (this.zoom > 0) {
          // 가장자리를 어둡게 눌러 공이 떨어지는 곳으로 눈이 가게 한다
          const R = Math.max(Math.hypot(fx, fy), Math.hypot(W - fx, fy), Math.hypot(fx, H - fy), Math.hypot(W - fx, H - fy));
          const g = ctx.createRadialGradient(fx, fy, R * 0.22, fx, fy, R);
          g.addColorStop(0, 'rgba(43,30,58,0)'); g.addColorStop(1, `rgba(43,30,58,${(0.62 * this.zoom).toFixed(3)})`);
          ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        }
        if (this.flash > 0) {
          ctx.globalAlpha = this.flash * 0.3; ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
        }
      }
    }

    drawBackdrop(match) {
      const ctx = this.ctx, W = this.W, H = this.H, surf = match.surf;
      // 하늘
      const g = ctx.createLinearGradient(0, 0, 0, H * 0.5);
      const sky = surf.sky; // 스토리의 실내·야간 코트는 하늘색이 다르다
      g.addColorStop(0, sky ? sky[0] : '#7CCBFF'); g.addColorStop(1, sky ? sky[1] : '#D8F2FF');
      ctx.fillStyle = g; ctx.fillRect(-40, -40, W + 80, H + 80);
      // 구름
      ctx.fillStyle = sky ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.85)';
      for (let i = 0; i < 4; i++) {
        const cx = ((i * 0.31 + this.t * 0.004 * (1 + i * 0.3)) % 1.3 - 0.15) * W;
        const cy = 18 + (i * 37) % 60;
        const r = 16 + (i % 3) * 7;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, PI * 2); ctx.arc(cx + r * 1.1, cy + 4, r * 0.8, 0, PI * 2); ctx.arc(cx - r * 1.1, cy + 5, r * 0.7, 0, PI * 2);
        ctx.fill();
      }

      const BX = C.BOUND_X, BY = C.BOUND_Y;
      // 뒤쪽 관중석
      this.quad([[-BX - 12, BY, WALL_H], [BX + 12, BY, WALL_H], [BX + 12, BY + 11.5, WALL_H + 8.6], [-BX - 12, BY + 11.5, WALL_H + 8.6]], '#8E7BD6');
      // 양옆 관중석
      for (let s = -1; s <= 1; s += 2) {
        this.quad([[s * BX, -BY - 16, WALL_H], [s * BX, BY, WALL_H], [s * (BX + 8), BY, WALL_H + 5.9], [s * (BX + 8), -BY - 16, WALL_H + 5.9]], s < 0 ? '#9A88DE' : '#9684DA');
      }
      // 관중
      const cheer = this.cheer, buzz = this.buzz;
      const groups = [];
      for (let i = 0; i < CROWD_COLORS.length; i++) groups.push([]);
      for (let i = 0; i < this.crowd.length; i++) groups[this.crowd[i].c].push(this.crowd[i]);
      for (let gi = 0; gi < groups.length; gi++) {
        ctx.fillStyle = CROWD_COLORS[gi];
        ctx.beginPath();
        const arr = groups[gi];
        for (let i = 0; i < arr.length; i++) {
          const c = arr[i];
          const hop = cheer > 0 ? Math.abs(Math.sin(this.t * 9 + c.ph)) * 0.32 * cheer : Math.sin(this.t * (1.5 + 4.5 * buzz) + c.ph) * (0.025 + 0.07 * buzz);
          const p = this.P(c.x, c.y, c.z + hop);
          if (p.x < -20 || p.x > W + 20 || p.y < -20 || p.s <= 0) continue;
          const r = 0.3 * p.s;
          ctx.moveTo(p.x + r, p.y);
          ctx.arc(p.x, p.y, r, 0, PI * 2);
          ctx.rect(p.x - r * 0.95, p.y + r * 0.6, r * 1.9, r * 1.1);
        }
        ctx.fill();
      }

      // 바닥
      ctx.fillStyle = surf.out2;
      const hz = this.P(0, BY, 0);
      ctx.fillRect(-40, hz.y, W + 80, H - hz.y + 40);
      this.quad([[-BX, -BY - 16, 0], [BX, -BY - 16, 0], [BX, BY, 0], [-BX, BY, 0]], surf.out);

      // 담장
      this.quad([[-BX, BY, 0], [BX, BY, 0], [BX, BY, WALL_H], [-BX, BY, WALL_H]], surf.wall);
      for (let s = -1; s <= 1; s += 2) {
        this.quad([[s * BX, -BY - 16, 0], [s * BX, BY, 0], [s * BX, BY, WALL_H], [s * BX, -BY - 16, WALL_H]], surf.wall);
      }
      // 담장 윗선
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = Math.max(1.5, 0.09 * hz.s);
      ctx.beginPath();
      let a = this.P(-BX, -BY - 16, WALL_H), b = this.P(-BX, BY, WALL_H), c = this.P(BX, BY, WALL_H), d = this.P(BX, -BY - 16, WALL_H);
      ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
      ctx.stroke();
      // 뒷담장 글자
      const tp = this.P(0, BY, WALL_H * 0.5);
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.font = `${Math.max(8, WALL_H * 0.6 * tp.s)}px "Bagel Fat One", "Jua", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (let i = -1; i <= 1; i++) {
        const q = this.P(i * 6.2, BY, WALL_H * 0.48);
        ctx.fillText(i === 0 ? '몽글 오픈' : 'MONGGLE', q.x, q.y);
      }
    }

    drawCourt(match) {
      const ctx = this.ctx, surf = match.surf;
      const HL = C.HALF_L, SV = C.SERVICE;
      const SW = C.HALF_W;          // 단식 사이드라인(서비스 박스의 바깥 선)
      const HW = match.halfW;       // 이 경기의 바깥 사이드라인
      if (surf.key === 'hard') this.groundRect(-HW - 1.6, -HL - 2.6, HW + 1.6, HL + 2.6, surf.out2);
      this.groundRect(-HW, -HL, HW, HL, surf.court);
      if (surf.key === 'grass') {
        const n = 12, h = (HL * 2) / n;
        for (let i = 0; i < n; i += 2) this.groundRect(-HW, -HL + i * h, HW, -HL + (i + 1) * h, surf.court2);
        ctx.globalAlpha = 0.22;
        this.groundRect(-1.6, -HL - 0.9, 1.6, -HL + 0.5, '#C9B37A');
        this.groundRect(-1.6, HL - 0.5, 1.6, HL + 0.9, '#C9B37A');
        ctx.globalAlpha = 1;
      } else if (surf.key === 'clay') {
        const n = 16, h = (HL * 2) / n;
        for (let i = 0; i < n; i += 2) this.groundRect(-HW, -HL + i * h, HW, -HL + (i + 0.5) * h, surf.court2);
      } else {
        this.groundRect(-SW, -SV, SW, SV, surf.court2);
      }
      // 라인
      const L = '#FFFFFF';
      const w = 0.035, wb = 0.06;
      ctx.globalAlpha = 0.96;
      this.groundRect(-HW - w, -HL - wb, HW + w, -HL + wb, L);
      this.groundRect(-HW - w, HL - wb, HW + w, HL + wb, L);
      this.groundRect(-HW - w, -HL, -HW + w, HL, L);
      this.groundRect(HW - w, -HL, HW + w, HL, L);
      if (HW > SW) {
        // 복식 코트: 안쪽에 단식 사이드라인이 하나 더 있다
        this.groundRect(-SW - w, -HL, -SW + w, HL, L);
        this.groundRect(SW - w, -HL, SW + w, HL, L);
      }
      this.groundRect(-SW, -SV - w, SW, -SV + w, L);
      this.groundRect(-SW, SV - w, SW, SV + w, L);
      this.groundRect(-w, -SV, w, SV, L);
      this.groundRect(-w, -HL, w, -HL + 0.3, L);
      this.groundRect(-w, HL - 0.3, w, HL, L);
      ctx.globalAlpha = 1;
    }

    groundEllipse(x, y, r, fill, stroke, lw, a0, a1) {
      const ctx = this.ctx;
      const p = this.P(x, y, 0);
      const q = this.P(x, y + r, 0);
      const rx = r * p.s, ry = Math.max(1, Math.abs(p.y - q.y));
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx, ry, 0, a0 == null ? 0 : a0, a1 == null ? PI * 2 : a1);
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 2; ctx.stroke(); }
      return p;
    }

    drawDecals(match, view, dt) {
      const ctx = this.ctx;
      const b = match.ball;
      const me = match.players[0];
      const st = match.state;

      // 서브 넣을 박스 표시
      if ((st === 'serve' || st === 'toss') && view.showAim && match.srv === 0) {
        const bs = match.serveBoxSign(me);
        ctx.globalAlpha = 0.16 + Math.sin(this.t * 5) * 0.05;
        this.groundRect(Math.min(0, bs * C.HALF_W), 0, Math.max(0, bs * C.HALF_W), C.SERVICE, '#FFF27A');
        ctx.globalAlpha = 1;
        const tg = match.serveTargetFor(me, 'flat', me.aim);
        this.drawAim(tg.x, tg.y, '#FFFFFF');
      }

      // 연습장의 과녁(이번에 노릴 것만 밝게)
      if (match.drill) {
        const d = match.drill;
        for (let i = 0; i < d.targets.length; i++) {
          const t = d.targets[i], on = d.active < 0 || d.active === i;
          if (!on) continue;
          const hit = match.time - t.hitT < 0.5;
          const k = 1 + Math.sin(this.t * 5 + i) * 0.04;
          ctx.globalAlpha = 0.92;
          this.groundEllipse(t.x, t.y, t.r * k, hit ? '#FFE45C' : '#FF6B8B', '#FFFFFF', 3);
          this.groundEllipse(t.x, t.y, t.r * 0.7 * k, '#FFFFFF', null);
          this.groundEllipse(t.x, t.y, t.r * 0.42 * k, hit ? '#FFC93C' : '#FF6B8B', null);
          ctx.globalAlpha = 1;
        }
      }

      // 상대 공이 떨어질 자리
      if (st === 'rally' && view.showLanding && b.lastTeam === 1 && b.bounces === 0 && b.fx !== 'ghost') {
        if (this.landingId !== b.hitId) { this.landingId = b.hitId; this.landing = MG.predictBounce(b, match.surf); }
        const l = this.landing;
        if (l && l.y < 0.5) {
          const pulse = 0.5 + Math.sin(this.t * 12) * 0.08;
          ctx.globalAlpha = 0.9;
          this.groundEllipse(l.x, l.y, pulse, 'rgba(255,255,255,0.25)', '#FFFFFF', 2.5);
          ctx.globalAlpha = 1;
        }
      }

      // 내가 겨냥한 곳
      if (st === 'rally' && view.showAim && (me.charging || me.buffer > 0) && me.shotType) {
        const tg = match.targetFor(me, me.shotType, me.aim);
        const col = MG.SHOTS[me.shotType].color;
        // 조준 모드에서는 선수에서 목표까지 점선으로 이어 방향 입력이 조준임을 보여 준다
        if (me.aiming) this.drawAimLine(me.x, me.y, tg.x, tg.y, col);
        // 원의 크기가 곧 정확도: 무리한 샷일수록 공이 흩어지는 만큼 커진다
        const want = match.aimSpread(me);
        this.aimR = this.aimR ? this.aimR + (want - this.aimR) * Math.min(1, dt * 9) : want;
        this.drawAim(tg.x, tg.y, col, this.aimR);
      } else {
        this.aimR = 0;
      }

      // 바닥 효과(링)
      for (let i = this.parts.length - 1; i >= 0; i--) {
        const p = this.parts[i];
        if (p.k !== 'ring') continue;
        p.t += dt;
        if (p.t >= p.life) { this.parts.splice(i, 1); continue; }
        const u = p.t / p.life;
        ctx.globalAlpha = 1 - u;
        this.groundEllipse(p.x, p.y, p.size * (0.3 + u), null, p.color, 2.5);
        ctx.globalAlpha = 1;
      }
    }

    drawAimLine(x0, y0, x1, y1, color) {
      const ctx = this.ctx;
      const a = this.P(x0, y0, 0), b = this.P(x1, y1, 0);
      ctx.save();
      ctx.setLineDash([12, 10]); ctx.lineDashOffset = -this.t * 46; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
      ctx.globalAlpha = 0.35; ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke();
      ctx.globalAlpha = 0.85; ctx.lineWidth = 3; ctx.strokeStyle = color; ctx.stroke();
      ctx.restore();
    }

    drawAim(x, y, color, size) {
      const ctx = this.ctx;
      const r = (size || 0.55) + Math.sin(this.t * 8) * 0.05;
      if (size) { ctx.globalAlpha = 0.16; this.groundEllipse(x, y, r, color, null); }
      ctx.globalAlpha = 0.9;
      this.groundEllipse(x, y, r, null, INK, 5);
      this.groundEllipse(x, y, r, null, color, 3);
      this.groundEllipse(x, y, 0.14, color, null);
      ctx.globalAlpha = 1;
    }

    drawEntities(match, view, dt) {
      const ctx = this.ctx;
      const b = match.ball;
      const items = [];
      for (const p of match.players) items.push({ y: p.y, k: 'player', p });
      items.push({ y: 0, k: 'net' });
      if (b.visible) items.push({ y: b.y - 0.01, k: 'ball' });
      const dr = match.drill;
      if (dr) {
        if (dr.balloons) for (const o of dr.balloons) items.push({ y: o.y, k: 'balloon', o });
        if (dr.crates) for (const o of dr.crates) if (o.hp > 0) items.push({ y: o.y - 0.4, k: 'crate', o });
        if (dr.stars) for (const o of dr.stars) items.push({ y: o.y + 0.01, k: 'pick', o });
      }
      items.sort((a, c) => c.y - a.y);

      // 그림자 먼저
      for (const p of match.players) {
        ctx.globalAlpha = 0.22;
        this.groundEllipse(p.x, p.y, 0.5, INK, null);
        ctx.globalAlpha = 1;
      }
      if (b.visible) {
        const k = MG.clamp(1 - b.z / 9, 0.35, 1);
        ctx.globalAlpha = 0.28 * k + 0.05;
        this.groundEllipse(b.x, b.y, 0.17 * (0.7 + 0.3 * k), INK, null);
        ctx.globalAlpha = 1;
      }

      for (const it of items) {
        if (it.k === 'net') this.drawNet(match);
        else if (it.k === 'ball') this.drawBall(match, dt);
        else if (it.k === 'player') this.drawPlayer(match, it.p, view);
        else if (it.k === 'balloon') this.drawBalloon(match, it.o);
        else if (it.k === 'crate') this.drawCrate(match, it.o);
        else this.drawPick(it.o);
      }

      // 공중 효과
      for (let i = this.parts.length - 1; i >= 0; i--) {
        const p = this.parts[i];
        if (p.k === 'ring') continue;
        p.t += dt;
        if (p.t >= p.life) { this.parts.splice(i, 1); continue; }
        const u = p.t / p.life;
        if (p.k === 'dot') {
          p.vz -= 9 * dt;
          p.x += p.vx * dt; p.y += p.vy * dt; p.z = Math.max(0, p.z + p.vz * dt);
          const q = this.P(p.x, p.y, p.z);
          ctx.globalAlpha = 1 - u;
          ctx.fillStyle = p.color;
          ctx.beginPath(); ctx.arc(q.x, q.y, Math.max(1.2, p.size * q.s), 0, PI * 2); ctx.fill();
        } else if (p.k === 'star') {
          const q = this.P(p.x, p.y, p.z);
          const r = p.size * q.s * (0.5 + u * 1.1);
          ctx.globalAlpha = 1 - u * u;
          ctx.fillStyle = p.color; ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.5, 0.04 * q.s);
          ctx.beginPath();
          for (let j = 0; j < 16; j++) {
            const a = j * PI / 8 + 0.3, rr = j % 2 ? r * 0.5 : r;
            const X = q.x + Math.cos(a) * rr, Y = q.y + Math.sin(a) * rr;
            if (j === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
          }
          ctx.closePath(); ctx.fill(); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      // 머리 위 글자: 톡 튀어나와 떠오르며 사라진다
      for (let i = this.labels.length - 1; i >= 0; i--) {
        const l = this.labels[i];
        l.t += dt;
        if (l.t >= l.life) { this.labels.splice(i, 1); continue; }
        const u = l.t / l.life;
        const q = this.P(l.p.x, l.p.y, 0);
        const pop = u < 0.16 ? 0.55 + 0.6 * (u / 0.16) : 1.15 - 0.15 * Math.min(1, (u - 0.16) / 0.12);
        const size = Math.max(19, 0.6 * q.s) * l.size * pop;
        const lift = l.p.h != null ? l.p.h : l.p.low ? 0.5 : 2.3 * 1.12; // low: 땅에 떨어진 자리에서, h: 그 높이에서
        const x = MG.clamp(q.x, 46, this.W - 46), y = q.y - lift * q.s - u * 0.45 * q.s;
        ctx.globalAlpha = u > 0.7 ? (1 - u) / 0.3 : 1;
        ctx.font = `${size}px "Bagel Fat One", "Jua", sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
        ctx.lineWidth = Math.max(3.5, size * 0.24); ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.fillStyle = l.color;
        ctx.strokeText(l.text, x, y); ctx.fillText(l.text, x, y);
        ctx.globalAlpha = 1;
      }
    }

    // ───────── 미니게임의 물건들 ─────────
    // 풍선: 바닥에 묶인 줄 끝에서 살랑거린다. 줄 밑동이 겨눌 자리다
    drawBalloon(match, o) {
      const ctx = this.ctx;
      const g = this.P(o.x, o.y, 0);
      const c = this.P(o.x + Math.sin(this.t * 1.3 + o.ph) * 0.05, o.y, o.z + Math.sin(this.t * 2 + o.ph) * 0.06);
      const r = o.r * c.s * (0.3 + 0.7 * MG.clamp((match.time - o.born) / 0.25, 0, 1));
      const lw = Math.max(2, 0.07 * c.s);
      ctx.globalAlpha = 0.22; this.groundEllipse(o.x, o.y, 0.28, INK, null); ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.moveTo(g.x, g.y); ctx.quadraticCurveTo(g.x + (c.x - g.x) * 2, (g.y + c.y) / 2, c.x, c.y + r * 1.2);
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = Math.max(1.2, 0.035 * c.s); ctx.stroke();
      ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(c.x, c.y + r * 1.02); ctx.lineTo(c.x - r * 0.16, c.y + r * 1.24); ctx.lineTo(c.x + r * 0.16, c.y + r * 1.24); ctx.closePath();
      ctx.fillStyle = o.col; ctx.strokeStyle = INK; ctx.lineWidth = lw; ctx.stroke(); ctx.fill();
      ctx.beginPath(); ctx.ellipse(c.x, c.y, r * 0.92, r * 1.08, 0, 0, PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(c.x - r * 0.34, c.y - r * 0.42, r * 0.17, r * 0.28, 0.5, 0, PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fill();
      if (o.gold) this.starPath(c.x + r * 0.08, c.y + r * 0.12, r * 0.42, 1, '#FFFFFF', null);
    }

    // 상자: 남은 튼튼함만큼 위에 점이 뜨고, 맞은 만큼 금이 간다
    drawCrate(match, o) {
      const ctx = this.ctx, K = MG.Drill.CR;
      const hitAge = match.time - o.hitT;
      const sh = hitAge < 0.25 ? Math.sin(hitAge * 70) * 0.06 * (1 - hitAge / 0.25) : 0;
      const x0 = o.x - K.w + sh, x1 = o.x + K.w + sh, y0 = o.y - K.d, y1 = o.y + K.d, h = K.h;
      const col = o.max >= 3 ? ['#C6CEDB', '#9AA5B8', '#5E6880'] : o.max === 2 ? ['#D29A66', '#B27A48', '#7E5632'] : ['#F0CE98', '#DDAE6E', '#A8793F'];
      ctx.globalAlpha = 0.2; this.groundRect(x0 - 0.12, y0 - 0.2, x1 + 0.12, y1, INK); ctx.globalAlpha = 1;
      this.quad([[x0, y0, h], [x1, y0, h], [x1, y1, h], [x0, y1, h]], col[0]);
      this.quad([[x0, y0, 0], [x1, y0, 0], [x1, y0, h], [x0, y0, h]], col[1]);
      const a = this.P(x0, y0, 0), b = this.P(x1, y0, 0), c = this.P(x1, y0, h), d = this.P(x0, y0, h), e = this.P(x1, y1, h), f = this.P(x0, y1, h);
      const lw = Math.max(2, 0.06 * a.s), pad = lw * 1.6;
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      // 버팀목(엑스 자)과 테두리
      ctx.strokeStyle = col[2]; ctx.lineWidth = Math.max(2.5, 0.1 * a.s);
      ctx.beginPath(); ctx.moveTo(a.x + pad, a.y - pad); ctx.lineTo(c.x - pad, c.y + pad); ctx.moveTo(b.x - pad, b.y - pad); ctx.lineTo(d.x + pad, d.y + pad); ctx.stroke();
      ctx.strokeStyle = INK; ctx.lineWidth = lw;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.closePath();
      ctx.moveTo(d.x, d.y); ctx.lineTo(f.x, f.y); ctx.lineTo(e.x, e.y); ctx.lineTo(c.x, c.y); ctx.stroke();
      // 금
      const W = b.x - a.x, H = a.y - d.y;
      ctx.lineWidth = Math.max(1.5, 0.04 * a.s);
      for (let i = 0; i < o.max - o.hp; i++) {
        const cx = a.x + W * (i ? 0.7 : 0.32), cy = d.y + H * (i ? 0.2 : 0.1);
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx - W * 0.1, cy + H * 0.25); ctx.lineTo(cx + W * 0.06, cy + H * 0.4); ctx.lineTo(cx - W * 0.05, cy + H * 0.7); ctx.stroke();
      }
      // 남은 튼튼함
      const top = this.P(o.x + sh, o.y, h + 0.42), pr = Math.max(3.5, 0.13 * top.s);
      for (let i = 0; i < o.max; i++) {
        ctx.beginPath(); ctx.arc(top.x + (i - (o.max - 1) / 2) * pr * 2.6, top.y, pr, 0, PI * 2);
        ctx.fillStyle = i < o.hp ? '#FFE45C' : 'rgba(59,42,74,0.35)'; ctx.fill();
        ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.5, 0.035 * top.s); ctx.stroke();
      }
    }

    // 주울 별: 바닥의 고리가 남은 시간만큼 줄어든다
    drawPick(o) {
      const ctx = this.ctx, u = MG.clamp(1 - o.t / o.life, 0, 1);
      const blink = u < 0.25 && Math.sin(this.t * 22) > 0 ? 0.45 : 1;
      ctx.globalAlpha = 0.9 * blink;
      this.groundEllipse(o.x, o.y, 0.85, 'rgba(255,255,255,0.2)', null);
      this.groundEllipse(o.x, o.y, 0.85, null, INK, 5, -PI / 2, -PI / 2 + PI * 2 * u);
      this.groundEllipse(o.x, o.y, 0.85, null, u < 0.25 ? '#FF6B8B' : o.gold ? '#FFD23F' : '#FFFFFF', 3, -PI / 2, -PI / 2 + PI * 2 * u);
      const q = this.P(o.x, o.y, 0.8 + Math.sin(this.t * 4 + o.x * 3) * 0.1);
      this.starPath(q.x, q.y, (o.gold ? 0.52 : 0.42) * q.s, 0.35 + 0.65 * Math.abs(Math.cos(this.t * 2.6 + o.y)), o.gold ? '#FFC93C' : '#FFF27A', INK, Math.max(2, 0.06 * q.s));
      ctx.globalAlpha = 1;
    }

    // 다섯 꼭지 별. sx: 가로로 눌린 정도(빙글 도는 것처럼 보인다)
    starPath(x, y, r, sx, fill, stroke, lw) {
      const ctx = this.ctx;
      ctx.beginPath();
      for (let j = 0; j < 10; j++) {
        const a = -PI / 2 + j * PI / 5, rr = j % 2 ? r * 0.46 : r;
        const X = x + Math.cos(a) * rr * sx, Y = y + Math.sin(a) * rr;
        if (j === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
      }
      ctx.closePath();
      ctx.lineJoin = 'round';
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 2; ctx.stroke(); }
      ctx.fillStyle = fill; ctx.fill();
    }

    drawNet(match) {
      const ctx = this.ctx;
      const NW = match.surf.netHalfW || C.NET_HALF_W;
      const n = 24;
      const top = [], bot = [];
      for (let i = 0; i <= n; i++) {
        const x = -NW + (2 * NW * i) / n;
        const wob = this.netShake > 0 ? Math.sin(this.t * 60 + i) * 0.05 * this.netShake : 0;
        top.push(this.P(x, 0, MG.netHeightAt(x, NW) + wob));
        bot.push(this.P(x, 0, 0));
      }
      ctx.beginPath();
      ctx.moveTo(bot[0].x, bot[0].y);
      for (let i = 0; i <= n; i++) ctx.lineTo(top[i].x, top[i].y);
      ctx.lineTo(bot[n].x, bot[n].y);
      ctx.closePath();
      ctx.fillStyle = 'rgba(59,42,74,0.3)';
      ctx.fill();
      // 그물
      ctx.strokeStyle = 'rgba(255,255,255,0.32)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 1; i < n; i++) { ctx.moveTo(bot[i].x, bot[i].y); ctx.lineTo(top[i].x, top[i].y); }
      for (let k = 1; k < 4; k++) {
        const f = k / 4;
        for (let i = 0; i <= n; i++) {
          const X = bot[i].x + (top[i].x - bot[i].x) * f, Y = bot[i].y + (top[i].y - bot[i].y) * f;
          if (i === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
        }
      }
      ctx.stroke();
      // 흰 띠
      const s = top[n >> 1].s;
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let i = 0; i <= n; i++) { if (i === 0) ctx.moveTo(top[i].x, top[i].y); else ctx.lineTo(top[i].x, top[i].y); }
      ctx.strokeStyle = INK; ctx.lineWidth = Math.max(4, 0.16 * s); ctx.stroke();
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = Math.max(2.2, 0.1 * s); ctx.stroke();
      // 기둥
      for (let side = 0; side <= n; side += n) {
        const a = bot[side], bb = this.P(side === 0 ? -NW : NW, 0, C.NET_POST_H + 0.08);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(bb.x, bb.y);
        ctx.strokeStyle = INK; ctx.lineWidth = Math.max(5, 0.2 * s); ctx.stroke();
        ctx.strokeStyle = '#FFE45C'; ctx.lineWidth = Math.max(2.5, 0.11 * s); ctx.stroke();
      }
    }

    drawBall(match, dt) {
      const ctx = this.ctx;
      const b = match.ball;
      // 필살기가 실린 공(b.fx)은 그 필살기의 색으로 길게 꼬리를 끈다
      const fx = match.state === 'rally' && b.fx ? MG.SPECIALS[b.fx] : null;
      const perf = !fx && b.perf && match.state === 'rally'; // 퍼펙트 타구는 금빛 꼬리를 끈다
      const col = fx ? fx.color : perf ? '#FFE45C' : (MG.SHOTS[b.shot] || MG.SHOTS.flat).color;
      const speed = Math.hypot(b.vx, b.vy, b.vz);
      // 도깨비 샷: 첫 바운드까지 공이 흐릿하고 꼬리가 없다(상대가 친 공은 더 흐릿하다)
      const ghost = fx && fx.key === 'ghost' && b.bounces === 0;
      // 궤적
      const tr = this.trail;
      if (match.state === 'rally' && speed > 5 && !ghost) tr.push({ x: b.x, y: b.y, z: b.z });
      else if (tr.length) tr.shift();
      // 꾸미기의 공 효과: 공을 친 선수가 고른 장식이 뒤에 남는다(원래 꼬리 밑에 깔린다).
      // 화면 주사율과 상관없이 같은 모양이 되도록, 공이 0.3m 나아갈 때마다 점을 하나씩 남긴다
      const dc = this.deco, STEP = 0.3;
      if (match.state === 'rally' && speed > 5 && !ghost) {
        const hp = match.players[b.lastHitter], wr = hp && hp.char.wear, id = (wr && wr.tr) || '';
        let at = this.decoAt;
        const far = at ? Math.hypot(b.x - at.x, b.y - at.y, b.z - at.z) : 0;
        if (!at || !dc.length || far > STEP * 9) { dc.length = 0; at = this.decoAt = { x: b.x, y: b.y, z: b.z }; dc.push({ x: b.x, y: b.y, z: b.z, k: this.decoK++, id }); }
        else {
          for (let d = far; d >= STEP; d -= STEP) {
            const f = STEP / d;
            at.x += (b.x - at.x) * f; at.y += (b.y - at.y) * f; at.z += (b.z - at.z) * f;
            dc.push({ x: at.x, y: at.y, z: at.z, k: this.decoK++, id });
          }
        }
        this.decoFade = 0;
        while (dc.length > 20) dc.shift();
        // 받아친 직후에는 두 사람의 효과가 잠깐 같이 보인다. 같은 선수의 타구끼리 묶어서 그린다
        const n = dc.length + 1;
        for (let i = 0; i < dc.length;) {
          let j = i;
          const seg = [];
          while (j < dc.length && dc[j].id === dc[i].id) { const q = this.P(dc[j].x, dc[j].y, dc[j].z + 0.1); seg.push({ x: q.x, y: q.y, s: q.s, k: dc[j].k }); j++; }
          // 마지막 토막은 공이 지금 있는 자리까지 잇는다
          if (j === dc.length && dc[i].id === id) { const q = this.P(b.x, b.y, b.z + 0.1); seg.push({ x: q.x, y: q.y, s: q.s, k: this.decoK }); }
          if (dc[i].id) MG.Trail.draw(ctx, dc[i].id, seg, this.t, 1, i, n);
          i = j;
        }
      } else if (dc.length) {
        // 공이 멈추면 뒤에서부터 사라진다
        this.decoFade = (this.decoFade || 0) + dt * 70;
        while (this.decoFade >= 1 && dc.length) { dc.shift(); this.decoFade -= 1; }
        for (let i = 0; i < dc.length;) {
          let j = i;
          const seg = [];
          while (j < dc.length && dc[j].id === dc[i].id) { const q = this.P(dc[j].x, dc[j].y, dc[j].z + 0.1); seg.push({ x: q.x, y: q.y, s: q.s, k: dc[j].k }); j++; }
          if (dc[i].id) MG.Trail.draw(ctx, dc[i].id, seg, this.t, 1, i + 20 - dc.length, 21);
          i = j;
        }
      }
      // 느린 화면에서는 꼬리가 길고 진해진다
      const hot = match.clean && match.state === 'rally' ? this.slow : 0;
      const maxTr = (fx ? 16 : perf ? 13 : 9) + Math.round(30 * hot);
      while (tr.length > maxTr) tr.shift();
      for (let i = 0; i < tr.length; i++) {
        const q = this.P(tr[i].x, tr[i].y, tr[i].z + 0.1);
        const u = (i + 1) / (tr.length + 1);
        ctx.globalAlpha = u * ((fx ? 0.6 : perf ? 0.58 : 0.42) + 0.3 * hot);
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(q.x, q.y, Math.max(2, (fx ? 0.14 : perf ? 0.125 : 0.1) * q.s * (0.4 + u * (0.6 + 0.5 * hot))), 0, PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      const p = this.P(b.x, b.y, b.z + 0.1);
      const r = Math.max(3.4, 0.115 * p.s);
      if (fx && !ghost) {
        // 필살기 공 둘레의 빛
        ctx.fillStyle = col;
        ctx.globalAlpha = 0.3 + Math.sin(this.t * 30) * 0.08; ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.1, 0, PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      }
      if (ghost) ctx.globalAlpha = (b.lastTeam === 1 ? 0.2 : 0.45) + Math.sin(this.t * 22) * 0.08;
      if (hot > 0) {
        // 공 둘레의 빛
        ctx.fillStyle = '#FFFFFF';
        ctx.globalAlpha = 0.22 * hot; ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.6, 0, PI * 2); ctx.fill();
        ctx.globalAlpha = 0.4 * hot; ctx.beginPath(); ctx.arc(p.x, p.y, r * 1.7, 0, PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      }
      // 서브 타이밍 링
      if (match.state === 'toss') {
        const q = match.serveQuality();
        const off = Math.abs(match.tossT - C.TOSS_IDEAL);
        ctx.beginPath(); ctx.arc(p.x, p.y, r + 3 + off * p.s * 1.5, 0, PI * 2);
        ctx.strokeStyle = q > 0.8 ? '#7CFF9B' : '#FFFFFF';
        ctx.lineWidth = q > 0.8 ? 4 : 2.5; ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, PI * 2);
      ctx.fillStyle = '#E6FF4D'; ctx.fill();
      ctx.lineWidth = Math.max(1.5, r * 0.28); ctx.strokeStyle = INK; ctx.stroke();
      ctx.beginPath(); ctx.arc(p.x - r * 0.9, p.y, r * 0.95, -0.7, 0.7);
      ctx.lineWidth = Math.max(1, r * 0.16); ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // 필살기를 준비했거나(다음 샷에 실린다) 효과가 이어지는 동안 발밑에 도는 고리
    drawAura(p, q) {
      const sp = p.sp ? MG.SPECIALS[p.sp] : null;
      if (!sp || !(p.spArmed || p.buff)) return;
      const ctx = this.ctx;
      const left = p.buff ? p.buff.t / p.buff.dur : 1;
      const R = 0.95 + Math.sin(this.t * 9) * 0.06;
      ctx.globalAlpha = 0.28;
      this.groundEllipse(p.x, p.y, R, sp.color, null);
      ctx.globalAlpha = 1;
      const c = this.P(p.x, p.y, 0), e = this.P(p.x, p.y + R, 0);
      const ry = Math.max(1, Math.abs(c.y - e.y));
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, R * c.s, ry, 0, -PI / 2, -PI / 2 + PI * 2 * left);
      ctx.strokeStyle = INK; ctx.lineWidth = Math.max(5, 0.17 * q.s); ctx.lineCap = 'round'; ctx.stroke();
      ctx.strokeStyle = sp.color; ctx.lineWidth = Math.max(3, 0.1 * q.s); ctx.stroke();
      // 고리를 따라 도는 반짝이
      for (let i = 0; i < 3; i++) {
        const a = this.t * 4 + i * PI * 2 / 3;
        const x = c.x + Math.cos(a) * R * c.s, y = c.y + Math.sin(a) * ry - (0.25 + 0.2 * Math.sin(this.t * 7 + i)) * q.s;
        ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(x, y, Math.max(2, 0.07 * q.s), 0, PI * 2); ctx.fill(); ctx.stroke();
      }
    }

    /* 타이밍 고리: 공이 타점에 가까워질수록 바깥 고리가 발밑 원으로 오므라든다. 둘이 겹치는 순간(금빛)에 버튼을 떼면 퍼펙트.
       복식에서는 내가 칠 공일 때(버튼을 누르고 있을 때)만 보인다. */
    drawTiming(match, p, q) {
      const eta = match.hitEta(p);
      if (eta == null || eta > 0.62 || eta < -0.2) return;
      if (match.doubles && !(p.charging || p.buffer > 0)) return;
      const ctx = this.ctx, T = MG.TIMING;
      const R0 = 0.78, R = R0 * (1 + 2.1 * Math.max(0, eta));
      const tw = p.mod.tw || 1; // 집중력이 좋으면 금빛으로 빛나는 순간이 길다
      const hot = Math.abs(eta) <= T.PERF * tw, late = eta < -T.LATE * (1 + (tw - 1) * 0.5);
      const a = eta > 0 ? MG.clamp(1.25 - eta / 0.62, 0.35, 1) : MG.clamp(1 + eta / 0.2, 0, 1);
      const lw = Math.max(hot ? 5 : 3.5, (hot ? 0.15 : 0.1) * q.s);
      ctx.globalAlpha = a * 0.6;
      this.groundEllipse(p.x, p.y, R0, null, '#FFFFFF', Math.max(2.5, 0.06 * q.s));
      ctx.globalAlpha = a;
      this.groundEllipse(p.x, p.y, R, null, INK, lw + 3);
      this.groundEllipse(p.x, p.y, R, null, hot ? '#FFE45C' : late ? '#FF9DB4' : '#FFFFFF', lw);
      ctx.globalAlpha = 1;
    }

    // 체력 막대: 가득 차 있을 때는 숨고, 줄어들면 발밑에 나타난다. 절반 아래(지침)는 노랑, 바닥나면 빨강.
    drawStamina(match, p) {
      const i = p.idx & 3, s = p.sta;
      this.staA[i] += ((s < 0.97 && match.state !== 'intro' ? 1 : 0) - this.staA[i]) * 0.12;
      const a = this.staA[i];
      if (a < 0.04) return;
      const ctx = this.ctx;
      const c = this.P(p.x, p.y - 0.78, 0);
      const w = Math.max(36, 1.2 * c.s), h = Math.max(6, 0.13 * c.s), x = c.x - w / 2, y = c.y - h / 2, r = h / 2;
      const bar = (bw, fill) => {
        ctx.beginPath();
        ctx.moveTo(x + r, y); ctx.lineTo(x + bw - r, y); ctx.arc(x + bw - r, y + r, r, -PI / 2, PI / 2);
        ctx.lineTo(x + r, y + h); ctx.arc(x + r, y + r, r, PI / 2, PI * 1.5); ctx.closePath();
        ctx.fillStyle = fill; ctx.fill();
      };
      ctx.globalAlpha = a * 0.85;
      bar(w, INK);
      const low = s < 0.25;
      if (low) ctx.globalAlpha = a * (0.65 + 0.3 * Math.sin(this.t * 14));
      if (s > 0.02) {
        const bw = Math.max(h, (w - 3) * s);
        ctx.save(); ctx.translate(1.5, 1.5);
        const hh = h; // 안쪽 막대는 테두리만큼 작게
        ctx.beginPath();
        const ih = hh - 3, ir = ih / 2;
        ctx.moveTo(x + ir, y); ctx.lineTo(x + bw - ir, y); ctx.arc(x + bw - ir, y + ir, ir, -PI / 2, PI / 2);
        ctx.lineTo(x + ir, y + ih); ctx.arc(x + ir, y + ir, ir, PI / 2, PI * 1.5); ctx.closePath();
        ctx.fillStyle = s > 0.5 ? '#7CFF9B' : low ? '#FF7A8A' : '#FFE45C'; ctx.fill();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }

    drawPlayer(match, p, view) {
      const ctx = this.ctx;
      const q = this.P(p.x, p.y, 0);
      const s = q.s * 1.12;
      this.drawAura(p, q);
      // 차지 게이지(발밑 링)
      if (p.charging && p.charge > 0.02) {
        const col = p.idx === 0 && p.shotType ? MG.SHOTS[p.shotType].color : '#FFFFFF';
        const full = p.charge >= 1;
        ctx.globalAlpha = 0.5;
        this.groundEllipse(p.x, p.y, 0.78, null, '#FFFFFF', Math.max(3, 0.1 * q.s));
        ctx.globalAlpha = 1;
        const pr = this.P(p.x, p.y, 0), pq = this.P(p.x, p.y + 0.78, 0);
        ctx.beginPath();
        ctx.ellipse(pr.x, pr.y, 0.78 * pr.s, Math.max(1, Math.abs(pr.y - pq.y)), 0, -PI / 2, -PI / 2 + PI * 2 * p.charge);
        ctx.strokeStyle = col;
        ctx.lineWidth = Math.max(4, (full ? 0.17 + Math.sin(this.t * 30) * 0.03 : 0.13) * q.s);
        ctx.lineCap = 'round'; ctx.stroke();
      }
      if (view.showAim && p.idx === 0) this.drawTiming(match, p, q);
      const isServer = match.srv === p.idx;
      const fat = match.fatigue(p);
      if (fat > 0.3 && this.fdt > 0 && Math.random() < this.fdt * (3 + 9 * fat)) {
        // 지치면 땀방울이 튄다
        this.parts.push({ k: 'dot', x: p.x + (Math.random() - 0.5) * 0.5, y: p.y - 0.05, z: 1.55, vx: (Math.random() - 0.5) * 1.6, vy: 0, vz: 1.4, t: 0, life: 0.42, color: '#CFF1FF', size: 0.055 });
      }
      this.drawStamina(match, p);
      MG.drawChar(ctx, q.x, q.y, s, p.char, {
        view: p.sg < 0 ? 'back' : 'front',
        outfit: MG.OUTFITS[p.team],
        t: this.t + p.idx * 1.7,
        moving: p.moving, runPhase: p.runPhase,
        charging: p.charging, charge: p.charging ? p.charge : 0,
        swingT: p.swingT, swingKind: p.swingKind,
        emote: p.emote,
        tossing: isServer && match.state === 'toss',
      });
      // 경기 시작 때 머리 위 이름표: 내 캐릭터에는 "나", 여럿이 하는 경기에서는 모두의 이름
      if (match.state === 'intro') {
        const tag = view.showMe && p.idx === 0 ? '나' : (view.showNames ? match.names[p.idx] : null);
        if (tag) {
          ctx.font = `${Math.max(13, 0.5 * q.s)}px "Jua", sans-serif`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
          ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.fillStyle = p.idx === 0 && view.showMe ? '#FFFFFF' : MG.OUTFITS[p.team];
          const ty = q.y - 2.25 * s;
          ctx.strokeText(tag, q.x, ty); ctx.fillText(tag, q.x, ty);
        }
      }
    }
  }

  MG.Renderer = Renderer;
})(typeof window !== 'undefined' ? window : globalThis);

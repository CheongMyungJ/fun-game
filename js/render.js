/* 룰렛 디펜스 — 캔버스 렌더러 (전장, 길, 캐릭터, 몬스터, 이펙트) */
(function (root) {
  'use strict';
  const RD = root.RD;
  const COLS = RD.COLS, ROWS = RD.ROWS, FIRST = RD.FIRST_ROW;
  const GATE_H = 0.5;
  const BENCH_Y = ROWS + GATE_H + 0.14;
  const TOTAL_H = BENCH_Y + 1.0 + 0.08;
  const EMOJI = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji","Twemoji Mozilla",sans-serif';
  const TEXT = '"IBM Plex Sans KR","Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",system-ui,sans-serif';
  const DISPLAY = '"Black Han Sans","IBM Plex Sans KR","Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif';
  const TAU = Math.PI * 2;

  const COL = {
    entryA: '#2a1f27', entryB: '#2f232c', fieldA: '#1f2e2d', fieldB: '#223231',
    grid: 'rgba(255,255,255,0.04)', gold: '#e9b949', ember: '#e2604a', jade: '#5cc98f', arcane: '#a58bf0',
    ink: '#ece7da', muted: '#9a9fb8', stone: '#3a4058', stoneDark: '#2a2f45', bench: '#1b1f30',
    line: '#1c1a26', skin: '#f3cfa6', steel: '#c3cedd', wood: '#8a5a2b',
  };

  function Renderer(canvas) {
    this.cv = canvas; this.ctx = canvas.getContext('2d');
    this.S = 0; this.dpr = 1; this.sprites = new Map();
  }
  RD.Renderer = Renderer;
  RD.BOARD_ROWS_TOTAL = TOTAL_H;

  Renderer.prototype.resize = function (availW, availH) {
    const S = Math.max(24, Math.floor(Math.min(availW / COLS, availH / TOTAL_H)));
    const dpr = Math.min(3, root.devicePixelRatio || 1);
    if (S === this.S && dpr === this.dpr) return;
    this.S = S; this.dpr = dpr;
    const w = S * COLS, h = Math.round(S * TOTAL_H);
    this.cv.style.width = w + 'px'; this.cv.style.height = h + 'px';
    this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr);
    this.W = w; this.H = h;
    this.sprites.clear();
  };

  Renderer.prototype.sprite = function (icon, px) {
    px = Math.max(6, Math.round(px));
    const key = icon + '|' + px;
    let s = this.sprites.get(key);
    if (!s) {
      const size = Math.ceil(px * 1.5);
      s = document.createElement('canvas');
      s.width = s.height = Math.ceil(size * this.dpr);
      const c = s.getContext('2d');
      c.scale(this.dpr, this.dpr);
      c.font = px + 'px ' + EMOJI; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(icon, size / 2, size / 2 + px * 0.07);
      s._size = size;
      this.sprites.set(key, s);
    }
    return s;
  };
  Renderer.prototype.icon = function (icon, x, y, px, alpha, flip) {
    const s = this.sprite(icon, px), ctx = this.ctx;
    if (alpha != null) ctx.globalAlpha = alpha;
    if (flip) { ctx.save(); ctx.translate(x, y); ctx.scale(-1, 1); ctx.drawImage(s, -s._size / 2, -s._size / 2, s._size, s._size); ctx.restore(); }
    else ctx.drawImage(s, x - s._size / 2, y - s._size / 2, s._size, s._size);
    if (alpha != null) ctx.globalAlpha = 1;
  };

  /* 화면 좌표 → 전장 위치 */
  Renderer.prototype.hit = function (px, py) {
    const S = this.S, x = px / S, y = py / S;
    if (x < 0 || x >= COLS || y < 0) return null;
    if (y < ROWS) return { kind: 'cell', c: Math.floor(x), r: Math.floor(y), x, y };
    if (y >= BENCH_Y - 0.05 && y < BENCH_Y + 1.05) return { kind: 'bench', i: Math.floor(x), x, y };
    return { kind: 'gate', x, y };
  };

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    const ch = (v) => Math.max(0, Math.min(255, Math.round(v * f)));
    return 'rgb(' + ch(n >> 16) + ',' + ch((n >> 8) & 255) + ',' + ch(n & 255) + ')';
  }
  function star(ctx, x, y, r) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5, rad = i % 2 ? r * 0.45 : r;
      ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
    }
    ctx.closePath();
  }

  /* ══════════ 캐릭터 그리기 ══════════
   * 발밑 가운데가 원점. S = 한 칸 크기. o: { face, walk, atk(0~1 진행도), aim, lv, spec, t, dead } */
  function drawHero(ctx, cls, px, py, S, o) {
    const C = RD.CLASSES[cls];
    const face = o.face || 1, t = o.t || 0, seed = (o.seed || 0) * 1.7;
    const lw = Math.max(1, S * 0.028);
    const atk = o.atk || 0;                       // 0 = 공격 안 함, (0,1] = 공격 동작 진행도
    const swing = atk ? Math.sin(atk * Math.PI) : 0;
    const walking = o.walk != null;
    const ph = walking ? o.walk * TAU : 0;
    const bob = walking ? Math.abs(Math.sin(ph)) * S * 0.035 : Math.sin(t * 2.4 + seed) * S * 0.008;
    const main = C.color, dark = shade(main, 0.62), light = shade(main, 1.18);

    ctx.save();
    ctx.translate(px, py + S * 0.3);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    // 그림자
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.beginPath(); ctx.ellipse(0, 0, S * 0.24, S * 0.08, 0, 0, TAU); ctx.fill();
    if (o.dead) { ctx.globalAlpha *= 0.4; ctx.rotate(1.3 * face); ctx.translate(0, -S * 0.08); }
    ctx.scale(face, 1);
    ctx.strokeStyle = COL.line; ctx.lineWidth = lw;

    const robe = cls === 'mage' || cls === 'priest';
    // 발
    const fs = walking ? Math.sin(ph) * S * 0.06 : 0;
    ctx.fillStyle = '#3a2a22';
    for (const sx of [-1, 1]) {
      ctx.beginPath(); ctx.ellipse(sx * S * 0.085 + sx * fs, -S * 0.025 - (walking && sx * Math.sin(ph) > 0 ? S * 0.03 : 0), S * 0.065, S * 0.04, 0, 0, TAU);
      ctx.fill(); ctx.stroke();
    }
    ctx.translate(0, -bob);

    // 망토 (3레벨)
    if (o.lv >= 3) {
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.moveTo(-S * 0.13, -S * 0.4); ctx.lineTo(-S * 0.26, -S * 0.06 + Math.sin(t * 3 + seed) * S * 0.015);
      ctx.lineTo(-S * 0.02, -S * 0.1); ctx.lineTo(S * 0.05, -S * 0.4); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    // 등 뒤 장비
    if (cls === 'archer') { // 화살통
      ctx.save(); ctx.translate(-S * 0.17, -S * 0.32); ctx.rotate(-0.35);
      ctx.fillStyle = COL.wood; rr(ctx, -S * 0.045, -S * 0.12, S * 0.09, S * 0.24, S * 0.03); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#efe6cf'; ctx.lineWidth = lw * 1.2;
      ctx.beginPath(); ctx.moveTo(-S * 0.02, -S * 0.12); ctx.lineTo(-S * 0.03, -S * 0.2); ctx.moveTo(S * 0.02, -S * 0.12); ctx.lineTo(S * 0.03, -S * 0.19); ctx.stroke();
      ctx.restore(); ctx.strokeStyle = COL.line; ctx.lineWidth = lw;
    }
    if (cls === 'guard') { // 등에 멘 검
      ctx.save(); ctx.translate(-S * 0.14, -S * 0.34); ctx.rotate(-0.5);
      ctx.fillStyle = COL.steel; ctx.fillRect(-S * 0.02, -S * 0.26, S * 0.04, S * 0.26); ctx.strokeRect(-S * 0.02, -S * 0.26, S * 0.04, S * 0.26);
      ctx.restore();
    }

    // 몸통
    ctx.fillStyle = main;
    ctx.beginPath();
    if (robe) {
      ctx.moveTo(-S * 0.13, -S * 0.42); ctx.lineTo(S * 0.13, -S * 0.42); ctx.lineTo(S * 0.19, -S * 0.05); ctx.lineTo(-S * 0.19, -S * 0.05); ctx.closePath();
    } else rr(ctx, -S * 0.15, -S * 0.42, S * 0.3, S * 0.32, S * 0.08);
    ctx.fill(); ctx.stroke();
    // 옷 장식
    if (cls === 'priest') {
      ctx.fillStyle = '#d9a93a'; ctx.fillRect(-S * 0.025, -S * 0.41, S * 0.05, S * 0.35);
      ctx.fillRect(-S * 0.185, -S * 0.1, S * 0.37, S * 0.04);
    } else if (cls === 'mage') {
      ctx.fillStyle = '#e9b949'; ctx.fillRect(-S * 0.185, -S * 0.1, S * 0.37, S * 0.035);
      ctx.fillStyle = dark; ctx.fillRect(-S * 0.14, -S * 0.27, S * 0.28, S * 0.04);
    } else if (cls === 'guard') {
      ctx.fillStyle = COL.steel; rr(ctx, -S * 0.15, -S * 0.42, S * 0.3, S * 0.12, S * 0.05); ctx.fill(); ctx.stroke();
      ctx.fillStyle = dark; ctx.fillRect(-S * 0.145, -S * 0.2, S * 0.29, S * 0.035);
    } else {
      ctx.fillStyle = '#5a3d28'; ctx.fillRect(-S * 0.145, -S * 0.22, S * 0.29, S * 0.04);     // 허리띠
      ctx.fillStyle = light; ctx.fillRect(-S * 0.11, -S * 0.4, S * 0.06, S * 0.14);            // 옷 하이라이트
    }
    if (o.lv >= 2) { // 금색 견장
      ctx.fillStyle = '#f2cf63';
      for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * S * 0.145, -S * 0.39, S * 0.04, 0, TAU); ctx.fill(); ctx.stroke(); }
    }

    // 뒤쪽 손
    ctx.fillStyle = COL.skin;
    ctx.beginPath(); ctx.arc(-S * 0.17, -S * 0.26 + (walking ? Math.sin(ph) * S * 0.03 : 0), S * 0.045, 0, TAU); ctx.fill(); ctx.stroke();

    // 머리
    const hx = S * 0.015, hy = -S * 0.545, hr = S * 0.155;
    if (cls === 'archer') { // 두건 뒷부분
      ctx.fillStyle = '#3f7d3a';
      ctx.beginPath(); ctx.arc(hx - S * 0.02, hy - S * 0.01, hr * 1.2, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(hx - hr * 1.1, hy - hr * 0.5); ctx.lineTo(hx - hr * 1.75, hy + hr * 0.25); ctx.lineTo(hx - hr * 0.8, hy + hr * 0.5); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    if (cls === 'priest') { // 흰 두건
      ctx.fillStyle = '#f6f1e2';
      ctx.beginPath(); ctx.arc(hx - S * 0.02, hy, hr * 1.18, 0, TAU); ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = cls === 'guard' ? COL.steel : COL.skin;
    ctx.beginPath(); ctx.arc(hx, hy, cls === 'archer' || cls === 'priest' ? hr * 0.88 : hr, 0, TAU); ctx.fill(); ctx.stroke();
    // 눈
    const blink = ((t + seed) % 3.4) < 0.12;
    if (cls === 'guard') {
      ctx.fillStyle = '#20242f'; rr(ctx, hx - hr * 0.35, hy - hr * 0.2, hr * 1.3, hr * 0.42, hr * 0.15); ctx.fill();
      ctx.fillStyle = '#bfe3ff'; ctx.fillRect(hx + hr * 0.1, hy - hr * 0.08, hr * 0.16, hr * 0.16); ctx.fillRect(hx + hr * 0.52, hy - hr * 0.08, hr * 0.16, hr * 0.16);
    } else {
      ctx.fillStyle = '#2a2030';
      for (const ex of [0.18, 0.62]) {
        ctx.beginPath();
        if (blink || o.dead) ctx.rect(hx + hr * ex - hr * 0.1, hy, hr * 0.2, hr * 0.05);
        else ctx.ellipse(hx + hr * ex, hy + hr * 0.02, hr * 0.085, hr * 0.13, 0, 0, TAU);
        ctx.fill();
      }
    }

    // 머리 장식
    switch (cls) {
      case 'sword':
        ctx.fillStyle = '#6b3f22';
        ctx.beginPath(); ctx.arc(hx, hy, hr * 1.04, Math.PI * 1.02, Math.PI * 1.98); ctx.lineTo(hx + hr * 0.75, hy - hr * 0.42);
        ctx.lineTo(hx + hr * 0.3, hy - hr * 0.3); ctx.lineTo(hx - hr * 0.1, hy - hr * 0.5); ctx.lineTo(hx - hr * 0.55, hy - hr * 0.28); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#c9392b'; ctx.lineWidth = lw * 2.2;
        ctx.beginPath(); ctx.moveTo(hx - hr * 0.98, hy - hr * 0.2); ctx.lineTo(hx + hr * 0.98, hy - hr * 0.22); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(hx - hr * 0.98, hy - hr * 0.2); ctx.lineTo(hx - hr * 1.45, hy + hr * 0.15 + Math.sin(t * 5 + seed) * hr * 0.1); ctx.stroke();
        ctx.strokeStyle = COL.line; ctx.lineWidth = lw;
        break;
      case 'guard':
        ctx.fillStyle = '#d6453a'; // 투구 깃
        ctx.beginPath(); ctx.moveTo(hx - hr * 0.1, hy - hr * 0.95); ctx.quadraticCurveTo(hx - hr * 0.9, hy - hr * 1.9, hx - hr * 1.25, hy - hr * 0.7);
        ctx.quadraticCurveTo(hx - hr * 0.7, hy - hr * 1.15, hx - hr * 0.1, hy - hr * 0.95); ctx.fill(); ctx.stroke();
        break;
      case 'archer':
        ctx.fillStyle = '#4f9a48'; // 두건 앞챙
        ctx.beginPath(); ctx.arc(hx - S * 0.005, hy, hr * 1.02, Math.PI * 1.08, Math.PI * 1.9); ctx.lineTo(hx + hr * 0.5, hy - hr * 0.35); ctx.quadraticCurveTo(hx, hy - hr * 0.62, hx - hr * 0.7, hy - hr * 0.3); ctx.closePath(); ctx.fill(); ctx.stroke();
        break;
      case 'mage': {
        const hatDark = '#5d3fa8';
        ctx.fillStyle = hatDark;
        ctx.beginPath(); ctx.moveTo(hx - hr * 0.95, hy - hr * 0.55); ctx.quadraticCurveTo(hx - hr * 0.3, hy - hr * 1.8, hx - hr * 0.9, hy - hr * 2.75);
        ctx.quadraticCurveTo(hx + hr * 0.5, hy - hr * 2.0, hx + hr * 0.95, hy - hr * 0.55); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(hx, hy - hr * 0.55, hr * 1.5, hr * 0.33, 0, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#e9b949'; ctx.beginPath(); ctx.ellipse(hx, hy - hr * 0.78, hr * 0.9, hr * 0.16, 0, 0, TAU); ctx.fill();
        break;
      }
      case 'priest':
        ctx.strokeStyle = '#f2cf63'; ctx.lineWidth = lw * 2;
        ctx.beginPath(); ctx.ellipse(hx, hy - hr * 1.45 + Math.sin(t * 3 + seed) * hr * 0.05, hr * 0.8, hr * 0.22, 0, 0, TAU); ctx.stroke();
        ctx.strokeStyle = COL.line; ctx.lineWidth = lw;
        break;
      case 'lancer':
        ctx.fillStyle = COL.steel;
        ctx.beginPath(); ctx.arc(hx, hy, hr * 1.05, Math.PI * 1.0, Math.PI * 2.0); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillRect(hx + hr * 0.42, hy - hr * 0.05, hr * 0.16, hr * 0.55); ctx.strokeRect(hx + hr * 0.42, hy - hr * 0.05, hr * 0.16, hr * 0.55);
        ctx.fillStyle = '#d6453a'; ctx.beginPath(); ctx.arc(hx, hy - hr * 1.1, hr * 0.2, 0, TAU); ctx.fill(); ctx.stroke();
        break;
      case 'bard':
        ctx.fillStyle = '#2f7f78';
        rr(ctx, hx - hr * 0.7, hy - hr * 1.35, hr * 1.4, hr * 0.8, hr * 0.3); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(hx, hy - hr * 0.6, hr * 1.5, hr * 0.3, -0.08, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#e2604a'; ctx.lineWidth = lw * 2.4; // 깃털
        ctx.beginPath(); ctx.moveTo(hx - hr * 0.4, hy - hr * 0.9); ctx.quadraticCurveTo(hx - hr * 1.5, hy - hr * 2.2, hx - hr * 1.7, hy - hr * 1.2); ctx.stroke();
        ctx.strokeStyle = COL.line; ctx.lineWidth = lw;
        break;
      default: break;
    }

    // 무기와 앞쪽 손
    const handX = S * 0.19, handY = -S * 0.27;
    const hand = (x, y) => { ctx.fillStyle = COL.skin; ctx.beginPath(); ctx.arc(x, y, S * 0.048, 0, TAU); ctx.fill(); ctx.stroke(); };
    switch (cls) {
      case 'sword': {
        const ang = atk ? -2.0 + atk * 3.3 : -0.45 + Math.sin(t * 2 + seed) * 0.04;
        ctx.save(); ctx.translate(handX, handY); ctx.rotate(ang);
        ctx.fillStyle = '#e4ebf2';
        ctx.beginPath(); ctx.moveTo(-S * 0.03, 0); ctx.lineTo(-S * 0.03, -S * 0.33); ctx.lineTo(0, -S * 0.4); ctx.lineTo(S * 0.03, -S * 0.33); ctx.lineTo(S * 0.03, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#e9b949'; ctx.fillRect(-S * 0.075, -S * 0.02, S * 0.15, S * 0.04); ctx.strokeRect(-S * 0.075, -S * 0.02, S * 0.15, S * 0.04);
        ctx.fillStyle = '#5a3d28'; ctx.fillRect(-S * 0.02, S * 0.02, S * 0.04, S * 0.07);
        ctx.restore();
        hand(handX, handY);
        break;
      }
      case 'guard': {
        const push = swing * S * 0.09;
        ctx.save(); ctx.translate(S * 0.13 + push, -S * 0.25);
        ctx.fillStyle = shade(main, 0.8);
        ctx.beginPath(); ctx.moveTo(-S * 0.13, -S * 0.17); ctx.lineTo(S * 0.13, -S * 0.17); ctx.lineTo(S * 0.13, S * 0.03); ctx.quadraticCurveTo(S * 0.1, S * 0.16, 0, S * 0.2);
        ctx.quadraticCurveTo(-S * 0.1, S * 0.16, -S * 0.13, S * 0.03); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = COL.steel; ctx.lineWidth = lw * 2.4; ctx.stroke();
        ctx.strokeStyle = COL.line; ctx.lineWidth = lw; ctx.stroke();
        ctx.strokeStyle = '#f2cf63'; ctx.lineWidth = lw * 2.2;
        ctx.beginPath(); ctx.moveTo(0, -S * 0.11); ctx.lineTo(0, S * 0.11); ctx.moveTo(-S * 0.07, -S * 0.03); ctx.lineTo(S * 0.07, -S * 0.03); ctx.stroke();
        ctx.restore();
        break;
      }
      case 'archer': {
        const pull = atk && atk < 0.6 ? atk / 0.6 : 0;
        ctx.save(); ctx.translate(S * 0.14, -S * 0.3);
        ctx.strokeStyle = COL.line; ctx.lineWidth = lw * 3.4;
        ctx.beginPath(); ctx.arc(-S * 0.02, 0, S * 0.21, -1.15, 1.15); ctx.stroke();
        ctx.strokeStyle = COL.wood; ctx.lineWidth = lw * 2;
        ctx.beginPath(); ctx.arc(-S * 0.02, 0, S * 0.21, -1.15, 1.15); ctx.stroke();
        const ty = S * 0.21 * Math.sin(1.15), tx = -S * 0.02 + S * 0.21 * Math.cos(1.15), sx = tx - pull * S * 0.14;
        ctx.strokeStyle = '#efe6cf'; ctx.lineWidth = lw;
        ctx.beginPath(); ctx.moveTo(tx, -ty); ctx.lineTo(sx, 0); ctx.lineTo(tx, ty); ctx.stroke();
        if (pull) { ctx.strokeStyle = '#efe6cf'; ctx.lineWidth = lw * 1.6; ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx + S * 0.3, 0); ctx.stroke(); }
        ctx.restore();
        ctx.strokeStyle = COL.line; ctx.lineWidth = lw;
        hand(S * 0.19, -S * 0.3);
        break;
      }
      case 'mage': case 'priest': {
        const lift = swing * S * 0.05;
        ctx.strokeStyle = COL.line; ctx.lineWidth = lw * 3.2;
        ctx.beginPath(); ctx.moveTo(handX, -S * 0.02); ctx.lineTo(handX + S * 0.02, -S * 0.72 - lift); ctx.stroke();
        ctx.strokeStyle = cls === 'mage' ? COL.wood : '#e9d9a6'; ctx.lineWidth = lw * 1.8;
        ctx.beginPath(); ctx.moveTo(handX, -S * 0.02); ctx.lineTo(handX + S * 0.02, -S * 0.72 - lift); ctx.stroke();
        ctx.strokeStyle = COL.line; ctx.lineWidth = lw;
        const ox = handX + S * 0.02, oy = -S * 0.78 - lift;
        if (cls === 'mage') {
          const oc = o.spec === 'pyro' ? '#ff8a3d' : o.spec === 'cryo' ? '#7fd4ff' : '#c9a6ff';
          const gr = S * (0.1 + swing * 0.09);
          const g = ctx.createRadialGradient(ox, oy, 0, ox, oy, gr * 1.8);
          g.addColorStop(0, oc); g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ox, oy, gr * 1.8, 0, TAU); ctx.fill();
          ctx.fillStyle = oc; ctx.beginPath(); ctx.arc(ox, oy, S * 0.065, 0, TAU); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ox - S * 0.02, oy - S * 0.02, S * 0.02, 0, TAU); ctx.fill();
        } else {
          if (swing) { const g = ctx.createRadialGradient(ox, oy, 0, ox, oy, S * 0.25); g.addColorStop(0, 'rgba(255,229,138,' + swing * 0.8 + ')'); g.addColorStop(1, 'rgba(255,229,138,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ox, oy, S * 0.25, 0, TAU); ctx.fill(); }
          ctx.strokeStyle = '#f2cf63'; ctx.lineWidth = lw * 2;
          for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2 + t * 0.6; ctx.beginPath(); ctx.moveTo(ox + Math.cos(a) * S * 0.06, oy + Math.sin(a) * S * 0.06); ctx.lineTo(ox + Math.cos(a) * S * 0.11, oy + Math.sin(a) * S * 0.11); ctx.stroke(); }
          ctx.strokeStyle = COL.line; ctx.lineWidth = lw;
          ctx.fillStyle = '#f2cf63'; ctx.beginPath(); ctx.arc(ox, oy, S * 0.055, 0, TAU); ctx.fill(); ctx.stroke();
        }
        hand(handX + S * 0.005, handY);
        break;
      }
      case 'lancer': {
        let ang = -1.2;
        if (atk && o.aim != null) ang = face === 1 ? o.aim : Math.PI - o.aim;
        const thrust = swing * S * 0.22;
        ctx.save(); ctx.translate(S * 0.1, -S * 0.28); ctx.rotate(ang); ctx.translate(thrust, 0);
        ctx.strokeStyle = COL.line; ctx.lineWidth = lw * 3.2; ctx.beginPath(); ctx.moveTo(-S * 0.3, 0); ctx.lineTo(S * 0.5, 0); ctx.stroke();
        ctx.strokeStyle = COL.wood; ctx.lineWidth = lw * 1.8; ctx.beginPath(); ctx.moveTo(-S * 0.3, 0); ctx.lineTo(S * 0.5, 0); ctx.stroke();
        ctx.strokeStyle = COL.line; ctx.lineWidth = lw;
        ctx.fillStyle = '#e4ebf2'; ctx.beginPath(); ctx.moveTo(S * 0.48, -S * 0.045); ctx.lineTo(S * 0.66, 0); ctx.lineTo(S * 0.48, S * 0.045); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#d6453a'; ctx.fillRect(S * 0.4, -S * 0.02, S * 0.07, S * 0.04);
        hand(0, 0);
        ctx.restore();
        break;
      }
      case 'bard': {
        ctx.save(); ctx.translate(S * 0.07, -S * 0.23); ctx.rotate(-0.5 + swing * 0.12);
        ctx.strokeStyle = COL.line; ctx.lineWidth = lw * 3; ctx.beginPath(); ctx.moveTo(S * 0.06, 0); ctx.lineTo(S * 0.3, 0); ctx.stroke();
        ctx.strokeStyle = '#6b4423'; ctx.lineWidth = lw * 1.6; ctx.beginPath(); ctx.moveTo(S * 0.06, 0); ctx.lineTo(S * 0.3, 0); ctx.stroke();
        ctx.strokeStyle = COL.line; ctx.lineWidth = lw;
        ctx.fillStyle = '#c98443'; ctx.beginPath(); ctx.ellipse(0, 0, S * 0.12, S * 0.095, 0, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#3a2416'; ctx.beginPath(); ctx.arc(S * 0.01, 0, S * 0.035, 0, TAU); ctx.fill();
        ctx.restore();
        hand(S * 0.1 + swing * S * 0.03, -S * 0.2);
        break;
      }
      default: break;
    }
    ctx.restore();
  }
  RD.drawHero = drawHero;

  /* 패널에 쓰는 초상화 (data URL) */
  const portraits = new Map();
  RD.heroPortrait = function (cls, lv, spec) {
    const key = cls + '|' + (lv || 1) + '|' + (spec || '');
    if (portraits.has(key)) return portraits.get(key);
    const size = 56, dpr = 2;
    const cv = document.createElement('canvas');
    cv.width = cv.height = size * dpr;
    const c = cv.getContext('2d');
    c.scale(dpr, dpr);
    drawHero(c, cls, size * 0.5, size * 0.6, size * 0.92, { face: 1, lv: lv || 1, spec, t: 1.3, seed: 1 });
    const url = cv.toDataURL('image/png');
    portraits.set(key, url);
    return url;
  };

  /* ───────── 전체 그리기 ───────── */
  Renderer.prototype.draw = function (v) {
    const ctx = this.ctx, S = this.S, b = v.battle, run = v.run;
    if (!S || !run) return;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.W, this.H);
    ctx.save();
    if (b && b.shake > 0 && !v.reducedMotion) ctx.translate((Math.random() - 0.5) * S * 0.07, (Math.random() - 0.5) * S * 0.07);

    this.ground(v);
    this.routes(v);
    this.rangeOverlay(v);
    this.gate(v);
    this.bench(v);

    ctx.save();
    ctx.beginPath(); ctx.rect(0, -S, COLS * S, (ROWS + GATE_H) * S + S); ctx.clip();
    if (b) {
      const list = [];
      for (const u of b.units) list.push({ y: u.alive ? u.y : -99, u });
      for (const m of b.monsters) if (m.alive && !m.flying) list.push({ y: m.y, m });
      list.sort((a, z) => a.y - z.y);
      for (const e of list) { if (e.u) this.unit(e.u, v); else this.monster(e.m, v); }
      for (const m of b.monsters) if (m.alive && m.flying) this.monster(m, v);
      this.projectiles(b);
      this.effects(b, v);
      this.bossBar(b);
    } else {
      const us = run.units.filter((u) => u.r != null && !(v.drag && v.drag.unit === u && v.drag.active)).sort((a, z) => a.r - z.r);
      for (const u of us) this.unit({ ref: u, id: u.id, cls: u.cls, lv: u.lv, spec: u.spec, x: u.c + 0.5, y: u.r + 0.5, alive: true, st: v.statsOf(u), prep: true }, v);
    }
    ctx.restore();

    for (const u of run.units) {
      if (u.bench == null || (v.drag && v.drag.unit === u && v.drag.active)) continue;
      this.unit({ ref: u, id: u.id, cls: u.cls, lv: u.lv, spec: u.spec, x: u.bench + 0.5, y: BENCH_Y + 0.5, alive: true, prep: true, benched: true }, v);
    }
    this.dragLayer(v);
    ctx.restore();
  };

  /* ───────── 바닥·지형 ───────── */
  Renderer.prototype.ground = function (v) {
    const ctx = this.ctx, S = this.S, run = v.run;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const odd = (r + c) % 2;
        ctx.fillStyle = r < FIRST ? (odd ? COL.entryA : COL.entryB) : (odd ? COL.fieldA : COL.fieldB);
        ctx.fillRect(c * S, r * S, S, S);
        const tile = run.tiles[r][c];
        if (tile) this.tile(tile, c, r, v);
      }
    }
    const g = ctx.createLinearGradient(0, 0, 0, 1.6 * S);
    g.addColorStop(0, 'rgba(226,96,74,0.2)'); g.addColorStop(1, 'rgba(226,96,74,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, COLS * S, 1.6 * S);
    ctx.strokeStyle = COL.grid; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let c = 1; c < COLS; c++) { ctx.moveTo(c * S + 0.5, 0); ctx.lineTo(c * S + 0.5, ROWS * S); }
    for (let r = 1; r < ROWS; r++) { ctx.moveTo(0, r * S + 0.5); ctx.lineTo(COLS * S, r * S + 0.5); }
    ctx.stroke();
    // 배치 가능 칸 표시 (유닛을 골랐거나 끄는 중)
    const picking = (v.selUnit && !v.battle) || (v.drag && v.drag.active);
    if (picking) {
      ctx.fillStyle = 'rgba(233,185,73,0.07)';
      for (let r = FIRST; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        if (run.tiles[r][c] === 'rock' || RD.unitAt(run, c, r)) continue;
        rr(ctx, c * S + S * 0.08, r * S + S * 0.08, S * 0.84, S * 0.84, S * 0.14); ctx.fill();
      }
    }
    if (v.drag && v.drag.active && v.drag.over && v.drag.over.kind === 'cell') {
      const o = v.drag.over, okCell = RD.canPlace(run, o.c, o.r);
      ctx.fillStyle = okCell ? 'rgba(233,185,73,0.28)' : 'rgba(226,96,74,0.28)';
      rr(ctx, o.c * S + 2, o.r * S + 2, S - 4, S - 4, S * 0.14); ctx.fill();
    }
  };

  Renderer.prototype.tile = function (tile, c, r, v) {
    const ctx = this.ctx, S = this.S, x = c * S, y = r * S;
    if (tile === 'rock') {
      ctx.fillStyle = 'rgba(10,10,16,0.5)'; ctx.fillRect(x, y, S, S);
      this.icon('🪨', x + S / 2, y + S / 2, S * 0.52, 0.9);
    } else if (tile === 'high') {
      ctx.fillStyle = 'rgba(214,180,120,0.18)'; ctx.fillRect(x, y, S, S);
      ctx.strokeStyle = 'rgba(214,180,120,0.45)'; ctx.lineWidth = 2;
      ctx.strokeRect(x + 2, y + 2, S - 4, S - 4);
      ctx.fillStyle = 'rgba(214,180,120,0.75)'; ctx.font = '700 ' + Math.round(S * 0.17) + 'px ' + TEXT;
      ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText('▲고지', x + S * 0.07, y + S * 0.06);
    } else if (tile === 'well' || tile === 'shrine') {
      const col = tile === 'well' ? '111,180,255' : '233,185,73';
      const g = ctx.createRadialGradient(x + S / 2, y + S / 2, S * 0.05, x + S / 2, y + S / 2, S * 0.62);
      const pulse = 0.3 + 0.08 * Math.sin(v.t * 2 + c + r);
      g.addColorStop(0, 'rgba(' + col + ',' + pulse + ')'); g.addColorStop(1, 'rgba(' + col + ',0)');
      ctx.fillStyle = g; ctx.fillRect(x, y, S, S);
      this.icon(tile === 'well' ? '💧' : '⛩️', x + S * 0.2, y + S * 0.2, S * 0.24, 0.9);
    } else if (tile === 'swamp') {
      ctx.fillStyle = 'rgba(96,120,48,0.42)'; ctx.fillRect(x, y, S, S);
      this.icon('🌿', x + S * 0.2, y + S * 0.2, S * 0.24, 0.85);
    }
  };

  /* ───────── 길 (준비 단계에는 예고, 전투 중에는 흐리게) ───────── */
  Renderer.prototype.routes = function (v) {
    const ctx = this.ctx, S = this.S, b = v.battle;
    const wave = b ? b.wave : v.run.next;
    if (!wave) return;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, COLS * S, ROWS * S); ctx.clip();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const trace = (rt) => { ctx.beginPath(); rt.pts.forEach((p, i) => { if (i) ctx.lineTo(p[0] * S, p[1] * S); else ctx.moveTo(p[0] * S, p[1] * S); }); };
    for (const rt of wave.routes) {
      if (rt.air) continue;
      trace(rt);
      ctx.strokeStyle = b ? 'rgba(150,118,84,0.2)' : 'rgba(150,118,84,0.42)'; ctx.lineWidth = S * 0.66; ctx.stroke();
      ctx.strokeStyle = b ? 'rgba(96,74,52,0.25)' : 'rgba(96,74,52,0.5)'; ctx.lineWidth = S * 0.5; ctx.stroke();
    }
    if (!b) {
      const flow = (v.t * 1.1) % 1;
      for (const rt of wave.routes) {
        // 흐르는 점선
        trace(rt);
        ctx.setLineDash([S * 0.16, S * 0.26]); ctx.lineDashOffset = -flow * S * 0.42;
        ctx.strokeStyle = rt.air ? 'rgba(143,199,255,0.85)' : 'rgba(226,96,74,0.9)'; ctx.lineWidth = rt.air ? 2 : 2.5; ctx.stroke();
        ctx.setLineDash([]);
        // 방향 화살촉
        const n = rt.pts.length;
        for (let k = 0; k < 3; k++) {
          const f = ((k + flow) / 3) * (n - 2);
          const i = Math.floor(f), p = rt.pts[i], q = rt.pts[i + 1];
          if (!q || p[1] < 0.3 || p[1] > ROWS - 0.2) continue;
          const a = Math.atan2(q[1] - p[1], q[0] - p[0]);
          ctx.save(); ctx.translate((p[0] + (q[0] - p[0]) * (f - i)) * S, (p[1] + (q[1] - p[1]) * (f - i)) * S); ctx.rotate(a);
          ctx.fillStyle = rt.air ? '#8fc7ff' : '#ff8d7a';
          ctx.beginPath(); ctx.moveTo(S * 0.14, 0); ctx.lineTo(-S * 0.08, -S * 0.1); ctx.lineTo(-S * 0.08, S * 0.1); ctx.closePath(); ctx.fill();
          ctx.restore();
        }
      }
    }
    ctx.restore();
    if (b) return;
    // 진입 지점의 몬스터 예고
    const anchors = [];
    for (const rt of wave.routes) {
      if (!rt.info.length) continue;
      let ax = RD.clamp(rt.entry[0], 0.55, COLS - 0.55), ay = RD.clamp(rt.entry[1], 0.34, ROWS - 1);
      for (const o of anchors) if (Math.abs(o[0] - ax) < 1.3 && Math.abs(o[1] - ay) < 0.5) ay += 0.56;
      anchors.push([ax, ay]);
      const n = Math.min(3, rt.info.length);
      const w = n * 0.62 + 0.14;
      const x0 = RD.clamp(ax - w / 2, 0.04, COLS - w - 0.04);
      rr(ctx, x0 * S, (ay - 0.27) * S, w * S, 0.54 * S, S * 0.14);
      ctx.fillStyle = 'rgba(14,16,24,0.82)'; ctx.fill();
      ctx.strokeStyle = rt.air ? 'rgba(143,199,255,0.8)' : 'rgba(226,96,74,0.85)'; ctx.lineWidth = 1.5; ctx.stroke();
      for (let i = 0; i < n; i++) {
        const e = rt.info[i], d = RD.MONSTERS[e.type];
        const cx = (x0 + 0.26 + i * 0.62) * S, cy = ay * S;
        this.icon(d.icon, cx, cy, S * 0.3);
        ctx.font = '700 ' + Math.round(S * 0.17) + 'px ' + TEXT; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillStyle = e.boss || e.elite ? COL.gold : COL.ink;
        ctx.fillText(e.boss ? '보스' : e.elite ? '정예' : String(e.n), cx + S * 0.15, cy + S * 0.08);
      }
    }
  };

  /* ───────── 선택 유닛의 사거리·구역 ───────── */
  Renderer.prototype.rangeOverlay = function (v) {
    const sel = v.selUnit;
    if (!sel || sel.r == null) return;
    const ctx = this.ctx, S = this.S, st = sel.st || v.statsOf(sel);
    const px = (sel.px != null ? sel.px : sel.c + 0.5) * S, py = (sel.py != null ? sel.py : sel.r + 0.5) * S;
    const color = RD.CLASSES[sel.cls].color;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, COLS * S, ROWS * S); ctx.clip();
    ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineWidth = 2;
    const circle = (rad, dash, fill) => {
      ctx.beginPath(); ctx.arc(px, py, rad * S, 0, TAU);
      if (fill) { ctx.globalAlpha = 0.14; ctx.fill(); }
      ctx.globalAlpha = 0.75; ctx.setLineDash(dash ? [6, 5] : []); ctx.stroke(); ctx.setLineDash([]);
    };
    if (st.kind === 'melee') { circle(st.leash + st.range, false, true); if (st.taunt) circle(st.engageR, true, false); }
    else circle(st.range, false, true);
    if (st.lull) circle(st.lull.radius, true, false);
    if (st.aura) {
      const x0 = Math.max(0, sel.c - 1), x1 = Math.min(COLS, sel.c + 2), y0 = Math.max(0, sel.r - 1), y1 = Math.min(ROWS, sel.r + 2);
      ctx.globalAlpha = 0.75; ctx.strokeStyle = '#8ff0e2'; ctx.setLineDash([6, 5]);
      ctx.strokeRect(x0 * S + 1, y0 * S + 1, (x1 - x0) * S - 2, (y1 - y0) * S - 2); ctx.setLineDash([]);
    }
    ctx.restore();
  };

  /* ───────── 성벽·대기석 ───────── */
  Renderer.prototype.gate = function (v) {
    const ctx = this.ctx, S = this.S, y = ROWS * S, h = GATE_H * S, W = COLS * S;
    const hp = v.battle ? v.battle.gateHp : v.run.gateHp, max = v.run.gateMax;
    ctx.fillStyle = COL.stone; ctx.fillRect(0, y, W, h);
    ctx.fillStyle = COL.stoneDark;
    const n = 14, bw = W / n;
    for (let i = 0; i < n; i += 2) ctx.fillRect(i * bw, y, bw, h * 0.22);
    ctx.fillRect(0, y + h - 2, W, 2);
    const bx = S * 0.9, bwid = W - S * 2.1, by = y + h * 0.42, bh = h * 0.34;
    rr(ctx, bx, by, bwid, bh, bh / 2); ctx.fillStyle = 'rgba(10,12,20,0.7)'; ctx.fill();
    const ratio = Math.max(0, hp / max);
    if (ratio > 0) {
      rr(ctx, bx, by, Math.max(bh, bwid * ratio), bh, bh / 2);
      ctx.fillStyle = ratio > 0.5 ? COL.jade : ratio > 0.25 ? COL.gold : COL.ember; ctx.fill();
    }
    this.icon('🏰', S * 0.45, y + h * 0.56, h * 0.62);
    ctx.font = '700 ' + Math.round(h * 0.36) + 'px ' + TEXT; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.fillStyle = COL.ink; ctx.fillText(Math.max(0, Math.ceil(hp)) + '/' + max, W - S * 0.1, y + h * 0.6);
  };

  Renderer.prototype.bench = function (v) {
    const ctx = this.ctx, S = this.S, y = BENCH_Y * S;
    for (let i = 0; i < RD.BENCH; i++) {
      rr(ctx, i * S + S * 0.07, y + S * 0.07, S * 0.86, S * 0.86, S * 0.16);
      ctx.fillStyle = COL.bench; ctx.fill();
      ctx.strokeStyle = 'rgba(154,159,184,0.25)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]); ctx.stroke(); ctx.setLineDash([]);
      if (!RD.benchAt(v.run, i)) {
        ctx.fillStyle = 'rgba(154,159,184,0.3)'; ctx.font = '500 ' + Math.round(S * 0.17) + 'px ' + TEXT;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('대기', (i + 0.5) * S, y + S * 0.5);
      }
    }
    if (v.drag && v.drag.active && v.drag.over && v.drag.over.kind === 'bench' && !v.battle) {
      rr(ctx, v.drag.over.i * S + S * 0.07, y + S * 0.07, S * 0.86, S * 0.86, S * 0.16);
      ctx.fillStyle = 'rgba(233,185,73,0.2)'; ctx.fill();
    }
  };

  /* ───────── 유닛 ───────── */
  Renderer.prototype.unit = function (u, v) {
    const ctx = this.ctx, S = this.S;
    const px = u.x * S, py = u.y * S;
    const sel = v.selId === u.id;
    const battle = !u.prep;
    if (battle && !u.alive) {
      drawHero(ctx, u.cls, px, py, S, { face: u.face, lv: u.lv, spec: u.spec, t: 0, dead: true, seed: u.id });
      return;
    }
    if (battle && u.moving) { // 이동 명령 표시
      ctx.strokeStyle = 'rgba(233,185,73,0.8)'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]);
      ctx.beginPath(); ctx.moveTo(px, py + S * 0.25); ctx.lineTo(u.px * S, u.py * S + S * 0.25); ctx.stroke(); ctx.setLineDash([]);
      ctx.beginPath(); ctx.ellipse(u.px * S, u.py * S + S * 0.3, S * 0.2, S * 0.07, 0, 0, TAU); ctx.stroke();
    }
    if (sel) {
      ctx.strokeStyle = COL.gold; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(px, py + S * 0.3, S * 0.3, S * 0.11, 0, 0, TAU); ctx.stroke();
    }
    if (battle && u.wardT > 0) {
      ctx.strokeStyle = 'rgba(160,220,255,0.85)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(px, py - S * 0.12, S * 0.42, 0, TAU); ctx.stroke();
    }
    const walk = battle && (u.walking || u.moving) ? (v.t * 2.6 + u.id * 0.37) % 1 : null;
    const dur = u.st && (u.st.kind === 'melee') ? 0.22 : 0.25;
    const atk = battle && u.anim > 0 ? Math.min(1, Math.max(0.01, 1 - u.anim / dur)) : 0;
    drawHero(ctx, u.cls, px, py, S, { face: battle ? u.face : 1, walk, atk, aim: u.aim, lv: u.lv, spec: u.spec, t: v.t, seed: u.id });
    if (battle && u.hit > 0) {
      ctx.globalAlpha = Math.min(0.55, u.hit * 4); ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.ellipse(px, py - S * 0.12, S * 0.24, S * 0.4, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
    }
    // 레벨 별
    const sr = S * 0.08, gap = sr * 2.1, x0 = px - ((u.lv - 1) * gap) / 2;
    for (let i = 0; i < u.lv; i++) {
      star(ctx, x0 + i * gap, py + S * 0.44, sr);
      ctx.fillStyle = COL.gold; ctx.fill(); ctx.strokeStyle = COL.line; ctx.lineWidth = 1; ctx.stroke();
    }
    // 전직 표식
    if (u.spec) {
      const bx = px - S * 0.3, by = py - S * 0.3, br = S * 0.13;
      ctx.beginPath(); ctx.arc(bx, by, br, 0, TAU);
      ctx.fillStyle = 'rgba(18,20,31,0.9)'; ctx.fill(); ctx.strokeStyle = COL.gold; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = COL.gold; ctx.font = '700 ' + Math.round(br * 1.25) + 'px ' + TEXT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(RD.SPECS[u.spec].mark, bx, by + br * 0.08);
    }
    if (u.st && u.st.buffed) {
      ctx.font = '700 ' + Math.round(S * 0.2) + 'px ' + TEXT; ctx.fillStyle = '#8ff0e2'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('♪', px + S * 0.32, py - S * 0.34 + Math.sin(v.t * 4 + px) * 1.5);
    }
    if (battle) {
      const ratio = u.hp / u.st.maxHp;
      const top = py - S * (u.cls === 'mage' ? 0.72 : 0.6);
      if (ratio < 0.999) this.bar(px, top, S * 0.62, S * 0.065, ratio, ratio > 0.5 ? COL.jade : ratio > 0.25 ? COL.gold : COL.ember);
      if (u.st.block > 1 && u.load > 0) { // 붙잡은 수
        ctx.font = '700 ' + Math.round(S * 0.15) + 'px ' + TEXT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = u.load >= u.st.block ? '#ff8d7a' : COL.ink;
        ctx.fillText(Math.min(u.load, u.st.block) + '/' + u.st.block, px, top - S * 0.1);
      }
      if (u.stunT > 0) this.icon('💫', px, top - S * 0.08, S * 0.28);
      if (u.poisonT > 0) this.icon('☠️', px - S * 0.3, py + S * 0.2, S * 0.18);
    }
  };

  Renderer.prototype.bar = function (cx, y, w, h, ratio, color) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(10,12,20,0.8)'; ctx.fillRect(cx - w / 2 - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = color; ctx.fillRect(cx - w / 2, y, w * Math.max(0, Math.min(1, ratio)), h);
  };

  /* 끌기: 준비 단계에서는 유닛을 들고, 전투 중에는 이동 명령선을 그린다 */
  Renderer.prototype.dragLayer = function (v) {
    const d = v.drag;
    if (!d || !d.active) return;
    const ctx = this.ctx, S = this.S;
    if (v.battle) {
      const u = v.battle.units.find((x) => x.id === d.unit.id);
      if (!u || !u.alive) return;
      ctx.strokeStyle = COL.gold; ctx.lineWidth = 2.5; ctx.setLineDash([7, 6]);
      ctx.beginPath(); ctx.moveTo(u.x * S, u.y * S); ctx.lineTo(d.x, d.y); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.arc(d.x, d.y, S * 0.09, 0, TAU); ctx.fill();
      return;
    }
    ctx.globalAlpha = 0.9;
    drawHero(ctx, d.unit.cls, d.x, d.y - S * 0.2, S * 1.12, { face: 1, lv: d.unit.lv, spec: d.unit.spec, t: v.t, walk: (v.t * 2.6) % 1, seed: d.unit.id });
    ctx.globalAlpha = 1;
  };

  /* ───────── 몬스터 ───────── */
  Renderer.prototype.monster = function (m, v) {
    const ctx = this.ctx, S = this.S, d = m.def;
    const px = m.x * S;
    let py = m.y * S;
    const size = S * 0.5 * m.size;
    const bob = Math.sin(v.t * (m.flying ? 7 : 9) + m.id) * S * (m.flying ? 0.05 : 0.02);
    const fly = m.flying ? S * 0.24 : 0;
    if (m.anim > 0) py += Math.sin((m.anim / 0.18) * Math.PI) * S * 0.06;
    ctx.fillStyle = 'rgba(0,0,0,' + (m.flying ? 0.2 : 0.34) + ')';
    ctx.beginPath(); ctx.ellipse(px, py + size * 0.5, size * (m.flying ? 0.35 : 0.5), size * 0.16, 0, 0, TAU); ctx.fill();
    if (m.elite || m.boss) {
      ctx.strokeStyle = COL.gold; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(px, py + size * 0.5, size * 0.62, size * 0.22, 0, 0, TAU); ctx.stroke();
    }
    if (v.selMonster === m) {
      ctx.strokeStyle = COL.ember; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(px, py - fly, size * 0.75, 0, TAU); ctx.stroke();
    }
    const scale = m.hit > 0 ? 1.12 : 1;
    this.icon(d.icon, px, py - fly + bob, size * scale, m.stunT > 0 ? 0.5 : 1, m.face === 1);
    if (d.crown) this.icon('👑', px, py - fly - size * 0.62, size * 0.4);
    if (m.slowT > 0) { ctx.strokeStyle = 'rgba(127,212,255,0.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(px, py - fly, size * 0.6, 0, TAU); ctx.stroke(); }
    if (m.burnT > 0) this.icon('🔥', px + size * 0.4, py - fly + size * 0.3, size * 0.42);
    if (m.revived) this.icon('🦴', px - size * 0.45, py - fly + size * 0.35, size * 0.32);
    if (!m.boss) {
      const ratio = m.hp / m.maxHp;
      if (ratio < 0.999 || m.elite) this.bar(px, py - fly - size * 0.72, Math.max(S * 0.34, size * 0.9), S * 0.055, ratio, COL.ember);
    }
  };

  Renderer.prototype.bossBar = function (b) {
    const boss = b.monsters.find((m) => m.alive && m.boss);
    if (!boss) return;
    const ctx = this.ctx, S = this.S, W = COLS * S;
    const w = W * 0.86, x = (W - w) / 2, y = S * 0.1, h = S * 0.22;
    rr(ctx, x - 3, y - 3, w + 6, h + 6, 6); ctx.fillStyle = 'rgba(10,12,20,0.85)'; ctx.fill();
    rr(ctx, x, y, Math.max(4, w * Math.max(0, boss.hp / boss.maxHp)), h, 4); ctx.fillStyle = COL.ember; ctx.fill();
    ctx.font = '700 ' + Math.round(S * 0.17) + 'px ' + TEXT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff'; ctx.fillText(boss.def.name + '  ' + Math.ceil(boss.hp) + ' / ' + Math.ceil(boss.maxHp), W / 2, y + h / 2 + 1);
  };

  /* ───────── 투사체 ───────── */
  Renderer.prototype.projectiles = function (b) {
    const ctx = this.ctx, S = this.S;
    for (const p of b.projs) {
      const x = p.x * S, y = p.y * S, a = p.a || -Math.PI / 2;
      if (p.k === 'arrow' || p.k === 'marrow') {
        const len = S * 0.3;
        ctx.strokeStyle = p.k === 'arrow' ? '#f0e4c0' : '#ff8d7a'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x - Math.cos(a) * len, y - Math.sin(a) * len); ctx.lineTo(x, y); ctx.stroke();
      } else if (p.k === 'note') {
        ctx.font = '700 ' + Math.round(S * 0.28) + 'px ' + TEXT; ctx.fillStyle = '#8ff0e2'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('♪', x, y);
      } else {
        const c = p.k === 'bolt' ? '#7b3fd1' : p.spec === 'pyro' ? '#ff8a3d' : p.spec === 'cryo' ? '#7fd4ff' : '#b388ff';
        const g = ctx.createRadialGradient(x, y, 0, x, y, S * 0.2);
        g.addColorStop(0, '#fff'); g.addColorStop(0.35, c); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, S * 0.2, 0, TAU); ctx.fill();
      }
    }
  };

  /* ───────── 이펙트 ───────── */
  Renderer.prototype.effects = function (b, v) {
    const ctx = this.ctx, S = this.S;
    for (const f of b.fx) {
      const k = f.t / f.d, a = 1 - k, x = f.x * S, y = f.y * S;
      switch (f.k) {
        case 'txt':
          ctx.globalAlpha = Math.min(1, a * 1.6);
          ctx.font = '700 ' + Math.round(S * 0.22) + 'px ' + TEXT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(18,20,31,0.85)';
          ctx.strokeText(f.s, x, y - k * S * 0.5); ctx.fillStyle = f.c; ctx.fillText(f.s, x, y - k * S * 0.5);
          break;
        case 'slash':
          ctx.globalAlpha = a; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.arc(x, y - S * 0.1, f.r * S * 0.85, f.a - 0.9 + k * 0.5, f.a + 0.2 + k * 0.7); ctx.stroke();
          break;
        case 'thrust': {
          const len = f.r * S * Math.min(1, 0.3 + k * 1.6);
          ctx.globalAlpha = a; ctx.strokeStyle = '#ffe2b8'; ctx.lineWidth = 3; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(x + Math.cos(f.a) * S * 0.3, y - S * 0.1 + Math.sin(f.a) * S * 0.3); ctx.lineTo(x + Math.cos(f.a) * len, y - S * 0.1 + Math.sin(f.a) * len); ctx.stroke();
          break;
        }
        case 'whirl':
          ctx.globalAlpha = a * 0.9; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(x, y, f.r * S * 0.9, k * 6, k * 6 + Math.PI * 1.4); ctx.stroke();
          break;
        case 'boom': {
          const r = f.r * S * (0.4 + 0.6 * k);
          const g = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
          g.addColorStop(0, 'rgba(255,240,180,' + a + ')'); g.addColorStop(0.5, 'rgba(255,138,61,' + a * 0.8 + ')'); g.addColorStop(1, 'rgba(226,96,74,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
          break;
        }
        case 'burst':
          ctx.globalAlpha = a * 0.5; ctx.fillStyle = f.c; ctx.beginPath(); ctx.arc(x, y, f.r * S * (0.5 + 0.5 * k), 0, TAU); ctx.fill();
          ctx.globalAlpha = a; ctx.strokeStyle = f.c; ctx.lineWidth = 2; ctx.stroke();
          break;
        case 'ring':
          ctx.globalAlpha = a; ctx.strokeStyle = f.c; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(x, y, f.r * S * (0.3 + 0.7 * k), 0, TAU); ctx.stroke();
          break;
        case 'beam':
          ctx.globalAlpha = a; ctx.strokeStyle = f.c; ctx.lineWidth = 3; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(f.x2 * S, f.y2 * S); ctx.stroke();
          break;
        case 'heal':
          ctx.globalAlpha = a; ctx.fillStyle = '#8dffb0'; ctx.font = '700 ' + Math.round(S * 0.3) + 'px ' + TEXT;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('+', x + S * 0.22, y - S * 0.2 - k * S * 0.35);
          break;
        case 'puff':
          ctx.globalAlpha = a * 0.6; ctx.fillStyle = '#d8d3c4';
          ctx.beginPath(); ctx.arc(x, y, S * 0.3 * (f.s || 1) * (0.5 + k), 0, TAU); ctx.fill();
          break;
        case 'jump':
          ctx.globalAlpha = a; ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.5; ctx.setLineDash([5, 4]);
          ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo((x + f.x2 * S) / 2, Math.min(y, f.y2 * S) - S * 0.8, f.x2 * S, f.y2 * S); ctx.stroke(); ctx.setLineDash([]);
          break;
        case 'leak':
          ctx.globalAlpha = a * 0.5; ctx.fillStyle = COL.ember; ctx.fillRect(0, ROWS * S, COLS * S, GATE_H * S);
          ctx.globalAlpha = a; ctx.font = '700 ' + Math.round(S * 0.3) + 'px ' + TEXT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(18,20,31,0.9)'; ctx.strokeText(f.s, x, y - S * 0.2 - k * S * 0.4);
          ctx.fillStyle = '#ff8d7a'; ctx.fillText(f.s, x, y - S * 0.2 - k * S * 0.4);
          break;
        case 'banner': {
          const al = Math.min(1, k * 6, (1 - k) * 4);
          ctx.globalAlpha = al * 0.75; ctx.fillStyle = 'rgba(12,14,22,0.9)';
          ctx.fillRect(0, ROWS * S * 0.4, COLS * S, S * 0.95);
          ctx.globalAlpha = al; ctx.font = Math.round(S * 0.46) + 'px ' + DISPLAY; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillStyle = f.c || COL.gold; ctx.fillText(f.s, COLS * S / 2, ROWS * S * 0.4 + S * 0.5);
          break;
        }
        default: break;
      }
      ctx.globalAlpha = 1;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);

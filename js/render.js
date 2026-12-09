/* 룰렛 디펜스 — 캔버스 렌더러 (전장, 길, 캐릭터, 몬스터, 이펙트) */
(function (root) {
  'use strict';
  const RD = root.RD;
  const COLS = RD.COLS, ROWS = RD.ROWS;
  const GATE_H = 0.5;
  const BENCH_Y = ROWS + GATE_H + 0.14;
  const TOTAL_H = BENCH_Y + 1.0 + 0.08;
  const TEXT = '"IBM Plex Sans KR","Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",system-ui,sans-serif';
  const DISPLAY = '"Black Han Sans","IBM Plex Sans KR","Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif';
  const TAU = Math.PI * 2;

  const COL = {
    entryA: '#2a1f27', entryB: '#2f232c', fieldA: '#1f2e2d', fieldB: '#223231',
    grid: 'rgba(255,255,255,0.04)', gold: '#e9b949', ember: '#e2604a', jade: '#5cc98f', arcane: '#a58bf0',
    ink: '#ece7da', muted: '#9a9fb8', stone: '#3a4058', stoneDark: '#2a2f45', bench: '#1b1f30',
    line: '#1c1a26', skin: '#f3cfa6', steel: '#c3cedd', wood: '#8a5a2b',
  };

  /* 전직(3레벨)·각성(6레벨)마다 공격 궤적·투사체·오라에 입히는 색 */
  const VC = {
    berserker: '#ff5a4a', blademaster: '#bfe6ff', thorn: '#9be06a', taunt: '#ffd166', sniper: '#9fe8ff', volley: '#c6f08a',
    pyro: '#ff8a3d', cryo: '#7fd4ff', bishop: '#ffe58a', warden: '#a0dcff', dragoon: '#8fc7ff', phalanx: '#ffcf8a',
    warsong: '#ffb347', lullaby: '#b9a6ff', plague: '#c8f06a', enfeeble: '#ff8fc0',
    bloodlust: '#ff4d5e', daunt: '#9fb4ff', deadeye: '#ffd166', skyhunter: '#9fe8ff', focus: '#ff8fc0', cleanse: '#b8fff0',
    sunder: '#ffe9a8', hamstring: '#ff8d7a', anthem: '#ffe9a8', discord: '#ff6b7a', apshot: '#a8c8ff', rapid: '#ff9a3d',
    deephex: '#b06bff', widehex: '#7de0a0',
  };
  const SONG = '#8ff0e2';      // 음유시인의 기본 오라 색
  const AWK_GLOW = '#ff6a55';  // 각성한 유닛의 공격에 붙는 붉은 잔광
  const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; };

  function Renderer(canvas) {
    this.cv = canvas; this.ctx = canvas.getContext('2d');
    this.S = 0; this.dpr = 1; this.tcache = null;
    this.barUp = new Map(); // 겹친 유닛의 체력 막대를 위로 밀어 올린 높이(칸)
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
    this.tcache = null;
  };

  /* 화면 좌표 → 전장 위치 (칸 없이 연속 좌표) */
  Renderer.prototype.hit = function (px, py) {
    const S = this.S, x = px / S, y = py / S;
    if (x < 0 || x >= COLS || y < 0) return null;
    if (y < ROWS) return { kind: 'field', x, y };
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
    if (o.lv >= 4 && !o.dead) { // 고레벨: 발밑에 금빛 기운 (5레벨은 더 밝고 불티가 돈다, 각성한 6·7레벨은 붉게 타오른다)
      const top = o.lv >= 5, aw = o.lv >= RD.AWAKEN_LV, rgb = aw ? '255,112,88' : '233,185,73';
      ctx.save(); ctx.scale(1, 0.36);
      const g = ctx.createRadialGradient(0, 0, S * 0.08, 0, 0, S * (top ? 0.46 : 0.36));
      g.addColorStop(0, 'rgba(' + rgb + ',' + (aw ? 0.62 : top ? 0.5 : 0.28) + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, S * 0.46, 0, TAU); ctx.fill();
      ctx.restore();
      if (top) {
        const ga = ctx.globalAlpha;
        const sparks = o.lv >= RD.MAX_LV ? 5 : 3;
        ctx.fillStyle = aw ? '#ffc0ae' : '#ffe9a8';
        for (let i = 0; i < sparks; i++) {
          const a = t * 1.6 + seed + (i * TAU) / sparks, k = (t * 0.7 + i / sparks + seed) % 1;
          ctx.globalAlpha = ga * 0.85 * (1 - k);
          ctx.beginPath(); ctx.arc(Math.cos(a) * S * 0.3, -k * S * 0.55 + Math.sin(a) * S * 0.05, S * 0.022, 0, TAU); ctx.fill();
        }
        ctx.globalAlpha = ga;
      }
    }
    if (o.dead) { ctx.globalAlpha *= 0.4; ctx.rotate(1.3 * face); ctx.translate(0, -S * 0.08); }
    ctx.scale(face, 1);
    ctx.strokeStyle = COL.line; ctx.lineWidth = lw;

    const robe = cls === 'mage' || cls === 'priest' || cls === 'hexer';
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
    } else if (cls === 'hexer') { // 뼈 목걸이와 허리끈
      ctx.fillStyle = dark; ctx.fillRect(-S * 0.185, -S * 0.12, S * 0.37, S * 0.04);
      ctx.fillStyle = '#efe6cf';
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(-S * 0.075 + i * S * 0.05, -S * 0.34 + Math.sin((i / 3) * Math.PI) * S * 0.035, S * 0.02, 0, TAU); ctx.fill(); ctx.stroke(); }
    } else if (cls === 'engineer') { // 가죽 앞치마와 공구 띠
      ctx.fillStyle = '#6b4a2e'; rr(ctx, -S * 0.1, -S * 0.36, S * 0.2, S * 0.26, S * 0.03); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#3a2a22'; ctx.fillRect(-S * 0.145, -S * 0.22, S * 0.29, S * 0.04);
      ctx.fillStyle = '#aab4c0'; ctx.fillRect(-S * 0.06, -S * 0.2, S * 0.025, S * 0.07); ctx.fillRect(S * 0.02, -S * 0.2, S * 0.025, S * 0.06);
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
    if (cls === 'hexer') { // 짙은 두건 뒷부분
      ctx.fillStyle = '#3a2452';
      ctx.beginPath(); ctx.arc(hx - S * 0.02, hy - S * 0.01, hr * 1.22, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(hx - hr * 1.1, hy - hr * 0.5); ctx.lineTo(hx - hr * 1.8, hy + hr * 0.35); ctx.lineTo(hx - hr * 0.8, hy + hr * 0.55); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = cls === 'guard' ? COL.steel : COL.skin;
    ctx.beginPath(); ctx.arc(hx, hy, cls === 'archer' || cls === 'priest' || cls === 'hexer' ? hr * 0.88 : hr, 0, TAU); ctx.fill(); ctx.stroke();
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
      case 'engineer': // 안전모와 고글
        ctx.fillStyle = '#e9b949';
        ctx.beginPath(); ctx.arc(hx, hy - hr * 0.12, hr * 1.06, Math.PI, TAU); ctx.closePath(); ctx.fill(); ctx.stroke();
        rr(ctx, hx - hr * 1.2, hy - hr * 0.3, hr * 2.6, hr * 0.24, hr * 0.1); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#8fd8ff';
        for (const ex of [0.05, 0.6]) { ctx.beginPath(); ctx.arc(hx + hr * ex, hy - hr * 0.68, hr * 0.22, 0, TAU); ctx.fill(); ctx.stroke(); }
        break;
      case 'hexer': // 두건 앞챙과 뿔 장식
        ctx.fillStyle = '#4a2f6b';
        ctx.beginPath(); ctx.arc(hx - S * 0.005, hy, hr * 1.02, Math.PI * 1.08, Math.PI * 1.9); ctx.lineTo(hx + hr * 0.5, hy - hr * 0.35); ctx.quadraticCurveTo(hx, hy - hr * 0.62, hx - hr * 0.7, hy - hr * 0.3); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#efe6cf';
        for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(hx + sx * hr * 0.45, hy - hr * 0.85); ctx.quadraticCurveTo(hx + sx * hr * 1.0, hy - hr * 1.3, hx + sx * hr * 0.85, hy - hr * 1.85); ctx.quadraticCurveTo(hx + sx * hr * 0.55, hy - hr * 1.3, hx + sx * hr * 0.15, hy - hr * 0.98); ctx.closePath(); ctx.fill(); ctx.stroke(); }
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
      case 'engineer': { // 렌치
        const ang = atk ? -1.7 + atk * 2.4 : -0.5 + Math.sin(t * 2 + seed) * 0.04;
        ctx.save(); ctx.translate(handX, handY); ctx.rotate(ang);
        ctx.fillStyle = '#aab4c0';
        ctx.fillRect(-S * 0.024, -S * 0.27, S * 0.048, S * 0.3); ctx.strokeRect(-S * 0.024, -S * 0.27, S * 0.048, S * 0.3);
        ctx.beginPath(); ctx.arc(0, -S * 0.31, S * 0.07, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#2a2030'; ctx.fillRect(-S * 0.024, -S * 0.39, S * 0.048, S * 0.075);
        ctx.restore();
        hand(handX, handY);
        break;
      }
      case 'mage': case 'priest': case 'hexer': {
        const lift = swing * S * 0.05;
        ctx.strokeStyle = COL.line; ctx.lineWidth = lw * 3.2;
        ctx.beginPath(); ctx.moveTo(handX, -S * 0.02); ctx.lineTo(handX + S * 0.02, -S * 0.72 - lift); ctx.stroke();
        ctx.strokeStyle = cls === 'mage' ? COL.wood : cls === 'hexer' ? '#d8d2c4' : '#e9d9a6'; ctx.lineWidth = lw * 1.8;
        ctx.beginPath(); ctx.moveTo(handX, -S * 0.02); ctx.lineTo(handX + S * 0.02, -S * 0.72 - lift); ctx.stroke();
        ctx.strokeStyle = COL.line; ctx.lineWidth = lw;
        const ox = handX + S * 0.02, oy = -S * 0.78 - lift;
        if (cls === 'mage' || cls === 'hexer') {
          const oc = cls === 'hexer' ? (o.spec === 'plague' ? '#c8f06a' : o.spec === 'enfeeble' ? '#ff8fc0' : '#9be06a') : o.spec === 'pyro' ? '#ff8a3d' : o.spec === 'cryo' ? '#7fd4ff' : '#c9a6ff';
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

  /* ───────── 전장 미리보기 (룰렛 화면) ─────────
   * 지형·성문 위에, 적이 들어올 수 있는 모든 진입로와 거기서 성문까지의 길을 그린 캔버스를 돌려준다.
   * map: RD.previewMap으로 만든 전장, S: 한 칸의 화면 크기(px) */
  RD.mapPreview = function (map, seed, S) {
    const cv = document.createElement('canvas');
    const r = new Renderer(cv), dpr = 2;
    r.S = S; r.dpr = dpr; r.W = COLS * S; r.H = Math.round((ROWS + GATE_H) * S);
    cv.width = Math.round(r.W * dpr); cv.height = Math.round(r.H * dpr);
    const ctx = r.ctx, v = { run: { seed, map, gateHp: 1, gateMax: 1 }, t: 0.4, battle: null, preview: true };
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    r.terrain(v);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, COLS * S, ROWS * S); ctx.clip();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const paths = map.entrances.map((e) => RD.nav.routeToGoal(map, e.x, e.y, null, false));
    const trace = (pts) => { ctx.beginPath(); pts.forEach((p, i) => { if (i) ctx.lineTo(p[0] * S, p[1] * S); else ctx.moveTo(p[0] * S, p[1] * S); }); };
    for (const pts of paths) { trace(pts); ctx.strokeStyle = 'rgba(226,96,74,0.15)'; ctx.lineWidth = S * 0.6; ctx.stroke(); }
    for (const pts of paths) {
      trace(pts); ctx.setLineDash([S * 0.16, S * 0.26]);
      ctx.strokeStyle = 'rgba(255,125,100,0.95)'; ctx.lineWidth = Math.max(1.5, S * 0.06); ctx.stroke(); ctx.setLineDash([]);
    }
    map.entrances.forEach((e, i) => { // 진입로: 전장 안쪽을 가리키는 붉은 화살표
      const side = e.x < 0 ? 1 : e.x > COLS ? -1 : 0;
      const x = RD.clamp(e.x, 0.34, COLS - 0.34) * S, y = Math.max(0.34, e.y) * S, a = side > 0 ? 0 : side < 0 ? Math.PI : Math.PI / 2, k = S * 0.3;
      ctx.save(); ctx.translate(x, y); ctx.rotate(a);
      ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(-k * 0.7, -k * 0.85); ctx.lineTo(-k * 0.25, 0); ctx.lineTo(-k * 0.7, k * 0.85); ctx.closePath();
      ctx.fillStyle = '#ff7d64'; ctx.fill(); ctx.strokeStyle = '#1c1a26'; ctx.lineWidth = Math.max(1, S * 0.04); ctx.stroke();
      ctx.restore();
    });
    ctx.restore();
    r.gate(v);
    return cv;
  };

  /* ───────── 전체 그리기 ───────── */
  Renderer.prototype.draw = function (v) {
    const ctx = this.ctx, S = this.S, b = v.battle, run = v.run;
    if (!S || !run) return;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.W, this.H);
    ctx.save();
    if (b && b.shake > 0 && !v.reducedMotion) ctx.translate((Math.random() - 0.5) * S * 0.07, (Math.random() - 0.5) * S * 0.07);

    this.terrain(v);
    this.rushZones(v);
    this.routes(v);
    this.fires(v, false);
    this.rangeOverlay(v);
    this.auras(v);
    this.gate(v);
    this.bench(v);

    ctx.save();
    ctx.beginPath(); ctx.rect(0, -S, COLS * S, (ROWS + GATE_H) * S + S); ctx.clip();
    if (b) {
      const list = [], live = b.units.filter((u) => u.alive);
      this.barSlots(live);
      for (const u of b.units) list.push({ y: u.alive ? frontY(u, live, v.selId) : -99, u });
      for (const m of b.monsters) if (m.alive && !m.flying) list.push({ y: m.y, m });
      for (const o of b.barrs) if (o.alive) list.push({ y: o.y + 0.2, o });
      for (const u of run.units) if (u.x != null && RD.isHurt(run, u)) list.push({ y: u.y - 0.02, w: u }); // 부상자: 싸우지 못하고 누워 있다
      for (const rt of b.routes) if (rt.tunnel) this.hole(rt.entry[0], rt.entry[1], v);
      for (const o of b.traps) { if (o.type === 'keg') list.push({ y: o.y + 0.1, t: o }); else this.trap(o, null, v); }
      list.sort((a, z) => a.y - z.y);
      this.zones(b, v);
      this.hazards(b, v, false);
      for (const e of list) {
        if (e.u) this.unit(e.u, v); else if (e.o) this.barricade(e.o, null); else if (e.t) this.trap(e.t, null, v);
        else if (e.w) { drawHero(ctx, e.w.cls, e.w.x * S, e.w.y * S, S, { face: 1, lv: e.w.lv, spec: e.w.spec, t: 0, dead: true, seed: e.w.id }); this.woundBadge(e.w.x * S + S * 0.3, e.w.y * S - S * 0.1); }
        else this.monster(e.m, v);
      }
      this.stackBadges(live);
      for (const m of b.monsters) if (m.alive && m.flying) this.monster(m, v);
      this.hazards(b, v, true);
      this.fires(v, true);
      if (b.stasisT > 0) { ctx.fillStyle = 'rgba(150,200,255,' + Math.min(0.14, b.stasisT * 0.1) + ')'; ctx.fillRect(0, 0, COLS * S, ROWS * S); }
      if (v.aim) this.aim(v.aim, v);
      this.projectiles(b);
      this.effects(b, v);
      this.bossBar(b);
    } else {
      const list = [], placed = run.units.filter((u) => u.x != null && !(v.drag && v.drag.unit === u && v.drag.active));
      for (const u of placed) list.push({ y: frontY(u, placed, v.selId), u });
      for (const o of run.barricades) if (!(v.drag && v.drag.barr === o && v.drag.active)) list.push({ y: (o.gy + 1) * 0.5 + 0.2, o });
      for (const o of run.traps) {
        if (v.drag && v.drag.trap === o && v.drag.active) continue;
        if (o.type === 'keg') list.push({ y: o.y + 0.1, t: o }); else this.trap(o, v.selTrap === o.id ? 'sel' : null, v);
      }
      list.sort((a, z) => a.y - z.y);
      for (const e of list) {
        if (e.o) { // 적이 부수고 지나갈 바리케이드에는 경고를 띄운다
          const cx = (e.o.gx + 1) * 0.5, cy = (e.o.gy + 1) * 0.5;
          const warn = run.next.routes.some((rt) => (rt.breach && pathNear(rt.pts, cx, cy, 0.62)) || (rt.siege && pathNear(rt.siege, cx, cy, 0.62)));
          this.barricade({ x: cx, y: cy, warn }, v.selBarr === e.o.id ? 'sel' : null);
        } else if (e.t) this.trap(e.t, v.selTrap === e.t.id ? 'sel' : null, v);
        else { const u = e.u; this.unit({ ref: u, id: u.id, cls: u.cls, lv: u.lv, spec: u.spec, awk: u.awk, x: u.x, y: u.y, alive: true, st: v.statsOf(u), prep: true, hurt: RD.isHurt(run, u) }, v); }
      }
      this.stackBadges(placed);
      if (v.ghost) { // 놓을 자리 미리 보기
        if (v.ghost.trap) this.trap({ type: v.ghost.trap, x: v.ghost.x, y: v.ghost.y }, v.ghost.ok ? 'ok' : 'bad', v);
        else this.barricade(v.ghost, v.ghost.ok ? 'ok' : 'bad');
      }
    }
    ctx.restore();

    for (const u of run.units) {
      if (u.bench == null || (v.drag && v.drag.unit === u && v.drag.active)) continue;
      this.unit({ ref: u, id: u.id, cls: u.cls, lv: u.lv, spec: u.spec, awk: u.awk, x: u.bench + 0.5, y: BENCH_Y + 0.5, alive: true, prep: true, benched: true, hurt: RD.isHurt(run, u) }, v);
    }
    this.dragLayer(v);
    ctx.restore();
  };

  /* ───────── 지형 (한 번 그려 두고 재사용) ───────── */
  Renderer.prototype.terrain = function (v) {
    const ctx = this.ctx, S = this.S, run = v.run;
    const key = run.seed + '|' + S + '|' + this.dpr;
    if (!this.tcache || this.tcache.key !== key) this.tcache = { key, cv: this.buildTerrain(run) };
    ctx.drawImage(this.tcache.cv, 0, 0, COLS * S, ROWS * S);
    for (const s of run.map.spots) { // 마력샘·성소: 바닥에 새겨진 마법진
      const col = s.type === 'well' ? '120,190,255' : '240,196,90';
      const x = s.x * S, y = s.y * S, r = S * 0.42, pulse = 0.5 + 0.5 * Math.sin(v.t * 2 + s.x * 3);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r * 1.5);
      g.addColorStop(0, 'rgba(' + col + ',' + (0.2 + 0.12 * pulse) + ')'); g.addColorStop(1, 'rgba(' + col + ',0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 1.5, 0, TAU); ctx.fill();
      ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.62);
      ctx.strokeStyle = 'rgba(' + col + ',0.9)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
      ctx.lineWidth = 1.2; ctx.setLineDash([r * 0.3, r * 0.2]); ctx.lineDashOffset = v.t * 6;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.72, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      ctx.rotate(v.t * 0.3);
      ctx.beginPath();
      const n = s.type === 'well' ? 3 : 4;
      for (let i = 0; i <= n; i++) { const a = (i / n) * TAU; if (i) ctx.lineTo(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72); else ctx.moveTo(r * 0.72, 0); }
      ctx.stroke();
      ctx.restore();
    }
  };

  /* 격자 영역의 윤곽을 닫힌 고리들로 뽑는다. 바깥은 가장자리 값을 이어 붙여 화면 끝에서 끊기지 않게 한다. */
  function contours(GW, GH, test) {
    const f = (x, y) => test(Math.max(0, Math.min(GW - 1, x)), Math.max(0, Math.min(GH - 1, y)));
    const edges = new Map();
    const add = (x0, y0, x1, y1) => { const k = x0 + ',' + y0; if (!edges.has(k)) edges.set(k, []); edges.get(k).push([x1, y1]); };
    for (let y = -1; y <= GH; y++) for (let x = -1; x <= GW; x++) {
      if (!f(x, y)) continue;
      if (!f(x, y - 1) && y > -1) add(x, y, x + 1, y);
      if (!f(x + 1, y) && x < GW) add(x + 1, y, x + 1, y + 1);
      if (!f(x, y + 1) && y < GH) add(x + 1, y + 1, x, y + 1);
      if (!f(x - 1, y) && x > -1) add(x, y + 1, x, y);
    }
    // 바깥 테두리를 닫는다
    for (let y = -1; y <= GH; y++) for (let x = -1; x <= GW; x++) {
      if (!f(x, y)) continue;
      if (y === -1) add(x, y, x + 1, y);
      if (x === GW) add(x + 1, y, x + 1, y + 1);
      if (y === GH) add(x + 1, y + 1, x, y + 1);
      if (x === -1) add(x, y + 1, x, y);
    }
    const loops = [];
    for (const k of Array.from(edges.keys())) {
      const list = edges.get(k);
      while (list.length) {
        const start = k.split(',').map(Number);
        let prev = start, cur = list.pop(), guard = 0;
        const loop = [start];
        while ((cur[0] !== start[0] || cur[1] !== start[1]) && guard++ < 6000) {
          loop.push(cur);
          const outs = edges.get(cur[0] + ',' + cur[1]);
          if (!outs || !outs.length) break;
          let pick = 0;
          if (outs.length > 1) { // 갈림에서는 안쪽(오른쪽)으로 도는 변을 고른다
            const dx = cur[0] - prev[0], dy = cur[1] - prev[1];
            pick = outs.findIndex((n) => n[0] - cur[0] === -dy && n[1] - cur[1] === dx);
            if (pick < 0) pick = 0;
          }
          prev = cur; cur = outs.splice(pick, 1)[0];
        }
        if (loop.length >= 4) loops.push(loop);
      }
    }
    return loops;
  }
  /* 꼭짓점을 조금 흔들고 모서리를 깎아 자연스러운 윤곽으로 */
  function organic(loops, rng, jitter, iters) {
    return loops.map((loop) => {
      let pts = loop.map((p) => [p[0] + (rng() - 0.5) * jitter, p[1] + (rng() - 0.5) * jitter]);
      for (let k = 0; k < iters; k++) {
        const out = [];
        for (let i = 0; i < pts.length; i++) {
          const a = pts[i], b = pts[(i + 1) % pts.length];
          out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
        }
        pts = out;
      }
      return pts;
    });
  }
  function trace(c, loops, u, dx, dy) {
    c.beginPath();
    for (const loop of loops) {
      loop.forEach((p, i) => { const x = p[0] * u + (dx || 0), y = p[1] * u + (dy || 0); if (i) c.lineTo(x, y); else c.moveTo(x, y); });
      c.closePath();
    }
  }
  function boulder(c, x, y, r, rng) {
    const n = 7, pts = [];
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU + rng() * 0.4, r2 = r * (0.78 + rng() * 0.3); pts.push([x + Math.cos(a) * r2, y - r * 0.3 + Math.sin(a) * r2 * 0.78]); }
    c.fillStyle = 'rgba(0,0,0,0.34)'; c.beginPath(); c.ellipse(x + r * 0.12, y + r * 0.38, r * 0.98, r * 0.3, 0, 0, TAU); c.fill();
    const path = () => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); };
    path(); c.fillStyle = '#727888'; c.fill();
    c.save(); path(); c.clip();
    c.fillStyle = '#a3a9b8'; c.beginPath(); c.arc(x - r * 0.35, y - r * 0.85, r * 0.8, 0, TAU); c.fill();
    c.fillStyle = 'rgba(62,66,80,0.85)'; c.beginPath(); c.arc(x + r * 0.55, y + r * 0.45, r * 0.75, 0, TAU); c.fill();
    c.restore();
    path(); c.strokeStyle = '#22242e'; c.lineWidth = 1.3; c.lineJoin = 'round'; c.stroke();
    c.strokeStyle = 'rgba(34,36,46,0.5)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x - r * 0.1, y - r * 0.5); c.lineTo(x + r * 0.15, y - r * 0.05); c.lineTo(x, y + r * 0.2); c.stroke();
  }
  function tree(c, x, y, r, rng, pine) {
    c.fillStyle = 'rgba(0,0,0,0.33)'; c.beginPath(); c.ellipse(x + r * 0.2, y + r * 0.5, r * 0.95, r * 0.3, 0, 0, TAU); c.fill();
    c.fillStyle = '#4a3526'; c.fillRect(x - r * 0.1, y + r * 0.05, r * 0.2, r * 0.45);
    c.lineJoin = 'round'; c.strokeStyle = '#10241a'; c.lineWidth = 1.3;
    if (pine) {
      const tiers = [['#1f4a34', 1.0, 0.25], ['#2a6144', 0.8, -0.3], ['#3a7d55', 0.56, -0.8]];
      for (const [col, w, oy] of tiers) {
        c.fillStyle = col; c.beginPath(); c.moveTo(x - r * w, y + r * oy); c.lineTo(x, y + r * (oy - 0.95)); c.lineTo(x + r * w, y + r * oy); c.closePath(); c.fill(); c.stroke();
      }
      return;
    }
    const cy = y - r * 0.45;
    const lumps = [[0, 0, 1], [-0.55, 0.2, 0.62], [0.55, 0.22, 0.6], [0.1, -0.5, 0.66]];
    c.fillStyle = '#1d4631';
    for (const [lx, ly, lr] of lumps) { c.beginPath(); c.arc(x + lx * r, cy + ly * r, r * lr, 0, TAU); c.fill(); c.stroke(); }
    for (const [lx, ly, lr] of lumps) { c.beginPath(); c.arc(x + lx * r, cy + ly * r, r * lr - 1, 0, TAU); c.fill(); }
    c.fillStyle = '#2b6644';
    for (const [lx, ly, lr] of lumps) { c.beginPath(); c.arc(x + lx * r - r * 0.1, cy + ly * r - r * 0.12, r * lr * 0.74, 0, TAU); c.fill(); }
    c.fillStyle = '#3f8858';
    for (const [lx, ly, lr] of lumps) { c.beginPath(); c.arc(x + lx * r - r * 0.2, cy + ly * r - r * 0.26, r * lr * 0.4, 0, TAU); c.fill(); }
  }

  Renderer.prototype.buildTerrain = function (run) {
    const S = this.S, dpr = this.dpr, map = run.map;
    const { GW, GH, CS } = RD.GRID, Kd = RD.TERRAIN;
    const cv = document.createElement('canvas');
    cv.width = Math.round(COLS * S * dpr); cv.height = Math.round(ROWS * S * dpr);
    const c = cv.getContext('2d');
    c.scale(dpr, dpr);
    const rng = RD.makeRng((run.seed ^ 0x9e3779b9) >>> 0), u = S * CS, W = COLS * S, Hh = ROWS * S;
    const R = (a, b) => a + rng() * (b - a);
    const at = (gx, gy) => gy * GW + gx;
    const is = (k) => (gx, gy) => map.blk[at(gx, gy)] === k;
    const walk = (x, y) => !RD.nav.blockedAt(map, x / S, y / S);
    const cells = (test, fn) => { for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) if (test(gx, gy)) fn(gx * u, gy * u, gx, gy); };
    c.lineCap = 'round'; c.lineJoin = 'round';

    // ── 바닥: 어두운 풀밭
    let g = c.createLinearGradient(0, 0, 0, Hh);
    g.addColorStop(0, '#21332e'); g.addColorStop(1, '#273d34');
    c.fillStyle = g; c.fillRect(0, 0, W, Hh);
    for (let i = 0; i < 46; i++) {
      c.fillStyle = i % 2 ? 'rgba(16,28,24,0.26)' : 'rgba(78,112,84,0.1)';
      c.beginPath(); c.ellipse(R(0, W), R(0, Hh), S * R(0.5, 1.4), S * R(0.25, 0.7), R(0, 3), 0, TAU); c.fill();
    }
    const blades = ['#34513f', '#2c4636', '#3e5f49'];
    for (let i = 0; i < COLS * ROWS * 6; i++) {
      const x = R(0, W), y = R(0, Hh);
      if (!walk(x, y)) continue;
      c.strokeStyle = blades[i % 3]; c.lineWidth = 1.2;
      c.beginPath();
      for (let k = -1; k <= 1; k++) { c.moveTo(x + k * 2, y); c.lineTo(x + k * 3.6, y - S * R(0.05, 0.11)); }
      c.stroke();
    }
    for (let i = 0; i < 70; i++) { c.fillStyle = 'rgba(150,160,158,0.2)'; c.beginPath(); c.ellipse(R(0, W), R(0, Hh), R(1.5, 3.2), R(1, 2), 0, 0, TAU); c.fill(); }
    for (let i = 0; i < 30; i++) { c.fillStyle = i % 3 ? 'rgba(226,214,150,0.55)' : 'rgba(210,170,220,0.5)'; c.beginPath(); c.arc(R(0, W), R(0, Hh), 1.4, 0, TAU); c.fill(); }

    // ── 늪
    let loops = organic(contours(GW, GH, (x, y) => map.swamp[at(x, y)] === 1), rng, 0.5, 2);
    if (loops.length) {
      trace(c, loops, u); c.strokeStyle = 'rgba(50,66,38,0.45)'; c.lineWidth = u * 0.5; c.stroke();
      c.fillStyle = 'rgba(50,66,38,0.92)'; c.fill('evenodd');
      c.save(); trace(c, loops, u); c.clip('evenodd');
      cells((x, y) => map.swamp[at(x, y)] === 1, (x, y) => {
        c.fillStyle = 'rgba(28,42,28,0.5)'; c.beginPath(); c.ellipse(x + R(0, u), y + R(0, u), u * R(0.25, 0.5), u * R(0.15, 0.3), R(0, 3), 0, TAU); c.fill();
        if (rng() < 0.35) { c.fillStyle = 'rgba(46,92,96,0.55)'; c.beginPath(); c.ellipse(x + R(0, u), y + R(0, u), u * R(0.2, 0.36), u * R(0.1, 0.18), 0, 0, TAU); c.fill(); }
      });
      c.restore();
      cells((x, y) => map.swamp[at(x, y)] === 1, (x, y) => { // 부들
        if (rng() > 0.4) return;
        const rx = x + R(0.2, 0.8) * u, ry = y + R(0.4, 0.9) * u;
        for (let k = -1; k <= 1; k++) {
          const tx = rx + k * u * 0.14, ty = ry - u * R(0.4, 0.62);
          c.strokeStyle = '#8fa04c'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(rx + k * 2, ry); c.lineTo(tx, ty); c.stroke();
          if (k) { c.strokeStyle = '#6b4a2e'; c.lineWidth = 3; c.beginPath(); c.moveTo(tx, ty); c.lineTo(tx, ty + u * 0.14); c.stroke(); }
        }
      });
    }

    // ── 고지대: 살짝 솟은 둔덕
    loops = organic(contours(GW, GH, (x, y) => map.high[at(x, y)] === 1), rng, 0.3, 2);
    if (loops.length) {
      trace(c, loops, u, 0, u * 0.3); c.fillStyle = '#15221c'; c.fill('evenodd');
      trace(c, loops, u); c.fillStyle = '#365440'; c.fill('evenodd');
      c.save(); trace(c, loops, u); c.clip('evenodd');
      c.strokeStyle = 'rgba(140,186,140,0.16)'; c.lineWidth = 1.2;
      for (let d = -Hh; d < W; d += u * 0.55) { c.beginPath(); c.moveTo(d, 0); c.lineTo(d + Hh, Hh); c.stroke(); }
      trace(c, loops, u); c.strokeStyle = 'rgba(150,200,150,0.5)'; c.lineWidth = 4; c.stroke();
      c.restore();
      trace(c, loops, u); c.strokeStyle = '#1a2a20'; c.lineWidth = 1.3; c.stroke();
    }

    // ── 물
    loops = organic(contours(GW, GH, is(Kd.water)), rng, 0.45, 2);
    if (loops.length) {
      trace(c, loops, u); c.strokeStyle = '#4b4a38'; c.lineWidth = u * 0.6; c.stroke();
      trace(c, loops, u); c.strokeStyle = '#5d5b45'; c.lineWidth = u * 0.28; c.stroke();
      g = c.createLinearGradient(0, 0, 0, Hh); g.addColorStop(0, '#1d5876'); g.addColorStop(1, '#16445e');
      trace(c, loops, u); c.fillStyle = g; c.fill('evenodd');
      c.save(); trace(c, loops, u); c.clip('evenodd');
      trace(c, loops, u, 0, 4); c.strokeStyle = 'rgba(6,20,34,0.45)'; c.lineWidth = 7; c.stroke();
      cells(is(Kd.water), (x, y) => {
        c.fillStyle = 'rgba(10,32,52,0.3)'; c.beginPath(); c.ellipse(x + R(0, u), y + R(0, u), u * R(0.3, 0.6), u * R(0.18, 0.3), 0, 0, TAU); c.fill();
        c.strokeStyle = 'rgba(170,222,240,0.4)'; c.lineWidth = 1.4;
        c.beginPath(); c.arc(x + R(0.2, 0.8) * u, y + R(0.3, 0.9) * u, u * R(0.16, 0.3), Math.PI * 1.15, Math.PI * 1.85); c.stroke();
        if (rng() < 0.16) { // 수련 잎
          const lx = x + R(0.2, 0.8) * u, ly = y + R(0.2, 0.8) * u, lr = u * R(0.13, 0.19);
          c.fillStyle = '#3f8a52'; c.strokeStyle = '#1c4631'; c.lineWidth = 1;
          c.beginPath(); c.moveTo(lx, ly); c.arc(lx, ly, lr, 0.4, TAU - 0.2); c.closePath(); c.fill(); c.stroke();
        }
      });
      c.restore();
    }

    // ── 숲과 바위가 앉은 자리
    loops = organic(contours(GW, GH, is(Kd.tree)), rng, 0.5, 2);
    if (loops.length) { trace(c, loops, u); c.strokeStyle = 'rgba(20,36,28,0.5)'; c.lineWidth = u * 0.4; c.stroke(); c.fillStyle = '#16271f'; c.fill('evenodd'); }
    loops = organic(contours(GW, GH, is(Kd.rock)), rng, 0.4, 2);
    if (loops.length) { trace(c, loops, u); c.fillStyle = 'rgba(26,30,34,0.5)'; c.fill('evenodd'); }

    // ── 절벽: 윗면 + 남쪽으로 드러난 벼랑
    loops = organic(contours(GW, GH, is(Kd.cliff)), rng, 0.4, 2);
    if (loops.length) {
      const h = u * 0.62;
      trace(c, loops, u, 0, h + u * 0.16); c.fillStyle = 'rgba(0,0,0,0.3)'; c.fill('evenodd');
      g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#6a4838'); g.addColorStop(1, '#2f1f1a');
      trace(c, loops, u, 0, h); c.fillStyle = '#3d2921'; c.fill('evenodd');
      c.save(); trace(c, loops, u, 0, h); c.clip('evenodd');
      c.strokeStyle = 'rgba(20,12,10,0.4)'; c.lineWidth = 1.2;
      for (let x = R(0, u); x < W; x += u * R(0.25, 0.5)) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + R(-3, 3), Hh); c.stroke(); }
      c.restore();
      trace(c, loops, u); c.fillStyle = '#7f5f4c'; c.fill('evenodd');
      c.save(); trace(c, loops, u); c.clip('evenodd');
      cells(is(Kd.cliff), (x, y) => {
        for (let k = 0; k < 2; k++) {
          c.fillStyle = rng() < 0.5 ? 'rgba(150,116,94,0.5)' : 'rgba(92,64,50,0.5)';
          c.beginPath(); c.ellipse(x + R(0, u), y + R(0, u), u * R(0.12, 0.34), u * R(0.08, 0.2), R(0, 3), 0, TAU); c.fill();
        }
        if (rng() < 0.3) { c.strokeStyle = 'rgba(50,32,26,0.55)'; c.lineWidth = 1; const cx = x + R(0, u), cy = y + R(0, u); c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + R(-0.3, 0.3) * u, cy + R(0.1, 0.4) * u); c.lineTo(cx + R(-0.4, 0.4) * u, cy + R(0.3, 0.6) * u); c.stroke(); }
      });
      trace(c, loops, u); c.strokeStyle = 'rgba(206,164,134,0.6)'; c.lineWidth = 4; c.stroke();
      c.restore();
      trace(c, loops, u); c.strokeStyle = '#2a1b16'; c.lineWidth = 1.4; c.stroke();
    }

    // ── 성벽: 돌로 쌓은 벽 (윗면 + 정면)
    loops = contours(GW, GH, is(Kd.wall));
    if (loops.length) {
      const h = u * 0.62;
      trace(c, loops, u, 0, h + u * 0.14); c.fillStyle = 'rgba(0,0,0,0.3)'; c.fill('evenodd');
      trace(c, loops, u, 0, h); c.fillStyle = '#434859'; c.fill('evenodd');
      c.save(); trace(c, loops, u, 0, h); c.clip('evenodd');
      c.strokeStyle = 'rgba(22,24,34,0.55)'; c.lineWidth = 1;
      for (let gy = 0; gy <= GH; gy++) for (let k = 1; k <= 2; k++) {
        const yy = (gy + 1) * u + h * (k / 3); // 정면의 가로 줄눈
        c.beginPath(); c.moveTo(0, yy); c.lineTo(W, yy); c.stroke();
        for (let x = (k % 2) * u * 0.25; x < W; x += u * 0.5) { c.beginPath(); c.moveTo(x, yy - h / 3); c.lineTo(x, yy); c.stroke(); }
      }
      c.restore();
      trace(c, loops, u); c.fillStyle = '#7a8195'; c.fill('evenodd');
      c.save(); trace(c, loops, u); c.clip('evenodd');
      cells(is(Kd.wall), (x, y, gx, gy) => {
        c.strokeStyle = 'rgba(40,44,58,0.5)'; c.lineWidth = 1;
        const off = gy % 2 ? u * 0.5 : 0;
        c.beginPath(); c.moveTo(x, y + u * 0.5); c.lineTo(x + u, y + u * 0.5); c.moveTo(x + off * 0.5 + u * 0.25, y); c.lineTo(x + off * 0.5 + u * 0.25, y + u * 0.5); c.moveTo(x + u * 0.75 - off * 0.5, y + u * 0.5); c.lineTo(x + u * 0.75 - off * 0.5, y + u); c.stroke();
        if (rng() < 0.3) { c.fillStyle = 'rgba(86,130,84,0.4)'; c.beginPath(); c.ellipse(x + R(0, u), y + R(0, u), u * R(0.15, 0.3), u * R(0.1, 0.18), R(0, 3), 0, TAU); c.fill(); }
      });
      trace(c, loops, u); c.strokeStyle = 'rgba(170,178,200,0.6)'; c.lineWidth = 3; c.stroke();
      c.restore();
      trace(c, loops, u); c.strokeStyle = '#1e2029'; c.lineWidth = 1.4; c.stroke();
      // 무너진 끝자락의 돌 부스러기
      cells(is(Kd.wall), (x, y, gx, gy) => {
        for (const sx of [-1, 1]) {
          const nx = gx + sx;
          if (nx < 0 || nx >= GW || map.blk[at(nx, gy)] !== 0 || rng() > 0.7) continue;
          for (let k = 0; k < 2; k++) boulder(c, x + u / 2 + sx * u * R(0.6, 0.95), y + u * R(0.5, 1.1), u * R(0.1, 0.17), rng);
        }
      });
    }

    // ── 바위와 나무: 뒤쪽부터 그려 앞의 것이 가리게 한다
    const objs = [];
    cells(is(Kd.rock), (x, y) => {
      objs.push({ y: y + u * 0.6, f: () => boulder(c, x + u * R(0.35, 0.65), y + u * R(0.5, 0.7), u * R(0.42, 0.56), rng) });
      if (rng() < 0.5) objs.push({ y: y + u * 0.9, f: () => boulder(c, x + u * R(0.1, 0.9), y + u * R(0.8, 1.0), u * R(0.18, 0.28), rng) });
    });
    cells(is(Kd.tree), (x, y) => {
      const pine = rng() < 0.3;
      objs.push({ y: y + u * 0.5, f: () => tree(c, x + u * R(0.3, 0.7), y + u * R(0.45, 0.75), u * R(0.46, 0.6), rng, pine) });
      if (rng() < 0.55) objs.push({ y: y + u * 0.95, f: () => tree(c, x + u * R(0.05, 0.95), y + u * R(0.85, 1.05), u * R(0.34, 0.44), rng, rng() < 0.3) });
    });
    objs.sort((a, b) => a.y - b.y);
    for (const o of objs) o.f();

    // ── 적이 들어오는 쪽의 붉은 기운, 가장자리 어둠
    g = c.createLinearGradient(0, 0, 0, 1.3 * S);
    g.addColorStop(0, 'rgba(226,96,74,0.24)'); g.addColorStop(1, 'rgba(226,96,74,0)');
    c.fillStyle = g; c.fillRect(0, 0, W, 1.3 * S);
    g = c.createRadialGradient(W / 2, Hh / 2, Math.min(W, Hh) * 0.42, W / 2, Hh / 2, Math.max(W, Hh) * 0.72);
    g.addColorStop(0, 'rgba(8,10,16,0)'); g.addColorStop(1, 'rgba(8,10,16,0.42)');
    c.fillStyle = g; c.fillRect(0, 0, W, Hh);
    return cv;
  };

  /* ───────── 길 예고: 지형이 정한 최적 경로 ───────── */
  /* 진입 돌격 구역: 진입 지점 둘레의 붉은 땅. 이 안의 적은 빠르고, 덜 다치고, 붙잡히지 않는다 */
  Renderer.prototype.rushZones = function (v) {
    const ctx = this.ctx, S = this.S, b = v.battle;
    const wave = b ? b.wave : v.run.next;
    if (!wave) return;
    const R = RD.TUNE.rush.r * S, k = b ? 0.8 : 1.15; // 전투 중에는 옅게
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, COLS * S, ROWS * S); ctx.clip();
    const seen = [];
    for (const rt of wave.routes) {
      if (rt.air || rt.tunnel) continue;
      const ex = rt.entry[0], ey = rt.entry[1];
      if (seen.some((p) => p[0] === ex && p[1] === ey)) continue;
      seen.push([ex, ey]);
      const g = ctx.createRadialGradient(ex * S, ey * S, R * 0.2, ex * S, ey * S, R);
      g.addColorStop(0, 'rgba(226,96,74,' + 0.3 * k + ')'); g.addColorStop(0.85, 'rgba(226,96,74,' + 0.13 * k + ')'); g.addColorStop(1, 'rgba(226,96,74,' + 0.07 * k + ')');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ex * S, ey * S, R, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,125,100,' + 0.6 * k + ')'; ctx.lineWidth = 1.5;
      ctx.setLineDash([S * 0.1, S * 0.14]); ctx.lineDashOffset = v.reducedMotion ? 0 : -v.t * S * 0.12;
      ctx.beginPath(); ctx.arc(ex * S, ey * S, R, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      if (!b) { // 준비 단계: 구역 이름표를 테두리 안쪽, 전장 한가운데를 향한 자리에
        const dx = COLS / 2 - ex, dy = ROWS / 2 - ey, dl = Math.hypot(dx, dy) || 1;
        const lx = RD.clamp(ex + (dx / dl) * (RD.TUNE.rush.r - 0.3), 0.7, COLS - 0.7), ly = ey + (dy / dl) * (RD.TUNE.rush.r - 0.3);
        ctx.font = '600 ' + Math.round(S * 0.17) + 'px ' + TEXT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(14,16,24,0.75)'; ctx.strokeText('돌격 구역', lx * S, ly * S);
        ctx.fillStyle = 'rgba(255,179,164,0.95)'; ctx.fillText('돌격 구역', lx * S, ly * S);
      }
    }
    ctx.restore();
  };

  Renderer.prototype.routes = function (v) {
    const ctx = this.ctx, S = this.S, b = v.battle;
    const wave = b ? b.wave : v.run.next;
    if (!wave || b) return;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, COLS * S, ROWS * S); ctx.clip();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const trace = (rt) => { ctx.beginPath(); rt.pts.forEach((p, i) => { if (i) ctx.lineTo(p[0] * S, p[1] * S); else ctx.moveTo(p[0] * S, p[1] * S); }); };
    const hunt = !!wave.bonus; // 황금 사냥: 달아나는 길은 금빛으로 그린다
    for (const rt of wave.routes) {
      if (rt.air) continue;
      trace(rt); ctx.strokeStyle = hunt ? 'rgba(242,207,99,0.16)' : 'rgba(226,96,74,0.16)'; ctx.lineWidth = S * 0.6; ctx.stroke();
    }
    const flow = (v.t * 1.1) % 1;
    for (const rt of wave.routes) {
      trace(rt);
      ctx.setLineDash([S * 0.16, S * 0.26]); ctx.lineDashOffset = -flow * S * 0.42;
      ctx.strokeStyle = rt.air ? 'rgba(143,199,255,0.9)' : hunt ? 'rgba(255,214,102,0.95)' : 'rgba(255,125,100,0.95)'; ctx.lineWidth = rt.air ? 2 : 2.5; ctx.stroke();
      ctx.setLineDash([]);
      // 길을 따라 흐르는 화살촉
      let total = 0; const seg = [];
      for (let i = 0; i < rt.pts.length - 1; i++) { const d = Math.hypot(rt.pts[i + 1][0] - rt.pts[i][0], rt.pts[i + 1][1] - rt.pts[i][1]); seg.push(d); total += d; }
      const n = Math.max(2, Math.round(total / 3));
      for (let k = 0; k < n; k++) {
        let d = ((k + flow) / n) * total, i = 0;
        while (i < seg.length - 1 && d > seg[i]) { d -= seg[i]; i++; }
        const p = rt.pts[i], q = rt.pts[i + 1], f = seg[i] ? d / seg[i] : 0;
        const x = p[0] + (q[0] - p[0]) * f, y = p[1] + (q[1] - p[1]) * f;
        if (y < 0.3 || y > ROWS - 0.2) continue;
        ctx.save(); ctx.translate(x * S, y * S); ctx.rotate(Math.atan2(q[1] - p[1], q[0] - p[0]));
        ctx.fillStyle = rt.air ? '#8fc7ff' : hunt ? '#ffd84a' : '#ff8d7a';
        ctx.beginPath(); ctx.moveTo(S * 0.15, 0); ctx.lineTo(-S * 0.08, -S * 0.11); ctx.lineTo(-S * 0.08, S * 0.11); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    }
    for (const rt of wave.routes) { // 공성추·보스가 바리케이드를 부수며 직진할 길 (예고된 길과 다를 때만, 금빛 점선)
      if (!rt.siege) continue;
      ctx.beginPath(); rt.siege.forEach((p, i) => { if (i) ctx.lineTo(p[0] * S, p[1] * S); else ctx.moveTo(p[0] * S, p[1] * S); });
      ctx.setLineDash([S * 0.02, S * 0.2]); ctx.lineDashOffset = -flow * S * 0.44;
      ctx.strokeStyle = 'rgba(233,185,73,0.95)'; ctx.lineWidth = Math.max(3, S * 0.07); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.restore();
    for (const rt of wave.routes) if (rt.tunnel) this.hole(rt.entry[0], rt.entry[1], v); // 땅굴이 뚫릴 자리
    // 진입 지점의 몬스터 예고
    const anchors = [];
    for (const rt of wave.routes) {
      if (!rt.info.length) continue;
      const ax = RD.clamp(rt.entry[0], 0.55, COLS - 0.55);
      let ay = RD.clamp(rt.tunnel ? rt.entry[1] - 0.7 : rt.entry[1], 0.36, ROWS - 1);
      for (const o of anchors) if (Math.abs(o[0] - ax) < 1.5 && Math.abs(o[1] - ay) < 0.55) ay += 0.62;
      anchors.push([ax, ay]);
      const n = Math.min(3, rt.info.length), w = n * 0.72 + 0.12;
      const x0 = RD.clamp(ax - w / 2, 0.04, COLS - w - 0.04);
      rr(ctx, x0 * S, (ay - 0.3) * S, w * S, 0.6 * S, S * 0.14);
      ctx.fillStyle = 'rgba(14,16,24,0.86)'; ctx.fill();
      ctx.strokeStyle = rt.air ? 'rgba(143,199,255,0.85)' : rt.tunnel ? 'rgba(216,162,74,0.95)' : hunt ? 'rgba(255,214,102,0.95)' : 'rgba(255,125,100,0.9)'; ctx.lineWidth = 1.5; ctx.stroke();
      for (let i = 0; i < n; i++) {
        const e = rt.info[i];
        const cx = (x0 + 0.28 + i * 0.72) * S, cy = ay * S;
        RD.drawMonster(ctx, e.type, cx, cy + S * 0.2, S * 0.56, { face: 1, t: v.t, seed: i });
        ctx.font = '700 ' + Math.round(S * 0.18) + 'px ' + TEXT; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        const loot = !!RD.MONSTERS[e.type].treasure;
        ctx.fillStyle = e.boss || e.elite || loot ? COL.gold : COL.ink;
        ctx.fillText(e.boss ? '보스' : e.elite ? '정예' : loot ? '보물' : String(e.n), cx + S * 0.2, cy + S * 0.1);
      }
    }
  };

  /* 땅굴 구멍: 흙더미에 둘러싸인 어두운 구덩이 */
  Renderer.prototype.hole = function (wx, wy, v) {
    const ctx = this.ctx, S = this.S, x = wx * S, y = wy * S + S * 0.2;
    ctx.save();
    ctx.fillStyle = '#6b4a2e'; ctx.strokeStyle = COL.line; ctx.lineWidth = 1.5;
    for (let i = 0; i < 9; i++) { // 둘레의 흙더미
      const a = (i * TAU) / 9 + 0.3, r = S * 0.36;
      ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.58, S * 0.13, S * 0.09, 0, 0, TAU); ctx.fill(); ctx.stroke();
    }
    const g = ctx.createRadialGradient(x, y, S * 0.04, x, y, S * 0.34);
    g.addColorStop(0, '#05050a'); g.addColorStop(1, '#2a1c14');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, S * 0.32, S * 0.19, 0, 0, TAU); ctx.fill();
    const p = 0.5 + 0.5 * Math.sin(v.t * 4);
    ctx.strokeStyle = 'rgba(216,162,74,' + (0.5 + 0.4 * p) + ')'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.ellipse(x, y, S * 0.52, S * 0.32, 0, 0, TAU); ctx.stroke();
    ctx.restore();
  };

  /* ───────── 선택 유닛의 사거리·구역 ───────── */
  Renderer.prototype.rangeOverlay = function (v) {
    const sel = v.selUnit;
    if (!sel) return;
    const wx = sel.px != null ? sel.px : sel.x, wy = sel.py != null ? sel.py : sel.y;
    if (wx == null) return;
    const ctx = this.ctx, S = this.S, st = sel.st || v.statsOf(sel);
    const px = wx * S, py = wy * S;
    const color = RD.CLASSES[sel.cls].color;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, COLS * S, ROWS * S); ctx.clip();
    ctx.lineWidth = 2;
    const circle = (rad, dash, fill, col) => {
      ctx.fillStyle = col || color; ctx.strokeStyle = col || color;
      ctx.beginPath(); ctx.arc(px, py, rad * S, 0, TAU);
      if (fill) { ctx.globalAlpha = 0.13; ctx.fill(); }
      ctx.globalAlpha = 0.75; ctx.setLineDash(dash ? [6, 5] : []); ctx.stroke(); ctx.setLineDash([]);
    };
    const hold = !!(sel.ref || sel).hold; // 홀드 중인 근접 유닛은 쫓아 나가지 않으니 닿는 범위만 보여 준다
    if (st.kind === 'melee') { circle((hold ? 0 : st.leash) + st.range, false, true); if (st.taunt) circle(st.engageR, true, false); }
    else circle(st.range, false, true);
    if (st.lull) circle(st.lull.radius, true, false);
    if (st.discord) circle(st.discord.radius, true, false);
    if (st.turret) circle(st.turret.range, true, false, '#f2cf63');
    if (st.aura) circle(st.auraR || RD.AURA_R, true, false, '#8ff0e2');
    ctx.restore();
  };

  /* ───────── 성벽·성문·대기석 ───────── */
  Renderer.prototype.gate = function (v) {
    const ctx = this.ctx, S = this.S, y = ROWS * S, h = GATE_H * S, W = COLS * S, map = v.run.map;
    const hp = v.battle ? v.battle.gateHp : v.run.gateHp, max = v.run.gateMax;
    if (map.open) { // 탁 트인 전장: 어디로든 넘어올 수 있는 목책
      ctx.fillStyle = '#2a1e16'; ctx.fillRect(0, y, W, h);
      const n = COLS * 4, bw = W / n;
      for (let i = 0; i < n; i++) {
        const x = i * bw, top = y + h * (i % 2 ? 0.1 : 0.02);
        ctx.fillStyle = i % 2 ? '#8a6540' : '#7a5836';
        ctx.beginPath(); ctx.moveTo(x + 1, y + h); ctx.lineTo(x + 1, top + h * 0.26); ctx.lineTo(x + bw / 2, top); ctx.lineTo(x + bw - 1, top + h * 0.26); ctx.lineTo(x + bw - 1, y + h); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fillRect(x + 2, top + h * 0.28, 2, h * 0.7);
      }
      ctx.fillStyle = '#4a3526'; ctx.fillRect(0, y + h * 0.5, W, h * 0.14);
      ctx.fillStyle = '#c9b68a'; for (let i = 0; i < n; i += 3) ctx.fillRect(i * bw + bw * 0.3, y + h * 0.48, bw * 0.4, h * 0.18);
    } else {
      // 돌벽: 아래는 어둡게, 위에는 성가퀴
      const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#6b7289'); g.addColorStop(1, '#3d4257');
      ctx.fillStyle = g; ctx.fillRect(0, y, W, h);
      ctx.strokeStyle = 'rgba(24,26,36,0.5)'; ctx.lineWidth = 1;
      ctx.beginPath();
      for (let k = 1; k < 3; k++) { ctx.moveTo(0, y + (h * k) / 3); ctx.lineTo(W, y + (h * k) / 3); }
      for (let k = 0; k < 3; k++) for (let x = (k % 2) * S * 0.2; x < W; x += S * 0.4) { ctx.moveTo(x, y + (h * k) / 3); ctx.lineTo(x, y + (h * (k + 1)) / 3); }
      ctx.stroke();
      const n = COLS * 3, bw = W / n;
      for (let i = 0; i < n; i += 2) { ctx.fillStyle = '#8990a8'; ctx.fillRect(i * bw, y - h * 0.12, bw, h * 0.2); ctx.strokeStyle = '#1e2029'; ctx.strokeRect(i * bw + 0.5, y - h * 0.12 + 0.5, bw - 1, h * 0.2); }
      for (const gt of map.gates) { // 성문: 나무 문짝과 양옆 망루
        const gx = gt.x0 * S, gw = (gt.x1 - gt.x0) * S, tw = S * 0.24;
        ctx.fillStyle = '#17131a'; ctx.fillRect(gx, y - 1, gw, h + 1);
        for (let k = 0; k < 2; k++) {
          const dx = gx + 3 + (k * (gw - 6)) / 2, dw = (gw - 6) / 2 - 1;
          ctx.fillStyle = '#7a5230'; ctx.fillRect(dx, y + 2, dw, h - 3);
          ctx.strokeStyle = 'rgba(40,24,14,0.7)'; ctx.lineWidth = 1; ctx.beginPath();
          for (let p = 1; p < 4; p++) { ctx.moveTo(dx + (dw * p) / 4, y + 2); ctx.lineTo(dx + (dw * p) / 4, y + h - 1); }
          ctx.stroke();
          ctx.fillStyle = '#33363f'; ctx.fillRect(dx, y + h * 0.26, dw, h * 0.12); ctx.fillRect(dx, y + h * 0.66, dw, h * 0.12);
        }
        ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.arc(gx + gw / 2 - 4, y + h * 0.52, 2.2, 0, TAU); ctx.arc(gx + gw / 2 + 4, y + h * 0.52, 2.2, 0, TAU); ctx.fill();
        for (const tx of [gx - tw, gx + gw]) {
          const tg = ctx.createLinearGradient(tx, 0, tx + tw, 0); tg.addColorStop(0, '#8990a8'); tg.addColorStop(1, '#5a6078');
          ctx.fillStyle = tg; ctx.fillRect(tx, y - h * 0.3, tw, h * 1.3);
          ctx.strokeStyle = '#1e2029'; ctx.lineWidth = 1.2; ctx.strokeRect(tx + 0.5, y - h * 0.3 + 0.5, tw - 1, h * 1.3 - 1);
          ctx.fillStyle = '#1e2029'; ctx.fillRect(tx + tw * 0.38, y + h * 0.2, tw * 0.24, h * 0.3);
        }
      }
    }
    ctx.fillStyle = 'rgba(8,10,16,0.5)'; ctx.fillRect(0, y + h - 2, W, 2);
    if (v.preview) return;
    // 체력 막대 — 성문을 가리지 않는 자리에 둔다
    const bwid = S * 1.9, bh = h * 0.6, by = y + h * 0.2;
    let bx = (W - bwid) / 2;
    if (!map.open) for (const cx of [COLS / 2, COLS - 1.05, 1.05]) {
      if (map.gates.every((gt) => cx + 1.25 <= gt.x0 || cx - 1.25 >= gt.x1)) { bx = cx * S - bwid / 2; break; }
    }
    rr(ctx, bx, by, bwid, bh, bh / 2); ctx.fillStyle = 'rgba(10,12,20,0.88)'; ctx.fill();
    const ratio = Math.max(0, hp / max);
    if (ratio > 0) { rr(ctx, bx, by, Math.max(bh, bwid * ratio), bh, bh / 2); ctx.fillStyle = ratio > 0.5 ? '#3f9e6f' : ratio > 0.25 ? '#b8892a' : COL.ember; ctx.fill(); }
    ctx.font = '700 ' + Math.round(h * 0.4) + 'px ' + TEXT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff'; ctx.fillText('성벽 ' + Math.max(0, Math.ceil(hp)) + '/' + max, bx + bwid / 2, by + bh / 2 + 1);
  };

  /* ───────── 바리케이드: 뾰족한 말뚝을 엇갈려 세운 목책 ─────────
   * o: { x, y (중심, 칸 단위), hp?, maxHp?, hit? }, mode: null | 'sel' | 'ok' | 'bad' */
  Renderer.prototype.barricade = function (o, mode) {
    const ctx = this.ctx, S = this.S, x = o.x * S, y = o.y * S;
    ctx.save();
    if (mode === 'ok' || mode === 'bad') {
      ctx.fillStyle = mode === 'ok' ? 'rgba(92,201,143,0.2)' : 'rgba(226,96,74,0.24)';
      ctx.strokeStyle = mode === 'ok' ? COL.jade : COL.ember; ctx.lineWidth = 2; ctx.setLineDash([5, 4]);
      rr(ctx, x - S * 0.5, y - S * 0.5, S, S, S * 0.1); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
      ctx.globalAlpha = 0.7;
    } else if (mode === 'sel') {
      ctx.strokeStyle = COL.gold; ctx.lineWidth = 2.5; rr(ctx, x - S * 0.5, y - S * 0.5, S, S, S * 0.1); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.34)'; ctx.beginPath(); ctx.ellipse(x, y + S * 0.38, S * 0.54, S * 0.12, 0, 0, TAU); ctx.fill();
    ctx.lineCap = 'round';
    const log = (x0, y0, x1, y1, w, col) => {
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.strokeStyle = COL.line; ctx.lineWidth = w + 2.6; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
    };
    const tip = (tx, ty, a) => { // 깎아 낸 말뚝 끝
      ctx.save(); ctx.translate(tx, ty); ctx.rotate(a);
      ctx.fillStyle = '#e6d6b0'; ctx.strokeStyle = COL.line; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-S * 0.045, 0); ctx.lineTo(0, -S * 0.12); ctx.lineTo(S * 0.045, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    };
    const xs = [-0.3, 0, 0.3];
    for (const dx of xs) { log(x + (dx + 0.14) * S, y + S * 0.36, x + (dx - 0.1) * S, y - S * 0.3, S * 0.08, '#6b4a2e'); tip(x + (dx - 0.1) * S, y - S * 0.3, -0.36); }
    log(x - S * 0.44, y + S * 0.1, x + S * 0.44, y + S * 0.1, S * 0.12, '#8a5f36');
    ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - S * 0.4, y + S * 0.07); ctx.lineTo(x + S * 0.4, y + S * 0.07); ctx.stroke();
    for (const dx of xs) {
      log(x + (dx - 0.14) * S, y + S * 0.36, x + (dx + 0.1) * S, y - S * 0.3, S * 0.08, '#a17242'); tip(x + (dx + 0.1) * S, y - S * 0.3, 0.36);
      ctx.strokeStyle = '#d8c8a0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + (dx - 0.05) * S, y + S * 0.06); ctx.lineTo(x + (dx + 0.04) * S, y + S * 0.15); ctx.stroke(); // 밧줄
    }
    if (o.hit > 0) { ctx.globalAlpha = Math.min(0.5, o.hit * 4); ctx.fillStyle = '#fff'; rr(ctx, x - S * 0.46, y - S * 0.36, S * 0.92, S * 0.74, S * 0.1); ctx.fill(); }
    ctx.restore();
    if (o.maxHp && o.hp < o.maxHp) this.bar(x, y - S * 0.52, S * 0.7, S * 0.06, o.hp / o.maxHp, '#d8a24a');
    if (o.warn) { // 길을 너무 멀리 돌려 적이 부수고 지나갈 자리
      const by = y - S * 0.62;
      ctx.beginPath(); ctx.arc(x, by, S * 0.15, 0, TAU); ctx.fillStyle = COL.ember; ctx.fill(); ctx.strokeStyle = COL.line; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.font = '900 ' + Math.round(S * 0.22) + 'px ' + TEXT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText('!', x, by + 1);
    }
  };
  /* 꺾은선 pts가 (x, y)에서 r 안쪽을 지나는가 */
  function pathNear(pts, x, y, r) {
    for (let i = 0; i < pts.length - 1; i++) {
      const ax = pts[i][0], ay = pts[i][1], dx = pts[i + 1][0] - ax, dy = pts[i + 1][1] - ay, L = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L));
      if ((ax + dx * t - x) * (ax + dx * t - x) + (ay + dy * t - y) * (ay + dy * t - y) <= r * r) return true;
    }
    return false;
  }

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

  /* 상태 표시 (기절·독·화상) — 작은 도형으로 그린다 */
  Renderer.prototype.status = function (kind, x, y, t) {
    const ctx = this.ctx, S = this.S;
    if (kind === 'stun') {
      for (let i = 0; i < 3; i++) { const a = t * 5 + (i * TAU) / 3; star(ctx, x + Math.cos(a) * S * 0.16, y + Math.sin(a) * S * 0.05, S * 0.055); ctx.fillStyle = '#ffe58a'; ctx.fill(); }
    } else if (kind === 'poison') {
      ctx.fillStyle = '#8fe05a';
      for (let i = 0; i < 2; i++) { const k = (t * 1.5 + i * 0.5) % 1; ctx.globalAlpha = 1 - k; ctx.beginPath(); ctx.arc(x + (i ? 1 : -1) * S * 0.08, y - k * S * 0.25, S * 0.045, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = 1;
    } else if (kind === 'burn') {
      const f = 1 + Math.sin(t * 18) * 0.15;
      ctx.fillStyle = '#ff8a3d'; ctx.beginPath(); ctx.moveTo(x - S * 0.07, y); ctx.quadraticCurveTo(x - S * 0.09, y - S * 0.12 * f, x, y - S * 0.24 * f); ctx.quadraticCurveTo(x + S * 0.09, y - S * 0.12 * f, x + S * 0.07, y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffe58a'; ctx.beginPath(); ctx.arc(x, y - S * 0.05, S * 0.04, 0, TAU); ctx.fill();
    } else {
      // 작은 원형 배지: 부식(금 간 방패) · 둔화(늘어진 시계바늘) · 저주(막힌 치유) · 침묵(막힌 말풍선)
      const r = S * 0.085, col = { shred: '#c9d06a', grasp: '#7fbf8a', curse: '#b08cff', silence: '#8fb8ff' }[kind] || '#fff';
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = 'rgba(14,16,26,0.92)'; ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(1.2, S * 0.022);
      if (kind === 'shred') {
        ctx.beginPath(); ctx.moveTo(x - r * 0.5, y - r * 0.5); ctx.lineTo(x + r * 0.5, y - r * 0.5); ctx.lineTo(x + r * 0.5, y); ctx.quadraticCurveTo(x + r * 0.4, y + r * 0.5, x, y + r * 0.65);
        ctx.quadraticCurveTo(x - r * 0.4, y + r * 0.5, x - r * 0.5, y); ctx.closePath(); ctx.stroke();
        ctx.strokeStyle = '#ff8d7a'; ctx.beginPath(); ctx.moveTo(x + r * 0.15, y - r * 0.5); ctx.lineTo(x - r * 0.15, y - r * 0.05); ctx.lineTo(x + r * 0.12, y + r * 0.1); ctx.lineTo(x - r * 0.05, y + r * 0.55); ctx.stroke();
      } else if (kind === 'grasp') {
        ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, TAU); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x, y - r * 0.32); ctx.lineTo(x, y); ctx.lineTo(x + r * 0.26, y + r * 0.14); ctx.stroke();
      } else if (kind === 'curse') {
        ctx.beginPath(); ctx.moveTo(x - r * 0.45, y); ctx.lineTo(x + r * 0.45, y); ctx.moveTo(x, y - r * 0.45); ctx.lineTo(x, y + r * 0.45); ctx.stroke();
        ctx.strokeStyle = '#ff8d7a'; ctx.beginPath(); ctx.moveTo(x - r * 0.55, y + r * 0.55); ctx.lineTo(x + r * 0.55, y - r * 0.55); ctx.stroke();
      } else if (kind === 'silence') {
        rr(ctx, x - r * 0.5, y - r * 0.45, r, r * 0.7, r * 0.2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x - r * 0.15, y + r * 0.25); ctx.lineTo(x - r * 0.3, y + r * 0.55); ctx.stroke();
        ctx.strokeStyle = '#ff8d7a'; ctx.beginPath(); ctx.moveTo(x - r * 0.22, y - r * 0.28); ctx.lineTo(x + r * 0.22, y + r * 0.08); ctx.moveTo(x + r * 0.22, y - r * 0.28); ctx.lineTo(x - r * 0.22, y + r * 0.08); ctx.stroke();
      }
      if (t > 1) { // 겹친 횟수
        ctx.font = '700 ' + Math.round(r * 1.1) + 'px ' + TEXT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = col; ctx.fillText(String(t), x + r * 1.15, y + r * 0.3);
      }
    }
  };

  /* 예고된 범위 공격: 떨어질 자리(바닥)와 날아오는 것. 종류마다 색이 다르다 */
  const HAZ = {
    rock: ['226,96,74', '#e2604a'], slam: ['233,185,73', '#e9b949'], quake: ['217,201,160', '#d9c9a0'],
    doom: ['154,92,255', '#9a5cff'], fire: ['255,138,61', '#ff8a3d'],
  };
  Renderer.prototype.hazards = function (b, v, air) {
    const ctx = this.ctx, S = this.S;
    for (const h of b.hazards) {
      const k = Math.min(1, h.t / h.d), x = h.x * S, y = h.y * S, r = h.r * S;
      const col = HAZ[h.k] || HAZ.rock;
      if (!air) {
        ctx.save();
        ctx.translate(x, y + S * 0.2); ctx.scale(1, 0.62); // 바닥에 눕힌 원
        ctx.fillStyle = 'rgba(' + col[0] + ',0.16)'; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(' + col[0] + ',' + (0.2 + 0.25 * k) + ')'; ctx.beginPath(); ctx.arc(0, 0, r * k, 0, TAU); ctx.fill();
        ctx.strokeStyle = col[1]; ctx.lineWidth = 2.5; ctx.setLineDash([7, 5]); ctx.lineDashOffset = -v.t * 30;
        ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
        if (h.k === 'doom') { // 죽음의 원: 안쪽에 별 모양 문양
          ctx.setLineDash([]); ctx.lineWidth = 1.5; ctx.globalAlpha = 0.7; ctx.rotate(v.t * 0.8);
          ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = (i * 2 * TAU) / 5; ctx.lineTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8); } ctx.stroke();
        }
        ctx.restore();
      } else if (h.k === 'rock' || h.k === 'slam' || h.k === 'fire') {
        const px = (h.sx + (h.x - h.sx) * k) * S, base = (h.sy + (h.y - h.sy) * k) * S;
        const py = base - Math.sin(k * Math.PI) * S * 1.8;
        ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(px, base + S * 0.2, S * 0.14, S * 0.05, 0, 0, TAU); ctx.fill();
        if (h.k === 'fire') {
          const g = ctx.createRadialGradient(px, py, 0, px, py, S * 0.3);
          g.addColorStop(0, '#fff6c8'); g.addColorStop(0.4, '#ff8a3d'); g.addColorStop(1, 'rgba(226,96,74,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, S * 0.3, 0, TAU); ctx.fill();
          continue;
        }
        ctx.save(); ctx.translate(px, py); ctx.rotate(h.t * 6);
        ctx.fillStyle = h.k === 'slam' ? '#b8892a' : '#8b8f9c'; ctx.strokeStyle = COL.line; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(-S * 0.16, -S * 0.04); ctx.lineTo(-S * 0.06, -S * 0.16); ctx.lineTo(S * 0.12, -S * 0.12); ctx.lineTo(S * 0.17, S * 0.04); ctx.lineTo(S * 0.05, S * 0.15); ctx.lineTo(-S * 0.12, S * 0.11); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.beginPath(); ctx.moveTo(-S * 0.06, -S * 0.16); ctx.lineTo(S * 0.12, -S * 0.12); ctx.lineTo(S * 0.02, -S * 0.02); ctx.closePath(); ctx.fill();
        if (h.k === 'slam') { ctx.fillStyle = '#6b4a2e'; ctx.fillRect(-S * 0.03, S * 0.1, S * 0.06, S * 0.26); ctx.strokeRect(-S * 0.03, S * 0.1, S * 0.06, S * 0.26); } // 철퇴 자루
        ctx.restore();
      }
    }
  };

  /* ───────── 함정 ─────────
   * o: { type, x, y, spent?, burnT?, anim? }, mode: null | 'sel' | 'ok' | 'bad' */
  Renderer.prototype.trap = function (o, mode, v) {
    const ctx = this.ctx, S = this.S, x = o.x * S, y = o.y * S + S * 0.2, d = RD.TRAPS[o.type], t = v.t;
    const flat = 0.6; // 바닥에 눕혀 보이는 비율
    ctx.save();
    if (mode) { // 효과 범위
      const R = (o.type === 'keg' ? d.radius : d.radius) * S;
      ctx.strokeStyle = mode === 'ok' ? COL.jade : mode === 'bad' ? COL.ember : COL.gold; ctx.lineWidth = 2; ctx.setLineDash([5, 4]);
      ctx.fillStyle = mode === 'bad' ? 'rgba(226,96,74,0.14)' : mode === 'ok' ? 'rgba(92,201,143,0.12)' : 'rgba(233,185,73,0.08)';
      ctx.beginPath(); ctx.ellipse(x, y, R, R * flat, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
      if (mode !== 'sel') ctx.globalAlpha = 0.75;
    }
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (o.type === 'spike') {
      const r = S * 0.4, up = o.anim > 0 ? 1.35 : 1;
      ctx.fillStyle = '#2c2f3a'; ctx.strokeStyle = COL.line; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(x, y, r, r * flat, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.beginPath(); ctx.ellipse(x, y, r * 0.72, r * flat * 0.72, 0, 0, TAU); ctx.stroke();
      const pts = [[-0.55, -0.1], [0, -0.32], [0.55, -0.1], [-0.3, 0.26], [0.3, 0.26], [0, 0.02]];
      pts.sort((a, z) => a[1] - z[1]);
      for (const p of pts) {
        const sx = x + p[0] * r, sy = y + p[1] * r, h = S * 0.17 * up, w = S * 0.05;
        ctx.fillStyle = '#c9d2e0'; ctx.strokeStyle = COL.line; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(sx - w, sy); ctx.lineTo(sx, sy - h); ctx.lineTo(sx + w, sy); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.moveTo(sx - w * 0.3, sy - h * 0.2); ctx.lineTo(sx, sy - h); ctx.lineTo(sx, sy - h * 0.2); ctx.closePath(); ctx.fill();
      }
    } else if (o.type === 'oil') {
      const R = d.radius * S;
      if (o.spent) { // 타고 남은 그을음
        ctx.fillStyle = 'rgba(12,10,10,0.42)'; ctx.beginPath(); ctx.ellipse(x, y, R * 0.9, R * flat * 0.9, 0, 0, TAU); ctx.fill();
      } else {
        const blob = (rx, ry, ox, oy) => { ctx.beginPath(); ctx.ellipse(x + ox, y + oy, rx, ry, 0, 0, TAU); ctx.fill(); };
        ctx.fillStyle = 'rgba(14,12,18,0.82)';
        blob(R * 0.82, R * flat * 0.8, 0, 0); blob(R * 0.5, R * flat * 0.5, -R * 0.42, R * 0.12); blob(R * 0.46, R * flat * 0.46, R * 0.45, -R * 0.1); blob(R * 0.3, R * flat * 0.3, R * 0.2, R * 0.34);
        ctx.strokeStyle = 'rgba(160,140,220,0.5)'; ctx.lineWidth = 2; // 무지갯빛 번들거림
        ctx.beginPath(); ctx.ellipse(x - R * 0.2, y - R * 0.08, R * 0.34, R * flat * 0.26, -0.2, Math.PI * 1.05, Math.PI * 1.8); ctx.stroke();
        ctx.strokeStyle = 'rgba(120,220,200,0.35)'; ctx.beginPath(); ctx.ellipse(x + R * 0.26, y + R * 0.08, R * 0.26, R * flat * 0.2, 0.2, Math.PI * 0.1, Math.PI * 0.8); ctx.stroke();
        if (o.burnT > 0) { // 타오르는 중
          for (let i = 0; i < 7; i++) {
            const a = (i * TAU) / 7 + 0.4, fx = x + Math.cos(a) * R * 0.5 * (i % 2 ? 1 : 0.5), fy = y + Math.sin(a) * R * flat * 0.5 * (i % 2 ? 1 : 0.5);
            const f = S * (0.2 + 0.06 * Math.sin(t * 14 + i * 1.7));
            ctx.fillStyle = '#ff8a3d'; ctx.beginPath(); ctx.moveTo(fx - S * 0.07, fy); ctx.quadraticCurveTo(fx - S * 0.09, fy - f * 0.5, fx, fy - f); ctx.quadraticCurveTo(fx + S * 0.09, fy - f * 0.5, fx + S * 0.07, fy); ctx.closePath(); ctx.fill();
            ctx.fillStyle = '#ffe58a'; ctx.beginPath(); ctx.arc(fx, fy - f * 0.22, S * 0.035, 0, TAU); ctx.fill();
          }
        }
      }
    } else { // 폭약통
      if (o.spent) {
        ctx.fillStyle = 'rgba(12,10,10,0.45)'; ctx.beginPath(); ctx.ellipse(x, y, S * 0.34, S * 0.2, 0, 0, TAU); ctx.fill();
      } else {
        const w = S * 0.19, h = S * 0.36, by = y + S * 0.04;
        ctx.fillStyle = 'rgba(0,0,0,0.34)'; ctx.beginPath(); ctx.ellipse(x, by, w * 1.25, S * 0.07, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#7a4a2a'; ctx.strokeStyle = COL.line; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(x - w, by - h * 0.12); ctx.quadraticCurveTo(x - w * 1.25, by - h * 0.55, x - w, by - h);
        ctx.lineTo(x + w, by - h); ctx.quadraticCurveTo(x + w * 1.25, by - h * 0.55, x + w, by - h * 0.12);
        ctx.quadraticCurveTo(x, by + h * 0.04, x - w, by - h * 0.12); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#9a6238'; ctx.beginPath(); ctx.ellipse(x, by - h, w, w * 0.34, 0, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = COL.ember; ctx.fillRect(x - w * 1.1, by - h * 0.66, w * 2.2, h * 0.2); // 붉은 띠
        ctx.strokeStyle = COL.line; ctx.lineWidth = 1.2; ctx.strokeRect(x - w * 1.1, by - h * 0.66, w * 2.2, h * 0.2);
        ctx.strokeStyle = '#d8c8a0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, by - h); ctx.quadraticCurveTo(x + w * 0.5, by - h - S * 0.12, x + w * 0.2, by - h - S * 0.17); ctx.stroke(); // 도화선
        const sp = 1 + Math.sin(t * 9 + o.x * 7) * 0.3;
        ctx.fillStyle = '#ffe58a'; ctx.beginPath(); ctx.arc(x + w * 0.2, by - h - S * 0.17, S * 0.03 * sp, 0, TAU); ctx.fill();
      }
    }
    ctx.restore();
  };

  /* 지휘관 스킬이 깔아 둔 지대: 화살비, 빙결 지대 */
  Renderer.prototype.zones = function (b, v) {
    const ctx = this.ctx, S = this.S;
    for (const z of b.zones) {
      const x = z.x * S, y = z.y * S, r = z.r * S, a = Math.min(1, (z.d - z.t) * 2, z.t * 5);
      ctx.save();
      if (z.k === 'frost') {
        ctx.translate(x, y + S * 0.2); ctx.scale(1, 0.62);
        const g = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r);
        g.addColorStop(0, 'rgba(190,235,255,' + 0.4 * a + ')'); g.addColorStop(1, 'rgba(127,212,255,' + 0.14 * a + ')');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(210,245,255,' + 0.8 * a + ')'; ctx.lineWidth = 2; ctx.stroke();
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 6; i++) { // 얼음 결정
          const an = (i * TAU) / 6 + 0.3, cx = Math.cos(an) * r * 0.55, cy = Math.sin(an) * r * 0.55;
          ctx.beginPath(); for (let k = 0; k < 3; k++) { const q = (k * Math.PI) / 3; ctx.moveTo(cx - Math.cos(q) * r * 0.12, cy - Math.sin(q) * r * 0.12); ctx.lineTo(cx + Math.cos(q) * r * 0.12, cy + Math.sin(q) * r * 0.12); } ctx.stroke();
        }
      } else if (z.k === 'volley') {
        ctx.save(); ctx.translate(x, y + S * 0.2); ctx.scale(1, 0.62);
        ctx.fillStyle = 'rgba(233,185,73,' + 0.1 * a + ')'; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(233,185,73,' + 0.7 * a + ')'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]); ctx.stroke();
        ctx.restore();
        ctx.strokeStyle = '#f0e4c0'; ctx.lineWidth = 2; ctx.lineCap = 'round';
        for (let i = 0; i < 14; i++) { // 쏟아지는 화살
          const ph = (v.t * 2.6 + i * 0.37) % 1, an = i * 2.4, rad = r * (0.15 + ((i * 0.618) % 1) * 0.8);
          const gx = x + Math.cos(an) * rad, gy = y + S * 0.2 + Math.sin(an) * rad * 0.62;
          const ay = gy - (1 - ph) * S * 2.2, ax = gx - (1 - ph) * S * 0.5;
          ctx.globalAlpha = a * (ph > 0.92 ? 0.3 : 0.9);
          ctx.beginPath(); ctx.moveTo(ax - S * 0.06, ay - S * 0.26); ctx.lineTo(ax, ay); ctx.stroke();
        }
      }
      ctx.restore();
    }
  };

  /* 스킬 조준: 떨어질 범위와 십자선 */
  Renderer.prototype.aim = function (aim, v) {
    const ctx = this.ctx, S = this.S, x = aim.x * S, y = aim.y * S + S * 0.2, r = aim.r * S;
    ctx.save();
    ctx.translate(x, y); ctx.scale(1, 0.62);
    ctx.fillStyle = 'rgba(255,229,138,0.14)'; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#ffe58a'; ctx.lineWidth = 2.5; ctx.setLineDash([8, 5]); ctx.lineDashOffset = -v.t * 26; ctx.stroke(); ctx.setLineDash([]);
    ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-r * 0.25, 0); ctx.lineTo(r * 0.25, 0); ctx.moveTo(0, -r * 0.25); ctx.lineTo(0, r * 0.25); ctx.stroke();
    ctx.restore();
  };

  /* ───────── 겹쳐 놓은 유닛 ───────── */
  /* 그리는 순서: 겹친 유닛 가운데 고른 유닛은 맨 앞에 온다 */
  function frontY(u, all, selId) {
    let y = u.y;
    if (u.id !== selId) return y;
    for (const o of all) if (o !== u && o.y >= y && Math.hypot(o.x - u.x, o.y - u.y) < 0.3) y = o.y + 0.001;
    return y;
  }
  const barBase = (u) => u.y - (u.cls === 'mage' ? 0.72 : 0.6);
  /* 체력 막대와 저지 수 글자가 포개지지 않게, 겹치는 것은 위로 차례로 올린다 */
  Renderer.prototype.barSlots = function (units) {
    const used = [];
    this.barUp.clear();
    for (const u of units) {
      const bar = u.hp < u.st.maxHp * 0.999, load = u.st.block > 1 && u.load > 0;
      if (!bar && !load) continue;
      const up = load ? 0.18 : 0.015, dn = bar ? 0.08 : -0.02, base = barBase(u);
      let top = base, moved = true, guard = 0;
      while (moved && guard++ < 24) {
        moved = false;
        for (const o of used) {
          if (Math.abs(o.x - u.x) >= 0.6 || top + dn <= o.lo || top - up >= o.hi) continue;
          top = o.lo - dn - 0.012; moved = true;
        }
      }
      used.push({ x: u.x, lo: top - up, hi: top + dn });
      if (base - top > 1e-6) this.barUp.set(u, base - top);
    }
  };
  /* 거의 같은 자리에 포개진 유닛에는 몇 명인지 적어 둔다 */
  Renderer.prototype.stackBadges = function (units) {
    const ctx = this.ctx, S = this.S, near = (a, z) => Math.hypot(a.x - z.x, a.y - z.y) < 0.14;
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      let n = 1, lead = true;
      for (let j = 0; j < units.length && lead; j++) {
        if (j === i || !near(u, units[j])) continue;
        if (j < i) lead = false; else n++;
      }
      if (!lead || n < 2) continue;
      const bx = (u.x + 0.34) * S, by = (u.y + 0.2) * S, br = S * 0.13;
      ctx.beginPath(); ctx.arc(bx, by, br, 0, TAU);
      ctx.fillStyle = 'rgba(18,20,31,0.92)'; ctx.fill(); ctx.strokeStyle = COL.ink; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = COL.ink; ctx.font = '700 ' + Math.round(br * 1.15) + 'px ' + TEXT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('×' + n, bx, by + br * 0.06);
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
    } else if (battle && Math.hypot(u.x - u.px, u.y - u.py) > 0.9) { // 자리를 벗어나 싸우는 중: 돌아갈 자리 표시
      ctx.strokeStyle = 'rgba(236,231,218,0.35)'; ctx.lineWidth = 1.5; ctx.setLineDash([3, 4]);
      ctx.beginPath(); ctx.ellipse(u.px * S, u.py * S + S * 0.3, S * 0.2, S * 0.07, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    }
    if (sel) {
      ctx.strokeStyle = COL.gold; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(px, py + S * 0.3, S * 0.3, S * 0.11, 0, 0, TAU); ctx.stroke();
    }
    if (battle && v.battle && v.battle.warcryT > 0) { // 전투 함성: 발밑에서 올라오는 금빛 고리
      const k = (v.t * 1.6 + u.id * 0.3) % 1;
      ctx.strokeStyle = 'rgba(255,209,102,' + (1 - k) * 0.9 + ')'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(px, py + S * 0.3 - k * S * 0.5, S * 0.26 * (1 - k * 0.4), S * 0.09 * (1 - k * 0.4), 0, 0, TAU); ctx.stroke();
    }
    if (battle && u.wardT > 0) { // 수호사제의 보호막: 옅게 채운 방울
      ctx.beginPath(); ctx.arc(px, py - S * 0.12, S * 0.42, 0, TAU);
      ctx.fillStyle = 'rgba(160,220,255,0.13)'; ctx.fill();
      ctx.strokeStyle = 'rgba(160,220,255,0.85)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(px, py - S * 0.12, S * 0.34, -2.5, -1.9); ctx.stroke();
    }
    if (u.st && u.st.buffed && !u.hurt) this.songFoot(u, px, py, v);
    if (u.st && u.st.turret) { // 공병의 포탑 (짓는 중에는 반투명)
      const tr = u.st.turret, k = battle ? (u.turUp ? 1 : Math.min(0.95, u.turT / tr.build)) : 1;
      if (!battle || u.turUp || u.turT > 0) {
        for (let i = 0; i < tr.n; i++) this.turret(u.x + (i ? -0.42 : 0.42), u.y, { k, aim: tr.splash ? (i ? -2.0 : -1.14) : battle && u.turUp ? u.taim : -Math.PI / 2, flash: battle && u.tflash > 0, mortar: !!tr.splash });
      }
    }
    const walk = battle && (u.walking || u.moving) ? (v.t * 2.6 + u.id * 0.37) % 1 : null;
    const dur = u.st && (u.st.kind === 'melee') ? 0.22 : 0.25;
    const atk = battle && u.anim > 0 ? Math.min(1, Math.max(0.01, 1 - u.anim / dur)) : 0;
    if (u.hurt) ctx.globalAlpha = 0.5; // 부상: 흐릿하게 서 있다
    drawHero(ctx, u.cls, px, py, S, { face: battle ? u.face : 1, walk, atk, aim: u.aim, lv: u.lv, spec: u.spec, t: u.hurt ? 0 : v.t, seed: u.id });
    ctx.globalAlpha = 1;
    if (battle && u.hit > 0) {
      ctx.globalAlpha = Math.min(0.55, u.hit * 4); ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.ellipse(px, py - S * 0.12, S * 0.24, S * 0.4, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
    }
    // 레벨 별: 다섯 개까지만 그리고, 각성(6·7레벨)하면 앞쪽 별부터 붉게 바뀐다
    const nStar = Math.min(u.lv, 5), awake = Math.max(0, u.lv - RD.AWAKEN_LV + 1);
    const sr = S * (nStar > 3 ? 0.062 : 0.08), gap = sr * 2.1, x0 = px - ((nStar - 1) * gap) / 2;
    for (let i = 0; i < nStar; i++) {
      star(ctx, x0 + i * gap, py + S * 0.44, sr);
      ctx.fillStyle = i < awake ? '#ff6a55' : COL.gold; ctx.fill(); ctx.strokeStyle = i < awake ? '#5a1410' : COL.line; ctx.lineWidth = 1; ctx.stroke();
    }
    if (u.spec) {
      const bx = px - S * 0.3, by = py - S * 0.3, br = S * 0.13;
      ctx.beginPath(); ctx.arc(bx, by, br, 0, TAU);
      ctx.fillStyle = 'rgba(18,20,31,0.9)'; ctx.fill(); ctx.strokeStyle = COL.gold; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = COL.gold; ctx.font = '700 ' + Math.round(br * 1.25) + 'px ' + TEXT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(RD.SPECS[u.spec].mark, bx, by + br * 0.08);
    }
    if (u.awk) { // 각성 배지 (전직 배지 아래, 붉은 테)
      const bx = px - S * 0.3, by = py - S * 0.03, br = S * 0.12;
      ctx.beginPath(); ctx.arc(bx, by, br, 0, TAU);
      ctx.fillStyle = 'rgba(31,16,18,0.92)'; ctx.fill(); ctx.strokeStyle = '#ff6a55'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = '#ff9d8e'; ctx.font = '700 ' + Math.round(br * 1.25) + 'px ' + TEXT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(RD.AWKS[u.awk].mark, bx, by + br * 0.08);
    }
    if (u.st && u.st.buffed && !u.hurt) this.songNotes(u, px, py, v);
    if (u.hurt) this.woundBadge(px + S * 0.3, py - S * 0.42);
    if (battle && u.st.overload) { // 과부하: 주문을 쓸 때마다 지팡이 위에 불이 하나씩 켜지고, 셋이 다 켜지면 다음이 큰 주문
      const n = u.casts % u.st.overload.every, need = u.st.overload.every - 1, full = n >= need;
      const ox = px + u.face * S * 0.21, oy = py - S * 0.48;
      for (let i = 0; i < need; i++) {
        const an = -Math.PI / 2 + (i - (need - 1) / 2) * 0.85 * u.face, cx = ox + Math.cos(an) * S * 0.17, cy = oy + Math.sin(an) * S * 0.17;
        ctx.beginPath(); ctx.arc(cx, cy, S * (full ? 0.04 + 0.012 * Math.sin(v.t * 14) : 0.034), 0, TAU);
        ctx.fillStyle = i < n ? (full ? '#fff' : '#c9a6ff') : 'rgba(18,20,31,0.75)'; ctx.fill();
        ctx.strokeStyle = full ? '#e8f4ff' : '#8f7fd0'; ctx.lineWidth = 1.2; ctx.stroke();
      }
    }
    if (battle && u.st.revive && !u.revUsed) { // 부활을 아직 쓰지 않은 사제: 머리 위에 큰 빛고리가 하나 더 떠 있다
      ctx.strokeStyle = 'rgba(255,243,196,' + (0.65 + 0.25 * Math.sin(v.t * 3 + u.id)) + ')'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(px, py - S * 0.56, S * 0.2, S * 0.06, 0, 0, TAU); ctx.stroke();
    }
    if (u.ref && u.ref.hold) { // 홀드 배지: 자물쇠
      const bx = px + S * 0.31, by = py - S * 0.05, br = S * 0.115;
      ctx.beginPath(); ctx.arc(bx, by, br, 0, TAU);
      ctx.fillStyle = 'rgba(16,24,36,0.92)'; ctx.fill(); ctx.strokeStyle = '#8fc7ff'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.lineWidth = Math.max(1.2, br * 0.2); ctx.beginPath(); ctx.arc(bx, by - br * 0.12, br * 0.3, Math.PI, 0); ctx.stroke();
      ctx.fillStyle = '#8fc7ff'; rr(ctx, bx - br * 0.46, by - br * 0.12, br * 0.92, br * 0.64, br * 0.12); ctx.fill();
    }
    if (battle) {
      const ratio = u.hp / u.st.maxHp;
      const top = (barBase(u) - (this.barUp.get(u) || 0)) * S;
      if (ratio < 0.999) this.bar(px, top, S * 0.62, S * 0.065, ratio, ratio > 0.5 ? COL.jade : ratio > 0.25 ? COL.gold : COL.ember);
      if (u.st.block > 1 && u.load > 0) {
        ctx.font = '700 ' + Math.round(S * 0.15) + 'px ' + TEXT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = u.load >= u.st.block ? '#ff8d7a' : COL.ink;
        ctx.fillText(Math.min(u.load, u.st.block) + '/' + u.st.block, px, top - S * 0.1);
      }
      if (u.stunT > 0) this.status('stun', px, top - S * 0.06, v.t);
      if (u.poisonT > 0) this.status('poison', px + S * 0.3, py, v.t);
      const marks = [];
      if (u.shredT > 0) marks.push(['shred', u.shredN]);
      if (u.graspT > 0) marks.push(['grasp', 0]);
      if (u.curseT > 0) marks.push(['curse', 0]);
      if (u.silenceT > 0) marks.push(['silence', 0]);
      marks.forEach((mk, i) => this.status(mk[0], px - S * 0.36, py - S * 0.36 + i * S * 0.2 + (u.spec ? S * 0.26 : 0) + (u.awk ? S * 0.26 : 0), mk[1]));
    }
  };

  /* 공병의 포탑. o.k: 세워진 정도(1 = 완성), aim: 겨누는 각도, flash: 발사 섬광, mortar: 박격포 */
  Renderer.prototype.turret = function (wx, wy, o) {
    const ctx = this.ctx, S = this.S, lw = Math.max(1, S * 0.026);
    ctx.save(); ctx.translate(wx * S, wy * S + S * 0.3);
    if (o.k < 1) ctx.globalAlpha *= 0.3 + 0.4 * o.k;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(0, 0, S * 0.17, S * 0.055, 0, 0, TAU); ctx.fill();
    for (const [w, col] of [[lw * 3.2, COL.line], [lw * 1.6, COL.wood]]) { // 삼각대
      ctx.strokeStyle = col; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(0, -S * 0.2); ctx.lineTo(-S * 0.13, 0); ctx.moveTo(0, -S * 0.2); ctx.lineTo(S * 0.13, 0); ctx.moveTo(0, -S * 0.2); ctx.lineTo(0, S * 0.02); ctx.stroke();
    }
    ctx.strokeStyle = COL.line; ctx.lineWidth = lw;
    ctx.translate(0, -S * 0.24); ctx.rotate(o.aim);
    if (o.mortar) { // 짧고 굵은 포신
      ctx.fillStyle = '#5a6078'; rr(ctx, -S * 0.06, -S * 0.065, S * 0.24, S * 0.13, S * 0.035); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#2a2030'; ctx.beginPath(); ctx.ellipse(S * 0.18, 0, S * 0.02, S * 0.05, 0, 0, TAU); ctx.fill();
    } else { // 석궁 포탑
      ctx.fillStyle = '#7a5a3a'; rr(ctx, -S * 0.08, -S * 0.045, S * 0.3, S * 0.09, S * 0.025); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = COL.line; ctx.lineWidth = lw * 2.6; ctx.beginPath(); ctx.moveTo(S * 0.15, -S * 0.12); ctx.quadraticCurveTo(S * 0.2, 0, S * 0.15, S * 0.12); ctx.stroke();
      ctx.strokeStyle = '#aab4c0'; ctx.lineWidth = lw * 1.3; ctx.beginPath(); ctx.moveTo(S * 0.15, -S * 0.12); ctx.quadraticCurveTo(S * 0.2, 0, S * 0.15, S * 0.12); ctx.stroke();
    }
    if (o.flash) { const g = ctx.createRadialGradient(S * 0.24, 0, 0, S * 0.24, 0, S * 0.14); g.addColorStop(0, 'rgba(255,240,180,0.95)'); g.addColorStop(1, 'rgba(255,200,90,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(S * 0.24, 0, S * 0.14, 0, TAU); ctx.fill(); }
    ctx.restore();
  };

  Renderer.prototype.bar = function (cx, y, w, h, ratio, color) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(10,12,20,0.8)'; ctx.fillRect(cx - w / 2 - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = color; ctx.fillRect(cx - w / 2, y, w * Math.max(0, Math.min(1, ratio)), h);
  };

  /* 끌기: 놓을 자리와 놓을 수 있는지를 보여 준다 */
  Renderer.prototype.dragLayer = function (v) {
    const d = v.drag;
    if (!d || !d.active || d.barr || d.trap) return;
    const ctx = this.ctx, S = this.S, tx = d.tx * S, ty = d.ty * S;
    const onField = d.over && d.over.kind === 'field';
    if (onField) {
      if (d.snap) { // 설 수 없는 곳을 가리키고 있다: 가리킨 곳에 ×를 치고, 실제로 설 가장 가까운 자리까지 점선으로 잇는다
        const rx = d.rx * S, ry = d.ry * S + S * 0.3, k = S * 0.09;
        ctx.strokeStyle = 'rgba(236,231,218,0.75)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(rx - k, ry - k); ctx.lineTo(rx + k, ry + k); ctx.moveTo(rx + k, ry - k); ctx.lineTo(rx - k, ry + k); ctx.stroke();
        ctx.lineWidth = 1.5; ctx.setLineDash([3, 5]);
        ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(tx, ty + S * 0.3); ctx.stroke(); ctx.setLineDash([]); ctx.lineCap = 'butt';
      }
      ctx.strokeStyle = d.ok ? COL.jade : COL.ember; ctx.fillStyle = d.ok ? 'rgba(92,201,143,0.18)' : 'rgba(226,96,74,0.2)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(tx, ty + S * 0.3, S * 0.32, S * 0.13, 0, 0, TAU); ctx.fill(); ctx.stroke();
    }
    if (v.battle) {
      const u = v.battle.units.find((x) => x.id === d.unit.id);
      if (!u || !u.alive || !onField) return; // 전장 밖에 놓으면 명령이 취소된다
      ctx.strokeStyle = COL.gold; ctx.lineWidth = 2.5; ctx.setLineDash([7, 6]);
      ctx.beginPath(); ctx.moveTo(u.x * S, u.y * S + S * 0.25); ctx.lineTo(tx, ty + S * 0.25); ctx.stroke(); ctx.setLineDash([]);
      return;
    }
    if (onField && d.ok && d.unit.cls === 'bard') { // 음유시인: 놓으면 노래가 닿을 범위
      const st = v.statsOf(d.unit);
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, COLS * S, ROWS * S); ctx.clip();
      this.songRing(d.tx, d.ty, st.auraR || RD.AURA_R, d.unit.spec === 'warsong' ? VC.warsong : SONG, v, { glyph: d.unit.spec === 'warsong' ? '♫' : '♪', n: 3, seed: d.unit.id * 0.37, pulse: true });
      ctx.restore();
    }
    if (onField && d.ok) { const st = v.statsOf(d.unit); if (st.buffed) this.songFoot({ st, id: d.unit.id }, tx, ty, v); } // 놓으면 노래를 듣게 되는 자리
    ctx.globalAlpha = 0.9;
    drawHero(ctx, d.unit.cls, onField ? tx : d.x, onField ? ty : d.y - S * 0.2, S * 1.08, { face: 1, lv: d.unit.lv, spec: d.unit.spec, t: v.t, walk: (v.t * 2.6) % 1, seed: d.unit.id });
    ctx.globalAlpha = 1;
  };

  /* ───────── 몬스터 ───────── */
  Renderer.prototype.monster = function (m, v) {
    const ctx = this.ctx, S = this.S;
    const px = m.x * S, py = m.y * S, size = m.size;
    const foot = py + S * 0.2 * size, fly = m.flying ? S * 0.32 : 0;
    const tall = RD.monsterHeight(m.type) * size * S;
    ctx.fillStyle = 'rgba(0,0,0,' + (m.flying ? 0.2 : 0.34) + ')';
    ctx.beginPath(); ctx.ellipse(px, foot, S * 0.24 * size * (m.flying ? 0.7 : 1), S * 0.08 * size, 0, 0, TAU); ctx.fill();
    if (m.elite || m.boss) {
      ctx.strokeStyle = COL.gold; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(px, foot, S * 0.32 * size, S * 0.11 * size, 0, 0, TAU); ctx.stroke();
    }
    if (m.rage) { // 격노: 발밑이 붉게 달아오른다
      const p = 0.5 + 0.5 * Math.sin(v.t * 7);
      ctx.save(); ctx.translate(px, foot); ctx.scale(1, 0.36);
      const g = ctx.createRadialGradient(0, 0, S * 0.1, 0, 0, S * 0.6 * size);
      g.addColorStop(0, 'rgba(255,90,60,' + (0.45 + 0.25 * p) + ')'); g.addColorStop(1, 'rgba(255,90,60,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, S * 0.6 * size, 0, TAU); ctx.fill(); ctx.restore();
    }
    if (v.selMonster === m) {
      ctx.strokeStyle = COL.ember; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(px, foot, S * 0.36 * size, S * 0.13 * size, 0, 0, TAU); ctx.stroke();
    }
    const au = m.def.guardAura || m.def.howl;
    if (au) { // 오라 범위: 방패 대장은 금빛, 우두머리 늑대는 붉은 고리
      const rgb = m.def.guardAura ? '255,209,102' : '255,110,90';
      ctx.fillStyle = 'rgba(' + rgb + ',0.07)'; ctx.strokeStyle = 'rgba(' + rgb + ',' + (0.5 + 0.2 * Math.sin(v.t * 4)) + ')'; ctx.lineWidth = 1.5; ctx.setLineDash([6, 5]); ctx.lineDashOffset = -v.t * 14;
      ctx.beginPath(); ctx.arc(m.x * S, m.y * S, au.radius * S, 0, TAU); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
    }
    const moving = !m.blocker && m.stunT <= 0;
    const walk = moving ? (v.t * (1.6 + m.spd * 1.8) + m.id * 0.31) % 1 : null;
    const atk = m.anim > 0 ? Math.min(1, Math.max(0.01, 1 - m.anim / 0.18)) : 0;
    if (m.stunT > 0) ctx.globalAlpha = 0.55;
    if (m.hidden) ctx.globalAlpha = 0.28 + 0.08 * Math.sin(v.t * 5 + m.id); // 은신: 희미한 그림자만 보인다
    RD.drawMonster(ctx, m.type, px, foot - fly, S, { face: m.face, t: v.t, walk, atk, size: size * (m.hit > 0 ? 1.08 : 1), seed: m.id });
    ctx.globalAlpha = 1;
    const top = foot - fly - tall;
    if (m.def.golden) { // 황금 몬스터: 몸 둘레에서 반짝이는 빛
      for (let i = 0; i < (m.boss ? 3 : 2); i++) {
        const ph = (v.t * 1.3 + m.id * 0.37 + i * 0.41) % 1, a = m.id * 2.1 + i * 2.4;
        const gx = px + Math.cos(a) * S * 0.24 * size, gy = foot - tall * (0.25 + 0.6 * ((i * 0.37 + m.id * 0.13) % 1)), gr = S * 0.07 * size * Math.sin(ph * Math.PI);
        ctx.fillStyle = 'rgba(255,244,190,' + (0.9 * Math.sin(ph * Math.PI)) + ')';
        ctx.beginPath(); ctx.moveTo(gx, gy - gr); ctx.lineTo(gx + gr * 0.28, gy - gr * 0.28); ctx.lineTo(gx + gr, gy); ctx.lineTo(gx + gr * 0.28, gy + gr * 0.28);
        ctx.lineTo(gx, gy + gr); ctx.lineTo(gx - gr * 0.28, gy + gr * 0.28); ctx.lineTo(gx - gr, gy); ctx.lineTo(gx - gr * 0.28, gy - gr * 0.28); ctx.closePath(); ctx.fill();
      }
    }
    if (m.slowT > 0) { ctx.strokeStyle = 'rgba(127,212,255,0.85)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(px, foot, S * 0.28 * size, S * 0.1 * size, 0, 0, TAU); ctx.stroke(); }
    if (m.rush) { // 진입 돌격 중: 발밑에 흐르는 붉은 점선 고리
      ctx.strokeStyle = 'rgba(255,150,120,0.9)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]); ctx.lineDashOffset = -v.t * 30;
      ctx.beginPath(); ctx.ellipse(px, foot, S * 0.31 * size, S * 0.115 * size, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    }
    if (m.burnT > 0) this.status('burn', px + S * 0.2 * size, foot - fly - tall * 0.3, v.t);
    if (m.hexT > 0) { // 저주: 눈 표식. 역병은 연두색에 방울이 떨어지고, 약화는 분홍에 아래 화살표, 깊은 저주는 크고 눈동자가 붉다
      const deep = m.hexAmt >= 0.3, hc = m.hexDps ? VC.plague : m.hexWeak ? VC.enfeeble : '#c98bff';
      const hx = px - S * 0.2 * size, hy = foot - fly - tall * 0.55, hr = S * (deep ? 0.095 : 0.075);
      ctx.fillStyle = 'rgba(40,20,60,0.9)'; ctx.strokeStyle = hc; ctx.lineWidth = deep ? 2.2 : 1.5;
      ctx.beginPath(); ctx.ellipse(hx, hy, hr * 1.5, hr, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = deep ? '#ff5a7a' : '#e9c8ff'; ctx.beginPath(); ctx.arc(hx, hy, hr * 0.45, 0, TAU); ctx.fill();
      if (m.hexDps) { const dk = (v.t * 1.4 + m.id * 0.3) % 1; ctx.globalAlpha = 1 - dk; ctx.fillStyle = VC.plague; ctx.beginPath(); ctx.arc(hx, hy + hr + dk * S * 0.2, S * 0.03, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
      if (m.hexWeak) { ctx.fillStyle = VC.enfeeble; ctx.beginPath(); ctx.moveTo(hx - hr * 0.7, hy + hr * 1.4); ctx.lineTo(hx + hr * 0.7, hy + hr * 1.4); ctx.lineTo(hx, hy + hr * 2.5); ctx.closePath(); ctx.fill(); }
    }
    if (v.battle) this.debuffGlyphs(m, v.battle, px, top, v);
    if (m.stunT > 0) this.status('stun', px, top - S * 0.02, v.t);
    const d = m.def;
    if (d.smash && m.blocker && (m.hits + 1) % d.smash.every === 0) { // 다음 공격이 강타
      const by = top - S * 0.26 + Math.sin(v.t * 10) * S * 0.02;
      ctx.font = '900 ' + Math.round(S * 0.3) + 'px ' + TEXT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(18,20,31,0.9)'; ctx.strokeText('!', px, by); ctx.fillStyle = '#ffb38a'; ctx.fillText('!', px, by);
    }
    if (d.breakout && m.blocker && m.heldT > 0) { // 돌파까지 남은 시간: 발밑 고리가 차오른다
      const k = Math.min(1, m.heldT / d.breakout.after);
      ctx.save(); ctx.translate(px, foot); ctx.scale(1, 0.36);
      ctx.strokeStyle = 'rgba(14,16,26,0.7)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 0, S * 0.36 * size, 0, TAU); ctx.stroke();
      ctx.strokeStyle = k > 0.75 ? COL.ember : '#ffcf8a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, S * 0.36 * size, -Math.PI / 2, -Math.PI / 2 + TAU * k); ctx.stroke();
      ctx.restore();
    }
    if (!m.boss) {
      const ratio = m.hp / m.maxHp;
      if (ratio < 0.999 || m.elite) this.bar(px, top - S * 0.1, Math.max(S * 0.34, S * 0.45 * size), S * 0.055, ratio, m.def.golden ? COL.gold : COL.ember);
    }
  };

  Renderer.prototype.bossBar = function (b) {
    const boss = b.monsters.find((m) => m.alive && m.boss);
    if (!boss) return;
    const ctx = this.ctx, S = this.S, W = COLS * S;
    const w = W * 0.86, x = (W - w) / 2, y = S * 0.1, h = S * 0.22;
    rr(ctx, x - 3, y - 3, w + 6, h + 6, 6); ctx.fillStyle = 'rgba(10,12,20,0.85)'; ctx.fill();
    rr(ctx, x, y, Math.max(4, w * Math.max(0, boss.hp / boss.maxHp)), h, 4); ctx.fillStyle = boss.def.golden ? '#b98a1e' : COL.ember; ctx.fill();
    ctx.font = '700 ' + Math.round(S * 0.17) + 'px ' + TEXT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff'; ctx.fillText(boss.def.name + '  ' + Math.ceil(boss.hp) + ' / ' + Math.ceil(boss.maxHp), W / 2, y + h / 2 + 1);
  };

  /* 부상 표시: 붉은 십자가 그려진 흰 딱지 */
  Renderer.prototype.woundBadge = function (bx, by) {
    const ctx = this.ctx, S = this.S, br = S * 0.13;
    ctx.beginPath(); ctx.arc(bx, by, br, 0, TAU);
    ctx.fillStyle = '#f4efe2'; ctx.fill(); ctx.strokeStyle = '#7a1a16'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#d6392e'; ctx.fillRect(bx - br * 0.2, by - br * 0.62, br * 0.4, br * 1.24); ctx.fillRect(bx - br * 0.62, by - br * 0.2, br * 1.24, br * 0.4);
  };

  /* ───────── 업화의 땅 (지옥 난이도) ─────────
   * 준비 단계부터 그을린 땅으로 보인다. 전투 중에는 예고 단계에 틈이 달아오르며 안쪽부터 차오르고, 불기둥 단계에 불길이 솟는다.
   * over = false: 바닥(유닛 아래에 그린다), true: 솟는 불길(유닛 위에 반투명하게 그린다) */
  Renderer.prototype.fires = function (v, over) {
    const b = v.battle, list = b ? b.fires : (v.run.next && v.run.next.fires) || [];
    if (!list || !list.length) return;
    const ctx = this.ctx, S = this.S, t = v.reducedMotion ? 0 : v.t;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, -S, COLS * S, ROWS * S + S); ctx.clip();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (let i = 0; i < list.length; i++) {
      const f = list[i], x = f.x * S, y = f.y * S, r = f.r * S, st = b ? f.st : 0, k = b ? f.k : 0;
      if (over) { if (st === 2) this.flames(x, y, r, k, t, i); continue; }
      const heat = st === 2 ? 1 : st === 1 ? 0.35 + 0.65 * k : 0.2 + 0.08 * Math.sin(t * 2 + i); // 얼마나 달아올랐나
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
      ctx.fillStyle = 'rgba(22,9,11,0.5)'; ctx.fill();
      const g = ctx.createRadialGradient(x, y, r * 0.08, x, y, r);
      g.addColorStop(0, 'rgba(255,130,50,' + (0.12 + 0.42 * heat) + ')'); g.addColorStop(0.65, 'rgba(150,38,22,' + (0.2 + 0.3 * heat) + ')'); g.addColorStop(1, 'rgba(60,14,12,0)');
      ctx.fillStyle = g; ctx.fill();
      if (st === 1) { ctx.fillStyle = 'rgba(255,160,70,0.2)'; ctx.beginPath(); ctx.arc(x, y, r * k, 0, TAU); ctx.fill(); } // 예고: 안쪽부터 차오른다
      ctx.strokeStyle = 'rgba(255,' + Math.round(100 + 120 * heat) + ',60,' + (0.45 + 0.5 * heat) + ')'; ctx.lineWidth = 1.4 + heat * 1.6;
      for (let c = 0; c < 5; c++) { // 갈라진 틈
        const an = (c * TAU) / 5 + i * 1.3;
        ctx.beginPath(); ctx.moveTo(x + Math.cos(an) * r * 0.1, y + Math.sin(an) * r * 0.1);
        for (let q = 1; q <= 3; q++) { const rad = r * (0.1 + 0.27 * q), a2 = an + (((c * 7 + q * 3 + i) % 5) - 2) * 0.14; ctx.lineTo(x + Math.cos(a2) * rad, y + Math.sin(a2) * rad); }
        ctx.stroke();
      }
      ctx.setLineDash(st ? [] : [S * 0.1, S * 0.09]); ctx.lineDashOffset = -t * S * 0.2;
      ctx.strokeStyle = 'rgba(255,' + (st === 1 ? 190 : 125) + ',70,' + (st === 2 ? 0.95 : st === 1 ? 0.55 + 0.45 * Math.abs(Math.sin(t * 9)) : 0.65) + ')'; ctx.lineWidth = st ? 2.6 : 1.6;
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      if (st !== 2 && !v.reducedMotion) { // 떠오르는 불티
        ctx.fillStyle = '#ffb46a';
        for (let e = 0; e < 4; e++) { const q = (t * 0.5 + e * 0.27 + i * 0.4) % 1, an = e * 2.1 + i; ctx.globalAlpha = (1 - q) * 0.8; ctx.beginPath(); ctx.arc(x + Math.cos(an) * r * 0.55, y + Math.sin(an) * r * 0.4 - q * S * 0.5, S * 0.022, 0, TAU); ctx.fill(); }
        ctx.globalAlpha = 1;
      }
      if (!b) { // 준비 단계: 이름표
        ctx.font = '700 ' + Math.round(S * 0.16) + 'px ' + TEXT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(18,20,31,0.85)'; ctx.strokeText('업화의 땅', x, y + r + S * 0.14);
        ctx.fillStyle = '#ffb38a'; ctx.fillText('업화의 땅', x, y + r + S * 0.14);
      }
    }
    ctx.restore();
  };
  /* 솟는 불길. 안에 선 유닛이 비쳐 보이도록 반투명하게 그린다 */
  Renderer.prototype.flames = function (x, y, r, k, t, seed) {
    const ctx = this.ctx, S = this.S, fade = Math.min(1, k * 6, (1 - k) * 4);
    ctx.globalAlpha = 0.5 * fade;
    const g = ctx.createLinearGradient(0, y - S * 1.5, 0, y + r * 0.4);
    g.addColorStop(0, 'rgba(255,120,40,0)'); g.addColorStop(0.5, 'rgba(255,140,50,0.6)'); g.addColorStop(1, 'rgba(255,220,120,0.85)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y - S * 0.55, r * 0.9, S * 1.0, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = 0.72 * fade;
    for (let i = 0; i < 10; i++) {
      const an = (i * TAU) / 10 + seed, d = r * (0.2 + 0.065 * ((i * 37) % 10)), bx = x + Math.cos(an) * d, by = y + Math.sin(an) * d * 0.6;
      const h = S * (0.45 + 0.35 * Math.abs(Math.sin(t * 9 + i * 1.7)));
      ctx.fillStyle = i % 3 === 0 ? '#ffe58a' : i % 3 === 1 ? '#ff8a3d' : '#ff5a2a';
      ctx.beginPath(); ctx.moveTo(bx - S * 0.1, by); ctx.quadraticCurveTo(bx - S * 0.05, by - h * 0.5, bx + Math.sin(t * 7 + i) * S * 0.04, by - h); ctx.quadraticCurveTo(bx + S * 0.07, by - h * 0.4, bx + S * 0.1, by); ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  /* ───────── 오라 ─────────
   * 음유시인의 노래가 닿는 범위는 고르지 않아도 언제나 바닥에 보인다. 전직·각성에 따라 색과 고리가 달라진다:
   *   기본 청록 ♪ · 전쟁 악사 주황 ♫ · 자장가 연보라 고리(z) · 수호의 노래 금빛 안쪽 고리(◆) · 불협화음 붉은 톱니 고리(♯) */
  Renderer.prototype.auras = function (v) {
    const ctx = this.ctx, S = this.S, b = v.battle;
    const drag = v.drag && v.drag.active ? v.drag.unit : null;
    const list = b ? b.units.filter((u) => u.alive) : v.run.units.filter((u) => u.x != null && u !== drag && !RD.isHurt(v.run, u)); // 부상자는 노래하지도 듣지도 못한다
    if (!list.some((u) => u.cls === 'bard')) return;
    const post = (u) => [u.px != null ? u.px : u.x, u.py != null ? u.py : u.y]; // 오라는 유닛의 '자리'를 기준으로 걸린다
    const plan = RD.auraPlan(list, RD.synergyOf(list)); // 누가 누구의 노래를 듣는가 (음유시인마다 가까운 몇 명까지만)
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, COLS * S, ROWS * S); ctx.clip();
    for (const u of list) {
      if (u.cls !== 'bard') continue;
      const st = u.st || v.statsOf(u), [bx, by] = post(u), R = st.auraR || RD.AURA_R, seed = u.id * 0.37;
      const war = u.spec === 'warsong', c = war ? VC.warsong : SONG;
      this.songRing(bx, by, R, c, v, { glyph: war ? '♫' : '♪', n: 3, seed, pulse: true });
      if (u.awk === 'anthem') this.songRing(bx, by, R * 0.82, VC.anthem, v, { glyph: '◆', n: 4, seed: seed + 0.5, dir: -1, thin: true });
      // 자장가·불협화음은 음유시인이 지금 서 있는 곳을 기준으로 적에게 걸린다
      if (st.lull) this.songRing(u.x, u.y, st.lull.radius, VC.lullaby, v, { glyph: 'z', n: 5, seed: seed + 0.2, dir: -1, thin: true });
      if (st.discord) this.songRing(u.x, u.y, st.discord.radius, VC.discord, v, { glyph: '♯', n: 5, seed: seed + 0.7, thin: true, jag: true });
      // 음유시인이나 노래를 듣는 유닛을 골랐을 때: 누가 누구의 노래를 듣는지 줄로 잇는다
      for (const o of list) {
        if (o === u || (v.selId !== u.id && v.selId !== o.id)) continue;
        const [ox, oy] = post(o);
        if (!plan[o.id] || plan[o.id].from.indexOf(u.id) < 0) continue;
        ctx.strokeStyle = rgba(c, 0.65); ctx.lineWidth = 1.5; ctx.setLineDash([4, 5]);
        ctx.beginPath(); ctx.moveTo(bx * S, by * S + S * 0.3); ctx.lineTo(ox * S, oy * S + S * 0.3); ctx.stroke(); ctx.setLineDash([]);
      }
    }
    ctx.restore();
  };
  /* 바닥에 깔리는 노래의 고리. o: { glyph, n, seed, dir, pulse(퍼져 나가는 물결), thin(채우지 않는 보조 고리), jag(톱니 모양) } */
  Renderer.prototype.songRing = function (wx, wy, R, c, v, o) {
    const ctx = this.ctx, S = this.S, px = wx * S, py = wy * S, r = R * S, still = v.reducedMotion, t = still ? 0 : v.t, dir = o.dir || 1;
    ctx.beginPath();
    if (o.jag) { const n = 44; for (let i = 0; i <= n; i++) { const an = (i * TAU) / n + t * 0.2, rad = r * (i % 2 ? 1.05 : 1.005); if (i) ctx.lineTo(px + Math.cos(an) * rad, py + Math.sin(an) * rad); else ctx.moveTo(px + Math.cos(an) * rad, py + Math.sin(an) * rad); } }
    else ctx.arc(px, py, r, 0, TAU);
    if (!o.thin) { ctx.fillStyle = rgba(c, 0.07); ctx.fill(); }
    ctx.strokeStyle = rgba(c, o.thin ? 0.42 : 0.55); ctx.lineWidth = o.thin ? 1.2 : 1.6;
    if (!o.jag) { ctx.setLineDash([S * 0.12, S * 0.1]); ctx.lineDashOffset = -t * S * 0.25 * dir; }
    ctx.stroke(); ctx.setLineDash([]);
    if (o.pulse && !still) { // 노래가 퍼져 나가는 물결
      for (let i = 0; i < 2; i++) { const k = (t * 0.4 + i * 0.5 + o.seed) % 1; ctx.strokeStyle = rgba(c, 0.38 * (1 - k)); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(px, py, r * k, 0, TAU); ctx.stroke(); }
    }
    ctx.font = '700 ' + Math.round(S * (o.thin ? 0.17 : 0.22)) + 'px ' + TEXT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = rgba(c, 0.92);
    for (let i = 0; i < o.n; i++) { const an = t * 0.45 * dir + (i * TAU) / o.n + o.seed * 6; ctx.fillText(o.glyph, px + Math.cos(an) * r, py + Math.sin(an) * r); }
  };
  /* 노래를 듣고 있는 유닛: 발밑에서 숨 쉬듯 밝아지는 고리 (전쟁 악사의 노래는 주황) */
  Renderer.prototype.songFoot = function (u, px, py, v) {
    const ctx = this.ctx, S = this.S, c = u.st.amp ? VC.warsong : SONG, k = v.reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(v.t * 4 + u.id);
    ctx.fillStyle = rgba(c, 0.1 + 0.08 * k); ctx.strokeStyle = rgba(c, 0.55 + 0.3 * k); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(px, py + S * 0.3, S * (0.34 + 0.03 * k), S * (0.125 + 0.012 * k), 0, 0, TAU); ctx.fill(); ctx.stroke();
  };
  /* 노래를 듣고 있는 유닛: 옆에서 피어오르는 음표. 수호의 노래를 들으면 금빛 방패 호가 양옆을 감싼다 */
  Renderer.prototype.songNotes = function (u, px, py, v) {
    const ctx = this.ctx, S = this.S, c = u.st.amp ? VC.warsong : SONG, g = u.st.amp ? '♫' : '♪';
    ctx.font = '700 ' + Math.round(S * 0.2) + 'px ' + TEXT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let i = 0; i < 2; i++) {
      const k = v.reducedMotion ? 0.25 + i * 0.35 : (v.t * 0.55 + i * 0.5 + u.id * 0.21) % 1;
      ctx.fillStyle = rgba(c, Math.min(1, (1 - k) * 1.6));
      ctx.fillText(g, px + S * (0.31 + i * 0.1 + 0.03 * Math.sin(k * 7)), py - S * 0.2 - k * S * 0.5);
    }
    if (u.st.dr) {
      ctx.strokeStyle = rgba(VC.anthem, 0.6 + 0.2 * Math.sin(v.t * 3 + u.id)); ctx.lineWidth = 2.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(px, py - S * 0.12, S * 0.4, -0.75, 0.75); ctx.stroke();
      ctx.beginPath(); ctx.arc(px, py - S * 0.12, S * 0.4, Math.PI - 0.75, Math.PI + 0.75); ctx.stroke();
    }
  };
  /* 아군의 오라·각성에 걸린 적: 체력 막대 옆 글자 (z = 자장가의 둔화, ♯ = 불협화음의 받는 피해 증가, ▼ = 위압의 공격 속도 감소) */
  Renderer.prototype.debuffGlyphs = function (m, b, px, top, v) {
    const marks = [], near = (u, r) => u.alive && (u.x - m.x) * (u.x - m.x) + (u.y - m.y) * (u.y - m.y) <= r * r;
    if (b.lullers.some((u) => near(u, u.st.lull.radius))) marks.push(['z', VC.lullaby]);
    if (b.discords.some((u) => near(u, u.st.discord.radius))) marks.push(['♯', VC.discord]);
    if (m.blocker && m.blocker.alive && m.blocker.st.daunt) marks.push(['▼', VC.daunt]);
    if (!marks.length) return;
    const ctx = this.ctx, S = this.S, x0 = px + Math.max(S * 0.17, S * 0.225 * m.size) + S * 0.13;
    ctx.font = '700 ' + Math.round(S * 0.19) + 'px ' + TEXT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(18,20,31,0.85)';
    marks.forEach((mk, i) => {
      const gx = x0 + i * S * 0.18, gy = top - S * 0.08 + (v.reducedMotion ? 0 : Math.sin(v.t * 5 + m.id + i) * S * 0.025);
      ctx.strokeText(mk[0], gx, gy); ctx.fillStyle = mk[1]; ctx.fillText(mk[0], gx, gy);
    });
  };

  /* 마법 폭발에 덧그리는 전직·각성별 모양. r: 지금 폭발 반경(px), k: 진행도, a: 남은 불투명도 */
  Renderer.prototype.burstExtra = function (f, x, y, r, k, a) {
    const ctx = this.ctx, S = this.S;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (f.v === 'pyro') { // 화염술사: 불꽃 혀가 솟는다
      for (let i = 0; i < 7; i++) {
        const an = (i * TAU) / 7 + 0.4, d = r * (0.3 + 0.05 * ((i * 37) % 10)), bx = x + Math.cos(an) * d, by = y + Math.sin(an) * d * 0.8, h = S * (0.28 + 0.02 * ((i * 53) % 10)) * (0.5 + k);
        ctx.globalAlpha = a; ctx.fillStyle = i % 2 ? '#ffd166' : '#ff6a3d';
        ctx.beginPath(); ctx.moveTo(bx - S * 0.07, by); ctx.quadraticCurveTo(bx - S * 0.03, by - h * 0.5, bx, by - h); ctx.quadraticCurveTo(bx + S * 0.05, by - h * 0.4, bx + S * 0.07, by); ctx.closePath(); ctx.fill();
      }
    } else if (f.v === 'cryo') { // 빙결술사: 얼음 결정
      ctx.globalAlpha = a; ctx.strokeStyle = '#eefaff'; ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const an = (i * TAU) / 6 + 0.26, ca = Math.cos(an), sa = Math.sin(an), L = r * 0.85, bx = x + ca * L * 0.6, by = y + sa * L * 0.6, t = L * 0.24;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + ca * L, y + sa * L);
        ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(an + 0.9) * t, by + Math.sin(an + 0.9) * t);
        ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(an - 0.9) * t, by + Math.sin(an - 0.9) * t); ctx.stroke();
      }
    } else if (f.v === 'plague') { // 역병술사: 끓어오르는 방울
      ctx.fillStyle = VC.plague;
      for (let i = 0; i < 8; i++) { const an = i * 2.4, d = r * (0.2 + 0.11 * (i % 5)), bx = x + Math.cos(an) * d, by = y + Math.sin(an) * d * 0.7 - k * S * (0.25 + 0.06 * (i % 3)); ctx.globalAlpha = a * 0.9; ctx.beginPath(); ctx.arc(bx, by, S * (0.035 + 0.014 * (i % 3)), 0, TAU); ctx.fill(); }
    } else if (f.v === 'enfeeble') { // 약화술사: 아래로 꺼지는 화살표
      ctx.globalAlpha = a; ctx.strokeStyle = VC.enfeeble; ctx.lineWidth = 2.5;
      for (let i = 0; i < 4; i++) { const an = i * 1.7 + 0.5, ax = x + Math.cos(an) * r * 0.5, ay = y + Math.sin(an) * r * 0.35 + k * S * 0.2; ctx.beginPath(); ctx.moveTo(ax, ay - S * 0.16); ctx.lineTo(ax, ay); ctx.moveTo(ax - S * 0.06, ay - S * 0.06); ctx.lineTo(ax, ay); ctx.lineTo(ax + S * 0.06, ay - S * 0.06); ctx.stroke(); }
    }
    if (f.big) { // 과부하: 번개가 원을 그리며 튄다
      ctx.globalAlpha = a; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.lineJoin = 'miter';
      ctx.beginPath();
      for (let i = 0; i <= 18; i++) { const an = (i * TAU) / 18 + k * 2, rad = r * (i % 2 ? 1.08 : 0.84); if (i) ctx.lineTo(x + Math.cos(an) * rad, y + Math.sin(an) * rad); else ctx.moveTo(x + Math.cos(an) * rad, y + Math.sin(an) * rad); }
      ctx.stroke();
      ctx.globalAlpha = a * a * 0.5; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, r * 0.5, 0, TAU); ctx.fill();
    } else if (f.w === 'deephex') { // 깊은 저주: 안쪽에 짙은 고리가 하나 더
      ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, TAU);
      ctx.globalAlpha = a * 0.4; ctx.fillStyle = '#2a1040'; ctx.fill();
      ctx.globalAlpha = a; ctx.strokeStyle = VC.deephex; ctx.lineWidth = 4; ctx.stroke();
    } else if (f.w === 'widehex') { // 번지는 저주: 바깥으로 휘감기는 덩굴
      ctx.globalAlpha = a; ctx.strokeStyle = VC.widehex; ctx.lineWidth = 2.5;
      for (let i = 0; i < 5; i++) { const s0 = (i * TAU) / 5 + k * 1.5; ctx.beginPath(); ctx.arc(x + Math.cos(s0) * r * 0.5, y + Math.sin(s0) * r * 0.5, r * 0.5, s0 - 0.4, s0 + 1.3); ctx.stroke(); }
    }
  };

  /* ───────── 투사체 ───────── */
  Renderer.prototype.projectiles = function (b) {
    const ctx = this.ctx, S = this.S;
    for (const p of b.projs) {
      const x = p.x * S, y = p.y * S, a = p.a || -Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a);
      if (p.k === 'shell') { // 박격포탄: 연기 꼬리를 끌고 간다
        for (let i = 1; i <= 3; i++) { ctx.globalAlpha = 0.3 - i * 0.07; ctx.fillStyle = '#d8d3c4'; ctx.beginPath(); ctx.arc(x - ca * S * 0.11 * i, y - sa * S * 0.11 * i, S * (0.06 - i * 0.01), 0, TAU); ctx.fill(); }
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#2a2d3a'; ctx.strokeStyle = p.awk === 'apshot' ? VC.apshot : '#ffb347'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(x, y, S * 0.075, 0, TAU); ctx.fill(); ctx.stroke();
      } else if (p.k === 'arrow' || p.k === 'marrow' || p.k === 'tbolt') {
        let len = S * (p.k === 'tbolt' ? 0.22 : 0.3), col = p.k === 'arrow' ? '#f0e4c0' : p.k === 'tbolt' ? '#ffd98a' : '#ff8d7a', w = p.k === 'tbolt' ? 3 : 2.2;
        let trail = 0, tc = col; // 꼬리 길이와 색: 전직·각성한 유닛의 화살에만 붙는다
        if (p.k === 'arrow') {
          if (p.spec === 'sniper') { len = S * 0.5; col = '#fff'; w = 2.6; trail = S * 1.1; tc = VC.sniper; }     // 저격수: 길고 흰 탄도
          else if (p.spec === 'volley') { len = S * 0.26; col = VC.volley; }                                      // 연발 사수: 짧은 연두색 화살 셋
          if (p.awk === 'skyhunter') { trail = Math.max(trail, S * 0.6); tc = VC.skyhunter; }                     // 대공 사수: 바람 꼬리
          if (p.crit) { col = '#fff3c4'; w = 3; trail = Math.max(trail, S * 0.75); tc = VC.deadeye; }             // 명사수의 치명타: 금빛
          else if (p.awk === 'deadeye' && !trail) { trail = S * 0.3; tc = VC.deadeye; }
        } else if (p.k === 'tbolt') {
          if (p.awk === 'apshot') { len = S * 0.34; col = '#eef4ff'; trail = S * 0.5; tc = VC.apshot; }          // 철갑탄: 길고 푸른 탄
          else if (p.awk === 'rapid') { col = '#ffe2a8'; w = 2.4; trail = S * 0.4; tc = VC.rapid; }               // 속사 장치: 주황 꼬리
        }
        ctx.lineCap = 'round';
        if (trail) {
          const g = ctx.createLinearGradient(x, y, x - ca * trail, y - sa * trail);
          g.addColorStop(0, rgba(tc, 0.8)); g.addColorStop(1, rgba(tc, 0));
          ctx.strokeStyle = g; ctx.lineWidth = w + 2.5; ctx.beginPath(); ctx.moveTo(x - ca * trail, y - sa * trail); ctx.lineTo(x, y); ctx.stroke();
        }
        ctx.strokeStyle = col; ctx.lineWidth = w;
        ctx.beginPath(); ctx.moveTo(x - ca * len, y - sa * len); ctx.lineTo(x, y); ctx.stroke();
        if (p.crit) { star(ctx, x, y, S * 0.075); ctx.fillStyle = '#fff3c4'; ctx.fill(); }
      } else if (p.k === 'note') { // 음유시인의 음표: 전쟁 악사는 주황 겹음표, 자장가는 연보라, 각성하면 테가 둘린다
        ctx.font = '700 ' + Math.round(S * 0.28) + 'px ' + TEXT; ctx.fillStyle = p.spec ? VC[p.spec] || SONG : SONG; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(p.spec === 'warsong' ? '♫' : '♪', x, y);
        if (p.awk && VC[p.awk]) { ctx.strokeStyle = rgba(VC[p.awk], 0.85); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, S * 0.17, 0, TAU); ctx.stroke(); }
      } else {
        const c = p.k === 'bolt' ? '#7b3fd1' : p.spec === 'plague' ? VC.plague : p.spec === 'enfeeble' ? VC.enfeeble : p.hex ? '#a5e06a' : p.spec === 'pyro' ? '#ff8a3d' : p.spec === 'cryo' ? '#7fd4ff' : '#b388ff';
        const R = S * (p.big ? 0.32 : p.awk === 'widehex' ? 0.26 : 0.2);
        if (p.spec === 'pyro' || p.spec === 'plague') { // 불꽃·독기 꼬리
          for (let i = 1; i <= 3; i++) { ctx.globalAlpha = 0.42 - i * 0.1; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x - ca * S * 0.14 * i, y - sa * S * 0.14 * i, R * (0.6 - i * 0.11), 0, TAU); ctx.fill(); }
          ctx.globalAlpha = 1;
        }
        const g = ctx.createRadialGradient(x, y, 0, x, y, R);
        g.addColorStop(0, p.awk === 'deephex' ? '#2a1040' : '#fff'); g.addColorStop(0.35, c); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill();
        if (p.spec === 'cryo') { // 얼음 결정
          ctx.fillStyle = '#eefaff'; ctx.strokeStyle = '#7fd4ff'; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(x, y - S * 0.09); ctx.lineTo(x + S * 0.055, y); ctx.lineTo(x, y + S * 0.09); ctx.lineTo(x - S * 0.055, y); ctx.closePath(); ctx.fill(); ctx.stroke();
        }
        if (p.big) { // 과부하: 번개가 감긴 큰 구슬
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.8; ctx.lineJoin = 'miter';
          ctx.beginPath();
          for (let i = 0; i <= 10; i++) { const an = (i * TAU) / 10 + p.x * 3, rad = R * (i % 2 ? 0.95 : 0.62); if (i) ctx.lineTo(x + Math.cos(an) * rad, y + Math.sin(an) * rad); else ctx.moveTo(x + Math.cos(an) * rad, y + Math.sin(an) * rad); }
          ctx.stroke();
        }
        if (p.awk === 'focus') { // 집중 포화: 조준 고리
          ctx.strokeStyle = VC.focus; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, R * 0.75, 0, TAU);
          for (let i = 0; i < 4; i++) { const an = (i * Math.PI) / 2; ctx.moveTo(x + Math.cos(an) * R * 0.5, y + Math.sin(an) * R * 0.5); ctx.lineTo(x + Math.cos(an) * R, y + Math.sin(an) * R); }
          ctx.stroke();
        }
        if (p.awk === 'widehex') { ctx.strokeStyle = rgba(VC.widehex, 0.8); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, R * 0.8, p.x * 4, p.x * 4 + 4.2); ctx.stroke(); }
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
        case 'slash': { // 베기. 수호기사는 방패 밀치기, 광전사는 붉은 두 줄, 각성하면 붉은 잔광이 붙는다
          const cy = y - S * 0.1, R = f.r * S * 0.85, a0 = f.a - 0.9 + k * 0.5, a1 = f.a + 0.2 + k * 0.7;
          ctx.lineCap = 'round';
          if (f.cls === 'guard') {
            const c = f.v ? VC[f.v] : '#cfe0ff', R2 = f.r * S * (0.42 + 0.4 * k);
            if (f.w) { ctx.globalAlpha = a * 0.4; ctx.strokeStyle = AWK_GLOW; ctx.lineWidth = 11; ctx.beginPath(); ctx.arc(x, cy, R2, f.a - 0.6, f.a + 0.6); ctx.stroke(); }
            ctx.globalAlpha = a; ctx.strokeStyle = c; ctx.lineWidth = 5.5 * (1 - k * 0.5);
            ctx.beginPath(); ctx.arc(x, cy, R2, f.a - 0.6, f.a + 0.6); ctx.stroke();
            ctx.globalAlpha = a * 0.55; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, cy, R2 + S * 0.1, f.a - 0.42, f.a + 0.42); ctx.stroke();
            break;
          }
          if (f.w) { ctx.globalAlpha = a * 0.45; ctx.strokeStyle = AWK_GLOW; ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(x, cy, R, a0, a1); ctx.stroke(); }
          ctx.globalAlpha = a;
          if (f.v === 'berserker') {
            ctx.strokeStyle = VC.berserker; ctx.lineWidth = 5;
            ctx.beginPath(); ctx.arc(x, cy, R, a0, a1); ctx.stroke();
            ctx.beginPath(); ctx.arc(x, cy, R * 0.7, f.a + 0.9 - k * 0.5, f.a - 0.2 - k * 0.7, true); ctx.stroke();
            ctx.strokeStyle = '#ffe1d6'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, cy, R, a0, a1); ctx.stroke();
          } else {
            ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.arc(x, cy, R, a0, a1); ctx.stroke();
          }
          break;
        }
        case 'thrust': { // 찌르기. 용기병은 푸른 창기가 뻗고, 철벽창은 창끝에서 충격파가 퍼진다 (몬스터의 창은 f.c 색 그대로)
          const len = f.r * S * Math.min(1, 0.3 + k * 1.6), cy = y - S * 0.1, ca = Math.cos(f.a), sa = Math.sin(f.a);
          const x0 = x + ca * S * 0.3, y0 = cy + sa * S * 0.3, x1 = x + ca * len, y1 = cy + sa * len;
          const line = (w, c, al) => { ctx.globalAlpha = al; ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); };
          ctx.lineCap = 'round';
          if (f.w) line(10, AWK_GLOW, a * 0.4);
          if (f.v === 'dragoon') {
            line(8, VC.dragoon, a * 0.6); line(3, '#fff', a);
            ctx.fillStyle = VC.dragoon; ctx.beginPath(); ctx.moveTo(x1 + ca * S * 0.18, y1 + sa * S * 0.18); ctx.lineTo(x1 - sa * S * 0.08, y1 + ca * S * 0.08); ctx.lineTo(x1 + sa * S * 0.08, y1 - ca * S * 0.08); ctx.closePath(); ctx.fill();
          } else if (f.v === 'phalanx') {
            line(4, VC.phalanx, a);
            ctx.lineWidth = 3;
            for (let i = 0; i < 2; i++) { ctx.beginPath(); ctx.arc(x1 - ca * S * 0.12, y1 - sa * S * 0.12, S * (0.12 + 0.13 * i + 0.2 * k), f.a - 0.7, f.a + 0.7); ctx.stroke(); }
          } else line(3, f.w === 'sunder' ? VC.sunder : f.c || '#ffe2b8', a);
          break;
        }
        case 'whirl': { // 검성의 회전베기: 마주 보는 두 초승달이 한 바퀴 돈다
          const R = f.r * S * 0.9, rot = k * 7;
          ctx.lineCap = 'round';
          ctx.globalAlpha = a * 0.16; ctx.fillStyle = VC.blademaster; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill();
          if (f.w) { ctx.globalAlpha = a * 0.4; ctx.strokeStyle = AWK_GLOW; ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(x, y, R, rot, rot + Math.PI * 1.5); ctx.stroke(); }
          for (let i = 0; i < 2; i++) {
            const s0 = rot + i * Math.PI;
            ctx.globalAlpha = a; ctx.strokeStyle = VC.blademaster; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(x, y, R, s0, s0 + 2.2); ctx.stroke();
            ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, R, s0 + 1.2, s0 + 2.2); ctx.stroke();
            ctx.globalAlpha = a * 0.6; ctx.strokeStyle = VC.blademaster; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, R * 0.6, s0 + 0.4, s0 + 1.8); ctx.stroke();
          }
          break;
        }
        case 'exec': { // 처형자: 체력이 낮은 적을 금빛 ×로 내려친다
          const r = S * 0.26 * (f.s || 1) * (0.7 + 0.5 * k), cy = y - S * 0.15;
          ctx.globalAlpha = a; ctx.lineCap = 'round';
          for (const [w, c] of [[7, '#c9392b'], [3, '#ffe9a8']]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x - r, cy - r); ctx.lineTo(x + r, cy + r); ctx.moveTo(x + r, cy - r); ctx.lineTo(x - r, cy + r); ctx.stroke(); }
          break;
        }
        case 'drain': { // 흡혈: 붉은 방울이 적에게서 유닛으로 빨려 든다
          ctx.fillStyle = VC.bloodlust;
          for (let i = 0; i < 4; i++) {
            const q = k * 1.5 - i * 0.13;
            if (q <= 0 || q >= 1) continue;
            ctx.globalAlpha = 0.95; ctx.beginPath();
            ctx.arc(x + (f.x2 * S - x) * q, y + (f.y2 * S - y) * q - S * 0.15 - Math.sin(q * Math.PI) * S * (0.16 + 0.07 * i), S * 0.042, 0, TAU); ctx.fill();
          }
          break;
        }
        case 'feast': { // 피의 갈증: 처치한 순간 붉은 기운이 몸으로 모여든다
          ctx.beginPath(); ctx.arc(x, y - S * 0.1, S * 0.62 * (1 - k * 0.7), 0, TAU);
          ctx.globalAlpha = a * 0.25; ctx.fillStyle = VC.bloodlust; ctx.fill();
          ctx.globalAlpha = a; ctx.strokeStyle = VC.bloodlust; ctx.lineWidth = 3; ctx.stroke();
          break;
        }
        case 'ham': { // 발목 베기: 발치를 긋는 낮은 칼자국
          const w = S * 0.3 * (f.s || 1), fy = y + S * 0.16 * (f.s || 1), q = Math.min(1, k * 3);
          ctx.globalAlpha = a; ctx.lineCap = 'round';
          for (const [lw, c] of [[4.5, VC.hamstring], [1.5, '#fff']]) { ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(x - w, fy + S * 0.05); ctx.lineTo(x - w + 2 * w * q, fy + S * 0.05 - S * 0.1 * q); ctx.stroke(); }
          break;
        }
        case 'sunder': { // 갑옷 뚫기: 깨진 갑옷 조각이 튄다
          ctx.fillStyle = '#cfd8e6'; ctx.strokeStyle = VC.sunder; ctx.lineWidth = 1.5; ctx.lineJoin = 'round';
          for (let i = 0; i < 4; i++) {
            const an = -2.5 + i * 0.63, d = S * (0.1 + 0.36 * k);
            ctx.globalAlpha = a; ctx.save(); ctx.translate(x + Math.cos(an) * d, y - S * 0.15 + Math.sin(an) * d + k * k * S * 0.28); ctx.rotate(k * 5 + i);
            ctx.beginPath(); ctx.moveTo(0, -S * 0.055); ctx.lineTo(S * 0.05, S * 0.04); ctx.lineTo(-S * 0.05, S * 0.04); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
          }
          break;
        }
        case 'push': { // 밀쳐내기: 밀려난 쪽을 가리키는 쐐기
          ctx.globalAlpha = a; ctx.strokeStyle = VC.phalanx; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
          ctx.save(); ctx.translate(x, y - S * 0.1); ctx.rotate(f.a);
          for (let i = 0; i < 2; i++) { const o = S * (0.2 + 0.14 * i + 0.2 * k); ctx.beginPath(); ctx.moveTo(o - S * 0.08, -S * 0.11); ctx.lineTo(o, 0); ctx.lineTo(o - S * 0.08, S * 0.11); ctx.stroke(); }
          ctx.restore();
          break;
        }
        case 'thorn': { // 가시방패: 때린 적의 몸에 가시가 돋는다
          ctx.globalAlpha = a; ctx.strokeStyle = VC.thorn; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
          for (let i = 0; i < 7; i++) { const an = (i * TAU) / 7 + 0.3, r0 = S * 0.08, r1 = S * (0.17 + 0.17 * k); ctx.beginPath(); ctx.moveTo(x + Math.cos(an) * r0, y - S * 0.15 + Math.sin(an) * r0); ctx.lineTo(x + Math.cos(an) * r1, y - S * 0.15 + Math.sin(an) * r1); ctx.stroke(); }
          break;
        }
        case 'chain': // 도발: 기사에게 끌려오는 금빛 줄
          ctx.globalAlpha = a; ctx.strokeStyle = VC.taunt; ctx.lineWidth = 2.5; ctx.setLineDash([S * 0.08, S * 0.06]); ctx.lineDashOffset = k * S * 0.7;
          ctx.beginPath(); ctx.moveTo(x, y - S * 0.1); ctx.lineTo(f.x2 * S, f.y2 * S - S * 0.1); ctx.stroke(); ctx.setLineDash([]);
          break;
        case 'pillar': { // 빛기둥: 불굴로 버티거나 부활할 때
          const w = S * 0.3 * (1 - k * 0.5), y0 = y - S * 2.2, g = ctx.createLinearGradient(0, y0, 0, y + S * 0.3);
          g.addColorStop(0, rgba(f.c, 0)); g.addColorStop(0.55, rgba(f.c, 0.7 * a)); g.addColorStop(1, rgba(f.c, 0.9 * a));
          ctx.fillStyle = g; ctx.fillRect(x - w, y0, w * 2, S * 2.5);
          const g2 = ctx.createLinearGradient(0, y0, 0, y + S * 0.3);
          g2.addColorStop(0, 'rgba(255,255,255,0)'); g2.addColorStop(1, 'rgba(255,255,255,' + 0.75 * a + ')');
          ctx.fillStyle = g2; ctx.fillRect(x - w * 0.3, y0, w * 0.6, S * 2.5);
          break;
        }
        case 'crit': { // 명사수의 치명타: 금빛 별 섬광
          const r = S * (0.14 + 0.22 * k);
          ctx.globalAlpha = a; ctx.fillStyle = '#fff3c4'; ctx.strokeStyle = VC.deadeye; ctx.lineWidth = 1.5; ctx.lineJoin = 'round';
          ctx.save(); ctx.translate(x, y); ctx.rotate(k * 1.2);
          ctx.beginPath(); for (let i = 0; i < 8; i++) { const an = (i * TAU) / 8, rad = i % 2 ? r * 0.3 : r; ctx.lineTo(Math.cos(an) * rad, Math.sin(an) * rad); } ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.restore();
          break;
        }
        case 'pierce': { // 저격수: 표적을 꿰뚫고 지나가는 흰 줄
          const ca = Math.cos(f.a), sa = Math.sin(f.a), L = S * (0.25 + 0.5 * k);
          ctx.globalAlpha = a; ctx.lineCap = 'round';
          for (const [lw, c] of [[4, VC.sniper], [1.5, '#fff']]) { ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(x - ca * S * 0.15, y - sa * S * 0.15); ctx.lineTo(x + ca * L, y + sa * L); ctx.stroke(); }
          ctx.strokeStyle = VC.sniper; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, S * (0.08 + 0.15 * k), 0, TAU); ctx.stroke();
          break;
        }
        case 'gust': // 대공 사수: 날개를 꺾는 바람
          ctx.globalAlpha = a; ctx.strokeStyle = VC.skyhunter; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
          for (let i = 0; i < 3; i++) { const s0 = k * 4 + i * 2.1; ctx.beginPath(); ctx.arc(x, y, S * (0.14 + 0.1 * i + 0.15 * k), s0, s0 + 1.6); ctx.stroke(); }
          break;
        case 'spark': // 철갑탄: 맞은 자리에서 튀는 불티
          ctx.globalAlpha = a; ctx.strokeStyle = f.c || '#fff'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
          for (let i = 0; i < 5; i++) { const an = f.a + Math.PI + (i - 2) * 0.5, r0 = S * (0.06 + 0.24 * k), r1 = r0 + S * 0.14; ctx.beginPath(); ctx.moveTo(x + Math.cos(an) * r0, y + Math.sin(an) * r0); ctx.lineTo(x + Math.cos(an) * r1, y + Math.sin(an) * r1); ctx.stroke(); }
          break;
        case 'reticle': { // 집중 포화: 겨냥한 적에게 조여드는 조준선
          const r = S * (0.44 - 0.17 * Math.min(1, k * 2.5));
          ctx.globalAlpha = Math.min(1, a * 1.6); ctx.strokeStyle = VC.focus; ctx.lineWidth = 2; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
          for (let i = 0; i < 4; i++) { const an = (i * Math.PI) / 2 + Math.PI / 4; ctx.moveTo(x + Math.cos(an) * r * 0.6, y + Math.sin(an) * r * 0.6); ctx.lineTo(x + Math.cos(an) * r * 1.35, y + Math.sin(an) * r * 1.35); }
          ctx.stroke();
          break;
        }
        case 'healwave': { // 대사제: 치유의 물결이 범위 전체로 퍼진다
          ctx.beginPath(); ctx.arc(x, y, f.r * S * (0.15 + 0.85 * k), 0, TAU);
          ctx.globalAlpha = a * 0.18; ctx.fillStyle = VC.bishop; ctx.fill();
          ctx.globalAlpha = a; ctx.strokeStyle = VC.bishop; ctx.lineWidth = 3; ctx.stroke();
          break;
        }
        case 'wardup': // 수호사제: 보호막이 조여들며 씌워진다
          ctx.globalAlpha = a; ctx.strokeStyle = VC.warden; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(x, y - S * 0.12, S * (0.78 - 0.36 * k), 0, TAU); ctx.stroke();
          break;
        case 'sparkle': // 정화: 흰 별이 반짝이며 올라간다
          ctx.globalAlpha = a * 0.8; ctx.strokeStyle = VC.cleanse; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(x, y + S * 0.3 - k * S * 0.7, S * 0.3, S * 0.1, 0, 0, TAU); ctx.stroke();
          ctx.fillStyle = '#fff';
          for (let i = 0; i < 5; i++) { ctx.globalAlpha = a * (0.65 + 0.35 * Math.sin(k * 12 + i * 2)); star(ctx, x + (i - 2) * S * 0.15, y - S * (0.05 + (i % 2) * 0.28) - k * S * 0.35, S * 0.085); ctx.fill(); }
          break;
        case 'boom': {
          const r = f.r * S * (0.4 + 0.6 * k);
          const g = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
          g.addColorStop(0, 'rgba(255,240,180,' + a + ')'); g.addColorStop(0.5, 'rgba(255,138,61,' + a * 0.8 + ')'); g.addColorStop(1, 'rgba(226,96,74,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
          break;
        }
        case 'burst': {
          const r = f.r * S * (0.5 + 0.5 * k);
          ctx.globalAlpha = a * 0.5; ctx.fillStyle = f.c; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
          ctx.globalAlpha = a; ctx.strokeStyle = f.c; ctx.lineWidth = 2; ctx.stroke();
          if (f.v || f.w || f.big) this.burstExtra(f, x, y, r, k, a);
          break;
        }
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
        case 'coins': { // 황금 몬스터를 잡았다: 금화가 튀어 올랐다 떨어진다
          const n = f.s > 1.3 ? 9 : 4;
          for (let i = 0; i < n; i++) {
            const ang = -Math.PI / 2 + (i - (n - 1) / 2) * (1.9 / n) + Math.sin(i * 7.3 + f.x * 5) * 0.2, sp = S * (0.55 + 0.3 * ((i * 0.61) % 1)) * (f.s > 1.3 ? 1.5 : 1);
            const cx = x + Math.cos(ang) * sp * k, cy = y - S * 0.25 + Math.sin(ang) * sp * k + S * 1.1 * k * k, cr = S * 0.055;
            ctx.globalAlpha = Math.min(1, a * 2);
            ctx.fillStyle = '#ffd84a'; ctx.strokeStyle = '#8a5a1e'; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.ellipse(cx, cy, cr * Math.abs(Math.cos(k * 9 + i)) + cr * 0.25, cr, 0, 0, TAU); ctx.fill(); ctx.stroke();
          }
          break;
        }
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
        case 'callout': { // 전장 위쪽에 잠깐 뜨는 이름표 (스킬, 보스 격노)
          const al = Math.min(1, k * 8, (1 - k) * 4), cy = S * 0.72;
          ctx.font = Math.round(S * 0.3) + 'px ' + DISPLAY; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          const tw = ctx.measureText(f.s).width + S * 0.5;
          ctx.globalAlpha = al * 0.9; rr(ctx, (COLS * S - tw) / 2, cy - S * 0.24, tw, S * 0.48, S * 0.24); ctx.fillStyle = 'rgba(12,14,22,0.92)'; ctx.fill();
          ctx.strokeStyle = f.c || COL.gold; ctx.lineWidth = 1.5; ctx.stroke();
          ctx.globalAlpha = al; ctx.fillStyle = f.c || COL.gold; ctx.fillText(f.s, COLS * S / 2, cy + 1);
          break;
        }
        case 'strike': { // 벼락: 하늘에서 내리꽂히는 지그재그
          ctx.globalAlpha = a; ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.lineJoin = 'miter';
          ctx.beginPath(); ctx.moveTo(x + S * 0.3, -S);
          let ly = -S, lx = x + S * 0.3;
          for (let i = 0; i < 6; i++) { ly += (y + S) / 6; lx = x + (i === 5 ? 0 : (i % 2 ? 1 : -1) * S * 0.22); ctx.lineTo(lx, ly); }
          ctx.stroke(); ctx.strokeStyle = '#b9d8ff'; ctx.lineWidth = 9; ctx.globalAlpha = a * 0.35; ctx.stroke();
          const g = ctx.createRadialGradient(x, y, 0, x, y, f.r * S * 1.3);
          g.addColorStop(0, 'rgba(255,255,255,' + a + ')'); g.addColorStop(0.4, 'rgba(160,200,255,' + a * 0.6 + ')'); g.addColorStop(1, 'rgba(160,200,255,0)');
          ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, f.r * S * 1.3, 0, TAU); ctx.fill();
          break;
        }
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

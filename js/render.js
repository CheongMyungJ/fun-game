/* 룰렛 디펜스 — 캔버스 렌더러 (전장, 유닛, 몬스터, 이펙트) */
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

  const COL = {
    approachA: '#2a1f27', approachB: '#2f232c', fieldA: '#1f2e2d', fieldB: '#233433',
    grid: 'rgba(255,255,255,0.05)', gold: '#e9b949', ember: '#e2604a', jade: '#5cc98f', arcane: '#a58bf0',
    ink: '#ece7da', muted: '#9a9fb8', stone: '#3a4058', stoneDark: '#2a2f45', bench: '#1b1f30',
  };

  function Renderer(canvas) {
    this.cv = canvas; this.ctx = canvas.getContext('2d');
    this.S = 0; this.dpr = 1; this.sprites = new Map();
  }
  RD.Renderer = Renderer;
  RD.BOARD_ROWS_TOTAL = TOTAL_H;

  Renderer.prototype.resize = function (availW, availH) {
    const S = Math.max(26, Math.floor(Math.min(availW / COLS, availH / TOTAL_H)));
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
  Renderer.prototype.icon = function (icon, x, y, px, alpha) {
    const s = this.sprite(icon, px), ctx = this.ctx;
    if (alpha != null) ctx.globalAlpha = alpha;
    ctx.drawImage(s, x - s._size / 2, y - s._size / 2, s._size, s._size);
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

  /* ───────── 전체 그리기 ───────── */
  Renderer.prototype.draw = function (v) {
    const ctx = this.ctx, S = this.S, b = v.battle, run = v.run;
    if (!S || !run) return;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.W, this.H);
    ctx.save();
    if (b && b.shake > 0 && !v.reducedMotion) ctx.translate((Math.random() - 0.5) * S * 0.07, (Math.random() - 0.5) * S * 0.07);

    this.ground(v);
    if (!b) this.preview(v);
    this.rangeOverlay(v);
    this.gate(v);
    this.bench(v);

    if (b) {
      for (const u of b.units) this.unit(u, u.x * S, u.y * S, { battle: true, sel: v.selId === u.id, t: v.t });
      const ms = b.monsters.filter((m) => m.alive).sort((a, z) => a.y - z.y);
      for (const m of ms) if (!m.flying) this.monster(m, v);
      for (const m of ms) if (m.flying) this.monster(m, v);
      this.projectiles(b);
      this.effects(b, v);
      this.bossBar(b);
    } else {
      for (const u of run.units) {
        if (u.r == null || (v.drag && v.drag.unit === u && v.drag.active)) continue;
        this.unit(u, (u.c + 0.5) * S, (u.r + 0.5) * S, { sel: v.selId === u.id, st: v.statsOf(u), t: v.t });
      }
    }
    for (const u of run.units) {
      if (u.bench == null || (v.drag && v.drag.unit === u && v.drag.active)) continue;
      this.unit(u, (u.bench + 0.5) * S, (BENCH_Y + 0.5) * S, { sel: v.selId === u.id, t: v.t, benched: true });
    }
    if (v.drag && v.drag.active) {
      ctx.globalAlpha = 0.85;
      this.unit(v.drag.unit, v.drag.x, v.drag.y - S * 0.15, { sel: true, t: v.t, lift: true });
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  };

  /* ───────── 바닥·지형 ───────── */
  Renderer.prototype.ground = function (v) {
    const ctx = this.ctx, S = this.S, run = v.run;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const odd = (r + c) % 2;
        const approach = r < FIRST;
        ctx.fillStyle = approach ? (odd ? COL.approachA : COL.approachB) : (odd ? COL.fieldA : COL.fieldB);
        ctx.fillRect(c * S, r * S, S, S);
        const tile = run.tiles[r][c];
        if (tile) this.tile(tile, c, r, v);
      }
    }
    // 적 진입 쪽 붉은 기운
    const g = ctx.createLinearGradient(0, 0, 0, FIRST * S);
    g.addColorStop(0, 'rgba(226,96,74,0.22)'); g.addColorStop(1, 'rgba(226,96,74,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, COLS * S, FIRST * S);
    // 격자
    ctx.strokeStyle = COL.grid; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let c = 1; c < COLS; c++) { ctx.moveTo(c * S + 0.5, 0); ctx.lineTo(c * S + 0.5, ROWS * S); }
    for (let r = 1; r < ROWS; r++) { ctx.moveTo(0, r * S + 0.5); ctx.lineTo(COLS * S, r * S + 0.5); }
    ctx.stroke();
    // 배치선
    ctx.strokeStyle = 'rgba(233,185,73,0.35)'; ctx.setLineDash([S * 0.12, S * 0.1]);
    ctx.beginPath(); ctx.moveTo(0, FIRST * S + 0.5); ctx.lineTo(COLS * S, FIRST * S + 0.5); ctx.stroke();
    ctx.setLineDash([]);
    // 선택·드래그 중이면 배치 가능 칸 표시
    if (!v.battle && (v.selId != null || (v.drag && v.drag.active))) {
      ctx.strokeStyle = 'rgba(233,185,73,0.28)'; ctx.lineWidth = 1.5;
      for (let r = FIRST; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        if (run.tiles[r][c] === 'rock') continue;
        if (RD.unitAt(run, c, r)) continue;
        rr(ctx, c * S + S * 0.1, r * S + S * 0.1, S * 0.8, S * 0.8, S * 0.14); ctx.stroke();
      }
    }
    if (v.drag && v.drag.active && v.drag.over && v.drag.over.kind === 'cell') {
      const o = v.drag.over, okCell = RD.canPlace(run, o.c, o.r);
      ctx.fillStyle = okCell ? 'rgba(233,185,73,0.22)' : 'rgba(226,96,74,0.25)';
      ctx.fillRect(o.c * S, o.r * S, S, S);
    }
  };

  Renderer.prototype.tile = function (tile, c, r, v) {
    const ctx = this.ctx, S = this.S, x = c * S, y = r * S;
    if (tile === 'rock') {
      ctx.fillStyle = 'rgba(10,10,16,0.55)'; ctx.fillRect(x, y, S, S);
      this.icon('🪨', x + S / 2, y + S / 2, S * 0.5, 0.9);
    } else if (tile === 'high') {
      ctx.fillStyle = 'rgba(214,180,120,0.2)'; ctx.fillRect(x, y, S, S);
      ctx.strokeStyle = 'rgba(214,180,120,0.5)'; ctx.lineWidth = 2;
      ctx.strokeRect(x + 2, y + 2, S - 4, S - 4);
      ctx.fillStyle = 'rgba(214,180,120,0.75)'; ctx.font = '700 ' + Math.round(S * 0.17) + 'px ' + TEXT;
      ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText('▲고지', x + S * 0.07, y + S * 0.06);
    } else if (tile === 'well' || tile === 'shrine') {
      const col = tile === 'well' ? '111,180,255' : '233,185,73';
      const g = ctx.createRadialGradient(x + S / 2, y + S / 2, S * 0.05, x + S / 2, y + S / 2, S * 0.62);
      const pulse = 0.28 + 0.08 * Math.sin(v.t * 2 + c + r);
      g.addColorStop(0, 'rgba(' + col + ',' + pulse + ')'); g.addColorStop(1, 'rgba(' + col + ',0)');
      ctx.fillStyle = g; ctx.fillRect(x, y, S, S);
      this.icon(tile === 'well' ? '💧' : '⛩️', x + S * 0.2, y + S * 0.2, S * 0.24, 0.9);
    } else if (tile === 'swamp') {
      ctx.fillStyle = 'rgba(96,120,48,0.42)'; ctx.fillRect(x, y, S, S);
      this.icon('🌿', x + S * 0.2, y + S * 0.2, S * 0.24, 0.85);
    }
  };

  /* ───────── 다음 웨이브 예고 (준비 단계) ───────── */
  Renderer.prototype.preview = function (v) {
    const ctx = this.ctx, S = this.S, w = v.run.next;
    if (!w) return;
    const pulse = 0.5 + 0.5 * Math.sin(v.t * 3.2);
    for (let c = 0; c < COLS; c++) {
      const list = w.lanesInfo[c];
      if (!list.length) continue;
      ctx.fillStyle = 'rgba(226,96,74,' + (0.1 + 0.06 * pulse) + ')';
      ctx.fillRect(c * S, 0, S, FIRST * S);
      const n = Math.min(3, list.length);
      const step = Math.min(0.62, (FIRST - 0.35) / n);
      for (let i = 0; i < n; i++) {
        const e = list[i], d = RD.MONSTERS[e.type];
        const cx = (c + 0.42) * S, cy = (0.36 + i * step) * S;
        const big = e.boss || e.elite;
        this.icon(d.icon, cx, cy, S * (big ? 0.5 : 0.4));
        if (d.crown) this.icon('👑', cx, cy - S * 0.3, S * 0.2);
        ctx.font = '700 ' + Math.round(S * 0.2) + 'px ' + TEXT;
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(18,20,31,0.9)';
        const label = e.boss ? '보스' : e.elite ? '정예' : '×' + e.n;
        ctx.strokeText(label, cx + S * 0.22, cy + S * 0.12);
        ctx.fillStyle = big ? COL.gold : COL.ink;
        ctx.fillText(label, cx + S * 0.22, cy + S * 0.12);
      }
      // 아래로 향하는 화살표
      ctx.fillStyle = 'rgba(226,96,74,' + (0.5 + 0.4 * pulse) + ')';
      const ax = (c + 0.5) * S, ay = (FIRST - 0.14 + 0.05 * pulse) * S, aw = S * 0.13;
      ctx.beginPath(); ctx.moveTo(ax - aw, ay - aw * 0.8); ctx.lineTo(ax + aw, ay - aw * 0.8); ctx.lineTo(ax, ay + aw * 0.5); ctx.closePath(); ctx.fill();
    }
  };

  /* ───────── 선택 유닛의 사거리 ───────── */
  Renderer.prototype.rangeOverlay = function (v) {
    const sel = v.selUnit;
    if (!sel || sel.r == null) return;
    const ctx = this.ctx, S = this.S, st = sel.st || v.statsOf(sel);
    const x = sel.c + 0.5, y = sel.r + 0.5;
    const color = RD.CLASSES[sel.cls].color;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, COLS * S, ROWS * S); ctx.clip();
    ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineWidth = 2;
    const laneRect = (c, y0, y1) => {
      if (c < 0 || c >= COLS) return;
      ctx.globalAlpha = 0.2; ctx.fillRect(c * S + 2, y0 * S, S - 4, (y1 - y0) * S);
      ctx.globalAlpha = 0.7; ctx.strokeRect(c * S + 2, y0 * S, S - 4, (y1 - y0) * S);
    };
    const circle = (rad, dash) => {
      ctx.beginPath(); ctx.arc(x * S, y * S, rad * S, 0, Math.PI * 2);
      ctx.globalAlpha = 0.16; ctx.fill();
      ctx.globalAlpha = 0.7; if (dash) ctx.setLineDash([6, 5]); ctx.stroke(); ctx.setLineDash([]);
    };
    const square = (n, dash) => {
      const x0 = Math.max(0, sel.c - n), x1 = Math.min(COLS, sel.c + n + 1), y0 = Math.max(0, sel.r - n), y1 = Math.min(ROWS, sel.r + n + 1);
      ctx.globalAlpha = 0.14; ctx.fillRect(x0 * S, y0 * S, (x1 - x0) * S, (y1 - y0) * S);
      ctx.globalAlpha = 0.7; if (dash) ctx.setLineDash([6, 5]);
      ctx.strokeRect(x0 * S + 1, y0 * S + 1, (x1 - x0) * S - 2, (y1 - y0) * S - 2); ctx.setLineDash([]);
    };
    if (st.kind === 'melee') {
      if (st.whirl) circle(st.range);
      else laneRect(sel.c, Math.max(0, y - st.range), y);
      if (st.taunt) { laneRect(sel.c - 1, Math.max(0, y - st.taunt), y); laneRect(sel.c + 1, Math.max(0, y - st.taunt), y); }
    } else if (st.kind === 'ranged') {
      const y0 = Math.max(0, y - st.range), y1 = Math.min(ROWS, y + st.range);
      laneRect(sel.c, y0, y1);
      if (st.volley) { laneRect(sel.c - 1, y0, y1); laneRect(sel.c + 1, y0, y1); }
    } else if (st.kind === 'magic') circle(st.range);
    else if (st.kind === 'heal') square(st.range);
    if (st.aura) square(1, true);
    if (st.lull) circle(st.lull.radius, true);
    ctx.restore();
  };

  /* ───────── 성문·대기석 ───────── */
  Renderer.prototype.gate = function (v) {
    const ctx = this.ctx, S = this.S, y = ROWS * S, h = GATE_H * S, W = COLS * S;
    const hp = v.battle ? v.battle.gateHp : v.run.gateHp, max = v.run.gateMax;
    ctx.fillStyle = COL.stone; ctx.fillRect(0, y, W, h);
    ctx.fillStyle = COL.stoneDark;
    const n = 12, bw = W / n;
    for (let i = 0; i < n; i += 2) ctx.fillRect(i * bw, y, bw, h * 0.22);
    ctx.fillRect(0, y + h - 2, W, 2);
    // 체력 막대
    const bx = S * 0.9, bwid = W - S * 1.8, by = y + h * 0.42, bh = h * 0.34;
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
        ctx.fillStyle = 'rgba(154,159,184,0.35)'; ctx.font = '500 ' + Math.round(S * 0.17) + 'px ' + TEXT;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('대기석', (i + 0.5) * S, y + S * 0.5);
      }
    }
    if (v.drag && v.drag.active && v.drag.over && v.drag.over.kind === 'bench') {
      rr(ctx, v.drag.over.i * S + S * 0.07, y + S * 0.07, S * 0.86, S * 0.86, S * 0.16);
      ctx.fillStyle = 'rgba(233,185,73,0.2)'; ctx.fill();
    }
  };

  /* ───────── 유닛 토큰 ───────── */
  Renderer.prototype.unit = function (u, px, py, o) {
    const ctx = this.ctx, S = this.S, C = RD.CLASSES[u.cls];
    const dead = o.battle && !u.alive;
    const size = S * 0.78, half = size / 2;
    let y = py;
    if (o.battle && u.anim > 0) y -= Math.sin((u.anim / 0.18) * Math.PI) * S * 0.1;
    if (o.lift) { ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 6; }
    if (dead) ctx.globalAlpha = 0.22;
    const g = ctx.createLinearGradient(0, y - half, 0, y + half);
    g.addColorStop(0, shade(C.color, 1.05)); g.addColorStop(1, shade(C.color, 0.6));
    rr(ctx, px - half, y - half, size, size, size * 0.24);
    ctx.fillStyle = g; ctx.fill();
    ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    ctx.lineWidth = o.sel ? 3 : 1.5;
    ctx.strokeStyle = o.sel ? COL.gold : 'rgba(255,255,255,0.35)';
    ctx.stroke();
    if (o.battle && u.wardT > 0) { ctx.strokeStyle = 'rgba(160,220,255,0.9)'; ctx.lineWidth = 2.5; rr(ctx, px - half - 3, y - half - 3, size + 6, size + 6, size * 0.28); ctx.stroke(); }
    this.icon(C.icon, px, y - size * 0.06, size * 0.5);
    // 레벨 별
    ctx.font = '700 ' + Math.round(size * 0.2) + 'px ' + TEXT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(18,20,31,0.75)';
    const stars = '★'.repeat(u.lv);
    const tw = ctx.measureText(stars).width + size * 0.14;
    rr(ctx, px - tw / 2, y + half - size * 0.27, tw, size * 0.24, size * 0.1); ctx.fill();
    ctx.fillStyle = COL.gold; ctx.fillText(stars, px, y + half - size * 0.14);
    if (u.spec) {
      ctx.beginPath(); ctx.arc(px + half - size * 0.1, y - half + size * 0.1, size * 0.19, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(18,20,31,0.85)'; ctx.fill();
      this.icon(RD.SPECS[u.spec].icon, px + half - size * 0.1, y - half + size * 0.1, size * 0.24);
    }
    const st = o.battle ? u.st : o.st;
    if (st && st.buffed && !dead) {
      ctx.font = '700 ' + Math.round(size * 0.24) + 'px ' + TEXT; ctx.fillStyle = '#8ff0e2';
      ctx.fillText('♪', px - half + size * 0.13, y - half + size * 0.14 + Math.sin(o.t * 4 + px) * 1.5);
    }
    if (dead) { ctx.globalAlpha = 1; return; }
    if (o.battle) {
      if (u.hit > 0) { ctx.globalAlpha = Math.min(0.6, u.hit * 5); rr(ctx, px - half, y - half, size, size, size * 0.24); ctx.fillStyle = '#fff'; ctx.fill(); ctx.globalAlpha = 1; }
      const ratio = u.hp / u.st.maxHp;
      if (ratio < 0.999) this.bar(px, y - half - S * 0.09, size * 0.9, S * 0.07, ratio, ratio > 0.5 ? COL.jade : ratio > 0.25 ? COL.gold : COL.ember);
      if (u.stunT > 0) this.icon('💫', px, y - half - S * 0.04, S * 0.3);
      if (u.poisonT > 0) this.icon('☠️', px - half, y + half - S * 0.08, S * 0.2);
    }
  };

  Renderer.prototype.bar = function (cx, y, w, h, ratio, color) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(10,12,20,0.8)'; ctx.fillRect(cx - w / 2 - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = color; ctx.fillRect(cx - w / 2, y, w * Math.max(0, Math.min(1, ratio)), h);
  };

  /* ───────── 몬스터 ───────── */
  Renderer.prototype.monster = function (m, v) {
    const ctx = this.ctx, S = this.S, d = m.def;
    const px = m.x * S;
    let py = m.y * S;
    const size = S * 0.5 * m.size;
    const bob = Math.sin(v.t * (m.flying ? 7 : 9) + m.id) * S * (m.flying ? 0.05 : 0.02);
    const fly = m.flying ? S * 0.22 : 0;
    if (m.anim > 0) py += Math.sin((m.anim / 0.18) * Math.PI) * S * 0.1;
    // 그림자
    ctx.fillStyle = 'rgba(0,0,0,' + (m.flying ? 0.22 : 0.35) + ')';
    ctx.beginPath(); ctx.ellipse(px, py + size * 0.5, size * (m.flying ? 0.35 : 0.5), size * 0.16, 0, 0, Math.PI * 2); ctx.fill();
    if (m.elite || m.boss) {
      ctx.strokeStyle = COL.gold; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(px, py + size * 0.5, size * 0.62, size * 0.22, 0, 0, Math.PI * 2); ctx.stroke();
    }
    if (v.selMonster === m) {
      ctx.strokeStyle = COL.ember; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(px, py - fly, size * 0.75, 0, Math.PI * 2); ctx.stroke();
    }
    const stunned = m.stunT > 0;
    const scale = m.hit > 0 ? 1.12 : 1;
    this.icon(d.icon, px, py - fly + bob, size * scale, stunned ? 0.5 : 1);
    if (d.crown) this.icon('👑', px, py - fly - size * 0.62, size * 0.4);
    if (m.slowT > 0) { ctx.strokeStyle = 'rgba(127,212,255,0.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(px, py - fly, size * 0.6, 0, Math.PI * 2); ctx.stroke(); }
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
    const w = W * 0.86, x = (W - w) / 2, y = S * 0.1, h = S * 0.2;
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
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, S * 0.2, 0, Math.PI * 2); ctx.fill();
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
          ctx.beginPath(); ctx.arc(x, y - S * 0.45, S * 0.45, Math.PI * (1.15 + k * 0.3), Math.PI * (1.85 - (1 - k) * 0.3)); ctx.stroke();
          break;
        case 'thrust':
          ctx.globalAlpha = a; ctx.strokeStyle = '#ffe2b8'; ctx.lineWidth = 3; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(x, y - S * 0.3); ctx.lineTo(x, y - S * (0.3 + f.r * 0.85 * Math.min(1, k * 2))); ctx.stroke();
          break;
        case 'whirl':
          ctx.globalAlpha = a * 0.9; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(x, y, f.r * S * 0.9, k * 6, k * 6 + Math.PI * 1.4); ctx.stroke();
          break;
        case 'boom': {
          const r = f.r * S * (0.4 + 0.6 * k);
          const g = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
          g.addColorStop(0, 'rgba(255,240,180,' + a + ')'); g.addColorStop(0.5, 'rgba(255,138,61,' + a * 0.8 + ')'); g.addColorStop(1, 'rgba(226,96,74,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
          break;
        }
        case 'burst':
          ctx.globalAlpha = a * 0.5; ctx.fillStyle = f.c; ctx.beginPath(); ctx.arc(x, y, f.r * S * (0.5 + 0.5 * k), 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = a; ctx.strokeStyle = f.c; ctx.lineWidth = 2; ctx.stroke();
          break;
        case 'ring':
          ctx.globalAlpha = a; ctx.strokeStyle = f.c; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(x, y, f.r * S * (0.3 + 0.7 * k), 0, Math.PI * 2); ctx.stroke();
          break;
        case 'beam':
          ctx.globalAlpha = a; ctx.strokeStyle = f.c; ctx.lineWidth = 3; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(f.x2 * S, f.y2 * S); ctx.stroke();
          break;
        case 'heal':
          ctx.globalAlpha = a; ctx.fillStyle = '#8dffb0'; ctx.font = '700 ' + Math.round(S * 0.3) + 'px ' + TEXT;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('+', x + S * 0.22, y - S * 0.1 - k * S * 0.35);
          break;
        case 'puff':
          ctx.globalAlpha = a * 0.6; ctx.fillStyle = '#d8d3c4';
          ctx.beginPath(); ctx.arc(x, y, S * 0.3 * (f.s || 1) * (0.5 + k), 0, Math.PI * 2); ctx.fill();
          break;
        case 'jump':
          ctx.globalAlpha = a; ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.5; ctx.setLineDash([5, 4]);
          ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + S * 0.5, (y + f.y2 * S) / 2, x, f.y2 * S); ctx.stroke(); ctx.setLineDash([]);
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

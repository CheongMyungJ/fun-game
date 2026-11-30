/* 룰렛 디펜스 — 몬스터 그림 (캔버스에 직접 그린다)
 * 몸 형태별 그리기 함수(두 발, 네 발, 젤리, 날짐승, 거미, 유령, 골렘, 공성추)와 종류별 설정표로 구성. */
(function (root) {
  'use strict';
  const RD = root.RD, TAU = Math.PI * 2, OUT = '#1c1a26';
  let c = null, LW = 0.03; // 현재 컨텍스트와 외곽선 굵기 (정규화 단위: 1 = 한 칸)

  const E = (x, y, rx, ry, fill, rot) => { c.beginPath(); c.ellipse(x, y, rx, ry, rot || 0, 0, TAU); if (fill) { c.fillStyle = fill; c.fill(); } c.stroke(); };
  const Pg = (pts, fill, open) => {
    c.beginPath();
    for (let i = 0; i < pts.length; i += 2) { if (i) c.lineTo(pts[i], pts[i + 1]); else c.moveTo(pts[i], pts[i + 1]); }
    if (!open) c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    c.stroke();
  };
  /* 외곽선이 있는 굵은 선 (팔다리, 꼬리, 막대) */
  const Ln = (pts, col, w) => {
    const path = () => { c.beginPath(); for (let i = 0; i < pts.length; i += 2) { if (i) c.lineTo(pts[i], pts[i + 1]); else c.moveTo(pts[i], pts[i + 1]); } };
    path(); c.strokeStyle = OUT; c.lineWidth = w + LW * 2; c.stroke();
    path(); c.strokeStyle = col; c.lineWidth = w; c.stroke();
    c.strokeStyle = OUT; c.lineWidth = LW;
  };
  const Rr = (x, y, w, h, r, fill) => {
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); } c.stroke();
  };
  const dot = (x, y, r, fill) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = fill; c.fill(); };
  const glow = (x, y, r, col) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };

  /* ───────── 두 발로 걷는 몬스터 ───────── */
  function weapon(p, o, sw) {
    const hx = 0.19, hy = -0.27;
    const swing = o.atk ? -2.0 + o.atk * 3.3 : -0.45 + Math.sin(o.t * 2 + o.seed) * 0.05;
    const hand = () => E(hx, hy, 0.047, 0.047, p.skin);
    switch (p.weapon) {
      case 'dagger': case 'sword': case 'club': case 'axe': {
        c.save(); c.translate(hx, hy); c.rotate(swing);
        if (p.weapon === 'club') { Ln([0, 0.04, 0, -0.2], '#7a5230', 0.05); E(0, -0.27, 0.075, 0.1, '#8a5a2b'); dot(-0.03, -0.3, 0.015, '#d8d2c4'); dot(0.03, -0.25, 0.015, '#d8d2c4'); }
        else if (p.weapon === 'axe') { Ln([0, 0.06, 0, -0.34], '#7a5230', 0.04); Pg([0.01, -0.36, 0.17, -0.4, 0.2, -0.26, 0.17, -0.16, 0.01, -0.2], '#b8c0cc'); }
        else { const L = p.weapon === 'dagger' ? 0.2 : 0.32; Pg([-0.028, 0, -0.028, -L + 0.05, 0, -L, 0.028, -L + 0.05, 0.028, 0], p.blade || '#cfd6de'); Pg([-0.06, -0.015, 0.06, -0.015, 0.06, 0.02, -0.06, 0.02], '#6b4a2e'); }
        c.restore(); hand(); break;
      }
      case 'spear': {
        c.save(); c.translate(0.1, -0.28); c.rotate(o.atk ? -0.25 : -1.15); c.translate(sw * 0.2, 0);
        Ln([-0.28, 0, 0.46, 0], '#7a5230', 0.04); Pg([0.45, -0.04, 0.62, 0, 0.45, 0.04], '#cfd6de'); E(0, 0, 0.047, 0.047, p.skin);
        c.restore(); break;
      }
      case 'bow': {
        const pull = o.atk && o.atk < 0.6 ? o.atk / 0.6 : 0;
        c.save(); c.translate(0.13, -0.3);
        c.beginPath(); c.arc(-0.02, 0, 0.2, -1.15, 1.15); c.strokeStyle = OUT; c.lineWidth = 0.05 + LW * 2; c.stroke();
        c.beginPath(); c.arc(-0.02, 0, 0.2, -1.15, 1.15); c.strokeStyle = '#6b4a2e'; c.lineWidth = 0.05; c.stroke();
        c.strokeStyle = '#d8d2c4'; c.lineWidth = LW; const tx = -0.02 + 0.2 * Math.cos(1.15), ty = 0.2 * Math.sin(1.15);
        c.beginPath(); c.moveTo(tx, -ty); c.lineTo(tx - pull * 0.13, 0); c.lineTo(tx, ty); c.stroke();
        c.strokeStyle = OUT; c.restore(); E(0.18, -0.3, 0.047, 0.047, p.skin); break;
      }
      case 'staff': {
        const lift = sw * 0.05;
        Ln([hx, -0.02, hx + 0.02, -0.72 - lift], '#5a4030', 0.045);
        if (p.orb) { glow(hx + 0.02, -0.79 - lift, 0.16 + sw * 0.12, p.orb); E(hx + 0.02, -0.79 - lift, 0.065, 0.065, p.orb); }
        if (p.skullTop) { E(hx + 0.02, -0.79 - lift, 0.075, 0.07, '#e9e4d4'); dot(hx, -0.79 - lift, 0.018, OUT); dot(hx + 0.045, -0.79 - lift, 0.018, OUT); }
        hand(); break;
      }
      case 'bomb': {
        const by = -0.92 + Math.sin(o.t * 6 + o.seed) * 0.015;
        Ln([-0.13, -0.36, -0.1, by + 0.14], p.skin, 0.06); Ln([0.14, -0.36, 0.11, by + 0.14], p.skin, 0.06);
        E(0.01, by, 0.17, 0.17, '#2b2d38'); dot(-0.05, by - 0.06, 0.04, '#5a5e70');
        Ln([0.06, by - 0.15, 0.12, by - 0.24], '#b89a6a', 0.025);
        glow(0.13, by - 0.26, 0.09 + Math.sin(o.t * 20) * 0.02, '#ffb347'); dot(0.13, by - 0.26, 0.03, '#fff3c4');
        break;
      }
      default: hand(); break;
    }
    if (p.shield) {
      c.save(); c.translate(0.14 + sw * 0.06, -0.25);
      Pg([-0.12, -0.16, 0.12, -0.16, 0.12, 0.03, 0, 0.19, -0.12, 0.03], p.shield);
      if (p.rune) { glow(0, -0.03, 0.16, p.rune); Ln([0, -0.11, -0.05, -0.02, 0.05, -0.02, 0, 0.09], p.rune, 0.025); }
      c.restore();
    }
  }

  function biped(p, o) {
    const w = o.walk != null, ph = w ? o.walk * TAU : 0, sw = o.atk ? Math.sin(o.atk * Math.PI) : 0;
    const hr = p.hr || 0.16, hx = 0.015, hy = -0.4 - hr * 0.92;
    if (p.tail) Ln([-0.1, -0.16, -0.27, -0.08, -0.38, -0.16 + Math.sin(o.t * 4 + o.seed) * 0.03], p.skin, 0.07);
    if (!p.float) for (const sx of [-1, 1]) E(sx * 0.085 + (w ? sx * Math.sin(ph) * 0.06 : 0), -0.025 - (w && sx * Math.sin(ph) > 0 ? 0.03 : 0), 0.065, 0.04, p.feet || '#2b2420');
    c.translate(0, -(w ? Math.abs(Math.sin(ph)) * 0.03 : Math.sin(o.t * 2.5 + o.seed) * 0.008) - (p.float ? 0.1 + Math.sin(o.t * 3 + o.seed) * 0.025 : 0));
    if (p.aura) glow(0, -0.35, 0.5, p.aura);
    if (p.cape) Pg([-0.13, -0.4, -0.28, -0.04 + Math.sin(o.t * 3 + o.seed) * 0.015, -0.02, -0.1, 0.05, -0.4], p.cape);
    if (p.sack) { // 등에 멘 보물 자루: 걸을 때마다 출렁이고, 금화가 비어져 나온다
      const k = p.sack, bob = (w ? Math.sin(ph * 2) : Math.sin(o.t * 2.5 + o.seed)) * 0.012, sx = -0.2 - 0.03 * k, sy = -0.33 - 0.03 * k + bob;
      Ln([0.02, -0.4, sx + 0.05, sy - 0.12 * k], '#8a6a3a', 0.03);
      E(sx, sy, 0.13 * k, 0.15 * k, '#c9a05a'); E(sx + 0.01, sy - 0.15 * k, 0.05 * k, 0.03 * k, '#a8803f');
      E(sx - 0.03 * k, sy - 0.17 * k, 0.035, 0.035, '#ffd84a'); E(sx + 0.05 * k, sy - 0.18 * k, 0.03, 0.03, '#ffe58a');
      c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.ellipse(sx - 0.05 * k, sy - 0.04 * k, 0.03 * k, 0.06 * k, -0.4, 0, TAU); c.fill();
    }
    if (!p.armsOut && p.weapon !== 'bomb') E(-0.17, -0.26 + (w ? Math.sin(ph) * 0.03 : 0), 0.045, 0.045, p.skin);
    if (p.robe) Pg(p.float ? [-0.13, -0.42, 0.13, -0.42, 0.2, -0.06, 0.1, 0.0, 0, -0.07, -0.1, 0.0, -0.2, -0.06] : [-0.13, -0.42, 0.13, -0.42, 0.2, -0.04, -0.2, -0.04], p.cloth);
    else Rr(-0.15, -0.42, 0.3, 0.32, 0.08, p.cloth);
    if (p.ribs) { c.strokeStyle = '#e9e4d4'; c.lineWidth = 0.028; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-0.09, -0.36 + i * 0.07); c.lineTo(0.09, -0.36 + i * 0.07); c.stroke(); } c.strokeStyle = OUT; c.lineWidth = LW; }
    if (p.trim) { c.fillStyle = p.trim; c.fillRect(-0.145, -0.22, 0.29, 0.04); }
    if (p.pads) for (const sx of [-1, 1]) E(sx * 0.15, -0.39, 0.065, 0.05, p.pads);
    if (p.armsOut) { Ln([0.05, -0.33, 0.3, -0.36 + Math.sin(o.t * 3 + o.seed) * 0.02], p.skin, 0.06); Ln([0.02, -0.27, 0.27, -0.27 + Math.cos(o.t * 3 + o.seed) * 0.02 - sw * 0.05], p.skin, 0.06); }
    // 머리
    if (p.hood) { E(hx - 0.02, hy, hr * 1.22, hr * 1.22, p.hood); Pg([hx - hr * 1.1, hy - hr * 0.4, hx - hr * 1.8, hy + hr * 0.3, hx - hr * 0.8, hy + hr * 0.55], p.hood); }
    if (p.ears) {
      Pg([hx - hr * 0.7, hy - hr * 0.25, hx - hr * 1.75, hy - hr * 0.75, hx - hr * 0.85, hy + hr * 0.25], p.skin);
      Pg([hx + hr * 0.7, hy - hr * 0.4, hx + hr * 1.6, hy - hr * 0.95, hx + hr * 0.95, hy + hr * 0.05], p.skin);
    }
    const fr = hr * (p.hood ? 0.84 : 1);
    E(hx, hy, fr, fr * (p.head === 'snout' ? 0.9 : 1), p.skin);
    if (p.head === 'snout') { E(hx + fr * 0.85, hy + fr * 0.2, fr * 0.62, fr * 0.4, p.skin); dot(hx + fr * 1.25, hy + fr * 0.1, fr * 0.07, OUT); }
    if (p.head === 'skull') {
      dot(hx + fr * 0.12, hy - fr * 0.02, fr * 0.22, OUT); dot(hx + fr * 0.62, hy - fr * 0.02, fr * 0.2, OUT);
      if (p.eye) { dot(hx + fr * 0.12, hy - fr * 0.02, fr * 0.1, p.eye); dot(hx + fr * 0.62, hy - fr * 0.02, fr * 0.1, p.eye); }
      c.fillStyle = OUT; c.fillRect(hx + fr * 0.05, hy + fr * 0.5, fr * 0.7, fr * 0.07);
      for (let i = 0; i < 3; i++) c.fillRect(hx + fr * (0.15 + i * 0.22), hy + fr * 0.42, fr * 0.05, fr * 0.22);
    } else {
      const ey = hy + fr * 0.02;
      if (p.eye) { glow(hx + fr * 0.4, ey, fr * 0.6, p.eye); dot(hx + fr * 0.16, ey, fr * 0.12, p.eye); dot(hx + fr * 0.64, ey, fr * 0.12, p.eye); }
      else {
        dot(hx + fr * 0.16, ey, fr * 0.16, '#fff8d6'); dot(hx + fr * 0.64, ey, fr * 0.16, '#fff8d6');
        dot(hx + fr * 0.2, ey + fr * 0.02, fr * 0.08, OUT); dot(hx + fr * 0.68, ey + fr * 0.02, fr * 0.08, OUT);
        c.lineWidth = LW * 1.6; c.beginPath(); c.moveTo(hx - fr * 0.08, ey - fr * 0.3); c.lineTo(hx + fr * 0.36, ey - fr * 0.16); c.moveTo(hx + fr * 0.92, ey - fr * 0.3); c.lineTo(hx + fr * 0.5, ey - fr * 0.16); c.stroke(); c.lineWidth = LW;
      }
      if (p.mouth) E(hx + fr * 0.4, hy + fr * 0.52, fr * 0.26, fr * 0.16, '#3a1f24');
      if (p.tusks) { Pg([hx + fr * 0.08, hy + fr * 0.62, hx + fr * 0.16, hy + fr * 0.25, hx + fr * 0.28, hy + fr * 0.62], '#f4efdf'); Pg([hx + fr * 0.56, hy + fr * 0.62, hx + fr * 0.68, hy + fr * 0.25, hx + fr * 0.78, hy + fr * 0.62], '#f4efdf'); }
    }
    if (p.helm) { c.beginPath(); c.arc(hx, hy, fr * 1.05, Math.PI, TAU); c.closePath(); c.fillStyle = p.helm; c.fill(); c.stroke(); }
    if (p.crest) Pg([hx - fr * 0.5, hy - fr * 0.85, hx - fr * 0.2, hy - fr * 1.5, hx + fr * 0.05, hy - fr * 0.95, hx + fr * 0.3, hy - fr * 1.4, hx + fr * 0.45, hy - fr * 0.8], p.crest);
    if (p.feather) { Ln([hx - fr * 0.3, hy - fr * 0.8, hx - fr * 0.7, hy - fr * 1.8], '#d6453a', 0.045); Ln([hx + fr * 0.1, hy - fr * 0.9, hx + fr * 0.1, hy - fr * 1.9], '#f2cf63', 0.045); Ln([hx + fr * 0.5, hy - fr * 0.8, hx + fr * 0.9, hy - fr * 1.7], '#d6453a', 0.045); }
    if (p.crown) Pg([hx - fr * 0.75, hy - fr * 0.6, hx - fr * 0.8, hy - fr * 1.35, hx - fr * 0.35, hy - fr * 1.0, hx, hy - fr * 1.5, hx + fr * 0.35, hy - fr * 1.0, hx + fr * 0.8, hy - fr * 1.35, hx + fr * 0.75, hy - fr * 0.6], '#f2cf63');
    weapon(p, o, sw);
  }

  /* ───────── 네 발 짐승 (오른쪽을 본다) ───────── */
  function beast(p, o) {
    const w = o.walk != null, ph = w ? o.walk * TAU : 0, sw = o.atk ? Math.sin(o.atk * Math.PI) : 0;
    const L = p.len || 0.25, Hh = p.ht || 0.14, leg = p.leg || 0.13, by = -leg - Hh * 0.75;
    const wag = Math.sin(o.t * 5 + o.seed) * 0.03;
    if (p.tail === 'bushy') E(-L - 0.07, by - 0.05 + wag, 0.11, 0.055, p.dark, -0.5);
    else if (p.tail === 'long') Ln([-L + 0.02, by, -L - 0.14, by + 0.04, -L - 0.22, by - 0.1 + wag], p.col, 0.045);
    else Ln([-L + 0.02, by - 0.02, -L - 0.07, by - 0.08 + wag], p.dark, 0.04);
    const xs = [-L * 0.72, -L * 0.3, L * 0.3, L * 0.72];
    xs.forEach((x, i) => { const s = w ? Math.sin(ph + (i % 2 ? Math.PI : 0)) * 0.05 : 0; Rr(x - 0.038 + s, by + Hh * 0.4, 0.076, leg + Hh * 0.35, 0.03, i % 2 ? p.col : p.dark); });
    c.translate(sw * 0.06, w ? -Math.abs(Math.sin(ph)) * 0.015 : 0);
    E(0, by, L, Hh, p.col);
    if (p.armor) { c.beginPath(); c.ellipse(-0.01, by - Hh * 0.15, L * 0.8, Hh * 0.75, 0, Math.PI, TAU); c.closePath(); c.fillStyle = p.armor; c.fill(); c.stroke(); }
    if (p.spots) for (let i = 0; i < 6; i++) dot(-L * 0.7 + i * L * 0.27, by - Hh * 0.2 + (i % 2) * Hh * 0.45, 0.022, p.spots);
    if (p.mane) Pg([-L * 0.5, by - Hh * 0.85, -L * 0.25, by - Hh * 1.45, 0, by - Hh * 0.95, L * 0.25, by - Hh * 1.5, L * 0.5, by - Hh * 0.9, L * 0.75, by - Hh * 1.3, L * 0.8, by - Hh * 0.6], p.dark);
    const hr = p.hd || 0.11, hx = L + hr * 0.45, hy = by - Hh * 0.35;
    if (p.ear === 'round') { E(hx - hr * 0.55, hy - hr * 0.8, hr * 0.36, hr * 0.36, p.dark); E(hx + hr * 0.3, hy - hr * 0.85, hr * 0.36, hr * 0.36, p.dark); }
    else if (p.ear) { Pg([hx - hr * 0.75, hy - hr * 0.45, hx - hr * 0.6, hy - hr * 1.5, hx - hr * 0.1, hy - hr * 0.8], p.dark); Pg([hx + hr * 0.05, hy - hr * 0.8, hx + hr * 0.4, hy - hr * 1.5, hx + hr * 0.65, hy - hr * 0.55], p.dark); }
    E(hx, hy, hr, hr * 0.92, p.col);
    E(hx + hr * 0.85, hy + hr * 0.28, hr * 0.62, hr * 0.42, p.snout || p.col);
    dot(hx + hr * 1.3, hy + hr * 0.15, hr * 0.14, OUT);
    dot(hx + hr * 0.3, hy - hr * 0.15, hr * 0.17, p.eye || '#ffd23d'); dot(hx + hr * 0.34, hy - hr * 0.15, hr * 0.08, OUT);
    if (p.tusk) { Pg([hx + hr * 0.75, hy + hr * 0.45, hx + hr * 1.0, hy - hr * 0.25, hx + hr * 1.15, hy + hr * 0.45], '#f4efdf'); }
    if (p.horn) Pg([hx + hr * 1.0, hy + hr * 0.05, hx + hr * 1.55, hy - hr * 1.05, hx + hr * 1.5, hy + hr * 0.2], '#e9e4d4');
    if (p.fangs) { c.fillStyle = '#f4efdf'; c.fillRect(hx + hr * 0.9, hy + hr * 0.55, hr * 0.12, hr * 0.25); c.fillRect(hx + hr * 1.2, hy + hr * 0.5, hr * 0.12, hr * 0.25); }
  }

  /* ───────── 젤리 ───────── */
  function blob(p, o) {
    const sq = 1 + Math.sin(o.t * 5 + o.seed) * 0.07 + (o.walk != null ? Math.sin(o.walk * TAU) * 0.08 : 0);
    const wd = 0.27 / Math.sqrt(sq), ht = 0.4 * sq;
    c.beginPath(); c.moveTo(-wd, 0); c.bezierCurveTo(-wd * 1.25, -ht * 0.9, -wd * 0.5, -ht, 0, -ht); c.bezierCurveTo(wd * 0.5, -ht, wd * 1.25, -ht * 0.9, wd, 0); c.closePath();
    c.fillStyle = p.col; c.fill(); c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.45)'; c.beginPath(); c.ellipse(-wd * 0.4, -ht * 0.68, wd * 0.2, ht * 0.14, -0.5, 0, TAU); c.fill();
    dot(0.02, -ht * 0.42, 0.045, '#fff'); dot(0.15, -ht * 0.42, 0.045, '#fff'); dot(0.035, -ht * 0.41, 0.022, OUT); dot(0.165, -ht * 0.41, 0.022, OUT);
    c.beginPath(); c.arc(0.09, -ht * 0.26, 0.05, 0.2, Math.PI - 0.2); c.stroke();
  }

  /* ───────── 날짐승 ───────── */
  function flyer(p, o) {
    const flap = Math.sin(o.t * (p.big ? 7 : 17) + o.seed), wy = -0.3 - flap * (p.big ? 0.22 : 0.16), span = p.span || 0.38;
    const wing = (sx) => Pg([sx * 0.06, -0.3, sx * span * 0.6, wy - 0.12, sx * span, wy, sx * span * 0.78, wy + 0.1, sx * span * 0.55, wy + 0.04, sx * span * 0.36, wy + 0.14, sx * 0.08, -0.2], p.wing);
    if (p.big) Ln([-0.12, -0.22, -0.34, -0.12, -0.5, -0.2 + flap * 0.04], p.col, 0.07);
    wing(-1); wing(1);
    if (p.big) {
      E(0, -0.28, 0.2, 0.13, p.col); E(0.02, -0.23, 0.14, 0.07, p.belly);
      Ln([0.14, -0.32, 0.28, -0.46], p.col, 0.09);
      E(0.33, -0.5, 0.11, 0.085, p.col); E(0.43, -0.47, 0.07, 0.05, p.col);
      Pg([0.25, -0.56, 0.18, -0.72, 0.31, -0.6], '#e9e4d4'); Pg([0.33, -0.58, 0.3, -0.74, 0.39, -0.59], '#e9e4d4');
      dot(0.36, -0.52, 0.028, '#ffd23d'); dot(0.37, -0.52, 0.013, OUT);
      if (o.atk) glow(0.5, -0.44, 0.2, 'rgba(255,138,61,0.9)');
    } else if (p.bird) {
      Pg([-0.06, -0.2, -0.16, -0.06, -0.08, -0.1, -0.03, -0.02, 0.02, -0.12], p.wing);            // 꼬리깃
      Ln([-0.03, -0.17, -0.05, -0.08], '#e9b949', 0.022); Ln([0.04, -0.17, 0.05, -0.08], '#e9b949', 0.022); // 발톱
      E(0, -0.27, 0.1, 0.13, p.col); E(0.01, -0.23, 0.065, 0.075, p.belly);
      E(0.08, -0.42, 0.085, 0.08, p.skin);                                                           // 얼굴
      Pg([0.01, -0.5, -0.08, -0.4, -0.03, -0.34, 0.03, -0.46], p.hair); Pg([0.02, -0.5, 0.16, -0.5, 0.1, -0.44], p.hair);
      Pg([0.15, -0.42, 0.24, -0.39, 0.15, -0.37], '#e9b949');                                        // 부리
      dot(0.11, -0.43, 0.02, '#ff5a4a');
    } else {
      E(0, -0.28, 0.1, 0.12, p.col);
      Pg([-0.08, -0.36, -0.1, -0.5, -0.01, -0.39], p.col); Pg([0.08, -0.36, 0.1, -0.5, 0.01, -0.39], p.col);
      dot(-0.035, -0.3, 0.025, '#ff5a4a'); dot(0.035, -0.3, 0.025, '#ff5a4a');
      c.fillStyle = '#fff'; c.fillRect(-0.025, -0.24, 0.015, 0.035); c.fillRect(0.01, -0.24, 0.015, 0.035);
    }
  }

  /* ───────── 거미 ───────── */
  function spider(p, o) {
    const ph = (o.walk != null ? o.walk : (o.t * 0.3) % 1) * TAU;
    for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) {
      const a = -0.5 + i * 0.36, s = Math.sin(ph + i * 1.6 + (sx > 0 ? 0 : Math.PI)) * (o.walk != null ? 0.035 : 0.008);
      Ln([sx * 0.06, -0.17, sx * (0.17 + Math.abs(a) * 0.04), -0.32 + a * 0.08, sx * (0.3 + i * 0.012) + s, -0.01 - (s > 0 ? s : 0)], p.dark, 0.032);
    }
    E(-0.07, -0.19, 0.16, 0.14, p.col); Pg([-0.13, -0.24, -0.07, -0.3, -0.01, -0.24, -0.07, -0.13], p.mark);
    E(0.12, -0.17, 0.09, 0.085, p.dark);
    for (const [x, y] of [[0.13, -0.2], [0.18, -0.19], [0.15, -0.15], [0.1, -0.16]]) dot(x, y, 0.016, '#ff5a4a');
    c.fillStyle = '#f4efdf'; c.fillRect(0.17, -0.12, 0.014, 0.04); c.fillRect(0.2, -0.13, 0.014, 0.04);
  }

  /* ───────── 유령 ───────── */
  function ghost(p, o) {
    c.translate(0, -0.1 + Math.sin(o.t * 3 + o.seed) * 0.03);
    c.globalAlpha *= 0.82;
    c.beginPath(); c.moveTo(-0.2, -0.02);
    c.bezierCurveTo(-0.24, -0.55, -0.12, -0.66, 0, -0.66); c.bezierCurveTo(0.12, -0.66, 0.24, -0.55, 0.2, -0.02);
    for (let i = 0; i < 4; i++) { const x = 0.2 - (i + 0.5) * 0.1, wv = Math.sin(o.t * 6 + i * 1.7 + o.seed) * 0.025; c.quadraticCurveTo(x + 0.025, 0.06 + wv, x - 0.05, -0.02); }
    c.closePath(); c.fillStyle = p.col; c.fill(); c.stroke();
    c.globalAlpha /= 0.82;
    E(-0.02, -0.42, 0.04, 0.06, '#232638'); E(0.11, -0.42, 0.04, 0.06, '#232638'); E(0.05, -0.28, 0.035, o.atk ? 0.07 : 0.045, '#232638');
    Ln([-0.2, -0.3, -0.31, -0.22 + Math.sin(o.t * 4) * 0.02], p.col, 0.055); Ln([0.2, -0.3, 0.31, -0.25 + Math.cos(o.t * 4) * 0.02], p.col, 0.055);
  }

  /* ───────── 골렘 ───────── */
  function golem(p, o) {
    const w = o.walk != null, ph = w ? o.walk * TAU : 0, sw = o.atk ? Math.sin(o.atk * Math.PI) : 0;
    for (const sx of [-1, 1]) Rr(sx * 0.11 - 0.07 + (w ? sx * Math.sin(ph) * 0.03 : 0), -0.16, 0.14, 0.16, 0.03, p.dark);
    c.translate(0, w ? -Math.abs(Math.sin(ph)) * 0.015 : 0);
    Rr(-0.33, -0.44, 0.13, 0.3, 0.05, p.dark);
    Rr(-0.21, -0.54, 0.42, 0.42, 0.08, p.col);
    Ln([-0.1, -0.5, -0.03, -0.38, -0.1, -0.27], p.dark, 0.02); Ln([0.1, -0.2, 0.15, -0.32], p.dark, 0.02);
    if (p.rune) { glow(0.02, -0.33, 0.16, p.rune); Ln([0.02, -0.42, -0.04, -0.33, 0.08, -0.33, 0.02, -0.24], p.rune, 0.025); }
    if (p.moss) { E(-0.12, -0.53, 0.09, 0.035, p.moss); E(0.13, -0.5, 0.06, 0.03, p.moss); }
    Rr(-0.1, -0.72, 0.22, 0.2, 0.05, p.col);
    c.fillStyle = '#20222c'; c.fillRect(-0.05, -0.65, 0.16, 0.06);
    glow(0.04, -0.62, 0.1, p.eye); dot(0.0, -0.62, 0.022, p.eye); dot(0.08, -0.62, 0.022, p.eye);
    c.save(); c.translate(0.24, -0.46); c.rotate(-sw * 1.1);
    Rr(-0.06, -0.02, 0.14, 0.3, 0.05, p.col); Rr(-0.09, 0.22, 0.2, 0.16, 0.05, p.dark);
    c.restore();
  }

  /* ───────── 공성추 ───────── */
  function ramCart(p, o) {
    const roll = (o.walk != null ? o.walk : 0) * TAU, sw = o.atk ? Math.sin(o.atk * Math.PI) : 0;
    Pg([-0.3, -0.12, -0.24, -0.5, 0.24, -0.5, 0.3, -0.12], '#6b4a2e');
    Pg([-0.33, -0.48, 0, -0.68, 0.33, -0.48], '#8a5a2b');
    c.fillStyle = '#3a2a22'; c.fillRect(-0.2, -0.42, 0.4, 0.2);
    c.save(); c.translate(sw * 0.16 + Math.sin(o.t * 3 + o.seed) * 0.01, 0);
    Rr(-0.3, -0.38, 0.6, 0.12, 0.05, '#a8733f');
    Rr(0.26, -0.42, 0.16, 0.2, 0.06, '#8d96a6'); Pg([0.42, -0.4, 0.5, -0.32, 0.42, -0.24], '#8d96a6');
    c.restore();
    Ln([-0.22, -0.5, -0.18, -0.32], '#2b2420', 0.02); Ln([0.2, -0.5, 0.16, -0.32], '#2b2420', 0.02);
    for (const x of [-0.19, 0.19]) {
      E(x, -0.09, 0.1, 0.1, '#4a3526'); dot(x, -0.09, 0.03, '#8d96a6');
      c.beginPath(); c.moveTo(x + Math.cos(roll) * 0.09, -0.09 + Math.sin(roll) * 0.09); c.lineTo(x - Math.cos(roll) * 0.09, -0.09 - Math.sin(roll) * 0.09); c.stroke();
    }
  }

  /* ───────── 투석기 ───────── */
  function catapult(p, o) {
    const roll = (o.walk != null ? o.walk : 0) * TAU, sw = o.atk ? Math.sin(o.atk * Math.PI) : 0;
    Pg([-0.34, -0.1, -0.3, -0.24, 0.3, -0.24, 0.34, -0.1], '#6b4a2e');                 // 받침대
    Pg([-0.06, -0.24, 0.02, -0.56, 0.1, -0.24], '#8a5a2b');                            // 지지대
    c.save(); c.translate(0.02, -0.52); c.rotate(-0.55 + sw * 1.5 + Math.sin(o.t * 2 + o.seed) * 0.015);
    Rr(-0.44, -0.03, 0.6, 0.06, 0.02, '#a8733f');                                      // 팔
    E(-0.42, 0, 0.085, 0.07, '#4a3526');                                               // 바구니
    if (!o.atk) E(-0.42, -0.04, 0.06, 0.055, '#8b8f9c');                               // 장전된 돌
    Rr(0.12, -0.05, 0.1, 0.12, 0.02, '#5a6078');                                       // 추
    c.restore();
    Ln([-0.22, -0.24, 0.02, -0.5], '#2b2420', 0.02);
    for (const x of [-0.22, 0.22]) {
      E(x, -0.09, 0.1, 0.1, '#4a3526'); dot(x, -0.09, 0.03, '#8d96a6');
      c.beginPath(); c.moveTo(x + Math.cos(roll) * 0.09, -0.09 + Math.sin(roll) * 0.09); c.lineTo(x - Math.cos(roll) * 0.09, -0.09 - Math.sin(roll) * 0.09); c.stroke();
    }
  }

  /* ───────── 종류별 설정 ───────── */
  const ART = {
    goblin: { f: biped, sc: 0.74, p: { skin: '#86b85c', cloth: '#7a5a3a', ears: 1, hr: 0.19, weapon: 'dagger', trim: '#4a3526' } },
    wolf: { f: beast, sc: 0.92, p: { col: '#8d93a3', dark: '#5f6475', snout: '#c9cdd8', ear: 1, tail: 'bushy', fangs: 1 } },
    slime: { f: blob, sc: 0.95, p: { col: 'rgba(110,205,120,0.9)' } },
    slimelet: { f: blob, sc: 0.95, p: { col: 'rgba(150,225,140,0.9)' } },
    orc: { f: biped, sc: 0.98, p: { skin: '#5f8f4c', cloth: '#5a4636', hr: 0.17, tusks: 1, weapon: 'axe', pads: '#8d96a6', trim: '#2b2420' } },
    bomber: { f: biped, sc: 0.72, p: { skin: '#86b85c', cloth: '#b0443a', ears: 1, hr: 0.19, weapon: 'bomb' } },
    shaman: { f: biped, sc: 0.78, p: { skin: '#86b85c', cloth: '#7a4fb0', robe: 1, ears: 1, hr: 0.18, feather: 1, weapon: 'staff', skullTop: 1 } },
    skeleton: { f: biped, sc: 0.8, p: { skin: '#e9e4d4', cloth: '#3a3d4d', ribs: 1, head: 'skull', weapon: 'sword', blade: '#a8a08a', feet: '#d8d2c4' } },
    zombie: { f: biped, sc: 0.9, p: { skin: '#8fa58a', cloth: '#5d6b7a', armsOut: 1, mouth: 1, weapon: 'none', trim: '#3a4350' } },
    skarcher: { f: biped, sc: 0.8, p: { skin: '#e9e4d4', cloth: '#4a3f33', ribs: 1, head: 'skull', hood: '#5a4636', weapon: 'bow', feet: '#d8d2c4' } },
    ghost: { f: ghost, sc: 0.9, p: { col: '#dfe6ff' } },
    necro: { f: biped, sc: 0.88, p: { skin: '#2b2638', cloth: '#3b2f55', robe: 1, hood: '#2a2140', eye: '#7dff9a', weapon: 'staff', orb: '#7dff9a' } },
    spider: { f: spider, sc: 0.95, p: { col: '#5a3d6b', dark: '#3a2748', mark: '#d6453a' } },
    boar: { f: beast, sc: 0.95, p: { col: '#8a5a3c', dark: '#5f3d28', snout: '#c98f6a', ear: 1, tusk: 1, mane: 1, len: 0.26, ht: 0.16, leg: 0.1 } },
    bat: { f: flyer, sc: 0.9, p: { col: '#4a3558', wing: '#6b4a7a' } },
    bear: { f: beast, sc: 1.0, p: { col: '#7a5236', dark: '#553823', snout: '#c9a27a', ear: 'round', len: 0.28, ht: 0.19, leg: 0.12, hd: 0.13, eye: '#fff8d6' } },
    leopard: { f: beast, sc: 0.95, p: { col: '#e0b04a', dark: '#b8862f', snout: '#f4e3b8', ear: 1, tail: 'long', spots: '#4a3526', len: 0.28, ht: 0.11, leg: 0.14, hd: 0.1, fangs: 1 } },
    lizard: { f: biped, sc: 0.82, p: { skin: '#4fb09a', cloth: '#6b5a3a', head: 'snout', tail: 1, crest: '#d6453a', weapon: 'spear', pads: '#8d96a6' } },
    rhino: { f: beast, sc: 1.0, p: { col: '#8e96a3', dark: '#646b78', horn: 1, armor: '#5d6b7a', len: 0.29, ht: 0.18, leg: 0.1, hd: 0.13, eye: '#fff8d6' } },
    runeguard: { f: biped, sc: 0.88, p: { skin: '#5d6b8a', cloth: '#3f4a6b', helm: '#8d96a6', eye: '#7fe9ff', weapon: 'none', shield: '#2f3a5c', rune: '#7fe9ff', pads: '#8d96a6' } },
    golem: { f: golem, sc: 0.9, p: { col: '#8d8f9a', dark: '#62646f', eye: '#ffb347' } },
    ram: { f: ramCart, sc: 0.95, p: {} },
    goblinKing: { f: biped, sc: 0.95, p: { skin: '#7aa852', cloth: '#8a2f2f', ears: 1, hr: 0.19, tusks: 1, crown: 1, cape: '#b0443a', weapon: 'club', pads: '#f2cf63', trim: '#f2cf63' } },
    lich: { f: biped, sc: 0.95, p: { skin: '#e9e4d4', cloth: '#4b2f7a', robe: 1, float: 1, head: 'skull', eye: '#c98bff', crown: 1, weapon: 'staff', orb: '#c98bff', aura: 'rgba(165,139,240,0.35)', cape: '#2a1a4a' } },
    wyvern: { f: flyer, sc: 1.0, p: { big: 1, col: '#4f8f5a', belly: '#d9c98a', wing: '#c9643f', span: 0.6 } },
    shieldorc: { f: biped, sc: 1.04, p: { skin: '#5f8f4c', cloth: '#4a4233', hr: 0.17, tusks: 1, helm: '#c9a84a', weapon: 'none', shield: '#8a5a2b', rune: '#ffd166', pads: '#c9a84a', trim: '#2b2420', aura: 'rgba(255,209,102,0.2)' } },
    shade: { f: biped, sc: 0.86, p: { skin: '#241f33', cloth: '#1d1830', robe: 1, float: 1, hood: '#15112a', eye: '#ff5a7a', weapon: 'dagger', blade: '#c9b8f0', cape: '#15112a' } },
    alpha: { f: beast, sc: 1.02, p: { col: '#4a4f63', dark: '#2c3040', snout: '#9aa0b3', ear: 1, tail: 'bushy', fangs: 1, mane: 1, eye: '#ff5a4a', len: 0.28, ht: 0.16, hd: 0.125 } },
    mirror: { f: biped, sc: 0.96, p: { skin: '#aeb8c8', cloth: '#6b7890', helm: '#dbe3ee', eye: '#ffffff', weapon: 'sword', blade: '#eef4ff', shield: '#cfe6ff', rune: '#ffffff', pads: '#dbe3ee', trim: '#3f4a6b' } },
    goldgob: { f: biped, sc: 0.74, p: { skin: '#f2cf63', cloth: '#a8762a', ears: 1, hr: 0.19, weapon: 'none', sack: 1, trim: '#6b4a1e', feet: '#6b4a1e', aura: 'rgba(255,214,102,0.22)' } },
    goldboar: { f: beast, sc: 0.98, p: { col: '#f0c64a', dark: '#b8862f', snout: '#f7e3a0', ear: 1, tusk: 1, mane: 1, armor: '#d99a2e', len: 0.26, ht: 0.16, leg: 0.1, eye: '#fff8d6' } },
    goldking: { f: biped, sc: 0.92, p: { skin: '#f2cf63', cloth: '#5a3d8a', ears: 1, hr: 0.19, tusks: 1, crown: 1, cape: '#3a2a6b', weapon: 'none', sack: 1.5, pads: '#ffe58a', trim: '#ffe58a', feet: '#3a2a6b', aura: 'rgba(255,214,102,0.32)' } },
    harpy: { f: flyer, sc: 0.95, p: { bird: 1, col: '#8a6a4a', belly: '#d9c9a0', wing: '#b98a5a', skin: '#f0d0a8', hair: '#c9483f', span: 0.42 } },
    catapult: { f: catapult, sc: 0.98, p: {} },
    titan: { f: golem, sc: 0.95, p: { col: '#7a8478', dark: '#535c52', eye: '#7fe9ff', rune: '#f2cf63', moss: '#5f8f4c' } },
  };

  /* 발밑 가운데가 (px, py + 그림자 높이). o: { face, t, walk, atk, size, seed } */
  RD.drawMonster = function (ctx, type, px, py, S, o) {
    const a = ART[type] || ART.goblin;
    const size = o.size || 1, k = S * a.sc * size;
    c = ctx; LW = 0.03 / (a.sc * size);
    ctx.save();
    ctx.translate(px, py);
    ctx.scale((o.face || 1) * k, k);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = OUT; ctx.lineWidth = LW;
    a.f(a.p, { t: o.t || 0, walk: o.walk, atk: o.atk || 0, seed: o.seed || 0 });
    ctx.restore();
  };
  /* 그림의 대략적인 키 (칸 단위) — 체력 막대 위치용 */
  RD.monsterHeight = function (type) { const a = ART[type] || ART.goblin; return a.sc * (a.f === beast || a.f === blob || a.f === spider ? 0.48 : a.f === ramCart || a.f === catapult ? 0.7 : 0.82); };

  const portraits = new Map();
  RD.monsterPortrait = function (type) {
    if (portraits.has(type)) return portraits.get(type);
    const size = 56, dpr = 2;
    const cv = document.createElement('canvas');
    cv.width = cv.height = size * dpr;
    const x = cv.getContext('2d');
    x.scale(dpr, dpr);
    const a = ART[type] || ART.goblin, tall = RD.monsterHeight(type);
    RD.drawMonster(x, type, size * 0.5, size * (0.5 + tall * 0.42), size * 0.95, { face: 1, t: 1.3, seed: 1 });
    const url = cv.toDataURL('image/png');
    portraits.set(type, url);
    return url;
  };
})(typeof window !== 'undefined' ? window : globalThis);

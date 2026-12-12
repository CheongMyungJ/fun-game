/* 몽글몽글 동물 선수 그리기 (앞모습/뒷모습, 달리기·스윙·표정 애니메이션) */
(function (root) {
  'use strict';
  const MG = root.MG;
  const INK = MG.INK;
  const PI = Math.PI;

  function ell(ctx, x, y, rx, ry, rot, fill, lw) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot || 0, 0, PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (lw) { ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke(); }
  }

  function tri(ctx, ax, ay, bx, by, cx, cy, fill, lw) {
    ctx.beginPath();
    ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(cx, cy); ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (lw) { ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke(); }
  }

  function ease(u) { return 1 - Math.pow(1 - u, 3); }
  // 어떤 동물로 그릴지: 직접 만든 캐릭터와 스토리의 등장인물은 종(sp)을 따로 가진다
  const kind = ch => ch.sp || ch.id;
  const NOWEAR = {};

  // 라켓 손 위치와 각도 (a: 위쪽 기준, 라켓 든 쪽으로 +)
  function racketPose(o, side) {
    const c = o.charge || 0;
    let hx = side * 0.44, hy = -0.62, a = side * 0.55;
    if (o.swingT >= 0) {
      const u = Math.min(1, o.swingT / 0.24), e = ease(u);
      if (o.swingKind === 'bh') {
        a = MG.lerp(-side * 2.0, side * 1.4, e);
        hx = MG.lerp(-side * 0.28, side * 0.46, e); hy = MG.lerp(-0.62, -0.72, e);
      } else if (o.swingKind === 'smash' || o.swingKind === 'serve') {
        a = MG.lerp(-side * 0.7, side * 2.5, e);
        hx = side * MG.lerp(0.3, 0.2, e); hy = MG.lerp(-1.28, -0.95, e);
      } else {
        a = MG.lerp(side * 2.3, -side * 1.2, e);
        hx = MG.lerp(side * 0.5, side * 0.02, e); hy = MG.lerp(-0.62, -0.76, e);
      }
    } else if (o.tossing) {
      a = -side * 0.5; hx = side * 0.36; hy = -1.12;
    } else if (o.emote === 'joy') {
      a = side * 0.25; hx = side * 0.5; hy = -1.15;
    } else if (c > 0 || o.charging) {
      a = side * (1.9 + 0.35 * c) + Math.sin(o.t * 42) * 0.05 * c;
      hx = side * 0.5; hy = -0.6;
    } else if (o.emote === 'sad') {
      a = side * 2.6; hx = side * 0.42; hy = -0.5;
    }
    return { hx, hy, a };
  }

  function drawRacket(ctx, hx, hy, a, lw, alpha, color, gut) {
    const dx = Math.sin(a), dy = -Math.cos(a);
    ctx.globalAlpha = alpha;
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK; ctx.lineWidth = 0.085;
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + dx * 0.3, hy + dy * 0.3); ctx.stroke();
    const cx = hx + dx * 0.52, cy = hy + dy * 0.52;
    ctx.beginPath(); ctx.ellipse(cx, cy, 0.19, 0.25, a, 0, PI * 2);
    ctx.fillStyle = gut || 'rgba(255,255,255,0.42)'; ctx.fill();
    ctx.lineWidth = 0.1; ctx.strokeStyle = INK; ctx.stroke();
    ctx.lineWidth = 0.05; ctx.strokeStyle = color; ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // ───────── 꾸미기(ch.wear = { hat, face, body, rk }) ─────────
  // 라켓 스킨: [테 색, 줄 색]
  const RK = {
    mint: ['#7CE8C4', 'rgba(220,255,244,0.5)'], berry: ['#FF7FA0', 'rgba(255,224,232,0.5)'],
    bolt: ['#5CC8FF', 'rgba(255,240,120,0.55)'], night: ['#6A58B0', 'rgba(60,40,110,0.55)'],
    gold: ['#FFC93C', 'rgba(255,240,170,0.6)'],
  };
  function racketSkin(ch, t) {
    const k = ch.wear && ch.wear.rk;
    if (k === 'rainbow') return ['hsl(' + Math.floor((t * 90 + 330) % 360) + ', 95%, 62%)', 'rgba(255,255,255,0.5)'];
    return (k && RK[k]) || [ch.racket || '#FFE45C', null];
  }

  function path(ctx, pts, fill, lw) {
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (lw) { ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke(); }
  }
  function line(ctx, ax, ay, bx, by, col, w) {
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by);
    ctx.lineCap = 'round'; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
  }
  // 머리 윗부분을 덮는 모양(모자의 몸통). a0 가 클수록 얕게 덮는다
  function dome(ctx, hy, a0, fill, lw, grow) {
    const g = grow || 0;
    ctx.beginPath();
    ctx.ellipse(0, hy, 0.47 + g, 0.45 + g, 0, PI * (1 + a0), PI * (2 - a0));
    ctx.closePath();
    ctx.fillStyle = fill; ctx.fill();
    ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
  }

  // 등에 다는 것(망토·날개): 앞모습에서는 몸통 뒤에, 뒷모습에서는 몸통 위에 그린다
  function drawBackItem(ctx, k, by, o, lw) {
    const t = o.t || 0;
    const sw = Math.sin(t * 2.6) * 0.025 + (o.moving ? Math.sin(o.runPhase) * 0.05 : 0);
    if (k === 'cape' || k === 'champ') {
      const col = k === 'cape' ? '#FF5A6E' : '#7B5BD6';
      ctx.beginPath();
      ctx.moveTo(-0.3, by - 0.3);
      ctx.quadraticCurveTo(-0.66 - sw, by + 0.12, -0.52 + sw, by + 0.5);
      ctx.quadraticCurveTo(0, by + 0.64, 0.52 + sw, by + 0.5);
      ctx.quadraticCurveTo(0.66 - sw, by + 0.12, 0.3, by - 0.3);
      ctx.closePath();
      ctx.fillStyle = col; ctx.fill();
      ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke();
      if (k === 'champ') {
        // 금빛 단과 별
        ctx.beginPath();
        ctx.moveTo(-0.47 + sw, by + 0.43); ctx.quadraticCurveTo(0, by + 0.56, 0.47 + sw, by + 0.43);
        ctx.strokeStyle = '#FFD23F'; ctx.lineWidth = 0.06; ctx.lineCap = 'round'; ctx.stroke();
        if (o.view === 'back') star(ctx, 0, by + 0.08, 0.13, '#FFD23F', lw * 0.8);
      }
    } else if (k === 'wings') {
      // 어깨 뒤에서 위로 펼쳐지는 날개(깃 끝이 세 갈래)
      const fl = Math.sin(t * 5) * 0.035;
      for (let i = -1; i <= 1; i += 2) {
        ctx.beginPath();
        ctx.moveTo(i * 0.18, by - 0.3);
        ctx.quadraticCurveTo(i * 0.46, by - 0.84 - fl, i * 0.84, by - 0.66 - fl);
        ctx.quadraticCurveTo(i * 0.82, by - 0.4, i * 0.64, by - 0.34);
        ctx.quadraticCurveTo(i * 0.7, by - 0.16, i * 0.48, by - 0.14);
        ctx.quadraticCurveTo(i * 0.48, by + 0.02, i * 0.2, by - 0.04);
        ctx.closePath();
        ctx.fillStyle = '#FFFFFF'; ctx.fill();
        ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
        line(ctx, i * 0.3, by - 0.3, i * 0.6, by - 0.52 - fl, '#D9E6F5', 0.035);
      }
    }
  }

  function star(ctx, x, y, r, fill, lw) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -PI / 2 + i * PI / 5, rr = i % 2 ? r * 0.45 : r;
      if (i) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fillStyle = fill; ctx.fill();
    if (lw) { ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke(); }
  }

  // 목에 두르는 것(목도리·메달): 몸통과 머리 사이에 그린다
  function drawNeckItem(ctx, k, by, back, lw, side) {
    if (k === 'scarf') {
      const x = -side * 0.17;
      path(ctx, [x - 0.085, by - 0.36, x + 0.085, by - 0.36, x + 0.1, by + 0.02, x - 0.07, by + 0.02], '#FF8A3D', lw);
      line(ctx, x - 0.06, by - 0.07, x + 0.09, by - 0.07, '#FFE45C', 0.04);
      ctx.beginPath(); ctx.ellipse(0, by - 0.36, 0.33, 0.115, 0, 0, PI * 2);
      ctx.fillStyle = '#FF8A3D'; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke();
    } else if (k === 'medal') {
      if (back) { line(ctx, -0.2, by - 0.34, 0.2, by - 0.34, INK, 0.11); line(ctx, -0.2, by - 0.34, 0.2, by - 0.34, '#4DA6FF', 0.06); return; }
      for (let i = -1; i <= 1; i += 2) { line(ctx, i * 0.2, by - 0.36, 0, by - 0.06, INK, 0.11); line(ctx, i * 0.2, by - 0.36, 0, by - 0.06, '#4DA6FF', 0.06); }
      ell(ctx, 0, by - 0.01, 0.11, 0.11, 0, '#FFD23F', lw);
      star(ctx, 0, by - 0.01, 0.055, '#FFF3B0', 0);
    }
  }

  // 얼굴에 쓰는 것(앞모습만). 가면은 눈 아래에 깔려야 해서 drawFace 안에서 따로 그린다
  function drawFaceItem(ctx, k, hy) {
    const ey = hy - 0.02;
    if (k === 'glasses') {
      line(ctx, -0.06, ey, 0.06, ey, INK, 0.035);
      for (let i = -1; i <= 1; i += 2) {
        ctx.beginPath(); ctx.arc(i * 0.175, ey, 0.115, 0, PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fill();
        ctx.lineWidth = 0.04; ctx.strokeStyle = INK; ctx.stroke();
      }
    } else if (k === 'sun') {
      line(ctx, -0.07, ey - 0.02, 0.07, ey - 0.02, INK, 0.045);
      for (let i = -1; i <= 1; i += 2) {
        line(ctx, i * 0.3, ey - 0.03, i * 0.45, ey - 0.06, INK, 0.04);
        ell(ctx, i * 0.18, ey, 0.14, 0.105, 0, '#3B2A4A', 0);
        line(ctx, i * 0.18 - 0.07, ey - 0.03, i * 0.18 - 0.02, ey - 0.055, 'rgba(255,255,255,0.75)', 0.025);
      }
    } else if (k === 'patch') {
      ctx.save(); ctx.translate(0.29, hy + 0.03); ctx.rotate(-0.55);
      ctx.beginPath(); ctx.rect(-0.11, -0.045, 0.22, 0.09);
      ctx.fillStyle = '#F3C79B'; ctx.fill(); ctx.lineWidth = 0.03; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
      ctx.fillStyle = '#FBE3C8'; ctx.fillRect(-0.04, -0.03, 0.08, 0.06);
      ctx.restore();
    }
  }

  function drawHat(ctx, k, hy, o, lw) {
    const back = o.view === 'back', t = o.t || 0;
    const sd = back ? 1 : -1; // 한쪽에 다는 장식은 앞뒤에서 같은 자리에 보이게
    switch (k) {
      case 'cap':
        dome(ctx, hy, 0.14, o.outfit, lw, 0.012);
        if (!back) ell(ctx, 0, hy - 0.2, 0.4, 0.085, 0, '#FFFFFF', lw);
        else { ctx.beginPath(); ctx.arc(0, hy - 0.19, 0.085, PI, PI * 2); ctx.fillStyle = INK; ctx.fill(); }
        ell(ctx, 0, hy - 0.46, 0.055, 0.04, 0, '#FFFFFF', lw * 0.8);
        break;
      case 'beanie':
        dome(ctx, hy, 0.12, '#7FD4FF', lw, 0.02);
        ctx.beginPath(); ctx.ellipse(0, hy - 0.2, 0.46, 0.085, 0, 0, PI * 2);
        ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke();
        ell(ctx, 0, hy - 0.52, 0.11, 0.11, 0, '#FFFFFF', lw);
        break;
      case 'straw':
        ell(ctx, 0, hy - 0.25, 0.68, 0.13, 0, '#F6D98A', lw);
        dome(ctx, hy, 0.19, '#F6D98A', lw, 0.01);
        ctx.beginPath(); ctx.ellipse(0, hy - 0.25, 0.4, 0.07, 0, 0, PI);
        ctx.strokeStyle = '#FF6B8B'; ctx.lineWidth = 0.075; ctx.lineCap = 'butt'; ctx.stroke();
        break;
      case 'bow': {
        const x = sd * 0.25, y = hy - 0.39;
        tri(ctx, x, y, x - 0.2, y - 0.14, x - 0.2, y + 0.12, '#FF7FA0', lw);
        tri(ctx, x, y, x + 0.2, y - 0.14, x + 0.2, y + 0.12, '#FF7FA0', lw);
        ell(ctx, x, y, 0.06, 0.07, 0, '#FF5A86', lw);
        break;
      }
      case 'flower': {
        const x = sd * 0.28, y = hy - 0.34;
        for (let i = 0; i < 5; i++) { const a = -PI / 2 + i * PI * 0.4; ell(ctx, x + Math.cos(a) * 0.095, y + Math.sin(a) * 0.095, 0.075, 0.075, 0, '#FF9DB4', lw * 0.8); }
        ell(ctx, x, y, 0.065, 0.065, 0, '#FFD23F', lw * 0.8);
        break;
      }
      case 'sprout': {
        const sw = Math.sin(t * 3) * 0.03, tx = 0.01 + sw, ty = hy - 0.64;
        line(ctx, 0, hy - 0.42, tx, ty, INK, 0.085); line(ctx, 0, hy - 0.42, tx, ty, '#6DDB8B', 0.04);
        ell(ctx, tx - 0.11, ty - 0.03, 0.12, 0.065, 0.5, '#6DDB8B', lw);
        ell(ctx, tx + 0.11, ty - 0.03, 0.12, 0.065, -0.5, '#6DDB8B', lw);
        break;
      }
      case 'party':
        path(ctx, [-0.2, hy - 0.37, 0.2, hy - 0.37, 0.03, hy - 0.96], '#FF8A3D', lw);
        line(ctx, -0.115, hy - 0.52, 0.125, hy - 0.57, '#FFFFFF', 0.05);
        line(ctx, -0.045, hy - 0.71, 0.075, hy - 0.74, '#FFFFFF', 0.045);
        ell(ctx, 0.03, hy - 0.97, 0.075, 0.075, 0, '#FFD23F', lw);
        break;
      case 'phones':
        ctx.beginPath(); ctx.arc(0, hy, 0.5, PI * 1.1, PI * 1.9);
        ctx.lineCap = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 0.14; ctx.stroke();
        ctx.strokeStyle = '#5C5470'; ctx.lineWidth = 0.07; ctx.stroke();
        for (let i = -1; i <= 1; i += 2) ell(ctx, i * 0.47, hy + 0.02, 0.1, 0.16, 0, '#8E7BD6', lw);
        break;
      case 'halo': {
        const y = hy - 0.63 + Math.sin(t * 2.2) * 0.015;
        ctx.beginPath(); ctx.ellipse(0, y, 0.27, 0.075, 0, 0, PI * 2);
        ctx.strokeStyle = INK; ctx.lineWidth = 0.11; ctx.stroke();
        ctx.strokeStyle = '#FFE45C'; ctx.lineWidth = 0.055; ctx.stroke();
        break;
      }
      case 'crown':
        path(ctx, [-0.24, hy - 0.35, -0.27, hy - 0.63, -0.12, hy - 0.5, 0, hy - 0.7, 0.12, hy - 0.5, 0.27, hy - 0.63, 0.24, hy - 0.35], '#FFD23F', lw);
        ell(ctx, 0, hy - 0.44, 0.045, 0.045, 0, '#FF6B8B', lw * 0.7);
        for (let i = -1; i <= 1; i += 2) ell(ctx, i * 0.15, hy - 0.42, 0.03, 0.03, 0, '#5CC8FF', lw * 0.6);
        break;
    }
  }

  function drawEars(ctx, ch, hy, view) {
    const lw = 0.045;
    const front = view === 'front';
    for (let i = -1; i <= 1; i += 2) {
      switch (kind(ch)) {
        case 'cat':
          tri(ctx, i * 0.12, hy - 0.38, i * 0.44, hy - 0.2, i * 0.4, hy - 0.62, ch.fur, lw);
          if (front) tri(ctx, i * 0.2, hy - 0.37, i * 0.38, hy - 0.27, i * 0.36, hy - 0.52, '#FF9DB4', 0);
          break;
        case 'fox':
          tri(ctx, i * 0.1, hy - 0.38, i * 0.46, hy - 0.18, i * 0.44, hy - 0.72, ch.fur, lw);
          tri(ctx, i * 0.34, hy - 0.52, i * 0.455, hy - 0.46, i * 0.44, hy - 0.72, ch.dark, lw);
          if (front) tri(ctx, i * 0.2, hy - 0.36, i * 0.38, hy - 0.26, i * 0.37, hy - 0.5, '#FFE9DC', 0);
          break;
        case 'bear':
          ell(ctx, i * 0.34, hy - 0.37, 0.15, 0.15, 0, ch.fur, lw);
          if (front) ell(ctx, i * 0.34, hy - 0.37, 0.08, 0.08, 0, ch.fur2, 0);
          break;
        case 'panda':
          ell(ctx, i * 0.35, hy - 0.36, 0.16, 0.16, 0, ch.dark, lw);
          break;
        case 'rabbit':
          ell(ctx, i * 0.17, hy - 0.72, 0.105, 0.36, i * 0.12, ch.fur, lw);
          if (front) ell(ctx, i * 0.17, hy - 0.7, 0.05, 0.26, i * 0.12, '#FFC2D2', 0);
          break;
        case 'pig':
          tri(ctx, i * 0.16, hy - 0.42, i * 0.42, hy - 0.26, i * 0.4, hy - 0.52, ch.fur2, lw);
          break;
        default: break;
      }
    }
  }

  function drawDogEars(ctx, ch, hy) {
    for (let i = -1; i <= 1; i += 2) ell(ctx, i * 0.43, hy - 0.08, 0.14, 0.27, i * -0.3, ch.dark, 0.045);
  }

  function drawFace(ctx, ch, hy, emote, mask) {
    const ey = hy - 0.02;
    // 종별 얼굴 무늬
    if (kind(ch) === 'penguin') ell(ctx, 0, hy + 0.07, 0.34, 0.3, 0, ch.fur2, 0);
    if (kind(ch) === 'fox') { ell(ctx, -0.2, hy + 0.16, 0.2, 0.15, 0.3, ch.fur2, 0); ell(ctx, 0.2, hy + 0.16, 0.2, 0.15, -0.3, ch.fur2, 0); }
    if (kind(ch) === 'panda' && !mask) { ell(ctx, -0.18, ey, 0.105, 0.13, 0.35, ch.dark, 0); ell(ctx, 0.18, ey, 0.105, 0.13, -0.35, ch.dark, 0); }
    if (kind(ch) === 'dog' || kind(ch) === 'bear') ell(ctx, 0, hy + 0.14, 0.17, 0.125, 0, ch.fur2, 0);
    if (kind(ch) === 'cat' || kind(ch) === 'rabbit') ell(ctx, 0, hy + 0.15, 0.15, 0.1, 0, ch.fur2, 0);

    // 볼터치
    ctx.globalAlpha = 0.65;
    ell(ctx, -0.3, hy + 0.12, 0.075, 0.048, 0, '#FF8FAE', 0);
    ell(ctx, 0.3, hy + 0.12, 0.075, 0.048, 0, '#FF8FAE', 0);
    ctx.globalAlpha = 1;
    if (mask) {
      // 영웅 가면: 눈가를 가로지르는 띠(눈은 그 위에 그린다)
      ctx.beginPath(); ctx.ellipse(0, ey, 0.42, 0.125, 0, 0, PI * 2);
      ctx.fillStyle = '#4DA6FF'; ctx.fill(); ctx.lineWidth = 0.04; ctx.strokeStyle = INK; ctx.stroke();
    }

    // 눈
    const eyeCol = kind(ch) === 'panda' && !mask ? '#FFFFFF' : INK;
    ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i += 2) {
      const ex = i * 0.175;
      if (emote === 'joy') {
        ctx.beginPath(); ctx.arc(ex, ey + 0.035, 0.065, PI * 1.12, PI * 1.88);
        ctx.lineWidth = 0.045; ctx.strokeStyle = eyeCol; ctx.stroke();
      } else if (emote === 'sad') {
        ctx.beginPath(); ctx.arc(ex, ey - 0.04, 0.065, PI * 0.15, PI * 0.85);
        ctx.lineWidth = 0.045; ctx.strokeStyle = eyeCol; ctx.stroke();
        ell(ctx, ex + i * 0.06, ey + 0.1, 0.028, 0.045, 0, '#7FD4FF', 0);
      } else {
        const big = emote === 'wow' ? 1.3 : 1;
        ell(ctx, ex, ey, 0.055 * big, 0.062 * big, 0, eyeCol, 0);
        ell(ctx, ex - 0.018, ey - 0.022, 0.02 * big, 0.02 * big, 0, eyeCol === INK ? '#FFFFFF' : INK, 0);
        if (emote === 'mad') {
          // 치켜뜬 눈썹
          ctx.beginPath(); ctx.moveTo(ex - i * 0.085, ey - 0.085); ctx.lineTo(ex + i * 0.07, ey - 0.15);
          ctx.lineWidth = 0.045; ctx.strokeStyle = eyeCol; ctx.stroke();
        }
      }
    }

    // 코와 입
    const ny = hy + 0.1;
    if (kind(ch) === 'penguin') {
      tri(ctx, -0.085, ny - 0.02, 0.085, ny - 0.02, 0, ny + 0.085, '#FFB03B', 0.035);
    } else if (kind(ch) === 'pig') {
      ell(ctx, 0, ny + 0.03, 0.13, 0.09, 0, ch.fur2, 0.04);
      ell(ctx, -0.045, ny + 0.03, 0.018, 0.03, 0, INK, 0);
      ell(ctx, 0.045, ny + 0.03, 0.018, 0.03, 0, INK, 0);
    } else {
      const pink = kind(ch) === 'cat' || kind(ch) === 'rabbit';
      ell(ctx, 0, ny, pink ? 0.035 : 0.05, pink ? 0.026 : 0.036, 0, pink ? '#FF7FA0' : INK, 0);
      ctx.lineWidth = 0.032; ctx.strokeStyle = INK;
      ctx.beginPath();
      if (emote === 'joy') {
        ctx.arc(0, ny + 0.05, 0.065, 0.1, PI - 0.1);
        ctx.fillStyle = '#FF7FA0'; ctx.fill();
      } else if (emote === 'sad' || emote === 'mad') {
        ctx.arc(0, ny + 0.13, 0.05, PI * 1.15, PI * 1.85);
      } else if (emote === 'wow') {
        ctx.ellipse(0, ny + 0.085, 0.04, 0.05, 0, 0, PI * 2);
        ctx.fillStyle = '#FF7FA0'; ctx.fill();
      } else {
        ctx.arc(-0.045, ny + 0.04, 0.045, 0.1, PI - 0.3);
        ctx.moveTo(0.09, ny + 0.045);
        ctx.arc(0.045, ny + 0.04, 0.045, 0.1, PI - 0.3);
      }
      ctx.stroke();
      if (kind(ch) === 'cat') {
        ctx.lineWidth = 0.022; ctx.beginPath();
        for (let i = -1; i <= 1; i += 2) {
          ctx.moveTo(i * 0.26, ny + 0.03); ctx.lineTo(i * 0.47, ny - 0.01);
          ctx.moveTo(i * 0.26, ny + 0.08); ctx.lineTo(i * 0.47, ny + 0.1);
        }
        ctx.stroke();
      }
    }
  }

  function drawTail(ctx, ch, by, t, flip) {
    const lw = 0.045;
    const f = flip ? -1 : 1;
    ctx.lineCap = 'round';
    switch (kind(ch)) {
      case 'dog': {
        const w = Math.sin(t * 11) * 0.35;
        ctx.save(); ctx.translate(f * 0.05, by + 0.12); ctx.rotate(w + f * 0.25);
        ell(ctx, 0, -0.17, 0.075, 0.19, 0, ch.fur, lw);
        ctx.restore();
        break;
      }
      case 'cat': {
        const w = Math.sin(t * 3) * 0.06;
        ctx.beginPath();
        ctx.moveTo(f * 0.2, by + 0.22);
        ctx.bezierCurveTo(f * 0.62, by + 0.25, f * (0.6 + w), by - 0.2, f * (0.48 + w), by - 0.42);
        ctx.strokeStyle = INK; ctx.lineWidth = 0.2; ctx.stroke();
        ctx.strokeStyle = ch.fur; ctx.lineWidth = 0.11; ctx.stroke();
        break;
      }
      case 'fox': {
        ctx.save(); ctx.translate(f * 0.36, by + 0.08); ctx.rotate(f * (0.75 + Math.sin(t * 3) * 0.08));
        ell(ctx, 0, -0.1, 0.19, 0.36, 0, ch.fur, lw);
        ell(ctx, 0, -0.34, 0.11, 0.13, 0, ch.fur2, 0);
        ctx.restore();
        break;
      }
      case 'rabbit': ell(ctx, 0, by + 0.16, 0.13, 0.13, 0, '#FFFFFF', lw); break;
      case 'bear': ell(ctx, 0, by + 0.18, 0.09, 0.09, 0, ch.dark, lw); break;
      case 'panda': ell(ctx, 0, by + 0.18, 0.09, 0.09, 0, '#FFFFFF', lw); break;
      case 'penguin': tri(ctx, -0.1, by + 0.26, 0.1, by + 0.26, 0, by + 0.42, ch.dark, lw); break;
      case 'pig': {
        ctx.beginPath();
        ctx.arc(f * 0.02, by + 0.14, 0.075, 0.4, PI * 2.2);
        ctx.strokeStyle = INK; ctx.lineWidth = 0.1; ctx.stroke();
        ctx.strokeStyle = ch.fur2; ctx.lineWidth = 0.05; ctx.stroke();
        break;
      }
    }
  }

  /* o: { view:'front'|'back', outfit, t, moving, runPhase, charging, charge,
          swingT, swingKind, emote, tossing } */
  MG.drawChar = function (ctx, sx, sy, s, ch, o) {
    const back = o.view === 'back';
    const side = back ? 1 : -1;        // 라켓을 든 손이 화면에서 보이는 쪽
    const t = o.t || 0;
    const c = o.charge || 0;
    const lw = Math.max(0.042, 1.5 / s);
    let bob = o.moving ? -Math.abs(Math.sin(o.runPhase)) * 0.07 : -Math.sin(t * 3.2) * 0.012;
    if (o.emote === 'joy') bob -= Math.abs(Math.sin(t * 9)) * 0.26;

    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(s, s);
    ctx.lineJoin = 'round';
    const sqx = 1 + 0.07 * c, sqy = (o.emote === 'sad' ? 0.95 : 1) - 0.09 * c;

    // 발
    const shoe = ch.shoe || (kind(ch) === 'penguin' ? '#FFB03B' : '#FFFFFF');
    for (let i = -1; i <= 1; i += 2) {
      let fy = -0.06, fx = i * 0.19;
      if (o.moving) { const ph = Math.sin(o.runPhase + (i > 0 ? 0 : PI)); fy -= Math.max(0, ph) * 0.13; fx += ph * 0.05; }
      if (o.emote === 'joy') fy += bob * 0.9;
      ell(ctx, fx, fy, 0.15, 0.085, 0, shoe, lw);
    }

    ctx.translate(0, bob);
    ctx.scale(sqx, sqy);
    const by = -0.5, hy = -1.2 + (o.emote === 'sad' ? 0.04 : 0);

    const W = ch.wear || NOWEAR;
    if (!back) drawTail(ctx, ch, by, t, true);
    if (!back && W.body) drawBackItem(ctx, W.body, by, o, lw);

    // 몸통(유니폼)
    ell(ctx, 0, by, 0.39, 0.4, 0, o.outfit, lw);
    if (!back) {
      ctx.globalAlpha = 0.4; ell(ctx, 0, by + 0.08, 0.2, 0.2, 0, '#FFFFFF', 0); ctx.globalAlpha = 1;
    } else {
      if (W.body) drawBackItem(ctx, W.body, by, o, lw);
      drawTail(ctx, ch, by, t, false);
    }

    // 라켓을 안 든 팔
    const armFill = kind(ch) === 'panda' ? ch.dark : ch.fur;
    if (o.tossing || o.emote === 'joy') ell(ctx, -side * 0.43, by - 0.52, 0.1, 0.17, -side * 0.25, armFill, lw);
    else ell(ctx, -side * 0.41, by - 0.08, 0.1, 0.15, -side * 0.35, armFill, lw);

    if (W.body) drawNeckItem(ctx, W.body, by, back, lw, side);

    // 머리
    if (kind(ch) !== 'dog') drawEars(ctx, ch, hy, back ? 'back' : 'front');
    ell(ctx, 0, hy, 0.46, 0.44, 0, ch.fur, lw);
    if (kind(ch) === 'dog') drawDogEars(ctx, ch, hy);
    if (!back) { drawFace(ctx, ch, hy, o.emote, W.face === 'mask'); if (W.face) drawFaceItem(ctx, W.face, hy); }
    else if (W.face === 'mask') { line(ctx, -0.43, hy - 0.02, 0.43, hy - 0.02, INK, 0.12); line(ctx, -0.43, hy - 0.02, 0.43, hy - 0.02, '#4DA6FF', 0.065); }

    // 머리띠
    ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.arc(0, hy + 0.02, 0.42, PI * 1.2, PI * 1.8);
    ctx.strokeStyle = INK; ctx.lineWidth = 0.13; ctx.stroke();
    ctx.strokeStyle = o.outfit; ctx.lineWidth = 0.075; ctx.stroke();
    if (W.hat) drawHat(ctx, W.hat, hy, o, lw);

    // 라켓 든 팔 + 라켓
    const rp = racketPose(o, side);
    const shx = side * 0.3, shy = by - 0.18;
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK; ctx.lineWidth = 0.2 + lw;
    ctx.beginPath(); ctx.moveTo(shx, shy); ctx.lineTo(rp.hx, rp.hy); ctx.stroke();
    ctx.strokeStyle = armFill; ctx.lineWidth = 0.2 - lw;
    ctx.beginPath(); ctx.moveTo(shx, shy); ctx.lineTo(rp.hx, rp.hy); ctx.stroke();
    const skin = racketSkin(ch, t);
    if (o.swingT >= 0 && o.swingT < 0.24) {
      // 스윙 잔상
      for (let k = 3; k >= 1; k--) {
        const g = racketPose(Object.assign({}, o, { swingT: Math.max(0, o.swingT - k * 0.022) }), side);
        drawRacket(ctx, g.hx, g.hy, g.a, lw, 0.14, '#FFFFFF');
      }
    }
    drawRacket(ctx, rp.hx, rp.hy, rp.a, lw, 1, skin[0], skin[1]);

    ctx.restore();
  };

  // 캐릭터 카드용 초상화
  MG.drawPortrait = function (canvas, ch, outfit, emote, view) {
    const dpr = Math.min(root.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || parseInt(canvas.getAttribute('width'), 10) || 80;
    const h = canvas.clientHeight || parseInt(canvas.getAttribute('height'), 10) || 80;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const s = h / 2.25;
    MG.drawChar(ctx, w / 2 + s * 0.08, h - s * 0.08, s, ch, {
      view: view || 'front', outfit: outfit || MG.OUTFITS[0], t: 0, moving: false, runPhase: 0,
      charge: 0, swingT: -1, emote: emote || null,
    });
  };
})(typeof window !== 'undefined' ? window : globalThis);

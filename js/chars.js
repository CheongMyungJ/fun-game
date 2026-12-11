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

  function drawRacket(ctx, hx, hy, a, lw, alpha, color) {
    const dx = Math.sin(a), dy = -Math.cos(a);
    ctx.globalAlpha = alpha;
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK; ctx.lineWidth = 0.085;
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + dx * 0.3, hy + dy * 0.3); ctx.stroke();
    const cx = hx + dx * 0.52, cy = hy + dy * 0.52;
    ctx.beginPath(); ctx.ellipse(cx, cy, 0.19, 0.25, a, 0, PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.42)'; ctx.fill();
    ctx.lineWidth = 0.1; ctx.strokeStyle = INK; ctx.stroke();
    ctx.lineWidth = 0.05; ctx.strokeStyle = color; ctx.stroke();
    ctx.globalAlpha = 1;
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

  function drawFace(ctx, ch, hy, emote) {
    const ey = hy - 0.02;
    // 종별 얼굴 무늬
    if (kind(ch) === 'penguin') ell(ctx, 0, hy + 0.07, 0.34, 0.3, 0, ch.fur2, 0);
    if (kind(ch) === 'fox') { ell(ctx, -0.2, hy + 0.16, 0.2, 0.15, 0.3, ch.fur2, 0); ell(ctx, 0.2, hy + 0.16, 0.2, 0.15, -0.3, ch.fur2, 0); }
    if (kind(ch) === 'panda') { ell(ctx, -0.18, ey, 0.105, 0.13, 0.35, ch.dark, 0); ell(ctx, 0.18, ey, 0.105, 0.13, -0.35, ch.dark, 0); }
    if (kind(ch) === 'dog' || kind(ch) === 'bear') ell(ctx, 0, hy + 0.14, 0.17, 0.125, 0, ch.fur2, 0);
    if (kind(ch) === 'cat' || kind(ch) === 'rabbit') ell(ctx, 0, hy + 0.15, 0.15, 0.1, 0, ch.fur2, 0);

    // 볼터치
    ctx.globalAlpha = 0.65;
    ell(ctx, -0.3, hy + 0.12, 0.075, 0.048, 0, '#FF8FAE', 0);
    ell(ctx, 0.3, hy + 0.12, 0.075, 0.048, 0, '#FF8FAE', 0);
    ctx.globalAlpha = 1;

    // 눈
    const eyeCol = kind(ch) === 'panda' ? '#FFFFFF' : INK;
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
        ell(ctx, ex - 0.018, ey - 0.022, 0.02 * big, 0.02 * big, 0, kind(ch) === 'panda' ? INK : '#FFFFFF', 0);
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

    if (!back) drawTail(ctx, ch, by, t, true);

    // 몸통(유니폼)
    ell(ctx, 0, by, 0.39, 0.4, 0, o.outfit, lw);
    if (!back) {
      ctx.globalAlpha = 0.4; ell(ctx, 0, by + 0.08, 0.2, 0.2, 0, '#FFFFFF', 0); ctx.globalAlpha = 1;
    } else {
      drawTail(ctx, ch, by, t, false);
    }

    // 라켓을 안 든 팔
    const armFill = kind(ch) === 'panda' ? ch.dark : ch.fur;
    if (o.tossing || o.emote === 'joy') ell(ctx, -side * 0.43, by - 0.52, 0.1, 0.17, -side * 0.25, armFill, lw);
    else ell(ctx, -side * 0.41, by - 0.08, 0.1, 0.15, -side * 0.35, armFill, lw);

    // 머리
    if (kind(ch) !== 'dog') drawEars(ctx, ch, hy, back ? 'back' : 'front');
    ell(ctx, 0, hy, 0.46, 0.44, 0, ch.fur, lw);
    if (kind(ch) === 'dog') drawDogEars(ctx, ch, hy);
    if (!back) drawFace(ctx, ch, hy, o.emote);

    // 머리띠
    ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.arc(0, hy + 0.02, 0.42, PI * 1.2, PI * 1.8);
    ctx.strokeStyle = INK; ctx.lineWidth = 0.13; ctx.stroke();
    ctx.strokeStyle = o.outfit; ctx.lineWidth = 0.075; ctx.stroke();

    // 라켓 든 팔 + 라켓
    const rp = racketPose(o, side);
    const shx = side * 0.3, shy = by - 0.18;
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK; ctx.lineWidth = 0.2 + lw;
    ctx.beginPath(); ctx.moveTo(shx, shy); ctx.lineTo(rp.hx, rp.hy); ctx.stroke();
    ctx.strokeStyle = armFill; ctx.lineWidth = 0.2 - lw;
    ctx.beginPath(); ctx.moveTo(shx, shy); ctx.lineTo(rp.hx, rp.hy); ctx.stroke();
    const rcol = ch.racket || '#FFE45C';
    if (o.swingT >= 0 && o.swingT < 0.24) {
      // 스윙 잔상
      for (let k = 3; k >= 1; k--) {
        const g = racketPose(Object.assign({}, o, { swingT: Math.max(0, o.swingT - k * 0.022) }), side);
        drawRacket(ctx, g.hx, g.hy, g.a, lw, 0.14, '#FFFFFF');
      }
    }
    drawRacket(ctx, rp.hx, rp.hy, rp.a, lw, 1, rcol);

    ctx.restore();
  };

  // 캐릭터 카드용 초상화
  MG.drawPortrait = function (canvas, ch, outfit, emote) {
    const dpr = Math.min(root.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || parseInt(canvas.getAttribute('width'), 10) || 80;
    const h = canvas.clientHeight || parseInt(canvas.getAttribute('height'), 10) || 80;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const s = h / 2.25;
    MG.drawChar(ctx, w / 2 + s * 0.08, h - s * 0.08, s, ch, {
      view: 'front', outfit: outfit || MG.OUTFITS[0], t: 0, moving: false, runPhase: 0,
      charge: 0, swingT: -1, emote: emote || null,
    });
  };
})(typeof window !== 'undefined' ? window : globalThis);

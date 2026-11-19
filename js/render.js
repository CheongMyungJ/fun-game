/* 별빛 방어선 — 캔버스 렌더링. 모든 그림은 코드로 그립니다(이미지 파일 없음). */
(function (TD) {
  'use strict';

  const TAU = Math.PI * 2;
  const FONT = 'Jua, "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';

  /* ---------------- 색 도우미 ---------------- */
  const mixCache = {};
  function rgbOf(col) {
    if (col.charAt(0) !== '#') {
      const m = col.match(/\d+/g) || [0, 0, 0];
      return [+m[0], +m[1], +m[2]];
    }
    const n = parseInt(col.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function mix(hex, to, k) {
    const key = hex + to + k;
    if (mixCache[key]) return mixCache[key];
    const c = rgbOf(hex);
    const out = 'rgb(' + Math.round(c[0] + (to - c[0]) * k) + ',' + Math.round(c[1] + (to - c[1]) * k) + ',' + Math.round(c[2] + (to - c[2]) * k) + ')';
    mixCache[key] = out;
    return out;
  }
  function lighten(hex, k) { return mix(hex, 255, k); }
  function darken(hex, k) { return mix(hex, 0, k); }
  function alpha(hex, a) {
    const c = rgbOf(hex);
    return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';
  }

  /* ---------------- 도형 도우미 ---------------- */
  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function circle(ctx, x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0, r), 0, TAU);
  }
  function oval(ctx, x, y, rx, ry, rot) {
    ctx.beginPath();
    ctx.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot || 0, 0, TAU);
  }
  function line(ctx, x1, y1, x2, y2) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  function poly(ctx, pts, ox, oy, sx, sy) {
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const px = ox + pts[i][0] * sx, py = oy + pts[i][1] * sy;
      if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    }
    ctx.closePath();
  }
  function star(ctx, x, y, r, n, inner) {
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / n;
      const rr = i % 2 ? r * inner : r;
      if (i) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
  }
  function glow(ctx, x, y, r, color, a) {
    if (r <= 0 || a <= 0) return;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, alpha(color, Math.min(1, a)));
    g.addColorStop(1, alpha(color, 0));
    ctx.fillStyle = g;
    circle(ctx, x, y, r);
    ctx.fill();
  }
  // 바닥이 둥근 젤리 모양. (x, by)는 바닥 가운데
  function blob(ctx, x, by, w, h) {
    ctx.beginPath();
    ctx.moveTo(x - w, by - h * 0.3);
    ctx.bezierCurveTo(x - w, by - h * 1.02, x + w, by - h * 1.02, x + w, by - h * 0.3);
    ctx.bezierCurveTo(x + w, by + h * 0.06, x - w, by + h * 0.06, x - w, by - h * 0.3);
    ctx.closePath();
  }
  function seeded(seed) {
    let a = seed | 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h;
  }

  /* ---------------- 적 그리기 ---------------- */
  // o: {type, animT, dirX, flash, slow, frozen, poison, burn, vuln, final, enraged, shield, maxShield, lit, grounded}
  TD.drawEnemy = function (ctx, o, x, y, R) {
    const def = TD.ENEMIES[o.type];
    const base = o.final ? '#e0455a' : def.color;
    const dark = darken(base, 0.42), light = lighten(base, 0.5), outline = darken(base, 0.62);
    const t = o.animT || 0;
    const ph = t * (4.5 + def.speed * 3);
    const frozen = !!o.frozen;
    const ghost = o.type === 'ghost', gem = o.type === 'crystal';
    const fly = !!def.flying && !o.grounded;
    const s = frozen ? -0.25 : ghost ? 0 : Math.sin(ph);
    const air = Math.max(0, s), sq = Math.max(0, -s);
    const w = R * (1 + 0.13 * sq - 0.05 * air);
    const h = R * 1.75 * (1 - 0.15 * sq + 0.1 * air);
    const ground = y + R * 0.8;
    let lift = air * R * 0.42;
    if (fly) lift = R * 1.3 + Math.sin(ph * 0.45) * R * 0.18;
    else if (ghost) lift = R * 0.45 + (frozen ? 0 : Math.sin(t * 3.2) * R * 0.14);
    const by = ground - lift;
    const dirX = o.dirX || 0;
    const tiny = R < 7;

    function body() {
      if (ghost) {
        const sway = frozen ? 0 : Math.sin(t * 6) * R * 0.1;
        ctx.beginPath();
        ctx.moveTo(x - w, by - h * 0.25);
        ctx.bezierCurveTo(x - w, by - h * 1.02, x + w, by - h * 1.02, x + w, by - h * 0.25);
        ctx.lineTo(x + w, by - h * 0.04);
        for (let i = 0; i < 3; i++) {
          const x0 = x + w - ((2 * w) / 3) * i, x1 = x + w - ((2 * w) / 3) * (i + 1);
          ctx.quadraticCurveTo((x0 + x1) / 2 + sway, by + h * 0.2, x1, by - h * 0.04);
        }
        ctx.closePath();
      } else if (gem) {
        poly(ctx, [[-0.95, -0.3], [-0.6, -0.82], [0, -0.98], [0.6, -0.82], [0.95, -0.3], [0.62, 0.02], [-0.62, 0.02]], x, by, w, h * 0.9);
      } else {
        blob(ctx, x, by, w, h);
      }
    }

    ctx.fillStyle = fly || ghost ? 'rgba(0,0,0,0.15)' : 'rgba(0,0,0,0.26)';
    oval(ctx, x, ground, w * (fly ? 0.6 : 0.95 - 0.2 * air), R * 0.26);
    ctx.fill();

    if (o.type === 'runner' && !frozen && !tiny) {
      ctx.strokeStyle = alpha(base, 0.55);
      ctx.lineWidth = Math.max(1, R * 0.12);
      ctx.lineCap = 'round';
      const bx = x - (dirX || 1) * w * 1.15;
      line(ctx, bx, by - h * 0.6, bx - (dirX || 1) * R * 0.7, by - h * 0.6);
      line(ctx, bx, by - h * 0.3, bx - (dirX || 1) * R * 0.5, by - h * 0.3);
    }

    if (def.flying) {
      const flap = frozen || o.grounded ? 0.5 : Math.sin(t * 16) * 0.55;
      ctx.fillStyle = dark;
      for (let side = -1; side <= 1; side += 2) {
        ctx.save();
        ctx.translate(x + side * w * 0.72, by - h * 0.5);
        ctx.rotate(side * flap);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(side * R * 0.8, -R * 1.0, side * R * 1.55, -R * 0.25);
        ctx.quadraticCurveTo(side * R * 1.2, R * 0.0, side * R * 1.1, R * 0.4);
        ctx.quadraticCurveTo(side * R * 0.8, R * 0.05, side * R * 0.55, R * 0.4);
        ctx.quadraticCurveTo(side * R * 0.3, R * 0.1, 0, R * 0.25);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    if (ghost && o.lit) glow(ctx, x, by - h * 0.45, R * 2.1, '#ffd9a0', 0.4);
    const grad = ctx.createLinearGradient(0, by - h * 0.9, 0, by);
    grad.addColorStop(0, ghost ? '#ffffff' : light);
    grad.addColorStop(0.45, base);
    grad.addColorStop(1, ghost ? '#aab6e6' : dark);
    if (ghost) ctx.globalAlpha = o.lit ? 0.95 : 0.6;
    body();
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = Math.max(1, R * 0.09);
    ctx.strokeStyle = ghost ? (o.lit ? '#ffb84d' : '#8f9bd0') : outline;
    ctx.stroke();

    if (gem) {
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      poly(ctx, [[-0.6, -0.82], [0, -0.98], [0, -0.5], [-0.5, -0.42]], x, by, w, h * 0.9); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      poly(ctx, [[0.6, -0.82], [0.95, -0.3], [0.5, -0.42], [0, -0.5], [0, -0.98]], x, by, w, h * 0.9); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = Math.max(1, R * 0.05);
      line(ctx, x - w * 0.95, by - h * 0.27, x - w * 0.5, by - h * 0.38);
      line(ctx, x + w * 0.95, by - h * 0.27, x + w * 0.5, by - h * 0.38);
      line(ctx, x - w * 0.5, by - h * 0.38, x + w * 0.5, by - h * 0.38);
    }

    if (o.type === 'splitter' && !tiny) {
      ctx.fillStyle = 'rgba(255,255,255,0.32)';
      circle(ctx, x - w * 0.35, by - h * 0.2, R * 0.17); ctx.fill();
      circle(ctx, x + w * 0.3, by - h * 0.18, R * 0.15); ctx.fill();
      circle(ctx, x + w * 0.02, by - h * 0.13, R * 0.13); ctx.fill();
    }

    // 윤기
    if (!gem) {
      ctx.fillStyle = 'rgba(255,255,255,0.42)';
      oval(ctx, x - w * 0.42, by - h * 0.66, w * 0.2, h * 0.08, -0.6);
      ctx.fill();
    }

    // 얼굴
    const ey = by - h * (gem ? 0.22 : 0.44), ex = w * 0.38, shift = dirX * w * 0.16;
    if (tiny) {
      ctx.fillStyle = '#1b1b2a';
      circle(ctx, x - ex + shift, ey, Math.max(1, w * 0.14)); ctx.fill();
      circle(ctx, x + ex + shift, ey, Math.max(1, w * 0.14)); ctx.fill();
    } else if (ghost) {
      ctx.fillStyle = '#2a2f55';
      oval(ctx, x - ex + shift, ey, w * 0.15, h * 0.13); ctx.fill();
      oval(ctx, x + ex + shift, ey, w * 0.15, h * 0.13); ctx.fill();
      oval(ctx, x + shift, ey + h * 0.2, w * 0.1, h * 0.07); ctx.fill();
    } else {
      ctx.fillStyle = '#ffffff';
      oval(ctx, x - ex + shift, ey, w * 0.2, h * 0.125); ctx.fill();
      oval(ctx, x + ex + shift, ey, w * 0.2, h * 0.125); ctx.fill();
      ctx.fillStyle = '#1b1b2a';
      const px = dirX * w * 0.07;
      circle(ctx, x - ex + shift + px, ey + h * 0.015, w * 0.105); ctx.fill();
      circle(ctx, x + ex + shift + px, ey + h * 0.015, w * 0.105); ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (o.type === 'rock') {
      ctx.fillStyle = '#6a7587';
      ctx.strokeStyle = '#3c4553';
      ctx.lineWidth = Math.max(1, R * 0.07);
      poly(ctx, [[-0.82, -0.56], [-0.42, -0.95], [0.08, -0.86], [0.02, -0.62]], x, by, w, h); ctx.fill(); ctx.stroke();
      poly(ctx, [[0.02, -0.88], [0.5, -0.92], [0.84, -0.56], [0.18, -0.6]], x, by, w, h); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#8b97aa';
      poly(ctx, [[-0.6, -0.7], [-0.38, -0.88], [-0.1, -0.8]], x, by, w, h); ctx.fill();
      if (!tiny) {
        ctx.strokeStyle = '#2b313c';
        ctx.lineWidth = Math.max(1, R * 0.1);
        line(ctx, x - ex * 1.5 + shift, ey - h * 0.14, x - ex * 0.5 + shift, ey - h * 0.07);
        line(ctx, x + ex * 1.5 + shift, ey - h * 0.14, x + ex * 0.5 + shift, ey - h * 0.07);
      }
    } else if (o.type === 'healer') {
      const cx = x, cy = by - h * 0.9;
      ctx.fillStyle = '#58c97b';
      oval(ctx, cx - R * 0.16, cy - R * 0.1, R * 0.22, R * 0.1, -0.7); ctx.fill();
      oval(ctx, cx + R * 0.16, cy - R * 0.1, R * 0.22, R * 0.1, 0.7); ctx.fill();
      const bx = x, byy = by - h * 0.17, a = R * 0.2, b = R * 0.07;
      ctx.fillStyle = '#35b866';
      ctx.fillRect(bx - a, byy - b, a * 2, b * 2);
      ctx.fillRect(bx - b, byy - a, b * 2, a * 2);
    } else if (o.type === 'boss') {
      const cy = by - h * 0.8;
      ctx.fillStyle = '#ffd166';
      ctx.strokeStyle = '#b07a12';
      ctx.lineWidth = Math.max(1, R * 0.06);
      poly(ctx, [[-0.5, 0], [-0.58, -0.5], [-0.26, -0.22], [0, -0.62], [0.26, -0.22], [0.58, -0.5], [0.5, 0]], x, cy, w, h * 0.5);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ff6b6b';
      circle(ctx, x, cy - h * 0.1, R * 0.07); ctx.fill();
      ctx.strokeStyle = '#141a33';
      ctx.lineWidth = Math.max(1.5, R * 0.09);
      ctx.lineCap = 'round';
      line(ctx, x - ex * 1.55 + shift, ey - h * 0.17, x - ex * 0.45 + shift, ey - h * 0.08);
      line(ctx, x + ex * 1.55 + shift, ey - h * 0.17, x + ex * 0.45 + shift, ey - h * 0.08);
      ctx.beginPath();
      ctx.arc(x + shift, by - h * 0.12, w * 0.22, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    } else if (o.type === 'spitter') {
      // 침을 쏘는 대롱
      const sx = x + dirX * w * 0.25, sy = by - h * 0.8;
      ctx.fillStyle = '#7d8a2a';
      ctx.strokeStyle = '#4c551a';
      ctx.lineWidth = Math.max(1, R * 0.07);
      roundRect(ctx, sx - R * 0.24, sy - R * 0.46, R * 0.48, R * 0.56, R * 0.1); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#2f3610';
      oval(ctx, sx, sy - R * 0.44, R * 0.18, R * 0.08); ctx.fill();
      if (!frozen) {
        const k = (t * 1.2) % 1;
        ctx.globalAlpha = 1 - k;
        ctx.fillStyle = '#eaf67e';
        circle(ctx, sx, sy - R * 0.5 - k * R * 0.35, R * 0.08); ctx.fill();
        ctx.globalAlpha = 1;
      }
    } else if (o.type === 'bomber') {
      // 타들어 가는 심지
      const pulse = frozen ? 0 : 0.5 + 0.5 * Math.sin(t * 9);
      body();
      ctx.fillStyle = 'rgba(255,80,40,' + (0.1 + pulse * 0.24).toFixed(3) + ')';
      ctx.fill();
      const fx = x + R * 0.22, fy = by - h * 1.16;
      ctx.strokeStyle = '#c9b48a';
      ctx.lineWidth = Math.max(1, R * 0.09);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, by - h * 0.84);
      ctx.quadraticCurveTo(x + R * 0.38, by - h * 1.0, fx, fy);
      ctx.stroke();
      if (!frozen) {
        glow(ctx, fx, fy, R * 0.6, '#ffb347', 0.5 + pulse * 0.4);
        ctx.fillStyle = '#fff3c4';
        circle(ctx, fx, fy, R * (0.08 + pulse * 0.06)); ctx.fill();
      }
      if (!tiny) {
        ctx.strokeStyle = '#1c1f2e';
        ctx.lineWidth = Math.max(1, R * 0.1);
        line(ctx, x - ex * 1.5 + shift, ey - h * 0.15, x - ex * 0.5 + shift, ey - h * 0.07);
        line(ctx, x + ex * 1.5 + shift, ey - h * 0.15, x + ex * 0.5 + shift, ey - h * 0.07);
      }
    }

    // 상태 표시
    if (o.enraged) { body(); ctx.fillStyle = 'rgba(255,60,40,0.3)'; ctx.fill(); }
    if (o.slow && !frozen) { body(); ctx.fillStyle = 'rgba(120,210,255,0.38)'; ctx.fill(); }
    if (o.vuln) { body(); ctx.strokeStyle = '#ffb02e'; ctx.lineWidth = Math.max(1, R * 0.11); ctx.stroke(); }
    if (o.flash > 0) { body(); ctx.fillStyle = 'rgba(255,255,255,' + (o.flash * 0.65).toFixed(3) + ')'; ctx.fill(); }
    if (o.poison || o.burn) {
      for (let i = 0; i < 2; i++) {
        const k = (t * 0.9 + i * 0.5) % 1;
        ctx.globalAlpha = 1 - k;
        ctx.fillStyle = o.burn && (i || !o.poison) ? '#ff9a3d' : '#a6f06a';
        circle(ctx, x + (i ? 1 : -1) * w * 0.4, by - h * 0.85 - k * R * 0.7, R * (0.1 + 0.05 * (1 - k)));
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    let top = by - h * 0.9;
    if (o.shield > 0) {
      const cy = by - h * 0.42, br = R * 1.5;
      const frac = o.maxShield ? o.shield / o.maxShield : 1;
      ctx.fillStyle = 'rgba(120,225,255,0.16)';
      circle(ctx, x, cy, br); ctx.fill();
      ctx.strokeStyle = 'rgba(190,240,255,0.3)';
      ctx.lineWidth = Math.max(1, R * 0.07);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(215,247,255,0.95)';
      ctx.lineWidth = Math.max(1.5, R * 0.14);
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(x, cy, br, -Math.PI / 2, -Math.PI / 2 + TAU * frac); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = Math.max(1, R * 0.07);
      ctx.beginPath(); ctx.arc(x, cy, br * 0.76, Math.PI * 1.15, Math.PI * 1.45); ctx.stroke();
      top = cy - br;
    }
    if (frozen) {
      roundRect(ctx, x - w * 1.18, by - h * 0.97, w * 2.36, h * 1.05, R * 0.25);
      ctx.fillStyle = 'rgba(185,232,255,0.5)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = Math.max(1, R * 0.07);
      ctx.stroke();
      line(ctx, x - w * 0.8, by - h * 0.82, x - w * 0.3, by - h * 0.9);
    }
    return top; // 머리 위 높이 (체력 막대 위치용)
  };

  /* ---------------- 탑 그리기 ---------------- */
  function specOf(def, id) {
    if (!id) return null;
    for (let i = 0; i < def.specs.length; i++) if (def.specs[i].id === id) return def.specs[i];
    return null;
  }

  // o: {type, level, spec(id|null), angle, fire, noPad}
  TD.drawTower = function (ctx, o, x, y, ts, t) {
    const def = TD.TOWERS[o.type];
    const spec = specOf(def, o.spec);
    const col = spec ? spec.color : def.color;
    const u = ts, fire = o.fire || 0;
    const ang = o.angle == null ? -Math.PI / 4 : o.angle;
    const sid = spec ? spec.id : '';
    t = t || 0;

    if (!o.noPad && !def.onPath) {
      roundRect(ctx, x - u * 0.43, y - u * 0.43, u * 0.86, u * 0.86, u * 0.17);
      ctx.fillStyle = '#28324f';
      ctx.fill();
      ctx.lineWidth = Math.max(1, u * 0.035);
      ctx.strokeStyle = spec ? alpha(col, 0.85) : '#46557f';
      ctx.stroke();
      roundRect(ctx, x - u * 0.36, y - u * 0.36, u * 0.72, u * 0.72, u * 0.13);
      ctx.fillStyle = alpha(def.color, 0.1);
      ctx.fill();
    }

    ctx.save();
    ctx.translate(x, y);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (o.type === 'arrow') {
      ctx.fillStyle = '#7b5437';
      circle(ctx, 0, 0, u * 0.3); ctx.fill();
      ctx.strokeStyle = '#4a2f1d'; ctx.lineWidth = Math.max(1, u * 0.035); ctx.stroke();
      ctx.fillStyle = '#93684a';
      circle(ctx, 0, 0, u * 0.19); ctx.fill();
      ctx.rotate(ang);
      const rec = fire * u * 0.07;
      if (sid === 'sniper') {
        ctx.fillStyle = '#39415c';
        roundRect(ctx, -u * 0.14 - rec, -u * 0.05, u * 0.6, u * 0.1, u * 0.03); ctx.fill();
        ctx.fillStyle = col;
        roundRect(ctx, -u * 0.22 - rec, -u * 0.1, u * 0.24, u * 0.2, u * 0.05); ctx.fill();
        ctx.fillStyle = '#9fb4ff';
        circle(ctx, u * 0.08 - rec, -u * 0.1, u * 0.05); ctx.fill();
        glow(ctx, u * 0.46 - rec, 0, u * (0.12 + fire * 0.2), '#fff3c4', 0.8);
        ctx.fillStyle = '#fffbe6';
        circle(ctx, u * 0.46 - rec, 0, u * 0.04); ctx.fill();
      } else {
        ctx.strokeStyle = sid === 'rapid' ? '#cdd6ea' : '#e6c08a';
        ctx.lineWidth = u * 0.055;
        ctx.beginPath(); ctx.arc(-u * 0.04 - rec, 0, u * 0.27, -1.15, 1.15); ctx.stroke();
        const bx = -u * 0.04 - rec + Math.cos(1.15) * u * 0.27, bh = Math.sin(1.15) * u * 0.27;
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.lineWidth = Math.max(1, u * 0.018);
        ctx.beginPath(); ctx.moveTo(bx, -bh); ctx.lineTo(-u * 0.14 - rec * 2, 0); ctx.lineTo(bx, bh); ctx.stroke();
        const n = sid === 'rapid' ? 2 : 1;
        for (let i = 0; i < n; i++) {
          const oy = n === 1 ? 0 : (i ? 1 : -1) * u * 0.075;
          ctx.strokeStyle = '#f6ead0';
          ctx.lineWidth = u * 0.04;
          line(ctx, -u * 0.14 - rec * 2, oy, u * 0.3 - rec, oy);
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.moveTo(u * 0.4 - rec, oy); ctx.lineTo(u * 0.27 - rec, oy - u * 0.065); ctx.lineTo(u * 0.27 - rec, oy + u * 0.065);
          ctx.closePath(); ctx.fill();
        }
      }
    } else if (o.type === 'cannon') {
      ctx.fillStyle = '#4b536b';
      circle(ctx, 0, 0, u * 0.3); ctx.fill();
      ctx.strokeStyle = '#272d40'; ctx.lineWidth = Math.max(1, u * 0.035); ctx.stroke();
      ctx.rotate(ang);
      const rec = fire * u * 0.08;
      if (sid === 'mortar') {
        ctx.fillStyle = '#343b50';
        roundRect(ctx, -u * 0.17 - rec, -u * 0.2, u * 0.46, u * 0.4, u * 0.1); ctx.fill();
        ctx.fillStyle = col;
        roundRect(ctx, u * 0.2 - rec, -u * 0.22, u * 0.1, u * 0.44, u * 0.03); ctx.fill();
        ctx.fillStyle = '#10131c';
        oval(ctx, u * 0.3 - rec, 0, u * 0.03, u * 0.14); ctx.fill();
      } else {
        const bc = sid === 'flame' ? '#8a2f22' : '#30374b';
        ctx.fillStyle = bc;
        roundRect(ctx, -u * 0.1 - rec, -u * 0.115, u * 0.5, u * 0.23, u * 0.05); ctx.fill();
        ctx.fillStyle = lighten(bc, 0.18);
        ctx.fillRect(u * 0.1 - rec, -u * 0.115, u * 0.05, u * 0.23);
        ctx.fillStyle = col;
        roundRect(ctx, u * 0.31 - rec, -u * 0.14, u * 0.1, u * 0.28, u * 0.03); ctx.fill();
        if (sid === 'flame') {
          glow(ctx, u * 0.46 - rec, 0, u * 0.16, '#ffb347', 0.8);
          ctx.fillStyle = '#ffe08a';
          circle(ctx, u * 0.45 - rec, 0, u * (0.05 + Math.sin(t * 22) * 0.012)); ctx.fill();
        }
      }
      if (fire > 0.5) {
        ctx.fillStyle = 'rgba(255,232,160,' + fire.toFixed(3) + ')';
        circle(ctx, u * 0.5, 0, u * 0.15 * fire); ctx.fill();
      }
      ctx.fillStyle = '#6a7391';
      circle(ctx, -u * 0.03, 0, u * 0.1); ctx.fill();
    } else if (o.type === 'frost') {
      const bob = Math.sin(t * 2.2) * u * 0.025;
      const big = sid === 'freezer' ? 1.22 : 1;
      ctx.fillStyle = '#3b4a6b';
      oval(ctx, 0, u * 0.22, u * 0.26, u * 0.11); ctx.fill();
      glow(ctx, 0, -u * 0.04 + bob, u * 0.46, col, 0.28 + fire * 0.35);
      const g = ctx.createLinearGradient(-u * 0.15, -u * 0.36, u * 0.15, u * 0.2);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, col); g.addColorStop(1, darken(col, 0.35));
      poly(ctx, [[0, -0.36 * big], [0.17 * big, -0.07], [0, 0.2], [-0.17 * big, -0.07]], 0, bob, u, u);
      ctx.fillStyle = g; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = Math.max(1, u * 0.022); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      line(ctx, 0, -u * 0.36 * big + bob, 0, u * 0.2 + bob);
      line(ctx, -u * 0.17 * big, -u * 0.07 + bob, u * 0.17 * big, -u * 0.07 + bob);
      if (sid === 'freezer') {
        ctx.fillStyle = col;
        poly(ctx, [[0.2, -0.1], [0.36, -0.2], [0.24, 0.02]], 0, bob, u, u); ctx.fill();
        poly(ctx, [[-0.2, -0.1], [-0.36, -0.2], [-0.24, 0.02]], 0, bob, u, u); ctx.fill();
      }
      const n = sid === 'blizzard' ? 8 : spec ? 4 : (o.level || 0) + 1;
      ctx.fillStyle = sid === 'blizzard' ? '#ffffff' : lighten(col, 0.4);
      for (let i = 0; i < n; i++) {
        const a = t * (sid === 'blizzard' ? 2.6 : 1.1) + (i * TAU) / n;
        const px = Math.cos(a) * u * 0.33, py = Math.sin(a) * u * 0.13 + u * 0.03;
        if (sid === 'blizzard') { circle(ctx, px, py + bob, u * 0.03); ctx.fill(); }
        else { poly(ctx, [[0, -0.05], [0.03, 0], [0, 0.05], [-0.03, 0]], px, py + bob, u, u); ctx.fill(); }
      }
    } else if (o.type === 'tesla') {
      ctx.fillStyle = '#4a4672';
      poly(ctx, [[-0.23, 0.29], [0.23, 0.29], [0.1, -0.08], [-0.1, -0.08]], 0, 0, u, u); ctx.fill();
      ctx.strokeStyle = '#2c2a4a'; ctx.lineWidth = Math.max(1, u * 0.03); ctx.stroke();
      ctx.strokeStyle = '#9a90d6'; ctx.lineWidth = u * 0.035;
      for (let i = 0; i < 3; i++) { oval(ctx, 0, u * (0.19 - i * 0.1), u * (0.18 - i * 0.03), u * 0.045); ctx.stroke(); }
      const oy = -u * 0.2;
      const orb = u * (sid === 'overcharge' ? 0.15 : 0.11) * (1 + fire * 0.25 + Math.sin(t * 6) * 0.05);
      glow(ctx, 0, oy, orb * 3.2, col, 0.4 + fire * 0.4);
      ctx.fillStyle = col; circle(ctx, 0, oy, orb); ctx.fill();
      ctx.fillStyle = '#ffffff'; circle(ctx, 0, oy, orb * 0.5); ctx.fill();
      if (sid === 'storm') {
        for (let side = -1; side <= 1; side += 2) {
          ctx.fillStyle = col; circle(ctx, side * u * 0.22, -u * 0.06, u * 0.06); ctx.fill();
          ctx.fillStyle = '#fff'; circle(ctx, side * u * 0.22, -u * 0.06, u * 0.028); ctx.fill();
        }
      } else if (sid === 'overcharge') {
        ctx.strokeStyle = '#fff7b0'; ctx.lineWidth = Math.max(1, u * 0.025);
        oval(ctx, 0, oy, orb * 1.75, orb * 0.6, t * 2.2); ctx.stroke();
      }
      if (fire > 0.3) {
        ctx.strokeStyle = 'rgba(255,255,255,' + fire.toFixed(3) + ')';
        ctx.lineWidth = Math.max(1, u * 0.02);
        for (let i = 0; i < 3; i++) {
          const a = Math.random() * TAU, r1 = orb * 1.1, r2 = orb * (1.8 + Math.random());
          line(ctx, Math.cos(a) * r1, oy + Math.sin(a) * r1, Math.cos(a + 0.4) * r2, oy + Math.sin(a + 0.4) * r2);
        }
      }
    } else if (o.type === 'poison') {
      ctx.fillStyle = '#2a3042';
      oval(ctx, 0, u * 0.08, u * 0.28, u * 0.23); ctx.fill();
      ctx.strokeStyle = '#151924'; ctx.lineWidth = Math.max(1, u * 0.03); ctx.stroke();
      ctx.fillStyle = '#454e69';
      oval(ctx, 0, -u * 0.08, u * 0.26, u * 0.1); ctx.fill();
      glow(ctx, 0, -u * 0.12, u * 0.34, col, 0.28 + fire * 0.35);
      ctx.fillStyle = col;
      oval(ctx, 0, -u * 0.08, u * 0.2, u * 0.07); ctx.fill();
      for (let i = 0; i < 3; i++) {
        const k = (t * 0.7 + i * 0.37) % 1;
        ctx.globalAlpha = 1 - k;
        circle(ctx, (i - 1) * u * 0.09 + Math.sin(t * 3 + i) * u * 0.02, -u * 0.1 - k * u * 0.26, u * (0.03 + 0.025 * (1 - k)));
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (spec) {
        ctx.fillStyle = alpha(col, 0.9);
        circle(ctx, -u * 0.1, u * 0.12, u * 0.035); ctx.fill();
        circle(ctx, u * 0.1, u * 0.12, u * 0.035); ctx.fill();
        circle(ctx, 0, u * 0.2, u * 0.03); ctx.fill();
      }
    } else if (o.type === 'beacon') {
      ctx.fillStyle = '#3b4a6b';
      oval(ctx, 0, u * 0.25, u * 0.2, u * 0.08); ctx.fill();
      if (sid === 'drum') {
        ctx.fillStyle = '#a83a3a';
        roundRect(ctx, -u * 0.21, -u * 0.05, u * 0.42, u * 0.27, u * 0.07); ctx.fill();
        ctx.strokeStyle = '#ffd9a0'; ctx.lineWidth = Math.max(1, u * 0.02);
        line(ctx, -u * 0.12, -u * 0.02, -u * 0.05, u * 0.2);
        line(ctx, u * 0.12, -u * 0.02, u * 0.05, u * 0.2);
        ctx.fillStyle = '#f3e3c3';
        oval(ctx, 0, -u * 0.05, u * 0.21, u * 0.085); ctx.fill();
        ctx.strokeStyle = '#6b2020'; ctx.lineWidth = Math.max(1, u * 0.025); ctx.stroke();
        const beat = Math.sin(t * 9);
        ctx.strokeStyle = '#e6c08a'; ctx.lineWidth = u * 0.04;
        line(ctx, -u * 0.26, -u * 0.32 - beat * u * 0.05, -u * 0.07, -u * 0.1 - Math.max(0, beat) * u * 0.05);
        line(ctx, u * 0.26, -u * 0.32 + beat * u * 0.05, u * 0.07, -u * 0.1 - Math.max(0, -beat) * u * 0.05);
      } else {
        ctx.strokeStyle = '#8b6b4a'; ctx.lineWidth = u * 0.06;
        line(ctx, 0, u * 0.24, 0, -u * 0.08);
        const lr = u * (sid === 'lantern' ? 0.16 : 0.12);
        const ly = -u * 0.19;
        glow(ctx, 0, ly, lr * 3.4, col, 0.42 + 0.14 * Math.sin(t * 3));
        ctx.fillStyle = col;
        roundRect(ctx, -lr, ly - lr, lr * 2, lr * 2, lr * 0.4); ctx.fill();
        ctx.strokeStyle = '#5a4630'; ctx.lineWidth = Math.max(1, u * 0.028); ctx.stroke();
        ctx.fillStyle = '#fffbe8';
        circle(ctx, 0, ly, lr * 0.48); ctx.fill();
        ctx.strokeStyle = '#5a4630'; ctx.lineWidth = u * 0.04;
        line(ctx, -lr * 1.15, ly - lr, lr * 1.15, ly - lr);
      }
    } else if (o.type === 'gust') {
      ctx.fillStyle = '#3b4a6b';
      oval(ctx, 0, u * 0.25, u * 0.2, u * 0.08); ctx.fill();
      ctx.strokeStyle = '#7d8bb0'; ctx.lineWidth = u * 0.07;
      line(ctx, 0, u * 0.24, 0, -u * 0.04);
      const hubY = -u * 0.08;
      glow(ctx, 0, hubY, u * 0.44, col, 0.2 + fire * 0.45);
      ctx.save();
      ctx.translate(0, hubY);
      ctx.rotate(t * (sid === 'typhoon' ? 5 : 3) + fire * 2.5);
      if (sid === 'vortex') {
        ctx.strokeStyle = col; ctx.lineWidth = u * 0.06;
        for (let i = 0; i < 3; i++) {
          ctx.rotate(TAU / 3);
          ctx.beginPath();
          for (let k = 0; k <= 10; k++) {
            const a = k * 0.32, rr = u * (0.04 + k * 0.028);
            if (k) ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
          }
          ctx.stroke();
        }
      } else {
        const n = sid === 'typhoon' ? 5 : 4;
        for (let i = 0; i < n; i++) {
          ctx.rotate(TAU / n);
          ctx.fillStyle = i % 2 ? col : lighten(col, 0.4);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(u * 0.2, -u * 0.17, u * 0.34, -u * 0.02);
          ctx.quadraticCurveTo(u * 0.18, u * 0.05, 0, 0);
          ctx.fill();
        }
      }
      ctx.restore();
      ctx.fillStyle = '#ffffff';
      circle(ctx, 0, hubY, u * 0.05); ctx.fill();
    } else if (o.type === 'trap') {
      roundRect(ctx, -u * 0.37, -u * 0.37, u * 0.74, u * 0.74, u * 0.13);
      ctx.fillStyle = sid === 'lava' ? '#4a1c10' : sid === 'swamp' ? '#33452a' : '#3a4055';
      ctx.fill();
      ctx.strokeStyle = spec ? alpha(col, 0.9) : '#1f2538'; ctx.lineWidth = Math.max(1, u * 0.035); ctx.stroke();
      if (sid === 'lava') {
        const g2 = ctx.createRadialGradient(0, 0, 0, 0, 0, u * 0.32);
        g2.addColorStop(0, '#ffe08a'); g2.addColorStop(0.55, '#ff6a2a'); g2.addColorStop(1, '#8a2410');
        ctx.fillStyle = g2;
        circle(ctx, 0, 0, u * (0.29 + Math.sin(t * 4) * 0.012)); ctx.fill();
        ctx.fillStyle = '#fff3c4';
        for (let i = 0; i < 3; i++) {
          const k = (t * 0.8 + i * 0.37) % 1;
          ctx.globalAlpha = 1 - k;
          circle(ctx, Math.cos(i * 2.3 + 1) * u * 0.14, Math.sin(i * 2.3 + 1) * u * 0.12 - k * u * 0.08, u * (0.02 + 0.03 * k)); ctx.fill();
        }
        ctx.globalAlpha = 1;
      } else if (sid === 'swamp') {
        ctx.fillStyle = '#6f8f47';
        oval(ctx, 0, 0, u * 0.3, u * 0.27); ctx.fill();
        ctx.fillStyle = '#9bbf6a';
        oval(ctx, -u * 0.05, -u * 0.04, u * 0.18, u * 0.13); ctx.fill();
        ctx.fillStyle = '#d6ecaa';
        for (let i = 0; i < 3; i++) {
          const k = (t * 0.6 + i * 0.4) % 1;
          ctx.globalAlpha = 1 - k;
          circle(ctx, Math.cos(i * 2.1) * u * 0.15, Math.sin(i * 2.1) * u * 0.13, u * (0.02 + 0.035 * k)); ctx.fill();
        }
        ctx.globalAlpha = 1;
      } else {
        const lv = o.level || 0, pop = u * (0.075 + fire * 0.1 + 0.02 * lv);
        ctx.fillStyle = lv >= 2 ? '#f2f5ff' : '#c9d2e6';
        ctx.strokeStyle = '#59627c'; ctx.lineWidth = Math.max(1, u * 0.015);
        for (let gy = -1; gy <= 1; gy++) {
          for (let gx = -1; gx <= 1; gx++) {
            const px = gx * u * 0.2, py = gy * u * 0.2 + u * 0.06;
            ctx.beginPath();
            ctx.moveTo(px - u * 0.055, py); ctx.lineTo(px, py - pop); ctx.lineTo(px + u * 0.055, py);
            ctx.closePath(); ctx.fill(); ctx.stroke();
          }
        }
      }
    } else if (o.type === 'mine') {
      ctx.fillStyle = '#4c556e';
      poly(ctx, [[-0.36, 0.27], [-0.3, 0.0], [-0.08, -0.2], [0.18, -0.14], [0.36, 0.06], [0.33, 0.27]], 0, 0, u, u); ctx.fill();
      ctx.fillStyle = '#687390';
      poly(ctx, [[-0.3, 0.0], [-0.08, -0.2], [0.02, -0.02], [-0.14, 0.12]], 0, 0, u, u); ctx.fill();
      glow(ctx, 0, -u * 0.08, u * 0.42, col, 0.22 + fire * 0.5);
      const gems = sid === 'gem'
        ? [[-0.16, -0.08, 0.1], [0.04, -0.2, 0.13], [0.2, -0.04, 0.1], [0.0, 0.06, 0.08]]
        : [[-0.14, -0.06, 0.09], [0.06, -0.17, 0.11], [0.2, 0.0, 0.08]];
      for (let i = 0; i < gems.length; i++) {
        const gs = gems[i][2] * u;
        ctx.fillStyle = i % 2 ? lighten(col, 0.4) : col;
        poly(ctx, [[0, -1], [0.6, 0], [0, 0.8], [-0.6, 0]], gems[i][0] * u, gems[i][1] * u, gs, gs); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = Math.max(1, u * 0.015); ctx.stroke();
      }
      if (sid === 'bounty') {
        ctx.strokeStyle = '#8b6b4a'; ctx.lineWidth = u * 0.05;
        line(ctx, u * 0.22, u * 0.26, u * 0.22, -u * 0.2);
        ctx.fillStyle = '#e6c08a';
        roundRect(ctx, u * 0.06, -u * 0.36, u * 0.32, u * 0.2, u * 0.03); ctx.fill();
        ctx.fillStyle = '#b07a12';
        circle(ctx, u * 0.22, -u * 0.26, u * 0.055); ctx.fill();
      }
      const tw = 0.5 + 0.5 * Math.sin(t * 2.6);
      ctx.fillStyle = 'rgba(255,255,255,' + (0.4 + tw * 0.6).toFixed(3) + ')';
      star(ctx, -u * 0.2, -u * 0.27, u * (0.04 + tw * 0.04 + fire * 0.06), 4, 0.3); ctx.fill();
    }
    ctx.restore();

    // 단계 표시
    if (!o.noPips) {
      const py = y + u * 0.37;
      if (spec) {
        star(ctx, x, py, u * 0.085, 5, 0.5);
        ctx.fillStyle = col; ctx.fill();
        ctx.strokeStyle = '#1a2038'; ctx.lineWidth = Math.max(1, u * 0.02); ctx.stroke();
      } else {
        const lv = o.level || 0;
        ctx.fillStyle = '#e9eeff';
        for (let i = 0; i <= lv; i++) { circle(ctx, x + (i - lv / 2) * u * 0.12, py, u * 0.035); ctx.fill(); }
      }
    }
  };

  TD.drawCrystal = function (ctx, x, y, ts, t, hurt) {
    const u = ts;
    ctx.fillStyle = '#39446a';
    oval(ctx, x, y + u * 0.29, u * 0.37, u * 0.14); ctx.fill();
    ctx.fillStyle = '#4d5a85';
    oval(ctx, x, y + u * 0.25, u * 0.3, u * 0.11); ctx.fill();
    const bob = Math.sin(t * 1.8) * u * 0.04;
    const col = hurt > 0.05 ? '#ff8a8a' : '#ffe9a8';
    glow(ctx, x, y - u * 0.14 + bob, u * 0.85, col, 0.36 + 0.1 * Math.sin(t * 2.4) + hurt * 0.3);
    const g = ctx.createLinearGradient(x - u * 0.2, y - u * 0.5, x + u * 0.2, y + u * 0.2);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.45, col); g.addColorStop(1, hurt > 0.05 ? '#c2484f' : '#d9a441');
    poly(ctx, [[0, -0.52], [0.2, -0.27], [0.2, -0.02], [0, 0.2], [-0.2, -0.02], [-0.2, -0.27]], x, y + bob, u, u);
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = Math.max(1, u * 0.025); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    line(ctx, x, y - u * 0.52 + bob, x, y + u * 0.2 + bob);
    line(ctx, x - u * 0.2, y - u * 0.27 + bob, x + u * 0.2, y - u * 0.02 + bob);
    const tw = 0.5 + 0.5 * Math.sin(t * 3.1);
    ctx.fillStyle = 'rgba(255,255,255,' + (0.5 + tw * 0.5).toFixed(3) + ')';
    star(ctx, x + u * 0.27, y - u * 0.42 + bob, u * (0.05 + tw * 0.05), 4, 0.3); ctx.fill();
  };

  // 메뉴의 맵 미리보기
  TD.drawMapPreview = function (canvas, map) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || 140, h = Math.round((w * TD.ROWS) / TD.COLS);
    canvas.width = w * dpr; canvas.height = h * dpr;
    canvas.style.height = h + 'px';
    const c = canvas.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const ts = w / TD.COLS, th = map.theme;
    c.fillStyle = th.grassA;
    c.fillRect(0, 0, w, h);
    for (let r = 0; r < TD.ROWS; r++) for (let col = 0; col < TD.COLS; col++) {
      if ((r + col) & 1) { c.fillStyle = th.grassB; c.fillRect(col * ts, r * ts, ts + 0.5, ts + 0.5); }
    }
    c.lineJoin = 'round'; c.lineCap = 'round';
    [[th.edge, 0.9], [th.path, 0.7]].forEach(function (st) {
      c.strokeStyle = st[0]; c.lineWidth = ts * st[1];
      map.paths.forEach(function (p) {
        c.beginPath();
        p.forEach(function (pt, i) {
          const x = (pt[0] + 0.5) * ts, y = (pt[1] + 0.5) * ts;
          if (i) c.lineTo(x, y); else c.moveTo(x, y);
        });
        c.stroke();
      });
    });
    (map.blocked || []).forEach(function (b) {
      c.fillStyle = b[2] === 'pond' ? '#4a8fc2' : b[2] === 'rock' ? '#7d8797' : th.tree;
      circle(c, (b[0] + 0.5) * ts, (b[1] + 0.5) * ts, ts * 0.36); c.fill();
    });
    const end = map.paths[0][map.paths[0].length - 1];
    glow(c, (end[0] + 0.5) * ts, (end[1] + 0.5) * ts, ts * 1.5, '#ffe9a8', 0.7);
    c.fillStyle = '#fff3c4';
    star(c, (end[0] + 0.5) * ts, (end[1] + 0.5) * ts, ts * 0.6, 4, 0.4); c.fill();
  };

  /* ---------------- 렌더러 ---------------- */
  function Renderer(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.bg = document.createElement('canvas');
    this.game = null;
    this.w = 0; this.h = 0; this.dpr = 1; this.ts = 40; this.ox = 0; this.oy = 0; this.portrait = false;
    this.time = 0;
    this.parts = []; this.texts = []; this.bolts = []; this.beams = []; this.rings = [];
    this.shake = 0; this.hurt = 0; this.flash = 0;
    this.said = {};
    this.spits = [];
    this.bgDirty = true;
    this.tmp = { x: 0, y: 0, dx: 0, dy: 0 };
    this.reduced = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  Renderer.prototype.setGame = function (g) {
    this.game = g;
    this.parts.length = 0; this.texts.length = 0; this.bolts.length = 0; this.beams.length = 0; this.rings.length = 0; this.spits.length = 0;
    this.shake = 0; this.hurt = 0; this.flash = 0;
    this.bgDirty = true;
  };

  Renderer.prototype.resize = function () {
    const box = this.canvas.parentElement.getBoundingClientRect();
    const w = Math.max(50, Math.floor(box.width)), h = Math.max(50, Math.floor(box.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (w === this.w && h === this.h && dpr === this.dpr) return;
    this.w = w; this.h = h; this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = w + 'px';
    this.canvas.style.height = h + 'px';
    this.portrait = h > w;
    const cols = this.portrait ? TD.ROWS : TD.COLS, rows = this.portrait ? TD.COLS : TD.ROWS;
    this.ts = Math.min(w / cols, (h - 4) / rows, 84);
    this.ox = (w - cols * this.ts) / 2;
    this.oy = (h - rows * this.ts) / 2;
    this.bgDirty = true;
  };

  Renderer.prototype.sx = function (x, y) { return this.ox + (this.portrait ? y : x) * this.ts; };
  Renderer.prototype.sy = function (x, y) { return this.oy + (this.portrait ? x : y) * this.ts; };
  Renderer.prototype.toLogical = function (px, py) {
    const u = (px - this.ox) / this.ts, v = (py - this.oy) / this.ts;
    return this.portrait ? { x: v, y: u } : { x: u, y: v };
  };

  /* ----- 배경(한 번만 그려 두고 재사용) ----- */
  Renderer.prototype.pathPoints = function (pts, extend) {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      let c = pts[i][0], r = pts[i][1];
      if (i === 0 && extend) {
        const nx = pts[1][0] - c, ny = pts[1][1] - r, len = Math.hypot(nx, ny) || 1;
        c -= (nx / len) * 40; r -= (ny / len) * 40;
      }
      out.push([this.sx(c + 0.5, r + 0.5), this.sy(c + 0.5, r + 0.5)]);
    }
    return out;
  };

  function distToSeg(px, py, ax, ay, bx, by) {
    const vx = bx - ax, vy = by - ay;
    const l2 = vx * vx + vy * vy || 1;
    let k = ((px - ax) * vx + (py - ay) * vy) / l2;
    k = Math.max(0, Math.min(1, k));
    return Math.hypot(px - ax - vx * k, py - ay - vy * k);
  }

  function drawTree(c, x, y, s, color) {
    c.fillStyle = 'rgba(0,0,0,0.25)';
    oval(c, x + s * 0.05, y + s * 0.34, s * 0.48, s * 0.18); c.fill();
    c.fillStyle = darken(color, 0.38);
    circle(c, x, y, s * 0.5); c.fill();
    c.fillStyle = color;
    circle(c, x - s * 0.07, y - s * 0.09, s * 0.38); c.fill();
    c.fillStyle = lighten(color, 0.16);
    circle(c, x - s * 0.15, y - s * 0.19, s * 0.19); c.fill();
  }
  function drawRock(c, x, y, s) {
    c.fillStyle = 'rgba(0,0,0,0.25)';
    oval(c, x, y + s * 0.26, s * 0.42, s * 0.14); c.fill();
    c.fillStyle = '#6f7a8c';
    poly(c, [[-0.4, 0.25], [-0.34, -0.12], [-0.08, -0.34], [0.26, -0.26], [0.42, 0.02], [0.36, 0.25]], x, y, s, s); c.fill();
    c.fillStyle = '#94a0b3';
    poly(c, [[-0.3, -0.1], [-0.08, -0.3], [0.2, -0.23], [0.02, -0.05]], x, y, s, s); c.fill();
  }
  function drawPond(c, x, y, s) {
    c.fillStyle = '#2f6a96';
    oval(c, x, y, s * 0.56, s * 0.44); c.fill();
    c.fillStyle = '#4a93c7';
    oval(c, x - s * 0.02, y - s * 0.03, s * 0.46, s * 0.34); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.45)';
    c.lineWidth = Math.max(1, s * 0.03);
    c.lineCap = 'round';
    c.beginPath(); c.arc(x - s * 0.1, y - s * 0.02, s * 0.2, Math.PI * 1.1, Math.PI * 1.5); c.stroke();
    c.beginPath(); c.arc(x + s * 0.16, y + s * 0.1, s * 0.1, Math.PI * 0.1, Math.PI * 0.6); c.stroke();
  }

  Renderer.prototype.drawBackground = function () {
    const g = this.game, th = g.map.theme, ts = this.ts, w = this.w, h = this.h;
    const bg = this.bg;
    bg.width = this.canvas.width; bg.height = this.canvas.height;
    const c = bg.getContext('2d');
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const rnd = seeded(hash(g.mapId));
    const cols = this.portrait ? TD.ROWS : TD.COLS, rows = this.portrait ? TD.COLS : TD.ROWS;
    const gx = this.ox, gy = this.oy, gw = cols * ts, gh = rows * ts;

    c.fillStyle = th.outer;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) {
      c.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.08)';
      circle(c, rnd() * w, rnd() * h, ts * (0.1 + rnd() * 0.3)); c.fill();
    }

    // 공터
    roundRect(c, gx - ts * 0.18, gy - ts * 0.18, gw + ts * 0.36, gh + ts * 0.36, ts * 0.4);
    c.fillStyle = darken(th.grassA, 0.25); c.fill();
    c.save();
    roundRect(c, gx, gy, gw, gh, ts * 0.28);
    c.clip();
    for (let r = 0; r < TD.ROWS; r++) {
      for (let col = 0; col < TD.COLS; col++) {
        c.fillStyle = (r + col) & 1 ? th.grassA : th.grassB;
        c.fillRect(this.sx(col, r) - 0.5, this.sy(col, r) - 0.5, ts + 1, ts + 1);
      }
    }
    for (let i = 0; i < 260; i++) {
      const x = gx + rnd() * gw, y = gy + rnd() * gh;
      c.strokeStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.12)';
      c.lineWidth = 1;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + ts * 0.04, y - ts * 0.1); c.moveTo(x + ts * 0.06, y); c.lineTo(x + ts * 0.1, y - ts * 0.07); c.stroke();
    }
    c.restore();

    // 길
    const lanes = g.map.paths.map(function (p) { return this.pathPoints(p, true); }, this);
    c.lineJoin = 'round'; c.lineCap = 'round';
    const strokes = [[darken(th.edge, 0.35), 0.96], [th.edge, 0.88], [th.path, 0.72]];
    for (let s = 0; s < strokes.length; s++) {
      c.strokeStyle = strokes[s][0]; c.lineWidth = ts * strokes[s][1];
      for (let i = 0; i < lanes.length; i++) {
        c.beginPath();
        for (let k = 0; k < lanes[i].length; k++) {
          if (k) c.lineTo(lanes[i][k][0], lanes[i][k][1]); else c.moveTo(lanes[i][k][0], lanes[i][k][1]);
        }
        c.stroke();
      }
    }
    // 자갈
    const pt = this.tmp;
    for (let i = 0; i < g.paths.length; i++) {
      const p = g.paths[i];
      for (let d = -1; d < p.total; d += 0.22) {
        TD.Game.pathAt(p, d + rnd() * 0.2, pt);
        const off = (rnd() - 0.5) * 0.56;
        const lx = pt.x - pt.dy * off, ly = pt.y + pt.dx * off;
        c.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.13)';
        oval(c, this.sx(lx, ly), this.sy(lx, ly), ts * (0.02 + rnd() * 0.035), ts * (0.015 + rnd() * 0.02)); c.fill();
      }
    }

    // 지을 수 있는 칸 표시, 장애물
    for (let r = 0; r < TD.ROWS; r++) {
      for (let col = 0; col < TD.COLS; col++) {
        const kind = g.cell(col, r);
        const px = this.sx(col, r), py = this.sy(col, r);
        if (kind === 0) {
          roundRect(c, px + ts * 0.07, py + ts * 0.07, ts * 0.86, ts * 0.86, ts * 0.17);
          c.fillStyle = 'rgba(255,255,255,0.035)'; c.fill();
          c.strokeStyle = 'rgba(255,255,255,0.075)'; c.lineWidth = 1; c.stroke();
        }
      }
    }
    const blocked = g.map.blocked || [];
    for (let i = 0; i < blocked.length; i++) {
      const b = blocked[i];
      const cx = this.sx(b[0] + 0.5, b[1] + 0.5), cy = this.sy(b[0] + 0.5, b[1] + 0.5);
      if (b[2] === 'pond') drawPond(c, cx, cy, ts);
      else if (b[2] === 'rock') drawRock(c, cx, cy, ts);
      else drawTree(c, cx, cy, ts * 0.95, th.tree);
    }

    // 바깥 숲
    const step = ts * 0.78;
    for (let y = -step; y < h + step; y += step) {
      for (let x = -step; x < w + step; x += step) {
        const jx = x + (rnd() - 0.5) * step * 0.8, jy = y + (rnd() - 0.5) * step * 0.8;
        const size = ts * (0.75 + rnd() * 0.6);
        if (rnd() < 0.25) continue;
        if (jx > gx - ts * 0.5 && jx < gx + gw + ts * 0.5 && jy > gy - ts * 0.55 && jy < gy + gh + ts * 0.45) continue;
        let near = false;
        for (let i = 0; i < lanes.length && !near; i++) {
          if (distToSeg(jx, jy, lanes[i][0][0], lanes[i][0][1], lanes[i][1][0], lanes[i][1][1]) < ts * 1.0) near = true;
        }
        if (near) continue;
        drawTree(c, jx, jy, size, rnd() < 0.5 ? th.tree : darken(th.tree, 0.15));
      }
    }

    const vg = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.42, w / 2, h / 2, Math.max(w, h) * 0.78);
    vg.addColorStop(0, 'rgba(6,9,22,0)');
    vg.addColorStop(1, 'rgba(6,9,22,0.6)');
    c.fillStyle = vg;
    c.fillRect(0, 0, w, h);
    this.bgDirty = false;
  };

  /* ----- 효과 ----- */
  Renderer.prototype.burst = function (x, y, n, color, speed, life, size, grav) {
    if (this.reduced) n = Math.ceil(n / 3);
    if (this.parts.length > 700) return;
    const ts = this.ts;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, v = speed * ts * (0.25 + Math.random() * 0.75);
      const l = life * (0.55 + Math.random() * 0.45);
      this.parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: l, max: l, size: size * ts * (0.6 + Math.random() * 0.8), color: color, grav: (grav || 0) * ts });
    }
  };
  Renderer.prototype.ring = function (x, y, r0, r1, life, color, width) {
    this.rings.push({ x: x, y: y, r0: r0, r1: r1, life: life, max: life, color: color, width: width || 3 });
  };
  Renderer.prototype.text = function (x, y, str, color, size, life) {
    if (this.texts.length > 40) this.texts.shift();
    this.texts.push({ x: x, y: y, str: str, color: color, size: size, life: life || 0.9, max: life || 0.9 });
  };
  // 같은 안내 글자가 화면을 뒤덮지 않게 간격을 둔다
  Renderer.prototype.say = function (key, gap, x, y, str, color, size) {
    const last = this.said[key] || -99;
    if (this.time - last < gap) return;
    this.said[key] = this.time;
    this.text(x, y, str, color, size, 1.0);
  };
  Renderer.prototype.addShake = function (v) {
    if (this.reduced) return;
    this.shake = Math.min(14, Math.max(this.shake, v));
  };

  Renderer.prototype.handleEvents = function (events) {
    const ts = this.ts;
    for (let i = 0; i < events.length; i++) {
      const e = events[i];
      const x = e.x != null ? this.sx(e.x, e.y) : 0, y = e.y != null ? this.sy(e.x, e.y) : 0;
      switch (e.type) {
        case 'hit':
          if (e.kind === 'arrow') this.burst(x, y, 2, '#ffe6b0', 2.2, 0.22, 0.045);
          else if (e.kind === 'tesla') this.burst(x, y, 3, '#e3d0ff', 3, 0.25, 0.05);
          if (e.resist) this.say('resist', 0.9, x, y - ts * 0.5, '저항', '#ffc48a', ts * 0.26);
          if (e.crit) this.text(x, y - ts * 0.45, Math.round(e.dmg) + '!', '#ffe066', ts * 0.34, 0.8);
          else if (e.big && e.dmg >= 20) this.text(x, y - ts * 0.45, String(Math.round(e.dmg)), '#ffffff', ts * 0.26, 0.6);
          break;
        case 'frost':
          this.ring(x, y, ts * 0.1, e.r * ts, 0.35, '#bfeaff', 2);
          this.burst(x, y, 5, '#d9f3ff', 2.2, 0.4, 0.05);
          break;
        case 'splat':
          this.burst(x, y, 5, e.spec === 'plague' ? '#c58bff' : e.spec === 'corrode' ? '#ffc35a' : '#a6f06a', 1.8, 0.4, 0.06, 2);
          break;
        case 'explode': {
          const col = e.kind === 'corpse' ? '#8fe88f' : e.kind === 'flame' ? '#ff7a45' : e.kind === 'bomber' ? '#ff5a3c' : '#ffb347';
          if (e.kind === 'bomber') { this.ring(x, y, ts * 0.2, e.r * ts * 1.1, 0.45, '#ffffff', 5); this.burst(x, y, 16, '#ffd166', e.r * 4, 0.5, 0.1); this.addShake(6); }
          this.ring(x, y, ts * 0.15, e.r * ts, 0.32, col, 4);
          this.burst(x, y, e.kind === 'mortar' ? 18 : 10, col, e.r * 3.2, 0.45, 0.09);
          this.burst(x, y, 5, '#fff3c4', e.r * 2, 0.3, 0.06);
          this.burst(x, y, 4, '#59607a', e.r * 1.2, 0.7, 0.13, -1);
          this.addShake(e.kind === 'mortar' ? 5 : e.crowd >= 0.75 ? 4 : 2);
          if (e.crowd >= 0.75) {
            this.ring(x, y, ts * 0.2, e.r * ts * 1.25, 0.4, '#fff3c4', 3);
            this.say('crowd', 1.5, x, y - ts * 0.6, '밀집 포화!', '#ffb347', ts * 0.3);
          }
          break;
        }
        case 'chain': {
          const pts = e.pts.map(function (p) { return [this.sx(p.x, p.y), this.sy(p.x, p.y)]; }, this);
          pts[0][1] -= ts * 0.2;
          this.bolts.push({ pts: pts, life: 0.2, max: 0.2, color: e.spec === 'overcharge' ? '#fff07a' : '#c9a0ff', wide: e.spec === 'overcharge' });
          break;
        }
        case 'beam':
          this.beams.push({ x1: this.sx(e.x1, e.y1), y1: this.sy(e.x1, e.y1), x2: this.sx(e.x2, e.y2), y2: this.sy(e.x2, e.y2), life: 0.22, max: 0.22 });
          this.burst(this.sx(e.x2, e.y2), this.sy(e.x2, e.y2), 6, '#fff3c4', 3, 0.3, 0.06);
          break;
        case 'kill': {
          const def = TD.ENEMIES[e.enemy];
          const col = e.final ? '#e0455a' : def.color;
          const yy = e.flying ? y - ts * 0.4 : y;
          if (e.boss) {
            this.burst(x, yy, 46, col, 6, 0.9, 0.14, 3);
            this.burst(x, yy, 20, '#ffd166', 5, 0.8, 0.09, 3);
            this.ring(x, yy, ts * 0.3, ts * 2.6, 0.6, '#ffffff', 6);
            this.addShake(12);
          } else {
            this.burst(x, yy, 7, e.enemy === 'ghost' ? '#cfd8ff' : col, 3, 0.45, 0.085, 4);
            this.ring(x, yy, ts * 0.1, ts * e.r * 1.8, 0.25, lighten(col, 0.4), 2);
          }
          if (e.gold >= 6 || this.texts.length < 10) this.text(x, yy - ts * 0.3, '+' + e.gold, '#ffd166', ts * (e.boss ? 0.42 : 0.24), 0.75);
          break;
        }
        case 'leak':
          this.hurt = 1;
          this.addShake(e.boss ? 12 : 6);
          this.burst(x, y, 16, '#ff6b6b', 4, 0.6, 0.1);
          this.text(x, y - ts * 0.6, '-' + e.lives, '#ff6b6b', ts * 0.42, 1.1);
          break;
        case 'heal':
          this.ring(x, y, ts * 0.2, e.r * ts, 0.5, '#7ef0a0', 2);
          break;
        case 'plague':
          this.ring(x, y, ts * 0.2, e.r * ts, 0.4, '#b56bff', 3);
          this.burst(x, y, 8, '#c58bff', 2.5, 0.5, 0.08);
          break;
        case 'summon':
          this.ring(x, y, ts * 0.2, ts * 1.0, 0.4, '#ffa3cd', 3);
          break;
        case 'enrage':
          this.ring(x, y, ts * 0.3, ts * 2.4, 0.6, '#ff4d3d', 6);
          this.text(x, y - ts * 0.9, '분노!', '#ff6b6b', ts * 0.4, 1.2);
          this.addShake(8);
          break;
        case 'build':
          this.burst(x, y, 12, '#d7dcf0', 2.4, 0.4, 0.07);
          this.ring(x, y, ts * 0.2, ts * 0.7, 0.3, '#ffffff', 2);
          break;
        case 'upgrade':
        case 'spec': {
          const col = TD.TOWERS[e.tower].color;
          this.ring(x, y, ts * 0.2, ts * (e.type === 'spec' ? 1.3 : 0.8), 0.45, col, 3);
          for (let k = 0; k < (e.type === 'spec' ? 18 : 9); k++) {
            const l = 0.5 + Math.random() * 0.3;
            this.parts.push({ x: x + (Math.random() - 0.5) * ts * 0.7, y: y + ts * 0.2, vx: 0, vy: -ts * (1 + Math.random() * 1.6), life: l, max: l, size: ts * 0.06, color: col, grav: 0 });
          }
          break;
        }
        case 'spit':
          this.spits.push({ x1: this.sx(e.x1, e.y1), y1: this.sy(e.x1, e.y1) - ts * 0.3, x2: this.sx(e.x2, e.y2), y2: this.sy(e.x2, e.y2), life: 0.28, max: 0.28 });
          break;
        case 'towerHit':
          this.burst(x, y, 4, '#c3cad9', 2, 0.35, 0.05, 4);
          break;
        case 'towerBreak':
          this.burst(x, y, 16, '#59607a', 2.4, 0.9, 0.15, -0.8);
          this.burst(x, y, 9, '#ff8552', 3.2, 0.45, 0.07, 3);
          this.ring(x, y, ts * 0.2, ts * 0.9, 0.4, '#ff6b6b', 4);
          this.text(x, y - ts * 0.62, '고장!', '#ff6b6b', ts * 0.34, 1.2);
          this.addShake(5);
          break;
        case 'repair':
          this.ring(x, y, ts * 0.2, ts * 0.75, 0.4, '#6ee7b7', 3);
          for (let k = 0; k < 8; k++) {
            const l = 0.5 + Math.random() * 0.3;
            this.parts.push({ x: x + (Math.random() - 0.5) * ts * 0.7, y: y + ts * 0.2, vx: 0, vy: -ts * (1 + Math.random() * 1.4), life: l, max: l, size: ts * 0.055, color: '#6ee7b7', grav: 0 });
          }
          if (!e.free) this.text(x, y - ts * 0.6, '수리 완료', '#6ee7b7', ts * 0.28, 1.0);
          break;
        case 'stomp':
          this.ring(x, y, ts * 0.3, e.r * ts, 0.45, '#ff8f6b', 6);
          this.ring(x, y, ts * 0.2, e.r * ts * 0.7, 0.35, '#ffffff', 3);
          this.burst(x, y + ts * 0.2, 14, '#8a7a66', e.r * 2.2, 0.6, 0.1, 2);
          this.addShake(7);
          break;
        case 'dud':
          this.text(x, y - ts * 0.5, '불발', '#bfeaff', ts * 0.28, 1.0);
          this.burst(x, y, 6, '#d9f3ff', 2, 0.4, 0.06);
          break;
        case 'enhance':
          if (e.result === 'success' || e.result === 'great') {
            const great = e.result === 'great';
            const col = great ? '#ffd166' : '#e6b3ff';
            this.ring(x, y, ts * 0.2, ts * (great ? 1.7 : 1.1), 0.5, col, 4);
            if (great) this.ring(x, y, ts * 0.1, ts * 1.2, 0.7, '#ffffff', 2);
            for (let k = 0; k < (great ? 26 : 14); k++) {
              const l = 0.55 + Math.random() * 0.4;
              this.parts.push({ x: x + (Math.random() - 0.5) * ts * 0.8, y: y + ts * 0.25, vx: (Math.random() - 0.5) * ts, vy: -ts * (1.2 + Math.random() * 2), life: l, max: l, size: ts * 0.06, color: k % 3 ? col : '#ffffff', grav: 0 });
            }
            this.text(x, y - ts * 0.6, (great ? '대성공 +' : '성공 +') + e.plus, col, ts * 0.38, 1.3);
          } else {
            const drop = e.result === 'drop';
            this.burst(x, y, 10, '#7a8199', 1.8, 0.7, 0.11, -0.6);
            this.text(x, y - ts * 0.6, drop ? '하락 +' + e.plus : '실패', drop ? '#ff6b6b' : '#b9c0d6', ts * 0.33, 1.2);
            if (drop) { this.ring(x, y, ts * 0.9, ts * 0.2, 0.4, '#ff6b6b', 3); this.addShake(3); }
          }
          break;
        case 'sell':
          this.burst(x, y, 10, '#ffd166', 2.6, 0.5, 0.07, 4);
          this.text(x, y - ts * 0.3, '+' + e.gold, '#ffd166', ts * 0.3, 0.9);
          break;
        case 'meteorHit':
          this.ring(x, y, ts * 0.3, e.r * ts * 1.15, 0.5, '#ffb347', 7);
          this.ring(x, y, ts * 0.2, e.r * ts * 0.7, 0.35, '#ffffff', 4);
          this.burst(x, y, 34, '#ff8a3d', 7, 0.7, 0.13, 3);
          this.burst(x, y, 16, '#fff3c4', 5, 0.5, 0.08);
          this.burst(x, y, 10, '#59607a', 2.4, 1.0, 0.18, -1);
          this.addShake(11);
          this.flash = Math.max(this.flash, 0.35);
          break;
        case 'freezeCast':
          this.flash = Math.max(this.flash, 0.5);
          break;
        case 'shieldHit':
          this.ring(x, y, ts * e.r * 1.2, ts * e.r * (e.left ? 1.9 : 2.8), e.left ? 0.2 : 0.4, '#c8f3ff', e.left ? 2 : 4);
          if (!e.left) { this.burst(x, y, 10, '#c8f3ff', 3.2, 0.45, 0.07); this.say('shield', 0.6, x, y - ts * 0.6, '보호막 파괴', '#c8f3ff', ts * 0.26); }
          break;
        case 'immune':
          this.say('immune', 1.1, x, y - ts * 0.55, '물리 면역', '#cfd8ff', ts * 0.27);
          break;
        case 'freeze':
          this.ring(x, y, ts * 0.1, ts * (e.r + 0.5), 0.35, '#e6f7ff', 3);
          this.burst(x, y, 6, '#e6f7ff', 2.4, 0.45, 0.06);
          break;
        case 'shatter':
          this.ring(x, y, ts * 0.2, e.r * ts, 0.4, '#bfeaff', 4);
          this.burst(x, y, 14, '#d9f3ff', 4.5, 0.5, 0.08);
          break;
        case 'discharge':
          this.ring(x, y, ts * 0.15, e.r * ts, 0.28, '#fff07a', 3);
          this.burst(x, y, 7, '#fff7b0', 4, 0.3, 0.05);
          break;
        case 'gust': {
          const col = e.spec === 'typhoon' ? '#e0fbff' : '#b8f2e6';
          this.ring(x, y, ts * 0.3, e.r * ts, 0.45, col, e.spec === 'typhoon' ? 6 : 4);
          this.ring(x, y, ts * 0.2, e.r * ts * 0.7, 0.35, '#ffffff', 2);
          this.burst(x, y, e.spec === 'typhoon' ? 22 : 12, col, e.r * 2.6, 0.5, 0.06);
          if (e.spec === 'typhoon') this.addShake(3);
          break;
        }
        case 'vortex':
          this.ring(x, y, e.r * ts, ts * 0.2, 0.5, '#9fb4ff', 4);
          this.ring(x, y, e.r * ts * 0.7, ts * 0.15, 0.4, '#ffffff', 2);
          for (let k = 0; k < 14; k++) {
            const a = Math.random() * TAU, rr = e.r * ts * (0.5 + Math.random() * 0.5), l = 0.45;
            this.parts.push({ x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr, vx: -Math.cos(a) * rr * 2.4, vy: -Math.sin(a) * rr * 2.4, life: l, max: l, size: ts * 0.05, color: '#c9d6ff', grav: 0 });
          }
          break;
        case 'income':
          this.burst(x, y, 8, '#ffd166', 2, 0.6, 0.06, 3);
          this.text(x, y - ts * 0.4, '+' + e.gold, '#ffd166', ts * 0.32, 1.3);
          break;
        case 'trap':
          this.burst(x, y, 3, e.spec === 'lava' ? '#ff9a3d' : e.spec === 'swamp' ? '#b7d68a' : '#dfe5f5', 1.6, 0.3, 0.045);
          break;
      }
    }
  };

  /* ----- 한 프레임 ----- */
  Renderer.prototype.draw = function (dt, ui) {
    const g = this.game;
    if (!g) return;
    const ctx = this.ctx, ts = this.ts, self = this;
    this.time += dt;
    const t = this.time;
    if (this.bgDirty) this.drawBackground();

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.bg, 0, 0);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.save();
    if (this.shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
      this.shake *= Math.pow(0.0015, dt);
    } else this.shake = 0;

    const pt = this.tmp;

    // 진행 방향 표시 (준비 시간에만)
    if (g.phase === 'build') {
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = Math.max(1.5, ts * 0.05);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (let i = 0; i < g.paths.length; i++) {
        const p = g.paths[i];
        for (let d = (t * 1.1) % 1.6; d < p.total - 0.6; d += 1.6) {
          if (d < 0.6) continue;
          TD.Game.pathAt(p, d, pt);
          const cx = this.sx(pt.x, pt.y), cy = this.sy(pt.x, pt.y);
          const dx = this.portrait ? pt.dy : pt.dx, dy = this.portrait ? pt.dx : pt.dy;
          const a = ts * 0.13;
          ctx.beginPath();
          ctx.moveTo(cx - dx * a - dy * a, cy - dy * a + dx * a);
          ctx.lineTo(cx + dx * a, cy + dy * a);
          ctx.lineTo(cx - dx * a + dy * a, cy - dy * a - dx * a);
          ctx.stroke();
        }
      }
    }

    // 불바다
    for (let i = 0; i < g.pools.length; i++) {
      const p = g.pools[i];
      const x = this.sx(p.x, p.y), y = this.sy(p.x, p.y), r = p.r * ts;
      const a = Math.min(1, p.t / 0.6) * (0.5 + 0.12 * Math.sin(t * 14 + i));
      const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(255,214,120,' + (a * 0.9).toFixed(3) + ')');
      gr.addColorStop(0.6, 'rgba(255,110,50,' + (a * 0.6).toFixed(3) + ')');
      gr.addColorStop(1, 'rgba(255,60,30,0)');
      ctx.fillStyle = gr;
      circle(ctx, x, y, r); ctx.fill();
      if (Math.random() < 0.5 && !this.reduced) {
        const ang = Math.random() * TAU, rr = Math.random() * r * 0.8, l = 0.5;
        this.parts.push({ x: x + Math.cos(ang) * rr, y: y + Math.sin(ang) * rr, vx: 0, vy: -ts * 1.2, life: l, max: l, size: ts * 0.07, color: '#ffb347', grav: 0 });
      }
    }

    // 등불·눈보라 범위
    for (let i = 0; i < g.towers.length; i++) {
      const tw = g.towers[i], e = tw.eff;
      if (e.kind !== 'buff' && e.kind !== 'aura' && !e.bounty) continue;
      const x = this.sx(tw.x, tw.y), y = this.sy(tw.x, tw.y);
      const col = (tw.spec >= 0 ? tw.def.specs[tw.spec].color : tw.def.color);
      ctx.strokeStyle = alpha(col, e.kind === 'aura' ? 0.28 : 0.2 + 0.06 * Math.sin(t * 2 + i));
      ctx.lineWidth = 1.5;
      ctx.setLineDash([ts * 0.12, ts * 0.12]);
      ctx.lineDashOffset = -t * ts * 0.25;
      circle(ctx, x, y, e.range * ts); ctx.stroke();
      ctx.setLineDash([]);
      if (e.kind === 'aura' && g.phase === 'wave' && Math.random() < 0.6 && !this.reduced) {
        const ang = Math.random() * TAU, rr = Math.random() * e.range * ts, l = 0.7;
        this.parts.push({ x: x + Math.cos(ang) * rr, y: y + Math.sin(ang) * rr, vx: ts * 0.8, vy: ts * 0.5, life: l, max: l, size: ts * 0.04, color: '#ffffff', grav: 0 });
      }
    }

    // 건설 안내
    const building = ui && ui.buildType;
    if (building) {
      const pulse = 0.1 + 0.06 * Math.sin(t * 4);
      const onPath = !!TD.TOWERS[building].onPath;
      for (let r = 0; r < TD.ROWS; r++) {
        for (let c = 0; c < TD.COLS; c++) {
          if (!g.canBuild(c, r, building)) continue;
          roundRect(ctx, this.sx(c, r) + ts * 0.07, this.sy(c, r) + ts * 0.07, ts * 0.86, ts * 0.86, ts * 0.17);
          ctx.fillStyle = onPath ? 'rgba(60,100,255,' + (pulse + 0.14).toFixed(3) + ')' : 'rgba(255,255,255,' + pulse.toFixed(3) + ')';
          ctx.fill();
        }
      }
    }

    // 선택한 탑의 사거리
    const sel = ui && ui.selected;
    if (sel && g.towers.indexOf(sel) >= 0) {
      const x = this.sx(sel.x, sel.y), y = this.sy(sel.x, sel.y);
      const col = sel.spec >= 0 ? sel.def.specs[sel.spec].color : sel.def.color;
      if (sel.eff.range > 0) {
        circle(ctx, x, y, sel.eff.range * ts);
        ctx.fillStyle = alpha(col, 0.09); ctx.fill();
        ctx.strokeStyle = alpha(col, 0.7); ctx.lineWidth = 2; ctx.stroke();
      }
      if (sel.eff.minRange > 0) {
        circle(ctx, x, y, sel.eff.minRange * ts);
        ctx.strokeStyle = 'rgba(255,120,120,0.7)'; ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 5]); ctx.stroke(); ctx.setLineDash([]);
      }
      if (sel.type === 'beacon') this.markBuffed(sel.x, sel.y, sel.eff.range, col, sel);
    }

    // 탑
    for (let i = 0; i < g.towers.length; i++) {
      const tw = g.towers[i];
      const x = this.sx(tw.x, tw.y), y = this.sy(tw.x, tw.y);
      const ang = Math.atan2(this.sy(tw.aimX, tw.aimY) - y, this.sx(tw.aimX, tw.aimY) - x);
      if (tw === sel) {
        roundRect(ctx, x - ts * 0.48, y - ts * 0.48, ts * 0.96, ts * 0.96, ts * 0.2);
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
      }
      if (tw.broken) ctx.globalAlpha = 0.38;
      TD.drawTower(ctx, { type: tw.type, level: tw.level, spec: g.specId(tw), angle: ang, fire: tw.broken ? 0 : tw.fireAnim }, x, y, ts, tw.broken ? 0 : t + tw.id);
      ctx.globalAlpha = 1;
      if (tw.focus > 0.03 && tw.eff.focus && !tw.broken) {
        // 집중 사격 게이지
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(10,14,30,0.6)'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(x, y, ts * 0.47, -Math.PI / 2, -Math.PI / 2 + TAU * tw.focus); ctx.stroke();
        ctx.strokeStyle = tw.focus >= 0.99 ? '#ff5a3c' : tw.focus > 0.5 ? '#ff9e4a' : '#ffd166'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x, y, ts * 0.47, -Math.PI / 2, -Math.PI / 2 + TAU * tw.focus); ctx.stroke();
      }
      if (tw.plus > 0) {
        // 확률 강화 단계
        const pc = tw.plus >= 10 ? '#ffd166' : tw.plus >= 7 ? '#e6b3ff' : tw.plus >= 4 ? '#8fdcff' : '#ffffff';
        if (tw.plus >= 7) glow(ctx, x, y, ts * 0.62, pc, 0.16 + 0.06 * Math.sin(t * 3 + tw.id));
        ctx.font = '400 ' + Math.max(9, ts * 0.27).toFixed(1) + 'px ' + FONT;
        ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(10,14,30,0.9)';
        ctx.strokeText('+' + tw.plus, x - ts * 0.47, y - ts * 0.48);
        ctx.fillStyle = pc;
        ctx.fillText('+' + tw.plus, x - ts * 0.47, y - ts * 0.48);
      }
      if (tw.hurt > 0.02) {
        roundRect(ctx, x - ts * 0.43, y - ts * 0.43, ts * 0.86, ts * 0.86, ts * 0.17);
        ctx.fillStyle = 'rgba(255,70,70,' + (tw.hurt * 0.45).toFixed(3) + ')';
        ctx.fill();
      }
      if (tw.broken) {
        // 고장: 연기와 수리 표지 (누르면 고친다)
        if (Math.random() < 0.3 && !this.reduced) {
          const l = 0.9;
          this.parts.push({ x: x + (Math.random() - 0.5) * ts * 0.4, y: y - ts * 0.1, vx: ts * 0.15, vy: -ts * 0.7, life: l, max: l, size: ts * 0.11, color: '#4f566e', grav: 0 });
        }
        const cost = g.repairCost(tw), can = g.gold >= cost;
        const label = cost > 0 ? '수리 ' + cost : '수리';
        ctx.font = '400 ' + Math.max(10, ts * 0.25).toFixed(1) + 'px ' + FONT;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const pw = ctx.measureText(label).width + ts * 0.22, ph = Math.max(15, ts * 0.36);
        const py = y + Math.sin(t * 5 + tw.id) * ts * 0.03;
        roundRect(ctx, x - pw / 2, py - ph / 2, pw, ph, ph / 2);
        ctx.fillStyle = can ? '#ffd166' : '#565d78';
        ctx.fill();
        ctx.strokeStyle = 'rgba(10,14,30,0.9)'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = can ? '#2a1d00' : '#d5dbee';
        ctx.fillText(label, x, py + 1);
      } else if (tw.hp < tw.maxHp) {
        const bw = ts * 0.62, bh = Math.max(3, ts * 0.07), frac = Math.max(0, tw.hp / tw.maxHp);
        const by = y - ts * 0.5;
        ctx.fillStyle = 'rgba(8,12,26,0.85)';
        roundRect(ctx, x - bw / 2 - 1, by - 1, bw + 2, bh + 2, 2); ctx.fill();
        ctx.fillStyle = frac > 0.5 ? '#8fdcff' : frac > 0.25 ? '#ffd166' : '#ff6b6b';
        ctx.fillRect(x - bw / 2, by, bw * frac, bh);
      }
      if (tw.buff.dmg > 0) {
        ctx.fillStyle = '#ffd9a0';
        star(ctx, x + ts * 0.33, y - ts * 0.33, ts * 0.08, 4, 0.35); ctx.fill();
      }
    }

    // 건설 미리보기
    if (building) {
      const cell = ui.pending || ui.hover;
      if (cell && g.cell(cell.c, cell.r) !== 3) {
        const x = this.sx(cell.c + 0.5, cell.r + 0.5), y = this.sy(cell.c + 0.5, cell.r + 0.5);
        const def = TD.TOWERS[building];
        const ok = g.canBuild(cell.c, cell.r, building);
        if (ok) {
          let rng = def.tiers[0].range || 0;
          if (building === 'beacon') rng += g.mods.beaconRange;
          else if (building !== 'trap') rng *= g.mods.range;
          if (rng > 0) {
            circle(ctx, x, y, rng * ts);
            ctx.fillStyle = alpha(def.color, 0.1); ctx.fill();
            ctx.strokeStyle = alpha(def.color, 0.75); ctx.lineWidth = 2; ctx.stroke();
          }
          ctx.globalAlpha = 0.8;
          TD.drawTower(ctx, { type: building, level: 0, spec: null }, x, y, ts, t);
          ctx.globalAlpha = 1;
          if (building === 'beacon') this.markBuffed(cell.c + 0.5, cell.r + 0.5, rng, def.color, null);
        } else {
          roundRect(ctx, x - ts * 0.43, y - ts * 0.43, ts * 0.86, ts * 0.86, ts * 0.17);
          ctx.fillStyle = 'rgba(255,90,90,0.28)'; ctx.fill();
          ctx.strokeStyle = '#ff6b6b'; ctx.lineWidth = 2; ctx.stroke();
          line(ctx, x - ts * 0.18, y - ts * 0.18, x + ts * 0.18, y + ts * 0.18);
          line(ctx, x + ts * 0.18, y - ts * 0.18, x - ts * 0.18, y + ts * 0.18);
        }
      }
    }

    // 수정
    TD.drawCrystal(ctx, this.sx(g.goal.x, g.goal.y), this.sy(g.goal.x, g.goal.y), ts, t, this.hurt);

    // 적 (아래쪽이 앞에 오도록 정렬, 나는 적은 맨 위)
    const list = g.enemies.slice();
    list.sort(function (a, b) {
      if (a.air !== b.air) return a.air ? 1 : -1;
      return self.sy(a.x, a.y) - self.sy(b.x, b.y);
    });
    const eo = { type: '', animT: 0, dirX: 0, flash: 0, slow: false, frozen: false, poison: false, burn: false, vuln: false, final: false, enraged: false, shield: 0, maxShield: 0, lit: false, grounded: false };
    for (let i = 0; i < list.length; i++) {
      const en = list[i];
      const x = this.sx(en.x, en.y), y = this.sy(en.x, en.y), R = en.radius * ts;
      eo.type = en.type; eo.animT = en.animT; eo.dirX = this.portrait ? en.dy : en.dx;
      eo.flash = en.flash; eo.slow = en.slowPct > 0; eo.frozen = en.frozen && en.stunT > 0;
      eo.poison = !!en.poison; eo.burn = !!en.burn; eo.vuln = en.vulnT > 0; eo.final = en.final; eo.enraged = en.enraged;
      eo.shield = en.shield; eo.maxShield = en.maxShield; eo.lit = en.lit; eo.grounded = en.flying && !en.air;
      const top = TD.drawEnemy(ctx, eo, x, y, R);
      if (en.hp < en.maxHp || en.boss) {
        const bw = Math.max(ts * 0.44, R * 2.1), bh = en.boss ? 6 : 4, frac = Math.max(0, en.hp / en.maxHp);
        const by = top - bh - 5;
        ctx.fillStyle = 'rgba(8,12,26,0.8)';
        roundRect(ctx, x - bw / 2 - 1, by - 1, bw + 2, bh + 2, 2); ctx.fill();
        ctx.fillStyle = frac > 0.5 ? '#6ee7b7' : frac > 0.25 ? '#ffd166' : '#ff6b6b';
        ctx.fillRect(x - bw / 2, by, bw * frac, bh);
        if (en.armor > 0 && en.shredT <= 0) {
          ctx.strokeStyle = '#c3cede'; ctx.lineWidth = 1;
          ctx.strokeRect(x - bw / 2 - 1.5, by - 1.5, bw + 3, bh + 3);
        }
      }
    }

    // 날아가는 탄
    for (let i = 0; i < g.shots.length; i++) {
      const s = g.shots[i];
      const x = this.sx(s.x, s.y), y = this.sy(s.x, s.y);
      if (s.kind === 'bolt') {
        const dx = this.portrait ? s.dy : s.dx, dy = this.portrait ? s.dx : s.dy;
        const L = ts * 0.3;
        const hot = s.hot || 0;
        ctx.strokeStyle = hot >= 0.99 ? '#ff7a45' : hot > 0.5 ? '#ffb86b' : s.spec === 'rapid' ? '#ffe9a8' : '#f6ead0';
        ctx.lineWidth = Math.max(1.5, ts * (0.045 + hot * 0.03)); ctx.lineCap = 'round';
        line(ctx, x - dx * L, y - dy * L, x, y);
        ctx.fillStyle = hot > 0.5 ? '#ff5a3c' : '#ffc857';
        circle(ctx, x, y, ts * 0.04); ctx.fill();
      } else if (s.kind === 'frost') {
        glow(ctx, x, y, ts * 0.26, '#7fd8ff', 0.7);
        ctx.fillStyle = '#eaf9ff';
        circle(ctx, x, y, ts * 0.075); ctx.fill();
      } else if (s.kind === 'glob') {
        const col = s.spec === 'plague' ? '#b56bff' : s.spec === 'corrode' ? '#ffb02e' : '#9be564';
        glow(ctx, x, y, ts * 0.22, col, 0.6);
        ctx.fillStyle = col;
        circle(ctx, x, y, ts * 0.085); ctx.fill();
      } else {
        const hh = s.h * ts;
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        oval(ctx, x, y, ts * 0.1, ts * 0.05); ctx.fill();
        const r = ts * (s.kind === 'mortar' ? 0.13 : 0.095);
        if (s.spec === 'flame') glow(ctx, x, y - hh, r * 3, '#ff7a45', 0.7);
        ctx.fillStyle = s.spec === 'flame' ? '#ff9a5a' : '#262b3a';
        circle(ctx, x, y - hh, r); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        circle(ctx, x - r * 0.3, y - hh - r * 0.3, r * 0.35); ctx.fill();
      }
    }

    // 유성
    for (let i = 0; i < g.meteors.length; i++) {
      const m = g.meteors[i];
      const x = this.sx(m.x, m.y), y = this.sy(m.x, m.y), k = 1 - m.t / m.max;
      ctx.strokeStyle = 'rgba(255,170,90,' + (0.4 + k * 0.5).toFixed(3) + ')';
      ctx.lineWidth = 2;
      circle(ctx, x, y, 1.7 * ts * (1.25 - k * 0.25)); ctx.stroke();
      const mx = x + (1 - k) * ts * 3.5, my = y - (1 - k) * ts * 7;
      ctx.strokeStyle = 'rgba(255,190,110,0.7)';
      ctx.lineWidth = ts * 0.2; ctx.lineCap = 'round';
      line(ctx, mx + ts * 0.9, my - ts * 1.8, mx, my);
      glow(ctx, mx, my, ts * 0.9, '#ff9e4a', 0.9);
      ctx.fillStyle = '#fff3c4';
      circle(ctx, mx, my, ts * 0.22); ctx.fill();
    }

    // 조준 표시
    if (ui && ui.aiming && ui.pointer) {
      const x = ui.pointer.x, y = ui.pointer.y, r = 1.7 * ts;
      circle(ctx, x, y, r);
      ctx.fillStyle = 'rgba(255,150,70,0.16)'; ctx.fill();
      ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]); ctx.lineDashOffset = -t * 30; ctx.stroke(); ctx.setLineDash([]);
      line(ctx, x - 8, y, x + 8, y); line(ctx, x, y - 8, x, y + 8);
    }

    this.drawEffects(ctx, dt);
    ctx.restore();

    // 화면 전체 효과
    if (g.freezeFx > 0) this.edgeTint('160,220,255', Math.min(0.5, g.freezeFx * 0.4));
    if (this.hurt > 0.01) { this.edgeTint('255,60,60', this.hurt * 0.55); this.hurt *= Math.pow(0.02, dt); }
    if (this.flash > 0.01) {
      ctx.fillStyle = 'rgba(255,255,255,' + this.flash.toFixed(3) + ')';
      ctx.fillRect(0, 0, this.w, this.h);
      this.flash *= Math.pow(0.001, dt);
    }
  };

  Renderer.prototype.markBuffed = function (bx, by, range, col, self) {
    const g = this.game, ctx = this.ctx, ts = this.ts;
    for (let i = 0; i < g.towers.length; i++) {
      const tw = g.towers[i];
      if (tw === self || tw.type === 'beacon') continue;
      if (Math.hypot(tw.x - bx, tw.y - by) > range + 0.01) continue;
      const x = this.sx(tw.x, tw.y), y = this.sy(tw.x, tw.y);
      roundRect(ctx, x - ts * 0.46, y - ts * 0.46, ts * 0.92, ts * 0.92, ts * 0.19);
      ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke();
    }
  };

  Renderer.prototype.edgeTint = function (rgb, a) {
    const ctx = this.ctx, w = this.w, h = this.h;
    const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.72);
    g.addColorStop(0, 'rgba(' + rgb + ',0)');
    g.addColorStop(1, 'rgba(' + rgb + ',' + a.toFixed(3) + ')');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  };

  Renderer.prototype.drawEffects = function (ctx, dt) {
    const ts = this.ts;
    let n = 0;

    // 고리
    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) continue;
      const k = 1 - r.life / r.max;
      ctx.globalAlpha = 1 - k;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.width * (1 - k * 0.6);
      circle(ctx, r.x, r.y, r.r0 + (r.r1 - r.r0) * (1 - (1 - k) * (1 - k)));
      ctx.stroke();
      this.rings[n++] = r;
    }
    this.rings.length = n;
    ctx.globalAlpha = 1;

    // 번개
    n = 0;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let i = 0; i < this.bolts.length; i++) {
      const b = this.bolts[i];
      b.life -= dt;
      if (b.life <= 0) continue;
      const a = b.life / b.max;
      for (let pass = 0; pass < 2; pass++) {
        ctx.strokeStyle = pass ? 'rgba(255,255,255,' + a.toFixed(3) + ')' : b.color;
        ctx.globalAlpha = pass ? 1 : a * 0.8;
        ctx.lineWidth = (pass ? 1.4 : 4.5) * (b.wide ? 1.7 : 1);
        ctx.beginPath();
        ctx.moveTo(b.pts[0][0], b.pts[0][1]);
        for (let k = 1; k < b.pts.length; k++) {
          const ax = b.pts[k - 1][0], ay = b.pts[k - 1][1], bx = b.pts[k][0], by = b.pts[k][1];
          const len = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / len, ny = (bx - ax) / len;
          const steps = Math.max(2, Math.round(len / (ts * 0.35)));
          for (let s = 1; s < steps; s++) {
            const f = s / steps, j = (Math.random() - 0.5) * ts * 0.28;
            ctx.lineTo(ax + (bx - ax) * f + nx * j, ay + (by - ay) * f + ny * j);
          }
          ctx.lineTo(bx, by);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      this.bolts[n++] = b;
    }
    this.bolts.length = n;

    // 저격 광선
    n = 0;
    for (let i = 0; i < this.beams.length; i++) {
      const b = this.beams[i];
      b.life -= dt;
      if (b.life <= 0) continue;
      const a = b.life / b.max;
      ctx.strokeStyle = 'rgba(255,243,196,' + (a * 0.9).toFixed(3) + ')';
      ctx.lineWidth = 1 + a * 4;
      line(ctx, b.x1, b.y1, b.x2, b.y2);
      ctx.strokeStyle = 'rgba(255,255,255,' + a.toFixed(3) + ')';
      ctx.lineWidth = 1;
      line(ctx, b.x1, b.y1, b.x2, b.y2);
      ctx.fillStyle = 'rgba(255,255,255,' + a.toFixed(3) + ')';
      star(ctx, b.x2, b.y2, ts * 0.3 * a, 4, 0.3); ctx.fill();
      this.beams[n++] = b;
    }
    this.beams.length = n;

    // 적이 탑에 뱉는 산성 침
    n = 0;
    for (let i = 0; i < this.spits.length; i++) {
      const sp = this.spits[i];
      sp.life -= dt;
      if (sp.life <= 0) { this.burst(sp.x2, sp.y2, 6, '#d8ea5a', 2.2, 0.35, 0.06, 4); continue; }
      const k = 1 - sp.life / sp.max;
      const px = sp.x1 + (sp.x2 - sp.x1) * k, py = sp.y1 + (sp.y2 - sp.y1) * k - Math.sin(k * Math.PI) * ts * 0.5;
      glow(ctx, px, py, ts * 0.22, '#d8ea5a', 0.7);
      ctx.fillStyle = '#f3fbb0';
      circle(ctx, px, py, ts * 0.075); ctx.fill();
      this.spits[n++] = sp;
    }
    this.spits.length = n;

    // 입자
    n = 0;
    for (let i = 0; i < this.parts.length; i++) {
      const p = this.parts[i];
      p.life -= dt;
      if (p.life <= 0) continue;
      p.vy += p.grav * dt;
      p.vx *= 1 - 2.2 * dt;
      p.vy *= 1 - 2.2 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const a = p.life / p.max;
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      circle(ctx, p.x, p.y, p.size * (0.4 + a * 0.6));
      ctx.fill();
      this.parts[n++] = p;
    }
    this.parts.length = n;
    ctx.globalAlpha = 1;

    // 떠오르는 글자
    n = 0;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < this.texts.length; i++) {
      const tx = this.texts[i];
      tx.life -= dt;
      if (tx.life <= 0) continue;
      const k = 1 - tx.life / tx.max;
      tx.y -= ts * 0.6 * dt;
      ctx.globalAlpha = k < 0.7 ? 1 : (1 - k) / 0.3;
      ctx.font = '400 ' + Math.max(10, tx.size * (k < 0.12 ? 0.7 + k * 2.5 : 1)).toFixed(1) + 'px ' + FONT;
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(10,14,30,0.85)';
      ctx.strokeText(tx.str, tx.x, tx.y);
      ctx.fillStyle = tx.color;
      ctx.fillText(tx.str, tx.x, tx.y);
      this.texts[n++] = tx;
    }
    this.texts.length = n;
    ctx.globalAlpha = 1;
  };

  TD.Renderer = Renderer;
})(globalThis.TD = globalThis.TD || {});

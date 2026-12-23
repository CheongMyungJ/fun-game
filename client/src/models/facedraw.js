// 얼굴 그림: 인상마다 다른 눈·코·입·눈썹의 치수(STYLE)와 그것을 캔버스에 그리는 붓질.
//   길이 단위는 머리 반지름(R), 위쪽이 +y, 캐릭터의 왼쪽이 +x. face.js 의 아틀라스가 부른다.
//   인상: A 맑은, B 갸름한, C 강한(플레이어가 고른다).  M 아저씨, E 어르신(마을 사람)
const PI = Math.PI, cl = (v, a, b) => (v < a ? a : v > b ? b : v), sm = (t) => { t = cl(t, 0, 1); return t * t * (3 - 2 * t); };
const cr = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
// 점들을 지나는 매끄러운 선
const thru = (p, n = 9) => { const out = []; for (let i = 0; i < p.length - 1; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)]; for (let k = 0; k < n; k++) out.push([cr(a[0], b[0], c[0], d[0], k / n), cr(a[1], b[1], c[1], d[1], k / n)]); } out.push(p[p.length - 1]); return out; };
const path = (g, pts) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); };

// 눈의 틀: 너비·높이를 1로 본 좌표. 안쪽(-0.5) → 바깥쪽(+0.5)
const LID = {
  round: { up: [[-0.5, -0.12], [-0.36, 0.24], [-0.1, 0.49], [0.2, 0.47], [0.41, 0.2], [0.5, -0.1]], lo: [[0.5, -0.1], [0.36, -0.38], [0.08, -0.5], [-0.24, -0.44], [-0.43, -0.28], [-0.5, -0.12]] },
  almond: { up: [[-0.52, -0.2], [-0.36, 0.2], [-0.1, 0.46], [0.18, 0.48], [0.4, 0.28], [0.52, 0.04]], lo: [[0.52, 0.04], [0.38, -0.28], [0.1, -0.47], [-0.2, -0.45], [-0.42, -0.32], [-0.52, -0.2]] },
  smile: { up: [[-0.5, -0.16], [-0.34, 0.2], [-0.08, 0.45], [0.2, 0.46], [0.41, 0.22], [0.51, -0.06]], lo: [[0.51, -0.06], [0.34, -0.2], [0.06, -0.26], [-0.22, -0.26], [-0.42, -0.24], [-0.5, -0.16]] },
  sharp: { up: [[-0.53, -0.3], [-0.34, 0.12], [-0.08, 0.38], [0.2, 0.46], [0.42, 0.36], [0.54, 0.18]], lo: [[0.54, 0.18], [0.4, -0.2], [0.12, -0.44], [-0.18, -0.46], [-0.42, -0.4], [-0.53, -0.3]] },
};
export const STYLE = {
  A: {
    f: { lid: 'round', eyeW: 0.425, eyeH: 0.385, eyeX: 0.37, eyeY: -0.25, tilt: 0.03, irx: 0.17, iry: 0.2, iy: -0.004, T: 0.056, wing: [0.07, 0.03], lashes: 1, crease: 0.42, creaseY: 0.05, browW: 0.032, browL: 0.42, browGap: 0.115, browAng: 0.0, browArch: 0.045, mouthY: -0.7, mouthW: 0.16, smile: 0.02, lip: '#ee8f86', lipA: 0.5, blush: 0.3, nose: 0.55, bag: 0.2 },
    m: { lid: 'round', eyeW: 0.415, eyeH: 0.3, eyeX: 0.368, eyeY: -0.235, tilt: 0.045, irx: 0.142, iry: 0.17, iy: 0, T: 0.056, wing: [0.04, -0.01], crease: 0.42, creaseY: 0.048, browW: 0.05, browL: 0.46, browGap: 0.085, browAng: 0.01, browArch: 0.03, mouthY: -0.705, mouthW: 0.21, smile: 0.018, lip: '#d98a7c', lipA: 0.2, blush: 0.12, nose: 0.75, bag: 0.1 },
  },
  B: {
    f: { lid: 'almond', eyeW: 0.43, eyeH: 0.29, eyeX: 0.36, eyeY: -0.22, tilt: 0.075, irx: 0.146, iry: 0.164, iy: 0.01, T: 0.054, wing: [0.1, 0.08], lashes: 1, crease: 0.55, creaseY: 0.05, browW: 0.036, browL: 0.47, browGap: 0.1, browAng: 0.012, browArch: 0.035, mouthY: -0.735, mouthW: 0.205, smile: 0.012, lip: '#d9606a', lipA: 1, blush: 0.16, nose: 0.9, bridge: 0.5, bag: 0.16, shadow: '#b4606c', shadowA: 0.24 },
    m: { lid: 'almond', eyeW: 0.425, eyeH: 0.225, eyeX: 0.358, eyeY: -0.215, tilt: 0.06, irx: 0.114, iry: 0.134, iy: 0.012, T: 0.05, wing: [0.055, 0.0], crease: 0.5, creaseY: 0.04, browW: 0.056, browL: 0.5, browGap: 0.062, browAng: 0.012, browArch: 0.018, mouthY: -0.735, mouthW: 0.25, smile: 0.012, lip: '#c9796f', lipA: 0.5, blush: 0.06, nose: 1.1, bridge: 0.9, bag: 0.14 },
  },
  C: {
    f: { lid: 'sharp', eyeW: 0.44, eyeH: 0.265, eyeX: 0.365, eyeY: -0.215, tilt: 0.09, irx: 0.12, iry: 0.144, iy: 0.004, T: 0.062, wing: [0.14, 0.13], lashes: 1, crease: 0.45, creaseY: 0.042, browW: 0.044, browL: 0.49, browGap: 0.075, browAng: 0.04, browArch: 0.028, mouthY: -0.735, mouthW: 0.22, smile: 0.004, lip: '#b8404c', lipA: 1.15, blush: 0.08, nose: 1, bridge: 0.7, shadow: '#7a2c40', shadowA: 0.42 },
    m: { lid: 'sharp', eyeW: 0.42, eyeH: 0.2, eyeX: 0.362, eyeY: -0.205, tilt: 0.08, irx: 0.1, iry: 0.12, iy: 0.01, T: 0.054, wing: [0.05, 0.02], crease: 0.4, creaseY: 0.034, browW: 0.078, browL: 0.52, browGap: 0.04, browAng: 0.042, browArch: 0.016, mouthY: -0.74, mouthW: 0.29, smile: -0.004, lip: '#a8685c', lipA: 0.45, blush: 0.03, nose: 1.4, bridge: 1.35, contour: 1 },
  },
  // 아저씨: 작고 순한 눈, 굵은 눈썹, 입가의 주름
  M: { m: { lid: 'almond', eyeW: 0.37, eyeH: 0.19, eyeX: 0.352, eyeY: -0.205, tilt: 0.01, irx: 0.1, iry: 0.118, iy: 0.008, T: 0.046, wing: [0.03, -0.01], crease: 0.35, creaseY: 0.034, browW: 0.082, browL: 0.48, browGap: 0.07, browAng: 0.0, browArch: 0.024, mouthY: -0.735, mouthW: 0.28, smile: 0.01, lip: '#b8766a', lipA: 0.35, blush: 0.07, nose: 1.4, bridge: 0.9, bag: 0.24, folds: 1 } },
  // 어르신: 웃는 눈과 주름
  E: { m: { lid: 'almond', eyeW: 0.36, eyeH: 0.2, eyeX: 0.35, eyeY: -0.2, tilt: -0.05, irx: 0.1, iry: 0.12, T: 0.044, alwaysClosed: true, happy: true, browW: 0.092, browL: 0.5, browGap: 0.11, browAng: -0.035, browArch: 0.045, mouthY: -0.725, mouthW: 0.24, smile: 0.02, lip: '#b8766a', lipA: 0.25, blush: 0.12, nose: 1.3, bridge: 0.6, folds: 1, wrinkle: 1 } },
};

export function drawFeatures(g, o, closed, H) {
  const { brush, glow, rgba, tone, mixHex, curve } = H;
  const lash = o.lash, line = o.line;
  // 얼굴 가장자리와 앞머리의 그늘
  if (o.blush) { for (const s of [-1, 1]) glow(g, s * (o.eyeX + 0.09), o.eyeY - o.eyeH * 0.5 - 0.13, 0.25, 0.13, '#ff7f78', o.blush); glow(g, 0, -0.44, 0.13, 0.08, '#ff8a80', o.blush * 0.7); }
  const f = g.createLinearGradient(0, 0.6, 0, 0.0); f.addColorStop(0, rgba(line, 0.42)); f.addColorStop(0.55, rgba(line, 0.2)); f.addColorStop(1, rgba(line, 0)); g.fillStyle = f; g.fillRect(-2, 0, 4, 2);
  for (const s of [-1, 1]) { const q = g.createLinearGradient(s * 0.6, 0, s * 0.96, 0); q.addColorStop(0, rgba(line, 0)); q.addColorStop(1, rgba(line, 0.32)); g.fillStyle = q; g.fillRect(s > 0 ? 0.6 : -1.2, -1.2, 0.6, 2.4); }
  // 광대 아래의 그늘(강한 인상)
  if (o.contour) for (const s of [-1, 1]) { g.save(); g.translate(s * 0.64, -0.62); g.rotate(s * 0.75); glow(g, 0, 0, 0.3, 0.1, line, 0.34 * o.contour); g.restore(); }
  const j = g.createLinearGradient(0, -0.92, 0, -1.12); j.addColorStop(0, rgba(line, 0)); j.addColorStop(1, rgba(line, 0.3)); g.fillStyle = j; g.fillRect(-1.2, -1.2, 2.4, 0.28);

  const L = LID[o.lid] || LID.round, w = o.eyeW, h = o.eyeH;
  for (const s of [-1, 1]) {
    const eye = s > 0 && o.eye2 ? o.eye2 : o.eye;
    g.save(); g.translate(s * o.eyeX, o.eyeY); g.scale(s, 1); g.rotate(o.tilt || 0);
    const S = (p) => p.map(([x, y]) => [x * w, y * h]), up = thru(S(L.up)), lo = thru(S(L.lo)), n = up.length - 1, T = o.T;
    // 눈두덩: 옅은 그늘과 눈화장
    glow(g, 0.04 * w, 0.42 * h, 0.6 * w, 0.34 * h + 0.05, line, 0.2);
    if (o.shadow) { glow(g, 0.26 * w, 0.4 * h, 0.44 * w, 0.24 * h + 0.06, o.shadow, o.shadowA); glow(g, 0.4 * w, -0.2 * h, 0.24 * w, 0.24 * h, o.shadow, o.shadowA * 0.6); }
    if (closed === true || closed === s) {
      const c = thru(S(o.happy ? [[-0.5, -0.24], [-0.26, 0.06], [0.04, 0.16], [0.32, 0.04], [0.52, -0.24]] : [[-0.5, -0.16], [-0.26, -0.32], [0.04, -0.38], [0.32, -0.28], [0.52, -0.06]]));
      g.fillStyle = lash; brush(g, c, (t) => T * (0.3 + 0.7 * sm(t * 1.5)) * (t > 0.93 ? (1 - t) / 0.07 : 1));
      if (o.lashes) for (const [t, l] of [[0.72, 0.06], [0.88, 0.075]]) { const p = c[Math.round(t * (c.length - 1))]; brush(g, [p, [p[0] + l * 0.75, p[1] - l * 0.5]], (q) => 0.024 * (1 - q)); }
      g.restore(); continue;
    }
    // 흰자: 위쪽에 눈꺼풀 그늘
    path(g, up.concat(lo.slice(1))); g.closePath(); g.fillStyle = '#fbf8f8'; g.fill();
    g.save(); path(g, up.concat(lo.slice(1))); g.closePath(); g.clip();
    glow(g, -0.5 * w, -0.16 * h, 0.09, 0.07, '#f0a8a0', 0.7);
    // 홍채
    const cx = (o.ix ?? 0.0) * w, cy = o.iy * 1, rx = o.irx, ry = o.iry, el = (x, y, a, b, r = 0) => { g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); };
    g.fillStyle = tone(eye, -0.34, 1.1); el(cx, cy, rx, ry); g.fill();
    g.save(); el(cx, cy, rx * 0.9, ry * 0.92); g.clip();
    const ig = g.createLinearGradient(0, cy + ry, 0, cy - ry);
    ig.addColorStop(0, tone(eye, -0.3)); ig.addColorStop(0.4, tone(eye, -0.12, 1.05)); ig.addColorStop(0.68, tone(eye, 0.05, 1.1)); ig.addColorStop(1, tone(eye, 0.26, 1.2));
    g.fillStyle = ig; g.fillRect(cx - rx, cy - ry, rx * 2, ry * 2);
    // 아래에 고인 빛: 초승달 모양
    g.fillStyle = rgba(tone(eye, 0.34, 1.25), 0.75); g.beginPath(); g.ellipse(cx, cy - ry * 0.12, rx * 0.8, ry * 0.76, 0, PI * 1.08, PI * 1.92); g.ellipse(cx, cy + ry * 0.02, rx * 0.74, ry * 0.6, 0, PI * 1.88, PI * 1.12, true); g.fill();
    g.strokeStyle = rgba(tone(eye, 0.36, 1.1), 0.28); g.lineWidth = 0.006;
    for (let i = 0; i < 15; i++) { const a = PI * 1.05 + (i / 14) * PI * 0.9; g.beginPath(); g.moveTo(cx + Math.cos(a) * rx * 0.46, cy + Math.sin(a) * ry * 0.5); g.lineTo(cx + Math.cos(a) * rx * 0.86, cy + Math.sin(a) * ry * 0.88); g.stroke(); }
    // 동공
    if (o.slit) { g.fillStyle = tone(eye, -0.5); g.beginPath(); g.moveTo(cx, cy + ry * 0.78); g.quadraticCurveTo(cx + rx * 0.3, cy, cx, cy - ry * 0.78); g.quadraticCurveTo(cx - rx * 0.3, cy, cx, cy + ry * 0.78); g.fill(); }
    else { g.fillStyle = tone(eye, -0.44); el(cx, cy + ry * 0.05, rx * 0.42, ry * 0.45); g.fill(); g.fillStyle = 'rgba(20,10,24,0.55)'; el(cx, cy + ry * 0.07, rx * 0.3, ry * 0.33); g.fill(); }
    g.restore();
    // 눈꺼풀이 드리운 그늘
    const lg = g.createLinearGradient(0, 0.5 * h, 0, 0.5 * h - 0.15); lg.addColorStop(0, 'rgba(52,30,62,0.6)'); lg.addColorStop(0.5, 'rgba(52,30,62,0.3)'); lg.addColorStop(1, 'rgba(52,30,62,0)'); g.fillStyle = lg; g.fillRect(-w, 0.5 * h - 0.15, 2 * w, 0.5);
    // 빛나는 점: 두 눈 모두 같은 쪽
    g.fillStyle = '#fff'; g.save(); g.translate(cx - s * rx * 0.34, cy + ry * 0.36); g.rotate(s * 0.35); el(0, 0, rx * 0.3, ry * 0.24); g.fill(); g.restore();
    g.globalAlpha = 0.92; el(cx + s * rx * 0.44, cy - ry * 0.36, rx * 0.15, ry * 0.12); g.fill(); g.globalAlpha = 0.6; el(cx + s * rx * 0.2, cy - ry * 0.6, rx * 0.08, ry * 0.06); g.fill(); g.globalAlpha = 1;
    g.restore();
    // 아래 눈꺼풀: 바깥 반쪽만 가늘게, 그 아래 애교살
    g.fillStyle = rgba(mixHex(lash, '#a0504a', 0.35), 0.75); brush(g, lo.slice(0, Math.round(lo.length * 0.62)), (t) => 0.017 * (1 - t) + 0.003);
    if (o.bag) { const b = lo.slice(6, -5).map(([x, y]) => [x, y - 0.045]); g.fillStyle = rgba(line, o.bag); brush(g, b, (t) => 0.014 * Math.sin(PI * t)); glow(g, -0.02 * w, -0.5 * h - 0.012, 0.3 * w, 0.026, '#ffffff', o.bag * 1.3); }
    // 위 속눈썹: 안쪽은 가늘고 바깥으로 두툼하다
    const O = up[n], W = o.wing || [0.03, 0], band = [], Tn = (t) => T * (0.3 + 0.85 * sm(t * 1.35)) * (t > 0.9 ? 1 - (t - 0.9) * 3.2 : 1);
    for (let i = 0; i <= n; i++) { const a = up[Math.max(0, i - 1)], b = up[Math.min(n, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; band.push([up[i][0] - (dy / l) * Tn(i / n), up[i][1] + (dx / l) * Tn(i / n)]); }
    const lgx = g.createLinearGradient(-0.5 * w, 0, 0.3 * w, 0); lgx.addColorStop(0, mixHex(lash, '#8a4038', 0.45)); lgx.addColorStop(0.5, lash); g.fillStyle = lgx;
    path(g, [...band, [O[0] + W[0] * 0.55, O[1] + W[1] * 0.62 + T * 0.16], [O[0] + W[0], O[1] + W[1]], [O[0] + W[0] * 0.4, O[1] + W[1] * 0.2 - 0.012], ...up.slice().reverse().map(([x, y]) => [x, y - 0.006])]); g.closePath(); g.fill();
    if (o.lashes) { g.fillStyle = lash; for (const [t, dx, dy, k] of [[0.62, 0.02, 0.07, 0.022], [0.76, 0.045, 0.075, 0.026], [0.88, 0.07, 0.066, 0.028]]) { const p = band[Math.round(t * n)]; brush(g, [[p[0] - dx * 0.3, p[1] - dy * 0.3], [p[0] + dx * 0.45, p[1] + dy * 0.6], [p[0] + dx, p[1] + dy]], (q) => k * (1 - q)); } g.fillStyle = rgba(lash, 0.8); for (const [t, d] of [[0.1, 0.05], [0.22, 0.042]]) { const p = lo[Math.round(t * (lo.length - 1))]; brush(g, [p, [p[0] + d * 0.5, p[1] - d * 0.7]], (q) => 0.015 * (1 - q)); } }
    // 쌍꺼풀
    if (o.crease) { g.fillStyle = rgba(mixHex(line, lash, 0.3), o.crease); const c = up.slice(Math.round(n * 0.12)).map(([x, y], i, a) => { const t = i / (a.length - 1); return [x * 1.02, y + T * 0.9 + o.creaseY * (0.55 + 0.45 * Math.sin(PI * Math.min(1, t * 0.9 + 0.1)))]; }); brush(g, c, (t) => 0.014 * Math.sin(PI * Math.min(1, t * 0.95 + 0.05))); }
    g.restore();
    // 눈썹: 결이 보이는 붓 획
    g.save(); g.translate(s * o.eyeX, o.eyeY + h * 0.5 + T + o.browGap); g.scale(s, 1);
    const bl = o.browL, a = o.browAng, k = o.browArch, c = thru([[-0.5 * bl, -a], [-0.2 * bl, -a * 0.35 + k * 0.6], [0.18 * bl, a * 0.6 + k], [0.54 * bl, a * 0.75 - k * 0.55]], 10), bw = o.browW;
    g.fillStyle = rgba(o.brow, 0.86); brush(g, c, (t) => bw * (t < 0.16 ? 0.5 + t * 3.1 : 1 - Math.pow((t - 0.16) / 0.84, 1.8) * 0.93));
    g.fillStyle = rgba(tone(o.brow, -0.06), 0.4); for (let i = 1; i < 9; i++) { const p = c[Math.round((i / 9) * (c.length - 1))], r = bw * (1 - i / 11); brush(g, [[p[0] - 0.02, p[1] - r * 0.5], [p[0] + 0.02, p[1] + r * 0.45]], (q) => 0.012 * Math.sin(PI * q)); }
    g.restore();
  }

  // 코: 한쪽 옆선, 코끝 아래 그늘, 콧날의 빛
  const ny = -0.485, nk = o.nose;
  if (o.bridge) { const q = g.createLinearGradient(0, o.eyeY + 0.2, 0, ny); q.addColorStop(0, rgba(line, 0.3 * o.bridge)); q.addColorStop(0.45, rgba(line, 0.08 * o.bridge)); q.addColorStop(1, rgba(line, 0.2 * o.bridge)); g.fillStyle = q; for (const s of [-1, 1]) { g.globalAlpha = s < 0 ? 1 : 0.45; g.beginPath(); g.moveTo(s * 0.11, o.eyeY + 0.2); g.quadraticCurveTo(s * 0.035, -0.28, s * 0.075, ny + 0.02); g.quadraticCurveTo(s * 0.02, -0.3, s * 0.045, o.eyeY + 0.16); g.fill(); } g.globalAlpha = 1; }
  glow(g, 0, ny - 0.045, 0.1 * nk, 0.034, line, 0.4);
  g.fillStyle = rgba(mixHex(line, '#7a2c30', 0.3), 0.62); brush(g, curve([[-0.042 * nk, ny - 0.012], [-0.016, ny - 0.036], [0.016, ny - 0.036], [0.042 * nk, ny - 0.012]], 10), (t) => 0.02 * Math.sin(PI * t) + 0.002);
  if (nk > 1.05) for (const s of [-1, 1]) { g.fillStyle = rgba(line, 0.4); brush(g, curve([[s * 0.085, ny + 0.045], [s * 0.115, ny + 0.02], [s * 0.11, ny - 0.01], [s * 0.08, ny - 0.02]], 8), (t) => 0.013 * Math.sin(PI * t)); }
  glow(g, 0.006, ny + 0.035, 0.024, 0.034, '#ffffff', 0.6); if (o.bridge) glow(g, 0.004, -0.27, 0.02, 0.12, '#ffffff', 0.3 * o.bridge);

  // 나이: 입가의 팔자 주름, 눈가와 이마의 주름
  if (o.folds) { g.fillStyle = rgba(line, 0.5); for (const s of [-1, 1]) brush(g, curve([[s * 0.15, -0.51], [s * 0.225, -0.56], [s * 0.245, -0.64], [s * 0.225, -0.73]], 10), (t) => 0.017 * Math.sin(PI * t)); }
  if (o.wrinkle) {
    g.fillStyle = rgba(line, 0.55); const w = (t) => 0.018 * Math.sin(PI * Math.min(1, t * 0.92 + 0.05));
    for (const s of [-1, 1]) { for (const [a, b] of [[-0.15, -0.08], [-0.2, -0.2], [-0.25, -0.31]]) brush(g, curve([[s * 0.56, a], [s * 0.61, a], [s * 0.65, b], [s * 0.69, b]], 6), w); brush(g, curve([[s * 0.19, -0.37], [s * 0.3, -0.41], [s * 0.4, -0.41], [s * 0.49, -0.35]], 10), (t) => w(t) * 0.7); }
    for (const [y, l] of [[0.24, 0.27], [0.34, 0.22]]) brush(g, curve([[-l, y], [-l * 0.3, y + 0.025], [l * 0.3, y - 0.01], [l, y + 0.015]], 12), (t) => w(t) * 0.8);
  }
  if (o.beard) H.drawBeard(g, o);
  // 눈물: 고인 방울(1) 또는 볼을 타고 흐르는 줄기(2)
  if (o.tears) for (const s of [-1, 1]) {
    const x = s * (o.eyeX + 0.07), y0 = o.eyeY - o.eyeH * 0.42, len = o.tears > 1 ? 0.42 : 0.15;
    const q = g.createLinearGradient(0, y0, 0, y0 - len); q.addColorStop(0, 'rgba(150,214,255,0.5)'); q.addColorStop(1, 'rgba(120,196,255,0.95)');
    g.fillStyle = q; g.beginPath(); g.moveTo(x - 0.018, y0); g.quadraticCurveTo(x - 0.05, y0 - len * 0.7, x - 0.044, y0 - len); g.arc(x, y0 - len, 0.044, PI, 0, false); g.quadraticCurveTo(x + 0.05, y0 - len * 0.7, x + 0.018, y0); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x - 0.014, y0 - len + 0.012, 0.011, 0.016, 0, 0, 7); g.fill();
  }
  // 입
  const y = o.mouthY, mw = o.mouthW, sl = o.smile, A = o.lipA, k = o.lipK ?? 1;
  if (o.mouth) { drawMouth(g, o, y, mw, sl, { glow, rgba, brush, line }); return; }
  if (A > 0.3) {
    g.fillStyle = rgba(o.lip, 0.78 * Math.min(1, A)); g.beginPath(); g.moveTo(-mw * 0.47, y + sl * 0.9); g.quadraticCurveTo(-mw * 0.2, y + 0.036 * k, -mw * 0.07, y + 0.034 * k); g.quadraticCurveTo(0, y + 0.02 * k, mw * 0.07, y + 0.034 * k); g.quadraticCurveTo(mw * 0.2, y + 0.036 * k, mw * 0.47, y + sl * 0.9); g.quadraticCurveTo(0, y - 0.02, -mw * 0.47, y + sl * 0.9); g.fill();
    const q = g.createLinearGradient(0, y, 0, y - 0.07 * k); q.addColorStop(0, rgba(o.lip, 0.85 * Math.min(1, A))); q.addColorStop(1, rgba(tone(o.lip, 0.1), 0.5 * Math.min(1, A))); g.fillStyle = q;
    g.beginPath(); g.moveTo(-mw * 0.42, y + sl * 0.7); g.quadraticCurveTo(-mw * 0.18, y - 0.072 * k, 0, y - 0.072 * k); g.quadraticCurveTo(mw * 0.18, y - 0.072 * k, mw * 0.42, y + sl * 0.7); g.quadraticCurveTo(0, y - 0.02, -mw * 0.42, y + sl * 0.7); g.fill();
    glow(g, -mw * 0.06, y - 0.034 * k, mw * 0.17, 0.012, '#ffffff', 0.6 * Math.min(1, A));
  } else { g.fillStyle = rgba(o.lip, A * 1.6); g.beginPath(); g.ellipse(0, y - 0.03, mw * 0.26, 0.022, 0, 0, 7); g.fill(); }
  const ml = thru([[-mw / 2, y + sl], [-mw * 0.24, y - sl * 0.2 - 0.004], [0, y - 0.01], [mw * 0.24, y - sl * 0.2 - 0.004], [mw / 2, y + sl]], 8);
  g.fillStyle = o.mouthCol || '#7e3436'; brush(g, ml, (t) => 0.0175 * (0.34 + 0.66 * Math.pow(Math.sin(PI * t), 0.5)));
  for (const s of [-1, 1]) glow(g, s * mw * 0.53, y + sl, 0.022, 0.018, line, 0.45);
  glow(g, 0, y - 0.105 * k, mw * 0.34, 0.02, line, 0.4);
}

// 표정의 입: D 활짝 웃는 입, o 놀란 입, wave 울먹이는 입, tight 꾹 다문 입, sip 조는 입
function drawMouth(g, o, y, mw, sl, { glow, rgba, brush, line }) {
  const ink = o.mouthCol || '#7e3436', W = mw * (o.mouthK || 1);
  if (o.mouth === 'D') {
    const d = o.mouthD || 0.15, top = () => { g.moveTo(-W / 2, y + sl); g.quadraticCurveTo(0, y - 0.012, W / 2, y + sl); };
    g.fillStyle = '#7a2430'; g.beginPath(); top(); g.bezierCurveTo(W * 0.42, y - d * 0.9, W * 0.2, y - d, 0, y - d); g.bezierCurveTo(-W * 0.2, y - d, -W * 0.42, y - d * 0.9, -W / 2, y + sl); g.fill();
    g.save(); g.clip();
    g.fillStyle = '#ee7f7c'; g.beginPath(); g.ellipse(0, y - d * 1.02, W * 0.27, d * 0.5, 0, 0, 7); g.fill();
    g.fillStyle = '#fffaf6'; g.beginPath(); top(); g.quadraticCurveTo(0, y - d * 0.36, -W / 2, y + sl); g.fill();
    g.restore();
    const e = []; for (let i = 0; i <= 14; i++) { const t = i / 14, x = -W / 2 + W * t; e.push([x, (1 - t) * (1 - t) * (y + sl) + 2 * t * (1 - t) * (y - 0.012) + t * t * (y + sl)]); }
    g.fillStyle = ink; brush(g, e, (t) => 0.018 * (0.4 + 0.6 * Math.sin(PI * t)));
    for (const s of [-1, 1]) glow(g, s * W * 0.54, y + sl, 0.03, 0.022, line, 0.5);
  } else if (o.mouth === 'o') {
    g.fillStyle = '#7a2430'; g.beginPath(); g.ellipse(0, y - 0.03, W * 0.2, W * 0.26, 0, 0, 7); g.fill();
    g.fillStyle = '#d9666a'; g.beginPath(); g.ellipse(0, y - 0.03 - W * 0.13, W * 0.13, W * 0.09, 0, 0, 7); g.fill();
    g.strokeStyle = ink; g.lineWidth = 0.014; g.beginPath(); g.ellipse(0, y - 0.03, W * 0.2, W * 0.26, 0, 0, 7); g.stroke();
  } else if (o.mouth === 'wave') {
    g.fillStyle = ink; const p = []; for (let i = 0; i <= 20; i++) { const t = i / 20; p.push([(t - 0.5) * W, y - 0.012 * Math.cos(t * PI * 4) - Math.pow(Math.abs(t - 0.5) * 2, 2) * 0.045]); }
    brush(g, p, (t) => 0.02 * (0.35 + 0.65 * Math.sin(PI * t))); glow(g, 0, y - 0.075, W * 0.36, 0.022, line, 0.5);
  } else if (o.mouth === 'tight') {
    const p = [[-W / 2, y - 0.03], [-W * 0.2, y + 0.012], [W * 0.2, y + 0.012], [W / 2, y - 0.03]];
    g.fillStyle = ink; brush(g, thru(p, 8), (t) => 0.023 * (0.4 + 0.6 * Math.sin(PI * t))); for (const s of [-1, 1]) glow(g, s * W * 0.55, y - 0.035, 0.03, 0.02, line, 0.5);
  } else {
    g.fillStyle = '#7a2430'; g.beginPath(); g.ellipse(0, y - 0.018, W * 0.11, W * 0.085, 0, 0, 7); g.fill();
  }
}

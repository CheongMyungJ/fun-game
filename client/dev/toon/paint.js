// 그림체마다 새로 그리는 얼굴 그림: 살빛·홍조·코·입, 눈동자, 눈매, 속눈썹, 눈썹, 머리카락 결
import * as THREE from 'three';
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const tex = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; };
const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }, mix = (a, b, t) => { const p = rgb(a), q = rgb(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join(''); }, al = (h, a) => { const [r, g, b] = rgb(h); return `rgba(${r},${g},${b},${a})`; };
const soft = (g, x, y, rx, ry, c, a, k = 0) => { g.save(); g.translate(x, y); g.scale(rx, ry); const r = g.createRadialGradient(0, 0, k, 0, 0, 1); r.addColorStop(0, al(c, a)); r.addColorStop(0.55, al(c, a * 0.45)); r.addColorStop(1, al(c, 0)); g.fillStyle = r; g.fillRect(-1, -1, 2, 2); g.restore(); };
// 위아래 두 굽은 선 사이를 채운다. top/bot: 점들
const curve = (g, P) => { g.moveTo(...P[0]); for (let i = 1; i < P.length - 1; i++) { const m = [(P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2]; g.quadraticCurveTo(...P[i], ...(i === P.length - 2 ? P[i + 1] : m)); } };
const band = (g, top, bot) => { g.beginPath(); curve(g, top); const b = bot.slice().reverse(); g.lineTo(...b[0]); for (let i = 1; i < b.length - 1; i++) { const m = [(b[i][0] + b[i + 1][0]) / 2, (b[i][1] + b[i + 1][1]) / 2]; g.quadraticCurveTo(...b[i], ...(i === b.length - 2 ? b[i + 1] : m)); } g.closePath(); g.fill(); };
const both = (g, W, f) => { f(g); g.save(); g.translate(W, 0); g.scale(-1, 1); f(g); g.restore(); };
const lum = (img) => { const [c, g] = cv(img.width, img.height); g.drawImage(img, 0, 0); return [c, g, g.getImageData(0, 0, c.width, c.height)]; };
// 살결: 바탕 자료의 귀·머리 밑 그늘만 빛깔을 바꿔 쓰고, 눈·코·입 둘레는 새로 그린다
function skin(S, sex, img, o) {
  const N = 1024, F = S.face[sex] || S.face, base = o.skin || S.skin[sex], line = F.lineC || mix(base, '#7a2f22', 0.75), [c, g] = cv(N, N); const [, , D] = lum(img); const k = N / D.width;
  const src = D.data, ref = [0, 0, 0]; { const p = (Math.round(D.height * 0.42) * D.width + Math.round(D.width * 0.5)) * 4; for (let j = 0; j < 3; j++) ref[j] = src[p + j]; } const B = rgb(base), out = g.createImageData(D.width, D.height); const keep = F.shadeKeep ?? 0.6;
  for (let i = 0; i < src.length; i += 4) { for (let j = 0; j < 3; j++) out.data[i + j] = Math.min(255, B[j] * (1 + (Math.min(1.06, src[i + j] / ref[j]) - 1) * keep)); out.data[i + 3] = 255; }
  const [t, tg] = cv(D.width, D.height); tg.putImageData(out, 0, 0); g.drawImage(t, 0, 0, N, N);
  // 본디 눈가·코·입 그림 지우기
  const m = sex === 'f' ? { ey: 0.557, my: 0.756 } : { ey: 0.533, my: 0.757 }, ex = sex === 'f' ? [0.348, 0.652] : [0.345, 0.655]; g.fillStyle = base; g.filter = 'blur(14px)'; g.beginPath(); g.ellipse(N * 0.5, N * 0.62, N * 0.27, N * 0.24, 0, 0, 7); g.fill(); g.filter = 'none';
  // 콧날과 눈두덩의 그늘
  const sh = F.shadow || mix(base, '#d8765f', 0.5); if (F.socket) for (const x of ex) soft(g, x * N, (m.ey - 0.045) * N, 0.085 * N, 0.05 * N, sh, F.socket);
  if (F.bridge) { for (const s of [-1, 1]) soft(g, (0.5 + s * 0.048) * N, (m.ey + 0.005) * N, 0.03 * N, 0.075 * N, sh, F.bridge); } if (F.lit) { soft(g, 0.5 * N, (m.ey + 0.05) * N, 0.016 * N, 0.075 * N, '#ffffff', F.lit); }
  if (F.lidLine) { g.strokeStyle = al(line, F.lidLine); g.lineCap = 'round'; for (const [x, s] of [[ex[0], -1], [ex[1], 1]]) { const w = 0.064 * N * (F.lidW || 1), y = (m.ey - (F.lidY ?? 0.052)) * N; g.lineWidth = F.lidT ?? 3; g.beginPath(); g.moveTo(x * N + s * w, y + 0.016 * N); g.quadraticCurveTo(x * N + s * w * 0.2, y - 0.014 * N, x * N - s * w * 0.85, y + 0.01 * N); g.stroke(); } }
  // 눈 밑 살짝 붉은 기, 볼
  if (F.under) for (const x of ex) soft(g, x * N, (m.ey + 0.05) * N, 0.07 * N, 0.03 * N, F.blushC || '#ff8f86', F.under);
  const bl = F.blushC || '#ff8a80'; if (F.blush) for (const s of [-1, 1]) soft(g, (0.5 + s * (F.blushX ?? 0.2)) * N, (m.ey + (F.blushY ?? 0.105)) * N, (F.blushR ?? 0.095) * N, (F.blushR ?? 0.095) * 0.62 * N, bl, F.blush);
  if (F.blushDisc) for (const s of [-1, 1]) { g.fillStyle = al(bl, F.blushDisc); g.filter = 'blur(5px)'; g.beginPath(); g.ellipse((0.5 + s * (F.blushX ?? 0.2)) * N, (m.ey + (F.blushY ?? 0.105)) * N, (F.blushR ?? 0.06) * N, (F.blushR ?? 0.06) * 0.7 * N, 0, 0, 7); g.fill(); g.filter = 'none'; }
  if (F.blushLine) { g.strokeStyle = al(bl, F.blushLine); g.lineWidth = 4; g.lineCap = 'round'; for (const s of [-1, 1]) for (let i = -1; i < 2; i++) { const x = (0.5 + s * (F.blushX ?? 0.19) + i * 0.02) * N, y = (m.ey + (F.blushY ?? 0.1)) * N; g.beginPath(); g.moveTo(x + 9, y - 12); g.lineTo(x - 7, y + 12); g.stroke(); } }
  // 코
  const nx = 0.5 * N, ny = 0.665 * N + (F.noseY || 0) * N; g.lineCap = 'round'; const nl = F.noseLine || 'dot';
  if (nl === 'dot') { g.fillStyle = al(line, F.noseA ?? 0.75); g.beginPath(); g.ellipse(nx + 2, ny, 4.5, 6, 0.3, 0, 7); g.fill(); soft(g, nx + 9, ny + 6, 20, 15, sh, 0.55); }
  if (nl === 'side') { g.fillStyle = al(sh, F.noseA ?? 0.75); g.beginPath(); g.moveTo(nx + 3, ny - 40); g.quadraticCurveTo(nx + 8, ny - 12, nx + 20, ny + 7); g.quadraticCurveTo(nx + 8, ny + 15, nx - 3, ny + 9); g.quadraticCurveTo(nx + 5, ny - 6, nx + 3, ny - 40); g.fill(); g.strokeStyle = al(line, 0.8); g.lineWidth = 4; g.beginPath(); g.moveTo(nx - 4, ny + 9); g.quadraticCurveTo(nx + 5, ny + 14, nx + 14, ny + 8); g.stroke(); }
  if (nl === 'ink') { g.strokeStyle = al(line, F.noseA ?? 0.9); g.lineWidth = F.noseT ?? 5; g.beginPath(); g.moveTo(nx + 7, ny - 46); g.quadraticCurveTo(nx + 10, ny - 14, nx + 19, ny + 3); g.quadraticCurveTo(nx + 9, ny + 13, nx - 3, ny + 8); g.stroke(); }
  if (nl === 'round') { soft(g, nx, ny, 34, 24, sh, 0.7); g.strokeStyle = al(line, 0.45); g.lineWidth = 5; g.beginPath(); g.arc(nx, ny - 6, 15, 0.7, 2.44); g.stroke(); soft(g, nx - 2, ny - 14, 12, 10, '#ffffff', 0.7); }
  // 입
  const mw = (F.mouthW ?? 0.075) * N, my = m.my * N, up = (F.smile ?? 0.4) * 10; g.strokeStyle = al(F.mouthC || line, F.mouthA ?? 0.9); g.lineWidth = F.mouthT ?? 5;
  if (F.lip) { g.fillStyle = al(F.lipC || '#d9626a', F.lip); g.filter = 'blur(2.5px)'; g.beginPath(); g.moveTo(nx - mw * 0.86, my - up * 0.4); g.quadraticCurveTo(nx - mw * 0.35, my - 15, nx, my - 10); g.quadraticCurveTo(nx + mw * 0.35, my - 15, nx + mw * 0.86, my - up * 0.4); g.quadraticCurveTo(nx, my + 27, nx - mw * 0.86, my - up * 0.4); g.fill(); g.filter = 'none'; soft(g, nx - 2, my + 9, mw * 0.32, 5, '#ffffff', 0.55); }
  g.beginPath(); g.moveTo(nx - mw, my - up); g.quadraticCurveTo(nx - mw * 0.45, my + up * 0.35, nx, my); g.quadraticCurveTo(nx + mw * 0.45, my + up * 0.35, nx + mw, my - up); g.stroke();
  if (F.chinShade) { g.strokeStyle = al(sh, F.chinShade); g.lineWidth = 5; g.beginPath(); g.moveTo(nx - 16, my + 34); g.quadraticCurveTo(nx, my + 40, nx + 16, my + 34); g.stroke(); }
  if (F.scar || o.mark) { g.fillStyle = '#d8372f'; g.beginPath(); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i / 5) * Math.PI * 2; g.moveTo(nx, N * 0.4); g.ellipse(nx + Math.cos(a) * 11, N * 0.4 + Math.sin(a) * 11, 8, 8, 0, 0, 7); } g.fill(); g.fillStyle = '#ffd877'; g.beginPath(); g.arc(nx, N * 0.4, 4, 0, 7); g.fill(); }
  return tex(c);
}
// 눈동자. 자료의 원반 한가운데(0.25, 0.49), 반지름은 가로 0.15·세로 0.32
function iris(S, sex, o) {
  const F = S.face[sex] || S.face, I = { rx: 0.3, ry: 0.36, ...S.iris, ...(S.iris[sex] || {}) }, c0 = o.eye || I.c, [c, g] = cv(1024, 512), [h, hg] = cv(1024, 512); const deep = mix(c0, '#0a0614', 0.72), mid = c0, glow = I.glow || mix(c0, '#ffffff', 0.55);
  for (const [cx, sd] of [[256, -1], [768, 1]]) {
    const x = cx - sd * (I.in ?? 0), y = 250, rx = 154 * I.rx * 2, ry = 164 * I.ry * 2; g.save(); g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.clip();
    if (I.style === 'flat') { g.fillStyle = I.dark || deep; g.fillRect(x - rx, y - ry, rx * 2, ry * 2); g.fillStyle = mid; g.beginPath(); g.ellipse(x, y + ry * 0.42, rx * 0.74, ry * 0.5, 0, 0, 7); g.fill(); g.fillStyle = I.dark || deep; g.beginPath(); g.ellipse(x, y - ry * 0.02, rx * 0.42, ry * 0.46, 0, 0, 7); g.fill(); }
    else if (I.style === 'bead') { const q = g.createRadialGradient(x, y + ry * 0.3, 0, x, y, ry); q.addColorStop(0, mix(mid, '#ffffff', 0.25)); q.addColorStop(0.55, mid); q.addColorStop(1, deep); g.fillStyle = q; g.fillRect(x - rx, y - ry, rx * 2, ry * 2); g.fillStyle = mix(deep, '#000000', 0.5); g.beginPath(); g.ellipse(x, y, rx * 0.5, ry * 0.52, 0, 0, 7); g.fill(); }
    else if (I.style === 'ink') { g.fillStyle = I.dark || deep; g.fillRect(x - rx, y - ry, rx * 2, ry * 2); g.fillStyle = al(mid, 0.85); g.beginPath(); g.ellipse(x, y + ry * 0.36, rx * 0.68, ry * 0.42, 0, 0, 7); g.fill(); g.fillStyle = '#0d0a10'; g.beginPath(); g.ellipse(x, y, rx * 0.36, ry * 0.4, 0, 0, 7); g.fill(); }
    else { // 맑은 눈동자: 위는 짙고 아래는 환하다
      const q = g.createLinearGradient(0, y - ry, 0, y + ry); q.addColorStop(0, deep); q.addColorStop(0.38, mix(mid, deep, 0.45)); q.addColorStop(0.72, mid); q.addColorStop(1, glow); g.fillStyle = q; g.fillRect(x - rx, y - ry, rx * 2, ry * 2);
      g.globalAlpha = 0.35; for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; g.strokeStyle = i % 2 ? glow : deep; g.lineWidth = 2.4; g.beginPath(); g.moveTo(x + Math.cos(a) * rx * 0.42, y + Math.sin(a) * ry * 0.42); g.lineTo(x + Math.cos(a) * rx * 0.88, y + Math.sin(a) * ry * 0.88); g.stroke(); } g.globalAlpha = 1;
      soft(g, x, y + ry * 0.62, rx * 0.72, ry * 0.42, glow, 0.95); g.fillStyle = mix(deep, '#000000', 0.45); g.beginPath(); g.ellipse(x, y + ry * 0.02, rx * 0.38, ry * 0.42, 0, 0, 7); g.fill(); g.strokeStyle = al(glow, 0.5); g.lineWidth = 3; g.beginPath(); g.ellipse(x, y + ry * 0.02, rx * 0.44, ry * 0.48, 0, 0.5, 2.6); g.stroke(); const s = g.createLinearGradient(0, y - ry, 0, y - ry * 0.1); s.addColorStop(0, al('#0a0614', 0.75)); s.addColorStop(1, al('#0a0614', 0)); g.fillStyle = s; g.fillRect(x - rx, y - ry, rx * 2, ry); }
    g.restore(); g.strokeStyle = I.ringC || mix(deep, '#000000', 0.45); g.lineWidth = I.ring ?? 8; g.beginPath(); g.ellipse(x, y, rx - 2, ry - 2, 0, 0, 7); g.stroke();
    // 눈빛
    hg.fillStyle = '#ffffff'; const H = I.hi || [[-0.36, -0.42, 0.27, 0.23], [0.34, 0.44, 0.12, 0.1]]; for (const [hx, hy, hw, hh, ha] of H) { hg.globalAlpha = ha ?? 1; hg.beginPath(); hg.ellipse(x + hx * rx, y + hy * ry, hw * rx, hh * ry, -0.3, 0, 7); hg.fill(); } hg.globalAlpha = 1;
  }
  return [tex(c), tex(h)];
}
function white(S, sex) { const F = S.face[sex] || S.face, w = S.eyeWhite || ['#c9c0d8', '#ffffff'], [c, g] = cv(1024, 512), q = g.createLinearGradient(0, 40, 0, 470); q.addColorStop(0, w[0]); q.addColorStop(w[2] ?? 0.42, w[0]); q.addColorStop(w[3] ?? 0.5, w[1]); q.addColorStop(1, w[1]); g.fillStyle = q; g.fillRect(0, 0, 1024, 512); return tex(c); }
// 눈매. 위 띠의 아래 끝(y 0.45)이 눈꺼풀 가장자리, 아래 띠는 y 0.5 부터
function lids(S, sex) {
  const L = { ...S.lid, ...(S.lid[sex] || {}) }, [c, g] = cv(1024, 256), T = L.t ?? 26, col = L.c || '#1a1118', e = 120, [a, b] = [L.a ?? 92, L.b ?? 500]; g.fillStyle = col;
  both(g, 1024, () => { const n = 14, top = [], bot = []; for (let i = 0; i <= n; i++) { const u = i / n, x = a + (b - a) * u, th = T * Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + 0.88 * (1 - u) ** (L.k ?? 0.8))), 0.6) * (0.35 + 0.65 * (1 - u) ** 0.5) + 3; top.push([x, e - th]); bot.push([x, e + 2]); } band(g, top, bot);
    if (L.wing) { g.beginPath(); g.moveTo(a + 60, e - T * 0.9); g.quadraticCurveTo(a + 6, e - T * 0.95 - L.wing * 0.4, a - 34, e - T * 0.6 - L.wing); g.quadraticCurveTo(a - 4, e - T * 0.2, a + 40, e + 2); g.fill(); }
    if (L.soft) { g.save(); g.globalAlpha = L.soft; g.filter = 'blur(6px)'; g.fillStyle = L.softC || col; band(g, top.map(([x, y]) => [x, y - 14]), bot); g.restore(); }
    // 아랫눈매
    if (L.low) { g.save(); g.globalAlpha = L.lowA ?? 0.8; g.fillStyle = L.lowC || col; const m = 9, p = [], q = []; for (let i = 0; i <= m; i++) { const u = i / m, x = 140 + (L.lowTo ?? 170) * u, th = L.low * (1 - u) ** 0.8 + 0.5; p.push([x, 126]); q.push([x, 128 + th]); } band(g, p, q); g.restore(); } });
  return tex(c);
}
function lash(S, sex) {
  const L = { ...S.lid, ...(S.lid[sex] || {}) }, [c, g] = cv(1024, 256); if (L.lash) both(g, 1024, () => { g.fillStyle = L.c || '#1a1118'; const N = L.lash; for (let i = 0; i < N; i++) { const u = i / (N - 1), x = 120 + u * (L.lashTo ?? 120), h = (L.lashH ?? 62) * (1 - u * 0.55); g.beginPath(); g.moveTo(x - 9, 118); g.quadraticCurveTo(x - 12, 118 - h * 0.6, x - 22 + u * 14, 118 - h); g.quadraticCurveTo(x + 2, 118 - h * 0.5, x + 11, 118); g.fill(); } }); return tex(c);
}
function brow(S, sex, o) {
  const B = { ...S.brow, ...(S.brow[sex] || {}) }, [c, g] = cv(1024, 256), y = 142; g.fillStyle = B.c || mix(o.hairC || '#2a2228', '#000000', 0.1); both(g, 1024, () => {
    const n = 12, top = [], bot = [], T = B.t ?? 20; for (let i = 0; i <= n; i++) { const u = i / n, x = (B.x0 ?? 84) + ((B.x1 ?? 452) - (B.x0 ?? 84)) * u, arch = -Math.sin(Math.PI * Math.min(1, 0.25 + u * 0.85)) * (B.arch ?? 22) + (u - 0.5) * (B.slant ?? 0), w = T * (B.taper === 'in' ? Math.min(1, 0.28 + u * 1.0) : Math.sin(Math.PI * (0.08 + 0.84 * u)) ** 0.5) * (u > 0.96 ? 0.75 : 1); top.push([x, y + arch - w * 0.5]); bot.push([x, y + arch + w * 0.5]); }
    band(g, top, bot); if (B.brush) { g.globalCompositeOperation = 'destination-out'; g.lineWidth = 2; for (let i = 0; i < 16; i++) { const x = 90 + ((i * 97) % 340), yy = y - 30 + ((i * 53) % 50); g.globalAlpha = 0.5; g.beginPath(); g.moveTo(x, yy); g.lineTo(x + 60, yy - 8); g.stroke(); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; } });
  return tex(c);
}
function mouth(S, img) { const [c, g] = cv(img.width, img.height); g.drawImage(img, 0, 0); return tex(c); }
// 머리카락: 본디 그림의 밝기를 고르게 눌러 결만 남기고, 뿌리에서 끝으로 물을 들인다
const HC = new Map();
function hairMap(S, sex, o, img) {
  const H = { ...S.hairTex, ...(S.hairTex?.[sex] || {}) }, key = [S.id, sex, o.hairC, img.src || img.width, img.height].join(); const w = Math.min(1024, img.width), h = Math.round(w * img.height / img.width), [c, g] = cv(w, h); g.drawImage(img, 0, 0, w, h); const D = g.getImageData(0, 0, w, h), d = D.data; let s = 0, n = 0, s2 = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) { const l = d[i] * 0.3 + d[i + 1] * 0.55 + d[i + 2] * 0.15; s += l; s2 += l * l; n++; } const av = s / n, sd = Math.sqrt(Math.max(1, s2 / n - av * av));
  const base = rgb(o.hairC || H.c), dark = rgb(H.dark || mix(o.hairC || H.c, '#0a0818', 0.55)), light = rgb(H.light || mix(o.hairC || H.c, '#ffffff', 0.25)), q = H.steps || 0;
  for (let i = 0; i < d.length; i += 4) { let t = ((d[i] * 0.3 + d[i + 1] * 0.55 + d[i + 2] * 0.15 - av) / sd) * (H.k ?? 0.3); t = Math.max(-1, Math.min(1, t)); if (q) t = Math.round(t * q) / q; for (let j = 0; j < 3; j++) d[i + j] = t < 0 ? base[j] + (dark[j] - base[j]) * -t : base[j] + (light[j] - base[j]) * t; }
  g.putImageData(D, 0, 0); return tex(c);
}
function tint(img, c0) { const [c, g] = cv(img.width, img.height); g.drawImage(img, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = c0; g.fillRect(0, 0, c.width, c.height); return tex(c); }
export function paint(S, sex, src, o) { const [ir, hi] = iris(S, sex, o); return { skin: skin(S, sex, src.skin, o), iris: ir, hi, white: white(S, sex), line: lids(S, sex), lash: lash(S, sex), brow: brow(S, sex, o), mouth: mouth(S, src.mouth), tint, hairMap: (img) => hairMap(S, sex, o, img) }; }

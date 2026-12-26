// 모루 화면의 그림. 좌표는 화면 가운데 아래를 (0, 0)으로 하고 높이를 390 으로 본 값이다(위쪽이 음수)
const INK = '#15101c', TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
export const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - (1 - t) ** 3);
const rgb = (h) => (h[0] === '#' ? [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) : h.match(/[\d.]+/g).slice(0, 3).map(Number));
export const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return `rgb(${x.map((v, i) => Math.round(lerp(v, y[i], t))).join(',')})`; };
export const rgba = (h, a) => `rgba(${rgb(h).join(',')},${a})`;
const wob = (t, k) => Math.sin(t * 6.1 + k * 2.3) * 0.5 + Math.sin(t * 9.7 + k * 5.1) * 0.32 + Math.sin(t * 15.3 + k) * 0.18;

// 불의 빛깔: 정성이 쌓일수록 붉은 잉걸 → 주홍 → 노랑 → 자줏빛 → 푸른 불. [겉, 속, 심, 어두운 겉]
export const FLAMES = [['#e8562e', '#ff9a3c', '#ffe08a', '#5a1a1c'], ['#f0642a', '#ffb03c', '#fff0a0', '#6a2014'], ['#ff8a1e', '#ffd23c', '#fffbd0', '#7a3408'], ['#d84ae0', '#ff8ae0', '#ffe8ff', '#4a1460'], ['#2a7aff', '#6ad8ff', '#f0ffff', '#12266a']];

// ------------------------------------------------------------ 움직이지 않는 방
function poly(c, pts, fill, w = 3, ink = INK) { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (w) { c.lineWidth = w; c.strokeStyle = ink; c.lineJoin = 'round'; c.stroke(); } }
export function paintRoom(c, x0, x1) {
  const g = c.createLinearGradient(0, -390, 0, 0); g.addColorStop(0, '#171428'); g.addColorStop(0.62, '#2a1f38'); g.addColorStop(1, '#17111f'); c.fillStyle = g; c.fillRect(x0, -400, x1 - x0, 410);
  // 벽의 돌
  const rnd = ((s) => () => (s = (s * 16807) % 2147483647) / 2147483647)(77);
  for (let r = 0; r < 9; r++) for (let x = Math.floor(x0 / 74) * 74 - (r % 2) * 37; x < x1; x += 74) {
    const y = -390 + r * 36, k = rnd(); if (k < 0.3) continue; c.fillStyle = `rgba(${k > 0.7 ? '120,104,150' : '10,8,18'},${0.05 + k * 0.05})`; c.beginPath(); c.roundRect(x + 3, y + 3, 68, 30, 7); c.fill();
  }
  // 바닥
  const f = c.createLinearGradient(0, -84, 0, 0); f.addColorStop(0, '#3a2a3e'); f.addColorStop(1, '#1b1424'); c.fillStyle = f; c.fillRect(x0, -84, x1 - x0, 90); c.strokeStyle = 'rgba(12,8,18,0.55)'; c.lineWidth = 2;
  for (let i = -14; i <= 14; i++) { c.beginPath(); c.moveTo(i * 34, -84); c.lineTo(i * 88, 4); c.stroke(); } c.beginPath(); c.moveTo(x0, -84); c.lineTo(x1, -84); c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
  // 벽에 걸린 연장
  const tool = (x, y, fn) => { c.save(); c.translate(x, y); c.fillStyle = '#4a4260'; c.strokeStyle = INK; c.lineWidth = 2.5; c.lineJoin = 'round'; fn(); c.restore(); };
  for (const s of [-1, 1]) {
    c.fillStyle = '#4d3a48'; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.roundRect(s < 0 ? -384 : 216, -300, 168, 11, 4); c.fill(); c.stroke();
  }
  tool(-352, -289, () => { c.beginPath(); c.roundRect(-4, 0, 8, 58, 3); c.fill(); c.stroke(); c.beginPath(); c.roundRect(-17, 50, 34, 18, 4); c.fill(); c.stroke(); });
  tool(-306, -289, () => { c.beginPath(); c.moveTo(-3, 0); c.lineTo(-11, 40); c.lineTo(-3, 78); c.lineTo(2, 40); c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.moveTo(3, 0); c.lineTo(11, 40); c.lineTo(3, 78); c.lineTo(-2, 40); c.closePath(); c.fill(); c.stroke(); });
  tool(-256, -289, () => { c.beginPath(); c.moveTo(-6, 0); c.lineTo(6, 0); c.lineTo(7, 60); c.lineTo(0, 78); c.lineTo(-7, 60); c.closePath(); c.fill(); c.stroke(); });
  tool(250, -289, () => { c.beginPath(); c.arc(0, 26, 22, 0, TAU); c.fill(); c.stroke(); c.fillStyle = '#2a2038'; c.beginPath(); c.arc(0, 26, 12, 0, TAU); c.fill(); c.stroke(); });
  tool(306, -289, () => { c.beginPath(); c.roundRect(-4, 0, 8, 66, 3); c.fill(); c.stroke(); c.beginPath(); c.moveTo(-20, 52); c.lineTo(20, 52); c.lineTo(15, 78); c.lineTo(-15, 78); c.closePath(); c.fill(); c.stroke(); });
  tool(358, -289, () => { c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(20, 34, 4, 74); c.lineTo(-4, 74); c.quadraticCurveTo(9, 34, -7, 2); c.closePath(); c.fill(); c.stroke(); });
  // 화덕: 돌을 둥글게 쌓은 아궁이
  poly(c, [[-196, -84], [-186, -372], [186, -372], [196, -84]], '#3a3048', 4);
  for (let r = 0; r < 8; r++) for (let i = 0; i < 6; i++) { const x = -182 + i * 62 - (r % 2) * 26, y = -368 + r * 36, k = rnd(); c.fillStyle = mix('#463a58', '#5e4e6a', k); c.strokeStyle = 'rgba(21,16,28,0.85)'; c.lineWidth = 2.5; c.beginPath(); c.roundRect(Math.max(-184, x), y, Math.min(58, 184 - x, x + 58 + 184), 32, 8); c.fill(); c.stroke(); }
  c.fillStyle = '#1c0a10'; mouth(c); c.fill(); c.lineWidth = 5; c.strokeStyle = INK; c.stroke();
  for (let i = 0; i < 11; i++) { const a0 = Math.PI + (i / 11) * Math.PI, a1 = a0 + Math.PI / 11, p = (a, r) => [Math.cos(a) * r, -196 + Math.sin(a) * r]; poly(c, [p(a0, 124), p(a0, 156), p(a1, 156), p(a1, 124)], mix('#6a5870', '#84707e', rnd()), 3); }
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { c.fillStyle = mix('#6a5870', '#84707e', rnd()); c.beginPath(); c.roundRect(s < 0 ? -156 : 124, -194 + i * 37, 32, 35, 5); c.fill(); c.lineWidth = 3; c.stroke(); }
}
export function mouth(c) { c.beginPath(); c.moveTo(-124, -84); c.lineTo(-124, -196); c.arc(0, -196, 124, Math.PI, 0); c.lineTo(124, -84); c.closePath(); }

// ------------------------------------------------------------ 화덕의 불
export function paintFire(c, t, pal, k) {
  c.save(); mouth(c); c.clip();
  const g = c.createRadialGradient(0, -84, 10, 0, -110, 190); g.addColorStop(0, rgba(pal[1], 0.95)); g.addColorStop(0.45, rgba(pal[0], 0.72)); g.addColorStop(1, 'rgba(30,8,14,0)'); c.fillStyle = g; c.fillRect(-130, -330, 260, 250);
  for (const [col, h, n, w, a] of [[pal[0], 172, 7, 46, 0.85], [pal[1], 122, 6, 38, 0.9], [pal[2], 74, 5, 28, 0.85]]) {
    c.fillStyle = rgba(col, a);
    for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * 232, q = h * k * (0.62 + 0.38 * Math.cos((x / 124) * 1.3)) * (0.86 + 0.24 * wob(t * 0.9, i + h)), dx = wob(t * 0.7, i * 3 + h) * 20; c.beginPath(); c.moveTo(x - w, -78); c.bezierCurveTo(x - w * 0.9, -84 - q * 0.5, x + dx - 6, -84 - q * 0.62, x + dx, -84 - q); c.bezierCurveTo(x + dx + 8, -84 - q * 0.55, x + w * 0.9, -84 - q * 0.5, x + w, -78); c.closePath(); c.fill(); }
  }
  c.restore();
}

// ------------------------------------------------------------ 모루
export function paintAnvil(c, glow, rope) {
  // 나무 그루터기
  c.lineJoin = 'round'; c.strokeStyle = INK; c.lineWidth = 4; const w = c.createLinearGradient(-70, 0, 70, 0); w.addColorStop(0, '#4a3040'); w.addColorStop(0.45, '#7a5458'); w.addColorStop(1, '#3a2434'); c.fillStyle = w;
  c.beginPath(); c.moveTo(-72, 2); c.lineTo(-62, -48); c.lineTo(62, -48); c.lineTo(72, 2); c.closePath(); c.fill(); c.stroke(); c.strokeStyle = 'rgba(21,16,28,0.5)'; c.lineWidth = 2; for (const x of [-38, -8, 27]) { c.beginPath(); c.moveTo(x, -44); c.lineTo(x * 1.12, 0); c.stroke(); }
  // 쇳덩이
  const st = c.createLinearGradient(0, -128, 0, -46); st.addColorStop(0, '#a6b0cc'); st.addColorStop(0.2, '#6d7694'); st.addColorStop(0.62, '#434a66'); st.addColorStop(1, '#2c3048'); c.fillStyle = st; c.strokeStyle = INK; c.lineWidth = 4.5;
  c.beginPath(); c.moveTo(-86, -126); c.lineTo(92, -126); c.lineTo(92, -108); c.quadraticCurveTo(52, -104, 40, -84); c.quadraticCurveTo(38, -68, 62, -58); c.lineTo(62, -46); c.lineTo(-62, -46); c.lineTo(-62, -58); c.quadraticCurveTo(-38, -68, -42, -84); c.quadraticCurveTo(-58, -100, -96, -102); c.quadraticCurveTo(-138, -108, -150, -124); c.quadraticCurveTo(-116, -120, -86, -126); c.closePath(); c.fill(); c.stroke();
  c.strokeStyle = 'rgba(230,238,255,0.75)'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(-80, -121); c.lineTo(86, -121); c.stroke(); c.lineCap = 'butt';
  if (glow) { c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(0, -124, 4, 0, -124, 120); g.addColorStop(0, rgba(glow[0], 0.6 * glow[1])); g.addColorStop(1, rgba(glow[0], 0)); c.fillStyle = g; c.beginPath(); c.ellipse(0, -122, 118, 26, 0, 0, TAU); c.fill(); c.restore(); }
  if (rope) paintRope(c);
}
// 금줄: 왼새끼에 붉은 고추, 숯, 흰 종이
function paintRope(c) {
  const at = (u) => [lerp(-60, 60, u), -66 + Math.sin(u * Math.PI) * 11]; c.lineCap = 'round';
  for (const [col, w] of [[INK, 13], ['#e6cf94', 8]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); for (let i = 0; i <= 20; i++) { const [x, y] = at(i / 20); i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); }
  c.strokeStyle = '#a88a4c'; c.lineWidth = 1.8; for (let i = 0; i < 20; i++) { const [x, y] = at((i + 0.5) / 20); c.beginPath(); c.moveTo(x + 2.5, y - 4); c.lineTo(x - 2.5, y + 4); c.stroke(); }
  [0.1, 0.26, 0.42, 0.58, 0.74, 0.9].forEach((u, i) => { const [x, y] = at(u); c.lineWidth = 2.2; c.strokeStyle = INK;
    if (i % 3 === 0) { c.fillStyle = '#e23b34'; c.beginPath(); c.moveTo(x - 4, y + 4); c.quadraticCurveTo(x - 5, y + 16, x + 3, y + 24); c.quadraticCurveTo(x + 6, y + 12, x + 4, y + 4); c.closePath(); c.fill(); c.stroke(); }
    else if (i % 3 === 1) { c.fillStyle = '#fbfaf2'; c.beginPath(); c.moveTo(x - 5, y + 3); c.lineTo(x + 5, y + 3); c.lineTo(x + 2, y + 12); c.lineTo(x + 7, y + 13); c.lineTo(x + 1, y + 25); c.lineTo(x - 2, y + 15); c.lineTo(x - 7, y + 14); c.closePath(); c.fill(); c.stroke(); }
    else { c.fillStyle = '#2d2a3a'; c.beginPath(); c.roundRect(x - 4, y + 4, 8, 15, 2); c.fill(); c.stroke(); } });
  c.lineCap = 'butt';
}

// 망치. a: 0 내려친 순간 … 1 높이 치켜든 자세
export function paintHammer(c, a, hot) {
  c.save(); c.translate(186, -168); c.rotate(a * 1.15 - 0.04); c.translate(-186, 0); c.lineJoin = 'round';
  c.fillStyle = '#9a6a4c'; c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.roundRect(24, -8, 186, 15, 6); c.fill(); c.stroke(); c.fillStyle = '#c08a62'; c.fillRect(48, -5, 120, 4); c.fillStyle = '#3f3a5a'; c.beginPath(); c.roundRect(150, -10, 50, 19, 6); c.fill(); c.stroke();
  const g = c.createLinearGradient(0, -38, 0, 34); g.addColorStop(0, '#7f89a8'); g.addColorStop(0.5, '#565f80'); g.addColorStop(1, '#363c58'); c.fillStyle = g; c.beginPath(); c.moveTo(-18, -34); c.lineTo(38, -34); c.lineTo(40, 22); c.lineTo(46, 34); c.lineTo(-26, 34); c.lineTo(-20, 22); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = 'rgba(236,242,255,0.5)'; c.fillRect(-10, -29, 7, 48); if (hot > 0) { c.fillStyle = `rgba(255,170,80,${hot})`; c.fillRect(-23, 23, 66, 10); }
  c.restore();
}

// ------------------------------------------------------------ 불똥이: 화로에 사는 불꽃 도깨비
// s 몸집, mood: idle 보통 | watch 두근 | eat 입 벌림 | yum 맛있음 | glad 신남 | sad 시무룩 | wow 놀람 | nap 졸림,  look [-1..1, -1..1]
export function paintBul(c, x, y, s, t, pal, mood, look = [0, 0], squash = 0) {
  c.save(); c.translate(x, y);
  // 화로
  c.lineJoin = 'round'; c.strokeStyle = INK; c.lineWidth = 4; for (const q of [-1, 1]) { c.fillStyle = '#3a4058'; c.beginPath(); c.moveTo(q * 24, 16); c.lineTo(q * 38, 42); c.lineTo(q * 26, 42); c.lineTo(q * 14, 18); c.closePath(); c.fill(); c.stroke(); }
  const pot = c.createLinearGradient(0, -14, 0, 28); pot.addColorStop(0, '#6a7494'); pot.addColorStop(1, '#343a56');
  // 몸
  c.save(); c.translate(0, -2); c.scale(s * (1 + squash * 0.22), s * (1 - squash * 0.2)); const W = (k) => wob(t, k);
  const body = (k, dy, amp) => { const tx = W(1) * 9 * amp, a = W(2) * 6 * amp, b = W(3) * 6 * amp; c.beginPath(); c.moveTo(0, 6 + dy); c.bezierCurveTo(-34 * k, 6 + dy, -48 * k, -18, -40 * k, -42); c.quadraticCurveTo(-37 * k + a * 0.4, -54, -38 * k + a, -72 * k - 4); c.quadraticCurveTo(-24 * k, -66 * k, -20 * k, -56 * k); c.quadraticCurveTo(-17 * k, -86 * k, tx, -118 * k); c.quadraticCurveTo(12 * k + tx * 0.4, -88 * k, 20 * k, -60 * k); c.quadraticCurveTo(26 * k, -70 * k, 40 * k + b, -80 * k - 3); c.quadraticCurveTo(36 * k + b * 0.4, -56, 40 * k, -42); c.bezierCurveTo(48 * k, -18, 34 * k, 6 + dy, 0, 6 + dy); c.closePath(); };
  c.save(); c.globalCompositeOperation = 'lighter'; const h = c.createRadialGradient(0, -44, 8, 0, -44, 118); h.addColorStop(0, rgba(pal[1], 0.5)); h.addColorStop(1, rgba(pal[0], 0)); c.fillStyle = h; c.fillRect(-120, -170, 240, 250); c.restore();
  body(1, 0, 1); c.fillStyle = pal[0]; c.fill(); c.lineWidth = 4.5 / s; c.strokeStyle = pal[3]; c.stroke(); body(0.8, -1, 1.1); c.fillStyle = pal[1]; c.fill(); body(0.52, -2, 1.2); c.fillStyle = pal[2]; c.fill();
  // 외뿔
  c.fillStyle = '#fff4d8'; c.strokeStyle = pal[3]; c.lineWidth = 2.6; c.beginPath(); c.moveTo(-8, -58); c.quadraticCurveTo(-3, -70, 5, -80); c.quadraticCurveTo(9, -68, 8, -57); c.quadraticCurveTo(0, -53, -8, -58); c.closePath(); c.fill(); c.stroke(); c.lineWidth = 1.6; c.beginPath(); c.moveTo(-4, -63); c.lineTo(7, -66); c.stroke();
  // 얼굴
  const ink = '#2a1018', blink = mood !== 'wow' && mood !== 'nap' && (t % 3.7) < 0.13, ex = look[0] * 3.4, ey = look[1] * 2.6; c.lineCap = 'round'; c.strokeStyle = ink; c.fillStyle = ink;
  for (const q of [-1, 1]) {
    const x0 = q * 15, y0 = -34;
    if (blink || mood === 'nap') { c.lineWidth = 3; c.beginPath(); c.arc(x0, y0 - 2, 6, 0.2, Math.PI - 0.2); c.stroke(); }
    else if (mood === 'glad' || mood === 'yum') { c.lineWidth = 3.4; c.beginPath(); c.arc(x0, y0 + 3, 7, Math.PI + 0.25, -0.25); c.stroke(); }
    else { const r = mood === 'wow' ? 8.4 : 7; c.beginPath(); c.ellipse(x0 + ex * 0.5, y0 + ey * 0.4, r * 0.86, r * (mood === 'watch' ? 1.12 : 1.04), 0, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x0 - 2 + ex, y0 - 3 + ey, 2.6, 0, TAU); c.fill(); c.beginPath(); c.arc(x0 + 2.4 + ex, y0 + 3 + ey, 1.3, 0, TAU); c.fill(); c.fillStyle = ink; }
    if (mood === 'sad') { c.lineWidth = 2.8; c.beginPath(); c.moveTo(x0 - q * 7, y0 - 12); c.lineTo(x0 + q * 6, y0 - 9); c.stroke(); } else if (mood === 'watch') { c.lineWidth = 2.8; c.beginPath(); c.moveTo(x0 - q * 6, y0 - 10); c.lineTo(x0 + q * 6, y0 - 13); c.stroke(); }
    c.fillStyle = 'rgba(255,90,90,0.42)'; c.beginPath(); c.ellipse(q * 26, -22, 6, 3.8, 0, 0, TAU); c.fill(); c.fillStyle = ink;
  }
  const my = -19; c.lineWidth = 3;
  if (mood === 'eat') { c.beginPath(); c.ellipse(0, my + 1, 12, 13, 0, 0, TAU); c.fill(); c.fillStyle = '#ff7a7a'; c.beginPath(); c.ellipse(0, my + 8, 7, 5, 0, 0, TAU); c.fill(); }
  else if (mood === 'wow') { c.beginPath(); c.ellipse(0, my + 1, 5, 6.5, 0, 0, TAU); c.fill(); }
  else if (mood === 'glad') { c.beginPath(); c.moveTo(-10, my - 4); c.quadraticCurveTo(0, my - 1, 10, my - 4); c.quadraticCurveTo(8, my + 10, 0, my + 10); c.quadraticCurveTo(-8, my + 10, -10, my - 4); c.closePath(); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-6, my - 2.6); c.lineTo(-1.5, my - 1.8); c.lineTo(-4, my + 3); c.closePath(); c.fill(); }
  else if (mood === 'sad') { c.beginPath(); c.arc(0, my + 6, 6, Math.PI + 0.35, -0.35); c.stroke(); }
  else if (mood === 'yum') { c.beginPath(); c.arc(0, my - 3, 7, 0.15, Math.PI - 0.15); c.stroke(); c.fillStyle = '#ff7a7a'; c.beginPath(); c.ellipse(6, my + 3, 3.4, 4, 0.3, 0, TAU); c.fill(); }
  else { c.beginPath(); c.arc(-4, my - 3, 4, 0.1, Math.PI - 0.2); c.stroke(); c.beginPath(); c.arc(4, my - 3, 4, 0.2, Math.PI - 0.1); c.stroke(); }
  c.lineCap = 'butt'; c.restore();
  c.fillStyle = pot; c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.moveTo(-46, -8); c.lineTo(46, -8); c.quadraticCurveTo(44, 24, 0, 26); c.quadraticCurveTo(-44, 24, -46, -8); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#7d88aa'; c.beginPath(); c.roundRect(-52, -14, 104, 11, 5); c.fill(); c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.22)'; c.fillRect(-32, 2, 7, 14);
  c.restore();
}

// ------------------------------------------------------------ 범의 넋: 빛의 획으로 그리는 범의 얼굴. p 0→1 로 그어진다
const TIGER = (() => {
  const L = [], both = (d, w) => { L.push([d, 1, w], [d, -1, w]); };
  both('M0 -74 C-22 -78 -40 -74 -54 -64 C-60 -84 -84 -92 -94 -76 C-102 -60 -92 -42 -76 -38 C-88 -14 -88 8 -78 28', 4.5);
  both('M-78 28 C-92 34 -98 42 -96 52 C-84 50 -78 52 -72 58 C-78 66 -78 74 -74 80 C-62 74 -54 74 -48 78 C-40 92 -22 100 0 100', 4.5);
  both('M-86 -72 C-80 -78 -72 -76 -66 -64', 3); both('M-56 -10 C-46 -24 -28 -22 -18 -6 C-30 0 -46 0 -56 -10 Z', 4); both('M-66 -26 C-48 -40 -26 -38 -12 -22', 5);
  both('M0 26 C-14 26 -18 16 -20 12 C-12 8 -6 8 0 8', 4.5); both('M0 26 L0 38 C-10 48 -30 48 -40 34', 4); both('M-34 48 C-32 74 -18 84 0 84', 4); both('M-26 49 L-20 66 L-13 50', 3.5);
  both('M-6 -70 L-10 -50', 5); both('M-30 -68 L-26 -46', 5); both('M-80 -14 L-62 -10', 4.5); both('M-84 6 L-62 8', 4.5); both('M-78 24 L-58 22', 4.5); both('M-34 24 C-54 20 -80 30 -112 22', 2); both('M-34 32 C-56 34 -80 46 -108 46', 2);
  return L;
})();
let TP = null;
export function paintTiger(c, x, y, s, p, col, a, roar = 0) {
  if (a <= 0) return; TP ||= TIGER.map(([d, q, w]) => { const e = document.createElementNS('http://www.w3.org/2000/svg', 'path'); e.setAttribute('d', d); return [new Path2D(d), q, w, e.getTotalLength()]; });
  c.save(); c.translate(x, y); c.scale(s * (1 + roar * 0.08), s * (1 + roar * 0.12)); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; c.lineJoin = 'round';
  for (const [w, al, cl] of [[14, 0.13, col], [6.5, 0.34, col], [1.6, 0.95, '#ffffff']]) { c.globalAlpha = a * al; c.strokeStyle = cl; TP.forEach(([d, q, lw, len], i) => { const u = Math.max(0, Math.min(1, p * 1.7 - (i / TP.length) * 0.7)); if (!u) return; c.save(); if (q < 0) c.scale(-1, 1); c.setLineDash([len * u, len]); c.lineWidth = w * (lw / 4); c.stroke(d); c.restore(); }); }
  if (p > 0.55) { c.globalAlpha = a * (p - 0.55) * 2; for (const q of [-1, 1]) { const g = c.createRadialGradient(q * 36, -10, 1, q * 36, -10, 20); g.addColorStop(0, '#fff'); g.addColorStop(0.4, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(q * 36 - 22, -32, 44, 44); } }
  c.restore();
}

// ------------------------------------------------------------ 아이콘에서 뽑아 쓰는 그림: 흰 실루엣, 번진 빛, 빛이 새는 금
const canvas = (n) => { const e = document.createElement('canvas'); e.width = e.height = n; return e; };
export async function sprites(svg, col) {
  const N = 320, P = 40, img = new Image(); let s = svg.replace(/class="[^"]*"/, ''); if (!/xmlns=/.test(s)) s = s.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"'); s = s.replace('<svg', `<svg width="${N}" height="${N}"`);
  await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s); });
  const pic = canvas(N), a = pic.getContext('2d'); a.drawImage(img, P, P, N - P * 2, N - P * 2);
  const tint = (c1) => { const e = canvas(N), x = e.getContext('2d'); x.drawImage(pic, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = c1; x.fillRect(0, 0, N, N); return e; };
  const white = tint('#ffffff'), hot = tint('#ff9a3c'), dark = tint('#1c1628'), halo = canvas(N), h = halo.getContext('2d'); h.shadowColor = col; for (const b of [34, 18, 8]) { h.shadowBlur = b; h.drawImage(pic, 0, 0); } h.globalCompositeOperation = 'destination-out'; h.shadowBlur = 0; h.shadowColor = 'transparent'; h.globalAlpha = 0.9; h.drawImage(pic, 0, 0);
  const cracks = [1, 2, 3, 4].map((lv) => { const e = canvas(N), x = e.getContext('2d'); let sd = 41; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647; x.lineCap = 'round'; x.lineJoin = 'round';
    const lines = []; for (let i = 0; i < 4 + lv * 2; i++) { let an = (i / (4 + lv * 2)) * TAU + r(), px = N / 2 + Math.cos(an) * 6, py = N / 2 + Math.sin(an) * 6; const pts = [[px, py]]; for (let k = 0; k < 2 + lv * 2; k++) { an += (r() - 0.5) * 1.5; px += Math.cos(an) * 17; py += Math.sin(an) * 17; pts.push([px, py]); } lines.push(pts); }
    for (const [w, c1] of [[9, col], [3.4, '#ffffff']]) { x.strokeStyle = c1; x.lineWidth = w; for (const L of lines) { x.beginPath(); L.forEach(([u, v], i) => (i ? x.lineTo(u, v) : x.moveTo(u, v))); x.stroke(); } }
    x.globalCompositeOperation = 'destination-in'; x.drawImage(pic, 0, 0); return e; });
  return { pic, white, hot, dark, halo, cracks, size: N, pad: P / N };
}

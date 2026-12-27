// 산신당의 그림들: 벽의 범 그림(민화풍)과 이레의 작은 그림들. 모두 종이 위에 붓으로 그리듯 캔버스에 그린다
const TAU = Math.PI * 2;
let seed = 7; const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (seed / 2147483647) * (b - a); };
const can = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const P = (d) => new Path2D(d);
// 붓자국: 처음과 끝이 가늘어지는 줄
function brush(g, pts, w, col, a = 1) {
  const n = 22, q = (t) => { const k = t * (pts.length - 1), i = Math.min(pts.length - 2, k | 0), u = k - i, p = (j) => pts[Math.max(0, Math.min(pts.length - 1, j))], f = (c) => { const [p0, p1, p2, p3] = [p(i - 1)[c], p(i)[c], p(i + 1)[c], p(i + 2)[c]]; return 0.5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u ** 3); }; return [f(0), f(1)]; };
  const L = [], R = []; for (let i = 0; i <= n; i++) { const t = i / n, [x, y] = q(t), [x2, y2] = q(Math.min(1, t + 0.01)), [x1, y1] = q(Math.max(0, t - 0.01)), l = Math.hypot(x2 - x1, y2 - y1) || 1, k = w * 0.5 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.1)) ** 0.7; L.push([x - (y2 - y1) / l * k, y + (x2 - x1) / l * k]); R.unshift([x + (y2 - y1) / l * k, y - (x2 - x1) / l * k]); }
  g.save(); g.globalAlpha *= a; g.fillStyle = col; g.beginPath(); for (const [i, p] of [...L, ...R].entries()) i ? g.lineTo(...p) : g.moveTo(...p); g.closePath(); g.fill(); g.restore();
}
const grad = (g, x0, y0, x1, y1, ...cs) => { const q = g.createLinearGradient(x0, y0, x1, y1); cs.forEach((c, i) => q.addColorStop(i / (cs.length - 1), c)); return q; };
const glow = (g, x, y, r, c0, c1 = c0 + '00') => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c0); q.addColorStop(1, c1); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };
// 종이 결과 얼룩
function paper(g, w, h, a = 0.05) { seed = 11; g.save(); for (let i = 0; i < w * h / 500; i++) { const x = rnd(0, w), y = rnd(0, h), l = rnd(4, 26), r = rnd(0, TAU); g.strokeStyle = rnd() < 0.5 ? `rgba(90,60,30,${a})` : `rgba(255,250,230,${a * 1.4})`; g.lineWidth = rnd(0.4, 1.1); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(r) * l * 0.5 + rnd(-3, 3), y + Math.sin(r) * l * 0.5, x + Math.cos(r) * l, y + Math.sin(r) * l); g.stroke(); } g.restore(); }
function pine(g, x, y, s, flip = 1, dark = '#2f6a52', light = '#5fa07a') {
  g.save(); g.translate(x, y); g.scale(s * flip, s);
  brush(g, [[0, 0], [-14, -70], [8, -130], [-10, -200], [26, -262]], 30, '#8a5638'); brush(g, [[-6, -20], [-10, -80], [12, -140], [-2, -200]], 7, '#b9805a', 0.8);
  brush(g, [[2, -128], [52, -152], [96, -140]], 14, '#8a5638'); brush(g, [[-6, -190], [-52, -214], [-88, -206]], 12, '#8a5638');
  for (const [cx, cy, r] of [[96, -150, 40], [58, -172, 36], [130, -136, 30], [-92, -220, 38], [-56, -238, 32], [26, -286, 48], [-14, -276, 36], [62, -262, 34]]) { g.fillStyle = dark; g.beginPath(); g.ellipse(cx, cy, r, r * 0.52, 0, 0, TAU); g.fill(); g.strokeStyle = light; g.lineWidth = 2; for (let i = -5; i <= 5; i++) { g.beginPath(); g.moveTo(cx, cy + r * 0.34); g.lineTo(cx + i * r * 0.17, cy - r * 0.42 * Math.sqrt(1 - (i / 6) ** 2)); g.stroke(); } }
  g.restore();
}
function magpie(g, x, y, s) { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = '#26303e'; g.fill(P('M-6-26c10-10 24-8 28 4l12 5-12 4c-2 16-16 28-34 28l-46 26 18-36c4-14 18-24 34-31z')); g.fillStyle = '#fbf6ea'; g.fill(P('M10-2c-4 14-18 20-30 18 4-12 16-20 30-18z')); g.fillStyle = '#3f7fb0'; g.fill(P('M-14-6c-14 4-24 14-30 26 18-2 32-10 38-24z')); g.fillStyle = '#ffd44a'; g.beginPath(); g.arc(12, -20, 3, 0, TAU); g.fill(); g.strokeStyle = '#26303e'; g.lineWidth = 3; g.beginPath(); g.moveTo(-10, 14); g.lineTo(-8, 28); g.moveTo(0, 12); g.lineTo(4, 27); g.stroke(); g.restore(); }

// 앉아서 이쪽을 보는 범. 512×560 안에. pal: 털빛   eye 0..1 눈뜬 정도
const FUR = {
  '': { a: '#f6a544', b: '#d9742a', soft: '#fff1d6', ink: '#2c1c1a', eye: '#ffd23e' },
  warm: { a: '#ffbe4e', b: '#ee8a24', soft: '#fff6dc', ink: '#5a2c14', eye: '#ffe35a' },
  alone: { a: '#eef3fa', b: '#b9c9de', soft: '#ffffff', ink: '#34405a', eye: '#8fd4ff' },
  fear: { a: '#4c465e', b: '#2a2638', soft: '#8b84a4', ink: '#120f1a', eye: '#ff6a4a' },
};
function tiger(g, pal = '', eye = 1) {
  const F = FUR[pal], line = (d, w = 5, c = F.ink) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(P(d)); }, fur = grad(g, 120, 120, 380, 520, F.a, F.b);
  // 꼬리: 등 뒤로 크게 말려 오른다
  const tail = [[372, 470], [452, 452], [472, 366], [420, 300], [446, 226], [492, 214]];
  brush(g, tail, 52, F.ink); brush(g, tail, 42, F.a); for (const [x, y, r] of [[448, 436, 0.9], [470, 380, 0.15], [446, 326, -0.8], [430, 276, 0.2], [452, 232, 0.9]]) { g.save(); g.translate(x, y); g.rotate(r); brush(g, [[-22, 0], [0, 6], [22, 0]], 13, F.ink); g.restore(); }
  g.fillStyle = F.soft; g.beginPath(); g.arc(488, 215, 15, 0, TAU); g.fill();
  // 몸통
  const body = 'M150 250C108 300 92 392 104 470c4 32 40 44 84 44h158c56 0 84-34 78-92-6-66-36-128-86-168-44-34-142-42-188-4z';
  g.fillStyle = fur; g.fill(P(body)); g.save(); g.clip(P(body));
  g.fillStyle = F.soft; g.fill(P('M180 300c-18 60-18 140 6 220h96c20-80 12-160-14-224z'));
  for (const [p, w] of [[[[430, 330], [384, 344], [350, 330]], 20], [[[436, 372], [388, 390], [344, 372]], 22], [[[440, 418], [396, 436], [356, 420]], 22], [[[436, 462], [400, 478], [366, 466]], 18], [[[380, 270], [352, 292], [320, 290]], 18], [[[92, 360], [128, 372], [160, 356]], 18], [[[90, 404], [130, 418], [164, 402]], 18], [[[96, 318], [128, 330], [158, 318]], 16]]) brush(g, p, w, F.ink);
  g.restore(); line(body, 6);
  // 앞다리와 발
  for (const s of [0, 1]) {
    const d = s ? 'M262 330c30 20 34 90 24 156 18 6 26 18 20 32H222c-6-60-4-140 6-186z' : 'M206 330c-40 16-56 92-46 154-20 6-26 20-20 34h92c10-60 14-140 0-186z';
    g.fillStyle = fur; g.fill(P(d)); g.save(); g.clip(P(d)); for (const y of [366, 404, 442]) brush(g, s ? [[300, y], [270, y + 12], [248, y + 4]] : [[152, y], [180, y + 12], [204, y + 4]], 15, F.ink); g.restore(); line(d, 5);
    const x = s ? 262 : 186; g.fillStyle = F.soft; g.beginPath(); g.ellipse(x, 508, 50, 22, 0, 0, TAU); g.fill(); g.strokeStyle = F.ink; g.lineWidth = 5; g.stroke(); for (const k of [-18, 0, 18]) line(`M${x + k} 498c-3 8-3 14 0 20`, 4);
  }
  // 머리: 크고 둥글다
  g.save(); g.translate(210, 212);
  for (const s of [-1, 1]) { g.save(); g.scale(s, 1); g.fillStyle = F.a; g.beginPath(); g.ellipse(84, -88, 36, 38, 0.5, 0, TAU); g.fill(); g.strokeStyle = F.ink; g.lineWidth = 6; g.stroke(); g.fillStyle = pal === 'fear' ? '#8a4a54' : '#f0a492'; g.beginPath(); g.ellipse(84, -84, 19, 21, 0.5, 0, TAU); g.fill(); g.restore(); }
  const head = 'M0-120c62 0 112 36 122 92 6 32-4 60-26 80C72 74 38 92 0 92s-72-18-96-40c-22-20-32-48-26-80 10-56 60-92 122-92z';
  g.fillStyle = fur; g.fill(P(head)); g.save(); g.clip(P(head));
  for (const s of [-1, 1]) { g.save(); g.scale(s, 1); g.fillStyle = F.soft; g.beginPath(); g.ellipse(92, 42, 50, 40, -0.4, 0, TAU); g.fill(); g.beginPath(); g.ellipse(46, -46, 30, 22, 0.25, 0, TAU); g.fill();
    for (const [p, w] of [[[[128, -40], [98, -34], [80, -42]], 13], [[[130, -10], [104, -4], [88, -10]], 13], [[[128, 26], [104, 28], [92, 20]], 12], [[[112, 58], [94, 52], [84, 42]], 11], [[[36, -118], [32, -98], [22, -84]], 12], [[[66, -108], [58, -92], [46, -82]], 11]]) brush(g, p, w, F.ink); g.restore(); }
  brush(g, [[0, -122], [0, -100], [0, -78]], 13, F.ink); g.restore(); line(head, 6);
  // 눈: 크고 동그랗다. 어딘가 순하고 우습다
  for (const s of [-1, 1]) {
    g.save(); g.translate(s * 46, -16); g.fillStyle = '#fffdf4'; g.beginPath(); g.ellipse(0, 0, 32, 32 * Math.max(0.06, eye), 0, 0, TAU); g.fill(); g.strokeStyle = F.ink; g.lineWidth = 6; g.stroke();
    if (eye > 0.3) { g.save(); g.clip(); g.fillStyle = F.eye; g.beginPath(); g.arc(-s * 5, 2, 22, 0, TAU); g.fill(); g.strokeStyle = F.ink; g.lineWidth = 3; g.stroke(); g.fillStyle = '#17110f'; g.beginPath(); g.arc(-s * 6, 3, 11, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(-s * 6 - 4, -3, 4, 0, TAU); g.fill(); g.restore(); }
    g.restore(); brush(g, [[s * 82, -54], [s * 52, -66], [s * 20, -54]], 13, F.ink);
  }
  // 콧등, 주둥이, 수염
  g.fillStyle = F.soft; g.beginPath(); g.ellipse(-25, 46, 38, 29, 0.15, 0, TAU); g.ellipse(25, 46, 38, 29, -0.15, 0, TAU); g.fill(); line('M-60 40c0 26 26 36 60 22 34 14 60 4 60-22', 5);
  g.fillStyle = pal === 'fear' ? '#8a4452' : '#e0685c'; g.fill(P('M-22 18c14-8 30-8 44 0-4 14-12 22-22 24-10-2-18-10-22-24z')); line('M-22 18c14-8 30-8 44 0-4 14-12 22-22 24-10-2-18-10-22-24zM0 42v20', 5);
  g.fillStyle = '#fffdf4'; g.fill(P('M-30 66l7 17 9-14zM30 66l-7 17-9-14z')); line('M-30 66l7 17 9-14M30 66l-7 17-9-14', 3.5);
  for (const s of [-1, 1]) for (const [y0, y1, x1] of [[34, 18, 134], [44, 42, 142], [54, 68, 134]]) line(`M${s * 46} ${y0}Q${s * 92} ${(y0 + y1) / 2 - 6} ${s * x1} ${y1}`, 2.6, pal === 'fear' ? '#d8d2ea' : '#fffaf0');
  for (const s of [-1, 1]) for (const [x, y] of [[26, 46], [34, 54], [40, 44]]) { g.fillStyle = F.ink; g.beginPath(); g.arc(s * x, y, 2.6, 0, TAU); g.fill(); }
  g.restore();
}

// 산신당 벽의 그림. end: '' 아직 | 'warm' | 'alone' | 'fear' 남아 있는 옛이야기
const KEEP = new Map();
export function tigerArt(end = '', eye = 1) {
  const key = end + (eye > 0.5 ? 1 : 0); if (KEEP.has(key)) return KEEP.get(key);
  const [c, g] = can(512, 560), night = end && end !== 'warm';
  g.fillStyle = end === 'fear' ? grad(g, 0, 0, 0, 560, '#59506a', '#8d7f84', '#b8a48e') : end === 'alone' ? grad(g, 0, 0, 0, 560, '#5f7da6', '#a9c0d6', '#e6e6da') : end === 'warm' ? grad(g, 0, 0, 0, 560, '#c9653a', '#f0ac5a', '#f8e0a8') : grad(g, 0, 0, 0, 560, '#8fbab4', '#dcd9b4', '#efe3c2'); g.fillRect(0, 0, 512, 560);
  g.fillStyle = night ? '#fdf6d8' : '#e2553f'; if (night) glow(g, 404, 82, 110, '#fff6d0aa', '#fff6d000'), g.fillStyle = '#fdf6d8'; g.beginPath(); g.arc(404, 82, 36, 0, TAU); g.fill();
  for (const [d, a, b] of [['M0 300C60 220 90 150 140 168s60 90 110 70 90-110 150-96 80 60 112 96v322H0z', '#5a8f8c', '#a9c8ae'], ['M0 392c70-60 130-70 200-40s160 20 312-40v248H0z', '#7fa674', '#c2cc92']]) { g.save(); g.globalAlpha = night ? 0.75 : 1; g.fillStyle = grad(g, 0, 160, 0, 460, end === 'fear' ? '#4a4660' : end === 'warm' ? '#b5764a' : a, end === 'fear' ? '#8f8290' : end === 'warm' ? '#ecc078' : b); g.fill(P(d)); g.restore(); }
  for (const [x, y, s] of [[70, 96, 1], [250, 60, 0.8], [330, 150, 0.7]]) { g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = '#fffaf0'; g.lineWidth = 7; g.globalAlpha = 0.75; g.lineCap = 'round'; for (const d of ['M-52 10c14-22 40-22 50-4 14-18 44-10 44 10', 'M-60 22h130']) g.stroke(P(d)); g.restore(); }
  pine(g, 452, 520, 1.18, -1, end === 'fear' ? '#2c3a44' : '#2f6a52', end === 'fear' ? '#50626c' : '#69ac84');
  g.fillStyle = 'rgba(60,40,30,.22)'; g.beginPath(); g.ellipse(262, 522, 200, 20, 0, 0, TAU); g.fill();
  tiger(g, end, eye); if (end !== 'fear') magpie(g, 330, 214 - 116, 1.05);
  if (end === 'warm') for (const [x, y] of [[40, 500], [470, 506], [84, 540], [424, 542]]) { glow(g, x, y - 46, 60, '#ffd86acc', '#ff9a3a00'); g.fillStyle = '#8a5638'; g.fillRect(x - 4, y - 34, 8, 50); g.fillStyle = '#ff7a2a'; g.fill(P(`M${x - 14} ${y - 34}c-8-20 6-26 10-46 8 12 22 22 18 46z`)); g.fillStyle = '#ffe07a'; g.fill(P(`M${x - 7} ${y - 34}c-3-10 3-14 6-24 5 8 9 14 7 24z`)); }
  // 아무도 모르는 밤: 아래에 아이가 그린 작은 그림이 하나 붙어 있다
  if (end === 'alone') { g.save(); g.translate(62, 470); g.rotate(-0.09); g.fillStyle = '#fffaf0'; g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 8; g.fillRect(-48, -44, 104, 100); g.shadowBlur = 0; g.lineWidth = 4; g.lineCap = 'round'; g.strokeStyle = '#e8802a'; for (const d of ['M-26 14c0-24 46-24 46 0s-46 24-46 0M-22-4l-6-14 12 6M16-4l6-14-12 6M18 26c16 6 20-4 16-16']) g.stroke(P(d)); g.strokeStyle = '#3a4a7a'; for (const d of ['M34 6v24M34 14l-8 6M34 14l8 6M34 30l-6 12M34 30l6 12']) g.stroke(P(d)); g.beginPath(); g.arc(34, -2, 7, 0, TAU); g.stroke(); g.fillStyle = '#3a2a22'; for (const x of [-12, 6]) { g.beginPath(); g.arc(x, 10, 3, 0, TAU); g.fill(); } g.fillStyle = '#e2553f'; g.beginPath(); g.arc(4, -44, 6, 0, TAU); g.fill(); g.restore(); }
  if (end === 'fear') { g.strokeStyle = '#d8c79a'; g.lineWidth = 12; g.beginPath(); g.moveTo(0, 40); g.quadraticCurveTo(256, 96, 512, 34); g.stroke(); g.strokeStyle = '#a8935e'; g.lineWidth = 2; for (let i = 0; i < 40; i++) { const x = i * 13; g.beginPath(); g.moveTo(x, 40 + Math.sin(x / 512 * Math.PI) * 27 - 5); g.lineTo(x + 9, 40 + Math.sin(x / 512 * Math.PI) * 27 + 6); g.stroke(); } for (const x of [90, 210, 320, 430]) { const y = 44 + Math.sin(x / 512 * Math.PI) * 27; g.fillStyle = '#fffaf0'; g.fill(P(`M${x - 13} ${y}h26l-4 30 6 26-14 12-14-12 4-26z`)); } }
  paper(g, 512, 560); g.strokeStyle = 'rgba(70,40,24,.35)'; g.lineWidth = 10; g.strokeRect(5, 5, 502, 550);
  KEEP.set(key, c); return c;
}

// ---------------------------------------------------------------- 이레의 작은 그림 (320×200)
const ridge = (g, y, amp, col, s) => { seed = s; g.fillStyle = col; g.beginPath(); g.moveTo(0, 200); g.lineTo(0, y); let py = y; for (let x = 0; x <= 320; x += 20) { const ny = y + Math.sin(x / 46 + s) * amp + rnd(-amp, amp) * 0.4; g.quadraticCurveTo(x - 10, (py + ny) / 2 - 3, x, ny); py = ny; } g.lineTo(320, 200); g.fill(); };
// 옆모습의 범(그림자처럼)
const prowl = (g, x, y, s, col, stripe, flip = 1) => { g.save(); g.translate(x, y); g.scale(s * flip, s); g.fillStyle = col; g.fill(P('M-86 6c-10-20 2-38 26-40 34-4 62-2 88-6 8-14 28-22 42-12 4-7 11-8 14-3 1 5-1 9-3 11 9 8 13 16 11 23l-16 8c-12 4-19 7-25 14l2 40h12l4 9H34l-6-38C8 20-10 20-28 14l-14 28h12l3 9h-26c-5-7-3-14 1-22-8-10-12-20-12-27-16 14-34 8-40-6-5-13 2-24 11-24 6 0 8 8 3 11-5 5-4 13 4 15z')); g.strokeStyle = stripe; g.lineWidth = 5; g.lineCap = 'round'; for (const d of ['M-52-30l4 22M-34-34l5 26M-14-36l5 26M6-37l5 24M26-40l4 20M-74-4l8 8M44-20l5 12']) g.stroke(P(d)); g.fillStyle = '#ffe35a'; g.beginPath(); g.arc(79, -34, 3.4, 0, TAU); g.fill(); g.restore(); };
const CARD = [
  (g) => { g.fillStyle = grad(g, 0, 0, 0, 200, '#4a5f94', '#e59a86', '#ffd9a0'); g.fillRect(0, 0, 320, 200); g.fillStyle = '#fff0c4'; g.beginPath(); g.arc(238, 112, 20, 0, TAU); g.fill(); ridge(g, 118, 14, '#7f7aa0', 3); ridge(g, 146, 10, '#5a6a72', 5); g.fillStyle = '#3c5a48'; g.fillRect(0, 164, 320, 40); g.save(); g.translate(232, 150); g.fillStyle = '#8a5a3c'; g.fill(P('M-34 4c-2-16 10-20 30-20 12 0 18-3 24-14l6-16c8-2 13 2 12 9l-7 9c-3 14-7 22-15 27l-2 32h-5l-3-28h-26l-4 28h-5l-1-30z')); g.strokeStyle = '#6a4028'; g.lineWidth = 3; g.lineCap = 'round'; for (const d of ['M30-46c-2-12-8-18-14-26M24-58l-10 0M34-46c2-12 8-18 16-24M40-58l10 2']) g.stroke(P(d)); g.restore(); prowl(g, 92, 158, 0.72, '#e88a36', '#4a2418'); g.strokeStyle = '#6f9a64'; g.lineWidth = 3; for (let i = 0; i < 60; i++) { const x = rnd(0, 320); g.beginPath(); g.moveTo(x, 204); g.quadraticCurveTo(x, 186, x + rnd(-9, 9), rnd(160, 180)); g.stroke(); } },
  (g) => { g.fillStyle = grad(g, 0, 0, 0, 200, '#16224a', '#3a4a7c'); g.fillRect(0, 0, 320, 200); g.fillStyle = '#fdf3cc'; g.beginPath(); g.arc(64, 46, 18, 0, TAU); g.fill(); for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(255,255,255,${rnd(0.2, 0.8)})`; g.fillRect(rnd(0, 320), rnd(0, 90), 1.6, 1.6); } ridge(g, 110, 12, '#22305a', 8); g.fillStyle = '#171d36'; g.fillRect(0, 170, 320, 30); g.fillStyle = '#5a4634'; g.fillRect(150, 100, 140, 76); g.fillStyle = '#b99a62'; g.fill(P('M130 106c10-34 40-52 90-52s80 18 90 52c-50-10-130-10-180 0z')); glow(g, 222, 136, 80, '#ffcf6a99', '#ffcf6a00'); g.fillStyle = '#ffe3a0'; g.fillRect(192, 112, 60, 46); g.strokeStyle = '#6a4a30'; g.lineWidth = 3; for (const x of [192, 207, 222, 237, 252]) { g.beginPath(); g.moveTo(x, 112); g.lineTo(x, 158); g.stroke(); } g.beginPath(); g.moveTo(192, 135); g.lineTo(252, 135); g.stroke(); g.fillStyle = 'rgba(80,46,30,.75)'; g.fill(P('M208 158c0-22 4-30 12-31-3-12 14-12 11 0 8 2 12 10 12 31z')); g.strokeStyle = '#8a6a48'; g.lineWidth = 2; g.beginPath(); g.moveTo(286, 84); g.lineTo(286, 158); g.stroke(); for (let i = 0; i < 5; i++) { g.fillStyle = '#e8662a'; g.beginPath(); g.ellipse(286, 96 + i * 13, 8, 6.4, 0, 0, TAU); g.fill(); } prowl(g, 78, 166, 0.66, '#b8662a', '#25131a'); },
  (g) => { g.fillStyle = grad(g, 0, 0, 0, 200, '#3a2f62', '#a4566e', '#eb9a6a'); g.fillRect(0, 0, 320, 200); ridge(g, 100, 16, '#5a3f66', 2); ridge(g, 132, 12, '#3a3050', 6); g.fillStyle = '#c79a72'; g.fill(P('M150 200c10-30 60-34 70-52s-20-20-10-34l10-4c-4 16 34 18 24 42-8 18-30 28-32 48z')); g.fillStyle = '#251f38'; for (const x of [20, 60, 268, 300]) g.fill(P(`M${x} 196l14-84 14 84z`)); glow(g, 226, 140, 50, '#ffe08acc', '#ffb04a00'); g.fillStyle = '#d9465a'; g.fill(P('M196 178c0-22 6-30 14-30s14 8 14 30z')); g.fillStyle = '#f7d8b8'; g.beginPath(); g.arc(210, 140, 10, 0, TAU); g.fill(); g.fillStyle = '#2a1c20'; g.fill(P('M199 138c0-16 22-16 22 0-6-6-16-6-22 0zM219 140l7 16-6 1z')); g.fillStyle = '#ffd76a'; g.beginPath(); g.ellipse(230, 158, 6, 8, 0, 0, TAU); g.fill(); g.strokeStyle = '#4a3026'; g.lineWidth = 2; g.beginPath(); g.moveTo(220, 154); g.lineTo(230, 149); g.stroke(); prowl(g, 74, 180, 0.62, '#8a4a34', '#1c1424'); },
  (g) => { g.fillStyle = grad(g, 0, 0, 0, 200, '#8fc4d8', '#e6efcc'); g.fillRect(0, 0, 320, 200); ridge(g, 96, 14, '#8ab49a', 4); g.fillStyle = '#5a8a52'; g.fillRect(0, 142, 320, 60); for (const x of [26, 62, 280, 250]) { g.fillStyle = '#6a4a36'; g.fillRect(x, 60, 10, 92); g.fillStyle = '#3f7a50'; g.beginPath(); g.ellipse(x + 5, 54, 34, 26, 0, 0, TAU); g.fill(); } g.save(); g.translate(214, 164); g.fillStyle = '#56606e'; g.fill(P('M-42 8c0-28 84-28 84 0l-8-2-5-13-7 9-7-14-8 12-7-14-7 14-8-12-7 14-7-9-5 13z')); g.fill(P('M-42 8c0 20 84 20 84 0l-7 0-6 8-7-8-8 9-7-9-7 9-7-9-8 9-7-9-7 8-6-8z')); g.strokeStyle = '#c9d2dc'; g.lineWidth = 2; g.stroke(P('M-40 4c4-22 76-22 80 0')); g.restore(); prowl(g, 98, 160, 0.74, '#ee9438', '#4a2418'); },
  (g) => { g.fillStyle = grad(g, 0, 0, 0, 200, '#4a2a3a', '#c4442e', '#ffb04a'); g.fillRect(0, 0, 320, 200); ridge(g, 104, 18, '#6a2a30', 7); for (let i = 0; i < 9; i++) { const x = 170 + i * 18, h = rnd(46, 96); g.fillStyle = '#ff6a2a'; g.fill(P(`M${x - 18} 182c-10-${h * 0.6} 14-${h * 0.5} 16-${h} 10 20 26 ${h * 0.4} 18 ${h}z`)); g.fillStyle = '#ffd45a'; g.fill(P(`M${x - 8} 182c-4-${h * 0.3} 6-${h * 0.3} 8-${h * 0.6} 6 14 12 ${h * 0.3} 8 ${h * 0.6}z`)); } g.fillStyle = '#2a161e'; g.fillRect(0, 178, 320, 24); prowl(g, 92, 166, 0.74, '#e07a30', '#2c1218'); g.save(); g.translate(154, 152); g.fillStyle = '#c98a5a'; g.fill(P('M-10-2c-2-10 14-14 20-6 6 2 8 10 2 14-8 6-20 4-22-8z')); g.restore(); for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(255,${rnd(160, 230) | 0},90,${rnd(0.4, 1)})`; g.fillRect(rnd(0, 320), rnd(0, 170), 2, 2); } },
  (g) => { g.fillStyle = grad(g, 0, 0, 0, 200, '#a8c0cc', '#e9e2cc'); g.fillRect(0, 0, 320, 200); ridge(g, 88, 18, '#93a8a4', 9); g.fillStyle = '#6a7a62'; g.fill(P('M0 200v-46c60-20 120-16 160 0v46z')); g.fillStyle = '#7f7468'; g.fill(P('M206 200V96c30-12 70-14 114-6v110z')); g.save(); g.translate(262, 74); g.fillStyle = '#c9463a'; g.beginPath(); g.ellipse(0, 0, 30, 30, 0, 0, TAU); g.fill(); g.fillStyle = '#f6e8c4'; g.beginPath(); g.ellipse(0, 0, 23, 23, 0, 0, TAU); g.fill(); g.strokeStyle = '#3f7d78'; g.lineWidth = 5; g.stroke(P('M-12-8c8 8 16 8 24 0M-12 10c8-8 16-8 24 0')); g.restore(); g.strokeStyle = '#7a4a2e'; g.lineWidth = 6; g.lineCap = 'round'; g.stroke(P('M296 40l-22 22')); for (const y of [54, 82, 110]) { g.strokeStyle = '#5a4634'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(128, y + 26); g.lineTo(196, y); g.stroke(); g.fillStyle = '#3a4a5a'; g.fill(P(`M122 ${y + 28}l14-10 2 7z`)); g.fillStyle = '#fffaf0'; g.fill(P(`M196 ${y}l-14 1 4 6z`)); } prowl(g, 66, 156, 0.7, '#ee9438', '#4a2418', -1); },
  (g) => { g.fillStyle = grad(g, 0, 0, 0, 200, '#0c0a1c', '#2c1c4a', '#5a3466'); g.fillRect(0, 0, 320, 200); glow(g, 196, 10, 120, '#8a4affaa', '#8a4aff00'); g.strokeStyle = '#17101f'; g.lineWidth = 16; g.beginPath(); g.moveTo(196, 0); g.bezierCurveTo(186, 50, 210, 80, 198, 132); g.stroke(); g.strokeStyle = '#7a4ae0'; g.lineWidth = 2; for (let y = 4; y < 128; y += 9) { g.beginPath(); g.moveTo(188, y); g.lineTo(204, y + 8); g.stroke(); } ridge(g, 132, 12, '#1c1430', 5); g.fillStyle = '#120c20'; g.fillRect(0, 170, 320, 30); g.strokeStyle = 'rgba(140,100,240,.5)'; g.lineWidth = 1.6; for (let i = 0; i < 70; i++) { const x = rnd(0, 330), y = rnd(0, 180); g.beginPath(); g.moveTo(x, y); g.lineTo(x - 5, y + 16); g.stroke(); } for (const x of [24, 52, 286]) { glow(g, x, 158, 34, '#ffc85acc', '#ff8a2a00'); g.fillStyle = '#ffb03a'; g.fill(P(`M${x - 5} 162c-4-8 3-10 5-18 4 6 9 10 6 18z`)); g.fillStyle = '#4a2e22'; g.fillRect(x - 1.6, 162, 3.2, 20); } prowl(g, 118, 166, 0.82, '#e8862e', '#1a0f1c'); g.fillStyle = 'rgba(28,16,48,.72)'; g.fill(P('M44 176c-6-26 6-46 34-46 22-2 30 0 44-2l-8 24-12 6-4 26z')); },
];
const CARDS = [];
export function dayArt(n) {
  if (CARDS[n]) return CARDS[n];
  const [c, g] = can(640, 400); g.scale(2, 2); seed = 31 + n; CARD[n](g); g.setTransform(2, 0, 0, 2, 0, 0); paper(g, 320, 200, 0.05);
  return (CARDS[n] = c.toDataURL('image/webp', 0.9));
}

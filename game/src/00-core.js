/* 해무리뎐 · 바탕 도구: 난수, 캔버스, 팔레트, 도트 찍기 */
const TS = 16, MOVE_MS = 170;
const $ = (id) => document.getElementById(id);
const rand = Math.random;
const ri = (a, b) => a + Math.floor(rand() * (b - a + 1));
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

/* ================= 팔레트와 도트 도구 ================= */
const PAL = {
  k: '#1c1728', K: '#0d0a14',
  s: '#f6d2aa', S: '#dfa883',
  h: '#2e2539', H: '#54446a',
  w: '#f4efe3', W: '#cdc5b6',
  b: '#3f63ad', B: '#2a437f',
  y: '#f2c443', Y: '#c48f27',
  r: '#d8503f', R: '#9a2e2c',
  g: '#62a655', G: '#3e7c45',
  t: '#ad7842', T: '#7a522d',
  e: '#a3a8ad', E: '#6c7280',
  p: '#ee96a4', P: '#c96a80',
  c: '#57b8a8', C: '#34877f',
  a: '#d9f3ff', A: '#7cc0f2',
  m: '#6a4633', M: '#412a1e'
};

function mk(rows, swap) {
  const pal = swap ? Object.assign({}, PAL, swap) : PAL;
  const w = rows[0].length, h = rows.length, c = cv(w, h), g = c.getContext('2d');
  rows.forEach((row, y) => {
    if (row.length !== w) console.warn('도트 줄 길이 오류', y, row);
    for (let x = 0; x < w; x++) {
      const col = pal[row[x]];
      if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }
    }
  });
  return c;
}
function flipX(src) {
  const c = cv(src.width, src.height), g = c.getContext('2d');
  g.translate(src.width, 0); g.scale(-1, 1); g.drawImage(src, 0, 0);
  return c;
}
function tint(src, color) {
  const c = cv(src.width, src.height), g = c.getContext('2d');
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
  return c;
}
function outline(src, color) {
  const w = src.width, h = src.height, c = cv(w, h), g = c.getContext('2d');
  g.drawImage(src, 0, 0);
  const a = g.getImageData(0, 0, w, h).data, out = [];
  const op = (x, y) => x >= 0 && y >= 0 && x < w && y < h && a[(y * w + x) * 4 + 3] > 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!op(x, y) && (op(x - 1, y) || op(x + 1, y) || op(x, y - 1) || op(x, y + 1))) out.push(x, y);
  }
  g.fillStyle = color;
  for (let i = 0; i < out.length; i += 2) g.fillRect(out[i], out[i + 1], 1, 1);
  return c;
}
function pen(g) { return (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h); }; }
function blob(g, cx, cy, rx, ry, cols, r) {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy > 1) continue;
      const l = -dy * 0.8 - dx * 0.35 + (r ? (r() - 0.5) * 0.4 : 0);
      g.fillStyle = l > 0.4 ? cols[2] : l < -0.28 ? cols[0] : cols[1];
      g.fillRect(x, y, 1, 1);
    }
  }
}


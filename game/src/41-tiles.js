/* 해무리뎐 · 바닥 타일 그리기 */
let GR = { base: '#74b356', dark: '#62a04b', light: '#93cc6c', deep: '#4b8840' };
let WT = { base: '#4f93d6', dark: '#3d7cc0', light: '#a9d6f4', foam: '#c6e4f8' };

function drawGrass(g, ox, oy, r, flowers) {
  g.fillStyle = GR.base; g.fillRect(ox, oy, 16, 16);
  for (let i = 0; i < 6; i++) { g.fillStyle = GR.dark; g.fillRect(ox + (r() * 15 | 0), oy + (r() * 16 | 0), 2, 1); }
  for (let i = 0; i < 4; i++) { g.fillStyle = GR.light; g.fillRect(ox + (r() * 16 | 0), oy + (r() * 16 | 0), 1, 1); }
  if (r() < 0.4) {
    const x = ox + 2 + (r() * 10 | 0), y = oy + 4 + (r() * 9 | 0);
    g.fillStyle = GR.deep; g.fillRect(x, y, 1, 2); g.fillRect(x + 2, y, 1, 2); g.fillRect(x + 1, y + 1, 1, 1);
    g.fillStyle = GR.light; g.fillRect(x, y - 1, 1, 1); g.fillRect(x + 2, y - 1, 1, 1);
  }
  if (flowers) {
    const n = 2 + (r() * 2 | 0);
    for (let i = 0; i < n; i++) {
      const x = ox + 2 + (r() * 11 | 0), y = oy + 2 + (r() * 11 | 0), col = r() < 0.5 ? '#f7b7c8' : '#fff6e6';
      g.fillStyle = col; g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3);
      g.fillStyle = '#f2c443'; g.fillRect(x, y, 1, 1);
      g.fillStyle = GR.deep; g.fillRect(x, y + 2, 1, 1);
    }
  }
}
function isGrass(x, y) { const t = gtype(x, y); return t === 'grass' || t === 'flower'; }
function fringe(g, x, y, ox, oy, r) {
  const cols = [GR.base, GR.dark, GR.base, GR.light];
  const edge = (fn) => { for (let i = 0; i < 16; i++) { const q = r(), d = q < 0.45 ? 1 : q < 0.7 ? 2 : 0; if (d) { g.fillStyle = cols[r() * 4 | 0]; fn(i, d); } } };
  if (isGrass(x, y - 1)) edge((i, d) => g.fillRect(ox + i, oy, 1, d));
  if (isGrass(x, y + 1)) edge((i, d) => g.fillRect(ox + i, oy + 16 - d, 1, d));
  if (isGrass(x - 1, y)) edge((i, d) => g.fillRect(ox, oy + i, d, 1));
  if (isGrass(x + 1, y)) edge((i, d) => g.fillRect(ox + 16 - d, oy + i, d, 1));
}
function drawPath(g, ox, oy, r) {
  g.fillStyle = '#dcc08c'; g.fillRect(ox, oy, 16, 16);
  for (let i = 0; i < 5; i++) { g.fillStyle = '#cbab76'; g.fillRect(ox + (r() * 15 | 0), oy + (r() * 16 | 0), 2, 1); }
  for (let i = 0; i < 3; i++) { g.fillStyle = '#ead8aa'; g.fillRect(ox + (r() * 15 | 0), oy + (r() * 16 | 0), 2, 1); }
  if (r() < 0.5) { const x = ox + 2 + (r() * 11 | 0), y = oy + 2 + (r() * 11 | 0); g.fillStyle = '#b09060'; g.fillRect(x, y, 2, 1); g.fillStyle = '#f1e2bb'; g.fillRect(x, y - 1, 1, 1); }
}
function drawFarm(g, ox, oy, r) {
  g.fillStyle = '#9a6a42'; g.fillRect(ox, oy, 16, 16);
  for (let y = 0; y < 16; y += 4) {
    g.fillStyle = '#b07d52'; g.fillRect(ox, oy + y, 16, 1);
    g.fillStyle = '#7b5232'; g.fillRect(ox, oy + y + 3, 16, 1);
    for (let x = 2; x < 16; x += 4) if (r() < 0.8) { g.fillStyle = '#62a655'; g.fillRect(ox + x, oy + y + 1, 1, 2); g.fillStyle = '#93cc6c'; g.fillRect(ox + x + 1, oy + y + 1, 1, 1); g.fillRect(ox + x - 1, oy + y + 1, 1, 1); }
  }
}
function drawWater(g, x, y, ox, oy, r, frame) {
  g.fillStyle = WT.base; g.fillRect(ox, oy, 16, 16);
  for (let i = 0; i < 3; i++) {
    const wx = r() * 10 | 0, wy = 3 + (r() * 11 | 0), sh = frame ? 2 : 0;
    g.fillStyle = WT.light; g.fillRect(ox + wx + sh, oy + wy, 3, 1);
    g.fillStyle = WT.dark; g.fillRect(ox + wx + sh + 1, oy + wy + 1, 3, 1);
  }
  const land = (xx, yy) => { const t = gtype(xx, yy); return t !== 'water' && t !== 'bridge'; };
  if (y > 0 && land(x, y - 1)) {
    g.fillStyle = '#7d5f3c'; g.fillRect(ox, oy, 16, 2);
    g.fillStyle = '#5d4329'; g.fillRect(ox, oy + 2, 16, 1);
    g.fillStyle = WT.dark; g.fillRect(ox, oy + 3, 16, 1);
    for (let i = 0; i < 16; i++) if (r() < 0.55) { g.fillStyle = r() < 0.5 ? GR.dark : GR.base; g.fillRect(ox + i, oy, 1, 1); }
  }
  if (y < MH - 1 && land(x, y + 1)) {
    g.fillStyle = WT.foam;
    for (let i = 0; i < 16; i++) { if (r() < 0.75) g.fillRect(ox + i, oy + 15, 1, 1); if ((i + (frame ? 2 : 0)) % 4 === 0) g.fillRect(ox + i, oy + 14, 2, 1); }
  }
  g.fillStyle = WT.foam;
  if (x > 0 && land(x - 1, y)) for (let i = 0; i < 16; i++) if (r() < 0.6) g.fillRect(ox, oy + i, 1, 1);
  if (x < MW - 1 && land(x + 1, y)) for (let i = 0; i < 16; i++) if (r() < 0.6) g.fillRect(ox + 15, oy + i, 1, 1);
}
function drawBridge(g, ox, oy) {
  g.fillStyle = '#b88a54'; g.fillRect(ox + 1, oy, 14, 16);
  for (let y = 0; y < 16; y += 4) { g.fillStyle = '#d2a56c'; g.fillRect(ox + 2, oy + y, 12, 1); g.fillStyle = '#8f6a3e'; g.fillRect(ox + 1, oy + y + 3, 14, 1); }
  g.fillStyle = '#6a4526'; g.fillRect(ox, oy, 2, 16); g.fillRect(ox + 14, oy, 2, 16);
  g.fillStyle = '#946538'; g.fillRect(ox, oy, 1, 16); g.fillRect(ox + 14, oy, 1, 16);
}

/* ----- 새 바닥: 얼음, 진흙, 벼랑, 굴 구멍 ----- */
function drawIce(g, ox, oy, r) {
  g.fillStyle = '#cfe8f6'; g.fillRect(ox, oy, 16, 16);
  for (let i = 0; i < 3; i++) { g.fillStyle = '#b3d6ec'; g.fillRect(ox + (r() * 13 | 0), oy + (r() * 15 | 0), 3, 1); }
  for (let i = 0; i < 2; i++) { const x = ox + 1 + (r() * 11 | 0), y = oy + 1 + (r() * 12 | 0); g.fillStyle = '#ffffff'; g.fillRect(x, y + 1, 1, 1); g.fillRect(x + 1, y, 2, 1); }
}
function drawMud(g, ox, oy, r, frame) {
  g.fillStyle = '#5c4a36'; g.fillRect(ox, oy, 16, 16);
  for (let i = 0; i < 5; i++) { g.fillStyle = '#4a3b2b'; g.fillRect(ox + (r() * 14 | 0), oy + (r() * 15 | 0), 3, 1); }
  for (let i = 0; i < 3; i++) { g.fillStyle = '#75624a'; g.fillRect(ox + (r() * 14 | 0), oy + (r() * 15 | 0), 2, 1); }
  const bx = ox + 3 + (r() * 9 | 0), by = oy + 3 + (r() * 9 | 0);
  g.fillStyle = '#3a2e22'; g.fillRect(bx, by, frame ? 3 : 2, 2); g.fillStyle = '#8a7658'; g.fillRect(bx, by, 1, 1);
  if (r() < 0.4) { g.fillStyle = '#5f6e30'; g.fillRect(ox + (r() * 13 | 0), oy + (r() * 14 | 0), 2, 1); }
}
function drawCliff(g, x, y, ox, oy, r) {
  const snow = !!CUR.snow, top = snow ? '#eef4f8' : '#8d857a';
  g.fillStyle = '#5f574e'; g.fillRect(ox, oy, 16, 16);
  g.fillStyle = top; g.fillRect(ox, oy, 16, 4); g.fillStyle = snow ? '#cfdde6' : '#a39a8c'; g.fillRect(ox, oy + 3, 16, 1);
  g.fillStyle = '#4a433c'; g.fillRect(ox, oy + 9, 16, 1); g.fillRect(ox, oy + 15, 16, 1);
  const off = (x * 5 + y * 3) % 8;
  g.fillRect(ox + off, oy + 5, 1, 4); g.fillRect(ox + (off + 9) % 16, oy + 5, 1, 4); g.fillRect(ox + (off + 4) % 16, oy + 10, 1, 5); g.fillRect(ox + (off + 12) % 16, oy + 10, 1, 5);
  for (let i = 0; i < 3; i++) { g.fillStyle = '#756c61'; g.fillRect(ox + (r() * 14 | 0), oy + 5 + (r() * 9 | 0), 2, 1); }
}
function drawHole(g, ox, oy) {
  g.fillStyle = '#6a5238'; g.fillRect(ox + 2, oy + 4, 12, 9); g.fillRect(ox + 4, oy + 3, 8, 11);
  g.fillStyle = '#1c1728'; g.fillRect(ox + 4, oy + 5, 8, 7); g.fillRect(ox + 5, oy + 4, 6, 9);
  g.fillStyle = '#3a2b3a'; g.fillRect(ox + 5, oy + 5, 3, 1); g.fillStyle = '#8f7350'; g.fillRect(ox + 3, oy + 4, 2, 1); g.fillRect(ox + 11, oy + 12, 2, 1);
}

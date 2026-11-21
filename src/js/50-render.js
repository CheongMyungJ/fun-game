// ===== 던전 화면 그리기(캔버스) =====
const R = {
  cv: null, g: null, T: 30, cols: 11, rows: 9, dpr: 1,
  ent: new Map(),   // 캐릭터별 이동·공격 애니메이션 상태
  fx: [],           // 떠오르는 숫자, 화살 등
  until: 0, raf: 0, shakeUntil: 0, ox: 0, oy: 0, rar: [], top: {},
};
const MOVE_MS = 90;
const FX_COLOR = { dmg: '#f4efe0', crit: '#f2c14e', hurt: '#ff7b72', heal: '#7ed36f', miss: '#9aa3b5', warn: '#ff9a3c' };

function initRender() {
  R.cv = document.getElementById('cv');
  R.g = R.cv.getContext('2d');
  const cs = getComputedStyle(document.documentElement);
  R.rar = [0, 1, 2, 3, 4].map(i => cs.getPropertyValue('--r' + i).trim() || '#fff');
  R.bg = cs.getPropertyValue('--bg').trim() || '#12161f';
  for (const k in ART) R.top[k] = Math.max(0, ART[k].findIndex(row => /[^.]/.test(row)));
}

// 화면 크기에 맞춰 보이는 칸 수를 정한다(칸 크기는 도트의 정수배)
function fitCanvas() {
  const box = document.getElementById('view');
  if (!box || !box.clientWidth) return;
  const w = box.clientWidth, h = box.clientHeight;
  R.dpr = Math.min(3, window.devicePixelRatio || 1);
  R.T = w >= 500 ? 40 : 30;
  let cols = Math.min(15, Math.floor(w / R.T)), rows = Math.min(13, Math.floor(h / R.T));
  if (cols % 2 === 0) cols--;
  if (rows % 2 === 0) rows--;
  R.cols = Math.max(7, cols); R.rows = Math.max(5, rows);
  R.cv.style.width = R.cols * R.T + 'px';
  R.cv.style.height = R.rows * R.T + 'px';
  R.cv.width = Math.round(R.cols * R.T * R.dpr);
  R.cv.height = Math.round(R.rows * R.T * R.dpr);
}

// 다음 몇 프레임 동안 애니메이션을 돌린다
function kick(ms) {
  R.until = Math.max(R.until, performance.now() + (ms || 700));
  if (!R.raf) R.raf = requestAnimationFrame(frame);
}
function frame() {
  R.raf = 0;
  draw();
  if (performance.now() < R.until) R.raf = requestAnimationFrame(frame);
}

function entState(id, x, y) {
  let a = R.ent.get(id);
  if (!a) { a = { fx: x, fy: y, tx: x, ty: y, t0: 0, lunge: null, flash: 0 }; R.ent.set(id, a); }
  return a;
}
function entPos(id, x, y, now) {
  const a = entState(id, x, y);
  const at = () => { const p = Math.min(1, (now - a.t0) / MOVE_MS); return [a.fx + (a.tx - a.fx) * p, a.fy + (a.ty - a.fy) * p]; };
  if (a.tx !== x || a.ty !== y) {
    const c = at();
    const jump = Math.abs(a.tx - x) + Math.abs(a.ty - y) > 2;   // 멀리 뛰면 미끄러지지 않고 바로
    a.fx = jump ? x : c[0]; a.fy = jump ? y : c[1]; a.tx = x; a.ty = y; a.t0 = now;
  }
  let [px, py] = at();
  if (a.lunge) {
    const p = (now - a.lunge.t0) / 140;
    if (p >= 1) a.lunge = null;
    else { const k = Math.sin(p * Math.PI) * 0.32; px += a.lunge.dx * k; py += a.lunge.dy * k; }
  }
  return { x: px, y: py, flash: now - a.flash < 110 };
}
function lunge(id, x, y, tx, ty) {
  const a = entState(id, x, y);
  a.lunge = { dx: Math.sign(tx - x), dy: Math.sign(ty - y), t0: performance.now() };
}
function flash(id) { const a = R.ent.get(id); if (a) a.flash = performance.now(); }
function fxNum(x, y, text, kind) {
  // 같은 칸에 숫자가 겹치면 조금씩 위로 쌓는다
  const n = R.fx.filter(f => f.type === 'num' && f.x === x && f.y === y && performance.now() - f.t0 < 250).length;
  R.fx.push({ type: 'num', x, y, text: String(text), kind, t0: performance.now(), dur: 750, lift: n * 0.32 });
}

function draw() {
  const r = S && S.run, g = R.g;
  if (!r || !g) return;
  const now = performance.now(), T = R.T * R.dpr, u = T / 10;
  const t = r.map.t, seen = r.map.seen, theme = themeOf(r.floor);
  g.imageSmoothingEnabled = false;
  g.fillStyle = R.bg;
  g.fillRect(0, 0, R.cv.width, R.cv.height);

  const hp = entPos('hero', r.px, r.py, now);
  let camX = hp.x, camY = hp.y;
  if (now < R.shakeUntil) { camX += (Math.random() - 0.5) * 0.14; camY += (Math.random() - 0.5) * 0.14; }
  const ox = Math.round((R.cols / 2 - 0.5 - camX) * T), oy = Math.round((R.rows / 2 - 0.5 - camY) * T);
  R.ox = ox / R.dpr; R.oy = oy / R.dpr;
  const x0 = Math.floor(camX - R.cols / 2) - 1, y0 = Math.floor(camY - R.rows / 2) - 1;
  const wall = wallSprite(theme);

  // 1) 바닥과 벽
  for (let y = y0; y <= y0 + R.rows + 2; y++) for (let x = x0; x <= x0 + R.cols + 2; x++) {
    if (!inMap(x, y)) continue;
    const i = idx(x, y);
    if (!seen[i]) continue;
    const px = ox + x * T, py = oy + y * T;
    if (t[i] === 0) { g.drawImage(wall, px, py, T, T); continue; }
    g.fillStyle = theme[1];
    g.fillRect(px, py, T, T);
    g.fillStyle = theme[2];
    g.fillRect(px, py + T - u, T, u);            // 칸 경계
    g.fillRect(px + T - u, py, u, T);
    const hsh = ((x * 73856093) ^ (y * 19349663)) >>> 0;
    if (hsh % 4 === 0) g.fillRect(px + (2 + (hsh >> 4) % 5) * u, py + (2 + (hsh >> 8) % 5) * u, u * 2, u);
  }
  // 2) 바닥 위 물건
  for (const o of r.objs) {
    if (!seen[idx(o.x, o.y)]) continue;
    const px = ox + o.x * T, py = oy + o.y * T;
    if (o.t === 'loot') {
      g.globalAlpha = 0.38; g.fillStyle = R.rar[o.it.rar];
      g.fillRect(px + u, py + u, T - 2 * u, T - 2 * u);
      g.globalAlpha = 1;
      g.drawImage(SPR[itemBase(o.it).icon], px + u, py + u, T - 2 * u, T - 2 * u);
    } else {
      const k = o.t === 'chest' ? (o.open ? 'chest_open' : 'chest') : o.t === 'fountain' ? (o.used ? 'fountain_dry' : 'fountain') : o.t;
      g.drawImage(SPR[k], px, py, T, T);
    }
  }
  // 3) 지금 보이지 않는 곳은 어둡게
  g.fillStyle = 'rgba(12,15,22,0.6)';
  for (let y = y0; y <= y0 + R.rows + 2; y++) for (let x = x0; x <= x0 + R.cols + 2; x++) {
    if (inMap(x, y) && seen[idx(x, y)] && !VIS[idx(x, y)]) g.fillRect(ox + x * T, oy + y * T, T, T);
  }
  // 4) 몬스터
  const alive = new Set(['hero']);
  for (const m of r.mons) {
    alive.add(m.id);
    if (!VIS[idx(m.x, m.y)]) continue;
    const p = entPos(m.id, m.x, m.y, now);
    const size = m.boss ? T * 1.6 : m.elite ? T * 1.15 : T;
    const px = ox + p.x * T + (T - size) / 2, py = oy + p.y * T + (T - size);
    if (m.charge) {   // 강타 예고: 주변 네 칸이 위험
      g.fillStyle = `rgba(224,82,77,${0.28 + 0.18 * Math.sin(now / 90)})`;
      for (const [dx, dy] of DIRS) if (walkable(m.x + dx, m.y + dy)) g.fillRect(ox + (m.x + dx) * T, oy + (m.y + dy) * T, T, T);
    }
    if (m.elite) { g.fillStyle = 'rgba(242,193,78,0.3)'; g.fillRect(ox + p.x * T + u, oy + p.y * T + 7 * u, T - 2 * u, 3 * u); }
    const flip = r.px < m.x;
    g.drawImage((p.flash ? SPR_WHITE : flip ? SPR_FLIP : SPR)[m.spr], px, py, size, size);
    if (m.boss) g.drawImage(SPR.crown, px, py + (R.top[m.spr] - 10) * size / 10, size, size);
    if (m.charge) drawText(g, '!', ox + (p.x + 0.5) * T, py - u * 2, T * 0.8, FX_COLOR.warn);
    if (!m.boss && m.hp < m.mhp) {
      const bx = ox + p.x * T + u, by = oy + p.y * T - u * 0.5;
      g.fillStyle = '#14121c'; g.fillRect(bx, by, T - 2 * u, u * 1.4);
      g.fillStyle = m.elite ? '#f2c14e' : '#e0524d'; g.fillRect(bx, by, (T - 2 * u) * Math.max(0, m.hp / m.mhp), u * 1.4);
    }
  }
  for (const id of R.ent.keys()) if (!alive.has(id)) R.ent.delete(id);
  // 5) 영웅
  {
    const px = ox + hp.x * T, py = oy + hp.y * T;
    if (r.guard > 0) { g.strokeStyle = '#7fe0e0'; g.lineWidth = u; g.strokeRect(px + u / 2, py + u / 2, T - u, T - u); }
    g.drawImage((hp.flash ? SPR_WHITE : r.face < 0 ? SPR_FLIP : SPR).hero, px, py, T, T);
    if (r.poison > 0) { g.fillStyle = '#7ed36f'; g.fillRect(px + 7 * u, py, u * 2, u * 2); }
  }
  // 6) 효과
  for (let i = R.fx.length - 1; i >= 0; i--) {
    const f = R.fx[i], p = (now - f.t0) / f.dur;
    if (p >= 1) { R.fx.splice(i, 1); continue; }
    if (f.type === 'num') {
      g.globalAlpha = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
      const big = f.kind === 'crit' || f.kind === 'hurt';
      drawText(g, f.text, ox + (f.x + 0.5) * T, oy + (f.y + 0.25 - f.lift - p * 0.7) * T, T * (big ? 0.6 : 0.46), FX_COLOR[f.kind] || '#fff');
      g.globalAlpha = 1;
    } else if (f.type === 'shot') {
      g.globalAlpha = 1 - p;
      g.strokeStyle = '#c07cff'; g.lineWidth = u * 1.5;
      g.beginPath();
      g.moveTo(ox + (f.x + 0.5) * T, oy + (f.y + 0.5) * T);
      g.lineTo(ox + (f.x2 + 0.5) * T, oy + (f.y2 + 0.5) * T);
      g.stroke();
      g.globalAlpha = 1;
    } else if (f.type === 'puff') {
      g.globalAlpha = 1 - p;
      g.fillStyle = '#f4efe0';
      for (let k = 0; k < 4; k++) {
        const a = k * Math.PI / 2 + 0.6, d = (0.15 + p * 0.45) * T;
        g.fillRect(ox + (f.x + 0.5) * T + Math.cos(a) * d - u, oy + (f.y + 0.5) * T + Math.sin(a) * d - u, u * 2, u * 2);
      }
      g.globalAlpha = 1;
    } else if (f.type === 'ring') {
      g.globalAlpha = 1 - p;
      g.strokeStyle = '#f4efe0'; g.lineWidth = u;
      const d = (0.6 + p * 0.9) * T;
      g.strokeRect(ox + (f.x + 0.5) * T - d, oy + (f.y + 0.5) * T - d, d * 2, d * 2);
      g.globalAlpha = 1;
    }
  }
  drawMinimap(g, r);
}

function drawText(g, text, x, y, size, color) {
  g.font = `${Math.round(size)}px "Do Hyeon", "Apple SD Gothic Neo", sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = Math.max(2, size / 6); g.strokeStyle = '#14121c'; g.lineJoin = 'round';
  g.strokeText(text, x, y);
  g.fillStyle = color;
  g.fillText(text, x, y);
}

function drawMinimap(g, r) {
  const s = 2 * R.dpr, w = MW * s, h = MH * s, mx = R.cv.width - w - 4 * R.dpr, my = 4 * R.dpr;
  const t = r.map.t, seen = r.map.seen;
  g.fillStyle = 'rgba(12,15,22,0.72)';
  g.fillRect(mx - s, my - s, w + 2 * s, h + 2 * s);
  for (let i = 0; i < MW * MH; i++) {
    if (!seen[i] || t[i] !== 1) continue;
    g.fillStyle = VIS[i] ? '#9aa3b5' : '#4d566a';
    g.fillRect(mx + (i % MW) * s, my + ((i / MW) | 0) * s, s, s);
  }
  for (const o of r.objs) {
    if (!seen[idx(o.x, o.y)]) continue;
    const c = o.t === 'stairs' ? '#f2c14e' : o.t === 'loot' ? R.rar[o.it.rar] : o.t === 'chest' && !o.open ? '#ff9a3c' : null;
    if (c) { g.fillStyle = c; g.fillRect(mx + o.x * s - s / 2, my + o.y * s - s / 2, s * 2, s * 2); }
  }
  g.fillStyle = '#e0524d';
  for (const m of r.mons) if (VIS[idx(m.x, m.y)]) g.fillRect(mx + m.x * s, my + m.y * s, s, s);
  g.fillStyle = '#ffffff';
  g.fillRect(mx + r.px * s - s / 2, my + r.py * s - s / 2, s * 2, s * 2);
}

// 캔버스에서 누른 위치 → 지도 칸
function tileAt(clientX, clientY) {
  const b = R.cv.getBoundingClientRect();
  return [Math.floor((clientX - b.left - R.ox) / R.T), Math.floor((clientY - b.top - R.oy) / R.T)];
}

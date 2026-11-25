/* 해무리뎐 · 그리기 */

let S = 2, VW = 11, VH = 11, plateY = 6;
const wcan = cv(16, 16), wctx = wcan.getContext('2d');
const lcan = cv(16, 16), lctx = lcan.getContext('2d');
const cam = { x: 0, y: 0 };
let shake = 0, shakeAmp = 3, hitStop = 0, fontReady = false, hudDirty = true;

function lunge(e) {
  if (e.atkT <= 0) return [0, 0];
  const d = DIRS[e.atkDir], k = e.atkT > 90 ? 4 : 1;
  return [d[0] * k, d[1] * k];
}
function playerSprite() {
  const set = SPR.player[p.dir];
  if (!p.moving || p.mt / p.md >= 0.5) return set.stand;
  return p.step % 2 === 0 ? set.a : set.b;
}
function drawEntity(e) {
  let spr, oy = -2, ox = 0, flip = false;
  if (e.kind === 'player') spr = playerSprite();
  else if (e.kind === 'npc') { spr = e.spr; if (e.moving && e.mt / e.md < 0.5) oy -= 1; }
  else {
    const def = e.def;
    spr = e.spr; flip = e.face < 0 && !def.human;
    if (def.float) oy = -5 + Math.round(Math.sin((time + e.seed * 40) / 260) * 2);
    else if (e.moving) oy -= Math.round(Math.abs(Math.sin(e.mt / e.md * Math.PI)) * (def.big ? 2 : 3));
    else if (Math.floor((time + e.seed * 50) / 420) % 2) oy += 1;
    if (e.kbT > 0) { const k = e.kbT / 130; ox += Math.round(e.kbx * 4 * k); oy += Math.round(e.kby * 4 * k); }
  }
  const l = lunge(e); ox += l[0]; oy += l[1];
  const bx = Math.round(e.fx * TS - cam.x), by = Math.round(e.fy * TS - cam.y);
  if (e.kind === 'player' && e.dead) {
    wctx.save(); wctx.globalAlpha = Math.max(0.25, 1 - e.deadT / 1500);
    wctx.translate(bx + 8, by + 12); wctx.rotate(Math.PI / 2 * Math.min(1, e.deadT / 300));
    wctx.drawImage(spr, -8, -spr.height + 6); wctx.restore();
    return;
  }
  if (e.def && e.def.big) wctx.drawImage(SPR.shadowBig, bx - 4, by + 9); else wctx.drawImage(SPR.shadow, bx + 2, by + 11);
  const x = bx + ox + Math.round((TS - spr.width) / 2), y = by + TS - spr.height + oy;
  const img = e.flash > 0 ? flashOf(spr, e.kind === 'player' ? '#ff8f80' : '#ffffff') : spr;
  if (e.kind === 'player' && hidden()) wctx.globalAlpha = 0.5;
  if (flip) { wctx.save(); wctx.translate(x + spr.width, y); wctx.scale(-1, 1); wctx.drawImage(img, 0, 0); wctx.restore(); }
  else wctx.drawImage(img, x, y);
  if (e.kind === 'player') {
    if (p.mask && p.dir !== 'up' && e.flash <= 0) {          // 쓴 탈이 얼굴에 보인다
      const f = SPR.maskFace[p.mask];
      if (p.dir === 'down') wctx.drawImage(f.down, x + 3, y + 8); else if (p.dir === 'right') wctx.drawImage(f.right, x + 6, y + 8); else wctx.drawImage(f.left, x + 5, y + 8);
    }
    if (e.atkT <= 0 && inv.eq.w) {          // 쉬고 있을 때는 든 무기가 보인다
      const b = ITEMS[inv.eq.w.base], h = handSprite(b.wt, b.hand || b.ico[1]);
      wctx.drawImage(e.flash > 0 ? flashOf(h, '#ff8f80') : h, x + { down: -3, up: 11, right: 10, left: -1 }[e.dir], y + 8);
    }
    wctx.globalAlpha = 1;
    if (p.chill > 0) { wctx.fillStyle = '#bfe0fa'; wctx.fillRect(x + 3, y + 21, 3, 2); wctx.fillRect(x + 10, y + 21, 3, 2); wctx.fillRect(x + 7, y + 22, 2, 1); }
    if (p.poison > 0) { wctx.fillStyle = '#9fe08f'; const q = Math.floor(time / 160) % 3; wctx.fillRect(x + 3 + q * 4, y + 2 - q, 2, 2); wctx.fillRect(x + 11 - q * 3, y + 5 - q, 1, 1); }
    if (p.parryT > 0) { wctx.fillStyle = '#bfe0fa'; wctx.fillRect(x + 1, y + 6, 1, 14); wctx.fillRect(x + 14, y + 6, 1, 14); }
  } else if (e.kind === 'mob') {
    if (e.stun > 0) { wctx.fillStyle = '#ffe27a'; const a = time / 120; for (let i = 0; i < 3; i++) wctx.fillRect(Math.round(bx + 7 + Math.cos(a + i * 2.1) * 6), Math.round(y - 2 + Math.sin(a + i * 2.1) * 2), 2, 2); }
    if (e.root > 0 || e.slow > 0) { wctx.fillStyle = e.root > 0 ? '#9aa0a8' : '#8fb8ff'; wctx.fillRect(bx + 2, by + 13, 12, 1); wctx.fillRect(bx + 4, by + 14, 8, 1); }
  }
}
function label(str, cx, y, color, size) {
  size = size || 12;
  ctx.font = size + 'px Galmuri11, monospace';
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  const w = Math.ceil(ctx.measureText(str).width), x = Math.round(clamp(cx - w / 2, 2, el.canvas.width - w - 2)), o = size >= 24 ? 2 : 1;
  y = Math.round(y);
  ctx.fillStyle = '#14101e';
  ctx.fillText(str, x - o, y); ctx.fillText(str, x + o, y); ctx.fillText(str, x, y - o); ctx.fillText(str, x, y + o);
  if (o === 2) { ctx.fillText(str, x - o, y - o); ctx.fillText(str, x + o, y - o); ctx.fillText(str, x - o, y + o); ctx.fillText(str, x + o, y + o); }
  ctx.fillStyle = color; ctx.fillText(str, x, y);
}
/* 바닥에 깔리는 기술: 물든 칸(결계·저승꽃·울림)과 놓인 물건(북). 사람과 요괴 아래에 그린다 */
function drawGroundFx(f) {
  const k = f.t / f.d;
  if (f.type === 'prop') { wctx.drawImage(f.spr, Math.round(f.x * TS + 8 - f.spr.width / 2 - cam.x), Math.round(f.y * TS + 14 - f.spr.height - cam.y) - (time - (f.hop || -999) < 120 ? 2 : 0)); return; }
  const long = f.d > 800, a = long ? (0.2 + 0.06 * Math.sin(time / 170)) * Math.min(1, (1 - k) / 0.12) : 0.34 * (1 - k);
  wctx.fillStyle = 'rgba(' + f.col + ',' + Math.max(0, a).toFixed(2) + ')';
  for (const q of f.tiles) wctx.fillRect(q[0] * TS - cam.x, q[1] * TS - cam.y, 16, 16);
  if (!f.edge) return;
  if (!f.set) { f.set = new Set(); f.tiles.forEach((q) => f.set.add(q[0] + ',' + q[1])); }
  wctx.fillStyle = 'rgba(' + f.col + ',' + (0.5 + 0.3 * Math.sin(time / 120)).toFixed(2) + ')';
  for (const q of f.tiles) {
    const x = q[0] * TS - cam.x, y = q[1] * TS - cam.y, has = (dx, dy) => f.set.has((q[0] + dx) + ',' + (q[1] + dy));
    if (!has(0, -1)) wctx.fillRect(x, y, 16, 1); if (!has(0, 1)) wctx.fillRect(x, y + 15, 16, 1);
    if (!has(-1, 0)) wctx.fillRect(x, y, 1, 16); if (!has(1, 0)) wctx.fillRect(x + 15, y, 1, 16);
  }
}
function drawFx(f) {
  const k = f.t / f.d;
  if (f.type === 'wait' || f.type === 'field' || f.type === 'prop') return;
  if (f.type === 'got') {
    const x = Math.round(f.e.fx * TS - cam.x), y = Math.round(f.e.fy * TS - cam.y - 28 - Math.min(1, k * 5) * 6);
    if (k > 0.8) wctx.globalAlpha = (1 - k) / 0.2;
    wctx.drawImage(f.ico, x, y); wctx.globalAlpha = 1;
  } else if (f.type === 'slash') {
    const d = DIRS[f.dir], ph = Math.min(3, Math.floor(k * 4));
    const cx = Math.round(f.e.fx * TS + 8 - cam.x), cy = Math.round(f.e.fy * TS + 5 - cam.y);
    if (ph === 3) wctx.globalAlpha = 0.7;
    wctx.drawImage(SPR.slash[f.trail][f.dir][ph], cx - 23 + d[0] * 5, cy - 23 + d[1] * 5);
    if (f.wide) wctx.drawImage(SPR.slash[f.trail][f.dir][ph], cx - 23 + d[0] * 12, cy - 23 + d[1] * 12);
    wctx.globalAlpha = 1;
    if (k < 0.7) {
      const an = BASE_ANG[f.dir] - SLASH_SPAN + SLASH_SPAN * 2 * Math.min(1, k / 0.55), ca = Math.cos(an), sa = Math.sin(an);
      for (let i = 4; i <= 15; i++) {
        const w = i > 9 ? 3 : i > 6 ? 2 : 1;
        wctx.fillStyle = i > 13 ? f.blade[2] : i > 6 ? f.blade[1] : f.blade[0];
        wctx.fillRect(Math.round(cx + d[0] * 2 + ca * i) - (w >> 1), Math.round(cy + d[1] * 2 + sa * i) - (w >> 1), w, w);
      }
    }
  } else if (f.type === 'spin') {
    const cx = Math.round(f.e.fx * TS + 8 - cam.x), cy = Math.round(f.e.fy * TS + 5 - cam.y), far = f.big ? 16 : 6;
    ['right', 'down', 'left', 'up'].forEach((dn, i) => {
      const kk = (k - i * 0.15) / 0.55;
      if (kk < 0 || kk >= 1) return;
      const d = DIRS[dn];
      wctx.drawImage(SPR.slash[f.trail][dn][Math.min(3, Math.floor(kk * 4))], cx - 23 + d[0] * far, cy - 23 + d[1] * far);
    });
    const rr = (f.big ? 20 : 12) + k * (f.big ? 26 : 16);
    for (let a = 0; a < 48; a++) {
      if (a % 6 === 5) continue;
      const an = a / 48 * Math.PI * 2 + k * 5;
      wctx.fillStyle = a % 4 === 0 ? '#ffffff' : (a % 2 ? '#a9d6f4' : '#dff1fc');
      wctx.fillRect(Math.round(cx + Math.cos(an) * rr), Math.round(cy + 2 + Math.sin(an) * rr * 0.72), 2, k < 0.6 ? 2 : 1);
    }
  } else if (f.type === 'ring') {
    const cx = Math.round(f.e.fx * TS + 8 - cam.x), cy = Math.round(f.e.fy * TS + 6 - cam.y), rr = 9 + Math.sin(k * Math.PI) * 3;
    wctx.fillStyle = f.col;
    for (let a = 0; a < 28; a++) { if ((a + Math.floor(time / 90)) % 3 === 0) continue; const an = a / 28 * Math.PI * 2; wctx.fillRect(Math.round(cx + Math.cos(an) * rr), Math.round(cy + Math.sin(an) * rr), 1, 1); }
  } else if (f.type === 'dash') {
    wctx.fillStyle = 'rgba(255,255,255,' + (0.7 * (1 - k)).toFixed(2) + ')';
    for (let i = 0; i <= 8; i++) { const t = i / 8, x = (f.x0 + (f.x1 - f.x0) * t) * TS + 8 - cam.x, y = (f.y0 + (f.y1 - f.y0) * t) * TS + 4 - cam.y; wctx.fillRect(Math.round(x) - 3, Math.round(y) - 1 + (i % 2) * 4, 6, 1); wctx.fillRect(Math.round(x) - 2, Math.round(y) + 6, 4, 1); }
  } else if (f.type === 'hawk') {
    const tx = f.m.fx * TS + 8 - cam.x, ty = f.m.fy * TS - cam.y, x = Math.round(tx - 40 * (1 - k)), y = Math.round(ty - 46 * (1 - k) * (1 - k));
    wctx.fillStyle = '#5a3a22'; wctx.fillRect(x - 5, y - 1, 4, 2); wctx.fillRect(x + 1, y - 1, 4, 2); wctx.fillRect(x - 1, y, 2, 3);
    wctx.fillStyle = '#f2c443'; wctx.fillRect(x, y + 3, 1, 1);
  } else if (f.type === 'zap') {
    wctx.fillStyle = k < 0.5 ? '#ffffff' : '#a9d6f4';
    for (let i = 0; i <= 10; i++) { const t = i / 10; wctx.fillRect(Math.round(f.x0 + (f.x1 - f.x0) * t - cam.x), Math.round(f.y0 + (f.y1 - f.y0) * t - cam.y + Math.sin(i * 2 + time / 30) * 2), 2, 2); }
  } else if (f.type === 'blast') {
    const x = f.x * TS - cam.x, y = f.y * TS - cam.y, q = Math.round(k * 6);
    wctx.fillStyle = f.mine ? (k < 0.4 ? '#ffffff' : '#bfe0fa') : (k < 0.4 ? '#fff1a8' : '#ff8a3c');
    wctx.fillRect(x + 6 - q, y + 6 - q, 4 + q * 2, 4 + q * 2 > 16 ? 16 : 2); wctx.fillRect(x + 7, y + 1 - q, 2, 14 + q); wctx.fillRect(x + 1 - q, y + 7, 14 + q * 2, 2);
    if (k < 0.5) { wctx.fillStyle = '#ffffff'; wctx.fillRect(x + 5, y + 5, 6, 6); }
  } else if (f.type === 'impact') {
    const x = Math.round(f.x - cam.x), y = Math.round(f.y - cam.y);
    const L = Math.round((f.big ? 6 : 4) + k * (f.big ? 9 : 6)), w = k < 0.5 ? 3 : 1, D = Math.round(L * 0.62);
    wctx.fillStyle = '#ffb347';
    for (let i = 2; i <= D; i++) { wctx.fillRect(x - i, y - i, 1, 1); wctx.fillRect(x + i, y - i, 1, 1); wctx.fillRect(x - i, y + i, 1, 1); wctx.fillRect(x + i, y + i, 1, 1); }
    wctx.fillStyle = k < 0.4 ? '#ffffff' : '#fff1a8';
    wctx.fillRect(x - L, y - (w >> 1), L * 2 + 1, w); wctx.fillRect(x - (w >> 1), y - L, w, L * 2 + 1);
    if (k < 0.5) { wctx.fillStyle = '#ffffff'; wctx.fillRect(x - 2, y - 2, 5, 5); }
  } else if (f.type === 'puff') {
    wctx.fillStyle = k < 0.5 ? '#ffffff' : '#cfd6e2';
    const q = Math.round(2 + k * 9), x = Math.round(f.x - cam.x), y = Math.round(f.y - cam.y), s = k < 0.6 ? 3 : 2;
    [[-q, -q / 2], [q, -q / 2], [-q / 2, q / 2], [q / 2, q / 2], [0, -q], [0, 0]].forEach((v) => wctx.fillRect(Math.round(x + v[0]), Math.round(y + v[1]), s, s));
  } else if (f.type === 'heal' || f.type === 'levelup') {
    const cx = f.e.fx * TS + 8 - cam.x, cy = f.e.fy * TS + 10 - cam.y;
    wctx.fillStyle = f.type === 'heal' ? '#8fe28a' : '#ffe27a';
    for (let i = 0; i < 6; i++) {
      const an = i / 6 * Math.PI * 2 + k * 4, rr = f.type === 'heal' ? 9 : 8 + k * 8;
      const x = Math.round(cx + Math.cos(an) * rr), y = Math.round(cy - k * 16 + Math.sin(an) * 3 - (i % 2) * 5);
      wctx.fillRect(x, y - 1, 1, 3); wctx.fillRect(x - 1, y, 3, 1);
    }
  }
}
function drawShot(s) {
  const x = Math.round(s.x - cam.x), y = Math.round(s.y - cam.y);
  if (s.kind === 'arrow') {
    wctx.fillStyle = '#e9e2d2'; wctx.fillRect(x - (s.dx ? 5 : 0), y - (s.dy ? 5 : 0), s.dx ? 9 : 1, s.dy ? 9 : 1);
    wctx.fillStyle = '#f2c443'; wctx.fillRect(x + s.dx * 4 - (s.dx ? 0 : 1), y + s.dy * 4 - (s.dy ? 0 : 1), s.dx ? 2 : 3, s.dy ? 2 : 3);
    wctx.fillStyle = 'rgba(255,255,255,.5)'; wctx.fillRect(x - s.dx * 9, y - s.dy * 9, 2, 2);
  } else if (s.kind === 'bolt') {
    wctx.fillStyle = '#2a437f'; wctx.fillRect(x - 3, y - 3, 6, 6); wctx.fillStyle = '#a9d6f4'; wctx.fillRect(x - 2, y - 2, 4, 4); wctx.fillStyle = '#ffffff'; wctx.fillRect(x - 1, y - 1, 2, 2);
    wctx.fillStyle = 'rgba(169,214,244,.6)'; wctx.fillRect(x - s.dx * 6 - 1, y - s.dy * 6 - 1, 3, 3);
  } else if (s.kind === 'charm') {
    wctx.fillStyle = '#7a3a12'; wctx.fillRect(x - 3, y - 4, 6, 8); wctx.fillStyle = '#f2c443'; wctx.fillRect(x - 2, y - 3, 4, 6); wctx.fillStyle = '#d8503f'; wctx.fillRect(x - 1, y - 2, 2, 1); wctx.fillRect(x - 1, y, 2, 2);
    wctx.fillStyle = '#ff8a3c'; wctx.fillRect(x - 1 + Math.round(Math.sin(time / 40) * 2), y + 4, 2, 2);
  } else if (s.kind === 'mud') {
    wctx.fillStyle = '#3a2b14'; wctx.fillRect(x - 3, y - 3, 7, 7); wctx.fillStyle = '#8a6a3c'; wctx.fillRect(x - 2, y - 2, 5, 5); wctx.fillStyle = '#b89a5a'; wctx.fillRect(x - 2, y - 2, 2, 2);
  } else {
    wctx.fillStyle = 'rgba(255,255,255,.55)'; wctx.fillRect(x - s.dx * 5 - 1, y - s.dy * 5 - 1, 2, 2);
    wctx.fillStyle = '#33343f'; wctx.fillRect(x - 2, y - 2, 5, 5); wctx.fillStyle = '#9aa0a8'; wctx.fillRect(x - 1, y - 1, 3, 3); wctx.fillStyle = '#e4e8ec'; wctx.fillRect(x - 1, y - 1, 2, 1);
  }
}
function draw() {
  if (!CUR) return;
  const vwp = VW * TS, vhp = VH * TS, mwp = MW * TS, mhp = MH * TS;
  cam.x = mwp <= vwp ? Math.round((mwp - vwp) / 2) : Math.round(clamp(p.fx * TS + 8 - vwp / 2, 0, mwp - vwp));
  cam.y = mhp <= vhp ? Math.round((mhp - vhp) / 2) : Math.round(clamp(p.fy * TS + 8 - vhp / 2, 0, mhp - vhp));
  const dark = CUR.dark != null ? CUR.dark : Math.max(CUR.shade || 0, darkness(clock)), dusk = CUR.dark != null ? 0 : duskiness(clock);
  if (shake > 0) { cam.x += Math.round((rand() - 0.5) * 2 * shakeAmp); cam.y += Math.round((rand() - 0.5) * 2 * shakeAmp); }

  wctx.fillStyle = CUR.cave ? '#17131f' : '#1d3320'; wctx.fillRect(0, 0, vwp, vhp);
  wctx.drawImage(ground[Math.floor(time / 520) % 2], -cam.x, -cam.y);
  for (const h of hazards) {          // 곧 터질 자리
    if (h.x < 0) continue;
    const k = h.t / h.delay, x = h.x * TS - cam.x, y = h.y * TS - cam.y;
    wctx.fillStyle = h.mine ? 'rgba(160,210,255,' + (0.18 + 0.3 * k).toFixed(2) + ')' : 'rgba(255,70,40,' + (0.2 + 0.35 * k).toFixed(2) + ')';
    wctx.fillRect(x, y, 16, 16);
    wctx.fillStyle = h.mine ? '#dff1fc' : (k > 0.75 && Math.floor(time / 60) % 2 ? '#ffffff' : '#ff8a3c');
    const q = Math.round(7 * (1 - k));
    wctx.fillRect(x + q, y + q, 16 - q * 2, 1); wctx.fillRect(x + q, y + 15 - q, 16 - q * 2, 1); wctx.fillRect(x + q, y + q, 1, 16 - q * 2); wctx.fillRect(x + 15 - q, y + q, 1, 16 - q * 2);
  }
  for (const t of traps) {
    const x = t.x * TS - cam.x, y = t.y * TS - cam.y;
    wctx.fillStyle = '#33343f'; wctx.fillRect(x + 3, y + 6, 10, 5); wctx.fillStyle = '#9aa0a8';
    for (let i = 0; i < 4; i++) { wctx.fillRect(x + 4 + i * 2 + (i > 1 ? 1 : 0), y + 5, 1, 2); wctx.fillRect(x + 4 + i * 2 + (i > 1 ? 1 : 0), y + 10, 1, 2); }
    wctx.fillStyle = '#f2c443'; wctx.fillRect(x + 7, y + 8, 2, 1);
  }
  for (const f of fx) if (f.type === 'field' || f.type === 'prop') drawGroundFx(f);
  for (const it of items) {
    const bob = Math.round(Math.sin(it.t / 220) * 1.2), ix = it.x * TS - cam.x, iy = it.y * TS - cam.y;
    let spr = SPR.coin;
    if (it.type === 'use') spr = it.use === 'herb' ? SPR.herb : USES[it.use].ico();
    else if (it.type === 'mat') spr = SPR.mat[MATS[it.mat].ico];
    else if (it.type === 'gear') spr = gearIco(it.gear);
    else if (it.type === 'mask') spr = SPR.mask[it.mask];
    wctx.drawImage(SPR.shadow, ix + 2, iy + 11);
    wctx.drawImage(spr, ix + 8 - (spr.width >> 1), iy + 12 - spr.height + bob);
  }
  const list = [];
  for (const o of objects) {
    if (o.px + o.spr.width < cam.x || o.px > cam.x + vwp || o.py + o.spr.height < cam.y || o.py > cam.y + vhp) continue;
    list.push({ y: o.sortY, o: o });
  }
  for (const e of [p].concat(npcs, mobs)) {
    if (e.fx * TS < cam.x - 40 || e.fx * TS > cam.x + vwp + 24 || e.fy * TS < cam.y - 24 || e.fy * TS > cam.y + vhp + 48) continue;
    list.push({ y: (Math.max(e.fy, e.y) + 1) * TS - 1, e: e });
  }
  if (inv.pal && inv.pals[inv.pal]) list.push({ y: pal.y + TS - 2, pal: true });
  list.sort((a, b) => a.y - b.y);
  for (const d of list) {
    if (d.o) wctx.drawImage(d.o.lit && dark > 0.35 ? d.o.lit : d.o.spr, d.o.px - cam.x, d.o.py - cam.y);
    else if (d.pal) drawPal();
    else drawEntity(d.e);
  }
  for (const it of items) {          // 장비와 탈은 등급 빛깔의 빛기둥으로 알린다
    if (it.type !== 'gear' && it.type !== 'mask' && !it.shine) continue;
    const g = it.type === 'gear' ? ITEMS[it.gear.base].g : it.type === 'mask' ? MASKS[it.mask].g : 1;
    const rgb = GRADES[g].rgb, fl = 0.8 + Math.sin(it.t / 160) * 0.2, ix = it.x * TS - cam.x, iy = it.y * TS - cam.y;
    for (let i = 0; i < 8; i++) {
      const a = (0.62 - i * 0.07) * fl;
      wctx.fillStyle = 'rgba(' + rgb + ',' + a.toFixed(3) + ')'; wctx.fillRect(ix + 5, iy - 4 - i * 6, 6, 6);
      wctx.fillStyle = 'rgba(255,255,255,' + (a * 0.9).toFixed(3) + ')'; wctx.fillRect(ix + 7, iy - 4 - i * 6, 2, 6);
    }
    for (let k = 0; k < 3; k++) {
      const sx = ix + 8 + Math.round(Math.cos(it.t / 300 + k * 2.1) * 7), sy = iy - 4 - Math.round((it.t / 40 + k * 14) % 38);
      wctx.fillStyle = 'rgb(' + rgb + ')'; wctx.fillRect(sx - 1, sy, 3, 1); wctx.fillRect(sx, sy - 1, 1, 3);
      wctx.fillStyle = '#ffffff'; wctx.fillRect(sx, sy, 1, 1);
    }
  }
  for (const a of allies) {          // 불러낸 넋
    const x = Math.round(a.x + 8 - cam.x), y = Math.round(a.y + Math.sin(time / 200) * 2 - cam.y);
    if (a.big) {          // 신장: 금빛 투구를 쓴 큰 넋
      wctx.fillStyle = '#7a3a12'; wctx.fillRect(x - 6, y - 8, 12, 14); wctx.fillStyle = '#f2c443'; wctx.fillRect(x - 5, y - 7, 10, 5); wctx.fillStyle = '#d8503f'; wctx.fillRect(x - 1, y - 11, 2, 4);
      wctx.fillStyle = '#d9f3ff'; wctx.fillRect(x - 4, y - 2, 8, 7); wctx.fillStyle = '#1c1728'; wctx.fillRect(x - 3, y, 2, 1); wctx.fillRect(x + 1, y, 2, 1);
      wctx.fillStyle = '#7cc0f2'; wctx.fillRect(x - 2, y + 5, 4, 3); wctx.fillRect(x - 1, y + 8, 2, 2); wctx.fillStyle = '#fff1a8'; wctx.fillRect(x + 7, y - 9, 1, 16); wctx.fillRect(x + 6, y - 10, 3, 2);
      continue;
    }
    wctx.fillStyle = '#2a437f'; wctx.fillRect(x - 4, y - 4, 8, 8); wctx.fillStyle = '#a9d6f4'; wctx.fillRect(x - 3, y - 3, 6, 6); wctx.fillStyle = '#ffffff'; wctx.fillRect(x - 2, y - 2, 4, 3);
    wctx.fillStyle = '#1c1728'; wctx.fillRect(x - 2, y - 1, 1, 1); wctx.fillRect(x + 1, y - 1, 1, 1); wctx.fillStyle = '#a9d6f4'; wctx.fillRect(x - 1, y + 4, 2, 2); wctx.fillRect(x, y + 6, 1, 1);
  }
  if (fishing.on) {          // 낚시찌
    const bx = fishing.x * TS + 8 - cam.x, by = fishing.y * TS + 8 - cam.y + (fishing.bite > 0 ? 2 : Math.round(Math.sin(time / 300))), px0 = p.fx * TS + 8 - cam.x, py0 = p.fy * TS - 2 - cam.y;
    wctx.fillStyle = 'rgba(244,239,227,.8)';
    for (let i = 1; i < 8; i++) wctx.fillRect(Math.round(px0 + (bx - px0) * i / 8), Math.round(py0 + (by - py0) * i / 8 + Math.sin(i / 8 * Math.PI) * 3), 1, 1);
    wctx.fillStyle = '#f4efe3'; wctx.fillRect(bx - 1, by - 2, 3, 2); wctx.fillStyle = '#d8503f'; wctx.fillRect(bx - 1, by, 3, 2);
    if (fishing.bite > 0) { wctx.fillStyle = '#ffffff'; const q = 3 + Math.floor(time / 80) % 3; wctx.fillRect(bx - q - 1, by + 1, 2, 1); wctx.fillRect(bx + q, by + 1, 2, 1); wctx.fillRect(bx - 1, by + 3, 3, 1); }
  }
  for (const s of shots) drawShot(s);
  for (const f of fx) drawFx(f);
  for (const q of parts) { wctx.fillStyle = q.c; wctx.fillRect(Math.round(q.x - cam.x), Math.round(q.y - cam.y), q.s, q.s); }
  drawWeather(vwp, vhp);

  if (dusk > 0.01) { wctx.fillStyle = 'rgba(255,128,48,' + (0.2 * dusk).toFixed(3) + ')'; wctx.fillRect(0, 0, vwp, vhp); }
  if (dark > 0.01) {
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, vwp, vhp);
    lctx.fillStyle = (CUR.cave ? 'rgba(6,6,20,' : 'rgba(10,14,52,') + (0.74 * dark + (CUR.cave ? 0.14 : 0)).toFixed(3) + ')';
    lctx.fillRect(0, 0, vwp, vhp);
    lctx.globalCompositeOperation = 'destination-out';
    const ls = lights.slice();
    ls.push({ x: p.fx * TS + 8, y: p.fy * TS + 2, r: p.light + (CUR.cave ? 14 : 0) });
    for (const m of mobs) if (m.def.float || m.def.glow) ls.push({ x: m.fx * TS + 8, y: m.fy * TS, r: m.def.big ? 44 : 24, glow: m.def.glow || '120,190,255' });
    for (const a of allies) ls.push({ x: a.x + 8, y: a.y, r: 22, glow: '150,200,255' });
    for (const it of items) if (it.type === 'gear' || it.type === 'mask') ls.push({ x: it.x * TS + 8, y: it.y * TS - 4, r: 26, glow: GRADES[it.type === 'gear' ? ITEMS[it.gear.base].g : MASKS[it.mask].g].rgb });
    for (const h of hazards) if (h.x >= 0) ls.push({ x: h.x * TS + 8, y: h.y * TS + 8, r: 14 });
    const flick = 1 + Math.sin(time / 130) * 0.03;
    for (const L of ls) {
      const x = L.x - cam.x, y = L.y - cam.y, rr = L.r * flick;
      if (x < -rr || y < -rr || x > vwp + rr || y > vhp + rr) continue;
      const g = lctx.createRadialGradient(x, y, 2, x, y, rr);
      g.addColorStop(0, 'rgba(0,0,0,0.95)'); g.addColorStop(0.55, 'rgba(0,0,0,0.6)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g; lctx.fillRect(x - rr, y - rr, rr * 2, rr * 2);
    }
    wctx.drawImage(lcan, 0, 0);
    wctx.globalCompositeOperation = 'lighter';
    for (const L of ls) {
      if (!L.glow) continue;
      const x = L.x - cam.x, y = L.y - cam.y, rr = L.r * 0.8;
      if (x < -rr || y < -rr || x > vwp + rr || y > vhp + rr) continue;
      const g = wctx.createRadialGradient(x, y, 1, x, y, rr);
      g.addColorStop(0, 'rgba(' + L.glow + ',' + (0.3 * dark).toFixed(3) + ')'); g.addColorStop(1, 'rgba(' + L.glow + ',0)');
      wctx.fillStyle = g; wctx.fillRect(x - rr, y - rr, rr * 2, rr * 2);
    }
    wctx.globalCompositeOperation = 'source-over';
  }
  if (p.dead) { wctx.fillStyle = 'rgba(8,6,18,' + Math.min(0.8, p.deadT / 1600).toFixed(3) + ')'; wctx.fillRect(0, 0, vwp, vhp); }
  if (fade.mode) { const k = Math.min(1, fade.t / fade.d); wctx.fillStyle = 'rgba(8,6,18,' + (fade.mode === 'out' ? k : 1 - k).toFixed(3) + ')'; wctx.fillRect(0, 0, vwp, vhp); }

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(wcan, 0, 0, vwp * S, vhp * S);
  if (!fontReady) return;

  /* 이름표와 체력 막대 */
  for (const n of npcs) {
    const x = (n.fx * TS + 8 - cam.x) * S, y = (n.fy * TS + TS - n.spr.height - 6 - cam.y) * S, mark = questMark(n.id);
    label(n.name, x, y, '#ffe9a0');
    if (mark) label(mark, x, y - 14 - Math.round(Math.abs(Math.sin(time / 300)) * 4), mark === '!' ? '#f2c443' : '#9fe08f', 24);
  }
  let boss = null;
  for (const m of mobs) {
    if (m.def.boss) { boss = m; continue; }
    if (!m.aggro && m.hp >= m.mhp) continue;
    const x = (m.fx * TS + 8 - cam.x) * S, y = (m.fy * TS + TS - m.def.h - 6 - cam.y) * S;
    label(m.name, x, y - 6, m.def.elite ? '#ffd23f' : '#ffffff');
    const bw = (m.def.big ? 22 : 14) * S;
    ctx.fillStyle = '#14101e'; ctx.fillRect(Math.round(x - bw / 2) - 1, y - 3, bw + 2, 5);
    ctx.fillStyle = '#e0503f'; ctx.fillRect(Math.round(x - bw / 2), y - 2, Math.max(0, Math.round(bw * m.hp / m.mhp)), 3);
  }
  if (fishing.on && fishing.bite > 0) label('!', (p.fx * TS + 8 - cam.x) * S, (p.fy * TS - 14 - cam.y) * S, '#ffd23f', 24);
  for (const f of floats) {
    const k = f.t / f.d, x = (f.x - cam.x) * S, y = (f.y - cam.y) * S - (1 - Math.pow(1 - k, 3)) * 16 * S;
    ctx.globalAlpha = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
    label(f.text, x, y, f.color, f.size);
    ctx.globalAlpha = 1;
  }
  /* 시각, 의뢰, 찜한 장비 */
  const idx = sijin(), W = el.canvas.width;
  const tstr = HANJA[idx] + ' ' + SIJIN[idx] + '시 · ' + CUR.name + (zodiacHour() ? ' · ' + ANIMALS[idx] + '의 시간!' : CUR.deep ? ' · 남은 요괴 ' + mobs.length : ' · ' + TERMS[termIdx()]);
  ctx.font = '12px Galmuri11, monospace';
  const fit = (s) => (ctx.measureText(s).width > W - 44 && s.indexOf(' · ') > 0 ? s.slice(0, s.lastIndexOf(' · ')) : s);          // 좁은 화면에서는 뒷말을 줄인다
  const lines = [fit(tstr), fit('◆ ' + questText())], pin = pinText();
  if (pin) lines.push(fit('◇ ' + pin));
  const bw = Math.min(W - 12, Math.max.apply(null, lines.map((s) => ctx.measureText(s).width)) + 30), ph = 6 + lines.length * 16, py = plateY;
  ctx.fillStyle = 'rgba(20,16,30,.72)'; ctx.fillRect(6, py, Math.ceil(bw), ph);
  ctx.fillStyle = '#c8a24a'; ctx.fillRect(6, py, Math.ceil(bw), 1); ctx.fillRect(6, py + ph - 1, Math.ceil(bw), 1);
  ctx.fillStyle = dark > 0.5 ? '#cfe0ff' : '#f2c443';
  ctx.fillRect(14, py + 7, 8, 8); ctx.fillStyle = 'rgba(20,16,30,.72)';
  if (dark > 0.5) ctx.fillRect(17, py + 7, 5, 5); else { ctx.fillRect(14, py + 7, 2, 2); ctx.fillRect(20, py + 7, 2, 2); ctx.fillRect(14, py + 13, 2, 2); ctx.fillRect(20, py + 13, 2, 2); }
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = zodiacHour() ? '#ffd23f' : '#f1e9d2'; ctx.fillText(lines[0], 28, py + 16);
  ctx.fillStyle = '#ffe9a0'; ctx.fillText(lines[1], 13, py + 32);
  if (pin) { ctx.fillStyle = '#9fe08f'; ctx.fillText(lines[2], 13, py + 48); }
  if (boss) {          // 지킴이 체력
    const bwid = Math.min(W - 40, 300), bx = Math.round((W - bwid) / 2), by = el.canvas.height - 26;
    label(boss.name, W / 2, by - 4, boss.rage ? '#ff7a6b' : '#ffd23f');
    ctx.fillStyle = '#14101e'; ctx.fillRect(bx - 2, by, bwid + 4, 10);
    ctx.fillStyle = '#c8a24a'; ctx.fillRect(bx - 1, by + 1, bwid + 2, 8);
    ctx.fillStyle = '#14101e'; ctx.fillRect(bx, by + 2, bwid, 6);
    ctx.fillStyle = boss.rage ? '#ff7a6b' : '#d8503f'; ctx.fillRect(bx, by + 2, Math.max(0, Math.round(bwid * boss.hp / boss.mhp)), 6);
  }
  drawSsi(); drawYut(); drawGig();
}

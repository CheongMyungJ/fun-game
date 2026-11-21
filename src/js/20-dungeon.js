// ===== 던전: 층 생성, 시야, 길찾기 =====
const idx = (x, y) => y * MW + x;
const inMap = (x, y) => x >= 0 && y >= 0 && x < MW && y < MH;
const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const isBossFloor = f => f % 5 === 0;

let VIS = new Uint8Array(MW * MH);   // 지금 보이는 칸(저장하지 않고 매 턴 다시 계산)

function pickMonType(floor) {
  const c = [];
  let tot = 0;
  for (const k in MONSTERS) {
    const m = MONSTERS[k];
    if (m.from > floor) continue;
    const age = floor - m.from;
    const w = Math.max(0.2, 1 - age / 18);   // 오래된 몬스터는 점점 덜 나온다
    c.push([k, w]); tot += w;
  }
  let x = rnd() * tot;
  for (const [k, w] of c) { x -= w; if (x <= 0) return k; }
  return c[0][0];
}

function makeMon(k, floor, x, y, elite) {
  const d = MONSTERS[k], s = monScale(floor) * 1.15, rs = scaleF(floor);
  const m = {
    id: S.uid++, k, name: (elite ? '정예 ' : '') + d.name, spr: d.spr, x, y,
    mhp: Math.round(d.hp * s * (elite ? 2.2 : 1)), hp: 0,
    atk: d.atk * s * (elite ? 1.3 : 1), def: d.def * s,
    xp: d.xp * rs * (elite ? 3 : 1), gold: d.xp * 0.7 * rs * (0.7 + rnd() * 0.6) * (elite ? 3 : 1),
    awake: false,
  };
  m.hp = m.mhp;
  for (const f of ['range', 'erratic', 'slow', 'poison', 'dodge']) if (d[f]) m[f] = d[f];
  if (elite) m.elite = true;
  return m;
}

function bossDef(floor) {
  const n = floor / 5 - 1, cyc = Math.floor(n / BOSSES.length);
  const d = BOSSES[n % BOSSES.length];
  return { d, cyc, name: BOSS_PREFIX[Math.min(cyc, BOSS_PREFIX.length - 1)] + d.name };
}
function makeBoss(floor, x, y) {
  const { d, cyc, name } = bossDef(floor), s = monScale(floor) * (1 + 0.1 * cyc), rs = scaleF(floor);
  const m = {
    id: S.uid++, k: 'boss', boss: true, name, spr: d.spr, x, y,
    mhp: Math.round(d.hp * s), hp: 0, atk: d.atk * s, def: d.def * s,
    xp: 45 * rs, gold: 60 * rs, awake: false, cd: 2, nextSummon: 0.66,
  };
  m.hp = m.mhp;
  for (const f of ['range', 'summon', 'enrage']) if (d[f]) m[f] = d[f];
  return m;
}

// 너비 우선 탐색. pass(i) 가 참인 칸으로만 퍼진다
function bfs(sx, sy, pass) {
  const n = MW * MH;
  const dist = new Int16Array(n).fill(-1), prev = new Int16Array(n).fill(-1), order = new Int16Array(n);
  let h = 0, tl = 0;
  const s = idx(sx, sy);
  dist[s] = 0; order[tl++] = s;
  while (h < tl) {
    const c = order[h++], cx = c % MW, cy = (c / MW) | 0;
    for (const [dx, dy] of DIRS) {
      const nx = cx + dx, ny = cy + dy;
      if (!inMap(nx, ny)) continue;
      const ni = idx(nx, ny);
      if (dist[ni] >= 0 || !pass(ni)) continue;
      dist[ni] = dist[c] + 1; prev[ni] = c; order[tl++] = ni;
    }
  }
  return { dist, prev, order, count: tl };
}
// from 에서 to 로 가는 최단 경로의 첫 걸음 [dx, dy]
function firstStep(prev, from, to) {
  let c = to;
  while (prev[c] !== from) { c = prev[c]; if (c < 0) return null; }
  return [c % MW - from % MW, ((c / MW) | 0) - ((from / MW) | 0)];
}

function genFloor(floor) {
  const t = new Array(MW * MH).fill(0);   // 0 벽, 1 바닥
  const rooms = [];
  const want = ri(6, 9);
  for (let n = 0; n < 300 && rooms.length < want; n++) {
    const w = ri(4, 8), h = ri(3, 6), x = ri(1, MW - w - 1), y = ri(1, MH - h - 1);
    if (rooms.some(r => x < r.x + r.w + 2 && x + w + 2 > r.x && y < r.y + r.h + 2 && y + h + 2 > r.y)) continue;
    rooms.push({ x, y, w, h, cx: x + (w >> 1), cy: y + (h >> 1) });
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) t[idx(xx, yy)] = 1;
  }
  const dig = (x0, y0, x1, y1) => {   // ㄱ자 통로
    let x = x0, y = y0;
    const hx = () => { while (x !== x1) { t[idx(x, y)] = 1; x += x < x1 ? 1 : -1; } };
    const vy = () => { while (y !== y1) { t[idx(x, y)] = 1; y += y < y1 ? 1 : -1; } };
    if (rnd() < 0.5) { hx(); vy(); } else { vy(); hx(); }
    t[idx(x, y)] = 1;
  };
  for (let i = 1; i < rooms.length; i++) {
    let best = 0, bd = 1e9;
    for (let j = 0; j < i; j++) {
      const d = Math.abs(rooms[i].cx - rooms[j].cx) + Math.abs(rooms[i].cy - rooms[j].cy);
      if (d < bd) { bd = d; best = j; }
    }
    dig(rooms[i].cx, rooms[i].cy, rooms[best].cx, rooms[best].cy);
  }
  for (let k = 0; k < 2; k++) {   // 길이 하나뿐이지 않도록 통로를 조금 더
    const a = pick(rooms), b = pick(rooms);
    if (a !== b) dig(a.cx, a.cy, b.cx, b.cy);
  }

  const start = rooms[0], px = start.cx, py = start.cy;
  const d0 = bfs(px, py, i => t[i] === 1).dist;
  let far = rooms[rooms.length - 1], fd = -1;
  for (const r of rooms) { const d = d0[idx(r.cx, r.cy)]; if (r !== start && d > fd) { fd = d; far = r; } }

  const used = new Set([idx(px, py)]);
  const spot = room => {
    for (let n = 0; n < 60; n++) {
      const x = ri(room.x, room.x + room.w - 1), y = ri(room.y, room.y + room.h - 1), i = idx(x, y);
      if (!used.has(i)) { used.add(i); return { x, y }; }
    }
    return null;
  };
  const others = rooms.filter(r => r !== start);
  const objs = [{ t: 'stairs', x: far.cx, y: far.cy }];
  used.add(idx(far.cx, far.cy));

  const mons = [];
  const boss = isBossFloor(floor);
  if (boss) { const p = spot(far); if (p) mons.push(makeBoss(floor, p.x, p.y)); }
  const count = boss ? 4 : Math.min(14, 5 + Math.floor(floor / 3)) + ri(0, 2);
  for (let n = 0; n < count; n++) {
    const p = spot(pick(others));
    if (!p) continue;
    mons.push(makeMon(pickMonType(floor), floor, p.x, p.y, floor >= 3 && rnd() < 0.06));
  }
  const chests = (rnd() < 0.75 ? 1 : 0) + (rnd() < 0.3 ? 1 : 0);
  for (let n = 0; n < chests; n++) { const p = spot(pick(others)); if (p) objs.push({ t: 'chest', x: p.x, y: p.y }); }
  if (rnd() < 0.3) { const p = spot(pick(others)); if (p) objs.push({ t: 'fountain', x: p.x, y: p.y }); }

  return { map: { t, seen: new Array(MW * MH).fill(0) }, px, py, mons, objs };
}

// 벽에 막히지 않고 보이는가(브레젠험 직선)
function los(t, x0, y0, x1, y1) {
  const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx - dy, x = x0, y = y0;
  for (;;) {
    if (x === x1 && y === y1) return true;
    if ((x !== x0 || y !== y0) && t[idx(x, y)] === 0) return false;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
  }
}

function updateFov() {
  const r = S.run, t = r.map.t, seen = r.map.seen;
  VIS = new Uint8Array(MW * MH);
  for (let dy = -FOV_R; dy <= FOV_R; dy++) for (let dx = -FOV_R; dx <= FOV_R; dx++) {
    if (dx * dx + dy * dy > FOV_R * FOV_R + FOV_R) continue;
    const x = r.px + dx, y = r.py + dy;
    if (!inMap(x, y) || t[idx(x, y)] === 0) continue;
    if (los(t, r.px, r.py, x, y)) VIS[idx(x, y)] = 1;
  }
  // 보이는 바닥에 붙은 벽도 함께 보이게
  const walls = [];
  for (let i = 0; i < MW * MH; i++) {
    if (!VIS[i]) continue;
    seen[i] = 1;
    const x = i % MW, y = (i / MW) | 0;
    for (let yy = y - 1; yy <= y + 1; yy++) for (let xx = x - 1; xx <= x + 1; xx++) {
      if (inMap(xx, yy) && t[idx(xx, yy)] === 0) walls.push(idx(xx, yy));
    }
  }
  for (const w of walls) { VIS[w] = 1; seen[w] = 1; }
}

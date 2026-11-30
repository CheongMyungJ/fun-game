/* 룰렛 디펜스 — 지형 생성과 길찾기
 * 전장(COLS × ROWS)을 0.5칸짜리 격자로 나눠 통행 불가 지형을 기록하고,
 * 성문까지의 최단 비용 지도를 만들어 몬스터가 지형에 맞는 최적 경로로 움직이게 한다. */
(function (root) {
  'use strict';
  const RD = root.RD;
  const W = RD.COLS, H = RD.ROWS, G = 2, GW = W * G, GH = H * G, CS = 1 / G;
  const K = { rock: 1, tree: 2, water: 3, wall: 4, cliff: 5, barricade: 6 };
  RD.TERRAIN = K;
  RD.GRID = { G, GW, GH, CS };
  const idx = (gx, gy) => gy * GW + gx;
  const inb = (gx, gy) => gx >= 0 && gy >= 0 && gx < GW && gy < GH;
  const NB = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  const nav = (RD.nav = {});

  nav.cellOf = function (x, y) {
    const gx = Math.floor(x * G), gy = Math.floor(y * G);
    return inb(gx, gy) ? idx(gx, gy) : -1;
  };
  /* 통행 불가 여부. 전장 위쪽(적 진입 구역)과 성문 아래는 비어 있는 것으로 본다. */
  nav.blockedAt = function (map, x, y, ign) { // ign: 바리케이드를 없는 셈 친다 (부수고 지나가는 적용)
    if (x < 0 || x >= W) return y >= 0 && y < H;
    if (y < 0 || y >= H) return false;
    const k = map.blk[idx(Math.floor(x * G), Math.floor(y * G))];
    return k !== 0 && !(ign && k === K.barricade);
  };
  nav.terrainAt = function (map, x, y) {
    const i = nav.cellOf(x, y);
    const t = { blocked: i < 0 || map.blk[i] !== 0, swamp: i >= 0 && !!map.swamp[i], high: i >= 0 && !!map.high[i], spot: null };
    for (const s of map.spots) if ((s.x - x) * (s.x - x) + (s.y - y) * (s.y - y) <= 0.45 * 0.45) t.spot = s.type;
    return t;
  };
  /* 두 점 사이가 막힘 없이 트여 있는가 (pad = 몸통 여유) */
  nav.los = function (map, x0, y0, x1, y1, pad, ign) {
    const dx = x1 - x0, dy = y1 - y0, d = Math.sqrt(dx * dx + dy * dy);
    if (d < 1e-6) return !nav.blockedAt(map, x0, y0, ign);
    const n = Math.ceil(d / 0.14), nx = (-dy / d) * (pad || 0), ny = (dx / d) * (pad || 0);
    for (let i = 0; i <= n; i++) {
      const x = x0 + (dx * i) / n, y = y0 + (dy * i) / n;
      if (nav.blockedAt(map, x, y, ign)) return false;
      if (pad && (nav.blockedAt(map, x + nx, y + ny, ign) || nav.blockedAt(map, x - nx, y - ny, ign))) return false;
    }
    return true;
  };
  const swampOn = (map, x0, y0, x1, y1) => {
    const d = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(d / 0.2));
    for (let i = 0; i <= n; i++) { const c = nav.cellOf(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n); if (c >= 0 && map.swamp[c]) return true; }
    return false;
  };

  /* ───────── 지형 생성 ───────── */
  function build(id, rng) {
    const m = { id, blk: new Uint8Array(GW * GH), swamp: new Uint8Array(GW * GH), high: new Uint8Array(GW * GH),
      spots: [], entrances: [], gates: [], open: false, goal: null, cost: null };
    const R = (a, b) => a + rng() * (b - a);
    const set = (gx, gy, k) => { if (inb(gx, gy)) m.blk[idx(gx, gy)] = k; };
    const rect = (k, gx0, gy0, gx1, gy1) => { for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++) set(gx, gy, k); };
    const blob = (k, cx, cy, r, flag) => {
      const ph = rng() * 6.28, a1 = R(0.12, 0.26), a2 = R(0.06, 0.16);
      for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) {
        const x = (gx + 0.5) * CS - cx, y = (gy + 0.5) * CS - cy, ang = Math.atan2(y, x);
        const rr = r * (1 + a1 * Math.sin(ang * 2 + ph) + a2 * Math.sin(ang * 3 + ph * 2));
        if (x * x + y * y <= rr * rr) { if (flag) m[flag][idx(gx, gy)] = 1; else set(gx, gy, k); }
      }
    };
    const topE = (x) => m.entrances.push({ x, y: -0.5, gx: Math.max(0, Math.min(GW - 1, Math.floor(x * G))), gy: 0 });
    const sideE = (left, y) => m.entrances.push({ x: left ? -0.5 : W + 0.5, y, gx: left ? 0 : GW - 1, gy: Math.floor(y * G) });
    let clearTop = true;

    switch (id) {
      case 'marsh': {
        blob(K.water, R(1.2, 2.2), R(2.8, 3.9), R(0.75, 1.0));
        blob(K.water, R(5.8, 6.8), R(4.0, 5.4), R(0.75, 1.0));
        blob(K.water, R(3.1, 4.7), R(6.5, 7.4), R(0.7, 0.95));
        for (let i = 0; i < 4; i++) blob(0, R(1, 7), R(1.6, 8), R(1.0, 1.5), 'swamp');
        for (let i = 0; i < 2; i++) blob(K.tree, R(1, 7), R(1.8, 8), R(0.4, 0.55));
        topE(R(1.2, 1.9)); topE(R(3.6, 4.4)); topE(R(6.1, 6.8)); sideE(true, R(1.4, 2.4)); sideE(false, R(1.4, 2.4));
        m.gates = [{ x0: 0.8, x1: 3.2 }, { x0: 4.8, x1: 7.2 }];
        break;
      }
      case 'ruins': {
        const row = (gy, gaps) => { for (let gx = 0; gx < GW; gx++) if (!gaps.some((g) => gx >= g && gx < g + 3)) set(gx, gy, K.wall); };
        const g1 = [1 + Math.floor(rng() * 4), 9 + Math.floor(rng() * 4)];
        const edge = rng() < 0.5 ? 0 : 13;
        const g2 = [edge, 5 + Math.floor(rng() * 4)];
        row(6, g1); row(12, g2);
        for (let i = 0; i < 2; i++) { const gx = Math.floor(R(1, GW - 1)); if (!g1.some((g) => gx >= g - 1 && gx < g + 4)) rect(K.wall, gx, 7, gx, 8); }
        for (let i = 0; i < 2; i++) { const gx = Math.floor(R(1, GW - 1)); if (!g2.some((g) => gx >= g - 1 && gx < g + 4)) rect(K.wall, gx, 10, gx, 11); }
        for (let i = 0; i < 3; i++) set(Math.floor(R(1, GW - 1)), Math.floor(R(14, 17)), K.rock);
        for (let i = 0; i < 2; i++) set(Math.floor(R(1, GW - 1)), Math.floor(R(2, 5)), K.rock);
        for (let i = 0; i < 6; i++) m.spots.push({ x: Math.floor(R(1, GW - 1)) * CS + 0.25, y: Math.floor(R(4, GH - 3)) * CS + 0.25, type: i < 3 ? 'well' : 'shrine' });
        topE(R(1.2, 1.9)); topE(R(3.6, 4.4)); topE(R(6.1, 6.8));
        m.gates = [{ x0: 1, x1: 3 }, { x0: 5, x1: 7 }];
        break;
      }
      case 'canyon': {
        clearTop = false;
        const ph = rng() * 6.28;
        const lw = [], rw = [];
        for (let gy = 0; gy < GH; gy++) {
          let l = 3 + Math.round(1.7 * Math.sin(gy * 0.42 + ph)), r = 3 + Math.round(1.7 * Math.sin(gy * 0.42 + ph + 2.4));
          if (gy >= GH - 3) { l = 5; r = 5; }
          l = Math.max(1, Math.min(6, l)); r = Math.max(1, Math.min(6, r));
          while (l + r > GW - 6) { if (l > r) l--; else r--; }
          lw.push(l); rw.push(r);
          rect(K.cliff, 0, gy, l - 1, gy); rect(K.cliff, GW - r, gy, GW - 1, gy);
        }
        blob(K.rock, R(3.5, 4.5), R(3.4, 5.8), R(0.55, 0.75));
        for (let i = 0; i < 5; i++) { // 절벽 턱: 올라설 수 있는 고지대
          const gy = 3 + Math.floor(rng() * 12), left = rng() < 0.5;
          for (let k = 0; k < 2; k++) {
            const gx = left ? lw[gy + k] - 1 : GW - rw[gy + k];
            if (gx > 0 && gx < GW - 1) { m.blk[idx(gx, gy + k)] = 0; m.high[idx(gx, gy + k)] = 1; }
          }
        }
        const o0 = lw[0], o1 = GW - rw[0];
        topE((o0 + (o1 - o0) * 0.3) * CS); topE((o0 + (o1 - o0) * 0.7) * CS);
        m.gates = [{ x0: 3, x1: 5 }];
        break;
      }
      case 'fortress': {
        const b = [1 + Math.floor(rng() * 2), 6 + Math.floor(rng() * 2), 11 + Math.floor(rng() * 2)];
        for (let gx = 0; gx < GW; gx++) if (!b.some((g) => gx >= g && gx < g + 3)) set(gx, 8, K.wall);
        for (let gy = 9; gy <= 10; gy++) for (let gx = 0; gx < GW; gx++) m.high[idx(gx, gy)] = 1;
        rect(K.wall, 2, 15, 3, 16); rect(K.wall, 12, 15, 13, 16);
        topE(R(1.2, 1.9)); topE(R(3.6, 4.4)); topE(R(6.1, 6.8)); sideE(true, R(1.2, 2.6)); sideE(false, R(1.2, 2.6));
        m.gates = [{ x0: 3, x1: 5 }];
        break;
      }
      default: { // plains
        const cs = [];
        for (let t = 0; t < 60 && cs.length < 5; t++) {
          const c = [R(1, 7), R(2.4, 8.2)];
          if (cs.every((o) => Math.hypot(o[0] - c[0], o[1] - c[1]) >= 2.0)) { cs.push(c); blob(rng() < 0.6 ? K.tree : K.rock, c[0], c[1], R(0.45, 0.8)); }
        }
        topE(R(1.2, 1.9)); topE(R(3.6, 4.4)); topE(R(6.1, 6.8)); sideE(true, R(1.4, 3)); sideE(false, R(1.4, 3));
        m.gates = [{ x0: 0, x1: W }]; m.open = true;
        break;
      }
    }
    // 진입 구역과 성문 앞, 진입 지점은 항상 비워 둔다
    if (clearTop) for (let gx = 0; gx < GW; gx++) { m.blk[idx(gx, 0)] = 0; m.blk[idx(gx, 1)] = 0; }
    for (const g of m.gates) for (let gx = Math.floor(g.x0 * G); gx < Math.ceil(g.x1 * G); gx++) { m.blk[idx(gx, GH - 1)] = 0; m.blk[idx(gx, GH - 2)] = 0; }
    for (const e of m.entrances) for (let dy = 0; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (inb(e.gx + dx, e.gy + dy)) m.blk[idx(e.gx + dx, e.gy + dy)] = 0;
    for (let i = 0; i < GW * GH; i++) if (m.blk[i]) { m.swamp[i] = 0; m.high[i] = 0; }
    m.spots = m.spots.filter((s, i) => !nav.blockedAt(m, s.x, s.y) && m.spots.findIndex((o) => Math.hypot(o.x - s.x, o.y - s.y) < 1.2) === i);
    return m;
  }

  /* 성문까지의 최단 비용 지도 (다익스트라). 늪은 비싸고, 벽 바로 옆은 살짝 비싸다.
   * ign = true면 바리케이드를 없는 셈 치고 계산한다. */
  function field(m, ign) {
    const n = GW * GH;
    const cost = new Float32Array(n), goal = new Float32Array(n).fill(Infinity), done = new Uint8Array(n);
    const bk = (i) => m.blk[i] !== 0 && !(ign && m.blk[i] === K.barricade);
    for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) {
      const i = idx(gx, gy);
      let c = m.swamp[i] ? 1.65 : 1;
      for (const [dx, dy] of NB) if (!inb(gx + dx, gy + dy) ? (gx + dx < 0 || gx + dx >= GW) : bk(idx(gx + dx, gy + dy))) { c += 0.3; break; }
      cost[i] = c;
    }
    for (const g of m.gates) for (let gx = 0; gx < GW; gx++) {
      const x = (gx + 0.5) * CS;
      if (x >= g.x0 && x <= g.x1 && !bk(idx(gx, GH - 1))) goal[idx(gx, GH - 1)] = 0;
    }
    for (;;) {
      let best = -1, bd = Infinity;
      for (let i = 0; i < n; i++) if (!done[i] && goal[i] < bd) { bd = goal[i]; best = i; }
      if (best < 0) break;
      done[best] = 1;
      const gx = best % GW, gy = (best - gx) / GW;
      for (const [dx, dy] of NB) {
        const x = gx + dx, y = gy + dy;
        if (!inb(x, y) || bk(idx(x, y))) continue;
        if (dx && dy && (bk(idx(gx + dx, gy)) || bk(idx(gx, gy + dy)))) continue;
        const j = idx(x, y), d = bd + (dx && dy ? 0.7071 : 0.5) * (cost[best] + cost[j]) * 0.5;
        if (d < goal[j]) goal[j] = d;
      }
    }
    return { goal, cost };
  }
  function computeGoal(m) {
    const f = field(m, false);
    m.goal = f.goal; m.cost = f.cost;
    if (!m.goalBase) { const b = field(m, true); m.goalBase = b.goal; m.costBase = b.cost; }
  }
  nav.rebuild = computeGoal;

  RD.genMap = function (id, rng) {
    let m = null;
    for (let attempt = 0; attempt < 40; attempt++) {
      m = build(id, rng);
      computeGoal(m);
      let free = 0;
      for (let i = 0; i < GW * GH; i++) if (!m.blk[i] && isFinite(m.goal[i])) free++;
      if (m.entrances.every((e) => isFinite(m.goal[idx(e.gx, e.gy)])) && free >= GW * GH * 0.5) return m;
    }
    m = build('plains', rng); computeGoal(m);
    return m;
  };

  function nearestOpen(m, x, y, base) {
    const bk = (i) => m.blk[i] !== 0 && !(base && m.blk[i] === K.barricade);
    let gx = Math.max(0, Math.min(GW - 1, Math.floor(x * G))), gy = Math.max(0, Math.min(GH - 1, Math.floor(y * G)));
    if (!bk(idx(gx, gy))) return idx(gx, gy);
    let best = -1, bd = Infinity;
    for (let yy = 0; yy < GH; yy++) for (let xx = 0; xx < GW; xx++) {
      if (bk(idx(xx, yy))) continue;
      const d = (xx - gx) * (xx - gx) + (yy - gy) * (yy - gy);
      if (d < bd) { bd = d; best = idx(xx, yy); }
    }
    return best;
  }
  const center = (i) => [((i % GW) + 0.5) * CS, (Math.floor(i / GW) + 0.5) * CS];

  /* 두 점을 곧장 이어 걸어도 되는가: 막힘 없이 트여 있고, 늪을 가로지르지 않는다(양 끝이 모두 늪 안이면 괜찮다) */
  nav.straight = function (m, x0, y0, x1, y1, pad, base) {
    if (!nav.los(m, x0, y0, x1, y1, pad, base)) return false;
    if (!swampOn(m, x0, y0, x1, y1)) return true;
    const sa = nav.cellOf(x0, y0), sb = nav.cellOf(x1, y1);
    return sa >= 0 && !!m.swamp[sa] && sb >= 0 && !!m.swamp[sb];
  };

  /* 칸 중심을 잇는 경로를, 서로 바로 보이는 점끼리 이어 곧게 편다 */
  function pull(m, pts, base) {
    const out = [pts[0]];
    let i = 0;
    while (i < pts.length - 1) {
      let j = pts.length - 1;
      for (; j > i + 1; j--) if (nav.straight(m, pts[i][0], pts[i][1], pts[j][0], pts[j][1], 0.16, base)) break;
      out.push(pts[j]); i = j;
    }
    return out;
  }

  /* (x, y)에서 성문까지의 최적 경로. 같은 자리에서는 언제나 같은 길이 나온다(예고한 길과 실제 이동이 어긋나지 않게).
   * rng를 주면 비용이 거의 같은 갈래 사이에서 조금씩 다르게 고르지만, 게임에서는 쓰지 않는다. */
  nav.routeToGoal = function (m, x, y, rng, base) {
    const goal = base ? m.goalBase : m.goal, cost = base ? m.costBase : m.cost;
    const bk = (i) => m.blk[i] !== 0 && !(base && m.blk[i] === K.barricade);
    let i = nearestOpen(m, x, y, base);
    const pts = [];
    if (y < 0 || x < 0 || x > W) pts.push([x, y]);
    pts.push(center(i));
    let guard = 0;
    while (goal[i] > 0 && guard++ < 400) {
      const gx = i % GW, gy = (i - gx) / GW;
      let best = -1, bv = Infinity;
      const opts = [];
      for (const [dx, dy] of NB) {
        const xx = gx + dx, yy = gy + dy;
        if (!inb(xx, yy) || bk(idx(xx, yy))) continue;
        if (dx && dy && (bk(idx(gx + dx, gy)) || bk(idx(gx, gy + dy)))) continue;
        const j = idx(xx, yy);
        if (!(goal[j] < goal[i])) continue;
        const v = goal[j] + (dx && dy ? 0.7071 : 0.5) * (cost[i] + cost[j]) * 0.5;
        opts.push([j, v]);
        if (v < bv) { bv = v; best = j; }
      }
      if (best < 0) break;
      if (rng) { const near = opts.filter((o) => o[1] <= bv + 0.09); best = near[Math.floor(rng() * near.length)][0]; }
      i = best; pts.push(center(i));
    }
    const out = pull(m, pts, base);
    const last = out[out.length - 1];
    out.push([last[0], H + 0.45]);
    return out;
  };

  /* 두 지점 사이의 경로 (유닛 이동용 A*) */
  nav.path = function (m, x0, y0, x1, y1) {
    const s = nearestOpen(m, x0, y0), t = nearestOpen(m, x1, y1);
    if (s < 0 || t < 0) return null;
    const n = GW * GH, g = new Float32Array(n).fill(Infinity), from = new Int16Array(n).fill(-1), closed = new Uint8Array(n);
    const tx = t % GW, ty = Math.floor(t / GW);
    const hh = (i) => { const dx = Math.abs((i % GW) - tx), dy = Math.abs(Math.floor(i / GW) - ty); return (Math.max(dx, dy) + 0.4142 * Math.min(dx, dy)) * 0.5; };
    const open = [s]; g[s] = 0;
    while (open.length) {
      let bi = 0;
      for (let k = 1; k < open.length; k++) if (g[open[k]] + hh(open[k]) < g[open[bi]] + hh(open[bi])) bi = k;
      const cur = open.splice(bi, 1)[0];
      if (cur === t) break;
      if (closed[cur]) continue;
      closed[cur] = 1;
      const gx = cur % GW, gy = (cur - gx) / GW;
      for (const [dx, dy] of NB) {
        const xx = gx + dx, yy = gy + dy;
        if (!inb(xx, yy) || m.blk[idx(xx, yy)]) continue;
        if (dx && dy && (m.blk[idx(gx + dx, gy)] || m.blk[idx(gx, gy + dy)])) continue;
        const j = idx(xx, yy), d = g[cur] + (dx && dy ? 0.7071 : 0.5);
        if (d < g[j]) { g[j] = d; from[j] = cur; open.push(j); }
      }
    }
    if (!isFinite(g[t])) return null;
    const cells = [];
    for (let i = t; i >= 0; i = from[i]) { cells.push(center(i)); if (i === s) break; }
    cells.reverse();
    cells[0] = [x0, y0];
    if (!nav.blockedAt(m, x1, y1)) cells.push([x1, y1]);
    const raw = [cells[0]];
    for (let i = 1; i < cells.length; i++) raw.push(cells[i]);
    // 여기서는 늪을 따지지 않고 곧게 편다
    const out = [raw[0]];
    let i = 0;
    while (i < raw.length - 1) {
      let j = raw.length - 1;
      for (; j > i + 1; j--) if (nav.los(m, raw[i][0], raw[i][1], raw[j][0], raw[j][1], 0.14)) break;
      out.push(raw[j]); i = j;
    }
    return out;
  };

  /* (x, y)에서 걸어서 닿을 수 있는 칸들 (nav.path와 같은 규칙: 여덟 방향, 모서리는 끼어 지나가지 못한다) */
  nav.reach = function (m, x, y) {
    const seen = new Uint8Array(GW * GH), s = nearestOpen(m, x, y);
    if (s < 0) return seen;
    const stack = [s];
    seen[s] = 1;
    while (stack.length) {
      const cur = stack.pop(), gx = cur % GW, gy = (cur - gx) / GW;
      for (const [dx, dy] of NB) {
        const xx = gx + dx, yy = gy + dy;
        if (!inb(xx, yy)) continue;
        const j = idx(xx, yy);
        if (seen[j] || m.blk[j]) continue;
        if (dx && dy && (m.blk[idx(gx + dx, gy)] || m.blk[idx(gx, gy + dy)])) continue;
        seen[j] = 1; stack.push(j);
      }
    }
    return seen;
  };

  /* (x, y)에 가장 가까운, 설 수 있는 지점 [x, y]. 그 자리에 설 수 있으면 그대로 돌려준다.
   * box = { x0, y0, x1, y1 }: 설 수 있는 범위, mask: 이 칸들 안에서만 고른다(없으면 막히지 않은 모든 칸).
   * 설 곳이 하나도 없으면 null */
  nav.nearestSpot = function (m, x, y, box, mask) {
    const cx = Math.max(box.x0, Math.min(box.x1, x)), cy = Math.max(box.y0, Math.min(box.y1, y));
    const c = nav.cellOf(cx, cy);
    if (c >= 0 && !m.blk[c] && (!mask || mask[c])) return [cx, cy];
    const E = 0.1; // 막힌 칸에 딱 붙지 않게 칸 안쪽으로 들이는 여유
    let best = null, bd = Infinity;
    for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) {
      const i = idx(gx, gy);
      if (m.blk[i] || (mask && !mask[i])) continue;
      const x0 = Math.max(box.x0, gx * CS + E), x1 = Math.min(box.x1, (gx + 1) * CS - E);
      const y0 = Math.max(box.y0, gy * CS + E), y1 = Math.min(box.y1, (gy + 1) * CS - E);
      if (x0 > x1 || y0 > y1) continue;
      const px = Math.max(x0, Math.min(x1, x)), py = Math.max(y0, Math.min(y1, y));
      const d = (px - x) * (px - x) + (py - y) * (py - y);
      if (d < bd) { bd = d; best = [px, py]; }
    }
    return best;
  };

  /* 가장 가까운 성문 중심의 x (비행 몬스터용) */
  nav.gateX = function (m, x) {
    if (m.open) return Math.max(0.6, Math.min(W - 0.6, x));
    let best = W / 2, bd = Infinity;
    for (const g of m.gates) { const c = (g.x0 + g.x1) / 2, d = Math.abs(c - x); if (d < bd) { bd = d; best = c; } }
    return best;
  };
})(typeof window !== 'undefined' ? window : globalThis);

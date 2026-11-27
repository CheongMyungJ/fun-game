/* 룰렛 디펜스 — 한 판(run)의 상태: 룰렛 결과, 웨이브 생성, 상점, 배치, 강화 */
(function (root) {
  'use strict';
  const RD = root.RD;
  const T = RD.TUNE;

  const has = (run, id) => run.relics.indexOf(id) >= 0;
  RD.hasRelic = has;

  /* ───────── 룰렛 ───────── */
  RD.WHEELS = [
    { key: 'squad', label: '시작 부대', table: 'SQUADS' },
    { key: 'relic', label: '유물', table: 'RELICS' },
    { key: 'map', label: '전장', table: 'MAPS' },
    { key: 'legion', label: '적 군단', table: 'LEGIONS' },
  ];
  RD.rollWheel = function (rng, key) {
    const w = RD.WHEELS.find((x) => x.key === key);
    return RD.pick(rng, Object.keys(RD[w.table]));
  };
  RD.rollSetup = function (rng) {
    const s = {};
    for (const w of RD.WHEELS) s[w.key] = RD.rollWheel(rng, w.key);
    return s;
  };

  /* ───────── 새 판 ───────── */
  RD.newRun = function (setup, seed) {
    const rng = RD.makeRng(seed);
    const squad = RD.SQUADS[setup.squad];
    const run = {
      seed, rng, setup,
      squad: setup.squad, mapId: setup.map, legion: setup.legion,
      relics: [setup.relic],
      wave: 1, gold: squad.gold,
      gateMax: T.gateHp, gateHp: T.gateHp,
      capUps: 0, units: [], uid: 1,
      shop: { offers: [], rerolls: 0 }, repaired: false,
      next: null, phase: 'prep', over: false, won: false,
      stats: { kills: 0, leaks: 0, earned: squad.gold },
      diff: 1,
    };
    if (has(run, 'masonry')) run.gateMax += 6;
    run.gateHp = run.gateMax;
    run.bossId = RD.LEGIONS[setup.legion].boss || RD.pick(rng, RD.BOSSES);
    run.tiles = genTiles(run);

    const classIds = Object.keys(RD.CLASSES);
    squad.units.forEach((spec, i) => {
      let cls = Array.isArray(spec) ? spec[0] : spec;
      const lv = Array.isArray(spec) ? spec[1] : 1;
      if (cls === '?') cls = RD.pick(rng, classIds);
      const u = makeUnit(run, cls, lv);
      u.bench = i;
    });
    run.next = RD.genWave(run, 1);
    RD.rollShop(run);
    return run;
  };

  function makeUnit(run, cls, lv) {
    const base = RD.CLASSES[cls].cost;
    const u = { id: run.uid++, cls, lv: lv || 1, spec: null, c: null, r: null, bench: null,
      invested: base + (lv >= 2 ? RD.round5(base * T.lv2Cost) : 0) };
    run.units.push(u);
    return u;
  }

  function genTiles(run) {
    const rng = run.rng;
    const W = RD.COLS, H = RD.ROWS;
    const tiles = [];
    for (let r = 0; r < H; r++) tiles.push(new Array(W).fill(null));
    const range = (a, b) => { const out = []; for (let i = a; i <= b; i++) out.push(i); return out; };
    const free = (rows) => {
      const cells = [];
      for (const r of rows) for (let c = 0; c < W; c++) if (!tiles[r][c]) cells.push([r, c]);
      return RD.shuffle(rng, cells);
    };
    const put = (type, n, rows) => { free(rows).slice(0, n).forEach(([r, c]) => { tiles[r][c] = type; }); };
    const placeable = range(RD.FIRST_ROW + 1, H - 1);
    switch (run.mapId) {
      case 'marsh': put('swamp', 12, range(0, H - 2)); put('rock', 4, placeable); break;
      case 'ruins': put('well', 3, placeable); put('shrine', 3, placeable); put('rock', 5, placeable); break;
      case 'canyon':
        for (let r = 0; r < H; r++) { tiles[r][0] = r < RD.FIRST_ROW ? 'rock' : 'high'; tiles[r][W - 1] = r < RD.FIRST_ROW ? 'rock' : 'high'; }
        break;
      case 'fortress': for (let c = 0; c < W; c++) tiles[H - 1][c] = 'high'; break;
      default: break;
    }
    return tiles;
  }

  /* ───────── 한도·비용 ───────── */
  RD.capOf = function (run) {
    return Math.min(T.maxCap, T.baseCap + run.capUps + (run.mapId === 'plains' ? 1 : 0) + (has(run, 'banner') ? 1 : 0));
  };
  RD.placedCount = (run) => run.units.reduce((n, u) => n + (u.r != null ? 1 : 0), 0);
  RD.unitAt = (run, c, r) => run.units.find((u) => u.r === r && u.c === c) || null;
  RD.benchAt = (run, i) => run.units.find((u) => u.bench === i) || null;
  RD.freeBench = function (run) {
    for (let i = 0; i < RD.BENCH; i++) if (!RD.benchAt(run, i)) return i;
    return -1;
  };
  RD.canPlace = function (run, c, r) {
    return c >= 0 && c < RD.COLS && r >= RD.FIRST_ROW && r < RD.ROWS && run.tiles[r][c] !== 'rock';
  };
  RD.offerCost = function (run, o) {
    if (o.kind === 'relic') return T.relicCost;
    let cost = RD.CLASSES[o.cls].cost * (o.lv >= 2 ? 1.7 : 1);
    if (has(run, 'contract')) cost *= 0.8;
    return RD.round5(cost);
  };
  RD.upgradeCost = function (run, u) {
    if (u.lv >= 3) return null;
    let cost = RD.CLASSES[u.cls].cost * (u.lv === 1 ? T.lv2Cost : T.lv3Cost);
    if (has(run, 'hammer')) cost *= 0.75;
    return RD.round5(cost);
  };
  RD.sellValue = (run, u) => Math.floor(u.invested * T.sellRatio);
  RD.capCost = (run) => (RD.capOf(run) >= T.maxCap ? null : T.capCost(run.capUps));
  RD.rerollCost = function (run) {
    if (has(run, 'dice') && run.shop.rerolls === 0) return 0;
    return T.rerollCost(run.shop.rerolls - (has(run, 'dice') ? 1 : 0));
  };

  /* ───────── 상점 ───────── */
  RD.rollShop = function (run) {
    const rng = run.rng;
    const offers = [];
    const classIds = Object.keys(RD.CLASSES);
    const pool = Object.keys(RD.RELICS).filter((id) => !has(run, id));
    let relicSlot = -1;
    if (run.wave >= 2 && pool.length && rng() < (has(run, 'dice') ? 0.5 : 0.28)) relicSlot = Math.floor(rng() * 3);
    for (let i = 0; i < 3; i++) {
      if (i === relicSlot) { offers.push({ kind: 'relic', id: RD.pick(rng, pool), sold: false }); continue; }
      offers.push({ kind: 'unit', cls: RD.pick(rng, classIds), lv: run.wave >= 4 && rng() < 0.2 ? 2 : 1, sold: false });
    }
    run.shop.offers = offers;
  };
  RD.reroll = function (run) {
    const cost = RD.rerollCost(run);
    if (run.gold < cost) return fail('골드가 부족합니다.');
    run.gold -= cost; run.shop.rerolls++;
    RD.rollShop(run);
    return ok();
  };
  RD.buy = function (run, i) {
    const o = run.shop.offers[i];
    if (!o || o.sold) return fail('이미 팔린 상품입니다.');
    const cost = RD.offerCost(run, o);
    if (run.gold < cost) return fail('골드가 부족합니다.');
    if (o.kind === 'relic') {
      run.gold -= cost; o.sold = true;
      run.relics.push(o.id);
      if (o.id === 'masonry') { run.gateMax += 6; run.gateHp += 6; }
      return ok();
    }
    const slot = RD.freeBench(run);
    if (slot < 0) return fail('대기석이 가득 찼습니다. 유닛을 배치하거나 판매하세요.');
    run.gold -= cost; o.sold = true;
    const u = makeUnit(run, o.cls, o.lv);
    u.invested = cost; u.bench = slot;
    return ok({ unit: u });
  };
  RD.buyCap = function (run) {
    const cost = RD.capCost(run);
    if (cost == null) return fail('지휘력이 이미 최대입니다.');
    if (run.gold < cost) return fail('골드가 부족합니다.');
    run.gold -= cost; run.capUps++;
    return ok();
  };
  RD.repair = function (run) {
    if (run.repaired) return fail('성문 수리는 웨이브마다 한 번만 가능합니다.');
    if (run.gateHp >= run.gateMax) return fail('성문이 멀쩡합니다.');
    if (run.gold < T.repairCost) return fail('골드가 부족합니다.');
    run.gold -= T.repairCost; run.repaired = true;
    run.gateHp = Math.min(run.gateMax, run.gateHp + T.repairAmount);
    return ok();
  };

  /* ───────── 강화·판매 ───────── */
  RD.upgrade = function (run, u, spec) {
    const cost = RD.upgradeCost(run, u);
    if (cost == null) return fail('이미 최고 레벨입니다.');
    if (run.gold < cost) return fail('골드가 부족합니다.');
    if (u.lv === 2) {
      if (!spec || RD.CLASSES[u.cls].specs.indexOf(spec) < 0) return fail('전직을 선택하세요.');
      u.spec = spec;
    }
    run.gold -= cost; u.invested += cost; u.lv++;
    return ok();
  };
  RD.sell = function (run, u) {
    run.gold += RD.sellValue(run, u);
    run.units.splice(run.units.indexOf(u), 1);
    return ok();
  };

  /* ───────── 배치 ───────── */
  RD.moveUnit = function (run, u, c, r) {
    if (!RD.canPlace(run, c, r)) return fail('그곳에는 배치할 수 없습니다.');
    const other = RD.unitAt(run, c, r);
    if (other === u) return ok();
    if (other) { // 자리 바꾸기
      other.c = u.c; other.r = u.r; other.bench = u.bench;
    } else if (u.r == null && RD.placedCount(run) >= RD.capOf(run)) {
      return fail('지휘력이 부족합니다. 상점에서 지휘력을 올리거나 다른 유닛을 빼세요.');
    }
    u.c = c; u.r = r; u.bench = null;
    return ok();
  };
  RD.benchUnit = function (run, u, slot) {
    if (slot == null) { if (u.bench != null) return ok(); slot = RD.freeBench(run); }
    if (slot < 0) return fail('대기석이 가득 찼습니다.');
    const other = RD.benchAt(run, slot);
    if (other === u) return ok();
    if (other) {
      if (u.r != null) { other.c = u.c; other.r = u.r; other.bench = null; }
      else { other.bench = u.bench; }
    }
    u.c = null; u.r = null; u.bench = slot;
    return ok();
  };

  /* ───────── 길 생성 ─────────
   * 조절점 몇 개를 좌우로 흔들어 놓고 캣멀-롬 곡선으로 이어, 촘촘한 점열(pts)로 만든다. */
  function smooth(ctrl, step) {
    const out = [];
    const P = (i) => ctrl[Math.max(0, Math.min(ctrl.length - 1, i))];
    for (let i = 0; i < ctrl.length - 1; i++) {
      const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
      const segLen = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
      const n = Math.max(2, Math.ceil(segLen / step));
      for (let k = 0; k < n; k++) {
        const t = k / n, t2 = t * t, t3 = t2 * t;
        out.push([
          0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
          0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
        ]);
      }
    }
    out.push(ctrl[ctrl.length - 1].slice());
    return out;
  }

  /* 길의 모양: edge = 한쪽 가장자리를 타고 내려옴, cross = 한쪽에서 반대쪽으로 가로지름, zigzag = 크게 굽이침 */
  RD.genRoute = function (run, rng, air, others) {
    const W = RD.COLS, H = RD.ROWS;
    const canyon = run.mapId === 'canyon', fortress = run.mapId === 'fortress';
    const lo = canyon && !air ? 1.7 : 0.7, hi = W - lo;
    const band = 1.2;
    let pts = null;
    for (let attempt = 0; attempt < 60; attempt++) {
      const k = rng();
      const shape = air ? 'air' : canyon ? 'zigzag' : k < 0.3 ? 'edge' : k < 0.55 ? 'cross' : 'zigzag';
      const left = rng() < 0.5;
      const inBand = (l) => (l ? lo + rng() * band : hi - rng() * band);
      const side = !air && !canyon && run.wave >= 2 && rng() < 0.28;
      let ex, ey;
      if (side) { ex = left ? -0.6 : W + 0.6; ey = 0.5 + rng() * 2.4; }
      else { ex = shape === 'edge' || shape === 'cross' ? inBand(left) : lo + rng() * (hi - lo); ey = -0.6; }
      let exitX = lo + rng() * (hi - lo);
      if (shape === 'edge') exitX = inBand(left);
      if (shape === 'cross') exitX = inBand(!left);
      if (fortress && !air) exitX = W / 2 + (rng() - 0.5) * 1.4;
      if (air) {
        pts = [];
        const n = 24;
        for (let i = 0; i <= n; i++) pts.push([ex + ((exitX - ex) * i) / n, ey + ((H + 0.45 - ey) * i) / n]);
        break;
      }
      const ctrl = [[ex, ey]];
      let px = RD.clamp(ex, lo, hi);
      if (side) { px = left ? lo + 0.3 : hi - 0.3; ctrl.push([px, ey + 0.3]); }
      const n = 2 + (rng() < 0.55 ? 1 : 0);
      const y0 = Math.max(ey, 0), x0 = px;
      let dir = rng() < 0.5 ? -1 : 1;
      for (let i = 1; i <= n; i++) {
        const f = i / (n + 1);
        const y = y0 + (H - 1.2 - y0) * f + (rng() - 0.5) * 0.7;
        let x;
        if (shape === 'edge') x = inBand(left) + (rng() - 0.5) * 0.5;
        else if (shape === 'cross') x = x0 + (exitX - x0) * f + (rng() - 0.5) * 1.6;
        else {
          x = px + dir * (1.4 + rng() * 2.4);
          if (x < lo || x > hi) x = px - dir * (1.4 + rng() * 2.4);
        }
        x = RD.clamp(x, lo, hi);
        dir = x > px ? -1 : 1;           // 다음 굽이는 반대쪽으로
        ctrl.push([x, y]); px = x;
      }
      ctrl.push([exitX, H - 0.6]);
      ctrl.push([exitX, H + 0.45]);
      pts = smooth(ctrl, 0.32);
      for (const p of pts) if (p[1] > 0.2) p[0] = RD.clamp(p[0], 0.45, W - 0.45);
      let okRoute = true;
      for (const p of pts) {
        const c = Math.floor(p[0]), r = Math.floor(p[1]);
        if (r >= RD.FIRST_ROW && r < H && c >= 0 && c < W && run.tiles[r][c] === 'rock') { okRoute = false; break; }
      }
      // 이미 난 길과 거의 겹치면 다시 뽑는다
      if (okRoute && others && attempt < 40 && !canyon && !fortress) {
        for (const o of others) {
          if (o.air) continue;
          let sum = 0, cnt = 0;
          for (let i = 0; i < pts.length; i += 3) {
            let bd = Infinity;
            for (let j = 0; j < o.pts.length; j += 2) { const dx = pts[i][0] - o.pts[j][0], dy = pts[i][1] - o.pts[j][1]; bd = Math.min(bd, dx * dx + dy * dy); }
            sum += Math.sqrt(bd); cnt++;
          }
          if (sum / cnt < 1.5) { okRoute = false; break; }
        }
      }
      if (okRoute) break;
    }
    return { pts, air: !!air, entry: pts[0], info: [] };
  };

  /* ───────── 웨이브 생성 ───────── */
  RD.genWave = function (run, w) {
    const rng = run.rng;
    const legion = RD.LEGIONS[run.legion];
    const isBoss = w === RD.TOTAL_WAVES;
    const isElite = w === 5;
    let budget = T.waveBudget(w) * run.diff;
    let affix = null;
    if (w >= 3 && !isBoss && rng() < 0.45) affix = RD.pick(rng, Object.keys(RD.AFFIXES));
    const A = affix ? RD.AFFIXES[affix] : {};
    if (isBoss) budget *= 0.6; else if (isElite) budget *= 0.75;

    // 지상 길: 웨이브마다 새로 난다
    let nR;
    if (w <= 1) nR = 1;
    else if (w <= 3) nR = 2;
    else if (w <= 7) nR = 2 + (rng() < 0.5 ? 1 : 0);
    else nR = 3;
    const routes = [];
    for (let i = 0; i < nR; i++) routes.push(RD.genRoute(run, rng, false, routes));

    const unlocked = legion.pool.filter((id) => RD.MONSTERS[id].minWave <= w);
    let nT = w <= 2 ? 1 + (rng() < 0.5 ? 1 : 0) : w <= 5 ? 2 + (rng() < 0.4 ? 1 : 0) : 3 + (rng() < 0.4 ? 1 : 0);
    nT = Math.min(nT, unlocked.length);
    const types = [];
    const cand = unlocked.slice();
    while (types.length < nT) {
      const wts = cand.map((id) => { const mw = RD.MONSTERS[id].minWave; return 1 + (mw === w ? 4 : 0) + (mw === w - 1 ? 1 : 0); });
      let x = rng() * wts.reduce((a, b) => a + b, 0), k = 0;
      while (k < wts.length - 1 && x >= wts[k]) { x -= wts[k]; k++; }
      types.push(cand.splice(k, 1)[0]);
    }

    const groups = [];
    // 주공 길 하나에 병력이 몰린다 — 고르게 펼친 고정 진형으로는 막기 어렵다
    const lw = routes.map((_, i) => (i === 0 ? 1.5 + rng() * 0.9 : 0.45 + rng() * 0.6));
    const lsum = lw.reduce((a, b) => a + b, 0);
    const airRoute = () => { routes.push(RD.genRoute(run, rng, true)); return routes.length - 1; };
    for (let i = 0; i < nR; i++) {
      const b = (budget * lw[i]) / lsum;
      const k = types.length > 1 && rng() < 0.55 ? 2 : 1;
      const ts = RD.shuffle(rng, types).slice(0, k);
      let t0 = 1 + rng() * 3;
      let left = b;
      ts.forEach((id, j) => {
        const def = RD.MONSTERS[id];
        const share = j === k - 1 ? left : b * (0.4 + rng() * 0.2);
        left -= share;
        let n = Math.max(1, Math.round((share / def.cost) * (A.count || 1)));
        if (def.maxN && n > def.maxN) { // 지원형 몬스터는 수를 제한하고 남은 예산은 기본 병력으로 채운다
          const fill = RD.MONSTERS[legion.pool[0]];
          const fn = Math.round(((n - def.maxN) * def.cost) / fill.cost);
          n = def.maxN;
          if (fn > 0) groups.push({ type: legion.pool[0], route: i, n: fn, t0: t0 + 0.5, gap: Math.min(fill.gap, 20 / fn) });
        }
        let gap = def.gap * (0.85 + rng() * 0.3);
        if (n * gap > 24) gap = 24 / n;
        groups.push({ type: id, route: def.flying ? airRoute() : i, n, t0, gap });
        t0 += n * gap * 0.5 + 2 + rng() * 3;
      });
    }

    if (isElite) {
      const heavy = unlocked.filter((id) => { const d = RD.MONSTERS[id]; return !d.flying && !d.explode && !d.range; })
        .sort((a, b) => RD.MONSTERS[b].cost - RD.MONSTERS[a].cost).slice(0, 2);
      groups.push({ type: RD.pick(rng, heavy), route: Math.floor(rng() * nR), n: 1, t0: 6, gap: 1, elite: true });
    }
    if (isBoss) {
      const flying = RD.MONSTERS[run.bossId].flying;
      groups.push({ type: run.bossId, route: flying ? airRoute() : Math.floor(rng() * nR), n: 1, t0: 9, gap: 1, boss: true });
    }

    // 길별 예고 정보
    for (const g of groups) {
      const list = routes[g.route].info;
      const same = list.find((e) => e.type === g.type && !!e.elite === !!g.elite);
      if (same) same.n += g.n; else list.push({ type: g.type, n: g.n, elite: !!g.elite, boss: !!g.boss });
    }
    const typeList = [];
    for (const g of groups) {
      const key = g.type + (g.elite ? '*' : '');
      let e = typeList.find((x) => x.key === key);
      if (!e) { e = { key, type: g.type, n: 0, elite: !!g.elite, boss: !!g.boss }; typeList.push(e); }
      e.n += g.n;
    }
    return { index: w, groups, routes, affix, typeList, isBoss, isElite, total: groups.reduce((n, g) => n + g.n, 0) };
  };

  /* ───────── 전투 진입·정산 ───────── */
  RD.beginBattle = function (run, opts) {
    if (RD.placedCount(run) === 0) return null;
    run.phase = 'battle';
    return RD.createBattle(run, opts);
  };
  RD.endBattle = function (run, battle) {
    const w = run.wave;
    run.gateHp = Math.max(0, battle.gateHp);
    run.stats.kills += battle.kills;
    run.stats.leaks += battle.leaks;
    run.stats.earned += battle.gold;
    const res = { wave: w, kills: battle.kills, leaks: battle.leaks, killGold: battle.gold, bonus: 0, lost: false, won: false };
    if (run.gateHp <= 0) { run.over = true; run.won = false; run.phase = 'over'; res.lost = true; return res; }
    res.bonus = T.clearBonus(w) + (has(run, 'goldPouch') ? 15 : 0);
    run.gold += res.bonus; run.stats.earned += res.bonus;
    if (has(run, 'masonry')) run.gateHp = Math.min(run.gateMax, run.gateHp + 1);
    if (w >= RD.TOTAL_WAVES) { run.over = true; run.won = true; run.phase = 'over'; res.won = true; return res; }
    run.wave++;
    run.next = RD.genWave(run, run.wave);
    run.shop.rerolls = 0; run.repaired = false;
    RD.rollShop(run);
    run.phase = 'prep';
    return res;
  };

  function ok(extra) { return Object.assign({ ok: true }, extra || {}); }
  function fail(msg) { return { ok: false, msg }; }
})(typeof window !== 'undefined' ? window : globalThis);

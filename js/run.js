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
    if (setup.map === 'fortress') run.gateMax += 5;
    if (has(run, 'masonry')) run.gateMax += 6;
    run.gateHp = run.gateMax;
    run.groundLanes = setup.map === 'canyon' ? [1, 2, 3] : [0, 1, 2, 3, 4];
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
    const tiles = [];
    for (let r = 0; r < RD.ROWS; r++) tiles.push(new Array(RD.COLS).fill(null));
    const free = (rows) => {
      const cells = [];
      for (const r of rows) for (let c = 0; c < RD.COLS; c++) if (!tiles[r][c]) cells.push([r, c]);
      return RD.shuffle(rng, cells);
    };
    const put = (type, n, rows) => { free(rows).slice(0, n).forEach(([r, c]) => { tiles[r][c] = type; }); };
    const placeable = [2, 3, 4, 5, 6];
    switch (run.mapId) {
      case 'marsh': put('swamp', 6, [0, 1, 2, 3, 4]); put('rock', 2, placeable); break;
      case 'ruins': put('well', 2, placeable); put('shrine', 2, placeable); put('rock', 3, placeable); break;
      case 'canyon':
        for (let r = 0; r < RD.ROWS; r++) { tiles[r][0] = r < RD.FIRST_ROW ? 'rock' : 'high'; tiles[r][4] = r < RD.FIRST_ROW ? 'rock' : 'high'; }
        break;
      case 'fortress': for (let c = 0; c < RD.COLS; c++) tiles[RD.ROWS - 1][c] = 'high'; break;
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

    const ground = run.groundLanes;
    let nL;
    if (w <= 2) nL = 2;
    else if (w <= 4) nL = 2 + (rng() < 0.6 ? 1 : 0);
    else if (w <= 7) nL = 3 + (rng() < 0.4 ? 1 : 0);
    else nL = 4 + (rng() < 0.4 ? 1 : 0);
    nL = Math.min(nL, ground.length);
    const lanes = RD.shuffle(rng, ground).slice(0, nL);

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
    // 주공 레인 하나에 병력이 몰린다 — 고르게 펼친 고정 진형으로는 막기 어렵다
    const lw = lanes.map((_, i) => (i === 0 ? 1.5 + rng() * 0.9 : 0.45 + rng() * 0.6));
    const lsum = lw.reduce((a, b) => a + b, 0);
    lanes.forEach((lane, i) => {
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
          if (fn > 0) groups.push({ type: legion.pool[0], lane, n: fn, t0: t0 + 0.5, gap: Math.min(fill.gap, 20 / fn) });
        }
        let gap = def.gap * (0.85 + rng() * 0.3);
        if (n * gap > 24) gap = 24 / n;
        const ln = def.flying && rng() < 0.4 ? Math.floor(rng() * RD.COLS) : lane;
        groups.push({ type: id, lane: ln, n, t0, gap });
        t0 += n * gap * 0.5 + 2 + rng() * 3;
      });
    });

    if (isElite) {
      const heavy = unlocked.filter((id) => { const d = RD.MONSTERS[id]; return !d.flying && !d.explode && !d.standoff; })
        .sort((a, b) => RD.MONSTERS[b].cost - RD.MONSTERS[a].cost).slice(0, 2);
      groups.push({ type: RD.pick(rng, heavy), lane: RD.pick(rng, lanes), n: 1, t0: 6, gap: 1, elite: true });
    }
    if (isBoss) {
      const mid = ground.filter((l) => l >= 1 && l <= 3);
      groups.push({ type: run.bossId, lane: RD.pick(rng, mid), n: 1, t0: 9, gap: 1, boss: true });
    }

    // 레인별 예고 정보
    const lanesInfo = [];
    for (let c = 0; c < RD.COLS; c++) lanesInfo.push([]);
    for (const g of groups) {
      const list = lanesInfo[g.lane];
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
    return { index: w, groups, affix, lanesInfo, typeList, isBoss, isElite, total: groups.reduce((n, g) => n + g.n, 0) };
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

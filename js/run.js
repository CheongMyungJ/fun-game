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
    { key: 'skill', label: '지휘관 스킬', table: 'SKILLS' },
    { key: 'guild', label: '용병 길드', table: 'GUILDS' },       // 이번 판에 고용할 수 있는 직업
    { key: 'doctrine', label: '전투 교리', table: 'DOCTRINES' }, // 이번 판의 편성 보너스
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

  /* 룰렛 화면에서 미리 보여 줄 전장. 같은 시드로 출정하면(setup.gen = 2) 이 지형 그대로 싸운다 */
  RD.previewMap = function (mapId, seed) { return RD.genMap(mapId, RD.makeRng((Math.imul(seed ^ 0x51ed270b, 0x9e3779b1) ^ 0x2c1b3c6d) >>> 0)); };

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
      capUps: 0, relicBuys: 0, units: [], uid: 1, barricades: [], barrStock: 0,
      skills: [], traps: [], trapStock: { spike: 0, oil: 0, keg: 0 }, curses: [], pactDue: false, pactsTaken: 0,
      shop: { offers: [], rerolls: 0 }, repaired: false,
      next: null, phase: 'prep', over: false, won: false,
      stats: { kills: 0, leaks: 0, earned: squad.gold },
      diffId: RD.DIFFS[setup.diff] ? setup.diff : RD.DEFAULT_DIFF,
      guild: RD.GUILDS[setup.guild] ? setup.guild : null,          // 없으면(예전 저장) 모든 직업을 고용할 수 있다
      doctrine: RD.DOCTRINES[setup.doctrine] ? setup.doctrine : null,
    };
    if (has(run, 'masonry')) run.gateMax += 6;
    run.gateHp = run.gateMax;
    RD.addSkill(run, setup.skill || RD.pick(rng, Object.keys(RD.SKILLS)));
    // 최종 보스는 군단의 보스, 중간 보스는 나머지 가운데 서로 다른 둘 (판마다 세 가지 보스전을 준비해야 한다)
    const fin = RD.LEGIONS[setup.legion].boss || RD.pick(rng, RD.BOSSES);
    const mids = RD.shuffle(rng, RD.BOSSES.filter((id) => id !== fin));
    const BW = RD.BOSS_WAVES;
    run.bosses = {}; BW.forEach((bw, i) => { run.bosses[bw] = i === BW.length - 1 ? fin : mids[i % mids.length]; });
    run.bossId = fin;
    // 전장은 시드와 전장 종류만으로 정해진다 — 룰렛 화면의 미리보기(RD.previewMap)와 실제 전장이 같다.
    // (gen이 없는 예전 저장은 예전 방식 그대로 만들어야 같은 지형이 나온다)
    run.map = setup.gen >= 2 ? RD.previewMap(setup.map, seed) : RD.genMap(setup.map, rng);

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

  /* 유물을 얻는다 (상점·계약·보물 공통) */
  function gainRelic(run, id) {
    run.relics.push(id);
    if (id === 'masonry') { run.gateMax += 6; run.gateHp += 6; }
  }
  function makeUnit(run, cls, lv) {
    const base = RD.CLASSES[cls].cost;
    const u = { id: run.uid++, cls, lv: lv || 1, spec: null, awk: null, x: null, y: null, bench: null,
      invested: base + (lv >= 2 ? RD.round5(base * T.lvCost[0]) : 0) };
    run.units.push(u);
    return u;
  }

  /* ───────── 한도·비용 ───────── */
  /* 지휘력: 기본 + 구매·계약 + 평원 보너스는 maxCap까지. 지휘관의 깃발은 그 한도와 별개로 +1 */
  const capBase = (run) => Math.min(T.maxCap, T.baseCap + run.capUps + (run.mapId === 'plains' ? 1 : 0));
  RD.capOf = function (run) { return capBase(run) + (has(run, 'banner') ? 1 : 0); };
  RD.capMax = (run) => T.maxCap + (has(run, 'banner') ? 1 : 0);
  RD.placedCount = (run) => run.units.reduce((n, u) => n + (u.x != null ? 1 : 0), 0);
  /* 지옥 난이도 '죽음의 무게': 전투에서 쓰러진 유닛은 다음 웨이브(u.hurt)에 싸우지 못한다. 전장에 그대로 둘 수는 있지만 지휘력만 차지한다 */
  RD.isHurt = (run, u) => !!RD.DIFFS[run.diffId].wounds && u.hurt === run.wave;
  RD.fitCount = (run) => run.units.reduce((n, u) => n + (u.x != null && !RD.isHurt(run, u) ? 1 : 0), 0); // 이번 전투에 실제로 나서는 유닛 수
  RD.treatCost = (run, u) => RD.round5(Math.max(T.hell.treatMin, u.invested * T.hell.treat));
  /* 골드를 내고 부상을 바로 치료한다 */
  RD.treat = function (run, u) {
    if (!RD.isHurt(run, u)) return fail('부상당한 유닛이 아닙니다.');
    const cost = RD.treatCost(run, u);
    if (run.gold < cost) return fail('골드가 부족합니다.');
    run.gold -= cost; u.hurt = 0;
    return ok();
  };
  RD.MIN_GAP = 0.62;      // 균형 측정 봇이 유닛을 벌려 놓는 간격 (플레이어는 겹쳐 놓아도 된다)
  RD.FIELD_TOP = 1.0;     // 이보다 위쪽은 적 진입 구역이라 배치할 수 없다
  /* (x, y) 근처에 배치된 유닛 */
  RD.unitNear = function (run, x, y, r) {
    let best = null, bd = (r || 0.45) * (r || 0.45);
    for (const u of run.units) {
      if (u.x == null) continue;
      const d = (u.x - x) * (u.x - x) + (u.y - y) * (u.y - y);
      if (d < bd) { bd = d; best = u; }
    }
    return best;
  };
  RD.benchAt = (run, i) => run.units.find((u) => u.bench === i) || null;
  RD.freeBench = function (run) {
    for (let i = 0; i < RD.BENCH; i++) if (!RD.benchAt(run, i)) return i;
    return -1;
  };
  /* 자유 배치: 지형 위 아무 지점이나. 다른 유닛과 겹쳐 놓아도 된다 */
  RD.canPlaceAt = function (run, x, y) {
    if (x < 0.3 || x > RD.COLS - 0.3 || y < RD.FIELD_TOP || y > RD.ROWS - 0.3) return fail('전장 밖에는 배치할 수 없습니다.');
    if (RD.nav.blockedAt(run.map, x, y)) return fail('지형에 막혀 배치할 수 없는 곳입니다.');
    return ok();
  };
  /* (x, y)에 유닛을 놓으려 할 때 실제로 설 자리 { x, y }. 지형에 막혔거나 전장 밖이면 가장 가까운 설 수 있는 지점으로 맞춘다.
   * from = [x, y]를 주면(전투 중 이동) 거기서 걸어서 닿을 수 있는 곳 가운데에서 고른다. 설 곳이 전혀 없으면 null */
  RD.nearestPlace = function (run, x, y, from) {
    const box = { x0: 0.3, y0: RD.FIELD_TOP, x1: RD.COLS - 0.3, y1: RD.ROWS - 0.3 };
    const p = RD.nav.nearestSpot(run.map, x, y, box, from ? RD.nav.reach(run.map, from[0], from[1]) : null);
    return p ? { x: p[0], y: p[1] } : null;
  };
  /* 대기석 유닛을 (x, y)에 내놓을 수 있는가. 지휘력이 꽉 찼으면 전장 유닛 위에 놓아 교대할 때만 된다 */
  RD.swapTarget = function (run, u, x, y) {
    if (u.x != null || RD.placedCount(run) < RD.capOf(run)) return null;
    return RD.unitNear(run, x, y, 0.4);
  };
  RD.offerCost = function (run, o) {
    const price = RD.curseMods(run, run.wave).price;
    if (o.kind === 'relic') return RD.round5(T.relicCost(run.relicBuys) * price);
    if (o.kind === 'skill') return RD.round5(T.skillCost * price);
    let cost = RD.CLASSES[o.cls].cost * (o.lv >= 2 ? 0.9 + T.lvCost[0] : 1);
    if (has(run, 'contract')) cost *= 0.8;
    return RD.round5(cost * price);
  };
  RD.upgradeCost = function (run, u) {
    if (u.lv >= RD.MAX_LV) return null;
    let cost = RD.CLASSES[u.cls].cost * T.lvCost[u.lv - 1];
    if (has(run, 'hammer')) cost *= 0.75;
    return RD.round5(cost);
  };
  RD.sellValue = (run, u) => Math.floor(u.invested * T.sellRatio);
  RD.capCost = (run) => (capBase(run) >= T.maxCap ? null : T.capCost(run.capUps));
  RD.rerollCost = function (run) {
    if (has(run, 'dice') && run.shop.rerolls === 0) return 0;
    return T.rerollCost(run.shop.rerolls - (has(run, 'dice') ? 1 : 0));
  };

  /* ───────── 상점 ───────── */
  /* 이번 판에 상점에서 고용할 수 있는 직업들 (용병 길드) */
  RD.hireable = (run) => (run.guild ? RD.GUILDS[run.guild].classes : Object.keys(RD.CLASSES));
  RD.rollShop = function (run) {
    const rng = run.rng;
    const offers = [];
    const classIds = RD.hireable(run);
    const pool = Object.keys(RD.RELICS).filter((id) => !has(run, id));
    let relicSlot = -1;
    if (run.wave >= 2 && pool.length && rng() < (has(run, 'dice') ? 0.5 : 0.28)) relicSlot = Math.floor(rng() * 3);
    // 전술서: 아직 없는 지휘관 스킬 (칸이 남아 있을 때만 가끔)
    const newSkills = RD.skillPool(run);
    let skillSlot = -1;
    if (run.wave >= 3 && newSkills.length && rng() < 0.16) { skillSlot = Math.floor(rng() * 3); if (skillSlot === relicSlot) skillSlot = (skillSlot + 1) % 3; }
    for (let i = 0; i < 3; i++) {
      if (i === relicSlot) { offers.push({ kind: 'relic', id: RD.pick(rng, pool), sold: false }); continue; }
      if (i === skillSlot) { offers.push({ kind: 'skill', id: RD.pick(rng, newSkills), sold: false }); continue; }
      const lv2 = run.wave >= 20 ? 0.6 : run.wave >= 15 ? 0.45 : run.wave >= 10 ? 0.32 : run.wave >= 5 ? 0.2 : 0; // 뒤로 갈수록 숙련병이 자주 나온다
      offers.push({ kind: 'unit', cls: RD.pick(rng, classIds), lv: rng() < lv2 ? 2 : 1, sold: false });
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
      run.gold -= cost; o.sold = true; run.relicBuys++;
      gainRelic(run, o.id);
      return ok();
    }
    if (o.kind === 'skill') {
      if (!RD.skillPool(run).length || run.skills.some((k) => k.id === o.id)) return fail('더 배울 수 없는 스킬입니다.');
      run.gold -= cost; o.sold = true;
      RD.addSkill(run, o.id);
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
  RD.repairAmount = (run) => RD.DIFFS[run.diffId].repair;
  RD.repair = function (run) {
    if (run.repaired) return fail('성문 수리는 웨이브마다 한 번만 가능합니다.');
    if (run.gateHp >= run.gateMax) return fail('성문이 멀쩡합니다.');
    if (run.gold < T.repairCost) return fail('골드가 부족합니다.');
    run.gold -= T.repairCost; run.repaired = true;
    run.gateHp = Math.min(run.gateMax, run.gateHp + RD.repairAmount(run));
    return ok();
  };

  /* ───────── 강화·판매 ───────── */
  /* choice: 3레벨이 될 때는 전직, 6레벨이 될 때는 각성 (둘 중 하나를 골라 넘긴다) */
  RD.upgrade = function (run, u, choice) {
    const cost = RD.upgradeCost(run, u);
    if (cost == null) return fail('이미 최고 레벨입니다.');
    if (run.gold < cost) return fail('골드가 부족합니다.');
    if (u.lv === RD.SPEC_LV - 1) {
      if (!choice || RD.CLASSES[u.cls].specs.indexOf(choice) < 0) return fail('전직을 선택하세요.');
      u.spec = choice;
    } else if (u.lv === RD.AWAKEN_LV - 1) {
      if (!choice || RD.AWAKENS[u.cls].indexOf(choice) < 0) return fail('각성을 선택하세요.');
      u.awk = choice;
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
  RD.moveUnit = function (run, u, x, y) {
    const chk = RD.canPlaceAt(run, x, y);
    if (!chk.ok) return chk;
    if (u.x == null && RD.placedCount(run) >= RD.capOf(run)) {
      const other = RD.swapTarget(run, u, x, y); // 지휘력이 꽉 찼으면 놓은 자리의 유닛과 교대한다
      if (!other) return fail('지휘력이 부족합니다. 상점에서 지휘력을 올리거나, 전장의 유닛 위에 놓아 교대하세요.');
      x = other.x; y = other.y;
      other.x = null; other.y = null; other.bench = u.bench;
    }
    u.x = x; u.y = y; u.bench = null;
    return ok();
  };
  RD.benchUnit = function (run, u, slot) {
    if (slot == null) { if (u.bench != null) return ok(); slot = RD.freeBench(run); }
    if (slot < 0) return fail('대기석이 가득 찼습니다.');
    const other = RD.benchAt(run, slot);
    if (other === u) return ok();
    if (other) {
      if (u.x != null) { other.x = u.x; other.y = u.y; other.bench = null; }
      else { other.bench = u.bench; }
    }
    u.x = null; u.y = null; u.bench = slot;
    return ok();
  };

  /* ───────── 웨이브 생성 ─────────
   * 웨이브마다 어느 진입로로 무엇이 오는지가 달라진다. 길 자체는 지형이 정한다(성문까지의 최적 경로). */
  RD.genWave = function (run, w) {
    const rng = run.rng, map = run.map;
    const legion = RD.LEGIONS[run.legion];
    const bossId = run.bosses[w] || null;
    const isBoss = !!bossId, isFinal = w === RD.TOTAL_WAVES;
    const cm = RD.curseMods(run, w); // 중간 계약의 대가
    let nElite = RD.ELITE_WAVES[w] || 0;
    const isElite = nElite > 0;
    const act3 = w >= RD.LATE_WAVE, ramp = act3 ? (w - RD.LATE_WAVE + 1) / (RD.TOTAL_WAVES - RD.LATE_WAVE + 1) : 0; // 3막 안에서 0.1 → 1로 차오른다
    if (!isBoss && !isElite && w >= 11 && rng() < (act3 ? 0.75 + 0.15 * ramp : w >= 16 ? 0.75 : 0.4)) nElite = act3 && rng() < 0.15 + 0.35 * ramp ? 2 : 1; // 후반에는 평범한 웨이브에도 정예가 섞여 온다
    const ownElite = nElite; // 계약으로 늘어난 정예는 물량을 줄여 주지 않는다
    if (!isBoss) nElite += cm.elite;
    let budget = T.waveBudget(w) * RD.DIFFS[run.diffId].count;
    // 변이: 후반으로 갈수록 자주 붙고, 13웨이브부터는 두 가지, 23웨이브부터는 세 가지가 겹치기도 한다
    const affixes = [];
    const basePool = Object.keys(RD.AFFIXES).filter((id) => !RD.AFFIXES[id].hell); // 지옥 변이는 지옥 난이도에서만, 따로 뽑는다
    const affixP = act3 ? 0.85 + 0.1 * ramp : w >= 16 ? 0.85 : w >= 11 ? 0.65 : w >= 3 ? 0.42 : 0;
    if (!isBoss && rng() < affixP) {
      const pool = RD.shuffle(rng, basePool);
      affixes.push(pool[0]);
      if (w >= 13 && rng() < (act3 ? 0.6 + 0.25 * ramp : w >= 17 ? 0.6 : 0.35)) {
        affixes.push(pool[1]);
        if (w >= 23 && rng() < 0.1 + 0.4 * ramp) affixes.push(pool[2]);
      }
    }
    const D = RD.DIFFS[run.diffId];
    const diffAffix = D.affix && w >= (D.affixFrom || 1) ? D.affix : 0; // 난이도가 더 붙이는 변이 수
    const moreAffix = cm.affix + (D.hellAffix ? 0 : diffAffix); // 악마의 주사위: 변이가 하나씩 더
    if (!isBoss && moreAffix) {
      const rest = RD.shuffle(rng, basePool.filter((id) => affixes.indexOf(id) < 0));
      for (let i = 0; i < moreAffix && i < rest.length && affixes.length < 4; i++) affixes.push(rest[i]);
    }
    if (!isBoss && D.hellAffix && diffAffix) { // 지옥 난이도: 지옥 전용 변이가 하나씩 더 (위의 한도와 별개)
      const hells = RD.shuffle(rng, Object.keys(RD.AFFIXES).filter((id) => RD.AFFIXES[id].hell));
      for (let i = 0; i < diffAffix && i < hells.length; i++) affixes.push(hells[i]);
    }
    const affix = affixes[0] || null;
    const A = { count: affixes.reduce((k, id) => k * (RD.AFFIXES[id].count || 1), 1) * cm.count };
    if (isBoss) budget *= 0.6; else if (isElite) budget *= ownElite > 2 ? 0.55 : ownElite > 1 ? 0.6 : 0.75; else if (ownElite) budget *= ownElite > 1 ? 0.8 : 0.88;

    let nR;
    if (w <= 1) nR = 1;
    else if (w <= 4) nR = 1 + (rng() < 0.55 ? 1 : 0);
    else if (w <= 10) nR = 2 + (rng() < 0.3 ? 1 : 0);
    else if (!act3) nR = 2 + (rng() < 0.65 ? 1 : 0);
    else nR = 2 + (rng() < 0.7 ? 1 : 0) + (rng() < 0.3 * ramp ? 1 : 0); // 3막: 네 갈래로 오기도 한다
    nR = Math.min(nR, map.entrances.length);
    const routes = RD.shuffle(rng, map.entrances).slice(0, nR).map((e) => { const breach = RD.breachAt(map, e.x, e.y); return { pts: RD.nav.routeToGoal(map, e.x, e.y, null, breach), breach, air: false, entry: [e.x, e.y], info: [] }; });
    const airRoute = () => {
      const e = RD.pick(rng, map.entrances), ex = RD.clamp(e.x, 0.6, RD.COLS - 0.6);
      const gx = RD.nav.gateX(map, ex + (rng() - 0.5) * 3);
      routes.push({ pts: [[ex, -0.5], [gx, RD.ROWS + 0.45]], air: true, entry: [ex, -0.5], info: [] });
      return routes.length - 1;
    };

    const unlocked = legion.pool.filter((id) => RD.MONSTERS[id].minWave <= w);
    let nT = w <= 2 ? 1 + (rng() < 0.5 ? 1 : 0) : w <= 6 ? 2 + (rng() < 0.4 ? 1 : 0) : w <= 13 ? 3 + (rng() < 0.4 ? 1 : 0) : 3 + Math.floor(rng() * 3);
    nT = Math.min(nT, unlocked.length);
    const types = [];
    const cand = unlocked.slice();
    while (types.length < nT) {
      // 막 풀린 몬스터는 자주 나오고, 3막 전용 몬스터는 3막 내내 자주 섞인다
      const wts = cand.map((id) => { const mw = RD.MONSTERS[id].minWave; return 1 + (mw === w ? 4 : 0) + (mw === w - 1 ? 1 : 0) + (mw >= RD.LATE_WAVE ? 2 : 0); });
      let x = rng() * wts.reduce((a, b) => a + b, 0), k = 0;
      while (k < wts.length - 1 && x >= wts[k]) { x -= wts[k]; k++; }
      types.push(cand.splice(k, 1)[0]);
    }

    const groups = [];
    /* 적은 무리를 지어 나온다: pack마리가 gap 간격으로 쏟아지고, rest초 쉬었다가 다음 무리가 온다 */
    const packed = (g) => {
      g.pack = RD.packSize(RD.MONSTERS[g.type], w); g.gap = 0.3;
      g.rest = Math.max(2.4, 4.6 - w * 0.1) * (0.85 + rng() * 0.3);
      return g;
    };
    // 주공 진입로 하나에 병력이 몰린다
    const lw = routes.map((_, i) => (i === 0 ? 1.5 + rng() * 0.9 : 0.45 + rng() * 0.6));
    const lsum = lw.reduce((a, b) => a + b, 0);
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
          if (fn > 0) groups.push(packed({ type: legion.pool[0], route: i, n: fn, t0: t0 + 0.5 }));
        }
        const g = packed({ type: id, route: def.flying ? airRoute() : i, n, t0 });
        groups.push(g);
        t0 += Math.ceil(n / g.pack) * g.rest * 0.5 + 1.5 + rng() * 2.5;
      });
    }

    if (nElite) {
      const heavy = unlocked.filter((id) => { const d = RD.MONSTERS[id]; return !d.flying && !d.explode && !d.range; })
        .sort((a, b) => RD.MONSTERS[b].cost - RD.MONSTERS[a].cost).slice(0, 3);
      const picks = RD.shuffle(rng, heavy.length ? heavy : unlocked.slice(0, 1));
      for (let i = 0; i < nElite; i++) groups.push({ type: picks[i % picks.length], route: nR > 1 ? i % nR : 0, n: 1, t0: 6 + i * 7, gap: 1, elite: true });
    }
    if (isBoss) {
      const flying = RD.MONSTERS[bossId].flying;
      groups.push({ type: bossId, route: flying ? airRoute() : Math.floor(rng() * nR), n: 1, t0: 9, gap: 1, boss: true });
    }

    // ── 군단과 상관없이 섞여 오는 것들: 공습, 땅굴, 투석기 ──
    const extras = [], X = RD.EXTRAS, late = act3 ? 2 : w >= 12 ? 1 : 0, base = T.waveBudget(w) * RD.DIFFS[run.diffId].count;
    if (w >= X.air.from && rng() < X.air.chance[late]) {
      const type = run.legion === 'beasts' && rng() < 0.5 ? 'bat' : 'harpy', def = RD.MONSTERS[type];
      const n = Math.max(2, Math.round((base * X.air.share) / def.cost));
      groups.push({ type, route: airRoute(), n, t0: 4 + rng() * 8, gap: 0.45, pack: Math.min(n, 3 + Math.floor(w / 5)), rest: 5 });
      extras.push({ k: 'air', type, n });
    }
    if (!isBoss && w >= X.tunnel.from && rng() < X.tunnel.chance[late]) {
      const digs = unlocked.filter((id) => { const d = RD.MONSTERS[id]; return !d.flying && !d.explode && !d.range && d.cost <= 5.5; });
      const holes = w >= 23 && rng() < 0.15 + 0.3 * ramp ? 2 : 1, spots = []; // 3막에는 땅굴이 두 곳에 뚫리기도 한다
      for (let h = 0; h < holes && digs.length; h++) {
        let spot = null;
        for (let t = 0; t < 8 && !spot; t++) { const c = RD.tunnelSpot(map, rng); if (c && spots.every((q) => Math.hypot(q.x - c.x, q.y - c.y) > 1.6)) spot = c; }
        if (!spot) break;
        spots.push(spot);
        const type = RD.pick(rng, digs), def = RD.MONSTERS[type];
        const n = Math.max(2, Math.round((base * X.tunnel.share) / def.cost / (holes > 1 ? 1.5 : 1)));
        routes.push({ pts: RD.nav.routeToGoal(map, spot.x, spot.y, null), breach: false, tunnel: true, air: false, entry: [spot.x, spot.y], info: [] });
        groups.push({ type, route: routes.length - 1, n, t0: 9 + rng() * 9 + h * 6, gap: 0.22, pack: n, rest: 1 });
        extras.push({ k: 'tunnel', type, n });
      }
    }
    if (!isBoss && w >= X.shell.from && rng() < X.shell.chance[late]) {
      const n = w >= 26 ? 3 : w >= 15 ? 2 : 1;
      groups.push({ type: 'catapult', route: Math.floor(rng() * nR), n, t0: 3 + rng() * 5, gap: 7 });
      extras.push({ k: 'shell', type: 'catapult', n });
    }

    const typeList = listWave(run, groups, routes);
    const fires = D.fires ? RD.fireSpots(run, routes, w, rng) : null; // 지옥 난이도: 업화의 땅 (다른 난이도의 난수 흐름은 건드리지 않게 맨 끝에서 뽑는다)
    return { index: w, groups, routes, affix, affixes, typeList, extras, fires, isBoss, isFinal, isElite: nElite > 0, total: groups.reduce((n, g) => n + g.n, 0) };
  };

  /* 길마다 무엇이 오는지(route.info)와 종류별 합계(typeList)를 적는다 — 준비 단계의 예고에 쓴다 */
  function listWave(run, groups, routes) {
    for (const g of groups) {
      const list = routes[g.route].info;
      const same = list.find((e) => e.type === g.type && !!e.elite === !!g.elite);
      if (same) same.n += g.n; else list.push({ type: g.type, n: g.n, elite: !!g.elite, boss: !!g.boss });
    }
    for (const rt of routes) rt.siege = siegePath(run, rt);
    const typeList = [];
    for (const g of groups) {
      const key = g.type + (g.elite ? '*' : '');
      let e = typeList.find((x) => x.key === key);
      if (!e) { e = { key, type: g.type, n: 0, elite: !!g.elite, boss: !!g.boss, pack: 0 }; typeList.push(e); }
      e.n += g.n; e.pack = Math.max(e.pack, Math.min(g.pack || 1, g.n));
    }
    return typeList;
  }

  /* ───────── 황금 사냥(보너스 라운드) ─────────
   * BONUS_AFTER 웨이브(중간 보스)를 막으면 다음 웨이브 전에 한 번 열린다. 웨이브로 치지 않는다(run.wave는 이미 다음 웨이브 번호다).
   * 황금 몬스터들이 예고된 길로 달아나고, 보물 고블린 한 마리가 섞여 온다. 판의 난수 흐름과 따로 뽑아, 있든 없든 뒤의 웨이브가 달라지지 않는다. */
  RD.genBonus = function (run, after) {
    const GB = T.gold, map = run.map, tier = Math.max(0, RD.BONUS_AFTER.indexOf(after));
    const rng = RD.makeRng((Math.imul(run.seed ^ 0x6f1d5eed, 0x9e3779b1) + after * 7919) >>> 0);
    const nR = Math.min(2, map.entrances.length);
    const routes = RD.shuffle(rng, map.entrances).slice(0, nR).map((e) => { const breach = RD.breachAt(map, e.x, e.y); return { pts: RD.nav.routeToGoal(map, e.x, e.y, null, breach), breach, air: false, entry: [e.x, e.y], info: [] }; });
    const groups = [];
    const share = (n, i) => (nR === 1 ? n : i === 0 ? Math.ceil(n * 0.6) : n - Math.ceil(n * 0.6)); // 주공 길에 조금 더 몰린다
    for (let i = 0; i < nR; i++) {
      const n = share(GB.gob[tier], i), pack = GB.pack[tier];
      if (n > 0) groups.push({ type: 'goldgob', route: i, n, t0: 1.5 + (i * 3) % 4, gap: 0.22, pack, rest: GB.span / Math.ceil(n / pack) });
      const k = share(GB.boar[tier], i);
      if (k > 0) groups.push({ type: 'goldboar', route: i, n: k, t0: 5 + i * 2.5, gap: GB.span / k });
    }
    groups.push({ type: 'goldking', route: 0, n: 1, t0: 10, gap: 1, treasure: true });
    const typeList = listWave(run, groups, routes);
    return { index: run.wave, bonus: tier + 1, after, groups, routes, affix: null, affixes: [], typeList, extras: [], fires: null,
      isBoss: false, isFinal: false, isElite: false, total: groups.reduce((n, g) => n + g.n, 0) };
  };
  /* 보물 고블린의 전리품: 유닛·지휘관 스킬·유물 가운데 하나를 뽑아 바로 준다.
   * 받을 수 없는 종류(대기석이 가득 참, 스킬 칸이 가득 참, 남은 유물 없음)는 빼고 뽑는다. 하나도 못 받으면 골드를 준다. */
  RD.grantTreasure = function (run) {
    const rng = run.rng, GB = T.gold;
    const relics = Object.keys(RD.RELICS).filter((r) => !has(run, r)), skills = RD.skillPool(run), slot = RD.freeBench(run);
    const kinds = [];
    if (slot >= 0) kinds.push('unit');
    if (skills.length) kinds.push('skill');
    if (relics.length) kinds.push('relic');
    if (!kinds.length) { run.gold += GB.fallback; run.stats.earned += GB.fallback; return { kind: 'gold', gold: GB.fallback, name: '골드 +' + GB.fallback, desc: '대기석과 스킬 칸이 가득 차고 유물도 모두 가져서, 보물 대신 골드를 받았습니다.' }; }
    const kind = RD.pick(rng, kinds);
    if (kind === 'unit') {
      const u = makeUnit(run, RD.pick(rng, Object.keys(RD.CLASSES)), GB.unitLv);
      u.bench = slot;
      return { kind, id: u.cls, unit: u.id, lv: u.lv, name: RD.CLASSES[u.cls].name, desc: RD.CLASSES[u.cls].desc };
    }
    if (kind === 'skill') { const id = RD.pick(rng, skills); RD.addSkill(run, id); return { kind, id, name: RD.SKILLS[id].name, desc: RD.SKILLS[id].desc }; }
    const id = RD.pick(rng, relics);
    gainRelic(run, id);
    return { kind, id, name: RD.RELICS[id].name, desc: RD.RELICS[id].desc };
  };

  /* 지옥 난이도 '업화의 땅': 이번 웨이브에 불기둥이 솟을 자리들 [{ x, y, r }].
   * 주로 적이 오는 길 위(돌격 구역 밖)에서 고른다 — 지키기 좋은 길목일수록 불바다가 되기 쉽다. */
  RD.fireSpots = function (run, routes, w, rng) {
    const HL = T.hell, map = run.map, n = HL.fireN(w), spots = [];
    const ground = routes.filter((rt) => !rt.air && !rt.tunnel), rush2 = T.rush.r * T.rush.r;
    const pointOn = (pts, k) => { // 길 전체 길이의 k(0~1) 지점
      let len = 0;
      for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      let at = len * k;
      for (let i = 1; i < pts.length; i++) {
        const seg = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        if (at <= seg && seg > 0) return [pts[i - 1][0] + ((pts[i][0] - pts[i - 1][0]) * at) / seg, pts[i - 1][1] + ((pts[i][1] - pts[i - 1][1]) * at) / seg];
        at -= seg;
      }
      return pts[pts.length - 1];
    };
    for (let t = 0; t < 80 && spots.length < n; t++) {
      let x, y;
      if (ground.length && rng() < 0.8) { // 길 위의 한 점에서 조금 비껴난 곳
        const p = pointOn(RD.pick(rng, ground).pts, rng());
        x = p[0] + (rng() - 0.5) * 1.2; y = p[1] + (rng() - 0.5) * 1.2;
      } else { x = rng() * RD.COLS; y = rng() * RD.ROWS; }
      x = Math.round(RD.clamp(x, 0.8, RD.COLS - 0.8) * 100) / 100; y = Math.round(RD.clamp(y, RD.FIELD_TOP + 0.6, RD.ROWS - 0.9) * 100) / 100;
      if (RD.nav.blockedAt(map, x, y)) continue;
      if (ground.some((rt) => (rt.entry[0] - x) * (rt.entry[0] - x) + (rt.entry[1] - y) * (rt.entry[1] - y) < rush2)) continue; // 돌격 구역 안은 어차피 싸울 자리가 아니다
      if (spots.some((q) => Math.hypot(q.x - x, q.y - y) < 2.0)) continue;
      spots.push({ x, y, r: HL.fireR });
    }
    return spots;
  };

  /* 땅굴이 뚫릴 자리: 성문에서 1.8~3.8칸 떨어진, 사방이 트인 곳 (전열 뒤쪽이 되기 쉽다) */
  RD.tunnelSpot = function (map, rng) {
    const G = RD.GRID, cands = [];
    for (let gy = 4; gy < G.GH - 2; gy++) for (let gx = 1; gx < G.GW - 1; gx++) {
      const d = map.goalBase[gy * G.GW + gx];
      if (!(d >= 1.8 && d <= 3.8)) continue;
      let open = true;
      for (let dy = -1; dy <= 1 && open; dy++) for (let dx = -1; dx <= 1; dx++) if (map.blk[(gy + dy) * G.GW + gx + dx] !== 0) { open = false; break; }
      if (open) cands.push({ x: (gx + 0.5) * G.CS, y: (gy + 0.5) * G.CS });
    }
    return cands.length ? RD.pick(rng, cands) : null;
  };

  /* ───────── 바리케이드 ─────────
   * 1칸 × 1칸(격자 2×2)짜리 통행 불가 설치물. 적은 돌아가야 한다. 길을 완전히 막는 배치는 허용하지 않는다. */
  const BK = RD.TERRAIN.barricade, GW = RD.GRID.GW, GH = RD.GRID.GH;
  const barrCells = (o) => [o.gy * GW + o.gx, o.gy * GW + o.gx + 1, (o.gy + 1) * GW + o.gx, (o.gy + 1) * GW + o.gx + 1];
  RD.barrCenter = (o) => ({ x: (o.gx + 1) * 0.5, y: (o.gy + 1) * 0.5 });
  RD.barrOwned = (run) => run.barricades.length + run.barrStock;
  RD.barrCost = (run) => (RD.barrOwned(run) >= T.barrMax ? null : T.barrCost(RD.barrOwned(run)));
  RD.barrAt = function (run, x, y) {
    return run.barricades.find((o) => x >= o.gx * 0.5 && x < (o.gx + 2) * 0.5 && y >= o.gy * 0.5 && y < (o.gy + 2) * 0.5) || null;
  };
  function applyBarrs(run, list) {
    const m = run.map;
    for (let i = 0; i < m.blk.length; i++) if (m.blk[i] === BK) m.blk[i] = 0;
    for (const o of list) for (const i of barrCells(o)) m.blk[i] = BK;
    RD.nav.rebuild(m);
  }
  /* 공성형(공성추·일부 보스)이 오는 길: 바리케이드를 돌아가지 않고 부수며 직진한다. 예고된 길과 다를 때만 따로 적어 둔다 */
  function siegePath(run, rt) {
    if (rt.air || !run.barricades.length || !rt.info.some((e) => RD.MONSTERS[e.type].siege)) return null;
    const pts = RD.nav.routeToGoal(run.map, rt.entry[0], rt.entry[1], null, true);
    return JSON.stringify(pts) === JSON.stringify(rt.pts) ? null : pts;
  }
  RD.refreshRoutes = function (run) {
    if (!run.next) return;
    for (const rt of run.next.routes) {
      if (rt.air) continue;
      rt.breach = RD.breachAt(run.map, rt.entry[0], rt.entry[1]); // 너무 멀리 돌리면 적이 부수고 직진한다
      rt.pts = RD.nav.routeToGoal(run.map, rt.entry[0], rt.entry[1], null, rt.breach);
      rt.siege = siegePath(run, rt);
    }
  };
  /* 전투에서 부서진 것을 되살리고, 지형·길 정보를 현재 목록에 맞춘다 */
  RD.syncBarricades = function (run) { applyBarrs(run, run.barricades); RD.refreshRoutes(run); };
  /* (x, y)를 중심으로 놓을 수 있는지. self = 옮기는 중인 바리케이드 */
  RD.canBarricadeAt = function (run, x, y, self) {
    const m = run.map;
    const gx = Math.round(x * 2) - 1, gy = Math.round(y * 2) - 1, o = { gx, gy };
    if (gx < 0 || gx + 1 >= GW || gy < 2 || gy + 1 > GH - 3) return Object.assign(fail('그곳에는 설치할 수 없습니다.'), o);
    for (const i of barrCells(o)) {
      if (m.blk[i] !== 0 && !(self && m.blk[i] === BK && barrCells(self).indexOf(i) >= 0)) return Object.assign(fail('지형이나 다른 바리케이드와 겹칩니다.'), o);
    }
    const cx = (gx + 1) * 0.5, cy = (gy + 1) * 0.5;
    for (const u of run.units) if (u.x != null && Math.abs(u.x - cx) < 0.72 && Math.abs(u.y - cy) < 0.72) return Object.assign(fail('유닛과 너무 가깝습니다.'), o);
    for (const e of m.entrances) if (Math.abs(e.gx - gx - 0.5) <= 2.5 && Math.abs(e.gy - gy - 0.5) <= 2.5) return Object.assign(fail('적 진입로 바로 앞에는 설치할 수 없습니다.'), o);
    if (run.next) for (const rt of run.next.routes) if (rt.tunnel && Math.abs(rt.entry[0] - cx) < 1 && Math.abs(rt.entry[1] - cy) < 1) return Object.assign(fail('땅굴 위에는 설치할 수 없습니다.'), o);
    applyBarrs(run, run.barricades.filter((b) => b !== self).concat([o]));
    let open = m.entrances.every((e) => isFinite(m.goal[e.gy * GW + e.gx]));
    if (open) for (const u of run.units) { if (u.x == null) continue; const c = RD.nav.cellOf(u.x, u.y); if (c < 0 || !isFinite(m.goal[c])) { open = false; break; } }
    applyBarrs(run, run.barricades);
    return open ? Object.assign(ok(), o) : Object.assign(fail('길을 완전히 막을 수는 없습니다.'), o);
  };
  const breachWarn = (run) => (run.next && run.next.routes.some((rt) => rt.breach) ? '길을 너무 멀리 돌렸습니다. 적이 돌아가지 않고 바리케이드를 부수며 지나갑니다.' : null);
  RD.buyBarricade = function (run) {
    const cost = RD.barrCost(run);
    if (cost == null) return fail('바리케이드를 더 가질 수 없습니다.');
    if (run.gold < cost) return fail('골드가 부족합니다.');
    run.gold -= cost; run.barrStock++;
    return ok();
  };
  RD.placeBarricade = function (run, x, y) {
    if (run.barrStock <= 0) return fail('남은 바리케이드가 없습니다.');
    const chk = RD.canBarricadeAt(run, x, y, null);
    if (!chk.ok) return chk;
    run.barricades.push({ id: run.uid++, gx: chk.gx, gy: chk.gy });
    run.barrStock--;
    RD.syncBarricades(run);
    return ok({ warn: breachWarn(run) });
  };
  RD.moveBarricade = function (run, o, x, y) {
    const chk = RD.canBarricadeAt(run, x, y, o);
    if (!chk.ok) return chk;
    o.gx = chk.gx; o.gy = chk.gy;
    RD.syncBarricades(run);
    return ok({ warn: breachWarn(run) });
  };
  RD.pickupBarricade = function (run, o) {
    run.barricades.splice(run.barricades.indexOf(o), 1); run.barrStock++;
    RD.syncBarricades(run);
    return ok();
  };
  RD.barrSellValue = (run) => Math.floor(T.barrCost(Math.max(0, RD.barrOwned(run) - 1)) * T.sellRatio);
  RD.sellBarricade = function (run, o) {
    if (!o && run.barrStock <= 0) return fail('팔 바리케이드가 없습니다.');
    run.gold += RD.barrSellValue(run);
    if (o) run.barricades.splice(run.barricades.indexOf(o), 1); else run.barrStock--;
    RD.syncBarricades(run);
    return ok();
  };

  /* ───────── 지휘관 스킬 ───────── */
  RD.addSkill = function (run, id) {
    if (run.skills.length >= T.skillMax || run.skills.some((k) => k.id === id)) return false;
    run.skills.push({ id, readyAt: run.wave, usedAt: 0 });
    return true;
  };
  /* 아직 배우지 않은 스킬 (칸이 가득 찼으면 빈 목록) */
  RD.skillPool = function (run) {
    if (run.skills.length >= T.skillMax) return [];
    return Object.keys(RD.SKILLS).filter((id) => !run.skills.some((k) => k.id === id));
  };
  /* 0 = 지금 쓸 수 있음, n = n웨이브 뒤 */
  RD.skillWait = (run, sk) => Math.max(0, sk.readyAt - run.wave);

  /* ───────── 함정 ─────────
   * 길을 막지 않는 설치물. 칸 없이 자유롭게 놓고, 함정끼리만 조금 떨어져 있으면 된다. */
  RD.trapsOwned = (run) => run.traps.length + run.trapStock.spike + run.trapStock.oil + run.trapStock.keg;
  const trapCount = (run, type) => run.traps.filter((o) => o.type === type).length + run.trapStock[type];
  RD.trapCost = function (run, type) {
    if (RD.trapsOwned(run) >= T.trapMax) return null;
    return RD.round5((RD.TRAPS[type].cost + 10 * trapCount(run, type)) * RD.curseMods(run, run.wave).price);
  };
  RD.trapAt = function (run, x, y) {
    let best = null, bd = 0.45 * 0.45;
    for (const o of run.traps) { const d = (o.x - x) * (o.x - x) + (o.y - y) * (o.y - y); if (d < bd) { bd = d; best = o; } }
    return best;
  };
  RD.canTrapAt = function (run, x, y, self) {
    if (x < 0.3 || x > RD.COLS - 0.3 || y < RD.FIELD_TOP || y > RD.ROWS - 0.3) return fail('전장 밖에는 설치할 수 없습니다.');
    if (RD.nav.blockedAt(run.map, x, y)) return fail('지형이나 바리케이드 위에는 설치할 수 없습니다.');
    for (const o of run.traps) {
      if (o !== self && (o.x - x) * (o.x - x) + (o.y - y) * (o.y - y) < 0.7 * 0.7) return fail('다른 함정과 너무 가깝습니다.');
    }
    return ok();
  };
  RD.buyTrap = function (run, type) {
    const cost = RD.trapCost(run, type);
    if (cost == null) return fail('함정을 더 가질 수 없습니다.');
    if (run.gold < cost) return fail('골드가 부족합니다.');
    run.gold -= cost; run.trapStock[type]++;
    return ok();
  };
  RD.placeTrap = function (run, type, x, y) {
    if (!(run.trapStock[type] > 0)) return fail('남은 함정이 없습니다.');
    const chk = RD.canTrapAt(run, x, y, null);
    if (!chk.ok) return chk;
    run.traps.push({ id: run.uid++, type, x, y });
    run.trapStock[type]--;
    return ok();
  };
  RD.moveTrap = function (run, o, x, y) {
    const chk = RD.canTrapAt(run, x, y, o);
    if (!chk.ok) return chk;
    o.x = x; o.y = y;
    return ok();
  };
  RD.pickupTrap = function (run, o) {
    run.traps.splice(run.traps.indexOf(o), 1); run.trapStock[o.type]++;
    return ok();
  };
  RD.trapSellValue = (run, type) => Math.floor((RD.TRAPS[type].cost + 10 * Math.max(0, trapCount(run, type) - 1)) * T.sellRatio);
  RD.sellTrap = function (run, o) {
    run.gold += RD.trapSellValue(run, o.type);
    run.traps.splice(run.traps.indexOf(o), 1);
    return ok();
  };

  /* ───────── 운명의 룰렛(중간 계약) ─────────
   * 받으면 보상을 얻고, 대가는 다음 웨이브부터 dur 웨이브 동안 이어진다. */
  RD.applyPact = function (run, id) {
    const P = RD.PACTS[id];
    if (!P || !run.pactDue) return fail('지금은 계약할 수 없습니다.');
    const rng = run.rng;
    let note = P.boon;
    if (P.gold) run.gold += P.gold;
    if (id === 'relic') {
      const pool = Object.keys(RD.RELICS).filter((r) => !has(run, r));
      if (pool.length) {
        const r = RD.pick(rng, pool);
        gainRelic(run, r); note = '유물: ' + RD.RELICS[r].name;
      } else { run.gold += 120; note = '남은 유물이 없어 골드 +120'; }
      run.gateMax = Math.max(5, run.gateMax - 5); run.gateHp = Math.min(run.gateHp, run.gateMax);
    } else if (id === 'recruit') {
      const slot = RD.freeBench(run);
      if (slot >= 0) { const u = makeUnit(run, RD.pick(rng, Object.keys(RD.CLASSES)), 2); u.bench = slot; note = '★★ ' + RD.CLASSES[u.cls].name + ' 합류'; }
      else { run.gold += 100; note = '대기석이 가득 차 골드 +100'; }
    } else if (id === 'forge') {
      const cands = run.units.filter((u) => u.lv < RD.MAX_LV).sort((a, b) => b.lv - a.lv);
      run.gold = Math.floor(run.gold / 2);
      if (cands.length) {
        const u = cands[0];
        if (u.lv === RD.SPEC_LV - 1) u.spec = RD.pick(rng, RD.CLASSES[u.cls].specs);
        if (u.lv === RD.AWAKEN_LV - 1) u.awk = RD.pick(rng, RD.AWAKENS[u.cls]);
        u.invested += RD.round5(RD.CLASSES[u.cls].cost * T.lvCost[u.lv - 1]); u.lv++;
        note = RD.CLASSES[u.cls].name + ' Lv.' + u.lv + (u.spec && u.lv === RD.SPEC_LV ? ' (' + RD.SPECS[u.spec].name + ')' : '') + (u.awk && u.lv === RD.AWAKEN_LV ? ' (' + RD.AWKS[u.awk].name + ')' : '');
      } else note = '강화할 유닛이 없었습니다';
    } else if (id === 'tactic') {
      const pool = RD.skillPool(run);
      if (pool.length) { const k = RD.pick(rng, pool); RD.addSkill(run, k); note = '새 스킬: ' + RD.SKILLS[k].name; }
      else { run.gold += 120; note = '스킬 칸이 가득 차 골드 +120'; }
    } else if (id === 'mason') { run.gateMax += 4; run.gateHp = run.gateMax; }
    else if (id === 'command') { if (capBase(run) >= T.maxCap) { run.gold += 120; note = '지휘력이 이미 최대라 골드 +120'; } else run.capUps++; }
    else if (id === 'trapper') { run.trapStock.spike += 2; run.trapStock.keg += 1; }
    if (P.dur) run.curses.push({ id, until: run.wave + P.dur - 1 });
    run.pactDue = false; run.pactsTaken++;
    // 대가가 바로 다음 웨이브부터 반영되도록 다시 짠다 (황금 사냥이 먼저 끼어 있으면 다음 웨이브는 그 뒤에 짠다)
    if (!run.next.bonus) run.next = RD.genWave(run, run.wave);
    return ok({ note });
  };
  RD.declinePact = function (run) { run.pactDue = false; return ok(); };
  /* 지금 걸려 있는 대가 목록: [{ id, left }] */
  RD.activeCurses = (run) => run.curses.filter((c) => run.wave <= c.until).map((c) => ({ id: c.id, left: c.until >= 99 ? null : c.until - run.wave + 1 }));

  /* ───────── 전투 진입·정산 ───────── */
  RD.beginBattle = function (run, opts) {
    if (RD.placedCount(run) === 0) return null;
    run.phase = 'battle';
    return RD.createBattle(run, opts);
  };
  RD.endBattle = function (run, battle) {
    const w = run.wave;
    if (run.barricades.length) RD.syncBarricades(run); // 부서진 바리케이드는 다음 웨이브에 다시 세워진다
    run.gateHp = Math.max(0, battle.gateHp);
    run.stats.kills += battle.kills;
    run.stats.leaks += battle.leaks;
    run.stats.earned += battle.gold;
    const res = { wave: w, kills: battle.kills, leaks: battle.leaks, killGold: battle.gold, bonus: 0, lost: false, won: false };
    if (battle.bonus) { // 황금 사냥: 웨이브로 치지 않는다. 방어 보상도 부상도 없고, 끝나면 미뤄 둔 다음 웨이브를 짠다
      res.hunt = { total: battle.total, fled: battle.fled, treasure: battle.treasure, reward: battle.treasure ? RD.grantTreasure(run) : null };
      run.next = RD.genWave(run, run.wave);
      run.phase = 'prep';
      return res;
    }
    if (run.gateHp <= 0) { run.over = true; run.won = false; run.phase = 'over'; res.lost = true; return res; }
    res.bonus = T.clearBonus(w) + (has(run, 'goldPouch') ? 15 : 0);
    run.gold += res.bonus; run.stats.earned += res.bonus;
    if (has(run, 'masonry')) run.gateHp = Math.min(run.gateMax, run.gateHp + 1);
    if (w >= RD.TOTAL_WAVES) { run.over = true; run.won = true; run.phase = 'over'; res.won = true; return res; }
    if (RD.DIFFS[run.diffId].wounds) { // 지옥 난이도 '죽음의 무게': 쓰러진 채 전투가 끝난 유닛은 다음 웨이브를 쉰다
      res.hurt = 0;
      for (const bu of battle.units) if (!bu.alive && bu.ref) { bu.ref.hurt = w + 1; res.hurt++; }
    }
    run.wave++;
    run.pactDue = RD.PACT_WAVES.indexOf(w) >= 0; // 운명의 룰렛을 돌릴 차례
    run.next = RD.BONUS_AFTER.indexOf(w) >= 0 ? RD.genBonus(run, w) : RD.genWave(run, run.wave); // 중간 보스를 막았으면 황금 사냥부터
    run.shop.rerolls = 0; run.repaired = false;
    RD.rollShop(run);
    run.phase = 'prep';
    return res;
  };

  /* ───────── 저장·이어하기 ─────────
   * 준비 단계의 상태를 글자로 만든다. 전장(지형)은 같은 시드로 다시 만들고 그 위에 진행 상황을 덮어쓴다.
   * 데이터 구조가 바뀌면 SAVE_VER를 올려 예전 저장을 버린다. */
  RD.SAVE_VER = 12;
  const SAVE_KEYS = ['wave', 'gold', 'gateMax', 'gateHp', 'capUps', 'relicBuys', 'uid', 'barrStock', 'trapStock', 'curses', 'pactDue', 'pactsTaken',
    'repaired', 'stats', 'relics', 'units', 'barricades', 'traps', 'skills', 'shop', 'next', 'bosses'];
  RD.saveRun = function (run) {
    if (!run || run.over || run.phase !== 'prep') return null;
    const o = { v: RD.SAVE_VER, seed: run.seed, setup: run.setup, rng: run.rng.get() };
    for (const k of SAVE_KEYS) o[k] = run[k];
    return JSON.stringify(o);
  };
  /* 저장된 판의 겉모습만 읽는다(이어하기 버튼에 보여 줄 것). 못 쓰는 저장이면 null */
  RD.peekSave = function (text) {
    let o = null;
    try { o = JSON.parse(text); } catch (e) { return null; }
    if (!o || o.v !== RD.SAVE_VER || !o.setup || !RD.SQUADS[o.setup.squad] || !RD.LEGIONS[o.setup.legion] || !RD.MAPS[o.setup.map] || !(o.wave >= 1)) return null;
    return o;
  };
  RD.loadRun = function (text) {
    const o = RD.peekSave(text);
    if (!o) return null;
    try {
      const run = RD.newRun(o.setup, o.seed);
      for (const k of SAVE_KEYS) if (o[k] !== undefined) run[k] = o[k];
      if (run.units.some((u) => !RD.CLASSES[u.cls]) || !run.next || !run.next.routes) return null;
      run.rng.set(o.rng);
      run.phase = 'prep'; run.over = false; run.won = false;
      RD.syncBarricades(run);
      return run;
    } catch (e) { return null; }
  };

  function ok(extra) { return Object.assign({ ok: true }, extra || {}); }
  function fail(msg) { return { ok: false, msg }; }
})(typeof window !== 'undefined' ? window : globalThis);

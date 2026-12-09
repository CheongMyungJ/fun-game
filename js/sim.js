/* 룰렛 디펜스 — 전투 시뮬레이션 (DOM 비의존, 고정 시간 간격으로 stepBattle 호출)
 * 평면 전장: 몬스터는 굽은 길(route)을 따라 성벽으로 가고, 유닛은 자기 자리(post) 주변에서 움직이며 싸운다. */
(function (root) {
  'use strict';
  const RD = root.RD;
  const T = RD.TUNE;
  const W = RD.COLS, H = RD.ROWS;
  const d2 = (a, b) => { const dx = a.x - b.x, dy = a.y - b.y; return dx * dx + dy * dy; };
  RD.AURA_R = 1.6;   // 음유시인 오라 반경
  const WARSONG = { haste: 0.28, amp: 0.1 };

  /* ───────── 편성 시너지 ─────────
   * list: 전장에 있는 유닛들. 직업별 수와 단계를 돌려준다. */
  RD.synergyOf = function (list) {
    const counts = {}, tier = {};
    for (const u of list) counts[u.cls] = (counts[u.cls] || 0) + 1;
    for (const cls of Object.keys(RD.SYNERGY)) {
      let t = 0;
      RD.SYNERGY[cls].tiers.forEach((tr, i) => { if ((counts[cls] || 0) >= tr[0]) t = i + 1; });
      tier[cls] = t;
    }
    return { counts, tier, doc: null };
  };
  const postOf = (u) => [u.px != null ? u.px : u.x, u.py != null ? u.py : u.y]; // 오라와 교리는 유닛의 '자리'를 기준으로 본다

  /* ───────── 전투 교리 ─────────
   * 이번 판의 교리(run.doctrine)를 편성 list에 견준다. 교리가 없는 판이면 null.
   * 돌려주는 값: { id, def, c(판정에 쓴 수치), on(조건을 채웠는가), text(지금 상태 한 줄), has(u)(이 유닛이 보너스를 받는가) } */
  RD.doctrineOf = function (run, list) {
    const D = run && RD.DOCTRINES[run.doctrine];
    if (!D) return null;
    const c = { n: list.length, counts: {}, role: { melee: 0, shot: 0, aid: 0 }, top: 0, topN: 0, gap: {} };
    for (const u of list) {
      c.counts[u.cls] = (c.counts[u.cls] || 0) + 1; c.role[RD.ROLE[u.cls]]++;
      if (u.lv > c.top) { c.top = u.lv; c.topN = 1; } else if (u.lv === c.top) c.topN++;
    }
    if (D.gap) { // 유닛마다 가장 가까운 아군과의 거리
      for (const u of list) {
        const [x, y] = postOf(u);
        let bd = Infinity;
        for (const o of list) { if (o === u || o.id === u.id) continue; const [ox, oy] = postOf(o); bd = Math.min(bd, Math.hypot(ox - x, oy - y)); }
        c.gap[u.id] = bd;
      }
    }
    const on = c.n > 0 && D.on(c);
    return { id: run.doctrine, def: D, c, on, text: D.prog(c), has: (u) => on && (!D.who || !!D.who(u, c)) };
  };

  /* ───────── 음유시인의 오라 ─────────
   * 노래는 반경 안에서 가장 가까운 아군 TUNE.auraMax명까지만 듣는다(음유시인마다 따로 센다).
   * list: 전장의 유닛들, syn: RD.synergyOf 결과. 돌려주는 값: { 유닛 id: { haste, amp, dr, from: [음유시인 id] } } */
  RD.auraPlan = function (list, syn) {
    const R = RD.AURA_R + (syn && syn.tier.bard ? 0.5 : 0), out = {};
    for (const b of list) {
      if (b.cls !== 'bard') continue;
      const [bx, by] = postOf(b), near = [];
      if (bx == null) continue;
      for (const u of list) {
        if (u === b || u.id === b.id) continue;
        const [x, y] = postOf(u);
        if (x == null) continue;
        const dd = (x - bx) * (x - bx) + (y - by) * (y - by);
        if (dd <= R * R) near.push([dd, u]);
      }
      near.sort((a, z) => a[0] - z[0] || a[1].id - z[1].id);
      const warsong = b.spec === 'warsong';
      for (const [, u] of near.slice(0, T.auraMax)) {
        const e = out[u.id] || (out[u.id] = { haste: 0, amp: 0, dr: 0, from: [] });
        e.haste = Math.max(e.haste, warsong ? WARSONG.haste : 0.2);
        if (warsong) e.amp = WARSONG.amp;
        if (b.awk === 'anthem') e.dr = 0.12; // 수호의 노래
        e.from.push(b.id);
      }
    }
    return out;
  };

  /* ───────── 유닛 능력치 계산 ─────────
   * u: {cls, lv, spec, x, y}, aura: RD.auraPlan 결과(누가 노래를 듣는가), syn: RD.synergyOf 결과에 교리 판정(syn.doc)을 붙인 것. 둘 다 없어도 된다 */
  RD.computeStats = function (run, u, aura, syn) {
    const C = RD.CLASSES[u.cls];
    const has = (id) => run.relics.indexOf(id) >= 0;
    let hp = C.hp * T.lvHp[u.lv - 1];
    let atk = (C.atk || 0) * T.lvAtk[u.lv - 1];
    let heal = (C.heal || 0) * T.lvAtk[u.lv - 1];
    let interval = C.interval, range = C.range, armor = C.armor || 0, splash = C.splash || 0;
    let block = C.block, move = C.move;
    const melee = C.kind === 'melee';
    const st = { kind: C.kind, dmgType: C.dmgType, pierce: !!C.pierce, hitsFlying: !melee, leash: C.leash || 0, engageR: melee ? 0.75 : 0.55 };

    switch (u.spec) {
      case 'berserker': interval /= 1.25; st.lifesteal = 0.2; break;
      case 'blademaster': st.whirl = 0.7; st.whirlMax = 5; range = 1.15; break;
      case 'thorn': armor += 2; st.thorns = 0.45; break;
      case 'taunt': hp *= 1.15; st.taunt = true; st.engageR = 1.7; block += 2; break;
      case 'sniper': range += 1.2; atk *= 1.35; st.pierceArmor = true; st.prio = 'tough'; break;
      case 'volley': st.volley = 3; st.volleyMul = 0.75; st.antiAir = 1.5; break;
      case 'pyro': splash *= 1.4; st.burn = 0.15; break;
      case 'cryo': range += 0.5; st.chill = { amt: 0.3, dur: 2.5 }; break;
      case 'bishop': st.healAll = 0.55; break;
      case 'warden': range += 0.6; st.ward = { amt: 0.2, dur: 3 }; break;
      case 'dragoon': range += 0.5; atk *= 1.2; st.hitsFlying = true; break;
      case 'phalanx': hp *= 1.3; armor += 2; block += 1; st.knockback = 0.3; break;
      case 'lullaby': st.lull = { radius: 2.0, amt: 0.2 }; break;
      default: break;
    }
    if (C.hex) st.hex = { dur: C.hex.dur, vuln: C.hex.vuln, weak: u.spec === 'enfeeble' ? 0.3 : 0, dps: u.spec === 'plague' ? 0.025 : 0 };
    let turMul = 1, turHaste = 1; // 포탑 피해·발사 속도 배율
    switch (u.awk) { // 6레벨 각성
      case 'execute': st.execute = { below: 0.3, mul: 1.8 }; break;
      case 'bloodlust': st.killHeal = 0.1; break;
      case 'unyielding': st.lastStand = 0.4; break;
      case 'daunt': st.daunt = 0.25; break;
      case 'deadeye': st.crit = { p: 0.25, mul: 2 }; break;
      case 'skyhunter': range += 0.4; st.antiAir = (st.antiAir || 1) * 1.8; break;
      case 'overload': st.overload = { every: 4, splash: 1.4, dmg: 1.4 }; break;
      case 'focus': st.focus = 0.6; break;
      case 'revive': st.revive = 0.5; break;
      case 'cleanse': st.cleanse = true; break;
      case 'sunder': st.pierceArmor = true; break;
      case 'hamstring': st.hamstring = { amt: 0.3, dur: 2 }; break;
      case 'discord': st.discord = { radius: 2.0, amt: 0.12 }; break;
      case 'apshot': st.turretAp = true; turMul *= 1.15; break;
      case 'rapid': turHaste *= 1.35; break;
      case 'deephex': if (st.hex) st.hex.vuln = 0.35; break;
      case 'widehex': splash *= 1.7; if (st.hex) st.hex.dur += 2; break;
      default: break;
    }
    if (C.aura) st.aura = u.spec === 'warsong' ? { haste: WARSONG.haste, amp: WARSONG.amp } : { haste: C.aura.haste, amp: 0 };

    if (has('heart')) hp *= 1.25;
    if (has('warDrum')) interval /= 1.12;
    if (C.dmgType === 'magic' && has('crystal')) atk *= 1.3;
    if (C.dmgType === 'phys' && has('whetstone')) atk *= 1.2;
    if (has('chalice')) heal *= 1.4;
    if (has('boots')) move *= 1.4;
    const shooter = C.kind === 'ranged' || C.kind === 'magic';
    if (shooter && has('lens')) range += 0.7;

    const tier = syn ? syn.tier[u.cls] || 0 : 0;
    if (tier) {
      if (u.cls === 'sword') interval /= 1 + 0.1 * tier;
      else if (u.cls === 'guard') hp *= 1 + 0.15 * tier;
      else if (u.cls === 'archer') range += 0.3 * tier;
      else if (u.cls === 'mage') splash *= 1 + 0.1 * tier;
      else if (u.cls === 'priest') heal *= 1 + 0.2 * tier;
      else if (u.cls === 'lancer') atk *= 1 + 0.15 * tier;
      else if (u.cls === 'engineer') turHaste *= 1 + 0.1 * tier;
      else if (u.cls === 'hexer' && st.hex) st.hex.dur += tier;
    }
    const doc = syn && syn.doc && syn.doc.has(u) ? syn.doc : null; // 전투 교리
    if (doc) {
      const D = doc.def;
      hp *= D.hp || 1; atk *= D.atk || 1; heal *= D.atk || 1; range += D.range || 0;
      if (D.dr) st.guard = D.dr; // 받는 피해 감소 (수호의 노래와 따로 곱한다)
    }
    st.syn = tier; st.doc = !!doc;
    const auraR = RD.AURA_R + (syn && syn.tier.bard ? 0.5 : 0);
    if (C.aura) st.auraR = auraR;

    // 지형과 오라는 유닛의 '자리'(post)를 기준으로 한다
    const px = u.px != null ? u.px : u.x, py = u.py != null ? u.py : u.y;
    const ter = px != null ? RD.nav.terrainAt(run.map, px, py) : null;
    const tile = ter ? (ter.spot || (ter.high ? 'high' : null)) : null;
    if (ter && ter.high && shooter) { range += 0.7; atk *= 1.15; }
    if (ter && ter.spot === 'well') interval /= 1.25;
    if (ter && ter.spot === 'shrine') st.regen = 0.03;
    st.tile = tile;

    const au = (aura && px != null && aura[u.id]) || null; // 이 유닛이 듣는 노래
    const haste = au ? au.haste : 0, amp = au ? au.amp : 0, dr = au ? au.dr : 0;
    interval /= 1 + haste; atk *= 1 + amp; heal *= 1 + amp;
    st.buffed = haste > 0; st.amp = amp; st.dr = dr; // amp > 0: 전쟁 악사의 노래, dr > 0: 수호의 노래 (그림 쪽에서 오라 색을 가른다)

    st.maxHp = Math.round(hp); st.atk = atk; st.heal = heal; st.interval = interval;
    st.range = range; st.armor = armor; st.splash = splash; st.block = block; st.move = move;
    if (C.turret) { // 공병의 포탑: 공병이 받는 강화(레벨·유물·오라·고지대)를 그대로 따라간다
      const k = atk / C.atk, sp = interval / C.interval, mortar = u.spec === 'mortar', n = u.spec === 'battery' ? 2 : 1;
      st.turret = { atk: C.turret.atk * k * turMul * (n > 1 ? 0.75 : 1), interval: (C.turret.interval * sp * (mortar ? 1.4 : 1)) / turHaste,
        range: C.turret.range + (range - C.range) + (mortar ? 0.8 : 0), build: C.turret.build, n, splash: mortar ? 1.0 : 0, ap: !!st.turretAp };
    }
    return st;
  };

  /* ───────── 전투 생성 ───────── */
  RD.createBattle = function (run, opts) {
    const b = {
      run, map: run.map, wave: run.next, routes: run.next.routes, t: 0,
      units: [], monsters: [], projs: [], fx: [],
      queue: [], qi: 0,
      gateHp: run.gateHp, kills: 0, leaks: 0, gold: 0,
      over: false, won: false, nid: 1,
      fxOn: !(opts && opts.headless),
      rng: RD.makeRng((run.seed * 31 + run.wave * 7919 + (run.next.bonus ? 104729 : 0)) >>> 0),
      bonus: run.next.bonus || 0, used: {}, fled: 0, treasure: false, // 황금 사냥: 이 전투에서 쓴 스킬, 달아난 수, 보물 고블린을 잡았는가
      phoenixUsed: false, enraged: false, dirty: true,
      lullers: [], discords: [], alive: 0,
      hasBulwark: RD.hasRelic(run, 'bulwark'), hasPhoenix: RD.hasRelic(run, 'phoenix'),
      barrs: [], repath: false, hazards: [], leaked: {}, auras: [],
      traps: [], zones: [], snd: [], warcryT: 0, warcryAmt: 0, stasisT: 0,
      fires: (run.next.fires || []).map((f, i) => ({ x: f.x, y: f.y, r: f.r, t: i * 1.3, st: 0, k: 0, acc: 0 })), // 지옥 난이도 '업화의 땅' (st: 0 잠잠, 1 예고, 2 불기둥)
      scaleHp: 1 + T.waveHp * (run.wave - 1), scaleAtk: 1 + T.waveAtk * (run.wave - 1),
      shake: 0,
    };
    for (const u of run.units) {
      if (u.x == null || (RD.isHurt && RD.isHurt(run, u))) continue; // 부상당한 유닛은 이번 전투에 나서지 못한다
      b.units.push({ ref: u, id: u.id, cls: u.cls, lv: u.lv, spec: u.spec, awk: u.awk || null,
        stood: false, revUsed: false, casts: 0, turUp: false, turT: 0, tcd: 0, taim: -Math.PI / 2, tflash: 0,
        px: u.x, py: u.y, x: u.x, y: u.y, lx: u.x, ly: u.y,
        alive: true, moving: false, walking: false, face: 1, aim: -Math.PI / 2, load: 0, nav: null, aggro: null, aggroT: 0,
        cd: 0.2 + b.rng() * 0.4, stunT: 0, wardT: 0, wardAmt: 0, poisonT: 0, poisonDps: 0,
        shredT: 0, shredN: 0, shredAmt: 0, graspT: 0, graspAmt: 0, curseT: 0, silenceT: 0,
        hit: 0, anim: 0, hp: 0, st: null });
    }
    reindex(b, true);
    const bhp = T.barrHp * b.scaleHp;
    for (const o of run.barricades) b.barrs.push({ ref: o, id: o.id, gx: o.gx, gy: o.gy, x: (o.gx + 1) * 0.5, y: (o.gy + 1) * 0.5, hp: bhp, maxHp: bhp, alive: true, hit: 0 });
    for (const o of run.traps || []) b.traps.push({ ref: o, id: o.id, type: o.type, def: RD.TRAPS[o.type], x: o.x, y: o.y, spent: false, burnT: 0, anim: 0 });
    for (const g of run.next.groups) {
      for (let i = 0; i < g.n; i++) { // 무리(pack)는 한꺼번에 쏟아지고, 무리 사이에는 rest초 쉰다
        const t = g.pack ? g.t0 + Math.floor(i / g.pack) * g.rest + (i % g.pack) * g.gap : g.t0 + i * g.gap;
        b.queue.push({ t, type: g.type, route: g.route, elite: !!g.elite });
      }
    }
    b.queue.sort((a, c) => a.t - c.t);
    b.total = b.queue.length;
    return b;
  };

  function reindex(b, init) {
    b.dirty = false;
    const alive = b.units.filter((u) => u.alive);
    b.syn = RD.synergyOf(alive);
    b.syn.doc = RD.doctrineOf(b.run, b.units); // 교리는 전투에 나선 편성 전체로 판정한다(쓰러져도 바뀌지 않는다)
    b.aura = RD.auraPlan(alive, b.syn);
    for (const u of alive) {
      u.st = RD.computeStats(b.run, u, b.aura, b.syn);
      if (init) u.hp = u.st.maxHp; else u.hp = Math.min(u.hp, u.st.maxHp);
    }
    b.lullers = alive.filter((u) => u.st.lull);
    b.discords = alive.filter((u) => u.st.discord);
  }

  /* ───────── 계약의 대가 ─────────
   * 웨이브 w에 걸려 있는 대가들을 합친 배율 */
  RD.curseMods = function (run, w) {
    const m = { spd: 1, hp: 1, atk: 1, count: 1, bounty: 1, price: 1, elite: 0, affix: 0 };
    for (const c of run.curses || []) {
      if (w > c.until) continue;
      const mod = RD.PACTS[c.id].mod || {};
      for (const k of Object.keys(mod)) { if (k === 'elite' || k === 'affix') m[k] += mod[k]; else m[k] *= mod[k]; }
    }
    return m;
  };

  const NO_CURSE = { spd: 1, hp: 1, atk: 1, count: 1, bounty: 1, price: 1, elite: 0, affix: 0 };
  /* 웨이브 w가 몇 번째 황금 사냥 뒤인가 (0 = 1차, 1 = 2차). 황금 몬스터의 체력·골드 배율을 고른다 */
  RD.bonusTier = (w) => Math.max(0, RD.BONUS_AFTER.filter((a) => a < w).length - 1);

  /* ───────── 몬스터 능력치 ─────────
   * 웨이브 w에 나오는 type 몬스터의 실제 체력·공격 배율. 전투와 적 정보 화면이 같은 값을 쓴다.
   * o: { wave, affixes, elite } */
  RD.monsterStats = function (run, type, o) {
    const d = RD.MONSTERS[type];
    o = o || {};
    const w = o.wave || run.wave, sc = RD.waveScale(w);
    const As = d.boss || d.golden ? [] : (o.affixes || []).map((id) => RD.AFFIXES[id]);
    let hp = d.hp * sc.hp * (RD.MAPS[run.mapId].hpMul || 1);
    let pow = sc.atk;
    const B = d.boss && !d.golden ? T.boss[w] || T.boss[RD.TOTAL_WAVES] : null;
    if (B) { hp *= B.hp; pow *= B.atk; }
    let armor = Math.round((d.armor || 0) * (B ? B.armor : 1));
    for (const A of As) { hp *= A.hp || 1; pow *= A.atk || 1; armor += A.armor || 0; }
    if (o.elite) { hp *= T.eliteHp; pow *= 1.5; }
    const cm = d.golden ? NO_CURSE : RD.curseMods(run, w), D = RD.DIFFS[run.diffId] || RD.DIFFS.normal;
    hp *= cm.hp * D.hp; pow *= cm.atk * D.atk;
    if (d.golden) { // 황금 몬스터: 차수에 따라 체력과 처치 골드가 오른다
      const tier = RD.bonusTier(w);
      return { hp: hp * T.gold.hp[tier], pow, atk: 0, armor, gate: 0, gold: Math.round(d.gold * T.bounty * T.gold.bounty[tier]), spd: d.spd * T.monsterSpd * (RD.hasRelic(run, 'hourglass') ? 0.88 : 1) };
    }
    return { hp, pow, atk: d.atk * pow, armor, gate: B ? B.gate : d.gate };
  };

  /* (x, y)가 이번 웨이브의 진입 돌격 구역 안인가 — 전장 가장자리 진입 지점에서 TUNE.rush.r칸 이내 (땅굴·비행 경로 제외) */
  RD.rushAt = function (wave, x, y) {
    const r2 = T.rush.r * T.rush.r;
    return !!wave && wave.routes.some((rt) => !rt.air && !rt.tunnel && (rt.entry[0] - x) * (rt.entry[0] - x) + (rt.entry[1] - y) * (rt.entry[1] - y) < r2);
  };

  /* (x, y)가 이번 웨이브의 '업화의 땅'(지옥 난이도) 안인가 */
  RD.fireAt = function (wave, x, y) {
    return !!wave && !!wave.fires && wave.fires.some((f) => (f.x - x) * (f.x - x) + (f.y - y) * (f.y - y) < f.r * f.r);
  };

  /* ───────── 몬스터 생성 ───────── */
  function spawn(b, type, route, o) {
    const d = RD.MONSTERS[type];
    const As = d.boss || d.golden ? [] : (b.wave.affixes || []).map((id) => RD.AFFIXES[id]);
    o = o || {};
    const ms = RD.monsterStats(b.run, type, { wave: b.run.wave, affixes: b.wave.affixes, elite: o.elite });
    const hp = ms.hp, pow = ms.pow;
    let spd = d.spd * T.monsterSpd, magicRes = d.magicRes || 0, regen = d.regen || 0;
    const armor = ms.armor;
    let size = d.size || 1, gate = ms.gate, gold = d.gold * T.bounty, weight = d.weight || 1;
    for (const A of As) {
      spd *= A.spd || 1;
      magicRes = 1 - (1 - magicRes) * (1 - (A.magicRes || 0)); regen += A.regen || 0;
    }
    if (o.elite) { size *= 1.45; regen *= 0.4; gate = Math.min(10, gate * 2); gold *= 4; weight += 1; }
    if (o.summoned) gold = 0;
    const cm = d.golden ? NO_CURSE : RD.curseMods(b.run, b.run.wave);
    gold = d.golden ? ms.gold : Math.round(gold * cm.bounty); spd *= cm.spd;
    if (RD.hasRelic(b.run, 'hourglass')) spd *= 0.88;
    const big = size > 1.3;
    const m = {
      id: b.nid++, type, def: d, route, path: null, pi: 0,
      ox: (b.rng() - 0.5) * (big ? 0.08 : T.lane), oy: (b.rng() - 0.5) * (big ? 0.08 : T.lane),
      x: 0, y: 0, face: 1,
      hp, maxHp: hp, pow, atk: d.atk * pow, spd, armor, magicRes, regen, size, gate, gold, weight,
      alive: true, cd: 0.3 + b.rng() * 0.5, reach: 0.5 + 0.14 * size,
      slowT: 0, slowAmt: 0, burnT: 0, burnDps: 0, stunT: 0, noBlockT: 0,
      revived: false, leaped: false, charged: false, blocker: null, slotA: 0,
      elite: !!o.elite, boss: !!d.boss, flying: !!d.flying,
      tSummon: d.summon ? d.summon.interval * 0.7 : 0, tHeal: d.healer ? d.healer.interval : 0,
      tBolt: d.bolt ? 2.5 : 0, tBreath: d.breath ? 2 : 0, tCast: d.cast ? 4.5 : 0, rage: false,
      tSwoop: d.swoop ? 0.4 : 0, tSilence: d.silence ? 2.5 : 0, tHurl: d.hurl ? 3 : 0, hits: 0, heldT: 0,
      tShell: d.shell ? 2 : 0, halt: false, raidU: null, raidLeft: 0, raided: false,
      hidden: !!d.stealth, ambushed: false, hexT: 0, hexAmt: 0, hexWeak: 0, hexDps: 0,
      hit: 0, anim: 0,
      rushPt: !d.flying && !route.air && !route.tunnel ? route.entry : null, rush: false, // 진입 돌격 구역을 벗어나기 전까지
    };
    for (const A of As) { // 지옥 변이
      if (A.pyre) m.pyre = A.pyre;
      if (A.undying) m.undying = A.undying;
      if (A.leech) m.leech = A.leech;
      if (A.blight) m.blight = A.blight;
    }
    if (d.guardAura || d.howl) b.auras.push(m); // 오라를 두른 몬스터 목록
    if (o.at) {
      m.x = o.at.x + (b.rng() - 0.5) * 0.3; m.y = o.at.y + (b.rng() - 0.5) * 0.3;
      if (RD.nav.blockedAt(b.map, m.x, m.y)) { m.x = o.at.x; m.y = o.at.y; }
      if (!o.rush) m.rushPt = null; // 구역 밖에서 생겨난(분열·소환) 적은 돌격하지 않는다
      // 분열·소환으로 생긴 적은 어미가 가던 길을 이어 간다 (바리케이드를 부수며 직진하는 어미의 길은 물려받지 않는다)
      const par = o.from;
      if (par && par.path && !par.flying && !m.flying && !(par.def.siege && b.barrs.length)) {
        m.path = par.path; m.pi = par.pi; m.breach = par.breach;
        if (!rejoin(b, m)) setPath(b, m);
      } else setPath(b, m);
    } else {
      m.x = route.entry[0] + m.ox; m.y = route.entry[1] + m.oy;
      if (route.tunnel) { // 땅굴에서 솟아오른다
        if (RD.nav.blockedAt(b.map, m.x, m.y)) { m.x = route.entry[0]; m.y = route.entry[1]; }
        fx(b, { k: 'puff', x: m.x, y: m.y, s: 0.9, d: 0.45 }); snd(b, 'crash');
      }
      if (m.flying) setPath(b, m); else followRoute(b, m);
    }
    b.monsters.push(m);
    b.alive++;
    return m;
  }

  /* ───────── 이펙트 ───────── */
  function fx(b, f) {
    if (!b.fxOn) return;
    f.t = 0;
    if (b.fx.length > 240) b.fx.shift();
    b.fx.push(f);
  }
  function txt(b, x, y, s, c) { fx(b, { k: 'txt', x: x + (b.rng() - 0.5) * 0.3, y, s, c, d: 0.7 }); }
  /* 소리: 이름만 쌓아 두면 화면 쪽에서 꺼내 재생한다 */
  function snd(b, name) { if (b.fxOn && b.snd.length < 32) b.snd.push(name); }

  /* ───────── 피해 처리 ───────── */
  /* 은신이 풀린다 */
  function reveal(b, m) {
    m.hidden = false;
    fx(b, { k: 'ring', x: m.x, y: m.y, r: 0.5, c: '#c9a6ff', d: 0.35 });
    txt(b, m.x, m.y - 0.5 * m.size, '발각', '#c9a6ff');
  }
  function hurtMonster(b, m, dmg, type, o) {
    if (!m.alive) return 0;
    if (m.hidden) reveal(b, m);
    if (b.auras.length && !m.def.guardAura) { // 방패 대장의 보호 오라
      for (const a of b.auras) {
        const g = a.def.guardAura;
        if (g && a.alive && d2(a, m) <= g.radius * g.radius) { dmg *= 1 - g.cut; break; }
      }
    }
    if (m.rush) dmg *= 1 - T.rush.cut; // 진입 돌격 중에는 덜 다친다
    const hexed = m.hexT > 0 ? m.hexAmt : 0;
    if (hexed) dmg *= 1 + hexed; // 주술사의 저주: 받는 피해 증가
    for (const u of b.discords) { // 음유시인의 불협화음
      const dc = u.st.discord;
      if (u.alive && dc && d2(u, m) <= dc.radius * dc.radius) { dmg *= 1 + dc.amt; break; }
    }
    if (type === 'phys') {
      if (m.def.physRes) dmg *= 1 - m.def.physRes;
      if (o && o.ranged && m.def.rangedRes) dmg *= 1 - m.def.rangedRes;
      if (m.armor && !(o && o.pierceArmor)) dmg = Math.max(1, dmg - m.armor);
    } else if (type === 'magic') {
      if (m.magicRes) dmg *= 1 - m.magicRes;
    }
    if (b.tally) { // 균형 측정용: 누가 얼마나 깎았는지 (넘치는 피해는 세지 않는다)
      const eff = Math.min(dmg, m.hp), k = b.src ? b.src.cls : 'other';
      b.tally[k] = (b.tally[k] || 0) + eff;
      if (hexed) b.tally.hexAmp = (b.tally.hexAmp || 0) + (eff * hexed) / (1 + hexed);
    }
    m.hp -= dmg;
    if (type !== 'burn') {
      m.hit = 0.12;
      if (b.fxOn && dmg >= 1) txt(b, m.x, m.y - 0.3 * m.size, String(Math.round(dmg)), type === 'magic' ? '#c9a6ff' : '#ffe9c2');
    }
    if (m.hp <= 0) killMonster(b, m, false);
    return dmg;
  }

  function killMonster(b, m, selfDestruct) {
    const d = m.def;
    if ((d.revive || m.undying) && !m.revived && !selfDestruct) { // 해골의 부활, 지옥 변이 '불사'
      m.revived = true; m.hp = m.maxHp * Math.max(d.revive || 0, m.undying || 0); m.stunT = 1.4; m.burnT = 0;
      fx(b, { k: 'ring', x: m.x, y: m.y, r: 0.5, c: '#b9b4e0', d: 0.5 });
      txt(b, m.x, m.y - 0.4, '부활', '#b9b4e0');
      return;
    }
    m.alive = false; m.hp = 0; m.blocker = null; b.alive--; b.kills++;
    b.run.gold += m.gold; b.gold += m.gold;
    snd(b, m.boss ? 'bossdown' : d.golden ? 'coin' : 'kill');
    fx(b, { k: 'puff', x: m.x, y: m.y, s: m.size, d: 0.4 });
    if (d.golden) fx(b, { k: 'coins', x: m.x, y: m.y, s: m.size, d: 0.6 });
    if (d.treasure) { // 보물 고블린: 전투가 끝나면 보물 룰렛을 돌린다
      b.treasure = true; b.shake = Math.max(b.shake, 0.3);
      fx(b, { k: 'callout', s: '보물 획득!', c: '#ffd166', d: 1.8 });
      fx(b, { k: 'ring', x: m.x, y: m.y, r: 1.4, c: '#ffd166', d: 0.6 });
    }
    if (m.gold > 0 && b.fxOn) fx(b, { k: 'txt', x: m.x, y: m.y + 0.1, s: '+' + m.gold, c: '#f2cf63', d: 0.8 });
    if (d.split) {
      for (let i = 0; i < d.split.n; i++) spawn(b, d.split.into, m.route, { at: { x: m.x, y: m.y }, rush: m.rush, from: m });
    }
    if (m.pyre) { // 지옥 변이 '업화': 죽은 자리에서 불길이 터져 가까운 유닛을 태운다
      const R = m.pyre.radius;
      fx(b, { k: 'boom', x: m.x, y: m.y, r: R, d: 0.4 }); snd(b, 'fire');
      for (const u of b.units) if (u.alive && d2(u, m) <= R * R) hitUnit(b, u, m.pyre.dmg * m.pow * m.size, 'magic', null, false);
      ignite(b, m.x, m.y, R * 0.7);
    }
    if (d.explode) {
      const R = d.explode.radius;
      fx(b, { k: 'boom', x: m.x, y: m.y, r: R, d: 0.45 });
      b.shake = 0.25; snd(b, 'boom');
      for (const u of b.units) {
        if (u.alive && d2(u, m) <= R * R) hitUnit(b, u, d.explode.dmg * m.pow, 'phys', null, false);
      }
      ignite(b, m.x, m.y, R * 0.7);
    }
  }

  function leak(b, m) {
    if (m.def.golden) { // 황금 몬스터는 성벽을 치지 않고 달아날 뿐이다
      m.alive = false; m.blocker = null; b.alive--; b.fled++;
      if (m.def.treasure) { fx(b, { k: 'callout', s: m.def.name + '이 달아났습니다', c: '#c9b88a', d: 1.8 }); snd(b, 'deny'); }
      fx(b, { k: 'txt', x: RD.clamp(m.x, 0.5, W - 0.5), y: H - 0.15, s: '달아남', c: '#c9b88a', d: 0.7 });
      return;
    }
    m.alive = false; m.blocker = null; b.alive--; b.leaks++;
    b.leaked[m.type] = (b.leaked[m.type] || 0) + 1; // 밸런스 점검용 기록
    b.gateHp -= m.gate;
    b.shake = 0.3; snd(b, 'leak');
    fx(b, { k: 'leak', x: RD.clamp(m.x, 0.5, W - 0.5), y: H, d: 0.7, s: m.gate >= 999 ? '성벽 붕괴' : '-' + m.gate });
  }

  function hitUnit(b, u, dmg, type, src, melee) {
    if (!u.alive) return;
    const st = u.st;
    if (src && src.hexT > 0 && src.hexWeak) dmg *= 1 - src.hexWeak; // 약화 저주에 걸린 적은 약하게 친다
    const raw = dmg;
    if (type === 'phys') dmg = Math.max(1, dmg - Math.max(0, st.armor - (u.shredT > 0 ? u.shredN * u.shredAmt : 0)));
    if (u.wardT > 0) dmg *= 1 - u.wardAmt;
    if (st.dr) dmg *= 1 - st.dr;
    if (st.guard) dmg *= 1 - st.guard;
    if (b.hasBulwark && u.load > 0) dmg *= 0.8;
    u.hp -= dmg; u.hit = 0.15;
    if (b.fxOn) txt(b, u.x, u.y - 0.45, String(Math.round(dmg)), '#ff8d7a');
    if (src && src.alive && src.leech) { src.hp = Math.min(src.maxHp, src.hp + src.maxHp * src.leech); fx(b, { k: 'heal', x: src.x - 0.2, y: src.y, d: 0.35 }); } // 지옥 변이 '탐식'
    if (melee && src && src.blight) u.curseT = Math.max(u.curseT, src.blight); // 지옥 변이 '저주의 손길'
    if (melee && st.thorns && src && src.alive) { fx(b, { k: 'thorn', x: src.x, y: src.y, d: 0.3 }); hurtMonster(b, src, 3 + 3 * u.lv + raw * st.thorns, 'phys', null); }
    if (!melee && src && src.alive && st.kind !== 'heal' && !st.turret) { u.aggro = src; u.aggroT = 5; } // 멀리서 맞으면 쫓아가 반격 (사제와 공병은 자리를 지킨다)
    if (u.hp <= 0) unitDown(b, u);
  }

  function unitDown(b, u) {
    if (u.st.lastStand && !u.stood) { // 각성 '불굴'
      u.stood = true; u.hp = u.st.maxHp * u.st.lastStand; u.poisonT = 0;
      fx(b, { k: 'ring', x: u.x, y: u.y, r: 0.7, c: '#ff8d7a', d: 0.5 });
      fx(b, { k: 'pillar', x: u.x, y: u.y, c: '#ff8d7a', d: 0.7 });
      txt(b, u.x, u.y - 0.5, '불굴!', '#ff8d7a');
      return;
    }
    for (const p of b.units) { // 각성 '부활': 치유 범위 안의 사제가 한 번 되살린다
      if (p === u || !p.alive || !p.st.revive || p.revUsed || p.moving || d2(p, u) > p.st.range * p.st.range) continue;
      p.revUsed = true; u.hp = u.st.maxHp * p.st.revive; u.poisonT = 0; u.stunT = 0;
      fx(b, { k: 'beam', x: p.x, y: p.y - 0.5, x2: u.x, y2: u.y - 0.3, c: '#fff3c4', d: 0.5 });
      fx(b, { k: 'ring', x: u.x, y: u.y, r: 0.8, c: '#ffe58a', d: 0.6 });
      fx(b, { k: 'pillar', x: u.x, y: u.y, c: '#ffe58a', d: 0.8 });
      txt(b, u.x, u.y - 0.5, '부활!', '#ffe58a'); snd(b, 'heal');
      return;
    }
    if (b.hasPhoenix && !b.phoenixUsed) {
      b.phoenixUsed = true; u.hp = u.st.maxHp * 0.6; u.poisonT = 0;
      fx(b, { k: 'ring', x: u.x, y: u.y, r: 0.8, c: '#ffb347', d: 0.6 });
      txt(b, u.x, u.y - 0.5, '부활!', '#ffb347');
      return;
    }
    u.alive = false; u.hp = 0; u.moving = false; b.dirty = true; snd(b, 'down');
    fx(b, { k: 'puff', x: u.x, y: u.y, s: 1.2, d: 0.5 });
  }

  /* 바리케이드 때문에 (x, y)에서 성문까지 얼마나 더 돌아가야 하는가(칸) */
  RD.detourAt = function (map, x, y) {
    const c = RD.nav.cellOf(RD.clamp(x, 0.01, W - 0.01), RD.clamp(y, 0.01, H - 0.01));
    if (c < 0 || !map.goalBase || !isFinite(map.goalBase[c])) return 0;
    return isFinite(map.goal[c]) ? map.goal[c] - map.goalBase[c] : 99;
  };
  /* 그 자리에서 출발하는 지상 적이 돌아가는 대신 바리케이드를 부수는가 */
  RD.breachAt = (map, x, y) => RD.detourAt(map, x, y) > T.barrDetour;

  /* ───────── 길찾기와 걷기 ─────────
   * 진입로(와 땅굴)에서 나온 적은 준비 단계에 예고된 길(route.pts)을 그대로 따라간다 — 붉은 점선과 실제 이동이 어긋나지 않는다.
   * 유닛에게 끌려 길에서 벗어났다가 풀려나면 가던 길로 돌아가고, 그럴 수 없을 때(멀리 끌려갔거나 바리케이드가 부서져 길이 바뀌었을 때)만
   * 그 자리에서 성문까지의 최적 경로를 새로 구한다. 새로 구하는 길도 같은 자리에서는 언제나 같다. */
  const STRAIGHT = 0.14; // 곧장 걸어갈 수 있는지 볼 때의 몸통 여유
  /* 예고된 길을 탄다. 공성형은 바리케이드를 무시한 길(route.siege)로 직진한다 */
  function followRoute(b, m) {
    const rt = m.route, siege = !!m.def.siege;
    if (siege && b.barrs.length && !rt.siege) rt.siege = RD.nav.routeToGoal(b.map, rt.entry[0], rt.entry[1], null, true);
    m.path = (siege && b.barrs.length && rt.siege) || rt.pts;
    m.breach = siege || !!rt.breach;
    m.pi = 0;
  }
  /* 가던 길의 남은 구간이 곧장 보이면 그리로 돌아간다 (지나쳐 온 굽이는 건너뛴다) */
  function rejoin(b, m) {
    const p = m.path;
    if (!p || m.flying || m.pi >= p.length) return false;
    const see = (i) => RD.nav.straight(b.map, m.x, m.y, p[i][0], p[i][1], STRAIGHT, m.breach);
    if (!see(m.pi)) return false;
    while (m.pi < p.length - 2 && see(m.pi + 1)) m.pi++;
    return true;
  }
  function setPath(b, m) {
    if (m.flying) {
      const end = m.route.pts[m.route.pts.length - 1];
      m.path = [[m.x, m.y], [end[0] + m.ox, end[1]]]; m.pi = 1;
      return;
    }
    // 공성형, 그리고 우회로가 너무 긴 적은 바리케이드를 무시하고 길을 잡는다(부수며 지나간다)
    const base = m.breach = !!m.def.siege || (b.barrs.length > 0 && RD.breachAt(b.map, m.x, m.y));
    m.path = RD.nav.routeToGoal(b.map, m.x, m.y, null, base);
    m.pi = 0;
    while (m.pi < m.path.length - 2 && RD.nav.straight(b.map, m.x, m.y, m.path[m.pi + 1][0], m.path[m.pi + 1][1], STRAIGHT, base)) m.pi++;
  }
  /* 공성형 몬스터 앞을 가로막은 바리케이드 */
  function barricadeAhead(b, m) {
    if (!b.barrs.length || m.pi >= m.path.length) return null;
    const tx = m.path[m.pi][0], ty = m.path[m.pi][1], dx = tx - m.x, dy = ty - m.y, dd = Math.sqrt(dx * dx + dy * dy) || 1;
    for (const r of [0.15, 0.45]) {
      const x = m.x + (dx / dd) * r, y = m.y + (dy / dd) * r;
      for (const o of b.barrs) if (o.alive && Math.abs(x - o.x) <= 0.5 && Math.abs(y - o.y) <= 0.5) return o;
    }
    return null;
  }
  function hitBarricade(b, o, dmg) {
    o.hp -= dmg; o.hit = 0.15;
    if (b.fxOn) txt(b, o.x, o.y - 0.4, String(Math.round(dmg)), '#ffcf8a');
    if (o.hp > 0) return;
    o.alive = false; b.shake = 0.25; snd(b, 'crash');
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) b.map.blk[(o.gy + dy) * RD.GRID.GW + o.gx + dx] = 0;
    RD.nav.rebuild(b.map);
    if (RD.refreshRoutes) RD.refreshRoutes(b.run); // 뒤이어 나오는 적은 뚫린 길을 기준으로 다시 잡은 길을 탄다
    b.repath = true; // 길이 뚫렸으니 모두 경로를 다시 잡는다
    fx(b, { k: 'puff', x: o.x, y: o.y, s: 2, d: 0.6 });
    fx(b, { k: 'txt', x: o.x, y: o.y - 0.3, s: '파괴!', c: '#ffcf8a', d: 0.9 });
  }
  function advance(b, m, dist) {
    const pts = m.path;
    while (dist > 0 && m.pi < pts.length) {
      const last = m.pi >= pts.length - 2; // 성문 앞에서는 흩어지지 않는다
      let tx = pts[m.pi][0] + (last ? m.ox * 0.4 : m.ox), ty = pts[m.pi][1] + (last ? 0 : m.oy);
      if (!last && RD.nav.blockedAt(b.map, tx, ty, m.breach)) { tx = pts[m.pi][0]; ty = pts[m.pi][1]; } // 길 폭이 좁은 굽이에서는 한가운데로 지난다
      const dx = tx - m.x, dy = ty - m.y, dd = Math.sqrt(dx * dx + dy * dy);
      if (dd <= dist) { m.x = tx; m.y = ty; m.pi++; dist -= dd; }
      else {
        m.x += (dx / dd) * dist; m.y += (dy / dd) * dist;
        if (Math.abs(dx) > 0.004) m.face = dx > 0 ? 1 : -1;
        dist = 0;
      }
    }
    if (m.pi >= pts.length) leak(b, m);
  }
  function release(b, m) { if (m.blocker) { m.blocker = null; if (!rejoin(b, m)) setPath(b, m); } }

  /* ───────── 몬스터 행동 ───────── */
  function stepMonster(b, m, dt) {
    const d = m.def;
    if (m.hit > 0) m.hit -= dt;
    if (m.anim > 0) m.anim -= dt;
    if (m.noBlockT > 0) m.noBlockT -= dt;
    if (m.burnT > 0) {
      m.burnT -= dt;
      hurtMonster(b, m, m.burnDps * dt, 'burn', null);
      if (!m.alive) return;
      if (m.burnT <= 0) m.burnDps = 0;
    } else if (m.regen > 0 && m.hp < m.maxHp) {
      m.hp = Math.min(m.maxHp, m.hp + m.maxHp * m.regen * dt);
    }
    if (m.slowT > 0) m.slowT -= dt;
    if (m.boss && !m.rage && d.rage && m.hp <= m.maxHp * 0.5) { // 체력 절반: 격노
      m.rage = true;
      fx(b, { k: 'callout', s: d.name + ' 격노!', c: '#ff8d7a', d: 1.8 });
      fx(b, { k: 'ring', x: m.x, y: m.y, r: 2.4, c: '#ff6b4a', d: 0.7 });
      b.shake = Math.max(b.shake, 0.4); snd(b, 'roar');
    }
    if (m.hexT > 0) {
      m.hexT -= dt;
      if (m.hexDps > 0) { hurtMonster(b, m, m.maxHp * m.hexDps * (m.boss ? 0.25 : 1) * dt, 'burn', null); if (!m.alive) return; }
      if (m.hexT <= 0) { m.hexAmt = 0; m.hexWeak = 0; m.hexDps = 0; }
    }
    if (m.hidden) { // 은신: 유닛 가까이 오거나 광란하면 드러난다
      const R = d.stealth.reveal;
      if (b.enraged) m.hidden = false;
      else for (const u of b.units) if (u.alive && d2(u, m) <= R * R) { reveal(b, m); break; }
    }
    if (m.rushPt) { // 진입 돌격: 진입 지점에서 멀어지면 끝난다
      const rx = m.x - m.rushPt[0], ry = m.y - m.rushPt[1];
      m.rush = rx * rx + ry * ry < T.rush.r * T.rush.r;
      if (!m.rush) m.rushPt = null;
    }
    if (m.stunT > 0) { m.stunT -= dt; return; }

    let slow = m.slowT > 0 ? m.slowAmt : 0;
    for (const u of b.lullers) {
      if (!u.alive) continue;
      const R = u.st.lull.radius;
      if (d2(u, m) <= R * R) slow = Math.max(slow, u.st.lull.amt);
    }
    for (const z of b.zones) if (z.k === 'frost' && d2(z, m) <= z.r * z.r) slow = Math.max(slow, z.slow * (m.boss ? 0.5 : 1));
    let moveMul = 1 - slow;
    if (!m.flying) {
      const ci = RD.nav.cellOf(m.x, m.y);
      if (ci >= 0 && b.map.swamp[ci]) moveMul *= 0.6;
    }
    if (m.rage && d.rage.spd) moveMul *= d.rage.spd;
    if (m.rush) moveMul *= T.rush.spd;
    let howl = 0; // 우두머리 늑대의 통솔 오라
    if (b.auras.length && !d.howl) for (const a of b.auras) { const h = a.def.howl; if (h && a.alive && d2(a, m) <= h.radius * h.radius) { howl = h.haste; break; } }
    moveMul *= 1 + howl;
    const tick = dt * (1 - slow) * (1 + howl) * (m.rage ? 1 + d.rage.haste : 1); // 격노하면 모든 행동이 빨라진다
    m.cd -= tick;
    const inField = m.y > 0 && m.x > 0 && m.x < W;

    if (d.summon && inField) {
      m.tSummon -= tick;
      if (m.tSummon <= 0) {
        m.tSummon = d.summon.interval;
        if (b.alive < 70) {
          for (let i = 0; i < d.summon.n; i++) {
            const s = spawn(b, d.summon.type, m.route, { summoned: true, at: { x: m.x, y: m.y }, from: m });
            fx(b, { k: 'ring', x: s.x, y: s.y, r: 0.4, c: '#b388ff', d: 0.4 });
          }
        }
      }
    }
    if (d.healer) {
      m.tHeal -= tick;
      if (m.tHeal <= 0) {
        let best = null, br = 0.999;
        const R2 = d.healer.radius * d.healer.radius;
        for (const o of b.monsters) {
          if (!o.alive || o === m || d2(o, m) > R2) continue;
          const ratio = o.hp / o.maxHp;
          if (ratio < br) { br = ratio; best = o; }
        }
        if (best) {
          m.tHeal = d.healer.interval;
          best.hp = Math.min(best.maxHp, best.hp + d.healer.amount * b.scaleHp);
          fx(b, { k: 'beam', x: m.x, y: m.y, x2: best.x, y2: best.y, c: '#7dff9a', d: 0.3 });
        }
      }
    }
    if (d.bolt && inField) {
      m.tBolt -= tick;
      if (m.tBolt <= 0) {
        const alive = b.units.filter((u) => u.alive);
        if (alive.length) {
          m.tBolt = d.bolt.interval;
          b.projs.push({ k: 'bolt', x: m.x, y: m.y, u: RD.pick(b.rng, alive), dmg: d.bolt.dmg * m.pow, type: 'magic', spd: 7, src: m });
        }
      }
    }
    if (d.breath) {
      m.tBreath -= tick;
      if (m.tBreath <= 0) {
        const R = d.breath.radius;
        let any = false;
        for (const u of b.units) {
          if (u.alive && d2(u, m) <= R * R) { any = true; hitUnit(b, u, d.breath.dmg * m.pow, 'magic', m, false); }
        }
        if (any) { m.tBreath = d.breath.interval; fx(b, { k: 'boom', x: m.x, y: m.y, r: R, d: 0.5 }); snd(b, 'fire'); ignite(b, m.x, m.y, R * 0.7); }
      }
    }
    if (d.cast && inField) { // 보스의 예고 공격
      m.tCast -= tick;
      if (m.tCast <= 0 && castBoss(b, m)) m.tCast = d.cast.interval;
    }
    if (d.silence && inField) { // 침묵의 룬: 가까운 시전자(마법사·사제)의 입을 막는다
      m.tSilence -= tick;
      if (m.tSilence <= 0) {
        let tgt = null, bd = d.silence.radius * d.silence.radius;
        for (const u of b.units) {
          if (!u.alive || u.silenceT > 0 || (u.st.kind !== 'magic' && u.st.kind !== 'heal')) continue;
          const dd = d2(u, m);
          if (dd < bd) { bd = dd; tgt = u; }
        }
        if (tgt) {
          m.tSilence = d.silence.interval; tgt.silenceT = d.silence.dur;
          fx(b, { k: 'beam', x: m.x, y: m.y - 0.3, x2: tgt.x, y2: tgt.y - 0.3, c: '#b08cff', d: 0.35 });
          txt(b, tgt.x, tgt.y - 0.6, '침묵', '#c9a6ff');
        }
      }
    }
    if (d.hurl && inField && (!d.hurl.rageOnly || m.rage)) { // 바위 투척: 사거리 안에서 가장 먼 유닛이 서 있는 자리를 노린다. 떨어지기 전에 옮기면 피한다
      m.tHurl -= tick;
      if (m.tHurl <= 0) {
        let tgt = null, bd = d.hurl.min * d.hurl.min;
        const R2 = d.hurl.range * d.hurl.range;
        for (const u of b.units) {
          if (!u.alive) continue;
          const dd = d2(u, m);
          if (dd <= R2 && dd > bd) { bd = dd; tgt = u; }
        }
        if (tgt) {
          m.tHurl = d.hurl.interval; m.anim = 0.18;
          b.hazards.push({ k: 'rock', x: tgt.x, y: tgt.y, r: d.hurl.radius, t: 0, d: d.hurl.delay, dmg: d.hurl.dmg * m.pow, type: 'phys', stun: 0, sx: m.x, sy: m.y - 0.5 * m.size });
          snd(b, 'warn');
        }
      }
    }
    if (d.swoop) { // 흡혈 급강하: 날아가며 가까운 유닛을 물고 그만큼 회복한다
      m.tSwoop -= tick;
      if (m.tSwoop <= 0) {
        let tgt = null, bd = d.swoop.radius * d.swoop.radius;
        for (const u of b.units) {
          if (!u.alive) continue;
          const dd = d2(u, m);
          if (dd < bd) { bd = dd; tgt = u; }
        }
        if (tgt) {
          m.tSwoop = d.swoop.interval; m.anim = 0.18;
          const before = tgt.hp;
          hitUnit(b, tgt, d.swoop.dmg * m.pow, 'phys', null, false); // 스쳐 지나가는 적은 쫓지 않는다
          const dealt = Math.max(0, before - Math.max(0, tgt.hp));
          m.hp = Math.min(m.maxHp, m.hp + dealt * d.swoop.leech);
          fx(b, { k: 'beam', x: m.x, y: m.y - 0.3, x2: tgt.x, y2: tgt.y - 0.3, c: '#ff6b7a', d: 0.25 });
        }
      }
    }

    if (d.shell && inField && !b.enraged) { // 투석기: 유닛이 사거리에 들어오면 멈춰 서서 가장 몰린 곳을 쏜다
      const c = d.shell, R2 = c.range * c.range, near = [];
      for (const u of b.units) if (u.alive && d2(u, m) <= R2) near.push(u);
      m.halt = near.length > 0 && !m.blocker;
      if (m.halt && m.rushPt) { m.rushPt = null; m.rush = false; } // 멈춰 서서 포격을 시작하면 돌격은 끝난다
      if (near.length) {
        m.tShell -= tick;
        if (m.tShell <= 0) {
          let best = near[0], bn = 0;
          for (const u of near) { let n = 0; for (const v of near) if (d2(u, v) <= c.radius * c.radius) n++; if (n > bn) { bn = n; best = u; } }
          m.tShell = c.interval; m.anim = 0.3; snd(b, 'warn');
          b.hazards.push({ k: 'rock', x: best.x, y: best.y, r: c.radius, t: 0, d: c.delay, dmg: c.dmg * m.pow, type: 'phys', stun: 0, sx: m.x, sy: m.y - 0.6 * m.size });
        }
      }
    } else m.halt = false;
    if (d.raid && !b.enraged) { // 하피: 후열 유닛을 발견하면 내려와 할퀴고 다시 날아간다
      let t = m.raidU;
      if (t && (!t.alive || m.raidLeft <= 0)) {
        if (m.raidLeft <= 0) m.raided = true;
        m.raidU = t = null; setPath(b, m);
      }
      if (!t && !m.raided) {
        let bd = d.raid.radius * d.raid.radius;
        for (const u of b.units) {
          if (!u.alive || u.st.kind === 'melee') continue;
          const dd = d2(u, m);
          if (dd < bd) { bd = dd; t = u; }
        }
        if (t) { m.raidU = t; m.raidLeft = d.raid.hits; }
      }
      if (t) {
        const dx = t.x - m.x, dy = t.y - m.y, dd = Math.sqrt(dx * dx + dy * dy);
        if (dd > 0.42) {
          const sp = Math.min(dd - 0.38, m.spd * 1.6 * moveMul * dt);
          m.x += (dx / dd) * sp; m.y += (dy / dd) * sp;
          if (Math.abs(dx) > 0.02) m.face = dx > 0 ? 1 : -1;
        } else if (m.cd <= 0) {
          m.cd = d.interval; m.anim = 0.18; m.raidLeft--; snd(b, 'bite');
          hitUnit(b, t, m.atk, 'phys', m, false);
        }
        return;
      }
    }

    if (m.blocker && (!m.blocker.alive || m.blocker.moving || b.enraged)) release(b, m);
    if (b.enraged || m.flying) { advance(b, m, m.spd * moveMul * (b.enraged ? 1.8 : 1) * dt); return; }

    if (d.explode) {
      for (const u of b.units) {
        if (u.alive && d2(u, m) <= 0.72 * 0.72) { killMonster(b, m, true); return; }
      }
    }

    // 원거리 공격 대상
    let shot = null;
    if (d.range) {
      const R2 = d.range * d.range;
      let bd = Infinity;
      for (const u of b.units) {
        if (!u.alive) continue;
        const dd = d2(u, m);
        if (dd > R2) continue;
        const key = d.target === 'weakest' ? u.hp : dd;
        if (key < bd) { bd = key; shot = u; }
      }
      if (shot && m.cd <= 0) {
        m.cd = d.interval; m.anim = 0.15;
        b.projs.push({ k: 'marrow', x: m.x, y: m.y, u: shot, dmg: m.atk, type: d.dmgType || 'phys', spd: 8, src: m });
      }
    }

    const blk = m.blocker;
    if (blk) {
      const tx = blk.x + Math.cos(m.slotA) * m.reach, ty = blk.y + Math.sin(m.slotA) * m.reach;
      const dx = tx - m.x, dy = ty - m.y, dd = Math.sqrt(dx * dx + dy * dy);
      if (dd > 0.06) {
        const s = Math.min(dd, Math.max(m.spd, 0.9) * 1.3 * moveMul * dt);
        m.x += (dx / dd) * s; m.y += (dy / dd) * s;
      }
      if (Math.abs(blk.x - m.x) > 0.05) m.face = blk.x > m.x ? 1 : -1;
      if (dd <= 0.4 && m.cd <= 0 && m.atk > 0 && !d.range) {
        m.cd = blk.st.daunt ? d.interval / (1 - blk.st.daunt) : d.interval; m.anim = 0.18; m.hits++; // 각성 '위압': 붙잡힌 적은 느리게 친다
        let dmg = m.atk, stun = 0;
        if (d.charge && !m.charged) { m.charged = true; dmg = d.charge.dmg * m.pow; stun = d.charge.stun; }
        if (d.smash && m.hits % d.smash.every === 0) { // 강타: N번째 공격마다
          dmg *= d.smash.mul; stun = Math.max(stun, d.smash.stun); m.anim = 0.26; b.shake = Math.max(b.shake, 0.12); snd(b, 'smash');
          fx(b, { k: 'ring', x: blk.x, y: blk.y, r: 0.55, c: '#ffb38a', d: 0.3 });
          txt(b, blk.x, blk.y - 0.7, '강타!', '#ffb38a');
        }
        if (d.savage && blk.hp < blk.st.maxHp * d.savage.below) dmg *= d.savage.mul; // 사냥 본능
        if (d.stealth && !m.ambushed) { m.ambushed = true; dmg *= d.stealth.ambush; txt(b, blk.x, blk.y - 0.7, '기습!', '#c9a6ff'); } // 드러난 뒤 첫 일격
        const bx = blk.x, by = blk.y;
        snd(b, 'bite');
        hitUnit(b, blk, dmg, d.dmgType || 'phys', m, true);
        if (blk.alive) {
          if (stun) blk.stunT = Math.max(blk.stunT, stun);
          if (d.poison) { blk.poisonT = d.poison.dur; blk.poisonDps = d.poison.dps * m.pow; }
          if (d.shred) { blk.shredN = Math.min(d.shred.max, (blk.shredT > 0 ? blk.shredN : 0) + 1); blk.shredT = d.shred.dur; blk.shredAmt = d.shred.amt; }
          if (d.grasp) { blk.graspT = d.grasp.dur; blk.graspAmt = d.grasp.amt; }
          if (d.curse) blk.curseT = d.curse.dur;
        }
        if (d.cleave) {
          fx(b, { k: 'ring', x: bx, y: by, r: d.cleave, c: '#ff9a6b', d: 0.3 });
          for (const u of b.units) {
            if (!u.alive || u === blk) continue;
            const ex = u.x - bx, ey = u.y - by;
            if (ex * ex + ey * ey <= d.cleave * d.cleave) hitUnit(b, u, dmg * 0.7, 'phys', m, false);
          }
        }
        if (d.lance) { // 꿰뚫는 창: 붙잡은 유닛 너머까지 일직선
          const ax = bx - m.x, ay = by - m.y, al = Math.sqrt(ax * ax + ay * ay) || 1, ux = ax / al, uy = ay / al;
          fx(b, { k: 'thrust', x: m.x, y: m.y, a: Math.atan2(ay, ax), r: al + d.lance, c: '#ff9a6b', d: 0.22 });
          for (const u of b.units) {
            if (!u.alive || u === blk) continue;
            const ex = u.x - m.x, ey = u.y - m.y, along = ex * ux + ey * uy;
            if (along < al * 0.5 || along > al + d.lance) continue;
            if (Math.abs(ex * uy - ey * ux) <= 0.36) hitUnit(b, u, dmg, 'phys', m, false);
          }
        }
      }
      if (d.breakout && m.blocker) { // 돌파: 오래 붙잡혀 있으면 밀치고 빠져나간다
        m.heldT += tick;
        if (m.heldT >= d.breakout.after) {
          m.heldT = 0; m.noBlockT = 1.6;
          if (blk.alive) blk.stunT = Math.max(blk.stunT, d.breakout.stun);
          b.shake = Math.max(b.shake, 0.15); snd(b, 'smash');
          fx(b, { k: 'ring', x: blk.x, y: blk.y, r: 0.7, c: '#ffcf8a', d: 0.35 });
          txt(b, m.x, m.y - 0.6 * m.size, '돌파!', '#ffcf8a');
          release(b, m);
        }
      }
      return;
    }
    if (m.breach) {
      const o = barricadeAhead(b, m);
      if (o) { // 공성형은 큰 피해로, 나머지는 여럿이 달라붙어 몇 초 만에 부순다
        if (m.cd <= 0) { m.cd = d.interval; m.anim = 0.18; hitBarricade(b, o, d.siege ? Math.max(m.atk, 14) * 2.5 : Math.max(m.atk * 1.5, o.maxHp * 0.1)); }
        return;
      }
    }
    if (m.halt) return; // 포격 중인 투석기는 나아가지 않는다
    advance(b, m, m.spd * moveMul * (shot ? 0.35 : 1) * dt);
  }

  /* ───────── 보스의 예고 공격 ─────────
   * 떨어질 자리를 먼저 보여 주고 delay 뒤에 터진다. 유닛을 옮기면 피할 수 있다. */
  function castBoss(b, m) {
    const c = m.def.cast, alive = b.units.filter((u) => u.alive);
    if (!alive.length) return false;
    const spots = [];
    if (c.pick === 'self') { // 제자리 내려찍기: 근처에 아무도 없으면 쓰지 않는다
      const R = c.radius + 0.3;
      if (!alive.some((u) => d2(u, m) <= R * R)) return false;
      spots.push({ x: m.x, y: m.y });
    } else if (c.pick === 'cluster') { // 사거리 안에서 유닛이 가장 몰린 곳
      let best = null, bn = 0;
      for (const u of alive) {
        if (d2(u, m) > c.range * c.range) continue;
        let n = 0;
        for (const v of alive) if (d2(u, v) <= c.radius * c.radius) n++;
        if (n > bn) { bn = n; best = u; }
      }
      if (!best) return false;
      spots.push({ x: best.x, y: best.y });
    } else { // 무작위 유닛 여럿의 발밑
      const n = (m.rage && m.def.rage.castN) || c.n || 1;
      for (const u of RD.shuffle(b.rng, alive).slice(0, n)) spots.push({ x: u.x, y: u.y });
    }
    m.anim = 0.3;
    for (const p of spots) {
      b.hazards.push({ k: c.k, x: p.x, y: p.y, r: c.radius, t: 0, d: c.delay, dmg: c.dmg * m.pow, type: c.type || 'phys', stun: c.stun || 0, sx: m.x, sy: m.y - 0.6 * m.size });
    }
    snd(b, 'warn');
    return true;
  }

  /* ───────── 함정 ───────── */
  function explodeKeg(b, o) {
    if (o.spent) return;
    o.spent = true;
    const R = o.def.radius;
    fx(b, { k: 'boom', x: o.x, y: o.y, r: R, d: 0.5 });
    b.shake = Math.max(b.shake, 0.3); snd(b, 'boom');
    for (const m of b.monsters) {
      if (m.alive && !m.flying && d2(m, o) <= R * R) hurtMonster(b, m, o.def.dmg * b.scaleHp, 'skill', null);
    }
    ignite(b, o.x, o.y, R);
  }
  /* (x, y) 반경 r에 불이 닿았다: 기름은 타오르고 폭약통은 터진다 */
  function ignite(b, x, y, r) {
    for (const o of b.traps) {
      if (o.spent) continue;
      const dd = Math.sqrt((o.x - x) * (o.x - x) + (o.y - y) * (o.y - y));
      if (o.type === 'oil' && o.burnT <= 0 && dd <= r + o.def.radius * 0.8) {
        o.burnT = o.def.burnDur; snd(b, 'fire');
        fx(b, { k: 'burst', x: o.x, y: o.y, r: o.def.radius, c: '#ff8a3d', d: 0.4 });
      } else if (o.type === 'keg' && dd <= r + 0.25) explodeKeg(b, o);
    }
  }
  function stepTraps(b, dt) {
    for (const o of b.traps) {
      if (o.anim > 0) o.anim -= dt;
      if (o.spent) continue;
      const d = o.def;
      if (o.type === 'keg') {
        for (const m of b.monsters) if (m.alive && !m.flying && d2(m, o) <= d.trigger * d.trigger) { explodeKeg(b, o); break; }
        continue;
      }
      if (o.type === 'oil' && o.burnT > 0) { o.burnT -= dt; if (o.burnT <= 0) { o.spent = true; continue; } }
      const R2 = d.radius * d.radius;
      for (const m of b.monsters) {
        if (!m.alive || m.flying || d2(m, o) > R2) continue;
        if (o.type === 'spike') { hurtMonster(b, m, d.dps * b.scaleHp * dt, 'burn', null); o.anim = 0.25; }
        else if (o.burnT > 0) { m.burnT = Math.max(m.burnT, 0.6); m.burnDps = Math.max(m.burnDps, d.burnDps * b.scaleHp); }
        else { m.slowAmt = m.slowT > 0 ? Math.max(m.slowAmt, d.slow) : d.slow; m.slowT = Math.max(m.slowT, 0.25); }
      }
    }
  }

  /* ───────── 업화의 땅 (지옥 난이도) ─────────
   * 자리마다 잠잠 → 예고 → 불기둥을 되풀이한다. 불기둥 안의 유닛은 방어를 무시하는 피해를 받는다. 적은 타지 않는다. */
  function stepFires(b, dt) {
    const F = T.hell, idle = F.firePeriod - F.fireWarn - F.fireBurn;
    for (const f of b.fires) {
      f.t += dt;
      const ph = f.t % F.firePeriod, was = f.st;
      f.st = ph < idle ? 0 : ph < idle + F.fireWarn ? 1 : 2;
      f.k = f.st === 0 ? ph / idle : f.st === 1 ? (ph - idle) / F.fireWarn : (ph - idle - F.fireWarn) / F.fireBurn; // 그 단계의 진행도(그림용)
      const near = (pad) => b.units.some((u) => u.alive && d2(u, f) <= (f.r + pad) * (f.r + pad)); // 소리는 유닛이 가까이 있을 때만 낸다
      if (f.st === 1 && was !== 1 && near(0)) snd(b, 'warn');
      if (f.st !== 2) continue;
      if (was !== 2) { f.acc = 0.3; if (near(0.6)) snd(b, 'fire'); ignite(b, f.x, f.y, f.r * 0.9); } // 솟는 순간 기름·폭약통에 불이 붙는다
      f.acc += dt;
      if (f.acc < 0.5) continue;
      f.acc -= 0.5;
      for (const u of b.units) if (u.alive && d2(u, f) <= f.r * f.r) hitUnit(b, u, F.fireDps * b.scaleAtk * 0.5, 'magic', null, false);
    }
  }

  /* ───────── 지휘관 스킬 ─────────
   * 플레이어가 전투 중에 직접 쓴다. 한 번 쓰면 SKILLS[id].cd 웨이브 뒤에 다시 쓸 수 있다. */
  /* 전투 b에서 스킬 sk를 지금 쓸 수 있는가. 황금 사냥에서는 재사용 대기와 상관없이 스킬마다 한 번씩 쓸 수 있다 */
  RD.skillUsable = (b, sk) => (b.bonus ? !b.used[sk.id] : b.run.wave >= sk.readyAt);
  RD.castSkill = function (b, id, x, y) {
    const run = b.run, d = RD.SKILLS[id], sk = (run.skills || []).find((k) => k.id === id);
    if (!d || !sk) return { ok: false, msg: '가지고 있지 않은 스킬입니다.' };
    if (b.over) return { ok: false };
    if (b.bonus) { if (b.used[id]) return { ok: false, msg: d.name + ': 이번 황금 사냥에는 이미 썼습니다.' }; }
    else if (run.wave < sk.readyAt) return { ok: false, msg: sk.usedAt === run.wave ? d.name + ': 이번 웨이브에는 이미 썼습니다.' : d.name + ': ' + (sk.readyAt - run.wave) + '웨이브 뒤에 다시 쓸 수 있습니다.' };
    if (d.target === 'point') { x = RD.clamp(x, 0, W); y = RD.clamp(y, 0, H); }
    if (b.bonus) b.used[id] = true; // 황금 사냥에서 쓴 스킬은 재사용 대기에 들지 않는다
    else { sk.readyAt = run.wave + d.cd; sk.usedAt = run.wave; }
    const pow = b.scaleHp;
    fx(b, { k: 'callout', s: d.name, c: '#ffe58a', d: 1.1 });
    if (id === 'volley') {
      b.zones.push({ k: 'volley', x, y, r: d.radius, t: 0, d: d.dur, acc: 0.3, dps: (d.dmg * pow) / d.dur });
      snd(b, 'volley');
    } else if (id === 'bolt') {
      fx(b, { k: 'strike', x, y, r: d.radius, d: 0.45 });
      b.shake = Math.max(b.shake, 0.3); snd(b, 'thunder');
      for (const m of b.monsters) {
        if (!m.alive || (m.x - x) * (m.x - x) + (m.y - y) * (m.y - y) > d.radius * d.radius) continue;
        hurtMonster(b, m, d.dmg * pow, 'skill', null);
        if (m.alive) m.stunT = Math.max(m.stunT, d.stun * (m.boss ? 0.5 : 1));
      }
      ignite(b, x, y, d.radius);
    } else if (id === 'frost') {
      b.zones.push({ k: 'frost', x, y, r: d.radius, t: 0, d: d.dur, slow: d.slow });
      fx(b, { k: 'burst', x, y, r: d.radius, c: '#7fd4ff', d: 0.5 }); snd(b, 'frost');
    } else if (id === 'warcry') {
      b.warcryT = d.dur; b.warcryAmt = d.haste; snd(b, 'horn');
      for (const u of b.units) if (u.alive) fx(b, { k: 'ring', x: u.x, y: u.y, r: 0.6, c: '#ffd166', d: 0.5 });
    } else if (id === 'mend') {
      snd(b, 'heal');
      for (const u of b.units) {
        if (!u.alive) continue;
        u.hp = Math.min(u.st.maxHp, u.hp + u.st.maxHp * d.heal);
        u.poisonT = 0; u.shredT = 0; u.shredN = 0; u.graspT = 0; u.curseT = 0; u.silenceT = 0; u.stunT = 0;
        fx(b, { k: 'heal', x: u.x, y: u.y, d: 0.7 });
        fx(b, { k: 'ring', x: u.x, y: u.y, r: 0.5, c: '#8dffb0', d: 0.5 });
      }
    } else if (id === 'stasis') {
      b.stasisT = d.dur; snd(b, 'stasis');
      for (const m of b.monsters) if (m.alive) m.stunT = Math.max(m.stunT, m.boss ? 1.5 : d.dur);
    }
    return { ok: true };
  };

  /* ───────── 붙잡기(저지) ───────── */
  function doLeap(b, m, from) {
    m.leaped = true;
    let tgt = null, bd = 4.5 * 4.5;
    for (const v of b.units) {
      if (!v.alive || v.moving || v.st.kind === 'melee') continue;
      const dd = d2(v, m);
      if (dd < bd) { bd = dd; tgt = v; }
    }
    if (!tgt) { m.noBlockT = 1.5; fx(b, { k: 'txt', x: m.x, y: m.y - 0.4, s: '회피', c: '#ffd166', d: 0.5 }); return; }
    const a = Math.atan2(m.y - tgt.y, m.x - tgt.x);
    fx(b, { k: 'jump', x: m.x, y: m.y, x2: tgt.x + Math.cos(a) * m.reach, y2: tgt.y + Math.sin(a) * m.reach, d: 0.3 });
    m.x = tgt.x + Math.cos(a) * m.reach; m.y = tgt.y + Math.sin(a) * m.reach;
    m.blocker = tgt; m.slotA = a; m.cd = 0.25;
    tgt.load += m.weight;
  }

  function engage(b) {
    for (const u of b.units) u.load = 0;
    for (const m of b.monsters) if (m.alive && m.blocker) m.blocker.load += m.weight;
    if (b.enraged) return;
    // 겹쳐 선 유닛들이 같은 적을 노릴 때는 더 많이 붙잡을 수 있는 유닛(탱커)이 먼저 붙잡는다
    const order = b.units.slice().sort((a, z) => z.st.block - a.st.block);
    for (const u of order) {
      if (!u.alive || u.moving) continue;
      const st = u.st;
      let guard = 0;
      while (u.load < st.block && guard++ < 12) {
        let best = null, bd = st.engageR * st.engageR;
        for (const m of b.monsters) {
          if (!m.alive || m.flying || m.blocker || m.def.explode || m.def.golden || m.noBlockT > 0 || m.hidden || m.rush) continue;
          const dd = d2(u, m);
          if (dd < bd) { bd = dd; best = m; }
        }
        if (!best) break;
        if (best.def.leap && !best.leaped) { doLeap(b, best, u); continue; }
        best.blocker = u;
        best.slotA = Math.atan2(best.y - u.y, best.x - u.x) + (b.rng() - 0.5) * 0.9;
        u.load += best.weight;
        if (st.taunt && bd > 1) { fx(b, { k: 'txt', x: best.x, y: best.y - 0.4, s: '!', c: '#ffd166', d: 0.5 }); fx(b, { k: 'chain', x: u.x, y: u.y, x2: best.x, y2: best.y, d: 0.4 }); }
      }
    }
  }

  /* ───────── 유닛 행동 ───────── */
  const CHASE = 5; // 반격하러 자기 자리에서 벗어나는 최대 거리
  const AP = { pierceArmor: true }; // 방어 무시 근접 타격
  function walk(u, tx, ty, dist) {
    const dx = tx - u.x, dy = ty - u.y, dd = Math.sqrt(dx * dx + dy * dy);
    if (dd < 1e-4) return true;
    if (Math.abs(dx) > 0.02) u.face = dx > 0 ? 1 : -1;
    u.walking = true;
    if (dd <= dist) { u.x = tx; u.y = ty; return true; }
    u.x += (dx / dd) * dist; u.y += (dy / dd) * dist;
    return false;
  }
  /* 지형을 피해 (tx, ty)로 이동한다. 도착하면 true */
  function travel(b, u, tx, ty, dist) {
    if (RD.nav.los(b.map, u.x, u.y, tx, ty, 0.12)) { u.nav = null; return walk(u, tx, ty, dist); }
    let n = u.nav;
    if (!n || Math.abs(n.tx - tx) + Math.abs(n.ty - ty) > 0.5 || n.i >= n.pts.length) {
      const pts = RD.nav.path(b.map, u.x, u.y, tx, ty);
      n = u.nav = { tx, ty, pts: pts || [[tx, ty]], i: pts && pts.length > 1 ? 1 : 0 };
    }
    while (dist > 0 && n.i < n.pts.length) {
      const p = n.pts[n.i], dx = p[0] - u.x, dy = p[1] - u.y, dd = Math.sqrt(dx * dx + dy * dy);
      if (Math.abs(dx) > 0.02) u.face = dx > 0 ? 1 : -1;
      u.walking = true;
      if (dd <= dist) { u.x = p[0]; u.y = p[1]; dist -= dd; n.i++; }
      else { u.x += (dx / dd) * dist; u.y += (dy / dd) * dist; dist = 0; }
    }
    return n.i >= n.pts.length;
  }
  const atPost = (u) => Math.abs(u.x - u.px) + Math.abs(u.y - u.py) < 0.01;
  /* 성문까지 남은 길 (작을수록 위험) */
  RD.gateDist = (b, m) => threat(b, m);
  function threat(b, m) {
    if (m.flying) return H - m.y;
    const c = RD.nav.cellOf(m.x, m.y);
    return c >= 0 && isFinite(b.map.goal[c]) ? b.map.goal[c] : 99;
  }
  /* 사거리 밖에서 나를 때린 적 — 살아 있고 너무 멀지 않으면 쫓아간다 */
  function aggroOf(u) {
    const a = u.aggro;
    if (!a) return null;
    const dx = a.x - u.px, dy = a.y - u.py;
    if (!a.alive || a.hidden || u.aggroT <= 0 || (a.flying && !u.st.hitsFlying) || dx * dx + dy * dy > CHASE * CHASE) { u.aggro = null; return null; }
    return a;
  }

  /* 황금 사냥: 보물 고블린이 사거리에 들어와 있으면 그것부터 노린다 */
  function lootFirst(cands) {
    const k = cands.findIndex((m) => m.def.treasure);
    if (k > 0) cands.unshift(cands.splice(k, 1)[0]);
  }

  /* ───────── 공병의 포탑 ─────────
   * 공병이 제자리에 있으면 build초 뒤에 서고, 사거리 안에서 성문에 가장 가까운 적부터 쏜다. 기절·침묵과 상관없이 돌아간다. */
  function stepTurret(b, u, dt) {
    const tr = u.st.turret;
    if (u.tflash > 0) u.tflash -= dt;
    if (!atPost(u)) { u.turUp = false; u.turT = 0; return; }
    if (!u.turUp) {
      u.turT += dt;
      if (u.turT < tr.build) return;
      u.turUp = true; u.tcd = 0.2; snd(b, 'place');
      fx(b, { k: 'ring', x: u.x, y: u.y, r: 0.55, c: '#f2cf63', d: 0.4 });
    }
    u.tcd -= dt;
    if (u.tcd > 0) return;
    const R2 = tr.range * tr.range, cands = [];
    for (const m of b.monsters) {
      if (!m.alive || m.hidden || m.y < -0.2 || (tr.splash && m.flying) || d2(u, m) > R2) continue;
      cands.push(m);
    }
    if (!cands.length) return;
    cands.sort((a, z) => threat(b, a) - threat(b, z));
    if (b.bonus) lootFirst(cands);
    u.tcd = tr.interval; u.tflash = 0.12; u.taim = Math.atan2(cands[0].y - u.y, cands[0].x - u.x);
    snd(b, tr.splash ? 'burst' : 'bow');
    for (let i = 0; i < Math.min(tr.n, cands.length); i++) {
      const m = cands[i], sx = u.x + (i ? -0.42 : 0.42);
      b.projs.push({ k: tr.splash ? 'shell' : 'tbolt', x: sx, y: u.y - 0.2, m, tx: m.x, ty: m.y, dmg: tr.atk, type: 'phys', ranged: true,
        pierceArmor: tr.ap, antiAir: 1, spd: tr.splash ? 6.5 : 13, splash: tr.splash, owner: u, awk: u.awk });
    }
  }

  function stepUnit(b, u, dt) {
    const st = u.st;
    const cry = b.warcryT > 0 ? 1 + b.warcryAmt : 1; // 전투 함성
    const mv = st.move * cry;
    u.walking = false;
    if (u.hit > 0) u.hit -= dt;
    if (u.anim > 0) u.anim -= dt;
    if (u.wardT > 0) u.wardT -= dt;
    if (u.aggroT > 0) u.aggroT -= dt;
    if (u.shredT > 0) { u.shredT -= dt; if (u.shredT <= 0) u.shredN = 0; }
    if (u.graspT > 0) u.graspT -= dt;
    if (u.curseT > 0) u.curseT -= dt;
    if (u.poisonT > 0) {
      u.poisonT -= dt; u.hp -= u.poisonDps * dt;
      if (u.hp <= 0) { unitDown(b, u); if (!u.alive) return; }
    }
    if (st.regen && u.hp < st.maxHp) u.hp = Math.min(st.maxHp, u.hp + st.maxHp * st.regen * dt);
    if (u.moving) { // 명령받은 자리로 이동 중 — 공격하지 않는다
      u.turUp = false; u.turT = 0; // 공병의 포탑은 자리를 옮기면 걷힌다
      if (travel(b, u, u.px, u.py, mv * 1.2 * dt)) u.moving = false;
      return;
    }
    if (st.turret) stepTurret(b, u, dt * cry);
    const hold = !!(u.ref && u.ref.hold); // 홀드: 자리를 떠나지 않고, 그 자리에서 닿는 적만 상대한다
    if (u.stunT > 0) { u.stunT -= dt; return; }
    if (u.silenceT > 0) { u.silenceT -= dt; if (st.kind === 'magic' || st.kind === 'heal') return; } // 침묵: 시전 불가
    u.cd -= dt * cry * (u.graspT > 0 ? 1 - u.graspAmt : 1); // 썩은 손아귀: 공격 속도 감소

    if (st.kind === 'melee') {
      let tgt = null, bd = Infinity;
      const leash = hold ? 0 : st.leash;
      const zone = leash + st.range, z2 = zone * zone;
      for (const m of b.monsters) {
        if (!m.alive || m.hidden || (m.flying && !st.hitsFlying)) continue;
        const pdx = m.x - u.px, pdy = m.y - u.py;
        if (pdx * pdx + pdy * pdy > z2) continue;
        let dd = d2(u, m);
        if (m.def.explode && dd > st.range * st.range) continue; // 자폭병은 쫓아가지 않는다
        if (m.blocker === u) dd -= 100; else if (m.blocker) dd += 3;
        if (m.def.treasure) dd -= 50; // 보물 고블린이 구역에 들어오면 그것부터 친다
        if (dd < bd) { bd = dd; tgt = m; }
      }
      let chase = false;
      if (!tgt && !hold) { tgt = aggroOf(u); chase = !!tgt; }
      if (!tgt) { if (!atPost(u)) travel(b, u, u.px, u.py, mv * dt); return; }
      let dx = tgt.x - u.x, dy = tgt.y - u.y, dd = Math.sqrt(dx * dx + dy * dy);
      const want = Math.max(0.5, st.range - 0.1);
      const ox = u.x - u.px, oy = u.y - u.py, out = ox * ox + oy * oy > (leash + 0.06) * (leash + 0.06);
      if (!chase && out) { // 구역 밖에 나가 있었으면(반격하러 나갔거나 홀드를 막 켰으면) 걸어서 돌아온다
        travel(b, u, u.px, u.py, mv * dt);
        dx = tgt.x - u.x; dy = tgt.y - u.y; dd = Math.sqrt(dx * dx + dy * dy);
      } else if (dd > want) {
        const s = Math.min(dd - want, mv * dt);
        if (chase) travel(b, u, tgt.x, tgt.y, s);
        else {
          let nx = u.x + (dx / dd) * s, ny = u.y + (dy / dd) * s;
          const lx = nx - u.px, ly = ny - u.py, ld = Math.sqrt(lx * lx + ly * ly);
          if (ld > leash) { nx = u.px + (ld ? lx / ld : 0) * leash; ny = u.py + (ld ? ly / ld : 0) * leash; }
          if (!RD.nav.blockedAt(b.map, nx, ny)) {
            if (Math.abs(nx - u.x) + Math.abs(ny - u.y) > 0.002) u.walking = true;
            u.x = nx; u.y = ny;
          }
        }
        dx = tgt.x - u.x; dy = tgt.y - u.y; dd = Math.sqrt(dx * dx + dy * dy);
      }
      if (Math.abs(dx) > 0.05) u.face = dx > 0 ? 1 : -1;
      u.aim = Math.atan2(dy, dx);
      if (dd > st.range + 0.05 || u.cd > 0) return;
      const hits = [];
      if (st.whirl) { // 회전베기: 가까운 순서로 whirlMax마리까지
        for (const m of b.monsters) if (m.alive && !m.flying && d2(u, m) <= st.range * st.range) hits.push(m);
        if (hits.length > st.whirlMax) { hits.sort((a, z) => d2(u, a) - d2(u, z)); hits.length = st.whirlMax; }
      } else if (st.pierce) {
        const ux = dx / (dd || 1), uy = dy / (dd || 1);
        for (const m of b.monsters) {
          if (!m.alive || (m.flying && !st.hitsFlying)) continue;
          const ex = m.x - u.x, ey = m.y - u.y, along = ex * ux + ey * uy;
          if (along < -0.1 || along > st.range + 0.1) continue;
          if (Math.abs(ex * uy - ey * ux) <= 0.42) hits.push(m);
        }
      } else hits.push(tgt);
      u.cd = st.interval; u.anim = 0.22; snd(b, st.pierce ? 'thrust' : 'slash');
      fx(b, { k: st.whirl ? 'whirl' : st.pierce ? 'thrust' : 'slash', x: u.x, y: u.y, a: u.aim, r: st.range, d: st.whirl ? 0.3 : 0.2, cls: u.cls, v: u.spec, w: u.awk }); // cls·v(전직)·w(각성)에 따라 궤적이 달라진다
      b.src = u;
      let fed = false; // 각성 '피의 갈증'은 한 번의 공격에 한 번만 회복한다
      let drained = false; // 흡혈 방울도 한 번만 그린다
      for (const m of hits) {
        const ex = st.execute && m.hp < m.maxHp * st.execute.below ? st.execute.mul : 1; // 각성 '처형자'
        const dealt = hurtMonster(b, m, st.atk * (st.whirl || 1) * ex, 'phys', st.pierceArmor ? AP : null);
        if (ex > 1) fx(b, { k: 'exec', x: m.x, y: m.y, s: m.size, d: 0.4 });
        if (u.awk === 'sunder' && m.armor > 0) fx(b, { k: 'sunder', x: m.x, y: m.y, d: 0.45 });
        if (st.lifesteal && u.curseT <= 0) { u.hp = Math.min(st.maxHp, u.hp + dealt * st.lifesteal); if (!drained && dealt > 0) { drained = true; fx(b, { k: 'drain', x: m.x, y: m.y, x2: u.x, y2: u.y, d: 0.4 }); } }
        if (st.killHeal && !fed && !m.alive && u.curseT <= 0) { fed = true; u.hp = Math.min(st.maxHp, u.hp + st.maxHp * st.killHeal); fx(b, { k: 'heal', x: u.x, y: u.y, d: 0.4 }); fx(b, { k: 'feast', x: u.x, y: u.y, d: 0.5 }); fx(b, { k: 'drain', x: m.x, y: m.y, x2: u.x, y2: u.y, d: 0.45 }); }
        if (st.hamstring && m.alive && !m.boss) { m.slowAmt = m.slowT > 0 ? Math.max(m.slowAmt, st.hamstring.amt) : st.hamstring.amt; m.slowT = Math.max(m.slowT, st.hamstring.dur); fx(b, { k: 'ham', x: m.x, y: m.y, s: m.size, d: 0.35 }); }
        if (st.knockback && m.alive && !m.boss && !m.elite) {
          const ex = m.x - u.x, ey = m.y - u.y, ed = Math.sqrt(ex * ex + ey * ey) || 1;
          const kx = m.x + (ex / ed) * st.knockback, ky = m.y + (ey / ed) * st.knockback;
          if (!RD.nav.blockedAt(b.map, kx, ky)) { m.x = kx; m.y = ky; fx(b, { k: 'push', x: m.x, y: m.y, a: Math.atan2(ey, ex), d: 0.3 }); }
        }
      }
      b.src = null;
      return;
    }

    if (st.kind === 'ranged' || st.kind === 'magic') {
      if (hold && !atPost(u)) { travel(b, u, u.px, u.py, mv * dt); return; } // 홀드를 켜면 먼저 제자리로 돌아온다
      const R2 = st.range * st.range;
      const cands = [];
      for (const m of b.monsters) {
        if (!m.alive || m.hidden || d2(u, m) > R2 || m.y < -0.2) continue;
        cands.push(m);
      }
      if (!cands.length) {
        const a = hold ? null : aggroOf(u);
        if (a) travel(b, u, a.x, a.y, mv * dt);              // 사거리에 들어올 때까지 다가간다
        else if (!atPost(u)) travel(b, u, u.px, u.py, mv * dt);
        return;
      }
      if (u.cd > 0) return;
      if (st.prio === 'tough') cands.sort((a, z) => z.hp - a.hp);
      else if (st.hex) cands.sort((a, z) => (a.hexT > 0.6 ? 1 : 0) - (z.hexT > 0.6 ? 1 : 0) || threat(b, a) - threat(b, z)); // 주술사: 아직 저주받지 않은 적부터
      else cands.sort((a, z) => (a === u.aggro ? -1 : z === u.aggro ? 1 : threat(b, a) - threat(b, z)));
      if (b.bonus) lootFirst(cands);
      const first = cands[0];
      u.aim = Math.atan2(first.y - u.y, first.x - u.x);
      if (Math.abs(first.x - u.x) > 0.05) u.face = first.x > u.x ? 1 : -1;
      if (st.kind === 'ranged') {
        const n = Math.min(st.volley || 1, cands.length);
        for (let i = 0; i < n; i++) {
          const crit = st.crit && b.rng() < st.crit.p; // 각성 '명사수'
          b.projs.push({ k: u.cls === 'bard' ? 'note' : 'arrow', x: u.x, y: u.y - 0.3, m: cands[i], dmg: st.atk * (st.volleyMul || 1) * (crit ? st.crit.mul : 1), type: 'phys', ranged: true,
            pierceArmor: !!st.pierceArmor, antiAir: st.antiAir || 1, spd: 11, from: u, crit, spec: u.spec, awk: u.awk });
        }
        u.cd = st.interval; u.anim = 0.2; snd(b, u.cls === 'bard' ? 'note' : 'bow');
      } else {
        u.cd = st.interval; u.anim = 0.25; snd(b, 'cast');
        const big = st.overload && ++u.casts % st.overload.every === 0; // 각성 '과부하'
        b.projs.push({ k: 'orb', x: u.x + u.face * 0.2, y: u.y - 0.55, m: first, tx: first.x, ty: first.y, dmg: st.atk * (big ? st.overload.dmg : 1), type: 'magic', splash: st.splash * (big ? st.overload.splash : 1), focus: st.focus || 0,
          burn: st.burn || 0, chill: st.chill || null, spd: 7, spec: u.spec, awk: u.awk, big: !!big, from: u, hex: st.hex || null });
      }
      return;
    }

    if (st.kind === 'heal') {
      if (!atPost(u)) { travel(b, u, u.px, u.py, mv * dt); return; }
      if (u.cd > 0) return;
      const cands = [];
      const R2 = st.range * st.range;
      for (const v of b.units) {
        if (!v.alive || (v.curseT > 0 && !st.cleanse) || v.hp >= v.st.maxHp - 0.5 || d2(u, v) > R2) continue; // 저주받은 아군은 치유할 수 없다 (각성 '정화'는 저주를 지우며 치유한다)
        cands.push(v);
      }
      if (!cands.length) return;
      u.cd = st.interval; u.anim = 0.25; snd(b, 'heal');
      const heal = (v, amt) => {
        v.hp = Math.min(v.st.maxHp, v.hp + amt);
        if (st.ward) { v.wardT = st.ward.dur; v.wardAmt = st.ward.amt; fx(b, { k: 'wardup', x: v.x, y: v.y, d: 0.4 }); }
        if (st.cleanse) { // 각성 '정화'
          if (v.poisonT > 0 || v.shredT > 0 || v.graspT > 0 || v.curseT > 0 || v.silenceT > 0) fx(b, { k: 'sparkle', x: v.x, y: v.y, d: 0.6 });
          v.poisonT = 0; v.shredT = 0; v.shredN = 0; v.graspT = 0; v.curseT = 0; v.silenceT = 0;
        }
        fx(b, { k: 'heal', x: v.x, y: v.y, d: 0.5 });
      };
      if (st.healAll) { // 대사제: 가장 다친 순서로 healAllMax명까지
        fx(b, { k: 'healwave', x: u.x, y: u.y, r: st.range, d: 0.5 });
        if (cands.length > T.healAllMax) { cands.sort((a, z) => a.hp / a.st.maxHp - z.hp / z.st.maxHp); cands.length = T.healAllMax; }
        for (const v of cands) heal(v, st.heal * st.healAll);
      }
      else {
        let best = cands[0];
        for (const v of cands) if (v.hp / v.st.maxHp < best.hp / best.st.maxHp) best = v;
        heal(best, st.heal);
        if (best !== u && Math.abs(best.x - u.x) > 0.05) u.face = best.x > u.x ? 1 : -1;
        fx(b, { k: 'beam', x: u.x, y: u.y - 0.5, x2: best.x, y2: best.y - 0.3, c: st.ward ? '#a0dcff' : '#ffe58a', d: 0.25 });
      }
    }
  }

  /* 싸우다 뭉친 근접 유닛을 살짝 밀어낸다. 플레이어가 겹쳐 놓은 유닛은 놓은 간격까지 붙어 있어도 된다 */
  function separate(b) {
    const us = b.units;
    for (let i = 0; i < us.length; i++) {
      const a = us[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < us.length; j++) {
        const c = us[j];
        if (!c.alive) continue;
        const ma = a.st.kind === 'melee' && !a.moving, mc = c.st.kind === 'melee' && !c.moving;
        if (!ma && !mc) continue;
        const dx = c.x - a.x, dy = c.y - a.y, dd = Math.sqrt(dx * dx + dy * dy);
        if (dd >= 0.5) continue;
        const qx = c.px - a.px, qy = c.py - a.py, lim = Math.min(0.5, Math.sqrt(qx * qx + qy * qy));
        if (dd >= lim - 1e-4) continue;
        const push = lim - dd, ux = dd > 1e-3 ? dx / dd : 1, uy = dd > 1e-3 ? dy / dd : 0;
        const fa = ma ? (mc ? 0.5 : 1) : 0, fc = mc ? (ma ? 0.5 : 1) : 0;
        a.x -= ux * push * fa; a.y -= uy * push * fa;
        c.x += ux * push * fc; c.y += uy * push * fc;
      }
    }
    for (const u of us) {
      u.x = RD.clamp(u.x, 0.25, W - 0.25); u.y = RD.clamp(u.y, 0.25, H - 0.25);
      if (RD.nav.blockedAt(b.map, u.x, u.y)) { u.x = u.lx; u.y = u.ly; } else { u.lx = u.x; u.ly = u.y; }
    }
  }

  /* 거울 기사: 화살·마법으로 입힌 피해의 일부가 쏜 유닛에게 되돌아간다 (포탑은 주인이 없어 반사되지 않는다) */
  function reflectTo(b, m, dealt, from) {
    if (!m.def.reflect || !from || !from.alive || dealt <= 0) return;
    fx(b, { k: 'beam', x: m.x, y: m.y - 0.3, x2: from.x, y2: from.y - 0.3, c: '#e8f4ff', d: 0.2 });
    hitUnit(b, from, dealt * m.def.reflect, 'magic', null, false);
  }

  /* ───────── 투사체 ───────── */
  function stepProjs(b, dt) {
    const ps = b.projs;
    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i];
      let tx, ty;
      if (p.u) { tx = p.u.x; ty = p.u.y - 0.3; }
      else if (p.m && p.m.alive) { tx = p.m.x; ty = p.m.y; if (p.k === 'orb' || p.k === 'shell') { p.tx = tx; p.ty = ty; } }
      else if (p.k === 'orb' || p.k === 'shell') { tx = p.tx; ty = p.ty; }
      else { ps.splice(i, 1); continue; }
      const dx = tx - p.x, dy = ty - p.y, dist = Math.sqrt(dx * dx + dy * dy), stepLen = p.spd * dt;
      if (dist > stepLen) { p.x += (dx / dist) * stepLen; p.y += (dy / dist) * stepLen; p.a = Math.atan2(dy, dx); continue; }
      ps.splice(i, 1);
      if (p.u) { hitUnit(b, p.u, p.dmg, p.type, p.src || null, false); continue; }
      b.src = p.from || p.owner || null;
      if (p.k === 'orb') {
        const R2 = p.splash * p.splash;
        fx(b, { k: 'burst', x: tx, y: ty, r: p.splash, c: p.spec === 'plague' ? '#c8f06a' : p.spec === 'enfeeble' ? '#ff8fc0' : p.hex ? '#a5e06a' : p.spec === 'pyro' ? '#ff8a3d' : p.spec === 'cryo' ? '#7fd4ff' : '#b388ff',
          d: p.big ? 0.45 : 0.35, v: p.spec, w: p.awk, big: p.big }); // v(전직)·w(각성)·big(과부하)에 따라 폭발 모양이 달라진다
        if (p.focus && p.m && p.m.alive) fx(b, { k: 'reticle', x: p.m.x, y: p.m.y - 0.15, d: 0.45 });
        snd(b, 'burst');
        if (p.burn) ignite(b, tx, ty, p.splash * 0.8); // 화염술사의 불은 기름·폭약통에 옮겨 붙는다
        for (const m of b.monsters) {
          if (!m.alive) continue;
          const ex = m.x - tx, ey = m.y - ty;
          if (ex * ex + ey * ey > R2) continue;
          reflectTo(b, m, hurtMonster(b, m, p.dmg * (p.focus && m === p.m ? 1 + p.focus : 1), 'magic', null), p.from);
          if (!m.alive) continue;
          if (p.hex) { m.hexT = p.hex.dur; m.hexAmt = Math.max(m.hexAmt, p.hex.vuln); m.hexWeak = Math.max(m.hexWeak, p.hex.weak || 0); m.hexDps = Math.max(m.hexDps, p.hex.dps || 0); }
          if (p.burn) { m.burnT = 3; m.burnDps = Math.max(m.burnDps, p.dmg * p.burn * (1 - m.magicRes)); }
          if (p.chill && !m.boss) { m.slowT = p.chill.dur; m.slowAmt = p.chill.amt; }
        }
      } else if (p.k === 'shell') { // 박격포: 떨어진 자리 주변의 지상 적 모두
        const R2 = p.splash * p.splash;
        fx(b, { k: 'boom', x: tx, y: ty, r: p.splash, d: 0.3 }); snd(b, 'burst');
        for (const m of b.monsters) {
          if (!m.alive || m.flying) continue;
          const ex = m.x - tx, ey = m.y - ty;
          if (ex * ex + ey * ey <= R2) hurtMonster(b, m, p.dmg, 'phys', p);
        }
      } else {
        const m = p.m;
        if (p.crit && b.fxOn) txt(b, m.x, m.y - 0.55 * m.size, '치명타', '#ffd166');
        if (p.crit) fx(b, { k: 'crit', x: tx, y: ty, d: 0.35 });
        else if (p.spec === 'sniper') fx(b, { k: 'pierce', x: tx, y: ty, a: p.a || 0, d: 0.25 });
        else if (p.k === 'tbolt' && p.awk === 'apshot') fx(b, { k: 'spark', x: tx, y: ty, a: p.a || 0, c: '#a8c8ff', d: 0.22 });
        if (p.awk === 'skyhunter' && m.flying) fx(b, { k: 'gust', x: tx, y: ty, d: 0.4 });
        reflectTo(b, m, hurtMonster(b, m, p.dmg * (m.flying ? p.antiAir : 1), p.type, p), p.from);
      }
      b.src = null;
    }
  }

  /* ───────── 전투 중 이동 명령 ─────────
   * 유닛의 자리(post)를 바꾼다. 유닛은 걸어서 이동하며 그동안 공격하지 않는다. */
  RD.orderMove = function (b, u, x, y) {
    if (!u.alive) return { ok: false, msg: '쓰러진 유닛은 움직일 수 없습니다.' };
    const chk = RD.canPlaceAt(b.run, x, y); // 다른 유닛이 서 있는 자리로도 갈 수 있다
    if (!chk.ok) return chk;
    u.px = x; u.py = y; u.ref.x = x; u.ref.y = y; u.nav = null; u.aggro = null; u.moving = true;
    b.dirty = true;
    return { ok: true };
  };

  /* ───────── 한 틱 ───────── */
  RD.stepBattle = function (b, dt) {
    if (b.over) return;
    b.t += dt;
    if (b.shake > 0) b.shake -= dt;
    while (b.qi < b.queue.length && b.queue[b.qi].t <= b.t) {
      const q = b.queue[b.qi++];
      spawn(b, q.type, b.routes[q.route], { elite: q.elite });
    }
    if (!b.enraged && b.t >= T.enrageAt) {
      b.enraged = true; snd(b, 'roar');
      fx(b, { k: 'banner', s: '적이 광란합니다!', d: 2 });
    }
    if (b.dirty) reindex(b, false);
    if (b.repath) {
      b.repath = false;
      for (const m of b.monsters) if (m.alive && !m.flying) { if (m.blocker) m.path = null; else setPath(b, m); } // 붙잡힌 적은 풀려날 때 새로 잡는다
      for (const u of b.units) u.nav = null;
    }
    for (const o of b.barrs) if (o.hit > 0) o.hit -= dt;
    for (let i = b.hazards.length - 1; i >= 0; i--) { // 예고된 범위 공격이 떨어진다
      const h = b.hazards[i];
      h.t += dt;
      if (h.t < h.d) continue;
      b.hazards.splice(i, 1);
      b.shake = Math.max(b.shake, h.k === 'quake' ? 0.4 : 0.2);
      if (h.k === 'quake') { fx(b, { k: 'ring', x: h.x, y: h.y, r: h.r, c: '#d9c9a0', d: 0.5 }); snd(b, 'quake'); }
      else if (h.k === 'doom') { fx(b, { k: 'burst', x: h.x, y: h.y, r: h.r, c: '#9a5cff', d: 0.45 }); snd(b, 'burst'); }
      else { fx(b, { k: 'boom', x: h.x, y: h.y, r: h.r, d: 0.4 }); snd(b, 'boom'); }
      for (const u of b.units) {
        if (!u.alive || d2(u, h) > h.r * h.r) continue;
        hitUnit(b, u, h.dmg, h.type || 'phys', null, false);
        if (h.stun && u.alive) u.stunT = Math.max(u.stunT, h.stun);
      }
      if (h.k === 'fire') ignite(b, h.x, h.y, h.r * 0.8);
    }
    if (b.fires.length) stepFires(b, dt);
    if (b.warcryT > 0) b.warcryT -= dt;
    if (b.stasisT > 0) b.stasisT -= dt;
    for (let i = b.zones.length - 1; i >= 0; i--) { // 화살비·빙결 지대
      const z = b.zones[i];
      z.t += dt;
      if (z.k === 'volley') {
        z.acc += dt;
        while (z.acc >= 0.3) {
          z.acc -= 0.3;
          for (const m of b.monsters) if (m.alive && d2(m, z) <= z.r * z.r) hurtMonster(b, m, z.dps * 0.3, 'skill', null);
        }
      }
      if (z.t >= z.d) b.zones.splice(i, 1);
    }
    if (b.traps.length) stepTraps(b, dt);
    for (let i = 0; i < b.monsters.length; i++) { const m = b.monsters[i]; if (m.alive) stepMonster(b, m, dt); }
    if (b.dirty) reindex(b, false);
    for (const u of b.units) if (u.alive) stepUnit(b, u, dt);
    separate(b);
    engage(b);
    stepProjs(b, dt);
    if (b.fxOn) {
      for (let i = b.fx.length - 1; i >= 0; i--) { const f = b.fx[i]; f.t += dt; if (f.t >= f.d) b.fx.splice(i, 1); }
    }
    if (b.monsters.length > 80) { b.monsters = b.monsters.filter((m) => m.alive); b.auras = b.auras.filter((m) => m.alive); }

    if (b.gateHp <= 0) { b.gateHp = 0; b.over = true; b.won = false; }
    else if (b.qi >= b.queue.length && b.alive <= 0) { b.over = true; b.won = true; }
  };

  /* 머리 없는(headless) 전투 한 판을 끝까지 돌린다 — 밸런스 테스트용 */
  RD.runBattleHeadless = function (run, onTick, tally) {
    const b = RD.beginBattle(run, { headless: true });
    if (!b) return null;
    if (tally) b.tally = {}; // 직업별 피해 집계
    const dt = 1 / 30;
    let guard = 0;
    while (!b.over && guard++ < 30 * 400) {
      RD.stepBattle(b, dt);
      if (onTick && guard % 6 === 0) onTick(b); // 0.2초마다 (봇의 스킬 사용·회피 등)
    }
    if (!b.over) { b.over = true; b.won = b.gateHp > 0; }
    return b;
  };
})(typeof window !== 'undefined' ? window : globalThis);

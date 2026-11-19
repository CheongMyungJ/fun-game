/* 별빛 방어선 — 시뮬레이션. 화면과 무관하게 돌아가므로 Node에서도 실행됩니다. */
(function (TD) {
  'use strict';

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function buildPath(points) {
    const segs = [];
    let total = 0;
    for (let i = 0; i < points.length - 1; i++) {
      const ax = points[i][0] + 0.5, ay = points[i][1] + 0.5;
      const bx = points[i + 1][0] + 0.5, by = points[i + 1][1] + 0.5;
      const len = Math.hypot(bx - ax, by - ay);
      segs.push({ ax: ax, ay: ay, dx: (bx - ax) / len, dy: (by - ay) / len, len: len, start: total });
      total += len;
    }
    return { segs: segs, total: total };
  }

  // 길 위 거리 d의 좌표와 진행 방향을 out에 써넣는다
  function pathAt(path, d, out) {
    const segs = path.segs;
    let s = segs[0];
    if (d > 0) {
      for (let i = 0; i < segs.length; i++) {
        s = segs[i];
        if (d <= s.start + s.len) break;
      }
    }
    const k = d - s.start;
    out.x = s.ax + s.dx * k;
    out.y = s.ay + s.dy * k;
    out.dx = s.dx;
    out.dy = s.dy;
    return out;
  }

  function buildGrid(map) {
    const grid = new Uint8Array(TD.COLS * TD.ROWS);
    map.paths.forEach(function (pts) {
      for (let i = 0; i < pts.length - 1; i++) {
        let c = pts[i][0], r = pts[i][1];
        const c2 = pts[i + 1][0], r2 = pts[i + 1][1];
        const sc = Math.sign(c2 - c), sr = Math.sign(r2 - r);
        for (;;) {
          if (c >= 0 && r >= 0 && c < TD.COLS && r < TD.ROWS) grid[r * TD.COLS + c] = 1;
          if (c === c2 && r === r2) break;
          c += sc; r += sr;
        }
      }
    });
    (map.blocked || []).forEach(function (b) {
      if (grid[b[1] * TD.COLS + b[0]] === 0) grid[b[1] * TD.COLS + b[0]] = 2;
    });
    return grid;
  }

  function relicById(id) {
    for (let i = 0; i < TD.RELICS.length; i++) if (TD.RELICS[i].id === id) return TD.RELICS[i];
    return null;
  }

  function pickThreats(rng) {
    const ids = Object.keys(TD.THREATS);
    const a = ids.splice(Math.floor(rng() * ids.length), 1)[0];
    const b = ids.splice(Math.floor(rng() * ids.length), 1)[0];
    return [a, b];
  }

  function Game(opts) {
    opts = opts || {};
    this.map = TD.MAPS.filter(function (m) { return m.id === opts.mapId; })[0] || TD.MAPS[0];
    this.mapId = this.map.id;
    this.diffId = TD.DIFFS[opts.diff] ? opts.diff : 'normal';
    this.diff = TD.DIFFS[this.diffId];
    this.seed = opts.seed != null ? opts.seed : (Math.random() * 2147483647) | 0;
    this.rng = mulberry32(this.seed);
    this.silent = !!opts.silent;

    this.paths = this.map.paths.map(buildPath);
    this.grid = buildGrid(this.map);
    const last = this.map.paths[0][this.map.paths[0].length - 1];
    this.goal = { c: last[0], r: last[1], x: last[0] + 0.5, y: last[1] + 0.5 };
    this.threats = Array.isArray(opts.threats)
      ? opts.threats.filter(function (id) { return !!TD.THREATS[id]; })
      : pickThreats(this.rng);

    this.towers = [];
    this.beacons = [];
    this.enemies = [];
    this.shots = [];
    this.pools = [];
    this.meteors = [];
    this.events = [];

    this.gold = this.diff.gold;
    this.lives = this.diff.lives;
    this.maxLives = this.diff.lives;
    this.wave = 0;
    this.phase = 'build'; // build | wave | won | over
    this.endless = false;
    this.queue = [];
    this.waveT = 0;
    this.limitT = 0;    // 무한 모드: 다음 웨이브가 겹쳐 오기까지 남은 시간
    this.limitMax = 0;
    this.restT = 0;     // 무한 모드: 다음 웨이브가 저절로 시작하기까지 남은 시간
    this.relicFor = 0;  // 지금 고르는 유물이 어느 웨이브의 보상인지
    this.pathLen = 0;
    this.time = 0;
    this.spawnFlip = 0;
    this.nextId = 1;

    this.relics = [];
    this.mods = TD.baseMods();
    this.countDmg = 1;
    this.countSpd = 1;
    this.relicOffer = null;
    this.skills = { meteor: { cd: 0, max: 30 }, freeze: { cd: 0, max: 45 } };
    this.freezeFx = 0;
    this.stats = { kills: 0, leaks: 0, earned: 0, built: 0, dmg: {} };

    if (!opts.noOffer) this.offerRelics();
  }

  Game.pathAt = pathAt;

  Game.prototype.emit = function (type, data) {
    if (this.silent) return;
    data = data || {};
    data.type = type;
    this.events.push(data);
  };

  /* ---------------- 칸과 탑 ---------------- */
  Game.prototype.cell = function (c, r) {
    if (c < 0 || r < 0 || c >= TD.COLS || r >= TD.ROWS) return 3;
    return this.grid[r * TD.COLS + c];
  };

  Game.prototype.towerAt = function (c, r) {
    for (let i = 0; i < this.towers.length; i++) {
      if (this.towers[i].c === c && this.towers[i].r === r) return this.towers[i];
    }
    return null;
  };

  // 가시덫은 길 위에만, 나머지는 빈 땅에만
  Game.prototype.canBuild = function (c, r, type) {
    if (this.towerAt(c, r)) return false;
    const def = TD.TOWERS[type];
    const cell = this.cell(c, r);
    if (def && def.onPath) return cell === 1 && !(c === this.goal.c && r === this.goal.r);
    return cell === 0;
  };

  Game.prototype.buildCost = function (type) {
    return Math.round(TD.TOWERS[type].cost * this.mods.buildCost * (this.mods.cost[type] || 1));
  };

  Game.prototype.baseStats = function (t) {
    return t.spec >= 0 ? t.def.specs[t.spec] : t.def.tiers[t.level];
  };

  Game.prototype.specId = function (t) {
    return t.spec >= 0 ? t.def.specs[t.spec].id : null;
  };

  Game.prototype.upgradeCost = function (t) {
    if (t.spec >= 0 || t.level >= t.def.tiers.length - 1) return null;
    return Math.round(t.def.tiers[t.level + 1].cost * this.mods.upgCost * (this.mods.cost[t.type] || 1));
  };

  Game.prototype.specCost = function (t, i) {
    return Math.round(t.def.specs[i].cost * this.mods.upgCost * (this.mods.cost[t.type] || 1));
  };

  Game.prototype.canSpec = function (t) {
    return t.spec < 0 && t.level === t.def.tiers.length - 1;
  };

  Game.prototype.sellValue = function (t) {
    return Math.round(t.spent * this.mods.sell);
  };

  function makeTower(g, type, c, r) {
    return {
      id: g.nextId++, type: type, def: TD.TOWERS[type], c: c, r: r, x: c + 0.5, y: r + 0.5,
      level: 0, spec: -1, mode: 'first', cdT: 0, auraT: 0, spent: 0,
      aimX: c + 0.5, aimY: r - 1, fireAnim: 0, dmgDealt: 0, kills: 0, earned: 0,
      focusTarget: null, focusN: 0, focus: 0, zones: null, plus: 0, pity: 0,
      hp: 1, maxHp: 1, broken: false, brokenT: 0, hitT: 99, hurt: 0,
      buff: { dmg: 0, spd: 0, range: 0, gold: 0, guard: 0 }, eff: null,
    };
  }

  Game.prototype.build = function (type, c, r) {
    const def = TD.TOWERS[type];
    if (!def || !this.canBuild(c, r, type)) return null;
    const cost = this.buildCost(type);
    if (this.gold < cost) return null;
    this.gold -= cost;
    const t = makeTower(this, type, c, r);
    t.spent = cost;
    this.towers.push(t);
    this.stats.built++;
    this.recalc();
    this.emit('build', { x: t.x, y: t.y, tower: type });
    return t;
  };

  Game.prototype.upgrade = function (t) {
    const cost = this.upgradeCost(t);
    if (cost == null || this.gold < cost) return false;
    this.gold -= cost;
    t.spent += cost;
    t.level++;
    this.recalc();
    this.emit('upgrade', { x: t.x, y: t.y, tower: t.type });
    return true;
  };

  Game.prototype.specialize = function (t, i) {
    if (!this.canSpec(t) || !t.def.specs[i]) return false;
    const cost = this.specCost(t, i);
    if (this.gold < cost) return false;
    this.gold -= cost;
    t.spent += cost;
    t.spec = i;
    if (t.def.specs[i].mode) t.mode = t.def.specs[i].mode;
    t.focusN = 0; t.focusTarget = null; t.focus = 0;
    this.recalc();
    this.emit('spec', { x: t.x, y: t.y, tower: t.type, spec: t.def.specs[i].id });
    return true;
  };

  Game.prototype.sell = function (t) {
    const i = this.towers.indexOf(t);
    if (i < 0) return 0;
    const v = this.sellValue(t);
    this.towers.splice(i, 1);
    this.gold += v;
    this.recalc();
    this.emit('sell', { x: t.x, y: t.y, gold: v });
    return v;
  };

  /* ----- 탑이 공격받는다 ----- */
  // 가시덫은 바닥에 깔려 있어 맞지 않는다
  Game.prototype.canBeHit = function (t) {
    return !!t.def.hp && !t.broken;
  };

  Game.prototype.hurtTower = function (t, dmg, src) {
    if (!this.canBeHit(t) || dmg <= 0) return 0;
    dmg *= 1 - t.buff.guard;
    t.hp -= dmg;
    t.hitT = 0;
    t.hurt = 1;
    this.emit('towerHit', { x: t.x, y: t.y, dmg: dmg });
    if (this.mods.thorns > 0 && src && !src.dead) this.damage(src, dmg * this.mods.thorns, { kind: 'thorns', type: 'pure', pierce: true });
    if (t.hp <= 0) {
      t.hp = 0;
      t.broken = true;
      t.brokenT = 0;
      t.focusN = 0; t.focusTarget = null; t.focus = 0;
      this.stats.broken = (this.stats.broken || 0) + 1;
      const by = src ? src.type : 'bomber';
      if (!this.stats.brokenBy) this.stats.brokenBy = {};
      this.stats.brokenBy[by] = (this.stats.brokenBy[by] || 0) + 1;
      this.recalc();
      this.emit('towerBreak', { x: t.x, y: t.y, tower: t.type });
    }
    return dmg;
  };

  Game.prototype.repairCost = function (t) {
    return Math.round(Math.max(this.mods.repairCost > 0 ? 5 : 0, t.spent * TD.DURABILITY.repair * this.mods.repairCost));
  };

  // free: 웨이브 종료나 자동 복구처럼 골드 없이 고치는 경우
  Game.prototype.repair = function (t, free) {
    if (!t.broken) return false;
    if (!free) {
      const cost = this.repairCost(t);
      if (this.gold < cost) return false;
      this.gold -= cost;
    }
    t.broken = false;
    t.hp = t.maxHp;
    t.hitT = 99;
    t.cdT = 0;
    this.recalc();
    this.emit('repair', { x: t.x, y: t.y, free: !!free });
    return true;
  };

  // 범위 안의 탑 모두에게 피해
  Game.prototype.blastTowers = function (x, y, R, dmg, src) {
    const list = this.towers.slice();
    for (let i = 0; i < list.length; i++) {
      const t = list[i];
      if (Math.hypot(t.x - x, t.y - y) <= R) this.hurtTower(t, dmg, src);
    }
  };

  // 확률 강화: 지금 시도하면 드는 비용과 성공률
  Game.prototype.plusInfo = function (t) {
    const P = TD.PLUS, n = t.plus;
    if (n >= P.max) return null;
    return {
      cost: Math.max(1, Math.round(P.cost(t.def, n) * this.mods.plusCost)),
      chance: Math.min(1, P.chance[n] + this.mods.plusChance + t.pity),
      drop: n >= P.dropFrom && !this.mods.plusNoDrop,
      from: n, bonus: P.bonus[n], bonusNext: P.bonus[n + 1],
    };
  };

  // 결과: 'great'(두 단계) | 'success' | 'fail'(유지) | 'drop'(한 단계 하락) | null(불가)
  Game.prototype.enhance = function (t) {
    const info = this.plusInfo(t);
    if (!info || this.gold < info.cost || this.towers.indexOf(t) < 0) return null;
    this.gold -= info.cost;
    let result;
    if (this.rng() < info.chance) {
      t.plus++;
      t.pity = 0;
      result = 'success';
      if (this.mods.plusDouble > 0 && t.plus < TD.PLUS.max && this.rng() < this.mods.plusDouble) { t.plus++; result = 'great'; }
    } else {
      t.pity += TD.PLUS.pity;
      result = 'fail';
      if (info.drop) { t.plus--; result = 'drop'; }
    }
    this.stats.plusTries = (this.stats.plusTries || 0) + 1;
    this.recalc();
    this.emit('enhance', { x: t.x, y: t.y, result: result, plus: t.plus, tower: t.type });
    return result;
  };

  Game.prototype.recalc = function () {
    const towers = this.towers, m = this.mods;
    const n = towers.length;
    this.countDmg = m.eliteMax && n > 0 && n <= m.eliteMax ? 1 + m.eliteBonus : 1;
    this.countSpd = m.swarmMin && n >= m.swarmMin ? 1 + m.swarmSpeed : 1;
    this.beacons = [];
    for (let i = 0; i < n; i++) {
      const t = towers[i], b = t.buff;
      b.dmg = 0; b.spd = 0; b.range = 0; b.gold = 0; b.guard = 0;
      if (t.def.hp) {
        const D = TD.DURABILITY;
        const max = Math.round(t.def.hp * (t.spec >= 0 ? D.spec : D.tier[t.level]) * m.towerHp);
        if (max !== t.maxHp) {
          // 최대 내구도가 바뀌면 남은 비율을 유지한다 (새로 지은 탑은 가득)
          t.hp = t.broken ? 0 : Math.max(1, Math.round(max * (t.maxHp > 1 ? t.hp / t.maxHp : 1)));
          t.maxHp = max;
        }
      }
      if (t.type === 'beacon') { t.eff = this.computeEff(t); if (!t.broken) this.beacons.push(t); }
    }
    for (let i = 0; i < this.beacons.length; i++) {
      const bt = this.beacons[i], a = bt.eff.aura;
      for (let j = 0; j < n; j++) {
        const t = towers[j];
        if (t.type === 'beacon' || t.type === 'mine') continue;
        if (Math.hypot(t.x - bt.x, t.y - bt.y) > bt.eff.range + 0.01) continue;
        const b = t.buff;
        b.dmg = Math.max(b.dmg, a.dmg);
        b.spd = Math.max(b.spd, a.spd);
        b.range = Math.max(b.range, a.range);
        b.gold = Math.max(b.gold, a.gold);
        b.guard = Math.max(b.guard, a.guard);
      }
    }
    for (let i = 0; i < n; i++) {
      const t = towers[i];
      if (t.type === 'beacon') continue;
      t.eff = this.computeEff(t);
      t.zones = t.eff.kind === 'vortex' ? this.computeZones(t.x, t.y, t.eff.range) : null;
    }
  };

  Game.prototype.computeEff = function (t) {
    const s = this.baseStats(t), m = this.mods, b = t.buff, def = t.def;
    const kind = s.kind || def.kind;
    const plus = TD.PLUS.bonus[t.plus || 0] || 0;
    const e = { kind: kind, dtype: s.dtype || def.dtype || 'phys', range: s.range || 0, cd: s.cd || 0, dmg: s.dmg || 0, noAir: !!def.noAir };
    if (kind === 'buff') {
      const a = s.aura, k = m.beaconMul * (1 + plus * 0.5);
      e.range = s.range + m.beaconRange;
      e.aura = { dmg: (a.dmg || 0) * k, spd: (a.spd || 0) * k, range: (a.range || 0) * k, gold: (a.gold || 0) * k, guard: Math.min(0.6, (a.guard || 0) * k) };
      return e;
    }
    if (kind === 'mine') {
      e.income = Math.round(s.income * m.mineIncome * (1 + plus));
      e.bounty = s.bounty || 0;
      return e;
    }
    const dm = (m.dmg[t.type] || 1) * m.allDmg * (1 + b.dmg) * this.countDmg * (1 + plus);
    e.dmg *= dm;
    e.cd = (e.cd * (m.cdMul[t.type] || 1)) / (m.speed * (1 + b.spd) * this.countSpd);
    if (kind !== 'trap') e.range *= m.range * (1 + b.range);
    e.pierce = !!s.pierce;
    e.crit = s.crit || null;
    e.minRange = s.minRange || 0;
    const focus = s.focus !== undefined ? s.focus : def.focus;
    if (focus) e.focus = { per: focus.per * m.focusRate, max: focus.max + m.focusMax };
    if (def.crowd) e.crowd = { per: def.crowd.per * m.crowdMul, max: def.crowd.max * m.crowdMul };
    if (s.splash) e.splash = s.splash * (t.type === 'cannon' ? m.splash : 1);
    if (s.slow) e.slow = { pct: Math.min(0.8, s.slow.pct + m.slowAdd), dur: s.slow.dur * m.slowDur };
    if (s.chill) e.chill = { need: Math.max(2, s.chill.need - m.chillNeed), dur: s.chill.dur, rate: s.chill.rate || 0 };
    if (s.stun) e.stun = s.stun;
    if (s.chain) e.chain = { count: s.chain.count + m.chainAdd, falloff: s.chain.falloff };
    const st = s.static || def.static;
    if (st) e.static = { need: st.need, pct: st.pct * m.staticMul, r: st.r };
    if (s.poison) {
      e.poison = { dps: s.poison.dps * dm, dur: s.poison.dur * m.poisonDur, max: s.poison.max + m.poisonMax,
        spread: s.poison.spread || 0, vuln: s.poison.vuln || 0 };
    }
    if (s.pool) e.pool = { dps: s.pool.dps * dm, dur: s.pool.dur, r: s.pool.r * m.splash };
    if (s.dps) e.dps = s.dps * dm;
    if (s.burn) e.burn = { dps: s.burn.dps * dm, dur: s.burn.dur };
    if (s.vuln) e.vuln = s.vuln;
    if (s.push) e.push = s.push * (1 + plus * 0.3);
    if (s.pull) { e.pull = s.pull; e.pullMax = s.pullMax * (1 + plus * 0.3); e.root = s.root; }
    if (s.ground) e.ground = s.ground;
    return e;
  };

  // 회오리용: 사거리 안에 들어오는 길의 구간들 [시작 거리, 끝 거리]
  Game.prototype.computeZones = function (x, y, R) {
    const pt = { x: 0, y: 0, dx: 0, dy: 0 };
    return this.paths.map(function (p) {
      const out = [];
      let start = -1;
      for (let d = 0; d <= p.total + 0.05; d += 0.1) {
        pathAt(p, Math.min(d, p.total), pt);
        const inside = Math.hypot(pt.x - x, pt.y - y) <= R;
        if (inside && start < 0) start = d;
        if (!inside && start >= 0) { out.push([start, d]); start = -1; }
      }
      if (start >= 0) out.push([start, p.total]);
      return out;
    });
  };

  /* ---------------- 전술과 유물 ---------------- */
  Game.prototype.offerRelics = function () {
    const owned = this.relics;
    const wantDoctrine = this.wave === 0 && owned.length === 0;
    const pool = TD.RELICS.filter(function (r) { return !!r.doctrine === wantDoctrine && owned.indexOf(r.id) < 0; });
    const offer = [];
    while (offer.length < 3 && pool.length) {
      offer.push(pool.splice(Math.floor(this.rng() * pool.length), 1)[0].id);
    }
    this.relicOffer = offer.length ? offer : null;
  };

  Game.prototype.applyRelics = function () {
    const m = TD.baseMods();
    for (let i = 0; i < this.relics.length; i++) {
      const r = relicById(this.relics[i]);
      if (r) r.apply(m);
    }
    this.mods = m;
    this.skills.meteor.max = 30 * m.meteorCd;
    this.skills.freeze.max = 45 * m.freezeCd;
    this.recalc();
  };

  Game.prototype.chooseRelic = function (id) {
    if (!this.relicOffer || this.relicOffer.indexOf(id) < 0) return false;
    const r = relicById(id);
    this.relics.push(id);
    this.relicOffer = null;
    this.applyRelics();
    if (r.pick) r.pick(this);
    this.emit('relic', { id: id });
    return true;
  };

  /* ---------------- 웨이브 ---------------- */
  Game.prototype.waveDef = function (w) {
    return TD.waveDef(w, this.threats);
  };

  // 웨이브 w의 적들을 지금 시각(offset)부터 등장 대기열에 넣는다
  Game.prototype.enqueue = function (def, w, offset) {
    const q = this.queue;
    for (let i = 0; i < def.groups.length; i++) {
      const g = def.groups[i];
      for (let n = 0; n < g.count; n++) q.push({ t: offset + g.at + n * g.gap, type: g.type, final: g.final, w: w });
    }
    q.sort(function (a, b) { return a.t - b.t; });
  };

  Game.prototype.setLimit = function (def) {
    if (!this.pathLen) this.pathLen = Math.max.apply(null, this.paths.map(function (p) { return p.total; }));
    this.limitMax = this.endless ? TD.waveLimit(def, this.pathLen) : 0;
    this.limitT = this.limitMax;
  };

  Game.prototype.startWave = function () {
    if (this.phase !== 'build' || this.relicOffer) return false;
    this.wave++;
    const def = this.waveDef(this.wave);
    this.queue = [];
    this.waveT = 0;
    this.enqueue(def, this.wave, 0);
    this.setLimit(def);
    this.phase = 'wave';
    this.emit('waveStart', { wave: this.wave, boss: def.boss, final: def.final });
    return true;
  };

  // 무한 모드: 제한시간이 지나면 남은 적 위로 다음 웨이브가 겹쳐 온다.
  // 지난 웨이브의 골드는 그대로 받지만, 전장이 비지 않았으니 고장 난 탑은 저절로 복구되지 않는다.
  Game.prototype.rushWave = function () {
    if (this.phase !== 'wave' || !this.endless) return false;
    const prev = this.wave;
    const pay = this.payWave();
    this.wave++;
    const def = this.waveDef(this.wave);
    this.enqueue(def, this.wave, this.waveT);
    this.setLimit(def);
    this.stats.rushed = (this.stats.rushed || 0) + 1;
    this.emit('waveRush', { wave: this.wave, prev: prev, gold: pay.bonus + pay.interest + pay.mined, boss: def.boss, final: def.final });
    if (prev % 5 === 0) { this.relicFor = prev; this.offerRelics(); }
    return true;
  };

  Game.prototype.continueEndless = function () {
    if (this.phase !== 'won') return;
    this.endless = true;
    this.phase = 'build';
    this.restT = TD.ENDLESS.restLong;
    this.relicFor = this.wave;
    this.offerRelics();
  };

  // wave: 겹쳐 온 웨이브가 있을 때, 이 적이 속한 웨이브 (없으면 지금 웨이브)
  Game.prototype.spawn = function (type, pathIdx, dist, final, wave) {
    const def = TD.ENEMIES[type];
    const path = this.paths[pathIdx];
    const w = wave || this.wave;
    const late = w > TD.MAX_WAVE, lw = TD.lateWave(w);
    let hp = TD.hpBase(w) * this.diff.hp * this.map.hp * def.hp;
    if (final) hp *= late ? TD.ENDLESS.finalHp : 2.2;
    const shield = def.shield ? Math.round(def.shield.base + def.shield.per * lw) : 0;
    const en = {
      id: this.nextId++, type: type, def: def, hp: hp, maxHp: hp,
      armor: def.armor ? Math.round(def.armor * (2 + 0.8 * lw)) : 0,
      shield: shield, maxShield: shield,
      physImmune: !!def.physImmune, magicResist: def.magicResist || 0, lit: false,
      baseSpeed: def.speed, curSpeed: def.speed, radius: def.radius * (final ? 1.25 : 1),
      // 본편의 마지막 보스는 놓치면 끝. 무한 모드에서 돌아오는 붉은 왕은 생명을 크게 깎는다.
      gold: def.gold * (final ? 3 : 1), lives: final ? (late ? TD.ENDLESS.finalLives : 99) : (def.lives || 1),
      flying: !!def.flying, air: !!def.flying, groundT: 0, boss: !!def.boss, final: !!final,
      pathIdx: pathIdx, path: path, pathTotal: path.total, dist: dist,
      x: 0, y: 0, dx: 1, dy: 0,
      slowT: 0, slowPct: 0, stunT: 0, frozen: false, vulnT: 0, vuln: 0, shredT: 0,
      chill: 0, chillImmuneT: 0, staticN: 0, pushImmuneT: 0, pushN: 0, healCdT: 0, atkT: 0, stompT: 3,
      poison: null, burn: null, abilT: 0, healT: this.rng() * 1.4, animT: this.rng() * 6, flash: 0,
      enraged: false, dead: false, leaked: false,
    };
    pathAt(path, dist, en);
    this.enemies.push(en);
    return en;
  };

  /* ---------------- 피해와 상태 ----------------
     o.type: 'phys' | 'magic' | 'pure'(유성 등, 모든 방어 무시)
     o.dot: 지속 피해 — 방어력과 보호막을 통과하고 치명타가 없다
     o.quiet: 맞는 연출을 생략 (가시덫처럼 촘촘한 타격) */
  Game.prototype.damage = function (en, amount, o) {
    if (en.dead) return 0;
    o = o || {};
    const m = this.mods, type = o.type || 'phys';
    let k = 1;
    if (type === 'phys' && en.physImmune && !en.lit) k = m.prism ? 0.5 : 0;
    else if (type === 'magic' && en.magicResist) k = 1 - en.magicResist * (m.prism ? 0.5 : 1);
    if (k <= 0) return 0;
    if (!o.dot && en.shield > 0 && type !== 'pure') {
      en.shield--;
      en.flash = 1;
      this.emit('shieldHit', { x: en.x, y: en.y, left: en.shield, r: en.radius });
      return 0;
    }
    let dmg = amount * k;
    let crit = false;
    if (!o.dot) {
      if (o.crit && this.rng() < o.crit.chance) { dmg *= o.crit.mult; crit = true; }
      else if (m.crit > 0 && this.rng() < m.crit) { dmg *= 2; crit = true; }
      if (en.armor > 0 && !o.pierce && en.shredT <= 0 && type !== 'pure') dmg = Math.max(dmg * 0.2, dmg - en.armor);
      if (o.kind === 'tesla' && en.slowPct > 0) dmg *= 1.4;
      if (!o.quiet) en.flash = 1;
    }
    if (en.frozen && (type === 'phys' || m.frozenAll)) dmg *= 1.5;
    if (en.vulnT > 0) dmg *= 1 + en.vuln;
    if (en.boss) dmg *= m.bossDmg;
    if (dmg > en.hp) dmg = en.hp;
    en.hp -= dmg;
    if (o.src) {
      o.src.dmgDealt += dmg;
      this.stats.dmg[o.src.type] = (this.stats.dmg[o.src.type] || 0) + dmg;
    }
    if (m.exec > 0 && !en.boss && en.hp > 0 && en.hp < en.maxHp * m.exec) en.hp = 0;
    if (!o.dot && !o.quiet && !this.silent) {
      this.emit('hit', { x: en.x, y: en.y, dmg: dmg, crit: crit, kind: o.kind, resist: k < 1, big: crit || dmg >= en.maxHp * 0.3 });
    }
    if (en.hp <= 0.0001) this.kill(en, o.src);
    return dmg;
  };

  Game.prototype.slow = function (en, pct, dur) {
    if (en.boss) pct *= 0.5;
    if (pct >= en.slowPct) { en.slowPct = pct; en.slowT = Math.max(en.slowT, dur); }
    else if (en.slowT < dur * 0.5) { en.slowT = dur * 0.5; }
  };

  Game.prototype.stun = function (en, dur, frozen) {
    if (en.boss) { this.slow(en, 0.6, dur); return; }
    en.stunT = Math.max(en.stunT, dur);
    if (frozen) en.frozen = true;
  };

  // 한기가 need만큼 쌓이면 얼리고, 그 뒤 3초는 다시 얼지 않는다
  Game.prototype.chillAdd = function (en, amt, c) {
    if (en.dead || en.boss || en.chillImmuneT > 0) return;
    en.chill += amt;
    if (en.chill < c.need) return;
    en.chill = 0;
    en.chillImmuneT = c.dur + 3;
    this.stun(en, c.dur, true);
    this.emit('freeze', { x: en.x, y: en.y, r: en.radius });
  };

  Game.prototype.applyPoison = function (en, p, src, stacks) {
    const cur = en.poison;
    if (!cur) {
      en.poison = { stacks: Math.min(p.max, stacks || 1), dps: p.dps, t: p.dur, max: p.max, src: src, spread: p.spread, vuln: p.vuln, dur: p.dur };
    } else {
      cur.max = Math.max(cur.max, p.max);
      cur.stacks = Math.min(cur.max, cur.stacks + (stacks || 1));
      cur.dps = Math.max(cur.dps, p.dps);
      cur.t = Math.max(cur.t, p.dur);
      cur.dur = Math.max(cur.dur, p.dur);
      cur.spread = Math.max(cur.spread, p.spread);
      cur.vuln = Math.max(cur.vuln, p.vuln);
      cur.src = src;
    }
    if (p.vuln > 0) {
      en.vuln = Math.max(en.vuln, p.vuln);
      en.vulnT = Math.max(en.vulnT, p.dur);
      en.shredT = Math.max(en.shredT, p.dur);
    }
  };

  Game.prototype.setBurn = function (en, dps, dur, src) {
    const b = en.burn;
    if (!b) en.burn = { dps: dps, t: dur, src: src };
    else { b.dps = Math.max(b.dps, dps); b.t = Math.max(b.t, dur); b.src = src; }
  };

  // 길을 따라 뒤로 밀어낸다. 한 번 밀린 적은 한동안 다시 밀리지 않고,
  // 같은 적은 밀릴 때마다 덜 밀린다 (둔화와 겹쳐도 영영 붙잡아 둘 수는 없게).
  Game.prototype.push = function (en, amount, src) {
    if (en.dead || en.pushImmuneT > 0 || amount <= 0) return 0;
    if (en.boss) amount *= 0.3;
    if (en.pushN >= TD.PUSH.free) amount *= Math.pow(TD.PUSH.decay, en.pushN - TD.PUSH.free + 1);
    en.pushImmuneT = en.boss ? 6 : 4;
    const nd = Math.max(Math.min(en.dist, 0.3), en.dist - amount);
    const moved = en.dist - nd;
    if (moved <= 0) return 0;
    if (moved > 0.05) en.pushN++;   // 회오리의 살짝 당기기 같은 미세한 밀림은 세지 않는다
    en.dist = nd;
    pathAt(en.path, nd, en);
    const m = this.mods;
    if (m.pushDmg > 0 && moved > 0.05) {
      this.damage(en, en.maxHp * m.pushDmg * (en.boss ? 0.2 : 1), { src: src, dot: true, kind: 'gust', type: 'pure' });
    }
    return moved;
  };

  Game.prototype.splashHit = function (x, y, R, dmg, o, skip) {
    const list = this.enemies;
    for (let i = 0; i < list.length; i++) {
      const en = list[i];
      if (en.dead || en === skip) continue;
      if (Math.hypot(en.x - x, en.y - y) <= R + en.radius * 0.5) this.damage(en, dmg, o);
    }
  };

  Game.prototype.kill = function (en, src) {
    if (en.dead) return;
    en.dead = true;
    en.hp = 0;
    const m = this.mods;
    let g = en.gold * m.gold;
    if (src && src.buff && src.buff.gold) g *= 1 + src.buff.gold;
    let bounty = 0, post = null;
    for (let i = 0; i < this.towers.length; i++) {
      const t = this.towers[i];
      if (t.type !== 'mine' || !t.eff.bounty || t.eff.bounty <= bounty) continue;
      if (Math.hypot(en.x - t.x, en.y - t.y) <= t.eff.range) { bounty = t.eff.bounty; post = t; }
    }
    const before = g;
    g = Math.max(1, Math.round(g * (1 + bounty)));
    if (post) post.earned += g - Math.round(before);
    this.gold += g;
    this.stats.earned += g;
    this.stats.kills++;
    if (src) src.kills++;
    this.emit('kill', { x: en.x, y: en.y, gold: g, enemy: en.type, boss: en.boss, final: en.final, r: en.radius, flying: en.air });

    if (en.def.split) {
      for (let i = 0; i < en.def.split.count; i++) {
        this.spawn(en.def.split.type, en.pathIdx, Math.max(0, en.dist + 0.15 - 0.3 * i), false);
      }
    }
    const bomb = en.def.bomb;
    if (bomb && !en.frozen) {
      this.emit('explode', { x: en.x, y: en.y, r: bomb.radius, kind: 'bomber' });
      this.blastTowers(en.x, en.y, bomb.radius, bomb.dmg + bomb.per * TD.lateWave(this.wave), null);
      this.splashHit(en.x, en.y, bomb.radius, en.maxHp * bomb.enemyPct, { kind: 'bomb', type: 'pure', pierce: true }, en);
    } else if (bomb) {
      this.emit('dud', { x: en.x, y: en.y });
    }
    const p = en.poison;
    if (p && p.spread > 0) {
      const list = this.enemies;
      for (let i = 0; i < list.length; i++) {
        const o = list[i];
        if (o.dead || o === en) continue;
        if (Math.hypot(o.x - en.x, o.y - en.y) <= p.spread) this.applyPoison(o, p, p.src, p.stacks);
      }
      this.emit('plague', { x: en.x, y: en.y, r: p.spread });
    }
    if (m.shatter && en.frozen) {
      const R = 1.1, list = this.enemies, c = { need: 4, dur: 1.0 };
      this.emit('shatter', { x: en.x, y: en.y, r: R });
      for (let i = 0; i < list.length; i++) {
        const o = list[i];
        if (o.dead || o === en || Math.hypot(o.x - en.x, o.y - en.y) > R) continue;
        this.chillAdd(o, 1, c);
        this.damage(o, en.maxHp * 0.25, { kind: 'frost', type: 'magic', src: src });
      }
    }
    if (m.corpse > 0 && en.type !== 'mini' && this.rng() < m.corpse) {
      this.emit('explode', { x: en.x, y: en.y, r: 1.2, kind: 'corpse' });
      this.splashHit(en.x, en.y, 1.2, en.maxHp * 0.3, { pierce: true, kind: 'corpse', type: 'pure' }, en);
    }
  };

  Game.prototype.leak = function (en) {
    en.dead = true;
    en.leaked = true;
    this.lives -= en.lives;
    this.stats.leaks++;
    this.emit('leak', { x: en.x, y: en.y, lives: en.lives, boss: en.boss });
    if (this.lives <= 0) {
      this.lives = 0;
      if (this.phase !== 'over') { this.phase = 'over'; this.emit('defeat', {}); }
    }
  };

  /* ---------------- 탑의 공격 ---------------- */
  Game.prototype.canHit = function (e, en) {
    if (en.dead || en.dist < 0.3) return false;
    if (e.noAir && en.air) return false;
    if (e.dtype === 'phys' && en.physImmune && !en.lit && !this.mods.prism) return false;
    return true;
  };

  Game.prototype.findTarget = function (t) {
    const e = t.eff, R = e.range, mode = t.mode, minR2 = e.minRange * e.minRange;
    const list = this.enemies;
    // 집중 사격: 겨누던 적이 사거리에 있으면 계속 쏜다
    const keep = e.focus ? t.focusTarget : null;
    if (keep && this.canHit(e, keep)) {
      const rr = R + keep.radius * 0.5;
      const d2 = (keep.x - t.x) * (keep.x - t.x) + (keep.y - t.y) * (keep.y - t.y);
      if (d2 <= rr * rr) return keep;
    }
    const wantFresh = !!e.poison, wantUnslowed = e.kind === 'frost';
    let best = null, bestPri = Infinity, bestScore = -Infinity, ghost = null;
    for (let i = 0; i < list.length; i++) {
      const en = list[i];
      if (en.dead || en.dist < 0.3) continue;
      const dx = en.x - t.x, dy = en.y - t.y;
      const d2 = dx * dx + dy * dy;
      const rr = R + en.radius * 0.5;
      if (d2 > rr * rr || d2 < minR2) continue;
      if (!this.canHit(e, en)) { if (en.physImmune) ghost = en; continue; }
      let pri = mode === 'support' ? (en.def.heal || en.def.spit || en.def.bomb ? 0 : 10) : 0;
      if (wantFresh) pri += en.poison ? en.poison.stacks : 0;
      else if (wantUnslowed) pri += en.slowT > 0.35 || en.stunT > 0 ? 1 : 0;
      let score;
      if (mode === 'last') score = en.pathTotal - en.dist;
      else if (mode === 'strong') score = en.hp + (en.dist - en.pathTotal) * 0.001;
      else if (mode === 'weak') score = -en.hp + (en.dist - en.pathTotal) * 0.001;
      else score = en.dist - en.pathTotal;
      if (pri < bestPri || (pri === bestPri && score > bestScore)) { best = en; bestPri = pri; bestScore = score; }
    }
    if (!best && ghost) this.emit('immune', { x: ghost.x, y: ghost.y });
    return best;
  };

  Game.prototype.fire = function (t, target) {
    const e = t.eff;
    t.aimX = target.x; t.aimY = target.y; t.fireAnim = 1;
    const spec = this.specId(t);
    switch (e.kind) {
      case 'bolt': {
        let mult = 1;
        if (e.focus) {
          if (t.focusTarget === target) t.focusN++;
          else { t.focusTarget = target; t.focusN = 0; }
          const bonus = Math.min(e.focus.max, t.focusN * e.focus.per);
          mult = 1 + bonus;
          t.focus = bonus / e.focus.max;
        }
        this.shots.push({ kind: 'bolt', x: t.x, y: t.y, tx: target.x, ty: target.y, dx: 0, dy: 0, target: target, speed: 15, src: t, eff: e, spec: spec, mult: mult, hot: t.focus });
        break;
      }
      case 'frost':
        this.shots.push({ kind: 'frost', x: t.x, y: t.y, tx: target.x, ty: target.y, dx: 0, dy: 0, target: target, speed: 10, src: t, eff: e, spec: spec });
        break;
      case 'glob':
        this.shots.push({ kind: 'glob', x: t.x, y: t.y, tx: target.x, ty: target.y, dx: 0, dy: 0, target: target, speed: 9, src: t, eff: e, spec: spec });
        break;
      case 'shell':
      case 'mortar': {
        const d = Math.hypot(target.x - t.x, target.y - t.y);
        const mortar = e.kind === 'mortar';
        const dur = mortar ? 0.85 : Math.min(0.7, Math.max(0.22, d / 8));
        const lead = { x: 0, y: 0, dx: 0, dy: 0 };
        pathAt(target.path, Math.min(target.pathTotal, target.dist + target.curSpeed * dur), lead);
        this.shots.push({ kind: e.kind, arc: mortar ? 1.6 : 0.5, x: t.x, y: t.y, sx: t.x, sy: t.y, tx: lead.x, ty: lead.y, h: 0, t: 0, dur: dur, src: t, eff: e, spec: spec });
        t.aimX = lead.x; t.aimY = lead.y;
        break;
      }
      case 'beam': {
        const x = target.x, y = target.y;
        const before = target.hp;
        this.damage(target, e.dmg, { src: t, kind: 'arrow', type: e.dtype, pierce: e.pierce, crit: e.crit });
        this.emit('beam', { x1: t.x, y1: t.y, x2: x, y2: y, big: before - target.hp > e.dmg * 1.5 });
        break;
      }
      case 'chain':
        this.fireChain(t, target);
        break;
      case 'gust':
        this.fireGust(t);
        break;
      case 'vortex':
        this.fireVortex(t);
        break;
    }
    this.emit('shot', { kind: e.kind, tower: t.type, spec: spec, x: t.x, y: t.y });
  };

  Game.prototype.fireChain = function (t, target) {
    const e = t.eff, m = this.mods;
    const pts = [{ x: t.x, y: t.y }, { x: target.x, y: target.y }];
    const hit = [target];
    let dmg = e.dmg;
    let cx = target.x, cy = target.y;
    const list = this.enemies;
    for (let n = 1; n < e.chain.count; n++) {
      let best = null, bd = 2.1 * 2.1;
      for (let i = 0; i < list.length; i++) {
        const en = list[i];
        if (en.dead || en.dist < 0.3 || hit.indexOf(en) >= 0) continue;
        const d2 = (en.x - cx) * (en.x - cx) + (en.y - cy) * (en.y - cy);
        if (d2 < bd) { bd = d2; best = en; }
      }
      if (!best) break;
      hit.push(best);
      cx = best.x; cy = best.y;
      pts.push({ x: cx, y: cy });
    }
    for (let i = 0; i < hit.length; i++) {
      const en = hit[i];
      if (en.dead) continue;
      const x = en.x, y = en.y;
      if (m.conduct && en.poison) {
        const p = en.poison;
        for (let j = 0; j < list.length; j++) {
          const o = list[j];
          if (o.dead || o === en || Math.hypot(o.x - x, o.y - y) > 1.2) continue;
          this.applyPoison(o, p, p.src, 1);
        }
      }
      this.damage(en, dmg, { src: t, kind: 'tesla', type: e.dtype });
      if (i === 0 && e.stun && !en.dead) this.stun(en, e.stun, false);
      if (e.static) {
        en.staticN++;
        if (en.staticN >= e.static.need) {
          en.staticN = 0;
          this.emit('discharge', { x: x, y: y, r: e.static.r });
          this.splashHit(x, y, e.static.r, e.dmg * e.static.pct, { src: t, kind: 'static', type: e.dtype }, null);
        }
      }
      dmg *= e.chain.falloff;
    }
    this.emit('chain', { pts: pts, spec: this.specId(t) });
  };

  Game.prototype.fireGust = function (t) {
    const e = t.eff, list = this.enemies;
    for (let i = 0; i < list.length; i++) {
      const en = list[i];
      if (en.dead || en.dist < 0.3) continue;
      if (Math.hypot(en.x - t.x, en.y - t.y) > e.range + en.radius * 0.5) continue;
      const moved = this.push(en, e.push * (en.flying ? 1.5 : 1), t);
      if (en.dead) continue;
      if (moved > 0 && en.flying) en.groundT = Math.max(en.groundT, e.ground || 0);
      if (e.dmg) this.damage(en, e.dmg, { src: t, kind: 'gust', type: e.dtype });
    }
    this.emit('gust', { x: t.x, y: t.y, r: e.range, spec: this.specId(t) });
  };

  Game.prototype.fireVortex = function (t) {
    const e = t.eff, list = this.enemies;
    for (let i = 0; i < list.length; i++) {
      const en = list[i];
      if (en.dead || en.dist < 0.3) continue;
      if (Math.hypot(en.x - t.x, en.y - t.y) > e.range + en.radius * 0.5) continue;
      const zones = t.zones ? t.zones[en.pathIdx] : null;
      let entry = en.dist;
      if (zones) {
        for (let z = 0; z < zones.length; z++) {
          if (en.dist >= zones[z][0] - 0.3 && en.dist <= zones[z][1] + 0.3) { entry = zones[z][0]; break; }
        }
      }
      if (en.pushImmuneT > 0) continue;
      this.push(en, Math.max(0.01, Math.min(e.pullMax, (en.dist - entry) * e.pull)), t);
      if (en.dead) continue;
      this.stun(en, e.root, false);
      if (en.flying) en.groundT = Math.max(en.groundT, e.ground || 0);
    }
    this.emit('vortex', { x: t.x, y: t.y, r: e.range });
  };

  Game.prototype.impact = function (s) {
    const e = s.eff, tg = s.target, m = this.mods;
    if (s.kind === 'bolt') {
      if (tg && !tg.dead) {
        this.damage(tg, e.dmg * (s.mult || 1), { src: s.src, kind: 'arrow', type: e.dtype, pierce: e.pierce, crit: e.crit });
        if (m.ember > 0 && !tg.dead && this.rng() < m.ember) this.setBurn(tg, e.dmg * 0.6, 3, s.src);
      }
      return;
    }
    if (s.kind === 'glob') {
      let en = tg && !tg.dead ? tg : null;
      if (!en) {
        let bd = 0.9 * 0.9;
        for (let i = 0; i < this.enemies.length; i++) {
          const o = this.enemies[i];
          if (o.dead) continue;
          const d2 = (o.x - s.tx) * (o.x - s.tx) + (o.y - s.ty) * (o.y - s.ty);
          if (d2 < bd) { bd = d2; en = o; }
        }
      }
      if (en) {
        this.applyPoison(en, e.poison, s.src, 1);
        this.damage(en, e.dmg, { src: s.src, kind: 'poison', type: e.dtype });
      }
      this.emit('splat', { x: s.tx, y: s.ty, spec: s.spec });
      return;
    }
    if (s.kind === 'frost') {
      const R = e.splash || 0.5;
      const list = this.enemies;
      for (let i = 0; i < list.length; i++) {
        const en = list[i];
        if (en.dead) continue;
        if (Math.hypot(en.x - s.tx, en.y - s.ty) > R + en.radius * 0.5) continue;
        this.slow(en, e.slow.pct, e.slow.dur);
        if (e.chill) this.chillAdd(en, 1, e.chill);
        this.damage(en, e.dmg, { src: s.src, kind: 'frost', type: e.dtype });
      }
      this.emit('frost', { x: s.tx, y: s.ty, r: R });
    }
  };

  Game.prototype.explode = function (s) {
    const e = s.eff, R = e.splash;
    const list = this.enemies;
    const victims = [];
    for (let i = 0; i < list.length; i++) {
      const en = list[i];
      if (en.dead || en.air) continue;
      if (en.physImmune && !en.lit && !this.mods.prism) continue;
      if (Math.hypot(en.x - s.tx, en.y - s.ty) > R + en.radius * 0.5) continue;
      victims.push(en);
    }
    let mult = 1;
    if (e.crowd && victims.length > 1) mult += Math.min(e.crowd.max, e.crowd.per * (victims.length - 1));
    for (let i = 0; i < victims.length; i++) {
      const en = victims[i];
      if (en.dead) continue;
      if (e.stun) this.stun(en, e.stun, false);
      this.damage(en, e.dmg * mult, { src: s.src, kind: 'cannon', type: e.dtype });
    }
    if (e.pool) this.pools.push({ x: s.tx, y: s.ty, r: e.pool.r, dps: e.pool.dps, t: e.pool.dur, max: e.pool.dur, tick: 0, src: s.src });
    this.emit('explode', { x: s.tx, y: s.ty, r: R, kind: s.spec || 'cannon', crowd: e.crowd ? (mult - 1) / e.crowd.max : 0 });
  };

  /* ---------------- 스킬 ---------------- */
  Game.prototype.meteorDamage = function () {
    return TD.hpBase(Math.max(1, this.wave)) * 2.4 * this.mods.meteorDmg * this.diff.hp * this.map.hp;
  };

  Game.prototype.castMeteor = function (x, y) {
    const sk = this.skills.meteor;
    if (sk.cd > 0 || this.phase === 'over') return false;
    sk.cd = sk.max;
    this.meteors.push({ x: x, y: y, t: 0.7, max: 0.7 });
    this.emit('meteorCast', { x: x, y: y });
    return true;
  };

  Game.prototype.castFreeze = function () {
    const sk = this.skills.freeze;
    if (sk.cd > 0 || this.phase === 'over') return false;
    sk.cd = sk.max;
    const dur = 2.5 + this.mods.freezeDur;
    for (let i = 0; i < this.enemies.length; i++) {
      const en = this.enemies[i];
      if (!en.dead) this.stun(en, dur, true);
    }
    this.freezeFx = dur;
    this.emit('freezeCast', { dur: dur });
    return true;
  };

  /* ---------------- 한 틱 ---------------- */
  Game.prototype.update = function (dt) {
    if (this.phase === 'over') return;
    this.time += dt;
    if (this.freezeFx > 0) this.freezeFx -= dt;

    if (this.phase === 'wave') {
      this.waveT += dt;
      const q = this.queue;
      while (q.length && q[0].t <= this.waveT) {
        const s = q.shift();
        const pi = this.paths.length > 1 ? (this.spawnFlip++ % this.paths.length) : 0;
        this.spawn(s.type, pi, 0, s.final, s.w);
      }
      const sk = this.skills;
      if (sk.meteor.cd > 0) sk.meteor.cd = Math.max(0, sk.meteor.cd - dt);
      if (sk.freeze.cd > 0) sk.freeze.cd = Math.max(0, sk.freeze.cd - dt);
      if (this.endless) {
        this.limitT -= dt;
        if (this.limitT <= 0) this.rushWave();
      }
    } else if (this.endless && this.phase === 'build' && !this.relicOffer) {
      this.restT -= dt;
      if (this.restT <= 0) this.startWave();
    }

    this.updateEnemies(dt);
    if (this.phase === 'over') return;
    this.updateTowers(dt);
    this.updateShots(dt);
    this.updatePools(dt);
    this.updateMeteors(dt);

    // 죽은 적 정리
    const list = this.enemies;
    let n = 0;
    for (let i = 0; i < list.length; i++) if (!list[i].dead) list[n++] = list[i];
    list.length = n;

    if (this.phase === 'over') return;
    if (this.phase === 'wave' && this.queue.length === 0 && n === 0) this.endWave();
  };

  // 지금 웨이브의 보상: 웨이브 보너스, 이자, 광산
  Game.prototype.payWave = function () {
    const m = this.mods;
    const bonus = 25 + 5 * this.wave + m.waveBonus;
    const interest = m.interest > 0 ? Math.min(60, Math.floor(this.gold * m.interest)) : 0;
    let mined = 0;
    for (let i = 0; i < this.towers.length; i++) {
      const t = this.towers[i];
      if (t.type !== 'mine') continue;
      mined += t.eff.income;
      t.earned += t.eff.income;
      t.fireAnim = 1;
      this.emit('income', { x: t.x, y: t.y, gold: t.eff.income });
    }
    this.gold += bonus + interest + mined;
    this.stats.earned += bonus + interest + mined;
    return { bonus: bonus, interest: interest, mined: mined };
  };

  Game.prototype.endWave = function () {
    let fixed = false;
    for (let i = 0; i < this.towers.length; i++) {
      const t = this.towers[i];
      if (t.broken) { t.broken = false; fixed = true; this.emit('repair', { x: t.x, y: t.y, free: true }); }
      t.hp = t.maxHp;
      t.hitT = 99;
    }
    if (fixed) this.recalc();
    const pay = this.payWave();
    this.phase = 'build';
    this.restT = TD.ENDLESS.rest;
    this.emit('waveClear', { wave: this.wave, bonus: pay.bonus, interest: pay.interest, mined: pay.mined });
    if (this.wave === TD.MAX_WAVE && !this.endless) {
      this.phase = 'won';
      this.emit('victory', {});
    } else if (this.wave % 5 === 0) {
      this.relicFor = this.wave;
      this.offerRelics();
    }
  };

  Game.prototype.updateEnemies = function (dt) {
    const list = this.enemies, beacons = this.beacons;
    for (let i = 0; i < list.length; i++) {
      const en = list[i];
      if (en.dead) continue;
      en.animT += dt;
      if (en.flash > 0) en.flash = Math.max(0, en.flash - dt * 7);
      if (en.slowT > 0) { en.slowT -= dt; if (en.slowT <= 0) en.slowPct = 0; }
      if (en.vulnT > 0) { en.vulnT -= dt; if (en.vulnT <= 0) en.vuln = 0; }
      if (en.shredT > 0) en.shredT -= dt;
      if (en.chillImmuneT > 0) en.chillImmuneT -= dt;
      if (en.healCdT > 0) en.healCdT -= dt;
      if (en.pushImmuneT > 0) en.pushImmuneT -= dt;
      if (en.groundT > 0) en.groundT -= dt;
      en.air = en.flying && en.groundT <= 0;

      const p = en.poison;
      if (p) {
        p.t -= dt;
        this.damage(en, p.stacks * p.dps * dt, { src: p.src, dot: true, kind: 'poison', type: 'magic' });
        if (en.dead) continue;
        if (p.t <= 0) en.poison = null;
      }
      const b = en.burn;
      if (b) {
        b.t -= dt;
        this.damage(en, b.dps * dt, { src: b.src, dot: true, kind: 'fire', type: 'magic' });
        if (en.dead) continue;
        if (b.t <= 0) en.burn = null;
      }

      let sp = en.baseSpeed;
      if (en.stunT > 0) {
        en.stunT -= dt;
        sp = 0;
        if (en.stunT <= 0) en.frozen = false;
      } else if (en.slowPct > 0) {
        sp *= 1 - en.slowPct;
      }
      if (en.enraged) sp *= 1.3;
      en.curSpeed = sp;
      en.dist += sp * dt;
      if (en.dist >= en.pathTotal) { this.leak(en); if (this.phase === 'over') return; continue; }
      pathAt(en.path, en.dist, en);

      if (en.physImmune) {
        en.lit = false;
        for (let j = 0; j < beacons.length; j++) {
          const bt = beacons[j];
          if (Math.hypot(en.x - bt.x, en.y - bt.y) <= bt.eff.range) { en.lit = true; break; }
        }
      }

      if (en.def.heal && en.stunT <= 0) {
        en.healT -= dt;
        if (en.healT <= 0) {
          const h = en.def.heal;
          en.healT += h.every;
          let any = false;
          for (let j = 0; j < list.length; j++) {
            const o = list[j];
            // 치유사끼리는 못 고치고, 중독된 적은 낫지 않으며, 한 번 치료받으면 잠시 더 못 받는다
            if (o.dead || o === en || o.def.heal || o.hp >= o.maxHp || o.poison || o.healCdT > 0) continue;
            if (Math.hypot(o.x - en.x, o.y - en.y) > h.radius) continue;
            o.hp = Math.min(o.maxHp, o.hp + o.maxHp * (o.boss ? 0.01 : h.pct));
            o.healCdT = h.every * 0.95;
            any = true;
          }
          if (any) this.emit('heal', { x: en.x, y: en.y, r: h.radius });
        }
      }

      const spit = en.def.spit;
      if (spit && en.stunT <= 0) {
        en.atkT += dt;
        if (en.atkT >= spit.every) {
          let best = null, bd = spit.range * spit.range;
          for (let j = 0; j < this.towers.length; j++) {
            const t = this.towers[j];
            if (!this.canBeHit(t)) continue;
            const d2 = (t.x - en.x) * (t.x - en.x) + (t.y - en.y) * (t.y - en.y);
            if (d2 < bd) { bd = d2; best = t; }
          }
          if (best) {
            en.atkT = 0;
            this.emit('spit', { x1: en.x, y1: en.y, x2: best.x, y2: best.y });
            this.hurtTower(best, spit.dmg + spit.per * TD.lateWave(this.wave), en);
            if (en.dead) continue;
          } else {
            en.atkT = spit.every;
          }
        }
      }

      const stomp = en.def.stomp;
      if (stomp && en.stunT <= 0) {
        en.stompT += dt;
        const every = en.final ? stomp.every * 0.75 : stomp.every;
        if (en.stompT >= every) {
          let any = false;
          for (let j = 0; j < this.towers.length && !any; j++) {
            const t = this.towers[j];
            if (this.canBeHit(t) && Math.hypot(t.x - en.x, t.y - en.y) <= stomp.radius) any = true;
          }
          if (any) {
            en.stompT = 0;
            this.emit('stomp', { x: en.x, y: en.y, r: stomp.radius });
            this.blastTowers(en.x, en.y, stomp.radius, stomp.dmg + stomp.per * TD.lateWave(this.wave), en);
            if (en.dead) continue;
          } else {
            en.stompT = every;
          }
        }
      }

      if (en.boss && this.wave >= 10 && en.stunT <= 0) {
        en.abilT += dt;
        const every = en.final ? 3.2 : 5;
        if (en.abilT >= every) {
          en.abilT = 0;
          this.spawn('mini', en.pathIdx, Math.min(en.pathTotal - 0.1, en.dist + 0.5), false);
          this.spawn('mini', en.pathIdx, Math.min(en.pathTotal - 0.1, en.dist + 0.9), false);
          this.emit('summon', { x: en.x, y: en.y });
        }
        if (en.final && !en.enraged && en.hp < en.maxHp * 0.4) {
          en.enraged = true;
          this.emit('enrage', { x: en.x, y: en.y });
        }
      }
    }
  };

  Game.prototype.updateTowers = function (dt) {
    const towers = this.towers;
    for (let i = 0; i < towers.length; i++) {
      const t = towers[i];
      if (t.fireAnim > 0) t.fireAnim = Math.max(0, t.fireAnim - dt * 4);
      if (t.hurt > 0) t.hurt = Math.max(0, t.hurt - dt * 5);
      if (t.broken) {
        t.brokenT += dt;
        if (this.mods.autoRepair > 0 && t.brokenT >= this.mods.autoRepair) this.repair(t, true);
        continue;
      }
      if (t.hp < t.maxHp) {
        t.hitT += dt;
        if (t.hitT >= TD.DURABILITY.regenAfter) t.hp = Math.min(t.maxHp, t.hp + t.maxHp * TD.DURABILITY.regen * dt);
      }
      const e = t.eff, kind = e.kind;
      if (kind === 'buff' || kind === 'mine') continue;
      if (kind === 'aura' || kind === 'trap') {
        const step = kind === 'trap' ? 0.2 : 0.25;
        t.auraT -= dt;
        if (t.auraT <= 0) {
          t.auraT += step;
          if (t.auraT < 0) t.auraT = 0;
          if (kind === 'trap') this.trapTick(t, step); else this.auraTick(t, step);
        }
        continue;
      }
      t.cdT -= dt;
      if (t.cdT > 0) continue;
      const target = this.findTarget(t);
      if (!target) {
        t.cdT = 0;
        if (e.focus && t.focusN) { t.focusN = 0; t.focusTarget = null; t.focus = 0; }
        continue;
      }
      t.cdT = Math.max(0, t.cdT + e.cd);
      this.fire(t, target);
    }
  };

  Game.prototype.auraTick = function (t, step) {
    const e = t.eff, list = this.enemies;
    let any = false;
    for (let i = 0; i < list.length; i++) {
      const en = list[i];
      if (en.dead || en.dist < 0.3) continue;
      if (Math.hypot(en.x - t.x, en.y - t.y) > e.range + en.radius * 0.5) continue;
      this.slow(en, e.slow.pct, e.slow.dur);
      if (e.chill && e.chill.rate) this.chillAdd(en, e.chill.rate * step, e.chill);
      this.damage(en, e.dps * step, { src: t, dot: true, kind: 'frost', type: e.dtype });
      any = true;
    }
    if (any) t.fireAnim = 1;
  };

  Game.prototype.trapTick = function (t, step) {
    const e = t.eff, list = this.enemies;
    let any = false;
    for (let i = 0; i < list.length; i++) {
      const en = list[i];
      if (en.dead || en.air) continue;
      if (Math.hypot(en.x - t.x, en.y - t.y) > e.range + en.radius * 0.3) continue;
      any = true;
      if (e.slow) this.slow(en, e.slow.pct, e.slow.dur);
      if (e.vuln) { en.vuln = Math.max(en.vuln, e.vuln.pct); en.vulnT = Math.max(en.vulnT, e.vuln.dur); }
      if (e.burn) this.setBurn(en, e.burn.dps, e.burn.dur, t);
      this.damage(en, e.dps * step, { src: t, kind: 'trap', type: e.dtype, quiet: true });
    }
    if (any) {
      if (t.fireAnim < 0.3) this.emit('trap', { x: t.x, y: t.y, spec: this.specId(t) });
      t.fireAnim = 1;
    }
  };

  Game.prototype.updateShots = function (dt) {
    const shots = this.shots;
    let n = 0;
    for (let i = 0; i < shots.length; i++) {
      const s = shots[i];
      let done = false;
      if (s.arc) {
        s.t += dt;
        if (s.t >= s.dur) { this.explode(s); done = true; }
        else {
          const k = s.t / s.dur;
          s.x = s.sx + (s.tx - s.sx) * k;
          s.y = s.sy + (s.ty - s.sy) * k;
          s.h = Math.sin(k * Math.PI) * s.arc;
        }
      } else {
        const tg = s.target;
        if (tg && !tg.dead) { s.tx = tg.x; s.ty = tg.y; }
        const dx = s.tx - s.x, dy = s.ty - s.y;
        const d = Math.hypot(dx, dy), step = s.speed * dt;
        if (d <= step + 0.08) { this.impact(s); done = true; }
        else { s.dx = dx / d; s.dy = dy / d; s.x += s.dx * step; s.y += s.dy * step; }
      }
      if (!done) shots[n++] = s;
    }
    shots.length = n;
  };

  Game.prototype.updatePools = function (dt) {
    const pools = this.pools;
    let n = 0;
    for (let i = 0; i < pools.length; i++) {
      const p = pools[i];
      p.t -= dt;
      p.tick -= dt;
      if (p.tick <= 0) {
        p.tick += 0.25;
        const list = this.enemies;
        for (let j = 0; j < list.length; j++) {
          const en = list[j];
          if (en.dead || en.air) continue;
          if (Math.hypot(en.x - p.x, en.y - p.y) <= p.r + en.radius * 0.5) {
            this.damage(en, p.dps * 0.25, { src: p.src, dot: true, kind: 'fire', type: 'magic' });
          }
        }
      }
      if (p.t > 0) pools[n++] = p;
    }
    pools.length = n;
  };

  Game.prototype.updateMeteors = function (dt) {
    const ms = this.meteors;
    let n = 0;
    for (let i = 0; i < ms.length; i++) {
      const mt = ms[i];
      mt.t -= dt;
      if (mt.t <= 0) {
        const R = 1.7, dmg = this.meteorDamage();
        const list = this.enemies;
        for (let j = 0; j < list.length; j++) {
          const en = list[j];
          if (en.dead) continue;
          if (Math.hypot(en.x - mt.x, en.y - mt.y) <= R + en.radius * 0.5) {
            en.shield = 0;
            this.damage(en, dmg, { pierce: true, kind: 'meteor', type: 'pure' });
          }
        }
        this.emit('meteorHit', { x: mt.x, y: mt.y, r: R });
      } else {
        ms[n++] = mt;
      }
    }
    ms.length = n;
  };

  /* ---------------- 저장과 복원 (웨이브 사이에서만) ---------------- */
  Game.prototype.toJSON = function () {
    return {
      v: 2, mapId: this.mapId, diff: this.diffId, seed: (this.rng() * 2147483647) | 0,
      gold: this.gold, lives: this.lives, maxLives: this.maxLives, wave: this.wave,
      endless: this.endless, relics: this.relics.slice(), relicPending: !!this.relicOffer,
      threats: this.threats.slice(), stats: this.stats,
      towers: this.towers.map(function (t) {
        return { type: t.type, c: t.c, r: t.r, level: t.level, spec: t.spec, mode: t.mode, spent: t.spent, dmgDealt: t.dmgDealt, kills: t.kills, earned: t.earned, plus: t.plus, pity: t.pity };
      }),
    };
  };

  Game.fromJSON = function (d) {
    const g = new Game({ mapId: d.mapId, diff: d.diff, seed: d.seed, noOffer: true, threats: d.threats || [] });
    g.gold = d.gold; g.lives = d.lives; g.maxLives = d.maxLives || d.lives; g.wave = d.wave;
    g.endless = !!d.endless;
    g.restT = TD.ENDLESS.restLong;
    g.relicFor = d.wave;
    g.relics = (d.relics || []).filter(function (id) { return !!relicById(id); });
    if (d.stats) g.stats = d.stats;
    (d.towers || []).forEach(function (s) {
      const def = TD.TOWERS[s.type];
      if (!def || !g.canBuild(s.c, s.r, s.type)) return;
      const t = makeTower(g, s.type, s.c, s.r);
      t.level = Math.min(def.tiers.length - 1, s.level | 0);
      t.spec = def.specs[s.spec] ? s.spec : -1;
      t.mode = TD.MODES.some(function (m) { return m.id === s.mode; }) ? s.mode : 'first';
      t.spent = s.spent || 0; t.dmgDealt = s.dmgDealt || 0; t.kills = s.kills || 0; t.earned = s.earned || 0;
      t.plus = Math.max(0, Math.min(TD.PLUS.max, s.plus | 0)); t.pity = +s.pity || 0;
      g.towers.push(t);
    });
    g.applyRelics();
    if (d.relicPending) g.offerRelics();
    return g;
  };

  TD.Game = Game;
  TD.relicById = relicById;
})(globalThis.TD = globalThis.TD || {});

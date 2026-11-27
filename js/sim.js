/* 룰렛 디펜스 — 전투 시뮬레이션 (DOM 비의존, 고정 시간 간격으로 stepBattle 호출)
 * 평면 전장: 몬스터는 굽은 길(route)을 따라 성벽으로 가고, 유닛은 자기 자리(post) 주변에서 움직이며 싸운다. */
(function (root) {
  'use strict';
  const RD = root.RD;
  const T = RD.TUNE;
  const W = RD.COLS, H = RD.ROWS;
  const d2 = (a, b) => { const dx = a.x - b.x, dy = a.y - b.y; return dx * dx + dy * dy; };

  /* ───────── 유닛 능력치 계산 ─────────
   * u: {cls, lv, spec, c, r}, bards: 배치된(살아 있는) 음유시인 목록 */
  RD.computeStats = function (run, u, bards) {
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
      case 'berserker': interval /= 1.4; st.lifesteal = 0.2; break;
      case 'blademaster': st.whirl = true; range = 1.25; break;
      case 'thorn': armor += 3; st.thorns = 0.6; break;
      case 'taunt': hp *= 1.25; st.taunt = true; st.engageR = 1.9; block += 3; break;
      case 'sniper': range += 1.5; atk *= 1.6; st.pierceArmor = true; st.prio = 'tough'; break;
      case 'volley': st.volley = 3; st.antiAir = 1.5; break;
      case 'pyro': splash *= 1.7; st.burn = 0.2; break;
      case 'cryo': range += 0.6; st.chill = { amt: 0.35, dur: 2.5 }; break;
      case 'bishop': st.healAll = 0.65; break;
      case 'warden': range += 0.8; st.ward = { amt: 0.25, dur: 3 }; break;
      case 'dragoon': range += 0.6; atk *= 1.3; st.hitsFlying = true; break;
      case 'phalanx': hp *= 1.5; armor += 3; block += 2; st.knockback = 0.3; break;
      case 'lullaby': st.lull = { radius: 2.0, amt: 0.25 }; break;
      default: break;
    }
    if (C.aura) st.aura = u.spec === 'warsong' ? { haste: 0.3, amp: 0.15 } : { haste: C.aura.haste, amp: 0 };

    if (has('heart')) hp *= 1.25;
    if (has('warDrum')) interval /= 1.12;
    if (C.dmgType === 'magic' && has('crystal')) atk *= 1.3;
    if (C.dmgType === 'phys' && has('whetstone')) atk *= 1.2;
    if (has('chalice')) heal *= 1.4;
    if (has('boots')) move *= 1.4;
    const shooter = C.kind === 'ranged' || C.kind === 'magic';
    if (shooter && has('lens')) range += 0.7;

    const tile = u.r != null ? run.tiles[u.r][u.c] : null;
    if (tile === 'high' && shooter) { range += 0.7; atk *= 1.15; }
    if (tile === 'well') interval /= 1.25;
    if (tile === 'shrine') st.regen = 0.03;
    st.tile = tile;

    let haste = 0, amp = 0;
    if (bards && u.r != null) {
      for (const b of bards) {
        if (b === u || b.id === u.id) continue;
        if (Math.max(Math.abs(b.c - u.c), Math.abs(b.r - u.r)) <= 1) {
          const warsong = b.spec === 'warsong';
          haste = Math.max(haste, warsong ? 0.3 : 0.2);
          if (warsong) amp = 0.15;
        }
      }
    }
    interval /= 1 + haste; atk *= 1 + amp; heal *= 1 + amp;
    st.buffed = haste > 0;

    st.maxHp = Math.round(hp); st.atk = atk; st.heal = heal; st.interval = interval;
    st.range = range; st.armor = armor; st.splash = splash; st.block = block; st.move = move;
    return st;
  };

  /* ───────── 전투 생성 ───────── */
  RD.createBattle = function (run, opts) {
    const b = {
      run, wave: run.next, routes: run.next.routes, t: 0,
      units: [], monsters: [], projs: [], fx: [],
      queue: [], qi: 0,
      gateHp: run.gateHp, kills: 0, leaks: 0, gold: 0,
      over: false, won: false, nid: 1,
      fxOn: !(opts && opts.headless),
      rng: RD.makeRng((run.seed * 31 + run.wave * 7919) >>> 0),
      phoenixUsed: false, enraged: false, dirty: true,
      lullers: [], alive: 0,
      hasBulwark: RD.hasRelic(run, 'bulwark'), hasPhoenix: RD.hasRelic(run, 'phoenix'),
      scaleHp: 1 + T.waveHp * (run.wave - 1), scaleAtk: 1 + T.waveAtk * (run.wave - 1),
      shake: 0,
    };
    for (const u of run.units) {
      if (u.r == null) continue;
      b.units.push({ ref: u, id: u.id, cls: u.cls, lv: u.lv, spec: u.spec, c: u.c, r: u.r,
        px: u.c + 0.5, py: u.r + 0.5, x: u.c + 0.5, y: u.r + 0.5,
        alive: true, moving: false, walking: false, face: 1, aim: -Math.PI / 2, load: 0,
        cd: 0.2 + b.rng() * 0.4, stunT: 0, wardT: 0, poisonT: 0, poisonDps: 0, hit: 0, anim: 0, hp: 0, st: null });
    }
    reindex(b, true);
    for (const g of run.next.groups) {
      for (let i = 0; i < g.n; i++) b.queue.push({ t: g.t0 + i * g.gap, type: g.type, route: g.route, elite: !!g.elite });
    }
    b.queue.sort((a, c) => a.t - c.t);
    b.total = b.queue.length;
    return b;
  };

  function reindex(b, init) {
    b.dirty = false;
    const alive = b.units.filter((u) => u.alive);
    const bards = alive.filter((u) => u.cls === 'bard');
    for (const u of alive) {
      u.st = RD.computeStats(b.run, u, bards);
      if (init) u.hp = u.st.maxHp; else u.hp = Math.min(u.hp, u.st.maxHp);
    }
    b.lullers = alive.filter((u) => u.st.lull);
  }

  /* ───────── 몬스터 생성 ───────── */
  function spawn(b, type, route, o) {
    const d = RD.MONSTERS[type];
    const A = b.wave.affix && !d.boss ? RD.AFFIXES[b.wave.affix] : null;
    o = o || {};
    let hp = d.hp * T.monsterHp * b.scaleHp * (RD.MAPS[b.run.mapId].hpMul || 1) * (d.boss ? T.bossHp : 1);
    let pow = T.monsterAtk * b.scaleAtk;
    let spd = d.spd * T.monsterSpd, armor = d.armor || 0, magicRes = d.magicRes || 0, regen = d.regen || 0;
    let size = d.size || 1, gate = d.gate, gold = d.gold * T.bounty, weight = d.weight || 1;
    if (A) {
      hp *= A.hp || 1; pow *= A.atk || 1; spd *= A.spd || 1; armor += A.armor || 0;
      magicRes = 1 - (1 - magicRes) * (1 - (A.magicRes || 0)); regen += A.regen || 0;
    }
    if (o.elite) { hp *= T.eliteHp; pow *= 1.5; size *= 1.45; regen *= 0.4; gate = Math.min(10, gate * 2); gold *= 4; weight += 1; }
    if (o.summoned) gold = 0;
    gold = Math.round(gold);
    if (RD.hasRelic(b.run, 'hourglass')) spd *= 0.88;
    const big = size > 1.3;
    const m = {
      id: b.nid++, type, def: d, route, wi: 1,
      ox: (b.rng() - 0.5) * (big ? 0.12 : 0.56), oy: (b.rng() - 0.5) * (big ? 0.1 : 0.4),
      x: 0, y: 0, face: 1,
      hp, maxHp: hp, pow, atk: d.atk * pow, spd, armor, magicRes, regen, size, gate, gold, weight,
      alive: true, cd: 0.3 + b.rng() * 0.5, reach: 0.5 + 0.14 * size,
      slowT: 0, slowAmt: 0, burnT: 0, burnDps: 0, stunT: 0, noBlockT: 0,
      revived: false, leaped: false, charged: false, blocker: null, slotA: 0,
      elite: !!o.elite, boss: !!d.boss, flying: !!d.flying,
      tSummon: d.summon ? d.summon.interval * 0.7 : 0, tHeal: d.healer ? d.healer.interval : 0,
      tBolt: d.bolt ? 2.5 : 0, tBreath: d.breath ? 2 : 0, tStomp: d.stomp ? 3 : 0,
      hit: 0, anim: 0,
    };
    if (o.at) { m.x = o.at.x + (b.rng() - 0.5) * 0.4; m.y = o.at.y + (b.rng() - 0.5) * 0.4; m.wi = o.at.wi; }
    else { m.x = route.pts[0][0] + m.ox; m.y = route.pts[0][1] + m.oy; }
    b.monsters.push(m);
    b.alive++;
    return m;
  }

  /* ───────── 이펙트 ───────── */
  function fx(b, f) {
    if (!b.fxOn) return;
    f.t = 0;
    if (b.fx.length > 160) b.fx.shift();
    b.fx.push(f);
  }
  function txt(b, x, y, s, c) { fx(b, { k: 'txt', x: x + (b.rng() - 0.5) * 0.3, y, s, c, d: 0.7 }); }

  /* ───────── 피해 처리 ───────── */
  function hurtMonster(b, m, dmg, type, o) {
    if (!m.alive) return 0;
    if (type === 'phys') {
      if (m.def.physRes) dmg *= 1 - m.def.physRes;
      if (o && o.ranged && m.def.rangedRes) dmg *= 1 - m.def.rangedRes;
      if (m.armor && !(o && o.pierceArmor)) dmg = Math.max(1, dmg - m.armor);
    } else if (type === 'magic') {
      if (m.magicRes) dmg *= 1 - m.magicRes;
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
    if (d.revive && !m.revived && !selfDestruct) {
      m.revived = true; m.hp = m.maxHp * d.revive; m.stunT = 1.4; m.burnT = 0;
      fx(b, { k: 'ring', x: m.x, y: m.y, r: 0.5, c: '#b9b4e0', d: 0.5 });
      txt(b, m.x, m.y - 0.4, '부활', '#b9b4e0');
      return;
    }
    m.alive = false; m.hp = 0; m.blocker = null; b.alive--; b.kills++;
    b.run.gold += m.gold; b.gold += m.gold;
    fx(b, { k: 'puff', x: m.x, y: m.y, s: m.size, d: 0.4 });
    if (m.gold > 0 && b.fxOn) fx(b, { k: 'txt', x: m.x, y: m.y + 0.1, s: '+' + m.gold, c: '#f2cf63', d: 0.8 });
    if (d.split) {
      for (let i = 0; i < d.split.n; i++) spawn(b, d.split.into, m.route, { at: { x: m.x, y: m.y, wi: m.wi } });
    }
    if (d.explode) {
      const R = d.explode.radius;
      fx(b, { k: 'boom', x: m.x, y: m.y, r: R, d: 0.45 });
      b.shake = 0.25;
      for (const u of b.units) {
        if (u.alive && d2(u, m) <= R * R) hitUnit(b, u, d.explode.dmg * m.pow, 'phys', null, false);
      }
    }
  }

  function leak(b, m) {
    m.alive = false; m.blocker = null; b.alive--; b.leaks++;
    b.gateHp -= m.gate;
    b.shake = 0.3;
    fx(b, { k: 'leak', x: RD.clamp(m.x, 0.5, W - 0.5), y: H, d: 0.7, s: m.gate >= 999 ? '성벽 붕괴' : '-' + m.gate });
  }

  function hitUnit(b, u, dmg, type, src, melee) {
    if (!u.alive) return;
    const st = u.st;
    const raw = dmg;
    if (type === 'phys') dmg = Math.max(1, dmg - st.armor);
    if (u.wardT > 0) dmg *= 0.75;
    if (b.hasBulwark && u.load > 0) dmg *= 0.8;
    u.hp -= dmg; u.hit = 0.15;
    if (b.fxOn) txt(b, u.x, u.y - 0.45, String(Math.round(dmg)), '#ff8d7a');
    if (melee && st.thorns && src && src.alive) hurtMonster(b, src, 4 + 4 * u.lv + raw * st.thorns, 'phys', null);
    if (u.hp <= 0) unitDown(b, u);
  }

  function unitDown(b, u) {
    if (b.hasPhoenix && !b.phoenixUsed) {
      b.phoenixUsed = true; u.hp = u.st.maxHp * 0.6; u.poisonT = 0;
      fx(b, { k: 'ring', x: u.x, y: u.y, r: 0.8, c: '#ffb347', d: 0.6 });
      txt(b, u.x, u.y - 0.5, '부활!', '#ffb347');
      return;
    }
    u.alive = false; u.hp = 0; u.moving = false; b.dirty = true;
    fx(b, { k: 'puff', x: u.x, y: u.y, s: 1.2, d: 0.5 });
  }

  /* ───────── 길 따라 걷기 ───────── */
  function advance(b, m, dist) {
    const pts = m.route.pts;
    while (dist > 0 && m.wi < pts.length) {
      const last = m.wi === pts.length - 1;
      const tx = pts[m.wi][0] + m.ox, ty = pts[m.wi][1] + (last ? 0 : m.oy);
      const dx = tx - m.x, dy = ty - m.y, dd = Math.sqrt(dx * dx + dy * dy);
      if (dd <= dist) { m.x = tx; m.y = ty; m.wi++; dist -= dd; }
      else {
        m.x += (dx / dd) * dist; m.y += (dy / dd) * dist;
        if (Math.abs(dx) > 0.004) m.face = dx > 0 ? 1 : -1;
        dist = 0;
      }
    }
    if (m.wi >= pts.length) leak(b, m);
  }
  /* 붙잡혔다 풀려난 몬스터를 가장 가까운 길 지점으로 돌려보낸다 */
  function rejoin(m) {
    const pts = m.route.pts;
    let best = m.wi, bd = Infinity;
    for (let i = Math.max(0, m.wi - 6); i < pts.length; i++) {
      const dx = pts[i][0] - m.x, dy = pts[i][1] - m.y, dd = dx * dx + dy * dy;
      if (dd < bd) { bd = dd; best = i; }
    }
    m.wi = Math.min(pts.length - 1, best + 1);
  }
  function release(m) { if (m.blocker) { m.blocker = null; rejoin(m); } }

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
    } else if (m.regen > 0 && m.hp < m.maxHp) {
      m.hp = Math.min(m.maxHp, m.hp + m.maxHp * m.regen * dt);
    }
    if (m.slowT > 0) m.slowT -= dt;
    if (m.stunT > 0) { m.stunT -= dt; return; }

    let slow = m.slowT > 0 ? m.slowAmt : 0;
    for (const u of b.lullers) {
      if (!u.alive) continue;
      const R = u.st.lull.radius;
      if (d2(u, m) <= R * R) slow = Math.max(slow, u.st.lull.amt);
    }
    let moveMul = 1 - slow;
    if (!m.flying) {
      const c = Math.floor(m.x), r = Math.floor(m.y);
      if (r >= 0 && r < H && c >= 0 && c < W && b.run.tiles[r][c] === 'swamp') moveMul *= 0.6;
    }
    const tick = dt * (1 - slow);
    m.cd -= tick;
    const inField = m.y > 0 && m.x > 0 && m.x < W;

    if (d.summon && inField) {
      m.tSummon -= tick;
      if (m.tSummon <= 0) {
        m.tSummon = d.summon.interval;
        if (b.alive < 70) {
          for (let i = 0; i < d.summon.n; i++) {
            const s = spawn(b, d.summon.type, m.route, { summoned: true, at: { x: m.x, y: m.y, wi: m.wi } });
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
          b.projs.push({ k: 'bolt', x: m.x, y: m.y, u: RD.pick(b.rng, alive), dmg: d.bolt.dmg * m.pow, type: 'magic', spd: 7 });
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
        if (any) { m.tBreath = d.breath.interval; fx(b, { k: 'boom', x: m.x, y: m.y, r: R, d: 0.5 }); }
      }
    }
    if (d.stomp) {
      m.tStomp -= tick;
      if (m.tStomp <= 0) {
        const R = d.stomp.radius;
        let any = false;
        for (const u of b.units) {
          if (!u.alive || d2(u, m) > R * R) continue;
          any = true;
          hitUnit(b, u, d.stomp.dmg * m.pow, 'phys', m, false);
          if (u.alive) u.stunT = Math.max(u.stunT, d.stomp.stun);
        }
        if (any) { m.tStomp = d.stomp.interval; b.shake = 0.35; fx(b, { k: 'ring', x: m.x, y: m.y, r: R, c: '#d9c9a0', d: 0.5 }); }
      }
    }

    if (m.blocker && (!m.blocker.alive || m.blocker.moving || b.enraged)) release(m);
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
        b.projs.push({ k: 'marrow', x: m.x, y: m.y, u: shot, dmg: m.atk, type: d.dmgType || 'phys', spd: 8 });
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
        m.cd = d.interval; m.anim = 0.18;
        let dmg = m.atk, stun = 0;
        if (d.charge && !m.charged) { m.charged = true; dmg = d.charge.dmg * m.pow; stun = d.charge.stun; }
        const bx = blk.x, by = blk.y;
        hitUnit(b, blk, dmg, d.dmgType || 'phys', m, true);
        if (blk.alive) {
          if (stun) blk.stunT = Math.max(blk.stunT, stun);
          if (d.poison) { blk.poisonT = d.poison.dur; blk.poisonDps = d.poison.dps * m.pow; }
        }
        if (d.cleave) {
          fx(b, { k: 'ring', x: bx, y: by, r: d.cleave, c: '#ff9a6b', d: 0.3 });
          for (const u of b.units) {
            if (!u.alive || u === blk) continue;
            const ex = u.x - bx, ey = u.y - by;
            if (ex * ex + ey * ey <= d.cleave * d.cleave) hitUnit(b, u, dmg * 0.7, 'phys', m, false);
          }
        }
      }
      return;
    }
    advance(b, m, m.spd * moveMul * (shot ? 0.35 : 1) * dt);
  }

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
    for (const u of b.units) {
      if (!u.alive || u.moving) continue;
      const st = u.st;
      let guard = 0;
      while (u.load < st.block && guard++ < 12) {
        let best = null, bd = st.engageR * st.engageR;
        for (const m of b.monsters) {
          if (!m.alive || m.flying || m.blocker || m.def.explode || m.noBlockT > 0) continue;
          const dd = d2(u, m);
          if (dd < bd) { bd = dd; best = m; }
        }
        if (!best) break;
        if (best.def.leap && !best.leaped) { doLeap(b, best, u); continue; }
        best.blocker = u;
        best.slotA = Math.atan2(best.y - u.y, best.x - u.x) + (b.rng() - 0.5) * 0.9;
        u.load += best.weight;
        if (st.taunt && bd > 1) fx(b, { k: 'txt', x: best.x, y: best.y - 0.4, s: '!', c: '#ffd166', d: 0.5 });
      }
    }
  }

  /* ───────── 유닛 행동 ───────── */
  function walk(u, tx, ty, dist) {
    const dx = tx - u.x, dy = ty - u.y, dd = Math.sqrt(dx * dx + dy * dy);
    if (dd < 1e-4) return true;
    if (Math.abs(dx) > 0.02) u.face = dx > 0 ? 1 : -1;
    u.walking = true;
    if (dd <= dist) { u.x = tx; u.y = ty; return true; }
    u.x += (dx / dd) * dist; u.y += (dy / dd) * dist;
    return false;
  }
  const progress = (m) => m.route.pts.length - m.wi; // 작을수록 성벽에 가깝다

  function stepUnit(b, u, dt) {
    const st = u.st;
    u.walking = false;
    if (u.hit > 0) u.hit -= dt;
    if (u.anim > 0) u.anim -= dt;
    if (u.wardT > 0) u.wardT -= dt;
    if (u.poisonT > 0) {
      u.poisonT -= dt; u.hp -= u.poisonDps * dt;
      if (u.hp <= 0) { unitDown(b, u); if (!u.alive) return; }
    }
    if (st.regen && u.hp < st.maxHp) u.hp = Math.min(st.maxHp, u.hp + st.maxHp * st.regen * dt);
    if (u.moving) { // 명령받은 자리로 이동 중 — 공격하지 않는다
      if (walk(u, u.px, u.py, st.move * 1.2 * dt)) u.moving = false;
      return;
    }
    if (u.stunT > 0) { u.stunT -= dt; return; }
    u.cd -= dt;

    if (st.kind === 'melee') {
      let tgt = null, bd = Infinity;
      const zone = st.leash + st.range, z2 = zone * zone;
      for (const m of b.monsters) {
        if (!m.alive || (m.flying && !st.hitsFlying)) continue;
        const pdx = m.x - u.px, pdy = m.y - u.py;
        if (pdx * pdx + pdy * pdy > z2) continue;
        let dd = d2(u, m);
        if (m.def.explode && dd > st.range * st.range) continue; // 자폭병은 쫓아가지 않는다
        if (m.blocker === u) dd -= 100; else if (m.blocker) dd += 3;
        if (dd < bd) { bd = dd; tgt = m; }
      }
      if (!tgt) { walk(u, u.px, u.py, st.move * dt); return; }
      let dx = tgt.x - u.x, dy = tgt.y - u.y, dd = Math.sqrt(dx * dx + dy * dy);
      const want = Math.max(0.5, st.range - 0.1);
      if (dd > want) {
        const s = Math.min(dd - want, st.move * dt);
        let nx = u.x + (dx / dd) * s, ny = u.y + (dy / dd) * s;
        const lx = nx - u.px, ly = ny - u.py, ld = Math.sqrt(lx * lx + ly * ly);
        if (ld > st.leash) { nx = u.px + (lx / ld) * st.leash; ny = u.py + (ly / ld) * st.leash; }
        if (Math.abs(nx - u.x) + Math.abs(ny - u.y) > 0.002) u.walking = true;
        u.x = nx; u.y = ny;
        dx = tgt.x - u.x; dy = tgt.y - u.y; dd = Math.sqrt(dx * dx + dy * dy);
      }
      if (Math.abs(dx) > 0.05) u.face = dx > 0 ? 1 : -1;
      u.aim = Math.atan2(dy, dx);
      if (dd > st.range + 0.05 || u.cd > 0) return;
      const hits = [];
      if (st.whirl) {
        for (const m of b.monsters) if (m.alive && !m.flying && d2(u, m) <= st.range * st.range) hits.push(m);
      } else if (st.pierce) {
        const ux = dx / (dd || 1), uy = dy / (dd || 1);
        for (const m of b.monsters) {
          if (!m.alive || (m.flying && !st.hitsFlying)) continue;
          const ex = m.x - u.x, ey = m.y - u.y, along = ex * ux + ey * uy;
          if (along < -0.1 || along > st.range + 0.1) continue;
          if (Math.abs(ex * uy - ey * ux) <= 0.42) hits.push(m);
        }
      } else hits.push(tgt);
      u.cd = st.interval; u.anim = 0.22;
      fx(b, { k: st.whirl ? 'whirl' : st.pierce ? 'thrust' : 'slash', x: u.x, y: u.y, a: u.aim, r: st.range, d: 0.2 });
      for (const m of hits) {
        const dealt = hurtMonster(b, m, st.atk, 'phys', null);
        if (st.lifesteal) u.hp = Math.min(st.maxHp, u.hp + dealt * st.lifesteal);
        if (st.knockback && m.alive && !m.boss && !m.elite) {
          const ex = m.x - u.x, ey = m.y - u.y, ed = Math.sqrt(ex * ex + ey * ey) || 1;
          m.x += (ex / ed) * st.knockback; m.y += (ey / ed) * st.knockback;
        }
      }
      return;
    }

    // 원거리·마법·치유는 자기 자리를 지킨다
    if (Math.abs(u.x - u.px) + Math.abs(u.y - u.py) > 0.01) { walk(u, u.px, u.py, st.move * dt); return; }
    if (u.cd > 0) return;

    if (st.kind === 'ranged') {
      const R2 = st.range * st.range;
      const cands = [];
      for (const m of b.monsters) {
        if (!m.alive || d2(u, m) > R2 || m.y < -0.2) continue;
        cands.push(m);
      }
      if (!cands.length) return;
      if (st.prio === 'tough') cands.sort((a, z) => z.hp - a.hp);
      else cands.sort((a, z) => progress(a) - progress(z));
      const n = Math.min(st.volley || 1, cands.length);
      for (let i = 0; i < n; i++) {
        b.projs.push({ k: u.cls === 'bard' ? 'note' : 'arrow', x: u.x, y: u.y - 0.3, m: cands[i], dmg: st.atk, type: 'phys', ranged: true,
          pierceArmor: !!st.pierceArmor, antiAir: st.antiAir || 1, spd: 11 });
      }
      u.cd = st.interval; u.anim = 0.2;
      u.aim = Math.atan2(cands[0].y - u.y, cands[0].x - u.x);
      if (Math.abs(cands[0].x - u.x) > 0.05) u.face = cands[0].x > u.x ? 1 : -1;
      return;
    }

    if (st.kind === 'magic') {
      let best = null;
      const R2 = st.range * st.range;
      for (const m of b.monsters) {
        if (!m.alive || m.y < -0.2 || d2(u, m) > R2) continue;
        if (!best || progress(m) < progress(best)) best = m;
      }
      if (!best) return;
      u.cd = st.interval; u.anim = 0.25;
      if (Math.abs(best.x - u.x) > 0.05) u.face = best.x > u.x ? 1 : -1;
      b.projs.push({ k: 'orb', x: u.x + u.face * 0.2, y: u.y - 0.55, m: best, tx: best.x, ty: best.y, dmg: st.atk, type: 'magic', splash: st.splash,
        burn: st.burn || 0, chill: st.chill || null, spd: 7, spec: u.spec });
      return;
    }

    if (st.kind === 'heal') {
      const cands = [];
      const R2 = st.range * st.range;
      for (const v of b.units) {
        if (!v.alive || v.hp >= v.st.maxHp - 0.5 || d2(u, v) > R2) continue;
        cands.push(v);
      }
      if (!cands.length) return;
      u.cd = st.interval; u.anim = 0.25;
      const heal = (v, amt) => {
        v.hp = Math.min(v.st.maxHp, v.hp + amt);
        if (st.ward) v.wardT = st.ward.dur;
        fx(b, { k: 'heal', x: v.x, y: v.y, d: 0.5 });
      };
      if (st.healAll) { for (const v of cands) heal(v, st.heal * st.healAll); }
      else {
        let best = cands[0];
        for (const v of cands) if (v.hp / v.st.maxHp < best.hp / best.st.maxHp) best = v;
        heal(best, st.heal);
        if (best !== u && Math.abs(best.x - u.x) > 0.05) u.face = best.x > u.x ? 1 : -1;
        fx(b, { k: 'beam', x: u.x, y: u.y - 0.5, x2: best.x, y2: best.y - 0.3, c: '#ffe58a', d: 0.25 });
      }
    }
  }

  /* 근접 유닛끼리 겹치지 않게 살짝 밀어낸다 */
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
        const push = 0.5 - dd, ux = dd > 1e-3 ? dx / dd : 1, uy = dd > 1e-3 ? dy / dd : 0;
        const fa = ma ? (mc ? 0.5 : 1) : 0, fc = mc ? (ma ? 0.5 : 1) : 0;
        a.x -= ux * push * fa; a.y -= uy * push * fa;
        c.x += ux * push * fc; c.y += uy * push * fc;
      }
    }
    for (const u of us) { u.x = RD.clamp(u.x, 0.25, W - 0.25); u.y = RD.clamp(u.y, 0.25, H - 0.25); }
  }

  /* ───────── 투사체 ───────── */
  function stepProjs(b, dt) {
    const ps = b.projs;
    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i];
      let tx, ty;
      if (p.u) { tx = p.u.x; ty = p.u.y - 0.3; }
      else if (p.m && p.m.alive) { tx = p.m.x; ty = p.m.y; if (p.k === 'orb') { p.tx = tx; p.ty = ty; } }
      else if (p.k === 'orb') { tx = p.tx; ty = p.ty; }
      else { ps.splice(i, 1); continue; }
      const dx = tx - p.x, dy = ty - p.y, dist = Math.sqrt(dx * dx + dy * dy), stepLen = p.spd * dt;
      if (dist > stepLen) { p.x += (dx / dist) * stepLen; p.y += (dy / dist) * stepLen; p.a = Math.atan2(dy, dx); continue; }
      ps.splice(i, 1);
      if (p.u) { hitUnit(b, p.u, p.dmg, p.type, null, false); continue; }
      if (p.k === 'orb') {
        const R2 = p.splash * p.splash;
        fx(b, { k: 'burst', x: tx, y: ty, r: p.splash, c: p.spec === 'pyro' ? '#ff8a3d' : p.spec === 'cryo' ? '#7fd4ff' : '#b388ff', d: 0.3 });
        for (const m of b.monsters) {
          if (!m.alive) continue;
          const ex = m.x - tx, ey = m.y - ty;
          if (ex * ex + ey * ey > R2) continue;
          hurtMonster(b, m, p.dmg, 'magic', null);
          if (!m.alive) continue;
          if (p.burn) { m.burnT = 3; m.burnDps = Math.max(m.burnDps, p.dmg * p.burn * (1 - m.magicRes)); }
          if (p.chill && !m.boss) { m.slowT = p.chill.dur; m.slowAmt = p.chill.amt; }
        }
      } else {
        const m = p.m;
        hurtMonster(b, m, p.dmg * (m.flying ? p.antiAir : 1), p.type, p);
      }
    }
  }

  /* ───────── 전투 중 이동 명령 ─────────
   * 유닛의 자리(post)를 바꾼다. 유닛은 걸어서 이동하며 그동안 공격하지 않는다. */
  RD.orderMove = function (b, u, c, r) {
    const run = b.run;
    if (!u.alive) return { ok: false, msg: '쓰러진 유닛은 움직일 수 없습니다.' };
    if (!RD.canPlace(run, c, r)) return { ok: false, msg: '그곳으로는 갈 수 없습니다.' };
    if (u.c === c && u.r === r) return { ok: true };
    const other = b.units.find((v) => v !== u && v.c === c && v.r === r);
    const setPost = (v, cc, rr) => {
      v.c = cc; v.r = rr; v.ref.c = cc; v.ref.r = rr; v.px = cc + 0.5; v.py = rr + 0.5;
      if (v.alive) v.moving = true; else { v.x = v.px; v.y = v.py; }
    };
    if (other) setPost(other, u.c, u.r);
    setPost(u, c, r);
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
      b.enraged = true;
      fx(b, { k: 'banner', s: '적이 광란합니다!', d: 2 });
    }
    if (b.dirty) reindex(b, false);
    for (let i = 0; i < b.monsters.length; i++) { const m = b.monsters[i]; if (m.alive) stepMonster(b, m, dt); }
    if (b.dirty) reindex(b, false);
    for (const u of b.units) if (u.alive) stepUnit(b, u, dt);
    separate(b);
    engage(b);
    stepProjs(b, dt);
    if (b.fxOn) {
      for (let i = b.fx.length - 1; i >= 0; i--) { const f = b.fx[i]; f.t += dt; if (f.t >= f.d) b.fx.splice(i, 1); }
    }
    if (b.monsters.length > 80) b.monsters = b.monsters.filter((m) => m.alive);

    if (b.gateHp <= 0) { b.gateHp = 0; b.over = true; b.won = false; }
    else if (b.qi >= b.queue.length && b.alive <= 0) { b.over = true; b.won = true; }
  };

  /* 머리 없는(headless) 전투 한 판을 끝까지 돌린다 — 밸런스 테스트용 */
  RD.runBattleHeadless = function (run) {
    const b = RD.beginBattle(run, { headless: true });
    if (!b) return null;
    const dt = 1 / 30;
    let guard = 0;
    while (!b.over && guard++ < 30 * 400) RD.stepBattle(b, dt);
    if (!b.over) { b.over = true; b.won = b.gateHp > 0; }
    return b;
  };
})(typeof window !== 'undefined' ? window : globalThis);

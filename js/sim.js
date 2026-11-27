/* 룰렛 디펜스 — 전투 시뮬레이션 (DOM 비의존, 고정 시간 간격으로 stepBattle 호출) */
(function (root) {
  'use strict';
  const RD = root.RD;
  const T = RD.TUNE;
  const ROWS = RD.ROWS, COLS = RD.COLS;

  /* ───────── 유닛 능력치 계산 ─────────
   * u: {cls, lv, spec, c, r}, bards: 배치된(살아 있는) 음유시인 목록 */
  RD.computeStats = function (run, u, bards) {
    const C = RD.CLASSES[u.cls];
    const has = (id) => run.relics.indexOf(id) >= 0;
    let hp = C.hp * T.lvHp[u.lv - 1];
    let atk = (C.atk || 0) * T.lvAtk[u.lv - 1];
    let heal = (C.heal || 0) * T.lvAtk[u.lv - 1];
    let interval = C.interval, range = C.range, armor = C.armor || 0, splash = C.splash || 0;
    const st = { kind: C.kind, dmgType: C.dmgType, pierce: !!C.pierce, hitsFlying: C.kind !== 'melee' };

    switch (u.spec) {
      case 'berserker': interval /= 1.4; st.lifesteal = 0.2; break;
      case 'blademaster': st.whirl = true; range = 1.5; break;
      case 'thorn': armor += 3; st.thorns = 0.6; break;
      case 'taunt': hp *= 1.25; st.taunt = 3.0; break;
      case 'sniper': range += 2; atk *= 1.6; st.pierceArmor = true; st.prio = 'tough'; break;
      case 'volley': st.volley = true; st.antiAir = 1.5; break;
      case 'pyro': splash *= 1.7; st.burn = 0.2; break;
      case 'cryo': range += 0.8; st.chill = { amt: 0.35, dur: 2.5 }; break;
      case 'bishop': st.healAll = 0.65; break;
      case 'warden': range = 2; st.ward = { amt: 0.25, dur: 3 }; break;
      case 'dragoon': range += 1; atk *= 1.3; st.hitsFlying = true; break;
      case 'phalanx': hp *= 1.5; armor += 3; st.knockback = 0.3; break;
      case 'lullaby': st.lull = { radius: 2.2, amt: 0.25 }; break;
      default: break;
    }
    if (C.aura) st.aura = u.spec === 'warsong' ? { haste: 0.3, amp: 0.15 } : { haste: C.aura.haste, amp: 0 };

    if (has('heart')) hp *= 1.25;
    if (has('warDrum')) interval /= 1.12;
    if (C.dmgType === 'magic' && has('crystal')) atk *= 1.3;
    if (C.dmgType === 'phys' && has('whetstone')) atk *= 1.2;
    if (has('chalice')) heal *= 1.4;
    const shooter = C.kind === 'ranged' || C.kind === 'magic';
    if (shooter && has('lens')) range += 1;

    const tile = u.r != null ? run.tiles[u.r][u.c] : null;
    if (tile === 'high' && shooter) { range += 1; atk *= 1.15; }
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
    st.range = range; st.armor = armor; st.splash = splash;
    return st;
  };

  /* ───────── 전투 생성 ───────── */
  RD.createBattle = function (run, opts) {
    const b = {
      run, wave: run.next, t: 0,
      units: [], monsters: [], projs: [], fx: [],
      queue: [], qi: 0,
      gateHp: run.gateHp, kills: 0, leaks: 0, gold: 0,
      over: false, won: false, nid: 1,
      fxOn: !(opts && opts.headless),
      rng: RD.makeRng((run.seed * 31 + run.wave * 7919) >>> 0),
      phoenixUsed: false, enraged: false, dirty: true,
      laneUnits: [], taunters: [], lullers: [], alive: 0,
      hasBulwark: RD.hasRelic(run, 'bulwark'), hasPhoenix: RD.hasRelic(run, 'phoenix'),
      scaleHp: 1 + T.waveHp * (run.wave - 1), scaleAtk: 1 + T.waveAtk * (run.wave - 1),
      shake: 0,
    };
    for (const u of run.units) {
      if (u.r == null) continue;
      b.units.push({ ref: u, id: u.id, cls: u.cls, lv: u.lv, spec: u.spec, c: u.c, r: u.r,
        x: u.c + 0.5, y: u.r + 0.5, alive: true, cd: 0.2 + b.rng() * 0.4,
        stunT: 0, wardT: 0, poisonT: 0, poisonDps: 0, hit: 0, anim: 0, hp: 0, st: null });
    }
    reindex(b, true);
    for (const g of run.next.groups) {
      for (let i = 0; i < g.n; i++) b.queue.push({ t: g.t0 + i * g.gap, type: g.type, lane: g.lane, elite: !!g.elite });
    }
    b.queue.sort((a, c) => a.t - c.t);
    b.total = b.queue.length;
    return b;
  };

  function reindex(b, init) {
    b.dirty = false;
    const alive = b.units.filter((u) => u.alive);
    const bards = alive.filter((u) => u.cls === 'bard');
    b.laneUnits = [];
    for (let c = 0; c < COLS; c++) b.laneUnits.push(alive.filter((u) => u.c === c).sort((a, z) => a.y - z.y));
    for (const u of alive) {
      u.st = RD.computeStats(b.run, u, bards);
      if (init) u.hp = u.st.maxHp; else u.hp = Math.min(u.hp, u.st.maxHp);
    }
    b.taunters = alive.filter((u) => u.st.taunt && b.run.groundLanes.indexOf(u.c) >= 0);
    b.lullers = alive.filter((u) => u.st.lull);
  }

  /* ───────── 몬스터 생성 ───────── */
  function spawn(b, type, lane, y, o) {
    const d = RD.MONSTERS[type];
    const A = b.wave.affix && !d.boss ? RD.AFFIXES[b.wave.affix] : null;
    o = o || {};
    let hp = d.hp * T.monsterHp * b.scaleHp;
    let pow = T.monsterAtk * b.scaleAtk;
    let spd = d.spd, armor = d.armor || 0, magicRes = d.magicRes || 0, regen = d.regen || 0;
    let size = d.size || 1, gate = d.gate, gold = d.gold * T.bounty;
    if (A) {
      hp *= A.hp || 1; pow *= A.atk || 1; spd *= A.spd || 1; armor += A.armor || 0;
      magicRes = 1 - (1 - magicRes) * (1 - (A.magicRes || 0)); regen += A.regen || 0;
    }
    if (o.elite) { hp *= T.eliteHp; pow *= 1.5; size *= 1.45; regen *= 0.4; gate = Math.min(10, gate * 2); gold *= 4; }
    if (o.summoned) gold = 0;
    gold = Math.round(gold);
    if (RD.hasRelic(b.run, 'hourglass')) spd *= 0.88;
    const m = {
      id: b.nid++, type, def: d, lane, ox: (b.rng() - 0.5) * (size > 1.3 ? 0.1 : 0.5), x: 0, y,
      hp, maxHp: hp, pow, atk: d.atk * pow, spd, armor, magicRes, regen, size, gate, gold,
      alive: true, cd: 0.3 + b.rng() * 0.5, reach: 0.62 + b.rng() * 0.2,
      slowT: 0, slowAmt: 0, burnT: 0, burnDps: 0, stunT: 0,
      revived: false, leaped: false, charged: false, taunted: false,
      elite: !!o.elite, boss: !!d.boss, flying: !!d.flying,
      tSummon: d.summon ? d.summon.interval * 0.7 : 0, tHeal: d.healer ? d.healer.interval : 0,
      tBolt: d.bolt ? 2.5 : 0, tBreath: d.breath ? 2 : 0, tStomp: d.stomp ? 3 : 0,
      hit: 0, anim: 0, born: b.t,
    };
    m.x = lane + 0.5 + m.ox;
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
    m.alive = false; m.hp = 0; b.alive--; b.kills++;
    b.run.gold += m.gold; b.gold += m.gold;
    fx(b, { k: 'puff', x: m.x, y: m.y, s: m.size, d: 0.4 });
    if (m.gold > 0 && b.fxOn) fx(b, { k: 'txt', x: m.x, y: m.y + 0.1, s: '+' + m.gold, c: '#f2cf63', d: 0.8 });
    if (d.split) {
      for (let i = 0; i < d.split.n; i++) spawn(b, d.split.into, m.lane, m.y - 0.14 * i, {});
    }
    if (d.explode) {
      const R = d.explode.radius, cx = m.lane + 0.5;
      fx(b, { k: 'boom', x: cx, y: m.y, r: R, d: 0.45 });
      b.shake = 0.25;
      for (const u of b.units) {
        if (!u.alive) continue;
        const dx = u.x - cx, dy = u.y - m.y;
        if (dx * dx + dy * dy <= R * R) hitUnit(b, u, d.explode.dmg * m.pow, 'phys', null, false);
      }
    }
  }

  function leak(b, m) {
    m.alive = false; b.alive--; b.leaks++;
    b.gateHp -= m.gate;
    b.shake = 0.3;
    fx(b, { k: 'leak', x: m.lane + 0.5, y: ROWS, d: 0.7, s: '-' + (m.gate >= 999 ? '성문 붕괴' : m.gate) });
  }

  function hitUnit(b, u, dmg, type, src, melee) {
    if (!u.alive) return;
    const st = u.st;
    const raw = dmg;
    if (type === 'phys') dmg = Math.max(1, dmg - st.armor);
    if (u.wardT > 0) dmg *= 0.75;
    if (b.hasBulwark) {
      const lane = b.laneUnits[u.c];
      for (const f of lane) { if (f.alive) { if (f === u) dmg *= 0.8; break; } }
    }
    u.hp -= dmg; u.hit = 0.15;
    if (b.fxOn) txt(b, u.x, u.y - 0.35, String(Math.round(dmg)), '#ff8d7a');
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
    u.alive = false; u.hp = 0; b.dirty = true;
    fx(b, { k: 'puff', x: u.x, y: u.y, s: 1.2, d: 0.5 });
  }

  /* ───────── 몬스터 행동 ───────── */
  function stepMonster(b, m, dt) {
    const d = m.def;
    if (m.hit > 0) m.hit -= dt;
    if (m.anim > 0) m.anim -= dt;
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
      const dx = m.x - u.x, dy = m.y - u.y, R = u.st.lull.radius;
      if (dx * dx + dy * dy <= R * R) slow = Math.max(slow, u.st.lull.amt);
    }
    let moveMul = 1 - slow;
    if (!m.flying) {
      const r = Math.floor(m.y);
      if (r >= 0 && r < ROWS && b.run.tiles[r][m.lane] === 'swamp') moveMul *= 0.6;
    }
    const tick = dt * (1 - slow);
    m.cd -= tick;

    const tx = m.lane + 0.5 + m.ox;
    if (m.x !== tx) { const dx = tx - m.x, mx = 2.5 * dt; m.x += Math.abs(dx) <= mx ? dx : Math.sign(dx) * mx; }

    if (d.summon && m.y > 0) {
      m.tSummon -= tick;
      if (m.tSummon <= 0) {
        m.tSummon = d.summon.interval;
        if (b.alive < 70) {
          const G = b.run.groundLanes;
          for (let i = 0; i < d.summon.n; i++) {
            let lane = m.lane, y = m.y + 0.3;
            if (d.summon.anyLane) { lane = RD.pick(b.rng, G); y = Math.min(m.y, 1.5); }
            else if (d.boss) { const near = G.filter((l) => Math.abs(l - m.lane) <= 1); lane = RD.pick(b.rng, near); y = m.y - 0.3; }
            const s = spawn(b, d.summon.type, lane, y, { summoned: true });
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
          if (!o.alive || o === m) continue;
          const dx = o.x - m.x, dy = o.y - m.y;
          if (dx * dx + dy * dy > R2) continue;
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
    if (d.bolt && m.y > 0) {
      m.tBolt -= tick;
      if (m.tBolt <= 0) {
        const alive = b.units.filter((u) => u.alive);
        if (alive.length) {
          m.tBolt = d.bolt.interval;
          const u = RD.pick(b.rng, alive);
          b.projs.push({ k: 'bolt', x: m.x, y: m.y, u, dmg: d.bolt.dmg * m.pow, type: 'magic', spd: 7 });
        }
      }
    }
    if (d.breath) {
      m.tBreath -= tick;
      if (m.tBreath <= 0) {
        const R = d.breath.radius, cx = m.lane + 0.5;
        let any = false;
        for (const u of b.units) {
          if (!u.alive) continue;
          const dx = u.x - cx, dy = u.y - m.y;
          if (dx * dx + dy * dy <= R * R) { any = true; hitUnit(b, u, d.breath.dmg * m.pow, 'magic', m, false); }
        }
        if (any) { m.tBreath = d.breath.interval; fx(b, { k: 'boom', x: cx, y: m.y, r: R, d: 0.5 }); }
      }
    }
    if (d.stomp) {
      m.tStomp -= tick;
      if (m.tStomp <= 0) {
        const R = d.stomp.radius, cx = m.lane + 0.5;
        let any = false;
        for (const u of b.units) {
          if (!u.alive) continue;
          const dx = u.x - cx, dy = u.y - m.y;
          if (dx * dx + dy * dy <= R * R) {
            any = true;
            hitUnit(b, u, d.stomp.dmg * m.pow, 'phys', m, false);
            if (u.alive) u.stunT = Math.max(u.stunT, d.stomp.stun);
          }
        }
        if (any) { m.tStomp = d.stomp.interval; b.shake = 0.35; fx(b, { k: 'ring', x: cx, y: m.y, r: R, c: '#d9c9a0', d: 0.5 }); }
      }
    }

    if (b.enraged || m.flying) {
      m.y += m.spd * moveMul * (b.enraged ? 1.8 : 1) * dt;
      if (m.y >= RD.GATE_Y) leak(b, m);
      return;
    }

    if (!m.taunted && !m.boss) {
      for (const g of b.taunters) {
        if (!g.alive) continue;
        const gap = g.y - m.y;
        if (Math.abs(g.c - m.lane) === 1 && gap > 0.2 && gap <= g.st.taunt) {
          m.lane = g.c; m.taunted = true;
          fx(b, { k: 'txt', x: m.x, y: m.y - 0.4, s: '!', c: '#ffd166', d: 0.5 });
          break;
        }
      }
    }

    const lane = b.laneUnits[m.lane];
    let blk = null;
    for (const u of lane) { if (u.alive && u.y - m.y > -0.25) { blk = u; break; } }
    if (blk && d.leap && !m.leaped && blk.y - m.y <= 0.95) {
      m.leaped = true;
      fx(b, { k: 'jump', x: m.x, y: m.y, y2: blk.y + 0.55, d: 0.25 });
      m.y = blk.y + 0.55;
      blk = null;
      for (const u of lane) { if (u.alive && u.y - m.y > -0.25) { blk = u; break; } }
    }
    if (!blk) {
      m.y += m.spd * moveMul * dt;
      if (m.y >= RD.GATE_Y) leak(b, m);
      return;
    }
    const dist = blk.y - m.y;

    if (d.explode && dist <= m.reach + 0.05) { killMonster(b, m, true); return; }

    if (d.standoff) {
      if (d.range && m.cd <= 0) {
        let tgt = null;
        for (const u of lane) {
          if (!u.alive) continue;
          const g = u.y - m.y;
          if (g < -0.25 || g > d.range) continue;
          if (!tgt) tgt = u;
          else if (d.target === 'weakest' && u.hp < tgt.hp) tgt = u;
        }
        if (tgt) {
          m.cd = d.interval; m.anim = 0.15;
          b.projs.push({ k: 'marrow', x: m.x, y: m.y, u: tgt, dmg: m.atk, type: d.dmgType || 'phys', spd: 8 });
        }
      }
      if (dist > d.standoff) m.y += Math.min(m.spd * moveMul * dt, dist - d.standoff);
      else if (dist > m.reach) m.y += Math.min(m.spd * 0.2 * moveMul * dt, dist - m.reach);
      return;
    }

    if (dist > m.reach) { m.y += Math.min(m.spd * moveMul * dt, dist - m.reach); return; }

    if (m.cd <= 0 && m.atk > 0) {
      m.cd = d.interval; m.anim = 0.18;
      let dmg = m.atk, stun = 0;
      if (d.charge && !m.charged) { m.charged = true; dmg = d.charge.dmg * m.pow; stun = d.charge.stun; }
      const by = blk.y, bc = blk.c;
      hitUnit(b, blk, dmg, d.dmgType || 'phys', m, true);
      if (blk.alive) {
        if (stun) blk.stunT = Math.max(blk.stunT, stun);
        if (d.poison) { blk.poisonT = d.poison.dur; blk.poisonDps = d.poison.dps * m.pow; }
      }
      if (d.cleave) {
        fx(b, { k: 'ring', x: bc + 0.5, y: by, r: 1.4, c: '#ff9a6b', d: 0.3 });
        for (const u of b.units) {
          if (u.alive && u !== blk && Math.abs(u.c - bc) === 1 && Math.abs(u.y - by) < 0.6) hitUnit(b, u, dmg * 0.7, 'phys', m, false);
        }
      }
    }
  }

  /* ───────── 유닛 행동 ───────── */
  function stepUnit(b, u, dt) {
    const st = u.st;
    if (u.hit > 0) u.hit -= dt;
    if (u.anim > 0) u.anim -= dt;
    if (u.wardT > 0) u.wardT -= dt;
    if (u.poisonT > 0) {
      u.poisonT -= dt; u.hp -= u.poisonDps * dt;
      if (u.hp <= 0) { unitDown(b, u); if (!u.alive) return; }
    }
    if (st.regen && u.hp < st.maxHp) u.hp = Math.min(st.maxHp, u.hp + st.maxHp * st.regen * dt);
    if (u.stunT > 0) { u.stunT -= dt; return; }
    u.cd -= dt;
    if (u.cd > 0) return;

    if (st.kind === 'melee') {
      let best = null; const hits = [];
      for (const m of b.monsters) {
        if (!m.alive || (m.flying && !st.hitsFlying)) continue;
        const dy = u.y - m.y;
        if (st.whirl) {
          const dx = m.lane - u.c;
          if (Math.abs(dx) <= 1 && dx * dx + dy * dy <= st.range * st.range) hits.push(m);
          continue;
        }
        if (m.lane !== u.c || dy > st.range || dy < -0.9) continue;
        if (st.pierce) hits.push(m); else if (!best || m.y > best.y) best = m;
      }
      if (best) hits.push(best);
      if (!hits.length) return;
      u.cd = st.interval; u.anim = 0.18;
      fx(b, { k: st.whirl ? 'whirl' : st.pierce ? 'thrust' : 'slash', x: u.x, y: u.y, r: st.range, d: 0.2 });
      for (const m of hits) {
        const dealt = hurtMonster(b, m, st.atk, 'phys', null);
        if (st.lifesteal) u.hp = Math.min(st.maxHp, u.hp + dealt * st.lifesteal);
        if (st.knockback && m.alive && !m.boss && !m.elite) m.y -= st.knockback;
      }
      return;
    }

    if (st.kind === 'ranged') {
      let shot = false;
      const lo = st.volley ? u.c - 1 : u.c, hi = st.volley ? u.c + 1 : u.c;
      for (let L = lo; L <= hi; L++) {
        let best = null;
        for (const m of b.monsters) {
          if (!m.alive || m.lane !== L || Math.abs(u.y - m.y) > st.range || m.y < -0.3) continue;
          if (!best) best = m;
          else if (st.prio === 'tough' ? m.hp > best.hp : m.y > best.y) best = m;
        }
        if (best) {
          shot = true;
          b.projs.push({ k: u.cls === 'bard' ? 'note' : 'arrow', x: u.x, y: u.y, m: best, dmg: st.atk, type: 'phys', ranged: true,
            pierceArmor: !!st.pierceArmor, antiAir: st.antiAir || 1, spd: 11 });
        }
      }
      if (shot) { u.cd = st.interval; u.anim = 0.14; }
      return;
    }

    if (st.kind === 'magic') {
      let best = null;
      const R2 = st.range * st.range;
      for (const m of b.monsters) {
        if (!m.alive || m.y < -0.3) continue;
        const dx = m.x - u.x, dy = m.y - u.y;
        if (dx * dx + dy * dy > R2) continue;
        if (!best || m.y > best.y) best = m;
      }
      if (!best) return;
      u.cd = st.interval; u.anim = 0.16;
      b.projs.push({ k: 'orb', x: u.x, y: u.y, m: best, tx: best.x, ty: best.y, dmg: st.atk, type: 'magic', splash: st.splash,
        burn: st.burn || 0, chill: st.chill || null, spd: 7, spec: u.spec });
      return;
    }

    if (st.kind === 'heal') {
      const cands = [];
      for (const v of b.units) {
        if (!v.alive || v.hp >= v.st.maxHp - 0.5) continue;
        if (Math.max(Math.abs(v.c - u.c), Math.abs(v.r - u.r)) <= st.range) cands.push(v);
      }
      if (!cands.length) return;
      u.cd = st.interval; u.anim = 0.16;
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
        fx(b, { k: 'beam', x: u.x, y: u.y, x2: best.x, y2: best.y, c: '#ffe58a', d: 0.25 });
      }
    }
  }

  /* ───────── 투사체 ───────── */
  function stepProjs(b, dt) {
    const ps = b.projs;
    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i];
      let tx, ty;
      if (p.u) { tx = p.u.x; ty = p.u.y; }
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

  /* ───────── 한 틱 ───────── */
  RD.stepBattle = function (b, dt) {
    if (b.over) return;
    b.t += dt;
    if (b.shake > 0) b.shake -= dt;
    while (b.qi < b.queue.length && b.queue[b.qi].t <= b.t) {
      const q = b.queue[b.qi++];
      spawn(b, q.type, q.lane, RD.SPAWN_Y, { elite: q.elite });
    }
    if (!b.enraged && b.t >= T.enrageAt) {
      b.enraged = true;
      fx(b, { k: 'banner', s: '적이 광란합니다!', d: 2 });
    }
    if (b.dirty) reindex(b, false);
    for (let i = 0; i < b.monsters.length; i++) { const m = b.monsters[i]; if (m.alive) stepMonster(b, m, dt); }
    if (b.dirty) reindex(b, false);
    for (const u of b.units) if (u.alive) stepUnit(b, u, dt);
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

// ===== 게임 진행: 상태, 턴, 전투, 원정의 시작과 끝 =====

function newState() {
  S = {
    v: VERSION, at: 0, uid: 1,
    hero: { lvl: 1, xp: 0, pts: 0, str: 0, vit: 0, agi: 0, hp: 0, potions: 3, scrolls: 1 },
    gold: 0, stones: 2,
    equip: { weapon: null, helm: null, armor: null, boots: null, ring: null },
    inv: [], up: { potion: 0, bag: 0 },
    maxFloor: 0, bossFloor: 0,
    st: { kills: 0, bossKills: 0, elites: 0, deaths: 0, runs: 0, turns: 0, enhOk: 0, enhFail: 0, maxEnh: 0, goldEarned: 0, chests: 0, found: [0, 0, 0, 0, 0] },
    ach: {}, run: null, last: null, opt: { sound: true },
  };
  S.equip.weapon = makeItem(1, 0, 'weapon', 'sword');
  S.equip.armor = makeItem(1, 0, 'armor');
  return S;
}

// 저장된 상태를 불러온다(빠진 항목은 기본값으로 채움)
function loadState(o) {
  const d = newState();
  for (const k of ['hero', 'up', 'st', 'opt']) o[k] = Object.assign(d[k], o[k] || {});
  S = Object.assign(d, o);
  if (S.run) updateFov();
  return S;
}

function xpNeed(lvl) { return Math.round(40 * Math.pow(1.18, lvl - 1)); }
function startFloors() {
  const a = [1];
  for (let f = 5; f <= S.bossFloor; f += 5) a.push(f + 1);
  return a;
}
function addGold(g) { S.gold += g; S.st.goldEarned += g; if (S.run) S.run.gold += g; }

function log(text, cls) {
  const r = S.run;
  if (!r) return;
  r.log.push({ t: text, c: cls || '' });
  if (r.log.length > 30) r.log.shift();
}

// ----- 업적 -----
function achValue(key) {
  if (key === 'maxFloor') return S.maxFloor;
  if (key === 'lvl') return S.hero.lvl;
  if (key === 'minEnh') return Math.min(...SLOTS.map(sl => (S.equip[sl] ? S.equip[sl].enh : 0)));
  if (key.startsWith('found')) return S.st.found[+key.slice(5)];
  return S.st[key] || 0;
}
function checkAch() {
  for (const a of ACH) {
    if (S.ach[a.id]) continue;
    if (achValue(a.key) >= a.goal) { S.ach[a.id] = 1; Bus.emit('ach', a); }
  }
}
function claimAch(id) {
  const a = ACH.find(x => x.id === id);
  if (!a || S.ach[id] !== 1) return false;
  S.ach[id] = 2;
  S.gold += a.gold; S.stones += a.stones;
  return true;
}

// ----- 마을: 능력치·상점 -----
function allocStat(k) {
  if (S.hero.pts <= 0 || !['str', 'vit', 'agi'].includes(k)) return false;
  S.hero.pts--; S.hero[k]++;
  return true;
}
function resetCost() { return 40 * S.hero.lvl; }
function resetStats() {
  const h = S.hero, spent = h.str + h.vit + h.agi;
  if (!spent || S.gold < resetCost()) return false;
  S.gold -= resetCost();
  h.pts += spent; h.str = h.vit = h.agi = 0;
  return true;
}
function priceScale() { return Math.pow(scaleF(Math.max(1, S.maxFloor)), 0.9); }
const SHOP = {
  potion: {
    name: '체력 포션', icon: 'potion', desc: '최대 체력의 40%를 회복한다',
    own: () => S.hero.potions + ' / ' + potionCap(),
    price: () => Math.round(10 * priceScale()), can: () => S.hero.potions < potionCap(), buy: () => { S.hero.potions++; },
  },
  scroll: {
    name: '귀환 주문서', icon: 'i_scroll', desc: '던전 어디서든 골드를 잃지 않고 마을로 돌아온다',
    own: () => S.hero.scrolls + ' / 3',
    price: () => Math.round(30 * priceScale()), can: () => S.hero.scrolls < 3, buy: () => { S.hero.scrolls++; },
  },
  stone: {
    name: '강화석', icon: 'i_stone', desc: '장비 강화에 쓰는 재료',
    own: () => String(S.stones),
    price: () => Math.round(22 * priceScale()), can: () => true, buy: () => { S.stones++; },
  },
  upPotion: {
    name: '포션 가방 확장', icon: 'potion', desc: '포션 소지 한도 +1',
    own: () => '단계 ' + S.up.potion + ' / 5',
    price: () => Math.round(150 * Math.pow(2.2, S.up.potion)), can: () => S.up.potion < 5, buy: () => { S.up.potion++; },
  },
  upBag: {
    name: '배낭 확장', icon: 'i_bag', desc: '가방 칸 +6',
    own: () => '단계 ' + S.up.bag + ' / 6',
    price: () => Math.round(120 * Math.pow(2, S.up.bag)), can: () => S.up.bag < 6, buy: () => { S.up.bag++; },
  },
};
function buy(k, n) {
  const it = SHOP[k];
  let done = 0;
  for (let i = 0; i < (n || 1); i++) {
    if (!it.can() || S.gold < it.price()) break;
    S.gold -= it.price(); it.buy(); done++;
  }
  return done;
}

// ----- 원정 시작·층 이동 -----
function startRun(floor) {
  S.hero.hp = heroStats().maxHp;
  S.run = {
    floor: 0, start: floor, deepest: floor, turn: 0, kills: 0, gold: 0, items: [], lvl0: S.hero.lvl,
    cds: {}, guard: 0, poison: 0, face: 1, log: [], map: null, px: 0, py: 0, mons: [], objs: [],
  };
  S.st.runs++;
  enterFloor(floor);
}
function enterFloor(floor) {
  const r = S.run, g = genFloor(floor);
  r.floor = floor; r.map = g.map; r.px = g.px; r.py = g.py; r.mons = g.mons; r.objs = g.objs;
  r.deepest = Math.max(r.deepest, floor);
  r.dead = false;
  if (floor > S.maxFloor) S.maxFloor = floor;
  updateFov();
  log(`지하 ${floor}층. ${themeOf(floor)[0]}의 공기가 차갑다.`, 'sys');
  if (isBossFloor(floor)) log(`이 층 어딘가에 ${bossDef(floor).name}의 기척이 있다.`, 'warn');
  checkAch();
  Bus.emit('floor');
}
function themeOf(floor) { return THEMES[Math.floor((floor - 1) / 5) % THEMES.length]; }
function descend() {
  const r = S.run;
  if (!r || bossAlive()) return false;
  enterFloor(r.floor + 1);
  return true;
}
function bossAlive() { return S.run.mons.some(m => m.boss); }

function endRun(reason) {
  const r = S.run;
  let lost = 0;
  if (reason === 'death') {
    lost = Math.min(S.gold, Math.floor(r.gold * 0.5));
    S.gold -= lost; S.st.deaths++;
  }
  S.last = {
    reason, floor: r.deepest, start: r.start, kills: r.kills, gold: r.gold, lost,
    items: r.items, lvl0: r.lvl0, lvl: S.hero.lvl, killer: r.killer || '', turns: r.turn,
  };
  S.run = null;
  checkAch();
  Bus.emit('runend');
}

// ----- 영웅의 행동 -----
function monAt(x, y) { const ms = S.run.mons; for (let i = 0; i < ms.length; i++) if (ms[i].x === x && ms[i].y === y) return ms[i]; return null; }
function objAt(x, y) { return S.run.objs.find(o => o.x === x && o.y === y) || null; }
function walkable(x, y) { return inMap(x, y) && S.run.map.t[idx(x, y)] === 1; }

function healHero(amt) {
  const st = heroStats(), h = S.hero;
  const n = Math.min(st.maxHp - h.hp, Math.round(amt));
  if (n <= 0) return 0;
  h.hp += n;
  Bus.emit('heal', { n });
  return n;
}

function gainXp(x) {
  const h = S.hero;
  h.xp += x;
  while (h.xp >= xpNeed(h.lvl)) {
    h.xp -= xpNeed(h.lvl); h.lvl++; h.pts += 3;
    healHero(heroStats().maxHp * 0.25);
    log(`레벨 업! Lv.${h.lvl} — 능력치 포인트 3을 얻고 체력을 조금 회복했다.`, 'good');
    Bus.emit('levelup');
  }
}

function gainItem(it) {
  S.inv.push(it);
  S.st.found[it.rar]++;
  if (S.run) S.run.items.push({ n: itemName(it), r: it.rar });
  log(`획득: [${RARITY[it.rar].name}] ${itemName(it)}`, 'r' + it.rar);
  Bus.emit('loot', { it });
}

// 물건을 (x,y) 또는 가장 가까운 빈 바닥에 떨어뜨린다
function dropAt(x, y, o) {
  const r = S.run;
  const b = bfs(x, y, i => r.map.t[i] === 1);
  for (let n = 0; n < b.count; n++) {
    const c = b.order[n], cx = c % MW, cy = (c / MW) | 0;
    if (!objAt(cx, cy)) { o.x = cx; o.y = cy; r.objs.push(o); return; }
  }
}

function heroAttack(m, mult, extra) {
  const r = S.run, st = heroStats();
  r.target = m.id;
  if (m.x !== r.px) r.face = m.x > r.px ? 1 : -1;
  Bus.emit('attack', { x: m.x, y: m.y });
  m.awake = true;
  if (m.dodge && rnd() < m.dodge) { Bus.emit('miss', { x: m.x, y: m.y }); return 0; }
  const crit = rnd() * 100 < st.crit;
  const dmg = Math.max(1, Math.round(st.atk * st.atk / (st.atk + m.def) * mult * (0.9 + rnd() * 0.2) * (crit ? st.critMult : 1)));
  m.hp -= dmg;
  Bus.emit('hit', { id: m.id, x: m.x, y: m.y, dmg, crit });
  const heal = dmg * st.leech / 100 + (extra && extra.drain ? dmg * extra.drain : 0);
  if (heal >= 1) healHero(heal);
  if (m.hp <= 0) killMon(m);
  return dmg;
}

function killMon(m) {
  const r = S.run, st = heroStats(), f = r.floor;
  r.mons.splice(r.mons.indexOf(m), 1);
  r.kills++; S.st.kills++;
  const g = Math.max(1, Math.round(m.gold * (1 + st.goldP / 100)));
  addGold(g);
  log(`${m.name} 처치. 골드 +${g}`, m.boss ? 'good' : '');
  Bus.emit('kill', { id: m.id, x: m.x, y: m.y, boss: !!m.boss });
  if (st.onKill) healHero(st.maxHp * st.onKill / 100);
  const drop = bonus => dropAt(m.x, m.y, { t: 'loot', it: makeItem(f, rollRarity(f, bonus, st.luck)) });
  if (m.boss) {
    S.st.bossKills++;
    const n = 4 + Math.floor(f / 5);
    S.stones += n;
    drop(2);
    if (rnd() < 0.6) drop(1);
    log(`강화석 +${n}. 아래로 내려가는 계단이 열렸다.`, 'good');
    if (f > S.bossFloor) {
      S.bossFloor = f;
      log(`이제 마을에서 지하 ${f + 1}층으로 바로 출발할 수 있다.`, 'good');
      Bus.emit('checkpoint', { floor: f + 1 });
    }
  } else if (m.elite) {
    S.st.elites++; S.stones += 2;
    drop(1);
    log('강화석 +2', 'stone');
  } else {
    if (rnd() < 0.11 * (1 + st.luck / 100)) drop(0);
    if (rnd() < 0.1) { S.stones++; log('강화석 +1', 'stone'); }
    if (rnd() < 0.03) dropAt(m.x, m.y, { t: 'potion' });
  }
  gainXp(Math.max(1, Math.round(m.xp * (1 + st.xpP / 100))));
  checkAch();
}

// 영웅이 올라선 칸의 물건 처리
function stepOn() {
  const r = S.run, o = objAt(r.px, r.py);
  if (!o) return;
  if (o.t === 'loot') {
    if (S.inv.length >= bagCap()) { log('가방이 가득 차서 주울 수 없다. 가방을 정리하자.', 'warn'); return; }
    r.objs.splice(r.objs.indexOf(o), 1);
    gainItem(o.it);
  } else if (o.t === 'potion') {
    if (S.hero.potions >= potionCap()) { log('포션을 더 들 수 없다.', 'warn'); return; }
    r.objs.splice(r.objs.indexOf(o), 1);
    S.hero.potions++;
    log('체력 포션을 주웠다.', 'good');
    Bus.emit('loot', {});
  } else if (o.t === 'chest' && !o.open) {
    o.open = true; S.st.chests++;
    const f = r.floor, g = Math.round((12 + rnd() * 10) * scaleF(f));
    addGold(g);
    let msg = `보물상자를 열었다. 골드 +${g}`;
    if (rnd() < 0.5) { const n = ri(1, 2); S.stones += n; msg += `, 강화석 +${n}`; }
    log(msg, 'good');
    Bus.emit('loot', {});
    if (rnd() < 0.25 && S.hero.potions < potionCap()) { S.hero.potions++; log('상자 안에 체력 포션이 있었다.', 'good'); }
    if (rnd() < 0.65) {
      const it = makeItem(f, rollRarity(f, 1, heroStats().luck));
      if (S.inv.length < bagCap()) gainItem(it);
      else { r.objs.splice(r.objs.indexOf(o), 1); r.objs.push({ t: 'loot', it, x: o.x, y: o.y }); log('가방이 가득 차서 장비를 꺼내지 못했다.', 'warn'); }
    }
    checkAch();
  } else if (o.t === 'fountain' && !o.used) {
    const st = heroStats();
    if (S.hero.hp >= st.maxHp) { log('맑은 샘이다. 다쳤을 때 마시러 오자.', ''); return; }
    o.used = true;
    healHero(st.maxHp * 0.5);
    log('샘물을 마셨다. 체력이 회복된다.', 'good');
  } else if (o.t === 'stairs') {
    if (bossAlive()) log('계단이 봉인되어 있다. 이 층의 보스를 쓰러뜨려야 한다.', 'warn');
    else Bus.emit('stairs');
  }
}

// 이동(적이 있으면 공격). 턴을 썼으면 true
function actMove(dx, dy) {
  const r = S.run;
  if (!r || r.dead) return false;
  const nx = r.px + dx, ny = r.py + dy, m = monAt(nx, ny);
  if (m) { heroAttack(m, 1); return endTurn(); }
  if (!walkable(nx, ny)) return false;
  r.px = nx; r.py = ny;
  if (dx) r.face = dx;
  Bus.emit('move');
  stepOn();
  return endTurn();
}
function actWait() { const r = S.run; if (!r || r.dead) return false; return endTurn(); }

function adjacent(diag) {
  const r = S.run;
  return r.mons.filter(m => {
    const dx = Math.abs(m.x - r.px), dy = Math.abs(m.y - r.py);
    return diag ? Math.max(dx, dy) === 1 : dx + dy === 1;
  });
}
function skillReady(id) {
  const sk = SKILLS.find(s => s.id === id), r = S.run;
  return !!sk && S.hero.lvl >= sk.lvl && !(r.cds[id] > 0);
}
function useSkill(id) {
  const r = S.run;
  if (!r || r.dead || !skillReady(id)) return false;
  const sk = SKILLS.find(s => s.id === id);
  if (id === 'guard') {
    r.guard = 3;
    log('철벽! 3턴 동안 받는 피해가 크게 줄어든다.', 'sys');
  } else if (id === 'whirl') {
    const ts = adjacent(true);
    if (!ts.length) { log('주변에 적이 없다.', ''); return false; }
    log('회전베기!', 'sys');
    Bus.emit('whirl');
    for (const m of ts) heroAttack(m, 1.4);
  } else {
    const ts = adjacent(false);
    if (!ts.length) { log('바로 옆에 적이 없다.', ''); return false; }
    const m = ts.find(x => x.id === r.target) || ts.sort((a, b) => a.hp - b.hp)[0];
    log(sk.name + '!', 'sys');
    if (id === 'smash') heroAttack(m, 2.2);
    else heroAttack(m, 1.8, { drain: 0.4 });
  }
  r.cds[id] = sk.cd + 1;   // 이번 턴 끝에 1 줄어든다
  return endTurn();
}
function usePotion() {
  const r = S.run, h = S.hero, st = heroStats();
  if (!r || r.dead) return false;
  if (h.potions <= 0) { log('포션이 없다.', 'warn'); return false; }
  if (h.hp >= st.maxHp) { log('체력이 이미 가득하다.', ''); return false; }
  h.potions--;
  healHero(st.maxHp * 0.4);
  log('체력 포션을 마셨다.', 'good');
  return endTurn();
}
function useScroll() {
  const r = S.run;
  if (!r || r.dead || S.hero.scrolls <= 0) return false;
  S.hero.scrolls--;
  endRun('return');
  return true;
}

// ----- 적의 행동 -----
function hurtHero(dmg, src) {
  const r = S.run, h = S.hero;
  h.hp -= dmg;
  Bus.emit('hurt', { dmg });
  if (h.hp <= 0) { h.hp = 0; r.dead = true; r.killer = src; }
}
function monAttack(m, mult, st) {
  const r = S.run;
  Bus.emit('monattack', { id: m.id, x: m.x, y: m.y, ranged: Math.abs(m.x - r.px) + Math.abs(m.y - r.py) > 1 });
  if (rnd() * 100 < st.dodge) { Bus.emit('dodge'); return; }
  let dmg = m.atk * m.atk / (m.atk + st.def) * mult * (0.9 + rnd() * 0.2);
  if (r.guard > 0) dmg *= 0.3;
  hurtHero(Math.max(1, Math.round(dmg)), m.name);
  if (m.poison && !r.dead && rnd() < 0.4) {
    if (!r.poison) log(`${m.name}의 독이 퍼진다.`, 'bad');
    r.poison = 4;
  }
}
function freeNear(x, y) {
  const r = S.run;
  for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const nx = x + dx, ny = y + dy;
    if (walkable(nx, ny) && !monAt(nx, ny) && !(nx === r.px && ny === r.py)) return { x: nx, y: ny };
  }
  return null;
}
// 보스 전용 행동. 행동했으면 true
function bossAct(m, dist, st) {
  const r = S.run;
  if (m.charge) {
    m.charge = false; m.cd = 3;
    if (dist === 1) { log(`${m.name}의 강타!`, 'bad'); monAttack(m, 2.4, st); }
    else log(`${m.name}의 강타가 허공을 갈랐다.`, 'good');
    return true;
  }
  if (m.cd > 0) m.cd--;
  if (m.summon && m.hp < m.mhp * m.nextSummon) {
    m.nextSummon -= 0.33;
    let n = 0;
    for (let i = 0; i < 2; i++) {
      const p = freeNear(m.x, m.y);
      if (!p) break;
      const s = makeMon(m.summon, r.floor, p.x, p.y, false);
      s.awake = true; s.xp *= 0.3; s.gold *= 0.3;
      r.mons.push(s); n++;
    }
    if (n) { log(`${josa(m.name, '이', '가')} ${MONSTERS[m.summon].name} ${n}마리를 불러냈다!`, 'warn'); return true; }
  }
  if (m.enrage && !m.enraged && m.hp < m.mhp * 0.4) {
    m.enraged = true; m.atk *= 1.4;
    log(`${josa(m.name, '이', '가')} 분노한다! 공격이 더 거세진다.`, 'warn');
    return true;
  }
  if (dist === 1 && m.cd <= 0) {
    m.charge = true;
    log(`${josa(m.name, '이', '가')} 힘을 모은다! 한 칸 물러나거나 철벽으로 막아라.`, 'warn');
    Bus.emit('charge', { id: m.id });
    return true;
  }
  return false;
}
function monstersAct() {
  const r = S.run, st = heroStats(), t = r.map.t;
  let dmap = null;
  for (const m of r.mons.slice()) {
    if (r.dead) return;
    if (m.hp <= 0) continue;
    if (!m.awake) {
      if (VIS[idx(m.x, m.y)]) {
        m.awake = true;
        Bus.emit('wake', { id: m.id, boss: !!m.boss });
        if (m.boss) log(`${josa(m.name, '이', '가')} 모습을 드러냈다!`, 'warn');
      }
      continue;
    }
    if (m.slow && (r.turn & 1)) continue;
    const dist = Math.abs(r.px - m.x) + Math.abs(r.py - m.y);
    if (m.boss && bossAct(m, dist, st)) continue;
    if (dist === 1) { monAttack(m, 1, st); continue; }
    if (m.range && dist <= m.range && los(t, m.x, m.y, r.px, r.py)) { monAttack(m, 0.8, st); continue; }
    if (m.erratic && rnd() < 0.35) {
      const [dx, dy] = pick(DIRS), nx = m.x + dx, ny = m.y + dy;
      if (walkable(nx, ny) && !monAt(nx, ny) && !(nx === r.px && ny === r.py)) { m.x = nx; m.y = ny; }
      continue;
    }
    if (!dmap) dmap = bfs(r.px, r.py, i => t[i] === 1).dist;
    const cur = dmap[idx(m.x, m.y)];
    if (cur < 0 || cur > 30) continue;
    let bx = 0, by = 0, bd = cur;
    for (const [dx, dy] of DIRS) {
      const nx = m.x + dx, ny = m.y + dy;
      if (!walkable(nx, ny) || monAt(nx, ny) || (nx === r.px && ny === r.py)) continue;
      const d = dmap[idx(nx, ny)];
      if (d >= 0 && (d < bd || (d === bd && bd < cur && rnd() < 0.5))) { bd = d; bx = dx; by = dy; }
    }
    if (bx || by) { m.x += bx; m.y += by; }
  }
}

function endTurn() {
  const r = S.run;
  r.turn++; S.st.turns++;
  updateFov();
  monstersAct();
  if (!r.dead && r.poison > 0) {
    r.poison--;
    hurtHero(Math.max(1, Math.round(heroStats().maxHp * 0.02)), '독');
  }
  if (r.dead) {
    log(`${r.killer}에게 쓰러졌다…`, 'bad');
    endRun('death');
    return true;
  }
  if (r.guard > 0) r.guard--;
  for (const k in r.cds) if (r.cds[k] > 0) r.cds[k]--;
  Bus.emit('turn');
  return true;
}

// ----- 자동 행동: 탐색 버튼과 자동 플레이 테스트가 함께 쓴다 -----
function visibleFoes() { return S.run.mons.filter(m => VIS[idx(m.x, m.y)]); }

// 다음에 할 한 걸음을 정한다.
// kind: 'fight' 적에게 접근/공격, 'move' 탐색 이동, 'stairs' 계단 위(더 할 일 없음), 'none'
function planAuto() {
  const r = S.run, t = r.map.t, seen = r.map.seen, here = idx(r.px, r.py);
  const foes = visibleFoes();
  if (foes.length) {
    const b = bfs(r.px, r.py, i => t[i] === 1 && seen[i]);
    let best = null, bd = 1e9;
    for (const m of foes) { const d = b.dist[idx(m.x, m.y)]; if (d > 0 && d < bd) { bd = d; best = m; } }
    if (best) {
      const s = firstStep(b.prev, here, idx(best.x, best.y));
      if (s) return { kind: 'fight', dx: s[0], dy: s[1], foe: best, dist: bd };
    }
  }
  const occ = new Set(r.mons.map(m => idx(m.x, m.y)));
  const b = bfs(r.px, r.py, i => t[i] === 1 && seen[i] && !occ.has(i));
  const full = S.inv.length >= bagCap(), st = heroStats();
  let goal = -1, gd = 1e9, stairs = -1;
  for (const o of r.objs) {
    const i = idx(o.x, o.y), d = b.dist[i];
    if (o.t === 'stairs') { if (seen[i]) stairs = i; continue; }
    if (!seen[i] || d <= 0) continue;
    const want = o.t === 'loot' ? !full
      : o.t === 'potion' ? S.hero.potions < potionCap()
      : o.t === 'chest' ? !o.open
      : o.t === 'fountain' ? !o.used && S.hero.hp < st.maxHp * 0.6 : false;
    if (want && d < gd) { gd = d; goal = i; }
  }
  if (goal < 0) {
    // 아직 못 본 칸과 맞닿은 가장 가까운 바닥
    for (let n = 1; n < b.count && goal < 0; n++) {
      const c = b.order[n], cx = c % MW, cy = (c / MW) | 0;
      for (const [dx, dy] of DIRS) {
        const nx = cx + dx, ny = cy + dy;
        if (inMap(nx, ny) && !seen[idx(nx, ny)]) { goal = c; break; }
      }
    }
  }
  if (goal < 0 && stairs >= 0) {
    if (stairs === here) return { kind: 'stairs' };
    if (b.dist[stairs] > 0) goal = stairs;
  }
  if (goal < 0) return { kind: 'none' };
  const s = firstStep(b.prev, here, goal);
  return s ? { kind: 'move', dx: s[0], dy: s[1] } : { kind: 'none' };
}

// 지도에서 찍은 칸으로 가는 첫 걸음(이미 본 바닥으로만)
function planTravel(tx, ty) {
  const r = S.run, t = r.map.t, seen = r.map.seen;
  if (!inMap(tx, ty) || !seen[idx(tx, ty)] || t[idx(tx, ty)] !== 1) return null;
  const b = bfs(r.px, r.py, i => t[i] === 1 && seen[i]);
  if (b.dist[idx(tx, ty)] <= 0) return null;
  return firstStep(b.prev, idx(r.px, r.py), idx(tx, ty));
}

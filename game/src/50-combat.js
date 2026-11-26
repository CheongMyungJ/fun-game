/* 해무리뎐 · 싸움: 능력치, 장비, 피해, 떨어지는 물건, 기술, 지킴이 */

/* ----- 장비 ----- */
let gearId = 0;
const BAG_MAX = 40;
function resolveBase(id) {
  const m = /^W(\d+)$/.exec(id);
  if (!m) return id;
  return p.cls ? CLASSES[p.cls].wt + m[1] : null;
}
function makeGear(base, roll) {
  const b = ITEMS[base], it = { id: ++gearId, base: base, plus: 0, af: [] };
  if (roll && b.g > 0) {
    let n = b.g === 1 ? (rand() < 0.6 ? 1 : 0) : b.g === 2 ? 1 + (rand() < 0.35 ? 1 : 0) : 2 + (rand() < 0.3 ? 1 : 0);
    const pool = AFFIX.slice();
    while (n-- > 0 && pool.length) { const a = pool.splice(Math.floor(rand() * pool.length), 1)[0]; it.af.push({ n: a.n, s: a.roll(b.lv) }); }
  }
  return it;
}
function gearName(it) { return it.af.map((a) => a.n + ' ').join('') + ITEMS[it.base].name + (it.plus ? ' +' + it.plus : ''); }
function gearStats(it) {
  const b = ITEMS[it.base], s = {};
  STAT_KEYS.forEach((k) => { let v = b.st[k] || 0; it.af.forEach((a) => { v += a.s[k] || 0; }); if (v) s[k] = v; });
  if (it.plus) {
    if (b.slot === 'w') s.atk = (s.atk || 0) + it.plus * (1 + Math.floor(b.lv / 6));
    else if (b.slot !== 'a') s.hp = (s.hp || 0) + it.plus * (4 + b.lv);
  }
  return s;
}
function statText(it) {
  const s = gearStats(it), out = [];
  STAT_KEYS.forEach((k) => { if (s[k]) out.push(STAT_TXT[k](s[k])); });
  return out.length ? out.join(' · ') : '붙은 힘 없음';
}
function gearIco(it) { const b = ITEMS[it.base || it]; return gearIcon(b.ico[0], b.ico[1], b.ico[2]); }
function sellPrice(it) { const b = ITEMS[it.base]; return Math.round((b.price ? b.price / 4 : (6 + b.lv * 3) * (b.g + 1)) * (1 + it.plus * 0.3)); }
function weaponType() { const w = inv.eq.w; return w ? ITEMS[w.base].wt : 'club'; }
function canWear(it) {
  const b = ITEMS[it.base];
  if (b.lv > p.lv) return b.lv + '레벨부터';
  if (b.cls && b.cls !== p.cls) return CLASSES[b.cls].name + '만';
  return '';
}
function slotOf(it) { const s = ITEMS[it.base].slot; return s === 'a' ? (inv.eq.a1 === it ? 'a1' : inv.eq.a2 === it ? 'a2' : null) : (inv.eq[s] === it ? s : null); }
function equip(it) {
  const b = ITEMS[it.base], worn = slotOf(it);
  if (worn) { if (b.slot === 'w' || b.slot === 'c') return; inv.eq[worn] = null; }
  else {
    if (canWear(it)) return;
    if (b.slot === 'a') inv.eq[!inv.eq.a1 ? 'a1' : !inv.eq.a2 ? 'a2' : 'a1'] = it;
    else inv.eq[b.slot] = it;
  }
  refreshLook(); recalc(); Snd.sfx('equip');
}
function refreshLook() {
  const c = inv.eq.c;
  SPR.player = playerSet(c ? ITEMS[c.base].swap || null : null);
}
function recalc() {
  const st = { atk: 0, hp: 0, mp: 0, crit: 0, def: 0, spd: 0, mv: 0, light: 0 }, sets = {};
  const add = (s) => { for (const k in s) if (st[k] != null) st[k] += s[k]; };
  SLOTS.forEach((sl) => { const it = inv.eq[sl]; if (!it) return; add(gearStats(it)); const b = ITEMS[it.base]; if (b.set) sets[b.set] = (sets[b.set] || 0) + 1; });
  for (const k in sets) { if (sets[k] >= 2) add(SETS[k][2]); if (sets[k] >= 3) add(SETS[k][3]); if (sets[k] >= 5 && SETS[k][5]) add(SETS[k][5]); }
  if (p.mask) add(MASKS[p.mask].st);
  let full = 0;
  for (const k in best) if (best[k] >= BEST_TIERS[2]) full++;
  const C = p.cls ? CLASSES[p.cls] : { hp: 1, mp: 1, atk: 1, defLv: 0.15, crit: 0 };
  const a0 = (5 + (p.lv - 1) * 2.2) * C.atk;
  p.mhp = Math.round((60 + (p.lv - 1) * 16) * C.hp * (br('wall') ? 1.15 : br('drum') ? 1.1 : 1)) + st.hp + full * 3 + (stats.insam || 0) * 3 + (stats.taleHp || 0);
  p.mmp = Math.round((20 + (p.lv - 1) * 6) * C.mp) + st.mp;
  const food = (p.buffs.food_atk2 > 0 ? 1.15 : p.buffs.food_atk > 0 ? 1.1 : 1) * (br('possess') ? 1.125 : 1);
  p.atk = [Math.round((a0 + st.atk) * food), Math.round((a0 * 1.25 + 2 + st.atk) * food)];
  p.critP = 0.08 + (C.crit + st.crit + (p.buffs.food_crit > 0 ? 5 : 0) + ((PALS[inv.pal] && PALS[inv.pal].crit) || 0) + (br('sniper') ? 10 : 0)) / 100;
  p.def = Math.floor(p.lv * C.defLv) + st.def + (p.buffs.guard > 0 ? 4 + Math.floor(p.lv / 2) : 0) + (p.buffs.food_def > 0 ? 4 : 0) + (br('wall') ? Math.floor(p.lv / 4) : 0);
  const cheer = p.buffs.cheer > 0;
  p.atkCdMs = Math.round(WSTYLE[weaponType()].cd * (1 - st.spd / 100) * (cheer ? 0.72 : 1) * (br('dual') ? 0.85 : 1));
  p.moveMs = Math.round(MOVE_MS * (1 - st.mv / 100) * (cheer ? 0.85 : 1));
  skillStats();
  p.light = 34 + st.light * 18;
  p.hp = Math.min(p.hp, p.mhp); p.mp = Math.min(p.mp, p.mmp);
  p.sets = sets; hudDirty = true;
}
function giveGear(it, verb) {
  const b = ITEMS[it.base], gr = GRADES[b.g], fresh = !inv.seen[it.base];
  inv.gear.push(it); inv.seen[it.base] = 1; hudDirty = true;
  floatText(p.fx * TS + 8, p.fy * TS - 44, gearName(it), gr.c, b.g >= 1 ? 24 : 12);
  fx.push({ type: 'got', e: p, ico: gearIco(it), t: 0, d: 1300 });
  log((b.g ? gr.n + ' 장비! ' : '') + it.af.map((a) => a.n + ' ').join('') + eul(b.name) + ' ' + verb + '.' + (fresh ? ' 도감에 올랐다.' : ''), 'g' + b.g);
  Snd.sfx('loot', b.g);
  if (b.g >= 2) { shake = 220; shakeAmp = 2; burst(p.fx * TS + 8, p.fy * TS, 0, 0, 18, [gr.c, '#ffffff'], 1.3); }
  if (!flags.bagHint) { flags.bagHint = 1; log('위쪽 가방 단추를 눌러 입어 보자.', 'sys'); }
  saveSoon();
}
function giveMat(id, n, quiet) {
  inv.mats[id] = (inv.mats[id] || 0) + n;
  if (!quiet) log(MATS[id].name + ' ' + n + '개를 얻었다. 이제 ' + inv.mats[id] + '개.', 'loot');
  storyEvent('have', id); hudDirty = true;
}
function giveUse(id, n, quiet) {
  inv.use[id] = (inv.use[id] || 0) + n;
  if (!quiet) log(USES[id].name + ' ' + n + '개를 얻었다.', 'loot');
  storyEvent('have', id); hudDirty = true;
}
function giveMask(id) {
  if (inv.masks.indexOf(id) >= 0) { giveMat('stone', 3); return; }
  inv.masks.push(id);
  const M = MASKS[id];
  floatText(p.fx * TS + 8, p.fy * TS - 44, M.name, GRADES[M.g].c, 24);
  fx.push({ type: 'got', e: p, ico: SPR.mask[id], t: 0, d: 1600 });
  log('탈을 얻었다! ' + M.name + '. 차림 창의 탈 칸에서 쓸 수 있다.', 'g' + M.g);
  Snd.sfx('loot', 3); shake = 260; shakeAmp = 2;
  saveSoon();
}
function wearMask(id) { p.mask = p.mask === id ? null : id; recalc(); Snd.sfx('equip'); }

/* ----- 바닥에 떨어뜨리기 ----- */
function dropNear(m, it) {
  const spots = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1], [0, 0]];
  it.t = 0; it.x = m.x; it.y = m.y;
  for (const v of spots) {
    const x = m.x + v[0], y = m.y + v[1];
    if (x < 0 || y < 0 || x >= MW || y >= MH || solid[K(x, y)] || items.some((q) => q.x === x && q.y === y)) continue;
    it.x = x; it.y = y; break;
  }
  items.push(it);
}

/* ----- 이펙트 도구 ----- */
function floatText(x, y, text, color, size) { floats.push({ x: x, y: y, text: String(text), color: color, size: size || 12, t: 0, d: 850 }); }
function burst(x, y, dx, dy, n, cols, speed) {
  const aim = Math.atan2(dy, dx), spread = dx || dy ? 1.7 : Math.PI * 2;
  for (let i = 0; i < n; i++) {
    const a = aim + (rand() - 0.5) * spread, v = (0.04 + rand() * 0.07) * (speed || 1);
    parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.02, t: 0, d: 220 + rand() * 200, c: pick(cols), s: rand() < 0.4 ? 2 : 1 });
  }
}
const later = (ms, fn) => fx.push({ type: 'wait', t: 0, d: ms, done: fn });

/* ----- 경험과 레벨 ----- */
const needExp = (lv) => 30 * lv * lv;
const LV_MAX = 70;
function gainExp(n) {
  if (p.lv >= LV_MAX) return;
  n = Math.round(n * expMult());
  p.exp += n;
  floatText(p.fx * TS + 8, p.fy * TS - 12, '+' + n + ' 경험', '#f2c443');
  while (p.exp >= needExp(p.lv) && p.lv < LV_MAX) {
    p.exp -= needExp(p.lv); p.lv++;
    recalc(); p.hp = p.mhp; p.mp = p.mmp;
    fx.push({ type: 'levelup', e: p, t: 0, d: 1100 });
    floatText(p.fx * TS + 8, p.fy * TS - 24, '레벨 업!', '#fff3b0', 24);
    Snd.jingle('lvl');
    log('레벨이 올랐다! 이제 ' + p.lv + '레벨.', 'sys');
    if (p.lv === BRANCH_LV && p.cls) log('서른 고개를 넘었다. 서낭 할미에게 가면 갈래를 고를 수 있다.', 'g2');
    learnNew();
    storyEvent('level', p.lv);
  }
  hudDirty = true;
}

/* ----- 주고받는 피해 ----- */
function rollHit(mult) {
  const crit = rand() < p.critP;
  return [ri(p.atk[0], p.atk[1]) * mult * (crit ? (br('sniper') ? 2 : 1.6) : 1), crit];
}
function hitMob(m, raw, dirv, crit, basic) {
  if (!m || m.hp <= 0) return;
  if (m.def.peace) { if (time - (m.baaT || 0) > 700) { m.baaT = time; floatText(m.fx * TS + 8, m.fy * TS - 10, '매애!', '#ffffff'); } return; }
  if (maskHas('bane') && (m.def.float || m.def.night)) raw *= 1 + MASKS[p.mask].bane;
  if (maskHas('first') && m.hp >= m.mhp) raw *= 1 + MASKS[p.mask].first;
  if (m.markT > time) raw *= 1.25;          // 올가미 표식
  const dmg = Math.max(1, Math.round(raw - m.def.def));
  m.hp -= dmg; m.flash = 140; m.kbx = dirv[0]; m.kby = dirv[1]; m.kbT = 130;
  wake(m); p.lastHit = time; p.idleT = 0;
  const cx = m.fx * TS + 8, cy = m.fy * TS + 14 - Math.min(24, m.def.h) / 2;
  floatText(cx, m.fy * TS - Math.min(30, m.def.h) + 10, crit ? dmg + '!' : dmg, crit ? '#ffd23f' : '#ffffff', 24);
  fx.push({ type: 'impact', x: cx, y: cy, t: 0, d: 190, big: crit });
  burst(cx, cy, dirv[0], dirv[1], crit ? 10 : 6, ['#ffffff', '#fff1a8', '#ffb347'], crit ? 1.3 : 1);
  hitStop = Math.max(hitStop, crit ? 80 : 40); shake = Math.max(shake, crit ? 150 : 90); shakeAmp = crit ? 4 : 2;
  Snd.sfx(crit ? 'crit' : 'hit');
  if (crit && maskHas('critStun') && !m.def.boss) m.stun = Math.max(m.stun, MASKS[p.mask].critStun);
  if (maskHas('venom') && m.hp > 0) venomMob(m, raw);
  if (maskHas('leech') && p.hp < p.mhp && !p.dead) { p.hp = Math.min(p.mhp, p.hp + Math.max(1, Math.round(dmg * MASKS[p.mask].leech))); hudDirty = true; }
  if (basic && p.cls === 'garak') { p.combo = Math.min(comboMax(), p.combo + 1); p.comboT = 6000; hudDirty = true; }
  if (basic && p.buffs.pangut > 0) { const hx = m.x, hy = m.y; later(60, () => hitTiles([[hx + 1, hy], [hx - 1, hy], [hx, hy + 1], [hx, hy - 1]], 0.45)); }
  if (m.hp <= 0) killMob(m);
}
function killMob(m) {
  const def = m.def, cx = m.fx * TS + 8, cy = m.fy * TS + 8;
  if (occ.get(K(m.x, m.y)) === m) occ.delete(K(m.x, m.y));
  const i = mobs.indexOf(m); if (i >= 0) mobs.splice(i, 1);
  if (m.sp) { m.sp.mob = null; m.sp.timer = m.sp.respawn * (0.8 + rand() * 0.4); if (def.elite) eliteDown[m.sp.key] = stats.play; }
  fx.push({ type: 'puff', x: cx, y: cy - 2, t: 0, d: 340 });
  burst(cx, cy - 2, 0, 0, def.big ? 24 : 12, def.col, 1.1);
  Snd.sfx('kill');
  if (def.ai === 'boom') { const t = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) t.push([m.x + dx, m.y + dy]); telegraph(t, Math.round(900 * tgK()), Math.round(ri(def.atk[0], def.atk[1]) * 1.2)); }
  if (def.catch) { log(eul(def.name) + ' 붙잡았다.', 'loot'); if (def.exp) gainExp(def.exp); storyEvent('kill', m.type); return; }
  if (m.summoned) return;
  stats.kills++;
  const first = !best[m.type];
  best[m.type] = (best[m.type] || 0) + 1;
  if (first) log('요괴록에 올랐다: ' + def.name, 'sys');
  else if (BEST_TIERS.indexOf(best[m.type]) > 0) { log('요괴록이 채워졌다: ' + def.name + ' (' + best[m.type] + '마리)', 'sys'); if (best[m.type] === BEST_TIERS[2]) recalc(); }
  const low = def.lv < p.lv - 5 ? 0.3 : 1, boost = diff().gain * (zodiacHour() ? 1.5 : 1) * (blessed('luck') ? 1.2 : 1) * (termIdx() === 0 && def.night ? 1.5 : 1) * (maskHas('luck') ? MASKS[p.mask].luck : 1);
  const gold = Math.round(ri(def.gold[0], def.gold[1]) * (1 + (maskHas('gold') ? MASKS[p.mask].gold : 0)) * (blessed('gold') ? 1.25 : 1));
  items.push({ x: m.x, y: m.y, type: 'coin', amt: gold + Math.round((m.stolen || 0) * 1.5), t: 0 });
  const L = def.loot;
  (L.use || []).forEach((q) => { if (rand() < q[1]) dropNear(m, { type: 'use', use: q[0], amt: 1 }); });
  (L.mats || []).forEach((q) => { if (rand() < q[1] * (q[1] < 1 ? boost : 1)) dropNear(m, { type: 'mat', mat: q[0], amt: q[0] === 'shard' && termIdx() === 12 ? 2 : 1 }); });
  (L.gear || []).forEach((q) => {
    const base = resolveBase(q[0]);
    if (base && rand() < q[1] * boost) { dropNear(m, { type: 'gear', gear: makeGear(base, true) }); Snd.sfx('drop'); }
  });
  if (L.mask && inv.masks.indexOf(L.mask[0]) < 0 && rand() < L.mask[1] * boost) { dropNear(m, { type: 'mask', mask: L.mask[0] }); Snd.sfx('drop'); }
  log(eul(def.name) + ' 물리쳤다.', '');
  gainExp(Math.max(1, Math.round(def.exp * low * diff().gain)));
  storyEvent('kill', m.type); palKill();
  if (def.boss) bossDown(m);
}
const mobRoll = (m) => Math.round(ri(m.def.atk[0], m.def.atk[1]) * (zodiacHour() ? 1.2 : 1) * (m.rage ? 1.15 : 1) * (m.weakT > time ? (m.def.boss ? 0.85 : 0.7) : 1));
function mobAttack(m) {
  m.atkT = 180; m.atkDir = m.x < p.x ? 'right' : m.x > p.x ? 'left' : m.y < p.y ? 'down' : 'up';
  const hp0 = p.hp, roll = Math.round(mobRoll(m) * (m.def.soft || 1));
  hurtPlayer(roll, DIRS[m.atkDir], m);
  if (p.hp >= hp0 || p.dead) return;
  if (m.def.venom) poisonPlayer(Math.round(roll * 0.14), m.def.venom);
  if (m.def.knock) {          // 날려 보낸다
    const v = DIRS[m.atkDir]; let x = p.x, y = p.y;
    for (let i = 0; i < m.def.knock; i++) { if (blocked(x + v[0], y + v[1], p) || portalAt.has(K(x + v[0], y + v[1]))) break; x += v[0]; y += v[1]; }
    if (x !== p.x || y !== p.y) { fx.push({ type: 'dash', x0: p.x, y0: p.y, x1: x, y1: y, t: 0, d: 220 }); place(p, x, y); }
  }
  if (m.def.steal && p.gold > 0) {          // 엽전을 훔쳐 달아난다
    const g = Math.min(p.gold, m.def.lv * 3);
    p.gold -= g; m.stolen = (m.stolen || 0) + g; m.flee = time + 2600; hudDirty = true;
    log(m.name + '가 엽전 ' + g + '닢을 훔쳐 달아난다! 잡으면 덤까지 돌려받는다.', 'warn');
  }
}
function hurtPlayer(raw, d, src) {
  if (p.dead || fade.mode) return;
  raw = skillGuard(raw); if (raw < 0) return;          // 재주넘기 중에는 맞지 않는다
  fishing.on = false;
  if (p.parryT > 0 && src) {          // 받아치기
    p.parryT = 0;
    floatText(p.fx * TS + 8, p.fy * TS - 14, '받아쳤다!', '#bfe0fa', 24);
    Snd.sfx('parry'); shake = 140; shakeAmp = 3;
    if (src.kind === 'mob' && src.hp > 0) { const h = rollHit(2.4); src.stun = Math.max(src.stun, src.def.boss ? 500 : 1200); hitMob(src, h[0], [-d[0], -d[1]], h[1]); }
    return;
  }
  let dmg = Math.max(1, Math.round(raw * defCut() * diff().hurt)); gigHurt();
  if (p.buffs.guard > 0) dmg = Math.max(1, Math.round(dmg * 0.7));
  if (maskHas('ward')) dmg = Math.max(1, Math.round(dmg * (1 - MASKS[p.mask].ward)));
  p.hp -= dmg; p.flash = 140; p.lastHit = time; p.idleT = 0; shake = 160; shakeAmp = 3; hudDirty = true;
  floatText(p.fx * TS + 8, p.fy * TS - 14, '-' + dmg, '#ff7a6b', 24);
  burst(p.fx * TS + 8, p.fy * TS + 4, d[0], d[1], 5, ['#ff8f80', '#ffffff', '#d8503f'], 1);
  Snd.sfx('hurt');
  if (maskHas('thorn') && src && src.kind === 'mob' && src.hp > 0) {          // 되돌려 준다
    const t = Math.max(1, Math.round(dmg * MASKS[p.mask].thorn));
    src.hp -= t; src.flash = 120; floatText(src.fx * TS + 8, src.fy * TS - 8, t, '#ffb347');
    if (src.hp <= 0) killMob(src);
  }
  if (p.hp <= 0) {
    p.hp = 0; p.dead = true; p.deadT = 0; stats.deaths++;
    mobs.forEach((x) => { x.aggro = false; });
    Snd.sfx('die'); Snd.jingle('lose');
    log('눈앞이 캄캄해진다…', 'warn');
  }
}
/* 바닥이 붉어졌다가 터지는 공격. mine 이면 내 기술이라 요괴가 맞는다 */
function telegraph(tiles, delay, dmg, o) {
  o = o || {};
  tiles.forEach((q, i) => {
    const x = q[0], y = q[1];
    if (x < 0 || y < 0 || x >= MW || y >= MH || solid[K(x, y)] === 1) return;
    hazards.push({ x: x, y: y, t: 0, delay: delay, dmg: dmg, mine: !!o.mine, mult: o.mult || 1, slow: o.slow || 0, stun: o.stun || 0, chill: o.chill || 0, after: null });
  });
  if (o.after) hazards.push({ x: -1, y: -1, t: 0, delay: delay, dmg: 0, after: o.after });
}
function updateHazards(dt) {
  for (let i = hazards.length - 1; i >= 0; i--) {
    const h = hazards[i];
    h.t += dt;
    if (h.t < h.delay) continue;
    hazards.splice(i, 1);
    if (h.after) { h.after(); continue; }
    fx.push({ type: 'blast', x: h.x, y: h.y, t: 0, d: 260, mine: h.mine });
    if (h.mine) {
      const m = occ.get(K(h.x, h.y));
      if (m && m.kind === 'mob') { const r = rollHit(h.mult); if (h.slow) m.slow = h.slow; if (h.stun && !m.def.boss) m.stun = h.stun; hitMob(m, r[0], [0, 0], r[1]); }
    } else if (p.x === h.x && p.y === h.y) { hurtPlayer(h.dmg, [0, 0], null); if (h.chill && !p.dead && !(p.dodgeT > 0)) { if (!(p.chill > 0)) log('발이 얼어붙는다. 한동안 걸음이 느려진다.', 'warn'); p.chill = h.chill; } }
  }
}

/* ----- 기본 공격 ----- */
function frontTile() { const d = DIRS[p.dir]; return [p.x + d[0], p.y + d[1]]; }
function trailOf() { const w = inv.eq.w, b = w ? ITEMS[w.base] : null; return b ? b.trail || TRAIL_BY_GRADE[b.g] : 'warm'; }
function bladeOf() { const w = inv.eq.w; return (w && ITEMS[w.base].blade) || ['#7a522d', '#ad7842', '#c9965a']; }
function mobAt(x, y) { const m = occ.get(K(x, y)); return m && m.kind === 'mob' ? m : null; }
function fire(kind, mult, o) {
  const d = DIRS[p.dir], oo = o || {};
  shots.push(Object.assign({ kind: kind, x: (oo.sx != null ? oo.sx : p.x) * TS + 8 + d[0] * 6, y: (oo.sy != null ? oo.sy : p.y) * TS + 4 + d[1] * 6, dx: d[0], dy: d[1],
    left: (oo.range || 5.3) * TS, tx: oo.sx != null ? oo.sx : p.x, ty: oo.sy != null ? oo.sy : p.y, mult: mult, sp: oo.sp || 0.22 }, oo.extra || {}));
}
function tryAttack() {
  if (p.atkCd > 0 || p.moving || p.dead) return;
  const style = WSTYLE[weaponType()], d = DIRS[p.dir], f = frontTile();
  p.atkCd = p.atkCdMs; p.atkT = 190; p.atkDir = p.dir; p.idleT = 0;
  if (style.kind === 'shot') { fire(style.shot, style.mult, { range: style.range + (br('sniper') ? 1 : 0), extra: { basic: true } }); Snd.sfx(style.shot === 'arrow' ? 'toss' : 'bolt'); return; }
  fx.push({ type: 'slash', e: p, dir: p.dir, t: 0, d: 220, trail: trailOf(), blade: bladeOf() });
  Snd.sfx('swing');
  const m = mobAt(f[0], f[1]);
  if (m) {
    const h = rollHit(1); hitMob(m, h[0], d, h[1], true);
    if (br('dual') && rand() < 0.25) later(110, () => { if (m.hp > 0) { const h2 = rollHit(0.8); fx.push({ type: 'slash', e: p, dir: p.dir, t: 0, d: 180, trail: trailOf(), blade: bladeOf() }); hitMob(m, h2[0], d, h2[1], true); } });
  }
  if (style.kind === 'sweep') {
    [[f[0] - d[1], f[1] - d[0]], [f[0] + d[1], f[1] + d[0]]].forEach((q) => { const s = mobAt(q[0], q[1]); if (s) { const h = rollHit(br('drum') ? 1 : 0.6); hitMob(s, h[0], d, h[1], true); } });
  }
}

/* ----- 기술 ----- */
function around(r) { const t = []; for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx || dy) t.push([p.x + dx, p.y + dy]); return t; }
function hitTiles(tiles, mult, o) {
  let n = 0;
  tiles.forEach((q) => { const m = mobAt(q[0], q[1]); if (!m) return; const h = rollHit(mult); if (o && o.stun && !m.def.boss) m.stun = Math.max(m.stun, o.stun); if (o && o.slow) m.slow = o.slow; hitMob(m, h[0], [Math.sign(q[0] - p.x), Math.sign(q[1] - p.y)], h[1]); n++; });
  return n;
}
function nearestMob(range, front) {
  let bestM = null, bd = 99;
  const d = DIRS[p.dir];
  for (const m of mobs) {
    const dd = dist(m, p);
    if (dd > range) continue;
    const ahead = (m.x - p.x) * d[0] + (m.y - p.y) * d[1] > 0 ? -0.5 : 0;
    if (dd + (front ? ahead : 0) < bd) { bd = dd + (front ? ahead : 0); bestM = m; }
  }
  return bestM;
}
const SKILLS = {
  stone: { name: '돌팔매', lv: 2, cls: null, mp: 3, cd: 1100, desc: '바라보는 쪽으로 돌을 던진다. 다섯 칸.',
    use() { p.atkT = 150; p.atkDir = p.dir; fire('stone', 0.9); Snd.sfx('toss'); } },
  spin: { name: '돌개베기', lv: 3, cls: null, mp: 6, cd: 2500, desc: '몸을 돌려 둘레 여덟 칸을 벤다.',
    use() { fx.push({ type: 'spin', e: p, t: 0, d: 400, trail: trailOf() }); shake = Math.max(shake, 120); shakeAmp = 2; Snd.sfx('spin'); hitTiles(around(1), 1.5); } },
  wide: { name: '가로베기', lv: 5, cls: 'kal', mp: 5, cd: 3000, desc: '앞의 세 칸을 크게 벤다.',
    use() {
      const d = DIRS[p.dir], f = frontTile();
      p.atkT = 220; p.atkDir = p.dir;
      fx.push({ type: 'slash', e: p, dir: p.dir, t: 0, d: 260, trail: trailOf(), blade: bladeOf(), wide: true }); Snd.sfx('spin');
      hitTiles([f, [f[0] - d[1], f[1] - d[0]], [f[0] + d[1], f[1] + d[0]], [f[0] + d[0], f[1] + d[1]]], 1.5);
    } },
  parry: { name: '받아치기', lv: 8, cls: 'kal', mp: 6, cd: 8000, desc: '잠깐 자세를 잡는다. 그사이 맞는 공격을 막고 크게 되받아친다.',
    use() { const t = br('wall') ? 2600 : 1300; p.parryT = t; fx.push({ type: 'ring', e: p, t: 0, d: t, col: '#bfe0fa' }); Snd.sfx('equip'); } },
  dash: { name: '돌진', lv: 12, cls: 'kal', mp: 8, cd: 7000, desc: '앞으로 세 칸을 내달려 처음 부딪친 요괴를 벤다.',
    use() {
      const d = DIRS[p.dir]; let x = p.x, y = p.y, target = null;
      for (let i = 0; i < 3; i++) { const nx = x + d[0], ny = y + d[1]; target = mobAt(nx, ny); if (target || blocked(nx, ny, p) || portalAt.has(K(nx, ny))) break; x = nx; y = ny; }
      fx.push({ type: 'dash', x0: p.x, y0: p.y, x1: x, y1: y, t: 0, d: 260 });
      place(p, x, y); onArrive(); Snd.sfx('spin');
      if (target) { const h = rollHit(2); target.stun = Math.max(target.stun, target.def.boss ? 300 : 1000); fx.push({ type: 'slash', e: p, dir: p.dir, t: 0, d: 220, trail: trailOf(), blade: bladeOf() }); hitMob(target, h[0], d, h[1]); }
    } },
  guard: { name: '버티기', lv: 16, cls: 'kal', mp: 10, cd: 25000, desc: '열 숨 동안 방어가 오르고 받는 피해가 줄어든다.',
    use() { p.buffs.guard = 10000; recalc(); fx.push({ type: 'ring', e: p, t: 0, d: 700, col: '#8fb8ff' }); Snd.sfx('gong'); } },
  volley: { name: '세 갈래 화살', lv: 5, cls: 'hwal', mp: 5, cd: 4000, desc: '나란히 세 줄로 화살을 쏜다.',
    use() { const d = DIRS[p.dir]; p.atkT = 160; p.atkDir = p.dir; fire('arrow', 1); [[-d[1], -d[0]], [d[1], d[0]]].forEach((q) => { if (!blocked(p.x + q[0], p.y + q[1], p) || mobAt(p.x + q[0], p.y + q[1])) fire('arrow', 0.9, { sx: p.x + q[0], sy: p.y + q[1] }); }); Snd.sfx('toss'); } },
  trap: { name: '덫 놓기', lv: 8, cls: 'hwal', mp: 6, cd: 8000, desc: '앞 칸에 덫을 놓는다. 밟은 요괴는 크게 다치고 발이 묶인다.',
    use() {
      const f = frontTile();
      if (blocked(f[0], f[1], p) || traps.some((t) => t.x === f[0] && t.y === f[1])) { log('여기에는 덫을 놓을 수 없다.', 'warn'); return false; }
      if (traps.length >= (br('trapper') ? 3 : 2)) traps.shift();
      traps.push({ x: f[0], y: f[1], t: 0 }); Snd.sfx('equip');
    } },
  hawk: { name: '매 부르기', lv: 12, cls: 'hwal', mp: 9, cd: 10000, desc: '매가 여섯 칸 안의 가장 센 요괴를 덮친다.',
    use() {
      let target = null;
      for (const m of mobs) if (dist(m, p) <= 6 && (!target || m.hp > target.hp)) target = m;
      if (!target) { log('매가 덮칠 요괴가 없다.', 'warn'); return false; }
      fx.push({ type: 'hawk', m: target, t: 0, d: 420, done: () => { if (target.hp > 0) { const h = rollHit(2.6); hitMob(target, h[0], [0, 1], h[1]); } } });
      Snd.sfx('hawk');
    } },
  backshot: { name: '뒷걸음 사격', lv: 16, cls: 'hwal', mp: 7, cd: 6000, desc: '두 칸 물러서며 화살을 쏜다.',
    use() {
      const d = DIRS[p.dir]; let x = p.x, y = p.y;
      for (let i = 0; i < 2; i++) { const nx = x - d[0], ny = y - d[1]; if (blocked(nx, ny, p) || portalAt.has(K(nx, ny))) break; x = nx; y = ny; }
      fx.push({ type: 'dash', x0: p.x, y0: p.y, x1: x, y1: y, t: 0, d: 220 });
      place(p, x, y); onArrive(); p.atkT = 160; p.atkDir = p.dir; fire('arrow', 1.7); Snd.sfx('toss');
    } },
  charm: { name: '불부적', lv: 5, cls: 'gut', mp: 6, cd: 2600, desc: '가까운 요괴를 쫓아가는 불부적을 던진다.',
    use() {
      const m = nearestMob(6, true);
      if (!m) { log('부적이 쫓을 요괴가 없다.', 'warn'); return false; }
      p.atkT = 160; p.atkDir = p.dir;
      shots.push({ kind: 'charm', x: p.x * TS + 8, y: p.y * TS + 4, target: m, mult: 1.8, left: 9 * TS, sp: 0.2, dx: 0, dy: 0, tx: -1, ty: -1 });
      if (br('possess')) later(160, () => { if (m.hp > 0) shots.push({ kind: 'charm', x: p.x * TS + 8, y: p.y * TS + 4, target: m, mult: 1.2, left: 9 * TS, sp: 0.2, dx: 0, dy: 0, tx: -1, ty: -1 }); });
      Snd.sfx('bolt');
    } },
  heal: { name: '달램굿', lv: 8, cls: 'gut', mp: 12, cd: 14000, desc: '네 숨에 걸쳐 체력의 삼분의 일 남짓을 채운다.',
    use() { p.buffs.heal = 4000; p.healAcc = 0; fx.push({ type: 'heal', e: p, t: 0, d: 900 }); Snd.sfx('heal'); } },
  spirit: { name: '넋 부르기', lv: 12, cls: 'gut', mp: 14, cd: 30000, desc: '넋이 스무 숨 동안 곁을 떠돌며 요괴를 친다.',
    use() { allies.length = 0; allies.push({ life: br('soothe') ? 40000 : 20000, cd: 500, x: p.fx * TS, y: p.fy * TS - 14 }); Snd.sfx('gong'); } },
  purge: { name: '살풀이', lv: 16, cls: 'gut', mp: 12, cd: 9000, desc: '앞쪽 아홉 칸에 살을 푼다. 맞은 요괴는 느려진다.',
    use() {
      const d = DIRS[p.dir], m = nearestMob(4, true), cx = m ? m.x : p.x + d[0] * 2, cy = m ? m.y : p.y + d[1] * 2, t = [];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) t.push([cx + dx, cy + dy]);
      telegraph(t, 320, 0, { mine: true, mult: 1.6, slow: 3000 }); Snd.sfx('spin');
    } },
  roll: { name: '휘모리', lv: 5, cls: 'garak', mp: 4, cd: 4000, desc: '앞을 세 번 몰아친다. 가락이 둘 쌓인다.',
    use() {
      const d = DIRS[p.dir];
      for (let i = 0; i < 3; i++) later(i * 110, () => { const f = frontTile(), m = mobAt(f[0], f[1]); p.atkT = 120; p.atkDir = p.dir; fx.push({ type: 'slash', e: p, dir: p.dir, t: 0, d: 160, trail: trailOf(), blade: bladeOf() }); Snd.sfx('swing'); if (m) { const h = rollHit(0.65); hitMob(m, h[0], d, h[1]); } });
      p.combo = Math.min(comboMax(), p.combo + 2); p.comboT = 6000;
    } },
  gong: { name: '징 울림', lv: 8, cls: 'garak', mp: 8, cd: 7000, desc: '둘레 두 칸을 울린다. 쌓인 가락만큼 세지고, 맞은 요괴는 잠깐 얼어붙는다.',
    use() { const k = p.combo; p.combo = 0; fx.push({ type: 'spin', e: p, t: 0, d: 480, trail: 'gold', big: true }); shake = 200; shakeAmp = 3; Snd.sfx('gong'); hitTiles(around(br('lead') ? 3 : 2), 1.2 * (1 + 0.18 * k), { stun: 600 }); } },
  cheer: { name: '신명', lv: 12, cls: 'garak', mp: 10, cd: 20000, desc: '여덟 숨 동안 손과 발이 빨라진다.',
    use() { p.buffs.cheer = br('drum') ? 16000 : 8000; recalc(); fx.push({ type: 'levelup', e: p, t: 0, d: 800 }); Snd.sfx('level'); } },
  ribbon: { name: '열두 발 상모', lv: 16, cls: 'garak', mp: 14, cd: 16000, desc: '세 숨 동안 상모를 돌려 둘레 두 칸을 잇달아 친다.',
    use() { p.buffs.ribbon = 3000; p.ribAcc = 0; Snd.sfx('spin'); } }
};
const SKILL_ORDER = ['stone', 'spin', 'wide', 'parry', 'dash', 'guard', 'volley', 'trap', 'hawk', 'backshot', 'charm', 'heal', 'spirit', 'purge', 'roll', 'gong', 'cheer', 'ribbon'];
const knows = (id) => { const s = SKILLS[id]; return p.lv >= s.lv && (!s.cls || s.cls === p.cls); };
/* 새로 익힌 기술은 빈 칸에 알아서 올린다 */
function learnNew() {
  SKILL_ORDER.forEach((id) => {
    if (!knows(id) || p.slots.indexOf(id) >= 0 || flags['sk_' + id]) return;
    flags['sk_' + id] = 1;
    const empty = p.slots.indexOf(null);
    if (empty >= 0) p.slots[empty] = id;
    log('새 기술을 익혔다: ' + SKILLS[id].name + (empty >= 0 ? '. 공격 단추 둘레에 올라갔다.' : ' (차림 창의 기술에서 칸에 올릴 수 있다)'), 'sys');
  });
  hudDirty = true;
}
function useSkill(i) {
  const id = p.slots[i];
  if (!id || p.dead || busy() || fade.mode) return;
  const s = skillOf(id);
  if (!knows(id)) return;
  if (p.cds[id] > 0) return;
  if (p.mp < s.mp) { log('기력이 모자라다.', 'warn'); Snd.sfx('no'); return; }
  if (s.use() === false) return;
  p.mp -= s.mp; p.cds[id] = Math.round(s.cd * (1 - (maskHas('cdr') ? MASKS[p.mask].cdr : 0)) * brCd(id)); p.idleT = 0; hudDirty = true;
}
const healOf = (id) => Math.round((USES[id].heal + p.mhp * USES[id].pct / 100) * (maskHas('feast') ? MASKS[p.mask].feast : 1));          // 먹을 것은 체력이 늘수록 더 많이 채운다
function usePotion(auto) {
  const id = p.potion, u = USES[id];
  if (p.dead || p.potCd > 0 || (!auto && busy())) return;
  if (!(inv.use[id] > 0)) {
    const other = Object.keys(USES).find((k) => inv.use[k] > 0 && !USES[k].keep);
    if (other) { p.potion = other; hudDirty = true; if (!auto) usePotion(false); return; }
    if (!auto) { log('먹을 것이 없다.', 'warn'); Snd.sfx('no'); } return;
  }
  const bk = u.buff ? 'food_' + u.buff.k : '', wantBuff = u.buff && !(p.buffs[bk] > 0);
  if (p.hp >= p.mhp && !wantBuff && !(p.poison > 0 && (id === 'herb' || id === 'tonic'))) { if (!auto) log('지금은 멀쩡하다.', ''); return; }
  inv.use[id]--; p.potCd = p.potMax = 1500 + Math.min(60, u.pct) * 60;
  if (p.poison > 0 && (id === 'herb' || id === 'tonic')) { p.poison = 0; log('독이 풀렸다.', 'loot'); }
  if (u.buff) { p.buffs[bk] = u.buff.ms; recalc(); log(u.name + ' 기운이 돈다. 한동안 ' + u.buff.txt + '.', 'loot'); }
  const heal = Math.min(healOf(id), p.mhp - p.hp); p.hp += heal; hudDirty = true;
  fx.push({ type: 'heal', e: p, t: 0, d: 600 });
  floatText(p.fx * TS + 8, p.fy * TS - 12, '+' + heal, '#8fe28a', 24);
  Snd.sfx('heal');
  if (auto) log('위태로워 ' + eul(u.name) + ' 급히 먹었다. 남은 것 ' + inv.use[id] + '개.', 'loot');
}

/* ----- 지킴이 ----- */
function setupBoss() {
  const B = CUR.boss;
  if (!flags[B.flag]) {
    const m = makeMob(B.mob, B.x, B.y, null);
    m.aggro = true; m.bt = 2200; m.busy = 0;
  } else {
    const id = B.mob + 'N', def = NPCS[id];
    npcs.push(ent({ kind: 'npc', id: id, name: def.name, spr: SPR[def.spr], x: B.x, y: B.y, home: null, roam: 0, think: 0 }));
  }
}
function summon(type, n, near) {
  for (let i = 0; i < n; i++) for (let tries = 0; tries < 20; tries++) {
    const x = near.x + ri(-3, 3), y = near.y + ri(-3, 3);
    if (blocked(x, y)) continue;
    const m = makeMob(type, x, y, null); m.aggro = true; m.summoned = true;
    fx.push({ type: 'puff', x: x * TS + 8, y: y * TS + 6, t: 0, d: 340 });
    break;
  }
}
function lineTiles(m, dir, max, wide) {
  const v = DIRS[dir], t = [];
  let x = m.x, y = m.y, end = [m.x, m.y];
  for (let i = 0; i < max; i++) {
    x += v[0]; y += v[1];
    if (x < 0 || y < 0 || x >= MW || y >= MH || solid[K(x, y)] === 1) break;
    t.push([x, y]); if (wide) { t.push([x - v[1], y - v[0]]); t.push([x + v[1], y + v[0]]); }
    if (!occ.get(K(x, y)) || occ.get(K(x, y)) === p) end = [x, y];
  }
  return { tiles: t, end: end };
}
const BOSS = {
  seo: {
    phase(m, r) {
      if (r < 0.7 && !m.s1) { m.s1 = 1; summon('caverat', 3, m); log('서생원이 방울을 흔들자 굴쥐가 몰려온다!', 'warn'); Snd.sfx('gong'); }
      if (r < 0.4 && !m.s2) { m.s2 = 1; m.rage = true; summon('caverat', 3, m); log('탈이 붉게 달아오른다!', 'warn'); Snd.sfx('gong'); }
    },
    next(m) {
      m.n = (m.n || 0) + 1;
      const fast = (m.rage ? 0.75 : 1) * tgK();
      if (m.n % 3 === 0) {          // 곧게 내달리기
        facePlayer(m);
        const L = lineTiles(m, m.dir, 10, false);
        m.busy = 900 * fast + 300;
        telegraph(L.tiles, 900 * fast, Math.round(mobRoll(m) * 1.5), { after: () => { if (m.hp > 0 && !(L.end[0] === p.x && L.end[1] === p.y)) { fx.push({ type: 'dash', x0: m.x, y0: m.y, x1: L.end[0], y1: L.end[1], t: 0, d: 240 }); place(m, L.end[0], L.end[1]); } Snd.sfx('spin'); } });
        return 3200 * fast;
      }
      const t = [[p.x, p.y]];          // 쌀알 뿌리기
      for (let i = 0; i < (m.rage ? 9 : 6); i++) t.push([p.x + ri(-2, 2), p.y + ri(-2, 2)]);
      m.busy = 500; m.atkT = 300; m.atkDir = m.dir;
      telegraph(t, 950 * fast, Math.round(mobRoll(m) * 1.3));
      Snd.sfx('toss');
      return 2500 * fast;
    }
  },
  ox: {
    phase(m, r) {
      if (r < 0.6 && !m.s1) { m.s1 = 1; summon('hopper', 3, m); log('누렁이의 울음에 메뚜기 떼가 날아든다!', 'warn'); Snd.sfx('gong'); }
      if (r < 0.35 && !m.s2) { m.s2 = 1; m.rage = true; summon('hopper', 3, m); log('탈의 눈이 붉게 탄다!', 'warn'); Snd.sfx('gong'); }
    },
    next(m, r, d) {
      m.n = (m.n || 0) + 1;
      const fast = (m.rage ? 0.75 : 1) * tgK();
      if (m.n % 3 === 1) {          // 들이받기: 세 줄 너비
        facePlayer(m);
        const L = lineTiles(m, m.dir, 12, true);
        m.busy = 1000 * fast + 400;
        telegraph(L.tiles, 1000 * fast, Math.round(mobRoll(m) * 1.6), { after: () => { if (m.hp > 0 && !(L.end[0] === p.x && L.end[1] === p.y)) { fx.push({ type: 'dash', x0: m.x, y0: m.y, x1: L.end[0], y1: L.end[1], t: 0, d: 260 }); place(m, L.end[0], L.end[1]); } shake = 260; shakeAmp = 4; Snd.sfx('thud'); } });
        return 3400 * fast;
      }
      if (m.n % 3 === 2) {          // 발 구르기: 두 겹으로 퍼지는 울림
        const ring = (rr) => { const t = []; for (let dy = -rr; dy <= rr; dy++) for (let dx = -rr; dx <= rr; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) === rr) t.push([m.x + dx, m.y + dy]); return t; };
        m.busy = 1500 * fast;
        telegraph(ring(1), 800 * fast, Math.round(mobRoll(m) * 1.3)); telegraph(ring(2), 1150 * fast, Math.round(mobRoll(m) * 1.3)); telegraph(ring(3), 1500 * fast, Math.round(mobRoll(m) * 1.2), { after: () => { shake = 220; shakeAmp = 4; Snd.sfx('thud'); } });
        return 3600 * fast;
      }
      facePlayer(m);          // 볏단 던지기
      const v = DIRS[m.dir];
      m.busy = 400; m.atkT = 250; m.atkDir = m.dir;
      [0, -1, 1].forEach((o) => shots.push({ foe: true, kind: 'mud', x: (m.x + (v[0] ? 0 : o)) * TS + 8, y: (m.y + (v[1] ? 0 : o)) * TS + 4, dx: v[0], dy: v[1], left: 10 * TS, tx: m.x, ty: m.y, dmg: mobRoll(m), sp: 0.12 }));
      Snd.sfx('toss');
      return 2200 * fast;
    }
  }
};
function bossTick(m, dt) {
  if (p.dead || busy()) return;
  if (m.moving) return;
  const B = BOSS[m.def.boss], r = m.hp / m.mhp, d = dist(m, p);
  B.phase(m, r);
  m.bt -= dt;
  if (m.busy > 0) { m.busy -= dt; return; }
  if (m.bt <= 0) { m.bt = B.next(m, r, d); return; }
  if (d === 1) { facePlayer(m); if (m.cd <= 0 && !p.moving) { m.cd = m.def.atkCd; mobAttack(m); } return; }
  if (m.think <= 0) { m.think = 90; stepToward(m, p.x, p.y, false); }
}
function bossDown(m) {
  const id = m.def.boss, B = CUR.boss, again = !!flags[B.flag];
  mobs.slice().forEach((o) => { if (o.summoned) { o.summoned = true; removeMob(o); } });
  hazards.length = 0; shots.length = 0;
  flags[B.flag] = 1; flags[B.flag + '_day'] = dayNo;
  Snd.jingle('win'); shake = 400; shakeAmp = 4;
  later(900, () => bossScene(id, again, m.x, m.y));
}

/* ----- 살펴보기와 말 걸기 ----- */
function interact() {
  if (dlg.open) { advance(); return true; }
  if (fishing.on) { fishPull(); return true; }
  if (p.dead || p.moving || fade.mode) return false;
  const f = frontTile(), e = occ.get(K(f[0], f[1]));
  if (e && e.kind === 'npc') { npcTalk(e); return true; }
  if (f[0] < 0 || f[1] < 0 || f[0] >= MW || f[1] >= MH) return false;
  const look = lookAt.get(K(f[0], f[1]));
  if (!look && MAP[f[1]][f[0]] === '~') {
    if (flags.rod) startFish(f[0], f[1]); else say('물가', ['물이 맑다. 낚싯대가 있으면 낚시를 할 수 있겠다.']);
    return true;
  }
  if (!look) return false;
  const act = look[2];
  if (act === 'pray') say(look[0], look[1], () => {
    if (p.mp < p.mmp) { p.mp = p.mmp; hudDirty = true; Snd.sfx('heal'); log('기력이 차올랐다.', 'loot'); }
    if (flags.town_shrine && flags.blessDay !== dayNo) { flags.blessDay = dayNo; flags.bless = pick(Object.keys(BLESS)); Snd.sfx('level'); log('오늘의 복을 받았다 · ' + BLESS[flags.bless], 'g2'); saveSoon(); }
  });
  else if (act === 'board') openBoard();
  else if (act === 'chest') openChest(look[3], look[4]);
  else if (act === 'node') pickNode(look[3]);
  else if (act === 'home') homeUse();
  else if (act === 'travel') travelMenu(look);
  else if (act === 'plot') plotUse(look[3]);
  else if (act === 'gig') spotUse(look[3]);
  else say(look[0], look[1]);
  return true;
}
function openChest(ch, o) {
  if (opened[ch.id]) { say('궤짝', ['빈 궤짝이다.']); return; }
  opened[ch.id] = 1; o.spr = SPR.chest[1]; Snd.sfx('loot', 1);
  if (ch.gold) { p.gold += ch.gold; log('궤짝에서 엽전 ' + ch.gold + '닢이 나왔다.', 'loot'); }
  for (const k in ch.mats || {}) giveMat(k, ch.mats[k]);
  for (const k in ch.use || {}) giveUse(k, ch.use[k]);
  const cg = ch.gear && resolveBase(ch.gear);
  if (cg) giveGear(makeGear(cg, true), '궤짝에서 꺼냈다');
  hudDirty = true; saveSoon();
}
function pickNode(n) {
  if (!n.ready) { log('아직 덜 자랐다.', ''); return; }
  n.ready = false; n.t = 90000 + rand() * 60000; n.o.spr = SPR.node[1];
  const amt = rand() < 0.25 ? 2 : 1;
  giveUse('herb', amt, true); log('약초 ' + amt + '뿌리를 캤다.', 'loot'); Snd.sfx('herb');
  fx.push({ type: 'heal', e: p, t: 0, d: 500 });
}

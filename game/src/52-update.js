/* 해무리뎐 · 매 프레임 갱신 */

const keys = { dirs: [], attack: false };
let tapDir = null, lastDeny = -9999;
function currentDir() { return keys.dirs.length ? keys.dirs[keys.dirs.length - 1] : null; }

const canTake = (it) => !(it.type === 'gear' && inv.gear.length >= BAG_MAX);
function takeItem(it) {
  const i = items.indexOf(it);
  if (i < 0) return;
  items.splice(i, 1);
  if (maskHas('twice') && (it.type === 'coin' || it.type === 'mat') && rand() < MASKS[p.mask].twice) { it.amt *= 2; floatText(p.fx * TS + 8, p.fy * TS - 26, '곱절!', '#ffd23f'); }
  if (it.type === 'coin') { p.gold += it.amt; Snd.sfx('coin'); log('엽전 ' + it.amt + '닢을 주웠다.', 'loot'); }
  else if (it.type === 'use') { giveUse(it.use, it.amt, true); Snd.sfx('herb'); log(eul(USES[it.use].name) + ' 주웠다.', 'loot'); }
  else if (it.type === 'mat') { giveMat(it.mat, it.amt, true); Snd.sfx('herb'); log(MATS[it.mat].name + ' ' + (it.amt > 1 ? it.amt + '개를' : '하나를') + ' 주웠다. 이제 ' + inv.mats[it.mat] + '개.', 'loot'); }
  else if (it.type === 'mask') giveMask(it.mask);
  else giveGear(it.gear, '주웠다');
  hudDirty = true;
}
function onArrive() {
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    if (it.x !== p.x || it.y !== p.y) continue;
    if (!canTake(it)) { if (time - lastDeny > 2000) { lastDeny = time; log('가방이 가득 찼다. 대장간에서 팔거나 정리하자.', 'warn'); } continue; }
    takeItem(it);
  }
  const pt = portalAt.get(K(p.x, p.y));
  if (pt && !fade.mode) { if (pt.deep) deepGo(pt); else travel(pt.to, pt.tx, pt.ty, pt.dir); }
}
function tryStep(dir) {
  const d = DIRS[dir], nx = p.x + d[0], ny = p.y + d[1];
  const pt = nx >= 0 && ny >= 0 && nx < MW && ny < MH ? portalAt.get(K(nx, ny)) : null;
  const why = !pt ? '' : pt.need && !flags[pt.need] ? pt.deny : pt.lock ? pt.lock() : '';
  if (why) {
    p.dir = dir;
    if (time - lastDeny > 2500) { lastDeny = time; say(CUR.name, [why]); }
    return;
  }
  const mud = !CUR.cave && (MAP[p.y][p.x] === 'u' || (MAP[ny] && MAP[ny][nx] === 'u'));
  if (startMove(p, dir, Math.round(p.moveMs * (p.chill > 0 ? 1.5 : 1) * (mud ? 1.7 : 1) * gigSpeed()))) { p.idleT = 0; if (mud && time - lastMud > 600) { lastMud = time; Snd.sfx('splash'); } }
}
let lastMud = 0;
/* 얼음 위에서는 막힐 때까지 미끄러진다 */
function slideOn() {
  if (CUR.cave || p.dead || fade.mode || p.moving || MAP[p.y][p.x] !== 'i') return;
  if (startMove(p, p.dir, 85)) { if (time - lastMud > 300) { lastMud = time; Snd.sfx('slide'); } }
}
function respawn() {
  const H = MAPDEFS[p.home] && MAPDEFS[p.home].respawn ? MAPDEFS[p.home] : MAPDEFS.solme, lost = Math.floor(p.gold * 0.08);
  p.dead = false; p.gold -= lost; p.buffs = {}; p.parryT = 0; p.combo = 0; p.poison = 0; p.chill = 0;
  recalc(); p.hp = p.mhp; p.mp = p.mmp;
  loadMap(H.id, H.respawn[0], H.respawn[1], 'down');
  fade.mode = 'in'; fade.t = 0; fade.d = 500;
  log('정신을 차려 보니 주막 앞이다.' + (lost ? ' 엽전 ' + lost + '닢이 주머니에서 빠졌다.' : ''), 'sys');
  hudDirty = true; saveSoon();
}
function updatePlayer(dt) {
  p.atkCd -= dt; p.potCd = Math.max(0, p.potCd - dt);
  for (const k in p.cds) if (p.cds[k] > 0) p.cds[k] = Math.max(0, p.cds[k] - dt);
  p.atkT = Math.max(0, p.atkT - dt); p.flash = Math.max(0, p.flash - dt); p.parryT = Math.max(0, p.parryT - dt);
  if (p.combo > 0) { p.comboT -= dt; if (p.comboT <= 0) { p.combo = 0; hudDirty = true; } }
  let changed = false;
  for (const k in p.buffs) if (p.buffs[k] > 0) { p.buffs[k] -= dt; if (p.buffs[k] <= 0) { p.buffs[k] = 0; changed = true; } }
  if (changed) recalc();
  if (p.dead) { p.deadT += dt; if (p.deadT > 2400) respawn(); return; }
  if (p.buffs.heal > 0) { p.healAcc += dt; if (p.healAcc >= 500) { p.healAcc -= 500; p.hp = Math.min(p.mhp, p.hp + Math.ceil(p.mhp * (br('soothe') ? 0.0675 : 0.045))); hudDirty = true; } }
  skillTick(dt);
  if (p.buffs.ribbon > 0) {
    p.ribAcc += dt;
    if (p.ribAcc >= 400) { p.ribAcc -= 400; fx.push({ type: 'spin', e: p, t: 0, d: 380, trail: 'gold', big: true }); Snd.sfx('swing'); hitTiles(around(2), 0.55); }
  }
  if (p.buffs.storm > 0) {
    p.stormAcc += dt;
    if (p.stormAcc >= 300) { p.stormAcc -= 300; fx.push({ type: 'spin', e: p, t: 0, d: 300, trail: trailOf() }); Snd.sfx('swing'); hitTiles(around(1), 0.8); }
  }
  if (tickMove(p, dt)) { onArrive(); gigArrive(); slideOn(); }
  const busyNow = busy() || !!fade.mode;
  if (!p.moving && !busyNow) {
    const d = tapDir || currentDir();
    tapDir = null;
    if (d) { fishing.on = false; tryStep(d); } else p.idleT += dt;
  }
  if (keys.attack && !busyNow) tryAttack();
  if (settings.autoHerb && p.hp > 0 && p.hp <= p.mhp * 0.34 && p.potCd <= 0) usePotion(true);
}
function updateShots(dt) {
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i], step = dt * s.sp;
    let gone = false;
    if (s.kind === 'charm') {          // 요괴를 쫓아가는 부적
      const m = s.target;
      if (!m || m.hp <= 0) gone = true;
      else {
        const tx = m.fx * TS + 8, ty = m.fy * TS + 4, dd = Math.hypot(tx - s.x, ty - s.y);
        if (dd < 7) { const h = rollHit(s.mult); hitMob(m, h[0], [Math.sign(tx - p.fx * TS - 8), 0], h[1]); gone = true; }
        else { s.x += (tx - s.x) / dd * step; s.y += (ty - s.y) / dd * step; s.left -= step; if (s.left <= 0) gone = true; }
      }
      if (gone) shots.splice(i, 1);
      continue;
    }
    s.x += s.dx * step; s.y += s.dy * step; s.left -= step;
    const tx = Math.floor(s.x / TS), ty = Math.floor((s.y + 4) / TS);
    gone = s.left <= 0;
    if (tx !== s.tx || ty !== s.ty) {
      s.tx = tx; s.ty = ty;
      const out = tx < 0 || ty < 0 || tx >= MW || ty >= MH, e = out ? null : occ.get(K(tx, ty));
      const wall = out || (solid[K(tx, ty)] === 1 && MAP[ty][tx] !== '~') || solid[K(tx, ty)] === 2;
      if (s.foe) {
        if (e === p) { const hp0 = p.hp; hurtPlayer(s.dmg, [s.dx, s.dy], null); if (s.venom && p.hp < hp0) poisonPlayer(Math.round(s.dmg * 0.2), s.venom); gone = true; }
        else if (wall) gone = true;
      } else if (e && e.kind === 'mob') { const h = rollHit(s.mult); hitMob(e, h[0], [s.dx, s.dy], h[1], !!s.basic); gone = true; }
      else if (wall || (e && e.kind === 'npc')) { gone = true; fx.push({ type: 'puff', x: s.x, y: s.y, t: 0, d: 220 }); Snd.sfx('thud'); }
    }
    if (gone) shots.splice(i, 1);
  }
}
function updateAllies(dt) {
  for (let i = allies.length - 1; i >= 0; i--) {
    const a = allies[i];
    a.life -= dt; a.cd -= dt;
    a.x += (p.fx * TS - 12 - a.x) * 0.08; a.y += (p.fy * TS - 14 - a.y) * 0.08;
    if (a.life <= 0) { fx.push({ type: 'puff', x: a.x + 8, y: a.y, t: 0, d: 300 }); allies.splice(i, 1); continue; }
    if (a.cd > 0) continue;
    let target = null, bd = 5;
    for (const m of mobs) { const d = dist(m, p); if (d < bd && (m.aggro || m.def.sight)) { bd = d; target = m; } }
    if (!target) continue;
    a.cd = a.rate || 1200;
    fx.push({ type: 'zap', x0: a.x + 8, y0: a.y, x1: target.fx * TS + 8, y1: target.fy * TS + 6, t: 0, d: 180 });
    const tx = target.x, ty = target.y, h = rollHit(a.mult || 0.6); hitMob(target, h[0], [0, 0], h[1]); Snd.sfx('bolt');
    if (a.splash) hitTiles([[tx + 1, ty], [tx - 1, ty], [tx, ty + 1], [tx, ty - 1]], a.splash);
  }
}
function updateTraps() {
  for (let i = traps.length - 1; i >= 0; i--) {
    const t = traps[i], m = mobAt(t.x, t.y);
    if (!m) continue;
    traps.splice(i, 1);
    const h = rollHit(br('trapper') ? 3 : 2); m.root = m.def.boss ? 800 : 2500; hitMob(m, h[0], [0, 0], h[1]); Snd.sfx('thud');
    fx.push({ type: 'blast', x: t.x, y: t.y, t: 0, d: 260, mine: true });
  }
}
function nightFlip(night) {
  Snd.setMood(moodNow()); timeLabels();
  (CUR.npcs || []).forEach((q) => {
    if (q[4] !== 'night') return;
    const has = npcs.find((n) => n.id === q[0]), def = NPCS[q[0]];
    if (night && !has && (!def.when || def.when()) && !occ.get(K(q[1], q[2]))) npcs.push(ent({ kind: 'npc', id: q[0], name: def.name, spr: SPR[def.spr], x: q[1], y: q[2], home: null, roam: 0, think: 0 }));
    else if (!night && has) { if (occ.get(K(has.x, has.y)) === has) occ.delete(K(has.x, has.y)); npcs.splice(npcs.indexOf(has), 1); fx.push({ type: 'puff', x: has.x * TS + 8, y: has.y * TS + 6, t: 0, d: 340 }); }
  });
  if (CUR.dark != null) return;
  if (night) log('밤이 깊었다. 들판에 푸른 불빛이 떠다닌다.', 'sys'); else log('닭이 울자 도깨비불이 스러졌다.', 'sys');
}
let regenT = 0, wasNight = null, wasHour = -1, saveT = 0;
function update(dt) {
  time += dt; stats.play += dt;
  clock += dt * HOUR_PER_MS;
  if (clock >= 24) { clock -= 24; newDay(); }
  const night = isNight();
  if (night !== wasNight) { const first = wasNight === null; wasNight = night; if (!first) nightFlip(night); }
  if (sijin() !== wasHour) { wasHour = sijin(); if (zodiacHour()) log(ANIMALS[wasHour] + '의 시간이다. 이 고을 요괴가 사나워지고, 귀한 것이 더 잘 나온다.', 'sys'); }
  tickFade(dt);
  if (dlg.open) tickDialog(dt);
  updatePlayer(dt); updateStatus(dt); updateFish(dt); updatePal(dt); updateSsi(dt); updateYut(dt); updateLife(dt); gigTick(dt); musicTick(dt);
  npcs.forEach((n) => updateNpc(n, dt));
  if (!busy() && !fade.mode) {
    for (let i = mobs.length - 1; i >= 0; i--) updateMob(mobs[i], dt);
    updateShots(dt); updateHazards(dt); updateAllies(dt); updateTraps(); updateSpawns(dt);
  }
  regenT += dt;
  if (regenT > 1600) {
    regenT = 0;
    if (!p.dead) {
      if (p.mp < p.mmp) { p.mp = Math.min(p.mmp, p.mp + 1 + (maskHas('mpRegen') ? 1 : 0) + (br('soothe') ? 2 : 0) + Math.floor(p.mmp / 60)); hudDirty = true; }
      if (p.hp < p.mhp && maskHas('regen')) { p.hp = Math.min(p.mhp, p.hp + Math.ceil(p.mhp * 0.015)); hudDirty = true; }
      if (p.hp < p.mhp && time - p.lastHit > 5000) { p.hp = Math.min(p.mhp, p.hp + Math.max(2, Math.ceil(p.mhp * (inSafe(p.x, p.y) ? 0.08 : 0.04)))); hudDirty = true; }
    }
  }
  for (let i = fx.length - 1; i >= 0; i--) { const f = fx[i]; f.t += dt; if (f.t >= f.d) { fx.splice(i, 1); if (f.done) f.done(); } }
  for (let i = floats.length - 1; i >= 0; i--) { floats[i].t += dt; if (floats[i].t >= floats[i].d) floats.splice(i, 1); }
  for (let i = parts.length - 1; i >= 0; i--) {
    const q = parts[i];
    q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 0.00025 * dt;
    if (q.t >= q.d) parts.splice(i, 1);
  }
  items.forEach((it) => { it.t += dt; });
  shake = Math.max(0, shake - dt);
  if (hudDirty) hud();
  slotsUpdate(); mainIcon();
  saveT += dt;
  if (saveT > 20000) { saveT = 0; saveGame(false); }
}

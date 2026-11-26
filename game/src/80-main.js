/* 해무리뎐 · 루프, 입력, 시작 */

let paused = true, last = 0;
function loop(ts) {
  requestAnimationFrame(loop);
  const dt = Math.min(50, ts - last || 16); last = ts;
  if (!paused && !titleOpen) {
    if (hitStop > 0) hitStop -= dt; else update(dt);
    Snd.tick();
  }
  draw();
}
function setPaused(v) {
  if (titleOpen) return;
  if (v && !paused) saveGame(true);
  paused = v;
  el.pause.hidden = !v;
  if (v) { keys.dirs.length = 0; keys.attack = false; tapDir = null; stickDrop(); Snd.suspend(); }
  else { Snd.resume(); el.view.focus({ preventScroll: true }); }
}
function startGame(save) {
  if (save) applySave(save); else { resetState(); loadMap('solme', MAPDEFS.solme.start[0], MAPDEFS.solme.start[1], 'down'); }
  titleOpen = false; el.title.hidden = true;
  wasNight = isNight(); wasHour = sijin();
  hud(); slotSig = ''; hudDirty = true;
  paused = true; setPaused(false);
  Snd.setMood(moodNow());
  banner(CUR.name, CUR.region);
  if (!save) {
    log('솔메 마을 · 동지 지난 이튿날 아침', 'sys');
    log(TOUCH ? '왼쪽 아래를 밀어 걷고, 큰 단추로 말을 걸거나 공격합니다.' : '방향키로 걷고, Space로 말을 걸거나 공격합니다.', 'sys');
  } else log('이어서 시작한다 · ' + CUR.name + ' · ' + dayNo + '째 날', 'sys');
}

function press(k, key) {
  if (titleOpen) return;
  if (paused) { if (k === 'a') setPaused(false); return; }
  if (k.indexOf('menu') === 0) {
    const tab = +k.slice(4);
    if (win.open && win.kind === 'menu' && win.tab === tab) closeWin();
    else if (win.open && win.kind === 'menu') { win.tab = tab; win.note = ''; renderWin(); }
    else { closeWin(); openWin('menu', tab); }
    return;
  }
  if (ssi.on) { if (k === 'a') ssiPress(); return; }
  if (yut.on) { if (k === 'a') yutPress(); return; }
  if (k === 'esc') { closeWin(); return; }
  if (win.open) { if (key) { if (DIRS[k]) winMove(k); else if (k === 'a') winAct(); } return; }
  if (dlg.open) {
    if (dlg.opts) {
      if (!key) return;
      if (k === 'up' || k === 'down') { dlg.sel = clamp(dlg.sel + (k === 'down' ? 1 : -1), 0, dlg.opts.length - 1); markOpt(); }
      else if (k === 'a') pickOpt(dlg.sel);
    } else if (k === 'a') advance();
    return;
  }
  if (DIRS[k]) { if (keys.dirs.indexOf(k) < 0) keys.dirs.push(k); tapDir = k; }
  else if (k === 'a') { if (!interact()) { keys.attack = true; tryAttack(); } }
  else if (k[0] === 's') useSkill(+k[1]);
  else if (k === 'pot') usePotion(false);
}
function release(k) {
  if (DIRS[k]) { const i = keys.dirs.indexOf(k); if (i >= 0) keys.dirs.splice(i, 1); }
  else if (k === 'a') keys.attack = false;
}
const KEYMAP = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Space: 'a', Enter: 'a',
  Digit1: 's0', Digit2: 's1', Digit3: 's2', Digit4: 's3', Digit5: 's4', Digit6: 's5', KeyF: 'pot',
  KeyI: 'menu0', KeyK: 'menu1', KeyT: 'menu2', KeyQ: 'menu3', KeyB: 'menu4', KeyM: 'menu5', Escape: 'esc'
};
window.addEventListener('keydown', (ev) => {
  if (ev.target && ev.target.tagName === 'TEXTAREA') return;
  const k = KEYMAP[ev.code];
  if (!k) return;
  ev.preventDefault();
  if (!ev.repeat) press(k, true);
});
window.addEventListener('keyup', (ev) => { const k = KEYMAP[ev.code]; if (k) release(k); });
el.pause.addEventListener('click', () => setPaused(false));
el.dialog.addEventListener('click', (ev) => { if (dlg.open && !dlg.opts && ev.target.tagName !== 'BUTTON') advance(); });
all('[data-k]').forEach((b) => {
  const k = b.getAttribute('data-k');
  const down = (ev) => { ev.preventDefault(); b.classList.add('on'); press(k); };
  const up = (ev) => { ev.preventDefault(); b.classList.remove('on'); release(k); };
  b.addEventListener('pointerdown', down);
  b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
  b.addEventListener('contextmenu', (ev) => ev.preventDefault());
});

/* 조이스틱: 왼쪽 자리 어디를 눌러도 그 자리에 생긴다. 칸 이동이라 네 방향 가운데 하나로 읽는다 */
const stick = { id: null, cx: 0, cy: 0, dir: null };
function stickSet(dir) {
  if (dir === stick.dir) return;
  if (stick.dir) release(stick.dir);
  stick.dir = dir;
  if (dir) press(dir);
}
function stickDrop() {
  stick.id = null; stickSet(null);
  el.knob.style.transform = ''; el.stick.style.left = ''; el.stick.style.top = '';
  el.stick.classList.remove('on');
}
function stickMove(ev) {
  if (ev.pointerId !== stick.id) return;
  ev.preventDefault();
  const dx = ev.clientX - stick.cx, dy = ev.clientY - stick.cy, d = Math.hypot(dx, dy), k = d > 38 ? 38 / d : 1;
  el.knob.style.transform = 'translate(' + (dx * k).toFixed(1) + 'px,' + (dy * k).toFixed(1) + 'px)';
  let dir = null;
  if (d > 12) {
    const ax = Math.abs(dx), ay = Math.abs(dy), wasH = stick.dir === 'left' || stick.dir === 'right', wasV = stick.dir === 'up' || stick.dir === 'down';
    const hor = wasH ? ax * 1.3 >= ay : wasV ? ax > ay * 1.3 : ax >= ay;
    dir = hor ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
  }
  stickSet(dir);
}
el.zone.addEventListener('pointerdown', (ev) => {
  ev.preventDefault();
  if (stick.id !== null) return;
  stick.id = ev.pointerId;
  try { el.zone.setPointerCapture(ev.pointerId); } catch (e) { /* 캡처가 안 되어도 pointermove는 온다 */ }
  const r = el.zone.getBoundingClientRect(), R = el.stick.offsetWidth / 2;
  stick.cx = clamp(ev.clientX, r.left + Math.min(R, r.width / 2), r.right - Math.min(R, r.width / 2));
  stick.cy = clamp(ev.clientY, r.top + Math.min(R, r.height / 2), r.bottom - Math.min(R, r.height / 2));
  el.stick.style.left = (stick.cx - r.left) + 'px'; el.stick.style.top = (stick.cy - r.top) + 'px';
  el.stick.classList.add('on');
  stickMove(ev);
});
el.zone.addEventListener('pointermove', stickMove);
['pointerup', 'pointercancel', 'lostpointercapture'].forEach((n) => el.zone.addEventListener(n, (ev) => { if (ev.pointerId === stick.id) stickDrop(); }));
el.zone.addEventListener('contextmenu', (ev) => ev.preventDefault());

el.menuBtn.addEventListener('click', () => press('menu0'));
el.sndBtn.addEventListener('click', () => { Snd.toggle(); sndLabel(); });
el.winClose.addEventListener('click', closeWin);
document.addEventListener('visibilitychange', () => { if (document.hidden && !titleOpen) setPaused(true); });
window.addEventListener('pagehide', () => { if (!titleOpen) saveGame(true); });
let rz = 0;
window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(resize, 120); });

/* ----- 시작 화면 ----- */
(function boot() {
  const cont = $('btn-cont'), fresh = $('btn-new'), note = $('title-note');
  let save = readLocal(), sure = false;
  resetState();
  loadMap('solme', MAPDEFS.solme.start[0], MAPDEFS.solme.start[1], 'down');
  sndLabel();
  const show = () => {
    cont.hidden = !save;
    if (save) cont.textContent = '이어 하기 · ' + save.p.lv + '레벨 · ' + (save.p.map === 'deep' ? '도깨비 굴' : MAPDEFS[save.p.map] ? MAPDEFS[save.p.map].name : '솔메 마을');
    note.textContent = cloudNote() + '.';
  };
  show();
  Snd.setMood('title');
  cont.addEventListener('click', () => { Snd.resume(); startGame(save); });
  fresh.addEventListener('click', () => {
    if (save && !sure) { sure = true; fresh.textContent = '정말 새로 시작 · 지금 진행은 지워진다'; return; }
    Snd.resume(); startGame(null);
  });
  initCloud().then((cloud) => {
    if (!titleOpen) return;
    if (cloud && (!save || cloud.at > save.at + 1000)) save = cloud;
    show();
  });
  resize();
  const fontDone = () => { fontReady = true; draw(); };
  if (document.fonts && document.fonts.load) document.fonts.load('12px Galmuri11').then(fontDone, fontDone); else fontDone();
  requestAnimationFrame(loop);
})();

/* 점검과 시험에 쓰는 창구 */
window.HMR = { p: p, inv: inv, flags: flags, Q: Q, best: best, mobs: mobs, items: items, npcs: npcs, snd: Snd, maps: MAPDEFS, ITEMS: ITEMS, MOBS: MOBS, SKILLS: SKILLS,
  cur: () => CUR, solid: () => solid, go: (id, x, y) => loadMap(id, x, y, 'down'), tp: (x, y) => place(p, x, y), giveGear: (b) => giveGear(makeGear(b, true), '받았다'), giveMat: giveMat, giveUse: giveUse, giveMask: giveMask, RIDDLES: RIDDLES, REGIONS: REGIONS, QUESTS: QUESTS, MASKS: MASKS, TALES: TALES, BRANCH: BRANCH, MASK_SKILL: MASK_SKILL, SETS: SETS, RECIPES: RECIPES, yut: yut,
  setFlag: setFlag, gainExp: gainExp, recalc: recalc, pickClass: pickClass, setClock: (h) => { clock = h; }, save: () => saveGame(false), snapshot: snapshot, paused: () => paused, win: win, dlg: dlg, press: press, release: release,
  x: { hitMob: hitMob, killMob: killMob, useSkill: useSkill, openWin: openWin, closeWin: closeWin, npcTalk: npcTalk, interact: interact, travel: travel, qStart: qStart, makeMob: makeMob, applySave: applySave, advance: advance, pickOpt: pickOpt, update: update, draw: draw, usePotion: usePotion, equip: equip, wearMask: wearMask, renderWin: renderWin, todayBounties: todayBounties, startGame: startGame, tryAttack: tryAttack, questText: questText, resize: resize, yutStart: yutStart, updateYut: updateYut, newDay: newDay, sleepToMorning: sleepToMorning, plotUse: plotUse, homeUse: homeUse, palJoin: palJoin, ssiStart: ssiStart, ssiPress: ssiPress, buildTown: buildTown, refreshSeason: refreshSeason, enterDeep: enterDeep, buildDeep: buildDeep, genDeep: genDeep, updateFish: updateFish, startFish: startFish, fishPull: fishPull, rushTo: rushTo }, deep: deep, fishing: fishing, SPR: SPR, ssi: ssi, pal: pal, TOWN: TOWN, day: () => dayNo, setDay: (d) => { dayNo = d; }, term: () => TERMS[termIdx()], season: season, stats: stats, opened: opened, BOSS: BOSS };
Object.assign(window.HMR, { pace: pace, ground: () => ground, objects: objects, gig: gig, GIGS: GIGS, DIFF: DIFF, settings: settings, NPCS: NPCS });
Object.assign(window.HMR.x, { gigArrive: gigArrive, tap: (d) => { tapDir = d; }, spotUse: spotUse, interact: interact, makeMob: makeMob });

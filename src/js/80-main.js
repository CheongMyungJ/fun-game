// ===== 시작과 입력 =====
let autoT = 0, holdT = 0, lastKey = 0;
const DMAP = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] };

function stopAuto() { clearTimeout(autoT); autoT = 0; }
function stopHold() { clearInterval(holdT); holdT = 0; }
function hideModal() { UI.modal = null; $('#modal').hidden = true; }

// 플레이어의 한 행동을 실행하고 화면을 갱신한다.
// passing: 자동 이동 중 계단을 그냥 지나칠 때(계단 창을 띄우지 않음)
function cmd(fn, passing) {
  if (!S || !S.run || UI.modal) return false;
  const took = fn();
  if (!S.run) { runEnded(); return took; }
  renderDungeon(); kick(); Store.touch();
  if (UI.pendingStairs) {
    UI.pendingStairs = false;
    if (!passing) { stopAuto(); stopHold(); stairsModal(); }
  }
  return took;
}
function step(dx, dy, passing) { return cmd(() => actMove(dx, dy), passing); }

function runEnded() {
  stopAuto(); stopHold(); hideModal();
  UI.pendingStairs = false; UI.tab = 'go';
  Store.save(true);
  show('town');
  resultModal();
  sfx(S.last.reason === 'death' ? 'fail' : 'ok');
}

// 탐색 버튼: 적이 없으면 계속 걷고, 적이 보이면 누를 때마다 한 번씩 행동
function autoStep(first) {
  autoT = 0;
  if (!S.run || UI.modal) return;
  const p = planAuto();
  if (p.kind === 'fight') { if (first) step(p.dx, p.dy); return; }
  if (p.kind === 'stairs') { stairsModal(); return; }   // 다 둘러보고 계단에 도착
  if (p.kind === 'none') { if (first) { log('더 둘러볼 곳이 없다.', ''); renderDungeon(); } return; }
  const hp = S.hero.hp;
  step(p.dx, p.dy, true);
  if (!S.run || UI.modal || S.hero.hp < hp || visibleFoes().length) return;
  autoT = setTimeout(autoStep, 60);
}

// 지도를 눌러 이동: 옆 칸이면 한 걸음(적이면 공격), 멀면 그곳까지 걸어간다
function travelTo(tx, ty) {
  stopAuto();
  const r = S.run;
  if (!r || UI.modal) return;
  const d = Math.abs(tx - r.px) + Math.abs(ty - r.py);
  if (d === 0) { const o = objAt(tx, ty); if (o && o.t === 'stairs' && !bossAlive()) stairsModal(); else cmd(actWait); return; }
  const foes0 = visibleFoes().length;
  const go = () => {
    autoT = 0;
    if (!S.run || UI.modal) return;
    const s = planTravel(tx, ty);
    if (!s) return;
    const nx = S.run.px + s[0], ny = S.run.py + s[1];
    const hp = S.hero.hp, fight = !!monAt(nx, ny);
    if (!step(s[0], s[1], nx !== tx || ny !== ty) || fight) return;
    if (!S.run || UI.modal || S.hero.hp < hp || visibleFoes().length > foes0) return;
    if (S.run.px === tx && S.run.py === ty) return;
    autoT = setTimeout(go, 60);
  };
  go();
}

function enterGame() {
  UI.confirmNew = false;
  checkAch();
  show(S.run ? 'dungeon' : 'town');
}
function backFromItem() { if (UI.modalFrom === 'bag') bagModal(); else closeModal(); }

// 버튼(data-act)마다 할 일
const ACT = {
  // 타이틀
  continue() { const b = Store.best(); if (b) { loadState(JSON.parse(JSON.stringify(b))); enterGame(); } },
  new() { if (Store.best()) { UI.confirmNew = true; renderTitle(); } else ACT['new-yes'](); },
  'new-yes'() { newState(); Store.save(true); enterGame(); },
  'new-no'() { UI.confirmNew = false; renderTitle(); },
  // 마을
  tab(d) { UI.tab = d.tab; UI.forgeMsg = null; renderTown(); $('#town-body').scrollTop = 0; },
  sound() { S.opt.sound = !S.opt.sound; sfx('pick'); changed(); },
  stat(d) { if (allocStat(d.k)) { sfx('pick'); changed(); } },
  'reset-stats'() { if (resetStats()) changed(); },
  floor(d) { UI.startFloor = +d.f; UI.floorPicked = true; renderTown(); },
  go() { startRun(UI.startFloor); Store.save(true); show('dungeon'); sfx('step'); },
  // 장비
  item(d) { itemModal(d.id); },
  equip(d) { if (equipItem(d.id)) { sfx('pick'); Store.touch(); backFromItem(); } },
  sell(d) { const g = sellItem(d.id); if (g) { toast(`판매: 골드 +${fmt(g)}`); sfx('pick'); Store.touch(); backFromItem(); } },
  dismantle(d) { const n = dismantleItem(d.id); if (n) { toast(`분해: 강화석 +${n}`); sfx('pick'); Store.touch(); backFromItem(); } },
  lock(d) { const it = findItem(d.id); if (it) { it.lock = !it.lock; Store.touch(); itemModal(d.id); } },
  'to-forge'(d) { UI.forgeId = +d.id; UI.forgeMsg = null; UI.tab = 'forge'; closeModal(); $('#town-body').scrollTop = 0; },
  bulk(d) {
    const sell = d.mode === 'sell', res = bulk(sell ? 'sell' : 'dis', +d.r);
    if (!res.n) return;
    toast(sell ? `${res.n}개 판매: 골드 +${fmt(res.total)}` : `${res.n}개 분해: 강화석 +${res.total}`);
    sfx('pick'); changed();
  },
  // 대장간
  'forge-pick'(d) { UI.forgeId = +d.id; UI.forgeMsg = null; renderTown(); $('#town-body').scrollTop = 0; },
  enhance() {
    const res = enhance(UI.forgeId);
    if (!res || res.err) return;
    UI.forgeMsg = res.ok ? { ok: true, text: `강화 성공! ${itemName(res.it)}` } : { ok: false, text: '강화 실패… 다음 성공 확률이 오릅니다.' };
    sfx(res.ok ? ([5, 10, 15].includes(res.it.enh) ? 'big' : 'ok') : 'fail');
    changed();
  },
  transfer(d) {
    const res = transfer(UI.forgeId, d.id);
    if (!res || !res.ok) return;
    UI.forgeId = res.it.id;
    UI.forgeMsg = { ok: true, text: `계승 완료: ${itemName(res.it)}` };
    sfx('ok'); changed();
  },
  // 상점·업적
  buy(d) { if (buy(d.k, +d.n || 1)) { sfx('pick'); changed(); } },
  claim(d) { if (claimAch(d.id)) { sfx('ok'); changed(); } },
  // 던전
  mv(d, el, e) { if (e && e.detail === 0) { stopAuto(); step(DMAP[d.d][0], DMAP[d.d][1]); } },   // 키보드로 누른 경우(터치·마우스는 pointerdown 에서 처리)
  wait() { stopAuto(); cmd(actWait); },
  skill(d) { stopAuto(); cmd(() => useSkill(d.id)); },
  potion() { stopAuto(); cmd(usePotion); },
  auto() { if (autoT) stopAuto(); else autoStep(true); },
  bag() { stopAuto(); bagModal(); },
  scroll() { if (S.run && useScroll()) runEnded(); },
  descend() { hideModal(); if (descend()) { Store.save(true); renderDungeon(); kick(); sfx('step'); } },
  return() { hideModal(); endRun('return'); runEnded(); },
  close() { if (UI.modal === 'item' && UI.modalFrom === 'bag') bagModal(); else closeModal(); },
};

// 게임 로직의 알림을 화면 효과로
function onBus(type, d) {
  const r = S.run;
  switch (type) {
    case 'stairs': UI.pendingStairs = true; break;
    case 'attack': lunge('hero', r.px, r.py, d.x, d.y); break;
    case 'hit': fxNum(d.x, d.y, d.dmg, d.crit ? 'crit' : 'dmg'); flash(d.id); sfx(d.crit ? 'crit' : 'hit'); break;
    case 'miss': fxNum(d.x, d.y, '빗나감', 'miss'); break;
    case 'monattack':
      if (d.ranged) R.fx.push({ type: 'shot', x: d.x, y: d.y, x2: r.px, y2: r.py, t0: performance.now(), dur: 220 });
      else lunge(d.id, d.x, d.y, r.px, r.py);
      break;
    case 'hurt': fxNum(r.px, r.py, '-' + d.dmg, 'hurt'); flash('hero'); R.shakeUntil = performance.now() + 140; sfx('hurt'); break;
    case 'dodge': fxNum(r.px, r.py, '회피', 'miss'); break;
    case 'heal': fxNum(r.px, r.py, '+' + d.n, 'heal'); break;
    case 'kill': R.fx.push({ type: 'puff', x: d.x, y: d.y, t0: performance.now(), dur: 300 }); if (d.boss) { toast('보스 처치!', 'gold'); sfx('big'); } break;
    case 'whirl': R.fx.push({ type: 'ring', x: r.px, y: r.py, t0: performance.now(), dur: 260 }); break;
    case 'wake': if (d.boss) sfx('warn'); break;
    case 'charge': sfx('warn'); break;
    case 'levelup': toast(`레벨 업! Lv.${S.hero.lvl}`, 'gold'); sfx('lvl'); break;
    case 'loot': sfx('pick'); if (d.it && d.it.rar >= 3) toast(`<span class="r${d.it.rar} rc">${RARITY[d.it.rar].name} 장비 획득: ${esc(itemName(d.it))}</span>`); break;
    case 'ach': toast(`업적 달성: ${d.name}`, 'gold'); break;
    case 'checkpoint': UI.floorPicked = false; toast(`지하 ${d.floor}층 출발 지점이 열렸다`, 'gold'); break;
    case 'floor': R.ent.clear(); R.fx.length = 0; break;
  }
}

function onKey(e) {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const c = e.code;
  if (UI.modal) {
    if (c === 'Escape') { e.preventDefault(); if (UI.modal === 'stairs' || UI.modal === 'result') closeModal(); else ACT.close(); }
    return;
  }
  if (UI.screen !== 'dungeon' || !S || !S.run) return;
  const mv = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' }[c];
  if (mv) {
    e.preventDefault();
    const now = performance.now();
    if (e.repeat && now - lastKey < 90) return;   // 키를 누르고 있을 때 너무 빨리 걷지 않게
    lastKey = now;
    stopAuto(); step(DMAP[mv][0], DMAP[mv][1]);
  } else if (c === 'Space' || c === 'Period') { e.preventDefault(); if (!e.repeat) ACT.wait(); }
  else if (/^Digit[1-4]$/.test(c)) { if (!e.repeat) ACT.skill({ id: SKILLS[+c.slice(5) - 1].id }); }
  else if (c === 'KeyQ') { if (!e.repeat) ACT.potion(); }
  else if (c === 'KeyE') { if (!e.repeat) ACT.auto(); }
  else if (c === 'KeyB' || c === 'KeyI') ACT.bag();
}

function bind() {
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    const fn = ACT[el.dataset.act];
    if (fn) fn(el.dataset, el, e);
  });
  // 방향 버튼은 누르고 있으면 계속 걷는다
  const pad = $('.dpad');
  pad.addEventListener('pointerdown', e => {
    const b = e.target.closest('[data-d]');
    if (!b) return;
    e.preventDefault();
    const [dx, dy] = DMAP[b.dataset.d];
    stopAuto(); stopHold();
    step(dx, dy);
    holdT = setInterval(() => step(dx, dy), 150);
  });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) pad.addEventListener(ev, stopHold);
  pad.addEventListener('contextmenu', e => e.preventDefault());
  window.addEventListener('blur', stopHold);
  R.cv.addEventListener('click', e => { const [x, y] = tileAt(e.clientX, e.clientY); travelTo(x, y); });
  $('#modal').addEventListener('click', e => { if (e.target.id === 'modal' && UI.modal !== 'stairs' && UI.modal !== 'result') ACT.close(); });
  window.addEventListener('resize', () => { if (UI.screen === 'dungeon') { fitCanvas(); kick(); } });
  document.addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { stopHold(); stopAuto(); Store.save(true); } });
}

function drawTitleArt() {
  const c = $('#title-art'), g = c.getContext('2d');
  ['slime', 'skeleton', 'hero', 'chest', 'dragon'].forEach((k, i) => g.drawImage(k === 'slime' || k === 'skeleton' ? SPR[k] : k === 'dragon' ? SPR_FLIP[k] : SPR[k], i * 12, 0));
}

function boot(hot) {
  buildSprites(); initRender(); bind(); drawTitleArt();
  $('#h-gico').src = ICON.i_gold; $('#h-sico').src = ICON.i_stone;
  Bus.on(onBus);
  Store.local = Store.readLocal();
  const cloud = Store.init();
  if (hot && hot.save) {
    // 페이지가 새 버전으로 바뀌어도 하던 자리에서 이어간다
    try { loadState(JSON.parse(hot.save)); enterGame(); return; } catch (e) { S = null; }
  }
  show('title');
  cloud.then(() => { if (UI.screen === 'title') renderTitle(); });
  setTimeout(() => { if (Store.cloud === 'checking') { Store.cloud = 'off'; if (UI.screen === 'title') renderTitle(); } }, 8000);
}

// 주소 끝에 #debug 를 붙이면 콘솔에서 상태를 들여다볼 수 있다(테스트용)
if (location.hash === '#debug') window.__abyss = { state: () => S, ui: UI, act: ACT, store: Store, autoOn: () => !!autoT, planAuto, heroStats, power, makeItem, refresh };

const HOT = window.claude && window.claude.hot;
try { if (HOT && HOT.snapshot) HOT.snapshot(() => (S ? { save: JSON.stringify(S) } : {})); } catch (e) { /* 미지원 환경 */ }
if (HOT && HOT.ready) HOT.ready(boot); else boot((HOT && HOT.data) || {});

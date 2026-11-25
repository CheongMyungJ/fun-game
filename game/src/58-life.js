/* 해무리뎐 · 살림: 철과 명절, 마을 일, 내 집과 텃밭, 길동무, 도깨비 놀이 */

inv.farm = [null, null, null, null, null, null];
inv.pals = {}; inv.pal = null;

/* ----- 철과 날 ----- */
function leafSet() { return CUR.snow ? SPR.leafiesSnow : CUR.seasonal ? SPR.leafSeason[season()] : CUR.leaf ? SPR.leafSeason[CUR.leaf] : SPR.leafies; }
function groundKey() { return CUR.id + (CUR.seasonal ? ':' + season() : ''); }
function refreshSeason() {
  if (!CUR || !CUR.seasonal) return;
  GR = SEASON_GRASS[season()];
  const gk = groundKey();
  if (!groundCache[gk]) groundCache[gk] = [buildGround(0), buildGround(1)];
  ground = groundCache[gk];
  const set = leafSet();
  objects.forEach((o) => { if (o.leaf != null) o.spr = set[o.leaf]; });
}
function newDay() {
  const t0 = termIdx(), s0 = season();
  dayNo++;
  const t = termIdx();
  if (t === t0) { log('새 날이 밝았다. 관아 방에 새 의뢰가 붙었을 것이다.', 'sys'); return; }
  log('새 날이 밝았다 · ' + TERMS[t] + ' 절기에 들었다.', 'sys');
  if (season() !== s0) { log(SEASON_NAMES[season()] + '이 왔다.', 'sys'); refreshSeason(); }
  const ev = SEASON_EV[t];
  if (ev) log('이 절기의 밤에는 ' + ev.where + '에 ' + MOBS[ev.mob].name + '가 나타난다고 한다.', 'g2');
  const f = fest();
  if (f) { log('명절이다 · ' + f.name + '. ' + f.note + ' 주막에서 명절 음식을 나눠 준다.', 'g2'); banner(f.name, '명절'); Snd.sfx('gong'); }
}
function sleepToMorning() {
  Snd.jingle('rest');
  const late = clock > 12;
  clock = 6.2;
  if (late) newDay();
  p.hp = p.mhp; p.mp = p.mmp; hudDirty = true;
  fade.mode = 'in'; fade.t = 0; fade.d = 900;
  log('푹 자고 일어났다. 닭이 운다.', 'loot'); Snd.sfx('heal'); saveSoon();
}
function dayLine() {
  const t = termIdx(), f = fest();
  return '오늘은 ' + TERMS[t] + ' ' + ((dayNo - 1) % TERM_LEN + 1) + '째 날 · ' + SEASON_NAMES[season()] + (f ? ' · 명절 ' + f.name : '') + (SEASON_EV[t] ? ' · 밤에 ' + SEASON_EV[t].where + '에 ' + MOBS[SEASON_EV[t].mob].name : '') + (flags.blessDay === dayNo ? ' · ' + BLESS[flags.bless] : '');
}
const expMult = () => 1 + (flags.town_school ? 0.05 : 0) + (blessed('exp') ? 0.1 : 0) + ((p.mask && MASKS[p.mask].exp) || 0);

/* ----- 마을 일 ----- */
function applyTown() {
  const rows = SOLME_BASE.slice();
  Object.keys(LOTS).forEach((k) => {
    if (!flags['town_' + k]) return;
    const q = LOTS[k];
    for (let j = 0; j < 2; j++) rows[q[1] + j] = rows[q[1] + j].slice(0, q[0]) + 'HHH' + rows[q[1] + j].slice(q[0] + 3);
  });
  MAPDEFS.solme.rows = rows;
  Object.keys(groundCache).forEach((k) => { if (k.indexOf('solme') === 0) delete groundCache[k]; });
}
function buildTown(t) {
  for (const k in t.need) inv.mats[k] -= t.need[k];
  p.gold -= t.gold; flags['town_' + t.id] = 1;
  Snd.sfx('forge'); log(t.name + ' · 다 지었다!', 'g2');
  closeWin();
  if (LOTS[t.id]) {
    applyTown();
    if (CUR.id === 'solme') { const x = p.x, y = p.y; loadMap('solme', x, y, p.dir); if (solid[K(x, y)]) place(p, MAPDEFS.solme.respawn[0], MAPDEFS.solme.respawn[1]); }
  }
  banner(t.name, '솔메 마을에 새로 섰다'); hudDirty = true; saveSoon();
}
function rowsTown() {
  const rows = [{ text: '엽전과 재료를 내면 솔메에 새 집이 선다. 지은 것 ' + TOWN.filter((t) => flags['town_' + t.id]).length + '/' + TOWN.length + '.' }];
  TOWN.forEach((t) => {
    const done = !!flags['town_' + t.id], open = t.open();
    const ok = open && !done && p.gold >= t.gold && Object.keys(t.need).every((k) => (inv.mats[k] || 0) >= t.need[k]);
    const cost = Object.keys(t.need).map((k) => MATS[k].name + ' ' + (inv.mats[k] || 0) + '/' + t.need[k]).join(', ') + ' · ' + t.gold + '닢';
    rows.push({ title: t.name + (done ? ' (다 지음)' : ''), g: done ? 1 : 0, sub: t.desc + (done ? '' : ' · ' + (open ? cost : t.lock + '에 의논할 수 있다')),
      acts: done ? [] : [{ label: '짓기', dis: !ok, act: () => buildTown(t) }], on: done, dim: !open });
  });
  return rows;
}

/* ----- 내 집과 텃밭 ----- */
const plotObjs = [];
function plotStage(i) {
  const pl = inv.farm[i];
  if (!pl || !CROPS[pl.crop]) return -1;
  const k = (stats.play - pl.at) / CROPS[pl.crop].ms;
  return k >= 1 ? 3 : k >= 0.6 ? 2 : k >= 0.25 ? 1 : 0;
}
function plotSprite(i) { const st = plotStage(i); return st < 0 ? SPR.crop.none : SPR.crop[inv.farm[i].crop][st]; }
function townObjects() {
  plotObjs.length = 0;
  if (!flags.town_home) return;
  lookAt.set(K(LOTS.home[0] + 1, LOTS.home[1] + 1), ['내 집', [], 'home']);
  PLOTS.forEach((q, i) => { const k = K(q[0], q[1]); solid[k] = 1; plotObjs.push(addObj(plotSprite(i), q[0], q[1], 0, 0)); lookAt.set(k, ['텃밭', [], 'plot', i]); });
}
function homeUse() {
  const opts = [{ t: '쉬어 간다 (기운을 다 채운다)', f: () => { p.hp = p.mhp; p.mp = p.mmp; hudDirty = true; fx.push({ type: 'heal', e: p, t: 0, d: 600 }); Snd.sfx('heal'); log('아랫목에서 쉬고 기운이 가득 찼다.', 'loot'); } }];
  if (isNight()) opts.push({ t: '아침까지 잔다', f: sleepToMorning });
  opts.push({ t: '나간다', f: null });
  choose('내 집', '아랫목이 따뜻하다. 텃밭 ' + inv.farm.filter(Boolean).length + '고랑에 무언가 자라고 있다.', opts);
}
function plotUse(i) {
  const pl = inv.farm[i];
  if (!pl) {
    const seeds = Object.keys(CROPS).filter((k) => inv.mats['seed_' + k] > 0);
    if (!seeds.length) { say('텃밭', ['빈 고랑이다. 뿌릴 씨앗이 없다.', '누렁들의 농부 만석이 씨앗을 판다.']); return; }
    choose('텃밭', '빈 고랑이다. 무엇을 심을까.', seeds.map((k) => ({ t: CROPS[k].name + ' · 씨앗 ' + inv.mats['seed_' + k] + '개 · ' + Math.round(CROPS[k].ms / 60000) + '분', f: () => {
      inv.mats['seed_' + k]--; inv.farm[i] = { crop: k, at: stats.play };
      if (plotObjs[i]) plotObjs[i].spr = plotSprite(i);
      Snd.sfx('herb'); log(CROPS[k].name + ' 씨앗을 뿌렸다.', 'loot'); saveSoon();
    } })).concat([{ t: '그만둔다', f: null }]));
    return;
  }
  const C = CROPS[pl.crop], left = C.ms - (stats.play - pl.at);
  if (left > 0) { say('텃밭', [C.name + ' 싹이 자라고 있다. 앞으로 ' + Math.max(1, Math.ceil(left / 60000)) + '분쯤 걸리겠다.']); return; }
  const n = ri(C.n[0], C.n[1]);
  inv.farm[i] = null;
  if (plotObjs[i]) plotObjs[i].spr = plotSprite(i);
  giveUse(pl.crop, n, true); stats.crops = (stats.crops || 0) + n;
  fx.push({ type: 'got', e: p, ico: USES[pl.crop].ico(), t: 0, d: 1000 }); Snd.sfx('herb');
  log(eul(C.name) + ' ' + n + '개 거두었다.', 'loot');
  if (rand() < 0.25) { giveMat('seed_' + pl.crop, 1, true); log('씨앗도 하나 받았다.', 'loot'); }
  gainExp(6 + p.lv * 2); saveSoon();
}
function eatPerm(k) {
  if ((stats.insam || 0) >= INSAM_MAX) { log('인삼은 먹을 만큼 먹었다. 더는 효험이 없다.', 'warn'); return; }
  inv.use[k]--; stats.insam = (stats.insam || 0) + 1;
  recalc(); p.hp = Math.min(p.mhp, p.hp + USES[k].perm);
  fx.push({ type: 'levelup', e: p, t: 0, d: 800 }); Snd.sfx('level');
  log('인삼을 먹었다. 타고난 체력이 ' + USES[k].perm + ' 늘었다. (' + stats.insam + '/' + INSAM_MAX + ')', 'g2'); hudDirty = true;
}
let lifeT = 0;
function updateLife(dt) {
  lifeT += dt;
  if (lifeT < 1000) return;
  lifeT = 0;
  plotObjs.forEach((o, i) => { o.spr = plotSprite(i); });
}

/* ----- 길동무 ----- */
const pal = { x: 0, y: 0, cd: 0, pick: 0, face: 1, walk: 0 };
function palSnap() { pal.x = p.x * TS; pal.y = p.y * TS; }
function palJoin(id) {
  if (!inv.pals[id]) inv.pals[id] = { n: 0 };
  inv.pal = id; palSnap(); recalc();
  fx.push({ type: 'levelup', e: p, t: 0, d: 1000 }); Snd.sfx('level');
  log(PALS[id].name + '가 길동무가 되었다! 차림 창의 탈 칸에서 바꿔 데리고 다닐 수 있다.', 'g2'); saveSoon();
}
function palKill() {
  const st = inv.pal && inv.pals[inv.pal];
  if (!st) return;
  const lv0 = palLv(st.n);
  st.n++;
  if (palLv(st.n) > lv0) { log(PALS[inv.pal].name + '의 솜씨가 늘었다 · ' + palLv(st.n) + '레벨', 'sys'); Snd.sfx('coin'); }
}
function updatePal(dt) {
  const id = inv.pal, st = id && inv.pals[id];
  if (!st || p.dead || !CUR) return;
  const d = DIRS[p.dir], tx = (p.fx - d[0] * 0.95) * TS, ty = (p.fy - d[1] * 0.95) * TS, k = Math.min(1, dt / 170);
  const mx = (tx - pal.x) * k, my = (ty - pal.y) * k;
  pal.x += mx; pal.y += my;
  if (Math.abs(mx) > 0.05) pal.face = mx > 0 ? 1 : -1;
  pal.walk = Math.abs(mx) + Math.abs(my) > 0.2 ? pal.walk + dt : 0;
  pal.cd -= dt; pal.pick -= dt;
  if (busy() || fade.mode) return;
  if (id === 'ttuk' && pal.pick <= 0) {
    pal.pick = 450;
    const it = items.find((q) => Math.max(Math.abs(q.x - p.x), Math.abs(q.y - p.y)) <= 2 && !(q.x === p.x && q.y === p.y) && canTake(q));
    if (it) { fx.push({ type: 'puff', x: it.x * TS + 8, y: it.y * TS + 8, t: 0, d: 220 }); takeItem(it); }
  }
  if (pal.cd > 0) return;
  let target = null, bd = 99;
  for (const m of mobs) {
    if (!m.aggro || m.hp <= 0) continue;
    const dd = dist(m, p);
    if (dd <= PALS[id].range && dd < bd) { bd = dd; target = m; }
  }
  if (!target) return;
  const P = PALS[id], mult = P.mult * (1 + 0.06 * (palLv(st.n) - 1)) * (maskHas('palx') ? MASKS[p.mask].palx : 1) * (P.bane && target.def.float ? 2 : 1) * (br('trapper') ? 1.5 : 1);
  pal.cd = P.cd;
  if (id === 'hawk') { const tg = target; fx.push({ type: 'hawk', m: tg, t: 0, d: 420, done: () => { if (tg.hp > 0) { const h = rollHit(mult); hitMob(tg, h[0], [0, 1], h[1]); } } }); Snd.sfx('hawk'); }
  else { const h = rollHit(mult); pal.x = (target.x + p.x) / 2 * TS; pal.y = (target.y + p.y) / 2 * TS; hitMob(target, h[0], [Math.sign(target.x - p.x), Math.sign(target.y - p.y)], h[1]); }
}
function drawPal() {
  const id = inv.pal;
  if (!id || !inv.pals[id] || p.dead) return;
  const x = Math.round(pal.x - cam.x), y = Math.round(pal.y - cam.y);
  if (id === 'hawk') {
    const s = SPR.hawk[Math.floor(time / 180) % 2], oy = Math.round(Math.sin(time / 300) * 2);
    wctx.drawImage(SPR.shadow, x + 2, y + 11);
    if (pal.face < 0) { wctx.save(); wctx.translate(x + 8 + s.width / 2, y - 22 + oy); wctx.scale(-1, 1); wctx.drawImage(s, 0, 0); wctx.restore(); } else wctx.drawImage(s, x + 8 - (s.width >> 1), y - 22 + oy);
    return;
  }
  const s = SPR[PALS[id].spr], hop = pal.walk > 0 ? -Math.round(Math.abs(Math.sin(pal.walk / 90)) * 2) : 0;
  wctx.drawImage(SPR.shadow, x + 2, y + 11);
  if (pal.face < 0) { wctx.save(); wctx.translate(x + 16, y + TS - s.height - 2 + hop); wctx.scale(-1, 1); wctx.drawImage(s, 0, 0); wctx.restore(); } else wctx.drawImage(s, x, y + TS - s.height - 2 + hop);
}
function rowsPals() {
  const rows = [{ sec: '길동무' }], ids = Object.keys(PALS).filter((k) => inv.pals[k]);
  if (!ids.length) rows.push({ text: Q.done.m2 ? '아직 길동무가 없다. 솔메 남쪽 풀밭에 씨름을 거는 새끼 도깨비가 있다고 한다.' : '아직 길동무가 없다.' });
  ids.forEach((k) => {
    const P = PALS[k], st = inv.pals[k], on = inv.pal === k;
    rows.push({ ico: k === 'hawk' ? SPR.hawk[0] : SPR[P.spr], g: 1, title: P.name + ' · ' + palLv(st.n) + '레벨', sub: P.desc + ' 함께 잡은 요괴 ' + st.n + '마리.',
      acts: [{ label: on ? '쉬게 하기' : '데려가기', act: () => { inv.pal = on ? null : k; palSnap(); recalc(); } }], on: on });
  });
  return rows;
}

/* ----- 도깨비 놀이: 씨름과 수수께끼 ----- */
const ssi = { on: false, pos: 0.5, dir: 1, sp: 1, zone: [0.4, 0.6], round: 0, win: 0, lose: 0, foe: '', hard: 0, wait: 0, msg: '', done: null };
function ssiRound() {
  ssi.round++; ssi.pos = rand(); ssi.dir = rand() < 0.5 ? 1 : -1;
  ssi.sp = 0.85 + ssi.hard * 0.22 + ssi.round * 0.1;
  const w = Math.max(0.1, 0.25 - ssi.hard * 0.035), c = 0.18 + rand() * 0.64;
  ssi.zone = [c - w / 2, c + w / 2]; ssi.wait = 0; ssi.msg = '';
}
function ssiStart(foe, hard, done) {
  Object.assign(ssi, { on: true, round: 0, win: 0, lose: 0, foe: foe, hard: hard, done: done });
  keys.attack = false; keys.dirs.length = 0; tapDir = null;
  ssiRound(); Snd.sfx('gong');
}
function ssiPress() {
  if (!ssi.on || ssi.wait > 0) return;
  const hit = ssi.pos >= ssi.zone[0] && ssi.pos <= ssi.zone[1];
  if (hit) { ssi.win++; ssi.msg = '넘겼다!'; Snd.sfx('crit'); shake = 160; shakeAmp = 3; } else { ssi.lose++; ssi.msg = '밀렸다…'; Snd.sfx('hurt'); }
  ssi.wait = 950;
}
function updateSsi(dt) {
  if (!ssi.on) return;
  if (ssi.wait > 0) {
    ssi.wait -= dt;
    if (ssi.wait > 0) return;
    if (ssi.win >= 2 || ssi.lose >= 2) { ssi.on = false; const d = ssi.done, won = ssi.win >= 2; ssi.done = null; if (won) stats.ssiWin = (stats.ssiWin || 0) + 1; if (d) d(won); }
    else ssiRound();
    return;
  }
  ssi.pos += ssi.dir * ssi.sp * dt / 1000;
  if (ssi.pos > 1) { ssi.pos = 1; ssi.dir = -1; } else if (ssi.pos < 0) { ssi.pos = 0; ssi.dir = 1; }
}
function drawSsi() {
  if (!ssi.on) return;
  const W = el.canvas.width, H = el.canvas.height, bw = Math.min(W - 40, 280), bx = Math.round((W - bw) / 2), by = Math.round(H * 0.56);
  ctx.fillStyle = 'rgba(20,16,30,.86)'; ctx.fillRect(bx - 14, by - 62, bw + 28, 112);
  ctx.fillStyle = '#c8a24a'; ctx.fillRect(bx - 14, by - 62, bw + 28, 1); ctx.fillRect(bx - 14, by + 49, bw + 28, 1);
  label('씨름 · ' + ['첫째', '둘째', '셋째'][Math.min(2, ssi.round - 1)] + ' 판 · ' + ssi.foe, W / 2, by - 40, '#ffe9a0');
  label('나 ' + '●'.repeat(ssi.win) + '○'.repeat(2 - Math.min(2, ssi.win)) + '   ' + ssi.foe + ' ' + '●'.repeat(ssi.lose) + '○'.repeat(2 - Math.min(2, ssi.lose)), W / 2, by - 20, '#f1e9d2');
  ctx.fillStyle = '#14101e'; ctx.fillRect(bx - 2, by - 2, bw + 4, 20);
  ctx.fillStyle = '#4a4f5c'; ctx.fillRect(bx, by, bw, 16);
  ctx.fillStyle = '#62a655'; ctx.fillRect(bx + Math.round(ssi.zone[0] * bw), by, Math.round((ssi.zone[1] - ssi.zone[0]) * bw), 16);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(bx + Math.round(ssi.pos * bw) - 2, by - 4, 4, 24);
  label(ssi.msg || '흰 금이 풀빛 안에 들 때 큰 단추!', W / 2, by + 40, ssi.msg === '넘겼다!' ? '#9fe08f' : ssi.msg ? '#ff7a6b' : '#cfc6b0');
}
function playsLeft() { return 3 - (flags.playDay === dayNo ? flags.playN || 0 : 0); }
function usePlay() { if (flags.playDay !== dayNo) { flags.playDay = dayNo; flags.playN = 0; } flags.playN++; }
const playPrize = () => (termIdx() === 12 ? 2 : 1);
function riddle(n) {
  if (playsLeft() <= 0) { say(n.name, ['오늘은 밑천이 다 떨어졌어. 날이 바뀌면 와.']); return; }
  const R = RIDDLES[Math.floor(mulberry(dayNo * 131 + (flags.playDay === dayNo ? flags.playN || 0 : 0) * 17 + 5)() * RIDDLES.length)];
  const opts = [R[1], R[2], R[3]].sort(() => rand() - 0.5);
  choose(n.name, '맞히면 도깨비 엽전을 주지. ' + R[0], opts.map((o) => ({ t: o, f: () => {
    usePlay();
    if (o === R[1]) { Snd.sfx('level'); giveMat('token', playPrize()); gainExp(10 * p.lv); say(n.name, ['딩동댕! 사람치고 제법인데?']); }
    else { Snd.sfx('fail'); say(n.name, ['땡! 답은 ' + R[1] + '. 히히.']); }
    saveSoon();
  } })));
}
function goblSsi(n) {
  if (playsLeft() <= 0) { say(n.name, ['오늘은 허리가 아파. 날이 바뀌면 와.']); return; }
  if (p.gold < 100) { say(n.name, ['엽전 백 닢은 걸어야 판이 서지.']); return; }
  usePlay();
  ssiStart('김서방', Math.min(3, 1 + Math.floor((stats.ssiWin || 0) / 4)), (won) => {
    if (won) { p.gold += 100; giveMat('token', playPrize()); gainExp(12 * p.lv); say(n.name, ['어이쿠! 졌다, 졌어. 엽전 백 닢에 도깨비 엽전까지 가져가.']); }
    else { p.gold -= 100; say(n.name, ['으하하! 엽전 백 닢은 내 거야. 또 와!']); }
    hudDirty = true; saveSoon();
  });
}

/* ----- 사람들 ----- */
Object.assign(NPCS, {
  teacher: { name: '훈장 글방', spr: 'teacher', when: () => !!flags.town_school }, doctor: { name: '의원 침쟁이', spr: 'doctor', when: () => !!flags.town_herbshop },
  ttukN: { name: '새끼 도깨비 뚝이', spr: 'ttuk', when: () => !!Q.done.m2 && !inv.pals.ttuk }
});
Object.assign(QUESTS, {
  s15: { name: '보라매 길들이기', giver: 'hunter2', after: 's12',
    offer: ['내가 길들이던 매가 있어. 그런데 나는 겁이 많아서 사냥을 못 데리고 나가.', '육포 다섯 점만 가져와. 길손 손에서 받아먹으면 길손을 따를 거야.'],
    steps: [{ have: 'jerky', use: true, n: 5, t: '육포 모으기', where: '억쇠의 가게, 늑대와 멧돼지' }], back: 'hunter2',
    done: ['봐, 벌써 길손 어깨에 앉았어! 잘 부탁해.'], onDone: () => palJoin('hawk'), reward: { exp: 2000 } }
});
QUEST_ORDER.push('s15');
Object.assign(TALK, {
  elder(n) {
    choose(n.name, '무슨 일인가.', [
      { t: '마을 일을 의논한다', f: () => openWin('town', 0) },
      { t: '이야기를 듣는다', f: () => say(n.name, [pick(['밤길을 조심하게. 등불 가까이 있으면 도깨비불도 함부로 못 덤비네.', '관아 방에 날마다 현상금 의뢰가 붙네. 엽전이 아쉬우면 들여다보게.', '자시가 되면 곳간 밑 쥐들이 유난히 사나워지네. 대신 귀한 것도 잘 흘린다더군.', '절기는 나흘마다 바뀌네. 철이 바뀌면 냇물의 고기도 바뀌지.', '마을에 집이 늘면 사람이 모이고, 사람이 모이면 길손 자네도 덕을 볼 걸세.'])]) },
      { t: '물러간다', f: null }]);
  },
  teacher(n) { say(n.name, [dayLine() + '.', pick(['명절은 동지, 정월 대보름, 단오, 한가위요. 그 절기 나흘 동안 주막에서 명절 음식을 나눠 주오.', '열두 짐승은 저마다 제 시간이 있소. 그 시간에 그 고을 요괴는 사나워지되 귀한 것을 잘 흘리오.', '요괴록을 끝까지 채우면 몸이 그만큼 단단해지오. 아는 것이 힘이오.', '인삼은 예순 분을 길러야 하오. 먹으면 타고난 체력이 늘지만 마흔 뿌리가 끝이오.'])]); },
  doctor(n) {
    choose(n.name, '어디가 편찮으시오.', [
      { t: '약을 산다', f: () => openShop('doctor') }, { t: '약초를 달인다', f: () => openWin('cook:doctor', 0) }, { t: '괜찮습니다', f: null }]);
  },
  farmer(n) {
    choose(n.name, pick(['허수아비가 팔을 들면 바닥이 붉어지오. 그때 한 발 물러서면 되오.', '올해는 풍년이었는데… 거두지를 못하니 속이 타오.', '씨앗이라면 좀 나눠 드릴 수 있소.']), [
      { t: '씨앗을 산다', f: () => openShop('farmer') }, { t: '가 보겠습니다', f: null }]);
  },
  herbwife(n) {
    choose(n.name, '추운데 불이나 쬐고 가거라.', [
      { t: '쉬어 간다 (기운을 다 채운다)', f: () => { p.hp = p.mhp; p.mp = p.mmp; hudDirty = true; fx.push({ type: 'heal', e: p, t: 0, d: 600 }); Snd.sfx('heal'); log('불을 쬐고 기운이 가득 찼다.', 'loot'); } },
      { t: '인삼 씨앗과 육포를 본다', f: () => openShop('herbwife') }, { t: '괜찮습니다', f: null }]);
  },
  gobl(n) {
    choose(n.name, pick(['도깨비 엽전은 굴속 궤짝에 있어. 다섯 켜마다 큰 궤짝이 있지.', '굴속 요괴를 거의 다 물리쳐야 아래로 가는 널문이 열려.', '금 나와라 뚝딱! …은 엽전 서른 닢부터야.']), [
      { t: '물건을 본다', f: () => openShop('gobl') },
      { t: '수수께끼 (오늘 ' + playsLeft() + '번 남음)', f: () => riddle(n) },
      { t: '씨름 한 판 (엽전 100닢을 건다)', f: () => goblSsi(n) },
      { t: '그만둔다', f: null }]);
  },
  ttukN(n) {
    choose(n.name, '어이, 길손! 우리 형님들을 혼내 줬다며? 나랑 씨름 한 판 하자. 내가 지면 졸졸 따라다닐게!', [
      { t: '씨름한다', f: () => ssiStart('뚝이', 0, (won) => {
        if (!won) { say(n.name, ['히히, 내가 이겼다! 분하면 또 와!']); return; }
        if (occ.get(K(n.x, n.y)) === n) occ.delete(K(n.x, n.y));
        const i = npcs.indexOf(n); if (i >= 0) npcs.splice(i, 1);
        say('뚝이', ['으아, 졌다! 약속은 약속이지. 오늘부터 길손 형님을 따라다닐게.', '나는 떨어진 걸 잘 주워. 방망이질도 좀 해!'], () => palJoin('ttuk'));
      }) },
      { t: '다음에', f: null }]);
  }
});

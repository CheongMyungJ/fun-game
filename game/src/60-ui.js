/* 해무리뎐 · 화면: 상태 줄, 기록, 대화, 창 */

const all = (sel) => Array.prototype.slice.call(document.querySelectorAll(sel));
const TOUCH = !!(window.matchMedia && window.matchMedia('(hover: none), (pointer: coarse)').matches);
const el = {
  app: $('app'), view: $('view'), canvas: $('game'), topbar: $('topbar'), logBox: $('log'), pad: $('pad'),
  dialog: $('dialog'), dname: $('dlg-name'), dtext: $('dlg-text'), dopts: $('dlg-opts'), dnext: $('dlg-next'),
  win: $('win'), winTitle: $('win-title'), winTabs: $('win-tabs'), winSub: $('win-sub'), winList: $('win-list'), winClose: $('win-close'),
  lv: $('tb-lv'), hp: $('tb-hp'), mp: $('tb-mp'), xp: $('tb-xp'), thp: $('tb-thp'), tmp: $('tb-tmp'), gold: $('tb-gold'),
  menuBtn: $('tb-menu'), sndBtn: $('tb-snd'), banner: $('banner'), title: $('title'), pause: $('pause'),
  zone: $('stick-zone'), stick: $('stick'), knob: $('knob'), potN: $('pot-n'), combo: $('combo'), keysHint: $('keys-hint')
};
const ctx = el.canvas.getContext('2d');
const batchim = (w) => (w.charCodeAt(w.length - 1) - 0xAC00) % 28 !== 0;
const eul = (w) => w + (batchim(w) ? '을' : '를');
const gwa = (w) => w + (batchim(w) ? '과' : '와');
const oddDown = (n) => { n = Math.floor(n); return n % 2 ? n : n - 1; };
let land = false;

function drawIcon(c, src, k) {
  const g = c.getContext('2d');
  k = k || +c.getAttribute('data-scale') || 2;
  c.width = src.width * k; c.height = src.height * k;
  g.imageSmoothingEnabled = false; g.drawImage(src, 0, 0, c.width, c.height);
}
function resize() {
  const AW = el.app.clientWidth, AH = el.app.clientHeight;
  land = AW > AH * 1.15 && AH < 560;
  el.app.classList.toggle('land', land);
  el.app.classList.toggle('desk', !TOUCH);
  const W = el.view.clientWidth, H = el.view.clientHeight;
  if (W < 50 || H < 50) return;
  S = W >= 700 && !land ? 3 : 2;
  const unit = TS * S;
  VW = clamp(oddDown(W / unit), 7, S === 3 ? 21 : 13);
  let tile = W / VW;
  VH = clamp(oddDown(H / tile), 5, land ? 13 : 15);
  if (land || VH * tile > H) { VH = clamp(oddDown(H / unit), 5, 13); tile = Math.min(tile, H / VH); VW = clamp(oddDown(W / tile), 7, 29); }
  wcan.width = lcan.width = VW * TS; wcan.height = lcan.height = VH * TS;
  el.canvas.width = VW * TS * S; el.canvas.height = VH * TS * S;
  el.canvas.style.width = Math.round(VW * tile) + 'px'; el.canvas.style.height = Math.round(VH * tile) + 'px';
  plateY = land ? Math.round(el.topbar.offsetHeight * el.canvas.height / (VH * tile)) + 4 : 6;
  draw();
}
function log(text, cls) {
  const d = document.createElement('div');
  d.className = 'ln ' + (cls || '');
  d.textContent = text;
  el.logBox.appendChild(d);
  while (el.logBox.children.length > 30) el.logBox.removeChild(el.logBox.firstChild);
  el.logBox.scrollTop = el.logBox.scrollHeight;
}
let bannerT = 0;
function banner(name, region) {
  el.banner.firstChild.textContent = name; el.banner.lastChild.textContent = region || '';
  el.banner.hidden = false;
  clearTimeout(bannerT); bannerT = setTimeout(() => { el.banner.hidden = true; }, 2200);
}

/* ----- 상태 줄과 단추 ----- */
const slotBtns = all('.act.s'), potBtn = $('pot-btn'), mainCan = $('main-ico'), potCan = $('pot-ico');
let slotSig = '';
function hud() {
  hudDirty = false;
  const need = needExp(p.lv), hp = Math.max(0, Math.round(p.hp));
  el.lv.textContent = 'Lv.' + p.lv;
  el.hp.style.width = (hp / p.mhp * 100) + '%'; el.thp.textContent = hp + '/' + p.mhp;
  el.mp.style.width = (p.mp / p.mmp * 100) + '%'; el.tmp.textContent = Math.round(p.mp) + '/' + p.mmp;
  el.xp.style.width = (p.lv >= LV_MAX ? 100 : p.exp / need * 100) + '%';
  el.gold.textContent = p.gold;
  el.potN.textContent = inv.use[p.potion] || 0;
  const sig = p.slots.join(',') + '|' + p.potion + '|' + (p.mask || '');
  if (sig !== slotSig) {
    slotSig = sig;
    slotBtns.forEach((b, i) => {
      const id = p.slots[i], c = b.querySelector('canvas');
      b.classList.toggle('empty', !id);
      if (id) drawIcon(c, id === 'stone' && p.mask && MASK_SKILL[p.mask] ? SPR.mask[p.mask] : SPR.skill[id], 2); else { c.width = c.height = 1; }
    });
    drawIcon(potCan, USES[p.potion].ico(), p.potion === 'herb' ? 2 : 3);
  }
  if (p.cls === 'garak') { el.combo.hidden = false; el.combo.textContent = '가락 ' + '●'.repeat(p.combo) + '○'.repeat(Math.max(0, comboMax() - p.combo)); } else el.combo.hidden = true;
}
function slotsUpdate() {
  slotBtns.forEach((b, i) => {
    const id = p.slots[i];
    if (!id) return;
    const s = skillOf(id), f = Math.min(1, (p.cds[id] || 0) / s.cd).toFixed(2), off = p.mp < s.mp;
    if (b._cd !== f) { b._cd = f; b.style.setProperty('--cd', f); }
    if (b._off !== off) { b._off = off; b.classList.toggle('off', off); }
  });
  const pf = (p.potCd / (p.potMax || 3000)).toFixed(2), poff = !(inv.use[p.potion] > 0);
  if (potBtn._cd !== pf) { potBtn._cd = pf; potBtn.style.setProperty('--cd', pf); }
  if (potBtn._off !== poff) { potBtn._off = poff; potBtn.classList.toggle('off', poff); }
}
let mainMode = '';
function mainIcon() {
  let mode = 'atk';
  if (dlg.open) mode = 'talk';
  else if (!p.dead && !p.moving && CUR) {
    const f = frontTile();
    if (f[0] >= 0 && f[1] >= 0 && f[0] < MW && f[1] < MH) { const e = occ.get(K(f[0], f[1])); if ((e && e.kind === 'npc') || lookAt.has(K(f[0], f[1]))) mode = 'talk'; else if (flags.rod && MAP[f[1]][f[0]] === '~') mode = 'fish'; }
  }
  if (fishing.on) mode = 'fish';
  if (mode === mainMode) return;
  mainMode = mode;
  drawIcon(mainCan, mode === 'talk' ? SPR.ui.talk : mode === 'fish' ? SPR.ui.hook : SPR.ui.sword, 3);
}
function timeLabels() { /* 본편에는 밤낮 넘기기 단추가 없다 */ }

/* ----- 대화 ----- */
const dlg = { open: false, lines: [], i: 0, shown: 0, acc: 0, done: null, opts: null, sel: 0 };
function say(who, lines, done) {
  dlg.open = true; dlg.lines = lines.slice(); dlg.i = 0; dlg.shown = 0; dlg.acc = 0; dlg.done = done || null; dlg.opts = null;
  el.dname.textContent = who; el.dname.hidden = !who; el.dtext.textContent = ''; el.dopts.textContent = ''; el.dnext.hidden = false; el.dialog.hidden = false;
  keys.attack = false; keys.dirs.length = 0; tapDir = null;
  Snd.sfx('talk');
}
function choose(who, text, opts) {
  say(who, [text], null);
  dlg.opts = opts; dlg.sel = 0; dlg.shown = text.length; el.dtext.textContent = text; el.dnext.hidden = true;
  opts.forEach((o, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.tabIndex = -1; b.className = 'opt';
    b.textContent = o.t;
    if (o.sub) { const s = document.createElement('small'); s.textContent = o.sub; b.appendChild(s); }
    b.addEventListener('click', () => pickOpt(i));
    el.dopts.appendChild(b);
  });
  markOpt();
}
function markOpt() { if (!TOUCH) Array.prototype.forEach.call(el.dopts.children, (b, i) => b.classList.toggle('sel', i === dlg.sel)); }
function pickOpt(i) {
  const o = dlg.opts[i];
  dlg.open = false; dlg.opts = null; el.dialog.hidden = true; el.dopts.textContent = '';
  Snd.sfx('talk');
  if (o && o.f) o.f();
}
function advance() {
  if (dlg.opts) return;
  const line = dlg.lines[dlg.i];
  if (dlg.shown < line.length) { dlg.shown = line.length; el.dtext.textContent = line; return; }
  dlg.i++;
  Snd.sfx('talk');
  if (dlg.i >= dlg.lines.length) { dlg.open = false; el.dialog.hidden = true; const d = dlg.done; dlg.done = null; if (d) d(); }
  else { dlg.shown = 0; dlg.acc = 0; el.dtext.textContent = ''; }
}
function tickDialog(dt) {
  if (dlg.opts) return;
  const line = dlg.lines[dlg.i];
  if (line && dlg.shown < line.length) { dlg.acc += dt; while (dlg.acc > 22 && dlg.shown < line.length) { dlg.acc -= 22; dlg.shown++; } el.dtext.textContent = line.slice(0, dlg.shown); }
}

/* ----- 창 ----- */
const win = { open: false, kind: '', tab: 0, acts: [], sel: 0, at: 0, filter: 'all', note: '' };
let titleOpen = true;
const busy = () => dlg.open || win.open || titleOpen || ssi.on || yut.on || !!gig.mem;
const MENU_TABS = ['차림', '기술', '탈', '의뢰', '요괴록', '지도', '설정'], SHOP_TABS = ['사기', '만들기', '벼리기', '팔기'];
const FILTERS = [['all', '전부'], ['w', '무기'], ['h', '머리'], ['c', '옷'], ['f', '신'], ['a', '노리개']];
function iconBox(src, g) {
  const box = document.createElement('span');
  box.className = 'ib b' + (g || 0);
  if (src) { const c = document.createElement('canvas'); drawIcon(c, src, src.width > 20 ? 1 : 2); box.appendChild(c); }
  return box;
}
function fmtTime(ms) { const m = Math.floor(ms / 60000); return (m >= 60 ? Math.floor(m / 60) + '시간 ' : '') + (m % 60) + '분'; }

function rowsBag() {
  const rows = [{ eqs: true }, { chips: FILTERS, cur: win.filter, pick: (k) => { win.filter = k; } }];
  const list = inv.gear.filter((it) => win.filter === 'all' || ITEMS[it.base].slot === win.filter)
    .sort((a, b) => (slotOf(b) ? 1 : 0) - (slotOf(a) ? 1 : 0) || ITEMS[b.base].g - ITEMS[a.base].g || ITEMS[b.base].lv - ITEMS[a.base].lv || b.id - a.id);
  if (!list.length) rows.push({ title: '이 자리에 넣을 장비가 아직 없다', dis: true });
  list.forEach((it) => {
    const b = ITEMS[it.base], on = !!slotOf(it), no = on ? '' : canWear(it), fixed = on && (b.slot === 'w' || b.slot === 'c');
    rows.push({ ico: gearIco(it), g: b.g, title: gearName(it), sub: GRADES[b.g].n + ' · ' + b.lv + '레벨 · ' + statText(it) + (b.set ? ' · ' + SETS[b.set].name + ' (' + SETS[b.set].txt.join(' / ') + ')' : ''),
      acts: [{ label: no || (on ? (fixed ? '착용 중' : '벗기') : '착용'), dis: !!no || fixed, act: () => equip(it) }], on: on });
  });
  rows.push({ sec: '먹을 것 · 누르면 빠른 칸에 올린다' });
  Object.keys(USES).forEach((k) => { if (inv.use[k] > 0 || k === 'herb') rows.push({ ico: USES[k].ico(), g: 0, title: USES[k].name + ' ' + (inv.use[k] || 0) + '개', sub: (USES[k].perm ? '먹으면 타고난 체력이 ' + USES[k].perm + ' 늘어난다 (' + (stats.insam || 0) + '/' + INSAM_MAX + ')' : '체력을 ' + healOf(k) + ' 채운다' + (USES[k].buff ? ' · 한동안 ' + USES[k].buff.txt : '')), acts: [USES[k].perm ? { label: '먹기', act: () => eatPerm(k) } : { label: USES[k].keep ? '귀한 것' : p.potion === k ? '빠른 칸' : '올리기', dis: p.potion === k || !!USES[k].keep, act: () => { p.potion = k; hudDirty = true; } }], on: p.potion === k }); });
  const mats = Object.keys(MATS).filter((k) => inv.mats[k] > 0).map((k) => [SPR.mat[MATS[k].ico], MATS[k].name, inv.mats[k]]);
  rows.push({ sec: '재료' });
  rows.push(mats.length ? { mats: mats } : { title: '아직 없다', dis: true });
  rows.push({ text: '가방 ' + inv.gear.length + '/' + BAG_MAX + ' · 장비 도감 ' + Object.keys(inv.seen).length + '/' + Object.keys(ITEMS).length });
  return rows;
}
function rowsSkills() {
  if (win.slotAt !== win.at) { win.slotAt = win.at; win.slot = null; win.slotNote = ''; }          // 창을 새로 열면 고른 칸을 잊는다
  const rows = [{ slots: true }], sel = win.slot;
  SKILL_ORDER.forEach((id) => {
    const s = SKILLS[id];
    if (s.cls && s.cls !== p.cls) return;
    const have = knows(id), at = p.slots.indexOf(id);
    rows.push({ ico: SPR.skill[id], g: s.cls ? 2 : 0, title: s.name, sub: s.desc + ' 기력 ' + s.mp + ' · 쉼 ' + (s.cd / 1000) + '초',
      acts: [{ label: !have ? s.lv + '레벨' : sel != null ? (at === sel ? '내리기' : (sel + 1) + '번에') : at >= 0 ? (at + 1) + '번 칸' : '올리기', dis: !have, act: () => slotSkill(id) }], on: at >= 0, dim: !have });
  });
  if (!p.cls) rows.push({ text: '5레벨이 되면 서낭 할미에게서 길을 고르고, 그 길의 기술을 익힌다.' });
  else if (branchOf()) rows.splice(1, 0, { title: '갈래 · ' + branchOf().name, sub: branchOf().desc, g: 3 });
  else rows.splice(1, 0, { text: p.lv >= BRANCH_LV ? '서낭 할미에게 가면 갈래를 고를 수 있다.' : BRANCH_LV + '레벨이 되면 서낭 할미에게서 갈래를 고른다. ' + BRANCH[p.cls].map((b) => b.name).join(' / ') });
  return rows;
}
function rowsMasks() {
  const rows = [];
  if (!inv.masks.length) rows.push({ text: '아직 탈이 없다. 지킴이의 탈을 벗기거나, 요괴가 아주 드물게 떨어뜨린다.' });
  inv.masks.forEach((id) => { const M = MASKS[id]; rows.push({ ico: SPR.mask[id], g: M.g, title: M.name, sub: M.desc + (MASK_SKILL[id] ? ' 쓰고 있는 동안 돌팔매 자리가 「' + MASK_SKILL[id].name + '」로 바뀐다: ' + MASK_SKILL[id].desc : ''), acts: [{ label: p.mask === id ? '벗기' : '쓰기', act: () => wearMask(id) }], on: p.mask === id }); });
  rows.push({ text: '모은 탈 ' + inv.masks.length + '/' + Object.keys(MASKS).length + ' · 탈은 장비와 따로 하나만 쓴다.' });
  return rows.concat(rowsPals());
}
function rowsQuests() {
  const rows = [], act = QUEST_ORDER.filter((id) => Q.active[id]);
  rows.push({ sec: '하고 있는 일' });
  if (!act.length) rows.push({ title: questText(), dis: true });
  act.forEach((id) => rows.push({ title: (QUESTS[id].main ? '◆ ' : '◇ ') + QUESTS[id].name, sub: stepLine(id), g: QUESTS[id].main ? 3 : 0 }));
  if (Q.bounty && Q.bounty.day === dayNo) Q.bounty.list.forEach((b) => { if (b.taken && !b.paid) rows.push({ title: '◇ 현상금 · ' + MOBS[b.mob].name, sub: b.got + '/' + b.n + (b.got >= b.n ? ' · 관아 방에서 받아 가기' : ''), g: 0 }); });
  rows.push({ sec: '해무리 조각 ' + shardCount() + '/12' });
  rows.push({ text: dayLine() + (fest() ? ' · ' + fest().note : '') });
  rows.push({ text: '설화 조각 ' + taleCount() + '/' + TALES.length + ' · 고을마다 옛이야기 하나가 숨어 있다.' });
  rows.push({ text: '마친 의뢰 ' + Object.keys(Q.done).length + '개 · ' + dayNo + '째 날 · 놀이 시간 ' + fmtTime(stats.play) });
  return rows;
}
function rowsBest() {
  const rows = [], ids = Object.keys(MOBS).filter((id) => !MOBS[id].critter);
  let known = 0;
  ids.forEach((id) => {
    const n = best[id] || 0, def = MOBS[id];
    if (!n) return;
    known++;
    const tier = n >= BEST_TIERS[2] ? 3 : n >= BEST_TIERS[1] ? 2 : 1;
    let sub = def.lv + '레벨 · ' + n + '마리 · ' + def.lore.slice(0, tier).join(' ');
    if (tier >= 2) { const drops = def.loot.gear.map((q) => resolveBase(q[0])).filter(Boolean).map((b) => ITEMS[b].name); if (def.loot.mask) drops.push(MASKS[def.loot.mask[0]].name); if (drops.length) sub += ' 떨어뜨리는 것: ' + drops.join(', ') + '.'; }
    else sub += ' 떨어뜨리는 것: ??? (' + BEST_TIERS[1] + '마리째에 드러난다)';
    rows.push({ ico: SPR[def.spr], g: def.boss ? 3 : def.elite ? 2 : tier === 3 ? 1 : 0, title: def.name + (tier === 3 ? ' ★' : ''), sub: sub });
  });
  rows.unshift({ text: '만난 요괴 ' + known + '/' + ids.length + ' · ★ 하나마다 체력+3' });
  return rows;
}
function rowsSettings() {
  return [
    { title: '소리', sub: Snd.isMuted() ? '꺼짐' : '켜짐', acts: [{ label: Snd.isMuted() ? '켜기' : '끄기', act: () => { Snd.toggle(); sndLabel(); } }] },
    { title: '가락 크기 · ' + Math.round(Snd.vol('mus') * 100) + '%', sub: '배경 가락의 크기', acts: [['끔', 0], ['작게', 0.4], ['보통', 0.7], ['크게', 1]].map((q) => ({ label: q[0], dis: Math.abs(Snd.vol('mus') - q[1]) < 0.01, act: () => Snd.setVol('mus', q[1]) })) },
    { title: '효과음 크기 · ' + Math.round(Snd.vol('sfx') * 100) + '%', sub: '치고 맞고 줍는 소리의 크기', acts: [['끔', 0], ['작게', 0.4], ['보통', 0.7], ['크게', 1]].map((q) => ({ label: q[0], dis: Math.abs(Snd.vol('sfx') - q[1]) < 0.01, act: () => { Snd.setVol('sfx', q[1]); Snd.sfx('coin'); } })) },
    { title: '위태로울 때 알아서 먹기', sub: '체력이 삼분의 일 아래로 떨어지면 빠른 칸의 것을 먹는다', acts: [{ label: settings.autoHerb ? '끄기' : '켜기', act: () => { settings.autoHerb = !settings.autoHerb; } }], on: settings.autoHerb },
    { title: '맵기 · ' + diff().n, sub: ['요괴가 덜 아프게 치고 덜 버틴다', '알맞게 맞춘 세기', '요괴가 더 아프게 치고 더 버틴다. 경험과 떨어뜨리는 것이 조금 는다'][settings.diff], acts: DIFF.map((d, i) => ({ label: d.n, dis: settings.diff === i, act: () => { settings.diff = i; saveSoon(); } })) },
    { title: '걸음 빠르기 · ' + (PACE[settings.pace] || PACE[1]).n, sub: '길손과 요괴가 함께 느려지거나 빨라진다. 빠르게가 예전 빠르기', acts: PACE.map((d, i) => ({ label: d.n, dis: (settings.pace == null ? 1 : settings.pace) === i, act: () => { settings.pace = i; saveSoon(); } })) },
    { title: '지금 저장', sub: cloudNote(), acts: [{ label: '저장', act: () => { saveGame(true); win.note = '저장했다.'; } }] },
    { title: '저장 내보내기', sub: '긴 글자를 베껴 두었다가 다른 기기에서 가져올 수 있다', acts: [{ label: '보기', act: () => { win.note = 'export'; } }] },
    { title: '저장 가져오기', sub: '내보낸 글자를 붙여 넣는다. 지금 진행은 덮어쓴다', acts: [{ label: '열기', act: () => { win.note = 'import'; } }] },
    { title: '처음부터', sub: '지금 진행을 지우고 새로 시작한다', acts: [{ label: win.note === 'reset' ? '정말 지우기' : '지우기', act: () => { if (win.note === 'reset') { wipeSave(); location.reload(); } else win.note = 'reset'; } }] },
    win.note === 'export' ? { area: exportSave(), ro: true } : win.note === 'import' ? { area: '', go: (v) => { win.note = importSave(v) ? '가져왔다. 화면을 다시 불러온다.' : '글자가 맞지 않는다.'; } } : { text: win.note && win.note !== 'reset' ? win.note : '놀이 시간 ' + fmtTime(stats.play) + ' · 잡은 요괴 ' + stats.kills + ' · 쓰러진 횟수 ' + stats.deaths + ' · 낚은 물고기 ' + (stats.fish || 0) + ' · 도깨비 굴 ' + (stats.deep || 0) + '켜' }
  ];
}
function rowsShop(id, tab) {
  const rows = [], shop = SHOPS[id];
  if (tab === 0) {
    shop.gear.forEach((gid) => {
      const base = resolveBase(gid); if (!base) return;
      const b = ITEMS[base], own = inv.gear.some((it) => it.base === base), full = inv.gear.length >= BAG_MAX;
      rows.push({ ico: gearIco(base), g: b.g, title: b.name, sub: b.lv + '레벨 · ' + statText({ base: base, plus: 0, af: [] }), acts: [{ label: own ? '가짐' : b.price + '닢', dis: own || p.gold < b.price || full, act: () => { p.gold -= b.price; giveGear(makeGear(base, false), '샀다'); } }] });
    });
    shop.use.forEach((k) => { const u = USES[k]; rows.push({ ico: u.ico(), g: 0, title: u.name + ' (가진 것 ' + (inv.use[k] || 0) + ')', sub: '체력을 ' + healOf(k) + ' 채운다', acts: [{ label: u.price + '닢', dis: p.gold < u.price, act: () => { p.gold -= u.price; giveUse(k, 1, true); Snd.sfx('coin'); } }] }); });
    (shop.mats || []).forEach((k) => { const m = MATS[k]; rows.push({ ico: SPR.mat[m.ico], g: 0, title: m.name + ' (가진 것 ' + (inv.mats[k] || 0) + ')', sub: '내 집 텃밭에 뿌린다', acts: [{ label: m.price + '닢', dis: p.gold < m.price, act: () => { p.gold -= m.price; giveMat(k, 1, true); Snd.sfx('coin'); } }] }); });
    if (!rows.length) rows.push({ text: '파는 물건이 없다.' });
    if (id === 'smith' && !p.cls) rows.push({ text: '길을 고르면 그 길의 무기를 여기서 판다.' });
  } else if (tab === 1) {
    RECIPES.forEach((r, i) => {
      if (r.at !== id) return;
      const base = resolveBase(r.base); if (!base) return;
      const b = ITEMS[base], ok = Object.keys(r.need).every((k) => (inv.mats[k] || 0) >= r.need[k]) && p.gold >= r.gold && inv.gear.length < BAG_MAX && (!r.cond || r.cond());
      rows.push({ ico: gearIco(base), g: b.g, title: b.name, sub: b.lv + '레벨 · ' + statText({ base: base, plus: 0, af: [] }) + ' · ' + Object.keys(r.need).map((k) => MATS[k].name + ' ' + (inv.mats[k] || 0) + '/' + r.need[k]).join(', ') + (r.gold ? ' · ' + r.gold + '닢' : '') + (r.cond && !r.cond() ? ' · ' + r.condTxt : ''),
        acts: [{ label: inv.pin === i ? '찜 풀기' : '찜', act: () => { inv.pin = inv.pin === i ? null : i; } }, { label: '만들기', dis: !ok, act: () => { for (const k in r.need) inv.mats[k] -= r.need[k]; p.gold -= r.gold; Snd.sfx('forge'); giveGear(makeGear(base, true), '만들었다'); } }], on: inv.pin === i });
    });
    if (!rows.length) rows.push({ text: '여기서는 만들 수 있는 것이 없다.' });
    else rows.unshift({ text: '만들 때마다 붙는 말이 달라진다. 찜해 두면 모은 재료가 화면에 늘 보인다.' });
  } else if (tab === 2) {
    rows.push({ text: '숫돌 조각과 엽전을 들여 벼린다. 실패해도 물건은 상하지 않는다. 가진 숫돌 조각 ' + (inv.mats.stone || 0) + '개.' });
    inv.gear.filter((it) => ITEMS[it.base].slot !== 'a').sort((a, b) => (slotOf(b) ? 1 : 0) - (slotOf(a) ? 1 : 0)).forEach((it) => {
      const b = ITEMS[it.base];
      if (it.plus >= 9) { rows.push({ ico: gearIco(it), g: b.g, title: gearName(it), sub: '더 벼릴 수 없다', dis: true }); return; }
      const cost = (20 + b.lv * 12) * (it.plus + 1), st = PLUS.stone[it.plus], rate = Math.min(100, PLUS.rate[it.plus] + (flags.town_forge ? 5 : 0));
      rows.push({ ico: gearIco(it), g: b.g, title: gearName(it) + ' → +' + (it.plus + 1), sub: '성공 ' + rate + '% · 숫돌 ' + st + ' · ' + cost + '닢' + (slotOf(it) ? ' · 착용 중' : ''),
        acts: [{ label: '벼리기', dis: p.gold < cost || (inv.mats.stone || 0) < st, act: () => forge(it, cost, st, rate) }] });
    });
  } else {
    const list = inv.gear.filter((it) => !slotOf(it));
    const junk = list.filter((it) => ITEMS[it.base].g === 0 && !it.plus);
    if (junk.length > 1) rows.push({ title: '보통 등급 ' + junk.length + '점을 한꺼번에', sub: '벼리지 않은 보통 장비만', acts: [{ label: junk.reduce((s, it) => s + sellPrice(it), 0) + '닢', act: () => { junk.forEach((it) => { p.gold += sellPrice(it); inv.gear.splice(inv.gear.indexOf(it), 1); }); Snd.sfx('coin'); hudDirty = true; } }] });
    list.forEach((it) => { const b = ITEMS[it.base]; rows.push({ ico: gearIco(it), g: b.g, title: gearName(it), sub: GRADES[b.g].n + ' · ' + statText(it), acts: [{ label: sellPrice(it) + '닢', act: () => { p.gold += sellPrice(it); inv.gear.splice(inv.gear.indexOf(it), 1); Snd.sfx('coin'); hudDirty = true; } }] }); });
    if (!list.length) rows.push({ text: '팔 장비가 없다. 입고 있는 것은 팔 수 없다.' });
    Object.keys(USES).forEach((k) => {          // 낚은 물고기
      const u = USES[k], n = inv.use[k] || 0;
      if (!u.sell || !n) return;
      rows.push({ ico: u.ico(), g: u.keep ? 3 : 0, title: u.name + ' ' + n + (u.fish ? '마리' : '개'), sub: '하나에 ' + u.sell + '닢', acts: [{ label: '하나', act: () => { inv.use[k]--; p.gold += u.sell; Snd.sfx('coin'); hudDirty = true; } }].concat(u.keep ? [] : [{ label: '전부 ' + u.sell * n + '닢', act: () => { p.gold += u.sell * inv.use[k]; inv.use[k] = 0; Snd.sfx('coin'); hudDirty = true; } }]) });
    });
  }
  return rows;
}
function forge(it, cost, st, rate) {
  p.gold -= cost; inv.mats.stone -= st; hudDirty = true;
  if (rand() * 100 < rate) { it.plus++; recalc(); Snd.sfx('forge'); log(gearName(it) + ' 완성! 쇳소리가 맑다.', 'g' + Math.max(1, ITEMS[it.base].g)); }
  else { Snd.sfx('fail'); log('불꽃만 튀었다. 벼리기에 실패했다. 물건은 멀쩡하다.', 'warn'); }
  saveSoon();
}
function rowsBoard() {
  const B = todayBounties(), rows = [{ text: '날마다 석 장이 새로 붙는다. 오늘은 ' + dayNo + '째 날.' }];
  B.list.forEach((b) => {
    const def = MOBS[b.mob], got = Math.max(0, bountyGot(b)), full = got >= b.n;
    const ico = b.kind === 'mat' ? SPR.mat[MATS[b.mat].ico] : b.kind === 'fish' ? SPR.fish.f2 : b.kind === 'deep' ? SPR.gobl : SPR[def.spr];
    const what = b.kind === 'mat' ? MATS[b.mat].name + ' ' + b.n + '개 모아 오기' : b.kind === 'fish' ? '물고기 ' + b.n + '마리 낚기' : b.kind === 'deep' ? '도깨비 굴 ' + b.n + '켜 내려가기' : def.name + (def.elite ? ' 잡기' : ' ' + b.n + '마리');
    rows.push({ ico: ico, g: def && def.elite ? 2 : 0, title: (b.fest ? b.fest + ' · ' : '') + what, g2: b.fest, sub: '엽전 ' + b.gold + '닢 · 경험 ' + b.exp + ' · 숫돌 조각 ' + b.stone + (b.taken && !b.paid ? ' · ' + Math.min(got, b.n) + '/' + b.n : ''),
      acts: [{ label: b.paid ? '끝' : !b.taken ? '받기' : full ? '받아 가기' : '하는 중', dis: b.paid || (b.taken && !full), act: () => { if (!b.taken) { b.taken = true; if (b.kind === 'fish') b.base = stats.fish || 0; if (b.kind === 'deep') b.base = stats.floors || 0; Snd.sfx('gong'); } else bountyPay(b); } }], on: b.taken && !b.paid });
  });
  return rows;
}
function renderWin() {
  const menu = win.kind === 'menu', shop = win.kind.indexOf('shop:') === 0, cook = win.kind.indexOf('cook:') === 0, keep = el.winList.scrollTop;
  const tabs = menu ? MENU_TABS : shop ? SHOP_TABS : null;
  el.winTitle.textContent = menu ? (branchOf() ? branchOf().name : p.cls ? CLASSES[p.cls].name : '길손') + ' · ' + p.lv + '레벨' : shop ? NPCS[win.kind.slice(5)].name + ' · 엽전 ' + p.gold + '닢' : cook ? (win.kind === 'cook:doctor' ? '약방' : '주막 부엌') + ' · 엽전 ' + p.gold + '닢' : win.kind === 'town' ? '마을 일 · 엽전 ' + p.gold + '닢' : win.kind === 'travel' ? '장승 길' : '관아 방';
  el.winTabs.textContent = ''; el.winTabs.hidden = !tabs;
  if (tabs) tabs.forEach((t, i) => { const b = document.createElement('button'); b.type = 'button'; b.tabIndex = -1; b.className = 'tab' + (i === win.tab ? ' on' : ''); b.textContent = t; b.addEventListener('click', () => { win.tab = i; win.note = ''; el.winList.scrollTop = 0; renderWin(); }); el.winTabs.appendChild(b); });
  const rows = menu ? [rowsBag, rowsSkills, rowsMasks, rowsQuests, rowsBest, rowsMap, rowsSettings][win.tab]() : shop ? rowsShop(win.kind.slice(5), win.tab) : cook ? rowsCook(win.kind.slice(5)) : win.kind === 'town' ? rowsTown() : win.kind === 'travel' ? rowsTravel() : rowsBoard();
  el.winSub.hidden = true; el.winList.textContent = ''; win.acts = [];
  const again = (fn) => () => { fn(); renderWin(); };
  rows.forEach((r) => {
    let node;
    if (r.sec) { node = document.createElement('div'); node.className = 'win-sec'; node.textContent = r.sec; }
    else if (r.text) { node = document.createElement('div'); node.className = 'win-text'; node.textContent = r.text; }
    else if (r.area != null) {
      node = document.createElement('div'); node.className = 'win-area';
      const ta = document.createElement('textarea'); ta.value = r.area; ta.readOnly = !!r.ro; ta.rows = 4; ta.id = 'save-area'; node.appendChild(ta);
      const b = document.createElement('button'); b.type = 'button'; b.className = 'rt'; b.textContent = r.ro ? '베끼기' : '가져오기';
      b.addEventListener('click', () => { if (r.ro) { ta.select(); try { navigator.clipboard.writeText(ta.value).then(() => { b.textContent = '베꼈다'; }, () => {}); } catch (e) { /* 손으로 고른 글자를 베끼면 된다 */ } } else { r.go(ta.value); renderWin(); } });
      node.appendChild(b);
    } else if (r.chips) {
      node = document.createElement('div'); node.className = 'chips';
      r.chips.forEach((q) => { const b = document.createElement('button'); b.type = 'button'; b.tabIndex = -1; b.className = 'chip' + (q[0] === r.cur ? ' on' : ''); b.textContent = q[1]; b.addEventListener('click', again(() => r.pick(q[0]))); node.appendChild(b); });
    } else if (r.mats) {
      node = document.createElement('div'); node.className = 'mats';
      r.mats.forEach((m) => { const q = document.createElement('span'), c = document.createElement('canvas'); drawIcon(c, m[0], 2); q.appendChild(c); q.appendChild(document.createTextNode(m[1] + ' ' + m[2])); node.appendChild(q); });
    } else if (r.eqs) {
      node = document.createElement('div'); node.className = 'eqs';
      SLOTS.forEach((sl) => { const it = inv.eq[sl], cell = document.createElement('span'), lb = document.createElement('small'); cell.className = 'eq'; cell.appendChild(iconBox(it && gearIco(it), it ? ITEMS[it.base].g : 0)); lb.textContent = SLOT_NAMES[sl]; cell.appendChild(lb); node.appendChild(cell); });
      const mc = document.createElement('span'), ml = document.createElement('small'); mc.className = 'eq'; mc.appendChild(iconBox(p.mask && SPR.mask[p.mask], p.mask ? MASKS[p.mask].g : 0)); ml.textContent = '탈'; mc.appendChild(ml); node.appendChild(mc);
      const st = document.createElement('div'); st.className = 'eq-st';
      const sets = Object.keys(p.sets || {}).filter((k) => p.sets[k] >= 2).map((k) => SETS[k].name + ' ' + p.sets[k] + '점');
      st.textContent = '공격 ' + p.atk[0] + '~' + p.atk[1] + ' · 급소 ' + Math.round(p.critP * 100) + '% · 방어 ' + p.def + ' (피해 -' + Math.round((1 - defCut()) * 100) + '%)\n체력 ' + p.mhp + ' · 기력 ' + p.mmp + (sets.length ? '\n' + sets.join(', ') : '');
      node.appendChild(st);
    } else if (r.slots) {
      node = document.createElement('div'); node.className = 'eqs';
      p.slots.forEach((id, i) => {
        const cell = document.createElement('button'), lb = document.createElement('small'), ico = id === 'stone' && p.mask && MASK_SKILL[p.mask] ? SPR.mask[p.mask] : id && SPR.skill[id];
        cell.type = 'button'; cell.tabIndex = -1; cell.className = 'eq pick' + (win.slot === i ? ' sel' : ''); cell.appendChild(iconBox(ico, id ? 2 : 0)); lb.textContent = (i + 1) + '번 칸'; cell.appendChild(lb);
        cell.addEventListener('click', again(() => slotPick(i))); node.appendChild(cell);
      });
      const st = document.createElement('div'); st.className = 'eq-st';
      st.textContent = win.slotNote || (win.slot != null ? (win.slot + 1) + '번 칸을 골랐다. 아래에서 올릴 기술을 누르자.\n칸을 한 번 더 누르면 비운다.' : '칸을 누른 다음 기술을 누르면 그 칸에 들어간다.\n기술만 누르면 빈 칸에 올리거나 내린다.');
      node.appendChild(st);
    } else {
      node = document.createElement('div'); node.className = 'row' + (r.dis ? ' dis' : '') + (r.on ? ' on' : '') + (r.dim ? ' dim' : '');
      if (r.ico) node.appendChild(iconBox(r.ico, r.g));
      const nm = document.createElement('span'), t = document.createElement('span');
      nm.className = 'nm'; t.className = 'g' + (r.g || 0); t.textContent = r.title; nm.appendChild(t);
      if (r.sub) { const q = document.createElement('small'); q.textContent = r.sub; nm.appendChild(q); }
      node.appendChild(nm);
      (r.acts || []).forEach((a) => {
        const b = document.createElement('button'); b.type = 'button'; b.tabIndex = -1; b.className = 'rt' + (a.dis ? ' dis' : ''); b.textContent = a.label;
        if (!a.dis) { const fn = again(a.act); b.addEventListener('click', fn); win.acts.push({ el: b, act: fn }); }
        node.appendChild(b);
      });
    }
    el.winList.appendChild(node);
  });
  win.sel = clamp(win.sel, 0, Math.max(0, win.acts.length - 1));
  if (!TOUCH && win.acts[win.sel]) win.acts[win.sel].el.classList.add('sel');
  el.winList.scrollTop = keep;
  if (hudDirty) hud();
}
function openWin(kind, tab) {
  if (p.dead || dlg.open || paused || titleOpen || fade.mode) return;
  win.open = true; win.kind = kind; win.tab = tab || 0; win.sel = 0; win.at = performance.now(); win.note = '';
  keys.attack = false; keys.dirs.length = 0; tapDir = null;
  el.win.hidden = false; el.winList.scrollTop = 0;
  renderWin(); Snd.sfx('talk');
}
const openShop = (id) => openWin('shop:' + id, 0);
const openBoard = () => openWin('board', 0);
function closeWin() { if (!win.open) return; win.open = false; el.win.hidden = true; saveSoon(); }
function winMove(k) {
  if (k === 'left' || k === 'right') { const tabs = win.kind === 'menu' ? MENU_TABS : win.kind.indexOf('shop:') === 0 ? SHOP_TABS : null; if (tabs) { win.tab = (win.tab + (k === 'right' ? 1 : tabs.length - 1)) % tabs.length; win.sel = 0; win.note = ''; el.winList.scrollTop = 0; renderWin(); } return; }
  if (!win.acts.length) return;
  win.sel = clamp(win.sel + (k === 'down' ? 1 : -1), 0, win.acts.length - 1);
  win.acts.forEach((a, i) => a.el.classList.toggle('sel', i === win.sel));
  win.acts[win.sel].el.scrollIntoView({ block: 'nearest' });
}
function winAct() {
  if (performance.now() - win.at < 400) return;
  const a = win.acts[win.sel]; if (a) a.act();
}
function sndLabel() { el.sndBtn.classList.toggle('off', Snd.isMuted()); }

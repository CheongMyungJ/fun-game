// ===== 화면: 마을 탭, 던전 HUD, 창(모달) =====
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = n => { n = +n || 0; return Math.abs(n) >= 100 ? Math.round(n).toLocaleString('ko-KR') : String(Math.round(n * 10) / 10); };
const ico = (name, cls) => `<img class="ico ${cls || ''}" src="${ICON[name]}" alt="">`;
const cur = (icon, n) => `<span class="cur">${ico(icon)}<b>${fmt(n)}</b></span>`;
const bar = (cls, v, max, label) => `<div class="bar ${cls}"><i style="width:${clamp(v / max * 100, 0, 100)}%"></i>${label ? `<b>${label}</b>` : ''}</div>`;

const UI = { screen: 'title', tab: 'go', startFloor: 0, forgeId: 0, forgeMsg: null, modal: null, pendingStairs: false, confirmNew: false };
const TABS = [['go', '원정'], ['gear', '장비'], ['forge', '대장간'], ['shop', '상점'], ['ach', '업적']];

function show(name) {
  UI.screen = name;
  for (const s of ['title', 'town', 'dungeon']) $('#' + s).hidden = s !== name;
  if (name === 'town') renderTown();
  if (name === 'dungeon') { fitCanvas(); renderDungeon(); kick(); }
  if (name === 'title') renderTitle();
}

function toast(html, cls) {
  const d = document.createElement('div');
  d.className = 'toast ' + (cls || '');
  d.innerHTML = html;
  $('#toasts').appendChild(d);
  setTimeout(() => d.classList.add('out'), 2600);
  setTimeout(() => d.remove(), 3000);
}

function openModal(html, kind) {
  UI.modal = kind || 'info';
  $('#modal-box').innerHTML = html;
  $('#modal').hidden = false;
  const b = $('#modal-box .primary');
  if (b) b.focus({ preventScroll: true });
}
function closeModal() {
  UI.modal = null;
  $('#modal').hidden = true;
  refresh();
}
// 지금 보이는 화면을 다시 그린다
function refresh() {
  if (UI.modal === 'bag') bagModal();
  if (UI.screen === 'town') renderTown();
  else if (UI.screen === 'dungeon') renderDungeon();
}
function changed() { Store.touch(); refresh(); }

// ----- 타이틀 -----
function renderTitle() {
  const best = Store.best(), checking = Store.cloud === 'checking';
  $('#title-save').innerHTML = checking ? '<p class="dim">저장된 모험을 확인하는 중…</p>'
    : best ? `<p class="save-line"><b>Lv.${best.hero.lvl} 모험가</b><span>최고 지하 ${best.maxFloor}층 · 처치 ${fmt(best.st.kills)}</span></p>`
    : '<p class="dim">아직 아무도 바닥을 보지 못한 던전.</p>';
  let h;
  if (UI.confirmNew) {
    h = `<p class="warn-text">지금까지의 진행 상황이 모두 사라집니다.</p>
      <button class="btn danger" data-act="new-yes">지우고 새로 시작</button>
      <button class="btn" data-act="new-no">취소</button>`;
  } else if (best) {
    h = `<button class="btn primary big" data-act="continue" ${checking ? 'disabled' : ''}>이어하기</button>
      <button class="btn" data-act="new" ${checking ? 'disabled' : ''}>새 게임</button>`;
  } else {
    h = `<button class="btn primary big" data-act="new" ${checking ? 'disabled' : ''}>모험 시작</button>`;
  }
  $('#title-btns').innerHTML = h;
  $('#title-hint').textContent = Store.cloud === 'on' ? '진행 상황은 자동으로 저장되며 다른 기기에서도 이어집니다.' : '진행 상황은 이 브라우저에 자동으로 저장됩니다.';
}

// ----- 마을 -----
function renderTown() {
  const st = heroStats();
  $('#town-head').innerHTML = `<div class="th-l"><h2>모험가의 쉼터</h2><span class="dim">Lv.${S.hero.lvl} · 전투력 ${fmt(power(st))}</span></div>
    <div class="th-r">${cur('i_gold', S.gold)}${cur('i_stone', S.stones)}<button class="ibtn" data-act="sound" aria-label="소리 켜고 끄기">${S.opt.sound ? '소리 켬' : '소리 끔'}</button></div>`;
  const dots = { go: S.hero.pts > 0, ach: ACH.some(a => S.ach[a.id] === 1) };
  $('#tabs').innerHTML = TABS.map(([k, n]) => `<button class="tab${UI.tab === k ? ' on' : ''}" data-act="tab" data-tab="${k}">${n}${dots[k] ? '<i class="dot"></i>' : ''}</button>`).join('');
  const body = $('#town-body'), top = body.scrollTop;
  body.innerHTML = ({ go: tabGo, gear: () => gearHTML(false), forge: tabForge, shop: tabShop, ach: tabAch })[UI.tab]();
  body.scrollTop = top;
}

function statRows(st) {
  const rows = [['공격력', fmt(st.atk)], ['방어력', fmt(st.def)], ['최대 체력', fmt(st.maxHp)],
    ['치명타 확률', fmt(st.crit) + '%'], ['치명타 피해', fmt(st.critMult * 100) + '%'], ['회피', fmt(st.dodge) + '%']];
  for (const [k, n] of [['leech', '흡혈'], ['onKill', '처치 시 회복'], ['goldP', '골드 획득'], ['xpP', '경험치 획득'], ['luck', '아이템 발견']]) {
    if (st[k]) rows.push([n, '+' + fmt(st[k]) + '%']);
  }
  return `<dl class="stats">${rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
}
function fitTag(pw, rec) {
  return pw >= rec * 0.85 ? '<span class="tag good">적정</span>' : pw >= rec * 0.65 ? '<span class="tag warn">도전</span>' : '<span class="tag bad">위험</span>';
}

function tabGo() {
  const h = S.hero, st = heroStats(), need = xpNeed(h.lvl), pw = power(st);
  const floors = startFloors();
  if (!UI.floorPicked || !floors.includes(UI.startFloor)) {
    // 감당할 수 있는 가장 깊은 출발 지점을 기본으로
    UI.startFloor = floors.filter(f => pw >= recPower(f) * 0.85).pop() || 1;
  }
  const f = UI.startFloor, rec = recPower(f), nextBoss = Math.ceil(f / 5) * 5;
  const alloc = [['str', '힘', '공격력 +1%'], ['vit', '체력', '최대 체력 +1.2%, 방어력 +0.5%'], ['agi', '민첩', '치명타 +0.25%, 회피 +0.12%']];
  const spent = h.str + h.vit + h.agi;
  const L = S.last;
  return `
  <section class="card hero-card">
    <div class="hero-top">
      <div class="portrait">${ico('hero', 'big')}</div>
      <div class="hero-id">
        <div class="h-name">Lv.${h.lvl} 모험가</div>
        ${bar('xp', h.xp, need, `경험치 ${fmt(h.xp)} / ${fmt(need)}`)}
        <div class="h-power"><span>전투력</span><b>${fmt(pw)}</b></div>
      </div>
    </div>
    ${statRows(st)}
  </section>
  <section class="card">
    <h3>능력치 <span class="pts${h.pts ? ' on' : ''}">남은 포인트 ${h.pts}</span></h3>
    <div class="alloc">${alloc.map(([k, n, d]) => `<div class="alloc-row"><b>${n} ${h[k]}</b><span class="dim">${d}</span><button class="btn sm" data-act="stat" data-k="${k}" ${h.pts ? '' : 'disabled'} aria-label="${n} 올리기">+1</button></div>`).join('')}</div>
    ${spent ? `<button class="btn ghost sm" data-act="reset-stats" ${S.gold >= resetCost() ? '' : 'disabled'}>능력치 초기화 (${fmt(resetCost())} 골드)</button>` : ''}
  </section>
  <section class="card depart">
    <h3>원정 출발</h3>
    <div class="floors">${floors.map(x => `<button class="chip${x === f ? ' on' : ''}" data-act="floor" data-f="${x}">지하 ${x}층</button>`).join('')}</div>
    <p class="rec">권장 전투력 <b>${fmt(rec)}</b> ${fitTag(pw, rec)}</p>
    <p class="dim">${nextBoss}층에 ${bossDef(nextBoss).name}${nextBoss > S.bossFloor ? ` — 쓰러뜨리면 지하 ${nextBoss + 1}층에서 바로 출발할 수 있습니다.` : '.'}</p>
    <p class="supplies">${ico('potion')} 포션 ${h.potions}/${potionCap()} ${ico('i_scroll')} 귀환 주문서 ${h.scrolls}</p>
    <button class="btn primary big" data-act="go">지하 ${f}층으로 출발</button>
  </section>
  ${L ? `<section class="card last"><h3>지난 원정</h3><p>${L.reason === 'death' ? `지하 ${L.floor}층에서 ${esc(L.killer)}에게 쓰러짐` : `지하 ${L.floor}층에서 귀환`} · 처치 ${L.kills} · 골드 +${fmt(L.gold - L.lost)}</p></section>` : ''}`;
}

// ----- 장비 -----
function mainText(it) {
  return ['atk', 'def', 'hp'].filter(k => it.b[k]).map(k => `${STAT_NAME[k]} ${fmt(itemStat(it, k))}`).join(' · ');
}
function cell(it, act, sel) {
  const up = !isEquipped(it) && powerDelta(it) > 0;
  return `<button class="cell r${it.rar}${sel ? ' sel' : ''}" data-act="${act}" data-id="${it.id}" aria-label="${esc(itemName(it))}">
    ${ico(itemBase(it).icon)}${it.enh ? `<span class="c-enh">+${it.enh}</span>` : ''}${up ? '<span class="c-up">▲</span>' : ''}${it.lock ? '<span class="c-lock">잠금</span>' : ''}<span class="c-lv">${it.ilvl}</span></button>`;
}
function sortedInv() {
  return S.inv.slice().sort((a, b) => b.rar - a.rar || b.ilvl - a.ilvl || SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot) || a.id - b.id);
}
function gearHTML(inDungeon) {
  const eq = SLOTS.map(sl => {
    const it = S.equip[sl];
    return it ? `<button class="eq r${it.rar}" data-act="item" data-id="${it.id}">${ico(itemBase(it).icon)}<span class="eq-n">${esc(itemName(it))}</span><span class="eq-s">${mainText(it)}</span></button>`
      : `<div class="eq empty">${ico(SLOT_ICON[sl], 'faint')}<span class="eq-n dim">${SLOT_NAME[sl]} 없음</span></div>`;
  }).join('');
  const inv = sortedInv();
  const junk = r => S.inv.filter(i => i.rar <= r && !i.lock && !i.enh).length;
  return `
  <section class="card">
    <h3>착용 중</h3>
    <div class="eq-list">${eq}</div>
  </section>
  <section class="card">
    <h3>가방 <span class="pts">${S.inv.length} / ${bagCap()}</span></h3>
    ${inv.length ? `<div class="grid">${inv.map(it => cell(it, 'item')).join('')}</div>
      <p class="dim legend">▲ 지금 장비보다 강함 · 왼쪽 위 숫자는 강화, 오른쪽 아래는 아이템 레벨</p>`
      : '<p class="dim">가방이 비어 있습니다. 던전에서 장비를 주워 오세요.</p>'}
    <div class="bulk">
      <span class="dim">일괄 분해</span>
      ${[0, 1, 2].map(r => `<button class="btn sm" data-act="bulk" data-mode="dis" data-r="${r}" ${junk(r) ? '' : 'disabled'}>${RARITY[r].name}${r ? ' 이하' : ''}</button>`).join('')}
    </div>
    ${inDungeon ? '' : `<div class="bulk">
      <span class="dim">일괄 판매</span>
      ${[0, 1, 2].map(r => `<button class="btn sm" data-act="bulk" data-mode="sell" data-r="${r}" ${junk(r) ? '' : 'disabled'}>${RARITY[r].name}${r ? ' 이하' : ''}</button>`).join('')}
    </div>`}
    <p class="dim legend">일괄 정리는 잠그거나 강화한 장비를 건드리지 않습니다.</p>
  </section>`;
}

function itemLines(it) {
  const base = itemBase(it), lines = [];
  for (const k of ['atk', 'def', 'hp']) if (it.b[k]) lines.push(`<li><b>${STAT_NAME[k]} ${fmt(itemStat(it, k))}</b>${it.enh ? ` <span class="dim">(기본 ${fmt(it.b[k])})</span>` : ''}</li>`);
  if (base.imp) for (const k in base.imp) lines.push(`<li>${OPTS[k].name} +${fmt(base.imp[k])}% <span class="dim">(고유)</span></li>`);
  for (const k in it.o) lines.push(`<li class="opt">${OPTS[k].name} +${fmt(it.o[k])}%</li>`);
  return lines.join('');
}
function itemModal(id) {
  const it = findItem(id);
  if (!it) return closeModal();
  const worn = isEquipped(it), inDungeon = !!S.run, fromBag = UI.modal === 'bag' || (UI.modal === 'item' && UI.modalFrom === 'bag');
  const d = worn ? 0 : powerDelta(it), curIt = S.equip[it.slot];
  UI.modalFrom = fromBag ? 'bag' : '';
  openModal(`
    <div class="item-head r${it.rar}">${ico(itemBase(it).icon, 'big')}<div><h3>${esc(itemName(it))}</h3><p class="dim">${RARITY[it.rar].name} ${SLOT_NAME[it.slot]} · 아이템 레벨 ${it.ilvl}${worn ? ' · 착용 중' : ''}</p></div></div>
    <ul class="item-lines">${itemLines(it)}</ul>
    ${worn ? '' : `<p class="delta ${d > 0 ? 'good' : d < 0 ? 'bad' : ''}">장착하면 전투력 ${d > 0 ? '▲ +' + fmt(d) : d < 0 ? '▼ ' + fmt(d) : '변화 없음'}</p>
      ${curIt ? `<p class="dim">지금 착용: ${esc(itemName(curIt))} — ${mainText(curIt)}</p>` : ''}`}
    <div class="btn-col">
      ${worn ? '' : `<button class="btn primary" data-act="equip" data-id="${it.id}">장착</button>`}
      ${worn ? '' : `<div class="btn-row">
        ${inDungeon ? '' : `<button class="btn" data-act="sell" data-id="${it.id}" ${it.lock ? 'disabled' : ''}>판매 +${fmt(sellValue(it))} 골드</button>`}
        <button class="btn" data-act="dismantle" data-id="${it.id}" ${it.lock ? 'disabled' : ''}>분해 +${stoneValue(it)} 강화석</button>
      </div>
      <button class="btn ghost" data-act="lock" data-id="${it.id}">${it.lock ? '잠금 풀기' : '잠그기 (판매·분해 방지)'}</button>`}
      ${!inDungeon && it.enh < ENH_MAX ? `<button class="btn ghost" data-act="to-forge" data-id="${it.id}">대장간에서 강화하기</button>` : ''}
      <button class="btn ghost" data-act="close">닫기</button>
    </div>`, 'item');
}
function bagModal() {
  openModal(`<div class="modal-top"><h3>가방</h3><button class="btn sm" data-act="close">닫기</button></div>
    <p class="supplies">${ico('potion')} 포션 ${S.hero.potions}/${potionCap()} ${ico('i_scroll')} 귀환 주문서 ${S.hero.scrolls}
    <button class="btn sm" data-act="scroll" ${S.hero.scrolls ? '' : 'disabled'}>귀환 주문서 사용</button></p>
    ${gearHTML(true)}`, 'bag');
}

// ----- 대장간 -----
function tabForge() {
  const all = SLOTS.map(sl => S.equip[sl]).filter(Boolean).concat(sortedInv());
  let it = findItem(UI.forgeId);
  if (!it) { it = S.equip.weapon || all[0]; UI.forgeId = it ? it.id : 0; }
  if (!it) return '<section class="card"><p class="dim">강화할 장비가 없습니다.</p></section>';
  const max = it.enh >= ENH_MAX, c = max ? null : enhCost(it), ch = max ? 0 : enhChance(it);
  const m0 = enhMult(it.enh), m1 = enhMult(it.enh + 1);
  const prev = max ? '' : ['atk', 'def', 'hp'].filter(k => it.b[k]).map(k => `<div><dt>${STAT_NAME[k]}</dt><dd>${fmt(it.b[k] * m0)} <i>→</i> <b>${fmt(it.b[k] * m1)}</b></dd></div>`).join('');
  const msg = UI.forgeMsg;
  const targets = it.enh > 0 ? all.filter(x => x !== it && x.slot === it.slot && x.enh < it.enh) : [];
  return `
  <section class="card forge">
    <div class="forge-head r${it.rar}">
      ${ico(itemBase(it).icon, 'big')}
      <div><h3>${esc(itemName(it))}</h3><p class="dim">${RARITY[it.rar].name} ${SLOT_NAME[it.slot]} · 아이템 레벨 ${it.ilvl}${isEquipped(it) ? ' · 착용 중' : ''}</p></div>
    </div>
    ${msg ? `<p class="forge-msg ${msg.ok ? 'ok' : 'fail'}">${msg.text}</p>` : ''}
    ${max ? '<p class="forge-max">최대 강화에 도달했습니다.</p>' : `
      <div class="forge-step"><span class="enh-now">+${it.enh}</span><i>→</i><span class="enh-next">+${it.enh + 1}</span>${[5, 10, 15].includes(it.enh + 1) ? '<span class="tag warn">도약 단계</span>' : ''}</div>
      <dl class="stats two">${prev}</dl>
      <p class="chance">성공 확률 <b>${ch}%</b>${it.fail ? ` <span class="dim">(실패 보정 +${Math.min(100, ENH_RATE[it.enh] + it.fail * ENH_PITY) - ENH_RATE[it.enh]}%)</span>` : ''}</p>
      <p class="cost">비용 <span class="${S.gold < c.gold ? 'bad' : ''}">${ico('i_gold')} ${fmt(c.gold)}</span> <span class="${S.stones < c.stones ? 'bad' : ''}">${ico('i_stone')} ${c.stones}</span></p>
      <button class="btn primary big" data-act="enhance" ${S.gold < c.gold || S.stones < c.stones ? 'disabled' : ''}>강화하기</button>
      <p class="dim legend">실패해도 장비는 그대로이고, 다음 성공 확률이 ${ENH_PITY}% 오릅니다.</p>`}
  </section>
  ${targets.length ? `<section class="card">
    <h3>강화 계승</h3>
    <p class="dim">이 장비의 +${it.enh}을 같은 부위의 다른 장비와 맞바꿉니다. 강화석이 들지 않고 실패하지 않습니다.</p>
    ${targets.map(x => { const g = transferCost(it, x); return `<div class="xfer"><span class="r${x.rar}">${esc(itemName(x))}</span><span class="dim">${mainText(x)}</span><button class="btn sm" data-act="transfer" data-id="${x.id}" ${S.gold < g ? 'disabled' : ''}>계승 ${fmt(g)} 골드</button></div>`; }).join('')}
  </section>` : ''}
  <section class="card">
    <h3>강화할 장비 고르기</h3>
    <div class="grid">${all.map(x => cell(x, 'forge-pick', x === it)).join('')}</div>
  </section>`;
}

// ----- 상점 -----
function tabShop() {
  const row = (k, n) => {
    const s = SHOP[k], p = s.price(), can = s.can();
    return `<div class="shop-row">${ico(s.icon, 'mid')}<div class="shop-info"><b>${s.name}</b><span class="dim">${s.desc}</span><span class="own">보유 ${s.own()}</span></div>
      <div class="shop-btns">${can ? `<button class="btn sm" data-act="buy" data-k="${k}" data-n="1" ${S.gold < p ? 'disabled' : ''}>${fmt(p)} 골드</button>
        ${n ? `<button class="btn sm ghost" data-act="buy" data-k="${k}" data-n="${n}" ${S.gold < p ? 'disabled' : ''}>${k === 'potion' ? '가득' : '×' + n}</button>` : ''}` : '<span class="tag">최대</span>'}</div></div>`;
  };
  return `<section class="card"><h3>소모품</h3>${row('potion', 99)}${row('scroll')}${row('stone', 10)}</section>
    <section class="card"><h3>영구 강화</h3>${row('upPotion')}${row('upBag')}</section>`;
}

// ----- 업적 -----
function tabAch() {
  const st = S.st;
  const rec = [['최고 도달', '지하 ' + S.maxFloor + '층'], ['몬스터 처치', fmt(st.kills)], ['보스 처치', fmt(st.bossKills)], ['원정 횟수', fmt(st.runs)],
    ['쓰러진 횟수', fmt(st.deaths)], ['최고 강화', '+' + st.maxEnh], ['강화 성공 / 실패', `${st.enhOk} / ${st.enhFail}`], ['누적 골드', fmt(st.goldEarned)]];
  const order = a => (S.ach[a.id] === 1 ? 0 : S.ach[a.id] === 2 ? 2 : 1);
  const list = ACH.slice().sort((a, b) => order(a) - order(b));
  const done = ACH.filter(a => S.ach[a.id]).length;
  return `<section class="card"><h3>기록</h3><dl class="stats">${rec.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl></section>
  <section class="card"><h3>업적 <span class="pts">${done} / ${ACH.length}</span></h3>
    ${list.map(a => {
      const s = S.ach[a.id] || 0, v = Math.min(a.goal, achValue(a.key));
      return `<div class="ach s${s}"><div class="ach-info"><b>${a.name}</b><span class="dim">${a.desc}</span>${s ? '' : bar('ach-bar', v, a.goal, `${fmt(v)} / ${fmt(a.goal)}`)}</div>
        <div class="ach-rw">${s === 2 ? '<span class="tag">받음</span>' : `<span class="rw">${ico('i_gold')}${fmt(a.gold)} ${ico('i_stone')}${a.stones}</span>${s === 1 ? `<button class="btn sm primary" data-act="claim" data-id="${a.id}">받기</button>` : ''}`}</div></div>`;
    }).join('')}
  </section>`;
}

// ----- 던전 -----
// 버튼을 새로 만들지 않고 글자만 바꾼다(자동 이동 중에 누른 버튼이 사라지지 않도록)
function put(el, text) { if (el.textContent !== text) el.textContent = text; }
function renderDungeon() {
  const r = S.run;
  if (!r) return;
  const h = S.hero, st = heroStats(), foes = visibleFoes().length;
  put($('#h-floor'), `지하 ${r.floor}층`);
  put($('#h-hp'), `${fmt(h.hp)} / ${fmt(st.maxHp)}`);
  $('#h-hpbar').style.width = clamp(h.hp / st.maxHp * 100, 0, 100) + '%';
  put($('#h-lv'), 'Lv.' + h.lvl);
  $('#h-xpbar').style.width = clamp(h.xp / xpNeed(h.lvl) * 100, 0, 100) + '%';
  put($('#h-gold'), fmt(S.gold));
  put($('#h-stone'), fmt(S.stones));
  const buffs = (r.guard > 0 ? `<span class="tag good">철벽 ${r.guard}</span>` : '') + (r.poison > 0 ? `<span class="tag bad">중독 ${r.poison}</span>` : '');
  if ($('#h-buffs').innerHTML !== buffs) $('#h-buffs').innerHTML = buffs;
  const logHtml = r.log.slice(-3).map(l => `<p class="${l.c}">${esc(l.t)}</p>`).join('');
  if (UI.logHtml !== logHtml) { UI.logHtml = logHtml; $('#log').innerHTML = logHtml; }
  const boss = r.mons.find(m => m.boss && m.awake);
  $('#boss-bar').hidden = !boss;
  if (boss) $('#boss-bar').innerHTML = `<span>${esc(boss.name)}</span>${bar('hp', boss.hp, boss.mhp)}`;
  SKILLS.forEach((sk, i) => {
    const el = $('#a-' + sk.id), locked = h.lvl < sk.lvl, cd = r.cds[sk.id] || 0;
    el.disabled = locked || cd > 0;
    el.classList.toggle('cd', cd > 0);
    el.title = sk.desc;
    put(el.lastElementChild, locked ? 'Lv.' + sk.lvl : cd ? cd + '턴' : String(i + 1));
  });
  $('#a-potion').disabled = !h.potions;
  put($('#a-potion').lastElementChild, h.potions + '개');
  put($('#a-auto').firstElementChild, foes ? '공격' : '탐색');
}

function stairsModal() {
  const r = S.run, h = S.hero, st = heroStats(), nf = r.floor + 1;
  openModal(`<h3>아래로 내려가는 계단</h3>
    <p>지하 ${nf}층으로 내려가거나, 얻은 것을 챙겨 마을로 돌아갑니다.</p>
    ${isBossFloor(nf) ? `<p class="warn-text">지하 ${nf}층에는 ${josa(bossDef(nf).name, '이', '가')} 기다립니다. 권장 전투력 ${fmt(recPower(nf))}</p>` : ''}
    <p class="dim">체력 ${fmt(h.hp)}/${fmt(st.maxHp)} · 포션 ${h.potions}개 · 이번 원정 골드 +${fmt(r.gold)} · 전투력 ${fmt(power(st))}</p>
    <div class="btn-col">
      <button class="btn primary big" data-act="descend">지하 ${nf}층으로 내려간다</button>
      <button class="btn" data-act="return">마을로 귀환한다</button>
      <button class="btn ghost" data-act="close">이 층을 더 둘러본다</button>
    </div>`, 'stairs');
}

function resultModal() {
  const L = S.last;
  if (!L) return;
  const dead = L.reason === 'death';
  openModal(`<h3 class="${dead ? 'bad' : 'good'}">${dead ? '쓰러졌다…' : '무사히 귀환했다'}</h3>
    <p>${dead ? `지하 ${L.floor}층에서 ${esc(L.killer)}에게 쓰러져 마을로 실려 왔습니다. 장비와 경험치는 그대로입니다.` : `지하 ${L.start}층에서 출발해 지하 ${L.floor}층까지 다녀왔습니다.`}</p>
    <dl class="stats">
      <div><dt>도달</dt><dd>지하 ${L.floor}층</dd></div>
      <div><dt>처치</dt><dd>${L.kills}마리</dd></div>
      <div><dt>골드</dt><dd>+${fmt(L.gold - L.lost)}${L.lost ? ` <span class="bad">(잃음 ${fmt(L.lost)})</span>` : ''}</dd></div>
      <div><dt>레벨</dt><dd>${L.lvl0 === L.lvl ? 'Lv.' + L.lvl : `Lv.${L.lvl0} → <b class="good">Lv.${L.lvl}</b>`}</dd></div>
    </dl>
    ${L.items.length ? `<p class="dim">획득한 장비 ${L.items.length}개</p><ul class="loot-list">${L.items.slice().sort((a, b) => b.r - a.r).slice(0, 12).map(i => `<li class="r${i.r}">${esc(i.n)}</li>`).join('')}${L.items.length > 12 ? `<li class="dim">외 ${L.items.length - 12}개</li>` : ''}</ul>` : ''}
    <div class="btn-col"><button class="btn primary big" data-act="close">확인</button></div>`, 'result');
}

// ----- 효과음(짧은 합성음) -----
const Sfx = {
  ctx: null,
  tone(f0, f1, dur, type, vol, delay) {
    const c = this.ctx, t = c.currentTime + (delay || 0), o = c.createOscillator(), g = c.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol || 0.05, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(c.destination);
    o.start(t); o.stop(t + dur + 0.02);
  },
  play(name) {
    if (!S || !S.opt.sound) return;
    try {
      if (!this.ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; this.ctx = new AC(); }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      const T = (a, b, d, ty, v, dl) => this.tone(a, b, d, ty, v, dl);
      if (name === 'hit') T(260, 120, 0.07, 'square', 0.04);
      else if (name === 'crit') { T(520, 180, 0.1, 'sawtooth', 0.06); T(780, 390, 0.08, 'square', 0.03, 0.03); }
      else if (name === 'hurt') T(140, 55, 0.14, 'sawtooth', 0.06);
      else if (name === 'pick') { T(660, 880, 0.06, 'square', 0.035); T(990, 1320, 0.08, 'square', 0.03, 0.06); }
      else if (name === 'lvl' || name === 'ok') [523, 659, 784, 1047].forEach((f, i) => T(f, f, 0.12, 'square', 0.04, i * 0.08));
      else if (name === 'big') [392, 523, 659, 784, 1047, 1319].forEach((f, i) => T(f, f, 0.14, 'square', 0.045, i * 0.07));
      else if (name === 'fail') { T(220, 110, 0.18, 'sawtooth', 0.05); T(160, 70, 0.2, 'sawtooth', 0.04, 0.12); }
      else if (name === 'warn') { T(330, 330, 0.08, 'square', 0.05); T(330, 330, 0.08, 'square', 0.05, 0.14); }
      else if (name === 'step') T(90, 70, 0.03, 'triangle', 0.02);
    } catch (e) { /* 소리를 못 내도 게임은 계속 */ }
  },
};
const sfx = n => Sfx.play(n);

/* 룰렛 디펜스 — 화면(UI), 입력, 게임 루프 */
(function (root) {
  'use strict';
  const RD = root.RD;
  const $ = (sel, el) => (el || document).querySelector(sel);
  const reducedMotion = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const G = {
    run: null, battle: null, R: null,
    setup: null, spun: false, spinning: false, rerolls: 2, rot: {},
    selId: null, selMonster: null, tab: 'wave',
    speed: 1, paused: false, drag: null, t: 0, acc: 0, endTimer: 0,
    sheetOpen: true, toastTimer: 0,
    selBarr: null, placing: false, ghost: null,
  };
  const face = (cls, lv, spec) => `<img class="face" src="${RD.heroPortrait(cls, lv, spec)}" alt="" style="background:${RD.CLASSES[cls].color}33">`;
  const mark = (spec) => `<span class="mark">${RD.SPECS[spec].mark}</span>`;
  const mface = (type) => `<img class="face enemy" src="${RD.monsterPortrait(type)}" alt="">`;
  const isPhone = () => !!(root.matchMedia && root.matchMedia('(max-width: 699px)').matches);
  RD.G = G;

  const gold = (n) => '<span class="g">' + n + '</span>';
  const WHEEL_COLORS = {
    squad: ['#7a5a1e', '#9a7426', '#5e4416'],
    relic: ['#4b3a86', '#6350a8', '#3a2c6b'],
    map: ['#1f5b4d', '#2b7463', '#18463b'],
    legion: ['#7a2f26', '#9b3f31', '#5e221b'],
  };

  /* ───────── 뼈대 ───────── */
  function build() {
    const app = $('#app');
    app.innerHTML = `
<section id="setup" class="screen">
  <header class="masthead">
    <p class="eyebrow">운명이 조건을 정하고, 판단이 승패를 가른다</p>
    <h1>룰렛 디펜스</h1>
    <p class="lede">네 개의 룰렛이 이번 판의 부대·유물·전장·적을 정합니다. 지형과 길목을 읽고, 배치와 강화로 스무 번의 공격을 막아내세요.</p>
  </header>
  <div class="wheels" id="wheels">${RD.WHEELS.map(wheelCard).join('')}</div>
  <footer class="setup-foot">
    <p id="setup-info" class="setup-info">룰렛을 돌려 이번 판의 조건을 받으세요.</p>
    <div class="setup-btns">
      <button class="btn ghost" data-act="help">게임 방법</button>
      <button id="btn-spin" class="btn primary" data-act="spin">룰렛 돌리기</button>
      <button id="btn-go" class="btn primary" data-act="go" hidden>이 조건으로 출정</button>
    </div>
  </footer>
</section>
<section id="game" class="screen" hidden>
  <header class="hud">
    <div class="hud-wave"><span class="label">웨이브</span><strong id="h-wave">1</strong><span class="of">/ ${RD.TOTAL_WAVES}</span></div>
    <div class="hud-stats">
      <span class="stat" title="성벽 체력">🏰<b id="h-gate">20</b></span>
      <span class="stat" title="골드">💰<b id="h-gold">0</b></span>
      <span class="stat" title="지휘력: 전장에 배치할 수 있는 유닛 수">🚩<b id="h-cap">0/4</b></span>
    </div>
    <div class="hud-ctrl">
      <button class="chip" data-act="speed" id="h-speed" aria-label="전투 속도">×1</button>
      <button class="chip" data-act="pause" id="h-pause" aria-label="일시 정지">⏸</button>
      <button class="chip" data-act="help" aria-label="게임 방법">?</button>
    </div>
  </header>
  <div class="stage">
    <div class="board-wrap" id="board-wrap"><canvas id="board" aria-label="전장"></canvas></div>
    <aside class="panel" id="panel">
      <nav class="tabs" id="tabs">
        <button data-act="tab" data-tab="wave">적 정보</button>
        <button data-act="tab" data-tab="shop">상점</button>
        <button data-act="tab" data-tab="unit">유닛</button>
        <button class="sheet-toggle" data-act="sheet" id="sheet-toggle" aria-label="패널 접기/펼치기">▾</button>
      </nav>
      <div class="panes">
        <section class="pane" data-pane="wave" id="pane-wave"></section>
        <section class="pane" data-pane="shop" id="pane-shop"></section>
        <section class="pane" data-pane="unit" id="pane-unit"></section>
      </div>
      <div class="actionbar" id="actionbar"></div>
    </aside>
  </div>
</section>
<div id="modal" class="modal" hidden><div class="modal-card" id="modal-card" role="dialog" aria-modal="true"></div></div>
<div id="toast" class="toast" hidden></div>`;
  }

  /* ───────── 룰렛 ───────── */
  function wheelCard(w) {
    const table = RD[w.table], keys = Object.keys(table), n = keys.length, seg = 360 / n;
    const cols = WHEEL_COLORS[w.key];
    let paths = '';
    keys.forEach((k, i) => {
      const a0 = ((i * seg - 90) * Math.PI) / 180, a1 = (((i + 1) * seg - 90) * Math.PI) / 180;
      const x0 = (100 * Math.cos(a0)).toFixed(2), y0 = (100 * Math.sin(a0)).toFixed(2);
      const x1 = (100 * Math.cos(a1)).toFixed(2), y1 = (100 * Math.sin(a1)).toFixed(2);
      const fill = cols[n % 2 === 0 ? i % 2 : i % 3];
      const mid = (i + 0.5) * seg;
      const fs = n > 12 ? 17 : n > 8 ? 21 : 27;
      paths += `<path d="M0 0 L${x0} ${y0} A100 100 0 0 1 ${x1} ${y1} Z" fill="${fill}" stroke="#12141f" stroke-width="1.5"/>` +
        `<text transform="rotate(${mid.toFixed(2)}) translate(0 -${n > 12 ? 76 : 68})" font-size="${fs}" text-anchor="middle" dominant-baseline="central">${table[k].icon}</text>`;
    });
    return `
<article class="wheel-card" data-wheel="${w.key}">
  <h2>${w.label}</h2>
  <div class="wheel">
    <svg viewBox="-108 -112 216 222" role="img" aria-label="${w.label} 룰렛">
      <circle r="104" fill="#0c0e16" stroke="#e9b949" stroke-width="3"/>
      <g class="spin" id="spin-${w.key}">${paths}</g>
      <circle r="13" fill="#12141f" stroke="#e9b949" stroke-width="3"/>
      <path d="M-11 -112 L11 -112 L0 -90 Z" fill="#e9b949" stroke="#12141f" stroke-width="2"/>
    </svg>
  </div>
  <div class="result" id="res-${w.key}"><strong>?</strong><p>아직 돌리지 않았습니다.</p></div>
  <button class="btn small" data-act="respin" data-wheel="${w.key}" disabled>이것만 다시 돌리기</button>
</article>`;
  }

  function resultHtml(key, id) {
    const w = RD.WHEELS.find((x) => x.key === key), d = RD[w.table][id];
    let desc = d.desc;
    if (key === 'squad') desc = d.desc + ' · 시작 골드 ' + d.gold;
    if (key === 'legion') desc = d.desc + ' 최종 보스: ' + (d.boss ? RD.MONSTERS[d.boss].name : '무작위');
    return `<strong>${d.icon} ${d.name}</strong><p>${desc}</p>`;
  }

  function spinWheel(key, order) {
    const w = RD.WHEELS.find((x) => x.key === key), keys = Object.keys(RD[w.table]);
    const id = RD.pick(Math.random, keys);
    G.setup[key] = id;
    const seg = 360 / keys.length, i = keys.indexOf(id);
    const target = 360 - (i + 0.5) * seg + (Math.random() - 0.5) * seg * 0.6;
    const prev = G.rot[key] || 0;
    const delta = (((target - prev) % 360) + 360) % 360;
    const rot = prev + 360 * (reducedMotion ? 1 : 4 + order) + delta;
    G.rot[key] = rot;
    const dur = reducedMotion ? 0.3 : 2.2 + order * 0.55;
    const el = $('#spin-' + key);
    el.style.transition = 'transform ' + dur + 's cubic-bezier(0.12, 0.75, 0.18, 1)';
    el.style.transform = 'rotate(' + rot + 'deg)';
    const res = $('#res-' + key);
    res.classList.remove('landed');
    res.innerHTML = '<strong>…</strong><p>룰렛이 돌아가는 중</p>';
    return new Promise((resolve) => setTimeout(() => {
      res.innerHTML = resultHtml(key, id);
      res.classList.add('landed');
      resolve();
    }, dur * 1000 + 60));
  }

  function refreshSetup() {
    $('#btn-spin').hidden = G.spun;
    $('#btn-go').hidden = !G.spun;
    $('#btn-go').disabled = G.spinning;
    $('#btn-spin').disabled = G.spinning;
    document.querySelectorAll('[data-act="respin"]').forEach((b) => { b.disabled = !G.spun || G.spinning || G.rerolls <= 0; });
    const info = $('#setup-info');
    if (!G.spun) info.textContent = G.spinning ? '운명이 정해지는 중…' : '룰렛을 돌려 이번 판의 조건을 받으세요.';
    else info.innerHTML = G.rerolls > 0
      ? `마음에 들지 않는 룰렛은 다시 돌릴 수 있습니다. <b>재회전권 ${G.rerolls}장</b>`
      : '재회전권을 모두 썼습니다. 이 조건으로 싸워야 합니다.';
  }

  async function spinAll() {
    if (G.spinning) return;
    G.spinning = true; G.setup = {}; refreshSetup();
    await Promise.all(RD.WHEELS.map((w, i) => spinWheel(w.key, i)));
    G.spinning = false; G.spun = true; refreshSetup();
  }
  async function respin(key) {
    if (G.spinning || !G.spun || G.rerolls <= 0) return;
    G.rerolls--; G.spinning = true; refreshSetup();
    await spinWheel(key, 0);
    G.spinning = false; refreshSetup();
  }

  function toSetup() {
    G.run = null; G.battle = null; G.spun = false; G.spinning = false; G.rerolls = 2; G.setup = null;
    for (const w of RD.WHEELS) $('#res-' + w.key).innerHTML = '<strong>?</strong><p>아직 돌리지 않았습니다.</p>';
    $('#game').hidden = true; $('#setup').hidden = false;
    closeModal(); refreshSetup();
  }

  function startRun() {
    if (!G.spun || G.spinning) return;
    const seed = (Math.random() * 0xffffffff) >>> 0;
    G.run = RD.newRun(G.setup, seed);
    G.battle = null; G.selId = null; G.selMonster = null; G.tab = 'wave'; G.paused = false; G.sheetOpen = !isPhone();
    G.selBarr = null; G.placing = false; G.ghost = null;
    $('#setup').hidden = true; $('#game').hidden = false;
    fitBoard(); refresh(true);
    toast('아래 대기석의 유닛을 전장 아무 곳에나 끌어다 놓으세요. 붉은 점선이 이번 웨이브에 적이 올 길입니다.', 5500);
  }

  /* ───────── 패널 ───────── */
  /* 몬스터의 주 공격 수치 (근접이 없는 몬스터는 고유 공격의 피해) */
  function monAtk(d, ms) {
    if (d.atk) return Math.round(ms.atk);
    const base = d.explode ? d.explode.dmg : d.bolt ? d.bolt.dmg : d.breath ? d.breath.dmg : d.swoop ? d.swoop.dmg : 0;
    return base ? Math.round(base * ms.pow) : 0;
  }
  function monsterRow(e) {
    const d = RD.MONSTERS[e.type], run = G.run, w = run.next;
    const ms = RD.monsterStats(run, e.type, { wave: w.index, affixes: w.affixes, elite: e.elite });
    const tags = d.tags.map((t) => `<span class="tag">${t}</span>`).join('');
    const label = e.boss ? `<span class="tag boss">${w.isFinal ? '최종 보스' : '중간 보스'}</span>` : e.elite ? `<span class="tag boss">정예${e.n > 1 ? ' ×' + e.n : ''}</span>` : `<span class="x">×${e.n}</span>`;
    const extra = e.elite ? ' 정예: 체력 3배, 공격력 1.5배.' : e.boss ? (ms.gate >= 999 ? ' 성벽에 닿으면 즉시 패배.' : ` 약화된 모습으로 먼저 나타난다. 성벽에 닿으면 성벽 −${ms.gate}.`) : '';
    const atk = monAtk(d, ms);
    const nums = `체력 <b>${Math.round(ms.hp)}</b>` + (atk ? ` · 공격 <b>${atk}</b>` : '') + (ms.armor ? ` · 장갑 <b>${ms.armor}</b>` : '');
    return `<li>${mface(e.type)}<div class="mon-body"><div class="mon-head"><b>${e.elite ? '정예 ' : ''}${d.name}</b>${label}${tags}</div><p class="mon-nums">${nums}</p><p>${d.desc}${extra}</p><p class="move"><b>${d.move[0]}</b> ${d.move[1]}</p></div></li>`;
  }

  /* 스무 웨이브 가운데 지금 어디인지 — 정예·보스 웨이브를 표시한 진행 띠 */
  function roadmap(run) {
    let cells = '';
    for (let w = 1; w <= RD.TOTAL_WAVES; w++) {
      const boss = RD.BOSS_WAVES.indexOf(w) >= 0, elite = !!RD.ELITE_WAVES[w];
      const cls = (w < run.wave ? 'done ' : w === run.wave ? 'now ' : '') + (boss ? 'boss' : elite ? 'elite' : '');
      cells += `<li class="${cls}" title="웨이브 ${w}${boss ? ' · 보스' : elite ? ' · 정예' : ''}">${boss ? '♛' : elite ? '◆' : ''}</li>`;
    }
    return `<ol class="road" aria-label="웨이브 ${run.wave} / ${RD.TOTAL_WAVES}">${cells}</ol>`;
  }

  function paneWave() {
    const run = G.run, w = run.next, b = G.battle;
    const legion = RD.LEGIONS[run.legion], map = RD.MAPS[run.mapId];
    const head = b
      ? `<h3>웨이브 ${w.index} 진행 중 <span class="count">남은 적 ${b.alive + (b.total - b.qi)}</span></h3>`
      : `<h3>다음 공격 — 웨이브 ${w.index} <span class="count">총 ${w.total}마리</span></h3>`;
    const sc = RD.waveScale(w.index), T = RD.TUNE;
    const lv = w.index === 1
      ? `<p class="lvline"><b>적 레벨 1</b> 웨이브가 오를 때마다 모든 적의 체력 +${(T.waveHp * 100).toFixed(1)}%, 공격력 +${(T.waveAtk * 100).toFixed(1)}%.</p>`
      : `<p class="lvline"><b>적 레벨 ${w.index}</b> 1웨이브보다 체력 <b>+${Math.round(sc.hpUp * 100)}%</b>, 공격력 <b>+${Math.round(sc.atkUp * 100)}%</b></p>`;
    const hint = b ? '<p class="hint">전투 중에도 유닛을 끌어 다른 곳으로 보낼 수 있습니다. 걸어가는 동안은 싸우지 못합니다.</p>' : '<p class="hint">붉은 점선은 적이 지형을 따라 성문까지 가는 가장 빠른 길, 푸른 점선은 비행 경로입니다. 웨이브마다 진입로가 달라지니 길목을 다시 읽으세요.</p>';
    const affix = w.affixes.map((id) => { const A = RD.AFFIXES[id]; return `<p class="affix">${A.icon} <b>변이: ${A.name}</b> — ${A.desc}</p>`; }).join('');
    const relics = run.relics.map((id) => `<li><span class="c-icon">${RD.RELICS[id].icon}</span><div><b>${RD.RELICS[id].name}</b> ${RD.RELICS[id].desc}</div></li>`).join('');
    const bosses = RD.BOSS_WAVES.map((bw, i) => `${bw}웨이브 ${i ? '최종' : '중간'} 보스: <b>${RD.MONSTERS[run.bosses[bw]].name}</b>`).join(' · ');
    return `${roadmap(run)}${head}${lv}${affix}<ul class="mon-list">${w.typeList.map(monsterRow).join('')}</ul>${hint}
<h3>이번 판의 조건</h3>
<ul class="cond-list">
  <li><span class="c-icon">${legion.icon}</span><div><b>${legion.name}</b> ${legion.desc}<br>${bosses}</div></li>
  <li><span class="c-icon">${map.icon}</span><div><b>${map.name}</b> ${map.desc}</div></li>
  ${relics}
</ul>`;
  }

  function paneShop() {
    const run = G.run;
    if (G.battle) return '<h3>상점</h3><p class="hint">전투 중에는 상점을 이용할 수 없습니다.</p>';
    const rc = RD.rerollCost(run);
    const offers = run.shop.offers.map((o, i) => {
      const cost = RD.offerCost(run, o);
      const cant = o.sold || run.gold < cost;
      if (o.kind === 'relic') {
        const d = RD.RELICS[o.id];
        return `<li class="offer relic ${o.sold ? 'sold' : ''}"><span class="o-icon">${d.icon}</span><div class="o-body"><b>${d.name}</b><span class="tag">유물</span><p>${d.desc}</p></div><button class="btn buy" data-act="buy" data-i="${i}" ${cant ? 'disabled' : ''}>${o.sold ? '구매함' : gold(cost)}</button></li>`;
      }
      const C = RD.CLASSES[o.cls];
      return `<li class="offer ${o.sold ? 'sold' : ''}">${face(o.cls, o.lv)}<div class="o-body"><b>${C.name}${o.lv > 1 ? ' <span class="stars">★★</span>' : ''}</b><span class="tag">${C.role}</span><p>${C.desc}</p></div><button class="btn buy" data-act="buy" data-i="${i}" ${cant ? 'disabled' : ''}>${o.sold ? '고용함' : gold(cost)}</button></li>`;
    }).join('');
    const cap = RD.capOf(run), capCost = RD.capCost(run);
    const canRepair = !run.repaired && run.gateHp < run.gateMax && run.gold >= RD.TUNE.repairCost;
    return `<h3>용병소 <button class="btn tiny" data-act="reroll" ${run.gold < rc ? 'disabled' : ''}>새로고침 ${rc === 0 ? '무료' : gold(rc)}</button></h3>
<ul class="offers">${offers}</ul>
<div class="services">
  <button class="service wide" data-act="buyBarr" ${RD.barrCost(run) == null || run.gold < RD.barrCost(run) ? 'disabled' : ''}><span>🚧 바리케이드 +1</span><small>길을 막아 적을 돌아가게 한다 · 보유 ${RD.barrOwned(run)}/${RD.TUNE.barrMax}${run.barrStock ? ' · 설치 대기 ' + run.barrStock : ''}</small><em>${RD.barrCost(run) == null ? '—' : gold(RD.barrCost(run))}</em></button>
  <button class="service" data-act="cap" ${capCost == null || run.gold < capCost ? 'disabled' : ''}><span>🚩 지휘력 +1</span><small>배치 한도 ${cap}${capCost == null ? ' (최대)' : ' → ' + (cap + 1)}</small><em>${capCost == null ? '—' : gold(capCost)}</em></button>
  <button class="service" data-act="repair" ${canRepair ? '' : 'disabled'}><span>🏰 성벽 수리 +${RD.TUNE.repairAmount}</span><small>${run.repaired ? '이번 웨이브에 이미 수리함' : '웨이브마다 1회'}</small><em>${gold(RD.TUNE.repairCost)}</em></button>
</div>`;
  }

  function statsOf(u) {
    const bards = G.run.units.filter((x) => x.x != null && x.cls === 'bard');
    return RD.computeStats(G.run, u, bards);
  }

  function paneUnit() {
    const run = G.run, b = G.battle;
    if (G.selMonster) {
      const m = G.selMonster, d = m.def;
      const tags = d.tags.map((t) => `<span class="tag">${t}</span>`).join('');
      const atk = monAtk(d, { atk: m.atk, pow: m.pow });
      return `<div class="unit-head">${mface(m.type)}<div><b>${m.elite ? '정예 ' : ''}${d.name} <span class="lv">Lv.${run.wave}</span></b><small>${tags}</small></div></div>
<dl class="stats"><div><dt>체력</dt><dd>${Math.max(0, Math.ceil(m.hp))} / ${Math.ceil(m.maxHp)}</dd></div><div><dt>공격</dt><dd>${atk || '—'}</dd></div><div><dt>장갑</dt><dd>${m.armor || '—'}</dd></div><div><dt>이동</dt><dd>${m.spd.toFixed(2)}칸/초</dd></div><div><dt>저지 칸</dt><dd>${m.flying ? '붙잡을 수 없음' : m.weight}</dd></div><div><dt>성벽 피해</dt><dd>${m.gate >= 999 ? '즉시 패배' : m.gate}</dd></div></dl>
<p class="move"><b>${d.move[0]}</b> ${d.move[1]}</p>
<p class="desc">${d.desc}</p>`;
    }
    const barr = !b && run.barricades.find((o) => o.id === G.selBarr);
    if (barr) {
      return `<div class="unit-head"><span class="u-icon barr">🚧</span><div><b>바리케이드</b><small>설치물</small></div></div>
<p class="desc">적이 지나갈 수 없어 돌아가야 합니다. 끌어서 옮길 수 있고, 길을 완전히 막는 자리에는 놓을 수 없습니다.</p>
<p class="hint">공성추와 일부 보스는 돌아가지 않고 부수며 지나갑니다. 부서져도 다음 웨이브에 다시 세워집니다.</p>
<div class="unit-actions"><button class="btn" data-act="barrPickup">거두기</button><button class="btn" data-act="barrSell">판매 +${gold(RD.barrSellValue(run))}</button></div>`;
    }
    const u = run.units.find((x) => x.id === G.selId);
    if (!u) {
      return `<h3>유닛</h3><p class="hint">전장이나 대기석의 유닛을 누르면 능력치와 강화 메뉴가 나옵니다.</p>
<p class="hint">옮기기: 유닛을 끌어다 놓거나, 유닛을 고른 뒤 원하는 지점을 누르세요. 칸이 없으니 어디든 놓을 수 있습니다. 전투 중에는 걸어서 이동합니다.</p>
<p class="hint">저지: 유닛이 동시에 붙잡아 둘 수 있는 적의 수. 넘치는 적은 그대로 지나갑니다.</p>`;
    }
    const C = RD.CLASSES[u.cls];
    const bu = b ? b.units.find((x) => x.id === u.id) : null;
    const st = bu && bu.st ? bu.st : statsOf(u);
    const dps = st.kind === 'heal' ? null : st.atk / st.interval;
    const rows = [
      ['체력', bu ? Math.max(0, Math.ceil(bu.hp)) + ' / ' + st.maxHp : st.maxHp],
      st.kind === 'heal' ? ['치유량', st.heal.toFixed(0)] : ['공격', st.atk.toFixed(0) + (st.dmgType === 'magic' ? ' 마법' : ' 물리')],
      dps != null ? ['초당 피해', dps.toFixed(1)] : ['초당 치유', (st.heal / st.interval).toFixed(1)],
      st.kind === 'melee' ? ['구역', (st.leash + st.range).toFixed(1) + '칸'] : [st.kind === 'heal' ? '치유 범위' : '사거리', st.range.toFixed(1) + '칸'],
      ['방어', st.armor],
      ['저지', st.block],
    ].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
    const mods = [];
    if (st.tile && RD.TILES[st.tile]) mods.push(`${RD.TILES[st.tile].name}: ${RD.TILES[st.tile].desc}`);
    if (st.buffed) mods.push('♪ 음유시인의 오라를 받는 중');
    let specHtml = '';
    if (u.spec) specHtml = `<p class="spec on">${mark(u.spec)} <b>${RD.SPECS[u.spec].name}</b> — ${RD.SPECS[u.spec].desc}</p>`;
    else specHtml = `<p class="spec-title">★${RD.SPEC_LV}에서 전직 (택 1) · 최고 ★${RD.MAX_LV}</p>` + C.specs.map((s) => `<p class="spec">${mark(s)} <b>${RD.SPECS[s].name}</b> — ${RD.SPECS[s].desc}</p>`).join('');
    let actions = '';
    if (!b) {
      const uc = RD.upgradeCost(run, u);
      const toSpec = u.lv === RD.SPEC_LV - 1;
      const up = uc == null ? '<button class="btn" disabled>최고 레벨</button>'
        : `<button class="btn primary" data-act="upgrade" ${run.gold < uc ? 'disabled' : ''}>${toSpec ? '전직' : '강화'} ★${u.lv + 1} · ${gold(uc)}</button>`;
      let next = '';
      if (uc != null) { // 강화하면 무엇이 얼마나 오르는지
        const nx = statsOf(Object.assign({}, u, { lv: u.lv + 1 }));
        const main = st.kind === 'heal' ? `치유량 ${st.heal.toFixed(0)} → <b>${nx.heal.toFixed(0)}</b>` : `공격 ${st.atk.toFixed(0)} → <b>${nx.atk.toFixed(0)}</b>`;
        next = `<p class="next">★${u.lv + 1}이 되면 체력 ${st.maxHp} → <b>${nx.maxHp}</b>, ${main}${toSpec ? ' · 전직 선택' : ''}</p>`;
      }
      actions = `<div class="unit-actions">${up}<button class="btn" data-act="sell">판매 +${gold(RD.sellValue(run, u))}</button>${u.x != null ? '<button class="btn" data-act="bench">대기석으로</button>' : ''}</div>${next}`;
    }
    return `<div class="unit-head">${face(u.cls, u.lv, u.spec)}<div><b>${C.name} <span class="stars">${'★'.repeat(u.lv)}</span></b><small>${C.role}${u.spec ? ' · ' + RD.SPECS[u.spec].name : ''}${u.x == null ? ' · 대기 중' : ''}</small></div></div>
<dl class="stats">${rows}</dl>
${actions}
<p class="desc">${C.desc}</p>
${mods.map((m) => `<p class="mod">${m}</p>`).join('')}
${specHtml}`;
  }

  /* 좁은 화면용 한 줄 요약: 선택한 유닛과 바로 쓸 수 있는 강화 버튼 */
  function strip() {
    const run = G.run, b = G.battle;
    if (G.selMonster) { const d = G.selMonster.def; return `<button class="strip" data-act="tab" data-tab="unit">${mface(G.selMonster.type)}<span class="s-name"><b>${d.name}</b> ${d.tags.join(' · ')}</span><span class="s-more">자세히</span></button>`; }
    const u = run.units.find((x) => x.id === G.selId);
    if (!u) return `<p class="strip hint-strip">${b ? '유닛을 끌어서 다른 곳으로 보낼 수 있습니다.' : '유닛을 끌어 배치 · 눌러서 정보와 강화'}</p>`;
    const C = RD.CLASSES[u.cls], uc = b ? null : RD.upgradeCost(run, u);
    const up = uc == null ? '' : `<button class="btn small primary" data-act="upgrade" ${run.gold < uc ? 'disabled' : ''}>${u.lv === RD.SPEC_LV - 1 ? '전직' : '강화'} ${gold(uc)}</button>`;
    return `<div class="strip"><button class="strip-main" data-act="tab" data-tab="unit">${face(u.cls, u.lv, u.spec)}<span class="s-name"><b>${C.name}</b> <span class="stars">${'★'.repeat(u.lv)}</span>${u.spec ? ' ' + RD.SPECS[u.spec].name : ''}</span><span class="s-more">자세히</span></button>${up}</div>`;
  }

  function actionBar() {
    const run = G.run, b = G.battle;
    if (b) return `${strip()}<div class="battle-status">전투 중 · 남은 적 <b>${b.alive + (b.total - b.qi)}</b></div>`;
    const placed = RD.placedCount(run);
    const tool = run.barrStock > 0 ? `<button class="btn tool ${G.placing ? 'on' : ''}" data-act="placing">🚧 ${G.placing ? '놓을 곳을 누르세요 (취소하려면 다시 누르기)' : '바리케이드 놓기 · 남은 ' + run.barrStock + '개'}</button>` : '';
    return `${strip()}${tool}<button class="btn primary big" data-act="start" ${placed === 0 ? 'disabled' : ''}>웨이브 ${run.wave} 전투 시작</button>`;
  }

  function refresh(force) {
    const run = G.run;
    if (!run) return;
    const b = G.battle;
    const gate = b ? Math.max(0, Math.ceil(b.gateHp)) : run.gateHp;
    $('#h-wave').textContent = run.wave;
    $('#h-gate').textContent = gate + '/' + run.gateMax;
    $('#h-gold').textContent = run.gold;
    $('#h-cap').textContent = RD.placedCount(run) + '/' + RD.capOf(run);
    $('#h-speed').textContent = '×' + G.speed;
    $('#h-pause').textContent = G.paused ? '▶' : '⏸';
    $('#h-gate').parentElement.classList.toggle('danger', gate <= run.gateMax * 0.3);
    document.querySelectorAll('#tabs button').forEach((t) => t.classList.toggle('on', t.dataset.tab === G.tab));
    document.querySelectorAll('.pane').forEach((p) => p.classList.toggle('on', p.dataset.pane === G.tab));
    $('#game').classList.toggle('in-battle', !!b);
    $('#panel').classList.toggle('collapsed', !G.sheetOpen);
    $('#sheet-toggle').textContent = G.sheetOpen ? '▾' : '▴';
    const set = (id, html) => { const el = $(id); if (force || el._html !== html) { el.innerHTML = html; el._html = html; } };
    set('#pane-wave', paneWave());
    set('#pane-shop', paneShop());
    set('#pane-unit', paneUnit());
    set('#actionbar', actionBar());
  }

  /* ───────── 모달·토스트 ───────── */
  function openModal(html) { $('#modal-card').innerHTML = html; $('#modal').hidden = false; }
  function closeModal() { $('#modal').hidden = true; G.modalSpec = null; }
  function toast(msg, ms) {
    const el = $('#toast');
    el.innerHTML = msg; el.hidden = false;
    clearTimeout(G.toastTimer);
    G.toastTimer = setTimeout(() => { el.hidden = true; }, ms || 2600);
  }

  function helpModal() {
    const classes = Object.keys(RD.CLASSES).map((id) => { const C = RD.CLASSES[id]; return `<li>${face(id, 1)}<div><b>${C.name}</b> <span class="tag">${C.role}</span> ${C.desc}</div></li>`; }).join('');
    openModal(`<h2>게임 방법</h2>
<ol class="rules">
  <li><b>룰렛</b>이 시작 부대, 유물, 전장, 적 군단을 정합니다. 재회전권 2장으로 일부만 다시 돌릴 수 있습니다.</li>
  <li><b>지형과 길</b>: 적은 바위·숲·물·성벽을 피해 성문까지 가장 빠른 길로 옵니다(늪은 느려서 돌아가기도 합니다). 웨이브마다 진입로가 달라지고, 붉은 점선으로 예고됩니다. 푸른 점선은 지형을 무시하는 비행 경로입니다. 좁은 길목을 찾아 지키세요.</li>
  <li><b>자유 배치</b>: 칸이 없습니다. 지형 위 어디든 유닛을 놓을 수 있고, 유닛끼리 조금만 떨어져 있으면 됩니다.</li>
  <li><b>붙잡기</b>: 근접 유닛은 자기 구역에 들어온 적에게 달려가 붙잡습니다. 유닛마다 붙잡을 수 있는 수(저지)가 정해져 있고, 넘치는 적은 그대로 지나갑니다. 원거리 유닛도 적과 부딪히면 붙잡히니 길에서 떨어뜨려 두세요.</li>
  <li><b>전투 중 이동</b>: 유닛을 끌어서 다른 곳에 놓으면 걸어서 자리를 옮깁니다. 이동 중에는 싸우지 못합니다. 일시 정지 중에도 명령할 수 있습니다.</li>
  <li><b>반격</b>: 사거리 밖에서 공격받은 유닛은 그 적을 쫓아가 때린 뒤 제자리로 돌아옵니다.</li>
  <li><b>바리케이드</b>: 상점에서 사서 준비 단계에 설치합니다. 적은 돌아가야 하므로 길을 좁히거나 원하는 길목으로 몰 수 있습니다. 길을 완전히 막을 수는 없고, 공성추와 일부 보스는 부수고 지나갑니다.</li>
  <li><b>성벽</b>: 적이 성벽에 닿으면 체력이 깎입니다. 0이 되거나 최종 보스가 닿으면 패배, ${RD.TOTAL_WAVES}웨이브를 버티면 승리입니다. ${RD.BOSS_WAVES[0]}웨이브의 중간 보스는 닿아도 성벽 −${RD.TUNE.boss[RD.BOSS_WAVES[0]].gate}에 그칩니다. 상점에서 웨이브마다 한 번 수리할 수 있습니다.</li>
  <li><b>적의 성장</b>: 적 레벨은 웨이브 번호와 같고, 웨이브마다 체력 +${(RD.TUNE.waveHp * 100).toFixed(1)}%, 공격력 +${(RD.TUNE.waveAtk * 100).toFixed(1)}%씩 강해집니다. 5·15웨이브에는 정예, 10·20웨이브에는 보스가 옵니다. 후반에는 정예가 수시로 섞이고 변이가 두 가지씩 겹치기도 합니다.</li>
  <li><b>적의 공격 방식</b>: 몬스터마다 공격이 다릅니다 — 세 번째마다 강타, 방어력을 녹이는 산성, 치유를 막는 저주, 탱커 뒤까지 꿰뚫는 창, 시전자를 막는 침묵, 미리 표시되는 바위 투척 등. 적 정보 탭에서 이번 웨이브의 공격 방식을 확인하고 배치를 바꾸세요.</li>
  <li><b>성장</b>: 골드로 유닛을 고용하고, 5레벨까지 강화하고, 지휘력을 올려 더 많이 배치하세요. 능력치는 레벨마다 고르게 오르고, 3레벨의 전직(2택)은 싸우는 방식을 바꿉니다. 전부 살 수는 없습니다.</li>
  <li>쓰러진 유닛은 다음 웨이브에 다시 일어납니다. 전투가 ${RD.TUNE.enrageAt}초를 넘기면 남은 적이 광란해 성벽으로 돌진합니다.</li>
</ol>
<h3>직업</h3><ul class="cond-list">${classes}</ul>
<div class="modal-btns"><button class="btn primary" data-act="close">닫기</button></div>`);
  }

  function specModal(u) {
    const C = RD.CLASSES[u.cls], cost = RD.upgradeCost(G.run, u);
    G.modalSpec = u.id;
    openModal(`<h2>${C.name} 전직</h2><p class="hint">한 번 고르면 바꿀 수 없습니다. 비용 ${gold(cost)}</p>
<div class="spec-choices">${C.specs.map((s) => `<button class="spec-card" data-act="spec" data-spec="${s}">${mark(s)}<b>${RD.SPECS[s].name}</b><p>${RD.SPECS[s].desc}</p></button>`).join('')}</div>
<div class="modal-btns"><button class="btn" data-act="close">취소</button></div>`);
  }

  function endModal(res) {
    const run = G.run, s = run.stats;
    const cond = [RD.SQUADS[run.squad], RD.RELICS[run.setup.relic], RD.MAPS[run.mapId], RD.LEGIONS[run.legion]].map((d) => `<span class="tag">${d.icon} ${d.name}</span>`).join('');
    let rec = null;
    try {
      rec = JSON.parse(localStorage.getItem('rd_record') || '{"plays":0,"wins":0,"best":0}');
      rec.plays++; if (res.won) rec.wins++;
      rec.best = Math.max(rec.best, res.won ? RD.TOTAL_WAVES : run.wave - 1);
      localStorage.setItem('rd_record', JSON.stringify(rec));
    } catch (e) { rec = null; }
    openModal(`<h2 class="${res.won ? 'win' : 'lose'}">${res.won ? '성벽을 지켜냈습니다' : '성벽이 무너졌습니다'}</h2>
<p class="lede">${res.won ? '스무 번의 공격을 모두 막아냈습니다.' : `웨이브 ${run.wave}에서 패배했습니다.`}</p>
<dl class="stats wide"><div><dt>막아낸 웨이브</dt><dd>${res.won ? RD.TOTAL_WAVES : run.wave - 1}</dd></div><div><dt>처치</dt><dd>${s.kills}</dd></div><div><dt>놓친 적</dt><dd>${s.leaks}</dd></div><div><dt>남은 성벽</dt><dd>${run.gateHp}</dd></div></dl>
<p class="cond-tags">${cond}</p>
${rec ? `<p class="hint">이 기기 기록: ${rec.plays}판 중 ${rec.wins}승 · 최고 ${rec.best}웨이브</p>` : ''}
<div class="modal-btns"><button class="btn primary" data-act="again">새 룰렛 돌리기</button></div>`);
  }

  /* ───────── 행동 ───────── */
  function result(r) { if (r && !r.ok && r.msg) toast(r.msg); return r && r.ok; }

  function startBattle() {
    const run = G.run;
    if (G.battle || run.over) return;
    const b = RD.beginBattle(run);
    if (!b) { toast('유닛을 전장에 배치해야 합니다.'); return; }
    b.fx.push({ k: 'banner', s: run.next.isFinal ? '최종 웨이브' : run.next.isBoss ? '중간 보스 등장' : run.next.isElite ? '웨이브 ' + run.wave + ' · 정예 출현' : '웨이브 ' + run.wave, t: 0, d: 1.3 });
    G.battle = b; G.acc = 0; G.endTimer = 0; G.paused = false; G.selMonster = null;
    G.selBarr = null; G.placing = false; G.ghost = null;
    if (isPhone()) G.sheetOpen = false; // 좁은 화면에서는 전투 중 패널을 접어 전장을 넓게 본다
    refresh(true);
  }

  function finishBattle() {
    const run = G.run, b = G.battle;
    const res = RD.endBattle(run, b);
    G.battle = null; G.selMonster = null; G.sheetOpen = !isPhone();
    if (res.lost || res.won) { refresh(true); endModal(res); return; }
    G.tab = 'wave';
    refresh(true);
    toast(`웨이브 ${res.wave} 방어 성공 · 처치 ${gold(res.killGold)} + 보상 ${gold(res.bonus)}` + (res.leaks ? ` · 놓친 적 ${res.leaks}` : ' · 완벽 방어'), 3600);
  }

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el) { if (e.target.id === 'modal' && !G.modalSpec && !(G.run && G.run.over)) closeModal(); return; }
    if (el.disabled) return;
    const run = G.run, act = el.dataset.act;
    const sel = run ? run.units.find((x) => x.id === G.selId) : null;
    switch (act) {
      case 'spin': spinAll(); break;
      case 'respin': respin(el.dataset.wheel); break;
      case 'go': startRun(); break;
      case 'help': helpModal(); break;
      case 'close': closeModal(); break;
      case 'again': toSetup(); break;
      case 'tab': G.sheetOpen = !(isPhone() && G.sheetOpen && G.tab === el.dataset.tab); G.tab = el.dataset.tab; refresh(); break;
      case 'sheet': G.sheetOpen = !G.sheetOpen; refresh(); break;
      case 'speed': G.speed = G.speed === 1 ? 2 : G.speed === 2 ? 4 : 1; refresh(); break;
      case 'pause': G.paused = !G.paused; refresh(); break;
      case 'start': startBattle(); break;
      case 'reroll': result(RD.reroll(run)); refresh(); break;
      case 'buy': {
        const r = RD.buy(run, +el.dataset.i);
        if (result(r) && r.unit) { G.selId = r.unit.id; G.selMonster = null; if (isPhone()) G.sheetOpen = false; toast('고용했습니다. 전장의 빈 칸을 눌러 배치하세요.'); }
        refresh(); break;
      }
      case 'cap': result(RD.buyCap(run)); refresh(); break;
      case 'repair': result(RD.repair(run)); refresh(); break;
      case 'buyBarr':
        if (result(RD.buyBarricade(run))) { G.placing = true; G.selId = null; G.selBarr = null; if (isPhone()) G.sheetOpen = false; toast('바리케이드를 샀습니다. 전장에서 놓을 곳을 누르세요.'); }
        refresh(); break;
      case 'placing': G.placing = !G.placing; G.ghost = null; if (G.placing) { G.selId = null; G.selBarr = null; } refresh(); break;
      case 'barrPickup': { const o = run.barricades.find((x) => x.id === G.selBarr); if (o) { RD.pickupBarricade(run, o); G.selBarr = null; } refresh(); break; }
      case 'barrSell': { const o = run.barricades.find((x) => x.id === G.selBarr); if (o) { RD.sellBarricade(run, o); G.selBarr = null; } refresh(); break; }
      case 'upgrade':
        if (!sel) break;
        if (sel.lv === RD.SPEC_LV - 1) specModal(sel); else { result(RD.upgrade(run, sel)); refresh(); }
        break;
      case 'spec': {
        const u = run.units.find((x) => x.id === G.modalSpec);
        if (u && result(RD.upgrade(run, u, el.dataset.spec))) toast(`${RD.SPECS[el.dataset.spec].name} 전직 완료`);
        closeModal(); refresh(); break;
      }
      case 'sell': if (sel) { RD.sell(run, sel); G.selId = null; refresh(); } break;
      case 'bench': if (sel) { result(RD.benchUnit(run, sel)); refresh(); } break;
      default: break;
    }
  });

  document.addEventListener('keydown', (e) => {
    if (!G.run || !$('#modal').hidden) { if (e.key === 'Escape' && !G.modalSpec && !(G.run && G.run.over)) closeModal(); return; }
    if (e.target && /INPUT|TEXTAREA|BUTTON/.test(e.target.tagName) && e.key === ' ') return;
    if (e.key === 'Escape' && G.placing) { G.placing = false; G.ghost = null; refresh(); }
    else if (e.key === ' ') { e.preventDefault(); if (G.battle) { G.paused = !G.paused; refresh(); } else startBattle(); }
    else if (e.key === '1') { G.speed = 1; refresh(); }
    else if (e.key === '2') { G.speed = 2; refresh(); }
    else if (e.key === '3' || e.key === '4') { G.speed = 4; refresh(); }
  });

  /* ───────── 전장 입력 ─────────
   * 칸 없이 연속 좌표로 다룬다. 터치로 끌 때는 손가락에 가려지지 않게 놓을 자리를 살짝 위로 띄운다. */
  function unitFromHit(h) {
    if (!h || !G.run) return null;
    if (h.kind === 'bench') return G.battle ? null : RD.benchAt(G.run, h.i);
    if (h.kind !== 'field') return null;
    if (G.battle) {
      let best = null, bd = 0.5;
      for (const bu of G.battle.units) { if (!bu.alive) continue; const dd = Math.hypot(bu.x - h.x, bu.y - 0.1 - h.y); if (dd < bd) { bd = dd; best = bu.ref; } }
      return best;
    }
    return RD.unitNear(G.run, h.x, h.y + 0.1, 0.5);
  }
  function dragTarget(d, p) {
    const S = G.R.S;
    d.x = p.x; d.y = p.y;
    d.over = G.R.hit(p.x, p.y + d.lift * S);
    d.tx = p.x / S; d.ty = p.y / S + d.lift;
    if (d.over && d.over.kind === 'field') {
      d.tx = RD.clamp(d.tx, 0.3, RD.COLS - 0.3); d.ty = RD.clamp(d.ty, RD.FIELD_TOP, RD.ROWS - 0.3);
      const other = RD.unitNear(G.run, d.tx, d.ty, 0.4);
      d.ok = (other && other !== d.unit) || RD.canPlaceAt(G.run, d.tx, d.ty, d.unit).ok;
    } else d.ok = false;
  }
  function bindCanvas(cv) {
    const pos = (e) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    cv.addEventListener('pointerdown', (e) => {
      if (!G.run) return;
      if (isPhone() && G.sheetOpen) { G.sheetOpen = false; refresh(); }
      const p = pos(e), h = G.R.hit(p.x, p.y), u = unitFromHit(h);
      const barr = !G.battle && !G.placing && !u && h && h.kind === 'field' ? RD.barrAt(G.run, h.x, h.y) : null;
      G.ptr = { x: p.x, y: p.y, h, unit: u, barr };
      if (barr) {
        G.drag = { barr, x: p.x, y: p.y, active: false, over: h, tx: 0, ty: 0, ok: false, lift: e.pointerType === 'touch' ? -0.75 : 0 };
        try { cv.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ }
      } else if (u && !G.placing) {
        G.drag = { unit: u, x: p.x, y: p.y, active: false, over: h, tx: 0, ty: 0, ok: false, lift: e.pointerType === 'touch' ? -0.75 : 0 };
        try { cv.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ }
      }
    });
    const ghostAt = (wx, wy, self) => { const chk = RD.canBarricadeAt(G.run, wx, wy, self); return { x: (chk.gx + 1) * 0.5, y: (chk.gy + 1) * 0.5, ok: chk.ok, msg: chk.msg }; };
    cv.addEventListener('pointermove', (e) => {
      const p = pos(e);
      if (!G.drag) { // 설치 모드: 마우스를 따라 놓을 자리 미리 보기
        if (G.run && G.placing && !G.battle) { const h = G.R.hit(p.x, p.y); G.ghost = h && h.kind === 'field' ? ghostAt(h.x, h.y, null) : null; }
        return;
      }
      const d = G.drag;
      if (!d.active && Math.hypot(p.x - G.ptr.x, p.y - G.ptr.y) > 8) {
        d.active = true; G.selMonster = null;
        if (d.barr) { G.selBarr = d.barr.id; G.selId = null; } else { G.selId = d.unit.id; G.selBarr = null; }
        refresh();
      }
      if (d.barr) {
        const S = G.R.S; d.x = p.x; d.y = p.y; d.over = G.R.hit(p.x, p.y + d.lift * S);
        G.ghost = d.active && d.over && d.over.kind === 'field' ? ghostAt(p.x / S, p.y / S + d.lift, d.barr) : null;
      } else dragTarget(d, p);
    });
    cv.addEventListener('pointerleave', () => { if (!G.drag) G.ghost = null; });
    const up = (e) => {
      if (!G.run || !G.ptr) return;
      const p = pos(e), d = G.drag, ptr = G.ptr;
      G.drag = null; G.ptr = null;
      if (d && d.barr) {
        const g = G.ghost; G.ghost = null;
        if (d.active) { if (g) result(RD.moveBarricade(G.run, d.barr, g.x, g.y)); refresh(); }
        else tap(G.R.hit(p.x, p.y), null);
      } else if (d && d.active) {
        dragTarget(d, p);
        if (d.over && d.over.kind === 'field') { if (G.battle) order(d.unit, d.tx, d.ty); else result(RD.moveUnit(G.run, d.unit, d.tx, d.ty)); }
        else if (!G.battle && d.over && d.over.kind === 'bench' && d.over.i < RD.BENCH) result(RD.benchUnit(G.run, d.unit, d.over.i));
        refresh();
      } else tap(G.R.hit(p.x, p.y), ptr.unit);
    };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', () => { G.drag = null; G.ptr = null; });
  }

  /* 전투 중 이동 명령 */
  function order(u, x, y) {
    const b = G.battle;
    const bu = b && b.units.find((v) => v.id === u.id);
    if (!bu) return false;
    return result(RD.orderMove(b, bu, x, y));
  }

  function tap(h, hitUnit) {
    const run = G.run;
    if (!h) { G.selId = null; G.selMonster = null; refresh(); return; }
    const sel = run.units.find((x) => x.id === G.selId);
    const fx = h.kind === 'field' ? RD.clamp(h.x, 0.3, RD.COLS - 0.3) : 0, fy = h.kind === 'field' ? h.y : 0;
    if (G.battle) {
      let best = null, bd = 0.5;
      if (h.kind === 'field') {
        for (const m of G.battle.monsters) {
          if (!m.alive) continue;
          const dd = Math.hypot(m.x - h.x, m.y - 0.15 - h.y);
          if (dd < bd) { bd = dd; best = m; }
        }
      }
      if (hitUnit) { G.selId = sel === hitUnit ? null : hitUnit.id; G.selMonster = null; }
      else if (best) { G.selMonster = best; G.selId = null; }
      else if (sel && sel.x != null && h.kind === 'field' && fy >= RD.FIELD_TOP) order(sel, fx, fy);
      else { G.selId = null; G.selMonster = null; }
      refresh(); return;
    }
    if (G.placing && h.kind === 'field') { // 바리케이드 설치
      const r = RD.placeBarricade(run, h.x, h.y);
      result(r);
      if (run.barrStock <= 0) G.placing = false;
      G.ghost = null;
      refresh(); return;
    }
    const u = hitUnit;
    const barr = !u && h.kind === 'field' ? RD.barrAt(run, h.x, h.y) : null;
    if (barr) { G.selBarr = G.selBarr === barr.id ? null : barr.id; G.selId = null; G.selMonster = null; refresh(); return; }
    G.selBarr = null;
    if (u) {
      G.selId = sel === u ? null : u.id;
    } else if (sel && h.kind === 'field' && fy >= RD.FIELD_TOP) {
      result(RD.moveUnit(run, sel, fx, fy));
    } else if (sel && h.kind === 'bench' && h.i < RD.BENCH) {
      result(RD.benchUnit(run, sel, h.i));
    } else G.selId = null;
    if (!u && !sel && h.kind === 'field') { // 지형 설명
      const t = RD.nav.terrainAt(run.map, h.x, h.y);
      const key = t.spot || (t.high ? 'high' : t.swamp ? 'swamp' : t.blocked ? 'rock' : null);
      if (key) toast(`<b>${key === 'rock' ? '통행 불가 지형' : RD.TILES[key].name}</b> — ${key === 'rock' ? '적도 아군도 지나갈 수 없습니다. 적은 이런 지형을 돌아서 옵니다.' : RD.TILES[key].desc}`);
    }
    G.selMonster = null;
    refresh();
  }

  /* ───────── 루프 ───────── */
  function fitBoard() {
    const wrap = $('#board-wrap');
    if (!wrap || !G.R) return;
    const r = wrap.getBoundingClientRect();
    if (r.width > 10 && r.height > 10) G.R.resize(r.width, r.height);
  }

  let last = 0, hudClock = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000 || 0);
    last = now;
    G.t += dt;
    const run = G.run;
    if (!run || $('#game').hidden) return;
    const b = G.battle;
    if (b) {
      if (!b.over) {
        if (!G.paused) {
          G.acc += dt * G.speed;
          const step = 1 / 30;
          let guard = 0;
          while (G.acc >= step && guard++ < 12 && !b.over) { RD.stepBattle(b, step); G.acc -= step; }
          if (G.selMonster && !G.selMonster.alive) G.selMonster = null;
        }
      } else {
        G.endTimer += dt;
        // 끝난 뒤에도 이펙트는 마저 흘려보낸다
        for (let i = b.fx.length - 1; i >= 0; i--) { const f = b.fx[i]; f.t += dt; if (f.t >= f.d) b.fx.splice(i, 1); }
        if (G.endTimer > 0.9) { finishBattle(); return; }
      }
      hudClock += dt;
      if (hudClock > 0.2) { hudClock = 0; refresh(); }
    }
    const selRun = run.units.find((x) => x.id === G.selId) || null;
    let selUnit = selRun;
    if (b && selRun) selUnit = b.units.find((x) => x.id === selRun.id && x.alive) || null;
    G.R.draw({ run, battle: G.battle, selId: G.selId, selUnit, selMonster: G.selMonster, drag: G.drag, t: G.t, statsOf, reducedMotion,
      selBarr: G.selBarr, ghost: b ? null : G.ghost });
  }

  function init() {
    build();
    G.R = new RD.Renderer($('#board'));
    bindCanvas($('#board'));
    if (root.ResizeObserver) new ResizeObserver(fitBoard).observe($('#board-wrap'));
    root.addEventListener('resize', fitBoard);
    refreshSetup();
    requestAnimationFrame(frame);
  }
  RD.init = init;
  RD.refresh = refresh;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(window);

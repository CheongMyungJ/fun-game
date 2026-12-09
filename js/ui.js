/* 룰렛 디펜스 — 화면(UI), 입력, 게임 루프 */
(function (root) {
  'use strict';
  const RD = root.RD;
  const $ = (sel, el) => (el || document).querySelector(sel);
  const reducedMotion = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const G = {
    run: null, battle: null, R: null,
    setup: null, seed: 0, spun: false, spinning: false, rerolls: 2, rot: {},     // seed: 룰렛을 돌릴 때 정해 두는 이번 판의 시드(미리보기 = 실제 전장)
    help: { tab: 'rules', cls: 'sword' },                       // 게임 방법 창에서 보고 있던 탭과 직업
    selId: null, selMonster: null, tab: 'wave',
    cycle0: null,                                               // 겹친 유닛을 차례로 고를 때 처음 고른 유닛
    speed: 1, paused: false, drag: null, t: 0, acc: 0, endTimer: 0,
    sheetOpen: true, toastTimer: 0,
    selBarr: null, selTrap: null, placing: null, ghost: null,   // placing: null | 'barr' | 함정 종류
    casting: null, aim: null, pact: null, modalLock: false,     // casting: 조준 중인 지휘관 스킬
    diff: RD.DEFAULT_DIFF,
  };
  try { const d = localStorage.getItem('rd_diff'); if (RD.DIFFS[d]) G.diff = d; } catch (e) { /* 저장소를 못 쓰면 기본 난이도 */ }
  const snd = (name) => { if (RD.sfx) RD.sfx.play(name); };
  const eul = (w) => w + ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? '을' : '를'); // 받침에 따라 을/를
  const cdText = (d) => (d.cd === 1 ? '웨이브마다 1회' : d.cd + '웨이브마다 1회');
  const TRAP_ICON = { spike: '▲', oil: '●', keg: '◆' };
  const face = (cls, lv, spec) => `<img class="face" src="${RD.heroPortrait(cls, lv, spec)}" alt="" style="background:${RD.CLASSES[cls].color}33">`;
  const mark = (spec) => `<span class="mark">${RD.SPECS[spec].mark}</span>`;
  const amark = (id) => `<span class="mark awk">${RD.AWKS[id].mark}</span>`;
  const mface = (type) => `<img class="face enemy" src="${RD.monsterPortrait(type)}" alt="">`;
  const isPhone = () => !!(root.matchMedia && root.matchMedia('(max-width: 699px)').matches);
  /* 홀드를 걸 수 있는 직업인가 — 사제와 공병은 원래 자리를 떠나지 않는다 */
  const canHold = (u) => { const C = RD.CLASSES[u.cls]; return C.kind !== 'heal' && !C.turret; };
  RD.G = G;

  const gold = (n) => '<span class="g">' + n + '</span>';
  const WHEEL_COLORS = {
    squad: ['#7a5a1e', '#9a7426', '#5e4416'],
    relic: ['#4b3a86', '#6350a8', '#3a2c6b'],
    map: ['#1f5b4d', '#2b7463', '#18463b'],
    legion: ['#7a2f26', '#9b3f31', '#5e221b'],
    skill: ['#1f4f7a', '#2a6a9e', '#173c5e'],
    pact: ['#5e3a1c', '#7d4f27', '#472a13'],
    loot: ['#8a6a1c', '#b08a2a', '#6b5216'],
    guild: ['#6b4a2e', '#8a6038', '#523823'],
    doctrine: ['#3d4a6b', '#52628a', '#2e3852'],
  };

  /* ───────── 뼈대 ───────── */
  function build() {
    const app = $('#app');
    app.innerHTML = `
<section id="setup" class="screen">
  <header class="masthead">
    <p class="eyebrow">운명이 조건을 정하고, 판단이 승패를 가른다</p>
    <h1>룰렛 디펜스</h1>
    <p class="lede">일곱 개의 룰렛이 이번 판의 부대·유물·전장·적·스킬, 고용할 수 있는 직업과 편성 보너스를 정합니다. 판마다 다른 재료로 답을 찾아 서른 번의 공격을 막아내세요.</p>
  </header>
  <div class="saves" id="resume" hidden></div>
  <div class="wheels" id="wheels">${RD.WHEELS.map(wheelCard).join('')}</div>
  <div class="diff-row"><span class="diff-label">난이도</span><div class="diffs" id="diffs" role="group" aria-label="난이도"></div><p class="diff-desc" id="diff-desc"></p></div>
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
      <button class="chip wide" data-act="save" aria-label="저장" title="지금 상태를 저장합니다. 패배해도 저장한 곳에서 다시 이어할 수 있습니다.">💾<span class="lbl">저장</span></button>
      <button class="chip wide" data-act="lobby" aria-label="로비로 나가기" title="로비(첫 화면)로 나갑니다. 하던 판은 자동 저장됩니다.">🏠<span class="lbl">로비</span></button>
      <span class="hud-sep" aria-hidden="true"></span>
      <button class="chip" data-act="speed" id="h-speed" aria-label="전투 속도">×1</button>
      <button class="chip" data-act="pause" id="h-pause" aria-label="일시 정지">⏸</button>
      <button class="chip" data-act="sound" id="h-sound" aria-label="소리 켜기/끄기">🔊</button>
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
  function wheelSvg(tableName, key, label) {
    const table = RD[tableName], keys = Object.keys(table), n = keys.length, seg = 360 / n;
    const cols = WHEEL_COLORS[key];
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
    return `<svg viewBox="-108 -112 216 222" role="img" aria-label="${label} 룰렛">
      <circle r="104" fill="#0c0e16" stroke="#e9b949" stroke-width="3"/>
      <g class="spin" id="spin-${key}">${paths}</g>
      <circle r="13" fill="#12141f" stroke="#e9b949" stroke-width="3"/>
      <path d="M-11 -112 L11 -112 L0 -90 Z" fill="#e9b949" stroke="#12141f" stroke-width="2"/>
    </svg>`;
  }
  function wheelCard(w) {
    return `
<article class="wheel-card" data-wheel="${w.key}">
  <h2>${w.label}</h2>
  <div class="wheel">${wheelSvg(w.table, w.key, w.label)}</div>
  <div class="result" id="res-${w.key}"><strong>?</strong><p>아직 돌리지 않았습니다.</p></div>
  <button class="btn small" data-act="respin" data-wheel="${w.key}" disabled>이것만 다시 돌리기</button>
</article>`;
  }

  function resultHtml(key, id) {
    const w = RD.WHEELS.find((x) => x.key === key), d = RD[w.table][id];
    let desc = d.desc;
    if (key === 'squad') desc = d.desc + ' · 시작 골드 ' + d.gold;
    if (key === 'legion') desc = d.desc + ' 최종 보스: ' + (d.boss ? RD.MONSTERS[d.boss].name : '무작위');
    if (key === 'skill') desc = d.desc + ' ' + cdText(d) + '.';
    let pv = '';
    if (key === 'legion') { // 나오는 적들의 얼굴 (누르면 자세히)
      const show = d.pool.slice(0, d.pool.length > 8 ? 7 : 8);
      pv = `<button class="pv pv-foes" data-act="preview" data-key="legion" aria-label="이 군단의 적 ${d.pool.length}종 미리보기">${show.map(mface).join('')}${d.pool.length > show.length ? `<i>+${d.pool.length - show.length}</i>` : ''}<span>🔍 적 ${d.pool.length}종 보기</span></button>`;
    }
    if (key === 'guild') { // 고용할 수 있는 여섯 직업의 얼굴과, 빠진 직업
      const out = Object.keys(RD.CLASSES).filter((c) => d.classes.indexOf(c) < 0);
      pv = `<div class="pv-guild" aria-label="고용할 수 있는 직업">${d.classes.map((c) => `<span title="${RD.CLASSES[c].name}">${face(c, 1)}</span>`).join('')}</div><p class="out">상점에 없는 직업: ${out.map((c) => RD.CLASSES[c].name).join(' · ')}</p>`;
    }
    return `<strong>${d.icon} ${d.name}</strong><p>${desc}</p>${pv}`;
  }
  /* 전장 미리보기: 이번 판에 실제로 싸울 지형의 축소판을 결과 칸에 넣는다 (누르면 크게) */
  function mapThumb(id, res) {
    const btn = document.createElement('button');
    btn.className = 'pv pv-map'; btn.dataset.act = 'preview'; btn.dataset.key = 'map';
    btn.setAttribute('aria-label', '전장 미리보기 크게 보기');
    btn.appendChild(RD.mapPreview(RD.previewMap(id, G.seed), G.seed, 20));
    btn.insertAdjacentHTML('beforeend', '<span>🔍 크게 보기</span>');
    res.insertBefore(btn, res.querySelector('p'));
  }
  /* 미리보기 창: 전장(지형·진입로·길)이나 적 군단(나오는 적·보스)을 자세히 */
  function previewModal(key) {
    const id = G.setup && G.setup[key];
    if (!id || (key !== 'map' && key !== 'legion')) return;
    const close = '<div class="modal-btns"><button class="btn primary" data-act="close">닫기</button></div>';
    if (key === 'map') {
      const d = RD.MAPS[id], map = RD.previewMap(id, G.seed);
      const tiles = [];
      if (map.high.some((x) => x)) tiles.push('high');
      if (map.swamp.some((x) => x)) tiles.push('swamp');
      for (const t of ['well', 'shrine']) if (map.spots.some((sp) => sp.type === t)) tiles.push(t);
      openModal(`<h2>${d.icon} ${d.name}</h2><p class="lede">${d.desc}</p>
<div class="map-pv" id="map-pv"></div>
<ul class="legend">
  <li><i class="lg entry"></i><div><b>진입로 ${map.entrances.length}곳</b> 웨이브마다 이 가운데 몇 곳으로 적이 들어옵니다. 어디로 올지는 준비 단계마다 예고됩니다.</div></li>
  <li><i class="lg road"></i><div><b>붉은 점선</b> 각 진입로에서 성문까지 적이 걷는 길. 여러 길이 겹치는 곳이 지키기 좋은 길목입니다.</div></li>
  <li><i class="lg gate"></i><div><b>성문 ${map.open ? '— 성벽 전체' : map.gates.length + '곳'}</b> ${map.open ? '적이 아래쪽 목책 어디로든 넘어옵니다.' : '적은 아래쪽 성문으로만 들어옵니다.'}</div></li>
  ${tiles.map((t) => `<li><i class="lg ${t}"></i><div><b>${RD.TILES[t].name}</b> ${RD.TILES[t].desc}</div></li>`).join('')}
</ul>
<p class="hint">지금 보이는 지형 그대로 싸웁니다. 같은 전장이라도 바위·물·성벽 틈의 배치는 판마다 달라집니다.</p>${close}`);
      $('#map-pv').appendChild(RD.mapPreview(map, G.seed, 40));
      return;
    }
    const L = RD.LEGIONS[id];
    let bosses = null; // 중간 보스는 조건이 모두 정해진 뒤에야 알 수 있다
    if (G.spun && !G.spinning) { try { bosses = RD.newRun(Object.assign({}, G.setup, { diff: G.diff }), G.seed).bosses; } catch (e) { bosses = null; } }
    const row = (type, label, extra) => { const m = RD.MONSTERS[type]; return `<li>${mface(type)}<div class="mon-body"><div class="mon-head"><b>${m.name}</b>${label}${m.tags.filter((t) => t !== '보스').map((t) => `<span class="tag">${t}</span>`).join('')}</div><p>${m.desc}${extra || ''}</p><p class="move"><b>${m.move[0]}</b> ${m.move[1]}</p></div></li>`; };
    const bossRows = bosses
      ? RD.BOSS_WAVES.map((bw, i) => row(bosses[bw], `<span class="tag boss">${bw}웨이브 ${i === RD.BOSS_WAVES.length - 1 ? '최종 보스' : '중간 보스'}</span>`, i === RD.BOSS_WAVES.length - 1 ? ' 성벽에 닿으면 즉시 패배.' : ' 약화된 모습으로 먼저 나타난다.')).join('')
      : L.boss ? row(L.boss, '<span class="tag boss">최종 보스</span>', ' 성벽에 닿으면 즉시 패배.') : '<li><div class="mon-body"><p>보스는 넷 가운데 무작위로 정해집니다.</p></div></li>';
    const foes = L.pool.slice().sort((a, z) => RD.MONSTERS[a].minWave - RD.MONSTERS[z].minWave)
      .map((t) => row(t, `<span class="tag ${RD.MONSTERS[t].minWave >= RD.LATE_WAVE ? 'boss' : ''}">${RD.MONSTERS[t].minWave <= 1 ? '처음부터' : RD.MONSTERS[t].minWave + '웨이브부터'}</span>`)).join('');
    const X = RD.EXTRAS;
    openModal(`<h2>${L.icon} ${L.name}</h2><p class="lede">${L.desc}</p>
<h3>보스 <span class="count">${RD.BOSS_WAVES.join(' · ')}웨이브</span></h3><ul class="mon-list">${bossRows}</ul>
<h3>나오는 적 <span class="count">${L.pool.length}종</span></h3><ul class="mon-list">${foes}</ul>
<p class="hint">군단과 상관없이 ${X.air.from}웨이브부터는 후열을 덮치는 하피의 공습, ${X.tunnel.from}웨이브부터는 성문 근처에서 솟는 땅굴, ${X.shell.from}웨이브부터는 멀리서 포격하는 투석기가 섞여 옵니다. 능력치는 웨이브가 오를수록 강해집니다.</p>${close}`);
    $('#modal-card').scrollTop = 0;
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
    const dur = reducedMotion ? 0.3 : 2.2 + order * 0.4;
    const el = $('#spin-' + key);
    el.style.transition = 'transform ' + dur + 's cubic-bezier(0.12, 0.75, 0.18, 1)';
    el.style.transform = 'rotate(' + rot + 'deg)';
    const res = $('#res-' + key);
    res.classList.remove('landed');
    res.innerHTML = '<strong>…</strong><p>룰렛이 돌아가는 중</p>';
    if (order === 0 && RD.sfx) RD.sfx.spin(dur);
    return new Promise((resolve) => setTimeout(() => {
      res.innerHTML = resultHtml(key, id);
      if (key === 'map') mapThumb(id, res);
      res.classList.add('landed');
      snd('land');
      resolve();
    }, dur * 1000 + 60));
  }

  /* ───────── 저장·기록 (이 기기의 브라우저에만 남는다. 저장소를 못 쓰면 그냥 없이 돌아간다) ───────── */
  const store = {
    get(k) { try { return root.localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { root.localStorage.setItem(k, v); return true; } catch (e) { return false; } },
    del(k) { try { root.localStorage.removeItem(k); } catch (e) { /* 무시 */ } },
  };
  /* 저장은 두 칸이다.
   *   rd_save — 자동 저장. 하던 판의 가장 최근 준비 단계. 판이 끝나면(승리·패배) 사라진다.
   *   rd_keep — 💾 버튼으로 직접 남긴 저장. 패배하거나 새 판을 시작해도 남고, 다시 저장하거나 지울 때만 바뀐다. */
  let lastSave = null;
  let prepSnap = null; // 가장 최근 준비 단계의 상태. 전투는 저장할 수 없어서, 전투 중에 저장하면 이것(전투 직전)을 남긴다
  /* 준비 단계의 상태를 자동 저장한다. 전투 중에 닫으면 그 웨이브의 준비 단계로 돌아온다 */
  function persist() {
    const run = G.run;
    if (!run || G.battle) return;
    if (run.over) { store.del('rd_save'); lastSave = null; prepSnap = null; return; }
    const s = RD.saveRun(run);
    if (!s) return;
    prepSnap = s;
    if (s !== lastSave && store.set('rd_save', s)) lastSave = s;
  }
  /* 💾 직접 저장 */
  function saveNow() {
    const run = G.run;
    if (!run || run.over) return;
    persist();
    if (!prepSnap || !store.set('rd_keep', prepSnap)) { snd('deny'); toast('저장하지 못했습니다. 이 브라우저에서 저장소 사용이 막혀 있습니다.', 3600); return; }
    snd('coin');
    toast(G.battle
      ? `<b>저장했습니다</b> · 웨이브 ${run.wave} 전투 직전 상태로 남겼습니다. 전투 도중의 상황은 저장되지 않습니다.`
      : `<b>저장했습니다</b> · 웨이브 ${run.wave} 준비 단계. 패배해도 여기서부터 다시 이어할 수 있습니다.`, 3000);
  }
  const saveLine = (sv) => `웨이브 ${sv.wave} / ${RD.TOTAL_WAVES} · ${(RD.DIFFS[sv.setup.diff] || RD.DIFFS[RD.DEFAULT_DIFF]).name} · ${RD.LEGIONS[sv.setup.legion].name} · ${RD.MAPS[sv.setup.map].name}`;
  function records() {
    let r = null;
    try { r = JSON.parse(store.get('rd_record2') || 'null'); } catch (e) { r = null; }
    r = r && typeof r === 'object' ? r : {};
    for (const id of Object.keys(RD.DIFFS)) r[id] = Object.assign({ plays: 0, wins: 0, best: 0 }, r[id] || {});
    return r;
  }
  const recText = (e) => (e.wins ? `👑 ${e.wins}승` : e.best ? `최고 ${e.best}` : '기록 없음');

  function refreshSetup() {
    const rec = records(), cur = rec[G.diff];
    $('#diffs').innerHTML = Object.keys(RD.DIFFS).map((id) => `<button class="diff ${G.diff === id ? 'on' : ''}" data-act="diff" data-id="${id}" aria-pressed="${G.diff === id}">${RD.DIFFS[id].icon} ${RD.DIFFS[id].name}<small>${recText(rec[id])}</small></button>`).join('');
    $('#diff-desc').innerHTML = RD.DIFFS[G.diff].desc + (cur.plays ? ` <span class="rec">이 난이도 기록: ${cur.plays}판 ${cur.wins}승 · 최고 ${cur.best}웨이브</span>` : '');
    // 이어할 수 있는 판: 하던 판(자동 저장)과 직접 저장한 판. 둘이 같은 상태면 한 줄로 보여 준다
    const autoText = store.get('rd_save') || '', keepText = store.get('rd_keep') || '';
    const auto = RD.peekSave(autoText), keep = RD.peekSave(keepText), same = !!auto && autoText === keepText;
    const card = (slot, title, sv, note, go, main) => `<div class="resume"><div><b>${title}</b> ${saveLine(sv)}<small>${note}</small></div>
<div class="resume-btns"><button class="btn ghost" data-act="dropsave" data-slot="${slot}">지우기</button><button class="btn ${main ? 'primary' : ''}" data-act="resume" data-slot="${slot}">${go}</button></div></div>`;
    const cards = [];
    if (auto && !same) cards.push(card('auto', '하던 판', auto, '자동 저장 · 새 판을 출정하거나 이 판이 끝나면 사라집니다.', '이어하기', true));
    if (keep) cards.push(card('keep', '💾 저장한 판', keep, '직접 저장 · 패배하거나 새 판을 시작해도 남습니다.' + (auto && !same ? ' 불러오면 하던 판은 이 저장으로 바뀝니다.' : ''), same || !auto ? '이어하기' : '불러오기', same || !auto));
    const box = $('#resume');
    box.hidden = !cards.length;
    box.innerHTML = cards.join('');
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
    G.spinning = true; G.setup = { gen: 2 }; G.seed = (Math.random() * 0xffffffff) >>> 0; refreshSetup(); // 시드를 지금 정해 두어야 미리 보여 준 전장으로 싸운다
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

  function enterGame(run) {
    G.run = run;
    G.battle = null; G.selId = null; G.selMonster = null; G.tab = 'wave'; G.paused = false; G.sheetOpen = !isPhone();
    G.selBarr = null; G.selTrap = null; G.placing = null; G.ghost = null; G.casting = null; G.aim = null;
    $('#setup').hidden = true; $('#game').hidden = false;
    fitBoard(); refresh(true);
  }
  function startRun() {
    if (!G.spun || G.spinning) return;
    G.setup.diff = G.diff;
    enterGame(RD.newRun(G.setup, G.seed));
    toast('아래 대기석의 유닛을 전장 아무 곳에나 끌어다 놓으세요. 붉은 점선이 이번 웨이브에 적이 올 길입니다.', 5500);
  }
  /* 저장된 판을 이어서 한다. slot: 'auto'(하던 판) | 'keep'(직접 저장한 판). 첫 화면에서도, 패배 화면에서도 부른다 */
  function resumeRun(slot) {
    const key = slot === 'keep' ? 'rd_keep' : 'rd_save';
    const run = RD.loadRun(store.get(key) || '');
    if (!run) {
      store.del(key); if (key === 'rd_save') lastSave = null;
      if (!$('#setup').hidden) refreshSetup();
      toast('저장된 판을 불러올 수 없습니다. 게임이 갱신되면서 형식이 바뀌었을 수 있습니다.', 4200);
      return false;
    }
    closeModal();
    G.setup = run.setup; G.diff = run.diffId;
    enterGame(run);
    toast(slot === 'keep' ? `저장한 곳에서 다시 시작합니다 · 웨이브 ${run.wave} 준비 단계` : `웨이브 ${run.wave}의 준비 단계부터 이어집니다.`, 3200);
    if (run.pactDue) pactModal();
    return true;
  }
  /* 🏠 로비로: 준비 단계라면 그대로 나간다(자동 저장되어 있다). 전투 중이거나 저장이 안 되는 기기라면 잃는 것이 있으니 먼저 묻는다 */
  function toLobby() {
    const run = G.run;
    if (!run) return;
    if (run.over) { toSetup(); return; }
    persist();
    const kept = !!prepSnap && store.get('rd_save') === prepSnap;
    if (!G.battle && kept) { leaveRun(); return; }
    const msg = !kept ? '이 브라우저에서는 저장소를 쓸 수 없어, 나가면 이 판은 사라집니다.'
      : `지금 전투는 사라지고, 웨이브 ${run.wave}의 준비 단계(전투 직전)부터 다시 이어할 수 있습니다.`;
    if (G.battle && !G.paused) { G.paused = true; G.unpause = true; refresh(); } // 묻는 동안 전투를 멈춘다
    openModal(`<h2>로비로 나갈까요?</h2><p class="lede">${msg}</p>
<div class="modal-btns"><button class="btn" data-act="close">${G.battle ? '계속 싸우기' : '취소'}</button><button class="btn primary" data-act="leave">로비로 나가기</button></div>`);
  }
  function leaveRun() {
    const run = G.run;
    if (!run) return;
    persist();
    const kept = !!prepSnap && store.get('rd_save') === prepSnap;
    toSetup();
    if (kept && !run.over) toast('하던 판은 자동 저장되었습니다. 위의 <b>이어하기</b>로 돌아올 수 있습니다.', 3600);
  }
  /* 저장 지우기 (되돌릴 수 없으니 한 번 묻는다) */
  function dropModal(slot) {
    const sv = RD.peekSave(store.get(slot === 'keep' ? 'rd_keep' : 'rd_save') || '');
    if (!sv) { refreshSetup(); return; }
    openModal(`<h2>저장을 지울까요?</h2><p class="lede"><b>${slot === 'keep' ? '💾 저장한 판' : '하던 판'}</b> · ${saveLine(sv)}<br>지우면 되돌릴 수 없습니다.</p>
<div class="modal-btns"><button class="btn" data-act="close">취소</button><button class="btn primary" data-act="dropyes" data-slot="${slot}">지우기</button></div>`);
  }
  function dropSave(slot) {
    if (slot === 'keep') { // 하던 판과 같은 상태로 한 줄에 보이던 저장이면 함께 지운다
      if (store.get('rd_save') === store.get('rd_keep')) { store.del('rd_save'); lastSave = null; }
      store.del('rd_keep');
    } else { store.del('rd_save'); lastSave = null; }
    closeModal(); refreshSetup();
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
    const label = d.treasure ? '<span class="tag boss">보물</span>' : e.boss ? `<span class="tag boss">${w.isFinal ? '최종 보스' : '중간 보스'}</span>` : e.elite ? `<span class="tag boss">정예${e.n > 1 ? ' ×' + e.n : ''}</span>` : `<span class="x">×${e.n}</span>${e.pack > 1 ? `<span class="tag pack">${e.pack}마리씩</span>` : ''}`;
    const extra = e.elite ? ' 정예: 체력 3배, 공격력 1.5배.' : e.boss ? (ms.gate >= 999 ? ' 성벽에 닿으면 즉시 패배.' : ` 약화된 모습으로 먼저 나타난다. 성벽에 닿으면 성벽 −${ms.gate}.`) : '';
    const atk = monAtk(d, ms);
    const nums = `체력 <b>${Math.round(ms.hp)}</b>` + (atk ? ` · 공격 <b>${atk}</b>` : '') + (ms.armor ? ` · 장갑 <b>${ms.armor}</b>` : '')
      + (d.golden ? ` · 이동 <b>${ms.spd.toFixed(2)}</b>칸/초 · 처치 골드 ${gold(ms.gold)}` : '');
    return `<li>${mface(e.type)}<div class="mon-body"><div class="mon-head"><b>${e.elite ? '정예 ' : ''}${d.name}</b>${label}${tags}</div><p class="mon-nums">${nums}</p><p>${d.desc}${extra}</p><p class="move"><b>${d.move[0]}</b> ${d.move[1]}</p></div></li>`;
  }

  /* 전체 웨이브 가운데 지금 어디인지 — 한 줄이 한 막(10웨이브)이고, 정예·보스 웨이브를 표시한다 */
  /* 레벨 별: 다섯 개까지만 쓰고, 각성(6·7레벨)하면 앞쪽 별부터 붉게 바뀐다 */
  function stars(lv) {
    const aw = Math.max(0, lv - RD.AWAKEN_LV + 1);
    return `<span class="stars" title="레벨 ${lv}">${aw ? `<i>${'★'.repeat(aw)}</i>` : ''}${'★'.repeat(Math.min(lv, 5) - aw)}</span>`;
  }
  function roadmap(run) {
    const hunt = !!(run.next && run.next.bonus); // 황금 사냥 중에는 방금 막은 보스 웨이브 칸이 '지금'이다
    let cells = '';
    for (let w = 1; w <= RD.TOTAL_WAVES; w++) {
      const boss = RD.BOSS_WAVES.indexOf(w) >= 0, elite = !!RD.ELITE_WAVES[w], bonus = RD.BONUS_AFTER.indexOf(w) >= 0;
      const cls = (w < run.wave ? 'done ' : w === run.wave && !hunt ? 'now ' : '') + (boss ? 'boss' : elite ? 'elite' : '') + (bonus ? ' gold' : '') + (bonus && hunt && w === run.wave - 1 ? ' hunt' : '');
      cells += `<li class="${cls}" title="웨이브 ${w}${boss ? ' · 보스' : elite ? ' · 정예' : ''}${bonus ? ' · 막으면 황금 사냥' : ''}">${boss ? '♛' : elite ? '◆' : ''}</li>`;
    }
    return `<ol class="road" aria-label="웨이브 ${run.wave} / ${RD.TOTAL_WAVES}">${cells}</ol>`;
  }

  /* 황금 사냥(보너스 라운드)의 규칙 안내 */
  function huntInfo(run, w) {
    const pot = w.typeList.reduce((a, e) => a + e.n * RD.monsterStats(run, e.type, { wave: w.index }).gold, 0);
    return `<p class="affix gold">🪙 <b>황금 사냥</b> — 웨이브 ${w.after}의 보스를 막아낸 보상. 황금 몬스터들이 금빛 점선을 따라 성벽 너머로 달아난다. 붙잡을 수 없고, 유닛을 공격하지 않으며, 성벽에 닿아도 피해가 없다. 달아나기 전에 잡은 만큼 골드를 얻는다(모두 잡으면 ${gold(pot)}). 둔화·기절·함정은 통한다.</p>
<p class="affix gold">👑 <b>보물 고블린</b> — 한 마리가 섞여 온다. 닿는 곳에 들어오면 유닛들이 이것부터 노린다. 잡으면 보물 룰렛이 유닛·전술서·유물 가운데 하나를 준다.</p>
<p class="affix gold">📯 <b>지휘관 스킬</b> — 이 라운드에서는 재사용 대기와 상관없이 스킬마다 한 번씩 쓸 수 있고, 여기서 써도 다음 웨이브의 대기에 영향이 없다.</p>
<p class="lvline">이 라운드는 웨이브로 세지 않습니다. 끝나면 웨이브 ${run.wave}의 적 정보가 나옵니다. 변이와 계약의 대가는 황금 몬스터에게 적용되지 않습니다.</p>`;
  }

  function paneWave() {
    const run = G.run, w = run.next, b = G.battle;
    const legion = RD.LEGIONS[run.legion], map = RD.MAPS[run.mapId];
    const hunt = !!w.bonus; // 보너스 라운드 '황금 사냥'
    const head = b
      ? `<h3>${hunt ? '황금 사냥' : '웨이브 ' + w.index} 진행 중 <span class="count">남은 적 ${b.alive + (b.total - b.qi)}</span></h3>`
      : hunt ? `<h3>보너스 라운드 — 황금 사냥 <span class="count">총 ${w.total}마리</span></h3>`
        : `<h3>다음 공격 — 웨이브 ${w.index} <span class="count">총 ${w.total}마리</span></h3>`;
    const sc = RD.waveScale(w.index), T = RD.TUNE;
    const lv = hunt ? huntInfo(run, w) : w.index === 1
      ? `<p class="lvline"><b>적 레벨 1</b> 웨이브가 오를 때마다 모든 적의 체력 +${(T.waveHp * 100).toFixed(1)}%, 공격력 +${(T.waveAtk * 100).toFixed(1)}%.</p>`
      : `<p class="lvline"><b>적 레벨 ${w.index}</b> 1웨이브보다 체력 <b>+${Math.round(sc.hpUp * 100)}%</b>, 공격력 <b>+${Math.round(sc.atkUp * 100)}%</b></p>`;
    const RU = RD.TUNE.rush;
    const hint = b ? '<p class="hint">전투 중에도 유닛을 끌어 다른 곳으로 보낼 수 있습니다. 걸어가는 동안은 싸우지 못합니다.</p>'
      : hunt ? `<p class="hint">금빛 점선이 황금 몬스터가 달아나는 길입니다. 싸움을 걸어오지 않으니 유닛을 길 바로 옆에 붙여 세워도 됩니다. 사거리가 길을 오래 덮는 자리, 두 길이 겹치는 자리에 화력을 모으세요.</p>
<p class="hint"><b class="rush-b">돌격 구역</b> 진입로 둘레의 붉은 땅에서는 황금 몬스터도 더 빨리 달리고 피해를 ${Math.round(RU.cut * 100)}% 덜 받습니다. 구역을 벗어난 곳에서 노리세요.</p>`
      : `<p class="hint">붉은 점선은 적이 지형을 따라 성문까지 가는 길, 푸른 점선은 비행 경로입니다. 적은 예고된 길을 그대로 따라옵니다${w.routes.some((rt) => rt.siege) ? ' (금빛 점선: 공성추·보스가 바리케이드를 부수며 직진할 길)' : ''}. 웨이브마다 진입로가 달라지니 길목을 다시 읽으세요.</p>
<p class="hint"><b class="rush-b">돌격 구역</b> 진입로 둘레의 붉은 땅에서는 적이 달려 들어옵니다 — 이동 속도 +${Math.round((RU.spd - 1) * 100)}%, 받는 피해 −${Math.round(RU.cut * 100)}%, 붙잡을 수 없음. 구역을 벗어난 길목에서 막으세요.</p>`;
    const affix = w.affixes.map((id) => { const A = RD.AFFIXES[id]; return `<p class="affix ${A.hell ? 'hell' : ''}">${A.icon} <b>${A.hell ? '지옥 변이' : '변이'}: ${A.name}</b> — ${A.desc}</p>`; }).join('');
    const HL = RD.TUNE.hell;
    const fires = w.fires && w.fires.length ? `<p class="affix hell">🔥 <b>업화의 땅 ${w.fires.length}곳</b> — 전장에 표시된 자리에서 ${HL.firePeriod}초마다 불기둥이 ${HL.fireBurn}초 동안 솟는다. 그 안의 유닛은 초당 ${Math.round(HL.fireDps * (1 + T.waveAtk * (w.index - 1)))}의 피해(방어 무시)를 받는다. 솟기 ${HL.fireWarn}초 전에 땅이 달아오르고, 적은 타지 않는다. 자리는 웨이브마다 바뀐다.</p>` : '';
    const hurtU = b ? [] : run.units.filter((u) => RD.isHurt(run, u));
    const hurt = hurtU.length ? `<p class="affix wound">🩹 <b>부상 ${hurtU.length}명</b> — ${hurtU.map((u) => RD.CLASSES[u.cls].name).join(', ')}. 지난 전투에서 쓰러져 ${hunt ? '황금 사냥과 웨이브 ' + run.wave : '이번 웨이브'}에는 싸우지 못하고, 그다음 웨이브에 돌아온다. 유닛을 눌러 골드로 치료하거나 대기석의 유닛과 교대하라.</p>` : '';
    const relics = run.relics.map((id) => `<li><span class="c-icon">${RD.RELICS[id].icon}</span><div><b>${RD.RELICS[id].name}</b> ${RD.RELICS[id].desc}</div></li>`).join('');
    const bosses = RD.BOSS_WAVES.map((bw, i) => `${bw}웨이브 ${i === RD.BOSS_WAVES.length - 1 ? '최종' : '중간'} 보스: <b>${RD.MONSTERS[run.bosses[bw]].name}</b>`).join(' · ');
    const curses = hunt ? '' : RD.activeCurses(run).map((c) => { const P = RD.PACTS[c.id]; return `<p class="affix curse">${P.icon} <b>${P.name}</b> — ${P.now}${c.left ? ` <span class="tag">${c.left}웨이브 남음</span>` : ' <span class="tag">끝까지</span>'}</p>`; }).join('');
    const skills = run.skills.map((k) => {
      const d = RD.SKILLS[k.id], wait = RD.skillWait(run, k);
      const used = hunt && b && b.used[k.id], tagTxt = hunt ? (used ? '황금 사냥에 사용함' : '황금 사냥에 사용 가능') : wait ? (k.usedAt === run.wave ? '이번 웨이브에 사용함' : wait + '웨이브 뒤') : '준비됨';
      return `<li><span class="c-icon">${d.icon}</span><div><b>${d.name}</b><span class="tag ${(hunt ? used : wait) ? '' : 'ok'}">${tagTxt}</span> ${d.desc} ${cdText(d)}.</div></li>`;
    }).join('');
    const XT = { air: ['🪽', '공습', (x) => `${RD.MONSTERS[x.type].name} ${x.n}마리가 전열을 넘어 날아온다(푸른 점선). 원거리·마법으로만 막을 수 있다.`],
      tunnel: ['🕳️', '땅굴 기습', (x) => `전장에 표시된 구멍에서 ${RD.MONSTERS[x.type].name} ${x.n}마리가 한꺼번에 솟아오른다. 그 자리를 지킬 유닛이 필요하다.`],
      shell: ['🪨', '투석기', (x) => `투석기 ${x.n}대가 멀리서 유닛이 몰린 곳을 포격한다. 유닛을 보내거나 스킬로 부숴라.`] };
    const extras = (w.extras || []).map((x) => `<p class="affix raid">${XT[x.k][0]} <b>${XT[x.k][1]}</b> — ${XT[x.k][2](x)}</p>`).join('');
    return `${roadmap(run)}${head}${lv}${hurt}${affix}${fires}${curses}${extras}<ul class="mon-list">${w.typeList.map(monsterRow).join('')}</ul>${hint}
<h3>지휘관 스킬 <span class="count">${run.skills.length}/${RD.TUNE.skillMax}</span></h3>
<ul class="cond-list">${skills}</ul>
<h3>이번 판의 조건</h3>
<ul class="cond-list">
  <li><span class="c-icon">${RD.DIFFS[run.diffId].icon}</span><div><b>난이도: ${RD.DIFFS[run.diffId].name}</b> ${RD.DIFFS[run.diffId].desc}</div></li>
  <li><span class="c-icon">${legion.icon}</span><div><b>${legion.name}</b> ${legion.desc}<br>${bosses}</div></li>
  <li><span class="c-icon">${map.icon}</span><div><b>${map.name}</b> ${map.desc}</div></li>
  ${RD.GUILDS[run.guild] ? `<li><span class="c-icon">${RD.GUILDS[run.guild].icon}</span><div><b>용병 길드: ${RD.GUILDS[run.guild].name}</b> ${RD.GUILDS[run.guild].desc} 상점에 나오는 직업: ${RD.GUILDS[run.guild].classes.map((c) => RD.CLASSES[c].name).join(' · ')}.</div></li>` : ''}
  ${RD.DOCTRINES[run.doctrine] ? `<li><span class="c-icon">${RD.DOCTRINES[run.doctrine].icon}</span><div><b>전투 교리: ${RD.DOCTRINES[run.doctrine].name}</b> ${RD.DOCTRINES[run.doctrine].desc}</div></li>` : ''}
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
      if (o.kind === 'skill') {
        const d = RD.SKILLS[o.id];
        return `<li class="offer book ${o.sold ? 'sold' : ''}"><span class="o-icon">${d.icon}</span><div class="o-body"><b>${d.name}</b><span class="tag">전술서</span><p>${d.desc} ${cdText(d)}.</p></div><button class="btn buy" data-act="buy" data-i="${i}" ${cant ? 'disabled' : ''}>${o.sold ? '배움' : gold(cost)}</button></li>`;
      }
      const C = RD.CLASSES[o.cls];
      return `<li class="offer ${o.sold ? 'sold' : ''}">${face(o.cls, o.lv)}<div class="o-body"><b>${C.name}${o.lv > 1 ? ' <span class="stars">★★</span>' : ''}</b><span class="tag">${C.role}</span><p>${C.desc}</p></div><button class="btn buy" data-act="buy" data-i="${i}" ${cant ? 'disabled' : ''}>${o.sold ? '고용함' : gold(cost)}</button></li>`;
    }).join('');
    const cap = RD.capOf(run), capCost = RD.capCost(run);
    const canRepair = !run.repaired && run.gateHp < run.gateMax && run.gold >= RD.TUNE.repairCost;
    const traps = Object.keys(RD.TRAPS).map((type) => {
      const d = RD.TRAPS[type], c = RD.trapCost(run, type), stock = run.trapStock[type];
      return `<button class="service trap" data-act="buyTrap" data-type="${type}" title="${d.desc}" ${c == null || run.gold < c ? 'disabled' : ''}><span><i class="t-ic ${type}">${TRAP_ICON[type]}</i>${d.name}</span><small>${stock ? '설치 대기 ' + stock : type === 'spike' ? '밟으면 피해' : type === 'oil' ? '둔화 · 불붙음' : '닿으면 폭발'}</small><em>${c == null ? '—' : gold(c)}</em></button>`;
    }).join('');
    const g = RD.GUILDS[run.guild];
    const guild = g ? `<p class="guild-line"><span>${g.icon} <b>${g.name}</b> 상점에는 이 여섯 직업만 나옵니다</span><span class="pv-guild">${g.classes.map((c) => `<span title="${RD.CLASSES[c].name}">${face(c, 1)}</span>`).join('')}</span><small>없는 직업: ${Object.keys(RD.CLASSES).filter((c) => g.classes.indexOf(c) < 0).map((c) => RD.CLASSES[c].name).join(' · ')} (계약·보물로만)</small></p>` : '';
    return `<h3>용병소 <button class="btn tiny" data-act="reroll" ${run.gold < rc ? 'disabled' : ''}>새로고침 ${rc === 0 ? '무료' : gold(rc)}</button></h3>
${guild}<ul class="offers">${offers}</ul>
<div class="services">
  <button class="service wide" data-act="buyBarr" ${RD.barrCost(run) == null || run.gold < RD.barrCost(run) ? 'disabled' : ''}><span>🚧 바리케이드 +1</span><small>길을 막아 적을 돌아가게 한다 · 보유 ${RD.barrOwned(run)}/${RD.TUNE.barrMax}${run.barrStock ? ' · 설치 대기 ' + run.barrStock : ''}</small><em>${RD.barrCost(run) == null ? '—' : gold(RD.barrCost(run))}</em></button>
  <button class="service" data-act="cap" ${capCost == null || run.gold < capCost ? 'disabled' : ''}><span>🚩 지휘력 +1</span><small>배치 한도 ${cap}${capCost == null ? ' (최대)' : ' → ' + (cap + 1)}</small><em>${capCost == null ? '—' : gold(capCost)}</em></button>
  <button class="service" data-act="repair" ${canRepair ? '' : 'disabled'}><span>🏰 성벽 수리 +${RD.repairAmount(run)}</span><small>${run.repaired ? '이번 웨이브에 이미 수리함' : '웨이브마다 1회'}</small><em>${gold(RD.TUNE.repairCost)}</em></button>
</div>
<h3>함정 <span class="count">${Math.min(RD.trapsOwned(run), 99)}/${RD.TUNE.trapMax}</span></h3>
<div class="services traps">${traps}</div>
<p class="hint">함정은 길을 막지 않고 지상 적에게만 통합니다. 바리케이드로 길을 몰고 그 길에 까세요. 기름은 화염술사·폭발·낙뢰로 불을 붙일 수 있습니다.</p>`;
  }

  /* 지금 전장에 서 있는 유닛들(전투 중에는 살아 있는 유닛) 기준의 편성 시너지 */
  function synNow() {
    const b = G.battle, placed = G.run.units.filter((u) => u.x != null && !RD.isHurt(G.run, u));
    const syn = RD.synergyOf(b ? b.units.filter((u) => u.alive) : placed);
    syn.doc = b ? b.syn.doc : RD.doctrineOf(G.run, placed); // 교리는 전투에 나선 편성 전체로 판정한다
    return syn;
  }
  /* 준비 단계의 편성: 전장에 선(부상자 뺀) 유닛들. 유닛을 끄는 동안은 놓일 자리를 기준으로 미리 본다(누가 노래를 듣게 되는지, 교리가 켜지는지 등) */
  function fieldNow() {
    let placed = G.run.units.filter((x) => x.x != null && !RD.isHurt(G.run, x)); // 부상자는 시너지에도 오라에도 들지 않는다
    const d = G.drag;
    let ghost = null;
    if (!G.battle && d && d.active && d.unit && d.ok && d.over && d.over.kind === 'field') {
      ghost = Object.assign({}, d.unit, { x: d.tx, y: d.ty });
      placed = placed.filter((x) => x !== d.unit).concat(ghost);
    }
    const syn = RD.synergyOf(placed);
    syn.doc = RD.doctrineOf(G.run, placed);
    return { placed, ghost, syn, aura: RD.auraPlan(placed, syn) };
  }
  function statsOf(u) {
    const f = fieldNow();
    if (f.ghost && u === G.drag.unit) u = f.ghost;
    return RD.computeStats(G.run, u, f.aura, f.syn);
  }
  function synergyHtml() {
    const syn = synNow();
    const rows = Object.keys(RD.SYNERGY).filter((cls) => syn.counts[cls]).map((cls) => {
      const Sy = RD.SYNERGY[cls], n = syn.counts[cls], t = syn.tier[cls], next = Sy.tiers[t];
      const body = t ? `<span class="tag ok">${Sy.name}</span> ${Sy.tiers[t - 1][1]}${next ? ` <small>· ${next[0]}명이면 ${next[1].replace(/^\S+ /, '')}</small>` : ''}`
        : `<small>${next[0]}명이면 ${Sy.name}: ${next[1]}</small>`;
      return `<li class="${t ? 'on' : ''}"><b>${RD.CLASSES[cls].name} ×${n}</b> ${body}</li>`;
    });
    const doc = syn.doc; // 이번 판의 전투 교리: 조건을 채웠는지와 지금 상태
    const docRow = doc ? `<h3>전투 교리</h3><ul class="syn-list"><li class="doc ${doc.on ? 'on' : ''}"><b>${doc.def.icon} ${doc.def.name}</b> <span class="tag ${doc.on ? 'ok' : ''}">${doc.text}</span> ${doc.def.desc}</li></ul>` : '';
    return `${docRow}<h3>편성 시너지</h3><ul class="syn-list">${rows.join('') || '<li><small>같은 직업을 2명 이상 배치하면 그 직업이 강해집니다.</small></li>'}</ul>`;
  }

  function paneUnit() {
    const run = G.run, b = G.battle;
    if (G.selMonster) {
      const m = G.selMonster, d = m.def;
      const tags = d.tags.map((t) => `<span class="tag">${t}</span>`).join('');
      const atk = monAtk(d, { atk: m.atk, pow: m.pow });
      return `<div class="unit-head">${mface(m.type)}<div><b>${m.elite ? '정예 ' : ''}${d.name} <span class="lv">Lv.${run.wave}</span></b><small>${tags}</small></div></div>
<dl class="stats"><div><dt>체력</dt><dd>${Math.max(0, Math.ceil(m.hp))} / ${Math.ceil(m.maxHp)}</dd></div><div><dt>공격</dt><dd>${atk || '—'}</dd></div><div><dt>장갑</dt><dd>${m.armor || '—'}</dd></div><div><dt>이동</dt><dd>${m.spd.toFixed(2)}칸/초</dd></div><div><dt>저지 칸</dt><dd>${m.flying ? '붙잡을 수 없음' : m.weight}</dd></div><div><dt>성벽 피해</dt><dd>${m.gate >= 999 ? '즉시 패배' : d.golden ? '없음' : m.gate}</dd></div>${d.golden ? `<div><dt>처치 골드</dt><dd>${gold(m.gold)}</dd></div>` : ''}</dl>
<p class="move"><b>${d.move[0]}</b> ${d.move[1]}</p>
${m.rush ? `<p class="affix">💨 <b>돌격 중</b> — 돌격 구역을 벗어날 때까지 이동 속도 +${Math.round((RD.TUNE.rush.spd - 1) * 100)}%, 받는 피해 −${Math.round(RD.TUNE.rush.cut * 100)}%, 붙잡을 수 없다.</p>` : ''}
<p class="desc">${d.desc}</p>`;
    }
    const barr = !b && run.barricades.find((o) => o.id === G.selBarr);
    if (barr) {
      return `<div class="unit-head"><span class="u-icon barr">🚧</span><div><b>바리케이드</b><small>설치물</small></div></div>
<p class="desc">적이 지나갈 수 없어 돌아가야 합니다. 끌어서 옮길 수 있고, 길을 완전히 막는 자리에는 놓을 수 없습니다.</p>
<p class="hint">돌아가는 길이 ${RD.TUNE.barrDetour}칸 넘게 길어지면 적은 돌아가지 않고 바리케이드를 부수며 지나갑니다(붉은 느낌표로 표시). 공성추와 일부 보스는 언제나 부수며 직진합니다 — 그들이 올 때는 그 길이 금빛 점선으로 따로 표시됩니다. 부서져도 다음 웨이브에 다시 세워집니다.</p>
<div class="unit-actions"><button class="btn" data-act="barrPickup">거두기</button><button class="btn" data-act="barrSell">판매 +${gold(RD.barrSellValue(run))}</button></div>`;
    }
    const trap = !b && run.traps.find((o) => o.id === G.selTrap);
    if (trap) {
      const d = RD.TRAPS[trap.type];
      return `<div class="unit-head"><span class="u-icon barr"><i class="t-ic ${trap.type}">${TRAP_ICON[trap.type]}</i></span><div><b>${d.name}</b><small>함정</small></div></div>
<p class="desc">${d.desc}</p>
<p class="hint">끌어서 옮길 수 있습니다. 피해는 웨이브가 오를수록 적 체력과 같은 비율로 커집니다.</p>
<div class="unit-actions"><button class="btn" data-act="trapPickup">거두기</button><button class="btn" data-act="trapSell">판매 +${gold(RD.trapSellValue(run, trap.type))}</button></div>`;
    }
    const u = run.units.find((x) => x.id === G.selId);
    if (!u) {
      return `${synergyHtml()}<h3>유닛</h3><p class="hint">전장이나 대기석의 유닛을 누르면 능력치와 강화 메뉴가 나옵니다.</p>
<p class="hint">옮기기: 유닛을 끌어다 놓으세요. 누르는 것은 고르기만 하고, 빈 땅을 누르면 선택이 풀립니다. 칸이 없으니 어디든, 다른 유닛 위에도 놓을 수 있습니다. 바위나 물처럼 설 수 없는 곳에 놓으면 가장 가까운 자리로 갑니다. 전투 중에는 걸어서 이동합니다.</p>
<p class="hint">저지: 유닛이 동시에 붙잡아 둘 수 있는 적의 수. 넘치는 적은 그대로 지나갑니다.</p>`;
    }
    const C = RD.CLASSES[u.cls], wounded = RD.isHurt(run, u);
    const bu = b ? b.units.find((x) => x.id === u.id) : null;
    const st = bu && bu.st ? bu.st : statsOf(u);
    const dps = st.kind === 'heal' ? null : st.atk / st.interval;
    const rows = [
      ['체력', bu ? Math.max(0, Math.ceil(bu.hp)) + ' / ' + st.maxHp : st.maxHp],
      st.kind === 'heal' ? ['치유량', st.heal.toFixed(0)] : ['공격', st.atk.toFixed(0) + (st.dmgType === 'magic' ? ' 마법' : ' 물리')],
      dps != null ? ['초당 피해', dps.toFixed(1)] : ['초당 치유', (st.heal / st.interval).toFixed(1)],
      st.kind === 'melee' ? ['구역', ((u.hold ? 0 : st.leash) + st.range).toFixed(1) + '칸'] : [st.kind === 'heal' ? '치유 범위' : '사거리', st.range.toFixed(1) + '칸'],
      ['방어', st.armor],
      ['저지', st.block],
    ];
    if (st.turret) { // 공병: 포탑이 주 화력이다
      const tr = st.turret;
      rows.push(['포탑 피해', tr.atk.toFixed(0) + (tr.n > 1 ? ' ×' + tr.n : '') + (tr.splash ? ' 범위' : '')], ['포탑 초당 피해', ((tr.atk * tr.n) / tr.interval).toFixed(1)], ['포탑 사거리', tr.range.toFixed(1) + '칸']);
    }
    if (st.hex) rows.push(['저주', '받는 피해 +' + Math.round(st.hex.vuln * 100) + '%'], ['저주 지속', st.hex.dur + '초'], ['저주 범위', st.splash.toFixed(2) + '칸']);
    const rowsHtml = rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
    const mods = [];
    if (st.tile && RD.TILES[st.tile]) mods.push(`${RD.TILES[st.tile].name}: ${RD.TILES[st.tile].desc}`);
    if (st.buffed) mods.push('♪ 음유시인의 오라를 받는 중');
    if (st.aura && u.x != null) { // 음유시인: 지금 누가 노래를 듣는가 (가까운 순서로 auraMax명까지)
      const plan = b ? b.aura || {} : fieldNow().aura, ids = Object.keys(plan).filter((id) => plan[id].from.indexOf(u.id) >= 0);
      const names = ids.map((id) => { const o = run.units.find((x) => x.id === +id); return o ? RD.CLASSES[o.cls].name : ''; }).filter(Boolean);
      mods.push(`♪ 노래를 듣는 아군 ${names.length}/${RD.TUNE.auraMax}명${names.length ? ': ' + names.join(', ') : ''} — 반경 안에서 가장 가까운 ${RD.TUNE.auraMax}명까지만 듣습니다.`);
    }
    if (st.syn) mods.push(`${RD.SYNERGY[u.cls].name}: ${RD.SYNERGY[u.cls].tiers[st.syn - 1][1]}`);
    if (st.doc && RD.DOCTRINES[run.doctrine]) mods.push(`${RD.DOCTRINES[run.doctrine].icon} ${RD.DOCTRINES[run.doctrine].name}: 보너스를 받는 중`);
    let specHtml = '';
    if (u.spec) specHtml = `<p class="spec on">${mark(u.spec)} <b>${RD.SPECS[u.spec].name}</b> — ${RD.SPECS[u.spec].desc}</p>`;
    else specHtml = `<p class="spec-title">Lv.${RD.SPEC_LV}에서 전직 (택 1)</p>` + C.specs.map((s) => `<p class="spec">${mark(s)} <b>${RD.SPECS[s].name}</b> — ${RD.SPECS[s].desc}</p>`).join('');
    if (u.awk) specHtml += `<p class="spec on awk">${amark(u.awk)} <b>${RD.AWKS[u.awk].name}</b> — ${RD.AWKS[u.awk].desc}</p>`;
    else specHtml += `<p class="spec-title">Lv.${RD.AWAKEN_LV}에서 각성 (택 1) · 최고 Lv.${RD.MAX_LV}</p>` + RD.AWAKENS[u.cls].map((s) => `<p class="spec">${amark(s)} <b>${RD.AWKS[s].name}</b> — ${RD.AWKS[s].desc}</p>`).join('');
    let actions = '';
    if (!b) {
      const uc = RD.upgradeCost(run, u);
      const toSpec = u.lv === RD.SPEC_LV - 1, toAwk = u.lv === RD.AWAKEN_LV - 1;
      const up = uc == null ? '<button class="btn" disabled>최고 레벨</button>'
        : `<button class="btn primary" data-act="upgrade" ${run.gold < uc ? 'disabled' : ''}>${toSpec ? '전직' : toAwk ? '각성' : '강화'} Lv.${u.lv + 1} · ${gold(uc)}</button>`;
      let next = '';
      if (uc != null) { // 강화하면 무엇이 얼마나 오르는지
        const nx = statsOf(Object.assign({}, u, { lv: u.lv + 1 }));
        const main = st.kind === 'heal' ? `치유량 ${st.heal.toFixed(0)} → <b>${nx.heal.toFixed(0)}</b>` : `공격 ${st.atk.toFixed(0)} → <b>${nx.atk.toFixed(0)}</b>`;
        next = `<p class="next">Lv.${u.lv + 1}이 되면 체력 ${st.maxHp} → <b>${nx.maxHp}</b>, ${main}${toSpec ? ' · 전직 선택' : toAwk ? ' · 각성 선택' : ''}</p>`;
      }
      const tc = wounded ? RD.treatCost(run, u) : 0;
      const treat = wounded ? `<p class="affix wound">🩹 <b>부상</b> — 지난 전투에서 쓰러져 ${run.next.bonus ? '황금 사냥과 ' : ''}이번 웨이브(${run.wave})에는 싸우지 못합니다. 다음 웨이브에 돌아옵니다.${u.x != null ? ' 전장에 두면 지휘력만 차지하니, 치료하거나 대기석의 유닛과 교대하세요.' : ''}</p>
<div class="unit-actions"><button class="btn treat" data-act="treat" ${run.gold < tc ? 'disabled' : ''}>🩹 지금 치료 · ${gold(tc)}</button></div>` : '';
      actions = `${treat}<div class="unit-actions">${up}<button class="btn" data-act="sell">판매 +${gold(RD.sellValue(run, u))}</button>${u.x != null ? '<button class="btn" data-act="bench">대기석으로</button>' : ''}</div>${next}`;
    }
    const holdHtml = canHold(u)
      ? `<div class="hold-row">${holdBtn(u)}<small>${u.hold ? (st.kind === 'melee' ? '자리를 지킵니다. 구역으로 달려 나가지 않고 닿는 적만 벱니다.' : '자리를 지킵니다. 멀리서 맞아도 쫓아가지 않습니다.') : '켜면 자리를 떠나지 않습니다 — 적을 쫓거나 반격하러 나가지 않고, 닿는 적만 공격합니다.'} <kbd>H</kbd></small></div>`
      : '<p class="hint hold-note">이 직업은 언제나 자리를 지킵니다(홀드가 따로 필요 없습니다).</p>';
    return `<div class="unit-head">${face(u.cls, u.lv, u.spec)}<div><b>${C.name} ${stars(u.lv)}</b><small>Lv.${u.lv}${u.lv >= RD.AWAKEN_LV ? ' 각성' : ''} · ${C.role}${u.spec ? ' · ' + RD.SPECS[u.spec].name : ''}${u.awk ? ' · ' + RD.AWKS[u.awk].name : ''}${u.x == null ? ' · 대기 중' : ''}${u.hold ? ' · 홀드' : ''}${wounded ? ' · <span class="wound-t">부상</span>' : ''}</small></div></div>
<dl class="stats">${rowsHtml}</dl>
${actions}
${holdHtml}
<p class="desc">${C.desc}</p>
${mods.map((m) => `<p class="mod">${m}</p>`).join('')}
${specHtml}
<p class="tree-link"><button class="btn tiny" data-act="help" data-tab="tree" data-cls="${u.cls}">${C.name} 전직 트리 보기</button></p>
${synergyHtml()}`;
  }

  /* 홀드 켜기/끄기 버튼. short: 좁은 자리에 넣는 짧은 꼴 */
  function holdBtn(u, short, named) {
    return `<button class="btn ${short ? 'small' : ''} hold ${u.hold ? 'on' : ''}" data-act="hold" aria-pressed="${!!u.hold}" title="홀드: 자리를 떠나지 않고 닿는 적만 공격합니다 (H)">✋ ${named ? RD.CLASSES[u.cls].name + ' ' : ''}홀드${short && !named ? '' : u.hold ? ' 켜짐' : ' 꺼짐'}</button>`;
  }
  /* 좁은 화면용 한 줄 요약: 선택한 유닛과 바로 쓸 수 있는 강화 버튼 */
  function strip() {
    const run = G.run, b = G.battle;
    if (G.selMonster) { const d = G.selMonster.def; return `<button class="strip" data-act="tab" data-tab="unit">${mface(G.selMonster.type)}<span class="s-name"><b>${d.name}</b> ${d.tags.join(' · ')}</span><span class="s-more">자세히</span></button>`; }
    const u = run.units.find((x) => x.id === G.selId);
    if (!u) return `<p class="strip hint-strip">${b ? '유닛을 끌어서 다른 곳으로 보낼 수 있습니다.' : '유닛을 끌어 배치 · 눌러서 정보와 강화'}</p>`;
    const C = RD.CLASSES[u.cls], uc = b ? null : RD.upgradeCost(run, u);
    const up = uc == null ? '' : `<button class="btn small primary" data-act="upgrade" ${run.gold < uc ? 'disabled' : ''}>${u.lv === RD.SPEC_LV - 1 ? '전직' : u.lv === RD.AWAKEN_LV - 1 ? '각성' : '강화'} ${gold(uc)}</button>`;
    const wounded = !b && RD.isHurt(run, u), tc = wounded ? RD.treatCost(run, u) : 0;
    const mid = wounded ? `<button class="btn small treat" data-act="treat" ${run.gold < tc ? 'disabled' : ''}>🩹 치료 ${gold(tc)}</button>` : canHold(u) ? holdBtn(u, true) : '';
    return `<div class="strip"><button class="strip-main" data-act="tab" data-tab="unit">${face(u.cls, u.lv, u.spec)}<span class="s-name"><b>${C.name}</b> ${stars(u.lv)}${wounded ? ' <span class="wound-t">부상</span>' : u.spec ? ' ' + RD.SPECS[u.spec].name : ''}</span><span class="s-more">자세히</span></button>${mid}${up}</div>`;
  }

  /* 전투 중 쓰는 지휘관 스킬 버튼 */
  function skillbar() {
    const run = G.run, b = G.battle, hunt = !!(b && b.bonus); // 황금 사냥에서는 재사용 대기와 상관없이 한 번씩 쓴다
    return `<div class="skillbar">${run.skills.map((k, i) => {
      const d = RD.SKILLS[k.id], wait = hunt ? (b.used[k.id] ? 1 : 0) : RD.skillWait(run, k), on = G.casting === k.id;
      const state = wait ? (hunt || k.usedAt === run.wave ? '사용함' : wait + '웨이브 뒤') : on ? '위치 선택' : d.target === 'point' ? '조준' : '즉시 사용';
      return `<button class="skill ${wait ? 'cool' : 'ready'} ${on ? 'on' : ''}" data-act="skill" data-id="${k.id}" title="${d.desc}" ${wait ? 'disabled' : ''}><span class="sk-icon">${d.icon}</span><span class="sk-name">${d.name}</span><small>${state}</small><kbd>${'QWE'[i]}</kbd></button>`;
    }).join('')}</div>`;
  }

  function actionBar() {
    const run = G.run, b = G.battle;
    if (b) { // 전투 중: 고른 유닛의 홀드를 바로 켜고 끌 수 있다
      const su = run.units.find((x) => x.id === G.selId), live = su && b.units.some((x) => x.id === su.id && x.alive);
      return `${strip()}${skillbar()}<div class="battle-status"><span>${b.bonus ? '황금 사냥' : '전투 중'} · 남은 적 <b>${b.alive + (b.total - b.qi)}</b>${b.bonus ? ' · 번 골드 ' + gold(b.gold) : ''}</span>${live && canHold(su) ? holdBtn(su, true, true) : ''}</div>`;
    }
    const placed = RD.placedCount(run), out = placed - RD.fitCount(run); // out: 전장에 있지만 부상으로 빠지는 수
    const tools = [];
    const tool = (type, label, n) => { if (n > 0) tools.push(`<button class="btn tool ${G.placing === type ? 'on' : ''}" data-act="placing" data-type="${type}">${G.placing === type ? label + ' — 놓을 곳을 누르세요 (다시 누르면 취소)' : label + ' 놓기 · 남은 ' + n + '개'}</button>`); };
    tool('barr', '🚧 바리케이드', run.barrStock);
    for (const type of Object.keys(RD.TRAPS)) tool(type, RD.TRAPS[type].name, run.trapStock[type]);
    return `${strip()}${tools.length ? `<div class="tools">${tools.join('')}</div>` : ''}<button class="btn primary big" data-act="start" ${placed === 0 ? 'disabled' : ''}>${run.next.bonus ? '🪙 황금 사냥 시작' : `웨이브 ${run.wave} 전투 시작`}${out ? ` <small>부상 ${out}명 제외</small>` : ''}</button>`;
  }

  function refresh(force) {
    const run = G.run;
    if (!run) return;
    const b = G.battle;
    if (!b) persist();
    const gate = b ? Math.max(0, Math.ceil(b.gateHp)) : run.gateHp;
    const hunt = !!(run.next && run.next.bonus); // 황금 사냥은 웨이브 번호 대신 표시한다
    $('#h-wave').textContent = hunt ? '🪙' : run.wave;
    $('#h-wave').parentElement.classList.toggle('hunt', hunt);
    $('#h-wave').previousElementSibling.textContent = hunt ? '황금 사냥' : '웨이브';
    $('#h-gate').textContent = gate + '/' + run.gateMax;
    $('#h-gold').textContent = run.gold;
    $('#h-cap').textContent = RD.placedCount(run) + '/' + RD.capOf(run);
    $('#h-speed').textContent = '×' + G.speed;
    $('#h-pause').textContent = G.paused ? '▶' : '⏸';
    $('#h-sound').textContent = RD.sfx && RD.sfx.on ? '🔊' : '🔇';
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
  function closeModal() {
    $('#modal').hidden = true; G.modalSpec = null; G.modalLock = false;
    if (G.unpause) { G.unpause = false; G.paused = false; if (G.run) refresh(); } // 로비 확인 창이 멈춰 둔 전투를 다시 돌린다
  }
  function toast(msg, ms) {
    const el = $('#toast');
    el.innerHTML = msg; el.hidden = false;
    clearTimeout(G.toastTimer);
    G.toastTimer = setTimeout(() => { el.hidden = true; }, ms || 2600);
  }

  /* 직업 하나의 전직 트리: 기본 → 3레벨 전직(택 1) → 6레벨 각성(택 1), 레벨별 능력치와 시너지 */
  function treeHtml(cls) {
    const C = RD.CLASSES[cls], T = RD.TUNE, heal = C.kind === 'heal';
    const tabs = Object.keys(RD.CLASSES).map((id) => `<button class="cls-tab ${id === cls ? 'on' : ''}" data-act="help" data-tab="tree" data-cls="${id}" aria-pressed="${id === cls}">${face(id, 1)}<span>${RD.CLASSES[id].name}</span></button>`).join('');
    const base = [
      ['체력', C.hp],
      heal ? ['치유량', C.heal] : ['공격', C.atk + (C.dmgType === 'magic' ? ' 마법' : ' 물리')],
      [heal ? '치유 간격' : '공격 간격', C.interval + '초'],
      C.kind === 'melee' ? ['구역', (C.leash + C.range).toFixed(1) + '칸'] : [heal ? '치유 범위' : '사거리', C.range.toFixed(1) + '칸'],
      ['방어', C.armor || 0], ['저지', C.block], ['이동', C.move + '칸/초'],
    ];
    if (C.splash) base.push(['폭발 범위', C.splash + '칸']);
    if (C.turret) base.push(['포탑 피해', C.turret.atk], ['포탑 간격', C.turret.interval + '초'], ['포탑 사거리', C.turret.range + '칸']);
    if (C.hex) base.push(['저주', '받는 피해 +' + Math.round(C.hex.vuln * 100) + '%'], ['저주 지속', C.hex.dur + '초']);
    if (C.aura) base.push(['오라', '공격 속도 +' + Math.round(C.aura.haste * 100) + '%'], ['오라 반경', RD.AURA_R + '칸'], ['오라 대상', '가까운 아군 ' + T.auraMax + '명']);
    const gd = RD.GUILDS[(G.run && G.run.guild) || (G.setup && G.setup.guild)]; // 이번 판의 길드에 없는 직업이면 알려 준다
    const noHire = gd && gd.classes.indexOf(cls) < 0 ? `<span class="tag boss">이번 판 상점에 없음 (${gd.name})</span>` : '';
    const node = (kind, id) => { const d = kind === 'awk' ? RD.AWKS[id] : RD.SPECS[id]; return `<div class="t-node t-${kind}">${kind === 'awk' ? amark(id) : mark(id)}<b>${d.name}</b><p>${d.desc}</p></div>`; };
    let rows = '';
    for (let lv = 1; lv <= RD.MAX_LV; lv++) {
      const cost = lv === 1 ? '고용 ' + C.cost : RD.round5(C.cost * T.lvCost[lv - 2]);
      rows += `<tr class="${lv === RD.SPEC_LV ? 'r-spec' : lv === RD.AWAKEN_LV ? 'r-awk' : ''}"><th>Lv.${lv}</th><td>${Math.round(C.hp * T.lvHp[lv - 1])}</td><td>${((heal ? C.heal : C.atk) * T.lvAtk[lv - 1]).toFixed(0)}</td><td>${cost}</td><td>${lv === RD.SPEC_LV ? '전직' : lv === RD.AWAKEN_LV ? '각성' : lv === RD.MAX_LV ? '최고 레벨' : ''}</td></tr>`;
    }
    const Sy = RD.SYNERGY[cls];
    return `<div class="cls-tabs" role="group" aria-label="직업">${tabs}</div>
<div class="tree">
  <div class="t-node base">${face(cls, 1)}<div><b>${C.name}</b><span class="tag">${C.role}</span><span class="tag">고용 ${C.cost}골드</span>${noHire}<p>${C.desc}</p></div></div>
  <dl class="stats t-stats">${base.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
  <div class="t-stem"></div>
  <p class="t-step"><b>Lv.${RD.SPEC_LV} 전직</b> 둘 중 하나 — 싸우는 방식이 바뀝니다</p>
  <div class="t-fork"></div>
  <div class="t-row">${C.specs.map((id) => node('spec', id)).join('')}</div>
  <div class="t-join"></div>
  <p class="t-step awk"><b>Lv.${RD.AWAKEN_LV} 각성</b> 둘 중 하나 — 전직과 따로 고릅니다</p>
  <div class="t-fork awk"></div>
  <div class="t-row">${RD.AWAKENS[cls].map((id) => node('awk', id)).join('')}</div>
  <p class="hint">전직 2 × 각성 2 = 네 가지 조합. 한 번 고르면 바꿀 수 없습니다.</p>
</div>
<h3>레벨별 능력치 <span class="count">유물·지형·시너지 제외</span></h3>
<table class="lv-table"><thead><tr><th>레벨</th><th>체력</th><th>${heal ? '치유량' : '공격'}</th><th>강화 비용</th><th></th></tr></thead><tbody>${rows}</tbody></table>
<h3>편성 시너지 — ${Sy.name}</h3>
<ul class="syn-list">${Sy.tiers.map((tr) => `<li class="on"><b>${C.name} ${tr[0]}명</b> ${tr[1]}</li>`).join('')}</ul>`;
  }
  /* 게임 방법 창. tab: 'rules'(규칙) | 'tree'(직업·전직 트리), cls: 트리에서 볼 직업 */
  function helpModal(tab, cls) {
    const H = G.help, moved = tab && tab !== H.tab;
    if (tab) H.tab = tab;
    if (cls && RD.CLASSES[cls]) H.cls = cls;
    const tabs = `<nav class="htabs"><button class="${H.tab === 'rules' ? 'on' : ''}" data-act="help" data-tab="rules" aria-pressed="${H.tab === 'rules'}">규칙</button><button class="${H.tab === 'tree' ? 'on' : ''}" data-act="help" data-tab="tree" aria-pressed="${H.tab === 'tree'}">직업 · 전직 트리</button></nav>`;
    const body = H.tab === 'tree' ? treeHtml(H.cls) : `<ol class="rules">
  <li><b>룰렛</b>이 시작 부대, 유물, 전장, 적 군단, 지휘관 스킬, 용병 길드, 전투 교리를 정합니다. 재회전권 2장으로 일부만 다시 돌릴 수 있습니다. 전장과 적 군단은 결과 칸의 미리보기를 누르면 실제로 싸울 지형과 나올 적·보스를 출정 전에 볼 수 있습니다.</li>
  <li><b>지형과 길</b>: 적은 바위·숲·물·성벽을 피해 성문까지 가장 빠른 길로 옵니다(늪은 느려서 돌아가기도 합니다). 웨이브마다 진입로가 달라지고, 붉은 점선으로 예고됩니다. 적은 예고된 길을 그대로 따라 걷고, 유닛에게 끌려 나갔다 풀려나면 가던 길로 돌아갑니다. 푸른 점선은 지형을 무시하는 비행 경로입니다. 좁은 길목을 찾아 지키세요.</li>
  <li><b>자유 배치</b>: 칸이 없습니다. 유닛을 끌어서 지형 위 어디든 놓을 수 있고, 유닛끼리 겹쳐 놓아도 됩니다. 누르는 것은 고르기만 하고(빈 땅을 누르면 선택이 풀립니다), 옮기는 것은 끌어서만 됩니다. 바위·물·성벽처럼 설 수 없는 곳에 놓으면 가장 가까운 설 수 있는 자리에 놓입니다. 겹친 유닛은 누를 때마다 차례로 선택됩니다. 다만 뭉칠수록 범위 공격 한 번에 여럿이 맞습니다.</li>
  <li><b>돌격 구역</b>: 진입로 둘레 ${RD.TUNE.rush.r}칸(전장에 붉게 표시)에서는 적이 달려 들어옵니다. 그 안의 적은 이동 속도 +${Math.round((RD.TUNE.rush.spd - 1) * 100)}%, 받는 피해 −${Math.round(RD.TUNE.rush.cut * 100)}%이고 붙잡을 수 없습니다. 진입로 코앞에 화력을 몰아 두기보다, 구역을 벗어난 길목에서 싸우세요. 땅굴에서 솟는 적은 돌격하지 않습니다.</li>
  <li><b>무리</b>: 적은 한 마리씩 오지 않고 무리를 지어 한꺼번에 몰려옵니다. 무리가 탱커의 저지 수를 넘으면 나머지는 그대로 뒤로 흘러듭니다. 한 줄 방어로는 버티기 어렵습니다.</li>
  <li><b>공습·땅굴·투석기</b>: 3웨이브부터는 전열을 넘어 후열을 덮치는 하피, 5웨이브부터는 성문 근처에서 솟아오르는 땅굴, 8웨이브부터는 뭉친 곳을 멀리서 쏘는 투석기가 섞여 옵니다. 적 정보 탭과 전장의 표시를 보고 웨이브마다 진형을 바꾸세요.</li>
  <li><b>붙잡기</b>: 근접 유닛은 자기 구역에 들어온 적에게 달려가 붙잡습니다. 유닛마다 붙잡을 수 있는 수(저지)가 정해져 있고, 넘치는 적은 그대로 지나갑니다. 원거리 유닛도 적과 부딪히면 붙잡히니 길에서 떨어뜨려 두세요.</li>
  <li><b>전투 중 이동</b>: 유닛을 끌어서 다른 곳에 놓으면 걸어서 자리를 옮깁니다. 갈 수 없는 곳을 가리키면 걸어서 닿을 수 있는 가장 가까운 자리로 갑니다. 전장 밖(성벽 아래)에 놓거나 Esc를 누르면 명령이 취소됩니다. 이동 중에는 싸우지 못합니다. 일시 정지 중에도 명령할 수 있습니다.</li>
  <li><b>반격</b>: 사거리 밖에서 공격받은 유닛은 그 적을 쫓아가 때린 뒤 제자리로 돌아옵니다.</li>
  <li><b>홀드</b>: 유닛을 고르고 <b>✋ 홀드</b>(또는 H)를 켜면 그 유닛은 자리를 떠나지 않습니다. 근접 유닛은 구역으로 달려 나가지 않고 닿는 적만 베며, 원거리 유닛은 멀리서 맞아도 쫓아가지 않습니다. 유닛마다 따로 켜고 끄고, 전투 중에도 바꿀 수 있습니다. 홀드 중인 유닛에는 자물쇠 표시가 붙습니다. 사제와 공병은 원래 자리를 지킵니다.</li>
  <li><b>바리케이드</b>: 상점에서 사서 준비 단계에 설치합니다. 적은 돌아가야 하므로 길을 좁히거나 원하는 길목으로 몰 수 있습니다. 길을 완전히 막을 수는 없고, 돌아가는 길이 ${RD.TUNE.barrDetour}칸 넘게 길어지면 적이 돌아가는 대신 부수고 지나갑니다. 공성추와 일부 보스는 언제나 부수며 직진하고, 그 길은 금빛 점선으로 따로 예고됩니다.</li>
  <li><b>성벽</b>: 적이 성벽에 닿으면 체력이 깎입니다. 0이 되거나 최종 보스가 닿으면 패배, ${RD.TOTAL_WAVES}웨이브를 버티면 승리입니다. ${RD.BOSS_WAVES.slice(0, -1).join('·')}웨이브의 중간 보스는 닿아도 성벽 −${RD.BOSS_WAVES.slice(0, -1).map((w) => RD.TUNE.boss[w].gate).join('·')}에 그칩니다. 상점에서 웨이브마다 한 번 수리할 수 있습니다.</li>
  <li><b>적의 성장</b>: 적 레벨은 웨이브 번호와 같고, 웨이브마다 체력 +${(RD.TUNE.waveHp * 100).toFixed(1)}%, 공격력 +${(RD.TUNE.waveAtk * 100).toFixed(1)}%씩 강해집니다. ${Object.keys(RD.ELITE_WAVES).join('·')}웨이브에는 정예, ${RD.BOSS_WAVES.join('·')}웨이브에는 보스가 옵니다. 후반에는 정예가 수시로 섞이고 변이가 두 가지씩, ${RD.LATE_WAVE}웨이브부터 시작되는 3막에서는 세 가지까지 겹칩니다.</li>
  <li><b>레벨·전직·각성</b>: 유닛은 Lv.${RD.MAX_LV}까지 강화합니다. Lv.${RD.SPEC_LV}에서 전직을, Lv.${RD.AWAKEN_LV}에서 각성을 각각 둘 중 하나로 고릅니다. 둘은 따로 고르므로 직업마다 네 가지 조합이 나옵니다. 각성한 유닛은 별이 붉게 바뀝니다. 전직·각성을 하면 공격 궤적과 투사체, 명중 이펙트도 그에 맞게 달라집니다(예: 검성의 회전베기, 저격수의 긴 탄도, 과부하 마법사의 지팡이 위에 켜지는 불). 직업마다 무엇을 고를 수 있는지는 이 창의 <b>직업 · 전직 트리</b> 탭에 있습니다. 지휘력은 ${RD.TUNE.maxCap}까지 늘릴 수 있고, 유물 <b>지휘관의 깃발</b>은 그 한도와 별개로 +1입니다.</li>
  <li><b>3막의 적</b>: ${RD.LATE_WAVE}웨이브부터는 군단마다 상위 몬스터가 섞여 옵니다 — 주변 적을 감싸는 방패 대장, 가까이 오기 전에는 보이지 않는 그림자 망령, 무리를 빠르게 하는 우두머리 늑대, 화살과 마법을 되돌리는 거울 기사.</li>
  <li><b>적의 공격 방식</b>: 몬스터마다 공격이 다릅니다 — 세 번째마다 강타, 방어력을 녹이는 산성, 치유를 막는 저주, 탱커 뒤까지 꿰뚫는 창, 시전자를 막는 침묵, 미리 표시되는 바위 투척 등. 적 정보 탭에서 이번 웨이브의 공격 방식을 확인하고 배치를 바꾸세요.</li>
  <li><b>지휘관 스킬</b>: 전투 중 아래의 스킬 버튼(또는 Q·W·E)으로 직접 씁니다. 조준형은 버튼을 누른 뒤 전장을 누르세요. 한 번 쓰면 스킬마다 정해진 웨이브 수가 지나야 다시 쓸 수 있으니, 지금 쓸지 보스까지 아낄지 정해야 합니다. 최대 3개까지 배웁니다.</li>
  <li><b>보스</b>: 보스는 떨어질 자리가 미리 표시되는 큰 공격을 씁니다. 유닛을 끌어 원 밖으로 빼면 피할 수 있습니다. 체력이 절반이 되면 격노해 더 빨라집니다.</li>
  <li><b>함정</b>: 가시 덫·기름 웅덩이·폭약통을 상점에서 사서 길 위에 깝니다. 길을 막지 않고 지상 적에게만 통합니다. 기름은 불이 닿으면 타오릅니다.</li>
  <li><b>용병 길드</b>: 상점에는 이번 판의 길드에 속한 여섯 직업만 나옵니다(길드는 ${Object.keys(RD.GUILDS).length}곳, 저마다 세 직업이 빠져 있습니다). 길드에 없는 직업은 시작 부대, 계약(용병왕의 제안), 보물 고블린으로만 얻을 수 있습니다. 판마다 쓸 수 있는 재료가 다르니 조합도 새로 짜야 합니다.</li>
  <li><b>전투 교리</b>: 판마다 하나씩 정해지는 편성 보너스입니다 — ${Object.keys(RD.DOCTRINES).map((id) => RD.DOCTRINES[id].name).join(' · ')}. 근접 4명 이상, 지원 1명 이하, 같은 직업 3명, 배치 5명 이하, 서로 떨어져 서기, 한 명만 가장 높은 레벨로 키우기처럼 교리마다 조건이 다르고, 채우면 보너스가 붙습니다. 유닛 탭에서 지금 상태를 볼 수 있습니다. 전투에 나선 편성으로 판정하므로 전투 중 유닛이 쓰러져도 바뀌지 않습니다.</li>
  <li><b>편성 시너지</b>: 같은 직업을 2명·3명 배치하면 그 직업이 강해집니다. 유닛 탭에서 확인하세요.</li>
  <li><b>지원의 한계</b>: 음유시인 한 명의 노래는 반경 안에서 가장 가까운 아군 ${RD.TUNE.auraMax}명까지만 듣고, 대사제는 한 번에 가장 다친 ${RD.TUNE.healAllMax}명까지만 치유합니다. 한곳에 뭉친다고 지원 효과가 끝없이 커지지 않습니다.</li>
  <li><b>오라 보기</b>: 음유시인의 노래가 닿는 범위는 고르지 않아도 바닥에 점선 고리로 보입니다. 노래를 듣는 유닛은 발밑이 빛나고 옆에서 음표가 피어오릅니다(전쟁 악사의 노래는 주황 ♫, 수호의 노래를 들으면 금빛 방패 호). 자장가(z)와 불협화음(♯)은 적에게 걸리는 고리가 따로 보이고, 걸린 적의 체력 막대 옆에 같은 글자가 붙습니다. 음유시인을 끄는 동안에는 놓일 자리의 범위와 노래를 듣게 될 유닛이 미리 보입니다.</li>
  <li><b>저장</b>: 진행 상황은 준비 단계마다 이 기기에 자동 저장됩니다. 창을 닫거나 화면 위의 <b>🏠 로비</b>로 나가도 첫 화면에서 이어할 수 있고, 전투 도중이었다면 그 웨이브의 준비 단계로 돌아옵니다. 자동 저장은 판이 끝나면 사라집니다.</li>
  <li><b>직접 저장</b>: 화면 위의 <b>💾 저장</b>을 누르면 그 시점이 따로 남습니다. 이 저장은 패배해도 지워지지 않아, 패배 화면이나 첫 화면에서 저장한 곳부터 다시 이어할 수 있습니다. 한 칸뿐이라 다시 누르면 덮어쓰고, 전투 중에 누르면 그 전투 직전 상태가 남습니다.</li>
  <li><b>지옥 난이도</b>: 수치만 높은 것이 아니라 지옥에만 있는 규칙이 붙습니다. <b>업화의 땅</b> — 웨이브마다 전장 몇 곳(주로 적이 오는 길 위)이 불타는 땅으로 예고되고, 전투 중 ${RD.TUNE.hell.firePeriod}초마다 불기둥이 솟아 그 안의 유닛을 태웁니다. 솟기 직전에 땅이 달아오르니 유닛을 끌어 잠깐 비킬 수 있습니다. <b>죽음의 무게</b> — 전투에서 쓰러진 유닛은 다음 웨이브를 부상으로 쉽니다. 골드를 내고 바로 치료하거나 대기석의 유닛과 교대하세요. <b>지옥 변이</b> — ${RD.DIFFS.hell.affixFrom}웨이브부터 웨이브마다 하나씩 붙습니다: ${Object.keys(RD.AFFIXES).filter((id) => RD.AFFIXES[id].hell).map((id) => RD.AFFIXES[id].name).join(' · ')}.</li>
  <li><b>운명의 룰렛</b>: ${RD.PACT_WAVES.join('·')}웨이브를 막으면 룰렛이 보상과 대가가 묶인 계약을 내놓습니다. 받을지 넘길지 고르세요.</li>
  <li><b>황금 사냥</b>: ${RD.BONUS_AFTER.join('·')}웨이브의 중간 보스를 막으면 다음 웨이브 전에 보너스 라운드가 한 번 열립니다. 황금 몬스터들이 금빛 점선을 따라 성벽 너머로 달아나는데, 붙잡을 수 없고 유닛을 공격하지 않으며 성벽에 닿아도 피해가 없습니다. 달아나기 전에 잡은 만큼 골드를 얻습니다. 한 마리 섞여 오는 <b>보물 고블린</b>을 잡으면 보물 룰렛이 유닛·전술서·유물 가운데 하나를 줍니다(유닛들은 닿는 곳에 들어온 보물 고블린부터 노립니다). 이 라운드는 웨이브로 세지 않고, 지휘관 스킬을 재사용 대기와 상관없이 스킬마다 한 번씩 쓸 수 있습니다.</li>
  <li><b>성장</b>: 골드로 유닛을 고용하고, ${RD.MAX_LV}레벨까지 강화하고, 지휘력을 올려 더 많이 배치하세요. 능력치는 레벨마다 고르게 오르고, 3레벨의 전직(2택)은 싸우는 방식을 바꿉니다. 전부 살 수는 없습니다.</li>
  <li>쓰러진 유닛은 다음 웨이브에 다시 일어납니다. 전투가 ${RD.TUNE.enrageAt}초를 넘기면 남은 적이 광란해 성벽으로 돌진합니다.</li>
</ol>`;
    const fresh = $('#modal').hidden;
    openModal(`<h2>게임 방법</h2>${tabs}${body}
<div class="modal-btns"><button class="btn primary" data-act="close">닫기</button></div>`);
    if (fresh || moved) $('#modal-card').scrollTop = 0;
  }

  /* 전직(3레벨)·각성(6레벨) 고르기 */
  function specModal(u) {
    const C = RD.CLASSES[u.cls], cost = RD.upgradeCost(G.run, u), awk = u.lv === RD.AWAKEN_LV - 1;
    const list = awk ? RD.AWAKENS[u.cls] : C.specs, T = awk ? RD.AWKS : RD.SPECS;
    G.modalSpec = u.id;
    openModal(`<h2>${C.name} ${awk ? '각성' : '전직'}</h2><p class="hint">${awk ? '전직은 그대로 두고, 여기에 하나를 더 얹습니다. ' : ''}한 번 고르면 바꿀 수 없습니다. 비용 ${gold(cost)}</p>
<div class="spec-choices">${list.map((s) => `<button class="spec-card ${awk ? 'awk' : ''}" data-act="spec" data-spec="${s}">${awk ? amark(s) : mark(s)}<b>${T[s].name}</b><p>${T[s].desc}</p></button>`).join('')}</div>
<div class="modal-btns"><button class="btn" data-act="close">취소</button></div>`);
  }

  function endModal(res) {
    const run = G.run, s = run.stats;
    const cond = [RD.DIFFS[run.diffId], RD.SQUADS[run.squad], RD.RELICS[run.setup.relic], RD.MAPS[run.mapId], RD.LEGIONS[run.legion], RD.GUILDS[run.guild], RD.DOCTRINES[run.doctrine]].filter(Boolean).map((d) => `<span class="tag">${d.icon} ${d.name}</span>`).join('');
    // 난이도별 기록
    const all = records(), rec = all[run.diffId], reached = res.won ? RD.TOTAL_WAVES : run.wave - 1;
    const fresh = reached > rec.best || (res.won && !rec.wins);
    // 저장한 곳에서 이어해 같은 판을 다시 끝내도 판 수·승수는 한 번만 센다
    const log = Array.isArray(all.log) ? all.log : (all.log = []);
    let seen = log.find((e) => e[0] === run.seed);
    if (!seen) { seen = [run.seed, 0]; log.push(seen); if (log.length > 40) log.shift(); rec.plays++; }
    if (res.won && !seen[1]) { seen[1] = 1; rec.wins++; }
    rec.best = Math.max(rec.best, reached);
    const kept = store.set('rd_record2', JSON.stringify(all));
    store.del('rd_save'); lastSave = null; prepSnap = null; // 자동 저장은 판과 함께 끝난다. 직접 저장(rd_keep)은 그대로 둔다
    const sv = res.won ? null : RD.peekSave(store.get('rd_keep') || '');
    const retry = res.won ? '' : sv
      ? `<p class="keep-note"><b>💾 저장한 판이 남아 있습니다</b> ${saveLine(sv)}${sv.seed === run.seed ? '' : ' <span class="tag">다른 판</span>'}</p>`
      : '<p class="hint">화면 위의 <b>💾 저장</b>을 눌러 두면, 패배해도 저장한 곳에서 다시 이어할 수 있습니다.</p>';
    openModal(`<h2 class="${res.won ? 'win' : 'lose'}">${res.won ? '성벽을 지켜냈습니다' : '성벽이 무너졌습니다'}</h2>
<p class="lede">${res.won ? '서른 번의 공격을 모두 막아냈습니다.' : `웨이브 ${run.wave}에서 패배했습니다.`}</p>
<dl class="stats wide"><div><dt>막아낸 웨이브</dt><dd>${res.won ? RD.TOTAL_WAVES : run.wave - 1}</dd></div><div><dt>처치</dt><dd>${s.kills}</dd></div><div><dt>놓친 적</dt><dd>${s.leaks}</dd></div><div><dt>남은 성벽</dt><dd>${run.gateHp}</dd></div></dl>
<p class="cond-tags">${cond}</p>
${kept ? `<p class="hint">${fresh && reached > 0 ? '<b class="newrec">새 기록!</b> ' : ''}${RD.DIFFS[run.diffId].name} 난이도 기록: ${rec.plays}판 중 ${rec.wins}승 · 최고 ${rec.best}웨이브</p>` : ''}
${retry}
<div class="modal-btns"><button class="btn ${sv ? '' : 'primary'}" data-act="again">새 룰렛 돌리기</button>${sv ? `<button class="btn primary" data-act="resume" data-slot="keep">저장한 곳에서 이어하기 · 웨이브 ${sv.wave}</button>` : ''}</div>`);
  }

  /* ───────── 행동 ───────── */
  function result(r) { if (r && !r.ok) { if (r.msg) toast(r.msg); snd('deny'); } return r && r.ok; }

  function startBattle() {
    const run = G.run;
    if (G.battle || run.over || run.pactDue) return;
    persist(); // 전투 직전 상태: 전투 중에 저장하거나 나가면 여기로 돌아온다
    const b = RD.beginBattle(run);
    if (!b) { toast('유닛을 전장에 배치해야 합니다.'); return; }
    b.fx.push({ k: 'banner', s: run.next.bonus ? '황금 사냥' : run.next.isFinal ? '최종 웨이브' : run.next.isBoss ? '중간 보스 등장' : run.next.isElite ? '웨이브 ' + run.wave + ' · 정예 출현' : '웨이브 ' + run.wave, t: 0, d: 1.3 });
    G.battle = b; G.acc = 0; G.endTimer = 0; G.paused = false; G.selMonster = null;
    G.selBarr = null; G.selTrap = null; G.placing = null; G.ghost = null; G.casting = null; G.aim = null;
    if (isPhone()) G.sheetOpen = false; // 좁은 화면에서는 전투 중 패널을 접어 전장을 넓게 본다
    snd(run.next.bonus ? 'land' : run.next.isBoss ? 'roar' : 'wave');
    refresh(true);
  }

  function finishBattle() {
    const run = G.run, b = G.battle;
    const res = RD.endBattle(run, b);
    G.battle = null; G.selMonster = null; G.sheetOpen = !isPhone(); G.casting = null; G.aim = null;
    if (res.lost || res.won) { refresh(true); snd(res.won ? 'win' : 'lose'); endModal(res); return; }
    G.tab = 'wave';
    refresh(true);
    snd('clear');
    if (res.hunt) { // 황금 사냥이 끝났다: 번 골드를 알리고, 보물 고블린을 잡았으면 보물 룰렛을 돌린다
      const h = res.hunt;
      toast(`<b>황금 사냥 종료</b> · 처치 ${res.kills}/${h.total} · 골드 ${gold('+' + res.killGold)}` + (h.treasure ? '' : ' · 보물 고블린은 달아났습니다'), 4200);
      if (h.reward) treasureModal(h.reward);
      return;
    }
    toast(`웨이브 ${res.wave} 방어 성공 · 처치 ${gold(res.killGold)} + 보상 ${gold(res.bonus)}` + (res.leaks ? ` · 놓친 적 ${res.leaks}` : ' · 완벽 방어') + (res.hurt ? ` · <b>부상 ${res.hurt}명</b>(다음 웨이브를 쉽니다)` : ''), res.hurt ? 5200 : 3600);
    if (run.pactDue) pactModal(); else if (run.next.bonus) huntModal(); // 계약을 정한 뒤에(resolvePact) 황금 사냥을 알린다
  }

  /* 고른 유닛의 홀드를 켜고 끈다. 준비 단계에도, 전투 중에도 된다 */
  function toggleHold() {
    const run = G.run, u = run && run.units.find((x) => x.id === G.selId);
    if (!u || run.over) return;
    const name = RD.CLASSES[u.cls].name;
    if (!canHold(u)) { toast(`${name}: 이 직업은 언제나 자리를 지킵니다.`); return; }
    u.hold = !u.hold;
    snd('click');
    toast(u.hold ? `<b>${name} 홀드</b> — 자리를 지킵니다. 닿는 적만 공격하고 쫓아가지 않습니다.` : `<b>${name} 홀드 해제</b> — 다시 적을 쫓고 반격하러 나갑니다.`, 2400);
    refresh();
  }

  /* 지휘관 스킬: 조준형은 조준 상태로 들어가고, 즉발형은 바로 쓴다 */
  function useSkill(id) {
    const b = G.battle, d = RD.SKILLS[id];
    if (!b || b.over || !d) return;
    if (d.target === 'point') {
      G.casting = G.casting === id ? null : id; G.aim = null;
      if (G.casting) { G.selId = null; G.selMonster = null; }
    } else { result(RD.castSkill(b, id)); G.casting = null; }
    refresh();
  }
  function castAt(x, y) {
    const b = G.battle;
    if (!b || !G.casting) return;
    result(RD.castSkill(b, G.casting, x, y));
    G.casting = null; G.aim = null;
    refresh();
  }

  /* 운명의 룰렛: PACT_WAVES를 막은 뒤 보상과 대가가 묶인 계약 하나가 나온다 */
  function pactModal() {
    const run = G.run, keys = Object.keys(RD.PACTS);
    const id = RD.pick(Math.random, keys);
    G.pact = { id, ready: false };
    openModal(`<h2>운명의 룰렛</h2>
<p class="hint">웨이브 ${run.wave - 1}을 막아냈습니다. 룰렛이 보상과 대가를 한 묶음으로 내놓습니다. 받을지 넘길지는 직접 정하세요.</p>
<div class="pact"><div class="wheel pact-wheel">${wheelSvg('PACTS', 'pact', '운명의')}</div>
<div class="pact-result" id="pact-res"><strong>…</strong><p>룰렛이 돌아가는 중</p></div></div>
<div class="modal-btns"><button class="btn" data-act="pactDecline" id="pact-no" disabled>넘긴다</button><button class="btn primary" data-act="pactAccept" id="pact-yes" disabled>계약한다</button></div>`);
    G.modalLock = true;
    const seg = 360 / keys.length, i = keys.indexOf(id);
    const rot = 360 * (reducedMotion ? 1 : 5) + 360 - (i + 0.5) * seg + (Math.random() - 0.5) * seg * 0.6;
    const dur = reducedMotion ? 0.3 : 2.6;
    const el = $('#spin-pact');
    requestAnimationFrame(() => { el.style.transition = 'transform ' + dur + 's cubic-bezier(0.12, 0.75, 0.18, 1)'; el.style.transform = 'rotate(' + rot + 'deg)'; });
    if (RD.sfx) RD.sfx.spin(dur);
    setTimeout(() => {
      if (!G.pact || G.pact.id !== id || !$('#pact-res')) return;
      const P = RD.PACTS[id];
      G.pact.ready = true;
      $('#pact-res').innerHTML = `<strong>${P.icon} ${P.name}</strong><p class="boon"><b>보상</b> ${P.boon}</p><p class="bane"><b>대가</b> ${P.curse}</p>`;
      $('#pact-res').classList.add('landed');
      $('#pact-no').disabled = false; $('#pact-yes').disabled = false;
      snd('land');
    }, dur * 1000 + 80);
  }
  /* 황금 사냥이 열렸다: 규칙을 한 번 알려 준다 (좁은 화면에서는 적 정보 탭이 접혀 있어 따로 보여 줘야 한다) */
  function huntModal() {
    const run = G.run, w = run.next;
    const pot = w.typeList.reduce((a, e) => a + e.n * RD.monsterStats(run, e.type, { wave: w.index }).gold, 0);
    openModal(`<h2 class="win">황금 사냥</h2>
<p class="lede">웨이브 ${w.after}의 보스를 막아낸 보상으로 보너스 라운드가 열립니다.</p>
<ul class="cond-list">
  <li>${mface('goldgob')}<div><b>황금 몬스터 ${w.total}마리</b> 금빛 점선을 따라 성벽 너머로 달아납니다. 붙잡을 수 없고, 유닛을 공격하지 않으며, 성벽에 닿아도 피해가 없습니다. 달아나기 전에 잡은 만큼 골드를 얻습니다(모두 잡으면 ${gold(pot)}).</div></li>
  <li>${mface('goldking')}<div><b>보물 고블린</b> 한 마리가 섞여 옵니다. 잡으면 보물 룰렛이 유닛·전술서·유물 가운데 하나를 줍니다. 닿는 곳에 들어오면 유닛들이 이것부터 노립니다.</div></li>
  <li><span class="c-icon">📯</span><div><b>지휘관 스킬</b> 이 라운드에서는 재사용 대기와 상관없이 스킬마다 한 번씩 쓸 수 있고, 여기서 써도 다음 웨이브의 대기에 영향이 없습니다.</div></li>
</ul>
<p class="hint">웨이브로 세지 않는 라운드입니다. 상점과 강화는 그대로 쓸 수 있습니다. 유닛을 금빛 길 옆으로 옮긴 뒤 시작하세요 — 싸움을 걸어오지 않으니 길에 바짝 붙여도 됩니다.</p>
<div class="modal-btns"><button class="btn primary" data-act="close">확인</button></div>`);
    snd('land');
  }

  /* 보물 룰렛: 보물 고블린을 잡으면 유닛·전술서·유물 가운데 하나가 나온다.
   * 무엇이 나올지는 전투 정산 때 이미 정해져 지급됐고(RD.grantTreasure), 룰렛은 그것을 보여 준다 */
  function lootHtml(rw) {
    if (rw.kind === 'unit') return `<strong>${face(rw.id, rw.lv)} ${rw.name} ${stars(rw.lv)}</strong><p class="boon"><b>용병</b> 대기석에 합류했습니다. 전장으로 끌어다 놓으세요.</p><p>${rw.desc}</p>`;
    if (rw.kind === 'skill') { const d = RD.SKILLS[rw.id]; return `<strong>${d.icon} ${d.name}</strong><p class="boon"><b>전술서</b> 새 지휘관 스킬을 배웠습니다.</p><p>${d.desc} ${cdText(d)}.</p>`; }
    if (rw.kind === 'relic') { const d = RD.RELICS[rw.id]; return `<strong>${d.icon} ${d.name}</strong><p class="boon"><b>유물</b> ${d.desc}</p>`; }
    return `<strong>💰 ${rw.name}</strong><p>${rw.desc}</p>`;
  }
  function treasureModal(rw) {
    G.loot = rw;
    if (!RD.TREASURES[rw.kind]) { // 받을 수 있는 보물이 없어 골드로 받았다
      openModal(`<h2>보물 고블린의 자루</h2><div class="pact-result landed loot-only">${lootHtml(rw)}</div>
<div class="modal-btns"><button class="btn primary" data-act="lootOk">받기</button></div>`);
      G.modalLock = true; snd('coin');
      return;
    }
    const keys = Object.keys(RD.TREASURES);
    openModal(`<h2>보물 룰렛</h2>
<p class="hint">보물 고블린을 잡았습니다. 자루에서 유닛·전술서·유물 가운데 하나가 나옵니다.</p>
<div class="pact"><div class="wheel pact-wheel">${wheelSvg('TREASURES', 'loot', '보물')}</div>
<div class="pact-result" id="loot-res"><strong>…</strong><p>룰렛이 돌아가는 중</p></div></div>
<div class="modal-btns"><button class="btn primary" data-act="lootOk" id="loot-ok" disabled>받기</button></div>`);
    G.modalLock = true;
    const seg = 360 / keys.length, i = keys.indexOf(rw.kind);
    const rot = 360 * (reducedMotion ? 1 : 5) + 360 - (i + 0.5) * seg + (Math.random() - 0.5) * seg * 0.6;
    const dur = reducedMotion ? 0.3 : 2.4;
    const el = $('#spin-loot');
    requestAnimationFrame(() => { el.style.transition = 'transform ' + dur + 's cubic-bezier(0.12, 0.75, 0.18, 1)'; el.style.transform = 'rotate(' + rot + 'deg)'; });
    if (RD.sfx) RD.sfx.spin(dur);
    setTimeout(() => {
      if (G.loot !== rw || !$('#loot-res')) return;
      $('#loot-res').innerHTML = lootHtml(rw);
      $('#loot-res').classList.add('landed');
      $('#loot-ok').disabled = false;
      snd('up');
    }, dur * 1000 + 80);
  }
  function takeLoot() {
    const rw = G.loot;
    G.loot = null;
    closeModal();
    if (rw && rw.kind === 'unit' && G.run && G.run.units.some((u) => u.id === rw.unit)) { G.selId = rw.unit; G.selMonster = null; } // 새로 온 용병을 골라 둔다
    if (G.run) refresh(true);
  }
  function resolvePact(accept) {
    const run = G.run;
    if (!G.pact || !G.pact.ready || !run.pactDue) return;
    const P = RD.PACTS[G.pact.id];
    if (accept) {
      const r = RD.applyPact(run, G.pact.id);
      if (r.ok) { toast(`<b>${P.name}</b> — ${r.note}`, 4200); snd('up'); }
    } else { RD.declinePact(run); toast('계약을 넘겼습니다.'); }
    G.pact = null;
    closeModal(); refresh(true);
    if (run.next.bonus) huntModal();
  }

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el) { if (e.target.id === 'modal' && !G.modalSpec && !G.modalLock && !(G.run && G.run.over)) closeModal(); return; }
    if (el.disabled) return;
    const run = G.run, act = el.dataset.act;
    const sel = run ? run.units.find((x) => x.id === G.selId) : null;
    switch (act) {
      case 'spin': spinAll(); break;
      case 'respin': respin(el.dataset.wheel); break;
      case 'go': startRun(); break;
      case 'help': snd('click'); helpModal(el.dataset.tab || 'rules', el.dataset.cls); break;
      case 'preview': snd('click'); previewModal(el.dataset.key); break;
      case 'hold': toggleHold(); break;
      case 'close': closeModal(); break;
      case 'again': toSetup(); break;
      case 'resume': if (!resumeRun(el.dataset.slot)) el.disabled = true; break;
      case 'save': saveNow(); break;
      case 'lobby': toLobby(); break;
      case 'leave': leaveRun(); break;
      case 'dropsave': snd('click'); dropModal(el.dataset.slot); break;
      case 'dropyes': dropSave(el.dataset.slot); break;
      case 'tab': G.sheetOpen = !(isPhone() && G.sheetOpen && G.tab === el.dataset.tab); G.tab = el.dataset.tab; snd('click'); refresh(); break;
      case 'sound': if (RD.sfx) RD.sfx.toggle(); refresh(); break;
      case 'diff': G.diff = el.dataset.id; try { localStorage.setItem('rd_diff', G.diff); } catch (err) { /* 무시 */ } snd('click'); refreshSetup(); break;
      case 'skill': useSkill(el.dataset.id); break;
      case 'pactAccept': resolvePact(true); break;
      case 'pactDecline': resolvePact(false); break;
      case 'lootOk': takeLoot(); break;
      case 'sheet': G.sheetOpen = !G.sheetOpen; refresh(); break;
      case 'speed': G.speed = G.speed === 1 ? 2 : G.speed === 2 ? 4 : 1; refresh(); break;
      case 'pause': G.paused = !G.paused; refresh(); break;
      case 'start': startBattle(); break;
      case 'reroll': if (result(RD.reroll(run))) snd('click'); refresh(); break;
      case 'buy': {
        const r = RD.buy(run, +el.dataset.i);
        if (result(r)) snd('coin');
        if (r.ok && r.unit) { G.selId = r.unit.id; G.selMonster = null; if (isPhone()) G.sheetOpen = false; toast('고용했습니다. 대기석의 유닛을 전장으로 끌어다 놓으세요.'); }
        refresh(); break;
      }
      case 'cap': if (result(RD.buyCap(run))) snd('coin'); refresh(); break;
      case 'repair': if (result(RD.repair(run))) snd('coin'); refresh(); break;
      case 'buyBarr':
        if (result(RD.buyBarricade(run))) { snd('coin'); G.placing = 'barr'; G.selId = null; G.selBarr = null; G.selTrap = null; if (isPhone()) G.sheetOpen = false; toast('바리케이드를 샀습니다. 전장에서 놓을 곳을 누르세요.'); }
        refresh(); break;
      case 'buyTrap':
        if (result(RD.buyTrap(run, el.dataset.type))) { snd('coin'); G.placing = el.dataset.type; G.selId = null; G.selBarr = null; G.selTrap = null; if (isPhone()) G.sheetOpen = false; toast(`${eul(RD.TRAPS[el.dataset.type].name)} 샀습니다. 전장에서 놓을 곳을 누르세요.`); }
        refresh(); break;
      case 'placing': G.placing = G.placing === el.dataset.type ? null : el.dataset.type; G.ghost = null; if (G.placing) { G.selId = null; G.selBarr = null; G.selTrap = null; } snd('click'); refresh(); break;
      case 'barrPickup': { const o = run.barricades.find((x) => x.id === G.selBarr); if (o) { RD.pickupBarricade(run, o); G.selBarr = null; } refresh(); break; }
      case 'barrSell': { const o = run.barricades.find((x) => x.id === G.selBarr); if (o) { RD.sellBarricade(run, o); G.selBarr = null; snd('coin'); } refresh(); break; }
      case 'trapPickup': { const o = run.traps.find((x) => x.id === G.selTrap); if (o) { RD.pickupTrap(run, o); G.selTrap = null; } refresh(); break; }
      case 'trapSell': { const o = run.traps.find((x) => x.id === G.selTrap); if (o) { RD.sellTrap(run, o); G.selTrap = null; snd('coin'); } refresh(); break; }
      case 'upgrade':
        if (!sel) break;
        if (sel.lv === RD.SPEC_LV - 1 || sel.lv === RD.AWAKEN_LV - 1) specModal(sel); else { if (result(RD.upgrade(run, sel))) snd('up'); refresh(); }
        break;
      case 'spec': {
        const u = run.units.find((x) => x.id === G.modalSpec);
        if (u && result(RD.upgrade(run, u, el.dataset.spec))) { const id = el.dataset.spec; toast(RD.SPECS[id] ? `${RD.SPECS[id].name} 전직 완료` : `${RD.AWKS[id].name} 각성 완료`); snd('up'); }
        closeModal(); refresh(); break;
      }
      case 'sell': if (sel) { RD.sell(run, sel); G.selId = null; snd('coin'); refresh(); } break;
      case 'bench': if (sel) { result(RD.benchUnit(run, sel)); refresh(); } break;
      case 'treat': if (sel && result(RD.treat(run, sel))) { snd('heal'); toast(`<b>${RD.CLASSES[sel.cls].name}</b> 치료 완료 — 이번 웨이브부터 다시 싸웁니다.`); } refresh(); break;
      default: break;
    }
  });

  document.addEventListener('keydown', (e) => {
    if (!G.run || !$('#modal').hidden) { if (e.key === 'Escape' && !G.modalSpec && !G.modalLock && !(G.run && G.run.over)) closeModal(); return; }
    if (e.target && /INPUT|TEXTAREA|BUTTON/.test(e.target.tagName) && e.key === ' ') return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // 글쇠 자리로 읽는다(한글 입력 상태에서도 Q·W·E·H가 듣는다). 자리를 알 수 없으면 글자로
    const letter = /^Key[A-Z]$/.test(e.code || '') ? e.code.slice(3).toLowerCase() : e.key.length === 1 ? e.key.toLowerCase() : '';
    const sk = G.battle && letter ? 'qwe'.indexOf(letter) : -1;
    if (e.key === 'Escape' && G.drag && G.drag.active) { G.drag = null; G.ptr = null; G.ghost = null; refresh(); } // 끌던 것을 제자리에 둔다
    else if (e.key === 'Escape' && (G.placing || G.casting)) { G.placing = null; G.casting = null; G.aim = null; G.ghost = null; refresh(); }
    else if (sk >= 0 && G.run.skills[sk]) useSkill(G.run.skills[sk].id);
    else if (letter === 'h') toggleHold();
    else if (e.key === ' ') { e.preventDefault(); if (G.battle) { G.paused = !G.paused; refresh(); } else startBattle(); }
    else if (e.key === '1') { G.speed = 1; refresh(); }
    else if (e.key === '2') { G.speed = 2; refresh(); }
    else if (e.key === '3' || e.key === '4') { G.speed = 4; refresh(); }
  });

  /* ───────── 전장 입력 ─────────
   * 칸 없이 연속 좌표로 다룬다. 터치로 끌 때는 손가락에 가려지지 않게 놓을 자리를 살짝 위로 띄운다. */
  const STACK_R = 0.3; // 이보다 가까이 놓인 유닛들은 한 더미로 보고, 누를 때마다 차례로 고른다
  /* 누른 자리의 유닛들: 가장 가까운 유닛을 맨 앞에, 그 유닛에 겹쳐 있는 유닛들을 뒤에 */
  function unitsAt(h) {
    if (!h || !G.run || h.kind !== 'field') return [];
    const list = G.battle
      ? G.battle.units.filter((bu) => bu.alive).map((bu) => ({ u: bu.ref, x: bu.x, y: bu.y }))
      : G.run.units.filter((u) => u.x != null).map((u) => ({ u, x: u.x, y: u.y }));
    let best = null, bd = 0.5;
    for (const o of list) { const dd = Math.hypot(o.x - h.x, o.y - 0.1 - h.y); if (dd < bd) { bd = dd; best = o; } }
    if (!best) return [];
    return [best.u].concat(list.filter((o) => o !== best && Math.hypot(o.x - best.x, o.y - best.y) < STACK_R).map((o) => o.u));
  }
  /* 겹친 유닛 가운데 이미 골라 둔 유닛이 있으면 그 유닛을 잡는다 */
  function unitFromHit(h) {
    if (!h || !G.run) return null;
    if (h.kind === 'bench') return G.battle ? null : RD.benchAt(G.run, h.i);
    const stack = unitsAt(h);
    return stack.find((u) => u.id === G.selId) || stack[0] || null;
  }
  /* 유닛을 눌렀다: 고르고, 다시 누르면 겹쳐 있는 다음 유닛으로 넘어가고, 한 바퀴 돌면 선택을 푼다 */
  function pickUnit(h, hit) {
    const stack = unitsAt(h);
    if (stack.indexOf(hit) < 0) stack.unshift(hit);
    const sel = stack.find((u) => u.id === G.selId);
    if (!sel) { G.selId = hit.id; G.cycle0 = hit.id; return; }
    const units = G.run.units;
    const ring = stack.slice().sort((a, z) => units.indexOf(a) - units.indexOf(z));
    if (!ring.some((u) => u.id === G.cycle0)) G.cycle0 = sel.id;
    const next = ring[(ring.indexOf(sel) + 1) % ring.length];
    G.selId = next.id === G.cycle0 ? null : next.id;
  }
  /* 끌고 있는 유닛이 놓일 자리. (rx, ry)는 가리킨 곳, (tx, ty)는 실제로 설 곳이다.
   * 바위·물·전장 밖처럼 설 수 없는 곳을 가리키면 가장 가까운 설 수 있는 자리로 맞춘다(전투 중에는 걸어서 닿는 곳 가운데에서). */
  function dragTarget(d, p) {
    const S = G.R.S;
    d.x = p.x; d.y = p.y;
    d.over = G.R.hit(p.x, p.y + d.lift * S);
    d.rx = d.tx = p.x / S; d.ry = d.ty = p.y / S + d.lift;
    d.ok = false; d.snap = false;
    if (!d.over || d.over.kind !== 'field') return;
    const bu = G.battle ? G.battle.units.find((v) => v.id === d.unit.id) : null;
    const spot = RD.nearestPlace(G.run, d.rx, d.ry, bu ? [bu.x, bu.y] : null);
    if (!spot) return;
    d.tx = spot.x; d.ty = spot.y;
    d.snap = Math.hypot(spot.x - d.rx, spot.y - d.ry) > 0.12;
    const full = !G.battle && d.unit.x == null && RD.placedCount(G.run) >= RD.capOf(G.run); // 지휘력이 꽉 찼으면 교대만 된다
    d.ok = !full || !!RD.swapTarget(G.run, d.unit, d.tx, d.ty);
  }
  function bindCanvas(cv) {
    const pos = (e) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    /* 놓을 자리 미리 보기: 바리케이드는 칸에 맞추고, 함정은 누른 자리 그대로 */
    const ghostAt = (wx, wy, self) => { const chk = RD.canBarricadeAt(G.run, wx, wy, self); return { x: (chk.gx + 1) * 0.5, y: (chk.gy + 1) * 0.5, ok: chk.ok, msg: chk.msg }; };
    const trapGhost = (type, wx, wy, self) => { const x = RD.clamp(wx, 0.3, RD.COLS - 0.3), y = RD.clamp(wy, RD.FIELD_TOP, RD.ROWS - 0.3); return { trap: type, x, y, ok: RD.canTrapAt(G.run, x, y, self).ok }; };
    const aimAt = (p, lift) => { const S = G.R.S; G.aim = { x: RD.clamp(p.x / S, 0, RD.COLS), y: RD.clamp(p.y / S + (lift || 0), 0, RD.ROWS) }; };
    cv.addEventListener('pointerdown', (e) => {
      if (!G.run) return;
      if (isPhone() && G.sheetOpen) { G.sheetOpen = false; refresh(); }
      const p = pos(e), h = G.R.hit(p.x, p.y);
      const lift = e.pointerType === 'touch' ? -0.75 : 0;
      if (G.battle && G.casting) { // 스킬 조준: 누른 채 움직여 자리를 고르고, 떼면 쓴다
        G.ptr = { x: p.x, y: p.y, h, cast: true, lift };
        aimAt(p, 0);
        try { cv.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ }
        return;
      }
      const u = unitFromHit(h);
      const free = !G.battle && !G.placing && !u && h && h.kind === 'field';
      const trap = free ? RD.trapAt(G.run, h.x, h.y) : null;
      const barr = free && !trap ? RD.barrAt(G.run, h.x, h.y) : null;
      G.ptr = { x: p.x, y: p.y, h, unit: u, barr, trap };
      const base = { x: p.x, y: p.y, active: false, over: h, tx: 0, ty: 0, ok: false, lift };
      if (trap) G.drag = Object.assign(base, { trap });
      else if (barr) G.drag = Object.assign(base, { barr });
      else if (u && !G.placing) G.drag = Object.assign(base, { unit: u });
      if (G.drag) { try { cv.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ } }
    });
    cv.addEventListener('pointermove', (e) => {
      const p = pos(e);
      if (G.battle && G.casting) { aimAt(p, G.ptr && G.ptr.cast && Math.hypot(p.x - G.ptr.x, p.y - G.ptr.y) > 8 ? G.ptr.lift : 0); return; }
      if (!G.drag) { // 설치 모드: 마우스를 따라 놓을 자리 미리 보기
        if (G.run && G.placing && !G.battle) {
          const h = G.R.hit(p.x, p.y);
          G.ghost = h && h.kind === 'field' ? (G.placing === 'barr' ? ghostAt(h.x, h.y, null) : trapGhost(G.placing, h.x, h.y, null)) : null;
        }
        return;
      }
      const d = G.drag;
      if (!d.active && Math.hypot(p.x - G.ptr.x, p.y - G.ptr.y) > 8) {
        d.active = true; G.selMonster = null;
        G.selId = d.unit ? d.unit.id : null; G.selBarr = d.barr ? d.barr.id : null; G.selTrap = d.trap ? d.trap.id : null;
        refresh();
      }
      if (d.barr || d.trap) {
        const S = G.R.S; d.x = p.x; d.y = p.y; d.over = G.R.hit(p.x, p.y + d.lift * S);
        const on = d.active && d.over && d.over.kind === 'field';
        G.ghost = !on ? null : d.barr ? ghostAt(p.x / S, p.y / S + d.lift, d.barr) : trapGhost(d.trap.type, p.x / S, p.y / S + d.lift, d.trap);
      } else dragTarget(d, p);
    });
    cv.addEventListener('pointerleave', () => { if (!G.drag) { G.ghost = null; if (!(G.ptr && G.ptr.cast)) G.aim = null; } });
    const up = (e) => {
      if (!G.run || !G.ptr) return;
      const p = pos(e), d = G.drag, ptr = G.ptr;
      G.drag = null; G.ptr = null;
      if (ptr.cast) { // 조준한 자리에 스킬을 쓴다
        if (G.battle && G.casting && G.aim && p.y / G.R.S < RD.ROWS + 0.6) castAt(G.aim.x, G.aim.y); else { G.aim = null; }
        return;
      }
      if (d && (d.barr || d.trap)) {
        const g = G.ghost; G.ghost = null;
        if (d.active) {
          const r = g ? (d.barr ? RD.moveBarricade(G.run, d.barr, g.x, g.y) : RD.moveTrap(G.run, d.trap, g.x, g.y)) : null;
          if (r && result(r)) { snd('place'); if (r.warn) toast(r.warn, 4600); }
          refresh();
        } else tap(G.R.hit(p.x, p.y), null);
      } else if (d && d.active) {
        dragTarget(d, p);
        if (d.over && d.over.kind === 'field') { if (G.battle) order(d.unit, d.tx, d.ty); else if (result(RD.moveUnit(G.run, d.unit, d.tx, d.ty))) { snd('place'); rushNote(d.unit); } }
        else if (!G.battle && d.over && d.over.kind === 'bench' && d.over.i < RD.BENCH) result(RD.benchUnit(G.run, d.unit, d.over.i));
        refresh();
      } else tap(G.R.hit(p.x, p.y), ptr.unit);
    };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', () => { G.drag = null; G.ptr = null; });
  }

  /* 준비 단계에 유닛을 돌격 구역 안에 놓았으면 웨이브마다 한 번 알려 준다 */
  function rushNote(u) {
    const run = G.run;
    if (G.battle || !u || u.x == null) return;
    if (G.fireWarned !== run.wave && RD.fireAt(run.next, u.x, u.y)) { // 지옥 난이도: 불타는 자리에 세웠다
      G.fireWarned = run.wave;
      toast(`<b>업화의 땅 위입니다.</b> ${RD.TUNE.hell.firePeriod}초마다 불기둥이 솟아 이 안의 유닛을 태웁니다(방어 무시). 버틸 수 있는 유닛만 두거나 자리를 비키세요.`, 4600);
      return;
    }
    if (G.rushWarned === run.wave || !RD.rushAt(run.next, u.x, u.y)) return;
    G.rushWarned = run.wave;
    toast(`<b>돌격 구역 안입니다.</b> 여기서는 적을 붙잡을 수 없고, 적이 받는 피해도 ${Math.round(RD.TUNE.rush.cut * 100)}% 줄어듭니다. 붉은 땅을 벗어난 길목이 더 좋습니다.`, 4600);
  }

  /* 전투 중 이동 명령 */
  function order(u, x, y) {
    const b = G.battle;
    const bu = b && b.units.find((v) => v.id === u.id);
    if (!bu) return false;
    const ok = result(RD.orderMove(b, bu, x, y));
    if (ok) snd('click');
    return ok;
  }

  /* 누르기: 고르거나 선택을 풀기만 한다. 유닛을 옮기는 것은 끌어서만 된다
   * (다른 유닛을 고르려다, 또는 선택을 풀려고 빈 땅을 누르다가 유닛이 움직이지 않게). */
  function tap(h, hitUnit) {
    const run = G.run;
    if (!h) { G.selId = null; G.selMonster = null; refresh(); return; }
    const sel = run.units.find((x) => x.id === G.selId);
    if (G.battle) {
      let best = null, bd = 0.5;
      if (h.kind === 'field') {
        for (const m of G.battle.monsters) {
          if (!m.alive) continue;
          const dd = Math.hypot(m.x - h.x, m.y - 0.15 - h.y);
          if (dd < bd) { bd = dd; best = m; }
        }
      }
      if (hitUnit) { pickUnit(h, hitUnit); G.selMonster = null; }
      else if (best) { G.selMonster = best; G.selId = null; }
      else { G.selId = null; G.selMonster = null; }
      refresh(); return;
    }
    if (G.placing && h.kind === 'field') { // 바리케이드·함정 설치
      const type = G.placing;
      const r = type === 'barr' ? RD.placeBarricade(run, h.x, h.y) : RD.placeTrap(run, type, RD.clamp(h.x, 0.3, RD.COLS - 0.3), RD.clamp(h.y, RD.FIELD_TOP, RD.ROWS - 0.3));
      if (result(r)) { snd('place'); if (r.warn) toast(r.warn, 4600); }
      if ((type === 'barr' ? run.barrStock : run.trapStock[type]) <= 0) G.placing = null;
      G.ghost = null;
      refresh(); return;
    }
    const u = hitUnit;
    const trap = !u && h.kind === 'field' ? RD.trapAt(run, h.x, h.y) : null;
    const barr = !u && !trap && h.kind === 'field' ? RD.barrAt(run, h.x, h.y) : null;
    if (trap || barr) {
      G.selTrap = trap && G.selTrap !== trap.id ? trap.id : null;
      G.selBarr = barr && G.selBarr !== barr.id ? barr.id : null;
      G.selId = null; G.selMonster = null;
      if ((G.selTrap || G.selBarr) && !isPhone()) G.tab = 'unit';
      refresh(); return;
    }
    G.selBarr = null; G.selTrap = null;
    if (u) pickUnit(h, u); else G.selId = null;
    if (!u && !sel && h.kind === 'field') { // 지형 설명
      const t = RD.nav.terrainAt(run.map, h.x, h.y);
      const key = t.spot || (t.high ? 'high' : t.swamp ? 'swamp' : t.blocked ? 'rock' : null);
      if (key) toast(`<b>${key === 'rock' ? '통행 불가 지형' : RD.TILES[key].name}</b> — ${key === 'rock' ? '적도 아군도 지나갈 수 없습니다. 적은 이런 지형을 돌아서 옵니다.' : RD.TILES[key].desc}`);
      else if (RD.fireAt(run.next, h.x, h.y)) toast(`<b>업화의 땅</b> — ${RD.TUNE.hell.firePeriod}초마다 불기둥이 ${RD.TUNE.hell.fireBurn}초 동안 솟아, 이 안의 유닛을 태웁니다(방어 무시). 적은 타지 않습니다. 기름과 폭약통에는 불이 붙습니다.`, 4200);
      else if (RD.rushAt(run.next, h.x, h.y)) toast(`<b>돌격 구역</b> — 이 안의 적은 이동 속도 +${Math.round((RD.TUNE.rush.spd - 1) * 100)}%, 받는 피해 −${Math.round(RD.TUNE.rush.cut * 100)}%이고 붙잡을 수 없습니다.`, 3600);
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
          if (b.snd.length) { for (const name of b.snd) snd(name); b.snd.length = 0; } // 전투가 쌓아 둔 소리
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
      selBarr: G.selBarr, selTrap: G.selTrap, ghost: b ? null : G.ghost,
      aim: b && G.casting && G.aim ? { x: G.aim.x, y: G.aim.y, r: RD.SKILLS[G.casting].radius } : null });
  }

  function init() {
    build();
    G.R = new RD.Renderer($('#board'));
    bindCanvas($('#board'));
    if (root.ResizeObserver) new ResizeObserver(fitBoard).observe($('#board-wrap'));
    root.addEventListener('resize', fitBoard);
    document.addEventListener('pointerdown', () => { if (RD.sfx) RD.sfx.unlock(); }, true); // 첫 조작 때 소리 재생을 허용받는다
    refreshSetup();
    requestAnimationFrame(frame);
  }
  RD.init = init;
  RD.refresh = refresh;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(window);

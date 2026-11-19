/* 별빛 방어선 — 화면과 조작: 메뉴, 상태 줄, 도크, 모달, 입력, 저장 */
(function (TD) {
  'use strict';

  const audio = TD.audio;
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, html) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }

  /* ---------------- 아이콘 ---------------- */
  const ICONS = {
    heart: ['solid', '<path d="M12 20.5C5.5 16 2 12.5 2 8.5 2 5.5 4.3 3.5 7 3.5c2 0 3.7 1.1 5 3 1.3-1.9 3-3 5-3 2.7 0 5 2 5 5 0 4-3.5 7.5-10 12z"/>'],
    coin: ['', '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4"/>'],
    pause: ['', '<path d="M8.5 5v14M15.5 5v14"/>'],
    play: ['solid', '<path d="M7 4.5v15l12-7.5z"/>'],
    fast: ['solid', '<path d="M3.5 5.5v13l8.5-6.5zM12.5 5.5v13l8.5-6.5z"/>'],
    bolt: ['solid', '<path d="M13.5 2L4 13.5h6.5L9.5 22 20 10h-6.5z"/>'],
    snow: ['', '<path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M9.5 4L12 6.5 14.5 4M9.5 20l2.5-2.5 2.5 2.5"/>'],
    meteor: ['', '<circle cx="8.5" cy="15.5" r="5"/><path d="M12.5 11.5L21 3M15.5 14L21 8.5M10 8.5L15.5 3"/>'],
    drop: ['', '<path d="M12 3c3 4 6 7.2 6 11a6 6 0 0 1-12 0c0-3.8 3-7 6-11z"/>'],
    star: ['solid', '<path d="M12 2.5l2.9 6.2 6.6.8-4.9 4.6 1.3 6.6L12 17.4l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z"/>'],
    arrow: ['', '<path d="M5 19L19 5M19 5h-7M19 5v7"/>'],
    bomb: ['', '<circle cx="10.5" cy="14" r="6.5"/><path d="M15 9.5L17.5 7M17.5 7L19 4M17.5 7l3-1"/>'],
    scope: ['', '<circle cx="12" cy="12" r="7"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>'],
    hammer: ['', '<path d="M13.5 4.5l6 6-2.5 2.5-6-6zM11.5 9.5L4 17l3 3 7.5-7.5"/>'],
    skull: ['', '<path d="M6 11a6 6 0 1 1 12 0c0 2-1 3.5-2 4.5V19H8v-3.5c-1-1-2-2.5-2-4.5zM9.5 11.5v.5M14.5 11.5v.5M10.5 19v-2M13.5 19v-2"/>'],
    shield: ['', '<path d="M12 3l8 3v5.5c0 5-3.5 8.5-8 9.500-4.500-1-8-4.500-8-9.500V6z"/>'],
    recycle: ['', '<path d="M4 12a8 8 0 0 1 13.5-5.8L20 8.5M20 4v4.5h-4.5M20 12a8 8 0 0 1-13.5 5.8L4 15.5M4 20v-4.5h4.5"/>'],
    sound: ['', '<path d="M4 9.5v5h3.5l4.500 4v-13l-4.500 4zM15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11"/>'],
    music: ['', '<path d="M9 18V5.500l10-2V16"/><circle cx="6.500" cy="18" r="2.500"/><circle cx="16.500" cy="16" r="2.500"/>'],
    book: ['', '<path d="M4 5.5c2.5-1.500 5.500-1.500 8 0 2.500-1.500 5.500-1.500 8 0v13c-2.500-1.500-5.500-1.500-8 0-2.500-1.500-5.500-1.500-8 0zM12 5.500v13"/>'],
    close: ['', '<path d="M6 6l12 12M18 6L6 18"/>'],
    target: ['', '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>'],
    trap: ['', '<path d="M3 19h18M5 19l2.5-8 2.5 8M9.5 19L12 7l2.5 12M14 19l2.5-8 2.5 8"/>'],
    dice: ['', '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8.500 8.500v.01M15.500 8.500v.01M12 12v.01M8.500 15.500v.01M15.500 15.500v.01"/>'],
    wind: ['', '<path d="M3 8h10a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h7a2.5 2.5 0 1 1-2.5 2.5"/>'],
    sun: ['', '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>'],
  };
  function icon(name, extra) {
    const ic = ICONS[name] || ICONS.star;
    return '<svg class="ic ' + ic[0] + (extra ? ' ' + extra : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + ic[1] + '</svg>';
  }

  const iconCache = {};
  function towerIcon(type, level, spec) {
    const key = 't:' + type + ':' + level + ':' + (spec || '');
    if (iconCache[key]) return iconCache[key];
    const cv = document.createElement('canvas');
    cv.width = cv.height = 96;
    TD.drawTower(cv.getContext('2d'), { type: type, level: level, spec: spec, noPips: true }, 48, 48, 104, 0.8);
    return (iconCache[key] = cv.toDataURL());
  }
  function enemyIcon(type) {
    const key = 'e:' + type;
    if (iconCache[key]) return iconCache[key];
    const def = TD.ENEMIES[type];
    const cv = document.createElement('canvas');
    cv.width = cv.height = 72;
    const R = 13 + def.radius * 26;
    const animT = (Math.PI * 1.12) / (4.5 + def.speed * 3);
    TD.drawEnemy(cv.getContext('2d'), { type: type, animT: animT, dirX: 0.5 }, 36, def.flying ? 50 : 40, R);
    return (iconCache[key] = cv.toDataURL());
  }

  /* ---------------- 저장 ---------------- */
  const KEY = 'starlight-defense-v1';
  const save = { records: {}, settings: { sfx: true, music: true, auto: false, speed: 1, diff: 'normal' }, seen: {}, tips: {}, run: null };
  function loadSave() {
    try {
      const raw = window.localStorage.getItem(KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (!d || typeof d !== 'object') return;
      if (d.records && typeof d.records === 'object') save.records = d.records;
      if (d.settings && typeof d.settings === 'object') Object.assign(save.settings, d.settings);
      if (d.seen && typeof d.seen === 'object') save.seen = d.seen;
      if (d.tips && typeof d.tips === 'object') save.tips = d.tips;
      if (d.run && d.run.v === 2) save.run = d.run;
    } catch (e) { /* 저장소를 못 쓰는 환경에서도 게임은 진행 */ }
    if (!TD.DIFFS[save.settings.diff]) save.settings.diff = 'normal';
    if ([1, 2, 3].indexOf(save.settings.speed) < 0) save.settings.speed = 1;
  }
  function persist() {
    try { window.localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* 무시 */ }
  }

  /* ---------------- 상태 ---------------- */
  const S = {
    screen: 'menu', game: null, modal: null, helpFrom: null, paused: false,
    buildType: null, hover: null, pending: null, selected: null, aiming: false, pointer: null,
    autoTimer: 0, endTimer: 0, endKind: '', sellArmed: 0, hud: {}, tip: '', tipT: 0,
  };
  let renderer = null;
  let needResize = true;
  let last = 0;
  let toastTimer = 0;

  function mapById(id) { return TD.MAPS.filter(function (m) { return m.id === id; })[0]; }
  function fmt(n) { return Math.round(n).toLocaleString('ko-KR'); }
  // 받침 유무에 따라 조사를 고른다
  function josa(word, withFinal, without) {
    const code = word.charCodeAt(word.length - 1) - 0xac00;
    return code >= 0 && code <= 11171 && code % 28 !== 0 ? withFinal : without;
  }
  function pct(v) { return Math.round(v * 100) + '%'; }
  function num(v) { return v >= 100 ? String(Math.round(v)) : String(Math.round(v * 10) / 10); }

  /* ---------------- 메뉴 ---------------- */
  function buildDiffSeg() {
    const seg = $('diff-seg');
    seg.innerHTML = '';
    Object.keys(TD.DIFFS).forEach(function (id) {
      const b = el('button', '', TD.DIFFS[id].name);
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(id === save.settings.diff));
      b.addEventListener('click', function () {
        save.settings.diff = id;
        persist();
        audio.unlock();
        audio.play('click');
        buildDiffSeg();
        buildMapList();
      });
      seg.appendChild(b);
    });
  }

  function buildMapList() {
    const list = $('map-list');
    list.innerHTML = '';
    const tagCls = { '입문': 'tag-0', '보통': 'tag-1', '고수': 'tag-2' };
    TD.MAPS.forEach(function (m) {
      const rec = (save.records[m.id] || {})[save.settings.diff];
      let recHtml = '아직 기록이 없습니다';
      if (rec && rec.best > 0) {
        recHtml = (rec.stars ? '<span class="stars-s">' + '★'.repeat(rec.stars) + '☆'.repeat(3 - rec.stars) + '</span>' : '') +
          '최고 ' + rec.best + '웨이브';
      }
      const card = el('button', 'map-card',
        '<canvas class="map-prev"></canvas><span class="map-info"><span class="map-name">' + m.name +
        '<span class="tag ' + (tagCls[m.tag] || '') + '">' + m.tag + '</span></span><span class="map-note">' + m.note +
        '</span><span class="map-rec">' + recHtml + '</span></span>');
      card.type = 'button';
      card.addEventListener('click', function () { startGame(m.id, false); });
      list.appendChild(card);
      TD.drawMapPreview(card.querySelector('canvas'), m);
    });
  }

  function refreshContinue() {
    const b = $('btn-continue'), r = save.run;
    const m = r ? mapById(r.mapId) : null;
    if (!r || !m || !TD.DIFFS[r.diff]) { b.hidden = true; return; }
    b.hidden = false;
    b.innerHTML = '<span>이어하기<br><small>' + m.name + ' · ' + TD.DIFFS[r.diff].name + ' · ' +
      (r.wave > 0 ? r.wave + '웨이브까지 완료' : '시작 전') + '</small></span>' + icon('play');
  }

  function syncToggles() {
    const s = save.settings;
    ['btn-sfx', 'btn-sfx2'].forEach(function (id) { $(id).setAttribute('aria-pressed', String(s.sfx)); });
    ['btn-music', 'btn-music2'].forEach(function (id) { $(id).setAttribute('aria-pressed', String(s.music)); });
    $('btn-auto').setAttribute('aria-pressed', String(s.auto));
    $('btn-speed').textContent = s.speed + '×';
    audio.setSfx(s.sfx);
    audio.setMusic(s.music);
  }

  const hero = { t: 0, types: ['slime', 'runner', 'rock', 'slime', 'splitter', 'bat', 'healer', 'slime', 'boss'] };
  function drawHero(dt) {
    const cv = $('hero');
    const w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
    }
    const c = cv.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    hero.t += dt;
    const gy = h - 34;
    c.lineCap = 'round';
    c.strokeStyle = '#6f5f48'; c.lineWidth = 40;
    c.beginPath(); c.moveTo(-30, gy); c.lineTo(w - 26, gy); c.stroke();
    c.strokeStyle = '#b8a585'; c.lineWidth = 30;
    c.beginPath(); c.moveTo(-30, gy); c.lineTo(w - 26, gy); c.stroke();
    const n = hero.types.length;
    const L = Math.max(w + 80, n * 92);
    for (let i = 0; i < n; i++) {
      const type = hero.types[i], def = TD.ENEMIES[type];
      const x = ((hero.t * 24 + (i * L) / n) % L) - 40;
      if (x > w - 70) continue;
      c.globalAlpha = Math.max(0, Math.min(1, (w - 92 - x) / 30));
      TD.drawEnemy(c, { type: type, animT: hero.t + i * 0.37, dirX: 0.8 }, x, gy - 6, 12 + def.radius * 30);
    }
    c.globalAlpha = 1;
    TD.drawCrystal(c, w - 44, gy - 12, 70, hero.t, 0);
  }

  function show(screen) {
    S.screen = screen;
    $('menu').hidden = screen !== 'menu';
    $('game').hidden = screen !== 'game';
    if (screen === 'menu') { buildMapList(); refreshContinue(); }
  }

  /* ---------------- 게임 시작과 종료 ---------------- */
  function startGame(mapId, resume) {
    audio.unlock();
    let g = null;
    if (resume && save.run) {
      try { g = TD.Game.fromJSON(save.run); } catch (e) { g = null; }
    }
    if (!g) g = new TD.Game({ mapId: mapId, diff: save.settings.diff });
    S.game = g;
    S.paused = false; S.buildType = null; S.selected = null; S.aiming = false;
    S.pending = null; S.hover = null; S.autoTimer = 0; S.endTimer = 0; S.hud = {};
    closeModal();
    show('game');
    renderer.setGame(g);
    needResize = true;
    buildTowerBar();
    renderPanel();
    refreshNextWave();
    audio.play('click');
  }

  function persistRun() {
    const g = S.game;
    if (!g || g.phase !== 'build') return;
    save.run = g.toJSON();
    persist();
  }

  function record(stars) {
    const g = S.game;
    const m = save.records[g.mapId] || (save.records[g.mapId] = {});
    const r = m[g.diffId] || (m[g.diffId] = { best: 0, stars: 0 });
    const done = g.phase === 'over' ? g.wave - 1 : g.wave;
    if (done > r.best) r.best = done;
    if (stars && stars > (r.stars || 0)) r.stars = stars;
    persist();
  }

  function quitToMenu() {
    closeModal();
    S.game = null;
    show('menu');
  }

  /* ---------------- 도크: 탑 버튼 ---------------- */
  const SHORT = { arrow: '화살', cannon: '대포', frost: '서리', tesla: '번개', poison: '독', gust: '돌풍', trap: '가시덫', beacon: '등불', mine: '광산' };
  const DAMAGE_TOWERS = ['arrow', 'cannon', 'frost', 'tesla', 'poison', 'trap'];

  function buildTowerBar() {
    const bar = $('tower-bar');
    bar.innerHTML = '';
    TD.TOWER_ORDER.forEach(function (type, i) {
      const def = TD.TOWERS[type];
      const b = el('button', 'tower-btn',
        '<kbd>' + (i + 1) + '</kbd><img alt="" src="' + towerIcon(type, 0, null) + '"><span class="t-txt"><span class="t-name">' + SHORT[type] +
        '</span><span class="t-cost"></span></span>');
      b.type = 'button';
      b.dataset.type = type;
      b.setAttribute('aria-label', def.name);
      b.addEventListener('click', function () { selectBuild(type); });
      bar.appendChild(b);
    });
    const h = el('button', 'tower-btn help-btn', icon('book') + '<span class="t-txt"><span class="t-name">도감</span></span>');
    h.type = 'button';
    h.addEventListener('click', openHelp);
    bar.appendChild(h);
    refreshAfford();
  }

  function refreshAfford() {
    const g = S.game;
    if (!g) return;
    const btns = $('tower-bar').children;
    for (let i = 0; i < btns.length; i++) {
      const b = btns[i];
      if (!b.dataset.type) continue;
      const cost = g.buildCost(b.dataset.type);
      b.querySelector('.t-cost').textContent = cost;
      b.classList.toggle('poor', g.gold < cost);
      b.classList.toggle('on', S.buildType === b.dataset.type);
      b.setAttribute('aria-pressed', String(S.buildType === b.dataset.type));
    }
    const priced = $('tower-panel').querySelectorAll('[data-cost]');
    for (let i = 0; i < priced.length; i++) priced[i].classList.toggle('poor', g.gold < +priced[i].dataset.cost);
  }

  function selectBuild(type) {
    if (!S.game || S.modal) return;
    audio.play('click');
    S.aiming = false;
    S.pending = null;
    if (S.selected) { S.selected = null; renderPanel(); }
    S.buildType = S.buildType === type ? null : type;
    refreshAfford();
  }

  function cancelAll() {
    const had = S.buildType || S.selected || S.aiming;
    S.buildType = null; S.pending = null; S.aiming = false; S.hover = null;
    if (S.selected) { S.selected = null; renderPanel(); }
    refreshAfford();
    return !!had;
  }

  /* ---------------- 도크: 선택한 탑 ---------------- */
  const AIM_KINDS = ['bolt', 'beam', 'shell', 'mortar', 'frost', 'chain', 'glob'];

  function statLine(e) {
    const p = [];
    switch (e.kind) {
      case 'buff': {
        const a = e.aura;
        p.push('피해 +' + pct(a.dmg));
        if (a.spd) p.push('공격 속도 +' + pct(a.spd));
        if (a.range) p.push('사거리 +' + pct(a.range));
        if (a.gold) p.push('골드 +' + pct(a.gold));
        p.push('범위 ' + num(e.range));
        return p.join(' · ');
      }
      case 'mine':
        p.push('웨이브마다 +' + e.income + ' 골드');
        if (e.bounty) p.push('근처 처치 골드 +' + pct(e.bounty));
        return p.join(' · ');
      case 'aura':
        return '초당 피해 ' + num(e.dps) + ' · 둔화 ' + pct(e.slow.pct) + ' · 사거리 ' + num(e.range);
      case 'trap':
        p.push('초당 피해 ' + num(e.dps));
        if (e.burn) p.push('화상 ' + num(e.burn.dps) + '/초');
        if (e.slow) p.push('둔화 ' + pct(e.slow.pct));
        if (e.vuln) p.push('받는 피해 +' + pct(e.vuln.pct));
        return p.join(' · ');
      case 'gust':
        p.push('밀어내기 ' + num(e.push) + '칸');
        if (e.dmg) p.push('피해 ' + num(e.dmg));
        p.push(num(e.cd) + '초마다');
        p.push('사거리 ' + num(e.range));
        return p.join(' · ');
      case 'vortex':
        return '끌어모으고 ' + num(e.root) + '초 묶기 · ' + num(e.cd) + '초마다 · 사거리 ' + num(e.range);
    }
    if (e.poison) p.push('독 ' + num(e.poison.dps) + '/초 ×' + e.poison.max);
    else p.push('피해 ' + num(e.dmg));
    p.push('초당 ' + num(1 / e.cd) + '회');
    p.push('사거리 ' + num(e.range));
    if (e.focus) p.push('집중 최대 +' + pct(e.focus.max));
    if (e.slow) p.push('둔화 ' + pct(e.slow.pct));
    if (e.chain) p.push('연쇄 ' + e.chain.count);
    if (e.splash && e.kind !== 'frost') p.push('폭발 ' + num(e.splash));
    return p.join(' · ');
  }

  function upgradeDelta(g, t) {
    const a = t.eff;
    const b = g.computeEff({ type: t.type, def: t.def, level: t.level + 1, spec: -1, buff: t.buff, plus: t.plus });
    const p = [];
    if (a.kind === 'buff') p.push('피해 버프 ' + pct(a.aura.dmg) + '→' + pct(b.aura.dmg));
    else if (a.kind === 'mine') p.push('수입 ' + a.income + '→' + b.income + ' 골드');
    else if (a.kind === 'trap') p.push('초당 피해 ' + num(a.dps) + '→' + num(b.dps));
    else if (a.kind === 'gust') { p.push('밀어내기 ' + num(a.push) + '→' + num(b.push) + '칸'); p.push('간격 ' + num(a.cd) + '→' + num(b.cd) + '초'); }
    else if (a.poison) p.push('독 ' + num(a.poison.dps) + '→' + num(b.poison.dps));
    else p.push('피해 ' + num(a.dmg) + '→' + num(b.dmg));
    if (a.slow && b.slow && b.slow.pct !== a.slow.pct) p.push('둔화 ' + pct(a.slow.pct) + '→' + pct(b.slow.pct));
    if (a.chain && b.chain && b.chain.count !== a.chain.count) p.push('연쇄 ' + a.chain.count + '→' + b.chain.count);
    if (b.range !== a.range) p.push('사거리 ' + num(a.range) + '→' + num(b.range));
    return p.slice(0, 3).join(' · ');
  }

  function renderPanel() {
    const g = S.game, t = S.selected, panel = $('tower-panel');
    if (!g || !t || g.towers.indexOf(t) < 0) {
      S.selected = null;
      panel.hidden = true;
      panel.innerHTML = '';
      $('tower-bar').hidden = false;
      return;
    }
    $('tower-bar').hidden = true;
    panel.hidden = false;
    S.sellArmed = 0;
    const spec = t.spec >= 0 ? t.def.specs[t.spec] : null;
    const canAim = AIM_KINDS.indexOf(t.eff.kind) >= 0;
    const modeName = TD.MODES.filter(function (m) { return m.id === t.mode; })[0].name;
    const typed = DAMAGE_TOWERS.indexOf(t.type) >= 0;

    let actions, two = false;
    if (spec) {
      let tail = '지금까지 피해 ' + fmt(t.dmgDealt) + ' · 처치 ' + t.kills;
      if (t.type === 'mine') tail = '지금까지 번 골드 ' + fmt(t.earned);
      else if (t.type === 'beacon' || t.eff.kind === 'vortex') tail = t.def.trait.name + ' — ' + t.def.trait.desc;
      actions = '<div class="tp-max"><span>' + spec.blurb + '</span><small>' + tail + '</small></div>';
    } else if (g.canSpec(t)) {
      two = true;
      actions = t.def.specs.map(function (sp, i) {
        const cost = g.specCost(t, i);
        return '<button type="button" class="tp-spec" data-spec="' + i + '" data-cost="' + cost + '" style="--c:' + sp.color + '">' +
          '<img alt="" src="' + towerIcon(t.type, 2, sp.id) + '"><b>' + sp.name + '</b><em class="price">' + cost + '</em><small>' + sp.blurb +
          '</small></button>';
      }).join('');
    } else {
      const cost = g.upgradeCost(t);
      actions = '<button type="button" class="tp-up" data-up="1" data-cost="' + cost + '"><span class="tp-txt"><b>' + (t.level + 2) +
        '단계로 승급</b><small>' + upgradeDelta(g, t) + '</small></span><em class="price">' + cost + '</em></button>';
    }

    // 확률 강화 버튼
    const pi = g.plusInfo(t);
    let plusBtn;
    if (!pi) {
      plusBtn = '<button type="button" class="tp-plus maxed" disabled><b>+' + t.plus + ' 최고</b><span>더 올릴 수 없음</span></button>';
    } else {
      const pctText = Math.round(pi.chance * 100) + '%';
      plusBtn = '<button type="button" class="tp-plus' + (pi.drop ? ' risky' : '') + '" data-plus="1" data-cost="' + pi.cost +
        '" aria-label="확률 강화, 성공 확률 ' + pctText + (pi.drop ? ', 실패하면 한 단계 하락' : '') + ', ' + pi.cost + ' 골드"><b>강화 +' + (t.plus + 1) +
        '</b><span>' + pctText + (pi.drop ? '▼' : '') + ' · <em class="price">' + pi.cost + '</em></span></button>';
    }

    panel.innerHTML =
      '<div class="tp-head"><img alt="" src="' + towerIcon(t.type, t.level, spec ? spec.id : null) + '">' +
      '<div class="tp-title"><b>' + (spec ? spec.name : t.def.name) + '</b>' + (t.plus ? '<span class="tp-plusn">+' + t.plus + '</span>' : '') +
      '<span class="tp-lv">' + (spec ? '각성' : (t.level + 1) + '단계') + '</span>' +
      (typed ? '<span class="dtag dtag-' + t.eff.dtype + '">' + TD.DTYPES[t.eff.dtype] + '</span>' : '') +
      '<div class="tp-stats">' + statLine(t.eff) + (t.buff.dmg > 0 ? ' · 등불 받는 중' : '') + '</div></div>' +
      (canAim ? '<button type="button" class="tp-btn" data-mode="1" aria-label="겨냥 대상 바꾸기">' + icon('target') + modeName + '</button>' : '') +
      '<button type="button" class="tp-btn close" data-close="1" aria-label="닫기">' + icon('close') + '</button></div>' +
      '<div class="tp-body"><div class="tp-actions' + (two ? ' two' : '') + '">' + actions + '</div><div class="tp-side">' + plusBtn +
      '<button type="button" class="tp-btn sell" data-sell="1">판매 +' + g.sellValue(t) + '</button></div></div>';
    refreshAfford();
  }

  function needGold(cost) {
    const g = S.game;
    if (g.gold >= cost) return false;
    toast('골드가 ' + (cost - g.gold) + ' 모자랍니다', 'boss');
    audio.play('deny');
    return true;
  }

  function onPanelClick(ev) {
    const g = S.game, t = S.selected;
    const b = ev.target.closest('button');
    if (!b || !g || !t) return;
    if (b.dataset.close) { audio.play('click'); S.selected = null; renderPanel(); return; }
    if (b.dataset.mode) {
      const ids = TD.MODES.map(function (m) { return m.id; });
      t.mode = ids[(ids.indexOf(t.mode) + 1) % ids.length];
      audio.play('click');
      renderPanel();
      return;
    }
    if (b.dataset.sell) {
      const now = Date.now();
      if (now - S.sellArmed > 2500) {
        S.sellArmed = now;
        b.textContent = '정말 판매?';
        audio.play('click');
        return;
      }
      g.sell(t);
      S.selected = null;
      renderPanel();
      return;
    }
    if (b.dataset.plus) {
      const info = g.plusInfo(t);
      if (!info || needGold(info.cost)) return;
      const res = g.enhance(t);
      if (res === 'great') toast('대성공! 두 단계 올라 +' + t.plus, 'good');
      else if (res === 'success') toast('강화 성공! +' + t.plus + ' · 위력 +' + pct(TD.PLUS.bonus[t.plus]), 'good');
      else if (res === 'drop') toast('강화 실패 · +' + t.plus + '(으)로 하락', 'boss');
      else if (res === 'fail') toast('강화 실패 · 다음 성공률 +' + Math.round(TD.PLUS.pity * 100) + '%p');
      renderPanel();
      return;
    }
    if (b.dataset.up) {
      if (needGold(g.upgradeCost(t))) return;
      g.upgrade(t);
      renderPanel();
      return;
    }
    if (b.dataset.spec != null) {
      const i = +b.dataset.spec;
      if (needGold(g.specCost(t, i))) return;
      g.specialize(t, i);
      renderPanel();
    }
  }

  /* ---------------- 전장 입력 ---------------- */
  function onTap(p, pointerType) {
    const g = S.game;
    if (!g || S.modal || g.phase === 'over') return;
    const l = renderer.toLogical(p.x, p.y);
    const c = Math.floor(l.x), r = Math.floor(l.y);
    if (S.aiming) {
      if (g.castMeteor(l.x, l.y)) S.aiming = false;
      return;
    }
    const existing = g.towerAt(c, r);
    if (existing && existing.broken) { tryRepair(existing); return; }
    if (S.buildType) {
      if (existing) { S.buildType = null; S.pending = null; selectTower(existing); return; }
      if (!g.canBuild(c, r, S.buildType)) {
        S.pending = null;
        const kind = g.cell(c, r);
        if (kind === 3) return;
        audio.play('deny');
        if (TD.TOWERS[S.buildType].onPath && kind !== 1) toast('가시덫은 길 위에만 깔 수 있습니다');
        else if (!TD.TOWERS[S.buildType].onPath && kind === 1) toast('길 위에는 가시덫만 놓을 수 있습니다');
        return;
      }
      const touch = pointerType !== 'mouse';
      if (touch && !(S.pending && S.pending.c === c && S.pending.r === r)) {
        S.pending = { c: c, r: r };
        audio.play('click');
        return;
      }
      if (needGold(g.buildCost(S.buildType))) return;
      g.build(S.buildType, c, r);
      S.pending = null;
      if (g.gold < g.buildCost(S.buildType)) S.buildType = null;
      refreshAfford();
      return;
    }
    if (existing) selectTower(existing === S.selected ? null : existing);
    else if (S.selected) selectTower(null);
  }

  function tryRepair(t) {
    const g = S.game;
    if (needGold(g.repairCost(t))) return false;
    return g.repair(t);
  }

  // 고장 난 탑을 싼 것부터, 골드가 되는 만큼 고친다
  function repairAll() {
    const g = S.game;
    if (!g || S.modal) return;
    const list = g.towers.filter(function (t) { return t.broken; }).sort(function (a, b) { return g.repairCost(a) - g.repairCost(b); });
    if (!list.length) return;
    let done = 0;
    for (let i = 0; i < list.length; i++) {
      if (g.gold < g.repairCost(list[i])) break;
      if (g.repair(list[i])) done++;
    }
    if (!done) needGold(g.repairCost(list[0]));
  }

  function selectTower(t) {
    S.selected = t;
    S.buildType = null; S.pending = null; S.aiming = false;
    if (t) audio.play('click');
    renderPanel();
    refreshAfford();
  }

  function bindCanvas() {
    const cv = $('cv');
    let down = null;
    function local(e) {
      const b = cv.getBoundingClientRect();
      return { x: e.clientX - b.left, y: e.clientY - b.top };
    }
    cv.addEventListener('pointermove', function (e) {
      const p = local(e);
      S.pointer = p;
      if (S.buildType && e.pointerType === 'mouse') {
        const l = renderer.toLogical(p.x, p.y);
        S.hover = { c: Math.floor(l.x), r: Math.floor(l.y) };
      }
    });
    cv.addEventListener('pointerleave', function (e) {
      S.hover = null;
      if (e.pointerType === 'mouse') S.pointer = null;
    });
    cv.addEventListener('pointerdown', function (e) {
      if (e.button > 0) return;
      audio.unlock();
      const p = local(e);
      S.pointer = p;
      down = { x: p.x, y: p.y, id: e.pointerId };
    });
    cv.addEventListener('pointerup', function (e) {
      if (!down || down.id !== e.pointerId) return;
      const p = local(e);
      const moved = Math.hypot(p.x - down.x, p.y - down.y);
      down = null;
      if (moved < 16) onTap(p, e.pointerType || 'mouse');
    });
    cv.addEventListener('pointercancel', function () { down = null; });
    cv.addEventListener('contextmenu', function (e) { e.preventDefault(); cancelAll(); });
  }

  /* ---------------- 웨이브, 기술, 속도 ---------------- */
  function startWave() {
    const g = S.game;
    if (!g || S.modal || g.phase !== 'build' || g.relicOffer) return;
    S.autoTimer = 0;
    g.startWave();
  }

  function toggleAim() {
    const g = S.game;
    if (!g || S.modal) return;
    if (g.phase !== 'wave') { toast('웨이브 중에만 쓸 수 있습니다'); audio.play('deny'); return; }
    if (g.skills.meteor.cd > 0) { audio.play('deny'); return; }
    S.aiming = !S.aiming;
    S.buildType = null; S.pending = null;
    if (S.selected) { S.selected = null; renderPanel(); }
    refreshAfford();
    audio.play('click');
  }

  function castFreeze() {
    const g = S.game;
    if (!g || S.modal) return;
    if (g.phase !== 'wave') { toast('웨이브 중에만 쓸 수 있습니다'); audio.play('deny'); return; }
    if (!g.castFreeze()) audio.play('deny');
  }

  function cycleSpeed() {
    save.settings.speed = (save.settings.speed % 3) + 1;
    $('btn-speed').textContent = save.settings.speed + '×';
    persist();
    audio.play('click');
  }

  function freshTypes(def) {
    return def.order.filter(function (type) { return !save.seen[type]; });
  }

  function enemyTip(type) {
    const d = TD.ENEMIES[type];
    return d.name + (d.tag ? ' [' + d.tag + ']' : '') + ' — ' + d.trait;
  }

  function refreshNextWave() {
    const g = S.game, box = $('next-wave');
    if (!g) return;
    const n = g.wave + 1;
    if (n > TD.MAX_WAVE && !g.endless) { box.innerHTML = '<span class="nw-label">마지막 웨이브</span>'; return; }
    const def = g.waveDef(n);
    const fresh = freshTypes(def);
    let html = '<span class="nw-label">' + (g.phase === 'wave' ? '다음' : '곧') + '</span>';
    def.order.forEach(function (type) {
      const name = TD.ENEMIES[type].name;
      html += '<button type="button" class="chip' + (type === 'boss' ? ' boss-chip' : '') + (fresh.indexOf(type) >= 0 ? ' fresh' : '') +
        '" data-enemy="' + type + '" aria-label="' + name + ' ' + def.counts[type] + '마리, 눌러서 설명 보기"><img alt="" src="' +
        enemyIcon(type) + '">' + def.counts[type] + '</button>';
    });
    box.innerHTML = html;
  }

  /* ---------------- 알림 ---------------- */
  function toast(text, kind) {
    const t = $('toast');
    t.textContent = text;
    t.className = 'toast' + (kind ? ' ' + kind : '');
    t.hidden = false;
    t.style.animation = 'none';
    void t.offsetWidth;
    t.style.animation = '';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 1900);
  }

  function currentHint() {
    const g = S.game;
    if (S.aiming) return '유성을 떨어뜨릴 곳을 누르세요';
    if (S.buildType) {
      const d = TD.TOWERS[S.buildType];
      if (S.pending) return '같은 칸을 한 번 더 누르면 ' + d.name + josa(d.name, '을', '를') + ' 세웁니다';
      return d.name + (DAMAGE_TOWERS.indexOf(d.id) >= 0 ? ' [' + TD.DTYPES[d.dtype] + ']' : '') + ' · ' + d.trait.name + '\n' + d.blurb;
    }
    if (S.tipT > 0) return S.tip;
    if (S.selected) {
      const pi = g.plusInfo(S.selected);
      return S.selected.def.trait.name + ' — ' + S.selected.def.trait.desc +
        (pi && pi.drop ? '\n▼ 이 단계부터는 강화에 실패하면 한 단계 떨어집니다' : '');
    }
    if (g.phase === 'build') {
      if (g.wave === 0) return g.towers.length ? '준비되면 웨이브 시작을 누르세요' : '아래에서 탑을 고르고, 길 옆 빈칸에 세우세요';
      if (g.wave < TD.MAX_WAVE || g.endless) {
        const fresh = freshTypes(g.waveDef(g.wave + 1));
        if (fresh.length) return '새로운 적 · ' + enemyTip(fresh[0]);
      }
    }
    return '';
  }

  /* ---------------- 모달 ---------------- */
  function closeModal() {
    ['modal-relic', 'modal-pause', 'modal-end', 'modal-help'].forEach(function (id) { $(id).hidden = true; });
    S.modal = null;
  }
  function openModal(name) {
    closeModal();
    S.modal = name;
    $('modal-' + name).hidden = false;
  }

  function scoutHtml(g) {
    if (!g.threats.length) return '';
    return '<b>정찰 보고</b>이번 판은 ' + g.threats.map(function (id) {
      const d = TD.ENEMIES[id];
      return '<span class="threat"><img alt="" src="' + enemyIcon(id) + '">' + d.name + (d.tag ? '<i>' + d.tag + '</i>' : '') + '</span>';
    }).join(' ') + ' 무리가 ' + TD.THREAT_FROM + '웨이브부터 매번 섞여 나옵니다.';
  }

  function openRelic() {
    const g = S.game;
    const first = g.wave === 0 && g.relics.length === 0;
    $('relic-eyebrow').textContent = first ? '출전 준비' : (g.relicFor || g.wave) + (g.phase === 'wave' ? '웨이브 보상' : '웨이브 돌파');
    $('relic-title').textContent = first ? '이번 판의 전술을 고르세요' : '유물을 하나 고르세요';
    const scout = $('scout');
    scout.hidden = !first || !g.threats.length;
    scout.innerHTML = first ? scoutHtml(g) : '';
    const list = $('relic-list');
    list.innerHTML = '';
    g.relicOffer.forEach(function (id) {
      const r = TD.relicById(id);
      const b = el('button', 'relic', '<span class="relic-icon">' + icon(r.icon) + '</span><span><b>' + r.name + '</b><span class="d">' + r.desc + '</span></span>');
      b.type = 'button';
      b.style.setProperty('--c', r.color);
      b.addEventListener('click', function () {
        audio.unlock();
        if (!g.chooseRelic(id)) return;
        closeModal();
        S.hud = {};
        if (S.selected) renderPanel();
        refreshAfford();
      });
      list.appendChild(b);
    });
    openModal('relic');
  }

  function openPause() {
    const g = S.game;
    if (!g || S.modal) return;
    S.paused = true;
    $('pause-eyebrow').textContent = g.map.name + ' · ' + g.diff.name;
    const box = $('pause-relics');
    box.innerHTML = '';
    if (g.threats.length) box.appendChild(el('div', 'scout', scoutHtml(g)));
    if (g.relics.length) box.appendChild(el('div', 'or-title', '전술과 유물'));
    g.relics.forEach(function (id) {
      const r = TD.relicById(id);
      if (!r) return;
      const row = el('div', 'or', '<b>' + r.name + '</b><span>' + r.desc + '</span>');
      row.style.setProperty('--c', r.color);
      box.appendChild(row);
    });
    openModal('pause');
    audio.play('click');
  }
  function resume() {
    closeModal();
    S.paused = false;
    audio.play('click');
  }

  function openEnd(kind) {
    const g = S.game;
    const win = kind === 'victory';
    let stars = 0;
    if (win) stars = g.lives >= g.maxLives ? 3 : g.lives >= g.maxLives * 0.5 ? 2 : 1;
    record(stars);
    if (!win) { save.run = null; persist(); }
    $('end-eyebrow').textContent = g.map.name + ' · ' + g.diff.name + (g.endless ? ' · 무한 모드' : '');
    $('end-title').textContent = win ? '수정을 지켜냈습니다!' : g.endless ? g.wave - 1 + '웨이브까지 버텼습니다' : '수정이 깨졌습니다';
    const st = $('end-stars');
    st.hidden = !win;
    st.innerHTML = '★'.repeat(stars) + '<span class="off">' + '★'.repeat(3 - stars) + '</span>';
    $('end-text').textContent = win
      ? (stars === 3 ? '단 한 마리도 통과시키지 않았습니다. ' : '') + '스물다섯 번의 밤이 지났습니다. 어디까지 버틸 수 있는지 무한 모드에서 시험해 보세요. 무한 모드의 웨이브는 쉬지 않고 저절로 밀려옵니다.'
      : g.wave + '웨이브에서 무너졌습니다. 탑의 조합과 자리를 바꿔 다시 도전해 보세요.';
    let top = '', topV = 0;
    Object.keys(g.stats.dmg).forEach(function (k) { if (g.stats.dmg[k] > topV) { topV = g.stats.dmg[k]; top = k; } });
    $('end-stats').innerHTML =
      '<div><dt>막아낸 웨이브</dt><dd>' + (win ? g.wave : g.wave - 1) + '</dd></div>' +
      '<div><dt>처치</dt><dd>' + fmt(g.stats.kills) + '</dd></div>' +
      '<div><dt>가장 활약한 탑</dt><dd>' + (top ? TD.TOWERS[top].name : '-') + '</dd></div>';
    $('btn-endless').hidden = !win;
    $('btn-again').textContent = win ? '처음부터 다시' : '다시 도전';
    $('btn-again').className = win ? 'ghost-btn' : 'primary';
    openModal('end');
  }

  function buildHelp() {
    const body = $('help-body');
    if (body.childElementCount) return;
    let h = '<section><h3>기본</h3><ul>' +
      '<li><b>탑 세우기</b> — 아래에서 탑을 고르고 길 옆 빈칸을 누릅니다. 가시덫만은 길 위에 깝니다. 터치 화면에서는 같은 칸을 한 번 더 눌러 확정합니다.</li>' +
      '<li><b>고유 특성</b> — 탑마다 처음부터 갖는 특성이 있습니다. 세운 탑을 누르면 화면 위쪽에 설명이 나옵니다.</li>' +
      '<li><b>승급과 각성</b> — 3단계까지 승급한 뒤 두 갈래 중 하나로 각성합니다.</li>' +
      '<li><b>확률 강화</b> — 세운 탑을 누르면 오른쪽의 강화 버튼으로 +10까지 올릴 수 있습니다. 성공하면 위력이 오르고(+10이면 2.25배), 실패하면 골드만 사라집니다. +5부터는 실패하면 한 단계 떨어집니다(▼ 표시). 실패할 때마다 그 탑의 다음 성공률이 5%p 오릅니다.</li>' +
      '<li><b>탑 내구도</b> — 포격 슬라임의 침, 폭탄 슬라임의 폭발, 보스의 내려찍기에 탑이 피해를 입습니다. 내구도가 다하면 고장 나 멈추고, 누르면 골드로 바로 고칩니다(쓴 골드의 12%). 그냥 두면 웨이브가 끝날 때 저절로 복구됩니다. 5초 동안 맞지 않은 탑은 스스로 회복합니다. 가시덫은 공격받지 않고, 등불탑은 둘레 탑이 받는 피해를 줄여 줍니다.</li>' +
      '<li><b>물리와 마법</b> — 화살·대포·가시덫은 물리, 서리·번개·독·불은 마법입니다. 유령은 물리가 통하지 않고, 보석 슬라임은 마법을 85% 막습니다.</li>' +
      '<li><b>전술과 정찰 보고</b> — 판을 시작할 때 전술 셋 중 하나를 고릅니다. 그 판에 유난히 많이 나올 적 두 종류도 함께 알려 줍니다.</li>' +
      '<li><b>유물</b> — 5웨이브마다 셋 중 하나를 고릅니다.</li>' +
      '<li><b>다음 웨이브</b> — 아래 미리보기의 적 아이콘을 누르면 그 적의 약점을 알려 줍니다.</li>' +
      '<li><b>겨냥</b> — 탑마다 선두, 후미, 강한 적, 약한 적, 방해꾼 먼저(치유·포격·폭탄 슬라임) 중에서 고를 수 있습니다.</li>' +
      '<li><b>유성과 빙결</b> — 웨이브 중에만 충전됩니다. 유성은 방어와 보호막을 모두 무시합니다.</li>' +
      '<li><b>무한 모드</b> — 25웨이브를 넘기면 이어서 할 수 있습니다. 웨이브는 저절로 시작됩니다. 다 막으면 ' + TD.ENDLESS.rest + '초 쉬고 다음 웨이브가 오고, 제한시간 안에 못 막으면 남은 적 위로 다음 웨이브가 겹쳐 옵니다(전장을 비우기 전에는 고장 난 탑이 저절로 복구되지 않습니다). 남은 시간은 웨이브 시작 버튼에 보입니다. 적은 웨이브마다 조금씩 단단해지고, 20웨이브마다(45, 65, …) 붉은 대왕 슬라임이 돌아옵니다. 놓치면 생명을 ' + TD.ENDLESS.finalLives + ' 잃지만 판은 이어집니다.</li>' +
      '</ul></section>';
    h += '<section><h3>탑</h3><div class="dex">';
    TD.TOWER_ORDER.forEach(function (type) {
      const d = TD.TOWERS[type];
      const tag = DAMAGE_TOWERS.indexOf(type) >= 0 ? '<span class="dtag dtag-' + d.dtype + '">' + TD.DTYPES[d.dtype] + '</span>' : '';
      h += '<div class="dex-item"><img alt="" src="' + towerIcon(type, 0, null) + '"><div><b>' + d.name + '</b>' + tag + '<span class="cost">' + d.cost +
        ' 골드' + (d.hp ? ' · 내구도 ' + d.hp : ' · 공격받지 않음') + '</span><p>' + d.blurb + '</p><p class="trait"><i>' + d.trait.name + '</i> ' + d.trait.desc + '</p><p class="specs"><i>' +
        d.specs[0].name + '</i> ' + d.specs[0].blurb + '</p><p class="specs"><i>' + d.specs[1].name + '</i> ' + d.specs[1].blurb + '</p></div></div>';
    });
    h += '</div></section><section><h3>적</h3><div class="dex">';
    TD.ENEMY_ORDER.forEach(function (type) {
      const d = TD.ENEMIES[type];
      h += '<div class="dex-item"><img alt="" src="' + enemyIcon(type) + '"><div><b>' + d.name + '</b>' + (d.tag ? '<span class="dtag">' + d.tag + '</span>' : '') +
        '<p>' + d.trait + '</p></div></div>';
    });
    h += '</div></section><section><h3>알아 두면 좋은 궁합</h3><ul>' +
      '<li><b>서리 + 화살·대포·가시덫</b> — 언 적은 물리 피해를 1.5배로 받습니다. 가시덫 위에서 얼리면 더 좋습니다.</li>' +
      '<li><b>서리 + 번개</b> — 느려진 적은 번개에 1.4배 피해를 입습니다.</li>' +
      '<li><b>회오리 + 대포</b> — 한 점에 모인 적은 밀집 포화 보너스를 끝까지 채웁니다.</li>' +
      '<li><b>돌풍 + 대포·가시덫</b> — 떨어진 박쥐는 잠시 지상의 적처럼 맞습니다.</li>' +
      '<li><b>독 + 치유 슬라임</b> — 중독된 적은 치료받지 못합니다.</li>' +
      '<li><b>부식 가마 + 속사 노포</b> — 방어가 녹은 바위 슬라임은 연사에도 뚫립니다.</li>' +
      '<li><b>등불 + 물리 탑</b> — 빛 안에 들어온 유령은 화살과 대포에도 맞습니다.</li>' +
      '<li><b>화살 + 보스</b> — 집중 사격은 오래 버티는 적일수록 강해집니다.</li>' +
      '<li><b>서리 + 폭탄·포격 슬라임</b> — 언 폭탄 슬라임은 터지지 않고, 언 포격 슬라임은 침을 못 뱉습니다.</li>' +
      '<li><b>돌풍 + 폭탄 슬라임</b> — 탑에서 먼 곳으로 밀어낸 뒤 터뜨리면 피해가 없습니다. 적 한가운데서 터지면 적이 다칩니다.</li>' +
      '<li><b>키보드</b> — 1~9 탑 고르기, 스페이스 웨이브 시작, Q 유성, W 빙결, F 속도, U 승급, E 확률 강화, R 모두 수리, T 겨냥, P 일시정지, Esc 취소.</li>' +
      '</ul></section>';
    body.innerHTML = h;
  }
  function openHelp() {
    buildHelp();
    S.helpFrom = S.modal;
    if (S.screen === 'game') S.paused = true;
    openModal('help');
    $('help-body').parentElement.scrollTop = 0;
    audio.play('click');
  }
  function closeHelp() {
    const back = S.helpFrom;
    S.helpFrom = null;
    closeModal();
    if (back === 'pause') openModal('pause');
    else S.paused = false;
    audio.play('click');
  }

  /* ---------------- 게임 이벤트 → 화면 ---------------- */
  function onEvents(events) {
    const g = S.game;
    for (let i = 0; i < events.length; i++) {
      const e = events[i];
      switch (e.type) {
        case 'waveStart':
          toast(e.final ? (e.wave > TD.MAX_WAVE ? e.wave + '웨이브 — 붉은 대왕 슬라임이 돌아왔습니다!' : '마지막 웨이브 — 대왕 슬라임!') : e.boss ? e.wave + '웨이브 — 킹 슬라임 등장!' : e.wave + '웨이브', e.boss ? 'boss' : '');
          g.waveDef(e.wave).order.forEach(function (type) { save.seen[type] = 1; });
          persist();
          S.tipT = 0;
          refreshNextWave();
          break;
        case 'waveRush':
          toast('시간 초과 — ' + e.wave + '웨이브가 겹쳐 옵니다!', 'boss');
          g.waveDef(e.wave).order.forEach(function (type) { save.seen[type] = 1; });
          if (!save.tips.rush) {
            save.tips.rush = 1;
            S.tip = '제한시간 안에 막지 못해 다음 웨이브가 겹쳐 왔습니다. 전장을 다 비우기 전에는 고장 난 탑이 저절로 복구되지 않습니다.';
            S.tipT = 10;
          }
          persist();
          refreshNextWave();
          break;
        case 'waveClear':
          toast(e.wave + '웨이브 완료 · +' + (e.bonus + e.interest + e.mined) + ' 골드', 'good');
          record(0);
          persistRun();
          refreshNextWave();
          if (save.settings.auto && g.phase === 'build') S.autoTimer = 2.2;
          break;
        case 'leak': {
          const s = $('stat-lives');
          s.classList.remove('hit');
          void s.offsetWidth;
          s.classList.add('hit');
          break;
        }
        case 'towerBreak':
          if (!save.tips.broken) {
            save.tips.broken = 1;
            persist();
            S.tip = '탑이 고장 났습니다. 고장 난 탑을 누르면 골드로 바로 고치고, 그냥 두면 웨이브가 끝날 때 저절로 복구됩니다.';
            S.tipT = 9;
          }
          break;
        case 'defeat': S.endTimer = 1.2; S.endKind = 'defeat'; break;
        case 'victory': S.endTimer = 1.6; S.endKind = 'victory'; save.run = null; persist(); break;
        case 'build': case 'upgrade': case 'spec': case 'sell': case 'relic': case 'enhance':
          persistRun();
          break;
      }
    }
  }

  function updateHud() {
    const g = S.game, h = S.hud;
    if (h.lives !== g.lives) { $('hud-lives').textContent = g.lives; h.lives = g.lives; }
    if (h.gold !== g.gold) { $('hud-gold').textContent = g.gold; h.gold = g.gold; refreshAfford(); }
    const wk = g.wave + (g.endless ? 'e' : '');
    if (h.wave !== wk) {
      $('hud-wave').textContent = g.wave;
      $('hud-wave-max').textContent = g.endless ? ' 무한' : '/' + TD.MAX_WAVE;
      h.wave = wk;
    }
    const left = g.queue.length + g.enemies.length;
    // 무한 모드: 웨이브 중에는 다음 웨이브가 겹쳐 오기까지, 웨이브 사이에는 저절로 시작하기까지 남은 초
    const clock = !g.endless ? -1 : g.phase === 'wave' ? Math.max(0, Math.ceil(g.limitT)) : g.phase === 'build' && !g.relicOffer ? Math.max(0, Math.ceil(g.restT)) : -1;
    const sk = (g.phase === 'wave' ? 'w' + left : g.phase + g.wave) + ':' + clock;
    if (h.start !== sk) {
      h.start = sk;
      const b = $('btn-start');
      if (g.phase === 'wave') {
        b.className = 'start busy' + (clock >= 0 ? ' timed' + (clock <= 10 ? ' hurry' : '') : '');
        b.innerHTML = '남은 적 ' + left + (clock >= 0 ? '<small>다음 웨이브 ' + clock + '초</small>' : '');
        if (clock >= 0) b.style.setProperty('--t', g.limitMax > 0 ? (g.limitT / g.limitMax).toFixed(3) : '0');
      } else if (g.phase !== 'build') {
        b.className = 'start busy';
        b.textContent = g.phase === 'won' ? '방어 성공' : '방어 실패';
      } else {
        b.className = 'start ready';
        b.innerHTML = (g.wave + 1 === TD.MAX_WAVE && !g.endless ? '마지막 웨이브' : g.wave + 1 + '웨이브 시작') +
          (clock >= 0 ? '<small>' + clock + '초 뒤 자동 시작</small>' : '');
      }
    }
    const idle = g.phase !== 'wave';
    const m = g.skills.meteor, f = g.skills.freeze;
    const mk = (idle ? 'i' : '') + (S.aiming ? 'a' : '') + Math.round((m.cd / m.max) * 100);
    if (h.meteor !== mk) {
      h.meteor = mk;
      const b = $('btn-meteor');
      b.style.setProperty('--cd', (m.cd / m.max).toFixed(2));
      b.classList.toggle('idle', idle);
      b.classList.toggle('armed', S.aiming);
    }
    const fk = (idle ? 'i' : '') + Math.round((f.cd / f.max) * 100);
    if (h.freeze !== fk) {
      h.freeze = fk;
      const b = $('btn-freeze');
      b.style.setProperty('--cd', (f.cd / f.max).toFixed(2));
      b.classList.toggle('idle', idle);
    }
    let brokenN = 0, brokenCost = 0, cheapest = Infinity;
    for (let i = 0; i < g.towers.length; i++) {
      const t = g.towers[i];
      if (!t.broken) continue;
      const c = g.repairCost(t);
      brokenN++; brokenCost += c;
      if (c < cheapest) cheapest = c;
    }
    const rk = brokenN ? brokenN + ':' + brokenCost + ':' + (g.gold >= cheapest) : '';
    if (h.repair !== rk) {
      h.repair = rk;
      const b = $('btn-repair');
      b.hidden = !brokenN;
      $('next-wave').hidden = !!brokenN;
      if (brokenN) {
        b.className = 'repair-all' + (g.gold >= cheapest ? '' : ' poor');
        b.innerHTML = '<small>고장 ' + brokenN + '</small>모두 수리 ' + brokenCost;
      }
    }
    const hint = currentHint();
    if (h.hint !== hint) {
      h.hint = hint;
      const box = $('hint');
      box.textContent = hint;
      box.hidden = !hint;
    }
    if (h.aim !== S.aiming) { h.aim = S.aiming; $('stage').classList.toggle('aim', S.aiming); }
  }

  /* ---------------- 프레임 ---------------- */
  function frame(now) {
    window.requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    if (S.screen === 'menu') { drawHero(dt); return; }
    const g = S.game;
    if (!g) return;
    if (needResize) { renderer.resize(); needResize = false; }

    const blocked = S.paused || !!S.modal;
    if (!blocked) {
      for (let i = 0; i < save.settings.speed; i++) g.update(dt);
      if (S.autoTimer > 0) {
        S.autoTimer -= dt;
        if (S.autoTimer <= 0) startWave();
      }
      if (S.endTimer > 0) {
        S.endTimer -= dt;
        if (S.endTimer <= 0) openEnd(S.endKind);
      }
    }
    if (g.events.length) {
      renderer.handleEvents(g.events);
      audio.handleEvents(g.events);
      onEvents(g.events);
      g.events.length = 0;
    }
    if (g.relicOffer && !S.modal && S.endTimer <= 0) openRelic();
    if (S.selected && g.towers.indexOf(S.selected) < 0) { S.selected = null; renderPanel(); }
    if (S.tipT > 0) S.tipT -= dt;
    renderer.draw(S.paused ? 0 : dt, S);
    updateHud();
  }

  /* ---------------- 시작 ---------------- */
  function bindUi() {
    document.querySelectorAll('[data-icon]').forEach(function (n) { n.innerHTML = icon(n.dataset.icon); });

    function toggleSetting(key) {
      return function () {
        audio.unlock();
        save.settings[key] = !save.settings[key];
        persist();
        syncToggles();
        audio.play('click');
      };
    }
    $('btn-sfx').addEventListener('click', toggleSetting('sfx'));
    $('btn-sfx2').addEventListener('click', toggleSetting('sfx'));
    $('btn-music').addEventListener('click', toggleSetting('music'));
    $('btn-music2').addEventListener('click', toggleSetting('music'));
    $('btn-auto').addEventListener('click', toggleSetting('auto'));

    $('btn-help').addEventListener('click', function () { audio.unlock(); openHelp(); });
    $('btn-help2').addEventListener('click', openHelp);
    $('btn-help-close').addEventListener('click', closeHelp);
    $('btn-continue').addEventListener('click', function () { if (save.run) startGame(save.run.mapId, true); });

    $('btn-start').addEventListener('click', function () { audio.unlock(); startWave(); });
    $('btn-meteor').addEventListener('click', toggleAim);
    $('btn-freeze').addEventListener('click', castFreeze);
    $('btn-speed').addEventListener('click', cycleSpeed);
    $('btn-repair').addEventListener('click', repairAll);
    $('btn-pause').addEventListener('click', openPause);
    $('tower-panel').addEventListener('click', onPanelClick);
    $('next-wave').addEventListener('click', function (ev) {
      const b = ev.target.closest('[data-enemy]');
      if (!b || S.modal) return;
      S.tip = enemyTip(b.dataset.enemy);
      S.tipT = 6;
      audio.play('click');
    });

    $('btn-resume').addEventListener('click', resume);
    $('btn-restart').addEventListener('click', function () { const g = S.game; save.run = null; persist(); startGame(g.mapId, false); });
    $('btn-quit').addEventListener('click', quitToMenu);
    $('btn-again').addEventListener('click', function () { const g = S.game; save.run = null; persist(); startGame(g.mapId, false); });
    $('btn-menu').addEventListener('click', quitToMenu);
    $('btn-endless').addEventListener('click', function () {
      const g = S.game;
      closeModal();
      g.continueEndless();
      S.hud = {};
      S.tip = '무한 모드에서는 웨이브가 저절로 시작됩니다. 제한시간 안에 막지 못하면 남은 적 위로 다음 웨이브가 겹쳐 옵니다.';
      S.tipT = 12;
      refreshNextWave();
    });

    window.addEventListener('resize', function () { needResize = true; });
    if (typeof window.ResizeObserver === 'function') {
      new window.ResizeObserver(function () { needResize = true; }).observe($('stage'));
    }
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && S.screen === 'game' && !S.modal && S.game && S.game.phase === 'wave') openPause();
    });

    window.addEventListener('keydown', function (e) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (S.modal) {
        if (k === 'escape') {
          if (S.modal === 'help') closeHelp();
          else if (S.modal === 'pause') resume();
        }
        return;
      }
      if (S.screen !== 'game' || !S.game) return;
      const onButton = document.activeElement && document.activeElement.tagName === 'BUTTON';
      if (k >= '1' && k <= '9') selectBuild(TD.TOWER_ORDER[+k - 1]);
      else if ((k === ' ' || k === 'enter') && !onButton) { e.preventDefault(); startWave(); }
      else if (k === 'escape') { if (!cancelAll()) openPause(); }
      else if (k === 'q') toggleAim();
      else if (k === 'w') castFreeze();
      else if (k === 'f') cycleSpeed();
      else if (k === 'p') openPause();
      else if (k === 'u' && S.selected) { const b = $('tower-panel').querySelector('[data-up]'); if (b) b.click(); }
      else if (k === 'r') repairAll();
      else if (k === 'e' && S.selected) { const b = $('tower-panel').querySelector('[data-plus]'); if (b) b.click(); }
      else if (k === 't' && S.selected) { const b = $('tower-panel').querySelector('[data-mode]'); if (b) b.click(); }
    });
  }

  function start(hot) {
    loadSave();
    renderer = new TD.Renderer($('cv'));
    bindUi();
    bindCanvas();
    buildDiffSeg();
    syncToggles();
    show('menu');
    if (hot && hot.resume && save.run) startGame(save.run.mapId, true);
    window.requestAnimationFrame(function (now) { last = now; frame(now); });
  }

  const hotApi = window.claude && window.claude.hot;
  if (hotApi && typeof hotApi.snapshot === 'function') {
    hotApi.snapshot(function () { return { resume: S.screen === 'game' && !!save.run }; });
  }
  if (hotApi && typeof hotApi.ready === 'function') hotApi.ready(start);
  else start((hotApi && hotApi.data) || {});

  // 자동 점검용
  TD.app = { state: S, save: save, startGame: startGame, onTap: onTap, renderer: function () { return renderer; } };
})(globalThis.TD = globalThis.TD || {});

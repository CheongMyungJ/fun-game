/* 앱 컨트롤러: 메뉴 화면, 경기 진행 루프, 점수판/콜, 토너먼트, 온라인 대전 */
(function () {
  'use strict';
  const MG = window.MG, A = MG.Audio, I = MG.Input, Net = MG.Net;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  function el(tag, attrs, kids) {
    const e = document.createElement(tag);
    if (attrs) for (const k in attrs) {
      if (k === 'class') e.className = attrs[k];
      else if (k === 'text') e.textContent = attrs[k];
      else if (k === 'style') e.style.cssText = attrs[k];
      else e.setAttribute(k, attrs[k]);
    }
    if (kids) for (const c of [].concat(kids)) if (c != null) e.append(c);
    return e;
  }
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  function shuffle(a) {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  // ───────── 저장되는 설정 ─────────
  const KEY = 'mg-tennis-v1';
  const prefs = { sound: true, voice: true, char: 'dog', opp: 'random', diff: 'normal', court: 'hard', format: 'short', trophies: 0 };
  try { Object.assign(prefs, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { /* 저장소 없음 */ }
  function savePrefs() { try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch (e) { /* noop */ } }

  const app = {
    r: null, match: null, mode: 'attract', cfg: null,
    paused: false, acc: 0, last: 0,
    view: { showAim: false, showLanding: false, showMe: false },
    setupMode: 'ai', tour: null, tourDone: false,
    on: { role: null, oppChar: null, mine: false, theirs: false, court: 'hard', format: 'short' },
    timers: [], sb: null, serveHints: 0, rallyHints: 0, pingT: 0, helpFrom: null,
  };

  function later(fn, ms) { const id = setTimeout(fn, ms); app.timers.push(id); return id; }
  function clearTimers() { app.timers.forEach(clearTimeout); app.timers.length = 0; }

  // ───────── 화면 전환 ─────────
  function showScreen(id) {
    $$('.screen').forEach(s => { s.hidden = s.id !== id; });
  }
  function hideModals() { $$('.modal').forEach(m => { m.hidden = true; }); }
  function showMsg(title, text, cb) {
    $('#msg-title').textContent = title;
    $('#msg-text').textContent = text;
    $('#m-msg').hidden = false;
    $('#msg-ok').onclick = () => { A.click(); $('#m-msg').hidden = true; if (cb) cb(); };
  }

  function isTouch() {
    return I.touchSeen || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  }

  function layout() {
    const playing = !!app.match && app.mode !== 'attract';
    const touch = playing && isTouch();
    $('#touch').hidden = !touch;
    $('#keys').hidden = !playing || touch;
    const W = window.innerWidth, H = window.innerHeight;
    const top = H < 480 ? 56 : (playing ? 92 : 60);
    if (app.r) app.r.setPads(top, touch ? (W < H ? 170 : 40) : (playing ? 30 : 16));
  }

  // ───────── 소리 버튼 ─────────
  const ICON_ON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"></path><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" fill="none" stroke-width="2.2" stroke-linecap="round"></path></svg>';
  const ICON_OFF = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"></path><path d="M16.5 9.5l5 5M21.5 9.5l-5 5" fill="none" stroke-width="2.2" stroke-linecap="round"></path></svg>';
  function syncSound() {
    A.setEnabled(prefs.sound);
    A.voice = prefs.voice;
    $('#btn-sound').innerHTML = prefs.sound ? ICON_ON : ICON_OFF;
    $('#opt-sound').setAttribute('aria-pressed', String(prefs.sound));
    $('#opt-voice').setAttribute('aria-pressed', String(prefs.voice));
  }
  function toggleSound() { prefs.sound = !prefs.sound; savePrefs(); syncSound(); if (prefs.sound) A.click(); }

  // ───────── 설정 화면 ─────────
  function charCards(selected, onPick, opts) {
    const wrap = el('div', { class: 'cards' + (opts && opts.mini ? ' mini' : '') });
    const cards = [];
    const add = (id, label, ch) => {
      const b = el('button', { type: 'button', class: 'card', 'aria-pressed': String(id === selected), 'data-id': id });
      if (ch) { const cv = el('canvas', { width: 76, height: 76 }); b.append(cv); b._cv = cv; b._ch = ch; }
      else b.append(el('span', { class: 'q', text: '?' }));
      b.append(el('span', { text: label }));
      b.addEventListener('click', () => {
        cards.forEach(c => c.setAttribute('aria-pressed', String(c === b)));
        A.select(); onPick(id);
      });
      cards.push(b); wrap.append(b);
    };
    if (opts && opts.random) add('random', '랜덤', null);
    MG.CHARS.forEach(c => add(c.id, c.name, c));
    wrap._paint = () => cards.forEach(b => { if (b._cv) MG.drawPortrait(b._cv, b._ch, opts && opts.outfit); });
    return wrap;
  }

  function statBar(n, cls) {
    const b = el('span', { class: 'bar ' + cls });
    for (let i = 1; i <= 5; i++) b.append(el('i', { class: i <= n ? 'f' : '' }));
    return b;
  }

  function charDetail(ch) {
    return el('div', { class: 'detail' }, [
      el('div', { class: 'who' }, [el('b', { text: ch.name }), el('span', { text: `${ch.species} · ${ch.tag}` })]),
      el('div', { class: 'bars' }, [
        el('span', { text: '스피드' }), statBar(ch.spd, 'b1'),
        el('span', { text: '파워' }), statBar(ch.pow, 'b2'),
        el('span', { text: '컨트롤' }), statBar(ch.ctl, 'b3'),
      ]),
    ]);
  }

  function segField(label, key, items, swatch) {
    const seg = el('div', { class: 'seg', role: 'group', 'aria-label': label });
    const btns = [];
    Object.keys(items).forEach(k => {
      const it = items[k];
      const b = el('button', { type: 'button', 'aria-pressed': String(prefs[key] === k) }, [
        swatch ? el('span', { class: 'sw', style: `background:${it.court}` }) : null,
        el('span', { text: it.name }),
        it.desc ? el('small', { text: it.desc }) : null,
      ]);
      b.addEventListener('click', () => {
        prefs[key] = k; savePrefs(); A.select();
        btns.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      });
      btns.push(b); seg.append(b);
    });
    return el('div', { class: 'field' }, [el('span', { class: 'label', text: label }), seg]);
  }

  function openSetup(mode, code) {
    app.setupMode = mode;
    $('#setup-title').textContent = { ai: 'AI 대전', tour: '토너먼트', host: '방 만들기', join: '코드로 참가' }[mode];
    $('#setup-go').textContent = { ai: '경기 시작', tour: '대진표 보기', host: '방 만들기', join: '참가하기' }[mode];
    const body = $('#setup-body');
    body.textContent = '';
    const painters = [];

    if (mode === 'join') {
      const inp = el('input', { id: 'join-code', class: 'code-input', type: 'text', maxlength: 5, autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', placeholder: 'ABCDE', inputmode: 'text' });
      inp.value = code || '';
      inp.addEventListener('input', () => { inp.value = Net.normalize(inp.value); });
      body.append(el('div', { class: 'field' }, [el('label', { for: 'join-code', text: '방 코드 5자리' }), inp]));
    }

    const detailBox = el('div');
    const setDetail = id => { detailBox.textContent = ''; detailBox.append(charDetail(MG.charById(id))); };
    const mine = charCards(prefs.char, id => { prefs.char = id; savePrefs(); setDetail(id); });
    painters.push(mine._paint);
    setDetail(prefs.char);
    body.append(el('div', { class: 'field' }, [el('span', { class: 'label', text: '내 캐릭터' }), mine, detailBox]));

    if (mode === 'ai') {
      const opp = charCards(prefs.opp, id => { prefs.opp = id; savePrefs(); }, { random: true, mini: true, outfit: MG.OUTFITS[1] });
      painters.push(opp._paint);
      body.append(el('div', { class: 'field' }, [el('span', { class: 'label', text: '상대' }), opp]));
    }
    const row = el('div', { class: 'fields-row' });
    if (mode === 'ai' || mode === 'tour') row.append(segField('난이도', 'diff', MG.DIFFS));
    if (mode === 'ai' || mode === 'host') row.append(segField('코트', 'court', MG.SURFACES, true));
    if (mode !== 'join') row.append(segField('경기 길이', 'format', MG.FORMATS));
    if (row.children.length) body.append(row);
    if (mode === 'tour') body.append(el('p', { class: 'lead', text: '세 번 이기면 우승! 코트는 8강 하드, 준결승 클레이, 결승 잔디로 바뀌어요.' }));
    if (mode === 'join') body.append(el('p', { class: 'lead', text: '코트와 경기 길이는 방을 만든 친구가 정해요.' }));

    showScreen('s-setup');
    body.scrollTop = 0;
    requestAnimationFrame(() => painters.forEach(p => p()));
  }

  function setupGo() {
    A.click();
    const m = app.setupMode;
    if (m === 'ai') {
      const me = MG.charById(prefs.char);
      const opp = prefs.opp === 'random' ? pick(MG.CHARS.filter(c => c.id !== me.id)) : MG.charById(prefs.opp);
      startMatch({ mode: 'ai', chars: [me, opp], ctrl: ['human', 'ai'], surface: prefs.court, format: prefs.format, aiLevel: [0, MG.DIFFS[prefs.diff].level], firstServer: Math.random() < 0.5 ? 0 : 1 });
    } else if (m === 'tour') {
      newTour(); openBracket();
    } else if (m === 'host') {
      hostRoom();
    } else {
      const code = Net.normalize($('#join-code').value);
      if (code.length < 5) { showMsg('방 코드를 확인해 주세요', '친구가 알려준 코드 5자리를 모두 입력해 주세요.'); return; }
      joinRoom(code);
    }
  }

  // ───────── 경기 시작/종료 ─────────
  function startMatch(cfg) {
    clearTimers();
    A.stopVoice();
    app.cfg = cfg; app.mode = cfg.mode;
    const online = cfg.mode === 'online';
    app.match = new MG.Match({
      chars: cfg.chars, ctrl: cfg.ctrl, surface: cfg.surface, format: cfg.format,
      firstServer: cfg.firstServer, aiLevel: cfg.aiLevel, online,
      send: online ? (m => Net.send(m)) : null,
    });
    app.paused = false; app.acc = 0;
    const playing = cfg.mode !== 'attract';
    app.view = { showAim: playing, showLanding: playing, showMe: playing };
    $('#hud').hidden = !playing;
    $('#ping').hidden = !online;
    $('#stake').hidden = true; $('#callout').hidden = true; $('#hint').hidden = true;
    I.setActive(playing);
    layout();
    // 키 안내는 처음 30초만 보여준다 (일시정지 → 조작법에서 다시 볼 수 있다)
    $('#keys').classList.remove('fade');
    if (playing) later(() => $('#keys').classList.add('fade'), 30000);
    if (playing) {
      showScreen(null); hideModals();
      buildBoard(app.match);
      const f = MG.FORMATS[cfg.format], s = MG.SURFACES[cfg.surface];
      callout('경기 시작!', `${cfg.chars[0].name} vs ${cfg.chars[1].name} · ${s.name} 코트 · ${f.desc}`, '', 1600);
      A.jingle('start');
    }
  }

  function startAttract() {
    const cs = shuffle(MG.CHARS);
    startMatch({ mode: 'attract', chars: [cs[0], cs[1]], ctrl: ['ai', 'ai'], surface: pick(['hard', 'clay', 'grass']), format: 'short', aiLevel: [0.7, 0.7], firstServer: 0 });
  }

  function goTitle() {
    clearTimers(); hideModals();
    A.stopVoice();
    app.tour = null;
    $('#hud').hidden = true;
    const t = $('#trophies');
    t.hidden = !(prefs.trophies > 0);
    t.textContent = `우승 ${prefs.trophies}회`;
    showScreen('s-title');
    startAttract();
  }

  function label(i) {
    const m = app.match;
    return i === 0 ? `${m.names[0]}(나)` : m.names[1];
  }

  // ───────── 점수판 / 콜 ─────────
  function buildBoard(m) {
    const board = $('#board');
    board.textContent = '';
    app.sb = [];
    for (const i of [1, 0]) {
      const cv = el('canvas', { width: 26, height: 26 });
      const sets = el('span', { class: 'sets' }), gm = el('span', { class: 'gm' }), pt = el('span', { class: 'pt' });
      const row = el('div', { class: 'sb-row' }, [
        el('span', { class: 'tag', style: `background:${MG.OUTFITS[i]}` }), cv,
        el('span', { class: 'nm' }, [m.names[i], el('i', { class: 'srv' })]), sets, gm, pt,
      ]);
      board.append(row);
      app.sb[i] = { row, sets, gm, pt, cv };
    }
    requestAnimationFrame(() => { for (const i of [0, 1]) MG.drawPortrait(app.sb[i].cv, m.players[i].char, MG.OUTFITS[i]); });
    updateBoard(m);
  }

  function updateBoard(m) {
    if (!app.sb) return;
    const sc = m.score;
    for (const i of [0, 1]) {
      const r = app.sb[i];
      r.row.classList.toggle('serving', sc.server === i && sc.winner < 0);
      r.sets.textContent = sc.sets.map(s => s.g[i]).join(' ');
      r.gm.textContent = sc.games[i];
      r.pt.textContent = sc.winner >= 0 ? '' : sc.pointText(i);
    }
  }

  let calloutTimer = 0;
  function callout(main, sub, cls, ms) {
    const c = $('#callout');
    $('#callout-main').textContent = main;
    $('#callout-sub').textContent = sub || '';
    c.className = cls || '';
    c.hidden = false;
    c.style.animation = 'none'; void c.offsetWidth; c.style.animation = '';
    clearTimeout(calloutTimer);
    calloutTimer = setTimeout(() => { c.hidden = true; }, ms || 1200);
  }

  let hintTimer = 0;
  function hint(text, ms) {
    const h = $('#hint');
    h.textContent = text; h.hidden = false;
    clearTimeout(hintTimer);
    if (ms) hintTimer = setTimeout(() => { h.hidden = true; }, ms);
  }
  function hideHint() { clearTimeout(hintTimer); $('#hint').hidden = true; }

  const READ = { 0: '러브', 15: '피프틴', 30: '서티', 40: '포티' };

  function onServeSetup(m) {
    updateBoard(m);
    const sc = m.score;
    const st = sc.stakes();
    const stake = $('#stake');
    if (st) {
      stake.textContent = { match: '매치 포인트', set: '세트 포인트', break: '브레이크 포인트' }[st.kind];
      stake.className = st.player === 0 ? '' : 'opp';
      stake.hidden = false;
    } else stake.hidden = true;
    const touch = isTouch();
    if (sc.server === 0 && sc.serveNum === 2) hint('세컨드 서브 · 탑스핀이 안전해요', 3500);
    else if (sc.server === 0 && app.serveHints < 2) { app.serveHints++; hint(`${touch ? '샷 버튼으로' : 'Z·X·C 키로'} 토스 → 가장 높을 때 한 번 더!`); }
    else if (app.rallyHints < 4) {
      const n = app.rallyHints++;
      hint(n % 2 === 0 ? `${touch ? '샷 버튼을' : 'Z 키를'} 꾹 누르면 알아서 자리 잡아요`
        : `누르는 동안 ${touch ? '조이스틱은' : '방향키는'} 조준이에요!`, 5000);
    }
  }

  function onPoint(m, e) {
    updateBoard(m);
    $('#stake').hidden = true;
    hideHint();
    const w = e.winner, mine = w === 0;
    const R = { out: ['아웃!', '아웃'], net: ['네트!', '네트'], ace: ['에이스!', '에이스'], winner: ['위너!', null], doublefault: ['더블 폴트!', '더블 폴트'] }[e.reason] || ['포인트!', null];
    callout(R[0], `${label(w)} 득점`, mine ? 'good' : 'bad', 1100);
    if (R[1]) A.say(R[1], true);
    if (e.reason === 'out') A.out();
    const big = e.evs.some(x => x.type !== 'point');
    A.cheer(big || e.rally >= 7 || e.reason === 'ace');
    A.jingle(mine ? 'win' : 'lose');
    later(() => scoreCall(m, e), 1150);
  }

  function scoreCall(m, e) {
    if (app.match !== m) return;
    const sc = m.score, w = e.winner, mine = w === 0;
    const has = t => e.evs.some(x => x.type === t);
    const cls = mine ? 'good' : 'bad';
    if (has('match')) {
      callout('게임 셋!', `${label(w)} 승리`, cls, 2000);
      A.jingle('match'); A.cheer(true); A.say(`게임 셋 앤 매치, ${m.names[w]}`);
    } else if (has('set')) {
      const s = sc.sets[sc.sets.length - 1];
      callout('세트!', `${label(w)} · ${s.g[0]}-${s.g[1]}`, cls, 1900);
      A.jingle('set'); A.say(`게임 앤 세트, ${m.names[w]}`);
    } else if (has('game')) {
      callout('게임!', has('tiebreak') ? `${label(w)} · 이제 타이브레이크` : label(w), cls, 1800);
      A.jingle('game'); A.say(`게임, ${m.names[w]}`);
    } else if (sc.isDeuce()) {
      callout('듀스', '', '', 1000); A.say('듀스');
    } else if (sc.advantage() >= 0) {
      const a = sc.advantage();
      callout('어드밴티지', label(a), a === 0 ? 'good' : 'bad', 1000);
      A.say(`어드밴티지 ${m.names[a]}`);
    } else {
      const s = sc.server;
      const a = sc.pointText(s), b = sc.pointText(1 - s);
      callout(`${a} - ${b}`, `${m.names[s]} 서브${sc.tiebreak ? ' · 타이브레이크' : ''}`, '', 1000);
      if (sc.tiebreak) A.say(`${a} 대 ${b}`);
      else A.say(a === b ? `${READ[a]} 올` : `${READ[a]} ${READ[b]}`);
    }
  }

  function onEvents(m) {
    const evs = m.events;
    const quiet = app.mode === 'attract';
    for (let i = 0; i < evs.length; i++) {
      const e = evs[i];
      app.r.onEvent(e, m);
      if (quiet) { if (e.type === 'matchOver') later(startAttract, 800); continue; }
      switch (e.type) {
        case 'hit':
          A.hit(e.shot, e.serve ? e.q : e.charge, e.smash);
          if (e.serve) { hideHint(); if (e.p === 0 && e.q > 0.85) A.perfect(); }
          break;
        case 'bounce': if (e.n <= 3) A.bounce(e.speed, m.surf.key); break;
        case 'net': case 'cord': A.net(); break;
        case 'whiff': A.whiff(); break;
        case 'toss': A.toss(); break;
        case 'chargeFull': A.chargeFull(); break;
        case 'serveSetup': onServeSetup(m); break;
        case 'fault':
          A.fault(); A.say('폴트', true);
          callout('폴트!', (e.reason === 'net' ? '네트에 걸렸어요' : '서비스 박스를 벗어났어요') + ' · 세컨드 서브', 'bad', 1300);
          break;
        case 'let':
          A.say('렛', true);
          callout('렛!', '네트를 스쳤어요 · 다시 서브', '', 1300);
          break;
        case 'point': onPoint(m, e); break;
        case 'matchOver': onMatchOver(m, e.winner); break;
      }
    }
    evs.length = 0;
  }

  function onMatchOver(m, w) {
    I.setActive(false);
    later(() => showResult(m, w), 700);
  }

  // ───────── 결과 화면 ─────────
  function showResult(m, w) {
    if (app.match !== m) return;
    const won = w === 0;
    const mode = app.mode;
    $('#hud').hidden = true; $('#touch').hidden = true;
    const title = $('#result-title');
    title.textContent = won ? '승리!' : '아쉬운 패배';
    title.classList.toggle('lose', !won);
    $('#result-score').textContent = m.score.sets.map(s => `${s.g[0]}-${s.g[1]}${s.tb != null ? `(${s.tb})` : ''}`).join('   ');
    const faces = $('#result-faces');
    faces.textContent = '';
    const cvs = [];
    for (const i of [0, 1]) {
      const cv = el('canvas', { width: 84, height: 84 });
      cvs.push(cv);
      faces.append(el('figure', null, [cv, el('figcaption', { text: label(i) })]));
    }
    requestAnimationFrame(() => {
      MG.drawPortrait(cvs[0], m.players[0].char, MG.OUTFITS[0], won ? 'joy' : 'sad');
      MG.drawPortrait(cvs[1], m.players[1].char, MG.OUTFITS[1], won ? 'sad' : 'joy');
    });
    const st = m.stats, tb = $('#result-stats');
    tb.textContent = '';
    [['포인트', 'points'], ['에이스', 'aces'], ['위너', 'winners'], ['더블 폴트', 'dfs'], ['실수', 'errors']].forEach(([name, k]) => {
      tb.append(el('tr', null, [el('td', { text: st[0][k] }), el('td', { text: name }), el('td', { text: st[1][k] })]));
    });
    const note = $('#result-note');
    note.textContent = `가장 긴 랠리 ${m.maxRally}타`;
    const again = $('#result-again'), menu = $('#result-menu');
    again.disabled = false; menu.hidden = false;
    if (mode === 'tour') {
      again.textContent = '대진표 보기'; menu.hidden = true;
      if (!app.tourDone) { app.tourDone = true; tourFinishRound(app.tour, won, m); }
    } else if (mode === 'online') {
      again.textContent = '한 판 더'; menu.textContent = '나가기';
      app.on.mine = false;
      updateRematchNote();
    } else {
      again.textContent = '다시 하기'; menu.textContent = '메뉴로';
    }
    A.jingle(won ? 'match' : 'sad');
    showScreen('s-result');
  }

  function resultAgain() {
    A.click();
    if (app.mode === 'tour') { openBracket(); return; }
    if (app.mode === 'online') {
      app.on.mine = true;
      Net.send({ t: 'rematch' });
      $('#result-again').disabled = true;
      updateRematchNote();
      tryRematch();
      return;
    }
    const c = app.cfg;
    startMatch(Object.assign({}, c, { firstServer: Math.random() < 0.5 ? 0 : 1 }));
  }

  function resultMenu() {
    A.click();
    if (app.mode === 'online') leaveOnline();
    goTitle();
  }

  // ───────── 토너먼트 ─────────
  function newTour() {
    app.tour = {
      me: prefs.char, diff: prefs.diff, format: prefs.format, round: 0,
      rounds: [shuffle(MG.CHARS.map(c => c.id)), [null, null, null, null], [null, null]],
      res: [[null, null, null, null], [null, null], [null]],
      champion: null, out: false, beatenBy: null,
    };
  }

  function tourMine(t) {
    const arr = t.rounds[t.round];
    const idx = arr.indexOf(t.me);
    return { k: idx >> 1, slot: idx & 1, opp: arr[idx ^ 1] };
  }

  function simResult(format) {
    const f = MG.FORMATS[format];
    const w = Math.random() < 0.5 ? 0 : 1;
    let hi, lo;
    if (f.sets > 1) { hi = 2; lo = Math.random() < 0.5 ? 0 : 1; }
    else {
      const r = Math.random();
      if (r < 0.15) { hi = f.games + 1; lo = f.games; }
      else if (r < 0.3) { hi = f.games + 1; lo = f.games - 1; }
      else { hi = f.games; lo = Math.floor(Math.random() * (f.games - 1)); }
    }
    return { w, sc: w === 0 ? [hi, lo] : [lo, hi] };
  }

  function tourFinishRound(t, won, m) {
    const r = t.round, mm = tourMine(t);
    const f = MG.FORMATS[t.format];
    let mineSc;
    if (f.sets > 1) mineSc = [m.score.setsWon[0], m.score.setsWon[1]];
    else { const s = m.score.sets[m.score.sets.length - 1]; mineSc = s ? s.g.slice() : [0, 0]; }
    const fill = (rr, skipK) => {
      const arr = t.rounds[rr];
      for (let k = 0; k < arr.length / 2; k++) {
        if (k !== skipK) t.res[rr][k] = simResult(t.format);
        const win = arr[k * 2 + t.res[rr][k].w];
        if (rr < 2) t.rounds[rr + 1][k] = win; else t.champion = win;
      }
    };
    t.res[r][mm.k] = { w: won ? mm.slot : 1 - mm.slot, sc: mm.slot === 0 ? mineSc : [mineSc[1], mineSc[0]] };
    fill(r, mm.k);
    if (!won) {
      t.out = true; t.beatenBy = mm.opp;
      for (let rr = r + 1; rr < 3; rr++) fill(rr, -1);
    } else if (r === 2) {
      prefs.trophies++; savePrefs();
    } else {
      t.round++;
    }
  }

  function openBracket() {
    const t = app.tour;
    const ended = t.out || t.champion != null;
    const box = $('#bracket');
    box.textContent = '';
    const painters = [];
    const mineK = ended ? -1 : tourMine(t).k;
    for (let r = 0; r < 3; r++) {
      const list = el('div', { class: 'b-list' });
      const col = el('div', { class: 'b-col' }, [el('h3', { text: MG.TOUR_ROUNDS[r] }), list]);
      const arr = t.rounds[r];
      for (let k = 0; k < arr.length / 2; k++) {
        const res = t.res[r][k];
        const match = el('div', { class: 'b-match' + (r === t.round && k === mineK ? ' mine' : '') });
        let empty = true;
        for (let s = 0; s < 2; s++) {
          const id = arr[k * 2 + s];
          const row = el('div', { class: 'b-row' });
          if (!id) row.append(el('span', { class: 'tbd', text: '승자 대기' }));
          else {
            empty = false;
            const ch = MG.charById(id);
            const cv = el('canvas', { width: 30, height: 30 });
            const isMe = id === t.me;
            painters.push(() => MG.drawPortrait(cv, ch, MG.OUTFITS[isMe ? 0 : 1]));
            row.append(cv, el('span', { class: 'nm', text: ch.name }), el('span', { class: 'sc', text: res ? res.sc[s] : '' }));
            if (isMe) row.classList.add('me');
            if (res && res.w !== s) row.classList.add('lost');
          }
          match.append(row);
        }
        if (empty) match.classList.add('wait');
        list.append(match);
      }
      box.append(col);
    }
    const banner = $('#bracket-banner');
    const go = $('#bracket-go');
    banner.hidden = false; banner.className = 'banner';
    banner.textContent = '';
    if (t.champion === t.me) {
      $('#bracket-title').textContent = '토너먼트 · 우승';
      banner.append('우승! 챔피언 ' + MG.charById(t.me).name, el('small', { text: `지금까지 모은 트로피 ${prefs.trophies}개` }));
      go.textContent = '새 토너먼트';
    } else if (t.out) {
      $('#bracket-title').textContent = '토너먼트 · 탈락';
      banner.classList.add('sad');
      banner.append(`${MG.TOUR_ROUNDS[t.round]}에서 탈락`, el('small', { text: `${MG.charById(t.beatenBy).name}에게 졌어요. 우승은 ${MG.charById(t.champion).name}!` }));
      go.textContent = '다시 도전';
    } else {
      const mm = tourMine(t), opp = MG.charById(mm.opp);
      $('#bracket-title').textContent = `토너먼트 · ${MG.TOUR_ROUNDS[t.round]}`;
      banner.classList.add('sad');
      banner.append(`다음 상대 ${opp.name}`, el('small', { text: `${opp.species} · ${opp.tag} · ${MG.SURFACES[MG.TOUR_COURTS[t.round]].name} 코트 · ${MG.FORMATS[t.format].desc}` }));
      go.textContent = `${MG.TOUR_ROUNDS[t.round]} 시작`;
    }
    $('#bracket-quit').textContent = ended ? '메뉴로' : '그만두기';
    $('#hud').hidden = true;
    showScreen('s-bracket');
    requestAnimationFrame(() => painters.forEach(p => p()));
    if (app.mode !== 'attract') startAttract();
  }

  function bracketGo() {
    A.click();
    const t = app.tour;
    if (t.out || t.champion != null) { newTour(); openBracket(); return; }
    const mm = tourMine(t);
    app.tourDone = false;
    const keep = app.tour;
    startMatch({
      mode: 'tour', chars: [MG.charById(t.me), MG.charById(mm.opp)], ctrl: ['human', 'ai'],
      surface: MG.TOUR_COURTS[t.round], format: t.format,
      aiLevel: [0, MG.TOUR_LEVELS[t.diff][t.round]], firstServer: Math.random() < 0.5 ? 0 : 1,
    });
    app.tour = keep;
  }

  // ───────── 온라인 대전 ─────────
  function openLobby(role, code) {
    const host = role === 'host';
    $('#lobby-title').textContent = host ? '방을 만드는 중' : '연결하는 중';
    $('#lobby-code').hidden = true;
    $('#lobby-share').hidden = true;
    $('#lobby-dots').hidden = false;
    $('#lobby-text').textContent = host ? '잠시만 기다려 주세요.' : `${code} 방을 찾고 있어요.`;
    showScreen('s-lobby');
  }

  function wireNet() {
    Net.onMessage = onNetMsg;
    Net.onClose = onNetLost;
    Net.onError = msg => {
      if (!app.on.role) return;
      app.on.role = null;
      showMsg('연결하지 못했어요', msg, () => showScreen('s-online'));
    };
    Net.onCode = null; Net.onOpen = null;
  }

  function hostRoom() {
    app.on = { role: 'host', oppChar: null, mine: false, theirs: false, court: prefs.court, format: prefs.format };
    openLobby('host');
    wireNet();
    Net.onCode = code => {
      $('#lobby-title').textContent = '방 코드';
      const c = $('#lobby-code'); c.textContent = code; c.hidden = false;
      $('#lobby-share').hidden = false;
      $('#lobby-text').textContent = '친구에게 이 코드를 알려주세요. 친구가 들어오면 바로 시작해요.';
    };
    Net.onOpen = () => { $('#lobby-text').textContent = '친구가 들어왔어요! 곧 시작합니다.'; };
    Net.host();
  }

  function joinRoom(code) {
    app.on = { role: 'guest', oppChar: null, mine: false, theirs: false, court: 'hard', format: 'short' };
    openLobby('guest', code);
    wireNet();
    Net.onOpen = () => {
      $('#lobby-text').textContent = '방을 찾았어요! 곧 시작합니다.';
      Net.send({ t: 'hello', v: 1, char: prefs.char });
    };
    Net.join(code);
  }

  function hostStart() {
    const server = Math.random() < 0.5 ? 0 : 1;
    Net.send({ t: 'start', court: app.on.court, format: app.on.format, char: prefs.char, server });
    startOnline(server);
  }

  function startOnline(firstServer) {
    app.on.mine = false; app.on.theirs = false;
    startMatch({
      mode: 'online', chars: [MG.charById(prefs.char), MG.charById(app.on.oppChar)], ctrl: ['human', 'remote'],
      surface: app.on.court, format: app.on.format, firstServer,
    });
  }

  function onNetMsg(m) {
    switch (m.t) {
      case 'hello':
        if (app.on.role === 'host' && !app.on.oppChar) { app.on.oppChar = m.char; hostStart(); }
        break;
      case 'start':
        if (app.on.role === 'guest') {
          app.on.oppChar = m.char; app.on.court = m.court; app.on.format = m.format;
          startOnline(1 - m.server);
        }
        break;
      case 'rematch':
        app.on.theirs = true; updateRematchNote(); tryRematch();
        break;
      case 'bye': onNetLost(); break;
      default:
        if (app.match && app.mode === 'online') app.match.onNet(m);
    }
  }

  function tryRematch() {
    if (app.on.role === 'host' && app.on.mine && app.on.theirs) hostStart();
  }

  function updateRematchNote() {
    if (app.mode !== 'online' || $('#s-result').hidden && app.match && app.match.state !== 'over') return;
    const base = app.match ? `가장 긴 랠리 ${app.match.maxRally}타` : '';
    let extra = '';
    if (app.on.mine && !app.on.theirs) extra = ' · 상대의 대답을 기다리는 중';
    else if (!app.on.mine && app.on.theirs) extra = ' · 상대가 한 판 더 하자고 해요!';
    $('#result-note').textContent = base + extra;
  }

  function leaveOnline() {
    if (!app.on.role) return;
    app.on.role = null;
    Net.close();
  }

  function onNetLost() {
    if (!app.on.role) return;
    app.on.role = null;
    Net.teardown();
    I.setActive(false);
    hideModals();
    showMsg('연결이 끊어졌어요', '상대가 나갔거나 인터넷 연결이 불안정해요.', goTitle);
  }

  // ───────── 일시정지 / 조작법 ─────────
  function canPause() {
    return app.match && app.mode !== 'attract' && app.match.state !== 'over' && $('#m-msg').hidden;
  }

  function openPause() {
    if (!canPause() || !$('#m-pause').hidden) return;
    const online = app.mode === 'online';
    if (!online) app.paused = true;
    I.setActive(false);
    $('#pause-note').textContent = online ? '온라인 대전은 멈추지 않아요. 상대가 기다리고 있어요!' : '준비되면 계속하기를 눌러 주세요.';
    $('#m-pause').hidden = false;
  }

  function closePause() {
    $('#m-pause').hidden = true;
    app.paused = false;
    if (app.match && app.mode !== 'attract' && app.match.state !== 'over') I.setActive(true);
  }

  function quitMatch() {
    A.click();
    if (app.mode === 'online') leaveOnline();
    goTitle();
  }

  function openHelp(from) {
    app.helpFrom = from;
    $('#m-help').hidden = false;
    $('#m-help .panel-body').scrollTop = 0;
  }

  // ───────── 메인 루프 ─────────
  function frame(ts) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0, (ts - app.last) / 1000 || 0));
    app.last = ts;
    const m = app.match;
    if (!m) return;
    if (!app.paused) {
      const inp = I.poll();
      app.acc += dt;
      let stepped = false;
      while (app.acc >= MG.C.DT) {
        m.step(MG.C.DT, inp);
        if (!stepped) { I.clearEdges(); stepped = true; }
        app.acc -= MG.C.DT;
        if (m.events.length) onEvents(m);
        if (app.match !== m) return;
      }
      if (app.mode === 'online') {
        app.pingT -= dt;
        if (app.pingT <= 0) { app.pingT = 1; $('#ping').textContent = Net.rtt ? `${Net.rtt}ms` : '연결됨'; }
      }
    }
    // 조준 모드일 때 조이스틱 색을 바꿔 지금 입력이 조준임을 알린다
    const aiming = !!(app.view.showAim && m.players[0].aiming);
    if (aiming !== app.aimOn) { app.aimOn = aiming; $('#stick-base').classList.toggle('aim', aiming); }
    app.r.draw(m, app.paused ? 0 : dt, app.view);
  }

  // ───────── 초기화 ─────────
  function init() {
    app.r = new MG.Renderer($('#cv'));
    I.init({
      stickZone: $('#stick-zone'), stickBase: $('#stick-base'), stickKnob: $('#stick-knob'),
      shotBtns: $$('#shots .shot'),
    });
    I.onTouchSeen = layout;
    I.onAnyKey = e => {
      A.unlock();
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (!$('#m-help').hidden) { $('#m-help').hidden = true; return; }
        if (!$('#m-pause').hidden) closePause(); else openPause();
      }
    };
    window.addEventListener('pointerdown', () => A.unlock(), { capture: true });
    window.addEventListener('resize', layout);
    document.addEventListener('visibilitychange', () => { if (document.hidden && app.mode !== 'online') openPause(); });
    window.addEventListener('pagehide', () => { if (app.on.role) Net.close(); });

    $$('[data-go]').forEach(b => b.addEventListener('click', () => {
      A.click();
      const go = b.dataset.go;
      if (go === 'online') showScreen('s-online');
      else if (go === 'help') openHelp('title');
      else openSetup(go);
    }));
    $$('[data-back]').forEach(b => b.addEventListener('click', () => {
      A.click();
      const m = app.setupMode;
      if (b.closest('#s-setup') && (m === 'host' || m === 'join')) showScreen('s-online');
      else showScreen('s-title');
    }));
    $('#setup-go').addEventListener('click', setupGo);
    $('#opt-sound').addEventListener('click', toggleSound);
    $('#btn-sound').addEventListener('click', toggleSound);
    $('#opt-voice').addEventListener('click', () => { prefs.voice = !prefs.voice; savePrefs(); syncSound(); A.click(); });
    $('#btn-pause').addEventListener('click', () => { A.click(); openPause(); });
    $('#pause-resume').addEventListener('click', () => { A.click(); closePause(); });
    $('#pause-help').addEventListener('click', () => { A.click(); openHelp('pause'); });
    $('#pause-quit').addEventListener('click', quitMatch);
    $('#help-close').addEventListener('click', () => { A.click(); $('#m-help').hidden = true; });
    $('#result-again').addEventListener('click', resultAgain);
    $('#result-menu').addEventListener('click', resultMenu);
    $('#bracket-go').addEventListener('click', bracketGo);
    $('#bracket-quit').addEventListener('click', () => { A.click(); goTitle(); });
    $('#lobby-cancel').addEventListener('click', () => { A.click(); leaveOnline(); showScreen('s-online'); });
    const flash = (btn, text) => { const old = btn.textContent; btn.textContent = text; setTimeout(() => { btn.textContent = old; }, 1300); };
    const copy = (btn, text) => {
      A.click();
      try { navigator.clipboard.writeText(text).then(() => flash(btn, '복사했어요'), () => flash(btn, '복사 실패')); }
      catch (e) { flash(btn, '복사 실패'); }
    };
    $('#lobby-copy').addEventListener('click', e => copy(e.currentTarget, Net.code));
    $('#lobby-link').addEventListener('click', e => copy(e.currentTarget, location.href.split('#')[0] + '#join-' + Net.code));

    syncSound();
    goTitle();
    const h = /^#join-([A-Za-z0-9]{5})$/.exec(location.hash || '');
    if (h) openSetup('join', Net.normalize(h[1]));
    requestAnimationFrame(frame);
  }

  window.MGApp = app;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

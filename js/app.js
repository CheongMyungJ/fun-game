/* 앱 컨트롤러: 메뉴 화면, 경기 진행 루프, 점수판/콜, 토너먼트, 온라인 방(선수·관전) */
(function () {
  'use strict';
  const MG = window.MG, A = MG.Audio, I = MG.Input, Net = MG.Net, Meta = MG.Meta;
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
  const fin = Number.isFinite;

  // ───────── 저장되는 설정 ─────────
  const KEY = 'mg-tennis-v1';
  const prefs = {
    sound: true, voice: true, char: 'dog', opp: 'random', partner: 'random', diff: 'normal',
    opp2: 'random', diffP: '', diff2: '', // 복식: 두 번째 상대, 파트너와 두 번째 상대의 난이도
    court: 'hard', format: 'short', kind: 'singles', nick: '', trophies: 0,
    pcShot: '',     // PC에서 샷을 치는 손: 'key' 키보드 | 'mouse' 마우스로 밀어서 치기(쓰는 대로 따라간다)
    landing: true,  // 상대 공이 떨어질 자리 표시(AI 대전·토너먼트)
    vib: true,      // 잘 맞은 타구에 손끝 진동(지원하는 기기만)
    roomLand: 'on', // 내가 방을 만들 때의 방 설정(온라인은 방장이 정한 대로 모두가 따른다)
    roomSp: 'off',  // 방 설정: 필살기를 쓰는 방인가
    netSp: '',      // 필살기를 쓰는 방에서 내가 고른 필살기
  };
  try { Object.assign(prefs, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { /* 저장소 없음 */ }
  if (!MG.KINDS[prefs.kind]) prefs.kind = 'singles';
  if (!MG.DIFFS[prefs.diff]) prefs.diff = 'normal';
  // 따로 고른 적이 없는 컴퓨터는 기본 난이도를 따른다
  if (!MG.DIFFS[prefs.diffP]) prefs.diffP = prefs.diff;
  if (!MG.DIFFS[prefs.diff2]) prefs.diff2 = prefs.diff;
  // 예전의 '버튼 5개 / 버튼 하나' 설정은 없어졌다. 마우스로 치던 사람에게는 마우스 안내를 그대로 보여 준다
  if (prefs.pcShot !== 'mouse' && prefs.pcShot !== 'key') prefs.pcShot = prefs.ctrl === 'one' ? 'mouse' : 'key';
  delete prefs.ctrl;
  prefs.landing = prefs.landing !== false;
  if (prefs.roomLand !== 'off') prefs.roomLand = 'on';
  if (prefs.roomSp !== 'on') prefs.roomSp = 'off';
  function savePrefs() { try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch (e) { /* noop */ } }

  // 닉네임은 화면에 그대로 찍히므로 길이와 글자를 제한한다
  function cleanNick(s) {
    return Array.from(String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]/g, '').trim()).slice(0, 6).join('');
  }
  // 기본 캐릭터의 id, 또는 직접 만든 모습('c:종:털색')만 받아들인다
  const okChar = id => {
    if (MG.CHARS.some(c => c.id === id)) return id;
    const c = /^c:([a-z]+):(\d{1,2})$/.exec(typeof id === 'string' ? id : '');
    if (c && MG.CHARS.some(x => x.id === c[1]) && +c[2] < MG.FURS.length) return 'c:' + c[1] + ':' + (+c[2]);
    return MG.CHARS[0].id;
  };
  // 스토리에서 키운 내 캐릭터('me'): AI 대전·토너먼트에서는 키운 그대로, 온라인에서는 모습과 능력치를 가져간다(netGrown)
  const hasMe = () => !!MG.Story.myChar();
  const mineId = () => (prefs.char === 'me' ? (hasMe() ? 'me' : MG.CHARS[0].id) : okChar(prefs.char));
  const netChar = () => (prefs.char === 'me' ? (MG.Story.lookId() || MG.CHARS[0].id) : okChar(prefs.char));
  const okDiff = k => (MG.DIFFS[k] ? k : 'normal');
  const diffLevel = k => MG.DIFFS[okDiff(k)].level;
  const myNick = () => cleanNick(prefs.nick) || (prefs.char === 'me' && hasMe() ? cleanNick(MG.Story.myChar().name) : '');

  /* 온라인에 들고 가는 것. 키운 캐릭터를 고르면 모습에 더해 능력치(장비가 올려 주는 몫까지), 레벨, 장비의 색을 보낸다.
     장비·투어의 특수 효과(체력, 타이밍 등)는 서로 맞출 수 없어서 온라인에서는 쓰지 않는다.
     남이 보낸 값은 모두 여기 있는 ok* 로 걸러서 쓴다. */
  const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  const ST_LO = 1, ST_HI = 6.2; // 능력치 하나가 가질 수 있는 범위(가장 좋은 장비를 다 낀 만렙이 6.0)
  const okStats = a => (Array.isArray(a) && a.length >= 3 && a.slice(0, 3).every(fin)
    ? a.slice(0, 3).map(v => Math.round(MG.clamp(v, ST_LO, ST_HI) * 100) / 100) : null);
  const okHex = v => (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v : '');
  const okGear = a => (Array.isArray(a) && a.length >= 3 && a.slice(0, 3).some(okHex) ? a.slice(0, 3).map(okHex) : null);
  const okLv = v => (Number.isInteger(v) && v >= 1 && v <= 99 ? v : 0);
  const okSp = id => (own(MG.SPECIALS, id) ? id : '');
  const baseStats = id => { const c = MG.charById(okChar(id)); return [c.spd, c.pow, c.ctl]; };
  const statSum = a => a[0] + a[1] + a[2];
  // 그 동물이 원래 쓰는 필살기(스토리의 보스들이 쓰는 것)
  const sigSp = id => { const c = MG.charById(okChar(id)), b = MG.STORY.BOSS[c.sp || c.id]; return (b && okSp(b.sp)) || 'focus'; };
  function netGrown() {
    if (prefs.char !== 'me' || !hasMe()) return null;
    const c = MG.Story.myChar();
    return { st: okStats([c.spd, c.pow, c.ctl]), lv: okLv(c.lv), eq: okGear([c.racket, c.shoe, c.band]) };
  }
  // 방장이 알려 준 자리 정보 → 대기실에 그리고 경기에 내보낼 캐릭터(맞춘 능력치, 장비의 색, 꾸미기, 필살기를 쓰는 방이면 필살기)
  function slotChar(s, skill) {
    const ch = Object.assign({}, MG.charById(okChar(s.char)), { special: skill ? okSp(s.sp) || null : null });
    const st = okStats(s.st), eq = s.kind === 'human' ? okGear(s.eq) : null;
    if (st) { ch.spd = st[0]; ch.pow = st[1]; ch.ctl = st[2]; }
    if (eq) { ch.racket = eq[0] || null; ch.shoe = eq[1] || null; ch.band = eq[2] || null; }
    return Meta.dress(ch, s.kind === 'human' ? Meta.parseWear(s.w) : null);
  }
  // 필살기를 쓰는 방에서 내 필살기: 고른 것 → 키운 캐릭터가 끼고 있는 것 → 그 동물의 필살기
  const mySp = () => okSp(prefs.netSp) || (prefs.char === 'me' && hasMe() ? okSp(MG.Story.myChar().special) : '') || sigSp(netChar());

  const app = {
    r: null, match: null, mode: 'attract', cfg: null, spectate: false,
    paused: false, acc: 0, last: 0,
    view: { showAim: false, showLanding: false, showMe: false, showNames: false, spectate: false },
    setupMode: 'ai', tour: null, tourDone: false,
    on: { role: null, slot: -1, room: null, asked: false, left: '' }, // 온라인: 내 역할과 방장이 알려 준 방 상태
    room: null,                                                      // 방장만: 방의 원본 상태
    timers: [], sb: null, serveHints: 0, rallyHints: 0, teamHints: 0, swipeHints: 0, pingT: 0, helpFrom: null,
    hitStop: 0,                              // 잘 맞은 타구에 경기가 아주 잠깐 멈칫한다(초)
    lateRun: 0, lateHints: 0, tiredHints: 0, // 타이밍·체력 안내를 몇 번 했는지
    scouted: false,                          // 이번 경기에서 상대의 버릇을 알려 주었는가
  };
  const canVib = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
  function buzz(ms) { if (canVib && prefs.vib && !app.spectate) try { navigator.vibrate(ms); } catch (e) { /* noop */ } }

  function later(fn, ms) { const id = setTimeout(fn, ms); app.timers.push(id); return id; }
  function clearTimers() { app.timers.forEach(clearTimeout); app.timers.length = 0; MG.Hawk.hide(); }

  // ───────── 화면 전환 ─────────
  function showScreen(id) {
    $$('.screen').forEach(s => { s.hidden = s.id !== id; });
    $('#chat-toasts').classList.toggle('menu', !!id); // 메뉴 화면에서는 채팅 알림을 화면 위쪽 가운데로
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
    const mine = playing && !app.spectate;
    const touch = mine && isTouch();
    $('#touch').hidden = !touch;
    $('#keys').hidden = !mine || touch;
    $('#hud').classList.toggle('touch', !!touch);
    const W = window.innerWidth, H = window.innerHeight;
    const top = H < 480 ? 56 : (playing ? 92 : 60);
    if (app.r) app.r.setPads(top, touch ? (W < H ? 170 : 40) : (playing ? 30 : 16));
  }

  /* 끌기가 화면 전체의 스크롤로 넘어가지 않게 막는다.
     이 화면은 통째로는 스크롤되지 않지만, 목록 끝에서 더 끌거나 스크롤할 것이 없는 곳을 끌면 브라우저는 남은 움직임을
     화면 전체(와 브라우저를 품은 앱)에 넘긴다. 카카오톡 같은 앱 안 브라우저는 그것을 받아 화면을 통째로 밀어 올리고,
     그 상태로 경기에 들어가면 위쪽이 잘린다. 그래서 손가락이 움직이기 시작할 때, 그 방향으로 실제로 움직일 목록이
     없으면 그 끌기를 스크롤로 만들지 않는다(누르기와 게임 조작은 그대로다) */
  function guardPan() {
    const scrolls = v => v === 'auto' || v === 'scroll';
    // el 과 그 조상 가운데, 이 방향으로 더 움직일 수 있는 스크롤 칸이 있는가
    const canPan = (el, dx, dy) => {
      const vert = Math.abs(dy) >= Math.abs(dx);
      for (let e = el; e && e.nodeType === 1 && e !== document.body && e !== document.documentElement; e = e.parentElement) {
        if (!vert && (e.tagName === 'INPUT' || e.tagName === 'TEXTAREA')) return true; // 긴 글을 옆으로 넘겨 보는 것은 둔다
        const cs = getComputedStyle(e);
        if (vert) {
          if (scrolls(cs.overflowY) && e.scrollHeight > e.clientHeight + 1 && (dy > 0 ? e.scrollTop > 0 : e.scrollTop + e.clientHeight < e.scrollHeight - 1)) return true;
        } else if (scrolls(cs.overflowX) && e.scrollWidth > e.clientWidth + 1 && (dx > 0 ? e.scrollLeft > 0 : e.scrollLeft + e.clientWidth < e.scrollWidth - 1)) return true;
      }
      return false;
    };
    let pan = null;
    document.addEventListener('touchstart', e => {
      const t = e.touches[0];
      pan = e.touches.length === 1 ? { x: t.clientX, y: t.clientY, el: e.target, ok: null } : { ok: false };
    }, { capture: true, passive: true });
    document.addEventListener('touchmove', e => {
      if (!pan || !e.cancelable) return;
      if (pan.ok === null) {
        const t = e.touches[0], dx = t.clientX - pan.x, dy = t.clientY - pan.y;
        if (Math.abs(dx) + Math.abs(dy) < 3) return; // 아직 방향을 알 수 없다
        pan.ok = canPan(pan.el, dx, dy);
      }
      if (!pan.ok) e.preventDefault();
    }, { capture: true, passive: false });
    const end = e => { if (!e.touches.length) pan = null; };
    document.addEventListener('touchend', end, { capture: true, passive: true });
    document.addEventListener('touchcancel', end, { capture: true, passive: true });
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
    const v = $('#opt-vib');
    v.hidden = !canVib; v.setAttribute('aria-pressed', String(prefs.vib !== false));
  }
  function toggleSound() { prefs.sound = !prefs.sound; savePrefs(); syncSound(); if (prefs.sound) A.click(); }

  // ───────── 낙하지점 표시 ─────────
  // 온라인 경기는 방 설정을, 그 밖에는 내 설정을 따른다
  const ONOFF = { on: { name: '켜기', desc: '흰 원으로 보여요' }, off: { name: '끄기', desc: '더 어려워요' } };
  const SPMODE = { off: { name: '없음', desc: '기본 규칙' }, on: { name: '쓰기', desc: '각자 하나씩 골라요' } };
  const inRoomMatch = () => !!app.match && app.mode === 'online';
  // 스토리의 도전 가운데에는 낙하지점을 숨기는 것이 조건인 경기가 있다
  const storyNoLand = () => !!app.match && app.mode === 'story' && !!app.cfg.noLand;
  const landOn = () => (inRoomMatch() ? app.cfg.landing !== false : storyNoLand() ? false : prefs.landing);
  function syncLand() {
    const on = landOn(), room = inRoomMatch(), fixed = room || storyNoLand();
    $('#opt-land').setAttribute('aria-pressed', String(prefs.landing));
    $('#pause-land-label').textContent = room ? '낙하지점 표시 · 방 설정' : fixed ? '낙하지점 표시 · 도전 조건' : '낙하지점 표시';
    $$('#pause-land [data-land]').forEach(b => {
      b.setAttribute('aria-pressed', String((b.dataset.land === 'on') === on));
      b.disabled = fixed;
    });
    if (app.view) app.view.showLanding = !!app.view.showMe && on;
  }
  function setLand(on) {
    if (inRoomMatch() || storyNoLand()) return; // 방 설정과 도전 조건은 경기 중에 바꿀 수 없다
    prefs.landing = !!on;
    savePrefs(); syncLand(); A.select();
  }

  // ───────── PC의 샷 안내 ─────────
  // PC에서는 마우스(밀어서 치기)와 키보드 둘 다 쓸 수 있다. 안내는 마지막으로 쓴 쪽에 맞춘다
  function syncPc() {
    const v = I.lastShot;
    if ((v === 'key' || v === 'mouse') && v !== prefs.pcShot) { prefs.pcShot = v; savePrefs(); }
    $('#keys').classList.toggle('mouse', prefs.pcShot === 'mouse');
  }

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
    if (opts && opts.me && hasMe()) { const c = MG.Story.myChar(); add('me', c.name, c); wrap.classList.add('nine'); }
    MG.CHARS.forEach(c => add(c.id, c.name, c));
    wrap._paint = () => cards.forEach(b => { if (b._cv) MG.drawPortrait(b._cv, b._ch, opts && opts.outfit); });
    return wrap;
  }

  function statBar(n, cls) {
    const b = el('span', { class: 'bar ' + cls });
    for (let i = 1; i <= 5; i++) b.append(el('i', { class: i <= n ? 'f' : '' }));
    return b;
  }

  // note: 캐릭터 설명 대신 보여 줄 한 줄(스토리에서 키운 캐릭터)
  function charDetail(ch, note) {
    const r = v => Math.round(v);
    return el('div', { class: 'detail' }, [
      el('div', { class: 'who' }, [el('b', { text: ch.name }), el('span', { text: note || `${ch.species} · ${ch.tag}` })]),
      el('div', { class: 'bars' }, [
        el('span', { text: '스피드' }), statBar(r(ch.spd), 'b1'),
        el('span', { text: '파워' }), statBar(r(ch.pow), 'b2'),
        el('span', { text: '컨트롤' }), statBar(r(ch.ctl), 'b3'),
      ]),
    ]);
  }

  function segField(label, key, items, swatch, onChange) {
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
        if (onChange) onChange(k);
      });
      btns.push(b); seg.append(b);
    });
    return el('div', { class: 'field' }, [el('span', { class: 'label', text: label }), seg]);
  }

  function openSetup(mode, code) {
    app.setupMode = mode;
    $('#setup-title').textContent = { ai: 'AI 대전', tour: '토너먼트', host: '방 만들기', join: '코드로 참가' }[mode];
    $('#setup-go').textContent = { ai: '경기 시작', tour: '대진표 보기', host: '방 만들기', join: '선수로 참가' }[mode];
    $('#setup-alt').hidden = mode !== 'join';
    const body = $('#setup-body');
    body.textContent = '';
    const painters = [];
    const online = mode === 'host' || mode === 'join';
    let kindChanged = null;

    if (mode === 'join') {
      const inp = el('input', { id: 'join-code', class: 'code-input', type: 'text', maxlength: 5, autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', placeholder: 'ABCDE', inputmode: 'text' });
      inp.value = code || '';
      inp.addEventListener('input', () => { inp.value = Net.normalize(inp.value); });
      body.append(el('div', { class: 'field' }, [el('label', { for: 'join-code', text: '방 코드 5자리' }), inp]));
    }
    if (mode === 'ai' || mode === 'host') {
      body.append(segField('경기 방식', 'kind', MG.KINDS, false, k => { if (kindChanged) kindChanged(k); }));
    }
    if (online) {
      const nick = el('input', { id: 'nick', class: 'text-input', type: 'text', maxlength: 6, autocomplete: 'off', spellcheck: 'false', placeholder: MG.charById(mineId()).name });
      nick.value = cleanNick(prefs.nick);
      nick.addEventListener('input', () => { prefs.nick = cleanNick(nick.value); savePrefs(); });
      body.append(el('div', { class: 'field' }, [el('label', { for: 'nick', text: '닉네임 · 비워 두면 캐릭터 이름' }), nick]));
    }

    const detailBox = el('div');
    const setDetail = id => {
      detailBox.textContent = '';
      if (id === 'me') {
        // 키운 캐릭터는 온라인에서도 키운 능력치 그대로 나간다. 대신 방의 모든 선수가 가장 높은 선수에 맞춰 올라간다
        const c = MG.charById('me');
        const sk = c.special ? MG.SPECIALS[c.special].name : '필살기 없음';
        detailBox.append(charDetail(c, online ? `${c.species} · ${c.tag} · 키운 능력치 그대로` : `${c.species} · ${c.tag} · ${sk}`));
        if (online) detailBox.append(el('p', { class: 'scout', text: '키운 캐릭터가 방에 있으면, 모든 선수의 능력치가 가장 높은 선수에 맞춰 함께 올라가요. 장비의 특수 효과는 온라인에서 쓰지 않아요.' }));
      } else detailBox.append(charDetail(MG.charById(id)));
      const n = $('#nick'); if (n) n.placeholder = MG.charById(id).name;
    };
    const mine = charCards(mineId(), id => { prefs.char = id; savePrefs(); setDetail(id); }, { me: true });
    painters.push(mine._paint);
    setDetail(mineId());
    body.append(el('div', { class: 'field' }, [el('span', { class: 'label', text: '내 캐릭터' }), mine, detailBox]));

    if (mode === 'ai') {
      // 컴퓨터 선수마다 캐릭터와 난이도를 따로 고른다
      const aiField = (label, charKey, diffKey, outfit) => {
        // 고른 선수의 버릇과(상대라면) 공략법을 한 줄로 보여 준다
        const scout = el('p', { class: 'scout' });
        const setScout = id => {
          const st = MG.STYLES[id];
          scout.hidden = !st;
          if (st) scout.textContent = outfit === MG.OUTFITS[1] ? `${st.play} · 공략: ${st.tip}` : st.play;
        };
        const cards = charCards(prefs[charKey], id => { prefs[charKey] = id; savePrefs(); setScout(id); }, { random: true, mini: true, outfit });
        painters.push(cards._paint);
        setScout(prefs[charKey]);
        const lv = segField('난이도', diffKey, MG.DIFFS);
        lv.classList.add('sub');
        const lab = el('span', { class: 'label', text: label });
        const f = el('div', { class: 'field ai-field' }, [lab, cards, scout, lv]);
        f._paint = cards._paint; f._label = lab;
        return f;
      };
      const partner = aiField('파트너 (컴퓨터)', 'partner', 'diffP', MG.OUTFITS[0]);
      const opp = aiField('상대', 'opp', 'diff', MG.OUTFITS[1]);
      const opp2 = aiField('상대 2', 'opp2', 'diff2', MG.OUTFITS[1]);
      kindChanged = k => {
        const dbl = k === 'doubles';
        partner.hidden = opp2.hidden = !dbl;
        opp._label.textContent = dbl ? '상대 1' : '상대';
        if (dbl) requestAnimationFrame(() => { partner._paint(); opp2._paint(); });
      };
      kindChanged(prefs.kind);
      body.append(partner, opp, opp2);
    }
    const row = el('div', { class: 'fields-row' });
    if (mode === 'tour') row.append(segField('난이도', 'diff', MG.DIFFS));
    if (mode === 'ai' || mode === 'host') row.append(segField('코트', 'court', MG.SURFACES, true));
    if (mode !== 'join') row.append(segField('경기 길이', 'format', MG.FORMATS));
    if (mode === 'host') row.append(segField('빈 자리를 채울 컴퓨터', 'diff', MG.DIFFS));
    if (mode === 'host') row.append(segField('낙하지점 표시 (방 설정)', 'roomLand', ONOFF));
    if (mode === 'host') row.append(segField('필살기 (방 설정)', 'roomSp', SPMODE));
    if (row.children.length) body.append(row);
    if (mode === 'tour') body.append(el('p', { class: 'lead', text: '세 번 이기면 우승! 코트는 8강 하드, 준결승 클레이, 결승 잔디로 바뀌어요.' }));
    if (mode === 'host') body.append(el('p', { class: 'lead', text: '방을 만들면 코드가 나와요. 친구들은 그 코드로 선수나 관전자로 들어올 수 있어요. 컴퓨터 난이도는 대기실에서 자리마다 따로 바꿀 수 있어요. 필살기를 쓰는 방에서는 대기실에서 각자 필살기를 하나씩 골라요.' }));
    if (mode === 'join') body.append(el('p', { class: 'lead', text: '코트와 경기 방식은 방을 만든 친구가 정해요. 관전하기로 들어가면 경기를 구경만 해요.' }));

    showScreen('s-setup');
    body.scrollTop = 0;
    requestAnimationFrame(() => painters.forEach(p => p()));
  }

  function setupGo(watch) {
    A.click();
    const m = app.setupMode;
    if (m === 'ai') {
      const me = MG.charById(mineId());
      const used = new Set([me.id]);
      const pool = shuffle(MG.CHARS);
      // 직접 고른 캐릭터는 그대로, 랜덤이면 아직 안 나온 캐릭터에서 뽑는다
      const take = id => {
        const c = id !== 'random' ? MG.charById(id) : (pool.find(x => !used.has(x.id)) || pick(MG.CHARS));
        used.add(c.id);
        return c;
      };
      const lv = k => diffLevel(prefs[k]);
      const base = { mode: 'ai', surface: prefs.court, format: prefs.format, firstServer: Math.random() < 0.5 ? 0 : 1 };
      if (prefs.kind === 'doubles') {
        const opp1 = take(prefs.opp), partner = take(prefs.partner), opp2 = take(prefs.opp2);
        startMatch(Object.assign(base, { chars: [me, opp1, partner, opp2], ctrl: ['human', 'ai', 'ai', 'ai'], aiLevel: [0, lv('diff'), lv('diffP'), lv('diff2')] }));
      } else {
        startMatch(Object.assign(base, { chars: [me, take(prefs.opp)], ctrl: ['human', 'ai'], aiLevel: [0, lv('diff')] }));
      }
    } else if (m === 'tour') {
      newTour(); openBracket();
    } else if (m === 'host') {
      hostRoom();
    } else {
      const code = Net.normalize($('#join-code').value);
      if (code.length < 5) { showMsg('방 코드를 확인해 주세요', '친구가 알려준 코드 5자리를 모두 입력해 주세요.'); return; }
      joinRoom(code, watch === true);
    }
  }

  // ───────── 경기 시작/종료 ─────────
  function startMatch(cfg) {
    clearTimers();
    A.stopVoice();
    app.cfg = cfg; app.mode = cfg.mode;
    const online = cfg.mode === 'online';
    app.spectate = !!cfg.spectate;
    // 혼자 하는 경기에서는 내 캐릭터가 기록실에서 고른 차림으로 나온다(온라인은 방에서 받은 차림 그대로)
    if (cfg.mode !== 'attract' && !online && !app.spectate) cfg.chars = cfg.chars.map((c, i) => (i === 0 ? Meta.dress(c) : c));
    app.match = new (cfg.mode === 'drill' ? MG.Drill : MG.Match)({
      kind: cfg.drill, short: cfg.short,
      chars: cfg.chars, ctrl: cfg.ctrl, names: cfg.names, surface: cfg.surface, format: cfg.format,
      firstServer: cfg.firstServer, aiLevel: cfg.aiLevel, online,
      start: cfg.start, oneServe: cfg.oneServe, gauge: cfg.gauge, fixServer: cfg.fixServer, // 스토리의 도전 조건
      host: cfg.host, vslot: cfg.vslot, humanRemote: cfg.humanRemote, send: cfg.send || null,
      review: cfg.mode !== 'attract', // 타이틀 뒤에서 도는 시범 경기에는 판독 화면이 없다
    });
    const m = app.match;
    app.paused = false; app.acc = 0; app.slowOn = false;
    app.hitStop = 0; app.lateRun = 0; app.scouted = cfg.mode === 'drill';
    const playing = cfg.mode !== 'attract';
    const mine = playing && !app.spectate;
    if (mine) Meta.begin(); else Meta.abort();
    app.view = {
      showAim: mine, showLanding: mine && landOn(), showMe: mine,
      showNames: playing && (app.spectate || online || m.doubles), spectate: app.spectate, tense: 0,
    };
    $('#rally').hidden = true;
    A.crowdLevel(0);
    $('#hud').hidden = !playing;
    $('#ping').hidden = !online;
    $('#hud').classList.toggle('net', online);
    $('#watch-tag').hidden = !app.spectate;
    syncChatBtns();
    $('#stake').hidden = true; $('#callout').hidden = true; $('#hint').hidden = true;
    $('#goal').hidden = true; $('#sp-flash').hidden = true;
    buildSp(m, mine);
    I.setActive(mine);
    layout();
    // 키 안내는 처음 30초만 보여준다 (일시정지 → 조작법에서 다시 볼 수 있다)
    $('#keys').classList.remove('fade');
    if (mine) later(() => $('#keys').classList.add('fade'), 30000);
    if (playing) {
      showScreen(null); hideModals();
      buildBoard(m);
      const f = MG.formatOf(cfg.format), s = MG.surfaceOf(cfg.surface);
      if (cfg.intro) callout(cfg.intro.main, cfg.intro.sub, '', 2400);
      else callout(app.spectate ? '관전 시작!' : '경기 시작!', `${m.teamName(0)} vs ${m.teamName(1)} · ${s.name} 코트 · ${f.desc}${landOn() ? '' : ' · 낙하지점 숨김'}`, '', 1600);
      A.jingle('start');
      if (online) updatePing();
    }
  }

  function startAttract() {
    const cs = shuffle(MG.CHARS), n = Math.random() < 0.4 ? 4 : 2;
    startMatch({
      mode: 'attract', chars: cs.slice(0, n), ctrl: cs.slice(0, n).map(() => 'ai'), aiLevel: cs.slice(0, n).map(() => 0.7),
      surface: pick(['hard', 'clay', 'grass']), format: 'short', firstServer: 0,
    });
  }

  function goTitle() {
    leaveOnline();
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

  // ───────── 필살기 게이지 ─────────
  // 내 게이지는 필살기 버튼에, 상대(와 파트너)의 게이지는 화면 오른쪽 위에 보여 준다
  let spUi = null, spFlashT = 0;
  function buildSp(m, mine) {
    // 관전 중에는 모든 선수의 게이지를 오른쪽 위에 보여 준다
    const watch = app.mode === 'online' && app.spectate;
    const me = m.players[0], on = (mine || watch) && m.gaugeOn;
    const btn = $('#sp-btn'), box = $('#sp-opp');
    box.textContent = '';
    spUi = on ? { st: '', g: -1, rows: [], hinted: false, mine } : null;
    $('#st-hud').hidden = !on && app.mode !== 'story';
    btn.hidden = !(on && mine && me.sp);
    if (!on) return;
    if (mine && me.sp) {
      const S = MG.SPECIALS[me.sp];
      $('#sp-name').textContent = S.name;
      btn.style.setProperty('--c', S.color);
      btn.className = '';
    }
    for (const p of m.players) {
      if ((mine && p.idx === 0) || !p.sp) continue;
      const S = MG.SPECIALS[p.sp], bar = el('i');
      const row = el('div', { class: 'spo', style: `--c:${S.color}` }, [el('span', { text: `${m.names[p.idx]} · ${S.name}` }), el('span', { class: 'gz' }, [bar])]);
      box.append(row);
      spUi.rows.push({ p, row, bar, g: -1, full: false });
    }
  }
  function updateSp(m) {
    const u = spUi;
    if (!u) return;
    const me = m.players[0];
    if (u.mine && me.sp) {
      const btn = $('#sp-btn');
      const st = me.buff ? 'buff' : me.spArmed ? 'armed' : me.gauge >= 1 ? 'full' : '';
      const g = me.buff ? me.buff.t / me.buff.dur : me.gauge;
      if (st !== u.st) { u.st = st; btn.className = st; }
      if (Math.abs(g - u.g) > 0.004) { u.g = g; btn.style.setProperty('--g', g.toFixed(3)); }
    }
    for (const r of u.rows) {
      const p = r.p, full = p.gauge >= 1 || p.spArmed || !!p.buff;
      const g = p.buff ? p.buff.t / p.buff.dur : full ? 1 : p.gauge;
      if (Math.abs(g - r.g) > 0.004) { r.g = g; r.bar.style.width = Math.round(g * 100) + '%'; }
      if (full !== r.full) { r.full = full; r.row.classList.toggle('full', full); }
    }
  }
  function onSpecial(m, e) {
    const S = MG.SPECIALS[e.id];
    if (!S) return;
    const mine = m.players[e.p].team === 0;
    hideHint();
    const f = $('#sp-flash');
    f.textContent = '';
    f.append(S.name, el('small', { text: m.names[e.p] + (S.kind === 'buff' ? ' · 발동!' : ' · 다음 샷에 실려요') }));
    f.style.setProperty('--c', S.color);
    f.hidden = true; void f.offsetWidth; f.hidden = false; // 연달아 나와도 애니메이션이 다시 돈다
    clearTimeout(spFlashT);
    spFlashT = setTimeout(() => { f.hidden = true; }, 1300);
    A.special(mine);
  }

  // 화면에 띄우는 팀 이름: 단식은 선수 이름, 복식은 우리 팀/상대 팀, 관전 중에는 선수 이름 그대로
  function label(t) {
    const m = app.match;
    if (app.spectate) return m.teamName(t);
    if (m.doubles) return t === 0 ? '우리 팀' : '상대 팀';
    return t === 0 ? `${m.names[0]}(나)` : m.names[1];
  }
  const sayName = (m, t) => m.teamName(t).replace('·', ', ');
  const sideCls = t => (app.spectate ? '' : (t === 0 ? 'good' : 'bad'));

  // ───────── 점수판 / 콜 ─────────
  function buildBoard(m) {
    const board = $('#board');
    if (m.drill) { app.sb = null; MG.DrillUI.board(m, board); return; }
    board.textContent = '';
    app.sb = [];
    const paints = [];
    for (const t of [1, 0]) {
      const faces = el('span', { class: 'faces' });
      for (const p of m.players) {
        if (p.team !== t) continue;
        const cv = el('canvas', { width: 26, height: 26 });
        faces.append(cv);
        paints.push(() => MG.drawPortrait(cv, p.char, MG.OUTFITS[t]));
      }
      const sets = el('span', { class: 'sets' }), gm = el('span', { class: 'gm' }), pt = el('span', { class: 'pt' });
      const row = el('div', { class: 'sb-row' }, [
        el('span', { class: 'tag', style: `background:${MG.OUTFITS[t]}` }), faces,
        el('span', { class: 'nm' }, [el('span', { class: 'nt', text: m.teamName(t) }), el('i', { class: 'srv' })]), sets, gm, pt,
      ]);
      board.append(row);
      app.sb[t] = { row, sets, gm, pt };
    }
    requestAnimationFrame(() => paints.forEach(f => f()));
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
    $('#sp-flash').hidden = true; // 같은 자리에 뜨는 필살기 알림과 겹치지 않게
    clearTimeout(hintTimer);
    if (ms) hintTimer = setTimeout(() => { h.hidden = true; }, ms);
  }
  function hideHint() { clearTimeout(hintTimer); $('#hint').hidden = true; }

  const READ = { 0: '러브', 15: '피프틴', 30: '서티', 40: '포티' };

  function onServeSetup(m) {
    if (m.drill) {
      $('#stake').hidden = true; $('#rally').hidden = true;
      app.view.tense = 0; A.crowdLevel(0);
      syncPc();
      MG.DrillUI.setup(m, isTouch() ? '샷 버튼을' : prefs.pcShot === 'mouse' ? '마우스를' : 'Z 키를');
      return;
    }
    updateBoard(m);
    const sc = m.score;
    const st = sc.stakes();
    const stake = $('#stake');
    if (st) {
      const k = { match: '매치 포인트', set: '세트 포인트', break: '브레이크 포인트' }[st.kind];
      stake.textContent = app.spectate ? `${k} · ${m.teamName(st.player)}` : k;
      stake.className = st.player === 0 ? '' : 'opp';
      stake.hidden = false;
    } else stake.hidden = true;
    // 세트·매치 포인트: 관중이 숨을 죽이고 심장 소리가 들린다
    const tense = st ? { match: 1, set: 0.75, break: 0.4 }[st.kind] || 0 : 0;
    app.view.tense = tense;
    $('#rally').hidden = true;
    if (tense >= 0.7 && m.score.serveNum === 1) { A.heart(); A.crowdLevel(-1); } else A.crowdLevel(0);
    if (app.spectate) return;
    const touch = isTouch(), srv = m.srv;
    syncPc();
    const swipe = touch || prefs.pcShot === 'mouse'; // 밀어서 치는 중(터치·마우스)인지, 키보드로 치는 중인지
    const btn = touch ? '샷 버튼을' : swipe ? '마우스를' : 'Z 키를';
    if (srv === 0 && sc.serveNum === 2) hint(swipe ? '세컨드 서브 · 위로 밀며 떼면 안전한 탑스핀' : '세컨드 서브 · 탑스핀이 안전해요', 3500);
    else if (srv === 0 && app.serveHints < 2) {
      app.serveHints++;
      hint(swipe ? `${btn} 눌러 토스 → 가장 높을 때 떼기!` : 'Z·X·C 키로 토스 → 가장 높을 때 한 번 더!');
    }
    else if (m.doubles && app.teamHints < 4 && (srv === 2 || m.rcv === 2)) {
      app.teamHints++;
      hint(srv === 2 ? '파트너가 서브해요 · 네트 앞을 지켜 주세요' : '이번 서브는 파트너가 받아요', 3500);
    } else if (!app.scouted && scoutText(m)) {
      app.scouted = true;
      hint(scoutText(m), 5000);
    } else if (swipe && app.swipeHints < 4) {
      const n = app.swipeHints++;
      hint([`${btn} 누르고 있다가, 고리가 발밑 원에 겹치는 순간 떼세요!`, `${btn} 누른 채 위로 밀면 탑스핀, 아래로 밀면 슬라이스`,
        `누르는 동안 ${touch ? '조이스틱은' : '방향키는'} 조준이에요!`, '더 길게 밀면 로브와 드롭 · 그대로 떼면 플랫'][n], 5000);
    } else if (app.rallyHints < (swipe ? 2 : 4)) {
      const n = app.rallyHints++ + (swipe ? 2 : 0);
      hint([`${btn} 누르고 있다가, 고리가 발밑 원에 겹치는 순간 떼세요!`, '누르는 동안 방향키는 조준이에요!',
        '일찍 떼면 빠름, 끝까지 누르면 늦음 · 코너를 노릴수록 위험해요', '많이 뛰면 지쳐요 · 상대를 좌우로 뛰게 만드세요'][n], 5000);
    }
  }

  // 혼자 하는 단식: 상대의 버릇과 공략법(경기마다 한 번 알려 준다)
  function scoutText(m) {
    if (m.doubles || (app.mode !== 'ai' && app.mode !== 'tour')) return '';
    const c = m.players[1].char, st = MG.STYLES[c.sp || c.id];
    return st ? `${c.name}: ${st.play} · ${st.tip}` : '';
  }

  // 누르고만 있어서 늦게 맞는 일이 이어지면 타이밍을 다시 알려 준다
  function timingCoach(e) {
    if (e.auto) app.lateRun++; else app.lateRun = 0;
    if (app.lateRun >= 2 && app.lateHints < 4) {
      app.lateRun = 0; app.lateHints++;
      hint('계속 누르고 있으면 늦게 맞아요 · 고리가 발밑 원에 겹칠 때 떼세요!', 4200);
    }
  }

  function showRally(m) {
    const r = $('#rally'), n = m.rally;
    if (n < 6 || m.state !== 'rally') { r.hidden = true; return; }
    r.textContent = ''; r.append('랠리', el('b', { text: n }));
    r.classList.toggle('hot', n >= 12);
    r.hidden = false;
  }

  // 받을 수 없는 위너에 붙는 이름
  function cleanTitle(e) {
    if (e.reason === 'ace') return '서브 에이스!';
    if (e.smash) return '스매시 위너!';
    const shot = MG.shotBase(e.shot);
    if (shot !== e.shot) return '필살기 위너!';
    if (shot === 'drop') return '드롭샷 위너!';
    if (shot === 'lob') return '로브 위너!';
    return e.clean === 2 ? '패싱샷!' : '클린 위너!';
  }

  function onPoint(m, e) {
    $('#stake').hidden = true; $('#rally').hidden = true;
    app.view.tense = 0;
    A.crowdLevel(0);
    hideHint();
    const w = e.winner, hk = e.hk, cls = sideCls(w);
    const R = { out: ['아웃!', '아웃'], net: ['네트!', '네트'], ace: ['에이스!', '에이스'], winner: ['위너!', null], doublefault: ['더블 폴트!', '더블 폴트'] }[e.reason] || ['포인트!', null];
    const title = e.clean ? cleanTitle(e) : R[0];
    const announce = () => {
      if (app.match !== m) return;
      updateBoard(m);
      // 판독이 있었으면 결과와 득점은 판독 화면에 나온다
      if (!hk) callout(title, (e.rally >= 9 ? `${e.rally}타 랠리 · ` : '') + `${label(w)} 득점`, cls + (e.clean ? ' gold' : ''), e.clean ? 1250 : 1100);
      if (!app.spectate && w === 0 && (e.clean || e.reason === 'ace')) buzz(30);
      if (hk) { A.verdict(hk.in); A.say(hk.in ? '인' : '아웃', true); }
      if (R[1] && !(hk && e.reason === 'out')) A.say(R[1], !hk);
      if (e.reason === 'out' && !hk) A.out();
      const big = e.evs.some(x => x.type !== 'point');
      A.cheer(big || e.rally >= 7 || e.reason === 'ace' || !!e.clean);
      A.jingle(app.spectate || w === 0 ? 'win' : 'lose');
      later(() => scoreCall(m, e), 1150);
    };
    if (!hk) { announce(); return; }
    // 아슬아슬한 공: 점수는 판독 결과가 나온 뒤에 알린다
    MG.Hawk.show(hk, m, { sub: `${title} · ${label(w)} 득점`, cls });
    A.review();
    later(announce, MG.C.HAWK_T * 1000);
  }

  function onFault(m, e) {
    const net = e.reason === 'net';
    const announce = () => {
      if (app.match !== m) return;
      if (e.hk) A.verdict(false); else A.fault();
      A.say('폴트', true);
      if (!e.hk) callout('폴트!', (net ? '네트에 걸렸어요' : '서비스 박스를 벗어났어요') + ' · 세컨드 서브', app.spectate ? '' : 'bad', 1300);
    };
    if (!e.hk) { announce(); return; }
    MG.Hawk.show(e.hk, m, { sub: '폴트 · 세컨드 서브', cls: '' });
    A.review();
    later(announce, MG.C.HAWK_T * 1000);
  }

  function scoreCall(m, e) {
    if (app.match !== m) return;
    const sc = m.score, w = e.winner;
    const has = t => e.evs.some(x => x.type === t);
    const cls = sideCls(w);
    if (has('match')) {
      callout('게임 셋!', `${label(w)} 승리`, cls, 2000);
      A.jingle('match'); A.cheer(true); A.say(`게임 셋 앤 매치, ${sayName(m, w)}`);
    } else if (has('set')) {
      const s = sc.sets[sc.sets.length - 1];
      callout('세트!', `${label(w)} · ${s.g[0]}-${s.g[1]}`, cls, 1900);
      A.jingle('set'); A.say(`게임 앤 세트, ${sayName(m, w)}`);
    } else if (has('game')) {
      callout('게임!', has('tiebreak') ? `${label(w)} · 이제 타이브레이크` : label(w), cls, 1800);
      A.jingle('game'); A.say(`게임, ${sayName(m, w)}`);
    } else if (sc.isDeuce()) {
      callout('듀스', '', '', 1000); A.say('듀스');
    } else if (sc.advantage() >= 0) {
      const a = sc.advantage();
      callout('어드밴티지', label(a), sideCls(a), 1000);
      A.say(`어드밴티지 ${sayName(m, a)}`);
    } else {
      const s = sc.server;
      const a = sc.pointText(s), b = sc.pointText(1 - s);
      callout(`${a} - ${b}`, `${m.names[m.srv]} 서브${sc.tiebreak ? ' · 타이브레이크' : ''}`, '', 1000);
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
      if (m.drill && MG.DrillUI.onEvent(e, m, app.r)) { MG.DrillUI.board(m, $('#board')); continue; }
      switch (e.type) {
        case 'hit': {
          A.hit(MG.shotBase(e.shot), e.serve ? e.q : e.charge, e.smash);
          if (e.sp) A.spHit();
          const mineHit = e.p === 0 && !app.spectate;
          if (e.serve) { hideHint(); if (mineHit && e.q > 0.85) { A.perfect(); buzz(12); } }
          else {
            // 타이밍: 퍼펙트는 맑은 소리와 함께 경기가 아주 잠깐 멈칫한다
            if (e.tq === 1) { if (mineHit) { A.sweet(e.run); buzz(14); } else A.sweetFar(); }
            else if (mineHit && e.tq >= 2) A.mistime();
            if (mineHit) { timingCoach(e); if (e.smash) buzz(22); }
            if (!m.online && ((e.tq === 1 && mineHit) || e.smash || e.sp)) app.hitStop = e.sp ? 0.075 : 0.045;
          }
          // 랠리가 길어질수록 관중이 술렁인다
          if (!(app.view.tense >= 0.7 && m.rally < 3)) A.crowdLevel(MG.clamp((m.rally - 4) / 10, 0, 1));
          if (m.rally === 9 || m.rally === 15 || m.rally === 21) A.ooh();
          showRally(m);
          break;
        }
        case 'tired':
          if (e.p !== 0 || app.spectate) break;
          A.pant();
          if (app.tiredHints < 2) { app.tiredHints++; hint('숨이 차요! 지치면 느려지고 샷이 흔들려요 · 덜 뛰면 돌아와요', 4200); }
          break;
        case 'special': onSpecial(m, e); break;
        case 'gaugeFull':
          if (e.p !== 0 || app.spectate) break;
          A.gaugeFull();
          if (spUi && !spUi.hinted) { spUi.hinted = true; hint(isTouch() ? '필살기 준비! 반짝이는 필살기 버튼을 누르세요' : '필살기 준비! F 키나 마우스 오른쪽 버튼', 4500); }
          break;
        case 'bounce':
          if (e.n <= 3) A.bounce(e.speed, m.surf.key);
          if (e.n === 1 && m.clean && m.state === 'rally' && Math.abs(m.time - m.clean.t) < 0.1) A.impact();
          break;
        case 'net': case 'cord': A.net(); break;
        case 'whiff': A.whiff(); break;
        case 'toss': A.toss(); break;
        case 'chargeFull': A.chargeFull(); break;
        case 'serveSetup': onServeSetup(m); break;
        case 'fault': onFault(m, e); break;
        case 'let':
          A.say('렛', true);
          callout('렛!', '네트를 스쳤어요 · 다시 서브', '', 1300);
          break;
        case 'point': onPoint(m, e); break;
        case 'matchOver': onMatchOver(m, e.winner); break;
      }
      if (!app.spectate) Meta.onEvent(e, m);
      // 스토리: 도전 조건을 센다(조건이 결판나면 다음 서브 준비 때 경기를 끝낸다)
      if (app.mode === 'story') MG.Story.onEvent(e, m);
    }
    evs.length = 0;
  }

  function onMatchOver(m, w) {
    I.setActive(false);
    if (app.mode === 'online' && app.on.role === 'host' && app.room) { app.room.phase = 'result'; hostSync(); }
    later(() => showResult(m, w), 700);
  }

  // ───────── 결과 화면 ─────────
  function showResult(m, w) {
    if (app.match !== m) return;
    const spec = app.spectate, won = w === 0;
    const mode = app.mode;
    $('#hud').hidden = true; $('#touch').hidden = true;
    if (mode === 'drill') { MG.DrillUI.onResult(m); return; }
    if (mode === 'story') { MG.Story.onResult(m, w); Meta.toast(Meta.finish(m, w, app.cfg)); return; } // 스토리는 보상까지 따로 보여 준다
    const got = spec ? [] : Meta.finish(m, w, app.cfg);
    const title = $('#result-title');
    title.textContent = spec ? `${m.teamName(w)} 승리!` : (won ? '승리!' : '아쉬운 패배');
    title.classList.toggle('lose', !spec && !won);
    title.classList.toggle('long', spec);
    $('#result-score').textContent = m.score.sets.map(s => `${s.g[0]}-${s.g[1]}${s.tb != null ? `(${s.tb})` : ''}`).join('   ');
    const faces = $('#result-faces');
    faces.textContent = '';
    faces.classList.toggle('four', m.doubles);
    const paints = [];
    for (const t of [0, 1]) {
      if (t === 1) faces.append(el('span', { class: 'vs', text: 'vs' }));
      for (const p of m.players) {
        if (p.team !== t) continue;
        const cv = el('canvas', { width: 84, height: 84 });
        paints.push(() => MG.drawPortrait(cv, p.char, MG.OUTFITS[t], t === w ? 'joy' : 'sad'));
        const ti = Meta.titleName(app.cfg.titles ? app.cfg.titles[p.idx] : (p.idx === 0 && !spec ? Meta.myTitle() : ''));
        faces.append(el('figure', null, [cv, el('figcaption', { text: p.idx === 0 && !spec ? `${m.names[0]}(나)` : m.names[p.idx] }), ti ? el('small', { class: 'ttl', text: ti }) : null]));
      }
    }
    requestAnimationFrame(() => paints.forEach(f => f()));
    const st = m.stats, tb = $('#result-stats');
    tb.textContent = '';
    [['포인트', 'points'], ['에이스', 'aces'], ['위너', 'winners'], ['더블 폴트', 'dfs'], ['실수', 'errors']].forEach(([name, k]) => {
      tb.append(el('tr', null, [el('td', { text: st[0][k] }), el('td', { text: name }), el('td', { text: st[1][k] })]));
    });
    $('#result-note').textContent = `가장 긴 랠리 ${m.maxRally}타` + (spec ? '' : ` · 퍼펙트 ${st[0].perf}번`);
    const again = $('#result-again'), menu = $('#result-menu'), lobby = $('#result-lobby');
    again.disabled = false; again.hidden = false; menu.hidden = false; lobby.hidden = true;
    if (mode === 'tour') {
      again.textContent = '대진표 보기'; menu.hidden = true;
      if (!app.tourDone) { app.tourDone = true; tourFinishRound(app.tour, won, m); if (app.tour.champion === app.tour.me) got.push(...Meta.cup(app.tour.diff)); }
    } else if (mode === 'online') {
      const host = app.on.role === 'host';
      again.textContent = host ? '한 판 더' : '한 판 더 하자!';
      again.hidden = !host && spec;
      lobby.hidden = !host;
      menu.textContent = host ? '방 닫기' : '나가기';
      app.on.asked = false;
      updateResultNote();
      syncChatBtns();
    } else {
      again.textContent = '다시 하기'; menu.textContent = '메뉴로';
    }
    if (mode !== 'online') $('#result-chat').hidden = true;
    A.jingle(spec || won ? 'match' : 'sad');
    showScreen('s-result');
    if (got.length) later(() => Meta.toast(got), 1500);
  }

  function resultAgain() {
    A.click();
    if (app.mode === 'tour') { openBracket(); return; }
    if (app.mode === 'online') {
      if (app.on.role === 'host') { hostRematch(); return; }
      app.on.asked = true;
      Net.send({ t: 'again' });
      $('#result-again').disabled = true;
      updateResultNote();
      return;
    }
    const c = app.cfg;
    startMatch(Object.assign({}, c, { firstServer: Math.random() < 0.5 ? 0 : 1 }));
  }

  function resultMenu() {
    A.click();
    goTitle();
  }

  // ───────── 토너먼트 ─────────
  function newTour() {
    const me = mineId(), first = shuffle(MG.CHARS.map(c => c.id));
    if (me === 'me') first[Math.floor(Math.random() * first.length)] = 'me'; // 내 캐릭터는 여덟 자리 가운데 하나를 차지한다
    app.tour = {
      me, diff: prefs.diff, format: prefs.format, round: 0,
      rounds: [first, [null, null, null, null], [null, null]],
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

  // ───────── 온라인 방 ─────────
  /* 방장이 방의 원본 상태(app.room)를 갖고, 바뀔 때마다 모두에게 'room' 소식으로 알린다.
     자리 번호는 모두 같은 기준: 0·2 가 한 팀, 1·3 이 다른 팀(단식은 0, 1). 자리가 없으면(-1) 관전석. */
  const PROTO = 8;
  const LOBBY_PARTS = ['lobby-code', 'lobby-share', 'lobby-info', 'lobby-land', 'lobby-sp', 'lobby-skill', 'lobby-bal', 'lobby-roster', 'lobby-watch', 'lobby-note', 'lobby-start', 'lobby-chat'];

  function openLobby(role, code) {
    const host = role === 'host';
    $('#lobby-title').textContent = host ? '방을 만드는 중' : '연결하는 중';
    LOBBY_PARTS.forEach(id => { $('#' + id).hidden = true; });
    $('#lobby-dots').hidden = false;
    $('#lobby-text').textContent = host ? '잠시만 기다려 주세요.' : `${code} 방을 찾고 있어요.`;
    $('#lobby-cancel').textContent = '취소';
    showScreen('s-lobby');
  }

  function wireNet() {
    Net.onCode = null; Net.onPeerOpen = null; Net.onPeerMsg = null; Net.onPeerClose = null; Net.onOpen = null;
    Net.onMessage = guestMsg;
    Net.onClose = onNetLost;
    Net.onError = msg => {
      if (!app.on.role) return;
      app.on.role = null; app.room = null;
      chatReset();
      showMsg('연결하지 못했어요', msg, () => showScreen('s-online'));
    };
  }

  function renderLobby() {
    const R = app.on.room;
    if (!R || !app.on.role) return;
    const host = app.on.role === 'host';
    const n = R.doubles ? 4 : 2, you = app.on.slot, lobby = R.phase === 'lobby';
    $('#lobby-title').textContent = '대기실';
    const code = $('#lobby-code');
    code.textContent = Net.code; code.hidden = false;
    $('#lobby-share').hidden = false;
    $('#lobby-dots').hidden = true;
    $('#lobby-cancel').textContent = host ? '방 닫기' : '나가기';
    const kind = MG.KINDS[R.doubles ? 'doubles' : 'singles'];
    const s = MG.SURFACES[R.court] || MG.SURFACES.hard, f = MG.FORMATS[R.format] || MG.FORMATS.short;
    const info = $('#lobby-info');
    const land = R.land !== false, skill = !!R.skill;
    info.textContent = `${kind.name} · ${s.name} 코트 · ${f.desc}${land || (host && lobby) ? '' : ' · 낙하지점 숨김'}${skill && !(host && lobby) ? ' · 필살기' : ''}`; info.hidden = false;
    // 방 설정: 방장은 대기실에서 낙하지점 표시와 필살기를 바꿀 수 있다
    const lb = $('#lobby-land'), sb = $('#lobby-sp');
    lb.hidden = sb.hidden = !(host && lobby);
    lb.setAttribute('aria-pressed', String(land));
    sb.setAttribute('aria-pressed', String(skill));
    // 필살기를 쓰는 방: 자리에 앉은 사람은 자기 필살기를 고른다
    const mySeat = you >= 0 && Array.isArray(R.slots) ? R.slots[you] : null;
    const pickBtn = $('#lobby-skill');
    pickBtn.hidden = !(skill && lobby && mySeat && mySeat.kind === 'human');
    if (!pickBtn.hidden) {
      const S = MG.SPECIALS[okSp(mySeat.sp) || mySp()];
      pickBtn.textContent = '';
      pickBtn.append(el('i', { style: `background:${S.color}` }), el('span', { text: `내 필살기 · ${S.name}` }));
      pickBtn.setAttribute('aria-label', `내 필살기 ${S.name}, 눌러서 바꾸기`);
    } else if (!$('#m-skill').hidden) $('#m-skill').hidden = true;
    // 능력치 맞춤: 키운 캐릭터가 앉아 있으면, 모두를 가장 높은 선수에 맞춰 올린다는 것을 미리 알려 준다
    const bal = $('#lobby-bal');
    let grown = false, top = 0;
    if (lobby && Array.isArray(R.slots)) {
      for (let c = 0; c < n; c++) {
        const sl = R.slots[c] || {}, st = sl.kind === 'human' ? okStats(sl.st) : null;
        if (st) grown = true;
        top = Math.max(top, statSum(st || baseStats(sl.kind === 'human' ? sl.char : null)));
      }
    }
    bal.hidden = !grown;
    if (grown) bal.textContent = `능력치 맞춤 · 모든 선수가 가장 높은 선수(합계 ${top.toFixed(1)})에 맞춰 올라가요`;
    $('#lobby-text').textContent = R.phase === 'playing' ? '경기가 진행 중이에요. 곧 관전 화면으로 들어가요.'
      : R.phase === 'result' ? '경기가 막 끝났어요. 방장이 다음 경기를 정하고 있어요.'
      : host ? '친구에게 코드를 알려주세요. 빈 자리는 컴퓨터가 채우고, 난이도는 눌러서 바꿔요.'
      : '방장이 경기를 시작하기를 기다리고 있어요.';

    const box = $('#lobby-roster');
    box.textContent = ''; box.hidden = false;
    box.className = 'roster' + (R.doubles ? ' dbl' : '') + (grown ? ' with-bal' : '');
    const paints = [];
    for (const t of [0, 1]) {
      const rel = you >= 0 ? t ^ (you & 1) : t; // 내 팀은 늘 같은 색으로 보인다
      const team = el('div', { class: 'team' });
      for (let c = t; c < n; c += 2) {
        const sl = (Array.isArray(R.slots) && R.slots[c]) || { kind: 'open' };
        const mine = c === you;
        const b = el('button', { type: 'button', class: 'seat' + (mine ? ' me' : '') + (sl.kind === 'open' ? ' open' : ''), style: `--team:${MG.OUTFITS[rel]}` });
        if (sl.kind === 'open') {
          b.append(el('span', { class: 'q', text: '+' }),
            el('span', { class: 'who' }, [el('b', { text: '빈 자리' }), el('small', { text: lobby ? '눌러서 앉기' : '' })]));
          if (lobby) b.addEventListener('click', () => { A.select(); requestSeat(c); });
          else b.disabled = true;
          if (MG.DIFFS[sl.d]) {
            // 이 자리가 비어 있으면 들어올 컴퓨터의 난이도. 방장은 눌러서 바꾼다
            const name = MG.DIFFS[sl.d].name, can = host && lobby;
            const lv = el('button', { type: 'button', class: 'lvl', 'data-seat': String(c), 'aria-label': `이 자리를 채울 컴퓨터 난이도 ${name}` + (can ? ', 눌러서 바꾸기' : '') },
              [el('small', { text: '컴퓨터' }), el('b', { text: name })]);
            if (can) lv.addEventListener('click', () => { A.select(); hostSeatLevel(c); });
            else lv.disabled = true;
            team.append(el('div', { class: 'seat-wrap' }, [b, lv]));
            continue;
          }
        } else {
          const ch = slotChar(sl, skill), cv = el('canvas', { width: 44, height: 44 });
          paints.push(() => MG.drawPortrait(cv, ch, MG.OUTFITS[rel]));
          const tags = [];
          if (sl.kind === 'human' && okLv(sl.lv)) tags.push('Lv.' + sl.lv);
          if (skill && okSp(sl.sp)) tags.push(MG.SPECIALS[sl.sp].name);
          if (sl.kind === 'human' && Meta.titleName(sl.ti)) tags.push(Meta.titleName(sl.ti));
          if (mine) tags.push('나');
          if (sl.host) tags.push('방장');
          if (sl.kind === 'ai') tags.push(MG.DIFFS[sl.d] ? `컴퓨터 ${MG.DIFFS[sl.d].name}` : '컴퓨터');
          b.append(cv, el('span', { class: 'who' }, [el('b', { text: cleanNick(sl.nick) || ch.name }), el('small', { text: tags.join(' · ') || ch.name })]));
          b.disabled = true;
        }
        team.append(b);
      }
      if (t === 1) box.append(el('span', { class: 'vs', text: 'vs' }));
      box.append(team);
    }
    $('#lobby-watch').hidden = false;
    $('#lobby-watchers').textContent = `관전석 ${R.watchers | 0}명` + (you < 0 ? ' · 나도 여기 있어요' : '');
    $('#lobby-sit').hidden = !(lobby && you >= 0);
    $('#lobby-start').hidden = !(host && lobby);
    syncChatBtns();
    showScreen('s-lobby');
    requestAnimationFrame(() => paints.forEach(p => p()));
  }

  let noteTimer = 0;
  function note(k, n) {
    n = cleanNick(n) || '선수';
    const text = {
      ai: `${n} 님이 나가서 컴퓨터가 이어받았어요`,
      gone: `${n} 님이 나가서 대기실로 돌아왔어요`,
      full: '선수 자리가 꽉 차서 관전석으로 들어왔어요',
      late: '경기가 이미 시작돼서 관전으로 들어왔어요',
      left: `${n} 님이 나갔어요`,
    }[k];
    if (!text) return;
    if (!$('#s-result').hidden) { if (k === 'left') { app.on.left = n; updateResultNote(); } return; }
    if (!$('#s-lobby').hidden) {
      const p = $('#lobby-note');
      p.textContent = text; p.hidden = false;
      clearTimeout(noteTimer);
      noteTimer = setTimeout(() => { p.hidden = true; }, 7000);
    } else if (app.mode === 'online' && app.match) hint(text, 4500);
  }

  // 방 상태가 바뀌었을 때(방장·손님 공통): 대기실이면 경기 화면을 접고 대기실을 다시 그린다
  function onRoomChanged() {
    const R = app.on.room;
    const inMatch = app.mode === 'online' && !!app.match;
    if (R.phase === 'lobby') {
      if (inMatch) leaveMatchView();
      renderLobby();
    } else if (!inMatch) renderLobby();
    else if (!$('#s-result').hidden) updateResultNote();
  }

  function leaveMatchView() {
    clearTimers(); hideModals();
    I.setActive(false);
    $('#hud').hidden = true;
    startAttract();
  }

  function requestSeat(slot) {
    if (app.on.role === 'host') hostSeat('host', slot);
    else Net.send({ t: 'seat', slot });
  }

  // ── 방장 ──
  function hostRoom() {
    app.on = { role: 'host', slot: 0, room: null, asked: false, left: '' };
    app.room = {
      doubles: prefs.kind === 'doubles', court: prefs.court, format: prefs.format,
      ai: [prefs.diff, prefs.diff, prefs.diff, prefs.diff], // 자리마다, 비었을 때 들어올 컴퓨터의 난이도
      land: prefs.roomLand !== 'off',
      skill: prefs.roomSp === 'on', // 필살기를 쓰는 방인가
      phase: 'lobby', first: 0, slots: null, gone: false, bal: 0,
      mem: { host: Object.assign(newMember('host'), { char: netChar(), nick: myNick(), w: Meta.wearStr(), ti: Meta.myTitle(), seat: 0, ok: true, sp: mySp() }, netGrown()) },
    };
    chatReset();
    openLobby('host');
    wireNet();
    Net.onCode = () => hostSync();
    Net.onPeerOpen = pid => { if (app.room && !app.room.mem[pid]) app.room.mem[pid] = newMember(pid); };
    Net.onPeerMsg = hostMsg;
    Net.onPeerClose = hostPeerGone;
    Net.host();
  }

  // 방에 들어온 기기 하나. 인사(hello)를 받기 전에는 아직 방 식구로 치지 않는다(ok=false)
  // st·lv·eq: 키운 캐릭터로 들어왔을 때의 능력치·레벨·장비 색(아니면 null), sp: 필살기를 쓰는 방에서 쓸 필살기
  const newMember = id => ({ id, char: MG.CHARS[0].id, nick: '', w: '', ti: '', seat: -1, ok: false, again: false, st: null, lv: 0, eq: null, sp: 'focus' });

  function seatMember(R, c) {
    for (const id in R.mem) { const x = R.mem[id]; if (x.ok && x.seat === c) return x; }
    return null;
  }
  const pub = s => ({
    kind: s.kind, char: s.char, nick: s.nick, w: s.w || undefined, ti: s.ti || undefined, host: s.id === 'host', d: s.kind === 'ai' ? s.d : undefined,
    st: s.st || undefined, lv: s.lv || undefined, eq: s.eq || undefined, sp: s.sp || undefined,
  });
  // 대기실에서 자리에 앉아 있는 사람(능력치는 아직 맞추기 전의 것)
  const pubSeat = (R, x) => pub({ kind: 'human', char: x.char, nick: x.nick, w: x.w, ti: x.ti, id: x.id, st: x.st, lv: x.lv, eq: x.eq, sp: R.skill ? x.sp : '' });

  function roomMsgFor(id) {
    const R = app.room, n = R.doubles ? 4 : 2, slots = [];
    for (let c = 0; c < n; c++) {
      if (R.phase !== 'lobby' && R.slots) slots.push(pub(R.slots[c]));
      else { const x = seatMember(R, c); slots.push(x ? pubSeat(R, x) : { kind: 'open', d: R.ai[c] }); }
    }
    let w = 0;
    for (const k in R.mem) if (R.mem[k].ok && R.mem[k].seat < 0) w++;
    return { t: 'room', doubles: R.doubles, court: R.court, format: R.format, land: R.land, skill: R.skill, phase: R.phase, slots, watchers: w, you: R.mem[id] ? R.mem[id].seat : -1 };
  }

  function startMsgFor(id) {
    const R = app.room;
    return {
      t: 'start', doubles: R.doubles, court: R.court, format: R.format, land: R.land, skill: R.skill, bal: R.bal, first: R.first,
      slots: R.slots.map(pub), you: R.mem[id] ? R.mem[id].seat : -1,
    };
  }

  function hostSync() {
    const R = app.room;
    if (!R || app.on.role !== 'host') return;
    for (const id in R.mem) if (id !== 'host' && R.mem[id].ok) Net.sendTo(id, roomMsgFor(id));
    app.on.room = roomMsgFor('host');
    app.on.slot = app.on.room.you;
    onRoomChanged();
  }

  // 방장이 대기실에서 빈 자리의 컴퓨터 난이도를 바꾼다(쉬움 → 보통 → 어려움 → 쉬움)
  function hostSeatLevel(c) {
    const R = app.room;
    if (!R || app.on.role !== 'host' || R.phase !== 'lobby') return;
    const keys = Object.keys(MG.DIFFS);
    R.ai[c] = keys[(keys.indexOf(okDiff(R.ai[c])) + 1) % keys.length];
    hostSync();
  }

  function hostSeat(id, slot) {
    const R = app.room, x = R && R.mem[id];
    if (!x || !x.ok || R.phase !== 'lobby') return;
    slot = slot | 0;
    if (slot < 0) x.seat = -1;
    else if (slot < (R.doubles ? 4 : 2) && !seatMember(R, slot)) x.seat = slot;
    else return;
    hostSync();
  }

  // 필살기를 쓰는 방: 대기실에서 자기 필살기를 고른다
  function hostPick(id, sp) {
    const R = app.room, x = R && R.mem[id];
    if (!x || !x.ok || R.phase === 'playing' || !okSp(sp)) return;
    x.sp = sp;
    hostSync();
  }
  function pickSkill(sp) {
    if (!okSp(sp)) return;
    prefs.netSp = sp; savePrefs();
    if (app.on.role === 'host') hostPick('host', sp);
    else if (app.on.role === 'guest') Net.send({ t: 'pick', sp });
  }
  function openSkillPick() {
    const R = app.on.room, sl = R && app.on.slot >= 0 && Array.isArray(R.slots) ? R.slots[app.on.slot] : null;
    if (!sl) return;
    const cur = okSp(sl.sp) || mySp();
    const box = $('#skill-list');
    box.textContent = '';
    for (const k of Object.keys(MG.SPECIALS)) {
      const S = MG.SPECIALS[k];
      const b = el('button', { type: 'button', class: 'skill-item', 'aria-pressed': String(k === cur), style: `--c:${S.color}` }, [
        el('i'), el('b', { text: S.name }), el('small', { text: (S.kind === 'buff' ? '강화 · ' : '타구 · ') + S.desc }),
      ]);
      b.addEventListener('click', () => { A.select(); $('#m-skill').hidden = true; pickSkill(k); });
      box.append(b);
    }
    $('#m-skill').hidden = false;
  }

  function hostStart() {
    const R = app.room;
    if (!R || R.phase === 'playing') return;
    const n = R.doubles ? 4 : 2, slots = [], used = new Set();
    for (let c = 0; c < n; c++) {
      const x = seatMember(R, c);
      if (x) { slots[c] = { kind: 'human', char: x.char, nick: x.nick, w: x.w, ti: x.ti, id: x.id, st: x.st, lv: x.lv, eq: x.eq, sp: R.skill ? x.sp : '' }; used.add(x.char); }
    }
    const pool = shuffle(MG.CHARS.filter(c => !used.has(c.id)));
    for (let c = 0; c < n; c++) {
      if (slots[c]) continue;
      const id = (pool.pop() || pick(MG.CHARS)).id;
      slots[c] = { kind: 'ai', char: id, nick: '', id: null, d: okDiff(R.ai[c]), st: null, sp: R.skill ? sigSp(id) : '' };
    }
    // 능력치 맞춤: 키운 캐릭터가 끼어 있으면, 모든 선수(컴퓨터까지)의 능력치 합계를 가장 높은 선수에 맞춰 올린다
    R.bal = 0;
    if (slots.some(s => s.st)) {
      const lv = MG.levelStats(slots.map(s => s.st || baseStats(s.char)));
      slots.forEach((s, c) => { s.st = lv[c]; R.bal = Math.max(R.bal, statSum(lv[c])); });
      R.bal = Math.round(R.bal * 10) / 10;
    }
    R.slots = slots; R.phase = 'playing'; R.gone = false;
    R.first = Math.random() < 0.5 ? 0 : 1;
    for (const id in R.mem) R.mem[id].again = false;
    for (const id in R.mem) {
      if (id === 'host' || !R.mem[id].ok) continue;
      Net.sendTo(id, roomMsgFor(id));
      Net.sendTo(id, startMsgFor(id));
    }
    app.on.room = roomMsgFor('host');
    app.on.slot = app.on.room.you;
    startOnline(startMsgFor('host'));
  }

  function hostToLobby() {
    const R = app.room;
    if (!R) return;
    R.phase = 'lobby'; R.slots = null;
    for (const id in R.mem) R.mem[id].again = false;
    hostSync();
  }

  function hostRematch() {
    const R = app.room;
    if (!R) return;
    if (R.gone) hostToLobby(); // 선수가 빠졌으면 대기실에서 다시 모은다
    else hostStart();
  }

  // 선수가 보낸 경기 소식이 형식에 맞는지 본다(다른 사람에게 전하기 전에)
  // sp: 그 자리 선수의 필살기(필살기를 쓰지 않는 방이면 '')
  function cleanGameMsg(m, seat, sp) {
    switch (m.t) {
      case 'ps': {
        if (!Array.isArray(m.a)) return null;
        const e = m.a.find(v => Array.isArray(v) && v[0] === seat);
        if (!e || e.length < 6 || !e.slice(0, 6).every(fin)) return null;
        const o = e.slice(0, 6);
        if (fin(e[6])) {
          o.push(MG.clamp(e[6], 0, 1)); // 체력
          // 필살기: 게이지, 상태(1 걸어 둠, 2 강화 중), 강화가 남은 시간
          if (sp && fin(e[7])) o.push(MG.clamp(e[7], 0, 1), e[8] === 1 || e[8] === 2 ? e[8] : 0, fin(e[9]) ? MG.clamp(e[9], 0, 30) : 0);
        }
        return { t: 'ps', a: [o] };
      }
      case 'toss':
        return fin(m.x) && fin(m.y) ? { t: 'toss', s: seat, x: m.x, y: m.y } : null;
      case 'whiff':
        return { t: 'whiff', s: seat };
      case 'hit': {
        if (!Array.isArray(m.b) || m.b.length < 6 || !m.b.slice(0, 6).every(fin)) return null;
        if (!fin(m.sa) || !fin(m.bs) || !fin(m.r) || typeof m.sh !== 'string') return null;
        if (!own(MG.SHOTS, m.sh) && !own(MG.SERVES, m.sh)) return null;
        const k = m.m && typeof m.m === 'object' ? m.m : {};
        // 필살기가 실린 타구는 그 선수가 고른 필살기일 때만. 필살기 전용 타구(sp_*)도 그때만 칠 수 있다
        const S = sp && k.sp === sp && !m.sv ? MG.SPECIALS[sp] : null;
        const spShot = own(MG.SHOTS, m.sh) && MG.SHOTS[m.sh].base ? m.sh : null;
        if (spShot !== ((S && S.kind === 'shot' && S.shot) || null)) return null;
        return {
          t: 'hit', s: seat, b: m.b.slice(0, 6), sa: m.sa, sh: m.sh, sv: m.sv ? 1 : 0, bs: m.bs < 0 ? -1 : 1, r: m.r | 0, sn: m.sn === 2 ? 2 : 1,
          m: {
            kind: String(k.kind || 'fh').slice(0, 8), smash: !!k.smash, volley: !!k.volley, charge: +k.charge || 0, q: +k.q || 0, cw: k.cw === 1 || k.cw === 2 ? k.cw : 0,
            tq: k.tq === 1 || k.tq === 2 || k.tq === 3 ? k.tq : 0, au: k.au ? 1 : 0, sp: S && S.kind === 'shot' ? sp : null,
          },
        };
      }
    }
    return null;
  }

  function hostMsg(pid, m) {
    const R = app.room;
    if (!R || app.on.role !== 'host') return;
    const x = R.mem[pid] || (R.mem[pid] = newMember(pid));
    switch (m.t) {
      case 'hello': {
        if (x.ok) return;
        if (m.v !== PROTO) {
          Net.sendTo(pid, { t: 'no', why: 'version' });
          setTimeout(() => Net.dropPeer(pid), 400);
          return;
        }
        x.ok = true; x.char = okChar(m.char); x.nick = cleanNick(m.nick); x.seat = -1;
        x.w = Meta.okWear(m.w); x.ti = Meta.okTitle(m.ti);
        // 키운 캐릭터로 들어왔으면 그 능력치·레벨·장비 색을 받는다(모습이 직접 만든 캐릭터일 때만)
        x.st = x.char.charCodeAt(1) === 58 ? okStats(m.st) : null;
        x.lv = x.st ? okLv(m.lv) : 0; x.eq = x.st ? okGear(m.eq) : null;
        x.sp = okSp(m.sp) || sigSp(x.char);
        let why = '';
        if (!m.watch) {
          if (R.phase !== 'lobby') why = 'late';
          else {
            const c = (R.doubles ? [1, 2, 3, 0] : [1, 0]).find(k => !seatMember(R, k));
            if (c != null) x.seat = c; else why = 'full';
          }
        }
        hostSync();
        // 경기 중에 들어오면 바로 관전 화면으로: 경기 정보와 지금 점수를 보낸다
        if (R.phase === 'playing' && app.match && app.mode === 'online' && app.match.score.winner < 0) {
          Net.sendTo(pid, startMsgFor(pid));
          Net.sendTo(pid, app.match.snapshot());
        }
        if (why) Net.sendTo(pid, { t: 'note', k: why });
        const hi = { t: 'chat', sys: 'in', n: x.nick || MG.charById(x.char).name };
        Net.broadcast(hi, pid); chatShow(hi);
        break;
      }
      case 'chat':
        hostChat(pid, m.x);
        break;
      case 'seat':
        hostSeat(pid, m.slot);
        break;
      case 'pick':
        hostPick(pid, m.sp);
        break;
      case 'again':
        if (x.ok && x.seat >= 0 && R.phase === 'result') { x.again = true; updateResultNote(); }
        break;
      case 'bye':
        Net.dropPeer(pid);
        break;
      case 'ps': case 'toss': case 'hit': case 'whiff': {
        const match = app.match;
        if (R.phase !== 'playing' || !match || app.mode !== 'online' || !x.ok || x.seat < 0) return;
        const s = R.slots && R.slots[x.seat];
        if (!s || s.id !== pid) return; // 자기 자리의 선수만 움직일 수 있다
        const g = cleanGameMsg(m, x.seat, R.skill ? okSp(s.sp) : '');
        if (g && match.onNet(g) !== false) Net.broadcast(g, pid);
        break;
      }
    }
  }

  function hostPeerGone(pid) {
    const R = app.room;
    if (!R || app.on.role !== 'host') return;
    const x = R.mem[pid];
    if (!x) return;
    delete R.mem[pid];
    if (!x.ok) return;
    const s = x.seat >= 0 && R.phase !== 'lobby' && R.slots ? R.slots[x.seat] : null;
    if (s && s.id === pid) {
      const name = s.nick || MG.charById(s.char).name;
      s.kind = 'ai'; s.id = null; s.d = okDiff(R.ai[x.seat]);
      const m = app.match, live = app.mode === 'online' && !!m;
      if (R.phase === 'playing' && live && R.doubles) {
        // 복식은 컴퓨터가 자리를 이어받아 경기를 계속한다
        m.takeOver(x.seat ^ m.vslot, diffLevel(s.d));
        hostSync();
        Net.broadcast({ t: 'note', k: 'ai', n: name }); note('ai', name);
        return;
      }
      if (R.phase === 'playing') {
        // 단식은 상대가 없으면 계속할 수 없으니 대기실로 돌아간다(같은 코드로 다시 들어올 수 있다)
        R.phase = 'lobby'; R.slots = null;
        hostSync();
        Net.broadcast({ t: 'note', k: 'gone', n: name }); note('gone', name);
        return;
      }
      R.gone = true;
      hostSync();
      Net.broadcast({ t: 'note', k: 'left', n: name }); note('left', name);
      return;
    }
    hostSync();
    const bye = { t: 'chat', sys: 'out', n: x.nick || MG.charById(x.char).name };
    Net.broadcast(bye); chatShow(bye);
  }

  // ── 손님(선수·관전자) ──
  function joinRoom(code, watch) {
    app.on = { role: 'guest', slot: -1, room: null, asked: false, left: '' };
    app.room = null;
    chatReset();
    openLobby('guest', code);
    wireNet();
    Net.onOpen = () => {
      $('#lobby-text').textContent = '방을 찾았어요!';
      Net.send(Object.assign({ t: 'hello', v: PROTO, char: netChar(), nick: myNick(), w: Meta.wearStr(), ti: Meta.myTitle(), watch: !!watch, sp: mySp() }, netGrown()));
    };
    Net.join(code);
  }

  function guestMsg(m) {
    if (app.on.role !== 'guest') return;
    switch (m.t) {
      case 'room':
        if (!Array.isArray(m.slots)) return;
        app.on.room = m;
        app.on.slot = Number.isInteger(m.you) ? m.you : -1;
        onRoomChanged();
        break;
      case 'start': startOnline(m); break;
      case 'note': note(m.k, m.n); break;
      case 'chat': chatShow(m); break;
      case 'no':
        app.on.role = null;
        Net.teardown();
        showMsg('들어갈 수 없어요', '방장과 게임 버전이 달라요. 둘 다 새로고침한 뒤 다시 시도해 주세요.', () => showScreen('s-online'));
        break;
      default:
        if (app.match && app.mode === 'online') app.match.onNet(m);
    }
  }

  // ── 공통: 경기 시작 ──
  function startOnline(msg) {
    const host = app.on.role === 'host';
    const n = msg.doubles ? 4 : 2;
    if (!Array.isArray(msg.slots) || msg.slots.length < n) return;
    const you = Number.isInteger(msg.you) && msg.you >= 0 && msg.you < n ? msg.you : -1;
    const vslot = you >= 0 ? you : 0;
    const chars = [], ctrl = [], names = [], humanRemote = [], aiLevel = [], titles = [];
    const skill = !!msg.skill;
    for (let i = 0; i < n; i++) {
      const s = msg.slots[i ^ vslot] || {};
      // 방장이 맞춰 준 능력치와, 필살기를 쓰는 방이면 그 선수의 필살기를 얹는다(장비의 특수 효과는 없다)
      const ch = slotChar(s, skill);
      chars[i] = ch;
      titles[i] = s.kind === 'human' ? Meta.okTitle(s.ti) : '';
      names[i] = cleanNick(s.nick) || ch.name;
      if (you >= 0 && i === 0) ctrl[i] = 'human';
      else if (host && s.kind === 'ai') ctrl[i] = 'ai';
      else ctrl[i] = 'remote';
      humanRemote[i] = ctrl[i] === 'remote' && s.kind === 'human';
      aiLevel[i] = diffLevel(s.d);
    }
    app.on.left = ''; app.on.asked = false;
    startMatch({
      mode: 'online', spectate: you < 0, chars, ctrl, names, humanRemote, aiLevel, titles,
      surface: MG.SURFACES[msg.court] ? msg.court : 'hard', format: MG.FORMATS[msg.format] ? msg.format : 'short',
      firstServer: (msg.first ? 1 : 0) ^ (vslot & 1), host, vslot, landing: msg.land !== false, skill,
      send: host ? (m => Net.broadcast(m)) : (you >= 0 ? (m => Net.send(m)) : null),
    });
    // 경기 시작 안내가 지나간 뒤에, 이 방의 규칙을 한 줄로 알려 준다
    const bal = fin(msg.bal) && msg.bal > 0 ? `능력치 맞춤 · 모든 선수의 능력치 합계를 ${(+msg.bal).toFixed(1)}에 맞췄어요` : '';
    const sk = skill ? (you >= 0 ? '필살기 방 · 게이지가 차면 필살기를 쓸 수 있어요' : '필살기 방 · 오른쪽 위에 선수들의 게이지가 보여요') : '';
    if (bal || sk) later(() => hint([bal, sk].filter(Boolean).join(' / '), 5200), 2000);
  }

  function updateResultNote() {
    const m = app.match;
    if (!m || app.mode !== 'online' || $('#s-result').hidden) return;
    let s = `가장 긴 랠리 ${m.maxRally}타`;
    if (app.on.role === 'host' && app.room) {
      const who = [];
      for (const id in app.room.mem) {
        const x = app.room.mem[id];
        if (x.again) who.push(x.nick || MG.charById(x.char).name);
      }
      if (who.length) s += ` · ${who.join(', ')} 님이 한 판 더 하재요!`;
    } else if (app.on.asked) s += ' · 방장에게 알렸어요';
    else s += ' · 방장이 다음 경기를 정해요';
    if (app.on.left) s += ` · ${app.on.left} 님이 나갔어요`;
    $('#result-note').textContent = s;
  }

  function updatePing() {
    const m = app.match, R = app.on.room;
    if (!m || !app.on.role) return;
    let ms = Net.rtt;
    if (app.on.role === 'host' && app.room) {
      ms = 0;
      const H = app.room;
      for (const id in H.mem) {
        const x = H.mem[id];
        if (id === 'host' || !x.ok || x.seat < 0 || !H.slots || !H.slots[x.seat] || H.slots[x.seat].id !== id) continue;
        const r = Net.rttOf(id);
        ms = Math.max(ms, r);
        const p = m.players[x.seat ^ m.vslot];
        if (p && r > 0) p.lag = r / 1000; // 판정을 기다려 줄 시간에 쓰인다
      }
    }
    else if (ms > 0) {
      // 손님: 다른 선수들의 위치가 얼마나 늦게 보이는지(받을 수 없는 타구를 가릴 때 쓴다)
      for (const p of m.players) if (p.ctrl === 'remote') p.lag = MG.clamp(ms / 1000, 0.05, 0.4);
    }
    const w = R ? R.watchers | 0 : 0;
    $('#ping').textContent = (ms ? `${ms}ms` : '연결됨') + (w ? ` · 관전 ${w}` : '');
  }

  function leaveOnline() {
    if (!app.on.role) return;
    app.on.role = null; app.room = null;
    chatReset();
    Net.close();
  }

  function onNetLost() {
    if (!app.on.role) return;
    app.on.role = null; app.room = null;
    chatReset();
    Net.teardown();
    I.setActive(false);
    hideModals();
    showMsg('연결이 끊어졌어요', '방장이 방을 닫았거나 인터넷 연결이 불안정해요.', goTitle);
  }

  // ───────── 채팅 (온라인 방 안에서 선수·관전자 모두) ─────────
  const CHAT_QUICK = ['안녕!', '나이스!', '아깝다!', 'ㅋㅋㅋ', '잘했어!', '미안!', '잠깐만!', '한 판 더?'];
  const chat = { open: false, unread: 0 };

  function cleanChat(s) {
    return Array.from(String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim()).slice(0, 60).join('');
  }
  // 지금 이 기기에서 선수를 직접 조종하는 중인가
  const playingNow = () => !!app.match && app.mode !== 'attract' && !app.spectate && app.match.state !== 'over';

  function chatLine(it, cls) {
    if (it.sys) return el('div', { class: cls + ' sys', text: it.x });
    const dot = el('i', { class: 'cdot' });
    const you = app.on.slot;
    if (it.s >= 0) dot.style.background = MG.OUTFITS[you >= 0 ? (it.s ^ you) & 1 : it.s & 1]; // 팀 색. 관전자는 빈 동그라미
    return el('div', { class: cls + (it.me ? ' me' : '') },
      [dot, el('b', { text: it.n }), it.s < 0 ? el('small', { text: '관전' }) : null, el('span', { text: it.x })]);
  }

  // 방장이 정리해서 보내 준 메시지를 화면에 올린다
  function chatShow(m) {
    if (!app.on.role || !m) return;
    const n = cleanNick(m.n) || '손님';
    let it;
    if (m.sys) {
      const x = { in: `${n} 님이 들어왔어요`, out: `${n} 님이 나갔어요` }[m.sys];
      if (!x) return;
      it = { sys: true, x };
    } else {
      const x = cleanChat(m.x);
      if (!x) return;
      it = { n, x, s: Number.isInteger(m.s) ? m.s : -1, me: !!m.me };
    }
    const list = $('#chat-list');
    const atEnd = list.scrollHeight - list.scrollTop - list.clientHeight < 40;
    list.append(chatLine(it, 'chat-row'));
    while (list.children.length > 80) list.firstChild.remove();
    if (chat.open) { if (atEnd || it.me) list.scrollTop = list.scrollHeight; return; }
    if (!it.me) { chat.unread++; A.select(); }
    const box = $('#chat-toasts'), t = chatLine(it, 'chat-toast');
    box.append(t);
    while (box.children.length > 4) box.firstChild.remove();
    setTimeout(() => t.remove(), 6500);
    syncChatBtns();
  }

  function syncChatBtns() {
    const on = !!(app.on.role && app.on.room);
    $('#btn-chat').hidden = !(on && app.mode === 'online');
    $('#lobby-chat').hidden = !on;
    $('#result-chat').hidden = !on;
    const n = chat.unread > 9 ? '9+' : String(chat.unread);
    for (const id of ['btn-chat', 'lobby-chat', 'result-chat']) {
      if (chat.unread > 0) $('#' + id).setAttribute('data-n', n); else $('#' + id).removeAttribute('data-n');
    }
  }

  function openChat(focus) {
    if (!app.on.role || !app.on.room) return;
    const box = $('#chat');
    // 터치 조작 버튼과 화면 키보드를 피해 위쪽에 띄운다
    box.classList.toggle('top', isTouch() || window.innerWidth <= 640);
    box.hidden = false;
    chat.open = true; chat.unread = 0;
    $('#chat-toasts').textContent = '';
    syncChatBtns();
    const list = $('#chat-list');
    list.scrollTop = list.scrollHeight;
    if (focus) $('#chat-input').focus();
  }

  function closeChat() {
    $('#chat-input').blur();
    chat.open = false;
    $('#chat').hidden = true;
  }

  function chatReset() {
    closeChat();
    chat.unread = 0;
    $('#chat-list').textContent = ''; $('#chat-toasts').textContent = ''; $('#chat-input').value = '';
    syncChatBtns();
  }

  function chatSubmit(text) {
    text = cleanChat(text);
    if (!text || !app.on.role) return;
    if (app.on.role === 'host') hostChat('host', text);
    else Net.send({ t: 'chat', x: text });
    if (playingNow()) closeChat(); // 경기 중에는 보내자마자 닫아서 바로 다시 뛸 수 있게
  }

  // 방장: 보낸 사람의 이름과 자리를 직접 붙여 모두에게 전한다(이름을 속일 수 없게). 도배는 막는다
  function hostChat(id, text) {
    const R = app.room, x = R && R.mem[id];
    if (!x || !x.ok) return;
    text = cleanChat(text);
    if (!text) return;
    const now = Date.now();
    x.said = (x.said || []).filter(t => now - t < 5000);
    if (x.said.length >= 5) return;
    x.said.push(now);
    let seat = x.seat;
    if (seat >= 0 && R.phase !== 'lobby' && !(R.slots && R.slots[seat] && R.slots[seat].id === id)) seat = -1;
    const m = { t: 'chat', n: x.nick || MG.charById(x.char).name, x: text, s: seat };
    for (const k in R.mem) {
      if (k !== 'host' && R.mem[k].ok) Net.sendTo(k, k === id ? Object.assign({ me: 1 }, m) : m);
    }
    chatShow(id === 'host' ? Object.assign({ me: 1 }, m) : m);
  }

  function initChat() {
    const inp = $('#chat-input'), quick = $('#chat-quick');
    CHAT_QUICK.forEach(t => {
      const b = el('button', { type: 'button', class: 'chipq', text: t });
      b.addEventListener('click', () => { A.select(); chatSubmit(t); });
      quick.append(b);
    });
    const sendInput = () => {
      const v = inp.value;
      inp.value = '';
      chatSubmit(v);
    };
    // 한글처럼 조합해서 쓰는 글자는, 조합이 끝난 뒤에 보내야 마지막 글자가 빠지거나 두 번 가지 않는다
    let wantSend = false;
    inp.addEventListener('compositionend', () => { if (wantSend) { wantSend = false; setTimeout(sendInput, 0); } });
    inp.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.preventDefault(); closeChat(); return; }
      if (e.key !== 'Enter' && e.code !== 'Enter' && e.code !== 'NumpadEnter') { wantSend = false; return; }
      e.preventDefault();
      if (e.isComposing) { wantSend = true; return; }
      sendInput();
    });
    // 글을 쓰는 동안에는 키 입력이 선수에게 가지 않게 한다
    inp.addEventListener('focus', () => I.setActive(false));
    inp.addEventListener('blur', () => { if (playingNow() && !app.paused && $('#m-pause').hidden) I.setActive(true); });
    $('#chat-send').addEventListener('click', () => { A.click(); sendInput(); if (chat.open) inp.focus(); });
    $('#chat-close').addEventListener('click', () => { A.click(); closeChat(); });
    for (const id of ['btn-chat', 'lobby-chat', 'result-chat']) {
      $('#' + id).addEventListener('click', () => { A.click(); if (chat.open) closeChat(); else openChat(!isTouch()); });
    }
  }

  // ───────── 일시정지 / 조작법 ─────────
  function canPause() {
    return app.match && app.mode !== 'attract' && app.match.state !== 'over' && $('#m-msg').hidden;
  }

  function openPause() {
    if (!canPause() || !$('#m-pause').hidden) return;
    const online = app.mode === 'online', host = online && app.on.role === 'host';
    if (!online) app.paused = true;
    I.setActive(false);
    $('#pause-title').textContent = app.spectate ? '관전 중' : '잠깐 쉬는 중';
    $('#pause-note').textContent = host ? '온라인 경기는 멈추지 않아요. 방장이 나가면 방이 닫혀요.'
      : app.spectate ? '경기는 계속 진행되고 있어요.'
      : online ? '온라인 경기는 멈추지 않아요. 다른 선수들이 기다리고 있어요!'
      : (app.mode === 'story' && MG.Story.pauseNote()) || '준비되면 계속하기를 눌러 주세요.';
    $('#pause-resume').textContent = app.spectate ? '계속 보기' : '계속하기';
    $('#pause-land').hidden = app.spectate;
    $('#m-pause').classList.toggle('plain', app.spectate); // 관전 중에는 설정 칸이 없다
    syncLand();
    $('#pause-quit').textContent = host ? '방 닫기' : online ? '방에서 나가기' : '그만두기';
    $('#m-pause').hidden = false;
  }

  function closePause() {
    $('#m-pause').hidden = true;
    app.paused = false;
    if (app.match && app.mode !== 'attract' && app.match.state !== 'over' && !app.spectate) I.setActive(true);
  }

  function quitMatch() {
    A.click();
    if (app.mode === 'story') { MG.Story.quit(); return; }
    if (app.mode === 'drill') { Meta.abort(); MG.DrillUI.quit(); return; }
    goTitle();
  }

  // 경기 화면의 것들을 치운다(스토리의 메뉴 화면으로 돌아갈 때)
  function endMatchUi() {
    Meta.abort();
    clearTimers(); hideModals();
    A.stopVoice();
    I.setActive(false);
    $('#hud').hidden = true; $('#touch').hidden = true;
  }

  function openHelp(from) {
    app.helpFrom = from;
    $('#m-help').hidden = false;
    $('#m-help .panel-body').scrollTop = 0;
  }

  // ───────── 메인 루프 ─────────
  // draw=false 는 화면이 가려진 방장이 경기를 계속 굴릴 때(다른 사람들이 멈추지 않도록)
  function tick(now, draw) {
    const dt = Math.min(draw ? 0.05 : 1.2, Math.max(0, (now - app.last) / 1000 || 0));
    app.last = now;
    const m = app.match;
    if (!m) return;
    if (!app.paused) {
      const inp = I.poll();
      I.setServing(m.srv === 0 && (m.state === 'serve' || m.state === 'toss'));
      // 받을 수 없는 위너가 떨어지는 순간에는 경기 시간이 느리게 흐른다
      const slow = m.slowAmt() > 0;
      if (slow !== app.slowOn) { app.slowOn = slow; if (slow && app.mode !== 'attract') A.slowIn(); }
      if (app.hitStop > 0) app.hitStop -= dt; else app.acc += dt * m.timeScale();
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
        if (app.pingT <= 0) { app.pingT = 1; updatePing(); }
      }
    }
    if (!draw) return;
    // 조준 모드일 때 조이스틱 색을 바꿔 지금 입력이 조준임을 알린다
    const aiming = !!(app.view.showAim && m.players[0].aiming);
    if (aiming !== app.aimOn) { app.aimOn = aiming; $('#stick-base').classList.toggle('aim', aiming); }
    updateSp(m);
    app.r.draw(m, app.paused ? 0 : dt, app.view);
  }

  function frame(ts) {
    requestAnimationFrame(frame);
    tick(ts, true);
  }

  // ───────── 초기화 ─────────
  function init() {
    app.r = new MG.Renderer($('#cv'));
    I.init({
      stickZone: $('#stick-zone'), stickBase: $('#stick-base'), stickKnob: $('#stick-knob'),
      oneZone: $('#shot-one'), oneName: $('#one-name'), rail: $('#swipe-rail'), canvas: $('#cv'), spBtn: $('#sp-btn'),
    });
    MG.Story.init({ $, $$, el, A, app, showScreen, showMsg, startMatch, startAttract, goTitle, later, endMatchUi });
    MG.Tour.init({ $, $$, el, A, app, showScreen, showMsg, startMatch, startAttract, goTitle, later, endMatchUi });
    Meta.init({ $, $$, el, A, showScreen, myLook: () => MG.charById(mineId()), myName: () => myNick() || MG.charById(mineId()).name });
    MG.DrillUI.init({ $, el, A, app, showScreen, startMatch, later, hint, callout, toAttract: leaveMatchView, myLook: () => MG.charById(mineId()) });
    syncPc(); syncLand();
    I.onTouchSeen = layout;
    I.onAnyKey = e => {
      A.unlock();
      if (MG.Story.onKey(e)) return; // 스토리의 대화 장면
      if (e.code === 'Enter' || e.code === 'NumpadEnter') {
        // 온라인 방에서는 엔터로 채팅 입력칸을 연다(메뉴 버튼에 놓인 엔터는 그 버튼의 것)
        if (!app.on.role || !app.on.room || $$('.modal').some(x => !x.hidden)) return;
        const ae = document.activeElement;
        if (ae && ae.tagName === 'BUTTON' && !ae.closest('#hud')) return;
        e.preventDefault();
        if (ae && ae !== document.body && ae.blur) ae.blur();
        openChat(true);
        return;
      }
      if (e.code === 'Escape' && chat.open) { closeChat(); return; }
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (!$('#m-help').hidden) { $('#m-help').hidden = true; return; }
        if (!$('#m-st').hidden) { if (e.code === 'Escape') $('#m-st-close').click(); return; }
        if (!$('#m-pause').hidden) closePause(); else openPause();
      }
    };
    // 화면을 떠나 있는 동안에는 소리를 모두 끈다: 화면이 가려졌거나(다른 앱·바탕화면·다른 탭) 창이 포커스를 잃었을 때.
    // 포커스 이벤트가 오지 않는 환경도 있으니, 화면을 누르거나 키를 치면 돌아온 것으로 본다.
    let focused = true;
    const syncAway = () => A.setAway(document.hidden || !focused);
    const here = () => { if (!focused) { focused = true; syncAway(); } };
    document.addEventListener('visibilitychange', () => { if (!document.hidden) focused = !document.hasFocus || document.hasFocus(); syncAway(); });
    window.addEventListener('blur', () => { focused = false; syncAway(); });
    window.addEventListener('focus', () => { focused = true; syncAway(); });
    window.addEventListener('pagehide', () => A.setAway(true));
    window.addEventListener('pageshow', syncAway);
    document.addEventListener('freeze', () => A.setAway(true));
    document.addEventListener('resume', syncAway);
    window.addEventListener('keydown', here, { capture: true });
    window.addEventListener('pointerdown', () => { here(); A.unlock(); }, { capture: true });
    window.addEventListener('resize', layout);
    // 화면은 스크롤되지 않는다. 글자판이나 포커스 때문에 밀려 올라간 화면은 제자리로 돌려놓는다
    const unscroll = () => {
      const a = document.activeElement;
      if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA')) return; // 글을 쓰는 동안은 브라우저에 맡긴다
      if (window.scrollX || window.scrollY) window.scrollTo(0, 0);
      for (const e of [document.documentElement, document.body, $('#app')]) if (e.scrollTop || e.scrollLeft) { e.scrollTop = 0; e.scrollLeft = 0; }
    };
    window.addEventListener('scroll', unscroll, { capture: true, passive: true });
    window.addEventListener('resize', unscroll);
    guardPan();
    document.addEventListener('focusout', () => setTimeout(unscroll, 60));
    document.addEventListener('visibilitychange', () => { if (document.hidden && app.mode !== 'online') openPause(); });
    window.addEventListener('pagehide', () => { if (app.on.role) Net.close(); });
    // 방장의 화면이 가려지면 화면 갱신이 멈추므로, 그동안에는 타이머로 경기를 굴린다
    setInterval(() => {
      if (document.hidden && app.on.role === 'host' && app.mode === 'online' && app.match) tick(performance.now(), false);
    }, 250);

    $$('[data-go]').forEach(b => b.addEventListener('click', () => {
      A.click();
      const go = b.dataset.go;
      if (go === 'online') showScreen('s-online');
      else if (go === 'story') MG.Story.open();
      else if (go === 'help') openHelp('title');
      else if (go === 'meta') Meta.open();
      else if (go === 'drill') MG.DrillUI.open();
      else openSetup(go);
    }));
    $$('[data-back]').forEach(b => b.addEventListener('click', () => {
      A.click();
      const m = app.setupMode;
      if (b.closest('#s-setup') && (m === 'host' || m === 'join')) showScreen('s-online');
      else showScreen('s-title');
    }));
    $('#setup-go').addEventListener('click', () => setupGo(false));
    $('#setup-alt').addEventListener('click', () => setupGo(true));
    $('#opt-sound').addEventListener('click', toggleSound);
    $('#btn-sound').addEventListener('click', toggleSound);
    $('#opt-voice').addEventListener('click', () => { prefs.voice = !prefs.voice; savePrefs(); syncSound(); A.click(); });
    $('#opt-vib').addEventListener('click', () => { prefs.vib = prefs.vib === false; savePrefs(); syncSound(); A.click(); buzz(20); });
    $('#btn-pause').addEventListener('click', () => { A.click(); openPause(); });
    $('#opt-land').addEventListener('click', () => setLand(!prefs.landing));
    $$('#pause-land [data-land]').forEach(b => b.addEventListener('click', () => setLand(b.dataset.land === 'on')));
    $('#lobby-land').addEventListener('click', () => {
      const R = app.room;
      if (!R || app.on.role !== 'host' || R.phase !== 'lobby') return;
      R.land = !R.land;
      prefs.roomLand = R.land ? 'on' : 'off';
      savePrefs(); A.select(); hostSync();
    });
    $('#lobby-sp').addEventListener('click', () => {
      const R = app.room;
      if (!R || app.on.role !== 'host' || R.phase !== 'lobby') return;
      R.skill = !R.skill;
      prefs.roomSp = R.skill ? 'on' : 'off';
      savePrefs(); A.select(); hostSync();
    });
    $('#lobby-skill').addEventListener('click', () => { A.click(); openSkillPick(); });
    $('#skill-close').addEventListener('click', () => { A.click(); $('#m-skill').hidden = true; });
    $('#pause-resume').addEventListener('click', () => { A.click(); closePause(); });
    $('#pause-help').addEventListener('click', () => { A.click(); openHelp('pause'); });
    $('#pause-quit').addEventListener('click', quitMatch);
    $('#help-close').addEventListener('click', () => { A.click(); $('#m-help').hidden = true; });
    $('#result-again').addEventListener('click', resultAgain);
    $('#result-lobby').addEventListener('click', () => { A.click(); hostToLobby(); });
    $('#result-menu').addEventListener('click', resultMenu);
    $('#bracket-go').addEventListener('click', bracketGo);
    $('#bracket-quit').addEventListener('click', () => { A.click(); goTitle(); });
    $('#lobby-start').addEventListener('click', () => { A.click(); hostStart(); });
    $('#lobby-sit').addEventListener('click', () => { A.select(); requestSeat(-1); });
    $('#lobby-cancel').addEventListener('click', () => { A.click(); leaveOnline(); showScreen('s-online'); });
    const flash = (btn, text) => { const old = btn.textContent; btn.textContent = text; setTimeout(() => { btn.textContent = old; }, 1300); };
    const copy = (btn, text) => {
      A.click();
      try { navigator.clipboard.writeText(text).then(() => flash(btn, '복사했어요'), () => flash(btn, '복사 실패')); }
      catch (e) { flash(btn, '복사 실패'); }
    };
    $('#lobby-copy').addEventListener('click', e => copy(e.currentTarget, Net.code));
    $('#lobby-link').addEventListener('click', e => copy(e.currentTarget, location.href.split('#')[0] + '#join-' + Net.code));

    initChat();
    syncSound();
    goTitle();
    const h = /^#join-([A-Za-z0-9]{5})$/.exec(location.hash || '');
    if (h) openSetup('join', Net.normalize(h[1]));
    requestAnimationFrame(frame);
  }

  window.MGApp = app;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

/* 스토리 시즌 2 '별빛 투어': 월드맵과 섬 지도, 주간 일정(훈련·휴식·어울리기), 스테이지와 별, 보물 상자, 도감, 랭킹전.
   자료는 tour-data.js(MG.TOUR), 대사는 tour-text.js(MG.TOUR_TEXT).
   저장 칸·대화 장면·능력치 창처럼 시즌 1 과 함께 쓰는 것은 story.js 의 것(MG.Story._x)을 빌려 쓴다. */
(function () {
  'use strict';
  const MG = window.MG, S = MG.STORY, T2 = MG.TOUR, TXT = MG.TOUR_TEXT, clamp = MG.clamp;
  let X = null, $ = null, el = null, A = null, SX = null;
  const rnd = { f: Math.random }; // 시험에서 바꿔 끼울 수 있는 난수
  const sv = () => SX.sv();
  const fmt = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const star3 = n => '★'.repeat(n) + '☆'.repeat(3 - n);
  const pick = a => a[Math.floor(rnd.f() * a.length)];
  const signed = n => (n > 0 ? '+' : '') + n;
  const btn = (text, cls, fn) => { const b = el('button', { type: 'button', class: 'btn ' + (cls || ''), text }); b.addEventListener('click', () => { A.click(); fn(); }); return b; };
  const NS = 'http://www.w3.org/2000/svg';
  function svg(tag, attrs, kids) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    for (const c of kids || []) if (c) e.appendChild(c);
    return e;
  }
  const INK = '#3B2A4A';

  // ───────── 진행 상황 ─────────
  const stagesOf = (t, I) => I.stages.filter(st => !st.extra || t.end);
  const isleStars = (t, I) => stagesOf(t, I).reduce((a, st) => a + (t.star[st.id] || 0), 0);
  const chestStars = (t, I) => I.stages.reduce((a, st) => a + (st.extra ? 0 : t.star[st.id] || 0), 0); // 상자는 숨은 경기의 별을 세지 않는다
  const allMax = t => 3 * T2.STAGES.filter(st => !st.extra || t.end).length;
  // 평일 일정(훈련·휴식·어울리기)을 지금 쓸 수 있는가. 투어 중에는 머무는 섬에서만, 한 주에 세 번
  const canDay = t => !!t.end || (t.view === t.isle && t.day < T2.DAYS);
  const whyNot = t => (t.view !== t.isle ? `지금 머무는 섬(${T2.isle(t.isle).name})에서만 할 수 있어요.` : '이번 주 평일 일정을 다 썼어요. 주말 경기에 나가 보세요!');
  const useDay = t => { if (!t.end) t.day++; };
  const tire = (t, n, floor) => { if (t.cond > floor) t.cond = Math.max(floor, t.cond - n); };
  const bgOf = st => T2.isle(st.isle).bg;
  const revealKind = t => (t.pal.bo >= 6 ? 'bo' : t.pal.mo >= 6 ? 'mo' : 'def');
  const epiKind = t => { const p = T2.PALS.map(x => x.id).filter(k => t.pal[k] >= 5).sort((a, b) => t.pal[b] - t.pal[a])[0]; return p || 'none'; };
  const palName = k => S.NPC[k].name;

  // 능력 점수를 더한다(이 섬의 한도까지). 돌려주는 값: 실제로 오른 점수와 단계
  function addAb(t, k, pts) {
    const cap = (t.end ? T2.AB_MAX : T2.capOf(t.isle)) * T2.AB_STEP;
    const a = t.ab[k], b = Math.min(cap, a + Math.max(0, Math.round(pts)));
    t.ab[k] = Math.max(a, b);
    return { gain: t.ab[k] - a, up: T2.lvOf(t.ab, k) - Math.min(T2.AB_MAX, Math.floor(a / T2.AB_STEP)) };
  }

  /* 선택지의 효과를 적용하고, 알려 줄 한 줄을 돌려준다(story.js 의 대화 장면이 부른다) */
  function applyEffect(eff) {
    const s = sv(), t = s.t2, notes = [];
    if (eff.coin < 0 && s.coin < -eff.coin) return '코인이 모자라서 그냥 지나쳤다.';
    if (eff.coin) { s.coin = Math.max(0, s.coin + eff.coin); notes.push(`코인 ${signed(eff.coin)}`); }
    if (eff.pal) for (const k in eff.pal) {
      const a = t.pal[k]; t.pal[k] = clamp(a + eff.pal[k], 0, T2.PAL_MAX);
      if (t.pal[k] !== a) notes.push(`${palName(k)}와의 사이 ♥ ${signed(t.pal[k] - a)}`);
    }
    if (eff.cond) { const a = t.cond; t.cond = clamp(a + eff.cond, 0, 100); if (t.cond !== a) notes.push(`컨디션 ${signed(t.cond - a)}`); }
    if (eff.ab) for (const k in eff.ab) {
      const g = addAb(t, k, eff.ab[k]);
      if (g.gain) notes.push(`${T2.abil(k).name} ${signed(g.gain)}` + (g.up ? ' · 단계가 올랐다!' : ''));
    }
    SX.save();
    return notes.join(' · ');
  }

  // ───────── 선수 카드(도감) ─────────
  const CARD_IDS = () => ['bo', 'le', 'mo', 'co', 'sog', 'miy', 'par', 'mor', 'dae', 'har', 'ira', 'sol', 'ang', 'dal', 'gim', 'sut', 'hwa']
    .concat(Object.keys(S.NPC).filter(k => !T2.PROFILE[k] && !['bo', 'le', 'mo', 'co'].includes(k)), MG.CHARS.map(c => c.id));
  // 0 없음 · 1 얻음 · 2 빛나는 카드(별 셋으로 이김)
  function cardState(s, id) {
    const t = s.t2;
    if (!t) return 0;
    if (t.card[id]) return t.card[id];
    if (id === 'bo' || id === 'le' || id === 'co') return 1;
    if (id === 'mo') return s.seen['t:isle1'] ? 1 : 0;
    // 시즌 1 에서 만난 선수들
    for (const st of S.STAGES) if (s.clear[st.id] && (st.opp.some(o => o.id === id) || (st.partner && st.partner.id === id))) return 1;
    return 0;
  }
  const cardCount = s => CARD_IDS().filter(id => cardState(s, id) > 0).length;

  // ───────── 들어가기 ─────────
  let mode = 'isle'; // 지금 보이는 지도: 'isle' 섬 · 'world' 월드맵
  function open() {
    const s = sv();
    if (!s) return;
    if (!s.clear[T2.UNLOCK]) { SX.openHub(); return; }
    if (!s.t2) s.t2 = T2.fresh();
    s.season = 2;
    SX.save();
    if (!s.seen['t:intro']) { SX.scene('t:intro', 'park', () => openIsle(), TXT.intro); return; }
    openIsle();
  }

  function show() {
    X.endMatchUi();
    const s = sv(), sb = $('#tr-open-stat');
    if (s.free > 0) sb.dataset.n = s.free; else delete sb.dataset.n;
    X.showScreen('s-tour');
    if (X.app.mode !== 'attract') X.startAttract();
    const got = MG.Meta.check();
    if (got.length) X.later(() => MG.Meta.toast(got), 500);
  }

  function openIsle(n) {
    const s = sv(), t = s.t2;
    sailTo = 0;
    const top = t.end ? T2.ISLES.length : t.isle;
    t.view = clamp(n || t.view || t.isle, 1, top);
    const I = T2.isle(t.view);
    // 처음 닿은 섬이면 도착 이야기부터
    if (I.n === t.isle && !s.seen['t:isle' + I.n]) { SX.scene('t:isle' + I.n, I.bg, () => openIsle(), TXT.isle[I.n]); return; }
    SX.save();
    mode = 'isle';
    renderIsle();
    show();
  }

  let sailTo = 0; // 별빛호가 가고 있는 섬(뱃길 연출 중일 때만)
  function openWorld(o) {
    SX.save();
    mode = 'world';
    sailTo = 0;
    renderWorld(o || {});
    show();
    // 뱃길 연출이 끝나면 새 섬에 닿는다. (show 가 배경 경기를 새로 시작하며 타이머를 비우므로 그 뒤에 건다)
    if (o && o.sail) {
      const to = sailTo = o.sail[1];
      X.later(() => { if (sailTo === to) { sailTo = 0; hideModal(); openIsle(to); } }, 2300);
    }
  }
  function refresh() { if (mode === 'world') renderWorld({}); else renderIsle(); }

  // ───────── 섬 화면 ─────────
  function meCard(s) {
    const cv = el('canvas', { width: 64, height: 64 });
    const need = S.xpNeed(s.lv), max = s.lv >= S.LV_MAX;
    const box = el('div', { class: 'tr-me' }, [
      cv,
      el('div', null, [el('b', { text: s.name }), el('span', { text: 'Lv.' + s.lv }), el('div', { class: 'xpbar' }, [el('i', { style: `width:${max ? 100 : Math.round(100 * s.xp / need)}%` })])]),
      el('span', { class: 'coin', text: fmt(s.coin) }),
    ]);
    box._paint = () => MG.drawPortrait(cv, S.playerChar(s), MG.OUTFITS[0]);
    return box;
  }
  const row = (name, ...kids) => el('div', { class: 'tr-row' }, [el('span', { class: 'k', text: name }), ...kids]);

  function statusBox(s, I) {
    const t = s.t2, C = T2.condOf(t.cond), here = !!t.end || I.n === t.isle;
    const box = el('div', { class: 'tr-stat' });
    if (t.end) box.append(row('일정', el('b', { text: '자유 일정' })));
    else if (!here) box.append(row('일정', el('small', { text: '지나온 섬이에요' })));
    else {
      const left = Math.max(0, T2.DAYS - t.day);
      const pips = el('span', { class: 'tr-days', role: 'img', 'aria-label': `평일 일정 ${left}번 남음` });
      for (let i = 0; i < T2.DAYS; i++) pips.append(el('i', { class: i < t.day ? 'used' : '' }));
      box.append(row(`${t.week}주차`, pips, el('small', { text: left ? `평일 ${left}번 남음` : '주말 경기!' })));
    }
    box.append(row('컨디션', el('span', { class: 'tr-cond ' + C.cls }, [el('i', { style: `width:${t.cond}%` })]), el('b', { class: 'tr-cname ' + C.cls, text: C.name })));
    box.append(row('섬의 별', el('span', { class: 'stars s3', text: '★' }), el('b', { text: `${isleStars(t, I)} / ${3 * stagesOf(t, I).length}` })));
    return box;
  }

  function hintText(s, I) {
    const t = s.t2;
    if (t.end) return T2.stars(t) >= T2.HIDDEN_STARS && !t.star.e6 ? '달빛 섬에 숨은 경기가 열렸어요!' : '어느 섬이든 자유롭게 다니며 별을 모으고, 월드맵에서 랭킹전에 도전해 보세요.';
    if (I.n !== t.isle) return `지나온 섬에서는 스테이지를 다시 하고 보물 상자를 열 수 있어요. 지금 머무는 섬은 ${T2.isle(t.isle).name}.`;
    const left = T2.DAYS - t.day, main = T2.mainNow(t);
    if (left > 0) return `평일 일정이 ${left}번 남았어요. 훈련장·숙소·광장 가운데 골라요. 곁길 스테이지와 보물 상자는 일정을 쓰지 않아요.`;
    return `주말이에요. '${main.title}'에 나갈 시간이에요!`;
  }

  function menuBtns() {
    const s = sv();
    const box = el('div', { class: 'tr-menu' }, [btn('능력치', 'small', SX.openStat), btn('장비', 'small', SX.openShop), btn('필살기', 'small', SX.openSkill), btn('도감', 'small', () => openBook())]);
    if (s.free > 0) box.firstChild.dataset.n = s.free;
    return box;
  }

  function renderIsle() {
    const s = sv(), t = s.t2, I = T2.isle(t.view);
    const top = t.end ? T2.ISLES.length : t.isle;
    const body = $('#tr-body');
    body.textContent = '';
    body.className = 'panel-body tr-body';
    $('#tr-map-btn').textContent = '월드맵';
    const me = meCard(s);
    const prev = el('button', { type: 'button', class: 'pm', 'aria-label': '앞 섬', text: '‹' });
    const next = el('button', { type: 'button', class: 'pm', 'aria-label': '다음 섬', text: '›' });
    prev.disabled = I.n <= 1; next.disabled = I.n >= top;
    prev.addEventListener('click', () => { A.select(); openIsle(I.n - 1); });
    next.addEventListener('click', () => { A.select(); openIsle(I.n + 1); });
    const nav = el('div', { class: 'st-chap tr-nav' }, [prev, el('h3', null, [`${I.n} · ${I.name}`, el('small', { text: I.place })]), next]);
    body.append(
      el('div', { class: 'tr-side' }, [me, nav, statusBox(s, I), el('p', { class: 'tr-hint', text: hintText(s, I) }), menuBtns()]),
      isleMap(s, I),
    );
    body.scrollTop = 0;
    requestAnimationFrame(me._paint);
  }

  // 매끄러운 닫힌 곡선(점들을 지나는 Catmull-Rom 을 베지에로)
  function blobPath(pts) {
    const n = pts.length, P = i => pts[(i + n) % n];
    let d = `M${P(0)[0].toFixed(1)},${P(0)[1].toFixed(1)}`;
    for (let i = 0; i < n; i++) {
      const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
      d += `C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)},${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)},${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
    }
    return d + 'Z';
  }
  const SHORE = [[3, 62], [5, 30], [16, 10], [40, 4], [66, 3], [88, 8], [97, 26], [98, 56], [95, 82], [80, 96], [54, 98], [26, 97], [8, 94], [2, 80]];
  const wob = (i, n) => { const v = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v) - 0.5; };

  /* 작은 그림들(지도 위의 꾸밈). 40×40 칸에 그린다 */
  const P = (d, fill, o) => svg('path', Object.assign({ d, fill: fill || 'none', stroke: INK, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, o));
  const DECO = {
    palm: () => [P('M20 38 Q17 27 22 16', 'none', { stroke: '#8D6146', 'stroke-width': 4 }), P('M22 16 Q10 8 3 17 Q13 13 22 16 Q31 7 38 15 Q29 12 22 16 Q20 5 12 3 Q16 10 22 16 Q28 4 33 4 Q26 9 22 16', '#6DBF7A')],
    lighthouse: () => [P('M14 37 H26 L24 14 H16 Z', '#fff'), P('M15 27 H25 L24.5 21 H15.5 Z', '#FF6B8B'), P('M15 14 H25 V8 H15 Z', '#FFE45C'), P('M13 8 L20 2 L27 8 Z', '#FF6B8B')],
    boat: () => [P('M5 26 H35 L30 34 H10 Z', '#fff'), P('M20 26 V5', 'none'), P('M21 7 L33 23 H21 Z', '#FF6B8B')],
    shell: () => [P('M20 34 L5 19 A15.5 15.5 0 0 1 35 19 Z', '#FFC4D0'), P('M20 34 L12 12 M20 34 L20 8 M20 34 L28 12', 'none', { 'stroke-width': 1.5 })],
    cactus: () => [P('M16 37 V12 a4 4 0 0 1 8 0 V37 Z', '#6DBF7A'), P('M16 26 H11 a3 3 0 0 1-3-3 V18 M24 22 H29 a3 3 0 0 0 3-3 V15', 'none', { stroke: '#6DBF7A', 'stroke-width': 6 }), P('M16 26 H11 a3 3 0 0 1-3-3 V18 M24 22 H29 a3 3 0 0 0 3-3 V15', 'none', { 'stroke-width': 1.2, 'stroke-dasharray': '0 3' })],
    pond: () => [svg('ellipse', { cx: 20, cy: 24, rx: 18, ry: 10, fill: '#7FD0F5', stroke: INK, 'stroke-width': 2 }), P('M10 23 q3-3 6 0 M22 27 q3-3 6 0', 'none', { stroke: '#fff' })],
    sun: () => [svg('circle', { cx: 20, cy: 20, r: 9, fill: '#FFE45C', stroke: INK, 'stroke-width': 2 }), P('M20 3 V7 M20 33 V37 M3 20 H7 M33 20 H37 M8 8 L11 11 M29 29 L32 32 M8 32 L11 29 M29 11 L32 8', 'none')],
    dune: () => [P('M2 34 Q12 14 22 28 Q28 18 38 34 Z', '#E9CF8E')],
    cloud: () => [P('M9 30 a7 7 0 0 1 2-13.5 a9.5 9.5 0 0 1 18 0 a7 7 0 0 1 2 13.5 Z', '#fff')],
    tea: () => [P('M3 34 q6-14 12 0 q5-12 11 0 q4-9 10 0 Z', '#6EC05F'), P('M3 24 q6-12 11 0 q5-10 10 0', 'none', { stroke: '#4E9A48' })],
    volcano: () => [P('M3 37 L15 11 H25 L37 37 Z', '#5A4A55'), P('M15 11 H25 L27 16 Q23 19 20 15 Q17 20 13 16 Z', '#FF6B4D'), P('M17 7 q-3-3 0-5 M23 8 q3-3 0-6', 'none', { stroke: '#fff' })],
    spring: () => [svg('ellipse', { cx: 20, cy: 27, rx: 17, ry: 9, fill: '#BDEBFF', stroke: INK, 'stroke-width': 2 }), P('M13 16 q-3-4 0-7 q3-3 0-6 M20 17 q-3-4 0-7 q3-3 0-6 M27 16 q-3-4 0-7 q3-3 0-6', 'none', { stroke: '#fff' })],
    rock: () => [P('M4 34 L10 18 L22 12 L34 22 L37 34 Z', '#6B5560')],
    moon: () => [P('M26 5 A15 15 0 1 0 35 27 A12 12 0 1 1 26 5 Z', '#FFE9A8')],
    lantern: () => [P('M20 3 V9', 'none'), svg('rect', { x: 12, y: 9, width: 16, height: 22, rx: 7, fill: '#FFD23F', stroke: INK, 'stroke-width': 2 }), P('M15 9 H25 M15 31 H25 M20 31 V37', 'none')],
    sparkle: () => [P('M20 3 Q21 19 37 20 Q21 21 20 37 Q19 21 3 20 Q19 19 20 3 Z', '#FFE9A8')],
    house: () => [P('M8 36 V19 H32 V36 Z', '#fff'), P('M4 20 L20 6 L36 20 Z', '#FF8A3D'), P('M17 36 V26 H23 V36', '#C9A27A')],
    cup: () => [P('M11 6 H29 V15 a9 9 0 0 1-18 0 Z', '#FFD23F'), P('M11 9 H6 a5 5 0 0 0 6 7 M29 9 H34 a5 5 0 0 1-6 7', 'none'), P('M20 24 V30 M13 34 H27 V30 H13 Z', '#FFD23F')],
  };
  function deco(kind, size, cls) {
    return svg('svg', { class: 'tr-deco ' + (cls || ''), viewBox: '0 0 40 40', width: size, height: size, 'aria-hidden': 'true' }, DECO[kind]());
  }
  // 섬마다 놓는 꾸밈 [그림, 가로 %, 세로 %, 크기]
  const ISLE_DECO = {
    1: [['lighthouse', 95, 9, 40], ['boat', 5, 8, 34], ['palm', 30, 47, 34], ['palm', 76, 44, 30], ['shell', 46, 66, 22]],
    2: [['sun', 6, 9, 36], ['cactus', 30, 47, 32], ['cactus', 77, 43, 28], ['pond', 46, 66, 40], ['dune', 96, 93, 34]],
    3: [['cloud', 6, 9, 46], ['cloud', 95, 10, 38], ['cloud', 96, 93, 40], ['tea', 30, 47, 34], ['tea', 76, 43, 32], ['tea', 46, 66, 30]],
    4: [['rock', 5, 9, 30], ['volcano', 76, 42, 46], ['spring', 46, 66, 36], ['spring', 30, 47, 30], ['rock', 96, 93, 26]],
    5: [['moon', 6, 10, 40], ['sparkle', 95, 9, 26], ['sparkle', 96, 92, 20], ['lantern', 30, 47, 24], ['lantern', 76, 43, 24], ['lantern', 46, 66, 24]],
  };
  const NODE_KIND = { match: '단식', dbl: '복식', boss: '챔피언', ch: '도전', mini: '미니' };

  function isleMap(s, I) {
    const t = s.t2, flip = I.n % 2 === 0, here = !!t.end || I.n === t.isle;
    const fx = x => (flip ? 100 - x : x);
    const pos = k => [fx(T2.SPOTS[k][0]), T2.SPOTS[k][1]];
    const map = el('div', { class: 'tr-map i' + I.n });
    for (const k in I.col) map.style.setProperty('--' + k, I.col[k]);
    // 바탕: 섬과 길
    const shore = blobPath(SHORE.map((p, i) => [fx(p[0] + wob(i, I.n) * 5), p[1] + wob(i + 40, I.n) * 5]));
    const art = svg('svg', { class: 'tr-art', viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' }, [
      svg('path', { d: shore, class: 'foam' }), svg('path', { d: shore, class: 'land' }),
      svg('ellipse', { cx: fx(32), cy: 70, rx: 20, ry: 14, class: 'patch' }), svg('ellipse', { cx: fx(70), cy: 32, rx: 22, ry: 15, class: 'patch' }),
    ]);
    for (const [a, b, main] of T2.PATHS) {
      const p = pos(a), q = pos(b);
      art.append(svg('line', { x1: p[0], y1: p[1], x2: q[0], y2: q[1], class: 'road' + (main ? ' main' : '') }), svg('line', { x1: p[0], y1: p[1], x2: q[0], y2: q[1], class: 'dots' + (main ? ' main' : '') }));
    }
    map.append(art);
    for (const [k, x, y, size] of ISLE_DECO[I.n]) { const d = deco(k, size); d.style.left = fx(x) + '%'; d.style.top = y + '%'; map.append(d); }

    const node = (cls, key, label, kids, fn) => {
      const b = el('button', { type: 'button', class: 'tr-node ' + cls, 'aria-label': label }, kids);
      const p = pos(key);
      b.style.left = p[0] + '%'; b.style.top = p[1] + '%';
      b.addEventListener('click', () => { A.click(); fn(); });
      map.append(b);
      return b;
    };
    // 시설
    const left = T2.DAYS - t.day, days = here && (t.end || left > 0);
    const palOpen = T2.PALS.some(p => !((t.hang[p.id] >> (I.n - 1)) & 1));
    node('fac' + (days ? ' on' : ''), 'gym', '훈련장', [el('b', { text: '훈련장' })], openGym);
    node('fac' + (days ? ' on' : ''), 'inn', '숙소', [el('b', { text: '숙소' })], openInn);
    node('fac' + (days && palOpen ? ' on' : '') + (palOpen && here ? ' dot' : ''), 'plaza', '광장', [el('b', { text: '광장' })], openPlaza);
    node('fac port', 'port', '항구 · 월드맵 보기', [el('b', { text: '항구' })], () => openWorld());
    // 스테이지
    const main = T2.mainNow(t);
    for (const st of I.stages) {
      if (st.extra && !t.end) { // 숨은 경기: 투어를 마치기 전에는 물음표로만 보인다
        node('stage lock secret', st.spot, '숨은 스테이지', [el('span', { class: 'kind', text: '???' }), el('small', { text: '비밀' })],
          () => X.showMsg('숨은 스테이지', `별빛 투어를 마친 뒤, 별을 ${T2.HIDDEN_STARS}개 모으면 열려요.`));
        continue;
      }
      const open = T2.open(t, st), n = t.star[st.id] || 0, now = st === main;
      const cls = 'stage k-' + st.kind + (st.main ? ' main' : '') + (open ? '' : ' lock') + (now ? (left > 0 ? ' now' : ' now go') : '') + (n ? ' done' : '');
      const why = st.extra ? `별 ${T2.HIDDEN_STARS}개를 모으면 열려요 (지금 ${T2.stars(t)}개)` : st.main ? '앞 주의 경기를 먼저 이겨야 해요' : `${st.week}주차에 열려요`;
      node(cls, st.spot, open ? `${st.title} · 별 ${n}개` : '잠긴 스테이지', [
        el('span', { class: 'kind k-' + st.kind, text: NODE_KIND[st.kind] }),
        open ? el('span', { class: 'stars s' + n, text: star3(n) }) : el('small', { text: '잠김' }),
        now ? el('i', { class: 'flag', text: left > 0 ? '주말' : '도전!' }) : null,
      ], () => { if (open) openStage(st); else X.showMsg('아직 갈 수 없어요', why); });
    }
    // 보물 상자
    for (const c of I.chests) {
      const have = chestStars(t, I), got = !!t.chest[c.id], ready = !got && have >= c.need;
      node('chest' + (got ? ' got' : ready ? ' ready' : ''), c.spot, got ? '연 보물 상자' : `보물 상자 · 섬의 별 ${c.need}개`, [
        el('i', { class: 'box' }), el('small', { text: got ? '열었음' : ready ? '열기!' : `★ ${have}/${c.need}` }),
      ], () => openChest(I, c));
    }
    return map;
  }

  // ───────── 월드맵 ─────────
  const WPOS = { home: [12, 72], 1: [27, 46], 2: [45, 72], 3: [57, 30], 4: [76, 58], 5: [88, 18], rank: [31, 12] };
  const WDECO = { 1: 'lighthouse', 2: 'cactus', 3: 'tea', 4: 'volcano', 5: 'moon' };
  function renderWorld(o) {
    const s = sv(), t = s.t2;
    const body = $('#tr-body');
    body.textContent = '';
    body.className = 'panel-body tr-body world';
    $('#tr-map-btn').textContent = '섬으로';
    const map = el('div', { class: 'tr-world' });
    const order = ['home', 1, 2, 3, 4, 5], reach = t.end ? 5 : t.isle;
    const art = svg('svg', { class: 'tr-art', viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
    for (let i = 0; i + 1 < order.length; i++) {
      const p = WPOS[order[i]], q = WPOS[order[i + 1]];
      art.append(svg('line', { x1: p[0], y1: p[1], x2: q[0], y2: q[1], class: 'sea-road' + (i < reach ? ' on' : '') }));
    }
    map.append(art);
    const wnode = (cls, key, label, kids, fn) => {
      const b = el('button', { type: 'button', class: 'tr-wnode ' + cls, 'aria-label': label }, kids);
      b.style.left = WPOS[key][0] + '%'; b.style.top = WPOS[key][1] + '%';
      if (fn) b.addEventListener('click', () => { A.click(); fn(); }); else b.disabled = true;
      map.append(b);
      return b;
    };
    wnode('home', 'home', '몽글 마을 · 시즌 1 로 돌아가기', [el('span', { class: 'isle', style: '--land:#BFE8A8' }, [deco('house', 30)]), el('b', { text: '몽글 마을' }), el('small', { text: '시즌 1' })], () => SX.openHub());
    for (const I of T2.ISLES) {
      const ok = I.n <= reach, done = I.n <= t.done;
      wnode('n' + I.n + (ok ? '' : ' lock') + (I.n === t.isle && !t.end ? ' cur' : '') + (done ? ' done' : ''), I.n, ok ? `${I.name} · 별 ${isleStars(t, I)}개` : '아직 갈 수 없는 섬', [
        el('span', { class: 'isle', style: `--land:${I.col.land};--land2:${I.col.land2}` }, [deco(WDECO[I.n], 30)]),
        el('b', { text: ok ? I.name : '???' }),
        el('small', { class: ok ? 'stars s3' : '', text: ok ? `★ ${isleStars(t, I)}/${3 * stagesOf(t, I).length}` : '잠김' }),
        done ? el('i', { class: 'flag', text: '완료' }) : null,
      ], ok ? () => openIsle(I.n) : null);
    }
    wnode('rank' + (t.end ? '' : ' lock'), 'rank', t.end ? `랭킹전 · 지금 ${t.rank}위` : '랭킹전 · 투어를 마치면 열려요', [
      el('span', { class: 'isle', style: '--land:#FFF3B8' }, [deco('cup', 30)]),
      el('b', { text: '랭킹전' }), el('small', { text: t.end ? `${t.rank}위` : '투어를 마치면' }),
    ], t.end ? () => openRank() : null);
    // 별빛호: 지금 머무는 섬 옆에 떠 있다. 섬을 옮길 때는 뱃길을 따라 간다
    const ship = deco('boat', 34, 'tr-ship');
    const at = k => { ship.style.left = WPOS[k][0] + '%'; ship.style.top = WPOS[k][1] + '%'; };
    at(o.sail ? o.sail[0] : t.end ? 5 : t.isle);
    map.append(ship);
    const cards = cardCount(s), total = CARD_IDS().length;
    body.append(map, el('p', { class: 'tr-hint', text: o.sail ? `별빛호가 ${T2.isle(o.sail[1]).name}로 떠납니다…` : `모은 별 ${T2.stars(t)} / ${allMax(t)} · 선수 카드 ${cards} / ${total} · 기념품 ${t.keep.length} / ${T2.KEEPS.length}` + (t.end ? ` · 랭킹 ${t.rank}위` : '') }));
    body.scrollTop = 0;
    if (o.sail) {
      map.classList.add('sailing');
      A.jingle('start');
      requestAnimationFrame(() => requestAnimationFrame(() => at(o.sail[1])));
    }
  }

  // ───────── 스테이지 안내 ─────────
  function preLines(st) {
    const tx = TXT[st.id];
    if (!tx || !tx.pre) return null;
    return st.id === 'e3' ? TXT.reveal[revealKind(sv().t2)].concat(tx.pre) : tx.pre;
  }
  const backFrom = st => { if (st.rank) { openWorld(); openRank(); } else openIsle(st.isle); };

  function goalList(st, n) {
    const ul = el('ul', { class: 'goals tr-goals' });
    if (st.rank) { for (const g of S.goalText(st)) ul.append(el('li', { class: 'rule', text: g })); return ul; }
    T2.starText(st).forEach((g, i) => ul.append(el('li', { class: i < n ? 'on' : '' }, [el('span', { class: 'stars s' + (i < n ? 1 : 0), text: '★' }), g])));
    if (st.kind !== 'mini') for (const g of S.goalText(st).slice(1)) ul.append(el('li', { class: 'rule', text: g }));
    return ul;
  }

  function openStage(st, skipTalk) {
    const s = sv(), t = s.t2;
    const pre = preLines(st);
    if (!skipTalk && pre && !s.seen['t:pre:' + st.id]) { SX.scene('t:pre:' + st.id, bgOf(st), () => openStage(st, true), pre); return; }
    const box = $('#st-stage');
    box.textContent = '';
    box.classList.add('tour');
    const mini = st.kind === 'mini', D = mini ? MG.Drill.info(st.mini) : null;
    const n = st.rank ? 0 : (t.star[st.id] || 0), first = st.rank || !n;
    const moK = 1 + 0.03 * t.pal.mo;
    const f = mini ? null : SX.faces(st);
    const C = T2.condOf(t.cond);
    const rw = el('div', { class: 'rewards' }, [
      el('span', { class: 'xp', text: first ? st.xp : Math.round(st.xp * 0.5) }),
      el('span', { class: 'coin', text: Math.round((first ? st.coin : st.coin * 0.4) * moK) }),
      first && st.give ? el('span', { class: 'tagx', text: '특별한 장비' }) : null,
      first ? null : el('span', { class: 'tagx', text: '다시 하기' }),
      el('span', { class: 'tagx cond ' + C.cls, text: '컨디션 ' + C.name }),
    ]);
    const go = btn(mini ? '시작' : st.kind === 'ch' ? '도전 시작' : '경기 시작', 'primary', () => (mini ? startMini(st) : startStage(st)));
    const again = pre ? btn('이야기 보기', '', () => SX.scene('t:pre:' + st.id, bgOf(st), () => openStage(st, true), pre)) : null;
    const back = btn('뒤로', 'ghost', () => backFrom(st));
    const left = T2.DAYS - t.day;
    const warn = !t.end && st === T2.mainNow(t) && left > 0 ? el('p', { class: 'tr-warn', text: `평일 일정이 ${left}번 남아 있어요. 이 경기를 이기면 남은 일정은 사라지고 다음 주로 넘어가요.` }) : null;
    box.append(...[
      el('h2', { text: st.title }),
      el('p', { class: 'lead top', text: mini ? `미니게임 · ${D.name}` + (t.best[st.id] ? ` · 최고 ${fmt(t.best[st.id])}${D.unit}` : '')
        : `${T2.KIND[st.kind].name} · ${MG.surfaceOf(st.court).name} 코트` + (st.goal.t === 'win' ? ` · ${MG.formatOf(st.format).desc}` : '') + (st.ruleName && st.ruleName !== '정식 경기' ? ` · ${st.ruleName}` : '') }),
      f,
      mini ? el('p', { class: 'lead', text: D.desc }) : null,
      st.rank ? null : el('div', { class: 'tr-have' }, [el('span', { text: '모은 별' }), el('span', { class: 'stars s' + n, text: star3(n) })]),
      goalList(st, n),
      el('p', { class: 'st-tip', text: st.tip || '' }),
      rw, warn,
      el('div', { class: 'row-btns' }, [go, again, back]),
    ].filter(Boolean));
    X.showScreen('s-st-stage');
    box.scrollTop = 0;
    if (f) requestAnimationFrame(f._paint);
  }

  // ───────── 경기 ─────────
  const R = { stage: null, m: null, T: null, B: null, pending: false, snap: null };
  const EXT = {
    onEvent(e, m) {
      const T = R.T;
      if (!T || m !== R.m) return;
      const was = T.state, n = T.n, err = T.err;
      T.onEvent(e);
      R.B.onEvent(e);
      if (T.state !== was || T.n !== n || T.err !== err) {
        SX.goalShow(T, R.stage);
        if (T.n !== n && !T.state) A.select();
      }
      // 경기 도중에 결판이 났으면 별 조건도 그 순간의 기록으로 따진다(남은 랠리의 실수는 세지 않는다)
      if (!was && T.state && e.type !== 'matchOver') { R.pending = true; R.snap = R.B.done(); if (T.state > 0) A.perfect(); else A.fault(); }
      if (e.type === 'serveSetup' && R.pending && m.state !== 'over') { R.pending = false; m.finish(T.state > 0 ? 0 : 1); }
    },
    onResult(m) { matchResult(m); },
    pauseNote() {
      const st = R.stage;
      if (!st) return '';
      return '목표 · ' + S.goalText(st).join(' · ') + (st.bonus.length ? ' / 별 · ' + st.bonus.map(T2.bonusText).join(' · ') : '');
    },
    quit() { const st = R.stage; R.T = null; R.m = null; if (st) backFrom(st); else openIsle(); },
  };

  function startStage(st) {
    const s = sv();
    const cfg = T2.matchConfig(st, S.playerChar(s), s);
    const gt = S.goalText(st);
    cfg.mode = 'story';
    cfg.noLand = !!st.rule.noLand;
    cfg.intro = {
      main: st.rank ? '랭킹전!' : st.kind === 'boss' ? (st.end ? '별빛 컵 결승!' : '챔피언전!') : st.kind === 'ch' ? '도전!' : '경기 시작!',
      sub: st.bonus.length ? `${gt[0]} · 별 ★ ${st.bonus.map(T2.bonusText).join(' ★ ')}` : gt.join(' · '),
    };
    R.stage = st; R.T = null; R.pending = false; R.snap = null;
    MG.Story._run.ext = EXT;
    X.startMatch(cfg);
    R.m = X.app.match;
    R.T = S.tracker(st, R.m);
    R.B = T2.bonusTrack(st, R.m);
    SX.goalShow(R.T, st);
  }

  function startMini(st) {
    const s = sv(), t = s.t2;
    t.mini[st.mini] = 1; SX.save();
    MG.DrillUI.start(st.mini, { tour: { type: 'stage', id: st.id }, me: S.playerChar(s), surface: st.court,
      sub: `${st.title} · 별 ${st.star.map(fmt).join(' / ')}${MG.Drill.info(st.mini).unit}` });
  }

  /* 경기·미니게임이 끝났을 때의 정산: 별, 경험치, 코인, 카드, 그리고 투어의 진행.
     돌려주는 값은 결과 화면이 쓴다 */
  function settle(st, ok, stars, score) {
    const s = sv(), t = s.t2;
    const prev = st.rank ? 0 : (t.star[st.id] || 0);
    const first = ok && (!!st.rank || !prev);
    const gained = ok ? Math.max(0, stars - prev) : 0;
    const moK = 1 + 0.03 * t.pal.mo;
    const xp = s.lv >= S.LV_MAX ? 0 : Math.round(st.xp * (ok ? (first ? 1 : 0.5) : 0.3));
    const coin = Math.round((st.coin * (ok ? (first ? 1 : 0.4) : 0.2) + 25 * Math.max(0, gained - (first ? 1 : 0))) * moK);
    const o = { ok, first, stars: ok ? stars : 0, prev, gained, xp, coin, lv0: s.lv, pct0: s.lv >= S.LV_MAX ? 100 : Math.round(100 * s.xp / S.xpNeed(s.lv)), up: 0, notes: [], sail: 0, ended: false };
    o.up = SX.addXp(s, xp);
    s.coin += coin;
    if (score && !st.rank) t.best[st.id] = Math.max(t.best[st.id] || 0, score);
    const I = T2.isle(st.isle);
    if (st.rank) {
      if (ok) { if (st.to < t.rank) o.notes.push([`${st.to}위로 올라섰어요!`, `${t.rank}위 → ${st.to}위`]); t.rank = Math.min(t.rank, st.to); t.rw++; }
      else { t.rl++; if (t.rank < 100) t.rank++; }
      if (ok) for (const id of st.card) if (!cardState(s, id)) { t.card[id] = 1; o.notes.push(['새 선수 카드', S.npcChar(st.opp[0]).name]); }
      tire(t, 5, 20);
      offers = null;
    } else if (ok) {
      const before = chestStars(t, I);
      t.star[st.id] = Math.max(prev, stars);
      for (const e of st.opp || []) {
        const v = stars >= 3 ? 2 : 1, had = cardState(s, e.id);
        if (had < v) { t.card[e.id] = v; o.notes.push([had ? '빛나는 카드가 됐어요' : '새 선수 카드', S.npcChar(e).name]); }
      }
      if (first && st.give && !s.own.includes(st.give)) { s.own.push(st.give); const it = S.item(st.give); o.notes.push([`새 장비 · ${it.name}`, it.desc]); }
      const now = chestStars(t, I);
      for (const c of I.chests) if (!t.chest[c.id] && now >= c.need && before < c.need) o.notes.push(['보물 상자를 열 수 있어요', `섬의 별 ${c.need}개를 모았어요 · 섬 지도에서 상자를 눌러요`]);
      // 주말 경기를 이기면 다음 주로, 섬의 챔피언을 이기면 다음 섬으로
      if (!t.end && st.main && st.isle === t.isle && st.main === t.week) {
        if (t.week < 3) { t.week++; t.day = 0; t.extra = 0; t.cond = clamp(t.cond + T2.COST.match + T2.COST.week, 0, 100); }
        else {
          t.done = Math.max(t.done, st.isle);
          t.cond = clamp(t.cond + 25, 0, 100); // 배를 타고 가며 쉰다
          if (st.end) {
            t.end = 1; o.ended = true;
            for (const k of T2.KEEPS) if (k.end && !t.keep.includes(k.id)) t.keep.push(k.id);
            if (!t.card.dal) t.card.dal = 1;
          } else { o.sail = st.isle; t.isle++; t.week = 1; t.day = 0; t.extra = 0; t.view = t.isle; }
        }
      } else tire(t, st.kind === 'mini' ? 4 : 8, 20);
    } else {
      tire(t, st.main ? 5 : st.kind === 'mini' ? 4 : 8, 20);
      if (!t.end && st.main && st.isle === t.isle && st.main === t.week) t.extra = 0; // 주말 경기에 졌으면 한 번 더 쉬어 갈 수 있다
    }
    SX.save();
    return o;
  }

  // 결과 화면(경기와 미니게임이 함께 쓴다)
  function resultScreen(st, o, d) {
    const s = sv();
    const box = $('#st-result');
    box.textContent = '';
    box.classList.add('tour');
    const bar = el('i', { style: `width:${o.pct0}%` });
    const moBonus = s.t2.pal.mo > 0 ? ` · 모카 덕분에 +${3 * s.t2.pal.mo}%` : '';
    const gain = el('div', { class: 'st-gain' }, [
      el('div', { class: 'line' }, [el('span', { text: o.ok ? (o.first ? '경험치' : '경험치 · 다시 깬 스테이지는 절반') : '위로 경험치' }), el('b', { text: s.lv >= S.LV_MAX && !o.xp ? '최고 레벨' : '+' + o.xp })]),
      el('div', { class: 'xpbar' }, [bar]),
      el('div', { class: 'line' }, [el('span', { text: '코인' + (o.gained > (o.first ? 1 : 0) ? ' · 새 별 보너스 포함' : '') + moBonus }), el('span', { class: 'coin', text: '+' + o.coin })]),
    ]);
    const conds = el('ul', { class: 'goals tr-goals' });
    d.conds.forEach(([text, ok]) => conds.append(el('li', { class: ok ? 'on' : '' }, [el('span', { class: 'stars s' + (ok ? 1 : 0), text: '★' }), text])));
    const kids = [
      el('h2', { class: 'result-title' + (o.ok ? '' : ' lose'), text: d.title }),
      el('div', { class: 'result-score', style: d.small ? 'font-size:20px' : '', text: d.line }),
      d.faces,
      st.rank ? null : el('div', { class: 'stars big s' + o.stars, text: star3(o.stars), 'aria-label': `별 ${o.stars}개` }),
      st.rank ? null : conds,
      d.extra ? el('p', { class: 'lead', text: d.extra }) : null,
      o.ok && !st.rank && o.stars < o.prev ? el('p', { class: 'lead', text: `지금까지의 최고는 별 ${o.prev}개예요.` }) : null,
      gain,
    ];
    if (o.up) kids.push(el('div', { class: 'st-up' }, [`레벨 업! Lv.${o.lv0} → Lv.${s.lv}`, el('small', { text: `능력치 포인트 +${o.up * S.PER_LV} · 아래 '능력치'에서 나눠 주세요` })]));
    for (const [a, b] of o.notes) kids.push(el('div', { class: 'st-up' }, [a, el('small', { text: b })]));
    if (!o.ok) { const q = pick(TXT.lose); kids.push(el('p', { class: 'st-quote' }, [el('b', { text: palName(q[0]) + ' ' }), q[1]])); }
    const again = () => (st.kind === 'mini' ? startMini(st) : startStage(st));
    const btns = el('div', { class: 'row-btns' });
    if (o.ok) {
      btns.append(btn(o.first ? '다음' : '돌아가기', 'primary', () => afterWin(st, o)));
      if (!o.first && !st.rank) btns.append(btn('한 번 더', '', again));
    } else {
      if (!st.rank) btns.append(btn('다시 도전', 'primary', again));
      btns.append(btn('돌아가기', st.rank ? 'primary' : 'ghost', () => backFrom(st)));
    }
    kids.push(btns);
    kids.filter(Boolean).forEach(k => box.append(k));
    A.jingle(o.ok ? 'match' : 'sad');
    if (o.up) X.later(() => A.levelUp(), 500);
    X.showScreen('s-st-result');
    box.scrollTop = 0;
    requestAnimationFrame(() => {
      if (d.faces) d.faces._paint();
      const pct1 = s.lv >= S.LV_MAX ? 100 : Math.round(100 * s.xp / S.xpNeed(s.lv));
      if (o.up) { bar.style.width = '100%'; X.later(() => { bar.style.transition = 'none'; bar.style.width = '0%'; void bar.offsetWidth; bar.style.transition = ''; bar.style.width = pct1 + '%'; }, 650); }
      else bar.style.width = pct1 + '%';
    });
  }

  function matchResult(m) {
    const st = R.stage, T = R.T;
    if (!st || !T) { openIsle(); return; }
    const ok = T.state > 0;
    const bonus = ok ? (R.snap || R.B.done()) : st.bonus.map(() => false);
    const stars = ok ? 1 + bonus.filter(Boolean).length : 0;
    const o = settle(st, ok, st.rank ? 1 : stars, 0);
    R.T = null; R.m = null;
    const count = st.goal.t !== 'win' || st.rule.maxErr != null;
    let line = m.score.sets.map(x => `${x.g[0]}-${x.g[1]}${x.tb != null ? `(${x.tb})` : ''}`).join('   ');
    if (st.goal.t === 'count') line = `${S.goalShort(st)} ${Math.min(T.n, T.need)} / ${T.need}`;
    else if (st.format === 'tb7') line = `타이브레이크 ${m.score.sets.length ? (ok ? `7-${m.score.sets[0].tb}` : `${m.score.sets[0].tb}-7`) : ''}`;
    else if (!line) line = `${m.score.games[0]}-${m.score.games[1]}`;
    if (st.rule.maxErr != null) line += ` · 실수 ${T.err} / ${T.maxErr}`;
    const texts = T2.starText(st);
    resultScreen(st, o, {
      title: ok ? (st.kind === 'ch' ? '도전 성공!' : '승리!') : (st.kind === 'ch' ? '도전 실패' : '아쉬운 패배'),
      line, small: count, faces: SX.faces(st, ok ? ['joy', 'sad'] : ['sad', 'joy']),
      conds: texts.map((g, i) => [g, i === 0 ? ok : bonus[i - 1]]),
    });
  }

  // 미니게임이 끝났을 때(MG.DrillUI 가 부른다). run: { type: 'stage', id } 또는 { type: 'train', k }
  function onDrill(m, run, lines) {
    const d = m.drill;
    if (run.type === 'train') { trainResult(run.k, MG.Drill.starsOf(d.kind, d.score, d.short), d, lines); return; }
    const st = T2.stage(run.id), D = MG.Drill.info(d.kind);
    const stars = MG.Drill.starsOf(d.kind, d.score, false, st.star), ok = stars > 0;
    const o = settle(st, ok, stars, d.score);
    const next = stars < 3 ? ` · 다음 별까지 ${fmt(st.star[stars] - d.score)}${D.unit}` : '';
    resultScreen(st, o, {
      title: ok ? D.name : '아쉬워요', line: fmt(d.score) + D.unit, faces: null,
      conds: T2.starText(st).map((g, i) => [g, i < stars]), extra: lines.join(' · ') + next,
    });
  }

  // 이긴 뒤: 뒷이야기 → (투어의 끝이면 엔딩, 섬을 마쳤으면 뱃길) → 지도로
  function afterWin(st, o) {
    const tx = TXT[st.id] || {};
    const fin = () => {
      if (o.ended) { ending(() => openWorld()); return; }
      if (o.sail) { openWorld({ sail: [o.sail, o.sail + 1] }); return; }
      backFrom(st);
    };
    if (o.first && tx.post && !st.rank) SX.scene('t:post:' + st.id, bgOf(st), fin, tx.post); else fin();
  }
  function ending(done) {
    const t = sv().t2;
    SX.scene('t:ending', 'moon', () => SX.scene('t:epi', 'moon', () => SX.scene(null, 'moon', done, TXT.end), TXT.epi[epiKind(t)]), TXT.ending);
  }

  // ───────── 평일 일정: 훈련 · 휴식 · 어울리기 ─────────
  const hideModal = () => { $('#m-st').hidden = true; };

  // 일정을 하나 쓴 뒤: 가끔 작은 사건이 생기고, 사이가 가까워졌으면 선물을 받는다
  function afterDay() {
    const s = sv(), t = s.t2;
    const back = () => giftCheck(() => openIsle());
    if (rnd.f() < 0.35) {
      const pool = TXT.events.filter(e => !t.ev.includes(e.id) && !(e.pre && t.end) && !(e.max && t.isle > e.max));
      if (pool.length) {
        const ev = pick(pool);
        t.ev.push(ev.id); SX.save();
        SX.scene(null, T2.isle(t.view).bg, back, ev.lines, applyEffect);
        return;
      }
    }
    back();
  }
  function giftCheck(done) {
    const s = sv(), t = s.t2;
    for (const p of T2.PALS) {
      if (t.pal[p.id] >= T2.GIFT_AT && !s.own.includes(p.gift)) {
        s.own.push(p.gift); SX.save();
        SX.scene('t:gift:' + p.id, T2.isle(t.view).bg, () => giftCheck(done), TXT.gift[p.id]);
        return;
      }
    }
    done();
  }

  function openGym() {
    const s = sv(), t = s.t2;
    SX.openModal('훈련장', body => {
      const C = T2.condOf(t.cond), cap = t.end ? T2.AB_MAX : T2.capOf(t.isle), can = canDay(t);
      body.append(el('p', { class: 'lead', text: `미니게임으로 능력을 길러요. 별을 많이 딸수록, 컨디션이 좋을수록 많이 올라요. 지금 컨디션은 ${C.name}(성과 ×${C.train}).` + (t.end ? '' : ` 이 섬에서는 ${cap}단계까지 기를 수 있어요.`) }));
      if (!can) body.append(el('p', { class: 'tr-warn', text: whyNot(t) }));
      const list = el('div', { class: 'shop' });
      for (const a of T2.ABIL) {
        const pts = t.ab[a.k], lv = T2.lvOf(t.ab, a.k), full = lv >= cap, D = MG.Drill.info(a.game);
        const go = btn('훈련하기', 'small primary', () => train(a.k, false));
        const auto = btn('가볍게', 'small', () => train(a.k, true));
        go.disabled = auto.disabled = !can || full;
        list.append(el('div', { class: 'tr-abil' }, [
          el('div', null, [
            el('b', { text: a.name }), el('span', { class: 'lv', text: `${lv}단계` }),
            el('small', { text: full ? (lv >= T2.AB_MAX ? '끝까지 길렀어요' : '이 섬에서는 여기까지예요. 다음 섬에서 더 기를 수 있어요') : `${D.name} · ${a.desc}` }),
            el('div', { class: 'xpbar' }, [el('i', { style: `width:${lv >= T2.AB_MAX ? 100 : pts % T2.AB_STEP}%` })]),
            el('small', { class: 'plus', text: lv ? T2.abilText(a.k, lv) : '아직 효과가 없어요' }),
          ]),
          el('div', { class: 'acts' }, [go, auto]),
        ]));
      }
      body.append(list, el('p', { class: 'lead', text: `'훈련하기'는 미니게임 성적에 따라 ${T2.GAIN[0]}~${T2.GAIN[3]}점, '가볍게'는 미니게임 없이 ${T2.GAIN_AUTO}점을 얻어요. 100점이 한 단계. 훈련하면 컨디션이 내려가요.` }));
    });
  }

  function train(k, auto) {
    const s = sv(), t = s.t2, a = T2.abil(k);
    if (!canDay(t)) return;
    hideModal();
    if (auto) { trainResult(k, -1, null, null); return; }
    t.mini[a.game] = 1; SX.save();
    MG.DrillUI.start(a.game, { short: true, tour: { type: 'train', k }, me: S.playerChar(s), surface: T2.isle(t.view).court, sub: `${a.name} 훈련 · 별을 많이 딸수록 많이 올라요` });
  }
  // stars: 미니게임에서 딴 별(0~3). 가볍게 맡겼으면 -1
  function trainResult(k, stars, d, lines) {
    const s = sv(), t = s.t2, a = T2.abil(k), C = T2.condOf(t.cond);
    const base = stars < 0 ? T2.GAIN_AUTO : T2.GAIN[stars];
    const leK = 1 + 0.03 * t.pal.le;
    const lv0 = T2.lvOf(t.ab, k), pct0 = lv0 >= T2.AB_MAX ? 100 : t.ab[k] % T2.AB_STEP;
    const g = addAb(t, k, base * C.train * leK);
    const cond0 = t.cond;
    t.cond = clamp(t.cond + (stars < 0 ? T2.COST.train / 2 : T2.COST.train), 0, 100);
    useDay(t);
    SX.save();
    const lv = T2.lvOf(t.ab, k);
    const box = $('#st-result');
    box.textContent = '';
    box.classList.add('tour');
    const bar = el('i', { style: `width:${pct0}%` });
    const D = d ? MG.Drill.info(d.kind) : null;
    const why = [`기본 ${base}`, C.train !== 1 ? `컨디션 ${C.name} ×${C.train}` : '', t.pal.le ? `레오와 함께 ×${leK.toFixed(2)}` : ''].filter(Boolean).join(' · ');
    const kids = [
      el('h2', { class: 'result-title', text: `${a.name} 훈련` }),
      d ? el('div', { class: 'result-score', text: fmt(d.score) + D.unit }) : el('p', { class: 'lead', text: '무리하지 않고 가볍게 몸을 풀었다.' }),
      d ? el('div', { class: 'stars big s' + stars, text: star3(stars), 'aria-label': `별 ${stars}개` }) : null,
      d ? el('p', { class: 'lead', text: lines.join(' · ') }) : null,
      el('div', { class: 'st-gain' }, [
        el('div', { class: 'line' }, [el('span', { text: `${a.name} · ${lv}단계` }), el('b', { text: '+' + g.gain })]),
        el('div', { class: 'xpbar' }, [bar]),
        el('div', { class: 'line' }, [el('small', { text: g.gain ? why : '이 섬에서 기를 수 있는 한도에 닿았어요' }), el('small', { text: `컨디션 ${cond0} → ${t.cond}` })]),
      ]),
      g.up ? el('div', { class: 'st-up' }, [`${a.name} ${lv}단계!`, el('small', { text: T2.abilText(k, lv) })]) : null,
      el('div', { class: 'row-btns' }, [btn('확인', 'primary', afterDay)]),
    ];
    kids.filter(Boolean).forEach(x => box.append(x));
    A.jingle(g.up ? 'match' : 'game');
    if (g.up) X.later(() => A.levelUp(), 500);
    X.showScreen('s-st-result');
    box.scrollTop = 0;
    requestAnimationFrame(() => {
      const pct1 = lv >= T2.AB_MAX ? 100 : t.ab[k] % T2.AB_STEP;
      if (g.up) { bar.style.width = '100%'; X.later(() => { bar.style.transition = 'none'; bar.style.width = '0%'; void bar.offsetWidth; bar.style.transition = ''; bar.style.width = pct1 + '%'; }, 650); }
      else bar.style.width = pct1 + '%';
    });
  }

  function openInn() {
    const s = sv(), t = s.t2;
    SX.openModal('숙소', body => {
      const C = T2.condOf(t.cond), can = canDay(t);
      const extra = !t.end && t.view === t.isle && t.day >= T2.DAYS && !t.extra;
      body.append(
        el('p', { class: 'lead', text: `하루 푹 쉬면 컨디션이 ${T2.COST.rest} 올라요. 컨디션이 좋으면 훈련 성과가 오르고, 경기에서 덜 지쳐요.` }),
        el('div', { class: 'tr-row big' }, [el('span', { class: 'k', text: '컨디션' }), el('span', { class: 'tr-cond ' + C.cls }, [el('i', { style: `width:${t.cond}%` })]), el('b', { class: 'tr-cname ' + C.cls, text: `${C.name} ${t.cond}` })]),
        el('ul', { class: 'goals tr-goals' }, T2.COND.map(c => el('li', { class: c === C ? 'on' : '', text: `${c.name} (${c.min} 이상) · 훈련 ×${c.train} · 경기 체력 ×${c.sta}` + (c.gauge ? ' · 필살기 게이지를 조금 채우고 시작' : '') }))),
      );
      const go = btn(can ? '하루 쉬기' : extra ? '주말 경기를 미루고 하루 더 쉬기' : '하루 쉬기', 'primary', () => rest(!can && extra));
      go.disabled = !(can || extra) || t.cond >= 100;
      if (!can && !extra) body.append(el('p', { class: 'tr-warn', text: t.view !== t.isle ? whyNot(t) : '이미 하루를 더 쉬었어요. 주말 경기에 나가 보세요!' }));
      else if (!can) body.append(el('p', { class: 'tr-warn', text: '평일 일정은 다 썼지만, 주말 경기를 미루고 하루 더 쉴 수 있어요. 한 번 쉬면 주말 경기에 나간 뒤에 다시 쉴 수 있어요.' }));
      body.append(el('div', { class: 'row-btns' }, [go]));
    });
  }
  function rest(extra) {
    const s = sv(), t = s.t2, a = t.cond;
    hideModal();
    t.cond = clamp(t.cond + T2.COST.rest, 0, 100);
    if (extra) t.extra = 1; else useDay(t);
    SX.save();
    A.jingle('game');
    X.showMsg('푹 쉬었어요', `${pick(TXT.rest)} 컨디션 ${a} → ${t.cond} (${T2.condOf(t.cond).name})`, extra ? () => openIsle() : afterDay);
  }

  function openPlaza() {
    const s = sv(), t = s.t2;
    SX.openModal('광장', body => {
      const can = canDay(t), i = t.view - 1, paints = [];
      body.append(el('p', { class: 'lead', text: '친구와 하루를 보내요. 사이가 가까워지면 좋은 일이 생기고, 이야기의 끝도 달라져요. 친구마다 섬 하나에서 한 번씩 어울릴 수 있어요.' }));
      if (!can) body.append(el('p', { class: 'tr-warn', text: whyNot(t) }));
      const list = el('div', { class: 'shop' });
      for (const p of T2.PALS) {
        const h = t.pal[p.id], seen = (t.hang[p.id] >> i) & 1, has = s.own.includes(p.gift);
        const cv = el('canvas', { width: 60, height: 60 });
        paints.push(() => MG.drawPortrait(cv, SX.castChar(p.id), '#8E7BD6', h >= 6 ? 'joy' : null));
        const go = btn(seen ? '어울렸어요' : '어울리기', 'small' + (seen ? '' : ' primary'), () => hang(p.id));
        go.disabled = !can || !!seen;
        list.append(el('div', { class: 'tr-pal' }, [
          cv,
          el('div', null, [
            el('b', { text: p.name }), el('span', { class: 'hearts', 'aria-label': `사이 ${h} / ${T2.PAL_MAX}`, text: '♥'.repeat(Math.ceil(h / 2)) + '♡'.repeat(5 - Math.ceil(h / 2)) }), el('span', { class: 'lv', text: `${h} / ${T2.PAL_MAX}` }),
            el('small', { text: p.perk }),
            el('small', { class: 'plus', text: has ? `선물 받음 · ${S.item(p.gift).name}` : `사이가 ${T2.GIFT_AT}이 되면 선물을 줘요` }),
          ]),
          go,
        ]));
      }
      body.append(list);
      requestAnimationFrame(() => paints.forEach(f => f()));
    });
  }
  function hang(p) {
    const s = sv(), t = s.t2, i = t.view - 1;
    if (!canDay(t) || (t.hang[p] >> i) & 1) return;
    hideModal();
    t.hang[p] |= 1 << i;
    useDay(t);
    t.cond = clamp(t.cond + T2.COST.hang, 0, 100);
    SX.save();
    SX.scene('t:hang:' + p + i, T2.isle(t.view).bg, afterDay, TXT.hang[p][i].lines, applyEffect);
  }

  // ───────── 보물 상자 ─────────
  function lootLines(c) {
    const a = [`코인 ${c.coin}`];
    if (c.keep) a.push(`기념품 '${T2.keep(c.keep).name}'`);
    for (const b of [c.ab, c.ab2]) if (b) a.push(`${T2.abil(b[0]).name} +${b[1]}`);
    return a;
  }
  function openChest(I, c) {
    const s = sv(), t = s.t2;
    SX.openModal('보물 상자', body => {
      const have = chestStars(t, I), got = !!t.chest[c.id];
      const pic = el('div', { class: 'tr-chest' + (got ? ' got' : have >= c.need ? ' ready' : '') }, [el('i', { class: 'box' })]);
      if (got) {
        const k = T2.keep(c.keep);
        body.append(pic, el('p', { class: 'lead', text: '이미 연 상자예요. 들어 있던 것: ' + lootLines(c).join(' · ') }), k ? el('p', { class: 'st-tip', text: `${k.name} — ${k.desc}` }) : null);
      } else if (have >= c.need) {
        const go = btn('상자 열기', 'primary', () => {
          t.chest[c.id] = 1;
          s.coin += c.coin;
          if (c.keep && !t.keep.includes(c.keep)) t.keep.push(c.keep);
          for (const b of [c.ab, c.ab2]) if (b) t.ab[b[0]] = Math.min(T2.AB_MAX * T2.AB_STEP, t.ab[b[0]] + b[1]); // 상자의 능력 점수는 섬의 한도를 넘어도 된다
          SX.save();
          A.jingle('match'); X.later(() => A.coin(), 400);
          openChest(I, c);
        });
        body.append(pic, el('p', { class: 'lead', text: `${I.name}에서 별 ${c.need}개를 모았어요. 상자를 열어 볼까요?` }), el('div', { class: 'row-btns' }, [go]));
      } else {
        body.append(pic, el('p', { class: 'lead', text: `${I.name}에서 별 ${c.need}개를 모으면 열려요. 지금 ${have}개.` }),
          el('div', { class: 'xpbar' }, [el('i', { style: `width:${Math.round(100 * have / c.need)}%` })]),
          el('p', { class: 'st-tip', text: '곁길 스테이지를 깨거나, 이미 깬 스테이지의 별 조건을 채워 보세요.' }));
      }
    });
  }

  // ───────── 능력치 창에 덧붙이는 투어 능력 ─────────
  function abilBox(s) {
    const t = s.t2;
    const box = el('div', { class: 'tr-abils' }, [el('span', { class: 'label', text: '별빛 투어에서 기른 능력 · 섬의 훈련장에서 길러요' })]);
    for (const a of T2.ABIL) {
      const lv = T2.lvOf(t.ab, a.k);
      box.append(el('div', { class: 'tr-row' }, [el('span', { class: 'k', text: a.name }), el('b', { text: `${lv}단계` }), el('small', { text: lv ? T2.abilText(a.k, lv) : a.desc })]));
    }
    return box;
  }

  // ───────── 도감: 선수 카드 · 이야기 · 기념품 ─────────
  let bookTab = 'card', cardSel = null;
  function openBook(tab) {
    if (tab) bookTab = tab;
    const s = sv(), t = s.t2;
    SX.openModal('도감', body => {
      const ids = CARD_IDS();
      const tabs = el('div', { class: 'st-tabs' });
      for (const [k, name] of [['card', `선수 카드 ${cardCount(s)}/${ids.length}`], ['tale', '이야기'], ['keep', `기념품 ${t.keep.length}/${T2.KEEPS.length}`]]) {
        const b = el('button', { type: 'button', class: 'st-tab', 'aria-pressed': String(k === bookTab), text: name });
        b.addEventListener('click', () => { A.select(); openBook(k); });
        tabs.append(b);
      }
      body.append(tabs);
      if (bookTab === 'card') {
        const info = el('div', { class: 'tr-cardinfo' });
        const grid = el('div', { class: 'tr-cards' }), paints = [];
        const showInfo = id => {
          const v = cardState(s, id), ch = SX.castChar(id);
          info.textContent = '';
          if (!v) { info.append(el('b', { text: '???' }), el('small', { text: '아직 만나지 못한 선수예요. 이기거나 함께 뛰면 카드를 얻어요.' })); return; }
          const tag = ch.tag || (S.NPC[id] && S.NPC[id].tag) || ch.species || '';
          let line = T2.PROFILE[id] || (MG.CHARS.some(c => c.id === id) ? '몽글 챔피언십의 강자.' : '몽글 마을에서 만난 선수.');
          if (id === 'bo' && t.end) line = '곰 인형 탈 속의 주인공. 응원석이 아니라 네트 너머에 서고 싶었던 단짝.';
          if (id === 'dal' && t.end) line = '올여름의 가면 선수. 정체는… 이제 다 알죠?';
          info.append(el('b', { text: ch.name }), el('span', { class: 'lv', text: tag + (v > 1 ? ' · 빛나는 카드' : '') }), el('small', { text: line }));
        };
        for (const id of ids) {
          const v = cardState(s, id), ch = SX.castChar(id);
          const cv = el('canvas', { width: 60, height: 60 });
          const b = el('button', { type: 'button', class: 'tr-card' + (v ? (v > 1 ? ' shiny' : '') : ' lock'), 'aria-label': v ? ch.name : '아직 얻지 못한 카드', 'aria-pressed': String(cardSel === id) }, [cv, el('small', { text: v ? ch.name : '???' })]);
          b.addEventListener('click', () => { A.select(); cardSel = id; grid.querySelectorAll('.tr-card').forEach(x => x.setAttribute('aria-pressed', String(x === b))); showInfo(id); });
          if (v) paints.push(() => MG.drawPortrait(cv, ch, '#8E7BD6'));
          grid.append(b);
        }
        showInfo(cardSel && ids.includes(cardSel) ? cardSel : 'bo');
        body.append(info, grid, el('p', { class: 'lead', text: '투어에서 이긴 상대와 시즌 1에서 만난 선수들이 모여요. 별 셋으로 이기면 카드가 빛나요.' }));
        requestAnimationFrame(() => paints.forEach(f => f()));
      } else if (bookTab === 'tale') {
        const list = el('div', { class: 'shop' });
        const add = (title, sub, bg, lines) => {
          const b = el('button', { type: 'button', class: 'shop-item tale' + (lines ? '' : ' locked') }, [
            el('span', { class: 'ico' + (lines ? '' : ' none'), style: lines ? '--c:var(--butter)' : '' }),
            el('span', null, [el('b', { text: lines ? title : '???' }), el('small', { text: sub })]),
            el('span', { class: 'act', text: lines ? '보기' : '잠김' }),
          ]);
          if (lines) b.addEventListener('click', () => { A.click(); hideModal(); SX.scene(null, bg, () => { X.showScreen('s-tour'); openBook('tale'); }, lines); });
          else b.disabled = true;
          list.append(b);
        };
        add('별빛 투어 초대장', '여는 이야기', 'park', TXT.intro);
        const top = t.end ? T2.ISLES.length : t.isle;
        for (const I of T2.ISLES) {
          if (I.n > top) { add('', `${I.n}번째 섬에 닿으면 볼 수 있어요`, I.bg, null); continue; }
          add(`${I.name}에 닿다`, `${I.n}번째 섬`, I.bg, TXT.isle[I.n]);
          for (const st of I.stages) {
            const tx = TXT[st.id];
            if (!tx) continue;
            if (!t.star[st.id]) { if (!st.extra) add('', `${I.name}의 ${T2.KIND[st.kind].name} 스테이지를 깨면 볼 수 있어요`, I.bg, null); continue; }
            add(st.title, `${I.name} · ${T2.KIND[st.kind].name}`, bgOf(st), (st.id === 'e3' ? TXT.reveal[revealKind(t)].concat(tx.pre) : tx.pre).concat(tx.post || []));
          }
          for (const p of T2.PALS) {
            const sc = TXT.hang[p.id][I.n - 1];
            add(sc.t, `${p.name}와 어울리기 · ${I.name}`, I.bg, (t.hang[p.id] >> (I.n - 1)) & 1 ? sc.lines : null);
          }
        }
        for (const p of T2.PALS) add(`${p.name}의 선물`, `${p.name}와의 사이 ${T2.GIFT_AT}`, 'park', s.own.includes(p.gift) ? TXT.gift[p.id] : null);
        if (t.end) {
          add('별빛 컵의 밤', '끝맺는 이야기', 'moon', TXT.ending);
          const E = [['bo', '보리와 사이가 5 이상일 때의 뒷이야기'], ['le', '레오와 사이가 5 이상일 때의 뒷이야기'], ['mo', '모카와 사이가 5 이상일 때의 뒷이야기']];
          for (const [k, sub] of E) add(`돌아오는 배 · ${palName(k)}`, sub, 'moon', t.pal[k] >= 5 ? TXT.epi[k] : null);
          add('돌아오는 배 · 혼자', '뒷이야기', 'moon', TXT.epi.none);
          add('가면이 벗겨진 날 · 고백', '보리와 사이가 6 이상일 때', 'moon', t.pal.bo >= 6 ? TXT.reveal.bo : null);
          add('가면이 벗겨진 날 · 특종', '모카와 사이가 6 이상일 때', 'moon', t.pal.mo >= 6 ? TXT.reveal.mo : null);
          add('가면이 벗겨진 날 · 바닷바람', '또 다른 모습', 'moon', TXT.reveal.def);
        } else add('', '투어를 마치면 볼 수 있어요', 'moon', null);
        body.append(el('p', { class: 'lead', text: '지나온 이야기를 다시 볼 수 있어요. 다시 볼 때는 선택지를 골라도 사이가 달라지지 않아요.' }), list);
      } else {
        const list = el('div', { class: 'shop' });
        for (const k of T2.KEEPS) {
          const has = t.keep.includes(k.id);
          const from = T2.ISLES.find(I => I.chests.some(c => c.keep === k.id));
          list.append(el('div', { class: 'shop-item' + (has ? '' : ' locked') }, [
            el('span', { class: 'ico' + (has ? '' : ' none'), style: has ? '--c:var(--ball)' : '' }),
            el('span', null, [el('b', { text: has ? k.name : '???' }), el('small', { text: has ? k.desc : from ? `${from.name}의 보물 상자에 들어 있어요` : '투어를 마치면 받아요' })]),
            el('span', { class: 'act', text: has ? '' : '잠김' }),
          ]));
        }
        body.append(el('p', { class: 'lead', text: '섬의 보물 상자에서 나온 기념품이에요. 상자는 그 섬에서 모은 별로 열어요.' }), list);
      }
    });
  }

  // ───────── 랭킹전(투어를 마친 뒤) ─────────
  let offers = null;
  function openRank() {
    const s = sv(), t = s.t2;
    if (!t.end) return;
    if (!offers) offers = T2.rankOffers(t, rnd.f);
    SX.openModal('랭킹전', body => {
      const paints = [];
      body.append(
        el('div', { class: 'tr-rank' }, [el('b', { text: `${t.rank}위` }), el('span', { text: `${t.rw}승 ${t.rl}패` })]),
        el('p', { class: 'lead', text: t.rank <= 1 ? '정상에 올랐어요! 도전자들을 상대로 자리를 지켜 보세요.' : '상대를 골라 도전해요. 높은 순위를 노릴수록 상대가 강해요. 지면 한 계단 내려가요.' }),
      );
      const list = el('div', { class: 'shop' });
      for (const o of offers) {
        const ch = S.npcChar(o.opp[0]);
        const cv = el('canvas', { width: 52, height: 52 });
        paints.push(() => MG.drawPortrait(cv, ch, MG.OUTFITS[1]));
        const b = el('button', { type: 'button', class: 'shop-item rank' }, [
          cv,
          el('span', null, [el('b', { text: t.rank <= 1 ? `방어전 · ${ch.name}` : `${o.to}위 도전 · ${ch.name}` }), el('small', { text: `${MG.surfaceOf(o.court).name} 코트 · ${MG.formatOf(o.format).desc}` + (o.ruleName !== '정식 경기' && o.ruleName !== '타이브레이크 단판' && o.ruleName !== '6게임 한 세트' ? ` · ${o.ruleName}` : '') })]),
          el('span', { class: 'act coin', text: o.coin }),
        ]);
        b.addEventListener('click', () => { A.click(); hideModal(); openStage(o, true); });
        list.append(b);
      }
      const re = btn('다른 상대 찾기', 'small', () => { offers = null; openRank(); });
      body.append(list, el('div', { class: 'row-btns' }, [re]));
      requestAnimationFrame(() => paints.forEach(f => f()));
    });
  }

  // ───────── 업적 ─────────
  MG.Meta.addAch([
    { id: 't1', name: '섬 여행자', desc: '별빛 투어에서 첫 번째 섬의 챔피언 이기기', title: 1, goal: 1, get: (s, x) => (x.t ? x.t.done : 0) },
    { id: 't2', name: '별빛 챔피언', desc: '별빛 컵에서 우승하기', title: 1, goal: 1, get: (s, x) => (x.t ? x.t.end : 0) },
    { id: 't3', name: '별 수집가', desc: '별빛 투어에서 별 45개 모으기', title: 1, goal: 45, item: 'trbow', get: (s, x) => (x.t ? x.t.stars : 0) },
    { id: 't4', name: '별빛 완전 정복', desc: '별빛 투어의 별 90개를 모두 모으기', title: 1, goal: 90, get: (s, x) => (x.t ? x.t.stars : 0) },
    { id: 't5', name: '도감 박사', desc: '선수 카드 30장 모으기', title: 1, goal: 30, get: (s, x) => (x.t ? x.t.cards : 0) },
    { id: 't6', name: '랭킹 1위', desc: '랭킹전에서 1위에 오르기', title: 1, goal: 1, get: (s, x) => (x.t ? x.t.rank1 : 0) },
    { id: 't7', name: '둘도 없는 사이', desc: '별빛 투어의 친구 한 명과 사이를 끝까지 올리기', title: 1, goal: 10, get: (s, x) => (x.t ? x.t.pal : 0) },
  ]);

  // ───────── 밖에서 부르는 것들 ─────────
  MG.Tour = {
    init(api) {
      X = api; $ = api.$; el = api.el; A = api.A; SX = MG.Story._x;
      $('#tr-back').addEventListener('click', () => { A.click(); X.goTitle(); });
      $('#tr-map-btn').addEventListener('click', () => { A.click(); if (mode === 'world') openIsle(); else openWorld(); });
      $('#tr-open-stat').addEventListener('click', () => { A.click(); SX.openStat(); });
      $('#tr-open-shop').addEventListener('click', () => { A.click(); SX.openShop(); });
      $('#tr-open-skill').addEventListener('click', () => { A.click(); SX.openSkill(); });
      $('#tr-open-book').addEventListener('click', () => { A.click(); openBook(); });
    },
    open, refresh, abilBox, onDrill,
    // 미니게임을 그만뒀을 때(MG.DrillUI 가 부른다)
    quit() { openIsle(); },
    // 연습장에 이 미니게임을 보여 줘도 되는가: 어느 저장 칸에서든 투어에서 만났으면
    knows(kind) { return SX ? SX.slots().some(s => s && s.t2 && s.t2.mini[kind]) : false; },
    // 기록실에 알려 주는 요약(저장 칸 가운데 가장 멀리 간 것)
    sum(slots) {
      const o = { done: 0, end: 0, stars: 0, cards: 0, rank1: 0, pal: 0 };
      for (const s of slots) {
        const t = s && s.t2;
        if (!t) continue;
        o.done = Math.max(o.done, t.done); o.end = Math.max(o.end, t.end);
        o.stars = Math.max(o.stars, T2.stars(t)); o.cards = Math.max(o.cards, cardCount(s));
        if (t.end && t.rank <= 1) o.rank1 = 1;
        o.pal = Math.max(o.pal, t.pal.bo, t.pal.le, t.pal.mo);
      }
      return o;
    },
    _rnd: rnd, _settle: settle, _R: R, _openIsle: openIsle, _openWorld: openWorld, _openStage: openStage, _startStage: startStage, _openBook: openBook, _openRank: openRank,
    _train: train, _rest: rest, _hang: hang, _afterDay: afterDay, _cardCount: cardCount,
  };
})();

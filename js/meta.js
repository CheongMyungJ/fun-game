/* 기록실: 통산 기록, 업적, 칭호, 꾸미기(모자·얼굴·몸 장식·라켓·공 효과). 모두 이 기기에 저장한다.
   경기 진행은 app.js 가 맡고, 여기서는 경기에서 일어난 일을 세어 두었다가 끝날 때 기록과 업적에 반영한다. */
(function () {
  'use strict';
  const MG = window.MG;
  let X = null, $ = null, el = null, A = null;
  const KEY = 'mg-tennis-rec-v1';

  // ───────── 꾸미기 아이템 ─────────
  // 공 효과(tr): 내가 친 공이 날아가는 동안 뒤에 남는 장식. 그림은 trail.js 가 그린다
  const SLOTS = [['hat', '모자'], ['face', '얼굴'], ['body', '몸 장식'], ['rk', '라켓'], ['tr', '공 효과']];
  const ITEMS = [
    { id: 'cap', slot: 'hat', name: '캡 모자', free: true },
    { id: 'bow', slot: 'hat', name: '리본' },
    { id: 'sprout', slot: 'hat', name: '새싹' },
    { id: 'flower', slot: 'hat', name: '꽃 한 송이' },
    { id: 'beanie', slot: 'hat', name: '털모자' },
    { id: 'straw', slot: 'hat', name: '밀짚모자' },
    { id: 'phones', slot: 'hat', name: '헤드폰' },
    { id: 'party', slot: 'hat', name: '고깔모자' },
    { id: 'halo', slot: 'hat', name: '천사 고리' },
    { id: 'crown', slot: 'hat', name: '왕관' },
    { id: 'glasses', slot: 'face', name: '동그란 안경', free: true },
    { id: 'sun', slot: 'face', name: '선글라스' },
    { id: 'patch', slot: 'face', name: '반창고' },
    { id: 'mask', slot: 'face', name: '영웅 가면' },
    { id: 'scarf', slot: 'body', name: '목도리', free: true },
    { id: 'medal', slot: 'body', name: '금메달' },
    { id: 'cape', slot: 'body', name: '빨간 망토' },
    { id: 'wings', slot: 'body', name: '천사 날개' },
    { id: 'champ', slot: 'body', name: '챔피언 망토' },
    { id: 'mint', slot: 'rk', name: '민트 라켓' },
    { id: 'berry', slot: 'rk', name: '딸기 라켓' },
    { id: 'bolt', slot: 'rk', name: '번개 라켓' },
    { id: 'night', slot: 'rk', name: '밤하늘 라켓' },
    { id: 'rainbow', slot: 'rk', name: '무지개 라켓' },
    { id: 'gold', slot: 'rk', name: '황금 라켓' },
  ];
  MG.Trail.LIST.forEach((e, i) => ITEMS.push({ id: e.id, slot: 'tr', name: e.name, free: i === 0 }));
  const item = id => ITEMS.find(i => i.id === id) || null;

  // ───────── 업적 ─────────
  /* get(s, x): 지금 값. s 는 통산 기록, x 는 { ch, end, extra }(스토리 진행)과 연습장 최고 기록(d).
     item: 보상 아이템, title: 1 이면 업적 이름이 칭호가 된다. */
  const count = o => Object.keys(o || {}).length;
  const ACH = [
    { id: 'w1', name: '첫 승리', desc: '경기에서 한 번 이기기', get: s => s.w, goal: 1, item: 'bow' },
    { id: 'w10', name: '동네 고수', desc: '10번 이기기', get: s => s.w, goal: 10, title: 1, item: 'tstar' },
    { id: 'w30', name: '코트의 별', desc: '30번 이기기', get: s => s.w, goal: 30, title: 1, item: 'straw' },
    { id: 'w100', name: '살아 있는 전설', desc: '100번 이기기', get: s => s.w, goal: 100, title: 1, item: 'tcomet' },
    { id: 'st3', name: '연승 행진', desc: '3번 연달아 이기기', get: s => s.streakBest, goal: 3, item: 'mint' },
    { id: 'st7', name: '연승왕', desc: '7번 연달아 이기기', get: s => s.streakBest, goal: 7, title: 1, item: 'party' },
    { id: 'pf50', name: '손맛을 알다', desc: '퍼펙트 타이밍 50번', get: s => s.perf, goal: 50, item: 'sprout' },
    { id: 'pf500', name: '칼타이밍', desc: '퍼펙트 타이밍 500번', get: s => s.perf, goal: 500, title: 1, item: 'bolt' },
    { id: 'pr5', name: '리듬을 탔다', desc: '한 랠리에서 퍼펙트 5번 연속', get: s => s.perfRun, goal: 5, item: 'phones' },
    { id: 'pr10', name: '무아지경', desc: '한 랠리에서 퍼펙트 10번 연속', get: s => s.perfRun, goal: 10, title: 1, item: 'tnote' },
    { id: 'ace10', name: '서브 좀 치네', desc: '서브 에이스 10개', get: s => s.ace, goal: 10, item: 'berry' },
    { id: 'ace50', name: '에이스 메이커', desc: '서브 에이스 50개', get: s => s.ace, goal: 50, title: 1, item: 'tfire' },
    { id: 'r15', name: '끈질긴 랠리', desc: '15타가 넘는 랠리 해 보기', get: s => s.rally, goal: 15, item: 'beanie' },
    { id: 'r30', name: '철인', desc: '30타가 넘는 랠리 해 보기', get: s => s.rally, goal: 30, title: 1, item: 'tsnow' },
    { id: 'wn100', name: '위너 수집가', desc: '위너 100개', get: s => s.win, goal: 100, item: 'sun' },
    { id: 'drop10', name: '깃털 손목', desc: '드롭샷으로 10점 따기', get: s => s.drop, goal: 10, item: 'flower' },
    { id: 'lob10', name: '하늘 높이', desc: '로브로 10점 따기', get: s => s.lob, goal: 10, item: 'halo' },
    { id: 'sm20', name: '내리꽂기', desc: '스매시로 20점 따기', get: s => s.sm, goal: 20, item: 'patch' },
    { id: 'hard1', name: '어려움 돌파', desc: '어려움 난이도의 컴퓨터를 단식에서 이기기', get: s => s.wHard, goal: 1, item: 'cape' },
    { id: 'mas1', name: '달인 사냥꾼', desc: '달인 난이도의 컴퓨터를 단식에서 이기기', get: s => s.wMaster, goal: 1, title: 1, item: 'night' },
    { id: 'cup1', name: '첫 우승컵', desc: '토너먼트에서 우승하기', get: s => s.cups, goal: 1, item: 'medal' },
    { id: 'cup5', name: '트로피 수집가', desc: '토너먼트에서 5번 우승하기', get: s => s.cups, goal: 5, title: 1 },
    { id: 'cupM', name: '그랜드 슬램', desc: '달인 난이도 토너먼트에서 우승하기', get: s => s.cupM, goal: 1, title: 1, item: 'crown' },
    { id: 'love', name: '완봉승', desc: '표준 길이가 넘는 경기를 한 게임도 내주지 않고 이기기', get: s => s.love, goal: 1, title: 1 },
    { id: 'back', name: '역전의 명수', desc: '두 게임 넘게 뒤지다가(또는 세트를 내주고) 뒤집어 이기기', get: s => s.back, goal: 1, title: 1 },
    { id: 'noerr', name: '무결점', desc: '표준 길이가 넘는 단식을 실수 2개 이하로 이기기', get: s => s.noerr, goal: 1, title: 1 },
    { id: 'zoo', name: '도장 깨기', desc: '여덟 동물을 모두 이기기 (AI 대전·토너먼트 단식)', get: s => count(s.beat), goal: 8, title: 1, item: 'mask' },
    { id: 'all', name: '모두의 친구', desc: '여덟 동물로 한 번씩 이기기', get: s => count(s.used), goal: 8, item: 'rainbow' },
    { id: 'dbl5', name: '찰떡 호흡', desc: '복식에서 5번 이기기', get: s => s.wDbl, goal: 5, title: 1 },
    { id: 'on1', name: '반가워요', desc: '온라인 경기를 끝까지 한 번 하기', get: s => s.mOn, goal: 1, title: 1, item: 'theart' },
    { id: 'on10', name: '온라인 강자', desc: '온라인에서 10번 이기기', get: s => s.wOn, goal: 10, title: 1, item: 'tzap' },
    { id: 'sto3', name: '합숙 졸업생', desc: '스토리 3장까지 깨기', get: (s, x) => x.ch, goal: 3, title: 1, item: 'tpetal' },
    { id: 'sto8', name: '몽글 챔피언', desc: '스토리의 결승에서 이기기', get: (s, x) => (x.end ? 1 : 0), goal: 1, title: 1, item: 'champ' },
    { id: 'stoX', name: '전설을 넘은 자', desc: '스토리의 숨은 경기에서 이기기', get: (s, x) => (x.extra ? 1 : 0), goal: 1, title: 1, item: 'gold' },
  ];
  const ach = id => ACH.find(a => a.id === id) || null;
  // 연습장(MG.Drill)이 있으면 그쪽 업적을 덧붙인다
  function addAch(list) { for (const a of list) if (!ach(a.id)) ACH.push(a); }

  // ───────── 저장 ─────────
  const NUM = ['m', 'w', 'time', 'pt', 'ace', 'win', 'perf', 'perfRun', 'rally', 'sm', 'drop', 'lob', 'clean', 'sp',
    'streak', 'streakBest', 'mOn', 'wOn', 'wDbl', 'wStory', 'wHard', 'wMaster', 'cups', 'cupM', 'love', 'back', 'noerr'];
  const rec = { v: 1, st: {}, ach: {}, title: '', wear: { hat: '', face: '', body: '', rk: '', tr: '' }, drill: {}, fresh: [] };
  function blank() {
    const s = { beat: {}, used: {} };
    for (const k of NUM) s[k] = 0;
    return s;
  }
  function load() {
    rec.st = blank();
    let d = null;
    try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* 저장소 없음 */ }
    if (!d || typeof d !== 'object') return;
    const n = v => (Number.isFinite(+v) && +v > 0 ? Math.min(+v, 1e9) : 0);
    const st = d.st || {};
    for (const k of NUM) rec.st[k] = k === 'time' ? n(st[k]) : Math.floor(n(st[k]));
    for (const g of ['beat', 'used']) for (const c of MG.CHARS) if (st[g] && st[g][c.id]) rec.st[g][c.id] = 1;
    if (d.ach) for (const a of ACH) if (d.ach[a.id]) rec.ach[a.id] = 1;
    if (d.drill) for (const k in d.drill) if (/^[a-z]{2,10}$/.test(k)) rec.drill[k] = Math.floor(n(d.drill[k]));
    rec.title = okTitle(d.title) && rec.ach[d.title] ? d.title : '';
    const w = d.wear || {};
    for (const [slot] of SLOTS) { const it = item(w[slot]); rec.wear[slot] = it && it.slot === slot ? it.id : ''; }
    if (Array.isArray(d.fresh)) rec.fresh = d.fresh.filter(id => typeof id === 'string').slice(0, 60);
  }
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({ v: 1, st: rec.st, ach: rec.ach, title: rec.title, wear: rec.wear, drill: rec.drill, fresh: rec.fresh }));
    } catch (e) { /* noop */ }
  }

  // ───────── 가진 것 ─────────
  const owned = id => { const it = item(id); return !!it && (it.free || ACH.some(a => a.item === id && rec.ach[a.id])); };
  // 업적으로 얻는 것의 이름. 공 효과는 이름만으로는 무엇인지 알기 어려워서 앞에 밝혀 준다
  const gainName = it => (it.slot === 'tr' ? '공 효과 ' + it.name : it.name);
  const howTo = id => { const a = ACH.find(x => x.item === id); return a ? `업적 '${a.name}' · ${a.desc}` : ''; };
  function okTitle(id) { const a = ach(id); return a && a.title ? id : ''; }
  const titleName = id => { const a = ach(okTitle(id)); return a ? a.name : ''; };
  // 입은 것을 'hat.face.body.rk.tr' 한 줄로(온라인에서 주고받는다). 가진 것만 입을 수 있다
  function wearStr() { return SLOTS.map(([slot]) => (owned(rec.wear[slot]) ? rec.wear[slot] : '')).join('.'); }
  function parseWear(str) {
    if (typeof str !== 'string' || str.length > 60) return null;
    const a = str.split('.'), w = {};
    let any = false;
    SLOTS.forEach(([slot], i) => { const it = item(a[i]); w[slot] = it && it.slot === slot ? it.id : ''; if (w[slot]) any = true; });
    return any ? w : null;
  }
  const okWear = str => { const w = parseWear(str); return w ? SLOTS.map(([slot]) => w[slot]).join('.') : ''; };
  // 캐릭터에 옷을 입힌 사본. w 를 주지 않으면 내가 입은 것
  function dress(ch, w) {
    if (w === undefined) w = parseWear(wearStr());
    if (!w) { if (!ch.wear) return ch; const c = Object.assign({}, ch); delete c.wear; return c; }
    return Object.assign({}, ch, { wear: w });
  }

  // ───────── 업적 확인 ─────────
  function extra() {
    const x = MG.Story && MG.Story.summary ? MG.Story.summary() : { ch: 0, end: false, extra: false };
    x.d = rec.drill;
    return x;
  }
  function check() {
    const x = extra(), got = [];
    for (const a of ACH) {
      if (rec.ach[a.id]) continue;
      if ((+a.get(rec.st, x) || 0) >= a.goal) { rec.ach[a.id] = 1; got.push(a); if (!rec.fresh.includes(a.id)) rec.fresh.push(a.id); }
    }
    if (got.length) { save(); syncDot(); }
    return got;
  }

  // ───────── 경기에서 세는 것 ─────────
  let cur = null;
  function begin() { cur = { perf: 0, run: 0, sm: 0, drop: 0, lob: 0, clean: 0, sp: 0, def: 0, forced: false }; }
  function abort() { cur = null; }
  function onEvent(e, m) {
    if (!cur) return;
    switch (e.type) {
      case 'hit':
        if (e.p === 0 && !e.serve && e.tq === 1) { cur.perf++; if (e.run > cur.run) cur.run = e.run; }
        break;
      case 'special': if (e.p === 0) cur.sp++; break;
      case 'point': {
        if (e.winner === 0 && e.hitter === 0 && (e.reason === 'winner' || e.reason === 'ace')) {
          if (e.clean) cur.clean++;
          const shot = MG.shotBase(e.shot);
          if (e.smash) cur.sm++; else if (shot === 'drop') cur.drop++; else if (shot === 'lob') cur.lob++;
        }
        // 지금 세트에서 몇 게임이나 뒤졌는가
        const s = m.score.sets[m.score.sets.length - 1];
        if (s && m.score.winner < 0) cur.def = Math.max(cur.def, s.g[1] - s.g[0]);
        break;
      }
      case 'matchOver': if (e.forced) cur.forced = true; break;
    }
  }
  /* 경기가 끝났다. cfg: app 의 경기 설정(mode, aiLevel, format). 새로 딴 업적 목록을 돌려준다.
     조건이 채워져 일찍 끝난 스토리 도전(forced)은 경기 수와 승패에는 넣지 않고, 그 안에서 한 일만 센다. */
  function finish(m, w, cfg) {
    if (!cur) return [];
    const c = cur, s = rec.st, won = w === 0, mode = cfg.mode;
    cur = null;
    const my = m.stats[0], me = m.players[0];
    s.time += m.time; s.perf += c.perf; s.perfRun = Math.max(s.perfRun, c.run);
    if (mode === 'drill') { save(); return check(); } // 연습장: 한 시간과 퍼펙트만 센다
    s.pt += my.points; s.ace += my.aces; s.win += my.winners;
    s.rally = Math.max(s.rally, m.maxRally | 0);
    s.sm += c.sm; s.drop += c.drop; s.lob += c.lob; s.clean += c.clean; s.sp += c.sp;
    if (!c.forced) {
      s.m++;
      if (mode === 'online') s.mOn++;
      if (won) {
        s.w++; s.streak++; s.streakBest = Math.max(s.streakBest, s.streak);
        if (mode === 'online') s.wOn++;
        if (mode === 'story') s.wStory++;
        if (m.doubles) s.wDbl++;
        const sp = me.char.sp || me.char.id;
        if (MG.CHARS.some(x => x.id === sp)) s.used[sp] = 1;
        const sets = m.score.sets, lost = sets.reduce((n, x) => n + x.g[1], 0);
        if (lost === 0 && cfg.format !== 'short') s.love++;
        if (c.def >= 2 || (sets.length > 1 && sets[0].g[0] < sets[0].g[1])) s.back++;
        if (!m.doubles) {
          if (cfg.format !== 'short' && my.errors + my.dfs <= 2) s.noerr++;
          if (mode === 'ai' || mode === 'tour') {
            const lv = +(cfg.aiLevel && cfg.aiLevel[1]) || 0, o = m.players[1].char;
            if (lv >= MG.DIFFS.hard.level - 1e-6) s.wHard++;
            if (lv >= MG.DIFFS.master.level - 1e-6) s.wMaster++;
            const osp = o.sp || o.id;
            if (MG.CHARS.some(x => x.id === osp)) s.beat[osp] = 1;
          }
        }
      } else s.streak = 0;
    }
    save();
    return check();
  }
  function cup(diff) {
    rec.st.cups++;
    if (diff === 'master') rec.st.cupM++;
    save();
    return check();
  }
  // 연습장 기록. 최고 기록이면 true
  function drillScore(kind, score) {
    score = Math.max(0, Math.floor(+score || 0));
    const best = score > (rec.drill[kind] || 0);
    if (best) { rec.drill[kind] = score; save(); }
    return best;
  }

  // ───────── 업적 알림 ─────────
  const queue = [];
  let showing = false;
  function toast(list) {
    for (const a of list || []) queue.push(a);
    if (!showing) nextToast();
  }
  function nextToast() {
    const box = $('#ach-toast');
    const a = queue.shift();
    if (!a) { showing = false; box.hidden = true; return; }
    showing = true;
    const it = item(a.item);
    const gain = [a.title ? `칭호 '${a.name}'` : '', it ? gainName(it) : ''].filter(Boolean).join(' · ');
    box.textContent = '';
    box.append(el('small', { text: '업적 달성' }), el('b', { text: a.name }), el('span', { text: gain ? gain + ' 획득' : a.desc }));
    box.hidden = false;
    box.classList.remove('pop'); void box.offsetWidth; box.classList.add('pop');
    A.award();
    setTimeout(nextToast, 2900);
  }

  // ───────── 화면 ─────────
  let tab = 'rec';
  function syncDot() {
    const b = $ && $('#go-meta');
    if (b) b.classList.toggle('has-new', rec.fresh.length > 0);
  }
  const myLook = () => dress(X.myLook());
  function fmtTime(sec) {
    const m = Math.floor(sec / 60);
    return m >= 60 ? `${Math.floor(m / 60)}시간 ${m % 60}분` : `${m}분`;
  }

  function open(t) {
    if (t) tab = t;
    check();
    render();
    X.showScreen('s-meta');
  }
  function render() {
    const body = $('#meta-body');
    const keep = tab === 'wear' ? wearScroll : 0; // 아이템을 고를 때마다 다시 그리므로 보던 자리를 지킨다
    body.textContent = '';
    const done = ACH.filter(a => rec.ach[a.id]).length;
    for (const b of X.$$('#meta-tabs button')) {
      b.setAttribute('aria-pressed', String(b.dataset.tab === tab));
      if (b.dataset.tab === 'ach') { b.textContent = `업적 ${done}/${ACH.length}`; b.classList.toggle('has-new', rec.fresh.length > 0); }
    }
    const paints = [];
    if (tab === 'rec') renderRec(body, paints);
    else if (tab === 'ach') renderAch(body);
    else renderWear(body, paints);
    body.scrollTop = keep; wearScroll = keep;
    requestAnimationFrame(() => paints.forEach(f => f()));
  }

  function renderRec(body, paints) {
    const s = rec.st;
    const cv = el('canvas', { width: 96, height: 96 });
    paints.push(() => MG.drawPortrait(cv, myLook(), MG.OUTFITS[0], 'joy'));
    const titles = ACH.filter(a => a.title && rec.ach[a.id]);
    const tbox = el('div', { class: 'chips' });
    const mk = (id, name) => {
      const b = el('button', { type: 'button', class: 'tchip', 'aria-pressed': String(rec.title === id), text: name });
      b.addEventListener('click', () => { rec.title = id; save(); A.select(); render(); });
      tbox.append(b);
    };
    mk('', '칭호 없음');
    titles.forEach(a => mk(a.id, a.name));
    body.append(el('div', { class: 'me-card' }, [cv, el('div', null, [
      el('b', { text: X.myName() }),
      el('span', { class: 'ttl', text: titleName(rec.title) || '칭호 없음' }),
      el('small', { text: titles.length ? '칭호는 온라인 대기실과 결과 화면에 보여요' : '업적을 달성하면 칭호를 얻어요' }),
    ])]));
    body.append(el('div', { class: 'field' }, [el('span', { class: 'label', text: '칭호 고르기' }), tbox]));
    const rate = s.m ? Math.round(100 * s.w / s.m) + '%' : '-';
    const cells = [
      ['경기', s.m], ['승리', s.w], ['승률', rate], ['최고 연승', s.streakBest],
      ['퍼펙트', s.perf], ['퍼펙트 연속', s.perfRun], ['에이스', s.ace], ['위너', s.win],
      ['가장 긴 랠리', s.rally ? s.rally + '타' : '-'], ['토너먼트 우승', s.cups], ['온라인 승리', s.wOn], ['플레이 시간', fmtTime(s.time)],
    ];
    if (MG.Drill) for (const d of MG.Drill.LIST) cells.push([d.name, rec.drill[d.id] ? rec.drill[d.id].toLocaleString('en-US') + d.unit : '-']);
    body.append(el('div', { class: 'rec-grid' }, cells.map(([k, v]) => el('div', null, [el('b', { text: String(v) }), el('span', { text: k })]))));
    // 이긴 상대
    const row = el('div', { class: 'beat-row' });
    for (const c of MG.CHARS) {
      const f = el('canvas', { width: 44, height: 44, class: s.beat[c.id] ? '' : 'no', title: c.name });
      paints.push(() => MG.drawPortrait(f, c, MG.OUTFITS[1], s.beat[c.id] ? 'sad' : null));
      row.append(f);
    }
    body.append(el('div', { class: 'field' }, [el('span', { class: 'label', text: `이겨 본 상대 ${count(s.beat)}/8 · AI 대전과 토너먼트 단식` }), row]));
  }

  function renderAch(body) {
    const x = extra(), s = rec.st;
    const list = el('div', { class: 'ach-list' });
    // 새로 딴 것, 아직 못 딴 것(가까운 순), 이미 딴 것 차례로
    const prog = a => Math.min(1, (+a.get(s, x) || 0) / a.goal);
    const order = ACH.slice().sort((a, b) => {
      const fa = rec.fresh.includes(a.id) ? 0 : rec.ach[a.id] ? 2 : 1, fb = rec.fresh.includes(b.id) ? 0 : rec.ach[b.id] ? 2 : 1;
      return fa - fb || (fa === 1 ? prog(b) - prog(a) : 0);
    });
    for (const a of order) {
      const done = !!rec.ach[a.id], v = Math.min(a.goal, Math.floor(+a.get(s, x) || 0));
      const it = item(a.item);
      const gain = [a.title ? '칭호' : '', it ? gainName(it) : ''].filter(Boolean).join(' · ');
      const bar = el('i', { class: 'pbar' }, [el('i', { style: `width:${Math.round(100 * (done ? 1 : v / a.goal))}%` })]);
      list.append(el('div', { class: 'ach' + (done ? ' done' : '') + (rec.fresh.includes(a.id) ? ' new' : '') }, [
        el('div', null, [el('b', { text: a.name }), el('span', { text: a.desc })]),
        el('div', { class: 'ach-r' }, [el('small', { text: done ? '달성!' : `${v} / ${a.goal}` }), bar, gain ? el('em', { text: gain }) : null]),
      ]));
    }
    body.append(list);
    // 봤으니 새 표시는 여기까지
    if (rec.fresh.length) { rec.fresh = []; save(); syncDot(); }
  }

  let tip = '';
  // 공 효과 미리보기: 꾸미기 탭이 보이는 동안 공이 되풀이해서 날아간다. peek 는 잠긴 효과를 눌러서 구경하는 중일 때
  let pv = null, peek = '';
  function pvLoop(ts) {
    if (!pv || !pv.cv.isConnected || $('#s-meta').hidden) { pv = null; return; }
    MG.Trail.preview(pv.cv, pv.id, ts / 1000);
    requestAnimationFrame(pvLoop);
  }
  function renderWear(body, paints) {
    const look = X.myLook();
    const front = el('canvas', { width: 120, height: 120 }), backv = el('canvas', { width: 120, height: 120 });
    paints.push(() => { const c = myLook(); MG.drawPortrait(front, c, MG.OUTFITS[0], 'joy'); MG.drawPortrait(backv, c, MG.OUTFITS[0], null, 'back'); });
    body.append(el('div', { class: 'wear-view' }, [
      el('figure', null, [front, el('figcaption', { text: '앞모습' })]),
      el('figure', null, [backv, el('figcaption', { text: '경기에서 보이는 뒷모습' })]),
    ]));
    const note = el('p', { class: 'lead wear-tip', text: tip || '입은 모습은 모든 모드에서 내 캐릭터에 그대로 보이고, 온라인에서는 친구에게도 보여요. 새 아이템은 업적으로 얻어요.' });
    body.append(note);
    for (const [slot, name] of SLOTS) {
      const grid = el('div', { class: 'wear-grid' });
      const add = (id, label, has) => {
        const on = rec.wear[slot] === id;
        const b = el('button', { type: 'button', class: 'wear' + (has ? '' : ' lock'), 'aria-pressed': String(on) });
        const cv = el('canvas', { width: 60, height: 60 });
        const w = {};
        for (const [k] of SLOTS) w[k] = '';
        w[slot] = id;
        if (slot === 'tr') paints.push(() => MG.Trail.icon(cv, id));
        else paints.push(() => MG.drawPortrait(cv, dress(look, id ? w : null), MG.OUTFITS[0], null, slot === 'body' && id !== 'medal' && id !== 'scarf' ? 'back' : 'front'));
        b.append(cv, el('span', { text: label }));
        if (!has) b.append(el('i', { class: 'lk', text: '잠김' }));
        b.addEventListener('click', () => {
          // 잠긴 공 효과는 눌러서 미리 볼 수 있다
          if (!has) { tip = `${label} · ${howTo(id)}`; if (slot === 'tr') peek = id; A.select(); render(); return; }
          rec.wear[slot] = id; tip = ''; if (slot === 'tr') peek = ''; save(); A.select(); render();
        });
        grid.append(b);
      };
      add('', '없음', true);
      const mine = ITEMS.filter(i => i.slot === slot);
      mine.forEach(i => add(i.id, i.name, owned(i.id)));
      const n = mine.filter(i => owned(i.id)).length;
      const kids = [el('span', { class: 'label', text: `${name} ${n}/${mine.length}` })];
      if (slot === 'tr') {
        const show = peek || rec.wear.tr, it = item(show);
        const cv = el('canvas', { class: 'trail-view', width: 320, height: 76 });
        const was = pv;
        pv = { cv, id: show };
        if (!was) requestAnimationFrame(pvLoop);
        kids.push(cv, el('small', { class: 'trail-cap', text: peek && it ? `${it.name} 미리보기 · ${howTo(peek)}` : '내가 친 공이 날아갈 때 나와요. 온라인에서는 친구 화면에도 보여요.' }));
      }
      kids.push(grid);
      body.append(el('div', { class: 'field' }, kids));
    }
  }
  let wearScroll = 0;

  MG.Meta = {
    init(api) {
      X = api; $ = api.$; el = api.el; A = api.A;
      load();
      check();
      $('#meta-back').addEventListener('click', () => { A.click(); tip = ''; peek = ''; X.showScreen('s-title'); });
      for (const b of api.$$('#meta-tabs button')) b.addEventListener('click', () => { A.select(); tab = b.dataset.tab; tip = ''; peek = ''; wearScroll = 0; render(); });
      $('#meta-body').addEventListener('scroll', e => { if (tab === 'wear') wearScroll = e.currentTarget.scrollTop; }, { passive: true });
      syncDot();
    },
    open, begin, abort, onEvent, finish, cup, check, toast, addAch,
    drillScore, drillBest: k => rec.drill[k] || 0,
    dress, wearStr, parseWear, okWear, okTitle, titleName,
    myTitle: () => (rec.ach[rec.title] ? rec.title : ''),
    ITEMS, ACH, _rec: rec, _save: save,
  };
})();

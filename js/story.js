/* 스토리 모드: 저장 슬롯, 캐릭터 만들기, 진행 화면, 대화 장면, 스테이지 경기와 보상, 능력치·장비·필살기.
   자료는 story-data.js(MG.STORY), 대사는 story-text.js(MG.STORY_TEXT). 경기 진행은 app.js 가 맡고, 여기서는 app.js 가 넘겨 준 도구(X)만 쓴다. */
(function () {
  'use strict';
  const MG = window.MG, S = MG.STORY, TXT = MG.STORY_TEXT;
  let X = null, $ = null, $$ = null, el = null, A = null;

  const STAT = [['spd', '스피드', '발이 빨라져요'], ['pow', '파워', '공이 빨라져요'], ['ctl', '컨트롤', '공이 덜 흩어져요']];
  const SLOT = [['racket', '라켓'], ['shoes', '신발'], ['band', '액세서리']];
  // 대화 장면에서 입는 옷 색(주인공은 우리 팀 색)
  const OUT = { co: '#8E7BD6', bo: '#6DDB8B', le: '#4DA6FF', mo: '#FF8A3D', dal: '#FFE9A8' };

  // ───────── 저장 ─────────
  const store = { cur: -1, slots: [null, null, null] };
  function okSave(s) {
    if (!s || typeof s !== 'object' || !s.st) return null;
    const n = (v, a, b, d) => (Number.isFinite(+v) ? Math.max(a, Math.min(b, Math.round(+v))) : d);
    const o = {
      v: 1,
      name: cleanName(s.name) || '몽글',
      sp: MG.CHARS.some(c => c.id === s.sp) ? s.sp : 'dog',
      col: n(s.col, 0, MG.FURS.length - 1, 0),
      lv: n(s.lv, 1, S.LV_MAX, 1), xp: n(s.xp, 0, 1e7, 0), coin: n(s.coin, 0, 1e7, 0),
      st: { spd: n(s.st.spd, 1, S.ST_MAX, S.ST_BASE), pow: n(s.st.pow, 1, S.ST_MAX, S.ST_BASE), ctl: n(s.st.ctl, 1, S.ST_MAX, S.ST_BASE) },
      free: 0, eq: {}, own: [], skills: [], skill: null, clear: {}, seen: {}, ch: n(s.ch, 1, S.CHAPTERS.length, 1),
    };
    // 능력치 포인트의 합은 레벨로 정해진다(저장값이 어긋나 있으면 남는 포인트로 맞춘다)
    const total = S.ST_BASE * 3 + S.ST_FREE + S.PER_LV * (o.lv - 1);
    let used = o.st.spd + o.st.pow + o.st.ctl;
    for (const k of ['spd', 'pow', 'ctl']) while (used > total && o.st[k] > 1) { o.st[k]--; used--; }
    o.free = Math.max(0, total - used);
    for (const id of Array.isArray(s.own) ? s.own : []) if (S.item(id) && !o.own.includes(id)) o.own.push(id);
    for (const id of ['r0', 's0', 'b0']) if (!o.own.includes(id)) o.own.push(id);
    for (const [slot] of SLOT) {
      const it = S.item(s.eq && s.eq[slot]);
      o.eq[slot] = it && it.slot === slot && o.own.includes(it.id) ? it.id : { racket: 'r0', shoes: 's0', band: 'b0' }[slot];
    }
    for (const k of Array.isArray(s.skills) ? s.skills : []) if (MG.SPECIALS[k] && !o.skills.includes(k)) o.skills.push(k);
    o.skill = o.skills.includes(s.skill) ? s.skill : (o.skills[0] || null);
    if (s.clear) for (const st of S.STAGES) if (s.clear[st.id] > 0) o.clear[st.id] = n(s.clear[st.id], 1, 9999, 1);
    if (s.seen) for (const k in s.seen) if (s.seen[k]) o.seen[k] = 1;
    // 시즌 2(별빛 투어): 시작했을 때만 생긴다
    const t2 = MG.TOUR.clean(s.t2);
    if (t2) o.t2 = t2;
    o.season = s.season === 2 && t2 ? 2 : 1;
    return o;
  }
  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(S.KEY));
      if (d && Array.isArray(d.slots)) {
        for (let i = 0; i < 3; i++) store.slots[i] = okSave(d.slots[i]);
        store.cur = Number.isInteger(d.cur) && store.slots[d.cur] ? d.cur : store.slots.findIndex(x => x);
      }
    } catch (e) { /* 저장소 없음 */ }
  }
  function save() { try { localStorage.setItem(S.KEY, JSON.stringify(store)); } catch (e) { /* noop */ } }
  const sv = () => (store.cur >= 0 ? store.slots[store.cur] : null);
  function cleanName(s) {
    return Array.from(String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f{}]/g, '').trim()).slice(0, 6).join('');
  }

  // ───────── 진행 상황 ─────────
  const cleared = (s, st) => !!s.clear[st.id];
  const unlocked = (s, st) => st.idx === 0 || cleared(s, S.STAGES[st.idx - 1]);
  const nextStage = s => S.STAGES.find(st => !cleared(s, st)) || null;
  const reached = s => { const n = nextStage(s); return n ? n.ch : S.CHAPTERS.length + 1; }; // 지금 도달한 장(다 깨면 9)
  const clearCount = s => S.STAGES.filter(st => cleared(s, st)).length;

  // ───────── 이름과 조사 ─────────
  const JOSA = { '은': ['은', '는'], '이': ['이', '가'], '을': ['을', '를'], '아': ['아', '야'], '와': ['과', '와'], '라고': ['이라고', '라고'] };
  function hasFinal(name) {
    const ch = name.charAt(name.length - 1), c = ch.charCodeAt(0);
    if (c >= 0xAC00 && c <= 0xD7A3) return (c - 0xAC00) % 28 !== 0;
    if (/[0-9]/.test(ch)) return /[013678]/.test(ch);
    return /[lmnrLMNR]/.test(ch);
  }
  function fill(text) {
    const name = sv() ? sv().name : '나';
    return text.replace(/\{나(은|이|을|아|와|라고)?\}/g, (m, j) => (j ? name + JOSA[j][hasFinal(name) ? 0 : 1] : name));
  }

  const myChar = () => { const s = sv(); return s ? S.playerChar(s) : null; };
  // 대화 장면에 나오는 인물
  function castChar(id) {
    if (id === 'me') return myChar();
    const boss = MG.CHARS.find(c => c.id === id);
    if (boss) return boss;
    const n = S.NPC[id];
    return n ? { id: 's:' + id, sp: n.sp, name: n.name, fur: n.fur, fur2: n.fur2, dark: n.dark, wear: n.wear || null } : null;
  }

  // ───────── 저장 슬롯 ─────────
  function openSlots() {
    const box = $('#st-slots');
    box.textContent = '';
    const paints = [];
    store.slots.forEach((s, i) => {
      if (!s) {
        const b = el('button', { type: 'button', class: 'st-slot empty', text: '새로 시작' });
        b.addEventListener('click', () => { A.click(); openNew(i); });
        box.append(b);
        return;
      }
      const cv = el('canvas', { width: 64, height: 64 });
      const n = nextStage(s);
      const where = n ? `${n.ch}장 · ${S.CHAPTERS[n.ch - 1].title}` : '챔피언';
      const b = el('button', { type: 'button', class: 'st-slot' }, [
        cv, el('span', null, [el('b', { text: s.name }), el('small', { text: `Lv.${s.lv} · ${where}` })]),
        el('small', { text: `${clearCount(s)} / ${S.STAGES.length}` }),
      ]);
      b.addEventListener('click', () => { A.click(); store.cur = i; save(); enter(); });
      const del = el('button', { type: 'button', class: 'st-del', text: '지우기' });
      let armed = 0;
      del.addEventListener('click', () => {
        A.select();
        if (!armed) { del.textContent = '정말 지울까요?'; armed = setTimeout(() => { armed = 0; del.textContent = '지우기'; }, 3000); return; }
        clearTimeout(armed);
        store.slots[i] = null;
        if (store.cur === i) store.cur = store.slots.findIndex(x => x);
        save(); openSlots();
      });
      box.append(el('div', { class: 'st-slot-row' }, [b, del]));
      paints.push(() => MG.drawPortrait(cv, S.playerChar(s), MG.OUTFITS[0]));
    });
    X.showScreen('s-st-slots');
    requestAnimationFrame(() => paints.forEach(f => f()));
  }

  // ───────── 능력치 줄(만들기 화면과 능력치 창이 함께 쓴다) ─────────
  // get(): { st, free, plus:{spd,pow,ctl} }, change(k, d): 포인트를 d 만큼 옮긴다
  function statRows(get, change, min) {
    const box = el('div', { class: 'st-stats' });
    const freeB = el('b');
    const rows = STAT.map(([k, name, desc], i) => {
      const base = el('i'), plus = el('i', { class: 'plus' });
      const num = el('span', { class: 'num' });
      const dn = el('button', { type: 'button', class: 'pm', 'aria-label': name + ' 내리기', text: '−' });
      const up = el('button', { type: 'button', class: 'pm', 'aria-label': name + ' 올리기', text: '+' });
      dn.addEventListener('click', () => { A.select(); change(k, -1); paint(); });
      up.addEventListener('click', () => { A.select(); change(k, 1); paint(); });
      box.append(el('div', { class: 'st-stat s' + (i + 1), title: desc }, [el('span', { text: name }), el('span', { class: 'meter' }, [base, plus]), num, dn, up]));
      return { k, base, plus, num, dn, up };
    });
    box.append(el('div', { class: 'st-free' }, [el('span', { class: 'lead', text: '남은 포인트' }), freeB]));
    function paint() {
      const d = get();
      const top = S.ST_MAX + 5; // 장비로 넘치는 만큼까지 그린다
      for (const r of rows) {
        const v = d.st[r.k], p = (d.plus && d.plus[r.k]) || 0;
        r.base.style.width = (100 * v / top) + '%';
        r.plus.style.left = (100 * v / top) + '%'; r.plus.style.width = (100 * p / top) + '%';
        r.num.textContent = v;
        if (p) r.num.append(el('small', { text: '+' + p }));
        r.dn.disabled = v <= min;
        r.up.disabled = d.free <= 0 || v >= S.ST_MAX;
      }
      freeB.textContent = d.free;
      freeB.classList.toggle('zero', d.free <= 0);
    }
    paint();
    box._paint = paint;
    return box;
  }

  // ───────── 캐릭터 만들기 ─────────
  let draft = null;
  function openNew(slot) {
    draft = { slot, sp: 'dog', col: 1, st: { spd: S.ST_BASE, pow: S.ST_BASE, ctl: S.ST_BASE }, free: S.ST_FREE };
    const body = $('#st-new-body');
    body.textContent = '';
    const pv = el('canvas', { width: 150, height: 150 });
    const name = el('input', { id: 'st-name', class: 'text-input', type: 'text', maxlength: 6, autocomplete: 'off', spellcheck: 'false', placeholder: '이름 (6자까지)', 'aria-label': '이름' });
    const look = () => MG.makeChar(draft.sp, draft.col);
    const cards = el('div', { class: 'cards' }), cbtn = [];
    MG.CHARS.forEach(c => {
      const cv = el('canvas', { width: 76, height: 76 });
      const b = el('button', { type: 'button', class: 'card', 'aria-pressed': String(c.id === draft.sp) }, [cv, el('span', { text: c.species })]);
      b._cv = cv; b._sp = c.id;
      b.addEventListener('click', () => { A.select(); draft.sp = c.id; paint(); });
      cbtn.push(b); cards.append(b);
    });
    const sw = el('div', { class: 'swatches', role: 'group', 'aria-label': '털색' }), sbtn = [];
    MG.FURS.forEach((f, i) => {
      const b = el('button', { type: 'button', class: 'swatch', style: `background:${f.fur}`, title: f.name, 'aria-label': f.name, 'aria-pressed': String(i === draft.col) });
      b.addEventListener('click', () => { A.select(); draft.col = i; paint(); });
      sbtn.push(b); sw.append(b);
    });
    const stats = statRows(() => draft, (k, d) => {
      if (d > 0 && draft.free > 0) { draft.st[k]++; draft.free--; }
      else if (d < 0 && draft.st[k] > S.ST_BASE) { draft.st[k]--; draft.free++; }
    }, S.ST_BASE);
    function paint() {
      cbtn.forEach(b => { b.setAttribute('aria-pressed', String(b._sp === draft.sp)); MG.drawPortrait(b._cv, MG.makeChar(b._sp, draft.col), MG.OUTFITS[0]); });
      sbtn.forEach((b, i) => b.setAttribute('aria-pressed', String(i === draft.col)));
      MG.drawPortrait(pv, look(), MG.OUTFITS[0], 'joy');
    }
    body.append(el('div', { class: 'st-new' }, [
      el('div', { class: 'st-preview' }, [pv, name]),
      el('div', { class: 'st-new-fields' }, [
        el('div', { class: 'field' }, [el('span', { class: 'label', text: '동물' }), cards]),
        el('div', { class: 'field' }, [el('span', { class: 'label', text: '털색' }), sw]),
        el('div', { class: 'field' }, [el('span', { class: 'label', text: '처음 능력치 · 남은 포인트는 나중에 써도 돼요' }), stats]),
      ]),
    ]));
    X.showScreen('s-st-new');
    body.scrollTop = 0;
    requestAnimationFrame(paint);
  }
  function createGo() {
    A.click();
    const name = cleanName($('#st-name').value);
    if (!name) { X.showMsg('이름을 지어 주세요', '이야기 속에서 불릴 이름이에요. 여섯 글자까지 쓸 수 있어요.', () => $('#st-name').focus()); return; }
    store.slots[draft.slot] = okSave({ name, sp: draft.sp, col: draft.col, lv: 1, st: draft.st });
    store.cur = draft.slot;
    save();
    enter();
  }

  // 슬롯을 골랐을 때: 아직 못 본 이야기부터 보여 주고 진행 화면으로
  function enter() {
    const s = sv();
    if (!s.seen.prologue) { scene('prologue', 'park', () => openHub()); return; }
    if (s.season === 2 && s.t2) MG.Tour.open(); else openHub();
  }

  // ───────── 대화 장면 ─────────
  const talk = { lines: null, i: 0, done: null, typing: 0, full: '', shown: 0, L: null, R: null, on: false, choosing: null, onPick: null };
  /* key: 본 장면으로 적어 둘 이름. lines 를 주지 않으면 TXT[key] 를 쓴다.
     한 줄은 [누가, 대사, 표정]. 선택지는 ['?', [[문구, 효과, [이어지는 줄들]], ...]] 로 적는다.
     onPick(효과): 고른 선택지의 효과를 적용하고, 알려 줄 말이 있으면 돌려준다(다시 보기에서는 주지 않는다). */
  function scene(key, bg, done, lines, onPick) {
    const s = sv();
    lines = lines || TXT[key];
    if (s && key) { s.seen[key] = 1; save(); }
    if (!lines || !lines.length) { done(); return; }
    talk.lines = lines.slice(); talk.i = -1; talk.done = done; talk.L = talk.R = null; talk.on = true;
    talk.choosing = null; talk.onPick = onPick || null;
    $('#talk-choices').hidden = true;
    $('#talk-bg').dataset.bg = bg || 'park';
    $('#talk-l').classList.add('off'); $('#talk-r').classList.add('off');
    X.showScreen('s-st-talk');
    talkNext();
  }
  function talkEnd() {
    if (!talk.on) return;
    talk.on = false;
    clearInterval(talk.typing); talk.typing = 0;
    talk.choosing = null; $('#talk-choices').hidden = true;
    const d = talk.done; talk.done = null; talk.lines = null;
    if (d) d();
  }
  // 건너뛰기: 아직 고르지 않은 선택지가 남아 있으면 거기까지만 건너뛴다
  function talkSkip() {
    if (!talk.on) return;
    if (talk.choosing) return;
    const at = talk.lines.findIndex((l, i) => i > talk.i && l[0] === '?');
    if (at < 0) { talkEnd(); return; }
    clearInterval(talk.typing); talk.typing = 0;
    // 선택지 바로 앞의 줄(무엇을 묻는지)은 보여 준 채로 고르게 한다
    if (at - 1 > talk.i) { talk.i = at - 2; talkNext(); clearInterval(talk.typing); talk.typing = 0; }
    if (at > 0) $('#talk-text').textContent = talk.full;
    talkNext();
  }
  function talkAsk(opts) {
    const box = $('#talk-choices');
    box.textContent = '';
    talk.choosing = opts;
    opts.forEach((o, i) => {
      const b = el('button', { type: 'button', class: 'btn talk-choice' }, [el('i', { text: String(i + 1) }), fill(o[0])]);
      b.addEventListener('click', e => { e.stopPropagation(); talkPick(i); });
      box.append(b);
    });
    box.hidden = false;
    $('#talk-box').classList.remove('ready');
  }
  function talkPick(i) {
    const o = talk.choosing && talk.choosing[i];
    if (!o) return;
    A.click();
    talk.choosing = null; $('#talk-choices').hidden = true;
    const note = talk.onPick && o[1] ? talk.onPick(o[1]) : null;
    const more = (o[2] || []).concat(note ? [['', note]] : []);
    talk.lines = talk.lines.slice(0, talk.i + 1).concat(more, talk.lines.slice(talk.i + 1));
    talkNext();
  }
  function talkNext() {
    if (!talk.on || talk.choosing) return;
    const box = $('#talk-box'), text = $('#talk-text');
    if (talk.typing) { // 글자가 나오는 중에 누르면 한꺼번에 보여 준다
      clearInterval(talk.typing); talk.typing = 0;
      text.textContent = talk.full; box.classList.add('ready');
      return;
    }
    if (++talk.i >= talk.lines.length) { talkEnd(); return; }
    if (talk.lines[talk.i][0] === '?') { talkAsk(talk.lines[talk.i][1]); return; }
    const [who, raw, emo] = talk.lines[talk.i];
    const ch = who ? castChar(who) : null;
    const side = who === 'me' ? 'L' : 'R';
    if (ch) {
      talk[side] = { ch, who };
      const cv = $(side === 'L' ? '#talk-l' : '#talk-r');
      cv.classList.remove('off');
      MG.drawPortrait(cv, ch, who === 'me' ? MG.OUTFITS[0] : (OUT[who] || MG.OUTFITS[1]), emo || null);
    }
    $('#talk-l').classList.toggle('dim', side !== 'L' || !ch);
    $('#talk-r').classList.toggle('dim', side !== 'R' || !ch);
    const nm = $('#talk-name');
    nm.textContent = ch ? ch.name : '';
    nm.classList.toggle('me', who === 'me');
    box.classList.toggle('narr', !ch);
    box.classList.toggle('title', !ch && /^(\d장 ·|—|시즌 2 ·|별빛 투어 ·)/.test(raw));
    box.classList.remove('ready');
    talk.full = fill(raw); talk.shown = 0;
    text.textContent = '';
    const chars = Array.from(talk.full);
    talk.typing = setInterval(() => {
      talk.shown = Math.min(chars.length, talk.shown + 2);
      text.textContent = chars.slice(0, talk.shown).join('');
      if (ch && talk.shown % 6 === 0) A.talk(who === 'me');
      if (talk.shown >= chars.length) { clearInterval(talk.typing); talk.typing = 0; box.classList.add('ready'); }
    }, 34);
  }

  // ───────── 진행 화면 ─────────
  function meBar(s) {
    const cv = el('canvas', { width: 76, height: 76 });
    const need = S.xpNeed(s.lv), max = s.lv >= S.LV_MAX;
    const bar = el('i', { style: `width:${max ? 100 : Math.round(100 * s.xp / need)}%` });
    const sk = s.skill ? MG.SPECIALS[s.skill].name : '필살기 없음';
    const box = el('div', { class: 'st-me' }, [
      cv,
      el('div', { class: 'who' }, [
        el('b', { text: s.name }), el('span', { text: `Lv.${s.lv} · ${sk}` }),
        el('div', { class: 'xpbar' }, [bar]),
        el('small', { text: max ? '최고 레벨' : `다음 레벨까지 ${need - s.xp}` }),
      ]),
      el('span', { class: 'coin', text: s.coin }),
    ]);
    box._paint = () => MG.drawPortrait(cv, S.playerChar(s), MG.OUTFITS[0]);
    return box;
  }

  function oppNames(st) { return st.opp.map(o => S.npcChar(o).name).join(' · '); }

  function openHub(ch) {
    const s = sv();
    if (!s) { openSlots(); return; }
    const top = Math.min(reached(s), S.CHAPTERS.length);
    s.ch = Math.max(1, Math.min(top, ch || s.ch || top));
    const C = S.CHAPTERS[s.ch - 1];
    // 처음 들어온 장이면 그 장의 여는 이야기부터
    if (!s.seen['c' + C.n]) { scene('c' + C.n, C.bg, () => openHub(C.n)); return; }
    save();
    X.endMatchUi();
    $('#st-hub-title').textContent = '스토리';
    const body = $('#st-hub-body');
    body.textContent = '';
    const me = meBar(s);
    const prev = el('button', { type: 'button', class: 'pm', 'aria-label': '앞 장', text: '‹' });
    const next = el('button', { type: 'button', class: 'pm', 'aria-label': '다음 장', text: '›' });
    prev.disabled = s.ch <= 1; next.disabled = s.ch >= top;
    prev.addEventListener('click', () => { A.select(); openHub(s.ch - 1); });
    next.addEventListener('click', () => { A.select(); openHub(s.ch + 1); });
    const list = el('div', { class: 'st-list' });
    const nx = nextStage(s);
    for (const st of C.stages) {
      if (st.extra && !unlocked(s, st)) continue; // 숨은 경기는 열리기 전에는 보이지 않는다
      const open = unlocked(s, st), done = cleared(s, st);
      const row = el('button', { type: 'button', class: 'st-row' + (done ? ' done' : open ? (st === nx ? ' next' : '') : ' lock') }, [
        el('span', { class: 'kind k-' + st.kind, text: S.KIND[st.kind].name }),
        el('span', null, [el('b', { text: open ? st.title : '???' }), el('small', { text: open ? `vs ${oppNames(st)}` : '앞 경기를 먼저 깨야 해요' })]),
        el('span', { class: 'mark', text: done ? '완료' : open ? (st === nx ? '도전!' : '') : '잠김' }),
      ]);
      if (open) row.addEventListener('click', () => { A.click(); openStage(st); });
      else row.disabled = true;
      list.append(row);
    }
    // 시즌 2 로 가는 길: 1장을 끝내면 열린다
    const can = !!s.clear[MG.TOUR.UNLOCK];
    const tour = el('button', { type: 'button', class: 'st-season' + (can ? '' : ' lock') }, [
      el('b', { text: '시즌 2 · 별빛 투어' }),
      el('small', { text: can ? (s.t2 ? `다섯 섬을 도는 여름 투어 · 별 ${MG.TOUR.stars(s.t2)}개` : '새 이야기! 다섯 섬을 돌며 별을 모아요') : '1장의 동네 대표 결정전을 이기면 열려요' }),
    ]);
    if (can) tour.addEventListener('click', () => { A.click(); MG.Tour.open(); }); else tour.disabled = true;
    s.season = 1;
    body.append(me, tour, el('div', { class: 'st-chap' }, [prev, el('h3', null, [`${C.n}장 · ${C.title}`, el('small', { text: C.place })]), next]), list);
    const sb = $('#st-open-stat');
    if (s.free > 0) sb.dataset.n = s.free; else delete sb.dataset.n;
    X.showScreen('s-st-hub');
    body.scrollTop = 0;
    requestAnimationFrame(me._paint);
    if (X.app.mode !== 'attract') X.startAttract();
  }

  // ───────── 스테이지 안내 ─────────
  let cur = null; // 지금 보고 있는(치르고 있는) 스테이지
  function faces(st, emo) {
    const s = sv(), me = S.playerChar(s);
    const box = el('div', { class: 'st-vs' + (st.kind === 'dbl' ? ' four' : '') });
    const paints = [];
    const add = (ch, team, note, e) => {
      const cv = el('canvas', { width: 78, height: 78 });
      paints.push(() => MG.drawPortrait(cv, ch, MG.OUTFITS[team], e));
      box.append(el('figure', null, [cv, el('figcaption', null, [ch.name, note ? el('small', { text: note }) : null])]));
    };
    add(me, 0, 'Lv.' + s.lv, emo ? emo[0] : null);
    if (st.partner) { const p = S.npcChar(st.partner); add(p, 0, p.tag, emo ? emo[0] : null); }
    box.append(el('span', { class: 'vs', text: 'vs' }));
    for (const o of st.opp) { const c = S.npcChar(o); add(c, 1, c.special ? MG.SPECIALS[c.special].name : c.tag, emo ? emo[1] : null); }
    box._paint = () => paints.forEach(f => f());
    return box;
  }

  function openStage(st, skipTalk) {
    const s = sv();
    cur = st;
    const C = S.CHAPTERS[st.ch - 1];
    const T = TXT[st.id] || {};
    if (!skipTalk && T.pre && !s.seen['pre:' + st.id]) { scene('pre:' + st.id, C.bg, () => openStage(st, true), T.pre); return; }
    const box = $('#st-stage');
    box.textContent = '';
    box.classList.remove('tour');
    const f = faces(st);
    const goals = el('ul', { class: 'goals' });
    for (const g of S.goalText(st)) goals.append(el('li', { text: g }));
    const first = !cleared(s, st);
    const rw = el('div', { class: 'rewards' }, [
      el('span', { class: 'xp', text: first ? st.xp : Math.round(st.xp * 0.5) }),
      el('span', { class: 'coin', text: first ? st.coin : Math.round(st.coin * 0.4) }),
      first && st.learn ? el('span', { class: 'tagx', text: '새 필살기' }) : null,
      first && st.give ? el('span', { class: 'tagx', text: '특별한 장비' }) : null,
      first ? null : el('span', { class: 'tagx', text: '다시 하기' }),
    ]);
    const go = el('button', { type: 'button', class: 'btn primary', text: st.kind === 'ch' ? '도전 시작' : '경기 시작' });
    go.addEventListener('click', () => { A.click(); startStage(st); });
    const again = T.pre ? el('button', { type: 'button', class: 'btn', text: '이야기 보기' }) : null;
    if (again) again.addEventListener('click', () => { A.click(); scene('pre:' + st.id, C.bg, () => openStage(st, true), T.pre); });
    const back = el('button', { type: 'button', class: 'btn ghost', text: '뒤로' });
    back.addEventListener('click', () => { A.click(); openHub(st.ch); });
    box.append(
      el('h2', { text: st.title }),
      el('p', { class: 'lead top', text: `${S.KIND[st.kind].name} · ${MG.surfaceOf(st.court).name} 코트` + (st.goal.t === 'win' ? ` · ${MG.formatOf(st.format).desc}` : '') }),
      f, goals, el('p', { class: 'st-tip', text: st.tip || '' }), rw,
      el('div', { class: 'row-btns' }, [go, again, back]),
    );
    X.showScreen('s-st-stage');
    box.scrollTop = 0;
    requestAnimationFrame(f._paint);
  }

  // ───────── 경기 ─────────
  const run = { stage: null, m: null, T: null, pending: false, ext: null };
  function startStage(st) {
    const s = sv();
    cur = st;
    run.ext = null;
    const cfg = S.matchConfig(st, S.playerChar(s));
    const gt = S.goalText(st);
    cfg.mode = 'story';
    cfg.noLand = !!st.rule.noLand;
    cfg.intro = { main: st.kind === 'boss' ? '보스전!' : st.kind === 'ch' ? '도전!' : '경기 시작!', sub: gt[0] + (gt.length > 1 ? ' · ' + gt.slice(1).join(' · ') : '') };
    run.stage = st; run.T = null; run.pending = false;
    X.startMatch(cfg);
    run.m = X.app.match;
    run.T = S.tracker(st, run.m);
    goalShow();
  }

  function goalShow(T, st) {
    if (!arguments.length) { T = run.T; st = run.stage; }
    const g = $('#goal');
    if (!T || !st) { g.hidden = true; return; }
    const short = S.goalShort(st);
    g.textContent = '';
    g.className = T.state > 0 ? 'ok' : T.state < 0 ? 'bad' : '';
    if (short) g.append(short);
    if (short && T.need) g.append(el('b', { text: `${Math.min(T.n, T.need)}/${T.need}` }));
    if (T.maxErr >= 0) g.append(el(short ? 'small' : 'span', { text: '실수 ' }), el('b', { text: `${T.err}/${T.maxErr}` }));
    if (T.state && (short || T.maxErr >= 0)) g.append(el('small', { text: T.state > 0 ? '달성!' : '실패…' }));
    g.hidden = !g.childNodes.length;
  }

  function onEvent(e, m) {
    const T = run.T;
    if (!T || m !== run.m) return;
    const was = T.state, n = T.n, err = T.err;
    T.onEvent(e);
    if (T.state !== was || T.n !== n || T.err !== err) {
      goalShow();
      if (T.n !== n && !T.state) A.select();
    }
    if (!was && T.state && e.type !== 'matchOver') {
      // 결판이 났다: 이 포인트가 끝난 뒤(다음 서브 준비 때) 경기를 끝낸다
      run.pending = true;
      if (T.state > 0) A.perfect(); else A.fault();
    }
    if (e.type === 'serveSetup' && run.pending && m.state !== 'over') { run.pending = false; m.finish(T.state > 0 ? 0 : 1); }
  }

  // 경험치를 더하고, 오른 레벨 수를 돌려준다
  function addXp(s, xp) {
    let up = 0;
    if (s.lv >= S.LV_MAX) return 0;
    s.xp += xp;
    while (s.lv < S.LV_MAX && s.xp >= S.xpNeed(s.lv)) { s.xp -= S.xpNeed(s.lv); s.lv++; s.free += S.PER_LV; up++; }
    if (s.lv >= S.LV_MAX) s.xp = 0;
    return up;
  }

  // ───────── 결과와 보상 ─────────
  function onResult(m) {
    const st = run.stage, T = run.T, s = sv();
    if (!st || !T || !s) { openHub(); return; }
    const ok = T.state > 0;
    const first = ok && !cleared(s, st);
    const xp = s.lv >= S.LV_MAX ? 0 : Math.round(st.xp * (ok ? (first ? 1 : 0.5) : 0.3));
    const coin = Math.round(st.coin * (ok ? (first ? 1 : 0.4) : 0.2));
    const lv0 = s.lv, pct0 = s.lv >= S.LV_MAX ? 100 : Math.round(100 * s.xp / S.xpNeed(s.lv));
    const up = addXp(s, xp);
    s.coin += coin;
    let learned = null, got = null;
    if (ok) {
      s.clear[st.id] = (s.clear[st.id] || 0) + 1;
      if (first && st.learn && !s.skills.includes(st.learn)) { s.skills.push(st.learn); learned = MG.SPECIALS[st.learn]; if (!s.skill) s.skill = st.learn; }
      if (first && st.give && !s.own.includes(st.give)) { s.own.push(st.give); got = S.item(st.give); }
    }
    save();
    run.T = null; run.m = null;

    const count = st.goal.t !== 'win' || st.rule.maxErr != null;
    const box = $('#st-result');
    box.textContent = '';
    box.classList.remove('tour');
    const title = el('h2', { class: 'result-title' + (ok ? '' : ' lose'), text: ok ? (st.kind === 'ch' ? '도전 성공!' : '승리!') : (st.kind === 'ch' ? '도전 실패' : '아쉬운 패배') });
    let line = m.score.sets.map(x => `${x.g[0]}-${x.g[1]}${x.tb != null ? `(${x.tb})` : ''}`).join('   ');
    if (st.goal.t === 'count') line = `${S.goalShort(st)} ${Math.min(T.n, T.need)} / ${T.need}`;
    else if (st.goal.t === 'game') line = ok ? '게임을 따냈어요' : '게임을 내줬어요';
    else if (st.format === 'tb7') line = `타이브레이크 ${m.score.sets.length ? (ok ? `7-${m.score.sets[0].tb}` : `${m.score.sets[0].tb}-7`) : ''}`;
    else if (!line) line = `${m.score.games[0]}-${m.score.games[1]}`;
    if (st.rule.maxErr != null) line += ` · 실수 ${T.err} / ${T.maxErr}`;
    const f = faces(st, ok ? ['joy', 'sad'] : ['sad', 'joy']);
    const bar = el('i', { style: `width:${pct0}%` });
    const gain = el('div', { class: 'st-gain' }, [
      el('div', { class: 'line' }, [el('span', { text: ok ? (first ? '경험치' : '경험치 · 다시 깬 경기는 절반') : '위로 경험치' }), el('b', { text: s.lv >= S.LV_MAX && !xp ? '최고 레벨' : '+' + xp })]),
      el('div', { class: 'xpbar' }, [bar]),
      el('div', { class: 'line' }, [el('span', { text: '코인' }), el('span', { class: 'coin', text: '+' + coin })]),
    ]);
    const kids = [title, el('div', { class: 'result-score', style: count ? 'font-size:20px' : '', text: line }), f, gain];
    if (up) kids.push(el('div', { class: 'st-up' }, [`레벨 업! Lv.${lv0} → Lv.${s.lv}`, el('small', { text: `능력치 포인트 +${up * S.PER_LV} · 진행 화면의 '능력치'에서 나눠 주세요` })]));
    if (learned) kids.push(el('div', { class: 'st-up' }, [`새 필살기 · ${learned.name}`, el('small', { text: learned.desc })]));
    if (got) kids.push(el('div', { class: 'st-up' }, [`새 장비 · ${got.name}`, el('small', { text: got.desc })]));
    if (!ok) {
      const q = TXT.lose[Math.floor(Math.random() * TXT.lose.length)];
      kids.push(el('p', { class: 'st-quote' }, [el('b', { text: '누룽 코치 ' }), q]));
    }
    const btns = el('div', { class: 'row-btns' });
    const mk = (text, cls, fn) => { const b = el('button', { type: 'button', class: 'btn ' + cls, text }); b.addEventListener('click', () => { A.click(); fn(); }); btns.append(b); };
    if (ok) {
      mk(first ? '다음' : '돌아가기', 'primary', () => afterWin(st, first));
      if (!first) mk('한 번 더', '', () => startStage(st));
    } else {
      mk('다시 도전', 'primary', () => startStage(st));
      mk('돌아가기', 'ghost', () => openHub(st.ch));
    }
    kids.push(btns);
    kids.forEach(k => box.append(k));
    A.jingle(ok ? 'match' : 'sad');
    if (up || learned) X.later(() => A.levelUp(), 500);
    X.showScreen('s-st-result');
    box.scrollTop = 0;
    requestAnimationFrame(() => {
      f._paint();
      // 경험치 막대가 차오른다(레벨이 올랐으면 끝까지 찼다가 새 값으로)
      const pct1 = s.lv >= S.LV_MAX ? 100 : Math.round(100 * s.xp / S.xpNeed(s.lv));
      if (up) { bar.style.width = '100%'; X.later(() => { bar.style.transition = 'none'; bar.style.width = '0%'; void bar.offsetWidth; bar.style.transition = ''; bar.style.width = pct1 + '%'; }, 650); }
      else bar.style.width = pct1 + '%';
    });
  }

  // 이긴 뒤: 처음 깬 경기라면 뒷이야기를 보여 주고, 장이 끝났으면 다음 장으로 넘어간다
  function afterWin(st, first) {
    const s = sv(), C = S.CHAPTERS[st.ch - 1], T = TXT[st.id] || {};
    const go = () => {
      const last = C.stages.filter(x => !x.extra).slice(-1)[0] === st;
      openHub(first && last && st.ch < S.CHAPTERS.length ? st.ch + 1 : st.ch);
    };
    if (!first) { go(); return; }
    const end = () => { if (st.end && !s.seen.ending) scene('ending', 'final', go); else go(); };
    if (T.post) scene('post:' + st.id, C.bg, end, T.post); else end();
  }

  // ───────── 능력치 · 장비 · 필살기 창 ─────────
  function openModal(title, build) {
    $('#m-st-title').textContent = title;
    const body = $('#m-st-body');
    body.textContent = '';
    build(body);
    $('#m-st').hidden = false;
    body.scrollTop = 0;
  }
  function closeModal() { $('#m-st').hidden = true; if (!$('#s-st-hub').hidden) openHub(); else if (!$('#s-tour').hidden) MG.Tour.refresh(); }

  function plusOf(s) {
    const p = { spd: 0, pow: 0, ctl: 0 };
    for (const [slot] of SLOT) { const it = S.item(s.eq[slot]); if (it && it.st) for (const k in it.st) p[k] += it.st[k]; }
    return p;
  }

  function openStat() {
    const s = sv();
    openModal('능력치', body => {
      const total = S.ST_BASE * 3 + S.ST_FREE + S.PER_LV * (s.lv - 1);
      body.append(
        el('p', { class: 'lead', text: `레벨이 오를 때마다 포인트를 ${S.PER_LV}개 받아요. 지금까지 받은 포인트는 ${total}개. 언제든 다시 나눌 수 있어요.` }),
        statRows(() => ({ st: s.st, free: s.free, plus: plusOf(s) }), (k, d) => {
          if (d > 0 && s.free > 0 && s.st[k] < S.ST_MAX) { s.st[k]++; s.free--; }
          else if (d < 0 && s.st[k] > 1) { s.st[k]--; s.free++; }
          save();
        }, 1),
        el('p', { class: 'lead', text: '스피드는 발, 파워는 공의 빠르기, 컨트롤은 정확도예요. 빗금 친 부분은 장비가 더해 주는 만큼이에요. 눈금 5칸이 기본 캐릭터의 별 하나와 같아요.' }),
      );
      if (s.t2) body.append(MG.Tour.abilBox(s));
    });
  }

  function itemLine(it) {
    const a = [];
    if (it.st) for (const [k, name] of STAT) if (it.st[k]) a.push(`${name} +${it.st[k]}`);
    return a.join(' · ');
  }

  let shopTab = 'racket';
  function openShop() {
    const s = sv();
    openModal('장비', body => {
      const top = reached(s);
      const tabs = el('div', { class: 'st-tabs' });
      for (const [slot, name] of SLOT) {
        const b = el('button', { type: 'button', class: 'st-tab', 'aria-pressed': String(slot === shopTab), text: name });
        b.addEventListener('click', () => { A.select(); shopTab = slot; openShop(); });
        tabs.append(b);
      }
      const list = el('div', { class: 'shop' });
      for (const it of S.ITEMS) {
        if (it.slot !== shopTab) continue;
        const own = s.own.includes(it.id), on = s.eq[it.slot] === it.id;
        if (it.price < 0 && !own) continue;         // 특별한 장비는 얻은 뒤에만 보인다
        if (!own && it.ch > top + 1) continue;      // 다다음 장의 물건은 아직 모른다
        const isle = s.t2 ? (s.t2.end ? 9 : s.t2.isle) : 0;
        if (it.isle && !own && (!s.t2 || it.isle > isle + 1)) continue; // 투어의 물건은 투어를 시작해야, 다음 섬 것까지만 보인다
        const locked = !own && (it.ch > top || (it.isle || 0) > isle);
        const can = own || s.coin >= it.price;
        const stat = itemLine(it);
        const row = el('button', { type: 'button', class: 'shop-item' + (on ? ' on' : '') + (locked ? ' locked' : !can ? ' cant' : '') }, [
          el('span', { class: 'ico' + (it.col ? '' : ' none'), style: it.col ? `--c:${it.col}` : '' }),
          el('span', null, [el('b', { text: locked ? '???' : it.name }), stat && !locked ? el('small', { class: 'plus', text: stat }) : null, el('small', { text: locked ? (it.isle ? `별빛 투어의 ${MG.TOUR.isle(it.isle).name}에 가면 살 수 있어요` : `${it.ch}장에 가면 살 수 있어요`) : it.desc })]),
          locked ? el('span', { class: 'act', text: '잠김' }) : on ? el('span', { class: 'act', text: '장착 중' }) : own ? el('span', { class: 'act', text: '장착하기' }) : el('span', { class: 'act coin', text: it.price }),
        ]);
        if (locked) row.disabled = true;
        else row.addEventListener('click', () => {
          if (on) return;
          if (!own) {
            if (s.coin < it.price) { A.fault(); return; }
            s.coin -= it.price; s.own.push(it.id); A.coin();
          } else A.select();
          s.eq[it.slot] = it.id;
          save(); openShop();
        });
        list.append(row);
      }
      body.append(el('div', { class: 'st-free' }, [el('span', { class: 'lead', text: '가진 코인 · 산 장비는 바로 장착돼요' }), el('span', { class: 'coin', text: s.coin })]), tabs, list);
    });
  }

  function openSkill() {
    const s = sv();
    openModal('필살기', body => {
      const list = el('div', { class: 'shop' });
      for (const st of S.STAGES) {
        if (!st.learn) continue;
        const sp = MG.SPECIALS[st.learn], own = s.skills.includes(sp.key), on = s.skill === sp.key;
        const boss = S.npcChar(st.opp[0]).name;
        const row = el('button', { type: 'button', class: 'shop-item' + (on ? ' on' : '') + (own ? '' : ' locked') }, [
          el('span', { class: 'ico', style: own ? `--c:${sp.color}` : '' }),
          el('span', null, [el('b', { text: own ? sp.name : '???' }), el('small', { text: own ? sp.desc : `${st.ch}장의 보스를 이기면 배워요` }),
            own ? el('small', { text: `${boss}에게 배운 기술 · ${sp.kind === 'buff' ? '누르면 바로 발동' : '누르면 다음 타구에 실려요'}` }) : null]),
          el('span', { class: 'act', text: on ? '장착 중' : own ? '장착하기' : '잠김' }),
        ]);
        if (!own) row.disabled = true;
        else row.addEventListener('click', () => { if (on) return; A.select(); s.skill = sp.key; save(); openSkill(); });
        list.append(row);
      }
      body.append(
        el('p', { class: 'lead', text: '랠리를 주고받고 포인트가 끝날 때마다 게이지가 차요. 가득 차면 필살기 버튼(PC는 F 키나 마우스 오른쪽 버튼)으로 써요. 한 번에 하나만 장착할 수 있어요.' }),
        list,
      );
    });
  }

  // ───────── 밖에서 부르는 것들 ─────────
  const Story = {
    init(api) {
      X = api; $ = api.$; $$ = api.$$; el = api.el; A = api.A;
      load();
      $('#st-slots-back').addEventListener('click', () => { A.click(); X.showScreen('s-title'); });
      $('#st-new-back').addEventListener('click', () => { A.click(); openSlots(); });
      $('#st-new-go').addEventListener('click', createGo);
      $('#st-hub-back').addEventListener('click', () => { A.click(); X.goTitle(); });
      $('#st-open-stat').addEventListener('click', () => { A.click(); openStat(); });
      $('#st-open-shop').addEventListener('click', () => { A.click(); openShop(); });
      $('#st-open-skill').addEventListener('click', () => { A.click(); openSkill(); });
      $('#m-st-close').addEventListener('click', () => { A.click(); closeModal(); });
      $('#talk-box').addEventListener('click', () => talkNext());
      $('#s-st-talk').addEventListener('click', e => { if (e.target.id === 'talk-bg' || e.target.classList.contains('talk-face') || e.target.parentNode.id === 'talk-bg') talkNext(); });
      $('#talk-skip').addEventListener('click', e => { e.stopPropagation(); A.click(); talkSkip(); });
    },
    open() { openSlots(); },
    // 다른 모드에서 쓰는 내 캐릭터(키운 능력치·장비·필살기 그대로). 없으면 null
    myChar,
    // 온라인에 보내는 모습(종과 털색). 키운 능력치와 장비의 색은 app.js 의 netGrown 이 따로 보낸다
    lookId() { const s = sv(); return s ? 'c:' + s.sp + ':' + s.col : null; },
    // 기록실에 알려 주는 진행 요약(저장 칸 가운데 가장 멀리 간 것): 끝낸 장 수, 결승과 숨은 경기를 이겼는지
    summary() {
      const o = { ch: 0, end: false, extra: false };
      for (const s of store.slots) {
        if (!s) continue;
        let n = 0;
        for (const c of S.CHAPTERS) if (S.STAGES.filter(st => st.ch === c.n && !st.extra).every(st => cleared(s, st))) n++;
        o.ch = Math.max(o.ch, n);
        for (const st of S.STAGES) if (cleared(s, st)) { if (st.end) o.end = true; if (st.extra) o.extra = true; }
      }
      o.t = MG.Tour.sum(store.slots); // 시즌 2 의 진행
      return o;
    },
    // 연습장에서 번 코인을 지금 쓰는 저장 칸에 넣는다. 저장 칸이 없으면 false
    addCoin(n) { const s = sv(); if (!s) return false; s.coin = Math.min(1e7, s.coin + Math.max(0, Math.floor(n))); save(); return true; },
    who() { const s = sv(); return s ? s.name : ''; },
    // 시즌 2 의 경기는 tour.js(run.ext)가 받는다
    onEvent(e, m) { if (run.ext) run.ext.onEvent(e, m); else onEvent(e, m); },
    onResult(m) { if (run.ext) run.ext.onResult(m); else onResult(m); },
    // 일시정지 창에 보여 줄 도전 조건
    pauseNote() { return run.ext ? run.ext.pauseNote() : run.stage ? '목표 · ' + S.goalText(run.stage).join(' · ') : ''; },
    // 경기를 그만두고 진행 화면으로
    quit() {
      if (run.ext) { const x = run.ext; run.ext = null; x.quit(); return; }
      run.T = null; run.m = null; openHub(run.stage ? run.stage.ch : 0);
    },
    // 대화 장면의 키 입력. 처리했으면 true
    onKey(e) {
      if (!talk.on || $('#s-st-talk').hidden) return false;
      if (talk.choosing) { // 선택지: 숫자 키로 고른다(단추에 초점을 두고 Enter 를 눌러도 된다)
        const n = /^(Digit|Numpad)([1-9])$/.exec(e.code);
        if (n && talk.choosing[n[2] - 1]) { e.preventDefault(); talkPick(n[2] - 1); return true; }
        return false;
      }
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'ArrowRight') { e.preventDefault(); talkNext(); return true; }
      if (e.code === 'Escape') { talkSkip(); return true; }
      return false;
    },
    _store: store, _sv: sv, _save: save, _openHub: openHub, _run: run,
    // tour.js 가 함께 쓰는 것들
    _x: { sv, save, scene, fill, addXp, goalShow, openStat, openShop, openSkill, openModal, openHub, faces, castChar, slots: () => store.slots },
  };
  MG.Story = Story;
})();

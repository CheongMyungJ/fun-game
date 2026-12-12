/* 연습장: 혼자 하는 미니게임 세 가지(과녁 맞히기 · 서브 과녁 · 랠리 버티기).
   경기 엔진(MG.Match)을 물려받아 점수 대신 연습 기록을 세고, 서브 대신 코치가 공을 넘겨 준다.
   화면(목록·결과·기록판)도 여기서 그린다. 경기 진행 자체는 app.js 가 맡는다. */
(function (root) {
  'use strict';
  const MG = root.MG, C = MG.C, clamp = MG.clamp, lerp = MG.lerp;

  // star: 별 하나·둘·셋을 받는 기록. 별 셋이면 업적.
  const LIST = [
    { id: 'target', name: '과녁 맞히기', unit: '점', star: [1000, 3000, 5500],
      desc: '코치가 넘겨 주는 공 20개를 과녁에! 퍼펙트 타이밍은 1.5배, 연속으로 맞히면 점수가 불어나요.' },
    { id: 'serve', name: '서브 과녁', unit: '점', star: [1000, 2200, 3300],
      desc: '서브 10개를 빛나는 과녁에! 토스가 가장 높을 때 칠수록 점수가 크고, 빠른 플랫 서브는 1.5배예요.' },
    { id: 'wall', name: '랠리 버티기', unit: '타', star: [15, 35, 60],
      desc: '코치와 랠리! 넘길수록 공이 빨라져요. 코트 안에 넣은 공을 세고, 세 번 놓치면 끝나요.' },
  ];
  const info = id => LIST.find(d => d.id === id) || LIST[0];
  const starsOf = (id, v) => info(id).star.filter(s => v >= s).length;

  const T = (x, y, r, pts) => ({ x, y, r, pts, hitT: -9 });
  const WALL_N = 30;                                     // 랠리 버티기: 이만큼 넘기면 코치의 공이 제 빠르기가 된다
  const SERVE_R = 0.6;                                   // 서브 과녁의 반지름(m)
  const SERVE_MUL = { flat: 1.5, slice: 1.25, topspin: 1 }; // 빠른 서브일수록 점수가 크다(대신 덜 정확하다)
  // 과녁 맞히기: 공 다섯 개마다 과녁이 바뀐다(깊게 → 양쪽 코너 → 짧은 각 → 좁은 코너와 드롭)
  const ROUNDS = [
    () => [T(0, 8.7, 1.9, 100)],
    () => [T(-2.8, 8.8, 1.4, 150), T(2.8, 8.8, 1.4, 150)],
    () => [T(-2.9, 6.1, 1.2, 200), T(2.9, 6.1, 1.2, 200), T(0, 10.4, 1.2, 150)],
    () => [T(-3.0, 10.5, 1.1, 250), T(3.0, 10.5, 1.1, 250), T(0, 2.5, 1.2, 250)],
  ];

  class Drill extends MG.Match {
    /* o: MG.Match 의 값에 더해 kind('target' | 'serve' | 'wall'). 선수 0 이 나, 1 이 코치. */
    constructor(o) {
      const kind = info(o.kind).id, feed = kind !== 'serve';
      super(Object.assign({}, o, { format: 'short', firstServer: feed ? 1 : 0, fixServer: feed ? 1 : 0, review: false, online: false }));
      this.drill = {
        kind, n: 0, total: kind === 'target' ? 20 : kind === 'serve' ? 10 : 0,
        score: 0, combo: 0, hits: 0, lives: 3, targets: [], active: -1, bx: 0, by: 0, landed: false,
      };
      this.gaugeOn = false;
      for (const p of this.players) p.sp = null;
      const c = this.players[1];
      if (c.ai) { c.errMul *= 0.2; c.mod.sta = 1e6; this.ramp(); } // 랠리 버티기의 코치는 지치지 않고 실수도 드물다
      this.place();
    }

    get feeds() { return this.drill.kind !== 'serve'; }

    // 랠리 버티기: 넘긴 공이 늘수록 코치의 공이 빨라지고, 점점 구석을 찌른다
    ramp() {
      const c = this.players[1], a = c.ai, k = this.drill.score / WALL_N;
      c.powF = Math.min(1.5, lerp(0.84, 1.12, Math.min(k, 1)) + 0.14 * Math.max(0, k - 1));
      a.aggro = clamp(0.1 + 0.6 * k, 0.1, 0.95);
      a.chargeMax = clamp(0.3 + 0.5 * k, 0.3, 1);
      a.mix = k < 0.5 ? [0.7, 0, 0.3] : [0.5, 0.3, 0.2];
    }

    // 과녁을 놓고, 코치가 공을 넘겨 주는 연습이면 둘 다 가운데에 선다
    place() {
      const d = this.drill, me = this.players[0], c = this.players[1];
      if (this.feeds) { me.x = 0; me.y = -(C.HALF_L + 0.9); c.x = 0; }
      d.landed = false;
      me.sta = 1;
      if (d.kind === 'target') {
        const r = Math.min(ROUNDS.length - 1, Math.floor(d.n / 5));
        if (d.round !== r) { d.round = r; d.targets = ROUNDS[r](); }
      } else if (d.kind === 'serve') {
        const bs = this.serveBoxSign(me);
        d.targets = [T(bs * 3.45, 5.2, SERVE_R, 300), T(bs * 0.7, 5.2, SERVE_R, 300), T(bs * 2.06, 5.2, SERVE_R, 300)]; // 와이드 · 센터 · 몸쪽
        d.active = [0, 1, 2, 1, 0, 2, 0, 1, 2, 1][d.n % 10];
      }
    }

    setupServe() {
      const d = this.drill;
      if (d.kind === 'serve') { this.score.points = [d.n % 2, 0]; this.score.serveNum = 1; } // 듀스 코트와 애드 코트를 번갈아
      super.setupServe();
      this.place();
    }

    step(dt, input) {
      const a = this.players[1].ai;
      if (a && this.state === 'serve') { a.serveArmed = true; a.serveT = 9; } // 코치는 서브하지 않는다
      super.step(dt, input);
      // 코치가 공을 넘겨 준다(서브 대신)
      if (this.feeds && this.state === 'serve' && this.stateT >= 0.5) this.feed();
    }

    feed() {
      const d = this.drill, c = this.players[1];
      const k = d.kind === 'wall' ? clamp(d.score / WALL_N, 0, 1) : clamp(d.n / d.total, 0, 1); // 갈수록 넓고 빠르게
      const wide = d.kind === 'wall' ? 2.0 : lerp(1.0, 3.1, k);
      const tx = (Math.random() * 2 - 1) * wide, ty = -lerp(7.4, 9.8, Math.random());
      const vh = d.kind === 'wall' ? lerp(14.5, 17, k) : lerp(13.5, 17.5, k);
      const S = MG.SHOTS.topspin;
      const p0 = { x: c.x, y: c.y - 0.5, z: 1.0 };
      const sol = MG.solveShot(p0, tx, ty, vh, C.G + S.spin, S.clear + 0.35, this.surf.netHalfW);
      this.applyHit(1, { x: p0.x, y: p0.y, z: p0.z, vx: sol.vx, vy: sol.vy, vz: sol.vz, spinA: S.spin, shot: 'topspin', isServe: false, boxSign: 1 },
        { kind: 'fh', charge: 0.3 }, false);
    }

    cleanShot() { return 0; } // 연습에는 느린 화면이 없다

    emit(type, data) {
      super.emit(type, data);
      const d = this.drill;
      if (!d) return;
      if (type === 'bounce' && data.n === 1) { d.bx = data.x; d.by = data.y; }
      else if (type === 'land' && data.p === 0) this.myLand(data);
    }

    // 내가 친 공이 떨어졌다: 과녁 점수를 매긴다
    myLand(e) {
      const d = this.drill, b = this.ball;
      if (d.landed) return;
      d.landed = true;
      const say = (pts, text, kind) => super.emit('drill', { x: d.bx, y: d.by, pts, text, kind, combo: d.combo });
      if (d.kind === 'wall') {
        if (e.in) { d.score++; d.hits++; d.landed = false; this.ramp(); super.emit('drillHit', { x: d.bx, y: d.by, n: d.score }); }
        return;
      }
      if (!e.in || (d.kind === 'serve' && e.let)) { if (!e.let) d.combo = 0; return; }
      let best = null, bd = 9;
      d.targets.forEach((t, i) => {
        const dist = Math.hypot(d.bx - t.x, d.by - t.y) / t.r;
        if (dist <= 1 && dist < bd && (d.active < 0 || d.active === i)) { bd = dist; best = t; }
      });
      if (!best) {
        d.combo = 0;
        const pts = d.kind === 'serve' ? 60 : 20;
        d.score += pts;
        say(pts, d.kind === 'serve' ? '박스 안' : '코트 안', 'in');
        return;
      }
      const bull = bd <= 0.42;
      // 서브는 토스 타이밍(q), 스트로크는 타이밍 판정이 점수를 키운다
      const q = this.lastServeQ;
      const mul = d.kind === 'serve' ? (0.4 + 0.6 * q * q) * (SERVE_MUL[b.shot] || 1) : (b.perf ? 1.5 : 1);
      const pts = Math.round(best.pts * mul * (bull ? 1.5 : 1) * (1 + (d.kind === 'serve' ? 0.05 : 0.1) * Math.min(d.combo, 10)) / 10) * 10;
      d.combo++; d.hits++;
      d.score += pts;
      best.hitT = this.time;
      say(pts, bull ? '정중앙!' : (b.perf || (d.kind === 'serve' && this.lastServeQ > 0.85) ? '퍼펙트 명중!' : '명중!'), bull ? 'bull' : 'hit');
    }

    // 공 하나가 끝났다. 점수판은 건드리지 않는다
    endPoint(w, reason) {
      const d = this.drill;
      this.maxRally = Math.max(this.maxRally, this.rally);
      if (d.kind === 'wall') { if (w === 1) d.lives--; }
      else { d.n++; if (w === 1) d.combo = 0; }
      const over = d.kind === 'wall' ? d.lives <= 0 : d.n >= d.total;
      if (over) this.score.winner = 0;
      this.state = 'point'; this.stateT = 0; this.pending = null;
      this.pointDur = over ? 1.5 : (d.kind === 'wall' && w === 1 ? 1.5 : 0.85);
      this.cheerW = -1;
      for (const p of this.players) { p.charging = false; p.charge = 0; p.buffer = 0; }
      super.emit('drillBall', { w, reason, over, miss: w === 1 });
    }

    // 서브 과녁: 폴트는 그 공이 0점으로 끝난다(세컨드 서브 없음)
    fault(reason) {
      this.drill.combo = 0;
      super.emit('drillFault', { reason });
      this.endPoint(1, 'fault');
    }
  }
  MG.Drill = Drill;
  Drill.LIST = LIST;
  Drill.starsOf = starsOf;

  // 별 셋이면 업적
  MG.Meta.addAch([
    { id: 'd1', name: '과녁 명사수', desc: `연습장 '과녁 맞히기'에서 ${LIST[0].star[2]}점 넘기기`, get: (s, x) => x.d.target || 0, goal: LIST[0].star[2], item: 'wings' },
    { id: 'd2', name: '서브 명인', desc: `연습장 '서브 과녁'에서 ${LIST[1].star[2]}점 넘기기`, get: (s, x) => x.d.serve || 0, goal: LIST[1].star[2], title: 1 },
    { id: 'd3', name: '랠리 장인', desc: `연습장 '랠리 버티기'에서 ${LIST[2].star[2]}타 넘기기`, get: (s, x) => x.d.wall || 0, goal: LIST[2].star[2], title: 1 },
  ]);

  // ───────── 화면 ─────────
  let X = null, $ = null, el = null, A = null;
  const fmt = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const starText = n => '★'.repeat(n) + '☆'.repeat(3 - n);

  function open() {
    const body = $('#drill-body');
    body.textContent = '';
    body.append(el('p', { class: 'lead', text: '타이밍과 코스를 연습해요. 별을 따면 스토리 코인도 받아요.' }));
    for (const d of LIST) {
      const best = MG.Meta.drillBest(d.id), st = starsOf(d.id, best);
      const go = el('button', { type: 'button', class: 'btn primary', text: '시작' });
      go.addEventListener('click', () => { A.click(); start(d.id); });
      body.append(el('div', { class: 'drill-card' }, [
        el('div', null, [
          el('b', { text: d.name }),
          el('span', { class: 'stars s' + st, text: starText(st), 'aria-label': `별 ${st}개` }),
          el('p', { text: d.desc }),
          el('small', { text: (best ? `최고 ${fmt(best)}${d.unit}` : '아직 기록이 없어요') + ` · 별 ${d.star.map(fmt).join(' / ')}${d.unit}` }),
        ]),
        go,
      ]));
    }
    X.showScreen('s-drill');
    body.scrollTop = 0;
  }

  function start(kind) {
    const coach = MG.STORY.npcChar({ id: 'co', st: [3.6, 3.2, 5], style: 'steady' });
    X.startMatch({
      mode: 'drill', drill: kind, chars: [X.myLook(), coach], ctrl: ['human', kind === 'wall' ? 'ai' : 'coach'], aiLevel: [0, 0.6],
      surface: 'hard', format: 'short', firstServer: 0,
      intro: { main: info(kind).name, sub: kind === 'target' ? '과녁을 노려요 · 공 20개' : kind === 'serve' ? '빛나는 과녁에 서브 · 10개' : '놓치지 말고 넘겨요 · 기회 3번' },
    });
  }

  // 왼쪽 위 기록판
  function board(m, box) {
    const d = m.drill, I = info(d.kind);
    box.textContent = '';
    const left = d.kind === 'wall' ? '♥'.repeat(Math.max(0, d.lives)) + '♡'.repeat(3 - Math.max(0, d.lives)) : `공 ${Math.min(d.n + (m.state === 'point' || m.state === 'over' ? 0 : 1), d.total)}/${d.total}`;
    box.append(el('div', { class: 'sb-row drill' }, [
      el('span', { class: 'tag', style: `background:${MG.OUTFITS[0]}` }),
      el('span', { class: 'nm', text: I.name }),
      el('span', { class: 'dl' + (d.kind === 'wall' ? ' hearts' : ''), text: left }),
    ]), el('div', { class: 'sb-row drill' }, [
      el('span', { class: 'tag', style: 'background:var(--butter)' }),
      el('span', { class: 'nm', text: d.kind !== 'wall' && d.combo >= 2 ? `연속 ${d.combo}` : '기록' }),
      el('span', { class: 'pt', text: fmt(d.score) + I.unit }),
    ]));
  }

  const ROUND_TIP = ['', '과녁이 바뀌었어요 · 양쪽 코너!', '과녁이 바뀌었어요 · 짧은 각과 깊은 공!', '마지막 과녁 · 좁은 코너와 드롭샷!'];
  // 공을 새로 줄 때마다: 기록판을 고치고, 필요한 안내를 띄운다. btn: '샷 버튼을' 같은 조작 이름
  function setup(m, btn) {
    const d = m.drill;
    board(m, $('#board'));
    if (d.kind === 'target') {
      if (d.n === 0) X.hint(`${btn} 누르는 동안 방향으로 과녁을 겨누고, 고리가 겹치는 순간 떼세요!`, 5000);
      else if (d.n % 5 === 0 && d.tip !== d.n) { d.tip = d.n; X.hint(ROUND_TIP[Math.min(3, d.n / 5)], 2600); }
    } else if (d.kind === 'serve') {
      if (d.n === 0) X.hint('토스한 뒤 방향으로 빛나는 과녁을 겨누고, 공이 가장 높을 때 치세요!', 5000);
    } else if (d.score === 0 && d.lives === 3) X.hint('코트 안에만 넣으면 1타! 무리하지 말고 오래 버텨요', 4500);
  }

  // 경기 중의 사건. 처리했으면 true
  function onEvent(e, m, r) {
    switch (e.type) {
      case 'drill': {
        const gold = e.kind === 'bull';
        r.addLabel({ x: e.x, y: e.y, low: true }, `+${e.pts}`, e.kind === 'in' ? '#FFFFFF' : gold ? '#FFD23F' : '#B8FF5C', e.kind === 'in' ? 0.8 : 1.1);
        if (e.kind !== 'in') { r.addRing(e.x, e.y, gold ? '#FFD23F' : '#FFFFFF', 1.4); r.addBurst(e.x, e.y, 0.2, gold ? '#FFD23F' : '#FFFFFF', gold ? 14 : 8, 3); A.perfect(); if (gold) A.cheer(false); }
        X.hint(e.kind === 'in' ? e.text : `${e.text}${e.combo >= 2 ? ` · 연속 ${e.combo}` : ''}`, 900);
        return true;
      }
      case 'drillHit':
        if (e.n % 10 === 0) { r.addLabel({ x: e.x, y: e.y, low: true }, `${e.n}타!`, '#FFD23F', 1.1); A.perfect(); }
        return true;
      case 'drillFault': A.fault(); X.hint(e.reason === 'net' ? '폴트 · 네트에 걸렸어요' : '폴트 · 박스를 벗어났어요', 1000); return true;
      case 'drillBall':
        if (e.miss && e.reason !== 'fault') {
          const wall = m.drill.kind === 'wall';
          const why = e.reason === 'out' ? '아웃' : e.reason === 'net' ? '네트에 걸렸어요' : '놓쳤어요';
          if (e.reason === 'out') A.out();
          if (wall && !e.over) A.jingle('lose');
          if (!e.over) X.hint(wall ? `${why} · 남은 기회 ${m.drill.lives}번` : why, wall ? 1300 : 900);
        }
        if (e.over) { A.jingle('set'); X.callout('연습 끝!', `${fmt(m.drill.score)}${info(m.drill.kind).unit}`, '', 1400); }
        return true;
    }
    return false;
  }

  let last = null;
  function onResult(m) {
    const d = m.drill, I = info(d.kind), score = d.score;
    const before = MG.Meta.drillBest(d.kind), was = starsOf(d.kind, before);
    const isBest = MG.Meta.drillScore(d.kind, score);
    const st = starsOf(d.kind, score);
    // 코인: 점수만큼 조금, 처음 딴 별마다 넉넉히(스토리 저장 칸이 있을 때)
    const coin = Math.min(30, Math.round(score * { target: 1 / 180, serve: 1 / 110, wall: 0.5 }[d.kind])) + Math.max(0, st - was) * 60;
    const paid = coin > 0 && MG.Story.addCoin(coin);
    last = d.kind;
    const box = $('#drill-end');
    box.textContent = '';
    const again = el('button', { type: 'button', class: 'btn primary', text: '다시 하기' });
    const menu = el('button', { type: 'button', class: 'btn ghost', text: '연습장으로' });
    again.addEventListener('click', () => { A.click(); start(last); });
    menu.addEventListener('click', () => { A.click(); X.toAttract(); open(); });
    const lines = [];
    if (d.kind === 'wall') lines.push(`가장 긴 랠리 ${m.maxRally}타`);
    else lines.push(`과녁 명중 ${d.hits}/${d.total}`);
    if (d.kind !== 'serve') lines.push(`퍼펙트 ${m.stats[0].perf}번`);
    box.append(...[
      el('h2', { class: 'result-title', text: I.name }),
      el('div', { class: 'result-score', text: fmt(score) + I.unit }),
      el('div', { class: 'stars big s' + st, text: starText(st), 'aria-label': `별 ${st}개` }),
      el('p', { class: 'lead', text: (isBest && score > 0 ? '새 최고 기록! · ' : `최고 ${fmt(Math.max(before, score))}${I.unit} · `) + lines.join(' · ') }),
      el('p', { class: 'lead', text: st < 3 ? `다음 별까지 ${fmt(I.star[st] - score)}${I.unit}` : '별 셋을 모두 모았어요!' }),
      paid ? el('p', { class: 'coin-line', text: `스토리 코인 +${coin} · ${MG.Story.who()}` }) : null,
      el('div', { class: 'row-btns' }, [again, menu]),
    ].filter(Boolean));
    A.jingle(st > was || isBest ? 'match' : 'game');
    if (paid) X.later(() => A.coin(), 700);
    X.showScreen('s-drill-end');
    const got = MG.Meta.finish(m, 0, { mode: 'drill', format: 'short' });
    const more = MG.Meta.check();
    const all = got.concat(more.filter(a => !got.includes(a)));
    if (all.length) X.later(() => MG.Meta.toast(all), 900);
  }

  MG.DrillUI = {
    init(api) {
      X = api; $ = api.$; el = api.el; A = api.A;
      $('#drill-back').addEventListener('click', () => { A.click(); X.showScreen('s-title'); });
    },
    open, start, board, setup, onEvent, onResult,
    again() { if (last) start(last); },
  };
})(window);

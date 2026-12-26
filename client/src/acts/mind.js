// 머리로 푸는 놀이: 추리, 입씨름, 조각 맞추기, 입맛 맞추기, 창호지 그림자, 가짜 엽전, 한붓그리기, 갈림길. 글과 답은 shared/acts.js
import { CASES, DEBATES, SAYS, DISHES, PAPERS, STROKES, PICTURES, FORKS } from '@shared/acts.js';
import { ITEMS } from '@shared/items.js';
import { josa } from '@shared/josa.js';
import { h } from '../ui/dom.js';
import { itemIcon, uiIcon } from '../ui/icons.js';
import { npcPic, monPic } from '../ui/portrait.js';
import { buzz } from '../impact.js';
import { drawPicture, drawShade } from './draw.js';

const PI = Math.PI, rand = (a, b) => a + Math.random() * (b - a), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const shuffle = (a) => { const l = [...a]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
const face = (o) => (o.mon ? monPic(o.mon) : o.look?.startsWith?.('m:') ? monPic(o.look.slice(2)) : o.look ? npcPic(o.who || o.look, o.look) : h('i', { class: 'ac-none', html: uiIcon('spark') }));
const canvas = (w, hh, cls) => { const k = Math.min(2.5, Math.max(1.5, devicePixelRatio || 1)), c = h('canvas', { class: cls }); c.width = w * k; c.height = hh * k; c.k = k; c.style.width = w + 'px'; c.style.height = hh + 'px'; return c; };

// ---------------------------------------------------------------- 추리
class Case {
  constructor(A, o) {
    this.A = A; const C = (this.C = CASES[o.id]); this.left = C.left; this.asked = new Map(); this.cur = -1;
    A.frame(C.title, h('div', { class: 'cs-clue' }, h('small', null, C.tell + '의 말'), h('p', null, C.open), h('ul', null, C.clue.map((t) => h('li', null, t)))),
      h('div', { class: 'cs-row' }, this.cards = C.who.map((w, i) => h('button', { class: 'cs-who', onclick: () => this.pick(i) }, face({ look: w[1], who: w[0] }), h('b', null, w[0])))),
      this.talk = h('div', { class: 'cs-talk' }, h('p', { class: 'cs-say' }, '세 사람 가운데 하나를 골라 물어보세요.'), h('div', { class: 'cs-asks' })));
    this.tick();
  }
  tick() { this.A.note.textContent = `남은 질문 ${this.left}`; this.A.note.classList.toggle('low', this.left < 2); }
  pick(i, say) {
    if (this.over) return; const { C } = this, w = C.who[i]; if (this.cur !== i) this.A.game.sfx.play('ui'); this.cur = i; this.cards.forEach((c, n) => c.classList.toggle('on', n === i));
    const done = this.asked.get(i) || new Set(), [p, asks] = this.talk.children;
    p.replaceChildren(h('b', null, w[0]), say || (done.size ? w[3 + [...done].at(-1)] : w[2]));
    p.classList.remove('pop'); void p.offsetWidth; p.classList.add('pop');
    asks.replaceChildren(...C.ask.map((t, n) => h('button', { class: 'cs-ask' + (done.has(n) ? ' did' : ''), disabled: !done.has(n) && this.left <= 0, onclick: () => this.ask(i, n) }, h('i', { html: uiIcon(done.has(n) ? 'star' : 'chat') }), t)),
      h('button', { class: 'cs-blame', onclick: () => this.blame(i) }, C.blame || '이 사람이다'));
  }
  ask(i, n) {
    const done = this.asked.get(i) || new Set(); if (!done.has(n)) { if (this.left <= 0) return; this.left--; this.tick(); }
    done.delete(n); done.add(n); this.asked.set(i, done); this.A.game.sfx.play('step'); this.pick(i, this.C.who[i][3 + n]);
  }
  blame(i) {
    const { C, A } = this, ok = i === C.ans; this.cards[i].classList.add(ok ? 'yes' : 'no');
    if (ok) A.win(C.why, { title: '실마리가 풀렸습니다' }); else A.lose(C.no[i] || '단서와 맞지 않는다.', '엉뚱한 사람이었습니다');
  }
}

// ---------------------------------------------------------------- 입씨름: 상대의 말이 어느 갈래인지 읽고 받아친다
class Debate {
  constructor(A, o) {
    this.A = A; const D = (this.D = DEBATES[o.id]); this.list = shuffle(D.L); this.i = -1; this.me = 0; this.foe = 0; this.need = 5; this.max = 3;
    A.frame('입씨름', h('div', { class: 'db-foe' }, this.pic = h('div', { class: 'db-pic' }, face({ mon: D.mon, look: D.look, who: D.who })), h('b', null, D.who), this.pips = h('div', { class: 'db-pips' }, Array.from({ length: this.need }, () => h('i')))),
      this.box = h('div', { class: 'db-say' }, h('p', null, D.open)), this.mine = h('div', { class: 'db-mine' }), h('div', { class: 'db-time' }, this.bar = h('i')),
      this.keys = h('div', { class: 'db-keys' }, SAYS.map(([t, a, s], k) => h('button', { class: 'db-key k' + k, onclick: () => this.answer(k) }, h('b', null, a), h('small', null, `${t}에는 ${s}`)))));
    this.keys.classList.add('off'); this.t = 0; this.wait = 2.6; this.note();
  }
  note() { this.A.note.textContent = '말문 ' + '●'.repeat(this.max - this.foe) + '○'.repeat(this.foe); }
  next() { const L = this.list; this.i = (this.i + 1) % L.length; this.q = L[this.i]; this.t = this.T = Math.max(5.2, 9 - this.me * 0.6); this.box.firstChild.textContent = '“' + this.q[1] + '”'; this.box.classList.remove('pop'); void this.box.offsetWidth; this.box.classList.add('pop'); this.mine.classList.remove('on'); this.keys.classList.remove('off'); this.A.game.sfx.play('nmGrunt', { gain: 0.5, rate: 1.2 }); }
  step(dt) {
    if (this.wait > 0) { if ((this.wait -= dt) <= 0) this.next(); return; }
    this.t -= dt; this.bar.style.transform = `scaleX(${clamp(this.t / this.T)})`; this.bar.classList.toggle('low', this.t < 2); if (this.t <= 0) this.answer(-1);
  }
  answer(k) {
    if (this.over || this.wait > 0) return; const q = this.q, ok = k === q[0], { sfx } = this.A.game; this.keys.classList.add('off');
    this.mine.textContent = ok ? '“' + q[2] + '”' : k < 0 ? '……(말문이 막혔다)' : ['“그, 그것참 대단하십니다…”', '“그게 그러니까… 왜 그렇습니까?”', '“시끄럽소! …아니, 제 말은…”'][k]; this.mine.className = 'db-mine on ' + (ok ? 'ok' : 'no');
    if (ok) { this.pips.children[this.me++].className = 'on'; sfx.play('clap'); buzz(18, true); this.pic.classList.remove('hit'); void this.pic.offsetWidth; this.pic.classList.add('hit'); this.A.word(['받아쳤다!', '말문이 막혔다!', '한 방 먹였다!'][this.me % 3], 'gold'); }
    else { this.foe++; this.note(); sfx.play('fail'); buzz(45); this.A.word(`${SAYS[q[0]][0]}에는 ${SAYS[q[0]][1]}!`, 'bad'); }
    this.wait = 2.9;
    if (this.me >= this.need) this.A.win(this.D.win, { title: '말로 이겼습니다', wait: 2 }); else if (this.foe >= this.max) setTimeout(() => this.A.lose(this.D.lose, '말문이 막혔습니다'), 1300);
  }
}

// ---------------------------------------------------------------- 조각 맞추기
class Mend {
  constructor(A, o) {
    this.A = A; const P = (this.P = PICTURES[o.id]), [nx, ny] = P.cut, W = Math.min(innerWidth * 0.5, 430), H = Math.min(innerHeight - 92, W * 0.66), w = H / 0.66; this.w = w; this.H = H;
    A.frame(P.name, this.board = h('div', { class: 'md-board', style: { width: w + 'px', height: H + 'px' } })); this.left = nx * ny; this.note();
    const src = canvas(w, H), k = src.k; drawPicture(src.getContext('2d'), P, w, H, k);
    // 찢긴 금: 칸의 모서리를 흔들고, 변을 들쭉날쭉하게 잇는다
    const pt = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) pt.push([(i + (i && i < nx ? rand(-0.17, 0.17) : 0)) / nx * w, (j + (j && j < ny ? rand(-0.17, 0.17) : 0)) / ny * H]);
    const tear = (a, b, flat) => { const l = [a]; if (!flat) for (let t = 1; t < 7; t++) l.push([a[0] + (b[0] - a[0]) * t / 7 + rand(-3.4, 3.4), a[1] + (b[1] - a[1]) * t / 7 + rand(-3.4, 3.4)]); l.push(b); return l; };
    const at = (i, j) => pt[j * (nx + 1) + i], hz = [], vt = [];
    for (let j = 0; j <= ny; j++) for (let i = 0; i < nx; i++) hz.push(tear(at(i, j), at(i + 1, j), !j || j === ny));
    for (let j = 0; j < ny; j++) for (let i = 0; i <= nx; i++) vt.push(tear(at(i, j), at(i, j + 1), !i || i === nx));
    const box = A.el.getBoundingClientRect(), bx = (box.width - w) / 2, by = 54 + (box.height - 54 - H) / 2; Object.assign(this.board.style, { left: bx + 'px', top: by + 'px' }); this.at = [bx, by];
    const cells = []; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) cells.push([i, j]);
    shuffle(cells).forEach(([i, j], n) => {
      const line = [...hz[j * nx + i], ...vt[j * (nx + 1) + i + 1].slice(1), ...hz[(j + 1) * nx + i].slice().reverse().slice(1), ...vt[j * (nx + 1) + i].slice().reverse().slice(1, -1)];
      const x0 = Math.min(...line.map((p) => p[0])) - 3, y0 = Math.min(...line.map((p) => p[1])) - 3, x1 = Math.max(...line.map((p) => p[0])) + 3, y1 = Math.max(...line.map((p) => p[1])) + 3, c = canvas(x1 - x0, y1 - y0, 'md-piece'), g = c.getContext('2d');
      g.scale(k, k); g.translate(-x0, -y0); g.beginPath(); line.forEach((p, m) => (m ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.save(); g.clip(); g.drawImage(src, 0, 0, w, H); g.restore(); g.lineWidth = 1.6; g.strokeStyle = 'rgba(255,252,240,.95)'; g.stroke(); g.lineWidth = 0.7; g.strokeStyle = 'rgba(90,64,40,.55)'; g.stroke();
      const side = n % 2 ? 1 : 0, rows = Math.ceil(cells.length / 4), pw = x1 - x0, ph = y1 - y0, room = bx - 12, q = Math.floor(n / 2), col = q % 2, row = Math.floor(q / 2);
      const px = clamp((side ? bx + w + 8 : 8) + col * Math.max(20, room - pw - 8) * 0.96 + rand(-4, 4), 4, box.width - pw - 4), py = clamp(by + (row + 0.5) / rows * H - ph / 2 + rand(-10, 10), 50, box.height - ph - 6);
      const e = { c, hx: bx + x0, hy: by + y0, x: px, y: py }; this.put(e); A.el.append(c); this.drag(e);
    });
  }
  note() { this.A.note.textContent = `남은 조각 ${this.left}`; }
  put(e) { e.c.style.transform = `translate(${e.x}px, ${e.y}px)`; }
  drag(e) {
    const { c } = e; let s = null;
    c.onpointerdown = (ev) => { if (e.ok || this.over) return; ev.preventDefault(); ev.stopPropagation(); try { c.setPointerCapture(ev.pointerId); } catch { /* 무시 */ } s = [ev.clientX - e.x, ev.clientY - e.y]; c.classList.add('up'); this.A.el.append(c); this.A.game.sfx.play('cloth', { gain: 0.4 }); };
    c.onpointermove = (ev) => { if (!s) return; e.x = ev.clientX - s[0]; e.y = ev.clientY - s[1]; this.put(e); };
    c.onpointerup = c.onpointercancel = () => {
      if (!s) return; s = null; c.classList.remove('up');
      if (Math.hypot(e.x - e.hx, e.y - e.hy) > Math.max(20, this.w * 0.07)) return;
      e.x = e.hx; e.y = e.hy; e.ok = true; this.put(e); c.classList.add('set'); this.A.el.insertBefore(c, this.board.nextSibling); this.left--; this.note(); this.A.game.sfx.play('stamp', { gain: 0.5 }); buzz(12);
      if (!this.left) { this.board.classList.add('done'); this.A.win(this.P.text.join(' '), { title: '모두 맞추었습니다', wait: 1.3 }); }
    };
  }
}

// ---------------------------------------------------------------- 입맛 맞추기
class Taste {
  constructor(A, o) {
    this.A = A; const D = (this.D = DISHES[o.id]); this.set = new Set(); this.left = D.tries;
    A.frame(`${josa(D.dish, '을')} 차려 드리기`, h('div', { class: 'ts-guest' }, this.pic = h('div', { class: 'ts-pic' }, face(D)), h('div', { class: 'ts-say' }, h('b', null, D.who), this.say = h('p', null, D.open), h('small', null, '“' + D.hint + '”'))),
      h('div', { class: 'ts-ing' }, this.ing = D.ing.map(([n, id], i) => h('button', { onclick: () => this.pick(i) }, h('i', { html: itemIcon(ITEMS[id] ? id : 'ssuk') }), h('span', null, n)))),
      h('div', { class: 'ts-side' }, this.log = h('div', { class: 'ts-log' }, h('small', null, '차린 상')), this.go = h('button', { class: 'btn primary', disabled: true, onclick: () => this.serve() }, '상 올리기')));
    this.note();
  }
  note() { this.A.note.textContent = `남은 상 ${this.left}`; }
  pick(i) { if (this.over) return; const { set } = this; if (set.has(i)) set.delete(i); else if (set.size < 3) set.add(i); else return; this.A.game.sfx.play('ui'); this.ing.forEach((b, n) => b.classList.toggle('on', set.has(n))); this.go.disabled = set.size !== 3; }
  serve() {
    const { D, set, A } = this; if (set.size !== 3 || this.over) return; const n = D.ans.filter((i) => set.has(i)).length; this.left--; this.note(); A.game.sfx.play('gulp'); buzz(14);
    this.log.append(h('div', null, [...set].map((i) => h('i', { html: itemIcon(D.ing[i][1]) })), h('b', { class: 'n' + n }, `${n}가지`)));
    this.pic.classList.remove('hit'); void this.pic.offsetWidth; this.pic.classList.add('hit');
    this.say.textContent = n === 3 ? D.win : n === 2 ? '오… 거의 다 왔어. 하나만 다른 것 같아.' : n === 1 ? '음. 하나는 마음에 드는데, 나머지는 아니야.' : '이건 전혀 아니야. 하나도 안 맞아!';
    set.clear(); this.ing.forEach((b) => b.classList.remove('on')); this.go.disabled = true;
    if (n === 3) A.win(D.win, { title: '바로 이 맛입니다', wait: 0.9 }); else if (!this.left) A.lose(D.lose);
  }
}

// ---------------------------------------------------------------- 창호지 그림자
class Paper {
  constructor(A, o) {
    this.A = A; const P = (this.P = PAPERS[o.id]); this.r = -1; this.miss = 0;
    const W = Math.min(innerWidth - 40, 700), H = Math.min(innerHeight - 118, 290); this.W = W; this.H = H;
    A.frame('창호지 그림자', this.door = h('div', { class: 'pp-door', style: { width: W + 'px', height: H + 'px' } }, this.c = canvas(W, H)), h('p', { class: 'pp-ask' }, P.ask)); this.g = this.c.getContext('2d');
    this.c.onpointerdown = (e) => { const b = this.c.getBoundingClientRect(); this.tap((e.clientX - b.left) / b.width * W, (e.clientY - b.top) / b.height * H); }; this.next();
  }
  note() { this.A.note.textContent = `${Math.min(this.r + 1, this.P.rounds.length)}/${this.P.rounds.length} · 헛짚음 ${this.miss}/3`; }
  next() {
    this.r++; this.note(); const n = Math.min(6, 4 + this.r), odd = Math.floor(Math.random() * n), kind = this.P.rounds[this.r]; this.t = 0; this.found = 0;
    this.men = shuffle([...Array(n).keys()]).map((s, i) => { const v = rand(16, 27) * (Math.random() < 0.5 ? -1 : 1); return { x: (s + 0.5) / n * this.W + rand(-14, 14), v, s: rand(0.88, 1.06), hat: Math.floor(rand(0, 4)), ph: rand(0, 6), odd: i === odd ? kind : '', wait: rand(1, 5), stop: 0 }; });
  }
  step(dt) {
    this.t += dt; const { g, W, H, c } = this; if (this.found) { this.found += dt; if (this.found > 1.6) { if (this.r + 1 >= this.P.rounds.length) { this.found = 0; this.A.win(this.P.win, { title: '정체를 밝혔습니다', wait: 0.1 }); return; } this.next(); } }
    g.setTransform(c.k, 0, 0, c.k, 0, 0); const fl = 0.93 + 0.05 * Math.sin(this.t * 7.3) + 0.03 * Math.sin(this.t * 17); const L = g.createRadialGradient(W / 2, H * 0.62, 10, W / 2, H * 0.6, W * 0.62); L.addColorStop(0, `rgb(255,${Math.round(226 * fl)},${Math.round(158 * fl)})`); L.addColorStop(0.55, '#e6a85c'); L.addColorStop(1, '#8a5230'); g.fillStyle = L; g.fillRect(0, 0, W, H);
    for (const m of this.men) {
      if (m.stop > 0) m.stop -= dt; else if ((m.wait -= dt) < 0) { m.wait = rand(2.4, 6); m.stop = rand(0.8, 1.8); }
      const go = m.stop > 0 ? 0 : 1; m.go = (m.go ?? 1) + (go - (m.go ?? 1)) * Math.min(1, dt * 6); m.x += m.v * dt * m.go; m.ph += dt * 5.2 * m.go; if (m.x < 26 && m.v < 0 || m.x > W - 26 && m.v > 0) m.v *= -1;
      drawShade(g, m, H, this.t, this.found && m.odd ? clamp(this.found / 0.5) : 0);
    }
    // 문살과 한지 결
    g.fillStyle = 'rgba(255,240,210,.10)'; g.fillRect(0, 0, W, H); g.fillStyle = '#4a2c1c'; const st = W / 14; for (let i = 0; i <= 14; i++) g.fillRect(i * st - 1.6, 0, 3.2, H); for (const y of [0.13, 0.18, 0.23, 0.5, 0.86]) g.fillRect(0, H * y - 1.5, W, 3); g.fillRect(W / 2 - 7, 0, 14, H); g.fillRect(0, 0, W, 7); g.fillRect(0, H - 8, W, 8); g.fillRect(0, 0, 7, H); g.fillRect(W - 7, 0, 7, H);
  }
  tap(x, y) {
    if (this.over || this.found) return; void y; let b = null, bd = 34; for (const m of this.men) { const d = Math.abs(m.x - x); if (d < bd) { bd = d; b = m; } } if (!b) return;
    if (b.odd) { this.found = 0.001; b.stop = 9; this.A.game.sfx.play('unveil'); buzz(30, true); this.A.word('찾았다!', 'gold'); }
    else { this.miss++; this.note(); b.stop = 1.4; this.A.game.sfx.play('scared'); buzz(50); this.A.word('사람이었습니다', 'bad'); if (this.miss >= 3) this.A.lose('문 앞이 소란해지자 그림자들이 모두 달아났습니다.'); }
  }
}

// ---------------------------------------------------------------- 가짜 엽전
class Scale {
  constructor(A, o) {
    this.A = A; this.n = o.coins || 9; this.left = o.tries || 3; this.bad = Math.floor(Math.random() * this.n); this.side = Array(this.n).fill(0); this.tilt = 0; this.want = 0; this.mode = 'w';
    A.frame('가짜 엽전', this.beam = h('div', { class: 'sc-scale' }, h('div', { class: 'sc-post' }), this.arm = h('div', { class: 'sc-arm' }), this.pans = [1, 2].map((s) => h('div', { class: 'sc-pan p' + s, onclick: () => this.drop(s) }, h('i'), h('div')))),
      this.tray = h('div', { class: 'sc-tray' }), h('div', { class: 'sc-side' }, this.log = h('div', { class: 'ts-log' }, h('small', null, '달아 본 것')), this.go = h('button', { class: 'btn primary', onclick: () => this.weigh() }, '달아 보기'), this.pick = h('button', { class: 'btn', onclick: () => this.accuse() }, '가짜 고르기')));
    this.coins = Array.from({ length: this.n }, (_, i) => h('button', { class: 'sc-coin', onclick: (e) => { e.stopPropagation(); this.tap(i); } }, h('i'), h('b', null, String(i + 1)))); this.lay(); this.note(); this.hint('엽전을 누르면 왼쪽 접시, 다시 누르면 오른쪽 접시로 갑니다.');
  }
  hint(t) { this.tip ||= this.A.el.appendChild(h('p', { class: 'sc-tip' })); this.tip.textContent = t; }
  note() { this.A.note.textContent = `남은 저울질 ${this.left}`; }
  lay() { this.tray.replaceChildren(...this.coins.filter((_, i) => !this.side[i])); this.pans.forEach((p, s) => p.lastChild.replaceChildren(...this.coins.filter((_, i) => this.side[i] === s + 1))); const a = this.side.filter((s) => s === 1).length, b = this.side.filter((s) => s === 2).length; this.go.disabled = this.mode === 'a' || !a || a !== b || this.left <= 0; }
  tap(i) { if (this.over || this.busy) return; if (this.mode === 'a') return this.blame(i); this.side[i] = (this.side[i] + 1) % 3; this.want = 0; this.A.game.sfx.play('coin', { gain: 0.5, rate: 0.9 + i * 0.03 }); this.lay(); }
  drop() { if (this.want) { this.want = 0; } }
  weigh() {
    if (this.busy || this.over || this.left <= 0) return; this.busy = true; this.left--; this.note(); const s = this.side[this.bad]; this.want = s === 1 ? 1 : s === 2 ? -1 : 0; this.A.game.sfx.play('creak'); this.go.disabled = true;
    const L = this.side.flatMap((v, i) => (v === 1 ? [i + 1] : [])).join(' '), R = this.side.flatMap((v, i) => (v === 2 ? [i + 1] : [])).join(' ');
    setTimeout(() => { this.busy = false; if (this.over) return; this.log.append(h('div', { class: 'sc-l' }, h('span', { class: this.want === 1 ? 'up' : '' }, L), h('b', null, this.want ? (this.want > 0 ? '가볍다' : '무겁다') : '같다'), h('span', { class: this.want === -1 ? 'up' : '' }, R))); this.hint(this.left ? '가벼운 쪽에 가짜가 있습니다. 같다면 올리지 않은 것 가운데 있습니다.' : '이제 가짜를 골라 보세요.'); this.lay(); if (!this.left) this.accuse(); }, 1250);
  }
  accuse() { if (this.over || this.busy) return; this.mode = this.mode === 'a' ? 'w' : 'a'; this.A.el.classList.toggle('blame', this.mode === 'a'); this.pick.textContent = this.mode === 'a' ? (this.left ? '더 달아 보기' : '하나를 고르세요') : '가짜 고르기'; if (this.mode === 'a') { this.side.fill(0); this.want = 0; this.hint('가짜라고 생각하는 엽전을 누르세요.'); } this.lay(); }
  blame(i) { const ok = i === this.bad; this.coins[i].classList.add(ok ? 'yes' : 'no'); this.coins[this.bad].classList.add('yes'); this.A.game.sfx.play(ok ? 'coin' : 'snap'); this.A.el.classList.remove('blame'); if (ok) this.A.win(`${i + 1}번 엽전을 깨물자 납이 드러났습니다.`, { title: '가짜를 찾았습니다' }); else this.A.lose(`가짜는 ${this.bad + 1}번이었습니다. 엽전을 다시 섞어 드립니다.`); }
  step(dt) { this.tilt += (this.want - this.tilt) * Math.min(1, dt * 3.4); const a = this.tilt * 9 + (this.busy ? Math.sin(performance.now() / 120) * 1.2 : 0); this.arm.style.transform = `rotate(${a}deg)`; const y = Math.sin(a * PI / 180) * 118; this.pans[0].style.transform = `translateY(${-y}px)`; this.pans[1].style.transform = `translateY(${y}px)`; }
  after(dt) { this.step(dt); }
  end() { this.A.el.classList.remove('blame'); }
}

// ---------------------------------------------------------------- 한붓그리기
class Stroke {
  constructor(A, o) {
    this.A = A; this.ids = o.ids; this.i = 0; const H = Math.min(innerHeight - 76, 330), W = Math.min(innerWidth - 220, H * 1.35); this.W = W; this.H = H;
    A.frame('한붓그리기', this.c = canvas(W, H, 'sk-c'), this.side = h('div', { class: 'sk-side' }, o.ids.map((k) => h('div', null, STROKES[k].name)), h('button', { class: 'btn', onclick: () => this.reset() }, '처음부터'))); this.g = this.c.getContext('2d');
    const at = (e) => { const b = this.c.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * W, (e.clientY - b.top) / b.height * H]; };
    this.c.onpointerdown = (e) => { e.preventDefault(); try { this.c.setPointerCapture(e.pointerId); } catch { /* 무시 */ } const [x, y] = at(e), n = this.near(x, y, 34); if (n < 0 || this.won) return; if (this.cur >= 0 && n !== this.cur) this.reset(); if (this.cur < 0) { this.cur = n; this.A.game.sfx.play('talOpen', { gain: 0.5 }); } this.hold = [x, y]; };
    this.c.onpointermove = (e) => { if (!this.hold || this.won) return; const [x, y] = at(e); this.hold = [x, y]; const n = this.near(x, y, 25); if (n >= 0 && n !== this.cur) this.link(n); };
    this.c.onpointerup = this.c.onpointercancel = () => { if (this.hold && this.cur >= 0 && !this.won && this.did.size) { if (this.did.size < this.S.e.length) { this.A.word('손을 떼면 처음부터입니다', 'bad'); this.A.game.sfx.play('fail'); this.reset(); } } this.hold = null; };
    this.load();
  }
  load() { this.S = STROKES[this.ids[this.i]]; const { W, H } = this, k = Math.min(W * 0.8, H * 0.84); this.P = this.S.p.map(([x, y]) => [W / 2 + (x - 50) / 100 * k * 1.12, H / 2 + (y - 50) / 100 * k]); this.won = 0; this.A.note.textContent = `${this.i + 1}/${this.ids.length} ${this.S.name}`; [...this.side.children].forEach((e, n) => e.classList.toggle('on', n === this.i)); this.reset(); }
  reset() { this.cur = -1; this.did = new Set(); this.path = []; this.hold = null; }
  near(x, y, r) { let b = -1, bd = r; this.P.forEach(([px, py], i) => { const d = Math.hypot(px - x, py - y); if (d < bd) { bd = d; b = i; } }); return b; }
  link(n) {
    const e = this.S.e.findIndex(([a, b], i) => !this.did.has(i) && ((a === this.cur && b === n) || (b === this.cur && a === n))); if (e < 0) return;
    this.did.add(e); this.path.push([this.cur, n]); this.cur = n; this.A.game.sfx.bell?.(392 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19][Math.min(8, this.did.size - 1)] / 12), 0.35); buzz(8);
    if (this.did.size === this.S.e.length) { this.won = 0.001; this.hold = null; this.A.game.sfx.play('seal'); this.A.word(this.S.name + '!', 'gold'); }
    else if (!this.S.e.some(([a, b], i) => !this.did.has(i) && (a === n || b === n))) { this.A.word('길이 막혔습니다', 'bad'); this.A.game.sfx.play('fail'); this.reset(); }
  }
  step(dt) {
    if (this.won && (this.won += dt) > 1.35) { if (++this.i >= this.ids.length) { this.i--; this.won = 1; this.A.win('붓끝에서 그림이 살아 움직이더니 종이 밖으로 걸어 나갔습니다.', { title: '모두 그렸습니다', wait: 0.2 }); return; } this.load(); }
    const { g, W, H, P } = this; g.setTransform(this.c.k, 0, 0, this.c.k, 0, 0); g.clearRect(0, 0, W, H); g.lineCap = g.lineJoin = 'round'; const w = clamp(this.won * 1.4);
    for (const [i, [a, b]] of this.S.e.entries()) { if (this.did.has(i)) continue; g.beginPath(); g.setLineDash([2, 9]); g.moveTo(...P[a]); g.lineTo(...P[b]); g.lineWidth = 4; g.strokeStyle = 'rgba(94,74,58,.42)'; g.stroke(); }
    g.setLineDash([]);
    for (const [a, b] of this.path) { for (const [lw, c] of [[13, 'rgba(24,20,30,.16)'], [8.5, w > 0.2 ? '#c2402c' : '#221c28']]) { g.beginPath(); g.moveTo(...P[a]); g.lineTo(...P[b]); g.lineWidth = lw + w * 2 * Math.sin(this.won * 9); g.strokeStyle = c; g.stroke(); } }
    if (this.hold && this.cur >= 0) { g.beginPath(); g.moveTo(...P[this.cur]); g.lineTo(...this.hold); g.lineWidth = 6; g.strokeStyle = 'rgba(34,28,40,.5)'; g.stroke(); }
    P.forEach(([x, y], i) => { const on = i === this.cur; g.beginPath(); g.arc(x, y, on ? 12 : 9, 0, PI * 2); g.fillStyle = on ? '#e2503a' : '#fffaf0'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#2b2230'; g.stroke(); });
  }
}

// ---------------------------------------------------------------- 갈림길
class Fork {
  constructor(A, o) {
    this.A = A; const F = (this.F = FORKS[o.id]); this.i = 0;
    A.frame('', h('div', { class: 'fk-pic' }, F.prop ? h('i', { class: 'fk-well' }) : face(F)), this.box = h('button', { class: 'fk-box', onclick: () => this.next() }, h('b', null, F.who), this.p = h('p', null, F.say[0]), h('small', null, '눌러서 계속')), this.opts = h('div', { class: 'fk-opts' }));
  }
  next() {
    const { F } = this; if (this.asked) return; this.A.game.sfx.play('ui'); if (++this.i < F.say.length) { this.p.textContent = F.say[this.i]; return; }
    this.asked = true; this.box.lastChild.textContent = ''; this.p.textContent = F.ask; this.opts.replaceChildren(...F.opts.map(([t], v) => h('button', { onclick: () => this.pick(v) }, t)));
  }
  pick(v) { const { F, A } = this; if (this.done) return; this.done = true; this.opts.replaceChildren(); this.box.classList.add('told'); this.p.textContent = F.opts[v][1]; this.box.lastChild.textContent = ''; A.game.sfx.play('boon'); A.win('이 선택은 이야기에 남습니다.', { v, title: F.opts[v][0], wait: 2.4 }); }
}

export const PLAYS = { case: Case, debate: Debate, mend: Mend, taste: Taste, paper: Paper, scale: Scale, stroke: Stroke, fork: Fork };

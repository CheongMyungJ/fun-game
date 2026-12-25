// 볼거리의 화면: 새로 찾았을 때의 알림, 놀이마다의 조작판(연·모래성·별종·별똥별), 고르는 판(바람·소원), 별점 풀이. 흐름은 ../sights.js 가 부른다
import './sight.css';
import { SIGHT_BY_ID, SIGHT_LANDS, sightsOf, landFound, PLAY, STARS_SAY, WISHES, WIND_TO, BELL_N, BELL_ROUNDS, CASTLE_TAPS, KITE_SEC, STAR_N } from '@shared/sights.js';
import { state, load, store } from '../state.js';
import { h } from './dom.js';
import { uiIcon } from './icons.js';
import { openPanel } from './panels.js';

const TURN = ['첫째', '둘째', '셋째', '넷째', '다섯째'];
const HOW = {
  kite: [['kite', '누르고 있으면 감기', '줄이 팽팽해집니다'], ['wind', '손을 떼면 풀기', '바람이 셀 때는 풀어 주세요'], ['target', '초록 칸에 두기', '그동안 연이 쑥쑥 올라갑니다']],
  castle: [['hand', '아무 데나 톡', '손에 쥔 모래를 얹습니다'], ['target', '밝은 칸에서 멈추기', '벗어나면 와르르 무너집니다']],
  bells: [['eye', '먼저 듣기', '종이 울린 차례를 외웁니다'], ['bell', '그대로 따라 치기', '맞히면 가락이 하나씩 길어집니다']],
  stars: [['star', '빛나는 자리로 달리기', '별이 떨어질 곳이 미리 보입니다'], ['walk', '원 안에서 기다리기', '닿는 순간 안에 있으면 받습니다']],
};
// 별자리 [점들, 이은 줄]
const SIGN = [
  [[[14, 30], [26, 22], [40, 26], [54, 20], [68, 26], [80, 18], [30, 44], [50, 46], [66, 44], [86, 32]], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 9], [1, 6], [3, 7], [4, 8]]],
  [[[50, 12], [32, 22], [68, 22], [26, 38], [74, 38], [38, 50], [62, 50], [14, 28], [86, 28]], [[0, 1], [0, 2], [1, 3], [2, 4], [3, 5], [4, 6], [5, 6], [1, 7], [2, 8]]],
  [[[10, 18], [30, 26], [50, 34], [70, 26], [90, 16], [50, 20], [56, 10], [46, 48], [42, 58]], [[0, 1], [1, 2], [2, 3], [3, 4], [2, 5], [5, 6], [2, 7], [7, 8]]],
  [[[24, 14], [34, 26], [48, 14], [36, 38], [54, 44], [70, 38], [84, 24], [90, 40]], [[0, 1], [1, 2], [1, 3], [3, 4], [4, 5], [5, 6], [6, 7], [5, 7]]],
  [[[30, 16], [70, 16], [22, 32], [78, 32], [50, 24], [32, 48], [68, 48], [50, 54]], [[0, 4], [1, 4], [0, 2], [1, 3], [2, 5], [3, 6], [5, 7], [6, 7]]],
  [[[12, 40], [28, 30], [44, 34], [60, 28], [76, 32], [88, 20], [44, 50], [62, 46]], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [2, 6], [3, 7]]],
];

export class SightHud {
  constructor(sights, game) {
    this.S = sights; this.game = game; this.el = h('div', { id: 'sight', class: 'hidden' }); game.uiRoot.append(this.el); this.card = h('button', { class: 'sg-found', onclick: () => { this.card.classList.remove('on'); openPanel('map', { tab: 'sight' }); } }); game.uiRoot.append(this.card); this.up = {};
  }
  // ---- 새 볼거리
  found(id) {
    const s = SIGHT_BY_ID[id], n = landFound(state.sg, s.land), of = sightsOf(s.land).length;
    this.card.replaceChildren(...[h('small', null, h('span', null, '볼거리를 찾았습니다'), h('em', null, `${SIGHT_LANDS[s.land].name} ${n}/${of}`)), h('b', null, s.name), h('p', null, s.text), s.act ? h('div', { class: 'sg-can' }, h('i', { html: uiIcon(PLAY[s.act].icon) }), `이곳에서는 ${PLAY[s.act].name}` + (PLAY[s.act].name.endsWith('기') ? '를 할 수 있습니다' : '을 즐길 수 있습니다')) : null].filter(Boolean));
    this.card.classList.remove('on'); void this.card.offsetWidth; this.card.classList.add('on'); clearTimeout(this._ft); this._ft = setTimeout(() => this.card.classList.remove('on'), 7600);
  }
  // ---- 판
  open(k, ...kids) { this.close(); this.k = k; this.el.className = 'sg-' + k; this.el.replaceChildren(h('button', { class: 'sg-x', 'aria-label': '그만하기', html: uiIcon('close'), onpointerdown: (e) => e.stopPropagation(), onclick: () => { this.game.sfx.play('ui'); this.S.quit(); } }), ...kids); }
  close() { this.k = ''; this.el.className = 'hidden'; this.el.replaceChildren(); this.el.onpointerdown = this.el.onpointerup = this.el.onpointercancel = null; this.up = {}; }
  word(t, cls = '') { const e = this.up.word; if (!e) return; e.textContent = t; e.className = 'sg-word ' + cls; void e.offsetWidth; e.classList.add('on'); }
  // 처음 하는 이에게만 방법을 보여 준다
  how(k, go) {
    if (load('tigerhill.sight.' + k)) { go(); return; }
    this.open('how', h('div', { class: 'sg-box' }, h('b', null, PLAY[k].name), h('div', { class: 'sg-how' }, HOW[k].map(([ic, t, s]) => h('div', null, h('i', { html: uiIcon(ic) }), h('span', null, h('strong', null, t), h('small', null, s))))), h('button', { class: 'btn primary', onclick: () => { store('tigerhill.sight.' + k, '1'); this.game.sfx.play('ui'); this.close(); go(); } }, '시작하기')));
  }

  // ---- 연: 가운데 막대가 줄의 팽팽함
  kite() {
    const u = {}; this.open('kite', h('div', { class: 'sg-top' }, u.num = h('b', null, '0'), u.unit = h('span', null, '자'), u.best = h('small', null, state.sg.b.kite ? `가장 높이 ${state.sg.b.kite}자` : ''), h('p', null, u.time = h('i'))), u.word = h('div', { class: 'sg-word' }),
      h('div', { class: 'sg-line' }, u.wind = h('div', { class: 'sg-wind' }, h('i', { html: uiIcon('wind') }), h('span', null, '')), u.bar = h('div', { class: 'sg-bar' }, u.zone = h('u'), u.pin = h('i')), h('div', { class: 'sg-ends' }, h('span', null, '느슨함'), u.tip = h('strong', null, '누르면 감기 · 떼면 풀기'), h('span', null, '팽팽함'))));
    this.up = u; u.zone.style.left = '34%'; u.zone.style.width = '36%'; const set = (v) => (e) => { e.preventDefault(); this.S.hold = v; }; this.el.onpointerdown = set(true); this.el.onpointerup = this.el.onpointercancel = set(false);
  }
  kiteTick(q) {
    const u = this.up; if (!u.num) return; u.num.textContent = Math.round(q.h); u.time.style.transform = `scaleX(${Math.max(0, 1 - q.t / KITE_SEC)})`; u.pin.style.left = q.T * 100 + '%'; u.bar.className = 'sg-bar ' + (q.zone > 0 ? 'hot' : q.zone < 0 ? 'cold' : 'good'); u.bar.style.setProperty('--sn', q.snap); const w = q.wind > 0.66 ? 2 : q.wind < 0.34 ? 0 : 1;
    if (u.w !== w) { u.w = w; u.wind.className = 'sg-wind w' + w; u.wind.lastChild.textContent = ['바람이 잦아듭니다', '바람이 붑니다', '바람이 셉니다'][w]; }
  }

  // ---- 모래성: 오가는 표시를 밝은 칸에서 멈춘다
  castle() {
    const u = {}; this.open('castle', h('div', { class: 'sg-top slim' }, h('small', null, '모래성 쌓기'), u.pips = h('div', { class: 'sg-pips' }, Array.from({ length: CASTLE_TAPS }, () => h('i')))), u.word = h('div', { class: 'sg-word' }), h('div', { class: 'sg-line' }, u.bar = h('div', { class: 'sg-bar sand' }, u.zone = h('u'), u.pin = h('i')), h('div', { class: 'sg-ends' }, h('span'), h('strong', null, '밝은 칸에서 톡'), h('span'))));
    this.up = u; this.el.onpointerdown = (e) => { e.preventDefault(); this.S.tap(); };
  }
  castleTick(q) { const u = this.up; if (!u.pin) return; u.pin.style.left = q.x * 100 + '%'; u.zone.style.left = (q.c - q.w) * 100 + '%'; u.zone.style.width = q.w * 200 + '%'; }
  pip(i, ok) { this.up.pips?.children[i]?.classList.add(ok ? 'ok' : 'no'); }

  // ---- 별종: 다섯 단추. 낮은 소리가 왼쪽
  bells() {
    const u = {}; this.open('bells', h('div', { class: 'sg-top slim' }, u.round = h('b', null, ''), u.pips = h('div', { class: 'sg-pips rnd' })), u.word = h('div', { class: 'sg-word' }), h('div', { class: 'sg-keys' }, u.keys = Array.from({ length: BELL_N }, (_, i) => h('button', { class: 'sg-key k' + i, 'aria-label': `${i + 1}번 종`, onpointerdown: (e) => { e.preventDefault(); e.stopPropagation(); this.S.strike(i); }, html: uiIcon('bell') }))));
    this.up = u;
  }
  bellRound(r, n) { const u = this.up; if (!u.round) return; u.round.textContent = `${TURN[r]} 가락`; u.pips.replaceChildren(...Array.from({ length: n }, () => h('i'))); u.pips.dataset.of = `${r + 1}/${BELL_ROUNDS}`; }
  bellTurn(mine) { this.el.classList.toggle('mine', mine); this.word(mine ? '이제 따라 치세요' : '잘 들어 보세요', mine ? 'gold' : ''); }
  key(i, cls = 'on') { const e = this.up.keys?.[i]; if (!e) return; e.classList.remove('on', 'no'); void e.offsetWidth; e.classList.add(cls); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove(cls), 380); }

  // ---- 별똥별: 조작은 그대로 두고 위쪽에 셈만 보인다
  stars() { const u = {}; this.open('stars', h('div', { class: 'sg-top slim' }, h('small', null, '별똥별 받기'), u.pips = h('div', { class: 'sg-pips star' }, Array.from({ length: STAR_N }, () => h('i', { html: uiIcon('star') })))), u.word = h('div', { class: 'sg-word' })); this.up = u; }

  // ---- 별고래: 아무 데나 누르면 그만 본다
  whale() { const u = {}; this.open('whale', u.word = h('div', { class: 'sg-word' })); this.up = u; this.word('뼈가 노래하기 시작합니다', 'gold'); this.el.onpointerdown = () => { if (this.S.play?.t > 1.5) this.S.quit(); }; }

  // ---- 바람 문: 어디로
  wind(go) {
    this.open('pick', h('div', { class: 'sg-box' }, h('b', null, '바람이 어디로 가느냐고 묻습니다'), h('div', { class: 'sg-go' }, WIND_TO.map((t) => h('button', { onclick: () => { this.game.sfx.play('ui'); this.close(); go(t.id); } }, h('i', { html: uiIcon('wind') }), h('strong', null, t.name), h('small', null, { hin: '골짜기 한가운데의 마을', peak: '산군이 사는 꼭대기 아래', floe: '동쪽 바다 끝의 물범들' }[t.id])))), h('p', null, '뛰어내리면 바람이 받아 줍니다. 날아가는 동안에는 멈출 수 없습니다.')));
  }
  // ---- 소원 나무: 내 소원 고르기와 남의 소원 읽기
  wish(list, go) {
    let pick = -1; const btn = h('button', { class: 'btn primary', disabled: true, onclick: () => { this.close(); go(pick); } }, '등에 적어 띄우기');
    const mine = WISHES.map((t, i) => h('button', { onclick: () => { pick = i; mine.forEach((e, k) => e.classList.toggle('on', k === i)); btn.disabled = false; this.game.sfx.play('ui'); } }, t));
    this.open('pick', h('div', { class: 'sg-box wide' }, h('div', { class: 'sg-two' }, h('div', null, h('b', null, '어떤 소원을 비시겠습니까?'), h('div', { class: 'sg-wishes' }, mine), btn), h('div', null, h('b', null, '나무에 걸린 소원'), h('div', { class: 'sg-hung' }, [...list].reverse().map((w) => h('p', null, h('span', null, WISHES[w.i]), h('small', null, w.n))))))));
  }
  // ---- 별점
  dial(i, first) {
    const s = STARS_SAY[i], [P, L] = SIGN[i], svg = `<svg viewBox="0 0 100 64" aria-hidden="true">${L.map(([a, b], k) => `<line x1="${P[a][0]}" y1="${P[a][1]}" x2="${P[b][0]}" y2="${P[b][1]}" style="animation-delay:${0.5 + k * 0.1}s"/>`).join('')}${P.map(([x, y], k) => `<circle cx="${x}" cy="${y}" r="${k % 3 ? 1.5 : 2.2}" style="animation-delay:${k * 0.08}s"/>`).join('')}</svg>`;
    this.open('pick', h('div', { class: 'sg-box star' }, h('small', null, '오늘의 별자리'), h('div', { class: 'sg-sign', html: svg }), h('b', null, s.name), h('p', null, s.say), h('div', { class: 'sg-gain' }, first ? `한 시간 동안 ${s.what}` : `오늘은 이미 보았습니다 · ${s.what}`), h('button', { class: 'btn', onclick: () => { this.game.sfx.play('ui'); this.S.quit(); } }, '고맙습니다')));
  }
}

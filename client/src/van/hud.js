// 수레를 모는 동안의 화면: 위에는 길 막대와 짐칸, 오른쪽 아래에는 이랴·맡기기·거적·내리기, 길에서 만난 일의 카드, 빠진 바퀴를 미는 막대
import { VAN, STOPS, GUESTS, FINDS, CARE, OX_CARE, PUSH, goodOf, condWord } from '@shared/caravan.js';
import { josa } from '@shared/josa.js';
import { landNo } from '@shared/world.js';
import { state } from '../state.js';
import { h, fmt } from '../ui/dom.js';
import { goodIcon } from '../ui/goodsicons.js';
import { mark } from '../ui/marks.js';

const S = (d) => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const PIC = {
  lead: S('<path d="M7 21c0-5 9-5 9-9.500S9 8 9 4.500M4 21l1.5-3M20 21l-1.5-3M9 4.500l-2.5 2M9 4.500l2.5 2"/>'),
  cover: S('<path d="M3 17c1-8 5-11 9-11s8 3 9 11zM3 17h18M8.5 17c0-4 1-7 3.5-11M15.5 17c0-4-1-7-3.5-11M6 2.500v1.500M12 1.500V3M18 2.500v1.5"/>'),
  down: S('<path d="M12 3v11M7.5 10L12 14.5 16.5 10M4 20h16"/>'), eye: S('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>'),
  water: S('<path d="M12 3.500c3.5 4.5 5.5 7.5 5.5 10.500a5.5 5.5 0 0 1-11 0c0-3 2-6 5.5-10.500z"/>'), hay: S('<path d="M12 21V9M12 15c-4 0-6-2-6.5-6 4 0 6.5 2 6.5 6zM12 12c3.5 0 5.5-2 6-5.5-3.5 0-6 2-6 5.500zM9 5.500L12 2l3 3.5"/>'),
  scratch: S('<path d="M6 21L15 8M13 9.500l4.5 3M15 8l-1-4M16.5 8.500l1.5-4M18 10l3-3"/>'), bell: S('<path d="M7 17V11a5 5 0 0 1 10 0v6l2 1.500H5zM10.5 21.500h3M9 3.500h6"/>'),
};
export const condColor = (c) => (c >= 95 ? '#7df0b0' : c >= 80 ? '#c2ee7a' : c >= 55 ? '#ffd95a' : c >= 30 ? '#ff9d4a' : '#ff6a55');
export class VanHud {
  constructor(root, van) {
    this.van = van; this.root = root; this.dirty = true; this.seen = ''; const q = (c) => this.el.querySelector(c);
    const act = (cls, icon, name) => h('button', { class: 'va ' + cls, 'aria-label': name }, h('i', { class: 'va-rg' }), h('span', { html: icon }), h('em', null, name));
    this.el = h('div', { class: 'vn hidden' },
      h('div', { class: 'vn-top' }, h('div', { class: 'vn-road' }, h('b', { class: 'vn-a' }), h('div', { class: 'vn-line' }, h('i'), h('span', { class: 'vn-pins' }), h('u', { class: 'vn-gh' }), h('em', { class: 'vn-ox', html: mark('ox') })), h('b', { class: 'vn-z' })), h('div', { class: 'vn-load' }), h('div', { class: 'vn-note' })),
      h('div', { class: 'vn-far hidden' }, h('span'), h('button', null, '수레로')),
      h('div', { class: 'vn-acts' }, act('go', mark('ox'), '이랴'), act('lead', PIC.lead, '맡기기'), act('cov', PIC.cover, '거적'), act('off', PIC.down, '내리기')),
      h('div', { class: 'vn-card hidden' }),
      h('div', { class: 'vn-push hidden' }, h('div', { class: 'vp-pips' }), h('div', { class: 'vp-bar' }, h('i'), h('u')), h('small', null, '표시가 가운데 들 때 미세요')), h('button', { class: 'vn-heave hidden' }, h('b', null, '영차!')));
    root.appendChild(this.el); this.q = q; const down = (el, fn) => el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); el.classList.add('down'); setTimeout(() => el.classList.remove('down'), 140); fn(e); });
    down(q('.va.go'), () => van.trot()); down(q('.va.lead'), () => van.lead()); down(q('.va.cov'), () => van.cover()); down(q('.va.off'), () => van.down()); down(q('.vn-far button'), () => van.back()); down(q('.vn-heave'), () => van.heave());
    q('.vp-bar i').style.cssText = `left:${50 - PUSH.w * 50}%;width:${PUSH.w * 100}%`; this.A = {}; for (const [k, c] of Object.entries({ fill: '.vn-line > i', ox: '.vn-ox', gh: '.vn-gh', note: '.vn-note', ring: '.va.go .va-rg', go: '.va.go', mk: '.vp-bar u' })) this.A[k] = q(c);
  }
  reset() { this.card(null); this.dirty = true; this.seen = ''; this.el.classList.add('hidden'); this.root.classList.remove('on-van', 'van-ev', 'has-van'); this.shown = undefined; this.riding = this.held_ = false; this.q('.vn-push').classList.add('hidden'); this.q('.vn-heave').classList.add('hidden'); }
  start() { this.seen = ''; this.dirty = true; }

  // 매 프레임
  tick(dt, T) {
    const on = !!T && !state.run && !state.room && landNo(state.me.z) === landNo(T.w.p[0][1]); if (on !== this.shown) { this.shown = on; this.el.classList.toggle('hidden', !on); this.root.classList.toggle('has-van', on); if (!on) { this.root.classList.remove('on-van', 'van-ev'); this.riding = this.held_ = false; } } if (!on) return;
    const V = this.van, ride = V.on, hold = !!T.ev?.hold, A = this.A; if (ride !== this.riding) { this.riding = ride; this.root.classList.toggle('on-van', ride); this.dirty = true; } if (hold !== this.held_) { this.held_ = hold; this.root.classList.toggle('van-ev', hold); }
    const key = [T.t.seed, T.i].join(); if (key !== this.seen) { this.seen = key; this._road(T); } if (this.dirty) { this.dirty = false; this._load(T); }
    const L = T.w.len, d = T.d / L, g = Math.min(1, (T.sec * VAN.par) / L); A.fill.style.width = d * 100 + '%'; A.ox.style.left = d * 100 + '%'; A.gh.style.left = g * 100 + '%';
    if ((this.nt = (this.nt || 0) - dt) <= 0) { this.nt = 0.3; const gap = Math.round(T.d - T.sec * VAN.par), left = Math.max(0, Math.round(L - T.d)); A.note.innerHTML = `${left}m 남음 <b class="${gap >= 0 ? 'ok' : 'no'}">${gap >= 0 ? '제때 닿을 수 있음' : `제때보다 ${-gap}m 늦음`}</b>`; this._far(T, ride); }
    A.ring.style.setProperty('--p', T.sta); A.go.classList.toggle('on', !!T.trot); A.go.classList.toggle('low', !T.trot && T.sta < 0.2);
    if (T.ev?.k === 'stuck') A.mk.style.left = 50 + V.mark() * 50 + '%';
  }
  _road(T) { this.q('.vn-a').textContent = STOPS[T.t.from].name; this.q('.vn-z').textContent = STOPS[T.to].name; this.q('.vn-line').classList.toggle('wild', !!T.t.wild); this.q('.vn-pins').replaceChildren(...T.E.map((e, i) => h('s', { class: i < T.i ? 'done' : '', style: { left: (e.d / T.w.len) * 100 + '%' } }))); this.dirty = true; }
  _load(T) {
    const rain = !!this.van.sky, wet = rain && !T.cover && T.load.some(([id]) => goodOf(id).k === 'w');
    this.q('.vn-load').replaceChildren(...T.load.map(([id, c]) => h('div', { class: 'vl' + (c < 30 ? ' bad' : ''), style: { '--c': condColor(c), '--p': c / 100 }, title: `${goodOf(id).name} ${condWord(c)}` }, h('i', { html: goodIcon(id) }), c < 100 ? h('b', null, c) : null))); this.wet = wet;
    for (const [c, k] of [['.va.lead', T.lead], ['.va.cov', T.cover]]) this.q(c).classList.toggle('on', !!k); this.q('.va.cov').classList.toggle('hot', wet); this.q('.va.cov em').textContent = T.cover ? '거적 걷기' : '거적'; this.q('.va.lead em').textContent = T.lead ? '직접 몰기' : '맡기기';
  }
  _far(T, ride) {
    const el = this.q('.vn-far'), a = !ride && T.ev?.k !== 'stuck' && this.van.at(), d = a ? Math.hypot(a[0] - state.me.x, a[1] - state.me.z) : 0, show = !!a && d > VAN.reach + 1 && !state.me.dead; el.classList.toggle('hidden', !show); if (show) el.firstChild.textContent = `수레까지 ${Math.round(d)}m`;
    const w = !!this.van.sky && !T.cover && T.load.some(([id]) => goodOf(id).k === 'w'); if (w !== this.wet) this.dirty = true;
  }
  hurt(i, n, kind) { requestAnimationFrame(() => { const el = this.q('.vn-load').children[i]; if (!el) return; el.classList.remove('jolt', 'wet'); void el.offsetWidth; el.classList.add(kind); if (kind !== 'wet' || n >= 3) el.appendChild(h('u', null, '-' + Math.round(n))); }); }
  credit(c) { const el = h('span', { class: 'vn-cr' }, `신용 +${c}`); this.q('.vn-top').appendChild(el); setTimeout(() => el.remove(), 1900); }

  // ---------------------------------------------------------- 만난 일
  card(e, again = false) {
    const box = this.q('.vn-card'); if (!e || e.k === 'stuck') { box.classList.add('hidden'); if (!e) { this.q('.vn-push').classList.add('hidden'); this.q('.vn-heave').classList.add('hidden'); } return; }
    const V = this.van, ans = (k, text, sub, icon, cls = '') => h('button', { class: 'vc-b ' + cls, onpointerdown: (x) => { x.preventDefault(); x.stopPropagation(); V.answer(k); } }, icon ? h('i', { html: icon }) : null, h('span', null, h('b', null, text), sub ? h('small', null, sub) : null)), peek = (hint) => h('button', { class: 'vc-b eye', onpointerdown: (x) => { x.preventDefault(); x.stopPropagation(); V.game.sfx.play('ui'); e.peek = 1; this.card(e); } }, h('i', { html: PIC.eye }), h('span', null, h('b', null, '살펴보기')), hint);
    let who = '', say = '', note = '', bs = [];
    if (e.k === 'guest') { const G = GUESTS[e.v]; who = G.name; say = `“${G.say}”`; note = e.peek ? G.hint : ''; bs = [ans(0, '태워 준다'), ans(1, '지나친다', '', '', 'off')]; if (!e.peek) bs.push(peek()); }
    else if (e.k === 'find') { const F = FINDS[e.v]; who = '떨어진 보따리'; say = F.say; note = e.peek ? F.hint : ''; bs = [ans(0, '싣고 간다'), ans(1, '두고 간다', '', '', 'off')]; if (!e.peek) bs.push(peek()); }
    else if (e.a) { who = '도깨비 수수께끼'; say = e.q; note = '틀리면 수레를 한바탕 흔듭니다'; bs = e.a.map((t, i) => ans(i, t)); }
    else if (e.k === 'toll') { who = '길세 받는 도깨비'; say = '“여긴 우리 길이다! 그냥은 못 지나간다.”'; bs = [ans(0, '길세를 낸다', `${fmt(e.c)}냥`), ans(1, '수수께끼로 하자', '맞히면 신용 +3'), ans(2, '혼내 준다', '도깨비 셋', '', 'off')]; }
    else if (e.k === 'ox') { const n = state.van.name; who = `${josa(n, '이')} 멈춰 섰습니다`; say = CARE[OX_CARE[e.v]].sign; note = e.no ? '그게 아니라는 듯 고개를 젓습니다. 몸짓을 다시 보세요.' : '무엇을 해 줄까요?'; bs = OX_CARE.map((k, i) => ans(i, CARE[k].name, '', PIC[k])); }
    box.replaceChildren(h('div', { class: 'vc-in' }, h('b', { class: 'vc-who' }, who), h('p', null, say), note ? h('em', { class: e.no || e.peek ? 'hot' : '' }, note) : null), h('div', { class: 'vc-bs n' + bs.length }, bs)); box.classList.remove('hidden'); if (again) { box.classList.remove('no'); void box.offsetWidth; box.classList.add('no'); }
  }

  // ---------------------------------------------------------- 영차
  push(e) { this.q('.vn-push').classList.remove('hidden'); this.q('.vn-heave').classList.remove('hidden'); this._pips(e); }
  _pips(e) { this.q('.vp-pips').replaceChildren(...Array.from({ length: e.of }, (_, i) => h('i', { class: i < e.n ? 'on' : '' }))); }
  held(m) { const el = this.q('.vp-bar'); const s = h('s', { style: { left: 50 + m * 50 + '%' } }); el.appendChild(s); setTimeout(() => s.remove(), 420); }
  pushed(m) { const el = this.q('.vn-push'); el.classList.remove('ok', 'no'); void el.offsetWidth; el.classList.add(m.ok ? 'ok' : 'no'); this._pips(m); if (m.n >= m.of) { el.classList.add('hidden'); this.q('.vn-heave').classList.add('hidden'); } }
}

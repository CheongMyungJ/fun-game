// 비무의 위쪽 화면: 짝을 찾는 알림, 겨루기 전의 소개, 두 사람의 체력과 흥, 판을 알리는 큰 글씨. 흐름은 arena/index.js 가 부른다
import './bimu.css';
import { BIMU, TIERS, LAUREL, tierNo } from '@shared/bimu.js';
import { CLASSES } from '@shared/classes.js';
import { STAMINA_MAX } from '@shared/constants.js';
import { state, serverNow } from '../state.js';
import { net } from '../net.js';
import { h, fmt } from './dom.js';
import { mark } from './marks.js';
import { playerPic } from './portrait.js';
import { openPanel } from './panels.js';

// 급수의 표식: 어사화 가지. 급이 오를수록 꽃이 늘고, 전시는 꽃 다섯에 금빛 테
const SPOT = [[], [[24, 22, 9]], [[17, 25, 7.4], [31, 19, 7.4]], [[24, 14, 6.6], [15, 27, 6.6], [33, 27, 6.6]], [[24, 24, 6.2], [24, 11, 5.6], [36, 21, 5.6], [31, 35, 5.6], [17, 35, 5.6], [12, 21, 5.6]]];
const bloom = (x, y, r, c) => `<g transform="translate(${x} ${y})">${[0, 1, 2, 3, 4].map((i) => { const a = (i / 5) * Math.PI * 2 - Math.PI / 2; return `<circle cx="${(Math.cos(a) * r * 0.5).toFixed(1)}" cy="${(Math.sin(a) * r * 0.5).toFixed(1)}" r="${(r * 0.46).toFixed(1)}" fill="${c}"/>`; }).join('')}<circle r="${(r * 0.26).toFixed(1)}" fill="#fff6d8"/></g>`;
export function tierMark(t) {
  const T = TIERS[t], c = T.c, stem = t ? `<path d="M24 45C21 36 27 31 ${SPOT[t][0][0]} ${SPOT[t][0][1]}" fill="none" stroke="#4fa078" stroke-width="2.200" stroke-linecap="round"/>` : '';
  return `<svg viewBox="0 0 48 48" class="tm"><circle cx="24" cy="24" r="22.500" fill="#1d2744" stroke="${c}" stroke-width="${t === 4 ? 2.6 : 1.8}"/>${t === 4 ? '<circle cx="24" cy="24" r="19.600" fill="none" stroke="#ffd98a" stroke-width="0.900" stroke-dasharray="2.500 2.500"/>' : ''}${stem}${t ? SPOT[t].map(([x, y, r]) => bloom(x, y, r, c)).join('') : `<path d="M15 24h18" stroke="${c}" stroke-width="3" stroke-linecap="round" opacity=".7"/>`}</svg>`;
}
export const tierChip = (r) => { const t = tierNo(r); return h('span', { class: 'bm-tier', style: { '--tc': TIERS[t].c } }, h('i', { html: tierMark(t) }), h('b', null, TIERS[t].name), h('em', null, fmt(r))); };
export const laurelTag = (n) => (LAUREL[n - 1] ? h('span', { class: 'bm-lau l' + n }, LAUREL[n - 1].name) : null);
const KIND = ['', '본뜬 상대', '비무장을 지키는 이'];

export class BimuHud {
  constructor(game) {
    this.game = game;
    const side = (k) => h('div', { class: 'bm-side ' + k }, h('div', { class: 'bm-pic' }), h('div', { class: 'bm-info' },
      h('div', { class: 'bm-name' }, h('b'), h('span', { class: 'bm-pips' }, h('i'), h('i'))),
      h('div', { class: 'bm-hp' }, h('u'), h('i'), h('span')), k === 'me' ? h('div', { class: 'bm-mp' }, h('i')) : null, k === 'me' ? h('div', { class: 'bm-sta' }, h('i')) : null,
      h('div', { class: 'bm-heung' }, h('em', null, '흥'), h('div', null, h('i')))));
    this.me = side('me'); this.foe = side('foe'); this.clock = h('div', { class: 'bm-clock' }, h('b'), h('small'));
    this.top = h('div', { class: 'bm-top' }, this.me, this.clock, this.foe);
    this.call = h('div', { class: 'bm-call' }); this.cards = h('div', { class: 'bm-cards' });
    this.quit = h('button', { class: 'bm-quit', onclick: () => { game.sfx.play('ui'); game.input.reset(); openPanel('bimuQuit'); } }, '물러나기');
    this.el = h('div', { class: 'bm hidden' }, this.top, this.call, this.cards, this.quit); this.q = h('div', { class: 'bm-q hidden' });
    game.hud.el.append(this.el, this.q); this.lag = [1, 1];
  }
  on(m) {
    if (m.s === 'q') this.queue(state.bimuQ); else if (m.s === 'qx' || m.s === 'in') this.queue(null);
    const r = state.run; if (!r?.bimu) return;
    if (m.s === 'round') { this.cards.classList.remove('on'); this.el.classList.add('play'); this.phase('ready'); this.big(['첫째 판', '둘째 판', '마지막 판'][m.no - 1], m.no === 1 ? '세 판 가운데 두 판을 먼저 이기면 됩니다' : ''); this.pips(); this.lag = [1, 1]; this.game.hud.endCombo(); }
    else if (m.s === 'go') { this.phase('fight'); this.big('겨루어라!', '', 'go'); }
    else if (m.s === 'up') { this.phase('rest'); this.pips(m.win); const won = m.win === state.me.id; this.after(m.why === 'ko' ? 900 : 500, () => this.big(m.over ? (won ? '이겼다!' : '졌다…') : won ? '한 판 땄다!' : '한 판 내줬다', m.why === 'time' ? '시간이 다 되어 남은 체력으로 가렸습니다' : m.why === 'left' ? '상대가 물러났습니다' : m.over ? `${r.sc[r.i]} 대 ${r.sc[r.i ^ 1]}` : '', won ? 'win' : 'lose')); }
    else if (m.s === 'cry' && m.k === 'hot') { const el = m.id === state.me.id ? this.me : this.foe; el.classList.remove('hotin'); void el.offsetWidth; el.classList.add('hotin'); if (m.id === state.me.id) this.big('흥바람!', '힘이 솟고 숨이 가쁘지 않습니다', 'hot'); }
  }
  phase(p) { this.el.dataset.p = p; }
  after(ms, fn) { clearTimeout(this._at); this._at = setTimeout(() => { if (state.run?.bimu) fn(); }, ms); }
  big(t, sub = '', kind = '') { const e = this.call; e.className = 'bm-call ' + kind; e.replaceChildren(...[h('b', null, t), sub && h('span', null, sub)].filter(Boolean)); void e.offsetWidth; e.classList.add('on'); clearTimeout(this._bt); this._bt = setTimeout(() => e.classList.remove('on'), kind === 'hot' ? 1300 : 1900); }
  pips(win) { const r = state.run; [[this.me, r.i], [this.foe, r.i ^ 1]].forEach(([el, i]) => { [...el.querySelectorAll('.bm-pips i')].forEach((p, n) => p.classList.toggle('on', n < r.sc[i])); if (win) el.classList.toggle('took', r.ids[i] === win); }); }

  // ---------------------------------------------------------------- 짝을 찾는 동안
  queue(q) {
    this.wait = q; this.q.classList.toggle('hidden', !q); if (!q) return; this.qFrom = serverNow();
    this.q.replaceChildren(h('i', { class: 'bm-spin', html: mark('g_bimu') }), h('div', null, h('b', null, '상대를 찾는 중'), h('small', null, q.some ? '실력이 비슷한 사람을 찾습니다' : '지금 겨룰 사람이 없어 본뜬 상대를 부릅니다')), h('button', { class: 'btn small', onclick: () => net.send({ t: 'bimu', a: 'cancel' }) }, '그만두기'));
  }

  // ---------------------------------------------------------------- 소개
  open(m) {
    const g = this.game, me = state.me, f = m.foe, cls = (c) => CLASSES[c].name, E = g.ents; document.body.classList.add('in-bimu'); this.el.classList.remove('hidden', 'play'); this.call.classList.remove('on'); this.phase('intro');
    const lk = f.lk || '', col = ['var(--hong)', 'var(--cheong)'];
    this.me.style.setProperty('--c', col[m.i]); this.foe.style.setProperty('--c', col[m.i ^ 1]); this.me.classList.remove('took', 'hot'); this.foe.classList.remove('took', 'hot');
    const put = (el, name, pic) => { el.querySelector('.bm-name b').textContent = name; el.querySelector('.bm-pic').replaceChildren(pic); };
    put(this.me, me.name, playerPic(me.classId, E.me.look, me.name)); put(this.foe, f.n, playerPic(f.c, lk, f.n)); this.pips();
    const card = (k, i, kids) => h('div', { class: 'bm-card ' + k, style: { '--c': col[i] } }, kids);
    this.cards.replaceChildren(
      card('me', m.i, [h('small', null, cls(me.classId)), h('h3', null, me.name), tierChip(m.me.r), h('p', { class: 'bm-rec' }, `${m.w}승 ${m.l}패`)]),
      card('foe', m.i ^ 1, [h('small', null, [f.k === 1 ? '본뜬 상대' : f.title || '', cls(f.c)].filter(Boolean).join(' · ')), h('h3', null, f.n), tierChip(f.r), f.h.length ? h('ul', null, h('li', { class: 'hd' }, f.k === 1 ? '그 사람의 버릇' : '버릇'), f.h.map((l) => h('li', null, l))) : h('p', { class: 'bm-rec' }, '처음 보는 솜씨다')]),
      h('div', { class: 'bm-vs' }, h('b', null, '비무')));
    this.cards.className = 'bm-cards on'; this.shownAt = m.at;
  }
  close() { document.body.classList.remove('in-bimu'); this.el.classList.add('hidden'); this.cards.className = 'bm-cards'; clearTimeout(this._at); }

  // ---------------------------------------------------------------- 매 프레임
  tick(now) {
    if (this.wait) { const s = Math.floor((now - this.qFrom) / 1000); if (s !== this._qs) { this._qs = s; const b = this.q.querySelector('b'); if (b) b.textContent = `상대를 찾는 중 ${s}초`; } }
    const r = state.run; if (!r?.bimu) return; const me = state.me, fe = this.game.ents.get(r.foe.id);
    if (r.phase === 'intro') { const left = (r.at - now) / 1000; this.cards.classList.toggle('c1', left < BIMU.intro - 0.55); this.cards.classList.toggle('c2', left < BIMU.intro - 2.5); this.cards.classList.toggle('c3', left < BIMU.intro - 3.85); return; }
    const hp = [Math.max(0, me.hp / me.mhp), fe ? Math.max(0, fe.hp / fe.mhp) : 0];
    [this.me, this.foe].forEach((el, k) => {
      const i = k ? r.i ^ 1 : r.i, w = hp[k]; this.lag[k] = w > this.lag[k] ? w : this.lag[k] + (w - this.lag[k]) * 0.045; const H = el.querySelector('.bm-hp'); this._w(H.children[1], w); this._w(H.children[0], this.lag[k]); H.classList.toggle('low', w < 0.3 && w > 0);
      const t = String(Math.ceil(k ? fe?.hp || 0 : me.hp)); if (H.dataset.n !== t) { H.dataset.n = t; H.lastChild.textContent = fmt(+t); }
      const hot = r.hot[i] > now, v = hot ? (r.hot[i] - now) / 7000 : (r.v[i] || 0) / 100; el.classList.toggle('hot', hot); this._w(el.querySelector('.bm-heung i'), Math.min(1, v));
    });
    this._w(this.me.querySelector('.bm-mp i'), me.mp / me.mmp); this._w(this.me.querySelector('.bm-sta i'), me.sta / STAMINA_MAX);
    const at = r.phase === 'fight' ? r.until : r.phase === 'ready' ? r.at : 0, s = at ? Math.max(0, Math.ceil((at - now) / 1000)) : r.phase === 'fight' ? 0 : null, txt = s === null ? '' : String(s); if (txt !== this._cs) { this._cs = txt; this.clock.firstChild.textContent = txt; }
    this.clock.classList.toggle('hurry', r.phase === 'fight' && s <= 10); const no = `${r.no}째 판`.replace('1째', '첫째').replace('2째', '둘째').replace('3째', '마지막'); if (no !== this._no) { this._no = no; this.clock.lastChild.textContent = no; }
  }
  _w(el, v) { const w = Math.round(Math.max(0, Math.min(1, v)) * 1000) / 10; if (el._w !== w) { el._w = w; el.style.width = w + '%'; } }
  nosta() { const b = this.me.querySelector('.bm-sta'); b.classList.remove('flash'); void b.offsetWidth; b.classList.add('flash'); }
}
export { KIND as FOE_KIND };

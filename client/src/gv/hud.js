// 문파 마을의 화면 표시: 왼쪽 위 상자, 야습 때의 당산나무·문·팥, 놓을 것 고르기, 터다지기 박자, 허수아비로 재는 시간
import { BLD, RANKS_V, RAID, LANES, SLOTS, GEAR_V, GEAR_UP, upCost, BEATS, SONG, beatAt, beatJudge, beatWork, doneOf, rankOfVil, nightOf, toVil } from '@shared/gvil.js';
import { state, serverNow } from '../state.js';
import { net } from '../net.js';
import { h, fmt } from '../ui/dom.js';
import { mark } from '../ui/marks.js';
import { openPanel } from '../ui/panels.js';
import { buzz } from '../impact.js';
import { markSvg } from './emblem.js';

const S = (d) => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const GV_PIC = {
  rope: S('<path d="M2.500 7.500c3.200 3 6.300 3 9.500 1.200 3.200 1.800 6.300 1.800 9.500-1.200"/><path d="M6.500 9.800v5.400l2-1.200v4M12 9v5.400l2-1.200v4M17.500 9.800v5.400l-2-1.200v4" stroke-width="1.700"/>'),
  fire: S('<path d="M12 3c1 3.500 5 5 5 9.500a5 5 0 0 1-10 0c0-2 1-3 2-4 .3 1.500 1 2 1.700 2.200C10.500 8 11 5.500 12 3z"/><path d="M5 20.500l14-2M5 18.500l14 2"/>'),
  doll: S('<circle cx="12" cy="7" r="2.700"/><path d="M5.500 6h13M9 4.200L12 1.500l3 2.700M3.500 12.500h17M9 12.500L7.800 19h8.400L15 12.500M12 19v3"/>'),
  bow: S('<path d="M3 11C6 5.500 18 5.500 21 11M3 11l9 4 9-4M12 4v17M9.500 6.500L12 3.500l2.500 3M9 21h6"/>'),
  bean: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><g fill="#c0392e" stroke="#7a1c18" stroke-width="1"><ellipse cx="8" cy="9" rx="5" ry="3.800" transform="rotate(-24 8 9)"/><ellipse cx="16" cy="12" rx="5" ry="3.800" transform="rotate(28 16 12)"/><ellipse cx="9.500" cy="17" rx="5" ry="3.800" transform="rotate(8 9.500 17)"/></g><path d="M5.500 8.300l3-1M14.500 10l2.800 1.200M7 16.500l3-.2" stroke="#ffd9cc" stroke-width="1.300" stroke-linecap="round"/></svg>',
  tree: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M10.500 21c.6-3 .6-5 .3-8h2.400c-.3 3-.3 5 .3 8z" fill="#9a6a44"/><path d="M12 2c3 0 4.500 1.700 4.800 3.400 2.200.3 3.700 1.900 3.700 4 0 2.700-2.200 4.300-4.700 4.300H8.200c-2.500 0-4.700-1.600-4.700-4.300 0-2.100 1.500-3.700 3.700-4C7.500 3.700 9 2 12 2z" fill="#69b35c"/><path d="M6.500 9.500c1.500 1.200 9 1.200 11 0" stroke="#fff6dc" stroke-width="1.400" fill="none"/></svg>',
};
const JUDGE = [['어긋났다', 'no'], ['좋다!', 'ok'], ['얼씨구!', 'fine']], WAY = { w: '서', e: '동', n: '북' };
const left = (t) => Math.max(0, Math.ceil((t - serverNow()) / 1000)), mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export class VilHud {
  constructor(vil, root) {
    this.v = vil; this.root = root; this.slot = -1; this.sum = 0; this.done = new Set(); this.key = '';
    this.bar = h('div', { class: 'gvr hidden' },
      h('div', { class: 'gvr-hp' }, h('i', { html: GV_PIC.tree }), h('div', { class: 'gvr-line' }, h('b'), h('u')), h('em')),
      h('div', { class: 'gvr-row' }, h('span', { class: 'gvr-bean' }), h('span', { class: 'gvr-gates' }), h('span', { class: 'gvr-left' })));
    this.roar = h('button', { class: 'gvr-roar hidden', 'aria-label': '범 부르기' }, h('i', { html: mark('tiger') }), h('b', null, '범 부르기'), h('em'));
    this.picker = h('div', { class: 'gvp hidden' }); this.beat = h('div', { class: 'gvb hidden' }); this.spar = h('div', { class: 'gvs hidden' });
    root.append(this.bar, this.roar, this.picker, this.beat, this.spar);
    this.roar.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (this.roar.classList.contains('off')) return; net.send({ t: 'gv', a: 'roar' }); });
    this.picker.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); const b = e.target.closest('button'); if (!b) return; if (b.dataset.k) { if (b.classList.contains('off')) return; net.send({ t: 'gv', a: 'gear', i: this.slot, k: b.dataset.k }); } this.pick(-1); });
    this.beat.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this._tap(); });
    addEventListener('keydown', (e) => { if (e.code === 'Space' && !this.beat.classList.contains('hidden')) { e.preventDefault(); this._tap(); } });
  }
  clear() { this.pick(-1); for (const e of [this.bar, this.roar, this.beat, this.spar]) e.classList.add('hidden'); this.root.classList.remove('in-gvraid', 'in-gvbeat'); this.key = ''; }
  on(m) {
    if (m.s === 'out' || m.s === 'in') this.clear(); if (m.s === 'end' || m.s === 'calm') this.pick(-1);
    if (m.s === 'geared' && m.i === this.slot) this.pick(-1);
    if (m.s === 'beat') this._beatOn(m); else if (m.s === 'beatEnd') this._beatOff(m); else if (m.s === 'bh' && m.id === state.me.id) this._judged(m); else if (m.s === 'spar') this._spar(m);
    if (m.s === 'hh' && !m.late) { this.bar.classList.remove('hurt'); void this.bar.offsetWidth; this.bar.classList.add('hurt'); }
    if (['raid', 'rd', 'gh', 'hh', 'fixed', 'end', 'calm', 'roar', 'geared'].includes(m.s)) this._draw();
  }
  late() { if (this.told) return; this.told = true; this.v.game.hud.toast('밤이 너무 깊었습니다. 당산나무가 시들기 전에 남은 요괴를 물리치세요.', 'warn'); setTimeout(() => { this.told = false; }, 12000); }

  // ---------------------------------------------------------- 왼쪽 위 상자
  box(r, el) {
    if (el.dataset.k !== 'gv') { el.dataset.k = 'gv'; el.style.removeProperty('--rc'); el.innerHTML = '<div class="run-top"><i class="gv-em"></i><b></b><span class="run-time"></span><button class="run-quit">나가기</button></div><div class="run-what"></div><div class="gv-work"><u><i></i></u><span></span></div>'; }
    const [top, what, work] = el.children, V = r.v, R = r.raid, on = V.on; const code = V.em.join(); if (top.children[0].dataset.e !== code) { top.children[0].dataset.e = code; top.children[0].innerHTML = markSvg(V.em, { rx: 6 }); }
    top.children[1].textContent = R ? `${R.st}째 밤` : V.n;
    what.textContent = !R ? `${RANKS_V[rankOfVil(V)]} · 지금 ${r.who.length}명${r.guest ? ' · 손님' : ''}` : R.end ? (R.end.won ? '막아 냈습니다' : '막지 못했습니다') : R.ask ? (R.out ? '문파 사람들을 기다립니다' : '곧 밤이 내립니다') : r.st === 'prep' ? '자리마다 팥을 써서 막을 채비를 하세요' : r.st === 'rest' ? `${R.w}째 물결을 기다립니다` : `${R.w} / ${R.ws}째 물결 · 남은 요괴 ${R.left}`;
    work.classList.toggle('hidden', !!R || !on); if (on && !R) { const k = doneOf(on); work.querySelector('i').style.width = k * 100 + '%'; work.querySelector('span').textContent = `${BLD[on.id].name} ${Math.floor(k * 100)}%`; }
  }
  time(r) { const R = r.raid; if (!R || R.end) return ''; const t = left(R.until); return r.st === 'wave' && t <= 0 ? '' : mmss(t); }

  // ---------------------------------------------------------- 야습
  _draw() {
    const r = this.v.run, R = r?.raid, on = !!R && !R.ask && !R.end; this.bar.classList.toggle('hidden', !on); this.root.classList.toggle('in-gvraid', !!R); this.roar.classList.toggle('hidden', !on || !(R.roar > 0)); if (!on) return;
    const [hp, row] = this.bar.children, k = Math.max(0, R.hp / R.max); hp.children[1].children[0].style.width = hp.children[1].children[1].style.width = k * 100 + '%'; hp.children[2].textContent = `${Math.ceil(R.hp)}`; this.bar.classList.toggle('low', k < 0.35);
    row.children[0].innerHTML = `${GV_PIC.bean}<b>${R.beans}</b>`;
    row.children[1].innerHTML = R.lanes.map((l) => { const p = R.gates[l], next = r.st !== 'wave' && R.next?.includes(l); return `<span class="g${next ? ' next' : ''}${p === 0 ? ' down' : p !== undefined && p < 40 ? ' bad' : ''}">${WAY[l]}${p === undefined ? '' : p === 0 ? '<b>무너짐</b>' : `<b>${p}</b>`}</span>`; }).join('');
    row.children[2].textContent = r.st === 'wave' ? `${R.w}/${R.ws} · ${R.left}마리` : `다음 ${left(R.until)}초`;
    this.roar.classList.toggle('off', r.st !== 'wave'); this.roar.children[2].textContent = R.roar > 1 ? `×${R.roar}` : ''; if (this.slot >= 0) this._cards();
  }
  // 팥 자리에서 무엇을 놓을까
  pick(i) { this.slot = i; this.root.classList.toggle('gv-pick', i >= 0); this.picker.classList.toggle('hidden', i < 0); if (i >= 0) { this.v.game.sfx.play('ui'); this.v.game.player.attackHeld = false; this._cards(); } }
  _cards() {
    const R = this.v.raid; if (!R || R.ask) return this.pick(-1); const has = R.gear[this.slot], lv = R.gl?.[this.slot] || 0, key = [this.slot, R.beans, R.gear.join(), lv].join(); if (this.pk === key && this.picker.firstChild) return; this.pk = key; if (has && lv >= GEAR_UP.max) return this.pick(-1);
    this.picker.classList.toggle('one', !!has); const card = (k, cost, desc, name) => `<button data-k="${k}" class="${R.beans < cost ? 'off' : ''}"><i>${GV_PIC[k]}</i><b>${name}</b><small>${desc}</small><em>${GV_PIC.bean}${cost}</em></button>`;
    this.picker.innerHTML = `<p>${LANES[SLOTS[this.slot][2]].name}${has ? '' : '에 놓기'} <span>${GV_PIC.bean}${R.beans}</span></p><div>${has ? card(has, upCost(has, lv), GEAR_UP.desc[has], `${GEAR_V[has].name} 덧대기 ${lv}/${GEAR_UP.max - 1}`) : Object.entries(GEAR_V).map(([k, G]) => card(k, G.cost, G.desc, G.name)).join('')}<button class="x" aria-label="닫기">${mark('close')}</button></div>`;
  }

  // ---------------------------------------------------------- 터다지기: 줄어드는 고리가 테두리에 겹칠 때 누른다
  _beatOn(m) {
    if (!m.who.includes(state.me.id)) return; if (!this.beat.classList.contains('hidden')) { this.beat.querySelector('.gvb-n').textContent = `${m.who.length}명이 줄을 잡았습니다`; return; }
    this.sum = 0; this.done.clear(); this.beat.innerHTML = `<div class="gvb-song"><p></p><b></b><small class="gvb-n">${m.who.length}명이 줄을 잡았습니다</small></div><div class="gvb-pad"><s></s><s></s><i></i><b>영차</b></div><div class="gvb-pips">${'<i></i>'.repeat(BEATS.n)}</div><div class="gvb-j"></div>`; this.beat.classList.remove('hidden'); this.root.classList.add('in-gvbeat');
    const q = (c) => this.beat.querySelector(c); this.B = { lead: q('.gvb-song p'), ans: q('.gvb-song b'), rings: [...this.beat.querySelectorAll('.gvb-pad s')], pad: q('.gvb-pad'), word: q('.gvb-pad b'), pips: [...q('.gvb-pips').children], j: q('.gvb-j'), i: -2 };
  }
  _tap() {
    const b = this.v.run?.beat, B = this.B; if (!b || !B) return; const t = serverNow() - b.at; let i = Math.round((t - BEATS.first) / BEATS.gap); B.pad.classList.remove('tap'); void B.pad.offsetWidth; B.pad.classList.add('tap'); if (i < 0 || i >= BEATS.n || this.done.has(i)) return;
    const o = Math.round(t - beatAt(i)); if (Math.abs(o) > BEATS.gap * 0.45) return; this.done.add(i); this._mark(i, beatJudge(o)); net.send({ t: 'gv', a: 'hit', i, o });
  }
  _mark(i, q) { const B = this.B; B.pips[i].className = JUDGE[q][1]; B.j.textContent = JUDGE[q][0]; B.j.className = 'gvb-j ' + JUDGE[q][1]; void B.j.offsetWidth; B.j.classList.add('show'); this.v.game.sfx.play(q > 1 ? 'nmPerfect' : q ? 'ok' : 'miss', { gain: 0.7 }); if (q > 1) buzz(18); }
  _judged(m) { this.sum += m.q; }
  _beatOff(m) {
    if (this.beat.classList.contains('hidden')) return; const me = m.list.find((q) => q[0] === state.me.id); this.root.classList.remove('in-gvbeat'); this.B = null; if (!me) { this.beat.classList.add('hidden'); return; }
    const top = m.list.length > 1 ? [...m.list].sort((a, b) => b[2] - a[2])[0] : null; this.beat.innerHTML = `<div class="gvb-end"><b>${me[2] >= 14 ? '땅이 돌처럼 단단합니다' : me[2] >= 10 ? '터가 단단해졌습니다' : me[2] >= 5 ? '터를 다졌습니다' : '박자가 흩어졌습니다'}</b><span>${me[2]} / ${BEATS.n * 2}점${me[3] ? ` · 일손 ${me[3]}${m.crew > 1 && me[2] >= 5 ? ' (함께 +1)' : ''} · 공로 +${me[4]}` : ` · 오늘은 품으로 치는 ${BEATS.day}번을 다 했습니다`}</span>${top && top[0] !== me[0] ? '<small>가장 잘 맞춘 사람 </small>' : ''}</div>`; if (top && top[0] !== me[0]) this.beat.querySelector('small').textContent += top[1];
    clearTimeout(this.bT); this.bT = setTimeout(() => this.beat.classList.add('hidden'), 3200);
  }
  _beating() {
    const b = this.v.run?.beat, B = this.B; if (!b || !B) return; const t = serverNow() - b.at, n = Math.floor((t - BEATS.first) / BEATS.gap + 1);       // n: 다가오는 박자
    if (t < 0) { B.lead.textContent = '줄을 꼭 잡으세요'; B.ans.textContent = `${Math.ceil(-t / 1000)}`; } else { const i = Math.max(0, Math.min(BEATS.n - 1, n)), [a, c] = SONG[Math.floor(i / 2) % SONG.length]; B.lead.textContent = a; B.ans.textContent = c; B.lead.classList.toggle('on', i % 2 === 0); B.ans.classList.toggle('on', i % 2 === 1); }
    B.rings.forEach((el, j) => { const i = n + j, u = (beatAt(i) - t) / BEATS.gap, show = i >= 0 && i < BEATS.n && !this.done.has(i) && u < 1.7; el.style.opacity = show ? Math.min(1, (1.7 - u) * 1.6) : 0; if (show) el.style.transform = `scale(${1 + Math.max(0, u) * 1.5})`; });
    { const i = Math.round((t - BEATS.first) / BEATS.gap), near = i >= 0 && i < BEATS.n && !this.done.has(i) && Math.abs(t - beatAt(i)) < BEATS.fine; B.pad.classList.toggle('now', near); }
    for (let i = 0; i < BEATS.n; i++) if (!this.done.has(i) && t > beatAt(i) + BEATS.gap * 0.45) { this.done.add(i); this._mark(i, 0); }
    void beatWork;
  }

  // ---------------------------------------------------------- 허수아비
  _spar(m) { const el = this.spar; clearTimeout(this.sT); if (m.on) { this.sp = m.until; el.innerHTML = '<b>솜씨 재는 중</b><u><i></i></u><span></span>'; el.className = 'gvs'; return; } this.sp = 0; el.innerHTML = `<b>1초에 ${fmt(m.d)}</b><span>${m.rank ? `이번 주 ${m.rank}째 · 새 기록!` : m.best ? `이번 주 내 기록 ${fmt(m.best)}` : '열다섯 초 동안 친 것을 쟀습니다'}</span>`; el.className = 'gvs end' + (m.rank ? ' rec' : ''); this.v.game.sfx.play(m.rank ? 'clear' : 'ok'); this.sT = setTimeout(() => el.classList.add('hidden'), 5200); }

  tick(dt) {
    const r = this.v.run; if (!r) return; this._beating(); if (this.sp) { const l = Math.max(0, this.sp - serverNow()); const el = this.spar; el.querySelector('i').style.width = (1 - l / 15000) * 100 + '%'; el.lastChild.textContent = `${Math.ceil(l / 1000)}초`; if (l <= -1500) this.sp = 0; }
    if ((this.nt = (this.nt || 0) - dt) > 0) return; this.nt = 0.25; const R = r.raid;
    if (R && !R.ask && !R.end) this._draw(); else if (!R && !this.bar.classList.contains('hidden')) this._draw();
    if (this.slot >= 0) { const me = this.v.game.ents.me, [x, z] = toVil(me.x, me.z), [sx, sz] = SLOTS[this.slot]; if (Math.hypot(x - sx, z - sz) > 5 || state.me.dead) this.pick(-1); }
  }
  // 북을 친 사람: 기다리지 않고 바로 시작
  get waiting() { const R = this.v.raid; return R?.ask ? R : null; }
}
export { nightOf, RAID, openPanel };

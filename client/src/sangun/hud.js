// 산군의 하루 화면 글과 단추: 할 일, 갈 곳, 눈치 표시, 말풍선, 장면의 글, 고르기, 하루 끝
import '../ui/fold.css';
import './tg.css';
import * as THREE from 'three';
import { DAYS, NTH, MARKS, ENDS, SKINS, dayOpen, countMarks } from '@shared/sangun.js';
import { ITEMS } from '@shared/items.js';
import { state } from '../state.js';
import { h, fmt, coin } from '../ui/dom.js';
import { uiIcon, itemIcon } from '../ui/icons.js';
import { mark } from '../ui/marks.js';
import { placeBubble } from '../ui/bubble.js';
import { dayArt, tigerArt } from './art.js';

const V = new THREE.Vector3(), svg = (d, f = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${f ? `<path d="${f}" fill="currentColor" stroke="none"/>` : ''}<path d="${d}"/></svg>`;
const IC = {
  leap: mark('fm_leap'), claw: mark('fm_claw'), paw: mark('sw_tiger'), roar: mark('fm_roar'), nose: mark('fm_sniff'),
  creep: svg('M4 20c0-6 .5-9 2-13M8.500 20c0-4-.5-7-2.500-10M20 20c0-6-.5-9-2-13M15.500 20c0-4 .5-7 2.500-10M9.500 13.500h.01M14.500 13.500h.01M10.500 16.800c1 .7 2 .7 3 0'),
  bite: svg('M3.500 7.500c5-3 12-3 17 0M3.500 16.500c5 3 12 3 17 0M6.500 6.500l1.500 4 1.700-4.600M17.500 6.500l-1.500 4-1.700-4.600M8 18l1.300-3.600L10.800 18.400M16 18l-1.300-3.600L13.200 18.400'),
  put: svg('M12 3.500v10M8 10l4 4 4-4M4 20.500h16'), eye: svg('M2.500 12C5 7.500 8.500 5.500 12 5.500s7 2 9.500 6.500c-2.500 4.500-6 6.500-9.500 6.500S5 16.500 2.500 12z', 'M12 8.700a3.300 3.300 0 1 1 0 6.600 3.300 3.300 0 0 1 0-6.600z'), ear: svg('M7 10a5.300 5.300 0 0 1 10.600 0c0 4-3.600 4.600-3.600 8a2.800 2.800 0 0 1-5.200 1.300M10 10.500a2.400 2.400 0 0 1 4.700 0c0 1.700-1.700 2-1.700 3.500'),
};
export { IC };
const press = (b, fn) => { b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); b.classList.add('down'); fn(); }); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(k, () => b.classList.remove('down')); return b; };
const hear = (t) => (t.match(/[가-힣]/g) || []).length;

export class TgHud {
  constructor(mode, game) { this.mode = mode; this.game = game; this.el = null; this.bubs = []; this.eyes = new Map(); this.pinEls = []; this.said = ''; }
  open(n) {
    this.close(); this.n = n; this._k = {}; const go = (k) => () => this.mode.press(k), btn = (cls, ic, l, k) => press(h('button', { class: 'fd-b ' + cls, 'aria-label': l }, h('span', { html: ic }), h('em', null, l)), go(k));
    this.actB = btn('act', IC.claw, '할퀴기', 'act'); this.leapB = btn('leap', IC.leap, '뛰어들기', 'leap'); this.creepB = btn('creep', IC.creep, '살금', 'creep'); this.noseB = btn('nose', IC.nose, '냄새', 'nose'); this.roarB = btn('roar', IC.roar, '포효', 'roar');
    this.el = h('div', { id: 'tg', class: 'tg' },
      h('div', { class: 'tg-frame' }), h('div', { class: 'tg-red' }), this.layer = h('div', { class: 'tg-layer' }),
      h('div', { class: 'fd-top' }, h('button', { class: 'fd-x', 'aria-label': '이야기에서 나가기', html: uiIcon('close'), onclick: () => { this.game.sfx.play('ui'); this.ask(!this.asking); } }), h('div', { class: 'fd-goal' }, h('small', null, `${NTH[n]} · ${DAYS[n].name}`), this.goalEl = h('b'))),
      this.stat = h('div', { class: 'tg-stat' }, this.gritEl = h('div', { class: 'tg-grit hidden' }, [0, 1, 2, 3, 4].map(() => h('i'))), this.susEl = h('div', { class: 'tg-sus hidden', html: IC.eye })),
      this.msg = h('div', { class: 'fd-msg' }),
      this.acts = h('div', { class: 'fd-acts' }, this.actB, this.leapB, this.creepB, this.noseB, this.roarB),
      h('div', { class: 'tg-bar t' }), h('div', { class: 'tg-bar b' }), this.sayEl = h('div', { class: 'tg-say' }), this.tap = h('div', { class: 'tg-tap hidden', onpointerdown: (e) => { e.preventDefault(); if (this.mode.show) this.mode.show.skip = true; } }), this.pick = h('div', { class: 'tg-pick hidden' }),
      this.cov = h('div', { class: 'tg-cover' }, h('b')));
    this.game.uiRoot.append(this.el);
  }
  close() { this.el?.remove(); this.el = null; this.endEl?.remove(); this.endEl = null; this.asking = false; this.wipe(); this.said = ''; }
  hush() { for (const b of this.bubs) b.el.remove(); this.bubs = []; this.msg?.classList.remove('on'); }
  wipe() { for (const b of this.bubs) b.el.remove(); this.bubs = []; for (const e of this.eyes.values()) e.remove(); this.eyes.clear(); for (const e of this.pinEls) e.remove(); this.pinEls = []; this.pick?.classList.add('hidden'); if (this.el) this.say(''); }
  forget(a) { this.eyes.get(a)?.remove(); this.eyes.delete(a); for (const b of this.bubs.filter((b) => b.a === a)) b.el.remove(); this.bubs = this.bubs.filter((b) => b.a !== a); }
  ask(on = true) {
    this.asking = on && !!this.el; this.askEl?.remove(); this.askEl = null; if (!this.asking) return; this.game.input.reset();
    this.askEl = h('div', { class: 'fd-ask' }, h('b', null, '이야기에서 나갈까요?'), h('p', null, '이 날은 처음부터 다시 살아야 합니다. 이미 살아 본 날들은 그대로 남습니다.'), h('div', null, h('button', { class: 'btn', onclick: () => { this.game.sfx.play('ui'); this.ask(false); } }, '계속하기'), h('button', { class: 'btn primary', onclick: () => { this.game.sfx.play('ui'); this.mode.leave(); } }, '나가기'))); this.el.append(this.askEl);
  }
  // ---------------------------------------------------------- 글
  task(t) { if (!this.el || this.goalEl.textContent === t) return; this.goalEl.textContent = t; this.goalEl.parentNode.classList.toggle('hidden', !t); this.goalEl.parentNode.animate([{ transform: 'translateX(-12px)', opacity: 0.2 }, { transform: 'none', opacity: 1 }], { duration: 320, easing: 'ease-out' }); }
  say(t, who = '') { this.said = t; const el = this.sayEl; if (!el) return; el.classList.toggle('on', !!t); if (t) { el.replaceChildren(who ? h('small', null, who) : '', h('span', null, t)); el.animate([{ opacity: 0, transform: 'translate(-50%, 8px)' }, { opacity: 1, transform: 'translate(-50%, 0)' }], 260); } }
  note(t) { if (!this.el) return; this.msg.textContent = t; this.msg.classList.remove('on'); void this.msg.offsetWidth; this.msg.classList.add('on'); }
  bars(on) { this.el?.classList.toggle('cine', on); this.tap?.classList.toggle('hidden', !on); }
  cover(t) { if (!this.el) return; if (t) this.cov.firstChild.textContent = t; this.cov.classList.toggle('on', !!t); }
  // 하루의 이름패
  title(n) { this.cov.classList.add('on', 'now'); this.cov.replaceChildren(h('i', { style: { 'background-image': `url(${dayArt(n)})` } }), h('small', null, NTH[n]), h('b', null, DAYS[n].name), h('p', null, DAYS[n].line)); }
  untitle() { this.cov.classList.remove('now', 'on'); setTimeout(() => this.cov?.replaceChildren(h('b')), 900); }
  bub(a, t, sec) { if (!this.el) return; for (const b of this.bubs.filter((b) => b.a === a)) b.el.remove(); this.bubs = this.bubs.filter((b) => b.a !== a); const el = h('div', { class: 'tg-bub' }, t); this.layer.append(el); this.bubs.push({ a, el, left: Math.max(sec, 1.1 + hear(t) * 0.09) }); }
  choice(list, fn) { const el = this.pick; if (!el) return; el.classList.toggle('hidden', !list); this.el.classList.toggle('picking', !!list); if (list) el.replaceChildren(...list.map((o, i) => h('button', { style: { '--c': o.color || '#ffd27a' }, onclick: () => { this.game.sfx.play('ui'); this.choice(null); fn(i); } }, h('b', null, o.name), o.line ? h('small', null, o.line) : null))); }
  mark(n) { this.mode.sendMark(n); }
  hurt() { const r = this.el?.querySelector('.tg-red'); r?.animate([{ opacity: 0.85 }, { opacity: 0 }], 460); }

  // ---------------------------------------------------------- 프레임마다
  _put(k, v, fn) { if (this._k[k] !== v) { this._k[k] = v; fn(v); } }
  tick(dt, S) {
    if (!this.el) return; const P = this._put.bind(this), me = S.me, W = innerWidth, H = innerHeight, busy = !!S.lock || S.failing || S.over;
    P('busy', busy, (v) => this.el.classList.toggle('busy', v)); const s = !busy && !S.held && S._spot();
    P('act', s ? s.label + s.icon : me.mouth ? '-' : S.held ? '=' + S.heldLabel : '', () => { this.actB.classList.toggle('do', !!s); this.actB.firstChild.innerHTML = IC[s ? s.icon : 'claw'] || mark(s.icon); this.actB.lastChild.textContent = s ? s.label : S.held && S.heldLabel || '할퀴기'; this.actB.classList.toggle('off', !s && !!me.mouth); });
    P('creep', me.creep, (v) => this.creepB.classList.toggle('on', v)); P('quarry', !busy && !!S.quarry(), (v) => this.leapB.classList.toggle('hot', v)); P('nosecd', S.noseCd > 0, (v) => this.noseB.classList.toggle('cd', v)); P('roarcd', S.roarCd > 0, (v) => this.roarB.classList.toggle('cd', v));
    P('ride', !!S.ride, (v) => { this.el.classList.toggle('riding', v); this.leapB.lastChild.textContent = v ? '흔들기' : '뛰어들기'; }); P('want', S.want || '', (v) => { for (const b of [this.actB, this.leapB, this.creepB, this.noseB, this.roarB]) b.classList.toggle('want', !!v && b.classList.contains(v)); });
    P('grit', S.grit ? me.grit : -1, (v) => { this.gritEl.classList.toggle('hidden', v < 0); [...this.gritEl.children].forEach((e, i) => e.classList.toggle('on', i < v)); });
    const eyes = S.list.some((a) => a.w && !a.w.off), sus = Math.round((S.sus || 0) * 25) / 25; P('eyes', eyes ? (me.hid ? 1 : 2) : 0, (v) => { this.susEl.classList.toggle('hidden', !v); this.susEl.classList.toggle('hid', v === 1); }); P('sus', sus, (v) => { this.susEl.style.setProperty('--p', v); this.susEl.classList.toggle('hot', v > 0.55); }); P('leaf', me.hid, (v) => this.el.classList.toggle('hidden-in', v));
    // 눈치 표시: 보는 이의 머리 위
    for (const a of S.list) { if (!a.w || a.w.off) { if (this.eyes.has(a)) { this.eyes.get(a).remove(); this.eyes.delete(a); } continue; } let el = this.eyes.get(a); if (!el) { el = h('div', { class: 'tg-eye' }, h('i')); this.layer.append(el); this.eyes.set(a, el); } const k = Math.round(a.w.k * 20) / 20; if (el._k !== k) { el._k = k; el.style.setProperty('--p', k); el.classList.toggle('on', k > 0.04); el.classList.toggle('full', k >= 1); } if (k > 0.04) placeBubble(el, S.toScreen(a.x, a.y + a.h + 0.35, a.z)); else el.style.display = 'none'; }
    // 말풍선
    for (const b of [...this.bubs]) { b.left -= dt; if (b.left <= 0 || b.a.gone) { b.el.remove(); this.bubs = this.bubs.filter((x) => x !== b); continue; } placeBubble(b.el, S.toScreen(b.a.x, b.a.y + (b.a.h || 1.6) + 0.3, b.a.z)); }
    // 나란히 선 사람들의 말이 겹치면 먼저 한 말을 위로 올린다
    { const G = !S.lock && this.goalEl.parentNode, box = G && !G.classList.contains('hidden') ? { r: G.parentNode.offsetLeft + G.parentNode.offsetWidth, b: G.parentNode.offsetTop + G.parentNode.offsetHeight } : null; const put = []; for (const b of [...this.bubs].reverse()) { if (b.el.style.display === 'none') continue; const m = /translate\((-?[\d.]+)px, (-?[\d.]+)px/.exec(b.el.style.transform); if (!m) continue; const w = b.el._half, H = b.el._h ||= b.el.offsetHeight, x = +m[1]; let y = +m[2]; if (box && x - w < box.r + 6 && y - H < box.b + 4) y = box.b + H + 6; for (const q of put) if (Math.abs(q.x - x) < q.w + w && Math.abs(q.y - y) < Math.max(H, q.H) + 5) y = q.y - q.H - 7; if (y !== +m[2]) b.el.style.transform = b.el.style.transform.replace(m[0], `translate(${m[1]}px, ${y.toFixed(1)}px`); put.push({ x, y, w, H }); } }
    // 갈 곳
    const pins = busy && !S.pinsOn ? [] : [...S.pins, ...(S.nose > 0 ? S.scents.filter((q) => !q.off).map((q) => ({ on: q.on, x: q.pts[q.pts.length - 1][0], z: q.pts[q.pts.length - 1][1], name: q.name, color: q.color, scent: 1 })) : [])];
    while (this.pinEls.length < pins.length) { const e = h('div', { class: 'fd-pin tg-pin' }, h('i'), h('em')); this.layer.append(e); this.pinEls.push(e); }
    this.pinEls.forEach((e, i) => { const p = pins[i]; e.classList.toggle('hidden', !p); if (!p) return; const x0 = p.on ? p.on.x : p.x, z0 = p.on ? p.on.z : p.z, d = Math.hypot(x0 - me.x, z0 - me.z); if (d < (p.near ?? 3.5)) { e.classList.add('hidden'); return; } V.set(x0, (p.on ? p.on.y : S.ground(x0, z0)) + (p.up ?? 2), z0).project(S.g.world.camera); const back = V.z > 1; let x = V.x, y = V.y; if (back) { x = -x; y = -1; } const k = Math.max(Math.abs(x) / 0.84, Math.abs(y) / 0.6, 1), off = back || k > 1; x = (x / k * 0.5 + 0.5) * W; y = (0.5 - y / k * 0.5) * H; e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; e.firstChild.style.transform = `rotate(${off ? Math.atan2(y - H / 2, x - W / 2) * 180 / Math.PI - 90 : 0}deg)`; const t = (p.name ? p.name + ' ' : '') + Math.round(d) + 'm'; if (e._t !== t) { e._t = t; e.lastChild.textContent = t; } if (e._c !== p.color) { e._c = p.color; e.firstChild.style.background = p.color; } });
  }

  // ---------------------------------------------------------- 하루 끝
  finish(c) { this.el?.classList.add('done'); this.mode.sendEnd(c); }
  end(m) {
    if (this.endEl || !this.mode.on) return; const n = this.n, T = this.mode, sfx = this.game.sfx, btn = (l, fn, cls = '') => h('button', { class: 'btn ' + cls, onclick: () => { sfx.play('ui'); fn(); } }, l), back = btn('산신당으로', () => T.leave());
    if (!m) { this.endEl = h('div', { class: 'fd-end' }, h('div', { class: 'fd-sheet' }, h('b', { class: 'fd-ttl' }, DAYS[n].name), h('p', null, '살아 낸 하루가 그림에 남지 못했습니다. 다시 살아 보세요.'), h('div', { class: 'fd-go' }, back, btn('다시 살기', () => T.retry(n), 'primary')))); this.game.uiRoot.append(this.endEl); return; }
    const last = n === 6, E = last ? ENDS[m.end] : null, M = last ? null : MARKS[m.c], s = m.tg, k = countMarks(s.c), pay = m.pay, next = n < 6 && dayOpen(s, n + 1, state.me.lv), got = (pay.items || []).map((it) => h('span', { class: 'dl-it' }, h('i', { html: itemIcon(it.id) }), `${ITEMS[it.id]?.name || ''} ×${it.n || 1}`));
    const pic = last ? tigerArt(E.id) : null; if (pic) pic.className = 'tg-epic';
    this.endEl = h('div', { class: 'fd-end tg-end' }, pic || h('div', { class: 'tg-pic', style: { 'background-image': `url(${dayArt(n)})` } }), h('div', { class: 'fd-sheet' },
      h('small', { class: 'fd-ord' }, last ? '이레의 끝' : NTH[n]), h('b', { class: 'fd-ttl', style: last ? { color: E.color } : null }, last ? E.name : DAYS[n].name),
      last ? h('p', { class: 'tg-line' }, E.line) : h('div', { class: 'tg-did', style: { '--c': M.color } }, h('b', null, M.name), h('span', null, `${DAYS[n].did[m.c]}.`)),
      last ? h('p', { class: 'fd-dim' }, E.now) : h('div', { class: 'tg-tally' }, MARKS.map((q, i) => h('span', { style: { '--c': q.color } }, h('i'), `${q.name} ${k[i]}`))),
      pay.gold || pay.xp ? h('div', { class: 'dl-rw' }, pay.xp ? h('span', { class: 'chip xp' }, `경험치 ${fmt(pay.xp)}`) : null, pay.gold ? coin(pay.gold) : null, got) : h('p', { class: 'fd-dim' }, '오늘의 보상은 이미 받았습니다. 내일 다시 받을 수 있습니다.'),
      last && m.fresh ? h('p', { class: 'fd-gift' }, `범으로 둔갑할 때 입을 털빛 '${SKINS[E.skin].name}'을 얻었습니다`.replace(/([가-힣])'을/, (q, c) => ((c.charCodeAt(0) - 44032) % 28 ? q : `${c}'를`))) : null,
      n < 6 && !next ? h('p', { class: 'fd-dim' }, `${NTH[n + 1]}은 레벨 ${DAYS[n + 1].lv}부터 살 수 있습니다.`) : null,
      h('div', { class: 'fd-go' }, back, next ? btn(NTH[n + 1] + '로', () => T.retry(n + 1), 'primary') : btn('다시 살기', () => T.retry(n), next ? '' : 'primary'))));
    this.game.uiRoot.append(this.endEl); sfx.play(last ? 'fanfare' : 'stamp');
  }
}

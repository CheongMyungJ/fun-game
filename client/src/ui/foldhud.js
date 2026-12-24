// 병풍 속 세상의 화면 글과 단추: 규칙 쪽지, 지금 할 일과 그 방향, 숨은 낙관, 행동·뛰기·둔갑·붓, 그만두기, 끝 화면
import './fold.css';
import * as THREE from 'three';
import { FORMS } from '@shared/forms.js';
import { ITEMS } from '@shared/items.js';
import { FURN } from '@shared/home.js';
import { PANELS, FOLD_GIFTS, SEAL_MAX, sealCount, sealWord } from '@shared/folding.js';
import { state } from '../state.js';
import { h, fmt, coin } from './dom.js';
import { uiIcon, itemIcon } from './icons.js';
import { skillArt } from './skillart.js';
import { panelUrl } from '../fold/art.js';

const svg = (d, fill = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${fill ? `<path d="${fill}" fill="currentColor" stroke="none"/>` : ''}<path d="${d}"/></svg>`;
const IC = {
  jump: svg('M12 21v-9M6.500 14.500L12 9l5.500 5.500M7.500 8L12 3.500 16.500 8'),
  cut: svg('M4 20.500l3.200-3.200', 'M6 18.500C12.500 17.500 18.500 12 20.800 2.800 21.800 12 16.500 20 8.300 20.800 7 20.900 5.600 19.800 6 18.500z'),
  cover: svg('M9.500 5h5M12 5V2.500M7.500 9c0-2.500 9-2.500 9 0v7c0 2.500-9 2.500-9 0zM12 18.500V21.500M4 4l16 16'),
  open: svg('M9.500 5h5M12 5V2.500M7.500 9c0-2.500 9-2.500 9 0v7c0 2.500-9 2.500-9 0zM12 18.500V21.500M3.500 9.500l-1.500-.8M20.500 9.500l1.500-.8M3.500 15.500l-1.500.8M20.500 15.500l1.500.8', 'M12 9.300c2 2 2.200 3.200 2.200 4a2.200 2.200 0 0 1-4.400 0c0-.8.200-2 2.200-4z'),
  puff: svg('M12 21c0-4 .6-6-.2-9.500M12 11.500L7 8M12 11.500l-2.500-6M12 11.500l2.800-6M12 11.500L17 8M12 11.500l-6 1M12 11.500l6 1'),
  throw: svg('M3.500 17C7 9.500 13 6.500 19 8M15.500 4.500L19.500 8l-4 3.500', 'M5 14.500c1.700 0 2.800 1.300 2.800 2.800S6.700 20.500 5 20.500 2.200 19 2.200 17.300 3.300 14.500 5 14.500z'),
  hop: svg('M3 15c3-3.500 8-5 14-4.500l3.500 1c.5 2-1.500 3.500-4 3.500H6.500zM9 12l3.500-6.500L17 15M15 15l1 4M19 11l2-3.500'),
  eye: svg('M2.500 12C5 7.500 8.500 5.500 12 5.500s7 2 9.500 6.500c-2.500 4.500-6 6.500-9.500 6.500S5 16.500 2.500 12z', 'M12 8.700a3.300 3.300 0 1 1 0 6.600 3.300 3.300 0 0 1 0-6.600z'),
  seal: ['M5.500 12.500l4 4.500 9-10', 'M12 20C5.500 15.500 3.500 12 3.500 8.800 3.500 4.500 9.500 3.500 12 7.500c2.500-4 8.500-3 8.500 1.300 0 3.200-2 6.700-8.500 11.200z', 'M4 8l3.500 3M20 8l-3.500 3M7 17c1.500-3 8.500-3 10 0M9 6.500l3 2.500 3-2.500'].map((d) => svg(d)),
};
const ACT = { hop: ['hop', '올라타기'], puff: ['puff', '홀씨 잡기'], throw: ['throw', '낟알 던지기'], cut: ['cut', '긋기'], cover: ['cover', '가리기'], open: ['open', '비추기'] };
const ORD = ['첫째 폭', '둘째 폭', '셋째 폭'], V = new THREE.Vector3(), clock = (s) => (s >= 60 ? `${Math.floor(s / 60)}분 ${Math.floor(s % 60)}초` : `${s.toFixed(1)}초`);
export const stamp = (i, on, cls = '') => h('i', { class: `fd-stamp${on ? ' on' : ''}${cls}`, html: IC.seal[i] });

export class FoldHud {
  constructor(fold, game) { this.fold = fold; this.game = game; this.el = null; this.asking = false; }
  open(n) {
    this.close(); const P = PANELS[n], f = this.fold; this.n = n; this.asking = false; this._k = {};
    const press = (b, down, up) => { b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); try { b.setPointerCapture(e.pointerId); } catch { /* 무시 */ } b.classList.add('down'); down(); }); const end = () => { if (b.classList.contains('down')) { b.classList.remove('down'); up?.(); } }; for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, end); b.addEventListener('contextmenu', (e) => e.preventDefault()); return b; };
    const btn = (cls, ic, l, aria = l) => h('button', { class: 'fd-b ' + cls, 'aria-label': aria }, h('span', { html: ic }), h('em', null, l));
    this.jumpB = press(btn('jump', IC.jump, '뛰기'), () => f.press('jump', true), () => f.press('jump', false));
    this.actB = press(btn('act', IC.cut, ''), () => f.press('act', true)); this.actB.classList.add('hidden');
    this.formB = press(btn('form', '', '둔갑'), () => this.tapForm()); this.brushB = press(btn('brush', uiIcon('brush'), '붓', '부적 그리기'), () => { this.pop.classList.add('hidden'); f.draw(); });
    this.pop = h('div', { class: 'fd-pop hidden' });
    this.el = h('div', { id: 'fold', class: 'n' + n, style: { '--c': P.color } },
      h('div', { class: 'fd-top' }, h('button', { class: 'fd-x', 'aria-label': '그림에서 나가기', html: uiIcon('close'), onclick: () => { this.game.sfx.play('ui'); this.ask(!this.asking); } }), h('div', { class: 'fd-goal' }, h('small', null, P.name), this.goal = h('b'))),
      h('div', { class: 'fd-right' }, this.eye = h('div', { class: 'fd-eye hidden', html: IC.eye }), this.time = n === 1 ? h('div', { class: 'fd-time' }, h('i'), h('span', null, '때')) : null, this.seals = h('div', { class: 'fd-seals', title: '숨은 낙관' }, [0, 1, 2].map(() => h('i')))),
      this.pin = h('div', { class: 'fd-pin hidden' }, h('i'), h('em')),
      this.msg = h('div', { class: 'fd-msg' }),
      h('div', { class: 'fd-acts' }, this.jumpB, this.actB, this.formB, this.brushB, this.pop),
      this.card = h('div', { class: 'fd-card' }, h('small', null, `${ORD[n]} · ${P.art}`), h('b', null, P.name), h('strong', null, P.rule), h('p', null, P.tip)));
    this.game.uiRoot.append(this.el); this.cardT = 0; this.forms();
  }
  close() { this.el?.remove(); this.el = null; this.endEl?.remove(); this.endEl = null; this.asking = false; }
  // 나갈지 묻는다
  ask(on = true) {
    this.asking = on && !!this.el; this.askEl?.remove(); this.askEl = null; if (!this.asking) return; this.game.input.reset(); this.pop.classList.add('hidden');
    this.askEl = h('div', { class: 'fd-ask' }, h('b', null, '그림에서 나갈까요?'), h('p', null, '다시 들어오면 처음부터 걷습니다. 찾은 낙관도 끝까지 가야 남습니다.'), h('div', null, h('button', { class: 'btn', onclick: () => { this.game.sfx.play('ui'); this.ask(false); } }, '계속 걷기'), h('button', { class: 'btn primary', onclick: () => { this.game.sfx.play('ui'); this.fold.leave(); } }, '나가기'))); this.el.append(this.askEl);
  }
  note(t) { if (!this.el) return; this.msg.textContent = t; this.msg.classList.remove('on'); void this.msg.offsetWidth; this.msg.classList.add('on'); }

  // ---------------------------------------------------------- 둔갑
  forms() {
    const list = state.dos.f, f = this.fold.show?.me.form || ''; this.formB.classList.toggle('hidden', !list.length); this.formB.classList.toggle('on', !!f);
    if (list.length) this.formB.firstChild.innerHTML = f ? uiIcon('person') : skillArt('f_' + (list.includes(this.last) ? this.last : list[0])); this.formB.lastChild.textContent = f ? '사람으로' : '둔갑';
  }
  tapForm() {
    const list = state.dos.f, f = this.fold.show?.me.form || ''; if (!list.length || !this.el) return; this.game.sfx.play('ui');
    if (f) return this.fold.wear(''); if (list.length === 1) return this.fold.wear(this.last = list[0]); if (!this.pop.classList.contains('hidden')) return this.pop.classList.add('hidden');
    this.pop.replaceChildren(...list.map((id) => h('button', { onpointerdown: (e) => { e.preventDefault(); e.stopPropagation(); this.pop.classList.add('hidden'); this.last = id; this.fold.wear(id); } }, h('i', { html: skillArt('f_' + id) }), h('b', null, FORMS[id].name)))); this.pop.classList.remove('hidden');
  }

  // ---------------------------------------------------------- 프레임마다
  _put(k, v, fn) { if (this._k[k] !== v) { this._k[k] = v; fn(v); } }
  tick(dt, S) {
    if (!this.el) return; const st = S.stage, me = S.me, P = this._put.bind(this), g = st.goal(), busy = this.fold.over || st.ride || st.down > 0;
    this.cardT += dt; P('card', this.cardT > 8.5 || this.cardT > 4.2 && me.sp > 1 || this.fold.over, (v) => this.card.classList.toggle('off', v)); P('goal', g.text, (t) => { this.goal.textContent = t; this.goal.animate?.([{ opacity: 0.2 }, { opacity: 1 }], 260); });
    P('dim', this.fold.over || this.game.brush.on, (v) => this.el.classList.toggle('dim', v));
    const a = busy ? '' : st.can(); P('act', a, () => { this.actB.classList.toggle('hidden', !a); if (a) { this.actB.firstChild.innerHTML = IC[ACT[a][0]]; this.actB.lastChild.textContent = ACT[a][1]; } }); P('ride', !!st.ride, (v) => this.jumpB.classList.toggle('hidden', v));
    const near = !!st.spot(), can = near || state.dos.tal; P('brush', (can ? 1 : 0) + (near ? 2 : 0), () => { this.brushB.classList.toggle('hidden', !can); this.brushB.classList.toggle('near', near); }); P('form', me.form, () => this.forms());
    P('seals', st.seals.map((s) => (s.got ? 1 : 0)).join(''), (v) => [...this.seals.children].forEach((el, i) => el.classList.toggle('on', v[i] === '1')));
    const see = this.n === 0 && !busy && st.mark >= 2 && !st.brush && st.hen.see > 0.02 ? Math.round(st.hen.see * 20) / 20 : 0; P('eye', see, () => { this.eye.classList.toggle('hidden', !see); this.eye.style.setProperty('--p', see); this.eye.classList.toggle('hot', !!see && (st.hen.st === 'chase' || st.hen.st === 'peck')); });
    if (this.time) { this.time.firstChild.style.transform = `rotate(${(st.wt * 90) % 360}deg)`; P('stop', st.flow < 0.15, (v) => { this.time.classList.toggle('stop', v); this.time.lastChild.textContent = v ? '멎음' : '흐름'; }); }
    // 갈 곳: 화면 밖이면 가장자리에서 그쪽을 가리킨다
    const W = innerWidth, H = innerHeight, d = Math.hypot(g.x - me.x, g.z - me.z), show = !busy && d > 5 && !this.game.brush.on; P('pin', show, (v) => this.pin.classList.toggle('hidden', !v));
    if (show) { V.set(g.x, Math.max(me.y, 0) + 1.9, g.z).project(S.camera); const back = V.z > 1; let x = V.x, y = V.y; if (back) { x = -x; y = -1; } const k = Math.max(Math.abs(x) / 0.86, Math.abs(y) / 0.62, 1), off = back || k > 1; x = (x / k * 0.5 + 0.5) * W; y = (0.5 - y / k * 0.5) * H; this.pin.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; this.pin.firstChild.style.transform = `rotate(${off ? Math.atan2(y - H / 2, x - W / 2) * 180 / Math.PI - 90 : 0}deg)`; P('far', Math.round(d), (v) => { this.pin.lastChild.textContent = v; }); }
  }

  // ---------------------------------------------------------- 끝
  end(m) {
    if (this.endEl || !this.fold.on) return; const n = this.n, P = PANELS[n], f = this.fold, back = h('button', { class: 'btn', onclick: () => { this.game.sfx.play('ui'); f.leave(); } }, '병풍 앞으로'), again = h('button', { class: 'btn primary', onclick: () => { this.game.sfx.play('ui'); f.retry(); } }, '다시 걷기');
    if (!m) { this.endEl = h('div', { class: 'fd-end' }, h('div', { class: 'fd-sheet' }, h('b', { class: 'fd-ttl' }, P.name), h('p', null, '걸어온 길을 병풍이 알아보지 못했습니다. 다시 걸어 보세요.'), h('div', { class: 'fd-go' }, back, again))); this.game.uiRoot.append(this.endEl); return; }
    const now = m.fold.s[n], total = sealCount(m.fold), rows = [0, 1, 2].map((i) => { const on = !!(now & (1 << i)), fresh = on && !(m.was & (1 << i)); return h('div', { class: 'fd-sl' + (on ? ' on' : ''), style: { '--d': `${0.5 + i * 0.32}s` } }, stamp(i, on, fresh ? ' hit' : ''), h('span', null, sealWord(P, i), i === 1 ? h('small', null, `${m.hurts}번 다침`) : i === 2 ? h('small', null, `${[1, 2, 4].filter((b) => m.fold.f[n] & b).length} / 3`) : null)); });
    [0, 1, 2].forEach((i) => { if (now & (1 << i) && !(m.was & (1 << i))) setTimeout(() => { if (this.endEl) this.game.sfx.play('stamp', { rate: 1 + i * 0.12 }); }, 640 + i * 320); });
    const pay = m.pay, got = [...(pay.items || [])].map((it) => h('span', { class: 'dl-it' }, h('i', { html: itemIcon(it.id) }), `${ITEMS[it.id]?.name || ''} ×${it.n || 1}`)), next = FOLD_GIFTS.find((g) => g.n > total), nm = (g) => (g.id ? ITEMS[g.id].name : FURN[g.furn].name);
    this.endEl = h('div', { class: 'fd-end' }, h('div', { class: 'fd-pic', style: { 'background-image': `url(${panelUrl(n)})` } }), h('div', { class: 'fd-sheet' },
      h('small', { class: 'fd-ord' }, ORD[n]), h('b', { class: 'fd-ttl' }, P.name), h('div', { class: 'fd-rec' }, clock(m.sec), m.rec ? h('em', null, '새 기록') : m.fold.b[n] < m.sec ? h('small', null, `가장 빠른 기록 ${clock(m.fold.b[n])}`) : null),
      h('div', { class: 'fd-sls' }, rows),
      pay.gold || pay.xp ? h('div', { class: 'dl-rw' }, pay.xp ? h('span', { class: 'chip xp' }, `경험치 ${fmt(pay.xp)}`) : null, pay.gold ? coin(pay.gold) : null, got) : h('p', { class: 'fd-dim' }, '오늘의 보상은 이미 받았습니다. 내일 다시 받을 수 있습니다.'),
      m.gifts?.length ? h('p', { class: 'fd-gift' }, `도장 ${m.gifts[m.gifts.length - 1]}개: ${FOLD_GIFTS.filter((g) => m.gifts.includes(g.n)).map(nm).join(', ')}을 받았습니다`.replace(/([가-힣])을 받/, (s, c) => ((c.charCodeAt(0) - 44032) % 28 ? s : `${c}를 받`))) : h('p', { class: 'fd-dim' }, `모은 도장 ${total} / ${SEAL_MAX}` + (next ? ` · ${next.n}개면 ${nm(next)}` : '')),
      h('div', { class: 'fd-go' }, back, again)));
    this.game.uiRoot.append(this.endEl);
  }
}

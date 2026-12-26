// 도자기 화면(가마터와 우리 집 물레): 그릇 고르기 → 손가락으로 빚기 → 빛깔과 무늬 → 풀무로 불 맞추기 → 가마 열기. 점수는 서버가 같은 셈으로 매긴다(shared/clay.js)
import './clay.css';
import { POTS, POT_IDS, GLAZES, GLAZE_IDS, PATS, PAT_IDS, PAT_LV, WHEEL, LUMP, N, press, shapeScore, KILN, KILN_STEPS, kilnBand, newKiln, stepKiln, potItem, potXp } from '@shared/clay.js';
import { hasPerk } from '@shared/lifeskill.js';
import { josa } from '@shared/josa.js';
import { state, events, countItem } from '../state.js';
import { net } from '../net.js';
import { h, askBox } from './dom.js';
import { itemIcon, uiIcon } from './icons.js';
import { ITEMS } from '@shared/items.js';
import { paintShed, paintWheel, paintTools, paintHand, paintPot, paintKiln, paintHeat, paintBellows, outline } from './clayart.js';
import { mix, ease } from './anvilart.js';

const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), WY = -92, RAW = ['#d9a680', '#b87e58', '#744832'];
const PAT_ICON = { none: '', line: '<path d="M3 9h18M3 15h18"/>', fish: '<path d="M3 12c4-6 10-6 14 0-4 6-10 6-14 0zM17 12l4-4v8zM7 11h.01"/>', bamboo: '<path d="M9 21V3M9 9h2M9 15h2M9 9c4-1 6-3 7-5M9 15c4 0 7-2 8-4M9 12C6 12 4 10 3 8"/>', peony: '<circle cx="12" cy="10" r="2.4"/><circle cx="12" cy="5.500" r="2.600"/><circle cx="16.500" cy="9" r="2.600"/><circle cx="7.500" cy="9" r="2.600"/><circle cx="14.700" cy="13.800" r="2.600"/><circle cx="9.300" cy="13.800" r="2.600"/><path d="M12 16v6"/>', grape: '<circle cx="8" cy="11" r="2.200"/><circle cx="12.500" cy="11" r="2.200"/><circle cx="17" cy="11" r="2.200"/><circle cx="10.200" cy="15" r="2.200"/><circle cx="14.700" cy="15" r="2.200"/><circle cx="12.500" cy="19" r="2.200"/><path d="M12.500 8.500V4c2-1 4-1 6 0"/>', crane: '<path d="M4 9c4 0 6 2 8 5 1-4 3-7 8-9-1 6-3 9-7 11l-2 5M12 14c-3 1-6 1-9-1M20 5l2-1"/>', tiger: '<path d="M5 9 4 4l4 2h8l4-2-1 5c1 6-2 11-7 11S4 15 5 9zM9 11h.01M15 11h.01M10.500 15c1 1 2 1 3 0M8 6l1 2M16 6l-1 2M12 6v2"/>' };
let open = null;
export const clayOpen = () => !!open;

export class Clay {
  // o: { npc 옹기장이의 id 또는 'home', onClose }
  constructor(game, o) {
    open?.close(); open = this; Object.assign(this, { game, o, t: 0, last: 0, mode: 'pick', a: 0, bits: [], ptr: null, near: 0, prof: LUMP.slice(), glaze: 'ash', pat: 'none', shake: 0, squash: 0, dead: false });
    const lv = this.lv; this.k = [...POT_IDS].reverse().find((k) => POTS[k].lv <= lv) || 'sabal';
    this.cv = h('canvas', { class: 'cl-cv' }); this.c = this.cv.getContext('2d'); this.v3 = h('div', { class: 'cl-3d' }); this.side = h('div', { class: 'cl-side' }); this.big = h('div', { class: 'cl-big' }); this.tip = h('div', { class: 'cl-tip' }); this.bar = h('div', { class: 'cl-bar' }, h('i'), h('b')); this.fire = h('div', { class: 'cl-fire' }, h('i', { class: 'band' }), h('i', { class: 'now' }));
    this.el = h('div', { class: 'clay', role: 'dialog', 'aria-label': '도자기' }, this.cv, this.v3, this.bar, this.fire, this.tip, this.big, this.side, h('button', { class: 'cl-x', 'aria-label': '닫기', onclick: () => this.leave() }, '✕')); document.body.append(this.el);
    const at = (e) => { const r = this.cv.getBoundingClientRect(); return { x: (e.clientX - r.left - this.cx) / this.s, y: (e.clientY - r.top - this.H) / this.s }; };
    this.cv.addEventListener('pointerdown', (e) => { e.preventDefault(); if (this.mode === 'kiln') return this.puff(); if (this.mode === 'wheel') { this.ptr = at(e); this.pid = e.pointerId; this.cv.setPointerCapture?.(e.pointerId); this.touched = true; } }); this.cv.addEventListener('pointermove', (e) => { if (this.ptr && e.pointerId === this.pid) this.ptr = at(e); });
    for (const k of ['pointerup', 'pointercancel']) this.cv.addEventListener(k, (e) => { if (e.pointerId === this.pid) this.ptr = null; });
    this.keys = (e) => { if (e.code === 'Escape') this.leave(); else if (e.code === 'Space' && this.mode === 'kiln') { e.preventDefault(); if (!e.repeat) this.puff(); } e.stopPropagation(); }; window.addEventListener('keydown', this.keys, true); this.fit = () => this._fit(); window.addEventListener('resize', this.fit);
    this.offs = [['clay', (m) => this.on(m)], ['inv', () => { if (this.mode === 'pick') this.draw(); }], ['life', () => { if (this.mode === 'pick') this.draw(); }], ['close', () => { this.o.onClose = null; this.close(); }]].map(([k, f]) => events.on(k, f)); game.clay = this; this.draw(); this._fit(); this.frame = this.frame.bind(this); this.raf = requestAnimationFrame(this.frame);
  }
  get lv() { return state.life?.clay?.lv || 1; }
  get easy() { return hasPerk(state.life, 'clay', 0) ? 0.018 : 0; }
  async leave() { if (['wheel', 'paint', 'kiln'].includes(this.mode) && !(await askBox('지금 나가면 빚던 그릇은 사라집니다. 나갈까요?', { ok: '나가기', danger: true }))) return; this.close(); }
  close() { if (this.dead) return; this.dead = true; open = null; if (this.mode !== 'done' && this.mode !== 'pick') net.send({ t: 'clay', a: 'quit' }); cancelAnimationFrame(this.raf); for (const f of this.offs) f?.(); window.removeEventListener('keydown', this.keys, true); window.removeEventListener('resize', this.fit); this.view?.dispose(); this.el.remove(); this.o.onClose?.(); }
  _fit() {
    const w = innerWidth, H = innerHeight, d = Math.min(2, devicePixelRatio || 1); this.s = H / 390; this.w = w; this.H = H; this.d = d; this.cx = (w - (this.side.offsetWidth || 260)) / 2 + 12; this.cv.width = w * d; this.cv.height = H * d; this.el.style.setProperty('--cx', `${this.cx}px`); this.el.style.setProperty('--s', this.s);
    const bake = (f) => { const b = document.createElement('canvas'); b.width = w * d; b.height = H * d; const c = b.getContext('2d'); c.scale(d * this.s, d * this.s); c.translate(this.cx / this.s, 390); f(c, -this.cx / this.s - 4, (w - this.cx) / this.s + 4); return b; }; this.bg = [bake((c, a, b) => { paintShed(c, a, b); paintTools(c); }), bake(paintKiln)]; this.view?.size();
  }

  // ---------------------------------------------------------------- 서버의 말
  on(m) {
    if (m.s === 'wheel') { this.mode = 'wheel'; this.t0 = performance.now(); this.prof = LUMP.slice(); this.touched = false; this.warn = 0; this.game.sfx.play('charge'); this.draw(); }
    else if (m.s === 'shape') { this.mode = 'paint'; this.a100 = m.a; this.glaze = GLAZES[this.glaze].lv <= this.lv ? this.glaze : 'ash'; this.pop(m.a >= 88 ? '본에 꼭 맞습니다!' : m.a >= 66 ? '모양이 곱습니다' : '제멋이 있습니다', `모양 ${m.a}점`, m.a >= 88 ? '#ffd86a' : '#e8f0ff'); this.draw(); this.show(); }
    else if (m.s === 'kiln') { this.mode = 'kiln'; this.res = null; this.view?.hide(); this.wide = m.wide || 0; this.K = newKiln(); this.puffs = []; this.want = false; this.t0 = performance.now(); this.draw(); this.game.sfx.play('swell'); }
    else if (m.s === 'done') { this.res = m; this.openAt = Math.max(this.t + 0.2, (this.shut || 0) + 1.3); }
    else if (m.s === 'end') { this.mode = 'pick'; if (m.why) this.game.hud.toast(m.why, 'warn'); this.draw(); }
  }
  pop(a, b, c = '#ffd86a') { this.big.replaceChildren(h('b', { style: { color: c } }, a), b ? h('span', null, b) : ''); this.big.classList.remove('on', 'stay'); void this.big.offsetWidth; this.big.classList.add('on'); }
  async show(q = null) { const { PotView } = await import('./potview.js'); if (this.dead) return; this.view ||= new PotView(this.v3); this.view.set({ k: this.k, p: this.prof.map((v) => Math.round(v * 100)), g: this.glaze, m: this.pat, q: q === 3 ? 3 : 0 }, q === null); }
  say(s) { if (this.tip.textContent !== s) { this.tip.textContent = s; this.tip.classList.toggle('on', !!s); } }

  // ---------------------------------------------------------------- 오른쪽 칸
  draw() {
    const P = POTS[this.k], lv = this.lv, m = this.mode, L = state.life?.clay, need = (id, n) => { const x = countItem(id); return h('div', { class: 'ing' + (x >= n ? '' : ' lack') }, h('span', { class: 'ing-ico', html: itemIcon(id) }), h('span', null, ITEMS[id].name), h('b', null, `${x}/${n}`)); };
    this.el.dataset.m = m; let body;
    if (m === 'pick') {
      const lack = countItem('chalheuk') < P.clay ? '찰흙' : countItem('pine_log') < 2 ? '땔감' : '';
      body = [h('div', { class: 'cl-name' }, h('b', null, '무엇을 빚을까요'), h('small', null, `도자기 Lv.${lv}`)), h('div', { class: 'cl-list scroll' }, POT_IDS.map((k) => h('button', { class: (k === this.k ? 'on' : '') + (POTS[k].lv > lv ? ' low' : ''), onclick: () => { this.k = k; this.draw(); } }, h('i', { html: itemIcon(potItem(k)) }), h('span', null, POTS[k].name), POTS[k].lv > lv ? h('small', null, `Lv.${POTS[k].lv}`) : null))),
        h('p', { class: 'cl-desc' }, P.desc), h('div', { class: 'cl-need' }, need('chalheuk', P.clay), need('pine_log', 2)), h('div', { class: 'cl-btns' }, h('button', { class: 'btn primary', disabled: P.lv > lv || !!lack, onclick: () => net.send({ t: 'clay', a: 'start', k: this.k, npc: this.o.npc }) }, P.lv > lv ? `도자기 Lv.${P.lv} 필요` : lack ? `${josa(lack, '이')} 모자랍니다` : '물레 돌리기'))];
    } else if (m === 'wheel') {
      this.like = h('b', null, '0%'); this.likeBar = h('i'); this.okBtn = h('button', { class: 'btn primary', disabled: true, onclick: () => this.send() }, '다 빚었다'); body = [h('div', { class: 'cl-name' }, h('b', null, P.name), h('small', null, '흙을 밀고 당겨 점선에 맞추세요')), h('div', { class: 'cl-like' }, h('small', null, '본과 닮음'), this.like, h('div', null, this.likeBar)), h('ul', { class: 'cl-how' }, h('li', null, '흙 겉면을 안쪽으로 밀면 잘록해집니다'), h('li', null, '바깥으로 끌면 불룩해집니다'), h('li', null, '위아래로 천천히 훑으면 결이 고와집니다')), h('div', { class: 'cl-btns' }, this.okBtn)];
    } else if (m === 'paint') {
      body = [h('div', { class: 'cl-name' }, h('b', null, '빛깔과 무늬'), h('small', null, `모양 ${this.a100}점`)), h('div', { class: 'cl-glz' }, GLAZE_IDS.map((g) => { const G = GLAZES[g], no = G.lv > lv; return h('button', { class: (g === this.glaze ? 'on' : '') + (no ? ' low' : ''), disabled: no, onclick: () => { this.glaze = g; this.draw(); this.show(); } }, h('i', { style: { background: `radial-gradient(circle at 34% 30%, ${G.l}, ${G.c} 48%, ${G.d})` } }), h('span', null, G.name), no ? h('small', null, `Lv.${G.lv}`) : null); })),
        h('div', { class: 'cl-pat' }, PAT_IDS.map((g) => { const no = PAT_LV[g] > lv; return h('button', { class: (g === this.pat ? 'on' : '') + (no ? ' low' : ''), disabled: no, onclick: () => { this.pat = g; this.draw(); this.show(); } }, h('i', { html: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round">${PAT_ICON[g]}</svg>` }), h('span', null, PATS[g]), no ? h('small', null, `Lv.${PAT_LV[g]}`) : null); })),
        h('div', { class: 'cl-btns' }, h('button', { class: 'btn primary', onclick: () => net.send({ t: 'clay', a: 'fire', g: this.glaze, m: this.pat }) }, '가마에 넣기'))];
    } else if (m === 'kiln') {
      const b = h('button', { class: 'cl-puff', html: uiIcon('flame') }, null); b.append(h('b', null, '풀무')); b.addEventListener('pointerdown', (e) => { e.preventDefault(); this.puff(); }); this.okBar = h('i'); this.okNum = h('b', null, '0%');
      body = [h('div', { class: 'cl-name' }, h('b', null, '불 맞추기'), h('small', null, '풀무를 밟아 불을 밝은 띠 안에 붙들어 두세요')), h('div', { class: 'cl-like' }, h('small', null, '알맞은 불'), this.okNum, h('div', null, this.okBar)), h('div', { class: 'cl-mid' }, b)];
    } else if (m === 'done') {
      const r = this.res, own = state.home?.lv, pots = state.home?.pots || [];
      body = [h('div', { class: 'cl-name' }, h('b', { class: 'q' + r.q }, r.q ? ITEMS[r.item].name : '깨진 그릇'), h('small', null, r.q ? P.desc : '금이 가는 소리가 났습니다. 옹기장이도 셋 중 하나는 깹니다.')), h('div', { class: 'cl-score' }, [['모양', r.a], ['불', r.b]].map(([n, v]) => h('div', null, h('span', null, n), h('div', null, h('i', { style: { width: v + '%' } })), h('b', null, v)))),
        r.q ? h('div', { class: 'cl-got' }, h('i', { html: itemIcon(r.item) }), h('span', null, r.n ? `${r.n}개를 얻었습니다` : '가방이 가득 차 받지 못했습니다'), h('small', null, `도자기 경험 ${Math.round(potXp(this.k, r.q))}`)) : null,
        r.q && own && !this.kept ? h('div', { class: 'cl-keep' }, h('small', null, '우리 집에 작품으로 남기기'), h('div', null, [0, 1, 2].map((i) => h('button', { onclick: async () => { if (pots[i] && !(await askBox(`${i + 1}번 자리의 ${POTS[pots[i].k].name} 대신 이 그릇을 남길까요?`))) return; net.send({ t: 'clay', a: 'keep', i }); this.kept = i + 1; this.draw(); } }, pots[i] ? h('i', { html: itemIcon(potItem(pots[i].k)) }) : h('i', { class: 'no' }, '+'), h('small', null, pots[i] ? POTS[pots[i].k].name : '빈자리'))))) : this.kept ? h('p', { class: 'cl-desc' }, `우리 집 보관함에 '내 작품 ${['첫째', '둘째', '셋째'][this.kept - 1]}'로 넣어 두었습니다.`) : null,
        h('div', { class: 'cl-btns' }, h('button', { class: 'btn primary', onclick: () => { this.mode = 'pick'; this.kept = 0; this.view?.hide(); this.big.classList.remove('on', 'stay'); this.prof = LUMP.slice(); this.draw(); } }, '또 빚기'), h('button', { class: 'btn', onclick: () => this.close() }, '그만'))];
    } else body = [];
    this.side.replaceChildren(...body.filter(Boolean));
  }
  send() { if (this.mode !== 'wheel') return; this.mode = 'wait'; this.ptr = null; net.send({ t: 'clay', a: 'shape', p: this.prof.map((v) => Math.round(clamp(v, 0.16, 1.12) * 100)) }); }
  puff() { if (this.mode !== 'kiln') return; this.want = true; this.squash = 1; this.game.sfx.play('bellows'); if (state.settings.vibrate !== false) navigator.vibrate?.(9); }

  // ---------------------------------------------------------------- 한 장면
  frame(now) {
    if (this.dead) return; this.raf = requestAnimationFrame(this.frame); const dt = Math.min(0.05, (now - (this.last || now)) / 1000); this.last = now; this.t += dt; this.squash = Math.max(0, this.squash - dt * 4.2);
    const c = this.c, k = this.d * this.s, fire = ['kiln', 'open'].includes(this.mode) || (this.mode === 'done'); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(this.bg[fire ? 1 : 0], 0, 0); c.setTransform(k, 0, 0, k, this.cx * this.d, this.H * this.d);
    if (fire) this._kiln(c, dt, now); else this._wheel(c, dt, now); this.view?.tick(dt);
  }
  get dim() { const P = POTS[this.k], s = Math.min(212 / P.h, 122 / P.w); return [P.w * s, P.h * s]; }
  _wheel(c, dt, now) {
    const on = this.mode === 'wheel', [R, H] = this.dim, T = POTS[this.k].prof; this.a = (this.a + dt * (on ? 9 : this.mode === 'pick' ? 1.1 : 0.4)) % TAU; paintWheel(c, this.a, WY); let tip = '';
    if (on) {
      const el = (now - this.t0) / 1000, left = WHEEL.sec - el; this.bar.firstChild.style.width = `${clamp(left / WHEEL.sec) * 100}%`; this.bar.lastChild.textContent = `${Math.max(0, Math.ceil(left))}`; this.bar.classList.toggle('low', left < 8); this.okBtn.disabled = el < WHEEL.min; if (left <= 0) return this.send();
      if (this.ptr) { const y = clamp((WY - this.ptr.y) / H), r = clamp(Math.abs(this.ptr.x) / R, 0.16, 1.12), i = Math.round(y * (N - 1)), was = this.prof[i]; if (this.ptr.y < WY + 34 && this.ptr.y > WY - H - 46) { this.prof = press(this.prof, y, r, Math.min(0.5, dt * 5.4)); const mv = Math.abs(this.prof[i] - was); this.near = Math.min(1, this.near + dt * 6); if (mv > 0.004 && Math.random() < 0.5) this.bits.push({ x: Math.sign(this.ptr.x || 1) * was * R, y: this.ptr.y, vx: (Math.random() - 0.2) * 90 * Math.sign(this.ptr.x || 1), vy: -40 - Math.random() * 70, t: 0.5, r: 1.5 + Math.random() * 2.6 }); if (now - (this.squish || 0) > 260 && mv > 0.003) { this.squish = now; this.game.sfx.play('clay', { rate: 0.9 + Math.random() * 0.3, gain: 0.7 }); } } } else this.near = Math.max(0, this.near - dt * 4);
      const a = Math.round(shapeScore(this.k, this.prof, this.easy) * 100); if (a !== this._a) { this._a = a; this.like.textContent = `${a}%`; this.likeBar.style.width = `${a}%`; this.likeBar.className = a >= 88 ? 'hi' : a >= 66 ? 'mid' : ''; } tip = !this.touched ? '흙 겉면에 손가락을 대고 천천히 밀거나 당겨 보세요' : a >= 90 ? '본과 꼭 닮았습니다!' : '';
    }
    const raw = this.mode === 'pick', prof = raw ? T : this.prof;
    if (raw) { c.globalAlpha = 0.92; paintPot(c, T, R, H, { y0: WY - 2, col: RAW, t: this.a, wet: 0.2 }); c.globalAlpha = 1; } else if (on || this.mode === 'wait') { const j = this.ptr ? Math.sin(now * 0.05) * 0.8 * this.near : 0; paintPot(c, prof, R, H, { y0: WY - 2, x: j, col: RAW, t: this.a, wet: 0.42 }); }
    if (on) {
      // 본: 맞은 마디는 금빛, 어긋난 마디는 흰 점선과 화살표
      const [r, l] = outline(T, R, H, WY - 2), bad = T.map((v, i) => this.prof[i] - v); c.lineCap = 'round';
      for (const [P, d] of [[r, 1], [l, -1]]) for (let i = 0; i < N - 1; i++) { const ok = Math.abs(bad[i]) < 0.045 + this.easy && Math.abs(bad[i + 1]) < 0.045 + this.easy; c.setLineDash(ok ? [] : [7, 7]); for (const [w, col] of [[ok ? 6 : 5, 'rgba(40,18,14,0.55)'], [ok ? 3.4 : 2.8, ok ? '#ffd45c' : '#fffaf0']]) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); c.moveTo(P[i][0] + d * 1.5, P[i][1]); c.lineTo(P[i + 1][0] + d * 1.5, P[i + 1][1]); c.stroke(); } } c.setLineDash([]);
      let w = 0; for (let i = 1; i < N; i++) if (Math.abs(bad[i]) > Math.abs(bad[w])) w = i; if (Math.abs(bad[w]) > 0.07 && !this.ptr) { const s = bad[w] > 0 ? -1 : 1, q = Math.sin(now * 0.008) * 5; for (const d of [1, -1]) { const x = d * (Math.max(this.prof[w], T[w]) * R + 26 + q * s), y = r[w][1]; c.fillStyle = '#ffe08a'; c.strokeStyle = 'rgba(40,18,14,0.8)'; c.lineWidth = 3; c.beginPath(); c.moveTo(x + d * s * 13, y); c.lineTo(x - d * s * 5, y - 11); c.lineTo(x - d * s * 5, y + 11); c.closePath(); c.stroke(); c.fill(); } }
      const f = this.ptr ? clamp((WY - this.ptr.y) / H) : 0.3, q = f * (N - 1), i = Math.min(N - 2, Math.floor(q)), e = this.prof[i] + (this.prof[i + 1] - this.prof[i]) * (q - i), hx = e * R + 2 + (1 - this.near) * 70, hy = WY - f * H + (1 - this.near) * 40; c.globalAlpha = 0.35 + this.near * 0.65; paintHand(c, hx, hy, 1, this.near); paintHand(c, -hx, hy, -1, this.near); c.globalAlpha = 1;
    }
    for (const b of this.bits) { b.t -= dt; b.vy += 420 * dt; b.x += b.vx * dt; b.y += b.vy * dt; c.fillStyle = RAW[1]; c.beginPath(); c.arc(b.x, b.y, b.r, 0, TAU); c.fill(); } this.bits = this.bits.filter((b) => b.t > 0).slice(-40); this.say(tip);
  }
  _kiln(c, dt, now) {
    const P = POTS[this.k], K = this.K, pot = { prof: this.prof, w: P.w, h: P.h }; let heat = this.heat || KILN.start, tip = '';
    if (this.mode === 'kiln') {
      const n = Math.min(KILN_STEPS, Math.floor((now - this.t0) / KILN.step)); while (K.k < n) { const p = this.want; if (p) { this.puffs.push(K.k + 1); this.want = false; } stepKiln(K, p, this.wide); } heat = K.h; const [a, b] = kilnBand(K.k * KILN.step, this.wide), ok = heat >= a && heat <= b, el = K.k / KILN_STEPS;
      const B = this.fire.children; B[0].style.bottom = `${a * 100}%`; B[0].style.height = `${(b - a) * 100}%`; B[1].style.bottom = `${heat * 100}%`; this.fire.classList.toggle('ok', ok); this.bar.firstChild.style.width = `${(1 - el) * 100}%`; this.bar.lastChild.textContent = `${Math.ceil((1 - el) * KILN.sec)}`; this.bar.classList.remove('low'); const r = Math.round(clamp((K.ok / Math.max(1, K.n2 || 0)) * 1.12) * 100); this.okNum.textContent = `${r}%`; this.okBar.style.width = `${r}%`; this.okBar.className = r >= 72 ? 'hi' : r >= 45 ? 'mid' : '';
      tip = ok ? '' : heat < a ? '불이 약합니다 — 풀무를 밟으세요' : '너무 셉니다 — 잠깐 두세요'; if (ok && now - (this.crk || 0) > 700) { this.crk = now; this.game.sfx.play('fire', { gain: 0.5 }); } if (K.k >= KILN_STEPS) { this.mode = 'open'; this.shut = this.t; net.send({ t: 'clay', a: 'done', f: this.puffs }); this.draw(); }
    } else if (this.mode === 'open') { heat = Math.max(0.12, heat - dt * 0.42); tip = '불을 줄이고 가마가 식기를 기다립니다…'; if (this.res && this.t > this.openAt) this.reveal(); if (this.t - this.shut > 9) { this.game.hud.toast('가마터와 이어지지 않아 그만두었습니다.', 'warn'); this.close(); return; } }
    else heat = 0.16 + Math.sin(now * 0.004) * 0.03;
    this.heat = heat; paintHeat(c, this.t, heat, this.mode === 'done' ? null : pot); paintBellows(c, 236, this.squash); if (this.mode === 'done' && this.res.q) this._rays(c); this.say(tip);
    if (heat > 0.3 && Math.random() < heat * 0.5) this.bits.push({ x: (Math.random() - 0.5) * 120, y: -90 - Math.random() * 90, vx: (Math.random() - 0.5) * 60, vy: -90 - Math.random() * 120, t: 1.1, r: 1.4 + Math.random() * 1.6 }); c.save(); c.globalCompositeOperation = 'lighter'; for (const b of this.bits) { b.t -= dt; b.x += b.vx * dt; b.y += b.vy * dt; c.globalAlpha = clamp(b.t); c.fillStyle = mix('#ff7a2a', '#ffe28a', clamp(b.t)); c.beginPath(); c.arc(b.x, b.y, b.r, 0, TAU); c.fill(); } c.restore(); this.bits = this.bits.filter((b) => b.t > 0).slice(-60);
  }
  _rays(c) { const q = this.res.q, e = ease((this.t - this.doneAt) / 0.8), y = -196; c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(0, y, 10, 0, y, 230 * e + 1); g.addColorStop(0, q === 3 ? 'rgba(255,220,130,0.55)' : 'rgba(255,214,160,0.3)'); g.addColorStop(1, 'rgba(255,200,120,0)'); c.fillStyle = g; c.fillRect(-300, y - 230, 600, 460); if (q === 3) { c.translate(0, y); c.rotate(this.t * 0.16); for (let i = 0; i < 14; i++) { c.rotate(TAU / 14); c.fillStyle = `rgba(255,226,150,${0.1 + (i % 2) * 0.07})`; c.beginPath(); c.moveTo(0, 0); c.lineTo(-19, -290 * e); c.lineTo(19, -290 * e); c.closePath(); c.fill(); } } c.restore(); }
  reveal() {
    const r = this.res; this.mode = 'done'; this.doneAt = this.t; this.say(''); if (r.q) this.show(r.q); this.game.sfx.play(r.q === 3 ? 'fanfare' : r.q ? 'clear' : 'crack'); if (state.settings.vibrate !== false) navigator.vibrate?.(r.q === 3 ? [30, 40, 60] : 20);
    this.pop(['쨍그랑…', '쓸 만한 그릇', '잘 빚은 그릇', '명품!'][r.q], '', ['#aeb8cf', '#e8f0ff', '#a8ecc0', '#ffd45c'][r.q]); this.big.classList.add('stay'); this.draw();
  }
}
export const openClay = (game, o) => new Clay(game, o);

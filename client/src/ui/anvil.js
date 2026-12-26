// 모루 화면: 장비를 올려놓고 때에 맞춰 망치를 세 번 내려친다. 숨을 죽이는 짧은 순간 뒤에 결과가 터진다.
//   실패하면 빠져나온 불기운을 불똥이가 받아먹고 자란다(shared/forging.js 의 정성)
import './anvil.css';
import { FORGE, WAKES, forgeInfo, forgeChance, flameSize, feedValue, feedNeed, jarCost, judgeHit, wakeOf, maxEnhance } from '@shared/forging.js';
import { equipStats } from '@shared/formulas.js';
import { ITEMS } from '@shared/items.js';
import { josa } from '@shared/josa.js';
import { state, events, countItem } from '../state.js';
import { net } from '../net.js';
import { h, fmt, itemTile, itemLabel, itemColor, pct } from './dom.js';
import { itemIcon, uiIcon } from './icons.js';
import { FLAMES, ease, mix, rgba, paintRoom, paintFire, paintAnvil, paintHammer, paintBul, paintTiger, sprites } from './anvilart.js';

const TAU = Math.PI * 2, pick = (a) => a[Math.floor(Math.random() * a.length)], clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const SAY = {
  idle: [['추워… 뭐라도 태우자.', '불씨가 작다고 얕보지 마.', '배고파. 실패 하나만 줘.'], ['슬슬 몸이 데워진다!', '좋아, 어디 한번 때려 봐.'], ['불기운이 제법 올랐어.', '지금이면 쇠가 말을 들을걸?'], ['와, 온몸이 근질근질해!', '이 정도면 고집 센 쇠도 녹아.'], ['나 지금 최고로 뜨거워!', '파란 불이다! 지금 안 치면 언제 쳐?']],
  low: ['솔직히… 거의 안 될 것 같은데.', '이건 배짱이야, 배짱.'], bare: ['금줄도 안 둘렀어? 간도 크다.', '미끄러져도 난 몰라. 난 맛있지만.'], rope: ['금줄 냄새! 미끄러질 일은 없겠네.'], sure: ['이건 눈 감고도 돼.', '에이, 심심한 쇠네.'],
  hit: ['그렇지!', '쨍!', '좋아!'], miss: ['앗, 헛손질!', '박자, 박자!'], hush: ['쉿…', '…', '잠깐, 들린다.'],
  ok: ['됐다! 봤지?', '쇠가 웃었어!', '내 덕인 거 알지?'], wake: ['으아, 범이다!', '깨어났어! 나 안 울었어!'], fail: ['꿀꺽. 이 맛에 산다니까.', '냠. 아깝지만 맛있다.', '괜찮아, 내가 다 먹었어.', '다음엔 더 뜨겁게 해 줄게.'], fell: ['어… 한 칸 미끄러졌어. 미안.', '으앙, 그래도 두 배로 먹었어.'], fed: ['바삭바삭!', '녹슨 맛도 나쁘지 않네.', '하나 더!'], full: ['배불러. 이제 실패만 먹을래.'],
};
let open = null;
export const anvilOpen = () => !!open;

export class Anvil {
  // o: { where, slot } 두드릴 장비가 있는 곳, npc 대장장이의 id, onClose
  constructor(game, o) {
    open?.close(); open = this; Object.assign(this, { game, o, t: 0, last: 0, mode: 'ready', rope: true, parts: [], rings: [], motes: [], shake: 0, heat: 0, flash: 0, dim: 0, swing: 1, mood: 'idle', moodT: 0, bul: flameSize(state.fg.s), gulp: 0, tiger: null, item: { s: 1, y: 0, r: 0, gray: 0 }, hits: [], marks: [], dead: false, sheet: null });
    this.cv = h('canvas', { class: 'av-cv' }); this.c = this.cv.getContext('2d'); this.side = h('div', { class: 'av-side' }); this.bubble = h('div', { class: 'av-say' }); this.path = h('div', { class: 'av-path' }); this.big = h('div', { class: 'av-big' }); this.pips = h('div', { class: 'av-pips' }, [0, 1, 2].map(() => h('i'))); this.jarBox = h('div', { class: 'av-tools' }); this.sheetEl = h('div', { class: 'av-sheet hidden' });
    this.el = h('div', { class: 'anvil', role: 'dialog', 'aria-label': '강화' }, this.cv, h('div', { class: 'av-dark' }), this.path, this.pips, this.big, this.bubble, this.jarBox, this.side, this.sheetEl, h('button', { class: 'av-x', 'aria-label': '닫기', onclick: () => this.close() }, '✕'));
    document.body.append(this.el);
    this.cv.addEventListener('pointerdown', (e) => { e.preventDefault(); this.tap(); }); this.keys = (e) => { if (e.code === 'Escape') this.close(); else if (e.code === 'Space' || e.code === 'KeyJ') { e.preventDefault(); if (!e.repeat) this.tap(); } e.stopPropagation(); }; window.addEventListener('keydown', this.keys, true);
    this.fit = () => this._fit(); window.addEventListener('resize', this.fit); this._fit();
    this.offs = [['enh', (m) => this.onEnh(m)], ['fg', () => this._fg()], ['fed', (m) => this.onFed(m)], ['inv', () => this.draw()], ['me', (m) => { if (m.gold !== undefined) this.draw(); }], ['eq', () => this.draw()], ['close', () => { this.o.onClose = null; this.close(); }]].map(([k, f]) => events.on(k, f));
    this.game.anvil = this; this._load(); this.draw(); this.idleSay(); this.frame = this.frame.bind(this); this.raf = requestAnimationFrame(this.frame);
  }
  get it() { const { where, slot } = this.o; return (where === 'eq' ? state.eq?.[slot] : state.inv?.[slot]) || null; }
  get info() { return forgeInfo(this.it, state.fg.s); }
  close() { if (this.dead) return; this.dead = true; open = null; cancelAnimationFrame(this.raf); clearTimeout(this.wait); for (const f of this.offs) f?.(); window.removeEventListener('keydown', this.keys, true); window.removeEventListener('resize', this.fit); this.el.remove(); this.o.onClose?.(); }
  _fit() {
    const w = innerWidth, H = innerHeight, d = Math.min(2, devicePixelRatio || 1); this.k = H / 390; this.cx = ((w - this.side.offsetWidth) / 2 || w * 0.36) + 30 * this.k; this.bx = Math.max(-262, 74 - this.cx / this.k); this.w = w; this.H = H; this.d = d; this.cv.width = w * d; this.cv.height = H * d;
    const bg = document.createElement('canvas'); bg.width = w * d; bg.height = H * d; const c = bg.getContext('2d'); c.scale(d * this.k, d * this.k); c.translate(this.cx / this.k, 390); paintRoom(c, -this.cx / this.k - 4, (w - this.cx) / this.k + 4); this.bg = bg; this.el.style.setProperty('--cx', `${this.cx}px`); this.el.style.setProperty('--bx', `${this.cx + this.bx * this.k}px`);
  }
  async _load() { const it = this.it; if (!it) return; const col = (wakeOf((it.e || 0) + 1) || wakeOf(it.e))?.c || (it.e >= 6 ? '#8fd8ff' : '#ffc86a'), key = it.id + col; if (key === this.key) return; this.key = key; this.col = col; try { const s = await sprites(itemIcon(it.id), col); if (this.key === key) this.sp = s; } catch (e) { console.error('강화 그림', e); } }

  // ---------------------------------------------------------------- 글과 단추
  say(k, i = null) { const a = i === null ? SAY[k] : SAY[k][i]; this.bubble.textContent = pick(a); this.bubble.classList.remove('on'); void this.bubble.offsetWidth; this.bubble.classList.add('on'); this.sayAt = this.t; }
  idleSay() { const i = this.info; if (!i) return this.say('sure'); if (i.chance >= 1) return this.say('sure'); if (i.rope) return this.say(this.ropeOn ? 'rope' : 'bare'); if (i.chance < 0.12) return this.say('low'); this.say('idle', flameSize(state.fg.s)); }
  setMood(m, sec = 1.4) { this.mood = m; this.moodT = sec; }
  get ropeOn() { const i = this.info; return !!i?.rope && this.rope && countItem('geumjul') >= i.rope; }
  _fg() { if (this.mode !== 'hush') this.draw(); }
  lack(i) { return countItem(i.stone) < i.n ? ITEMS[i.stone].name : i.star && countItem('star_iron') < i.star ? '별쇠' : state.me.gold < i.gold ? '엽전' : ''; }
  draw() {
    if (this.dead || this.mode === 'hush') return; const it = this.it; if (!it) return this.close(); const i = this.info, e = it.e || 0, S = state.fg.s, busy = this.mode !== 'ready' && this.mode !== 'done';
    const top = maxEnhance(it.id), w = wakeOf(e);
    // 위쪽: 깨움의 길
    this.path.replaceChildren(...(top > FORGE.max ? WAKES.map((x, k) => h('span', { class: e > FORGE.max + k ? 'on' : e === FORGE.max + k ? 'next' : '', style: { '--c': x.c } }, h('i'), x.name)) : [h('span', { class: 'plain' }, `+${e} / +${top}`)]));
    const need = (icon, name, have, want) => h('div', { class: 'ing' + (have >= want ? '' : ' lack') }, h('span', { class: 'ing-ico', html: icon }), h('span', null, name), h('b', null, name === '엽전' ? fmt(want) : `${fmt(have)}/${want}`));
    let main;
    if (!i) main = [h('p', { class: 'av-top' }, '더는 두드릴 데가 없습니다. 이 쇠는 다 자랐습니다.')];
    else {
      const a = equipStats(it), b = equipStats({ ...it, e: e + 1 }), diff = [['공격력', a.atk, b.atk], ['방어력', a.def, b.def], ['체력', a.hp, b.hp]].filter((x) => x[1] !== x[2]), lack = this.lack(i), rope = this.ropeOn, base = forgeChance(e, 0);
      main = [
        h('div', { class: 'av-diff' }, !diff.length ? '조금 더 단단해집니다' : diff.map(([n, x, y]) => h('span', null, n, h('b', null, fmt(x)), '→', h('b', { class: 'up' }, fmt(y))))),
        h('div', { class: 'av-ch' }, h('small', null, '될 확률'), h('b', { class: i.chance >= 0.6 ? 'hi' : i.chance < 0.15 ? 'lo' : '' }, i.chance >= 1 ? '반드시' : pct(i.chance)), i.chance < 1 ? h('div', { class: 'av-bar' }, h('i', { class: 'b', style: { width: pct(base) } }), h('i', { class: 's', style: { left: pct(base), width: pct(i.chance - base) } })) : null),
        i.chance < 1 ? h('div', { class: 'av-fire' }, h('span', null, '정성', h('b', null, S)), h('div', { class: 'av-bar f' }, h('i', { style: { width: pct(clamp(S / (i.soft * 1.6))) } }), h('u', { style: { left: pct(1 / 1.6) } })), h('small', null, S < i.soft ? `알맞은 정성 ${i.soft}` : '충분히 뜨겁습니다')) : null,
        h('div', { class: 'av-need' }, need(itemIcon(i.stone), ITEMS[i.stone].name, countItem(i.stone), i.n), i.star ? need(itemIcon('star_iron'), '별쇠', countItem('star_iron'), i.star) : null, need(uiIcon('coin'), '엽전', state.me.gold, i.gold)),
        i.rope ? h('button', { class: 'av-rope' + (rope ? ' on' : ''), disabled: busy, onclick: () => { if (countItem('geumjul') < i.rope) { this.game.hud.toast(`금줄이 ${i.rope}개 있어야 합니다. 볏짚으로 꼬거나 별쇠 대장간에서 살 수 있습니다.`, 'warn'); return; } this.rope = !this.rope; this.draw(); this.idleSay(); } }, h('i', { html: itemIcon('geumjul') }), h('span', null, h('b', null, `금줄 두르기 (${countItem('geumjul')}/${i.rope})`), h('small', null, rope ? '실패해도 물러나지 않습니다' : '실패하면 반은 물러나지만, 정성은 두 배'))) : i.chance < 1 ? h('small', { class: 'av-safe' }, '실패해도 장비는 그대로입니다') : null,
        h('div', { class: 'av-btns' }, h('button', { class: 'btn primary', disabled: busy || !!lack, onclick: () => this.start() }, lack ? `${josa(lack, '이')} 모자랍니다` : '망치 들기'), h('button', { class: 'btn', disabled: busy || !!lack, title: '망치질 없이 한 번에', onclick: () => this.quick() }, '바로')),
      ];
    }
    this.side.replaceChildren(h('div', { class: 'av-name' }, h('b', { style: { color: w?.c || itemColor(it) } }, itemLabel(it)), i ? h('em', null, i.wake ? h('i', { style: { color: i.wake.c } }, `「${i.wake.name}」`) : `+${e + 1}`, ' 에 도전') : null), ...main.filter(Boolean));
    this.jarBox.replaceChildren(h('button', { disabled: busy, onclick: () => this.openSheet('feed') }, h('i', { html: uiIcon('bag') }), '먹이 주기'), h('button', { disabled: busy, onclick: () => this.openSheet('jar') }, h('i', { class: 'pot' }), '불씨 단지'));
    this.el.classList.toggle('busy', busy); if (this.sheet) this.drawSheet();
  }
  openSheet(k) { this.sheet = this.sheet === k ? null : k; this.picked = new Set(); this.drawSheet(); }
  drawSheet() {
    const S = this.sheetEl, k = this.sheet; S.classList.toggle('hidden', !k); if (!k) return; const F = state.fg, x = h('button', { class: 'av-sx', onclick: () => this.openSheet(k) }, '닫기');
    if (k === 'jar') return S.replaceChildren(h('h4', null, '불씨 단지', x), h('p', null, '지금 정성을 담아 두었다가, 쇠를 바꿔 두드릴 때 꺼내 씁니다. 담긴 단지를 고르면 서로 바뀝니다.'), h('div', { class: 'av-jars' }, Array.from({ length: FORGE.jars }, (_, i) => { const v = F.jar[i] || 0, cost = jarCost(Math.max(v, F.s)); return h('button', { class: 'av-jar f' + flameSize(v) + (v ? '' : ' none'), disabled: (!v && !F.s) || state.me.gold < cost, onclick: () => net.send({ t: 'enhance', a: 'jar', npc: this.o.npc, i }) }, h('i'), h('b', null, v ? `정성 ${v}` : '비었음'), h('small', null, v ? '바꾸기' : '담기', ` · ${fmt(cost)}`)); })));
    const slots = (state.inv || []).map((it, i) => (feedValue(it) > 0 && !(this.o.where === 'inv' && this.o.slot === i) ? i : -1)).filter((i) => i >= 0); for (const i of this.picked) if (!slots.includes(i)) this.picked.delete(i);
    const v = [...this.picked].reduce((n, i) => n + feedValue(state.inv[i]), 0); let s = F.s, m = F.m + v; while (s < FORGE.feedMax && m >= feedNeed(s)) { m -= feedNeed(s); s++; }
    S.replaceChildren(h('h4', null, '먹이 주기', x), h('p', null, F.s >= FORGE.feedMax ? '불똥이가 배부릅니다. 이제는 실패만 먹습니다.' : `안 쓰는 장비를 먹이면 정성이 ${FORGE.feedMax}까지 오릅니다. 먹인 장비는 돌아오지 않습니다.`),
      slots.length ? h('div', { class: 'av-feed scroll' }, slots.map((i) => itemTile(state.inv[i], { selected: this.picked.has(i), onClick: () => { this.picked.has(i) ? this.picked.delete(i) : this.picked.add(i); this.drawSheet(); } }))) : h('p', { class: 'av-none' }, '가방에 먹일 장비가 없습니다.'),
      h('div', { class: 'av-frow' }, h('button', { class: 'btn small', disabled: !slots.length, onclick: () => { for (const i of slots) if ((state.inv[i].r || 0) <= 1 && !state.inv[i].e) this.picked.add(i); this.drawSheet(); } }, '고급까지 고르기'), h('span', null, '정성 ', h('b', null, F.s), s > F.s ? h('b', { class: 'up' }, ` → ${s}`) : ''), h('button', { class: 'btn small primary', disabled: !this.picked.size || F.s >= FORGE.feedMax, onclick: () => { net.send({ t: 'enhance', a: 'feed', npc: this.o.npc, slots: [...this.picked] }); this.picked.clear(); } }, '먹이기')));
  }
  onFed(m) { this.sheet = null; this.setMood('eat', 0.5); this.gulp = 1; this.game.sfx.play('gulp'); this.say(state.fg.s >= FORGE.feedMax ? 'full' : 'fed'); setTimeout(() => this.setMood('yum', 1.4), 500); this.pop(m.up ? `정성 +${m.up}` : '냠냠', '#ffd88a', this.bx, -190); this.draw(); }

  // ---------------------------------------------------------------- 두드리기
  start() { const i = this.info; if (!i || this.lack(i) || (this.mode !== 'ready' && this.mode !== 'done')) return; this.sheet = null; this.drawSheet(); this.mode = 'wait'; this.was = this.it.e || 0; this.useRope = this.ropeOn; this.draw(); this._load(); net.send({ t: 'enhance', a: 'start', npc: this.o.npc, where: this.o.where, slot: this.o.slot, rope: this.useRope ? 1 : 0 }); this._guard(); }
  quick() { const i = this.info; if (!i || this.lack(i) || (this.mode !== 'ready' && this.mode !== 'done')) return; this.was = this.it.e || 0; this.useRope = this.ropeOn; this._reset(); this.hush(true); net.send({ t: 'enhance', npc: this.o.npc, where: this.o.where, slot: this.o.slot, rope: this.useRope ? 1 : 0 }); }
  _guard() { clearTimeout(this.wait); this.wait = setTimeout(() => { if (this.mode === 'wait' || (this.mode === 'hush' && !this.res)) this._free(); }, 6000); }
  // 두드리지 못했거나 답이 오지 않으면 처음으로. 화면을 덮은 것도 함께 거둔다
  _free() { clearTimeout(this.wait); this.mode = 'ready'; this.dim = 0; this.el.classList.remove('hush'); this.draw(); }
  _reset() { this.res = null; this.tiger = null; this.item = { s: 1, y: 0, r: 0, gray: 0 }; this.big.className = 'av-big'; this.big.textContent = ''; }
  onEnh(m) {
    if (m.no) return this._free();
    if (m.s === 'go') { this._reset(); this.mode = 'beat'; this.beatT = 0; this.at = performance.now(); this.hits = []; this.marks = []; this.next = 0; for (const p of this.pips.children) p.className = ''; this.pips.classList.add('on'); this.setMood('watch', 9); this.game.sfx.play('charge'); return; }
    if (this.mode === 'hush') { this.res = m; clearTimeout(this.wait); }
  }
  tap() {
    if (this.mode === 'beat') { const ms = performance.now() - this.at; if (this.next < 3 && ms > FORGE.beat[this.next] - 420) this.strike(ms); }
    else if (this.mode === 'hush' && this.res && this.res.p < 1) this.hushT = Math.min(this.hushT, 0.25);      // 기다리기 싫으면 눌러서 바로 본다
    else if (this.mode === 'done' && this.t - this.doneAt > 0.6) { this.mode = 'ready'; this.tiger = null; this.big.className = 'av-big'; this.draw(); }
  }
  strike(ms) {
    const i = this.next++, q = ms === null ? 0 : judgeHit(ms - FORGE.beat[i]); this.hits[i] = ms === null ? null : Math.round(ms); this.marks[i] = q; this.pips.children[i].className = 'q' + q; this.swing = 0; this.swingT = 0; const g = this.game;
    if (ms === null) { this.say('miss'); return; }
    g.sfx.play(q ? 'clang' : 'clank', { rate: 1 + i * 0.12, gain: q === 2 ? 1.15 : 0.85 }); this.shake = q === 2 ? 9 : q ? 6 : 3; this.heat = Math.min(1, this.heat + (q === 2 ? 0.4 : 0.24)); this.flash = q === 2 ? 0.34 : 0.14; if (state.settings.vibrate !== false) navigator.vibrate?.(q === 2 ? 26 : 12);
    this.sparks(q === 2 ? 46 : q ? 26 : 9, 1 + q * 0.3); this.rings.push({ x: 0, y: -176, r: 40, v: 330, a: q === 2 ? 0.9 : 0.5, c: q === 2 ? '#fff0b8' : '#ffb45a' }); this.item.y = 7; this.item.r = (Math.random() - 0.5) * 0.12; this.pop(['빗나감', '맞음', '딱!'][q], ['#aab4c8', '#ffc46a', '#fff3a8'][q], 0, -300); if (i < 2) this.say(q ? 'hit' : 'miss');
  }
  hush(fast = false) { this.mode = 'hush'; this.pips.classList.remove('on'); this.res = null; const i = this.info, sure = i.chance >= 1; this.hushLen = this.hushT = sure ? 0.35 : fast ? 0.75 : i.wake ? 2.9 : 1.5; this.beatN = 0; this.setMood('wow', 9); this.wake = !!i.wake; this.sure = sure; if (!sure && !fast) this.say('hush'); this._guard(); this.el.classList.add('busy', 'hush'); this.game.sfx.duck(0.2, this.hushLen); }

  // ---------------------------------------------------------------- 결과
  reveal(m) {
    this.mode = 'done'; this.out = 0; this.crack = 0; this.doneAt = this.t; this.el.classList.remove('hush'); this.dim = 0; const g = this.game, w = m.ok ? wakeOf(m.e) : null, C = w?.c || (m.e >= 7 ? '#9fe0ff' : '#ffd27a');
    if (m.ok) {
      this.heat = 1; this.flash = w ? 1 : 0.7; this.shake = w ? 22 : 8 + m.e; this.item.s = 1.55; this.sparks(w ? 150 : 50 + m.e * 7, w ? 2 : 1.3, C); for (let i = 0; i < (w ? 4 : 2); i++) this.rings.push({ x: 0, y: -176, r: 20 - i * 46, v: 420, a: 0.95, c: i % 2 ? '#ffffff' : C }); this.pillar = { t: 0, c: C, w: w ? 1.6 : 0.7 + m.e * 0.05 }; this.setMood('glad', 4); g.sfx.play(w ? 'awake' : m.e >= 7 ? 'forgeBig' : 'forgeOk'); if (state.settings.vibrate !== false) navigator.vibrate?.(w ? [60, 40, 160] : 40);
      this.say(w ? 'wake' : 'ok'); if (w) { this.tiger = { t: 0, c: C }; setTimeout(() => { if (!this.dead) g.sfx.play('tigerRoar'); }, 420); }
      this.banner(w ? `「${w.name}」` : `+${m.e}`, w ? w.say : m.e === 10 ? '더할 나위 없이 단단해졌습니다' : '단단해졌습니다', C, w ? 'wake' : 'ok');
    } else {
      this.heat = 0; this.shake = 7; this.item.gray = 1; this.item.y = 6; this.smoke(16); this.debris(14); g.sfx.play('shatter'); this.banner(m.fell ? `+${m.was} → +${m.e}` : '실패', m.fell ? '한 단계 물러났습니다' : this.useRope ? '금줄이 장비를 지켰습니다' : '장비는 그대로입니다', m.fell ? '#ff8a7a' : '#c3cbe0', m.fell ? 'fell' : 'fail'); if (state.settings.vibrate !== false) navigator.vibrate?.(m.fell ? [30, 40, 90] : 30);
      // 빠져나온 불기운이 불똥이에게 날아간다
      for (let i = 0; i < Math.min(12, 3 + m.ate); i++) this.motes.push({ t: -0.45 - i * 0.05, x: (Math.random() - 0.5) * 60, y: -176 + (Math.random() - 0.5) * 50, h: 70 + Math.random() * 90, last: i === 0 }); this.ate = m.ate; this.setMood('sad', 0.5);
    }
    const now = this.it; if (now && !m.fell) this._load(); else this._load(); this.draw();
  }
  banner(a, b, c, k) { this.big.className = 'av-big'; void this.big.offsetWidth; this.big.style.setProperty('--c', c); this.big.replaceChildren(h('b', null, a), h('span', null, b)); this.big.className = 'av-big on ' + k; }
  pop(text, c, x, y) { const e = h('div', { class: 'av-pop', style: { color: c, left: `${this.cx + x * this.k}px`, top: `${this.H + y * this.k}px` } }, text); this.el.append(e); setTimeout(() => e.remove(), 900); }

  // ---------------------------------------------------------------- 알갱이
  sparks(n, v, c = null) { for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 3, s = (120 + Math.random() * 420) * v; this.parts.push({ k: 's', x: (Math.random() - 0.5) * 40, y: -146, vx: Math.cos(a) * s, vy: Math.sin(a) * s, l: 0.45 + Math.random() * 0.6, t: 0, c: c && i % 3 ? c : pick(['#fff3b0', '#ffb03c', '#ff7a2a']), w: 1.4 + Math.random() * 1.8 }); } if (this.parts.length > 420) this.parts.splice(0, this.parts.length - 420); }
  smoke(n) { for (let i = 0; i < n; i++) this.parts.push({ k: 'm', x: (Math.random() - 0.5) * 70, y: -170 + Math.random() * 30, vx: (Math.random() - 0.5) * 30, vy: -26 - Math.random() * 46, l: 1.2 + Math.random(), t: 0, r: 13 + Math.random() * 18 }); }
  debris(n) { for (let i = 0; i < n; i++) { const a = -Math.PI * Math.random(); this.parts.push({ k: 'd', x: (Math.random() - 0.5) * 50, y: -170, vx: Math.cos(a) * 190, vy: Math.sin(a) * 200, l: 0.9, t: 0, a: Math.random() * 6, r: 3 + Math.random() * 4 }); } }

  frame(now) {
    if (this.dead) return; this.raf = requestAnimationFrame(this.frame); const dt = Math.min(0.05, (now - (this.last || now)) / 1000); if (this.last && now - this.last < 15) return; this.last = now; this.t += dt; this.tick(dt); this.paint();
  }
  tick(dt) {
    const g = this.game; this.moodT -= dt; if (this.moodT <= 0 && this.mode !== 'beat' && this.mode !== 'hush') this.mood = state.fg.s < 6 && this.t - (this.sayAt || 0) > 9 ? 'nap' : 'idle'; if (this.mode === 'ready' && this.t - (this.sayAt || 0) > 11) this.idleSay();
    if (this.mode === 'beat') {
      this.beatT = performance.now() - this.at; const b = FORGE.beat[this.next]; this.swingT = (this.swingT ?? 1) + dt; const till = b === undefined ? 1 : (b - this.beatT) / 1000;
      this.swing = this.swingT < 0.09 ? 0 : b === undefined ? ease((this.swingT - 0.09) * 3) * 0.45 : till < 0.1 ? Math.max(0, till / 0.1) : ease((this.swingT - 0.09) * 3.2);
      if (this.next < 3 && this.beatT > b + FORGE.good) this.strike(null); else if (this.next >= 3 && this.beatT > FORGE.beat[2] + 330) { net.send({ t: 'enhance', npc: this.o.npc, where: this.o.where, slot: this.o.slot, rope: this.useRope ? 1 : 0, h: this.hits }); this.hush(); }
    } else this.swing += (1 - this.swing) * Math.min(1, dt * 6);
    if (this.mode === 'hush') {
      this.hushT -= dt; const p = 1 - this.hushT / this.hushLen; this.dim += ((this.sure ? 0.2 : 0.86) - this.dim) * Math.min(1, dt * 5); this.crack = clamp(p) * (this.wake ? 4 : 3);
      // 심장 소리: 갈수록 빨라진다. 깨움은 마지막에 불이 한 번 꺼진다
      if (!this.sure) { const gap = lerpN(0.62, 0.26, clamp(p)); this.hb = (this.hb || 0) - dt; if (this.hb <= 0 && this.hushT > 0.3) { this.hb = gap; this.thump = 1; g.sfx.play('heart', { gain: 0.6 + p * 0.6 }); if (state.settings.vibrate !== false) navigator.vibrate?.(9); } this.out = this.wake && this.hushT < 0.55 && this.hushT > 0.05 ? 1 : 0; }
      if (this.hushT <= 0 && this.res) { const m = this.res; this.res = null; this.out = 0; this.crack = 0; this.reveal(m); }
    }
    this.thump = Math.max(0, (this.thump || 0) - dt * 4.4); this.shake = Math.max(0, this.shake - dt * 34); this.flash = Math.max(0, this.flash - dt * 2.4); if (this.mode !== 'beat' && this.mode !== 'hush') this.heat = Math.max(0, this.heat - dt * 0.5); const I = this.item; I.s += (1 - I.s) * Math.min(1, dt * 7); I.y += (0 - I.y) * Math.min(1, dt * 10); I.r += (0 - I.r) * Math.min(1, dt * 7); if (this.mode !== 'done') I.gray = Math.max(0, I.gray - dt * 2); this.bul += (flameSize(state.fg.s) - this.bul) * Math.min(1, dt * 3); this.gulp = Math.max(0, this.gulp - dt * 3); if (this.pillar && (this.pillar.t += dt) > 1.3) this.pillar = null; if (this.tiger) this.tiger.t += dt;
    for (const p of this.parts) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.k === 'm') p.vy *= 0.985; else { p.vy += 900 * dt; if (p.y > -84 && p.vy > 0 && Math.abs(p.x) > 70) { p.y = -84; p.vy *= -0.35; p.vx *= 0.6; } } } this.parts = this.parts.filter((p) => p.t < p.l);
    for (const r of this.rings) { r.r += r.v * dt; r.a -= dt * 1.5; } this.rings = this.rings.filter((r) => r.a > 0);
    for (const m of this.motes) { m.t += dt * 1.5; if (m.last && m.t > 0 && !m.on) { m.on = 1; this.setMood('eat', 1); } if (m.t >= 1 && !m.done) { m.done = 1; this.gulp = 1; if (m.last) { g.sfx.play('gulp'); this.pop(`정성 +${this.ate}`, '#ffd88a', this.bx, -196); this.say(this.big.classList.contains('fell') ? 'fell' : 'fail'); setTimeout(() => this.setMood('yum', 1.8), 520); } } } this.motes = this.motes.filter((m) => m.t < 1);
    if (this.mode === 'done' && this.t - this.doneAt > (this.tiger ? 3.4 : 1.9)) { this.mode = 'ready'; this.big.classList.remove('on'); this.draw(); }
  }
  paint() {
    const { c, d, k, t } = this, S = this.sp, add = (f) => { c.save(); c.globalCompositeOperation = 'lighter'; f(); c.restore(); }; c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(this.bg, 0, 0);
    const q = this.shake * (state.settings.shake === 0 ? 0 : 1), sx = Math.sin(t * 71) * q, sy = Math.cos(t * 83) * q; c.setTransform(d * k, 0, 0, d * k, d * (this.cx + sx * k), d * (this.H + sy * k));
    const n = Math.min(4, Math.floor(this.bul)), u = this.bul - n, A = FLAMES[n], B = FLAMES[Math.min(4, n + 1)], pal = u < 0.02 ? A : A.map((v, i) => hexMix(v, B[i], u)), out = this.out ? 0.12 : 1, dim = this.dim;
    paintFire(c, t, pal, (0.62 + this.bul * 0.13 + this.heat * 0.25) * out);
    add(() => { const g = c.createRadialGradient(0, -120, 20, 0, -120, 360); g.addColorStop(0, rgba(hexOf(pal[1]), 0.2 * out)); g.addColorStop(1, rgba(hexOf(pal[0]), 0)); c.fillStyle = g; c.fillRect(-420, -390, 900, 400); });
    paintAnvil(c, [this.heat > 0.05 ? '#ffb04a' : hexOf(pal[0]), 0.35 + this.heat * 0.65], this.mode === 'hush' || this.mode === 'beat' ? this.useRope : this.ropeOn);
    if (dim > 0.01) { c.fillStyle = `rgba(6,4,12,${dim * 0.86})`; c.fillRect(-900, -400, 1800, 420); }
    if (this.pillar) { const P = this.pillar, a = P.t < 0.12 ? P.t / 0.12 : clamp(1 - (P.t - 0.12) / 1.1), w = (46 + 60 * ease(P.t * 3)) * P.w; add(() => { const g = c.createLinearGradient(-w, 0, w, 0); g.addColorStop(0, rgba(P.c, 0)); g.addColorStop(0.5, rgba(P.c, 0.75 * a)); g.addColorStop(1, rgba(P.c, 0)); c.fillStyle = g; c.fillRect(-w, -400, w * 2, 290); const g2 = c.createLinearGradient(-w * 0.3, 0, w * 0.3, 0); g2.addColorStop(0, 'rgba(255,255,255,0)'); g2.addColorStop(0.5, `rgba(255,255,255,${0.8 * a})`); g2.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g2; c.fillRect(-w * 0.3, -400, w * 0.6, 280); }); }
    if (this.tiger) { const T = this.tiger, p = clamp(T.t / 0.55), a = T.t < 2.2 ? 1 : clamp(1 - (T.t - 2.2) / 0.8), r = T.t > 0.42 && T.t < 1.7 ? Math.sin(clamp((T.t - 0.42) / 1.28) * Math.PI) : 0; paintTiger(c, Math.sin(t * 60) * r * 3, -232, 1.28 + T.t * 0.05, p, T.c, a * 0.95, r); }
    if (S) {
      const I = this.item, hum = Math.sin(t * 2.1) * 3, jit = this.mode === 'hush' && !this.sure ? (1 - this.hushT / this.hushLen) * 4.4 : 0, Z = 168 * I.s * (1 + this.thump * 0.07), x = (Math.random() - 0.5) * jit, y = -184 + hum * (this.mode === 'hush' ? 0 : 1) + I.y + (Math.random() - 0.5) * jit, e = this.it?.e || 0, Q = Z / (1 - S.pad * 2);
      c.save(); c.translate(x, y); c.rotate(I.r + (this.mode === 'hush' ? (Math.random() - 0.5) * jit * 0.012 : 0)); const im = (i, a = 1) => { c.globalAlpha = a; c.drawImage(i, -Q / 2, -Q / 2, Q, Q); };
      const lit = clamp((this.mode === 'hush' ? 0.3 + this.crack * 0.18 : 0) + (e >= 7 ? 0.34 + (e - 7) * 0.08 : 0) + this.heat * 0.5) * (this.out ? 0.08 : 1) * (0.85 + 0.15 * Math.sin(t * 5)); if (lit > 0.02 && !I.gray) { c.globalCompositeOperation = 'lighter'; im(S.halo, lit); c.globalCompositeOperation = 'source-over'; }
      im(S.pic); if (I.gray > 0) im(S.dark, I.gray * 0.55); if (this.heat > 0) { c.globalCompositeOperation = 'lighter'; im(S.hot, this.heat * 0.6 * (this.out ? 0 : 1)); c.globalCompositeOperation = 'source-over'; } if (this.mode === 'hush' && this.crack > 0.3 && !this.out) { const j = Math.min(3, Math.floor(this.crack)); im(S.cracks[j], 0.65 + this.thump * 0.35); } if (this.out) im(S.dark, 0.8); if (this.flash > 0.2) { c.globalCompositeOperation = 'lighter'; im(S.white, this.flash); } c.restore(); c.globalAlpha = 1;
    }
    // 때를 알리는 고리: 바깥에서 좁혀 와 장비 둘레의 고리에 닿을 때 친다
    if (this.mode === 'beat' && this.next < 3) { const b = FORGE.beat[this.next], u2 = (b - this.beatT) / 800, near = Math.abs(b - this.beatT) <= FORGE.perfect; c.lineWidth = 4; c.strokeStyle = near ? '#ffffff' : 'rgba(255,236,190,0.55)'; c.beginPath(); c.arc(0, -184, 86, 0, TAU); c.stroke(); if (u2 > -0.2 && u2 < 1) { c.lineWidth = lerpN(9, 3, clamp(u2)); c.strokeStyle = near ? '#fff6c0' : `rgba(255,176,72,${clamp(1.15 - u2)})`; c.beginPath(); c.arc(0, -184, 86 + Math.max(-8, u2 * 150), 0, TAU); c.stroke(); } }
    for (const r of this.rings) if (r.r > 0) add(() => { c.globalAlpha = clamp(r.a); c.strokeStyle = r.c; c.lineWidth = 7 * r.a + 1; c.beginPath(); c.ellipse(r.x, r.y, r.r, r.r * 0.82, 0, 0, TAU); c.stroke(); });
    if (this.mode === 'beat' || (this.mode === 'hush' && !this.wake && this.hushT > this.hushLen - 0.3)) paintHammer(c, this.swing, this.heat * 0.7);
    const mote = this.motes.find((m) => m.t > 0), lx = mote ? 0.9 : this.mode === 'beat' ? 0.9 : Math.sin(t * 0.7) * 0.5, ly = mote ? -0.8 : this.mode === 'beat' ? -0.4 - this.swing * 0.5 : 0; paintBul(c, this.bx, -46, (0.72 + this.bul * 0.15) * (this.out ? 0.6 : 1), t, pal, this.mood, [lx, ly], this.gulp * Math.sin(this.gulp * 9));
    add(() => { for (const m of this.motes) if (m.t > 0) { const e = m.t * m.t, X = lerpN(m.x, this.bx, e), Y = lerpN(m.y, -88, e) - Math.sin(m.t * Math.PI) * m.h, g = c.createRadialGradient(X, Y, 1, X, Y, 17); g.addColorStop(0, '#fffbe0'); g.addColorStop(0.35, '#ffb03c'); g.addColorStop(1, 'rgba(255,90,30,0)'); c.fillStyle = g; c.fillRect(X - 18, Y - 18, 36, 36); } });
    for (const p of this.parts) { const a = 1 - p.t / p.l; if (p.k === 's') add(() => { c.globalAlpha = clamp(a * 1.4); c.strokeStyle = p.c; c.lineWidth = p.w; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 0.032, p.y - p.vy * 0.032); c.stroke(); }); else if (p.k === 'm') { c.fillStyle = `rgba(150,146,172,${a * 0.26})`; c.beginPath(); c.arc(p.x, p.y, p.r * (1 + p.t), 0, TAU); c.fill(); } else { c.save(); c.translate(p.x, p.y); c.rotate(p.a + p.t * 7); c.fillStyle = '#8d95b2'; c.strokeStyle = '#15101c'; c.lineWidth = 1.6; c.globalAlpha = clamp(a * 2); c.beginPath(); c.moveTo(-p.r, -p.r * 0.6); c.lineTo(p.r, 0); c.lineTo(-p.r * 0.4, p.r); c.closePath(); c.fill(); c.stroke(); c.restore(); } }
    if (this.flash > 0.01) { c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = `rgba(255,250,236,${this.flash * 0.6})`; c.fillRect(0, 0, this.cv.width, this.cv.height); }
  }
}
const lerpN = (a, b, t) => a + (b - a) * t;
const hexOf = (v) => (v[0] === '#' ? v : '#' + v.match(/\d+/g).slice(0, 3).map((n) => (+n).toString(16).padStart(2, '0')).join('')), hexMix = (a, b, t) => hexOf(mix(a, b, t));
export const openAnvil = (game, o) => new Anvil(game, o);

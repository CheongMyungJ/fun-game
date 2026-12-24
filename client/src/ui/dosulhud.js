// 도술 단추: 둔갑(누르면 배운 짐승이 펼쳐지고, 둔갑한 동안 누르면 사람으로 돌아온다)과 붓. 짐승마다 싸움 단추의 그림과 이름도 바꾼다.
import { FORM, FORMS, SECRET_BY_ID, SECRET_KINDS, secretsOf } from '@shared/forms.js';
import { state, events, serverNow } from '../state.js';
import { h } from './dom.js';
import { uiIcon } from './icons.js';
import { skillArt } from './skillart.js';
import { mark } from './marks.js';
import { inkNow } from '../talisman.js';

// 몸마다의 단추 [그림, 이름]. 없는 칸은 감춘다
const KIT = {
  beom: { attack: ['c_beom', ''], dodge: ['fm_leap', '뛰어오르기'] },
  du: { attack: ['fm_flap', '날갯짓'], dodge: ['fm_land', '내려앉기'] },
  su: { attack: ['fm_dive', '잠수'], dodge: ['fm_rise', '떠오르기'] },
  yeo: { attack: ['fm_sniff', '냄새 맡기'], s0: ['fm_charm', '홀리기'], dodge: [null, '구르기'] },
};
export const formKit = (f) => KIT[f] || null;

export class DosulHud {
  constructor(hud, game, press) {
    this.hud = hud; this.game = game;
    const box = hud.q('.hud-actions');
    this.form = h('button', { class: 'act dz-form hidden', 'aria-label': '둔갑' }, h('span'), h('em', null, '둔갑'));
    this.brush = h('button', { class: 'act dz-brush hidden', 'aria-label': '부적 그리기' }, h('i', { class: 'dz-ring' }), h('span', { html: uiIcon('brush') }), h('b'));
    this.pop = h('div', { class: 'dz-pop hidden' });
    box.append(this.form, this.brush, this.pop);
    press(this.form, () => this.tapForm()); press(this.brush, () => { this.close(); game.brush.open(); });
    document.addEventListener('pointerdown', (e) => { if (!e.target.closest?.('.dz-pop, .dz-form')) this.close(); }, true);
    for (const ev of ['dos', 'form', 'me', 'home', 'ink', 'zone', 'levelup', 'dun', 'trial', 'duel']) events.on(ev, () => this.refresh());
    events.on('form', () => { hud.refreshKit(); hud.refreshRide(); });
    events.on('formNew', (m) => this.learned(m.f));
    events.on('secret', (m) => this.lore(m));
  }
  get shut() { return !!(state.run || state.room || state.duel || state.me?.dead); }
  refresh() {
    if (!state.me) return;
    const f = this.game.ents.me?.beast || '', list = state.dos.f, key = f + list.join() + this.shut + state.dos.tal + !!state.run?.pro + !!state.room + !!state.duel;
    if (key === this.key) return; this.key = key;
    this.form.classList.toggle('hidden', !list.length || this.shut); this.form.classList.toggle('on', !!f);
    this.form.firstChild.innerHTML = f ? uiIcon('person') : skillArt('f_' + (list.includes(this.last) ? this.last : list[0] || 'beom'));
    this.form.lastChild.textContent = f ? '사람으로' : '둔갑';
    this.brush.classList.toggle('hidden', !state.dos.tal || !!state.room || !!state.duel || !!state.run?.pro);
    if (this.shut || f) this.close();
  }
  close() { this.pop.classList.add('hidden'); }
  tapForm() {
    const g = this.game, f = g.ents.me?.beast || '', list = state.dos.f;
    if (!list.length || this.shut) return;
    g.sfx.play('ui');
    if (f) { g.forms.ask(''); return; }
    if (list.length === 1) { this.pick(list[0]); return; }
    if (!this.pop.classList.contains('hidden')) { this.close(); return; }
    this.pop.replaceChildren(...list.map((id) => h('button', { style: { '--c': FORMS[id].color }, onpointerdown: (e) => { e.preventDefault(); e.stopPropagation(); this.pick(id); } }, h('i', { html: skillArt('f_' + id) }), h('b', null, FORMS[id].name))));
    this.pop.classList.remove('hidden');
  }
  pick(id) { this.last = id; this.close(); this.game.forms.ask(id); }
  // 먹이 찬 정도와 단추의 이름. hud.update 가 부른다
  tick() {
    if (this.game.forms.id === 'yeo') { const b = this.hud.skillBtns[0], left = ((state.cds.fm_charm || 0) - serverNow()) / 1000, on = left > 0; if (on) { b._cdEl.style.setProperty('--p', Math.min(1, left / FORM.charm.cd)); b._cdt.textContent = Math.ceil(left); } if (on !== b._cd) { b._cd = on; b._cdEl.style.display = on ? 'block' : 'none'; b.classList.toggle('cooling', on); if (!on) b._cdt.textContent = ''; } }
    if (state.dos.tal) { const k = inkNow(), key = k.n + '/' + Math.round(k.k * 40); if (key !== this.ik) { this.ik = key; this.brush.lastChild.textContent = k.n; this.brush.style.setProperty('--p', k.k); this.brush.classList.toggle('dry', !k.n); } const near = !!this.game.brush.nearSpot(); if (near !== this.near) { this.near = near; this.brush.classList.toggle('near', near); } }
    const me = this.game.ents.me, f = me?.beast; if (f === 'du' || f === 'su') { const up = me.altY !== undefined; if (up !== this.up) { this.up = up; this.hud.refreshKit(); } } else this.up = undefined;
  }
  // 싸움 단추를 그 몸의 것으로. 바꿨으면 참
  kit(f) {
    const box = this.hud.q('.hud-actions'), K = KIT[f]; box.classList.toggle('beast', !!K); for (const k of Object.keys(KIT)) box.classList.toggle('b-' + k, k === f);
    const at = this.hud.q('.act.attack'), dg = this.hud.q('.act.dodge'), s0 = this.hud.skillBtns[0]; for (const b of [at, dg, s0]) b.removeAttribute('data-l');
    if (this._dg) { dg.querySelector('span').innerHTML = mark('dodge'); dg.classList.remove('art'); this._dg = 0; }
    if (!K) return false;
    const me = this.game.ents.me, up = me?.altY !== undefined, put = (b, [id, l]) => { if (id) b.querySelector('span').innerHTML = skillArt(id); if (l) b.dataset.l = l; };
    put(at, K.attack); if (f === 'beom' || f === 'yeo' || up) { put(dg, K.dodge); if (K.dodge[0]) { dg.classList.add('art'); this._dg = 1; } } else dg.dataset.l = '구르기';
    if (K.s0) { s0.classList.remove('hidden', 'locked', 'nomp'); s0.dataset.k = 'fm_charm'; s0.style.setProperty('--sc', FORMS[f].color); put(s0, K.s0); }
    return true;
  }

  // ---------------------------------------------------------- 배웠다, 찾았다
  learned(f) {
    const F = FORMS[f]; if (!F) return; this.last = f; this.key = ''; this.refresh();
    this.card({ cls: 'new', art: 'f_' + f, kind: '새 둔갑', name: F.name, text: F.line, foot: '오른쪽 아래 둔갑 단추를 누르세요' }); this.game.sfx.play('secret'); this.form.classList.add('hot'); setTimeout(() => this.form.classList.remove('hot'), 9000);
  }
  lore(m) {
    const s = SECRET_BY_ID[m.id]; if (!s) return; const list = secretsOf(s.k), n = list.filter((x) => state.dos.s.includes(x.id)).length;
    this.game.sfx.play('secret'); setTimeout(() => this.card({ art: s.k === 'tal' ? 't_' + s.pat : { rock: 'f_beom', sky: 'f_du', deep: 'f_su', den: 'f_yeo' }[s.k], kind: SECRET_KINDS[s.k].name, name: s.name, text: s.text, foot: `${SECRET_KINDS[s.k].name} ${n} / ${list.length} · 숨은 자리 ${m.n} / ${Object.keys(SECRET_BY_ID).length}` }), s.k === 'tal' ? 2300 : 700);
  }
  card({ cls = '', art, kind, name, text, foot }) {
    this.el?.remove(); clearTimeout(this.to);
    const el = this.el = h('div', { class: 'dz-card ' + cls }, h('i', { html: skillArt(art) }), h('div', null, h('small', null, kind), h('b', null, name), h('p', null, text), h('span', null, foot)));
    this.hud.el.append(el); this.to = setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 500); }, 3600 + text.length * 62);
    el.addEventListener('pointerdown', (e) => { e.stopPropagation(); clearTimeout(this.to); el.classList.add('out'); setTimeout(() => el.remove(), 400); });
  }
  clear() { this.el?.remove(); this.close(); this.key = ''; }
}

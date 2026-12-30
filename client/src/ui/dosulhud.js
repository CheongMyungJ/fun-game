// 도술 단추: 둔갑(누르면 배운 짐승이 펼쳐지고, 둔갑한 동안 누르면 사람으로 돌아온다)과 붓. 짐승마다 싸움 단추의 그림과 이름도 바꾼다.
import { QUESTS } from '@shared/quests.js';
import { NPC_BY_ID } from '@shared/world.js';
import { FORM, FORMS, SECRET_BY_ID, SECRET_KINDS, secretsOf } from '@shared/forms.js';
import { state, events, serverNow } from '../state.js';
import { h } from './dom.js';
import { isPanelOpen } from './panels.js';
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
const TALES = QUESTS.filter((q) => q.giver === 'granny_beomgol'), GRANNY = NPC_BY_ID.granny_beomgol;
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
    events.on('formNew', (m) => { this.wait = () => this.learned(m.f); }); events.on('talNew', () => { this.wait = () => this.brushNew(); });
    events.on('secret', (m) => this.lore(m));
  }
  get shut() { return !!(state.run || state.room || state.duel || state.me?.dead); }
  refresh() {
    if (!state.me) return; if (state.run && this.el?.isConnected && !this.el.classList.contains('new')) this.el.remove();
    const f = this.game.ents.me?.beast || '', list = state.dos.f, key = f + list.join() + this.shut + state.dos.tal + !!state.run?.pro + !!state.room + !!state.duel;
    if (key === this.key) return; this.key = key;
    this.form.classList.toggle('hidden', !list.length || this.shut); this.form.classList.toggle('on', !!f);
    this.form.firstChild.innerHTML = f ? uiIcon('person') : skillArt('f_' + (list.includes(this.last) ? this.last : list[0] || 'beom'));
    this.form.lastChild.textContent = f ? '사람으로' : '둔갑';
    this.brush.classList.toggle('hidden', !state.dos.tal || !!state.room || !!state.duel || !!state.run?.pro || !!state.run?.bimu);
    if (this.shut || f) this.close();
  }
  close() { this.pop.classList.add('hidden'); }
  // 싸움이 시작되면 소문은 걷고, 싸움이 끝난 뒤에 다시 들려준다
  hush() { if (!this.el?.isConnected || this.el.classList.contains('new')) return; this.el.remove(); clearTimeout(this.to); this.called = ''; }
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
    const now = performance.now(); if (now > (this.look ??= now + 9000)) { this.look = now + 3000; this.call(); }
    if (this.wait && !isPanelOpen()) { const f = this.wait; this.wait = null; f(); }      // 배웠다는 카드는 이야기가 끝난 뒤에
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
  // 할미가 새로 할 이야기가 생기면 한 번씩 알려 준다. 누르면 찾아간다
  call() {
    const me = this.game.ents.me, Q = state.quests; if (!me || !Q || this.wait || this.game.hands || this.game.netting.held || this.el?.isConnected || !this.hud.q('.hud-scene').classList.contains('hidden') || this.hud.bossEnt || state.van?.trip || isPanelOpen() || state.run || state.room || state.duel || state.me.dead || this.game.foughtAt && this.game.ents.clock - this.game.foughtAt < 6) return;
    const done = Q.done || [], q = TALES.find((o) => !done.includes(o.id)); if (!q || q.id in (Q.active || {}) || q.lv > state.me.lv || this.called === q.id) return;
    this.called = q.id; if (Math.hypot(me.x - GRANNY.x, me.z - GRANNY.z) < 40) return;
    const first = q.id === TALES[0].id;
    this.card({ art: first ? 't_fire' : q.reward.form ? 'f_' + q.reward.form : 'f_yeo', kind: '소문', name: first ? '붓을 든 노인' : '묘한 할미가 부릅니다', text: first ? '범골 서쪽 언덕에 못 보던 할미가 서 있다고 합니다. 붓 하나로 불을 피운다나요.' : `할미가 「${q.name}」 이야기를 들려주려고 기다립니다.`, foot: '눌러서 찾아가기', tap: () => this.game.nav.toNpc(GRANNY.id) });
  }
  brushNew() {
    this.card({ cls: 'new', art: 't_fire', kind: '새 도술', name: '부적 그리기', text: '붓을 들면 둘레가 느려집니다. 무늬를 한 번에 그으세요.', foot: '오른쪽 아래 붓 단추를 누르세요' }); this.game.sfx.play('seal4'); this.brush.classList.add('hot'); setTimeout(() => this.brush.classList.remove('hot'), 9000);
  }
  lore(m) {
    const s = SECRET_BY_ID[m.id]; if (!s) return; const list = secretsOf(s.k), n = list.filter((x) => state.dos.s.includes(x.id)).length;
    this.game.sfx.play('secret'); setTimeout(() => this.card({ art: s.k === 'tal' ? 't_' + s.pat : { rock: 'f_beom', sky: 'f_du', deep: 'f_su', den: 'f_yeo' }[s.k], kind: SECRET_KINDS[s.k].name, name: s.name, text: s.text, foot: `${SECRET_KINDS[s.k].name} ${n} / ${list.length} · 숨은 자리 ${m.n} / ${Object.keys(SECRET_BY_ID).length}` }), s.k === 'tal' ? 2300 : 700);
  }
  card(o) { this.hud.lane(() => this._card(o), Math.min(8, 4 + o.text.length * 0.062)); }
  _card({ cls = '', art, kind, name, text, foot, tap }) {
    if (kind === '소문' && (state.run || state.room || state.van?.trip || this.hud.lean)) { this.called = ''; return; }
    this.el?.remove(); clearTimeout(this.to);
    const el = this.el = h('div', { class: 'dz-card ' + cls }, h('i', { html: skillArt(art) }), h('div', null, h('small', null, kind), h('b', null, name), h('p', null, text), h('span', null, foot)));
    this.hud.el.append(el); this.to = setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 500); }, 3600 + text.length * 62);
    el.addEventListener('pointerdown', (e) => { e.stopPropagation(); clearTimeout(this.to); tap?.(); el.classList.add('out'); setTimeout(() => el.remove(), 400); });
  }
  clear() { this.wait = null; this.look = undefined; this.el?.remove(); this.close(); this.key = ''; }
}

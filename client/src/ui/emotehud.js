// 감정 표현 고르기: 왼쪽에 뜨는 작은 창. 내 캐릭터가 직접 지은 몸짓 그림을 누르면 바로 한다.
import { EMOTES } from '@shared/emotes.js';
import { state, events } from '../state.js';
import { lookString } from '@shared/looks.js';
import { h } from './dom.js';
import { uiIcon } from './icons.js';
import { emotePic } from './portrait.js';

export class EmoteHud {
  constructor(hud, game) {
    this.game = game; this.el = null; this.hud = hud;
    // 창 밖을 누르면 닫힌다(걷기 시작해도)
    document.addEventListener('pointerdown', (e) => { if (this.el && !this.el.contains(e.target) && !e.target.closest?.('.emo-btn')) this.close(); }, true);
    events.on('emote', () => this.mark());
  }
  toggle() { if (this.el) this.close(); else this.open(); }
  open() {
    const me = state.me, look = lookString(state.eq, state.dress, state.face);
    const grid = h('div', { class: 'eh-grid scroll' }, EMOTES.map((e) => h('button', { class: 'eh', 'data-k': e.id, onclick: () => this.pick(e.id) }, emotePic(e.id, me.classId, look, me.name), h('span', {}, e.name))));
    const photo = h('button', { class: 'btn small eh-photo', onclick: () => { this.close(); this.game.sfx.play('ui'); this.game.photo.open(); } }); photo.innerHTML = uiIcon('camera') + '사진 찍기';
    const x = h('button', { class: 'eh-x', 'aria-label': '닫기', onclick: () => this.close() }); x.innerHTML = uiIcon('close');
    this.el = h('div', { class: 'hud-emo' }, h('div', { class: 'eh-top' }, h('b', {}, '감정 표현'), photo, x), grid);
    this.el.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.hud.el.appendChild(this.el);
    this.mark();
  }
  pick(k) { this.game.sfx.play('ui'); this.game.emotes.mine(k); this.mark(); }
  mark() { if (!this.el) return; const k = this.game.ents.me?.model.emoting; for (const b of this.el.querySelectorAll('.eh')) b.classList.toggle('on', b.dataset.k === k); }
  close() { this.el?.remove(); this.el = null; }
}

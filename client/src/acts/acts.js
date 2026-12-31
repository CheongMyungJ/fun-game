// 놀이로 푸는 임무: 서버가 { t:'act', s:'go' } 를 보내면 그 놀이를 내 화면에 펼치고, 다 하면 'end' 를 돌려준다. 규칙과 글은 shared/acts.js
//   머리로 푸는 것(mind.js)은 화면을 덮는 판, 몸으로 푸는 것(field.js)은 들판에서 벌어진다. 둘 다 처음 할 때 불러온다
import './acts.css';
import { ACTS } from '@shared/acts.js';
import { QUEST_BY_ID, currentObj } from '@shared/quests.js';
import { josa } from '@shared/josa.js';
import { state, events } from '../state.js';
import { net } from '../net.js';
import { h } from '../ui/dom.js';
import { uiIcon } from '../ui/icons.js';
import { mark } from '../ui/marks.js';
import { closePanels, openPanel } from '../ui/panels.js';
import { birdReady } from '../nav.js';
import { NPC_BY_ID } from '@shared/world.js';
import { buzz } from '../impact.js';

const seen = (k) => { try { return localStorage.getItem('tigerhill.act.' + k); } catch { return '1'; } };
const saw = (k) => { try { localStorage.setItem('tigerhill.act.' + k, '1'); } catch { /* 무시 */ } };

export class Acts {
  constructor(game) {
    this.game = game; this.on = false; this.play = null; this.o = null;
    this.el = h('div', { id: 'act', class: 'hidden' }); game.uiRoot.append(this.el);
    net.on('act', (m) => { if (m.s === 'go') this.start(m.id, m.i); else { this.close(); game.hud.toast('놀이가 끊겼습니다. 다시 말을 걸어 보세요.'); } });      // 다 한 뒤에 서버가 받아 주지 않았을 때도 알린다
    events.on('welcome', () => { this.told = null; this.close(); }); events.on('q', () => this._birds());
    this.cam = h('button', { class: 'ac-shot hidden', onclick: () => { game.sfx.play('ui'); game.photo.open(); } }, h('i', { html: uiIcon('camera') }), h('span')); game.uiRoot.append(this.cam);
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.on && this.play?.live) this.play.pause?.(); });
  }
  get lock() { return this.on && !this.walk; }      // 걷기와 싸움을 멈추는가
  get walk() { return this.on && !!this.play?.walk; }      // 들판에서 걸어 다니며 하는 놀이

  start(id, i) { const q = QUEST_BY_ID[id]; if (q?.obj[i]) return this.open(q, q.obj[i]); }
  async open(q, o) {
    if (this.on) return;
    const g = this.game, A = ACTS[o.k], key = (this.key = {});
    this.on = true; this.o = o; this.q = q; this.play = null;
    closePanels(); g.input.reset(); g.player.attackHeld = false; g.player._itKey = null; g.nav.stop?.(); if (state.auto) g.player.setAuto?.(false); g.riding.off?.();
    this.el.className = 'act-' + o.k; this.el.replaceChildren(); this._body(true); g.sfx.play('ui');
    try {
      const { PLAYS } = await (A.field ? import('./field.js') : import('./mind.js')); if (this.key !== key) return;
      const go = () => { if (this.key !== key) return; net.send({ t: 'act', a: 'again' }); this.play = new PLAYS[o.k](this, o); this.play.live = true; this._body(); };
      if (A.how && !seen(o.k)) this._how(A, () => { saw(o.k); go(); }); else go();
    } catch (e) { console.error('놀이를 열지 못했습니다', e); this.quit(); g.hud.toast('놀이를 열지 못했습니다. 잠시 뒤에 다시 해 보세요.'); }
  }
  _body(first) { const c = document.body.classList; c.toggle('act-on', this.on); c.toggle('act-walk', !!this.walk); if (first) c.remove('act-walk'); }
  // 처음 하는 놀이는 방법을 먼저 보여 준다
  _how(A, go) { this.sheet({ icon: A.icon, title: A.name, text: A.how, btns: [['시작하기', go, 1]] }); }
  sheet({ icon, title, text, sub, btns, cls = '' }) {
    this.el.querySelector('.ac-sheet')?.remove();
    const s = h('div', { class: 'ac-sheet ' + cls }, h('div', { class: 'ac-card' }, icon ? h('i', { class: 'ac-ic', html: uiIcon(icon) }) : null, h('b', null, title), text ? h('p', null, text) : null, sub ? h('small', null, sub) : null,
      h('div', { class: 'ac-btns' }, btns.map(([t, fn, main]) => h('button', { class: 'btn' + (main ? ' primary' : ''), onclick: () => { this.game.sfx.play('ui'); s.remove(); fn(); } }, t)))));
    s.addEventListener('pointerdown', (e) => e.stopPropagation()); this.el.append(s); return s;
  }
  // 놀이판의 틀: 위쪽 제목과 그만두기
  frame(title, ...kids) {
    this.el.replaceChildren(h('div', { class: 'ac-top' }, h('b', null, title), this.note = h('span', null, '')), h('button', { class: 'ac-x', 'aria-label': '그만하기', html: uiIcon('close'), onpointerdown: (e) => e.stopPropagation(), onclick: () => { this.game.sfx.play('ui'); this.quit(); } }), this.said = h('div', { class: 'ac-word' }), ...kids);
  }
  word(t, cls = '') { const e = this.said; if (!e) return; e.textContent = t; e.className = 'ac-word ' + cls; void e.offsetWidth; e.classList.add('on'); }

  // 이겼다: 한마디를 보여 주고 서버에 알린다
  win(text, { v, title = '해냈습니다', wait = 0.5, card = true } = {}) {
    const p = this.play; if (!p || p.over) return; p.over = true;
    const g = this.game, end = () => { if (this.play !== p) return; const { q } = this; this.close(); net.send({ t: 'act', a: 'end', v }); void q; };
    g.sfx.play('clear'); buzz(40, true);
    setTimeout(() => { if (this.play !== p) return; if (card) this.sheet({ icon: 'star', title, text, btns: [['좋아요', end, 1]], cls: 'win' }); else end(); }, wait * 1000);
  }
  // 졌다: 다시 할지 묻는다
  lose(text, title = '아쉽습니다') {
    const p = this.play; if (!p || p.over) return; p.over = true; this.game.sfx.play('fail'); buzz(60);
    setTimeout(() => { if (this.play !== p) return; this.sheet({ title, text, btns: [['나중에', () => this.quit()], ['다시 하기', () => this.again(), 1]], cls: 'lose' }); }, 550);
  }
  again() { const { play, o } = this; if (!this.on) return; const P = play.constructor; play.end?.(); this.play = null; net.send({ t: 'act', a: 'again' }); this.play = new P(this, o); this.play.live = true; this._body(); }
  quit() { if (!this.on) return; net.send({ t: 'act', a: 'quit' }); this.close(); }
  close() {
    this.key = null; if (!this.on) return; const p = this.play; this.play = null; this.on = false; this.o = null;
    try { p?.end?.(); } catch (e) { console.error(e); }
    this.el.className = 'hidden'; this.el.replaceChildren(); this._body(); this.game.input.reset(); this.game.player._itKey = null;
  }
  update(dt) {
    // 사진을 찍어야 할 자리에 오면 사진기 단추를 내민다
    if ((this.look = (this.look || 0) - dt) < 0) { this.look = 0.4; const j = this.photoJob(), me = this.game.ents.me, on = !!(j && me && !this.on && !this.game.photo.on && !state.run && !state.room && Math.hypot(me.x - j.o.at[0], me.z - j.o.at[1]) < (j.o.r || 30)); this.cam.classList.toggle('hidden', !on); if (on) this.cam.lastChild.textContent = j.o.poseName ? `${j.o.poseName} 자세로 찍기` : `${j.o.what} 찍기`; }
    const p = this.play; if (p && !p.over) { try { p.step?.(dt); } catch (e) { console.error('놀이 오류', e); this.quit(); } } else if (p) p.after?.(dt); }

  // ---------------------------------------------------------- 비둘기: 어디서나 마칠 수 있는 임무를 다 하면 편지를 물고 날아온다
  _birds() {
    const act = state.quests?.active || {}, first = !this.told; this.told ||= new Set(); for (const id of this.told) if (!act[id]) this.told.delete(id);
    for (const id in act) if (!this.told.has(id) && birdReady(id)) {
      this.told.add(id); if (first) continue;
      const fly = () => {
        if (!state.quests.active[id]) return; if (this.on || this.game.photo.on) { setTimeout(fly, 1200); return; }
        const el = h('button', { class: 'lt-fly', 'aria-label': '비둘기 편지 읽기', onclick: () => { el.remove(); openPanel('letter', id); } }, h('i', { html: mark('pigeon') }), h('span', null, h('b', null, `${NPC_BY_ID[QUEST_BY_ID[id].turnIn].name}의 편지`), h('small', null, '눌러서 읽기')));
        this.game.uiRoot.append(el); this.game.sfx.play('flap'); setTimeout(() => this.game.sfx.play('ok', { gain: 0.6 }), 1100); setTimeout(() => el.classList.add('out'), 9500); setTimeout(() => el.remove(), 10200);
      }; setTimeout(fly, 900);
    }
  }

  // ---------------------------------------------------------- 사진 임무: 사진기 앞에서 찍을 거리가 맞는지 본다
  photoJob() {
    for (const [id, prog] of Object.entries(state.quests?.active || {})) {
      const q = QUEST_BY_ID[id], i = q ? currentObj(q, prog) : -1, o = q?.obj[i];
      if (o?.type === 'act' && o.k === 'photo') return { id, o };
    }
    return null;
  }
  // 사진을 찍은 순간에 부른다. cam 은 찍은 카메라
  shot(cam) {
    const job = this.photoJob(), me = this.game.ents.me; if (!job || !me) return; const { o, id } = job, d = Math.hypot(me.x - o.at[0], me.z - o.at[1]);
    if (d > (o.r || 30)) return;
    const say = (t) => this.game.hud.toast(t);
    if (o.of) {
      const v = cam.position.clone().set(o.of[0], o.of[2] ?? this.game.ents.me.y + 3, o.of[1]).project(cam);
      if (v.z > 1 || Math.abs(v.x) > 0.8 || Math.abs(v.y) > 0.9) { say(`${josa(o.what, '이')} 사진에 담기지 않았습니다. 화면 가운데로 옮겨 다시 찍어 보세요.`); return; }
    }
    if (o.pose && this.game.photo.o?.pose !== o.pose) { say(`${o.poseName} 자세로 찍어야 합니다.`); return; }
    net.send({ t: 'act', a: 'photo', id });
  }
}

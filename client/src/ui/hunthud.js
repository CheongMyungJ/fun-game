// 꿈사냥의 위쪽 알림: 들어갈 때의 꿈 소개, 달의 노래, 남은 때, 짧은 말. 흐름은 dream/index.js 가 부른다
import './hunt.css';
import { DREAMS, RULES, depthName } from '@shared/dreamhunt.js';
import { state, serverNow } from '../state.js';
import { h } from './dom.js';
import { mark } from './marks.js';

const SONG = ['무', '궁', '화', '', '꽃', '이', '', '피', '었', '습', '니', '다'];

export class HuntHud {
  constructor(dream, game) {
    this.dream = dream; this.game = game; this.end = 0;
    this.vig = h('div', { class: 'dh-vig' });
    this.song = h('div', { class: 'dh-song' }, h('div', { class: 'dh-syl' }, SONG.map((s) => h(s ? 'i' : 'u', null, s))), h('div', { class: 'dh-stop' }, h('b', null, '꼼짝 마!'), h('span', null, h('i'))));
    this.time = h('div', { class: 'dh-time' }, h('b'), h('span'));
    this.say = h('div', { class: 'dh-note' });
    this.intro = h('div', { class: 'dh-intro' });
    this.el = h('div', { class: 'dh hidden' }, this.vig, this.song, this.time, this.say);
    game.hud.el.append(this.el); document.body.append(this.intro);      // 소개는 감긴 눈꺼풀 위에도 보인다
  }

  open(m) {
    const D = DREAMS[m.n]; this.close(); this.el.classList.remove('hidden'); this.intro.style.setProperty('--dc', D.cloth[0]); this.until = m.at + 300;
    this.intro.replaceChildren(h('small', null, `${depthName(m.d)} 깊이`), h('h2', null, D.name), h('p', null, D.line),
      h('div', { class: 'dh-rules' }, m.rules.map((k) => h('div', { style: { '--c': RULES[k].c } }, h('i', { html: mark('r_' + k) }), h('span', null, h('b', null, RULES[k].name), RULES[k].line)))));
    this.intro.classList.add('on');
  }
  close() { this.el.classList.add('hidden'); this.intro.classList.remove('on'); this.quiet(); this.timer(0); this.choke(false); this.say.classList.remove('on'); }
  quiet() { clearTimeout(this._st); this.song.className = 'dh-song'; this.vig.classList.remove('look', 'hit'); }

  // 노래: 한 글자씩 켜진다. 마지막 글자가 켜지면 곧 눈을 뜬다
  sing(sec) {
    this.quiet(); this.song.classList.add('on'); const list = [...this.song.querySelectorAll('.dh-syl i')];
    list.forEach((e, i) => { e.className = ''; e.style.transitionDelay = `${((i / list.length) * sec * 0.95).toFixed(2)}s`; }); void this.song.offsetWidth; for (const e of list) e.className = 'on';
  }
  look(sec) {
    this.quiet(); this.song.classList.add('on', 'stop'); this.vig.classList.add('look'); const b = this.song.querySelector('.dh-stop span i'); b.style.animation = 'none'; void b.offsetWidth; b.style.animation = `dh-run ${sec}s linear forwards`;
    this._st = setTimeout(() => this.quiet(), sec * 1000 + 700);
  }
  caught() { this.vig.classList.add('hit'); this.note('달에게 들켰습니다!', 'bad'); setTimeout(() => this.vig.classList.remove('hit'), 420); }
  blink(ok) { this.quiet(); if (ok) this.note('잘 참았습니다', 'good'); }

  note(text, kind = '') { const e = this.say; e.textContent = text; e.className = 'dh-note ' + kind; void e.offsetWidth; e.classList.add('on'); clearTimeout(this._nt); this._nt = setTimeout(() => e.classList.remove('on'), 1700); }
  timer(until, label = '') { this.end = until || 0; this.time.classList.toggle('on', !!until); if (until) this.time.lastChild.textContent = label; }
  choke(on) { if (on === this._ck) return; this._ck = on; this.vig.classList.toggle('choke', on); if (on) this.note('이불에 말렸습니다. 안쪽으로!', 'bad'); }

  done(won) {
    this.quiet(); this.timer(0); this.choke(false); const r = state.run; if (!r) return;
    if (won) this.game.hud.center('꿈이 맑아졌다', `${depthName(r.depth)} 깊이의 악몽을 쫓았습니다`, 'gold'); else this.game.hud.center('꿈이 엉켰다', '쇠동이가 몸을 뒤척입니다', 'red');
  }
  tick(now = serverNow()) {
    if (this.until && now > this.until) { this.until = 0; this.intro.classList.remove('on'); }
    if (this.end) { const s = Math.max(0, Math.ceil((this.end - now) / 1000)); if (s !== this._s) { this._s = s; this.time.firstChild.textContent = s; this.time.classList.toggle('hurry', s <= 5); } }
  }
}

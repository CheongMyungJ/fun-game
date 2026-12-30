// 왼쪽의 할 일 목록: 따라가는 임무와 지금 곁에서 벌어지는 일만 펼치고, 나머지는 한 줄로 줄인다.
// 조이스틱 자리까지는 내려가지 않는다. 넘치는 것은 '외 N개'로 접어 두고, 누르면 모두 펼친다
import { state } from '../state.js';
import { fitTodo, todoRank } from './todofit.js';

export class Todo {
  constructor(hud) {
    this.hud = hud; this.box = hud.q('.hud-left'); this.focus = ''; this.seen = null; this.open = false; this.key = '';
    this.chip = document.createElement('button'); this.chip.className = 'hq-more hidden'; this.box.append(this.chip);
    const flip = (e) => { e.preventDefault(); e.stopPropagation(); hud.game.sfx.play('ui'); this.show(!this.open); };
    this.chip.addEventListener('pointerdown', flip);
    document.addEventListener('pointerdown', (e) => { if (this.open && !this.box.contains(e.target)) this.show(false); }, true);
    addEventListener('resize', () => { this.key = ''; this.fit(); });
  }
  reset() { this.focus = ''; this.seen = null; this.key = ''; this.show(false); }
  show(on) { if (this.open === on) return; this.open = on; clearTimeout(this.t); if (on) this.t = setTimeout(() => this.show(false), 9000); this.box.scrollTop = 0; this.key = ''; this.fit(); }
  follow(id) { if (!id || this.focus === id || !state.quests?.active?.[id]) return; this.focus = id; this.hud.refreshQuests(); }
  // 임무 차례: 따라가는 것이 맨 앞. 새로 맡은 임무는 바로 따라간다
  order(ids) {
    const fresh = this.seen && ids.filter((id) => !this.seen.has(id)).at(-1); this.seen = new Set(ids);
    if (fresh) this.focus = fresh; if (!ids.includes(this.focus)) this.focus = ids[0] || '';
    return this.focus ? [this.focus, ...ids.filter((id) => id !== this.focus)] : ids;
  }
  fit() {
    if (!this.box.offsetParent) { this.key = ''; return; }      // 숨어 있을 때는 잴 수 없다. 다시 보이면 잰다
    const cards = [...this.hud.q('.hud-events').children, ...this.hud.q('.hud-quests').children], lean = this.hud.lean && !this.open;
    const info = cards.map((el) => { const d = el.dataset, k = d.e === 'nm' || d.e === 'ft' ? d.e : d.e ? 'ev' : 'q'; return todoRank(k, el.classList.contains('near'), d.q === this.focus || !d.e && !d.q || el.classList.contains('hint'), el.classList.contains('done')); });
    const buffs = this.hud.q('.st-buffs').childElementCount, party = this.hud.q('.hud-quests').classList.contains('hidden');
    const key = [innerWidth, innerHeight, lean, this.open, buffs, party && this.hud.q('.hud-party').childElementCount, !!state.party, !!state.run, ...cards.map((el, i) => info[i] + ':' + el.children.length + (el.dataset.q || el.dataset.e || el.textContent.length))].join();
    if (key === this.key) return; this.key = key;
    // 위쪽 효과 표시가 두 줄이 되면 그만큼 내려선다
    this.box.style.marginTop = ''; const st = this.hud.q('.hud-status').getBoundingClientRect(), top = this.box.getBoundingClientRect().top; if (st.bottom + 3 > top) this.box.style.marginTop = st.bottom + 3 - top + 'px';
    this.box.classList.toggle('open', this.open);
    this.chip.classList.remove('hidden'); this.chip.textContent = '외 0개';
    const gap = 3, high = (el, one) => { el.classList.remove('gone'); el.classList.toggle('one', one); return el.offsetHeight + gap; };
    const list = cards.map((el, i) => ({ rank: info[i], one: high(el, true), tall: high(el, false) })), hint = document.querySelector('.joy-hint')?.getBoundingClientRect();
    const floor = hint?.height ? hint.top : innerHeight - 154 * Math.min(1, innerHeight / 430), mates = party ? this.hud.q('.hud-party').offsetHeight : 0, room = floor - 6 - mates - this.hud.q('.hud-events').getBoundingClientRect().top;
    const how = this.open ? list.map((c) => (c.rank <= 1 ? 2 : 1)) : fitTodo(list, room, party ? 0 : this.chip.offsetHeight + gap, lean || party), left = how.filter((v) => !v).length;
    cards.forEach((el, i) => { el.classList.toggle('one', how[i] === 1); el.classList.toggle('gone', !how[i]); });
    this.chip.classList.toggle('hidden', party || !left && !this.open); this.chip.textContent = this.open ? '접기' : `외 ${left}개`;
  }
}

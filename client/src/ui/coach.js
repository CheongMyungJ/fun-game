// 단추를 짚어 주는 안내: 필요한 때가 왔을 때 진짜 단추 둘레에 고리를 두르고 한마디만 한다.
//   첫 장면(prologue.js)이 직접 부르기도 하고(show/hide), 들판에서는 아래 TIPS 를 차례로 살펴 처음 겪는 일에 한 번씩만 알려 준다
import './coach.css';
import { state, load, store, countItem } from '../state.js';
import { COMBAT } from '@shared/constants.js';
import { SKILLS } from '@shared/classes.js';
import { isPanelOpen } from './panels.js';

const TOUCH = 'ontouchstart' in window;
const key = (k) => (TOUCH ? '' : ` (${k})`);
const JOY = 'joy';      // 단추가 아니라 화면 왼쪽 아래를 짚는다
const near = (g, r) => g.ents.nearestEnemy(g.ents.me.x, g.ents.me.z, r);

// [이름, 짚을 곳, 제목, 글, 언제, 다 익혔다고 볼 때]
const TIPS = [
  ['move', JOY, '걷기', TOUCH ? '화면 왼쪽을 누른 채 가고 싶은 쪽으로 끌어 보세요' : 'W A S D 또는 화살표로 걷습니다', () => true, (g, s) => Math.hypot(g.ents.me.x - s.x, g.ents.me.z - s.z) > 3],
  ['quest', '.hud-quests .hq:not(.hint)', '임무', '누르면 그곳까지 알아서 걸어갑니다', (g) => !g.nav.active && !near(g, 12), (g) => !!g.nav.active],
  ['atk', '.act.attack', '공격', () => `누르고 있으면 이어서 공격합니다${key('J')}`, (g) => !!near(g, 9), (g) => !!g.player.action],
  ['skill', '.act.skill.s0', '기술', () => `${SKILLS[state.me && document.querySelector('.act.skill.s0')?.dataset.k]?.name || '기술'}: 내공을 써서 크게 때립니다${key('1')}`, (g) => !!near(g, 7) && !!g.coach.seen.atk, (g) => !!g.player.action && !g.player.action.def.basic],
  ['dodge', '.act.dodge', '구르기', `바닥의 붉은 자국이 다 차기 직전에 누르면 피합니다${key('K')}`, (g) => g.dangers.some((d) => Math.hypot(d.x - g.ents.me.x, d.z - g.ents.me.z) < 5), (g) => !!g.player.dodge],
  ['pot', '.act.pot-hp', '물약', `체력이 줄면 마시세요${key('Q')}`, () => state.me.hp / state.me.mhp < 0.5 && ['pot_hp1', 'pot_hp2', 'pot_hp3'].some(countItem), () => state.me.hp / state.me.mhp > 0.7],
  ['ult', '.act.ult', '필살기', `기세가 가득 찼습니다. 큰 적에게 써 보세요${key('G')}`, (g) => state.me.rage >= COMBAT.rageMax && state.me.lv >= COMBAT.rageLv && !!near(g, 10), () => state.me.rage < COMBAT.rageMax],
  ['auto', '.act.auto', '자동 사냥', `쉬고 싶을 때 켜 두면 알아서 싸웁니다${key('R')}`, (g) => (state.me.lv >= 3 || (state.deeds.cnt.kill || 0) >= 6) && !!near(g, 14) && !g.bossNear, () => state.auto],
];

export class Coach {
  constructor(game) {
    this.game = game;
    const el = this.el = document.createElement('div');
    el.className = 'coach hidden';
    el.innerHTML = '<div class="co-ring"><i></i></div><div class="co-hand"></div><div class="co-say"><b></b><span></span></div>';
    game.uiRoot.appendChild(el);
    [this.ring, this.hand, this.box] = el.children;
    this.id = null; this.tip = null; this.acc = 0; this.rest = 0;
  }
  // 예전 안내를 본 기기는 다 아는 것으로 친다
  get seen() { return this._seen ||= load('th_tut') ? Object.fromEntries(TIPS.map((t) => [t[0], 1])) : Object.fromEntries((load('th_coach') || '').split(',').filter(Boolean).map((k) => [k, 1])); }
  learn(...ids) { for (const id of ids) this.seen[id] = 1; store('th_coach', Object.keys(this.seen).join()); }

  // at: 단추를 고르는 선택자 또는 'joy'. sec: 고리가 이만큼에 걸쳐 조여든다(딱 맞춰 누르기)
  show(id, at, title, text, sec = 0) {
    this.id = id; this.at = at; this.sec = sec;
    this.box.children[0].textContent = title; this.box.children[1].textContent = typeof text === 'function' ? text() : text;
    this.hand.classList.toggle('on', at === JOY);
    this.ring.classList.toggle('timed', !!sec);
    this.el.classList.remove('hidden', 'pop'); void this.el.offsetWidth; this.el.classList.add('pop');
    const i = this.ring.firstChild; i.style.animation = 'none'; void i.offsetWidth; i.style.animation = sec ? `cotime ${sec}s linear forwards` : '';
    this.place();
  }
  hide(id) { if (id && this.id !== id) return; this.id = null; this.tip = null; this.el.classList.add('hidden'); }

  place() {
    const W = window.innerWidth, H = window.innerHeight;
    let x, y, s;
    if (this.at === JOY) { s = Math.min(150, H * 0.34); x = Math.max(110, W * 0.14); y = H - s * 0.78; } else {
      const el = document.querySelector('#hud ' + this.at), r = el?.getBoundingClientRect();
      if (!r?.width) { this.el.style.visibility = 'hidden'; return false; }
      x = r.left + r.width / 2; y = r.top + r.height / 2; s = Math.max(r.width > r.height * 1.6 ? 0 : Math.max(r.width, r.height), 0);
      if (!s) { this._frame(r, W, H); return true; }
      s += 14;
    }
    this.el.style.visibility = '';
    this.ring.classList.remove('box');
    Object.assign(this.ring.style, { left: x - s / 2 + 'px', top: y - s / 2 + 'px', width: s + 'px', height: s + 'px' });
    this.hand.style.transform = `translate(${x}px, ${y}px)`;
    const b = this.box, bw = b.offsetWidth, bh = b.offsetHeight, left = x > W / 2;
    b.style.left = (left ? x - s / 2 - bw - 14 : x + s / 2 + 14) + 'px';
    b.style.top = Math.max(8, Math.min(H - bh - 8, y - bh / 2)) + 'px';
    b.classList.toggle('left', left);
    return true;
  }
  // 넓은 칸(임무 줄)은 네모난 테를 두른다
  _frame(r, W, H) {
    this.el.style.visibility = ''; this.ring.classList.add('box');
    Object.assign(this.ring.style, { left: r.left - 5 + 'px', top: r.top - 4 + 'px', width: r.width + 10 + 'px', height: r.height + 8 + 'px' });
    const b = this.box, left = r.left > W / 2;
    b.style.left = (left ? r.left - b.offsetWidth - 18 : r.right + 18) + 'px';
    b.style.top = Math.max(8, Math.min(H - b.offsetHeight - 8, r.top + r.height / 2 - b.offsetHeight / 2)) + 'px';
    b.classList.toggle('left', left);
  }

  update(dt) {
    if ((this.acc += dt) < 0.2) return;
    const step = this.acc; this.acc = 0;
    if (this.id) this.place();
    const g = this.game, me = g.ents.me;
    if (state.run?.pro) return;
    const busy = isPanelOpen() || state.room || state.run || !me || state.me.dead || g.riding.on || g.saving;
    if (this.tip) {
      const [id, , , , , done] = this.tip.t;
      if ((this.tip.left -= step) <= 0 || (!busy && done(g, this.tip.at))) { this.learn(id); this.hide(); this.rest = 1.6; } else if (busy) this.hide();
      return;
    }
    if (busy || (this.rest -= step) > 0) return;
    for (const t of TIPS) {
      if (this.seen[t[0]] || !t[4](g)) continue;
      if (t[1] !== JOY && !document.querySelector('#hud ' + t[1])?.offsetWidth) continue;
      this.show('tip', t[1], t[2], t[3]); this.tip = { t, left: 9, at: { x: me.x, z: me.z } };
      return;
    }
  }
  reset() { this.hide(); this.rest = 1; }
}

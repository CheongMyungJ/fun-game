// 천 마디 지네: 위쪽의 머리 체력과 마디 그림, 다음 때를 알리는 쪽지, 붉은 안개, 결과 창(싸움은 ../jine.js)
import { JINE, JINE_NAME, jineTime, inJine } from '@shared/jine.js';
import { ITEMS, RARITY } from '@shared/items.js';
import { gearName } from '@shared/gear.js';
import { state, serverNow } from '../state.js';
import { esc } from '../entities.js';
import { itemIcon, uiIcon } from './icons.js';
import './jine.css';

const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, bits = (v) => { let n = 0; for (; v; v &= v - 1) n++; return n; };
const X = (i) => 38 + i * 19, Y = (i) => 15 + Math.sin(i * 0.85 + 0.4) * 2.6;
// 지네 한 마리를 눕혀 그린다. 마디마다 체력이 차 있고, 끊기면 갈라지며 다시 붙을 때까지 남은 초가 적힌다
const body = () => `<svg class="jh-body" viewBox="0 0 274 32" aria-hidden="true"><g class="jh-head"><path class="an" d="M10 9C5 3 2 3 1 5M14 7C12 2 9 0 6 1"/><path class="jw" d="M8 13C1 11-1 17 4 20M9 20C4 23 5 27 10 26"/><path class="hd" d="M7 16C7 9 14 6 21 7C28 8 31 12 31 16C31 20 28 25 21 25C14 26 7 23 7 16Z"/><circle class="ey" cx="13" cy="12.4" r="2.1"/><circle class="ey" cx="13" cy="19.8" r="2.1"/></g>`
  + Array.from({ length: JINE.n }, (_, i) => `<g class="jh-s" transform="translate(${X(i)} ${Y(i).toFixed(1)})"><path class="lg" d="M-3-6L-5-12M4-6L4-12M-3 7L-5 13M4 7L4 13"/><rect class="bg" x="-8" y="-7" width="17" height="14" rx="5"/><rect class="hp" x="-8" y="-7" width="17" height="14" rx="5"/><path class="rd" d="M4-7Q8 0 4 7"/><path class="ck" d="M-1-8L2-2L-2 2L1 8"/><text y="3.6" x="0.5"></text></g>`).join('') + '<path class="tl" d="M259 16Q266 8 273 9M259 18Q266 25 273 23"/></svg>';

export class JineHud {
  constructor(fight) {
    this.f = fight; this.t = 0; this.last = '';
    const el = (this.el = document.createElement('div')); el.className = 'jh hidden';
    el.innerHTML = `<div class="jh-top"><b>${JINE_NAME}</b><span class="jh-t"></span></div><div class="jh-bar">${'<i><u></u></i>'.repeat(JINE.rounds)}</div>${body()}<p class="jh-say"></p>`;
    const chip = (this.chip = document.createElement('button')); chip.className = 'jine-chip hidden'; chip.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a4 4 0 0 1 4 4c0 3-8 3-8 6s8 3 8 5a3 3 0 0 1-3 3"/><path class="l" d="M8 5 5 3M16 5l3-2M8 10l-4-1M16 9l4-1M8 15l-4 1M16 15l4 1"/></svg><span><b></b><em></em></span>`;
    chip.addEventListener('click', () => { this.f.game.sfx.play('ui'); if (chip.dataset.k === 'home') this.f.home(); else this.f.go(); });
    this.red = document.createElement('div'); this.red.className = 'jine-red';
    const hud = fight.game.hud.el; hud.append(el, chip); document.getElementById('ui')?.prepend(this.red) ?? document.body.append(this.red);
    this.segs = [...el.querySelectorAll('.jh-s')].map((g) => ({ g, hp: g.querySelector('.hp'), tx: g.querySelector('text'), k: '' })); this.bars = [...el.querySelectorAll('.jh-bar i')]; this.time = el.querySelector('.jh-t'); this.say = el.querySelector('.jh-say'); this.lt = chip.querySelector('b'); this.ls = chip.querySelector('em');
  }
  veil(k) { if (k === this._v) return; this._v = k; this.red.style.opacity = k.toFixed(2); this.red.style.display = k > 0.01 ? '' : 'none'; }
  on(m) { if (m.s === 'pay') this.end(m); else if (m.s === 'here') this.ret = true; else if (m.s === 'home') { this.ret = false; this.close(); } else if (m.s === 'set') this.close(); this.t = 0; }
  lesson() { if (this.told) return; this.told = true; this.f.game.hud.tip('지네 잡는 법', `몸 마디 ${JINE.need}개를 끊으면 두꺼비가 머리를 붙듭니다. 그때 머리를 치세요. 끊긴 마디는 잠시 뒤 다시 붙으니 흩어져서 함께 끊는 편이 빠릅니다.`, 12000); }
  clear() { this.el.classList.add('hidden'); this.chip.classList.add('hidden'); document.body.classList.remove('in-jine'); this.close(); this.ret = false; this.veil(0); }
  close() { this.card?.remove(); this.card = null; }

  update(dt) {
    this.t -= dt; if (this.t > 0) return; this.t = 0.12; const f = this.f, b = f.b, now = serverNow(), show = f.here && !!b && b.st !== 'win' && b.st !== 'flee';
    if (show !== this.shown) { this.shown = show; this.el.classList.toggle('hidden', !show); document.body.classList.toggle('in-jine', show); if (show) f.game.hud.q('.hud-boss')?.classList.add('hidden'); }
    this._chip(now); if (!show) return;
    const h = f.head(), n = bits(b.mask & ~(b.gone || 0)), down = b.st === 'down', left = Math.max(0, (b.end - now) / 1000);
    this.time.textContent = mmss(left); this.time.classList.toggle('hurry', left < 60); this.el.classList.toggle('open', down);
    if (h) { const k = h.hp / Math.max(1, h.mhp); this.bars.forEach((e, i) => { const v = Math.max(0, Math.min(1, k * JINE.rounds - (JINE.rounds - 1 - i))); e.firstChild.style.width = (v * 100).toFixed(1) + '%'; e.classList.toggle('now', i === (b.round || 0)); }); }
    for (let i = 0; i < JINE.n; i++) {
      const S = this.segs[i], bit = 1 << i, gone = (b.gone || 0) & bit, cutt = b.mask & bit, e = f.seg(i), k = gone ? 'gone' : cutt ? 'cut' : 'ok'; if (S.k !== k) { S.k = k; S.g.setAttribute('class', 'jh-s ' + k); }
      if (k === 'ok') { const w = (17 * Math.max(0.04, Math.min(1, e ? e.hp / Math.max(1, e.mhp) : 1))).toFixed(1); if (S.w !== w) { S.w = w; S.hp.setAttribute('width', w); S.g.classList.toggle('low', e && e.hp < e.mhp * 0.4); } if (S.tv) { S.tv = ''; S.tx.textContent = ''; } } else { const v = k === 'cut' && !down ? String(Math.max(0, Math.ceil(((b.back[i] || 0) - now) / 1000))) : ''; if (S.tv !== v) { S.tv = v; S.tx.textContent = v; } }
    }
    const s = down ? `머리를 치세요! <b>${Math.max(0, Math.ceil((b.until - now) / 1000))}</b>` : b.st === 'rise' ? '땅이 갈라집니다' : `마디를 끊으세요 <b>${Math.min(n, JINE.need)}/${JINE.need}</b>`; if (s !== this.last) { this.last = s; this.say.innerHTML = s; }
  }
  // 곧 나타나거나 와 있는 동안 화면에 남는 쪽지. 누르면 그리로 간다
  _chip(now) {
    const me = this.f.game.ents.me, T = jineTime(now), c = this.chip; let k = '';
    if (me && state.me?.lv >= JINE.lv && !state.run && !state.room && !document.body.classList.contains('pro-cine')) {
      const near = inJine(me.x, me.z, 12), live = !!this.f.b && !['win', 'flee'].includes(this.f.b.st);
      if (near) { if (this.ret && !live) k = 'home'; else if (!live && (T.soon || T.open && state.jineOver !== T.no)) k = 'wait'; } else if (T.soon || T.open && state.jineOver !== T.no) k = 'go';
    }
    if (k !== c.dataset.k) { c.dataset.k = k; c.classList.toggle('hidden', !k); } if (!k) return;
    const a = k === 'home' ? '있던 곳으로' : JINE_NAME, d = k === 'home' ? '돌아가기' : T.soon ? `${mmss(T.left / 1000)} 뒤 나타납니다` : k === 'wait' ? '싸움터 안으로 들어서면 시작합니다' : '지금 나타났습니다 · 누르면 갑니다';
    if (this.lt.textContent !== a) this.lt.textContent = a; if (this.ls.textContent !== d) this.ls.textContent = d; c.classList.toggle('live', T.open);
  }
  end(m) {
    const g = this.f.game, items = m.got || [], me = state.me, el = document.createElement('div'); el.className = 'jine-end' + (m.win ? ' win' : ''); const most = Math.max(0.01, ...m.top.map((t) => t.v));
    const it = (s) => { const d = ITEMS[s.id]; if (!d) return ''; const eq = d.type === 'equip'; return `<li class="${eq ? 'r' + (s.r || 0) : ''}" style="${eq ? `--rc:${RARITY[s.r || 0].color}` : ''}">${itemIcon(s.id)}<span>${esc(eq ? gearName(s) : d.name)}${s.n > 1 ? ` <b>${s.n}</b>` : ''}</span></li>`; };
    el.innerHTML = `<div class="je-in"><h3>${m.win ? '천 마디 지네를 쓰러뜨렸다' : '지네가 달아났다'}</h3><p class="je-sub">${m.win ? (m.first ? `오늘 ${m.jn?.n || 1}번째 · 하루 ${JINE.day}번까지는 상이 넉넉합니다` : '오늘 넉넉한 상은 다 받았습니다. 그래도 조금은 나눕니다') : '모인 만큼은 나누어 드립니다'}</p>
      <div class="je-two"><ul class="je-got">${items.map(it).join('')}<li>${uiIcon('coin')}<span>엽전 <b>${m.gold.toLocaleString()}</b></span></li><li class="xp"><i>경험</i><span><b>${m.xp.toLocaleString()}</b></span></li></ul>
      <ol class="je-top">${m.top.map((t) => `<li class="${t.n === me.name ? 'me' : ''}"><span>${esc(t.n)}</span><i><u style="width:${(t.v / most * 100).toFixed(0)}%"></u></i><b>${Math.round(t.v * 100)}%</b><em>마디 ${t.cut}</em></li>`).join('')}</ol></div>
      <div class="je-btn">${this.ret ? '<button class="btn" data-a="home">있던 곳으로</button>' : ''}<button class="btn primary" data-a="ok">확인</button></div></div>`;
    el.addEventListener('click', (e) => { const a = e.target.closest('button')?.dataset.a; if (!a) return; g.sfx.play('ui'); this.close(); if (a === 'home') this.f.home(); });
    this.close(); this.card = el; setTimeout(() => { if (this.card === el) { document.body.append(el); g.sfx.play(m.win ? 'clear' : 'ok'); } }, m.win ? 4600 : 1600);
  }
}

// 끝없는 고개: 고개 사이의 어둠, 범에게 값을 고르는 화면, 왼쪽 위 상자의 떡과 저주(싸움터는 ../gogae.js)
import './gogae.css';
import { GOGAE, passName, TTEOK, LAND_NAMES } from '@shared/gogae.js';
import { CURSES } from '@shared/curses.js';
import { state, serverNow } from '../state.js';
import { net } from '../net.js';
import { esc } from '../entities.js';
import { mark } from './marks.js';

export const CAKE = '<svg class="gg-cake" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.500 13.500C2.500 9 6.500 6.500 12 6.500s9.500 2.500 9.500 7-4 6-9.500 6-9.500-1.500-9.500-6z" fill="#fffaf4" stroke="#c9b8b4" stroke-width="1"/><path d="M4 15.500c1.500 2 4.500 2.700 8 2.700s6.500-.7 8-2.700" fill="none" stroke="#e8d6d4" stroke-width="1.600" stroke-linecap="round"/><circle cx="12" cy="10.200" r="2.300" fill="#e8483f"/><path d="M12 6.800v1.200M12 12.400v1.200M8.600 10.200h1.200M14.200 10.200h1.200" stroke="#7ab05a" stroke-width="1.400" stroke-linecap="round"/></svg>';
export const cakes = (n, of = GOGAE.hold) => Array.from({ length: of }, (_, i) => `<i class="${i < n ? 'on' : ''}">${CAKE}</i>`).join('');
export const cursePips = (id, n, next) => (CURSES[id].max > 1 ? `<span class="gg-pips">${Array.from({ length: CURSES[id].max }, (_, i) => `<i class="${i < n ? 'on' : next && i === n ? 'new' : ''}"></i>`).join('')}</span>` : '');

export class GogaeHud {
  constructor(g) {
    this.g = g; const mk = (c) => { const el = document.createElement('div'); el.className = c; document.body.append(el); return el; };
    this.ink = mk('gg-dark hidden'); this.pay = mk('gg-toll hidden');
    this.pay.addEventListener('click', (e) => { const b = e.target.closest('button[data-id]'); if (!b || b.disabled || this.done || !this.mine) return; this.done = true; this.g.game.sfx.play('ui'); b.classList.add('go'); this.pay.classList.add('sent'); net.send({ t: 'gg', a: 'pay', id: b.dataset.id }); });
  }
  // ---------------------------------------------------------------- 고개에서 고개로
  dark(k, v, now) { const el = this.ink; clearTimeout(this._off); el.innerHTML = v ? `<div><small>${LAND_NAMES[v.land]}</small><b>${passName(k)}</b><h3>${v.name}</h3><p>${v.line}</p></div>` : ''; el.classList.remove('hidden'); if (now) el.classList.add('now'); void el.offsetWidth; el.classList.add('on'); }
  light() { const el = this.ink; if (el.classList.contains('hidden')) return; el.classList.remove('now', 'on'); clearTimeout(this._off); this._off = setTimeout(() => el.classList.add('hidden'), 700); }
  // ---------------------------------------------------------------- 값 치르기
  toll(m, line) {
    const el = this.pay; clearTimeout(this._gone); this.until = 0; if (!m) { el.classList.add('hidden'); el.innerHTML = ''; return; }
    this.until = m.until; this.sec = Math.max(1, (m.until - serverNow()) / 1000); this.done = false; const mine = (this.mine = m.who === state.me.id);
    const cards = m.opts.map((id, i) => { const n = m.cu[id] || 0, C = CURSES[id]; return `<button data-id="${id}" style="--i:${i + 1}"${mine ? '' : ' disabled'}><i class="ic">${mark('cu_' + id)}</i><b>${C.name}</b><p>${C.desc(n + 1)}</p>${n ? `<small>지금 ${n}겹</small>` : ''}${cursePips(id, n, true)}</button>`; }).join('');
    el.innerHTML = `<p class="gg-say"><small>고개지기 범</small>“${line}”</p><div class="gg-row"><button class="cake" data-id="${TTEOK}" style="--i:0"${mine && m.tteok ? '' : ' disabled'}><i class="ic">${CAKE}</i><b>떡 하나 주기</b><p>${m.tteok ? '저주 없이 지나갑니다' : '남은 떡이 없습니다'}</p><small>남은 떡 ${m.tteok}개</small></button><span class="or">또는<br>저주 하나</span>${cards}</div><div class="gg-foot"><u><i></i></u><span>${mine ? '떡을 주거나 저주를 하나 받아야 다음 고개로 갑니다' : `${esc(m.name)} 님이 값을 고르는 중입니다`}</span></div>`;
    el.classList.remove('hidden', 'sent'); void el.offsetWidth; el.classList.add('on');
  }
  paid(m, line) {
    const el = this.pay; if (el.classList.contains('hidden')) return; this.until = 0; this.done = true; el.classList.add('sent'); el.querySelectorAll('button').forEach((b) => b.classList.toggle('go', b.dataset.id === m.id)); const p = el.querySelector('.gg-say'); if (p) p.innerHTML = `<small>고개지기 범</small>“${line}”`; const s = el.querySelector('.gg-foot span'); if (s) s.textContent = m.id === TTEOK ? `떡 하나를 주었습니다. 남은 떡 ${m.tteok}개` : `${CURSES[m.id].name}: ${CURSES[m.id].desc(m.cu[m.id])}`;
  }
  hurt() { this.g.game.hud.q('.hud-run')?.querySelector('.gg-safe')?.classList.add('off'); }
  // ---------------------------------------------------------------- 왼쪽 위 상자
  draw(r, box, boons) {
    if (box.dataset.k !== 'gg') { box.dataset.k = 'gg'; box.style.removeProperty('--rc'); box.innerHTML = '<div class="run-top"><b></b><span class="run-time"></span><button class="run-quit">나가기</button></div><div class="run-what"></div><div class="gg-line"><div class="gg-cakes"></div><span class="gg-safe">안 맞으면 떡 하나</span></div><div class="run-boons"></div><div class="gg-cus"></div>'; }
    const [top, what, line, bo, cu] = box.children; top.children[0].textContent = passName(r.k); what.textContent = r.phase === 'pick' ? (r.ch ? '가호를 고르세요' : r.wait ? `${r.wait}명이 가호를 고르는 중` : '잠시 숨을 고릅니다') : r.phase === 'toll' ? '범이 길을 막았습니다' : r.phase === 'ready' ? '곧 요괴가 몰려옵니다' : r.phase === 'fight' ? (r.boss ? '우두머리를 쓰러뜨리세요' : `남은 요괴 ${r.left}${r.ws > 1 ? ` · ${r.w}/${r.ws}물결` : ''}`) : '다음 고개로 갑니다';
    line.children[0].innerHTML = cakes(r.tteok); line.children[1].classList.toggle('hidden', r.phase !== 'fight' && r.phase !== 'ready'); if (r.phase === 'ready') line.children[1].classList.remove('off'); else if (r.hurt) line.children[1].classList.add('off');
    bo.innerHTML = boons; cu.innerHTML = Object.entries(r.cu || {}).filter(([, n]) => n).map(([id, n]) => `<span title="${CURSES[id].name}">${mark('cu_' + id)}${n > 1 ? `<i>${n}</i>` : ''}</span>`).join('');
  }
  on() {}
  tick() { if (!this.until) return; const el = this.pay.querySelector('.gg-foot i'); if (el) el.style.transform = `scaleX(${Math.max(0, Math.min(1, (this.until - serverNow()) / 1000 / this.sec)).toFixed(3)})`; }
  clear() { this.toll(null); this.ink.classList.add('hidden'); this.ink.classList.remove('on', 'now'); }
}

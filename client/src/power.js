// 내 전투력: 셈은 shared/power.js 가 하고, 여기서는 지금의 나를 넣어 준다. 오르면 잠깐 보여 준다
import './ui/power.css';
import { powerOf, powerFit, recPower } from '@shared/power.js';
import { ITEMS } from '@shared/items.js';
import { state, events } from './state.js';
import { h, fmt } from './ui/dom.js';

const calc = (c, pals) => powerOf({ classId: c.classId, lv: c.lv, eq: c.eq, sk: c.sk, mods: [c.om, pals] });
const mine = () => ({ classId: state.me.classId, lv: state.me.lv, eq: state.eq || {}, sk: state.sk, om: state.me.om });
export const myPower = () => (state.me ? calc(mine(), state.me.pm) : 0);
// 동료와 요괴를 뺀 내 몸과 장비의 힘(귀문은 혼자 몸으로 들어간다). 서버의 셈과 같다
export const bodyPower = () => (state.me ? calc(mine(), {}) : 0);
// 이 장비로 바꾸면: { now, next, d }. 내가 찰 수 없는 직업의 것이면 null
export function swapPower(inst) {
  const def = ITEMS[inst?.id], c = state.me && mine();
  if (!c || def?.type !== 'equip' || (def.cls && def.cls !== c.classId)) return null;
  const now = calc(c, state.me.pm), next = calc({ ...c, eq: { ...c.eq, [def.slot]: inst } }, state.me.pm);
  return { now, next, d: next - now };
}
export function swapRow(inst) {
  const p = swapPower(inst); if (!p) return null;
  return h('div', { class: 'pow-swap' }, h('span', null, '바꾸면 전투력'), h('b', null, fmt(p.next)), h('i', { class: p.d > 0 ? 'up' : p.d < 0 ? 'down' : '' }, p.d ? `${p.d > 0 ? '▲' : '▼'}${fmt(Math.abs(p.d))}` : '그대로'));
}

// 권장 전투력. 입장이나 싸움을 막지 않는 길잡이다
export const fitOf = (lv, strong = false, power = myPower()) => { const rec = recPower(lv, strong); return { rec, fit: powerFit(power, rec, state.me?.lv || 1, lv) }; };
export const recChip = (lv, strong, power) => { const r = fitOf(lv, strong, power); return h('span', { class: 'chip pow ' + r.fit, title: '권장 전투력' }, `권장 ${fmt(r.rec)}`); };

// ---------------------------------------------------------------- 올랐을 때의 연출
// 동료나 요괴가 곁을 드나들며 바뀌는 것은 빼고, 내 몸에 남는 힘이 올랐을 때만 보여 준다
let seen = null, timer = 0, el = null, hide = 0, raf = 0;
function look(game) {
  if (!state.me) return;
  const c = mine(), old = seen; seen = { ...c, eq: { ...c.eq }, sk: structuredClone(c.sk || {}), om: { ...c.om } };
  if (!old || old.classId !== c.classId) return;
  const was = calc(old, state.me.pm), now = calc(c, state.me.pm);
  if (now > was) showUp(was, now, game);
}
export function showUp(was, now, game) {
  el?.remove(); clearTimeout(hide); cancelAnimationFrame(raf);
  const num = h('b', null, fmt(was)), still = state.settings?.shake === 0;
  el = h('div', { class: 'pow-up' + (still ? ' still' : ''), role: 'status' }, h('span', null, '전투력'), num, h('i', null, `▲${fmt(now - was)}`));
  document.body.appendChild(el);
  const t0 = performance.now();
  const step = (t) => { const k = still ? 1 : Math.max(0, Math.min(1, (t - t0 - 180) / 620)); num.textContent = fmt(was + (now - was) * (1 - (1 - k) ** 3)); if (k < 1) raf = requestAnimationFrame(step); };
  raf = requestAnimationFrame(step);
  game?.sfx?.play('boon');
  hide = setTimeout(() => { el?.classList.add('out'); hide = setTimeout(() => { el?.remove(); el = null; }, 300); }, 2300);
}
export function watchPower(game) {
  events.on('welcome', () => { clearTimeout(timer); timer = 0; seen = null; look(game); });
  // 장비와 능력치 소식은 따로 오므로 잠깐 모아서 본다
  const soon = () => { clearTimeout(timer); timer = setTimeout(() => look(game), 260); };
  events.on('me', (m) => { if (m.om || m.lv) soon(); });
  for (const k of ['eq', 'sk']) events.on(k, soon);
}

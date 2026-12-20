// 메뉴 패널 틀: 패널 열기/닫기, 왼쪽 메뉴 레일, 새로 그리기, 결투 신청 알림
import '../theme.css';
import './panels.css';
import { state, events } from '../state.js';
import { net } from '../net.js';
import { h } from './dom.js';
import { inventoryPanel, characterPanel } from './p_bag.js';
import { skillsPanel, questsPanel, lifePanel } from './p_info.js';
import { mapPanel, settingsPanel, playerPanel } from './p_misc.js';
import { npcPanel } from './p_npc.js';

const REGISTRY = {
  inventory: inventoryPanel, character: characterPanel, skills: skillsPanel, quests: questsPanel,
  life: lifePanel, map: mapPanel, settings: settingsPanel, npc: npcPanel, player: playerPanel,
};
// 왼쪽 메뉴 레일: [패널, 도장 글자, 이름]
const RAIL = [
  ['inventory', '囊', '가방'], ['character', '身', '캐릭터'], ['skills', '武', '무공'], ['quests', '任', '임무'],
  ['life', '生', '생활'], ['map', '圖', '지도'], ['settings', '設', '설정'],
];
const REFRESH_EVENTS = ['me', 'inv', 'eq', 'q', 'life', 'buffs', 'cd', 'market', 'settings'];
const PASS_EVENTS = ['craftOk', 'enh', 'market'];

let root = null;
let game = null;
let cur = null;          // { name, arg, panel, bodyEl, headEl, noticeEl }
let queued = false;
let tickTimer = null;
let noticeTimer = null;

export function initPanels({ game: g }) {
  game = g || game;
  if (root) return;
  root = h('div', { id: 'panels', class: 'hidden' });
  document.body.appendChild(root);
  for (const ev of REFRESH_EVENTS) events.on(ev, () => scheduleRefresh());
  for (const ev of PASS_EVENTS) events.on(ev, (msg) => { if (cur?.panel.onEvent) { cur.panel.onEvent(ev, msg); scheduleRefresh(); } });
  events.on('sys', (msg) => { if (cur && msg?.text) notice(msg.text, msg.kind); });
  events.on('duel', onDuel);
  events.on('disconnect', () => { closePanels(); hideDuelPopup(); });
}

export function isPanelOpen() { return !!cur; }

export function closePanels() {
  if (!cur) return;
  try { cur.panel.destroy?.(); } catch (e) { console.error(e); }
  cur = null;
  clearInterval(tickTimer); tickTimer = null;
  if (root) {
    for (const el of [...root.children]) if (!el.classList.contains('duel-pop')) el.remove();
    if (!root.children.length) root.classList.add('hidden');
    root.classList.remove('open');
  }
  events.emit('panel', { open: false });
}

export function openPanel(name, arg) {
  if (!root) initPanels({ game });
  const make = REGISTRY[name];
  if (!make) return;
  if (cur) { try { cur.panel.destroy?.(); } catch (e) { console.error(e); } }
  clearInterval(tickTimer);
  for (const el of [...root.children]) if (!el.classList.contains('duel-pop')) el.remove();

  const ctx = { game, refresh: scheduleRefresh, close: closePanels, open: openPanel, notice };
  const panel = make(ctx, arg);
  if (!panel) { cur = null; root.classList.toggle('hidden', !root.children.length); return; }
  const onRail = RAIL.some((r) => r[0] === name);

  const headEl = h('div', { class: 'pn-head-extra' });
  const bodyEl = h('div', { class: 'pn-body' });
  const noticeEl = h('div', { class: 'pn-notice hidden' });
  const sheet = h('div', { class: 'pn-sheet' + (panel.small ? ' small' : '') + (onRail ? ' with-rail' : '') + ` pn-${name}` },
    onRail ? h('nav', { class: 'pn-rail' }, RAIL.map(([key, seal, label]) =>
      h('button', { class: key === name ? 'on' : '', onclick: () => { if (key !== cur?.name) openPanel(key); } }, h('b', null, seal), h('span', null, label)))) : null,
    h('div', { class: 'pn-main' },
      h('header', { class: 'pn-head' },
        h('span', { class: 'pn-seal' }, panel.seal || '虎'),
        h('h2', null, panel.title || ''),
        headEl,
        h('button', { class: 'pn-close', 'aria-label': '닫기', onclick: closePanels }, '✕')),
      bodyEl, noticeEl),
    h('i', { class: 'pn-corner tl' }), h('i', { class: 'pn-corner tr' }), h('i', { class: 'pn-corner bl' }), h('i', { class: 'pn-corner br' }));
  const backdrop = h('div', { class: 'pn-backdrop', onclick: closePanels });
  root.prepend(backdrop, sheet);
  root.classList.remove('hidden');
  root.classList.add('open');
  cur = { name, arg, panel, bodyEl, headEl, noticeEl };
  draw();
  if (panel.tick) tickTimer = setInterval(() => { if (cur?.panel === panel) panel.tick(); }, panel.tickMs || 500);
  events.emit('panel', { open: true, name });
}

function scheduleRefresh() {
  if (!cur || queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; draw(); });
}

function draw() {
  if (!cur) return;
  const { panel, bodyEl, headEl } = cur;
  // 스크롤 위치 보존
  const scrolls = {};
  bodyEl.querySelectorAll('[data-scroll]').forEach((el) => { scrolls[el.dataset.scroll] = el.scrollTop; });
  let content, head;
  try {
    content = panel.render();
    head = panel.head ? panel.head() : null;
  } catch (e) {
    console.error('[panel ' + cur.name + ']', e);
    content = h('p', { class: 'pn-empty' }, '화면을 그리는 중 문제가 생겼습니다.');
  }
  bodyEl.replaceChildren(content);
  headEl.replaceChildren(...(head ? [].concat(head) : []));
  bodyEl.querySelectorAll('[data-scroll]').forEach((el) => { const v = scrolls[el.dataset.scroll]; if (v) el.scrollTop = v; });
  panel.afterRender?.(bodyEl);
}

function notice(text, kind) {
  if (!cur) return;
  const el = cur.noticeEl;
  el.textContent = text;
  el.className = 'pn-notice ' + (kind || 'info');
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => el.classList.add('hidden'), 2600);
}

// ------------------------------------------------------------ 결투 신청 알림
let duelPop = null;
let duelTimer = null;
const DUEL_WAIT = 15;

function hideDuelPopup() {
  clearTimeout(duelTimer); duelTimer = null;
  if (duelPop) { duelPop.remove(); duelPop = null; }
  if (root && !root.children.length) root.classList.add('hidden');
}

function onDuel(msg) {
  if (!msg || !root) return;
  if (msg.s !== 'req') { if (msg.s === 'start' || msg.s === 'end') hideDuelPopup(); return; }
  if (duelPop) { net.send({ t: 'duelAns', id: msg.id, ok: false }); return; }   // 이미 다른 신청을 보고 있음
  const answer = (ok) => { net.send({ t: 'duelAns', id: msg.id, ok }); hideDuelPopup(); if (ok) closePanels(); };
  duelPop = h('div', { class: 'duel-pop' },
    h('div', { class: 'duel-seal' }, '決'),
    h('div', { class: 'duel-text' }, h('b', null, msg.n || '누군가'), ' 님이 결투를 신청했습니다.', h('small', null, '결투에서는 죽지 않으며, 끝나면 체력이 회복됩니다.')),
    h('div', { class: 'duel-btns' },
      h('button', { class: 'btn small', onclick: () => answer(false) }, '거절'),
      h('button', { class: 'btn small primary', onclick: () => answer(true) }, '수락')),
    h('i', { class: 'duel-timer', style: { 'animation-duration': DUEL_WAIT + 's' } }));
  root.appendChild(duelPop);
  root.classList.remove('hidden');
  duelTimer = setTimeout(() => answer(false), DUEL_WAIT * 1000);
}

// 개발용: 현재 상태 확인
export function _debugState() { return { open: cur?.name || null, me: state.me }; }

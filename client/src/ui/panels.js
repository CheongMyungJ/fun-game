// 메뉴 패널 틀: 패널 열기/닫기, 왼쪽 메뉴 레일, 새로 그리기, 결투 신청 알림
import '../theme.css';
import './panels.css';
import { state, events } from '../state.js';
import { net } from '../net.js';
import { CLASSES } from '@shared/classes.js';
import { PARTY } from '@shared/constants.js';
import { DUNGEONS, MODES } from '@shared/dungeons.js';
import { depthName } from '@shared/dreamhunt.js';
import { h, itemLabel } from './dom.js';
import { uiIcon } from './icons.js';
import { mark } from './marks.js';
import { inventoryPanel, characterPanel } from './p_bag.js';
import { questsPanel, riddlePanel, letterPanel } from './p_info.js';
import { lifePanel } from './p_life.js';
import { skillsPanel, deedsPanel } from './p_growth.js';
import { trialQuitPanel, trialEndPanel } from './p_trial.js';
import { dungeonPanel, dungeonEndPanel } from './p_dungeon.js';
import { mapPanel, settingsPanel } from './p_misc.js';
import { peoplePanel, playerPanel } from './p_people.js';
import { npcPanel } from './p_npc.js';
import { talkPanel } from './p_talk.js';
import { marketPanel } from './p_market.js';
import { horsePanel, horseNewPanel } from './p_horse.js';
import { matesPanel, mateNewPanel } from './p_mates.js';
import { petsPanel, petNewPanel } from './p_pets.js';
import { homePanel, homeNotePanel } from './p_home.js';
import { dosulPanel } from './p_dosul.js';
import { foldPanel } from './p_fold.js';
import { sangunPanel } from './p_sangun.js';
import { nightPanel } from './p_night.js';
import { festPanel } from './p_fest.js';
import { vanPanel, vanEndPanel } from './p_van.js';
import { vilPanel, vilWorkPanel, vilEndPanel } from './p_vil.js';
import { tracePanel } from './p_trace.js';
import { guidePanel } from './p_guide.js';
import { huntQuitPanel, huntEndPanel, huntMsg } from './p_hunt.js';
import { relicPanel, relicNewPanel } from './p_relic.js';
import { tallyPanel, tidyPanel } from './p_thrift.js';
import { gogaePanel, gogaeQuitPanel, gogaeEndPanel, gogaeMsg } from './p_gogae.js';
import { gwiPanel, gwiQuitPanel, gwiEndPanel, gwiMsg } from './p_gwimun.js';
import { eosaPanel } from './p_eosa.js';
import { bimuPanel, bimuQuitPanel, bimuEndPanel, bimuMsg } from './p_bimu.js';

const REGISTRY = {
  inventory: inventoryPanel, character: characterPanel, skills: skillsPanel, quests: questsPanel,
  life: lifePanel, map: mapPanel, settings: settingsPanel, npc: npcPanel, talk: talkPanel, player: playerPanel, people: peoplePanel,
  bazaar: marketPanel, deeds: deedsPanel, trialQuit: trialQuitPanel, trialEnd: trialEndPanel, dungeon: dungeonPanel, dungeonEnd: dungeonEndPanel, riddle: riddlePanel, letter: letterPanel,
  gogae: gogaePanel, gogaeQuit: gogaeQuitPanel, gogaeEnd: gogaeEndPanel, gwimun: gwiPanel, gwimunQuit: gwiQuitPanel, gwimunEnd: gwiEndPanel,
  horse: horsePanel, horseNew: horseNewPanel, mates: matesPanel, mateNew: mateNewPanel, pets: petsPanel, petNew: petNewPanel, eosa: eosaPanel, home: homePanel, homeNote: homeNotePanel, dosul: dosulPanel, fold: foldPanel, sangun: sangunPanel, night: nightPanel, fest: festPanel, van: vanPanel, vanEnd: vanEndPanel, vil: vilPanel, vilWork: vilWorkPanel, vilEnd: vilEndPanel, guide: guidePanel, tales: tracePanel, relic: relicPanel, tally: tallyPanel, tidy: tidyPanel, relicNew: relicNewPanel, bimu: bimuPanel, bimuQuit: bimuQuitPanel, bimuEnd: bimuEndPanel, huntQuit: huntQuitPanel, huntEnd: huntEndPanel,
};
// 왼쪽 메뉴 레일: [패널, 그림, 이름]
const RAIL = [
  ['inventory', 'bag', '가방'], ['character', 'person', '캐릭터'], ['skills', 'swords', '무공'], ['quests', 'scroll', '임무'],
  ['guide', 'compass', '할 거리'], ['dungeon', 'hongsal', '던전'], ['gwimun', 'g_gwimun', '귀문'], ['relic', 'g_relic', '보물'], ['bimu', 'g_bimu', '비무'], ['eosa', 'g_eosa', '암행어사'], ['home', 'home', '우리 집'], ['mates', 'mate', '동료'], ['pets', 'g_pet', '요괴첩'], ['horse', 'horse', '말'], ['deeds', 'medal', '업적'], ['life', 'sprout', '생활'], ['dosul', 'brush', '도술'], ['map', 'map', '지도'], ['people', 'party', '사람들'], ['bazaar', 'shop', '장터'], ['settings', 'gear', '설정'],
];
const REFRESH_EVENTS = ['tidy', 'rel', 'dos', 'fold', 'tg', 'me', 'inv', 'eq', 'q', 'life', 'buffs', 'cd', 'market', 'settings', 'daily', 'party', 'friends', 'guild', 'mail', 'blocks', 'boss', 'sk', 'deed', 'trial', 'dun', 'dress', 'horses', 'mates', 'pet', 'duo', 'eosa', 'home', 'awk', 'hunt', 'ins', 'fg'];
const PASS_EVENTS = ['nm', 'fest', 'van', 'gv', 'craftOk', 'passed', 'starWoke', 'market', 'reroll', 'mk', 'guild', 'mateGift', 'home'];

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
  for (const ev of REFRESH_EVENTS) events.on(ev, (msg) => { if (ev !== 'me' || cur?.name === 'character' || beyondVitals(msg)) softRefresh(); });
  trackTouch();
  for (const ev of PASS_EVENTS) events.on(ev, (msg) => { if (cur?.panel.onEvent) { cur.panel.onEvent(ev, msg); if (ev === 'mk' || ev === 'guild') softRefresh(); else scheduleRefresh(); } });
  events.on('sys', (msg) => { if (cur && msg?.text) notice(msg.text, msg.kind); });
  events.on('cnt', () => { if (cur?.name === 'deeds') softRefresh(); });
  events.on('event', (msg) => { if ((cur?.name === 'map' || cur?.name === 'guide') && msg.s !== 'prog') softRefresh(); });
  events.on('tr', () => { if (cur?.name === 'guide' || cur?.name === 'tales') softRefresh(); });
  for (const ev of ['nm', 'fest', 'van']) events.on(ev, () => { if (cur?.name === 'guide') softRefresh(); });
  events.on('duel', onDuel);
  events.on('trial', onTrial);
  events.on('hunt', onHunt);
  events.on('bimu', (m) => { bimuMsg(m); if (['info', 'rec', 'q', 'qx'].includes(m.s) && (cur?.name === 'bimu' || cur?.name === 'npc')) softRefresh(); });
  events.on('gg', onGogae);
  events.on('gwi', onGwi);
  events.on('gv', onVil);
  events.on('dun', onDun);
  events.on('party', onParty);
  events.on('friends', onFriends);
  events.on('guild', onGuild);
  events.on('disconnect', resetPanels);
}

// 체력·내공·기력·기세만 바뀐 알림인가. 초당 두 번씩 오므로 이것 때문에 창을 다시 그리지 않는다
const VITALS = new Set(['t', 'hp', 'mp', 'sta', 'rage', 'br']);
const beyondVitals = (msg) => Object.keys(msg || {}).some((k) => !VITALS.has(k));

// 창을 여는 것은 '누를 때'이고 브라우저의 클릭은 '뗄 때' 온다. 창이 열린 뒤 온 그 클릭이 손가락 밑의 단추를 누르지 않게,
// 창 안에서 누르기 시작한 클릭만 받는다. 손이 닿아 있거나 목록이 미끄러지는 동안에는 다시 그리지 않는다(밀던 목록이 멈춘다)
let downIn = false, heldAt = 0, scrolledAt = 0;
function trackTouch() {
  document.addEventListener('pointerdown', (e) => { downIn = root.contains(e.target); if (downIn && e.pointerType !== 'touch') heldAt = performance.now(); }, true);
  root.addEventListener('click', (e) => { if (e.detail && !downIn) { e.stopPropagation(); e.preventDefault(); } }, true);
  root.addEventListener('touchstart', () => { heldAt = performance.now(); }, { capture: true, passive: true });
  root.addEventListener('scroll', () => { scrolledAt = performance.now(); }, { capture: true, passive: true });
  const release = (e) => { if (e.touches?.length) return; setTimeout(() => { heldAt = 0; }, 60); };   // 클릭까지 끝난 뒤에
  for (const ev of ['touchend', 'touchcancel']) document.addEventListener(ev, release, { capture: true, passive: true });
  for (const ev of ['pointerup', 'pointercancel']) document.addEventListener(ev, (e) => { if (e.pointerType !== 'touch') release(e); }, true);
}
function touching() {
  const now = performance.now(), el = document.activeElement;
  return (heldAt && now - heldAt < 15000) || now - scrolledAt < 180 || (el?.matches('input, textarea') && cur?.bodyEl.contains(el));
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

// 게임에서 나가거나 연결이 끊겼을 때: 창, 신청 알림, 입력 창을 모두 치운다(한 번만 보여 주는 복구 코드는 남긴다)
export function resetPanels() {
  closePanels();
  events.emit('close');      // 창 밖에서 화면을 통째로 쓰는 것(모루·물레)도 함께 걷는다
  hideAsk();
  for (const el of document.querySelectorAll('body > .dlg-wrap:not(.top)')) el.remove();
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
  // 틀 없이 화면 위에 바로 얹는 창(대화 장면)
  const sheet = panel.bare ? h('div', { class: 'pn-bare pn-' + name }, bodyEl, noticeEl) : h('div', { class: 'pn-sheet' + (panel.small ? ' small' : '') + (onRail ? ' with-rail' : '') + (panel.face ? ' with-face' : '') + ` pn-${name}` },
    onRail ? h('nav', { class: 'pn-rail' }, RAIL.map(([key, seal, label]) =>
      h('button', { class: key === name ? 'on' : '', onclick: () => { if (key !== cur?.name) openPanel(key); } }, h('b', { html: mark(seal) }), h('span', null, label)))) : null,
    h('div', { class: 'pn-main' },
      panel.face ? h('div', { class: 'pn-face' }, panel.face) : null,
      h('header', { class: 'pn-head' },
        h('h2', null, panel.title || ''),
        headEl,
        h('button', { class: 'pn-close', 'aria-label': '닫기', html: uiIcon('close'), onclick: closePanels })),
      bodyEl, noticeEl));
  const backdrop = h('div', { class: 'pn-backdrop', onclick: closePanels });
  root.prepend(...(panel.bare ? [sheet] : [backdrop, sheet]));
  root.classList.remove('hidden');
  root.classList.add('open');
  sheet.querySelector('.pn-rail .on')?.scrollIntoView({ block: 'nearest' });
  cur = { name, arg, panel, bodyEl, headEl, noticeEl };
  draw();
  if (panel.tick) tickTimer = setInterval(() => { if (cur?.panel === panel) panel.tick(); }, panel.tickMs || 500);
  events.emit('panel', { open: true, name, arg });
}

function scheduleRefresh() {
  if (!cur || queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; draw(); });
}
// 서버 소식 때문에 다시 그리기. 만지거나 글을 쓰는 중이면 끝날 때까지 미룬다
let softTimer = null;
function softRefresh() {
  if (!cur || softTimer) return;
  if (!touching()) return scheduleRefresh();
  softTimer = setInterval(() => {
    if (cur && touching()) return;
    clearInterval(softTimer); softTimer = null;
    scheduleRefresh();
  }, 120);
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
  headEl.replaceChildren(...(head ? [].concat(head).filter(Boolean) : []));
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

// ------------------------------------------------------------ 결투 신청·파티 초대 알림
let ask = null;          // { el, timer, kind, from }

function hideAsk() {
  if (!ask) return;
  clearTimeout(ask.timer);
  ask.el.remove(); ask = null;
  if (root && !root.children.length) root.classList.add('hidden');
}
// answer(받았나, 저절로 지나갔나). 나중에 답해도 되는 신청(친구, 문파)은 저절로 지나갔을 때 거절하지 않는다
function showAsk({ kind, seal, name, text, hint, sec, answer }) {
  if (ask) { answer(false, true); return; }     // 이미 다른 신청을 보고 있음
  const reply = (ok, late) => { hideAsk(); answer(ok, late); if (ok) closePanels(); };
  const el = h('div', { class: 'duel-pop ' + kind },
    h('div', { class: 'duel-seal', html: mark(seal) }),
    h('div', { class: 'duel-text' }, h('b', null, name || '누군가'), text, h('small', null, hint)),
    h('div', { class: 'duel-btns' },
      h('button', { class: 'btn small', onclick: () => reply(false) }, '거절'),
      h('button', { class: 'btn small primary', onclick: () => reply(true) }, '수락')),
    h('i', { class: 'duel-timer', style: { 'animation-duration': sec + 's' } }));
  root.appendChild(el);
  root.classList.remove('hidden');
  ask = { el, kind, timer: setTimeout(() => reply(false, true), sec * 1000) };
}

function onDuel(msg) {
  if (!msg || !root) return;
  if (msg.s !== 'req') { if ((msg.s === 'start' || msg.s === 'end') && ask?.kind === 'duel') hideAsk(); return; }
  showAsk({
    kind: 'duel', seal: 'swords', name: msg.n, text: ' 님이 결투를 신청했습니다.', hint: '결투에서는 죽지 않으며, 결투로 잃은 체력은 끝나면 돌아옵니다.', sec: 15,
    answer: (ok) => net.send({ t: 'duelAns', id: msg.id, ok }),
  });
}
// 우리 마을에서 북이 울렸다
function onVil(msg) {
  if (!root) return;
  if (msg.s === 'in' || msg.s === 'out') { if (ask?.kind === 'gv') hideAsk(); return; }
  if (msg.s !== 'call' || state.run || state.duel || state.room) return;
  showAsk({ kind: 'gv', seal: 'janggu', name: msg.n, text: ` 님이 마을의 북을 울렸습니다.`, hint: `${msg.st}째 밤의 야습을 함께 막으러 갑니다.${msg.hot ? ' 지금은 공로가 두 배입니다.' : ''}`, sec: Math.max(5, msg.sec || 20), answer: (ok) => { if (ok) net.send({ t: 'gv', a: 'go' }); } });
}
function onTrial(msg) {
  if (!root) return;
  if (msg.s === 'in' && ask?.kind === 'trial') hideAsk();
  if (msg.s === 'in' && cur) closePanels();
  if (msg.s !== 'req') return;
  showAsk({
    kind: 'trial', seal: 'tiger', name: msg.n, text: ` 님이 산군의 시련 ${msg.f}층에 함께 오르자고 합니다.`, hint: '어디에 있든 바로 제단으로 갑니다. 시련이 끝나면 있던 자리로 돌아옵니다.', sec: msg.sec - 1,
    answer: (ok) => net.send({ t: 'trialAns', ok }),
  });
}
function onHunt(msg) {
  huntMsg(msg); if (!root) return;
  if (msg.s === 'lead') { if (state.run) state.run.lead = 1; if (cur?.name === 'huntEnd') softRefresh(); }
  if (msg.s === 'in' && ask?.kind === 'trial') hideAsk();
  if (msg.s === 'made' || msg.s === 'woke') notice(msg.s === 'made' ? `${itemLabel(msg.it)}! 쇠동이가 따끈한 것을 뱉어 냈습니다.` : `전설로 깨어났습니다: ${itemLabel(msg.it)}`, 'good');
  if (msg.s !== 'req') return;
  showAsk({
    kind: 'trial', seal: 'dream', name: msg.n, text: ` 님이 쇠동이의 꿈속 ${depthName(msg.d)} 깊이로 함께 내려가자고 합니다.`, hint: '어디에 있든 바로 잠이 듭니다. 깨면 있던 자리로 돌아옵니다.', sec: msg.sec - 1,
    answer: (ok) => net.send({ t: 'trialAns', ok }),
  });
}
function onGogae(msg) {
  gogaeMsg(msg); if (!root) return;
  if (msg.s === 'in' && ask?.kind === 'trial') hideAsk();
  if ((msg.s === 'rec' || msg.s === 'board') && (cur?.name === 'gogae' || cur?.name === 'npc')) softRefresh();
  if (msg.s !== 'req') return;
  showAsk({ kind: 'trial', seal: 'g_gogae', name: msg.n, text: ' 님이 끝없는 고개를 함께 넘자고 합니다.', hint: '어디에 있든 바로 첫 고개로 갑니다. 끝나면 있던 자리로 돌아옵니다.', sec: msg.sec - 1, answer: (ok) => net.send({ t: 'trialAns', ok }) });
}
function onGwi(msg) {
  gwiMsg(msg); if (!root) return;
  if (msg.s === 'in') { if (ask?.kind === 'trial') hideAsk(); if (cur) closePanels(); }
  if (msg.s === 'end' && cur?.name === 'gwimunEnd') closePanels();
  if (['rec', 'board', 'lead', 'carved'].includes(msg.s) && ['gwimun', 'gwimunEnd', 'npc'].includes(cur?.name)) softRefresh();
  if (msg.s === 'carved') notice(`새 능력을 새겼습니다: ${itemLabel(state.eq[msg.k])}`, 'good');
  if (msg.s !== 'req') return;
  showAsk({ kind: 'trial', seal: 'g_gwimun', name: msg.n, text: ` 님이 귀문 ${msg.k}단을 함께 닫자고 합니다.`, hint: '어디에 있든 바로 귀문 앞으로 갑니다. 끝나면 있던 자리로 돌아옵니다.', sec: msg.sec - 1, answer: (ok) => net.send({ t: 'trialAns', ok }) });
}
function onDun(msg) {
  if (!root) return;
  if (msg.s === 'in') { if (ask?.kind === 'trial') hideAsk(); if (cur) closePanels(); }
  if (msg.s !== 'req') return;
  const d = DUNGEONS[msg.d];
  showAsk({
    kind: 'trial', seal: 'd_' + msg.d, name: msg.n, text: ` 님이 ‘${d.name}’${msg.hard ? `(${MODES[msg.hard]})` : ''}에 함께 들어가자고 합니다.`, hint: '어디에 있든 바로 들어갑니다. 끝나면 있던 자리로 돌아옵니다.', sec: msg.sec - 1,
    answer: (ok) => net.send({ t: 'trialAns', ok }),
  });
}
function onParty(msg) {
  if (!root) return;
  if (msg.s === 'set' && ask?.kind === 'party') hideAsk();
  if (msg.s !== 'req') return;
  showAsk({
    kind: 'party', seal: 'party', name: `${msg.n} (Lv.${msg.lv} ${CLASSES[msg.c]?.name || ''})`, text: ' 님이 파티에 초대했습니다.', hint: '가까이에서 함께 사냥하면 경험치와 임무 진행을 나눕니다.', sec: PARTY.inviteSec - 1,
    answer: (ok) => net.send({ t: 'partyAns', id: msg.id, ok }),
  });
}

function onFriends(msg) {
  if (!root || msg.s !== 'req') return;
  showAsk({
    kind: 'friend', seal: 'friend', name: `${msg.n} (Lv.${msg.lv} ${CLASSES[msg.c]?.name || ''})`, text: ' 님이 친구가 되고 싶어 합니다.', hint: '나중에 메뉴의 사람들 → 친구에서 답할 수도 있습니다.', sec: 15,
    answer: (ok, late) => { if (!late) net.send({ t: 'friendAns', cid: msg.cid, ok }); },
  });
}
function onGuild(msg) {
  if (!root || msg.s !== 'inv') return;
  showAsk({
    kind: 'guild', seal: 'gate', name: msg.n, text: ` 님이 문파 「${msg.gn}」(Lv.${msg.lv})에 초대했습니다.`, hint: '나중에 메뉴의 사람들 → 문파에서 답할 수도 있습니다.', sec: 15,
    answer: (ok, late) => { if (!late) net.send({ t: 'guildAns', id: msg.id, ok }); },
  });
}

// 개발용: 현재 상태 확인
export function _debugState() { return { open: cur?.name || null, me: state.me }; }

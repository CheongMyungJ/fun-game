// 전투 HUD: 상태 바, 스킬 버튼, 미니맵, 임무 추적, 알림, 채팅, 피해 숫자.
import { FEST, FT, FESTS, leftToday } from '@shared/festival.js';
import { wakeOf } from '@shared/forging.js';
import { h, fmt, fmtBig } from './dom.js';
import { fitOf, watchPower } from '../power.js';
import { WORDS } from '@shared/trace.js';
import { josa } from '@shared/josa.js';
import * as THREE from 'three';
import { CLASSES, SKILLS, skillDef, kitOf } from '@shared/classes.js';
import { AWAKEN, AWAKEN_LV, SWAP } from '@shared/awaken.js';
import { GODS, LIGHT } from '@shared/mudang.js';
import { ITEMS, RARITY } from '@shared/items.js';
import { QUESTS, QUEST_BY_ID, objectiveLabel, questOpen, currentObj } from '@shared/quests.js';
import { NPC_BY_ID, npcPlace, landAt, landNo, ferryman } from '@shared/world.js';
import { xpToNext, GAP } from '@shared/formulas.js';
import { vigorState } from '@shared/pace.js';
import { STAMINA_MAX, DEATH, DUEL, POTION_CD, COMBAT, SPIRIT, BAG, MAX_LEVEL, LIFE_NAMES } from '@shared/constants.js';
import { MONSTERS } from '@shared/monsters.js';
import { FIELD_EVENTS } from '@shared/fieldevents.js';
import { BOONS } from '@shared/boons.js';
import { DEEDS, DEED_BY_ID } from '@shared/deeds.js';
import { HORSE } from '@shared/horses.js';
import { MATES, MATE, BOND_NAMES, BOND_GIVES } from '@shared/mates.js';
import { pointsLeft } from '@shared/growth.js';
import { lookString } from '@shared/looks.js';
import { gearName } from '@shared/gear.js';
import { dailyOf } from '@shared/daily.js';
import { RELICS, relicId, relicName } from '@shared/relics.js';
import { relicReady } from './p_relic.js';
import { tallyCard } from './p_thrift.js';
import { guideOf, openedBy } from '@shared/guide.js';
import { DREAMS, RULES, depthName } from '@shared/dreamhunt.js';
import { INSIGHT, insightCost, insightLeft } from '@shared/insight.js';
import { PERKS, rankName } from '@shared/lifeskill.js';
import { BREWS, BREW_Q } from '@shared/brew.js';
import { state, events, saveSettings, serverNow, countItem, load, loadMap, store, storeMap } from '../state.js';
import { net } from '../net.js';
import { dungeonReady } from './p_dungeon.js';
import { ST_STEALTH, ST_SHAM } from '@shared/protocol.js';
import { DUNGEON, DUNGEONS, MODES, roomPos } from '@shared/dungeons.js';
import { GWI } from '@shared/gwimun.js';
import { CURSES } from '@shared/curses.js';
import { EmoteHud } from './emotehud.js';
import { openPanel, isPanelOpen, closePanels } from './panels.js';
import { getMapCanvas, worldToMap } from './mapimage.js';
import { esc } from '../entities.js';
import { uiIcon, hasUiIcon, itemIcon } from './icons.js';
import { mark } from './marks.js';
import { skillArt } from './skillart.js';
import { playerPic } from './portrait.js';
import { matePic } from './p_mates.js';
import { petPic } from './portrait.js';
import { petLv, HUES } from '@shared/pets.js';
import { questGoal } from '../nav.js';
import { guildWaiting } from './p_guild.js';
import { homeNews, mineRoom } from '../homeinfo.js';
import { cozyOf } from '@shared/home.js';
import { DosulHud } from './dosulhud.js';
import { Todo } from './todo.js';
import { watchNewFace } from './newface.js';

const _v = new THREE.Vector3();
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

const HTML = `
<div class="hud-status">
  <button class="st-badge" data-panel="character"><span class="st-glyph"></span><b class="st-lv"></b></button>
  <div class="st-bars">
    <div class="st-name"></div>
    <div class="bar hp"><i></i><span></span></div>
    <div class="bar mp"><i></i><span></span></div>
    <div class="bar sta"><i></i></div>
    <div class="st-buffs"></div>
  </div>
</div>
<div class="hud-mates"></div>
<div class="hud-left">
  <div class="hl-tabs hidden"><button data-tab="quest">임무</button><button data-tab="party">파티</button></div>
  <div class="hud-run hidden"></div>
  <div class="hud-events"></div>
  <div class="hud-quests"></div>
  <div class="hud-party hidden"></div>
</div>
<div class="hud-home hud-inn hidden"><b></b><span></span><p class="in-say"></p><div><button class="btn small primary in-dish"></button><button class="btn small in-talk">소문 듣기</button><button class="btn small in-go hidden">그곳으로 가기</button></div></div>
<div class="hud-home hidden"><b></b><span></span><div><button class="btn small primary hm-dec">꾸미기</button><button class="btn small hm-note">방명록</button><button class="btn small hm-help">텃밭 돌봐 주기</button><button class="btn small hm-out">나가기</button></div></div>
<div class="hud-zone"></div>
<div class="hud-boss hidden"><div class="boss-name"></div><div class="bar boss"><b></b><i></i><span class="ph-marks"></span></div><div class="bar poise"><i></i></div></div>
<div class="hud-scene hidden"><i class="sc-eye"></i><div class="sc-top"><b></b><span></span></div><p class="sc-v"><i></i></p><p class="sc-hp"><i></i></p></div>
<div class="hud-line hidden"></div>
<div class="hud-cut"></div>
<div class="hud-combo hidden"><b></b><span>연타</span></div>
<div class="hud-map">
  <canvas width="132" height="132"></canvas>
  <div class="map-zone"></div>
  <div class="map-time"></div>
</div>
<button class="cam-follow" aria-label="화면 따라 돌기">${uiIcon('follow')}</button>
<div class="hud-menu">
  <button data-panel="inventory">${uiIcon('bag')}가방<i class="dot d-bag hidden"></i></button>
  <button data-panel="quests">${uiIcon('scroll')}임무<i class="dot d-quest hidden"></i></button>
  <button class="menu-more">${uiIcon('menu')}메뉴<i class="dot d-more hidden"></i></button>
</div>
<div class="hud-more hidden">
  <button data-panel="guide">${uiIcon('compass')}할 거리<i class="dot d-guide hidden"></i></button>
  <button data-panel="character">${uiIcon('person')}캐릭터</button>
  <button data-panel="skills">${uiIcon('swords')}무공<i class="dot d-sk hidden"></i></button>
  <button data-panel="dungeon">${uiIcon('hongsal')}던전<i class="dot d-dun hidden"></i></button>
  <button data-panel="relic">${mark('g_relic')}보물<i class="dot d-relic hidden"></i></button>
  <button data-panel="bimu">${mark('g_bimu')}비무<i class="dot d-bimu hidden"></i></button>
  <button data-panel="deeds">${uiIcon('medal')}업적<i class="dot d-deed hidden"></i></button>
  <button data-panel="home">${uiIcon('home')}우리 집<i class="dot d-home hidden"></i></button>
  <button data-panel="mates">${uiIcon('mate')}동료</button>
  <button data-panel="horse">${uiIcon('horse')}말<i class="dot d-horse hidden"></i></button>
  <button data-panel="life">${uiIcon('sprout')}생활</button>
  <button data-panel="dosul">${uiIcon('brush')}도술</button>
  <button data-panel="map">${uiIcon('map')}지도</button>
  <button data-panel="people">${uiIcon('party')}사람들<i class="dot d-people hidden"></i></button>
  <button data-panel="bazaar">${uiIcon('shop')}장터<i class="dot d-mail hidden"></i></button>
  <button class="menu-save">${uiIcon('moon')}절전</button>
  <button data-panel="settings">${uiIcon('gear')}설정</button>
</div>
<div class="hud-toasts"></div>
<div class="hud-feed"></div>
<div class="hud-center"></div>
<div class="hud-channel hidden"><span></span><div class="bar"><i></i></div></div>
<div class="hud-carry hidden"><i></i><b></b><span></span></div>
<div class="hud-nav hidden"><span class="nav-ic">${uiIcon('walk')}</span><b></b><em></em><button class="nav-chuk hidden">${itemIcon('chuk_sin')}<span></span></button><button class="nav-stop" aria-label="멈춤">${uiIcon('close')}</button></div>
<div class="hud-notice hidden"></div>
<div class="hud-fish hidden"><div class="fish-icon">${uiIcon('hook')}</div><div class="fish-text"></div></div>
<div class="hud-focus"></div>
<div id="dmg"></div>
<div class="hud-chat"><div class="chat-log"></div></div>
<button class="chat-btn">${uiIcon('chat')}<i class="dot hidden"></i></button>
<button class="emo-btn" aria-label="감정 표현">${uiIcon('emote')}</button>
<form class="chat-box hidden">
  <div class="cb-tabs"><button type="button" data-ch="all">전체</button><button type="button" data-ch="near">주변</button><button type="button" data-ch="party">파티</button><button type="button" data-ch="guild">문파</button><button type="button" data-ch="w">귓속말</button><span class="cb-gap"></span><button type="button" class="chat-close" aria-label="닫기">${uiIcon('close')}</button></div>
  <div class="cb-log scroll"></div>
  <div class="cb-line"><button type="button" class="cb-to hidden"></button><input type="text" maxlength="80" enterkeyhint="send" autocomplete="off"><button type="submit" class="btn small primary">보내기</button></div>
</form>
<div class="hud-actions">
  <button class="act attack" aria-label="공격"><span></span></button>
  <button class="act skill s0" data-i="0"><span></span><i class="cd"></i><b class="cdt"></b></button>
  <button class="act skill s1" data-i="1"><span></span><i class="cd"></i><b class="cdt"></b></button>
  <button class="act skill s2" data-i="2"><span></span><i class="cd"></i><b class="cdt"></b></button>
  <button class="act skill s3" data-i="3"><span></span><i class="cd"></i><b class="cdt"></b></button>
  <button class="act skill s4" data-i="4"><span></span><i class="cd"></i><b class="cdt"></b></button>
  <button class="act skill s5" data-i="5"><span></span><i class="cd"></i><b class="cdt"></b></button>
  <button class="act ult"><span></span><i class="rg"></i><b class="cdt"></b></button>
  <button class="act swap hidden" aria-label="무기 바꾸기"><span></span><i class="cd"></i><b class="cdt"></b></button>
  <button class="act dodge" aria-label="회피"><span>${mark('dodge')}</span><i class="cd"></i><b class="cdt"></b></button>
  <button class="act pot pot-hp"><span>${itemIcon('pot_hp1')}</span><b></b><i class="cd"></i></button>
  <button class="act pot pot-mp"><span>${itemIcon('pot_mp1')}</span><b></b><i class="cd"></i></button>
  <button class="act interact hidden"><span class="itc"></span><em></em></button>
  <button class="act auto"><span>자동</span></button>
  <button class="act ride hidden"><span>${uiIcon('horse')}</span><em>말 타기</em></button>
</div>
<div class="hud-rx"></div>
<button class="hud-tally hidden"></button>
<div class="hud-spirit hidden"><b>신명</b>${'<i></i>'.repeat(SPIRIT.max)}<span></span></div>
<div class="hud-habit hidden"></div>
<div class="hud-xp"><i></i><u></u><u></u><u></u><span></span></div>
<div class="hud-death hidden"><div class="death-title">쓰러졌습니다</div><div class="death-sub"></div><div class="death-soul hidden"></div><button class="btn primary death-btn">부활</button></div>
<div class="hud-duel hidden"><span></span><button class="btn small duel-quit">포기</button></div>
<div class="hud-pick hidden"></div>
<div class="hud-net hidden">서버와 연결이 불안정합니다…</div>
<div class="hud-save hidden"><div class="sv-time"></div><div class="sv-name"></div><div class="bar hp"><i></i></div><div class="sv-info"></div><p>화면을 두 번 누르면 돌아갑니다</p></div>
`;

const DN_WORD = { miss: '회피', evade: '간파!', broke: '무너짐!', parry: '되받아치기!', cut: '맥 끊기!', caught: '허를 찔렀다!', soak: '스며듦', ttuk: '뚝딱!', eodup: '올려다봐라!', pohyo: '첫 포효!' };
// 결투가 끝난 까닭: [이겼을 때, 졌을 때, 비겼을 때]
const DUEL_WHY = {
  ko: ['상대를 쓰러뜨렸습니다', '상대에게 쓰러졌습니다'], quit: ['상대가 물러났습니다', '결투에서 물러났습니다'], leave: ['상대가 떠났습니다', ''],
  death: ['상대가 쓰러졌습니다', '쓰러졌습니다'], timeout: ['시간이 다 되어 남은 체력으로 이겼습니다', '시간이 다 되어 남은 체력으로 졌습니다', '시간이 다 되었습니다'], far: ['', '', '서로 너무 멀어졌습니다'],
};

const PIP = '<svg viewBox="0 0 24 26"><path class="a" d="M13 1c1 5 8 8 8 15.500 0 5-4 8.500-9 8.500s-9-3.500-9-8.500c0-3.500 2-5.200 3-8 1.500 1 2.200 2.400 2.200 4C11 10 13.500 6.500 13 1z"/><path class="b" d="M12.300 11.500c.7 2.700 4 4 4 7.500 0 2.700-1.900 4.400-4.300 4.400s-4.300-1.700-4.300-4.200c0-1.700 1-2.600 1.600-4 .8.6 1.200 1.300 1.200 2.200 1-1.700 2-3.300 1.800-5.900z"/></svg>';
export class Hud {
  constructor(game) {
    this.game = game;
    const el = document.createElement('div');
    el.id = 'hud';
    el.innerHTML = HTML;
    game.uiRoot.appendChild(el);
    this.emo = new EmoteHud(this, game);
    this.el = el;
    // HUD 뼈대는 처음 한 번만 만들어지므로 찾은 요소를 기억해 둔다
    const found = new Map();
    this.q = (s) => { let e = found.get(s); if (!e) { e = el.querySelector(s); if (e) found.set(s, e); } return e; };
    this.chat = { ch: 'all', to: '', log: [], unread: 0 };
    this.leftTab = 'quest'; this.todo = new Todo(this); this.lean = false;
    this.mapAcc = 0; this.slowAcc = 0;
    this.dmgPool = [];
    this.bossEnt = null;
    this.channel = null;
    this.deathAt = 0;
    this.mapCanvas = this.q('.hud-map canvas');
    this.mapCtx = this.mapCanvas.getContext('2d');
    this.skillBtns = [...el.querySelectorAll('.act.skill')];
    this.potBtns = [this.q('.pot-hp'), this.q('.pot-mp')];
    for (const b of [...this.skillBtns, ...this.potBtns]) { b._cdEl = b.querySelector('.cd'); b._cdt = b.querySelector('.cdt'); }
    for (const b of this.skillBtns) { b._pip = document.createElement('em'); b._pip.className = 'gp'; b.appendChild(b._pip); }
    this._bindButtons();
    this._bindEvents();
  }

  show(on) { this.el.classList.toggle('hidden', !on); }

  // ---------------------------------------------------------- 버튼
  _bindButtons() {
    const g = this.game, el = this.el;
    const press = (btn, down, up) => {
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation();
        try { btn.setPointerCapture(e.pointerId); } catch { /* 무시 */ }
        btn.classList.add('down');
        down(e);
      });
      const end = (e) => { btn.classList.remove('down'); if (up) up(e); };
      btn.addEventListener('pointerup', end);
      btn.addEventListener('pointercancel', end);
      btn.addEventListener('lostpointercapture', end);
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
    };
    press(this.q('.act.attack'), () => { if (g.forms.press('attack', true)) return; g.player.attackHeld = true; g.player.tryBasic(); }, () => { g.forms.press('attack', false); g.player.attackHeld = false; });
    for (const b of this.skillBtns) press(b, () => { if (!g.forms.press('s' + b.dataset.i, true)) g.player.trySkillIndex(+b.dataset.i); });
    press(this.q('.act.dodge'), () => { if (!g.forms.press('dodge', true)) g.player.tryDodge(); }, () => g.forms.press('dodge', false));
    this.dosul = new DosulHud(this, g, press); watchNewFace(g);
    press(this.q('.act.ult'), () => g.player.tryUlt());
    press(this.q('.act.swap'), () => g.player.trySwap());
    press(this.q('.act.interact'), () => g.player.interact());
    press(this.q('.hud-tally'), () => { g.sfx.play('ui'); this.hideTally(); openPanel('tally'); });
    press(this.q('.act.auto'), () => g.player.setAuto(!state.auto));
    press(this.q('.act.ride'), () => g.riding.toggle());
    press(this.q('.pot-hp'), () => g.player.usePotion('hp'));
    press(this.q('.pot-mp'), () => g.player.usePotion('mp'));

    for (const b of el.querySelectorAll('[data-panel]')) {
      press(b, () => {
        this.q('.hud-more').classList.add('hidden');
        g.input.reset(); g.player.attackHeld = false;
        g.sfx.play('ui');
        openPanel(b.dataset.panel);
      });
    }
    press(this.q('.hm-dec'), () => { g.sfx.play('ui'); g.home.decor.open(); });
    press(this.q('.hm-out'), () => { g.sfx.play('ui'); g.home.out(); });
    press(this.q('.in-dish'), () => { g.sfx.play('ui'); g.inn.order(); }); press(this.q('.in-talk'), () => { g.sfx.play('ui'); g.inn.ask(); });
    press(this.q('.in-go'), () => { g.sfx.play('ui'); g.inn.follow(); });
    events.on('inn', (m) => this.refreshInn(m));
    press(this.q('.hm-help'), () => net.send({ t: 'home', a: 'help' }));
    press(this.q('.hm-note'), () => { g.input.reset(); openPanel('homeNote'); });
    press(this.q('.menu-more'), () => { this.q('.hud-more').classList.toggle('hidden'); g.sfx.play('ui'); });
    // 펼친 메뉴는 다른 곳을 누르면 접힌다
    document.addEventListener('pointerdown', (e) => { if (!e.target.closest?.('.hud-more, .menu-more')) this.q('.hud-more').classList.add('hidden'); }, true);
    press(this.q('.hud-map'), () => { g.input.reset(); openPanel('map'); });
    press(this.q('.death-btn'), () => { if (state.run?.hunt || state.run?.gv || state.run?.gwi) return; if (state.run?.d) net.send({ t: 'respawn' }); else if (state.run) net.send({ t: 'trialLeave' }); else if (serverNow() >= this.deathAt) net.send({ t: 'respawn' }); });
    press(this.q('.duel-quit'), () => net.send({ t: 'duelQuit' }));

    press(this.q('.nav-stop'), () => g.nav.stop());
    press(this.q('.nav-chuk'), () => { g.chuk.go(); });
    press(this.q('.cam-follow'), () => { const on = state.settings.camFollow === false; saveSettings({ camFollow: on }); g.sfx.play('ui'); this.toast(on ? '화면이 바라보는 쪽으로 저절로 돕니다.' : '화면을 손으로만 돌립니다.'); });
    const follow = () => this.q('.cam-follow').classList.toggle('on', state.settings.camFollow !== false); events.on('settings', follow); follow();
    press(this.q('.menu-save'), () => { this.q('.hud-more').classList.add('hidden'); this.setSaving(true); });
    for (const b of this.q('.hl-tabs').children) press(b, () => this.setLeftTab(b.dataset.tab));
    // 임무를 누르면 그곳으로 간다
    this._tap(this.q('.hud-quests'), '.hq[data-guide]', () => { g.sfx.play('ui'); openPanel('guide'); });
    this._tap(this.q('.hud-quests'), '.hq[data-q]', (it) => { const id = it.dataset.q; g.sfx.play('ui'); this.todo.show(false); this.todo.follow(id); if (!g.nav.toQuest(id)) this.toast('지금은 갈 곳이 없습니다.'); });
    this._tap(this.q('.hud-events'), '.hq[data-e]', (it) => { g.sfx.play('ui'); this.todo.show(false); if (it.dataset.e === 'nm') g.nm.walk(); else if (it.dataset.e === 'ft') g.fest.walk(); else g.nav.toEvent(+it.dataset.e); });
    this._tap(this.q('.hud-run'), '.run-quit', () => { g.sfx.play('ui'); g.input.reset(); if (state.run?.gv) { g.vil.leave(); return; } openPanel(state.run?.hunt ? 'huntQuit' : state.run?.gg ? 'gogaeQuit' : state.run?.gwi ? 'gwimunQuit' : 'trialQuit'); });
    this._tap(this.q('.hud-run'), '.run-rules', () => { g.sfx.play('ui'); g.input.reset(); openPanel('huntQuit'); });
    this._tap(this.q('.hud-pick'), '.pk', (it) => { if (it.classList.contains('out')) return; for (const o of this.q('.hud-pick').querySelectorAll('.pk')) o.classList.add('out'); it.classList.add('chosen'); net.send({ t: 'trialPick', id: it.dataset.b }); });
    this.q('.hud-pick').addEventListener('pointerdown', (e) => e.stopPropagation());
    this._tap(this.q('.hud-mates'), '.mt-chip', (it) => { g.input.reset(); if (it.dataset.pet) openPanel('pets', it.dataset.pet); else openPanel('mates', it.dataset.m); });
    this._tap(this.q('.hud-party'), '.pf', (it) => { const m = state.party?.m.find((x) => x.cid === +it.dataset.cid); g.input.reset(); if (m) openPanel('player', { cid: m.cid, name: m.n, classId: m.c, lv: m.lv }); else openPanel('people', 'party'); });
    this._bindChat(press);
    this.saveTap = 0;
    this.q('.hud-save').addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      if (performance.now() - this.saveTap < 450) this.setSaving(false);
      this.saveTap = performance.now();
    });
  }

  // 누른 채 끌지 않고 뗐을 때만 눌린 것으로 본다
  _tap(box, sel, fn) {
    let el = null, x = 0, y = 0;
    box.addEventListener('pointerdown', (e) => { el = e.target.closest(sel); x = e.clientX; y = e.clientY; if (el) { e.stopPropagation(); el.classList.add('down'); } });
    const end = (e) => {
      if (!el) return;
      el.classList.remove('down');
      if (e.type === 'pointerup' && Math.hypot(e.clientX - x, e.clientY - y) < 14) fn(el);
      el = null;
    };
    box.addEventListener('pointerup', end);
    box.addEventListener('pointercancel', end);
    box.addEventListener('pointerleave', end);
  }

  // ---------------------------------------------------------- 채팅
  _bindChat(press) {
    const box = this.q('.chat-box'), input = box.querySelector('input'), log = this.q('.cb-log');
    this.closeChat = () => { box.classList.add('hidden'); input.blur(); };
    this.openChat = (ch, to) => {
      this.game.input.reset();
      if (ch) this.chat.ch = ch;
      if (to) { this.chat.ch = 'w'; this.chat.to = to; }
      this.chat.unread = 0;
      this.q('.chat-btn .dot').classList.add('hidden');
      box.classList.remove('hidden');
      this._drawChat();
      // 자판이 바로 올라오면 지난 말을 못 읽으므로, 손으로 열 때는 글칸을 누른 뒤에 올린다
      if (to || !matchMedia('(pointer: coarse)').matches) setTimeout(() => input.focus(), 30);
    };
    press(this.q('.chat-btn'), () => { this.emo.close(); this.openChat(); });
    press(this.q('.emo-btn'), () => { this.game.sfx.play('ui'); this.game.input.reset(); this.closeChat(); this.emo.toggle(); });
    box.addEventListener('pointerdown', (e) => e.stopPropagation());
    box.querySelector('.chat-close').addEventListener('click', this.closeChat);
    for (const b of box.querySelectorAll('[data-ch]')) b.addEventListener('click', () => { this.chat.ch = b.dataset.ch; this._drawChat(true); });
    this.q('.cb-to').addEventListener('click', () => { this.chat.to = ''; this._drawChat(); });
    log.addEventListener('click', (e) => {
      const n = e.target.closest('[data-n]')?.dataset.n;
      if (!n || n === state.me?.name) return;
      if (this.chat.ch === 'w') { this.chat.to = n; this._drawChat(); return; }
      this.closeChat(); this.emo.close();
      openPanel('player', { name: n });
    });
    box.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = input.value.trim();
      if (!text) { this.closeChat(); return; }
      const { ch, to } = this.chat;
      if (ch === 'w' && !to) { this.toast('누구에게 보낼지 이름을 눌러 고르세요.', 'warn'); return; }
      net.send(ch === 'w' ? { t: 'chat', text, ch, to } : { t: 'chat', text, ch });
      input.value = '';
    });
    input.addEventListener('keydown', (e) => { if (e.key === 'Escape') this.closeChat(); e.stopPropagation(); });
  }

  _chatRow(m, small) {
    const mine = m.n === state.me?.name;
    if (m.sys) return `<div class="ct sys">${esc(m.text)}</div>`;
    const who = m.ch === 'w' ? (mine ? `<b data-n="${esc(m.to || '')}">${esc(m.to || '')}</b>에게` : `<b data-n="${esc(m.n)}">${esc(m.n)}</b>`) : `<b data-n="${esc(m.n)}">${esc(m.n)}</b>`;
    const tag = m.ch === 'near' ? '<i>주변</i>' : m.ch === 'party' ? '<i>파티</i>' : m.ch === 'guild' ? '<i>문파</i>' : m.ch === 'w' ? '<i>귓속말</i>' : '';
    return `<div class="ct ch-${m.ch || 'all'}${m.gm ? ' gm' : ''}${small ? ' small' : ''}">${tag}${m.gm ? '<i class="g">운영자</i>' : ''}${who} <span>${esc(m.text)}</span></div>`;
  }

  // toEnd: 맨 아래로. 아니면 위쪽을 읽고 있을 때는 그 자리를 지킨다
  _drawChat(toEnd = false) {
    const { ch, to, log } = this.chat, box = this.q('.chat-box');
    if (box.classList.contains('hidden')) return;
    for (const b of box.querySelectorAll('[data-ch]')) b.classList.toggle('on', b.dataset.ch === ch);
    const rows = ch === 'all' ? log : log.filter((m) => m.ch === ch);
    const el = this.q('.cb-log'), at = el.scrollTop, stick = toEnd || at + el.clientHeight > el.scrollHeight - 24;
    el.innerHTML = rows.map((m) => this._chatRow(m)).join('') || `<div class="ct sys">${ch === 'w' ? '귓속말을 보내려면 전체 창에서 이름을 누르세요.' : ch === 'party' ? '파티원끼리 나누는 말이 여기에 보입니다.' : ch === 'guild' ? (state.guild ? '문파 사람들끼리 나누는 말이 여기에 보입니다.' : '문파에 들면 문파 사람들끼리 이야기할 수 있습니다.') : '아직 나눈 말이 없습니다.'}</div>`;
    el.scrollTop = stick ? el.scrollHeight : at;
    const t = this.q('.cb-to');
    t.classList.toggle('hidden', ch !== 'w' || !to);
    t.textContent = to ? `${to} ✕` : '';
    box.querySelector('input').placeholder = ch === 'w' ? (to ? '귓속말을 적으세요' : '받는 사람을 먼저 고르세요') : ch === 'party' ? '파티원에게 말하기' : ch === 'guild' ? '문파 사람들에게 말하기' : ch === 'near' ? '주변 사람에게 말하기' : '모두에게 말하기';
  }

  // 화면을 끄고 자동사냥을 이어 가는 절전 모드
  setSaving(on) {
    this.game.saving = on;
    this.q('.hud-save').classList.toggle('hidden', !on);
    if (on) { this.saveFrom = { at: Date.now(), gold: state.me.gold, lv: state.me.lv, xp: state.me.xp }; closePanels(); this._tickSave(); }
    else this.game.last = 0;
  }
  _tickSave() {
    const me = state.me, d = new Date(), f = this.saveFrom;
    this.q('.sv-time').textContent = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    this.q('.sv-name').textContent = `${me.name} · Lv.${me.lv} · ${me.dead ? '쓰러져 있습니다' : state.auto ? '자동 사냥 중' : this.game.nav.active ? '이동 중' : '쉬는 중'}`;
    this.q('.hud-save .bar i').style.width = Math.max(0, (me.hp / me.mhp) * 100) + '%';
    const B = this.game.ledger.live && this.game.ledger.sum(); if (B && B.kills) { this.q('.sv-info').textContent = `${Math.floor(B.sec / 60)}분째 · ${B.kills}마리 · 경험치 ${Math.floor((me.xp / xpToNext(me.lv)) * 1000) / 10}%${B.up > 0 ? ` · 레벨 +${B.up}` : ''} · 남긴 값어치 ${B.all}냥`; return; }
    const min = Math.floor((Date.now() - f.at) / 60000), gold = me.gold - f.gold;
    this.q('.sv-info').textContent = `${min}분째 · 경험치 ${Math.floor((me.xp / xpToNext(me.lv)) * 1000) / 10}%${me.lv > f.lv ? ` · 레벨 +${me.lv - f.lv}` : ''}${gold > 0 ? ` · 엽전 +${gold}` : ''}`;
  }

  // ---------------------------------------------------------- 이벤트
  _bindEvents() {
    events.on('me', () => this.refreshMe()); watchPower(this.game);
    events.on('inv', () => { this.refreshPotions(); this.refreshQuests(); this.refreshBag(); });
    for (const k of ['daily', 'sk', 'deed', 'cnt', 'friends', 'guild', 'mail']) events.on(k, () => this.refreshDots());
    events.on('friends', (m) => { if (m.s === 'on' && !m.quiet) { this.feed(`${uiIcon('party')}친구 ${esc(m.n)}님이 들어왔습니다`, 'good'); this.sysLine(`친구 ${m.n}님이 들어왔습니다.`); } });
    events.on('deed', (m) => this.onDeed(m));
    events.on('trial', (m) => this.onTrial(m));
    events.on('event', (m) => this.onEvent(m));
    events.on('party', (m) => this.onParty(m));
    events.on('pst', () => this.refreshParty());
    events.on('boss', (m) => this.onBoss(m));
    events.on('notice', (m) => this.onNotice(m.text)); events.on('herald', (m) => this.onHerald(m));
    events.on('nav', (n) => this.onNav(n));
    events.on('q', () => { this.refreshQuests(); this.refreshScene(); });
    events.on('buffs', () => this.refreshBuffs());
    for (const k of ['eq', 'dress']) events.on(k, () => this.refreshFace());
    events.on('sys', (m) => this.toast(m.text, m.kind));
    events.on('loot', (m) => this.onLoot(m));
    events.on('lifeUp', (m) => { const P = m.p >= 0 ? PERKS[m.k][m.p] : null; this.center(P ? P[1] : rankName(m.lv), P ? `${LIFE_NAMES[m.k]} 특기 · ${P[2]}` : `${LIFE_NAMES[m.k]} Lv.${m.lv} · 이제 「${rankName(m.lv)}」 소리를 듣습니다`, 'gold'); this.game.sfx.play('clear'); });
    events.on('brew', (m) => { this.game.sfx.play({ set: 'swell', stir: 'stir', take: 'gulp' }[m.s] || 'ui'); if (m.s === 'take') this.toast(`${BREWS[m.k].name} ${m.n}개를 떴습니다. ${BREW_Q[m.q]}.`, 'good'); });
    events.on('order', (m) => { this.game.sfx.play(m.all || m.up || m.s === 'tribute' ? 'clear' : 'coin'); if (m.s === 'tribute') this.center('진상 궤를 올렸습니다', '나라에서 고마움을 전해 왔습니다', 'gold'); else if (m.all) this.toast(`오늘 이 마을의 부탁을 모두 들어주었습니다. 단골 +${m.pt}`, 'good'); });
    events.on('chat', (m) => this.onChat(m));
    events.on('interact', (it) => this.setInteract(it));
    events.on('mySoul', (s) => setTimeout(() => this._soulWords(s), 60));
    events.on('auto', (on) => { this.q('.act.auto').classList.toggle('on', !!on); if (on) this.hideTally(); });
    events.on('tally', () => this.showTally()); events.on('panel', (m) => { if (m.open) this.hideTally(); });
    events.on('tidy', (m) => { if (!m.done) return; const g = m.done; this.game.sfx.play('coin'); this.feed(`장비 ${g.n}점 정리`, 'good'); if (g.gold) this.feed(`${uiIcon('coin')}엽전 +${g.gold}`, 'gold'); for (const it of g.items) this.feed(`${itemIcon(it.id)}${ITEMS[it.id].name} ×${it.n}`); });
    events.on('zone', (a) => { this.onZone(a); this.refreshRide(); });
    for (const k of ['ride', 'horses']) events.on(k, () => this.refreshRide());
    events.on('home', () => { this.refreshHome(); this.refreshHomeDot(); });
    for (const k of ['mateNew', 'mateUp']) events.on(k, (m) => this.onMate(k, m));
    events.on('levelup', (m) => { this.center(`레벨 ${m.lv}`, m.lv === COMBAT.rageLv ? '필살기를 익혔습니다! 기세를 모아 쓰세요' : this._newSkill(m.lv) || '기술 점수 1을 얻었습니다', 'gold'); this.refreshQuests(); this.refreshDots(); this.onOpened(m.lv); const d = Object.values(DUNGEONS).find((x) => x.minLv === m.lv); if (d) { this.toast(`던전 ‘${d.name}’에 들어갈 수 있습니다. 메뉴 → 던전`, 'good', true); this.sysLine(`던전 ‘${d.name}’이 열렸습니다. 메뉴의 던전에서 어디서든 들어갈 수 있습니다.`); } });
    events.on('spirit', (m) => this.onSpirit(m));
    events.on('bimu', () => { this.refreshDots(); });
    events.on('gg', (m) => this.onGogae(m)); events.on('gwi', (m) => this.onGwi(m));
    events.on('rel', (m) => this.onRelic(m)); events.on('rx', () => this._rxDraw()); events.on('eq', () => this._rxDraw());
    events.on('nosta', () => { this.game.arena.hud.nosta(); const b = this.q('.bar.sta'); b.classList.remove('flash'); void b.offsetWidth; b.classList.add('flash'); });
    events.on('channel', (c) => {
      this.channel = c ? { ...c, t: 0 } : null;
      const el = this.q('.hud-channel');
      el.classList.toggle('hidden', !c);
      if (c) el.querySelector('span').textContent = c.label;
    });
    events.on('fishing', (f) => this.onFishing(f));
    events.on('duel', (m) => this.onDuel(m));
    events.on('dun', (m) => this.onDun(m));
    events.on('awk', (m) => this.onAwk(m));
    events.on('eosaRun', (m) => { if (m.s === 'in' || m.s === 'end') { this.setLeftTab(this.leftTab); this.hideDeath?.(); } if (m.s === 'down') this.showDeath(0); this.refreshRun(); this.refreshRide(); });
    events.on('eosa', () => { this.refreshQuests?.(); this.refreshDots(); });
    events.on('vig', () => this.refreshMe()); events.on('knot', (m) => { this.toast(`성장의 마디${m.k ? ` ${m.k}/4` : ''}를 지났습니다`, 'good'); for (const it of m.items || []) this.feed(`${itemIcon(it.id)}${ITEMS[it.id].name}${it.n > 1 ? ' ×' + it.n : ''}`); this.game.sfx.play('boon'); });
    events.on('hunt', (m) => this.onHunt(m)); events.on('ins', (m) => { this.refreshMe(); this.refreshDots(); if (m.got) this.onInsight(m); });
    events.on('stance', () => { if (this.ultBtn) this.refreshKit(true); });
    events.on('scene', (m) => this.onScene(m));
    events.on('craftOk', (m) => { this.game.sfx.play('ok'); this.feed(`${itemIcon(m.item)}${ITEMS[m.item]?.name || ''} 제작 완료`, 'good'); });
  }

  // 접속 직후 전체 갱신
  refreshAll(resumed = false) {
    const me = state.me, cls = CLASSES[me.classId];
    this.refreshFace(true);
    this.q('.st-badge').style.setProperty('--cls', cls.color);
    this.q('.st-name').textContent = me.name;
    this.ultBtn = this.q('.act.ult');
    this.refreshKit();
    this._spN = 0; this.q('.hud-spirit').classList.add('hidden'); this.q('.hud-habit').classList.add('hidden'); this._rxDraw();
    this._rage = -1; this.comboN = 0; this.q('.hud-combo').classList.add('hidden'); this.q('.hud-pick').classList.add('hidden'); this.q('.hud-line').classList.add('hidden'); this.q('.hud-cut').innerHTML = '';
    this.refreshRun(); this.refreshEvents(); this.refreshRide(); this.refreshHome(); this.dosul.clear(); this.dosul.refresh();
    if (!resumed) { this.q('.chat-log').innerHTML = ''; this.chat.log = []; this.chat.unread = 0; this.q('.chat-btn .dot').classList.add('hidden'); this._zoneSeen = {}; }
    this.closeChat(); if (!resumed) this.todo.reset(); this._lane = []; this._laneT = 0;
    // 끊긴 사이에 끝난 일의 표시를 남기지 않는다
    this.channel = null; this.q('.hud-channel').classList.add('hidden'); this.q('.hud-fish').classList.add('hidden'); this.setCarry(null); this.refreshScene();
    this.setSaving(this.game.saving && resumed);
    this.onNav(null);
    this.setLeftTab('quest'); this.refreshParty(); this.refreshDots();
    this.q('.hud-notice').classList.add('hidden');
    this.q('.hud-boss').classList.add('hidden'); this.bossEnt = null;
    this.q('.hud-feed').innerHTML = '';
    this.q('.hud-toasts').innerHTML = '';
    this.q('.hud-death').classList.add('hidden');
    this.q('.hud-duel').classList.add('hidden');
    this.q('.act.auto').classList.remove('on');
    this.refreshMe(); this.refreshPotions(); this.refreshQuests(); this.refreshBuffs(); this.refreshBag();
    this.setInteract(null);
    if (me.dead) this.showDeath();
  }

  // 지금 쥔 무기에 맞춰 싸움 단추를 바꾼다
  refreshKit(turn) {
    const me = state.me, f = this.game.ents.me?.beast || '', cls = f === 'beom' ? kitOf('beom', 0) : kitOf(me.classId, me.two), other = kitOf(me.classId, !me.two), can = this.game.player.canTwo(), box = this.q('.hud-actions'), sw = this.q('.act.swap');
    this.skillBtns.forEach((b, i) => {
      const def = skillDef(cls.skills[i]);
      b.classList.toggle('hidden', !def);
      b.dataset.k = def?.id || '';
      b._cd = false; b._cdt.textContent = ''; b._cdEl.style.display = 'none'; b.classList.remove('cooling');   // 앞의 재사용 표시 지우기
      if (!def) return;
      b.querySelector('span').innerHTML = skillArt(def.id);
      b.style.setProperty('--sc', def.fx?.color || cls.color);
      b.dataset.g = def.god || (def.id === 'mb_reap' ? 'pole' : ''); if (def.god) b.style.setProperty('--gc', GODS[def.god].color);
    });
    this._gods = ''; if (cls.ult) this.ultBtn.querySelector('span').innerHTML = skillArt(cls.ult);
    this.q('.act.attack span').innerHTML = skillArt(cls.two ? 'w_' + cls.weapon : 'c_' + me.classId);
    sw.classList.toggle('hidden', !can); box.classList.toggle('has-two', can);
    sw.querySelector('span').innerHTML = skillArt(other.two ? 'w_' + other.weapon : 'c_' + me.classId);
    sw.classList.toggle('hot', !!state.run?.seize && !me.two && !me.awk?.on);
    if (this.dosul.kit(f)) return this.refreshMe();
    if (turn) { box.classList.toggle('ta', !(this._ta = !this._ta)); box.classList.toggle('tb', this._ta); this.refreshMe(); }
  }

  // 무당: 켜진 신불을 단추에 보이고, 셋이 모이면 신을 부르는 단추가 모두 빛난다. 기 거두기에는 꽂아 둔 기의 수
  _tickGods() {
    const L = this.game.arts.stand.lights(state.me.id), n = this.game.arts.poles(state.me.id), key = `${L ? L.g.join() : ''}|${n}`;
    if (key === this._gods) return; this._gods = key;
    const full = (L?.g.length || 0) >= LIGHT.need;
    for (const b of this.skillBtns) {
      const g = b.dataset.g, god = !!g && g !== 'pole', lit = god && !!L?.g.includes(g);
      b.classList.toggle('god', god); b.classList.toggle('lit', lit); b.classList.toggle('big', god && full); b.classList.toggle('poles', g === 'pole' && n > 0);
      b._pip.innerHTML = g === 'pole' ? n || '' : god ? PIP : '';
    }
  }
  godsFull() { const k = 'godsFull', n = +load(k) || 0; if (n < 3) { store(k, n + 1); this.tip('신불 셋', '다음에 부르는 신은 큰 신으로 내려옵니다. 어느 신을 크게 부를지 고르세요', 6000); } }

  // 집 안에서는 싸움 단추를 치우고 집에서 할 일을 보인다
  refreshHome() {
    const R = state.room, mine = mineRoom(), box = this.q('.hud-home:not(.hud-inn)');
    this.el.classList.toggle('at-home', !!R);
    box.classList.toggle('hidden', !R);
    this.refreshRide();
    if (!R) return;
    const others = R.who.filter((n) => n !== state.me?.name);
    this.q('.map-zone').textContent = box.children[0].textContent = mine ? '우리 집' : `${R.n}의 집`;
    box.children[1].textContent = `아늑함 ${cozyOf(R.h)}${others.length ? ` · 손님 ${others.length}명` : ''}`;
    this.q('.hm-dec').classList.toggle('hidden', !mine); this.q('.hm-note').classList.toggle('hidden', mine); this.q('.hm-help').classList.toggle('hidden', mine || !R.h.beds.some(Boolean));
  }
  // 주막의 자리에 앉아 있는 동안: 싸움 단추 대신 한 상·소문
  refreshInn(m = {}) {
    const g = this.game.inn, on = !!g.sit, t = g.info(), box = this.q('.hud-inn');
    this.el.classList.toggle('at-inn', on); box.classList.toggle('hidden', !on || !t);
    if (!on || !t) return;
    box.children[0].textContent = t.name; box.children[1].textContent = '체력과 내공이 빨리 찹니다';
    const say = this.q('.in-say'), text = m.text || '';
    say.textContent = text || `${t.dish.name}: ${t.dish.what}. ${t.line}`; say.classList.toggle('talk', !!text);
    this.q('.in-dish').innerHTML = `한 상 차리기 <i>${t.dish.price}닢</i>`;
    this.q('.in-go').classList.toggle('hidden', !g.rumor);
  }
  refreshHomeDot(n = homeNews()) { const on = n.jobs + n.ripe > 0; if (on !== this._homeDot) { this._homeDot = on; this.q('.d-home').classList.toggle('hidden', !on); this.refreshDots(); } }

  // 말 단추와, 말 위에서는 '질주'가 되는 회피 단추
  refreshRide() {
    const on = !!this.game.riding?.on, b = this.q('.act.ride'), d = this.q('.act.dodge'), hungry = state.horses.list.some((h) => h.full <= 0);
    b.classList.toggle('hidden', !state.horses.list.length || !!state.run || !!state.room);
    b.classList.toggle('on', on);
    b.querySelector('em').textContent = on ? '내리기' : '말 타기';
    if (this._onHorse !== on) { this._onHorse = on; d.classList.toggle('gallop', on); d.setAttribute('aria-label', on ? '질주' : '회피'); d.querySelector('span').innerHTML = on ? uiIcon('gallop') : mark('dodge'); }
    this.q('.d-horse').classList.toggle('hidden', !hungry);
  }
  _tickSwap(now) {
    const b = this._swap ||= this.q('.act.swap'), cd = b.querySelector('.cd'), left = ((state.cds.swap || 0) - now) / 1000;
    if (left <= 0) { if (this._swapOn) { this._swapOn = false; cd.style.display = 'none'; b.querySelector('.cdt').textContent = ''; b.classList.remove('cooling'); } return; }
    if (!this._swapOn) { this._swapOn = true; cd.style.display = 'block'; b.classList.add('cooling'); }
    cd.style.setProperty('--p', Math.min(1, left / SWAP.cd)); b.querySelector('.cdt').textContent = left >= 1 ? Math.ceil(left) : left.toFixed(1);
  }
  _tickDash(now) {
    const b = this._dash ||= this.q('.act.dodge'), cd = b.querySelector('.cd'), R = this.game.riding, left = R.on ? (R.dashAt - now) / 1000 : 0;
    if (left <= 0) { if (this._dashOn) { this._dashOn = false; cd.style.display = 'none'; b.querySelector('.cdt').textContent = ''; b.classList.remove('cooling'); } return; }
    if (!this._dashOn) { this._dashOn = true; cd.style.display = 'block'; b.classList.add('cooling'); }
    cd.style.setProperty('--p', Math.min(1, left / HORSE.dash.cd)); b.querySelector('.cdt').textContent = Math.ceil(left);
  }

  // 상태창의 얼굴 사진. 옷차림이 바뀌면 새로 그린다
  refreshFace(clear) {
    const me = state.me, box = this.q('.st-glyph'), pic = playerPic(me.classId, lookString(state.eq, state.dress, state.face), me.name);
    if (clear) box.innerHTML = mark('c_' + me.classId);
    box.append(pic);
    for (const c of [...box.querySelectorAll('canvas')].slice(0, -2)) c.remove();     // 새 사진이 뜰 때까지 앞 사진을 남겨 둔다
  }

  refreshMe() {
    const me = state.me;
    if (!me) return;
    const pct = (a, b) => Math.max(0, Math.min(100, (a / Math.max(1, b)) * 100)) + '%';
    this.q('.st-lv').textContent = me.lv;
    this.q('.bar.hp i').style.width = pct(me.hp, me.mhp);
    this.q('.bar.hp span').textContent = `${Math.ceil(me.hp)} / ${me.mhp}`;
    this.q('.bar.mp i').style.width = pct(me.mp, me.mmp);
    this.q('.bar.mp span').textContent = `${Math.floor(me.mp)} / ${me.mmp}`;
    this.q('.bar.hp').classList.toggle('low', me.hp / me.mhp < 0.3); this.q('.bar.hp').classList.toggle('breath', !!me.br && me.hp < me.mhp);
    // 레벨이 다 차면 경험치는 깨달음이 된다
    const ins = me.lv >= MAX_LEVEL ? state.ins : null, need = ins ? insightCost(ins.n) : xpToNext(me.lv), had = ins ? (ins.n >= INSIGHT.max ? need : ins.x) : me.xp;
    this.q('.hud-xp').classList.toggle('ins', !!ins); this.q('.hud-xp i').style.width = pct(had, need);
    this.q('.hud-xp span').textContent = `${ins ? `깨달음 ${ins.n}` : '경험치'} · ${Math.floor((had / need) * 1000) / 10}%`.replace('경험치 · ', '경험치 ');
    const vs = vigorState(state.vig || { v: 0, u: 0 }, me.lv), vx = this.q('.hud-xp'); if (vx.dataset.v !== vs) vx.dataset.v = vs;
    if (vs !== 'none') this.q('.hud-xp span').insertAdjacentHTML('beforeend', `<b>${vs === 'full' ? '활력 ×2' : vs === 'calm' ? '제값' : '고단함'}</b>`);
    const rage = Math.floor(me.rage || 0), can = me.lv >= COMBAT.rageLv || !!state.run?.pro, full = rage >= COMBAT.rageMax && can;
    if (rage !== this._rage) {
      this._rage = rage;
      this.ultBtn.style.setProperty('--p', rage / COMBAT.rageMax);
      if (full && !this.ultBtn.classList.contains('full')) this.game.sfx.play('charge');
    }
    this.ultBtn.classList.toggle('full', full);
    this.ultBtn.classList.toggle('locked', !can);
    this.ultBtn.querySelector('.cdt').textContent = !can ? `Lv${COMBAT.rageLv}` : '';
    this.skillBtns.forEach((b) => {
      const def = skillDef(b.dataset.k);
      if (!def) return;
      b.classList.toggle('locked', me.lv < def.lv);
      b.classList.toggle('nomp', me.lv >= def.lv && me.mp < this.game.player.actionOf(def.id).mp);
      if (me.lv < def.lv) { b._cdt.textContent = `Lv${def.lv}`; b._cd = null; }   // null: 레벨이 올라 풀리면 update 가 글자를 지운다
    });
  }

  refreshBag() { this.q('.hud-menu .d-bag').classList.toggle('hidden', state.inv.filter((it) => !it).length > BAG.low); }
  refreshPotions() {
    let hp = 0, mp = 0;
    for (const s of state.inv) {
      const def = s && ITEMS[s.id];
      if (!def || def.type !== 'consum' || !def.use || def.use.buff) continue;
      if (def.use.heal) hp += s.n; else if (def.use.mp) mp += s.n;
    }
    this.q('.pot-hp b').textContent = hp;
    this.q('.pot-mp b').textContent = mp;
    this.q('.pot-hp').classList.toggle('empty', hp === 0);
    this.q('.pot-mp').classList.toggle('empty', mp === 0);
  }

  refreshQuests() {
    const box = this.q('.hud-quests');
    const act = state.quests?.active || {}, ids = this.todo.order(Object.keys(act).filter((id) => QUEST_BY_ID[id]));
    box.innerHTML = ids.map((id) => {
      const q = QUEST_BY_ID[id], prog = act[id] || [];
      let done = true, short = '';
      const lines = q.obj.map((o, i) => {
        const cur = Math.min(o.n, o.type === 'collect' ? countItem(o.item) : prog[i] || 0);
        if (cur >= o.n) return '';                 // 마친 것은 임무 창에서만 보인다
        done = false; short ||= `${cur}/${o.n}`;
        return `<div>${objectiveLabel(o)} ${cur}/${o.n}</div>`;
      }).join('');
      const to = NPC_BY_ID[q.turnIn];
      return `<div class="hq ${done ? 'done' : ''}" data-q="${id}"><b>${esc(q.name)}</b><s>${done ? '완료' : short}</s>${done ? `<div class="ok">${q.tale ? `완료! ${MATES[q.mate].name}에게 말을 거세요` : q.bird ? '비둘기가 편지를 물고 왔습니다' : `완료! ${to ? esc(to.name) + '에게 ' : ''}보고하세요`}</div>` : lines}</div>`;
    }).join('');
    if (!ids.length) box.innerHTML = this._nextQuestHint() || this._guideHint();
    this.todo.fit();
  }

  // 진행 중인 임무가 없을 때: 다음 주 임무를 누구에게 받는지 알려 준다
  _nextQuestHint() {
    const me = state.me, done = new Set(state.quests?.done || []);
    if (!me) return '';
    const list = QUESTS.filter((o) => (o.id[0] === 'm' || o.id === 'f1') && !done.has(o.id) && questOpen(o, [...done]));
    const q = list.filter((o) => o.lv <= me.lv).at(-1) || list[0];      // 갈래가 나뉘면 뒤의 이야기를 먼저 알려 준다
    if (!q) return '';
    const npc = NPC_BY_ID[q.giver];
    if (!npc) return '';
    if (me.lv < q.lv) return this._guideHint(`큰 이야기는 레벨 ${q.lv}부터 이어집니다`);
    return `<div class="hq hint" data-q="${q.id}"><b>새 임무</b><div>${esc(npcPlace(npc))}의 ${esc(npc.name)}에게 말을 거세요</div></div>`;
  }

  // 따라갈 이야기가 없을 때: 지금 하기 좋은 것을 하나 권한다
  _guideHint(sub = '') { const x = guideOf(state, serverNow()).top[0]; return x ? `<div class="hq hint" data-guide="1"><b>할 거리: ${esc(x.a.name)}</b><div>${esc(x.t)}</div>${sub ? `<div class="sub">${esc(sub)}</div>` : ''}</div>` : ''; }

  cold(dur, k = '') {      // k: '' 추위 | rope 새끼줄에 감김 | shoe 신을 빼앗김
    state.coldUntil = dur ? serverNow() + dur * 1000 : 0; state.coldK = k; this.refreshBuffs();
    const told = state.coldTold ||= {}; if (!dur || told[k] || k === 'slow') return; told[k] = 1;
    this.toast({ rope: '새끼줄에 몸이 감겼습니다. 구르면 풀립니다.', shoe: '야광귀가 신 한 짝을 훔쳐 갔습니다. 잠시 발이 느려집니다.' }[k] || '몸이 얼어 발이 느려졌습니다. 뜨끈한 곰탕을 먹으면 덜 업니다.', 'warn');
  }
  // 배를 타고 건너는 동안 화면을 덮는다
  sail(name, by) {
    const el = document.createElement('div');
    el.className = 'hud-sail';
    const [m, t] = { turtle: ['d_turtle', '섬거북의 등을 타고 바다를 건너는 중입니다'], magpie: ['magpie', '까치 다리를 밟고 구름을 건너는 중입니다'], moon: ['moonboat', '달배를 타고 밤하늘을 건너는 중입니다'] }[by] || ['boat', '바다를 건너는 중입니다'];
    el.innerHTML = `<i>${mark(m)}</i><b>${esc(name)}</b><span>${t}</span>`;
    if (by === 'moon') { el.classList.add('moon'); el.insertAdjacentHTML('afterbegin', Array.from({ length: 26 }, (_, i) => `<u style="--i:${i};left:${(i * 37) % 100}%;top:${(i * 53) % 96}%"></u>`).join('')); }
    if (by === 'magpie') { el.classList.add('magpie'); el.insertAdjacentHTML('afterbegin', Array.from({ length: 16 }, (_, i) => `<u style="--i:${i}">${mark('magpie')}</u>`).join('')); }
    document.body.appendChild(el);
    setTimeout(() => el.classList.add('out'), 1700);
    setTimeout(() => el.remove(), 2500);
  }
  refreshBuffs() {
    const cold = state.coldUntil > serverNow() ? [{ name: { rope: '줄에 감김', shoe: '맨발' }[state.coldK] || '추위', until: state.coldUntil, bad: 1 }] : [];
    this.q('.st-buffs').innerHTML = [...cold, ...(state.buffs || [])].map((b) => `<span class="buff${b.bad ? ' bad' : ''}" data-until="${b.until}">${esc(b.name)} <em></em></span>`).join('');
    this._tickBuffs();
  }
  _tickBuffs() {
    const now = serverNow();
    for (const el of this.el.querySelectorAll('.st-buffs .buff')) {
      const left = Math.max(0, (+el.dataset.until - now) / 1000);
      el.querySelector('em').textContent = left >= 60 ? Math.ceil(left / 60) + '분' : Math.ceil(left) + '초';
      if (left <= 0) el.remove();
    }
  }

  // ---------------------------------------------------------- 알림
  toast(text, kind = 'info', quiet = false, tap = null) {      // tap: 알림을 눌렀을 때 할 일
    if (!text) return;
    const box = this.q('.hud-toasts');
    // 같은 말이 아직 떠 있으면 줄을 늘리지 않고 그 줄을 더 오래 둔다
    let el = [...box.children].find((e) => e.textContent === text && !e.classList.contains('out'));
    const again = !!el;
    if (!el) {
      el = document.createElement('div');
      el.className = 'toast ' + (kind || 'info');
      el.textContent = text;
      if (tap) { el.classList.add('tap'); el.onclick = () => { el.remove(); this.game.sfx.play('ui'); tap(); }; }
      box.appendChild(el);
      while (box.children.length > 3) box.firstChild.remove();
    }
    clearTimeout(el.t1); clearTimeout(el.t2);
    el.t1 = setTimeout(() => el.classList.add('out'), tap ? 6000 : 2600);
    el.t2 = setTimeout(() => el.remove(), tap ? 6500 : 3100);
    if (again) return;
    if (kind === 'warn' && !quiet) this.game.sfx.play('fail');
  }

  feed(html, kind = '') {
    const box = this.q('.hud-feed');
    const el = document.createElement('div');
    el.className = 'feed ' + kind;
    el.innerHTML = html;
    box.appendChild(el);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => el.classList.add('out'), 3600);
    setTimeout(() => el.remove(), 4100);
  }

  // 위쪽 가운데 자리: 지역 이름, 소식 카드처럼 급하지 않은 것은 앞의 것이 걷힌 뒤에 차례로 띄운다. keep 초가 지나도록 차례가 안 오면 버린다
  lane(fn, sec, keep = 20) { (this._lane ||= []).push({ fn, sec, till: performance.now() + keep * 1000 }); this._tickLane(); }
  _tickLane() {
    const now = performance.now(); if (!this._lane?.length || now < (this._laneT || 0) || isPanelOpen() || document.body.classList.contains('talking') || !this.q('.hud-pick').classList.contains('hidden')) return;
    const j = this._lane.shift(); if (now > j.till) { this._tickLane(); return; } this._laneT = now + j.sec * 1000; j.fn();
  }

  center(title, sub = '', kind = '') {
    this._laneT = Math.max(this._laneT || 0, performance.now() + 2300);
    const box = this.q('.hud-center');
    box.innerHTML = `<div class="cm ${kind}"><b>${esc(title)}</b><span>${esc(sub)}</span></div>`;
    clearTimeout(this._cmT);
    this._cmT = setTimeout(() => { box.innerHTML = ''; }, 2600);
  }

  // 사냥 결과 쪽지: 누르면 자세한 창이 열린다
  showTally() {
    const S = this.game.ledger.sum(this.game.ledger.last), el = this.q('.hud-tally'); if (!S || isPanelOpen()) return;
    el.innerHTML = tallyCard(S); el.classList.remove('hidden', 'out'); clearTimeout(this._tlT);
    this._tlT = setTimeout(() => { el.classList.add('out'); this._tlT = setTimeout(() => el.classList.add('hidden'), 420); }, 9000);
  }
  hideTally() { clearTimeout(this._tlT); this.q('.hud-tally').classList.add('hidden'); }

  onLoot(m) {
    for (const it of m.items || []) {
      const def = ITEMS[it.id];
      if (!def) continue;
      const eq = def.type === 'equip', color = eq ? (it.u ? '#ffb33a' : RARITY[it.r || 0].color) : '';
      this.feed(`${itemIcon(it.id)}<span style="${color ? 'color:' + color : ''}">${esc(eq ? gearName(it) : def.name)}</span>${it.n > 1 ? ' ×' + it.n : ''}`, eq && (it.u || it.r >= 3) ? 'rare' : '');
      // 귀한 장비는 크게 알린다
      if (eq && !def.relic && (it.u || it.r >= 3)) { this.center(it.u ? gearName(it) : `${RARITY[it.r].name} 장비!`, it.u ? '고유 능력이 깃든 장비를 얻었습니다!' : gearName(it), 'gold'); this.game.sfx.play('boon'); }
    }
    if (m.tidy) this.feed(m.tidy.gold ? `장비 ${m.tidy.n}점을 팔아 엽전 +${m.tidy.gold}` : `장비 ${m.tidy.n}점을 분해했습니다`);
    if (m.gold) this.feed(`${uiIcon('coin')}엽전 +${m.gold}`, 'gold');
    if (m.xp) this.feed(`경험치 +${fmtBig(m.xp)}`, 'xp');
    if ((m.items && m.items.length) || m.gold) this.game.sfx.play('coin');
  }

  onChat(m) {
    const c = this.chat;
    c.log.push(m);
    if (c.log.length > 120) c.log.splice(0, 20);
    const log = this.q('.chat-log');
    log.insertAdjacentHTML('beforeend', this._chatRow(m, true));
    while (log.children.length > 5) log.firstChild.remove();
    clearTimeout(this._chatT);
    log.classList.add('show');
    this._chatT = setTimeout(() => log.classList.remove('show'), 12000);
    if (!this.q('.chat-box').classList.contains('hidden')) this._drawChat();
    else if (m.ch === 'w' && m.n !== state.me?.name) { this.q('.chat-btn .dot').classList.remove('hidden'); if (!c.to) c.to = m.n; }
  }

  // ---------------------------------------------------------- 파티, 우두머리, 공지, 이동 안내
  onParty(m) {
    if (m.s === 'req') return;            // 초대 창은 panels.js 가 띄운다
    const had = this.hadParty;
    this.hadParty = !!state.party;
    if (!had && state.party) this.setLeftTab('party');
    if (had && !state.party) this.setLeftTab('quest');
    this.refreshParty();
  }
  setLeftTab(tab) {
    if (tab === 'party' && !state.party) tab = 'quest';
    this.leftTab = tab;
    if (state.run) tab = 'party';          // 시련 중에는 임무 대신 시련 상황을 보인다
    this.q('.hl-tabs').classList.toggle('hidden', !state.party || !!state.run);
    for (const b of this.q('.hl-tabs').children) b.classList.toggle('on', b.dataset.tab === tab);
    this.q('.hud-quests').classList.toggle('hidden', tab !== 'quest');
    this.q('.hud-party').classList.toggle('hidden', tab !== 'party');
    this.todo.fit();
  }
  refreshParty() {
    const p = state.party, box = this.q('.hud-party');
    if (!p) { box.innerHTML = ''; this.setLeftTab('quest'); return; }
    const me = state.me;
    box.innerHTML = p.m.filter((x) => x.id !== me.id).map((x) => {
      const d = x.on ? Math.hypot(x.x - me.x, x.z - me.z) : 0;
      return `<div class="pf${x.on ? '' : ' off'}" data-cid="${x.cid}"><span class="pf-g" style="--cls:${CLASSES[x.c]?.color || '#666'}">${mark('c_' + x.c)}</span><div><b>${p.lead === x.cid ? uiIcon('crown') : ''}${esc(x.n)}</b><small>Lv.${x.lv}${x.on ? (d > 60 && !state.run ? ` · ${Math.round(d)}m` : '') : ' · 끊김'}</small><div class="bar hp"><i style="width:${x.on ? Math.max(0, Math.min(100, (x.hp / Math.max(1, x.mhp)) * 100)) : 0}%"></i></div></div></div>`;
    }).join('');
  }
  refreshDots() {
    const d = state.daily;
    let on = !!state.att?.can;
    if (d) {
      const qs = dailyOf(d);
      if (qs.some((q, i) => d.p[i] >= q.obj.n && !d.c[i]) || (qs.every((_, i) => d.c[i]) && !d.b)) on = true;
    }
    this.q('.hud-menu .d-quest').classList.toggle('hidden', !on);
    const cnt = state.deeds.cnt, got = new Set(state.deeds.got);
    const deed = DEEDS.some((x) => (cnt[x.key] || 0) >= x.n && !got.has(x.id)), sk = !!state.me && (pointsLeft(state.me.lv, state.sk) > 0 || insightLeft(state.ins) > 0);
    this.q('.d-deed').classList.toggle('hidden', !deed);
    this.q('.d-dun').classList.toggle('hidden', !dungeonReady());
    this.q('.d-relic').classList.toggle('hidden', !relicReady());
    this.q('.d-bimu').classList.toggle('hidden', !state.bimu?.last);
    this.q('.d-sk').classList.toggle('hidden', !sk);
    const people = state.friends.reqs.length > 0 || guildWaiting() > 0, mail = state.mail.list.length > 0;
    this.q('.d-people').classList.toggle('hidden', !people);
    this.q('.d-mail').classList.toggle('hidden', !mail);
    // 할 거리: 길잡이 창에서 아직 보지 않은 새 놀 거리가 있으면 점을 켠다
    const fresh = !!state.me && this.freshActs().length > 0;
    this.q('.d-guide').classList.toggle('hidden', !fresh);
    this.q('.d-more').classList.toggle('hidden', !deed && !sk && !people && !mail && !this._homeDot && !fresh);
  }

  // 길잡이 창을 마지막으로 연 뒤에 열린 놀 거리
  _seenKey() { return 'tigerhill.guide.' + (state.charId || ''); }
  // 레벨이 올라 새 놀 거리가 열리면 알림 줄에 띄운다. 누르면 길잡이 창이 열린다
  onOpened(lv) { const l = openedBy(lv - 1, lv); if (!l.length) return; this.sysLine(`새로 열린 할 거리: ${l.map((a) => a.name).join(', ')}. 메뉴의 ‘할 거리’에서 데려다줍니다.`); this.toast(`새 할 거리: ${l.map((a) => a.name).join(', ')}`, 'good', true, () => openPanel('guide')); }
  freshActs() { let was = 1; try { was = +localStorage.getItem(this._seenKey()) || 1; } catch { /* 없으면 처음 */ } return openedBy(was, state.me.lv); }
  sawGuide() { try { localStorage.setItem(this._seenKey(), state.me.lv); } catch { /* 저장하지 못해도 된다 */ } this.refreshDots(); }

  // ---------------------------------------------------------- 업적, 돌발 사건
  onDeed(m) {
    const d = DEED_BY_ID[m.id];
    if (m.s !== 'done' || !d) return;
    this.feed(`${uiIcon('medal')}업적 달성: ${esc(d.name)}`, 'gold');
    this.sysLine(`업적 달성: ${d.name}. 업적 창에서 보상을 받으세요.`);
    this.game.sfx.play('quest');
  }
  onEvent(m) {
    const me = state.me;
    if (m.s === 'start') {
      const d = FIELD_EVENTS[m.e.k], far = Math.hypot(m.e.x - me.x, m.e.z - me.z);
      if (far < 320 && !state.run) {
        this.center(d.name, d.text, 'event');
        this.game.sfx.play('alarm');
        this.sysLine(`[돌발] ${d.text} (Lv.${m.e.lv}, ${Math.round(far)}m)`);
      }
    } else if (m.s === 'end' && m.e && Math.hypot(m.e.x - me.x, m.e.z - me.z) < 110 && !state.run) {
      const n = FIELD_EVENTS[m.e.k].name;
      if (m.ok) { this.center('해결!', n, 'gold'); this.game.sfx.play('clear'); } else this.toast(`${n}: 때를 놓쳤습니다.`);
    }
    this.refreshEvents();
  }
  refreshEvents() {
    const box = this.q('.hud-events'), me = state.me;
    const nm = state.me.lv >= 5 ? this.game.nm.far() : Infinity, mk = nm < 1400 && nm > 16, fd = state.me.lv >= FT.lv ? this.game.fest.far() : Infinity, fk = fd > 19 && fd < Infinity && leftToday(state.ft, state.fest.id, serverNow()) > 0;
    if (state.run || (!state.events.size && !mk && !fk)) { if (box.firstChild) box.innerHTML = ''; this._evKey = ''; this.todo.fit(); return; }
    const now = serverNow();
    const list = [...state.events.values()].map((e) => ({ e, d: Math.hypot(e.x - me.x, e.z - me.z) })).filter((x) => x.d < 700 && x.e.until > now).sort((a, b) => a.d - b.d).slice(0, 2);
    // 누르는 중에 요소가 바뀌면 눌림이 사라지므로, 목록이 달라질 때만 새로 만든다
    const key = list.map((x) => x.e.id).join() + (mk ? '|nm' + state.nmk.i : '') + (fk ? '|ft' + state.fest.id : '');
    if (key !== this._evKey) {
      this._evKey = key;
      box.innerHTML = list.map(({ e }) => { const def = FIELD_EVENTS[e.k]; return `<div class="hq ev" data-e="${e.id}"><b><i>${mark('e_' + e.k)}</i>${def.name} <small>Lv.${e.lv}</small></b><s></s><div></div><p class="bar"><i></i></p><em></em></div>`; }).join('') + (mk ? `<div class="hq ev nm" data-e="nm"><b><i>${mark('wisp')}</i>도깨비 장</b><s></s><div></div><p class="bar"><i></i></p><em></em></div>` : '') + (fk ? `<div class="hq ev ft" data-e="ft" style="--fc:${FESTS[state.fest.id].c}"><b><i>${mark(FESTS[state.fest.id].ic)}</i>${FESTS[state.fest.id].name} 잔치</b><s></s><div></div></div>` : '');
    }
    if (fk) { const n = leftToday(state.ft, state.fest.id, now), el = box.lastChild; el.children[1].textContent = `복 ${n}`; el.children[2].textContent = `${fd < 1000 ? Math.round(fd) + 'm · ' : ''}오늘 받을 복 ${n}가지`; }
    if (mk) { const el = box.children[list.length], left = Math.max(0, state.nmk.until - now); el.children[1].textContent = mmss(Math.ceil(left / 1000)); el.children[2].textContent = nm < 1000 ? `${this.game.nm.spot.name}, ${Math.round(nm)}m` : this.game.nm.spot.name; el.children[3].firstChild.style.width = Math.min(100, left / 4800) + '%'; el.children[4].textContent = mmss(Math.ceil(left / 1000)); }
    list.forEach(({ e, d }, i) => {
      const el = box.children[i];
      const left = mmss(Math.ceil((e.until - now) / 1000)); el.classList.toggle('near', d < 60);
      el.children[1].textContent = `${Math.round(d)}m · ${left}`; el.children[2].textContent = d < 60 ? FIELD_EVENTS[e.k].goal : `${Math.round(d)}m 떨어진 곳`;
      el.children[3].firstChild.style.width = e.v + '%';
      el.children[4].textContent = left;
    });
    this.todo.fit();
  }

  // ---------------------------------------------------------- 산군의 시련
  onTrial(m) {
    const r = state.run;
    if (m.s === 'in') { this.setInteract(null); this.setLeftTab(this.leftTab); this.hideDeath(); }
    else if (m.s === 'end') {
      this.setLeftTab(this.leftTab); this.hideDeath(); this.refreshEvents();
      this.q('.hud-pick').classList.add('hidden');
      openPanel('trialEnd', m);
    } else if (m.s === 'wait') this.toast(`파티원 ${m.n}명의 대답을 기다립니다. (최대 ${m.sec}초)`);
    else if (m.s === 'floor' && r) this.center(`${m.f}층`, m.boss ? `${MONSTERS[m.boss].name}의 환영이 나타납니다!` : `요괴 레벨 ${m.lv}`, m.boss ? 'red' : '');
    else if (m.s === 'clear') { this.hideDeath(); this.center('돌파!', `${m.f}층을 넘었습니다`, 'gold'); }
    else if (m.s === 'time') this.center('시간 끝', '제한 시간이 지났습니다', 'red');
    else if (m.s === 'down') this.showDeath(m.left);
    if (r || m.s === 'end') { this.refreshRun(); this.refreshPick(m); this.refreshRide(); }
  }
  refreshRun() {
    const r = state.run?.pro || state.run?.bimu ? null : state.run, box = this.q('.hud-run');
    this.el.classList.toggle('in-run', !!r);
    box.classList.toggle('hidden', !r);
    if (!r) return;
    if (r.d) { this._drawDun(r, box); return; }
    if (r.gv) { this.game.vil.hud.box(r, box); this._tickRun(); return; }
    if (r.gg) { this.game.gogae.hud.draw(r, box, this._boonRow(r)); this._tickRun(); return; }
    if (r.gwi) { this.game.gwimun.draw(r, box); this._tickRun(); return; }
    if (r.hunt) {
      if (box.dataset.k !== 'hunt') { box.dataset.k = 'hunt'; box.style.removeProperty('--rc'); box.innerHTML = '<div class="run-top"><b></b><span class="run-time"></span><button class="run-quit">나가기</button></div><button class="run-rules"></button><div class="run-live"></div>'; }
      box.querySelector('b').textContent = `${depthName(r.depth)} 깊이`;
      box.children[1].innerHTML = r.rules.map((k) => `<i style="color:${RULES[k].c}">${mark('r_' + k)}</i>`).join('') + `<span>${r.rules.length > 1 ? '꿈의 규칙' : RULES[r.rules[0]].name}</span>`;
      box.children[2].innerHTML = r.phase === 'over' ? '' : `남은 넋 ${'<i></i>'.repeat(Math.max(0, r.lives))}${r.lives ? '' : '<u>없음</u>'}`;
      this._tickRun(); return;
    }
    if (r.awk) {
      if (box.dataset.k !== 'awk') { box.dataset.k = 'awk'; box.style.removeProperty('--rc'); box.innerHTML = '<div class="run-top"><b></b><span class="run-time"></span><button class="run-quit">나가기</button></div><div class="run-what"></div><div class="run-sub"></div>'; }
      box.querySelector('b').textContent = '그림자 겨루기';
      box.children[1].textContent = r.phase === 'ready' ? '제단 위에 그림자가 일어섭니다' : r.phase === 'won' ? '그림자를 넘어섰습니다' : r.phase === 'time' ? '그림자가 흩어집니다' : '나의 그림자를 쓰러뜨리세요';
      box.children[2].textContent = r.phase === 'fight' ? (r.seize || state.me.awk?.on ? '바꾸기 단추로 무기를 바꿔 쥐며 싸우세요' : '그림자가 기울면 둘째 무기를 빼앗을 수 있습니다') : '';
      this._tickRun();
      return;
    }
    if (r.eosa) {
      if (box.dataset.k !== 'eosa') { box.dataset.k = 'eosa'; box.style.removeProperty('--rc'); box.innerHTML = '<div class="run-top"><b></b><span class="run-time"></span><button class="run-quit">나가기</button></div><div class="run-what"></div>'; }
      box.querySelector('b').textContent = '암행어사 출두';
      box.children[1].textContent = r.phase === 'ready' ? '산적들이 몰려옵니다' : r.phase === 'won' ? '산적을 모두 잡았습니다' : r.phase === 'time' ? '산적이 달아났습니다' : `남은 산적 ${r.left}`;
      this._tickRun(); return;
    }
    if (box.dataset.k === 'eosa' || box.dataset.k === 'dun' || box.dataset.k === 'awk' || box.dataset.k === 'hunt' || box.dataset.k === 'gg' || box.dataset.k === 'gwi' || box.dataset.k === 'gv') { box.innerHTML = ''; box.dataset.k = ''; box.style.removeProperty('--rc'); }
    if (!box.firstChild) box.innerHTML = '<div class="run-top"><b></b><span class="run-time"></span><button class="run-quit">나가기</button></div><div class="run-what"></div><div class="run-boons"></div>';
    const what = r.phase === 'pick' ? (r.ch ? '가호를 고르세요' : r.wait ? `${r.wait}명이 가호를 고르는 중` : '잠시 숨을 고릅니다') : r.phase === 'ready' ? '곧 요괴가 몰려옵니다' : r.boss ? `${MONSTERS[r.boss].name}의 환영` : `남은 요괴 ${r.left}${r.ws > 1 ? ` · ${r.w}/${r.ws}물결` : ''}`;
    box.querySelector('b').textContent = r.f + '층';
    box.children[1].textContent = what;
    box.children[2].innerHTML = this._boonRow(r);
    this._tickRun();
  }
  _boonRow(r) { return Object.entries(r.boons || {}).map(([id, n]) => `<span class="${BOONS[id].rare ? 'rare' : ''}">${mark('b_' + id)}${n > 1 ? `<i>${n}</i>` : ''}</span>`).join(''); }
  _tickRun() {
    const r = state.run;
    if (!r) return;
    if (r.d) { this._tickDun(r); return; }
    if (r.gv) { const el = this.q('.hud-run .run-time'); if (el) el.textContent = this.game.vil.hud.time(r); return; }
    const at = r.phase === 'fight' ? r.until : r.phase === 'ready' ? r.at : 0, el = this.q('.hud-run').querySelector('.run-time');
    const left = at ? Math.max(0, Math.ceil((at - serverNow()) / 1000)) : 0;
    if (el) { el.textContent = at ? mmss(left) : ''; el.classList.toggle('hurry', r.phase === 'fight' && left <= 15); }
    const pk = this.q('.hud-pick');
    if (r.ch && !pk.classList.contains('hidden')) pk.querySelector('.pk-time').textContent = Math.max(0, Math.ceil((r.until - serverNow()) / 1000));
  }
  onGogae(m) {
    if (m.s === 'wait') this.toast(`파티원 ${m.n}명의 대답을 기다립니다. (최대 ${m.sec}초)`);
    if (m.s === 'rec' || m.s === 'board' || m.s === 'req') { this.refreshDots(); return; }
    if (m.s === 'in' || m.s === 'end') { this.setLeftTab(this.leftTab); this.refreshPick(); }
    this.refreshRun(); if (m.s === 'toll' || m.s === 'go' || m.s === 'pass') this.refreshPick(m);
  }
  onGwi(m) {
    if (m.s === 'wait') this.toast(`파티원 ${m.n}명의 대답을 기다립니다. (최대 ${m.sec}초)`);
    if (['rec', 'board', 'req', 'wait', 'carved'].includes(m.s)) { this.refreshDots(); return; }
    if (m.s === 'in' || m.s === 'end') { this.setInteract(null); this.setLeftTab(this.leftTab); this.hideDeath(); this.refreshRide(); if (m.s === 'end') this.refreshEvents(); }
    if (m.s === 'fall' && m.id === state.me.id && state.me.dead) this.showDeath();
    if (m.s !== 'flame' && m.s !== 'gone') this.refreshRun();
  }
  onHunt(m) {
    if (m.s === 'wait') this.toast(`파티원 ${m.n}명의 대답을 기다립니다. (최대 ${m.sec}초)`);
    if (state.run?.hunt && ['go', 'fall', 'won', 'lost'].includes(m.s)) this.refreshRun();
    if (m.s === 'fall' && m.id !== state.me?.id && m.at) this.toast(`${this.game.ents.get(m.id)?.name || '동료'} 님이 쓰러졌습니다. 남은 넋 ${m.lives}개`, 'warn');
    if (m.s !== 'ring' && m.s !== 'sing') this.refreshDots();
  }
  onInsight(m) {
    this.center('깨달음', `${m.ins.n}점째 · 여섯 갈래 길에 놓아 보세요`, 'gold'); this.toast('깨달음을 하나 얻었습니다. 눌러서 길을 고르세요', 'good', false, () => openPanel('skills', 'insight'));
  }
  refreshPick(m) {
    const r = state.run, el = this.q('.hud-pick');
    this.el.classList.toggle('picking', !!r?.ch);
    if (!r?.ch) { el.classList.add('hidden'); return; }
    if (m?.s !== 'pick') return;
    this.game.input.reset(); this.game.player.attackHeld = false;
    el.classList.remove('hidden');
    el.innerHTML = `<div class="pk-head"><b>${r.gg ? '밤길의 가호' : '산군의 가호'}</b><span>${r.picks > 1 ? `${r.picks}개 더 고를 수 있습니다` : '하나를 고르세요'} · <em class="pk-time"></em>초</span></div><div class="pk-row">${r.ch.map((id, i) => {
      const b = BOONS[id], n = r.boons[id] || 0;
      return `<button class="pk${b.rare ? ' rare' : ''}" data-b="${id}" style="--i:${i}"><i>${mark('b_' + id)}</i><b>${b.name}</b><p>${b.desc}</p><small>${b.max > 1 ? '●'.repeat(n) + '<u>●</u>' + '○'.repeat(Math.max(0, b.max - n - 1)) : '한 번만'}</small></button>`;
    }).join('')}</div>`;
    this._tickRun();
  }

  // ---------------------------------------------------------- 임무 현장(길동무, 뒤밟기, 지키기, 봉화 …)
  onScene(m) {
    const { sfx, player } = this.game;
    if (m.s === 'boss') return;
    if (m.s === 'line') { if (m.txt) this.bossLine(m.txt); sfx.play(m.bad ? 'alarm' : 'ok'); return; }
    if (m.s === 'ask') { this.game.input.reset(); player.attackHeld = false; openPanel('riddle', m); return; }
    if (m.s === 'end') { this._eye = 0; if (m.ok) { sfx.play('clear'); const q = QUEST_BY_ID[m.id], o = q?.obj.findLast((x, i) => (state.quests.active?.[m.id]?.[i] || 0) >= x.n); if (o) this.toast(`${objectiveLabel(o)} 완료`, 'good', true); } }
    this.refreshScene();
  }
  refreshScene() {
    const el = this.q('.hud-scene'), on = (m) => { const q = QUEST_BY_ID[m.id], p = state.quests?.active?.[m.id]; return !!q && !!p && q.obj[currentObj(q, p)]?.type === m.k; };      // 이미 마친 임무의 표시는 남기지 않는다
    const show = (m) => on(m) && (m.v !== undefined || m.hp !== undefined || m.until || m.eye !== undefined);
    const m = state.run ? null : [...state.scenes.values()].find(show);
    el.classList.toggle('hidden', !m);
    if (!m) return;
    const [eye, top, v, hp] = el.children;
    el.dataset.k = m.k; el.classList.toggle('foe', !!m.foe);
    top.firstChild.textContent = m.txt || '';
    const left = m.until ? Math.max(0, Math.ceil((m.until - serverNow()) / 1000)) : 0;
    top.lastChild.textContent = m.until ? mmss(left) : m.sub || ''; top.lastChild.classList.toggle('hurry', !!m.until && left <= 8 && m.k === 'track');
    v.classList.toggle('hidden', m.v === undefined); v.firstChild.style.width = (m.v || 0) + '%'; v.classList.toggle('hot', m.k === 'tail' && m.v >= 60);
    hp.classList.toggle('hidden', m.hp === undefined); hp.firstChild.style.width = (m.hp || 0) + '%'; hp.classList.toggle('hot', m.hp < 35);
    eye.classList.toggle('hidden', m.eye === undefined); eye.dataset.s = m.eye || 0;
    if (m.eye !== undefined && m.eye !== this._eye) { if (m.eye) this.game.sfx.play(m.eye === 2 ? 'alarm' : 'ui'); this._eye = m.eye; }
  }

  // ---------------------------------------------------------- 그림자 겨루기와 각성
  onAwk(m) {
    const me = state.me, w = AWAKEN[me.classId], run = state.run;
    if (m.s === 'in') { this.setInteract(null); this.setLeftTab(this.leftTab); this.hideDeath(); }
    else if (m.s === 'go') this.center('나의 그림자', '나와 똑같이 움직이는 상대입니다', 'red');
    else if (m.s === 'seize') { if (!me.awk?.on) { this.center(`${josa(w.wname, '을')} 빼앗았습니다`, '바꾸기 단추를 눌러 쥐어 보세요', 'gold'); this.tip('무기 바꾸기', '싸우다가 바꾸기 단추를 누르면 무기를 바꿔 쥐며 벱니다. 바꾼 뒤 3초 동안 기술이 더 아픕니다.', 9000); } }
    else if (m.s === 'won') { this.hideDeath(); this.center('그림자를 넘어섰다', `${m.sec}초 만에 이겼습니다`, 'gold'); }
    else if (m.s === 'time') this.center('시간 끝', '그림자가 흩어졌습니다', 'red');
    else if (m.s === 'down') this.showDeath();
    else if (m.s === 'on') { this.center(`각성 · ${w.wname}`, '이제 언제든 무기를 바꿔 쥘 수 있습니다', 'gold'); this.tip(w.wname, w.say, 9000); }
    else if (m.s === 'end') {
      this.setLeftTab(this.leftTab); this.hideDeath(); this.refreshEvents();
      if (m.why === 'win') this.toast(m.rec ? `새 기록! ${m.sec}초` : `그림자 겨루기 ${m.sec}초`, 'good', true);
      else if (m.why !== 'quit') this.toast('무당 연화에게 말을 걸면 언제든 다시 겨룰 수 있습니다.');
    }
    this.refreshKit();
    if (run || m.s === 'end') { this.refreshRun(); this.refreshRide(); }
  }

  // ---------------------------------------------------------- 던전
  onDun(m) {
    const r = state.run;
    if (m.s === 'wait') this.toast(`파티원 ${m.n}명의 대답을 기다립니다. (최대 ${m.sec}초)`);
    else if (m.s === 'in') { this.setInteract(null); this.setLeftTab(this.leftTab); this.hideDeath(); }
    else if (m.s === 'end') { this.setCarry(null); this.setLeftTab(this.leftTab); this.hideDeath(); this.refreshEvents(); openPanel('dungeonEnd', m); }
    else if (m.s === 'open') { this.hideDeath(); if (m.txt) this.center('길이 열렸다', m.txt, 'gold'); }
    else if (m.s === 'read') { this.bossLine(`“${m.txt}”`); this.game.sfx.play('ok'); }
    else if (m.s === 'line') this.bossLine(m.txt);
    else if (m.s === 'down') this.showDeath();
    else if (m.s === 'won') { this.hideDeath(); this.center(r?.d.name || '', `${mmss(m.sec)} 만에 깼습니다!`, 'gold'); }
    if (r || m.s === 'end') { this.refreshRun(); this.refreshRide(); }
    this.refreshDots();
  }
  _drawDun(r, box) {
    if (box.dataset.k !== 'dun') { box.dataset.k = 'dun'; box.innerHTML = '<div class="run-top"><b></b><span class="run-time"></span><button class="run-quit">나가기</button></div><div class="run-steps"></div><div class="run-what"></div><div class="run-bar hidden"></div><div class="run-sub"></div><div class="run-live"></div>'; }
    const g = r.goal || {}, [top, steps, what, bar, sub, live] = box.children, n = r.d.steps;
    box.style.setProperty('--rc', r.d.color);
    top.firstChild.textContent = r.hard === 2 ? `악몽 · ${r.d.name}` : r.d.name;
    steps.innerHTML = Array.from({ length: n }, (_, i) => `<i class="${r.won || i < r.step ? 'done' : i === r.step ? 'on' : ''}${i === n - 1 ? ' boss' : ''}"></i>`).join('');
    what.innerHTML = esc(g.txt || '') + (g.of ? ` <em>${g.n}/${g.of}</em>` : '');
    bar.classList.toggle('hidden', g.bar === undefined || !!r.won); if (g.bar !== undefined) { if (!bar.firstChild || bar.dataset.n !== String(g.marks?.length || 0)) { bar.dataset.n = g.marks?.length || 0; bar.innerHTML = '<i></i>' + (g.marks || []).map((x) => `<u style="left:${x * 100}%"></u>`).join(''); } bar.firstChild.style.width = Math.min(100, g.bar * 100) + '%'; }
    sub.textContent = g.sub || ''; sub.classList.toggle('hidden', !g.sub);
    live.innerHTML = r.won ? '' : `${Object.keys(r.cu || {}).map((id) => `<em class="run-cu">${CURSES[id].name}</em>`).join('')}남은 넋 ${'<i></i>'.repeat(Math.max(0, r.lives))}${r.lives ? '' : '<u>없음</u>'}`;
    this._tickDun(r);
  }
  _tickDun(r) {
    const el = this.q('.hud-run').querySelector('.run-time'), g = r.goal, at = g?.until || (r.won ? 0 : r.end);
    if (!el) return;
    const left = Math.max(0, Math.ceil((at - serverNow()) / 1000));
    el.textContent = at ? mmss(left) : ''; el.classList.toggle('hurry', !!at && !g?.until && left <= 60);
  }
  // 우두머리가 나타날 때 이름을 크게 새긴다
  bossCut(def) { this.center(def.name, '우두머리가 나타났습니다', 'red'); }
  // 들고 있는 짐과 남은 시간
  setCarry(c) {
    const el = this.q('.hud-carry');
    clearInterval(this._carryT);
    el.classList.toggle('hidden', !c);
    if (!c) return;
    const name = { ember: '불씨', pack: '짐', letter: '밀서' }[c.k] || '짐', end = performance.now() + c.dur * 1000;
    el.children[1].textContent = name; el.dataset.k = c.k;
    const tick = () => { const s = Math.max(0, (end - performance.now()) / 1000); el.children[2].textContent = s.toFixed(1); el.classList.toggle('hurry', s < 4); el.firstChild.style.transform = `scaleX(${Math.min(1, s / c.dur)})`; };
    tick(); this._carryT = setInterval(tick, 100);
  }

  // ---------------------------------------------------------- 전투 연출
  // 필살기: 큰 표식이 화면을 가른다
  ultCut(action, pal) {
    const el = this.q('.hud-cut');
    el.innerHTML = `<div class="cut" style="--c:${pal.main};--e:${pal.edge}"><i></i><b>${mark(action.id)}</b><span>${esc(action.name)}</span></div>`;
    clearTimeout(this._cutT);
    this._cutT = setTimeout(() => { el.innerHTML = ''; }, 1000);
  }
  // 우두머리의 외침
  bossLine(text) {
    const el = this.q('.hud-line');
    el.textContent = text;
    el.classList.remove('hidden'); el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
    clearTimeout(this._lineT);
    this._lineT = setTimeout(() => el.classList.add('hidden'), 3800);
    this.sysLine(text);
  }
  endCombo() { this.comboN = 0; this.q('.hud-combo').classList.add('hidden'); }
  combo() {
    this.comboN++; this.comboT = 2.6;
    if (this.comboN < 5) return;
    const el = this.q('.hud-combo');
    el.classList.remove('hidden');
    el.classList.toggle('hot', this.comboN >= 30);
    const b = el.firstChild;
    b.textContent = this.comboN;
    b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
  }
  onBoss(m) {
    const def = MONSTERS[m.m];
    if (!def) return;
    if (m.s === 'up') { this.sysLine(`${josa(def.name, '이')} 나타났습니다.`); if (state.me.lv >= def.lv - 4) this.toast(`${josa(def.name, '이')} 나타났습니다!`, 'warn', true); }
    else this.sysLine(`${(m.by || []).join(', ') || '누군가'}님이 ${josa(def.name, '을')} 쓰러뜨렸습니다.`);
  }
  // 채팅 창에만 남기는 소식
  sysLine(text) { this.onChat({ sys: true, text }); }
  onNotice(text) {
    const el = this.q('.hud-notice');
    el.innerHTML = `${uiIcon('bell')}<span>${esc(text)}</span>`;
    el.classList.remove('hidden');
    clearTimeout(this._noticeT);
    this._noticeT = setTimeout(() => el.classList.add('hidden'), 12000);
    this.sysLine('[공지] ' + text);
  }
  // 누군가 범을 깨웠다(강화 +12 이상): 모두에게 가는 소식
  onHerald(m) {
    const w = wakeOf(m.e); if (!w || !ITEMS[m.g]) return; const el = h('div', { class: 'hud-herald', style: { '--c': w.c } }, h('i', { html: itemIcon(m.g) }), h('span', null, h('b', null, m.n), ' 님의 ', h('b', { class: 'w' }, `${w.name} ${ITEMS[m.g].name}`), h('small', null, `+${m.e} · 범이 깨어났습니다`)));
    this.lane(() => { this.el.append(el); setTimeout(() => el.remove(), 6000); }, 6); this.sysLine(`${m.n} 님이 「${w.name}」 ${josa(ITEMS[m.g].name, '을')} 깨웠습니다 (+${m.e})`);
  }
  onNav(n) {
    const el = this.q('.hud-nav');
    el.classList.toggle('hidden', !n); this.q('.emo-btn')?.classList.toggle('under', !!n);
    if (!n) return;
    const P = n.pick;
    el.querySelector('b').textContent = P?.foe ? '덤비는 요괴부터 물리칩니다' : P?.back ? `${n.label} 돋기를 기다리는 중` : n.waiting ? `${n.label} 캐는 중` : n.label;
    const c = this.game.chuk?.view(), b = el.querySelector('.nav-chuk'); b.classList.toggle('hidden', !c); el.classList.toggle('wide', !!c);
    if (c) { b.classList.toggle('lack', c.have < c.cost); b.lastChild.textContent = c.sec ? `${c.sec}초 뒤` : `축지 ${c.have < c.cost ? c.have + '/' : ''}${c.cost}`; }
    el.querySelector('em').textContent = [P && !P.foe && (P.got || P.n) ? P.got + (P.n ? '/' + P.n : '개') : '', P?.back ? P.back + '초' : n.waiting || P?.foe ? '' : n.dist >= 1 ? Math.round(n.dist) + 'm' : ''].filter(Boolean).join(' · ');
  }

  onZone(a) {
    if (!a || state.run?.pro) return;
    if (state.run?.gwi) { this.q('.map-zone').textContent = `귀문 ${state.run.k}단`; return; }
    if (state.run?.gg) { this.q('.map-zone').textContent = '끝없는 고개'; return; }
    if (state.run?.gv) { this.q('.map-zone').textContent = `${state.run.v.n} 마을`; return; }
    if (state.run?.hunt) a = { ...a, name: DREAMS[state.run.n].name };
    this.q('.map-zone').textContent = a.id === 'home' && state.room && !mineRoom() ? `${state.room.n}의 집` : a.name;
    if (a.id === 'home' || state.run?.hunt || state.run?.eosa) return;           // 들고 날 때 따로 알린다
    // 경계를 오갈 때 같은 지역 배너가 되풀이되지 않게 한다
    const now = performance.now();
    this._zoneSeen ||= {};
    if (now - (this._zoneSeen[a.name] || -1e9) < 90000) return;
    this._zoneSeen[a.name] = now;
    const el = this.q('.hud-zone');
    const sub = a.kind === 'town' ? '안전 지역' : a.kind === 'trial' ? (state.run?.awk ? '나의 그림자가 기다리는 곳' : '층을 넘어 가호를 모으세요') : a.kind === 'dun' ? (state.run?.hard ? MODES[state.run.hard] : state.run?.d?.shape || '') : a.calm ? '쉬어 가는 곳' : a.lv ? `권장 레벨 ${a.lv[0]}${a.lv[1] > a.lv[0] ? '~' + a.lv[1] : ''}` : '';
    this.lane(() => { el.innerHTML = `<b>${esc(a.name)}</b><span>${sub}</span>`; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); }, 2.6, 5);
  }

  setInteract(it) {
    const b = this.q('.act.interact');
    b.classList.toggle('hidden', !it);
    if (!it) return;
    b.querySelector('.itc').innerHTML = hasUiIcon(it.icon) ? uiIcon(it.icon) : mark(it.icon);
    b.querySelector('em').textContent = it.label;
    b.classList.toggle('hot', !!it.hot);
  }

  onFishing(f) {
    const el = this.q('.hud-fish');
    clearTimeout(this._fishT);
    if (!f) { el.classList.add('hidden'); return; }
    el.classList.remove('hidden', 'bite', 'good', 'bad');
    const text = el.querySelector('.fish-text');
    if (f.state === 'wait') text.textContent = '입질을 기다리는 중…';
    else if (f.state === 'bite') { el.classList.add('bite'); text.textContent = '입질! 지금 당기세요!'; }
    else if (f.state === 'catch') {
      const def = ITEMS[f.item];
      el.classList.add('good');
      text.innerHTML = `${itemIcon(f.item)}${josa(def?.name, '을')} 낚았습니다!`;
      this._fishT = setTimeout(() => el.classList.add('hidden'), 1800);
    } else {
      el.classList.add('bad');
      text.textContent = f.why || '놓쳤습니다…';
      this._fishT = setTimeout(() => el.classList.add('hidden'), 1500);
    }
  }

  onDuel(m) {
    const bar = this.q('.hud-duel');
    if (m.s === 'start') {
      state.duel = { a: m.a, b: m.b, at: m.at };
      bar.classList.remove('hidden');
      const other = this.game.ents.get(m.a === state.me.id ? m.b : m.a);
      bar.querySelector('span').textContent = `결투: ${other?.name || '상대'}`;
      this.game.nav.stop();
      this.center('결투!', `${DUEL.countdown}초 뒤 시작합니다`, 'red');
      closePanels();
    } else if (m.s === 'end') {
      state.duel = null;
      bar.classList.add('hidden');
      const won = m.win === state.me.id;
      if (m.win || m.lose) this.center(won ? '승리!' : '패배…', DUEL_WHY[m.why]?.[won ? 0 : 1] || '', won ? 'gold' : '');
      else this.center('비겼습니다', DUEL_WHY[m.why]?.[2] || '');
      this.game.sfx.play(won ? 'levelup' : 'fail');
    } else if (m.s === 'decline') this.toast('상대가 결투를 거절했습니다.');
  }

  // left: 시련에서 아직 서 있는 동료 수
  showDeath(left = 0) {
    this.deathAt = serverNow() + DEATH.respawnDelay * 1000;
    const run = !!state.run;
    if (state.run?.gv) { this.q('.death-sub').textContent = '당산나무 아래에서 곧 다시 일어납니다'; this.q('.death-btn').classList.add('hidden'); this.q('.hud-death').classList.add('run'); this.q('.hud-death').classList.remove('hidden'); this.el.classList.add('dying'); return; }
    if (state.run?.gwi) { this._gwiRise(); this.q('.death-btn').classList.add('hidden'); this.q('.hud-death').classList.add('run'); this.q('.hud-death').classList.remove('hidden'); this.el.classList.add('dying'); return; }
    if (state.run?.hunt) {
      const r = state.run, rise = r.rise > serverNow(); if (rise) this.deathAt = r.rise;
      this.q('.death-sub').textContent = rise ? `넋이 ${r.lives}개 남았습니다. 곧 다시 일어납니다` : r.m.length > 1 ? '남은 넋이 없습니다. 동료가 꿈을 깨워 줄 때까지 기다립니다' : '남은 넋이 없습니다';
      this.q('.death-btn').classList.toggle('hidden', !rise); this.q('.hud-death').classList.add('run'); this.q('.hud-death').classList.remove('hidden'); this.el.classList.add('dying');
      return;
    }
    if (state.run?.d) {
      const n = state.run.lives, others = state.run.m.length > 1;
      this.q('.death-sub').textContent = n > 0 ? `넋이 ${n}개 남았습니다. 방 어귀에서 다시 일어납니다` : others ? '남은 넋이 없습니다. 동료가 이 방을 넘으면 다시 일어납니다' : '남은 넋이 없습니다';
      this.q('.death-btn').classList.remove('hidden'); this.q('.hud-death').classList.add('run');
      this.q('.hud-death').classList.remove('hidden'); this.el.classList.add('dying');
      return;
    }
    this.q('.death-sub').textContent = !run ? (this.game.jine.here ? '지네골 어귀에서 다시 일어나 이어 싸웁니다' : '가까운 마을에서 다시 일어납니다') : state.run.eosa ? '역졸들이 어사를 부축해 물러납니다' : state.run.awk ? '그림자가 물러납니다' : left ? (state.run.gg ? '동료가 이 고개를 넘으면 다시 일어납니다' : '동료가 이 층을 넘으면 다시 일어납니다') : state.run.gg ? '밤길이 여기서 끝났습니다' : '시련이 끝났습니다';
    this.q('.death-btn').classList.toggle('hidden', run && !left);
    this.q('.hud-death').classList.toggle('run', run);
    this.q('.hud-death').classList.remove('hidden'); this.el.classList.add('dying');
  }
  _gwiRise() { const s = Math.max(0, Math.ceil((state.run.rise - serverNow()) / 1000)); this.q('.death-sub').textContent = `${s ? `${s}초 뒤` : '곧'} 다시 일어납니다. 남은 시간이 ${GWI.fallCut}초 줄었습니다`; }
  // 쓰러진 자리에 남은 넋이 전할 말을 고른다
  _soulWords(s) {
    const box = this.q('.death-soul'); if (!state.me?.dead || state.run) return; let on = s.w; box.classList.remove('hidden');
    const draw = () => box.replaceChildren(h('small', null, '이 자리에 넋이 남습니다. 지나는 이에게 전할 말을 골라 두세요'), h('div', null, this._words.map((i) => h('button', { class: i === on ? 'on' : '', onclick: () => { on = i; net.send({ t: 'tr', a: 'words', w: i }); draw(); } }, WORDS[i]))));
    this._words = [0, ...WORDS.map((_, i) => i).slice(1).sort(() => Math.random() - 0.5).slice(0, 5)]; draw();
  }
  hideDeath() { this.q('.death-soul').classList.add('hidden'); this.q('.hud-death').classList.add('hidden'); this.el.classList.remove('dying'); }

  // ---------------------------------------------------------- 피해 숫자
  // (dx, dz): 때린 방향. 숫자가 그쪽으로 튀어 오른다
  damage(ent, amount, kind, dx = 0, dz = 0) {
    const cam = this.game.world.camera, now = performance.now();
    // 잇달아 뜨는 숫자가 겹치지 않게 자리를 번갈아 쓴다
    if (now - (ent.dnAt || 0) > 700) ent.dnI = 0;
    const i = ent.dnI = (ent.dnI || 0) + 1, slot = (i - 1) % 5;
    ent.dnAt = now;
    _v.set(ent.x, ent.y + (ent.hy || 0) + (ent.lift || 0) + ent.height * 0.82, ent.z).project(cam);
    if (_v.z > 1 || Math.abs(_v.x) > 1.1 || Math.abs(_v.y) > 1.1) return;
    let el = this.dmgPool.pop();
    if (!el) { el = document.createElement('div'); this.q('#dmg').appendChild(el); }
    el.className = 'dn ' + kind;
    el.textContent = DN_WORD[kind.split(' ')[0]] || (kind === 'heal' ? '+' + amount : String(amount));
    const side = dx * -Math.cos(this.game.cam.yaw) + dz * Math.sin(this.game.cam.yaw);      // 화면에서 튀는 쪽
    const H = window.innerHeight, x = (_v.x * 0.5 + 0.5) * window.innerWidth + ((slot % 2 ? 1 : -1) * Math.ceil(slot / 2) * 0.075 + (Math.random() - 0.5) * 0.02) * H;
    const y = (-_v.y * 0.5 + 0.5) * H - slot * 0.028 * H;
    el.style.left = Math.max(30, Math.min(window.innerWidth - 30, x)).toFixed(0) + 'px';
    el.style.top = Math.max(34, y).toFixed(0) + 'px';
    el.style.setProperty('--dx', (side * 0.07 * H + (slot % 2 ? 1 : -1) * 0.012 * H).toFixed(0) + 'px');
    setTimeout(() => { el.className = 'dn off'; this.dmgPool.push(el); }, 850);
  }
  _newSkill(lv) { if (lv === AWAKEN_LV && !state.me.awk?.on) return `무당 연화가 부릅니다. ${AWAKEN[state.me.classId].wname}의 길이 열리려 합니다`; const s = CLASSES[state.me.classId].skills.map((k) => SKILLS[k]).find((o) => o.lv === lv); return s ? `새 기술 ‘${s.name}’을 익혔습니다` : ''; }
  // 신명: 솜씨를 부릴 때마다 한 겹씩 쌓인다
  onSpirit(m) {
    const el = this.q('.hud-spirit'), was = this._spN || 0;
    this._spN = m.n;
    el.classList.toggle('hidden', !m.n);
    [...el.querySelectorAll('i')].forEach((e, i) => e.classList.toggle('on', i < m.n));
    el.querySelector('span').textContent = `벌이 +${Math.round(m.n * SPIRIT.xp * 100)}%`;
    el.classList.toggle('full', m.n >= SPIRIT.max);
    if (m.n > was) { el.classList.toggle('pa', !(this._sa = !this._sa)); el.classList.toggle('pb', this._sa); }
  }
  // 몬스터를 처음 만났을 때(종류마다 두 번) 버릇과 상대하는 법을 한 줄로 알려 준다
  habit(ent) {
    const def = ent.def, me = this.game.ents.me;
    if (!def?.habit || !me || Math.hypot(ent.x - me.x, ent.z - me.z) > 16) return;
    const now = performance.now(), seen = this._habits ||= loadMap('th_habit'), n = seen[ent.mid] || 0;
    if (n >= 2 || now < (this._habitAt || 0) || this._habitMid === ent.mid) return;
    this._habitMid = ent.mid; this._habitAt = now + 9000;
    seen[ent.mid] = n + 1; storeMap('th_habit', seen);
    this.tip(this._recOk(ent) ? `${def.name} · 권장 전투력 ${fmt(fitOf(ent.lv, ent.strong).rec)}` : def.name, def.habit, 7500);
  }
  // 권장 전투력을 말해 줄 상대인가. 시련처럼 세기를 따로 정하는 무대에서는 말하지 않는다
  _recOk(ent) { return !ent.ally && ent.mid !== 'gv_dummy' && (!state.run || !!this.game.dun?.run); }
  tip(title, text, ms = 7000) {
    const el = this.q('.hud-habit');
    el.innerHTML = `<b>${esc(title)}</b><span>${esc(text)}</span>`;
    el.classList.remove('hidden', 'out'); void el.offsetWidth; el.classList.add('in');
    clearTimeout(this._tipT);
    this._tipT = setTimeout(() => el.classList.add('hidden'), ms);
  }
  // 집중선: 끝장내는 한 방에 화면 가장자리로 쏠리는 빗살이 스친다
  focusLines(k = 0.6) {
    const now = performance.now();
    if (now - (this._focusAt || 0) < 500 || state.settings.shake === 0) return;
    this._focusAt = now;
    const el = this.q('.hud-focus');
    el.style.setProperty('--k', k);
    el.classList.toggle('fa', !(this._fa = !this._fa)); el.classList.toggle('fb', this._fa);
  }

  // ---------------------------------------------------------- 매 프레임
  update(dt) {
    const me = state.me;
    if (!me) return;
    const sta = Math.round((me.sta / STAMINA_MAX) * 200) / 2;
    if (sta !== this._sta) { this._sta = sta; this.q('.bar.sta i').style.width = sta + '%'; }

    // 재사용 대기 표시
    const now = serverNow();
    if (this._spN && now > (me.spiritUntil || 0)) this.onSpirit({ n: 0 });
    for (const b of this.skillBtns) {
      const def = skillDef(b.dataset.k);
      if (!def || me.lv < def.lv) continue;
      const left = ((state.cds[def.id] || 0) - now) / 1000;
      const cd = b._cdEl, txt = b._cdt;
      if (left > 0) {
        cd.style.setProperty('--p', Math.min(1, left / this.game.player.actionOf(def.id).cd));
        txt.textContent = left >= 1 ? Math.ceil(left) : left.toFixed(1);
        if (!b._cd) { cd.style.display = 'block'; b.classList.add('cooling'); b._cd = true; }
      } else if (b._cd !== false) { cd.style.display = 'none'; txt.textContent = ''; b.classList.remove('cooling'); b._cd = false; }
    }
    const pl = ((state.cds.potion || 0) - now) / 1000;
    if (pl > 0 || this._potCd) for (const b of this.potBtns) {
      const cd = b._cdEl;
      if (pl > 0) { cd.style.setProperty('--p', Math.min(1, pl / POTION_CD)); cd.style.display = 'block'; } else cd.style.display = 'none';
    }
    this._potCd = pl > 0;
    this._tickDash(now);
    this._tickSwap(now); this.dosul.tick();
    if (me.classId === 'mudang') this._tickGods();

    if (this.channel) {
      this.channel.t += dt;
      this.q('.hud-channel .bar i').style.width = Math.min(100, (this.channel.t / this.channel.dur) * 100) + '%';
    }

    if (this.comboN && (this.comboT -= dt) <= 0) this.endCombo();

    this.mapAcc += dt;
    if (this.mapAcc > 0.2) { this.mapAcc = 0; this.drawMinimap(); this._tickMates(); }
    this.slowAcc += dt;
    if (this.slowAcc > 0.5) {
      this.slowAcc = 0;
      this._tickBuffs(); this._tickLean(); this._tickLane();
      this._trackGoal();
      this._tickBoss();
      this._tickClock();
      this._tickRun(); this.refreshEvents(); this.refreshScene();
      this.q('.hud-net').classList.toggle('hidden', net.silence() < 6000);
      if (this.game.saving) this._tickSave();
      if (state.run?.gv && !this.q('.hud-death').classList.contains('hidden')) this.q('.death-sub').textContent = `당산나무 아래에서 ${Math.max(0, Math.ceil(((state.run.down || 0) - serverNow()) / 1000))}초 뒤 다시 일어납니다`;
      else if (state.run?.gwi) { if (!this.q('.hud-death').classList.contains('hidden')) this._gwiRise(); }
      else if (!this.q('.hud-death').classList.contains('hidden')) {
        const left = state.run && !state.run.d && !state.run.hunt ? 0 : Math.ceil((this.deathAt - serverNow()) / 1000);
        const btn = this.q('.death-btn');
        btn.textContent = state.run?.hunt ? (left > 0 ? `${left}초 뒤 일어납니다` : '일어나는 중') : state.run?.d ? (left > 0 ? `다시 일어서기 (${left})` : state.run.lives > 0 ? '다시 일어서기' : '나가기') : state.run ? (state.run.gg ? '돌아가기' : '시련 나가기') : left > 0 ? `부활 (${left})` : '부활';
        btn.classList.toggle('disabled', left > 0);
      }
      this.q('.hud-more').classList.toggle('hidden', this.q('.hud-more').classList.contains('hidden') || isPanelOpen());
    }
    if (this.bossEnt) {
      const b = this.bossEnt;
      const w = Math.max(0, (b.hp / b.mhp) * 100) + '%';
      this.q('.bar.boss i').style.width = w; this.q('.bar.boss b').style.width = w;
      const broken = (b.brokenUntil || 0) > this.game.ents.clock, po = this.q('.bar.poise');
      po.classList.toggle('broken', broken);
      po.firstChild.style.width = (broken ? 100 : b.poise || 0) + '%';
    }
  }

  // 첫 번째 임무가 있는 곳(미니맵 화살표)
  _trackGoal() {
    const id = this.q('.hud-quests').querySelector('.hq[data-q]')?.dataset.q;
    const r = state.run, me = state.me;
    if (r?.d) {      // 던전: 다음 방 쪽을 가리킨다
      const e = this.game.ents.me, q = e && this.game.dun.run?.goal(e); this.trackGoal = q ? { x: q.x, z: q.z } : null;
      return;
    }
    const g = id && questGoal(id); this.trackGoal = g && g.x !== undefined ? g : null;
  }

  _tickBoss() {
    const me = this.game.ents.me;
    let boss = null;
    if (me) for (const e of this.game.ents.map.values()) {
      if (!e.strong || e.dead || e.jn) continue;
      const d = Math.hypot(e.x - me.x, e.z - me.z);
      if (e.boss && d < 48 && (e.hp < e.mhp || d < 26)) { boss = e; break; }
      if (e.elite && d < 24 && e.hp < e.mhp && !boss) boss = e;      // 싸우는 정예도 큰 막대로
    }
    if (boss !== this.bossEnt) {
      this.bossEnt?.plate?.classList.remove('inbar');
      boss?.plate?.classList.add('inbar');      // 위에 큰 막대가 뜬 동안 머리 위 이름표는 겹치므로 숨긴다
      this.bossEnt = boss;
      this.q('.hud-boss').classList.toggle('hidden', !boss);
      if (boss) {
        this.q('.boss-name').innerHTML = boss.boss ? `${esc(boss.name)}${boss.def.title ? `<small>${esc(boss.def.title)}</small>` : ''}` : `${esc(boss.name)} <small>Lv.${boss.lv} 정예</small>`;
        if (this._recOk(boss)) { const r = fitOf(boss.lv, true); this.q('.boss-name').insertAdjacentHTML('beforeend', `<small class="pow-${r.fit}">권장 전투력 ${fmt(r.rec)}</small>`); }
        const g = boss.gap?.n ? boss.gap : null;      // 레벨이 많이 모자라면 왜 안 통하는지 알려 준다
        if (g) this.q('.boss-name').insertAdjacentHTML('beforeend', `<em>Lv.${boss.lv} 벅찬 상대 · 주는 피해 -${Math.round((1 - g.give) * 100)}% · 받는 피해 +${Math.round((g.take - 1) * 100)}%</em>`);
        if (g && boss.boss && this.gapSaid !== boss.id) { this.gapSaid = boss.id; this.sysLine(`${josa(boss.name, '은')} 레벨 ${boss.lv}입니다. 레벨 ${boss.lv - GAP.free}은 되어야 힘이 온전히 통합니다.`); }
        this.q('.hud-boss').classList.toggle('elite', !boss.boss);
        this.q('.ph-marks').innerHTML = (boss.def.phases || boss.def.marks || []).map((p) => `<u style="left:${p.at * 100}%"></u>`).join('');
      }
    }
  }

  // 곁에 있는 내 동료: 얼굴 둘레의 고리가 체력이다. 누르면 동료 창
  _tickMates() {
    const box = this.q('.hud-mates'), me = state.me, on = state.mates.on;
    const list = [...this.game.ents.crew].filter((e) => e.own === me.id).sort((a, b) => on.indexOf(a.mate) - on.indexOf(b.mate));
    const pet = this.game.pets.mine(), key = list.map((e) => e.mate + e.wantLook).join() + (pet ? '|' + pet.pet + pet.hue + (state.pets.own[pet.pet]?.xp > 0 ? petLv(state.pets.own[pet.pet].xp) : 1) : '');
    if (key !== this._mateKey) {
      this._mateKey = key;
      box.replaceChildren(...list.map((e) => { const b = document.createElement('button'); b.className = 'mt-chip'; b.dataset.m = e.mate; b.setAttribute('aria-label', e.name); b.append(matePic(e.mate), document.createElement('span')); return b; }));
      if (pet) { const b = document.createElement('button'); b.className = 'mt-chip pet'; b.dataset.pet = pet.pet; b.setAttribute('aria-label', '요괴첩'); const n = document.createElement('span'); n.textContent = petLv(state.pets.own[pet.pet]?.xp || 0); b.append(petPic(pet.pet, pet.hue), n); box.append(b); }
    }
    list.forEach((e, i) => {
      const b = box.children[i], v = e.dead ? 0 : Math.max(0, Math.min(1, e.hp / Math.max(1, e.mhp)));
      const down = e.dead ? (e.downAt ||= this.game.ents.clock) : (e.downAt = 0), left = down ? Math.max(1, Math.ceil(MATE.riseSec - (this.game.ents.clock - down))) : '';
      b.style.setProperty('--hp', Math.round(v * 100) + '%');
      b.classList.toggle('low', !e.dead && v < 0.35); b.classList.toggle('down', !!e.dead);
      if (b.lastChild.textContent !== String(left)) b.lastChild.textContent = left;
    });
  }
  // 전설 보물: 조각을 얻었을 때, 통째로 얻거나 만들었을 때, 키웠을 때
  onRelic(m) {
    this.refreshDots(); const g = m.got; if (!g) return; const R = RELICS[g.k], name = relicName(g.k, CLASSES[state.me.classId].weapon);
    if (g.n) { this.feed(`${itemIcon('bit_' + g.k)}<span style="color:${R.col[1]}">${R.bit}</span> +${g.n} <small>(${state.rel.f[g.k]}${state.rel.m[g.k] ? '' : ' / ' + R.need})</small>`, 'rare'); this.game.sfx.play('chime'); }
    if (g.full) setTimeout(() => { this.center(`${josa(R.bit, '을')} 다 모았습니다`, `이제 ‘${name}’ 보물을 만들 수 있습니다`, 'gold'); this.game.sfx.play('boon'); }, 1800);
    const it = g.made || (g.grew ? g.it : null) || (g.drop ? { id: relicId(g.k, CLASSES[state.me.classId].weapon), r: 4 } : null); if (!it) return;
    const me = this.game.ents.me, fx = this.game.fx; if (me) { fx.pillar(me.x, me.z, { color: R.col[1], rad: 1.5, height: 13, life: 1.8 }); fx.sigil(me.x, me.z, { rad: 3, color: R.col[1], life: 1.8 }); fx.glints(me.x, me.y + 1, me.z, { color: R.col[0], n: 22, rad: 1.4, life: 1.4, rise: 2.6 }); }
    this.game.sfx.play('fanfare');
    const show = () => { const q = this.game; if (q.mode !== 'play') return; if (state.me?.dead || q.tale.on || q.photo.on || q.dun.stage?.cine) setTimeout(show, 1500); else openPanel('relicNew', { k: g.k, it, grew: !!g.grew }); };
    setTimeout(show, g.drop ? 2200 : 250);
  }
  // 흑호의 그림자 범과 첫 범의 숨이 얼마나 모였는지
  _rxDraw() {
    const on = Object.values(state.eq || {}).map((x) => x && ITEMS[x.id]?.relic), el = this.q('.hud-rx'), tig = on.includes('tig'), heuk = on.includes('heuk'), X = state.rx;
    el.innerHTML = (tig ? `<div class="rx-tig${state.rx.tig >= 6 ? ' near' : ''}">${mark('tiger')}<span>${'<i class="on"></i>'.repeat(state.rx.tig)}${'<i></i>'.repeat(Math.max(0, 7 - state.rx.tig))}</span></div>` : '') + (heuk ? `<div class="rx-heuk${state.rx.heuk ? ' on' : ''}">${mark('fm_claw')}</div>` : '')
      + (on.includes('eod') ? `<div class="rx-eod${X.eod >= 12 ? ' full' : ''}">${mark('d_night')}<span><u style="width:${(X.eod / 12) * 100}%"></u></span></div>` : '') + (on.includes('sam') ? `<div class="rx-sam${X.sam >= 3 ? ' full' : ''}">${mark('sun')}<span>${'<i class="on"></i>'.repeat(X.sam)}${'<i></i>'.repeat(3 - X.sam)}</span></div>` : '');
  }
  // 동료가 생기고 정이 들 때
  onMate(k, m) {
    const d = MATES[m.m];
    if (!d) return;
    if (k === 'mateNew') { this.game.sfx.play('boon'); const show = () => { const g = this.game; if (g.mode !== 'play') return; if (state.me?.dead || g.tale.on || g.photo.on) setTimeout(show, 1500); else openPanel('mateNew', m.m); }; setTimeout(show, 900); return; }
    this._mateKey = '';
    this.center(BOND_NAMES[m.r - 1], `${josa(d.name, '과')} 정이 깊어졌습니다. ${BOND_GIVES[m.r - 1]}`, 'gold');
    this.game.sfx.play('boon');
    this.sysLine(`${josa(d.name, '과')} 정이 깊어졌습니다: ${BOND_NAMES[m.r - 1]}`);
  }
  // 싸우는 동안에는 꼭 필요한 것만 남긴다(설정의 '싸울 때 화면 비우기')
  _tickLean() {
    const g = this.game, me = g.ents.me, on = state.settings.lean !== false && !!me && !state.me.dead && !state.run && (!!state.auto || !!g.foughtAt && g.ents.clock - g.foughtAt < 5);
    if (on === this.lean) return; this.lean = on; this.el.classList.toggle('lean', on); if (on) this.dosul.hush(); this.todo.fit();
  }
  _tickClock() {
    const d = this.game.eosa.day ?? this.game.dayNow ?? state.day;
    const [icon, name] = d < 0.2 || d > 0.82 ? ['moon', '밤'] : d < 0.3 ? ['dawn', '새벽'] : d < 0.45 ? ['sun', '아침'] : d < 0.62 ? ['sun', '낮'] : d < 0.74 ? ['sun', '오후'] : ['sunset', '저녁'];
    const w = this.game.still ? 'still' : this.game.starry ? 'starry' : state.weather.k, [wi, wn] = w === 'rain' ? ['rain', '비 오는 '] : w === 'snow' ? ['snow', '눈 오는 '] : w === 'fog' ? ['fog', '안개 낀 '] : [icon, ''], all = this.game.starry ? '별이 지는 밤' : this.game.still ? '멈춘 저녁' : wn + name;
    if (this._clock !== all) { this._clock = all; this.q('.map-time').innerHTML = `${uiIcon(wi)}${all}`; }
  }

  // 던전에서는 지도 대신 방과 길을 그린다(한 판짜리 싸움터. 여러 방이 있는 곳은 dunrun.js)
  _mapRooms(ctx, R, k, me) {
    const { d } = state.run, X = (x) => R + (d.x + x - me.x) * k, Y = (z) => R + (d.z + z - me.z) * k, [a, b] = d.rooms;
    ctx.fillStyle = '#141b25'; ctx.fillRect(0, 0, R * 2, R * 2);
    for (const pass of [0, 1]) { const pad = pass ? 0 : 3; ctx.fillStyle = ctx.strokeStyle = pass ? '#7f8fa3' : '#dfe8f2'; ctx.lineWidth = DUNGEON.hall * 2 * k + pad; ctx.beginPath(); ctx.moveTo(X(a[0]), Y(a[1])); ctx.lineTo(X(b[0]), Y(b[1])); ctx.stroke(); for (const [x, z, r] of d.rooms) { ctx.beginPath(); ctx.arc(X(x), Y(z), r * k + pad / 2, 0, Math.PI * 2); ctx.fill(); } }
  }

  // 꿈속: 조각보 이불. 말려 들어온 만큼 작아진다
  _mapQuilt(ctx, R, k, me, S) {
    const x = R + (S.group.position.x - me.x) * k, y = R + (S.group.position.z - me.z) * k, r = S.radius(serverNow()) * k, C = S.C, n = 5 * k;
    ctx.fillStyle = S.D.sky[0]; ctx.fillRect(0, 0, R * 2, R * 2); ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
    for (let i = -4; i < 4; i++) for (let j = -4; j < 4; j++) { ctx.fillStyle = C[(i * 3 + j * 2 + 40) % C.length]; ctx.fillRect(x + i * n, y + j * n, n + 0.6, n + 0.6); }
    ctx.fillStyle = 'rgba(16, 10, 40, 0.5)'; ctx.fillRect(0, 0, R * 2, R * 2); ctx.restore(); ctx.strokeStyle = '#f8efdc'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  }
  drawMinimap() {
    const me = this.game.ents.me;
    if (!me) return;
    const ctx = this.mapCtx, S = this.mapCanvas.width, R = S / 2;
    const land = landAt(me.z), map = getMapCanvas(land);
    const dream = state.run?.hunt ? this.game.dream.scene : null, view = state.run?.d ? 48 : dream ? 27 : state.run?.gv ? 46 : 85;                               // 미니맵 반경(m)
    const ms = map.width;
    const [mx, my] = worldToMap(me.x, me.z, ms, land);
    const src = (view * 2 / land.size) * ms;
    ctx.save();
    ctx.clearRect(0, 0, S, S);
    ctx.beginPath(); ctx.arc(R, R, R - 1, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#27506a'; ctx.fillRect(0, 0, S, S);
    ctx.imageSmoothingEnabled = true;
    const k = R / view, dunR = state.run?.d;
    if (state.run?.gv) { ctx.drawImage(map, mx - src / 2, my - src / 2, src, src, 0, 0, S, S); this.game.vil.map(ctx, R, k, me); } else if (dunR) { if (this.game.dun.run) this.game.dun.run.map(ctx, R, k, me); else this._mapRooms(ctx, R, k, me); this.game.dun.titan?.map(ctx, R, k, me); } else if (dream) this._mapQuilt(ctx, R, k, me, dream); else ctx.drawImage(map, mx - src / 2, my - src / 2, src, src, 0, 0, S, S);
    const dot = (x, z, color, r) => {
      const px = R + (x - me.x) * k, py = R + (z - me.z) * k;
      if (Math.hypot(px - R, py - R) > R - 2) return;
      ctx.fillStyle = color; ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
    };
    const party = state.party?.m;
    // 가는 길
    const nav = this.game.nav;
    if (nav.goal && nav.path) {
      ctx.strokeStyle = 'rgba(255, 232, 150, 0.9)'; ctx.lineWidth = 2; ctx.setLineDash([4, 3]);
      ctx.beginPath(); ctx.moveTo(R, R);
      for (let i = nav.i; i < nav.path.length; i++) ctx.lineTo(R + (nav.path[i][0] - me.x) * k, R + (nav.path[i][1] - me.z) * k);
      ctx.stroke(); ctx.setLineDash([]);
    }
    const edge = (x, z, color, r) => {
      const dx = (x - me.x) * k, dy = (z - me.z) * k, d = Math.hypot(dx, dy);
      ctx.fillStyle = color; ctx.strokeStyle = '#10161f'; ctx.lineWidth = 1.2;
      ctx.save();
      ctx.beginPath();
      if (d < R - 6) { ctx.translate(R + dx, R + dy); ctx.arc(0, 0, r, 0, Math.PI * 2); }
      else { ctx.translate(R + (dx / d) * (R - 8), R + (dy / d) * (R - 8)); ctx.rotate(Math.atan2(dy, dx)); ctx.moveTo(6, 0); ctx.lineTo(-4, -5); ctx.lineTo(-4, 5); ctx.closePath(); }
      ctx.fill(); ctx.stroke(); ctx.restore();
    };
    for (const e of this.game.ents.map.values()) {
      if (e.isMe) continue;
      if (e.def?.ghost || e.def?.hollow || !e.deck !== !me.deck && (e.kind === 'm' || e.kind === 'o')) continue;
      if (e.kind === 'm') { if (!e.dead && !(e.st & (ST_STEALTH | ST_SHAM))) dot(e.x, e.z, e.tint ? HUES[e.tint].color : e.boss ? '#ff3b3b' : e.elite || e.def.flee ? '#ffb02a' : '#e2574a', e.boss ? 4.5 : e.tint ? 4.4 : e.elite ? 3.6 : 2.4); }
      else if (e.kind === 'p') dot(e.x, e.z, party && party.some((x) => x.id === e.id) ? '#7ef0a0' : '#6cc3ff', 3);
      else if (e.kind === 'e') { if (!e.dead && !e.ghost && e.mid !== 'van' && (!e.mate && !e.pet || e.own === state.me.id)) dot(e.x, e.z, e.pet ? '#ffc0d8' : '#7ef0a0', e.pet ? 2.2 : e.mate ? 2.8 : 3.6); }
      else if (e.kind === 'o') { if (e.usable) dot(e.x, e.z, '#ffd84a', 3); }
      else if (e.kind === 'h') dot(e.x, e.z, '#d9a066', 3);
      else if (e.kind === 'npc') dot(e.x, e.z, e.mark === 'ready' || e.mark === 'offer' ? '#ffd84a' : '#f3e6c0', e.mark === 'ready' || e.mark === 'offer' ? 3.6 : 2.6);
      else if (e.kind === 'n' && e.up) dot(e.x, e.z, e.def.kind === 'chest' ? '#ffd84a' : '#8be07a', e.def.kind === 'chest' ? 3.2 : 1.8);
    }
    if (party) for (const x of party) if (x.on && x.id !== me.id && !this.game.ents.get(x.id)) edge(x.x, x.z, '#7ef0a0', 3);
    // 다음 할 일이 있는 곳(미니맵 밖이면 가장자리에 화살표)
    let goal = nav.goal || this.trackGoal;
    if (goal && goal.x !== undefined && landAt(goal.z) !== land && !state.run) goal = NPC_BY_ID[ferryman(landNo(me.z), landNo(goal.z), state.quests.done || [])];      // 바다 건너면 뱃사공 쪽을 가리킨다
    if (goal && !dream && !state.run?.gv) edge(goal.x, goal.z, '#ffd23a', 4.5);
    if (!dream && this.game.nm.far() < 520) { const s = this.game.nm.spot; edge(s.x, s.z, '#5fe8f0', 5); }
    for (const q of this.game.caravan.map(ctx, R, k, me)) edge(...q);
    if (!dream && this.game.fest.far() < 520) edge(FEST.x, FEST.z, FESTS[state.fest.id].c, 5);
    for (const q of this.game.dun.run?.edges() || []) edge(...q);
    if (!state.run) for (const e of state.events.values()) if (Math.hypot(e.x - me.x, e.z - me.z) < 400) edge(e.x, e.z, '#ff9a3a', 5);
    // 내 위치와 방향
    ctx.translate(R, R);
    ctx.rotate(Math.PI - me.r);
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#10161f'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(5, 6); ctx.lineTo(0, 3); ctx.lineTo(-5, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
}

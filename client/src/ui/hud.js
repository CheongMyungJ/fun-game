// 전투 HUD: 상태 바, 스킬 버튼, 미니맵, 임무 추적, 알림, 채팅, 피해 숫자.
import { josa } from '@shared/josa.js';
import * as THREE from 'three';
import { CLASSES, SKILLS } from '@shared/classes.js';
import { ITEMS, RARITY } from '@shared/items.js';
import { QUESTS, QUEST_BY_ID, objectiveLabel } from '@shared/quests.js';
import { NPC_BY_ID, TOWNS } from '@shared/world.js';
import { xpToNext } from '@shared/formulas.js';
import { STAMINA_MAX, DEATH, DUEL, POTION_CD } from '@shared/constants.js';
import { MONSTERS } from '@shared/monsters.js';
import { dailyQuests } from '@shared/daily.js';
import { state, events, serverNow, countItem, load, store } from '../state.js';
import { net } from '../net.js';
import { openPanel, isPanelOpen, closePanels } from './panels.js';
import { getMapCanvas, worldToMap } from './mapimage.js';
import { esc } from '../entities.js';
import { uiIcon, itemIcon } from './icons.js';
import { questGoal } from '../nav.js';

const CLASS_GLYPH = { swordsman: '劍', archer: '弓', mage: '道', assassin: '影' };
const _v = new THREE.Vector3();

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
<div class="hud-left">
  <div class="hl-tabs hidden"><button data-tab="quest">임무</button><button data-tab="party">파티</button></div>
  <div class="hud-quests"></div>
  <div class="hud-party hidden"></div>
</div>
<div class="hud-zone"></div>
<div class="hud-boss hidden"><div class="boss-name"></div><div class="bar boss"><i></i></div></div>
<div class="hud-map">
  <canvas width="132" height="132"></canvas>
  <div class="map-zone"></div>
  <div class="map-time"></div>
</div>
<div class="hud-menu">
  <button data-panel="inventory">${uiIcon('bag')}가방</button>
  <button data-panel="quests">${uiIcon('scroll')}임무<i class="dot hidden"></i></button>
  <button class="menu-more">${uiIcon('menu')}메뉴</button>
</div>
<div class="hud-more hidden">
  <button data-panel="character">${uiIcon('person')}캐릭터</button>
  <button data-panel="skills">${uiIcon('swords')}무공</button>
  <button data-panel="life">${uiIcon('sprout')}생활</button>
  <button data-panel="map">${uiIcon('map')}지도</button>
  <button data-panel="people">${uiIcon('party')}사람들</button>
  <button class="menu-save">${uiIcon('moon')}절전</button>
  <button data-panel="settings">${uiIcon('gear')}설정</button>
</div>
<div class="hud-toasts"></div>
<div class="hud-feed"></div>
<div class="hud-center"></div>
<div class="hud-channel hidden"><span></span><div class="bar"><i></i></div></div>
<div class="hud-nav hidden"><span class="nav-ic">${uiIcon('walk')}</span><b></b><em></em><button class="nav-stop">멈춤</button></div>
<div class="hud-notice hidden"></div>
<div class="hud-fish hidden"><div class="fish-icon">${uiIcon('hook')}</div><div class="fish-text"></div></div>
<div id="dmg"></div>
<div class="hud-chat"><div class="chat-log"></div></div>
<button class="chat-btn">${uiIcon('chat')}<i class="dot hidden"></i></button>
<form class="chat-box hidden">
  <div class="cb-tabs"><button type="button" data-ch="all">전체</button><button type="button" data-ch="near">주변</button><button type="button" data-ch="party">파티</button><button type="button" data-ch="w">귓속말</button><span class="cb-gap"></span><button type="button" class="chat-close" aria-label="닫기">${uiIcon('close')}</button></div>
  <div class="cb-log scroll"></div>
  <div class="cb-line"><button type="button" class="cb-to hidden"></button><input type="text" maxlength="80" enterkeyhint="send" autocomplete="off"><button type="submit" class="btn small primary">보내기</button></div>
</form>
<div class="hud-actions">
  <button class="act attack"><span>攻</span></button>
  <button class="act skill s0" data-i="0"><span></span><i class="cd"></i><b class="cdt"></b></button>
  <button class="act skill s1" data-i="1"><span></span><i class="cd"></i><b class="cdt"></b></button>
  <button class="act skill s2" data-i="2"><span></span><i class="cd"></i><b class="cdt"></b></button>
  <button class="act skill s3" data-i="3"><span></span><i class="cd"></i><b class="cdt"></b></button>
  <button class="act dodge"><span>避</span></button>
  <button class="act pot pot-hp"><span>${itemIcon('pot_hp1')}</span><b></b><i class="cd"></i></button>
  <button class="act pot pot-mp"><span>${itemIcon('pot_mp1')}</span><b></b><i class="cd"></i></button>
  <button class="act interact hidden"><span class="itc"></span><em></em></button>
  <button class="act auto"><span>자동</span></button>
</div>
<div class="hud-xp"><i></i><span></span></div>
<div class="hud-death hidden"><div class="death-title">쓰러졌습니다</div><div class="death-sub">가까운 마을에서 다시 일어납니다</div><button class="btn primary death-btn">부활</button></div>
<div class="hud-duel hidden"><span></span><button class="btn small duel-quit">포기</button></div>
<div class="hud-net hidden">서버와 연결이 불안정합니다…</div>
<div class="hud-tut hidden">
  <div class="tut t-move"><b>이동</b>화면 왼쪽을 누른 채 끌기</div>
  <div class="tut t-cam"><b>시점</b>화면 오른쪽을 끌어 돌리기</div>
  <div class="tut t-quest"><b>임무 안내</b>누르면 그곳까지 알아서 걸어갑니다</div>
  <div class="tut t-auto"><b>자동</b>자동 사냥 켜기 · 끄기</div>
  <div class="tut t-atk"><b>攻 공격</b>누르고 있으면 연속 공격<br>한자 버튼은 무공 · <em>避</em>는 회피</div>
  <div class="tut-go">화면을 누르면 시작합니다</div>
</div>
<div class="hud-save hidden"><div class="sv-time"></div><div class="sv-name"></div><div class="bar hp"><i></i></div><div class="sv-info"></div><p>화면을 두 번 누르면 돌아갑니다</p></div>
`;

// 결투가 끝난 까닭: [이겼을 때, 졌을 때, 비겼을 때]
const DUEL_WHY = {
  ko: ['상대를 쓰러뜨렸습니다', '상대에게 쓰러졌습니다'], quit: ['상대가 물러났습니다', '결투에서 물러났습니다'], leave: ['상대가 떠났습니다', ''],
  death: ['상대가 쓰러졌습니다', '쓰러졌습니다'], timeout: ['시간이 다 되어 남은 체력으로 이겼습니다', '시간이 다 되어 남은 체력으로 졌습니다', '시간이 다 되었습니다'], far: ['', '', '서로 너무 멀어졌습니다'],
};

export class Hud {
  constructor(game) {
    this.game = game;
    const el = document.createElement('div');
    el.id = 'hud';
    el.innerHTML = HTML;
    game.uiRoot.appendChild(el);
    this.el = el;
    // HUD 뼈대는 처음 한 번만 만들어지므로 찾은 요소를 기억해 둔다
    const found = new Map();
    this.q = (s) => { let e = found.get(s); if (!e) { e = el.querySelector(s); if (e) found.set(s, e); } return e; };
    this.chat = { ch: 'all', to: '', log: [], unread: 0 };
    this.leftTab = 'quest';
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
    press(this.q('.act.attack'), () => { g.player.attackHeld = true; g.player.tryBasic(); }, () => { g.player.attackHeld = false; });
    for (const b of this.skillBtns) press(b, () => g.player.trySkillIndex(+b.dataset.i));
    press(this.q('.act.dodge'), () => g.player.tryDodge());
    press(this.q('.act.interact'), () => g.player.interact());
    press(this.q('.act.auto'), () => g.player.setAuto(!state.auto));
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
    press(this.q('.menu-more'), () => { this.q('.hud-more').classList.toggle('hidden'); g.sfx.play('ui'); });
    press(this.q('.hud-map'), () => { g.input.reset(); openPanel('map'); });
    press(this.q('.death-btn'), () => { if (serverNow() >= this.deathAt) net.send({ t: 'respawn' }); });
    press(this.q('.duel-quit'), () => net.send({ t: 'duelQuit' }));

    press(this.q('.nav-stop'), () => g.nav.stop());
    press(this.q('.menu-save'), () => { this.q('.hud-more').classList.add('hidden'); this.setSaving(true); });
    for (const b of this.q('.hl-tabs').children) press(b, () => this.setLeftTab(b.dataset.tab));
    // 임무를 누르면 그곳으로 간다
    this._tap(this.q('.hud-quests'), '.hq[data-q]', (it) => { g.sfx.play('ui'); if (!g.nav.toQuest(it.dataset.q)) this.toast('지금은 갈 곳이 없습니다.'); });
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
    press(this.q('.chat-btn'), () => this.openChat());
    box.addEventListener('pointerdown', (e) => e.stopPropagation());
    box.querySelector('.chat-close').addEventListener('click', this.closeChat);
    for (const b of box.querySelectorAll('[data-ch]')) b.addEventListener('click', () => { this.chat.ch = b.dataset.ch; this._drawChat(true); });
    this.q('.cb-to').addEventListener('click', () => { this.chat.to = ''; this._drawChat(); });
    log.addEventListener('click', (e) => {
      const n = e.target.closest('[data-n]')?.dataset.n;
      if (!n || n === state.me?.name) return;
      if (this.chat.ch === 'w') { this.chat.to = n; this._drawChat(); return; }
      this.closeChat();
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
    const tag = m.ch === 'near' ? '<i>주변</i>' : m.ch === 'party' ? '<i>파티</i>' : m.ch === 'w' ? '<i>귓속말</i>' : '';
    return `<div class="ct ch-${m.ch || 'all'}${m.gm ? ' gm' : ''}${small ? ' small' : ''}">${tag}${m.gm ? '<i class="g">운영자</i>' : ''}${who} <span>${esc(m.text)}</span></div>`;
  }

  // toEnd: 맨 아래로. 아니면 위쪽을 읽고 있을 때는 그 자리를 지킨다
  _drawChat(toEnd = false) {
    const { ch, to, log } = this.chat, box = this.q('.chat-box');
    if (box.classList.contains('hidden')) return;
    for (const b of box.querySelectorAll('[data-ch]')) b.classList.toggle('on', b.dataset.ch === ch);
    const rows = ch === 'all' ? log : log.filter((m) => m.ch === ch);
    const el = this.q('.cb-log'), at = el.scrollTop, stick = toEnd || at + el.clientHeight > el.scrollHeight - 24;
    el.innerHTML = rows.map((m) => this._chatRow(m)).join('') || `<div class="ct sys">${ch === 'w' ? '귓속말을 보내려면 전체 창에서 이름을 누르세요.' : ch === 'party' ? '파티원끼리 나누는 말이 여기에 보입니다.' : '아직 나눈 말이 없습니다.'}</div>`;
    el.scrollTop = stick ? el.scrollHeight : at;
    const t = this.q('.cb-to');
    t.classList.toggle('hidden', ch !== 'w' || !to);
    t.textContent = to ? `${to} ✕` : '';
    box.querySelector('input').placeholder = ch === 'w' ? (to ? '귓속말을 적으세요' : '받는 사람을 먼저 고르세요') : ch === 'party' ? '파티원에게 말하기' : ch === 'near' ? '주변 사람에게 말하기' : '모두에게 말하기';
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
    const min = Math.floor((Date.now() - f.at) / 60000), gold = me.gold - f.gold;
    this.q('.sv-info').textContent = `${min}분째 · 경험치 ${Math.floor((me.xp / xpToNext(me.lv)) * 1000) / 10}%${me.lv > f.lv ? ` · 레벨 +${me.lv - f.lv}` : ''}${gold > 0 ? ` · 엽전 +${gold}` : ''}`;
  }

  // ---------------------------------------------------------- 이벤트
  _bindEvents() {
    events.on('me', () => this.refreshMe());
    events.on('inv', () => { this.refreshPotions(); this.refreshQuests(); });
    events.on('daily', () => this.refreshDots());
    events.on('party', (m) => this.onParty(m));
    events.on('pst', () => this.refreshParty());
    events.on('boss', (m) => this.onBoss(m));
    events.on('notice', (m) => this.onNotice(m.text));
    events.on('nav', (n) => this.onNav(n));
    events.on('q', () => this.refreshQuests());
    events.on('buffs', () => this.refreshBuffs());
    events.on('sys', (m) => this.toast(m.text, m.kind));
    events.on('loot', (m) => this.onLoot(m));
    events.on('chat', (m) => this.onChat(m));
    events.on('interact', (it) => this.setInteract(it));
    events.on('auto', (on) => this.q('.act.auto').classList.toggle('on', !!on));
    events.on('zone', (a) => this.onZone(a));
    events.on('levelup', (m) => { this.center(`레벨 ${m.lv}`, '레벨이 올랐습니다!', 'gold'); this.refreshQuests(); });
    events.on('nosta', () => { const b = this.q('.bar.sta'); b.classList.remove('flash'); void b.offsetWidth; b.classList.add('flash'); });
    events.on('channel', (c) => {
      this.channel = c ? { ...c, t: 0 } : null;
      const el = this.q('.hud-channel');
      el.classList.toggle('hidden', !c);
      if (c) el.querySelector('span').textContent = c.label;
    });
    events.on('fishing', (f) => this.onFishing(f));
    events.on('duel', (m) => this.onDuel(m));
    events.on('craftOk', (m) => { this.game.sfx.play('ok'); this.feed(`${itemIcon(m.item)}${ITEMS[m.item]?.name || ''} 제작 완료`, 'good'); });
  }

  // 접속 직후 전체 갱신
  refreshAll(resumed = false) {
    const me = state.me, cls = CLASSES[me.classId];
    this.q('.st-glyph').textContent = CLASS_GLYPH[me.classId] || '';
    this.q('.st-badge').style.setProperty('--cls', cls.color);
    this.q('.st-name').textContent = me.name;
    this.skillBtns.forEach((b, i) => {
      const def = SKILLS[cls.skills[i]];
      b.querySelector('span').textContent = def.glyph;
      b.dataset.k = def.id;
      b._cd = false; b._cdt.textContent = ''; b._cdEl.style.display = 'none'; b.classList.remove('cooling');   // 앞 캐릭터의 재사용 표시 지우기
    });
    if (!resumed) { this.q('.chat-log').innerHTML = ''; this.chat.log = []; this.chat.unread = 0; this.q('.chat-btn .dot').classList.add('hidden'); this._zoneSeen = {}; }
    this.closeChat();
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
    this.refreshMe(); this.refreshPotions(); this.refreshQuests(); this.refreshBuffs();
    this.setInteract(null);
    if (me.dead) this.showDeath();
    this._maybeTutorial();
  }

  // 처음 접속했을 때 한 번만 조작법을 보여 준다
  _maybeTutorial() {
    const el = this.q('.hud-tut');
    const seen = !!load('th_tut');
    el.classList.toggle('hidden', seen);
    if (seen || el._bound) return;
    el._bound = true;
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      el.classList.add('hidden');
      store('th_tut', 1);
    });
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
    this.q('.bar.hp').classList.toggle('low', me.hp / me.mhp < 0.3);
    const need = xpToNext(me.lv);
    this.q('.hud-xp i').style.width = pct(me.xp, need);
    this.q('.hud-xp span').textContent = `경험치 ${Math.floor((me.xp / need) * 1000) / 10}%`;
    this.skillBtns.forEach((b) => {
      const def = SKILLS[b.dataset.k];
      if (!def) return;
      b.classList.toggle('locked', me.lv < def.lv);
      b.classList.toggle('nomp', me.lv >= def.lv && me.mp < def.mp);
      if (me.lv < def.lv) { b._cdt.textContent = `Lv${def.lv}`; b._cd = null; }   // null: 레벨이 올라 풀리면 update 가 글자를 지운다
    });
  }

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
    const act = state.quests?.active || {};
    const ids = Object.keys(act).slice(0, 3);
    box.innerHTML = ids.map((id) => {
      const q = QUEST_BY_ID[id];
      if (!q) return '';
      const prog = act[id] || [];
      let done = true;
      const lines = q.obj.map((o, i) => {
        const cur = Math.min(o.n, o.type === 'collect' ? countItem(o.item) : prog[i] || 0);
        if (cur < o.n) done = false;
        return `<div class="${cur >= o.n ? 'ok' : ''}">${objectiveLabel(o)} ${cur}/${o.n}</div>`;
      }).join('');
      const to = NPC_BY_ID[q.turnIn];
      return `<div class="hq ${done ? 'done' : ''}" data-q="${id}"><b>${esc(q.name)}</b>${done ? `<div class="ok">완료! ${to ? esc(to.name) + '에게 ' : ''}보고하세요</div>` : lines}</div>`;
    }).join('');
    if (!ids.length) box.innerHTML = this._nextQuestHint();
  }

  // 진행 중인 임무가 없을 때: 다음 주 임무를 누구에게 받는지 알려 준다
  _nextQuestHint() {
    const me = state.me, done = new Set(state.quests?.done || []);
    if (!me) return '';
    const q = QUESTS.find((o) => o.id[0] === 'm' && !done.has(o.id) && (!o.prereq || done.has(o.prereq)));
    if (!q) return '';
    const npc = NPC_BY_ID[q.giver];
    if (!npc) return '';
    const town = TOWNS.find((t) => t.id === npc.town);
    if (me.lv < q.lv) return `<div class="hq hint"><b>다음 임무</b><div>Lv.${q.lv}이 되면 ${esc(npc.name)}에게</div></div>`;
    return `<div class="hq hint" data-q="${q.id}"><b>새 임무</b><div>${town ? esc(town.name) + '의 ' : ''}${esc(npc.name)}에게 말을 거세요</div></div>`;
  }

  refreshBuffs() {
    this.q('.st-buffs').innerHTML = (state.buffs || []).map((b) => `<span class="buff" data-until="${b.until}">${esc(b.name)} <em></em></span>`).join('');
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
  toast(text, kind = 'info', quiet = false) {
    if (!text) return;
    const box = this.q('.hud-toasts');
    const el = document.createElement('div');
    el.className = 'toast ' + (kind || 'info');
    el.textContent = text;
    box.appendChild(el);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => el.classList.add('out'), 2600);
    setTimeout(() => el.remove(), 3100);
    if (kind === 'warn' && !quiet) this.game.sfx.play('fail');
  }

  feed(html, kind = '') {
    const box = this.q('.hud-feed');
    const el = document.createElement('div');
    el.className = 'feed ' + kind;
    el.innerHTML = html;
    box.appendChild(el);
    while (box.children.length > 4) box.firstChild.remove();
    setTimeout(() => el.classList.add('out'), 3600);
    setTimeout(() => el.remove(), 4100);
  }

  center(title, sub = '', kind = '') {
    const box = this.q('.hud-center');
    box.innerHTML = `<div class="cm ${kind}"><b>${esc(title)}</b><span>${esc(sub)}</span></div>`;
    clearTimeout(this._cmT);
    this._cmT = setTimeout(() => { box.innerHTML = ''; }, 2600);
  }

  onLoot(m) {
    for (const it of m.items || []) {
      const def = ITEMS[it.id];
      if (!def) continue;
      const color = def.type === 'equip' ? RARITY[it.r || 0].color : '';
      this.feed(`${itemIcon(it.id)}<span style="${color ? 'color:' + color : ''}">${esc(def.name)}</span>${it.n > 1 ? ' ×' + it.n : ''}`);
    }
    if (m.gold) this.feed(`${uiIcon('coin')}엽전 +${m.gold}`, 'gold');
    if (m.xp) this.feed(`경험치 +${m.xp}`, 'xp');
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
    this.q('.hl-tabs').classList.toggle('hidden', !state.party);
    for (const b of this.q('.hl-tabs').children) b.classList.toggle('on', b.dataset.tab === tab);
    this.q('.hud-quests').classList.toggle('hidden', tab !== 'quest');
    this.q('.hud-party').classList.toggle('hidden', tab !== 'party');
  }
  refreshParty() {
    const p = state.party, box = this.q('.hud-party');
    if (!p) { box.innerHTML = ''; this.setLeftTab('quest'); return; }
    const me = state.me;
    box.innerHTML = p.m.filter((x) => x.id !== me.id).map((x) => {
      const d = x.on ? Math.hypot(x.x - me.x, x.z - me.z) : 0;
      return `<div class="pf${x.on ? '' : ' off'}" data-cid="${x.cid}"><span class="pf-g" style="--cls:${CLASSES[x.c]?.color || '#666'}">${CLASS_GLYPH[x.c] || ''}</span><div><b>${p.lead === x.cid ? uiIcon('crown') : ''}${esc(x.n)}</b><small>Lv.${x.lv}${x.on ? (d > 60 ? ` · ${Math.round(d)}m` : '') : ' · 끊김'}</small><div class="bar hp"><i style="width:${x.on ? Math.max(0, Math.min(100, (x.hp / Math.max(1, x.mhp)) * 100)) : 0}%"></i></div></div></div>`;
    }).join('');
  }
  refreshDots() {
    const d = state.daily;
    let on = !!state.att?.can;
    if (d) {
      const qs = dailyQuests(d.day, d.lv);
      if (qs.some((q, i) => d.p[i] >= q.obj.n && !d.c[i]) || (d.c.every(Boolean) && !d.b)) on = true;
    }
    this.q('.hud-menu .dot').classList.toggle('hidden', !on);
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
  onNav(n) {
    const el = this.q('.hud-nav');
    el.classList.toggle('hidden', !n);
    if (!n) return;
    el.querySelector('b').textContent = n.waiting ? `${n.label} 캐는 중` : `${josa(n.label, '으로')} 이동 중`;
    el.querySelector('em').textContent = n.waiting ? '' : n.dist >= 1 ? Math.round(n.dist) + 'm' : '';
  }

  onZone(a) {
    if (!a) return;
    this.q('.map-zone').textContent = a.name;
    // 경계를 오갈 때 같은 지역 배너가 되풀이되지 않게 한다
    const now = performance.now();
    this._zoneSeen ||= {};
    if (now - (this._zoneSeen[a.name] || -1e9) < 90000) return;
    this._zoneSeen[a.name] = now;
    const el = this.q('.hud-zone');
    const sub = a.kind === 'town' ? '안전 지역' : a.lv ? `권장 레벨 ${a.lv[0]}~${a.lv[1]}` : '';
    el.innerHTML = `<b>${esc(a.name)}</b><span>${sub}</span>`;
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  }

  setInteract(it) {
    const b = this.q('.act.interact');
    b.classList.toggle('hidden', !it);
    if (!it) return;
    b.querySelector('.itc').innerHTML = uiIcon(it.icon);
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

  showDeath() {
    this.deathAt = serverNow() + DEATH.respawnDelay * 1000;
    this.q('.hud-death').classList.remove('hidden');
  }
  hideDeath() { this.q('.hud-death').classList.add('hidden'); }

  // ---------------------------------------------------------- 피해 숫자
  damage(ent, amount, kind) {
    const cam = this.game.world.camera;
    _v.set(ent.x + (Math.random() - 0.5) * 0.8, ent.y + ent.height * 0.8 + Math.random() * 0.4, ent.z + (Math.random() - 0.5) * 0.8).project(cam);
    if (_v.z > 1 || Math.abs(_v.x) > 1.1 || Math.abs(_v.y) > 1.1) return;
    let el = this.dmgPool.pop();
    if (!el) { el = document.createElement('div'); this.q('#dmg').appendChild(el); }
    el.className = 'dn ' + kind;
    el.textContent = kind === 'miss' ? '회피' : kind === 'heal' ? '+' + amount : String(amount);
    el.style.left = ((_v.x * 0.5 + 0.5) * window.innerWidth).toFixed(0) + 'px';
    el.style.top = ((-_v.y * 0.5 + 0.5) * window.innerHeight).toFixed(0) + 'px';
    el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
    setTimeout(() => { el.className = 'dn off'; this.dmgPool.push(el); }, 850);
  }

  // ---------------------------------------------------------- 매 프레임
  update(dt) {
    const me = state.me;
    if (!me) return;
    const sta = Math.round((me.sta / STAMINA_MAX) * 200) / 2;
    if (sta !== this._sta) { this._sta = sta; this.q('.bar.sta i').style.width = sta + '%'; }

    // 재사용 대기 표시
    const now = serverNow();
    for (const b of this.skillBtns) {
      const def = SKILLS[b.dataset.k];
      if (!def || me.lv < def.lv) continue;
      const left = ((state.cds[def.id] || 0) - now) / 1000;
      const cd = b._cdEl, txt = b._cdt;
      if (left > 0) {
        cd.style.setProperty('--p', Math.min(1, left / def.cd));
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

    if (this.channel) {
      this.channel.t += dt;
      this.q('.hud-channel .bar i').style.width = Math.min(100, (this.channel.t / this.channel.dur) * 100) + '%';
    }

    this.mapAcc += dt;
    if (this.mapAcc > 0.2) { this.mapAcc = 0; this.drawMinimap(); }
    this.slowAcc += dt;
    if (this.slowAcc > 0.5) {
      this.slowAcc = 0;
      this._tickBuffs();
      this._trackGoal();
      this._tickBoss();
      this._tickClock();
      this.q('.hud-net').classList.toggle('hidden', net.silence() < 6000);
      if (this.game.saving) this._tickSave();
      if (!this.q('.hud-death').classList.contains('hidden')) {
        const left = Math.ceil((this.deathAt - serverNow()) / 1000);
        const btn = this.q('.death-btn');
        btn.textContent = left > 0 ? `부활 (${left})` : '부활';
        btn.classList.toggle('disabled', left > 0);
      }
      this.q('.hud-more').classList.toggle('hidden', this.q('.hud-more').classList.contains('hidden') || isPanelOpen());
    }
    if (this.bossEnt) {
      const b = this.bossEnt;
      this.q('.hud-boss .bar i').style.width = Math.max(0, (b.hp / b.mhp) * 100) + '%';
    }
  }

  // 첫 번째 임무가 있는 곳(미니맵 화살표)
  _trackGoal() {
    const id = this.q('.hud-quests').querySelector('.hq[data-q]')?.dataset.q;
    this.trackGoal = id ? questGoal(id) : null;
  }

  _tickBoss() {
    const me = this.game.ents.me;
    let boss = null;
    if (me) for (const e of this.game.ents.map.values()) {
      if (e.boss && !e.dead && Math.hypot(e.x - me.x, e.z - me.z) < 48 && (e.hp < e.mhp || Math.hypot(e.x - me.x, e.z - me.z) < 26)) { boss = e; break; }
    }
    if (boss !== this.bossEnt) {
      this.bossEnt = boss;
      this.q('.hud-boss').classList.toggle('hidden', !boss);
      if (boss) this.q('.boss-name').textContent = `${boss.def.name} · ${boss.def.title || ''}`;
    }
  }

  _tickClock() {
    const d = state.day;
    const [icon, name] = d < 0.2 || d > 0.82 ? ['moon', '밤'] : d < 0.3 ? ['dawn', '새벽'] : d < 0.45 ? ['sun', '아침'] : d < 0.62 ? ['sun', '낮'] : d < 0.74 ? ['sun', '오후'] : ['sunset', '저녁'];
    if (this._clock !== name) { this._clock = name; this.q('.map-time').innerHTML = `${uiIcon(icon)}${name}`; }
  }

  drawMinimap() {
    const me = this.game.ents.me;
    if (!me) return;
    const ctx = this.mapCtx, S = this.mapCanvas.width, R = S / 2;
    const map = getMapCanvas();
    const view = 85;                               // 미니맵 반경(m)
    const ms = map.width;
    const [mx, my] = worldToMap(me.x, me.z, ms);
    const src = (view * 2 / 1152) * ms;
    ctx.save();
    ctx.clearRect(0, 0, S, S);
    ctx.beginPath(); ctx.arc(R, R, R - 1, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#27506a'; ctx.fillRect(0, 0, S, S);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(map, mx - src / 2, my - src / 2, src, src, 0, 0, S, S);
    const k = R / view;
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
      ctx.fillStyle = color; ctx.strokeStyle = '#1a1410'; ctx.lineWidth = 1.2;
      ctx.save();
      ctx.beginPath();
      if (d < R - 6) { ctx.translate(R + dx, R + dy); ctx.arc(0, 0, r, 0, Math.PI * 2); }
      else { ctx.translate(R + (dx / d) * (R - 8), R + (dy / d) * (R - 8)); ctx.rotate(Math.atan2(dy, dx)); ctx.moveTo(6, 0); ctx.lineTo(-4, -5); ctx.lineTo(-4, 5); ctx.closePath(); }
      ctx.fill(); ctx.stroke(); ctx.restore();
    };
    for (const e of this.game.ents.map.values()) {
      if (e.isMe) continue;
      if (e.kind === 'm') { if (!e.dead) dot(e.x, e.z, e.boss ? '#ff3b3b' : '#e2574a', e.boss ? 4.5 : 2.4); }
      else if (e.kind === 'p') dot(e.x, e.z, party && party.some((x) => x.id === e.id) ? '#7ef0a0' : '#6cc3ff', 3);
      else if (e.kind === 'npc') dot(e.x, e.z, e.mark === 'ready' || e.mark === 'offer' ? '#ffd84a' : '#f3e6c0', e.mark === 'ready' || e.mark === 'offer' ? 3.6 : 2.6);
      else if (e.kind === 'n' && e.up) dot(e.x, e.z, '#8be07a', 1.8);
    }
    if (party) for (const x of party) if (x.on && x.id !== me.id && !this.game.ents.get(x.id)) edge(x.x, x.z, '#7ef0a0', 3);
    // 다음 할 일이 있는 곳(미니맵 밖이면 가장자리에 화살표)
    const goal = nav.goal || this.trackGoal;
    if (goal) edge(goal.x, goal.z, '#ffd23a', 4.5);
    // 내 위치와 방향
    ctx.translate(R, R);
    ctx.rotate(Math.PI - me.r);
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#1a1410'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(5, 6); ctx.lineTo(0, 3); ctx.lineTo(-5, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
}

// 전투 HUD: 상태 바, 스킬 버튼, 미니맵, 임무 추적, 알림, 채팅, 피해 숫자.
import * as THREE from 'three';
import { CLASSES, SKILLS } from '@shared/classes.js';
import { ITEMS, RARITY } from '@shared/items.js';
import { QUESTS, QUEST_BY_ID, objectiveLabel } from '@shared/quests.js';
import { NPC_BY_ID, TOWNS } from '@shared/world.js';
import { xpToNext } from '@shared/formulas.js';
import { STAMINA_MAX, DEATH, DUEL, POTION_CD } from '@shared/constants.js';
import { state, events, serverNow, countItem } from '../state.js';
import { net } from '../net.js';
import { openPanel, isPanelOpen, closePanels } from './panels.js';
import { getMapCanvas, worldToMap } from './mapimage.js';
import { esc } from '../entities.js';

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
<div class="hud-quests"></div>
<div class="hud-zone"></div>
<div class="hud-boss hidden"><div class="boss-name"></div><div class="bar boss"><i></i></div></div>
<div class="hud-map">
  <canvas width="132" height="132"></canvas>
  <div class="map-zone"></div>
  <div class="map-time"></div>
</div>
<div class="hud-menu">
  <button data-panel="inventory"><span>🎒</span>가방</button>
  <button data-panel="quests"><span>📜</span>임무</button>
  <button class="menu-more"><span>☰</span>메뉴</button>
</div>
<div class="hud-more hidden">
  <button data-panel="character"><span>🧑</span>캐릭터</button>
  <button data-panel="skills"><span>⚔️</span>무공</button>
  <button data-panel="life"><span>🌾</span>생활</button>
  <button data-panel="map"><span>🗺️</span>지도</button>
  <button data-panel="settings"><span>⚙️</span>설정</button>
</div>
<div class="hud-toasts"></div>
<div class="hud-feed"></div>
<div class="hud-center"></div>
<div class="hud-channel hidden"><span></span><div class="bar"><i></i></div></div>
<div class="hud-fish hidden"><div class="fish-icon">🎣</div><div class="fish-text"></div></div>
<div id="dmg"></div>
<div class="hud-chat"><div class="chat-log"></div></div>
<button class="chat-btn">💬</button>
<form class="chat-form hidden"><input type="text" maxlength="80" placeholder="메시지를 입력하세요" enterkeyhint="send" autocomplete="off"><button type="submit" class="btn small primary">전송</button><button type="button" class="btn small chat-close">닫기</button></form>
<div class="hud-actions">
  <button class="act attack"><span>攻</span></button>
  <button class="act skill s0" data-i="0"><span></span><i class="cd"></i><b class="cdt"></b></button>
  <button class="act skill s1" data-i="1"><span></span><i class="cd"></i><b class="cdt"></b></button>
  <button class="act skill s2" data-i="2"><span></span><i class="cd"></i><b class="cdt"></b></button>
  <button class="act skill s3" data-i="3"><span></span><i class="cd"></i><b class="cdt"></b></button>
  <button class="act dodge"><span>避</span></button>
  <button class="act pot pot-hp"><span>🍵</span><b></b><i class="cd"></i></button>
  <button class="act pot pot-mp"><span>💊</span><b></b><i class="cd"></i></button>
  <button class="act interact hidden"><span class="ic"></span><em></em></button>
  <button class="act auto"><span>자동</span></button>
</div>
<div class="hud-xp"><i></i><span></span></div>
<div class="hud-death hidden"><div class="death-title">쓰러졌습니다</div><div class="death-sub">가까운 마을에서 다시 일어납니다</div><button class="btn primary death-btn">부활</button></div>
<div class="hud-duel hidden"><span></span><button class="btn small duel-quit">포기</button></div>
<div class="hud-net hidden">서버와 연결이 불안정합니다…</div>
<div class="hud-tut hidden">
  <div class="tut t-move"><b>이동</b>화면 왼쪽을 누른 채 끌기</div>
  <div class="tut t-cam"><b>시점</b>화면 오른쪽을 끌어 돌리기</div>
  <div class="tut t-quest"><b>임무 안내</b>여기에 다음 할 일이 나옵니다</div>
  <div class="tut t-auto"><b>자동</b>자동 사냥 켜기 · 끄기</div>
  <div class="tut t-atk"><b>攻 공격</b>누르고 있으면 연속 공격<br>한자 버튼은 무공 · <em>避</em>는 회피</div>
  <div class="tut-go">화면을 누르면 시작합니다</div>
</div>
`;

export class Hud {
  constructor(game) {
    this.game = game;
    const el = document.createElement('div');
    el.id = 'hud';
    el.innerHTML = HTML;
    game.uiRoot.appendChild(el);
    this.el = el;
    this.q = (s) => el.querySelector(s);
    this.mapAcc = 0; this.slowAcc = 0;
    this.dmgPool = [];
    this.bossEnt = null;
    this.channel = null;
    this.deathAt = 0;
    this.mapCanvas = this.q('.hud-map canvas');
    this.mapCtx = this.mapCanvas.getContext('2d');
    this.skillBtns = [...el.querySelectorAll('.act.skill')];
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

    // 채팅
    const form = this.q('.chat-form'), input = form.querySelector('input');
    const closeChat = () => { form.classList.add('hidden'); input.blur(); };
    press(this.q('.chat-btn'), () => { form.classList.remove('hidden'); g.input.reset(); setTimeout(() => input.focus(), 30); });
    form.querySelector('.chat-close').addEventListener('click', closeChat);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = input.value.trim();
      if (text) net.send({ t: 'chat', text });
      input.value = '';
      closeChat();
    });
    input.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeChat(); e.stopPropagation(); });
    this.openChat = () => { form.classList.remove('hidden'); setTimeout(() => input.focus(), 30); };
  }

  // ---------------------------------------------------------- 이벤트
  _bindEvents() {
    events.on('me', () => this.refreshMe());
    events.on('inv', () => { this.refreshPotions(); this.refreshQuests(); });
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
    events.on('craftOk', (m) => { this.game.sfx.play('ok'); this.feed(`${ITEMS[m.item]?.icon || ''} ${ITEMS[m.item]?.name || ''} 제작 완료`, 'good'); });
  }

  // 접속 직후 전체 갱신
  refreshAll() {
    const me = state.me, cls = CLASSES[me.classId];
    this.q('.st-glyph').textContent = CLASS_GLYPH[me.classId] || '';
    this.q('.st-badge').style.setProperty('--cls', cls.color);
    this.q('.st-name').textContent = me.name;
    this.skillBtns.forEach((b, i) => {
      const def = SKILLS[cls.skills[i]];
      b.querySelector('span').textContent = def.glyph;
      b.dataset.k = def.id;
    });
    this.q('.chat-log').innerHTML = '';
    this.q('.hud-feed').innerHTML = ''; this._zoneSeen = {};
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
    let seen = false;
    try { seen = !!localStorage.getItem('th_tut'); } catch { /* 저장소 사용 불가 */ }
    el.classList.toggle('hidden', seen);
    if (seen || el._bound) return;
    el._bound = true;
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      el.classList.add('hidden');
      try { localStorage.setItem('th_tut', '1'); } catch { /* 무시 */ }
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
      if (me.lv < def.lv) b.querySelector('.cdt').textContent = `Lv${def.lv}`;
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
      return `<div class="hq ${done ? 'done' : ''}"><b>${esc(q.name)}</b>${done ? `<div class="ok">완료! ${to ? esc(to.name) + '에게 ' : ''}보고하세요</div>` : lines}</div>`;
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
    return `<div class="hq hint"><b>새 임무</b><div>${town ? esc(town.name) + '의 ' : ''}${esc(npc.name)}에게 말을 거세요</div></div>`;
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
  toast(text, kind = 'info') {
    if (!text) return;
    const box = this.q('.hud-toasts');
    const el = document.createElement('div');
    el.className = 'toast ' + (kind || 'info');
    el.textContent = text;
    box.appendChild(el);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => el.classList.add('out'), 2600);
    setTimeout(() => el.remove(), 3100);
    if (kind === 'warn') this.game.sfx.play('fail');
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
      this.feed(`${def.icon} <span style="${color ? 'color:' + color : ''}">${esc(def.name)}</span>${it.n > 1 ? ' ×' + it.n : ''}`);
    }
    if (m.gold) this.feed(`🪙 엽전 +${m.gold}`, 'gold');
    if (m.xp) this.feed(`경험치 +${m.xp}`, 'xp');
    if ((m.items && m.items.length) || m.gold) this.game.sfx.play('coin');
  }

  onChat(m) {
    const log = this.q('.chat-log');
    const el = document.createElement('div');
    el.innerHTML = `<b>${esc(m.n)}</b> ${esc(m.text)}`;
    log.appendChild(el);
    while (log.children.length > 5) log.firstChild.remove();
    clearTimeout(this._chatT);
    log.classList.add('show');
    this._chatT = setTimeout(() => log.classList.remove('show'), 12000);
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
    b.querySelector('.ic').textContent = it.icon;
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
      text.textContent = `${def?.icon || ''} ${def?.name || ''} 을(를) 낚았습니다!`;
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
      this.center('결투!', `${DUEL.countdown}초 뒤 시작합니다`, 'red');
      closePanels();
    } else if (m.s === 'end') {
      state.duel = null;
      bar.classList.add('hidden');
      const won = m.win === state.me.id;
      if (m.win || m.lose) this.center(won ? '승리!' : '패배…', m.why || '', won ? 'gold' : '');
      else this.center('결투 종료', m.why || '');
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
    this.q('.bar.sta i').style.width = (me.sta / STAMINA_MAX) * 100 + '%';

    // 재사용 대기 표시
    const now = serverNow();
    for (const b of this.skillBtns) {
      const def = SKILLS[b.dataset.k];
      if (!def || me.lv < def.lv) continue;
      const left = ((state.cds[def.id] || 0) - now) / 1000;
      const cd = b.querySelector('.cd'), txt = b.querySelector('.cdt');
      if (left > 0) {
        cd.style.setProperty('--p', Math.min(1, left / def.cd));
        txt.textContent = left >= 1 ? Math.ceil(left) : left.toFixed(1);
        if (!b._cd) { cd.style.display = 'block'; b.classList.add('cooling'); b._cd = true; }
      } else if (b._cd !== false) { cd.style.display = 'none'; txt.textContent = ''; b.classList.remove('cooling'); b._cd = false; }
    }
    const pl = ((state.cds.potion || 0) - now) / 1000;
    for (const b of [this.q('.pot-hp'), this.q('.pot-mp')]) {
      const cd = b.querySelector('.cd');
      if (pl > 0) { cd.style.setProperty('--p', Math.min(1, pl / POTION_CD)); cd.style.display = 'block'; } else cd.style.display = 'none';
    }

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
      this._tickBoss();
      this._tickClock();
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
    const [icon, name] = d < 0.2 || d > 0.82 ? ['🌙', '밤'] : d < 0.3 ? ['🌅', '새벽'] : d < 0.45 ? ['☀️', '아침'] : d < 0.62 ? ['☀️', '낮'] : d < 0.74 ? ['🌤️', '오후'] : ['🌇', '저녁'];
    this.q('.map-time').textContent = `${icon} ${name}`;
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
    for (const e of this.game.ents.map.values()) {
      if (e.isMe) continue;
      if (e.kind === 'm') { if (!e.dead) dot(e.x, e.z, e.boss ? '#ff3b3b' : '#e2574a', e.boss ? 4.5 : 2.4); }
      else if (e.kind === 'p') dot(e.x, e.z, '#6cc3ff', 3);
      else if (e.kind === 'npc') dot(e.x, e.z, e.mark === 'ready' || e.mark === 'offer' ? '#ffd84a' : '#f3e6c0', e.mark === 'ready' || e.mark === 'offer' ? 3.6 : 2.6);
      else if (e.kind === 'n' && e.up) dot(e.x, e.z, '#8be07a', 1.8);
    }
    // 내 위치와 방향
    ctx.translate(R, R);
    ctx.rotate(Math.PI - me.r);
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#1a1410'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(5, 6); ctx.lineTo(0, 3); ctx.lineTo(-5, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
}

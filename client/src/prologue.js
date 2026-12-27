// 첫 장면 '쫓기는 밤'의 연출과 안내. 무대와 판정은 서버(server/game/prologue.js)가, 자리는 shared/prologue.js 가 정한다.
//   검은 화면의 글 → 산군과 마주치는 장면 → 달리기 → 공격 → 구르기 → 필살기 → 제정신이 든 산군의 한마디 → 마을의 아침
import * as THREE from 'three';
import { state } from './state.js';
import { net } from './net.js';
import { PRO, GATE, roadPos, roadAt } from '@shared/prologue.js';
import { CLASSES, kitOf } from '@shared/classes.js';
import { resolveAction } from '@shared/growth.js';
import { DAY_LENGTH } from '@shared/constants.js';
import { ITEMS } from '@shared/items.js';
import { MONSTERS } from '@shared/monsters.js';
import { angleDiff } from '@shared/noise.js';
import { groundAt } from './engine/terrain.js';
import { insideSolid } from '@shared/collision.js';
import { playAction, playBroken, DARK } from './combatfx.js';
import { makeToon } from './models/util.js';
import { warmMonsters, whenMonster } from './models/bank.js';
import { createMonster, createMountainTiger } from './models/monster.js';

const NIGHT = 0.835, MORNING = 0.285;       // 쫓기는 밤과, 눈을 뜬 아침
const TOUCH = 'ontouchstart' in window;
const rnd = (a, b) => a + Math.random() * (b - a);
const ease = (k) => k * k * (3 - 2 * k), mix = (a, b, k) => a + (b - a) * k;

export class Prologue {
  constructor(game) {
    this.game = game;
    const el = this.el = document.createElement('div');
    el.className = 'pro-ui hidden';
    el.innerHTML = '<div class="pro-vig"></div><div class="pro-cover"></div><div class="pro-tap"></div><div class="pro-bar t"></div><div class="pro-bar b"></div><div class="pro-say"></div><div class="pro-name"><b></b><span></span></div><div class="pro-task off"><b></b><span></span><em><i></i></em></div><button class="pro-skip">건너뛰기</button>';
    game.uiRoot.appendChild(el);
    this.q = (s) => el.querySelector(s);
    this.q('.pro-tap').addEventListener('pointerdown', (e) => { e.preventDefault(); if (this.cine && this.cine.t > 0.7) this._next(); });
    const skip = this.q('.pro-skip');
    skip.addEventListener('click', () => {
      if (!skip.classList.contains('sure')) { skip.classList.add('sure'); skip.textContent = '한 번 더 누르면 마을로'; setTimeout(() => this._calm(), 2600); return; }
      this._cover(true); this._calm(); net.send({ t: 'proSkip' });
    });
    this.on = false; this.shift = 0;
    this.acc = { wisp: 0 };
  }
  _calm() { const b = this.q('.pro-skip'); b.classList.remove('sure'); b.textContent = '건너뛰기'; }
  // 장면이 흐르는 동안에는 움직일 수 없다
  get hold() { return !!this.cine || (this.on && (this.phase === 'wait' || this.phase === 'out')); }
  get tiger() { return this.game.ents.get(this.id); }
  _cover(on, snap = false) { this.el.classList.toggle('snap', snap); if (snap) void this.el.offsetWidth; this.el.classList.toggle('dark', on); }

  // 접속하자마자(서버의 '들어섬'보다 먼저) 화면을 가린다. 마을이 잠깐 비치지 않게
  enter() {
    this.clear();
    if (!state.me.pro) return;
    clearTimeout(this._asideT); this.el.classList.remove('hidden'); this._cover(true, true);
    warmMonsters(['sangun_dark', 'imp', 'sangun']);
  }
  clear() {
    this.on = false; this.cine = null; this.phase = ''; this.say(''); this.jump = null;
    this.game.cam.free = null; this.game.cam.wide = 0;
    this.el.className = 'pro-ui hidden'; this._calm(); this._rope(false);
    this.q('.pro-vig').style.opacity = 0;
    document.body.classList.remove('pro', 'pro-cine');
    this.game.hud.el.classList.remove('pro', 'p1', 'p2', 'p3', 'p4');
    this.game.coach.hide();
  }

  // ---------------------------------------------------------- 서버의 소식
  msg(m) {
    const g = this.game, { sfx, coach, hud } = g;
    if (m.s === 'in') return this._start(m);
    if (m.s === 'end') return this._end(m);
    if (!this.on) return;
    if (m.s === 'step') this._step(m.n);
    else if (m.s === 'lost') this.say('산군이 길목을 지키고 있습니다. 길을 따라 달아나세요', '', 2.6);
    else if (m.s === 'imps') {
      sfx.play('alarm');
      if (m.n === 1) coach.show('atk', '.act.attack', '공격', `누르고 있으면 이어서 ${{ archer: '쏩', mage: '날립', mudang: '날립' }[state.me.classId] || '벱'}니다${TOUCH ? '' : ' (J)'}`);
      this.task(m.n === 1 ? '새끼 도깨비를 물리치세요' : '이번엔 둘입니다', m.n === 1 ? '산군이 금줄 너머에 발이 묶인 사이에' : '가까운 쪽부터 차례로');
    } else if (m.s === 'felled') { coach.hide('atk'); if (m.left === 0 && m.w === 1) this.cheer('좋아요!'); } else if (m.s === 'cut') { this.cheer('잘했어요!'); this.task(''); } else if (m.s === 'over') { sfx.play('roar'); this.task('산군이 앞을 막아섭니다', ''); } else if (m.s === 'dodge') {
      this.task('덮치는 순간 구르세요', m.n ? '한 번만 더 피하면 됩니다' : '바닥의 붉은 자국이 다 차기 직전에!');
      coach.show('dodge', '.act.dodge', '구르기', `고리가 단추에 딱 맞을 때${TOUCH ? '' : ' (K)'}`, Math.max(0.5, m.sec - 0.12));
      this.dodgeAt = g.ents.clock + m.sec;
      if (!m.n) g.ents.later(m.sec - 0.42, () => { if (this.on && coach.id === 'dodge') g.slow(0.5, 0.35); });
    } else if (m.s === 'judged') {
      coach.hide('dodge');
      if (m.ok) { this.cheer(m.left ? '피했다!' : '훌륭해요!'); g.slow(0.25, 0.4); } else hud.toast(m.rolled ? '조금만 늦게! 고리가 단추에 닿을 때 누르세요' : '구르기 단추를 눌러 피하세요', 'warn');
    } else if (m.s === 'arrow') this._arrow(m.id);
    else if (m.s === 'ready') {
      this._reveal(4); sfx.play('charge');
      this.task('지금입니다! 필살기를 쓰세요', '기세가 가득 차면 쓸 수 있는 가장 센 기술입니다');
      coach.show('ult', '.act.ult', '필살기', `산군을 향해 힘껏!${TOUCH ? '' : ' (G)'}`);
    }
  }
  // 배운 단추를 드러낸다
  _reveal(n) {
    const hud = this.game.hud.el, had = hud.classList.contains('p' + n);
    for (let i = 1; i <= n; i++) hud.classList.add('p' + i);
    const b = hud.querySelector(['', '', '.act.attack', '.act.dodge', '.act.ult'][n] || 'x');
    if (b && !had) { b.classList.remove('fresh'); void b.offsetWidth; b.classList.add('fresh'); }
  }
  cheer(t) { this.game.sfx.play('ok'); this.game.hud.center(t, '', 'gold'); }
  task(title, sub = '', bar = false) {
    const el = this.q('.pro-task');
    el.classList.toggle('off', !title);
    if (!title) return;
    el.children[0].textContent = title; el.children[1].textContent = sub; el.children[2].style.display = bar ? '' : 'none';
  }
  say(text, who = '', sec = 0, mid = false) {
    const el = this.q('.pro-say');
    clearTimeout(this._sayT);
    el.classList.remove('on'); el.innerHTML = '';
    if (!text) return;
    if (who) { const b = document.createElement('b'); b.textContent = who; el.append(b); }
    el.append(text);
    el.classList.toggle('mid', mid); void el.offsetWidth; el.classList.add('on');
    if (sec) this._sayT = setTimeout(() => el.classList.remove('on'), sec * 1000);
  }

  // ---------------------------------------------------------- 시작
  _start(m) {
    const g = this.game, cam = g.cam, me = g.ents.me;
    this.on = true; this.id = m.m; this.step = m.n; this.phase = 'wait'; this.from = null;
    document.body.classList.add('pro'); g.hud.el.classList.add('pro');
    this.el.classList.remove('hidden'); this._cover(true, true);
    this._reveal(m.n); if (m.n <= 3) this._rope(true);
    cam.free = null; cam.initialized = false; cam.targetDist = 9.4; cam.pitch = 0.3; cam.yaw = roadPos(roadAt(me.x, me.z).d)[2];
    const again = m.n > 1 || this.told === state.charId;
    this.say(again ? '아직 끝나지 않은 밤…' : '호랑이언덕을 지키던 산군이\n검은 기운에 물들던 밤', '', 0, true);
    const at = performance.now(), me0 = state.charId;
    if (!again) { me.model.setDead?.(true, true); }
    Promise.race([Promise.all(['sangun_dark', 'imp'].map(whenMonster)), new Promise((r) => setTimeout(r, 9000))]).then(() => {
      setTimeout(() => {
        if (!this.on || this.phase !== 'wait' || state.charId !== me0) return;
        if (again) { this._cover(false); this.say(''); net.send({ t: 'proGo' }); return; }
        this.told = state.charId;
        this._intro();
      }, Math.max(0, 2900 - (performance.now() - at)));
    });
  }

  _intro() {
    const g = this.game, me = g.ents.me, [, , f] = roadPos(roadAt(me.x, me.z).d), T = () => this.tiger || me;
    const Y = groundAt(me.x, me.z);
    this._play([
      { sec: 2.7, on: () => { this._cover(false); this.say('언덕을 넘던 당신은 하필 그 길목에 있었습니다'); }, cam: (k) => ({ x: me.x, y: Y + 0.35, z: me.z, yaw: f + 2.5 + k * 0.22, pitch: 0.42 - k * 0.1, dist: 3.1 - k * 0.4, fov: 40 }) },
      { sec: 2.0, on: () => { me.model.setDead?.(false); me.r = me.tr = f + Math.PI; g.sfx.play('snort'); this.say('등 뒤에서, 나직한 숨소리…'); }, cam: (k) => ({ x: me.x, y: Y + 0.7 + k * 0.5, z: me.z, yaw: f + 2.72 - k * 0.3, pitch: 0.24 - k * 0.16, dist: 3 + k * 1.2, fov: 42 }) },
      { sec: 3.1, cut: true, on: () => {
        this.say('');
        const t = T(); t.model.play?.('windup', 1.1, { attack: 0 });
        this._at(0.95, () => { const e = T(); e.model.play?.('strike', 0.9, { attack: 0 }); g.sfx.play('roar'); g.music.setMood('doom'); g.fx.ring(e.x, e.z, { rad: 7, color: '#a06aff', life: 0.6 }); for (let i = 0; i < 3; i++) g.fx.puffs(e.x, e.y + 1.5, e.z, { ...DARK, n: 7, speed: 4.4, size: 0.8, life: 0.7, up: 1.6, rad: 1.6 }); this.shakeK = 1; navigator.vibrate?.(180); });
      }, cam: (k) => { const t = T(), s = this.shakeK = (this.shakeK || 0) * 0.93, a = t.r + Math.PI; return { x: t.x + Math.sin(t.r) * 1.6 + rnd(-s, s) * 0.12, y: t.y + 1.75 + rnd(-s, s) * 0.12, z: t.z + Math.cos(t.r) * 1.6, yaw: a + 0.42 - k * 0.14, pitch: -0.13, dist: mix(5.4, 3.5, ease(Math.min(1, k * 1.5))), fov: 44 }; } },
    ], () => { me.r = me.tr = f; this._view(f); net.send({ t: 'proGo' }); });
  }
  // 따라다니는 카메라로 돌려준다
  _view(yaw) { const c = this.game.cam; c.free = null; c.initialized = false; c.yaw = yaw; c.pitch = 0.3; c.dist = 6.5; c.targetDist = 9.4; }

  _step(n) {
    const g = this.game, { coach, sfx, fx, hud } = g, me = g.ents.me;
    this.step = n; this.phase = 'on'; this._cover(false); this.say('');
    state.me.pro = n; coach.hide(); g.input.reset();
    if (n < 5) this._reveal(n);
    if (n === 1) {
      hud.center('달려!', '', 'red'); sfx.play('gust');
      this.task('산군에게서 달아나세요', '반딧불을 따라 장승 고개까지', true);
      coach.show('run', 'joy', '달리기', TOUCH ? '화면 왼쪽을 누른 채 위로 미세요' : 'W 또는 위쪽 화살표를 누르세요');
      this.from = { x: me.x, z: me.z };
    } else if (n === 2) {
      this.task('장승의 금줄이 산군을 막아섰습니다', ''); this.q('.pro-vig').style.opacity = 0;
      sfx.play('ward'); g.cam.addShake(0.35);
      for (const [x, z] of [[-58, -36], [-66, -44]]) { fx.pillar(x, z, { color: '#ffd76a', rad: 0.9, height: 9, life: 1.4 }); fx.glints(x, groundAt(x, z) + 2, z, { color: '#ffe9a0', n: 12, rad: 1, life: 1, rise: 1.5 }); }
      coach.learn('move');
    } else if (n === 3) {
      coach.learn('atk'); this._rope(true); this.task('금줄이 버티지 못합니다…', '');
      g.ents.later(1.72, () => {
        if (!this.on || !this.rope) return;
        const [x, z] = roadPos(GATE);
        for (const u of [-3.5, 0, 3.5]) { const [a, b] = roadPos(GATE, u); fx.shards(a, groundAt(a, b) + 2.6, b, { color: '#e8cc8c', color2: '#ffffff', n: 9, speed: 6, size: 0.22, gravity: 12, life: 0.9 }); }
        fx.ring(x, z, { rad: 8, color: '#a06aff', life: 0.6 }); sfx.play('broke'); g.cam.addShake(0.6); this._rope(false);
        this.task('금줄이 끊어졌습니다!', '산군이 다시 덮쳐 옵니다'); hud.center('금줄이 끊어졌다!', '', 'red');
      });
    } else if (n === 4) { coach.learn('dodge'); this.task(''); } else this._finale();
  }

  // 솔이의 화살
  _arrow(id) {
    const g = this.game, me = g.ents.me, F = () => g.ents.get(id), t0 = this.tiger;
    if (!t0) return;
    const S = () => F() || me, T = () => this.tiger || t0, A = () => Math.atan2(T().x - S().x, T().z - S().z);
    this._play([
      { sec: 1.15, cut: true, on: () => {
        this.say('지금이야! 힘을 모아!', '낯선 궁수');
        this._at(0.45, () => { const s = S(), r = A(), def = resolveAction('archer', kitOf('archer', 0).basic[2]?.id || 'b2', 1); s.r = s.tr = r; if (def) playAction(g, s, kitOf('archer', 0), def, r); });
      }, cam: (k) => { const s = S(), a = A(); return { x: s.x + Math.sin(a) * 0.3, y: s.y + 1.2, z: s.z + Math.cos(a) * 0.3, yaw: a + Math.PI - 0.55 + k * 0.1, pitch: 0.02, dist: 3.4 - k * 0.3, fov: 38 }; } },
      { sec: 1.35, cut: true, on: () => { const t = T(); playBroken(g, t, 30); g.sfx.play('thok'); g.fx.hit(t.x, t.y + 1.7, t.z, { color: '#ffe9a8', crit: true, heavy: true, size: 1.6 }); }, cam: (k) => { const t = T(), a = A(); return { x: t.x, y: t.y + 1.4, z: t.z, yaw: a + 0.75, pitch: 0.12, dist: 7.6 - k * 0.8, fov: 42 }; } },
    ], () => { this.say(''); this._view(Math.atan2(t0.x - me.x, t0.z - me.z)); });
  }

  // 검은 기운이 걷힌 잠깐 사이
  _finale() {
    const g = this.game, me = g.ents.me, { fx, sfx } = g, t = this.tiger;
    this.task(''); if (!t) { this._sleep(); return; }
    const swap = (key, col) => { this._model(t, key); fx.ring(t.x, t.z, { rad: 9, color: col, life: 0.8 }); };
    const { x: X, y, z: Z, r: R } = t;
    this._play([
      { sec: 3.0, cut: true, on: () => {
        g.slow(0.5, 0.4); sfx.play('bloom'); this.pure = true; swap('sangun', '#ffe9a0');
        fx.pillar(t.x, t.z, { color: '#ffe7a0', rad: 2.6, height: 14, life: 1.6 }); fx.smoke(t.x, y + 1.6, t.z, { color: '#2a1650', n: 22, life: 1.2, size: 1.5 });
        fx.glints(t.x, y + 1.8, t.z, { color: '#ffe9a0', n: 24, rad: 2.4, life: 1.8, rise: 1.4 });
      }, cam: (k) => ({ x: t.x + Math.sin(t.r) * 1.4, y: y + 1.7, z: t.z + Math.cos(t.r) * 1.4, yaw: t.r + Math.PI + 0.5 - k * 0.12, pitch: -0.02, dist: 5.6 - k * 1.4, fov: 40 }) },
      { sec: 3.4, on: () => this.say('…아이야. 달아나거라.\n내가 아직 나일 때.', '산군'), cam: (k) => ({ x: t.x + Math.sin(t.r) * 1.7, y: y + 1.85, z: t.z + Math.cos(t.r) * 1.7, yaw: t.r + Math.PI + 0.36 - k * 0.1, pitch: -0.04, dist: 3.8 - k * 0.5, fov: 38 }) },
      { sec: 2.6, on: () => {
        this.say(''); this.pure = false; swap('sangun_dark', '#a06aff'); sfx.play('roar'); this.shakeK = 1;
        fx.smoke(t.x, y + 1.4, t.z, { color: '#2a1650', n: 26, life: 1.1, size: 1.6 });
        this._at(1.0, () => { t.model.play?.('strike', 0.9, { attack: 1 }); sfx.play('gust'); fx.dust(t.x, y, t.z, { n: 14, size: 1, speed: 5, ring: 1.6 }); this.jump = { t: 0, x: t.x, z: t.z, r: t.r + Math.PI + 0.55 }; });
      }, cam: (k) => { const s = this.shakeK = (this.shakeK || 0) * 0.92; return { x: X + rnd(-s, s) * 0.15, y: y + 1.8 + rnd(-s, s) * 0.15 + k * 0.6, z: Z, yaw: R + Math.PI + 0.3, pitch: 0.06, dist: 7 + k * 1.6, fov: 44 }; } },
      { sec: 2.8, cut: true, on: () => { g.ents.setState(me, 0); me.model.setDead?.(true); sfx.play('thud'); this.say('다리에 힘이 풀리고, 누군가 달려오는 소리가 멀어집니다…'); this._at(1.5, () => this._cover(true)); }, cam: (k) => ({ x: me.x, y: groundAt(me.x, me.z) + 0.6, z: me.z, yaw: me.r + 2.6, pitch: 0.5 + k * 0.35, dist: 3.6 + k * 2, fov: 42 }) },
    ], () => this._sleep());
  }
  _sleep() {
    this.phase = 'out'; this._cover(true);
    this.say('이봐, 정신 차려! 조금만 가면 마을이야!', '낯선 궁수', 0, true);
    this.game.coach.learn('dodge');
    setTimeout(() => net.send({ t: 'proGo' }), 2400);
  }

  // 마을에서 눈을 뜬다
  _end(m) {
    const g = this.game, me = g.ents.me, was = this.on;
    this.clear();
    state.me.pro = 0;
    if (!was) return;
    this.el.classList.remove('hidden'); this.el.querySelector('.pro-skip').style.display = 'none';
    this._cover(true, true);
    me.model.setDead?.(false, true); g.player.halt();
    this.shift = ((MORNING - state.day) % 1 + 1.25) % 1 - 0.25;      // 화면의 때를 아침으로 옮기고, 천천히 서버의 때를 따라잡는다
    g.cam.targetDist = 8.6; g.coach.reset(); g.coach.rest = 3;
    const chief = g.ents.get('npc:chief_beomgol');
    if (chief) { me.r = me.tr = Math.atan2(chief.x - me.x, chief.z - me.z); g.cam.yaw = me.r + 0.4; g.cam.initialized = false; }
    if (m.why === 'done') g.hud.center('다음 날 아침', '범골', '');
    setTimeout(() => { this._cover(false); if (g.mode === 'play' && !state.run && !(state.quests.done || []).length && !state.quests.active?.m1) g.open('talk', 'chief_beomgol'); }, 900);
    setTimeout(() => { if (!this.on) { this.el.classList.add('hidden'); this.el.querySelector('.pro-skip').style.display = ''; } }, 1900);
  }

  // ---------------------------------------------------------- 들판의 짧은 장면
  // 첫 장면 밖에서도 쓰는 한두 컷. 서버는 그대로 흘러가므로 짧게, 누르면 바로 넘어간다
  _aside(shots, done) {
    if (this.on || this.cine || this.game.mode !== 'play') return;
    clearTimeout(this._asideT);
    const { yaw, pitch } = this.game.cam;       // 장면은 땅에 붙어 올려다보기도 한다. 끝나면 보던 높이로 돌아온다
    this.el.className = 'pro-ui aside'; void this.el.offsetWidth;
    this._play(shots, () => { const c = this.game.cam; Object.assign(c, { free: null, initialized: false, yaw, pitch, dist: c.targetDist }); this.say(''); done?.(); this._asideT = setTimeout(() => { if (!this.on && !this.cine) this.el.className = 'pro-ui hidden'; }, 600); });
  }
  // 임무에서 부른 우두머리가 나타난다
  boss(id, tries = 12) {
    const g = this.game, t = g.ents.get(id), me = g.ents.me;
    if (!t || t.model.standIn) { if (tries) g.ents.later(0.15, () => this.boss(id, tries - 1)); return; }
    const def = MONSTERS[t.mid], far = Math.min(1.6, 0.55 + t.radius * 0.7);
    this._aside([
      { sec: 1.1, cut: true, on: () => { g.sfx.play('snort'); g.fx.dust(t.x, t.y, t.z, { n: 10, size: 0.8, speed: 3, ring: 1.2 }); }, cam: (k) => ({ x: t.x, y: t.y + t.height * 0.42, z: t.z, yaw: t.r + Math.PI - 0.95 + k * 0.2, pitch: 0.02, dist: 2.6 * far + 1.1, fov: 40 }) },
      { sec: 2.1, cut: true, on: () => {
        t.model.play?.('windup', 0.7, { attack: 2 });
        this._at(0.6, () => { t.model.play?.('strike', 0.8, { attack: 2 }); g.sfx.play('roar'); this.shakeK = 1; g.fx.ring(t.x, t.z, { rad: 6, color: '#a06aff', life: 0.6 }); g.fx.dust(t.x, t.y, t.z, { n: 16, size: 1, speed: 5, ring: 1.6 }); });
        this.name(def.name, def.title);
      }, veil: t, cam: (k) => { const s = this.shakeK = (this.shakeK || 0) * 0.93, a = t.r + Math.PI; return { x: t.x + rnd(-s, s) * 0.12, y: t.y + t.height * 0.66 + rnd(-s, s) * 0.12, z: t.z, yaw: a + 0.45 - k * 0.14, pitch: -0.05, dist: 3 * far + 2.1 - k * 0.6, fov: 44 }; } },
    ], () => { this.name(''); g.cam.yaw = Math.atan2(t.x - me.x, t.z - me.z); });
  }
  // 새 옷을 입은 내 모습을 한 바퀴 비춘다
  wear(id) {
    const g = this.game, me = g.ents.me, it = ITEMS[id], y = me.y, H = me.height || 1.7;
    if (!it) return;
    // 집이나 사람이 앞을 가리지 않는 쪽을 고른다
    const near = [...g.ents.map.values()].filter((e) => e !== me && Math.hypot(e.x - me.x, e.z - me.z) < 6);
    const shut = (r) => { let n = 0; for (let u = -0.8; u < 0.6; u += 0.27) for (let d = 0.8; d < 5; d += 0.5) { const x = me.x + Math.sin(r + u) * d, z = me.z + Math.cos(r + u) * d; if (insideSolid(x, z, 0.5)) n += 1; if (d < 4.5 && near.some((e) => Math.hypot(e.x - x, e.z - z) < 0.7)) n += 0.6; } return n; };
    let a = me.r, low = Infinity;
    for (let i = 0; i < 12; i++) { const r = me.r + i * Math.PI / 6, n = shut(r); if (n < low - 0.01) { low = n; a = r; } }
    this._aside([{ sec: 3.6, cut: true, on: () => {
      me.r = me.tr = a; g.sfx.play('bloom');
      g.fx.pillar(me.x, me.z, { color: '#ffe7a0', rad: 1.1, height: 7, life: 1.2 }); g.fx.glints(me.x, y + 1, me.z, { color: '#ffe9a0', n: 22, rad: 1, life: 1.6, rise: 1.2 });
      this._at(0.5, () => { if (it.name) this.name(it.name, '새 옷을 입었습니다'); });
      this._at(1.6, () => g.fx.glints(me.x, y + 1.1, me.z, { color: '#ffffff', n: 12, rad: 0.8, life: 1.4, rise: 0.8 }));
    }, cam: (k) => ({ x: me.x, y: y + H * (0.5 + ease(k) * 0.13), z: me.z, yaw: a + Math.PI - 0.75 + ease(k) * 1.2, pitch: 0.06, dist: 4.8 - ease(k) * 1.1, fov: 36 }) }], () => { this.name(''); g.hud.toast('마을의 침선장에게 가면 옷을 갈아입거나 새로 살 수 있습니다', 'good', true); });
  }
  // 우두머리를 비추는 동안 카메라 앞을 막고 선 사람은 잠시 감춘다
  veil() {
    const t = this.cine?.shots[this.cine.i]?.veil, F = this.game.cam.free;
    if (!t || !F) return;
    const dx = -Math.sin(F.yaw) * F.dist, dz = -Math.cos(F.yaw) * F.dist;
    for (const e of this.game.ents.map.values()) {
      if (e === t || !e.group) continue;
      const px = e.x - F.x, pz = e.z - F.z, k = Math.max(0.1, Math.min(1.2, (px * dx + pz * dz) / (F.dist * F.dist)));
      if (Math.hypot(px - dx * k, pz - dz * k) < 1.3) e.group.visible = false;
    }
  }
  name(t, sub = '') { const el = this.q('.pro-name'); el.classList.toggle('on', !!t); if (t) { el.children[0].textContent = t; el.children[1].textContent = sub; } }

  // ---------------------------------------------------------- 장면 넘기기
  _play(shots, done) { this.cine = { shots, i: -1, t: 0, done, at: [] }; document.body.classList.add('pro-cine'); this.el.classList.add('cine'); this.game.input.reset(); this.game.player.halt(); this._next(); }
  _at(sec, fn) { this.cine?.at.push([sec, fn]); }
  _next() {
    const c = this.cine;
    for (const [, fn] of c.at.splice(0)) fn();      // 건너뛰어도 일어날 일은 일어난다
    if (this.cine !== c) return;
    const S = c.shots[++c.i];
    c.t = 0;
    if (!S) { this.cine = null; document.body.classList.remove('pro-cine'); this.el.classList.remove('cine'); c.done(); return; }
    S.on?.();
    const F = S.cam(0), cam = this.game.cam;
    if (S.cut || !cam.free) { Object.assign(cam, { yaw: F.yaw, pitch: F.pitch, dist: F.dist, tx: F.x, ty: F.y, tz: F.z }); cam.camera.fov = F.fov; cam.camera.updateProjectionMatrix(); cam._fovOn = true; }
    cam.free = F;
  }

  // 몸을 갈아입힌다(검은 기운이 걷히고, 다시 물든다)
  _model(ent, key) {
    if (ent.model.standIn) return;
    this.game.ents.remodel(ent, key === 'sangun' ? createMountainTiger() : createMonster(key));
  }

  // 장승 사이에 친 금줄: 왼새끼에 흰 종이를 끼웠다
  _rope(on) {
    if (on === !!this.rope) return;
    if (!on) { this.rope.traverse((o) => o.geometry?.dispose()); this.rope.removeFromParent(); this.rope = null; return; }
    const G = this.rope = new THREE.Group(), a = [-58.3, -36.3], b = [-65.7, -43.7], P = [], N = 22;
    const ya = groundAt(...a) + 2.75, yb = groundAt(...b) + 2.75;
    for (let i = 0; i <= N; i++) { const k = i / N; P.push(new THREE.Vector3(mix(a[0], b[0], k), mix(ya, yb, k) - Math.sin(k * Math.PI) * 0.55, mix(a[1], b[1], k))); }
    const tint = (g, c) => { const col = new THREE.Color(c), n = g.attributes.position.count, A = new Float32Array(n * 3); for (let i = 0; i < n; i++) A.set([col.r, col.g, col.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(A, 3)); return g; };
    const mat = this.ropeMat ||= makeToon({ side: THREE.DoubleSide });
    G.add(new THREE.Mesh(tint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 44, 0.075, 7), '#dcbd7c'), mat));
    for (let i = 2; i < N - 1; i += 2) {
      const p = P[i], r = Math.atan2(b[0] - a[0], b[1] - a[1]) + Math.PI / 2;
      for (const [dx, dy, w] of [[-0.05, -0.2, 0.2], [0.07, -0.47, 0.2], [-0.03, -0.74, 0.18]]) { const m = new THREE.Mesh(tint(new THREE.PlaneGeometry(w, 0.3), '#fffdf4'), mat); m.position.set(p.x + Math.sin(r + Math.PI / 2) * dx, p.y + dy, p.z + Math.cos(r + Math.PI / 2) * dx); m.rotation.set(0, r, (i % 4 ? 1 : -1) * 0.12); G.add(m); }
    }
    this.game.world.scene.add(G);
  }

  // ---------------------------------------------------------- 매 프레임
  // 화면에 보일 때: 첫 장면은 밤. 끝나면 아침에서 시작해 서버의 때를 천천히 따라잡는다
  day(d, dt) {
    if (this.on) return NIGHT;
    if (!this.shift) return d;
    const s = this.shift - Math.sign(this.shift) * Math.min(Math.abs(this.shift), dt / DAY_LENGTH);
    this.shift = s;
    return ((d + s) % 1 + 1) % 1;
  }
  update(dt) {
    if (!this.on && !this.cine) return;
    const g = this.game, me = g.ents.me, t = this.tiger, { fx, cam } = g;
    if (this.cine) {
      const c = this.cine; c.t += dt;
      const due = c.at.filter((a) => a[0] <= c.t);
      if (due.length) { c.at = c.at.filter((a) => a[0] > c.t); for (const [, fn] of due) fn(); }
      if (this.cine === c) { const S = c.shots[c.i]; if (c.t >= S.sec) this._next(); else cam.free = S.cam(c.t / S.sec); }
    }
    if (!this.on) return;
    if (t && !t.model.standIn) {
      if (this.jump) { const j = this.jump; j.t += dt; const k = Math.min(1, j.t / 0.9); t.x = t.tx = j.x + Math.sin(j.r) * k * 26; t.z = t.tz = j.z + Math.cos(j.r) * k * 26; t.r = t.tr = j.r; t.hy = Math.sin(k * Math.PI) * 7; t.hvy = 0; if (k >= 1) { t.group.visible = false; t.gone = true; } }
      t.taint = !this.pure;
    }
    if (this.phase !== 'on' || this.cine) return;
    const at = roadAt(me.x, me.z);
    // 카메라: 달릴 때는 길을, 싸울 때는 상대를 향해 저절로 돈다. 손으로 돌리면 그쪽을 따른다
    let to = null;
    if (this.step === 1) { to = roadPos(at.d + 5)[2]; cam.wide += (7 - cam.wide) * Math.min(1, dt * 2); } else {
      cam.wide += (0 - cam.wide) * Math.min(1, dt * 2);
      const foe = this.step === 2 ? [...g.ents.map.values()].find((e) => e.kind === 'm' && !e.dead && e !== t) : t;
      if (foe) to = Math.atan2(foe.x - me.x, foe.z - me.z); else if (this.step === 2) to = roadPos(at.d + 5)[2];
    }
    if (g.input.camTouches.size) this.turned = g.ents.clock;
    if (to !== null && g.ents.clock - (this.turned ?? -9) > 1.5) cam.yaw += angleDiff(to, cam.yaw) * Math.min(1, dt * 1.6);
    if (this.step === 1) {
      this.q('.pro-task em i').style.width = Math.min(100, ((at.d - PRO.start) / (PRO.pass - PRO.start)) * 100) + '%';
      if (this.from && Math.hypot(me.x - this.from.x, me.z - this.from.z) > 7) { this.from = null; g.coach.hide('run'); }
      if (t) this.q('.pro-vig').style.opacity = Math.max(0, Math.min(1, (13 - Math.hypot(t.x - me.x, t.z - me.z)) / 9));
      if ((this.acc.wisp -= dt) < 0) {      // 길을 알려 주는 반딧불
        this.acc.wisp = 0.12;
        const [x, z] = roadPos(Math.min(GATE + 12, at.d + rnd(6, 30)), rnd(-1.6, 1.6));
        fx.glints(x, groundAt(x, z) + rnd(0.5, 1.8), z, { color: '#ffe48a', n: 2, rad: 0.6, life: 1.5, size: 0.42, rise: 0.4 });
      }
    }
  }
}

// 절기 잔치를 게임에 잇는다: 날짜가 되면 범골 마을 동쪽에 마당을 짓고 사람을 세우고, 놀이와 풍속을 연다.
//   자리와 셈은 shared/festival.js, 서버는 server/game/festival.js, 모형은 place.js, 놀이마다의 화면은 bell·yut·jwi·swing·songpyeon·dance.js, 풍속은 rite.js, 이야기 창은 ui/p_fest.js
import * as THREE from 'three';
import { FEST, FT, FESTS, GAMES, RITES, nextFest, daysTo, cleanFt } from '@shared/festival.js';
import { toWorld } from '@shared/nightmarket.js';
import { landNo } from '@shared/world.js';
import { angleDiff } from '@shared/noise.js';
import { state, events, serverNow, load, store } from '../state.js';
import { net } from '../net.js';
import { createCharacter } from '../models/character.js';
import { groundAt } from '../engine/terrain.js';
import { closePanels, openPanel } from '../ui/panels.js';
import { placeBubble } from '../ui/bubble.js';
import { h } from '../ui/dom.js';
import { mark } from '../ui/marks.js';
import { buildFest } from './place.js';
import { BellGame } from './bell.js';
import { YutGame } from './yut.js';
import { FireGame } from './jwi.js';
import { SwingGame } from './swing.js';
import { CakeGame } from './songpyeon.js';
import { RingDance } from './dance.js';
import { Rite } from './rite.js';
import { Ring } from '../nm/ring.js';
import { Decor } from './decor.js';

const PI = Math.PI, SEE = 130, DROP = 165, rand = (a, b) => a + Math.random() * (b - a), one = (a) => a[Math.floor(Math.random() * a.length)];
const PLAY = { bell: BellGame, yut: YutGame, jwi: FireGame, geune: SwingGame, song: CakeGame, dance: RingDance, ssireum: Ring };
// 주인이 서거나 앉는 곳: 그 모형 안의 자리 [x, z, 높이, 앉기, 돌아볼 쪽]
const SEAT = { yut: ['yut', -0.62, -2.02, 0.05, 1, 0], sebae: ['sebae', 0, -0.5, 0.17, 1, 0], bureom: ['bureom', 0, -0.12, 0.04, 1, 0], song: ['song', 0, -0.5, 0.04, 1, 0], shop: ['shop', 0, -0.25, 0, 0, 0], changpo: ['changpo', 0.42, -0.1, 0, 0, 0] };
// 잔치 구경 온 사람들 [생김새, x, z, 보는 쪽, 하는 일]
const CROWD = {
  hae: [['child', 1.6, 2.6, 2.7, 'cheer'], ['potter', 3.6, -12.2, PI, 'pray', 0.4], ['villager_f', 5.6, -12.4, PI + 0.15, 'pray', 0.4], ['carpenter', 2.7, 8.8, -2.5, 'talk'], ['painter', 1.6, 7.9, 0.8, 'talk'], ['child', -5.6, 5.6, -1.9, 'cheer']],
  seol: [['child', 2.4, -3.2, 2.7, 'bow'], ['child', 3.2, -2.6, 2.7, 'clap'], ['villager_f', 2.7, 8.8, -2.5, 'talk'], ['lady', 1.6, 7.9, 0.8, 'talk'], ['warrior', -1.0, -6.6, -1.0, 'cheer'], ['tailor', -6.2, 8.6, -2.6, 'watch']],
  boreum: [['child', -1.7, -6.2, PI, 'cheer'], ['villager_f', 2.8, -6.6, PI, 'pray'], ['carpenter', 4.0, -7.6, -2.4, 'watch'], ['potter', 2.7, 8.8, -2.5, 'talk'], ['painter', 1.6, 7.9, 0.8, 'talk'], ['child', -2.6, -5.4, PI - 0.4, 'cheer']],
  dano: [['child', 3.6, 1.0, -0.95, 'cheer'], ['villager_f', -3.7, 1.2, 1.0, 'clap'], ['carpenter', -3.9, 6.0, 2.1, 'watch'], ['merchant', 3.9, 6.2, -2.2, 'watch'], ['lady', -0.4, -6.4, PI, 'clap'], ['child', 1.4, -6.8, PI + 0.5, 'cheer']],
  hangawi: [['child', 3.5, -4.0, -0.6, 'cheer'], ['potter', 3.6, -12.2, PI, 'pray', 0.4], ['villager_f', 5.6, -12.4, PI + 0.15, 'pray', 0.4], ['granny', -5.8, 6.4, 1.9, 'talk'], ['child', 2.7, 8.8, -2.5, 'dance'], ['painter', 6.6, -2.0, -1.2, 'watch']],
};
const CHAT = {
  cheer: ['와아, 잔치다!', '나도! 나도 할래!', '하나 더! 하나 더!'], clap: ['잘한다!', '한 번 더 하소!', '얼씨구!'], watch: ['소싯적엔 나도 좀 했는데…', '오늘은 일 안 해도 되는 날이지.', '음식 냄새에 홀려서 왔소.'],
  talk: ['올해는 풍년이겠지요?', '옷이 참 곱네요.', '이따가 떡 좀 싸 가요.'], pray: ['식구들 다 무탈하게…', '올해는 범이 안 내려오게…', '…조용히, 지금 소원 비는 중이에요.'], bow: ['세뱃돈 얼마나 받았어?', '다리가 저려…'], dance: ['강강술래!', '돌고 돌고 또 돌고!'],
};
const ACT = { cheer: [['e_cheer', 2.4], ['e_clap', 2.8], ['e_wow', 2]], clap: [['e_clap', 3], ['e_laugh', 2.6]], watch: [['talk', 1.7], ['nod', 1.4], ['e_shrug', 2.2]], talk: [['talk', 1.7], ['e_laugh', 2.4], ['nod', 1.4]], bow: [['e_deepbow', 3], ['e_clap', 2.4]], pray: [], idle: [['talk', 1.7], ['e_wave', 2], ['nod', 1.4]], sit: [] };
const _v = new THREE.Vector3();

// 손 단추에는 짧게 쓴다
const SHORT = { '연 띄우는 자리': '연날리기', '쥐불 놓는 논두렁': '쥐불놀이', '해맞이 언덕': '해맞이', '달맞이 언덕': '달맞이', '강강술래 마당': '강강술래', '창포물 항아리': '창포물', '부럼 소쿠리': '부럼' };
export class Fest {
  constructor(game) {
    this.game = game; this.play = null; this.M = null; this.folk = []; this.queue = []; this.talkK = -1; this.sayT = 2; this.t = 0; this.shake = 0; this.T = 'fest'; this.day = null; this.decor = new Decor(game); this.back = null;
    net.on('fest', (m) => this._msg(m)); events.on('welcome', () => { setTimeout(() => this._hello(), 5200); });
    events.on('panel', (m) => { const k = m.open && m.name === 'fest' ? m.arg | 0 : -1; if (k >= 0 || this.talkK >= 0) this.talk(k); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.play && !this.play.done) this.quit('자리를 비워 판을 물렀습니다.'); });
  }
  get on() { return !!this.play; }
  get spot() { return state.fest ? FEST : null; }
  get F() { return state.fest ? FESTS[state.fest.id] : null; }
  far(me = state.me) { return this.spot && me && !state.run && !state.room && landNo(me.z) === landNo(FEST.z) ? Math.hypot(FEST.x - me.x, FEST.z - me.z) : Infinity; }
  near(p) { return !!this.spot && Math.hypot(FEST.x - p.x, FEST.z - p.z) < 42; }
  front(k) { return this.F ? toWorld(FEST, ...this.F.stalls[k].at) : null; }

  // ---------------------------------------------------------- 서버의 말
  _msg(m) {
    const g = this.game, me = g.ents.me; if (m.ft) state.ft = cleanFt(m.ft);
    switch (m.s) {
      case 'open': case 'shut': {
        const was = state.fest; state.fest = m.f || null; if (this.on) this.quit(); if (this.M) this._drop();
        if (m.s === 'open') this._hello(); else if (was) g.hud.toast(`${FESTS[was.id].name} 잔치가 끝났습니다. 모은 복은 다음 잔치에도 쓸 수 있습니다.`); break;
      }
      case 'go': this._go(m); break;
      case 'end': if (this.play?.end) { m.ok = m.g === 'ssireum' ? m.pts >= 62 : m.star > 0; m.score = m.pts; this.play.end(m); } else if (m.g === 'kite') this._kite(m); break;
      case 'rite': this._rite(m); break;
      case 'got': g.sfx.play('clear'); this._joy(); break;
      case 'here': this.back = 1; g.sfx.play('nmOpen'); g.hud.toast('꽃가마가 잔치 마당에 내려 주었습니다. 돌아갈 때도 태워 드립니다.', 'good'); break;
      case 'home': this.back = null; g.sfx.play('hop'); break;
      case 'bells': if (state.fest) state.fest.bells = m.n; if (m.all) this._all(m); break;
      case 'bow': { const e = g.ents.get(m.id); if (e?.model) e.model.play(m.r === 'sebae' ? 'e_deepbow' : 'f_wish', 3.6); break; }
    }
    events.emit('fest', m); void me;
  }
  // 들어왔을 때 한 번: 오늘 처음이면 잔치를 알린다
  _hello() {
    const f = state.fest, g = this.game; if (!f || !state.me || state.me.lv < FT.lv || state.run) return; const k = f.key + ':' + state.ft.day; if (load('tigerhill.fest') === k) return; store('tigerhill.fest', k);
    g.hud.toast(FESTS[f.id].hello, 'good'); g.sfx.play('nmOpen');
  }
  _joy() { const f = this.folk.find((q) => q.k === this.talkK); if (f) { f.m.play(one(['e_clap', 'e_laugh', 'e_thumb']), 2.4); f.busy = 2.4; f.m.setExpr?.('laugh'); } }
  _kite(m) { const g = this.game; setTimeout(() => { if (m.bok) g.hud.toast(`별 ${m.star}개! 복 +${m.bok}`, 'good'); }, 1400); }
  // 온 마을이 친 종이 백여덟 번을 채웠다
  _all(m) {
    const g = this.game, c = toWorld(FEST, -5, -7), y = groundAt(...c); g.hud.center('백여덟 번째 종이 울렸습니다', `${m.name}이(가) 묵은해를 보내고 새해를 열었습니다`.replace('이(가)', '님이'), 'gold'); g.sfx.play('nmCheer');
    if (this.far() < 90) for (let i = 0; i < 7; i++) g.fx.later(0.3 + i * 0.35, () => { const x = c[0] + rand(-9, 9), z = c[1] + rand(-9, 9), h2 = y + rand(9, 14); g.fx.burst(x, h2, z, { rad: 2.4, color: one(['#ffd24a', '#ff7a5a', '#7ad0ff', '#c89aff']), life: 0.6, smoke: false }); g.fx.glints(x, h2, z, { color: '#ffe9a8', n: 18, rad: 3, life: 1.6, rise: -1.4 }); });
  }

  // ---------------------------------------------------------- 손님
  interact(ent) {
    if (!this.M || !state.fest || this.on || !state.me || state.me.lv < FT.lv) return null; let best = null, bd = 3.2;
    for (const f of this.folk) { if (f.k < 0) continue; const [x, z] = this.front(f.k), d = Math.min(Math.hypot(ent.x - x, ent.z - z), Math.hypot(ent.x - f.x, ent.z - f.z) + 0.4); if (d < bd) { bd = d; best = f; } }
    return best && { type: 'fest', key: best.k, label: SHORT[this.F.stalls[best.k].name] || this.F.stalls[best.k].name, icon: 'chat' };
  }
  open(k) { const f = this.folk.find((q) => q.k === k), me = this.game.ents.me; if (f && me) me.r = Math.atan2(f.x - me.x, f.z - me.z); this.game.riding.off(); openPanel('fest', k); }
  talk(k) {
    const g = this.game, w = k >= 0 ? this.queue.findIndex((q) => q.k === k) : -1; if (w >= 0) this._folk(this.queue.splice(w, 1)[0]);
    const f = k >= 0 && this.folk.find((q) => q.k === k); document.body.classList.toggle('talking', !!f); this.talkK = f ? k : -1;
    if (!f) { g.cam.talk(null); g.world.lights.setGroup('nmface', []); return; }
    const sat = !!f.sit, H = f.m.height || 1.75, D = 1.02 + H * 0.98, a = f.r + 0.34, y = f.y + (sat ? H * 0.44 : H * 0.745), s = Math.min(0.74, 0.34 * g.world.camera.aspect) * (D / 2.6);
    g.cam.talk({ x: f.x + Math.cos(a) * s, y, z: f.z - Math.sin(a) * s, yaw: a + PI, pitch: sat ? 0.14 : 0.05, dist: D, fov: 34 });
    this.eye = { x: f.x + Math.sin(a) * D, z: f.z + Math.cos(a) * D }; f.busy = 0; if (!sat) f.m.gesture?.(); g.world.lights.setGroup('nmface', [{ x: f.x + Math.sin(a + 0.6) * 1.9, y: f.y + H * 0.95, z: f.z + Math.cos(a + 0.6) * 1.9, s: 1, bare: true, i: 0.42 }]);
  }
  push(out, rad) {
    if (!this.M) return; const p = (x, z, r) => { const dx = out[0] - x, dz = out[1] - z, d2 = dx * dx + dz * dz, q = r + rad; if (d2 < q * q) { const d = Math.sqrt(d2) || 1e-3; out[0] = x + dx / d * q; out[1] = z + dz / d * q; } };
    for (const [x, z, r] of this.M.solids) if (Math.abs(out[0] - x) < 3.4 && Math.abs(out[1] - z) < 3.4) p(x, z, r); for (const f of this.folk) if (!f.up) p(f.x, f.z, 0.4);
  }
  shadows(contact) { if (this.M) for (const f of this.folk) if (f.seen && !f.air) contact.add(f.gx ?? f.x, f.gy ?? f.y, f.gz ?? f.z, 0.48 * (f.m.scale || 1)); this.play?.shadows?.(contact); }

  // ---------------------------------------------------------- 세우고 거두기
  _build() {
    const g = this.game, id = state.fest.id, M = this.M = buildFest(id); g.world.scene.add(M.root); this.q = g.world.quality; for (const l of M.lamps) l.i = this.q === 'high' ? 0.24 : 0.4; g.world.lights.setGroup('fest', M.lamps);
    const S = FESTS[id].stalls.map((s, k) => {
      const e = SEAT[s.id], P = e && M.kinds[e[0]]; if (!P) return { look: s.look, x: s.x, z: s.z, r: s.r, job: 'idle', h: 0, k, sit: 0 };
      const yaw = P.g.userData.yaw ?? 0, c = Math.cos(yaw), n = Math.sin(yaw), L = P.g.userData.at; return { look: s.look, x: L[0] + e[1] * c + e[2] * n, z: L[1] - e[1] * n + e[2] * c, r: yaw + e[5], job: e[4] ? 'sit' : 'idle', h: e[3], k, sit: e[4] };
    });
    const C = CROWD[id].map(([look, x, z, r, job, up = 0]) => ({ look, x, z, r, job, h: up, k: -1, sit: 0 })); this.queue = [...S, ...(this.q === 'low' ? C.slice(0, 1) : this.q === 'mid' ? C.slice(0, 4) : C)]; this.gap = 0;
  }
  _folk(o) {
    const g = this.game, m = createCharacter({ npcLook: o.look, seed: 11 + this.folk.length * 7 + o.x * 3 | 0 }), [x, z] = toWorld(FEST, o.x, o.z), y = groundAt(x, z) + o.h;
    m.inWorld = true; const f = { ...o, m, x, y, z, r: FEST.r + o.r, r0: FEST.r + o.r, wait: rand(2, 7), t: rand(0, 9), busy: 0, seen: true, up: o.h > 0.2, lx: o.x, lz: o.z };
    if (o.sit) m.setSit?.({ h: 0.03, low: true, easy: true }); if (o.job === 'pray') m.play('f_wish', 9999, { loop: true }); if (o.job === 'dance') m.play('e_dance', 9999, { loop: true }); if (o.job === 'cheer' || o.job === 'clap') m.setExpr?.('bright');
    m.group.position.set(x, y, z); m.group.rotation.y = f.r; g.world.scene.add(m.group); this.folk.push(f); return f;
  }
  _drop() {
    if (!this.M) return; for (const f of this.folk) { f.m.group.removeFromParent(); f.m.dispose?.(); f.el?.remove(); } this.folk = []; this.queue = []; this.M.dispose(); this.M = null; this.game.world.lights.setGroup('fest', []); if (this.talkK >= 0) { closePanels(); this.talk(-1); }
  }
  clear() { this.play?.close(); this.play = null; this.day = null; document.body.classList.remove('nm-on'); this._drop(); this.decor.set(null); }

  // ---------------------------------------------------------- 놀이
  start(k) { if (this.F?.stalls[k]?.g === 'kite') closePanels(); net.send({ t: 'fest', a: 'play', k }); }
  _open() {
    const g = this.game; this.play?.close(); closePanels(); g.nav.stop(); g.input.reset(); g.player.attackHeld = false; g.brush.clear(); g.dangers.length = 0; for (const f of this.folk) this.free(f);
    g.ents.me.model.setMove(0); g.ents.me.model.stop?.(); document.body.classList.add('nm-on');
  }
  _go(m) { if (!this.M || !PLAY[m.g]) { net.send({ t: 'fest', a: 'stop' }); return; } while (this.queue.length) this._folk(this.queue.shift()); this._open(); this.k = m.k; this.play = m.g === 'ssireum' ? new Ring(this, 3, m.seed) : new PLAY[m.g](this, m.seed, m.k); }
  _rite(m) { if (!this.M) { this.game.hud.toast(`${RITES[m.r].name}를 마쳤습니다. 복 ${m.bok}을 받았습니다.`, 'good'); return; } this._open(); this.play = new Rite(this, m); }
  quit(text) {
    const P = this.play; if (!P) return; if (!P.sent) net.send({ t: 'fest', a: 'stop' }); P.close(); this.play = null; this.day = null; document.body.classList.remove('nm-on'); for (const f of this.folk) this.free(f);
    const g = this.game, me = g.ents.me; if (me) { me.model.stop?.(); me.model.setExpr?.(''); me.model.nm = null; me.group?.rotation.set(0, me.r, 0); } g.cam.talk(null); g.world.lights.setGroup('nmface', []); if (text) g.hud.toast(text);
  }
  again() { const k = this.k; this.quit(); this.start(k); }
  shop() { const k = this.F?.stalls.findIndex((s) => s.shop) ?? -1; this.quit(); if (k >= 0) this.open(k); }
  free(f) { f.over = null; f.air = false; f.gx = f.gy = f.gz = undefined; f.m.nm = null; f.m.group.rotation.set(0, f.r, 0); f.m.lookYaw = 0; if (f.job === 'pray') f.m.play('f_wish', 9999, { loop: true }); else if (f.job === 'dance') f.m.play('e_dance', 9999, { loop: true }); else { f.m.stop(); if (f.sit) f.m.setSit?.({ h: 0.03, low: true, easy: true }); } }
  one(look) { return this.folk.find((f) => f.look === look); }
  who(id) { const k = this.F?.stalls.findIndex((s) => s.id === id); return this.folk.find((f) => f.k === k); }
  // 끝난 뒤의 판: 별과 받은 복
  sheet(S, k, r, title, sub, nums) {
    if (S.box) return; const m = S.res, g = this.game, left = m.left, star = (i) => h('i', { class: 'ft-star' + (i < m.star ? ' on' : ''), style: { animationDelay: 0.15 + i * 0.16 + 's' }, html: mark('star') });
    S.box = h('div', { class: 'nb-end' + (m.star ? ' win' : '') }, h('div', { class: 'nb-in ft-in' }, h('small', null, GAMES[m.g].name), h('div', { class: 'ft-stars' }, [0, 1, 2].map(star)), h('b', null, title), h('p', null, sub), h('div', { class: 'nb-nums' }, [...(nums || []), ['점수', `${m.pts}점${m.top ? ' 최고!' : ''}`], ['받은 복', m.bok ? '+' + m.bok : '0']].slice(-4).map(([t, v]) => h('span', null, h('em', null, v), t))),
      h('p', { class: 'nb-more' }, m.bok ? `오늘 복을 받을 수 있는 판이 ${left}번 남았습니다` : '오늘 몫의 복은 다 받았습니다. 놀이는 언제든 됩니다'),
      h('div', { class: 'nb-btns' }, h('button', { class: 'btn', onclick: () => this.quit() }, '그만하기'), h('button', { class: 'btn gold', onclick: () => this.again() }, '한 판 더'))));
    S.box.addEventListener('pointerdown', (e) => e.stopPropagation()); S.el.append(S.box); g.sfx.play(m.star ? 'clear' : 'fail'); void k; void r;
  }

  // ---------------------------------------------------------- 프레임
  step(dt) { this.play.step(dt); }
  after(dt) {
    const g = this.game, me = g.ents.me; if (!me?.group) return;
    if (this.on) { const c = this.play.center; if (c) for (const e of g.ents.map.values()) if (e !== me && e.group && Math.hypot(e.x - c[0], e.z - c[1]) < 6.5) { e.group.visible = false; if (e.horse) e.horse.group.visible = false; } this.play.after(dt); }
    else if (this.talkK >= 0) {
      const T = this.folk.find((q) => q.k === this.talkK), E = this.eye; if (!T) return; const dx = E.x - T.x, dz = E.z - T.z, L = dx * dx + dz * dz, block = (x, z) => { const px = x - T.x, pz = z - T.z, t = Math.max(0.1, Math.min(1.15, (px * dx + pz * dz) / L)); return Math.hypot(px - dx * t, pz - dz * t) < 1.15; };
      for (const e of g.ents.map.values()) if (e.group && (e.isMe || e.mate || block(e.x, e.z))) { e.group.visible = false; if (e.horse) e.horse.group.visible = false; } for (const f of this.folk) f.cut = f !== T && block(f.x, f.z);
    }
    if (this.shake > 0.003) { const p = g.world.camera.position, t = performance.now() / 1000, s = this.shake; p.x += Math.sin(t * 91) * s * 0.5; p.y += Math.sin(t * 77 + 1) * s * 0.5; p.z += Math.sin(t * 83 + 2) * s * 0.5; this.shake *= Math.pow(0.004, dt); } else this.shake = 0;
  }
  update(dt) {
    const g = this.game, me = g.ents.me; if (!me) return; this.t += dt; const out = !!state.run || !!state.room, d = state.fest && !out ? Math.hypot(me.x - FEST.x, me.z - FEST.z) : Infinity; this.decor.set(state.fest?.id || null); this.decor.update(dt, me, out);
    if (this.M && !this.on && (out || !state.fest || d > DROP || this.q !== g.world.quality || this.M.f !== state.fest.id)) this._drop();
    if (!this.M && state.fest && d < SEE && landNo(me.z) === landNo(FEST.z)) { try { this._build(); } catch (e) { console.error('잔치 마당을 짓지 못했습니다', e); this._drop(); } }
    if (this.M) this._people(dt, me);
  }
  _people(dt, me) {
    const g = this.game, cam = g.world.camera, q = g.world.quality; if (this.queue.length && (this.gap = (this.gap || 0) - dt) <= 0) { this.gap = 0.06; try { this._folk(this.queue.shift()); } catch (e) { console.error('잔치 사람 만들기 실패', e); } }
    if (this.M.move.log && !this.on) this.M.move.log.position.z = 1.72; if (this.M.move.swing && !(this.play instanceof SwingGame)) this.M.move.swing.rotation.x = Math.sin(this.t * 1.1) * 0.05;
    for (const b of this.M.move.bells || []) b.rotation.z = Math.sin(this.t * 1.7 + b.position.z) * 0.06 + (b.userData.hit = Math.max(0, (b.userData.hit || 0) - dt)) * Math.sin(this.t * 30) * 0.5;
    for (const f of this.folk) {
      const m = f.m, dMe = Math.hypot(me.x - f.x, me.z - f.z), v = f.seen = !f.cut && dMe < 72; f.cut = false; m.group.visible = v; if (!v) { f.t += dt; continue; } f.t += dt; f.busy = Math.max(0, f.busy - dt);
      if (!f.over) {
        const talk = this.talkK === f.k && f.k >= 0, T = talk ? this.eye : f.job !== 'pray' && dMe < 6.5 ? me : null, off = T ? angleDiff(Math.atan2(T.x - f.x, T.z - f.z), f.r) : 9; m.lookYaw = Math.abs(off) < 1.7 ? off : 0;
        if (!m.sit && !m.action && (f.wait -= dt) <= 0 && !talk && ACT[f.job]?.length) { m.play(...one(ACT[f.job])); f.wait = rand(4, 10); } m.group.position.set(f.x, f.y, f.z); m.group.rotation.y = f.r;
      }
      m.update(dt); const ol = Math.hypot(cam.position.x - f.x, cam.position.z - f.z) < (q === 'high' ? 40 : q === 'mid' ? 22 : 13); if (ol !== f.ol) { f.ol = ol; m.setOutline?.(ol); }
    }
    this._say(dt, me, cam);
  }
  _say(dt, me, cam) {
    if (!this.on && this.talkK < 0 && (this.sayT -= dt) <= 0) { const near = this.folk.filter((f) => f.seen && !f.el && Math.hypot(me.x - f.x, me.z - f.z) < (f.k >= 0 ? 11 : 8)); this.sayT = rand(2.8, 5); if (near.length) { const f = one(near); this.tell(f, f.k >= 0 ? one(this.F.stalls[f.k].say) : one(CHAT[f.job] || CHAT.talk)); if (!f.over && !f.m.action && !f.m.sit) f.m.gesture?.(); } }
    for (const f of this.folk) if (f.el) { if ((f.sayT -= dt) <= 0 || !f.seen || this.talkK >= 0) { f.el.remove(); f.el = null; continue; } const p = f.m.group.position; _v.set(p.x, p.y + (f.m.sit ? 0.78 : 1) * (f.m.height || 1.7) + 0.24, p.z).project(cam); placeBubble(f.el, _v); }
  }
  tell(f, text, sec = 3.4) { f.el?.remove(); const el = f.el = document.createElement('div'); el.className = 'say'; el.textContent = text; (this.play?.el || this.game.ents.platesEl).append(el); f.sayT = sec; }

  // ---------------------------------------------------------- 길 안내
  tip() { const n = nextFest(serverNow()); return n ? `다음 잔치는 ${FESTS[n.id].name}입니다. ${daysTo(n, serverNow())}일 뒤에 열립니다.` : '지금은 잔치가 없습니다.'; }
  goal(k) { const F = this.F; if (!F) return null; const i = F.stalls.findIndex((s) => s.id === k || s.g === k); if (i < 0) { const [x, z] = toWorld(FEST, 0, 9.6); return { type: 'point', x, z, r: 3, label: F.name + ' 잔치', area: '범골 마을 동쪽' }; } const [x, z] = this.front(i); return { type: 'panelAt', panel: 'fest', arg: i, x, z, r: 2, label: F.stalls[i].name, area: F.name + ' 잔치' }; }
  walk() { if (!this.spot) return; const [x, z] = toWorld(FEST, 0, 9.6); this.game.nav.toPoint(x, z, this.F.name + ' 잔치'); }
  ride() { closePanels(); net.send({ t: 'fest', a: 'ride' }); }
  home() { closePanels(); net.send({ t: 'fest', a: 'back' }); }
}

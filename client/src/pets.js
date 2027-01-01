// 요괴 길들이기의 화면: 약해진 요괴 앞에서 좋아하는 것을 건네고, 부적 석 장을 그려 붙인다. 곁의 요괴가 부리는 재주, 드문 빛깔 알림도 여기서 그린다.
//   규칙은 server/game/pets.js, 자료는 shared/pets.js, 작은 몸은 models/petbeast.js, 요괴첩 창은 ui/p_pets.js
import * as THREE from 'three';
import { PETS, PET_ARTS, PET_GIVES, PET_MAX, HUES, TAME, GIVES, GIVE_IDS, petLv, petName, tameNo, kindsOf } from '@shared/pets.js';
import { PATTERNS, GRADES } from '@shared/talisman.js';
import { MONSTERS } from '@shared/monsters.js';
import { ITEMS } from '@shared/items.js';
import { josa } from '@shared/josa.js';
import { state, events, countItem } from './state.js';
import { net } from './net.js';
import { h } from './ui/dom.js';
import { uiIcon, itemIcon } from './ui/icons.js';
import { skillArt } from './ui/skillart.js';
import { petPic } from './ui/portrait.js';
import { openPanel, isPanelOpen } from './ui/panels.js';
import { insideSolid } from '@shared/collision.js';
import { paperMesh } from './talfx.js';
import { dye, stickPaper } from './models/petbeast.js';
import { buzz } from './impact.js';
import './ui/pets.css';

const rnd = (a, b) => a + Math.random() * (b - a), hypot = Math.hypot, lerp = (a, b, k) => a + (b - a) * k;
const SPOTS = [{ sx: 0, sy: 0.72, tilt: 0 }, { sx: -0.4, sy: 0.52, tilt: 0.16 }, { sx: 0.4, sy: 0.44, tilt: -0.14 }];      // 석 장이 붙는 자리: 이마, 몸의 왼쪽과 오른쪽
const GRADE_COLOR = ['#8a93a3', '#c8d0dc', '#8ee6b0', '#8ac4ff', '#ffd45a'];
export const hueName = (v, name) => (v ? `${HUES[v].name} ${name}` : name);
export const canTame = () => !!state.pets.ok || 'yo1' in (state.quests.active || {}) || (state.quests.done || []).includes('yo1');
const _v = new THREE.Vector3();

export class Pets {
  constructor(game) {
    this.game = game; this.T = null; this.want = 0; this.wantT = 0; this.cross = new Map(); this.rares = new Set(); this.flying = []; this.fades = []; this.note = null; this.el = null; this.again = false;
    net.on('pet', (m) => this._msg(m)); net.on('petAct', (m) => { const e = game.ents.get(m.id); if (e) playPet(game, e, m); }); net.on('petFx', (m) => this._fx(m));
  }
  get on() { return !!this.T; }
  clear() { this._end(true); this.want = 0; this.cross.clear(); this.rares.clear(); this._note(null); for (const f of this.flying) f.m.removeFromParent(); this.flying.length = 0; this.fades.length = 0; }

  // ---------------------------------------------------------- 길들일 수 있는 요괴
  tired(e) { return (e.tiredUntil || 0) > this.game.ents.clock; }
  why(e) { return tameNo(e.mid, e.lv, this.tired(e) ? 0 : e.hp / Math.max(1, e.mhp), state.me.lv, !!e.elite); }
  // 싸울 때마다 단추가 깜빡이지 않게, 아직 사귀지 못한 종류와 드문 빛깔만 권한다. 이미 사귄 종류는 손으로 싸우며 겨눈 놈만
  _wants(e) { if (e.tint) return true; if (state.auto) return false; const o = state.pets.own[e.mid]; return !o || petLv(o.xp) < PET_MAX && this.game.player.target === e; }
  interact(me) {
    if (this.T || state.run || state.room || state.duel || state.me.dead || state.me.lv < TAME.lv - 2 || !canTame()) return null;
    let best = null, bs = 1e9;
    for (const e of this.game.ents.map.values()) {
      if (e.kind !== 'm' || e.dead || e.gone || e.held || !PETS[e.mid] || !e.model || e.model.standIn) continue;
      const d = hypot(e.x - me.x, e.z - me.z) - e.radius; if (d > TAME.reach - 1.4 || !this._wants(e) || this.why(e) || (this.cross.get(e.id) || 0) > this.game.ents.clock) continue;
      const s = d - (e.tint ? 20 : 0) - (this.game.player.target === e ? 4 : 0); if (s < bs) { bs = s; best = e; }
    }
    return best ? { type: 'pet', ent: best, label: '길들이기', icon: 'g_pet', hot: !!best.tint } : null;
  }
  begin(e) {
    const p = this.game.player; if (this.T || !e || e.dead || p.busy() || p.dodge) return false;
    this.want = 0; this.again = state.auto; if (state.auto) p.setAuto(false); this.game.nav.stop(); p.attackHeld = false; this.game.riding.off(); net.send({ t: 'pet', a: 'open', id: e.id }); return true;
  }

  // ---------------------------------------------------------- 서버의 말
  _msg(m) {
    const { ents, hud, sfx } = this.game, T = this.T;
    switch (m.s) {
      case 'open': this._open(m); break;
      case 'give': if (T) { T.gave = m.like ? 2 : 1; T.mind = m.mind; this._gift(T, m); } break;
      case 'sheet': if (T) { T.i = m.i; T.mind = m.mind; T.stage = 'draw'; T.ask = { pat: m.pat, sec: m.sec, at: ents.clock + (m.i ? 1.05 : 0.25) }; this._draw(); } break;
      case 'miss': if (T) { T.ask = { pat: T.pats[T.i], sec: Math.max(4, (T.left || 8) - 1), at: ents.clock + 0.1 }; hud.toast('무늬가 흐트러졌습니다. 다시 그려 보세요.', 'warn'); } break;
      case 'tag': if (T) { T.marks.push(m.g); T.mind = m.mind; const e = ents.get(T.id); if (e) this._paper(ents.me, e, m.k, m.g, T.marks.length - 1); this._draw(m); } break;
      case 'late': if (T) { T.marks.push(0); T.mind = m.mind; this.game.brush._close(); sfx.play('talClose'); this._draw(); } break;
      case 'ok': this._ok(m); break;
      case 'no': this._no(m); break;
      case 'shut': this._end(); break;
      case 'up': { const n = petName(state.pets, m.m), g = PET_GIVES.find((x) => x[0] === m.lv); hud.center(`${josa(n, '이', '가')} 자랐습니다`, g ? `${m.lv}단계 · 이제 ${g[1]}` : `${m.lv}단계`, 'gold'); sfx.play('boon'); hud._petKey = ''; const e = this.mine(); if (e?.pet === m.m) { this.game.fx.pillar(e.x, e.z, { color: '#ffd76a', rad: 0.8, height: 5, life: 0.9 }); ents.say(e, PETS[m.m].say[1]); } break; }
      case 'fed': { const e = this.mine(); sfx.play(m.like ? 'munch' : 'bite'); if (e?.pet === m.m) { ents.say(e, m.like ? PETS[m.m].say[1] : '냠.'); hearts(this.game, e, m.like ? 9 : 3); } break; }
      case 'coin': { const e = ents.get(m.id); if (e) { ents.say(e, `엽전 ${m.n}닢!`, 1.8); this.game.fx.glints(e.x, e.y + 0.8, e.z, { color: '#ffd84a', n: 8, rad: 0.5, life: 0.6, rise: 1.6 }); sfx.play('coin', { gain: 0.5 }); } break; }
      case 'rare': case 'tired': this._found(m); break;
    }
  }
  mine() { for (const e of this.game.ents.pals) if (e.own === state.me?.id) return e; return null; }

  // ---------------------------------------------------------- 길들이는 장면
  _open(m) {
    const g = this.game, e = g.ents.get(m.id), me = g.ents.me; if (!e || !me) { net.send({ t: 'pet', a: 'close' }); return; }
    this._end(true); this._note(null);
    const T = this.T = { id: m.id, mid: m.m, v: m.v, mind: 0, shown: 0, pats: m.pats, sec: m.sec, left: m.sec, stage: 'offer', marks: [], gave: 0, known: !!m.known, ease: m.ease, i: 0, papers: [] }; T.mind = m.mind;
    g.input.reset(); g.player.halt?.(); g.player.target = null; me.r = Math.atan2(e.x - me.x, e.z - me.z); e.held = true; e.tr = e.r = Math.atan2(me.x - e.x, me.z - e.z); e.model.stop?.();
    g.hud.setInteract(null); g.player._itKey = null; g.hud.el.classList.add('taming', 'petting'); this._view(me, e); this._build(T); this._draw();
    g.sfx.play('talOpen'); g.fx.sigil(e.x, e.z, { rad: e.radius + 1.6, color: PATTERNS[T.pats[0]].color, life: 1.6 }); g.ents.later(0.35, () => this.T === T && g.ents.say(e, PETS[m.m].say[0], 4.5));
  }
  // 둘이 비스듬히 함께 보이는 쪽. 나무나 바위가 덜 가리는 쪽으로 고른다
  _view(me, e) {
    const to = Math.atan2(e.x - me.x, e.z - me.z), cam = this.game.cam, cost = (a) => { let n = Math.abs(Math.atan2(Math.sin(a - cam.yaw), Math.cos(a - cam.yaw))) * 0.5; for (let d = 1; d <= 8; d += 0.6) if (insideSolid(e.x - Math.sin(a) * d, e.z - Math.cos(a) * d, 0.4)) n += 1; return n; };
    const a = [to + 0.5, to - 0.5, to + 0.85, to - 0.85].sort((x, y) => cost(x) - cost(y))[0], H = e.height || 1.6;
    cam.look = { yaw: a, pitch: 0.17, x: e.x * 1.5 - me.x * 0.5, z: e.z * 1.5 - me.z * 0.5, dist: Math.max(4.5, Math.min(9, 2.5 + H * 1.45 + hypot(e.x - me.x, e.z - me.z) * 0.2)), up: Math.min(0.9, (H - 1.7) * 0.35) };
  }
  _build(T) {
    this.el?.remove(); const P = PETS[T.mid];
    this.el = h('div', { id: 'tame' },
      h('div', { class: 'ta-head' }, h('b', null, T.v ? h('em', { style: { color: HUES[T.v].color } }, HUES[T.v].name + ' ') : null, P.name),
        h('div', { class: 'ta-mind', role: 'img', 'aria-label': '마음' }, h('i', { html: uiIcon('heart') }), this.bar = h('div', { class: 'ta-bar' }, h('u'), h('s')), this.num = h('span')),
        this.marks = h('div', { class: 'ta-marks' })),
      this.tray = h('div', { class: 'ta-tray' }), h('button', { class: 'ta-x', 'aria-label': '그만두기', html: uiIcon('close'), onclick: () => this.quit() }));
    document.body.appendChild(this.el);
  }
  quit() { if (!this.T) return; this.game.sfx.play('ui'); net.send({ t: 'pet', a: 'close' }); }
  _draw(hit) {
    const T = this.T; if (!T || !this.el) return;
    this.marks.replaceChildren(...T.pats.map((p, i) => h('span', { class: 'ta-mark' + (T.marks[i] !== undefined ? ' done g' + T.marks[i] : i === T.i && T.stage === 'draw' ? ' now' : ''), style: { '--c': T.marks[i] !== undefined ? GRADE_COLOR[T.marks[i]] : PATTERNS[p].color } }, h('i', { html: skillArt('t_' + p) }), T.marks[i] !== undefined ? h('small', null, T.marks[i] ? GRADES[T.marks[i]].name : '놓침') : null)));
    if (hit) { const f = h('div', { class: 'ta-plus' }, `+${hit.v}`); this.el.appendChild(f); setTimeout(() => f.remove(), 1100); }
    if (T.stage !== 'offer') { this.tray.replaceChildren(); this.tray.classList.add('hidden'); return; }
    const P = PETS[T.mid], known = !!state.pets.like[T.mid], G = GIVES[P.like];
    const have = GIVE_IDS.flatMap((k) => GIVES[k].items.filter((id) => ITEMS[id] && countItem(id) > 0).map((id) => [id, k])).sort((a, b) => (known ? (b[1] === P.like) - (a[1] === P.like) : 0)).slice(0, 14);
    this.tray.replaceChildren(
      h('p', null, T.gave ? (T.gave === 2 ? h('b', { class: 'good' }, `${josa(G.name, '을')} 무척 좋아합니다! 마음이 크게 열렸습니다`) : '받기는 했지만 시큰둥합니다') : [h('b', null, '건네줄 것을 고르세요'), h('small', null, known ? `${josa(G.name, '을')} 좋아합니다` : `“${G.hint}”`)]),
      T.gave ? null : h('div', { class: 'ta-items' }, have.length ? have.map(([id, k]) => h('button', { class: 'ta-item' + (known && k === P.like ? ' like' : ''), 'aria-label': ITEMS[id].name, onclick: () => { if (T.gave) return; this.game.sfx.play('ui'); net.send({ t: 'pet', a: 'give', item: id }); } }, h('i', { html: itemIcon(id) }), h('em', null, countItem(id)), h('span', null, ITEMS[id].name))) : h('small', { class: 'ta-none' }, '건넬 만한 것이 없습니다. 음식·풀벌레·약초·물고기 따위를 챙겨 오면 훨씬 쉽습니다.')),
      h('div', { class: 'ta-go' }, h('button', { class: 'btn primary', onclick: () => { if (T.went) return; T.went = true; this.game.sfx.play('ui'); net.send({ t: 'pet', a: 'go' }); } }, '붓 들기'), h('small', null, T.ease < 0.85 ? '나보다 센 요괴라 마음이 더디 열립니다' : T.ease > 1.2 ? '마음이 쉽게 열립니다' : '잘 그릴수록 마음이 많이 열립니다'), h('div', { class: 'ta-time' }, h('i'))));
  }
  _gift(T, m) {
    const g = this.game, e = g.ents.get(T.id), me = g.ents.me; if (!e || !me) return;
    me.model.play?.('gather', 0.7); g.sfx.play(m.like ? 'munch' : 'bite');
    g.ents.later(0.35, () => { if (this.T !== T) return; hearts(g, e, m.like ? 14 : 4); if (m.like) { e.model.play?.('strike', 0.35); g.sfx.play('boon', { gain: 0.6 }); g.ents.say(e, PETS[T.mid].say[1], 3); } });
    this._draw({ v: m.v });
  }
  _ask(T) {
    const A = T.ask, b = this.game.brush; T.ask = null; if (b.on) b._close();
    b.ask(A.pat, (id, read, flat) => { this.game.ents.me.model.play?.('castFwd', 0.7); net.send({ t: 'pet', a: 'draw', p: flat }); }, { sec: A.sec - (T.i ? 1 : 0), title: `${T.i + 1}번째 부적 · ${PATTERNS[A.pat].name}`, quit: () => this.quit() });
    T.left = A.sec;
  }
  // 손을 떠난 종이가 날아가 몸에 착 붙는다
  _paper(from, e, pat, grade, i) {
    const g = this.game, k = Math.max(0.3, Math.min(1.5, (e.height || 1.6) * 0.21)), P = stickPaper(e.model, pat, { ...SPOTS[i % 3], size: k * (i ? 0.85 : 1) });
    const m = paperMesh(pat), to = new THREE.Vector3(), q1 = new THREE.Quaternion(); if (P) { P.visible = false; (e.papers ||= []).push(P); }
    g.world.scene.add(m); const A = { m, t: 0, dur: 0.42, x: from.x + Math.sin(from.r) * 0.5, y: from.y + 1.35, z: from.z + Math.cos(from.r) * 0.5, e, P, to, q1, k, grade, col: PATTERNS[pat].color, i }; this.flying.push(A); g.sfx.play('straw');
  }
  _landed(A) {
    const g = this.game, { e } = A; if (A.P) A.P.visible = true;
    const c = A.col, s = 0.8 + A.grade * 0.25; g.fx.flash(A.to.x, A.to.y, A.to.z, { color: c, size: 1.6 * s, life: 0.2 }); g.fx.ringBB(A.to.x, A.to.y, A.to.z, { color: c, size: 1.8 * s, life: 0.32 }); g.fx.glints(A.to.x, A.to.y, A.to.z, { color: c, n: 5 + A.grade * 3, rad: 0.5, life: 0.7, rise: 1 });
    g.fx.sigil(e.x, e.z, { rad: e.radius + 1 + A.i * 0.4, color: c, life: 1.1 }); g.sfx.play('stamp'); if (A.grade === 4) g.sfx.play('seal4', { gain: 0.6 });
    e.model.play?.('hit', 0.4); if (this.T?.id === e.id) { buzz(20 + A.grade * 8, true); g.cam.addShake(0.05 + A.grade * 0.03); }
  }
  _drop(e, burn) { for (const p of e.papers || []) { if (burn && p.parent) { p.getWorldPosition(_v); this.game.fx.flames(_v.x, _v.y, _v.z, { n: 4, rad: 0.1, size: 0.35, life: 0.4 }); } p.removeFromParent(); } e.papers = null; }

  _ok(m) {
    const g = this.game, T = this.T, e = g.ents.get(m.id), P = PETS[m.m]; if (e) this._take(e, g.ents.me, m.v);
    this._end(false, 1.5); g.sfx.play('fanfare'); buzz([30, 40, 60], true); g.slow(0.5, 0.3);
    g.hud.center('벗이 되었습니다', hueName(m.v, P.name), 'gold');
    if (m.fresh || m.hue) g.hud.sysLine(`${josa(hueName(m.v, P.name), '이')} 벗이 되었습니다. 요괴첩 ${kindsOf(state.pets)}종`);
    if (!m.fresh && !m.hue) { setTimeout(() => g.hud.toast(`${josa(P.name, '이')} 부쩍 자랐습니다`, 'good'), 900); return; }
    const show = () => { if (g.mode !== 'play' || !state.me) return; if (state.me.dead || g.tale.on || g.photo.on || this.T || isPanelOpen()) setTimeout(show, 1200); else openPanel('petNew', { id: m.m, v: m.v, fresh: m.fresh }); }; if (T) setTimeout(show, 2300);
  }
  // 빛으로 줄어들어 품으로 날아든다
  _take(e, to, v) {
    const g = this.game, c = v ? HUES[v].color : PATTERNS[PETS[e.mid].pat].color; e.dead = true; e.gone = true; e.held = false; e.timeline.length = 0; if (e.plate) e.plate.classList.add('hidden'); if (g.player.target === e) g.player.target = null; if (e.atkFx) { e.atkFx.dead = true; e.atkFx = null; }
    const s0 = e.group.scale.x, y0 = e.y + (e.height || 1.6) * 0.5; g.fx.pillar(e.x, e.z, { color: c, rad: e.radius + 0.5, height: 8, life: 1 }); g.fx.sigil(e.x, e.z, { rad: e.radius + 2, color: c, life: 1.2 }); g.fx.glints(e.x, y0, e.z, { color: c, n: 22, rad: e.radius + 0.6, life: 0.9, rise: 1.6 });
    this.fades.push({ t: 0, dur: 1.15, fn: (k) => { if (k < 0.55) { const u = k / 0.55, q = 1 - u * u; e.group.scale.setScalar(Math.max(0.02, s0 * q)); e.group.rotation.y += 0.12 * u; } else { e.group.visible = false; if (e.papers) this._drop(e); const u = (k - 0.55) / 0.45, t = to && !to.dead ? to : e, x = lerp(e.x, t.x, u), z = lerp(e.z, t.z, u), y = lerp(y0, t.y + 1, u) + Math.sin(u * Math.PI) * 1.8; g.fx.flash(x, y, z, { color: c, size: 1.1, life: 0.14 }); g.fx.glints(x, y, z, { color: c, n: 1, rad: 0.1, life: 0.5, rise: 0.2 }); } }, end: () => { e.group.visible = false; const p = this.mine(); if (to?.isMe && p) { g.fx.poof(p.x, p.y, p.z, { color: c, size: 0.8 }); g.fx.glints(p.x, p.y + 0.6, p.z, { color: c, n: 12, rad: 0.6, life: 0.8 }); g.sfx.play('pop'); g.ents.later(0.5, () => g.ents.say(p, PETS[p.pet].say[1], 3.5)); } } });
  }
  _no() {
    const g = this.game, T = this.T, e = T && g.ents.get(T.id);
    if (e) { this.cross.set(e.id, g.ents.clock + TAME.again); g.ents.later(0.15, () => { this._drop(e, true); e.model.play?.('strike', 0.4); g.ents.say(e, '흥!', 2); }); }
    g.sfx.play('fail'); g.hud.toast(`마음을 열지 않았습니다 (${T ? Math.round(T.mind) : 0}/100). 더 약해졌을 때, 좋아하는 것을 건네 보세요.`, 'warn'); this._end();
  }
  _end(now = false, hold = 0) {
    const T = this.T, g = this.game; if (!T) return; this.T = null; const e = g.ents.get(T.id); if (e && !e.dead) { e.held = false; if (now || T.marks.length < TAME.sheets) this._drop(e, true); }
    if (g.brush.cb) g.brush._close(); g.hud?.el.classList.remove('taming', 'petting'); const el = this.el; this.el = null; if (el) { el.classList.add('out'); setTimeout(() => el.remove(), now ? 0 : 260); }
    const L = g.cam.look, free = () => { if (g.cam.look === L) g.cam.look = null; }; if (hold) setTimeout(free, hold * 1000); else free();
    if (this.again && !now) { this.again = false; setTimeout(() => { if (!this.T && state.me && !state.me.dead && !state.auto && g.mode === 'play' && !g.player.inputMoving) g.player.setAuto(true); }, hold ? 2600 : 900); }
  }

  // 다른 이가 길들이는 모습과 지쳐 주저앉은 요괴
  _fx(m) {
    const g = this.game, e = g.ents.get(m.g), by = g.ents.get(m.id); if (!e) return;
    if (m.s === 'on') { e.held = true; e.model.stop?.(); g.fx.sigil(e.x, e.z, { rad: e.radius + 1.4, color: '#ffe9a0', life: 1.2 }); }
    else if (m.s === 'tag') { if (by) this._paper(by, e, m.k, m.r, (e.papers || []).length); }
    else if (m.s === 'off') { e.held = false; this._drop(e, true); }
    else if (m.s === 'ok') this._take(e, by, m.v);
    else if (m.s === 'tired') this.exhaust(e, m.dur);
  }
  exhaust(e, sec) { const g = this.game; e.tiredUntil = g.ents.clock + sec; e.model.stop?.(); e.timeline.length = 0; if (e.atkFx) { e.atkFx.dead = true; e.atkFx = null; } g.dangers = g.dangers.filter((d) => d.id !== e.id); if (g.player.target === e) g.player.target = null; g.sfx.play('found'); g.fx.pillar(e.x, e.z, { color: HUES[e.tint || 1].color, rad: 1.2, height: 14, life: 1.6 }); }
  // 몬스터가 나타날 때 entities.js 가 부른다
  born(e, tint, tr) { if (tint) { e.tint = tint; dye(e.model, tint); this.rares.add(e); if (e.plate && !e.plate.classList.contains('rare')) { e.plate.classList.add('rare'); e.plate.style.setProperty('--rc', HUES[tint].color); e.plate.querySelector('.pl-name').prepend(HUES[tint].name + ' '); } } if (tr) this.exhaust(e, tr); }

  // ---------------------------------------------------------- 드문 요괴 알림
  _found(m) {
    const g = this.game, tired = m.s === 'tired', name = hueName(m.v, MONSTERS[m.m].name); g.sfx.play(tired ? 'boon' : 'scared'); buzz(60, true);
    g.hud.sysLine(tired ? `${josa(name, '이')} 지쳐 주저앉았습니다. 부적을 붙일 때입니다!` : `근처에 ${josa(name, '이')} 있습니다.`);
    this._note({ id: m.id, m: m.m, v: m.v, x: m.x, z: m.z, tired, name, until: g.ents.clock + (tired ? 26 : 12) });
  }
  _note(n) {
    this.note = n; this.noteEl?.remove(); this.noteEl = null; if (!n) return;
    this.noteEl = h('button', { class: 'hud-rare', style: { '--rc': HUES[n.v].color }, onclick: () => this.chase() }, h('i', null, petPic(n.m, n.v)), h('span', null, h('b', null, n.name), this.noteTxt = h('small', null, n.tired ? '지쳐 주저앉았습니다' : '근처에 나타났습니다')), h('em', null, n.tired ? '길들이기' : '가 보기'));
    this.game.hud.el.appendChild(this.noteEl);
  }
  chase() {
    const n = this.note, g = this.game; if (!n || !state.me || state.me.dead) return; g.sfx.play('ui'); const e = g.ents.get(n.id);
    if (state.auto) { this.again = true; g.player.setAuto(false); }
    if (n.tired) { this.want = n.id; this.wantT = g.ents.clock + 24; } if (e && n.tired && this._near(e)) return; g.nav.toPoint(e?.x ?? n.x, e?.z ?? n.z, n.name); if (!n.tired) this._note(null);
  }
  _near(e) { const me = this.game.ents.me; if (hypot(e.x - me.x, e.z - me.z) - e.radius > TAME.reach - 3) return false; const a = this.again; if (this.begin(e)) { this.again = a; return true; } return false; }

  update(dt) {
    const g = this.game, clock = g.ents.clock, T = this.T, me = g.ents.me;
    if (T) {
      const e = g.ents.get(T.id); T.left -= dt; T.shown += (T.mind - T.shown) * Math.min(1, dt * 6);
      if (this.el) { this.el.classList.toggle('drawing', g.brush.on); this.bar.firstChild.style.width = T.shown + '%'; this.bar.lastChild.style.width = T.mind + '%'; const n = `${Math.round(T.shown)}`; if (this.num.textContent !== n) this.num.textContent = n; if (T.stage === 'offer') { const b = this.tray.querySelector('.ta-time i'); if (b) b.style.transform = `scaleX(${Math.max(0, T.left / T.sec)})`; } }
      if (T.ask && clock >= T.ask.at) this._ask(T);
      if (!e || state.me.dead) { if (T.stage !== 'gone') { T.stage = 'gone'; net.send({ t: 'pet', a: 'close' }); } if (T.left < -3) this._end(); }
    }
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const A = this.flying[i]; A.t += dt; const k = Math.min(1, A.t / A.dur), s = k * k * (3 - 2 * k);
      if (!A.e.group || !A.e.group.parent) { A.m.removeFromParent(); this.flying.splice(i, 1); continue; }
      if (A.P) { A.P.getWorldPosition(A.to); A.P.getWorldQuaternion(A.q1); } else A.to.set(A.e.x, A.e.y + (A.e.height || 1.5) * 0.6, A.e.z);
      A.m.position.set(lerp(A.x, A.to.x, s), lerp(A.y, A.to.y, s) + Math.sin(k * Math.PI) * 0.5, lerp(A.z, A.to.z, s)); A.m.rotation.set(0, A.e.r + (1 - k) * 9, (1 - k) * 2.2); if (k > 0.75 && A.P) A.m.quaternion.slerp(A.q1, (k - 0.75) * 4); A.m.scale.setScalar(lerp(0.34, A.k, s));
      if (k >= 1) { A.m.removeFromParent(); this.flying.splice(i, 1); this._landed(A); }
    }
    for (let i = this.fades.length - 1; i >= 0; i--) { const f = this.fades[i]; f.t += dt; f.fn(Math.min(1, f.t / f.dur)); if (f.t >= f.dur) { this.fades.splice(i, 1); f.end(); } }
    // 드문 빛깔은 늘 반짝이고, 지친 놈의 머리 위로는 별이 돈다
    for (const e of this.rares) {
      if (g.ents.get(e.id) !== e || e.dead) { this.rares.delete(e); continue; }
      const d = me ? hypot(e.x - me.x, e.z - me.z) : 99; if (d > 60 || (e.shineT = (e.shineT || 0) - dt) > 0) continue; e.shineT = 0.22; const c = HUES[e.tint].color, tired = this.tired(e);
      g.fx.glints(e.x, e.y + e.height * 0.5, e.z, { color: c, n: 2, rad: e.radius + 0.4, life: 0.9, size: 0.42, rise: 0.8 });
      if (tired) { const a = clock * 4; for (const o of [0, 2.1, 4.2]) g.fx.flash(e.x + Math.sin(a + o) * 0.55, e.y + e.height + 0.25, e.z + Math.cos(a + o) * 0.55, { color: '#ffe46a', size: 0.42, life: 0.24 }); if ((e.beamT = (e.beamT || 0) - 0.22) <= 0) { e.beamT = 2; g.fx.pillar(e.x, e.z, { color: c, rad: 0.9, height: 11, life: 1.7 }); } }
    }
    if (this.want) { const e = g.ents.get(this.want); if (clock > this.wantT || !e || e.dead || g.player.inputMoving) this.want = 0; else this._near(e); }
    const n = this.note; if (n) { const left = n.until - clock, e = g.ents.get(n.id); if (left <= 0 || T || (e ? e.dead : n.tired && left < 24) || state.run) this._note(null); else if (n.tired) { const s = `${Math.ceil(left)}초 안에 부적을 붙이세요`; if (this.noteTxt.textContent !== s) this.noteTxt.textContent = s; } }
  }
}

const hearts = (g, e, n) => g.fx.glints(e.x, e.y + (e.height || 1.2) * 0.8, e.z, { color: '#ff8fb0', n, rad: (e.radius || 0.5) + 0.2, life: 1, size: 0.44, rise: 1.5 });

// ---------------------------------------------------------------- 곁의 요괴가 부리는 재주
export function playPet(g, e, m) {
  const { fx, ents, sfx } = g, me = ents.me, to = m.g && ents.get(m.g), own = ents.get(e.own), c = PATTERNS[PETS[e.pet]?.pat || 'moon'].color, d = me ? hypot(e.x - me.x, e.z - me.z) : 99, near = d < 28, mine = e.own === me?.id, vol = mine ? 0.7 : 0.35;
  e.x = e.tx = m.x; e.z = e.tz = m.z; e.r = e.tr = m.r; e.busyT = ents.clock + 0.6;
  const wind = (a, b) => { e.model.play?.('windup', a, { attack: 0 }); ents.schedule(e, a, () => e.model.play?.('strike', b, { attack: 0 })); }, sx = Math.sin(m.r), sz = Math.cos(m.r), H = e.height || 0.8, Y = e.y + H * 0.6, at = () => (to?.group ? [to.x, to.y + (to.height || 1.5) * 0.45, to.z] : [e.x + sx * 1.5, Y, e.z + sz * 1.5]);
  if (m.k === 'b') { wind(0.22, 0.26); if (near) ents.schedule(e, 0.24, () => { const [x, y, z] = at(); fx.slash(e.x, Y, e.z, m.r, { range: 1.3, angle: 90, color: c, life: 0.16, width: 0.3 }); fx.sparks(x, y, z, { color: c, n: 4, speed: 4, life: 0.22 }); }); return; }
  const A = PET_ARTS[m.k]; if (!A || !near) { wind(0.3, 0.3); return; }
  if (mine && Math.random() < 0.4) ents.say(e, PETS[e.pet].say[2], 1.8);
  switch (m.k) {
    case 'bite': wind(0.28, 0.3); fx.speedLines(e.x, Y, e.z, sx, sz, { n: 5, color: c, life: 0.2, rad: 0.4, height: H }); ents.schedule(e, 0.33, () => { const [x, y, z] = at(); for (const t of [0.5, -0.5]) fx.line(x, y, z, { color: '#ffffff', len: 2, width: 0.18, life: 0.2, ang: t + 1.57 }); fx.flash(x, y, z, { color: c, size: 1.7 }); fx.shards(x, y, z, { color: c, n: 8, speed: 5, life: 0.45 }); sfx.play('chomp', { gain: vol }); }); break;
    case 'dash': wind(0.14, 0.42); fx.speedLines(e.x, Y, e.z, sx, sz, { n: 9, color: c, life: 0.32, rad: 0.7, height: H }); for (let i = 0; i < 5; i++) ents.schedule(e, i * 0.08, () => fx.dust(e.x - sx * 0.4, e.y, e.z - sz * 0.4, { n: 3, size: 0.55, speed: 2, life: 0.5 })); ents.schedule(e, 0.3, () => { const [x, y, z] = at(); fx.flash(x, y, z, { color: c, size: 2 }); fx.ringDir(x, y, z, m.r, { rad: 1.4, color: c }); sfx.play('thud', { gain: vol }); }); break;
    case 'breath': wind(0.32, 0.5); fx.charge(e.x + sx * 0.4, Y, e.z + sz * 0.4, 0.32, { color: c, rad: 0.9 }); sfx.play('gust', { gain: vol }); for (let i = 0; i < 7; i++) ents.schedule(e, 0.33 + i * 0.06, () => { const a = m.r + rnd(-0.55, 0.55), l = 1 + i * 0.65; fx.flames(e.x + Math.sin(a) * l, e.y + 0.45, e.z + Math.cos(a) * l, { n: 3, rad: 0.45, size: 0.9 + i * 0.07, life: 0.45, color: c, core: '#ffffff' }); }); break;
    case 'stomp': wind(0.42, 0.3); ents.schedule(e, 0.45, () => { fx.ring(e.x, e.z, { rad: A.rad, color: c, life: 0.45 }); fx.crack(e.x, e.z, { rad: A.rad * 0.6, color: c, life: 1.1 }); fx.dust(e.x, e.y, e.z, { n: 9, size: 0.7, speed: 3, ring: 1.2 }); if (mine) g.cam.addShake(0.09); sfx.play('boom', { gain: vol * 0.7 }); }); break;
    case 'bind': wind(0.3, 0.3); ents.schedule(e, 0.3, () => { const [x, y, z] = at(); fx.arcBolt(e.x, Y, e.z, x, y, z, { color: c, width: 0.26, life: 0.3, jitter: 0.3 }); for (let i = 0; i < 4; i++) ents.later(i * 0.14, () => { if (to?.group && !to.dead) fx.ringBB(to.x, to.y + (to.height || 1.5) * (0.2 + i * 0.2), to.z, { color: c, size: (to.radius || 0.6) * 2.6, life: 0.5 }); }); sfx.play('chain', { gain: vol }); }); break;
    case 'steal': wind(0.26, 0.28); ents.schedule(e, 0.3, () => { const [x, y, z] = at(); fx.shards(x, y, z, { color: '#ffd84a', color2: '#fff3b0', n: 9, speed: 4.5, size: 0.16, life: 0.6 }); fx.slash(e.x, Y, e.z, m.r, { range: 1.5, angle: 110, color: '#ffd84a', life: 0.18, width: 0.3 }); }); break;
    case 'charm': wind(0.32, 0.3); ents.schedule(e, 0.34, () => { const [x, y, z] = at(); for (let i = 1; i < 6; i++) fx.glints(e.x + (x - e.x) * i / 6, Y + Math.sin(i / 6 * 3.1) * 0.6, e.z + (z - e.z) * i / 6, { color: '#ff9ac8', n: 2, rad: 0.15, life: 0.4 + i * 0.05 }); if (to?.group) hearts(g, to, 10); fx.ringBB(x, y, z, { color: '#ff9ac8', size: 2.2, life: 0.4 }); sfx.play('chime', { gain: vol }); }); break;
    case 'howl': e.model.play?.('windup', 0.7, { attack: 0 }); for (let i = 0; i < 3; i++) ents.schedule(e, 0.2 + i * 0.16, () => fx.ring(e.x, e.z, { rad: 2.4 + i * 1.6, color: c, life: 0.5, width: 0.6 })); sfx.play('howl', { gain: vol * 0.6, rate: 1.35 }); if (own) ents.schedule(e, 0.35, () => { fx.aura(own.x, own.y, own.z, { color: '#ffcf70', dur: 0.8 }); fx.ring(own.x, own.z, { rad: 1.6, color: '#ffcf70', life: 0.5 }); }); break;
    case 'shell': wind(0.25, 0.3); if (own) { ents.schedule(e, 0.25, () => { fx.sigil(own.x, own.z, { rad: 1.7, color: c, life: 1.2 }); fx.ringBB(own.x, own.y + 1, own.z, { color: c, size: 2.8, life: 0.4 }); sfx.play('guard', { gain: vol * 0.7 }); }); for (let i = 1; i < Math.floor(m.dur || A.dur); i++) ents.later(i, () => { if (own.group && !own.dead) fx.ring(own.x, own.z, { rad: 1.2, color: c, life: 0.6, width: 0.35 }); }); } break;
    case 'heal': wind(0.35, 0.3); if (own) ents.schedule(e, 0.4, () => { for (let i = 1; i < 8; i++) fx.glints(e.x + (own.x - e.x) * i / 8, Y + (own.y + 1 - Y) * i / 8 + Math.sin(i / 8 * 3.14) * 0.7, e.z + (own.z - e.z) * i / 8, { color: '#8dffa0', n: 1, rad: 0.1, life: 0.35 + i * 0.05, size: 0.4 }); fx.aura(own.x, own.y, own.z, { color: '#8dffa0', dur: 0.7, rad: 0.65, rate: 34 }); fx.ring(own.x, own.z, { rad: 1.6, color: '#8dffa0', life: 0.45, teeth: 10 }); sfx.play('heal', { gain: vol }); }); break;
  }
}

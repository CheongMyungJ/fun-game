// 암행어사의 화면: 고을에 선 다섯 사람에게 묻고, 등불로 흔적을 비춰 보고, 마패를 들고 출두한다.
//   규칙과 사건은 shared/eosa.js, 말과 장면의 글은 eosatext.js(처음 볼 때 불러온다), 그림은 ui/eosaart.js, 수첩은 ui/p_eosa.js
//   사람과 흔적은 내 화면에만 선다(범인이 사람마다 다르다). 지목과 판결 장면은 tale.js 의 장면 틀로 펼친다
import { EO, TALE8, FOLK, SHOES, CLOTHS, TALLS, ATTRS, attrName, SPOTS_P, SPOTS_T, siteAt } from '@shared/eosa.js';
import { LOOK_SLOTS } from '@shared/looks.js';
import { encodeFace, FACE_PARTS } from '@shared/face.js';
import { MONSTERS } from '@shared/monsters.js';
import { josa } from '@shared/josa.js';
import { state, events } from './state.js';
import { net } from './net.js';
import { h } from './ui/dom.js';
import { uiIcon } from './ui/icons.js';
import { typing } from './ui/typing.js';
import { attrArt, sceneArt, clueArt, mapaeArt, eyeArt, starArt } from './ui/eosaart.js';
import { openPanel, closePanels } from './ui/panels.js';
import { createProp } from './models/props.js';
import { createBandit } from './models/bandit.js';
import { createCharacter } from './models/character.js';
import { strHash } from './models/util.js';
import { rewardChips } from './ui/eosabits.js';
import { buzz } from './impact.js';
import './ui/eosa.css';

const hypot = Math.hypot, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), man = Object.fromEntries(FOLK.map((f) => [f.id, f]));
const MARK = { shoe: 'trace', cloth: 'stake', tall: 'post', hand: 'parcel', smell: 'dongi' };      // 흔적 자리에 놓이는 것
const CREW = [[-6.5, 7.5], [-10.5, 1.5], [6.5, 7.5], [10.5, 1.5]];      // 출두할 때 뒤따르는 역졸의 자리
const CREW_LOOK = { weapon: '1', head: 'paeraengi', body: '2', feet: 'jipsin' };
const wear = (o, face, dye = '') => LOOK_SLOTS.map((s) => o[s] || '').join('.') + '.' + encodeFace(Object.fromEntries(FACE_PARTS.map((p) => [p.id, face[p.id] || 0]))) + (dye ? '.' + dye : '');
// 그 사람의 겉모습: 신과 옷 빛과 키는 사건마다 다르다
export function folkLook(w) { const f = man[w.id]; return wear({ weapon: '1', ...f.wear, feet: SHOES[w.a.shoe].k }, { ...f.face, tall: TALLS[w.a.tall].v }, '00' + CLOTHS[w.a.cloth].dye + '00000'); }
// 마을 사람은 무기를 들지 않는다
const bare = (m) => { if (m._weaponHidden && !m.weaponMeshes?.some((x) => x.visible)) return; m._weaponHidden = true; m._applyWeaponVis?.(); };
export const folkOf = (id) => man[id];
const caseOf = () => { const c = state.eosa?.cur; return c ? { ...c, T: TALE8[c.t] } : null; };
export const dots = (n, max, cls, art) => h('span', { class: 'eo-dots ' + cls }, Array.from({ length: max }, (_, i) => (art ? h('i', { class: i < n ? 'on' : '', html: art }) : h('i', { class: i < n ? 'on' : '' }))));

export class Eosa {
  constructor(game) {
    this.game = game; this.ids = new Set(); this.props = []; this.key = ''; this.wait = 0; this.T = null; this.L = null; this.M = null; this.k = 0; this.dayK = 0; this.told = new Set(); this.text = null; this.glint = 0; this.after = '';
    events.on('eosa', (m) => this._msg(m)); events.on('eosaRun', (m) => this._run(m)); events.on('panel', (m) => { if (m.open && (this.T || this.L)) this._shut(); });
  }
  get on() { return !!(this.T || this.L || this.M); }
  get day() { return this.k > 0.01 && this.dayAt !== undefined ? this.dayAt : null; }
  words() { return (this._words ||= import('./eosatext.js').then((t) => (this.text = t))); }
  clear() { this._shut(); this.M?.el.remove(); this.M = null; this._strike(); this.k = 0; this.after = ''; this.box?.classList.add('hidden'); }

  // ---------------------------------------------------------------- 사람과 흔적 세우기
  _strike() { for (const id of this.ids) this.game.ents.leave(id); this.ids.clear(); for (const p of this.props) { p.group.removeFromParent(); p.dispose?.(); } this.props = []; this.key = ''; }
  _put(id, e) { const E = this.game.ents, had = E.map.get(id); if (had) return had; const ent = E.enter({ id, ...e }); if (ent) this.ids.add(id); return ent; }
  _sync() {
    const g = this.game, me = g.ents.me, C = caseOf(), run = state.run?.eosa; if (!C || !me || (state.run && !run) || state.room || hypot(me.x - C.T.at[0], me.z - C.T.at[1]) > EO.see) { if (this.key) this._strike(); return; }
    const key = C.t + (run ? '!' : '') + C.who.map((w) => w.id).join(); if (key !== this.key) { this._strike(); this.key = key; this.words(); }
    if (!this.props.length) for (const [k, x, z, a] of C.T.pr) { const o = createProp(k), [X, Z] = siteAt(C.T, [x, z]); o.setState?.(0, true, null, null); o.group.position.set(X, g.ents.floorOf({ x: X, z: Z }), Z); o.group.rotation.y = C.T.r + a; g.world.scene.add(o.group); this.props.push(o); }
    if (run) return this._crew(C);
    C.who.forEach((w, i) => {
      const [x, z] = siteAt(C.T, SPOTS_P[i]), f = man[w.id], had = g.ents.map.get(-700 - i), e = this._put(-700 - i, { k: 'e', m: 'eo', n: f.name, c: f.cls, lk: folkLook(w), x, z, r: C.T.r + Math.atan2(-SPOTS_P[i][0], -SPOTS_P[i][1]) });
      if (!e || had) return; e.eo = i; e.home = e.r; e.radius = 0.45; bare(e.model);
      e.plate.classList.add('p-eo'); e.plate.insertAdjacentHTML('afterbegin', `<div class="pl-title">${f.job}</div>`); e.plate.addEventListener('pointerdown', (ev) => { ev.stopPropagation(); g.ents.onPlateTap?.(e); });
    });
    if (C.st === 'look') C.T.tr.forEach((t, n) => { const [x, z] = siteAt(C.T, SPOTS_T[n]), e = this._put(-720 - n, { k: 'o', m: MARK[t.a], n: t.name, s: 0, x, z, r: C.T.r + n }); if (e) { e.eoT = n; e.plate?.classList.add('p-clue'); e.plate?.classList.toggle('done', C.got.some((r) => r.key === 't' + n)); } });
    else for (let n = 0; n < 4; n++) if (this.ids.has(-720 - n)) { g.ents.leave(-720 - n); this.ids.delete(-720 - n); }
  }
  // 출두: 패랭이를 쓴 역졸들이 뒤에서 달려와 둘러선다(내 화면에만)
  _crew(C) {
    CREW.forEach((s, i) => {
      if (this.game.ents.map.get(-740 - i)) return; const far = siteAt(C.T, [Math.sign(s[0]) * (15 + i * 1.5), s[1] + 1]), to = siteAt(C.T, s);
      const e = this._put(-740 - i, { k: 'e', m: 'eo', n: '역졸', c: 'swordsman', lk: wear(CREW_LOOK, { sex: 0, real: 1, tall: 3 + i % 3, shape: i % 4, skin: 2 + i, head: 1 + i % 3, hair: 7, bang: 9, eye: 2 + i, brow: i, mouth: i % 3 }, '00500000'), x: far[0], z: far[1], r: C.T.r + Math.PI });
      if (e) { e.run = { to, wait: 0.25 + i * 0.16 }; e.radius = 0.4; }
    });
  }

  // ---------------------------------------------------------------- 틀마다
  update(dt) {
    const g = this.game, me = g.ents.me; if (!me) return;
    if ((this.wait -= dt) <= 0) { this.wait = 0.4; this._sync(); this._chip(); }
    const C = caseOf(), run = state.run?.eosa, near = C && (run || (!state.run && !state.room && hypot(me.x - C.T.at[0], me.z - C.T.at[1]) < EO.near + 16));
    // 하루: 때를 쓸수록 해가 기운다. 멀어지면 제때로 돌아간다
    this.k += clamp((near ? 1 : 0) - this.k, -dt * 0.5, dt * 0.5);
    if (C) this.want = run || C.st === 'raid' ? 0.93 : C.st === 'judge' ? 0.95 : 0.4 + ((EO.steps - C.left) / EO.steps) * 0.34;
    if (this.k > 0.01 && this.want !== undefined) { const from = state.day ?? 0.4; this.own = this.own === undefined ? from : this.own + clamp(this.want - this.own, -dt * 0.09, dt * 0.09); if (near && this.k < 0.05) this.own = from; this.dayAt = from + (this.own - from) * this.k; } else this.own = this.dayAt = undefined;
    if (!this.ids.size) { if (this.T || this.L) this._shut(); return; }
    for (const p of this.props) p.update?.(dt);
    for (const id of this.ids) {
      const e = g.ents.map.get(id); if (!e) continue;
      if (e.eo !== undefined) { const d = hypot(me.x - e.x, me.z - e.z), away = e.shy > g.ents.clock ? 0.75 : 0; e.tr = d < 6 ? Math.atan2(me.x - e.x, me.z - e.z) + away : e.home; bare(e.model); }
      else if (e.run) { if ((e.run.wait -= dt) > 0) continue; const dx = e.run.to[0] - e.tx, dz = e.run.to[1] - e.tz, d = hypot(dx, dz), v = 7.5 * dt; if (d > v) { e.tx += dx / d * v; e.tz += dz / d * v; e.tr = Math.atan2(dx, dz); } else { e.run = null; e.tr = Math.atan2(C.T.at[0] - e.tx, C.T.at[1] - e.tz); if (id > -742) g.ents.say(e, '출두야!', 2.4); } }
    }
    if ((this.glint -= dt) <= 0) { this.glint = 1.5; if (C?.st === 'look' && !run) for (let n = 0; n < 4; n++) { const e = g.ents.map.get(-720 - n); if (e && !C.got.some((r) => r.key === 't' + n) && hypot(me.x - e.x, me.z - e.z) < 26) g.fx.glints(e.x, e.y + 0.5, e.z, { color: '#ffd98a', n: 5, rad: 0.7, life: 1, rise: 0.8 }); } }
    if (this.T && (state.me.dead || state.run)) this._shut();
    if (this.L) this._lantern(dt);
  }
  // 고을 가까이에서만 보이는 짧은 알림: 남은 때와 눈치, 수첩
  _chip() {
    const C = caseOf(), g = this.game, me = g.ents.me, show = !!C && !state.run && !state.room && !g.tale.on && hypot(me.x - C.T.at[0], me.z - C.T.at[1]) < EO.near + 6;
    if (!this.box) { if (!show) return; this.box = h('button', { class: 'hud-eosa', onclick: () => { g.sfx.play('ui'); openPanel('eosa'); } }); g.hud.el.append(this.box); }
    this.box.classList.toggle('hidden', !show); if (!show) return;
    const k = [C.t, C.st, C.left, C.wary].join(); if (this.box.dataset.k === k) return; this.box.dataset.k = k;
    this.box.replaceChildren(h('b', null, C.T.name), C.st === 'look' ? h('span', null, h('small', null, C.left ? `남은 때 ${C.left}` : '날이 저물었습니다'), dots(C.left, EO.steps, 'sun'), C.wary ? dots(C.wary, EO.bolt, 'eye' + (C.wary >= EO.wary ? ' hot' : ''), eyeArt) : null) : h('span', null, h('small', null, C.st === 'raid' ? '출두할 때입니다' : '판결할 때입니다')), h('i', { class: 'eo-note', html: uiIcon('scroll') }));
  }

  // ---------------------------------------------------------------- 손쓰기
  interact(me) {
    const C = caseOf(); if (!C || this.on || state.run || state.room || state.duel || state.me.dead || !this.ids.size) return null;
    if (C.st !== 'look') { const d = hypot(me.x - C.T.at[0], me.z - C.T.at[1]); return d < 12 ? { type: 'eosa', key: C.st, label: C.st === 'raid' ? '출두' : '판결', icon: 'g_eosa', hot: true } : null; }
    let best = null, bd = 99; for (const id of this.ids) { const e = this.game.ents.map.get(id); if (!e) continue; const d = hypot(e.x - me.x, e.z - me.z) - (e.eo === undefined ? 0 : 0.6); if (d < (e.eo === undefined ? 2.2 : 2.6) && d < bd) { bd = d; best = e; } }
    if (!best) return null; if (best.eo !== undefined) return { type: 'eosa', key: 'p', ent: best, label: '말 걸기', icon: 'chat' };
    return { type: 'eosa', key: 't', ent: best, label: C.got.some((r) => r.key === 't' + best.eoT) ? '다시 보기' : '비춰 보기', icon: 'eye' };
  }
  async act(it) {
    const g = this.game, me = g.ents.me; if (this.on || g.player.busy?.() || g.player.dodge) return; g.input.reset(); g.nav.stop(); if (state.auto) g.player.setAuto(false); g.player.halt?.(); g.player.vx = g.player.vz = 0; if (me.horse) g.riding.off(); g.sfx.play('ui');
    await this.words(); if (this.on || state.run || !caseOf()) return;
    if (it.key === 'raid') return this.confront(); if (it.key === 'judge') return this.sentence();
    if (!g.ents.map.get(it.ent.id)) return;
    if (it.key === 'p') this._talk(it.ent); else this._look(it.ent.eoT);
  }
  // 수첩에서 사람이나 흔적으로 가는 길
  spot(kind, i) { const C = caseOf(); if (!C) return null; const [x, z] = siteAt(C.T, (kind === 'p' ? SPOTS_P : SPOTS_T)[i]); return { type: 'point', x, z, r: 2.2, label: kind === 'p' ? man[C.who[i].id].name : C.T.tr[i].name, area: C.T.town }; }
  _shut() {
    const g = this.game; if (this.T) { this.T.type.stop(); this.T.el.remove(); this.T = null; if (g.talking) g.talkWith(null); }
    if (this.L) { this.L.el.remove(); this.L = null; } document.body.classList.remove('eosa-dim');
  }

  // ---------------------------------------------------------------- 탐문
  _talk(ent) {
    const g = this.game, me = g.ents.me, C = caseOf(), f = man[C.who[ent.eo].id]; me.r = me.tr = Math.atan2(ent.x - me.x, ent.z - me.z); ent.tr = ent.r = Math.atan2(me.x - ent.x, me.z - ent.z);
    const type = typing(), T = this.T = { i: ent.eo, ent, f, type, note: h('p', { class: 'eo-aside' }), side: h('div', { class: 'eo-side' }), top: h('div', { class: 'eo-top' }) }; const a = C.who[ent.eo].a;
    T.el = h('div', { id: 'eosa', class: 'eo-talk' }, h('div', { class: 'tk-tap', onclick: () => type.finish() }), T.top, T.side,
      h('div', { class: 'tk-box', onclick: () => type.finish() }, h('div', { class: 'tk-name' }, h('b', null, f.name), h('small', null, f.job), h('span', { class: 'eo-see' }, ['shoe', 'cloth', 'tall'].map((k) => h('i', { title: attrName(k, a[k]) }, h('u', { html: attrArt(k, a[k]) }), attrName(k, a[k]))))), type.el, T.note));
    g.uiRoot.appendChild(T.el); g.talkWith(null, ent); g.hud.setInteract(null); g.player._itKey = null; ent.model.gesture?.(1.2); type.say(this.text.VOICE[f.id].hi); this._rows();
  }
  _has(q, i) { const G = caseOf().got; return G.find((r) => r.key === q.toUpperCase() + i) || G.find((r) => r.key === q + i); }
  _rows() {
    const T = this.T, C = caseOf(); if (!T || !C) return; const X = this.text, i = T.i, low = C.left < 1;
    T.top.replaceChildren(h('b', null, C.T.name), h('span', null, h('small', null, C.left ? `남은 때 ${C.left}` : '날이 저물었습니다'), dots(C.left, EO.steps, 'sun')), h('span', { class: C.wary >= EO.wary ? 'hot' : '' }, h('small', null, '눈치'), dots(C.wary, EO.bolt, 'eye' + (C.wary >= EO.wary ? ' hot' : ''), eyeArt)));
    const row = (q, label, press) => {
      const r = this._has(q, i), deep = r && r.key[0] !== q;
      return h('div', { class: 'eo-row' }, h('button', { class: 'tk-pick' + (r ? ' was' : ''), disabled: !r && low, onclick: () => (r ? this._say(r) : this._ask(q + i)) }, h('span', null, label, h('small', null, r ? X.memoOf(C, r) : '때 하나'))),
        press ? h('button', { class: 'eo-press' + (deep ? ' did' : ''), disabled: deep || low, onclick: () => this._ask(q.toUpperCase() + i) }, h('i', { html: eyeArt }), deep ? '캐물었다' : '캐묻기') : null);
    };
    T.side.replaceChildren(row('a', '그날 밤 어디 있었소?', true), row('s', '무엇을 보았소?', true), row('h', '붓을 건네 본다'), h('div', { class: 'eo-row end' }, h('button', { class: 'tk-pick bye', onclick: () => { this.game.sfx.play('ui'); this._shut(); openPanel('eosa', 'p' + i); } }, h('span', null, '수첩을 본다')), h('button', { class: 'tk-pick bye', onclick: () => { this.game.sfx.play('ui'); this._shut(); } }, h('span', null, '물러난다'))));
  }
  _ask(q) { const T = this.T || this.L; if (!T || T.busy) return; T.busy = true; setTimeout(() => { T.busy = false; }, 1500); this.game.sfx.play('ui'); net.send({ t: 'eosa', a: 'ask', q }); }
  _say(r) {
    const T = this.T, C = caseOf(), X = this.text, m = T.ent.model; T.type.say(X.lineOf(C, r)); T.note.textContent = X.noteOf(C, r); T.note.className = 'eo-aside' + (T.note.textContent ? ' on' : '') + (r.nerv === 1 ? ' hot' : '');
    m.gesture?.(1.6); if (r.nerv === 1) { T.ent.shy = this.game.ents.clock + 2.6; m.setExpr?.('wow'); this.game.ents.later(2.8, () => m.setExpr?.('')); }
  }

  // ---------------------------------------------------------------- 등불 비추기
  _look(n) {
    const C = caseOf(), t = C.T.tr[n], had = C.got.find((r) => r.key === 't' + n); document.body.classList.add('eosa-dim'); this.game.sfx.play('lampOn'); this.game.hud.setInteract(null); this.game.player._itKey = null;
    const L = this.L = { n, t, x: 0, y: 0, k: 0, seen: new Set(), said: 0 }; const X = h('button', { class: 'eo-x', 'aria-label': '닫기', html: uiIcon('close'), onclick: () => { this.game.sfx.play('ui'); this._shut(); } });
    L.el = h('div', { id: 'eosa', class: 'eo-lamp' }); this.game.uiRoot.appendChild(L.el); if (had) { L.el.append(X); this._clue(had); return; }
    if (C.left < 1) { this._shut(); this.game.hud.toast('날이 저물었습니다. 이제 범인을 지목해야 합니다.', 'warn'); return; }
    const A = sceneArt(t.a, strHash(C.t + n) % 997); L.spots = A.spots; L.dark = h('div', { class: 'eo-dark' }); L.ring = h('div', { class: 'eo-ring', html: '<svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="25"/></svg>' }); L.tip = h('div', { class: 'eo-tip' }, h('b', null, t.name), h('span', null, '손가락으로 등불을 옮겨 수상한 곳을 비춰 보세요'));
    L.el.append(h('div', { class: 'eo-scene', html: A.svg }), L.dark, L.ring, L.tip, X);
    const move = (e) => { const b = L.el.getBoundingClientRect(); L.tx = e.clientX - b.left; L.ty = e.clientY - b.top; L.held = true; }; L.el.addEventListener('pointerdown', move); L.el.addEventListener('pointermove', (e) => { if (e.buttons || e.pointerType === 'mouse') move(e); });
    const b = L.el.getBoundingClientRect(); L.W = b.width; L.H = b.height; L.s = Math.max(L.W / 640, L.H / 320); L.x = L.tx = L.W / 2; L.y = L.ty = L.H * 0.9; this._lantern(0);
  }
  _lantern(dt) {
    const L = this.L; if (!L.dark) return; const k = 1 - Math.exp(-dt * 11); L.x += (L.tx - L.x) * k; L.y += (L.ty - L.y) * k; L.age = (L.age || 0) + dt;
    const R = L.H * 0.3 * (1 + Math.sin(L.age * 7) * 0.012 + Math.sin(L.age * 17) * 0.008); L.dark.style.background = `radial-gradient(circle ${R * 1.55}px at ${L.x.toFixed(1)}px ${L.y.toFixed(1)}px, rgba(255,196,96,.12) 0, rgba(60,30,6,.12) 38%, rgba(8,8,18,.6) 68%, rgba(7,8,18,.9) 100%)`;
    if (L.sent) return;
    let hit = -1, hd = 40 * L.s; L.spots.forEach((s, i) => { if (L.seen.has(i)) return; const d = hypot((s.x - 320) * L.s + L.W / 2 - L.x, (s.y - 160) * L.s + L.H / 2 - L.y); if (d < hd) { hd = d; hit = i; } });
    if (hit !== L.hit) { L.hit = hit; L.k = 0; } if (hit < 0) { L.ring.classList.remove('on'); return; }
    L.k += dt / (hit ? 0.5 : 0.75); const s = L.spots[hit]; L.ring.classList.add('on'); L.ring.style.transform = `translate(${(s.x - 320) * L.s + L.W / 2}px, ${(s.y - 160) * L.s + L.H / 2}px)`; L.ring.firstChild.firstChild.style.strokeDashoffset = 157 * (1 - Math.min(1, L.k));
    if (L.k < 1) return; L.seen.add(hit); L.hit = -1; L.ring.classList.remove('on');
    if (hit) { this.game.sfx.play('ui'); L.tip.lastChild.textContent = s.say; L.tip.classList.remove('pop'); void L.tip.offsetWidth; L.tip.classList.add('pop'); return; }
    L.sent = true; this.game.sfx.play('found'); buzz(20); this._ask('t' + L.n); setTimeout(() => { if (this.L === L && L.sent && !L.done) { L.sent = false; L.seen.delete(0); } }, 2500);
  }
  _clue(r) {
    const L = this.L, C = caseOf(), X = this.text; if (!L) return; L.done = true; L.ring?.classList.remove('on'); L.tip?.remove();
    const like = ATTRS[r.a].see ? C.who.filter((w) => w.a[r.a] === r.v).map((w) => man[w.id].name) : [];
    L.el.append(h('div', { class: 'eo-clue' }, h('div', { class: 'eo-pic', html: clueArt(r.a, r.v) }), h('div', { class: 'eo-say' }, h('small', null, L.t.name), h('h3', null, attrName(r.a, r.v)), h('p', null, X.traceLine(L.t, r)), like.length ? h('p', { class: 'eo-like' }, `${X.attrWord(r.a, r.v)}: `, h('b', null, like.join(', '))) : h('p', { class: 'eo-like' }, r.a === 'hand' || r.a === 'smell' ? '붓을 건네 보면 알 수 있습니다.' : ''), h('button', { class: 'btn primary', onclick: () => { this.game.sfx.play('ui'); this._shut(); } }, '수첩에 적기'))));
  }

  // ---------------------------------------------------------------- 서버의 말
  async _msg(m) {
    const g = this.game; this.wait = 0; await this.words(); g.ents.refreshNpcMarkers?.();
    if (m.ev === 'got') {
      const r = m.eosa.cur?.got.find((x) => x.key === m.key); if (!r) return; for (const T of [this.T, this.L]) if (T) T.busy = false;
      if (this.T && r.k !== 'trace') { this._say(r); this._rows(); } else if (this.L && r.k === 'trace') this._clue(r);
      const e = g.ents.map.get(-720 - m.key[1]); if (r.k === 'trace') e?.plate?.classList.add('done');
      if (m.bolt) g.hud.center('정체가 드러났습니다', '더 물을 수 없습니다. 이제 범인을 지목해야 합니다', 'red'); else if (m.warn) g.hud.toast('사람들이 수군거립니다. 산적의 귀에도 들어갔을 것입니다.', 'warn');
    } else if (m.ev === 'named') { closePanels(); this.confront(); }
    else if (m.ev === 'won') { this.after = 'judge'; g.ents.later(0.9, () => { if (this.after === 'judge' && caseOf()?.st === 'judge' && !state.run && !isBusy(g)) this.sentence(); }); }
    else if (m.ev === 'paid') this.paid?.(m);
  }

  // ---------------------------------------------------------------- 지목과 출두
  _case() { const C = caseOf(); return C && { T: C.T, who: C.who, got: C.got, i: C.i, key: C.key, c: C.c, right: C.right, how: C.how, ev: C.ev, wary: C.wary }; }
  _cast(C) {
    const out = {}; C.who.forEach((w, i) => { const f = man[w.id]; out['p' + i] = { make: () => createCharacter({ classId: f.cls, look: folkLook(w), seed: strHash(f.name) }), name: f.name }; });
    out.boss = { make: () => createBandit(MONSTERS.bandit_chief, 1), name: '산적 두령' }; out.b1 = { make: () => createBandit(MONSTERS.bandit, 2), name: '산적' }; out.b2 = { make: () => createBandit(MONSTERS.bandit, 5), name: '산적' }; return out;
  }
  async confront() {
    const g = this.game, C = this._case(), id = C && C.T.id + state.eosa.w; if (!C || this.M || g.tale.on) return; await this.words(); g.foughtAt = 0;
    if (!this.told.has(id)) {
      const ok = await g.tale.play({ small: '암행어사', name: C.T.name, sub: `지목한 사람 ${man[C.who[C.i].id].name}`, extra: this._cast(C), mate: 'p' + C.i, st: () => this.text.accuse(C) }); if (!ok) return; this.told.add(id);
      await this._mapae(); await g.tale._fade(true); g.tale.close();
    } else await this._mapae();
    if (state.eosa.cur?.st === 'raid' && !state.run) net.send({ t: 'eosa', a: 'raid' });
  }
  // 마패를 치켜든다
  _mapae() {
    const g = this.game, M = this.M = {}; M.el = h('div', { id: 'mapae' }, h('div', { class: 'mp-rays' }), h('div', { class: 'mp-disc', html: mapaeArt() }), h('div', { class: 'mp-cry' }, [...'암행어사'].map((c, i) => h('b', { style: { 'animation-delay': `${0.75 + i * 0.07}s` } }, c)), h('i'), [...'출두야!'].map((c, i) => h('b', { class: 'big', style: { 'animation-delay': `${1.25 + i * 0.09}s` } }, c))));
    g.uiRoot.appendChild(M.el); g.sfx.play('drumLow'); setTimeout(() => g.sfx.play('unveil'), 180); setTimeout(() => { g.sfx.play('bimuJing'); buzz([30, 40, 60]); g.cam.addShake?.(0.35); }, 760); setTimeout(() => { g.sfx.play('boom'); g.sfx.play('nmCheer'); buzz([50, 30, 80]); g.cam.addShake?.(0.6); }, 1260);
    return new Promise((ok) => setTimeout(() => { M.el.classList.add('out'); setTimeout(() => { M.el.remove(); if (this.M === M) this.M = null; ok(); }, 260); }, 2700));
  }
  _run(m) {
    const g = this.game, me = g.ents.me, C = caseOf(); this.wait = 0;
    if (m.s === 'in' || m.s === 'end') { g.dangers.length = 0; g.nav.stop(); g.input.reset(); state.area = null; g.areaAcc = 1; closePanels(); if (m.s === 'in' && C) { g.cam.yaw = C.T.r + Math.PI; this.own = 0.93; } }
    if (!me || !C) return;
    if (m.s === 'in') { g.hud.center('암행어사 출두', `산적 ${m.n}명을 모두 쓰러뜨리세요`, 'gold'); g.sfx.play('bimuDrum'); }
    else if (m.s === 'go') { const b = g.ents.get(m.m); g.sfx.play('alarm'); if (b && this.text) g.ents.say(b, this.text.CASES[C.t].boss, 4.6); }
    else if (m.s === 'won') { g.sfx.play('fanfare'); g.hud.center('산적을 모두 잡았습니다', '이제 판결만 남았습니다', 'gold'); for (let i = 0; i < 4; i++) g.ents.map.get(-740 - i)?.model.emote?.('cheer'); }
    else if (m.s === 'time') g.hud.center('산적이 달아났습니다', '전열을 가다듬고 다시 출두하세요', 'red');
    else if (m.s === 'end' && m.why !== 'win') g.hud.toast('사건이 벌어진 자리로 돌아가 다시 출두할 수 있습니다.');
  }

  // ---------------------------------------------------------------- 판결
  async sentence() {
    const g = this.game, C = this._case(); if (!C || C.i === undefined || g.tale.on || this.M) return; this.after = ''; await this.words(); g.foughtAt = 0;
    const ctx = await g.tale.play({ small: '암행어사', name: '판결', sub: C.T.name, extra: this._cast(C), mate: 'p' + C.c, st: (x) => this.text.verdict(C, x) }); if (!ctx?.pick) return;
    const T = g.tale, key = T.key; T.box.classList.add('off'); T.veil.classList.add('half'); T.skipBtn.hidden = true;
    const m = await new Promise((ok) => { const t = setTimeout(() => ok(null), 7000); this.paid = (x) => { clearTimeout(t); ok(x); }; T.got = (x) => { clearTimeout(t); ok(x); }; net.send({ t: 'eosa', a: 'judge', w: ctx.pick }); }); this.paid = T.got = null; if (T.key !== key) return;
    if (!m || m.fail) { T.close(); g.hud.toast(m?.fail || '서버의 답이 없습니다. 잠시 뒤에 다시 판결해 주세요.', 'warn'); return; }
    g.sfx.play(m.g === 3 ? 'fanfare' : 'quest');
    const tip = !C.right ? `진짜 범인은 ${josa(man[C.who[C.c].id].name, '이었')}습니다. 흔적 넷이 모두 맞는 사람은 하나뿐입니다.` : m.g === 3 ? '거짓말을 깨는 증거로 범인을 꼼짝 못 하게 했습니다.' : C.ev < 2 ? '범인의 거짓말을 깨는 증거를 내밀면 별 셋입니다. 둘뿐이었다는 말이나, 보았다는 것과 어긋나는 흔적을 찾아보세요.' : '너무 캐물어 눈치를 채였습니다. 캐묻기를 두 번까지만 하면 별 셋입니다.';
    T.card = h('div', { class: 'tl-card eo-card' }, h('small', null, `암행어사 · ${ctx.pick === 'a' ? '엄한 판결' : '너그러운 판결'}`), h('h3', null, C.T.name), h('div', { class: 'eo-stars' }, [1, 2, 3].map((i) => h('i', { class: i <= m.g ? 'on' : '', style: { 'animation-delay': `${i * 0.18}s` }, html: starArt }))), h('p', null, tip), m.prize ? h('p', { class: 'tl-new' }, h('i', { html: uiIcon('hanger') }), `공적을 쌓아 ${josa(m.prize, '을')} 받았습니다. 옷장에서 걸칠 수 있습니다.`) : null, rewardChips(m),
      h('div', { class: 'tl-acts' }, h('button', { class: 'btn primary', onclick: async () => { T.card?.remove(); T.card = null; await T._fade(true); T.close(); } }, '길을 떠난다')));
    T.el.append(T.card);
  }
}
const isBusy = (g) => g.tale.on || g.photo.on || state.me.dead || g.brush.on || g.pets.on;

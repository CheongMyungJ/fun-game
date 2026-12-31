// 동료의 이야기 장면: 정해진 자리에 배우를 세우고 카메라가 말하는 이를 따라가며, 아래 말상자에 말이 나온다.
//   이야기의 짜임과 들판의 일은 shared/matestory.js, 장면의 글과 자리는 taletext.js(처음 볼 때 불러온다)
//   장면은 내 화면에서만 벌어진다. 몸은 서버에서 제자리에 있고, 끝나면 그 자리로 돌아온다(사진 찍기와 같다)
import './ui/tale.css';
import { MATES } from '@shared/mates.js';
import { TALES, CHOSEUNG, nextTale, taleAt, taleDone, taleQuest, wornLook } from '@shared/matestory.js';
import { QUEST_BY_ID } from '@shared/quests.js';
import { ITEMS } from '@shared/items.js';
import { angleDiff } from '@shared/noise.js';
import { WORLD } from '@shared/world.js';
import { josa } from '@shared/josa.js';
import { state, events } from './state.js';
import { net } from './net.js';
import { createCharacter } from './models/character.js';
import { createMonster } from './models/monster.js';
import { whenMonster } from './models/bank.js';
import { tameBeast } from './models/friendbeast.js';
import { createProp } from './models/props.js';
import { strHash } from './models/util.js';
import { groundAt } from './engine/terrain.js';
import { buildingHeightAt } from './engine/scatter.js';
import { closePanels } from './ui/panels.js';
import { h, fmt, itemTile } from './ui/dom.js';
import { uiIcon } from './ui/icons.js';
import { typing } from './ui/typing.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ORD = ['첫째', '둘째', '셋째'];
export const FOV = 34;
const BIG = new Set(['cheer', 'flex', 'dance', 'wave', 'bow', 'deepbow', 'heart']);      // 팔을 크게 쓰는 몸짓은 물러서서 비춘다
const LAMP = { wlamp: [1.1, 0.4], brazier: [0.9, 0.1], cairn: [0.4, 0.15] };      // 빛을 내는 기물 [높이, 세기]
const TAN = Math.tan((FOV * Math.PI) / 360);

// 할 이야기가 있을 때 동료가 먼저 꺼내는 말 [새 이야기, 들판의 일을 마쳤을 때]
const NUDGE = {
  sol: ['저기… 할 얘기가 있는데, 잠깐 들어 줄래?', '다 됐다! 잠깐만, 할 말이 있어.'],
  bawu: ['나 할 말 있는데. 밥 얘기 아니고.', '됐다! 잠깐 앉아 봐. 얘기 좀 하자.'],
  yeoul: ['…잠깐 시간 있어? 물이 이상한 말을 해.', '끝났어. …잠깐만 여기 있어 줄래?'],
  geumeum: ['할 얘기가 있어. 귀 좀 빌리지.', '끝났군. 잠깐 얘기 좀 하지.'],
  ari: ['손님, 저기… 이건 복채 안 받는 얘긴데요. 들어 줄래요?', '다 됐다! 손님, 잠깐만요. 할 말이 있어요.'],
};
const L = (cls, look, name) => ({ make: () => createCharacter({ classId: cls, look, seed: strHash(name) }), name });
const N = (npc, name) => ({ make: () => createCharacter({ npcLook: npc, seed: strHash(name) }), name });
const B = (id, name, o) => ({ make: () => tameBeast(id, o), name, need: id, beast: o?.scale || 1 });

export class Tale {
  constructor(game) {
    this.game = game; this.on = false; this.cast = new Map(); this.props = []; this.wait = 0; this.told = {};
    net.on('taleEnd', (m) => this.got?.(m));
    events.on('sys', (m) => { if (this.on && m?.kind === 'warn') this.got?.({ fail: m.text }); });
  }

  // ---------------------------------------------------------------- 어디까지 했나
  // { mode: 'start' 새 이야기를 들을 수 있다 | 'go' 들판의 일을 하는 중 | 'end' 마무리할 차례 | 'lock' 아직 | 'done' 다 들었다, c 마당, q 임무 id }
  status(id) {
    const m = state.mates?.own[id], me = state.me; if (!m || !me) return { mode: 'lock' };
    if (taleDone(m)) return { mode: 'done' };
    const { c, why } = nextTale(id, m, me.lv), q = taleQuest(id, state.quests?.active);
    if (q) { const g = state.quests.active[q]; return { mode: QUEST_BY_ID[q].obj.every((o, i) => (g[i] || 0) >= o.n) ? 'end' : 'go', c, q }; }
    return { mode: why ? 'lock' : 'start', why, c };
  }
  ready(id) { const s = this.status(id).mode; return s === 'start' || s === 'end'; }
  beside(id) { const me = this.game.ents.me; for (const e of this.game.ents.crew) if (e.mate === id && e.own === state.me?.id && !e.dead && Math.hypot(e.x - me.x, e.z - me.z) < 14) return e; return null; }

  // 장면을 펼칠 수 없을 때는 까닭을 알린다
  _why() {
    const g = this.game, me = g.ents.me;
    if (!me || state.me.dead || g.pro.on || g.photo.on) return '지금은 이야기를 나눌 수 없습니다.';
    if (state.run || state.room || g.inn.indoor) return '이야기는 들판이나 마을에서 들을 수 있습니다.';
    if (g.foughtAt && g.ents.clock - g.foughtAt < 4) return '싸움이 끝난 뒤에 이야기할 수 있습니다.';
    if (g.angler.S || g.player.gather || g.home.decor.on || g.dun.stage || state.carry) return '하던 일을 마치고 이야기해 보세요.';
    return '';
  }
  // 곁의 동료에게 말을 건다. 따라다니고 있지 않으면 먼저 부른다
  async talk(id) {
    const g = this.game, s = this.status(id); if (this.on || !['start', 'end'].includes(s.mode)) return;
    closePanels();
    const why = this._why(); if (why) return void g.hud.toast(why);
    if (g.ents.me.horse) g.riding.off();
    if (!this.beside(id)) {
      if (state.mates.on[0] !== id) net.send({ t: 'mateGo', id, slot: 0 });
      for (let i = 0; i < 40 && !this.beside(id); i++) await new Promise((ok) => setTimeout(ok, 100));
      if (!this.beside(id)) return void g.hud.toast(`${josa(MATES[id].name, '을')} 부르지 못했습니다. 잠시 뒤에 다시 해 보세요.`);
    }
    if (this.on || g.ents.me.horse || this._why()) return;
    await this._show(id, taleAt(state.mates.own[id]), s.mode, s.q?.at(-1));
  }
  // 지난 이야기를 다시 본다
  async replay(id, i) {
    if (this.on) return; closePanels(); const why = this._why() || (this.game.ents.me.horse ? '말에서 내린 뒤에 볼 수 있습니다.' : ''); if (why) return void this.game.hud.toast(why);
    const t = state.mates.own[id].tale; await this._show(id, i, 'both', t[i * 2]);
  }

  // ---------------------------------------------------------------- 장면 흐름
  async _show(id, i, mode, way) {
    const c = TALES[id].ch[i], again = mode === 'both', key = (this.key = {});
    this.on = true; this._ui(); this.veil.classList.add('on'); this._enter();
    const live = () => this.key === key && this.on;
    try {
      const { SCENES } = await import('./taletext.js'); if (!live()) return;
      const S = SCENES[c.id], own = state.mates.own[id], ctx = { w: way, past: own.tale || '', me: state.me.name, again };
      this.mate = id; this.ctx = ctx;
      if (mode !== 'end') {
        await this._title(id, i, c.name); if (!live()) return;
        await this._stage(S.open); if (!live()) return;
        ctx.want = again ? way : ''; ctx.pick = '';
        await this._run(S.open.go(ctx), key); if (!live()) return;
        ctx.w = ctx.pick;
        if (!again) { net.send({ t: 'tale', a: 'start', m: id, w: ctx.pick }); await this._fade(true); this.close(); this.game.hud.toast(`${MATES[id].name}의 이야기 「${c.name}」 임무를 시작합니다.`); return; }
        await this._fade(true); if (!live()) return;
      }
      ctx.want = again ? own.tale[i * 2 + 1] : ''; ctx.pick = '';
      if (mode === 'end') await this._title(id, i, c.name, true);
      const E = S.end(ctx); if (!live()) return;
      await this._stage(E); if (!live()) return;
      await this._run(E.go, key); if (!live()) return;
      if (again) { await this._fade(true); this.close(); return; }
      await this._finish(id, c, ctx, key);
    } catch (e) { console.error('이야기 장면 오류', e); if (this.key === key) { this.close(); this.game.hud.toast('이야기를 이어 가지 못했습니다. 다시 말을 걸어 보세요.'); } }
  }
  // 다른 데서 지은 장면을 펼친다(암행어사). S: { small, name, sub 제목 석 줄, extra 배우, mate 마주 선 이, st:(ctx) => 무대 }
  //   끝까지 보면 고른 것이 담긴 ctx 를 돌려주고 장면은 켜 둔 채로 둔다(이어서 close 를 부른다). 펼치지 못하거나 끊기면 null
  async play(S) {
    const g = this.game; if (this.on) return null; closePanels(); if (g.ents.me?.horse) g.riding.off();
    const why = this._why(); if (why) { g.hud.toast(why); return null; }
    const key = (this.key = {}), live = () => this.key === key && this.on, ctx = this.ctx = { pick: '', want: '', me: state.me.name };
    this.on = true; this._ui(); this.veil.classList.add('on'); this._enter(); this.extra = { ...this.extra, ...S.extra }; this.mate = S.mate;
    try {
      if (S.name) { await this._head3(S); if (!live()) return null; }
      const st = S.st(ctx); await this._stage(st); if (!live()) return null;
      await this._run(st.go, key); return live() ? ctx : null;
    } catch (e) { console.error('장면 오류', e); if (this.key === key) this.close(); return null; }
  }
  async _head3(S) {
    this.titleEl.replaceChildren(h('small', null, S.small), h('b', null, S.name), S.sub ? h('span', null, S.sub) : null); this.titleEl.classList.add('on');
    this.game.sfx.play('chime'); await this._sleep(1.9); this.titleEl.classList.remove('on'); if (!this.skip) await this._sleep(0.35);
  }
  // 마당 닫기: 서버의 답을 받고 보상을 보여 준다
  async _finish(id, c, ctx, key) {
    this.box.classList.add('off'); this.veil.classList.add('half'); this.skipBtn.hidden = true;
    for (;;) {
      const m = await new Promise((ok) => { const t = setTimeout(() => ok({ fail: '서버의 답이 없습니다.' }), 7000); this.got = (x) => { clearTimeout(t); ok(x); }; net.send({ t: 'tale', a: 'end', m: id, e: c.end ? ctx.pick : undefined }); });
      this.got = null; if (this.key !== key) return;
      if (!m.fail) { this._card(id, c, ctx, m); return; }
      const again = await new Promise((ok) => { this.card = h('div', { class: 'tl-card' }, h('p', null, m.fail), h('div', { class: 'tl-acts' }, h('button', { class: 'btn', onclick: () => ok(false) }, '나중에'), h('button', { class: 'btn primary', onclick: () => ok(true) }, '다시 해 보기'))); this.el.append(this.card); });
      this.card.remove(); this.card = null; if (this.key !== key) return;
      if (!again) { this.close(); return; }
    }
  }
  _card(id, c, ctx, m) {
    const full = !!m.full, r = c.reward, i = TALES[id].ch.indexOf(c); this.game.sfx.play(full ? 'fanfare' : 'quest');
    const note = full ? h('p', { class: 'tl-new' }, h('i', { html: uiIcon('hanger') }), `${josa(MATES[id].name, '이')} 새 옷을 입었습니다. 동료 창에서 갈아입힐 수 있습니다.`) : null;
    this.card = h('div', { class: 'tl-card' }, h('small', null, `${MATES[id].name}의 이야기 · ${ORD[i]} 마당`), h('h3', null, c.name), h('p', null, c.sum[c.end ? ctx.pick : ctx.w]), note,
      h('div', { class: 'tl-gain' }, h('span', { class: 'chip xp' }, `경험치 ${fmt(r.xp)}`), h('span', { class: 'chip' }, `${fmt(r.gold)}전`), h('span', { class: 'chip mate' }, `${josa(MATES[id].name, '과')}의 정 +${c.bond}`), r.items.map(([k, n]) => h('span', { class: 'q-ritem' }, itemTile({ id: k, n }, { cls: 'mini' }), `${ITEMS[k].name} ×${n}`))),
      h('div', { class: 'tl-acts' }, h('button', { class: 'btn primary', onclick: async () => { this.card?.remove(); this.card = null; await this._fade(true); this.close(); } }, '돌아가기')));
    this.el.append(this.card);
  }

  // ---------------------------------------------------------------- 한 걸음씩
  async _run(steps, key) {
    for (const s of steps.flat(9)) {
      if (!s) continue;
      if (this.key !== key || !this.on) return;
      await this._step(s, key);
    }
  }
  _step(s, key) {
    // 배열은 flat 으로 펴지므로 대사는 { who, txt } 로 적는다(taletext.js 의 say)
    if (typeof s === 'string') return this._line('', s);
    if (s.who !== undefined) return this._line(s.who, s.txt, s);
    if (s.pick) return this._pick(s, key);
    if (s.stage) return (async () => { if (!this.skip) await this._fade(true); if (this.key === key) await this._stage(s.stage, true); })();
    if (s.snd && !this.skip) this.game.sfx.play(s.snd);
    if (s.act) { const a = this.cast.get(s.act[0]); if (a && !this.skip) { s.act[1] && a.model.emote?.(s.act[1]); s.act[2] !== undefined && this._expr(a, s.act[2]); } }
    if (s.walk) { const [who, x, z, v = 1.5, turn] = s.walk, a = this.cast.get(who); if (a) { const p = this._at(x, z); a.to = { ...p, v, r: turn === undefined ? null : this.set.r + turn }; if (this.skip) { a.x = p.x; a.z = p.z; a.to = null; if (turn !== undefined) a.r = this.set.r + turn; } } }
    if (s.hide) for (const k of [s.hide].flat()) { const a = this.cast.get(k); if (a) a.gone = true; }
    if (s.show) { const a = this.cast.get(s.show[0]); if (a) { a.gone = false; if (s.show.length > 1) { const p = this._at(s.show[1], s.show[2]); a.x = p.x; a.z = p.z; a.r = this.set.r + (s.show[3] || 0); } } }
    if (s.arm) { const a = this.cast.get(s.arm); if (a) a.armed = s.on !== 0; }
    if (s.lit) for (const p of this.props) if (p.tag === s.lit) p.off = s.on === 0;
    if (s.shot) this._shot(s.shot, s);
    if (s.t && !this.skip) { this.box.classList.add('off'); return this._sleep(s.t); }
    return null;
  }
  _sleep(sec) { return new Promise((ok) => { this.go = ok; this.timer = setTimeout(ok, sec * 1000); }).finally(() => { clearTimeout(this.timer); this.go = null; }); }
  async _line(who, txt, o = {}) {
    if (this.skip) return;
    const a = who && this.cast.get(who), me = who === 'me';
    this.box.classList.remove('off'); this.box.classList.toggle('told', !who);
    this.nameEl.textContent = me ? state.me.name : who ? o.as || a?.name || '' : ''; this.type.say(txt);
    if (a) {
      if (o.to) this.heard = o.to; else if (this.speaker && this.speaker !== who) this.heard = this.speaker;
      this.speaker = who;
      if (o.face !== undefined) this._expr(a, o.face);
      if (o.emo) a.model.emote?.(o.emo); else a.model.gesture?.(clamp(txt.length / 22, 1, 2.6));
      if (o.face !== undefined && o.emo) this._expr(a, o.face);
      if (o.shot !== null) this._shot(o.shot || who, o);
    } else if (o.shot) this._shot(o.shot, o);
    await new Promise((ok) => { this.go = () => { if (!this.type.done) this.type.finish(); else ok(); }; this.end = ok; });
    this.go = this.end = null;
  }
  _pick({ pick, on }, key) {
    this.skip = false; this.skipBtn.hidden = false;
    return new Promise((ok) => {
      const want = this.ctx.want, box = h('div', { class: 'tl-picks' });
      pick.forEach(([label], i) => { const k = 'ab'[i]; box.append(h('button', { class: 'tk-pick' + (want === k ? ' was' : ''), disabled: !!want && want !== k, onclick: () => { this.game.sfx.play('ui'); box.remove(); this.el.classList.remove('asking'); this.ctx.pick = k; ok(pick[i][1]); } }, h('span', null, label, want === k ? h('small', null, '그날 고른 말') : null))); });
      this.el.append(box); this.el.classList.add('asking'); this.picks = box;
      const f = on || this.mate, a = this.cast.get(f); if (a) { this.speaker = f; if (f !== 'me') this.heard = 'me'; this._shot(f, { left: true, d: 2.3, to: f === 'me' ? this.mate : 'me' }); }
    }).then((then) => this._run(then || [], key));
  }

  // ---------------------------------------------------------------- 무대와 배우
  _actor(k) {
    const id = MATES[k] && k;
    if (id) return { make: () => createCharacter({ classId: MATES[id].cls, look: wornLook(id, state.mates.own[id]), seed: strHash(MATES[id].name) }), name: MATES[id].name };
    return {
      choseung: L(CHOSEUNG.cls, CHOSEUNG.lk.split('.').map((v, i) => (i === 2 ? 'x' : v)).join('.'), CHOSEUNG.name), jangbaek: N('warrior', '두령 장백'), noeul: N('ferry', '뱃사공 노을'), chief: N('elder', '촌장'), manseok: N('trader', '객주 만석'), yeonhwa: N('shaman', '무녀 연화'),
      wolf: B('wolf', '붉은 끈'), pup1: B('wolf', '새끼 늑대', { red: false, scale: 0.44 }), pup2: B('wolf', '새끼 늑대', { red: false, scale: 0.4 }), pup3: B('wolf', '새끼 늑대', { red: false, scale: 0.36 }),
      yacha: { make: () => createMonster('yacha'), name: '외뿔 야차', need: 'yacha', fat: 0.8 },
      dokkaebi: { make: () => createMonster('dokkaebi'), name: '꺼벙이 도깨비', need: 'dokkaebi', fat: 0.6 },
      nuri: { ...N('child', '누리'), ghost: true }, ...(this.extra ||= {}),
    }[k];
  }
  _at(x, z) { const { at: [X, Z], r } = this.set, s = Math.sin(r), c = Math.cos(r); return { x: X + x * c + z * s, z: Z - x * s + z * c }; }
  async _stage(st, soft) {
    const g = this.game, me = g.ents.me, key = this.key;
    const { EXTRAS } = await import('./taletext.js');
    for (const [k, [cls, look, name, ghost]] of Object.entries(EXTRAS)) (this.extra ||= {})[k] ||= { ...L(cls, look, name), ghost: !!ghost };
    this._clear(); g.scatter?.setClear({ x: st.at[0], z: st.at[1], r: st.open ?? 8.5 }); g.grass?.setTrim(true); this.set = { r: 0, day: 0.36, sky: 'clear', ...st }; this.speaker = this.heard = ''; this.shot = null;
    const need = new Set(Object.keys(st.cast).map((k) => this._actor(k)?.need).filter(Boolean)); await Promise.all([...need].map(whenMonster)); if (this.key !== key) return;
    for (const [k, [x, z, turn = 0, how]] of Object.entries(st.cast)) {
      const p = this._at(x, z), r = this.set.r + turn;
      if (k === 'me') { this._put({ ...p, r }); this.cast.set('me', { id: 'me', model: me.model, x: p.x, z: p.z, r, me: true, name: state.me.name, home: r }); this._rest(me.model); if (how) me.model.emote?.(how); this._tall(this.cast.get('me')); continue; }
      const d = this._actor(k), m = d.make(), a = { id: k, model: m, group: m.group, x: p.x, z: p.z, r, home: r, name: d.name, beast: d.beast, fat: d.fat, ghost: d.ghost, gone: how === 'off' };
      m.inWorld = true; m.group.rotation.order = 'YXZ'; m.setOutline?.(true); this._rest(m);
      if (d.ghost) for (const t of m._mats || []) t.emissive?.set('#2a6fa8').multiplyScalar(0.5);
      g.world.scene.add(m.group); this.cast.set(k, a); this._tall(a);
      if (how === 'armed') a.armed = true; else if (how && how !== 'off') m.emote?.(how);
    }
    for (const [type, x, z, ry = 0, tag, k = 1] of st.props || []) { const o = createProp(type), p = this._at(x, z); o.setState?.(0, true, null, null); o.group.position.set(p.x, type === 'flamp' ? WORLD.seaLevel : g.ents.floorOf({ x: p.x, z: p.z }), p.z); o.group.rotation.y = this.set.r + ry; o.group.scale.setScalar(k); g.world.scene.add(o.group); this.props.push({ o, tag, type }); }
    g._wxAt = null; g.areaAcc = 1; g.cam.free = null;
    this._shot('wide'); this._place(0); this.step(0);
    if (!soft || !this.skip) { await this._sleep(0.35); }
    if (this.key === key) this._fade(false);
  }
  _rest(m) { if (!m._stow) return; m.stop?.(); m.setExpr?.(''); m.setMove?.(0); m._weaponHidden = true; m._applyWeaponVis(); }
  // 서 있을 때의 머리 높이. 앉거나 숙이면 카메라도 그만큼 내려간다
  _tall(a) { a.group ||= a.model.group; a.hy = this._head(a); }
  _head(a) { const n = a.beast || a.fat ? null : a.model.getAnchor?.('head'); if (!n) return 0; n.updateWorldMatrix(true, false); return n.matrixWorld.elements[13] - a.group.position.y; }
  _expr(a, e) { a.expr = e || ''; a.model.setExpr?.(a.expr); }
  _clear() {
    for (const a of this.cast.values()) { if (a.me) { a.model.setExpr?.(''); continue; } a.group.removeFromParent(); a.model.dispose?.(); }
    for (const p of this.props) { p.o.group.removeFromParent(); p.o.dispose?.(); }
    this.cast.clear(); this.props = []; if (this.lit) this.game.world.lights.setGroup('tale', []); this.lit = null;
  }
  _put(p) {
    const me = this.game.ents.me;
    me.x = me.tx = me.stepX = p.x; me.z = me.tz = me.stepZ = p.z; me.r = me.tr = p.r; me.y = this.game.ents.floorOf(me);
    me.group.position.set(me.x, me.y, me.z); me.group.rotation.y = me.r;
    Object.assign(state.me, { x: me.x, z: me.z, r: me.r }); this.game.player.lastSent = { x: this.home.x, z: this.home.z, r: this.home.r, m: 0 };
  }
  _enter() {
    const g = this.game, me = g.ents.me;
    if (state.auto) g.player.setAuto(false);
    g.nav.stop(); g.player.halt?.(); g.player.vx = g.player.vz = 0; g.input.reset(); me.model.setMove(0); me.model.stop?.();
    this.home = { x: me.x, z: me.z, r: me.r }; this.hp = state.me.hp; this.skip = false;
    this.keep = { yaw: g.cam.yaw, pitch: g.cam.pitch };
    document.body.classList.add('telling');
  }
  close() {
    if (!this.on) return;
    const g = this.game, me = g.ents.me;
    this.on = false; this.key = null; this.got = null; clearTimeout(this.timer); this.type?.stop(); this._clear(); this.el?.remove(); this.el = this.card = null; this.set = null; this.wait = 1.5; g.scatter?.setClear(null); g.grass?.setTrim(false);
    document.body.classList.remove('telling');
    if (me && state.me) { this._put(this.home); me.model._weaponHidden = false; me.model._applyWeaponVis?.(); me.model.setExpr?.(''); me.model.lookYaw = me.model.lookPitch = 0; }
    g.cam.free = null; if (this.keep) { g.cam.yaw = this.keep.yaw; g.cam.pitch = this.keep.pitch; } g.cam.dist = g.cam.targetDist; g.cam.initialized = false;
    g._wxAt = null; g.areaAcc = 1;
  }

  // ---------------------------------------------------------------- 카메라
  // 'wide' 모두, 이름이면 그 사람. d 거리, left 화면 왼쪽에 세운다, side 보는 쪽을 뒤집는다
  _shot(who, o = {}) {
    if (this.skip) return;
    const S = this.set, W = S.wide || {};
    if (Array.isArray(who)) {      // 물건이나 풍경: [오른쪽, 앞, 높이, 거리, 보는 쪽, 내려보는 각도]
      const [x, z, h = 0.4, d = 2.4, a = 0.4, pitch = 0.25] = who, p = this._at(x, z);
      this.shot = { x: p.x, z: p.z, h, a: S.r + a, d, pitch, t: 0, drift: 0.02, zoom: 0.02, wide: true }; return;
    }
    if (who === 'wide' || !this.cast.get(who)) {
      const c = [...this.cast.values()].filter((a) => !a.gone), x = c.reduce((s, a) => s + a.x, 0) / c.length, z = c.reduce((s, a) => s + a.z, 0) / c.length, far = Math.max(...c.map((a) => Math.hypot(a.x - x, a.z - z)));
      const p = W.at ? this._at(...W.at) : { x, z };
      this.shot = { x: p.x, z: p.z, h: W.h ?? 1.0, a: S.r + (o.a ?? W.a ?? 0.5), d: o.d ?? W.d ?? Math.max(5.2, far * 2 + 3.4), pitch: W.pitch ?? 0.12, k: 0, t: 0, drift: 0.035, zoom: 0.02, wide: true };
      return;
    }
    const s = this.cast.get(who), H = s.model.height || 1.7;
    const to = this.cast.get(o.to || (this.heard && this.heard !== who ? this.heard : who === 'me' ? this.mate : 'me')) || s;
    const tid = to.id; if (this.shot?.who === who && this.shot.to === tid && !o.d && !o.shot && !o.left && !(BIG.has(o.emo) && this.shot.d < 2.8)) { this.shot.near = 0.88; return; }      // 같은 사람이 이어 말하면 조금 다가선다
    const sp = s.to || s, tp = to.to || to, base = to === s ? s.home : Math.atan2(tp.x - sp.x, tp.z - sp.z), tight = ['sad', 'cry', 'wow'].includes(o.face) && !o.emo;
    const d = o.d || (s.beast ? 1.5 + s.beast * 0.9 : s.fat ? 3.2 : (BIG.has(o.emo) ? 2.9 : tight ? 1.7 : 2.25) * clamp(H / 1.6, 0.72, 1)), sg = (o.left ? -1 : who < (to.id || '') ? 1 : -1) * (o.side ? -1 : 1);
    // 앞모습이 보이고, 가리는 것이 없고, 무대의 뒤쪽 풍경이 배경이 되는 자리를 고른다
    let a = base, best = -9;
    for (const off of [0.42, 0.62, 0.85, 0.24, 1.1, 0, 1.4, -0.24, -0.42, -0.62, -0.85, -1.1, -1.4].map((v) => v * sg)) {
      const v = this._open(sp, base + off, d, s) + 0.24 * Math.cos(base + off - S.r) - 0.4 * Math.max(0, Math.abs(off) - 0.65) - 0.4 * Math.max(0, 0.3 - Math.abs(off)); if (v > best + 0.01) { best = v; a = base + off; }
    }
    const off = angleDiff(a, base), w = 2 * d * TAN * this.game.world.camera.aspect, k = o.left ? 0.17 : off > 0 ? -0.1 : 0.1;
    const fwd = s.beast ? 0.42 * s.beast : 0;
    this.shot = { who, to: tid, follow: { x: s.x, z: s.z }, x: s.x + Math.sin(s.r) * fwd + Math.cos(a) * w * k, z: s.z + Math.cos(s.r) * fwd - Math.sin(a) * w * k, h: s.beast ? H * 0.62 : H * 0.9 - d * TAN * 0.3, a, d, pitch: s.beast ? 0.2 : 0.04, t: 0, drift: 0.012 * Math.sign(off || 1), zoom: 0.012, near: 1 };
  }
  // 그 자리에서 s 가 얼마나 트여 보이는가(0..1). 집, 언덕, 다른 배우를 살핀다
  _open(s, a, d, who = s) {
    const y = this.game.ents.floorOf({ x: s.x, z: s.z }), dx = Math.sin(a), dz = Math.cos(a);
    for (let t = 0.5; t < d + 0.3; t += 0.3) { const x = s.x + dx * t, z = s.z + dz * t; if (buildingHeightAt(x, z) > 1.1 || groundAt(x, z) > y + 1.05) return t / (d + 0.4) * 0.5; }
    let v = 1;
    for (const b of this.cast.values()) {
      if (b === who || b.gone) continue;
      const q = b.to || b, px = q.x - s.x, pz = q.z - s.z, t = px * dx + pz * dz, off = Math.hypot(px - dx * t, pz - dz * t), tall = (b.model.height || 1.7) > (who.model.height || 1.7) * 0.5;
      if (tall && t > 0.25 && t < d + 0.4 + (b.fat || 0)) v = Math.min(v, clamp((off - 0.3 - (b.fat || 0)) / (0.12 + Math.max(0, d - t) * 0.6), 0, 1) * 0.5 + 0.5);      // 카메라에 가까울수록 더 비켜서야 한다
    }
    return v;
  }
  step(dt) {
    const g = this.game;
    if (state.me.dead || state.me.hp < this.hp - 0.5) { this.close(); if (!state.me.dead) g.hud.toast('위험합니다! 이야기는 조금 뒤에 이어서 합시다.'); return; }
    this.hp = state.me.hp;
    const s = this.shot; if (!s) return;
    const w = s.follow && this.cast.get(s.who); if (w) { s.x += w.x - s.follow.x; s.z += w.z - s.follow.z; s.follow = { x: w.x, z: w.z }; }
    s.t += dt; const e = 1 - Math.exp(-dt * 1.4); s.n = (s.n ?? 1) + ((s.near ?? 1) - (s.n ?? 1)) * e;
    const y = g.ents.floorOf({ x: s.wide ? s.x : this.cast.get(s.who)?.x ?? s.x, z: s.wide ? s.z : this.cast.get(s.who)?.z ?? s.z }), yaw = s.a + Math.PI + Math.min(8, s.t) * s.drift; let pitch = s.pitch, d = s.d * s.n * (1 - Math.min(8, s.t) * s.zoom);
    const q = this.cast.get(s.who); if (q && !q.beast && q.hy) s.low = (s.low ?? clamp(q.hy - this._head(q), -0.1, 1.1)) + (clamp(q.hy - this._head(q), -0.1, 1.1) - (s.low ?? 0)) * (s.t < 0.05 ? 0 : 1 - Math.exp(-dt * 2.2));
    const ty = y + s.h - (s.low || 0);
    for (let i = 0; i < 24; i++) { const cp = Math.cos(pitch), cx = s.x - Math.sin(yaw) * cp * d, cz = s.z - Math.cos(yaw) * cp * d, cy = ty + Math.sin(pitch) * d, b = buildingHeightAt(cx, cz); if (cy > Math.max(groundAt(cx, cz), -0.4) + 0.2 && !(b && cy < y + b)) break; if (pitch < s.pitch + 0.5) pitch += 0.05; else d *= 0.94; }
    const c = g.cam; if (!c.free || this.cut !== s) { this.cut = s; Object.assign(c, { tx: s.x, ty, tz: s.z, yaw, pitch, dist: d }); c.camera.fov = FOV; c.camera.updateProjectionMatrix(); }
    c.free = { x: s.x, y: ty, z: s.z, yaw, pitch, dist: d, fov: FOV };
    this._light(s, y, yaw);
  }
  // 어두운 때에는 카메라 옆에서 얼굴을 비추는 빛을 둔다
  _light(s, y, yaw) {
    const W = this.game.world, on = W.night > 0.25, L = this.key1 ||= { s: 1, bare: true, i: 0.3 }, k = Math.min(2.2, s.d * 0.7 + 0.3), a = yaw + Math.PI + 0.5;
    L.x = s.x + Math.sin(a) * k; L.z = s.z + Math.cos(a) * k; L.y = y + (s.wide ? 2.4 : 1.95);
    L.i = this.props.some((p) => LAMP[p.type]) ? 0.18 : 0.3;                       // 등이나 화로가 있으면 얼굴 빛은 거들기만 한다
    if (this.lit !== on) { this.lit = on; W.lights.setGroup('tale', on ? [L, ...this.props.filter((p) => LAMP[p.type]).slice(0, 3).map((p) => ({ x: p.o.group.position.x, y: p.o.group.position.y + LAMP[p.type][0], z: p.o.group.position.z, s: 1, i: LAMP[p.type][1], bare: true }))] : []); }
  }
  // 나무가 가리면 비치게 할 자리
  get focus() { const a = this.shot && this.cast.get(this.shot.who), me = this.game.ents.me; return a ? { x: a.x, y: this.game.ents.floorOf(a) + 1.2, z: a.z, r: 1.6 } : { x: this.shot?.x ?? me.x, y: me.y + 1, z: this.shot?.z ?? me.z, r: 3.2 }; }
  // 배우들이 걷고, 말하는 이를 바라본다
  after(dt) {
    const g = this.game, S = this.set; if (!S) return;
    for (const e of g.ents.map.values()) { if (!e.group || e.isMe) continue; if (e.kind !== 'npc' || Math.hypot(e.x - S.at[0], e.z - S.at[1]) < (S.clear ?? 7)) { e.group.visible = false; if (e.horse) e.horse.group.visible = false; } }
    for (const a of g.townlife.list) if ((a.kind === 'man' || a.kind === 'work') && Math.hypot(a.group.position.x - S.at[0], a.group.position.z - S.at[1]) < 9) a.group.visible = false;
    this._place(dt);
    for (const p of this.props) { p.o.update?.(dt); p.o.group.visible = !p.off; }
  }
  _place(dt) {
    const g = this.game, sp = this.cast.get(this.speaker);
    for (const a of this.cast.values()) {
      const m = a.model; let mv = 0;
      if (a.to) {
        const dx = a.to.x - a.x, dz = a.to.z - a.z, d = Math.hypot(dx, dz), go = a.to.v * dt;
        if (d <= go + 0.02) { a.x = a.to.x; a.z = a.to.z; if (a.to.r !== null) a.home = a.to.r; else a.home = a.r; a.to = null; } else { a.x += dx / d * go; a.z += dz / d * go; a.home = Math.atan2(dx, dz); mv = Math.min(1, a.to.v / 6.5); }
      }
      // 말하는 사람은 듣는 이를, 듣는 사람은 말하는 이를 본다. 고개로 모자라면 몸도 돌린다
      const t = a === sp ? this.cast.get(this.heard || (a.me ? this.mate : 'me')) : sp, see = t && t !== a && !a.to && !t.gone, want = see ? Math.atan2(t.x - a.x, t.z - a.z) : a.home;
      let k = angleDiff(want, a.r);
      const turn = a.to ? k : Math.abs(k) > 0.8 || !see ? k - (see ? Math.sign(k) * 0.55 : 0) : 0; a.r += clamp(turn, -dt * (a.to ? 9 : 2.6), dt * (a.to ? 9 : 2.6)); k = see ? angleDiff(want, a.r) : 0;
      a.look = (a.look || 0) + (clamp(k, -1.05, 1.05) - (a.look || 0)) * Math.min(1, dt * 5);
      m.lookYaw = a.look; m.lookPitch = see ? clamp(((a.model.height || 1.7) - (t.model.height || 1.7)) * 0.45, -0.4, 0.45) : 0;
      if (a.me) { const me = g.ents.me; if (me.x !== a.x || me.z !== a.z) { me.x = me.tx = a.x; me.z = me.tz = a.z; } me.r = me.tr = state.me.r = a.r; this._hands(a); if (a.expr !== undefined && !m.action?.def.emote && m.expr !== a.expr) m.setExpr(a.expr); continue; }
      const y = Math.max(g.ents.floorOf({ x: a.x, z: a.z }), a.ghost ? WORLD.seaLevel : -9) + (a.ghost ? 0.12 + Math.sin(g.ents.clock * 1.6) * 0.05 : 0);
      a.group.visible = !a.gone; a.group.position.set(a.x, y, a.z); a.group.rotation.y = a.r;
      m.setMove?.(mv); if (dt > 0) m.update(dt);
      if (m._stow) this._hands(a);
      if (a.expr !== undefined && !m.action?.def?.emote && m.expr !== a.expr) m.setExpr?.(a.expr);
    }
  }
  // 장면에서는 무기를 거둔다. armed 인 사람만 든다
  _hands(a) { const m = a.model, off = !a.armed; if (m._weaponHidden === off || (!off && m.action)) return; m._weaponHidden = off; m._applyWeaponVis(); }
  get day() { return this.on && this.set ? this.set.day : null; }
  get sky() { return this.on && this.set ? { k: this.set.sky, v: this.set.sky === 'clear' ? 0 : this.set.wet ?? 0.6 } : null; }
  get mood() { return this.on && this.set ? this.set.mood || 'tale' : ''; }

  // ---------------------------------------------------------------- 화면
  _ui() {
    this.type = typing(); this.nameEl = h('b');
    const tap = () => { if (this.card || this.el?.classList.contains('asking')) return; this.go?.(); };
    this.box = h('div', { class: 'tk-box off' }, h('div', { class: 'tk-name' }, this.nameEl), this.type.el, this.type.more);
    this.skipBtn = h('button', { class: 'tl-skip', onclick: (e) => { e.stopPropagation(); this.skip = true; clearTimeout(this.timer); this.type.finish(); (this.end || this.go)?.(); } }, '건너뛰기');
    this.veil = h('div', { class: 'tl-veil' }); this.titleEl = h('div', { class: 'tl-title' });
    this.el = h('div', { id: 'tale' }, h('div', { class: 'tl-tap', onclick: tap }), h('i', { class: 'tl-bar' }), this.box, this.veil, this.titleEl, this.skipBtn);
    this.box.addEventListener('click', tap);
    this.game.uiRoot.appendChild(this.el);
  }
  _fade(on) { this.veil?.classList.toggle('on', on); if (on) this.box?.classList.add('off'); return on ? this._sleep(0.45) : null; }
  async _title(id, i, name, end) {
    this.titleEl.replaceChildren(h('small', null, `${MATES[id].name}의 이야기 「${TALES[id].name}」`), h('b', null, name), h('span', null, end ? '마무리' : `${ORD[i]} 마당`)); this.titleEl.classList.add('on');
    this.game.sfx.play('chime'); await this._sleep(end ? 1.5 : 2.1); this.titleEl.classList.remove('on'); if (!this.skip) await this._sleep(0.4);
  }

  // ---------------------------------------------------------------- 들판에서
  // 곁에 있는 동료에게 할 이야기가 있으면 손쓰기 단추에 나온다(다른 할 일이 없을 때만)
  interact() {
    const id = state.mates?.on[0]; if (!id || this.on || state.run || state.room || !this.ready(id)) return null;
    if (this.game.hud.bossEnt || (this.game.foughtAt && this.game.ents.clock - this.game.foughtAt < 5)) return null;      // 싸우는 동안에는 단추가 앞을 가리지 않게
    const e = this.beside(id), me = this.game.ents.me; if (!e || Math.hypot(e.x - me.x, e.z - me.z) > 5.5) return null;
    return { type: 'tale', key: id, label: '이야기', icon: 'chat' };
  }
  // 새 이야기가 생기거나 들판의 일을 마치면 동료가 먼저 말을 꺼낸다
  update(dt) {
    if (this.on || (this.wait -= dt) > 0) return; this.wait = 1;
    const id = state.mates?.on[0]; if (!id || !state.me || this.game.pro.on) return;
    const s = this.status(id), key = s.c?.id + s.mode, e = this.beside(id);
    for (const c of this.game.ents.crew) if (c.own === state.me.id && c.plate) { const k = c.mate === id ? s.mode : ''; if (c.taleMark !== k) { c.taleMark = k; c.plate.classList.toggle('tale-new', k === 'start'); c.plate.classList.toggle('tale-end', k === 'end'); } }
    if (!e || (s.mode !== 'start' && s.mode !== 'end') || this.told[key] || state.run || state.room || (this.game.foughtAt && this.game.ents.clock - this.game.foughtAt < 5)) return;
    this.told[key] = true; this.game.ents.say(e, NUDGE[id][s.mode === 'end' ? 1 : 0]);
    events.emit('sys', { text: s.mode === 'end' ? `${MATES[id].name}에게 말을 걸어 이야기를 마무리하세요.` : `${josa(MATES[id].name, '이')} 할 이야기가 있는 것 같습니다. 가까이에서 ‘이야기’를 눌러 보세요.`, kind: 'good' });
  }
}

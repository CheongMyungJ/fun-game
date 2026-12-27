// 둔갑: 사람의 몸과 짐승의 몸을 바꿔 입히고, 뛰어오르기·날기·헤엄치기와 짐승의 재주를 맡는다(규칙은 shared/forms.js, 서버는 server/game/form.js).
//   ent.beast 지금 입은 짐승('' 사람) · ent.human 벗어 둔 사람의 모델 · ent.altY 땅과 떨어져 있을 때의 절대 높이 · ent.jump 뛰어오르는 중
import { FORMS, FORM, FLY, LEAP, SECRETS, SECRET_BY_ID, DRAFTS_AT, TAL_REACH, formCan, formSpeed, onStone, perk } from '@shared/forms.js';
import { CLASSES } from '@shared/classes.js';
import { PATTERNS } from '@shared/talisman.js';
import { TOWN_BY_ID, inTown, landNo } from '@shared/world.js';
import { insideSolid } from '@shared/collision.js';
import { stoneAt } from '@shared/stones.js';
import { angleDiff, clamp } from '@shared/noise.js';
import { createForm } from './models/monster.js';
import { monsterReady, whenMonster, warmMonsters } from './models/bank.js';
import { groundAt, floorAt, heightAt } from './engine/terrain.js';
import { buildingHeightAt } from './engine/scatter.js';
import { state, events, serverNow } from './state.js';
import { net } from './net.js';
import { buzz } from './impact.js';

const r2 = (v) => Math.round(v * 100) / 100, rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)];
const back = (t) => { const c = 1.9, u = t - 1; return 1 + (c + 1) * u * u * u + c * u * u; };
const RANGE = { den: 3.2, deep: 3.2, tal: 5.2 };
// 몸마다 카메라를 얼마나 낮추고 물릴지 [높이, 거리]
const EYE = { beom: [-0.3, 0.5], yeo: [-0.62, -0.4], su: [-0.95, -1.2], du: [-0.2, 0.2] };
const FEAR = ['버, 범이다!', '으악, 사람 살려!', '문 닫아걸어라!', '저, 저리 가거라!', '아이고, 산군님!', '어, 어머니!'];
// 산군의 하루에서 남긴 옛이야기에 따라 범골 사람들이 나를 대하는 태도
const TOWN = TOWN_BY_ID.beomgol, KIDS = new Set(['child', 'bugkid', 'magpie_kid', 'kite_kid']);
const BOW = ['산신님, 떡 좀 드시고 가십시오.', '아이고, 산신님 오셨습니까.', '산신님, 지난밤도 편안했습니다.', '할머니의 할머니가 말씀하신 그대로시네.', '얘들아, 산신님께 인사드려야지.'];
const WAVE = ['호랑이다! 안녕!', '꽃신 물어다 준 호랑이지?', '아무한테도 말 안 할게요!', '나는 하나도 안 무서워!'];
const SHUT = ['빗장 걸어라! 범이 왔다!', '불 꺼! 숨소리도 내지 마라!', '문 닫아! 어서!', '해 지기 전에 들어오랬잖니!'];
const KNOWN = ['아이고, 자네였나!', '휴, 십년감수했네.', '간 떨어질 뻔했구먼!', '다음엔 기침이라도 하고 오게.'];

export class Forms {
  constructor(game) {
    this.game = game; this.E = game.ents;
    this.reset();
    net.on('form', (m) => this._on(m));
    net.on('leap', (m) => { const e = this.E.get(m.id); if (e && !e.isMe) this._launch(e, m.x, m.z, m.d); });
    net.on('flap', (m) => { const e = this.E.get(m.id); if (e && !e.isMe) this._flapFx(e); });
    net.on('scent', (m) => { this.scent = { x: m.x, z: m.z, den: m.den || '' }; this.trail = 0; this.game.sfx.play('chime'); });
    events.on('dos', () => { this.warm(); this.game.wilds.refresh(); });
  }
  reset() {
    this.scent = null; this.trail = 0; this.held = false; this.diving = false; this.rising = false; this.climb = 0; this.vy = 0; this.sp = 0;
    this.flapAt = 0; this.sniffAt = 0; this.busyT = 0; this.jobs = []; this.fearT = 0; this.scared = new Map(); this.asked = ''; this.t = 0; this.eye = [0, 0]; this.markT = 0; this.goal = null; this.wetY = 0;
  }
  get me() { return this.E.me; }
  get id() { return this.me?.beast || ''; }
  // 배운 짐승의 모양을 미리 빚어 둔다
  warm() { if (state.dos?.f.length) warmMonsters([...state.dos.f, ...(state.tg?.sk ? [state.tg.sk] : [])].map((f) => 'form:' + f)); }
  thrift() { return perk(state.dos, 'light') ? 0.8 : 1; }
  // 땅 위에서의 빠르기(m/s)
  run(ent) { return FORMS[ent.beast].run * (ent.isMe && perk(state.dos, 'swift') ? 1.08 : 1); }
  topSpeed(ent) { return formSpeed(ent.beast, ent.altY !== undefined) || 1; }

  // ---------------------------------------------------------- 바꾸라고 청하기
  ask(f) {
    const me = this.me, g = this.game;
    if (!me || state.me.dead) return;
    if (f && !state.dos.f.includes(f)) { events.emit('sys', { text: '아직 배우지 않은 둔갑입니다.', kind: 'info' }); return; }
    if (f && (g.riding.tame || g.netting.on)) return;
    if (f) { g.player.cancelChannel(); g.nav.stop(); g.input.reset(); }
    g.player.action = g.player.buffer = null;
    net.send({ t: 'form', f: f || '' });
  }
  _on(m) {
    const ent = this.E.get(m.id);
    if (!ent) return;
    if (ent.kind !== 'p') { this.game._form(ent, m); return; }        // 몬스터의 모습 바꾸기
    if (m.re) { this.reskin(ent, m.k || ''); return; }
    if (m.no) { if (ent.isMe && (ent.beast || '') !== m.f) this.wear(ent, m.f, true); return; }
    ent.skin = m.f && m.k || ''; if (m.f) this.wear(ent, m.f); else this.shed(ent, m.why || '');
  }

  // ---------------------------------------------------------- 몸 갈아입기
  wear(ent, f, still = false) {
    if ((ent.beast || '') === f) return;
    if (!f) return this.shed(ent, '');
    this.game.riding.drop(ent); this.game.emotes.stop(ent);
    if (ent.human) this._human(ent);
    ent.beast = f; ent.jump = null; ent.wantY = undefined; ent.tied = CLASSES[ent.classId]?.color || '#ffffff';
    const key = 'form:' + (f === 'beom' && ent.skin || f);                 // 산군의 하루에서 얻은 털빛
    if (monsterReady(key)) this._put(ent, f, still);
    else whenMonster(key).then(() => { if (this.E.get(ent.id) === ent && ent.beast === f && !ent.human) this._put(ent, f, still); });
    if (!still) this._onFx(ent, f);
    if (ent.isMe) this._mine(f);
  }
  _swap(ent, m) {
    const old = ent.group, g = m.group;
    if (ent.trails) { for (const t of ent.trails) this.game.fx.freeTrail(t); ent.trails = null; ent.tipPrev = null; }
    m.inWorld = true; g.rotation.order = 'YXZ'; g.position.copy(old.position); g.rotation.set(0, ent.r, 0); g.visible = old.visible;
    old.removeFromParent(); this.E.scene.add(g);
    ent.model = m; ent.group = g; ent.olOn = true; m.setOutline?.(true);
  }
  // 범의 몸을 입은 채로 털빛만 갈아입는다
  reskin(ent, k) {
    ent.skin = k; if (ent.beast !== 'beom' || !ent.human) return;
    whenMonster('form:' + (k || 'beom')).then(() => { if (this.E.get(ent.id) !== ent || ent.beast !== 'beom' || !ent.human || ent.skin !== k) return; const was = ent.model, m = createForm(k || 'beom'); this._swap(ent, m); ent.height = m.height; ent.base = m.group.scale.x; ent.popT = 0; m.tie?.(ent.tied); this.game.fx.smoke(ent.x, ent.y + 0.8, ent.z, { color: '#fff0d8', n: 10, life: 0.7, size: 1 }); try { was.dispose?.(); } catch { /* 무시 */ } });
  }
  _put(ent, f, still) {
    const m = createForm(f === 'beom' && ent.skin || f), human = ent.model;
    human.stop?.(); ent.human = human; ent.humanH = ent.height;
    this._swap(ent, m); ent.height = m.height; ent.base = m.group.scale.x; ent.popT = still ? 1 : 0;
    m.tie?.(ent.tied);
    if (ent.dead) m.setDead(true, true);
  }
  // 사람의 몸을 되찾는다
  _human(ent) {
    const m = ent.human, was = ent.model;
    this._swap(ent, m); ent.height = ent.humanH; ent.human = null; ent.group.scale.setScalar(ent.base0 || 1);
    try { was.dispose?.(); } catch { /* 무시 */ }
    if (ent.dead) m.setDead(true, true); else if (m.dead) m.setDead(false);
    m.setStance?.(ent.two || 0);
  }
  shed(ent, why = '') {
    const was = ent.beast;
    if (!was) return;
    ent.beast = ''; ent.wantY = undefined; ent.jump = null;
    if (ent.altY !== undefined && (was === 'su' || ent.isMe && why === 'move')) ent.altY = undefined;      // 물에서는 서버가 뭍으로 옮겨 준다
    if (ent.human) this._human(ent);
    ent.popT = undefined;
    if (ent.wantLook !== ent.look) this.E._wear(ent);
    if (why !== 'move') this._offFx(ent, was, why);
    if (ent.isMe) this._mine('', was, why);
  }
  drop(ent) { try { ent.human?.dispose?.(); } catch { /* 무시 */ } ent.human = null; }
  // 내 몸이 바뀌었을 때의 살림
  _mine(f, was = '', why = '') {
    const g = this.game, p = g.player;
    state.form = f; this.held = this.diving = this.rising = false; this.climb = this.vy = this.sp = 0; this.busyT = 0; this.jobs.length = 0; this.scent = null; this.goal = null;
    p.attackHeld = false; p.action = p.buffer = p.dodge = null; p.beast(f);
    if (f && f !== 'beom' && state.auto) p.setAuto(false);
    if (why === 'hurt') g.hud.toast('맞아서 둔갑이 풀렸습니다.', 'warn');
    events.emit('form', { f, was, why });
    if (!f && was === 'beom') this._relief();
  }

  // ---------------------------------------------------------- 바뀌는 순간
  _onFx(ent, f) {
    const { fx, sfx, cam } = this.game, F = FORMS[f], { x, z } = ent, y = ent.y, mine = ent.isMe, d = mine ? 0 : Math.hypot(x - this.me.x, z - this.me.z);
    if (d > 45) return;
    const near = d < 26, play = (n, o) => { if (near) sfx.play(n, { gain: mine ? 1 : 0.5, ...o }); };
    fx.smoke(x, y, z, { color: F.soft, n: 16, life: 0.62, size: 1.05 });
    fx.puffs(x, y + 0.7, z, { color: F.color, color2: F.soft, n: 10, speed: 2.6, size: 0.8, life: 0.5, rad: 0.5 });
    fx.ring(x, z, { rad: 3.2, color: F.color, core: F.soft, life: 0.5 }); fx.flash(x, y + 1, z, { color: F.soft, size: 3.6, life: 0.2 });
    fx.glints(x, y + 0.9, z, { color: F.soft, n: 16, rad: 1.1, life: 0.9, rise: 2.2 });
    play('stealth'); play('bloom', { rate: 1.15 });
    if (f === 'beom') { this.E.later(0.16, () => { play('roar', { rate: 0.86 }); fx.dust(x, y, z, { n: 10, size: 0.7, speed: 4, ring: 0.8 }); if (mine) { cam.addShake(0.2); cam.punch(3); } }); }
    else if (f === 'du') { play('gust'); fx.shards(x, y + 1.2, z, { color: '#ffffff', color2: '#dfe6f4', n: 14, speed: 3.4, size: 0.2, gravity: 1.2, life: 1.5, drag: 2 }); }
    else if (f === 'yeo') { play('bell', { gain: 0.5 }); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; this.E.later(i * 0.03, () => fx.flames(x + Math.sin(a) * 1.3, y + 0.3, z + Math.cos(a) * 1.3, { n: 3, rad: 0.12, size: 0.6, speed: 1.8, life: 0.55, color: '#5ab4ff', core: '#e0f6ff' })); } }
    else { play('splash'); fx.shards(x, y + 0.6, z, { color: '#bfeefa', color2: '#ffffff', n: 16, speed: 5, size: 0.16, gravity: 12, life: 0.7 }); if (heightAt(x, z) < 0) fx.plash(x, z, { size: 1.6 }); }
    if (mine) buzz(24, true);
    // 곁의 동료는 화들짝 놀란다
    if (ent.kind === 'p') for (const a of this.E.crew) if (a.own === ent.id && !a.dead && !a.horse && Math.hypot(a.x - x, a.z - z) < 10) this.E.later(rnd(0.15, 0.4), () => { if (!a.dead && !(a.model.moveTarget > 0)) this.game.emotes.show(a, 'wow'); });
  }
  _offFx(ent, was, why) {
    const { fx, sfx } = this.game, F = FORMS[was], { x, z } = ent, y = ent.y, d = this.me ? Math.hypot(x - this.me.x, z - this.me.z) : 0;
    if (d > 45) return;
    fx.smoke(x, y, z, { color: why === 'charm' ? '#ffc4e6' : F.soft, n: 12, life: 0.55, size: 0.95 }); fx.glints(x, y + 1, z, { color: F.color, n: 9, rad: 0.8, life: 0.7, rise: 1.8 });
    fx.flash(x, y + 1, z, { color: F.soft, size: 2.6, life: 0.16 });
    if (d < 26) { sfx.play(why === 'hurt' ? 'snap' : 'pop', { gain: ent.isMe ? 1 : 0.5 }); sfx.play('swapOff', { gain: ent.isMe ? 0.8 : 0.35 }); }
  }

  // ---------------------------------------------------------- 뛰어오르기
  // 겨눌 자리: 바라보는 쪽에서 가장 높이 오를 수 있는 데, 없으면 앞으로 훌쩍
  aim() {
    const me = this.me, p = this.game.player, y0 = groundAt(me.x, me.z), r = p.inputMoving ? p.moveYaw : me.r, land = landNo(me.z);
    let best = null, bs = -1e9;
    for (const off of [0, 0.14, -0.14, 0.3, -0.3, 0.48, -0.48]) for (let d = LEAP.max; d >= LEAP.min; d -= 0.8) {
      let x = me.x + Math.sin(r + off) * d, z = me.z + Math.cos(r + off) * d;
      const s = stoneAt(x, z);
      if (s && stoneAt(me.x, me.z) !== s) { const dx = x - s.x, dz = z - s.z, l = Math.hypot(dx, dz), lim = s.r * 0.55; if (l > lim) { x = s.x + dx / l * lim; z = s.z + dz / l * lim; } }
      const D = Math.hypot(x - me.x, z - me.z), y = groundAt(x, z), up = y - y0;
      if (D > LEAP.max + 1 || up > LEAP.up + 0.6 || y < -0.5 || !formCan('beom', land, x, z) || insideSolid(x, z, 0.35)) continue;
      const sc = (up > 1.6 ? 12 + up - Math.abs(D - 6) * 0.1 : -Math.abs(D - LEAP.flat) * 0.6) - Math.abs(off) * (up > 1.6 ? 5 : 9);
      if (sc > bs) { bs = sc; best = { x, z, d: D, y, up }; }
    }
    return best;
  }
  leap() {
    const me = this.me, g = this.game, p = g.player, cost = LEAP.sta * this.thrift();
    if (!me || me.beast !== 'beom' || me.jump || state.me.dead || p.stunned() || p.busy() && p.action.t < p.cancelAt(p.action) * 0.6) return false;
    if (state.me.sta < cost) { events.emit('nosta', {}); return false; }
    const t = this.aim();
    if (!t) { g.hud.toast('뛰어내릴 만한 자리가 없습니다.'); return false; }
    p.cancelChannel(); p.action = p.buffer = null; me.model.stop();
    net.send({ t: 'mv', x: r2(me.x), z: r2(me.z), r: r2(me.r), m: 1 });
    net.send({ t: 'fact', a: 'leap', x: r2(t.x), z: r2(t.z) });
    state.me.sta -= cost; events.emit('me', {});
    this._launch(me, r2(t.x), r2(t.z), 0.42 + t.d * 0.035); buzz(14);
    return true;
  }
  _launch(ent, x, z, dur) {
    const { fx, sfx } = this.game, y0 = ent.y, y1 = Math.max(groundAt(x, z), 0), d = Math.hypot(x - ent.x, z - ent.z);
    ent.r = ent.tr = Math.atan2(x - ent.x, z - ent.z);
    ent.jump = { t: 0, dur, x0: ent.x, z0: ent.z, y0, x1: x, z1: z, y1, h: 0.9 + d * 0.1 + Math.max(0, y1 - y0) * 0.14 };
    ent.altY = y0; ent.model.play?.('fmLeap', dur + 0.16);
    const s = Math.sin(ent.r), c = Math.cos(ent.r);
    if (this._heard(ent) < 30) { fx.dust(ent.x, y0, ent.z, { n: 8, size: 0.6, speed: 3, dir: [-s * 1.4, -c * 1.4] }); fx.speedLines(ent.x + s, y0, ent.z + c, s, c, { n: 9, color: '#ffe6c4', speed: 15, rad: 1, life: 0.26 }); sfx.play('dash', { rate: 0.86, gain: ent.isMe ? 1 : 0.5 }); }
  }
  _heard(ent) { return this.me ? Math.hypot(ent.x - this.me.x, ent.z - this.me.z) : 99; }
  _jump(ent, dt) {
    const J = ent.jump, u = Math.min(1, (J.t += dt) / J.dur), e = 1 - (1 - u) ** 1.7;
    ent.x = J.x0 + (J.x1 - J.x0) * u; ent.z = J.z0 + (J.z1 - J.z0) * u;
    ent.altY = Math.max(J.y0 + (J.y1 - J.y0) * (J.y1 > J.y0 ? e : u * u) + J.h * 4 * u * (1 - u), groundAt(ent.x, ent.z) * (u > 0.75 ? 1 : 0) - (u > 0.75 ? 0 : 99));
    if (ent.isMe) { state.me.x = ent.x; state.me.z = ent.z; }
    if (u < 1) return;
    ent.jump = null; ent.altY = undefined; ent.tx = ent.x; ent.tz = ent.z; ent.y = J.y1;
    const { fx, sfx, cam } = this.game, d = this._heard(ent);
    if (d > 34) return;
    fx.dust(ent.x, J.y1, ent.z, { n: 10, size: 0.65, speed: 3.6, ring: 0.7 }); fx.ring(ent.x, ent.z, { rad: 2.2, color: '#fff0d8', life: 0.3, teeth: 12 });
    sfx.hit('bodyfall', { gain: ent.isMe ? 0.5 : 0.25, rate: 0.9 });
    if (ent.isMe) { cam.addShake(0.1); cam.kick(0, 0, 0, -0.08); buzz(20); }
  }

  // ---------------------------------------------------------- 날기
  _flapFx(ent) {
    const { fx, sfx } = this.game, d = this._heard(ent);
    ent.model.flap?.();
    if (d > 36) return;
    sfx.play('gust', { rate: 1.25, gain: ent.isMe ? 0.75 : 0.35 });
    const g = Math.max(groundAt(ent.x, ent.z), 0);
    fx.puffs(ent.x, ent.y + 0.2, ent.z, { color: '#ffffff', color2: '#d8e6f6', n: 5, speed: 2, size: 0.55, life: 0.4, rad: 0.7, up: -1.4, alpha: 0.6 });
    if (ent.y - g < 3) { if (heightAt(ent.x, ent.z) < -0.2) fx.plash(ent.x, ent.z, { size: 0.9 }); else fx.dust(ent.x, g, ent.z, { n: 7, size: 0.5, speed: 3.4, ring: 0.6 }); }
  }
  flap() {
    const me = this.me, cost = FLY.sta * this.thrift();
    if (!me || me.beast !== 'du' || this.t < this.flapAt || state.me.dead || this.game.player.stunned()) return false;
    if (state.me.sta < cost) { events.emit('nosta', {}); this.flapAt = this.t + 0.5; return false; }
    this.flapAt = this.t + FLY.gap;
    if (me.altY === undefined) { me.altY = me.y; this.sp = Math.hypot(this.game.player.vx, this.game.player.vz); this.vy = 1; }
    this.climb = Math.min(FLY.lift * 1.5, Math.max(0, this.climb) + FLY.lift); this.diving = false;
    state.me.sta -= cost; events.emit('me', {});
    net.send({ t: 'fact', a: 'flap' });
    this._flapFx(me); buzz(8);
    return true;
  }
  // 내려앉을 수 있는 바닥: 땅, 물낯 바로 위, 지붕 위
  perch(x, z) { const g = groundAt(x, z), h = buildingHeightAt(x, z); return h ? g + h + 0.25 : g < -0.35 ? 0.6 : g; }
  canLand(x, z) { return groundAt(x, z) >= -0.35 && !buildingHeightAt(x, z) && formCan('du', landNo(z), x, z) && !insideSolid(x, z, 0); }
  _fly(dt, moving, mag) {
    const me = this.me, p = this.game.player, swift = perk(state.dos, 'swift') ? 1.08 : 1, top = FORMS.du.fly * swift;
    if (this.held && this.climb < 0.8 && this.t >= this.flapAt) this.flap();
    if (moving) {
      const off = angleDiff(p.moveYaw, me.r), rate = 2.1 + 2.4 * (1 - this.sp / top);
      me.r += clamp(off * (1 - Math.exp(-dt * 5)), -rate * dt, rate * dt);
      const want = top * mag * Math.max(0.3, Math.cos(Math.min(1.5, Math.abs(off) * 0.8)));
      this.sp += clamp(want - this.sp, -9 * dt, 10 * dt);
    } else this.sp = Math.max(0, this.sp - 6.5 * dt);
    // 오르내림
    const dr = DRAFTS_AT(me.x, me.z), y = me.altY;
    let v = -FLY.sink * (this.sp < 3 ? 1.35 : 1);
    if (this.diving) v = -FLY.fall;
    else if (dr && y < dr.top) { v = Math.min(8.5, 2 + (dr.top - y) * 1.6); this.climb = 0; }
    else if (this.climb > 0) v = FLY.rise;
    this.vy += (v - this.vy) * (1 - Math.exp(-dt * (v > this.vy ? 7 : 3)));
    if (this.climb > 0) this.climb -= Math.max(0.4, this.vy) * dt;
    if (this.draft !== !!dr) { this.draft = !!dr; if (dr) { this.game.sfx.play('gust', { rate: 0.8 }); buzz(12); } }
    let ny = Math.min(y + this.vy * dt, Math.max(groundAt(me.x, me.z), 0) + FORM.ceil);
    // 앞으로: 몸보다 높은 벽과 벼랑은 막아선다
    const land = landNo(me.z), n = Math.max(1, Math.ceil(this.sp * dt / 0.5)), sx = Math.sin(me.r) * this.sp * dt / n, sz = Math.cos(me.r) * this.sp * dt / n;
    const open = (x, z) => formCan('du', land, x, z, true) && this.perch(x, z) <= ny + 0.8;
    for (let i = 0; i < n; i++) {
      if (open(me.x + sx, me.z + sz)) { me.x += sx; me.z += sz; }
      else if (open(me.x + sx, me.z)) me.x += sx;
      else if (open(me.x, me.z + sz)) me.z += sz;
      else { this.sp *= 0.5; break; }
    }
    const fl = this.perch(me.x, me.z);
    if (ny <= fl) {
      if (this.vy <= 0.1 && this.canLand(me.x, me.z)) { this._touch(me); return Math.min(1, this.sp / this.run(me)); }
      ny = fl; if (this.vy < 0) this.vy = 0;
    }
    me.altY = ny;
    p.vx = p.vz = 0;
    return Math.min(1, this.sp / top);
  }
  _touch(me) {
    me.altY = undefined; this.climb = 0; this.diving = false; this.held = false;
    const p = this.game.player, v = Math.min(this.sp, this.run(me));
    p.vx = Math.sin(me.r) * v; p.vz = Math.cos(me.r) * v;
    this.game.fx.dust(me.x, groundAt(me.x, me.z), me.z, { n: 5, size: 0.4, speed: 2 }); this.game.sfx.play('rustle', { gain: 0.6 });
    this.vy = 0;
  }

  // ---------------------------------------------------------- 헤엄
  _swim(dt, moving, mag) {
    const me = this.me, p = this.game.player, g = groundAt(me.x, me.z);
    if (me.altY > Math.max(0, g) + 0.3) return -1;      // 바위에서 내려오거나 하늘에서 바뀌었을 때: 떨어지는 중(step)
    if (g > -0.6) {      // 얕은 데서는 걷는다
      if (me.altY !== undefined) { me.altY = undefined; this.vy = 0; p.vx = Math.sin(me.r) * this.sp * 0.6; p.vz = Math.cos(me.r) * this.sp * 0.6; }
      this.rising = false; return -1;
    }
    if (me.altY === undefined) { me.altY = Math.min(0, Math.max(g + 0.3, me.y)); this.sp = Math.hypot(p.vx, p.vz); this.game.fx.plash(me.x, me.z, { size: 1 }); this.game.sfx.play('splash', { gain: 0.6 }); }
    const y = me.altY, top = FORMS.su.swim * (perk(state.dos, 'swift') ? 1.08 : 1);
    if (moving) {
      const off = angleDiff(p.moveYaw, me.r);
      me.r += clamp(off * (1 - Math.exp(-dt * 8)), -4.4 * dt, 4.4 * dt);
      this.sp += clamp(top * mag * Math.max(0.25, Math.cos(Math.min(1.5, Math.abs(off) * 0.8))) - this.sp, -12 * dt, 14 * dt);
    } else this.sp = Math.max(0, this.sp - 8 * dt);
    if (this.held) this.rising = false;
    const v = this.held ? -4.6 : this.rising ? 5 : y > -0.7 ? Math.min(1.6, -y * 3) : 0.12;
    this.vy += (v - this.vy) * (1 - Math.exp(-dt * 6));
    const ny = clamp(y + this.vy * dt, g + 0.32, 0);
    if (ny >= -0.02) this.rising = false;
    if ((y > -0.5) !== (ny > -0.5)) { this.game.sfx.play(ny < y ? 'bubble' : 'splash', { gain: 0.8 }); this.game.fx.plash(me.x, me.z, { size: 1.2 }); }
    me.altY = ny;
    const land = landNo(me.z), n = Math.max(1, Math.ceil(this.sp * dt / 0.4)), sx = Math.sin(me.r) * this.sp * dt / n, sz = Math.cos(me.r) * this.sp * dt / n;
    const open = (x, z) => { const q = groundAt(x, z); return formCan('su', land, x, z) && q <= me.altY + 0.9; };
    for (let i = 0; i < n; i++) {
      if (open(me.x + sx, me.z + sz)) { me.x += sx; me.z += sz; } else if (open(me.x + sx, me.z)) me.x += sx; else if (open(me.x, me.z + sz)) me.z += sz; else { this.sp *= 0.6; break; }
      me.altY = Math.max(me.altY, Math.min(0, groundAt(me.x, me.z) + 0.32));
    }
    p.vx = p.vz = 0;
    return Math.min(1, this.sp / top);
  }

  // 땅을 걷는 대신 짐승이 움직인다(player.js 가 부른다). 맡지 않으면 -1
  flow(dt, moving, mag) {
    const me = this.me;
    if (me.jump) { this.game.player.vx = this.game.player.vz = 0; return 0; }
    if (this.busyT > 0 && me.altY === undefined) { this.game.player.vx = this.game.player.vz = 0; return 0; }
    if (me.beast === 'su') return this._swim(dt, moving, mag);
    if (me.beast !== 'du') return -1;
    if (me.altY === undefined) {
      if (me.y - groundAt(me.x, me.z) > 1 && Math.hypot(me.x - me.stepX, me.z - me.stepZ) < 2) { me.altY = me.y; this.sp = Math.hypot(this.game.player.vx, this.game.player.vz); this.vy = 0; }
      else {      // 벼랑 끝에서 앞으로 걸으면 그대로 바람을 탄다
        const p = this.game.player, w = p.moveYaw, x = me.x + Math.sin(w) * 0.9, z = me.z + Math.cos(w) * 0.9;
        if (!moving || me.y - Math.max(groundAt(x, z), 0) < 2.6 || !formCan('du', landNo(me.z), x, z, true)) return -1;
        me.altY = me.y; me.r = w; this.sp = Math.max(4.5, Math.hypot(p.vx, p.vz)); this.vy = 1.5; this.climb = 0; this._flapFx(me);
      }
    }
    return this._fly(dt, moving, mag);
  }
  // 서버에 알릴 높이. 떠 있거나 잠겨 있을 때만
  sendY() { const e = this.me; return e.altY === undefined || (e.beast !== 'du' && e.beast !== 'su') || (e.beast === 'su' && e.altY > -0.05) ? undefined : r2(e.altY); }
  // 하늘에 떠 있으면 기력이 차지 않는다
  get tired() { const e = this.me; return e?.beast === 'du' && e.altY !== undefined && !DRAFTS_AT(e.x, e.z); }

  // ---------------------------------------------------------- 단추. 맡았으면 true
  press(slot, down) {
    const f = this.id;
    if (!f) return false;
    if (slot === 'ult' || slot === 'swap') return true;
    if (f === 'beom') { if (slot !== 'dodge') return false; if (down) this.leap(); return true; }
    if (f === 'du') {
      if (slot === 'attack') { this.held = down; if (down) this.flap(); return true; }
      if (slot === 'dodge') { if (this.me.altY === undefined) return false; this.diving = down; if (down) this.climb = 0; return true; }
      return true;
    }
    if (f === 'su') {
      if (slot === 'attack') { if (down && this.me.altY === undefined) this.game.hud.toast('깊은 물에 들어가면 잠수할 수 있습니다.'); this.held = down && this.me.altY !== undefined; return true; }
      if (slot === 'dodge') { if (this.me.altY === undefined) return false; if (down) { this.rising = true; this.held = false; } return true; }
      return true;
    }
    if (slot === 'attack') { if (down) this.sniff(); return true; }
    if (slot === 's0') { if (down) this.charm(); return true; }
    return slot !== 'dodge';
  }
  release() { this.held = this.diving = false; }
  _do(anim, dur, at, fn) { const me = this.me; me.model.play(anim, dur); this.busyT = dur; this.game.player.vx = this.game.player.vz = 0; this.jobs.push({ t: at, fn }); }
  sniff() {
    if (this.busyT > 0 || this.t < this.sniffAt) return;
    this.sniffAt = this.t + FORM.sniff.cd; state.cds.fm_sniff = serverNow() + FORM.sniff.cd * 1000;
    this.game.nav.stop(); this.game.sfx.play('snort', { rate: 1.6, gain: 0.7 });
    this._do('fmSniff', 1.15, 0.75, () => net.send({ t: 'fact', a: 'sniff' }));
    const me = this.me; for (let i = 0; i < 3; i++) this.E.later(i * 0.26, () => this.game.fx.ring(me.x, me.z, { rad: 3 + i * 2.6, color: '#ffc978', core: '#fff2dc', life: 0.7, width: 0.5 }));
  }
  charm() {
    if ((state.cds.fm_charm || 0) > serverNow()) return;
    net.send({ t: 'fact', a: 'charm' });
  }
  dig() {
    const s = this.scent, me = this.me;
    if (!s || this.busyT > 0) return;
    me.r = Math.atan2(s.x - me.x, s.z - me.z) || me.r;
    this._do('fmDig', 1.35, 1.05, () => { net.send({ t: 'fact', a: 'dig' }); this.scent = null; });
    for (let i = 0; i < 6; i++) this.E.later(0.15 + i * 0.16, () => { this.game.fx.dust(me.x + Math.sin(me.r) * 0.7, me.y, me.z + Math.cos(me.r) * 0.7, { n: 3, size: 0.4, speed: 2.6, dir: [-Math.sin(me.r), -Math.cos(me.r)], color: '#a8875e', color2: '#d8bd92' }); if (i % 2 === 0) this.game.sfx.play('rustle', { rate: 0.8 }); });
  }

  // ---------------------------------------------------------- 살피기·부적 자리·조개
  interact(ent) {
    const dos = state.dos;
    if (!dos || state.run || ent.jump) return null;
    const f = ent.beast || '';
    let hit = null, bd = 1e9;
    for (const s of SECRETS) {
      if (Math.abs(s.x - ent.x) > 9 || Math.abs(s.z - ent.z) > 9 || dos.s.includes(s.id)) continue;
      const d = Math.hypot(s.x - ent.x, s.z - ent.z);
      if (s.stone ? !onStone(s, ent.x, ent.z) || ent.altY !== undefined : d > RANGE[s.k]) continue;
      if (s.k === 'deep' && (f !== 'su' || !(ent.y < s.y + 2.8)) || s.k === 'den' && f !== 'yeo') continue;
      if (d < bd) { bd = d; hit = s; }
    }
    if (hit) return hit.k === 'tal' ? (dos.tal ? { type: 'form', key: 'tal:' + hit.id, s: hit, label: '부적', icon: 'brush' } : null) : { type: 'form', key: 'lore:' + hit.id, s: hit, label: '살피기', icon: 'eye' };
    if (!f) return null;
    if (f === 'yeo' && this.scent && !this.scent.den && Math.hypot(this.scent.x - ent.x, this.scent.z - ent.z) < FORM.sniff.dig) return { type: 'form', key: 'dig', label: '파기', icon: 'paw' };
    if (f === 'su') for (const n of this.E.map.values()) if (n.kind === 'n' && n.nid === 'shell' && n.up && Math.hypot(n.x - ent.x, n.z - ent.z) < FORM.pick && ent.y < n.y + 2.4) return { type: 'form', key: 'pick:' + n.id, n, label: '줍기', icon: 'clam' };
    if (ent.altY !== undefined) return {};
    const near = this.E.nearestInteract(ent.x, ent.z, 3.2);
    return near?.kind === 'npc' && near.npc.inn === undefined ? { type: 'npc', ent: near, label: '대화', icon: 'chat' } : {};
  }
  act(it) {
    const me = this.me, k = it.key.split(':')[0];
    if (this.busyT > 0) return;
    if (k === 'tal') { this.game.brush.open(it.s); return; }
    if (k === 'dig') { this.dig(); return; }
    if (k === 'pick') {
      this.jobs.push({ t: 0.3, fn: () => { net.send({ t: 'fact', a: 'pick', id: it.n.id }); this.game.sfx.play('pickup'); } });
      me.model.play('fmPick', 0.8); me.r = Math.atan2(it.n.x - me.x, it.n.z - me.z) || me.r; return;
    }
    if (me.beast) this._do('fmLook', 1.1, 0.7, () => net.send({ t: 'fact', a: 'find', id: it.s.id })); else net.send({ t: 'fact', a: 'find', id: it.s.id });
    if (it.s.k !== 'sky' && it.s.k !== 'rock') me.r = Math.atan2(it.s.x - me.x, it.s.z - me.z) || me.r;
    this.game.sfx.play('ui');
  }
  // 짐승의 몸으로 말을 걸면: 둔갑을 풀고 마주 선다. 묘한 할미만은 놀라지 않는다
  meet(npc) { if (this.id && npc.npc.id !== 'granny_beomgol') { if (this.id === 'beom') { this.E.say(npc, pick(KNOWN)); this.scared.delete(npc); } this.ask(''); } }

  // ---------------------------------------------------------- 매 프레임(entities.js 가 몸마다 부른다)
  step(ent, dt) {
    const m = ent.model;
    if (ent.popT !== undefined && ent.popT < 1 && ent.human) { ent.popT += dt / 0.36; ent.group.scale.setScalar(ent.base * (ent.popT >= 1 ? 1 : 0.35 + 0.65 * back(ent.popT))); }
    if (ent.jump) this._jump(ent, dt);
    else if (!ent.isMe || (ent.beast !== 'du' && ent.beast !== 'su') || (ent.beast === 'su' && ent.altY > Math.max(0, groundAt(ent.x, ent.z)) + 0.3)) {
      const gy = Math.max(floorAt(ent.x, ent.z, ent.deck), -0.9), water = ent.beast === 'su' && gy < -0.6, want = ent.isMe ? undefined : ent.wantY ?? (water ? 0 : undefined);
      if (want !== undefined) { ent.altY = ent.altY === undefined ? ent.y : ent.altY + (want - ent.altY) * (1 - Math.exp(-dt * 9)); ent.fall = 0; }
      else if (ent.altY !== undefined) {      // 땅으로 떨어진다. 두루미는 사뿐히
        ent.fall = Math.min(ent.beast === 'du' ? 7 : 22, (ent.fall || 0) + 26 * dt); ent.altY -= ent.fall * dt;
        if (ent.altY <= gy) { if (ent.fall > 6 && this._heard(ent) < 30) { this.game.fx.dust(ent.x, gy, ent.z, { n: 6, size: 0.5, speed: 2.6, ring: 0.4 }); this.game.sfx.hit('bodyfall', { gain: 0.3 }); } ent.altY = undefined; ent.fall = 0; }
      }
    }
    if (!m.formId) return;
    const y = this.E.floorOf(ent), v = dt > 0 ? (y - (ent.altP ?? y)) / dt : 0; ent.altP = y;
    m.vy += (clamp(v, -14, 14) - m.vy) * Math.min(1, dt * 8);
    if (ent.beast === 'du') m.air = ent.altY !== undefined ? 1 : 0;
    else if (ent.beast === 'su') {
      m.wet = heightAt(ent.x, ent.z) < -0.6 && y > heightAt(ent.x, ent.z) + 0.05 && y < 0.1; m.under = y < -0.5;
      if (m.wet && this._heard(ent) < 32 && (ent.wake = (ent.wake || 0) - dt) <= 0) {
        const sp = m.moveTarget; ent.wake = m.under ? 0.5 : sp > 0.2 ? 0.16 : 1.1;
        if (m.under) this.game.fx.puffs(ent.x, y + 0.25, ent.z, { color: '#e8fbff', color2: '#ffffff', n: 2, speed: 0.4, size: 0.12, life: 1, rad: 0.15, up: 1.4, alpha: 0.55, grow: 1 });
        else this.game.fx.plash(ent.x - Math.sin(ent.r) * 0.5, ent.z - Math.cos(ent.r) * 0.5, { size: sp > 0.2 ? 0.75 : 0.5 });
      }
    }
  }
  // 바위 끝을 걸어 나갔을 때 툭 떨어지지 않게 높이를 이어받는다(사람도 마찬가지)
  slip(ent, gy) {
    if (ent.altY !== undefined || ent.jump || ent.leap || ent.y - gy < 0.9 || ent.deck) return;
    if (Math.hypot(ent.x - ent.stepX, ent.z - ent.stepZ) < 2 && (ent.beast || stoneAt(ent.stepX, ent.stepZ))) { ent.altY = ent.y; ent.fall = 0; }
  }

  update(dt) {
    this.t += dt;
    const me = this.me, g = this.game;
    if (!me) return;
    if (this.busyT > 0) this.busyT -= dt;
    if (this.jobs.length) { for (const j of this.jobs) j.t -= dt; const due = this.jobs.filter((j) => j.t <= 0); if (due.length) { this.jobs = this.jobs.filter((j) => j.t > 0); for (const j of due) j.fn(); } }
    // 카메라: 몸이 낮으면 낮게, 하늘에서는 멀리, 물 밑에서는 물속에서 본다
    const f = me.beast || '', cam = g.cam, up = f === 'du' && me.altY !== undefined, under = f === 'su' && me.altY !== undefined && me.altY < -0.9, k = 1 - Math.exp(-dt * (under ? 3 : 2.4)), e = f ? EYE[f] : [0, 0];
    cam.bl += ((up ? 0.5 : under ? -1.05 : e[0]) - cam.bl) * k; cam.bf += ((up ? 3.4 : under ? -2.6 : e[1]) - cam.bf) * k; cam.bw += ((up ? 4 + this.sp * 0.5 : f && me.jump ? 5 : 0) - cam.bw) * k;
    cam.sub += ((under ? 1 : 0) - cam.sub) * (1 - Math.exp(-dt * 5)); if (cam.sub < 0.004) cam.sub = 0;
    if (up && this.vy < -5 || this.diving && up) { if ((this.windT = (this.windT || 0) - dt) <= 0) { this.windT = 0.1; g.fx.speedLines(me.x, me.y - 0.4, me.z, Math.sin(me.r), Math.cos(me.r), { n: 3, color: '#ffffff', speed: 10, rad: 1.4, life: 0.24 }); } }
    g.wilds?.lure(f === 'beom' && !me.jump && !state.me.dead ? this._goal(dt) : null);
    this._scent(dt, me); this._fear(dt, me);
  }
  // 뛰어오를 수 있는 높은 자리가 앞에 있으면 표시한다
  _goal(dt) { if ((this.markT -= dt) <= 0) { this.markT = 0.14; const t = this.aim(); this.goal = t && t.up > 1.6 ? t : null; } return this.goal; }
  // 냄새의 자취: 바람결처럼 흘러가 묻힌 자리까지 이어진다
  _scent(dt, me) {
    const s = this.scent;
    if (!s || me.beast !== 'yeo') return;
    const d = Math.hypot(s.x - me.x, s.z - me.z);
    if (d > 140) { this.scent = null; return; }
    if ((this.trail -= dt) > 0) return;
    this.trail = 0.07; this.tk = ((this.tk || 0) + 0.075) % 1;
    const { fx } = this.game, reach = Math.min(d, 17), a = Math.atan2(s.x - me.x, s.z - me.z), q = 1 + this.tk * (reach - 1), w = Math.sin(this.tk * 13 + this.t) * 0.5, x = me.x + Math.sin(a) * q + Math.cos(a) * w, z = me.z + Math.cos(a) * q - Math.sin(a) * w, y = groundAt(x, z);
    fx.puffs(x, y + 0.5 + Math.sin(this.tk * 9) * 0.2, z, { color: s.den ? '#ff9ad0' : '#ffc46a', color2: '#fff4d8', n: 1, speed: 0.3, size: 0.34, life: 0.9, rad: 0.1, up: 0.5, alpha: 0.75, grow: 1.6 });
    if (d < 22 && this.tk < 0.08) { const gy = groundAt(s.x, s.z); fx.glints(s.x, gy + 0.3, s.z, { color: s.den ? '#ffb0dc' : '#ffd98a', n: 8, rad: 0.8, life: 1.2, rise: 2.4 }); if (!s.den) fx.ring(s.x, s.z, { rad: 1.5, color: '#ffc46a', life: 0.9, width: 0.4 }); }
  }
  // 범이 마을을 걸으면 사람들이 놀란다
  _fear(dt, me) {
    if ((this.fearT -= dt) > 0) return;
    this.fearT = 0.25;
    for (const t of this.E.map.values()) {
      if (t.kind !== 'p' || t.beast !== 'beom' || !inTown(t.x, t.z)) continue;
      const mine = t === me && Math.hypot(t.x - TOWN.x, t.z - TOWN.z) < 60 ? state.tg.n : -1;
      if (mine === 0) { this._greet(t); continue; }
      const cry = mine === 2 ? SHUT : FEAR; this.game.townlife.scare(t.x, t.z, FORM.calm * (mine === 2 ? 1.5 : 1), cry);
      if (mine === 2 && this.t > (this.shutT || 0)) { this.shutT = this.t + 7; this.game.sfx.play('door', { gain: 0.6 }); }
      if (Math.hypot(t.x - me.x, t.z - me.z) > 40) continue;
      for (const n of this.E.npcs) {
        if (mine === 1 && KIDS.has(n.npc.look) && Math.hypot(n.x - t.x, n.z - t.z) < 12) { this._hail(n, WAVE, 'wave'); continue; }
        if (n.npc.id === 'granny_beomgol' || Math.hypot(n.x - t.x, n.z - t.z) > FORM.calm) continue;
        if (!((this.scared.get(n) || 0) > this.t)) { this.E.later(rnd(0, 0.35), () => { if (Math.random() < 0.75) this.E.say(n, pick(cry), 2.6); this.game.emotes.show(n, 'wow'); }); }
        this.scared.set(n, this.t + 7); n.shy = { t: this.E.clock + 1.2, x: t.x, z: t.z };
      }
    }
  }
  // 횃불의 밤을 본 마을: 달아나지 않고 고개를 숙인다
  _greet(t) { for (const n of this.E.npcs) if (n.npc.id !== 'granny_beomgol' && Math.hypot(n.x - t.x, n.z - t.z) < 9) this._hail(n, KIDS.has(n.npc.look) ? WAVE : BOW, KIDS.has(n.npc.look) ? 'wave' : 'deepbow'); this.game.townlife.greet?.(t.x, t.z, 8, BOW); }
  _hail(n, lines, how) { if ((this.hailed ||= new Map()).get(n) > this.t) return; this.hailed.set(n, this.t + 24); this.E.later(rnd(0, 0.5), () => { this.E.say(n, pick(lines), 3); this.game.emotes.show(n, how); }); }
  _relief() {
    const me = this.me; let k = 0;
    for (const [n, until] of this.scared) if (until > this.t && Math.hypot(n.x - me.x, n.z - me.z) < 11 && k++ < 2) this.E.later(0.5 + k * 0.7, () => { this.E.say(n, pick(KNOWN)); n.model.gesture?.(1.6); });
    this.scared.clear();
  }
}
export const patternOf = (s) => PATTERNS[s.pat];
export { SECRET_BY_ID, TAL_REACH };

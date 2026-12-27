// 짐수레를 게임에 잇는다: 수레에 오르내리고 모는 일, 길에서 만나는 일의 장면, 짐터와 짐터지기, 길바닥에 놓인 것
//   규칙은 shared/caravan.js, 서버는 server/game/caravan.js, 화면 위의 표시는 hud.js, 모형은 road.js 와 models/ox.js, 창은 ui/p_van.js
//   this.T 내 수레의 길 { t, w 길, L 돌과 웅덩이, E 만날 일, d 온 거리, off, i, load [[짐, 상태]], sta, trot, cover, sec, lead 소에게 맡김, ev 지금 겪는 일 } — 서버의 'load' 소식에 맞춘다
import * as THREE from 'three';
import './van.css';
import { VAN, STOPS, ROUTE, LANDS, GUESTS, OX_CARE, BUMPS, DEPOTS, goodOf, wayOf, spotOn, onWay, bumpsOf, eventsOf, vanSpeed, trotSec, pushMark, cleanVan } from '@shared/caravan.js';
import { landNo, walkable } from '@shared/world.js';
import { angleDiff, clamp, distToSegment } from '@shared/noise.js';
import { insideSolid } from '@shared/collision.js';
import { josa } from '@shared/josa.js';
import { state, events, serverNow, load as recall, store } from '../state.js';
import { net } from '../net.js';
import { createCharacter } from '../models/character.js';
import { createVan, HITCH } from '../models/ox.js';
import { groundAt } from '../engine/terrain.js';
import { resolveCollision } from '../engine/scatter.js';
import { buzz } from '../impact.js';
import { openPanel, closePanels } from '../ui/panels.js';
import { placeBubble } from '../ui/bubble.js';
import { h } from '../ui/dom.js';
import { buildDepot, buildBump, buildPack, buildLoot, depotFront, depotSolids, Ruts } from './road.js';
import { VanHud } from './hud.js';

const PI = Math.PI, SEE = 105, DROP = 135, rand = (a, b) => a + Math.random() * (b - a), one = (a) => a[Math.floor(Math.random() * a.length)];
const _v = new THREE.Vector3(), _s = new THREE.Vector3(), out = [0, 0];
const HI = ['어서 오시오. 짐 싣고 가실 참이오?', '오늘은 길이 말랐소. 떠나기 좋은 날이오.', '깨지는 짐은 천천히, 젖는 짐은 거적부터!', '샛길은 빠르고 값도 좋은데… 산적이 문제지.', '소가 배불러야 짐이 성하다오.', '새벽에 떠난 수레가 벌써 돌아왔구려.'];
const DK = ['dk_kko', 'dk_teol', 'dk_bang'];

export class Caravan {
  constructor(game) {
    this.game = game; this.T = null; this.depots = new Map(); this.carts = new Set(); this.parked = []; this.walkers = []; this.cast = []; this.bumps = new Map(); this.ruts = null; this.rv = 0; this.acc = 0; this.near = null; this.step = { hoof: 0, creak: 0, bell: 0, dust: 0 };
    this.hud = new VanHud(game.hud.el, this);
    net.on('van', (m) => this._msg(m)); events.on('welcome', () => { this._open(); this.hud.reset(); });
    events.on('panel', (m) => { const i = m.open && m.name === 'van' && Number.isInteger(m.arg) ? m.arg : -1; if (i >= 0 || this.talkK >= 0) this.talk(i); });
  }
  get on() { return !!this.game.ents.me?.horse?.van; }
  get v() { return state.van; }
  get cart() { for (const c of this.carts) if (c.own === state.me?.id) return c; return null; }
  // 수레가 서 있는 자리. 타고 있으면 내 자리
  at() { const T = this.T, me = this.game.ents.me; if (!T || !me) return null; if (this.on) return [me.x, me.z, me.r]; const c = this.cart; return c ? [c.x, c.z, c.r] : [T.x, T.z, T.r]; }
  get sky() { const T = this.T; if (!T || !(T.rain > serverNow())) return null; const a = this.at(), me = state.me; return a && Math.hypot(a[0] - me.x, a[1] - me.z) < 80 ? { k: STOPS[T.t.from].land === 1 ? 'snow' : 'rain', v: 1 } : null; }

  _open() {
    const t = this.v?.trip; this._cast(); if (!t) { this.T = null; return; }
    const w = wayOf(t.id, t.from, t.wild), R = ROUTE[t.id], keep = this.T?.t.seed === t.seed ? this.T.lead : false;
    this.T = { t, w, to: R.a === t.from ? R.b : R.a, L: bumpsOf(t.id, t.from, t.wild, t.seed), hit: new Set(), E: eventsOf(t.id, t.from, t.wild, t.seed, t.dear), d: t.d, off: 0, i: t.i, load: t.load.map((q) => [q.id, Math.round(q.c)]), sta: 1, trot: 0, cover: 0, sec: t.sec || 0, clear: t.clear, lead: keep, ev: null, rain: 0, steal: new Map(), x: t.x, z: t.z, r: t.r };
    for (const [i, b] of this.T.L.entries()) if (b.d < t.d - 4) this.T.hit.add(i);
  }
  _close() { this.T = null; this._cast(); this._road(); this.game.cam.look = null; }

  // ---------------------------------------------------------- 서버의 말
  _msg(m) {
    const g = this.game, T = this.T, hud = g.hud; if (m.v && typeof m.v === 'object') state.van = cleanVan(m.v);
    switch (m.s) {
      case 'set': break;
      case 'go': { state.van = m.v; closePanels(); this._open(); this._yaw = 1; const q = this.T; g.sfx.play('vgo'); hud.center(`${STOPS[q.to].name}${q.t.wild ? ' 샛길' : ''}`, `${Math.round(q.w.len)}m 길을 떠납니다`, 'gold'); this.hud.start(); break; }
      case 'load': if (T) this._load(m, T); break;
      case 'look': { const e = g.ents.get(m.id); if (e?.model?.restyle) e.model.restyle(m.h); break; }
      case 'ev': if (T) this._ev(m, T); break;
      case 'ask': if (T?.ev) { T.ev.q = m.q; T.ev.a = m.a; this.hud.card(T.ev); g.sfx.play('nmPop'); } break;
      case 'oxno': if (T?.ev) { T.ev.no = (T.ev.no || 0) + 1; T.ev.wait = performance.now() + 1700; this._ox()?.play('shake', 1); g.sfx.play('snort'); this.hud.card(T.ev, true); } break;
      case 'push': if (T?.ev) this._pushed(m, T); break;
      case 'heave': { const e = g.ents.get(m.id); if (e?.model) e.model.play('v_heave', 0.62); break; }
      case 'evs': this._end(m, T); break;
      case 'bye': this._bye(m); break;
      case 'grab': { const e = g.ents.get(m.id); if (e) { e.model.play?.('grab', 2); g.fx.puffs?.(e.x, e.y + 0.6, e.z, { n: 3 }); if (T && this._mine(e)) { hud.bossLine('산적이 짐을 풀고 있습니다. 때려서 막으세요!'); g.sfx.play('alarm'); } } break; }
      case 'loot': { const e = g.ents.get(m.id); if (e?.group) { e.loot = buildLoot(m.g); const k = e.def?.look?.arch === 'man' ? 1 : 0.8; e.loot.scale.setScalar(k); if (k < 1) e.loot.position.set(0, -0.35, 0.3); e.group.add(e.loot); e.plate?.classList.add('thief'); } break; }
      case 'end': this._arrive(m); break;
      case 'share': g.sfx.play('coin'); hud.toast(m.gold ? `${josa(m.n, '을')} 호위한 삯 ${m.gold}냥` : `${josa(m.n, '을')} 무사히 호위했습니다. 오늘 받을 삯은 다 받았습니다.`, 'good'); break;
      case 'fail': this._last(); this._close(); hud.center('빈 수레', '실은 짐을 모두 잃었습니다', 'warn'); g.sfx.play('fail'); break;
      case 'quit': this._last(); this._close(); hud.toast(m.back ? `짐을 넘기고 ${m.back}냥을 돌려받았습니다.` : '빈 수레를 돌려보냈습니다.'); break;
      default:
    }
    events.emit('van', m);
  }
  _mine(e) { const a = this.at(); return a && Math.hypot(e.x - a[0], e.z - a[1]) < 6; }
  _load(m, T) {
    const g = this.game, was = T.load; T.load = m.l; T.sta = m.sta; T.sec = m.sec ?? T.sec; if (m.d !== undefined && !this.on) T.d = m.d; if (m.i !== undefined && m.d !== undefined) T.i = m.i; if (m.cover !== undefined) T.cover = m.cover; if (m.trot !== undefined) T.trot = m.trot;
    if (m.bump === undefined && m.on) { T.trot = 0; T.ev = null; }
    if (m.bump && m.i !== undefined) T.hit.add(m.i);
    if (m.bump === 'grass') { g.sfx.play('munch'); this._ox()?.play('shake', 0.8); const a = this.at(); g.fx.glints(a[0] + Math.sin(a[2]) * 3, groundAt(a[0], a[1]) + 1.4, a[1] + Math.cos(a[2]) * 3, { color: '#c8f58a', n: 9, rad: 0.9, life: 0.8, rise: 1.6 }); }
    if (m.any || m.wet) for (const [i, q] of m.l.entries()) if (was[i] && was[i][0] === q[0] && was[i][1] - q[1] >= 1) this.hud.hurt(i, was[i][1] - q[1], m.wet ? 'wet' : 'jolt');
    if (m.wet && !T.wetTip) { T.wetTip = 1; g.hud.toast('짐이 비에 젖고 있습니다. 거적을 덮으세요!', 'warn'); }
    if (m.steal) { T.steal.set(m.steal, m.g); g.hud.toast(`${josa(goodOf(m.g).name, '을')} 빼앗겼습니다! 달아나는 산적을 쫓으세요.`, 'warn'); g.sfx.play('alarm'); buzz(60); }
    if (m.back) { T.steal.clear(); g.hud.toast('빼앗긴 짐을 되찾았습니다.', 'good'); g.sfx.play('pickup'); }
    if (m.lost) { T.steal.clear(); g.hud.toast(`${josa(goodOf(m.lost).name, '을')} 잃었습니다.`, 'warn'); }
    if (!m.back && !m.steal && T.ev?.k !== 'foe') T.steal.clear();
    this.hud.dirty = true;
  }
  _ev(m, T) {
    const g = this.game, L = LANDS[STOPS[T.t.from].land]; T.trot = 0; T.i++;
    if (m.k === 'rain') { T.rain = m.until; T.wetTip = 0; const dry = !T.load.some(([id]) => goodOf(id).k === 'w'); g.hud.toast(`${STOPS[T.t.from].land === 1 ? '눈보라가' : '소나기가'} 쏟아집니다!${T.cover ? '' : dry ? ' 짐은 비에 강한 편입니다.' : ' 거적을 덮으세요.'}`, 'warn'); g.sfx.play('galeWarn'); g._sky?.(state.area || {}, state.me); this.hud.dirty = true; return; }
    if (m.k === 'foe') {
      T.ev = { k: 'foe', n: m.n, th: m.th }; g.sfx.play('alarm'); g.cam.addShake(0.3); buzz([40, 60, 40]); this._cast(); g.cam.look = null; const who = m.gob ? '길세 받는 도깨비' : m.fox ? '둔갑한 여우' : L.who;
      g.hud.center(m.fox ? '여우가 짐을 물었습니다!' : `${josa(who, '이')} 나타났습니다!`, m.text || (m.chief ? `${L.chief}까지 왔습니다. 수레를 지키세요` : m.th ? '짐을 훔쳐 달아나기 전에 물리치세요' : '모두 물리치면 다시 떠날 수 있습니다'), 'warn'); return;
    }
    T.ev = { ...m, hold: true, wait: 0 }; closePanels(); g.input.reset(); g.player.attackHeld = false;
    if (m.k === 'stuck') { T.ev.n = m.n; this._jolt(1.5); g.sfx.play('vjolt'); g.hud.center('덜컥!', '바퀴가 웅덩이에 빠졌습니다. 뒤에서 미세요', 'warn'); setTimeout(() => this._behind(), 380); } else this._stage(T.ev);
    if (m.k !== 'stuck') setTimeout(() => { if (this.T?.ev && this.T.ev.v === m.v && this.T.ev.k === m.k) this.hud.card(this.T.ev); }, 420);
  }
  // 한 가지 일이 끝났다
  _end(m, T) {
    const g = this.game, e = T?.ev; if (m.text) g.hud.toast(m.text, m.ok ? 'good' : 'warn'); if (m.c) this.hud.credit(m.c); g.sfx.play(m.ok ? 'ok' : 'fail'); this.hud.card(null); g.cam.look = null; if (T) T.ev = null;
    if (e?.k === 'ox' && m.ok) { this._ox()?.play('moo', 1.3); g.sfx.play('moo'); } if (e && m.ok === 0 && e.a) { this._jolt(1.6); g.sfx.play('vjolt'); }
    if (e?.k === 'guest') { const c = this.cast[0]; if (c && /올라앉/.test(m.text)) this._cast(); else this._leave(); } else if (e?.k === 'find' && /싣고/.test(m.text)) { g.sfx.play('pickup'); this._cast(); } else this._leave();
    if (e?.k === 'stuck') { const me = g.ents.me; me?.model.stop?.(); g.sfx.play('clear'); }
  }
  // 길손이 내린다: 좋은 이는 절하고 걸어가고, 나쁜 것은 연기 속에 사라진다
  _bye(m) {
    const g = this.game, a = this.at(), G = GUESTS.find((q) => q.id === m.g); if (!a || !G) return; const x = a[0] + Math.cos(a[2]) * 1.9, z = a[1] - Math.sin(a[2]) * 1.9, y = groundAt(x, z);
    g.hud.toast(m.text, m.bad ? 'warn' : 'good'); if (m.c) this.hud.credit(m.c); if (m.gold) g.hud.toast(`${m.gold}냥을 받았습니다.`, 'good', true); if (m.clear && this.T) { this.T.clear = 1; this._road(); g.hud.toast('앞길의 돌과 웅덩이가 말끔히 치워졌습니다.', 'good'); }
    if (m.bad) { g.fx.puffs?.(a[0], y + 1.4, a[1], { n: 12, color: G.harm === 'wet' ? '#a8d8f0' : '#e8e0f0', size: 0.9 }); g.sfx.play(G.harm === 'wet' ? 'splash' : 'nmPop'); return; }
    g.sfx.play('chime'); const c = this._person(G.look, x, z, a[2] - PI / 2); c.m.play('e_bow', 1.6); this.walkers.push({ ...c, t: 0, yaw: a[2] + PI * 0.62, wait: 1.5 });
  }
  _arrive(m) {
    const g = this.game, T = this.T; this._last(5.5); this._close(); g.input.reset(); if (T) m.from = T.t.from; g.sfx.play('fanfare'); buzz(50); const me = g.ents.me; if (me) { g.fx.glints(me.x, me.y + 1.6, me.z, { color: '#ffe08a', n: 16, rad: 2.2, life: 1.1, rise: 2 }); setTimeout(() => me.model.play?.('cheer', 1.2), 500); }
    g.hud.center(`${STOPS[m.to].name}에 닿았습니다`, m.soon ? '제때 닿았습니다. 웃돈을 받습니다' : '짐을 부립니다', 'gold'); setTimeout(() => { if (g.mode === 'play' && !state.me?.dead && !this.T) openPanel('vanEnd', m); }, 1700);
  }

  // ---------------------------------------------------------- 오르내리기 (누구나). riding.js 가 부른다
  mount(ent, look, anim = true) {
    const was = ent.horse, g = this.game; if (was?.van) { was.restyle(look); return; } let van; try { van = createVan(look); } catch (e) { console.error('수레 만들기 실패', look, e); return; }
    was?.dispose(); if (was) ent.model.setRide?.(null); van.group.position.set(ent.x, ent.y, ent.z); van.group.rotation.y = ent.r; van.group.visible = ent.group.visible; ent.horse = van; ent.lift = 1.3; ent.slope = 0; ent.olOn = true; ent.mountK = anim ? 0 : 1; ent.model.stop(); ent.model._stow?.(true); ent.model.setSit?.({ h: 0 }); g.ents.scene.add(van.group);
    for (const p of this.parked) if (p.id === ent.id) p.t = 99;
    if (ent.isMe) { if (state.auto) g.player.setAuto(false); g.nav.stop(); this.rv = 0; this._yaw = 1; g.sfx.play('hop'); this._cast(); }
  }
  unmount(ent) {
    const van = ent.horse, g = this.game, m = ent.model; ent.horse = null; ent.lift = 0; ent.dashT = 0; ent.olOn = true; m.setSit?.(null); m._stow?.(false); if (ent.group) ent.group.rotation.set(0, ent.r, 0);
    if (!ent.group) { van.dispose(); return; } van.setMove(0); this.parked.push({ van, id: ent.id, x: ent.x, z: ent.z, r: ent.r, t: 0, last: 1.3 }); if (!ent.dead) { ent.hy = 0.9; ent.hvy = 1.5; }
    if (ent.isMe) { const T = this.T; if (T) [T.x, T.z, T.r] = [ent.x, ent.z, ent.r]; this.rv = g.player.rv = 0; if (!ent.dead && T?.ev?.k !== 'stuck') this._aside(ent); events.emit('ride', null); }
  }
  // 내린 사람은 수레 옆에 선다
  _aside(ent) { const p = this.game.player; for (const [s, b] of [[1, 0.6], [-1, 0.6], [1, -1.2], [-1, -1.2], [0, -2.8]]) { const x = ent.x + Math.cos(ent.r) * 2 * s + Math.sin(ent.r) * b, z = ent.z - Math.sin(ent.r) * 2 * s + Math.cos(ent.r) * b; if (!p.passable(ent.x, ent.z, x, z)) continue; resolveCollision(x, z, 0.42, out); if (Math.hypot(out[0] - x, out[1] - z) > 0.3) continue; ent.x = ent.tx = x; ent.z = ent.tz = z; return; } }
  // 서버가 세워 둔 수레가 화면에 들어왔다(entities.js)
  park(ent) { ent.model.at = ent; ent.radius = 1.2; this.carts.add(ent); for (const p of this.parked) if (p.id === ent.own) p.t = 99; if (ent.own === state.me?.id && this.T) [this.T.x, this.T.z, this.T.r] = [ent.x, ent.z, ent.r]; }
  _last(sec = 2.6) { for (const p of this.parked) if (p.id === state.me?.id) { p.last = Math.max(p.last, sec); p.fin = 1; } }
  sit(ent, dt) {
    const v = ent.horse; if (ent.mountK < 1) ent.mountK = Math.min(1, ent.mountK + dt / 0.5); _s.set(ent.x + Math.cos(ent.r) * 1.9, ent.y, ent.z - Math.sin(ent.r) * 1.9); v.update(dt, ent); v.seat(ent.model, dt, ent.mountK, _s); this._guest(v, dt);
  }
  // 짐 위에 탄 길손
  _guest(v, dt) {
    if (v.gk !== v.guest) { v.gm?.group.removeFromParent(); v.gm?.dispose?.(); v.gm = null; v.gk = v.guest; if (v.guest) { const m = createCharacter({ npcLook: v.guest, seed: 7 }); m.inWorld = true; m._stow?.(true); m.setSit?.({ h: 0.02, low: true, easy: true }); this.game.ents.scene.add(m.group); v.gm = m; } }
    if (v.gm) { v.gm.group.visible = v.group.visible; if (v.group.visible) v.seat(v.gm, dt, 1, null, true); }
  }
  // 수레는 사람이 뚫고 지나가지 못한다
  push(o, rad) {
    if (this.near) for (const [x, z, r] of this.near) { const dx = o[0] - x, dz = o[1] - z, d = Math.hypot(dx, dz), q = r + rad; if (d < q) { const k = q / (d || 1e-3); o[0] = x + dx * k; o[1] = z + dz * k; } }
    if (this.on) return; const block = (x, z, r) => { const s = Math.sin(r), c = Math.cos(r); if (Math.abs(o[0] - x) > 5 || Math.abs(o[1] - z) > 5) return; const u = clamp((o[0] - x) * s + (o[1] - z) * c, -0.9, 3.0), px = x + s * u, pz = z + c * u, dx = o[0] - px, dz = o[1] - pz, d = Math.hypot(dx, dz), q = 0.72 + rad; if (d < q) { if (d < 0.05) { o[0] = px + c * q; o[1] = pz - s * q; } else { o[0] = px + dx / d * q; o[1] = pz + dz / d * q; } } };
    for (const e of this.carts) block(e.x, e.z, e.r); for (const p of this.parked) if (!p.fin) block(p.x, p.z, p.r);
  }

  // ---------------------------------------------------------- 몰기. player.rideStep 이 부르고, 빠르기(m/s)를 돌려준다
  drive(dt, moving, mag) {
    const g = this.game, p = g.player, ent = g.ents.me, T = this.T; if (!T) return 0; if (g.nav.active) { g.nav.stop(); g.hud.toast('수레를 모는 동안에는 길 안내를 쓸 수 없습니다. 내린 뒤에 누르세요.'); }
    const [d, off] = onWay(T.w, ent.x, ent.z, T.d); T.d = d; T.off = off; const top = vanSpeed({ n: T.load.length, trot: T.trot, cover: T.cover }), hold = !!T.ev?.hold || ent.mountK < 1; let want = 0, yaw = ent.r;
    if (!hold && moving) { yaw = p.moveYaw; want = top * Math.max(0.35, mag); T.moved = 1; }
    else if (!hold && T.lead) { const [tx, tz] = spotOn(T.w, Math.min(T.w.len, d + 5.5 + Math.abs(this.rv) * 0.6)); yaw = Math.atan2(tx - ent.x, tz - ent.z); want = Math.min(VAN.calm - 0.12, top); }
    if (off > VAN.road) want *= VAN.off; let o = angleDiff(yaw, ent.r);
    // 막대를 뒤로 당기면 천천히 물러선다
    if (moving && !hold && Math.abs(o) > 2.35 && this.rv < 1.2) { want = -1.7; o = -Math.sign(o) * (PI - Math.abs(o)) * 0.6; } else if (want > 0) want *= Math.max(0.34, Math.cos(Math.min(1.25, Math.abs(o) * 0.7)));
    if (want) { const rate = 0.6 + 1.0 * Math.min(1, Math.abs(this.rv) / 4); ent.r += clamp(o * (1 - Math.exp(-dt * 4.5)), -rate * dt, rate * dt); }
    this.rv += clamp(want - this.rv, -(hold ? 11 : want < 0 ? 4 : 6) * dt, (T.trot ? 5 : 3.4) * dt); if (Math.abs(this.rv) < 0.06 && !want) this.rv = 0;
    const x0 = ent.x, z0 = ent.z, s = Math.sin(ent.r), c = Math.cos(ent.r); p.vx = s * this.rv; p.vz = c * this.rv; if (this.rv) {
      const go = Math.abs(this.rv) * dt; p.moveBy(p.vx * dt, p.vz * dt); let fx = ent.x + s * 2.9, fz = ent.z + c * 2.9;
      // 앞서가는 소가 나무나 돌담에 닿으면 옆으로 비켜 돈다
      if (this.rv > 0) { resolveCollision(fx, fz, 0.62, out); const ex = out[0] - fx, ez = out[1] - fz; if (ex || ez) { const lat = ex * c - ez * s, lon = ex * s + ez * c; ent.r += clamp(lat / HITCH, -1.8 * dt, 1.8 * dt); if (lon < 0) { const b = Math.max(lon, -go * 1.1); if (p.passable(ent.x, ent.z, ent.x + s * b, ent.z + c * b)) { ent.x += s * b; ent.z += c * b; } } if (Math.abs(lat) < 0.04 && lon < 0) ent.r += 0.9 * dt * (T.side ||= Math.random() < 0.5 ? -1 : 1); } else T.side = 0; fx = ent.x + s * 2.7; fz = ent.z + c * 2.7; if (!walkable(fx, fz)) { ent.x = x0; ent.z = z0; this.rv *= Math.exp(-dt * 12); } }
      if (Math.hypot(ent.x - x0, ent.z - z0) < go * 0.4) this.rv *= Math.exp(-dt * 10);
    }
    p.rv = Math.abs(this.rv); this._over(T, x0, z0, ent); return this.rv;
  }
  // 밟고 지나간 돌과 웅덩이. 짐이 얼마나 상했는지는 서버가 알려 준다
  _over(T, x0, z0, ent) {
    if (T.clear || (x0 === ent.x && z0 === ent.z)) return; const g = this.game, v = Math.abs(this.rv);
    for (const [i, b] of T.L.entries()) {
      if (T.hit.has(i) || Math.abs(b.d - T.d) > 12 || distToSegment(b.x, b.z, x0, z0, ent.x, ent.z) > BUMPS[b.k].r) continue; T.hit.add(i); if (b.k === 'grass') { this._eat(i); continue; }
      const k = clamp((v - VAN.calm) / 2.6, 0, 1.4), y = groundAt(b.x, b.z); this._jolt(0.35 + k); if (b.k === 'hole') g.fx.splash(b.x, b.z, { size: 1 + k * 0.6 }); else g.fx.dust(b.x, y, b.z, { n: 5 + k * 6 | 0, size: 0.6, speed: 2, life: 0.6 }); if (k > 0) { this.rv *= 0.72; g.sfx.play('vjolt'); g.cam.addShake(0.12 + k * 0.16); buzz(30); } else g.sfx.play('vcreak');
    }
    if (T.off > VAN.road && v > VAN.calm && (this.offT = (this.offT || 0) - 1) < 0) { this.offT = 16; this._jolt(0.4); g.cam.addShake(0.05); }
  }
  _eat(i) { const m = this.bumps.get(i); if (m) { m.eat = 0.3; } }
  _jolt(k) { const v = this.game.ents.me?.horse || this.cart?.model; v?.jolt?.(k); }
  _ox() { const v = this.on ? this.game.ents.me.horse : this.cart?.model; return v?.van ? v : null; }
  trot() {
    const T = this.T, g = this.game; if (!T || !this.on || T.ev?.hold) return false; if (!T.trot && T.sta < 0.2) { g.sfx.play('snort'); this._ox()?.play('shake', 0.9); g.hud.toast(`${josa(this.v.name, '이')} 숨을 고르고 있습니다.`); return false; }
    net.send({ t: 'dash' }); T.trot = T.trot ? 0 : 1; g.sfx.play(T.trot ? 'iryeo' : 'ui'); if (T.trot) { g.cam.punch(3); buzz(20); } this.hud.dirty = true; return true;
  }
  lead() { const T = this.T; if (!T) return; T.lead = !T.lead; if (T.lead && T.trot) this.trot(); this.game.sfx.play('ui'); this.hud.dirty = true; if (T.lead) this.game.hud.toast(`${josa(this.v.name, '이')} 길을 따라 천천히 갑니다. 막대를 밀면 직접 몹니다.`); }
  cover() { const T = this.T; if (!T) return; net.send({ t: 'van', a: 'cover' }); T.cover = T.cover ? 0 : 1; this.game.sfx.play('cloth'); this.hud.dirty = true; }
  down() { if (!this.on) return; net.send({ t: 'ride', on: 0 }); this.game.riding.unmount(this.game.ents.me); this.game.player.landed(); }
  up() { const g = this.game; if (this.on || !this.T || g.player.busy() || g.player.dodge) return; g.player.cancelChannel(); g.input.reset(); g.player.attackHeld = false; net.send({ t: 'ride', on: 1, van: 1 }); }
  back() { const g = this.game, a = this.at(), me = state.me; if (!this.T || !a) return; if (Math.hypot(a[0] - me.x, a[1] - me.z) < 34 && landNo(a[1]) === landNo(me.z)) { g.nav.toPoint(a[0] + Math.cos(a[2]) * 2.2, a[1] - Math.sin(a[2]) * 2.2, '내 수레'); return; } net.send({ t: 'van', a: 'back' }); g.sfx.play('hop'); }
  answer(k) { const e = this.T?.ev; if (!e?.hold || performance.now() < e.wait) return; net.send({ t: 'van', a: 'ans', k }); e.wait = performance.now() + 500; this.game.sfx.play('ui'); }

  // ---------------------------------------------------------- 빠진 바퀴 밀기
  _behind() {
    const T = this.T, g = this.game, me = g.ents.me; if (T?.ev?.k !== 'stuck' || !me || me.horse) return; const [x, z, r] = [T.x, T.z, T.r], bx = x - Math.sin(r) * 2.3, bz = z - Math.cos(r) * 2.3;
    me.x = me.tx = bx; me.z = me.tz = bz; me.r = me.tr = r; T.ev.px = bx; T.ev.pz = bz; me.model.play('v_lean', 9999, { loop: true }); g.cam.look = { yaw: this._clear([r + 0.62, r - 0.62, r + 0.95, r - 0.95], x, z, 7.4), pitch: 0.24, x: x + Math.sin(r) * 1.4, z: z + Math.cos(r) * 1.4, dist: 7.4, up: -0.5 }; this.hud.push(T.ev);
  }
  mark() { const e = this.T?.ev; return e?.k === 'stuck' ? pushMark(Math.max(0, serverNow() - e.at), e.seed, e.n) : 0; }
  heave() {
    const e = this.T?.ev, g = this.game, me = g.ents.me; if (e?.k !== 'stuck' || me.dead) return; const d = Math.round(serverNow() - e.at); if (d < 60 || performance.now() < (e.lock || 0)) return; e.lock = performance.now() + 420;
    net.send({ t: 'van', a: 'push', d }); if (e.px !== undefined) { me.x = me.tx = e.px; me.z = me.tz = e.pz; me.r = me.tr = this.T.r; } me.model.play('v_heave', 0.62); g.sfx.play('heave'); this._ox()?.play('heave', 0.8); this.hud.held(this.mark());
  }
  _pushed(m, T) { const g = this.game, me = g.ents.me; T.ev.n = m.n; this.hud.pushed(m); if (m.ok) { this._jolt(1.1); g.cam.addShake(0.2); buzz(40); g.fx.dust(T.x, groundAt(T.x, T.z), T.z, { n: 9, size: 0.6, speed: 2.4, life: 0.7 }); g.sfx.play('vjolt'); } else { this._jolt(0.4); g.sfx.play('vcreak'); } setTimeout(() => { if (this.T?.ev === T.ev && T.ev?.k === 'stuck' && !me.horse) me.model.play('v_lean', 9999, { loop: true }); }, 640); }

  // ---------------------------------------------------------- 길에서 만난 이들
  _person(look, x, z, r) { const m = createCharacter({ npcLook: look, seed: 21 + look.length }); m.inWorld = true; m._stow?.(true); const y = groundAt(x, z); m.group.position.set(x, y, z); m.group.rotation.y = r; this.game.ents.scene.add(m.group); return { m, x, y, z, r }; }
  _cast() { for (const c of this.cast) { c.m?.group.removeFromParent(); c.m?.dispose?.(); c.g?.removeFromParent(); } this.cast = []; }
  _leave() { for (const c of this.cast) if (c.m) this.walkers.push({ ...c, t: 0, yaw: c.r + PI + rand(-0.5, 0.5), wait: 0.4 }); else c.g?.removeFromParent(); this.cast = []; }
  // 나무나 집에 덜 가리는 쪽으로 화면을 돌린다. 비슷하면 앞에 적은 것
  _clear(yaws, x, z, dist) { const y0 = groundAt(x, z) + 1.1, cost = (a) => { let n = 0; for (let d = 2; d <= dist; d += 1) if (groundAt(x - Math.sin(a) * d, z - Math.cos(a) * d) > y0) n += 2; for (let d = 1; d <= dist; d += 0.6) for (const o of [-0.7, 0, 0.7]) if (insideSolid(x - Math.sin(a) * d + Math.cos(a) * o, z - Math.cos(a) * d - Math.sin(a) * o, 0.4)) n++; return n; }; return yaws.map((a, i) => [cost(a) + i * 0.4, a]).sort((p, q) => p[0] - q[0])[0][1]; }
  _stage(e) {
    const g = this.game, me = g.ents.me, r = me.r, s = Math.sin(r), c = Math.cos(r), to = (f, side) => { const x = me.x + s * f + c * side, z = me.z + c * f - s * side; resolveCollision(x, z, 0.4, out); return [out[0], out[1]]; }, view = (yaws, x, z, dist, pitch = 0.2, up = -2.1) => { up += clamp((groundAt(me.x + s * 6, me.z + c * 6) - groundAt(me.x, me.z)) / 2, -1.5, 1.5); g.cam.look = { yaw: this._clear(yaws.map((a) => r + a), (me.x + x) / 2, (me.z + z) / 2, dist + 2.4), pitch, x, z, dist, up }; }; this._cast();
    // 트인 쪽 길가
    const side = [1, -1].map((k) => { const x = me.x + s * 2.6 + c * 3 * k, z = me.z + c * 2.6 - s * 3 * k; resolveCollision(x, z, 0.5, out); return [Math.hypot(out[0] - x, out[1] - z) + (walkable(x, z) ? 0 : 9) + Math.abs(groundAt(x, z) - me.y), k]; }).sort((a, b) => a[0] - b[0])[0][1];
    if (e.k === 'guest') { const G = GUESTS[e.v], [x, z] = to(2.7, 2.9 * side), q = this._person(G.look, x, z, Math.atan2(me.x + s * 1.4 - x, me.z + c * 1.4 - z)), [vx, vz] = [me.x + s * 5.2 + c * 4 * side, me.z + c * 5.2 - s * 4 * side]; q.m.play('e_bow', 1.7); this.cast.push(q); view([2.2 * side, 1.9 * side, 0.5 * side], vx, vz, 3.3, 0.12); g.sfx.play('nmPop'); }
    else if (e.k === 'toll') { DK.forEach((look, i) => { const [x, z] = to(6.6 + (i === 1 ? 0.7 : 0), (i - 1) * 1.45), q = this._person(look, x, z, r + PI - (i - 1) * 0.16); if (i === 1) q.m.play('e_laugh', 2.2); this.cast.push(q); }); view([0.95, -0.95, 0.6, -0.6], me.x + s * 9.8, me.z + c * 9.8, 3.9, 0.12); g.sfx.play('nmGrunt'); }
    else if (e.k === 'ox') { view([2.3, -2.3, 1.8, -1.8], me.x + s * 3.8, me.z + c * 3.8, 3.8, 0.12); g.sfx.play('moo'); const sign = OX_CARE[e.v]; e.act = () => this._ox()?.play(sign === 'hay' ? 'graze' : sign === 'water' ? 'moo' : 'shake', 1.8); e.act(); }
    else if (e.k === 'find') { const [x, z] = to(3.4, 2.5 * side), p = buildPack(); p.position.set(x, groundAt(x, z), z); p.rotation.y = 0.6; g.ents.scene.add(p); this.cast.push({ g: p, x, z }); view([2.0 * side, 0.5 * side], x + s * 2, z + c * 2, 3.6, 0.2); g.sfx.play('found'); }
  }

  // ---------------------------------------------------------- 짐터
  interact(ent) {
    if (state.run || state.room || !state.me || this.on) return null; const T = this.T; if (T?.ev?.k === 'stuck') return null;
    if (T && !T.ev) { const a = this.at(); if (a && Math.hypot(a[0] + Math.sin(a[2]) * 0.8 - ent.x, a[1] + Math.cos(a[2]) * 0.8 - ent.z) < VAN.reach - 0.4) return { type: 'van', key: 'up', label: '수레 타기', icon: 'ox', hot: true }; }
    return null;
  }
  shop(ent) { if (state.run || state.room || !state.me || state.me.lv < VAN.lv || this.on) return null; for (const D of this.depots.values()) if (Math.min(Math.hypot(D.man[0] - ent.x, D.man[1] - ent.z), Math.hypot(D.front[0] - ent.x, D.front[1] - ent.z)) < 2.9) return { type: 'van', key: D.i, label: '짐터', icon: 'ox' }; return null; }
  act(it) { const g = this.game; if (it.key === 'up') { this.up(); return; } g.player.attackHeld = false; g.input.reset(); g.sfx.play('ui'); g.riding.off(); const D = this.depots.get(it.key), me = g.ents.me; if (D && me) me.r = Math.atan2(D.man[0] - me.x, D.man[1] - me.z); openPanel('van', it.key); }
  // 짐터지기와 이야기하는 동안 그 얼굴을 비춘다
  talk(i) {
    const g = this.game, D = i >= 0 ? this.depots.get(i) : null, o = D?.o; document.body.classList.toggle('talking', !!o); this.talkK = o ? i : -1; if (!o) { g.cam.talk(null); g.world.lights.setGroup('nmface', []); return; }
    const H = o.m.height || 1.75, d = 1.02 + H * 0.98, a = o.r0 + 0.34, y = o.y + H * 0.745, s = Math.min(0.74, 0.34 * g.world.camera.aspect) * (d / 2.6); o.r = o.r0; o.m.gesture?.();
    g.cam.talk({ x: o.x + Math.cos(a) * s, y, z: o.z - Math.sin(a) * s, yaw: a + PI, pitch: 0.05, dist: d, fov: 34 }); g.world.lights.setGroup('nmface', [{ x: o.x + Math.sin(a + 0.6) * 1.9, y: o.y + H * 0.95, z: o.z + Math.cos(a + 0.6) * 1.9, s: 1, bare: true, i: 0.42 }]); this._hush(o);
  }
  _depots(me) {
    const away = !!state.run || !!state.room, land = landNo(me.z); let made = false;
    for (const [i, D] of DEPOTS.entries()) { const on = this.depots.get(i), d = away || landNo(D.z) !== land ? Infinity : Math.hypot(D.x - me.x, D.z - me.z); if (on && d > DROP) this._razeOne(i); else if (!on && d < SEE && !made) { made = true; try { this._raise(i); } catch (e) { console.error('짐터를 세우지 못했습니다', i, e); this.depots.set(i, { i, man: [1e6, 1e6], front: [1e6, 1e6], x: D.x, z: D.z, off: 1 }); } } }
    let n = null; for (const D of this.depots.values()) if (!D.off && Math.hypot(D.x - me.x, D.z - me.z) < 14) n = depotSolids(D.i); this.near = n;
  }
  _raise(i) {
    const g = this.game, D = buildDepot(i), S = STOPS[DEPOTS[i].s], y = groundAt(...D.man), m = createCharacter({ npcLook: i % 2 ? 'clerk' : 'carter', seed: 31 + i }); m.inWorld = true; m._stow?.(true); m.group.position.set(D.man[0], y, D.man[1]); m.group.rotation.y = D.r; g.world.scene.add(D.root); g.world.scene.add(m.group);
    D.o = { m, x: D.man[0], y, z: D.man[1], r: D.r, r0: D.r, busy: 0, wait: rand(3, 8), who: S.who }; this.depots.set(i, D); this._lamps();
  }
  _razeOne(i) { const D = this.depots.get(i); this.depots.delete(i); if (D.off) return; D.root.removeFromParent(); D.o.m.group.removeFromParent(); D.o.m.dispose?.(); D.o.el?.remove(); this._lamps(); }
  _lamps() { this.game.world.lights.setGroup('depot', [...this.depots.values()].filter((D) => D.lamp).map((D) => D.lamp)); }
  _hush(o) { o.el?.remove(); o.el = null; }
  _say(o, text, sec = 4.5) { this._hush(o); o.el = h('div', { class: 'say' }, text); o.sayT = sec; document.getElementById('plates')?.appendChild(o.el); }
  _men(dt, me) {
    const cam = this.game.world.camera; for (const D of this.depots.values()) {
      const o = D.o; if (!o) continue; const d = Math.hypot(me.x - o.x, me.z - o.z); o.m.group.visible = d < 78; if (d >= 78) { this._hush(o); continue; } o.busy = Math.max(0, o.busy - dt);
      const want = d < 9 && this.talkK !== D.i ? Math.atan2(me.x - o.x, me.z - o.z) : o.r0, turn = clamp(angleDiff(want, o.r0), -1.2, 1.2); o.r += angleDiff(o.r0 + turn, o.r) * (1 - Math.exp(-dt * 4)); o.m.group.rotation.y = o.r;
      if ((o.wait -= dt) <= 0) { o.wait = rand(7, 14); if (d < 30) o.m.play(one(['nod', 'talk', 'e_shrug']), 1.8); if (d < 13 && !o.el && this.talkK < 0) this._say(o, one(HI)); }
      if (d < 8 && !o.hi) { o.hi = 1; o.wait = 9; o.m.play('e_wave', 1.8); this._say(o, one(HI)); } if (d > 26) o.hi = 0;
      if (o.el) { if ((o.sayT -= dt) <= 0) this._hush(o); else placeBubble(o.el, _v.set(o.x, o.y + (o.m.height || 1.75) + 0.3, o.z).project(cam)); } o.m.update(dt);
    }
  }

  // ---------------------------------------------------------- 내 수레가 가는 길: 바퀴 자국과 돌
  _road() { for (const m of this.bumps.values()) m.g.removeFromParent(); this.bumps.clear(); this.ruts?.dispose(); this.ruts = null; }
  _lay(T, me) {
    const a = this.at(), far = !a || Math.hypot(a[0] - me.x, a[1] - me.z) > 90 || !!state.run || !!state.room; if (far) { if (this.ruts) this._road(); return; }
    const d = T.d, S = this.game.world.scene; (this.ruts ||= new Ruts(S)).lay(T.w, d); if (T.clear) { if (this.bumps.size) { for (const m of this.bumps.values()) m.g.removeFromParent(); this.bumps.clear(); } return; }
    for (const [i, b] of T.L.entries()) { const on = this.bumps.get(i), see = b.d > d - 22 && b.d < d + (this.game.world.quality === 'low' ? 62 : 88) && !(b.k === 'grass' && T.hit.has(i) && !on); if (on && !see) { on.g.removeFromParent(); this.bumps.delete(i); } else if (!on && see) { const g = buildBump(b.k); g.position.set(b.x, groundAt(b.x, b.z), b.z); g.rotation.y = b.r; S.add(g); this.bumps.set(i, { g, k: b.k, t: 0 }); } }
  }

  // ---------------------------------------------------------- 매 프레임
  update(dt) {
    const g = this.game, me = g.ents.me; if (!me) return; const T = this.T; if ((this.acc -= dt) <= 0) { this.acc = 0.5; this._depots(me); for (const c of this.carts) if (g.ents.get(c.id) !== c) this.carts.delete(c); if (T) this._lay(T, me); }
    this._men(dt, me);
    for (const c of this.carts) this._guest(c.model, dt);
    for (let i = this.parked.length - 1; i >= 0; i--) { const p = this.parked[i]; p.t += dt; p.van.group.position.set(p.x, groundAt(p.x, p.z), p.z); p.van.group.rotation.set(0, p.r, 0); if (p.t > p.last) { if (p.t < 90) g.fx.puffs?.(p.x, groundAt(p.x, p.z) + 0.8, p.z, { n: 10, size: 1.1 }); p.van.dispose(); this.parked.splice(i, 1); } else { p.van.update(dt, { r: p.r }); this._guest(p.van, dt); } }
    for (let i = this.walkers.length - 1; i >= 0; i--) { const w = this.walkers[i]; w.t += dt; if (w.t > w.wait) { w.r += angleDiff(w.yaw, w.r) * Math.min(1, dt * 5); w.x += Math.sin(w.r) * 2.1 * dt; w.z += Math.cos(w.r) * 2.1 * dt; w.m.setMove(0.36); } w.m.group.position.set(w.x, groundAt(w.x, w.z), w.z); w.m.group.rotation.y = w.r; w.m.update(dt); if (w.t > w.wait + 5) { g.fx.puffs?.(w.x, groundAt(w.x, w.z) + 0.9, w.z, { n: 6 }); w.m.group.removeFromParent(); w.m.dispose?.(); this.walkers.splice(i, 1); } }
    for (const c of this.cast) if (c.m) { c.m.group.position.y = groundAt(c.x, c.z); c.m.update(dt); }
    for (const m of this.bumps.values()) { if (m.eat) { m.eat = Math.max(0.001, m.eat - dt); m.g.scale.set(1, Math.max(0.25, m.eat * 3), 1); } else if (m.k === 'grass') m.g.rotation.z = Math.sin((m.t += dt) * 2) * 0.05; }
    if (T) this._tick(T, me, dt); this.hud.tick(dt, T); this._cam(dt, me);
  }
  _tick(T, me, dt) {
    const g = this.game, on = this.on, v = Math.abs(this.rv); if (on && !T.ev && T.d > 4.6) T.sec += dt; if (!on) this.rv = 0;
    if (T.trot) { if (v > 0.5) T.sta = Math.max(0, T.sta - dt / trotSec(this.v.b)); if (T.sta <= 0) { T.trot = 0; this.hud.dirty = true; } } else if (T.sta < 1) T.sta = Math.min(1, T.sta + dt / VAN.rest);
    if (T.ev?.act && (T.ev.actT = (T.ev.actT ?? 2.6) - dt) <= 0) { T.ev.actT = 3.4; T.ev.act(); } if (T.ev?.k === 'foe' && !T.ev.th && !T.steal.size) this.offT = 0; if (!on || v < 0.3) return;
    const S = this.step, k = v * dt; if ((S.hoof += k) > 1.25) { S.hoof = 0; g.sfx.hoof(0.3, T.trot ? 2 : 1, 0.12, 0); } if ((S.creak += k) > 3.7) { S.creak = rand(-0.6, 0.6); g.sfx.play('vcreak'); } if ((S.bell += k) > (T.trot ? 1.9 : 2.7)) { S.bell = 0; g.sfx.play('oxbell'); }
    if ((S.dust += k) > 1.5) { S.dust = 0; const s = Math.sin(me.r), c = Math.cos(me.r); for (const q of [1, -1]) { const x = me.x + c * 0.8 * q - s * 0.5, z = me.z - s * 0.8 * q - c * 0.5, y = groundAt(x, z); if (y > -0.1) g.fx.dust(x, y, z, { n: T.trot ? 3 : 1, size: 0.36 + v * 0.03, speed: 0.8, dir: [-s, -c], life: 0.55 }); else g.fx.splash(x, z, { size: 0.8 }); } }
  }
  // 손으로 돌리지 않는 동안에는 화면이 소의 머리를 따라간다
  _cam(dt, me) { if (!this.on) return; const cam = this.game.cam, now = performance.now(); if (cam.look || cam.free) return; if (this._yaw) { this._yaw = 0; cam.turnedAt = now - 1500; } if (now - (cam.turnedAt || 0) < 1800 || Math.abs(this.rv) < 0.4 || this.rv < 0) return; cam.yaw += angleDiff(me.r, cam.yaw) * (1 - Math.exp(-dt * 1.7)); cam.pitch += (0.27 - cam.pitch) * (1 - Math.exp(-dt * 0.8)); }

  // 작은 지도: 가는 길과 내 수레, 짐을 든 산적, 짐터
  map(ctx, R, k, me) {
    const T = this.T; if (!T || state.run) return []; ctx.strokeStyle = 'rgba(255, 214, 120, 0.95)'; ctx.lineWidth = 2.4; ctx.setLineDash([]); ctx.beginPath(); let pen = false;
    for (let i = 0; i < T.w.p.length; i += 2) { const [x, z] = T.w.p[i], px = R + (x - me.x) * k, py = R + (z - me.z) * k; if (T.w.s[i] < T.d - 8 || Math.abs(px - R) > R * 1.6 || Math.abs(py - R) > R * 1.6) { pen = false; continue; } if (pen) ctx.lineTo(px, py); else ctx.moveTo(px, py); pen = true; } ctx.stroke();
    const list = [], a = this.at(); if (!this.on && a) list.push([a[0], a[1], '#ffd24a', 5]); else { const e = T.w.p.at(-1); list.push([e[0], e[1], '#ffd24a', 5]); } for (const id of T.steal.keys()) { const e = this.game.ents.get(id); if (e && !e.dead) list.push([e.x, e.z, '#ff5a3a', 5.5]); } return list;
  }
  // 가장 가까운 짐터까지 간다(할 거리 길잡이와 지도에서)
  goal(stop) { const me = state.me, land = landNo(me.z), L = DEPOTS.map((D, i) => ({ ...D, i })).filter((D) => (stop ? D.s === stop : landNo(D.z) === land)); if (!L.length) return null; const D = L.sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0], [x, z] = depotFront(D.i); return { type: 'point', x, z, r: 2, label: `${STOPS[D.s].name} 짐터`, area: STOPS[D.s].name }; }
  walk(stop) { const o = this.goal(stop); if (!o) return false; closePanels(); return this.game.nav.go(o); }
  clear() { this._cast(); this._road(); for (const i of [...this.depots.keys()]) this._razeOne(i); for (const p of this.parked) p.van.dispose(); for (const w of this.walkers) { w.m.group.removeFromParent(); w.m.dispose?.(); } this.parked = []; this.walkers = []; this.carts.clear(); this.T = null; this.talkK = -1; this.hud.reset(); }
  // 처음 짐터에 온 사람에게 한 번 알려 준다
  tip() { if (recall('tigerhill.van')) return; store('tigerhill.van', 1); this.game.hud.tip('짐수레', '막대로 소를 몰고, 돌과 웅덩이는 피하세요. ‘이랴’로 몰아치면 빠르지만 덜컹임이 커집니다.', 9000); }
}

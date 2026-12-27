// 도깨비 밤장을 게임에 잇는다: 밤이 오면 장을 세우고 사람을 앉히고, 길잡이 도깨비불을 띄우고, 씨름과 장단을 연다.
//   자리와 셈은 shared/nightmarket.js, 서버는 server/game/nightmarket.js, 모형은 place.js, 씨름은 ring.js, 장단은 beat.js, 가게 창은 ui/p_night.js
import * as THREE from 'three';
import { NM, SPOTS, STALLS, STALL_ID, GREET, WHIMS, toWorld, msToDusk } from '@shared/nightmarket.js';
import { TOWNS, landNo } from '@shared/world.js';
import { angleDiff } from '@shared/noise.js';
import { state, events, serverNow } from '../state.js';
import { net } from '../net.js';
import { createCharacter } from '../models/character.js';
import { groundAt } from '../engine/terrain.js';
import { closePanels, openPanel } from '../ui/panels.js';
import { placeBubble } from '../ui/bubble.js';
import { Wisps } from './wisps.js';
import { buildMarket, DECK_H } from './place.js';
import { Ring } from './ring.js';
import { DrumGame } from './beat.js';

const PI = Math.PI, SEE = 116, DROP = 150, rand = (a, b) => a + Math.random() * (b - a), one = (a) => a[Math.floor(Math.random() * a.length)];
// 장 사람 [생김새, x, z, 보는 쪽, 하는 일, 높이, 가게 차례]. 자리는 장터 안의 좌표
const DECK = DECK_H + 0.04;
const FOLK = [
  ['dk_teol', 0, -1.2, 0, 'ready', 0, 0], ['dk_bang', -10.02, 0.6, PI / 2, 'drum', DECK, 1], ['dk_mul', 9.75, 0.4, -PI / 2, 'idle', 0, 2], ['dk_geu', -6.96, -9.74, 0.42, 'idle', 0, 3], ['dk_ttuk', 6.35, -8.75, -0.36, 'idle', 0, 4],
  ['dk_kko', -4.1, 5.9, 2.1, 'cheer', 0, -1], ['dk_kim', 4.35, 5.7, -2.2, 'watch', 0, -1],
];
// 품질이 넉넉할 때만 나오는 이들: 묵 먹는 꼬마, 불 쬐는 꼬마, 장단에 맞춰 춤추는 꼬마
const MORE = [['dk_kko', -7.05, 9.35, 2.5, 'eat', 0, -1], ['dk_kko', -6.9, 3.5, -2.2, 'dance', 0, -1], ['dk_kko', 6.05, 8.9, 2.3, 'warm', 0, -1]];
const CHAT = {
  cheer: ['넘겨라, 넘겨!', '나도 한 판! 나도!', '왼다리, 왼다리!'], watch: ['허, 요새 젊은것들은 허리가 약해.', '삼백 년 전에는 말이야…', '거기서는 당겼어야지.'],
  eat: ['메밀묵은 역시 밤에 먹어야 제맛.', '한 그릇만 더!'], dance: ['얼쑤!', '덩 기덕 쿵 더러러러!', '어깨야 절로 난다!'], warm: ['푸른 불은 하나도 안 뜨거워.', '방망이 잃어버린 사람?'],
};
const FACE = { drum: 'joy', cheer: 'bright', dance: 'laugh', watch: '', eat: 'smile' };
const _v = new THREE.Vector3();

export class NightMarket {
  constructor(game) {
    this.game = game; this.T = 'nm'; this.play = null; this.M = null; this.folk = []; this.queue = []; this.talkK = -1; this.pop = null; this.shutT = -1; this.sayT = 2; this.t = 0; this.wisps = null; this.guide = 0; this.lampOn = false;
    net.on('nm', (m) => this._msg(m));
    events.on('panel', (m) => { const k = m.open && m.name === 'night' ? m.arg | 0 : -1; if (k >= 0 || this.talkK >= 0) this.talk(k); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.play && !this.play.done) this.quit('자리를 비워 판을 물렀습니다.'); });
  }
  get on() { return !!this.play; }
  get spot() { return state.nmk ? SPOTS[state.nmk.i] : null; }
  // 지금 선 장까지의 거리. 뭍이 다르거나 안에 들어가 있으면 없다
  far(me = state.me) { const s = this.spot; return s && me && !state.run && !state.room && landNo(me.z) === landNo(s.z) ? Math.hypot(s.x - me.x, s.z - me.z) : Infinity; }
  // 가게 앞의 자리(세계 좌표)
  front(k, s = this.spot) { return s ? toWorld(s, ...STALLS[k].at) : null; }

  // ---------------------------------------------------------- 서버의 말
  _msg(m) {
    const g = this.game, me = g.ents.me;
    if (m.nm) state.nm = m.nm;
    if (m.s === 'open') {
      const was = state.nmk; state.nmk = { i: m.i, n: m.n, until: serverNow() + m.left };
      if (!was && state.me && state.me.lv >= NM.lv && !state.run) { g.hud.toast(`도깨비불이 켜졌습니다. 오늘 밤 장은 ${SPOTS[m.i].name}에 섭니다.`, 'good'); g.sfx.play('nmOpen'); }
    } else if (m.s === 'shut') { state.nmk = null; if (this.M && me && Math.hypot(me.x - this.M.spot.x, me.z - this.M.spot.z) < 70) { g.sfx.play('rooster'); if (!this.on) g.hud.toast('닭이 울었습니다. 도깨비들이 서둘러 장을 걷습니다.'); } }
    else if (m.s === 'go') this._go(m);
    else if (m.s === 'end') { if (m.k < 2) this.play?.end(m); else if (m.k === 2) g.sfx.play(m.ok ? 'coin' : 'fail'); else { g.sfx.play('nmShade'); const f = this.folk.find((q) => q.k === 3); f?.m.play('e_laugh', 2.6); } }
    else if (m.s === 'got') { g.sfx.play('clear'); this._joy(m.k); }
    else if (m.s === 'whim') { g.sfx.play('nmClub'); this._joy(4, m.id); if (m.id === 'lump') g.hud.toast(WHIMS.find((w) => w.id === 'lump').say); }
    else if (m.s === 'purse') g.hud.toast(m.gold ? `돈주머니에서 엽전 ${m.gold.toLocaleString('ko-KR')}닢이 나왔습니다!` : '돈주머니를 열자 가랑잎이 우수수 쏟아졌습니다.', m.gold ? 'good' : 'info');
    else if (m.s === 'back' || m.s === 'pop') g.sfx.play('hop');
    events.emit('nm', m);
  }
  _joy(k, whim) {
    const f = this.folk.find((q) => q.k === k), fx = this.game.fx; if (!f) return;
    f.m.play(one(this.talkK === k ? ['e_clap', 'e_laugh', 'e_thumb'] : ['e_clap', 'e_cheer', 'e_laugh']), 2.4); f.busy = 2.4; f.m.setExpr?.('laugh');
    if (k === 4) { const [x, z] = toWorld(this.M.spot, 5.6, -8), y = groundAt(x, z); fx.flash(x, y + 0.6, z, { color: '#ffe08a', size: 2.4, life: 0.24 }); fx.glints(x, y + 0.7, z, { color: whim === 'leaf' ? '#c8e060' : '#ffe07a', n: 16, rad: 1, life: 1.2, rise: 2 }); fx.smoke(x, y + 0.3, z, { color: '#f0d8a0', n: 8, life: 0.7 }); this.shake = 0.1; }
  }

  // ---------------------------------------------------------- 손님
  interact(ent) {
    const M = this.M; if (!M || !state.nmk || this.on || this.shutT >= 0) return null;
    let best = null, bd = 3.1;
    for (const f of this.folk) { if (f.k < 0) continue; const [x, z] = this.front(f.k, M.spot), d = Math.min(Math.hypot(ent.x - x, ent.z - z), Math.hypot(ent.x - f.x, ent.z - f.z) + 0.6); if (d < bd) { bd = d; best = f; } }
    return best && { type: 'nm', key: best.k, label: STALLS[best.k].name, icon: 'chat' };
  }
  open(k) { const f = this.folk.find((q) => q.k === k), me = this.game.ents.me; if (f && me) me.r = Math.atan2(f.x - me.x, f.z - me.z); this.game.riding.off(); openPanel('night', k); }
  // 말을 거는 장면: 상대를 화면 왼쪽에 크게 세운다
  talk(k) {
    const g = this.game, w = k >= 0 ? this.queue.findIndex((q) => q[6] === k) : -1; if (w >= 0) this._folk(this.queue.splice(w, 1)[0]);      // 아직 나오지 않은 주인이면 지금 부른다
    const f = k >= 0 && this.folk.find((q) => q.k === k); document.body.classList.toggle('talking', !!f); this.talkK = f ? k : -1;
    if (!f) { g.cam.talk(null); g.world.lights.setGroup('nmface', []); return; }
    const sat = f.job === 'drum', H = f.m.height || 1.75, big = H > 2.2, D = 1.02 + H * (big ? 1.06 : 0.98), a = f.r + (k === 3 ? 0.1 : 0.34), y = f.y + (sat ? H * 0.42 : H * (big ? 0.79 : 0.745)), s = Math.min(0.74, 0.34 * g.world.camera.aspect) * (D / 2.6);
    g.cam.talk({ x: f.x + Math.cos(a) * s, y, z: f.z - Math.sin(a) * s, yaw: a + PI, pitch: sat ? 0.14 : 0.05, dist: D, fov: 34 });
    this.eye = { x: f.x + Math.sin(a) * D, z: f.z + Math.cos(a) * D }; f.busy = 0;
    if (!sat) f.m.gesture?.(); g.world.lights.setGroup('nmface', [{ x: f.x + Math.sin(a + 0.6) * (big ? 3.2 : 1.9), y: f.y + H * 0.95, z: f.z + Math.cos(a + 0.6) * (big ? 3.2 : 1.9), s: 1, bare: true, i: big ? 0.26 : 0.5 }]);
  }
  // 밤장의 단단한 것들에서 밀려난다
  push(out, rad) {
    if (!this.M) return; const p = (x, z, r) => { const dx = out[0] - x, dz = out[1] - z, d2 = dx * dx + dz * dz, q = r + rad; if (d2 < q * q) { const d = Math.sqrt(d2) || 1e-3; out[0] = x + dx / d * q; out[1] = z + dz / d * q; } };
    for (const [x, z, r] of this.M.solids) if (Math.abs(out[0] - x) < 3 && Math.abs(out[1] - z) < 3) p(x, z, r); for (const f of this.folk) if (!f.h) p(f.x, f.z, 0.4);
  }
  // 땅에 닿는 그늘(entities.js 가 부른다)
  shadows(contact) { if (this.M) for (const f of this.folk) if (f.seen && !f.air) contact.add(f.gx ?? f.x, f.gy ?? f.y, f.gz ?? f.z, 0.48 * (f.m.scale || 1)); }

  // ---------------------------------------------------------- 세우고 거두기
  _build(near) {
    const g = this.game, M = this.M = buildMarket(state.nmk.i); g.world.scene.add(M.root); this.shutT = -1; this.q = g.world.quality;
    this.pop = near ? 0 : null; if (near) for (const p of M.parts) p.g.scale.setScalar(0.001);
    const i = this.q === 'high' ? 0.24 : 0.42; for (const l of M.lamps) l.i = i;      // 등이 촘촘해서 하나하나는 여리게
    g.world.lights.setGroup('nm', M.lamps); this.queue = [...FOLK, ...(this.q === 'low' ? [] : this.q === 'mid' ? MORE.slice(0, 2) : MORE)]; this.wait = near ? 0.7 : 0;
  }
  _folk([look, lx, lz, r, job, h, k]) {
    const s = this.M.spot, g = this.game, m = createCharacter({ npcLook: look, seed: 7 + this.folk.length * 5 }), [x, z] = toWorld(s, lx, lz), y = groundAt(x, z) + h;
    m.inWorld = true; const f = { look, k, job, h, m, x, y, z, r: s.r + r, r0: s.r + r, wait: rand(2, 7), t: rand(0, 9), busy: 0, seen: true, grow: this.pop === null ? 1 : 0 };
    if (job === 'drum') { m.play('n_drum', 9999, { loop: true }); m.dr = [0, 0]; m.groove = 1; } else if (job === 'eat') m.setSit({ h: 0.03, low: true, eat: 1.4 }); else if (job === 'warm') m.setSit({ h: 0.03, low: true, easy: true }); else if (job === 'dance') m.play('e_dance', 9999, { loop: true });
    if (FACE[job]) m.setExpr?.(FACE[job]);
    m.group.position.set(x, y, z); m.group.rotation.y = f.r; g.world.scene.add(m.group); this.folk.push(f);
  }
  _drop() {
    if (!this.M) return; for (const f of this.folk) { f.m.group.removeFromParent(); f.m.dispose?.(); f.el?.remove(); }
    this.folk = []; this.queue = []; this.M.dispose(); this.M = null; this.pop = null; this.shutT = -1; this.game.world.lights.setGroup('nm', []); if (this.talkK >= 0) this.talk(-1);
  }
  clear() { this.play?.close(); this.play = null; state.nmk = null; this._drop(); }

  // ---------------------------------------------------------- 씨름과 장단
  start(k, r) { net.send({ t: 'nm', a: 'play', k, r }); }
  _go(m) {
    const g = this.game; if (!this.M) { net.send({ t: 'nm', a: 'stop' }); return; }
    this.play?.close(); closePanels(); g.nav.stop(); g.input.reset(); g.player.attackHeld = false; g.brush.clear(); g.dangers.length = 0; for (const f of this.folk) this.free(f);
    g.ents.me.model.setMove(0); g.ents.me.model.stop?.(); document.body.classList.add('nm-on');
    this.play = m.k ? new DrumGame(this, m.r, m.seed) : new Ring(this, m.r, m.seed);
  }
  // 판을 접는다. 놀던 이들은 제자리로
  quit(text) {
    const P = this.play; if (!P) return; if (!P.sent) net.send({ t: 'nm', a: 'stop' }); P.close(); this.play = null; document.body.classList.remove('nm-on'); for (const f of this.folk) this.free(f);
    const g = this.game, me = g.ents.me; if (me) { me.model.stop?.(); me.model.setExpr?.(''); } g.cam.talk(null); g.world.lights.setGroup('nmface', []); if (text) g.hud.toast(text);
  }
  again(k, r) { this.quit(); this.start(k, r); }
  shop(k) { this.quit(); if (state.nmk) this.open(k); else this.game.hud.toast('닭이 울어 장이 걷혔습니다. 물건은 다음 밤에 고르세요.'); }
  // 놀이에 불려 나온 이를 다시 제자리로
  free(f) { f.over = null; f.air = false; f.gx = f.gy = f.gz = undefined; f.m.nm = null; f.m.group.rotation.set(0, f.r, 0); f.m.lookYaw = 0; if (f.job === 'drum') { f.m.play('n_drum', 9999, { loop: true }); f.m.setExpr?.('joy'); } else if (f.job === 'dance') f.m.play('e_dance', 9999, { loop: true }); else f.m.stop(); }
  one(look) { return this.folk.find((f) => f.look === look); }

  // ---------------------------------------------------------- 프레임
  // 조작 자리(player.update)를 대신한다
  step(dt) { this.play.step(dt); }
  after(dt) {
    const g = this.game, me = g.ents.me; if (!me?.group) return;
    if (this.on) { const c = this.play.center; for (const e of g.ents.map.values()) if (e !== me && e.group && Math.hypot(e.x - c[0], e.z - c[1]) < 6.5) { e.group.visible = false; if (e.horse) e.horse.group.visible = false; } this.play.after(dt); }
    else if (this.talkK >= 0) {
      const T = this.folk.find((q) => q.k === this.talkK), E = this.eye; if (!T) return; const dx = E.x - T.x, dz = E.z - T.z, L = dx * dx + dz * dz;
      const block = (x, z) => { const px = x - T.x, pz = z - T.z, t = Math.max(0.1, Math.min(1.15, (px * dx + pz * dz) / L)); return Math.hypot(px - dx * t, pz - dz * t) < 1.15; };
      for (const e of g.ents.map.values()) if (e.group && (e.isMe || e.mate || block(e.x, e.z))) { e.group.visible = false; if (e.horse) e.horse.group.visible = false; } for (const f of this.folk) f.cut = f !== T && block(f.x, f.z);
    }
    if (this.shake > 0.003) { const p = g.world.camera.position, t = performance.now() / 1000, s = this.shake; p.x += Math.sin(t * 91) * s * 0.5; p.y += Math.sin(t * 77 + 1) * s * 0.5; p.z += Math.sin(t * 83 + 2) * s * 0.5; this.shake *= Math.pow(0.004, dt); } else this.shake = 0;
  }
  update(dt) {
    const g = this.game, me = g.ents.me, s = this.spot; if (!me) return; this.t += dt;
    const out = !!state.run || !!state.room, d = s ? Math.hypot(me.x - s.x, me.z - s.z) : Infinity;
    // 세우기와 거두기
    if (this.M && !this.on) {
      const gone = !s || s !== this.M.spot, away = out || Math.hypot(me.x - this.M.spot.x, me.z - this.M.spot.z) > DROP || this.q !== g.world.quality;
      if (away) this._drop(); else if (gone && this.shutT < 0) { if (this.talkK >= 0) closePanels(); this.shutT = 0; this.queue = []; g.world.lights.setGroup('nm', []); }
    }
    if (!this.M && s && !out && d < SEE) { const near = this.seenN !== state.nmk.n && d < 80; this.seenN = state.nmk.n; try { this._build(near); } catch (e) { console.error('도깨비 장을 세우지 못했습니다', e); this._drop(); this.seenN = state.nmk.n; } }
    if (this.M) { this._parts(dt); this._people(dt, me); }
    this._wisps(dt, me, d, out);
  }
  // 장이 펑펑 솟고, 새벽이면 쪼그라들며 사라진다
  _parts(dt) {
    const g = this.game, parts = this.M.parts, L = 0.42, gap = 0.11;
    if (this.pop !== null) {
      const was = this.pop; this.pop += dt; let all = true;
      parts.forEach((p, i) => { const t = (this.pop - i * gap) / L; if (t < 1) all = false; if (t > 0 && was - i * gap <= 0) { g.fx.smoke(p.x, p.y + 0.6, p.z, { color: '#7ad4e0', n: 7, life: 0.7, size: 1.1 }); g.sfx.play('nmPop', { rate: 0.85 + i * 0.05 }); } const k = Math.max(0.001, Math.min(1, t)), e = 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2; p.g.scale.set(Math.max(0.001, 2 * e - e * e * 1 || 0.001), Math.max(0.001, e), Math.max(0.001, 2 * e - e * e || 0.001)); });
      if (all) { for (const p of parts) p.g.scale.setScalar(1); this.pop = null; }
    }
    if (this.shutT >= 0) {
      const was = this.shutT; this.shutT += dt; const n = this.folk.length;
      this.folk.forEach((f, i) => { const t = i * 0.16; if (this.shutT > t && was <= t) { f.off = true; g.fx.smoke(f.x, f.y + 0.7, f.z, { color: '#9adce8', n: 9, life: 0.7 }); g.sfx.play('nmPop', { rate: 1.3 }); } });
      parts.forEach((p, i) => { const k = 1 - Math.max(0, Math.min(1, (this.shutT - n * 0.1 - (parts.length - i) * 0.1) / 0.36)); p.g.scale.setScalar(Math.max(0.001, k * k * (3 - 2 * k))); });
      if (this.shutT > n * 0.1 + parts.length * 0.1 + 0.5) this._drop();
    }
  }
  _people(dt, me) {
    const g = this.game, cam = g.world.camera, q = g.world.quality; this.wait = Math.max(0, (this.wait || 0) - dt);
    if (this.queue.length && !this.wait) { const a = this.queue.shift(); try { this._folk(a); if (this.pop !== null) { const f = this.folk.at(-1); g.fx.smoke(f.x, f.y + 0.7, f.z, { color: '#9adce8', n: 8, life: 0.6 }); this.wait = 0.12; } } catch (e) { console.error('도깨비 만들기 실패', e); } }
    this._drum(dt, me);
    for (const f of this.folk) {
      const m = f.m, dMe = Math.hypot(me.x - f.x, me.z - f.z), v = f.seen = !f.off && !f.cut && dMe < 66; f.cut = false; m.group.visible = v; if (!v) { f.t += dt; continue; }
      if (f.grow < 1) { f.grow = Math.min(1, f.grow + dt * 4); m.group.scale.setScalar((m.scale || 1) * (0.2 + 0.8 * f.grow)); }
      f.t += dt; f.busy = Math.max(0, f.busy - dt);
      if (!f.over) {
        const talk = this.talkK === f.k && f.k >= 0, T = talk ? this.eye : dMe < 6.5 ? me : null, off = T ? angleDiff(Math.atan2(T.x - f.x, T.z - f.z), f.r) : 9; m.lookYaw = Math.abs(off) < 1.7 ? off : 0;
        if (f.job !== 'drum' && !m.sit && !m.action && (f.wait -= dt) <= 0 && !talk) { m.play(...(f.job === 'ready' ? one([['n_ready', 1.1], ['e_flex', 2.8], ['e_laugh', 2.6]]) : f.job === 'cheer' ? one([['e_cheer', 2.4], ['e_clap', 2.8], ['e_wow', 2]]) : f.job === 'watch' ? one([['talk', 1.7], ['nod', 1.4], ['e_shrug', 2.2]]) : one([['talk', 1.7], ['e_wave', 2.6], ['e_laugh', 2.8]]))); f.wait = rand(4, 9); }
        m.group.position.set(f.x, f.y, f.z); m.group.rotation.y = f.r;
      }
      m.update(dt); const ol = Math.hypot(cam.position.x - f.x, cam.position.z - f.z) < (q === 'high' ? 40 : q === 'mid' ? 22 : 13); if (ol !== f.ol) { f.ol = ol; m.setOutline?.(ol); }
    }
    this._say(dt, me, cam);
  }
  // 방울이의 장구: 굿거리를 끝없이 친다. 가까이 있으면 소리도 들린다
  _drum(dt, me) {
    const f = this.folk.find((q) => q.job === 'drum'); if (!f || f.over) return; const pat = 'D.TK..K.TK..', sl = 0.19, was = Math.floor((this.dt0 || 0) / sl); this.dt0 = (this.dt0 || 0) + dt; const now = Math.floor(this.dt0 / sl);
    const D = f.m.dr; D[0] = Math.max(0, D[0] - dt * 5.5); D[1] = Math.max(0, D[1] - dt * 5.5); if (now === was || this.shutT >= 0) return;
    const c = pat[now % 12], d = Math.hypot(me.x - f.x, me.z - f.z), v = this.talkK >= 0 ? 0.1 : Math.max(0, 1 - d / 34) ** 2 * 0.3; if (c === 'K' || c === 'D') { D[0] = 1; if (v > 0.01) this.game.music.tap('kung', v); } if (c === 'T' || c === 'D') { D[1] = 1; if (v > 0.01) this.game.music.tap('deok', v * 0.8); }
  }
  _say(dt, me, cam) {
    if (!this.on && this.talkK < 0 && this.shutT < 0 && (this.sayT -= dt) <= 0) {
      const near = this.folk.filter((f) => f.seen && !f.el && Math.hypot(me.x - f.x, me.z - f.z) < (f.k >= 0 ? 11 : 8)); this.sayT = rand(2.6, 4.6);
      if (near.length) { const f = near.find((q) => q.k === 4 && !this.hi) || one(near), hi = !this.hi && f.k >= 0; this.tell(f, hi ? GREET : f.k >= 0 ? one(STALLS[f.k].say) : one(CHAT[f.job] || ['얼쑤!'])); if (hi) this.hi = true; if (!f.over && !f.m.action && !f.m.sit) f.m.gesture?.(); }
    }
    for (const f of this.folk) if (f.el) {
      if ((f.sayT -= dt) <= 0 || !f.seen || this.talkK >= 0) { f.el.remove(); f.el = null; continue; }
      const p = f.m.group.position; _v.set(p.x, p.y + (f.m.sit || f.job === 'drum' ? 0.78 : 1) * (f.m.height || 1.7) + 0.24, p.z).project(cam); placeBubble(f.el, _v);
    }
  }
  tell(f, text, sec = 3.4) { f.el?.remove(); const el = f.el = document.createElement('div'); el.className = 'say dk'; el.textContent = text; (this.play?.el || this.game.ents.platesEl).append(el); f.sayT = sec; }

  // 도깨비불: 장터 둘레와, 장으로 가는 밤길
  _wisps(dt, me, d, out) {
    const g = this.game, s = this.spot, h = g.canvas.height, W = this.wisps; if ((!s || out) && !this.M && this.guide <= 0) { if (W?.points.visible) { W.begin(); W.end(dt, h, 50); } return; }
    const w = this.wisps ||= new Wisps(g.world.scene), t = this.t, T = this.M?.spot || s; w.begin();
    if (T && !out) {
      const k = this.shutT >= 0 ? Math.max(0, 1 - this.shutT) : 1, dT = Math.hypot(me.x - T.x, me.z - T.z);
      if (dT < 230) for (let i = 0; i < (g.world.quality === 'low' ? 7 : 13); i++) { const a = i * 2.39996 + t * (0.05 + (i % 3) * 0.02), r = 9.5 + (i % 5) * 1.5 + Math.sin(t * 0.4 + i) * 1.2, x = T.x + Math.sin(a) * r, z = T.z + Math.cos(a) * r; w.add(x, Math.max(0, groundAt(x, z)) + 2.6 + (i % 4) * 0.75 + Math.sin(t * 0.9 + i * 2) * 0.4, z, 1.5, 0.75 * k, i % 7 === 3 ? 4 : i % 4, (i * 0.37) % 1); }
      if (dT > 26 && dT < 420) w.add(T.x, groundAt(T.x, T.z) + 9 + Math.sin(t * 0.5) * 0.6, T.z, 6.5, 0.8 * k * Math.min(1, (dT - 26) / 30), 0, 0.5);      // 멀리서도 보이는 큰 불
    }
    // 길잡이: 내 앞을 앞서 날며 장이 선 쪽을 가리킨다. 마을 안에서는 나오지 않는다
    const town = TOWNS.some((q) => Math.hypot(me.x - q.x, me.z - q.z) < q.r), quest = Object.keys(state.quests.active || {}).some((q) => /^nm\d/.test(q));
    const want = s && !out && !this.on && !town && !me.horse?.gone && state.me.lv >= NM.lv && landNo(me.z) === landNo(s.z) && d > 30 && d < (quest ? 900 : 300) ? 1 : 0; this.guide += Math.sign(want - this.guide) * Math.min(Math.abs(want - this.guide), dt * 0.8);
    if (this.guide > 0.01 && s) { const a = Math.atan2(s.x - me.x, s.z - me.z); this.ga = this.ga === undefined ? a : this.ga + angleDiff(a, this.ga) * Math.min(1, dt * 2); for (let i = 0; i < 5; i++) { const u = 5.5 + i * 4.6 + Math.sin(t * 0.8 + i) * 0.7, sw = Math.sin(t * 0.7 + i * 1.3) * (0.7 + i * 0.25), x = me.x + Math.sin(this.ga) * u + Math.cos(this.ga) * sw, z = me.z + Math.cos(this.ga) * u - Math.sin(this.ga) * sw; w.add(x, Math.max(0, groundAt(x, z)) + 1.15 + i * 0.12 + Math.sin(t * 1.4 + i * 1.7) * 0.22, z, 1.0 - i * 0.05, this.guide * (0.95 - i * 0.12), i % 2 ? 2 : 0, (i * 0.29) % 1); } }
    w.end(dt, h, g.world.camera.fov);
  }

  // ---------------------------------------------------------- 길 안내
  // 임무가 가리키는 곳. k: 가게 이름 또는 see·buy
  goal(k) {
    const s = this.spot, me = state.me; if (k === 'shade' || k === 'buy' || k === 'see' || k === 'club' || k in STALL_ID) {
      if (!s) return null;
      if (landNo(me.z) !== landNo(s.z)) return { type: 'point', x: s.x, z: s.z, r: 4, label: '도깨비 장', area: s.name };
      if (k in STALL_ID) { const [x, z] = this.front(STALL_ID[k]); return { type: 'panelAt', panel: 'night', arg: STALL_ID[k], x, z, r: 2, label: STALLS[STALL_ID[k]].name, area: s.name }; }
      const [x, z] = toWorld(s, 0, 9.4); return { type: 'point', x, z, r: 3, label: '도깨비 장', area: s.name };
    }
    return null;
  }
  tip() { return `도깨비 장은 밤에만 섭니다. 다음 장까지 ${Math.max(1, Math.ceil(msToDusk(state.day) / 60000))}분쯤 남았습니다.`; }
  // 장으로 걸어간다(알림과 지도에서)
  walk() { const s = this.spot; if (!s) return; const [x, z] = toWorld(s, 0, 9.4); this.game.nav.toPoint(x, z, '도깨비 장'); }
}

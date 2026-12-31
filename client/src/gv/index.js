// 문파 마을에서 벌어지는 일: 들고 나기, 벽과 목책에 막히기, 북·알림판·대장간·터다지기, 마을을 거니는 문파원, 야습의 연출
//   규칙은 shared/gvil.js, 서버는 server/game/gvil.js, 장면은 scene.js, 화면 위의 표시는 hud.js, 창은 ui/p_vil.js
//   state.run(gv) 의 모양은 net.js 의 applyVil 에 적혀 있다
import * as THREE from 'three';
import './gv.css';
import { VIL, VGATE, HEART, DRUM, BOARD, BLD, LANES, SLOTS, RING_R, BEATS, beatAt, RANKS_V, levelOf, rankOfVil, nightOf, boxesOf, inGap, toVil, vilDist, GEAR_V, isYagan, markCode } from '@shared/gvil.js';
import { MONSTERS } from '@shared/monsters.js';
import { angleDiff } from '@shared/noise.js';
import { josa } from '@shared/josa.js';
import { state, events, serverNow } from '../state.js';
import { net } from '../net.js';
import { groundAt } from '../engine/terrain.js';
import { STAR_DAY } from '../engine/titlescene.js';
import { createCharacter } from '../models/character.js';
import { createForm } from '../models/monster.js';
import { whenMonster, warmMonsters } from '../models/bank.js';
import { Builder, baseMaterial, strHash } from '../models/util.js';
import { openPanel, closePanels, isPanelOpen } from '../ui/panels.js';
import { placeBubble } from '../ui/bubble.js';
import { confirmDialog } from '../ui/dom.js';
import { buzz } from '../impact.js';
import { VilScene } from './scene.js';
import { beatSpot } from './build.js';
import { VilHud } from './hud.js';
import { TugField } from './tug.js';
import { ROPE } from '@shared/tug.js';

const PI = Math.PI, { sin, cos, hypot, atan2, min, max, abs } = Math, rand = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)];
const _v = new THREE.Vector3(), W = (x, z) => [VIL.x + x, VIL.z + z];
const SKY = [{ k: 'fog', v: 0.14 }, { k: 'fog', v: 0.3 }, { k: 'rain', v: 0.35 }, { k: 'fog', v: 0.2 }, { k: 'snow', v: 0.7 }, { k: 'clear', v: 0 }];      // 밤마다의 날씨(NIGHTS 차례)
// 마을을 거니는 문파원이 하는 일: [자리 x, z, 바라보는 곳 x, z, 몸짓, 급이 있어야 할 건물]
const SPOTS = [[-3.6, 6.4, BOARD.x, BOARD.z, 'talk'], [3.4, 2.4, 0, 0, 'talk'], [-2.6, -3.4, 0, 0, 'nod'], [6.6, 6.6, 6.6, 3, 'sweep'], [-8, 14, -8, 20, 'sweep'], [-15.2, -14.6, -15.5, -20, 'nod', 'store'], [-15.4, -6, -21, -7, 'mine', 'forge'], [15.4, -6, 21, -7, 'gather', 'herb'], [-15.6, 11, -21, 11, 'talk', 'kitchen'], [15, 10.4, 21.5, 12, 'gv_none', 'yard'], [15, 15.6, 19.5, 16.4, 'gv_none', 'yard'], [12.6, -16.8, 15.5, -21, 'nod', 'shrine'], [2.6, -14.4, 0, -20, 'nod', 'hall'], [-2.4, 21, 0, 33, 'talk']];
const SAY = ['오늘은 내가 마당을 쓸게.', '야습이 온다던데, 팥은 넉넉한가?', '당산나무 밑이 제일 시원해.', '목재는 누가 이렇게 많이 했대?', '밥집에서 좋은 냄새가 나네.', '우리 깃발, 멀리서도 보이더라.', '터 다질 때는 박자가 전부야.', '문은 아침마다 살펴봐야 해.', '허수아비 치는 소리에 잠이 깼어.', '다음 밤에는 내가 서쪽을 맡을게.', '들보에 내 이름 적힌 거 봤어?'];
const NIGHT_SAY = ['등불 끄지 말고 자.', '북소리 나면 바로 깨워 줘.', '오늘 밤은 조용하네.'];

export class Vil {
  constructor(game) {
    this.game = game; this.scene = null; this.boxes = []; this.actors = []; this.queue = []; this.nightK = 0; this.t = 0; this.sayT = 7; this.beatN = -1; this.stone = null; this.tiger = null; this.hud = new VilHud(this, game.hud.el); this.tug = new TugField(this, game.hud.el);
    events.on('gv', (m) => this.on(m)); events.on('welcome', () => { this.nightK = 0; });
  }
  init() { this.scene = new VilScene(this.game.world); this.scene.lot(true); }
  get run() { return state.run?.gv ? state.run : null; }
  get in() { return !!state.run?.gv; }
  get raid() { return this.run?.raid || null; }
  clear() { this._strike(); if (this.scene) this.scene.show(null); this.nightK = 0; this.hud.clear(); this.tug.clear(); }

  on(m) { const f = this['_on_' + m.s]; if (f) f.call(this, m); this.hud.on(m); this.tug.on(m); }
  _halt() { const g = this.game; g.dangers.length = 0; g.nav.stop(); g.input.reset(); g.player.halt(); g.player.attackHeld = false; g.player.autoAnchor = null; }
  // ---------------------------------------------------------- 들고 나기
  _on_in(m) {
    const g = this.game, V = m.v, r = rankOfVil(V); this._halt(); closePanels(); g.hud.hideDeath(); g.hud.setInteract(null); state.area = null; g.areaAcc = 1; g.hud.setLeftTab(g.hud.leftTab); this._show(); this._people();
    g.cam.initialized = false; g.cam.yaw = PI; g.cam.pitch = 0.36; g.player._itKey = null; g.sfx.play('gate'); g.hud.refreshRun(); g.hud.refreshRide(); g.hud.refreshEvents();
    g.hud.center(`${V.n} 마을`, m.guest ? '놀러 온 손님으로 맞이합니다' : V.on ? `${josa(BLD[V.on.id].name, '을')} 짓는 중` : r ? RANKS_V[r] : '아직 빈터입니다. 알림판에서 무엇을 지을지 정하세요', 'zone');
    if (m.st !== 'calm') warmMonsters(['form:beom'], true);
  }
  _on_out() {
    const g = this.game; this._strike(); this._halt(); closePanels(); this.scene.show(null); this.boxes = []; state.area = null; g.areaAcc = 1; g.hud.hideDeath(); g.hud.setLeftTab(g.hud.leftTab); g.hud.refreshRun(); g.hud.refreshRide(); g.hud.refreshEvents();
    g.cam.initialized = false; g.cam.yaw = PI; g.player._itKey = null; g.sfx.play('gate'); this.nightK = 0;
  }
  _strike() { for (const a of this.actors) this._drop(a); this.actors = []; this.queue = []; this.stone?.removeFromParent(); this.stone = null; this.beatN = -1; this._tigerOff(); this.locked = false; }
  _show() { const r = this.run; if (!this.scene) return; this.scene.show(r ? r.v : null); this.boxes = r ? boxesOf(r.v) : []; }
  _on_who() { this.game.hud.refreshRun(); }
  _on_set(m) {
    if (state.guild?.id === m.v.id) { const E = this.game.ents, ge = markCode(m.v.em); if (E.me && E.me.ge !== ge) E.setGuild(E.me, state.guild.n, ge); }
    const r = this.run, g = this.game; if (!r || r.v.id !== m.v.id) return; this._show(); g.hud.refreshRun(); g.player._itKey = null; const e = m.ev; if (!e) return; const s = beatSpot(m.v), [x, z] = s ? W(...s) : W(0, 0);
    if (e.k === 'plan') { g.sfx.play('thok'); g.hud.center(`${BLD[e.id].name} 터를 잡았습니다`, '재료를 모으고 터를 다져 주세요', 'gold'); g.fx.dust(x, VIL.h, z, { n: 10, ring: 2, size: 0.8 }); }
    else if (e.k === 'give') { g.sfx.play('thok', { gain: 0.7 }); g.fx.dust(x, VIL.h, z, { n: 6, ring: 1.6, size: 0.6 }); }
    else if (e.k === 'done') this._raised(e);
    else if (e.k === 'mark') g.sfx.play('cloth');
  }
  // 상량: 새 건물이 선 순간
  _raised(e) {
    const g = this.game, B = BLD[e.id], [bx, bz] = e.id === 'tower' ? [0, -4] : B.at, [x, z] = W(bx, bz), top = (e.top || []).filter(Boolean), me = g.ents.me; g.sfx.play('fanfare'); buzz([40, 50, 90]); g.cam.addShake(0.35);
    g.hud.center(`${B.name} ${e.lv === 1 ? '완성' : `${['', '첫째', '둘째', '셋째'][e.lv]} 급`}!`, top.length ? `들보에 ${top.join(', ')}의 이름을 적었습니다` : '', 'gold'); g.hud.bossLine(B.does[e.lv - 1] + '. ' + B.war[e.lv - 1] + '.');
    g.fx.dust(x, VIL.h, z, { n: 26, ring: 5, size: 1.4, speed: 4, life: 1.1 }); for (let i = 0; i < 5; i++) setTimeout(() => { if (!this.in) return; const a = i * 1.26; g.fx.burst(x + sin(a) * 4, VIL.h + 7 + (i % 2) * 2, z + cos(a) * 4, { rad: 1.6, color: ['#ffd76a', '#ff8a6a', '#8fd0ff', '#c8f58a', '#ffb0d0'][i], smoke: false }); g.fx.glints(x + sin(a) * 4, VIL.h + 7, z + cos(a) * 4, { color: '#fff0b0', n: 12, rad: 2.2, life: 1.2, rise: -0.8 }); if (i % 2) g.sfx.play('pop', { gain: 0.6 }); }, 250 + i * 260);
    if (me && hypot(me.x - x, me.z - z) < 30) me.model.play('cheer', 1.4); for (const a of this.actors) a.model.play('cheer', 1.6);
  }

  // ---------------------------------------------------------- 부딪힘
  // 건물에 막히고, 목책을 둘렀으면 길목이 아닌 데로는 드나들지 못한다. o: [x, z]
  push(o, rad) {
    const r = this.run; if (!r) return; let x = o[0] - VIL.x, z = o[1] - VIL.z;
    for (const [bx, bz, hw, hd, a] of this.boxes) { const c = cos(a), s = sin(a), dx = x - bx, dz = z - bz, lx = dx * c - dz * s, lz = dx * s + dz * c, px = hw + rad - abs(lx), pz = hd + rad - abs(lz); if (px <= 0 || pz <= 0) continue; const nx = px < pz ? lx + (lx < 0 ? -px : px) : lx, nz = px < pz ? lz : lz + (lz < 0 ? -pz : pz); x = bx + nx * c + nz * s; z = bz - nx * s + nz * c; }
    const d = hypot(x, z); if (levelOf(r.v, 'fence') && d > 0.1 && abs(d - RING_R) < 0.5 + rad && !inGap(x, z, 2.5)) { const me = this.game.ents.me, was = hypot(me.x - VIL.x, me.z - VIL.z) < RING_R, k = (was ? RING_R - 0.52 - rad : RING_R + 0.52 + rad) / d; x *= k; z *= k; }
    { const q = hypot(x, z); if (q > 48.5) { x *= 48.5 / q; z *= 48.5 / q; } } o[0] = x + VIL.x; o[1] = z + VIL.z;
  }

  // ---------------------------------------------------------- 할 수 있는 일
  interact(ent) {
    if (state.room) return null; const [x, z] = toVil(ent.x, ent.z), it = (act, label, icon, more) => ({ type: 'gv', key: act, act, label, icon, ...more });
    if (!this.in) { if (state.run || hypot(x, z) > 46 || ent.beast) return null; return abs(x) < 3.4 && z > VGATE.z - 1.5 && z < VGATE.out + 1.6 || hypot(x - 5.2, z - 36.4) < 2.2 ? it('go', state.guild ? '문파 마을' : '빈터 살피기', 'gate') : null; }
    const r = this.run, V = r.v; if (r.raid || r.beat?.who.includes(state.me.id) || r.tug?.who.includes(state.me.id)) return null; if (abs(x) < 3 && z > VGATE.z - 0.6) return it('out', '나가기', 'gate');
    if (hypot(x - DRUM.x, z - DRUM.z) < 2.4) return it('drum', '북 치기', 'gv_drum'); if (hypot(x - BOARD.x, z - BOARD.z) < 2.3) return it('board', '알림판', 'scroll');
    const s = beatSpot(V); if (s && (V.on.got.k < V.on.need.k || r.beat) && hypot(x - s[0], z - s[1]) < 3.6) return it('beat', r.beat ? '함께 다지기' : '터 다지기', 'gv_beat');
    if (!r.guest && x < 1.5 && x > -ROPE.half - 1 && abs(z - ROPE.z) < 1.9) return it('tug', r.tug ? '함께 당기기' : '줄 잡기', 'gv_tug');
    if (levelOf(V, 'forge')) { const [fx, fz, a] = BLD.forge.at; if (hypot(x - fx - sin(a) * 4, z - fz - cos(a) * 4) < 2.8) return it('forge', '쇠 두드리기', 'anvil'); }
    if (levelOf(V, 'hall')) { const [hx, hz] = BLD.hall.at; if (hypot(x - hx, z - hz - 5) < 2.6) return it('hall', '마을 일', 'scroll'); }
    return null;
  }
  // 나가기: 야습 중에는 한 번 더 묻는다
  async leave() {
    const R = this.raid; if (R && !R.end && !await confirmDialog({ title: '마을 나가기', text: R.ask ? '야습이 곧 시작됩니다. 그래도 나갈까요?' : '야습이 한창입니다. 지금 나가면 상을 받지 못합니다.', ok: '나가기', danger: true })) return; if (this.run) net.send({ t: 'gv', a: 'out' });
  }
  act(it) {
    const g = this.game, me = g.ents.me, face = (x, z) => { me.r = atan2(VIL.x + x - me.x, VIL.z + z - me.z); };
    switch (it.act) {
      case 'go': if (state.guild) net.send({ t: 'gv', a: 'go' }); else { events.emit('sys', { text: '문파가 터를 닦아 마을을 세우는 자리입니다. 사람들 → 문파에서 문파를 세우거나 들어가 보세요.', kind: 'info' }); g.input.reset(); openPanel('people', 'guild'); } break;
      case 'out': net.send({ t: 'gv', a: 'out' }); break;
      case 'drum': face(DRUM.x, DRUM.z); g.input.reset(); g.sfx.play('ui'); openPanel('vil', 'raid'); break;
      case 'board': face(BOARD.x, BOARD.z); g.input.reset(); g.sfx.play('ui'); openPanel('vil'); break;
      case 'hall': g.input.reset(); g.sfx.play('ui'); openPanel('vil'); break;
      case 'forge': face(BLD.forge.at[0], BLD.forge.at[1]); g.input.reset(); g.sfx.play('clang'); openPanel('vilWork'); break;
      case 'tug': net.send({ t: 'gv', a: 'tug' }); g.sfx.play('ui'); break;
      case 'beat': g.riding.off(); net.send({ t: 'gv', a: 'beat' }); g.sfx.play('ui'); break;
    }
  }

  // ---------------------------------------------------------- 터다지기
  _on_beat(m) {
    const g = this.game, s = beatSpot(this.run.v); if (!s) return; const [x, z] = W(...s), mine = m.who.includes(state.me.id), me = g.ents.me; if (!this.stone) this._stone(x, z);
    if (mine && !this.locked) { this.locked = true; this._halt(); g.sfx.play('drumLow'); const a = this._place(m.who, state.me.id); this.spot = [x + sin(a) * 2.5, z + cos(a) * 2.5]; me.model.stop(); } else if (!mine) g.hud.toast(`${m.by}님이 터를 다지려 합니다. 가까이 가서 함께하세요.`, 'info');
  }
  _place(who, id) { const n = max(3, who.length), i = max(0, who.indexOf(id)); return (i / n) * PI * 2 + 0.5; }
  _stone(x, z) {
    const B = new Builder(); B.cyl(0.62, 0.7, 0.62, 16, '#8f8c84', { pos: [0, 0.31, 0], color2: '#bab6aa' }); B.cyl(0.56, 0.62, 0.1, 16, '#a9a598', { pos: [0, 0.66, 0] }); for (const y of [0.18, 0.44]) B.cyl(0.7 - y * 0.08, 0.72 - y * 0.08, 0.075, 16, '#d8b878', { pos: [0, y, 0] }); for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2; B.orb(0.085, '#c8a464', { pos: [sin(a) * 0.68, 0.44, cos(a) * 0.68] }, 8, 6); }
    const g = new THREE.Group(), s = new THREE.Mesh(B.build(), baseMaterial()); s.castShadow = true; g.add(s); g.position.set(x, groundAt(x, z), z); g.s = s; g.ropes = new THREE.Group(); g.add(g.ropes); this.game.world.scene.add(g); this.stone = g; this.game.fx.dust(x, VIL.h, z, { n: 8, ring: 1, size: 0.7 });
  }
  _on_bh(m) { const e = this.game.ents.get(m.id); if (!e || e.isMe || !m.q) return; this.game.fx.glints(e.x, e.y + 2.1, e.z, { color: m.q > 1 ? '#ffd76a' : '#bfe0ff', n: 4, rad: 0.3, life: 0.6, rise: 1 }); }
  _on_beatEnd(m) {
    const g = this.game; for (const [id, , sc] of m.list) { const e = g.ents.get(id); e?.model?.stop?.(); if (sc > 0) e?.model?.play?.('cheer', 1.3); } this.locked = false; this.beatN = -1; const s = this.stone; this.stone = null; setTimeout(() => s?.removeFromParent(), 700);
    const me = m.list.find((q) => q[0] === state.me.id); if (!me) return; g.sfx.play(me[2] >= 5 ? 'clear' : 'ok'); g.player._itKey = null;
  }
  // 박자마다 돌이 올라갔다 떨어진다
  _beating(dt) {
    const r = this.run, B = r?.beat, S = this.stone, g = this.game, me = g.ents.me; if (!S) return; if (!B) { S.s.position.y += (0 - S.s.position.y) * min(1, dt * 9); return; }
    const t = serverNow() - B.at - BEATS.first + BEATS.gap, n = Math.floor(t / BEATS.gap), u = (t / BEATS.gap) % 1, live = t > 0 && n <= BEATS.n, y = !live || n >= BEATS.n ? 0 : u < 0.2 ? 0 : u < 0.62 ? (1 - cos(((u - 0.2) / 0.42) * PI)) * 0.72 : u < 0.88 ? 1.44 : 1.44 * (1 - ((u - 0.88) / 0.12) ** 2); S.s.position.y = y; S.s.rotation.set(sin(t * 0.004) * 0.05 * y, 0, cos(t * 0.0033) * 0.05 * y);
    if (live && n !== this.beatN) { const was = this.beatN; this.beatN = n; if (n > 0 && was >= 0) { g.sfx.play('drumLow'); g.sfx.play('thud'); g.cam.addShake(0.24); g.fx.dust(S.position.x, S.position.y, S.position.z, { n: 12, ring: 0.9, speed: 3.4, size: 0.8 }); g.fx.ring(S.position.x, S.position.z, { rad: 3, color: '#e8d8b0', life: 0.4 }); buzz(24); } }
    // 줄: 돌에서 당기는 사람의 손으로
    const ids = B.who, R = S.ropes; while (R.children.length < ids.length * 2) { const m = new THREE.Mesh(this.ropeG ||= new THREE.CylinderGeometry(0.022, 0.022, 1, 5).translate(0, 0.5, 0), this.ropeM ||= new THREE.MeshLambertMaterial({ color: '#d8b878' })); R.add(m); } R.children.forEach((m) => (m.visible = false));
    const line = (m, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], d = hypot(dx, dy, dz) || 1; m.visible = true; m.position.set(...a); m.scale.set(1, d, 1); m.quaternion.setFromUnitVectors(_v.set(0, 1, 0), new THREE.Vector3(dx / d, dy / d, dz / d)); };
    ids.forEach((id, i) => {
      const e = g.ents.get(id); if (!e?.model?.bones) return; const d = hypot(e.x - S.position.x, e.z - S.position.z); if (d > 5) return; const a = atan2(S.position.x - e.x, S.position.z - e.z); if (!e.isMe) e.tr = a;
      if (t > -BEATS.gap * 0.5 && !e.gvPull) { e.gvPull = 1; } if (live && e.gvN !== n && n < BEATS.n) { e.gvN = n; e.model.play('gv_pull', BEATS.gap / 1000, { loop: false }); } if (!live) e.gvN = -1;
      for (const [j, k] of ['handR', 'handL'].entries()) { const b = e.model.bones[e.model.I?.[k]]; if (!b) return; b.getWorldPosition(_v); const h = [_v.x - S.position.x, _v.y - S.position.y, _v.z - S.position.z], q = atan2(h[0], h[2]); line(R.children[i * 2 + j], [sin(q) * 0.66, y + 0.44, cos(q) * 0.66], h); }
    });
    if (this.locked && this.spot && me) { const dx = this.spot[0] - me.x, dz = this.spot[1] - me.z, d = hypot(dx, dz), k = min(d, 3.2 * dt); if (d > 0.04) { me.x += (dx / d) * k; me.z += (dz / d) * k; } me.r = atan2(S.position.x - me.x, S.position.z - me.z); }
  }

  // ---------------------------------------------------------- 야습
  _on_ask(m) { const g = this.game, e = g.ents.get(m.id); closePanels(); warmMonsters(['form:beom'], true); g.hud.refreshRun(); g.player._itKey = null; g.hud.center('둥, 둥, 둥!', `${m.by}님이 북을 울렸습니다`, 'gold'); for (let i = 0; i < 6; i++) setTimeout(() => { if (this.raid) { g.sfx.play('bimuDrum', { gain: 0.9 }); g.cam.addShake(0.08); } }, 200 + i * 290); if (e?.model) { e.r = e.tr = atan2(VIL.x + DRUM.x - e.x, VIL.z + DRUM.z - e.z); e.model.play('gv_drum', 1.1); setTimeout(() => e.model?.play('gv_drum', 1.1), 1100); } const N = nightOf(m.st); warmMonsters([N.run, N.mob, N.far, N.brk, ...(m.st % 5 ? [] : [N.boss])], true); }
  _on_raid(m) {
    const g = this.game, N = nightOf(m.st); this._halt(); closePanels(); this.locked = false; for (const a of this.actors) this._hide(a, true); g.hud.refreshRun(); g.player._itKey = null; g.sfx.play('horn'); buzz([60, 60, 60]);
    g.hud.center(`${m.st}째 밤, ${N.name}`, N.say, 'red'); setTimeout(() => { if (this.raid) g.hud.bossLine('빛나는 자리에 팥을 써서 금줄과 쇠뇌를 놓고 당산나무를 지키세요.'); }, 2700); this.scene.lane(m.next); this.ph = m.ph;
  }
  _on_rd(m) {
    const g = this.game, R = this.raid, was = this.ph; this.ph = m.ph; g.hud.refreshRun(); this.scene.lane(m.ph === 'wave' ? (this.laneT > 0 ? R.lanes_ : null) : m.next); if (was === m.ph) return;
    if (m.ph === 'wave') { this.laneT = 7; R.lanes_ = R.next_ || m.next; this.scene.lane(R.next_ || []); g.sfx.play('drumLow'); g.sfx.play('horn', { gain: 0.6 }); g.hud.center(m.w === m.ws ? '마지막 물결' : `${m.w}째 물결`, m.boss && m.w === m.ws ? `${josa(MONSTERS[nightOf(R.st).boss].name, '이')} 정문으로 옵니다` : '요괴가 몰려옵니다', 'red'); }
    else if (m.ph === 'rest') { g.sfx.play('clear'); g.hud.center('물결을 막았습니다', `팥 25를 얻었습니다 · 다음은 ${(m.next || []).map((k) => LANES[k].name).join(', ')}`, 'gold'); }
  }
  _on_boss(m) { const M = MONSTERS[m.m]; this.game.sfx.play('scared'); this.game.cam.addShake(0.4); this.game.hud.bossLine(`${josa(M.name, '이')} 남쪽 정문에 나타났습니다!`); }
  _on_gh(m) {
    const G = this.scene.gateHit(m.k), g = this.game, me = g.ents.me; if (!G) return; const x = VIL.x + G.position.x, z = VIL.z + G.position.z, d = hypot(me.x - x, me.z - z), k = max(0.12, 1 - d / 45); if (d < 45) { g.sfx.play('thud', { gain: k }); g.fx.debris(x, VIL.h + 1.4, z, { p: 0.4, mat: 'wood', tint: '#94683f', tint2: '#c79a66' }); }
    if (m.p === 0) { g.sfx.play('crash', { gain: max(0.4, k) }); g.cam.addShake(0.3 * k); g.fx.dust(x, VIL.h, z, { n: 18, ring: 2.4, speed: 4, size: 1.2 }); g.hud.toast(`${LANES[m.k].name} 문이 부서졌습니다!`, 'warn'); buzz(70); }
  }
  _on_hh(m) {
    const g = this.game, me = g.ents.me, d = me ? hypot(me.x - VIL.x, me.z - VIL.z) : 0, y = VIL.h; if (m.late) { this.hud.late(); } else { g.sfx.play('chop', { gain: max(0.25, 1 - d / 50) }); g.fx.debris(VIL.x + rand(-1, 1), y + 1.6, VIL.z + rand(-1, 1), { p: 0.5, mat: 'wood', tint: '#6a4a34', tint2: '#8cc06a' }); }
    for (let i = 0; i < 4; i++) g.fx.glints(VIL.x + rand(-4, 4), y + rand(5, 8), VIL.z + rand(-4, 4), { color: '#9ad06a', n: 2, rad: 0.8, life: 1.4, rise: -1.6 }); const now = performance.now(); if (now - (this.hurtAt || 0) > 9000) { this.hurtAt = now; g.hud.toast('당산나무가 다치고 있습니다!', 'warn'); g.sfx.play('alarm', { gain: 0.6 }); }
  }
  _on_slot(m) { this.hud.pick(m.i); }
  _on_geared(m) { const g = this.game, [sx, sz] = SLOTS[m.i], [x, z] = W(sx, sz); g.sfx.play(m.k === 'fire' ? 'ignite' : 'plant'); g.fx.dust(x, VIL.h, z, { n: 9, ring: 1.4, size: 0.8 }); g.fx.glints(x, VIL.h + 1, z, { color: '#ffd76a', n: 9, rad: 1.2, life: 0.8, rise: 1.4 }); if (m.id !== state.me.id) g.hud.toast(`${m.n}님이 ${josa(GEAR_V[m.k].name, '을')} ${m.lv > 1 ? '덧댔습니다' : '놓았습니다'}.`, 'info', true); g.player._itKey = null; }
  _on_gone(m) { const [x, z] = W(...SLOTS[m.i]); this.game.fx.puffs(x, VIL.h + 1, z, { color: '#d8b45a', color2: '#f0d684', n: 9, size: 0.8 }); this.game.hud.toast('허수아비가 쓰러졌습니다.', 'warn'); this.game.player._itKey = null; }
  _on_fixed(m) { const g = this.game, G = this.scene.gates[m.k]; if (!G) return; g.sfx.play('clang'); g.sfx.play('thok'); g.fx.glints(VIL.x + G.position.x, VIL.h + 1.6, VIL.z + G.position.z, { color: '#9ad0ff', n: 12, rad: 1.8, life: 0.8, rise: 1.4 }); }
  _on_shot(m) {
    const big = m.w === 'bolt', E = this.game.ents, e = E.get(m.id); if (!e) return; const y = VIL.h + (big ? 1.25 : 6.3), last = [e.x, e.y + 0.9, e.z]; this.scene.shoot([m.x, y, m.z], () => { const q = E.get(m.id); if (q) { last[0] = q.x; last[1] = q.y + min(1.2, (q.height || 1.8) * 0.55); last[2] = q.z; } return last; }, m.t, big);
    const me = E.me, d = hypot(me.x - m.x, me.z - m.z); if (d < 34) this.game.sfx.play(big ? 'bowBig' : 'arrow', { gain: 0.5 * (1 - d / 40) }); if (big) for (const o of E.props) if (o.mid === 'gv_slot' && hypot(o.x - m.x, o.z - m.z) < 0.6) o.model.aim?.(atan2(e.x - m.x, e.z - m.z));
  }
  // 서낭의 범: 당산나무 위로 금빛 범이 일어나 운다
  _on_roar(m) {
    const g = this.game; g.hud.center('서낭의 범', `${m.n}님이 범을 불렀습니다`, 'gold'); g.sfx.play('growl'); g.fx.pillar(VIL.x, VIL.z, { color: '#ffd86a', rad: 2.6, height: 11, life: 1.6 });
    whenMonster('form:beom').then(() => { if (!this.in) return; this._tigerOff(); const T = createForm('beom'), me = g.ents.me, a = me ? atan2(me.x - VIL.x, me.z - VIL.z) + 0.5 : 0; T.group.scale.setScalar(2.5); T.group.position.set(VIL.x + sin(a) * 3.6, VIL.h + 0.05, VIL.z + cos(a) * 3.6); T.group.rotation.y = a; T.inWorld = false; T.setStealth?.(true); g.world.scene.add(T.group); this.tiger = { m: T, t: 0 }; T.play('fmRoar', 1.9); });
    setTimeout(() => { if (!this.in) return; g.sfx.play('tigerRoar'); g.cam.addShake(0.7); buzz([80, 40, 160], true); for (const [r, d] of [[10, 0], [20, 120], [34, 260]]) setTimeout(() => g.fx.ring(VIL.x, VIL.z, { rad: r, color: '#ffd86a', core: '#fff6d0', life: 0.7, width: 1.6 }), d); }, 1200);
  }
  _tigerOff() { const T = this.tiger; if (!T) return; this.tiger = null; this.game.fx.poof(T.m.group.position.x, VIL.h + 2.4, T.m.group.position.z, { color: '#ffe9a8', size: 2.4 }); T.m.group.removeFromParent(); T.m.dispose?.(); }
  _on_down() { this.game.hud.showDeath(); }
  _on_woke() { const g = this.game, me = g.ents.me; g.hud.hideDeath(); g.cam.initialized = false; if (me) g.fx.glints(me.x, me.y + 1.2, me.z, { color: '#b8f0a0', n: 14, rad: 0.8, life: 1, rise: 2 }); g.sfx.play('heal'); }
  _on_end(m) {
    const g = this.game; this.scene.lane(null); g.dangers.length = 0; g.hud.hideDeath(); g.input.reset(); g.player.attackHeld = false; g.player.autoAnchor = null; g.hud.refreshRun(); g.sfx.play(m.won ? 'fanfare' : 'fail'); g.hud.center(m.won ? '날이 밝았습니다' : '당산나무가 시들었습니다', m.won ? `${m.st}째 밤을 막아 냈습니다` : '다음 밤에는 막아 봅시다', m.won ? 'gold' : 'red');
    if (m.won) { g.fx.pillar(VIL.x, VIL.z, { color: '#ffe9a8', rad: 3, height: 12, life: 1.6 }); g.fx.ring(VIL.x, VIL.z, { rad: 26, color: '#ffe9a8', life: 1.2 }); g.ents.me?.model.play('cheer', 1.6); } setTimeout(() => { if (g.mode === 'play' && !isPanelOpen()) openPanel('vilEnd', m); }, 2300);
  }
  _on_calm() { const g = this.game; this.ph = ''; for (const a of this.actors) this._hide(a, false); g.hud.hideDeath(); g.hud.refreshRun(); g.player._itKey = null; this.scene.lane(null); }

  // ---------------------------------------------------------- 하늘: 북을 치면 해가 넘어가고, 막아 내면 다시 뜬다
  get day() { const k = this.nightK; if (k <= 0) return undefined; const base = state.day, f = (STAR_DAY - base + 1) % 1, on = this.raid && !this.raid.end, s = k * k * (3 - 2 * k); if (on) return (base + (f > 0.8 ? f - 1 : f) * s + 1) % 1; const b = (base - STAR_DAY + 1) % 1; return (STAR_DAY + (b > 0.8 ? b - 1 : b) * (1 - s) + 1) % 1; }
  get sky() { const R = this.raid; return R && !R.end && this.nightK > 0.3 ? SKY[(R.st - 1) % SKY.length] : null; }

  // ---------------------------------------------------------- 마을을 거니는 문파원(지금 접속해 있지 않은 이들)
  _on_res() { this._people(); }
  _people() { const L = this.run?.res || [], want = new Set(L.map((q) => q.n)); this.actors = this.actors.filter((a) => want.has(a.n) || (this._drop(a), false)); for (const q of L) if (!this.actors.some((a) => a.n === q.n) && !this.queue.some((o) => o.n === q.n)) this.queue.push(q); }
  _drop(a) { a.model.dispose?.(); a.model.group.removeFromParent(); a.plate.remove(); a.bubble?.remove(); }
  _hide(a, on) { if (a.off === on) return; a.off = on; a.model.group.visible = !on; a.plate.style.display = 'none'; a.bubble?.remove(); a.bubble = null; const [x, z] = W(a.x, a.z); this.game.fx.puffs(x, VIL.h + 0.9, z, { color: '#e8dcc8', color2: '#ffffff', n: 7, size: 0.8 }); }
  _spawn(q) {
    const m = createCharacter({ classId: q.c, look: q.lk || '', seed: strHash(q.n) }), s = this._spot(), [x, z] = W(s[0], s[1]); m.setFlag(this.run?.v?.em); m._weaponHidden = true; for (const w of m.weaponMeshes || []) w.visible = false; m.inWorld = true; m.group.position.set(x, groundAt(x, z), z); this.game.world.scene.add(m.group);
    const plate = document.createElement('div'); plate.className = 'plate p-ally gv-res'; plate.innerHTML = `<div class="pl-name"></div><div class="pl-gn">${['문파원', '장로', '문주'][q.g] || '문파원'}</div>`; plate.firstChild.textContent = q.n; document.getElementById('plates').append(plate);
    const a = { n: q.n, model: m, plate, x: s[0], z: s[1], r: atan2(s[2] - s[0], s[3] - s[1]), v: 0, spot: s, wait: rand(1, 6), to: null, h: m.height || 1.8, sp: rand(1.25, 1.7), off: false }; this.actors.push(a); if (this.raid && !this.raid.ask) this._hide(a, true);
  }
  _spot() { const V = this.run?.v, l = SPOTS.filter((s) => (!s[5] || levelOf(V, s[5])) && !this.actors.some((a) => a.spot === s)); return pick(l.length ? l : SPOTS.slice(0, 5)); }
  _walk(dt) {
    const g = this.game, me = g.ents.me, cam = g.world.camera, [px, pz] = toVil(me.x, me.z), now = g.world.night > 0.6;
    if (this.queue.length && !this.raid) { const q = this.queue.shift(); try { this._spawn(q); } catch (e) { console.error('문파원 모습 만들기 실패', e); } }
    const o = [0, 0];
    for (const a of this.actors) {
      if (a.off) continue; const dMe = hypot(a.x - px, a.z - pz), m = a.model;
      if (a.to) {
        const dx = a.to[0] - a.x, dz = a.to[1] - a.z, d = hypot(dx, dz), h = hypot(a.x, a.z), hx = a.x + (dx / d) * 2, hz = a.z + (dz / d) * 2; let want = atan2(dx, dz);
        if (h < 4.6 && d > 3 && hypot(hx, hz) < h) want += (dx * a.z - dz * a.x > 0 ? 1 : -1) * 1.2;       // 당산나무를 돌아서 간다
        a.r += angleDiff(want, a.r) * (1 - Math.exp(-dt * 5)); a.v += ((dMe < 1.1 && abs(angleDiff(atan2(px - a.x, pz - a.z), a.r)) < 1 ? 0 : a.sp) - a.v) * min(1, dt * 5); const st = min(d, a.v * dt), x0 = a.x, z0 = a.z; o[0] = VIL.x + a.x + sin(a.r) * st; o[1] = VIL.z + a.z + cos(a.r) * st; this._out(o, 0.34); a.x = o[0] - VIL.x; a.z = o[1] - VIL.z;
        a.stuck = hypot(a.x - x0, a.z - z0) < st * 0.35 ? (a.stuck || 0) + dt : max(0, (a.stuck || 0) - dt); if (d < 0.35 || a.stuck > 2.4) { const ok = d < 0.35; a.to = null; a.stuck = 0; a.wait = ok ? rand(7, 18) : 0.4; a.busy = ok; }
      } else {
        a.v *= Math.exp(-dt * 8); const near = dMe < 3, w = near ? atan2(px - a.x, pz - a.z) : atan2(a.spot[2] - a.x, a.spot[3] - a.z); a.r += angleDiff(w, a.r) * (1 - Math.exp(-dt * 3.4));
        if (a.busy && !near && (a.actT = (a.actT || 0) - dt) <= 0) { const k = a.spot[4], sec = { talk: 2.4, nod: 1.6, sweep: 3.4, mine: 1.7, gather: 1.6, gv_none: 1.2 }[k]; m.play(k === 'gv_none' ? pick(['nod', 'cheer']) : k, sec); a.actT = sec + rand(0.4, 2.4); }
        if ((a.wait -= dt) <= 0) { m.stop(); a.busy = false; const s = this._spot(); a.spot = s; a.to = [s[0] + rand(-0.4, 0.4), s[1] + rand(-0.4, 0.4)]; }
      }
      const [x, z] = W(a.x, a.z), y = groundAt(x, z), off = dMe < 5 ? angleDiff(atan2(px - a.x, pz - a.z), a.r) : 9; m.group.position.set(x, y, z); m.group.rotation.y = a.r; m.setMove(a.v > 0.15 ? min(1, a.v / 6.5) : 0); m.lookYaw = abs(off) < 1.7 ? off : 0; m.update(dt);
      _v.set(x, y + a.h + 0.2, z).project(cam); const show = dMe < 16 && _v.z < 1 && !g.talking; a.plate.style.display = show ? '' : 'none'; if (show) a.plate.style.transform = `translate(${((_v.x * 0.5 + 0.5) * innerWidth).toFixed(1)}px, ${((-_v.y * 0.5 + 0.5) * innerHeight).toFixed(1)}px) translate(-50%, -100%)`;
      if (a.bubble) { if ((a.sayN -= dt) <= 0) { a.bubble.remove(); a.bubble = null; } else { _v.set(x, y + a.h + 0.62, z).project(cam); placeBubble(a.bubble, _v); } }
    }
    if ((this.sayT -= dt) <= 0) { this.sayT = rand(8, 16); const l = this.actors.filter((a) => !a.off && !a.bubble && hypot(a.x - px, a.z - pz) < 9); if (l.length) { const a = pick(l), el = document.createElement('div'); el.className = 'say'; el.textContent = now && Math.random() < 0.5 ? pick(NIGHT_SAY) : pick(SAY); document.getElementById('plates').append(el); a.bubble = el; a.sayN = 4; } }
  }
  _out(o, rad) { let x = o[0] - VIL.x, z = o[1] - VIL.z; for (const [bx, bz, hw, hd, a] of this.boxes) { const c = cos(a), s = sin(a), dx = x - bx, dz = z - bz, lx = dx * c - dz * s, lz = dx * s + dz * c, px = hw + rad - abs(lx), pz = hd + rad - abs(lz); if (px <= 0 || pz <= 0) continue; const nx = px < pz ? lx + (lx < 0 ? -px : px) : lx, nz = px < pz ? lz : lz + (lz < 0 ? -pz : pz); x = bx + nx * c + nz * s; z = bz - nx * s + nz * c; } o[0] = x + VIL.x; o[1] = z + VIL.z; }

  // ---------------------------------------------------------- 매 프레임
  idle(dt, cam) { this.scene?.update(dt, cam, { x: 0, z: 0 }, null); }
  update(dt) {
    const g = this.game, me = g.ents.me, S = this.scene; if (!S || !me) return; const r = this.run, R = r?.raid; this.t += dt;
    { const to = R && !R.end ? 1 : 0; this.nightK = to > this.nightK ? min(1, this.nightK + dt / 3.4) : max(0, this.nightK - dt / 4.2); }
    if (R?.next) R.next_ = R.next; if (this.laneT > 0 && (this.laneT -= dt) <= 0 && r) S.lane(r.st === 'wave' ? null : R?.next);
    S.update(dt, g.world.camera, me, R && !R.ask && !R.end ? R : null); if (S.smoke) S.smoke.update(dt, g.world.camera, state.day, g.world.night, g.world.scene.fog.color, g.canvas.height, g.world.viewDist);
    if (!r) return; this._beating(dt); this.tug.update(dt); this._walk(dt); const T = this.tiger; if (T) { T.t += dt; T.m.update(dt); if (T.t > 2.7) this._tigerOff(); } this.hud.tick(dt);
  }
  // 미니맵: 목책, 건물, 길목
  map(ctx, C, k, me) {
    const r = this.run; if (!r) return; const X = (x) => C + (VIL.x + x - me.x) * k, Y = (z) => C + (VIL.z + z - me.z) * k; ctx.save(); ctx.fillStyle = 'rgba(214, 196, 150, 0.55)'; ctx.beginPath(); ctx.arc(X(0), Y(0), RING_R * k, 0, 7); ctx.fill(); ctx.strokeStyle = '#6a4a34'; ctx.lineWidth = levelOf(r.v, 'fence') ? 2.4 : 1; ctx.stroke(); ctx.fillStyle = '#5a4a48'; for (const [x, z, w, d, a] of this.boxes.slice(3)) { ctx.save(); ctx.translate(X(x), Y(z)); ctx.rotate(-a); ctx.fillRect(-w * k, -d * k, w * 2 * k, d * 2 * k); ctx.restore(); }
    const R = r.raid; if (R && !R.ask) for (const l of R.lanes || []) { const [x, z] = LANES[l].gate, hot = r.st !== 'wave' && R.next?.includes(l); ctx.fillStyle = R.gates[l] === 0 ? '#ff5040' : hot ? '#ffb02a' : '#e8d8b0'; ctx.beginPath(); ctx.arc(X(x), Y(z), hot ? 5 : 3.6, 0, 7); ctx.fill(); } ctx.fillStyle = '#5ac06a'; ctx.beginPath(); ctx.arc(X(HEART.x), Y(HEART.z), 4, 0, 7); ctx.fill(); ctx.restore();
  }
}
export { isYagan, beatAt, vilDist };

// 우리 집에서 벌어지는 일: 들고 나기, 벽과 가구에 막히기, 가구·텃밭·동료·말과 어울리기, 앉기. 장면은 engine/home.js, 꾸미기는 ui/decor.js
//   state.home 내 집(shared/home.js), state.room 지금 들어와 있는 집 { id, n 주인, lv, h 집, ms:[[동료, 정의 단계, 겉모습]], hs:[[말의 겉모습, 이름]], who:[안에 있는 사람] } | null
import { markCode } from '@shared/gvil.js';
import { setHomeFlag } from './models/vilwear.js';
import { openClay } from './ui/clay.js';
import * as THREE from 'three';
import { FURN, CROPS, boxOf, grown, ripeAt, canWater, cozyOf } from '@shared/home.js';
import { PLOT, HOUSE, GATE, KEEP, BEDS, WALLS, toLocal, toWorld, plotDist, inHouse, pushOut } from '@shared/plot.js';
import { MATES } from '@shared/mates.js';
import { angleDiff } from '@shared/noise.js';
import { josa } from '@shared/josa.js';
import { placeBubble } from './ui/bubble.js';
import { state, events, serverNow } from './state.js';
import { net } from './net.js';
import { mineRoom, span, homeNews } from './homeinfo.js';
import { HomeScene } from './engine/home.js';
import { groundAt } from './engine/terrain.js';
import { createCharacter } from './models/character.js';
import { createHorse } from './models/horse.js';
import { TROUGH } from './models/house.js';
import { strHash } from './models/util.js';
import { openPanel, closePanels } from './ui/panels.js';
import { Decor } from './ui/decor.js';

const EIGHTH = Math.PI / 4;
const rand = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)];
const _v = new THREE.Vector3();
// 집에서 쉬는 동료의 말
const SAY = {
  sol: ['툇마루에 앉으면 강바람이 바로 와.', '감나무 심으면 까치밥은 남겨 두는 거다?', '여기선 화살 안 세어도 돼서 좋아.', '밤에 부엉이 우는 소리 들었어?', '나 저기 담 위에 올라가 봐도 돼?'],
  bawu: ['장작은 내가 패 뒀다.', '지붕이 튼튼하군. 좋은 집이야.', '밥은 먹었나?', '담이 낮아서… 내가 서 있으면 되겠지.', '마루가 삐걱거리면 말해라. 고쳐 놓으마.'],
  yeoul: ['찻물이 막 끓었어요.', '이 집은 물소리가 멀리서 들려 좋네요.', '텃밭의 싹이 어제보다 한 뼘 컸어요.', '오늘 밤은 달이 마루까지 들어오겠어요.', '아픈 데는 없지요? 손 좀 줘 봐요.'],
  geumeum: ['문은 잠가 뒀어. 버릇이라.', '지붕이 제일 편한 자리야.', '고양이? 나는 모르는 일이야.', '…이런 집에서 자 보는 건 오랜만이네.', '발소리 듣고 넌 줄 알았어.'],
  ari: ['이 집 터가 좋네요! 신령님은 아니고 제 생각이요.', '부뚜막에 호박죽 올려 뒀어요. 반은 제 거예요.', '마당이 넓으니까 굿 한판 벌여도 되겠어요.', '방울 걸이 만지면 소리 나요. 만져 봐요, 얼른!', '손님이라고 부르니까 이상한가? 여긴 손님 집인데.'],
};
const NIGHT_SAY = ['이제 그만 자자.', '등불은 끄고 자.', '오늘 하루도 고생했어.'], NIGHT_OF = { ari: ['밤에는 방울을 천으로 싸 둬요. 이웃도 자야죠.', '좋은 꿈 꾸세요! 안 좋으면 제가 풀어 드릴게요.'] };

export class Home {
  constructor(game) {
    this.game = game;
    this.scene = null;
    this.actors = []; this.queue = [];
    this.sit = null;              // 앉아 있는 가구 { i, k, h, low, play, t }
    this.dark = new Set();        // 끈 등 '가구|x|z'
    this.boxes = [];
    this.pending = null;          // 집에서 나간 뒤에 할 일(길 안내)
    this.bedT = 0; this.newsT = 2; this.sayT = 6; this.was = null;
    this.decor = new Decor(this);
    events.on('home', (m) => this._on(m));
    events.on('welcome', () => { this.was = null; });
  }
  init() { this.scene = new HomeScene(this.game.world); this.show(); }

  // 접속하거나 다시 접속했을 때, 게임에서 나갈 때
  clear() {
    this.decor.close(); this.stand();
    for (const a of this.actors) this._drop(a);
    this.actors = []; this.queue = []; this.pending = null;
    state.room = null;
    if (this.scene) this.show();
  }

  // ---------------------------------------------------------- 소식
  _on(m) {
    if (m.s === 'in') { this._enter(); return; }
    if (m.s === 'out') { this._leave(); return; }
    if (m.s === 'set') { this._changed(m.ev); return; }
    if (m.s === 'my') { if (!state.room) this.show(); }
    if (m.s === 'new') { this.game.sfx.play('clear'); this.game.hud.center('우리 집이 생겼습니다', '대문 앞에서 ‘들어가기’를 누르세요', 'gold'); }
  }
  _enter() {
    const g = this.game;
    g.nav.stop(); g.input.reset(); g.player.halt(); g.dangers.length = 0; closePanels();
    this.dark.clear(); this.stand();
    this.show(); this._people();
    g.cam.initialized = false; g.cam.yaw = PLOT.rot + Math.PI; g.cam.pitch = 0.42;
    g.sfx.play('door'); g.hud.refreshHome(); g.player._itKey = null;
    const mine = mineRoom();
    g.hud.center(mine ? '우리 집' : `${state.room.n}의 집`, mine ? `아늑함 ${cozyOf(state.room.h)}` : '편히 쉬다 가세요', 'zone');
  }
  _leave() {
    const g = this.game;
    this.decor.close(); this.stand();
    for (const a of this.actors) this._drop(a);
    this.actors = []; this.queue = [];
    closePanels(); this.dark.clear(); this.show();
    g.cam.initialized = false; g.cam.yaw = PLOT.rot + (plotDist(state.me.x, state.me.z) < 8 ? 0 : 1);
    g.hud.refreshHome(); g.player._itKey = null; g.sfx.play('door');
    const next = this.pending; this.pending = null;
    if (next) setTimeout(() => { if (state.me && !state.room) next(); }, 60);
  }
  _changed(ev) {
    const g = this.game, me = g.ents.me;
    if (ev === 'put' || ev === 'take') g.sfx.play('thok');
    else if (ev === 'sow') { g.sfx.play('plant'); me?.model.play('gather', 0.9); }
    else if (ev === 'water') { g.sfx.play('splash'); if (state.room) for (const [i, b] of state.room.h.beds.entries()) if (b) this._glint(BEDS[i], '#9adcff', 5); }
    else if (ev === 'reap') { g.sfx.play('pickup'); me?.model.play('gather', 0.8); }
    else if (ev === 'up') { g.sfx.play('fanfare'); for (const x of [-6, 0, 6]) this._glint([x, -5], '#ffd76a', 14, 4); g.cam.addShake(0.2); }
    this.show(); this._people(); g.hud.refreshHome(); this.decor.sync();
  }
  _glint([lx, lz], color, n = 8, up = 1) { const [x, z] = toWorld(lx, lz); this.game.fx.glints(x, PLOT.h + up, z, { color, n, rad: 1.4, life: 1, rise: 1.2 }); }

  // ---------------------------------------------------------- 장면 맞추기
  view() { return state.room ? { lv: state.room.h.lv, h: state.room.h } : { lv: state.home?.lv || 1, h: state.home?.lv ? state.home : null }; }
  show() {
    if (!this.scene) return;
    const { lv, h } = this.view(), items = h?.items || [];
    this.scene.setLevel(lv);
    const dark = new Set(items.map((it, i) => (this.dark.has(it.slice(0, 3).join('|')) ? i : -1)).filter((i) => i >= 0)), key = JSON.stringify([items, h?.pots, [...dark], this.decor.skip]); this.scene.pots = h?.pots;
    { const em = state.room ? state.room.ge || '' : state.guild?.vil ? markCode(state.guild.vil.em) : ''; if (em !== this.flagEm) { this.flagEm = em; setHomeFlag(em); } }        // 집에 세운 문파 깃대
    if (key !== this.itemKey) { this.itemKey = key; this.scene.setItems(items, { skip: this.decor.skip, dark }); }
    this.scene.setBeds(h?.beds || [], serverNow());
    this.boxes = [...WALLS, [...TROUGH, 0], ...items.filter((it, i) => !FURN[it[0]].soft && i !== this.decor.skip).map(boxOf)];
    if (this.sit) { const it = items[this.sit.i]; if (!it || it[0] !== this.sit.k) this.stand(); }
    for (const a of this.actors) if (a.seat !== undefined && (!items[a.seat] || items[a.seat][0] !== a.seatK)) this._rise(a);
  }

  // ---------------------------------------------------------- 부딪힘
  collide(x, z, rad, out) {
    const p = pushOut(toLocal(x, z), rad, this.boxes), w = toWorld(p[0], p[1]);
    out[0] = w[0]; out[1] = w[1];
  }

  // ---------------------------------------------------------- 할 수 있는 일
  // 단추에 보일 것 { type:'home', act, label, icon, … } | null
  interact(ent) {
    const [lx, lz] = toLocal(ent.x, ent.z);
    if (this.sit) return { type: 'home', key: 'stand', act: 'stand', label: '일어나기', icon: 'person' };
    let best = null, bd = 9;
    const add = (d, it) => { if (d < bd) { bd = d; best = { type: 'home', key: it.act + (it.i ?? it.a?.key ?? ''), ...it }; } };
    if (Math.abs(lx) < 2.6 && lz > 13.6) add(Math.hypot(lx, lz - PLOT.hd) - 1, { act: 'out', label: '나가기', icon: 'gate' });
    const R = state.room, mine = mineRoom(), now = serverNow();
    for (const a of this.actors) {
      const d = Math.hypot(a.x - lx, a.z - lz);
      if (d < (a.kind === 'horse' ? 2.6 : 2.1)) add(d - 0.4, a.kind === 'horse' ? { act: 'horse', a, label: '쓰다듬기', icon: 'heart' } : { act: 'mate', a, label: '이야기', icon: 'chat' });
    }
    const G = KEEP.garden;
    if (lx > G[0] - 1.2 && lz > G[1] - 1.2 && lz < G[3] + 1.2) R.h.beds.forEach((b, i) => {
      const d = Math.hypot(BEDS[i][0] - lx, (BEDS[i][1] - lz) * 1.2);
      if (d > 2.6) return;
      const g = b ? grown(b, now) : 0;
      if (!mine) { if (b) add(d - 0.5, { act: 'help', label: '돌봐 주기', icon: 'water' }); }
      else if (!b) add(d - 0.5, { act: 'sow', i, label: '씨 뿌리기', icon: 'sprout' });
      else if (g >= 1) add(d - 0.6, { act: 'reap', i, label: '거두기', icon: 'sprout' });
      else if (canWater(b, now)) add(d - 0.5, { act: 'water', i, label: '물 주기', icon: 'water' });
      else add(d - 0.2, { act: 'look', i, label: '살피기', icon: 'eye' });
    });
    R.h.items.forEach((it, i) => {
      const f = FURN[it[0]];
      if (!f.use && !f.station) return;
      const [bx, bz, hw, hd, a] = boxOf(it), dx = lx - bx, dz = lz - bz, c = Math.cos(a), s = Math.sin(a);
      if (inHouse(bx, bz) !== inHouse(lx, lz)) return;
      const d = Math.hypot(Math.max(0, Math.abs(dx * c - dz * s) - hw), Math.max(0, Math.abs(dx * s + dz * c) - hd));
      if (d > 1.15) return;
      const W = f.station ? { cook: ['음식 만들기', 'pot'], sew: ['옷 짓기', 'needle'], forge: ['쇠 두드리기', 'anvil'], clay: ['그릇 빚기', 'pot'], brew: ['담그기', 'pot'] }[f.station]
        : f.use === 'lamp' ? [this.dark.has(it.slice(0, 3).join('|')) ? '등 켜기' : '등 끄기', 'lantern'] : { sit: [it[0] === 'swing' ? '그네 타기' : '앉기', 'sit'], play: ['거문고 타기', 'note'], pet: ['쓰다듬기', 'heart'], ring: ['방울 흔들기', 'note'] }[f.use];
      add(d + 0.25 + (f.use === 'lamp' ? 0.3 : 0), { act: 'furn', i, k: it[0], label: W[0], icon: W[1] });
    });
    return best;
  }
  // 들판에서 대문 앞에 섰을 때
  gate(ent) {
    if (plotDist(ent.x, ent.z) > 6) return null;
    const [lx, lz] = toLocal(ent.x, ent.z);
    return Math.abs(lx) < 2.2 && lz > PLOT.hd && lz < GATE.out + 1.4 ? { type: 'home', key: 'in', act: 'in', label: '들어가기', icon: 'gate' } : null;
  }

  act(it) {
    const g = this.game, ent = g.ents.me, R = state.room;
    const face = (lx, lz) => { const [x, z] = toWorld(lx, lz); ent.r = Math.atan2(x - ent.x, z - ent.z); };
    switch (it.act) {
      case 'in': if (state.home?.lv) this.go(); else events.emit('sys', { text: '아직 집이 없습니다. 옆에 있는 목수에게 말을 걸어 보세요.', kind: 'warn' }); break;
      case 'out': this.out(); break;
      case 'stand': this.stand(); break;
      case 'help': net.send({ t: 'home', a: 'help' }); break;
      case 'sow': g.input.reset(); openPanel('home', { tab: 'garden', bed: it.i }); break;
      case 'water': case 'reap': face(...BEDS[it.i]); net.send({ t: 'home', a: it.act, i: it.i }); if (it.act === 'water') ent.model.play('gather', 0.8); break;
      case 'look': { const b = R.h.beds[it.i]; events.emit('sys', { text: `${josa(CROPS[b.k].name, '은')} ${span(ripeAt(b) - serverNow())} 뒤에 다 자랍니다.`, kind: 'info' }); break; }
      case 'mate': {
        face(it.a.x, it.a.z); it.a.wait = 5; it.a.want = Math.atan2(toLocal(ent.x, ent.z)[0] - it.a.x, toLocal(ent.x, ent.z)[1] - it.a.z);
        this._talk(it.a, this._line(it.a)); it.a.model.gesture?.(1.8); g.sfx.play('ui');
        if (mineRoom() && it.a.said) { g.input.reset(); openPanel('mates', it.a.id); }
        it.a.said = true; break;
      }
      case 'horse': face(it.a.x, it.a.z); ent.model.play('gather', 1); it.a.model.play('shake', 0.9); it.a.wait = 4; g.sfx.play('snort'); this._glint([it.a.x, it.a.z], '#ffb0c8', 7, 1.8); if (it.a.name) this._talk(it.a, `${josa(it.a.name, '이')} 콧김을 뿜는다`); break;
      case 'furn': this._use(it, face); break;
    }
  }
  _use(it, face) {
    const g = this.game, item = state.room.h.items[it.i], f = FURN[it.k];
    if (!item || item[0] !== it.k) return;
    if (f.station === 'clay') { g.input.reset(); face(item[1], item[2]); openClay(g, { npc: 'home' }); return; }
    if (f.station) { g.input.reset(); face(item[1], item[2]); openPanel('home', { tab: 'work', station: f.station }); return; }
    if (f.use === 'lamp') { const k = item.slice(0, 3).join('|'); if (!this.dark.delete(k)) this.dark.add(k); g.sfx.play(this.dark.has(k) ? 'snuff' : 'ignite'); this.show(); g.player._itKey = null; return; }
    if (f.use === 'pet') { face(item[1], item[2]); g.ents.me.model.play('gather', 1); g.sfx.play('purr'); this._glint([item[1], item[2]], '#ffb0c8', 8, 0.9); for (const h of this.scene.moves) if (h.userData.i === it.i) h.userData.pet = 2.5; return; }
    if (f.use === 'ring') { face(item[1], item[2]); g.ents.me.model.play('gather', 1); g.sfx.play('mbellRun'); this._glint([item[1], item[2]], '#ffe08a', 8, 1); for (const h of this.scene.moves) if (h.userData.i === it.i) h.userData.pet = 1.6; return; }
    this._sit(it.i, item, f);
  }

  // ---------------------------------------------------------- 앉기
  _seat([k, x, z, r], n = 0) {
    const a = r * EIGHTH, back = k === 'geomungo' ? 0.3 : 0, side = k === 'bench' ? (n ? 0.6 : -0.35) : 0;
    return { x: x + Math.sin(a) * back + Math.cos(a) * side, z: z + Math.cos(a) * back - Math.sin(a) * side, r: a + (k === 'geomungo' ? Math.PI : 0) };
  }
  _sit(i, item, f) {
    const g = this.game, ent = g.ents.me, k = item[0], q = this._seat(item), [x, z] = toWorld(q.x, q.z);
    this.stand();
    g.player.cancelChannel(); g.nav.stop();
    ent.x = ent.tx = x; ent.z = ent.tz = z; ent.r = ent.tr = q.r + PLOT.rot; g.player.vx = g.player.vz = 0;
    const s = this.sit = { i, k, h: k === 'geomungo' ? 0.1 : f.sit, low: k !== 'swing' && k !== 'k_bawu', play: k === 'geomungo', sway: 0, t: 0, a: 0 };
    ent.model.stop(); ent.model._stow(true); ent.model.setSit(s);
    if (s.play) g.music.solo(true); else g.sfx.play(k === 'swing' ? 'rein' : 'thok');
    g.player._itKey = null;
  }
  stand() {
    const s = this.sit, ent = this.game.ents.me;
    if (!s) return;
    this.sit = null;
    if (s.play) this.game.music.solo(false);
    if (!ent?.model) return;
    ent.model.setSit(null); ent.model._stow(false);
    // 걸터앉았던 가구 앞으로 내려선다
    const it = state.room?.h.items[s.i];
    if (it && !FURN[it[0]].soft) { const b = boxOf(it), a = b[4], out = [0, 0], [x, z] = toWorld(b[0] + Math.sin(a) * (b[3] + 0.45), b[1] + Math.cos(a) * (b[3] + 0.45)); this.collide(x, z, 0.42, out); ent.x = ent.tx = out[0]; ent.z = ent.tz = out[1]; }
    this.game.player._itKey = null;
  }

  // ---------------------------------------------------------- 들고 나기
  go(id) { net.send(id === undefined ? { t: 'home', a: 'go' } : { t: 'home', a: 'go', id }); }
  // next: 나간 뒤에 할 일
  out(next = null) { this.pending = next; net.send({ t: 'home', a: 'out' }); }

  // ---------------------------------------------------------- 집에 있는 동료와 말
  _people() {
    const R = state.room, want = new Map();
    if (R) { for (const [id, , lk] of R.ms) if (MATES[id]) want.set('m:' + id + lk, [id, lk]); R.hs.slice(0, 4).forEach(([look, name], i) => want.set('h:' + i + look, [look, name, i])); }
    this.actors = this.actors.filter((a) => want.has(a.key) || (this._drop(a), false));
    for (const [key, d] of want) if (!this.actors.some((a) => a.key === key) && !this.queue.some((q) => q[0] === key)) this.queue.push([key, d]);
    this.queue = this.queue.filter((q) => want.has(q[0]));
  }
  _drop(a) { a.model.dispose?.(); a.model.group.removeFromParent(); a.bubble?.remove(); }
  _spawn([key, d]) {
    let a;
    if (key[0] === 'm') {
      const [id, lk] = d, m = createCharacter({ classId: MATES[id].cls, look: lk, seed: strHash(MATES[id].name) });
      m._weaponHidden = true; for (const w of m.weaponMeshes) w.visible = false;
      const p = this._spot() || { x: rand(-5, 5), z: rand(2, 8) };
      a = { key, kind: 'mate', id, model: m, x: p.x, z: p.z, r: rand(-3, 3), v: 0, wait: rand(0.5, 3), to: null, path: [], sp: { sol: 1.7, bawu: 1.3, yeoul: 1.35, geumeum: 1.55, ari: 1.6 }[id] || 1.5, height: m.height || 1.8 };
      m.inWorld = true;
    } else {
      const [look, name, i] = d, [coat, tack] = look.split('.'), m = createHorse(coat, Number(tack) || 1);
      a = { key, kind: 'horse', name, model: m, x: [-15.6, -11.2, -13.4, -8.6][i], z: [-12.7, -12.5, -10.2, -9.6][i], r: [Math.PI, Math.PI, -2.2, 1.9][i], v: 0, wait: rand(1, 5), height: 2.1 };
    }
    a.model.group.position.set(...this._at(a.x, a.z)); a.model.group.rotation.y = a.r + PLOT.rot;
    this.game.world.scene.add(a.model.group);
    this.actors.push(a);
  }
  _at(lx, lz) { const [x, z] = toWorld(lx, lz); return [x, groundAt(x, z), z]; }
  // 걸을 만한 빈자리
  _spot(room = false) {
    for (let k = 0; k < 20; k++) {
      const x = room ? rand(-6.6, 6.6) : rand(-15, 15), z = room ? rand(-14, -8) : rand(-3, 14);
      if (!room && x > KEEP.garden[0] - 0.4 && z > KEEP.garden[1] - 0.4 && z < KEEP.garden[3] + 0.4) continue;
      const p = pushOut([x, z], 0.5, this.boxes);
      if (Math.hypot(p[0] - x, p[1] - z) < 0.05 && !this.actors.some((o) => Math.hypot(o.x - x, o.z - z) < 1.2)) return { x, z };
    }
    return null;
  }
  _clear(x0, z0, x1, z1) { const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / 0.4); for (let i = 1; i < n; i++) { const x = x0 + ((x1 - x0) * i) / n, z = z0 + ((z1 - z0) * i) / n, p = pushOut([x, z], 0.34, this.boxes); if (Math.hypot(p[0] - x, p[1] - z) > 0.03) return false; } return true; }
  // 동료가 다음에 할 일: 앉을 자리를 찾아가거나, 물건 앞에 서거나, 거닌다
  _next(a) {
    const items = state.room.h.items, night = this.game.world.night > 0.6, here = inHouse(a.x, a.z);
    const seats = items.map((it, i) => [it, i]).filter(([it, i]) => FURN[it[0]].use === 'sit' && it[0] !== 'swing' && !(this.sit?.i === i) && !this.actors.some((o) => o.seat === i) && !(night && !inHouse(it[1], it[2])));
    let to = null, seat;
    if (seats.length && Math.random() < (night ? 0.8 : 0.45)) { const [it, i] = pick(seats), q = this._seat(it, 1); seat = i; to = { x: q.x, z: q.z, room: inHouse(it[1], it[2]), box: boxOf(it) }; }
    else { const room = night ? Math.random() < 0.8 : Math.random() < 0.25, p = this._spot(room); if (p) to = { ...p, room }; }
    if (!to) { a.wait = rand(2, 5); return; }
    a.path = [];
    if (here && !to.room) a.path.push([rand(-0.6, 0.6), HOUSE.z1 - 1], [0, HOUSE.step + 0.7]);
    if (!here && to.room) a.path.push([rand(-0.6, 0.6), HOUSE.step + 0.7], [0, HOUSE.z1 - 1]);
    // 걸터앉는 자리는 그 앞까지 걸어가서 앉는다
    if (to.box && !FURN[items[seat][0]].soft) { const b = to.box; a.path.push([b[0] + Math.sin(b[4]) * (b[3] + 0.5), b[1] + Math.cos(b[4]) * (b[3] + 0.5)]); } else a.path.push([to.x, to.z]);
    a.goal = seat; a.stuck = 0; a.to = a.path.shift();
  }
  _down(a, i) {
    const it = state.room.h.items[i];
    if (!it || this.sit?.i === i) { a.wait = 1; return; }
    const q = this._seat(it, 1), f = FURN[it[0]];
    a.seat = i; a.seatK = it[0]; a.x = q.x; a.z = q.z; a.r = q.r; a.v = 0;
    a.model.setSit({ h: f.sit, low: it[0] !== 'k_bawu' }); a.wait = rand(14, 34);
  }
  _rise(a) {
    if (a.seat === undefined) return;
    const it = state.room?.h.items[a.seat];
    a.seat = undefined; a.model.setSit(null); a.wait = rand(0.5, 2);
    if (it && !FURN[it[0]].soft) { const b = boxOf(it), p = pushOut([b[0] + Math.sin(b[4]) * (b[3] + 0.5), b[1] + Math.cos(b[4]) * (b[3] + 0.5)], 0.4, this.boxes); a.x = p[0]; a.z = p[1]; }
  }

  _line(a) { const night = this.game.world.night > 0.6; return night && Math.random() < 0.4 ? pick(NIGHT_OF[a.id] || NIGHT_SAY) : pick(SAY[a.id] || NIGHT_SAY); }
  _talk(a, txt) {
    a.bubble?.remove();
    const el = document.createElement('div');
    el.className = 'say'; el.textContent = txt;
    document.getElementById('plates').appendChild(el);
    a.bubble = el; a.sayT = 4;
  }

  // 첫 화면: 집은 멀리서 보이는 배경
  idle(dt, cam) { this.scene?.update(dt, cam, 'out'); }

  // ---------------------------------------------------------- 매 프레임
  update(dt) {
    const g = this.game, me = g.ents.me, S = this.scene;
    if (!S || !me) return;
    if ((this.bedT -= dt) <= 0) { this.bedT = 5; const h = this.view().h; if (h) S.setBeds(h.beds, serverNow()); }
    if ((this.newsT -= dt) <= 0) { this.newsT = 3; this._news(); }
    let view = 'out';
    if (state.room) {
      const [lx, lz] = toLocal(me.x, me.z);
      view = this.decor.on ? this.decor.view : inHouse(lx, lz) ? 'in' : 'yard';
      if (this.queue.length) { const q = this.queue.shift(); try { this._spawn(q); } catch (e) { console.error('집안 식구 만들기 실패', q[0], e); } }
      this._actors(dt, lx, lz);
    }
    this.indoor = view === 'in';
    const roof = this.indoor || g.inn.indoor;
    g.weather.roof = roof; g.world.lights.boost = this.indoor ? 0.42 : g.inn.indoor ? 0.5 : 1;
    g.world.cozy += ((roof ? 1 : 0) - g.world.cozy) * Math.min(1, dt * 5);
    // 그네: 발을 구르며 흔들린다. 사람도 발판을 따라 움직인다
    const s = this.sit;
    if (s) {
      s.t += dt;
      if (s.k === 'swing') {
        const k = Math.min(1, s.t / 5), ph = s.t * 1.75; s.a = Math.sin(ph) * 0.62 * k; s.sway = Math.sin(ph + 0.7) * k;
        const m = me.model.group, d = Math.sin(s.a) * -3;
        m.position.x += Math.sin(me.r) * d; m.position.z += Math.cos(me.r) * d; m.position.y += 3 * (1 - Math.cos(s.a)); m.rotation.x = s.a * 0.85;
        if (Math.floor(ph / Math.PI) !== s.beat) { s.beat = Math.floor(ph / Math.PI); if (k > 0.3) g.sfx.play('swingAir'); }
      }
    }
    S.update(dt, g.world.camera, view, s?.k === 'swing' ? { i: s.i, a: s.a } : null);
    this.decor.update(dt);
  }

  _actors(dt, px, pz) {
    const g = this.game, cam = g.world.camera;
    for (const a of this.actors) {
      const dMe = Math.hypot(a.x - px, a.z - pz);
      if (a.kind === 'horse') { if ((a.wait -= dt) <= 0) { const eat = Math.random() < 0.7; a.model.play(eat ? 'graze' : 'shake', eat ? 5 : 0.9); a.wait = rand(6, 14); } a.model.update(dt); }
      else {
        if (a.seat !== undefined) { if ((a.wait -= dt) <= 0) this._rise(a); }
        else if (a.to) {
          const dx = a.to[0] - a.x, dz = a.to[1] - a.z, d = Math.hypot(dx, dz), want = Math.atan2(dx, dz), off = angleDiff(want, a.r);
          a.r += off * (1 - Math.exp(-dt * 6));
          const hold = dMe < 1.1 && Math.abs(angleDiff(Math.atan2(px - a.x, pz - a.z), a.r)) < 1;
          a.v += ((hold ? 0 : a.sp * Math.max(0, Math.cos(off))) - a.v) * Math.min(1, dt * 6);
          const st = Math.min(d, a.v * dt), x0 = a.x, z0 = a.z, p = pushOut([a.x + Math.sin(a.r) * st, a.z + Math.cos(a.r) * st], 0.32, this.boxes);
          a.x = p[0]; a.z = p[1];
          a.stuck = Math.hypot(a.x - x0, a.z - z0) < st * 0.35 || hold ? a.stuck + dt : Math.max(0, a.stuck - dt);
          if (d < 0.3) { a.to = a.path.shift() || null; if (!a.to) { if (a.goal !== undefined) this._down(a, a.goal); else { a.wait = rand(4, 12); a.want = undefined; } a.goal = undefined; } }
          else if (a.stuck > 1.4) { a.to = null; a.path = []; a.goal = undefined; a.stuck = 0; a.wait = rand(0.3, 1.5); }
        } else {
          a.v *= Math.exp(-dt * 8);
          const w = dMe < 3.2 ? Math.atan2(px - a.x, pz - a.z) : a.want;
          if (w !== undefined) a.r += angleDiff(w, a.r) * (1 - Math.exp(-dt * 3));
          if ((a.wait -= dt) <= 0) this._next(a);
        }
        const [x, y, z] = this._at(a.x, a.z), m = a.model, off = dMe < 5 ? angleDiff(Math.atan2(px - a.x, pz - a.z), a.r) : 9;
        m.group.position.set(x, y, z); m.group.rotation.y = a.r + PLOT.rot;
        m.setMove(a.v > 0.15 ? Math.min(1, a.v / 6.5) : 0);
        m.lookYaw = Math.abs(off) < 1.7 ? off : 0;
        m.update(dt);
      }
      if (a.bubble) {
        if ((a.sayT -= dt) <= 0) { a.bubble.remove(); a.bubble = null; continue; }
        const [x, y, z] = this._at(a.x, a.z);
        _v.set(x, y + (a.seat !== undefined ? a.height * 0.72 : a.height) + 0.28, z).project(cam);
        if (this.decor.on) a.bubble.style.display = 'none'; else placeBubble(a.bubble, _v);
      }
    }
    if ((this.sayT -= dt) <= 0) {
      this.sayT = rand(9, 18);
      const near = this.actors.filter((a) => a.kind === 'mate' && !a.bubble && Math.hypot(a.x - px, a.z - pz) < 9);
      if (near.length && !this.decor.on) { const a = pick(near); this._talk(a, this._line(a)); }
    }
  }

  // 동료가 돌아오거나 작물이 다 자란 순간을 한 번씩 알린다
  _news() {
    const n = homeNews(), was = this.was;
    this.was = n;
    this.game.hud.refreshHomeDot(n);
    if (!was || state.run) return;
    if (n.jobs > was.jobs) events.emit('sys', { text: '일하러 간 동료가 돌아왔습니다. 메뉴의 ‘우리 집’에서 가져온 것을 받으세요.', kind: 'good' });
    if (n.ripe > was.ripe) events.emit('sys', { text: '텃밭의 작물이 다 자랐습니다.', kind: 'good' });
  }
}

// 주막 안: 들고 나기, 자리에 앉기, 한 상 차리기, 소문 듣기, 늘 앉아 있는 단골과 악사. 규칙은 서버(server/game/inn.js)에 있다
import { TAVERNS, SEATS, REGULARS, STAGE, INN, DISHES, INN_REST, innAt, innLocal, innWorld, seatOpen } from '@shared/tavern.js';
import { NPC_BY_ID } from '@shared/world.js';
import { angleDiff } from '@shared/noise.js';
import * as THREE from 'three';
import { createCharacter } from './models/character.js';
import { openInn } from './engine/scatter.js';
import { net } from './net.js';
import { state, events } from './state.js';
import { placeBubble } from './ui/bubble.js';

const CUSHION = 0.08, SIT_R = 1.35, KEEP = 44, CALL = 30;
const rand = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)];
const _v = new THREE.Vector3();
// 단골 넷과 악사의 생김새
const FOLK = {
  beomgol: ['peasant', 'trader', 'peasant2', 'lady', 'piper'], naru: ['angler', 'boatman', 'peasant3', 'lady', 'lady'], sanchae: ['smith', 'peasant', 'carpenter', 'groom', 'piper'],
  hin: ['elder', 'peasant2', 'groom', 'lady', 'lady'], reed: ['trader', 'angler', 'warrior', 'peasant3', 'piper'],
  susu: ['peasant2', 'ropeman', 'peasant3', 'trader', 'lady'], star: ['moonferry', 'peasant2', 'warrior', 'lady', 'piper'],
};
const CHAT = {
  all: ['캬, 이 맛에 산다니까.', '자네 한 잔 더 하겠나?', '주모, 여기 김치 좀 더 주시오!', '오늘 곡조가 참 좋구먼.', '집에는 언제 들어가려고 그러나.', '그 사람 아직도 외상 안 갚았다며?'],
  beomgol: ['올해 배추는 실하게 들었어.', '산군님이 내려왔다는 말, 자네도 들었나?', '장날에는 이 집 국밥이 동이 난다네.', '밭 매다 왔더니 허리가 끊어지겠어.'],
  naru: ['오늘은 물때가 영 안 맞더라고.', '그물이 찢어져서 하루를 공쳤지 뭐야.', '등대지기 말이, 먼바다에서 섬이 움직였다던데.', '회는 겨울에 먹어야 제맛이지.'],
  sanchae: ['굴 안쪽에서 또 이상한 소리가 났어.', '숯은 참나무로 구워야 오래가지.', '호랑이 발자국이 솥뚜껑만 하더라니까!', '망루에 올라가면 바다까지 보인다네.'],
  hin: ['눈이 처마까지 쌓인 해도 있었지.', '화덕 옆자리는 내 자리라네.', '발구가 뒤집혀서 장작을 다 쏟았어.', '이 추위에 여기까지 오다니, 자네도 대단하구먼.'],
  reed: ['바람벌 바람은 뼛속까지 스며.', '벼랑 아래로 내려가는 길은 조심하게.', '메밀꽃 필 때 다시 오게. 하얗게 뒤덮인다네.', '바람개비가 멈추는 날은 꼭 무슨 일이 난다네.'],
  susu: ['저녁상을 물리고 나니 또 저녁이라네.', '애들 재우기가 제일 힘들어. 해가 안 지니 원.', '범도 곶감 소리만 들으면 달아난다지 않나.', '올해 감은 유난히 달아. 십 년째 올해지만.', '그림자가 길어지면 집에 들어앉아야 해.'],
  star: ['어제 떨어진 별은 귤만 하더구먼.', '이 지붕? 우리 할아버지가 타던 배지.', '별다리 난간에는 기대지 말게. 손이 반짝여서 잠이 안 와.', '여울 물에 발을 담그면 옛일이 떠오른다네.', '동쪽 조각에서 또 종이 울렸어. 친 사람은 없는데.'],
};
const HUSH = ['귀 좀 대 보게.', '자네한테만 하는 얘기야.', '어디 가서 내가 그랬다고 하지 말게.', '소문이라는 게 말이야…', '아까 들은 얘긴데.'];
const HI = ['어, 처음 보는 얼굴이구먼.', '어서 오게. 자리 많네.', '밖이 춥지? 화로 옆으로 오게.', '칼 찬 손님이 오셨네.'];

export class Inn {
  constructor(game) {
    this.game = game; this.at = null; this.sit = null; this.folk = []; this.town = null; this.queue = []; this.sayT = 4; this.rumor = null;
    net.on('inn', (m) => this._on(m));
  }
  get indoor() { return !!this.at; }
  get scene() { return this.game.scatter?.inns; }

  // ---------------------------------------------------------- 서버가 알린 일
  _on(m) {
    const g = this.game;
    if (m.s === 'sit') this.seat(this._who(m.id), m.i, m.n, m.d);
    else if (m.s === 'up') this.rise(this._who(m.id));
    else if (m.s === 'dish') { this.scene?.dish(m.i, m.tb, true); this._serve(m.i); }
    else if (m.s === 'talk') {
      this.rumor = m.go ? { ...m.go } : null;
      // 가장 가까운 단골이 말해 준다
      const me = g.ents.me, a = this.folk.filter((o) => !o.play).sort((p, q) => Math.hypot(p.x - me.x, p.z - me.z) - Math.hypot(q.x - me.x, q.z - me.z))[0];
      if (a) { for (const o of this.folk) { o.bubble?.remove(); o.bubble = null; } this._say(a, pick(HUSH), 4); a.look = 7; }
      events.emit('inn', { text: m.text });
    }
  }
  _who(id) { return id === state.me?.id ? this.game.ents.me : this.game.ents.get(id); }
  _serve(i) {
    const id = TAVERNS[i].id, npc = this.game.ents.get('npc:tavern_' + id);
    npc?.model?.play?.('cheer', 1.2);
    if (this.at?.i === i) this.game.sfx.play('thok');
  }

  // 다른 사람이 눈에 들어올 때 이미 앉아 있던 자리(entities.js)
  seat(ent, i, n, dish = 0) {
    if (!ent?.model) return;
    const t = TAVERNS[i], [lx, lz, yaw] = SEATS[n], [x, z] = innWorld(t, lx, lz), g = this.game;
    if (ent.horse) g.riding.unmount(ent);
    ent.x = ent.tx = x; ent.z = ent.tz = z; ent.r = ent.tr = yaw + t.rot; ent.inn = { i, s: n };
    this._pose(ent);
    if (dish) this.scene?.dish(i, SEATS[n][3], true);
    if (ent.isMe) {
      this.sit = { i, s: n }; this.rumor = null; g.player.vx = g.player.vz = 0; g.player.attackHeld = false; g.player._itKey = null;
      g.sfx.play('thok'); events.emit('inn', {});
    }
  }
  _pose(ent) { ent.model.stop?.(); ent.model._stow?.(true); ent.model.setSit?.(ent.innSit = { h: CUSHION, low: true, eat: ent.id % 7 }); ent.sitModel = ent.model; }
  rise(ent) {
    if (!ent?.inn) return;
    ent.inn = null; ent.model?.setSit?.(null); ent.model?._stow?.(false);
    if (ent.isMe) { this.sit = null; this.rumor = null; this.game.player._itKey = null; events.emit('inn', {}); }
  }
  // 움직이거나 단추를 누르면 바로 일어난다
  stand() { if (!this.sit) return; this.rise(this.game.ents.me); net.send({ t: 'inn', a: 'up' }); }
  order() { net.send({ t: 'inn', a: 'order' }); }
  ask() { net.send({ t: 'inn', a: 'talk' }); }
  follow() { const r = this.rumor; if (!r) return; this.stand(); this.game.nav.toPoint(r.x, r.z, r.label); }

  taken(i, n) { for (const e of this.game.ents.map.values()) if (e.inn && e.inn.i === i && e.inn.s === n) return true; return false; }
  // 앉을 수 있는 가장 가까운 자리
  _near(ent) {
    const t = this.at; if (!t) return null;
    const [lx, lz] = innLocal(t, ent.x, ent.z), k = NPC_BY_ID['tavern_' + t.id];
    // 술청 앞에서 주모나 이야기꾼을 보고 있으면 말을 건다
    for (const q of [k, NPC_BY_ID['teller_' + t.id]]) if (q && Math.hypot(q.x - ent.x, q.z - ent.z) < (q === k ? 3.2 : 2.4) && Math.abs(angleDiff(Math.atan2(q.x - ent.x, q.z - ent.z), ent.r)) < 0.8) return null;
    let best = null, bd = SIT_R;
    SEATS.forEach(([x, z], s) => { const d = Math.hypot(x - lx, z - lz); if (d < bd && seatOpen(s) && !this.taken(t.i, s)) { bd = d; best = s; } });
    return best;
  }
  interact(ent) {
    if (this.sit) return { type: 'inn', key: 'up', act: 'up', label: '일어나기', icon: 'person' };
    if (!this.at || state.run) return null;
    const s = this._near(ent);
    return s === null ? null : { type: 'inn', key: s, act: 'sit', s, label: '앉기', icon: 'sit' };
  }
  act(it) {
    if (it.act === 'up') return this.stand();
    const g = this.game;
    if (g.player.busy() || g.player.dodge) return;
    g.riding.off(); g.nav.stop(); g.input.reset(); g.player.cancelChannel();
    net.send({ t: 'inn', a: 'sit', i: this.at.i, s: it.s });
  }

  // ---------------------------------------------------------- 단골과 악사
  _call(t) {
    this._clear(); this.town = t;
    const list = this.game.world.quality === 'low' ? [0, 2, 4] : [0, 1, 2, 3, 4];
    for (const k of list) this.queue.push(k);
  }
  _clear() { for (const a of this.folk) { a.model.group.removeFromParent(); a.model.dispose?.(); a.bubble?.remove(); } this.folk = []; this.queue = []; this.town = null; }
  _make(k) {
    const t = this.town, play = k === 4, [lx, lz, yaw] = play ? [STAGE[0], STAGE[1] + 0.02, 0] : SEATS[REGULARS[k]], [x, z] = innWorld(t, lx, lz);
    const model = createCharacter({ npcLook: FOLK[t.id][k], seed: k * 13 + t.i * 5 + 2 }), a = { model, play, x, z, r: yaw + t.rot, height: model.height || 1.75, look: 0, turn: rand(2, 6) };
    model.inWorld = true; model._stow?.(true); model.setSit({ h: play ? 0.28 : CUSHION, low: true, play, eat: play ? 0 : k * 1.7 + 0.4 });
    model.group.position.set(x, t.y + INN.floor, z); model.group.rotation.y = a.r;
    this.game.world.scene.add(model.group); this.folk.push(a);
  }
  _say(a, text, sec = 4) {
    a.bubble?.remove();
    const el = document.createElement('div');
    el.className = 'say'; el.textContent = text; document.getElementById('plates').appendChild(el);
    a.bubble = el; a.sayT = sec;
  }

  // ---------------------------------------------------------- 매 프레임
  update(dt) {
    const g = this.game, me = g.ents.me, S = this.scene;
    if (!me || !S) return;
    // 들고 나기
    const at = state.room || state.run ? null : innAt(me.x, me.z);
    if (at !== this.at) {
      const was = this.at; this.at = at;
      openInn(at ? at.i : -1); S.enter(at ? at.i : -1); g.music.solo(!!at, true); g.player._itKey = null;
      if (at && me.horse) g.riding.off();        // 말은 문밖에 둔다
      if (at && !was) { this.sayT = rand(1.5, 3); this.hi = !at.met; at.met = true; }
      if (!at && this.sit) this.stand();
      events.emit('inn', {});
    }
    // 앉은 사람들: 겉모습이 바뀌어 몸이 새로 만들어졌으면 다시 앉힌다
    for (const e of g.ents.map.values()) if (e.inn && e.model && e.sitModel !== e.model) this._pose(e);

    // 가까운 주막에만 사람을 둔다
    let near = null, nd = this.town ? KEEP : CALL;
    if (!state.run && !state.room) for (const t of TAVERNS) { const d = Math.hypot(me.x - t.x, me.z - t.z); if (d < nd) { nd = d; near = t; } }
    if (near !== this.town) { if (near) this._call(near); else this._clear(); }
    if (this.queue.length) try { this._make(this.queue.shift()); } catch (e) { console.error('단골 만들기 실패', e); }
    const cam = g.world.camera, cp = cam.position, dm = this.town ? Math.hypot(me.x - this.town.x, me.z - this.town.z) : 99;
    for (const a of this.folk) {
      a.model.group.visible = dm < 30 && !g.talking;
      if (!a.model.group.visible) { if (a.bubble) { a.bubble.remove(); a.bubble = null; } continue; }
      // 가까이 온 손님을 돌아보거나, 옆 사람을 본다
      const d = Math.hypot(me.x - a.x, me.z - a.z), off = angleDiff(Math.atan2(me.x - a.x, me.z - a.z), a.r);
      if ((a.turn -= dt) < 0) { a.turn = rand(3, 8); a.side = Math.random() < 0.5 ? rand(-0.8, 0.8) : 0; }
      a.look = Math.max(0, a.look - dt);
      a.model.lookYaw = !a.play && (d < 2.4 || a.look > 0) && Math.abs(off) < 1.8 ? off : a.play ? 0 : a.side || 0;
      a.model.update(dt);
      const ol = Math.hypot(cp.x - a.x, cp.z - a.z) < 24; if (ol !== a.ol) { a.ol = ol; a.model.setOutline?.(ol); }
      if (a.bubble) {
        if ((a.sayT -= dt) <= 0) { a.bubble.remove(); a.bubble = null; continue; }
        _v.set(a.x, a.model.group.position.y + a.height * 0.74 + 0.24, a.z).project(cam);
        placeBubble(a.bubble, _v);
      }
    }
    if (this.at && (this.sayT -= dt) <= 0) {
      this.sayT = rand(5, 10);
      const free = this.folk.filter((a) => !a.play && !a.bubble);
      if (free.length && !this.folk.some((a) => a.look > 0)) { this._say(pick(free), this.hi ? pick(HI) : pick(Math.random() < 0.6 ? CHAT[this.at.id] : CHAT.all)); this.hi = false; }
    }
    S.update(cam, me);
  }
  // 첫 화면: 멀리 보이는 배경
  idle(cam, x, z) { this.scene?.update(cam, { x, z }); }

  // 앉아 있을 때의 안내(hud.js)
  info() {
    const t = this.at, d = t && DISHES[t.id];
    return t && { name: t.name, dish: d, buff: d.what, rest: `${INN_REST.sec}초 앉아 있으면 몸이 풀려 ${INN_REST.min}분 동안 경험치 +${Math.round(INN_REST.xp * 100)}%`, line: '같은 상에 앉은 사람이 모두 먹습니다.' };
  }
}

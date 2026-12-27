// 마을 사람들과 짐승: 오가는 주민과 일하는 주민, 개, 닭. 화면을 채우는 역할만 하며(서버는 모른다) 가까운 마을에서만 움직인다.
import * as THREE from 'three';
import { TOWNS, NPCS } from '@shared/world.js';
import { innAt } from '@shared/tavern.js';
import { angleDiff } from '@shared/noise.js';
import { createCharacter } from './models/character.js';
import { createDog } from './models/monster.js';
import { monsterReady, warmMonsters } from './models/bank.js';
import { createHorse } from './models/horse.js';
import { Builder, baseMaterial, addOutline } from './models/util.js';
import { groundAt } from './engine/terrain.js';
import { canWalkStraight } from './pathfind.js';
import { state } from './state.js';
import { placeBubble } from './ui/bubble.js';

const COUNT = { low: 2, mid: 4, high: 6 };       // 마을마다 오가는 주민 수
const LOOKS = { beomgol: ['farmer', 'lady', 'villager_f', 'peasant2', 'lady', 'villager_f'], naru: ['lady', 'peasant3', 'villager_f', 'lady', 'boatman', 'villager_f'], sanchae: ['farmer', 'peasant2', 'villager_f', 'lady', 'farmer', 'lady'], hin: ['villager_f', 'farmer', 'lady', 'peasant3', 'villager_f', 'lady'], susu: ['peasant2', 'villager_f', 'farmer', 'lady', 'child', 'peasant3'], star: ['lady', 'moonferry', 'villager_f', 'child', 'peasant3', 'lady'] };
const SAY = {
  all: ['오늘은 바람이 좋구먼.', '요즘 밤길이 무서워.', '장날이 언제더라?', '젊은이, 밥은 먹고 다니나?'],
  beomgol: ['들판에 도깨비가 부쩍 늘었어.', '멧돼지가 또 밭을 헤집어 놨지 뭐야.', '언덕 위 산군님이 예전 같지 않으시대.', '비가 좀 와야 할 텐데.', '당산나무에 빌고 가게나.'],
  naru: ['오늘 고등어가 싱싱해!', '소금은 산채에 팔면 값이 좋다네.', '늪 쪽에서 큰 뱀을 봤대.', '배가 늦는구먼.'],
  hin: ['올해도 봄이 안 오려나.', '한솔 어르신 주름이 더 느셨어.', '산 위에서 북소리가 들렸어.', '더운샘 골 물이 요새 펄펄 끓는대.', '범꼬리 잡았다는 놈치고 멀쩡한 놈 없어.'],
  susu: ['해가 언제 지려나. 아니, 언제 뜨려나.', '감 하나 들고 가게. 범이 얼씬도 못 해.', '남쪽 뿔에 너구리가 떼로 왔다네.', '해바라기들이 고개를 돌렸어. 이런 일은 처음이야.', '저 섬에 걸린 게 등불인 줄 알았는데 해라지 뭔가.'],
  star: ['머리 조심하게. 별 떨어질 시간이야.', '배 밑에서 자는 맛을 뭍사람이 알까.', '별다리는 밤에 더 단단해진다네.', '북쪽 어둠이 조금 옅어진 것 같지 않나?', '소원등은 북동쪽 언덕에서 띄우는 게 제일 멀리 가.'],
  bloom: ['눈이 녹으니 마당이 이렇게 넓었구먼.', '냇물 소리를 얼마 만에 듣나!', '저기 꽃 핀 것 좀 보게.', '올해는 씨를 뿌릴 수 있겠어.', '자네 덕에 봄이 왔네.'],      // 봄을 되찾은 뒤의 흰여울
  sanchae: ['옥은 깊은 데서 나오지.', '여우고개는 해 지면 가지 말게.', '성터에서 갑옷 소리가 들린다니까.', '곡괭이가 또 부러졌어.'],
};
// 한자리에서 일하거나 쉬는 이들 [생김새, 동, 남, 보는 쪽, 하는 일, 높이]. 앞에서부터 품질에 따라 부른다. hoe 밭매기 split 장작 패기 mine 굴 앞 sweep 비질 warm 불 쬐기 net 그물 손질 rest 평상에서 쉬기
//   day 가 붙은 일은 해가 지면 접는다
const HANDS = { low: 2, mid: 4, high: 6 };
const DAY = new Set(['hoe', 'split', 'mine', 'sweep', 'net']);
const WORK = {
  beomgol: [['peasant', 33.6, 11.6, 0.35, 'hoe'], ['peasant2', ...on(-3.6, 5.6, 0.7, -0.55, 0.2), 0.7 + 1.9, 'rest', 0.61], ['lady', ...on(-3.6, 5.6, 0.7, 0.85, 0.5), 0.7 - 2.2, 'rest', 0.61], ['peasant3', -36.8, 5.4, 2.7, 'hoe'], ['villager_f', -10.6, 19.4, 0.5, 'sweep'], ['villager_f', 32.4, -28.6, -2.1, 'hoe']],
  naru: [['angler', ...on(20.6, 18.8, 0.9, -0.6, 0.95), 0.9 + Math.PI, 'net', 0.08], ['boatman', ...on(3.8, 7.2, 0.2, -0.55, 0.2), 0.2 + 1.9, 'rest', 0.61], ['peasant', ...on(3.8, 7.2, 0.2, 0.85, 0.5), 0.2 - 2.2, 'rest', 0.61], ['villager_f', ...on(-20.6, 13.4, 0.2, 0.5, 0.95), 0.2 + Math.PI, 'net', 0.08], ['peasant2', ...on(20.6, 18.8, 0.9, 1.1, 0.95), 0.9 + Math.PI, 'net', 0.08], ['villager_f', -8.4, -18.6, 0.4, 'sweep']],
  sanchae: [['carpenter', ...on(-31.4, 18.4, 0.5, 1.5, 1.52), 0.5 + Math.PI, 'split'], ['peasant3', 1.5, 6.3, Math.PI, 'warm'], ['smith', 32.2, -7.2, 1.3, 'mine'], ['peasant', ...on(-4.6, 2, 0.9, -0.55, 0.2), 0.9 + 1.9, 'rest', 0.61], ['groom', 3.7, 3.4, -1.3, 'warm'], ['carpenter', ...on(15.6, 27.4, -0.6, 1.5, 1.52), -0.6 + Math.PI, 'split']],
  hin: [['villager_f', 6.4, -14.4, -0.5, 'sweep'], ['groom', 0, 3.4, Math.PI, 'warm'], ['peasant2', -2.2, 0.3, 1.3, 'warm'], ['elder', ...on(-6.6, -6.4, 0.7, -0.55, 0.2), 0.7 + 1.9, 'rest', 0.61], ['peasant3', ...on(-6.6, -6.4, 0.7, 0.85, 0.5), 0.7 - 2.2, 'rest', 0.61], ['peasant', -19.4, -17.6, 0.8, 'sweep']],
  susu: [['peasant', 9.4, 37.6, 0.1, 'hoe'], ['villager_f', -5.6, -12.2, 0.1, 'warm'], ['peasant2', ...on(6.4, 9.4, 0.4, -0.55, 0.2), 0.4 + 1.9, 'rest', 0.61], ['peasant3', ...on(6.4, 9.4, 0.4, 0.85, 0.5), 0.4 - 2.2, 'rest', 0.61], ['villager_f', -19, -9.4, 0.7, 'sweep'], ['peasant', 18.6, 36.4, 0.4, 'hoe']],
  star: [['groom', 0, 2.4, Math.PI, 'warm'], ['peasant2', -2.2, -0.4, 1.4, 'warm'], ['elder', ...on(4.6, -5.4, 0.6, -0.55, 0.2), 0.6 + 1.9, 'rest', 0.61], ['villager_f', -12.8, 9, 0.8, 'sweep'], ['peasant3', ...on(4.6, -5.4, 0.6, 0.85, 0.5), 0.6 - 2.2, 'rest', 0.61]],
};
function on(x, z, r, lx, lz) { const c = Math.cos(r), s = Math.sin(r); return [x + lx * c + lz * s, z - lx * s + lz * c]; }        // 살림(town.js 의 DECOR)에서 lx, lz 만큼 떨어진 자리
const BUSY = {
  hoe: ['어이구, 허리야.', '잡초는 뽑아도 뽑아도 끝이 없어.', '이 고랑만 매고 쉬어야지.'], split: ['겨울 나려면 아직 멀었어.', '나뭇결을 보고 쳐야 한 번에 쪼개진다네.', '어, 거기 서 있으면 위험하네!'],
  mine: ['이 돌은 옥이 아니구먼.', '굴 안은 한여름에도 서늘하다네.', '조금만 더 파면 나올 것 같은데.'], sweep: ['쓸고 돌아서면 또 한가득이네.', '발에 흙 좀 털고 다니게.', '깨끗하니 좋지 않은가.'],
  warm: ['불 좀 쬐고 가게.', '손끝이 다 얼었네.', '이럴 땐 고구마라도 구워야 하는데.'], net: ['그물코 하나 놓치면 고기 열 마리 놓치는 게야.', '큰 놈이 들었다가 다 찢어 놨지 뭔가.', '눈이 침침해서 원.'], rest: ['바람 한번 시원하다.', '여기 앉아서 좀 쉬다 가게.', '점심은 뭘 먹는다?'],
};
const STALL = { x: 21, z: 176, r: -Math.PI / 2, slots: [[2.73, -0.25, 'gureong', 1], [-2.73, -0.25, 'gonggol', 2]] };      // 마구간에 매인 말(world.js 의 마구간 자리)
const NIGHT = ['어서 들어가야지.', '등불이 있어 다행이야.', '이 시간에 어딜 가나?'];

let henParts = null;
function henGeometry(color, comb) {
  const B = new Builder();
  const light = new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.35);
  B.orb(0.15, color, { scale: [0.82, 0.86, 1.15], pos: [0, 0.23, 0], color2: light });
  B.orb(0.1, light, { scale: [0.8, 1.1, 0.8], pos: [0, 0.31, 0.12] }, 10, 8);
  for (const sx of [1, -1]) B.orb(0.1, color, { scale: [0.3, 0.7, 1.1], pos: [sx * 0.12, 0.24, -0.02] }, 8, 6);
  for (const [a, k] of [[0.5, 1], [0.85, 0.9], [1.2, 0.75]]) B.orb(0.07, a > 1 ? light : color, { scale: [0.35, 0.6, 1.5 * k], pos: [0, 0.27 + Math.sin(a) * 0.09, -0.15 - Math.cos(a) * 0.07], rot: [a, 0, 0] }, 8, 6);
  for (const sx of [1, -1]) { B.tube([sx * 0.045, 0.13, 0.01], [sx * 0.05, 0.01, 0.02], 0.009, 0.007, 5, '#e8a030'); B.box(0.045, 0.012, 0.07, '#e8a030', { pos: [sx * 0.05, 0.008, 0.035] }); }
  const body = B.build();
  // 머리(목이 원점)
  B.orb(0.058, light, { pos: [0, 0.07, 0.03] }, 10, 8);
  B.cone(0.02, 0.05, 6, '#f0a828', { pos: [0, 0.066, 0.098], rot: [Math.PI / 2, 0, 0] });
  for (const [z, r] of [[0.055, 0.017], [0.03, 0.022], [0.004, 0.018]]) B.orb(r, comb, { pos: [0, 0.128, z], scale: [0.5, 1, 1] }, 6, 5);
  B.orb(0.016, comb, { pos: [0, 0.035, 0.085], scale: [0.6, 1.2, 0.7] }, 6, 5);
  for (const sx of [1, -1]) B.orb(0.01, '#1c1418', { pos: [sx * 0.045, 0.082, 0.062] }, 6, 5);
  return { body, head: B.build() };
}
export function createHen(i) {
  if (!henParts) henParts = [henGeometry('#c9793a', '#e03c32'), henGeometry('#f4eee0', '#e03c32'), henGeometry('#5a4238', '#d8342c')];
  const p = henParts[i % henParts.length];
  const group = new THREE.Group(), body = new THREE.Mesh(p.body, baseMaterial()), head = new THREE.Mesh(p.head, baseMaterial());
  head.position.set(0, 0.36, 0.17);
  addOutline(body); addOutline(head);
  body.castShadow = true;
  group.add(body, head);
  return { group, head, height: 0.6 };
}

const rand = (a, b) => a + Math.random() * (b - a);
const _v = new THREE.Vector3();

export class TownLife {
  constructor(game) {
    this.game = game; this.scene = game.world.scene;
    this.town = null; this.list = []; this.sayT = 3; this.queue = [];
  }

  _leave() {
    for (const a of this.list) { this.scene.remove(a.group); a.model?.dispose?.(); a.bubble?.remove(); }
    this.list = []; this.queue = []; this.late = null; this.town = null;
  }

  _enter(t) {
    this.town = t;
    const n = COUNT[this.quality = this.game.world.quality] ?? 4;
    // 한 번에 다 만들면 화면이 멈칫하므로 한 프레임에 하나씩
    for (let i = 0; i < n; i++) this.queue.push(['man', LOOKS[t.id][i], i]);
    this.queue.push(['dog', t.id === 'sanchae' || t.id === 'hin' ? 'white' : 'yellow', 0]);
    const hens = t.id === 'sanchae' || t.id === 'hin' ? 0 : n > 2 ? 5 : 3;
    this.coop = hens ? this._spot(t.x, t.z, t.r * 0.35, t.r * 0.7) : null;
    for (let i = 0; i < hens; i++) this.queue.push(['hen', '', i]);
    WORK[t.id].slice(0, HANDS[this.quality] ?? 4).forEach((w, i) => { if (this.game.world.night < 0.6 || !DAY.has(w[4])) this.queue.push(['work', w, i]); });
    if (t.id === 'beomgol') STALL.slots.forEach((_, i) => this.queue.push(['horse', '', i]));
  }

  _spot(x, z, r0, r1) {
    for (let k = 0; k < 14; k++) {
      const a = rand(0, Math.PI * 2), d = rand(r0, r1), px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d;
      if (Math.hypot(px - this.town.x, pz - this.town.z) < this.town.r * 0.85 && this._free(px, pz) && canWalkStraight(px, pz, px + 1.2, pz)) return { x: px, z: pz };
    }
    return null;
  }
  _free(x, z) { return !innAt(x, z) && !NPCS.some((n) => Math.abs(n.x - x) < 2.6 && Math.abs(n.z - z) < 2.6) && this._out(x, z); }
  // 다른 이와 겹치지 않는가
  _out(x, z) { return !this.list.some((o) => o.kind !== 'hen' && Math.hypot(o.x - x, o.z - z) < 1.3); }

  _make([kind, look, i]) {
    // 개의 모양은 뒤에서 빚는다. 덜 되었으면 차례를 미룬다
    if (kind === 'dog' && !monsterReady('dog:' + look)) { warmMonsters(['dog:' + look]); this.late = [kind, look, i]; return; }
    if (kind === 'work') {
      const [npc, dx, dz, r, job, h] = look, m = createCharacter({ npcLook: npc, seed: i * 11 + 5 }), x = this.town.x + dx, z = this.town.z + dz;
      const a = { kind, job, model: m, group: m.group, x, z, r, height: (m.height || 1.75) * (h ? 0.74 : 1), wait: i * 0.7, t: 0 };
      m.inWorld = true; m._stow?.(true);
      if (h) m.setSit({ h, low: true, ...(job === 'net' ? { work: i * 2 + 1 } : { eat: i * 1.7 + 0.4 }) });
      a.group.position.set(x, groundAt(x, z), z); a.group.rotation.y = r;
      this.scene.add(a.group); this.list.push(a);
      return;
    }
    if (kind === 'horse') {
      const [lx, lz, coat, tack] = STALL.slots[i], s = Math.sin(STALL.r), c = Math.cos(STALL.r), m = createHorse(coat, tack);
      const a = { kind, model: m, group: m.group, x: STALL.x + lx * c + lz * s, z: STALL.z - lx * s + lz * c, r: STALL.r, height: 2, wait: 1 + i * 2 };
      a.group.position.set(a.x, groundAt(a.x, a.z) + 0.14, a.z); a.group.rotation.y = a.r;
      this.scene.add(a.group); this.list.push(a);
      return;
    }
    const base = kind === 'hen' ? this.coop && this._spot(this.coop.x, this.coop.z, 0, 4) : this._spot(this.town.x, this.town.z, 4, this.town.r * 0.75);
    if (!base) return;
    const a = { kind, x: base.x, z: base.z, r: rand(-3, 3), wait: rand(0.5, 5), to: null, t: rand(0, 9), v: 0 };
    if (kind === 'hen') { const h = createHen(i); a.group = h.group; a.head = h.head; a.height = h.height; a.sp = 0.9; a.span = 3; }
    else {
      a.model = kind === 'dog' ? createDog(look) : createCharacter({ npcLook: look, seed: i * 7 + 3 });
      a.model.inWorld = true;
      a.group = a.model.group; a.height = a.model.height || 1.8;
      a.sp = kind === 'dog' ? 2.6 : rand(1.25, 1.65); a.span = kind === 'dog' ? 12 : 22;
    }
    a.group.rotation.y = a.r;
    a.group.position.set(a.x, groundAt(a.x, a.z), a.z);
    this.scene.add(a.group);
    this.list.push(a);
  }

  update(dt, camera) {
    const me = state.me, cam = camera.position;
    const px = me ? me.x : cam.x, pz = me ? me.z : cam.z;
    // 가까운 마을이 바뀌면 새로 채운다
    let near = null;
    for (const t of TOWNS) if (Math.hypot(px - t.x, pz - t.z) < t.r + (this.town === t ? 60 : 40)) near = t;
    if (near !== this.town || (near && this.quality !== this.game.world.quality)) { this._leave(); if (near) this._enter(near); }
    if (!this.town) return;
    if (this.late && monsterReady('dog:' + this.late[1])) { this.queue.push(this.late); this.late = null; }
    if (this.queue.length) { try { this._make(this.queue.shift()); } catch (e) { console.error('주민 만들기 실패', e); } }
    if (this.game.saving) return;

    for (const a of this.list) {
      a.t += dt;
      if (a.scareT > 0 && (a.scareT -= dt) <= 0 && a.base) a.sp = a.base;
      const dMe = Math.hypot(a.x - px, a.z - pz);
      a.group.visible = dMe < 62 && !a.off;
      if (a.kind === 'work') { this._labor(a, dt, me, px, pz, dMe, cam); continue; }
      if (a.kind === 'horse') {        // 마구간의 말: 이따금 여물을 먹거나 고개를 턴다
        if (!a.group.visible) continue;
        if ((a.wait -= dt) <= 0) { const eat = Math.random() < 0.55; a.model.play(eat ? 'graze' : 'shake', eat ? 5 : 0.9); a.wait = rand(6, 13); }
        a.model.update(dt);
        const ol = Math.hypot(cam.x - a.x, cam.z - a.z) < 30;
        if (ol !== a.ol) { a.ol = ol; a.model.setOutline?.(ol); }
        continue;
      }
      if (a.to) {
        const dx = a.to.x - a.x, dz = a.to.z - a.z, d = Math.hypot(dx, dz);
        const want = Math.atan2(dx, dz), off = angleDiff(want, a.r);
        a.r += off * (1 - Math.exp(-dt * 6));
        // 앞을 막아선 플레이어가 있으면 잠시 기다린다
        const blocked = a.kind === 'man' && me && dMe < 1.4 && Math.abs(angleDiff(Math.atan2(px - a.x, pz - a.z), a.r)) < 1;
        a.v += ((blocked ? 0 : a.sp * Math.max(0, Math.cos(off))) - a.v) * Math.min(1, dt * 6);
        const step = Math.min(d, a.v * dt);
        a.x += Math.sin(want) * step; a.z += Math.cos(want) * step;
        a.stuck = blocked ? (a.stuck || 0) + dt : 0;
        if (d < 0.25 || a.stuck > 4) { a.to = null; a.stuck = 0; a.wait = a.kind === 'man' ? rand(3, 11) : a.kind === 'dog' ? rand(2, 8) : rand(1, 6); }
      } else {
        a.v *= Math.exp(-dt * 8);
        // 닭은 다가오면 달아난다
        if (a.kind === 'hen' && dMe < 1.8) { a.wait = 0; a.flee = 1; }
        if ((a.wait -= dt) <= 0) this._goal(a, px, pz);
        else if (a.kind === 'man' && dMe < 4) a.r += angleDiff(Math.atan2(px - a.x, pz - a.z), a.r) * (1 - Math.exp(-dt * 3));
      }
      if (!a.group.visible) continue;
      const y = groundAt(a.x, a.z);
      if (a.kind === 'hen') {
        const k = Math.min(1, a.v / 0.8), hop = Math.abs(Math.sin(a.t * 13)) * 0.03 * k;
        a.group.position.set(a.x, y + hop, a.z);
        a.group.rotation.set(0, a.r, Math.sin(a.t * 13) * 0.09 * k);
        // 쪼기: 서 있을 때 이따금 고개를 땅까지 숙인다
        const c = a.t % 3.2, peck = k < 0.2 && c < 1.3 ? Math.sin((c / 1.3) * Math.PI) * (0.82 + 0.18 * Math.cos(c * 26)) : 0;
        a.head.rotation.x = peck * 1.9; a.head.position.set(0, 0.36 - peck * 0.1, 0.17 + peck * 0.09 + Math.sin(a.t * 26) * 0.012 * k);
      } else {
        a.group.position.set(a.x, y, a.z);
        a.group.rotation.y = a.r;
        a.model.setMove(a.v > 0.15 ? 1 : 0);
        if (a.kind === 'man') {
          const off = me && dMe < 4.5 ? angleDiff(Math.atan2(px - a.x, pz - a.z), a.r) : 9;      // 지나가는 이를 눈으로 좇는다
          a.model.lookYaw = Math.abs(off) < 1.7 ? off : 0;
        }
        a.model.update(dt);
        const ol = Math.hypot(cam.x - a.x, cam.z - a.z) < (this.quality === 'high' ? 40 : 26);
        if (ol !== a.ol) { a.ol = ol; a.model.setOutline?.(ol); }
      }
    }
    this._talk(dt, me, camera);
  }

  // 범이 나타났다: 곁의 사람은 달아나며 소리치고, 개와 닭도 흩어진다
  scare(x, z, rad, lines) {
    for (const a of this.list) {
      if (a.kind === 'horse' || Math.hypot(a.x - x, a.z - z) > rad * (a.kind === 'man' ? 1.15 : 0.9)) continue;
      const again = a.scareT > 0; a.scareT = 5;
      if (a.kind === 'work') { if (!again) { a.model.play('e_wow', 1.4); a.wait = 3; this._cry(a, lines); } continue; }
      if (again && a.to) continue;
      const ang = Math.atan2(a.x - x, a.z - z), home = a.kind === 'hen' ? 60 : this.town.r * 0.95;
      a.base ??= a.sp;
      for (let k = 0; k < 9; k++) {
        const t = ang + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.42, d = a.kind === 'hen' ? rand(4, 6) : rand(9, 14), px = a.x + Math.sin(t) * d, pz = a.z + Math.cos(t) * d;
        if (Math.hypot(px - this.town.x, pz - this.town.z) > home || innAt(px, pz) || !canWalkStraight(a.x, a.z, px, pz)) continue;
        a.to = { x: px, z: pz }; a.sp = a.kind === 'hen' ? 3 : a.kind === 'dog' ? 5.4 : rand(4.2, 5); a.flee = 0; break;
      }
      if (a.kind === 'man' && !again) { if (!a.to) a.model.play('e_wow', 1.4); this._cry(a, lines); }
    }
  }
  // 산신으로 모시는 마을: 지나가던 이가 멈추어 고개를 숙인다
  greet(x, z, rad, lines) { for (const a of this.list) { if (a.kind !== 'man' || a.bowT > performance.now() || Math.hypot(a.x - x, a.z - z) > rad) continue; a.bowT = performance.now() + 26000; a.to = null; a.wait = 3.4; a.r = Math.atan2(x - a.x, z - a.z); a.model.play('e_bow', 1.8); this._cry(a, lines); } }
  _cry(a, lines) { if (!this.speaker || !this.crying || this.speakT < 2.6) { this.tell(a, lines[Math.floor(Math.random() * lines.length)]); this.speakT = 3.2; this.crying = true; } }

  // 일하는 이: 한참 일하고 잠깐 허리를 편다. 밤이 되면 보이지 않을 때 일을 접는다
  _labor(a, dt, me, px, pz, dMe, cam) {
    if (dMe > 34 && DAY.has(a.job)) a.off = this.game.world.night > 0.6;
    if (!a.group.visible) return;
    const m = a.model, sat = !!m.sit;
    if (!sat && (a.wait -= dt) <= 0) { const d = a.job === 'warm' ? rand(9, 14) : a.job === 'sweep' ? rand(7, 11) : 0.9 * Math.round(rand(6, 11)); m.play(a.job, d); a.wait = d + rand(1.6, 4); }
    const off = me && dMe < 3.6 ? angleDiff(Math.atan2(px - a.x, pz - a.z), a.r) : 9;
    m.lookYaw = Math.abs(off) < 1.7 && (sat || !m.action) ? off : 0;
    m.update(dt);
    const ol = Math.hypot(cam.x - a.x, cam.z - a.z) < (this.quality === 'high' ? 40 : 26);
    if (ol !== a.ol) { a.ol = ol; m.setOutline?.(ol); }
  }

  _goal(a, px, pz) {
    for (let k = 0; k < 5; k++) {
      const flee = a.flee && k < 4, ang = flee ? Math.atan2(a.x - px, a.z - pz) + rand(-0.7, 0.7) : rand(0, Math.PI * 2);
      const d = flee ? rand(1.5, 2.8) : rand(a.span * 0.25, a.span);
      const x = a.x + Math.sin(ang) * d, z = a.z + Math.cos(ang) * d;
      const home = a.kind === 'hen' ? this.coop : this.town;
      if (Math.hypot(x - home.x, z - home.z) > (a.kind === 'hen' ? 7 : this.town.r * 0.82)) continue;
      if (a.kind !== 'hen' && !this._free(x, z)) continue;
      if (!canWalkStraight(a.x, a.z, x, z)) continue;
      a.to = { x, z }; a.flee = 0; a.sp = a.kind === 'hen' ? (flee ? 2.4 : 0.8) : a.sp;
      return;
    }
    a.flee = 0; a.wait = rand(0.6, 2);
  }

  // 가까이 있는 주민이 이따금 한마디 한다
  _talk(dt, me, camera) {
    if (this.speaker) {
      const a = this.speaker, el = a.bubble;
      if ((this.speakT -= dt) <= 0 || !this.list.includes(a) || !a.group.visible || !me) { el.remove(); a.bubble = null; this.speaker = null; this.sayT = rand(7, 16); return; }
      _v.set(a.x, a.group.position.y + a.height + 0.25, a.z).project(camera);
      placeBubble(el, _v);
      return;
    }
    if (!me || (this.sayT -= dt) > 0) return;
    this.sayT = 1.5;
    const who = this.list.filter((a) => (a.kind === 'man' || a.kind === 'work') && a.group.visible && Math.hypot(a.x - me.x, a.z - me.z) < 9);
    if (!who.length) return;
    const a = who[Math.floor(Math.random() * who.length)];
    const pool = a.job && Math.random() < 0.7 ? BUSY[a.job] : this.game.world.night > 0.6 ? NIGHT : Math.random() < 0.6 ? SAY[this.town.id === 'hin' && this.game.spring ? 'bloom' : this.town.id] : SAY.all;
    this.tell(a, pool[Math.floor(Math.random() * pool.length)]);
    if (a.kind === 'man') a.model.gesture?.(1.9);
  }
  tell(a, text) {
    if (this.speaker) { this.speaker.bubble?.remove(); this.speaker.bubble = null; }
    const el = document.createElement('div');
    el.className = 'say'; el.textContent = text;
    document.getElementById('plates').appendChild(el);
    a.bubble = el; this.speaker = a; this.speakT = 4.2; this.crying = false;
    if (!a.job) a.wait = Math.max(a.wait, 4);
  }
  // 말을 알아듣는 사람들(emotes.js)
  people() { return this.list.filter((a) => (a.kind === 'man' || a.kind === 'work') && a.group.visible); }
}

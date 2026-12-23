// 마을 사람들과 짐승: 오가는 주민, 개, 닭. 화면을 채우는 역할만 하며(서버는 모른다) 가까운 마을에서만 움직인다.
import * as THREE from 'three';
import { TOWNS, NPCS } from '@shared/world.js';
import { angleDiff } from '@shared/noise.js';
import { createCharacter } from './models/character.js';
import { createDog } from './models/monster.js';
import { monsterReady, warmMonsters } from './models/bank.js';
import { createHorse } from './models/horse.js';
import { Builder, baseMaterial, addOutline } from './models/util.js';
import { groundAt } from './engine/terrain.js';
import { canWalkStraight } from './pathfind.js';
import { state } from './state.js';

const COUNT = { low: 2, mid: 4, high: 6 };       // 마을마다 오가는 주민 수
const LOOKS = { beomgol: ['farmer', 'lady', 'villager_f', 'farmer', 'lady', 'villager_f'], naru: ['lady', 'farmer', 'villager_f', 'lady', 'farmer', 'villager_f'], sanchae: ['farmer', 'farmer', 'villager_f', 'lady', 'farmer', 'lady'], hin: ['villager_f', 'farmer', 'lady', 'farmer', 'villager_f', 'lady'] };
const SAY = {
  all: ['오늘은 바람이 좋구먼.', '요즘 밤길이 무서워.', '장날이 언제더라?', '젊은이, 밥은 먹고 다니나?'],
  beomgol: ['들판에 도깨비가 부쩍 늘었어.', '멧돼지가 또 밭을 헤집어 놨지 뭐야.', '언덕 위 산군님이 예전 같지 않으시대.', '비가 좀 와야 할 텐데.', '당산나무에 빌고 가게나.'],
  naru: ['오늘 고등어가 싱싱해!', '소금은 산채에 팔면 값이 좋다네.', '늪 쪽에서 큰 뱀을 봤대.', '배가 늦는구먼.'],
  hin: ['올해도 봄이 안 오려나.', '한솔 어르신 주름이 더 느셨어.', '산 위에서 북소리가 들렸어.', '더운샘 골 물이 요새 펄펄 끓는대.', '범꼬리 잡았다는 놈치고 멀쩡한 놈 없어.'],
  bloom: ['눈이 녹으니 마당이 이렇게 넓었구먼.', '냇물 소리를 얼마 만에 듣나!', '저기 꽃 핀 것 좀 보게.', '올해는 씨를 뿌릴 수 있겠어.', '자네 덕에 봄이 왔네.'],      // 봄을 되찾은 뒤의 흰여울
  sanchae: ['옥은 깊은 데서 나오지.', '여우고개는 해 지면 가지 말게.', '성터에서 갑옷 소리가 들린다니까.', '곡괭이가 또 부러졌어.'],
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
function createHen(i) {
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
    if (t.id === 'beomgol') STALL.slots.forEach((_, i) => this.queue.push(['horse', '', i]));
  }

  _spot(x, z, r0, r1) {
    for (let k = 0; k < 14; k++) {
      const a = rand(0, Math.PI * 2), d = rand(r0, r1), px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d;
      if (Math.hypot(px - this.town.x, pz - this.town.z) < this.town.r * 0.85 && this._free(px, pz) && canWalkStraight(px, pz, px + 1.2, pz)) return { x: px, z: pz };
    }
    return null;
  }
  _free(x, z) { return !NPCS.some((n) => Math.abs(n.x - x) < 2.6 && Math.abs(n.z - z) < 2.6) && this._out(x, z); }
  // 다른 이와 겹치지 않는가
  _out(x, z) { return !this.list.some((o) => o.kind !== 'hen' && Math.hypot(o.x - x, o.z - z) < 1.3); }

  _make([kind, look, i]) {
    // 개의 모양은 뒤에서 빚는다. 덜 되었으면 차례를 미룬다
    if (kind === 'dog' && !monsterReady('dog:' + look)) { warmMonsters(['dog:' + look]); this.late = [kind, look, i]; return; }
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
      const dMe = Math.hypot(a.x - px, a.z - pz);
      a.group.visible = dMe < 62;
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
      const on = _v.z < 1 && Math.abs(_v.x) < 0.98 && Math.abs(_v.y) < 0.95;
      el.style.display = on ? '' : 'none';
      if (on) el.style.transform = `translate(${((_v.x * 0.5 + 0.5) * innerWidth).toFixed(1)}px, ${((-_v.y * 0.5 + 0.5) * innerHeight).toFixed(1)}px) translate(-50%, -100%)`;
      return;
    }
    if (!me || (this.sayT -= dt) > 0) return;
    this.sayT = 1.5;
    const who = this.list.filter((a) => a.kind === 'man' && a.group.visible && Math.hypot(a.x - me.x, a.z - me.z) < 9);
    if (!who.length) return;
    const a = who[Math.floor(Math.random() * who.length)];
    const pool = this.game.world.night > 0.6 ? NIGHT : Math.random() < 0.6 ? SAY[this.town.id === 'hin' && this.game.spring ? 'bloom' : this.town.id] : SAY.all;
    const el = document.createElement('div');
    el.className = 'say'; el.textContent = pool[Math.floor(Math.random() * pool.length)];
    document.getElementById('plates').appendChild(el);
    a.bubble = el; this.speaker = a; this.speakT = 4.2;
    a.model.gesture?.(1.9);
  }
}

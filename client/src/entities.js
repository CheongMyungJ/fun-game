// 엔티티 관리: 플레이어, 몬스터, 채집지, NPC. 보간·애니메이션·이름표.
import * as THREE from 'three';
import { createCharacter } from './models/character.js';
import { createMonster } from './models/monster.js';
import { createNode } from './models/nature.js';
import { MONSTERS } from '@shared/monsters.js';
import { CLASSES } from '@shared/classes.js';
import { NPCS, NODE_TYPES } from '@shared/world.js';
import { QUESTS } from '@shared/quests.js';
import { ST_DEAD, ST_STEALTH, ST_STUN } from '@shared/protocol.js';
import { RUN_SPEED } from '@shared/constants.js';
import { angleDiff, clamp } from '@shared/noise.js';
import { groundAt } from './engine/terrain.js';
import { state, countItem } from './state.js';

const _v = new THREE.Vector3();
const ROLE_ICON = { quest: '', shop: '🛒', cook: '🍲', forge: '⚒️', trade: '⚖️', fish: '🎣' };

function strHash(s) { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }

export class Entities {
  constructor(game) {
    this.game = game;
    this.scene = game.world.scene;
    this.map = new Map();
    this.npcs = [];
    this.me = null;
    this.clock = 0;
    this.platesEl = document.createElement('div');
    this.platesEl.id = 'plates';
    game.uiRoot.appendChild(this.platesEl);
    this.onPlateTap = null;   // (ent)
  }

  // ---------------------------------------------------------- 생성/제거
  _base(id, kind) {
    return {
      id, kind, x: 0, y: 0, z: 0, r: 0, tx: 0, tz: 0, tr: 0, m: 0, hp: 1, mhp: 1, st: 0, dead: false,
      model: null, group: null, plate: null, height: 1.8, radius: 0.5, timeline: [], name: '', lv: 0,
      showHpUntil: 0, windupUntil: 0, removeAt: 0, lastX: 0, lastZ: 0,
    };
  }

  _attach(ent, model) {
    ent.model = model;
    ent.group = model.group;
    ent.height = model.height || ent.height;
    ent.y = Math.max(groundAt(ent.x, ent.z), -0.9);
    ent.group.position.set(ent.x, ent.y, ent.z);
    ent.group.rotation.y = ent.r;
    this.scene.add(ent.group);
  }

  spawnNpcs() {
    for (const n of NPCS) {
      const ent = this._base('npc:' + n.id, 'npc');
      ent.npc = n; ent.name = n.name; ent.x = ent.tx = n.x; ent.z = ent.tz = n.z; ent.r = ent.tr = n.r;
      try { this._attach(ent, createCharacter({ classId: 'swordsman', npcLook: n.look, seed: strHash(n.id) })); } catch (e) { console.error('NPC 모델 실패', n.id, e); continue; }
      ent.plate = this._plate('p-npc', `<div class="pl-mark"></div><div class="pl-title">${n.title}</div><div class="pl-name">${n.name}</div>`);
      ent.plate.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (this.onPlateTap) this.onPlateTap(ent); });
      this.map.set(ent.id, ent);
      this.npcs.push(ent);
    }
    this.refreshNpcMarkers();
  }

  addMe(me) {
    const ent = this._base(me.id, 'p');
    ent.isMe = true; ent.name = me.name; ent.classId = me.classId; ent.lv = me.lv;
    ent.x = ent.tx = me.x; ent.z = ent.tz = me.z; ent.r = ent.tr = me.r || 0;
    ent.hp = me.hp; ent.mhp = me.mhp;
    const wt = weaponTier(state.eq?.weapon);
    this._attach(ent, createCharacter({ classId: me.classId, weaponTier: wt, seed: strHash(me.name) }));
    ent.plate = this._plate('p-me', `<div class="pl-name">${esc(me.name)}</div>`);
    this.map.set(ent.id, ent);
    this.me = ent;
    if (me.dead) { ent.dead = true; ent.model.setDead(true); }
    return ent;
  }

  enter(e) {
    if (this.map.has(e.id)) this.leave(e.id);
    const ent = this._base(e.id, e.k);
    ent.x = ent.tx = e.x; ent.z = ent.tz = e.z; ent.r = ent.tr = e.r || 0;
    ent.hp = e.hp ?? 1; ent.mhp = e.mhp ?? 1; ent.st = e.st || 0;
    try {
      if (e.k === 'p') {
        ent.name = e.n; ent.classId = e.c; ent.lv = e.lv;
        this._attach(ent, createCharacter({ classId: e.c, weaponTier: e.w || 1, seed: strHash(e.n) }));
        ent.plate = this._plate('p-player', `<div class="pl-name">${esc(e.n)} <span>Lv.${e.lv}</span></div><div class="pl-hp"><i></i></div>`);
        ent.plate.addEventListener('pointerdown', (ev) => { ev.stopPropagation(); if (this.onPlateTap) this.onPlateTap(ent); });
      } else if (e.k === 'm') {
        const def = MONSTERS[e.m];
        ent.def = def; ent.mid = e.m; ent.name = def.name; ent.lv = def.lv; ent.radius = def.radius; ent.boss = !!def.boss;
        this._attach(ent, createMonster(e.m));
        const diff = def.lv - (state.me?.lv || 1);
        const cls = diff >= 5 ? 'lv-red' : diff >= 2 ? 'lv-yellow' : diff <= -6 ? 'lv-grey' : '';
        ent.plate = this._plate('p-mon ' + cls + (def.boss ? ' boss' : ''), `<div class="pl-name">${def.boss ? '★ ' : ''}${def.name} <span>Lv.${def.lv}</span></div><div class="pl-hp"><i></i></div>`);
      } else if (e.k === 'n') {
        const def = NODE_TYPES[e.m];
        ent.def = def; ent.nid = e.m; ent.name = def.name; ent.up = e.up !== 0; ent.radius = 0.8;
        const node = createNode(e.m);
        ent.node = node;
        this._attach(ent, { group: node.group, height: 1.4, update: node.update ? (dt) => node.update(dt) : null });
        node.setUp(ent.up);
        ent.plate = this._plate('p-node', `<div class="pl-name">${def.kind === 'herb' ? '🌿' : def.kind === 'ore' ? '⛏️' : '🪓'} ${def.name}</div>`);
      } else return null;
    } catch (err) { console.error('엔티티 생성 실패', e, err); return null; }
    this._setHpBar(ent);
    this.map.set(ent.id, ent);
    if (ent.st & ST_DEAD) { ent.dead = true; ent.model.setDead?.(true); }
    if (ent.st & ST_STEALTH) ent.model.setStealth?.(true);
    return ent;
  }

  leave(id) {
    const ent = this.map.get(id);
    if (!ent || ent.isMe || ent.kind === 'npc') return;
    this._destroy(ent);
    this.map.delete(id);
  }

  _destroy(ent) {
    if (ent.group) this.scene.remove(ent.group);
    try { ent.model?.dispose?.(); } catch { /* 무시 */ }
    if (ent.plate) ent.plate.remove();
  }

  // 접속 종료 시: NPC 만 남기고 정리
  clear() {
    for (const [id, ent] of this.map) {
      if (ent.kind === 'npc') continue;
      this._destroy(ent);
      this.map.delete(id);
    }
    this.me = null;
  }

  get(id) { return this.map.get(id); }

  _plate(cls, html) {
    const el = document.createElement('div');
    el.className = 'plate ' + cls;
    el.innerHTML = html;
    el.style.display = 'none';
    this.platesEl.appendChild(el);
    return el;
  }

  _setHpBar(ent) {
    const bar = ent.plate?.querySelector('.pl-hp i');
    if (bar) bar.style.width = clamp((ent.hp / Math.max(1, ent.mhp)) * 100, 0, 100) + '%';
  }
  setHp(ent, hp) { ent.hp = hp; this._setHpBar(ent); ent.showHpUntil = this.clock + 6; }

  setState(ent, st) {
    const was = ent.st;
    ent.st = st;
    if ((st & ST_STEALTH) !== (was & ST_STEALTH)) ent.model?.setStealth?.(!!(st & ST_STEALTH));
    if (ent.plate) ent.plate.classList.toggle('stun', !!(st & ST_STUN));
  }

  // ---------------------------------------------------------- 스냅샷
  snap(list) {
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      const ent = this.map.get(s[0]);
      if (!ent || ent.isMe) continue;
      ent.tx = s[1]; ent.tz = s[2]; ent.tr = s[3]; ent.m = s[4];
    }
  }

  // 시간 지연 연출 예약 (delay 초 뒤 fn)
  schedule(ent, delay, fn) { ent.timeline.push({ at: this.clock + delay, fn }); }

  // ---------------------------------------------------------- 매 프레임
  update(dt, camera) {
    this.clock += dt;
    const me = this.me;
    const w = window.innerWidth, h = window.innerHeight;
    const camPos = camera.position;
    const showNames = state.settings.showNames;
    for (const ent of this.map.values()) {
      // 위치 보간 (내 캐릭터는 player.js 가 직접 움직인다)
      if (!ent.isMe && ent.kind !== 'npc' && ent.kind !== 'n') {
        const dx = ent.tx - ent.x, dz = ent.tz - ent.z;
        const d = Math.hypot(dx, dz);
        if (d > 14) { ent.x = ent.tx; ent.z = ent.tz; }
        else if (d > 0.001) { const k = 1 - Math.exp(-dt * 13); ent.x += dx * k; ent.z += dz * k; }
        ent.r += angleDiff(ent.tr, ent.r) * (1 - Math.exp(-dt * 14));
        const ref = ent.kind === 'm' ? ent.def.speed : RUN_SPEED;
        const sp = Math.hypot(ent.x - ent.lastX, ent.z - ent.lastZ) / Math.max(dt, 0.001);
        ent.lastX = ent.x; ent.lastZ = ent.z;
        ent.model.setMove?.(ent.dead ? 0 : clamp(sp / ref, 0, 1) > 0.12 ? clamp(sp / ref, 0.35, 1) : 0);
      }
      if (ent.kind !== 'npc' && ent.kind !== 'n' || ent.isMe) {
        const gy = Math.max(groundAt(ent.x, ent.z), -0.9) + (ent.yOff || 0);
        ent.y = gy;
        ent.group.position.set(ent.x, gy, ent.z);
        ent.group.rotation.y = ent.r;
      }
      // 예약 연출
      if (ent.timeline.length) {
        for (let i = ent.timeline.length - 1; i >= 0; i--) {
          if (ent.timeline[i].at <= this.clock) { const ev = ent.timeline[i]; ent.timeline.splice(i, 1); try { ev.fn(); } catch (e) { console.error(e); } }
        }
      }
      const dist = me ? Math.hypot(ent.x - me.x, ent.z - me.z) : 0;
      const far = dist > 70;
      ent.group.visible = !far;
      if (!far && ent.model.update) ent.model.update(dt);

      // NPC 는 가까이 온 플레이어를 바라본다
      if (ent.kind === 'npc' && me) {
        const want = dist < 7 ? Math.atan2(me.x - ent.x, me.z - ent.z) : ent.npc.r;
        ent.r += angleDiff(want, ent.r) * (1 - Math.exp(-dt * 5));
        ent.group.rotation.y = ent.r;
      }

      // 이름표
      const pl = ent.plate;
      if (!pl) continue;
      let show = !far && showNames;
      if (ent.kind === 'm') show = !ent.dead && (dist < 26 || ent.boss && dist < 60) && (showNames || ent.showHpUntil > this.clock);
      else if (ent.kind === 'n') show = ent.up && dist < 16;
      else if (ent.kind === 'npc') show = dist < 34;
      else if (ent.isMe) show = false;
      else show = show && dist < 45 && !(ent.st & ST_STEALTH);
      if (show) {
        _v.set(ent.x, ent.y + ent.height + (ent.kind === 'n' ? 0.1 : 0.32), ent.z).project(camera);
        if (_v.z > 1 || _v.z < -1 || Math.abs(_v.x) > 1.1 || Math.abs(_v.y) > 1.15) show = false;
        else {
          const sx = (_v.x * 0.5 + 0.5) * w, sy = (-_v.y * 0.5 + 0.5) * h;
          pl.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) translate(-50%, -100%)`;
          if (ent.kind === 'm') pl.classList.toggle('hurt', ent.hp < ent.mhp || ent.showHpUntil > this.clock);
          const dc = Math.hypot(camPos.x - ent.x, camPos.z - ent.z);
          pl.style.opacity = dc > 30 ? String(clamp(1 - (dc - 30) / 16, 0.25, 1)) : '1';
        }
      }
      const disp = show ? '' : 'none';
      if (pl._disp !== disp) { pl.style.display = disp; pl._disp = disp; }
    }
  }

  // ---------------------------------------------------------- 조회
  // 투사체 연출용 충돌 검사. againstPlayers: 몬스터 탄(내 캐릭터에 맞는다)
  findHit(x, z, rad, againstPlayers, skip) {
    if (againstPlayers) {
      const me = this.me;
      if (me && !me.dead && !skip.has(me) && Math.hypot(me.x - x, me.z - z) < rad + 0.5) return me;
      return null;
    }
    const duel = state.duel;
    for (const ent of this.map.values()) {
      if (ent.dead || skip.has(ent)) continue;
      if (ent.kind === 'm' || (ent.kind === 'p' && duel && !ent.isMe && (duel.a === ent.id || duel.b === ent.id))) {
        if (Math.hypot(ent.x - x, ent.z - z) < rad + ent.radius) return ent;
      }
    }
    return null;
  }

  // 조건에 맞는 가장 가까운 적. 결투 중이면 상대도 포함
  nearestEnemy(x, z, maxDist, { dirYaw = null, cone = Math.PI, from = null } = {}) {
    let best = null, bestScore = Infinity;
    const duel = state.duel;
    for (const ent of this.map.values()) {
      if (ent.dead || ent.isMe) continue;
      const hostile = ent.kind === 'm' || (ent.kind === 'p' && duel && (duel.a === ent.id || duel.b === ent.id) && !(ent.st & ST_STEALTH));
      if (!hostile) continue;
      const dx = ent.x - x, dz = ent.z - z;
      const d = Math.hypot(dx, dz) - ent.radius;
      if (d > maxDist) continue;
      if (from && Math.hypot(ent.x - from.x, ent.z - from.z) > from.r) continue;
      let score = d;
      if (dirYaw !== null) {
        const off = Math.abs(angleDiff(Math.atan2(dx, dz), dirYaw));
        if (off > cone && d > 1.2) continue;
        score = d + off * 3.5;
      }
      if (score < bestScore) { bestScore = score; best = ent; }
    }
    return best;
  }

  // 상호작용 후보: 가까운 NPC / 채집지
  nearestInteract(x, z, range) {
    let best = null, bestD = range;
    for (const ent of this.map.values()) {
      if (ent.kind === 'npc' || (ent.kind === 'n' && ent.up)) {
        const d = Math.hypot(ent.x - x, ent.z - z) - (ent.kind === 'npc' ? 0.6 : 0);
        if (d < bestD) { bestD = d; best = ent; }
      }
    }
    return best;
  }

  // ---------------------------------------------------------- NPC 머리 위 표시(퀘스트)
  refreshNpcMarkers() {
    const me = state.me;
    const q = state.quests || { active: {}, done: [] };
    for (const ent of this.npcs) {
      let mark = '', cls = '';
      for (const quest of QUESTS) {
        const prog = q.active[quest.id];
        if (prog && quest.turnIn === ent.npc.id) {
          const done = quest.obj.every((o, i) => (o.type === 'collect' ? countItem(o.item) : prog[i] || 0) >= o.n);
          if (done) { mark = '?'; cls = 'ready'; break; }
          if (!mark) { mark = '?'; cls = 'wait'; }
        } else if (!prog && me && quest.giver === ent.npc.id && !q.done.includes(quest.id)
          && me.lv >= quest.lv && (!quest.prereq || q.done.includes(quest.prereq))) {
          if (cls !== 'ready') { mark = '!'; cls = 'offer'; }
        }
      }
      if (!mark) { mark = ent.npc.roles.map((r) => ROLE_ICON[r]).filter(Boolean)[0] || ''; cls = 'role'; }
      const el = ent.plate.querySelector('.pl-mark');
      el.textContent = mark;
      el.className = 'pl-mark ' + cls;
      ent.mark = cls;
    }
  }
}

export function weaponTier(inst) {
  if (!inst) return 1;
  const m = /_(\d)$/.exec(inst.id);
  return m ? +m[1] : 1;
}
function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
export { esc };
void CLASSES;

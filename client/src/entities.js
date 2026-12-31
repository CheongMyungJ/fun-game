// 엔티티 관리: 플레이어, 몬스터, 채집지, NPC. 보간·애니메이션·이름표.
import { PUPIL_LOOK } from './models/vilwear.js';
import { markCode, markFrom } from '@shared/gvil.js';
import { markSvg } from './gv/emblem.js';
import * as THREE from 'three';
import { createCharacter, sameBody, bodyReady } from './models/character.js';
import { glide } from './glide.js';
import { strHash, Builder, baseMaterial, addOutline } from './models/util.js';
import { createMonster } from './models/monster.js';
import { tameBeast } from './models/friendbeast.js';
import { petBeast } from './models/petbeast.js';
import { monsterReady, whenMonster, warmMonsters } from './models/bank.js';
import { createShade } from './models/shade.js';
import { createBandit } from './models/bandit.js';
import { createCalf } from './models/calf.js';
import { growOf } from '@shared/dreamhunt.js';
import { LAUREL } from '@shared/bimu.js';
import { champion } from './models/champion.js';
import { createNode } from './models/nature.js';
import { createBug } from './models/bugs.js';
import { createProp, PROPS } from './models/props.js';
import { ACTS } from '@shared/acts.js';
import { createHorse } from './models/horse.js';
import { createVan } from './models/ox.js';
import { COATS, HORSE_GRADES } from '@shared/horses.js';
import { MONSTERS, ELITES } from '@shared/monsters.js';
import { titleOf } from '@shared/deeds.js';
import { lookString, parseLook } from '@shared/looks.js';
import { eliteGlow, coldMist, darkMist } from './combatfx.js';
import { unmask, crashDown } from './reedfx.js';
import { CLASSES } from '@shared/classes.js';
import { NPCS, NODE_TYPES, SPAWNS, npcHere } from '@shared/world.js';
import { QUESTS, questOpen } from '@shared/quests.js';
import { dayKey } from '@shared/daily.js';
import { ST_DEAD, ST_STEALTH, ST_STUN, ST_BROKEN, ST_SHAM, ST_SHADE, ST_LUMP } from '@shared/protocol.js';
import { GAP, gapOf } from '@shared/formulas.js';
import { RUN_SPEED } from '@shared/constants.js';
import { formSpeed } from '@shared/forms.js';
import { angleDiff, clamp } from '@shared/noise.js';
import { baseAt, topAt, floorAt, heightAt, normalAt } from './engine/terrain.js';
import { resolveCollision } from './engine/scatter.js';
import { state, events, countItem, serverNow } from './state.js';
import { jineSolid } from '@shared/jine.js';
import { uiIcon } from './ui/icons.js';
import { mark } from './ui/marks.js';

const _v = new THREE.Vector3(), _tb = new THREE.Vector3(), _tt = new THREE.Vector3();
const _camR = new THREE.Vector3();
const _dir2 = [0, 0], _out = [0, 0];
const ROLE_ICON = { home: uiIcon('home'), shop: uiIcon('shop'), cook: uiIcon('cook'), forge: uiIcon('forge'), trade: uiIcon('scales'), fish: uiIcon('hook'), sew: uiIcon('sew'), trial: uiIcon('trial'), dream: mark('dream'), stable: uiIcon('horse'), dosul: uiIcon('brush') };
const NODE_ICON = { herb: uiIcon('herb'), ore: uiIcon('pick'), wood: uiIcon('axe'), chest: uiIcon('chest'), shell: uiIcon('clam') };

// 모양이 아직 빚어지는 중인 몬스터의 빈자리(이름표와 그늘만 보인다)
class StandIn {
  constructor(def) { this.standIn = true; this.group = new THREE.Group(); this.height = 1.6 * (def.look?.scale || 1); }
  dispose() { this.group.removeFromParent(); }
}
// 몸이 없어도 싸움은 흘러간다: 움직임을 시키는 말은 조용히 흘려듣는다(예고 표시와 피해량은 그대로 나온다)
for (const k of ['play', 'update', 'setDead', 'setFar', 'setOutline', 'setStealth', 'setSpeed', 'setForm']) StandIn.prototype[k] ||= () => {};

// 마을 사람의 몸(미터, 초): seen 부터 눈에 보이고, make 안이면 gap 마다 하나씩 미리 빚고, drop 을 벗어나면 치운다
export const FOLK = { seen: 74, make: 125, drop: 210, gap: 0.3 };

// 발밑에 고이는 둥근 그늘: 그림자를 끈 화면에서도 발이 땅에 붙어 보인다. 모두 그리기 한 번
const SPOTS = 72;
class ContactShadows {
  constructor(scene) {
    const S = 64, data = new Uint8Array(S * S * 4);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const d = Math.hypot(x + 0.5 - S / 2, y + 0.5 - S / 2) / (S / 2), k = Math.max(0, 1 - d);
      data.set([255, 255, 255, Math.round(255 * k * k * (3 - 2 * k))], (y * S + x) * 4);
    }
    const tex = new THREE.DataTexture(data, S, S);
    tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
    const g = new THREE.PlaneGeometry(2, 2); g.rotateX(-Math.PI / 2);
    this.mat = new THREE.MeshBasicMaterial({ map: tex, color: 0x1a1430, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.mesh = new THREE.InstancedMesh(g, this.mat, SPOTS);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; this.mesh.count = 0; this.mesh.name = 'contact';
    scene.add(this.mesh);
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.up = new THREE.Vector3(0, 1, 0); this.p = new THREE.Vector3(); this.s = new THREE.Vector3();
  }
  begin(soft) { this.n = 0; this.mat.opacity = soft ? 0.54 : 0.66; }
  add(x, y, z, r) {
    if (this.n >= SPOTS) return;
    // 비탈에서는 땅에 맞춰 눕히고, 다리·선착장 위에서는 평평하게
    if (y > heightAt(x, z) + 0.1) this.q.identity(); else this.q.setFromUnitVectors(this.up, normalAt(x, z));
    this.m.compose(this.p.set(x, y + 0.04, z), this.q, this.s.set(r, 1, r));
    this.mesh.setMatrixAt(this.n++, this.m);
  }
  // 발밑: 디딘 발은 또렷하게, 든 발은 작고 옅게(크기로 나타낸다)
  feet(ent) {
    const m = ent.model, L = m.legs;
    if (!L || L.length !== 2) return;
    for (const g of L) {
      const b = m.bones[g.fi / 3]; if (!b) return; const e = b.matrixWorld.elements, x = e[12], z = e[14], y = ent.y < heightAt(x, z) - 0.05 || ent.y > heightAt(x, z) + 0.5 ? ent.y : heightAt(x, z);
      const k = 1 - (e[13] - y - g.ank * m.scale) / (0.3 * m.scale);
      if (k > 0.15) this.add(x + e[8] * 0.05, y, z + e[10] * 0.05, Math.min(1, k) * 0.21 * m.scale * (ent.kind === 'm' ? 1.5 : 1));
    }
  }
  end() { this.mesh.count = this.n; if (this.n) this.mesh.instanceMatrix.needsUpdate = true; }
}

// 뺨에 붙는 혹(머리 반지름을 1 로 본 크기)
let lump = null;
const lumpGeo = () => (lump ||= new Builder().orb(0.36, '#f0a088', { scale: [1, 1.06, 0.96], color2: '#ffd2b8' }, 16, 12).orb(0.1, '#ffe6d6', { pos: [0.12, 0.16, 0.24], scale: [1, 0.7, 0.5] }, 8, 6).build());

// 문파 이름 앞의 작은 문장
const flagTag = (code) => { const e = markFrom(code); return code && e ? `<i class="pl-em">${markSvg(e, { rx: 5 })}</i>` : ''; };
export class Entities {
  constructor(game) {
    this.game = game;
    this.scene = game.world.scene;
    this.map = new Map();
    this.pals = new Set();       // 둘레의 길들인 요괴들
    this.crew = new Set();       // 둘레의 동료들(내 것과 남의 것)
    this.props = new Set();      // 기물(부딪히는 것)
    this.npcs = [];
    this.me = null;
    this.clock = 0;
    this.pending = [];        // 대상 없이 예약한 연출
    this.platesEl = document.createElement('div');
    this.platesEl.id = 'plates';
    game.uiRoot.appendChild(this.platesEl);
    this.onPlateTap = null;   // (ent)
    this.contact = new ContactShadows(this.scene);
    // 효과 쪽 연결: 섬광을 카메라 쪽으로 당겨 그리기, 투사체가 터질 때의 소리
    game.fx.camera = game.world.camera;
    game.fx.onImpact = (x, y, z, big, kind) => {
      const me = this.me;
      if (!me) return;
      const d = Math.hypot(x - me.x, z - me.z);
      if (d > 36) return;
      if (big) { game.sfx.play(kind === 'fireball' ? 'fire' : 'boom'); game.cam.addShake(Math.max(0.04, 0.3 - d * 0.012)); }
      else if (kind === 'arrow' && d < 24) game.sfx.hit('arrow', { gain: 0.3 * (1 - d / 24) });
    };
    // 전리품을 얻으면 몸 둘레에서 금빛 별이 오른다
    events.on('loot', (m) => {
      const me = this.me;
      if (me && ((m.items && m.items.length) || m.gold)) game.fx.glints(me.x, me.y + 0.9, me.z, { color: '#ffe07a', n: 5, rad: 0.5, life: 0.7, size: 0.34, rise: 2.2 });
    });
  }

  // ---------------------------------------------------------- 생성/제거
  _base(id, kind) {
    return {
      id, kind, x: 0, y: 0, z: 0, r: 0, tx: 0, tz: 0, tr: 0, m: 0, hp: 1, mhp: 1, st: 0, dead: false,
      model: null, group: null, plate: null, height: 1.8, radius: 0.5, timeline: [], name: '', lv: 0,
      showHpUntil: 0, windupUntil: 0, removeAt: 0, lastX: 0, lastZ: 0,
      // 연출용: 타격 정지, 밀림 반동(용수철), 발걸음, 외곽선 LOD, 무기 궤적
      horse: null, lift: 0,
      hitstop: 0, jit: 0, jitS: 1, hy: 0, hvy: 0, fvx: 0, fvz: 0, fly: null, last: null, rc: 0, rcv: 0, rcx: 0, rcz: 0, stepX: 0, stepZ: 0, stepAcc: 0, stepSide: 1, stepHalf: -1, skipT: 0, olOn: true, trails: null, trailUntil: 0, tipPrev: null,
    };
  }

  _attach(ent, model) {
    if (ent.ge) model.setFlag?.(markFrom(ent.ge));
    ent.model = model;
    ent.group = model.group;
    model.inWorld = true;                 // 걸음을 실제로 움직인 거리에 맞춘다
    ent.height = model.height || ent.height;
    ent.y = this.floorOf(ent);
    ent.group.position.set(ent.x, ent.y, ent.z);
    ent.group.rotation.order = 'YXZ';     // 맞았을 때 몸을 기울이기 쉽게(기울기는 바라보는 방향 기준)
    ent.group.rotation.y = ent.r;
    ent.stepX = ent.x; ent.stepZ = ent.z;
    this.scene.add(ent.group);
  }

  // 그 몸이 딛고 선 높이. 섬거북 싸움에서는 땅과 등, 두 층이 겹쳐 있다
  floorOf(ent) { return ent.leapY ?? ent.altY ?? Math.max(floorAt(ent.x, ent.z, ent.deck), -0.9); }
  // 내가 칠 수 있는 몬스터인가: 같은 층에 있고, 몸이 과녁인 것
  canHit(ent) { return ent.kind === 'm' && !ent.dead && !ent.held && !(ent.tiredUntil > this.clock) && !ent.def.ghost && !ent.def.hollow && !ent.deck === !this.me?.deck && (!ent.jn || jineSolid(ent)); }

  // 마을 사람: 이름표와 자리는 처음부터 두고, 몸은 가까이 갔을 때 빚는다(folkNear). 여든이 넘는 몸을 한꺼번에 빚으면 켜는 데 오래 걸리고 메모리도 많이 든다
  spawnNpcs() {
    for (const n of NPCS) {
      const ent = this._base('npc:' + n.id, 'npc');
      ent.npc = n; ent.name = n.name; ent.x = ent.tx = n.x; ent.z = ent.tz = n.z; ent.r = ent.tr = n.r;
      this._attach(ent, new StandIn({})); if (n.look === 'soedong') this.calf = ent;
      ent.plate = this._plate('p-npc', `<div class="pl-mark"></div><div class="pl-title">${n.title}</div><div class="pl-name">${n.name}</div>`);
      ent.plate.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (this.onPlateTap) this.onPlateTap(ent); });
      (this._folk ||= []).push(ent);
    }
    this.refreshNpcMarkers();
  }
  // 둘레의 마을 사람을 가까운 이부터 한 틀에 하나씩 빚고, 멀어진 이의 몸은 치운다. all: 보이는 거리의 이를 지금 모두 빚는다(화면이 가려져 있을 때)
  folkNear(x, z, dt, all = false) {
    this.folkT = (this.folkT || 0) - dt;
    for (;;) {
      let best = null, bd = FOLK.make;
      for (const ent of this.npcs) {
        const d = Math.hypot(ent.x - x, ent.z - z);
        if (ent.model.standIn) { if (d < bd && !ent.noBody) { bd = d; best = ent; } } else if (d > FOLK.drop && ent !== this.talkTo?.ent) this._folkBody(ent, new StandIn({}));
      }
      if (!best || (all ? bd > FOLK.seen : bd > FOLK.seen && this.folkT > 0)) return;
      this.folkT = FOLK.gap;
      try { this._folkBody(best, best === this.calf ? createCalf(growOf(state.hunt.fed)) : createCharacter({ classId: 'swordsman', npcLook: best.npc.look, seed: strHash(best.npc.id) })); } catch (e) { best.noBody = true; console.error('NPC 모델 실패', best.npc.id, e); }
      if (!all) return;
    }
  }
  _folkBody(ent, m) { this.remodel(ent, m); ent.height = m.height || ent.height; }

  // 쇠동이는 내가 먹인 만큼 자라 보인다. 자란 만큼 다시 빚는다
  growCalf(quiet) {
    const ent = this.calf, n = growOf(state.hunt.fed); if (!ent || ent.model.standIn || ent.model.stage === n) return;
    this._folkBody(ent, createCalf(n)); if (quiet) return; ent.model.gesture(); this.game.fx.ring(ent.x, ent.z, { rad: 3, color: '#ffe0a0', life: 0.8 }); this.game.fx.glints(ent.x, ent.y + 1, ent.z, { color: '#ffe9a0', n: 16, rad: 1.2, life: 1, rise: 1.8 });
  }

  addMe(me) {
    const ent = this._base(me.id, 'p');
    ent.isMe = true; ent.name = me.name; ent.classId = me.classId; ent.lv = me.lv;
    ent.x = ent.tx = me.x; ent.z = ent.tz = me.z; ent.r = ent.tr = me.r || 0;
    ent.hp = me.hp; ent.mhp = me.mhp;
    ent.look = ent.wantLook = lookString(state.eq, state.dress, state.face);
    ent.gn = state.guild?.n || ''; ent.ge = state.guild ? markCode(state.guild.vil.em) : ''; this._attach(ent, createCharacter({ classId: me.classId, look: ent.look, seed: strHash(me.name) }));
    ent.plate = this._plate('p-me', `<div class="pl-name">${esc(me.name)}</div><div class="pl-gn">${flagTag(state.guild ? markCode(state.guild.vil.em) : '')}${esc(state.guild?.n || '')}</div>`);
    this.map.set(ent.id, ent);
    this.me = ent;
    if (me.dead) { ent.dead = true; ent.model.setDead(true); }
    return ent;
  }

  enter(e) {
    if (this.map.has(e.id)) this.leave(e.id);
    const ent = this._base(e.id, e.k);
    ent.x = ent.tx = e.x; ent.z = ent.tz = e.z; ent.r = ent.tr = e.r || 0;
    ent.hp = e.hp ?? 1; ent.mhp = e.mhp ?? 1; ent.st = e.st || 0; ent.deck = !!e.up && e.k !== 'n';
    try {
      if (e.k === 'p') {
        ent.name = e.n; ent.classId = e.c; ent.lv = e.lv; ent.gn = e.gn; ent.ge = e.ge;
        // 처음 보는 차림은 만드는 데 시간이 걸린다. 기본 차림으로 먼저 세우고 한 틀에 하나씩 갈아입힌다
        const seed = strHash(e.n), lk = e.lk || '', ready = bodyReady({ classId: e.c, look: lk, seed });
        ent.wantLook = lk; ent.look = ready ? lk : lk.split('.')[0];
        ent.two = e.w ? 1 : 0;
        this._attach(ent, createCharacter({ classId: e.c, look: ent.look, seed, two: ent.two }));
        ent.plate = this._plate('p-player', `<div class="pl-ti">${titleOf(e.ti)?.name || ''}</div><div class="pl-name">${LAUREL[e.bk - 1] ? `<i class="pl-lau l${e.bk}">${LAUREL[e.bk - 1].name}</i>` : ''}${esc(e.n)} <span>Lv.${e.lv}</span></div><div class="pl-gn">${flagTag(e.gn ? e.ge : '')}${esc(e.gn || '')}</div><div class="pl-hp"><b></b><i></i></div>`);
        ent.plate.addEventListener('pointerdown', (ev) => { ev.stopPropagation(); if (this.onPlateTap) this.onPlateTap(ent); });
        if (e.rd) this.game.riding.mount(ent, e.rd, false);
        if (e.inn) this.game.inn.seat(ent, ...e.inn);
        if (e.fm) { if (e.y !== undefined) ent.altY = ent.wantY = e.y; ent.skin = e.fk || ''; this.game.forms.wear(ent, e.fm, true); }
        if (e.emo) this.later(0.3, () => { if (this.map.get(ent.id) === ent) this.game.emotes.show(ent, e.emo); });
      } else if (e.k === 'h') {
        // 들말
        const c = COATS[e.c];
        ent.coat = e.c; ent.name = c.name; ent.radius = 0.8; ent.fleeing = !!e.w; ent.fleeMin = 0; ent.heldBy = e.by || 0; ent.grazeT = 1 + Math.random() * 4; ent.alertUntil = 0; ent.slope = 0;
        this._attach(ent, createHorse(e.c, 0));
        ent.plate = this._plate('p-horse g' + c.g, `<div class="pl-name">${uiIcon('horse')}${c.name} <span>${HORSE_GRADES[c.g]}</span></div>`);
        ent.plate.addEventListener('pointerdown', (ev) => { ev.stopPropagation(); if (this.onPlateTap) this.onPlateTap(ent); });
      } else if (e.k === 'm') {
        const def = MONSTERS[e.m];
        const el = ELITES[e.el], lv = e.lv || def.lv;
        ent.def = def; ent.pow = e.ak || def.atk; ent.lv = lv; this.setGap(ent); ent.mid = e.m; ent.name = e.nm && (def.arch === 'part' || def.look.arch === 'man') ? e.nm : (e.nm ? e.nm + ' ' : el ? el.name + ' ' : '') + def.name; ent.lv = lv; ent.radius = def.radius * (el ? 1.2 : 1); ent.boss = !!def.boss;
        ent.elite = el ? e.el : null; ent.strong = ent.boss || !!el; ent.ph = e.ph || 0;
        ent.glow = el ? el.color : def.flee ? '#ffd84a' : null; ent.taint = !!def.look.taint;
        const shade = def.look?.arch === 'shade';
        this._attach(ent, shade ? createShade(def, lookString(state.eq, state.dress, state.face), strHash(state.me.name)) : def.look.arch === 'man' ? createBandit(def, e.id) : monsterReady(e.m) ? createMonster(e.m) : new StandIn(def));
        if (ent.model.standIn) whenMonster(e.m).then(() => this._arrive(ent));
        if (shade) { ent.glow = '#5a3ad0'; ent.glowCore = '#a08aff'; ent.two = 1; if (e.ph) this.setStance(ent, 0); }
        if (e.fm) { ent.form = e.fm; ent.model.setForm?.(e.fm, true); }
        this._bear(ent, true);
        if (e.sm) { ent.small = true; ent.radius *= 0.62; ent.height *= 0.62; ent.group.scale.multiplyScalar(0.62); }
        if (el) { ent.scale = 1.22; ent.height *= 1.22; ent.group.scale.multiplyScalar(1.22); }
        const diff = ent.mid === 'gv_dummy' ? 0 : lv - (state.me?.lv || 1);
        const cls = diff > GAP.free ? 'lv-red' : diff >= 2 ? 'lv-yellow' : diff <= -6 ? 'lv-grey' : '';
        ent.plate = this._plate('p-mon ' + cls + (def.boss ? ' boss' : '') + (el ? ' elite' : ''), `<div class="pl-name">${def.boss ? uiIcon('boss') : ''}${ent.name}${e.k === 'gv_dummy' || ent.mid === 'gv_dummy' ? '' : ` <span>Lv.${lv}</span>`}</div><div class="pl-hp"><b></b><i></i></div>${ent.strong ? '<div class="pl-po"><i></i></div>' : ''}`);
        if (el) ent.plate.style.setProperty('--ec', el.color);
        if (def.ghost) { ent.plate.remove(); ent.plate = null; }
        if (def.hollow) ent.plate.querySelector('.pl-hp').remove();      // 쓰러지지 않는 것
        if (ent.strong) this.setPoise(ent, e.po || 0);
        if (def.look.arch === 'orb') (this.game.mare.orbs ||= new Map()).set(ent.id, e.by || 0);
        if (e.tv || e.tr) this.game.pets.born(ent, e.tv, e.tr);
        ent.mare = !!e.mr; if (e.mr) ent.plate?.classList.add('mare');
        this.game.dun.stage?.bind(ent); if (def.look.arch === 'jine') { ent.tj = e.jy || 0; this.game.jine.bind(ent); }
      } else if (e.k === 'n') {
        const def = NODE_TYPES[e.m];
        ent.def = def; ent.nid = e.m; ent.name = def.name; ent.up = e.up !== 0; ent.radius = 0.8;
        const node = createNode(e.m);
        ent.node = node;
        this._attach(ent, { group: node.group, height: 1.4, update: node.update ? (dt) => node.update(dt) : null });
        node.setUp(ent.up);
        if (def.kind === 'shell') { ent.y = heightAt(ent.x, ent.z); ent.group.position.y = ent.y; ent.height = 0.6; }      // 물 밑에 놓인다
        ent.plate = this._plate('p-node', `<div class="pl-name">${NODE_ICON[def.kind] || ''}${def.name}</div>`);
      } else if (e.k === 'e') {
        // 우리 편: 분신, 길동무, 지켜야 할 것
        ent.name = e.n || ''; ent.ally = true; ent.own = e.own; ent.mid = e.m; ent.mate = e.mt; ent.classId = e.c;
        if (e.mt) { ent.look = ent.wantLook = e.lk || ''; this.crew.add(ent); }
        const prop = PROPS[e.m];
        if (prop) { ent.look = prop; this._attach(ent, createProp(e.m)); ent.radius = prop.rad || 0.8; ent.model.setState?.(0, true, this.game, ent); this.props.add(ent); }
        else if (e.pt) {                                      // 길들인 요괴
          ent.pet = e.m.slice(2); ent.hue = e.v || 0; ent.size = e.sz || 0; ent.radius = 0.35; this.pals.add(ent); this._attach(ent, monsterReady(ent.pet) ? petBeast(ent.pet, { hue: ent.hue, z: ent.size }) : new StandIn({ ...MONSTERS[ent.pet], radius: 0.3 }));
          if (ent.model.standIn) whenMonster(ent.pet).then(() => this._arrive(ent));
        } else if (e.m.startsWith('m:')) {                    // 몬스터의 모습을 한 길동무(붉은 끈)
          const [mid, sc] = e.m.slice(2).split('*'); ent.mid = mid; ent.mini = +sc || 1; this._attach(ent, monsterReady(ent.mid) ? tameBeast(ent.mid, { red: ent.mid === 'wolf', scale: ent.mini }) : new StandIn(MONSTERS[ent.mid]));
          if (ent.model.standIn) whenMonster(ent.mid).then(() => this._arrive(ent));
        } else if (e.m === 'van') { this._attach(ent, createVan(e.lk)); this.game.caravan.park(ent); }
        else if (e.m === 'laurel') champion(this, ent, e);        // 비무장 문 옆에 선 지난주의 장원
        else {
          this._attach(ent, PUPIL_LOOK[e.nl] ? createCharacter({ classId: e.c, look: PUPIL_LOOK[e.nl], seed: 3 }) : createCharacter({ classId: e.c || 'swordsman', npcLook: e.nl, look: e.lk || '', seed: strHash(e.n || 'x') }));
          if (e.m === 'decoy') { ent.model.setStealth?.(true); ent.ghost = true; } else if (e.gh) ent.model.setStealth?.(true);
        }
        if (e.m !== 'decoy' && e.m !== 'laurel') ent.plate = this._plate('p-ally' + (e.pt ? ' p-pet' : '') + (e.mt ? ' p-mate' + (e.own === state.me?.id ? ' mine' : '') : ''), `<div class="pl-name">${esc(ent.name)}</div>${e.mhp && e.m !== 'van' && !e.pt ? '<div class="pl-hp"><b></b><i></i></div>' : ''}`);
        if (e.rd) { ent.y = this.floorOf(ent); this.game.riding.mount(ent, e.rd, false); }
      } else if (e.k === 'o') {
        // 놀이로 푸는 임무의 상대는 사람(n:생김새)이나 짐승(m:몬스터*크기)의 모습으로 선다
        const bug = e.m.startsWith('b:') ? e.m.slice(2) : '', who = e.m.startsWith('n:') || e.m.startsWith('m:'), A = ACTS[e.ak], base = bug ? { rad: 0.3, verb: '잡기', icon: 'net' } : who ? { rad: 0.7, solid: 0.45 } : PROPS[e.m], look = A ? { ...base, verb: A.verb, icon: A.icon, doing: '' } : base;
        ent.look = look; ent.mid = e.m; ent.s = e.s; ent.usable = !!e.u; ent.name = e.n || look.names?.(e.s) || look.name || ''; ent.radius = look.rad || 0.8;
        if (who && e.m[0] === 'n') { this._attach(ent, createCharacter({ classId: 'swordsman', npcLook: e.m.slice(2), seed: strHash(e.n || 'x') })); ent.model._stow?.(true); }
        else if (who) { const [mid, sc] = e.m.slice(2).split('*'); ent.mini = +sc || 1; ent.mon = mid; this._attach(ent, monsterReady(mid) ? tameBeast(mid, { red: false, scale: ent.mini }) : new StandIn(MONSTERS[mid])); if (ent.model.standIn) whenMonster(mid).then(() => this._arrive(ent)); }
        else this._attach(ent, bug ? createBug(bug) : createProp(e.m));
        if (e.w) ent.model.group.scale.x = e.w / 3.7;      // 넓은 길을 막는 문과 얼음벽
        ent.model.setState?.(e.s, true, this.game, ent); this.props.add(ent);
        if (ent.name) ent.plate = this._plate('p-node', `<div class="pl-name">${esc(ent.name)}</div>`);
      } else return null;
    } catch (err) { console.error('엔티티 생성 실패', e, err); return null; }
    this._setHpBar(ent);
    this.map.set(ent.id, ent);
    if (ent.st & ST_DEAD) { ent.dead = true; ent.model.setDead?.(true); }
    if (ent.st & ST_STEALTH) ent.model.setStealth?.(true);
    if (ent.st & (ST_SHADE | ST_LUMP)) this._charm(ent);
    return ent;
  }

  // 겉모습 바꾸기. 무기만 다르면 무기만 갈고, 아니면 몸을 새로 만들어 서 있는 자리와 상태를 이어받는다
  setLook(ent, lk, now = false) {
    if (!ent || (ent.kind !== 'p' && !ent.mate)) return;
    if (lk !== ent.wantLook) ent.glint = true;        // 갈아입는 것을 본 사람에게만 반짝인다
    ent.wantLook = lk;
    if (now || ent.isMe) this._wear(ent);
  }
  refreshMyLook() { if (this.me) this.setLook(this.me, lookString(state.eq, state.dress, state.face)); }

  _wear(ent) {
    if (ent.beast) return;            // 짐승의 몸을 벗을 때 갈아입는다
    const lk = ent.wantLook, seed = strHash(ent.name), old = ent.model;
    if (lk === ent.look) return;
    ent.look = lk;
    if (sameBody(old, lk, seed)) { const L = parseLook(lk); old.setWeapon(L.weapon || '1'); old.setGlow?.(L.glow); return; }
    let model;
    try { model = createCharacter({ classId: ent.classId, look: lk, seed, two: ent.two }); } catch (e) { console.error('겉모습 바꾸기 실패', lk, e); return; }
    if (ent.trails) { for (const t of ent.trails) this.game.fx.freeTrail(t); ent.trails = null; ent.tipPrev = null; }
    model.setFlag?.(markFrom(ent.ge));
    const g = model.group, o = old.group;
    model.inWorld = true;
    g.rotation.order = 'YXZ'; g.position.copy(o.position); g.rotation.copy(o.rotation); g.scale.copy(o.scale); g.visible = o.visible;
    model.takeOver(old);
    this.scene.remove(o);
    try { old.dispose(); } catch { /* 무시 */ }
    ent.model = model; ent.group = g; ent.height = model.height || ent.height;
    if (ent.dead) model.setDead(true, true);
    if (ent.st & ST_STEALTH) model.setStealth(true);
    if (ent.st & (ST_SHADE | ST_LUMP)) this._charm(ent);
    ent.olOn = true;
    this.scene.add(g);
    if (ent.glint && Math.hypot(ent.x - this.me.x, ent.z - this.me.z) < 30) this.game.fx.glints(ent.x, ent.y + 0.9, ent.z, { color: '#ffe9b0', n: 7, rad: 0.5, life: 0.6, size: 0.3, rise: 1.8 });
    ent.glint = false;
  }

  // 뒤에서 빚던 모양이 다 되었다: 빈자리에 진짜 몸을 세운다
  _arrive(ent) {
    if (this.map.get(ent.id) !== ent || !ent.model.standIn) return;
    const o = ent.group, m = ent.pet ? petBeast(ent.pet, { hue: ent.hue, z: ent.size }) : ent.ally || ent.mon ? tameBeast(ent.mon || ent.mid, { red: ent.mid === 'wolf', scale: ent.mini || 1 }) : createMonster(ent.mid), g = m.group, k = o.scale.x;
    m.inWorld = true; g.rotation.order = 'YXZ'; g.position.copy(o.position); g.rotation.copy(o.rotation); g.scale.multiplyScalar(k); g.visible = o.visible;
    this.scene.remove(o); this.scene.add(g);
    ent.model = m; ent.group = g; ent.height = (m.height || ent.height) * k; ent.olOn = true;
    if (ent.form) m.setForm?.(ent.form, true);
    if (ent.def) this._bear(ent, true);
    if (ent.tint) this.game.pets.born(ent, ent.tint);
    if (ent.st & ST_STEALTH) m.setStealth(true);
    if (ent.dead) m.setDead(true, true);
    this.game.dun.stage?.bind(ent);
  }
  // 같은 자리에서 몸을 바꿔 입힌다(첫 장면의 산군이 제 털빛을 되찾는다)
  remodel(ent, m) {
    const o = ent.group, g = m.group;
    m.inWorld = true; g.rotation.order = 'YXZ'; g.position.copy(o.position); g.rotation.copy(o.rotation); g.visible = o.visible;
    this.scene.remove(o); this.scene.add(g); ent.model.dispose?.(); ent.model = m; ent.group = g; ent.olOn = true;
  }
  // 둘레에서 곧 만날 몬스터를 가까운 것부터 미리 빚는다
  warmNear(x, z) {
    const near = SPAWNS.map((s) => [Math.hypot(s.x - x, s.z - z) - s.r, s.m]).filter((s) => s[0] < 190).sort((a, b) => a[0] - b[0]);
    warmMonsters([...new Set(near.map((s) => s[1]))]);
  }

  // 둘째 무기로 바꿔 쥔다(또는 되돌린다)
  setStance(ent, two) {
    if (!ent || (ent.two || 0) === two) return;
    if (ent.trails) { for (const t of ent.trails) this.game.fx.freeTrail(t); ent.trails = null; }
    ent.two = two; (ent.human || ent.model).setStance?.(two);
  }

  // 갈아입을 차례인 사람을 한 틀에 하나씩: 가까운 사람부터
  _dressQueue() {
    const me = this.me;
    if (!me) return;
    let best = null, bd = 1e9;
    for (const ent of this.map.values()) {
      if ((ent.kind !== 'p' && !ent.mate) || ent.wantLook === ent.look || !ent.model || ent.beast) continue;
      const d = Math.hypot(ent.x - me.x, ent.z - me.z);
      if (d < bd) { bd = d; best = ent; }
    }
    if (best) this._wear(best);
  }

  leave(id) {
    const ent = this.map.get(id);
    if (!ent || ent.isMe || ent.kind === 'npc') return;
    // 쓰러진 몬스터가 사라질 때: 넋이 흩어진다
    const me = this.me;
    if (ent.kind === 'm' && ent.dead && !(ent.sink < 0 || ent.gone) && me && Math.hypot(ent.x - me.x, ent.z - me.z) < 45) {
      this.game.fx.poof(ent.x, ent.y, ent.z, { size: Math.min(2.2, 0.7 + ent.radius * 0.7) });
      if (Math.hypot(ent.x - me.x, ent.z - me.z) < 18) this.game.sfx.play('pop');
    }
    this._destroy(ent);
    this.map.delete(id);
  }

  _destroy(ent) {
    this.props.delete(ent); this.crew.delete(ent); this.pals.delete(ent);
    this.game.riding.drop(ent); this.game.forms.drop(ent); this.game.relics?.drop(ent);
    if (ent.trails) { for (const t of ent.trails) this.game.fx.freeTrail(t); ent.trails = null; }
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
    this.pending.length = 0;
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
    if (!bar) return;
    const w = clamp((ent.hp / Math.max(1, ent.mhp)) * 100, 0, 100) + '%';
    bar.style.width = w; bar.previousElementSibling.style.width = w;      // 흰 잔상은 CSS 가 한 박자 늦게 따라오게 한다
  }
  // 자세 게이지 0~100
  setPoise(ent, v) {
    ent.poise = v;
    const bar = ent.plate?.querySelector('.pl-po i');
    if (bar) bar.style.width = v + '%';
  }
  // 끊을 수 있는 큰 기술을 모으는 동안 이름표 위에 '끊기!' 를 띄운다
  setCut(ent, sec) { ent.cutUntil = sec ? this.clock + sec : 0; ent.plate?.classList.toggle('cuttable', sec > 0); }
  setMood(ent, sec) { ent.moodUntil = this.clock + sec; ent.moodT = 0; ent.plate?.classList.add('mad'); }
  setProp(ent, s, usable) { ent.s = s; ent.usable = usable; if (ent.look?.names && ent.plate) ent.plate.querySelector('.pl-name').textContent = ent.name = ent.look.names(s); ent.model.setState?.(s, false, this.game, ent); }
  setHp(ent, hp) {
    ent.hp = hp; this._setHpBar(ent); ent.showHpUntil = this.clock + 6;
    const el = ent.kind === 'm' && ent.plate?.querySelector('.pl-hp');
    if (el) { const a = el.classList.contains('ha'); el.classList.toggle('ha', !a); el.classList.toggle('hb', a); }      // 같은 떨림 둘을 번갈아 켜 다시 시작시킨다
  }

  setState(ent, st) {
    const was = ent.st;
    ent.st = st;
    if ((st & ST_STEALTH) !== (was & ST_STEALTH)) ent.model?.setStealth?.(!!(st & ST_STEALTH));
    if ((st ^ was) & (ST_SHAM | ST_STUN)) this._bear(ent);
    if ((st ^ was) & (ST_SHADE | ST_LUMP)) this._charm(ent);
    if ((was & ST_SHAM) && !(st & ST_SHAM) && !ent.dead) unmask(this.game, ent);
    if (ent.plate) { ent.plate.classList.toggle('stun', !!(st & ST_STUN) && !(st & ST_BROKEN)); ent.plate.classList.toggle('broken', !!(st & ST_BROKEN)); }
  }

  // 도깨비 장에서 얻어 온 것: 그림자를 맡기면 발밑이 비고, 혹이 붙으면 뺨이 볼록하다
  _charm(ent) {
    const m = ent.model; if (!m?.mesh || !m.dims) return; m.group.traverse((o) => { if (o.isMesh && !o.userData.outline) { if (ent.st & ST_SHADE) { o.userData.cast ??= o.castShadow; o.castShadow = false; } else if (o.userData.cast !== undefined) { o.castShadow = o.userData.cast; delete o.userData.cast; } } });
    if (!(ent.st & ST_LUMP)) { m.lump?.removeFromParent(); m.lump = null; return; } if (m.lump) return; const R = m.dims.headR, l = m.lump = new THREE.Mesh(lumpGeo(), baseMaterial()); addOutline(l); l.scale.setScalar(R * 0.9); l.position.set(R * 0.66, m.dims.headY - R * 0.62, R * 0.52); m.bones[m.I.head].add(l);
  }

  // 허수아비 흉내, 나자빠짐처럼 몸가짐으로 드러나는 상태
  _bear(ent, now = false) {
    const m = ent.model, down = !!(ent.st & ST_STUN) && !this.game.dream.stiff(ent);
    m?.setSham?.(!!(ent.st & ST_SHAM), now);
    if (!m?.setDown || m.down === down) return;
    m.setDown(down, now); if (down && !now && !ent.dead) crashDown(this.game, ent);
  }

  // ---------------------------------------------------------- 스냅샷
  snap(list) {
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      const ent = this.map.get(s[0]);
      if (!ent || ent.isMe) continue;
      ent.tx = s[1]; ent.tz = s[2]; ent.tr = s[3]; ent.m = s[4]; if (ent.kind === 'p') ent.wantY = s[5]; else if (s[5] !== undefined) ent.tj = s[5];
    }
  }

  // 시간 지연 연출 예약 (delay 초 뒤 fn)
  schedule(ent, delay, fn) { ent.timeline.push({ at: this.clock + delay, fn }); }
  // 주인이 사라져도 이어지는 연출
  later(delay, fn) { this.pending.push({ at: this.clock + delay, fn }); }

  setGuild(ent, gn = ent.gn, ge = ent.ge) { ent.gn = gn; ent.ge = ge; (ent.human || ent.model)?.setFlag?.(markFrom(ge)); const el = ent.plate?.querySelector('.pl-gn'); if (el) el.innerHTML = (gn ? flagTag(ge) : '') + esc(gn || ''); }
  setTitle(ent, ti) { const el = ent.plate?.querySelector('.pl-ti'); if (el) el.textContent = titleOf(ti)?.name || ''; }

  // ---------------------------------------------------------- 타격감 (보이는 것만 바꾼다. 실제 위치·판정은 그대로)
  // 타격 정지. jit: 멎어 있는 동안 부르르 떠는 폭(미터)
  freeze(ent, sec, jit = 0) { if (!ent) return; if (sec > ent.hitstop) ent.hitstop = sec; if (jit > ent.jit) ent.jit = jit * Math.min(1.5, Math.max(1, ent.radius)); }

  // 맞은 쪽이 (dx, dz) 방향으로 밀리며 기울었다 돌아온다. k: 0..1
  hitReact(ent, dx, dz, k = 0.6) {
    if (!ent || ent.dead && ent.kind !== 'm') return;
    const len = Math.hypot(dx, dz);
    if (len > 1e-4) { ent.rcx = dx / len; ent.rcz = dz / len; } else { ent.rcx = -Math.sin(ent.r); ent.rcz = -Math.cos(ent.r); }
    ent.rcv += (ent.isMe ? 8.5 : 12) * k / Math.max(1, ent.radius * 1.3);
    if (ent.rcv > 14) ent.rcv = 14;
    const sr = Math.sin(ent.r), cr = Math.cos(ent.r);
    ent.model.impact?.(Math.min(1, 0.45 + k * 0.6), ent.rcx * cr - ent.rcz * sr, ent.rcx * sr + ent.rcz * cr);
  }

  // 붕 떠올랐다 떨어진다. v: 솟는 빠르기(m/s)
  hop(ent, v) { if (ent && !ent.boss && ent.radius < 1.15 && !ent.isMe && !(ent.hy > 0.05)) { ent.hvy = v; ent.hy = 0.01; } }

  // 뜬 몸과 날아가는 몸(보이는 것만). 멎어 있는 동안에는 기다린다
  _air(ent, dt) {
    if (ent.hitstop > 0) return;
    if (ent.hy > 0 || ent.hvy > 0) {
      ent.hvy -= 27 * dt; ent.hy += ent.hvy * dt;
      if (ent.hy <= 0) {
        const v = -ent.hvy, me = this.me, d = me ? Math.hypot(ent.x - me.x, ent.z - me.z) : 99;
        ent.hy = 0; ent.hvy = 0;
        if (d < 30 && v > 1.6 && ent.y > -0.2) {
          this.game.fx.dust(ent.x, ent.y, ent.z, { n: ent.dead ? 6 : 3, size: 0.34 + ent.radius * 0.3, speed: 1.4 + v * 0.25, ring: ent.radius * 0.5, life: 0.45 });
          if (ent.dead) { this.game.sfx.hit('bodyfall', { gain: Math.min(0.75, 0.16 * v) * Math.max(0.2, 1 - d / 30), rate: 1.15 - Math.min(0.35, ent.radius * 0.2) }); if (d < 9) this.game.cam.addShake(Math.min(0.06, 0.01 * v)); }
        }
        if (ent.dead && v > 3) { ent.hvy = v * 0.3; ent.hy = 0.005; }        // 한 번 튄다
      }
    }
    if (ent.fvx || ent.fvz) {
      const nx = ent.x + ent.fvx * dt, nz = ent.z + ent.fvz * dt;
      resolveCollision(nx, nz, Math.min(0.6, ent.radius), _out);
      if (Math.hypot(_out[0] - nx, _out[1] - nz) > 0.01) { ent.fvx *= 0.4; ent.fvz *= 0.4; }
      ent.x = ent.tx = _out[0]; ent.z = ent.tz = _out[1];
      const e = Math.exp(-dt * (ent.hy > 0 ? 0.7 : 7.5));
      ent.fvx *= e; ent.fvz *= e;
      if (Math.abs(ent.fvx) + Math.abs(ent.fvz) < 0.06) ent.fvx = ent.fvz = 0;
    }
  }

  // 근접 무기 궤적을 dur 초 동안 켠다
  armTrail(ent, dur, color, core, edge) {
    const model = ent.model, fx = this.game.fx;
    const kind = model.weaponKind;
    if (kind === 'bow' || kind === 'staff' || kind === 'bell' || !kind || !model.weaponTip || !model.getAnchor) return;
    const pair = kind === 'dagger' || kind === 'fan';
    if (!ent.trails) {
      ent.trails = [fx.takeTrail(color, core, edge, 0.13, 0.9)];
      if (pair) ent.trails.push(fx.takeTrail(color, core, edge, 0.13, 0.9));
      ent.tipPrev = [new THREE.Vector3(), new THREE.Vector3()];
      ent.tipHas = false;
    } else for (const t of ent.trails) t.tint(color, core, edge);
    ent.trailUntil = this.clock + dur;
  }

  _sampleTrails(ent, dt) {
    const model = ent.model, tr = ent.trails;
    if (this.clock > ent.trailUntil + 0.25 || ent.dead) {
      for (const t of tr) this.game.fx.freeTrail(t);
      ent.trails = null;
      return;
    }
    const on = this.clock < ent.trailUntil && !model._weaponHidden && !((ent.st & ST_STEALTH) && !ent.isMe);
    const tp = model.weaponTip.position;
    for (let i = 0; i < tr.length; i++) {
      const bone = model.getAnchor(i === 0 ? 'handR' : 'handL');
      bone.updateWorldMatrix(true, false);
      _tb.set(tp.x, tp.y, tp.z * (tp.z > 1.2 ? 0.55 : 0.12)).applyMatrix4(bone.matrixWorld);
      _tt.set(tp.x, tp.y, tp.z * 1.05).applyMatrix4(bone.matrixWorld);
      const prev = ent.tipPrev[i];
      const sp = ent.tipHas && dt > 0 ? prev.distanceTo(_tt) / dt : 0;
      prev.copy(_tt);
      tr[i].push(_tb, _tt, on ? clamp((sp - 2.5) / 7, 0, 1) : 0);
    }
    ent.tipHas = true;
  }

  // 머리 위 말풍선(이름표에 붙어 함께 움직인다)
  say(ent, txt, sec = 3.8) {
    if (!ent?.plate || !txt) return;
    ent.bubble?.remove();
    const el = ent.bubble = document.createElement('div');
    el.className = 'pl-say'; el.textContent = txt;
    ent.plate.appendChild(el);
    this.later(sec, () => { el.remove(); if (ent.bubble === el) ent.bubble = null; });
  }

  // 말을 걸면 몸짓으로 맞는다
  greet(id) { this.map.get('npc:' + id)?.model?.gesture?.(); }

  // 눈길과 발밑: 가까이 있는 이들은 상대를 바라보고, 울퉁불퉁한 땅에 발을 맞춘다
  _pose(ent, dist) {
    const m = ent.model;
    if (m.setSham) m.look = dist < 14 && this.me ? clamp(angleDiff(Math.atan2(this.me.x - ent.x, this.me.z - ent.z), ent.r), -1.3, 1.3) : 0;      // 허수아비가 슬며시 이쪽을 본다
    if (m.lookYaw === undefined) return;
    m.ground = dist < 22 && !ent.horse && this.game.world.quality !== 'low' && ent.y > -0.5 && !(ent.yOff > 0) && !(ent.hy > 0) && ent.leapY === undefined ? (ent.deck ? topAt : baseAt) : null;
    let t = null;
    if (!ent.dead) {
      if (ent.isMe) { const g = this.game.player?.target; t = g && !g.dead && this.map.get(g.id) === g && Math.hypot(g.x - ent.x, g.z - ent.z) < 16 ? g : null; }
      else if (this.talkTo?.ent === ent) t = this.talkTo;
      else if (dist < 7 && ent.kind === 'npc') t = this.me;
    }
    m.lookYaw = m.lookPitch = 0;
    if (!t) return;
    const d = Math.hypot(t.x - ent.x, t.z - ent.z), a = angleDiff(Math.atan2(t.x - ent.x, t.z - ent.z), ent.r);
    if (d < 0.6 || Math.abs(a) > 1.9) return;          // 등 뒤는 돌아보지 않는다
    m.lookYaw = a; m.lookPitch = clamp(Math.atan2(ent.y + ent.height * 0.88 - (t.y + t.height * 0.8), d) * 0.8, -0.4, 0.4);
  }

  _step(ent, dt) { if (ent.horse) this.game.riding.sit(ent, dt); else ent.model.update(this.game.dream.stiff(ent) ? 0 : dt * (ent.holdK ?? 1)); }

  // ---------------------------------------------------------- 매 프레임
  update(dt, camera) {
    this.clock += dt;
    const me = this.me;
    const w = window.innerWidth, h = window.innerHeight;
    const camPos = camera.position, camR = _camR.setFromMatrixColumn(camera.matrixWorld, 0);
    const showNames = state.settings.showNames;
    if (this.pending.length) {
      const due = this.pending.filter((e) => e.at <= this.clock);
      if (due.length) { this.pending = this.pending.filter((e) => e.at > this.clock); for (const e of due) { try { e.fn(); } catch (err) { console.error(err); } } }
    }
    const fx = this.game.fx;
    fx.density = this.game.world.quality === 'low' ? 0.55 : 1;
    this._dressQueue();
    this.game.riding.begin();
    this.contact.begin(this.game.world.sun.castShadow);
    const tags = this._tags ||= []; tags.length = 0;
    for (const ent of this.map.values()) {
      if (ent.beast || ent.altY !== undefined || ent.jump) this.game.forms.step(ent, dt);
      // 위치 보간 (내 캐릭터는 player.js 가 직접 움직인다)
      if (!ent.isMe && !ent.leap && !ent.jump && ent.kind !== 'npc' && ent.kind !== 'n' && ent.kind !== 'o') {
        const dx = ent.tx - ent.x, dz = ent.tz - ent.z;
        const d = Math.hypot(dx, dz);
        if (d > 14) { ent.x = ent.tx; ent.z = ent.tz; }
        // 멎어 있는 동안에는 자리도 멎었다가 한꺼번에 밀려난다
        else if (d > 0.001 && !(ent.hitstop > 0)) { const k = 1 - Math.exp(-dt * 13); ent.x += dx * k; ent.z += dz * k; }
        ent.r += angleDiff(ent.tr, ent.r) * (1 - Math.exp(-dt * 14));
        const mover = ent.horse || ent.model, ref = ent.kind === 'm' ? ent.def.speed : ent.horse || ent.kind === 'h' ? mover.refSpeed : ent.beast ? formSpeed(ent.beast, ent.altY !== undefined) : RUN_SPEED;
        if (ent.sink !== undefined && (ent.yOff || 0) !== ent.sink) { const y = ent.yOff || 0, st = dt * (ent.sinkV || (ent.sink < y ? 6 : 16) * Math.max(1, ent.height * 0.5)); ent.yOff = Math.abs(ent.sink - y) <= st ? ent.sink : y + Math.sign(ent.sink - y) * st; }
        const sp = Math.hypot(ent.x - ent.lastX, ent.z - ent.lastZ) / Math.max(dt, 0.001);
        ent.lastX = ent.x; ent.lastZ = ent.z;
        if (mover.van) mover.setMove(ent.dead || sp < 0.25 ? 0 : (mover.sp = (mover.sp || 0) + (Math.min(9, sp) - (mover.sp || 0)) * Math.min(1, dt * 8)));
        else mover.setMove?.(ent.dead || sp < ref * 0.1 ? 0 : clamp(sp / ref, 0, 1));
      }
      if (ent.kind !== 'npc' && ent.kind !== 'n' && ent.kind !== 'o' || ent.isMe) {
        if (ent.hy > 0 || ent.hvy > 0 || ent.fvx || ent.fvz) this._air(ent, dt);
        if (ent.kind === 'p' && !(ent.isMe && ent.beast === 'du')) this.game.forms.slip(ent, this.floorOf(ent));
        const gy = this.floorOf(ent) + (ent.yOff || 0);
        ent.y = gy;
        // 밀림 반동(용수철): 맞은 방향으로 살짝 밀리고 기울었다가 돌아온다
        let ox = 0, oz = 0, tiltX = 0, tiltZ = 0;
        if (ent.rc !== 0 || ent.rcv !== 0) {
          for (let h = ent.hitstop > 0 ? dt * 0.12 : dt; h > 1e-5; h -= 1 / 120) {      // 프레임이 느려도 터지지 않게 잘게 나눈다
            const st = Math.min(h, 1 / 120);
            ent.rcv += (-240 * ent.rc - 22 * ent.rcv) * st;
            ent.rc += ent.rcv * st;
          }
          if (Math.abs(ent.rc) < 0.002 && Math.abs(ent.rcv) < 0.05) { ent.rc = 0; ent.rcv = 0; }
          else if (!ent.dead) {
            ox = ent.rcx * ent.rc; oz = ent.rcz * ent.rc;
            const sr = Math.sin(ent.r), cr = Math.cos(ent.r), tk = ent.rc * 1.25;
            tiltX = (ent.rcx * sr + ent.rcz * cr) * tk;
            tiltZ = -(ent.rcx * cr - ent.rcz * sr) * tk;
          }
        }
        if (ent.fly) {
          const y = ent.fly, k = Math.sin(Math.PI * Math.min(1, y.t / y.dur)) * y.k, sr = Math.sin(ent.r), cr = Math.cos(ent.r);
          if (!(ent.hitstop > 0) && (y.t += dt) >= y.dur) ent.fly = null;
          tiltX += (y.dx * sr + y.dz * cr) * k; tiltZ -= (y.dx * cr - y.dz * sr) * k;
        }
        // 멎어 있는 동안 부르르 떤다
        if (ent.jit > 0) {
          if (ent.hitstop > 0) { ent.jitS = -ent.jitS; const j = ent.jit * ent.jitS * Math.min(1, ent.hitstop * 14); ox -= camR.x * j; oz -= camR.z * j; } else ent.jit = 0;
        }
        // 말을 탔으면 말을 세우고, 사람은 그 안장에 앉힌다(riding.sit)
        const body = ent.horse ? ent.horse.group : ent.group;
        body.position.set(ent.x + ox, gy + ent.hy, ent.z + oz);
        body.rotation.set(tiltX + (ent.pitch || 0) + (ent.horse || ent.kind === 'h' ? this.game.riding.slope(ent, dt) : 0), ent.r, tiltZ);
        // 발걸음 먼지 / 물 튀김
        const sdx = ent.x - ent.stepX, sdz = ent.z - ent.stepZ, sd = Math.hypot(sdx, sdz);
        if (sd > 0.001 && !ent.leap && ent.altY !== undefined) { ent.stepX = ent.x; ent.stepZ = ent.z; }
        else if (sd > 0.001 && !ent.leap) {
          ent.stepX = ent.x; ent.stepZ = ent.z;
          if (sd < 3 && !ent.dead) {
            // 다리가 있으면 발이 땅에 닿는 순간에, 없으면 움직인 거리마다
            ent.stepAcc += sd;
            const legs = ent.horse || ent.model, half = legs.legs ? Math.floor(legs.cyc * 2) : -1;
            if (!legs.van && (half < 0 ? ent.stepAcc > 0.9 + ent.radius * 0.9 : half !== ent.stepHalf)) {
              ent.stepAcc = 0; ent.stepHalf = half; ent.stepSide = half < 0 ? -ent.stepSide : half ? 1 : -1;
              const dme = me ? Math.hypot(ent.x - me.x, ent.z - me.z) : 99, big = ent.horse || ent.kind === 'h';
              if (big && gy > -0.3) this.game.riding.hoof(ent, half, legs.v, dme);
              if (dme < 30 && sd / Math.max(dt, 0.001) > 2.6 && !((ent.st & ST_STEALTH) && !ent.isMe)) {
                const ux = sdx / sd, uz = sdz / sd, side = ent.stepSide * 0.14 * (ent.kind === 'm' ? ent.radius * 1.6 : 1);
                const px = ent.x - ux * 0.25 - uz * side, pz = ent.z - uz * 0.25 + ux * side;
                if (gy < -0.1) fx.splash(px, pz, { size: big ? 1.3 : ent.kind === 'm' ? 0.6 + ent.radius * 0.6 : 0.8 });
                else {
                  _dir2[0] = -ux * 0.6; _dir2[1] = -uz * 0.6;
                  fx.dust(px, gy, pz, { n: big || ent.kind === 'm' && ent.radius > 0.9 ? 2 : 1, size: big ? 0.42 : ent.kind === 'm' ? 0.26 + ent.radius * 0.22 : 0.3, speed: 0.7, dir: _dir2, life: 0.42 });
                }
              }
            }
          }
        }
      }
      // 예약 연출
      if (ent.timeline.length) {
        for (let i = ent.timeline.length - 1; i >= 0; i--) {
          if (ent.timeline[i].at <= this.clock) { const ev = ent.timeline[i]; ent.timeline.splice(i, 1); try { ev.fn(); } catch (e) { console.error(e); } }
        }
      }
      const dist = me ? Math.hypot(ent.x - me.x, ent.z - me.z) : 0;
      if (ent.moodUntil) { if (this.clock > ent.moodUntil || ent.dead) { ent.moodUntil = 0; ent.plate?.classList.remove('mad'); } else if ((ent.moodT -= dt) <= 0) { ent.moodT = 0.12; fx.flames(ent.x, ent.y + ent.height * 0.4, ent.z, { n: 1, rad: ent.radius, size: 0.8 + ent.radius * 0.4, speed: 2.2, life: 0.5, color: '#ff3a2a', core: '#ffb07a' }); } }
      if (ent.cutUntil && this.clock > ent.cutUntil) this.setCut(ent, 0);
      if (ent.kind !== 'n' && ent.kind !== 'o' && dist < 45 && ent.group.visible && !(ent.kind === 'npc' && ent.model.standIn) && !ent.dead && !(ent.st & (ST_STEALTH | ST_SHADE)) && (ent.y > -0.2 || ent.altY !== undefined) && !ent.def?.ghost && !ent.fake && !(ent.jn && Math.abs(ent.yOff) > 0.4)) {
        if (ent.altY !== undefined) { const g = floorAt(ent.x, ent.z, ent.deck), k = 1 - Math.min(0.75, (ent.y - g) / 26); if (ent.beast !== 'su' && g > -0.2) this.contact.add(ent.x, g, ent.z, 0.62 * k); }
        else if (ent.horse?.van || ent.model.van) { const s = Math.sin(ent.r), c = Math.cos(ent.r); this.contact.add(ent.x, ent.y, ent.z, 1.1); this.contact.add(ent.x + s * 2.3, ent.y, ent.z + c * 2.3, 0.8); }
        else if (ent.horse || ent.kind === 'h') { const s = Math.sin(ent.r) * 0.5, c = Math.cos(ent.r) * 0.5; this.contact.add(ent.x + s, ent.y, ent.z + c, 0.72); this.contact.add(ent.x - s, ent.y, ent.z - c, 0.72); }
        else {
          this.contact.add(ent.x, ent.y, ent.z, ent.kind === 'm' ? 0.35 + ent.radius * 1.1 : 0.48);
          if (dist < 20) this.contact.feet(ent);
        }
      }
      const vast = !!ent.def?.ghost, far = dist > 70 && !vast;
      ent.group.visible = !far;
      if (ent.horse) ent.horse.group.visible = !far;
      if (ent.kind === 'h') this.game.riding.wild(ent, dt, dist);
      if (!far && ent.model.update) {
        // 타격 정지: 잠깐 동작이 거의 멎는다
        this._pose(ent, dist);
        ent.model.tickFlash?.(dt);
        if (ent.hitstop > 0) { ent.hitstop -= dt; this._step(ent, dt * 0.05); }
        else if (dist > 42 && ent.skipT === 0) ent.skipT = dt;      // 멀리 있으면 두 프레임에 한 번만 움직인다
        else { this._step(ent, dt + ent.skipT); ent.skipT = 0; }
        if (ent.trails) this._sampleTrails(ent, dt);
        if (ent.glow && !ent.dead && dist < 40) eliteGlow(this.game, ent, dt);
        if (ent.taint && !ent.dead && !ent.model.standIn && dist < 40) darkMist(this.game, ent, dt);
        if (ent.coldUntil > this.clock && !ent.dead && dist < 30) coldMist(this.game, ent, dt);
        else if (ent.rope && !(ent.coldUntil > this.clock)) { ent.rope.removeFromParent(); ent.rope = null; }
        // 멀리 있으면 외곽선을 끈다
        if (ent.model.setOutline) {
          const dc2 = (camPos.x - ent.x) * (camPos.x - ent.x) + (camPos.z - ent.z) * (camPos.z - ent.z);
          const q = this.game.world.quality, on = (q === 'low' ? 20 : q === 'mid' ? 38 : 47) + (vast ? 42 : 0);
          const want = dc2 < (ent.olOn ? (on + 7) * (on + 7) : on * on);
          if (want !== ent.olOn) { ent.olOn = want; ent.model.setOutline(want); ent.horse?.setOutline(want); }
          if (ent.kind === 'm') { const n = (q === 'low' ? 15 : q === 'mid' ? 22 : 30) + (vast ? 45 : ent.boss ? 8 : 0) + (ent.model._far ? -2 : 2); ent.model.setFar(dc2 > n * n); }
        }
      }

      if (ent.kind === 'o' && (ent.tx !== ent.x || ent.tz !== ent.z)) glide(ent, dt, (e) => this.floorOf(e));
      if (ent.kind === 'o' && ent.tr !== undefined && Math.abs(ent.tr - ent.r) > 0.002) { ent.r += angleDiff(ent.tr, ent.r) * (1 - Math.exp(-dt * 6)); ent.group.rotation.y = ent.r; }      // 겨누는 화차
      // NPC 는 가까이 온 플레이어를 바라본다
      if (ent.kind === 'npc' && me) {
        const want = this.talkTo?.ent === ent ? this.talkTo.r : dist < 7 ? Math.atan2(me.x - ent.x, me.z - ent.z) : ent.npc.r;
        ent.r += angleDiff(want, ent.r) * (1 - Math.exp(-dt * 5));
        ent.group.rotation.y = ent.r;
        // 범을 보면 뒷걸음친다
        if (ent.shy) {
          const s = ent.shy, on = s.t > this.clock, k = ent.shyK = (ent.shyK || 0) + ((on ? 1 : 0) - (ent.shyK || 0)) * (1 - Math.exp(-dt * (on ? 9 : 2.2))), d = Math.hypot(ent.x - s.x, ent.z - s.z) || 1;
          ent.group.position.x = ent.x + (ent.x - s.x) / d * k * 0.7; ent.group.position.z = ent.z + (ent.z - s.z) / d * k * 0.7; ent.group.rotation.x = -0.13 * k;
          if (!on && k < 0.01) { ent.shy = null; ent.shyK = 0; ent.group.position.set(ent.x, ent.group.position.y, ent.z); ent.group.rotation.x = 0; }
        }
      }

      // 이름표
      const pl = ent.plate;
      if (!pl) continue;
      let show = !far && showNames;
      // 꿈속 우두머리의 이름은 위쪽 막대에 있다. 허깨비가 이름표로 들통나지도 않는다
      if (ent.kind === 'm' && (state.run?.hunt && !state.run.has.twin || ent.mid === 'eoduksini')) show = false;
      else if (ent.kind === 'm') show = !ent.dead && !(ent.sink < 0 || ent.gone) && !(ent.st & (ST_STEALTH | ST_SHAM)) && !ent.deck === !me?.deck && (dist < 26 || ent.boss && dist < 60) && (showNames || ent.showHpUntil > this.clock);
      else if (ent.kind === 'n') show = ent.up && dist < 16;
      else if (ent.kind === 'o') show = ent.usable && dist < 18 && !ent.deck === !me?.deck;
      else if (ent.kind === 'e') show = !ent.dead && dist < 40;
      else if (ent.kind === 'h') show = dist < 32;
      else if (ent.kind === 'npc') show = dist < 34;
      else if (ent.isMe) show = false;
      else show = show && dist < 45 && !(ent.st & ST_STEALTH);
      if (show) {
        _v.set(ent.x, ent.y + ent.height + ent.lift + (ent.kind === 'n' ? 0.1 : 0.32), ent.z).project(camera);
        if (_v.z > 1 || _v.z < -1 || Math.abs(_v.x) > 1.1 || Math.abs(_v.y) > 1.15) show = false;
        else {
          const sx = (_v.x * 0.5 + 0.5) * w, sy = (-_v.y * 0.5 + 0.5) * h;
          pl.style.transform = `translate(${Math.round(sx)}px, ${Math.round(sy)}px) translate(-50%, -100%)`;
          if (ent.kind === 'm') pl.classList.toggle('hurt', ent.hp < ent.mhp || ent.showHpUntil > this.clock);
          const dc = Math.hypot(camPos.x - ent.x, camPos.z - ent.z);
          tags.push({ ent, pl, sx, sy, dc, a: dc > 30 ? clamp(1 - (dc - 30) / 16, 0.25, 1) : 1 });
        }
      }
      const disp = show ? '' : 'none';
      if (pl._disp !== disp) { pl.style.display = disp; pl._disp = disp; }
    }
    this.game.nm.shadows(this.contact); this.game.fest.shadows(this.contact); this.contact.end();
    if (tags.length) this._spreadTags(tags, me, camera, camPos, w, h);
  }

  // 이름표가 글자끼리, 화면 귀퉁이의 상태·임무·지도와, 내 캐릭터 얼굴과 겹치지 않게 뒤쪽 것부터 흐리게 한다
  _spreadTags(tags, me, camera, camPos, w, h) {
    if (!(this._boxT > this.clock)) {
      this._boxT = this.clock + 0.8;
      this._boxes = [...document.querySelectorAll('.hud-status, .hud-left, .hud-map, .hud-menu, .hud-boss:not(.hidden)')].map((e) => e.getBoundingClientRect()).filter((r) => r.width);
    }
    let mx = -999, my = 0, mh = 0, md = 0;
    if (me) {
      _v.set(me.x, me.y + me.height + (me.lift || 0), me.z).project(camera); mx = (_v.x * 0.5 + 0.5) * w; my = (-_v.y * 0.5 + 0.5) * h; md = Math.hypot(camPos.x - me.x, camPos.z - me.z);
      _v.set(me.x, me.y + (me.lift || 0), me.z).project(camera); mh = Math.max(20, (-_v.y * 0.5 + 0.5) * h - my);
    }
    tags.sort((p, q) => p.dc - q.dc);
    for (let i = 0; i < tags.length; i++) {
      const t = tags[i], hw = (t.pl._w ||= t.pl.offsetWidth || 0) / 2 || 34, x0 = t.sx - hw, x1 = t.sx + hw, y0 = t.sy - 17, y1 = t.sy;
      t.x0 = x0; t.x1 = x1; t.y0 = y0; t.y1 = y1;
      if (!t.ent.boss) {
        for (const r of this._boxes) if (x1 > r.left && x0 < r.right && y1 > r.top && y0 < r.bottom) t.a = 0;
        if (t.dc > md && x1 > mx - mh * 0.2 && x0 < mx + mh * 0.2 && y1 > my - 4 && y0 < my + mh * 0.8) t.a *= 0.22;
        for (let j = 0; j < i && t.a > 0; j++) { const o = tags[j]; if (o.a > 0.2 && x1 > o.x0 + 3 && x0 < o.x1 - 3 && y1 > o.y0 + 2 && y0 < o.y1 - 2) t.a = 0; }
      }
      const a = t.a.toFixed(2);
      if (t.pl._a !== a) { t.pl._a = a; t.pl.style.opacity = a; }
    }
  }

  // ---------------------------------------------------------- 조회
  // 투사체 연출용 충돌 검사. againstPlayers: 몬스터 탄(내 캐릭터에 맞는다)
  findHit(x, z, rad, againstPlayers, skip) {
    if (againstPlayers) {
      const me = this.me;
      if (me && !me.dead && !skip.has(me) && Math.hypot(me.x - x, me.z - z) < rad + 0.5) return me;
      for (const ent of this.crew) if (!ent.dead && !skip.has(ent) && Math.hypot(ent.x - x, ent.z - z) < rad + 0.5) return ent;
      return null;
    }
    const duel = state.duel;
    for (const ent of this.map.values()) {
      if (ent.dead || skip.has(ent)) continue;
      if (this.canHit(ent) || (ent.kind === 'p' && duel && !ent.isMe && (duel.a === ent.id || duel.b === ent.id))) {
        if (Math.hypot(ent.x - x, ent.z - z) < rad + ent.radius) return ent;
      }
    }
    return null;
  }

  // 나와의 레벨 차이(formulas.js 의 GAP). 시련처럼 세기를 따로 정하는 무대에서는 없다
  gapWith(lv) { return gapOf(state.run && !this.game.dun?.run && !this.game.dun?.stage ? 99 : state.me?.lv || 99, lv); }
  setGap(ent) { ent.gap = this.gapWith(ent.lv); ent.atk = ent.pow * ent.gap.take; }
  // 레벨이 오르면 둘레의 요괴를 다시 견준다
  regap() {
    const me = state.me?.lv || 1;
    for (const e of this.map.values()) {
      if (e.kind !== 'm' || !e.pow) continue;
      this.setGap(e); if (!e.plate || e.mid === 'gv_dummy') continue;
      const d = e.lv - me; for (const [k, on] of [['lv-red', d > GAP.free], ['lv-yellow', d >= 2 && d <= GAP.free], ['lv-grey', d <= -6]]) e.plate.classList.toggle(k, on);
    }
  }
  // 조건에 맞는 가장 가까운 적. 결투 중이면 상대도 포함
  nearestEnemy(x, z, maxDist, { dirYaw = null, cone = Math.PI, from = null, ok = null } = {}) {
    let best = null, bestScore = Infinity;
    const duel = state.duel;
    for (const ent of this.map.values()) {
      if (ent.dead || ent.isMe || ent.mid === 'gv_dummy' && state.run?.raid) continue;
      const hostile = this.canHit(ent) || (ent.kind === 'p' && duel && (duel.a === ent.id || duel.b === ent.id) && !(ent.st & ST_STEALTH));
      if (!hostile) continue;
      const dx = ent.x - x, dz = ent.z - z;
      const d = Math.hypot(dx, dz) - ent.radius;
      if (d > maxDist || (ent.kind === 'm' && ((ent.st & ST_STEALTH) && d > 5 || ent.sink < 0 || ent.gone))) continue;
      if (from && Math.hypot(ent.x - from.x, ent.z - from.z) > from.r) continue;
      let score = d;
      if (dirYaw !== null) {
        const off = Math.abs(angleDiff(Math.atan2(dx, dz), dirYaw));
        if (off > cone && d > 1.2) continue;
        score = d + off * 3.5;
      }
      if (score < bestScore && (!ok || ok(ent))) { bestScore = score; best = ent; }
    }
    return best;
  }

  // 그 자리 둘레의 살아 있는 몬스터 수
  countNear(x, z, r) {
    let n = 0;
    for (const e of this.map.values()) if (this.canHit(e) && Math.hypot(e.x - x, e.z - z) < r) n++;
    return n;
  }

  // 상호작용 후보: 가까운 NPC / 채집지
  nearestInteract(x, z, range) {
    let best = null, bestD = range;
    for (const ent of this.map.values()) {
      if (ent.kind === 'npc' || (ent.kind === 'n' && ent.up) || (ent.kind === 'o' && ent.usable && !ent.deck === !this.me?.deck) || (ent.kind === 'h' && !ent.fleeing && !ent.heldBy)) {
        const d = Math.hypot(ent.x - x, ent.z - z) - (ent.kind === 'npc' || ent.kind === 'h' ? 0.6 : ent.kind === 'o' ? ent.radius : 0);
        if (d < bestD) { bestD = d; best = ent; }
      }
    }
    return best;
  }

  // ---------------------------------------------------------- NPC 머리 위 표시(퀘스트)
  // 어떤 임무를 마친 뒤에야 나타나는 이는 그때까지 세상에 없는 것으로 친다
  _folkHere() {
    const done = state.quests?.done || []; this.npcs.length = 0;
    for (const ent of this._folk || []) { if (npcHere(ent.npc, done)) { this.npcs.push(ent); this.map.set(ent.id, ent); } else { this.map.delete(ent.id); ent.group.visible = false; ent.plate.style.display = ent.plate._disp = 'none'; } }
  }
  refreshNpcMarkers() {
    this._folkHere();
    const me = state.me;
    const q = state.quests || { active: {}, done: [] }, day = dayKey(serverNow());
    for (const ent of this.npcs) {
      let mark = '', cls = '';
      for (const quest of QUESTS) {
        const prog = q.active[quest.id];
        if (prog && quest.turnIn === ent.npc.id) {
          const done = quest.obj.every((o, i) => (o.type === 'collect' ? countItem(o.item) : prog[i] || 0) >= o.n);
          if (done) { mark = '?'; cls = 'ready'; break; }
          if (!mark) { mark = '?'; cls = 'wait'; }
        } else if (quest.rep) {      // 날마다 다시 받는 부탁은 다른 빛깔로
          if (!prog && !mark && me && quest.giver === ent.npc.id && me.lv >= quest.lv && questOpen(quest, q.done) && q.rep?.[quest.id] !== day) { mark = '!'; cls = 'rep'; }
        } else if (!prog && me && quest.giver === ent.npc.id && !q.done.includes(quest.id)
          && me.lv >= quest.lv && questOpen(quest, q.done)) {
          if (cls !== 'ready') { mark = '!'; cls = 'offer'; }
        }
      }
      if (!mark) { mark = ent.npc.roles.map((r) => ROLE_ICON[r]).filter(Boolean)[0] || ''; cls = 'role'; }
      const el = ent.plate.querySelector('.pl-mark');
      if (el._mark !== mark) { el._mark = mark; if (cls === 'role') el.innerHTML = mark; else el.textContent = mark; }
      el.className = 'pl-mark ' + cls;
      ent.mark = cls;
    }
  }
}

function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
export { esc };
void CLASSES;

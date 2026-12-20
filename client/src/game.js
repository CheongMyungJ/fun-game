// 게임 본체: 월드 생성, 프레임 루프, 서버 메시지 처리.
import { World3D } from './engine/world3d.js';
import { buildTerrain, createWater, groundAt } from './engine/terrain.js';
import { buildScatter } from './engine/scatter.js';
import { Grass } from './engine/grass.js';
import { Ambient } from './engine/ambient.js';
import { FollowCamera } from './engine/camera.js';
import { FX } from './engine/fx.js';
import { Input } from './input.js';
import { Entities, weaponTier } from './entities.js';
import { PlayerController } from './player.js';
import { Hud } from './ui/hud.js';
import { Sfx } from './sfx.js';
import { Music } from './music.js';
import { playAction, playMonsterAttack, playMonsterProjectiles, playHit, playDeath, playLevelUp, playDodge } from './combatfx.js';
import { initPanels, openPanel, closePanels, isPanelOpen } from './ui/panels.js';
import { net } from './net.js';
import { state, events, saveSettings } from './state.js';
import { CLASSES, getAction } from '@shared/classes.js';
import { areaAt, TOWNS } from '@shared/world.js';
import { DAY_LENGTH, INTERACT_RANGE, DODGE } from '@shared/constants.js';
import { ST_DEAD } from '@shared/protocol.js';

export class Game {
  constructor(canvas, uiRoot) {
    this.canvas = canvas;
    this.uiRoot = uiRoot;
    this.world = new World3D(canvas);
    this.cam = new FollowCamera(this.world.camera);
    this.fx = new FX(this.world.scene);
    this.sfx = new Sfx();
    this.music = new Music(this.sfx);
    this.touch = document.createElement('div');
    this.touch.id = 'touch';
    uiRoot.appendChild(this.touch);
    this.input = new Input(this.touch);
    this.ents = new Entities(this);
    this.player = new PlayerController(this);
    this.hud = new Hud(this);
    this.hud.show(false);
    this.dangers = [];          // 진행 중인 몬스터 공격 예고
    this.mode = 'idle';         // 'idle' | 'title' | 'play'
    this.ready = false;
    this.last = 0;
    this.areaAcc = 0;
    this.fpsAcc = 0; this.fpsN = 0; this.fpsLow = 0;
    this.titleT = 0;
    this.onExit = null;
    this.panelsReady = false;
    this._wire();
    this._netHandlers();
    this._loop = this._loop.bind(this);
    window.addEventListener('resize', () => this.world.resize());
    window.addEventListener('orientationchange', () => setTimeout(() => this.world.resize(), 250));
    document.addEventListener('visibilitychange', () => { this.last = 0; });
  }

  // ---------------------------------------------------------- 월드 생성
  async init(onProgress = () => {}) {
    const scene = this.world.scene;
    this.terrain = await buildTerrain(scene, (p) => onProgress(p * 0.8));
    const water = createWater(this.terrain.heightTex);
    scene.add(water);
    this.world.waterMat = water.material;
    onProgress(0.85);
    await new Promise((r) => setTimeout(r, 0));
    this.applyQuality(state.settings.quality, true);
    this.scatter = buildScatter(scene, this.world, { low: this.world.quality === 'low' });
    this.grass = new Grass(scene, this.world.quality);
    this.ambient = new Ambient(scene, this.world.quality);
    onProgress(0.95);
    await new Promise((r) => setTimeout(r, 0));
    this.ents.spawnNpcs();
    this.world.applyShadows(state.settings.shadows);
    this.world.setDay(0.72);
    this.ready = true;
    onProgress(1);
    requestAnimationFrame(this._loop);
  }

  applyQuality(q, initial = false) {
    let name = q;
    if (q === 'auto' || !q) {
      const small = Math.min(window.innerWidth, window.innerHeight) < 500;
      const cores = navigator.hardwareConcurrency || 4;
      name = cores <= 4 && small ? 'low' : 'mid';
      this.autoQuality = true;
    } else this.autoQuality = false;
    this.world.setQuality(name);
    this.grass?.setQuality(this.world.quality);
    this.ambient?.setQuality(this.world.quality);
    if (!initial) this.world.applyShadows(state.settings.shadows);
  }
  setQuality(q) { this.applyQuality(q); }

  // ---------------------------------------------------------- 화면 전환
  startTitle() {
    this.mode = 'title';
    this.scatter?.setFade(2);
    this.scatter?.setHole(0, 0, 0, 0);
    this.music.setMood('title'); this.music.start();
    this.hud.show(false);
    this.ents.platesEl.classList.add('hidden');
    this.touch.style.display = 'none';
  }

  // 접속 완료 후 호출. 세션이 끝나면(로그아웃/끊김) 사유 문자열로 resolve
  play() {
    return new Promise((resolve) => {
      const me = state.me;
      this.ents.clear();
      this.dangers.length = 0;
      const ent = this.ents.addMe(me);
      this.player.bind(ent);
      this.cam.initialized = false;
      this.cam.yaw = (me.r || 0);
      if (!this.panelsReady) {
        initPanels({ game: { logout: () => this.logout(), setQuality: (q) => this.setQuality(q), getPlayerPos: () => ({ x: state.me.x, z: state.me.z, r: state.me.r }) } });
        this.panelsReady = true;
      }
      this.hud.show(true);
      this.hud.refreshAll();
      this.ents.platesEl.classList.remove('hidden');
      this.touch.style.display = '';
      this.ents.refreshNpcMarkers();
      state.area = null;
      this.areaAcc = 1;
      this.mode = 'play';
      this.onExit = (reason) => {
        this.onExit = null;
        this.mode = 'title';
        closePanels();
        this.hud.show(false);
        this.ents.platesEl.classList.add('hidden');
        this.touch.style.display = 'none';
        this.input.reset();
        this.ents.clear();
        this.player.reset();
        this.player.ent = null;
        state.me = null;
        resolve(reason);
      };
    });
  }

  logout() {
    net.close();
    if (this.onExit) this.onExit('');
  }

  // ---------------------------------------------------------- 입력 연결
  _wire() {
    this.input.onCamRotate = (dx, dy) => this.cam.rotate(dx, dy, state.settings.camSens || 1);
    this.input.onCamZoom = (d) => this.cam.zoom(d);
    this.input.onKey = (a, down) => {
      if (this.mode !== 'play') return;
      const p = this.player;
      if (a === 'attack') { p.attackHeld = down && !isPanelOpen(); if (down && !isPanelOpen()) p.tryBasic(); return; }
      if (!down) return;
      if (a === 'close') { closePanels(); return; }
      if (isPanelOpen()) return;
      if (a[0] === 's' && a.length === 2) p.trySkillIndex(+a[1]);
      else if (a === 'dodge') p.tryDodge();
      else if (a === 'interact') p.interact();
      else if (a === 'auto') p.setAuto(!state.auto);
      else if (a === 'potHp') p.usePotion('hp');
      else if (a === 'potMp') p.usePotion('mp');
      else if (a === 'chat') this.hud.openChat();
      else if (['inventory', 'character', 'map', 'quests'].includes(a)) openPanel(a);
    };
    this.ents.onPlateTap = (ent) => {
      const me = this.ents.me;
      if (!me || this.mode !== 'play') return;
      if (ent.kind === 'npc') {
        if (Math.hypot(ent.x - me.x, ent.z - me.z) < INTERACT_RANGE + 1.5) { this.input.reset(); openPanel('npc', ent.npc.id); }
        else events.emit('sys', { text: `${ent.npc.name}에게 가까이 가서 말을 거세요.`, kind: 'info' });
      } else if (ent.kind === 'p') {
        this.input.reset();
        openPanel('player', { id: ent.id, name: ent.name, classId: ent.classId, lv: ent.lv });
      }
    };
    this.fx.findHit = (x, z, rad, hostile, skip) => this.ents.findHit(x, z, rad, hostile, skip);
    events.on('eq', () => { const me = this.ents.me; if (me) me.model.setWeaponTier?.(weaponTier(state.eq.weapon)); });
    events.on('q', () => this.ents.refreshNpcMarkers());
    events.on('inv', () => this.ents.refreshNpcMarkers());
    events.on('levelup', () => this.ents.refreshNpcMarkers());
    events.on('disconnect', () => { if (this.onExit) this.onExit('서버와의 연결이 끊어졌습니다.'); });
    events.on('fatal', (m) => { net.close(); if (this.onExit) this.onExit(m.msg || '연결이 종료되었습니다.'); });
    events.on('enh', (m) => this.sfx.play(m.ok ? 'levelup' : 'fail'));
  }

  // ---------------------------------------------------------- 서버 메시지
  _netHandlers() {
    const E = this.ents;
    net.on('enter', (m) => { for (const e of m.e) E.enter(e); });
    net.on('leave', (m) => {
      for (const id of m.ids) {
        const ent = E.get(id);
        if (ent && this.player.target === ent) this.player.target = null;
        E.leave(id);
      }
    });
    net.on('snap', (m) => E.snap(m.s));
    net.on('cast', (m) => {
      const ent = E.get(m.id);
      if (!ent || ent.isMe || ent.kind !== 'p') return;
      if (m.k === 'dodge') { ent.r = ent.tr = m.r; ent.model.play?.('dodge', DODGE.dur); playDodge(this, ent, m.r); return; }
      const cls = CLASSES[ent.classId], def = getAction(ent.classId, m.k);
      if (!cls || !def) return;
      ent.tx = m.x; ent.tz = m.z;
      if (Math.hypot(ent.x - m.x, ent.z - m.z) > 3) { ent.x = m.x; ent.z = m.z; }
      playAction(this, ent, cls, def, m.r, m.d);
    });
    net.on('matk', (m) => { const ent = E.get(m.id); if (ent && ent.kind === 'm') playMonsterAttack(this, ent, m); });
    net.on('proj', (m) => playMonsterProjectiles(this, E.get(m.id), m));
    net.on('hit', (m) => this.onHit(m));
    net.on('miss', (m) => { const g = E.get(m.g); if (g) this.hud.damage(g, 0, 'miss'); });
    net.on('hp', (m) => {
      const ent = E.get(m.id);
      if (!ent || ent.isMe) return;
      if (m.mhp) ent.mhp = m.mhp;
      ent.hp = m.hp;
      E._setHpBar(ent);
    });
    net.on('die', (m) => {
      const ent = E.get(m.id);
      if (!ent) return;
      ent.dead = true; ent.hp = 0; ent.timeline.length = 0;
      ent.model.setDead?.(true);
      this.dangers = this.dangers.filter((d) => d.id !== ent.id);
      if (ent.atkFx) { ent.atkFx.dead = true; ent.atkFx = null; }
      if (this.player.target === ent) this.player.target = null;
      playDeath(this, ent);
      if (ent.isMe) {
        state.me.dead = true; state.me.hp = 0;
        this.player.reset(); this.player.ent = ent; this.player.cls = CLASSES[state.me.classId];
        if (state.auto) this.player.setAuto(false);
        closePanels();
        this.hud.refreshMe(); this.hud.showDeath();
        this.sfx.play('die');
      }
    });
    net.on('revive', (m) => {
      const ent = E.get(m.id);
      if (!ent) return;
      ent.dead = false; ent.hp = m.hp;
      ent.model.setDead?.(false);
      E._setHpBar(ent);
      if (ent.isMe) {
        state.me.dead = false; state.me.hp = m.hp;
        this.player.forcePos(m.x, m.z);
        this.hud.hideDeath(); this.hud.refreshMe();
      } else { ent.x = ent.tx = m.x; ent.z = ent.tz = m.z; }
      this.fx.pillar(m.x, m.z, { color: '#bfe8ff' });
    });
    net.on('st', (m) => {
      const ent = E.get(m.id);
      if (!ent) return;
      E.setState(ent, m.st);
      if (ent.kind === 'm' && !(m.st & ST_DEAD) && ent.dead) { ent.dead = false; ent.model.setDead?.(false); }
    });
    net.on('lvup', (m) => {
      const ent = E.get(m.id);
      if (!ent) return;
      ent.lv = m.lv;
      playLevelUp(this, ent);
      ent.model.play?.('cheer', 1.0);
      if (ent.isMe || Math.hypot(ent.x - E.me.x, ent.z - E.me.z) < 30) this.sfx.play('levelup');
      const sp = ent.plate?.querySelector('.pl-name span');
      if (sp) sp.textContent = 'Lv.' + m.lv;
    });
    net.on('look', (m) => { const ent = E.get(m.id); if (ent && ent.kind === 'p') ent.model.setWeaponTier?.(m.w); });
    net.on('pos', (m) => { if (this.player.ent) this.player.forcePos(m.x, m.z, m.r); });
    net.on('castNo', (m) => this.player.castDenied(m.k));
    net.on('gather', (m) => this.player.onGather(m));
    net.on('node', (m) => { const ent = E.get(m.id); if (ent && ent.node) { ent.up = !!m.up; ent.node.setUp(ent.up); } });
    net.on('fish', (m) => this.player.onFish(m));
    net.on('duel', (m) => events.emit('duel', m));
  }

  onHit(m) { playHit(this, m); }

  // ---------------------------------------------------------- 프레임
  _loop(t) {
    requestAnimationFrame(this._loop);
    if (!this.ready) return;
    const now = t / 1000;
    let dt = this.last ? now - this.last : 0.016;
    this.last = now;
    if (dt > 0.1) dt = 0.1;
    if (dt <= 0) return;
    if (this.mode === 'play') this._play(dt);
    else if (this.mode === 'title') this._title(dt);
    else return;
    this.world.render();
  }

  _title(dt) {
    // 마을을 천천히 도는 배경 화면
    this.titleT += dt;
    const t = TOWNS[0], a = this.titleT * 0.05 + 2.2;
    const cam = this.world.camera;
    const cx = t.x + Math.sin(a) * 68, cz = t.z + Math.cos(a) * 68;
    cam.position.set(cx, Math.max(groundAt(cx, cz), t.h) + 24, cz);
    cam.lookAt(t.x, t.h + 4, t.z);
    cam.updateMatrixWorld();
    this.world.setDay(0.64);
    this.ents.me = null;
    for (const ent of this.ents.npcs) ent.model.update?.(dt);
    this.world.update(dt, { x: t.x, y: t.h, z: t.z });
    this.grass.update(cx + (t.x - cx) * 0.4, t.h, cz + (t.z - cz) * 0.4);
    this.ambient.update(dt, cam, this.world.night, this.canvas.height);
    this._cull(cam.position.x, cam.position.z);
  }

  _play(dt) {
    const me = this.ents.me;
    if (!me || !state.me) return;
    const panel = isPanelOpen();
    if (panel && this.input.enabled) this.input.reset();
    this.input.enabled = !panel;

    this.player.update(dt);
    const y = Math.max(groundAt(me.x, me.z), -0.9);
    this.cam.update(dt, me.x, y, me.z);
    this.scatter.setFade(this.cam.curDist);
    this.world.camera.updateMatrixWorld();
    this._setHole(me.x, y + 1.0, me.z);
    this.ents.update(dt, this.world.camera);
    this.fx.update(dt);

    // 낮밤
    state.day = (state.day + dt / DAY_LENGTH) % 1;
    this.world.setDay(state.day);
    this.world.update(dt, { x: me.x, y, z: me.z });
    this.grass.update(me.x, y, me.z);
    this.ambient.update(dt, this.world.camera, this.world.night, this.canvas.height);
    this._cull(me.x, me.z);

    // 만료된 예고 정리
    if (this.dangers.length) { const c = this.ents.clock; this.dangers = this.dangers.filter((d) => d.until > c - 0.1); }

    // 현재 지역
    this.areaAcc += dt;
    if (this.areaAcc > 0.5) {
      this.areaAcc = 0;
      const a = areaAt(me.x, me.z);
      if (!state.area || state.area.id !== a.id) { state.area = a; events.emit('zone', a); }
      // 배경 음악 분위기: 마을 / 들판 / 험한 곳 / 밤
      this.music.setMood(a.kind === 'town' ? 'town' : a.lv && a.lv[0] >= 9 ? 'wild' : this.world.night > 0.6 ? 'night' : 'field');
    }
    this.hud.update(dt);
    this._autoQuality(dt);
  }

  // 캐릭터를 가리는 나무·건물을 비쳐 보이게: 캐릭터의 화면 위치와 거리를 지우기 셰이더에 알린다
  _setHole(x, y, z) {
    const cam = this.world.camera, v = this._hv || (this._hv = cam.position.clone());
    v.set(x, y, z).applyMatrix4(cam.matrixWorldInverse);
    const depth = -v.z;
    if (depth < 0.5) { this.scatter.setHole(0, 0, 0, 0); return; }
    v.applyMatrix4(cam.projectionMatrix);
    const w = this.canvas.width, h = this.canvas.height;
    const r = (1.25 / (depth * Math.tan((cam.fov * Math.PI) / 360))) * (h / 2);
    this.scatter.setHole((v.x * 0.5 + 0.5) * w, (v.y * 0.5 + 0.5) * h, r, depth);
  }

  _cull(x, z) {
    const vd = this.world.viewDist;
    if (this.terrain) for (const c of this.terrain.chunks) c.mesh.visible = Math.hypot(c.cx - x, c.cz - z) < vd + 80;
    if (this.scatter) this.scatter.update(x, z, vd);
  }

  // 자동 품질: 프레임이 계속 낮으면 한 단계 내린다
  _autoQuality(dt) {
    if (!this.autoQuality) return;
    this.fpsAcc += dt; this.fpsN++;
    if (this.fpsAcc < 4) return;
    const fps = this.fpsN / this.fpsAcc;
    this.fpsAcc = 0; this.fpsN = 0;
    if (fps < 26) this.fpsLow++; else this.fpsLow = 0;
    if (this.fpsLow >= 2 && this.world.quality !== 'low') {
      this.world.setQuality(this.world.quality === 'high' ? 'mid' : 'low');
      this.grass.setQuality(this.world.quality);
      this.ambient.setQuality(this.world.quality);
      this.world.applyShadows(state.settings.shadows);
      this.fpsLow = 0;
    }
  }
}
void saveSettings;

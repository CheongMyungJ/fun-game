// 게임 본체: 월드 생성, 프레임 루프, 서버 메시지 처리.
import { LOD } from './models/level.js';
import { anvilOpen } from './ui/anvil.js';
import { faceRoomOpen } from './ui/facedit.js';
import { clayOpen } from './ui/clay.js';
import { World3D, pickQuality } from './engine/world3d.js';
import { buildTerrain, createWater, groundAt } from './engine/terrain.js';
import { buildScatter, buildingHeightAt } from './engine/scatter.js';
import { Grass } from './engine/grass.js';
import { Ambient } from './engine/ambient.js';
import { TownLife } from './townlife.js';
import { Home } from './home.js';
import { Inn } from './inn.js';
import { Emotes } from './emotes.js';
import { Photo } from './photo.js';
import { Tale } from './tale.js';
import { Bench } from './bench.js';
import { FollowCamera } from './engine/camera.js';
import { FX } from './engine/fx.js';
import { Input } from './input.js';
import { Entities } from './entities.js';
import { PlayerController } from './player.js';
import { Hud } from './ui/hud.js';
import { Sfx } from './sfx.js';
import { Music } from './music.js';
import { moodOf } from './music/where.js';
import { playMend, playSal, playAction, playMonsterAttack, playMonsterProjectiles, playHit, playDeath, playLevelUp, playDodge, playHazard, playForm, clearHazards, playEvade, playBroken, playPhase, playPerk, playCold, cancelMonsterAttack } from './combatfx.js';
import { untilContact } from './impact.js';
import { playPull, makeCrow } from './reedfx.js';
import { playBolt, playPop, darkness } from './mirifx.js';
import { Arts } from './arts.js';
import { Dungeon } from './dungeon.js';
import { Mare } from './mare.js';
import { Jine } from './jine.js';
import { Gogae } from './gogae.js';
import { Gwimun } from './gwimun.js';
import { initPanels, openPanel, closePanels, resetPanels, isPanelOpen } from './ui/panels.js';
import { net } from './net.js';
import { state, events, setToken } from './state.js';
import { Navigator } from './nav.js';
import { Riding } from './riding.js';
import { Forms } from './forms.js';
import { Brush } from './talisman.js';
import { Pets } from './pets.js';
import { Duo } from './duo.js';
import { Eosa } from './eosa.js';
import { Wilds } from './engine/wilds.js';
import { Netting } from './netting.js';
import { Angler } from './angling.js';
import { BeatHud } from './ui/anglehud.js';
import { Prologue } from './prologue.js';
import { Coach } from './ui/coach.js';
import { showOverlay, hideOverlay } from './ui/overlay.js';
import { reportError, setGpuName } from './report.js';
import { updateIfNew, markResume } from './version.js';
import { CLASSES, kitOf, getAction } from '@shared/classes.js';
import { resolveAction } from '@shared/growth.js';
import { starsOf } from '@shared/stars.js';
import { areaAt, TOWNS, TOWN_BY_ID, isNorth, isDusk, isMiri, SPRINGS } from '@shared/world.js';
import { NorthScene } from './engine/north.js';
import { StarLand } from './engine/starland.js';
import { EVENT } from '@shared/fieldevents.js';
import { DAY_LENGTH, INTERACT_RANGE, DODGE } from '@shared/constants.js';
import { MONSTERS } from '@shared/monsters.js';
import { DUNGEONS } from '@shared/dungeons.js';
import { warmMonsters } from './models/bank.js';
import { WEATHER, weatherAt } from '@shared/weather.js';
import { Weather } from './engine/weather.js';
import { TitleScene, TITLE_DAY, DUSK_DAY, STAR_DAY } from './engine/titlescene.js';
import { Fold } from './fold/index.js';
import { Sangun } from './sangun/index.js';
import { Trace } from './trace.js';
import { Sights } from './sights.js';
import { Acts } from './acts/acts.js';
import { Dream } from './dream/index.js';
import { Arena } from './arena/index.js';
import { Flank } from './flank.js';
import { Ledger } from './ledger.js';
import { RelicFx } from './relicfx.js';
import { NightMarket } from './nm/index.js';
import { Fest } from './fest/index.js';
import { Vil } from './gv/index.js';
import { Caravan } from './van/index.js';
import { Chukji } from './chukji.js';
import { ST_COMBAT, ST_DEAD } from '@shared/protocol.js';
import { markCode } from '@shared/gvil.js';

// 던전 자료 어디든 적힌 몬스터 이름을 모은다
const mobsIn = (d) => [...new Set((JSON.stringify(d || {}).match(/"[a-z_]+"/g) || []).map((k) => k.slice(1, -1)).filter((k) => MONSTERS[k] && !['shade', 'man'].includes(MONSTERS[k].look?.arch)))];

const DRY = { k: 'clear', v: 0 };
export class Game {
  constructor(canvas, uiRoot) {
    this.canvas = canvas;
    this.uiRoot = uiRoot;
    this.world = new World3D(canvas, pickQuality(state.settings.quality));
    this.cam = new FollowCamera(this.world.camera);
    this.fx = new FX(this.world.scene);
    this.sfx = new Sfx();
    this.music = new Music(this.sfx);
    this.touch = document.createElement('div');
    this.touch.id = 'touch';
    uiRoot.appendChild(this.touch);
    this.input = new Input(this.touch);
    this.ents = new Entities(this);
    this.arts = new Arts(this);
    this.dun = new Dungeon(this); this.mare = new Mare(this);
    this.player = new PlayerController(this);
    this.nav = new Navigator(this);
    this.hud = new Hud(this);
    this.jine = new Jine(this); this.gogae = new Gogae(this); this.gwimun = new Gwimun(this); this.coach = new Coach(this);
    this.pro = new Prologue(this);
    this.riding = new Riding(this);
    this.forms = new Forms(this); this.brush = new Brush(this);
    this.angler = new Angler(this); this.netting = new Netting(this);
    this.beat = new BeatHud(this.hud.el, () => this.player.hitBeat());
    this.home = new Home(this); this.vil = new Vil(this);
    this.inn = new Inn(this);
    this.emotes = new Emotes(this); this.photo = new Photo(this); this.tale = new Tale(this); this.fold = new Fold(this); this.tg = new Sangun(this); this.nm = new NightMarket(this); this.fest = new Fest(this); this.caravan = new Caravan(this); this.chuk = new Chukji(this); this.trace = new Trace(this); this.sights = new Sights(this); this.acts = new Acts(this); this.dream = new Dream(this); this.arena = new Arena(this); this.relics = new RelicFx(this); this.flank = new Flank(this, uiRoot); this.ledger = new Ledger(); this.pets = new Pets(this); this.duo = new Duo(this); this.eosa = new Eosa(this);
    this.hud.show(false);
    this.dangers = [];          // 진행 중인 몬스터 공격 예고
    this.mode = 'idle';         // 'idle' | 'title' | 'play' | 'hold'(다시 접속하는 중)
    this.ready = false;
    this.last = 0; this.lastT = 0;
    this.frameErrors = 0;
    this.ctxLost = false;
    this.saving = false;        // 절전 모드(화면을 그리지 않는다)
    this.retry = null;          // 다시 접속하는 작업
    this.areaAcc = 0;
    this.fpsAcc = 0; this.fpsN = 0; this.fpsLow = 0;
    this.titleT = 0;
    this.slowT = 0; this.slowK = 1; this.debt = 0;      // 순간 느려짐(간파, 자세 무너짐, 필살기)
    this.eventT = 0;
    this.onExit = null;
    this.panelsReady = false;
    this._wire();
    this._netHandlers();
    this._loop = this._loop.bind(this);
    window.addEventListener('resize', () => this.world.resize());
    window.addEventListener('orientationchange', () => setTimeout(() => this.world.resize(), 250));
    document.addEventListener('visibilitychange', () => { this.last = 0; this.sfx.setHidden(document.visibilityState !== 'visible'); });
    this._watchContext();
  }

  // 기기가 그래픽 메모리를 거둬 가면(다른 앱을 쓰다 돌아왔을 때) 되살아나기를 기다린다
  _watchContext() {
    const gl = this.world.renderer.getContext();
    try {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      setGpuName(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    } catch { /* 이름을 숨기는 브라우저 */ }
    let timer = 0;
    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.ctxLost = true;
      reportError('WebGL context lost', '', this.mode);
      showOverlay({ title: '그래픽을 되살리는 중…', spin: true });
      clearTimeout(timer);
      timer = setTimeout(() => { if (this.ctxLost) showOverlay({ title: '그래픽이 멈췄습니다', text: '화면을 다시 읽으면 하던 곳에서 이어집니다.', buttons: [['다시 읽기', () => { if (state.me) markResume(state.charId); location.reload(); }, 'primary']] }); }, 6000);
    });
    this.canvas.addEventListener('webglcontextrestored', () => {
      this.ctxLost = false;
      clearTimeout(timer);
      hideOverlay();
      this.last = 0;
      this.world.post.forget();
      this.world.resize();
      this.world.applyShadows(state.settings.shadows);
    });
  }

  // ---------------------------------------------------------- 월드 생성
  async init(onProgress = () => {}) {
    const scene = this.world.scene;
    this.terrain = await buildTerrain(scene, (p) => onProgress(p * 0.8));
    const water = createWater(this.terrain.heightTex);
    scene.add(water);
    this.world.waterMat = water.material;
    this.north = new NorthScene(this.world, water.material, this.fx); this.starland = new StarLand(this.world, this.fx);
    onProgress(0.85);
    await new Promise((r) => setTimeout(r, 0));
    this.applyQuality(state.settings.quality, true);
    this.scatter = buildScatter(scene, this.world, { low: this.world.quality === 'low' });
    this.grass = new Grass(scene, this.world.quality);
    this.ambient = new Ambient(scene, this.world.quality);
    this.weather = new Weather(this.world, this.world.quality);
    this.weather.onThunder = (sec) => this.sfx.thunder(sec);
    this.townlife = new TownLife(this);
    this.home.init(); this.vil.init();
    this.wilds = new Wilds(this);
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
    const name = pickQuality(q);
    this.autoQuality = name !== q;
    this.world.setScale(1);
    this.world.setQuality(name); LOD.scale = { low: 0.55, mid: 0.8 }[this.world.quality] || 1;
    this.grass?.setQuality(this.world.quality);
    this.ambient?.setQuality(this.world.quality);
    this.weather?.setQuality(this.world.quality);
    if (!initial) this.world.applyShadows(state.settings.shadows);
  }
  setQuality(q) { this.applyQuality(q); }
  // 성능 재기: 저장하지 않고 품질·해상도·그림자를 잠시 바꾼다
  force(name, scale, shadows) {
    this.autoQuality = false;
    this.world.scale = scale; this.world.setQuality(name);
    for (const x of [this.grass, this.ambient, this.weather]) x?.setQuality(name);
    this.world.applyShadows(shadows);
  }

  // 순간 느려짐: sec 동안 k 배속. 밀린 시간은 곧 따라잡아 서버의 흐름과 다시 맞춘다
  // free: 밀린 시간을 따라잡지 않는다(우두머리를 쓰러뜨려 더 맞출 것이 없을 때)
  slow(sec, k, free = false) { if (this.debt < 0.12 || free) { this.slowT = Math.max(this.slowT, sec); this.slowK = k; this.slowFree = free; } }
  _warp(dt) {
    if (this.slowT > 0) { this.slowT -= dt; const d = dt * this.slowK; if (!this.slowFree) this.debt += dt - d; return d; }
    if (this.debt > 0) { const x = Math.min(this.debt, dt * 0.7); this.debt -= x; return dt + x; }
    return dt;
  }

  // ---------------------------------------------------------- 화면 전환
  startTitle() {
    this.mode = 'title';
    warmMonsters(['sangun', 'imp', 'boar']);
    this.scatter?.setFade(2);
    this.scatter?.setHole(0, 0, 0, 0);
    this.music.setMood('title'); this.music.start();
    this.hud.show(false);
    this.ents.platesEl.classList.add('hidden');
    this.touch.style.display = 'none';
  }

  // 접속 완료 후 호출. 세션이 끝나면(로그아웃/끊김) 사유 문자열로 resolve. 연결이 잠깐 끊긴 것은 안에서 다시 잇는다
  play() {
    return new Promise((resolve) => {
      if (!this.panelsReady) {
        initPanels({ game: { app: this, nav: this.nav, riding: this.riding, tale: this.tale, forms: this.forms, brush: this.brush, logout: (why) => this.logout(why), setQuality: (q) => this.setQuality(q), measure: () => (this.bench ||= new Bench(this)).start(), getPlayerPos: () => ({ x: state.me.x, z: state.me.z, r: state.me.r }) } });
        this.panelsReady = true;
      }
      this._enter(false);
      this.onExit = (reason) => {
        this.onExit = null;
        this.retry = null;
        this.mode = 'title';
        if (!this.ctxLost) hideOverlay();
        net.close();
        resetPanels();
        if (this.saving) this.hud.setSaving(false);
        if (this.player.ent) this.player.halt();     // 낚시·채집 알림도 함께 거둔다
        this.nav.stop();
        this.hud.show(false);
        this.ents.platesEl.classList.add('hidden');
        this.touch.style.display = 'none';
        this.input.reset();
        this.fold.clear(); this.tg.clear(); this.jine.clear(); this.gogae.clear(); this.gwimun.clear(); this.nm.clear(); this.fest.clear(); this.caravan.clear(); this.trace.clear(); this.dream.clear(); this.arena.clear(); this.relics.clear(); this.flank.clear(); this.eosa.clear(); this.tale.close(); this.photo.close(false); this.emotes.clear(); this.home.clear(); this.vil.clear(); this.ents.clear(); this.arts.clear(); this.dun.clear(); this.riding.clear(); this.angler.reset(); this.netting.clear(); this.forms.reset(); this.brush.clear(); this.pets.clear(); this.duo.clear();
        this.pro.clear(); this.coach.reset();
        this.player.reset();
        this.player.ent = null;
        state.me = null;
        resolve(reason);
      };
    });
  }

  // 받은 상태(state.me 등)로 화면을 처음부터 다시 꾸민다
  _enter(resumed) {
    const me = state.me;
    this.fold.clear(); this.tg.clear(); this.jine.clear(); this.gogae.clear(); this.gwimun.clear(); this.nm.clear(); this.fest.clear(); this.caravan.clear(); this.trace.clear(); this.dream.clear(); this.arena.clear(); this.relics.clear(); this.flank.clear(); this.eosa.clear(); this.tale.close(); this.photo.close(false); this.emotes.clear(); this.home.clear(); this.vil.clear(); this.ents.clear(); this.arts.clear(); this.dun.clear(); this.riding.clear(); this.angler.reset(); this.netting.clear(); this.forms.reset(); this.brush.clear(); this.pets.clear(); this.duo.clear();
    this.nav.stop();
    this.dangers.length = 0;
    this.slowT = this.debt = 0;
    this.fx.clear?.();
    const ent = this.ents.addMe(me);
    this.ents.folkNear(me.x, me.z, 0, true);
    this.player.bind(ent);
    if (!resumed) { this.cam.initialized = false; this.cam.yaw = (me.r || 0); }
    this.hud.show(true);
    this.hud.refreshAll(resumed);
    this.ents.platesEl.classList.remove('hidden');
    this.touch.style.display = '';
    this.ents.refreshNpcMarkers(); this.forms.warm(); this.wilds.refresh();
    state.area = null;
    this.areaAcc = 1;
    this.mode = 'play'; this.stage?.hide();
    this.coach.reset(); this.pro.enter();
  }

  logout(why = '') {
    net.close();
    if (this.onExit) this.onExit(why);
  }

  // ---------------------------------------------------------- 끊김·다시 접속
  _onDisconnect({ code, err }) {
    if (!this.onExit) return;
    // 서버가 까닭을 밝히고 끊었으면(추방, 다른 곳에서 접속) 다시 접속하지 않는다
    if (err && err.code !== 'busy') {
      if (err.code === 'auth') setToken(null);
      this.onExit(err.msg || '연결이 종료되었습니다.');
      return;
    }
    this._reconnect(code === 1012);
  }

  async _reconnect(restart) {
    if (this.retry) return;
    const job = this.retry = { wake: null };
    const auto = state.auto;
    this.mode = 'hold';
    this.input.reset();
    this.player.halt();
    this.nav.stop();
    this.dangers.length = 0;
    closePanels();
    const leave = ['처음 화면으로', () => { if (this.retry === job && this.onExit) this.onExit(''); }];
    const spin = (n) => showOverlay({
      title: restart ? '서버를 새로 고치는 중입니다' : '연결이 끊어져 다시 접속하는 중…',
      text: restart ? '잠시만 기다리면 하던 곳에서 이어집니다.' : n > 3 ? '통신이 약하거나 서버가 깨어나는 중입니다. 연결되면 하던 곳에서 이어집니다.' : '', spin: true, buttons: n > 1 ? [leave] : [],
    });
    // 기다리는 동안 통신이 돌아오거나 화면을 다시 켜면 바로 시도한다
    const sleep = (ms) => new Promise((r) => {
      const t = setTimeout(done, ms);
      const wake = () => { if (document.visibilityState === 'visible') done(); };
      function done() { clearTimeout(t); window.removeEventListener('online', done); document.removeEventListener('visibilitychange', wake); r(); }
      window.addEventListener('online', done);
      document.addEventListener('visibilitychange', wake);
      job.wake = done;
    });
    const WAIT = [300, 1000, 2000, 3000, 4000, 5000];
    let until = performance.now() + 150000;
    for (let n = 0; ; n++) {
      spin(n);
      await sleep(WAIT[Math.min(n, 5)] * (restart ? 1.5 : 1) + Math.random() * (restart ? 2000 : 600));
      if (this.retry !== job) return;
      if (document.visibilityState !== 'visible') { until += 5000; if (n > 6) continue; }
      try {
        await net.connect(state.token, state.charId);
        if (this.retry !== job) { net.close(); return; }
        break;
      } catch (e) {
        if (this.retry !== job) return;
        if (e.code !== 'net' && e.code !== 'busy') {
          if (e.code === 'auth') setToken(null);
          this.onExit?.(e.message);
          return;
        }
      }
      if (performance.now() > until) {
        await new Promise((r) => showOverlay({ title: '서버에 연결할 수 없습니다', text: '진행한 내용은 서버에 저장되어 있습니다.', buttons: [leave, ['다시 시도', r, 'primary']] }));
        if (this.retry !== job) return;
        until = performance.now() + 60000; n = 0;
      }
    }
    this.retry = null;
    // 서버와 함께 앱도 새 판이 나왔으면 다시 읽는다(바로 이어서 접속된다)
    if (await updateIfNew(state.charId)) return;
    if (!this.onExit || !state.me || !net.connected()) return;
    hideOverlay();
    this.hud.toast('다시 접속했습니다.', 'good');
    if (auto && !state.me.dead) this.player.setAuto(true);
  }

  // 화면을 통째로 쓰는 놀이판: 절기 잔치의 자리이거나 도깨비 밤장
  get board() { return this.fest.on || this.fest.talkK >= 0 ? this.fest : this.nm; }

  // ---------------------------------------------------------- 입력 연결
  _wire() {
    this.input.onCamRotate = (dx, dy) => (this.board.on ? 0 : this.fold.on ? this.fold.turn(dx, dy) : this.cam.rotate(dx, dy, state.settings.camSens || 1));
    this.input.onCamZoom = (d) => (this.board.on ? 0 : this.fold.on ? this.fold.zoom(d) : this.cam.zoom(d));
    this.input.onKey = (a, down) => {
      if (this.mode !== 'play') return;
      if (this.board.on) { if (down && a === 'close') this.board.quit('판을 물렀습니다.'); return; }
      if (this.fold.on) { this.fold.key(a, down); return; }
      if (this.tg.on) { this.tg.key(a, down); return; }
      if (this.trace.showing) { if (down) this.trace.stage.key(a); return; }
      const p = this.player;
      if (this.brush.on) { if (down && (a === 'close' || a === 'brush')) this.brush.close(); return; }
      if ((a === 'attack' || a === 'dodge' || a === 'ult' || a === 'swap' || /^s\d$/.test(a)) && !isPanelOpen() && this.forms.press(a, down)) return;
      if ((a === 'attack' || a === 'interact') && this.angler.fighting) { this.angler.press(down); return; }
      if ((a === 'attack' || a === 'interact') && down && this.angler.S?.state === 'bite') { this.angler.press(true); return; }
      if ((a === 'attack' || a === 'interact') && down && this.player.gather?.beats) { this.player.hitBeat(); return; }
      if (a === 'attack') { p.attackHeld = down && !isPanelOpen(); if (down && !isPanelOpen()) p.tryBasic(); return; }
      if (!down) return;
      if (a === 'close') { closePanels(); return; }
      if (this.pro.hold) return;
      if (isPanelOpen()) return;
      if (a[0] === 's' && a.length === 2) p.trySkillIndex(+a[1]);
      else if (a === 'ult') p.tryUlt();
      else if (a === 'dodge') p.tryDodge();
      else if (a === 'swap') p.trySwap();
      else if (a === 'light') this.dun.sky?.swap();
      else if (a === 'interact') { if (this.riding.tame) this.riding.pull(); else if (this.netting.on) this.netting.swing(); else p.interact(); }
      else if (a === 'ride') this.riding.toggle();
      else if (a === 'brush') this.brush.open();
      else if (a === 'form') this.hud.dosul.tapForm();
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
        if (Math.hypot(ent.x - me.x, ent.z - me.z) < INTERACT_RANGE + 1.5) { this.input.reset(); openPanel('talk', ent.npc.id); }
        else this.nav.toNpc(ent.npc.id);
      } else if (ent.eo !== undefined) { if (Math.hypot(ent.x - me.x, ent.z - me.z) < 3.4) this.eosa.act({ key: 'p', ent }); else this.nav.go(this.eosa.spot('p', ent.eo)); }
      else if (ent.kind === 'h') this.nav.toHorse(ent);
      else if (ent.kind === 'p') {
        this.input.reset();
        openPanel('player', { id: ent.id, name: ent.name, classId: ent.classId, lv: ent.lv, look: ent.wantLook || ent.look });
      }
    };
    this.fx.makeCrow = makeCrow;
    this.fx.findHit = (x, z, rad, hostile, skip) => (hostile && this.arts.zones.size && this.arts.blocks(x, z) ? { ward: true } : this.ents.findHit(x, z, rad, hostile, skip));
    events.on('panel', (m) => { const id = m.open && m.name === 'talk' ? m.arg : null; if (id || this.talking) this.talkWith(id); });
    events.on('deed', (m) => { if (m.s === 'title' && this.ents.me) this.ents.setTitle(this.ents.me, m.id); });
    events.on('guild', () => { if (this.ents.me) this.ents.setGuild(this.ents.me, state.guild?.n || '', state.guild ? markCode(state.guild.vil.em) : ''); });
    events.on('trial', (m) => this._onTrial(m));
    events.on('dun', (m) => this._onDun(m));
    events.on('awk', (m) => this._onAwk(m));
    events.on('newDress', (m) => { closePanels(); this.pro.wear(m.id); });
    events.on('scene', (m) => { if (m.s === 'boss') { closePanels(); this.pro.boss(m.m); } });
    events.on('pro', (m) => { if (m.s === 'in' || m.s === 'end') { this.dangers.length = 0; this.input.reset(); state.area = null; this.areaAcc = 1; closePanels(); } this.pro.msg(m); this.hud.refreshMe(); });
    events.on('eq', () => this.ents.refreshMyLook());
    events.on('dress', () => this.ents.refreshMyLook());
    events.on('q', () => this.ents.refreshNpcMarkers());
    events.on('inv', () => this.ents.refreshNpcMarkers());
    events.on('levelup', () => { this.ents.refreshNpcMarkers(); this.ents.regap(); this.hud.bossEnt = null; });
    events.on('disconnect', (m) => this._onDisconnect(m));
    // 다시 접속했을 때: 상태를 받자마자(다음 메시지가 오기 전에) 화면을 새로 꾸민다
    events.on('welcome', () => { if (this.mode === 'hold' && this.onExit) this._enter(true); });
    events.on('passed', () => this.sfx.play('levelup')); events.on('starWoke', () => this.sfx.play('levelup'));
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
      if (!ent || ent.isMe || (ent.kind !== 'p' && !ent.mate)) return;
      if (ent.beast) { const def = m.k !== 'dodge' && ent.beast === 'beom' && getAction('beom', m.k); if (!def) { if (m.k === 'dodge') { ent.r = ent.tr = m.r; playDodge(this, ent, m.r); } return; } ent.tx = m.x; ent.tz = m.z; playAction(this, ent, kitOf('beom', 0), def, m.r, m.d); return; }
      if (m.k === 'dodge') { ent.r = ent.tr = m.r; ent.model.play?.('dodge', DODGE.dur); playDodge(this, ent, m.r); return; }
      const def = CLASSES[ent.classId] && resolveAction(ent.classId, m.k, 1, m.v);
      if (!def) return;
      if (ent.kind === 'p') E.setStance(ent, def.swap ?? (def.two ? 1 : 0));
      const cls = kitOf(ent.classId, ent.two);
      ent.tx = m.x; ent.tz = m.z;
      if (Math.hypot(ent.x - m.x, ent.z - m.z) > 3) { ent.x = m.x; ent.z = m.z; }
      playAction(this, ent, cls, def, m.r, m.d); this.arena.warn(ent, def, m.x, m.z, m.r, m.d);
    });
    // 동료의 말과 약손
    net.on('mateSay', (m) => E.say(E.get(m.id), m.txt));
    net.on('mateHeal', (m) => { const ent = E.get(m.id), to = E.get(m.to); if (ent) playMend(this, ent, to); });
    net.on('mateSal', (m) => { const ent = E.get(m.id), to = E.get(m.to); if (ent && to) playSal(this, ent, to, m.dur); });
    net.on('matk', (m) => { const ent = E.get(m.id); if (!ent || ent.kind !== 'm') return; if (ent.def.ghost) this.dun.titan?.attack(ent, m); else playMonsterAttack(this, ent, m); });
    net.on('proj', (m) => playMonsterProjectiles(this, E.get(m.id), m));
    net.on('haz', (m) => playHazard(this, E.get(m.id), m));
    net.on('pull', (m) => playPull(this, m));
    net.on('mare', (m) => this.mare.on(m)); net.on('jine', (m) => this.jine.on(m)); events.on('gg', (m) => this.gogae.on(m)); events.on('gwi', (m) => this.gwimun.on(m));
    net.on('evade', (m) => { const ent = E.get(m.id); if (ent) playEvade(this, ent); });
    net.on('broke', (m) => { const ent = E.get(m.id); if (ent) playBroken(this, ent, m.dur); });
    net.on('phase', (m) => { const ent = E.get(m.id); if (ent) playPhase(this, ent, m); });
    net.on('fx', (m) => playPerk(this, E.get(m.id), m));
    net.on('zone', (m) => this.arts.onZone(m));
    net.on('zoneEnd', (m) => this.arts.onZoneEnd(m));
    net.on('art', (m) => this.arts.onArt(m));
    net.on('cut', (m) => { const ent = E.get(m.id); if (ent) { cancelMonsterAttack(this, ent); this.arts.onCut(ent, m); } });
    net.on('mood', (m) => { const ent = E.get(m.id); if (ent) E.setMood(ent, m.dur); });
    net.on('steal', (m) => { const ent = E.get(m.id), me = E.me; this.hud.toast(`${ent?.name || '도깨비'}가 엽전 ${m.n}을 빼앗았습니다! 잡으면 두 배로 돌려받습니다`, 'warn'); if (ent) this.fx.glints(me.x, me.y + 1, me.z, { color: '#ffd23a', n: 8, rad: 0.5, life: 0.6, rise: 2.4 }); this.sfx.play('coin'); });
    net.on('grip', (m) => { const ent = E.get(m.id); if (ent && !ent.isMe) this.dun.titan?.hold(ent, !!m.on); });
    net.on('eat', (m) => { const ent = E.get(m.id); if (ent) { ent.model.play?.('windup', m.dur * 0.3, { attack: 0 }); E.later(m.dur * 0.3, () => { ent.model.play?.('strike', m.dur * 0.5, { attack: 0 }); this.sfx.play('crash'); this.fx.sparks(ent.x + Math.sin(ent.r) * 1.6, ent.y + 1.2, ent.z + Math.cos(ent.r) * 1.6, { color: '#ffb84a', n: 18, speed: 6 }); }); } });
    net.on('carry', (m) => this.dun.carry(m));
    net.on('cold', (m) => { const ent = E.get(m.id); if (ent && !ent.dead) playCold(this, ent, m); });
    net.on('bolt', (m) => playBolt(this, m)); net.on('pop', (m) => { const ent = E.get(m.id); if (ent) playPop(this, ent); }); net.on('dark', (m) => { darkness(m.dur); this.sfx.play('nmShade', { gain: 0.7 }); });
    net.on('turn', (m) => { const ent = E.get(m.id); if (ent) ent.tr = m.r; });
    net.on('ferry', (m) => { this.sfx.play('sail'); this.hud.sail(m.n || TOWN_BY_ID[m.to].name, m.by); events.emit('ferry', m); });
    net.on('prop', (m) => { const ent = E.get(m.id); if (ent && ent.kind === 'o') E.setProp(ent, m.s, !!m.u); });
    // 내 칼보다 먼저 온 답은 칼이 닿을 때 함께 보여 준다. 뒤따라온 쓰러짐도 같이 기다린다
    net.on('hit', (m) => {
      const g = E.get(m.g), w = g && m.s === E.me?.id ? untilContact(this, g, m.k) : 0;
      if (!w) { this.onHit(m); return; }
      g.holdUntil = E.clock + w;
      E.later(w, () => this.onHit(m));
    });
    net.on('miss', (m) => { const g = E.get(m.g); if (g) this.hud.damage(g, 0, 'miss'); });
    net.on('hp', (m) => {
      const ent = E.get(m.id);
      if (!ent || ent.isMe) return;
      if (m.mhp) ent.mhp = m.mhp;
      ent.hp = m.hp;
      E._setHpBar(ent);
    });
    const onDie = (m) => {
      const ent = E.get(m.id);
      if (!ent) return;
      if (ent.holdUntil > E.clock) { E.later(ent.holdUntil - E.clock + 0.001, () => onDie(m)); return; }
      ent.dead = true; ent.hp = 0; ent.timeline.length = 0;
      ent.model.setDead?.(true);
      this.dangers = this.dangers.filter((d) => d.id !== ent.id);
      clearHazards(this, ent.id);
      if (ent.atkFx) { ent.atkFx.dead = true; ent.atkFx = null; }
      if (this.player.target === ent) this.player.target = null;
      playDeath(this, ent);
      if (ent.isMe) {
        state.me.dead = true; state.me.hp = 0;
        this.player.reset(); this.player.ent = ent; this.player.stance(state.me.two || 0);
        if (state.auto) this.player.setAuto(false);
        closePanels();
        this.hud.refreshMe(); this.hud.showDeath();
        this.sfx.play('die');
      }
    };
    net.on('die', onDie);
    net.on('revive', (m) => {
      const ent = E.get(m.id);
      if (!ent) return;
      ent.dead = false; ent.hp = m.hp;
      ent.model.setDead?.(false); ent.fly = null; ent.fvx = ent.fvz = ent.hy = ent.hvy = 0;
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
    net.on('look', (m) => { const ent = E.get(m.id); if (ent && ent.kind === 'p') { if (m.lk !== undefined && !ent.isMe) E.setLook(ent, m.lk); if (m.ti !== undefined) E.setTitle(ent, m.ti); if (m.gn !== undefined || m.ge !== undefined) E.setGuild(ent, m.gn, m.ge); } });
    net.on('pos', (m) => { if (this.player.ent) { this.dun.titan?.placed(this.player.ent, !!m.up); this.player.forcePos(m.x, m.z, m.r); this.nav.repath(); } });
    net.on('castNo', (m) => this.player.castDenied(m.k, m.why));
    net.on('gather', (m) => this.player.onGather(m));
    net.on('node', (m) => { const ent = E.get(m.id); if (ent && ent.node) { ent.up = !!m.up; ent.node.setUp(ent.up); } });
    net.on('fish', (m) => this.player.onFish(m));
    net.on('duel', (m) => events.emit('duel', m));
  }

  // 몬스터가 모습을 바꾼다(사람의 둔갑은 forms.js)
  _form(ent, m) { ent.form = m.f; ent.model.setForm?.(m.f, false); playForm(this, ent, m.f); }

  // 두 손이 묶여 있는가: 말을 길들이거나 잠자리채를 들고 있을 때
  get hands() { return this.riding.tame || this.netting.on || this.pets.on || this.eosa.on; }
  onHit(m) { const me = this.ents.me?.id; if (m.s === me || m.g === me) this.foughtAt = this.ents.clock; if (m.g === me) this.nav.attacked(this.ents.get(m.s)); playHit(this, m); }

  // 던전에 들고 날 때는 시련과 같다. 나머지 연출은 dungeon.js
  _onDun(m) {
    if (m.s === 'in') warmMonsters([...mobsIn(DUNGEONS[m.d]), ...(DUNGEONS[m.d].maze ? ['stalker'] : [])], true);
    if (m.s === 'in' || m.s === 'end') { this.dangers.length = 0; this.mare.clear(); this.nav.stop(); this.input.reset(); state.area = null; this.areaAcc = 1; if (m.s === 'in') closePanels(); }
    this.dun.on(m);
  }

  // 산군의 시련: 들고 나며 층을 넘을 때의 연출
  _onTrial(m) {
    const me = this.ents.me;
    if (m.s === 'in' || m.s === 'end') { this.dangers.length = 0; this.nav.stop(); this.input.reset(); state.area = null; this.areaAcc = 1; }
    if (m.s === 'in') { closePanels(); this.cam.yaw = Math.PI; }      // 끝날 때는 결과 창이 떠 있다
    if (!me) return;
    if (m.s === 'boons') { this.sfx.play('boon'); this.fx.pillar(me.x, me.z, { color: '#ffd76a', rad: 1.6, height: 8, life: 0.9 }); this.fx.sigil(me.x, me.z, { rad: 2.6, color: '#ffd76a', life: 1 }); this.fx.glints(me.x, me.y + 1, me.z, { color: '#ffe9a0', n: 12, rad: 0.9, life: 0.9, rise: 1.8 }); }
    if (m.s === 'clear') { this.sfx.play('clear'); this.slow(0.4, 0.35); for (let i = 0; i < 3; i++) this.ents.later(i * 0.18, () => this.fx.ring(me.x, me.z, { rad: 6 + i * 4, color: '#ffd76a', life: 0.7 })); }
    if (m.s === 'floor' && m.boss) this.sfx.play('alarm');
  }

  // 그림자 겨루기와 각성
  _onAwk(m) {
    const me = this.ents.me, { fx, sfx, cam } = this;
    if (m.s === 'in' || m.s === 'end') { this.dangers.length = 0; this.nav.stop(); this.input.reset(); state.area = null; this.areaAcc = 1; if (m.s === 'in') { closePanels(); cam.yaw = Math.PI; } }
    if (!me) return;
    // 겨루는 동안에만 빌려 쥔 무기는 끝나면 놓는다
    if ((m.s === 'in' || (m.s === 'end' && !state.me.awk?.on)) && state.me.two) this.player.stance(0);
    const col = CLASSES[state.me.classId].color, wave = (n, c) => { for (let i = 0; i < n; i++) this.ents.later(i * 0.16, () => fx.ring(me.x, me.z, { rad: 5 + i * 4, color: c, life: 0.7 })); };
    if (m.s === 'go') { const s = this.ents.get(m.m); sfx.play('alarm'); if (s) { fx.pillar(s.x, s.z, { color: '#9a7aff', rad: 1.8, height: 10, life: 1 }); fx.smoke(s.x, s.y, s.z, { color: '#2a1a48', n: 14, life: 0.9, size: 1.1 }); } }
    else if (m.s === 'seize') {      // 그림자의 손을 떠난 무기가 내게 온다
      const s = [...this.ents.map.values()].find((e) => e.kind === 'm' && !e.dead);
      this.slow(0.35, 0.5); sfx.play('charge'); cam.punch(3); fx.pillar(me.x, me.z, { color: '#ffd76a', rad: 1.3, height: 8, life: 1 }); fx.glints(me.x, me.y + 1.2, me.z, { color: '#ffe9a0', n: 16, rad: 1, life: 0.9, rise: 2 });
      if (s) this.ents.setStance(s, 0);
      if (s) for (let i = 0; i < 6; i++) this.ents.later(i * 0.04, () => { const k = i / 6; fx.flash(s.x + (me.x - s.x) * k, me.y + 1.2 + Math.sin(k * Math.PI) * 1.6, s.z + (me.z - s.z) * k, { color: '#ffe9a0', size: 1.6, life: 0.3 }); });
    } else if (m.s === 'won') { sfx.play('clear'); this.slow(0.3, 0.5); wave(4, '#b89aff'); }
    else if (m.s === 'on') { sfx.play('levelup'); this.slow(0.4, 0.5); wave(3, col); fx.pillar(me.x, me.z, { color: col, rad: 2, height: 12, life: 1.5 }); fx.sigil(me.x, me.z, { rad: 4, color: col, life: 1.8 }); fx.glints(me.x, me.y + 1.2, me.z, { color: '#ffffff', n: 26, rad: 1.6, life: 1.4, rise: 2.4 }); }
  }

  // 가까운 봉인 자리를 바닥에 그려 준다
  _drawEvents(dt) {
    this.eventT -= dt;
    if (this.eventT > 0 || state.run) return;
    this.eventT = 1.1;
    const me = this.ents.me;
    for (const e of state.events.values()) {
      if (e.k !== 'seal' || Math.hypot(e.x - me.x, e.z - me.z) > 60) continue;
      const y = Math.max(groundAt(e.x, e.z), 0);
      this.fx.sigil(e.x, e.z, { rad: 3.2, color: '#2f8fc8', core: '#8fe0ff', life: 1.5 });
      this.fx.ring(e.x, e.z, { rad: EVENT.sealRad, color: '#4ab4e8', core: '#a8ecff', life: 1.3, width: 0.32, teeth: 48, from: 0.93 });
      this.fx.glints(e.x, y + 1, e.z, { color: '#c8f6ff', n: 6, rad: 2.5, life: 1.2, rise: 1.5 });
    }
  }

  // ---------------------------------------------------------- 프레임
  _loop(t) {
    requestAnimationFrame(this._loop);
    if (!this.ready) return;
    // 프레임 제한: 설정 값, 또는 메뉴를 보거나 시작 화면일 때는 30
    const bench = this.bench?.on ? this.bench : null;
    const cap = !bench && (state.settings.fps === 30 || this.mode === 'title' || isPanelOpen()) ? 30 : 60;
    if (t - this.lastT < 1000 / cap - 6) return;
    this.lastT = t;
    const now = t / 1000;
    let dt = this.last ? now - this.last : 0.016;
    this.last = now;
    if (dt > 0.1) dt = 0.1;
    if (dt <= 0) return;
    const cpu0 = bench ? performance.now() : 0;
    try {
      if (this.mode === 'play') { if (this.fold.show) this.fold.step(dt); else if (this.tg.show) this.tg.step(dt); else this._play(dt); }
      else if (this.mode === 'title') this._title(dt);
      else if (this.mode === 'hold') this._hold(dt);
      else return;
    } catch (e) {
      // 한 프레임의 오류로 게임 전체가 멈추지 않게 한다
      if (this.frameErrors < 5) { this.frameErrors++; console.error('[frame]', e); reportError(e.message, e.stack, 'frame ' + this.mode); }
    }
    if (this.ctxLost || this.saving) return;
    if (anvilOpen() || clayOpen() || faceRoomOpen()) return;                   // 모루와 물레, 거울 화면이 다 가리는 동안에는 뒤를 그리지 않는다
    if (this.fold.show) { this.fold.render(dt); return; }
    if (this.trace.showing) { this.trace.stage.step(dt); return; }      // 그림자극이 화면을 다 가린다
    bench?.before(); this.dream.before();
    this.world.render(); this.dream.after();
    bench?.after(t, performance.now() - cpu0);
  }

  // 다시 접속하는 동안: 세계는 그대로 두고 내 조작만 멈춘다
  _hold(dt) {
    const me = this.ents.me;
    if (!me) return;
    const y = this.ents.floorOf(me);
    this.cam.update(dt, me.x, y, me.z);
    this.world.camera.updateMatrixWorld();
    this.ents.update(dt, this.world.camera);
    this.fx.update(dt);
    this.world.update(dt, { x: me.x, y, z: me.z });
  }

  _title(dt) {
    // 벼랑 위의 범과 해 질 녘 마을(engine/titlescene.js)
    this.titleT += dt;
    const t = TOWNS[0], cam = this.world.camera;
    this.world.setMood(null, true); this.world.setDay(TITLE_DAY);
    this.world.sunDir.set(-0.2, 0.4, 0.9).normalize();      // 해는 산 너머에 있지만 앞쪽의 범에는 옆에서 노을빛이 닿는다
    (this.stage ||= new TitleScene(this.world)).update(dt);
    this.ents.me = null;
    this.ents.folkNear(t.x, t.z, dt);
    for (const ent of this.ents.npcs) ent.model.update?.(dt);
    this.world.update(dt, { x: t.x, y: t.h, z: t.z });
    const c = cam.position;
    this.grass.update(c.x + (t.x - c.x) * 0.5, t.h, c.z + (t.z - c.z) * 0.5);
    this.ambient.update(dt, cam, this.world.night, this.canvas.height);
    this.world.lights.update(dt, cam, this.world.night, t.x, t.z, this.world.quality, this.canvas.height, this.world.viewDist);
    this.townlife.update(dt, cam); this.home.idle(dt, cam); this.vil.idle(dt, cam); this.inn.idle(cam, c.x, c.z); this._smoke(dt, cam);
    this._cull(c.x, c.z);
  }

  // 대화 장면: 카메라가 상대 앞으로 다가가 화면 왼쪽에 크게 세운다. 그동안 내 캐릭터와 앞을 가리는 이들은 비켜선다
  talkWith(npcId, who = null) {
    const ent = who || (npcId && this.ents.get('npc:' + npcId)), me = this.ents.me;
    document.body.classList.toggle('talking', !!ent);
    if (!ent || !me) { this.talking = null; this.ents.talkTo = null; this.cam.talk(null); return; }
    const base = Math.atan2(me.x - ent.x, me.z - ent.z), H = ent.height || 1.75, D = 2.45;
    // 내가 서 있던 쪽에서 본다. 처마나 벽에 가리면 옆으로 비켜 본다
    let a = base;
    for (const off of [0.32, -0.32, 0, 0.75, -0.75]) {
      a = base + off;
      let open = true;
      for (let t = 0.6; t < D + 0.4 && open; t += 0.4) { const x = ent.x + Math.sin(a) * t, z = ent.z + Math.cos(a) * t, h = buildingHeightAt(x, z); if (h && h > 1.2) open = false; }
      if (open) break;
    }
    // 바라보는 쪽 = -(sin a, cos a), 화면 오른쪽 = (cos a, -sin a). 겨누는 곳을 오른쪽으로 밀어 상대가 왼쪽에 서게 한다
    const y = ent.y + H * 0.7, k = Math.min(0.62, 0.3 * this.world.camera.aspect);
    this.cam.talk({ x: ent.x + Math.cos(a) * k, y, z: ent.z - Math.sin(a) * k, yaw: a + Math.PI, pitch: 0.05, dist: D, fov: 34 });
    const cx = ent.x + Math.sin(a) * D, cz = ent.z + Math.cos(a) * D;
    this.ents.talkTo = { ent, x: cx, z: cz, y: ent.y, height: H, r: a + 0.22 };
    this.talking = { ent, cx, cz };
  }
  _talkHide() {
    const T = this.talking, dx = T.cx - T.ent.x, dz = T.cz - T.ent.z, L2 = dx * dx + dz * dz;
    for (const e of this.ents.map.values()) {
      if (e === T.ent || !e.group) continue;
      const px = e.x - T.ent.x, pz = e.z - T.ent.z, t = Math.max(0.12, Math.min(1.15, (px * dx + pz * dz) / L2));
      if (e.isMe || e.mate || Math.hypot(px - dx * t, pz - dz * t) < 1.1) { e.group.visible = false; if (e.horse) e.horse.group.visible = false; }
    }
  }

  // 곁가지 하나가 잘못되어도 화면은 멈추지 않는다
  _safe(k, dt) {
    try { this[k].update(dt); } catch (e) { if (this.frameErrors < 5) { this.frameErrors++; console.error('[' + k + ']', e); reportError(e.message, e.stack, k); } }
  }

  _play(dt) {
    const me = this.ents.me;
    if (!me || !state.me) return;
    const panel = isPanelOpen();
    if (panel && this.input.enabled) this.input.reset();
    this.input.enabled = !panel && !this.bench?.on && !this.home.decor.on && !this.brush.on && !this.pro.hold && !this.photo.on && !this.tale.on && !this.fold.on && !this.tg.on && !this.board.on && !this.trace.showing && !this.arena.locked && !this.vil.locked && !this.sights.lock && !this.acts.lock && !this.eosa.on;
    this.pro.update(dt); this.fold.near(me); this.tg.near(me);

    if (this.photo.on) this.photo.step(dt);
    if (this.tale.on) this.tale.step(dt); else this.tale.update(dt);
    const pose = this.photo.on, tale = this.tale.on ? this.tale : null; const St = this.board; if (St.on) St.step(dt); else if (!pose && !tale) { this.nav.update(dt); this.player.update(dt); }
    this._drawEvents(dt);
    const real = dt;
    dt = this._warp(dt); this.brush.update(dt); this.brush.before(dt);
    const y = this.ents.floorOf(me);
    if (state.settings.camFollow !== false && !pose && !tale && !St.on && !this.fold.on && this.player.ent) this.cam.follow(real, this.player.face, this.player.face === 'fight' ? this.player.ent.r : this.player.moveYaw, this.input.camTouches.size > 0);
    this.cam.update(dt, me.x, y, me.z);
    this.scatter.setFade(this.cam.curDist);
    this.world.camera.updateMatrixWorld();
    const L = this.cam.look;
    if (tale) { const f = tale.focus; this._setHole(f.x, f.y, f.z, f.r); } else if (this.home.decor.on) this._setHole(this.cam.tx, this.cam.ty - 50, this.cam.tz); else if (L) this._setHole((me.x + L.x) / 2, y + 1.1, (me.z + L.z) / 2, 2.7); else this._setHole(me.x, y + 1.0 + me.lift * 0.6, me.z);
    if (pose && this.photo.frozen) dt = 0; else { this.jine.pose(dt); this.ents.update(dt, this.world.camera); }
    this.ents.folkNear(me.x, me.z, real);
    if (pose) this.photo.after(dt); else if (tale?.on) tale.after(dt); if (this.board.on || this.board.talkK >= 0) this.board.after(dt);
    this.riding.update(dt); this.angler.update(dt); this.netting.update(dt); this.forms.update(dt); this.wilds.update(dt, me);
    if (this.talking) this._talkHide(); else if (this.pro.cine) this.pro.veil();
    this.fx.update(dt);
    this.arts.update(dt); this.relics.update(dt);
    this.dun.update(dt);
    dt = real;
    for (const k of ['mare', 'jine', 'gogae', 'gwimun', 'inn', 'home', 'vil', 'emotes', 'nm', 'fest', 'caravan', 'chuk', 'trace', 'arena', 'sights', 'acts', 'pets', 'duo', 'eosa']) this._safe(k, dt);

    // 날씨와 낮밤
    this.weather.update(this.brush.air(dt), this.world.camera, me, this.world.night, this.canvas.height, this.ents.map.values());
    state.day = (state.day + dt / DAY_LENGTH) % 1;
    this.world.aurora += Math.sign((this.auroraTo || 0) - this.world.aurora) * Math.min(Math.abs((this.auroraTo || 0) - this.world.aurora), dt * 0.3);
    this.still = isDusk(me.z) && !this.dawned;          // 해거름: 해가 저물다 말고 멈춰 있다
    this.starry = isMiri(me.z);                         // 미리내: 해가 뜨지 않는다
    this.dayNow = this.still ? DUSK_DAY : this.starry ? STAR_DAY : state.day;
    { const to = this.still ? 1 : 0; this.world.twin += (to - this.world.twin) * Math.min(1, dt * 2); }
    this._stars(dt);
    this.world.setDay(this.photo.day ?? this.tale.day ?? this.eosa.day ?? this.gogae.day ?? this.gwimun.day ?? this.vil.day ?? this.fest.day ?? (this.still || this.starry ? this.dayNow : this.pro.day(state.day, dt)));
    this.world.update(this.brush.air(dt), { x: me.x, y, z: me.z });
    this.wilds.sky(this.world); this.dream.update(dt); this.dream.grade(); this.brush.grade(this.world);
    if (pose) this.photo.grade();
    const dreaming = this.dream.on; if (!dreaming) { this.grass.update(me.x, y, me.z); this.north.update(dt, me, this.world.viewDist); this.starland.update(dt, me, this.starry && !state.run, this.world.viewDist, this.world.hole < 0.5); }
    if (!dreaming) this.ambient.update(dt, this.world.camera, this.world.night, this.canvas.height, Math.min(1, (this.world.wx.rain + this.world.wx.snow + this.world.wx.fog * 0.6) * 1.4));
    this.world.lights.dim = this.starry && !state.run ? 0.42 : 1; this.world.lights.snow = this.world.wx.cover; this.world.lights.update(dt, this.world.camera, this.world.night, me.x, me.z, this.world.quality, this.canvas.height, this.world.viewDist);
    if (!dreaming) { this.townlife.update(dt, this.world.camera); this._smoke(dt, this.world.camera); this._cull(me.x, me.z); }

    // 만료된 예고 정리
    if (this.dangers.length) { const c = this.ents.clock; this.dangers = this.dangers.filter((d) => d.until > c - 0.1); }

    // 현재 지역
    this.areaAcc += dt;
    if (this.areaAcc > 0.5) {
      this.areaAcc = 0;
      if ((this.warmT = (this.warmT || 0) - 1) < 0) { this.warmT = 6; this.ents.warmNear(this.ents.me?.x ?? 0, this.ents.me?.z ?? 0); }
      const a = areaAt(me.x, me.z, this.spring);
      if (!state.area || state.area.id !== a.id) { state.area = a; events.emit('zone', a); }
      // 배경 음악 분위기: 마을 / 들판 / 험한 곳 / 밤 / 봄을 잃은 흰뫼
      { const far = a.kind === 'trial' || a.kind === 'dun'; if (!dreaming) this.world.setMood(isDusk(me.z) && !far && this.dawned ? 'dawned' : a.biome, far || this._altar); this._altar = far; }
      this._sky(a, me);
      const h = this._heat(a, me);
      this.music.setHeat(h.k); this.bossNear = !!h.boss;
      const far = a.kind === 'trial' || a.kind === 'dun';
      this.music.peak = !!h.b && h.b.hp < h.b.mhp * 0.34;
      this.music.setMood(moodOf({ tale: this.tale.mood, run: state.run, flee: this.pro.on && this.pro.step < 5, boss: h.b?.def || (far && MONSTERS[state.run?.boss]), area: a, dusk: isDusk(me.z) && !far, cold: this._frozen(a, me), miri: isMiri(me.z) && !far, night: this.world.night }));
    }
    this.cam.k = state.settings.shake ?? 1;
    { const quiet = !!(pose || tale || this.talking || this.pro.cine || this.board.on || this.home.decor.on || this.dream.hush || this.sights.lock || this.acts.on || this.eosa.on); this.flank.update(!quiet && !this.fold.on && !this.tg.on); this.ledger.update(quiet); }
    this.hud.update(dt);
    this.coach.update(dt);
    this._autoQuality(dt);
  }

  _smoke(dt, cam) { this.scatter.smoke?.update(dt, cam, this.dayNow ?? state.day, this.world.night, this.world.scene.fog.color, this.canvas.height, this.world.viewDist); }

  // 미리내의 하늘: 되찾은 별은 북두칠성 자리에 켜지고, 막내를 찾으면 하늘에 난 구멍이 아문다
  _stars(dt) {
    const W = this.world, on = this.starry ? 1 : 0, k = Math.min(1, dt * 2); W.star += (on - W.star) * (on && W.star < 0.01 ? 1 : k); if (!on && W.star < 0.004) { W.star = 0; return; }
    const has = starsOf(state.quests.done), first = !this._starAt; this._starAt = on;
    for (let i = 0; i < 7; i++) { const to = has >> i & 1; W.dip[i] = first ? to : W.dip[i] + Math.sign(to - W.dip[i]) * Math.min(Math.abs(to - W.dip[i]), dt * 0.4); }
    { const to = has >> 6 & 1 || state.run ? 0 : 1; W.hole = first || state.run ? to : W.hole + Math.sign(to - W.hole) * Math.min(Math.abs(to - W.hole), dt * 0.12); }
  }

  // 흰뫼에서 아직 봄을 되찾지 못했나(벼랑과 하늘못은 험한 곳의 음악 그대로)
  _frozen(a, me) { return isNorth(me.z) && a.kind !== 'trial' && a.kind !== 'dun' && !(a.lv && a.lv[0] >= 34) && !this.spring; }
  // 흰뫼에 봄을 되찾아 주었나
  get dawned() { return (state.quests.done || []).includes('m37'); }        // 해와 달을 제자리로 돌려보냈나
  get spring() { return (state.quests.done || []).includes('m29'); }
  // 내가 선 곳의 날씨(잔치 마당에는 비가 오지 않는다)
  _sky(a, me) {
    const w = this.pro.on ? { k: 'clear', v: 0 } : this.photo.sky || this.tale.sky || this.gogae.sky || this.gwimun.sky || this.vil.sky || this.caravan.sky || (this.fest.near(me) && DRY) || weatherAt(state.sky, me.x, me.z), was = this._wxAt, at = Date.now(), here = a.kind !== 'trial' && a.kind !== 'dun' && !state.run?.gwi;
    const snap = !was || !state.sky || Math.hypot(me.x - was.x, me.z - was.z) > 30;          // 접속하거나 순간이동하면 곧바로
    this._wxAt = { x: me.x, z: me.z };
    // 흰뫼에는 늘 눈이 쌓여 있다. 더운샘 골은 덜하고, 봄을 되찾은 이에게는 들판의 눈이 녹아 꽃이 핀다
    const north = isNorth(me.z), thaw = north && here && this.spring;
    let land = null;
    if (north) {
      const warm = SPRINGS.reduce((b, p) => Math.min(b, Math.hypot(me.x - p[0], me.z - p[1]) - p[2]), 99), up = Math.min(1, Math.max(0, (groundAt(me.x, me.z) - 18) / 22));
      land = { cover: (thaw ? 0.2 + 0.62 * up : 0.92) * (0.42 + 0.58 * Math.min(1, Math.max(0, (warm - 4) / 46))), dust: a.kind === 'dun' ? 0.55 : thaw ? 0 : 0.16 + 0.2 * up };
    }
    if (this._sprung !== this.spring) { this._sprung = this.spring; this.scatter.setSpring(this._sprung); }
    this.ambient.bloom = thaw; this.auroraTo = north ? 1 : 0;
    if (snap) this.world.aurora = this.auroraTo;
    this.weather.set(w, state.sky ? Math.max(0, at + state.timeOffset - state.sky.at) / 1000 : 0, snap, land);
    const out = this.home.indoor || this.inn.indoor ? 0.4 : 1;            // 방 안에서는 빗소리가 멀다
    this.sfx.air(this.world.wx.rain * out, (this.world.wx.snow * 0.9 + this.world.wx.fog * 0.35 + this.world.wx.rain * 0.4) * out);
    if (state.weather.k !== w.k) {
      // 바뀐 날씨와 하는 일을 한 줄로 알린다(경계를 오갈 때 되풀이하지 않게)
      const said = this._said ||= {};
      if (here && !this.photo.on && !this.tale.on && at - (said[w.k] || 0) > 90000 && (w.k !== 'clear' || at - (said.any || 0) < 1200000)) { said[w.k] = at; if (w.k !== 'clear') said.any = at; events.emit('sys', { text: WEATHER[w.k].text, kind: 'info' }); }
    }
    state.weather = w;
  }

  // 싸움의 뜨거움(배경 음악에 북과 현을 얹는다): 맞붙은 수, 끌어온 시간, 정예·우두머리
  _heat(a, me) {
    const now = this.ents.clock, out = { k: 0, boss: false };
    if (!this.foughtAt || now - this.foughtAt > 6 || me.dead || a.kind === 'town') { this.fightFrom = 0; return out; }
    this.fightFrom ||= now;
    let n = 0, big = 0;
    for (const e of this.ents.map.values()) if (e.kind === 'm' && !e.dead && e.st & ST_COMBAT && Math.hypot(e.x - me.x, e.z - me.z) < 22) { n++; if (e.boss) { big = 2; if (!out.b || e.mhp > out.b.mhp) out.b = e; } else if (e.elite) big = Math.max(big, 1); }
    out.k = Math.min(1, 0.26 + 0.12 * n + 0.3 * big + Math.min(0.4, (now - this.fightFrom) / 40));
    out.boss = big === 2 && a.kind !== 'trial' && a.kind !== 'dun';
    return out;
  }

  // 캐릭터를 가리는 나무·건물을 비쳐 보이게: 캐릭터의 화면 위치와 거리를 지우기 셰이더에 알린다
  _setHole(x, y, z, rad = 1.25) {
    const cam = this.world.camera, v = this._hv || (this._hv = cam.position.clone());
    v.set(x, y, z).applyMatrix4(cam.matrixWorldInverse);
    const depth = -v.z;
    if (depth < 0.5) { this.scatter.setHole(0, 0, 0, 0); return; }
    v.applyMatrix4(cam.projectionMatrix);
    const w = this.canvas.width, h = this.canvas.height;
    const r = (rad / (depth * Math.tan((cam.fov * Math.PI) / 360))) * (h / 2);
    this.scatter.setHole((v.x * 0.5 + 0.5) * w, (v.y * 0.5 + 0.5) * h, r, depth);
  }

  _cull(x, z) {
    const vd = this.world.viewDist;
    if (this.terrain) for (const c of this.terrain.chunks) c.mesh.visible = Math.hypot(c.cx - x, c.cz - z) < vd + 80;
    if (this.scatter) this.scatter.update(x, z, vd);
  }

  // 자동 품질: 프레임이 계속 낮으면 한 단계 내린다
  _autoQuality(dt) {
    if (!this.autoQuality || this.saving || isPanelOpen()) { this.fpsAcc = 0; this.fpsN = 0; return; }
    this.fpsAcc += dt; this.fpsN++;
    if (this.fpsAcc < 4) return;
    const fps = this.fpsN / this.fpsAcc;
    this.fpsAcc = 0; this.fpsN = 0;
    if (fps < (state.settings.fps === 30 ? 21 : 26)) this.fpsLow++; else this.fpsLow = 0;
    // 먼저 해상도만 조금 낮춰 보고, 그래도 느리면 품질을 한 단계 내린다
    if (this.fpsLow >= 2 && this.world.quality !== 'low' && this.world.scale > 0.75) { this.world.setScale(0.72); this.fpsLow = 0; }
    else if (this.fpsLow >= 2 && this.world.quality !== 'low') {
      this.world.setScale(1);
      this.world.setQuality(this.world.quality === 'high' ? 'mid' : 'low');
      this.grass.setQuality(this.world.quality);
      this.ambient.setQuality(this.world.quality);
      this.weather.setQuality(this.world.quality);
      this.world.applyShadows(state.settings.shadows);
      this.fpsLow = 0;
    }
  }
}

// 게임 월드: 틱 루프, 엔티티 관리, AOI(시야) 동기화, 메시지 전송
import { markCode } from '../../shared/gvil.js';
import { checkVigor } from './rewards.js';
import { performance } from 'node:perf_hooks';
import { TICK_HZ, SNAP_HZ, DAY_LENGTH } from '../../shared/constants.js';
import { WEATHER, frontAt, weatherAt } from '../../shared/weather.js';
import { SPAWNS, generateNodes } from '../../shared/world.js';
import { MONSTERS, ELITE_CHANCE } from '../../shared/monsters.js';
import { ST_DEAD, ST_GATHER, ST_FISH } from '../../shared/protocol.js';
import { Grid, gridOf, onTop, otherLayer } from './aoi.js';
import { createPlayer, updatePlayer, saveData, charState, publicBuffs, BUDGET_CAP } from './player.js';
import { spawnMonster, updateMonster } from './monsters.js';
import { updateProjectiles } from './combat.js';
import { stopLife } from './life.js';
import { updateDuels, endDuel } from './duel.js';
import { createMarket, updateMarket, restoreMarket } from './economy.js';
import { partyJoinWorld, partyLeaveWorld, updateParties } from './party.js';
import { rollDaily, attState } from './daily.js';
import { updateBugs, clearBugs } from './bugs.js';
import { rollOrders } from './orders.js';
import { sendBlocks } from './social.js';
import { traceState, restoreTrace } from './trace.js';
import { huntState, restoreHunt } from './dreamhunt.js';
import { gogaeState, restoreGogae } from './gogae.js';
import { gwiState, restoreGwi } from './gwimun.js';
import { tugState, restoreTug } from './tug.js';
import { bimuState, restoreBimu, bimuJoin, bimuSecond, updateBimuQueue, unqueue, laurelOf } from './bimu.js';
import { updateBots } from './bimubot.js';
import { updateTrials, trialJoinWorld, trialLeaveWorld, trialState, restoreTrials } from './trial.js';
import { updateDungeons } from './dungeon.js';
import { proJoinWorld } from './prologue.js';
import { updateEvents, eventMsg } from './events.js';
import { rollNm } from '../../shared/nightmarket.js';
import { rollFt } from '../../shared/festival.js';
import { rollVan } from '../../shared/caravan.js';
import { updateNight, marketMsg } from './nightmarket.js';
import { updateFest, festMsg } from './festival.js';
import { updateVans, vanJoin, vanLeave } from './caravan.js';
import { jineInit, jineTick, jineSecond } from './jine.js';
import { updateArts, clearArts } from './arts.js';
import { pawnMsg } from './pawns.js';
import { createHerds, updateHorses, herdsSecond, horseMsg, dismount, endTame } from './horse.js';
import { horseLook } from '../../shared/horses.js';
import { innMsg, innSecond, standUp } from './inn.js';
import { sightsInit, sightsOut, sightSecond, sightsSecond } from './sights.js';
import { emoteOf } from './emote.js';
import { updateMates, matesSecond, syncBand, clearBand } from './mates.js';
import { updateEffects } from './effects.js';
import { updateScenes, scanScenes } from './errand.js';
import { homeLeave } from './home.js';
import { createShells, formSecond, releaseForm } from './form.js';
import { closeDraw } from './talisman.js';
import { eosaSecond } from './eosa.js';
import { updatePets, petsSecond, syncPet, clearPet, endTaming } from './pets.js';
import { landNo } from '../../shared/world.js';
import { togetherInit, togetherJoin, togetherLeave, updateTogether } from './together.js';
import { dayKey } from '../../shared/daily.js';
import { refreshCollect } from './quests.js';
import { r2 } from './util.js';

const SNAP_EVERY = Math.max(1, Math.round(TICK_HZ / SNAP_HZ));
const SEND_LIMIT = 1024 * 1024;   // 받는 쪽이 느려 이만큼 쌓이면 연결을 끊는다(다시 접속하면 된다)

export class World {
  // saves: SaveQueue, log: 로거, metrics: createMetrics(),
  // quiet: 정예와 돌발 사건이 저절로 나오지 않게 한다(시험용)
  // clock: 시각(ms)을 돌려주는 함수. 모의 실험에서 시간을 빨리 돌릴 때만 바꾼다
  constructor({ db, saves, log, metrics, cheats, limiter, quiet, clock }) {
    this.clock = clock || Date.now;
    this.db = db;
    this.saves = saves;
    this.log = log;
    this.metrics = metrics;
    this.limiter = limiter;
    this.cheats = !!cheats;
    this.quiet = !!quiet;
    this.eliteChance = quiet ? 0 : ELITE_CHANCE;
    this.rares = new Set();                       // 드문 빛깔의 요괴(pets.js)
    this.failAt = new Map();
    this.grid = new Grid();
    this.nextId = 1;
    this.now = this.clock();
    this.players = new Map();     // 엔티티 id → 플레이어
    this.byAccount = new Map();   // 계정 id → 플레이어
    this.byName = new Map();      // 이름(소문자) → 플레이어
    this.parties = new Map();
    this.partyByChar = new Map(); // 캐릭터 id → 파티
    this.nextPartyId = 1;
    this.day = dayKey(this.now);
    this.booting = true;
    this.monsters = new Map();
    this.nodes = new Map();
    this.projectiles = [];
    this.events = [];             // { at, fn }
    this.duels = new Set();
    this.bots = new Set();        // 비무장의 본뜬 상대(bimubot.js). players 에도 들어 있다
    this.movedList = [];
    this.market = createMarket(this.now);
    this.dayBase = this.now - 0.35 * DAY_LENGTH * 1000;   // 서버 시작 시각 = 아침
    this.front = this.quiet ? { id: 'clear', v: 1, at: 0 } : frontAt(this.now);   // 하늘(shared/weather.js). 시험할 때는 늘 맑다
    this.frontUntil = 0;          // 운영자가 바꾼 날씨는 이때까지 그대로 둔다
    this.tickN = 0;
    this.nextSecond = 0;
    this.nextTimeMsg = 0;
    this.timer = null;
    this._vis = new Set();
    this.scenes = new Map();      // 임무 현장(errand.js)
    this.pawns = new Map();       // 우리 편과 기물(pawns.js)
    this.zones = [];              // 자리에 남는 기술(arts.js)
    this.runs = new Map();        // 산군의 시련: 도전 id → 도전
    this.runByChar = new Map();   // 캐릭터 id → 도전
    this.trialBoard = { wk: '', list: [] };
    this.fieldEvents = new Map();
    this.nm = null;               // 오늘 밤의 도깨비 장(nightmarket.js)
    this.vans = new Map();        // 길 위에 있는 짐수레의 임자(caravan.js)
    this.fest = null; this.festForce = null; this.bells = 0;      // 절기 잔치(festival.js)
    this.inns = new Map();        // 주막의 상에 차려 놓은 음식(inn.js)
    this.nextEventAt = this.now + 90000;
    sightsInit(this);
    togetherInit(this);           // 친구·문파·장터·우편

    // 몬스터 스폰 자리
    this.slots = [];
    for (const sp of SPAWNS) for (let i = 0; i < sp.n; i++) this.slots.push({ spawn: sp, mon: null, respawnAt: 0 });
    for (const slot of this.slots) spawnMonster(this, slot);

    // 채집지
    for (const n of generateNodes()) {
      const node = { id: this.nextId++, kind: 'n', isPlayer: false, type: n.type, x: n.x, z: n.z, up: 1, respawnAt: 0, cell: -1, moved: false, dead: false };
      this.nodes.set(node.id, node);
      this.grid.add(node);
    }
    createHerds(this);
    jineInit(this);
    createShells(this);
    this.booting = false;
  }

  start() {
    this.lastT = performance.now();
    this.timer = setInterval(() => {
      const t = performance.now();
      try { this.tick(); } catch (e) { this.fail('틱', e); }
      this.metrics.tick(performance.now() - t);
    }, 1000 / TICK_HZ);
  }

  // 게임 진행을 멈추고 모두 저장 대기열에 넣는다
  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.saveAll();
  }

  // 틱이 멈춘 지 오래됐는가(상태 점검용)
  stalled() { return !this.timer || performance.now() - this.lastT > 15000; }

  // 같은 종류의 오류가 매 틱 쏟아져도 로그는 5초에 한 번만
  fail(what, e) {
    this.metrics.errors++;
    const now = Date.now();
    if (now - (this.failAt.get(what) || 0) < 5000) return;
    this.failAt.set(what, now);
    this.log.error(`${what} 오류`, { err: e });
  }

  // ------------------------------------------------------------ 서버를 다시 켜도 이어지는 것(시세, 시각)
  worldState() { return { market: { stock: this.market.stock, sold: this.market.sold }, dayBase: this.dayBase, trial: trialState(this), trace: traceState(this), hunt: huntState(this), bimu: bimuState(this), gogae: gogaeState(this), gwi: gwiState(this), tug: tugState(this) }; }
  restore(saved) {
    if (!saved || typeof saved !== 'object') return;
    restoreMarket(this.market, saved.market);
    if (Number.isFinite(saved.dayBase)) this.dayBase = saved.dayBase;
    restoreTrials(this, saved.trial);
    restoreTrace(this, saved.trace); restoreHunt(this, saved.hunt); restoreBimu(this, saved.bimu); restoreGogae(this, saved.gogae); restoreGwi(this, saved.gwi); restoreTug(this, saved.tug);
  }

  saveAll() {
    for (const p of this.players.values()) this.savePlayer(p);
  }

  dayTime(now = this.now) {  // 0..1
    return (((now - this.dayBase) / 1000 / DAY_LENGTH) % 1 + 1) % 1;
  }

  // 그 자리의 날씨가 하는 일(shared/weather.js WEATHER)
  weather(x, z) { return WEATHER[weatherAt(this.front, x, z).k]; }
  setFront(f) { this.front = f; this.sendAll({ t: 'sky', f }); }

  schedule(at, fn) {
    this.events.push({ at, fn });
  }

  // ------------------------------------------------------------ 전송
  get people() { return this.players.size - this.bots.size; }      // 접속한 사람 수(본뜬 상대는 세지 않는다)
  send(p, obj) {
    const ws = p.ws;
    if (!ws || ws.readyState !== 1) return;
    if (ws.bufferedAmount > SEND_LIMIT) { this.metrics.droppedSockets++; ws.terminate(); return; }
    try { ws.send(typeof obj === 'string' ? obj : JSON.stringify(obj)); } catch { /* 끊긴 소켓 */ }
  }

  // ent 를 알고 있는(시야에 둔) 플레이어들과 ent 자신(플레이어일 때)에게 전송
  sendNear(ent, obj, except = null) {
    if (ent.cell < 0) return;
    const s = JSON.stringify(obj);
    const tell = (c) => {
      for (const q of c.players) {
        if (q === except) continue;
        if (q === ent || q.known.has(ent.id)) this.send(q, s);
      }
    };
    gridOf(this, ent).forNear(ent.cell, tell);
    otherLayer(ent)?.forNear(ent.cell, tell);
  }
  // 어떤 자리 둘레의 플레이어들에게
  sendAt(grid, x, z, obj) {
    const s = JSON.stringify(obj);
    grid.forNear(grid.cellOf(x, z), (c) => { for (const q of c.players) this.send(q, s); });
  }

  sendAll(obj) {
    const s = JSON.stringify(obj);
    for (const p of this.players.values()) this.send(p, s);
  }

  sys(p, text, kind = 'info') { this.send(p, { t: 'sys', text, kind }); }

  sendStats(p) {
    const s = p.stats;
    const hp = Math.ceil(p.hp), mp = Math.floor(p.mp), sta = Math.floor(p.sta);
    p.sent.hp = hp; p.sent.mp = mp; p.sent.sta = sta;
    this.send(p, { t: 'me', mods: modsOut(s.mods), om: p.ownMods, pm: p.palMods, hp, mp, sta, mhp: s.mhp, mmp: s.mmp, atk: s.atk, def: s.def, crit: s.crit, xp: p.xp, lv: p.lv, gold: p.gold });
  }
  sendVitals(p) {
    const hp = Math.ceil(p.hp), mp = Math.floor(p.mp), sta = Math.floor(p.sta);
    p.sent.hp = hp; p.sent.mp = mp; p.sent.sta = sta;
    this.send(p, { t: 'me', hp, mp, sta });
  }
  sendGold(p) { this.send(p, { t: 'me', gold: p.gold }); }
  sendInv(p) {
    this.send(p, { t: 'inv', inv: p.inv });
    refreshCollect(this, p);
  }
  sendEq(p) { this.send(p, { t: 'eq', eq: p.eq }); }
  sendQuests(p) { this.send(p, { t: 'q', q: p.q }); }
  sendLife(p) { this.send(p, { t: 'life', life: p.life }); }
  sendDaily(p) { this.send(p, { t: 'daily', daily: p.daily, att: attState(p, this.now) }); }
  sendBuffs(p) { this.send(p, { t: 'buffs', b: publicBuffs(p) }); }

  // 남들에게 보이는 체력 갱신(피해 이외의 변화)
  sendHp(ent) {
    const hp = Math.max(0, Math.ceil(ent.hp));
    ent.lastHpB = hp;
    this.sendNear(ent, { t: 'hp', id: ent.id, hp, mhp: ent.isPlayer ? ent.stats.mhp : ent.mhp }, ent.isPlayer ? ent : null);
  }

  // ------------------------------------------------------------ 엔티티
  entityMsg(e) {
    if (e.kind === 'p') {
      return { id: e.id, k: 'p', n: e.name, c: e.classId, lv: e.lv, x: r2(e.x), z: r2(e.z), r: r2(e.r), hp: Math.max(0, Math.ceil(e.hp)), mhp: e.stats.mhp, st: e.st, w: e.two || undefined, fm: e.form || undefined, fk: e.form === 'beom' && e.tg.sk || undefined, y: e.y, lk: e.look, bk: laurelOf(this, e) || undefined, ti: e.title || undefined, gn: e.guild?.name, ge: e.guild ? markCode(e.guild.vil.em) : undefined, rd: e.ride ? horseLook(e.ride) : undefined, up: onTop(e) ? 1 : undefined, emo: emoteOf(e), inn: innMsg(this, e) };
    }
    if (e.kind === 'm') {
      const o = { id: e.id, k: 'm', m: e.type, x: r2(e.x), z: r2(e.z), r: r2(e.r), hp: Math.max(0, e.hp), mhp: e.mhp, st: e.st };
      if (onTop(e)) o.up = 1;
      if (e.def.elite) o.el = e.def.elite;
      if (e.def.scaled) o.lv = e.def.lv;
      if (e.def.scaled || e.def.elite || e.def.wild) o.ak = Math.round(e.def.atk);      // 자동사냥이 얼마나 아플지 헤아린다
      if (e.def.tag) o.nm = e.def.tag;
      if (e.def.small) o.sm = 1;
      if (e.def.fake) o.fk = 1;
      if (e.poiseMax) o.po = Math.min(100, Math.round((e.poise / e.poiseMax) * 100));
      if (e.phase) o.ph = e.phase;
      if (e.form) o.fm = e.form;
      if (e.jy) o.jy = e.jy;
      if (e.mare) o.mr = 1;
      if (e.tint) o.tv = e.tint;
      if (e.tired) o.tr = Math.max(0, Math.round((e.tired - this.now) / 1000));
      return o;
    }
    if (e.kind === 'h') return horseMsg(e);
    if (e.kind !== 'n') return pawnMsg(e);
    return { id: e.id, k: 'n', m: e.type, x: e.x, z: e.z, up: e.up };
  }

  markMoved(e) {
    if (!e.moved) { e.moved = true; this.movedList.push(e); }
  }

  moveEnt(e, x, z) {
    e.x = x; e.z = z;
    gridOf(this, e).update(e);
    this.markMoved(e);
  }

  setSt(e, st) {
    if (e.st === st) return;
    e.st = st;
    this.sendNear(e, { t: 'st', id: e.id, st });
  }

  // 순간이동: 보던 사람들에게서 지우고(leave) 새 위치로 옮긴다. 본인에게는 pos
  // grid: 다른 공간(시련)으로 옮길 때. null 이면 들판
  teleport(p, x, z, r, grid = p.grid) {
    stopLife(this, p, null); standUp(this, p);
    if (p.tame) endTame(this, p, '');
    if (p.form) { if (grid !== p.grid || landNo(z) !== p.land) releaseForm(this, p, 'move'); else { p.y = undefined; p.away = false; } }
    if (grid !== p.grid) { dismount(this, p); closeDraw(this, p); }
    const leave = JSON.stringify({ t: 'leave', ids: [p.id] });
    const forget = (c) => { for (const q of c.players) if (q !== p && q.known.delete(p.id)) this.send(q, leave); };
    gridOf(this, p).forNear(p.cell, forget);
    otherLayer(p)?.forNear(p.cell, forget);
    if (grid !== p.grid || Math.hypot(x - p.x, z - p.z) > 40) clearArts(this, p);
    p.x = x; p.z = z;
    if (r !== undefined) p.r = r;
    p.mv = 0;
    p.budget = BUDGET_CAP;
    if (grid !== p.grid) { gridOf(this, p).remove(p); p.grid = grid; gridOf(this, p).add(p); } else gridOf(this, p).update(p);
    const msg = { t: 'pos', x: r2(x), z: r2(z), up: onTop(p) ? 1 : undefined };
    if (r !== undefined) msg.r = r2(r);
    this.send(p, msg);
    syncBand(this, p); syncPet(this, p);
  }

  // ------------------------------------------------------------ 접속/종료
  // row: claimCharacter 가 돌려준 최신 캐릭터 행. 같은 계정의 이전 접속은 부르는 쪽(index.js)이 먼저 정리한다
  addPlayer(ws, row, acc, blocks = []) {
    const now = this.clock();
    this.now = now;
    const p = createPlayer(this.nextId++, ws, row, acc, now);
    const welcome = { t: 'welcome', id: p.id, now, day: Math.round(this.dayTime(now) * 10000) / 10000, sky: this.front, char: charState(p, now), bosses: this.bossList(), events: [...this.fieldEvents.values()].map(eventMsg), nm: marketMsg(this), fest: festMsg(this), sights: sightsOut(this) };   // 여기서 잘못되면 세계에 넣기 전에 멈춘다
    for (const b of blocks) p.blocked.set(b.blocked_id, b.name);
    p.nextSaveAt = now + 15000 + Math.random() * 30000;   // 저장이 한순간에 몰리지 않게
    this.players.set(p.id, p);
    this.byAccount.set(p.accountId, p);
    this.byName.set(p.name.toLowerCase(), p);
    this.grid.add(p);
    this.send(p, welcome);
    if (p.blocked.size) sendBlocks(this, p);
    partyJoinWorld(this, p);
    trialJoinWorld(this, p);
    bimuJoin(this, p);
    togetherJoin(this, p);
    proJoinWorld(this, p);
    vanJoin(this, p);
    return p;
  }

  // code: 'dup' 다른 곳에서 접속 | 'kick' 추방·정지 등
  kick(p, msg, code = 'kick') {
    this.send(p, { t: 'err', msg, fatal: true, code });
    const ws = p.ws;
    this.removePlayer(p);
    try { ws.close(4001, 'kicked'); } catch { /* 무시 */ }
  }
  kickAccount(accountId, msg, code) {
    const p = this.byAccount.get(accountId);
    if (p) this.kick(p, msg, code);
  }

  // ------------------------------------------------------------ 우두머리 소식
  bossList() {
    return this.slots.filter((s) => MONSTERS[s.spawn.m].boss).map((s) => ({ m: s.spawn.m, up: s.mon && !s.mon.dead ? 1 : 0, at: s.respawnAt }));
  }
  bossUp(m) { if (!this.booting) this.sendAll({ t: 'boss', s: 'up', m: m.type }); }
  bossDown(m, players) { this.sendAll({ t: 'boss', s: 'down', m: m.type, by: players.slice(0, 6).map((p) => p.name), at: m.slot.respawnAt }); }

  removePlayer(p) {
    if (p.gone) return;
    p.gone = true;
    unqueue(this, p);
    if (p.duel) endDuel(this, p.duel, p.duel.a === p ? p.duel.b : p.duel.a, p, 'leave');
    stopLife(this, p, null);
    if (p.tame) endTame(this, p, '');
    clearArts(this, p);
    clearBand(this, p); endTaming(this, p); clearPet(this, p);
    vanLeave(this, p);
    this.savePlayer(p);           // 시련에 있었으면 들어가기 전 자리로 저장된다
    homeLeave(this, p); clearBugs(this, p);
    trialLeaveWorld(this, p);
    partyLeaveWorld(this, p);
    togetherLeave(this, p);
    this.players.delete(p.id);
    if (this.byName.get(p.name.toLowerCase()) === p) this.byName.delete(p.name.toLowerCase());
    if (this.byAccount.get(p.accountId) === p) this.byAccount.delete(p.accountId);
    gridOf(this, p).remove(p);
    p.ws = null;
  }

  // extra: 이 저장과 한 몸으로 끝나야 하는 일(db/saves.js)
  savePlayer(p, extra = null) {
    if (p.noSave) return;
    try { this.saves.put(p.charId, p.rev, p.lv, p.xp, JSON.stringify(saveData(p, this.clock())), extra); } catch (e) { this.fail('저장 준비', e); }
  }

  // ------------------------------------------------------------ 틱
  tick() {
    const now = this.clock();
    const t = this.clock === Date.now ? performance.now() : now;
    let dt = (t - this.lastT) / 1000;
    this.lastT = t;
    if (dt > 0.25) dt = 0.25;
    this.now = now;

    // 예약된 판정 등
    if (this.events.length) {
      const due = [];
      let keep = 0;
      for (let i = 0; i < this.events.length; i++) {
        const ev = this.events[i];
        if (ev.at <= now) due.push(ev); else this.events[keep++] = ev;
      }
      this.events.length = keep;
      if (due.length > 1) due.sort((a, b) => a.at - b.at);
      for (const ev of due) {
        try { ev.fn(); } catch (e) { this.fail('예약 작업', e); }
      }
    }

    // 하나가 잘못돼도 나머지 세계는 계속 돌아가게 따로 감싼다
    for (const p of this.players.values()) { try { updatePlayer(this, p, now, dt); updateEffects(this, p, now); } catch (e) { this.fail('플레이어 갱신', e); } }
    for (const m of this.monsters.values()) if (m.awake) { try { updateMonster(this, m, now, dt); } catch (e) { this.fail('몬스터 갱신', e); } }
    if (this.jine.b) { try { jineTick(this, now, dt); } catch (e) { this.fail('천 마디 지네', e); } }
    try { updateArts(this, now, dt); } catch (e) { this.zones.length = 0; this.fail('기술 갱신', e); }
    if (this.projectiles.length) { try { updateProjectiles(this, now, dt); } catch (e) { this.projectiles.length = 0; this.fail('탄 갱신', e); } }
    if (this.runs.size) { try { updateDungeons(this, now); } catch (e) { this.fail('던전 갱신', e); } }
    if (this.runs.size) { try { updateTrials(this, now); } catch (e) { this.fail('시련 갱신', e); } }
    try { updateHorses(this, now, dt); } catch (e) { this.fail('말 갱신', e); }
    try { updateBugs(this, now, dt); } catch (e) { this.fail('풀벌레 갱신', e); }
    if (this.vans.size) updateVans(this, now, dt);
    try { updateMates(this, now, dt); updatePets(this, now, dt); } catch (e) { this.fail('동료 갱신', e); }
    if (this.scenes.size) { try { updateScenes(this, now, dt); } catch (e) { this.fail('임무 현장 갱신', e); } }
    if (this.bots.size) { try { updateBots(this, now, dt); } catch (e) { this.fail('본뜬 상대 갱신', e); } }
    if (this.duels.size) { try { updateDuels(this, now); } catch (e) { this.fail('결투 갱신', e); } }

    if (++this.tickN % SNAP_EVERY === 0) this.aoiPass();
    if (now >= this.nextSecond) {
      this.nextSecond = now + 1000;
      this.everySecond(now);
    }
  }

  // 시야 갱신 + 위치 스냅샷
  aoiPass() {
    const vis = this._vis;
    for (const p of this.players.values()) {
      vis.clear();
      let enter = null, snap = null;
      const known = p.known;
      const look = (c) => {
        for (const e of c.players) {
          if (e === p) continue;
          vis.add(e.id);
          if (!known.has(e.id)) { known.add(e.id); (enter ||= []).push(this.entityMsg(e)); }
          else if (e.moved) (snap ||= []).push(e.y === undefined ? [e.id, r2(e.x), r2(e.z), r2(e.r), e.mv] : [e.id, r2(e.x), r2(e.z), r2(e.r), e.mv, e.y]);
        }
        for (const e of c.others) {
          if (e.only && !e.only(p)) continue;
          if (!known.has(e.id)) {
            if (e.dead) continue;   // 이미 죽은 몬스터는 새로 보여주지 않는다
            vis.add(e.id);
            known.add(e.id);
            (enter ||= []).push(this.entityMsg(e));
          } else {
            vis.add(e.id);
            if (e.moved) (snap ||= []).push(e.jy === undefined ? [e.id, r2(e.x), r2(e.z), r2(e.r), e.mv] : [e.id, r2(e.x), r2(e.z), r2(e.r), e.mv, e.jy]);      // jy: 솟구치고 파고드는 지네의 높이
          }
        }
      };
      gridOf(this, p).forNear(p.cell, look);
      if (p.run) { otherLayer(p)?.forNear(p.cell, look); if (p.run.show) look(p.run.show); }      // show: 어디에 있든 늘 보이는 것(섬거북)
      if (p.jineIn && !p.grid && this.jine.b) look(this.jine.b.show);
      let leave = null;
      for (const id of known) if (!vis.has(id)) (leave ||= []).push(id);
      if (leave) {
        for (const id of leave) known.delete(id);
        this.send(p, { t: 'leave', ids: leave });
      }
      if (enter) this.send(p, { t: 'enter', e: enter });
      if (snap) this.send(p, { t: 'snap', s: snap });
    }
    for (const e of this.movedList) e.moved = false;
    this.movedList.length = 0;
  }

  everySecond(now) {
    // 플레이어 근처(5x5 셀)의 몬스터만 깨운다
    const awake = new Set();
    for (const p of this.players.values()) {
      if (p.grid) continue;
      const n = this.grid.n, rows = this.grid.rows, cx = p.cell % n, cz = (p.cell / n) | 0;
      for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
        const x = cx + dx, z = cz + dz;
        if (x >= 0 && x < n && z >= 0 && z < rows) awake.add(z * n + x);
      }
    }
    for (const m of this.monsters.values()) m.awake = !m.dead && (!!m.grid || awake.has(m.cell) || m.state !== 'idle');

    for (const slot of this.slots) if (!slot.mon && now >= slot.respawnAt) spawnMonster(this, slot);

    for (const node of this.nodes.values()) {
      if (!node.up && now >= node.respawnAt) {
        node.up = 1;
        this.sendNear(node, { t: 'node', id: node.id, up: 1 });
      }
    }

    herdsSecond(this, now);
    if (!this.quiet && now > this.frontUntil) { const f = frontAt(now); if (f.at !== this.front.at || f.id !== this.front.id) this.setFront(f); }
    updateMarket(this.market, now);
    if (this.parties.size) updateParties(this, now);
    try { scanScenes(this); } catch (e) { this.fail('임무 현장 찾기', e); }
    try { updateEvents(this, now); } catch (e) { this.fail('돌발 사건', e); }
    try { updateBimuQueue(this, now); bimuSecond(this); } catch (e) { this.fail('비무 대회', e); }
    try { updateNight(this, now); } catch (e) { this.fail('도깨비 장', e); }
    try { updateFest(this, now); } catch (e) { this.fail('절기 잔치', e); }
    try { jineSecond(this, now); } catch (e) { this.fail('천 마디 지네', e); }
    sightsSecond(this, now);
    try { eosaSecond(this, now); } catch (e) { this.fail('암행어사', e); }
    try { petsSecond(this, now); } catch (e) { this.fail('길들인 요괴', e); }
    try { updateTogether(this, now); } catch (e) { this.fail('함께하기 갱신', e); }
    const day = dayKey(now);
    if (day !== this.day) {
      this.day = day;
      for (const p of this.players.values()) { checkVigor(this, p); if (rollOrders(p, now)) this.sendLife(p); if (rollNm(p.nm, now)) this.send(p, { t: 'nm', s: 'set', nm: p.nm }); if (rollFt(p.ft, now, this.fest?.key)) this.send(p, { t: 'fest', s: 'set', ft: p.ft }); if (rollVan(p.van, now)) this.send(p, { t: 'van', s: 'set', v: p.van }); if (rollDaily(p, now)) { this.sendDaily(p); this.sys(p, '새로운 일일 의뢰가 도착했습니다.', 'good'); } }
    }

    for (const p of this.players.values()) {
      try { matesSecond(this, p, now); } catch (e) { this.fail('동료 살피기', e); }
      innSecond(this, p, now);
      try { sightSecond(this, p); } catch (e) { this.fail('볼거리', e); }
      if (p.form) formSecond(this, p);
      if (p.draw && now > p.draw.until + 600) closeDraw(this, p, 'late');
      if (now >= p.nextSaveAt) { p.nextSaveAt = now + 30000; this.savePlayer(p); }
      const hp = Math.max(0, Math.ceil(p.hp));
      if (hp !== p.lastHpB) this.sendHp(p);
      if (p.duelReqs.size) for (const [id, exp] of p.duelReqs) if (exp < now) p.duelReqs.delete(id);
      if (p.partyReqs.size) for (const [id, exp] of p.partyReqs) if (exp < now) p.partyReqs.delete(id);
    }

    if (now >= this.nextTimeMsg) {
      this.nextTimeMsg = now + 30000;
      this.sendAll({ t: 'time', now, day: Math.round(this.dayTime(now) * 10000) / 10000 });
    }
  }
}

// 0 이 아닌 능력 배율만
export function modsOut(mods) { const o = {}; for (const [k, v] of Object.entries(mods)) if (v) o[k] = Math.round(v * 1000) / 1000; return o; }

export { ST_DEAD, ST_GATHER, ST_FISH };

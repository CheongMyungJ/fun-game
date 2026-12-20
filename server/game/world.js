// 게임 월드: 틱 루프, 엔티티 관리, AOI(시야) 동기화, 메시지 전송
import { performance } from 'node:perf_hooks';
import { TICK_HZ, SNAP_HZ, DAY_LENGTH } from '../../shared/constants.js';
import { SPAWNS, generateNodes } from '../../shared/world.js';
import { ST_DEAD, ST_GATHER, ST_FISH } from '../../shared/protocol.js';
import { Grid } from './aoi.js';
import { createPlayer, updatePlayer, saveData, charState, publicBuffs, weaponTier, BUDGET_CAP } from './player.js';
import { spawnMonster, updateMonster } from './monsters.js';
import { updateProjectiles } from './combat.js';
import { stopLife } from './life.js';
import { updateDuels, endDuel } from './duel.js';
import { createMarket, updateMarket } from './economy.js';
import { refreshCollect } from './quests.js';
import { r2 } from './util.js';

const SNAP_EVERY = Math.max(1, Math.round(TICK_HZ / SNAP_HZ));

export class World {
  constructor(db, opts = {}) {
    this.db = db;
    this.cheats = !!opts.cheats;
    this.grid = new Grid();
    this.nextId = 1;
    this.now = Date.now();
    this.players = new Map();     // 엔티티 id → 플레이어
    this.byAccount = new Map();   // 계정 id → 플레이어
    this.monsters = new Map();
    this.nodes = new Map();
    this.projectiles = [];
    this.events = [];             // { at, fn }
    this.duels = new Set();
    this.movedList = [];
    this.market = createMarket(this.now);
    this.dayBase = this.now - 0.35 * DAY_LENGTH * 1000;   // 서버 시작 시각 = 아침
    this.tickN = 0;
    this.nextSecond = 0;
    this.nextTimeMsg = 0;
    this.timer = null;
    this._vis = new Set();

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
  }

  start() {
    this.lastT = performance.now();
    this.timer = setInterval(() => {
      try { this.tick(); } catch (e) { console.error('[tick 오류]', e); }
    }, 1000 / TICK_HZ);
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.saveAll();
  }

  saveAll() {
    for (const p of this.players.values()) this.savePlayer(p);
  }

  dayTime(now = this.now) {  // 0..1
    return (((now - this.dayBase) / 1000 / DAY_LENGTH) % 1 + 1) % 1;
  }

  schedule(at, fn) {
    this.events.push({ at, fn });
  }

  // ------------------------------------------------------------ 전송
  send(p, obj) {
    const ws = p.ws;
    if (!ws || ws.readyState !== 1) return;
    try { ws.send(typeof obj === 'string' ? obj : JSON.stringify(obj)); } catch { /* 끊긴 소켓 */ }
  }

  // ent 를 알고 있는(시야에 둔) 플레이어들과 ent 자신(플레이어일 때)에게 전송
  sendNear(ent, obj, except = null) {
    if (ent.cell < 0) return;
    const s = JSON.stringify(obj);
    this.grid.forNear(ent.cell, (c) => {
      for (const q of c.players) {
        if (q === except) continue;
        if (q === ent || q.known.has(ent.id)) this.send(q, s);
      }
    });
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
    this.send(p, { t: 'me', hp, mp, sta, mhp: s.mhp, mmp: s.mmp, atk: s.atk, def: s.def, crit: s.crit, xp: p.xp, lv: p.lv, gold: p.gold });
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
      return { id: e.id, k: 'p', n: e.name, c: e.classId, lv: e.lv, x: r2(e.x), z: r2(e.z), r: r2(e.r), hp: Math.max(0, Math.ceil(e.hp)), mhp: e.stats.mhp, st: e.st, w: weaponTier(e) };
    }
    if (e.kind === 'm') {
      return { id: e.id, k: 'm', m: e.type, x: r2(e.x), z: r2(e.z), r: r2(e.r), hp: Math.max(0, e.hp), mhp: e.mhp, st: e.st };
    }
    return { id: e.id, k: 'n', m: e.type, x: e.x, z: e.z, up: e.up };
  }

  markMoved(e) {
    if (!e.moved) { e.moved = true; this.movedList.push(e); }
  }

  moveEnt(e, x, z) {
    e.x = x; e.z = z;
    this.grid.update(e);
    this.markMoved(e);
  }

  setSt(e, st) {
    if (e.st === st) return;
    e.st = st;
    this.sendNear(e, { t: 'st', id: e.id, st });
  }

  // 순간이동: 보던 사람들에게서 지우고(leave) 새 위치로 옮긴다. 본인에게는 pos
  teleport(p, x, z, r) {
    stopLife(this, p, null);
    const leave = JSON.stringify({ t: 'leave', ids: [p.id] });
    this.grid.forNear(p.cell, (c) => {
      for (const q of c.players) if (q !== p && q.known.delete(p.id)) this.send(q, leave);
    });
    p.x = x; p.z = z;
    if (r !== undefined) p.r = r;
    p.mv = 0;
    p.budget = BUDGET_CAP;
    this.grid.update(p);
    const msg = { t: 'pos', x: r2(x), z: r2(z) };
    if (r !== undefined) msg.r = r2(r);
    this.send(p, msg);
  }

  // ------------------------------------------------------------ 접속/종료
  addPlayer(ws, row) {
    const now = Date.now();
    this.now = now;
    const old = this.byAccount.get(row.account_id);
    if (old) this.kick(old, '다른 곳에서 접속하여 연결이 종료되었습니다.');
    // kick 이 저장했으니 최신 데이터를 다시 읽는다
    const fresh = this.db.getCharacter(row.id) || row;
    const p = createPlayer(this.nextId++, ws, fresh, now);
    this.players.set(p.id, p);
    this.byAccount.set(p.accountId, p);
    this.grid.add(p);
    this.send(p, { t: 'welcome', id: p.id, now, day: Math.round(this.dayTime(now) * 10000) / 10000, char: charState(p) });
    return p;
  }

  kick(p, msg) {
    this.send(p, { t: 'err', msg, fatal: true });
    const ws = p.ws;
    this.removePlayer(p);
    try { ws.close(4001, 'kicked'); } catch { /* 무시 */ }
  }

  removePlayer(p) {
    if (p.gone) return;
    p.gone = true;
    if (p.duel) endDuel(this, p.duel, p.duel.a === p ? p.duel.b : p.duel.a, p, 'leave');
    stopLife(this, p, null);
    this.savePlayer(p);
    this.players.delete(p.id);
    if (this.byAccount.get(p.accountId) === p) this.byAccount.delete(p.accountId);
    this.grid.remove(p);
    p.ws = null;
  }

  savePlayer(p) {
    try { this.db.saveCharacter(p.charId, p.lv, saveData(p, Date.now())); } catch (e) { console.error('[저장 실패]', p.name, e.message); }
  }

  // ------------------------------------------------------------ 틱
  tick() {
    const now = Date.now();
    const t = performance.now();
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
        try { ev.fn(); } catch (e) { console.error('[이벤트 오류]', e); }
      }
    }

    for (const p of this.players.values()) updatePlayer(this, p, now, dt);
    for (const m of this.monsters.values()) if (m.awake) updateMonster(this, m, now, dt);
    if (this.projectiles.length) updateProjectiles(this, now, dt);
    if (this.duels.size) updateDuels(this, now);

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
      this.grid.forNear(p.cell, (c) => {
        for (const e of c.players) {
          if (e === p) continue;
          vis.add(e.id);
          if (!known.has(e.id)) { known.add(e.id); (enter ||= []).push(this.entityMsg(e)); }
          else if (e.moved) (snap ||= []).push([e.id, r2(e.x), r2(e.z), r2(e.r), e.mv]);
        }
        for (const e of c.others) {
          if (!known.has(e.id)) {
            if (e.dead) continue;   // 이미 죽은 몬스터는 새로 보여주지 않는다
            vis.add(e.id);
            known.add(e.id);
            (enter ||= []).push(this.entityMsg(e));
          } else {
            vis.add(e.id);
            if (e.moved) (snap ||= []).push([e.id, r2(e.x), r2(e.z), r2(e.r), e.mv]);
          }
        }
      });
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
      const n = this.grid.n, cx = p.cell % n, cz = (p.cell / n) | 0;
      for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
        const x = cx + dx, z = cz + dz;
        if (x >= 0 && x < n && z >= 0 && z < n) awake.add(z * n + x);
      }
    }
    for (const m of this.monsters.values()) m.awake = !m.dead && (awake.has(m.cell) || m.state !== 'idle');

    for (const slot of this.slots) if (!slot.mon && now >= slot.respawnAt) spawnMonster(this, slot);

    for (const node of this.nodes.values()) {
      if (!node.up && now >= node.respawnAt) {
        node.up = 1;
        this.sendNear(node, { t: 'node', id: node.id, up: 1 });
      }
    }

    updateMarket(this.market, now);

    for (const p of this.players.values()) {
      if (now >= p.nextSaveAt) { p.nextSaveAt = now + 30000; this.savePlayer(p); }
      const hp = Math.max(0, Math.ceil(p.hp));
      if (hp !== p.lastHpB) this.sendHp(p);
      if (p.duelReqs.size) for (const [id, exp] of p.duelReqs) if (exp < now) p.duelReqs.delete(id);
    }

    if (now >= this.nextTimeMsg) {
      this.nextTimeMsg = now + 30000;
      this.sendAll({ t: 'time', now, day: Math.round(this.dayTime(now) * 10000) / 10000 });
    }
  }
}

export { ST_DEAD, ST_GATHER, ST_FISH };

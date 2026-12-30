// 시계를 손으로 돌리는 작은 세계. 통신 없이 서버 코드를 그대로 돌려 싸움·던전·임무를 빠르게 시험한다
import { World } from '../server/game/world.js';
import { handleMessage } from '../server/game/handlers.js';
import { newCharacterData } from '../server/game/player.js';
import { createMonster, removeMonster } from '../server/game/monsters.js';
import { MONSTERS } from '../shared/monsters.js';
import { TICK_HZ } from '../shared/constants.js';
import { gridOf } from '../server/game/aoi.js';

const nop = () => {};
export class Sim {
  constructor(o = {}) {
    this.t = 1.8e12;
    this.errors = [];
    this.saved = new Map();
    const log = { info: nop, warn: nop, error: (m, d) => this.errors.push(m + ': ' + (d?.err?.stack || d?.err || '')) };
    this.w = new World({
      db: o.db || null, saves: { put: (id, rev, lv, xp, data) => this.saved.set(id, { lv, xp, data }) }, log,
      metrics: { tick: nop, errors: 0, moveRejects: 0, droppedSockets: 0 }, cheats: true, limiter: { hit: () => false }, quiet: true, clock: () => this.t,
    });
    this.w.lastT = this.t;
    this.n = 0;
    if (o.empty !== false) for (const m of [...this.w.monsters.values()]) removeMonster(this.w, m);      // 빈 들판에서 시작
    if (o.empty !== false) this.w.slots.length = 0;
  }
  // 사람 하나를 들인다
  join(classId = 'swordsman', lv = 10, at = null, more = {}) {
    const id = ++this.n, data = { ...newCharacterData(classId), ...more };
    if (at) { data.x = at[0]; data.z = at[1]; }
    const out = [], ws = { readyState: 1, bufferedAmount: 0, send: (s) => out.push(JSON.parse(s)), close: nop, terminate: nop };
    const p = this.w.addPlayer(ws, { id, account_id: id, name: '시험' + id, class_id: classId, level: lv, xp: 0, rev: 1, data: JSON.stringify(data) }, { id, role: 'user', muted_until: 0 });
    p.out = out; p.hp = p.stats.mhp; p.mp = p.stats.mmp;
    this.run(0.1);
    return p;
  }
  // 이 사람의 화면에 남아 있어야 할 현장 표시와 실제로 남은 표시가 같은가. 다르면 그 임무 id 를 돌려준다
  staleScenes(p) {
    const on = new Set(); for (const m of p.out) if (m.t === 'sc') { if (m.s === 'on') on.add(m.id); else if (m.s === 'end') on.delete(m.id); }
    return [...on].filter((id) => ![...this.w.scenes.values()].some((c) => c.q.id === id && c.seen?.has(p)));
  }
  // 몬스터 하나. o 는 createMonster 와 같다
  mob(id, x, z, o = {}, def = null) { const m = createMonster(this.w, def || MONSTERS[id], x, z, o); m.awake = true; return m; }
  send(p, msg) { handleMessage(this.w, p, msg); }
  cast(p, k, r = p.r, d) { this.send(p, { t: 'cast', k, x: p.x, z: p.z, r, d }); }
  face(p, t) { return Math.atan2(t.x - p.x, t.z - p.z); }
  // sec 초를 돌린다. each(지난 초) 가 true 를 돌려주면 멈춘다
  run(sec, each = null) {
    const n = Math.max(1, Math.round(sec * TICK_HZ));
    for (let i = 0; i < n; i++) {
      this.t += 1000 / TICK_HZ;
      this.w.tick();
      if (each && each(i / TICK_HZ)) return true;
    }
    return false;
  }
  put(e, x, z) { e.x = x; e.z = z; gridOf(this.w, e).update(e); this.w.markMoved(e); }
  got(p, t, fn = null) { return p.out.filter((m) => m.t === t && (!fn || fn(m))); }
  clear(p) { p.out.length = 0; }
  refill(p) { p.cds = {}; p.mp = p.stats.mmp; p.hp = p.stats.mhp; p.sta = 100; p.actReadyAt = 0; }
}

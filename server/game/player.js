// 플레이어 엔티티: 생성/저장/능력치/틱 갱신
import { playerStats } from '../../shared/formulas.js';
import { ITEMS, starterKit } from '../../shared/items.js';
import { INV_SIZE, STAMINA_MAX, STAMINA_REGEN, LIFE_SKILLS, MAX_LEVEL, LIFE_MAX_LEVEL, RUN_SPEED } from '../../shared/constants.js';
import { SPAWN_POINT, walkable } from '../../shared/world.js';
import { insideSolid } from '../../shared/collision.js';
import { ST_STUN, ST_STEALTH } from '../../shared/protocol.js';
import { QUEST_BY_ID } from '../../shared/quests.js';
import { sanitizeInv, sanitizeEq } from './inventory.js';
import { updateLife } from './life.js';
import { sanitizeDaily, sanitizeAtt, rollDaily, attState } from './daily.js';
import { isNum, clamp } from './util.js';

export const BUDGET_CAP = 8;          // 이동 거리 예산 상한(m)
const BUDGET_MAX = 25;                 // 기술과 회피로 얹어 주는 것까지 합친 상한. 쌓아 두었다가 한 번에 순간이동하지 못하게 한다
const BUDGET_RATE = RUN_SPEED * 1.15;  // 초당 쌓이는 예산(전송이 들쭉날쭉한 것을 감안해 조금 넉넉히)
const BUFF_KEYS = ['atk', 'def', 'mhp', 'regen', 'crit'];

export function addBudget(p, d) { p.budget = Math.min(BUDGET_MAX, p.budget + d); }

export function defaultLife() {
  const l = {};
  for (const s of LIFE_SKILLS) l[s] = { lv: 1, xp: 0 };
  return l;
}

// 새 캐릭터의 저장 데이터
// 마을 한가운데. 여럿이 한꺼번에 와도 겹쳐 서지 않게 조금씩 흩어 놓는다
export function startPoint() {
  for (let i = 0; i < 8; i++) {
    const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * 3;
    const x = SPAWN_POINT.x + Math.sin(a) * d, z = SPAWN_POINT.z + Math.cos(a) * d;
    if (walkable(x, z) && !insideSolid(x, z, 0.5)) return { x, z, r: SPAWN_POINT.r };
  }
  return { ...SPAWN_POINT };
}

export function newCharacterData(classId) {
  const kit = starterKit(classId);
  const inv = new Array(INV_SIZE).fill(null);
  kit.inventory.forEach((it, i) => { inv[i] = { ...it }; });
  const st = playerStats(classId, 1, kit.equipment);
  return {
    xp: 0, gold: kit.gold, ...startPoint(), hp: st.mhp, mp: st.mmp,
    inv, eq: kit.equipment, q: { active: {}, done: [] }, life: defaultLife(), food: null,
  };
}

function sanitizeQuests(q) {
  const out = { active: {}, done: [] };
  if (!q || typeof q !== 'object') return out;
  if (Array.isArray(q.done)) for (const id of q.done) if (QUEST_BY_ID[id] && !out.done.includes(id)) out.done.push(id);
  if (q.active && typeof q.active === 'object') {
    for (const [id, prog] of Object.entries(q.active)) {
      const def = QUEST_BY_ID[id];
      if (!def || out.done.includes(id)) continue;
      out.active[id] = def.obj.map((o, i) => clamp((Array.isArray(prog) ? prog[i] : 0) | 0, 0, o.n));
    }
  }
  return out;
}

function sanitizeLife(l) {
  const out = defaultLife();
  if (l && typeof l === 'object') {
    for (const s of LIFE_SKILLS) {
      if (!l[s]) continue;
      out[s].lv = clamp(l[s].lv | 0, 1, LIFE_MAX_LEVEL);
      out[s].xp = Math.max(0, l[s].xp | 0);
    }
  }
  return out;
}

function sanitizeFood(f) {
  if (!f || typeof f !== 'object' || !f.buff || !(f.remain > 0)) return null;
  const buff = { id: 'food', name: String(f.buff.name || '음식').slice(0, 20) };
  for (const k of BUFF_KEYS) if (isNum(f.buff[k])) buff[k] = f.buff[k];
  return { buff, remain: Math.min(f.remain, 3600 * 1000) };
}

function sanitizeData(d, classId) {
  const base = newCharacterData(classId);
  const out = {
    xp: Math.max(0, Math.floor(d.xp) || 0), gold: Math.max(0, Math.floor(d.gold) || 0),
    x: isNum(d.x) ? d.x : base.x, z: isNum(d.z) ? d.z : base.z, r: isNum(d.r) ? d.r : base.r,
    hp: isNum(d.hp) ? d.hp : base.hp, mp: isNum(d.mp) ? d.mp : base.mp,
    inv: sanitizeInv(d.inv), eq: sanitizeEq(d.eq), q: sanitizeQuests(d.q), life: sanitizeLife(d.life), food: sanitizeFood(d.food),
    daily: sanitizeDaily(d.daily), att: sanitizeAtt(d.att),
  };
  if (!walkable(out.x, out.z)) { out.x = base.x; out.z = base.z; out.r = base.r; }
  return out;
}

export class BadSave extends Error { constructor(id) { super(`캐릭터 자료를 읽을 수 없습니다(id ${id})`); } }

// row: characters 행(claimCharacter 결과), acc: accounts 행
export function createPlayer(id, ws, row, acc, now) {
  // 읽을 수 없는 자료를 새 캐릭터로 덮어쓰지 않도록 접속을 막는다
  let d = null;
  try { d = JSON.parse(row.data); } catch { /* 아래에서 거부 */ }
  if (!d || typeof d !== 'object') throw new BadSave(row.id);
  d = sanitizeData(d, row.class_id);
  const p = {
    id, kind: 'p', isPlayer: true, ws,
    accountId: row.account_id, charId: row.id, rev: row.rev, role: acc.role, mutedUntil: acc.muted_until, name: row.name, classId: row.class_id,
    lv: clamp(row.level | 0, 1, MAX_LEVEL), xp: d.xp, gold: d.gold,
    x: d.x, z: d.z, r: d.r, mv: 0, st: 0, cell: -1, moved: false,
    hp: d.hp, mp: d.mp, sta: STAMINA_MAX, stats: null,
    inv: d.inv, eq: d.eq, q: d.q, life: d.life, daily: d.daily, att: d.att, buffs: [], cds: {},
    actReadyAt: 0, iframeFrom: 0, iframeUntil: 0, stunUntil: 0, stealthUntil: 0, duelHurt: 0,
    budget: BUDGET_CAP, sess: '', lastCombatAt: 0, lastDodgeAt: 0,
    gather: null, fishing: null, duel: null, duelReqs: new Map(), lastDuelReqAt: 0,
    partyReqs: new Map(), lastPartyReqAt: 0, blocked: new Map(),
    known: new Set(), dead: false, deadAt: 0,
    sent: { hp: -1, mp: -1, sta: -1 }, nextMeAt: 0, lastHpB: -1, nextSaveAt: now + 30000,
    chatTimes: [], lastChat: '', lastChatAt: 0, chatRepeat: 0, chatLog: [],
    msgTokens: 120, msgAt: now, rejects: 0, gone: false,
  };
  if (d.food) p.buffs.push({ ...d.food.buff, until: now + d.food.remain });
  rollDaily(p, now);
  recalc(p);
  if (!(p.hp > 0)) {   // 죽은 채로 나갔으면 마을에서 절반 체력으로
    Object.assign(p, startPoint());
    p.hp = Math.ceil(p.stats.mhp * 0.5); p.mp = Math.max(p.mp, Math.ceil(p.stats.mmp * 0.5));
  }
  return p;
}

// 능력치 재계산 (레벨/장비/버프가 바뀌었을 때)
export function recalc(p) {
  p.stats = playerStats(p.classId, p.lv, p.eq, p.buffs);
  if (p.hp > p.stats.mhp) p.hp = p.stats.mhp;
  if (p.mp > p.stats.mmp) p.mp = p.stats.mmp;
}

export function weaponTier(p) {
  return p.eq.weapon ? ITEMS[p.eq.weapon.id].tier : 0;
}

export function publicBuffs(p) {
  return p.buffs.map((b) => ({ ...b }));
}

// protocol.js 의 CharState
export function charState(p, now) {
  return {
    id: p.charId, name: p.name, classId: p.classId, lv: p.lv, xp: p.xp, gold: p.gold,
    x: p.x, z: p.z, r: p.r, hp: Math.ceil(p.hp), mp: Math.floor(p.mp), sta: Math.floor(p.sta),
    mhp: p.stats.mhp, mmp: p.stats.mmp, atk: p.stats.atk, def: p.stats.def, crit: p.stats.crit,
    inv: p.inv, eq: p.eq, q: p.q, life: p.life, buffs: publicBuffs(p), cds: p.cds, dead: p.dead,
    daily: p.daily, att: attState(p, now), gm: p.role === 'admin' ? 1 : 0,
  };
}

// DB 에 저장할 데이터
export function saveData(p, now) {
  const food = p.buffs.find((b) => b.id === 'food');
  let foodSave = null;
  if (food && food.until > now) {
    const buff = { id: 'food', name: food.name };
    for (const k of BUFF_KEYS) if (food[k]) buff[k] = food[k];
    foodSave = { buff, remain: food.until - now };
  }
  return {
    xp: p.xp, gold: p.gold, x: Math.round(p.x * 100) / 100, z: Math.round(p.z * 100) / 100, r: Math.round(p.r * 100) / 100,
    hp: p.dead ? 0 : Math.ceil(p.hp), mp: Math.floor(p.mp), inv: p.inv, eq: p.eq, q: p.q, life: p.life, food: foodSave, daily: p.daily, att: p.att,
  };
}

// 버프 추가(같은 id 는 교체)
export function addBuff(world, p, buff, durSec) {
  const now = world.now;
  p.buffs = p.buffs.filter((b) => b.id !== buff.id);
  const b = { id: buff.id, name: buff.name, until: now + durSec * 1000 };
  for (const k of BUFF_KEYS) if (buff[k]) b[k] = buff[k];
  p.buffs.push(b);
  const ratio = p.stats.mhp > 0 ? p.hp / p.stats.mhp : 1;
  const oldMhp = p.stats.mhp;
  recalc(p);
  if (p.stats.mhp > oldMhp && !p.dead) p.hp = Math.min(p.stats.mhp, Math.max(p.hp, Math.round(ratio * p.stats.mhp)));
  world.sendBuffs(p);
  world.sendStats(p);
}

export function isInvulnerable(p, now) {
  return now >= p.iframeFrom - 60 && now <= p.iframeUntil + 100;
}

// 매 틱 갱신
export function updatePlayer(world, p, now, dt) {
  if (p.budget < BUDGET_CAP) p.budget = Math.min(BUDGET_CAP, p.budget + BUDGET_RATE * dt);

  if (p.buffs.length) {
    let expired = false;
    for (const b of p.buffs) if (b.until <= now) { expired = true; break; }
    if (expired) {
      p.buffs = p.buffs.filter((b) => b.until > now);
      recalc(p);
      world.sendBuffs(p);
      world.sendStats(p);
    }
  }
  if (p.dead) return;

  if (p.stunUntil && now >= p.stunUntil) { p.stunUntil = 0; world.setSt(p, p.st & ~ST_STUN); }
  if (p.stealthUntil && now >= p.stealthUntil) { p.stealthUntil = 0; world.setSt(p, p.st & ~ST_STEALTH); }

  const s = p.stats;
  if (p.sta < STAMINA_MAX) p.sta = Math.min(STAMINA_MAX, p.sta + STAMINA_REGEN * dt);
  if (p.mp < s.mmp) p.mp = Math.min(s.mmp, p.mp + s.mmp * 0.02 * dt);
  if (p.hp < s.mhp) {
    let gain = s.regen * dt;
    if (now - p.lastCombatAt > 6000) gain += s.mhp * 0.015 * dt;
    if (gain > 0) p.hp = Math.min(s.mhp, p.hp + gain);
  }

  if (p.gather || p.fishing) updateLife(world, p, now);

  if (now >= p.nextMeAt) {
    p.nextMeAt = now + 500;
    const hp = Math.ceil(p.hp), mp = Math.floor(p.mp), sta = Math.floor(p.sta);
    let msg = null;
    if (hp !== p.sent.hp) { (msg ||= { t: 'me' }).hp = hp; p.sent.hp = hp; }
    if (mp !== p.sent.mp) { (msg ||= { t: 'me' }).mp = mp; p.sent.mp = mp; }
    if (sta !== p.sent.sta) { (msg ||= { t: 'me' }).sta = sta; p.sent.sta = sta; }
    if (msg) world.send(p, msg);
  }
}

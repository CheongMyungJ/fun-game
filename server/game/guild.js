// 문파: 세우기, 들이기, 직위, 주간 의뢰와 문파 레벨.
// 문파원이 하나라도 접속해 있는 문파만 메모리에 둔다. 사람이 드나드는 일은 DB 에 먼저 적고, 의뢰 진척은 모아 두었다가 가끔 적는다.
import { GUILD, GUILD_NAME_RE, GUILD_KEYS, QUEST_XP, ALL_XP, addGuildXp, guildQuests } from '../../shared/guild.js';
import { cleanVil, packVil, markCode } from '../../shared/gvil.js';
import { weekKey } from '../../shared/trial.js';
import { josa } from '../../shared/josa.js';
import { NAME_RE } from '../../shared/protocol.js';
import { Refused, makeGuild } from '../db/together.js';
import { maskChat, nameProblem } from '../filter.js';
import { findOnline } from './social.js';
import { later, refuse, tooFast } from './later.js';
import { newOp } from './mail.js';
import { recalc } from './player.js';
import { closeVil } from './gvil.js';
import { tugHello, tugGone, tugForget } from './tug.js';
import { isInt } from './util.js';

const SAVE_MS = 15000, IDLE_MS = 60000, WEEK_MS = 2500;

const WORDS = {
  none: '문파에 들어 있지 않습니다.', grade: '문파에서 그럴 권한이 없습니다.', member: '이미 문파에 들어 있는 사람입니다.', name: '이미 있는 문파 이름입니다.',
  asked: '이미 청해 두었습니다. 답을 기다리는 중입니다.', gone: '이미 사라진 신청이거나 문파입니다.', full: `문파가 가득 찼습니다. (${GUILD.max}명)`,
  asks: '답을 기다리는 사람이 너무 많습니다.', myAsks: `문파 신청은 ${GUILD.myAsksMax}곳까지 할 수 있습니다.`, leader: '문주는 먼저 다른 사람에게 자리를 넘기거나 문파를 해산해야 합니다.',
  last: '문주 혼자 남았을 때만 해산할 수 있습니다. 떠나려면 다른 사람에게 문주 자리를 넘기세요.',
};

// ---------------------------------------------------------------- 메모리에 둔 문파
// g: { id, name, note, level, xp, week, qs: 이번 주 의뢰, m: Map(캐릭터 id → 사람), asks: Map, tail: 차례를 지키는 줄 }
export const guildPlayers = (world, g) => [...g.m.keys()].map((id) => world.byChar.get(id)).filter((q) => q && q.guild === g);
export const guildSay = (world, g, text, kind = 'info') => { for (const q of guildPlayers(world, g)) world.sys(q, text, kind); };
const say = guildSay;
export const gradeOf = (g, p) => g.m.get(p.charId)?.grade ?? -1;

function fill(g, row) {
  Object.assign(g, { name: row.name, note: row.note });
  g.m = new Map(row.members.map((x) => [x.id, x]));
  g.asks = new Map(row.asks.map((x) => [x.id, x]));
}
export async function getGuild(world, id) {
  const have = world.guilds.get(id);
  if (have) { have.idleAt = world.now; return have; }
  let job = world.guildLoads.get(id);
  if (!job) {
    job = (async () => {
      const row = await world.db.loadGuild(id);
      if (!row) return null;
      const g = { id, level: row.level, xp: row.xp, week: cleanWeek(row.week), vil: cleanVil(row.vil, row.name), vrun: null, qs: [], tail: Promise.resolve(), idleAt: world.now, dirty: false, saveAt: 0, weekSent: 0, weekNew: false };
      fill(g, row);
      rollWeek(world, g);
      world.guilds.set(id, g);
      return g;
    })().finally(() => world.guildLoads.delete(id));
    world.guildLoads.set(id, job);
  }
  return job;
}
// 한 문파의 일은 한 번에 하나씩: 두 장로가 한꺼번에 눌러도 앞사람이 한 일을 보고 한다
function inTurn(g, fn) {
  const job = g.tail.then(fn);
  g.tail = job.catch(() => {});
  return job;
}

// ---------------------------------------------------------------- 주간 의뢰
// week: { k: 주, s: 문파원 수(그 주에 가장 많았던), p: 진척, c: 끝냄, by: { 캐릭터 id: 보탠 몫(%) } }
function cleanWeek(w) {
  const num = (v) => (Number.isFinite(v) && v > 0 ? v : 0), three = (a) => [0, 1, 2].map((i) => num(a?.[i]));
  if (!w || typeof w.k !== 'string') return { k: '', s: 1, p: [0, 0, 0], c: [0, 0, 0], by: {} };
  return { k: w.k, s: Math.max(1, num(w.s)), p: three(w.p), c: three(w.c), by: Object.fromEntries(Object.entries(w.by || {}).map(([id, v]) => [id, num(v)])) };
}
function rollWeek(world, g) {
  const k = weekKey(world.now), size = Math.max(1, g.m.size);
  if (g.week.k !== k) { g.week = { k, s: size, p: [0, 0, 0], c: [0, 0, 0], by: {} }; g.vil.spar = []; g.dirty = true; g.weekNew = true; } else if (size > g.week.s) { g.week.s = size; g.dirty = true; g.weekNew = true; } else if (g.qs.length) return;
  g.qs = guildQuests(g.week.k, g.week.s);
}

// 문파 의뢰에 보탠다. key 는 countDeed 가 세는 이름(kill, gather …)과 'dungeon'(던전 끝까지 깨기). 세지 않는 이름은 그냥 지나간다
export function guildCredit(world, p, key, n = 1) {
  const g = p.guild;
  if (!g || p.gone || !GUILD_KEYS.has(key) || !(n > 0)) return;
  rollWeek(world, g);
  const w = g.week;
  g.qs.forEach((q, i) => {
    if (q.key !== key || w.c[i]) return;
    const add = Math.min(n, q.n - w.p[i]);
    w.p[i] += add;
    w.by[p.charId] = (w.by[p.charId] || 0) + (add / q.n) * 100;
    g.dirty = true; g.weekNew = true;
    if (w.p[i] >= q.n) finish(world, g, i);
  });
}
// 문파 경험치를 더하고, 레벨이 오르면 알린다
export function guildXp(world, g, xp) {
  const up = addGuildXp(g, xp);
  g.dirty = true;
  if (up) {
    say(world, g, `문파 레벨이 ${josa(g.level, '이')} 되었습니다! 문파원 모두 경험치와 엽전을 ${g.level}% 더 얻습니다.`, 'good');
    for (const q of guildPlayers(world, g)) { recalc(q); world.sendStats(q); }
  }
  sendWeek(world, g);
}
function finish(world, g, i) {
  const w = g.week;
  w.c[i] = 1;
  const all = w.c.every(Boolean);
  say(world, g, `문파 의뢰 「${g.qs[i].name}」 완료!${all ? ' 이번 주 의뢰를 모두 해냈습니다.' : ''}`, 'good');
  guildXp(world, g, QUEST_XP + (all ? ALL_XP : 0));
  g.saveAt = 0;   // 끝낸 의뢰는 바로 적는다
}

// ---------------------------------------------------------------- 알리기
const brief = (x) => ({ cid: x.id, n: x.name, c: x.classId, lv: x.lv });
function guildMsg(world, g, p) {
  const me = gradeOf(g, p);
  return {
    t: 'guild', s: 'set',
    g: {
      id: g.id, n: g.name, note: g.note, lv: g.level, xp: g.xp, wk: weekOut(g), me,
      m: [...g.m.values()].map((x) => { const q = world.byChar.get(x.id); return { ...brief(x), lv: q ? q.lv : x.lv, g: x.grade, on: q ? 1 : 0, seen: x.seen, by: Math.round(g.week.by[x.id] || 0) }; }),
      asks: me >= 1 ? [...g.asks.values()].map(brief) : [], vil: packVil(g),
    },
  };
}
const weekOut = (g) => ({ k: g.week.k, s: g.week.s, p: g.week.p, c: g.week.c });
function sendWeek(world, g) {
  g.weekNew = false; g.weekSent = world.now;
  const s = JSON.stringify({ t: 'guild', s: 'wk', lv: g.level, xp: g.xp, wk: weekOut(g) });
  for (const q of guildPlayers(world, g)) world.send(q, s);
}
const broadcast = (world, g) => { for (const q of guildPlayers(world, g)) world.send(q, guildMsg(world, g, q)); };
const sendNone = (world, p) => world.send(p, { t: 'guild', s: 'none', inv: p.joins.filter((j) => j.kind === 'inv').map(joinOut), ask: p.joins.filter((j) => j.kind === 'ask').map(joinOut) });
const joinOut = (j) => ({ id: j.id, n: j.name, lv: j.level });
async function loadJoins(world, p) {
  const joins = await world.db.guildJoins(p.charId);
  if (p.gone || p.guild) return;
  p.joins = joins;
  sendNone(world, p);
}

function changed(world, p) {
  recalc(p);
  world.sendStats(p);
  world.sendNear(p, { t: 'look', id: p.id, gn: p.guild?.name || '', ge: p.guild ? markCode(p.guild.vil.em) : '' }, p);
}
function attach(world, p, g) {
  if (p.gone || p.guild === g || !g.m.has(p.charId)) return;
  p.guild = g; p.joins = [];
  changed(world, p);
  world.send(p, guildMsg(world, g, p));
  tugHello(world, p);
}
// 문파에서 빠졌다(접속해 있으면 알린다)
function detach(world, g, charId, text) {
  g.m.delete(charId);
  delete g.week.by[charId];
  const q = world.byChar.get(charId);
  if (!q || q.guild !== g) return;
  q.guild = null;
  changed(world, q);
  world.sys(q, text, 'warn');
  sendNone(world, q);
}
// 새 문파원
function enter(world, g, x) {
  g.m.set(x.id, x);
  g.asks.delete(x.id);
  rollWeek(world, g);
  const q = world.byChar.get(x.id);
  if (q) { x.lv = q.lv; attach(world, q, g); }
  say(world, g, `${x.name}님이 문파에 들어왔습니다.`, 'good');
  broadcast(world, g);
}

// ---------------------------------------------------------------- 접속·저장
export function guildJoin(world, p) {
  (async () => {
    const id = await world.db.guildIdOf(p.charId);
    const g = id && !p.gone ? await getGuild(world, id) : null;
    if (g?.m.has(p.charId)) { attach(world, p, g); for (const q of guildPlayers(world, g)) if (q !== p) world.send(q, { t: 'guild', s: 'on', cid: p.charId, on: 1, lv: p.lv }); } else await loadJoins(world, p);
  })().catch((e) => world.fail('문파 읽기', e));
}
export function guildLeave(world, p) {
  const g = p.guild, x = g?.m.get(p.charId);
  if (!x) return;
  x.lv = p.lv; x.seen = Date.now();
  for (const q of guildPlayers(world, g)) if (q !== p) world.send(q, { t: 'guild', s: 'on', cid: p.charId, on: 0, lv: p.lv, seen: x.seen });
}
function save(world, g) {
  g.dirty = false; g.saveAt = world.now + SAVE_MS;
  for (const [id, v] of Object.entries(g.week.by)) g.week.by[id] = Math.round(v * 100) / 100;
  return world.db.saveGuild(g).catch((e) => { g.dirty = true; world.fail('문파 저장', e); });
}
export function updateGuilds(world, now) {
  for (const g of world.guilds.values()) {
    rollWeek(world, g);
    if (g.weekNew && now - g.weekSent > WEEK_MS) sendWeek(world, g);
    if (g.dirty && now >= g.saveAt) save(world, g);
    if (g.vrun || guildPlayers(world, g).length) g.idleAt = now;
    else if (!g.dirty && now - g.idleAt > IDLE_MS) world.guilds.delete(g.id);
  }
}
export const flushGuilds = (world) => Promise.all([...world.guilds.values()].filter((g) => g.dirty).map((g) => save(world, g)));
// 캐릭터가 지워졌다: DB 에는 이미 반영되었으니 다시 읽는다
export function guildForget(world, charId) {
  tugForget(world, charId);
  for (const g of world.guilds.values()) {
    if (!g.m.has(charId) && !g.asks.has(charId)) continue;
    inTurn(g, async () => {
      const row = await world.db.loadGuild(g.id);
      if (!row) { world.guilds.delete(g.id); return; }
      fill(g, row);
      delete g.week.by[charId];
      broadcast(world, g);
    }).catch((e) => world.fail('문파 읽기', e));
  }
}

// ---------------------------------------------------------------- 요청
// 문파 안에서 하는 일. need: 있어야 하는 등급. 차례가 왔을 때 다시 확인한다
function act(world, p, what, need, fn) {
  const g = p.guild;
  if (!g) return world.sys(p, WORDS.none, 'warn');
  if (tooFast(world, p, 'guild')) return;
  later(world, p, what, () => inTurn(g, () => {
    if (p.guild !== g) throw new Refused('none');
    if (gradeOf(g, p) < need) throw new Refused('grade');
    return fn(g);
  }), WORDS);
}
const cidOf = (msg) => (isInt(msg.cid, 1, 1e15) ? msg.cid : 0);

// 지금 상태 다시 받기
export function handleGuild(world, p) {
  if (tooFast(world, p, 'guildInfo', 15)) return;
  if (p.guild) world.send(p, guildMsg(world, p.guild, p)); else later(world, p, '문파 읽기', () => loadJoins(world, p));
}
export function handleGuildFind(world, p, msg) {
  if (tooFast(world, p, 'guildFind', 15)) return;
  const q = typeof msg.q === 'string' ? msg.q.trim().slice(0, 8) : '';
  later(world, p, '문파 찾기', async () => { world.send(p, { t: 'guild', s: 'found', q, list: await world.db.findGuilds(q) }); });
}

export function handleGuildMake(world, p, msg) {
  if (p.guild) return world.sys(p, '이미 문파에 들어 있습니다.', 'warn');
  if (tooFast(world, p, 'guildMake', 10)) return;
  const name = typeof msg.n === 'string' ? msg.n.trim() : '';
  if (!GUILD_NAME_RE.test(name)) return world.sys(p, '문파 이름은 한글·영문·숫자 2~8자입니다.', 'warn');
  const bad = nameProblem(name);
  if (bad) return world.sys(p, bad, 'warn');
  if (p.lv < GUILD.minLv) return world.sys(p, `레벨 ${GUILD.minLv}부터 문파를 세울 수 있습니다.`, 'warn');
  if (p.gold < GUILD.cost) return world.sys(p, '엽전이 모자랍니다.', 'warn');
  p.gold -= GUILD.cost;
  world.sendGold(p);
  world.savePlayer(p, {
    op: newOp('guild'), kind: 'guild', run: (t) => makeGuild(t, p.charId, name),
    done: ({ id }) => {
      getGuild(world, id).then((g) => {
        if (!g) return;
        attach(world, p, g);
        world.sendAll({ t: 'sys', text: `${p.name}님이 문파 「${name}」${josa(name, '을').slice(name.length)} 세웠습니다!`, kind: 'good' });
      }).catch((e) => world.fail('문파 읽기', e));
    },
    fail: (e) => {
      p.gold += GUILD.cost;
      world.savePlayer(p);
      if (p.gone) return;
      world.sendGold(p);
      refuse(world, p, e, { ...WORDS, member: '이미 문파에 들어 있습니다.' });
    },
  });
}

// 초대: 접속해 있는 사람은 { id }, 아니면 { n: 이름 }. 접속해 있지 않아도 초대가 남는다
export function handleGuildInv(world, p, msg) {
  const t = findOnline(world, msg), name = t ? t.name : typeof msg.n === 'string' ? msg.n.trim() : '';
  if (!NAME_RE.test(name)) return world.sys(p, '그런 이름의 사람이 없습니다.', 'warn');
  act(world, p, '문파 초대', 1, async (g) => {
    const c = t ? { id: t.charId, account_id: t.accountId, name: t.name } : await world.db.findCharacter(name);
    if (!c) return world.sys(p, '그런 이름의 사람이 없습니다.', 'warn');
    if (g.m.has(c.id)) return world.sys(p, '이미 우리 문파 사람입니다.', 'warn');
    if (p.blocked.has(c.account_id) || await world.db.isBlocked(c.account_id, p.accountId)) return world.sys(p, '문파에 초대할 수 없는 상대입니다.', 'warn');
    if (g.m.size >= GUILD.max) throw new Refused('full');
    if (await world.db.guildJoinPut(g.id, c.id, 'inv') === 'match') return enter(world, g, await world.db.guildAdmit(g.id, c.id, 'ask'));
    world.sys(p, `${c.name}님을 문파에 초대했습니다.`);
    const q = world.byChar.get(c.id);
    if (!q) return;
    await loadJoins(world, q);
    world.send(q, { t: 'guild', s: 'inv', id: g.id, gn: g.name, n: p.name, lv: g.level });
  });
}

// 들어가고 싶다고 청하기
export function handleGuildAsk(world, p, msg) {
  if (!isInt(msg.id, 1, 1e15) || tooFast(world, p, 'guildAsk', 8)) return;
  if (p.guild) return world.sys(p, '이미 문파에 들어 있습니다.', 'warn');
  later(world, p, '문파 신청', async () => {
    const g = await getGuild(world, msg.id);
    if (!g) throw new Refused('gone');
    await inTurn(g, async () => {
      if (g.m.size >= GUILD.max) throw new Refused('full');
      if (await world.db.guildJoinPut(g.id, p.charId, 'ask') === 'match') return enter(world, g, await world.db.guildAdmit(g.id, p.charId, 'inv'));
      g.asks.set(p.charId, { id: p.charId, name: p.name, classId: p.classId, lv: p.lv });
      world.sys(p, `「${g.name}」 문파에 들어가고 싶다고 청했습니다.`);
      for (const q of guildPlayers(world, g)) if (gradeOf(g, q) >= 1) { world.sys(q, `${p.name}님이 문파에 들어오고 싶어 합니다. 사람들 → 문파에서 답해 주세요.`, 'good'); world.send(q, guildMsg(world, g, q)); }
      await loadJoins(world, p);
    });
  }, { ...WORDS, member: '이미 문파에 들어 있습니다.' });
}

// 받은 초대에 답하기({ id, ok: 1 }), 초대 거절·내 신청 거두기({ id, ok: 0 })
export function handleGuildAns(world, p, msg) {
  if (!isInt(msg.id, 1, 1e15) || !p.joins.some((j) => j.id === msg.id) || tooFast(world, p, 'guildAns')) return;
  later(world, p, '문파 초대 답', async () => {
    const g = await getGuild(world, msg.id);
    if (!g) { await loadJoins(world, p); throw new Refused('gone'); }
    await inTurn(g, async () => {
      if (msg.ok) return enter(world, g, await world.db.guildAdmit(g.id, p.charId, 'inv'));
      await world.db.guildJoinDrop(g.id, p.charId);
      if (g.asks.delete(p.charId)) broadcast(world, g);
      await loadJoins(world, p);
    });
  }, WORDS);
}

// 들어오고 싶다는 사람에게 답하기
export function handleGuildJudge(world, p, msg) {
  const cid = cidOf(msg);
  if (!cid) return;
  act(world, p, '문파 신청 답', 1, async (g) => {
    if (!g.asks.has(cid)) throw new Refused('gone');
    if (msg.ok) {
      if (g.m.size >= GUILD.max) throw new Refused('full');
      try { return enter(world, g, await world.db.guildAdmit(g.id, cid, 'ask')); } catch (e) {
        if (e instanceof Refused && e.why !== 'full') { g.asks.delete(cid); broadcast(world, g); }   // 그사이 다른 문파에 들어갔다
        throw e;
      }
    }
    await world.db.guildJoinDrop(g.id, cid);
    g.asks.delete(cid);
    broadcast(world, g);
    const q = world.byChar.get(cid);
    if (q) { world.sys(q, `「${g.name}」 문파에서 신청을 받아들이지 않았습니다.`, 'warn'); await loadJoins(world, q); }
  });
}

export function handleGuildLeave(world, p) {
  act(world, p, '문파 떠나기', 0, async (g) => {
    if (gradeOf(g, p) === 2) throw new Refused('leader');
    await world.db.guildRemove(g.id, p.charId);
    detach(world, g, p.charId, `「${g.name}」 문파를 떠났습니다.`);
    say(world, g, `${p.name}님이 문파를 떠났습니다.`);
    broadcast(world, g);
  });
}
export function handleGuildKick(world, p, msg) {
  const cid = cidOf(msg);
  act(world, p, '문파에서 내보내기', 1, async (g) => {
    const x = g.m.get(cid);
    if (!x || cid === p.charId) return;
    if (x.grade >= gradeOf(g, p)) throw new Refused('grade');
    await world.db.guildRemove(g.id, cid);
    detach(world, g, cid, `「${g.name}」 문파에서 내보내졌습니다.`);
    say(world, g, `${x.name}님이 문파에서 나갔습니다.`);
    broadcast(world, g);
  });
}
// { cid, g: 0 문하 | 1 장로 | 2 문주 자리 넘기기 }
export function handleGuildGrade(world, p, msg) {
  const cid = cidOf(msg);
  if (!isInt(msg.g, 0, 2)) return;
  act(world, p, '문파 직위', 2, async (g) => {
    const x = g.m.get(cid);
    if (!x || cid === p.charId || x.grade === msg.g) return;
    if (msg.g === 2) {
      await world.db.guildHand(g.id, p.charId, cid);
      g.m.get(p.charId).grade = 1;
    } else await world.db.guildGrade(g.id, cid, msg.g);
    x.grade = msg.g;
    say(world, g, `${x.name}님이 ${['문하가', '장로가', '문주가'][msg.g]} 되었습니다.`, 'good');
    broadcast(world, g);
  });
}
export function handleGuildNote(world, p, msg) {
  if (typeof msg.text !== 'string') return;
  // eslint-disable-next-line no-control-regex
  const text = maskChat([...msg.text.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202f\u2060-\u206f\ufeff]/g, ' ').trim()].slice(0, GUILD.noteMax).join(''));
  act(world, p, '문파 알림글', 1, async (g) => {
    await world.db.guildNote(g.id, text);
    g.note = text;
    if (text) say(world, g, `문파 알림글이 바뀌었습니다: ${text}`);
    broadcast(world, g);
  });
}
// 해산: 문주 혼자 남았을 때만. 여럿이 함께 키운 것을 한 사람이 한순간에 없애지 못하게 한다
export function handleGuildEnd(world, p) {
  act(world, p, '문파 해산', 2, async (g) => {
    if (g.m.size > 1) throw new Refused('last');
    await world.db.guildEnd(g.id);
    closeVil(world, g, '문파가 해산되어 마을을 비웠습니다.');
    world.guilds.delete(g.id); tugGone(world, g.id);
    g.dirty = false;
    detach(world, g, p.charId, `「${g.name}」 문파를 해산했습니다.`);
  });
}

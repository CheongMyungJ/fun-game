// 남은 발자취: 쓰러진 자리의 넋과 달래기, 있었던 일 적어 두기, 이야기꾼. 규칙과 글은 shared/trace.js
//   world.trace { souls: Map, chron: [], owe: Map 캐릭터 id → 받을 이야기값, next }   ('세계 상태'와 함께 저장된다)
//   p.tr { w: 들은 나그네, day, d: 오늘 달랜 나그네, nw: 오늘 처음 들은 나그네, r: 오늘 달랜 사람 수, n: 모두, td: 이야기꾼의 여운을 받은 날 }
//   → { t:'tr', a:'soothe', id } | { a:'words', w } | { a:'tell' }
//   ← { t:'tr', s:'init', tr, souls } | { s:'add', soul } | { s:'del', id } | { s:'words', id, w } | { s:'done', … } | { s:'fly', … } | { s:'tale', tale }
import { SOUL, WORDS, WANDERER_BY_ID, wanderersFor, soulGift, backGift, SOUL_BUFF, CHRON, CHRON_KINDS, OLD_TALES, buildTale, oldTale, validChron } from '../../shared/trace.js';
import { MONSTERS } from '../../shared/monsters.js';
import { NPCS, areaAt } from '../../shared/world.js';
import { CLASSES } from '../../shared/classes.js';
import { xpShare } from '../../shared/formulas.js';
import { dayKey } from '../../shared/daily.js';
import { inJine } from '../../shared/jine.js';
import { ST_GATHER } from '../../shared/protocol.js';
import { josa } from '../../shared/josa.js';
import { stopLife } from './life.js';
import { standUp } from './inn.js';
import { dismount } from './horse.js';
import { addBuff } from './player.js';
import { addXp, giveItems } from './rewards.js';
import { questCredit } from './quests.js';
import { countDeed } from './deeds.js';
import { sendMail } from './mail.js';
import { tooFast } from './later.js';
import { isInt, r2 } from './util.js';

export const newTrace = () => ({ souls: new Map(), chron: [], owe: new Map(), next: 1, back: new Map() });
const T = (world) => (world.trace ||= newTrace());
const out = (s) => ({ id: s.id, n: s.n, lv: s.lv, c: s.c, by: s.by, x: s.x, z: s.z, w: s.w, at: s.at });
const TELLERS = NPCS.filter((n) => n.roles.includes('teller'));

export function sanitizeTr(t) {
  const list = (a) => (Array.isArray(a) ? [...new Set(a.filter((id) => typeof id === 'string' && Object.hasOwn(WANDERER_BY_ID, id)))] : []), day = (s) => (typeof s === 'string' ? s.slice(0, 10) : '');
  return { w: list(t?.w), day: day(t?.day), d: list(t?.d), nw: list(t?.nw), r: Math.max(0, t?.r | 0), n: Math.max(0, t?.n | 0), td: day(t?.td) };
}
const today = (world, p) => { const day = dayKey(world.clock()); if (p.tr.day !== day) Object.assign(p.tr, { day, d: [], nw: [], r: 0 }); return day; };

// ---------------------------------------------------------------- 저장과 되살리기
export const traceState = (world) => { const t = T(world); return { souls: [...t.souls.values()], chron: t.chron, owe: [...t.owe], next: t.next }; };
export function restoreTrace(world, saved) {
  const t = T(world), now = world.clock(); if (!saved || typeof saved !== 'object') return;
  for (const s of Array.isArray(saved.souls) ? saved.souls : []) if (s && isInt(s.id, 1, 1e9) && typeof s.n === 'string' && CLASSES[s.c] && Number.isFinite(s.x) && Number.isFinite(s.z) && now - s.at < SOUL.keep) t.souls.set(s.id, { id: s.id, char: s.char | 0, acc: s.acc | 0, n: s.n, lv: s.lv | 0, c: s.c, by: MONSTERS[s.by] ? s.by : '', x: s.x, z: s.z, w: isInt(s.w, 0, WORDS.length - 1) ? s.w : 0, at: s.at });
  t.chron = (Array.isArray(saved.chron) ? saved.chron : []).filter((e) => validChron(e) && now - e.at < CHRON.keep).slice(-CHRON.max);
  t.owe = new Map((Array.isArray(saved.owe) ? saved.owe : []).filter((o) => Array.isArray(o) && isInt(o[0], 1, 1e12) && isInt(o[1], 1, 1e6)));
  t.next = Math.max(saved.next | 0, 1, ...[...t.souls.keys()].map((k) => k + 1));
}
// 캐릭터를 지우면 남긴 자취도 지운다
export function traceForget(world, charId) {
  const t = T(world); t.owe.delete(charId); t.chron = t.chron.filter((e) => e.id !== charId);
  for (const s of t.souls.values()) if (s.char === charId) drop(world, s);
}
export function traceJoin(world, p) {
  const t = T(world); today(world, p);
  world.send(p, { t: 'tr', s: 'init', tr: p.tr, souls: [...t.souls.values()].map(out) });
  const owe = t.owe.get(p.charId); if (!owe) return;
  t.owe.delete(p.charId); p.gold += owe; world.sendGold(p); world.sys(p, `자리를 비운 사이 이야기꾼이 그대의 이야기를 ${Math.round(owe / CHRON.tip)}번 들려주었습니다. 이야기값 ${owe}냥을 받았습니다.`, 'good');
}

// ---------------------------------------------------------------- 넋
function drop(world, s) { T(world).souls.delete(s.id); world.sendAll({ t: 'tr', s: 'del', id: s.id }); }
// 들판에서 쓰러졌을 때. 한 사람의 넋은 하나만 남는다
export function leaveSoul(world, p, byId) {
  if (p.run || p.grid || p.room || p.duel || p.pro?.on || (world.jine?.b && inJine(p.x, p.z, 14))) return;
  const t = T(world), m = byId ? world.monsters?.get(byId) : null;
  for (const s of t.souls.values()) if (s.char === p.charId) drop(world, s);
  while (t.souls.size >= SOUL.max) drop(world, t.souls.values().next().value);
  const s = { id: t.next++, char: p.charId, acc: p.accountId, n: p.name, lv: p.lv, c: p.classId, by: m && MONSTERS[m.def.id] ? m.def.id : '', x: r2(p.x), z: r2(p.z), w: 0, at: world.clock() };
  t.souls.set(s.id, s); world.sendAll({ t: 'tr', s: 'add', soul: out(s), me: p.id });
}
function words(world, p, w) {
  if (!isInt(w, 0, WORDS.length - 1)) return;
  for (const s of T(world).souls.values()) if (s.char === p.charId && world.clock() - s.at < 600e3 && s.w !== w) { s.w = w; world.sendAll({ t: 'tr', s: 'words', id: s.id, w }); }
}
const say = (world, p, text) => world.sys(p, text, 'warn');
function soothe(world, p, id) {
  if (p.dead || p.run || p.grid || p.room || p.duel || p.stunUntil > world.now) return;
  const day = today(world, p), real = isInt(id, 1, 1e9) ? T(world).souls.get(id) : null, wan = !real && typeof id === 'string' && Object.hasOwn(WANDERER_BY_ID, id) ? WANDERER_BY_ID[id] : null, s = real || wan;
  if (!s || Math.hypot(p.x - s.x, p.z - s.z) > SOUL.r + 1.5) return;
  if (real && real.acc === p.accountId) return say(world, p, '제 넋은 스스로 달랠 수 없습니다. 누군가 지나가기를 기다려 보세요.');
  if (wan && !wanderersFor(p.tr, p.lv, day, p.charId).includes(wan)) return;
  if (p.form) return say(world, p, '짐승의 몸으로는 달랠 수 없습니다.');
  stopLife(world, p, ''); standUp(world, p); dismount(world, p, 'act');
  p.gather = { id: 0, soul: id, at: world.now, endAt: world.now + SOUL.ms, x: p.x, z: p.z }; p.mv = 0;
  world.setSt(p, p.st | ST_GATHER); world.send(p, { t: 'gather', s: 'start', id: 0, soul: 1, dur: SOUL.ms / 1000 }); world.send(p, { t: 'tr', s: 'start', id, ms: SOUL.ms });
}
// 다 달랬을 때(life.js 의 finishGather 가 부른다)
export function finishSoothe(world, p, id) {
  const t = T(world), day = today(world, p), real = typeof id === 'number' ? t.souls.get(id) : null, wan = real ? null : WANDERER_BY_ID[id];
  if (typeof id === 'number' ? !real : !wan || !wanderersFor(p.tr, p.lv, day, p.charId).includes(wan)) return world.send(p, { t: 'gather', s: 'cancel', why: '넋이 이미 떠났습니다.' });
  world.send(p, { t: 'gather', s: 'done', id: 0, soul: 1 });
  const fresh = !!wan && !p.tr.w.includes(id), s = real || wan, gift = soulGift(p.lv, fresh), full = fresh || p.tr.r + p.tr.d.length < SOUL.day, xp = Math.round(xpShare(p.lv) * gift.xp * (full ? 1 : 0.3)), gold = full ? gift.gold : Math.round(gift.gold * 0.3);
  if (wan) { p.tr.d.push(id); if (fresh) { p.tr.w.push(id); p.tr.nw.push(id); countDeed(world, p, 'wander', p.tr.w.length); } } else p.tr.r++;
  p.tr.n++;
  const items = giveItems(world, p, full ? gift.items.map(([i, n]) => ({ id: i, n })) : [], '넋이 두고 간 것');
  p.gold += gold; world.sendGold(p); world.sendInv(p);
  world.send(p, { t: 'tr', s: 'done', id, tr: p.tr, fresh: fresh ? 1 : 0, gold, xp, items, who: real ? real.n : undefined });
  addXp(world, p, xp); addBuff(world, p, { id: SOUL_BUFF.id, name: SOUL_BUFF.name, ...SOUL_BUFF.buff }, SOUL_BUFF.min * 60);
  world.sendNear(p, { t: 'tr', s: 'fly', id: p.id, x: s.x, z: s.z, real: real ? 1 : 0 }, p);
  questCredit(world, p, 'soul', real ? 'real' : 'wan', 1); countDeed(world, p, 'soul', 1);
  if (!real) return;
  drop(world, real); chron(world, p, 'soul', { a: real.n });
  const b = t.back.get(real.char)?.day === day ? t.back.get(real.char) : { day, n: 0 }, dead = world.byChar.get(real.char), where = areaAt(real.x, real.z).name || '들판'; b.n++; t.back.set(real.char, b);
  if (dead) { addBuff(world, dead, { id: SOUL_BUFF.id, name: SOUL_BUFF.name, ...SOUL_BUFF.buff }, SOUL_BUFF.min * 60); world.send(dead, { t: 'tr', s: 'eased', by: p.name }); world.sys(dead, `${josa(p.name, '이')} ${where}에 남은 그대의 넋을 달래 주었습니다.`, 'good'); }
  if (b.n > SOUL.back) return;
  const g = backGift(real.lv);
  sendMail(world, real.char, { kind: 'soul', title: `${josa(p.name, '이')} 넋을 달래며 두고 간 것`, gold: g.gold, items: g.items.map(([i, n]) => ({ id: i, n })) }, dead ? '우편함에 보답이 왔습니다.' : '').catch((e) => world.fail('넋 보답', e));
}

// ---------------------------------------------------------------- 있었던 일
// 이야기가 될 만한 일을 적는다. 같은 사람의 같은 일이 하루 안에 또 있으면 새로 고쳐 적는다
export function chron(world, p, k, { a = '', b = 0, w = [] } = {}) {
  if (!CHRON_KINDS.includes(k) || !p || p.gone) return;
  const t = T(world), at = world.clock(), e = { k, id: p.charId, ac: p.accountId, n: p.name, c: p.classId, lv: p.lv, at, a, b, w: w.slice(0, 3), h: 0 };
  const i = t.chron.findIndex((o) => o.id === e.id && o.k === k && (o.a === a || k === 'lv' || k === 'trial' || k === 'seal') && (at - o.at < 86400e3 || k !== 'boss'));
  if (i >= 0) t.chron.splice(i, 1);
  t.chron.push(e);
  const same = t.chron.filter((o) => o.k === k); if (same.length > CHRON.each) t.chron.splice(t.chron.indexOf(same[0]), 1);
  while (t.chron.length > CHRON.max) t.chron.shift();
}
function tell(world, p) {
  if (p.dead || !TELLERS.some((n) => Math.hypot(p.x - n.x, p.z - n.z) < 7) || tooFast(world, p, 'tell', 5)) return;
  const t = T(world), now = world.clock(), day = today(world, p), said = (p.told ||= []);
  // 남의 이야기를 먼저, 아직 안 들려준 것부터. 새로 들려줄 것이 모자라면 오래된 이야기를 섞는다
  const list = t.chron.filter((e) => now - e.at < CHRON.keep && !said.includes(`${e.id}|${e.k}|${e.at}`)), other = list.filter((e) => e.ac !== p.accountId), from = other.length ? other : list, olds = OLD_TALES.map((_, i) => 'o' + i).filter((k) => !said.includes(k));
  let tale;
  if (from.length && (Math.random() < 0.8 || !olds.length)) {
    const e = from[Math.floor(Math.random() ** 1.5 * from.length)]; said.push(`${e.id}|${e.k}|${e.at}`); tale = buildTale(e, Math.floor(Math.random() * 6), now);
    if (e.ac !== p.accountId && e.h < CHRON.tips) { e.h++; const hero = world.byChar.get(e.id); if (hero) { hero.gold += CHRON.tip; world.sendGold(hero); world.sys(hero, `주막의 이야기꾼이 ${p.name}님에게 그대의 이야기를 들려주었습니다. 이야기값 ${CHRON.tip}냥을 받았습니다.`, 'good'); } else if (t.owe.size < 300 || t.owe.has(e.id)) t.owe.set(e.id, (t.owe.get(e.id) || 0) + CHRON.tip); }
  } else { const k = olds.length ? olds[Math.floor(Math.random() * olds.length)] : 'o' + Math.floor(Math.random() * OLD_TALES.length); said.push(k); tale = oldTale(+k.slice(1)); }
  if (said.length > 60) said.splice(0, 30);
  const gift = p.tr.td !== day; if (gift) { p.tr.td = day; addBuff(world, p, { id: CHRON.buff.id, name: CHRON.buff.name, ...CHRON.buff.buff }, CHRON.buff.min * 60); }
  countDeed(world, p, 'tell', 1); world.send(p, { t: 'tr', s: 'tale', tale, gift: gift ? 1 : 0 });
}

export function handleTrace(world, p, msg) {
  if (msg.a === 'soothe') soothe(world, p, msg.id);
  else if (msg.a === 'words') words(world, p, msg.w);
  else if (msg.a === 'tell') tell(world, p);
}
// 가끔: 오래된 넋은 바람에 흩어진다
export function updateTrace(world) { const now = world.clock(); for (const s of T(world).souls.values()) if (now - s.at > SOUL.keep) drop(world, s); }

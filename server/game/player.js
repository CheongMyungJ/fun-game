// 플레이어 엔티티: 생성/저장/능력치/틱 갱신
import { starMods } from '../../shared/stars.js';
import { cleanDos } from '../../shared/forms.js';
import { cleanFold } from '../../shared/folding.js';
import { cleanTg } from '../../shared/sangun.js';
import { sanitizeTr } from './trace.js';
import { cleanInsight, insightMods, insightCost, oldInsight } from '../../shared/insight.js';
import { cleanForge } from '../../shared/forging.js';
import { dayKey } from '../../shared/day.js';
import { PACE, cleanVigor, knotOf, movePace, rollVigor } from '../../shared/pace.js';
import { cleanHunt, rollHuntWeek, setMods, setFx } from '../../shared/dreamhunt.js';
import { cleanRel } from '../../shared/relics.js';
import { cleanTidy } from '../../shared/tidy.js';
import { cleanJine } from '../../shared/jine.js';
import { cleanGogae } from '../../shared/gogae.js';
import { cleanGwi } from '../../shared/gwimun.js';
import { cleanGv } from '../../shared/gvil.js';
import { cleanBimu, rollBimuDay, rollBimuWeek, ringStats } from '../../shared/bimu.js';
import { cleanNm, rollNm } from '../../shared/nightmarket.js';
import { cleanFt, rollFt } from '../../shared/festival.js';
import { cleanVan, rollVan } from '../../shared/caravan.js';
import { nmBits } from './nightmarket.js';
import { cleanSg } from '../../shared/sights.js';
import { airborne, beastSpeed } from './form.js';
import { inkOut } from './talisman.js';
import { playerStats } from '../../shared/formulas.js';
import { starterKit } from '../../shared/items.js';
import { BREATH, BAG, bagSize, STAMINA_MAX, STAMINA_REGEN, LIFE_SKILLS, MAX_LEVEL, LIFE_MAX_LEVEL, RUN_SPEED } from '../../shared/constants.js';
import { SPAWN_POINT, walkable } from '../../shared/world.js';
import { insideSolid } from '../../shared/collision.js';
import { MOD_KEYS } from '../../shared/gear.js';
import { sanitizeDress, lookString } from '../../shared/looks.js';
import { FACE_ERA, renewFace } from '../../shared/face.js';
import { BOONS, boonMods } from '../../shared/boons.js';
import { sanitizeBuild, passiveMods } from '../../shared/growth.js';
import { cleanAwk } from '../../shared/awaken.js';
import { cleanPro } from '../../shared/prologue.js';
import { titleOf } from '../../shared/deeds.js';
import { guildMods } from '../../shared/guild.js';
import { ST_STUN, ST_STEALTH } from '../../shared/protocol.js';
import { QUEST_BY_ID } from '../../shared/quests.js';
import { emptyInv, sanitizeInv, sanitizeEq } from './inventory.js';
import { updateLife } from './life.js';
import { cleanBugBook } from './bugs.js';
import { cleanJars } from './brewing.js';
import { rollOrders } from './orders.js';
import { JARS } from '../../shared/brew.js';
import { cleanOrders } from '../../shared/orders.js';
import { cleanBook } from '../../shared/fishing.js';
import { sanitizeDaily, sanitizeAtt, rollDaily, attState } from './daily.js';
import { sanitizeDeeds } from './deeds.js';
import { sanitizeTrial, rollTrialWeek } from './trial.js';
import { sanitizeDungeon } from '../../shared/dungeons.js';
import { sanitizeHorses, horsesOut, saveHorses, rideSpeed } from './horse.js';
import { sanitizeMates, matesOut, mateMods } from './mates.js';
import { petsOut, petMods } from './pets.js';
import { cleanPets } from '../../shared/pets.js';
import { cleanEosa } from '../../shared/eosa.js';
import { eosaOut } from './eosa.js';
import { cleanDuo } from '../../shared/duo.js';
import { pruneTales } from './tale.js';
import { sanitizeHome } from './home.js';
import { GATE, PLOT, inPlot, toWorld } from '../../shared/plot.js';
import { CURSE } from '../../shared/curses.js';
import { isNum, clamp } from './util.js';

export const BUDGET_CAP = 8;          // 이동 거리 예산 상한(m)
const BUDGET_MAX = 25;                 // 기술과 회피로 얹어 주는 것까지 합친 상한. 쌓아 두었다가 한 번에 순간이동하지 못하게 한다
const BUDGET_RATE = RUN_SPEED * 1.15;  // 초당 쌓이는 예산(전송이 들쭉날쭉한 것을 감안해 조금 넉넉히)
const BUFF_KEYS = [...MOD_KEYS, 'warm'];

export function addBudget(p, d) { p.budget = Math.min(BUDGET_MAX, p.budget + d); }

export function defaultLife() {
  const l = {};
  for (const s of LIFE_SKILLS) l[s] = { lv: 1, xp: 0 };
  l.book = {};                               // 물고기 도감 { id: [마릿수, 가장 큰 크기] }
  l.bugs = {}; l.jars = []; l.own = 0; l.ord = cleanOrders(null);      // 풀벌레 도감, 담근 독, 놓은 옹기 독의 수, 납품과 단골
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

// intro: 첫 장면(prologue.js)부터 시작한다
export function newCharacterData(classId, face = '', intro = false) {
  const kit = starterKit(classId);
  const inv = emptyInv();
  kit.inventory.forEach((it, i) => { inv[i] = { ...it }; });
  const st = playerStats(classId, 1, kit.equipment);
  return {
    xp: 0, gold: kit.gold, ...startPoint(), hp: st.mhp, mp: st.mmp,
    inv, eq: kit.equipment, q: { active: {}, done: [], rep: {}, way: {} }, life: defaultLife(), food: null, face: renewFace(face, classId), fv: FACE_ERA, ...(intro ? { pro: 1 } : null),
  };
}

function sanitizeQuests(q) {
  const out = { active: {}, done: [], rep: {}, way: {} };
  if (!q || typeof q !== 'object') return out;
  if (q.way && typeof q.way === 'object') for (const [id, v] of Object.entries(q.way)) if (QUEST_BY_ID[id] && Number.isInteger(v) && v >= 0 && v < 4) out.way[id] = v;      // 갈림길에서 고른 것
  if (q.rep && typeof q.rep === 'object') for (const [id, day] of Object.entries(q.rep)) if (QUEST_BY_ID[id]?.rep && /^\d{4}-\d\d-\d\d$/.test(day)) out.rep[id] = day;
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
    out.book = cleanBook(l.book); out.bugs = cleanBugBook(l.bugs); out.own = clamp(l.own | 0, 0, JARS.max - JARS.base - 1); out.jars = cleanJars(l.jars); out.ord = cleanOrders(l.ord);
  }
  return out;
}

function sanitizeFood(f, id = 'food') {
  if (!f || typeof f !== 'object' || !f.buff || !(f.remain > 0)) return null;
  const buff = { id, name: String(f.buff.name || '음식').slice(0, 20) };
  for (const k of BUFF_KEYS) if (isNum(f.buff[k])) buff[k] = f.buff[k];
  return { buff, remain: Math.min(f.remain, 3600 * 1000) };
}

// 정성이 장비마다 따로 쌓이던 때의 저장이면, 그 실패를 모아 불똥이에게 먹인다
function oldFire(d) {
  const fg = cleanForge(d.fg); if (d.fg) return fg;
  const all = [...(Array.isArray(d.inv) ? d.inv : []), ...Object.values(d.eq && typeof d.eq === 'object' ? d.eq : {})];
  fg.s = Math.min(40, all.reduce((n, it) => n + Math.max(0, it?.f | 0), 0)); return fg;
}
export function sanitizeData(d, classId, lv) {
  const base = newCharacterData(classId), bag = clamp(d.bag | 0, 0, BAG.costs.length);
  const out = {
    bag,
    xp: d.xv === PACE ? Math.max(0, Math.floor(d.xp) || 0) : movePace(d.xp || 0, lv), vig: cleanVigor(d.vig), fg: oldFire(d), kn: Math.max(0, d.kn | 0), gold: Math.max(0, Math.floor(d.gold) || 0),
    x: isNum(d.x) ? d.x : base.x, z: isNum(d.z) ? d.z : base.z, r: isNum(d.r) ? d.r : base.r,
    hp: isNum(d.hp) ? d.hp : base.hp, mp: isNum(d.mp) ? d.mp : base.mp,
    inv: sanitizeInv(d.inv, bagSize(bag)), eq: sanitizeEq(d.eq), q: sanitizeQuests(d.q), life: sanitizeLife(d.life), food: sanitizeFood(d.food), rest: sanitizeFood(d.rest, 'rest'), drink: sanitizeFood(d.drink, 'drink'), wish: sanitizeFood(d.wish, 'fest'),
    daily: sanitizeDaily(d.daily), att: sanitizeAtt(d.att),
    sk: sanitizeBuild(d.sk, classId, lv), deeds: sanitizeDeeds(d.deeds), trial: sanitizeTrial(d.trial), dun: sanitizeDungeon(d.dun), horses: sanitizeHorses(d.horses), mates: sanitizeMates(d.mates), pets: cleanPets(d.pets), duo: cleanDuo(d.duo), eosa: cleanEosa(d.eosa), nm: d.nm, ft: d.ft, van: d.van, sg: d.sg, awk: cleanAwk(d.awk), home: sanitizeHome(d.home), pro: cleanPro(d.pro), dos: cleanDos(d.dos), fold: cleanFold(d.fold), tg: cleanTg(d.tg), ins: cleanInsight(d.xv === PACE || !d.ins ? d.ins : { ...d.ins, x: ((d.ins.x || 0) / oldInsight(d.ins.n | 0)) * insightCost(d.ins.n | 0) }), hunt: cleanHunt(d.hunt), bimu: cleanBimu(d.bimu, classId), rel: cleanRel(d.rel), jn: cleanJine(d.jn), gg: cleanGogae(d.gg), gwi: cleanGwi(d.gwi), gv: cleanGv(d.gv), tidy: cleanTidy(d.tidy),
  };
  pruneTales(out.q, out.mates);
  out.dress = sanitizeDress(d.dress, out.eq, classId);
  out.face = renewFace(d.face, classId, d.fv | 0); out.fv = Math.min(FACE_ERA, d.fv | 0);
  if (inPlot(out.x, out.z, 0.5)) { [out.x, out.z] = toWorld(0, GATE.out); out.r = PLOT.rot; }      // 집터가 생기기 전에 그 자리에서 나간 사람
  if (!walkable(out.x, out.z)) { out.x = base.x; out.z = base.z; out.r = base.r; }
  return out;
}

// 저장된 자료만 보고 겉모습을 알아낸다(접속하기 전의 캐릭터 고르기 화면)
export function savedLook(data, classId) {
  try {
    const d = JSON.parse(data), eq = sanitizeEq(d.eq);
    return lookString(eq, sanitizeDress(d.dress, eq, classId), renewFace(d.face, classId, d.fv | 0));
  } catch { return ''; }
}

export class BadSave extends Error { constructor(id) { super(`캐릭터 자료를 읽을 수 없습니다(id ${id})`); } }

// row: characters 행(claimCharacter 결과), acc: accounts 행
export function createPlayer(id, ws, row, acc, now) {
  // 읽을 수 없는 자료를 새 캐릭터로 덮어쓰지 않도록 접속을 막는다
  let d = null;
  try { d = JSON.parse(row.data); } catch { /* 아래에서 거부 */ }
  if (!d || typeof d !== 'object') throw new BadSave(row.id);
  d = sanitizeData(d, row.class_id, clamp(row.level | 0, 1, MAX_LEVEL));
  const p = {
    id, kind: 'p', isPlayer: true, ws,
    accountId: row.account_id, charId: row.id, rev: row.rev, role: acc.role, mutedUntil: acc.muted_until, name: row.name, classId: row.class_id,
    lv: clamp(row.level | 0, 1, MAX_LEVEL), xp: d.xp, gold: d.gold,
    x: d.x, z: d.z, r: d.r, mv: 0, st: nmBits(cleanNm(d.nm, now), now), cell: -1, moved: false,
    hp: d.hp, mp: d.mp, sta: STAMINA_MAX, stats: null,
    inv: d.inv, bag: d.bag, eq: d.eq, dress: d.dress, face: d.face, fv: d.fv, look: lookString(d.eq, d.dress, d.face), q: d.q, life: d.life, daily: d.daily, att: d.att, buffs: [], cds: {},
    sk: d.sk, deeds: d.deeds, title: d.deeds.title, trial: d.trial, dun: d.dun, carry: null, graceUntil: 0, fx: {}, rage: 0, rageAt: 0, counterUntil: 0, lastEvadeAt: 0,
    parry: null, orbs: null, hawk: null, store: null, awk: d.awk, pro: d.pro, two: 0, flowUntil: 0, wardUntil: 0, wardCut: 0, spirit: 0, spiritUntil: 0, tok: [],
    rel: d.rel, jn: d.jn, gg: d.gg, gwi: d.gwi, gv: d.gv, tidy: d.tidy, rx: {},                                                                            // 전설 보물(relics.js). rx: 능력마다의 때와 셈
    thunderAt: 0, echoN: 0, thornAt: 0, undyingAt: 0, foxAt: 0,
    grid: null, run: null, mem: null, ret: null, lastTrialAt: 0,
    actReadyAt: 0, iframeFrom: 0, iframeUntil: 0, stunUntil: 0, pullUntil: 0, stealthUntil: 0, duelHurt: 0,
    horses: d.horses, ride: null, rideM: 0, rideNo: 0, dashUntil: 0, dashAt: 0, tame: null,      // 말(horse.js)
    inn: null,                                                                                   // 앉아 있는 주막 자리(inn.js)
    eosa: d.eosa, pets: d.pets, pal: null, taming: null, petWard: 0, petWardK: 0, duo: d.duo, duoAt: 0, duoWin: null,       // 길들인 요괴(pets.js)와 합동기(duo.js)
    mates: d.mates, band: [], mateSayAt: 0,                                                      // 동료(mates.js)
    home: d.home, room: null,                                                                    // 우리 집(home.js). room: 들어가 있는 집
    budget: BUDGET_CAP, sess: '', lastCombatAt: 0, lastDodgeAt: 0,
    gather: null, fishing: null, duel: null, duelReqs: new Map(), lastDuelReqAt: 0,
    partyReqs: new Map(), lastPartyReqAt: 0, blocked: new Map(),
    guild: null, joins: [], fr: null, mail: new Map(), mailGot: new Set(), mailMore: false, noSave: false,   // 문파·친구·우편(together.js 가 채운다)
    tr: sanitizeTr(d.tr), nm: cleanNm(d.nm, now), ft: cleanFt(d.ft), ftRun: null, ftBack: null, van: cleanVan(d.van), vt: null, sg: cleanSg(d.sg), sgAt: '', play: null, nmRun: null, nmIn: false, nmSeen: -1,                                  // 도깨비 밤장(nightmarket.js)
    dos: d.dos, fold: d.fold, tg: d.tg, form: '', y: undefined, away: false, land: 0, safe: null, formAt: 0, formM: 0, leapUntil: 0, flapAt: 0, sniffAt: 0, scent: null, scared: null,      // 둔갑(form.js). y: 뜨거나 잠긴 높이, away: 손이 닿지 않는 곳
    bimu: d.bimu, bimuQ: null, bot: null, weakUntil: 0, weakPct: 0, firmUntil: 0, shoveAt: 0, coldUntil: 0,      // 비무 대회(bimu.js)
    fg: d.fg, anvil: null,                                                                       // 불똥이의 정성(forging.js)과 두드리고 있는 장비
    vig: d.vig, vigAt: 0, vigS: '', kn: d.kn || knotOf(clamp(row.level | 0, 1, MAX_LEVEL), d.xp),                                       // 활력과 레벨의 마디(shared/pace.js)
    ins: d.ins, hunt: d.hunt, calfAt: 0,                                                          // 깨달음과 꿈사냥(dreamhunt.js)
    ink: { n: 9, at: now }, draw: null, drawAt: 0, lastTal: null,                                  // 부적(talisman.js)
    known: new Set(), dead: false, deadAt: 0,
    sent: { hp: -1, mp: -1, sta: -1, rage: 0 }, nextMeAt: 0, lastHpB: -1, nextSaveAt: now + 30000,
    chatTimes: [], lastChat: '', lastChatAt: 0, chatRepeat: 0, chatLog: [],
    msgTokens: 120, msgAt: now, rejects: 0, gone: false,
  };
  for (const b of [d.food, d.rest, d.drink, d.wish]) if (b) p.buffs.push({ ...b.buff, until: now + b.remain });
  rollDaily(p, now); rollVigor(p.vig, dayKey(now)); rollOrders(p, now); rollNm(p.nm, now); rollFt(p.ft, now); rollVan(p.van, now);
  rollTrialWeek(p, now); rollHuntWeek(p.hunt, now); rollBimuDay(p.bimu, now); rollBimuWeek(p.bimu, now);
  recalc(p);
  if (!(p.hp > 0)) {   // 죽은 채로 나갔으면 마을에서 절반 체력으로
    Object.assign(p, startPoint());
    p.hp = Math.ceil(p.stats.mhp * 0.5); p.mp = Math.max(p.mp, Math.ceil(p.stats.mmp * 0.5));
  }
  return p;
}

const sumMods = (list) => { const o = {}; for (const m of list) for (const [k, v] of Object.entries(m || {})) o[k] = (o[k] || 0) + v; for (const k in o) o[k] = Math.round(o[k] * 1e4) / 1e4; return o; };
// 능력치 재계산 (레벨/장비/버프가 바뀌었을 때)
export function recalc(p) {
  if (p.run?.bimu) {      // 비무장에서는 모두가 정해진 몸으로 선다
    p.stats = ringStats(p.classId, p.lv, !!p.awk.on, p.buffs); p.fx = {};
    p.hp = Math.min(p.hp, p.stats.mhp); p.mp = Math.min(p.mp, p.stats.mmp);
    return;
  }
  const boons = p.mem ? p.mem.boons : null, title = titleOf(p.title);
  // own: 몸에 밴 힘, pals: 곁에 있는 동료와 요괴가 보태는 힘. 전투력(shared/power.js)을 화면에서 셈하도록 따로 모아 보낸다
  const own = [passiveMods(p.sk), title ? title.mods : {}, p.guild ? guildMods(p.guild.level) : {}, insightMods(p.ins), starMods(p.q?.done)], pals = [...mateMods(p), ...petMods(p)];
  p.ownMods = sumMods(own); p.palMods = sumMods(pals);
  p.stats = playerStats(p.classId, p.lv, p.eq, p.buffs, [...own, boonMods(boons), setMods(p.eq), ...pals]);
  // 특별한 효과: 전설 장비의 고유 능력과 시련의 가호. 같은 이름이면 겹친다
  p.fx = {};
  for (const it of Object.values(p.eq)) if (it?.u) p.fx[it.u] = (p.fx[it.u] || 0) + 1;
  for (const [id, n] of Object.entries(boons || {})) if (BOONS[id]?.fx) p.fx[BOONS[id].fx] = (p.fx[BOONS[id].fx] || 0) + n;
  for (const f of setFx(p.eq)) p.fx[f] = 1;
  if (p.hp > p.stats.mhp) p.hp = p.stats.mhp;
  if (p.mp > p.stats.mmp) p.mp = p.stats.mmp;
}

// 장비나 옷장이 바뀐 뒤: 겉모습이 달라졌으면 주위에 알린다
export function refreshLook(world, p) {
  const look = lookString(p.eq, p.dress, p.face);
  if (look === p.look) return;
  p.look = look;
  world.sendNear(p, { t: 'look', id: p.id, lk: look }, p);
}

export function publicBuffs(p) {
  return p.buffs.map((b) => ({ ...b }));
}

// protocol.js 의 CharState
export function charState(p, now) {
  return {
    id: p.charId, name: p.name, classId: p.classId, lv: p.lv, xp: p.xp, gold: p.gold,
    x: p.x, z: p.z, r: p.r, hp: Math.ceil(p.hp), mp: Math.floor(p.mp), sta: Math.floor(p.sta),
    mhp: p.stats.mhp, mmp: p.stats.mmp, atk: p.stats.atk, def: p.stats.def, crit: p.stats.crit, om: p.ownMods, pm: p.palMods,
    inv: p.inv, eq: p.eq, q: p.q, life: p.life, buffs: publicBuffs(p), cds: p.cds, dead: p.dead,
    daily: p.daily, att: attState(p, now), vig: { v: p.vig.v, u: p.vig.u }, fg: p.fg, gm: p.role === 'admin' ? 1 : 0,
    sk: p.sk, deeds: p.deeds, trial: p.trial, dun: p.dun, dress: p.dress, face: p.face, fv: p.fv, hs: horsesOut(p), ms: matesOut(p), pets: petsOut(p), duo: p.duo, eosa: eosaOut(p.eosa), home: p.home, awk: p.awk, dos: p.dos, fold: p.fold, tg: p.tg, nm: p.nm, ft: p.ft, van: p.van, sg: p.sg, ins: p.ins, hunt: p.hunt, bimu: p.bimu, rel: p.rel, jn: p.jn, gg: p.gg, gwi: p.gwi, gv: p.gv, tidy: p.tidy, ink: inkOut({ now }, p), pro: p.pro || undefined, rage: 0, mods: p.stats.mods,
  };
}

// DB 에 저장할 데이터
export function saveData(p, now) {
  const keep = (id) => {        // 접속을 끊어도 남은 시간이 이어지는 효과
    const b = p.buffs.find((o) => o.id === id);
    if (!b || b.until <= now) return null;
    const buff = { id, name: b.name };
    for (const k of BUFF_KEYS) if (b[k]) buff[k] = b[k];
    return { buff, remain: b.until - now };
  };
  const at = p.ret || (p.form && p.safe ? { x: p.safe[0], z: p.safe[1], r: p.r } : p);       // 시련 안에서는 들어가기 전에 서 있던 자리를 남긴다
  return {
    xp: p.xp, xv: PACE, vig: p.vig, fg: p.fg, kn: p.kn, gold: p.gold, x: Math.round(at.x * 100) / 100, z: Math.round(at.z * 100) / 100, r: Math.round(at.r * 100) / 100,
    hp: p.dead ? (p.ret ? Math.ceil(p.stats.mhp * 0.5) : 0) : Math.max(1, Math.ceil(p.hp)), mp: Math.floor(p.mp), inv: p.inv, bag: p.bag, eq: p.eq, dress: p.dress, face: p.face, fv: p.fv, awk: p.awk, dos: p.dos, fold: p.fold, tg: p.tg, nm: p.nm, ft: p.ft, van: p.van, sg: p.sg, tr: p.tr, ins: p.ins, hunt: p.hunt, bimu: p.bimu, rel: p.rel, jn: p.jn, gg: p.gg, gwi: p.gwi, gv: p.gv, tidy: p.tidy, pro: p.pro || undefined, q: p.q, life: p.life, food: keep('food'), rest: keep('rest'), drink: keep('drink'), wish: keep('fest'), home: p.home, daily: p.daily, att: p.att, sk: p.sk, deeds: p.deeds, trial: p.trial, dun: p.dun, horses: saveHorses(p), mates: matesOut(p), pets: petsOut(p), duo: p.duo, eosa: p.eosa,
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

// 숨을 고르는 중인가. 노리는 적이 있는지는 0.3초에 한 번만 살핀다
function breathing(world, p, now) {
  if (p.run || p.duel || now - p.lastCombatAt < BREATH.wait) { p.calmAt = 0; return false; }
  if (now >= (p.calmAt || 0)) { p.calmAt = now + 300; p.calm = true; for (const m of world.monsters.values()) if (m.target === p.id && !m.dead) { p.calm = false; break; } }
  return p.calm;
}
// 매 틱 갱신
export function updatePlayer(world, p, now, dt) {
  const ride = p.ride ? rideSpeed(p, now) * 1.15 : p.form ? Math.max(BUDGET_RATE, beastSpeed(p) * 1.15) : 0, cap = ride ? Math.max(BUDGET_CAP, ride * 1.1) : BUDGET_CAP;
  if (p.budget < cap) p.budget = Math.min(cap, p.budget + (ride || BUDGET_RATE) * dt);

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
  const leak = 1 - CURSE.leak * (p.run?.curse?.leak || 0);      // 저주: 새는 기운
  if (p.sta < STAMINA_MAX && !(p.form && airborne(p))) p.sta = Math.min(STAMINA_MAX, p.sta + STAMINA_REGEN * (1 + s.mods.sta) * leak * dt);
  if (p.mp < s.mmp) p.mp = Math.min(s.mmp, p.mp + s.mmp * 0.02 * (1 + s.mods.mpr) * leak * dt);
  // 오래 싸우지 않으면 기세가 서서히 가라앉는다
  if (p.rage > 0 && now - p.lastCombatAt > 20000) p.rage = Math.max(0, p.rage - 3 * dt);
  if (p.hp < s.mhp) {
    let gain = s.regen * dt;
    p.br = breathing(world, p, now) ? 1 : 0;
    if (p.br) gain += s.mhp * BREATH.rate * dt;
    else if (now - p.lastCombatAt > 6000 && !p.run?.bimu) gain += s.mhp * 0.015 * dt;
    if (gain > 0) p.hp = Math.min(s.mhp, p.hp + gain);
  } else p.br = 0;

  if (p.gather || p.fishing) updateLife(world, p, now);

  if (now >= p.nextMeAt) {
    p.nextMeAt = now + 500;
    const hp = Math.ceil(p.hp), mp = Math.floor(p.mp), sta = Math.floor(p.sta);
    let msg = null;
    if (hp !== p.sent.hp) { (msg ||= { t: 'me' }).hp = hp; p.sent.hp = hp; }
    if (mp !== p.sent.mp) { (msg ||= { t: 'me' }).mp = mp; p.sent.mp = mp; }
    if (sta !== p.sent.sta) { (msg ||= { t: 'me' }).sta = sta; p.sent.sta = sta; }
    if ((p.br || 0) !== (p.sent.br || 0)) { (msg ||= { t: 'me' }).br = p.br || 0; p.sent.br = p.br || 0; }
    const rage = Math.floor(p.rage);
    if (rage !== p.sent.rage) { (msg ||= { t: 'me' }).rage = rage; p.sent.rage = rage; }
    if (msg) world.send(p, msg);
  }
}

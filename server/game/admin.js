// '/' 로 시작하는 채팅 명령: 운영자 명령(관리자 계정만)과 개발용 치트(DEV_CHEATS=1 일 때만)
import { BUGS } from '../../shared/bugs.js';
import { spawnBug } from './bugs.js';
import { FOLD, cleanFold } from '../../shared/folding.js';
import { handleFold } from './folding.js';
import { SG, cleanTg } from '../../shared/sangun.js';
import { handleTg } from './sangun.js';
import { HUNT, DREAMS, RULES } from '../../shared/dreamhunt.js';
import { cleanInsight } from '../../shared/insight.js';
import { handleHunt } from './dreamhunt.js';
import { leaveTrial } from './trial.js';
import { gogaeCheat } from './gogae.js';
import { gwiCheat } from './gwimun.js';
import { vilCheat } from './gvil.js';
import { SPOTS, cleanNm, toWorld as marketAt } from '../../shared/nightmarket.js';
import { ST_SHADE, ST_LUMP } from '../../shared/protocol.js';
import { spotNow, updateNight } from './nightmarket.js';
import { forceFest } from './festival.js';
import { vanCheat } from './caravan.js';
import { FEST, cleanFt, rollFt } from '../../shared/festival.js';
import { cleanDos, FORM_IDS, SECRETS } from '../../shared/forms.js';
import { sendDos } from './form.js';
import { inkOut } from './talisman.js';
import { MATES } from '../../shared/mates.js';
import { joinMate, setBond } from './mates.js';
import { setPet } from './pets.js';
import { handleEosa, sendEosa } from './eosa.js';
import { EO, TALE8 } from '../../shared/eosa.js';
import { PETS, HUES, rollHue } from '../../shared/pets.js';
import { setTale } from './tale.js';
import { giveHome, homeChanged } from './home.js';
import { HOMES, FURN, FURN_IDS } from '../../shared/home.js';
import { toWorld } from '../../shared/plot.js';
import { giveHorse } from './horse.js';
import { proJoinWorld } from './prologue.js';
import { skipTo } from './dungeon.js';
import { cast, raise } from './mare.js';
import { MOVES, MARE_FIELD } from '../../shared/mare.js';
import { startJine, jineCast, jineHurt } from './jine.js';
import { JINE, JMOVES } from '../../shared/jine.js';
import { dunWalk, DUNGEON_IDS, recKey } from '../../shared/dungeons.js';
import { josa } from '../../shared/josa.js';
import { ITEMS } from '../../shared/items.js';
import { collect } from '../../shared/looks.js';
import { walkable, landNo, NPC_BY_ID } from '../../shared/world.js';
import { FISH, FISH_IDS, FISH_RANK } from '../../shared/fishing.js';
import { MAX_LEVEL, LIFE_SKILLS, LIFE_MAX_LEVEL, STAMINA_MAX, DAY_LENGTH } from '../../shared/constants.js';
import { recalc, refreshLook } from './player.js';
import { killPlayer } from './combat.js';
import { killMonster, createMonster, spotNear } from './monsters.js';
import { QUEST_BY_ID } from '../../shared/quests.js';
import { awaken } from './awaken.js';
import { formCan } from '../../shared/forms.js';
import { MONSTERS, ELITE_IDS, eliteDef, scaleDef, wildDef } from '../../shared/monsters.js';
import { FIELD_EVENTS } from '../../shared/fieldevents.js';
import { gridOf } from './aoi.js';
import { startEvent } from './events.js';
import { giveItems } from './rewards.js';
import { isNum, clamp, r2 } from './util.js';

const DAY = 86400000;
const FOREVER = 100 * 365 * DAY;

// 처리했으면 true. 관리자도 치트도 아니면 false 를 돌려 평범한 채팅으로 보낸다
export function command(world, p, text) {
  const [cmd, ...a] = text.slice(1).split(/\s+/);
  if (p.role === 'admin' && ADMIN[cmd]) {
    Promise.resolve(ADMIN[cmd](world, p, a, text.slice(cmd.length + 1).trim()))
      .catch((e) => { world.fail('관리자 명령', e); world.sys(p, '명령을 처리하지 못했습니다.', 'warn'); });
    return true;
  }
  if (world.cheats) { cheat(world, p, cmd, a); return true; }
  if (p.role === 'admin') { world.sys(p, '없는 명령입니다. /도움 을 입력해 보세요.', 'warn'); return true; }
  return false;
}

// 이름 → { accountId, name, p(접속 중이면) }
async function target(world, name) {
  if (!name) return null;
  const p = world.byName.get(name.toLowerCase());
  if (p) return { accountId: p.accountId, name: p.name, p };
  const c = await world.db.findCharacter(name);
  return c ? { accountId: c.account_id, name: c.name, p: world.byAccount.get(c.account_id) || null } : null;
}

const ADMIN = {
  도움: (world, p) => world.sys(p, '/공지 내용 · /접속 · /추방 이름 [사유] · /정지 이름 일수(0=영구) [사유] · /해제 이름 · /채금 이름 분(0=해제) · /신고 · /처리 번호 · /가기 이름'),
  공지: (world, p, a, rest) => {
    if (!rest) return world.sys(p, '/공지 내용', 'warn');
    world.sendAll({ t: 'notice', text: rest.slice(0, 200) });
    return world.db.audit(p.name, '공지', '', rest.slice(0, 200));
  },
  접속: (world, p) => {
    const names = [...world.players.values()].filter((q) => !q.bot).slice(0, 40).map((q) => `${q.name}(${q.lv})`).join(', ');
    world.sys(p, `접속 ${world.people}명: ${names}`);
  },
  추방: async (world, p, [name, ...why]) => {
    const t = await target(world, name);
    if (!t?.p) return world.sys(p, '접속해 있지 않은 사람입니다.', 'warn');
    const reason = why.join(' ').slice(0, 100);
    world.kick(t.p, `운영자가 접속을 끊었습니다.${reason ? ' 사유: ' + reason : ''}`);
    await world.db.audit(p.name, '추방', t.name, reason);
    world.sys(p, `${t.name}님을 추방했습니다.`, 'good');
  },
  정지: async (world, p, [name, days, ...why]) => {
    const t = await target(world, name), n = Number(days);
    if (!t || !Number.isFinite(n) || n < 0) return world.sys(p, '/정지 이름 일수(0=영구) [사유]', 'warn');
    if (t.accountId === p.accountId) return world.sys(p, '자신은 정지할 수 없습니다.', 'warn');
    const reason = why.join(' ').slice(0, 100);
    const until = Date.now() + (n === 0 ? FOREVER : n * DAY);
    await world.db.setBan(t.accountId, until, reason);
    await world.db.deleteSessions(t.accountId);
    world.kickAccount(t.accountId, `이용이 정지되었습니다.${reason ? ' 사유: ' + reason : ''}`);
    await world.db.audit(p.name, '정지', t.name, `${n === 0 ? '영구' : n + '일'} ${reason}`);
    world.sys(p, `${t.name}님을 ${n === 0 ? '영구' : n + '일'} 정지했습니다.`, 'good');
  },
  해제: async (world, p, [name]) => {
    const t = await target(world, name);
    if (!t) return world.sys(p, '없는 이름입니다.', 'warn');
    await world.db.setBan(t.accountId, 0, '');
    await world.db.audit(p.name, '정지 해제', t.name);
    world.sys(p, `${t.name}님의 정지를 풀었습니다.`, 'good');
  },
  채금: async (world, p, [name, min]) => {
    const t = await target(world, name), n = Number(min);
    if (!t || !Number.isFinite(n) || n < 0) return world.sys(p, '/채금 이름 분(0=해제)', 'warn');
    const until = n > 0 ? Date.now() + Math.min(n, 525600) * 60000 : 0;
    await world.db.setMute(t.accountId, until);
    if (t.p) { t.p.mutedUntil = until; world.sys(t.p, n > 0 ? `운영자가 ${n}분 동안 채팅을 제한했습니다.` : '채팅 제한이 풀렸습니다.', 'warn'); }
    await world.db.audit(p.name, '채팅 제한', t.name, `${n}분`);
    world.sys(p, `${t.name}님의 채팅을 ${n > 0 ? n + '분 동안 제한했습니다' : '다시 허용했습니다'}.`, 'good');
  },
  신고: async (world, p) => {
    const list = await world.db.openReports(5);
    if (!list.length) return world.sys(p, '남은 신고가 없습니다.', 'good');
    for (const r of list.reverse()) world.sys(p, `#${r.id} ${r.reporter} → ${r.target} [${r.kind}] ${r.memo || ''} ${r.chat ? '· ' + r.chat.split('\n').slice(-2).map((l) => l.slice(25)).join(' / ') : ''}`);
  },
  처리: async (world, p, [id]) => {
    const n = await world.db.closeReport(Number(id) || 0);
    if (n) await world.db.audit(p.name, '신고 처리', String(id));
    world.sys(p, n ? `신고 #${josa(id, '을')} 처리했습니다.` : '없는 신고 번호입니다.', n ? 'good' : 'warn');
  },
  가기: async (world, p, [name]) => {
    const t = await target(world, name);
    if (!t?.p || p.dead || p.duel || p.grid || t.p.grid) return world.sys(p, '갈 수 없습니다.', 'warn');
    world.teleport(p, t.p.x, t.p.z);
    await world.db.audit(p.name, '이동', t.name);
  },
};

function cheat(world, p, cmd, a) {
  const now = world.now;
  switch (cmd) {
    case 'tp': {
      if (p.room && isNum(Number(a[0])) && isNum(Number(a[1]))) { world.teleport(p, ...toWorld(Number(a[0]), Number(a[1]))); break; }        // 집에서는 집터 안의 자리
      const x = Number(a[0]), z = Number(a[1]);
      if (p.run?.dun && isNum(x) && isNum(z) && dunWalk(p.run.dun, p.run.open, x, z, 0.5)) { world.teleport(p, x, z); break; }
      if (p.run?.gv && isNum(x) && isNum(z)) { world.teleport(p, x, z, undefined, p.grid); break; }
      if (p.dead || p.grid || !isNum(x) || !isNum(z) || !(walkable(x, z) || p.form && formCan(p.form, landNo(z), x, z))) return world.sys(p, '갈 수 없는 곳입니다.', 'warn');
      world.teleport(p, x, z);
      break;
    }
    case 'lv': {
      p.lv = clamp(Math.floor(Number(a[0])) || 1, 1, MAX_LEVEL);
      p.xp = 0;
      recalc(p);
      if (!p.dead) { p.hp = p.stats.mhp; p.mp = p.stats.mmp; }
      world.sendNear(p, { t: 'lvup', id: p.id, lv: p.lv });
      world.sendStats(p);
      world.sendHp(p);
      break;
    }
    case 'dress':          // 옷장을 모두 채운다
      for (const id of Object.keys(ITEMS)) collect(p.dress, id, p.classId);
      world.send(p, { t: 'dress', dress: p.dress });
      break;
    case 'enh': { const it = p.eq.weapon; if (it) { it.e = Math.max(0, Math.min(15, Number(a[0]) || 0)); world.sendEq(p); refreshLook(world, p); } if (a[1]) p.fg.s = Number(a[1]) || 0; world.send(p, { t: 'fg', fg: p.fg }); break; }   // 개발용: 무기 강화 수와 정성
    case 'gold':
      p.gold = Math.max(0, p.gold + (Math.floor(Number(a[0])) || 0));
      world.sendGold(p);
      break;
    case 'give': {
      const def = Object.hasOwn(ITEMS, a[0]) ? ITEMS[a[0]] : null;
      if (!def) return world.sys(p, '없는 아이템입니다.', 'warn');
      const n = clamp(Math.floor(Number(a[1])) || 1, 1, 999);
      const r = clamp(Math.floor(Number(a[2])) || 0, 0, 4);
      giveItems(world, p, [def.type === 'equip' ? { id: def.id, n, r } : { id: def.id, n }]);
      world.sendInv(p);
      break;
    }
    case 'die': killPlayer(world, p, 0); break;
    case 'heal':
      if (p.dead) return;
      p.hp = p.stats.mhp; p.mp = p.stats.mmp; p.sta = STAMINA_MAX;
      world.sendVitals(p);
      world.sendHp(p);
      break;
    case 'kill': {
      const rad = Number(a[0]) > 0 ? Math.min(60, Number(a[0])) : 8;
      const list = [];
      gridOf(world, p).forNear(p.cell, (c) => {
        for (const e of c.others) if (e.kind === 'm' && !e.dead && Math.hypot(e.x - p.x, e.z - p.z) <= rad) list.push(e);
      });
      for (const m of list) {
        m.dmgBy.set(p.id, m.mhp);
        world.sendNear(m, { t: 'hit', s: p.id, g: m.id, d: m.hp, c: 0, hp: 0 });
        killMonster(world, m, p);
      }
      break;
    }
    // /hp n  둘레 몬스터의 체력을 n% 로
    case 'hp': gridOf(world, p).forNear(p.cell, (c) => { for (const e of c.others) if (e.kind === 'm' && !e.dead) { e.hp = Math.max(1, Math.round(e.mhp * clamp(Number(a[0]) || 50, 1, 100) / 100)); e.dmgBy.set(p.id, 1); world.sendHp(e); } }); break;
    // /pro 1~4  첫 장면을 그 단계부터 다시 한다
    case 'pro': if (!p.run) { p.pro = clamp(Number(a[0]) | 0, 1, 4); proJoinWorld(world, p); } break;
    // /quest id [목표 차례]  임무를 바로 받고 그 목표까지 마친 것으로 한다
    case 'quest': {
      const q = Object.hasOwn(QUEST_BY_ID, a[0]) ? QUEST_BY_ID[a[0]] : null;
      if (!q) return world.sys(p, '그런 임무가 없습니다.', 'warn');
      for (let b = q.prereq; b && !p.q.done.includes(b); b = QUEST_BY_ID[b].prereq) p.q.done.push(b);      // 앞선 임무는 마친 것으로
      p.q.active = { [q.id]: q.obj.map((o, i) => (i < (Number(a[1]) || 0) ? o.n : 0)) };
      world.sendQuests(p);
      break;
    }
    // /mob 종류 [레벨] [정예]  옆에 몬스터를 불러낸다
    case 'mob': {
      const base = Object.hasOwn(MONSTERS, a[0]) ? MONSTERS[a[0]] : null;
      if (!base) return world.sys(p, `종류: ${Object.keys(MONSTERS).join(', ')}`, 'warn');
      let def = Number(a[1]) > 0 ? scaleDef(base, clamp(Math.floor(Number(a[1])), 1, 60)) : base;
      const el = a[2] === '정예' ? ELITE_IDS[Math.floor(Math.random() * ELITE_IDS.length)] : a[2];
      if (ELITE_IDS.includes(el)) def = eliteDef(def, el);
      const [x, z] = spotNear(def, p.x, p.z, 7);
      createMonster(world, def, x, z, { run: p.run }).awake = true;
      break;
    }
    case 'mare': {        // /mare 우두머리: 악몽을 불러낸다. /mare 공격: 가까운 악몽에게 그 공격을 시킨다
      if (a[0] === 'open') { for (const id of DUNGEON_IDS) for (const h of [0, 1, 2]) p.dun.n[recKey(id, h)] ||= 1; world.send(p, { t: 'dun', s: 'rec', dun: p.dun }); break; }
      if (Object.hasOwn(MARE_FIELD, a[0])) { raise(world, a[0], p.x + 6, p.z, p); break; }
      const m = [...world.monsters.values()].filter((q) => q.mare && !q.dead && q.run === p.run).sort((q, r) => Math.hypot(q.x - p.x, q.z - p.z) - Math.hypot(r.x - p.x, r.z - p.z))[0];
      if (!m || !Object.hasOwn(MOVES, a[0])) return world.sys(p, `종류: ${Object.keys(MARE_FIELD).join(', ')} / ${Object.keys(MOVES).join(', ')}`, 'warn');
      cast(world, m, a[0]); break;
    }
    case 'van': vanCheat(world, p, a); break;          // /van [길] [1 샛길]: 짐을 실어 바로 떠난다. 길 위에서는 foe stuck rain guest toll ox find [n], d 미터, end. /van c n: 신용 n. /van r: 오늘 셈을 비운다
    case 'gvil': vilCheat(world, p, a); break;         // /gvil [in|full 급|lv 건물 급|on 건물|fill 몫|raid 단계|wave|win|lose|best n|merit n|beans n|day]
    case 'gwi': gwiCheat(world, p, a); break;      // /gwi [단]: 그 단의 귀문. 안에서는 soul 값, win, lose, flame. 밖에서도 tok n, week 주
    case 'gogae': gogaeCheat(world, p, a); break;      // /gogae [k]: k 째 고개부터. 안에서는 clear, cu 저주 겹, tteok n, end
    case 'jine': {        // /jine: 지네골에서 천 마디 지네를 깨운다. /jine 공격: 그 공격을 시킨다. /jine cut n: 마디 n개를 끊는다. /jine half: 머리를 거의 깎는다. /jine end: 이긴다. /jine off: 거둔다
      const J = world.jine; if (Object.hasOwn(JMOVES, a[0])) { jineCast(world, a[0]); break; }
      if (a[0] === 'off') { if (J.b) { J.b.at = -1e15; } break; }
      if (a[0] === 'cut' && J.b) { const l = J.b.segs.filter((g) => !(J.b.mask & (1 << g.joint))); for (const g of l.slice(0, Number(a[1]) || 4)) jineHurt(world, p, g, 1e9); break; }
      if ((a[0] === 'half' || a[0] === 'end') && J.b) { if (a[0] === 'end') J.b.round = 2; jineHurt(world, p, J.b.head, 1e9); break; }
      if (Math.hypot(p.x - JINE.x, p.z - JINE.z) > JINE.R) world.teleport(p, JINE.x, JINE.z + 20, Math.PI); startJine(world); break;
    }
    case 'event': {
      if (!Object.hasOwn(FIELD_EVENTS, a[0])) return world.sys(p, `종류: ${Object.keys(FIELD_EVENTS).join(', ')}`, 'warn');
      startEvent(world, a[0], p.x, p.z, p.lv);
      break;
    }
    case 'horse':          // /horse 털빛 [lv]
      if (!giveHorse(world, p, a[0] || 'jeolda', Number(a[1]) || 1)) world.sys(p, '줄 수 없는 말입니다.', 'warn');
      break;
    case 'house': {       // /house 급 [시간]: 집을 주고, 보관함에 가구를 하나씩 채운다. 시간을 적으면 텃밭과 일이 그만큼 앞당겨진다
      if (Number(a[1]) > 0) { for (const b of p.home.beds) if (b) b.at -= Number(a[1]) * 3600e3; for (const j of Object.values(p.home.jobs)) j.at -= Number(a[1]) * 3600e3; homeChanged(world, p); break; }
      const lv = clamp(Math.floor(Number(a[0])) || 1, 1, HOMES.length - 1);
      giveHome(world, p); p.home.lv = lv;
      while (p.home.beds.length < HOMES[lv].beds) p.home.beds.push(null);
      for (const k of FURN_IDS) p.home.store[k] = Math.max(p.home.store[k] || 0, FURN[k].c < 4 ? 6 : 2);
      homeChanged(world, p);
      break;
    }
    case 'rage': p.rage = 100; world.send(p, { t: 'me', rage: 100 }); p.sent.rage = 100; break;
    case 'room': if (p.run?.dun) skipTo(world, p, Math.floor(Number(a[0])) || 1, a[1]); break;
    case 'god': p.graceUntil = p.graceUntil > world.now + 1e8 ? 0 : world.now + 1e12; break;      // 다치지 않기
    case 'bhp': { const m = p.run?.boss, k = Number(a[0]); if (m && !m.dead && k > 0 && k <= 1) m.hp = Math.max(1, Math.round(m.mhp * k)); break; }      // 우두머리의 남은 체력
    case 'floor': p.trial.best = clamp(Math.floor(Number(a[0])) || 0, 0, 50); world.send(p, { t: 'trial', s: 'rec', trial: p.trial }); break;
    case 'bug': { const e = BUGS[a[0]] && spawnBug(world, p, a[0], [2, 5]); if (!e) world.sys(p, `풀벌레: ${Object.keys(BUGS).join(', ')} (마을 밖 풀숲에서)`, 'warn'); break; }
    case 'ripe': for (const j of p.life.jars) if (j) j.at = world.now - j.h * 3600e3 * (Number(a[0]) || 1); world.sendLife(p); break;      // 독을 익힌다(1 다 익음, 0.25 첫 저을 때)
    case 'friend': if (p.life.ord.pt[a[0]] !== undefined || a[0]) { p.life.ord.pt[a[0]] = clamp(Math.floor(Number(a[1])) || 0, 0, 9999); world.sendLife(p); } break;
    case 'life': {
      if (!LIFE_SKILLS.includes(a[0])) return world.sys(p, `기술: ${LIFE_SKILLS.join(', ')}`, 'warn');
      p.life[a[0]] = { lv: clamp(Math.floor(Number(a[1])) || 1, 1, LIFE_MAX_LEVEL), xp: 0 };
      world.sendLife(p);
      break;
    }
    case 'fish': {        // /fish 물고기 [cm] [힘]: 다음 입질은 이 물고기. 기다리는 중이면 바로 문다
      const F = FISH[a[0]];
      if (!F) return world.sys(p, `물고기: ${FISH_IDS.join(', ')}`, 'warn');
      const cm = clamp(Number(a[1]) || (F.cm[0] + F.cm[1]) / 2, ...F.cm);
      p.rigFish = { id: a[0], rank: FISH_RANK[a[0]], cm, q: (cm - F.cm[0]) / (F.cm[1] - F.cm[0]), pow: clamp(Number(a[2]) || F.pow, 0.02, 1) };
      if (p.fishing?.state === 'wait') p.fishing.at = now;
      break;
    }
    case 'time': {
      const v = clamp(Number(a[0]) || 0, 0, 1);
      world.dayBase = now - v * DAY_LENGTH * 1000;
      world.sendAll({ t: 'time', now, day: Math.round(world.dayTime(now) * 10000) / 10000 });
      break;
    }
    case 'sky': {         // /sky clear|wet|mist [세기]: 십 분 동안 그 날씨로 둔다. 아무것도 적지 않으면 원래대로
      if (a[0] && !['clear', 'wet', 'mist'].includes(a[0])) return world.sys(p, '하늘: clear, wet, mist', 'warn');
      world.frontUntil = a[0] ? now + 600000 : 0;
      if (a[0]) world.setFront({ id: a[0], v: clamp(Number(a[1]) || 1, 0.3, 1), at: now });
      break;
    }
    case 'form':          // /form: 둔갑 넷과 부적을 모두 익힌다. /form all: 숨은 자리까지
      p.dos = cleanDos({ f: FORM_IDS, tal: 1, s: a[0] === 'all' ? SECRETS.map((s) => s.id) : a[0] === 'none' ? [] : p.dos.s }); p.ink = { n: 9, at: world.now }; recalc(p); sendDos(world, p); break;
    case 'fold': {        // /fold: 병풍 이야기를 다 지난 것으로 하고 그 앞에 선다. /fold 1~3: 그 폭으로 들어간다. /fold s: 도장을 여덟까지
      for (const id of ['w1', 'w2', 'w3', 'w4', 'w5']) { delete p.q.active[id]; if (!p.q.done.includes(id)) p.q.done.push(id); }
      if (a[0] === 's') p.fold = cleanFold({ s: [7, 7, 3], f: [7, 7, 0], g: 2 });
      world.sendQuests(p); world.send(p, { t: 'fold', s: 'set', fold: p.fold });
      if (!p.run) { world.teleport(p, FOLD.x + Math.sin(FOLD.r) * 5, FOLD.z + Math.cos(FOLD.r) * 5, FOLD.r + Math.PI); if (Number(a[0])) { p.lastTrialAt = 0; handleFold(world, p, { a: 'in', n: Number(a[0]) - 1 }); } }
      break;
    }
    case 'tg': {          // /tg: 산신당 앞에 선다. /tg 1~7: 그날로 들어간다. /tg all: 엿새를 고마움으로 채운다(뒤에 0 1 2 를 붙이면 고마움·홀로·두려움). /tg end 0~2: 세 끝을 모두 보고 그 끝을 남긴 것으로. /tg r: 처음으로
      if (a[0] === 'r') p.tg = cleanTg(null);
      else if (a[0] === 'end') p.tg = cleanTg({ ...p.tg, d: 127, c: Array(7).fill(0), e: 7, n: Number(a[1]) || 0 });
      else if (a[0] === 'all') { const v = Number(a[1]) || 0; p.tg = cleanTg({ ...p.tg, d: 63, c: Array(6).fill(v) }); }
      else if (Number(a[0])) p.tg = cleanTg({ ...p.tg, d: p.tg.d | ((1 << (Number(a[0]) - 1)) - 1) });
      world.send(p, { t: 'tg', s: 'set', tg: p.tg });
      if (!p.run) { world.teleport(p, SG.x + Math.sin(SG.r) * 5, SG.z + Math.cos(SG.r) * 5, SG.r + Math.PI); if (Number(a[0])) { p.lastTrialAt = 0; handleTg(world, p, { a: 'in', n: Number(a[0]) - 1 }); } }
      break;
    }
    case 'fest': {        // /fest hae|seol|boreum|dano|hangawi: 날짜와 상관없이 그 잔치를 열고 마당에 선다. /fest off: 날짜대로. /fest bok n: 복 n. /fest r: 오늘 셈을 비운다
      if (a[0] === 'bok') { p.ft.bok = Math.max(0, Number(a[1]) | 0); world.send(p, { t: 'fest', s: 'set', ft: p.ft }); break; }
      if (a[0] === 'r') { p.ft = cleanFt({ ...p.ft, day: '', got: [] }); rollFt(p.ft, now, world.fest?.key); world.send(p, { t: 'fest', s: 'set', ft: p.ft }); break; }
      forceFest(world, a[0]); if (world.fest && !p.run) { const [x, z] = marketAt(FEST, 0, 11); world.teleport(p, x, z, FEST.r + Math.PI); }
      break;
    }
    case 'jang': {        // /jang [자리]: 밤으로 돌리고 도깨비 장 앞에 선다(field grass bank wolf ruin cloud ferry). /jang r: 오늘 치른 값을 비운다
      if (a[0] === 'r') { p.nm = cleanNm({ ...p.nm, day: '', b: [7, 7], sh: 0, hy: 0 }); world.setSt(p, p.st & ~(ST_SHADE | ST_LUMP)); world.send(p, { t: 'nm', s: 'set', nm: p.nm }); break; }
      world.dayBase = now - 0.84 * DAY_LENGTH * 1000; const want = SPOTS.findIndex((s) => s.id === a[0]);
      for (let i = 0; want >= 0 && i < 20 && spotNow(world) !== SPOTS[want]; i++) world.dayBase -= DAY_LENGTH * 1000;
      world.sendAll({ t: 'time', now, day: Math.round(world.dayTime(now) * 10000) / 10000 }); updateNight(world, now);
      { const s = spotNow(world), [x, z] = marketAt(s, 0, 11.5); if (!p.run) world.teleport(p, x, z, s.r + Math.PI); }
      break;
    }
    case 'dream': {       // /dream 깊이 [꿈 번호 규칙,규칙]: 쇠동이의 꿈 그 깊이로 들어간다. /dream ins n: 깨달음 n점. /dream off: 이번 주의 꿈으로 되돌린다
      if (a[0] === 'off') { world.dreamOver = null; break; }
      if (a[0] === 'ins') { p.ins = cleanInsight({ n: Number(a[1]) || 0 }); recalc(p); world.sendStats(p); world.send(p, { t: 'ins', ins: p.ins }); break; }
      if (a[1] !== undefined) world.dreamOver = { n: clamp(Math.floor(Number(a[1])), -1, DREAMS.length - 1), rules: a[2] ? a[2].split(',').filter((k) => Object.hasOwn(RULES, k)) : null };
      const d = clamp(Math.floor(Number(a[0])) || 1, 1, HUNT.max); p.hunt.best = Math.max(p.hunt.best, d - 1); p.lastTrialAt = 0; p.lastCombatAt = 0;
      if (p.run) leaveTrial(world, p);
      const n = NPC_BY_ID[HUNT.npc]; world.teleport(p, n.x - 2, n.z, Math.PI / 2); handleHunt(world, p, { a: 'go', d, solo: true });
      break;
    }
    case 'ink': p.ink = { n: 9, at: world.now }; world.send(p, { t: 'ink', ink: inkOut(world, p) }); break;
    case 'awk':           // 각성을 켜고 끈다
      if (p.awk.on) { p.awk.on = 0; p.two = 0; world.send(p, { t: 'awk', s: 'end', why: 'quit', sec: 0, awk: p.awk }); } else awaken(world, p);
      break;
    case 'mate': {        // /mate 동료 [정]: 동료로 맞거나 정을 그만큼으로
      if (!MATES[a[0]]) return world.sys(p, `동료: ${Object.keys(MATES).join(', ')}`, 'warn');
      if (!p.mates.own[a[0]]) joinMate(world, p, a[0]);
      if (a[1] !== undefined) setBond(world, p, a[0], Number(a[1]) || 0);
      break;
    }
    case 'eosa': {        // /eosa: 마패를 받고 이번 주 사건을 모두 되돌린다.  /eosa 0~2: 그 사건을 맡아 자리로 간다.  /eosa won: 싸움을 건너뛴다
      if (!p.q.done.includes(EO.quest) && !(EO.quest in p.q.active)) { p.q.done.push(EO.quest); world.sendQuests(p); }
      const e = p.eosa; if (a[0] === 'won') { if (e.cur?.st === 'raid') { e.cur.st = 'judge'; sendEosa(world, p, { ev: 'won' }); } break; }
      e.d = [0, 0, 0]; if (/^[0-2]$/.test(a[0])) { e.cur = null; handleEosa(world, p, { a: 'start', k: +a[0] }); const t = TALE8[e.cur.t]; world.teleport(p, t.at[0], t.at[1]); } else sendEosa(world, p); break;
    }
    case 'pet':           // /pet 요괴 [lv] [빛깔 0~3]: 벗으로 삼는다.  /pet rare 요괴 [빛깔]: 빛깔이 다른 요괴를 앞에 부른다
      if (a[0] === 'rare' && PETS[a[1]]) return void createMonster(world, wildDef(MONSTERS[a[1]]), p.x + Math.sin(p.r) * 6, p.z + Math.cos(p.r) * 6, { tint: Math.min(3, Math.max(1, Number(a[2]) || rollHue() || 1)) });
      if (!PETS[a[0]]) return world.sys(p, `요괴: ${Object.keys(PETS).join(', ')}`, 'warn');
      setPet(world, p, a[0], Number(a[1]) || 1, Math.min(HUES.length - 1, Math.max(0, Number(a[2]) || 0)));
      break;
    case 'tale':          // /tale 동료 [고른 말들]: 이야기를 거기까지 넘긴다(예: /tale sol a-b-)
      if (MATES[a[0]]) setTale(world, p, a[0], a[1] || '');
      break;
    case 'pos':
      world.sys(p, `x ${r2(p.x)}  z ${r2(p.z)}`);
      break;
    default:
      world.sys(p, '명령: /tp x z, /lv n, /gold n, /give id [n] [등급], /dress, /heal, /die, /kill [반경], /life 기술 lv, /mob 종류 [lv] [정예], /event 종류, /horse 털빛 [lv], /mate 동료 [정], /pet 요괴 [lv] [빛깔], /eosa [0~2|won], /sky clear|wet|mist, /rage, /floor n, /time 0~1, /pos', 'warn');
  }
}

// WebSocket 연결. 서버 메시지를 받아 state 를 갱신하고 이벤트로 알린다.
// 엔티티/전투 같은 실시간 메시지는 handlers 로 game 쪽에 직접 넘긴다.
import { cleanForge } from '@shared/forging.js';
import { state, events, serverNow } from './state.js';
import { WS_PATH } from '@shared/protocol.js';
import { reportError } from './report.js';
import { DUNGEONS } from '@shared/dungeons.js';
import { newBuild } from '@shared/growth.js';
import { newDress } from '@shared/looks.js';
import { newHome } from '@shared/home.js';
import { cleanDos } from '@shared/forms.js';
import { cleanPets } from '@shared/pets.js';
import { cleanFold } from '@shared/folding.js';
import { cleanTg } from '@shared/sangun.js';
import { cleanNm } from '@shared/nightmarket.js';
import { cleanFt } from '@shared/festival.js';
import { cleanVan } from '@shared/caravan.js';
import { cleanSg } from '@shared/sights.js';
import { cleanInsight } from '@shared/insight.js';
import { cleanHunt } from '@shared/dreamhunt.js';
import { cleanBimu } from '@shared/bimu.js';
import { cleanGv } from '@shared/gvil.js';
import { cleanGogae } from '@shared/gogae.js';
import { cleanGwi } from '@shared/gwimun.js';
import { cleanRel } from '@shared/relics.js';
import { newTidy } from '@shared/tidy.js';

const PING_MS = 4000;
const DEAD_MS = 14000;          // 이만큼 아무 소식이 없으면 끊긴 것으로 본다(이동 통신망이 바뀌면 끊김 통지가 안 온다)
const CONNECT_MS = 12000;

let ws = null;
let pingTimer = null;
let lastRx = 0;
const handlers = new Map();     // t → fn(msg)  (game.js 가 등록)

function connErr(message, code) { const e = new Error(message); e.code = code || 'net'; return e; }

export const net = {
  on(t, fn) { handlers.set(t, fn); },
  connected() { return !!ws && ws.readyState === WebSocket.OPEN; },
  // 마지막으로 서버 소식을 들은 뒤 지난 시간(ms)
  silence() { return ws ? performance.now() - lastRx : 0; },

  // 접속하고 welcome 을 기다린다. 실패하면 code 가 붙은 오류: 'net' 연결 문제, 그 밖에는 서버가 준 코드
  connect(token, charId) {
    this.close();
    return new Promise((resolve, reject) => {
      const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
      let sock;
      try { sock = new WebSocket(`${proto}//${location.host}${WS_PATH}`); } catch { reject(connErr('서버에 연결할 수 없습니다.')); return; }
      ws = sock;
      let welcomed = false, fatal = null;
      const timer = setTimeout(() => { if (!welcomed) { detach(); reject(connErr('서버가 답하지 않습니다.')); } }, CONNECT_MS);
      const detach = () => {
        clearTimeout(timer);
        sock.onopen = sock.onmessage = sock.onerror = sock.onclose = null;
        try { sock.close(); } catch { /* 이미 닫힘 */ }
        if (ws === sock) { ws = null; stopPing(); }
      };
      const lost = (code) => {
        detach();
        if (welcomed) events.emit('disconnect', { code, err: fatal });
        else reject(fatal ? connErr(fatal.msg, fatal.code || 'net') : connErr('서버와의 연결이 끊어졌습니다.'));
      };
      sock.onopen = () => sock.send(JSON.stringify({ t: 'auth', token, charId }));
      sock.onmessage = (ev) => {
        lastRx = performance.now();
        let msg;
        try { msg = JSON.parse(ev.data); } catch { return; }
        if (msg.t === 'err' && (msg.fatal || !welcomed)) { fatal = msg; lost(0); return; }
        if (!welcomed) {
          if (msg.t !== 'welcome') return;
          welcomed = true; clearTimeout(timer);
          applyWelcome(msg);
          startPing(lost);
          resolve(msg);
          events.emit('welcome', msg);
          return;
        }
        dispatch(msg);
      };
      sock.onerror = () => {};           // 뒤이어 onclose 가 온다
      sock.onclose = (ev) => lost(ev.code);
    });
  },

  send(obj) {
    if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(obj));
  },

  // 스스로 끊는다(disconnect 이벤트는 나지 않는다)
  close() {
    stopPing();
    if (!ws) return;
    const s = ws; ws = null;
    s.onopen = s.onmessage = s.onerror = s.onclose = null;
    try { s.close(); } catch { /* 이미 닫힘 */ }
  },
};

function startPing(lost) {
  stopPing();
  lastRx = performance.now();
  let lastTick = performance.now();
  const beat = () => {
    const now = performance.now();
    // 화면이 꺼져 있다가 깨어난 직후라면 소식을 들을 틈을 준다
    if (now - lastTick > PING_MS * 2.5) lastRx = Math.max(lastRx, now - DEAD_MS + PING_MS);
    lastTick = now;
    if (now - lastRx > DEAD_MS) { lost(4408); return; }
    net.send({ t: 'ping', c: Date.now() });
  };
  pingTimer = setInterval(beat, PING_MS);
  beat();
}
function stopPing() { if (pingTimer) clearInterval(pingTimer); pingTimer = null; }

// 우리 집과, 지금 들어와 있는 집
function applyHome(m) {
  if (m.s === 'in' || (m.s === 'set' && state.room)) {
    state.room = { id: m.id, n: m.n, lv: m.lv, h: m.h, ge: m.ge || '', ms: m.ms || [], hs: m.hs || [], who: state.room?.who || [] };
    if (m.id === Number(state.charId)) state.home = m.h;
  } else if (m.s === 'my') state.home = m.h;
  else if (m.s === 'out') state.room = null;
  else if (m.s === 'who' && state.room) state.room.who = m.who;
}

function applyWelcome(msg) {
  const c = msg.char;
  state.timeOffset = msg.now - Date.now();
  state.day = msg.day ?? 0.4; state.fest = msg.fest || null;
  state.me = {
    id: msg.id, name: c.name, classId: c.classId, lv: c.lv, xp: c.xp, gold: c.gold, x: c.x, z: c.z, r: c.r || 0,
    hp: c.hp, mp: c.mp, sta: c.sta ?? 100, mhp: c.mhp, mmp: c.mmp, atk: c.atk, def: c.def, crit: c.crit, dead: !!c.dead, gm: !!c.gm,
    rage: c.rage || 0, mods: c.mods || {}, om: c.om || {}, pm: c.pm || {}, awk: c.awk || { on: 0, best: 0 }, two: 0,
  };
  state.inv = c.inv || [];
  state.eq = c.eq || {};
  state.dress = c.dress || newDress(); state.face = c.face || ''; state.fv = c.fv ?? 9;
  state.horses = c.hs || { list: [], on: 0 }; state.mates = c.ms || { own: {}, on: [] }; state.pets = c.pets || cleanPets(null); state.duo = c.duo || {}; state.eosa = c.eosa || { w: '', d: [0, 0, 0], cur: null, pt: 0, n: 0, best: {}, way: {}, pz: 0 };
  state.home = c.home || newHome(); state.room = null;
  state.ft = c.ft || cleanFt(null); state.van = cleanVan(c.van); state.dos = c.dos || cleanDos(null); state.fold = c.fold || cleanFold(null); state.tg = cleanTg(c.tg); state.ins = c.ins || cleanInsight(null); state.hunt = c.hunt || cleanHunt(null); state.jn = c.jn || { day: '', n: 0, t: 0 }; state.gg = c.gg || cleanGogae(null); state.gwi = c.gwi || cleanGwi(null); state.rel = c.rel || cleanRel(null); state.tidy = c.tidy || newTidy(); state.rx = { heuk: 0, tig: 0, eod: 0, sam: 0 }; state.bimu = c.bimu || cleanBimu(null, c.classId); state.bimuQ = null; state.nm = c.nm || cleanNm(null); state.sg = cleanSg(c.sg); state.nmk = msg.nm ? { i: msg.nm.i, n: msg.nm.n, until: msg.now + msg.nm.left } : null; state.ink = c.ink || { n: 0, max: 3, at: 0, sec: 15 }; state.form = '';
  state.scenes.clear(); state.carry = null;
  state.quests = c.q || { active: {}, done: [], rep: {} };
  state.life = c.life || {};
  state.buffs = c.buffs || [];
  state.sky = msg.sky || null;
  state.cds = c.cds || {};
  state.daily = c.daily || null;
  state.att = c.att || null; state.vig = c.vig || { v: 0, u: 0 }; state.fg = cleanForge(c.fg);
  state.bosses = {};
  for (const b of msg.bosses || []) state.bosses[b.m] = { up: !!b.up, at: b.at || 0 };
  state.party = null;
  state.blocks = [];
  state.friends = { list: [], reqs: [], sent: [] };
  state.guild = null; state.joins = { inv: [], ask: [] };
  state.mail = { list: [], more: 0 };
  state.sk = c.sk || newBuild();
  state.deeds = c.deeds || { cnt: {}, got: [], title: '' };
  state.trial = c.trial || { best: 0, wk: '', wf: 0, last: 0 };
  state.dun = c.dun || { day: '', got: {}, n: {}, best: {} };
  state.run = null; state.gv = cleanGv(c.gv);
  state.events = new Map((msg.events || []).map((e) => [e.id, e]));
  state.duel = null;
  state.auto = false;
}

// 산군의 시련. 진행 상황은 state.run 에 모아 둔다
function applyTrial(m) {
  const r = state.run;
  if (m.s === 'rec') state.trial = m.trial;
  else if (m.s === 'in') state.run = { f: m.f, start: m.start, m: m.m, boons: m.boons || {}, phase: 'pick', ch: null, picks: 0, wait: 0, down: false, left: 0 };
  else if (m.s === 'end') state.run = null;
  else if (!r) return;
  else if (m.s === 'pick') Object.assign(r, { phase: 'pick', ch: m.ch, picks: m.left, until: m.until });
  else if (m.s === 'picked') Object.assign(r, { ch: null, wait: m.wait });
  else if (m.s === 'boons') r.boons = m.boons;
  else if (m.s === 'floor') Object.assign(r, { phase: 'ready', f: m.f, lv: m.lv, boss: m.boss, at: m.at, ch: null, left: 0, until: 0, down: false });
  else if (m.s === 'left') Object.assign(r, { phase: 'fight', left: m.n, w: m.w, ws: m.ws, until: m.until });
  else if (m.s === 'clear') Object.assign(r, { phase: 'pick', until: 0, left: 0, cleared: m.f, down: false });
  else if (m.s === 'down') r.down = true;
}

// 꿈사냥. 이것도 state.run 에 둔다(hunt). n: 꿈 번호, depth: 깊이, has: 걸린 규칙, ring: 말려 드는 이불의 흐름
function applyHunt(m) {
  if (m.h) state.hunt = m.h;
  const r = state.run;
  if (m.s === 'in') state.run = { hunt: true, n: m.n, depth: m.d, rules: m.rules, has: Object.fromEntries(m.rules.map((k) => [k, 1])), at: m.at, until: 0, lives: m.lives, m: m.m, phase: 'ready', ids: [], ring: null, down: false };
  else if (m.s === 'end') state.run = null;
  else if (!r?.hunt) return;
  else if (m.s === 'go') Object.assign(r, { phase: 'fight', until: m.until, ids: m.ids });
  else if (m.s === 'ring') r.ring = m;
  else if (m.s === 'back') r.ids = [...r.ids, m.id];
  else if (m.s === 'fall') { r.lives = m.lives; if (m.id === state.me.id) Object.assign(r, { down: !m.at, rise: m.at || 0 }); }
  else if (m.s === 'won' || m.s === 'lost') Object.assign(r, { phase: 'over', won: m.s === 'won', until: 0, ring: null, down: false });
}

// 귀문(gwi). 이것도 state.run 에 둔다. k: 단, v: 자리, soul: 모은 넋(%), step: soul 넋 모으기 | wake | lord 문지기, until: 닫히는 때, rise: 내가 일어날 때, falls: 쓰러진 횟수
function applyGwi(m) {
  if (m.g) state.gwi = m.g;
  if (m.s === 'in') state.run = { gwi: true, k: m.k, v: m.v, kinds: m.kinds, lord: m.lord, cu: m.cu || {}, m: m.m, at: m.at, phase: 'ready', step: 'soul', soul: 0, until: 0, rise: 0, falls: 0, lead: 0 };
  else if (m.s === 'end') state.run = null;
  const r = state.run; if (!r?.gwi) return;
  if (m.end) r.until = m.end;
  if (m.s === 'soul') Object.assign(r, { phase: 'fight', step: 'soul', soul: m.v });
  else if (m.s === 'wake' || m.s === 'lord') Object.assign(r, { phase: 'fight', step: m.s, soul: 100 });
  else if (m.s === 'fall') { r.falls++; if (m.id === state.me?.id) r.rise = m.at; }
  else if (m.s === 'won' || m.s === 'lost') Object.assign(r, { phase: 'over', won: m.s === 'won', until: 0, lead: m.lead });
  else if (m.s === 'lead') r.lead = 1;
}

// 끝없는 고개(gg). 이것도 state.run 에 둔다. 가호 고르기는 시련의 말(trial)을 함께 쓴다. k: 몇째 고개, v: 자리, tteok: 남은 떡, cu: 받은 저주
function applyGogae(m) {
  if (m.g) state.gg = m.g;
  if (m.s === 'in') state.run = { gg: true, k: m.k, v: m.v, m: m.m, boons: m.boons || {}, cu: m.cu || {}, tteok: m.tteok, phase: 'pick', ch: null, picks: 0, wait: 0, left: 0, until: 0, down: false };
  else if (m.s === 'end') state.run = null;
  const r = state.run; if (!r?.gg) return;
  if (m.tteok !== undefined) r.tteok = m.tteok; if (m.cu) r.cu = m.cu;
  if (m.s === 'toll') Object.assign(r, { phase: 'toll', ch: null, until: m.until, k: m.k });
  else if (m.s === 'go') Object.assign(r, { phase: 'go', k: m.k, v: m.v, ch: null, until: 0 });
  else if (m.s === 'pass') Object.assign(r, { phase: 'ready', k: m.k, v: m.v, boss: m.boss, at: m.at, ch: null, left: 0, until: 0, down: false, hurt: false });
  else if (m.s === 'left') Object.assign(r, { phase: 'fight', left: m.n, w: m.w, ws: m.ws, until: m.until });
  else if (m.s === 'hurt') r.hurt = true;
  else if (m.s === 'clear') Object.assign(r, { phase: 'rest', until: 0, left: 0, boss: null, down: false });
}

// 문파 마을. 안에 있는 동안 state.run 에 둔다(gv). v: 마을의 모습, st: calm|ask|prep|wave|rest|over, who:[[번호, 이름, 손님인가]], raid: 야습 | null, beat: 터다지기 | null, spar: 허수아비로 재는 중
function applyVil(m) {
  const r = state.run?.gv ? state.run : null, R = r?.raid;
  if (m.s === 'me') state.gv = cleanGv(m.gv);
  else if (m.s === 'set') { if (state.guild?.id === m.v.id) state.guild.vil = m.v; if (r?.v.id === m.v.id) r.v = m.v; }
  else if (m.s === 'in') state.run = { gv: true, v: m.v, guest: m.guest, res: m.res || [], st: m.st, who: [], raid: null, beat: null, spar: null, down: 0 };
  else if (m.s === 'out') state.run = null;
  else if (m.s === 'tug') state.tug = m.i;
  if (!r) return;
  if (m.s === 'tugGo') r.tug = { at: m.at, seed: m.seed, by: m.by, who: m.who };
  else if (m.s === 'tugEnd') r.tug = null;
  if (m.s === 'res') r.res = m.res;
  else if (m.s === 'who') r.who = m.who;
  else if (m.s === 'beat') r.beat = { at: m.at, by: m.by, who: m.who };
  else if (m.s === 'beatEnd') r.beat = null;
  else if (m.s === 'spar') r.spar = m.on ? { until: m.until } : null;
  else if (m.s === 'ask') { r.st = 'ask'; r.raid = { ask: 1, st: m.st, by: m.by, id: m.id, until: m.until, hot: m.hot, out: m.out, gates: {}, gear: [] }; }
  else if (m.s === 'raid') { r.raid = { ...m }; r.st = m.ph; r.down = 0; }
  else if (m.s === 'calm') { r.raid = null; r.st = 'calm'; r.down = 0; }
  else if (m.s === 'down') r.down = m.until;
  else if (m.s === 'woke') r.down = 0;
  if (!R || R.ask) return;
  if (m.s === 'rd') { Object.assign(R, m); r.st = m.ph; }
  else if (m.s === 'gh' || m.s === 'fixed') R.gates[m.k] = m.p;
  else if (m.s === 'hh') R.hp = m.hp;
  else if (m.s === 'geared') { R.gear[m.i] = m.k; (R.gl ||= [])[m.i] = m.lv; }
  else if (m.s === 'gone') R.gear[m.i] = (R.gl ||= [])[m.i] = 0;
  else if (m.s === 'roar') R.roar = m.roar;
  else if (m.s === 'end') { r.st = 'over'; R.end = m; }
}

// 비무 대회(bimu). i: 내가 몇째 자리인가(0 홍, 1 청), sc·v·hot 은 자리 차례, ids: 겨루는 두 사람
function applyBimu(m) {
  if (m.b) state.bimu = m.b;
  if (m.s === 'q') state.bimuQ = { until: serverNow() + m.sec * 1000, some: m.some };
  else if (m.s === 'qx') state.bimuQ = null;
  else if (m.s === 'in') { state.bimuQ = null; state.duel = null; state.run = { bimu: true, phase: 'intro', i: m.i, at: m.at, until: 0, me: m.me, foe: m.foe, w: m.w, l: m.l, no: 0, sc: [0, 0], v: [0, 0], hot: [0, 0], ids: m.i ? [m.foe.id, m.me.id] : [m.me.id, m.foe.id] }; }
  else if (m.s === 'end') { state.run = null; state.duel = null; }
  const r = state.run; if (!r?.bimu) return;
  if (m.s === 'round') { Object.assign(r, { phase: 'ready', no: m.no, at: m.at, sc: m.sc, ids: m.ids, until: 0, v: r.v.map((x) => x * 0.5), hot: [0, 0], won: undefined }); state.duel = { a: m.ids[0], b: m.ids[1], at: m.at, ring: true }; }
  else if (m.s === 'go') Object.assign(r, { phase: 'fight', until: m.until });
  else if (m.s === 'h') Object.assign(r, { v: m.v, hot: m.hot });
  else if (m.s === 'up') { Object.assign(r, { phase: m.over ? 'over' : 'between', sc: m.sc, won: m.win, until: 0, hot: [0, 0] }); state.duel = null; }
}

// 그림자 겨루기(직업 각성). 이것도 state.run 에 둔다(awk). seize: 그림자의 무기를 빼앗아 바꿔 쥘 수 있다
// 암행어사의 출두
function applyEosaRun(m) {
  const r = state.run;
  if (m.s === 'in') state.run = { eosa: true, phase: 'ready', at: m.at, until: 0, left: m.n, down: false };
  else if (m.s === 'end') state.run = null;
  else if (!r?.eosa) return;
  else if (m.s === 'go') Object.assign(r, { phase: 'fight', until: m.until, left: m.n, mon: m.m });
  else if (m.s === 'left') r.left = m.n;
  else if (m.s === 'won') Object.assign(r, { phase: 'won', won: m.sec, until: 0, left: 0 });
  else if (m.s === 'time') Object.assign(r, { phase: 'time', until: 0 });
  else if (m.s === 'down') r.down = true;
}
function applyAwk(m) {
  if (m.awk) state.me.awk = m.awk;
  const r = state.run;
  if (m.s === 'in') state.run = { awk: true, phase: 'ready', at: m.at, until: 0, seize: false, down: false };
  else if (m.s === 'end') state.run = null;
  else if (!r?.awk) return;
  else if (m.s === 'go') Object.assign(r, { phase: 'fight', until: m.until, mon: m.m });
  else if (m.s === 'seize') { r.seize = true; state.cds.swap = 0; }
  else if (m.s === 'won') Object.assign(r, { phase: 'won', won: m.sec, until: 0 });
  else if (m.s === 'time') Object.assign(r, { phase: 'time', until: 0 });
  else if (m.s === 'down') r.down = true;
}

function applyFriends(m) {
  const f = state.friends;
  if (m.s === 'set') state.friends = { list: m.list, reqs: m.reqs, sent: m.sent };
  else if (m.s === 'on') { const x = f.list.find((q) => q.cid === m.cid); if (x) Object.assign(x, { on: 1, lv: m.lv, at: m.at }); } else if (m.s === 'off') { const x = f.list.find((q) => q.cid === m.cid); if (x) Object.assign(x, { on: 0, seen: serverNow() }); }
}
function applyGuild(m) {
  if (m.s === 'set') { state.guild = m.g; state.joins = { inv: [], ask: [] }; } else if (m.s === 'none') { state.guild = null; state.joins = { inv: m.inv, ask: m.ask }; } else if (m.s === 'wk' && state.guild) Object.assign(state.guild, { lv: m.lv, xp: m.xp, wk: m.wk });
  else if (m.s === 'on') { const x = state.guild?.m.find((q) => q.cid === m.cid); if (x) Object.assign(x, { on: m.on, lv: m.lv, seen: m.seen || x.seen }); }
}

// 던전. 진행 상황은 시련과 같은 state.run 에 둔다(dun 이 있으면 던전). d: 던전 정의
function applyDun(m) {
  const r = state.run;
  if (m.s === 'rec') state.dun = m.dun;
  else if (m.s === 'in') state.run = { dun: m.d, d: DUNGEONS[m.d], hard: +m.hard || 0, cu: m.cu || null, lv: m.lv, open: m.open, room: m.room, step: m.step || 0, to: m.to || [], lives: m.lives, at: m.at, end: m.end, m: m.m, goal: null, down: false };
  else if (m.s === 'end') state.run = null;
  else if (!r?.d) return;
  else if (m.s === 'goal') { r.goal = m; r.st = !!m.st; if (m.room !== undefined) r.room = m.room; }
  else if (m.s === 'open') Object.assign(r, { open: m.open, room: m.room, step: m.step ?? r.step, to: m.to || [], st: !!m.st, down: false });
  else if (m.s === 'down') Object.assign(r, { down: true, lives: m.lives });
  else if (m.s === 'lives') r.lives = m.lives;
  else if (m.s === 'boss') r.boss = m.m;
  else if (m.s === 'won') Object.assign(r, { won: m.sec || 1, down: false });
}

// 상태를 갱신하는 메시지들. 그 밖의 메시지는 handlers 로.
function dispatch(msg) {
  switch (msg.t) {
    case 'me': {
      const before = state.me.lv;
      for (const k in msg) if (k !== 't') state.me[k] = msg[k];
      events.emit('me', msg);
      if (msg.lv && msg.lv > before) events.emit('levelup', { lv: msg.lv });
      break;
    }
    case 'inv': state.inv = msg.inv; events.emit('inv', msg); break;
    case 'eq': state.eq = msg.eq; events.emit('eq', msg); break;
    case 'q': state.quests = msg.q; events.emit('q', msg); break;
    case 'life': state.life = msg.life; events.emit('life', msg); break;
    case 'buffs': state.buffs = msg.b; events.emit('buffs', msg); break;
    case 'spirit': state.me.spirit = msg.n; state.me.spiritUntil = msg.until; events.emit('spirit', msg); break;
    case 'cd': state.cds[msg.k] = msg.until; events.emit('cd', msg); break;
    case 'market': state.market = msg; events.emit('market', msg); break;
    case 'sky': state.sky = msg.f; break;
    case 'time': state.timeOffset = msg.now - Date.now(); state.day = msg.day; break;
    case 'pong': state.ping = Math.max(0, Date.now() - msg.c); state.timeOffset = msg.now - (Date.now() - state.ping / 2); break;
    case 'daily': state.daily = msg.daily; state.att = msg.att; events.emit('daily', msg); break;
    case 'boss': state.bosses[msg.m] = { up: msg.s === 'up', at: msg.at || 0 }; events.emit('boss', msg); break;
    case 'blocks': state.blocks = msg.list || []; events.emit('blocks', msg); break;
    case 'party':
      if (msg.s === 'set') state.party = { lead: msg.lead, m: msg.m };
      else if (msg.s === 'none') state.party = null;
      events.emit('party', msg);
      break;
    case 'friends': applyFriends(msg); events.emit('friends', msg); break;
    case 'guild': applyGuild(msg); events.emit('guild', msg); break;
    case 'mail': state.mail = { list: msg.list, more: msg.more || 0 }; events.emit('mail', msg); break;
    case 'dress': state.dress = msg.dress; events.emit('dress', msg); break;
    case 'horses': state.horses = msg.hs; events.emit('horses', msg); break;
    case 'mates': state.mates = msg.ms; events.emit('mates', msg); break;
    case 'pet': if (msg.s === 'set') { state.pets = msg.pets; events.emit('pet', msg); } break;
    case 'duo': if (msg.s === 'did') { state.duo[msg.k] = msg.n; events.emit('duo', msg); } break;
    case 'home': applyHome(msg); events.emit('home', msg); break;
    case 'dos': state.dos = msg.dos; events.emit('dos', msg); break;
    case 'ink': state.ink = msg.ink; events.emit('ink', msg); break;
    case 'secret': case 'formNew': case 'talNew':
    case 'mateNew': case 'mateUp': case 'mateGift': case 'newDress': events.emit(msg.t, msg); break;
    case 'face': state.face = msg.face; events.emit('dress', msg); break;
    case 'sk': state.sk = msg.sk; events.emit('sk', msg); break;
    case 'cnt': state.deeds.cnt[msg.k] = msg.v; events.emit('cnt', msg); break;
    case 'deed':
      if (msg.s === 'got' && !state.deeds.got.includes(msg.id)) state.deeds.got.push(msg.id);
      if (msg.s === 'title') state.deeds.title = msg.id || '';
      events.emit('deed', msg);
      break;
    case 'trial': applyTrial(msg); events.emit('trial', msg); break;
    case 'eosa': state.eosa = msg.eosa; events.emit('eosa', msg); break;
    case 'eosaRun': applyEosaRun(msg); events.emit('eosaRun', msg); break;
    case 'awk': applyAwk(msg); events.emit('awk', msg); break;
    case 'hunt': applyHunt(msg); events.emit('hunt', msg); break;
    case 'tidy': state.tidy = msg.tidy; events.emit('tidy', msg); break;
    case 'rel': state.rel = msg.rel; events.emit('rel', msg); break;
    case 'rx': state.rx[msg.k] = msg.n; events.emit('rx', msg); break;
    case 'gg': applyGogae(msg); events.emit('gg', msg); break;
    case 'gwi': applyGwi(msg); events.emit('gwi', msg); break;
    case 'gv': applyVil(msg); events.emit('gv', msg); break;
    case 'bimu': applyBimu(msg); events.emit('bimu', msg); break;
    case 'ins': state.ins = msg.ins; events.emit('ins', msg); break;
    case 'fg': state.fg = msg.fg; events.emit('fg', msg); break;
    case 'fed': events.emit('fed', msg); break;
    case 'herald': events.emit('herald', msg); break;
    case 'vig': state.vig = { v: msg.v, u: msg.u }; events.emit('vig', msg); break;
    case 'knot': events.emit('knot', msg); break;
    case 'pro':      // 첫 장면(prologue.js)
      if (msg.s === 'in') state.run = { pro: true }; else if (msg.s === 'end') state.run = null;
      events.emit('pro', msg); break;
    case 'sc': if (msg.s === 'on') state.scenes.set(msg.id, msg); else if (msg.s === 'end') state.scenes.delete(msg.id); events.emit('scene', msg); break;
    case 'dun': applyDun(msg); events.emit('dun', msg); break;
    case 'event':
      if (msg.s === 'start') state.events.set(msg.e.id, msg.e);
      else if (msg.s === 'prog') { const e = state.events.get(msg.id); if (e) { e.v = msg.v; e.x = msg.x; e.z = msg.z; } }
      else if (msg.s === 'end') { msg.e = state.events.get(msg.id); state.events.delete(msg.id); }
      events.emit('event', msg);
      break;
    case 'pst':
      if (state.party) {
        for (const [cid, hp, mhp, lv, x, z, id] of msg.m) {
          const p = state.party.m.find((q) => q.cid === cid);
          if (p) Object.assign(p, { hp, mhp, lv, x, z, id });
        }
        events.emit('pst', msg);
      }
      break;
    case 'mk': case 'chat': case 'sys': case 'loot': case 'craftOk': case 'enh': case 'passed': case 'starWoke': case 'reroll': case 'notice':
      events.emit(msg.t, msg); break;
    case 'err': events.emit('sys', { text: msg.msg, kind: 'warn' }); break;
    case 'clay': case 'brew': case 'order': case 'hag': case 'lifeUp': events.emit(msg.t, msg); break;
    default: break;
  }
  const h = handlers.get(msg.t);
  if (h) { try { h(msg); } catch (e) { console.error('[net ' + msg.t + ']', e); reportError(e.message, e.stack, 'net ' + msg.t); } }
}

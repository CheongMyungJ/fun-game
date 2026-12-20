// 서버 통합 테스트.  `npm test`  (또는 `node tools/bot.js soak` 로 4봇 부하 테스트)
// 임시 데이터 폴더와 빈 포트로 서버를 띄우고, HTTP + WebSocket 으로 실제 플레이 흐름을 검증한다.
import { spawn } from 'node:child_process';
import net from 'node:net';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';
import { CLASSES, SKILLS } from '../shared/classes.js';
import { SPAWN_POINT, NPC_BY_ID, generateNodes, fishingSpotAt, walkable, TOWN_BY_ID, SPAWNS } from '../shared/world.js';
import { ITEMS, RECIPE_BY_ID } from '../shared/items.js';
import { MONSTERS } from '../shared/monsters.js';
import { CHAR_SLOTS, DEATH, DODGE, INV_SIZE } from '../shared/constants.js';
import { WS_PATH } from '../shared/protocol.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOAK = process.argv.includes('soak');
const VERBOSE = process.argv.includes('-v');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------- 결과 집계
let passed = 0, failed = 0;
const failures = [];
function check(name, cond, detail = '') {
  if (cond) { passed++; console.log(`PASS  ${name}`); }
  else { failed++; failures.push(name); console.log(`FAIL  ${name}${detail ? '  — ' + detail : ''}`); }
  return !!cond;
}
async function step(name, fn) {
  try { await fn(); } catch (e) { check(name, false, e.message); if (VERBOSE) console.error(e); }
}

// ---------------------------------------------------------------- 서버 실행
function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); });
    s.on('error', reject);
  });
}

const serverErrors = [];
async function startServer() {
  const port = await freePort();
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tigerhill-test-'));
  const child = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server/index.js'], {
    cwd: ROOT, env: { ...process.env, PORT: String(port), DATA_DIR: dataDir, DEV_CHEATS: '1' }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  let ready;
  const started = new Promise((resolve, reject) => { ready = resolve; setTimeout(() => reject(new Error('서버가 10초 안에 뜨지 않았습니다')), 10000); });
  child.stdout.on('data', (d) => { const s = d.toString(); if (VERBOSE) process.stdout.write('[srv] ' + s); if (s.includes('listening')) ready(); });
  child.stderr.on('data', (d) => { const s = d.toString(); serverErrors.push(s); process.stderr.write('[srv:err] ' + s); });
  child.on('exit', (code) => { child.exited = true; child.code = code; });
  await started;
  return { child, port, dataDir, base: `http://127.0.0.1:${port}` };
}

async function stopServer(srv) {
  if (!srv.child.exited) {
    srv.child.kill('SIGTERM');
    for (let i = 0; i < 40 && !srv.child.exited; i++) await sleep(50);
    if (!srv.child.exited) srv.child.kill('SIGKILL');
  }
  try { fs.rmSync(srv.dataDir, { recursive: true, force: true }); } catch { /* 무시 */ }
}

// ---------------------------------------------------------------- HTTP
let BASE = '';
async function api(method, p, body, token) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = 'Bearer ' + token;
  const res = await fetch(BASE + p, { method, headers, body: body !== undefined ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined });
  let data = null;
  try { data = await res.json(); } catch { /* JSON 아님 */ }
  return { status: res.status, data: data || {} };
}

// ---------------------------------------------------------------- 봇
class Bot {
  constructor(label) {
    this.label = label;
    this.log = [];
    this.waiters = [];
    this.ents = new Map();
    this.me = null;
    this.inv = []; this.eq = {}; this.q = { active: {}, done: [] }; this.life = {};
    this.closed = false; this.fatal = null;
  }

  connect(token, charId) {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(BASE.replace('http', 'ws') + WS_PATH);
      this.ws = ws;
      const timer = setTimeout(() => reject(new Error(this.label + ': welcome 시간 초과')), 5000);
      ws.on('open', () => ws.send(JSON.stringify({ t: 'auth', token, charId })));
      ws.on('message', (d) => {
        let msg;
        try { msg = JSON.parse(d.toString()); } catch { return; }
        this.onMsg(msg);
        if (msg.t === 'welcome') { clearTimeout(timer); resolve(msg); }
        if (msg.t === 'err' && !this.me) { clearTimeout(timer); reject(new Error(msg.msg)); }
      });
      ws.on('close', () => { this.closed = true; });
      ws.on('error', (e) => { clearTimeout(timer); reject(e); });
    });
  }

  onMsg(msg) {
    switch (msg.t) {
      case 'welcome':
        this.me = { ...msg.char, id: msg.id, charId: msg.char.id };
        this.inv = msg.char.inv; this.eq = msg.char.eq; this.q = msg.char.q; this.life = msg.char.life;
        break;
      case 'me': Object.assign(this.me, msg); delete this.me.t; break;
      case 'inv': this.inv = msg.inv; break;
      case 'eq': this.eq = msg.eq; break;
      case 'q': this.q = msg.q; break;
      case 'life': this.life = msg.life; break;
      case 'enter': for (const e of msg.e) this.ents.set(e.id, e); break;
      case 'leave': for (const id of msg.ids) this.ents.delete(id); break;
      case 'snap': for (const [id, x, z, r] of msg.s) { const e = this.ents.get(id); if (e) { e.x = x; e.z = z; e.r = r; } } break;
      case 'hit': {
        if (this.me && msg.g === this.me.id) this.me.hp = msg.hp;
        const e = this.ents.get(msg.g);
        if (e) { e.hp = msg.hp; if (msg.kb) { e.x = msg.kb[0]; e.z = msg.kb[1]; } }
        break;
      }
      case 'hp': { const e = this.ents.get(msg.id); if (e) e.hp = msg.hp; break; }
      case 'st': { const e = this.ents.get(msg.id); if (e) e.st = msg.st; break; }
      case 'die': { const e = this.ents.get(msg.id); if (e) e.dead = true; if (this.me && msg.id === this.me.id) this.me.dead = true; break; }
      case 'revive': if (this.me && msg.id === this.me.id) { this.me.dead = false; this.me.hp = msg.hp; } break;
      case 'pos': this.me.x = msg.x; this.me.z = msg.z; if (msg.r !== undefined) this.me.r = msg.r; break;
      case 'node': { const e = this.ents.get(msg.id); if (e) e.up = msg.up; break; }
      case 'err': if (msg.fatal) this.fatal = msg.msg; break;
      default: break;
    }
    this.log.push(msg);
    if (this.log.length > 6000) this.log.splice(0, 2000), this.base = (this.base || 0) + 2000;
    for (let i = this.waiters.length - 1; i >= 0; i--) {
      const w = this.waiters[i];
      if (w.pred(msg)) { this.waiters.splice(i, 1); clearTimeout(w.timer); w.resolve(msg); }
    }
  }

  mark() { return (this.base || 0) + this.log.length; }

  // since(mark) 이후 도착했거나 앞으로 도착할, pred 를 만족하는 첫 메시지
  waitFor(pred, since, timeout = 5000, desc = '메시지') {
    const from = Math.max(0, (since ?? this.mark()) - (this.base || 0));
    for (let i = from; i < this.log.length; i++) if (pred(this.log[i])) return Promise.resolve(this.log[i]);
    return new Promise((resolve, reject) => {
      const w = { pred, resolve };
      w.timer = setTimeout(() => {
        const i = this.waiters.indexOf(w);
        if (i >= 0) this.waiters.splice(i, 1);
        reject(new Error(`${this.label}: ${desc} 을(를) ${timeout}ms 안에 받지 못함`));
      }, timeout);
      this.waiters.push(w);
    });
  }

  send(o) { if (this.ws.readyState === 1) this.ws.send(typeof o === 'string' ? o : JSON.stringify(o)); }
  cmd(text) { this.send({ t: 'chat', text }); }

  async tp(x, z) {
    const m = this.mark();
    this.cmd(`/tp ${x.toFixed(2)} ${z.toFixed(2)}`);
    await this.waitFor((g) => g.t === 'pos', m, 3000, `tp(${x.toFixed(0)},${z.toFixed(0)}) pos`);
    await sleep(160);   // 다음 AOI 갱신까지
  }

  // NPC 옆으로 순간이동
  async tpNpc(id) { const n = NPC_BY_ID[id]; await this.tp(n.x + 1.2, n.z + 1.2); }

  mv(x, z, r = 0, m = 1) { this.me.x = x; this.me.z = z; this.send({ t: 'mv', x, z, r, m }); }

  count(id) { let n = 0; for (const it of this.inv) if (it && it.id === id) n += it.n ?? 1; return n; }
  slotOf(id) { return this.inv.findIndex((it) => it && it.id === id); }

  nearest(filter) {
    let best = null, bd = Infinity;
    for (const e of this.ents.values()) {
      if (!filter(e)) continue;
      const d = Math.hypot(e.x - this.me.x, e.z - this.me.z);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  close() { try { this.ws.close(); } catch { /* 무시 */ } }
}

// 실제 시전으로 몬스터 하나를 잡는다
async function fight(bot, id, timeout = 20000) {
  const cls = CLASSES[bot.me.classId];
  const start = Date.now();
  let i = 0;
  while (Date.now() - start < timeout) {
    const m = bot.ents.get(id);
    if (!m || m.dead) return true;
    if (bot.me.dead) return false;
    const want = Math.min(cls.range * 0.7, 10);
    let d = Math.hypot(m.x - bot.me.x, m.z - bot.me.z);
    if (d > want + 0.8 || (cls.range > 5 && d < 3)) {
      // 사거리 안쪽으로 붙는다(원거리는 살짝 떨어져서)
      const ang = Math.atan2(bot.me.x - m.x, bot.me.z - m.z);
      let tx = m.x + Math.sin(ang) * want, tz = m.z + Math.cos(ang) * want;
      if (!walkable(tx, tz)) { tx = m.x + 1; tz = m.z; }
      await bot.tp(tx, tz);
      d = Math.hypot(m.x - bot.me.x, m.z - bot.me.z);
    }
    const r = Math.atan2(m.x - bot.me.x, m.z - bot.me.z);
    const a = cls.basic[i];
    bot.send({ t: 'cast', k: 'b' + i, x: bot.me.x, z: bot.me.z, r });
    await sleep(a.cancel * 1000 + 40);
    i = (i + 1) % cls.basic.length;
  }
  return false;
}

// ================================================================= 통합 테스트
async function runTests(srv) {
  const T = {};       // 토큰
  const C = {};       // 캐릭터
  let A, B;

  // ---------------------------------------------------- 계정
  await step('계정: 가입/로그인/검증', async () => {
    let r = await api('POST', '/api/register', { username: 'ab', password: 'secret12' });
    check('가입 거부: 짧은 아이디', r.data.ok === false && typeof r.data.error === 'string');
    r = await api('POST', '/api/register', { username: 'tester_a', password: '123' });
    check('가입 거부: 짧은 비밀번호', r.data.ok === false);
    r = await api('POST', '/api/register', '{bad json');
    check('가입 거부: 깨진 JSON', r.data.ok === false);
    r = await api('POST', '/api/register', { username: 'tester_a', password: 'secret12' });
    check('가입 성공 + 토큰', r.data.ok === true && typeof r.data.token === 'string' && r.data.token.length > 20);
    r = await api('POST', '/api/register', { username: 'Tester_A', password: 'secret12' });
    check('가입 거부: 중복 아이디(대소문자 무시)', r.data.ok === false);
    r = await api('POST', '/api/login', { username: 'tester_a', password: 'wrongpass' });
    check('로그인 거부: 틀린 비밀번호', r.data.ok === false && r.status === 401);
    r = await api('POST', '/api/login', { username: 'nobody_here', password: 'secret12' });
    check('로그인 거부: 없는 계정', r.data.ok === false);
    r = await api('POST', '/api/login', { username: 'tester_a', password: 'secret12' });
    check('로그인 성공', r.data.ok === true && !!r.data.token);
    T.a = r.data.token;
    r = await api('POST', '/api/register', { username: 'tester_b', password: 'secret34' });
    T.b = r.data.token;
    check('두 번째 계정 가입', !!T.b);
  });

  // ---------------------------------------------------- 캐릭터
  await step('캐릭터: 생성/목록/삭제/슬롯 제한', async () => {
    let r = await api('GET', '/api/characters');
    check('목록 거부: 토큰 없음', r.data.ok === false && r.status === 401);
    r = await api('GET', '/api/characters', undefined, 'not-a-real-token-xxxxxxxx');
    check('목록 거부: 가짜 토큰', r.data.ok === false);
    r = await api('POST', '/api/characters', { name: '!', classId: 'swordsman' }, T.a);
    check('생성 거부: 잘못된 이름', r.data.ok === false);
    r = await api('POST', '/api/characters', { name: '테스터', classId: 'wizard' }, T.a);
    check('생성 거부: 없는 직업', r.data.ok === false);
    const names = ['검객봇', '궁사봇', '도사봇', '자객봇'];
    const classes = ['swordsman', 'archer', 'mage', 'assassin'];
    const made = [];
    for (let i = 0; i < CHAR_SLOTS; i++) {
      r = await api('POST', '/api/characters', { name: names[i], classId: classes[i] }, T.a);
      if (r.data.ok) made.push(r.data.character);
    }
    check(`캐릭터 ${CHAR_SLOTS}개 생성`, made.length === CHAR_SLOTS && made[0].level === 1 && made[0].classId === 'swordsman');
    r = await api('POST', '/api/characters', { name: '다섯째', classId: 'mage' }, T.a);
    check('생성 거부: 슬롯 초과', r.data.ok === false);
    r = await api('POST', '/api/characters', { name: '검객봇', classId: 'archer' }, T.b);
    check('생성 거부: 중복 이름', r.data.ok === false);
    r = await api('DELETE', '/api/characters/' + made[3].id, undefined, T.b);
    check('삭제 거부: 남의 캐릭터', r.data.ok === false);
    r = await api('DELETE', '/api/characters/' + made[3].id, undefined, T.a);
    check('캐릭터 삭제', r.data.ok === true);
    r = await api('GET', '/api/characters', undefined, T.a);
    check('목록 조회', r.data.ok === true && r.data.characters.length === CHAR_SLOTS - 1 && r.data.characters[0].name === '검객봇');
    C.a = made[0];
    r = await api('POST', '/api/characters', { name: '상대봇', classId: 'archer' }, T.b);
    C.b = r.data.character;
    check('상대 계정 캐릭터 생성', !!C.b);
  });

  // ---------------------------------------------------- 접속
  await step('월드 입장', async () => {
    const bad = new Bot('bad');
    let rejected = false;
    try { await bad.connect('not-a-real-token-xxxxxxxx', C.a.id); } catch { rejected = true; }
    check('접속 거부: 가짜 토큰', rejected);
    bad.close();
    const other = new Bot('other');
    rejected = false;
    try { await other.connect(T.b, C.a.id); } catch { rejected = true; }
    check('접속 거부: 남의 캐릭터', rejected);
    other.close();

    A = new Bot('A');
    const w = await A.connect(T.a, C.a.id);
    const c = w.char;
    const keys = ['id', 'name', 'classId', 'lv', 'xp', 'gold', 'x', 'z', 'r', 'hp', 'mp', 'sta', 'mhp', 'mmp', 'atk', 'def', 'crit', 'inv', 'eq', 'q', 'life', 'buffs', 'cds', 'dead'];
    check('welcome: CharState 필드', keys.every((k) => c[k] !== undefined), keys.filter((k) => c[k] === undefined).join(','));
    check('welcome: id/now/day', Number.isInteger(w.id) && Math.abs(w.now - Date.now()) < 5000 && w.day >= 0 && w.day < 1);
    check('새 캐릭터 시작 상태', c.lv === 1 && c.gold === 50 && c.inv.length === INV_SIZE && c.eq.weapon?.id === 'w_sword_1' && c.hp === c.mhp
      && Math.abs(c.x - SPAWN_POINT.x) < 0.01 && Math.abs(c.z - SPAWN_POINT.z) < 0.01 && A.count('pot_hp1') === 5);
  });
  if (!A?.me) throw new Error('입장 실패로 이후 테스트를 진행할 수 없습니다');

  // ---------------------------------------------------- 시야
  await step('시야: enter / snap / leave', async () => {
    let m = A.mark();
    B = new Bot('B');
    await B.connect(T.b, C.b.id);
    const en = await A.waitFor((g) => g.t === 'enter' && g.e.some((e) => e.id === B.me.id), m, 3000, 'B 의 enter');
    const e = en.e.find((x) => x.id === B.me.id);
    check('enter: 다른 플레이어 정보', e.k === 'p' && e.n === '상대봇' && e.c === 'archer' && e.lv === 1 && e.w === 1 && e.hp === e.mhp);
    await B.waitFor((g) => g.t === 'enter' && g.e.some((x) => x.id === A.me.id), 0, 3000, 'A 의 enter');
    m = A.mark();
    B.mv(B.me.x + 0.5, B.me.z + 0.3, 1.2, 1);
    const sn = await A.waitFor((g) => g.t === 'snap' && g.s.some((s) => s[0] === B.me.id), m, 3000, 'B 의 snap');
    const s = sn.s.find((x) => x[0] === B.me.id);
    check('snap: 위치/방향/이동 플래그', Math.abs(s[1] - B.me.x) < 0.02 && Math.abs(s[2] - B.me.z) < 0.02 && Math.abs(s[3] - 1.2) < 0.02 && s[4] === 1);
    check('snap: 자기 자신은 없음', !A.log.some((g) => g.t === 'snap' && g.s.some((x) => x[0] === A.me.id)));
    m = A.mark();
    await B.tp(-65, 135);
    await A.waitFor((g) => g.t === 'leave' && g.ids.includes(B.me.id), m, 3000, 'B 의 leave');
    check('leave: 멀어진 플레이어', !A.ents.has(B.me.id));
    check('enter: 몬스터/채집지', [...B.ents.values()].some((x) => x.k === 'm' && x.m === 'imp') && [...B.ents.values()].some((x) => x.k === 'n'));
  });

  // ---------------------------------------------------- 이동 검증
  await step('이동: 순간이동 거부', async () => {
    const x0 = A.me.x, z0 = A.me.z;
    let m = A.mark();
    A.send({ t: 'mv', x: x0 + 300, z: z0, r: 0, m: 1 });
    const pos = await A.waitFor((g) => g.t === 'pos', m, 3000, 'pos 보정');
    check('불법 이동 → pos 보정', Math.abs(pos.x - x0) < 0.02 && Math.abs(pos.z - z0) < 0.02);
    m = A.mark();
    A.send({ t: 'mv', x: x0 + 1, z: z0 + 1, r: 0.5, m: 1 });
    await sleep(250);
    check('정상 이동은 통과', !A.log.slice(m).some((g) => g.t === 'pos'));
    A.me.x = x0 + 1; A.me.z = z0 + 1;
  });

  // ---------------------------------------------------- 퀘스트 수락
  await step('퀘스트: 수락', async () => {
    let m = A.mark();
    A.send({ t: 'qAccept', id: 'm1' });   // 촌장에게서 10m 넘게 떨어져 있음
    await sleep(200);
    check('수락 거부: NPC 와 멀다', !A.q.active.m1);
    await A.tpNpc('chief_beomgol');
    m = A.mark();
    A.send({ t: 'qAccept', id: 'm1' });
    await A.waitFor((g) => g.t === 'q' && g.q.active.m1, m, 3000, 'q(m1)');
    check('퀘스트 m1 수락', Array.isArray(A.q.active.m1) && A.q.active.m1[0] === 0);
    A.send({ t: 'qAccept', id: 'm2' });
    await sleep(200);
    check('수락 거부: 선행 퀘스트/레벨', !A.q.active.m2);
  });

  // ---------------------------------------------------- 전투
  await step('전투: 실제 시전으로 새끼 도깨비 처치', async () => {
    await A.tp(-65, 135);
    const imp = A.nearest((e) => e.k === 'm' && e.m === 'imp' && !e.dead);
    if (!imp) throw new Error('주변에 새끼 도깨비가 없음');
    const m = A.mark();
    const xp0 = A.me.xp, lv0 = A.me.lv;
    const ok = await fight(A, imp.id);
    check('몬스터 처치(die)', ok && A.log.slice(m).some((g) => g.t === 'die' && g.id === imp.id && g.by === A.me.id));
    const hits = A.log.slice(m).filter((g) => g.t === 'hit' && g.s === A.me.id && g.g === imp.id);
    check('hit: 피해/치명/남은 체력/동작', hits.length >= 2 && hits.every((h) => h.d > 0 && (h.c === 0 || h.c === 1) && typeof h.hp === 'number' && /^b\d$/.test(h.k)), JSON.stringify(hits[0]));
    check('hit: 체력이 단조 감소', hits.every((h, i) => i === 0 || h.hp < hits[i - 1].hp));
    const loot = await A.waitFor((g) => g.t === 'loot' && g.xp > 0, m, 2000, 'loot');
    check('loot: 경험치/돈', loot.xp === MONSTERS.imp.xp && loot.gold >= 1 && Array.isArray(loot.items));
    await sleep(150);
    check('경험치 증가', A.me.lv > lv0 || A.me.xp > xp0);
    check('퀘스트 처치 진행', A.q.active.m1?.[0] >= 1, JSON.stringify(A.q.active));
    await A.waitFor((g) => g.t === 'leave' && g.ids.includes(imp.id), m, 4000, '시체 leave');
    check('죽은 몬스터 leave', !A.ents.has(imp.id));
  });

  await step('전투: 시전 거부(재사용/레벨/없는 기술)', async () => {
    let m = A.mark();
    A.send({ t: 'cast', k: 'sw_tiger', x: A.me.x, z: A.me.z, r: 0 });   // 레벨 10 기술
    let no = await A.waitFor((g) => g.t === 'castNo' && g.k === 'sw_tiger', m, 2000, 'castNo(lv)');
    check('castNo: 레벨 부족', no.why === 'lv');
    A.send({ t: 'cast', k: 'mg_fire', x: A.me.x, z: A.me.z, r: 0 });    // 다른 직업 기술
    no = await A.waitFor((g) => g.t === 'castNo' && g.k === 'mg_fire', m, 2000, 'castNo(none)');
    check('castNo: 다른 직업 기술', no.why === 'none');
    await sleep(500);
    m = A.mark();
    const mp0 = A.me.mp;
    A.send({ t: 'cast', k: 'sw_dash', x: A.me.x, z: A.me.z, r: 0 });
    const cd = await A.waitFor((g) => g.t === 'cd' && g.k === 'sw_dash', m, 2000, 'cd');
    check('스킬 시전: cd 통지 + 내공 소모', cd.until > Date.now() + 3000 && cd.until < Date.now() + 6000);
    await sleep(600);
    check('내공 소모', A.me.mp < mp0, `${mp0} → ${A.me.mp}`);
    m = A.mark();
    A.send({ t: 'cast', k: 'sw_dash', x: A.me.x, z: A.me.z, r: 0 });
    no = await A.waitFor((g) => g.t === 'castNo' && g.k === 'sw_dash', m, 2000, 'castNo(cd)');
    check('castNo: 재사용 대기', no.why === 'cd');
    // 돌진 거리만큼은 이동 예산이 늘어난다
    await A.tp(A.me.x, A.me.z);
  });

  await step('전투: 다른 플레이어의 시전이 보인다', async () => {
    await B.tp(A.me.x + 2, A.me.z + 2);
    await A.waitFor((g) => g.t === 'enter' && g.e.some((e) => e.id === B.me.id), A.mark() - 30, 3000, 'B enter');
    const m = A.mark();
    B.send({ t: 'cast', k: 'b0', x: B.me.x, z: B.me.z, r: 2.0 });
    const c = await A.waitFor((g) => g.t === 'cast' && g.id === B.me.id, m, 2000, 'cast 방송');
    check('cast 방송', c.k === 'b0' && Math.abs(c.r - 2.0) < 0.02 && Math.abs(c.x - B.me.x) < 0.05);
    check('cast: 시전자 본인에게는 안 옴', !B.log.some((g) => g.t === 'cast' && g.id === B.me.id));
    B.cmd('/lv 6');
    await sleep(700);
    const m2 = A.mark();
    B.send({ t: 'cast', k: 'ar_rain', x: B.me.x, z: B.me.z, r: 1.0, d: 99 });
    const c2 = await A.waitFor((g) => g.t === 'cast' && g.id === B.me.id && g.k === 'ar_rain', m2, 2000, 'ar_rain cast');
    check('지면 지정 기술: d 를 한계로 잘라 방송', c2.d === SKILLS.ar_rain.aimMax, 'd=' + c2.d);
    await sleep(1500);   // 화살비의 남은 판정이 다음 단계의 몬스터를 건드리지 않게 기다린다
    await B.tp(SPAWN_POINT.x, SPAWN_POINT.z);
  });

  // ---------------------------------------------------- 몬스터 공격 / 회피
  await step('전투: 몬스터 예고 공격, 피해, 회피 무적', async () => {
    await A.tp(-65, 135);
    A.cmd('/heal');
    let imp = A.nearest((e) => e.k === 'm' && e.m === 'imp' && !e.dead);
    if (!imp) throw new Error('새끼 도깨비 없음');
    await A.tp(imp.x + 1.0, imp.z);
    let m = A.mark();
    const matk = await A.waitFor((g) => g.t === 'matk', m, 8000, 'matk(예고)');
    const atkOf = (g) => MONSTERS[A.ents.get(g.id)?.m]?.attacks[g.a];
    check('matk: 예고 정보', A.ents.has(matk.id) && !!atkOf(matk) && typeof matk.x === 'number' && typeof matk.r === 'number', JSON.stringify(matk));
    const res = await A.waitFor((g) => (g.t === 'hit' || g.t === 'miss') && g.s === matk.id && g.g === A.me.id, m, 3000, '몬스터의 hit')
      .catch((e) => { console.log('      (진단) ' + JSON.stringify(A.log.slice(m).filter((g) => g.t !== 'snap' && g.t !== 'me')).slice(0, 1500)); throw e; });
    check('몬스터 공격 적중(hit)', res.t === 'hit' && res.d > 0 && res.hp < A.me.mhp, JSON.stringify(res));
    check('몬스터 상태: 전투(ST_COMBAT) 통지', (A.ents.get(matk.id)?.st & 64) > 0, 'st=' + A.ents.get(matk.id)?.st);
    // 다음 예고에 맞춰 회피
    m = A.mark();
    const sta0 = A.me.sta;
    const next = await A.waitFor((g) => g.t === 'matk' && g.id === matk.id, m, 8000, '두 번째 matk');
    await sleep(Math.max(0, atkOf(next).windup * 1000 - 250));
    A.send({ t: 'dodge', x: A.me.x, z: A.me.z, r: 0 });
    const r2 = await A.waitFor((g) => (g.t === 'hit' || g.t === 'miss') && g.s === next.id && g.g === A.me.id, m, 3000, '회피 결과');
    check('회피 무적 → miss', r2.t === 'miss', JSON.stringify(r2));
    await sleep(100);
    check('회피: 기력 소모', A.me.sta <= sta0 - DODGE.cost + 12, `${sta0} → ${A.me.sta}`);
    A.cmd('/kill 12');
    A.cmd('/heal');
    await sleep(300);
  });

  // ---------------------------------------------------- 퀘스트 완료
  await step('퀘스트: 진행 → 완료 → 보상', async () => {
    for (let i = 0; i < 6 && (A.q.active.m1?.[0] ?? 5) < 5; i++) {
      const sp = SPAWNS[i % 2];
      await A.tp(sp.x, sp.z);
      A.cmd('/kill 50');
      await sleep(400);
    }
    check('처치 목표 달성(상한에서 멈춤)', A.q.active.m1?.[0] === 5, JSON.stringify(A.q.active));
    await A.tpNpc('chief_beomgol');
    const gold0 = A.me.gold, pot0 = A.count('pot_hp1');
    const m = A.mark();
    A.send({ t: 'qTurnIn', id: 'm1' });
    await A.waitFor((g) => g.t === 'q' && g.q.done.includes('m1'), m, 3000, 'q(done m1)');
    await sleep(200);
    check('퀘스트 완료', A.q.done.includes('m1') && !A.q.active.m1);
    check('퀘스트 보상: 돈/아이템/경험치', A.me.gold === gold0 + 30 && A.count('pot_hp1') === pot0 + 5 && A.log.slice(m).some((g) => g.t === 'loot' && g.xp === 70));
    check('레벨 업 발생', A.me.lv >= 2 && A.log.some((g) => g.t === 'lvup' && g.id === A.me.id), 'lv ' + A.me.lv);
  });

  // ---------------------------------------------------- 채집
  await step('생활: 채집', async () => {
    const nodes = generateNodes().filter((n) => n.type === 'herb_ssuk');
    nodes.sort((a, b) => Math.hypot(a.x, a.z - 200) - Math.hypot(b.x, b.z - 200));
    const target = nodes[0];
    let px = target.x + 1.2, pz = target.z;
    if (!walkable(px, pz)) { px = target.x - 1.2; }
    await A.tp(px, pz);
    A.cmd('/kill 20');
    await sleep(300);
    const node = A.nearest((e) => e.k === 'n' && Math.hypot(e.x - target.x, e.z - target.z) < 0.2);
    if (!node) throw new Error('채집지 엔티티가 안 보임');
    check('채집지 엔티티', node.m === 'herb_ssuk' && node.up === 1);
    const before = A.count('ssuk');
    let m = A.mark();
    A.send({ t: 'gather', id: node.id });
    const st = await A.waitFor((g) => g.t === 'gather', m, 2000, 'gather start');
    check('채집 시작', st.s === 'start' && st.id === node.id && st.dur === 2.0, JSON.stringify(st));
    const done = await A.waitFor((g) => g.t === 'gather' && g.s !== 'start', m, 5000, 'gather done');
    await sleep(150);
    check('채집 완료 + 아이템', done.s === 'done' && A.count('ssuk') > before, JSON.stringify(done));
    check('채집지 고갈 통지', A.log.slice(m).some((g) => g.t === 'node' && g.id === node.id && g.up === 0));
    check('채집 경험치', A.life.gather.xp > 0 || A.life.gather.lv > 1);
    m = A.mark();
    A.send({ t: 'gather', id: node.id });
    const again = await A.waitFor((g) => g.t === 'gather', m, 2000, '고갈된 채집지 응답');
    check('고갈된 채집지 거부', again.s === 'cancel');
    // 이동하면 취소
    const other = generateNodes().filter((n) => n.type === 'herb_ssuk' && n !== target)[3];
    await A.tp(other.x + 1.0, other.z);
    A.cmd('/kill 20');
    await sleep(300);
    const node2 = A.nearest((e) => e.k === 'n' && Math.hypot(e.x - other.x, e.z - other.z) < 0.2);
    m = A.mark();
    A.send({ t: 'gather', id: node2.id });
    await A.waitFor((g) => g.t === 'gather' && g.s === 'start', m, 2000, 'gather start 2');
    A.mv(A.me.x + 0.5, A.me.z + 1.2, 0, 1);
    const cancel = await A.waitFor((g) => g.t === 'gather' && g.s !== 'start', m, 2000, '이동 취소');
    check('이동하면 채집 취소', cancel.s === 'cancel');
  });

  // ---------------------------------------------------- 낚시
  await step('생활: 낚시', async () => {
    const n = NPC_BY_ID.fisher_lake;
    let spot = null;
    for (let i = 0; i < 40 && !spot; i++) {
      const x = n.x + (i % 8) - 3, z = n.z + Math.floor(i / 8) - 4;
      if (walkable(x, z) && fishingSpotAt(x, z)) spot = { x, z };
    }
    if (!spot) throw new Error('낚시터를 찾지 못함');
    let m = A.mark();
    A.send({ t: 'fish' });   // 아직 물가가 아님
    const no = await A.waitFor((g) => g.t === 'fish', m, 2000, 'fish fail');
    check('물가가 아니면 낚시 불가', no.s === 'fail');
    await A.tp(spot.x, spot.z);
    A.cmd('/give bait 3');
    await sleep(150);
    m = A.mark();
    A.send({ t: 'fish' });
    const cast = await A.waitFor((g) => g.t === 'fish', m, 2000, 'fish cast');
    check('낚시 시작', cast.s === 'cast' && cast.spot === fishingSpotAt(spot.x, spot.z), JSON.stringify(cast));
    const bite = await A.waitFor((g) => g.t === 'fish' && g.s !== 'cast', m, 9000, 'fish bite');
    check('입질', bite.s === 'bite' && bite.win > 0, JSON.stringify(bite));
    const m2 = A.mark();
    A.send({ t: 'fishReel' });
    const res = await A.waitFor((g) => g.t === 'fish', m2, 2000, 'fish catch');
    await sleep(150);
    check('낚시 성공 + 물고기', res.s === 'catch' && ITEMS[res.item]?.type === 'fish' && A.count(res.item) >= 1, JSON.stringify(res));
    check('떡밥 소모 + 낚시 경험치', A.count('bait') === 2 && (A.life.fish.xp > 0 || A.life.fish.lv > 1));
    m = A.mark();
    A.send({ t: 'fish' });
    await A.waitFor((g) => g.t === 'fish' && g.s === 'cast', m, 2000, 'fish cast 2');
    A.send({ t: 'fishReel' });
    const early = await A.waitFor((g) => g.t === 'fish' && g.s !== 'cast', m, 2000, '성급한 릴');
    check('입질 전에 당기면 실패', early.s === 'fail');
  });

  // ---------------------------------------------------- 상점
  await step('상점: 구매/판매', async () => {
    await A.tpNpc('merchant_beomgol');
    const g0 = A.me.gold, p0 = A.count('pot_hp1');
    let m = A.mark();
    A.send({ t: 'buy', npc: 'merchant_beomgol', item: 'pot_hp1', n: 2 });
    await A.waitFor((g) => g.t === 'inv', m, 2000, 'inv');
    await sleep(100);
    check('구매: 돈 차감 + 아이템', A.me.gold === g0 - ITEMS.pot_hp1.buy * 2 && A.count('pot_hp1') === p0 + 2);
    A.send({ t: 'buy', npc: 'merchant_beomgol', item: 'w_sword_5', n: 1 });   // 이 상점에 없는 물건
    A.send({ t: 'buy', npc: 'merchant_beomgol', item: 'pot_hp3', n: 99 });    // 돈 부족
    await sleep(250);
    check('구매 거부: 취급 안 함/돈 부족', A.count('w_sword_5') === 0 && A.count('pot_hp3') === 0);
    const g1 = A.me.gold;
    m = A.mark();
    A.send({ t: 'sell', npc: 'merchant_beomgol', slot: A.slotOf('pot_hp1'), n: 1 });
    await A.waitFor((g) => g.t === 'inv', m, 2000, 'inv');
    await sleep(100);
    check('판매: 돈 증가 + 아이템 감소', A.me.gold === g1 + ITEMS.pot_hp1.value && A.count('pot_hp1') === p0 + 1);
  });

  // ---------------------------------------------------- 소모품/장비
  await step('가방: 물약 사용, 장비 착용/해제, 칸 이동', async () => {
    let m = A.mark();
    const p0 = A.count('pot_hp1');
    A.send({ t: 'use', slot: A.slotOf('pot_hp1') });
    const cd = await A.waitFor((g) => g.t === 'cd' && g.k === 'potion', m, 2000, 'potion cd');
    await sleep(150);
    check('물약 사용 + 공용 재사용 시간', A.count('pot_hp1') === p0 - 1 && cd.until > Date.now() + 2000);
    A.send({ t: 'use', slot: A.slotOf('pot_hp1') });
    await sleep(200);
    check('재사용 대기 중에는 사용 불가', A.count('pot_hp1') === p0 - 1);
    const def0 = A.me.def, body0 = A.count('a_body_1'), invBefore = A.inv.slice();
    m = A.mark();
    A.send({ t: 'unequip', eslot: 'body' });
    await A.waitFor((g) => g.t === 'eq', m, 2000, 'eq');
    await sleep(100);
    const bodySlot = A.inv.findIndex((it, i) => it && it.id === 'a_body_1' && !invBefore[i]);
    check('장비 해제', A.eq.body === null && A.count('a_body_1') === body0 + 1 && bodySlot >= 0 && A.me.def < def0, `def ${def0} → ${A.me.def}`);
    m = A.mark();
    A.send({ t: 'equip', slot: bodySlot });
    await A.waitFor((g) => g.t === 'eq', m, 2000, 'eq');
    await sleep(100);
    check('장비 착용', A.eq.body?.id === 'a_body_1' && A.count('a_body_1') === body0 && A.me.def === def0, `def ${def0} → ${A.me.def}`);
    A.cmd('/give w_bow_1');
    A.cmd('/give w_sword_5');
    await sleep(200);
    A.send({ t: 'equip', slot: A.slotOf('w_bow_1') });
    A.send({ t: 'equip', slot: A.slotOf('w_sword_5') });
    await sleep(250);
    check('착용 거부: 다른 직업 무기/레벨 부족', A.eq.weapon?.id === 'w_sword_1');
    const from = A.slotOf('w_bow_1');
    m = A.mark();
    A.send({ t: 'move', from, to: INV_SIZE - 1 });
    await A.waitFor((g) => g.t === 'inv', m, 2000, 'inv');
    check('칸 이동', A.inv[INV_SIZE - 1]?.id === 'w_bow_1' && A.inv[from] === null);
    m = A.mark();
    A.send({ t: 'drop', slot: INV_SIZE - 1 });
    await A.waitFor((g) => g.t === 'inv', m, 2000, 'inv');
    check('버리기', A.inv[INV_SIZE - 1] === null);
    A.send({ t: 'drop', slot: A.slotOf('w_sword_5') });
  });

  // ---------------------------------------------------- 제작
  await step('제작: 요리와 대장간', async () => {
    A.cmd('/give ssuk 4');
    await A.tpNpc('tavern_beomgol');
    const p0 = A.count('pot_hp1'), s0 = A.count('ssuk');
    let m = A.mark();
    A.send({ t: 'craft', npc: 'tavern_beomgol', recipe: 'r_pot_hp1', n: 2 });
    const ok = await A.waitFor((g) => g.t === 'craftOk', m, 2000, 'craftOk');
    await sleep(150);
    check('요리: 재료 소모 + 결과물', ok.recipe === 'r_pot_hp1' && ok.n === 2 && ok.item === 'pot_hp1' && A.count('pot_hp1') === p0 + 4 && A.count('ssuk') === s0 - 4);
    check('요리 경험치', A.life.cook.xp > 0 || A.life.cook.lv > 1);
    A.send({ t: 'craft', npc: 'tavern_beomgol', recipe: 'r_iron_ingot', n: 1 });   // 주모는 대장간 일이 아님
    A.send({ t: 'craft', npc: 'tavern_beomgol', recipe: 'r_food_ssuk', n: 20 });   // 재료 부족
    await sleep(250);
    check('제작 거부: 맞지 않는 NPC/재료 부족', A.count('iron_ingot') === 0 && A.count('food_ssuk') === 0 && A.count('ssuk') === s0 - 4);
    // 태그 재료(아무 물고기) + 퀘스트 진행
    A.send({ t: 'qAccept', id: 'l3' });
    A.cmd('/lv 3');
    await sleep(200);
    A.send({ t: 'qAccept', id: 'l3' });
    A.cmd('/give carp 1');
    A.cmd('/give crucian 1');
    await sleep(200);
    // 낚시 단계에서 잡은 물고기가 남아 있을 수 있으므로 개수 변화로 확인한다(붕어가 가장 싸다)
    const fish0 = { food: A.count('food_fish'), crucian: A.count('crucian'), carp: A.count('carp') };
    m = A.mark();
    A.send({ t: 'craft', npc: 'tavern_beomgol', recipe: 'r_food_fish', n: 1 });
    await A.waitFor((g) => g.t === 'craftOk', m, 2000, 'craftOk fish');
    await sleep(150);
    check('태그 재료는 값싼 것부터', A.count('food_fish') === fish0.food + 1 && A.count('crucian') === fish0.crucian - 1 && A.count('carp') === fish0.carp,
      `${JSON.stringify(fish0)} → 붕어 ${A.count('crucian')}, 잉어 ${A.count('carp')}`);
    check('제작 퀘스트 진행', A.q.active.l3?.[0] === 1, JSON.stringify(A.q.active));
    A.cmd('/give iron_ore 6');
    await A.tpNpc('smith_beomgol');
    const ore0 = A.count('iron_ore'), ingot0 = A.count('iron_ingot');
    const oreNeed = RECIPE_BY_ID.r_iron_ingot.in.find((i) => i.id === 'iron_ore').n * 2;
    m = A.mark();
    A.send({ t: 'craft', npc: 'smith_beomgol', recipe: 'r_iron_ingot', n: 2 });
    await A.waitFor((g) => g.t === 'craftOk', m, 2000, 'craftOk ingot');
    await sleep(150);
    check('대장간 제작', ore0 >= 6 && A.count('iron_ingot') === ingot0 + 2 * RECIPE_BY_ID.r_iron_ingot.out.n && A.count('iron_ore') === ore0 - oreNeed,
      `광석 ${ore0} → ${A.count('iron_ore')}, 주괴 ${ingot0} → ${A.count('iron_ingot')}`);
  });

  // ---------------------------------------------------- 강화
  await step('강화', async () => {
    A.cmd('/give stone_w 3');
    A.cmd('/gold 3000');
    await A.tpNpc('smith_beomgol');
    for (let i = 0; i < 5 && A.slotOf('stone_a') >= 0; i++) { A.send({ t: 'drop', slot: A.slotOf('stone_a') }); await sleep(120); }
    const atk0 = A.me.atk, g0 = A.me.gold, sw0 = A.count('stone_w');
    const m = A.mark();
    A.send({ t: 'enhance', npc: 'smith_beomgol', where: 'eq', slot: 'weapon' });
    const e = await A.waitFor((g) => g.t === 'enh', m, 2000, 'enh');
    await sleep(200);
    check('강화 성공(+0 → +1 은 100%)', e.ok === true && e.e === 1 && e.where === 'eq' && e.slot === 'weapon' && A.eq.weapon.e === 1);
    check('강화: 재료/돈 소모, 공격력 상승', sw0 >= 3 && A.count('stone_w') === sw0 - 1 && A.me.gold === g0 - 40 && A.me.atk > atk0, `atk ${atk0} → ${A.me.atk}`);
    A.send({ t: 'enhance', npc: 'smith_beomgol', where: 'eq', slot: 'body' });   // 방어구 영석 없음
    await sleep(200);
    check('강화 거부: 영석 없음', (A.eq.body.e || 0) === 0);
  });

  // ---------------------------------------------------- 무역
  await step('무역: 범골에서 사서 나루에 판다', async () => {
    await A.tpNpc('trader_beomgol');
    let m = A.mark();
    A.send({ t: 'tradeInfo', npc: 'trader_beomgol' });
    const mk = await A.waitFor((g) => g.t === 'market', m, 2000, 'market');
    const hanji = mk.goods.find((g) => g.id === 'tg_hanji'), salt = mk.goods.find((g) => g.id === 'tg_salt');
    check('시세: 원산지만 구매가/재고', mk.town === 'beomgol' && mk.goods.length === 6 && hanji.buy === 120 && hanji.stock === 15 && salt.buy === null && salt.stock === null && salt.sell > 140);
    const g0 = A.me.gold;
    m = A.mark();
    A.send({ t: 'tradeBuy', npc: 'trader_beomgol', item: 'tg_hanji', n: 3 });
    const mk2 = await A.waitFor((g) => g.t === 'market', m, 2000, 'market after buy');
    await sleep(100);
    check('무역품 구매 + 재고 감소', A.me.gold === g0 - 360 && A.count('tg_hanji') === 3 && mk2.goods.find((g) => g.id === 'tg_hanji').stock === 12);
    A.send({ t: 'tradeBuy', npc: 'trader_beomgol', item: 'tg_salt', n: 1 });
    await sleep(200);
    check('구매 거부: 원산지가 아님', A.count('tg_salt') === 0);
    A.send({ t: 'qAccept', id: 'l6' });
    await sleep(150);
    await A.tpNpc('trader_naru');
    m = A.mark();
    A.send({ t: 'tradeInfo', npc: 'trader_naru' });
    const mk3 = await A.waitFor((g) => g.t === 'market' && g.town === 'naru', m, 2000, 'market naru');
    const price = mk3.goods.find((g) => g.id === 'tg_hanji').sell;
    check('먼 마을 시세가 더 높다', price > 120 * 1.3, 'sell ' + price);
    const g1 = A.me.gold;
    m = A.mark();
    A.send({ t: 'tradeSell', npc: 'trader_naru', slot: A.slotOf('tg_hanji'), n: 3 });
    const mk4 = await A.waitFor((g) => g.t === 'market', m, 2000, 'market after sell');
    await sleep(150);
    const earned = A.me.gold - g1;
    check('무역 판매: 이익', A.count('tg_hanji') === 0 && earned > 360 && earned <= price * 3, 'earned ' + earned);
    check('많이 팔면 시세 하락', mk4.goods.find((g) => g.id === 'tg_hanji').sell < price);
    check('무역 경험치 + 퀘스트 진행', (A.life.trade.xp > 0 || A.life.trade.lv > 1) && A.q.active.l6?.[0] === 3, JSON.stringify(A.q.active));
  });

  // ---------------------------------------------------- 결투
  await step('결투: 신청 → 수락 → 피해 → 종료', async () => {
    await B.tp(A.me.x + 1.5, A.me.z);
    B.cmd('/lv 1');
    await A.waitFor((g) => g.t === 'enter' && g.e.some((e) => e.id === B.me.id), A.mark() - 40, 3000, 'B enter');
    // 결투 전에는 서로 때릴 수 없다
    let m = B.mark();
    A.send({ t: 'cast', k: 'b0', x: A.me.x, z: A.me.z, r: Math.atan2(B.me.x - A.me.x, B.me.z - A.me.z) });
    await sleep(450);
    check('결투 전에는 피해 없음', !B.log.slice(m).some((g) => g.t === 'hit' && g.g === B.me.id));
    m = B.mark();
    A.send({ t: 'duelReq', id: B.me.id });
    const req = await B.waitFor((g) => g.t === 'duel', m, 2000, 'duel req');
    check('결투 신청 도착', req.s === 'req' && req.id === A.me.id && req.n === '검객봇');
    const ma = A.mark();
    const mb0 = B.mark();
    B.send({ t: 'duelAns', id: A.me.id, ok: true });
    const st = await A.waitFor((g) => g.t === 'duel' && g.s === 'start', ma, 2000, 'duel start');
    const stB = await B.waitFor((g) => g.t === 'duel' && g.s === 'start', mb0, 2000, 'duel start (B)');
    check('결투 시작 통지', st.a === A.me.id && st.b === B.me.id && st.at > Date.now() + 2000 && stB.at === st.at,
      `at-now=${st.at - Date.now()}`);
    // 카운트다운 중에는 피해 없음
    m = B.mark();
    const r = Math.atan2(B.me.x - A.me.x, B.me.z - A.me.z);
    A.send({ t: 'cast', k: 'b0', x: A.me.x, z: A.me.z, r });
    await sleep(500);
    check('카운트다운 중에는 피해 없음', !B.log.slice(m).some((g) => g.t === 'hit' && g.g === B.me.id));
    await sleep(Math.max(0, st.at - Date.now()) + 150);
    m = B.mark();
    A.send({ t: 'cast', k: 'b0', x: A.me.x, z: A.me.z, r });
    const hit = await B.waitFor((g) => g.t === 'hit' && g.g === B.me.id && g.s === A.me.id, m, 2000, '결투 hit');
    check('결투 중 피해', hit.d >= 1 && hit.hp < B.me.mhp && hit.hp >= 1);
    const mb = B.mark();
    B.send({ t: 'duelQuit' });
    const end = await A.waitFor((g) => g.t === 'duel' && g.s === 'end', ma, 2000, 'duel end');
    await B.waitFor((g) => g.t === 'duel' && g.s === 'end', mb, 2000, 'duel end (B)');
    await sleep(200);
    check('결투 종료: 승패/사유', end.win === A.me.id && end.lose === B.me.id && end.why === 'quit');
    check('결투 후 체력 복구', B.me.hp === B.me.mhp, `${B.me.hp}/${B.me.mhp}`);
    // 거절
    await sleep(2900);
    const m3 = A.mark();
    A.send({ t: 'duelReq', id: B.me.id });
    await B.waitFor((g) => g.t === 'duel' && g.s === 'req', mb, 2000, 'duel req 2');
    B.send({ t: 'duelAns', id: A.me.id, ok: false });
    const dec = await A.waitFor((g) => g.t === 'duel' && g.s === 'decline', m3, 2000, 'duel decline');
    check('결투 거절 통지', dec.id === B.me.id);
  });

  // ---------------------------------------------------- 채팅
  await step('채팅', async () => {
    const m = B.mark();
    A.send({ t: 'chat', text: '  안녕하세요! ' + 'ㅋ'.repeat(200) });
    const c = await B.waitFor((g) => g.t === 'chat', m, 2000, 'chat');
    check('채팅 전달(다듬기 + 길이 제한)', c.id === A.me.id && c.n === '검객봇' && c.text.startsWith('안녕하세요!') && c.text.length === 80);
  });

  // ---------------------------------------------------- 이상한 입력
  await step('견고성: 잘못된 메시지에도 죽지 않는다', async () => {
    const junk = ['not json', '[]', '{"t":5}', '{"t":"cast"}', '{"t":"mv","x":"a","z":null,"r":{}}', '{"t":"equip","slot":99999}', '{"t":"equip","slot":-1}',
      '{"t":"use","slot":1.5}', '{"t":"constructor"}', '{"t":"__proto__"}', '{"t":"buy","npc":"__proto__","item":"toString","n":1}', '{"t":"sell","npc":"merchant_naru","slot":"0"}',
      '{"t":"craft","npc":"x","recipe":"constructor"}', '{"t":"enhance","npc":"smith_naru","where":"eq","slot":"__proto__"}', '{"t":"gather","id":-5}', '{"t":"duelReq","id":"x"}',
      '{"t":"qTurnIn","id":"toString"}', '{"t":"qAccept","id":null}', '{"t":"move","from":0,"to":40}', '{"t":"drop","slot":0,"n":-3}', '{"t":"tradeSell","npc":"trader_naru","slot":0,"n":1e9}',
      '{"t":"cast","k":"b9","r":0}', '{"t":"cast","k":"b0","r":1e400}', '{"t":"dodge","r":"x"}', '{"t":"chat","text":123}', '{"t":"mv","x":1e308,"z":1e308,"r":0}'];
    for (const j of junk) A.send(j);
    A.ws.send(Buffer.from([1, 2, 3, 4]));
    await sleep(200);
    const m = A.mark();
    A.send({ t: 'ping', c: 12345 });
    const pong = await A.waitFor((g) => g.t === 'pong', m, 2000, 'pong');
    check('잘못된 입력 뒤에도 응답(pong)', pong.c === 12345 && Math.abs(pong.now - Date.now()) < 3000);
    check('가방이 망가지지 않음', A.inv.length === INV_SIZE && A.inv.every((it) => it === null || (ITEMS[it.id] && (it.n === undefined || (Number.isInteger(it.n) && it.n > 0)))));
  });

  // ---------------------------------------------------- 사망/부활
  await step('사망과 부활', async () => {
    A.cmd('/lv 1');
    const sp = SPAWNS.find((s) => s.m === 'shadowtiger');
    await A.tp(sp.x, sp.z);
    const tiger = A.nearest((e) => e.k === 'm' && e.m === 'shadowtiger' && !e.dead);
    if (!tiger) throw new Error('먹범이 안 보임');
    const m = A.mark();
    await A.tp(tiger.x + 1.5, tiger.z);
    await A.waitFor((g) => g.t === 'die' && g.id === A.me.id, m, 25000, '내 사망(die)');
    await sleep(100);
    check('사망: 체력 0 + 상태', A.me.dead === true && A.me.hp === 0 && A.log.slice(m).some((g) => g.t === 'st' && g.id === A.me.id && (g.st & 1)));
    const m2 = A.mark();
    A.send({ t: 'respawn' });   // 아직 대기 시간
    A.send({ t: 'cast', k: 'b0', x: A.me.x, z: A.me.z, r: 0 });
    A.send({ t: 'mv', x: A.me.x + 1, z: A.me.z, r: 0, m: 1 });
    await sleep(400);
    check('대기 시간 전에는 부활 불가, 죽으면 행동 불가', !A.log.slice(m2).some((g) => g.t === 'revive' || g.t === 'castNo'));
    await sleep(DEATH.respawnDelay * 1000 - 300);
    A.send({ t: 'respawn' });
    const rv = await A.waitFor((g) => g.t === 'revive' && g.id === A.me.id, m2, 3000, 'revive');
    await sleep(200);
    const t = TOWN_BY_ID.sanchae;
    check('부활: 가장 가까운 마을(구름재 산채), 체력 절반', Math.hypot(rv.x - t.x, rv.z - t.z) < 10 && rv.hp === Math.ceil(A.me.mhp * 0.5) && A.me.dead === false && Math.hypot(A.me.x - t.x, A.me.z - t.z) < 10, JSON.stringify(rv));
  });

  // ---------------------------------------------------- 저장/재접속
  await step('저장: 재접속 후 상태 유지', async () => {
    await A.tpNpc('chief_sanchae');
    const snap = { lv: A.me.lv, gold: A.me.gold, x: A.me.x, z: A.me.z, pots: A.count('pot_hp1'), ingots: A.count('iron_ingot'), cookXp: A.life.cook.xp, tradeXp: A.life.trade.xp };
    A.close();
    await sleep(400);
    A = new Bot('A');
    const w = await A.connect(T.a, C.a.id);
    const c = w.char;
    check('재접속: 레벨/돈/위치', c.lv === snap.lv && c.gold === snap.gold && Math.hypot(c.x - snap.x, c.z - snap.z) < 0.1, `${c.lv}/${snap.lv} ${c.gold}/${snap.gold}`);
    check('재접속: 가방/장비 강화', A.count('pot_hp1') === snap.pots && A.count('iron_ingot') === snap.ingots && c.eq.weapon.e === 1);
    check('재접속: 퀘스트/생활 기술', c.q.done.includes('m1') && c.q.active.l6?.[0] === 3 && c.life.cook.xp === snap.cookXp && c.life.trade.xp === snap.tradeXp);
    const r = await api('GET', '/api/characters', undefined, T.a);
    check('캐릭터 목록의 레벨 갱신', r.data.characters.find((x) => x.id === C.a.id)?.level === snap.lv);
  });

  await step('중복 접속: 이전 연결을 끊는다', async () => {
    const A2 = new Bot('A2');
    const w = await A2.connect(T.a, C.a.id);
    await sleep(300);
    check('이전 연결에 fatal err + 종료', typeof A.fatal === 'string' && A.closed === true);
    check('새 연결은 정상 입장', w.char.name === '검객봇');
    A = A2;
  });

  // ---------------------------------------------------- 정적 파일
  await step('정적 파일/기타 HTTP', async () => {
    let res = await fetch(BASE + '/');
    const html = await res.text();
    check('GET / (빌드 유무에 따라 200 또는 안내 503)', (res.status === 200 || res.status === 503) && html.includes('호랑이언덕'));
    res = await fetch(BASE + '/..%2f..%2fpackage.json');
    const body = await res.text();
    check('경로 탈출 차단', !body.includes('"tiger-hill"'));
    res = await fetch(BASE + '/api/nope');
    check('없는 API → 404 JSON', res.status === 404 && (await res.json()).ok === false);
    const st = await api('GET', '/api/status');
    check('상태 API', st.data.ok === true && st.data.online === 2);
  });

  A.close(); B.close();
  await sleep(300);
  check('서버 오류 로그 없음', serverErrors.length === 0, serverErrors.join(' | ').slice(0, 300));
  check('서버 프로세스 생존', !srv.child.exited);
}

// ================================================================= 부하(소크) 테스트
async function runSoak(srv, seconds = 30) {
  const classes = ['swordsman', 'archer', 'mage', 'assassin'];
  const zones = [SPAWNS[0], SPAWNS[2], SPAWNS[3], SPAWNS[0]];
  const bots = [];
  for (let i = 0; i < 4; i++) {
    const reg = await api('POST', '/api/register', { username: 'soak_' + i, password: 'secret12' });
    const ch = await api('POST', '/api/characters', { name: '소크' + i, classId: classes[i] }, reg.data.token);
    const b = new Bot('S' + i);
    await b.connect(reg.data.token, ch.data.character.id);
    b.cmd('/lv 12');
    b.kills = 0;
    bots.push(b);
  }
  const end = Date.now() + seconds * 1000;
  await Promise.all(bots.map(async (b, i) => {
    const zone = zones[i];
    const cls = CLASSES[b.me.classId];
    await b.tp(zone.x, zone.z);
    let step = 0;
    while (Date.now() < end) {
      if (b.me.dead) { await sleep(DEATH.respawnDelay * 1000 + 100); b.send({ t: 'respawn' }); await sleep(500); await b.tp(zone.x, zone.z); continue; }
      if (b.me.hp < b.me.mhp * 0.4 && b.slotOf('pot_hp1') >= 0) b.send({ t: 'use', slot: b.slotOf('pot_hp1') });
      const m = b.nearest((e) => e.k === 'm' && !e.dead);
      if (!m) { await b.tp(zone.x + Math.random() * 20 - 10, zone.z + Math.random() * 20 - 10); continue; }
      const want = Math.min(cls.range * 0.7, 9);
      const d = Math.hypot(m.x - b.me.x, m.z - b.me.z);
      if (d > want + 1) {
        // 실제로 걸어서 접근(이동 예산 검증 겸)
        const ang = Math.atan2(m.x - b.me.x, m.z - b.me.z);
        const stepLen = Math.min(d - want, 0.5);
        const nx = b.me.x + Math.sin(ang) * stepLen, nz = b.me.z + Math.cos(ang) * stepLen;
        if (walkable(nx, nz)) b.mv(nx, nz, ang, 1); else await b.tp(m.x + 1, m.z);
        await sleep(80);
        continue;
      }
      const r = Math.atan2(m.x - b.me.x, m.z - b.me.z);
      const roll = Math.random();
      if (roll < 0.08) { b.send({ t: 'dodge', x: b.me.x, z: b.me.z, r: r + Math.PI }); await sleep(380); continue; }
      if (roll < 0.4) {
        const k = cls.skills[Math.floor(Math.random() * cls.skills.length)];
        const a = SKILLS[k];
        const before = m.id;
        b.send({ t: 'cast', k, x: b.me.x, z: b.me.z, r, d: Math.min(d, a.aimMax || 0) });
        // 돌진 기술은 서버가 허용하는 만큼 따라 움직인다
        if (a.move && !a.move.blink) {
          const nx = b.me.x + Math.sin(r) * a.move.dist, nz = b.me.z + Math.cos(r) * a.move.dist;
          await sleep(a.move.t1 * 1000);
          if (walkable(nx, nz)) b.mv(nx, nz, r, 0);
        }
        await sleep(a.cancel * 1000 + 40);
        if (b.ents.get(before)?.dead) b.kills++;
        continue;
      }
      const a = cls.basic[step];
      b.send({ t: 'cast', k: 'b' + step, x: b.me.x, z: b.me.z, r });
      await sleep(a.cancel * 1000 + 40);
      step = (step + 1) % cls.basic.length;
    }
  }));
  for (const b of bots) {
    const kills = b.log.filter((g) => g.t === 'loot' && g.xp > 0).length;
    const corrections = b.log.filter((g) => g.t === 'pos').length;
    console.log(`  ${b.label} ${CLASSES[b.me.classId].name}: 처치 ${kills}, 레벨 ${b.me.lv}, 사망 ${b.log.filter((g) => g.t === 'die' && g.id === b.me.id).length}, 받은 메시지 ${(b.base || 0) + b.log.length}, 위치 보정 ${corrections}`);
    check(`소크 ${b.label}: 사냥 성공`, kills > 0);
    check(`소크 ${b.label}: 연결 유지`, !b.closed);
    b.close();
  }
  await sleep(300);
  check('소크: 서버 오류 로그 없음', serverErrors.length === 0, serverErrors.join(' | ').slice(0, 300));
  check('소크: 서버 프로세스 생존', !srv.child.exited);
}

// ================================================================= 실행
const t0 = Date.now();
const srv = await startServer();
BASE = srv.base;
let crashed = null;
try {
  if (SOAK) await runSoak(srv, Number(process.argv[process.argv.indexOf('soak') + 1]) || 30);
  else await runTests(srv);
} catch (e) {
  crashed = e;
  console.error('테스트 중단:', e);
}
await stopServer(srv);
console.log(`\n${failed === 0 && !crashed ? '전체 통과' : '실패 있음'}: PASS ${passed}, FAIL ${failed}  (${((Date.now() - t0) / 1000).toFixed(1)}초)`);
if (failures.length) console.log('실패 목록:\n  - ' + failures.join('\n  - '));
process.exit(failed === 0 && !crashed ? 0 : 1);

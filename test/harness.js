// 통합 테스트 공용 도구: 서버 띄우기, HTTP 요청, 봇 클라이언트
import { spawn } from 'node:child_process';
import net from 'node:net';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';
import { NPC_BY_ID } from '../shared/world.js';
import { WS_PATH } from '../shared/protocol.js';

const QUIET = process.argv.includes('-q');

// ---------------------------------------------------------------- 결과 집계
export const result = { passed: 0, failed: 0, failures: [] };
export const VERBOSE = process.argv.includes('-v');
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export function check(name, cond, detail = '') {
  if (cond) { result.passed++; if (!QUIET) console.log(`PASS  ${name}`); }
  else { result.failed++; result.failures.push(name); console.log(`FAIL  ${name}${detail ? '  — ' + detail : ''}`); }
  return !!cond;
}
export async function step(name, fn) {
  try { await fn(); } catch (e) { check(name, false, e.message); if (VERBOSE) console.error(e); }
}

// ---------------------------------------------------------------- 서버 실행
export function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); });
    s.on('error', reject);
  });
}

export const serverErrors = [];
// env: 추가 환경 변수. dataDir 를 주면 그 자료로 다시 켠다
export async function startServer(env = {}, dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tigerhill-test-'))) {
  const port = await freePort();
  const child = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server/index.js'], {
    cwd: ROOT, env: { ...process.env, PORT: String(port), DATA_DIR: dataDir, DEV_CHEATS: '1', QUIET_WORLD: '1', ...env }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  let ready;
  const started = new Promise((resolve, reject) => { ready = resolve; setTimeout(() => reject(new Error('서버가 10초 안에 뜨지 않았습니다')), 10000); });
  child.stdout.on('data', (d) => { const s = d.toString(); if (VERBOSE) process.stdout.write('[srv] ' + s); if (s.includes('listening')) ready(); });
  child.stderr.on('data', (d) => { const s = d.toString(); serverErrors.push(s); process.stderr.write('[srv:err] ' + s); });
  child.on('exit', (code) => { child.exited = true; child.code = code; });
  await started;
  BASE = `http://127.0.0.1:${port}`;
  return { child, port, dataDir, base: BASE };
}

export async function stopServer(srv, keep = false) {
  if (!srv.child.exited) {
    srv.child.kill('SIGTERM');
    for (let i = 0; i < 200 && !srv.child.exited; i++) await sleep(50);
    if (!srv.child.exited) srv.child.kill('SIGKILL');
  }
  if (!keep) try { fs.rmSync(srv.dataDir, { recursive: true, force: true }); } catch { /* 무시 */ }
}

// ---------------------------------------------------------------- HTTP
let BASE = '';
export async function api(method, p, body, token, extra = {}) {
  const headers = { ...extra };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = 'Bearer ' + token;
  const res = await fetch(BASE + p, { method, headers, body: body !== undefined ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined });
  let data = null;
  try { data = await res.json(); } catch { /* JSON 아님 */ }
  return { status: res.status, data: data || {} };
}

// ---------------------------------------------------------------- 봇
export class Bot {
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
        if (msg.t === 'err' && !this.me) { clearTimeout(timer); reject(Object.assign(new Error(msg.msg), { code: msg.code })); }
      });
      ws.on('close', (code) => { this.closed = true; this.closeCode = code; });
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
      case 'daily': this.me.daily = msg.daily; this.me.att = msg.att; break;
      case 'party': this.party = msg.s === 'set' ? msg : msg.s === 'none' ? null : this.party; break;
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

// 가입하고 캐릭터를 만들어 접속까지
export async function join(username, name, classId = 'swordsman') {
  const reg = await api('POST', '/api/register', { username, password: 'secret12', agree: true });
  if (!reg.data.token) throw new Error('가입 실패: ' + reg.data.error);
  const ch = await api('POST', '/api/characters', { name, classId }, reg.data.token);
  if (!ch.data.character) throw new Error('캐릭터 실패: ' + ch.data.error);
  const b = new Bot(name);
  b.token = reg.data.token; b.recovery = reg.data.recovery; b.charId = ch.data.character.id; b.name = name;
  await b.connect(b.token, b.charId);
  return b;
}

// 묶음 하나를 실행하고 결과를 출력한 뒤 끝낸다
export async function runSuite(title, fn, env) {
  const t0 = Date.now();
  let crashed = null, srv = null;
  try { srv = await startServer(env); await fn(srv); } catch (e) { crashed = e; console.error('테스트 중단:', e); }
  if (srv) await stopServer(srv);
  const ok = result.failed === 0 && !crashed;
  console.log(`${ok ? '전체 통과' : '실패 있음'} [${title}]: PASS ${result.passed}, FAIL ${result.failed}  (${((Date.now() - t0) / 1000).toFixed(1)}초)`);
  if (result.failures.length) console.log('실패 목록:\n  - ' + result.failures.join('\n  - '));
  process.exit(ok ? 0 : 1);
}

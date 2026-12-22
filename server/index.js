// 호랑이언덕 게임 서버 진입점: HTTP(API + 정적 파일) + WebSocket(/ws) + 게임 월드
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { WebSocketServer } from 'ws';
import { loadConfig } from './config.js';
import { log } from './log.js';
import { openDb, tokenHash } from './db/index.js';
import { SaveQueue } from './db/saves.js';
import { RateLimiter } from './ratelimit.js';
import { createMetrics } from './metrics.js';
import { createHttpHandler, makeClientIp, banText } from './http.js';
import { World } from './game/world.js';
import { BadSave } from './game/player.js';
import { handleMessage } from './game/handlers.js';
import { togetherFlush } from './game/together.js';
import { WS_PATH } from '../shared/protocol.js';

const MSG_RATE = 60;     // 연결당 초당 허용 메시지
const MSG_BURST = 150;

async function main() {
  const config = loadConfig();
  const db = await openDb({ dataDir: config.dataDir, databaseUrl: config.databaseUrl, dbPoolMax: config.dbPoolMax, log });
  await db.clean();
  const metrics = createMetrics();
  let world;
  const saves = new SaveQueue(db, {
    log,
    // 저장이 거부됨 = 캐릭터가 지워졌거나 다른 서버(배포 교체)로 옮겨 갔다. 여기 남은 접속은 끊는다
    onLost: (charId, rev) => {
      for (const p of world.players.values()) if (p.charId === charId && p.rev === rev) { world.kick(p, '다른 곳에서 접속하여 연결이 종료되었습니다.', 'dup'); return; }
    },
  });
  const limiter = new RateLimiter();
  world = new World({ db, saves, log, metrics, limiter, cheats: config.cheats, quiet: config.quietWorld });
  world.restore(await db.kvGet('world'));
  metrics.world = world;
  metrics.saves = saves;

  const clientIp = makeClientIp(config);
  const server = http.createServer(createHttpHandler({ db, saves, world, config, limiter, log, clientIp, metrics }));
  server.requestTimeout = 20000;
  server.headersTimeout = 15000;
  server.keepAliveTimeout = 65000;   // 앞단 프록시(보통 60초)보다 길게

  // ------------------------------------------------------------ WebSocket
  const wss = new WebSocketServer({ noServer: true, maxPayload: 4096 });
  metrics.sockets = () => wss.clients.size;
  const perIp = new Map();
  let closing = false;

  server.on('upgrade', (req, socket, head) => {
    socket.on('error', () => socket.destroy());
    const refuse = (status) => { socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`); };
    let pathname = '';
    try { pathname = new URL(req.url, 'http://localhost').pathname; } catch { /* 아래에서 거부 */ }
    if (pathname !== WS_PATH) return refuse('404 Not Found');
    if (closing) return refuse('503 Service Unavailable');
    if (config.allowedOrigins.size && req.headers.origin && !config.allowedOrigins.has(req.headers.origin)) return refuse('403 Forbidden');
    const ip = clientIp(req);
    // 동시에 여는 수와, 끊었다 다시 여는 횟수를 함께 막는다
    if ((perIp.get(ip) || 0) >= config.maxConnPerIp || limiter.hit('ws|' + ip, config.maxConnPerIp * 5, 60000)) return refuse('429 Too Many Requests');
    wss.handleUpgrade(req, socket, head, (ws) => {
      perIp.set(ip, (perIp.get(ip) || 0) + 1);
      ws.on('close', () => { const n = perIp.get(ip) - 1; if (n > 0) perIp.set(ip, n); else perIp.delete(ip); });
      wss.emit('connection', ws);
    });
  });

  // 같은 계정의 접속 처리는 한 번에 하나씩
  const loginQueue = new Map();
  function lockAccount(id, fn) {
    const job = (loginQueue.get(id) || Promise.resolve()).then(fn);
    const tail = job.catch(() => {});
    loginQueue.set(id, tail);
    tail.then(() => { if (loginQueue.get(id) === tail) loginQueue.delete(id); });
    return job;
  }
  class Refuse extends Error { constructor(code, msg) { super(msg); this.code = code; } }

  async function enterWorld(ws, msg) {
    const acc = await db.sessionAccount(msg.token);
    if (!acc) throw new Refuse('auth', '로그인 정보가 만료되었습니다. 다시 로그인해 주세요.');
    const ban = banText(acc);
    if (ban) throw new Refuse('kick', ban);
    if (limiter.hit('enter|' + acc.id, 20, 60000)) throw new Refuse('busy', '너무 자주 접속했습니다. 잠시 후 다시 들어와 주세요.');
    if (config.adminUsers.has(acc.username)) acc.role = 'admin';
    return lockAccount(acc.id, async () => {
      const row = Number.isSafeInteger(msg.charId) ? await db.getCharacter(msg.charId) : null;
      if (!row || row.account_id !== acc.id) throw new Refuse('char', '캐릭터를 찾을 수 없습니다.');
      if (world.players.size >= config.maxPlayers && !world.byAccount.has(acc.id) && acc.role !== 'admin') throw new Refuse('busy', '지금 접속한 사람이 너무 많습니다. 잠시 후 다시 들어와 주세요.');
      // 이전 접속을 끊고 그 저장이 끝난 뒤에 최신 상태를 읽는다
      world.kickAccount(acc.id, '다른 곳에서 접속하여 연결이 종료되었습니다.', 'dup');
      if (!await saves.flush(msg.charId)) throw new Refuse('busy', '저장이 밀려 있습니다. 잠시 후 다시 접속해 주세요.');
      const blocks = await db.blocks(acc.id);
      if (ws.readyState !== 1 || closing) return null;
      const fresh = await db.claimCharacter(msg.charId, acc.id);
      if (!fresh) throw new Refuse('char', '캐릭터를 찾을 수 없습니다.');
      if (ws.readyState !== 1 || closing) return null;
      metrics.logins++;
      try {
        const p = world.addPlayer(ws, fresh, acc, blocks);
        p.sess = tokenHash(msg.token);
        return p;
      } catch (e) {
        if (!(e instanceof BadSave)) throw e;
        world.fail('캐릭터 읽기', e);
        throw new Refuse('char', '캐릭터 정보를 읽을 수 없습니다. 운영자에게 알려 주세요.');
      }
    });
  }

  wss.on('connection', (ws) => {
    ws.isAlive = true;
    ws.on('pong', () => { ws.isAlive = true; });
    let player = null, entering = false;
    const authTimer = setTimeout(() => { if (!player && !entering) ws.close(4000, 'auth timeout'); }, 10000);

    ws.on('message', (data, isBinary) => {
      if (isBinary) return;
      let msg;
      try { msg = JSON.parse(data.toString()); } catch { return; }
      if (!msg || typeof msg !== 'object' || typeof msg.t !== 'string') return;
      if (!player) {
        if (msg.t !== 'auth' || entering) return;
        entering = true;
        enterWorld(ws, msg).then((p) => {
          clearTimeout(authTimer);
          player = p;
          if (p && ws.readyState !== 1) world.removePlayer(p);
        }, (e) => {
          clearTimeout(authTimer);
          if (!(e instanceof Refuse)) { metrics.errors++; log.error('접속 처리 오류', { err: e }); }
          const refuse = e instanceof Refuse ? e : new Refuse('busy', '서버가 바쁩니다. 잠시 후 다시 접속합니다.');
          try { ws.send(JSON.stringify({ t: 'err', msg: refuse.message, fatal: true, code: refuse.code })); } catch { /* 무시 */ }
          ws.close(4003, 'refused');
        });
        return;
      }
      if (player.gone || closing) return;   // 마지막 저장 뒤에 일어난 일은 남지 않으므로 받지 않는다
      // 메시지 폭주 방지(토큰 버킷)
      const now = Date.now();
      player.msgTokens = Math.min(MSG_BURST, player.msgTokens + ((now - player.msgAt) / 1000) * MSG_RATE);
      player.msgAt = now;
      if (player.msgTokens < 1) return;
      player.msgTokens -= 1;
      try { handleMessage(world, player, msg); } catch (e) { world.fail(`메시지(${msg.t.slice(0, 20)}) 처리`, e); }
    });

    ws.on('close', () => {
      clearTimeout(authTimer);
      if (player) world.removePlayer(player);
    });
    ws.on('error', () => { /* close 에서 정리 */ });
  });

  // 죽은 소켓 정리
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.isAlive) { ws.terminate(); continue; }
      ws.isAlive = false;
      try { ws.ping(); } catch { /* 무시 */ }
    }
  }, 15000);

  // ------------------------------------------------------------ 주기 작업
  // 아무도 없으면 DB 를 건드리지 않는다(쓴 시간만큼 요금이 나오는 서버리스 Postgres 가 쉴 수 있게)
  let busy = false;
  const saveWorld = async () => {
    if (!busy && !world.players.size) return;
    busy = world.players.size > 0;
    try { await db.kvSet('world', world.worldState()); } catch (e) { world.fail('세계 상태 저장', e); }
  };
  const worldTimer = setInterval(saveWorld, 300000);
  const cleanTimer = setInterval(() => { if (world.players.size) db.clean().catch((e) => world.fail('지난 자료 정리', e)); }, 6 * 3600000);

  // SQLite 파일 백업. dataDir/backups 에 날짜별로 남기고 오래된 것은 지운다
  async function backup() {
    const dir = path.join(config.dataDir, 'backups');
    await fs.promises.mkdir(dir, { recursive: true });
    const old = (await fs.promises.readdir(dir)).filter((f) => /^tigerhill-[\dT-]+\.db$/.test(f)).sort();
    const last = old.length ? (await fs.promises.stat(path.join(dir, old[old.length - 1]))).mtimeMs : 0;
    // 오래된 백업은 새로 만들 때가 아니어도 지운다(개인정보 처리방침의 보관 기간). 가장 새것 하나는 남긴다
    const expired = Date.now() - config.backupHours * config.backupKeep * 3600000;
    for (const f of old.slice(0, -1)) if ((await fs.promises.stat(path.join(dir, f))).mtimeMs < expired) { await fs.promises.unlink(path.join(dir, f)); old.splice(old.indexOf(f), 1); }
    if (Date.now() - last < config.backupHours * 3600000 - 600000) return;
    const file = path.join(dir, `tigerhill-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.db`);
    await db.backup(file);
    log.info('DB 백업', { file });
    for (const f of old.slice(0, Math.max(0, old.length + 1 - config.backupKeep))) await fs.promises.unlink(path.join(dir, f));
  }
  const runBackup = () => backup().catch((e) => world.fail('DB 백업', e));
  const backupTimers = db.backup && config.backupHours ? [setTimeout(runBackup, 60000), setInterval(runBackup, 3600000)] : [];

  // ------------------------------------------------------------ 시작·종료
  async function shutdown(reason, code = 0) {
    if (closing) return;
    closing = true;
    log.info('종료를 시작합니다. 캐릭터를 저장합니다.', { reason, players: world.players.size });
    setTimeout(() => { log.error('종료가 너무 오래 걸려 강제로 끝냅니다.', { pending: saves.pending }); process.exit(1); }, 20000).unref();
    for (const t of [heartbeat, worldTimer, cleanTimer, ...backupTimers]) clearTimeout(t);
    try {
      world.sendAll({ t: 'sys', text: '서버를 새로 고치고 있습니다. 곧 자동으로 다시 접속합니다.', kind: 'warn' });
      world.stop();
      const [ok] = await Promise.all([saves.flushAll(12000), db.kvSet('world', world.worldState()).catch((e) => log.warn('세계 상태 저장 실패', { err: e })), togetherFlush(world)]);
      if (!ok) log.error('저장하지 못한 캐릭터가 있습니다.', { pending: saves.pending });
      // 저장이 끝난 뒤에 연결을 닫는다. 클라이언트는 새 서버로 다시 접속해 저장된 상태를 이어받는다
      for (const ws of wss.clients) { ws.removeAllListeners('close'); try { ws.close(1012, 'restart'); } catch { /* 무시 */ } }
      await new Promise((r) => { server.close(r); server.closeIdleConnections(); setTimeout(() => { for (const ws of wss.clients) ws.terminate(); server.closeAllConnections(); }, 800); });
      await db.close();
      log.info('종료했습니다.');
    } catch (e) { log.error('종료 중 오류', { err: e }); code = 1; }
    process.exit(code);
  }
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  // 알 수 없는 상태로 계속 돌지 않고, 저장한 뒤 끝낸다(호스팅이 다시 켠다)
  process.on('uncaughtException', (e) => { log.error('처리되지 않은 오류', { err: e }); shutdown('uncaughtException', 1); });
  process.on('unhandledRejection', (e) => { metrics.errors++; log.error('처리되지 않은 거부', { err: e instanceof Error ? e : new Error(String(e)) }); });

  world.start();
  server.on('error', (e) => { log.error('서버를 열 수 없습니다', { port: config.port, err: e }); process.exit(1); });
  server.listen(config.port, config.host, () => {
    log.info(`서버 listening on http://localhost:${config.port}`, { db: db.kind, monsters: world.monsters.size, nodes: world.nodes.size, ...(config.cheats ? { cheats: true } : {}) });
    if (config.production && !(config.operatorName && config.operatorContact && config.hostingInfo)) log.warn('약관과 개인정보 처리방침에 빈칸이 있습니다. OPERATOR_NAME, OPERATOR_CONTACT, HOSTING_INFO 를 채워 주세요.');
    if (config.cheats && config.production) log.warn('DEV_CHEATS 가 켜져 있습니다. 누구나 치트를 쓸 수 있으니 실제 서비스에서는 끄세요.');
  });
}

main().catch((e) => { log.error('서버를 시작하지 못했습니다', { err: e }); process.exit(1); });

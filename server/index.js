// 호랑이언덕 게임 서버 진입점: HTTP(API + 정적 파일) + WebSocket(/ws) + 게임 월드
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { openDb } from './db.js';
import { createHttpHandler } from './http.js';
import { World } from './game/world.js';
import { handleMessage } from './game/handlers.js';
import { WS_PATH } from '../shared/protocol.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 8080;
const DATA_DIR = process.env.DATA_DIR || path.resolve(here, '../data');
const DIST_DIR = path.resolve(here, '../dist');
const CHEATS = process.env.DEV_CHEATS === '1';

const MSG_RATE = 60;     // 연결당 초당 허용 메시지
const MSG_BURST = 150;

const db = openDb(DATA_DIR);
const world = new World(db, { cheats: CHEATS });
const server = http.createServer(createHttpHandler({ db, world, distDir: DIST_DIR }));
const wss = new WebSocketServer({ noServer: true, maxPayload: 4096 });

server.on('upgrade', (req, socket, head) => {
  let pathname = '';
  try { pathname = new URL(req.url, 'http://localhost').pathname; } catch { /* 아래에서 거부 */ }
  if (pathname !== WS_PATH) { socket.destroy(); return; }
  wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
});

wss.on('connection', (ws) => {
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });
  let player = null;
  const authTimer = setTimeout(() => { if (!player) ws.close(4000, 'auth timeout'); }, 10000);

  const reject = (msg) => {
    try { ws.send(JSON.stringify({ t: 'err', msg, fatal: true })); } catch { /* 무시 */ }
    ws.close(4003, 'auth failed');
  };

  ws.on('message', (data, isBinary) => {
    if (isBinary) return;
    let msg;
    try { msg = JSON.parse(data.toString()); } catch { return; }
    if (!msg || typeof msg !== 'object' || typeof msg.t !== 'string') return;
    try {
      if (!player) {
        if (msg.t !== 'auth') return;
        const accountId = db.sessionAccount(msg.token);
        if (!accountId) return reject('로그인 정보가 만료되었습니다. 다시 로그인해 주세요.');
        const row = Number.isInteger(msg.charId) ? db.getCharacter(msg.charId) : null;
        if (!row || row.account_id !== accountId) return reject('캐릭터를 찾을 수 없습니다.');
        clearTimeout(authTimer);
        player = world.addPlayer(ws, row);
        return;
      }
      if (player.gone) return;
      // 메시지 폭주 방지(토큰 버킷)
      const now = Date.now();
      player.msgTokens = Math.min(MSG_BURST, player.msgTokens + ((now - player.msgAt) / 1000) * MSG_RATE);
      player.msgAt = now;
      if (player.msgTokens < 1) return;
      player.msgTokens -= 1;
      handleMessage(world, player, msg);
    } catch (e) {
      console.error('[메시지 오류]', msg.t, e);
    }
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

world.start();
server.listen(PORT, '0.0.0.0', () => {
  console.log(`[호랑이언덕] 서버 listening on http://localhost:${PORT}  (몬스터 ${world.monsters.size}, 채집지 ${world.nodes.size}${CHEATS ? ', 치트 켜짐' : ''})`);
});

let closing = false;
function shutdown() {
  if (closing) return;
  closing = true;
  console.log('[호랑이언덕] 종료 중… 캐릭터를 저장합니다.');
  clearInterval(heartbeat);
  world.stop();
  for (const ws of wss.clients) { try { ws.close(1001, 'server shutdown'); } catch { /* 무시 */ } }
  server.close(() => { db.close(); process.exit(0); });
  setTimeout(() => { db.close(); process.exit(0); }, 1500).unref();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
process.on('uncaughtException', (e) => { console.error('[처리되지 않은 오류]', e); });
process.on('unhandledRejection', (e) => { console.error('[처리되지 않은 거부]', e); });

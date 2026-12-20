// WebSocket 연결. 서버 메시지를 받아 state 를 갱신하고 이벤트로 알린다.
// 엔티티/전투 같은 실시간 메시지는 handlers 로 game 쪽에 직접 넘긴다.
import { state, events } from './state.js';
import { WS_PATH } from '@shared/protocol.js';

let ws = null;
let pingTimer = null;
const handlers = new Map();   // t → fn(msg)  (game.js 가 등록)

export const net = {
  on(t, fn) { handlers.set(t, fn); },
  connected() { return !!ws && ws.readyState === WebSocket.OPEN; },

  // 접속하고 welcome 을 기다린다
  connect(token, charId) {
    return new Promise((resolve, reject) => {
      const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
      const sock = new WebSocket(`${proto}//${location.host}${WS_PATH}`);
      ws = sock;
      let welcomed = false;
      sock.onopen = () => sock.send(JSON.stringify({ t: 'auth', token, charId }));
      sock.onmessage = (ev) => {
        let msg;
        try { msg = JSON.parse(ev.data); } catch { return; }
        if (!welcomed) {
          if (msg.t === 'welcome') { welcomed = true; applyWelcome(msg); resolve(msg); startPing(); events.emit('welcome', msg); }
          else if (msg.t === 'err') { reject(new Error(msg.msg || '접속에 실패했습니다.')); }
          return;
        }
        dispatch(msg);
      };
      sock.onerror = () => { if (!welcomed) reject(new Error('서버에 연결할 수 없습니다.')); };
      sock.onclose = () => {
        if (ws === sock) ws = null;
        stopPing();
        if (welcomed) events.emit('disconnect', {});
        else reject(new Error('서버와의 연결이 끊어졌습니다.'));
      };
    });
  },

  send(obj) {
    if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(obj));
  },

  close() {
    stopPing();
    if (ws) { const s = ws; ws = null; try { s.close(); } catch { /* 이미 닫힘 */ } }
  },
};

function startPing() {
  stopPing();
  pingTimer = setInterval(() => net.send({ t: 'ping', c: Date.now() }), 4000);
  net.send({ t: 'ping', c: Date.now() });
}
function stopPing() { if (pingTimer) clearInterval(pingTimer); pingTimer = null; }

function applyWelcome(msg) {
  const c = msg.char;
  state.timeOffset = msg.now - Date.now();
  state.day = msg.day ?? 0.4;
  state.me = {
    id: msg.id, name: c.name, classId: c.classId, lv: c.lv, xp: c.xp, gold: c.gold, x: c.x, z: c.z, r: c.r || 0,
    hp: c.hp, mp: c.mp, sta: c.sta ?? 100, mhp: c.mhp, mmp: c.mmp, atk: c.atk, def: c.def, crit: c.crit, dead: !!c.dead,
  };
  state.inv = c.inv || [];
  state.eq = c.eq || {};
  state.quests = c.q || { active: {}, done: [] };
  state.life = c.life || {};
  state.buffs = c.buffs || [];
  state.cds = c.cds || {};
  state.duel = null;
  state.auto = false;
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
    case 'cd': state.cds[msg.k] = msg.until; events.emit('cd', msg); break;
    case 'market': state.market = msg; events.emit('market', msg); break;
    case 'time': state.timeOffset = msg.now - Date.now(); state.day = msg.day; break;
    case 'pong': state.ping = Math.max(0, Date.now() - msg.c); state.timeOffset = msg.now - (Date.now() - state.ping / 2); break;
    case 'chat': case 'sys': case 'loot': case 'craftOk': case 'enh':
      events.emit(msg.t, msg); break;
    case 'err':
      events.emit('sys', { text: msg.msg, kind: 'warn' });
      if (msg.fatal) events.emit('fatal', msg);
      break;
    default: break;
  }
  const h = handlers.get(msg.t);
  if (h) { try { h(msg); } catch (e) { console.error('[net ' + msg.t + ']', e); } }
}

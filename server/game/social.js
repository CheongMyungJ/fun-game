// 채팅(전체·주변·파티·문파·귓속말), 차단, 신고
import { CHAT_MAX, REPORT_KINDS } from '../../shared/protocol.js';
import { maskChat } from '../filter.js';
import { partyOf, partyPlayers } from './party.js';
import { guildPlayers } from './guild.js';
import { friendBlocked } from './friends.js';
import { command } from './admin.js';
import { gridOf } from './aoi.js';
import { isInt } from './util.js';

const BLOCK_MAX = 100;
const CHANNELS = new Set(['all', 'near', 'party', 'guild', 'w']);

// { id } 또는 { n: 이름 } 으로 접속 중인 사람 찾기
export function findOnline(world, msg) {
  if (isInt(msg.id, 1, 1e9)) { const p = world.players.get(msg.id); return p && !p.gone ? p : null; }
  if (typeof msg.n === 'string') return world.byName.get(msg.n.toLowerCase()) || null;
  return null;
}

export function muteLeft(p, now) { return p.mutedUntil > now ? Math.ceil((p.mutedUntil - now) / 60000) : 0; }

export function handleChat(world, p, msg) {
  if (typeof msg.text !== 'string') return;
  // eslint-disable-next-line no-control-regex
  let text = msg.text.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202f\u2060-\u206f\ufeff]/g, ' ').trim();
  text = [...text].slice(0, CHAT_MAX).join('');
  if (!text) return;
  if (text[0] === '/' && command(world, p, text)) return;

  const now = world.now;
  const mute = muteLeft(p, now);
  if (mute) return world.sys(p, `채팅이 제한된 상태입니다. (${mute}분 남음)`, 'warn');
  p.chatTimes = p.chatTimes.filter((t) => now - t < 6000);
  if (p.chatTimes.length >= 5) return world.sys(p, '채팅을 너무 빨리 보내고 있습니다.', 'warn');
  // 같은 말을 되풀이하는 도배 막기
  if (text === p.lastChat && now - p.lastChatAt < 20000) { if (++p.chatRepeat >= 3) return world.sys(p, '같은 말을 되풀이할 수 없습니다.', 'warn'); }
  else p.chatRepeat = 0;
  const ch = CHANNELS.has(msg.ch) ? msg.ch : 'all';
  p.chatTimes.push(now); p.lastChat = text; p.lastChatAt = now;
  p.chatLog.push(`${new Date(now).toISOString()} [${ch}] ${text}`);   // 신고가 들어왔을 때만 함께 저장된다
  if (p.chatLog.length > 12) p.chatLog.shift();
  world.metrics.chats++;

  const out = { t: 'chat', id: p.id, n: p.name, text: maskChat(text), ch: 'all' };
  if (p.role === 'admin') out.gm = 1;
  const deliver = (list, s) => { for (const q of list) if (!q.blocked.has(p.accountId)) world.send(q, s); };
  switch (ch) {
    case 'near': {
      out.ch = 'near';
      const s = JSON.stringify(out);
      gridOf(world, p).forNear(p.cell, (c) => deliver(c.players, s));
      break;
    }
    case 'party': {
      const party = partyOf(world, p);
      if (!party) return world.sys(p, '파티에 들어 있지 않습니다.', 'warn');
      out.ch = 'party';
      deliver(partyPlayers(party), JSON.stringify(out));
      break;
    }
    case 'guild': {
      if (!p.guild) return world.sys(p, '문파에 들어 있지 않습니다.', 'warn');
      out.ch = 'guild';
      deliver(guildPlayers(world, p.guild), JSON.stringify(out));
      break;
    }
    case 'w': {
      const t = findOnline(world, { n: typeof msg.to === 'string' ? msg.to : '' });
      if (!t) return world.sys(p, '접속해 있지 않은 사람입니다.', 'warn');
      if (t === p) return;
      out.ch = 'w'; out.to = t.name;
      const s = JSON.stringify(out);
      world.send(p, s);
      deliver([t], s);        // 차단당했는지는 알리지 않는다
      break;
    }
    default: deliver(world.players.values(), JSON.stringify(out));
  }
}

// ---------------------------------------------------------------- 차단
export function sendBlocks(world, p) { world.send(p, { t: 'blocks', list: [...p.blocked.values()] }); }

export function handleBlock(world, p, msg) {
  const t = findOnline(world, msg);
  if (!t) return world.sys(p, '접속해 있지 않은 사람입니다.', 'warn');
  if (t === p || p.blocked.has(t.accountId)) return;
  if (t.role === 'admin') return world.sys(p, '운영자는 차단할 수 없습니다.', 'warn');
  if (p.blocked.size >= BLOCK_MAX) return world.sys(p, `차단은 ${BLOCK_MAX}명까지 할 수 있습니다.`, 'warn');
  p.blocked.set(t.accountId, t.name);
  world.db.addBlock(p.accountId, t.accountId, t.name).catch((e) => world.fail('차단 저장', e));
  world.sys(p, `${t.name}님을 차단했습니다. 이제 이 사람의 말과 신청이 보이지 않습니다.`);
  friendBlocked(world, p, t);
  sendBlocks(world, p);
}
export function handleUnblock(world, p, msg) {
  if (typeof msg.n !== 'string') return;
  for (const [id, name] of p.blocked) {
    if (name !== msg.n) continue;
    p.blocked.delete(id);
    world.db.removeBlock(p.accountId, id).catch((e) => world.fail('차단 해제 저장', e));
    world.sys(p, `${name}님의 차단을 풀었습니다.`);
    sendBlocks(world, p);
    return;
  }
}

// ---------------------------------------------------------------- 신고
export function handleReport(world, p, msg) {
  const kind = REPORT_KINDS.find((k) => k.id === msg.kind);
  const t = findOnline(world, msg);
  if (!kind) return;
  if (!t) return world.sys(p, '접속해 있지 않은 사람입니다.', 'warn');
  if (t === p) return;
  // 다시 접속해도 이어지게 계정으로 센다
  if (world.limiter.hit('report|' + p.accountId, 5, 3600000)) return world.sys(p, '신고는 한 시간에 다섯 번까지 할 수 있습니다.', 'warn');
  const memo = typeof msg.memo === 'string' ? msg.memo.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 200) : '';
  world.metrics.reports++;
  world.db.addReport({ reporterId: p.accountId, reporter: p.name, targetId: t.accountId, target: t.name, kind: kind.id, memo, chat: t.chatLog.join('\n') })
    .then(() => {
      world.sys(p, '신고를 접수했습니다. 살펴보고 조치하겠습니다.', 'good');
      for (const q of world.players.values()) if (q.role === 'admin') world.sys(q, `[신고] ${p.name} → ${t.name} (${kind.name}) ${memo}`, 'warn');
    })
    .catch((e) => { world.fail('신고 저장', e); world.sys(p, '신고를 접수하지 못했습니다. 잠시 후 다시 해 주세요.', 'warn'); });
}

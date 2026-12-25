// 친구·문파·장터·우편을 세계에 잇는 곳
import { friendsJoin, friendsLeave, friendsForget, handleFriends, handleFriendReq, handleFriendAns, handleFriendDel } from './friends.js';
import {
  guildJoin, guildLeave, guildForget, updateGuilds, flushGuilds,
  handleGuild, handleGuildFind, handleGuildMake, handleGuildInv, handleGuildAsk, handleGuildAns, handleGuildJudge, handleGuildLeave, handleGuildKick, handleGuildGrade, handleGuildNote, handleGuildEnd,
} from './guild.js';
import { bimuForget } from './bimu.js';
import { traceJoin, traceForget, updateTrace, handleTrace } from './trace.js';
import { mailJoin, handleMailTake } from './mail.js';
import { homeInit, homeJoin } from './home.js';
import { updateBazaar, handleMkList, handleMkMine, handleMkLow, handleMkSell, handleMkBuy, handleMkCancel } from './bazaar.js';

export const TOGETHER = {
  friends: handleFriends, friendReq: handleFriendReq, friendAns: handleFriendAns, friendDel: handleFriendDel,
  guild: handleGuild, guildFind: handleGuildFind, guildMake: handleGuildMake, guildInv: handleGuildInv, guildAsk: handleGuildAsk, guildAns: handleGuildAns, guildJudge: handleGuildJudge,
  guildLeave: handleGuildLeave, guildKick: handleGuildKick, guildGrade: handleGuildGrade, guildNote: handleGuildNote, guildEnd: handleGuildEnd,
  mailTake: handleMailTake, tr: handleTrace,
  mkList: handleMkList, mkMine: handleMkMine, mkLow: handleMkLow, mkSell: handleMkSell, mkBuy: handleMkBuy, mkCancel: handleMkCancel,
};

export function togetherInit(world) {
  world.byChar = new Map();       // 캐릭터 id → 플레이어
  world.guilds = new Map();       // 문파 id → 문파(문파원이 접속해 있는 것만)
  world.guildLoads = new Map();   // 읽는 중인 문파
  world.leftAt = new Map();       // 캐릭터 id → 마지막으로 나간 때(잠깐 끊긴 것은 친구에게 알리지 않는다)
  world.sweepAt = 0;
  homeInit(world);
}
export function togetherJoin(world, p) {
  world.byChar.set(p.charId, p);
  friendsJoin(world, p);
  guildJoin(world, p);
  mailJoin(world, p);
  homeJoin(world, p);
  traceJoin(world, p);
}
export function togetherLeave(world, p) {
  if (world.byChar.get(p.charId) === p) world.byChar.delete(p.charId);
  friendsLeave(world, p);
  guildLeave(world, p);
}
export function updateTogether(world, now) {
  updateGuilds(world, now);
  updateBazaar(world, now);
  if (now - (world.traceAt || 0) > 60000) { world.traceAt = now; updateTrace(world); }
  if (world.leftAt.size > 500) for (const [id, at] of world.leftAt) if (now - at > 600000) world.leftAt.delete(id);
}
// 서버를 끌 때: 모아 둔 것을 적는다
export const togetherFlush = (world) => flushGuilds(world);
// 캐릭터를 지운 뒤
export function togetherForget(world, charId) { friendsForget(world, charId); guildForget(world, charId); traceForget(world, charId); bimuForget(world, charId); }

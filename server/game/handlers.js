// 클라이언트 → 서버 메시지 분배
import { handleMv, handleCast, handleDodge, handleRespawn } from './combat.js';
import { handleGather, handleGatherCancel, handleFish, handleFishReel, handleFishCancel } from './life.js';
import { handleUse, handleEquip, handleUnequip, handleDrop, handleMove } from './items.js';
import { handleBuy, handleSell, handleTradeInfo, handleTradeBuy, handleTradeSell, handleCraft, handleEnhance } from './economy.js';
import { handleQAccept, handleQTurnIn, handleQAbandon } from './quests.js';
import { handleDuelReq, handleDuelAns, handleDuelQuit } from './duel.js';
import { handleChat, handleBlock, handleUnblock, handleReport } from './social.js';
import { handlePartyReq, handlePartyAns, handlePartyLeave, handlePartyKick, handlePartyLead } from './party.js';
import { handleDailyClaim, handleAttClaim } from './daily.js';

const H = new Map(Object.entries({
  mv: handleMv, cast: handleCast, dodge: handleDodge, respawn: handleRespawn,
  gather: handleGather, gatherCancel: handleGatherCancel,
  fish: handleFish, fishReel: handleFishReel, fishCancel: handleFishCancel,
  use: handleUse, equip: handleEquip, unequip: handleUnequip, drop: handleDrop, move: handleMove,
  buy: handleBuy, sell: handleSell,
  tradeInfo: handleTradeInfo, tradeBuy: handleTradeBuy, tradeSell: handleTradeSell,
  craft: handleCraft, enhance: handleEnhance,
  qAccept: handleQAccept, qTurnIn: handleQTurnIn, qAbandon: handleQAbandon,
  duelReq: handleDuelReq, duelAns: handleDuelAns, duelQuit: handleDuelQuit,
  chat: handleChat, block: handleBlock, unblock: handleUnblock, report: handleReport,
  partyReq: handlePartyReq, partyAns: handlePartyAns, partyLeave: handlePartyLeave, partyKick: handlePartyKick, partyLead: handlePartyLead,
  dailyClaim: handleDailyClaim, attClaim: handleAttClaim,
  ping: (world, p, msg) => world.send(p, { t: 'pong', c: typeof msg.c === 'number' ? msg.c : 0, now: Date.now() }),
}));

export function handleMessage(world, p, msg) {
  const fn = H.get(msg.t);
  if (!fn) return;
  world.now = Date.now();
  fn(world, p, msg);
}

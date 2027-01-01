// 클라이언트 → 서버 메시지 분배
import { handleMv, handleCast, handleDodge, handleRespawn } from './combat.js';
import { handleGather, handleGatherCancel, handleFish, handleFishReel, handleFishPull, handleFishCancel, handleGatherHit } from './life.js';
import { handleUse, handleEquip, handleUnequip, handleDrop, handleMove, handleBagUp, handleBagSort, handleDress, handleFace, handleDye } from './items.js';
import { handleBuy, handleSell, handleTradeInfo, handleTradeBuy, handleTradeSell, handleHaggle, handleCraft, handlePass, handleStarWake, handleSalvage, handleReroll } from './economy.js';
import { handleEnhance } from './forge.js';
import { handleQAccept, handleQTurnIn, handleQAbandon } from './quests.js';
import { handleDuelReq, handleDuelAns, handleDuelQuit } from './duel.js';
import { handleChat, handleBlock, handleUnblock, handleReport } from './social.js';
import { handlePartyReq, handlePartyAns, handlePartyLeave, handlePartyKick, handlePartyLead } from './party.js';
import { handleDailyClaim, handleAttClaim } from './daily.js';
import { handleSkUp, handleSkTrait, handleSkReset } from './growth.js';
import { handleDeedClaim, handleTitle } from './deeds.js';
import { handleTouch } from './pawns.js';
import { handleTrialGo, handleTrialPick, handleTrialLeave, handleTrialClaim } from './trial.js';
import { handleRiddle, handleAct } from './errand.js';
import { handleAnswer } from './invite.js';
import { handleDunGo } from './dungeon.js';
import { TOGETHER } from './together.js';
import { handleMateGo, handleMateGift, handleMateWear } from './mates.js';
import { handleTale } from './tale.js';
import { handleAwkGo } from './awaken.js';
import { handleProGo, handleProSkip } from './prologue.js';
import { handleHome } from './home.js';
import { handleInn } from './inn.js';
import { handleSight } from './sights.js';
import { handleEmo } from './emote.js';
import { handleFerry } from './ferry.js';
import { handleGrip } from './titan.js';
import { handleLight } from './skyfight.js';
import { handleForm, handleFact } from './form.js';
import { handleTal } from './talisman.js';
import { handlePet } from './pets.js';
import { handleEosa } from './eosa.js';
import { handleFold } from './folding.js';
import { handleHunt } from './dreamhunt.js';
import { handleBimu } from './bimu.js';
import { handleJine } from './jine.js';
import { handleBug } from './bugs.js';
import { handleClay } from './pottery.js';
import { handleBrew } from './brewing.js';
import { handleOrder } from './orders.js';
import { handleGogae } from './gogae.js';
import { handleGwi } from './gwimun.js';
import { handleVil } from './gvil.js';
import { handleTidy } from './tidy.js';
import { handleRel } from './relics.js';
import { handleNm } from './nightmarket.js';
import { handleFest } from './festival.js';
import { handleVan } from './caravan.js';
import { handleChuk } from './chukji.js';
import { handleTg } from './sangun.js';
import { handleRide, handleDash, handleHorseFeed, handleHorsePick, handleHorseName, handleHorseFree, handleTame, handleTamePull, handleTameQuit } from './horse.js';

const H = new Map(Object.entries({
  mv: handleMv, form: handleForm, fact: handleFact, tal: handleTal, pet: handlePet, eosa: handleEosa, fold: handleFold, hunt: handleHunt, bimu: handleBimu, jine: handleJine, gg: handleGogae, gwi: handleGwi, gv: handleVil, rel: handleRel, tidy: handleTidy, nm: handleNm, fest: handleFest, van: handleVan, chuk: handleChuk, tg: handleTg, cast: handleCast, dodge: handleDodge, respawn: handleRespawn,
  bug: handleBug, clay: handleClay, brew: handleBrew, order: handleOrder, hag: handleHaggle,
  touch: handleTouch, gather: handleGather, gatherCancel: handleGatherCancel,
  fish: handleFish, fishReel: handleFishReel, fishPull: handleFishPull, fishCancel: handleFishCancel, gatherHit: handleGatherHit,
  use: handleUse, equip: handleEquip, unequip: handleUnequip, drop: handleDrop, move: handleMove, bagUp: handleBagUp, bagSort: handleBagSort, dress: handleDress, face: handleFace, dye: handleDye,
  buy: handleBuy, sell: handleSell,
  tradeInfo: handleTradeInfo, tradeBuy: handleTradeBuy, tradeSell: handleTradeSell,
  craft: handleCraft, enhance: handleEnhance, pass: handlePass, starWake: handleStarWake, salvage: handleSalvage, reroll: handleReroll,
  skUp: handleSkUp, skTrait: handleSkTrait, skReset: handleSkReset,
  deed: handleDeedClaim, title: handleTitle,
  trialGo: handleTrialGo, trialAns: handleAnswer, riddle: handleRiddle, act: handleAct, dunGo: handleDunGo, grip: handleGrip, light: handleLight, trialPick: handleTrialPick, trialLeave: handleTrialLeave, trialClaim: handleTrialClaim, awkGo: handleAwkGo, proGo: handleProGo, proSkip: handleProSkip,
  qAccept: handleQAccept, qTurnIn: handleQTurnIn, qAbandon: handleQAbandon,
  duelReq: handleDuelReq, duelAns: handleDuelAns, duelQuit: handleDuelQuit,
  chat: handleChat, block: handleBlock, unblock: handleUnblock, report: handleReport,
  partyReq: handlePartyReq, partyAns: handlePartyAns, partyLeave: handlePartyLeave, partyKick: handlePartyKick, partyLead: handlePartyLead,
  ride: handleRide, dash: handleDash, horseFeed: handleHorseFeed, horsePick: handleHorsePick, horseName: handleHorseName, horseFree: handleHorseFree,
  mateGo: handleMateGo, mateGift: handleMateGift, mateWear: handleMateWear, tale: handleTale,
  home: handleHome, inn: handleInn, sight: handleSight, emo: handleEmo, ferry: handleFerry,
  tame: handleTame, tamePull: handleTamePull, tameQuit: handleTameQuit,
  dailyClaim: handleDailyClaim, attClaim: handleAttClaim,
  ...TOGETHER,   // 친구·문파·장터·우편
  ping: (world, p, msg) => world.send(p, { t: 'pong', c: typeof msg.c === 'number' ? msg.c : 0, now: world.clock() }),
}));

export function handleMessage(world, p, msg) {
  const fn = H.get(msg.t);
  if (!fn) return;
  world.now = world.clock();
  fn(world, p, msg);
}

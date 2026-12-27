// 파티와 함께 다른 공간(시련·던전)에 들어갈 때의 부름과 대답
import { partyOf, partyPlayers } from './party.js';

// 지금 들어갈 수 없는 까닭(없으면 빈 글)
export function cannotEnter(world, p, minLv) {
  if (p.run?.gv) return '문파 마을에서 나온 뒤에 들어갈 수 있습니다.';
  if (p.run) return '이미 다른 곳에 도전하고 있습니다.';
  if (p.room) return '집에서 나온 뒤에 들어갈 수 있습니다.';
  if (p.lv < minLv) return `레벨 ${minLv}부터 도전할 수 있습니다.`;
  if (p.dead) return '쓰러진 상태입니다.';
  if (p.duel) return '결투 중에는 들어갈 수 없습니다.';
  if (world.now - p.lastCombatAt < 4000) return '싸움을 마친 뒤에 들어갈 수 있습니다.';
  return '';
}

// o: { what 이름, solo, minLv, sec, ask 파티원에게 보낼 글, wait(n) 파티장에게 보낼 글, begin(list) }
export function gather(world, p, o) {
  const now = world.now;
  if (now - p.lastTrialAt < 1500) return;
  p.lastTrialAt = now;
  const no = cannotEnter(world, p, o.minLv);
  if (no) return world.sys(p, no, 'warn');
  if (world.runs.size >= 200) return world.sys(p, '지금은 붐빕니다. 잠시 뒤에 다시 와 주세요.', 'warn');
  const party = o.solo ? null : partyOf(world, p);
  if (party && party.lead !== p.charId) return world.sys(p, '파티장이 시작할 수 있습니다. 혼자 도전하려면 "혼자"를 고르세요.', 'warn');
  const mates = party ? partyPlayers(party).filter((q) => q !== p && !q.grid && q.lv >= o.minLv) : [];
  if (!mates.length) return o.begin([p]);
  const inv = { ...o, lead: p, wait: new Set(mates.map((q) => q.id)), yes: [p] };
  for (const q of mates) { q.trialAsk = inv; world.send(q, o.ask); }
  world.send(p, o.wait(mates.length));
  world.schedule(now + o.sec * 1000, () => launch(world, inv));
}

export function handleAnswer(world, p, msg) {
  const inv = p.trialAsk;
  if (!inv) return;
  p.trialAsk = null;
  if (inv.done || !inv.wait.delete(p.id)) return;
  if (msg.ok) {
    const no = cannotEnter(world, p, inv.minLv);
    if (no) world.sys(p, no, 'warn'); else inv.yes.push(p);
  } else if (!inv.lead.gone) world.sys(inv.lead, `${p.name}님은 이번에 함께하지 않습니다.`);
  if (!inv.wait.size) launch(world, inv);
}
function launch(world, inv) {
  if (inv.done) return;
  inv.done = true;
  const list = inv.yes.filter((q) => !q.gone && !cannotEnter(world, q, inv.minLv));
  if (!list.includes(inv.lead)) { for (const q of list) world.sys(q, `${inv.what} 취소되었습니다.`, 'warn'); return; }
  inv.begin(list);
}

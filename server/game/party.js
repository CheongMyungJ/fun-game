// 파티: 최대 4명. 가까이 있는 파티원과 처치 보상·임무 진척을 나눈다. 접속이 끊겨도 자리를 잠시 남겨 둔다.
import { PARTY } from '../../shared/constants.js';
import { isInt } from './util.js';
import { findOnline } from './social.js';

const memberOf = (party, cid) => party.m.find((x) => x.cid === cid);

export function partyOf(world, p) { return world.partyByChar.get(p.charId) || null; }
// 지금 접속해 있는 파티원(자신 포함)
export function partyPlayers(party) { return party.m.filter((x) => x.p).map((x) => x.p); }

function fullMsg(party) {
  return {
    t: 'party', s: 'set', lead: party.lead,
    m: party.m.map((x) => ({ cid: x.cid, id: x.p ? x.p.id : 0, n: x.n, c: x.c, lv: x.p ? x.p.lv : x.lv, hp: x.p ? Math.max(0, Math.ceil(x.p.hp)) : 0, mhp: x.p ? x.p.stats.mhp : 1, x: x.p ? Math.round(x.p.x) : 0, z: x.p ? Math.round(x.p.z) : 0, on: x.p ? 1 : 0 })),
  };
}
function broadcast(world, party) {
  const s = JSON.stringify(fullMsg(party));
  for (const q of partyPlayers(party)) world.send(q, s);
}
function say(world, party, text, kind = 'info') { for (const q of partyPlayers(party)) world.sys(q, text, kind); }

function remove(world, party, x) {
  party.m = party.m.filter((y) => y !== x);
  world.partyByChar.delete(x.cid);
  if (x.p) world.send(x.p, { t: 'party', s: 'none' });
  if (party.m.length < 2) {   // 혼자 남으면 해산
    for (const y of party.m) {
      world.partyByChar.delete(y.cid);
      if (y.p) { world.send(y.p, { t: 'party', s: 'none' }); world.sys(y.p, '파티가 해산되었습니다.'); }
    }
    party.m = [];
    world.parties.delete(party.id);
    return;
  }
  if (party.lead === x.cid) {
    const next = party.m.find((y) => y.p) || party.m[0];
    party.lead = next.cid;
    say(world, party, `${next.n}님이 파티장이 되었습니다.`);
  }
  broadcast(world, party);
}

export function handlePartyReq(world, p, msg) {
  const now = world.now;
  const t = findOnline(world, msg);
  if (!t) return world.sys(p, '접속해 있지 않은 사람입니다.', 'warn');
  if (t === p) return;
  if (t.blocked.has(p.accountId) || p.blocked.has(t.accountId)) return world.sys(p, '파티에 초대할 수 없는 상대입니다.', 'warn');
  const mine = partyOf(world, p);
  if (mine && mine.lead !== p.charId) return world.sys(p, '파티장만 초대할 수 있습니다.', 'warn');
  if (mine && mine.m.length >= PARTY.max) return world.sys(p, `파티는 ${PARTY.max}명까지입니다.`, 'warn');
  if (partyOf(world, t)) return world.sys(p, `${t.name}님은 이미 파티가 있습니다.`, 'warn');
  if ((t.partyReqs.get(p.id) || 0) > now) return world.sys(p, '이미 초대했습니다. 답을 기다리는 중입니다.', 'warn');
  if (now - p.lastPartyReqAt < 1500) return world.sys(p, '잠시 후 다시 초대하세요.', 'warn');
  p.lastPartyReqAt = now;
  t.partyReqs.set(p.id, now + PARTY.inviteSec * 1000);
  world.send(t, { t: 'party', s: 'req', id: p.id, n: p.name, lv: p.lv, c: p.classId });
  world.sys(p, `${t.name}님을 파티에 초대했습니다.`);
}

export function handlePartyAns(world, p, msg) {
  if (!isInt(msg.id, 1, 1e9)) return;
  const exp = p.partyReqs.get(msg.id);
  if (!exp) return;
  p.partyReqs.delete(msg.id);
  const a = world.players.get(msg.id);
  if (!a || a.gone) return world.sys(p, '초대한 사람이 접속을 끊었습니다.', 'warn');
  if (!msg.ok) return world.sys(a, `${p.name}님이 파티 초대를 거절했습니다.`);
  if (exp < world.now || partyOf(world, p)) return world.sys(p, '파티에 들어갈 수 없습니다.', 'warn');
  let party = partyOf(world, a);
  if (party && (party.lead !== a.charId || party.m.length >= PARTY.max)) return world.sys(p, '파티가 가득 찼습니다.', 'warn');
  const entry = (q) => ({ cid: q.charId, n: q.name, c: q.classId, lv: q.lv, p: q, left: 0 });
  if (!party) {
    party = { id: world.nextPartyId++, lead: a.charId, m: [entry(a)] };
    world.parties.set(party.id, party);
    world.partyByChar.set(a.charId, party);
  }
  party.m.push(entry(p));
  world.partyByChar.set(p.charId, party);
  broadcast(world, party);
  say(world, party, `${p.name}님이 파티에 들어왔습니다.`, 'good');
}

export function handlePartyLeave(world, p) {
  const party = partyOf(world, p);
  if (!party) return;
  const x = memberOf(party, p.charId);
  say(world, party, `${p.name}님이 파티를 떠났습니다.`);
  remove(world, party, x);
}

export function handlePartyKick(world, p, msg) {
  const party = partyOf(world, p);
  if (!party || party.lead !== p.charId || !isInt(msg.cid, 1, 1e15) || msg.cid === p.charId) return;
  const x = memberOf(party, msg.cid);
  if (!x) return;
  if (x.p) world.sys(x.p, '파티에서 내보내졌습니다.', 'warn');
  remove(world, party, x);
}

export function handlePartyLead(world, p, msg) {
  const party = partyOf(world, p);
  if (!party || party.lead !== p.charId || !isInt(msg.cid, 1, 1e15)) return;
  const x = memberOf(party, msg.cid);
  if (!x || !x.p) return;
  party.lead = x.cid;
  say(world, party, `${x.n}님이 파티장이 되었습니다.`);
  broadcast(world, party);
}

// 접속/접속 종료 때 자리 잇기
export function partyJoinWorld(world, p) {
  const party = partyOf(world, p);
  if (!party) return;
  const x = memberOf(party, p.charId);
  x.p = p; x.left = 0;
  broadcast(world, party);
}
export function partyLeaveWorld(world, p) {
  const party = partyOf(world, p);
  if (!party) return;
  const x = memberOf(party, p.charId);
  x.lv = p.lv; x.p = null; x.left = world.now;
  if (!party.m.some((y) => y.p)) { for (const y of party.m) world.partyByChar.delete(y.cid); world.parties.delete(party.id); return; }
  broadcast(world, party);
}

// 1초마다: 파티원 상태 알림, 오래 끊긴 사람 정리
export function updateParties(world, now) {
  for (const party of [...world.parties.values()]) {
    const gone = party.m.find((x) => !x.p && now - x.left > PARTY.keepSec * 1000);
    if (gone) { say(world, party, `${gone.n}님이 돌아오지 않아 파티에서 빠졌습니다.`); remove(world, party, gone); continue; }
    const s = JSON.stringify({ t: 'pst', m: party.m.filter((x) => x.p).map(({ cid, p: q }) => [cid, Math.max(0, Math.ceil(q.hp)), q.stats.mhp, q.lv, Math.round(q.x), Math.round(q.z), q.id]) });
    if (s !== party.last) { party.last = s; for (const q of partyPlayers(party)) world.send(q, s); }
  }
}

// p 와 함께 보상을 나눌 파티원(가까이 있고 살아 있는 사람, p 제외)
export function nearbyParty(world, p, x, z) {
  const party = partyOf(world, p);
  if (!party) return [];
  return partyPlayers(party).filter((q) => q !== p && !q.dead && q.grid === p.grid && Math.hypot(q.x - x, q.z - z) <= PARTY.shareRange);
}
